"""Infer local airport movements from successive observations. No external calls."""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta

from .const import AIRPORTS
from .feeds import Record, offset
from .flight_events import AIRLINES, flight_code, identifiers
from .runway_data import RUNWAYS

# Airport elevation (ft) and true runway headings in either direction, from
# OurAirports airports.csv and runways.csv. Hoedspruit lacks heading data.
FIELDS = {
    "FABL": (4457, (360, 102)),
    "FACT": (151, (346, 136)),
    "FAEL": (435, (37, 82)),
    "FAGG": (648, (89,)),
    "FAHT": (1801, ()),
    "FAKM": (3950, (359, 80)),
    "FAKN": (2829, (34,)),
    "FALA": (4517, (57,)),
    "FALE": (295, (37,)),
    "FAMG": (495, (22,)),
    "FAMM": (4181, (23,)),
    "FAMU": (400, (157,)),
    "FAOR": (5558, (14,)),
    "FAPE": (226, (58, 146)),
    "FAPH": (1432, (354,)),
    "FAPM": (2423, (142,)),
    "FAPP": (4076, (359, 38)),
    "FARB": (109, (34,)),
    "FASS": (3848, (153,)),
    "FASZ": (1020, (156,)),
    "FAUP": (2782, (350, 59, 153)),
    "FAUT": (2400, (69, 113)),
}

HISTORY = timedelta(minutes=20)
LAST_SEEN = timedelta(minutes=15)
MAX_GAP = timedelta(minutes=3)


@dataclass(frozen=True)
class Observation:
    time: datetime
    distance: float
    altitude: float | None
    ground: bool
    approaching: bool
    identity: tuple[str, str | None, str | None]
    runway: str | None = None
    touchdown: bool = False


def _axes(code, plane):
    """Signed km from the threshold along the axis, lateral km and track error."""
    heading = plane.get("track")
    if heading is None or not 0 <= heading <= 360 or plane.get("uncertain"):
        return
    for a, x, y, b, u, v, _ in RUNWAYS.get(code, ()):
        for name, lon, lat, end_lon, end_lat in ((a, x, y, u, v), (b, u, v, x, y)):
            dx, dy = offset(end_lat, end_lon, (lat, lon))
            angle = math.atan2(dx, dy)
            error = abs((heading - math.degrees(angle) + 180) % 360 - 180)
            if error > 16:
                continue
            e, n = offset(plane["latitude"], plane["longitude"], (lat, lon))
            along = e * math.sin(angle) + n * math.cos(angle)
            lateral = abs(e * math.cos(angle) - n * math.sin(angle))
            yield name, along, lateral, error


def runway_hint(code, plane, inbound):
    """Estimate a runway end from heading and cross-track distance. Reject ties."""
    matches = []
    for name, along, lateral, error in _axes(code, plane):
        if (inbound and not -16 <= along <= 0.6) or (not inbound and not 0 <= along <= 18):
            continue
        if lateral <= min(1.2, 0.45 + abs(along) * 0.055):
            matches.append((lateral + error / 35, name))
    matches.sort()
    if not matches or (len(matches) > 1 and matches[1][0] - matches[0][0] < 0.25):
        return None
    return matches[0][1]


def _landing_hint(code, p, height):
    """Candidate only. A missed scan is required before exposing this evidence."""
    speed = p.get("speed_kt") or 0
    rate = p.get("vertical_fpm") or 0
    if (
        p.get("approach") != "final"
        or p.get("maneuver")
        or p.get("uncertain")
        or not 35 <= speed <= 210
        or not -2400 <= rate <= -130
    ):
        return {}
    end = p.get("runway_hint")
    aligned = (
        next(
            ((along, lateral, err) for name, along, lateral, err in _axes(code, p) if name == end),
            None,
        )
        if end
        else None
    )
    close = p["airport_distance_km"] <= 3 and -300 <= height <= 500
    if aligned:
        along, lateral, error = aligned
        km = max(0, -along)
        seconds = km * 3600 / (speed * 1.852)
        # Require vertical and horizontal projections to agree near the
        # threshold. Allow for barometric error and slowing before the flare.
        supported = (
            p.get("supported_final")
            and -0.6 <= -along <= 4
            and lateral <= 0.32
            and error <= 9
            and seconds <= 100
            and -100 <= height <= 850
            and abs(height - (50 + 172 * km)) <= 255
            and abs(height + rate * seconds / 60 - 50) <= 300
        )
        if supported or close:
            return {
                "outcome": "Possible landing",
                "landing_evidence": f"RWY {end} · {round(lateral * 1000)} m off axis · {round(height)} ft relative to field · {round(rate)} ft/min",
                **({"_threshold_seconds": seconds} if supported else {}),
            }
    if close:
        return {
            "outcome": "Possible landing",
            "landing_evidence": "Low descending final · No unique runway match",
        }
    return {}


def _row(p: Record, distance: float, status: str, when: datetime) -> Record:
    return {
        "id": p["id"],
        "flight": p["callsign"],
        "flight_number": p.get("flight_number"),
        "registration": p["registration"],
        "aircraft_type": p["aircraft_type"],
        "airport_distance_km": round(distance, 1),
        "status": status,
        **({"runway_hint": p["runway_hint"]} if p.get("runway_hint") else {}),
        "time": when.isoformat(),
        "time_source": "calculated" if status == "Approaching" else "observed",
    }


def _eta(
    now: datetime,
    observed: datetime,
    distance: float,
    closure: float,
    height: float,
    vertical: float,
) -> datetime:
    """Approximate time to the field. Blend horizontal and vertical estimates.

    Closure is in knots, vertical rate in feet/min. Limit the weight of short
    descent bursts. Allow for slowing toward the field on longer approaches.
    """
    minutes = distance * 60 / (1.852 * closure)
    if closure > 155:
        minutes *= min(1.35, 1 + (closure - 155) / 400)
    if vertical <= -150 and height > 0:
        descent = height / -vertical
        minutes = 0.7 * minutes + 0.3 * min(1.6 * minutes, max(0.7 * minutes, descent))
    return max(now + timedelta(seconds=10), observed + timedelta(minutes=minutes)).replace(
        microsecond=0
    )


class MovementTracker:
    """One per entry. Keep short-lived tracks and deduplicated events in memory."""

    def __init__(self, icao: str):
        airport = AIRPORTS[icao]
        self.icao = icao
        self.centre = (airport.lat, airport.lon)
        self.elevation, self.headings = FIELDS[icao]
        self.previous: dict[str, Observation] = {}
        self.last_approach: dict[str, datetime] = {}
        self.landings: dict[str, Record] = {}
        self.departures: dict[str, Record] = {}
        self.scheduled_arrivals: list[Record] = []
        self.slow: dict[str, tuple[datetime, float, float]] = {}
        self.tracks: dict[str, Record] = {}

    def _scheduled(self, plane: Record, when: datetime) -> bool:
        """A unique, nearby service can support a display hint only."""
        numbers = identifiers(plane)["flight_number"]
        return (
            bool(numbers)
            and sum(
                not row["cancelled"]
                and flight_code(row["flight"])[0] in numbers
                and -timedelta(minutes=90) <= when - row["scheduled"] <= timedelta(hours=3)
                for row in self.scheduled_arrivals
            )
            == 1
        )

    def last_seen(self, planes: list[Record], now: datetime, radius: float) -> list[Record]:
        """Keep display-only positions separate from live data and movement events."""
        missing = dict(self.tracks)
        current = {}
        for p in planes:
            ident = p["id"]
            if p["distance_km"] > radius and not p.get("uncertain") and not p["ground"]:
                previous = missing.get(ident)
                if previous and previous["observed"] < p["observed"]:
                    missing[ident] = {**previous, "outcome": "Departed coverage"}
                continue
            missing.pop(ident, None)
            if p["ground"] or p.get("uncertain"):
                continue
            current[ident] = {
                key: p.get(key)
                for key in (
                    "id",
                    "callsign",
                    "flight_number",
                    "booking_code",
                    "airline",
                    "registration",
                    "aircraft_type",
                    "east_km",
                    "north_km",
                    "distance_km",
                    "track",
                    "observed",
                    "approach",
                    "runway_hint",
                    "maneuver",
                )
            }
            hint = _landing_hint(self.icao, p, (p.get("altitude_ft") or 0) - self.elevation)
            if hint:
                current[ident].update(hint)
            elif (
                p["distance_km"] >= radius * 0.85
                and (p.get("speed_kt") or 0) >= 60
                and p.get("track") is not None
                and 0 <= p["track"] <= 360
            ):
                heading = math.radians(p["track"])
                outward = p["east_km"] * math.sin(heading) + p["north_km"] * math.cos(heading)
                if outward >= 0.75 * p["distance_km"]:
                    current[ident]["outcome"] = "Likely left coverage"
        cutoff = now - LAST_SEEN
        recent = sorted(
            (p for p in missing.values() if datetime.fromisoformat(p["observed"]) > cutoff),
            key=lambda p: (p["approach"] in ("final", "likely"), p["observed"]),
            reverse=True,
        )[:25]
        self.tracks = {p["id"]: p for p in recent}
        self.tracks.update(current)
        display = []
        for item in recent:
            row = dict(item)
            eta = row.pop("_threshold_seconds", None)
            if row.get("outcome") == "Departed coverage":
                row.pop("landing_evidence", None)
            elif "landing_evidence" in row:
                age = (now - datetime.fromisoformat(row["observed"])).total_seconds()
                if eta is not None and age >= eta:
                    row["outcome"] = "Probable landing"
                    row["landing_evidence"] += (
                        " · Two aligned descents · No signal after estimated threshold"
                    )
                else:
                    row["landing_evidence"] += " · Signal lost before confirmation"
            display.append(row)
        return display

    def update(self, planes: list[Record], now: datetime, interval=60) -> Record:
        """Infer approaches and new departures. Signal loss never means landed."""
        # Allow one slower radar poll plus reporting lag. Never join long outages.
        gap = min(HISTORY, max(MAX_GAP, timedelta(seconds=interval + 90)))
        self.slow = {k: v for k, v in self.slow.items() if now - v[0] <= gap}
        self.previous = {k: v for k, v in self.previous.items() if now - v.time <= gap}
        self.last_approach = {k: t for k, t in self.last_approach.items() if now - t <= gap}
        for events in (self.landings, self.departures):
            for key in list(events):
                if now - datetime.fromisoformat(events[key]["time"]) >= HISTORY:
                    del events[key]
        approaching = []
        for p in planes:
            # Use the local airline table even when there is no timetable.
            code, operator = flight_code(p["callsign"])
            if operator in AIRLINES and p["callsign"] not in (p["registration"], p["id"]):
                p["operator"] = operator
                prefix, p["airline"] = AIRLINES[operator]
                if code[3:].isdigit():
                    p["booking_code"] = prefix + code[3:]
            when = datetime.fromisoformat(p["observed"])
            east, north = offset(p["latitude"], p["longitude"], self.centre)
            distance = math.hypot(east, north)
            p["airport_distance_km"] = round(distance, 2)
            ident = p["id"]
            # Numeric zero is not a ground flag. Low, slow reports need
            # corroboration, including at a high field or a user-centred radar.
            alt, speed = p["altitude_ft"], p["speed_kt"]
            fresh = now - when <= timedelta(seconds=90)
            # A near-stationary fixed-wing report can also occur high above
            # the field. Require position evidence before using it for alerts.
            kind = (p.get("aircraft_type") or "").upper()
            fixed_wing = kind.startswith(
                ("PA", "P28", "C1", "C2", "SR2", "PC12", "A3", "B7", "E1", "E2")
            )
            if not p["ground"] and (
                alt is None
                or (fixed_wing and speed is not None and speed < 10)
                or (
                    (speed or 0) < 25
                    and (alt <= 150 or (distance <= 5 and alt <= self.elevation + 150))
                )
            ):
                last = self.slow.get(ident)
                moving = False
                if last and fresh and (dt := (when - last[0]).total_seconds()) >= 10:
                    knots = math.hypot(east - last[1], north - last[2]) * 3600 / (dt * 1.852)
                    moving = 30 <= knots <= 220
                if fresh and (not last or when > last[0]):
                    self.slow[ident] = (when, east, north)
                if not moving or alt is None or alt <= 0:
                    p.update(uncertain=True, movement="Uncertain")
                    continue
            elif fresh:
                self.slow.pop(ident, None)
            if not fresh or distance > 40:
                continue
            prev = self.previous.get(ident)
            if prev and when < prev.time:
                continue
            if prev and p["registration"] and prev.identity[1] not in (None, p["registration"]):
                prev = None
                self.last_approach.pop(ident, None)
            # A ground message can lose the callsign just as a flight touches down.
            if prev and prev.approaching and p["ground"] and distance <= 4:
                callsign, registration, number = prev.identity
                if p["callsign"] in (ident, p["registration"]):
                    p["callsign"] = callsign
                p["registration"] = p["registration"] or registration
                p["flight_number"] = p.get("flight_number") or number
            identity = (p["callsign"], p["registration"], p.get("flight_number"))
            if p["ground"]:
                if (
                    distance <= 4
                    and prev
                    and prev.approaching
                    and prev.distance <= 16
                    and when > prev.time
                ):
                    if prev.runway:
                        p["runway_hint"] = prev.runway
                    self.landings[ident] = _row(p, distance, "Landed", when)
                    p.update(airport_event="arrival", flight_phase="Confirmed on ground")
                if distance <= 4:
                    p["movement"] = "Taxiing" if 3 < (p["speed_kt"] or 0) <= 40 else "On ground"
                    p.setdefault(
                        "flight_phase",
                        "Taxiing" if p["movement"] == "Taxiing" else "Confirmed on ground",
                    )
                self.previous[ident] = Observation(
                    when,
                    distance,
                    None,
                    distance <= 4,
                    False,
                    identity,
                    p.get("runway_hint"),
                    p.get("airport_event") == "arrival",
                )
                continue

            height = alt - self.elevation
            heading = p["track"]
            vertical = p["vertical_fpm"]
            # A missing vertical velocity can be recovered from two fresh samples.
            if vertical is None and prev and prev.altitude is not None:
                dt = (when - prev.time).total_seconds()
                if dt >= 10:
                    vertical = (alt - prev.altitude) * 60 / dt
            approaching_now = False
            if (
                speed is not None
                and 35 <= speed <= 380
                and heading is not None
                and 0 <= heading <= 360
                and vertical is not None
                and -600 <= height <= 11000
            ):
                angle = math.radians(heading)
                radial = (east * math.sin(angle) + north * math.cos(angle)) / max(distance, 0.01)
                miss = abs(east * math.cos(angle) - north * math.sin(angle))
                aligned = not self.headings or any(
                    abs((heading - h + 90) % 180 - 90) <= 22 for h in self.headings
                )
                closing = -radial * speed
                # Do not project level overflights or distant crossing traffic.
                closing_on_field = (
                    radial < -0.70
                    and closing >= 30
                    and miss <= max(2.6, distance * 0.27)
                    and height <= 1200 + distance * 265
                )
                descending = closing_on_field and vertical <= -130
                inbound = descending and (
                    aligned
                    or (
                        prev
                        and prev.time < when
                        and prev.distance > distance + 0.3
                        and distance > 8
                    )
                )
                scheduled_turn = (
                    descending and not inbound and distance > 8 and self._scheduled(p, when)
                )
                # A brief level segment after a descent can remain visible
                # without creating a new ETA, arrival or landing event.
                levelling = (
                    closing_on_field
                    and -130 < vertical <= 0
                    and prev
                    and prev.approaching
                    and when > prev.time
                    and prev.distance > distance + 0.5
                    and prev.altitude is not None
                    and alt < prev.altitude - 100
                )
                outbound = (
                    prev and prev.ground and when > prev.time and distance <= 20 and vertical >= 120
                )
                initial_climb = (
                    distance <= 14
                    and radial > 0.65
                    and miss <= 3
                    and aligned
                    and vertical >= 350
                    and height <= 500 + distance * 450
                    and ident not in self.last_approach
                )
                # A low circuit far from the airport can appear to point at a runway.
                # Keep marginal tracks visible without creating airport events or ETAs.
                if scheduled_turn or levelling or (inbound and height < (distance - 6) * 65):
                    p.update(movement="Possible approach", approach="possible")
                elif inbound:
                    final = distance <= 12 and aligned and miss <= 1.8 and height <= 3000
                    p["approach"] = "final" if final else "likely"
                    p["flight_phase"] = "Final approach" if final else "Likely approach"
                    if runway := runway_hint(self.icao, p, True):
                        p["runway_hint"] = runway
                        if (
                            final
                            and prev
                            and prev.approaching
                            and prev.runway == runway
                            and prev.time < when
                            and prev.distance > distance
                            and prev.altitude is not None
                            and prev.altitude > alt
                            and 10 <= (when - prev.time).total_seconds() <= 300
                            and prev.altitude - alt >= 80
                            and height <= 850
                            and distance <= 7
                        ):
                            p["supported_final"] = True
                    self.last_approach[ident] = when
                    eta = _eta(now, when, distance, closing, height, vertical)
                    p.update(movement="Approaching", calculated_eta=eta.isoformat())
                    approaching.append(
                        {**_row(p, distance, "Approaching", eta), "approach": p["approach"]}
                    )
                    approaching_now = True
                elif outbound or (initial_climb and ident not in self.landings):
                    p["movement"] = "Climbing"
                    if runway := runway_hint(self.icao, p, False):
                        p["runway_hint"] = runway
                    if ident not in self.departures:
                        p["airport_event"] = "departure"
                        self.departures[ident] = _row(p, distance, "Departed", when)
                    if distance <= 6 and height <= 1800 and vertical >= 250 and aligned:
                        p["flight_phase"] = "Taking off"
                elif ident in self.departures and vertical > 0:
                    p["movement"] = "Climbing"

                # An uninterrupted climb back along the approach axis is only
                # a display clue. A touch requires an intervening ground fix.
                if (
                    prev
                    and prev.runway
                    and prev.time < when
                    and (when - prev.time).total_seconds() <= 240
                    and (prev.touchdown or prev.approaching)
                    and vertical >= 300
                    and height >= 150
                    and distance <= 15
                    and runway_hint(self.icao, p, False) == prev.runway
                ):
                    if prev.touchdown:
                        p["maneuver"] = "Possible touch-and-go"
                    elif (
                        prev.distance <= 6
                        and prev.altitude is not None
                        and alt > prev.altitude + 100
                    ):
                        p["maneuver"] = "Possible go-around"
                    if p.get("maneuver"):
                        p["runway_hint"] = prev.runway
            self.previous[ident] = Observation(
                when, distance, alt, False, approaching_now, identity, p.get("runway_hint")
            )

        approaching.sort(key=lambda r: r["time"])
        landed = sorted(self.landings.values(), key=lambda r: r["time"], reverse=True)
        departed = sorted(self.departures.values(), key=lambda r: r["time"], reverse=True)
        return {
            "live_arrivals": len(approaching),
            "live_departures": len(departed),
            "recent_landings": len(landed),
            "calculated_eta": datetime.fromisoformat(approaching[0]["time"])
            if approaching
            else None,
            "movements": {
                "arrivals": approaching[:25] + landed[:15],
                "departures": departed[:25],
                "updated": now.isoformat(),
            },
        }

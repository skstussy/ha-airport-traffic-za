"""Match one radar movement to one service and measure signed schedule differences."""

import math
from collections import defaultdict
from datetime import timedelta

from .feeds import timestamp
from .flight_events import AIRLINES, flight_code, identifiers
from .route_data import PLACES
from .timetable import DIRECTIONS

STAGES = {
    "approaching": "Calculated arrival ETA",
    "landed": "Landing detected",
    "departed": "Departure detected",
}
ALERTS = {"late": "Flight is running late", "early": "Flight is early"}


def route_info(row, home, direction, places):
    """Identify endpoints and provide a rough block duration without a route API."""
    other = row["airport"]
    origin, destination = (other, home) if direction == "arrivals" else (home, other)
    row.update(origin=origin, destination=destination)
    operator = flight_code(row["flight"])[1]
    if operator in AIRLINES:
        row.update(operator=operator, airline=AIRLINES[operator][1])
    for code in (home, other):
        if code in PLACES and code not in places:
            city, airport, country, *_ = PLACES[code]
            places[code] = {"city": city, "name": airport, "country": country}
    if other not in PLACES or home not in PLACES or home == other:
        return
    lat1, lon1, lat2, lon2 = map(math.radians, (*PLACES[home][-2:], *PLACES[other][-2:]))
    a = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    )
    km = round(12742 * math.asin(min(1, math.sqrt(a))))
    row["distance_km"] = km
    if not row.get("duration_min"):
        # Gradually increase assumed cruise speed with range. Include a fixed
        # allowance for taxi, climb and descent. Never use this for delay triggers.
        speed = min(860, 590 + km * 0.105)
        row.update(duration_min=5 * round((32 + km * 60 / speed) / 5), duration_source="estimated")


def comparisons(board, movements, now, home="CPT"):
    """Unknown stays unknown. Never infer lateness from an overdue, unobserved flight."""
    result = {
        "updated": board["updated"],
        "source": board["source"],
        "home_airport": home,
        "places": {},
        # Keep services beyond the visible rows for one-off watches. This internal
        # index stays in the coordinator and is never included in sensor attributes.
        "_services": {},
    }
    deltas = []
    for direction in DIRECTIONS:
        flights = sorted(board[direction], key=lambda f: f["scheduled"])
        matched = defaultdict(list)
        for obs in movements.get(direction, []):
            when = timestamp(obs.get("time"))
            if not when:
                continue
            numbers = identifiers(obs)["flight_number"]
            candidates = [
                i
                for i, flight in enumerate(flights)
                if flight_code(flight["flight"])[0] in numbers
                and -timedelta(minutes=90) <= when - flight["scheduled"] <= timedelta(hours=3)
            ]
            if len(candidates) == 1:
                matched[candidates[0]].append((obs, when))
        upcoming, seen, reported = [], [], []
        services = result["_services"][direction] = []
        for i, flight in enumerate(flights):
            scheduled = flight["scheduled"]
            row = {**flight, "scheduled": scheduled.isoformat()}
            services.append(row)
            if not flight["cancelled"] and len(matched[i]) == 1:
                obs, when = matched[i][0]
                # Both clocks display whole minutes. Compare those same endpoints.
                minutes = int(when.timestamp() // 60 - scheduled.timestamp() // 60)
                deltas.append(minutes)
                seen.append(
                    dict(
                        row,
                        delay_min=minutes,
                        movement=obs["status"].lower(),
                        time=obs["time"],
                        time_source=obs["time_source"],
                        callsign=obs["flight"],
                        registration=obs.get("registration"),
                        aircraft_type=obs.get("aircraft_type"),
                        id=obs["id"],
                    )
                )
                services[-1] = seen[-1]
            elif now <= scheduled:
                upcoming.append(row)
            elif row.get("reported_status") and now - scheduled <= timedelta(minutes=20):
                # An airport-board status can be useful without a receiver match.
                # No observed time or radar delay is implied.
                reported.append(row)
        result[direction] = seen + reported[-3:][::-1] + upcoming[:12]
        for row in result[direction]:
            route_info(row, home, direction, result["places"])
        result["scheduled_" + direction[:-1]] = next(
            (f["scheduled"] for f in flights if now <= f["scheduled"] and not f["cancelled"]),
            None,
        )
    result.update(
        matched_flights=len(deltas),
        estimated_delay=round(sum(max(0, d) for d in deltas) / len(deltas), 1) if deltas else None,
        estimated_late=sum(d >= 15 for d in deltas) if deltas else None,
    )
    return result


class TimingAlerts:
    """Deduplicate by service and stage, even when estimates cross back and forth."""

    def __init__(self, config):
        self.config = config
        self.seen = {}

    def update(self, data, now):
        self.seen = {key: expires for key, expires in self.seen.items() if expires > now}
        matches = []
        for direction in DIRECTIONS:
            for row in data[direction]:
                if row.get("movement") != self.config["movement"]:
                    continue
                minutes = row["delay_min"] * (1 if self.config["type"] == "late" else -1)
                if minutes < self.config["minutes"]:
                    continue
                keys = identifiers({**row, "flight_number": row["flight"]})
                if any(
                    value and value not in keys[kind]
                    for kind, value in self.config["filters"].items()
                ):
                    continue
                key = (row["flight"], row["scheduled"])
                if key not in self.seen:
                    matches.append(row)
                    self.seen[key] = timestamp(row["scheduled"]) + timedelta(hours=5)
        return matches

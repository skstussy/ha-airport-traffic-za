"""Bounded, local aircraft observations. No coordinates of the radar centre."""

from bisect import bisect_right
from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta, timezone
from math import isfinite
from uuid import uuid4

from .flight_events import AIRLINES, flight_code
from .route_data import PLACES

FOREIGN_OPERATORS = {
    name
    for prefix, (_, name) in AIRLINES.items()
    if prefix not in {"LNK", "KEM", "SFR", "GBB", "SAA"}
}


def scheduled_routes(services, tracks, event):
    """Link only one service to one visit. Invalidate matches that become ambiguous."""
    by_number = defaultdict(list)
    for t in tracks:
        number, operator = flight_code(t.get("booking_code") or t.get("flight_number") or t["name"])
        if operator not in AIRLINES:
            continue
        for p in t["points"]:
            if (
                p.get("event") == event
                and not p.get("uncertain")
                and not p.get("maneuver")
                and (not p.get("airline") or p["airline"] == AIRLINES[operator][1])
            ):
                by_number[number].append((t, p["time"]))
    matches = defaultdict(list)
    for row in services:
        number, _ = flight_code(row["flight"])
        if number not in by_number:
            continue
        scheduled = datetime.fromisoformat(row["scheduled"]).timestamp() * 1000
        visits = [
            t
            for t, when in by_number[number]
            if abs(when - scheduled) <= 5400000
            and (not row.get("id") or row["id"] == t["id"])
            and (not row.get("registration") or row["registration"] == t["registration"])
        ]
        for t in visits:
            matches[t["key"]].append(
                row["airport"] if len(visits) == 1 and not row.get("cancelled") else None
            )
    for key, codes in matches.items():
        yield key, codes[0] if len(codes) == 1 and codes[0] in PLACES else None


WINDOW = 2 * 3600 * 1000
MAX_TRACKS = 100
MAX_POINTS = 60
SAST = timezone(timedelta(hours=2))
DAY = 86400000
MAX_FIXES = 16000


def phase(p):
    """Mirror the card's fallback when no airport phase was assigned."""
    if p.get("uncertain"):
        return "Uncertain"
    if p.get("flight_phase"):
        return p["flight_phase"]
    if p.get("ground"):
        return p.get("movement") or "On ground"
    rate = p.get("vertical_fpm")
    if rate is None:
        return p.get("movement") or "Airborne"
    if abs(rate) > 125:
        return "Climbing" if rate > 0 else "Descending"
    return "Likely cruise" if (p.get("altitude_ft") or 0) >= 18000 else "Level flight"


def activity(samples):
    """Summarise actual observations. An aircraft counts once per hour and day."""
    aircraft = {}
    airlines = Counter()
    types = Counter()
    events = Counter()
    hours = [set() for _ in range(24)]
    movements = [[0, 0] for _ in hours]
    visits = Counter()
    hints = defaultdict(set)
    runway_counts = defaultdict(Counter)
    runway_hours = defaultdict(lambda: [set() for _ in range(24)])
    approaches = {}
    runway_signals = []
    operations = []
    cases = []
    last_fix = {}
    active = None
    last_phase = {}
    repeats = set()
    possible = set()
    confirmed = set()
    seen = set()
    links = defaultdict(list)
    groups = {k: defaultdict(list) for k in ("airlines", "types", "visits", "totals", "hours")}
    peaks = {}
    totals = Counter()
    counts = Counter()
    for track, p in samples:
        prior = last_fix.get(track["key"])
        last_fix[track["key"]] = p
        if p["uncertain"]:
            continue
        if prior and (
            prior["uncertain"]
            or prior.get("gap")
            or p.get("gap")
            or not 0 < p["time"] - prior["time"] <= 330000
            or prior.get("maneuver")
            or prior.get("ground")
        ):
            prior = None
        ident = track["id"]
        hour = datetime.fromtimestamp(p["batch"] / 1000, SAST).hour
        hours[hour].add(ident)
        key = track["key"]
        if key not in seen:
            seen.add(key)
            label = track.get("registration") or ident
            visits[label] += 1
            groups["visits"][label].append(key)
            groups["totals"]["Aircraft"].append(key)
            links[ident].append(key)
        groups["hours"][str(hour)].append(key)
        end = p.get("runway_hint")
        event = p.get("event")
        if end and (p.get("approach") or event in ("arrival", "departure")):
            runway_hours[end][hour].add(ident)
        if end and event in ("arrival", "departure"):
            runway_counts[end][event] += 1
            operations.append((p["time"], end, event, key, track["name"]))
            groups["totals"][f"RWY {end}"].append(key)
        if end and p.get("approach"):
            if key in approaches and last_phase.get(key) == "climb":
                repeats.add(key)
            if approaches.get(key) != end or last_phase.get(key) == "climb":
                runway_counts[end]["approach"] += 1
                runway_signals.append((p["batch"], end, ident))
                operations.append((p["time"], end, "approach", key, track["name"]))
            approaches[key] = end
            last_phase[key] = "approach"
            groups["totals"][f"RWY {end}"].append(key)
        elif p.get("ground") or p.get("gap"):
            last_phase[key] = "break"
        elif last_phase.get(key) == "approach" and (p.get("vertical") or 0) >= 300:
            last_phase[key] = "climb"
        level = None
        reason = None
        if event == "arrival":
            level, reason = "Confirmed", "Airborne to ground report"
        elif event == "departure":
            level, reason = "Departure", "Recorded departure event"
        elif p.get("maneuver"):
            level, reason = p["maneuver"], "Estimated from radar trend"
        elif (
            track.get("outcome") in ("Probable landing", "Possible landing")
            and p is track["points"][-1]
        ):
            level = track["outcome"]
            reason = track.get("landing_evidence") or "Final contact lost before a ground report"
        elif (
            p.get("approach")
            and key in repeats
            and operations
            and operations[-1][:4] == (p["time"], end, "approach", key)
        ):
            level, reason = "Repeated approach", "Approach after a climb"
        elif (
            prior
            and prior.get("approach")
            and not p.get("approach")
            and not p.get("ground")
            and (p.get("vertical") or 0) >= 300
            and prior.get("alt") is not None
            and p.get("alt") is not None
            and p["alt"] > prior["alt"] + 100
        ):
            level, reason = (
                "Possible missed approach",
                "Climb after approach without a ground report",
            )
        elif (
            p is track["points"][-1]
            and p.get("approach")
            and track.get("outcome") in ("Departed coverage", "Likely left coverage")
        ):
            level, reason = "Signal lost", "Approach ended without enough landing evidence"
        if level:
            fix = prior if event == "arrival" else p
            inbound = None
            if (
                level in ("Confirmed", "Probable landing", "Possible landing")
                and fix
                and fix.get("approach")
                and not fix.get("gap")
                and not fix.get("ground")
                and not fix.get("maneuver")
                and (not end or fix.get("runway_hint") == end)
            ):
                fields = (
                    "time",
                    "x",
                    "y",
                    "track",
                    "speed",
                    "vertical",
                    "alt",
                    "runway_hint",
                    "type",
                )
                inbound = {k: fix.get(k) for k in fields}
                inbound["paired"] = bool(
                    prior
                    and prior is not fix
                    and prior.get("approach")
                    and prior.get("runway_hint") == end
                    and prior.get("alt") is not None
                    and fix.get("alt") is not None
                    and prior["alt"] > fix["alt"]
                )
                if inbound["paired"] and prior:
                    inbound["earlier"] = {k: prior.get(k) for k in fields}
            cases.append(
                {
                    "time": p["time"],
                    "batch": p["batch"],
                    "end": end,
                    "key": key,
                    "name": track["name"],
                    "type": p.get("type"),
                    "airline": p.get("airline"),
                    **{
                        k: track[k]
                        for k in ("registration", "flight_number", "booking_code")
                        if track.get(k)
                    },
                    "level": level,
                    "reason": reason,
                    **({"inbound": inbound} if inbound else {}),
                }
            )
        if p.get("maneuver"):
            hints[p["maneuver"]].add(key)
        if track.get("outcome") == "Probable landing" and p is track["points"][-1]:
            hints["Probable landing"].add(key)
        if track.get("outcome") == "Possible landing" and p is track["points"][-1]:
            possible.add(key)
        if p.get("event") == "arrival":
            confirmed.add(key)
        if p.get("event") in ("arrival", "departure"):
            groups["totals"][p["event"].title() + "s"].append(key)
            events[p["event"]] += 1
            movements[hour][int(p["event"] == "departure")] += 1
        airline, kind = aircraft.get(ident, (None, None))
        aircraft[ident] = (p.get("airline") or airline, p.get("type") or kind)
        if not p["ground"]:
            for key in ("speed", "alt"):
                v = p.get(key)
                if not isinstance(v, (int, float)) or not isfinite(v):
                    continue
                totals[key] += v
                counts[key] += 1
                if key not in peaks or v > peaks[key]["value"]:
                    peaks[key] = {
                        "value": v,
                        "name": track["name"],
                        "time": p["time"],
                        "key": track["key"],
                    }
    # Two distinct tracks in each direction are required for a change.
    # A single crossing flight or an isolated outlier cannot change the trend.
    directions = []
    previous = None
    for when, end, key in sorted(runway_signals):
        if previous and when - previous[0] <= 3600000 and end == previous[1] and key != previous[2]:
            active = {"time": when, "end": end}
            if not directions or directions[-1]["end"] != end:
                directions.append({"time": when, "end": end})
        previous = (when, end, key)
    if repeats:
        hints["Repeated approach"] = repeats
    for track_key, end in approaches.items():
        if track_key in confirmed:
            continue
        if track_key in possible or track_key in hints.get("Probable landing", ()):
            runway_counts[end]["estimated"] += 1
            level = "possible" if track_key in possible else "probable"
            runway_counts[end][level] += 1
    for label, keys in hints.items():
        groups["totals"][label] = sorted(keys - confirmed if label == "Probable landing" else keys)
    groups["totals"]["Possible landings"] = sorted(possible - confirmed)
    for ident, (airline, kind) in aircraft.items():
        groups["airlines"][airline or "Unknown"].extend(links[ident])
        groups["types"][kind or "Unknown"].extend(links[ident])
        airlines[airline or "Unknown"] += 1
        types[kind or "Unknown"] += 1
    # Keep the airport response bounded. A later ground event supersedes an estimate.
    cases = [
        c
        for c in cases
        if c["key"] not in confirmed or c["level"] not in ("Probable landing", "Possible landing")
    ]
    cases.sort(key=lambda c: c["batch"], reverse=True)
    return {
        "cases": cases[:300],
        "alignment": active,
        "runways": dict(runway_counts),
        "runway_hours": {end: list(map(len, bins)) for end, bins in runway_hours.items()},
        "operations": [
            {"time": t, "end": end, "event": event, "key": key, "name": name}
            for t, end, event, key, name in sorted(operations, reverse=True)[:30]
        ],
        "directions": directions[-10:],
        "aircraft": len(aircraft),
        "arrivals": events["arrival"],
        "possible": len(possible - confirmed),
        "estimates": {label: len(groups["totals"][label]) for label in hints},
        "departures": events["departure"],
        "hourly": list(map(len, hours)),
        "airlines": airlines.most_common(),
        "types": types.most_common(),
        "peaks": peaks,
        "means": {k: round(totals[k] / n) for k, n in counts.items()},
        "movements": movements,
        "visits": visits.most_common(20),
        "groups": {
            k: {name: list(dict.fromkeys(keys)) for name, keys in group.items()}
            for k, group in groups.items()
        },
    }


class FlightHistory:
    """One radar centre per instance. Discard older fixes even on read during an outage."""

    def __init__(self, days=0, changed=None):
        self.tracks = {}
        self.batches = []
        self.weather = []
        self.forecasts = []
        # Seven days of hourly absolute errors only. Raw observations still expire
        # with flight history. Memory-only airports keep the short session limit.
        self.scores = {}
        self.score_window = 7 * DAY if days else WINDOW
        self.poll = 0
        self.flush = None
        self.interval = 210
        self.window = days * DAY if days in (1, 7, 14) else WINDOW
        self.max_tracks = 4000 if days == 14 else 2000 if days else MAX_TRACKS
        self.max_fixes = MAX_FIXES * (2 if days == 14 else 1)
        self.max_points = 120 if days else MAX_POINTS
        self.changed = changed

    def snapshot(self):
        # Detach containers before HA serialises them on the executor.
        return [{**track, "points": list(track["points"])} for track in self.tracks.values()]

    def restore(self, tracks, now=None, *, batches=None, weather=None, forecasts=None, scores=None):
        """A restart breaks continuity, even after a brief outage."""
        now = now or datetime.now(UTC)
        if not isinstance(tracks, list):
            return
        if isinstance(scores, list):
            stamp = int(now.timestamp() * 1000)
            for row in scores[-168:]:
                if not isinstance(row, dict):
                    continue
                t = row.get("time")
                if (
                    not isinstance(t, int)
                    or t % 3600000
                    or not stamp - self.score_window < t <= stamp
                ):
                    continue
                clean = {
                    k: v
                    for k in ("speed_kt", "temperature_c")
                    if isinstance(v := row.get(k), (int, float)) and isfinite(v) and v >= 0
                }
                if clean:
                    self.scores[t] = {"time": t, **clean}
        if isinstance(forecasts, list):
            for row in forecasts[-336:]:
                if isinstance(row, dict):
                    self._add_forecast(row, int(now.timestamp() * 1000))
        if isinstance(weather, list):
            for report in weather[-2048:]:
                if isinstance(report, dict):
                    self.record_weather(report, now, restoring=True)
        self._score(int(now.timestamp() * 1000))
        for t in tracks[-self.max_tracks :]:
            if not isinstance(t, dict) or not all(
                isinstance(t.get(k), str) and t[k] for k in ("key", "name", "id")
            ):
                continue
            if not isinstance(t.get("points"), list):
                continue
            points = []
            for p in t["points"][-self.max_points :]:
                if not isinstance(p, dict) or not all(
                    isinstance(p.get(k), (int, float)) and isfinite(p[k])
                    for k in ("time", "batch", "x", "y")
                ):
                    continue
                if not all(
                    p.get(k) is None or isinstance(p[k], (float, int)) and isfinite(p[k])
                    for k in ("alt", "speed", "track", "vertical")
                ):
                    continue
                if not {"phase", "type", "ground", "uncertain", "gap"} <= p.keys():
                    continue
                if (
                    points and p["time"] <= points[-1]["time"]
                ) or not -10000 <= now.timestamp() * 1000 - p["time"] < self.window:
                    continue
                points.append(p)
            if points:
                self.tracks[t["key"]] = {
                    **t,
                    "registration": t.get("registration"),
                    "poll": -1,
                    "points": points,
                }
        # Older archives only have timestamps for polls with new positions.
        times = {p["batch"] for t in self.tracks.values() for p in t["points"]}
        if isinstance(batches, list):
            times.update(t for t in batches if isinstance(t, int))
        self.batches = sorted(
            t for t in times if -10000 <= now.timestamp() * 1000 - t < self.window
        )[-21000:]
        self._limit()

    def record_weather(self, report, now=None, *, restoring=False):
        """Store one compact station observation per METAR, independent of aircraft count."""
        try:
            observed = datetime.fromisoformat(report["observed"])
            if observed.tzinfo is None:
                return
            stamp = int(observed.timestamp() * 1000)
        except (KeyError, TypeError, ValueError, OverflowError):
            return
        age = (now or datetime.now(UTC)).timestamp() * 1000 - stamp
        if not -600000 <= age < self.window:
            return
        row = {"time": stamp, "observed": observed.isoformat()}
        for key in ("category", "sky"):
            if isinstance(report.get(key), str):
                row[key] = report[key][:32]
        if isinstance(report.get("phenomena"), list):
            row["phenomena"] = [p[:24] for p in report["phenomena"][:6] if isinstance(p, str)]
        bases = [
            layer["base_ft"]
            for layer in (report.get("clouds") or [])
            if isinstance(layer, dict)
            and isinstance(layer.get("base_ft"), (int, float))
            and 0 <= layer["base_ft"] <= 100000
        ]
        if bases:
            row["base_ft"] = min(bases)
        for field in ("wind", "speed_kt", "gust_kt", "visibility_km", "temperature_c", "base_ft"):
            value = report.get(field)
            if isinstance(value, (float, int)) and isfinite(value):
                row[field] = value
        if report.get("wind") == "VRB":
            row["wind"] = "VRB"
        if report.get("visibility_minimum"):
            row["visibility_minimum"] = True
        i = bisect_right(self.weather, stamp, key=lambda w: w["time"])
        if i and self.weather[i - 1]["time"] == stamp:
            if row == self.weather[i - 1]:
                return
            self.weather[i - 1] = row
        else:
            self.weather.insert(i, row)
        del self.weather[:-2048]
        if not restoring:
            self._score(int(stamp + age))
            if self.changed:
                self.changed()

    def _add_forecast(self, row, now):
        stamp = row.get("time")
        issued = row.get("issued")
        if (
            not isinstance(stamp, int)
            or not isinstance(issued, int)
            or not now - self.window < stamp <= now + 3600000
            or not issued <= now
            or not 0 < stamp - issued <= 3600000
            or stamp % 3600000
            or any(prev["time"] == stamp for prev in self.forecasts)
        ):
            return False
        readings = {
            k: v
            for k in ("temperature_c", "speed_kt")
            if isinstance(v := row.get(k), (int, float)) and isfinite(v)
        }
        if not readings:
            return False
        self.forecasts.append({"time": stamp, "issued": issued, **readings})
        del self.forecasts[:-336]
        return True

    def verify_forecast(self, grid, now=None):
        """Keep the first next-hour forecast viewed. Never score a retrospective frame."""
        stamp = int((now or datetime.now(UTC)).timestamp() * 1000)
        target = stamp // 3600000 * 3600000 + 3600000
        frame = next((f for f in grid.get("frames") or [] if f["time"] == target // 1000), None)
        if frame and (cell := frame["cells"][12]):
            row = {
                "time": target,
                "issued": stamp,
                "speed_kt": cell[2],
                "temperature_c": (cell[4] or {}).get("temp") if len(cell) > 4 else None,
            }
            if self._add_forecast(row, stamp) and self.changed:
                self.changed()
        matches, reports = self._score(stamp)
        return {
            "winds": [r for r in reports if "speed_kt" in r][-8:],
            "matches": matches,
            "week": list(self.scores.values()),
        }

    def _score(self, stamp):
        reports = [w for w in self.weather if stamp - self.window < w["time"] <= stamp]
        matches = []
        for forecast in self.forecasts:
            t = forecast["time"]
            i = bisect_right(reports, t - 1, key=lambda w: w["time"])
            if i >= len(reports) or reports[i]["time"] - t > 1800000:
                continue
            obs = reports[i]
            errors = {
                k: round(abs(obs[k] - forecast[k]), 2)
                for k in ("speed_kt", "temperature_c")
                if k in obs and k in forecast
            }
            if errors:
                if stamp - self.score_window < t <= stamp:
                    self.scores[t] = {"time": t, **errors}
                matches.append(
                    {"time": t, "lead": round((t - forecast["issued"]) / 60000), **errors}
                )
        self.scores = {
            t: r for t, r in self.scores.items() if stamp - self.score_window < t <= stamp
        }
        return matches, reports

    def weather_at(self, stamp):
        i = bisect_right(self.weather, stamp, key=lambda w: w["time"])
        if i and stamp - self.weather[i - 1]["time"] <= 5400000:
            return self.weather[i - 1]
        return None

    def _limit(self):
        total = sum(len(t["points"]) for t in self.tracks.values())
        if len(self.tracks) <= self.max_tracks and total <= self.max_fixes:
            return
        for t in sorted(self.tracks.values(), key=lambda t: t["points"][-1]["time"]):
            if len(self.tracks) <= self.max_tracks and total <= self.max_fixes:
                break
            total -= len(t["points"])
            del self.tracks[t["key"]]
            cutoff = t["points"][-1]["batch"]
        # Evicted observations must not look like hours of confirmed zero traffic.
        self.batches = [stamp for stamp in self.batches if stamp > cutoff]

    def prune(self, now):
        cutoff = int(now.timestamp() * 1000) - self.window
        old_scores = len(self.scores)
        self.scores = {
            t: r for t, r in self.scores.items() if t > cutoff + self.window - self.score_window
        }
        old_forecasts = len(self.forecasts)
        self.forecasts = [f for f in self.forecasts if f["time"] > cutoff]
        old_weather = len(self.weather)
        self.weather = [w for w in self.weather if w["time"] > cutoff]
        old = len(self.batches)
        self.batches = [b for b in self.batches if b > cutoff]
        removed = (
            len(self.batches) != old
            or len(self.scores) != old_scores
            or len(self.weather) != old_weather
            or len(self.forecasts) != old_forecasts
        )
        for key, track in list(self.tracks.items()):
            points = track["points"]
            while points and points[0]["time"] <= cutoff:
                points.pop(0)
                removed = True
            if not points:
                del self.tracks[key]
        if removed and self.changed:
            self.changed()

    def record(self, aircraft, interval, now=None, *, missing=()):
        now = now or datetime.now(UTC)
        self.prune(now)
        self.poll += 1
        self.interval = interval
        batch = int(now.timestamp() * 1000)
        modified = not self.batches or self.batches[-1] != batch
        if modified:
            self.batches.append(batch)
            del self.batches[:-21000]
        latest = {t["id"]: t for t in self.tracks.values()}
        for lost in missing:
            track = latest.get(lost["id"])
            if (
                track
                and lost.get("outcome")
                and track["points"][-1]["time"]
                == int(datetime.fromisoformat(lost["observed"]).timestamp() * 1000)
                and track.get("outcome") != lost["outcome"]
            ):
                track["outcome"] = lost["outcome"]
                track.pop("landing_evidence", None)
                if lost.get("landing_evidence"):
                    track["landing_evidence"] = lost["landing_evidence"]
                modified = True
        for p in aircraft:
            ident = p.get("id")
            if not ident or not p.get("observed"):
                continue
            stamp = int(datetime.fromisoformat(p["observed"]).timestamp() * 1000)
            if not -10000 <= now.timestamp() * 1000 - stamp < self.window:
                continue
            previous = latest.get(ident)
            last = previous["points"][-1] if previous else None
            if last and stamp <= last["time"]:
                continue
            registration = p.get("registration")
            name = (p.get("callsign") or "").strip()
            if (
                len(name) < 2
                or name.upper() in {"N/A", "UNKNOWN", "NULL", "NONE"}
                or not name.strip("-?")
                or name == ident
            ):
                name = registration or ident
            if not previous or (
                stamp - last["time"] > max(900, interval * 2 + 120) * 1000
                or (
                    registration
                    and previous["registration"]
                    and previous["registration"] != registration
                )
                or (
                    previous["name"] != name
                    and name not in (ident, registration)
                    and previous["name"] not in (ident, registration)
                )
            ):
                previous = {
                    "key": uuid4().hex,
                    "id": ident,
                    "name": name,
                    "registration": registration,
                    "points": [],
                }
                self.tracks[previous["key"]] = previous
                last = None
            previous["registration"] = previous["registration"] or registration
            if name not in (ident, registration) or previous["name"] == ident:
                previous["name"] = name
            gap = bool(
                last
                and (
                    previous["poll"] != self.poll - 1
                    or stamp - last["time"] > (interval + 120) * 1000
                )
            )
            if gap:
                reason = (
                    "restart"
                    if previous["poll"] == -1
                    else "missing"
                    if previous["poll"] != self.poll - 1
                    else "delay"
                )
            previous.pop("outcome", None)
            previous.pop("landing_evidence", None)
            previous["poll"] = self.poll
            modified = True
            for key in ("booking_code", "flight_number"):
                if p.get(key):
                    previous[key] = p[key]
            previous["points"].append(
                {
                    "time": stamp,
                    "batch": batch,
                    "event": p.get("airport_event"),
                    **{k: p[k] for k in ("runway_hint", "maneuver") if p.get(k)},
                    "approach": bool(p.get("approach")),
                    "x": p["east_km"],
                    "y": p["north_km"],
                    "alt": p.get("altitude_ft"),
                    "speed": p.get("speed_kt"),
                    "track": p.get("track"),
                    "vertical": p.get("vertical_fpm"),
                    "ground": bool(p.get("ground")),
                    "type": p.get("aircraft_type"),
                    "airline": p.get("airline"),
                    **{
                        field: p[field]
                        for field in ("origin", "destination")
                        if p.get(field) in PLACES
                    },
                    "phase": phase(p),
                    "uncertain": bool(p.get("uncertain")),
                    "gap": gap,
                    **({"break_reason": reason} if gap else {}),
                }
            )
            del previous["points"][: -self.max_points]
        if modified:
            self._limit()
            if self.changed:
                self.changed()

    def match_routes(self, board):
        """Retain unambiguous endpoints from already matched local services."""
        modified = False
        for direction, field in (("arrivals", "origin"), ("departures", "destination")):
            candidates = defaultdict(set)
            for row in board.get(direction, []):
                if (
                    not row.get("id")
                    or not row.get("time")
                    or row.get("cancelled")
                    or row.get(field) not in PLACES
                ):
                    continue
                when = int(datetime.fromisoformat(row["time"]).timestamp() * 1000)
                visits = [
                    t
                    for t in self.tracks.values()
                    if t["id"] == row["id"]
                    and (not row.get("registration") or row["registration"] == t["registration"])
                    and (not row.get("callsign") or row["callsign"] == t["name"])
                    and t["points"][0]["time"] - 300000 <= when <= t["points"][-1]["time"] + 900000
                ]
                if len(visits) == 1:
                    candidates[visits[0]["key"]].add(row[field])
            services = board.get("_services", {}).get(direction, [])
            if services:
                for key, code in scheduled_routes(services, self.tracks.values(), direction[:-1]):
                    if key not in candidates:
                        candidates[key].add(code)
            for key, codes in candidates.items():
                t = self.tracks[key]
                code = next(iter(codes))
                if (
                    not code
                    or len(codes) != 1
                    or any(p.get(field) and p[field] != code for p in t["points"])
                ):
                    if t.pop("matched_" + field, None):
                        modified = True
                    continue
                if t.get("matched_" + field) != code:
                    t["matched_" + field] = code
                    modified = True
        if modified and self.changed:
            self.changed()

    def identity_context(self):
        """Bounded visit evidence for display. Never rewrite a received observation."""
        types = defaultdict(set)
        addresses = defaultdict(set)
        peaks = {}
        rates = {}
        visit_types = defaultdict(set)
        type_peaks = {}
        carriers = {}
        conflicts = set()
        for t in self.tracks.values():
            reg = t.get("registration")
            _, operator = flight_code(t["name"])
            carrier = AIRLINES.get(operator)
            if carrier:
                carriers[t["key"]] = carrier[1]
            if reg:
                addresses[t["id"]].add(reg)
            for p in t["points"]:
                if p.get("uncertain"):
                    continue
                if p.get("type"):
                    visit_types[t["key"]].add(p["type"])
                    if reg:
                        types[reg].add(p["type"])
                if not p.get("ground") and isinstance(p.get("vertical"), (int, float)):
                    rates[t["key"]] = max(rates.get(t["key"], 0), abs(p["vertical"]))
                if not p.get("ground") and isinstance(p.get("speed"), (int, float)):
                    peaks[t["key"]] = max(peaks.get(t["key"], 0), p["speed"])
                    if reg and p.get("type"):
                        group = (reg, p["type"])
                        type_peaks[group] = max(type_peaks.get(group, 0), p["speed"])
                if carrier and p.get("airline") and p["airline"] != carrier[1]:
                    conflicts.add(t["key"])
        return {
            t["key"]: {
                "peak": peaks.get(t["key"]),
                "registration_peak": type_peaks.get(
                    (t.get("registration"), t["points"][-1].get("type"))
                ),
                "callsign_operator": carriers.get(t["key"]),
                "operator_conflict": t["key"] in conflicts,
                "rate": rates.get(t["key"]),
                "type_changed": len(visit_types[t["key"]]) > 1
                or len(types[t.get("registration")]) > 1,
                "registration_changed": len(addresses[t["id"]]) > 1,
            }
            for t in self.tracks.values()
        }

    def with_identity(self, aircraft):
        """Only attach context to a visit containing the exact live fix."""
        context = self.identity_context()
        latest = {t["id"]: t for t in self.tracks.values()}
        result = []
        for plane in aircraft:
            t = latest.get(plane.get("id"))
            if (
                t
                and plane.get("observed")
                and t["points"][-1]["time"]
                == int(datetime.fromisoformat(plane["observed"]).timestamp() * 1000)
            ):
                plane = {**plane, "identity_context": context[t["key"]]}
            result.append(plane)
        return result

    def trends(self, start, interval, now=None):
        """Include empty polls. Never turn a missing day into zero traffic."""
        days = []
        for i in range(6, -1, -1):
            day = start - i * DAY
            days.append(
                {
                    "day": datetime.fromtimestamp(day / 1000, SAST).date().isoformat(),
                    "polls": 0,
                    "hourly": [None] * 24,
                    "covered_ms": 0,
                    "first": None,
                    "last": None,
                    "gaps": 0,
                    "aircraft": set(),
                    "arrivals": 0,
                    "departures": 0,
                }
            )

        def index(t):
            return int((t - start) // DAY) + 6

        for stamp in self.batches:
            i = index(stamp)
            if 0 <= i < 7:
                row = days[i]
                row["polls"] += 1
                midnight = start + (i - 6) * DAY
                hour = int((stamp - midnight) // 3600000)
                if row["hourly"][hour] is None:
                    row["hourly"][hour] = set()
                # Each successful poll represents at most one polling interval.
                # Count only the union of those intervals within this SAST day.
                row["covered_ms"] += max(0, min(interval * 1000, stamp - (row["last"] or midnight)))
                row["first"] = row["first"] or stamp
                if row["last"] and stamp - row["last"] > (interval + 120) * 1000:
                    row["gaps"] += 1
                row["last"] = stamp
        for t in self.tracks.values():
            for p in t["points"]:
                i = index(p["batch"])
                if not 0 <= i < 7 or p["uncertain"]:
                    continue
                row = days[i]
                row["aircraft"].add(t["id"])
                hour = datetime.fromtimestamp(p["batch"] / 1000, SAST).hour
                if row["hourly"][hour] is None:
                    row["hourly"][hour] = set()
                row["hourly"][hour].add(t["id"])
                if p.get("event") in ("arrival", "departure"):
                    row[p["event"] + "s"] += 1
        for i, row in enumerate(days):
            midnight = start + (i - 6) * DAY
            margin = (interval + 120) * 1000
            row["hourly"] = [None if ids is None else len(ids) for ids in row["hourly"]]
            covered = row.pop("covered_ms")
            row["coverage"] = round(covered * 100 / DAY, 1) if row["polls"] else None
            if now and row["polls"]:
                elapsed = int(now.timestamp() * 1000) - midnight
                if 0 < elapsed < DAY:
                    row["elapsed_coverage"] = round(min(100, covered * 100 / elapsed), 1)
            row["aircraft"] = len(row["aircraft"]) if row["polls"] else None
            row["partial"] = bool(
                row["polls"]
                and (
                    row["gaps"]
                    or row["first"] > midnight + margin
                    or row["last"] < midnight + DAY - margin
                )
            )
        return days

    def week(self, start):
        """Count each reliable aircraft once per observed hour, even across track splits."""
        groups = defaultdict(lambda: defaultdict(set))
        seen = {}
        movements = [[0, 0] for _ in range(24)]
        visits = defaultdict(list)
        for track in self.tracks.values():
            for point in track["points"]:
                stamp = point["batch"]
                if point["uncertain"] or not start - 6 * DAY <= stamp < start + DAY:
                    continue
                if track.get("registration"):
                    visits[track["registration"]].append(point["time"])
                    groups["returns"][track["registration"]].add(track["key"])
                hour = int((stamp - start) % DAY // 3600000)
                bucket = seen.setdefault((track["id"], stamp // 3600000), {})
                for key, value in (
                    ("registrations", track.get("registration")),
                    ("airlines", point.get("airline")),
                    ("types", point.get("type")),
                ):
                    if value:
                        bucket[key] = value
                        groups[key][value].add(track["key"])
                event = point.get("event")
                if event in ("arrival", "departure"):
                    movements[hour][int(event == "departure")] += 1
        ranks = {
            key: Counter(v[key] for v in seen.values() if key in v).most_common(8)
            for key in ("airlines", "types", "registrations")
        }
        returning = Counter()
        for reg, times in visits.items():
            times.sort()
            count = sum(b - a >= 1800000 for a, b in zip(times, times[1:], strict=False))
            if count:
                returning[reg] = 1 + count
        ranks["returns"] = returning.most_common(8)
        return {
            "movements": movements,
            "samples": len(seen),
            **ranks,
            "groups": {
                field: {name: sorted(groups[field][name]) for name, _ in top}
                for field, top in ranks.items()
            },
        }

    def compare(self, start, now, length):
        """Pair observed SAST hours only. Apply the same clock cutoff to both windows."""
        end = min(start + DAY, int(now.timestamp() * 1000) + 1)
        base = start - (length - 1) * DAY
        span = length * DAY

        def slot(stamp):
            period = int(stamp < base)
            offset = stamp + period * span - base
            if 0 <= offset < end - base:
                return period, offset // 3600000
            return None

        observed = [set(), set()]
        for stamp in self.batches:
            if pair := slot(stamp):
                observed[pair[0]].add(pair[1])
        shared = observed[0] & observed[1]
        if not shared:
            return None
        samples = [{}, {}]
        for t in self.tracks.values():
            for p in t["points"]:
                pair = slot(p["batch"])
                if not pair or pair[1] not in shared or p["uncertain"]:
                    continue
                samples[pair[0]][t["id"], pair[1]] = p
        result = {"hours": len(shared), "totals": [len(s) for s in samples]}
        for field in ("type", "airline"):
            ranks = [Counter(p[field] for p in s.values() if p.get(field)) for s in samples]
            result[field] = [
                (k, ranks[0][k], ranks[1][k]) for k, _ in (ranks[0] + ranks[1]).most_common(4)
            ]
        return result

    def profile(self, registration):
        """Group retained reports into visits using the same silence interval as the log."""

        def normal(value):
            return "".join(c for c in (value or "").upper() if c.isalnum())

        reg = normal(registration)
        times = sorted(
            p["time"]
            for t in self.tracks.values()
            if reg and normal(t.get("registration")) == reg
            for p in t["points"]
            if not p["uncertain"]
        )
        if not times:
            return None
        # Restrict rarity to the retained local sample, not global fleet size.
        models = defaultdict(set)
        types = []
        for t in self.tracks.values():
            for p in t["points"]:
                if p.get("type") and not p["uncertain"]:
                    models[p["type"]].add(t["id"])
                    if normal(t.get("registration")) == reg:
                        types.append((p["time"], p["type"]))
        model = max(types)[1] if types else None
        return {
            "model": model,
            "type_count": len(models[model]),
            "sample": len(set().union(*models.values())),
            "first": times[0],
            "last": times[-1],
            "visits": 1 + sum(b - a >= 1800000 for a, b in zip(times, times[1:], strict=False)),
        }

    def read(
        self,
        key=None,
        now=None,
        *,
        day=None,
        minutes=None,
        interval=210,
        follow=None,
        visits=None,
        profile=None,
        include_weather=False,
    ):
        now = now or datetime.now(UTC)
        self.prune(now)
        if visits:
            # Small, permission-checked batches for the replay browser. No
            # station data or additional provider requests are needed here.
            fields = (
                "time",
                "x",
                "y",
                "alt",
                "speed",
                "vertical",
                "track",
                "ground",
                "type",
                "uncertain",
                "maneuver",
                "gap",
                "airline",
            )
            return {
                "visits": {
                    k: [
                        {f: point[f] for f in fields if f in point}
                        for point in self.tracks[k]["points"]
                    ]
                    for k in visits[:24]
                    if k in self.tracks
                }
            }
        if profile:
            return {"profile": self.profile(profile)}
        if key is not None or follow:
            track = (
                self.tracks.get(key)
                if key
                else next((t for t in reversed(self.tracks.values()) if t["id"] == follow), None)
            )
            if track:
                track = {**track, "identity_context": self.identity_context()[track["key"]]}
            if track and include_weather:
                track = {
                    **track,
                    "points": [
                        {**p, "station": self.weather_at(p["time"])} for p in track["points"]
                    ],
                }
            return {"track": track}
        if day:
            start = int(datetime.fromisoformat(day).replace(tzinfo=SAST).timestamp() * 1000)
            low, high = minutes or (0, 1440)
            lo, hi = start + low * 60000, start + high * 60000
            if minutes:
                # Group only fixes seen together. Never carry a missing plane
                # forward or manufacture positions between radar snapshots.
                # Compare against the entire retained window, even if the
                # viewer has selected only a few minutes for replay.
                context = self.identity_context()
                first = {}
                types = defaultdict(set)
                for t in self.tracks.values():
                    reg = t.get("registration")
                    for p in t["points"]:
                        if p.get("uncertain"):
                            continue
                        if reg:
                            first[reg] = min(
                                first.get(reg, (p["time"], t["key"])), (p["time"], t["key"])
                            )
                        if p.get("type"):
                            types[p["type"]].add(t["id"])
                batches = defaultdict(list)
                for t in self.tracks.values():
                    for p in t["points"]:
                        if lo <= p["batch"] < hi:
                            endpoint = "destination" if p.get("event") == "departure" else "origin"
                            route = p.get(endpoint) or t.get("matched_" + endpoint)
                            batches[p["batch"]].append(
                                {
                                    **p,
                                    "id": t["id"],
                                    "key": t["key"],
                                    "booking": t.get("booking_code"),
                                    "identity_context": context[t["key"]],
                                    "first_visit": first.get(t.get("registration"), (None, None))[1]
                                    == t["key"],
                                    "rare_type": len(types.get(p.get("type"), ())) == 1,
                                    **(
                                        {"route_match": route}
                                        if route and not p.get(endpoint)
                                        else {}
                                    ),
                                    "foreign_operator": p.get("airline") in FOREIGN_OPERATORS,
                                    "international": route in PLACES and PLACES[route][2] != "ZA",
                                    **(
                                        {
                                            "outcome": t["outcome"],
                                            "landing_evidence": t.get("landing_evidence"),
                                        }
                                        if p is t["points"][-1] and t.get("outcome")
                                        else {}
                                    ),
                                    "name": t["name"],
                                    "registration": t["registration"],
                                }
                            )
                frames = []
                for stamp, planes in sorted(batches.items()):
                    frames.append(
                        {
                            "time": stamp,
                            **({"station": self.weather_at(stamp)} if include_weather else {}),
                            "planes": planes,
                            "gap": bool(
                                frames and stamp - frames[-1]["time"] > (interval + 120) * 1000
                            ),
                        }
                    )
                return {"frames": frames}
            trend = self.trends(start, interval, now)
            context = self.identity_context()
            daily = activity(
                (t, p) for t in self.tracks.values() for p in t["points"] if lo <= p["batch"] < hi
            )
            for case in daily["cases"]:
                case["identity_context"] = context[case["key"]]
            return {
                "trend": trend,
                "same_day": self.compare(start, now, 1),
                "same_week": self.compare(start, now, 7) if self.window > 7 * DAY else None,
                "week": self.week(start),
                "activity": daily,
            }
        rows = []
        context = self.identity_context()
        for track in self.tracks.values():
            points = track["points"]
            rows.append(
                {
                    "key": track["key"],
                    "id": track["id"],
                    "name": track["name"],
                    "registration": track["registration"],
                    "flight": track.get("flight_number"),
                    "booking": track.get("booking_code"),
                    "type": points[-1]["type"],
                    "identity_context": context[track["key"]],
                    "speed": points[-1].get("speed"),
                    "vertical": points[-1].get("vertical"),
                    "ground": points[-1].get("ground"),
                    "start": points[0]["time"],
                    "end": points[-1]["time"],
                    "count": len(points),
                    "phase": track.get("outcome") or points[-1]["phase"],
                    "runway_hint": next(
                        (p["runway_hint"] for p in reversed(points) if p.get("runway_hint")), None
                    ),
                    "maneuver": next(
                        (p["maneuver"] for p in reversed(points) if p.get("maneuver")), None
                    ),
                }
            )
        return {"tracks": sorted(rows, key=lambda r: r["end"], reverse=True)}

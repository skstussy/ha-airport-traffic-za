"""Bounded, local aircraft observations. No coordinates of the radar centre."""

from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta, timezone
from math import isfinite
from uuid import uuid4

WINDOW = 2 * 3600 * 1000
MAX_TRACKS = 100
MAX_POINTS = 60
SAST = timezone(timedelta(hours=2))
DAY = 86400000
MAX_FIXES = 16000


def activity(samples):
    """Summarise actual observations. An aircraft counts once per hour and day."""
    aircraft = {}
    airlines = Counter()
    types = Counter()
    events = Counter()
    hours = [set() for _ in range(24)]
    peaks = {}
    for track, p in samples:
        if p["uncertain"]:
            continue
        ident = track["id"]
        hours[datetime.fromtimestamp(p["batch"] / 1000, SAST).hour].add(ident)
        if p.get("event") in ("arrival", "departure"):
            events[p["event"]] += 1
        airline, kind = aircraft.get(ident, (None, None))
        aircraft[ident] = (p.get("airline") or airline, p.get("type") or kind)
        if not p["ground"]:
            for key in ("speed", "alt"):
                v = p.get(key)
                if v is not None and (key not in peaks or v > peaks[key]["value"]):
                    peaks[key] = {"value": v, "name": track["name"], "time": p["time"]}
    for airline, kind in aircraft.values():
        airlines[airline or "Unknown"] += 1
        types[kind or "Unknown"] += 1
    return {
        "aircraft": len(aircraft),
        "arrivals": events["arrival"],
        "departures": events["departure"],
        "hourly": list(map(len, hours)),
        "airlines": airlines.most_common(),
        "types": types.most_common(),
        "peaks": peaks,
    }


class FlightHistory:
    """One radar centre per instance. Discard older fixes even on read during an outage."""

    def __init__(self, days=0, changed=None):
        self.tracks = {}
        self.poll = 0
        self.flush = None
        self.interval = 210
        self.window = days * DAY if days in (1, 7) else WINDOW
        self.max_tracks = 2000 if days else MAX_TRACKS
        self.max_points = 120 if days else MAX_POINTS
        self.changed = changed

    def snapshot(self):
        # Detach containers before HA serialises them on the executor.
        return [{**track, "points": list(track["points"])} for track in self.tracks.values()]

    def restore(self, tracks, now=None):
        """A restart breaks continuity, even after a brief outage."""
        now = now or datetime.now(UTC)
        if not isinstance(tracks, list):
            return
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
        self._limit()

    def _limit(self):
        total = sum(len(t["points"]) for t in self.tracks.values())
        if len(self.tracks) <= self.max_tracks and total <= MAX_FIXES:
            return
        for t in sorted(self.tracks.values(), key=lambda t: t["points"][-1]["time"]):
            if len(self.tracks) <= self.max_tracks and total <= MAX_FIXES:
                break
            total -= len(t["points"])
            del self.tracks[t["key"]]

    def prune(self, now):
        cutoff = int(now.timestamp() * 1000) - self.window
        removed = False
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
        modified = False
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
            previous.pop("outcome", None)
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
                    "phase": p.get("flight_phase")
                    or p.get("movement")
                    or ("On ground" if p.get("ground") else "Recorded"),
                    "uncertain": bool(p.get("uncertain")),
                    "gap": gap,
                }
            )
            del previous["points"][: -self.max_points]
        if modified:
            self._limit()
            if self.changed:
                self.changed()

    def read(self, key=None, now=None, *, day=None, minutes=None, interval=210):
        now = now or datetime.now(UTC)
        self.prune(now)
        if key is not None:
            return {"track": self.tracks.get(key)}
        if day:
            start = int(datetime.fromisoformat(day).replace(tzinfo=SAST).timestamp() * 1000)
            low, high = minutes or (0, 1440)
            lo, hi = start + low * 60000, start + high * 60000
            if minutes:
                # Group only fixes seen together. Never carry a missing plane
                # forward or manufacture positions between radar snapshots.
                batches = defaultdict(list)
                for t in self.tracks.values():
                    for p in t["points"]:
                        if lo <= p["batch"] < hi:
                            batches[p["batch"]].append(
                                {
                                    **p,
                                    "id": t["id"],
                                    "name": t["name"],
                                    "registration": t["registration"],
                                }
                            )
                frames = []
                for stamp, planes in sorted(batches.items()):
                    frames.append(
                        {
                            "time": stamp,
                            "planes": planes,
                            "gap": bool(
                                frames and stamp - frames[-1]["time"] > (interval + 120) * 1000
                            ),
                        }
                    )
                return {"frames": frames}
            return {
                "activity": activity(
                    (t, p)
                    for t in self.tracks.values()
                    for p in t["points"]
                    if lo <= p["batch"] < hi
                )
            }
        rows = []
        for track in self.tracks.values():
            points = track["points"]
            rows.append(
                {
                    "key": track["key"],
                    "name": track["name"],
                    "registration": track["registration"],
                    "flight": track.get("flight_number"),
                    "booking": track.get("booking_code"),
                    "type": points[-1]["type"],
                    "start": points[0]["time"],
                    "end": points[-1]["time"],
                    "count": len(points),
                    "phase": track.get("outcome") or points[-1]["phase"],
                }
            )
        return {"tracks": sorted(rows, key=lambda r: r["end"], reverse=True)}

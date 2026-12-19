"""Bounded, in-memory aircraft observations. No coordinates of the radar centre."""

from datetime import UTC, datetime
from uuid import uuid4

WINDOW = 2 * 3600 * 1000
MAX_TRACKS = 100
MAX_POINTS = 60


class FlightHistory:
    """One radar centre per instance. Discard older fixes even on read during an outage."""

    def __init__(self):
        self.tracks = {}
        self.poll = 0

    def prune(self, now):
        cutoff = int(now.timestamp() * 1000) - WINDOW
        for key, track in list(self.tracks.items()):
            points = track["points"]
            while points and points[0]["time"] <= cutoff:
                points.pop(0)
            if not points:
                del self.tracks[key]

    def record(self, aircraft, interval, now=None):
        now = now or datetime.now(UTC)
        self.prune(now)
        self.poll += 1
        latest = {t["id"]: t for t in self.tracks.values()}
        for p in aircraft:
            ident = p.get("id")
            if not ident or not p.get("observed"):
                continue
            stamp = int(datetime.fromisoformat(p["observed"]).timestamp() * 1000)
            if not -10000 <= now.timestamp() * 1000 - stamp < WINDOW:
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
            previous["poll"] = self.poll
            previous["points"].append(
                {
                    "time": stamp,
                    "x": p["east_km"],
                    "y": p["north_km"],
                    "alt": p.get("altitude_ft"),
                    "speed": p.get("speed_kt"),
                    "track": p.get("track"),
                    "vertical": p.get("vertical_fpm"),
                    "ground": bool(p.get("ground")),
                    "type": p.get("aircraft_type"),
                    "airline": p.get("airline"),
                    "phase": p.get("movement") or ("On ground" if p.get("ground") else "Recorded"),
                    "uncertain": bool(p.get("uncertain")),
                    "gap": gap,
                }
            )
            del previous["points"][:-MAX_POINTS]
        if len(self.tracks) > MAX_TRACKS:
            for t in sorted(self.tracks.values(), key=lambda t: t["points"][-1]["time"])[
                :-MAX_TRACKS
            ]:
                del self.tracks[t["key"]]

    def read(self, key=None, now=None):
        self.prune(now or datetime.now(UTC))
        if key is not None:
            track = self.tracks.get(key)
            return {"track": track}
        rows = []
        for track in self.tracks.values():
            points = track["points"]
            rows.append(
                {
                    "key": track["key"],
                    "name": track["name"],
                    "registration": track["registration"],
                    "type": points[-1]["type"],
                    "start": points[0]["time"],
                    "end": points[-1]["time"],
                    "count": len(points),
                    "phase": points[-1]["phase"],
                }
            )
        return {"tracks": sorted(rows, key=lambda r: r["end"], reverse=True)}

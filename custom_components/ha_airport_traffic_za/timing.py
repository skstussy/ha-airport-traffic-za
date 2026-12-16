"""Match one radar movement to one service and measure signed schedule differences."""

from collections import defaultdict
from datetime import timedelta

from .feeds import timestamp
from .flight_events import flight_code, identifiers
from .timetable import DIRECTIONS

STAGES = {
    "approaching": "Calculated arrival ETA",
    "landed": "Landing detected",
    "departed": "Departure detected",
}
ALERTS = {"late": "Flight is running late", "early": "Flight is early"}


def comparisons(board, movements, now):
    """Unknown stays unknown. Never infer lateness from an overdue, unobserved flight."""
    result = {"updated": board["updated"], "source": board["source"]}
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
        upcoming, seen = [], []
        for i, flight in enumerate(flights):
            scheduled = flight["scheduled"]
            row = {**flight, "scheduled": scheduled.isoformat()}
            if not flight["cancelled"] and len(matched[i]) == 1:
                obs, when = matched[i][0]
                minutes = round((when - scheduled).total_seconds() / 60)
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
            elif now <= scheduled:
                upcoming.append(row)
        result[direction] = seen + upcoming[:12]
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

"""One-off flight watches. Only observations and explicit board reports create alerts."""

import re
from datetime import timedelta

from .const import AIRPORTS
from .feeds import timestamp
from .timetable import DIRECTIONS, SAST

EVENTS = ("delay", "reported", "approaching", "landed", "departed", "overhead")
THRESHOLDS = (5, 10, 15, 30, 60)


def service_key(direction, row):
    return f"{direction}|{row['flight']}|{row['scheduled']}"


def unique(rows):
    items = list(rows)
    return items[0] if len(items) == 1 else None


def selection(key, radar, timing, now):
    """Resolve an opaque card selection against the actual current feed."""
    for direction in DIRECTIONS:
        row = unique(r for r in timing.get(direction, []) if service_key(direction, r) == key)
        if row and not row["cancelled"] and row.get("movement") not in ("landed", "departed"):
            scheduled = timestamp(row["scheduled"])
            return {
                "key": key,
                "flight": row["flight"],
                "direction": direction,
                "scheduled": row["scheduled"],
                "expires": (scheduled + timedelta(hours=3)).isoformat(),
            }
    for p in radar.get("traffic", {}).get("aircraft", []):
        if (
            not p["ground"]
            and p.get("altitude_ft") is not None
            and key == f"traffic|{p['id']}|{p['callsign']}"
        ):
            return {
                "key": key,
                "flight": p["callsign"],
                "aircraft": p["id"],
                "direction": "traffic",
                "expires": (now + timedelta(hours=2)).isoformat(),
            }
    raise ValueError("This flight has changed or is no longer available. Select it again.")


def options(direction):
    if direction == "traffic":
        return {"delay", "approaching", "landed", "overhead"}
    return {"delay", "reported"} | (
        {"approaching", "landed"} if direction == "arrivals" else {"departed"}
    )


def _time(value):
    return timestamp(value).astimezone(SAST).strftime("%H:%M")


def evaluate(watch, radar, timing, now):
    """Return new event messages and whether this flight has ended."""
    if timestamp(watch["expires"]) <= now:
        return {}, True
    direction = watch["direction"]
    events = {}
    if direction == "traffic":

        def same(row, field):
            return row.get("id") == watch["aircraft"] and row.get(field) == watch["flight"]

        traffic = radar.get("traffic", {})
        for plane in traffic.get("aircraft", []):
            if (
                same(plane, "callsign")
                and not plane["ground"]
                and plane.get("altitude_ft") is not None
                and plane["distance_km"] <= traffic["overhead_km"]
            ):
                events["overhead"] = "Inside your overhead radius."
        row = unique(r for r in timing.get("arrivals", []) if same(r, "callsign"))
        movement = unique(
            r
            for r in radar.get("movements", {}).get("arrivals", [])
            if same(r, "flight")
            and (
                r["status"] == "Approaching" or timestamp(r["time"]) >= timestamp(watch["created"])
            )
        )
        if not row:
            row = dict(movement, movement=movement["status"].lower()) if movement else {}
        elif row.get("movement") == "landed" and not movement:
            row = {}
    else:
        services = timing.get("_services", timing)
        row = (
            unique(
                r for r in services.get(direction, []) if service_key(direction, r) == watch["key"]
            )
            or {}
        )
    report = (row.get("reported_status") or "").lower()
    if row.get("cancelled"):
        events["cancelled"] = (
            "Timetable reports a diversion."
            if "divert" in report
            else "Timetable reports a cancellation."
        )
    elif re.search(r"(?:^|[-–—]\s*)delayed\b", report):
        events["reported"] = "Timetable reports a delay. No radar estimate is implied."
    stage = row.get("movement")
    if stage == "approaching":
        events[stage] = f"Approaching. Calculated ETA {_time(row['time'])} SAST."
    elif stage in ("landed", "departed"):
        events[stage] = f"{stage.title()} at {_time(row['time'])} SAST."
    if stage and row.get("delay_min", 0) >= watch["minutes"]:
        label = "ETA" if stage == "approaching" else stage.title()
        events["delay"] = (
            f"{row['delay_min']} min late. Scheduled {_time(row['scheduled'])}, {label} {_time(row['time'])} SAST."
        )
    terminal = bool(row.get("cancelled")) or stage in ("landed", "departed")
    selected = set(watch["events"])
    if "reported" in selected:
        selected.add("cancelled")
    return {k: v for k, v in events.items() if k in selected and k not in watch["sent"]}, terminal


def notification(watch, events):
    """Combine simultaneous observations into one Companion App alert."""
    iata = AIRPORTS[watch["icao"]].iata
    messages = list(events.values())
    if "delay" in events:
        messages = [events["delay"]]
        if "overhead" in events:
            messages.append(events["overhead"])
    return {"title": f"{watch['flight']} · {iata}", "message": " ".join(messages)}

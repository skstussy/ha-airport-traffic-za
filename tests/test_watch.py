"""Replay one dated service and a local radar aircraft without provider calls."""

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.ha_airport_traffic_za.timing import comparisons
from custom_components.ha_airport_traffic_za.watch import evaluate, notification, options, selection

NOW = datetime(2026, 12, 17, 21, 55, tzinfo=UTC)
KEY = "arrivals|SA327|" + NOW.isoformat()
PLANE = dict(id="a1", callsign="SAA327", altitude_ft=1300, ground=False, distance_km=3)
RADAR = dict(traffic=dict(aircraft=[PLANE], overhead_km=5))


def timetable(delay=None, direction="arrivals", report="", cancelled=False, now=NOW):
    board = dict(arrivals=[], departures=[], source="test", updated=now.isoformat())
    board[direction] = [
        dict(
            flight="SA327",
            airport="JNB",
            scheduled=NOW,
            cancelled=cancelled,
            reported_status=report,
        )
    ]
    movements = {}
    if delay is not None:
        arrival = direction == "arrivals"
        movements[direction] = [
            dict(
                id="a1",
                flight="SAA327",
                status="Approaching" if arrival else "Departed",
                time=(NOW + timedelta(minutes=delay)).isoformat(),
                time_source="calculated" if arrival else "observed",
            )
        ]
    return comparisons(board, movements, now)


def watch(key=KEY):
    target = selection(key, RADAR, timetable(), NOW)
    return dict(
        target,
        icao="FACT",
        events=list(options(target["direction"])),
        minutes=15,
        sent=[],
        created=NOW.isoformat(),
    )


def test_one_off_delay_across_midnight():
    w = watch()
    assert evaluate(w, {}, timetable(), NOW) == ({}, False)
    assert "delay" not in evaluate(w, {}, timetable(14), NOW)[0]
    events, done = evaluate(w, {}, timetable(15), NOW)
    assert not done and set(events) == {"delay", "approaching"}
    assert notification(w, events) == dict(
        title="SA327 · CPT", message="15 min late. Scheduled 23:55, ETA 00:10 SAST."
    )
    w["sent"].extend(events)
    assert evaluate(w, {}, timetable(25), NOW) == ({}, False)
    assert evaluate(w, {}, timetable(25), NOW + timedelta(days=1)) == ({}, True)
    assert evaluate(w, {}, timetable(25, "departures"), NOW) == ({}, False)


def test_source_report_when_radar_is_down_or_row_no_longer_visible():
    w = watch()
    later = NOW + timedelta(minutes=45)
    board = timetable(now=later, report="En Route - Delayed")
    assert board["arrivals"] == []
    assert evaluate(w, {}, {}, later) == ({}, False)
    events, done = evaluate(w, {}, board, later)
    assert set(events) == {"reported"} and not done
    w["sent"].append("reported")
    assert evaluate(w, {}, board, later) == ({}, False)
    events, done = evaluate(w, {}, timetable(report="Diverted", cancelled=True), later)
    assert done and "diversion" in events["cancelled"]


def test_departure():
    board = timetable(direction="departures")
    target = selection(KEY.replace("arrivals", "departures"), {}, board, NOW)
    events, done = evaluate(
        dict(target, events=["delay", "departed"], minutes=15, sent=[]),
        {},
        timetable(30, "departures"),
        NOW,
    )
    assert done and set(events) == {"delay", "departed"}


def test_ambiguous_or_stale_selection_rejected():
    data = timetable()
    data["arrivals"] *= 2
    with pytest.raises(ValueError):
        selection(KEY, {}, data, NOW)
    with pytest.raises(ValueError):
        selection("traffic|a1|SAA999", RADAR, {}, NOW)
    with pytest.raises(ValueError):
        selection(KEY, {}, timetable(report="Cancelled", cancelled=True), NOW)


def test_airborne_watch_requires_identifiers_and_ground_evidence():
    w = watch("traffic|a1|SAA327")
    events, done = evaluate(w, RADAR, {}, NOW)
    assert not done and set(events) == {"overhead"}
    assert evaluate(w, {}, {}, NOW) == ({}, False)
    changed = dict(traffic=dict(aircraft=[dict(PLANE, callsign="SAA123")], overhead_km=5))
    assert evaluate(w, changed, {}, NOW) == ({}, False)
    events, done = evaluate(w, RADAR, timetable(35), NOW)
    assert not done and set(events) == {"overhead", "approaching", "delay"}
    landing = dict(
        id="a1", flight="SAA327", status="Landed", time=(NOW + timedelta(minutes=5)).isoformat()
    )
    radar = dict(movements=dict(arrivals=[landing]))
    events, done = evaluate(w, radar, {}, NOW + timedelta(minutes=6))
    assert set(events) == {"landed"} and done
    assert evaluate(w, RADAR, {}, NOW + timedelta(hours=2)) == ({}, True)

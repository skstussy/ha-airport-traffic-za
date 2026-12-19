"""History retains only the observed fixes required for bounded replay."""

import json
from datetime import UTC, datetime, timedelta

from custom_components.ha_airport_traffic_za.history import MAX_POINTS, MAX_TRACKS, FlightHistory

NOW = datetime(2026, 12, 19, 12, tzinfo=UTC)


def sample(seconds=0, **changes):
    return {
        "id": "adc001",
        "callsign": "TEST1",
        "registration": "ZS-ABC",
        "aircraft_type": "C172",
        "east_km": 4.2,
        "north_km": 2,
        "speed_kt": 90,
        "altitude_ft": 1500,
        "observed": (NOW + timedelta(seconds=seconds)).isoformat(),
        "latitude": -33.1,
        "longitude": 18.8,
        "private": "exclude",
        **changes,
    }


def test_history_gaps_and_expiry():
    h = FlightHistory()
    h.record([sample()], 210, NOW)
    h.record([], 210, NOW + timedelta(seconds=210))
    h.record([sample(420)], 210, NOW + timedelta(seconds=420))
    h.record([sample(420)], 210, NOW + timedelta(seconds=425))
    rows = h.read(now=NOW + timedelta(seconds=425))["tracks"]
    assert len(rows) == 1 and rows[0]["count"] == 2
    key = rows[0]["key"]
    track = h.read(key, NOW + timedelta(seconds=425))["track"]
    assert track["points"][1]["gap"] and track["points"][0]["x"] == 4.2
    assert all(k not in json.dumps(track) for k in ["latitude", "longitude", "private"])
    assert h.read(key, NOW + timedelta(hours=2))["track"]["points"] == track["points"][-1:]
    assert h.read(key, NOW + timedelta(hours=3))["track"] is None
    assert h.read(now=NOW + timedelta(hours=3)) == {"tracks": []}


def test_history_identity_and_limits():
    h = FlightHistory()
    for i, updates in enumerate(
        ({}, {"registration": "ZS-XYZ"}, {"callsign": "TEST2", "registration": "ZS-XYZ"})
    ):
        h.record([sample(i * 60, **updates)], 60, NOW + timedelta(seconds=i * 60))
    assert len(h.tracks) == 3
    h.record(
        [sample(1800, callsign="TEST2", registration="ZS-XYZ")], 60, NOW + timedelta(seconds=1800)
    )
    assert len(h.tracks) == 4
    h = FlightHistory()
    for i in range(MAX_POINTS + 5):
        h.record([sample(i * 30)], 30, NOW + timedelta(seconds=i * 30))
    assert h.read(now=NOW + timedelta(seconds=2100))["tracks"][0]["count"] == MAX_POINTS
    h.record(
        [sample(2200, id=str(n)) for n in range(MAX_TRACKS)], 30, NOW + timedelta(seconds=2200)
    )
    assert len(h.tracks) == MAX_TRACKS
    assert not any(t["id"] == "adc001" for t in h.tracks.values())


def test_partial_callsign_uses_registration():
    h = FlightHistory()
    for i, name in enumerate(["N", "UNKNOWN", "TEST1", "?"]):
        h.record([sample(i, callsign=name)], 210, NOW + timedelta(seconds=i))
        assert h.read(now=NOW)["tracks"][0]["name"] == ("ZS-ABC" if i < 2 else "TEST1")
    assert len(h.tracks) == 1

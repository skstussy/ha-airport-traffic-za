"""Offline replay checks for exact matching and per-aircraft device triggers."""

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.ha_airport_traffic_za.feeds import aircraft
from custom_components.ha_airport_traffic_za.flight_events import (
    AIRLINES,
    FlightEvents,
    identifiers,
    match_key,
)
from custom_components.ha_airport_traffic_za.movements import MovementTracker

NOW = datetime(2026, 12, 17, tzinfo=UTC)
APPROACH = dict(
    hex="00abcd",
    flight="SAA0327",
    r="ZS-ABC",
    lat=-33.90,
    lon=18.59,
    alt_baro=1650,
    track=166,
    gs=150,
    baro_rate=-680,
)


def report(tracker, sec, *rows):
    now = NOW + timedelta(seconds=sec)
    planes = aircraft(rows, tracker.centre, 40, False, now)
    return {
        "traffic": {"aircraft": planes, "overhead_km": 5},
        **tracker.update(planes, now),
    }


@pytest.mark.parametrize("code", AIRLINES)
def test_booking_alias(code):
    iata = AIRLINES[code][0]
    assert match_key("airline", iata.lower()) == code
    assert match_key("flight_number", f"{iata.lower()} 020") == code + "20"
    assert match_key("flight_number", code + "20A") != code + "20"


def test_exact_values_and_missing_identifiers():
    assert match_key("registration", " zs - abc ") == "ZSABC"
    assert match_key("flight_number", "SA32") != match_key("flight_number", "SAA327")
    assert match_key("flight_number", "4z 123") == "LNK123"
    assert match_key("airline", "xyz") == "XYZ"
    assert match_key("airline", "*") == ""
    assert match_key("registration", "ZS-*") == ""
    assert match_key("flight_number", "SAA") == ""
    assert not any(identifiers({"id": "ABC123", "callsign": "ABC123"}).values())
    reg = identifiers({"id": "ABC123", "callsign": "ZS-123", "registration": "ZS-123"})
    assert reg == {"registration": {"ZS123"}, "airline": set(), "flight_number": set()}
    assert identifiers({"id": "a", "callsign": "ABC345"})["airline"] == {"ABC"}


def test_first_report_and_missing_reports():
    tracker, events = MovementTracker("FACT"), FlightEvents()
    assert not events.update(report(tracker, 0, APPROACH))
    assert not events.update(report(tracker, 60))
    assert not events.update(report(tracker, 120, APPROACH))
    assert not events.update(report(tracker, 180))
    assert not events.update(report(tracker, 240))
    assert events.update(report(tracker, 300, APPROACH))


def test_approach_overhead_and_landing_with_missing_ground_identity():
    tracker, events = MovementTracker("FACT"), FlightEvents()
    events.update(report(tracker, 0))
    seen = events.update(report(tracker, 60, APPROACH))
    assert {(event, kind, key) for event, kind, key, _ in seen} == {
        (event, kind, key)
        for event in ("detected", "approaching")
        for kind, key in (
            ("airline", "SAA"),
            ("flight_number", "SAA327"),
            ("registration", "ZSABC"),
        )
    }
    closer = dict(APPROACH, lat=-33.94, lon=18.60, alt_baro=850)
    assert [m for m, *_ in events.update(report(tracker, 120, closer))] == ["overhead"] * 3
    ground = dict(closer, lat=-33.974, lon=18.604, alt_baro="ground", flight="", r=None)
    landed = events.update(report(tracker, 180, ground))
    assert {(m, key) for m, _, key, _ in landed} == {
        ("landed", key) for key in ("SAA", "SAA327", "ZSABC")
    }
    assert not events.update(report(tracker, 240, ground))


def test_independent_aircraft_same_airline_and_departure_history():
    tracker, events = MovementTracker("FACT"), FlightEvents()
    events.update(report(tracker, 0))
    second = dict(APPROACH, hex="00bcde", flight="SAA329", r="ZS-DEF")
    both = events.update(report(tracker, 60, APPROACH, second))
    assert sum(m == "approaching" and key == "SAA" for m, _, key, _ in both) == 2
    assert not events.update(report(tracker, 120, second))
    departing = dict(
        APPROACH,
        hex="ff0001",
        flight="MAU844",
        r="3B-NCM",
        lat=-34.04,
        lon=18.62,
        baro_rate=1200,
        alt_baro=2200,
    )
    takeoff = events.update(report(tracker, 180, departing))
    assert {(kind, key) for m, kind, key, _ in takeoff if m == "departed"} == {
        ("airline", "MAU"),
        ("flight_number", "MAU844"),
        ("registration", "3BNCM"),
    }
    assert not events.update(report(tracker, 240))


def test_optional_provider_separate_number_and_callsign():
    row = dict(APPROACH, fr24_id="fa", callsign="BAW5AZ", flight="BA59", reg="G-ABCD", alt=1000)
    plane = aircraft([row], (-33.974, 18.604), 40, True, NOW)[0]
    assert identifiers(plane)["flight_number"] == {"BAW5AZ", "BAW59"}
    assert identifiers(plane)["airline"] == {"BAW"}

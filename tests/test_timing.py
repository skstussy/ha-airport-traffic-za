"""Check matching, time zones, calendar privacy and the public board format offline."""

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.ha_airport_traffic_za.feeds import FeedError
from custom_components.ha_airport_traffic_za.timetable import SAST, calendar_rows, parse_page
from custom_components.ha_airport_traffic_za.timing import TimingAlerts, comparisons

NOW = datetime(2026, 12, 16, 22, 10, tzinfo=UTC)
BLOCK = datetime(2026, 12, 17, 0, tzinfo=SAST)
HEADER = "<option selected>2026-12-17 Today</option><option selected>00:00 - 06:00</option>"
PAGE = (
    HEADER
    + """
<div class="flight-row"><div class="flight-col__dest">City <span>(JNB)</span></div>
<div class="flight-col__hour">00:15</div>
<div class="flight-col__flight"><a href="/flight-status.php?arrival=SA303">SA303</a>
<div>BA123</div></div><div class="flight-col__status"><a>Scheduled [+]</a></div></div>
"""
)


def test_parse_page():
    assert parse_page(PAGE, "arrivals", BLOCK) == [
        dict(
            flight="SA303",
            airport="JNB",
            scheduled=NOW + timedelta(minutes=5),
            cancelled=False,
            city="City",
            airline=None,
            reported_status="Scheduled",
        )
    ]
    assert parse_page(PAGE.replace("Scheduled", "Cancelled"), "arrivals", BLOCK)[0]["cancelled"]
    assert parse_page(HEADER + '<div class="flights-not-found"></div>', "arrivals", BLOCK) == []


@pytest.mark.parametrize(
    "html",
    [
        "Challenge",
        HEADER,
        PAGE.replace("00:15", "24:12"),
        PAGE.replace("00:15", "06:10"),
        PAGE.replace("12-17", "12-16"),
        PAGE.replace("arrival=", "departure="),
    ],
)
def test_bad_timetables(html):
    with pytest.raises(FeedError):
        parse_page(html, "arrivals", BLOCK)


def event(title="ARR SA303 JNB", minutes=-20):
    return dict(
        start=(NOW + timedelta(minutes=minutes)).isoformat(), summary=title, description="private"
    )


def test_calendar():
    items = [
        event(),
        event("dep 4z215", 20),
        event("Personal"),
        event("ARR abc"),
        event("ARR SA345", 400),
        dict(summary="ARR SA303", start="2026-12-17"),
    ]
    data = calendar_rows(items, NOW)
    assert len(data["arrivals"]) == len(data["departures"]) == 1
    assert data["departures"][0]["flight"] == "4Z215"
    assert "private" not in str(data) and "Personal" not in str(data)
    result = comparisons(data, {}, NOW)
    assert result["scheduled_departure"] == NOW + timedelta(minutes=20)
    assert result["estimated_delay"] is None and result["estimated_late"] is None


def obs(flight="SAA0303", status="Approaching", minutes=0):
    return dict(
        id="abc",
        flight=flight,
        status=status,
        registration="ZS-ABC",
        time=(NOW + timedelta(minutes=minutes)).isoformat(),
        time_source="calculated" if status == "Approaching" else "observed",
    )


def test_delay_matches_displayed_minutes():
    data = calendar_rows([event(minutes=-17)], NOW)
    result = comparisons(data, dict(arrivals=[obs(minutes=0.9)]), NOW)
    assert result["arrivals"][0]["delay_min"] == 17


def test_cross_midnight_and_average():
    data = calendar_rows([event(), event("DEP FA123", 10)], NOW)
    result = comparisons(data, dict(arrivals=[obs()], departures=[obs("SFR123", "Departed")]), NOW)
    assert result["arrivals"][0]["delay_min"] == 20
    assert result["departures"][0]["delay_min"] == -10
    assert (
        result["estimated_delay"] == 10
        and result["matched_flights"] == 2
        and result["estimated_late"] == 1
    )


@pytest.mark.parametrize(
    "case",
    [
        "cancelled",
        "duplicate",
        "wrong_direction",
        "wrong_flight",
        "late",
        "early",
        "no_radar",
        "two_planes",
    ],
)
def test_no_false_matches(case):
    data = calendar_rows([event()], NOW)
    rows = [obs()]
    if case == "cancelled":
        data["arrivals"][0]["cancelled"] = True
    if case == "duplicate":
        data["arrivals"].append(dict(data["arrivals"][0], scheduled=NOW))
    if case == "wrong_direction":
        data["departures"] = data.pop("arrivals")
        data["arrivals"] = []
    if case == "wrong_flight":
        rows = [obs("SAA303B")]
    if case == "late":
        rows = [obs(minutes=161)]
    if case == "early":
        rows = [obs(minutes=-111)]
    if case == "no_radar":
        rows = []
    if case == "two_planes":
        rows.append(dict(obs(), id="def"))
    assert comparisons(data, dict(arrivals=rows), NOW)["matched_flights"] == 0


@pytest.mark.parametrize(("kind", "sign"), [("early", -1), ("late", 1)])
def test_crossing_and_rearm(kind, sign):
    config = dict(
        type=kind,
        minutes=15,
        movement="approaching",
        filters=dict(flight_number="SAA303", registration="ZSABC", airline="SAA"),
    )
    alerts = TimingAlerts(config)
    for offset in [0, 24, 48]:
        now = NOW + timedelta(hours=offset)
        data = calendar_rows(
            [dict(event(), start=(now - timedelta(minutes=15 * sign)).isoformat())], now
        )
        for value, expected in [(14, 0), (15, 1), (18, 0), (12, 0), (15, 0)]:
            row = dict(obs(), time=(now + timedelta(minutes=(value - 15) * sign)).isoformat())
            result = comparisons(data, dict(arrivals=[row]), now)
            assert len(alerts.update(result, now)) == expected
            other = TimingAlerts(dict(config, filters={"registration": "ZSDEF"}))
            assert not other.update(result, now)
            assert not TimingAlerts(dict(config, movement="landed")).update(result, now)

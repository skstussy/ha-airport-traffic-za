"""Route data, source provenance and local fallbacks for flight lengths."""

from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest

from custom_components.ha_airport_traffic_za import timetable as tt
from custom_components.ha_airport_traffic_za.const import AIRPORTS
from custom_components.ha_airport_traffic_za.feeds import FeedError
from custom_components.ha_airport_traffic_za.flight_events import AIRLINES
from custom_components.ha_airport_traffic_za.route_data import PLACES
from custom_components.ha_airport_traffic_za.timing import comparisons, route_info

NOW = datetime(2026, 12, 17, 7, 40, tzinfo=tt.SAST)
SERVICE = dict(flight="LH574", airport="MUC", scheduled=NOW, cancelled=False)
PAGE = """Flight LH574 Departure Munich (MUC) December 16, 2026
Arrival Cape Town (CPT) December 17, 2026
Scheduled Arrival Time: 07:40
The scheduled flight time gate to gate is: 11:15 hours."""


def test_local_route_assets():
    directory = Path(tt.__file__).parent / "www" / "routes"
    for airport in AIRPORTS.values():
        assert PLACES[airport.iata][2] == "ZA"
    for _, _, country, lat, lon in PLACES.values():
        assert -90 <= lat <= 90 and -180 <= lon <= 180
        svg = (directory / f"flag-{country}.svg").read_text(encoding="utf-8")
        assert "<svg" in svg and "<script" not in svg
    for operator in AIRLINES:
        assert (directory / f"{operator}.png").read_bytes().startswith(b"\x89PNG")


def test_arrival_and_departure():
    for direction in tt.DIRECTIONS:
        data = dict(SERVICE, duration_source="scheduled", duration_min=675)
        places = {}
        route_info(data, "CPT", direction, places)
        assert data["airline"] == "Lufthansa" and data["operator"] == "DLH"
        assert data["origin"] == ("MUC" if direction == "arrivals" else "CPT")
        assert data["destination"] == ("CPT" if direction == "arrivals" else "MUC")
        assert 9170 < data["distance_km"] < 9190
        assert data["duration_min"] == 675 and data["duration_source"] == "scheduled"
        assert places["MUC"]["country"] == "DE"


def test_missing_endpoint_and_duration_estimates():
    row = dict(flight="FA312", airport="HLA")
    places = {}
    route_info(row, "CPT", "arrivals", places)
    assert places["HLA"]["city"] == "Lanseria"
    assert row["airline"] == "FlySafair" and row["duration_source"] == "estimated"
    assert 120 <= row["duration_min"] <= 145
    for code in ["ZZZ", None, "CPT"]:
        row = dict(flight="YY123", airport=code)
        route_info(row, "CPT", "departures", places)
        assert "duration_min" not in row and "distance_km" not in row


@pytest.mark.parametrize(
    ("old", "new"),
    [
        ("07:40", "07:45"),
        ("LH574", "LH575"),
        ("MUC", "FRA"),
        ("December 17", "December 18"),
        ("11:15", "70:00"),
        ("11:15", "11:60"),
    ],
)
def test_published_duration_checks_service(old, new):
    assert tt.published_duration(PAGE, SERVICE, "arrivals") == 675
    assert tt.published_duration(PAGE.replace(old, new), SERVICE, "arrivals") is None
    assert tt.published_duration(PAGE, SERVICE, "departures") is None


async def test_public_detail_budget():
    board = {
        direction: [dict(SERVICE, scheduled=NOW + timedelta(minutes=i)) for i in range(5)]
        for direction in tt.DIRECTIONS
    }
    with patch.object(tt, "_read_html", new=AsyncMock(return_value=PAGE)) as read:
        await tt.add_durations(None, board, NOW)
    assert read.call_count == 4
    assert board["arrivals"][0]["duration_min"] == 675
    assert "duration_min" not in board["arrivals"][1]


async def test_details_failure_preserves_timetable():
    with (
        patch.object(tt, "read_page", new=AsyncMock(return_value=[SERVICE])),
        patch.object(tt, "add_durations", side_effect=FeedError("Details unavailable")),
    ):
        board = await tt.cape_town(None)
    assert board["arrivals"]


def test_reported_status_is_independent_of_radar():
    data = dict(
        arrivals=[dict(SERVICE, reported_status="Landed - Delayed")],
        departures=[],
        source=tt.CPT,
        updated=NOW.isoformat(),
    )
    board = comparisons(data, {}, NOW + timedelta(minutes=5))
    assert board["arrivals"][0]["reported_status"] == "Landed - Delayed"
    assert "delay_min" not in board["arrivals"][0] and board["estimated_late"] is None
    assert comparisons(data, {}, NOW + timedelta(minutes=21))["arrivals"] == []

"""Free airport model grids are independent of aircraft quota and home coordinates."""

import asyncio
from datetime import UTC, datetime
from unittest.mock import patch

import pytest

from custom_components.ha_airport_traffic_za import weather_grid as grid
from custom_components.ha_airport_traffic_za.const import AIRPORTS
from custom_components.ha_airport_traffic_za.feeds import FeedError

NOW = datetime(2026, 12, 19, 12, 5, tzinfo=UTC)
HOUR = int(NOW.timestamp()) - 300


def sample():
    return [
        {
            "location_id": i,
            "hourly": {
                "time": [HOUR - 3600, HOUR, HOUR + 3600],
                "precipitation": [None, 0, 0],
                "cloud_cover": [15, 90, 85],
                "wind_speed_10m": [None, 3, 4],
                "wind_direction_10m": [None, 300, 220],
            },
        }
        for i in range(25)
    ]


def test_grid_mapping():
    for airport in AIRPORTS.values():
        points = list(grid.locations(airport))
        assert len(set(points)) == 25 and points[12] == (airport.lat, airport.lon)
        assert points[0][0] < airport.lat < points[-1][0]
    frames = grid.parse_grid(sample(), HOUR)["frames"]
    assert len(frames) == 3 and frames[0]["cells"][0] == [None, 15, None, None]
    assert frames[1]["cells"][12] == [0, 90, 3, 300]
    assert frames[2]["cells"][12] == [0, 85, 4, 220]
    rows = sample()
    for row in rows:
        row["hourly"]["time"] = [HOUR - 5 * 3600, HOUR, HOUR + 7 * 3600]
    assert len(grid.parse_grid(rows, HOUR)["frames"]) == 1
    for row in rows:
        row["hourly"]["time"] = [HOUR + i * 3600 for i in range(-4, 7)]
        row["hourly"]["precipitation"] = [0] * 11
    assert grid.parse_grid(rows, HOUR)["frames"][-1]["time"] == HOUR + 6 * 3600
    for rows in [None, [], sample()[::-1], sample()[:-1], [{}] * 25]:
        with pytest.raises(FeedError):
            grid.parse_grid(rows, HOUR)


async def test_shared_grid():
    grids = grid.WeatherGrids()
    with (
        patch.object(grid, "datetime") as clock,
        patch.object(grid, "fetch", return_value=sample()) as fetch,
    ):
        clock.now.return_value = NOW
        a, b = await asyncio.gather(grids.read(None, "FACT"), grids.read(None, "FACT"))
        assert a == b and a["retry"] == 3300
        assert len(fetch.call_args.kwargs["latitude"].split(",")) == 25
        assert await grids.read(None, "FAOR") == {"retry": 5}
        assert fetch.call_args.kwargs["forecast_hours"] == 7
        fetch.assert_awaited_once()
        clock.now.return_value = NOW.replace(hour=13)
        fetch.side_effect = FeedError("offline")
        assert await grids.read(None, "FACT") == {"retry": 600}
        assert await grids.read(None, "FACT") == {"retry": 600}
        assert fetch.await_count == 2

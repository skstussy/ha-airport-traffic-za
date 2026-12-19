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
        row["hourly"]["time"] = [HOUR - 5 * 3600, HOUR, HOUR + 13 * 3600]
    assert len(grid.parse_grid(rows, HOUR)["frames"]) == 1
    for row in rows:
        row["hourly"]["time"] = [HOUR + i * 3600 for i in range(-4, 13)]
        row["hourly"]["precipitation"] = [0] * 17
    assert grid.parse_grid(rows, HOUR)["frames"][-1]["time"] == HOUR + 12 * 3600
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
        assert fetch.call_args.kwargs["forecast_hours"] == 13
        fetch.assert_awaited_once()
        clock.now.return_value = NOW.replace(hour=13)
        fetch.side_effect = FeedError("offline")
        assert await grids.read(None, "FACT") == {"retry": 600}
        assert await grids.read(None, "FACT") == {"retry": 600}
        assert fetch.await_count == 2


async def test_forecast_reuse_and_missing_fields():
    rows = sample()
    rows[12]["elevation"] = 41
    rows[12]["hourly"].update(
        precipitation_probability=[None, 0, 70],
        temperature_2m=[None, 0, 28],
        relative_humidity_2m=[None, None, 80],
        wind_speed_850hPa=[None, "NaN", 22],
        wind_direction_850hPa=[None, None, 0],
        geopotential_height_850hPa=[None, None, 1550],
        visibility=[None, 0, 4000],
        weather_code=[None, 0, 95],
    )
    grids = grid.WeatherGrids()
    with (
        patch.object(grid, "datetime") as clock,
        patch.object(grid, "fetch", return_value=rows) as fetch,
    ):
        clock.now.return_value = NOW
        data = await grids.read(None, "FACT")
        current = data["frames"][1]["cells"][12][4]
        assert current == {"temp": 0, "prob": 0, "vis": 0, "code": 0, "elevation": 41}
        forecast = await grids.next_hour(None, "FACT")
        assert forecast["prob"] == 70 and forecast["wind"] == 4
        assert forecast["z850"] == 1550 and forecast["dir850"] == 0
        assert "wind_speed_850hPa" in fetch.call_args.kwargs["hourly"]
        fetch.assert_awaited_once()


async def test_forecast_automation_without_dashboard():
    grids = grid.WeatherGrids()
    with (
        patch.object(grid, "datetime") as clock,
        patch.object(grid, "fetch", return_value=sample()[0]) as fetch,
    ):
        clock.now.return_value = NOW
        a, b = await asyncio.gather(*(grids.next_hour(None, "FACT") for _ in range(2)))
        assert a == b == {"time": HOUR + 3600, "wind": 4}
        assert fetch.call_args.kwargs["latitude"] == AIRPORTS["FACT"].lat
        fetch.assert_awaited_once()
        clock.now.return_value = NOW.replace(hour=13)
        assert await grids.next_hour(None, "FACT") is None
        assert await grids.next_hour(None, "FACT") is None
        assert fetch.await_count == 2


@pytest.mark.parametrize(
    "event,key,threshold,off,on",
    [
        ("precip", "prob", 60, 59, 60),
        ("wind", "wind", 20, 18, 20),
        ("gust", "gust", 30, 29, 31),
        ("storm", "code", 1, 61, 95),
        ("visibility", "vis", 5, 5000, 4900),
    ],
)
def test_forecast_transitions(event, key, threshold, off, on):
    alert = grid.ForecastAlert(event, threshold, 180)

    def tick(hour, value):
        t = HOUR + hour * 3600
        return alert.update({"time": t + 3600, key: value}, t)

    assert not tick(0, on)
    assert not tick(1, off)
    assert not tick(2, None)
    assert tick(2, on)
    assert not tick(2, on)
    assert not tick(3, off)
    assert not tick(4, on)
    assert not tick(5, off)
    assert tick(6, on)
    assert not alert.update({"time": HOUR, key: off}, HOUR + 3600)

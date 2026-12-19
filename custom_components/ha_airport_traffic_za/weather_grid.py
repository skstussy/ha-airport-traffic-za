"""Optional hourly model samples, shared across viewers of each public airport."""

import asyncio
import math
from datetime import UTC, datetime

from .const import AIRPORTS
from .feeds import FeedError, RateLimited, fetch, number

FIELDS = ("precipitation", "cloud_cover", "wind_speed_10m", "wind_direction_10m")
# Keep the original four values first for dashboards open during upgrades.
EXTRA = {
    "day": "is_day",
    "temp": "temperature_2m",
    "humidity": "relative_humidity_2m",
    "prob": "precipitation_probability",
    "gust": "wind_gusts_10m",
    "vis": "visibility",
    "code": "weather_code",
    "low": "cloud_cover_low",
    "freeze": "freezing_level_height",
    **{
        f"{key}{level}": f"{field}_{level}hPa"
        for level in (850, 700)
        for key, field in (
            ("z", "geopotential_height"),
            ("speed", "wind_speed"),
            ("dir", "wind_direction"),
        )
    },
}
FORECAST_EVENTS = {
    "precip": "Precipitation probability (%)",
    "gust": "Gusts (kt)",
    "wind": "Wind speed (kt)",
    "storm": "Thunderstorm potential",
    "visibility": "Visibility below (km)",
}
SPACING = 24
PAST = 4
FUTURE = 12


def locations(airport):
    """Fixed public grid, independent of the user's home and flight positions."""
    for y in range(-2, 3):
        lat = airport.lat + y * SPACING / 111.195
        scale = 111.195 * math.cos(math.radians((airport.lat + lat) / 2))
        for x in range(-2, 3):
            yield lat, airport.lon + x * SPACING / scale


def extras(data, index):
    result = {}
    for key, field in EXTRA.items():
        series = data.get(field)
        if isinstance(series, list) and index < len(series):
            value = number(series[index])
            if value is not None:
                result[key] = value
    return result


def parse_grid(rows, hour):
    """Group values by UTC hour. Keep missing samples distinct from zero."""
    if not isinstance(rows, list) or len(rows) != 25:
        raise FeedError("Incomplete weather grid")
    frames = {}
    for index, row in enumerate(rows):
        if not isinstance(row, dict) or row.get("location_id", index) != index:
            raise FeedError("Unexpected weather location")
        data = row.get("hourly")
        if not isinstance(data, dict) or not all(
            isinstance(data.get(key), list) for key in ("time", *FIELDS)
        ):
            raise FeedError("Missing weather fields")
        for i, stamp in enumerate(data["time"][: PAST + FUTURE + 1]):
            if (
                not isinstance(stamp, int)
                or not hour - PAST * 3600 <= stamp <= hour + FUTURE * 3600
                or stamp % 3600
            ):
                continue
            values = [number(data[k][i]) if len(data[k]) > i else None for k in FIELDS]
            details = extras(data, i)
            if details:
                details["elevation"] = number(row.get("elevation"))
                values.append(details)
            if details or any(v is not None for v in values):
                frames.setdefault(stamp, [None] * 25)[index] = values
    if hour not in frames:
        raise FeedError("No current weather model")
    return {
        "spacing": SPACING,
        "frames": [{"time": stamp, "cells": frames[stamp]} for stamp in sorted(frames)],
    }


class WeatherGrids:
    def __init__(self):
        self.cache = {}
        self.points = {}
        self.locks = {c: asyncio.Lock() for c in AIRPORTS}
        self.resume = 0

    async def read(self, session, code):
        async with self.locks[code]:
            now = int(datetime.now(UTC).timestamp())
            hour = now - now % 3600
            expires, grid = self.cache.get(code, (0, None))
            if expires <= now:
                if self.resume > now:
                    return {"retry": self.resume - now}
                self.resume = now + 5
                coords = list(locations(AIRPORTS[code]))
                try:
                    rows = await fetch(
                        session,
                        "https://api.open-meteo.com/v1/forecast",
                        latitude=",".join(f"{lat:.5f}" for lat, _ in coords),
                        longitude=",".join(f"{lon:.5f}" for _, lon in coords),
                        hourly=",".join((*FIELDS, *EXTRA.values())),
                        wind_speed_unit="kn",
                        timeformat="unixtime",
                        past_hours=PAST,
                        forecast_hours=FUTURE + 1,
                        cell_selection="nearest",
                    )
                    grid = parse_grid(rows, hour)
                    expires = hour + 3600
                except FeedError as exc:
                    if isinstance(exc, RateLimited):
                        self.resume = int(exc.until.timestamp()) + 1
                    expires, grid = now + max(600, exc.retry or 0), {}
                self.cache[code] = expires, grid
            return {**grid, "retry": max(5, expires - now)}

    async def next_hour(self, session, code):
        """Reuse an active grid, otherwise fetch only one public airport for automations."""
        async with self.locks[code]:
            now = int(datetime.now(UTC).timestamp())
            target = now - now % 3600 + 3600
            expires, grid = self.cache.get(code, (0, None))
            if expires > now and grid:
                frame = next((f for f in grid["frames"] if f["time"] == target), None)
                if frame and (row := frame["cells"][12]) and len(row) > 4:
                    return {**row[4], "wind": row[2], "time": target}
            expires, point = self.points.get(code, (0, None))
            if expires > now:
                return point
            if self.resume > now:
                return None
            airport = AIRPORTS[code]
            try:
                response = await fetch(
                    session,
                    "https://api.open-meteo.com/v1/forecast",
                    latitude=airport.lat,
                    longitude=airport.lon,
                    hourly="wind_speed_10m,wind_gusts_10m,precipitation_probability,weather_code,visibility",
                    wind_speed_unit="kn",
                    timeformat="unixtime",
                    forecast_hours=2,
                    cell_selection="nearest",
                )
                data = response.get("hourly") if isinstance(response, dict) else None
                if (
                    not isinstance(data, dict)
                    or not isinstance(data.get("time"), list)
                    or target not in data["time"]
                ):
                    raise FeedError("Missing next-hour forecast")
                i = data["time"].index(target)
                wind = data.get("wind_speed_10m")
                speed = number(wind[i]) if isinstance(wind, list) and i < len(wind) else None
                point = {**extras(data, i), "wind": speed, "time": target}
                self.points[code] = target, point
                return point
            except FeedError as exc:
                if isinstance(exc, RateLimited):
                    self.resume = int(exc.until.timestamp()) + 1
                self.points[code] = now + max(600, exc.retry or 0), None
                return None


class ForecastAlert:
    """One edge per forecast episode, with configurable cooldown. Missing data is unknown."""

    def __init__(self, event, threshold, cooldown):
        self.event = event
        self.threshold = threshold
        self.cooldown = cooldown * 60
        self.active = None
        self.last_time = 0
        self.resume = 0

    def update(self, point, now):
        if not point or not max(now, self.last_time) < point["time"] <= now + 3600:
            return False
        key = {"visibility": "vis", "storm": "code", "precip": "prob"}.get(self.event, self.event)
        value = point.get(key)
        if value is None:
            return False
        if self.event == "storm":
            active = value in (95, 96, 99)
        elif self.event == "visibility":
            active = value < self.threshold * 1000
        else:
            active = value >= self.threshold
        fire = active and self.active is False and now >= self.resume
        self.active = active
        self.last_time = point["time"]
        if fire:
            self.resume = now + self.cooldown
        return fire

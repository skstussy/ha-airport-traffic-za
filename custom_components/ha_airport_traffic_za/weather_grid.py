"""Optional hourly model samples, shared across viewers of each public airport."""

import asyncio
import math
from datetime import UTC, datetime

from .const import AIRPORTS
from .feeds import FeedError, RateLimited, fetch, number

FIELDS = ("precipitation", "cloud_cover", "wind_speed_10m", "wind_direction_10m")
SPACING = 24
PAST = 4
FUTURE = 6


def locations(airport):
    """Fixed public grid, independent of the user's home and flight positions."""
    for y in range(-2, 3):
        lat = airport.lat + y * SPACING / 111.195
        scale = 111.195 * math.cos(math.radians((airport.lat + lat) / 2))
        for x in range(-2, 3):
            yield lat, airport.lon + x * SPACING / scale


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
            if any(v is not None for v in values):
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
                        hourly=",".join(FIELDS),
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

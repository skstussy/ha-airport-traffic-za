"""HA Airport Traffic ZA."""

from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING

from .const import AIRPORTS, CARD_PATH, DOMAIN, HISTORY, QUOTA_CHANGED, free_interval
from .feeds import FeedError, RateLimited, operations, radar, weather
from .movements import MovementTracker
from .quota import RadarQuota
from .timetable import calendar_board, cape_town
from .timing import comparisons

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register the bundled card once for every dashboard."""
    from homeassistant.components.frontend import add_extra_js_url
    from homeassistant.components.http import StaticPathConfig
    from homeassistant.helpers.dispatcher import async_dispatcher_send
    from homeassistant.helpers.storage import Store

    from .watch_api import setup

    store = Store(hass, 1, f"{DOMAIN}.quota")
    hass.data[DOMAIN] = RadarQuota(
        store,
        await store.async_load() or {},
        lambda: hass.loop.call_soon(async_dispatcher_send, hass, QUOTA_CHANGED),
    )
    hass.data[HISTORY] = {}
    await setup(hass)
    path = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_PATH, str(path), False)])
    add_extra_js_url(hass, f"{CARD_PATH}/airport-traffic-za.js")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Start independent coordinators so one failed provider never hides the others."""
    from homeassistant.core import callback
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from homeassistant.helpers.dispatcher import async_dispatcher_send
    from homeassistant.helpers.update_coordinator import (
        DataUpdateCoordinator,
        UpdateFailed,
    )

    from .config_flow import centre_for
    from .device_trigger import async_watch_radar, timing_signal
    from .watch_api import listen, start_history

    icao = entry.data["airport"]
    options = entry.options
    session = async_get_clientsession(hass)
    centre = centre_for(hass, icao, options.get("home", False))
    token = options.get("fr24_token")
    key = options.get("aeroapi_key")
    tracker = MovementTracker(icao)
    history = await start_history(hass, entry, centre)
    quota = hass.data[DOMAIN]

    def radar_seconds():
        if token:
            return options.get("radar_interval", 60)
        entries = hass.config_entries.async_entries(
            DOMAIN, include_ignore=False, include_disabled=False
        )
        return free_interval(options, sum(not e.options.get("fr24_token") for e in entries))

    async def read_radar():
        # Airport entries can be added or removed while the coordinator is running.
        coordinator = entry.runtime_data["radar"]
        seconds = radar_seconds()
        coordinator.update_interval = timedelta(seconds=seconds)
        try:
            if not token:
                quota.reserve(datetime.now(UTC))
            data = await radar(
                session,
                icao,
                centre,
                options.get("radius", 40),
                options.get("overhead", 5),
                token,
                tracker,
                seconds,
            )
            history.record(
                data["traffic"]["aircraft"], seconds, missing=data["traffic"].get("last_seen", [])
            )
            data["traffic"]["aircraft"] = history.with_identity(data["traffic"]["aircraft"])
            return data
        except FeedError as err:
            if not token and isinstance(err, RateLimited):
                quota.pause(err.until)
            # HA normally suppresses consecutive failures. Update the card even
            # if the quota response follows a transient connection failure.
            if not coordinator.last_update_success:
                hass.loop.call_soon(coordinator.async_update_listeners)
            raise

    async def read_weather():
        data = await weather(session, icao)
        if data and data.get("conditions"):
            history.record_weather(data["conditions"])
        return data

    providers = {
        "radar": (radar_seconds(), read_radar),
        "weather": (options.get("weather_interval", 10) * 60, read_weather),
    }
    if key:
        providers["board"] = (
            options.get("board_interval", 30) * 60,
            partial(operations, session, icao, key),
        )

    async def update(method, seconds):
        try:
            return await method()
        except FeedError as err:
            raise UpdateFailed(
                str(err), retry_after=max(seconds, err.retry) if err.retry else None
            ) from err

    entry.runtime_data = {
        name: DataUpdateCoordinator(
            hass,
            _LOGGER,
            name=f"{DOMAIN} {icao} {name}",
            update_method=partial(update, method, seconds),
            config_entry=entry,
            update_interval=timedelta(seconds=seconds),
        )
        for name, (seconds, method) in providers.items()
    }
    await asyncio.gather(*(c.async_refresh() for c in entry.runtime_data.values()))
    source = options.get("timetable")
    if source == "cape_town" and icao == "FACT":
        method, seconds = partial(cape_town, session), options.get("timetable_interval", 60) * 60
    elif source == "calendar" and options.get("flight_calendar"):
        method = partial(calendar_board, hass, options["flight_calendar"])
        seconds = options.get("calendar_interval", 10) * 60
    else:
        method = None
    if method:
        schedule = DataUpdateCoordinator(
            hass,
            _LOGGER,
            name=f"{DOMAIN} {icao} timetable",
            update_method=partial(update, method, seconds),
            config_entry=entry,
            update_interval=timedelta(seconds=seconds),
        )
        timing = entry.runtime_data["timing"] = DataUpdateCoordinator(
            hass, _LOGGER, name=f"{DOMAIN} {icao} timing", config_entry=entry
        )
        radar_feed = entry.runtime_data["radar"]

        @callback
        def compare():
            if not schedule.last_update_success or not schedule.data:
                tracker.scheduled_arrivals = []
                if timing.last_update_success:
                    timing.async_set_update_error(UpdateFailed("Timetable unavailable"))
                return
            movements = (
                (radar_feed.data or {}).get("movements", {})
                if radar_feed.last_update_success
                else {}
            )
            tracker.scheduled_arrivals = schedule.data["arrivals"]
            data = comparisons(schedule.data, movements, datetime.now(UTC), AIRPORTS[icao].iata)
            history.match_routes(data)
            initial = timing.data is None
            timing.async_set_updated_data(data)
            async_dispatcher_send(hass, timing_signal(icao), data, initial)

        for feed in (schedule, radar_feed):
            entry.async_on_unload(feed.async_add_listener(compare))
        entry.async_create_background_task(hass, schedule.async_refresh(), f"Load {icao} timetable")
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor"])
    async_watch_radar(hass, entry)
    listen(hass, entry)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Stop polling when the airport is unloaded."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, ["sensor"])
    if unloaded and (archive := hass.data[HISTORY].get(entry.data["airport"])) and archive.flush:
        await archive.flush()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Forget private flight watches when an airport is permanently removed."""
    from .watch_api import WATCHES, history_store

    await history_store(hass, entry).async_remove()

    if watches := hass.data.get(WATCHES):
        watches.remove_airport(entry.data["airport"])

"""HA Airport Traffic ZA."""

from __future__ import annotations

import asyncio
import logging
from datetime import timedelta
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING

from .const import DOMAIN
from .feeds import FeedError, operations, radar, weather
from .movements import MovementTracker

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register the bundled card once for every dashboard."""
    from homeassistant.components.frontend import add_extra_js_url
    from homeassistant.components.http import StaticPathConfig

    url = f"/{DOMAIN}"
    path = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths([StaticPathConfig(url, str(path), False)])
    add_extra_js_url(hass, f"{url}/airport-traffic-za.js?v=0.5.0")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Start independent coordinators so one failed provider never hides the others."""
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from homeassistant.helpers.update_coordinator import (
        DataUpdateCoordinator,
        UpdateFailed,
    )

    from .config_flow import centre_for
    from .device_trigger import async_watch_radar

    icao = entry.data["airport"]
    options = entry.options
    session = async_get_clientsession(hass)
    centre = centre_for(hass, icao, options.get("home", False))
    token = options.get("fr24_token")
    key = options.get("aeroapi_key")
    providers = {
        "radar": (
            options.get("radar_interval", 60),
            partial(
                radar,
                session,
                icao,
                centre,
                options.get("radius", 40),
                options.get("overhead", 5),
                token,
                MovementTracker(icao),
            ),
        ),
        "weather": (600, partial(weather, session, icao)),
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
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor"])
    async_watch_radar(hass, entry)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Stop polling when the airport is unloaded."""
    return await hass.config_entries.async_unload_platforms(entry, ["sensor"])

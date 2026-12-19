"""User-scoped card commands and background Companion App delivery."""

import logging
from datetime import UTC, datetime, timedelta

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from .config_flow import vol
from .const import AIRPORTS, DOMAIN, HISTORY
from .history import FlightHistory
from .preview import AirportViews
from .watch import EVENTS, THRESHOLDS
from .watch_store import Watches, eligible_phones
from .weather_grid import WeatherGrids

WATCHES = f"{DOMAIN}.watches"
VIEWS = f"{DOMAIN}.views"
GRIDS = f"{DOMAIN}.weather_grids"
HISTORY_TIMER = f"{DOMAIN}.history_timer"
_LOGGER = logging.getLogger(__name__)


def phones(hass, user_id):
    return eligible_phones(hass, user_id, slugify)


async def deliver(hass, service, message):
    try:
        await hass.services.async_call("notify", service, message, blocking=True)
    except (HomeAssistantError, TimeoutError):
        _LOGGER.warning("Could not deliver a Companion App flight alert")
        return False
    return True


def readable(hass, user, icao, sensor):
    entity = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{icao}_{sensor}")
    return entity and user.permissions.check_entity(entity, POLICY_READ)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/watches",
        vol.Required("icao"): vol.In(AIRPORTS),
        vol.Required("action"): vol.In(("list", "add", "remove")),
        vol.Optional("key"): str,
        vol.Optional("phone"): str,
        vol.Optional("watch_id"): str,
        vol.Optional("minutes"): vol.In(THRESHOLDS),
        vol.Optional("events"): [vol.In(EVENTS)],
    }
)
@callback
def handle(hass, connection, msg):
    icao = msg["icao"]
    entry = next(
        (
            e
            for e in hass.config_entries.async_loaded_entries(DOMAIN)
            if e.data.get("airport") == icao
        ),
        None,
    )
    if not entry or not readable(hass, connection.user, icao, "airborne"):
        connection.send_error(msg["id"], "unavailable", "Airport unavailable.")
        return
    try:
        result = hass.data[WATCHES].command(connection.user, entry, msg)
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_watch", str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/weather_grid",
        vol.Required("source"): vol.In(AIRPORTS),
        vol.Required("icao"): vol.In(AIRPORTS),
    }
)
@websocket_api.async_response
async def weather_grid(hass, connection, msg):
    source = msg["source"]
    if not any(
        e.data["airport"] == source for e in hass.config_entries.async_loaded_entries(DOMAIN)
    ) or not readable(hass, connection.user, source, "airborne"):
        connection.send_error(msg["id"], "unavailable", "Airport unavailable.")
        return
    result = await hass.data[GRIDS].read(async_get_clientsession(hass), msg["icao"])
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/preview",
        vol.Required("source"): vol.In(AIRPORTS),
        vol.Required("icao"): vol.In(AIRPORTS),
    }
)
@websocket_api.async_response
async def preview(hass, connection, msg):
    source = msg["source"]
    entries = list(hass.config_entries.async_loaded_entries(DOMAIN))
    if not any(e.data["airport"] == source for e in entries) or not readable(
        hass, connection.user, source, "airborne"
    ):
        connection.send_error(msg["id"], "unavailable", "Airport unavailable.")
        return
    result = await hass.data[VIEWS].read(
        async_get_clientsession(hass),
        msg["icao"],
        sum(not e.options.get("fr24_token") for e in entries),
    )
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/history",
        vol.Required("source"): vol.In(AIRPORTS),
        vol.Required("icao"): vol.In(AIRPORTS),
        vol.Optional("track"): str,
    }
)
@callback
def history(hass, connection, msg):
    """Only the selected entity's readers may retrieve its configured history."""
    code, source = msg["icao"], msg["source"]
    loaded = {e.data["airport"] for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    if source not in loaded or not readable(hass, connection.user, source, "airborne"):
        connection.send_error(msg["id"], "unavailable", "Airport unavailable.")
        return
    # A different source can only request public, airport-centred Quick view data.
    store = hass.data[HISTORY] if code == source else hass.data[VIEWS].history
    archive = store.get(code)
    connection.send_result(msg["id"], archive.read(msg.get("track")) if archive else {"tracks": []})


@callback
def start_history(hass, entry):
    """Keep one expiry timer while at least one airport is loaded."""
    code = entry.data["airport"]
    archives = hass.data[HISTORY]
    views = hass.data[VIEWS]

    @callback
    def expire_history(now):
        for archive in (*archives.values(), *views.history.values()):
            archive.prune(now)

    @callback
    def stop_history():
        archives.pop(code, None)
        if not archives:
            cancel = hass.data.pop(HISTORY_TIMER)
            cancel()
            views.history.clear()

    if not archives:
        hass.data[HISTORY_TIMER] = async_track_time_interval(
            hass, expire_history, timedelta(minutes=5)
        )
    archives[code] = FlightHistory()
    entry.async_on_unload(stop_history)
    return archives[code]


async def setup(hass):
    websocket_api.async_register_command(hass, weather_grid)
    hass.data[GRIDS] = WeatherGrids()
    websocket_api.async_register_command(hass, history)
    hass.data[VIEWS] = AirportViews(hass.data[DOMAIN])
    websocket_api.async_register_command(hass, preview)
    store = Store(hass, 1, WATCHES)
    watches = hass.data[WATCHES] = Watches(
        hass, store, await store.async_load() or {}, phones, readable, deliver
    )
    watches.clean(datetime.now(UTC))
    websocket_api.async_register_command(hass, handle)


def listen(hass, entry):
    watches = hass.data[WATCHES]

    @callback
    def updated():
        watches.queue(entry)

    for name in ("radar", "timing"):
        if name in entry.runtime_data:
            entry.async_on_unload(entry.runtime_data[name].async_add_listener(updated))
    updated()

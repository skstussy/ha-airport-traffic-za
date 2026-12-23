"""User-scoped card commands and background Companion App delivery."""

import hashlib
import logging
from datetime import UTC, date, datetime, timedelta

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
from .const import AIRPORTS, DOMAIN, FREE_RADAR_SECONDS, HISTORY
from .favourites import Favourites
from .history import FlightHistory
from .preview import AirportViews
from .skyshield import Rooms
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
        vol.Required("action"): vol.In(
            (
                "list",
                "add",
                "remove",
                "favourites",
                "save_favourite",
                "remove_favourite",
                "type_alert",
                "discovery",
            )
        ),
        vol.Optional("key"): str,
        vol.Optional("rare_limit"): vol.All(int, vol.Range(min=1, max=5)),
        vol.Optional("discovery_mode"): vol.In(("on", "pause", "clear", "rare", "import")),
        vol.Optional("kind"): vol.In(("flight", "registration")),
        vol.Optional("manual"): bool,
        vol.Optional("sighting"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Optional("note"): vol.All(str, vol.Length(max=280)),
        vol.Optional("value"): vol.All(str, vol.Length(max=16)),
        vol.Optional("view"): vol.In(AIRPORTS),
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
        watches = hass.data[WATCHES]
        if msg["action"] in (
            "favourites",
            "save_favourite",
            "remove_favourite",
            "type_alert",
            "discovery",
        ):
            archives = {
                code: archive
                for code, archive in hass.data[HISTORY].items()
                if readable(hass, connection.user, code, "airborne")
            }
            view = msg.get("view")
            if view and view != icao and view in hass.data[VIEWS].history:
                archives[view] = hass.data[VIEWS].history[view]
            devices = phones(hass, connection.user.id)
            if msg["action"] == "type_alert":
                watches.favourites.configure_types(
                    connection.user, msg, devices, archives.get(icao)
                )
            archive = archives.get(icao)
            types = {}
            if archive:
                archive.prune(datetime.now(UTC))
                for track in archive.tracks.values():
                    for p in reversed(track["points"]):
                        if p.get("type") and not p.get("uncertain"):
                            types.setdefault(p["type"], set()).add(track["id"])
                            break
            result = {
                "discovery": watches.favourites.discovery(connection.user, msg, devices),
                "local_types": {k: len(v) for k, v in types.items()},
                "type_phone": watches.favourites.alerts.get(connection.user.id, {})
                .get(icao, {})
                .get("phone"),
                "favourites": watches.favourites.command(connection.user, msg, archives, devices),
                "phones": [{"id": k, "name": v[0]} for k, v in devices.items()],
            }
        else:
            result = watches.command(connection.user, entry, msg)
            result["favourites"] = watches.favourites.list(connection.user)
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
    archive = hass.data.get(HISTORY, {}).get(source)
    if archive and source == msg["icao"] and readable(hass, connection.user, source, "temperature"):
        result = {**result, "verification": archive.verify_forecast(result)}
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
        vol.Optional("follow"): vol.All(str, vol.Length(min=1, max=128)),
        vol.Optional("profile"): vol.All(str, vol.Length(min=1, max=32)),
        vol.Optional("track"): str,
        vol.Optional("visits"): vol.All(
            [vol.All(str, vol.Length(min=1, max=256))], vol.Length(min=1, max=24)
        ),
        vol.Optional("day"): str,
        vol.Optional("from_minute"): vol.All(int, vol.Range(min=0, max=1439)),
        vol.Optional("until_minute"): vol.All(int, vol.Range(min=1, max=1440)),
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
    archive = store.get(code) or FlightHistory()
    day = msg.get("day")
    minutes = None
    try:
        if day is not None and date.fromisoformat(day).isoformat() != day:
            raise ValueError
        if "from_minute" in msg or "until_minute" in msg:
            if not day or msg.get("from_minute", 1440) >= msg.get("until_minute", 0):
                raise ValueError
            minutes = (msg["from_minute"], msg["until_minute"])
    except (ValueError, OverflowError):
        connection.send_error(
            msg["id"], "invalid_range", "Select a date and increasing times in SAST."
        )
        return
    result = archive.read(
        msg.get("track"),
        day=day,
        minutes=minutes,
        interval=archive.interval,
        follow=msg.get("follow"),
        visits=msg.get("visits"),
        profile=msg.get("profile"),
        include_weather=bool(
            code == source and readable(hass, connection.user, code, "temperature")
        ),
    )
    if "tracks" in result or "activity" in result:
        result["hours"] = archive.window // 3600000
    connection.send_result(msg["id"], result)


def history_store(hass, entry):
    return Store(hass, 1, f"{HISTORY}.{entry.entry_id}", private=True)


async def start_history(hass, entry, centre):
    """Keep one expiry timer while at least one airport is loaded."""
    code = entry.data["airport"]
    archives = hass.data[HISTORY]
    views = hass.data[VIEWS]
    days = int(entry.options.get("history_days", "1"))
    store = history_store(hass, entry)
    # Avoid reusing offsets against a different centre or coverage radius.
    scope = hashlib.sha256(
        repr((code, centre, entry.options.get("radius", 40))).encode()
    ).hexdigest()

    pending = False

    @callback
    def snapshot():
        nonlocal pending
        pending = False
        return {
            "scope": scope,
            "tracks": archive.snapshot(),
            "batches": list(archive.batches),
            "weather": list(archive.weather),
            "forecasts": list(archive.forecasts),
            "scores": list(archive.scores.values()),
        }

    @callback
    def changed():
        nonlocal pending
        if not pending:
            pending = True
            store.async_delay_save(snapshot, 60)

    archive = FlightHistory(days, changed if days else None)
    if days:
        try:
            saved = await store.async_load()
        except HomeAssistantError:
            _LOGGER.warning("Could not read %s history. Starting with empty tracks", code)
            saved = None
        if isinstance(saved, dict):
            if saved.get("scope") == scope:
                archive.restore(
                    saved.get("tracks"),
                    batches=saved.get("batches"),
                    weather=saved.get("weather"),
                    forecasts=saved.get("forecasts"),
                    scores=saved.get("scores"),
                )
            if archive.snapshot() != saved.get("tracks") or archive.batches != saved.get("batches"):
                changed()
    else:
        await store.async_remove()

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
    archives[code] = archive
    if days:

        async def flush():
            await store.async_save(snapshot())

        archive.flush = flush
    entry.async_on_unload(stop_history)
    return archives[code]


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/follow_refresh",
        vol.Required("icao"): vol.In(AIRPORTS),
        vol.Required("aircraft"): vol.All(str, vol.Length(min=1, max=32)),
    }
)
@websocket_api.async_response
async def follow_refresh(hass, connection, msg):
    """One optional early poll. Never change the scheduled interval or paid feeds."""
    entries = [
        e
        for e in hass.config_entries.async_entries(
            DOMAIN, include_ignore=False, include_disabled=False
        )
        if not e.options.get("fr24_token")
    ]
    code = msg["icao"]
    if (
        not connection.user.is_admin
        or len(entries) != 1
        or entries[0].data["airport"] != code
        or not readable(hass, connection.user, code, "airborne")
        or entries[0] not in hass.config_entries.async_loaded_entries(DOMAIN)
        or not getattr(entries[0], "runtime_data", None)
    ):
        connection.send_error(msg["id"], "unavailable", "Follow refresh unavailable.")
        return
    coordinator = entries[0].runtime_data["radar"]
    traffic = (coordinator.data or {}).get("traffic", {})
    now = datetime.now(UTC)
    active = any(
        p.get("id") == msg["aircraft"]
        and not p.get("uncertain")
        and not p.get("ground")
        and (p.get("approach") or (p.get("vertical_fpm") or 0) <= -300)
        for p in traffic.get("aircraft", [])
    )
    before = traffic.get("updated")
    if (
        active
        and before
        and coordinator.last_update_success
        and coordinator.update_interval == timedelta(seconds=FREE_RADAR_SECONDS)
        and hass.data[DOMAIN].allow_follow(
            now, (now - datetime.fromisoformat(before)).total_seconds()
        )
    ):
        await coordinator.async_request_refresh()
    after = (coordinator.data or {}).get("traffic", {}).get("updated")
    result = {"refreshed": bool(after and before != after)}
    # A client clock can reach the guard before the server. Never retry a
    # budget rejection or change the coordinator's normal polling interval.
    if active and before and before == after:
        age = (now - datetime.fromisoformat(before)).total_seconds()
        if 75 <= age < 90:
            result["retry_after"] = int(92 - age)
    connection.send_result(msg["id"], result)


ROOMS = f"{DOMAIN}.skyshield"


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/skyshield_join",
        vol.Required("airport"): vol.In(AIRPORTS),
        vol.Required("room"): vol.Match(r"^[A-Z2-9]{6}\Z"),
        vol.Required("host"): bool,
    }
)
@callback
def skyshield_join(hass, connection, msg):
    """Open a private game subscription over the authenticated dashboard socket."""
    rooms = hass.data[ROOMS]
    sid = msg["id"]

    pending = []

    def send(kind, data):
        if kind == "seat":
            pending.append(data)
            return
        connection.send_message({"type": "event", "id": sid, "event": {"kind": kind, "data": data}})

    if sid in connection.subscriptions:
        connection.send_error(sid, "in_use", "Subscription already active")
        return
    try:
        rooms.enter(connection, msg["room"], msg["airport"], msg["host"], send)
    except ValueError as err:
        connection.send_error(sid, "unavailable", str(err))
        return

    def leave():
        rooms.leave(connection, send)

    connection.subscriptions[sid] = leave
    connection.send_result(sid)
    for number in pending:
        connection.send_message(
            {"type": "event", "id": sid, "event": {"kind": "seat", "data": number}}
        )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/skyshield_send",
        vol.Required("kind"): vol.All(str, vol.Length(max=12)),
        vol.Required("data"): vol.All(str, vol.Length(max=65536)),
    }
)
@callback
def skyshield_send(hass, connection, msg):
    """Only forward bounded game messages to the other occupied seat."""
    try:
        hass.data[ROOMS].relay(connection, msg["kind"], msg["data"])
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_flight", str(err))
        return
    connection.send_result(msg["id"])


async def setup(hass):
    hass.data[ROOMS] = Rooms()
    websocket_api.async_register_command(hass, skyshield_join)
    websocket_api.async_register_command(hass, skyshield_send)
    websocket_api.async_register_command(hass, follow_refresh)
    websocket_api.async_register_command(hass, weather_grid)
    hass.data[GRIDS] = WeatherGrids()
    websocket_api.async_register_command(hass, history)
    hass.data[VIEWS] = AirportViews(hass.data[DOMAIN])
    websocket_api.async_register_command(hass, preview)
    store = Store(hass, 1, WATCHES)
    watches = hass.data[WATCHES] = Watches(
        hass, store, await store.async_load() or {}, phones, readable, deliver
    )
    saved = Store(hass, 1, f"{DOMAIN}.favourites", private=True)
    alerts = Store(hass, 1, f"{DOMAIN}.type_alerts", private=True)
    discovery = Store(hass, 1, f"{DOMAIN}.discovery", private=True)
    watches.favourites = Favourites(
        saved,
        await saved.async_load() or {},
        watches,
        alerts,
        await alerts.async_load(),
        discovery,
        await discovery.async_load(),
        lambda code: hass.data[HISTORY].get(code),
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

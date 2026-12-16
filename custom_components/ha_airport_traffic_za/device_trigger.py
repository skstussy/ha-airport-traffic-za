"""Native device triggers for the Home Assistant visual automation editor."""

from homeassistant.components.device_automation import (
    DEVICE_TRIGGER_BASE_SCHEMA,
    InvalidDeviceAutomationConfig,
)
from homeassistant.core import Context, HassJob, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import selector
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send

from .const import AIRPORTS, DOMAIN
from .flight_events import AIRLINES, FILTERS, MOVEMENTS, FlightEvents, match_key

try:
    import probatio as vol
except ImportError:  # Home Assistant before the Probatio migration
    import voluptuous as vol


def _validate(config):
    """Require exactly the identifier shown by the selected device trigger."""
    kind = config["type"]
    if set(FILTERS).intersection(config) != {kind} or not match_key(kind, config[kind]):
        raise vol.Invalid(f"Enter a valid {kind.replace('_', ' ')}")
    return config


TRIGGER_SCHEMA = vol.All(
    DEVICE_TRIGGER_BASE_SCHEMA.extend(
        {
            vol.Required("type"): vol.In(FILTERS),
            vol.Required("movement", default="detected"): vol.In(MOVEMENTS),
            **{vol.Optional(key): str for key in FILTERS},
        }
    ),
    _validate,
)


def _airport(hass, device_id):
    device = dr.async_get(hass).async_get(device_id)
    if device:
        for domain, icao in device.identifiers:
            if domain == DOMAIN and icao in AIRPORTS:
                return icao
    return None


async def async_get_triggers(hass, device_id):
    """Offer three named triggers on each configured airport device."""
    if not _airport(hass, device_id):
        return []
    return [
        {"platform": "device", "domain": DOMAIN, "device_id": device_id, "type": kind}
        for kind in FILTERS
    ]


async def async_get_trigger_capabilities(hass, config):
    """Let HA render a movement dropdown and one identifier field."""
    kind = config["type"]
    if kind not in FILTERS:
        raise InvalidDeviceAutomationConfig("Unknown aircraft filter")
    field = selector.TextSelector()
    if kind == "airline":
        field = selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=[
                    {"value": code, "label": f"{name} ({iata} / {code})"}
                    for code, (iata, name) in AIRLINES.items()
                ],
                custom_value=True,
                mode=selector.SelectSelectorMode.DROPDOWN,
            )
        )
    return {
        "extra_fields": vol.Schema(
            {
                vol.Required(kind): field,
                vol.Required("movement", default="detected"): vol.In(MOVEMENTS),
            }
        )
    }


def _signal(icao, movement, kind, value):
    return f"{DOMAIN}:{icao}:{movement}:{kind}:{value}"


@callback
def async_watch_radar(hass, entry):
    """Dispatch only matching transitions on this HA instance, without new API calls."""
    radar = entry.runtime_data["radar"]
    icao = entry.data["airport"]
    events = FlightEvents()

    @callback
    def updated():
        if not radar.last_update_success or not radar.data:
            return
        for movement, kind, value, row in events.update(radar.data):
            async_dispatcher_send(hass, _signal(icao, movement, kind, value), row)

    updated()
    entry.async_on_unload(radar.async_add_listener(updated))


async def async_attach_trigger(hass, config, action, trigger_info):
    """Subscribe by stable device identity, independent of sensor names."""
    icao = _airport(hass, config["device_id"])
    if not icao:
        raise InvalidDeviceAutomationConfig("Airport device unavailable")
    movement = config["movement"]
    kind = config["type"]
    value = match_key(kind, config[kind])
    job = HassJob(action, f"{DOMAIN} {kind} {movement}")

    @callback
    def matched(row):
        flight = row.get("callsign") or row.get("flight")
        payload = {
            **trigger_info["trigger_data"],
            "platform": "device",
            "domain": DOMAIN,
            "device_id": config["device_id"],
            "airport_icao": icao,
            "type": kind,
            "movement": movement,
            "flight": flight,
            "registration": row.get("registration"),
            "aircraft_type": row.get("aircraft_type"),
            "calculated_eta": row.get("time")
            if movement == "approaching"
            else row.get("calculated_eta"),
            "description": f"{AIRPORTS[icao].iata} · {flight} · {MOVEMENTS[movement]}",
        }
        hass.async_run_hass_job(job, {"trigger": payload}, Context())

    return async_dispatcher_connect(hass, _signal(icao, movement, kind, value), matched)

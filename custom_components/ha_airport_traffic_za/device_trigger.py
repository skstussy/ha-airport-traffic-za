"""Native device triggers for the Home Assistant visual automation editor."""

from datetime import UTC, datetime, timedelta

from homeassistant.components.device_automation import (
    DEVICE_TRIGGER_BASE_SCHEMA,
    InvalidDeviceAutomationConfig,
)
from homeassistant.core import Context, HassJob, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.event import async_track_time_interval

from .const import AIRPORTS, DOMAIN
from .flight_events import AIRLINES, FILTERS, MOVEMENTS, FlightEvents, match_key
from .timing import ALERTS, STAGES, TimingAlerts
from .watch_api import GRIDS
from .weather_grid import FORECAST_EVENTS, ForecastAlert

try:
    import probatio as vol
except ImportError:  # Home Assistant before the Probatio migration
    import voluptuous as vol


WEATHER_EVENTS = {
    "rain": "Rain reported",
    "storm": "Thunderstorm reported",
    "hail": "Hail reported",
    "fog": "Fog reported",
    "wind": "Surface wind at least 20 kt",
    "gust": "Gust at least 30 kt",
    "visibility": "Visibility below 5 km",
    "ifr": "Flight category becomes IFR or LIFR",
}


def _validate(config):
    """Require exactly the identifier shown by the selected device trigger."""
    kind = config["type"]
    if kind == "forecast":
        if (
            "forecast_event" not in config
            or "condition" in config
            or "minutes" in config
            or set(FILTERS).intersection(config)
        ):
            raise vol.Invalid("Choose a forecast condition")
        config.setdefault(
            "threshold",
            {"precip": 60, "wind": 20, "gust": 30, "visibility": 5, "storm": 1}[
                config["forecast_event"]
            ],
        )
        config.setdefault("cooldown", 120)
        return config
    if {"forecast_event", "threshold", "cooldown"}.intersection(config):
        raise vol.Invalid("Choose the forecast trigger for model thresholds")
    if kind == "weather":
        if "condition" not in config or "minutes" in config or set(FILTERS).intersection(config):
            raise vol.Invalid("Choose an airport weather condition")
        return config
    if "condition" in config:
        raise vol.Invalid("Conditions apply only to weather")
    if kind in ALERTS:
        if config["movement"] not in STAGES or "minutes" not in config:
            raise vol.Invalid("Choose a timing event and a threshold")
        if kind == "early" and config["minutes"] > 90:
            raise vol.Invalid("Early flight matching is limited to 90 minutes")
        for key in FILTERS:
            if config.get(key) and not match_key(key, config[key]):
                raise vol.Invalid(f"Enter a valid {key.replace('_', ' ')}")
        return config
    if "minutes" in config:
        raise vol.Invalid("Thresholds apply only to early and late flights")
    if set(FILTERS).intersection(config) != {kind} or not match_key(kind, config[kind]):
        raise vol.Invalid(f"Enter a valid {kind.replace('_', ' ')}")
    return config


TRIGGER_SCHEMA = vol.All(
    DEVICE_TRIGGER_BASE_SCHEMA.extend(
        {
            vol.Required("type"): vol.In((*FILTERS, *ALERTS, "weather", "forecast")),
            vol.Optional("forecast_event"): vol.In(FORECAST_EVENTS),
            vol.Optional("threshold"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
            vol.Optional("cooldown"): vol.All(vol.Coerce(int), vol.Range(min=0, max=1440)),
            vol.Optional("condition"): vol.In(WEATHER_EVENTS),
            vol.Optional("minutes"): vol.All(vol.Coerce(int), vol.Range(min=1, max=180)),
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
    """Offer movement and timing triggers on each configured airport device."""
    if not _airport(hass, device_id):
        return []
    return [
        {"platform": "device", "domain": DOMAIN, "device_id": device_id, "type": kind}
        for kind in (*FILTERS, *ALERTS, "weather", "forecast")
    ]


def _field(kind):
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
    return field


async def async_get_trigger_capabilities(hass, config):
    """Render native selectors with no templates or YAML."""
    kind = config["type"]
    if kind == "forecast":

        def numeric(low, high):
            return selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=low, max=high, step=1, mode=selector.NumberSelectorMode.BOX
                )
            )

        return {
            "extra_fields": vol.Schema(
                {
                    vol.Required("forecast_event", default="precip"): vol.In(FORECAST_EVENTS),
                    vol.Optional("threshold"): numeric(1, 100),
                    vol.Optional("cooldown", default=120): numeric(0, 1440),
                }
            )
        }
    if kind == "weather":
        return {
            "extra_fields": vol.Schema(
                {vol.Required("condition", default="storm"): vol.In(WEATHER_EVENTS)}
            )
        }
    if kind in ALERTS:
        return {
            "extra_fields": vol.Schema(
                {
                    vol.Required("movement", default="approaching"): vol.In(STAGES),
                    vol.Required("minutes", default=15): selector.NumberSelector(
                        selector.NumberSelectorConfig(
                            min=1,
                            max=90 if kind == "early" else 180,
                            step=1,
                            mode=selector.NumberSelectorMode.BOX,
                        )
                    ),
                    **{vol.Optional(key): _field(key) for key in FILTERS},
                }
            )
        }
    if kind not in FILTERS:
        raise InvalidDeviceAutomationConfig("Unknown aircraft filter")
    return {
        "extra_fields": vol.Schema(
            {
                vol.Required(kind): _field(kind),
                vol.Required("movement", default="detected"): vol.In(MOVEMENTS),
            }
        )
    }


def _signal(icao, movement, kind, value):
    return f"{DOMAIN}:{icao}:{movement}:{kind}:{value}"


def timing_signal(icao):
    return f"{DOMAIN}:{icao}:timing"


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
    weather = entry.runtime_data["weather"]
    previous = {}
    last = None

    @callback
    def weather_changed():
        nonlocal last
        w = (weather.data or {}).get("conditions") if weather.last_update_success else None
        if not w or not w.get("observed") or (last and w["observed"] <= last):
            return
        last = w["observed"]
        flags = {k: k in w.get("phenomena", []) for k in ("rain", "storm", "hail", "fog")}
        if w.get("category"):
            flags["ifr"] = w["category"] in ("IFR", "LIFR")
        if w.get("speed_kt") is not None:
            flags["wind"] = w["speed_kt"] >= 20
            flags["gust"] = (w.get("gust_kt") or 0) >= 30
        if w.get("visibility_km") is not None and not w.get("visibility_minimum"):
            flags["visibility"] = w["visibility_km"] < 5
        elif (w.get("visibility_km") or 0) >= 5:
            flags["visibility"] = False
        for key, active in flags.items():
            if active and previous.get(key) is False:
                async_dispatcher_send(hass, f"{DOMAIN}:{icao}:weather:{key}", w)
        previous.update(flags)

    weather_changed()
    entry.async_on_unload(weather.async_add_listener(weather_changed))


async def async_attach_trigger(hass, config, action, trigger_info):
    """Subscribe by stable device identity, independent of sensor names."""
    icao = _airport(hass, config["device_id"])
    if not icao:
        raise InvalidDeviceAutomationConfig("Airport device unavailable")
    movement = config["movement"]
    kind = config["type"]
    job = HassJob(action, f"{DOMAIN} {kind} {movement}")

    if kind == "forecast":
        event = config["forecast_event"]
        alert = ForecastAlert(event, config["threshold"], config["cooldown"])
        removed = False

        async def check_forecast(_now):
            if removed or not any(
                e.data["airport"] == icao for e in hass.config_entries.async_loaded_entries(DOMAIN)
            ):
                return
            point = await hass.data[GRIDS].next_hour(async_get_clientsession(hass), icao)
            if removed or not alert.update(point, datetime.now(UTC).timestamp()):
                return
            payload = {
                **trigger_info["trigger_data"],
                "platform": "device",
                "domain": DOMAIN,
                "device_id": config["device_id"],
                "airport_icao": icao,
                "type": kind,
                "forecast_event": event,
                "threshold": config["threshold"],
                "forecast": point,
                "description": f"{AIRPORTS[icao].iata} · Forecast · {FORECAST_EVENTS[event]}",
            }
            hass.async_run_hass_job(job, {"trigger": payload}, Context())

        cancel = async_track_time_interval(hass, check_forecast, timedelta(minutes=5))
        hass.async_create_task(check_forecast(None))

        @callback
        def unsubscribe():
            nonlocal removed
            removed = True
            cancel()

        return unsubscribe

    if kind == "weather":
        condition = config["condition"]

        @callback
        def on_weather(report):
            payload = {
                **trigger_info["trigger_data"],
                "platform": "device",
                "domain": DOMAIN,
                "device_id": config["device_id"],
                "airport_icao": icao,
                "type": kind,
                "condition": condition,
                "weather": report,
                "description": f"{AIRPORTS[icao].iata} · {WEATHER_EVENTS[condition]}",
            }
            hass.async_run_hass_job(job, {"trigger": payload}, Context())

        return async_dispatcher_connect(hass, f"{DOMAIN}:{icao}:weather:{condition}", on_weather)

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
        if kind in ALERTS:
            payload.update(
                flight_number=row["flight"],
                scheduled=row["scheduled"],
                delay_min=row["delay_min"],
                origin=row.get("origin"),
                destination=row.get("destination"),
                airline=row.get("airline"),
                duration_min=row.get("duration_min"),
                duration_source=row.get("duration_source"),
                distance_km=row.get("distance_km"),
                time_source=row["time_source"],
                time=row["time"],
                description=f"{AIRPORTS[icao].iata} · {row['flight']} · {abs(row['delay_min'])} min {kind}",
            )
        hass.async_run_hass_job(job, {"trigger": payload}, Context())

    if kind in ALERTS:
        watcher = TimingAlerts(
            {**config, "filters": {k: match_key(k, config.get(k, "")) for k in FILTERS}}
        )

        @callback
        def check(data, initial=False):
            for row in watcher.update(data, datetime.now(UTC)):
                if not initial:
                    matched(row)

        for entry in hass.config_entries.async_entries(DOMAIN):
            if (
                entry.data["airport"] == icao
                and (timing := (getattr(entry, "runtime_data", None) or {}).get("timing"))
                and timing.data
            ):
                check(timing.data, True)
        return async_dispatcher_connect(hass, timing_signal(icao), check)
    value = match_key(kind, config[kind])
    return async_dispatcher_connect(hass, _signal(icao, movement, kind, value), matched)

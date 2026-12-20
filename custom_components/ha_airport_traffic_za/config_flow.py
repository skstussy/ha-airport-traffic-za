"""One config entry per South African airport."""

import math

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import AIRPORTS, DEFAULT_AIRPORT, DOMAIN, FREE_RADAR_SECONDS, free_interval
from .feeds import offset
from .timetable import CPT

try:
    import probatio as vol
except ImportError:  # Home Assistant versions before the Probatio migration
    import voluptuous as vol


def centre_for(hass, icao, home):
    airport = AIRPORTS[icao]
    airport_point = (airport.lat, airport.lon)
    if not home:
        return airport_point
    point = (round(hass.config.latitude, 3), round(hass.config.longitude, 3))
    if math.hypot(*offset(*point, airport_point)) > 100:
        return airport_point
    return point


class AirportFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Select an airport without sending credentials or starting paid queries."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is not None:
            icao = user_input["airport"]
            await self.async_set_unique_id(icao)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title=f"{AIRPORTS[icao].iata} · {AIRPORTS[icao].name}",
                data={"airport": icao},
            )
        choices = {icao: f"{a.iata} · {a.name} ({icao})" for icao, a in AIRPORTS.items()}
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {vol.Required("airport", default=DEFAULT_AIRPORT): vol.In(choices)}
            ),
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return AirportOptions()


class AirportOptions(config_entries.OptionsFlowWithReload):
    """Keys are never placed in the form. Turning off a provider removes its key."""

    async def async_step_init(self, user_input=None):
        old = self.config_entry.options
        sources = {"off": "Off"}
        if self.config_entry.data["airport"] == "FACT":
            sources["cape_town"] = "Cape Town public timetable (free)"
        sources["calendar"] = "Home Assistant calendar (free)"
        errors = {}
        if user_input is not None:
            values = dict(user_input)
            if values.get("timetable") == "calendar":
                if not values.get("flight_calendar"):
                    errors["flight_calendar"] = "missing_calendar"
            else:
                values.pop("flight_calendar", None)
            if values["overhead"] > values["radius"]:
                errors["overhead"] = "too_wide"
            icao = self.config_entry.data["airport"]
            if values["home"] and centre_for(self.hass, icao, True) == centre_for(
                self.hass, icao, False
            ):
                errors["home"] = "outside_area"
            for toggle, field in (
                ("use_fr24", "fr24_token"),
                ("use_board", "aeroapi_key"),
            ):
                key = values.pop(field, "").strip() or old.get(field, "")
                if values.pop(toggle):
                    if not key or not key.isascii() or not key.isprintable() or " " in key:
                        errors[field] = "invalid_key"
                    values[field] = key
            if not errors:
                return self.async_create_entry(title="", data=values)

        def field(name, default):
            value = (user_input or {}).get(name, old.get(name, default))
            return vol.Required(name, default=value)

        password = selector.TextSelector(
            selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
        )

        def interval(low, high, step):
            return selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=low, max=high, step=step, mode=selector.NumberSelectorMode.BOX
                )
            )

        return self.async_show_form(
            step_id="init",
            errors=errors,
            description_placeholders={"public_board": CPT},
            data_schema=vol.Schema(
                {
                    field("home", False): bool,
                    field("radius", 40): vol.All(vol.Coerce(int), vol.Range(min=5, max=150)),
                    field("overhead", 5): vol.All(vol.Coerce(int), vol.Range(min=1, max=20)),
                    field("free_radar_interval", free_interval(old)): interval(
                        FREE_RADAR_SECONDS, 900, 30
                    ),
                    field("history_days", "1"): vol.In(
                        {
                            "0": "2 hours · Memory only",
                            "1": "24 hours",
                            "7": "7 days",
                            "14": "14 days · Compare weeks",
                        }
                    ),
                    field("weather_interval", 10): interval(10, 60, 5),
                    field("timetable", "off"): vol.In(sources),
                    **(
                        {field("timetable_interval", 60): interval(60, 180, 30)}
                        if "cape_town" in sources
                        else {}
                    ),
                    vol.Optional(
                        "flight_calendar",
                        description={"suggested_value": (user_input or old).get("flight_calendar")},
                    ): selector.EntitySelector(selector.EntitySelectorConfig(domain="calendar")),
                    field("calendar_interval", 10): interval(10, 60, 5),
                    field("use_fr24", bool(old.get("fr24_token"))): bool,
                    vol.Optional("fr24_token"): password,
                    field("radar_interval", 60): interval(30, 600, 30),
                    field("use_board", bool(old.get("aeroapi_key"))): bool,
                    vol.Optional("aeroapi_key"): password,
                    field("board_interval", 30): interval(5, 120, 5),
                }
            ),
        )

"""Stable per-airport sensors with bounded, recorder-friendly attributes."""

from homeassistant.components.sensor import SensorDeviceClass as Class
from homeassistant.components.sensor import (
    SensorEntity,
    SensorEntityDescription,
)
from homeassistant.const import (
    UnitOfPressure,
    UnitOfSpeed,
    UnitOfTemperature,
    UnitOfTime,
)
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import AIRPORTS, ATTRIBUTIONS, DOMAIN, NAME, QUOTA_CHANGED, VERSION, links
from .feeds import RateLimited
from .quota import DAILY_LIMIT

PARALLEL_UPDATES = 0


def description(key, icon, device_class=None, unit=None):
    return SensorEntityDescription(
        key=key,
        translation_key=key,
        icon=f"mdi:{icon}",
        device_class=device_class,
        native_unit_of_measurement=unit,
    )


SENSORS = {
    "radar": [
        description("airborne", "airplane"),
        description("on_ground", "airplane-landing"),
        description("overhead", "radar"),
        description("nearest", "airplane-marker"),
        description("live_arrivals", "airplane-landing"),
        description("live_departures", "airplane-takeoff"),
        description("recent_landings", "airplane-landing"),
        description("calculated_eta", "airplane-clock", Class.TIMESTAMP),
    ],
    "timing": [
        description("matched_flights", "airplane-clock"),
        description("estimated_delay", "clock-alert-outline", Class.DURATION, UnitOfTime.MINUTES),
        description("estimated_late", "timer-alert-outline"),
        description("scheduled_arrival", "airplane-landing", Class.TIMESTAMP),
        description("scheduled_departure", "airplane-takeoff", Class.TIMESTAMP),
    ],
    "weather": [
        description("temperature", "thermometer", Class.TEMPERATURE, UnitOfTemperature.CELSIUS),
        description("wind_speed", "weather-windy", Class.WIND_SPEED, UnitOfSpeed.KNOTS),
        description("wind_gust", "weather-windy", Class.WIND_SPEED, UnitOfSpeed.KNOTS),
        description("wind_direction", "compass-outline", None, "°"),
        description("pressure", "gauge", Class.ATMOSPHERIC_PRESSURE, UnitOfPressure.HPA),
        description("category", "weather-cloudy"),
    ],
    "board": [
        description("inbound", "airplane-landing"),
        description("next_arrival", "airplane-clock", Class.TIMESTAMP),
        description("next_departure", "airplane-takeoff", Class.TIMESTAMP),
        description("average_delay", "clock-alert-outline", Class.DURATION, UnitOfTime.MINUTES),
        description("delayed", "timer-alert-outline"),
    ],
}


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities(
        AirportSensor(entry, feed, desc, hass.data[DOMAIN])
        for feed in entry.runtime_data
        for desc in SENSORS[feed]
    )


class AirportSensor(CoordinatorEntity, SensorEntity):
    """Use an ICAO-based unique ID even if display names or providers change."""

    _attr_has_entity_name = True
    _unrecorded_attributes = frozenset(
        {
            "aircraft",
            "last_seen",
            "arrivals",
            "departures",
            "updated",
            "report",
            "centre",
            "airport_position",
            "places",
        }
    )

    def __init__(self, entry, feed, desc, quota):
        super().__init__(entry.runtime_data[feed])
        self.entity_description = desc
        self.icao = entry.data["airport"]
        self.board_enabled = "board" in entry.runtime_data
        self.quota = None if entry.options.get("fr24_token") else quota
        airport = AIRPORTS[self.icao]
        self._attr_unique_id = f"{self.icao}_{desc.key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, self.icao)},
            name=airport.iata,
            entry_type=DeviceEntryType.SERVICE,
            manufacturer=NAME,
            model=airport.name,
            configuration_url=links(self.icao)["flightradar24"],
        )
        if feed == "radar":
            feed = "fr24" if entry.options.get("fr24_token") else "adsb"
        if feed == "timing":
            self._attr_attribution = (
                "www.capetown-airport.com"
                if entry.options.get("timetable") == "cape_town"
                else "Home Assistant calendar"
            )
        else:
            self._attr_attribution = ATTRIBUTIONS[feed]

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        if self.quota and self.entity_description.key == "airborne":
            self.async_on_remove(
                async_dispatcher_connect(self.hass, QUOTA_CHANGED, self.async_write_ha_state)
            )

    @property
    def capability_attributes(self):
        """Keep sensor identity available even when the coordinator is offline."""
        key = self.entity_description.key
        attrs = dict(super().capability_attributes or {})
        attrs.update(airport_icao=self.icao, za_sensor=key)
        if key == "airborne":
            airport = AIRPORTS[self.icao]
            attrs.update(airport=airport.name, iata=airport.iata, integration_version=VERSION)
            attrs["radar_interval_seconds"] = self.coordinator.update_interval.total_seconds()
            if self.quota:
                attrs.update(
                    radar_requests=self.quota.calls,
                    radar_daily_limit=DAILY_LIMIT,
                    radar_quota_day=self.quota.day,
                    free_airports=sum(
                        not e.options.get("fr24_token")
                        for e in self.hass.config_entries.async_entries(
                            DOMAIN, include_ignore=False, include_disabled=False
                        )
                    ),
                )
            if not self.available and self.coordinator.last_exception:
                error = self.coordinator.last_exception.__cause__
                if isinstance(error, RateLimited):
                    attrs["rate_limited_until"] = error.until.isoformat()
        return attrs

    @property
    def native_value(self):
        key = self.entity_description.key
        value = (self.coordinator.data or {}).get(key)
        return value.get("callsign") if key == "nearest" and value else value

    @property
    def extra_state_attributes(self):
        data = (self.coordinator.data or {}) if self.available else {}
        key = self.entity_description.key
        attrs = {}
        if key == "airborne":
            attrs.update(data.get("traffic", {}))
            attrs.update(
                board_enabled=self.board_enabled,
                uncertain_count=data.get("uncertain"),
                ground_count=data.get("on_ground"),
                overhead_count=data.get("overhead"),
            )
        if key == "nearest":
            attrs.update(data.get("nearest") or {})
        if key in {"live_arrivals", "live_departures", "calculated_eta", "recent_landings"}:
            board = data.get("movements", {})
            attrs["source"] = "radar"
            attrs["updated"] = board.get("updated")
            if key == "live_arrivals":
                attrs["arrivals"] = board.get("arrivals", [])
            if key == "live_departures":
                attrs["departures"] = board.get("departures", [])
            if key in {"recent_landings", "live_departures"}:
                attrs["window_minutes"] = 20
            if key == "calculated_eta" and data.get(key):
                attrs.update(board["arrivals"][0])
        if key == "temperature":
            attrs.update(data.get("conditions", {}))
        if key == "matched_flights":
            attrs.update(
                {
                    k: data.get(k)
                    for k in (
                        "arrivals",
                        "departures",
                        "updated",
                        "source",
                        "estimated_delay",
                        "places",
                        "home_airport",
                    )
                }
            )
        if key in {"estimated_late", "estimated_delay"}:
            attrs.update(sample_size=data.get("matched_flights"), window_minutes=20)
        if key == "inbound":
            attrs.update(data.get("board", {}))
            attrs.update(
                average_delay=data.get("average_delay"),
                sample_size=data.get("sample_size"),
            )
        return attrs

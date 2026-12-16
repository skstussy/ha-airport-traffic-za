"""Support data excluding keys, locations and individual flights."""


async def async_get_config_entry_diagnostics(hass, entry):
    return {
        "airport": entry.data["airport"],
        "radar_source": "Flightradar24" if entry.options.get("fr24_token") else "adsb.lol",
        "feeds": {
            name: {
                "available": c.last_update_success,
                "interval_seconds": c.update_interval.total_seconds()
                if c.update_interval
                else None,
                "error": type(c.last_exception).__name__ if not c.last_update_success else None,
            }
            for name, c in entry.runtime_data.items()
        },
    }

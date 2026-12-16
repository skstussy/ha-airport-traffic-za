"""Exercise the real Home Assistant entry lifecycle on Linux."""

from unittest.mock import patch

import pytest

pytest.importorskip("pytest_homeassistant_custom_component")

from homeassistant.config_entries import ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers.config_validation import custom_serializer
from probatio import to_field_list

from custom_components.ha_airport_traffic_za.const import DOMAIN
from custom_components.ha_airport_traffic_za.feeds import FeedError


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_airport_identity_during_radar_outage(hass):
    """Exercise actual HA state serialization before, during and after an outage."""
    package = f"custom_components.{DOMAIN}"
    with (
        patch(f"{package}.feeds.fetch", side_effect=FeedError("Radar unavailable")) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        coordinator = entry.runtime_data["radar"]
        identity = {
            "za_sensor": "airborne",
            "airport_icao": "FACT",
            "airport": "Cape Town International",
            "iata": "CPT",
        }
        for index, offline in enumerate((True, False, True, False)):
            if index:
                free.side_effect = FeedError("Radar unavailable") if offline else None
                free.return_value = {"ac": []}
                await coordinator.async_refresh()
                await hass.async_block_till_done()
            state = hass.states.get("sensor.cpt_airborne")
            assert state.state == ("unavailable" if offline else "0")
            assert identity.items() <= state.attributes.items()
            assert ("aircraft" in state.attributes) is not offline
            assert ("updated" in state.attributes) is not offline
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_airport(hass):
    entries = hass.config_entries
    package = f"custom_components.{DOMAIN}"
    with (
        patch(
            f"{package}.feeds.fetch",
            return_value={
                "ac": [
                    {
                        "hex": "abc",
                        "flight": "TEST1",
                        "lat": -33.90,
                        "lon": 18.59,
                        "track": 166,
                        "alt_baro": 1650,
                        "gs": 152,
                        "baro_rate": -650,
                    },
                    {
                        "hex": "def",
                        "flight": "TEST2",
                        "lat": -34.04,
                        "lon": 18.62,
                        "track": 166,
                        "alt_baro": 2300,
                        "gs": 170,
                        "baro_rate": 1070,
                    },
                ]
            },
        ) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
        patch(f"{package}.operations", return_value={"inbound": 3, "board": {}}) as board,
    ):
        result = await entries.flow.async_init(DOMAIN, context={"source": "user"})
        assert result["type"] == FlowResultType.FORM
        result = await entries.flow.async_configure(result["flow_id"], {"airport": "FACT"})
        await hass.async_block_till_done()
        entry = result["result"]
        assert entry.state == ConfigEntryState.LOADED
        assert hass.states.get("sensor.cpt_airborne").state == "2"
        assert hass.states.get("sensor.cpt_live_arrivals").state == "1"
        assert hass.states.get("sensor.cpt_live_departures").state == "1"
        eta = hass.states.get("sensor.cpt_calculated_eta")
        assert eta.attributes["flight"] == "TEST1"
        assert eta.state == eta.attributes["time"]
        free.assert_called_once()
        assert free.call_args.args[1].startswith("https://api.adsb.lol/")
        assert hass.states.get("sensor.cpt_temperature").state == "unavailable"
        board.assert_not_called()
        duplicate = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        assert duplicate["reason"] == "already_configured"
        flow = await entries.options.async_init(entry.entry_id)
        assert to_field_list(flow["data_schema"], custom_serializer=custom_serializer)
        options = {
            "radius": 40,
            "overhead": 5,
            "radar_interval": 60,
            "board_interval": 30,
            "home": False,
            "use_fr24": False,
            "use_board": True,
        }
        error = await entries.options.async_configure(flow["flow_id"], options)
        assert error["errors"]["aeroapi_key"] == "invalid_key"
        await entries.options.async_configure(flow["flow_id"], {**options, "aeroapi_key": "demo"})
        await hass.async_block_till_done()
        assert hass.states.get("sensor.cpt_en_route").state == "3"
        board.assert_called_once()
        assert await entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
        assert entry.state == ConfigEntryState.NOT_LOADED

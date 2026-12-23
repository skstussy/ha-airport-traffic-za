"""Exercise the real Home Assistant entry lifecycle on Linux."""

from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest

pytest.importorskip("pytest_homeassistant_custom_component")

from homeassistant.components.device_automation import (
    DeviceAutomationType,
    async_get_device_automations,
)
from homeassistant.components.device_automation import trigger as device_platform
from homeassistant.config_entries import ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.config_validation import custom_serializer
from probatio import Invalid, to_field_list

from custom_components.ha_airport_traffic_za.const import DOMAIN, VERSION
from custom_components.ha_airport_traffic_za.feeds import FeedError, RateLimited


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_airport_preview(hass, hass_ws_client):
    """Only public live reports are shared. Previewing never retargets HA devices."""
    package = f"custom_components.{DOMAIN}"
    with (
        patch(f"{package}.feeds.fetch", return_value={"ac": []}) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
        patch(f"{package}.preview.weather", side_effect=FeedError("No METAR")),
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        client = await hass_ws_client(hass)
        command = {"type": f"{DOMAIN}/preview", "source": "FACT", "icao": "FALE"}
        with patch(f"{package}.watch_api.readable", return_value=False):
            await client.send_json({**command, "id": 1})
            assert not (await client.receive_json())["success"]
        free.assert_called_once()
        for index in (2, 3):
            await client.send_json({**command, "id": index})
            response = await client.receive_json()
            assert response["result"]["traffic"]["iata"] == "DUR"
        assert free.call_count == 2
        await hass.async_block_till_done()
        assert hass.states.get("sensor.cpt_airborne").attributes["radar_requests"] == 2
        assert hass.states.get("sensor.dur_airborne") is None
        assert hass.states.get("sensor.cpt_airborne").attributes["airport_icao"] == "FACT"
        grid = {**command, "type": f"{DOMAIN}/weather_grid"}
        with patch(
            f"{package}.weather_grid.WeatherGrids.read", return_value={"retry": 42}
        ) as lookup:
            with patch(f"{package}.watch_api.readable", return_value=False):
                await client.send_json({**grid, "id": 4})
                assert not (await client.receive_json())["success"]
                lookup.assert_not_called()
            await client.send_json({**grid, "id": 5})
            assert (await client.receive_json())["result"] == {"retry": 42}
            lookup.assert_awaited_once()
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_history_access(hass, hass_ws_client):
    """History is read on demand with the local airborne sensor permission."""
    package = f"custom_components.{DOMAIN}"
    sample = {
        "ac": [{"hex": "a1", "flight": "TEST1", "lat": -33.97, "lon": 18.60, "alt_baro": 1200}]
    }
    with (
        patch(f"{package}.feeds.fetch", return_value=sample) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        entry = result["result"]
        await hass.async_block_till_done()
        client = await hass_ws_client(hass)
        command = {"type": f"{DOMAIN}/history", "source": "FACT", "icao": "FACT"}
        await client.send_json({**command, "id": 1})
        rows = (await client.receive_json())["result"]["tracks"]
        assert len(rows) == 1 and rows[0]["name"] == "TEST1"
        await client.send_json({**command, "id": 2, "follow": rows[0]["id"]})
        assert (await client.receive_json())["result"]["track"]["key"] == rows[0]["key"]
        command["track"] = rows[0]["key"]
        await client.send_json({**command, "id": 3})
        assert (await client.receive_json())["result"]["track"]["points"][0]["alt"] == 1200
        with patch(f"{package}.watch_api.readable", return_value=False):
            await client.send_json({**command, "id": 4})
            assert not (await client.receive_json())["success"]
        await client.send_json({**command, "id": 5, "icao": "FALE"})
        assert not (await client.receive_json())["result"].get("track")

        # A slightly early request can retry. A quota refusal must stop.
        radar = entry.runtime_data["radar"]
        traffic = radar.data["traffic"]
        traffic["aircraft"][0].update(approach="final", ground=False, uncertain=False)
        refresh = {"type": f"{DOMAIN}/follow_refresh", "icao": "FACT", "aircraft": rows[0]["id"]}
        with (
            patch.object(radar, "async_request_refresh") as poll,
            patch.object(type(hass.data[DOMAIN]), "allow_follow", return_value=False),
        ):
            traffic["updated"] = (datetime.now(UTC) - timedelta(seconds=82)).isoformat()
            await client.send_json({**refresh, "id": 6})
            response = (await client.receive_json())["result"]
            assert not response["refreshed"] and 1 <= response["retry_after"] <= 11
            traffic["updated"] = (datetime.now(UTC) - timedelta(seconds=100)).isoformat()
            await client.send_json({**refresh, "id": 7})
            assert (await client.receive_json())["result"] == {"refreshed": False}
            poll.assert_not_called()
        preview = {**command, "visits": [rows[0]["key"]]}
        del preview["track"]
        await client.send_json({**preview, "id": 8})
        samples = (await client.receive_json())["result"]["visits"][rows[0]["key"]]
        assert samples[0]["alt"] == 1200 and "station" not in samples[0]
        with patch(f"{package}.watch_api.readable", return_value=False):
            await client.send_json({**preview, "id": 9})
            assert not (await client.receive_json())["success"]
        free.assert_called_once()
        assert await hass.config_entries.async_unload(entry.entry_id)
        assert not hass.data[f"{DOMAIN}.history"]
        assert f"{DOMAIN}.history_timer" not in hass.data


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_history_multi_airport_unload(hass):
    """Keep the remaining airport's archive and stop cleanup after the last unload."""
    package = f"custom_components.{DOMAIN}"
    entries = hass.config_entries
    timer_key = f"{DOMAIN}.history_timer"
    with (
        patch(f"{package}.feeds.fetch", return_value={"ac": []}),
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        first = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        timer = hass.data[timer_key]
        second = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FALE"}
        )
        await hass.async_block_till_done()
        assert await entries.async_unload(first["result"].entry_id)
        assert set(hass.data[f"{DOMAIN}.history"]) == {"FALE"}
        assert hass.data[timer_key] is timer
        assert await entries.async_unload(second["result"].entry_id)
        assert timer_key not in hass.data


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_companion_watch_websocket(hass, hass_ws_client, hass_admin_user):
    """Exercise HA permissions, websocket routing and a synthetic mobile notify service."""
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    phone = MockConfigEntry(
        domain="mobile_app",
        data={"device_name": "Test phone", "user_id": hass_admin_user.id},
    )
    phone.add_to_hass(hass)
    messages = []

    async def receive(call):
        messages.append(call.data)

    hass.services.async_register("notify", "mobile_app_test_phone", receive)
    package = f"custom_components.{DOMAIN}"
    sample = {
        "ac": [{"hex": "a1", "flight": "SAA327", "lat": -33.97, "lon": 18.60, "alt_baro": 1200}]
    }
    with (
        patch(f"{package}.feeds.fetch", return_value=sample) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        client = await hass_ws_client(hass)
        command = {"type": f"{DOMAIN}/watches", "icao": "FACT"}
        await client.send_json({**command, "id": 1, "action": "list"})
        result = await client.receive_json()
        assert result["result"]["phones"] == [{"id": phone.entry_id, "name": "Test phone"}]
        await client.send_json(
            {
                **command,
                "id": 2,
                "action": "add",
                "phone": phone.entry_id,
                "events": ["overhead"],
                "key": "traffic|a1|SAA327",
            }
        )
        result = await client.receive_json()
        assert result["success"]
        await hass.async_block_till_done(wait_background_tasks=True)
        assert len(messages) == 1 and messages[0]["title"] == "SAA327 · CPT"
        fav = {**command, "action": "save_favourite", "kind": "flight", "value": "SAA327"}
        await client.send_json({**fav, "id": 3, "note": "First sighting"})
        reply = (await client.receive_json())["result"]["favourites"][0]
        assert reply["note"] == "First sighting"
        assert reply["sightings"][0]["icao"] == "FACT" and not reply["phone"]
        await client.send_json({**fav, "id": 4, "phone": "not-owned"})
        assert not (await client.receive_json())["success"]
        await client.send_json({**command, "id": 5, "action": "list"})
        badge = (await client.receive_json())["result"]["favourites"][0]
        assert badge["value"] == "SAA327" and "note" not in badge
        # A coordinator update records a visit even without a favourite phone.
        await hass.data[f"{DOMAIN}.watches"].process(entry)
        await client.send_json({**command, "id": 6, "action": "favourites"})
        visit = (await client.receive_json())["result"]["favourites"][0]["visits"][0]
        assert visit["icao"] == "FACT" and visit["callsign"] == "SAA327"
        assert len(messages) == 1
        await client.send_json({**fav, "id": 7, "action": "remove_favourite"})
        assert (await client.receive_json())["result"]["favourites"] == []
        alert = {**command, "action": "type_alert", "phone": phone.entry_id}
        await client.send_json({**alert, "id": 8, "view": "FAOR"})
        assert not (await client.receive_json())["success"]
        await client.send_json({**alert, "id": 9})
        assert (await client.receive_json())["result"]["type_phone"] == phone.entry_id
        await client.send_json({**alert, "id": 10, "phone": ""})
        assert (await client.receive_json())["result"]["type_phone"] is None
        for i, mode in enumerate(("on", "pause", "clear"), 11):
            i *= 2
            await client.send_json(
                {**command, "id": i, "action": "discovery", "discovery_mode": mode}
            )
            state = (await client.receive_json())["result"]["discovery"]
            assert state["enabled"] == (mode == "on")
            if mode == "on":
                await client.send_json(
                    {
                        **command,
                        "id": i + 1,
                        "action": "discovery",
                        "discovery_mode": "rare",
                        "phone": phone.entry_id,
                    }
                )
                assert (await client.receive_json())["result"]["discovery"][
                    "rare_phone"
                ] == phone.entry_id
            else:
                assert not state["rare_phone"]
        assert len(messages) == 1
        free.assert_called_once()
        assert await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_free_radar_shared_pause(hass):
    """Expose the pause while offline and prevent reloads from consuming another call."""
    from datetime import UTC, datetime, timedelta

    until = datetime.now(UTC) + timedelta(hours=1)
    package = f"custom_components.{DOMAIN}"
    with (
        patch(f"{package}.feeds.fetch", side_effect=RateLimited(until)) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        entries = hass.config_entries
        result = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        await entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        state = hass.states.get("sensor.cpt_airborne")
        assert state.state == "unavailable"
        assert state.attributes["rate_limited_until"] == until.isoformat()
        assert state.attributes["radar_daily_limit"] == 500
        assert state.attributes["radar_requests"] == 1
        assert state.attributes["radar_interval_seconds"] == 210
        free.assert_called_once()
        assert await entries.async_unload(entry.entry_id)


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
            "integration_version": VERSION,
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
        assert entry.runtime_data["radar"].update_interval.total_seconds() == 210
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
            "free_radar_interval": 300,
            "weather_interval": 20,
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
        assert entry.runtime_data["radar"].update_interval.total_seconds() == 300
        assert entry.runtime_data["weather"].update_interval.total_seconds() == 1200
        board.assert_called_once()
        assert await entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
        assert entry.state == ConfigEntryState.NOT_LOADED


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_visual_flight_triggers(hass):
    """Discover, serialize, validate, attach and remove real device triggers."""
    from custom_components.ha_airport_traffic_za import device_trigger

    package = f"custom_components.{DOMAIN}"
    with (
        patch(f"{package}.feeds.fetch", return_value={"ac": []}) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        entries = hass.config_entries
        result = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        radar = entry.runtime_data["radar"]
        (device,) = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
        offered = await async_get_device_automations(
            hass, DeviceAutomationType.TRIGGER, [device.id]
        )
        triggers = {t["type"]: t for t in offered[device.id] if t["domain"] == DOMAIN}
        assert set(triggers) == {
            "flight_number",
            "airline",
            "registration",
            "early",
            "late",
            "weather",
            "forecast",
        }
        assert await device_trigger.async_get_triggers(hass, "missing") == []
        calls = []
        removes = []

        async def record(variables, context):
            calls.append(variables["trigger"])

        for kind, value in [
            ("airline", "SAA"),
            ("flight_number", "SA327"),
            ("registration", "zs-abc"),
        ]:
            base = triggers[kind]
            capabilities = await device_trigger.async_get_trigger_capabilities(hass, base)
            fields = to_field_list(
                capabilities["extra_fields"], custom_serializer=custom_serializer
            )
            assert {f["name"] for f in fields} == {kind, "movement"}
            if kind == "airline":
                assert "FlySafair" in str(fields)
            assert "Landing detected" in str(fields)
            with pytest.raises(Invalid):
                device_trigger.TRIGGER_SCHEMA({**base, kind: " "})
            config = await device_platform.async_validate_trigger_config(
                hass, {**base, kind: value, "movement": "approaching"}
            )
            remove = await device_platform.async_attach_trigger(
                hass, config, record, {"trigger_data": {"id": kind, "idx": "0"}}
            )
            removes.append(remove)

        free.return_value = {
            "ac": [
                dict(
                    hex="ac1",
                    flight="SAA327",
                    r="ZS-ABC",
                    lat=-33.90,
                    lon=18.59,
                    alt_baro=1650,
                    track=166,
                    gs=152,
                    baro_rate=-650,
                )
            ]
        }
        await radar.async_refresh()
        await hass.async_block_till_done()
        assert {c["id"] for c in calls} == set(triggers) - {"early", "late", "weather", "forecast"}
        assert all(
            c["device_id"] == device.id and c["flight"] == "SAA327" and c["calculated_eta"]
            for c in calls
        )
        free.side_effect = FeedError("Transient outage")
        await radar.async_refresh()
        free.side_effect = None
        await radar.async_refresh()
        await hass.async_block_till_done()
        assert len(calls) == 3
        weather = entry.runtime_data["weather"]
        caps = await device_trigger.async_get_trigger_capabilities(hass, triggers["weather"])
        assert "Thunderstorm" in str(
            to_field_list(caps["extra_fields"], custom_serializer=custom_serializer)
        )
        base = triggers["forecast"]
        caps = await device_trigger.async_get_trigger_capabilities(hass, base)
        fields = to_field_list(caps["extra_fields"], custom_serializer=custom_serializer)
        assert {f["name"] for f in fields} == {"forecast_event", "threshold", "cooldown"}
        cfg = await device_platform.async_validate_trigger_config(
            hass, {**base, "forecast_event": "precip"}
        )
        assert cfg["threshold"] == 60 and cfg["cooldown"] == 120
        with patch(f"{package}.weather_grid.WeatherGrids.next_hour", return_value=None) as lookup:
            stop = await device_platform.async_attach_trigger(
                hass, cfg, record, {"trigger_data": {"id": "forecast", "idx": "0"}}
            )
            await hass.async_block_till_done()
            lookup.assert_awaited_once()
            stop()
        weather_calls = []

        async def on_weather(variables, context):
            weather_calls.append(variables["trigger"]["condition"])

        for kind in device_trigger.WEATHER_EVENTS:
            cfg = await device_platform.async_validate_trigger_config(
                hass, {**triggers["weather"], "condition": kind}
            )
            removes.append(
                await device_platform.async_attach_trigger(
                    hass, cfg, on_weather, {"trigger_data": {"id": kind, "idx": "1"}}
                )
            )
        for i, active in enumerate((True, False, True, True)):
            weather.async_set_updated_data(
                {
                    "conditions": {
                        "observed": f"2026-12-19T10:0{i}:00+00:00",
                        "category": "IFR" if active else "VFR",
                        "visibility_km": 2 if active else 10,
                        "speed_kt": 21 if active else 9,
                        "gust_kt": 33 if active else None,
                        "phenomena": ["rain", "storm", "hail", "fog"] if active else [],
                    }
                }
            )
            await hass.async_block_till_done()
            if i < 2:
                assert not weather_calls
        assert sorted(weather_calls) == sorted(device_trigger.WEATHER_EVENTS)
        for remove in removes:
            remove()
        free.return_value["ac"][0]["hex"] = "ac2"
        await radar.async_refresh()
        await hass.async_block_till_done()
        assert len(calls) == 3
        assert await entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_schedule_options_and_alerts(hass):
    """Enable the keyless board and run both timing triggers through HA."""
    from datetime import UTC, datetime, timedelta

    from custom_components.ha_airport_traffic_za import device_trigger

    now = datetime.now(UTC)
    package = f"custom_components.{DOMAIN}"
    entries = hass.config_entries
    data = {
        "arrivals": [
            dict(
                flight="SA303",
                scheduled=now - timedelta(minutes=20),
                cancelled=False,
                airport="JNB",
            )
        ],
        "departures": [
            dict(
                flight="FA123",
                scheduled=now + timedelta(minutes=10),
                cancelled=False,
                airport="DUR",
            )
        ],
        "source": "test",
        "updated": now.isoformat(),
    }
    with (
        patch(f"{package}.feeds.fetch", return_value={"ac": []}),
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
        patch(f"{package}.cape_town", return_value=data) as fetch,
        patch(f"{package}.operations") as paid,
    ):
        result = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        fetch.assert_not_called()
        flow = await entries.options.async_init(entry.entry_id)
        options = dict(
            radius=40,
            overhead=5,
            radar_interval=60,
            board_interval=30,
            home=False,
            use_fr24=False,
            use_board=False,
        )
        error = await entries.options.async_configure(
            flow["flow_id"], dict(options, timetable="calendar")
        )
        assert error["errors"]["flight_calendar"] == "missing_calendar"
        await entries.options.async_configure(flow["flow_id"], dict(options, timetable="cape_town"))
        await hass.async_block_till_done(wait_background_tasks=True)
        fetch.assert_called_once()
        paid.assert_not_called()
        assert hass.states.get("sensor.cpt_matched_flights").state == "0"
        assert hass.states.get("sensor.cpt_estimated_average_delay").state == "unknown"
        (device,) = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
        triggered = []
        removes = []

        async def record(variables, context):
            triggered.append(variables["trigger"])

        for base in await device_trigger.async_get_triggers(hass, device.id):
            kind = base["type"]
            if kind not in {"late", "early"}:
                continue
            caps = await device_trigger.async_get_trigger_capabilities(hass, base)
            fields = to_field_list(caps["extra_fields"], custom_serializer=custom_serializer)
            assert {f["name"] for f in fields} == {
                "movement",
                "minutes",
                "airline",
                "registration",
                "flight_number",
            }
            assert "Calculated arrival ETA" in str(fields)
            opts = (
                dict(movement="approaching", flight_number="SA303")
                if kind == "late"
                else dict(movement="departed", airline="SFR")
            )
            with pytest.raises(Invalid):
                device_trigger.TRIGGER_SCHEMA(dict(base, minutes=0, **opts))
            config = await device_platform.async_validate_trigger_config(
                hass, dict(base, minutes=10, **opts)
            )
            removes.append(
                await device_platform.async_attach_trigger(
                    hass, config, record, {"trigger_data": {"id": kind, "idx": "0"}}
                )
            )
        radar = entry.runtime_data["radar"]
        arrival = dict(
            id="abc",
            flight="SAA303",
            time=now.isoformat(),
            time_source="calculated",
            status="Approaching",
        )
        departure = dict(
            id="def",
            flight="SFR123",
            time=now.isoformat(),
            time_source="observed",
            status="Departed",
        )
        for _ in range(2):
            radar.async_set_updated_data(
                {**radar.data, "movements": {"arrivals": [arrival], "departures": [departure]}}
            )
            await hass.async_block_till_done()
        assert sorted((t["flight_number"], t["delay_min"]) for t in triggered) == [
            ("FA123", -10),
            ("SA303", 20),
        ]
        assert hass.states.get("sensor.cpt_matched_flights").state == "2"
        assert {t["origin"] for t in triggered} == {"CPT", "JNB"}
        assert {t["destination"] for t in triggered} == {"CPT", "DUR"}
        assert all(t["duration_min"] and t["distance_km"] for t in triggered)
        assert hass.states.get("sensor.cpt_estimated_late_flights").state == "1"
        assert float(hass.states.get("sensor.cpt_estimated_average_delay").state) == 10
        for remove in removes:
            remove()
        assert await entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_local_calendar(hass):
    """Read only the chosen calendar using HA's service response API."""
    from datetime import UTC, datetime, timedelta

    from homeassistant.core import SupportsResponse

    async def events(call):
        assert call.data["entity_id"] == "calendar.jnb_flights"
        when = (datetime.now(UTC) + timedelta(minutes=90)).isoformat()
        return {
            "calendar.jnb_flights": {
                "events": [
                    {"summary": "DEP SA303 CPT", "start": when, "description": "private"},
                    {"summary": "personal", "start": when},
                ]
            }
        }

    hass.services.async_register(
        "calendar", "get_events", events, supports_response=SupportsResponse.ONLY
    )
    package = f"custom_components.{DOMAIN}"
    with (
        patch(f"{package}.feeds.fetch", return_value={"ac": []}),
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
        patch(f"{package}.cape_town") as public,
    ):
        entries = hass.config_entries
        result = await entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FAOR"}
        )
        await hass.async_block_till_done()
        entry = result["result"]
        flow = await entries.options.async_init(entry.entry_id)
        fields = to_field_list(flow["data_schema"], custom_serializer=custom_serializer)
        assert "cape_town" not in str(fields)
        await entries.options.async_configure(
            flow["flow_id"],
            dict(
                home=False,
                radius=40,
                overhead=5,
                radar_interval=60,
                board_interval=30,
                use_fr24=False,
                use_board=False,
                timetable="calendar",
                flight_calendar="calendar.jnb_flights",
            ),
        )
        await hass.async_block_till_done(wait_background_tasks=True)
        public.assert_not_called()
        state = hass.states.get("sensor.jnb_matched_flights")
        assert state.attributes["departures"][0]["flight"] == "SA303"
        assert "private" not in str(state) and "personal" not in str(state)
        assert await entries.async_unload(entry.entry_id)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_saved_history_reload_and_activity(hass, hass_ws_client):
    """Reload a configured entry with empty radar and read its previous observations."""
    package = f"custom_components.{DOMAIN}"
    sample = {
        "ac": [{"hex": "abc", "flight": "TST22", "lat": -33.97, "lon": 18.60, "alt_baro": 1200}]
    }
    with (
        patch(f"{package}.feeds.fetch", return_value=sample) as free,
        patch(f"{package}.weather", side_effect=FeedError("No METAR")),
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "user"}, data={"airport": "FACT"}
        )
        entry = result["result"]
        await hass.async_block_till_done()
        free.return_value = {"ac": []}
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        client = await hass_ws_client(hass)
        command = {"type": f"{DOMAIN}/history", "source": "FACT", "icao": "FACT"}
        await client.send_json({**command, "id": 1})
        response = (await client.receive_json())["result"]
        assert response["hours"] == 24 and response["tracks"][0]["name"] == "TST22"
        from datetime import datetime, timedelta, timezone

        day = (
            datetime.fromtimestamp(
                response["tracks"][0]["start"] / 1000, timezone(timedelta(hours=2))
            )
            .date()
            .isoformat()
        )
        await client.send_json({**command, "id": 2, "day": day})
        stats = (await client.receive_json())["result"]
        assert stats["activity"]["aircraft"] == 1
        assert 1 in stats["trend"][-1]["hourly"]
        assert stats["trend"][-1]["coverage"] is not None
        await client.send_json(
            {**command, "id": 3, "day": day, "from_minute": 0, "until_minute": 1440}
        )
        assert (await client.receive_json())["result"]["frames"][0]["planes"][0]["name"] == "TST22"
        await client.send_json(
            {**command, "id": 4, "day": day, "from_minute": 99, "until_minute": 90}
        )
        assert not (await client.receive_json())["success"]
        with patch(f"{package}.watch_api.readable", return_value=False):
            await client.send_json({**command, "id": 5, "day": day})
            assert not (await client.receive_json())["success"]
        from custom_components.ha_airport_traffic_za.watch_api import history_store

        await hass.config_entries.async_remove(entry.entry_id)
        assert await history_store(hass, entry).async_load() is None


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_skyshield_room_lifecycle(hass, hass_ws_client):
    """Two authenticated sockets can play together without any external feeds."""
    from homeassistant.setup import async_setup_component

    assert await async_setup_component(hass, DOMAIN, {})
    lead, wing = await hass_ws_client(hass), await hass_ws_client(hass)
    join = {"id": 1, "type": f"{DOMAIN}/skyshield_join", "room": "TEST25", "airport": "FACT"}
    await lead.send_json({**join, "host": True})
    assert (await lead.receive_json())["success"]
    await wing.send_json({**join, "host": False})
    assert (await wing.receive_json())["success"]
    assert (await wing.receive_json())["event"] == {"kind": "seat", "data": "1"}
    assert (await lead.receive_json())["event"]["kind"] == "joined"
    send = {"id": 2, "type": f"{DOMAIN}/skyshield_send", "data": "{}"}
    await wing.send_json({**send, "kind": "frame"})
    assert not (await wing.receive_json())["success"]
    await wing.send_json({**send, "id": 3, "kind": "input"})
    assert (await wing.receive_json())["success"]
    assert (await lead.receive_json())["event"] == {"kind": "input", "data": "1:{}"}
    await lead.send_json({**send, "kind": "frame"})
    assert (await lead.receive_json())["success"]
    assert (await wing.receive_json())["event"]["kind"] == "frame"
    await wing.send_json({"id": 4, "type": "unsubscribe_events", "subscription": 1})
    assert (await wing.receive_json())["success"]
    assert (await lead.receive_json())["event"]["kind"] == "departed"
    await lead.send_json({"id": 3, "type": "unsubscribe_events", "subscription": 1})
    assert (await lead.receive_json())["success"]
    assert not hass.data[f"{DOMAIN}.skyshield"].rooms

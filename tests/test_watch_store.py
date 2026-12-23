"""Exercise the complete local watch lifecycle using fake accounts and notification actions."""

import asyncio
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest

from custom_components.ha_airport_traffic_za.watch_store import Watches, eligible_phones


def device(key, name, user):
    return SimpleNamespace(
        entry_id=key, data={"user_id": user, "device_name": name}, disabled_by=None
    )


def phones(hass, user):
    return eligible_phones(hass, user, lambda s: s.lower().replace(" ", "_"))


@pytest.fixture
def environment():
    user = SimpleNamespace(id="u1", is_active=True)
    hass = Mock()
    hass.auth.async_get_user = AsyncMock(return_value=user)
    hass.config_entries.async_entries.return_value = [
        device("a", "My phone", "u1"),
        device("b", "Other phone", "u2"),
    ]
    hass.services.has_service.return_value = True
    store = Mock()
    deliver = AsyncMock(return_value=True)
    book = Watches(hass, store, {}, phones, Mock(return_value=True), deliver)
    entry = SimpleNamespace(
        data={"airport": "FACT"}, runtime_data={}, async_create_background_task=Mock()
    )
    entry.async_create_background_task.side_effect = lambda hass, coro, name: coro.close()
    row = dict(flight="SA327", scheduled=datetime.now(UTC).isoformat(), cancelled=False)
    entry.runtime_data["timing"] = SimpleNamespace(
        last_update_success=True, data={"arrivals": [row]}
    )
    command = dict(
        action="add", phone="a", key="arrivals|SA327|" + row["scheduled"], events=["delay"]
    )
    return book, entry, user, command, row


async def test_delay_sent_once_including_reload(environment):
    book, entry, user, cmd, row = environment
    result = book.command(user, entry, cmd)
    assert result["phones"] == [dict(id="a", name="My phone")]
    with pytest.raises(ValueError, match="Already watching"):
        book.command(user, entry, cmd)
    await book.process(entry)
    book.deliver.assert_not_called()
    row.update(
        movement="approaching",
        time=(datetime.now(UTC) + timedelta(minutes=17)).isoformat(),
        delay_min=17,
    )
    await asyncio.gather(book.process(entry), book.process(entry))
    book.deliver.assert_awaited_once()
    args = book.deliver.await_args.args
    assert args[1] == "mobile_app_my_phone"
    assert args[2]["title"] == "SA327 · CPT" and "17 min late" in args[2]["message"]
    saved = book.store.async_delay_save.call_args.args[0]()
    restored = Watches(book.hass, book.store, saved, phones, book.readable, book.deliver)
    await restored.process(entry)
    book.deliver.assert_awaited_once()
    assert restored.command(user, entry, {"action": "list"})["watches"][0]["sent"] == ["delay"]
    row["movement"] = "landed"
    await restored.process(entry)
    assert not restored.items


async def test_private_targets_and_revocation(environment):
    book, entry, user, cmd, row = environment
    other = SimpleNamespace(id="u2")
    for target in ("b", "mobile_app_other_phone", "notify", "all"):
        with pytest.raises(ValueError, match="device"):
            book.command(user, entry, dict(cmd, phone=target))
    item = book.command(user, entry, cmd)["watches"][0]
    assert not book.command(other, entry, dict(action="list"))["watches"]
    remove = dict(action="remove", watch_id=item["watch_id"])
    with pytest.raises(ValueError):
        book.command(other, entry, remove)
    row.update(movement="approaching", delay_min=30, time=datetime.now(UTC).isoformat())
    book.readable.return_value = False
    await book.process(entry)
    book.readable.return_value = True
    book.hass.config_entries.async_entries.return_value[0].data["user_id"] = "u2"
    await book.process(entry)
    book.deliver.assert_not_called()
    book.command(user, entry, remove)
    assert not book.items


async def test_airborne_and_unavailable_phone(environment):
    book, entry, user, cmd, row = environment
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True,
        data={
            "traffic": {
                "overhead_km": 5,
                "aircraft": [
                    dict(id="abc", callsign="SAA327", altitude_ft=1000, ground=False, distance_km=3)
                ],
            }
        },
    )
    book.command(user, entry, dict(cmd, key="traffic|abc|SAA327", events=["overhead"]))
    book.hass.services.has_service.return_value = False
    await book.process(entry)
    book.deliver.assert_not_called()
    book.hass.services.has_service.return_value = True
    book.deliver.return_value = False
    await book.process(entry)
    assert not next(iter(book.items.values()))["sent"]
    book.deliver.return_value = True
    await book.process(entry)
    assert book.deliver.await_count == 2
    assert "overhead" in book.deliver.await_args.args[2]["message"]
    book.remove_airport("FACT")
    assert not book.items


def test_ambiguous_or_disabled_devices(environment):
    book, entry, user, cmd, row = environment
    devices = book.hass.config_entries.async_entries.return_value
    devices.append(device("z", "My_Phone", "u2"))
    assert phones(book.hass, user.id) == {}
    devices.pop()
    devices[0].disabled_by = "user"
    assert phones(book.hass, user.id) == {}


async def test_favourites_private_sightings_and_alerts(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites
    from custom_components.ha_airport_traffic_za.history import FlightHistory

    book, entry, user, _, _ = environment
    store = Mock()
    fav = book.favourites = Favourites(store, {}, book)
    devices = phones(book.hass, user.id)
    now = datetime.now(UTC)
    plane = dict(
        id="abc",
        observed=now.isoformat(),
        registration="ZS-ABC",
        callsign="SAA327",
        booking_code="SA327",
        east_km=2,
        north_km=3,
    )
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True, data={"traffic": {"aircraft": [plane]}}
    )
    history = FlightHistory(1)
    history.record([plane], 210, now)
    archives = {"FACT": history}
    command = dict(action="save_favourite", kind="registration", value="zsabc")
    item = fav.command(user, command, archives, devices)[0]
    assert item["sightings"][0]["icao"] == "FACT"
    assert not fav.list(SimpleNamespace(id="u2"))
    await book.process(entry)
    book.deliver.assert_not_called()
    with pytest.raises(ValueError):
        fav.command(user, dict(command, phone="b"), archives, devices)
    fav.command(user, dict(command, phone="a"), archives, devices)
    book.readable.return_value = False
    await book.process(entry)
    book.deliver.assert_not_called()
    book.readable.return_value = True
    await asyncio.gather(book.process(entry), book.process(entry))
    book.deliver.assert_awaited_once()
    assert book.deliver.await_args.args[1] == "mobile_app_my_phone"
    saved = store.async_delay_save.call_args.args[0]()
    fav = book.favourites = Favourites(store, saved, book)
    await book.process(entry)
    book.deliver.assert_awaited_once()
    assert not fav.command(user, dict(command, action="remove_favourite"), archives, devices)
    item = fav.command(user, dict(command, kind="flight", value="KL592"), archives, devices)[0]
    assert not item["sightings"]
    fav.command(user, dict(command, kind="flight", value="sa327", phone="a"), archives, devices)
    plane["uncertain"] = True
    await book.process(entry)
    book.deliver.assert_awaited_once()
    plane["uncertain"] = False
    await book.process(entry)
    assert book.deliver.await_count == 2


async def test_personal_logbook_without_alerts_survives_restart(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites
    from custom_components.ha_airport_traffic_za.history import FlightHistory

    book, entry, user, _, _ = environment
    store = Mock()
    fav = book.favourites = Favourites(store, {}, book)
    cmd = dict(action="save_favourite", kind="flight", value="SA327", note="My jet")
    archives = {"FACT": FlightHistory(1)}
    fav.command(user, cmd, archives, {})
    assert fav.enabled()
    now = datetime.now(UTC)
    plane = dict(
        id="abc",
        registration="ZS-AAA",
        callsign="SAA327",
        booking_code="SA327",
        latitude=1,
        observed=(now - timedelta(seconds=60)).isoformat(),
    )
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True, data={"traffic": {"aircraft": [plane]}}
    )
    await asyncio.gather(book.process(entry), book.process(entry))
    plane["observed"] = now.isoformat()
    await book.process(entry)
    saved = store.async_delay_save.call_args.args[0]()
    assert "latitude" not in str(saved)
    fav = book.favourites = Favourites(store, saved, book)
    assert "visits" not in fav.list(user)[0] and "note" not in fav.list(user)[0]
    archives["FACT"].record([dict(plane, east_km=1, north_km=2)], 210, now)
    view = dict(action="favourites")
    row = fav.command(user, view, archives, {})[0]
    assert row["note"] == "My jet"
    log = row["visits"]
    assert log[0]["track"] in archives["FACT"].tracks
    assert "track" not in saved[user.id]["flight:SA327"]["visits"][0]
    assert len(log) == 1 and log[0]["reports"] == 2
    assert log[0]["last"] - log[0]["first"] == 60000
    assert fav.command(user, view, {}, {})[0]["visits"] == []
    assert fav.command(SimpleNamespace(id="u2"), view, archives, {}) == []
    book.readable.return_value = False
    assert fav.command(user, view, archives, {})[0]["visits"] == []
    book.deliver.assert_not_called()


def test_logbook_distinct_visits_airports_and_limit():
    from custom_components.ha_airport_traffic_za.favourites import MAX_VISITS, record_visit

    item = {}
    p = dict(id="abc")
    assert record_visit(item, "FACT", p, 100)
    assert not record_visit(item, "FACT", p, 100)
    assert record_visit(item, "FACT", p, 1899)
    assert record_visit(item, "FACT", p, 3699)
    assert record_visit(item, "FAOR", p, 3700)
    assert record_visit(item, "FAOR", dict(id="def"), 3700)
    assert len(item["visits"]) == 4
    for i in range(MAX_VISITS + 2):
        record_visit(item, "FACT", p, 6000 + i * 1900)
    assert len(item["visits"]) == MAX_VISITS
    assert item["visits"][-1]["first"] == 9800000


def test_backfill_favourite_requires_matching_readable_track(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites
    from custom_components.ha_airport_traffic_za.history import FlightHistory

    book, _, user, _, _ = environment
    fav = Favourites(Mock(), {}, book)
    history = FlightHistory(1)
    archives = {"FACT": history}
    now = datetime.now(UTC)
    for seconds in (800, 600, 400):
        t = now - timedelta(seconds=seconds)
        history.record(
            [
                dict(
                    id="abc",
                    registration="ZS-ABC",
                    callsign="SAA123",
                    observed=t.isoformat(),
                    uncertain=seconds == 800,
                    east_km=1,
                    north_km=2,
                    aircraft_type="A320",
                )
            ],
            210,
            t,
        )
    msg = dict(
        icao="FACT",
        kind="registration",
        value="ZS-ABC",
        action="save_favourite",
        sighting=next(iter(history.tracks)),
    )
    for invalid in (dict(view="FAOR"), dict(value="ZS-CBA"), dict(sighting="expired")):
        with pytest.raises(ValueError):
            fav.command(user, {**msg, **invalid}, archives, {})
    book.readable.return_value = False
    with pytest.raises(ValueError):
        fav.command(user, msg, archives, {})
    assert not fav.enabled()
    book.readable.return_value = True
    for _ in range(2):
        item = fav.command(user, msg, archives, {})[0]
        assert item["phone"] is None and len(item["visits"]) == 1
        assert item["visits"][0]["reports"] == 2
        assert item["visits"][0]["track"] == msg["sighting"]
    book.deliver.assert_not_called()


def test_one_off_sighting_is_private_and_never_subscribes(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites
    from custom_components.ha_airport_traffic_za.history import FlightHistory

    book, _, user, _, _ = environment
    fav = Favourites(Mock(), {}, book)
    history = FlightHistory(1)
    now = datetime.now(UTC)
    history.record(
        [
            dict(
                id="one",
                registration="ZS-ABC",
                callsign="ZUMIN",
                east_km=1,
                north_km=2,
                observed=now.isoformat(),
            )
        ],
        210,
        now,
    )
    archives = {"FACT": history}
    msg = dict(
        icao="FACT",
        kind="registration",
        value="ZS-ABC",
        action="save_favourite",
        manual=True,
        sighting=next(iter(history.tracks)),
    )
    for changes in (dict(phone="phone"), dict(sighting=""), dict(value="ZU-MIN")):
        with pytest.raises(ValueError):
            fav.command(user, {**msg, **changes}, archives, {})
    for _ in range(2):
        manual = fav.command(user, msg, archives, {})[0]
        assert manual["manual"] and len(manual["visits"]) == 1
        assert manual["visits"][0]["track"] == msg["sighting"]
    assert not fav.list(user) and not fav.enabled()
    fav.command(user, {**msg, "manual": False}, archives, {})
    assert len(fav.list(user)) == 1
    fav.command(user, {**msg, "action": "remove_favourite"}, archives, {})
    assert len(fav.list(user)) == 1 and fav.enabled()
    book.deliver.assert_not_called()


async def test_first_local_type_alert(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites
    from custom_components.ha_airport_traffic_za.history import FlightHistory

    book, entry, user, _, _ = environment
    store = Mock()
    fav = book.favourites = Favourites(Mock(), {}, book, store)
    archive = FlightHistory(1)
    phones = {"a": ("My phone", "my_phone")}
    cmd = dict(icao="FACT", phone="a")
    with pytest.raises(ValueError):
        fav.configure_types(user, dict(cmd, phone="b"), phones, archive)
    with pytest.raises(ValueError):
        fav.configure_types(user, dict(cmd, view="FAOR"), phones, archive)
    fav.configure_types(user, cmd, phones, archive)
    plane = dict(id="a", aircraft_type="B738", observed=datetime.now(UTC).isoformat())
    planes = [plane]
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True, data={"traffic": {"aircraft": planes}}
    )
    await book.process(entry)
    book.deliver.assert_not_called()
    planes.extend(
        [dict(plane, aircraft_type="C172", uncertain=True), dict(plane, aircraft_type="A320")]
    )
    book.readable.return_value = False
    await book.process(entry)
    book.deliver.assert_not_called()
    book.readable.return_value = True
    book.deliver.side_effect = [False, True]
    await book.process(entry)
    await book.process(entry)
    message = book.deliver.await_args.args[2]["message"]
    assert "A320" in message and "B738" not in message and "C172" not in message
    fav = book.favourites = Favourites(
        Mock(), {}, book, store, store.async_delay_save.call_args.args[0]()
    )
    await book.process(entry)
    assert book.deliver.await_count == 2
    fav.configure_types(user, dict(cmd, phone=""), phones, archive)
    assert not fav.enabled()


async def test_discovery_is_opt_in_private_and_separate(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites

    book, entry, user, _, _ = environment
    store = Mock()
    fav = book.favourites = Favourites(Mock(), {}, book, discovery_store=store)
    msg = {"icao": "FACT", "action": "discovery"}

    def set_mode(mode):
        return fav.discovery(user, dict(msg, discovery_mode=mode))

    now = datetime.now(UTC)
    plane = dict(
        id="abc123",
        registration="ZS-XXY",
        aircraft_type="A320",
        observed=now.isoformat(),
        latitude=-33,
    )
    planes = [
        plane,
        dict(plane, id="bad", uncertain=True),
        dict(plane, id="old", observed=(now - timedelta(hours=1)).isoformat()),
    ]
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True, data={"traffic": {"aircraft": planes}}
    )
    assert not fav.enabled()
    with pytest.raises(ValueError):
        fav.discovery(user, dict(msg, view="FAOR", discovery_mode="on"))
    assert set_mode("on")["enabled"] and fav.enabled()
    book.readable.return_value = False
    await book.process(entry)
    assert not fav.discoveries[user.id]["FACT"]["aircraft"]
    book.readable.return_value = True
    await book.process(entry)
    await book.process(entry)
    saved = store.async_delay_save.call_args.args[0]()
    fav = book.favourites = Favourites(Mock(), {}, book, discovery_store=store, discoveries=saved)
    rows = fav.discovery(user, msg)["aircraft"]
    assert len(rows) == 1 and rows[0]["visits"] == 1 and "latitude" not in rows[0]
    assert not fav.list(user) and not fav.discovery(SimpleNamespace(id="other"), msg)["aircraft"]
    assert not set_mode("pause")["enabled"] and not fav.enabled()
    planes.append(dict(plane, id="more"))
    await book.process(entry)
    assert len(fav.discovery(user, msg)["aircraft"]) == 1
    assert not set_mode("clear")["aircraft"]
    book.deliver.assert_not_called()


@pytest.mark.asyncio
async def test_rare_discovery_baseline_permission_and_dedup(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites

    book, entry, user, _, _ = environment
    archive = Mock(tracks={})
    fav = book.favourites = Favourites(
        Mock(), {}, book, discovery_store=Mock(), archive_for=lambda code: archive
    )
    msg = {"icao": "FACT", "action": "discovery"}
    fav.discovery(user, dict(msg, discovery_mode="on"))
    devices = phones(book.hass, user.id)
    with pytest.raises(ValueError):
        fav.discovery(user, dict(msg, discovery_mode="rare", phone="b"), devices)
    state = fav.discovery(user, dict(msg, discovery_mode="rare", phone="a"), devices)
    assert state["rare_phone"] == "a"
    planes = []
    entry.runtime_data["radar"] = SimpleNamespace(
        last_update_success=True, data={"traffic": {"aircraft": planes}}
    )

    def add(ident, kind):
        planes.append(dict(id=ident, aircraft_type=kind, observed=datetime.now(UTC).isoformat()))
        archive.tracks[ident] = dict(id=ident, points=[{"type": kind}])

    add("abc111", "R44")
    await book.process(entry)
    book.deliver.assert_not_called()
    add("abc222", "B738")
    add("abc333", "A320")
    add("abc444", "A320")
    await book.process(entry)
    await book.process(entry)
    book.deliver.assert_awaited_once()
    message = book.deliver.await_args.args[2]["message"]
    assert "B738" in message and "A320" not in message
    with pytest.raises(ValueError):
        fav.discovery(user, dict(msg, discovery_mode="rare", phone="a", rare_limit=6), devices)
    state = fav.discovery(user, dict(msg, discovery_mode="rare", phone="a", rare_limit=3), devices)
    assert state["rare_limit"] == 3
    await book.process(entry)
    add("abc555", "A320")
    await book.process(entry)
    assert book.deliver.await_count == 2
    assert "A320" in book.deliver.await_args.args[2]["message"]
    assert not fav.discovery(user, dict(msg, discovery_mode="pause"))["rare_phone"]


async def test_import_only_new_corroborated_airframes(environment):
    from custom_components.ha_airport_traffic_za.favourites import Favourites

    book, _, user, _, _ = environment
    archive = Mock()
    archive.tracks = {
        key: dict(
            key=key,
            id=key,
            registration="ZS-" + key.upper(),
            points=[dict(time=t, type="C172", x=4, y=8) for t in times],
        )
        for key, times in [("abc", [1000, 2000]), ("bad", [1000, 3000]), ("one", [1000])]
    }
    archive.identity_context.return_value = {"abc": {}, "bad": {"type_changed": True}, "one": {}}
    fav = Favourites(Mock(), {}, book, discovery_store=Mock(), archive_for=lambda _: archive)
    msg = {"icao": "FACT", "action": "discovery", "discovery_mode": "import"}
    state = fav.discovery(user, msg)
    assert state["imported"] == 1
    assert not state["enabled"] and not state["rare_phone"]
    (row,) = state["aircraft"]
    assert row["registration"] == "ZS-ABC"
    assert "x" not in row and "y" not in row
    assert fav.discovery(user, msg)["imported"] == 0
    assert list(fav.discoveries) == [user.id]

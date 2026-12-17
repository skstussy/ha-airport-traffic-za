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

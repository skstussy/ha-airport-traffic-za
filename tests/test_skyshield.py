"""The local co-op relay uses ephemeral connection seats, never HA usernames."""

import pytest

from custom_components.ha_airport_traffic_za.skyshield import Rooms


def test_room_membership_and_disconnect():
    rooms = Rooms()
    events = []

    def notify(*message):
        events.append(message)

    one, two, other = object(), object(), object()
    rooms.enter(one, "ABC234", "FACT", True, notify)
    with pytest.raises(ValueError):
        rooms.enter(two, "ABC234", "FAOR", False, notify)
    with pytest.raises(ValueError):
        rooms.enter(one, "ABC234", "FACT", False, notify)
    with pytest.raises(ValueError):
        rooms.enter(two, "ABC234", "FACT", True, notify)
    rooms.enter(two, "ABC234", "FACT", False, notify)
    with pytest.raises(ValueError):
        rooms.relay(other, "input", "{}")
    rooms.relay(one, "setup", "{}")
    rooms.relay(two, "ready", "{}")
    rooms.relay(one, "frame", "abc")
    rooms.relay(two, "input", "xyz")
    assert events == [
        ("seat", "1"),
        ("joined", "1"),
        ("setup", "{}"),
        ("ready", "1:{}"),
        ("frame", "abc"),
        ("input", "1:xyz"),
    ]
    rooms.leave(two)
    assert events[-1] == ("departed", "1")
    rooms.leave(one)
    assert not rooms.rooms and not rooms.seats
    with pytest.raises(ValueError):
        rooms.relay(one, "frame", "{}")
    rooms.enter(one, "ABC234", "FACT", True, lambda *_: None)
    rooms.leave(one, notify)
    assert one in rooms.seats


def test_seat_permissions_size_and_rate_limits():
    now = [0]
    rooms = Rooms(lambda: now[0])
    one, two = object(), object()
    rooms.enter(one, "TEST25", "FACT", True, lambda *_: None)
    rooms.enter(two, "TEST25", "FACT", False, lambda *_: None)
    for conn, kind, payload in (
        (one, "input", "{}"),
        (one, "frame", "x" * 65537),
        (two, "start", "{}"),
        (two, "input", "x" * 1537),
        (two, "frame", "{}"),
        (two, "left", ""),
        (two, "input", [1]),
    ):
        with pytest.raises(ValueError):
            rooms.relay(conn, kind, payload)
    rooms.relay(one, "end", "x" * 8192)
    for _ in range(36):
        rooms.relay(two, "input", "{}")
    with pytest.raises(ValueError):
        rooms.relay(two, "input", "{}")
    now[0] = 1.1
    rooms.relay(two, "input", "{}")


def test_four_pilots_isolation_and_slot_reuse():
    rooms = Rooms()
    inboxes = [[] for _ in range(5)]

    def add(i):
        rooms.enter(i, "FLY234", "FALE", i == 0, lambda *p: inboxes[i].append(p))

    for i in range(4):
        add(i)
    with pytest.raises(ValueError):
        add(4)
    rooms.relay(2, "input", "flight")
    assert inboxes[0][-1] == ("input", "2:flight")
    assert inboxes[1] == [("seat", "1")]
    rooms.leave(2)
    add(4)
    assert inboxes[4] == [("seat", "2")]
    rooms.relay(0, "frame", "shared")
    for i in (1, 3, 4):
        assert inboxes[i][-1] == ("frame", "shared")
    rooms.leave(0)
    assert all(inboxes[i][-1] == ("left", "") for i in (1, 3, 4))
    assert not rooms.seats

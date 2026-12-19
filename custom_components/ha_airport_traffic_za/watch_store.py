"""Store single-flight watches and serialize checks across simultaneous HA feed updates."""

import asyncio
from copy import deepcopy
from datetime import UTC, datetime
from uuid import uuid4

from .feeds import timestamp
from .watch import evaluate, notification, options, selection


def eligible_phones(hass, user_id, slugify):
    """Never accept arbitrary service names or broadcast to a notification group."""
    devices = {}
    for entry in hass.config_entries.async_entries("mobile_app"):
        name = entry.data.get("device_name")
        if name:
            service = slugify(f"mobile_app_{name}")
            devices.setdefault(service, []).append(entry)
    return {
        entry.entry_id: (entry.data["device_name"], service)
        for service, entries in devices.items()
        if len(entries) == 1
        for entry in entries
        if entry.data.get("user_id") == user_id
        and not entry.disabled_by
        and hass.services.has_service("notify", service)
    }


def feeds(entry):
    def data(name):
        c = entry.runtime_data.get(name)
        return c.data if c and c.last_update_success and c.data else {}

    return data("radar"), data("timing")


class Watches:
    """Persist private selections separately from public airport sensors."""

    def __init__(self, hass, store, items, phones, readable, deliver):
        self.phones = phones
        self.readable = readable
        self.deliver = deliver
        self.hass = hass
        self.store = store
        self.items = items
        self.locks = {}
        self.favourites = None

    def save(self):
        self.store.async_delay_save(lambda: deepcopy(self.items), 1)

    def clean(self, now):
        for key, item in list(self.items.items()):
            if timestamp(item["expires"]) <= now:
                del self.items[key]
                self.save()

    def remove_airport(self, icao):
        self.items = {k: w for k, w in self.items.items() if w["icao"] != icao}
        self.save()

    def command(self, user, entry, msg):
        now = datetime.now(UTC)
        self.clean(now)
        icao = entry.data["airport"]
        devices = self.phones(self.hass, user.id)
        owned = {k: v for k, v in self.items.items() if v["user"] == user.id and v["icao"] == icao}
        if msg["action"] == "remove":
            key = msg.get("watch_id")
            if key not in owned:
                raise ValueError("Watch no longer active.")
            del self.items[key]
            del owned[key]
            self.save()
        elif msg["action"] == "add":
            radar, timing = feeds(entry)
            if not self.readable(self.hass, user, icao, "matched_flights"):
                timing = {}
            target = selection(msg.get("key", ""), radar, timing, now)
            events = set(msg.get("events", []))
            phone = msg.get("phone")
            if phone not in devices:
                raise ValueError("Choose a connected Companion App device.")
            if not events or not events <= options(target["direction"]):
                raise ValueError("Choose a valid alert for this flight.")
            if timestamp(target["expires"]) <= now:
                raise ValueError("This flight has expired.")
            if len(owned) >= 20:
                raise ValueError("Remove a watch before adding another.")
            if any(w["key"] == target["key"] and w["phone"] == phone for w in owned.values()):
                raise ValueError("Already watching this flight on that phone.")
            key = uuid4().hex
            self.items[key] = owned[key] = dict(
                target,
                user=user.id,
                icao=icao,
                phone=phone,
                events=sorted(events),
                minutes=msg.get("minutes", 15),
                created=now.isoformat(),
                sent=[],
            )
            self.save()
            self.queue(entry)
        return {
            "phones": [{"id": key, "name": value[0]} for key, value in devices.items()],
            "watches": [
                dict(
                    watch_id=key,
                    phone_name=devices.get(w["phone"], ("Device unavailable",))[0],
                    **{
                        k: w[k]
                        for k in (
                            "key",
                            "flight",
                            "direction",
                            "expires",
                            "events",
                            "minutes",
                            "sent",
                        )
                    },
                )
                for key, w in owned.items()
            ],
        }

    def queue(self, entry):
        if any(w["icao"] == entry.data["airport"] for w in self.items.values()) or (
            self.favourites and self.favourites.enabled()
        ):
            entry.async_create_background_task(
                self.hass, self.process(entry), "Check flight alerts"
            )

    async def process(self, entry):
        """Run after coordinators update, even with no connected dashboards."""
        icao = entry.data["airport"]
        async with self.locks.setdefault(icao, asyncio.Lock()):
            self.clean(datetime.now(UTC))
            for key, watch in list(self.items.items()):
                if watch["icao"] != icao:
                    continue
                user = await self.hass.auth.async_get_user(watch["user"])
                if (
                    not user
                    or not user.is_active
                    or not self.readable(self.hass, user, icao, "airborne")
                ):
                    continue
                radar, timing = feeds(entry)
                if not self.readable(self.hass, user, icao, "matched_flights"):
                    timing = {}
                events, finished = evaluate(watch, radar, timing, datetime.now(UTC))
                if self.items.get(key) is not watch:
                    continue
                if events:
                    phone = self.phones(self.hass, user.id).get(watch["phone"])
                    if not phone:
                        continue
                    if not await self.deliver(self.hass, phone[1], notification(watch, events)):
                        continue
                    watch["sent"].extend(events)
                    self.save()
                if finished:
                    self.items.pop(key, None)
                    self.save()

            if self.favourites:
                await self.favourites.process(entry)

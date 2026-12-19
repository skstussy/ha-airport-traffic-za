"""Personal aircraft favourites. No extra radar requests or public entity attributes."""

import re
from copy import deepcopy
from datetime import UTC, datetime

from .const import AIRPORTS
from .watch_store import feeds


def normal(value):
    return re.sub(r"[^A-Z0-9]", "", (value or "").upper())


def matches(item, plane):
    fields = (
        ("registration",)
        if item["kind"] == "registration"
        else ("callsign", "name", "booking_code", "flight_number")
    )
    return any(normal(plane.get(k)) == normal(item["value"]) for k in fields)


class Favourites:
    """Share favourites across a user's airports, never between users."""

    def __init__(self, store, data, watches):
        self.store, self.users, self.watches = store, data, watches

    def save(self):
        self.store.async_delay_save(lambda: deepcopy(self.users), 1)

    def list(self, user):
        return [
            {k: item[k] for k in ("kind", "value", "phone")}
            for item in self.users.get(user.id, {}).values()
        ]

    def command(self, user, msg, archives, devices):
        entries = self.users.get(user.id, {})
        action = msg["action"]
        if action in ("save_favourite", "remove_favourite"):
            kind = msg.get("kind")
            value = msg.get("value", "").strip().upper()
            if (
                kind not in ("registration", "flight")
                or not re.fullmatch(r"[A-Z0-9][A-Z0-9 -]{1,15}", value)
                or len(normal(value)) < 2
            ):
                raise ValueError("Enter a registration or flight number.")
            key = kind + ":" + normal(value)
            if action == "remove_favourite":
                entries.pop(key, None)
            else:
                phone = msg.get("phone") or None
                if phone and phone not in devices:
                    raise ValueError("Choose your own connected Companion App device.")
                if key not in entries and len(entries) >= 50:
                    raise ValueError("Remove a favourite first. The limit is 50.")
                old = entries.get(key, {})
                entries[key] = {
                    "kind": kind,
                    "value": value,
                    "phone": phone,
                    "seen": old.get("seen", {}) if phone == old.get("phone") else {},
                }
            if entries:
                self.users[user.id] = entries
            else:
                self.users.pop(user.id, None)
            self.save()
        result = self.list(user)
        lookup = {(item["kind"], normal(item["value"])): item for item in result}
        now = datetime.now(UTC)
        for code, archive in archives.items():
            archive.prune(now)
            for track in archive.tracks.values():
                keys = {("registration", normal(track.get("registration")))}
                keys.update(
                    ("flight", normal(track.get(k)))
                    for k in ("name", "booking_code", "flight_number")
                )
                for key in keys & lookup.keys():
                    item = lookup[key]
                    item.setdefault("sightings", []).append(
                        {
                            "icao": code,
                            "name": track["name"],
                            "time": track["points"][-1]["time"],
                            "key": track["key"],
                        }
                    )
        for item in result:
            item["sightings"] = sorted(
                item.get("sightings", []), key=lambda r: r["time"], reverse=True
            )[:10]
        return result

    def enabled(self):
        return any(item["phone"] for entries in self.users.values() for item in entries.values())

    async def process(self, entry):
        """Run under the existing airport lock. Re-arm after 30 minutes without a sighting."""
        code = entry.data["airport"]
        watches = self.watches
        for uid, entries in list(self.users.items()):
            if not any(item["phone"] for item in entries.values()):
                continue
            user = await watches.hass.auth.async_get_user(uid)
            if (
                not user
                or not user.is_active
                or not watches.readable(watches.hass, user, code, "airborne")
            ):
                continue
            radar, _ = feeds(entry)
            planes = radar.get("traffic", {}).get("aircraft", [])
            devices = watches.phones(watches.hass, uid)
            for key, item in list(entries.items()):
                if self.users.get(uid, {}).get(key) is not item or item["phone"] not in devices:
                    continue
                plane = next(
                    (p for p in planes if not p.get("uncertain") and matches(item, p)), None
                )
                if not plane or not plane.get("observed"):
                    continue
                stamp = datetime.fromisoformat(plane["observed"]).timestamp()
                last = item["seen"].get(code, 0)
                if stamp <= last or not -10 <= datetime.now(UTC).timestamp() - stamp <= 180:
                    continue
                if stamp - last >= 1800:
                    message = {
                        "title": f"{item['value']} · {AIRPORTS[code].iata}",
                        "message": f"{plane.get('callsign') or item['value']} spotted on the airport radar.",
                    }
                    if not await watches.deliver(watches.hass, devices[item["phone"]][1], message):
                        continue
                item["seen"][code] = stamp
                self.save()

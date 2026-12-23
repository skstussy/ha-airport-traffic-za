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


MAX_VISITS = 100


def record_visit(item, code, plane, stamp):
    """Merge reliable reports for one aircraft at one airport until 30 minutes of silence."""
    ident = normal(plane.get("id") or plane.get("registration") or plane.get("callsign"))
    if not ident:
        return False
    visits = item.setdefault("visits", [])
    previous = next((v for v in visits if v["icao"] == code and v["id"] == ident), None)
    ms = round(stamp * 1000)
    if previous and ms <= previous["last"]:
        return False
    if previous and ms - previous["last"] < 1800000:
        visits.remove(previous)
        visit = previous
    else:
        visit = {"first": ms, "icao": code, "id": ident, "reports": 0}
    visit["last"] = ms
    visit["reports"] += 1
    for key in ("registration", "callsign", "aircraft_type", "booking_code", "airline"):
        if plane.get(key):
            visit[key] = plane[key]
    visits.append(visit)
    visits.sort(key=lambda v: v["last"], reverse=True)
    del visits[MAX_VISITS:]
    return True


def import_track(item, code, track):
    """Backfill reliable fixes only, without firing alerts or changing alert timers."""
    if not track or not matches(item, track):
        raise ValueError("Track expired or does not match this favourite.")
    ident = normal(track["id"])
    points = [p for p in track["points"] if not p["uncertain"]]
    if not ident or not points:
        raise ValueError("No reliable sightings in this track.")
    visits = deepcopy(item["visits"])
    for p in points:
        stamp = p["time"]
        adjacent = [
            v
            for v in visits
            if v["icao"] == code
            and v["id"] == ident
            and v["first"] - 1800000 < stamp < v["last"] + 1800000
        ]
        if any(v["first"] <= stamp <= v["last"] for v in adjacent):
            continue
        visit = {
            "first": stamp,
            "last": stamp,
            "reports": 1,
            "id": ident,
            "icao": code,
            "callsign": track["name"],
            "registration": track.get("registration"),
            "aircraft_type": p.get("type"),
            "airline": p.get("airline"),
            "booking_code": track.get("booking_code"),
        }
        for old in adjacent:
            visits.remove(old)
            for field in ("registration", "callsign", "aircraft_type", "airline", "booking_code"):
                if old.get(field) and (old["last"] > stamp or not visit[field]):
                    visit[field] = old[field]
            visit["first"] = min(visit["first"], old["first"])
            visit["last"] = max(visit["last"], old["last"])
            visit["reports"] += old["reports"]
        visits.append(visit)
    visits.sort(key=lambda v: v["last"], reverse=True)
    if len(visits) > MAX_VISITS and visits[MAX_VISITS - 1]["last"] > points[-1]["time"]:
        raise ValueError("This track predates the 100 most recent visits.")
    item["visits"] = visits[:MAX_VISITS]


class Favourites:
    """Share favourites across a user's airports, never between users."""

    def __init__(
        self,
        store,
        data,
        watches,
        type_store=None,
        alerts=None,
        discovery_store=None,
        discoveries=None,
        archive_for=None,
    ):
        self.archive_for = archive_for
        self.discovery_store = discovery_store
        self.discoveries = discoveries or {}
        self.type_store = type_store
        self.alerts = alerts or {}
        self.store, self.users, self.watches = store, data, watches

    def save(self):
        self.store.async_delay_save(lambda: deepcopy(self.users), 1)

    def list(self, user, *, include_manual=False):
        return [
            {k: item[k] for k in ("kind", "value", "phone")}
            for item in self.users.get(user.id, {}).values()
            if include_manual or not item.get("manual")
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
            manual = msg.get("manual", False)
            key = ("manual:" if manual else "") + kind + ":" + normal(value)
            if action == "remove_favourite":
                entries.pop(key, None)
            else:
                phone = msg.get("phone") or None
                if manual and (phone or not msg.get("sighting")):
                    raise ValueError("One-off sightings need a retained flight and no alerts.")
                if phone and phone not in devices:
                    raise ValueError("Choose your own connected Companion App device.")
                limit = 100 if manual else 50
                if (
                    key not in entries
                    and sum(i.get("manual", False) == manual for i in entries.values()) >= limit
                ):
                    raise ValueError(
                        "Limit of 100 manual entries reached."
                        if manual
                        else "Remove a favourite first. The limit is 50."
                    )
                old = entries.get(key, {})
                saved_item = {
                    **({"manual": True} if manual else {}),
                    "kind": kind,
                    "value": value,
                    "phone": phone,
                    "note": msg.get("note", old.get("note", "")).strip()[:280],
                    "visits": old.get("visits", []),
                    "seen": old.get("seen", {}) if phone == old.get("phone") else {},
                }
                if sighting := msg.get("sighting"):
                    code = msg["icao"]
                    archive = archives.get(code)
                    if (
                        not archive
                        or msg.get("view", code) != code
                        or not self.watches.readable(self.watches.hass, user, code, "airborne")
                    ):
                        raise ValueError("Select a configured airport with readable history.")
                    import_track(saved_item, code, archive.read(sighting)["track"])
                entries[key] = saved_item
            if entries:
                self.users[user.id] = entries
            else:
                self.users.pop(user.id, None)
            self.save()
        result = self.list(user, include_manual=True)
        # Never include the private log in the routine per-card badge refresh.
        permitted = {
            code
            for code in archives
            if self.watches.readable(self.watches.hass, user, code, "airborne")
        }
        for item, saved in zip(result, entries.values(), strict=True):
            if saved.get("manual"):
                item["manual"] = True
            item["note"] = saved.get("note", "")
            item["visits"] = [v.copy() for v in saved.get("visits", []) if v["icao"] in permitted]
        lookup = {
            (item["kind"], normal(item["value"])): item for item in result if not item.get("manual")
        }
        now = datetime.now(UTC)
        # Link by aircraft, airport and actual observation, never by callsign alone.
        by_aircraft = {}
        for item in result:
            for visit in item["visits"]:
                by_aircraft.setdefault((visit["icao"], visit["id"]), []).append(visit)
        for code, archive in archives.items():
            archive.prune(now)
            evidence = archive.identity_context()
            for track in archive.tracks.values():
                for visit in by_aircraft.get((code, normal(track.get("id"))), []):
                    if (
                        visit.get("registration")
                        and track.get("registration")
                        and normal(visit["registration"]) != normal(track["registration"])
                    ):
                        continue
                    points = track["points"]
                    if points[-1]["time"] < visit["first"] or points[0]["time"] > visit["last"]:
                        continue
                    if any(visit["first"] <= p["time"] <= visit["last"] for p in points):
                        if points[-1]["time"] >= visit.get("track_end", 0):
                            visit.update(
                                track=track["key"],
                                track_end=points[-1]["time"],
                                count=len(points),
                                identity_context=evidence[track["key"]],
                            )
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

    def configure_types(self, user, msg, devices, archive):
        code = msg["icao"]
        phone = msg.get("phone")
        if not archive or msg.get("view", code) != code:
            raise ValueError("Select a configured airport for type alerts.")
        if phone and phone not in devices:
            raise ValueError("Choose your own connected Companion App device.")
        subscriptions = self.alerts.setdefault(user.id, {})
        if phone:
            archive.prune(datetime.now(UTC))
            known = {
                p["type"]
                for t in archive.tracks.values()
                for p in t["points"]
                if p.get("type") and not p.get("uncertain")
            }
            known.update(subscriptions.get(code, {}).get("known", []))
            subscriptions[code] = {
                "phone": phone,
                "known": sorted(known)[:4096],
                "ready": bool(known),
            }
        else:
            subscriptions.pop(code, None)
            if not subscriptions:
                self.alerts.pop(user.id, None)
        self.type_store.async_delay_save(lambda: deepcopy(self.alerts), 1)

    async def process_types(self, entry):
        """Group a poll into one personal alert, only on a configured radar."""
        code = entry.data["airport"]
        radar, _ = feeds(entry)
        planes = radar.get("traffic", {}).get("aircraft", [])
        current = set()
        for p in planes:
            kind = p.get("aircraft_type")
            if (
                not kind
                or p.get("uncertain")
                or not re.fullmatch("[A-Z0-9]{2,4}", kind)
                or kind in ("ZZZZ", "XXXX")
            ):
                continue
            try:
                age = (
                    datetime.now(UTC).timestamp()
                    - datetime.fromisoformat(p.get("observed")).timestamp()
                )
            except (ValueError, TypeError, OverflowError):
                continue
            if -10 <= age <= 180:
                current.add(kind)
        if not current:
            return
        watches = self.watches
        for uid, items in list(self.alerts.items()):
            item = items.get(code)
            if not item or not (fresh := sorted(current.difference(item["known"]))):
                continue
            user = await watches.hass.auth.async_get_user(uid)
            if (
                not user
                or not user.is_active
                or not watches.readable(watches.hass, user, code, "airborne")
            ):
                continue
            device = watches.phones(watches.hass, uid).get(item["phone"])
            if not device or self.alerts.get(uid, {}).get(code) is not item:
                continue
            fresh = fresh[: 4096 - len(item["known"])]
            if not fresh:
                continue
            if item["ready"]:
                message = {
                    "title": f"New aircraft types · {AIRPORTS[code].iata}",
                    "message": "First local sighting since baseline · " + ", ".join(fresh),
                }
                if not await watches.deliver(watches.hass, device[1], message):
                    continue
            item["known"].extend(fresh)
            item["ready"] = True
            self.type_store.async_delay_save(lambda: deepcopy(self.alerts), 1)

    def import_discoveries(self, code, rows):
        """Add only new, corroborated registrations. No positions or notifications."""
        if not self.archive_for or not (archive := self.archive_for(code)):
            raise ValueError("No retained radar history here.")
        archive.prune(datetime.now(UTC))
        context = archive.identity_context()
        known = {normal(r.get("registration")) for r in rows.values()}
        candidates = {}
        for track in archive.tracks.values():
            ident = normal(track["id"])
            reg = normal(track.get("registration"))
            evidence = context.get(track["key"], {})
            if (
                not reg
                or reg in known
                or not ident
                or ident in rows
                or ident in ("000000", "FFFFFF", "UNKNOWN")
                or any(
                    evidence.get(key)
                    for key in ("registration_changed", "operator_conflict", "type_changed")
                )
            ):
                continue
            for p in track["points"]:
                kind = p.get("type") or ""
                if (
                    p.get("uncertain")
                    or kind in ("ZZZZ", "XXXX")
                    or not re.fullmatch("[A-Z0-9]{2,4}", kind)
                    or not 0 <= (p.get("speed") or 0) <= (180 if p.get("ground") else 800)
                ):
                    continue
                key = (ident, reg, kind)
                candidates.setdefault(key, (track["registration"], set()))[1].add(p["time"])
        before = len(rows)
        for (ident, reg, kind), (registration, times) in sorted(
            candidates.items(), key=lambda item: max(item[1][1]), reverse=True
        ):
            if len(rows) >= 1000:
                break
            if len(times) < 2 or reg in known or ident in rows:
                continue
            ordered = sorted(times)
            visits = 1 + sum(b - a >= 1800000 for a, b in zip(ordered, ordered[1:], strict=False))
            rows[ident] = {
                "id": ident,
                "icao": code,
                "first": ordered[0],
                "last": ordered[-1],
                "visits": visits,
                "registration": registration,
                "aircraft_type": kind,
            }
            known.add(reg)
        return len(rows) - before

    def discovery(self, user, msg, devices=None):
        """Private opt-in per configured airport. Only sent to its owner's dialog."""
        code = msg["icao"]
        mode = msg.get("discovery_mode") if msg["action"] == "discovery" else None
        if msg.get("view", code) != code or not self.watches.readable(
            self.watches.hass, user, code, "airborne"
        ):
            if mode:
                raise ValueError("Select a configured airport for discovery.")
            return None
        imported = 0
        ports = self.discoveries.get(user.id, {})
        if mode:
            if mode not in ("on", "pause", "clear", "rare", "import"):
                raise ValueError("Unknown discovery setting.")
            if mode == "rare":
                phone = msg.get("phone")
                state = ports.get(code)
                if not state or not state["enabled"]:
                    raise ValueError("Start collecting before enabling alerts.")
                if phone and phone not in (devices or {}):
                    raise ValueError("Choose your own connected Companion App device.")
                limit = msg.get("rare_limit", 1)
                if type(limit) is not int or not 1 <= limit <= 5:
                    raise ValueError("Choose a rarity limit from 1 to 5.")
                state["rare_limit"] = limit
                state["rare_phone"] = phone or None
                state["baseline"] = True
            elif mode == "import":
                state = ports.get(code, {"enabled": False, "aircraft": {}})
                imported = self.import_discoveries(code, state["aircraft"])
                if imported:
                    ports[code] = state
                    self.discoveries[user.id] = ports
            elif mode == "clear":
                ports.pop(code, None)
                if not ports:
                    self.discoveries.pop(user.id, None)
            else:
                ports.setdefault(code, {"aircraft": {}})["enabled"] = mode == "on"
                if mode == "pause":
                    ports[code].pop("rare_phone", None)
                self.discoveries[user.id] = ports
            self.discovery_store.async_delay_save(lambda: deepcopy(self.discoveries), 1)
        state = ports.get(code, {})
        # Decorate response copies only, matching the last retained sighting.
        aircraft = {k: v.copy() for k, v in state.get("aircraft", {}).items()}
        if aircraft and self.archive_for and (archive := self.archive_for(code)):
            archive.prune(datetime.now(UTC))
            evidence = archive.identity_context()
            for track in archive.tracks.values():
                row = aircraft.get(normal(track["id"]))
                if row and any(abs(p.get("time", -10) - row["last"]) <= 1 for p in track["points"]):
                    row["identity_context"] = evidence[track["key"]]
        return {
            **({"imported": imported} if mode == "import" else {}),
            "enabled": state.get("enabled", False),
            "rare_phone": state.get("rare_phone"),
            "rare_limit": state.get("rare_limit", 1),
            "aircraft": sorted(aircraft.values(), key=lambda v: v["last"], reverse=True),
        }

    async def discover(self, entry):
        """Keep only the last 1,000 distinct airframes. Never store positions."""
        code = entry.data["airport"]
        watchers = self.watches
        radar, _ = feeds(entry)
        now = datetime.now(UTC).timestamp()
        fresh = []
        for plane in radar.get("traffic", {}).get("aircraft", []):
            ident = normal(plane.get("id"))
            registration = normal(plane.get("registration"))
            if (
                plane.get("uncertain")
                or not ident
                or ident in ("000000", "FFFFFF", "UNKNOWN")
                or (not registration and not re.fullmatch("[0-9A-F]{6}", ident))
            ):
                continue
            try:
                stamp = datetime.fromisoformat(plane.get("observed")).timestamp()
            except (ValueError, TypeError, OverflowError):
                continue
            if -10 <= now - stamp <= 180:
                fresh.append((ident, plane, round(stamp * 1000)))
        if not fresh:
            return
        dirty = False
        rare = None
        for uid, ports in list(self.discoveries.items()):
            state = ports.get(code)
            if not state or not state.get("enabled"):
                continue
            user = await watchers.hass.auth.async_get_user(uid)
            if (
                not user
                or not user.is_active
                or not watchers.readable(watchers.hass, user, code, "airborne")
                or self.discoveries.get(uid, {}).get(code) is not state
                or not state["enabled"]
            ):
                continue
            rows = state["aircraft"]
            device = None
            notify = []
            if state.get("rare_phone") and self.archive_for:
                device = watchers.phones(watchers.hass, uid).get(state["rare_phone"])
                if device and rare is None:
                    rare = {}
                    if archive := self.archive_for(code):
                        # Count distinct local airframes once for all watchers.
                        archive.prune(datetime.now(UTC))
                        types = {}
                        for track in archive.tracks.values():
                            for point in reversed(track["points"]):
                                if point.get("type") and not point.get("uncertain"):
                                    types.setdefault(point["type"], set()).add(normal(track["id"]))
                                    break
                        rare = {
                            (kind, ident): len(ids)
                            for kind, ids in types.items()
                            if len(ids) <= 5
                            for ident in ids
                        }
            for ident, p, ms in fresh:
                row = rows.get(ident)
                if row and row["last"] >= ms:
                    continue
                if not row or (
                    p.get("registration")
                    and row.get("registration")
                    and normal(p["registration"]) != normal(row["registration"])
                ):
                    kind = p.get("aircraft_type") or ""
                    if (
                        device
                        and not state.get("baseline")
                        and rare.get((kind, ident), 6) <= state.get("rare_limit", 1)
                        and kind not in ("ZZZZ", "XXXX")
                        and re.fullmatch("[A-Z0-9]{2,4}", kind)
                    ):
                        notify.append(f"{kind} · {p.get('registration') or ident}")
                    row = rows[ident] = {
                        "id": ident,
                        "icao": code,
                        "first": ms,
                        "last": ms,
                        "visits": 1,
                    }
                elif ms - row["last"] >= 1800000:
                    row["visits"] += 1
                row["last"] = ms
                for k in ("registration", "aircraft_type", "airline", "callsign"):
                    if p.get(k):
                        row[k] = p[k][:64]
                dirty = True
            if state.pop("baseline", False):
                dirty = True
            if len(rows) > 1000:
                for key in sorted(rows, key=lambda k: rows[k]["last"])[:-1000]:
                    del rows[key]
            if notify:
                await watchers.deliver(
                    watchers.hass,
                    device[1],
                    {
                        "title": f"Locally rare aircraft · {AIRPORTS[code].iata}",
                        "message": ", ".join(notify[:6])
                        + (f" +{len(notify) - 6}" if len(notify) > 6 else ""),
                    },
                )
        if dirty:
            self.discovery_store.async_delay_save(lambda: deepcopy(self.discoveries), 10)

    def enabled(self):
        return (
            any(p.get("enabled") for ports in self.discoveries.values() for p in ports.values())
            or bool(self.alerts)
            or any(
                not item.get("manual")
                for entries in self.users.values()
                for item in entries.values()
            )
        )

    async def process(self, entry):
        """Run under the existing airport lock. Re-arm after 30 minutes without a sighting."""
        code = entry.data["airport"]
        watches = self.watches
        if self.discoveries:
            await self.discover(entry)
        if self.alerts:
            await self.process_types(entry)
        for uid, entries in list(self.users.items()):
            if not entries:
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
            devices = (
                watches.phones(watches.hass, uid)
                if any(i["phone"] for i in entries.values())
                else {}
            )
            for key, item in list(entries.items()):
                if item.get("manual") or self.users.get(uid, {}).get(key) is not item:
                    continue
                latest = None
                for plane in planes:
                    if (
                        plane.get("uncertain")
                        or not matches(item, plane)
                        or not plane.get("observed")
                    ):
                        continue
                    try:
                        stamp = datetime.fromisoformat(plane["observed"]).timestamp()
                    except (TypeError, ValueError, OverflowError):
                        continue
                    if not -10 <= datetime.now(UTC).timestamp() - stamp <= 180:
                        continue
                    if record_visit(item, code, plane, stamp):
                        self.save()
                    if latest is None or stamp > latest[0]:
                        latest = (stamp, plane)
                if latest is None or item["phone"] not in devices:
                    continue
                stamp, plane = latest
                last = item["seen"].get(code, 0)
                if stamp <= last:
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

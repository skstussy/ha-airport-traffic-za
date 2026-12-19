"""On-demand public airport views. Never create entries or change configured sensors."""

import asyncio
import math
from datetime import UTC, datetime

from .const import AIRPORTS, ATTRIBUTIONS, FREE_RADAR_SECONDS, VERSION
from .feeds import FeedError, RateLimited, radar, weather
from .history import FlightHistory
from .movements import MovementTracker
from .quota import DAILY_LIMIT, DAY


class AirportViews:
    """One short-lived report per airport, shared across viewers in this HA instance."""

    def __init__(self, quota):
        self.quota = quota
        self.locks = {code: asyncio.Lock() for code in AIRPORTS}
        self.trackers = {}
        self.history = {}
        self.reports = {}
        self.conditions = {}
        self.next_request = 0

    async def read(self, session, code, free_entries):
        async with self.locks[code]:
            now = datetime.now(UTC)
            stamp = now.timestamp()
            expires, report = self.reports.get(code, (0, None))
            quota = self.quota
            if stamp >= expires:
                if stamp < quota.resume:
                    return {"status": "limited", "retry": math.ceil(quota.resume - stamp)}
                # Protect scheduled polling through midnight UTC, even when several
                # viewers browse different airports. Each coordinator may be due now.
                day = int(stamp // DAY)
                remaining = (day + 1) * DAY - stamp
                reserve = (
                    math.ceil(remaining / FREE_RADAR_SECONDS) + free_entries if free_entries else 0
                )
                used = quota.calls if quota.day == day else 0
                if used + reserve >= DAILY_LIMIT:
                    return {"status": "reserved", "retry": math.ceil(remaining)}
                if stamp < self.next_request:
                    return {"status": "wait", "retry": math.ceil(self.next_request - stamp)}
                self.next_request = stamp + 5
                # Reserve synchronously before yielding to any other airport.
                quota.reserve(now)
                self.reports[code] = (stamp + FREE_RADAR_SECONDS, {"status": "failed"})
                report = await self._fetch(session, code, stamp)
                expires = stamp + max(FREE_RADAR_SECONDS, report.pop("backoff", 0))
                self.reports[code] = (expires, report)
            retry = max(1, math.ceil(expires - datetime.now(UTC).timestamp()))
            return {
                **report,
                "retry": retry,
                "radar_requests": quota.calls if quota.day == int(stamp // DAY) else 0,
                "radar_quota_day": int(stamp // DAY),
                "free_airports": free_entries,
            }

    async def _fetch(self, session, code, stamp):
        apt = AIRPORTS[code]
        if code not in self.trackers:
            self.trackers[code] = MovementTracker(code)
        try:
            data = await radar(
                session,
                code,
                (apt.lat, apt.lon),
                40,
                5,
                None,
                self.trackers[code],
                FREE_RADAR_SECONDS,
            )
        except RateLimited as error:
            self.quota.pause(error.until)
            return {"status": "limited", "backoff": error.until.timestamp() - stamp}
        except FeedError as error:
            return {"status": "failed", "backoff": error.retry or 0}

        if code not in self.history:
            self.history[code] = FlightHistory()
        self.history[code].record(
            data["traffic"]["aircraft"],
            FREE_RADAR_SECONDS,
            missing=data["traffic"].get("last_seen", []),
        )
        expires, conditions = self.conditions.get(code, (0, None))
        if stamp >= expires:
            delay = 600
            try:
                conditions = (await weather(session, code))["conditions"]
            except FeedError as error:
                conditions = None
                delay = max(delay, error.retry or 0)
            self.conditions[code] = (stamp + delay, conditions)
        return {
            "status": "ok",
            "airborne": data["airborne"],
            "traffic": {
                **data["traffic"],
                "airport_icao": code,
                "integration_version": VERSION,
                "attribution": ATTRIBUTIONS["adsb"],
                "radar_interval_seconds": FREE_RADAR_SECONDS,
                "radar_daily_limit": DAILY_LIMIT,
                "ground_count": data["on_ground"],
                "overhead_count": data["overhead"],
                "uncertain_count": data["uncertain"],
            },
            "movements": data["movements"],
            "weather": conditions,
        }

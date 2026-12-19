"""Local request count for the shared, keyless adsb.lol allowance."""

from datetime import UTC, datetime

from .feeds import RateLimited

DAILY_LIMIT = 500
DAY = 86400


class RadarQuota:
    """Count attempted requests, including reloads, across all free airports."""

    def __init__(self, store, saved, on_reserve=None):
        self.on_reserve = on_reserve
        self.store = store
        self.day = saved.get("day", 0)
        self.calls = saved.get("calls", 0)
        self.resume = saved.get("resume", 0)

    def snapshot(self):
        """Only persist the bucket number, local count and retry deadline."""
        return {"day": self.day, "calls": self.calls, "resume": self.resume}

    def reserve(self, now: datetime):
        """Reserve before making a request. A local pause consumes no allowance."""
        stamp = now.timestamp()
        day = int(stamp // DAY)
        if self.day != day:
            self.day, self.calls = day, 0
        if self.calls >= DAILY_LIMIT:
            self.resume = max(self.resume, (day + 1) * DAY)
        if stamp < self.resume:
            raise RateLimited(datetime.fromtimestamp(self.resume, UTC))
        self.calls += 1
        self.store.async_delay_save(self.snapshot, 5)
        if self.on_reserve:
            self.on_reserve()

    def pause(self, until: datetime):
        """Keep the longest provider deadline, even across reloads."""
        if until.timestamp() > self.resume:
            self.resume = until.timestamp()
            self.store.async_delay_save(self.snapshot, 5)

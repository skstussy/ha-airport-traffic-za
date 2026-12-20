"""Provider pauses, budget accounting and rollover, without sending requests."""

from datetime import UTC, datetime, timedelta
from unittest.mock import Mock

import pytest

from custom_components.ha_airport_traffic_za.feeds import RateLimited
from custom_components.ha_airport_traffic_za.quota import RadarQuota

NOW = datetime.now(UTC)


def test_local_budget():
    quota = RadarQuota(Mock(), {})
    for _ in range(500):
        quota.reserve(NOW)
    restored = RadarQuota(Mock(), quota.snapshot())
    with pytest.raises(RateLimited):
        restored.reserve(NOW)
    assert restored.calls == 500
    restored.reserve(NOW + timedelta(days=1))
    assert restored.calls == 1


def test_quota_pause_across_reloads():
    quota = RadarQuota(Mock(), {})
    quota.reserve(NOW)
    until = NOW + timedelta(hours=2)
    quota.pause(until)
    quota.pause(NOW + timedelta(minutes=10))
    restored = RadarQuota(Mock(), quota.snapshot())
    with pytest.raises(RateLimited) as err:
        restored.reserve(NOW)
    assert restored.calls == 1
    assert err.value.until == until
    restored.reserve(until)
    assert restored.calls == (2 if NOW.day == until.day else 1)


def test_early_scan_reserves_normal_service():
    now = NOW.replace(hour=0, minute=0, second=0, microsecond=0)
    quota = RadarQuota(Mock(), {"day": int(now.timestamp() // 86400), "calls": 76})
    assert not quota.allow_follow(now, 95)
    quota.calls = 5
    assert not quota.allow_follow(now, 89)
    assert not quota.allow_follow(now, 180)
    assert quota.allow_follow(now, 90)
    assert not quota.allow_follow(now + timedelta(seconds=20), 110)
    quota.pause(now + timedelta(seconds=300))
    assert not quota.allow_follow(now + timedelta(seconds=180), 100)
    assert quota.calls == 5

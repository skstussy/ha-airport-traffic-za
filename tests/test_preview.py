"""Only the viewed airport can spend spare free requests."""

import asyncio
import json
from datetime import UTC, datetime, timedelta
from unittest.mock import Mock, patch

import pytest

from custom_components.ha_airport_traffic_za import preview
from custom_components.ha_airport_traffic_za.const import AIRPORTS
from custom_components.ha_airport_traffic_za.feeds import FeedError, RateLimited
from custom_components.ha_airport_traffic_za.quota import RadarQuota

PACKAGE = "custom_components.ha_airport_traffic_za"
NOW = datetime(2026, 12, 19, tzinfo=UTC)


@pytest.fixture
def views():
    with patch.object(preview, "datetime") as clock:
        clock.now.return_value = NOW
        yield preview.AirportViews(RadarQuota(Mock(), {}))


async def test_shared_views(views):
    with (
        patch(f"{PACKAGE}.feeds.fetch", return_value={"ac": []}) as request,
        patch.object(preview, "weather", side_effect=FeedError("No METAR")) as metar,
    ):
        first, second = await asyncio.gather(*(views.read(None, "FAOR", 1) for _ in range(2)))
        assert first == second
        json.dumps(first)
        assert first["traffic"]["iata"] == "JNB"
        assert first["traffic"]["centre"] == (-26.14008, 28.2468)
        assert first["retry"] == 210
        assert first["weather"] is None
        assert first["radar_requests"] == 1
        request.assert_called_once()
        assert request.call_args.args[1].startswith("https://api.adsb.lol/")
        assert (await views.read(None, "FALE", 1))["status"] == "wait"
        preview.datetime.now.return_value = NOW + timedelta(seconds=211)
        assert (await views.read(None, "FAOR", 1))["radar_requests"] == 2
        metar.assert_called_once()
        assert request.call_count == 2
        for index, (code, airport) in enumerate(AIRPORTS.items()):
            preview.datetime.now.return_value = NOW + timedelta(seconds=500 + index * 6)
            report = await views.read(None, code, 1)
            assert report["traffic"]["iata"] == airport.iata
            assert report["traffic"]["airport_icao"] == code


async def test_scheduled_reserve_and_rollover(views):
    for _ in range(87):
        views.quota.reserve(NOW)
    with patch(f"{PACKAGE}.feeds.fetch", return_value={"ac": []}) as request:
        assert (await views.read(None, "FAOR", 1))["status"] == "reserved"
        request.assert_not_called()
        views.quota.reserve(NOW)
        assert views.quota.calls == 88
        preview.datetime.now.return_value = NOW + timedelta(days=1)
        assert (await views.read(None, "FAOR", 1))["radar_requests"] == 1


async def test_preview_outage(views):
    with patch.object(preview, "radar", side_effect=FeedError("offline")) as feed:
        assert (await views.read(None, "FAOR", 1))["status"] == "failed"
        assert (await views.read(None, "FAOR", 1))["status"] == "failed"
        feed.assert_called_once()
        preview.datetime.now.return_value = NOW + timedelta(seconds=211)
        feed.side_effect = RateLimited(NOW + timedelta(hours=2))
        assert (await views.read(None, "FAOR", 1))["status"] == "limited"
        assert (await views.read(None, "FACT", 1))["status"] == "limited"
        with pytest.raises(RateLimited):
            views.quota.reserve(NOW + timedelta(seconds=300))
        assert views.quota.calls == 2

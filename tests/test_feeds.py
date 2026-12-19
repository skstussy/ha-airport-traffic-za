"""Offline tests for radar, airport reports and the FlightAware board."""

import json
from datetime import UTC, datetime, timedelta
from email.utils import format_datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from custom_components.ha_airport_traffic_za import feeds
from custom_components.ha_airport_traffic_za.const import AIRPORTS, free_interval, links
from custom_components.ha_airport_traffic_za.diagnostics import async_get_config_entry_diagnostics

CPT = (-33.97403, 18.60433)
NOW = datetime.now(UTC)


def client(result, status=200):
    session = MagicMock()
    session.get.return_value.__aenter__.return_value = SimpleNamespace(
        status=status, headers={}, json=AsyncMock(return_value=result)
    )
    return session


def test_metadata():
    folder = Path(feeds.__file__).parent
    assert json.loads((folder / "strings.json").read_text(encoding="utf-8")) == json.loads(
        (folder / "translations/en.json").read_text(encoding="utf-8")
    )
    assert len(AIRPORTS) == len({a.iata for a in AIRPORTS.values()}) == 22
    assert all(
        -35 < a.lat < -22 and 16 < a.lon < 33 and k.startswith("FA") for k, a in AIRPORTS.items()
    )
    assert links("FACT")["flightradar24"].endswith("723/cape-town-international-airport")


async def test_adsb():
    p = dict(lat=-33.97, lon=18.61, hex="abc", flight="  SAA123 ", alt_baro=3100, gs=120, t="A320")
    rows = [
        p,
        p,
        {**p, "hex": "g", "alt_baro": "ground"},
        {**p, "hex": "far", "lat": -33.66, "lon": 18.96},
        {**p, "hex": "missing", "lat": None},
        {**p, "hex": "stale", "seen_pos": 121},
        None,
        {**p, "hex": "unknown", "alt_baro": None},
    ]
    session = client({"ac": rows})
    data = await feeds.radar(session, "FACT", CPT, 40, 5, None)
    assert session.get.call_args.args[0].endswith("/22")
    assert "Authorization" not in session.get.call_args.kwargs["headers"]
    assert data["airborne"] == data["overhead"] == data["on_ground"] == 1
    assert data["nearest"]["callsign"] == "SAA123"
    assert len(data["traffic"]["aircraft"]) == 3


async def test_fr24():
    # A full browser suite can take longer than the radar's 120-second age limit.
    now = datetime.now(UTC)
    plane = {
        "fr24_id": "abc",
        "callsign": "LNK97",
        "lat": -34.12,
        "lon": 18.62,
        "alt": 6000,
        "gspeed": 230,
        "type": "E190",
        "timestamp": now.isoformat(),
    }
    session = client(
        {
            "data": [
                plane,
                {**plane, "fr24_id": "2", "alt": 0},
                {**plane, "fr24_id": "3", "timestamp": (now - timedelta(minutes=3)).isoformat()},
            ]
        }
    )
    result = await feeds.radar(session, "FACT", CPT, 40, 5, "token")
    args = session.get.call_args.kwargs
    assert args["headers"]["Authorization"] == "Bearer token"
    assert args["headers"]["Accept-Version"] == "v1"
    north, south, west, east = map(float, args["params"]["bounds"].split(","))
    assert north > CPT[0] > south and west < CPT[1] < east
    assert result["nearest"]["aircraft_type"] == "E190"
    assert result["on_ground"] == result["airborne"] == 1
    assert result["overhead"] == 0


async def test_metar():
    r = {
        "icaoId": "FACT",
        "obsTime": NOW.timestamp(),
        "rawOb": "METAR FACT",
        "wdir": "VRB",
        "temp": 0,
        "wspd": 12,
    }
    w = await feeds.weather(client([r]), "FACT")
    assert (
        w["wind_direction"] is None and w["conditions"]["wind"] == "VRB" and w["temperature"] == 0
    )
    for rows in ([], [{**r, "obsTime": 0}], None):
        with pytest.raises(feeds.FeedError):
            await feeds.weather(client(rows), "FACT")


def test_local_weather_groups():
    data = feeds.metar_details(
        {
            "rawOb": "METAR FACT 191200Z 18013G25KT 130V210 1500 +TSRAGR BKN010CB 17/15 Q1010 TEMPO FG",
            "visib": 0.93,
            "altim": 1010,
            "dewp": 15,
            "wgst": 25,
            "clouds": [{"cover": "BKN", "base": 1000, "type": "CB"}, None],
        }
    )
    assert data["visibility_km"] == 1.5 and not data["visibility_minimum"]
    assert set(data["phenomena"]) == {"storm", "rain", "hail"}
    assert data["clouds"] == [{"cover": "BKN", "base_ft": 1000, "type": "CB"}]
    assert (data["gust_kt"], data["pressure_hpa"], data["dewpoint_c"]) == (25, 1010, 15)
    assert data["wind_sector"] == [130, 210]
    for variation, expected in [("320V040", [320, 40]), ("210V420", []), ("TEMPO 320V040", [])]:
        report = {"rawOb": f"METAR FACT 191200Z 35010KT {variation} CAVOK"}
        assert feeds.metar_details(report)["wind_sector"] == expected
    for text in ("CAVOK", "9999"):
        clear = feeds.metar_details(
            {"rawOb": f"METAR FAOR 191200Z 00000KT {text} BECMG TSRA", "visib": "6+"}
        )
        assert clear["visibility_km"] == 10 and clear["visibility_minimum"]
        assert not clear["phenomena"]
    nearby = feeds.metar_details(
        {"rawOb": "METAR FAOR", "wxString": "VCTS -SHGS BR", "clouds": None}
    )
    assert set(nearby["phenomena"]) == {"vicinity", "pellets", "mist"}
    assert nearby["visibility_km"] is None


async def test_board():
    a = {
        "scheduled_in": "2026-12-01T10:15:00Z",
        "estimated_in": "2026-12-01T10:32:00Z",
        "actual_off": "2026-12-01T08:00:00Z",
        "ident": "SAA327",
        "origin": {"code_iata": "JNB"},
    }
    d = {"scheduled_off": "2026-12-01T08:00:00Z", "estimated_off": "2026-12-01T07:56:00Z"}
    session = client(
        {
            "scheduled_arrivals": [
                a,
                {**a, "cancelled": True, "estimated_in": "2026-12-01T09:02:00Z"},
            ],
            "scheduled_departures": [d],
        }
    )
    result = await feeds.operations(session, "FACT", "secret")
    assert session.get.call_args.kwargs["params"] == {"max_pages": 1}
    assert session.get.call_args.kwargs["headers"]["x-apikey"] == "secret"
    assert result["inbound"] == result["delayed"] == 1
    assert result["next_arrival"].minute == 32
    assert result["average_delay"] == 8.5
    assert result["board"]["arrivals"][1]["airport"] == "JNB"
    assert (
        feeds.flight({"scheduled_in": a["scheduled_in"], "estimated_on": a["estimated_in"]}, True)[
            "delay_min"
        ]
        is None
    )


async def test_empty():
    data = await feeds.radar(client({"ac": []}), "FACT", CPT, 40, 5, None)
    assert data["nearest"] is None and data["airborne"] == 0
    board = feeds.parse_board({"scheduled_arrivals": [], "scheduled_departures": []})
    assert board["average_delay"] is board["next_departure"] is None
    with pytest.raises(feeds.FeedError):
        await feeds.radar(client({}), "FACT", CPT, 40, 5, None)


@pytest.mark.parametrize("status", [301, 401, 403, 429, 503])
async def test_safe_failures(status):
    session = client({"message": "secret"}, status)
    with pytest.raises(feeds.FeedError) as exc:
        await feeds.operations(session, "FACT", "secret")
    assert "secret" not in str(exc.value)
    assert session.get.call_args.kwargs["allow_redirects"] is False
    if status == 429:
        assert exc.value.retry >= 900


def test_free_budget():
    assert free_interval({}) == 210
    assert free_interval({"radar_interval": 60}) == 210
    assert free_interval({"radar_interval": 300}) == 300
    assert free_interval({"free_radar_interval": 330, "radar_interval": 60}) == 330
    for count in range(1, len(AIRPORTS) + 1):
        assert free_interval({}, count) == 210 * count
        assert count * (86400 // free_interval({}, count) + 1) < 450


async def test_quota_retry_deadline():
    assert feeds.retry_seconds("bad") == 900
    assert feeds.retry_seconds("45") == 900
    assert feeds.retry_seconds(" 7815 ") == 7815
    session = client({}, 429)
    until = datetime.now(UTC) + timedelta(hours=4)
    session.get.return_value.__aenter__.return_value.headers["Retry-After"] = format_datetime(
        until, usegmt=True
    )
    with pytest.raises(feeds.RateLimited) as error:
        await feeds.radar(session, "FACT", CPT, 40, 5, None)
    assert abs((error.value.until - until).total_seconds()) <= 1
    assert 14398 <= error.value.retry <= 14400


async def test_diagnostics():
    entry = SimpleNamespace(
        data={"airport": "FACT"},
        options={"fr24_token": "secret", "aeroapi_key": "private"},
        runtime_data={},
    )
    diagnostics = await async_get_config_entry_diagnostics(None, entry)
    assert diagnostics == {"airport": "FACT", "radar_source": "Flightradar24", "feeds": {}}

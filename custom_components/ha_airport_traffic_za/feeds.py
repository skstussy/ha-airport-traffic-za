"""Provider clients and normalisation, independent of Home Assistant."""

import math
import re
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from typing import TYPE_CHECKING, Any

from aiohttp import ClientError, ClientSession, ClientTimeout

from .const import AIRPORTS, USER_AGENT, links

if TYPE_CHECKING:
    from .movements import MovementTracker

type Record = dict[str, Any]


class FeedError(Exception):
    """A safe-to-display failure without request details or credentials."""

    def __init__(self, message: str, retry: int | None = None):
        super().__init__(message)
        self.retry = retry


def retry_seconds(header: str, minimum: int = 900) -> int:
    """Accept either HTTP form of Retry-After and tolerate malformed responses."""
    value = header.strip()
    try:
        if value.isdecimal():
            delay = int(value)
        else:
            date = parsedate_to_datetime(value)
            delay = math.ceil((date - datetime.now(UTC)).total_seconds())
        # Keep unrepresentable dates out of the event loop.
        return max(minimum, min(delay, 365 * 86400))
    except (TypeError, ValueError, OverflowError):
        return minimum


class RateLimited(FeedError):
    """A provider pause with a safe deadline to share with the dashboard."""

    def __init__(self, until: datetime):
        self.until = until
        super().__init__(
            "Provider quota or rate limit reached",
            max(1, math.ceil((until - datetime.now(UTC)).total_seconds())),
        )


async def fetch(session: ClientSession, url: str, headers: dict | None = None, **params):
    """Never forward secrets through redirects or expose response text in logs."""
    try:
        async with session.get(
            url,
            params=params,
            headers={
                "Accept": "application/json",
                "User-Agent": USER_AGENT,
                **(headers or {}),
            },
            timeout=ClientTimeout(total=15),
            allow_redirects=False,
        ) as response:
            if response.status in (401, 403):
                raise FeedError("Access denied. Check the key and API plan under Configure.", 3600)
            if response.status in (402, 429):
                delay = retry_seconds(response.headers.get("Retry-After", ""))
                raise RateLimited(datetime.now(UTC) + timedelta(seconds=delay))
            if response.status == 204:
                return None
            if response.status != 200:
                raise FeedError(f"Provider returned HTTP {response.status}")
            return await response.json(content_type=None)
    except (ClientError, TimeoutError, ValueError):
        raise FeedError("Could not read provider response") from None


def number(value) -> float | None:
    try:
        n = float(value)
        return n if math.isfinite(n) else None
    except (TypeError, ValueError):
        return None


def label(*values) -> str | None:
    return next((v.strip()[:64] for v in values if isinstance(v, str) and v.strip()), None)


def timestamp(value) -> datetime | None:
    if isinstance(value, str):
        try:
            result = datetime.fromisoformat(value)
            if result.tzinfo:
                return result.astimezone(UTC)
        except ValueError:
            pass
    return None


def offset(lat, lon, centre):
    """Local east/north displacement in km for the radar plot."""
    return (
        111.195 * (lon - centre[1]) * math.cos(math.radians((lat + centre[0]) / 2)),
        111.195 * (lat - centre[0]),
    )


def is_airborne(plane: Record) -> bool:
    """Use one definition for sensors, events and personal watches."""
    return (
        not plane["ground"] and not plane.get("uncertain") and plane.get("altitude_ft") is not None
    )


def aircraft(rows: list, centre, radius: int, fr24: bool, now: datetime) -> list[Record]:
    """Filter a bounding box to a circle and discard stale/invalid positions."""
    found = {}
    for r in rows:
        if not isinstance(r, dict):
            continue
        lat, lon = number(r.get("lat")), number(r.get("lon"))
        ident = label(r.get("hex"), r.get("fr24_id"), r.get("reg"))
        if lat is None or lon is None or abs(lat) > 90 or abs(lon) > 180 or not ident:
            continue
        x, y = offset(lat, lon, centre)
        distance = math.hypot(x, y)
        reported = timestamp(r.get("timestamp"))
        age = (
            (now - reported).total_seconds()
            if reported
            else number(r.get("seen_pos", r.get("seen")))
        )
        if distance > radius or (age is not None and not -10 <= age <= 120):
            continue
        alt = r.get("alt" if fr24 else "alt_baro")
        # FR24 reports altitude zero on the ground. ADS-B uses the literal 'ground'.
        ground = number(alt) == 0 if fr24 else alt == "ground"
        reg = label(r.get("reg"), r.get("r"))
        found[ident] = {
            "id": ident,
            "observed": (now - timedelta(seconds=max(0, age or 0))).isoformat(),
            "callsign": label(r.get("callsign"), r.get("flight"), reg, ident),
            "flight_number": label(r.get("flight")) if fr24 else None,
            "registration": reg,
            "aircraft_type": label(r.get("type" if fr24 else "t")),
            "latitude": lat,
            "longitude": lon,
            "distance_km": round(distance, 2),
            "east_km": round(x, 3),
            "north_km": round(y, 3),
            "altitude_ft": 0 if ground else number(alt),
            "ground": ground,
            "speed_kt": number(r.get("gspeed" if fr24 else "gs")),
            "track": number(r.get("track")),
            "vertical_fpm": number(r.get("vspeed" if fr24 else "baro_rate")),
            "origin": label(r.get("orig_iata")),
            "destination": label(r.get("dest_iata")),
            "eta": label(r.get("eta")),
        }
    return sorted(found.values(), key=lambda p: p["distance_km"])


async def radar(
    session,
    icao,
    centre,
    radius,
    overhead,
    token,
    tracker: "MovementTracker | None" = None,
    interval=60,
):
    lat, lon = centre
    apt = AIRPORTS[icao]
    coverage = radius
    if token:
        dy = radius / 111
        dx = dy / math.cos(math.radians(abs(lat) + dy))
        result = await fetch(
            session,
            "https://fr24api.flightradar24.com/api/live/flight-positions/full",
            {"Authorization": f"Bearer {token}", "Accept-Version": "v1"},
            bounds=f"{lat + dy:.5f},{lat - dy:.5f},{lon - dx:.5f},{lon + dx:.5f}",
            limit=100,
        )
    else:
        # One free request covers the map and a separate, airport-centred 40 km circle.
        # Never expand a metered request.
        if tracker:
            coverage = max(radius, math.hypot(*offset(apt.lat, apt.lon, centre)) + 40)
        result = await fetch(
            session,
            f"https://api.adsb.lol/v2/point/{lat}/{lon}/{math.ceil(coverage / 1.852)}",
        )
    rows = result.get("data" if token else "ac") if isinstance(result, dict) else None
    if not isinstance(rows, list):
        raise FeedError("Unexpected radar response")
    now = datetime.now(UTC)
    snapshot = now
    if not token and (stamp := number(result.get("now"))) is not None:
        seconds = stamp / 1000 if stamp > 1e11 else stamp
        if not -30 <= now.timestamp() - seconds <= 120:
            raise FeedError("Radar snapshot is out of date")
        snapshot = datetime.fromtimestamp(min(seconds, now.timestamp()), UTC)
    all_planes = aircraft(rows, centre, coverage, bool(token), snapshot)
    movements = tracker.update(all_planes, now, interval) if tracker else {}
    planes = [p for p in all_planes if p["distance_km"] <= radius]
    flying = [p for p in planes if is_airborne(p)]
    return {
        **movements,
        "airborne": len(flying),
        "uncertain": sum(bool(p.get("uncertain")) for p in planes),
        "on_ground": sum(p["ground"] for p in planes),
        "overhead": sum(p["distance_km"] <= overhead for p in flying),
        "nearest": flying[0] if flying else None,
        "traffic": {
            "aircraft": planes[:100],
            "last_seen": tracker.last_seen(all_planes, now, radius) if tracker else [],
            "truncated": len(planes) > 100 or bool(token and len(rows) >= 100),
            "airport": apt.name,
            "iata": apt.iata,
            "centre": centre,
            "airport_position": [apt.lat, apt.lon],
            "airport_elevation_ft": getattr(tracker, "elevation", None),
            "radius_km": radius,
            "overhead_km": overhead,
            "updated": now.isoformat(),
            **links(icao),
        },
    }


def metar_details(report):
    """Keep station observations separate from trend forecasts and remarks."""
    body = re.split(r"\s(?:RMK|BECMG|TEMPO|NOSIG|PROB\d\d|FM\d+)\b", report["rawOb"])[0]
    groups = body.rstrip("=").split()
    codes = (label(report.get("wxString")) or "").split() or groups
    weather_codes = [
        code
        for code in codes
        if re.fullmatch(
            r"[-+]?(?:VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|SQ|FC|SS|DS)+|VC(?:SH|TS)|TS",
            code,
        )
    ]
    phenomena = {
        name: True
        for code, name in (
            ("TS", "storm"),
            ("RA", "rain"),
            ("GR", "hail"),
            ("FG", "fog"),
            ("DZ", "drizzle"),
            ("BR", "mist"),
            ("GS", "pellets"),
            ("SN", "snow"),
        )
        if any(code in item and not item.startswith("VC") for item in weather_codes)
    }
    if any(item.startswith("VC") for item in weather_codes):
        phenomena["vicinity"] = True
    layers = []
    clouds = report.get("clouds")
    for item in clouds[:6] if isinstance(clouds, list) else []:
        if isinstance(item, dict) and (cover := label(item.get("cover"))):
            base = number(item.get("base"))
            layers.append(
                {
                    "cover": cover,
                    "base_ft": base if base is not None and base >= 0 else None,
                    "type": label(item.get("type")),
                }
            )
    # International METARs give metres after the wind. AWC's visib is in statute miles.
    variation = re.search(r"\d(?:KT|MPS) (\d{3})V(\d{3})\b", body)
    sector = [int(v) for v in variation.groups()] if variation else []
    if sector and (max(sector) > 360 or not 0 < (sector[1] - sector[0]) % 360 < 180):
        sector = []
    metric = re.search(
        r"\b(?:\d{3}|VRB)\d{2,3}(?:G\d{2,3})?(?:KT|MPS)(?: \d{3}V\d{3})? (\d{4})\b", body
    )
    miles = str(report.get("visib", ""))
    visibility = number(miles.rstrip("+"))
    minimum = "CAVOK" in groups or bool(metric and metric[1] == "9999")
    if minimum:
        visibility = 10
    elif metric:
        visibility = int(metric[1]) / 1000
    elif visibility is not None:
        visibility = round(visibility * 1.609344, 2)
        minimum = miles.endswith("+")
    return {
        "dewpoint_c": number(report.get("dewp")),
        "pressure_hpa": number(report.get("altim")),
        "gust_kt": number(report.get("wgst")),
        "visibility_km": visibility,
        "visibility_minimum": minimum,
        "clouds": layers,
        "wind_sector": sector,
        "weather_codes": weather_codes[:6],
        "phenomena": list(phenomena),
    }


async def weather(session, icao):
    result = await fetch(
        session, "https://aviationweather.gov/api/data/metar", ids=icao, format="json"
    )
    if not isinstance(result, list):
        raise FeedError("No METAR available")
    report = next((r for r in result if isinstance(r, dict) and r.get("icaoId") == icao), None)
    if not report or not isinstance(report.get("rawOb"), str) or not report["rawOb"]:
        raise FeedError("No METAR for this airport")
    observed = number(report.get("obsTime"))
    if not observed or not -600 <= datetime.now(UTC).timestamp() - observed < 10800:
        raise FeedError("METAR missing or more than three hours old")
    return {
        "temperature": number(report.get("temp")),
        "wind_speed": number(report.get("wspd")),
        "wind_direction": number(report.get("wdir")),
        "wind_gust": number(report.get("wgst")),
        "pressure": number(report.get("altim")),
        "category": label(report.get("fltCat")),
        "conditions": {
            **metar_details(report),
            "report": report["rawOb"],
            "observed": datetime.fromtimestamp(observed, UTC).isoformat(),
            "sky": label(report.get("cover")),
            "wind": "VRB" if report.get("wdir") == "VRB" else number(report.get("wdir")),
            "speed_kt": number(report.get("wspd")),
            "temperature_c": number(report.get("temp")),
            "category": label(report.get("fltCat")),
        },
    }


def flight(row: Record, inbound: bool) -> Record:
    """Compare like-for-like times, preferring gate times, then runway times."""
    stages = ("in", "on") if inbound else ("out", "off")
    pairs = [
        (timestamp(row.get(f"estimated_{k}")), timestamp(row.get(f"scheduled_{k}"))) for k in stages
    ]
    estimate = next((e for e, _ in pairs if e), None)
    scheduled = next((s for _, s in pairs if s), None)
    delay = next((round((e - s).total_seconds() / 60) for e, s in pairs if e and s), None)
    when = estimate or scheduled
    other = row.get("origin" if inbound else "destination") or {}
    return {
        "flight": label(row.get("ident_iata"), row.get("ident")),
        "callsign": label(row.get("ident_icao"), row.get("ident")),
        "airport": label(other.get("code_iata"), other.get("code_icao"), other.get("code")),
        "aircraft_type": label(row.get("aircraft_type")),
        "registration": label(row.get("registration")),
        "status": label(row.get("status")),
        "en_route": bool(row.get("actual_off") and not row.get("actual_on")),
        "cancelled": bool(row.get("cancelled")),
        "gate": label(row.get("gate_destination" if inbound else "gate_origin")),
        "scheduled": scheduled.isoformat() if scheduled else None,
        "estimated": estimate.isoformat() if estimate else None,
        "time": when.isoformat() if when else None,
        "delay_min": delay,
    }


def parse_board(data: Record) -> Record:
    board = {}
    for kind in ("arrivals", "departures"):
        key = f"scheduled_{kind}"
        if not isinstance(data, dict) or not isinstance(data.get(key), list):
            raise FeedError("Unexpected FlightAware board")
        rows = [flight(row, kind == "arrivals") for row in data[key] if isinstance(row, dict)]
        rows.sort(key=lambda f: f["time"] or "Z")
        board[kind] = rows[:15]
    active = [f for f in board["arrivals"] + board["departures"] if not f["cancelled"]]
    delays = [max(0, f["delay_min"]) for f in active if f["delay_min"] is not None]

    def next_time(kind):
        return next(
            (timestamp(f["time"]) for f in board[kind] if f["time"] and not f["cancelled"]),
            None,
        )

    return {
        "board": board,
        "inbound": sum(f["en_route"] and not f["cancelled"] for f in board["arrivals"]),
        "next_arrival": next_time("arrivals"),
        "next_departure": next_time("departures"),
        "average_delay": round(sum(delays) / len(delays), 1) if delays else None,
        "delayed": sum(d >= 15 for d in delays) if delays else None,
        "sample_size": len(delays),
    }


async def operations(session, icao, key):
    data = await fetch(
        session,
        f"https://aeroapi.flightaware.com/aeroapi/airports/{icao}/flights",
        {"x-apikey": key},
        max_pages=1,
    )
    result = parse_board(data)
    result["board"]["updated"] = datetime.now(UTC).isoformat()
    return result

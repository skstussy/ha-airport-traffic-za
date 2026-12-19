"""Keyless flight schedules and published service details."""

import asyncio
import re
from datetime import UTC, datetime, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlsplit

from aiohttp import ClientError, ClientTimeout

from .feeds import FeedError, timestamp
from .flight_events import flight_code

SAST = timezone(timedelta(hours=2))
CPT = "www.capetown-airport.com"
DIRECTIONS = ("arrivals", "departures")
NUMBER = r"(?:[A-Z0-9]{2}|[A-Z]{3})\d{1,4}[A-Z]?"
EVENT = re.compile(rf"(ARR|DEP) ({NUMBER})(?: ([A-Z]{{3}}))?")
WINDOW = timedelta(hours=3, minutes=20)
LOOKAHEAD = timedelta(hours=6)


class _Board(HTMLParser):
    """Read the primary flight link only. Codeshares are separate marketing numbers."""

    def __init__(self, direction):
        super().__init__()
        self.direction = direction
        self.selected = False
        self.labels = set()
        self.empty = False
        self.rows = []
        self.field = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get("class") or "").split()
        if tag == "option":
            self.selected = "selected" in attrs
        if "flights-not-found" in classes:
            self.empty = True
        if "flight-row" in classes and "flight-titol" not in classes:
            self.rows.append({})
            self.field = None
        if not self.rows:
            return
        for field in ("dest", "hour", "flight", "status", "airline"):
            if f"flight-col__{field}" in classes:
                self.field = field
        if tag == "a" and self.field == "airline":
            self.field = "carrier"
        if tag == "a" and self.field == "flight":
            query = parse_qs(urlsplit(attrs.get("href") or "").query)
            if values := query.get(self.direction[:-1]):
                self.rows[-1].setdefault("flight", values[0].strip().upper())

    def handle_endtag(self, tag):
        if tag == "option":
            self.selected = False
        if tag == "a" and self.field in ("status", "carrier"):
            self.field = None

    def handle_data(self, data):
        if self.selected:
            self.labels.add(data.strip())
        if self.rows and self.field in ("dest", "hour", "status", "carrier"):
            self.rows[-1].setdefault(self.field, "")
            self.rows[-1][self.field] += data.strip()


def parse_page(html, direction, block):
    """Reject challenges, wrong dates, wrong periods and unexpected board formats."""
    parser = _Board(direction)
    try:
        parser.feed(html)
        parser.close()
    except (ValueError, AssertionError):
        raise FeedError("Unreadable Cape Town timetable") from None
    period = f"{block.hour:02}:00 - {block.hour + 6:02}:00"
    if period not in parser.labels or not any(
        s.startswith(f"{block.date()} ") for s in parser.labels
    ):
        raise FeedError("Cape Town timetable date or time window unavailable")
    if not parser.rows and not parser.empty:
        raise FeedError("Unexpected Cape Town timetable")
    rows = []
    for item in parser.rows:
        flight = item.get("flight", "")
        status = item.get("status", "").lower()
        time = re.fullmatch(r"([01]\d|2[0-3]):([0-5]\d)", item.get("hour", ""))
        if not (time and status and re.fullmatch(NUMBER, flight)):
            continue
        when = block.replace(hour=int(time[1]), minute=int(time[2]))
        if not block <= when < block + timedelta(hours=6):
            continue
        route = re.search(r"\(([A-Z]{3})\)", item.get("dest", ""))
        city = item.get("dest", "").split("(")[0].strip()[:64]
        rows.append(
            {
                "flight": flight,
                "airport": route[1] if route else None,
                "scheduled": when.astimezone(UTC),
                "city": city or None,
                "airline": item.get("carrier", "").strip()[:64] or None,
                "reported_status": item["status"].split("[")[0].strip()[:50],
                "cancelled": "cancel" in status or "divert" in status,
            }
        )
    if parser.rows and not rows:
        raise FeedError("No readable flights on Cape Town timetable")
    return rows


async def read_page(session, direction, block, today):
    params = {"tp": block.hour}
    if block.date() != today:
        params["day"] = "yesterday" if block.date() < today else "tomorrow"
    html = await _read_html(session, direction, params)
    return parse_page(html, direction, block)


async def _read_html(session, page, params):
    try:
        async with session.get(
            f"https://{CPT}/{page}.php",
            params=params,
            headers={
                "User-Agent": "HA-Airport-Traffic-ZA/0.10.0 (+https://github.com/skstussy/ha-airport-traffic-za)"
            },
            allow_redirects=False,
            timeout=ClientTimeout(total=10),
        ) as response:
            if response.status != 200:
                raise FeedError(
                    f"Cape Town timetable HTTP {response.status}",
                    7200 if response.status in (403, 429) else None,
                )
            content = bytearray()
            async for chunk in response.content.iter_chunked(65536):
                content.extend(chunk)
                if len(content) > 1048576:
                    raise FeedError("Unexpected Cape Town timetable size")
    except (ClientError, TimeoutError):
        raise FeedError("Cape Town timetable unavailable") from None
    return content.decode("utf-8", "replace")


def published_duration(html, flight, direction):
    """Only accept a gate duration for the same service, route, date and scheduled time."""
    when = flight["scheduled"].astimezone(SAST)
    text = " ".join(unescape(re.sub(r"<[^>]*>", " ", html)).split())
    event = direction[:-1].title()
    month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[when.month - 1]
    if not (
        re.search(rf"\b{re.escape(flight['flight'])}\b", text)
        and f"({flight['airport']})" in text
        and "(CPT)" in text
        and re.search(rf"\b{event} .{{0,100}}?{month}[a-z]* 0?{when.day}, {when.year}\b", text)
        and f"Scheduled {event} Time: {when:%H:%M}" in text
    ):
        return None
    duration = re.search(r"scheduled flight time gate to gate is: (\d{1,2}):([0-5]\d) hours", text)
    if duration and 15 <= (minutes := int(duration[1]) * 60 + int(duration[2])) <= 1440:
        return minutes
    return None


async def add_durations(session, board, now):
    """Best effort, bounded to the next two flights each way on today's public board."""
    for direction in DIRECTIONS:
        services = [
            r
            for r in board[direction]
            if not r["cancelled"]
            and r["airport"]
            and r["scheduled"] >= now
            and r["scheduled"].astimezone(SAST).date() == now.date()
        ]
        for row in sorted(services, key=lambda f: f["scheduled"])[:2]:
            html = await _read_html(session, "flight-status", {direction[:-1]: row["flight"]})
            if minutes := published_duration(html, row, direction):
                row.update(duration_min=minutes, duration_source="scheduled")


async def cape_town(session):
    """Fetch adjacent six-hour periods across SAST midnight, independently of radar."""
    now = datetime.now(SAST)
    start = now - WINDOW
    block = start.replace(hour=start.hour // 6 * 6, minute=0, second=0, microsecond=0)
    board = {key: [] for key in DIRECTIONS}
    while block <= now + LOOKAHEAD:
        for direction in DIRECTIONS:
            board[direction].extend(await read_page(session, direction, block, now.date()))
        block += timedelta(hours=6)
    try:
        async with asyncio.timeout(12):
            await add_durations(session, board, now)
    except (FeedError, TimeoutError):
        # Route estimates remain available if the detail site is unavailable.
        pass
    return dict(board, source=CPT, updated=now.astimezone(UTC).isoformat())


def calendar_rows(events, now):
    """Accept only purpose-specific titles and timezone-aware starts, never free text."""
    board = {key: [] for key in DIRECTIONS}
    for event in events:
        start = timestamp(event.get("start"))
        if not start or not now - WINDOW <= start <= now + LOOKAHEAD:
            continue
        match = EVENT.fullmatch(str(event.get("summary", "")).strip().upper())
        if match and flight_code(match[2])[0]:
            board["arrivals" if match[1] == "ARR" else "departures"].append(
                {"flight": match[2], "airport": match[3], "scheduled": start, "cancelled": False}
            )
    return dict(board, source="Calendar", updated=now.isoformat())


async def calendar_board(hass, entity):
    from homeassistant.exceptions import HomeAssistantError

    now = datetime.now(UTC)
    try:
        data = await hass.services.async_call(
            "calendar",
            "get_events",
            {
                "entity_id": entity,
                "start_date_time": (now - WINDOW).isoformat(),
                "end_date_time": (now + LOOKAHEAD).isoformat(),
            },
            blocking=True,
            return_response=True,
        )
        return calendar_rows(data[entity]["events"], now)
    except (HomeAssistantError, TimeoutError, KeyError, TypeError, AttributeError):
        raise FeedError("Selected flight calendar unavailable") from None

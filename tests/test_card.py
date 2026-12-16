"""Render the actual card against a small synthetic Home Assistant state."""

import math
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "custom_components/ha_airport_traffic_za/www"


def snapshot():
    traffic = []
    for ident, reg, model, x, y, track, ft, kt in [
        ("SAA327", "ZS-SZF", "A320", -9, -8, 38, 3200, 167),
        ("FA203", "ZS-FGB", "B738", 13, 11, 225, 5600, 210),
        ("KLM597", "PH-BVO", "B77W", -21, 16, 121, 12200, 308),
        ("LNK845", "ZS-YAE", "E190", 6, -26, 337, 8700, 262),
        ("BAW59", "G-XWBD", "A35K", -5, 31, 170, 15100, 315),
        ("SFR612", "ZS-ZWA", "B738", 29, -9, 277, 10300, 297),
        ("SAA336", "ZS-SZC", "A320", 1, 1, 8, 0, 11),
    ]:
        traffic.append(
            dict(
                id=reg,
                callsign=ident,
                registration=reg,
                aircraft_type=model,
                east_km=x,
                north_km=y,
                distance_km=math.hypot(x, y),
                track=track,
                ground=ft == 0,
                altitude_ft=ft,
                speed_kt=kt,
            )
        )

    def sensor(name, value, **kw):
        return {
            "entity_id": f"sensor.cpt_{name}",
            "state": str(value),
            "attributes": {"airport_icao": "FACT", "za_sensor": name, **kw},
        }

    eta = "2026-12-16T12:39:00Z"
    traffic[0].update(calculated_eta=eta, movement="Approaching")

    def movement(idx, status, when):
        p = traffic[idx]
        return dict(
            id=p["id"],
            flight=p["callsign"],
            registration=p["registration"],
            aircraft_type=p["aircraft_type"],
            airport_distance_km=p["distance_km"],
            status=status,
            time=when,
            time_source="calculated" if status == "Approaching" else "observed",
        )

    states = [
        sensor(
            "airborne",
            6,
            aircraft=traffic,
            centre=[-33.97403, 18.60433],
            airport_position=[-33.97403, 18.60433],
            iata="CPT",
            acsa="https://www.airports.co.za/airports/cape-town-international-airport/the-airport/flight-information",
            airport="Cape Town International",
            radius_km=40,
            overhead_km=5,
            updated="2026-12-16T12:36:00Z",
            attribution="adsb.lol contributors • ODbL 1.0",
        ),
        sensor(
            "temperature",
            21,
            temperature_c=21,
            category="VFR",
            wind=170,
            speed_kt=13,
            observed="2026-12-16T12:00:00Z",
        ),
        sensor(
            "live_arrivals",
            2,
            arrivals=[
                movement(0, "Approaching", eta),
                movement(4, "Approaching", "2026-12-16T12:44:00Z"),
                movement(6, "Landed", "2026-12-16T12:31:00Z"),
            ],
        ),
        sensor("live_departures", 1, departures=[movement(3, "Departed", "2026-12-16T12:29:00Z")]),
    ]
    return {"states": {s["entity_id"]: s for s in states}}


def paid_board():
    return {
        "entity_id": "sensor.cpt_en_route",
        "state": "1",
        "attributes": dict(
            airport_icao="FACT",
            za_sensor="inbound",
            average_delay=7,
            updated="2026-12-16T12:30:00Z",
            arrivals=[
                {
                    "flight": "SA327",
                    "time": "2026-12-16T12:41:00Z",
                    "airport": "JNB",
                    "en_route": True,
                    "delay_min": 20,
                }
            ],
            departures=[],
        ),
    }


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        chrome = p.chromium.launch()
        yield chrome
        chrome.close()


@pytest.mark.parametrize("width", [360, 960])
def test_card(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 1100}, device_scale_factor=1.5)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def serve(route):
        name = route.request.url.split("/")[-1]
        if name in {"airport-traffic-za.js", "map.js"}:
            route.fulfill(path=WWW / name, content_type="text/javascript")
        else:
            route.fulfill(
                content_type="text/html",
                body="""<!doctype html><meta charset="utf-8">
            <style>body{margin:0;background:#071522}</style>
            <airport-traffic-za></airport-traffic-za>
            <script type="module" src="/airport-traffic-za.js"></script>""",
            )

    page.route("**/*", serve)
    page.goto("http://test.local/")
    state = snapshot()
    page.evaluate(
        """hass => {
      window.card=document.querySelector('airport-traffic-za');
      card.setConfig({entity:'sensor.cpt_airborne'});
      card.hass=hass;
    }""",
        state,
    )
    assert not errors
    assert page.locator(".target").count() == 7
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    if __name__ == "__main__":
        target = ROOT / "docs" / ("mobile.png" if width == 360 else "radar.png")
        target.parent.mkdir(exist_ok=True)
        page.locator("airport-traffic-za").screenshot(path=target)
    page.locator(".target").filter(has_text="KLM597").click()
    assert "KLM597" in page.locator(".details").inner_text()
    page.get_by_label("Zoom in").click()
    assert page.locator(".target").count() < 7
    page.get_by_label("Zoom out").click()
    page.locator("[data-tab=arrivals]").click()
    assert "14:39" in page.locator(".list").inner_text()
    assert "Calc. ETA" in page.locator(".list").inner_text()
    assert "Landed" in page.locator(".list").inner_text()
    assert (
        page.get_by_text("ACSA flights")
        .get_attribute("href")
        .startswith("https://www.airports.co.za/")
    )
    assert not page.locator(".modes").count()
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    if __name__ == "__main__" and width == 960:
        page.locator("airport-traffic-za").screenshot(path=ROOT / "docs" / "arrivals.png")
    page.locator(".movement").first.click()
    assert "SAA327" in page.locator(".details").inner_text()
    page.locator("[data-tab=departures]").click()
    assert "Departed" in page.locator(".list").inner_text()
    assert "14:29" in page.locator(".list").inner_text()
    assert "Observed" in page.locator(".list").inner_text()
    state["states"]["sensor.cpt_en_route"] = paid_board()
    state["states"]["sensor.cpt_airborne"]["attributes"]["board_enabled"] = True
    page.evaluate("h=>card.hass=h", state)
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-mode=schedule]").click()
    assert "14:41" in page.locator(".list").inner_text()
    page.locator("[data-tab=departures]").click()
    assert "No scheduled" in page.locator(".list").inner_text()
    page.locator("[data-tab=traffic]").click()
    attr = state["states"]["sensor.cpt_airborne"]["attributes"]
    attr["aircraft"][0]["callsign"] = "<img src=x onerror=alert(1)>"
    attr["updated"] = "2026-12-16T12:37:00Z"
    page.evaluate("h=>card.hass=h", state)
    assert page.locator("img").count() == 0
    assert page.evaluate("card.trails.get('ZS-SZF').length") == 2
    attr["aircraft"] = []
    page.evaluate("h=>card.hass=h", state)
    assert "No aircraft" in page.locator(".list").inner_text()
    state["states"]["sensor.cpt_airborne"]["state"] = "unavailable"
    page.evaluate("h=>card.hass=h", state)
    assert page.locator(".target").count() == 0
    assert "OFFLINE" in page.locator("header").inner_text()
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-mode=live]").click()
    assert "14:39" not in page.locator(".list").inner_text()
    assert not errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chrome = pw.chromium.launch()
        for size in (960, 360):
            test_card(chrome, size)
        chrome.close()

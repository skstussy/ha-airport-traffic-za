"""Render the actual card against a small synthetic Home Assistant state."""

import base64
import json
import math
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

from custom_components.ha_airport_traffic_za.const import AIRPORTS, CARD_PATH, VERSION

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
                observed="2026-12-16T12:35:58Z",
                vertical_fpm=-720 if ident == "SAA327" else None,
            )
        )

    def sensor(name, value, **kw):
        return {
            "entity_id": f"sensor.cpt_{name}",
            "state": str(value),
            "attributes": {"airport_icao": "FACT", "za_sensor": name, **kw},
        }

    eta = "2026-12-16T12:39:00Z"
    traffic[0].update(
        calculated_eta=eta,
        movement="Approaching",
        approach="likely",
        operator="SAA",
        airline="South African Airways",
        booking_code="SA327",
    )
    traffic[4].update(
        calculated_eta="2026-12-16T12:44:00Z", movement="Approaching", approach="likely"
    )
    traffic[3].update(movement="Climbing", vertical_fpm=950, track=157)
    traffic[6].update(movement="Taxiing")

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
            radar_daily_limit=500,
            radar_requests=183,
            radar_interval_seconds=210,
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
            report="METAR FACT 161200Z 17013KT CAVOK 21/15 Q1016",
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


def open_dashboard(browser, width, *, requests=None):
    page = browser.new_page(viewport={"width": width, "height": 1100}, device_scale_factor=1.5)
    errors = []
    page.set_default_timeout(5000)
    page.set_default_navigation_timeout(15000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def serve(route):
        if requests is not None:
            requests.add(route.request.url)
        if not route.request.url.startswith("http://test.local/"):
            errors.append("Unexpected network request")
            route.abort()
            return
        if route.request.url != "http://test.local/" and not route.request.url.startswith(
            f"http://test.local{CARD_PATH}/"
        ):
            errors.append("Unversioned card dependency: " + route.request.url)
            route.abort()
            return
        name = route.request.url.split("/")[-1]
        if name in {
            "airport-traffic-za.js",
            "flight.js",
            "flight-missions.js",
            "flight-combat.js",
            "flight-invaders.js",
            "flight-world.js",
            "flight-view.js",
            "flight-models.js",
            "flight-panel.js",
            "flight-audio.js",
            "flight-cinema.js",
            "flight-link.js",
            "flight-team.js",
            "flight-lobby.js",
            "flight-sortie.js",
            "flight-command.js",
            "flight-studio.js",
            "flight-options.js",
            "flight-thunder.js",
            "flight-squadrons.js",
            "flight-cinematics.js",
            "flight-scenery.js",
            "flight-assist.js",
            "flight-horizon.js",
            "flight-landscape.js",
            "flight-piloting.js",
            "flight-director.js",
            "flight-hangar.js",
            "flight-supercell.js",
            "flight-campaign.js",
            "flight-storm.js",
            "flight-replay.js",
            "flight-console.js",
            "flight-game.js",
            "airport-motion.js",
            "cinema.js",
            "landing.js",
            "journey.js",
            "rotor.js",
            "scenes.js",
            "broadcast.js",
            "operations.js",
            "director.js",
            "live-director.js",
            "approach.js",
            "identification.js",
            "runway-evidence.js",
            "airports.js",
            "library.js",
            "catalogue.js",
            "artwork.js",
            "portraits.js",
            "reference.js",
            "favourites.js",
            "weather.js",
            "rain.js",
            "model.js",
            "wind.js",
            "forecast.js",
            "alerts.js",
            "map.js",
            "ui.js",
            "scope.js",
            "runways.js",
            "navigation.js",
            "follow.js",
            "tracking.js",
            "aircraft.js",
            "styles.js",
            "editor.js",
        }:
            route.fulfill(path=WWW / name, content_type="text/javascript")
        elif "/airframes/" in route.request.url:
            route.fulfill(path=WWW / "airframes" / name, content_type="image/webp")
        elif "/routes/" in route.request.url:
            route.fulfill(
                path=WWW / "routes" / name,
                content_type="image/png" if name.endswith(".png") else "image/svg+xml",
            )
        elif name.endswith("-height.png"):
            route.fulfill(path=WWW / "terrain" / name, content_type="image/png")
        elif name == "icon.png":
            route.fulfill(path=WWW / name, content_type="image/png")
        elif name.endswith(".webp"):
            route.fulfill(path=WWW / "terrain" / name, content_type="image/webp")
        else:
            route.fulfill(
                content_type="text/html",
                body="""<!doctype html><meta charset="utf-8">
            <style>body{margin:0;background:#071522}</style>
            <airport-traffic-za></airport-traffic-za>
            <script type="module" src="CARD_PATH/airport-traffic-za.js"></script>""".replace(
                    "CARD_PATH", CARD_PATH
                ),
            )

    page.route("**/*", serve)
    # Install before the card connects and starts its local refresh timer.
    page.clock.install(time=1797424602)  # 12:36:42 UTC, 42 s after snapshot()
    page.goto("http://test.local/")
    return page, errors


@pytest.mark.parametrize("width", [320, 1100])
def test_switch_airports(browser, width):
    page, errors = open_dashboard(browser, width)
    data = snapshot()
    cpt = data["states"]["sensor.cpt_airborne"]
    data["states"]["sensor.custom_radar"] = {
        "entity_id": "sensor.custom_radar",
        "state": "0",
        "attributes": {
            **cpt["attributes"],
            "airport_icao": "FALE",
            "iata": "DUR",
            "airport": "King Shaka",
            "aircraft": [],
            "centre": [-29.61, 31.12],
            "airport_position": [-29.61, 31.12],
        },
    }
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.visits=[];
        window.h=h;
        h.user={id:"test"};
        h.callWS=async m=>{
          if(m.action==="list")return {watches:[]};
          if(m.type.endsWith("/history")) return {track:null};
          visits.push(m);
          if(m.icao==="FAGG")return new Promise(resolve=>window.finish=resolve);
          if(m.icao==="FAEL")return {status:"reserved",retry:3000};
          const src=h.states["sensor.cpt_airborne"].attributes;
          const traffic={...src, airport:"O.R. Tambo International", iata:"JNB",
            airport_icao:m.icao, centre:[-26.14,28.24], airport_position:[-26.14,28.24],
            updated:new Date().toISOString(),
            aircraft:[{...src.aircraft[0],callsign:"TEST42", observed:new Date().toISOString()}]};
          return {status:"ok",airborne:1,traffic,radar_requests:184,retry:210,
            movements:{arrivals:[],departures:[]}, weather:{temperature_c:28}};
        };
        card.setConfig(Object.freeze({entity:"sensor.cpt_airborne",title:"Home radar"}));
        card.hass=h;
    }""",
        data,
    )
    select = page.get_by_role("combobox", name="Change airport by province")
    assert select.input_value() == "FACT"
    assert select.locator("optgroup").count() == 9
    options = select.locator("option").evaluate_all(
        "os=>os.map(o=>[o.value,o.label.split(' ')[0]])"
    )
    assert len(options) == len(AIRPORTS)
    assert dict(options) == {k: a.iata for k, a in AIRPORTS.items()}
    assert select.locator('[label="Gauteng"] option[value=FAOR]').count() == 1
    assert select.locator('[label="Western Cape"] option[value=FAGG]').count() == 1
    page.locator("[data-action=follow]").click()
    assert page.locator(".tracker").is_visible()
    select.select_option("FALE")
    assert "King Shaka" in page.locator(".name strong").inner_text()
    assert not page.locator(".tracker,.target").count()
    assert page.evaluate("visits.length") == 0
    select.select_option("FAGG")
    page.locator(".scope").get_by_text("Loading airport").wait_for()
    page.wait_for_function("!!window.finish")
    select.select_option("FAOR")
    page.locator(".map").wait_for()
    page.evaluate("finish({status:'failed'}); card.hass={...h}")
    assert select.input_value() == "FAOR"
    assert page.evaluate("visits.map(m=>m.icao)") == ["FAGG", "FAOR"]
    assert page.evaluate("visits[1].source") == "FACT"
    assert page.locator(".target").count() == 1
    assert not page.locator("[data-watch]").count()
    assert "28 °C" in page.locator(".weather").inner_text()
    assert "184 / 500" in page.locator(".quota").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.locator(".name strong").inner_text() == "O.R. Tambo International"
    page.locator("[data-action=follow]").click()
    page.clock.fast_forward(211000)
    page.locator(".timeline").wait_for()
    assert page.evaluate("visits.length") == 3
    assert page.evaluate("card.session.points.length") == 2
    page.locator("[data-action=play-follow]").click()
    select.select_option("FAEL")
    assert "Saving the remaining" in page.locator(".scope").inner_text()
    assert not page.locator(".timeline,.tracker,.map").count()
    page.get_by_role("button", name="Back to CPT").click()
    assert select.input_value() == "FACT"
    assert page.locator(".name strong").inner_text() == "Home radar"
    assert "184 / 500" in page.locator(".quota").inner_text()
    assert page.locator(".tracker").is_visible()
    assert page.evaluate("card.session.points.length") == 1
    assert page.evaluate("card.config.entity") == "sensor.cpt_airborne"
    page.clock.fast_forward(220000)
    assert page.evaluate("visits.length") == 4
    select.select_option("FAOR")
    page.locator(".map").wait_for()
    page.evaluate("card.style.display='none'")
    page.wait_for_function("card.offscreen")
    page.clock.fast_forward(230000)
    assert page.evaluate("visits.length") == 5
    page.evaluate("card.style.display=''")
    page.wait_for_function("visits.length===6")
    page.evaluate("card.hass={...h,user:{id:'second'}}")
    assert select.input_value() == "FACT"
    assert not page.locator(".tracker,.away").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1100])
def test_favourites_history_and_instruments(browser, width):
    page, errors = open_dashboard(browser, width)
    data = snapshot()
    data["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"][1].update(
        aircraft_type="PA18", speed_kt=259
    )
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        window.h=h;h.user={id:"one"};
        window.requests=[];
        window.track={key:'one',id:'gone',name:'TEST42',registration:'ZS-TST',points:[
          {time:Date.now()-900000,x:3,y:0,type:'E190',speed:145,alt:4500,track:90},
          {time:Date.now()-690000,x:6,y:4,type:'E190',speed:150,alt:4000,track:90},
          {time:Date.now()-270000,x:7,y:4,type:'E190',speed:155,alt:3400,track:90,gap:true}
        ]};
        h.callWS=async m=>{
          if(m.action==='list')return {watches:[]};
          requests.push(m);
          if(m.type.endsWith('/preview'))return {status:'reserved',retry:999};
          return m.track ? {track} : {tracks:[{...track,start:track.points[0].time,
            end:track.points.at(-1).time,count:track.points.length,type:'E190'}]};
        };
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass=h;
    }""",
        data,
    )
    assert "type and speed" in page.locator(".quality").inner_text()
    page.locator(".quota").click()
    assert "spare requests" in page.locator(".budget").inner_text()
    page.locator(".quota").click()
    page.locator("[data-action=find-airport]").click()
    field = page.locator("dialog input")
    for term in ("Johannesburg", "O.R. Tambo", "JNB", "FAOR", "Gauteng"):
        field.fill(term)
        assert page.locator("[data-code=FAOR]").is_visible()
    page.get_by_label("Pin JNB", exact=True).click()
    page.locator("dialog .dismiss").click()
    page.locator("[data-airport=FAOR]").wait_for()
    assert page.evaluate("requests.length") == 0
    page.evaluate("card.hass={...h,user:{id:'two'}}")
    assert not page.locator("[data-airport=FAOR]").count()
    page.evaluate("card.hass=h")
    page.locator("[data-airport=FAOR]").click()
    assert page.locator(".name select").input_value() == "FAOR"
    page.locator("[data-action=default-airport]").click()
    page.locator("[data-action=follow]").click()
    page.locator("[data-action=flight-history]").click()
    page.locator(".record").wait_for()
    field.fill("nothing")
    assert not page.locator(".record").count()
    field.fill("ZSTST")
    page.evaluate("""()=>{
        const radar=h.states["sensor.cpt_airborne"];
        h.states["sensor.cpt_airborne"]={...radar,attributes:{...radar.attributes,updated:new Date().toISOString()}};
        track.name="NEW123";
        card.hass={...h};
    }""")
    assert field.input_value() == "ZSTST"
    assert "NEW123" in page.locator(".record").inner_text()
    field.fill("")
    page.locator(".record").focus()
    page.evaluate("""()=>{
        window.firstRow=card.shadowRoot.querySelector(".record");
        const ws=card._hass.callWS;
        card._hass.callWS=async m=>{
          const result=await ws(m);
          if(result.tracks) result.tracks.unshift({...result.tracks[0],key:'new',name:'OTHER'});
          return result;
        };
        card.shadowRoot.querySelector(".library-dialog").dispatchEvent(new Event("reports"));
        card._hass.callWS=ws;
    }""")
    page.locator('[data-record="new"]').wait_for()
    assert page.evaluate(
        "firstRow===card.shadowRoot.activeElement && !firstRow.previousElementSibling"
    )
    page.locator(".record").first.click()
    page.locator(".archive-label").wait_for()
    assert page.evaluate("card.session.archived && card.session.id==='gone'")
    assert page.evaluate("card.view") == [3, 0]
    assert not page.locator(".windsock").count()
    assert page.locator(".timeline").bounding_box()["y"] < page.viewport_size["height"]
    page.locator("[data-action=overview]").click()
    assert page.evaluate("card.view") == [5, 2]
    assert page.locator(".flight-path path").get_attribute("d").count("M") == 2
    assert page.locator(".flight-path circle").count() == 3
    page.locator(".flight-path circle").nth(1).click()
    assert page.evaluate("card.replay.index===1 && card.replay.overview")
    assert "Between reports" in page.locator(".tracker").inner_text()
    assert page.locator(".tracker [data-chart]").evaluate_all(
        "els=>els.length===2 && els.every(e=>e.getAttribute('aria-valuenow')==='2')"
    )
    page.locator(".flight-path circle").first.press("Enter")
    with page.expect_download() as transfer:
        page.locator(".tracker [data-action=export-track]").click()
    xml = transfer.value.path().read_text()
    assert xml.count("<trkseg>") == 2 and xml.count("<trkpt ") == 3
    assert "<ele>1371.6</ele>" in xml
    page.locator("[data-action=overview]").click()
    assert page.evaluate("card.view") == [3, 0]
    assert page.locator(".target").count() == 1
    assert page.locator(".target").get_attribute("data-id") == "gone"
    page.get_by_label("Next report").click()
    assert page.evaluate("card.view") == [6, 4]
    assert "5.0 km" in page.locator(".progress").inner_text()
    page.get_by_role("button", name="Previous report").click()
    page.locator("[data-action=rate]").click()
    assert page.locator("[data-action=rate]").inner_text() == "2×"
    page.locator("[data-action=smooth]").click()
    page.locator("[data-action=play-follow]").click()
    assert "Estimated motion" in page.locator(".replay-mark").inner_text()
    page.clock.fast_forward(530)
    assert "Estimated motion" not in page.locator(".replay-mark").inner_text()
    page.clock.fast_forward(530)
    assert page.evaluate("!card.replay.playing && card.replay.index===2")
    assert page.locator(".trail").count() == 1
    assert "5.0 km" in page.locator(".progress").inner_text()
    page.get_by_label("Fullscreen radar").click()
    page.locator(".compact-follow [data-action=overview]").click()
    assert page.locator(".flight-path").count() == 1
    for expanded in (False, True):
        if expanded:
            page.get_by_text("Show instruments").click()
        assert page.evaluate("""()=>{
          const box=s=>card.shadowRoot.querySelector(s).getBoundingClientRect();
          const panel=box(".compact-follow"),map=box(".map");
          return map.height>100 && (map.right<=panel.left+1 || map.bottom<=panel.top+1) &&
            panel.bottom<=innerHeight && panel.right<=innerWidth;
        }""")
    assert page.locator(".instrument-body .series").count() == 2
    assert page.locator(".instrument-body .progress").is_visible()
    page.get_by_text("Hide instruments").click()
    page.get_by_label("Exit fullscreen").click()
    page.locator("[data-action=live-follow]").click()
    assert page.evaluate("card.session.id==='ZS-SZF' && !card.replay")
    assert page.evaluate("requests.filter(m=>m.follow).map(m=>m.follow)") == ["ZS-SZF"]
    assert page.evaluate("requests.filter(m=>!m.follow).length") == 5
    page.evaluate("track.points=track.points.slice(0,1)")
    page.locator("[data-action=flight-history]").click()
    page.locator(".record").click()
    page.get_by_text("Single recorded position").wait_for()
    assert not page.locator(".tracker .series,.tracker .progress").count()
    assert "Replay" not in page.locator(".replay-mark").inner_text()
    assert not page.locator("[data-action=play-follow]").count()
    page.locator("[data-action=live-follow]").click()
    assert page.evaluate("card.session.id==='ZS-SZF' && !card.replay")
    page.locator("[data-action=find-airport]").click()
    page.locator("[data-code=FAOR]").click()
    page.get_by_text("Back to CPT").wait_for()
    assert page.locator(".name select").input_value() == "FAOR"

    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1180])
def test_weather_layers(browser, width):
    page, errors = open_dashboard(browser, width)
    data = snapshot()
    data["states"]["sensor.cpt_temperature"]["attributes"].update(
        wind=180,
        gust_kt=25,
        wind_sector=[130, 220],
        dewpoint_c=12,
        pressure_hpa=1011,
        visibility_km=3,
        clouds=[dict(cover="BKN", base_ft=1200, type="CB")],
        weather_codes=["+TSRAGR"],
        phenomena=["rain", "storm", "hail"],
    )
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        window.h=h;
        card.setConfig({entity:"sensor.cpt_airborne",sky:true});
        card.hass=h;
    }""",
        data,
    )
    sock = page.locator(".windsock")
    assert "180° 13G25 kt" in sock.text_content()
    assert sock.locator("g").first.get_attribute("transform") == "rotate(270)"
    assert sock.locator(".wind-sector").count()
    badge = page.locator(".wx-station.severe").text_content()
    assert "Hail" in badge and "Heavy rain" in badge and "Reduced visibility" in badge
    if width == 320:
        zoom = page.locator(".zoom").bounding_box()
        assert zoom["y"] + zoom["height"] <= page.locator(".wx-hud").bounding_box()["y"]
    sock.locator("text").click()
    body = page.locator(".wx-dialog .report").inner_text()
    assert "RWY 19" in body and "Head 12.6 kt" in body
    assert "Broken 1 200 ft CB" in body.replace("\xa0", " ")
    assert "130° – 220°" in body and page.locator(".wind-row svg").count() == 4
    assert "Pressure" in body and "Visibility" in body
    page.keyboard.press("Escape")
    page.locator("[data-action=follow]").click()
    assert "relative to track" in page.locator(".follow-weather").inner_text()
    page.locator(".follow-weather").click()
    page.locator(".wx-dialog").wait_for()
    page.keyboard.press("Escape")
    page.locator("[data-action=follow]").click()
    page.get_by_label("Radar layers and colour key").click()
    page.locator("[data-layer=windsock]").uncheck()
    assert not sock.count()
    page.locator("[data-layer=windsock]").check()
    page.get_by_label("Radar layers and colour key").click()
    page.evaluate("card.weather.wind='VRB';card.render()")
    assert "VRB" in sock.text_content() and not sock.locator(".flutter").count()
    page.evaluate("card.weather.speed_kt=0;card.render()")
    assert "Calm" in sock.text_content() and sock.locator(".droop").count()
    page.evaluate("card.weather=null;card.render()")
    assert not sock.count() and not page.locator(".wx-station").count()
    assert "unavailable" in page.locator(".weather").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors
    page.close()


def test_rain_tiles(browser):
    page, errors = open_dashboard(browser, 1024)
    now = page.evaluate("Math.floor(Date.now()/1000)")
    tiles = []
    headers = {"Access-Control-Allow-Origin": "*"}

    def png(color):
        encoded = page.evaluate(
            """color=>{
            let c=document.createElement('canvas');c.width=c.height=512;
            let g=c.getContext("2d");g.fillStyle=color;g.fillRect(0,0,512,512);
            return c.toDataURL().split(",")[1]
        }""",
            color,
        )
        return base64.b64decode(encoded)

    clear, blue, green = map(png, ("transparent", "blue", "green"))

    def serve(route):
        url = route.request.url
        tiles.append(url)
        if "weather-maps.json" in url:
            route.fulfill(
                headers=headers,
                json={
                    "host": "https://untrusted.invalid",
                    "radar": {
                        "past": [
                            {"time": now - 600, "path": "/v2/radar/abc123"},
                            {"time": now, "path": "/v2/radar/abc456"},
                        ]
                    },
                },
            )
        else:
            route.fulfill(
                content_type="image/png",
                headers=headers,
                body=clear if "coverage" in url else green if "abc456" in url else blue,
            )

    page.route("https://*.rainviewer.com/**", serve)
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    assert not tiles
    page.get_by_label("Radar layers and colour key").click()
    page.locator("[data-layer=rain]").check()
    pixel = (
        "card.shadowRoot.querySelector('canvas').getContext('2d').getImageData(300,250,1,1).data"
    )
    page.wait_for_function(pixel + "[1]===128")
    assert any("/512/7/70/76/" in t for t in tiles)
    assert not any("33.97" in t or "18.60" in t for t in tiles)
    page.get_by_label("Rain opacity").fill("35")
    assert page.locator(".rain-canvas").evaluate("e=>e.style.opacity") == "0.35"
    page.get_by_label("Radar layers and colour key").click()
    page.locator("[data-action=rain-loop]").click()
    page.wait_for_function(pixel + "[2]===255")
    page.clock.fast_forward(1300)
    page.wait_for_function(pixel + "[1]===128")
    assert page.locator(".target").count() == 7
    # The CPT map crosses two tile rows. One catalogue, two masks and two frames.
    assert len(tiles) == len(set(tiles)) == 7
    page.locator("[data-action=rain-loop]").click()
    page.get_by_label("Fullscreen radar").click()
    page.wait_for_function(pixel + "[1]===128")
    page.get_by_label("Exit fullscreen").click()
    page.evaluate("card.options.rain=false;card.render()")
    assert not page.locator(".rain-canvas").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("outage", [True, False])
def test_no_radar_coverage_and_model(browser, outage):
    page, errors = open_dashboard(browser, 380)
    calls = []
    mask = page.evaluate("""()=>{
        const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
        canvas.getContext("2d").fillRect(0,0,512,512);
        return canvas.toDataURL().split(",")[1]
    }""")
    now = page.evaluate("Math.floor(Date.now()/1000)")

    def serve(route):
        calls.append(route.request.url)
        headers = {"Access-Control-Allow-Origin": "*"}
        if outage:
            route.fulfill(status=503, headers=headers)
        elif "weather-maps" in calls[-1]:
            route.fulfill(
                headers=headers,
                json={"radar": {"past": [{"time": now, "path": "/v2/radar/abc123"}]}},
            )
        else:
            route.fulfill(content_type="image/png", headers=headers, body=base64.b64decode(mask))

    page.route("https://*.rainviewer.com/**", serve)
    page.evaluate(
        """([h,offline])=>{
        window.card=document.querySelector("airport-traffic-za");
        window.grids=[];
        h.callWS=async m=>{
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          grids.push(m);
          if(offline)throw Error();
          return {retry:1800,spacing:24,frames:[{time:Math.floor(Date.now()/1000),cells:Array(25).fill([2,80,16,270])}]};
        };
        card.setConfig({entity:'sensor.cpt_airborne',rain:true,modelWind:true,modelCloud:true,modelRain:true});
        card.hass=h;
    }""",
        [snapshot(), outage],
    )
    page.get_by_text("Rain unavailable" if outage else "No radar coverage", exact=True).wait_for()
    assert not any("/v2/radar/" in c for c in calls)
    assert page.evaluate("grids") == [
        dict(type="ha_airport_traffic_za/weather_grid", source="FACT", icao="FACT")
    ]
    if outage:
        assert "Unavailable" in page.locator(".model-legend").inner_text()
    else:
        assert page.locator(".model-grid .flow").count() >= 9
        assert page.locator(".model-grid rect").count() >= 18
    assert page.locator(".windsock").count() and page.locator(".target").count() == 7
    page.get_by_label("Radar layers and colour key").click()
    page.locator("[data-layer=modelWind]").uncheck()
    assert not page.locator(".flow").count()
    page.get_by_label("Radar layers and colour key").click()
    page.get_by_text("Use model rain").click()
    assert not page.locator(".rain-canvas").count() and page.evaluate("card.options.modelRain")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1200])
def test_hourly_weather_timeline(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 690})
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.h=h;
        window.grids=0;
        const hour=Math.floor(Date.now()/3600000)*3600;
        const track={key:"two",id:"test",name:"TEST",count:2,points:[
          {time:(hour-300)*1000,x:1,y:1},{time:(hour+180)*1000,x:3,y:4}
        ]};
        h.callWS=async m=>{
          if(m.type.endsWith("/history")) return m.track?{track}:{tracks:[track]};
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          grids++;
          return {retry:1800,spacing:24,frames:Array.from({length:10},(_,i)=>({
            time:hour+(i-3)*3600,cells:Array(25).fill([i,10*i,16,270])
          })).filter((_,i)=>i!==8)};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});
        card.hass=h;
    }""",
        snapshot(),
    )
    layers = page.get_by_label("Radar layers and colour key")
    layers.click()
    page.locator("[data-remember]").check()
    page.locator("[data-preset=regional]").click()
    page.locator(".model-hours").wait_for()
    assert page.evaluate("grids===1 && card.modelOpacity===50")
    assert page.locator('[data-hour="5"]').is_disabled()
    page.locator('[data-hour="6"]').click()
    assert "Forecast" in page.locator(".model-legend").inner_text()
    assert not page.locator(".windsock,.wx-station").count()
    assert page.locator(".target").count() == 7
    page.locator("[data-action=model-cell]").click()
    assert "9 mm" in page.locator(".model-detail").inner_text()
    page.locator("[data-action=model-play]").click()
    assert page.evaluate("card.modelHour===-3 && card.modelPlaying")
    assert "Cloud transition" in page.locator(".model-legend").inner_text()
    assert "Rain transition" in page.locator(".model-legend").inner_text()
    shade = page.locator(".model-shade")
    pixels = shade.evaluate("canvas=>canvas.toDataURL()")
    page.clock.run_for(550)
    assert pixels != shade.evaluate("canvas=>canvas.toDataURL()")
    page.clock.fast_forward(2050)
    assert page.evaluate("card.modelHour===-2")
    page.locator("[data-action=model-play]").click()
    assert "Past model" in page.locator(".model-legend").inner_text()
    page.locator("[data-action=model-play]").click()
    assert page.evaluate("card.modelHour===-2 && card.modelPlaying")
    page.locator('[data-hour="0"]').click()
    assert page.locator(".windsock").count()
    page.locator("[data-action=model-cell]").click()
    page.locator("[data-action=model-toggle]").click()
    box = page.locator(".map").bounding_box()
    page.locator(".map").click(position={"x": box["width"] * 0.77, "y": box["height"] * 0.8})
    assert "SE of FACT" in page.locator(".model-detail").inner_text()
    page.locator("[data-action=model-cell]").click()
    layers.click()
    page.get_by_label("Model opacity").fill("65")
    page.get_by_label("Rain and cloud opacity").fill("45")
    assert page.evaluate("card.shadeOpacity===45")
    layers.click()
    page.get_by_label("Fullscreen radar").click()
    page.locator("[data-action=model-toggle]").click()
    page.locator('[data-hour="2"]').click()
    page.get_by_label("Exit fullscreen").click()
    page.locator("[data-action=flight-history]").click()
    page.locator(".record").click()
    page.locator(".replay-mark").wait_for()
    assert not page.locator(".model-hours").count()
    assert "Replay model" in page.locator(".model-legend").inner_text()
    assert page.locator(".scope").bounding_box()["y"] >= 56
    bar = page.locator(".timeline").bounding_box()
    assert bar["y"] + bar["height"] <= 691
    page.locator("[data-action=model-cell]").click()
    assert "2 mm" in page.locator(".model-detail").inner_text()
    page.get_by_label("Next report").click()
    assert "3 mm" in page.locator(".model-detail").inner_text()
    page.locator(".timeline [data-action=live-follow]").click()
    assert page.locator(".windsock").count() and page.evaluate("grids===1")
    page.evaluate("card.setConfig(card.config)")
    assert page.evaluate(
        "card.options.modelRain && card.modelOpacity===65 && card.shadeOpacity===45"
    )
    layers.click()
    page.locator("[data-preset=aircraft]").click()
    assert not page.locator(".windsock,.model-grid").count()
    layers.click()
    page.locator("[data-preset=airport]").click()
    assert page.locator(".windsock").count() and not page.locator(".model-grid").count()
    page.evaluate("card.hass={...h,user:{id:'second'}}")
    assert page.evaluate("!card.options.modelRain && card.modelOpacity===50")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1200])
def test_forecast_and_particle_layers(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 720})
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.calls=[];
        const hour=Math.floor(Date.now()/3600000)*3600;
        h.callWS=async m=>{
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          calls.push(m);
          return {retry:1800,spacing:24,frames:Array.from({length:7},(_,i)=>({
            time:hour+i*3600,cells:Array.from({length:25},(_,j)=>[
              i===0?0:4.5,42,12,j%2?359:1,
              {temp:22+i,humidity:68,prob:i?85:0,day:1,gust:31,code:i?95:1,vis:4400,
               low:84,freeze:3050,z850:1500,dir850:270,speed850:28,elevation:40}
            ])
          }))};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    assert page.evaluate("calls.length===0")
    page.locator(".outlook-button").click()
    page.locator(".outlook-strip").wait_for()
    assert page.locator(".outlook-hour").count() == 7
    assert page.locator(".outlook-strip").bounding_box()["y"] < 720
    first = page.locator(".outlook-hour").first.inner_text()
    assert "22°C" in first and "RH 68%" in first and "Precip. 0%" in first
    assert "Storm risk" in page.locator(".outlook-hour").last.inner_text()
    assert not page.locator(".model-grid").count()
    page.locator(".outlook-button").click()
    layers = page.get_by_label("Radar layers and colour key")
    layers.click()
    page.locator("[data-layer=particles]").check()
    page.locator("[data-density]").select_option("180")
    assert page.evaluate("card.density===180 && card.options.modelWind")
    page.locator("[data-layer=blend]").check()
    page.locator("[data-layer=modelRisk]").check()
    layers.click()
    assert not page.locator(".flow").count()
    canvas = page.locator(".wind-particles")
    assert canvas.count() == 1 and page.locator(".model-shade").count() == 1
    page.clock.run_for(100)
    first_frame = canvas.evaluate("c=>c.toDataURL()")
    page.clock.run_for(120)
    assert canvas.evaluate("c=>c.toDataURL()") != first_frame
    layers.click()
    page.locator("[data-layer=streamlines]").check()
    layers.click()
    assert page.evaluate(
        "card.options.modelWind && !card.options.particles && card.options.streamlines"
    )
    page.clock.run_for(100)
    stream_frame = canvas.evaluate("c=>c.toDataURL()")
    page.clock.run_for(120)
    assert canvas.evaluate("c=>c.toDataURL()") != stream_frame
    layers.click()
    page.locator("[data-layer=particles]").check()
    layers.click()
    assert not page.evaluate("card.options.streamlines")
    page.locator("[data-action=model-toggle]").click()
    assert page.locator(".model-hours").bounding_box()["y"] < 720
    page.locator('[data-hour="1"]').click()
    page.locator("[data-action=model-cell]").click()
    details = page.locator(".model-detail").inner_text()
    assert "Storm risk" in details and "Low visibility" in details and "Low cloud" in details
    assert "Freezing level 10007 ft" in details and "Hail" not in details
    assert page.locator(".model-shade").evaluate(
        "c=>c.getContext('2d').getImageData(75,60,1,1).data[3]>0"
    )
    page.locator('[data-hour="0"]').click()
    page.locator("[data-action=model-cell]").click()
    page.locator("[data-action=model-toggle]").click()
    page.emulate_media(reduced_motion="reduce")
    page.locator(".flow").first.wait_for()
    assert not canvas.count()
    page.emulate_media(reduced_motion="no-preference")
    canvas.wait_for()
    page.locator("[data-action=follow]").click()
    assert "850 hPa" in page.locator(".tracker .model-follow").inner_text()
    assert page.evaluate("calls") == [
        dict(type="ha_airport_traffic_za/weather_grid", source="FACT", icao="FACT")
    ]
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.evaluate("card.remove()")
    assert page.evaluate("card.windFrame===null")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [360, 1280])
def test_interactive_forecast_and_auto_winds(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 760})
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.grids=0;
        const hour=Math.floor(Date.now()/3600000)*3600;
        h.callWS=async m=>{
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          grids++;
          return {retry:1800,spacing:24,frames:Array.from({length:13},(_,i)=>({
            time:hour+i*3600,cells:Array.from({length:25},(_,j)=>[
              0,42,12,30,{temp:24-i,prob:10*i%100,day:i<5?1:0,gust:35,code:1,vis:4000,
              z850:1500,dir850:38,speed850:28,z700:3048,dir700:218,speed700:40,
              elevation:i===4?1700:40}
            ])
          })).filter((f,i)=>i!==9)};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator(".outlook-button").click()
    assert page.locator(".trends svg").count() == 3
    assert "Sunset between 18:00 and 19:00" in page.locator(".day-change").inner_text()
    compare = page.locator(".wx-compare")
    assert "Observed" in compare.inner_text() and "Model" in compare.inner_text()
    assert "Wind directions differ" in compare.inner_text()
    assert "Most headwind · RWY" in page.locator(".outlook .alignment").inner_text()
    page.locator("[data-action=forecast-span]").click()
    assert page.locator(".outlook-hour").count() == 13
    assert page.locator("[data-offset='9']").is_disabled()
    page.locator("[data-offset='12']").click()
    assert "02:00 SAST tomorrow" in page.locator(".model-legend").inner_text()
    assert page.locator("[data-hour='12']").get_attribute("aria-pressed") == "true"
    page.locator("[data-hour='0']").click()
    assert page.locator(".outlook-strip").evaluate("s=>s.scrollLeft<2")
    page.locator("[data-hour='11']").click()
    assert page.locator(".outlook-strip").evaluate("""s=>{
      const r=s.querySelector('[aria-pressed=true]').getBoundingClientRect(),p=s.getBoundingClientRect();
      return r.left>=p.left-1 && r.right<=p.right+1 && s.scrollLeft>0;
    }""")
    page.locator("[data-action=forecast-span]").click()
    assert page.evaluate("card.modelHour===6 && card.horizon===6")
    page.locator("[data-hour='0']").click()
    page.locator("[data-action=show-layers]").click()
    menu = page.locator(".layers")
    assert 0 <= menu.bounding_box()["y"] < 760
    select = page.locator("[data-wind-level]")
    select.select_option("700")
    assert (
        page.locator(".flow")
        .first.evaluate("p=>p.parentNode.getAttribute('transform')")
        .startswith("rotate(398)")
    )
    select.select_option("850")
    page.locator("[data-layer=modelRisk]").check()
    assert page.locator(".model-risk").count() > 0
    assert page.evaluate("""()=> {
      const map=card.shadowRoot;
      const boxes=[...map.querySelectorAll('.target .tag rect')].map(t=>t.getBoundingClientRect());
      return boxes.length>0 && [...map.querySelectorAll('.model-risk rect')].every(r=>{
        const a=r.getBoundingClientRect();
        return boxes.every(b=>a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top);
      });
    }""")
    layers = page.get_by_label("Radar layers and colour key")
    layers.click()
    page.locator("[data-hour='4']").click()
    assert not page.locator(".flow").count()
    assert "unavailable" in page.locator(".wind-altitude").inner_text()
    assert page.locator("[data-action=surface-wind]").is_visible()
    page.locator("[data-action=model-cell]").click()
    assert "850 hPa · unavailable" in page.locator(".model-detail").inner_text()
    page.locator("[data-hour='0']").click()
    assert "850 hPa · ~4921 ft MSL" in page.locator(".model-detail").inner_text()
    page.locator("[data-action=model-cell]").click()
    page.get_by_label("Fullscreen radar").click()
    page.get_by_label("Exit fullscreen").wait_for()
    page.locator("[data-hour='6']").click()
    page.locator('.wx-hud .outlook-hour[data-offset="6"][aria-pressed="true"]').wait_for()
    assert page.locator(".outlook-strip").evaluate("""s=>{
      const r=s.querySelector('[aria-pressed=true]').getBoundingClientRect(),p=s.getBoundingClientRect();
      return r.left>=p.left-1 && r.right<=p.right+1 && s.scrollLeft>0;
    }""")
    page.locator("[data-offset='0']").click()
    assert page.evaluate("card.modelHour===0")
    page.get_by_label("Exit fullscreen").click()
    layers.click()
    page.locator("[data-layer=particles]").check()
    select.select_option("auto")
    page.locator("[data-remember]").check()
    layers.click()
    assert "Auto · Surface" in page.locator(".wind-altitude").inner_text()
    page.locator("[data-action=model-toggle]").click()
    page.locator(".outlook-button").click()
    page.locator("[data-action=follow]").click()
    assert "Auto · 850 hPa" in page.locator(".wind-altitude").inner_text()
    assert page.locator(".wind-particles").count() == 1
    assert "headwind 28 kt" in page.locator(".tracker .model-follow").inner_text()
    assert "Direct estimate" in page.locator(".airport-progress").inner_text()
    assert "Projected +60s" in page.locator(".ahead").inner_text()
    assert "Forecast at that location" in page.locator(".ahead").inner_text()
    page.locator(".outlook-button").click()
    page.locator("[data-offset='1']").click()
    assert "Select Now" in page.locator(".tracker .weather-note").inner_text()
    page.locator("[data-offset='0']").click()
    assert not page.locator(".tracker .weather-note").count()
    assert "headwind 28 kt" in page.locator(".tracker .model-follow").inner_text()
    page.locator(".outlook-button").click()
    page.clock.fast_forward(20000)
    assert not page.locator(".ahead").count()
    page.evaluate("""()=>{
      const point=card.session.points.at(-1);
      card.replay={index:0,points:[{...point,alt:10000},{...point,alt:10000,uncertain:true}]};
      card.render();
    }""")
    assert "700 hPa" in page.locator(".wind-altitude").inner_text()
    assert "tailwind 40 kt" in page.locator(".tracker .model-follow").inner_text()
    page.get_by_label("Next report").click()
    assert "Surface" in page.locator(".wind-altitude").inner_text()
    assert "tailwind" not in page.locator(".tracker .model-follow").inner_text()
    assert page.evaluate("grids===1")
    page.evaluate("card.setConfig(card.config)")
    assert page.evaluate("card.windLevel==='auto' && card.options.particles")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [360, 1366])
def test_timed_graph_replay_across_weather_hours(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 800})
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.grids=0;
        const hour=Math.floor(Date.now()/3600000)*3600;
        h.callWS=async m=>{
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          grids++;
          return {retry:3600,spacing:24,frames:[-1,0].map(i=>({
            time:hour+i*3600,cells:Array.from({length:25},()=>[
              0,42,12,30,{gust:35,code:1,vis:4000,low:90,
              z850:1500,dir850:38,speed850:28,z700:3048,dir700:218,speed700:40,
              elevation:40}
            ])
          }))};
        };
        card.setConfig({entity:"sensor.cpt_airborne",modelWind:true,modelRisk:true,vectors:true});
        card.hass=h;
        window.hour=hour*1000;
    }""",
        snapshot(),
    )
    page.locator(".model-risk").first.wait_for(state="attached")
    page.locator("[data-action=follow]").click()
    page.get_by_label("Fullscreen radar").click()
    countdown = page.locator(".compact-follow [data-countdown]")
    before = countdown.inner_text()
    assert "Radar in" in before
    page.clock.fast_forward(21000)
    assert countdown.inner_text() != before
    assert "Prediction expired" in page.locator(".compact-follow").inner_text()
    page.get_by_label("Exit fullscreen").click()
    page.evaluate("""()=>{
      card.windLevel="auto";
      const point=card.session.points[0];
      card.session.points=[
        {...point,time:hour-60000,x:5,alt:10000,speed:240},
        {...point,time:hour+60000,x:4,alt:5000,speed:180,track:90},
        {...point,time:point.time,x:3,alt:900,speed:150,gap:true}
      ];
      card.render();
    }""")
    assert page.locator(".tracker .wind-line svg").count() == 3
    assert page.locator(".tracker .flight-event").count() == 2
    assert "Speed change" in page.locator(".progress").inner_text()
    graph = page.locator('.tracker [data-chart="alt"]')
    graph.click(position={"x": 2, "y": 12})
    assert page.evaluate("card.replay.index===0 && card.view[0]===5")
    assert "Replay model · 13:00" in page.locator(".model-legend").inner_text()
    assert "700 hPa" in page.locator(".tracker .nearest").inner_text()
    assert "tailwind 40 kt" in page.locator(".tracker").inner_text()
    speed = page.locator('.tracker [data-chart="speed"]')
    speed.press("ArrowRight")
    assert "Replay model · 14:00" in page.locator(".model-legend").inner_text()
    assert page.locator(".tracker .route-weather button").count() >= 2
    assert graph.get_attribute("aria-valuenow") == "2"
    assert "850 hPa" in page.locator(".tracker .nearest").inner_text()
    assert page.locator(".series .significant").count() == 2
    assert "2m 0s" in page.locator(".report-gap").inner_text()
    speed.press("Home")
    page.locator("[data-action=timed]").click()
    page.locator("[data-action=smooth]").click()
    page.locator("[data-action=play-follow]").click()
    page.clock.fast_forward(2100)
    assert page.evaluate("card.replay.index===1 && card.replay.playing")
    assert "Coverage gap · 34m 58s" in page.locator(".report-gap").inner_text()
    assert "Estimated motion" not in page.locator(".replay-mark").inner_text()
    page.clock.fast_forward(4000)
    assert page.evaluate("card.replay.index===1")
    page.clock.fast_forward(32000)
    assert page.evaluate("card.replay.index===2 && !card.replay.playing")
    assert "Coverage gap · 34m 58s" in page.locator(".report-gap").inner_text()
    assert not page.locator(".series .significant,.tracker .nearest").count()
    page.get_by_label("Fullscreen radar").click()
    page.locator(".compact-follow [data-action=overview]").click()
    page.get_by_text("Show instruments").click()
    slider = page.locator(".compact-follow [data-timeline]")
    y = slider.bounding_box()["y"]
    toggle = page.locator(".compact-follow .weather-toggle")
    toggle.click()
    assert not page.locator(".compact-follow .wind-line").count()
    toggle.click()
    assert page.locator(".compact-follow .wind-line").count() == 3
    page.locator(".compact-follow [data-action=previous]").click()
    assert abs(slider.bounding_box()["y"] - y) < 1
    assert page.evaluate("""()=>{
      const panel=card.shadowRoot.querySelector('.wx-hud').getBoundingClientRect();
      return [...card.shadowRoot.querySelectorAll('.model-risk')].every(label=>{
        const a=label.getBoundingClientRect();
        return getComputedStyle(label).visibility==="hidden" || a.left>=panel.right ||
          a.right<=panel.left || a.top>=panel.bottom || a.bottom<=panel.top;
      });
    }""")
    page.locator('.compact-follow [data-chart="speed"]').click(position={"x": 1, "y": 12})
    assert page.evaluate("card.replay.index===0 && grids===1")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1200])
def test_outlook_periods(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        window.grids=0;
        h.callWS=async m=>{
          if(!m.type.endsWith("/weather_grid"))return {watches:[]};
          grids++;
          return {retry:3600,spacing:24,frames:Array.from({length:13},(_,i)=>({
            time:Math.floor(Date.now()/3600000)*3600+i*3600,
            cells:Array.from({length:25},()=>[
              i===3?2:0,42,i===3?26:12,30,{gust:i===3?35:12,
              code:i===3?95:i===5?61:1,vis:i<=1?3000:i===2?null:i===7?15000:9000,
              low:i>=9 && i<=11?95:20}
            ])
          })).filter((_,i)=>i!==4)};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator(".outlook-button").click()
    page.locator(".trend-toggle").click()
    assert not page.locator(".trends").count()
    page.locator("[data-action=forecast-span]").click()
    assert "Min visibility 3" in page.locator(".extremes").inner_text()
    assert "Peak gust 35" in page.locator(".extremes").inner_text()
    page.locator(".change-panel summary").click()
    assert page.locator(".cross-charts svg:not(.wind-comparison)").count() == 2
    assert page.locator(".cross-charts svg.wind-comparison").count() == 2
    page.locator('[data-runway-hour="3"]').first.click()
    assert "26 kt" in page.locator(".runway-readout").inner_text()
    assert page.locator(".runway-readout .runway-wind").count() == 4
    assert page.locator('[data-runway-hour="4"]:disabled').count() == 2
    assert "Gust " in page.locator('[data-change="3"]').inner_text()
    assert page.locator(".change-panel").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    assert "Visibility 9 km → 15 km" in page.locator('[data-change="7"]').inner_text()
    assert "Wind +14 kt" in page.locator('[data-change="3"]').inner_text()
    assert not page.locator('[data-change="5"]').count()
    page.locator('[data-change="3"]').click()
    assert page.locator('[data-hour="3"]').get_attribute("class") == "change-hour"
    assert page.evaluate("card.modelHour===3")
    strip = page.locator(".risk-strip")
    assert strip.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert "14:00–15:00" in strip.inner_text()
    assert not strip.locator('[data-period="2"],[data-period="4"]').count()
    assert "Gusts" in strip.locator(".storm").inner_text()
    assert "Strong wind" in strip.locator(".storm").inner_text()
    assert "Rain" in strip.locator(".wet").inner_text()
    assert "23:00–01:00" in strip.inner_text()
    strip.locator('[data-period="9"]').click()
    assert page.evaluate("card.modelHour===9")
    assert page.locator('[data-offset="9"]').get_attribute("aria-pressed") == "true"
    assert (
        page.locator('[data-hour="12"]').bounding_box()["y"]
        == page.locator('[data-hour="11"]').bounding_box()["y"]
    )
    strip.locator('[data-period="12"]').click()
    assert "Improving" in strip.locator('[aria-pressed="true"]').inner_text()
    assert "02:00 SAST tomorrow" in page.locator(".model-legend").inner_text()
    assert page.evaluate("grids===1 && document.documentElement.scrollWidth<=innerWidth")
    assert not errors
    page.close()


def test_startup_grace_and_daily_shortcut(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      card.setConfig({entity:"sensor.cpt_airborne"});
      card.hass={...h,states:{}};
    }""",
        snapshot(),
    )
    loc = page.locator
    assert "Connecting to airport" in page.evaluate("card.shell.innerText")
    page.clock.fast_forward(46000)
    assert "Airport unavailable" in page.evaluate("card.shell.innerText")
    page.evaluate(
        """h=>{
      const time=Date.now()-20000;
      h.callWS=async m=>{
        if (m.until_minute===1440 && m.from_minute===0) return {frames:[{time,planes:[
          {id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
          airline:"Example Air",time,runway_hint:"01",track:345,alt:3000,speed:190}]}]};
        return {};
      };
      card.hass=h;
    }""",
        snapshot(),
    )
    loc("[data-action=daily]").click()
    page.wait_for_function("card.replay?.queue?.length===1 && card.replay.playing")
    assert page.evaluate(
        """async path=>{
      const {engineVoice}=await import(path+"/cinema.js");
      const voices=["B789","B738","A320","E190","AT76"].map(type=>engineVoice({type})[0]);
      return new Set(voices).size===5;
    }""",
        CARD_PATH,
    )
    assert not errors
    page.close()


def test_dedicated_dashboard_upgrade_guard(browser):
    page, errors = open_dashboard(browser, 960)
    state = snapshot()
    state["states"]["sensor.cpt_airborne"]["attributes"]["integration_version"] = "90.0.1"
    setup = """h=>{
       window.card=document.querySelector("airport-traffic-za");
       card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }"""
    page.evaluate("history.replaceState(null,'','/airport-traffic/0')")
    page.evaluate(setup, state)
    assert "Reloading" in page.locator(".version-notice").inner_text()
    page.locator(".quota").click()
    assert page.evaluate("!card.upgradeDue")
    page.evaluate("card.shadowRoot.activeElement?.blur()")
    page.clock.fast_forward(32000)
    assert page.evaluate("!!card.upgradeDue")
    page.route(
        "http://test.local/airport-traffic/0",
        lambda route: route.fulfill(content_type="text/html", body="<html>Updated</html>"),
    )
    state["states"]["sensor.cpt_airborne"]["attributes"]["integration_version"] = "90.0.2"
    page.evaluate(setup, state)
    assert "Reloading" in page.locator(".version-notice").inner_text()
    with page.expect_navigation(timeout=5000):
        page.clock.fast_forward(12000)
    assert page.evaluate("sessionStorage.getItem('airport-upgrade:90.0.2')") == "1"
    assert not errors
    page.close()


def test_upgrade_uses_versioned_modules(browser):
    """Existing browser caches may still hold ui.js without lastPosition."""
    manifest = json.loads((WWW.parent / "manifest.json").read_text(encoding="utf-8"))
    assert CARD_PATH == f"/{manifest['domain']}/{manifest['version']}"
    resources = set()
    page, errors = open_dashboard(browser, 960, requests=resources)
    for reload_page in (False, True):
        if reload_page:
            resources.clear()
            page.reload()
        assert page.evaluate("!!customElements.get('airport-traffic-za')")
        for module in (
            "ui",
            "airports",
            "library",
            "catalogue",
            "favourites",
            "weather",
            "rain",
            "model",
            "forecast",
            "wind",
            "scope",
            "runways",
            "navigation",
            "follow",
            "tracking",
            "aircraft",
            "map",
            "styles",
            "alerts",
            "editor",
        ):
            assert f"http://test.local{CARD_PATH}/{module}.js" in resources
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [300, 360, 420, 600, 768, 960, 1280])
def test_card(browser, width):
    page, errors = open_dashboard(browser, width)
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
    assert (
        page.locator("header img").evaluate("async el=>{await el.decode();return el.naturalWidth}")
        == 128
    )
    assert page.locator(".map image").get_attribute("href").endswith("/terrain/FACT.webp")

    def check_layout():
        assert (
            page.evaluate("""() => Array.from(card.shadowRoot.querySelectorAll(
          'ha-card, header, .quota, .budget, .stats, .scope, .row, .details, .weather, footer, nav, .extra, .journey, .journey button, .route-panel, .route, .journey-times'
        )).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)""")
            == []
        )

    check_layout()
    assert "183 / 500" in page.locator(".quota").inner_text()
    page.locator(".quota").click()
    assert "412 scheduled" in page.locator(".budget").inner_text()
    check_layout()
    page.locator(".quota").click()
    if __name__ == "__main__":
        target = ROOT / "docs" / ("mobile.png" if width == 360 else "radar.png")
        target.parent.mkdir(exist_ok=True)
        page.locator("airport-traffic-za").screenshot(path=target)
    page.locator("[data-action=detail]").click()
    assert "-720 ft/min" in page.locator(".extra").inner_text()
    page.locator("[data-action=metar]").click()
    assert "CAVOK" in page.locator(".report").inner_text()
    check_layout()
    if __name__ == "__main__" and width == 360:
        page.locator("airport-traffic-za").screenshot(path=ROOT / "docs" / "details.png")
    page.locator("[data-action=detail]").click()
    page.locator("[data-action=metar]").click()
    page.locator("[data-action=ground]").click()
    assert page.locator(".target").count() == 1
    assert "SAA336" in page.locator(".details").inner_text()
    page.locator("[data-action=air]").click()
    assert page.locator(".target").count() == 6
    page.locator("[data-action=overhead]").click()
    assert page.locator(".target").count() == 0
    assert "Clear the filter" in page.locator(".empty").inner_text()
    page.locator("[data-action=all]").click()
    page.locator("[data-action=labels]").click()
    assert page.locator(".target text").count() == 1
    page.locator("[data-action=labels]").click()
    page.locator("[data-action=expanded]").click()
    assert page.locator("main.expanded").count() == 1
    check_layout()
    page.locator("[data-action=expanded]").click()
    page.locator("[data-action=eta]").click()
    assert page.locator(".movement").count() == 3
    page.locator("[data-tab=traffic]").click()
    page.locator(".target[data-id='PH-BVO']").press("Enter")
    assert "KLM597" in page.locator(".details").inner_text()
    page.locator(".target").filter(has_text="KLM597").click()
    assert "KLM597" in page.locator(".details").inner_text()
    page.get_by_label("Zoom in").click()
    assert page.locator(".target").count() < 7
    page.get_by_label("Zoom out").click()
    page.locator("[data-tab=arrivals]").click()
    assert "14:39" in page.locator(".list").inner_text()
    assert "Calc. ETA" in page.locator(".list").inner_text()
    assert "Landed" in page.locator(".list").inner_text()
    check_layout()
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
    check_layout()
    # No paid board or browser network dependencies in free mode.
    assert not errors
    timing = {
        "entity_id": "sensor.cpt_matched_flights",
        "state": "3",
        "attributes": dict(
            airport_icao="FACT",
            za_sensor="matched_flights",
            source="www.capetown-airport.com",
            updated="2026-12-16T12:30:00Z",
            estimated_delay=7,
            arrivals=[
                dict(
                    flight="SA327",
                    airport="JNB",
                    scheduled="2026-12-16T12:18:00Z",
                    time="2026-12-16T12:39:00Z",
                    delay_min=21,
                    movement="approaching",
                ),
                dict(
                    flight="BA59",
                    airport="LHR",
                    scheduled="2026-12-16T12:49:00Z",
                    time="2026-12-16T12:44:00Z",
                    delay_min=-5,
                    movement="approaching",
                ),
                dict(
                    flight="SA336",
                    airport="JNB",
                    scheduled="2026-12-16T12:31:00Z",
                    time="2026-12-16T12:31:00Z",
                    delay_min=0,
                    movement="landed",
                ),
                dict(flight="4Z622", airport="GRJ", scheduled="2026-12-16T13:00:00Z"),
                dict(
                    flight="FA160", airport="DUR", scheduled="2026-12-16T13:20:00Z", cancelled=True
                ),
            ],
            departures=[],
        ),
    }
    from custom_components.ha_airport_traffic_za.timing import route_info

    attrs = timing["attributes"]
    attrs.update(places={}, home_airport="CPT")
    attrs["arrivals"][0].update(
        id="ZS-SZF",
        callsign="SAA327",
        reported_status="En Route - Delayed",
        duration_min=135,
        duration_source="scheduled",
    )
    attrs["departures"] = [
        dict(
            flight="FA160",
            airport="DUR",
            scheduled="2026-12-16T13:20:00Z",
            reported_status="Scheduled",
        )
    ]
    for direction in ("arrivals", "departures"):
        for r in attrs[direction]:
            route_info(r, "CPT", direction, attrs["places"])
    state["states"][timing["entity_id"]] = timing
    page.evaluate("h=>card.hass=h", state)
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-mode=timing]").click()
    board_text = page.locator(".list").inner_text()
    for label in [
        "21 min late",
        "5 min early",
        "On time",
        "14:18",
        "14:39",
        "Cancelled",
        "Scheduled",
    ]:
        assert label in board_text
    check_layout()
    if __name__ == "__main__" and width == 960:
        page.locator("airport-traffic-za").screenshot(path=ROOT / "docs" / "timetable.png")
    assert "Johannesburg" in board_text and "Cape Town" in board_text
    assert "South African Airways" in board_text and "2h 15m" in board_text
    assert "London Heathrow" in board_text and "Est. duration" in board_text
    if width == 960:
        search = page.get_by_role("searchbox")
        search.fill("Heathrow")
        assert page.locator(".journey").count() == 1
        assert "BA59" in page.locator(".list").inner_text()
        search.fill("SA327")
        assert page.locator(".target").count() == 1
        page.get_by_label("Clear search").click()
    if width >= 756:
        assert (
            page.locator("main").bounding_box()["height"]
            <= page.locator(".chart").bounding_box()["height"] + 2
        )
    assert page.locator(".journey img").evaluate_all(
        "async els=>{await Promise.all(els.map(e=>e.decode()));return els.every(e=>e.naturalWidth>0)}"
    )
    page.locator("[data-flight]").first.click()
    panel = page.locator(".route-panel")
    for label in [
        "O.R. Tambo International",
        "Scheduled duration",
        "ZS-SZF",
        "A320",
        "200 ft",
        "167 kt",
        "Show on radar",
    ]:
        assert label in panel.inner_text()
    check_layout()
    page.evaluate("h=>card.hass=h", state)
    assert panel.count() == 1
    if __name__ == "__main__" and width == 960:
        page.locator("airport-traffic-za").screenshot(path=ROOT / "docs" / "route.png")
    page.locator(".locate").click()
    assert "SAA327" in page.locator(".details").inner_text()
    assert "JNB → CPT" in page.locator(".details").inner_text()
    assert page.locator(".target.locked").get_attribute("data-id") == "ZS-SZF"
    page.locator("[data-tab=departures]").click()
    page.locator("[data-mode=timing]").click()
    route = page.locator(".route").inner_text()
    assert route.index("Cape Town") < route.index("Durban")
    page.locator("[data-flight]").first.click()
    assert not page.locator(".locate").count()
    page.locator("[data-tab=arrivals]").click()
    timing["state"] = "unavailable"
    page.evaluate("h=>card.hass=h", state)
    assert "Timetable unavailable" in page.locator(".list").inner_text()
    assert page.locator(".target").count() == 7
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
    assert page.locator("header img").count() == 1
    # Local catalogue thumbnails are the only additional HTML images.
    photos = page.locator("img:not(header img):not(.operator img):not(.profile-route img)")
    assert photos.count() == 7
    assert photos.evaluate_all(
        """(images, prefix) => images.every(img =>
          img.matches(".list-photo img") && img.src.startsWith(prefix) &&
          img.src.endsWith(".webp") && !img.hasAttribute("onerror"))""",
        f"http://test.local{CARD_PATH}/airframes/",
    )
    assert page.locator("img[src=x]").count() == 0
    assert "<img src=x" in page.locator(".list").inner_text()
    assert page.evaluate("card.trails.get('ZS-SZF').length") == 2
    attr["aircraft"] = [
        dict(attr["aircraft"][0], id=str(i), callsign=f"TEST{i}", east_km=i % 4, north_km=i % 5)
        for i in range(100)
    ]
    page.evaluate("h=>card.hass=h", state)
    assert page.locator(".target").count() == 100
    assert page.locator(".target text").count() <= 14
    page.locator(".traffic").last.click()
    assert page.locator(".locked").get_attribute("data-id") == "99"
    attr["aircraft"] = []
    page.evaluate("h=>card.hass=h", state)
    assert "No aircraft" in page.locator(".list").inner_text()
    state["states"]["sensor.cpt_airborne"]["state"] = "unavailable"
    page.evaluate("h=>card.hass=h", state)
    assert page.locator(".target").count() == 0
    assert "OFFLINE" in page.locator("header").inner_text()
    attr["rate_limited_until"] = "2099-12-17T21:15:00Z"
    page.evaluate("h=>card.hass=h", state)
    assert "RATE LIMIT" in page.locator("header").inner_text()
    assert "183 / 500" in page.locator(".quota.amber").inner_text()
    assert "23:15 SAST" in page.locator(".list").inner_text()
    assert page.locator(".target").count() == 0
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-mode=live]").click()
    assert "Radar rate limited" in page.locator(".list").inner_text()
    assert "14:39" not in page.locator(".list").inner_text()
    assert not errors
    page.close()


def watch_page(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    state["states"]["sensor.cpt_matched_flights"] = {
        "entity_id": "sensor.cpt_matched_flights",
        "state": "0",
        "attributes": dict(
            airport_icao="FACT",
            za_sensor="matched_flights",
            source="www.capetown-airport.com",
            home_airport="CPT",
            updated="2026-12-16T12:30:00Z",
            arrivals=[dict(flight="SA327", airport="JNB", scheduled="2026-12-16T13:00:00+00:00")],
            departures=[],
        ),
    }
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.requests=[];
      window.inbox={phones:[{id:"p",name:"My phone"}],watches:[]};
      h.callWS=async m=>{
        requests.push(m);
        if(m.action==="add") inbox.watches.push({...m,watch_id:"abc",phone_name:"My phone",
          flight:m.key.split("|").at(m.key.startsWith("traffic")?2:1),
          direction:m.key.split("|")[0],expires:"2026-12-16T16:00:00Z",sent:[]});
        if(m.action==="remove") inbox.watches=[];
        return inbox;
      };
      card.setConfig({entity:"sensor.cpt_airborne"});
      card.hass=h;
    }""",
        state,
    )
    return page, errors


@pytest.mark.parametrize("width", [320, 960])
def test_card_watch(browser, width):
    page, errors = watch_page(browser, width)
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-mode=timing]").click()
    page.locator("[data-flight]").click()
    page.locator(".journey .watch").click()
    assert "Watch SA327" in page.locator("dialog").inner_text()
    assert page.locator("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
    page.locator("select[name=minutes]").select_option("30")
    page.locator("input[value=reported]").check()
    page.locator(".confirm").click()
    assert page.evaluate("requests.at(-1)") == dict(
        type="ha_airport_traffic_za/watches",
        action="add",
        icao="FACT",
        phone="p",
        key="arrivals|SA327|2026-12-16T13:00:00+00:00",
        events=["delay", "reported"],
        minutes=30,
    )
    assert "Flight watch saved" in page.locator("dialog").inner_text()
    page.keyboard.press("Escape")
    page.locator("dialog").wait_for(state="detached")
    page.locator(".watch-list").click()
    page.locator("[data-remove]").click()
    assert page.evaluate("requests.at(-1).watch_id") == "abc"
    page.locator(".dismiss").click()
    page.locator("dialog").wait_for(state="detached")
    page.locator("[data-tab=traffic]").click()
    page.locator(".chart .watch").click()
    assert page.locator("input[value=landed]").is_checked()
    page.locator("input[value=landed]").uncheck()
    page.locator(".confirm").click()
    assert "Select at least" in page.locator(".alert-error").inner_text()
    page.locator("input[value=overhead]").check()
    page.locator(".confirm").click()
    assert page.evaluate("requests.at(-1).key") == "traffic|ZS-SZF|SAA327"
    assert page.evaluate("requests.at(-1).events") == ["overhead"]
    page.locator(".dismiss").click()
    page.locator("dialog").wait_for(state="detached")
    page.evaluate("()=>{inbox.phones=[];inbox.watches=[]}")
    page.locator(".chart .watch").click()
    assert "No phone available" in page.locator("dialog").inner_text()
    assert not page.locator(".confirm").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1100])
def test_tracking(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    planes = attrs["aircraft"]
    planes[0].update(approach="final", booking_code="SA327", airline="South African Airways")
    # Keep the silhouette search fixture plausible. Conflicting reports
    # intentionally share the generic marker, tested separately below.
    planes[1].update(aircraft_type="R44", speed_kt=95)
    planes[3].update(aircraft_type="C172", speed_kt=115)
    page.evaluate(
        """hass => {
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass=hass;
        }""",
        state,
    )
    search = page.get_by_role("searchbox")
    assert "Next in" in page.locator(".freshness").inner_text()
    assert "Final approach" in page.locator(".traffic").first.inner_text()
    assert (
        len(
            set(page.locator(".target .jet").evaluate_all("els=>els.map(el=>el.getAttribute('d'))"))
        )
        >= 4
    )
    for query in ("SA 327", "saa327", "South African", "zs szf", "helicopter", "C172"):
        search.fill(query)
        assert page.locator(".traffic").count() == page.locator(".target").count() == 1
        assert search.evaluate("el=>el===el.getRootNode().activeElement")
    search.fill("<b>missing</b>")
    assert "No matching flights" in page.locator(".list").inner_text()
    page.get_by_label("Clear search").click()
    assert page.locator(".target").count() == 7
    old = planes.pop(0)
    attrs["last_seen"] = [old]
    state["states"]["sensor.cpt_live_arrivals"]["attributes"]["arrivals"].pop(0)
    page.evaluate("hass=>card.hass=hass", state)
    assert "Landing unconfirmed" in page.locator(".chart .history").inner_text()
    assert not page.locator(".chart .watch").count()
    assert page.locator(".traffic").count() == 6
    page.locator("[data-tab=arrivals]").click()
    search.fill("SA327")
    assert "Last seen" in page.locator(".list").inner_text()
    assert not page.locator(".movement").count()
    page.locator(".list .history").click()
    assert page.locator(".locked").get_attribute("data-id") == old["id"]
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    page.clock.fast_forward(901000)
    assert not page.locator(".history").count()
    assert "Overdue" in page.locator(".freshness").inner_text()
    assert not errors
    page.close()


def test_local_assets():
    from custom_components.ha_airport_traffic_za.const import AIRPORTS

    runways = json.loads((WWW / "runways.js").read_text().split("export default ")[1].strip(";\n"))
    assert set(runways) == set(AIRPORTS)
    for code, ends in runways.items():
        apt = AIRPORTS[code]
        assert ends
        for a, x, y, b, u, v, width in ends:
            assert a and b and a != b and width > 0
            assert 0.004 < math.hypot(x - u, y - v) < 0.06
            for lon, lat in ((x, y), (u, v)):
                assert math.hypot(lon - apt.lon, lat - apt.lat) < 0.06
    terrain = WWW / "terrain"
    assert {p.stem for p in terrain.glob("*.webp")} == set(AIRPORTS)
    for airport in AIRPORTS:
        data = (terrain / f"{airport}.webp").read_bytes()
        assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    for size, name in [(128, "www/icon.png"), (256, "brand/icon.png"), (512, "brand/icon@2x.png")]:
        data = (WWW.parent / name).read_bytes()
        assert data[16:24] == size.to_bytes(4, "big") * 2


@pytest.mark.parametrize("width", [320, 460])
def test_visual_editor(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    state["states"]["sensor.johannesburg_radar"] = {
        "entity_id": "sensor.johannesburg_radar",
        "state": "0",
        "attributes": {
            **state["states"]["sensor.cpt_airborne"]["attributes"],
            "airport_icao": "FAOR",
            "airport": "O.R. Tambo International",
            "iata": "JNB",
            "aircraft": [],
            "centre": [-26.14, 28.24],
            "airport_position": [-26.14, 28.24],
        },
    }
    page.evaluate(
        """hass=>{
        window.hass=hass;
        window.Card=customElements.get("airport-traffic-za");
        window.card=document.querySelector("airport-traffic-za");
        window.editor=Card.getConfigElement();
        window.changed=[];
        document.body.style="margin:0;background:#fff";
        document.body.prepend(editor);
        document.body.addEventListener("config-changed",event=>{
          if(!event.composed||!event.bubbles)throw Error("Editor event did not propagate");
          changed.push(event.detail.config);
          editor.setConfig(event.detail.config);
          card.setConfig(event.detail.config);
        });
        window.original=Object.freeze({
           type:"custom:airport-traffic-za",...Card.getStubConfig(hass),
           grid_options:{columns:12},visibility:[{condition:"screen",media_query:"(min-width: 300px)"}]
        });
        card.hass=hass;
        card.setConfig(original);
        editor.setConfig(original);
        editor.hass=hass;
    }""",
        state,
    )
    editor = page.locator("airport-traffic-za-editor")
    select = editor.locator("[name=entity]")
    assert select.input_value() == "sensor.cpt_airborne"
    assert len(select.locator("option").all()) == 2
    assert "Cape Town International" in select.inner_text()
    assert "O.R. Tambo" in select.inner_text()
    assert (
        page.evaluate("Card.getStubConfig(hass,['sensor.johannesburg_radar']).entity")
        == "sensor.johannesburg_radar"
    )
    assert (
        page.evaluate(
            "window.customCards.find(c=>c.type==='airport-traffic-za').getEntitySuggestion(hass,'sensor.cpt_temperature')"
        )
        is None
    )
    assert page.evaluate("changed.length") == 0
    assert editor.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    if __name__ == "__main__" and width == 460:
        editor.screenshot(path=ROOT / "docs" / "editor.png")
    select.select_option("sensor.johannesburg_radar")
    assert "O.R. Tambo" in page.locator("header").inner_text()
    assert page.locator(".target").count() == 0
    select.select_option("sensor.cpt_airborne")
    editor.locator("[name=title]").fill("Kitchen <radar>")
    assert "Kitchen <radar>" in page.locator("header").inner_text()
    assert page.locator("header radar").count() == 0
    editor.locator("[name=default_tab]").select_option("arrivals")
    assert "14:39" in page.locator(".list").inner_text()
    editor.locator("[name=zoom]").select_option("2")
    assert "20 km" in page.locator(".range").inner_text()
    editor.locator("[name=stacked]").select_option("stacked")
    for option in ("terrain", "rings", "labels", "trails", "stats", "weather", "links", "details"):
        editor.locator(f"[name={option}]").click()
    assert page.locator("main.expanded").count() == 1
    assert page.locator(".map image,.stats,.weather,.links").count() == 0
    assert page.locator(".target text").count() == 1
    assert page.locator(".extra").count() == 1
    for key in ("altitudes", "headings", "vectors"):
        editor.locator(f"[name={key}]").check()
        assert page.evaluate(f"changed.at(-1).{key}")
    assert page.locator(".heading").count() > 0
    assert page.evaluate("card.trails.size") == 0
    assert page.locator(".rings circle").count() == 0
    assert page.locator(".extension").count() == 2
    editor.locator("[name=extensions]").click()
    assert page.locator(".extension").count() == 0
    assert page.locator(".runway").count() == 2
    editor.locator("summary").click()
    editor.locator("[name=colour_selected]").evaluate("""el=>{
        el.value='#d692ff';el.dispatchEvent(new Event('change',{bubbles:true}))
    }""")
    assert page.locator(".locked .jet").get_attribute("fill") == "#d692ff"
    page.evaluate("""()=>{
        window.saved=JSON.parse(JSON.stringify(changed.at(-1)));
        editor.remove();
        window.editor=Card.getConfigElement();
        document.body.prepend(editor);
        editor.hass=hass;
        editor.setConfig(saved);
        card.setConfig(saved);
    }""")
    assert editor.locator("[name=zoom]").input_value() == "2"
    assert editor.locator("[name=colour_selected]").input_value() == "#d692ff"
    assert not editor.locator("[name=weather]").is_checked()
    assert page.locator(".weather").count() == 0
    editor.get_by_text("Reset display settings").click()
    assert page.evaluate("JSON.stringify(changed.at(-1))===JSON.stringify(original)")
    assert page.locator(".weather").count() == 1
    assert not page.locator(".heading,.vector,.alt").count()
    assert page.locator(".target").count() == 7
    page.evaluate("editor.hass={states:{}}")
    assert select.is_disabled()
    assert "Devices & services" in editor.locator(".status").inner_text()
    page.evaluate("editor.hass=hass")
    assert select.input_value() == "sensor.cpt_airborne"
    page.evaluate("editor.setConfig({...original,entity:'sensor.deleted'})")
    assert "Saved airport unavailable" in select.inner_text()
    page.evaluate("editor.setConfig(Card.getStubConfig({states:{}}));card.setConfig({})")
    assert "Choose an airport" in page.locator("ha-card").inner_text()
    select.select_option("sensor.cpt_airborne")
    assert page.locator(".target").count() == 7
    assert not errors
    page.close()


def test_editor_radar_outage(browser):
    """The airport is still selectable before the very first successful poll."""
    page, errors = open_dashboard(browser, 460)
    online = snapshot()
    entity = "sensor.cpt_airborne"
    radar = online["states"][entity]
    offline = snapshot()
    offline["states"][entity] = {
        "entity_id": entity,
        "state": "unavailable",
        "attributes": {
            k: radar["attributes"][k] for k in ("airport_icao", "za_sensor", "airport", "iata")
        },
    }
    page.evaluate(
        """hass=>{
        const Card=customElements.get('airport-traffic-za');
        window.card=document.querySelector('airport-traffic-za');
        window.editor=Card.getConfigElement();
        document.body.prepend(editor);
        window.changes=0;
        editor.addEventListener('config-changed',()=>changes++);
        const config=Card.getStubConfig(hass);
        editor.setConfig(config);
        card.setConfig(config);
        editor.hass=card.hass=hass;
    }""",
        offline,
    )
    select = page.locator("airport-traffic-za-editor [name=entity]")
    for hass in (offline, online, offline, online):
        page.evaluate("hass=>{editor.hass=card.hass=hass}", hass)
        assert select.is_enabled()
        assert select.input_value() == entity
        assert "Cape Town International (CPT / FACT)" in select.inner_text()
        assert ("Offline" in select.inner_text()) == (hass is offline)
        assert "Cape Town International" in page.locator("header").inner_text()
        assert ("OFFLINE" in page.locator("header").inner_text()) == (hass is offline)
        assert page.locator(".target").count() == (0 if hass is offline else 7)
        assert "21" in page.locator(".weather").inner_text()
        assert page.evaluate("changes") == 0
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1100])
def test_navigation(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    state["config"] = {"latitude": -33.99, "longitude": 18.64}
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass=h;
    }""",
        state,
    )
    assert page.locator(".rings circle").count() == 4
    assert not page.locator(".home").count()
    layers = page.locator("[data-action=layers]")
    layers.click()
    layer_width = page.locator(".layers").bounding_box()["width"]
    page.locator("[data-layer=vectors]").check()
    assert page.locator(".layers").bounding_box()["width"] == layer_width
    page.locator("[data-layer=vectors]").uncheck()
    page.locator("[data-layer=home]").check()
    assert page.locator(".home").count() == 1
    page.locator("[data-layer=runways]").uncheck()
    assert not page.locator(".runway,.extension").count()
    assert page.locator(".rings circle").count() == 4
    page.locator("[data-layer=runways]").check()
    layers.click()
    box = page.locator(".map").bounding_box()
    x, y = box["x"] + box["width"] * 0.28, box["y"] + box["height"] * 0.59
    page.mouse.move(x, y)
    # Browser wheel input also tests Chromium's hit testing across the shadow DOM.
    page.mouse.wheel(0, -100)
    page.wait_for_function("card.zoom===2")
    assert page.evaluate("card.view[0]") < 0
    page.get_by_label("Reset zoom").click()
    assert page.evaluate("card.view") == [0, 0]
    page.get_by_label("Zoom in").click()
    page.get_by_label("Zoom in").click()
    assert sorted(page.locator(".runway-ends text").all_text_contents()) == ["01", "16", "19", "34"]
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 30, y + 14, steps=4)
    page.mouse.up()
    assert page.evaluate("card.view[0]<0 && card.view[1]>0")
    page.locator("[data-action=follow]").click()
    assert page.locator(".locked").get_attribute("transform") == "translate(300.00,250.00)"
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    attrs["aircraft"][0]["east_km"] = 4
    page.evaluate("h=>card.hass=h", state)
    assert page.evaluate("card.view") == [4, -8]
    assert page.locator(".locked").get_attribute("transform") == "translate(300.00,250.00)"
    attrs["last_seen"] = [attrs["aircraft"].pop(0)]
    page.evaluate("h=>card.hass=h", state)
    assert not page.evaluate("card.follow")
    page.evaluate(
        """()=>{
        window.redraws=0;
        const observer=new MutationObserver(records=>window.redraws += records.length);
        observer.observe(card.shadowRoot.querySelector("ha-card"), {childList:true});
    }"""
    )
    page.get_by_label("Fullscreen radar").click()
    page.get_by_label("Exit fullscreen").wait_for()
    assert not page.locator("aside").is_visible()
    assert page.locator(".scope").bounding_box()["height"] >= 1098
    assert page.evaluate("window.redraws") == 1
    page.get_by_label("Exit fullscreen").click()
    page.get_by_label("Fullscreen radar").wait_for()
    page.locator("aside").wait_for()
    assert page.evaluate("window.redraws") == 2
    page.evaluate("()=>{card.requestFullscreen=async()=>{throw Error('embedded')}}")
    page.get_by_label("Fullscreen radar").click()
    page.get_by_label("Exit fullscreen").wait_for()
    assert page.locator(".scope").bounding_box()["height"] >= 1098
    page.keyboard.press("Escape")
    page.locator("aside").wait_for()
    assert page.evaluate("window.redraws") == 4
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1100])
def test_smart_follow(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    state["user"] = {"id": "test"}
    sensor = state["states"]["sensor.cpt_airborne"]
    attrs = sensor["attributes"]
    attrs["integration_version"] = VERSION
    p = attrs["aircraft"][0]
    setup = """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',vectors:true});
        card.hass=h;
    }"""
    page.evaluate(setup, state)
    page.locator(".quota").click()
    assert f"Dashboard {VERSION} · Integration {VERSION}" in page.locator(".budget").inner_text()
    page.locator("[data-action=follow]").click()
    panel = page.locator(".tracker")
    assert "Likely approach" in panel.inner_text()
    assert "Tracking" in panel.inner_text()
    assert "Radar in" in panel.inner_text()
    assert "One reading" in panel.inner_text()
    assert "Tap a graph" not in panel.inner_text()
    assert page.evaluate("card.zoom") == 2
    assert not panel.locator(".series-grid").count()
    assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth")
    page.get_by_label("Zoom in").click()
    assert page.locator("[data-action=auto]").get_attribute("aria-pressed") == "false"

    def send():
        page.evaluate("h=>card.hass=h", state)
        assert not errors

    page.clock.fast_forward(210000)
    attrs["updated"] = p["observed"] = "2026-12-16T12:40:12Z"
    p.update(
        altitude_ft=1900,
        speed_kt=140,
        east_km=-4,
        north_km=-4,
        distance_km=5.66,
        track=110,
        approach="final",
    )
    send()
    send()
    assert page.evaluate("card.zoom") == 4
    assert "Final approach" in panel.inner_text()
    assert "2 reports" in panel.inner_text()
    assert panel.locator(".series circle").count() == 4
    assert panel.locator(".flight-profile circle").count() == 6
    assert "↓ 27 kt" in panel.inner_text()
    assert "140 – 167 kt" in panel.inner_text()
    dot = panel.locator(".series circle").first.bounding_box()
    assert abs(dot["width"] - dot["height"]) < 0.1
    assert page.locator('.vector circle[data-duration="30000"]').count() == 1
    assert page.locator(".cone").count() == 1
    assert page.locator(".horizon").count() == 2
    assert "Turn detected" in panel.inner_text()
    assert "Prediction expires in" in panel.inner_text()
    assert page.evaluate("card.view") == [-4, -4]
    page.locator("[data-action=auto]").click()
    assert page.locator("[data-action=auto]").get_attribute("aria-pressed") == "true"
    page.clock.fast_forward(32000)
    assert not page.locator(".vector").count()
    assert "Prediction expired" in panel.inner_text()
    page.evaluate("window.plot=card.shadowRoot.querySelector('.series')")
    page.clock.fast_forward(60000)
    assert "Awaiting refresh" in panel.inner_text()
    assert page.evaluate("plot.isConnected")
    attrs["aircraft"].pop(0)
    attrs["last_seen"] = [dict(p, outcome="Possible landing")]
    attrs["updated"] = "2026-12-16T12:41:44Z"
    send()
    assert "Signal lost" in panel.inner_text()
    assert panel.inner_text().count("until") == 1
    assert not page.evaluate("card.follow")
    assert page.locator(".locked.historical").count() == 1
    assert "Possible landing · Unconfirmed" in panel.inner_text()
    panel.locator("[data-action=lost-panel]").click()
    assert not panel.locator(".instruments").count()
    panel.locator("[data-action=lost-panel]").click()
    assert panel.locator(".instruments").is_visible()
    page.reload()
    page.evaluate(setup, state)
    assert "Signal lost" in panel.inner_text()
    assert "2 reports" in panel.inner_text()
    attrs["aircraft"].append(p)
    attrs["last_seen"] = []
    send()
    assert "Signal lost" in panel.inner_text()  # stale replay
    page.clock.fast_forward(210000)
    attrs["updated"] = p["observed"] = "2026-12-16T12:45:14Z"
    p.update(altitude_ft=3500, speed_kt=200, approach=None, vertical_fpm=600)
    send()
    assert "Contact restored" in panel.inner_text()
    assert "Climbing" in panel.inner_text()
    assert "↑" not in panel.locator(".series-grid").inner_text()
    assert page.evaluate("card.follow") == p["id"]
    assert page.locator(".series.alt path").get_attribute("d").count("M") == 1
    assert page.locator(".chart .timeline").count() == 1
    sensor["state"] = "unavailable"
    send()
    assert "Signal lost" in panel.inner_text()
    page.clock.fast_forward(901000)
    assert not panel.count()
    assert page.evaluate("sessionStorage.length") == 0
    assert not errors
    page.close()


@pytest.mark.parametrize("interval", [60, 210, 420])
def test_follow_refresh_cadence(browser, interval):
    page, errors = open_dashboard(browser, 1100)
    state = snapshot()
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    attrs["radar_interval_seconds"] = interval
    attrs["aircraft"][0].update(approach=None, movement="Airborne")
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',details:true});
        card.hass=h;
    }""",
        state,
    )
    page.locator("[data-action=follow]").click()
    for selector in (".tracker", ".extra", ".traffic.chosen"):
        assert "Descending" in page.locator(selector).inner_text()
    page.get_by_label("Fullscreen radar").click()
    page.get_by_label("Exit fullscreen").wait_for()
    page.clock.fast_forward((interval - 40) * 1000)
    assert "Awaiting refresh" in page.locator(".scope-info").inner_text()
    assert "Updating" in page.locator("[data-refresh]").text_content()
    page.clock.fast_forward(16000)
    assert "Delayed" in page.locator(".scope-info").inner_text()
    page.get_by_label("Exit fullscreen").click()
    assert "Radar refresh overdue" in page.locator(".tracker").inner_text()
    page.clock.fast_forward(135000)
    assert "Signal lost" in page.locator(".tracker").inner_text()
    assert not errors
    page.close()


def test_dashboard_version_recovery(browser):
    page, errors = open_dashboard(browser, 360)
    state = snapshot()
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    setup = """h=>{
        const card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass=h;
    }"""
    attrs["integration_version"] = VERSION
    page.evaluate(setup, state)
    page.evaluate("""()=>{
       const c=document.querySelector('airport-traffic-za');
       c.last[0].attributes.integration_version="different";
       c.tick();
    }""")
    assert "different" in page.locator(".version-notice").inner_text()
    page.locator("[data-action=follow]").click()
    with page.expect_navigation():
        page.get_by_role("button", name="Reload dashboard").click()
    attrs["integration_version"] = VERSION
    page.evaluate(setup, state)
    assert not page.locator(".version-notice").count()
    assert "Tracking" in page.locator(".tracker").inner_text()
    assert not errors
    page.close()


def test_missing_local_images(browser):
    page, errors = open_dashboard(browser, 960)
    failed = []

    def unavailable(route):
        failed.append(route.request.url)
        route.fulfill(status=404, body="")

    page.route("**/icon.png", unavailable)
    page.route("**/terrain/*.webp", unavailable)
    page.evaluate(
        """h=>{
        const card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass=h;
    }""",
        snapshot(),
    )
    page.locator("header > svg.icon").wait_for(timeout=3000)
    page.locator('.map [fill="#172e40"]').first.wait_for(state="attached", timeout=3000)
    page.locator("[data-action=follow]").click()
    assert page.locator(".map .locked").count() == 1
    assert not page.locator(".map image, header img").count()
    assert len(failed) <= 3
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 800, 1200])
def test_follow_replay(browser, width):
    """Replay uses sampled fixes, never mixing live aircraft or predicted positions."""
    resources = set()
    page, errors = open_dashboard(browser, width, requests=resources)
    state = snapshot()
    state["config"] = {"latitude": -33.981234, "longitude": 18.61}
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    plane = attrs["aircraft"][0]
    plane.update(
        altitude_ft=3200,
        speed_kt=120,
        east_km=10,
        north_km=0,
        distance_km=10,
        track=90,
        approach=None,
        latitude=-33.981234,
        longitude=18.7,
    )
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',vectors:true,home:true});
        card.hass=h;
    }""",
        state,
    )
    page.locator("[data-action=follow]").click()
    panel = page.locator(".tracker")
    assert "South African Airways" in panel.inner_text()
    assert "From home" in panel.inner_text()
    assert "90° E" in panel.inner_text()
    assert "-720 ft/min" in panel.inner_text()
    assert "14:44" in panel.locator("[data-edge]").inner_text()
    assert "in " in panel.locator("[data-edge]").inner_text()
    assert page.locator("svg.map [data-edge]").count() == 1
    assert page.locator(".uncertainty").count() == 1
    assert page.locator(".horizon").count() == 3
    assert not page.locator(".timeline").count()
    assert page.evaluate("!JSON.stringify(sessionStorage).includes('33.981234')")

    def send(x, altitude):
        page.clock.fast_forward(210000)
        plane.update(east_km=x, distance_km=x, altitude_ft=altitude)
        page.evaluate(
            """h=>{
            const a=h.states['sensor.cpt_airborne'].attributes;
            a.updated=a.aircraft[0].observed=new Date(Date.now()-2000).toISOString();
            card.hass=h;
        }""",
            state,
        )

    send(18, 4000)
    send(25, 2200)
    assert page.locator('.trail[stroke="#61f2d2"],.trail[stroke="#8acaff"]').evaluate_all(
        "els=>els.map(el=>el.getAttribute('stroke'))"
    ) == ["#61f2d2", "#8acaff"]
    assert page.evaluate(
        """()=>[...card.shadowRoot.querySelectorAll('main,.tracker,.timeline,.track-row')]
            .every(el=>el.scrollWidth<=el.clientWidth+1)"""
    )
    if width >= 756:
        assert panel.bounding_box()["x"] >= page.locator(".map").bounding_box()["width"] - 1
        assert panel.bounding_box()["y"] >= page.locator("aside").bounding_box()["y"]
    else:
        assert panel.bounding_box()["y"] > page.locator(".map").bounding_box()["y"]

    slider = page.get_by_role("slider", name="Recorded position")
    slider.scroll_into_view_if_needed()
    box = slider.bounding_box()
    page.mouse.move(box["x"] + box["width"] - 8, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=4)
    assert "4000ft" in "".join(page.locator("[data-sample]").inner_text().split())
    page.mouse.up()
    assert page.evaluate("!card.scrubbing && card.replay.index===1")
    slider.press("Home")
    assert page.evaluate("card.view") == [10, 0]
    assert "Replay · 1/3" in panel.inner_text()
    assert not page.locator(".vector,.trail,.details,.chart .watch").count()
    assert page.locator(".target").count() == 1
    slider.press("ArrowRight")
    assert "Replay · 2/3" in panel.inner_text()
    assert page.evaluate("card.view") == [18, 0]
    assert page.locator(".trail").count() == 1
    send(29, 1900)
    assert page.evaluate("card.session.points.length") == 4
    assert page.evaluate("card.view") == [18, 0]
    assert "Replay · 2/3" in panel.inner_text()
    assert page.locator(".replay-mark").is_visible()
    page.locator("[data-action=play-follow]").click()
    page.clock.fast_forward(2100)
    assert page.evaluate("card.view") == [25, 0]
    assert page.evaluate("!card.replay.playing")
    page.locator(".timeline [data-action=live-follow]").click()
    assert page.evaluate("card.view") == [29, 0]
    assert "4 reports" in panel.inner_text()
    assert page.locator(".details").is_visible()
    assert page.locator(".vector").count()
    page.get_by_label("Fullscreen radar").click()
    page.get_by_label("Exit fullscreen").wait_for()
    page.locator(".scope-info [data-action=play-follow]").click()
    page.locator(".scope-info [data-action=play-follow]").click()
    assert not page.evaluate("card.replay.playing")
    assert "Replay" in page.locator(".scope-info").inner_text()
    page.locator(".scope-info [data-action=live-follow]").click()
    assert "Tracking" in page.locator(".scope-info").inner_text()
    page.get_by_label("Exit fullscreen").click()
    page.get_by_label("Fullscreen radar").wait_for()
    state["states"]["sensor.cpt_airborne"]["state"] = "unavailable"
    page.evaluate("h=>card.hass=h", state)
    assert "Signal lost" in panel.inner_text()
    page.locator("[data-action=play-follow]").click()
    assert "Radar offline" in panel.inner_text()
    assert page.locator(".replay-mark").is_visible()
    assert not page.locator(".vector").count()
    page.locator(".tracker [data-action=stop-follow]").click()
    assert not page.locator(".tracker,.timeline,.replay-mark").count()
    assert not page.evaluate("card.replay || card.session")
    assert "Follow ended" in page.locator(".ended-flight").inner_text()
    page.locator("[data-action=dismiss-summary]").click()
    assert not page.locator(".ended-flight").count()
    assert all(u.startswith("http://test.local/") for u in resources)
    assert not errors
    page.close()


def test_follow_dashboard_scroll(browser):
    """A dashboard can scroll inside a shadow root, independently of the board."""
    page, errors = open_dashboard(browser, 1100)
    state = snapshot()
    page.evaluate(
        """h=>{
        const host = document.body.appendChild(document.createElement('div'));
        window.scroller = host.attachShadow({mode:'open'}).appendChild(document.createElement('div'));
        scroller.style.cssText='height:560px;overflow:auto';
        window.card = scroller.appendChild(document.querySelector('airport-traffic-za'));
        card.setConfig({entity:'sensor.cpt_airborne'});
        card.hass = h;
        window.shell = card.shadowRoot.querySelector('ha-card');
        scroller.scrollTop = 165;
    }""",
        state,
    )

    def check_position():
        assert page.evaluate("scroller.scrollTop") == 165
        assert page.evaluate("shell === card.shadowRoot.querySelector('ha-card')")

    check_position()
    for selector in (
        "[data-action=follow]",
        "[data-zoom='2']",
        "[data-action=auto]",
        "[data-action=detail]",
    ):
        page.locator(selector).evaluate("el=>el.click()")
        check_position()
    page.clock.fast_forward(50000)
    check_position()
    for exit_method in ("button", "browser", "embedded"):
        if exit_method == "embedded":
            page.evaluate("()=>{card.requestFullscreen=async()=>{throw Error('embedded')}}")
        assert page.get_by_label("Fullscreen radar").bounding_box()["y"] > 0
        page.get_by_label("Fullscreen radar").click()
        assert page.evaluate("card.beforeFullscreen.get(scroller)") == 165
        page.get_by_label("Exit fullscreen").wait_for()
        # Simulate the HA container collapsing while the map is in the top layer.
        page.evaluate("scroller.scrollTop = 0")
        if exit_method == "browser":
            page.evaluate("document.exitFullscreen()")
        elif exit_method == "embedded":
            page.keyboard.press("Escape")
        else:
            page.get_by_label("Exit fullscreen").click()
        page.get_by_label("Fullscreen radar").wait_for()
        check_position()
    state["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"][0]["altitude_ft"] = 2900
    page.evaluate("h=>card.hass=h", state)
    check_position()
    assert not errors
    page.close()


def test_follow_identity_and_cancel(browser):
    page, errors = open_dashboard(browser, 960)
    state = snapshot()
    p = state["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"][0]
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',trails:false});
        card.hass=h;
    }""",
        state,
    )
    for action in ("stop", "select", "identity", "account"):
        page.locator(".traffic").first.click()
        page.locator("[data-action=follow]").click()
        assert page.locator(".tracker").count()
        if action == "stop":
            page.locator(".tracker [data-action=stop-follow]").click()
        elif action == "select":
            page.locator(".traffic").nth(1).click()
        elif action == "identity":
            p["registration"] = "DIFFERENT"
            page.evaluate("h=>card.hass=h", state)
        else:
            state["user"] = {"id": "another-user"}
            page.evaluate("h=>card.hass=h", state)
        assert not page.locator(".tracker").count()
        assert not page.evaluate("card.follow")
    assert not errors
    page.close()


def test_categories(browser):
    page, errors = open_dashboard(browser, 960)
    state = snapshot()
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    p = attrs["aircraft"]
    p[1].update(aircraft_type="R44", east_km=-9, north_km=-8)
    p[2].update(aircraft_type="C172", uncertain=True, movement="Uncertain")
    attrs["last_seen"] = [dict(p[0], id="old", callsign="OLD")]
    state["states"]["sensor.cpt_matched_flights"] = dict(
        entity_id="sensor.cpt_matched_flights",
        state="1",
        attributes=dict(
            airport_icao="FACT",
            za_sensor="matched_flights",
            arrivals=[
                dict(
                    id=p[5]["id"],
                    callsign=p[5]["callsign"],
                    flight="FA612",
                    scheduled="t",
                    delay_min=21,
                )
            ],
            departures=[],
        ),
    )
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',colour_helicopter:'#ffff00',colour_selected:'bad'});
        h.callWS=async()=>({watches:[{key:"traffic|ZS-YAE|LNK845"}]});
        card.hass=h;
    }""",
        state,
    )
    assert page.locator(".leaders path").count() >= 1
    for key, colour in [
        ("ZS-FGB", "#ffff00"),
        ("ZS-YAE", "#cd9cff"),
        ("ZS-ZWA", "#ffab59"),
        ("ZS-SZF", "#64ffe1"),
    ]:
        assert page.locator(f".target[data-id='{key}'] .jet").get_attribute("fill") == colour
    select = page.locator(".category")
    for key, count in [
        ("commercial", 5),
        ("light", 1),
        ("helicopter", 1),
        ("approach", 2),
        ("departing", 1),
        ("watched", 1),
        ("history", 1),
    ]:
        select.select_option(key)
        assert page.locator(".target").count() == count, key
        if key == "light":
            assert "Uncertain" in page.locator(".list").inner_text()
            assert not page.locator(".chart .watch").count()
    assert page.locator(".historical .jet").get_attribute("fill") == "#a4b8cf"
    page.locator("[data-action=layers]").click()
    page.locator("[data-layer=history]").uncheck()
    assert select.input_value() == "all"
    assert not page.locator(".history").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [300, 1100])
def test_aircraft_profile(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    state["config"] = dict(latitude=-34, longitude=18.60)
    radar = state["states"]["sensor.cpt_airborne"]["attributes"]
    planes = radar["aircraft"]
    planes[0].update(
        aircraft_type="B789",
        airline="British Airways",
        operator="BAW",
        callsign="BAW45",
        booking_code="BA45",
        origin="LHR",
        destination="CPT",
        latitude=-33.9,
        longitude=18.60,
        track=360,
    )
    planes[1].update(callsign="N", aircraft_type="PA22", track=None, speed_kt=None)
    planes[2].update(uncertain=True, movement="Uncertain", altitude_ft=0, speed_kt=1)
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',details:true,trails:false});
        card.hass=h;
    }""",
        state,
    )
    profile = page.locator(".extra")
    for value in (
        "Boeing 787-9 Dreamliner",
        "Wide-body",
        "British Airways",
        "BA45",
        "LHR",
        "CPT",
        "0° N",
        "ago",
    ):
        assert value in profile.inner_text()
    assert "From home" not in profile.inner_text()
    assert profile.locator(".operator img").evaluate_all(
        "async els=>{await Promise.all(els.map(el=>el.decode()));return els.map(el=>el.src.split('/').pop())}"
    ) == ["BAW.png", "flag-GB.svg"]
    assert not page.locator(".trend,.vector,.heading,.alt,.home").count()
    assert page.locator(".target[data-id='ZS-FGB'] .unknown-track").count() == 1
    assert "ZS-FGB" in page.locator(".traffic").nth(1).inner_text()
    assert page.locator(".uncertain-count").inner_text().endswith("1")
    page.locator(".uncertain-count").click()
    assert page.locator(".category").input_value() == "uncertain"
    assert page.locator(".target").count() == 1
    page.locator("[data-action=all]").click()
    page.get_by_role("searchbox").fill("Piper")
    assert "Track" in profile.inner_text() and "Unknown" in profile.inner_text()
    assert "Piper PA-22" in profile.inner_text()
    assert page.locator(".chart .watch").get_attribute("data-watch") == "traffic|ZS-FGB|N"
    page.get_by_role("searchbox").fill("Dreamliner")
    assert page.locator(".target").count() == 1
    # Select the search result before clearing to keep the explicit selection.
    page.locator(".traffic").click()
    page.get_by_label("Clear search").click()
    page.locator("[data-action=layers]").click()
    for option in ("home", "headings", "vectors", "altitudes"):
        page.locator(f"[data-layer={option}]").check()
    page.locator("[data-action=layers]").click()
    assert "11.1 km N" in profile.inner_text()
    assert page.locator(".vector,.heading").count() == 8
    assert page.locator(".alt").count() > 0
    before = page.locator(".locked").get_attribute("transform")
    dot = page.locator(".vector circle").first
    start = float(dot.get_attribute("cy"))
    page.clock.fast_forward(3000)
    assert float(dot.get_attribute("cy")) < start
    page.clock.fast_forward(61000)
    assert not page.locator(".vector,.forecast").count()
    assert page.locator(".locked").get_attribute("transform") == before
    assert page.locator(".heading").count() == 4
    radar["updated"] = "2026-12-16T12:37:45Z"
    planes[0].update(observed="2026-12-16T12:37:42Z", altitude_ft=2850, speed_kt=170)
    page.evaluate("h=>card.hass=h", state)
    assert "↓ 350 ft" in profile.inner_text() and "↑ 3 kt" in profile.inner_text()
    assert not page.evaluate("card.trails.size")
    assert profile.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.get_by_label("Fullscreen radar").click()
    assert "BAW45" in page.locator(".scope-info").inner_text()
    assert "Dreamliner" in page.locator(".scope-info").inner_text()
    page.get_by_label("Exit fullscreen").click()
    radar["updated"] = "2026-12-16T12:58:42Z"
    planes[0]["observed"] = radar["updated"]
    page.evaluate("h=>card.hass=h", state)
    assert not page.locator(".trend").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [300, 960])
def test_expired_eta_and_labels(browser, width):
    page, errors = open_dashboard(browser, width)
    state = snapshot()
    attrs = state["states"]["sensor.cpt_airborne"]["attributes"]
    attrs["aircraft"][0].update(east_km=-0.5, north_km=2.1)
    state["states"]["sensor.cpt_matched_flights"] = dict(
        entity_id="sensor.cpt_matched_flights",
        state="1",
        attributes=dict(
            airport_icao="FACT",
            za_sensor="matched_flights",
            source="Test",
            updated=attrs["updated"],
            arrivals=[
                dict(
                    flight="SA327",
                    airport="JNB",
                    scheduled="2026-12-16T12:30:00Z",
                    movement="approaching",
                    time="2026-12-16T12:39:00Z",
                    delay_min=9,
                )
            ],
            departures=[],
        ),
    )
    page.evaluate(
        """h=>{
        window.card=document.querySelector('airport-traffic-za');
        card.setConfig({entity:'sensor.cpt_airborne',zoom:4,altitudes:true});
        card.hass=h;
    }""",
        state,
    )
    assert page.locator(".runway-ends text").count() == 4
    assert page.locator(".runway-ends path").count() >= 1
    collision = """()=> {
      const boxes=sel=>[...card.shadowRoot.querySelectorAll(sel)].map(e=>e.getBoundingClientRect());
      const text=boxes('.runway-ends text,.towns text,.tag rect');
      const others=boxes('.target .jet');
      return text.some((a,i)=>[...text.slice(i+1),...others].some(b=>
        a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top));
    }"""
    assert not page.evaluate(collision)
    page.get_by_label("Reset zoom").click()
    assert not page.evaluate(collision)
    page.clock.fast_forward(150000)
    assert "Awaiting update" in page.locator(".details").inner_text()
    assert "14:44" in page.locator(".stats").inner_text()
    page.locator("[data-tab=arrivals]").click()
    assert "Awaiting update" in page.locator(".movement").first.inner_text()
    assert "14:39" not in page.locator(".list").inner_text()
    assert "14:31" in page.locator(".list").inner_text()
    page.locator("[data-mode=timing]").click()
    assert "Awaiting update" in page.locator(".journey-status").inner_text()
    page.locator("[data-mode=live]").click()
    page.clock.fast_forward(310000)
    assert "Awaiting update" in page.locator(".stats").inner_text()
    assert page.evaluate(
        """()=>[...card.shadowRoot.querySelectorAll('.stats,.details,.movement')].every(e=>e.scrollWidth<=e.clientWidth+1)"""
    )
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1366])
def test_airport_activity_replay(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 768})
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.requests=[];
      const start=Date.now()-2400000;
      const aircraft=h.states["sensor.cpt_airborne"].attributes.aircraft;
      const frames=[0,210000,840000].map((delta,i)=>({
        time:start+delta,gap:i===2,
        station:{observed:new Date(start+delta-1000).toISOString(),wind:270,speed_kt:10+i,visibility_km:6+i},
        planes:aircraft.slice(i===1?1:0,4).map(p=>({
          name:p.callsign,id:p.id,registration:p.registration,type:p.aircraft_type,
          time:start+delta-5000,phase:"Airborne",track:p.track,x:p.east_km+i*2,
          y:p.north_km,alt:p.altitude_ft+(p.track===337?-i:i)*1200,speed:p.speed_kt+i*30
        }))
      }));
      h.callWS=async m=>{
        if (!m.type.endsWith("/history"))return {watches:[]};
        requests.push(m);
        if (m.until_minute) return {frames:m.from_minute===600?[]:frames};
        if (m.day) return {hours:24,same_day:{hours:2,totals:[3,2],airline:[["Airlink",3,2]],type:[["E190",3,2]]},week:{samples:30,groups:{airlines:{Airlink:["one"]},types:{B738:["one"]},registrations:{"ZS-AAA":["one"]}},airlines:[["Airlink",10]],registrations:[["ZS-AAA",5]],
          types:[["B738",8]],movements:Array.from({length:24},()=>[2,3])},trend:Array.from({length:7},(_,i)=>({
            day:"2026-12-"+(10+i),polls:i<5?0:100,first:start-9000000,last:start,gaps:0,
            aircraft:i<5?null:i===5?29:34,arrivals:12,departures:9,partial:true,coverage:i<5?null:42.7,
            hourly:Array.from({length:24},(_,h)=>i<5 || h>14?null:h===13?15:0)
          })),activity:{aircraft:34,arrivals:12,departures:9,
          runway_hours:{"01":Array.from({length:24},(_,h)=>h===13?4:0)},possible:2,estimates:{"Probable landing":1},
          means:{alt:5600,speed:220},groups:{totals:{Aircraft:["one"]},airlines:{Airlink:["one"]}},
          movements:Array.from({length:24},(_,h)=>h===13?[3,2]:[0,0]),visits:[["ZS-SZF",3]],
          hourly:[1,0,0,0,0,1,3,5,6,8,7,9,12,15,12,0,0,0,0,0,0,0,0,0],
          airlines:[["Airlink",12],["FlySafair",10],["Other",12]],types:[["B738",10],["E190",9],["A320",8],["Other",7]],
          peaks:{alt:{name:"KLM597",value:12200,time:start},speed:{name:"BAW59",value:315,time:start}}}};
        return {hours:24,tracks:[{key:"one",name:"SAA327",booking:"SA327",registration:"ZS-SZF",type:"A320",start,end:start+210000,count:2,phase:"Final approach"}]};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator('[data-action="flight-history"]').click()
    page.locator(".record").wait_for()
    page.locator("dialog input").fill("SA327")
    assert "Final approach" in page.locator(".record").inner_text()
    page.get_by_label("Filter by SAST date").select_option("2026-12-15")
    assert not page.locator(".record").count()
    page.get_by_label("Filter by SAST date").select_option("2026-12-16")
    assert page.locator(".record").count() == 1
    page.locator("dialog .dismiss").click()
    page.locator('[data-action="activity"]').click()
    page.locator(".hour-bars").wait_for()
    assert "13:00 · 15 aircraft" in page.locator(".activity-data").inner_text()
    assert "1 probable · 2 possible" in page.locator(".day-board").inner_text()
    page.locator(".rwy-grid [data-hour-index='13']").click()
    assert page.locator(".activity input").first.input_value() == "13:00"
    assert page.locator(".activity select option").count() == 2
    assert page.locator(".week button").count() == 7
    assert "34* / 29*" in page.locator(".coverage").inner_text()
    assert page.locator(".play-airport").bounding_box()["y"] < 735
    assert "42.7%" in page.locator(".coverage-label").inner_text()
    assert "220 kt" in page.locator(".means").inner_text()
    assert "24 h" in page.locator(".activity .retention").inner_text()
    page.locator(".patterns > summary").click()
    patterns = page.locator(".patterns").inner_text()
    assert "Busiest · 13:00 · 15" in patterns and "Quietest · 00:00 · 0" in patterns
    page.locator(".comparison summary").click()
    assert "2 matched hours" in page.locator(".comparison").inner_text()
    assert "E190" in page.locator(".comparison").inner_text()
    assert "2/7 days observed" in page.locator(".week-progress").inner_text()
    assert page.locator(".hour-bars .missing").count() == 9
    assert page.locator("[data-week]:enabled").count() == 3
    assert "ZS-AAA" in patterns and "33%" in patterns
    page.locator("[data-week=airlines]").click()
    assert "Week ending" in page.locator(".clear-history").inner_text()
    assert page.locator(".record").count() == 1
    page.locator("dialog .dismiss").click()
    page.locator('[data-action="activity"]').click()
    page.locator(".hour-bars").wait_for()
    page.locator(".range-label").click()
    assert page.locator(".range-fields").is_visible()
    page.locator(".range-label").click()
    page.locator(".heat summary").click()
    assert page.locator(".heat-grid button").count() == 168
    page.locator('[data-heat="2026-12-16"][data-slot="13"]').click()
    assert "13:00–13:59" in page.locator(".range-label").inner_text()
    assert page.locator(".activity").evaluate(
        """d=>d.querySelector(".library-body").getBoundingClientRect().bottom<=d.querySelector(".play-dock").getBoundingClientRect().top+1"""
    )
    page.get_by_text("Airlines", exact=True).click()
    assert "Airlink" in page.locator(".activity-data").inner_text()
    page.locator("[data-group=airlines]").first.click()
    assert "Airlink" in page.locator(".clear-history").inner_text()
    assert "SAA327" in page.locator(".record").inner_text()
    page.locator("dialog .dismiss").click()
    page.locator('[data-action="activity"]').click()
    assert page.locator("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
    page.locator('.hour-bars [data-hour-index="10"]').click()
    page.locator(".play-airport").click()
    page.get_by_text("No recorded positions in this interval.").wait_for()
    page.locator('.hour-bars [data-hour-index="13"]').click()
    assert "3 in · 2 out" in page.locator(".hour-info").inner_text()
    page.locator(".play-airport").click()
    page.locator(".airport-replay").wait_for()
    assert page.evaluate("requests.at(-1).from_minute===780 && requests.at(-1).until_minute===840")
    assert page.locator(".map .target").count() == 4
    assert not page.locator(".vector,.windsock,.trail").count()
    assert "Airport replay" in page.locator(".replay-mark").inner_text()
    page.locator(".replay-planes button").first.click()
    assert page.locator(".map .target.locked").count() == 1
    page.get_by_label("Next report").click()
    assert page.locator(".map .target").count() == 3
    assert "Wind +1 kt" in page.locator(".airport-replay .archived-weather").inner_text()
    assert "3m 30s elapsed" in page.locator(".replay-duration").inner_text()
    assert page.locator(".map .trail").count() == 3
    page.locator(".replay-planes button").first.click()
    assert "+30 kt" in page.locator(".airport-replay").inner_text()
    page.locator("[data-action=solo-replay]").click()
    assert page.evaluate("card.replay.index===1 && !card.session.airport")
    assert page.locator(".map .target").count() == 1
    page.get_by_label("Next report").click()
    assert "Flight summary" in page.locator(".flight-summary").inner_text()
    page.get_by_label("Previous report").click()
    page.locator("[data-action=back-replay]").click()
    assert page.evaluate("card.replay.index===1 && card.session.airport")
    page.locator('[data-action="timed"]').click()
    page.locator('[data-action="skip-gaps"]').click()
    page.locator('[data-action="play-follow"]').click()
    page.clock.fast_forward(400)
    assert page.evaluate("card.replay.index===2 && !card.replay.playing")
    page.get_by_label("Fullscreen radar").click()
    page.locator(".compact-follow .replay-planes button").first.wait_for()
    assert not page.locator(".trail").count()
    page.locator('.compact-follow [data-action="live-follow"]').click()
    assert not page.locator(".replay-mark").count()
    page.get_by_label("Exit fullscreen").click()
    # Opening weekly results and returning to Activity each read local history once.
    assert page.evaluate("!card.session && requests.length===8")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1200])
def test_personal_favourites_and_sightings(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.favourites=[];
      h.callWS=async m=>{
        if(m.type.endsWith("/history"))return {hours:24,tracks:[
          {key:"seen",name:"SAA327",count:1,start:Date.now(),end:Date.now()},
          {key:"other",name:"OTHER",count:1,start:Date.now(),end:Date.now()}]};
        if(m.action==="save_favourite")favourites=[{...m,
          visits:[{icao:"FACT",id:"ABC",registration:"ZS-SZF",callsign:"=1+1",last:Date.now(),first:Date.now()-10000},
          {icao:"FAOR",id:"ABC",registration:"ZS-SZF",callsign:"SAA327",last:Date.now()-80000,first:Date.now()-90000}],
          sightings:[{icao:"FACT",name:"SAA327",time:Date.now(),key:"seen"}]}];
        if(m.action==="remove_favourite")favourites=[];
        return {favourites,phones:[{id:"mine",name:"My phone"}],watches:[]};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator(".star-flight").click()
    assert page.get_by_label("Registration or flight").input_value() == "ZS-SZF"
    assert page.locator(".favourites [name=phone]").input_value() == ""
    page.locator(".favourites button[type=submit]").click()
    page.get_by_text("Favourite saved").wait_for()
    page.locator(".favourites .dismiss").click()
    page.locator(".star-marker").wait_for()
    assert page.locator(".star-marker").count() == 1
    assert "★" in page.locator(".row.traffic").first.inner_text()
    page.locator("[data-action=favourites]").click()
    assert "Last seen · FACT" in page.locator(".star-item").inner_text()
    assert "2 visits" in page.locator(".log-visit").inner_text()
    assert "FAOR" in page.locator(".logbook").inner_text()
    assert page.locator(".log-totals b").all_text_contents() == ["2", "1", "2"]
    with page.expect_download() as saved:
        page.locator("[data-export]").click()
    download = saved.value
    assert download.suggested_filename == "airport-sightings.csv"
    csv = download.path().read_text(encoding="utf-8-sig")
    assert len(csv.splitlines()) == 3 and "'=1+1" in csv and "ZS-SZF" in csv
    page.locator("[data-edit]").click()
    page.locator(".favourites [name=phone]").select_option("mine")
    page.locator(".favourites button[type=submit]").click()
    assert "My phone" in page.locator(".star-item").inner_text()
    page.locator(".star-item summary").click()
    page.locator("[data-sighting]").click()
    page.locator(".record").wait_for()
    assert "SAA327" in page.locator(".record").inner_text()
    page.locator(".clear-history").click()
    assert page.locator(".record").count() == 2
    page.locator("dialog .dismiss").click()
    page.locator("[data-action=favourites]").click()
    page.locator("[data-delete]").click()
    page.locator("[data-confirm]").click()
    page.get_by_text("Favourite removed").wait_for()
    page.locator(".favourites .dismiss").click()
    page.locator(".star-marker").wait_for(state="detached")
    assert not page.locator(".star-marker").count()
    assert not errors
    page.close()


def test_replay_weather_avoids_selected_target_and_heading_is_scoped(browser):
    page, errors = open_dashboard(browser, 1366)
    page.set_viewport_size({"width": 1366, "height": 768})
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const host=document.createElement("hui-root");
      document.body.append(host);
      const root=host.attachShadow({mode:"open"});
      root.innerHTML='<div slot="title">Cape Town</div>';
      root.append(card);
      history.replaceState(null,"","/airport-traffic/0");
      window.h=h;
      h.callWS=async m=>{
        if(m.type.endsWith("/weather_grid"))return {retry:3600,spacing:24,frames:[0,1].map(i=>({
          time:Math.floor(Date.now()/3600000)*3600+i*3600,cells:Array.from({length:25},(_,j)=>[i*2,25,12+j,120])
        }))};
        if(m.type.endsWith("/history")){
          if(m.until_minute)return {frames:[{time:Date.now()-5000,planes:[{
            name:"KLM592",id:"xyz",registration:"PH-BVN",type:"B77W",time:Date.now()-6000,
            x:-22,y:30,track:353,alt:19025,speed:393,phase:"Climbing"
          }]}]};
          return {hours:24,activity:{aircraft:1,arrivals:0,departures:0,hourly:[1,...Array(23).fill(0)],airlines:[],types:[],peaks:{}}};
        }
        return {watches:[]};
      };
      card.setConfig({entity:"sensor.cpt_airborne",modelWind:true,modelCloud:true,modelRain:true});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator(".model-legend").wait_for()
    page.locator("[data-action=activity]").click()
    page.locator(".play-airport").click()
    page.locator(".replay-planes button").click()
    assert page.evaluate("""()=>{
      const r=card.shadowRoot;
      const panel=r.querySelector(".wx-hud").getBoundingClientRect();
      const plane=r.querySelector(".target.locked").getBoundingClientRect();
      return panel.bottom<=plane.top || panel.top>=plane.bottom || panel.left>=plane.right || panel.right<=plane.left;
    }""")
    assert "No close altitude" in page.locator(".airport-replay .local-wind").inner_text()
    page.locator("[data-action=solo-replay]").click()
    assert "Climbing" in page.locator(".tracker").inner_text()
    page.locator("[data-action=back-replay]").click()
    page.locator("[data-action=live-follow]").click()
    page.evaluate("""()=>{
      h.states["sensor.dur_airborne"]={...h.states["sensor.cpt_airborne"],entity_id:"sensor.dur_airborne",attributes:{
        ...h.states["sensor.cpt_airborne"].attributes,airport_icao:"FALE",iata:"DUR",airport:"King Shaka"}};
      card.hass=h;
    }""")
    page.locator(".name select").select_option("FALE")
    assert "Durban" in page.locator('[slot="title"]').inner_text()
    assert "DUR" in page.locator(".range").inner_text()
    page.locator("[data-action=default-airport]").click()
    assert page.locator('[slot="title"]').inner_text() == "Cape Town"
    page.locator('[slot="title"]').evaluate('e=>e.textContent="My custom heading"')
    page.locator(".name select").select_option("FALE")
    assert page.locator('[slot="title"]').inner_text() == "My custom heading"
    assert not errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chrome = pw.chromium.launch()
        for size in (960, 360):
            test_card(chrome, size)
        test_visual_editor(chrome, 460)
        chrome.close()


@pytest.mark.parametrize("width", [320, 1366])
def test_registration_history_and_ground_panel(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 768})
    state = snapshot()
    traffic = state["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"]
    traffic[:] = [
        dict(
            traffic[0],
            ground=True,
            speed_kt=None,
            altitude_ft=0,
            track=None,
            vertical_fpm=None,
            approach=None,
        )
    ]
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      h.callWS=async m=>m.type.endsWith("/history")?{hours:24,tracks:[
        {key:"mine",registration:"ZSSZF",type:"A320",name:"SAA123",start:Date.now(),end:Date.now(),count:1},
        {key:"other",registration:"ZS-SZF2",type:"B738",name:"SAA327",start:Date.now(),end:Date.now(),count:1}
      ]}:{watches:[]};
      card.setConfig({entity:"sensor.cpt_airborne",details:true});
      card.hass=h;
    }""",
        state,
    )
    assert page.locator(".profile .airframe-icon svg").is_visible()
    page.locator(".reg-history").click()
    page.locator(".record").first.wait_for()
    assert page.locator(".record").count() == 1 and "SAA123" in page.locator(".record").inner_text()
    page.locator(".clear-history").click()
    assert page.locator(".record").count() == 2
    page.locator("dialog .dismiss").click()
    page.locator("[data-action=follow]").click()
    assert page.evaluate("card.zoom") == 8
    assert not page.locator(".tracker .series").count()
    page.locator(".tracker [data-action=mini]").click()
    strip = page.locator(".mini-follow")
    assert "Ground" in strip.inner_text() and "ft/min" not in strip.inner_text()
    assert strip.evaluate("s=>s.scrollWidth<=s.clientWidth+1")
    page.get_by_label("Hide mini panel").click()
    assert not strip.count()
    page.get_by_label("Fullscreen radar").click()
    page.get_by_text("Show instruments").click()
    assert "No readings" not in page.locator(".compact-follow").inner_text()
    assert not errors
    page.close()


def test_local_missing_level_and_weather_differences(browser):
    page, errors = open_dashboard(browser, 1366)
    state = snapshot()
    state["states"]["sensor.cpt_temperature"]["attributes"].update(
        phenomena=["rain"], weather_codes=["RA"]
    )
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const hour=Math.floor(Date.now()/3600000)*3600;
      h.callWS=async m=>m.type.endsWith("/weather_grid")?{spacing:24,retry:1800,frames:[
        {time:hour,cells:Array.from({length:25},(_,i)=>[0,20,12,170,
          {temp:21,code:1,day:1,z850:1500,speed850:20,dir850:170,elevation:i===12?1600:100}])}
      ]}:{watches:[]};
      card.setConfig({entity:"sensor.cpt_airborne",zoom:8,modelWind:true});
      card.hass=h;
    }""",
        state,
    )
    page.locator(".outlook-button").click()
    page.locator(".wx-compare").wait_for()
    assert "Rain reported locally" in page.locator(".wx-compare").inner_text()
    assert "Observed minus model" in page.locator(".wx-compare").inner_text()
    page.evaluate("""()=>{
      const grid=card.model.frames[0];
      const next=structuredClone(grid);
      next.time+=3600;
      [grid,next].forEach((frame,h)=>frame.cells.forEach((r,i)=>{
        r[0]=i===11+h?1:0;
        r[4].low=i===17-5*h?85:0;
      }));
      card.model.frames.push(next);
      card.render();
    }""")
    change = page.locator(".change-panel").inner_text()
    assert "Precip. toward E" in change and "Low cloud toward S" in change
    page.evaluate("card.model.frames[1].cells[1]=null;card.render()")
    assert "toward" not in page.locator(".change-panel").inner_text()
    assert (
        "Head " in page.locator(".alignment").inner_text()
        and "Cross" in page.locator(".alignment").inner_text()
    )
    page.evaluate("card.weather.wind='VRB';card.render()")
    assert not page.locator(".alignment").count()
    page.get_by_label("Radar layers and colour key").click()
    page.locator("[data-wind-level]").select_option("850")
    page.get_by_label("Radar layers and colour key").click()
    assert "unavailable in view" in page.locator(".wind-altitude").inner_text()
    page.locator("[data-action=surface-wind]").click()
    assert "Surface wind" in page.locator(".wind-altitude").inner_text()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [360, 1280])
def test_spotting_collection_and_replay(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
          window.card=document.querySelector("airport-traffic-za");
          const stamp=Date.now()-1000;
          const track={key:"jet",id:"ab5",name:"SKK071",registration:"ET-AZY",
            type:"B738",count:1,start:stamp,end:stamp,
            points:[{time:stamp,x:4,y:1,alt:9350,track:349,speed:296,type:"B738"}]};
          const planes=h.states["sensor.cpt_airborne"].attributes.aircraft;
          Object.assign(planes[0],{callsign:"SKK071",registration:"ET-AZY",aircraft_type:"B738",
            operator:"SKK",airline:"ASKY Airlines",booking_code:"KP71"});
          window.saved=[];
          h.callWS=async m=>{
            if (m.type.endsWith("/history")) return m.track?{track}:{hours:24,tracks:[track]};
            if(m.action==="save_favourite")saved=[{...m,visits:[{
              id:"AB5",registration:"ET-AZY",callsign:"SKK071",airline:"ASKY Airlines",
              icao:"FACT",aircraft_type:"B738",first:stamp,last:stamp,track:"jet",count:1},
              {id:"AB5",registration:"ET-AZY",icao:"FAOR",aircraft_type:"B738",first:stamp-86400000,last:stamp-86400000}]}];
            if(m.action==="type_alert")window.typeAlert=m.phone;
            return {watches:[],phones:[{id:"own",name:"My phone"}],type_phone:window.typeAlert||null,
              local_types:{B738:1},favourites:saved};
          };
          card.setConfig({entity:"sensor.cpt_airborne",details:true});
          card.hass=h;
        }""",
        snapshot(),
    )
    text = page.locator(".profile").inner_text()
    assert "Boeing 737 family" in text and "2 jets" in text and "Ethiopia" in text
    assert page.locator(".operator .nation").get_attribute("alt") == "TG"
    page.locator("[data-action=flight-history]").click()
    page.locator("[data-save-record]").click()
    assert page.get_by_label("Registration or flight").input_value() == "ET-AZY"
    page.get_by_label("Add this retained sighting").check()
    page.get_by_label("Private note").fill("<b>My first</b>")
    page.locator(".favourites button[type=submit]").click()
    assert page.locator(".private-note").inner_text() == "<b>My first</b>"
    assert not page.locator(".private-note b").count()
    page.locator(".type-alert summary").click()
    page.locator("[data-type-phone]").select_option("own")
    page.locator("[data-set-type]").click()
    assert page.evaluate("window.typeAlert==='own'")
    page.locator(".spot-gallery summary").click()
    assert "Rare at FACT" in page.locator(".spot-gallery").inner_text()
    assert "Boeing 737-800" in page.locator(".spot-gallery").inner_text()
    assert "commons.wikimedia.org" in page.locator(".spot-gallery a").get_attribute("href")
    page.locator(".months summary").click()
    page.locator(".collection summary").click()
    assert page.evaluate("saved[0].sighting==='jet' && !saved[0].phone")
    assert "First sighting" in page.locator(".visit").last.inner_text()
    assert "Returning" in page.locator(".visit").first.inner_text()
    page.get_by_label("Visit airport").select_option("FACT")
    page.get_by_label("Visit type").select_option("B738")
    assert page.locator(".visit").count() == 1
    page.get_by_label("Visit date").fill("2025-01-02")
    assert page.locator(".visit").count() == 0
    page.locator("[data-reset-visits]").click()
    assert page.locator(".visit").count() == 2
    page.get_by_label("Search visits").fill("other")
    assert not page.locator(".visit").count()
    page.get_by_label("Search visits").fill("etazy")
    assert page.locator(".logbook").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.locator(".visit button").click()
    assert "→" not in page.locator(".flight-summary").inner_text()
    page.locator(".tracker .star-flight").click()
    assert page.get_by_label("Private note").input_value() == "<b>My first</b>"
    assert not errors
    page.close()


def test_automatic_replay_and_restored_contact(browser):
    page, errors = open_dashboard(browser, 1280)
    page.evaluate(
        """h=>{
          window.card=document.querySelector("airport-traffic-za");
          card.setConfig({entity:"sensor.cpt_airborne",vectors:true});
          const a=h.states["sensor.cpt_airborne"].attributes, p=a.aircraft[0];
          window.report=visible=>{
            const time=new Date(Date.now()-2000).toISOString();
            const attrs={...a,updated:time,aircraft:visible?[{...p,observed:time}]:[]};
            card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],attributes:attrs}}};
          };
          report(true);
        }""",
        snapshot(),
    )
    page.locator("[data-action=follow]").click()
    page.locator(".tracker [data-action=auto-replay]").click()
    page.clock.fast_forward(210000)
    page.evaluate("report(true)")
    page.clock.fast_forward(210000)
    page.evaluate("report(false)")
    assert page.evaluate("card.replay?.automatic && card.lost")
    assert "Automatic replay" in page.locator(".timeline").inner_text()
    assert page.evaluate("!!card.replay.journey")
    page.clock.fast_forward(210000)
    page.evaluate("report(true)")
    assert page.evaluate("!card.replay && !card.lost && !!card.follow")
    assert "Contact restored" in page.locator(".tracker").inner_text()
    page.locator(".tracker [data-action=auto-replay]").click()
    page.clock.fast_forward(210000)
    page.evaluate("report(false)")
    page.locator("[data-action=journey]").click()
    page.clock.fast_forward(210000)
    page.evaluate("report(true)")
    assert "Contact restored" in page.locator(".journey-contact").inner_text()
    assert "1 new live report" in page.locator(".journey-contact").inner_text()
    assert page.evaluate("card.session.points.length===card.replay.points.length")
    page.locator("[data-action=live-follow]").click()
    assert page.evaluate("!card.replay && !card.lost && !!card.follow")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1280])
def test_follow_with_retained_track(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const plane=h.states["sensor.cpt_airborne"].attributes.aircraft[0];
      Object.assign(plane,{registration:"ZU-ABC",callsign:"ZUABC",aircraft_type:"SLH4",operator:null,airline:null});
      const time=Date.parse(plane.observed);
      const points=[-420000,-210000,0].map((offset,i)=>({
        time:time+offset,x:plane.east_km+2-i,y:plane.north_km,track:38,alt:5200-1000*i,
        speed:173-i*3,vertical:-600,type:"SLH4",gap:i===2,phase:"Descending",
        station:{observed:new Date(time+offset-15000).toISOString(),wind:340,speed_kt:8+i,visibility_km:10}
      }));
      window.bad=false;
      h.callWS=async m=>m.follow?{track:{points,id:m.follow,registration:bad?"ZU-XYZ":"ZU-ABC",name:"ZUABC"}}:
        m.profile?{profile:{first:time-4000000,last:time,visits:2}}:{watches:[]};
      card.setConfig({entity:"sensor.cpt_airborne",details:true});card.hass=h;
    }""",
        snapshot(),
    )
    assert "Retained visits · 2" in page.locator(".profile-visits").inner_text()
    profile = page.locator(".profile").inner_text()
    assert "Sling 4 High Wing" in profile and "1 piston engine" in profile
    assert "No airline match" not in profile
    page.locator(".profile .model-lookup").click()
    assert "Sling 4 High Wing" in page.locator(".catalogue article").inner_text()
    page.locator(".catalogue .dismiss").click()
    page.locator("[data-action=follow]").click()
    panel = page.locator(".tracker")
    assert "2 from history · 1 during Follow" in panel.locator(".track-source").inner_text()
    assert "1 coverage gap" in panel.inner_text()
    assert "Prior coverage gap" in panel.inner_text()
    assert "Contact restored" not in panel.inner_text()
    assert page.evaluate("card.session.points.length===3")
    assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.locator(".timeline [data-action=previous]").click()
    assert "From flight history" in panel.inner_text()
    assert "9 kt" in panel.locator(".archived-weather").inner_text()
    page.locator(".timeline [data-action=live-follow]").click()
    panel.locator("[data-action=stop-follow]").click()
    page.evaluate("bad=true")
    page.locator("[data-action=follow]").click()
    assert page.evaluate("card.session.points.length===1")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [340, 1250])
def test_native_appearance_and_map_overrides(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        h.themes={darkMode:false};h.user={id:"first"};
        card.style.cssText="--primary-text-color:#172638;--card-background-color:#f3f8ff;--primary-color:#009bbb";
        card.setConfig({entity:"sensor.cpt_airborne"});
        card.hass=h;
    }""",
        snapshot(),
    )
    shell = page.locator("ha-card")
    assert shell.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(243, 248, 255)"
    assert page.evaluate("card.hasAttribute('day-map')")
    page.locator("[data-action=follow]").click()
    page.locator("[data-action=layers]").click()
    select = page.locator("[data-appearance=appearance]")
    assert select.input_value() == "ha"
    assert page.locator(".layers").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    select.select_option("midnight")
    assert shell.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(10, 20, 35)"
    assert page.evaluate("!!card.follow && !card.hasAttribute('day-map')")
    page.locator("[data-appearance=radar_theme]").select_option("day")
    for mode in ["dark", "light", "midnight"]:
        select.select_option(mode)
        assert page.evaluate("card.hasAttribute('day-map')")
    page.evaluate("card.appearanceKey=null;card.hass=card._hass")
    assert page.evaluate(
        "card.appearance.appearance==='midnight' && card.appearance.radar_theme==='day'"
    )
    page.locator("[data-action=appearance-reset]").click()
    assert select.input_value() == "ha"
    page.evaluate("card.hass={...card._hass,themes:{darkMode:true}}")
    assert page.evaluate("!!card.follow && !card.hasAttribute('day-map')")
    assert not errors
    page.close()


def test_trend_and_weather_thresholds(browser):
    page, errors = open_dashboard(browser, 420)
    result = page.evaluate(
        """async path=>{
      const {flightTrend}=await import(path+"/follow.js");
      const {changesAt}=await import(path+"/forecast.js");
      const {stationComparison}=await import(path+"/weather.js");
      const points=[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([x,y],i)=>({time:i*60000,alt:15000,track:(i*90)%360,x,y}));
      const sample=(time,vis)=>({time,cells:Array(13).fill([0,10,6.1,340,{vis,temp:22.6}])});
      const now=Date.now();
      return [flightTrend(points),flightTrend(points.slice(0,3)),flightTrend([...points,{alt:17000,time:300000,gap:true}]),
        changesAt(sample(0,41000),sample(3600,16500)),changesAt(sample(0,8000),sample(3600,4500)),
        stationComparison({icao:"FACT",weather:{observed:new Date(now).toISOString(),wind:310,speed_kt:10,temperature_c:23}},sample(now/1000,10000),"Clear")];
    }""",
        CARD_PATH,
    )
    assert result[:4] == ["Possible holding pattern", "Likely cruise", "", []]
    assert "Visibility" in result[4][0]
    assert all(part in result[5] for part in ["6.1 kt", "+3.9 kt", "wind-plan", "agreement"])
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [360, 1080])
def test_spot_once_without_favourite(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const stamp=Date.now()-3000;
      window.entries=[];
      h.callWS=async m=>{
        if(m.type.endsWith("/history"))return {hours:336,tracks:[{key:"r44",id:"abc",registration:"ZS-HIE",name:"ZUMIN",type:"R44",start:stamp,end:stamp,count:1}]};
        if(m.action==="save_favourite")entries=[{...m,visits:[{id:"ABC",icao:"FACT",first:stamp,last:stamp,registration:"ZS-HIE",track:"r44",count:1}]}];
        return {watches:[],phones:[],favourites:entries};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    for duplicate in [False, True]:
        page.locator("[data-action=flight-history]").click()
        page.locator("[data-save-record]").click()
        assert "Identifiers differ" in page.locator(".verify").inner_text()
        button = page.locator("[data-once]")
        if duplicate:
            assert button.is_disabled()
            assert "Already" in page.locator(".duplicate").inner_text()
        else:
            button.click()
            page.locator(".milestone").wait_for()
            assert page.evaluate(
                "!card.stars.length && entries[0].manual && !entries[0].phone && entries[0].sighting==='r44'"
            )
        page.locator(".favourites .dismiss").click()
    assert not errors
    page.close()


def test_live_spot_requires_matching_position(browser):
    page, errors = open_dashboard(browser, 900)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.matching=false;
      const p=h.states["sensor.cpt_airborne"].attributes.aircraft[0];
      h.callWS=async m=>m.follow?{track:{key:"live",id:p.id,registration:p.registration,
        points:[{x:p.east_km,y:p.north_km,time:Date.parse(p.observed)+(matching?0:5000)}]}}:
        {watches:[],phones:[],favourites:[]};
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator(".star-flight").click()
    page.locator(".favourites button[type=submit]:enabled").wait_for()
    assert not page.locator("[data-once]").is_visible()
    page.locator(".favourites .dismiss").click()
    page.evaluate("matching=true")
    page.locator(".star-flight").click()
    page.locator("[data-once]:enabled").wait_for()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [320, 1100])
def test_display_shortcut_and_hourly_verification(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const t=Math.floor(Date.now()/3600000)*3600;
      h.states["sun.sun"]={state:"above_horizon"};
      h.themes={darkMode:true};
      h.callWS=async m=>{
        if(!m.type.endsWith("/weather_grid"))return {watches:[]};
        return {retry:1800,spacing:24,verification:{winds:[{wind:30,speed_kt:12,time:t*1000}],
        matches:[{time:t*1000,lead:31,speed_kt:2,temperature_c:.5}]},
        frames:[0,1,2].map(i=>({time:t+i*3600,cells:Array(25).fill([i*.1,40,12,30,{prob:14,gust:12.6,code:1}])}))};
      };
      card.setConfig({entity:"sensor.cpt_airborne",weather:true});
      card.hass=h;
    }""",
        snapshot(),
    )
    page.get_by_label("Appearance and layout").click()
    for key, value in [("split", "even"), ("density", "compact"), ("radar_theme", "sun")]:
        page.locator(f"[data-appearance={key}]").select_option(value)
    assert page.evaluate("card.matches('[day-map][density=compact][split=even]')")
    page.evaluate("""card._hass.states['sun.sun'].state='below_horizon';card.hass=card._hass""")
    assert not page.evaluate("card.hasAttribute('day-map')")
    page.locator("[data-action=collapse-stats]").click()
    assert not page.locator(".stats").count()
    page.locator("[data-action=appearance-reset]").click()
    page.get_by_text("Done", exact=True).click()
    page.locator("[data-action=forecast-panel]").click()
    row = page.locator('[data-change="1"]')
    assert "Minor" in row.inner_text() and "Worsening" not in row.inner_text()
    assert "14%" in row.inner_text()
    page.locator("[data-action=verify-weather]").click()
    assert "2 kt (n=1)" in page.locator(".verification").inner_text()
    assert "RWY" in page.locator(".verification").inner_text()
    assert page.locator(".error-history svg").count() == 2
    assert page.locator(".wind-comparison").count() >= 1
    assert page.locator(".accuracy-week>div>div").count() == 7
    assert "n=1" in page.locator(".accuracy-week").inner_text()
    page.locator(".change-panel summary").click()
    bars = page.locator(".wind-comparison").first
    assert bars.evaluate("e=>e.clientWidth>=e.parentElement.clientWidth-2")
    page.locator('[data-runway-hour="1"]').first.click()
    assert page.evaluate("card.modelHour===1 && card.modelOpen")
    assert page.locator('[data-hour="1"]').get_attribute("aria-pressed") == "true"
    page.locator("[data-action=precip-play]").click()
    assert page.evaluate(
        "card.modelPlaying && card.options.modelRain && card.options.modelCloud && card.options.blend"
    )
    # The 1.5 second transition is advanced by the next one-second card tick.
    page.clock.run_for(2600)
    assert page.evaluate("card.modelHour===2")
    page.locator("[data-action=precip-play]").click()
    assert not page.evaluate("card.modelPlaying")
    layers = page.get_by_label("Radar layers and colour key")
    layers.click()
    page.locator("[data-layer=hazards]").check()
    page.locator("[data-limit=wind]").select_option("10")
    page.locator("[data-limit=vis]").select_option("3")
    page.locator("[data-limit=cross]").select_option("5")
    page.locator("[data-limit=storm]").uncheck()
    layers.click()
    assert page.evaluate("card.limits.vis===3 && !card.limits.storm")
    assert page.locator(".weather-watch button").count() == 3
    assert "crosswind" in page.locator(".weather-watch").inner_text()
    page.locator('[data-watch-hour="2"]').click()
    assert page.evaluate("card.modelHour===2")
    assert page.locator("ha-card").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    assert not errors
    page.close()


@pytest.mark.parametrize("width,height", [(1100, 696), (1280, 810), (810, 620)])
def test_runway_profile_and_follow_board_overlap(browser, width, height):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": height})
    state = snapshot()
    state["states"]["sensor.cpt_matched_flights"] = {
        "entity_id": "sensor.cpt_matched_flights",
        "state": "0",
        "attributes": {
            "airport_icao": "FACT",
            "za_sensor": "matched_flights",
            "arrivals": [],
            "departures": [],
        },
    }
    plane = state["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"][0]
    plane.update(approach="final", runway_hint="01", east_km=2, north_km=-10, track=345)
    page.evaluate(
        """h=>{
       window.card=document.querySelector("airport-traffic-za");
       card.setConfig({entity:"sensor.cpt_airborne",extensions:true});card.hass=h;
    }""",
        state,
    )
    assert "RWY 01" in page.locator(".runway-now").inner_text()
    assert page.locator(".active-runway polygon").count() == 1
    page.locator("[data-tab=arrivals]").click()
    page.locator("[data-action=follow]").click()
    assert "threshold" in page.locator(".runway-threshold").inner_text()
    page.evaluate("""()=>{
      const point=card.session.points[0];
      card.testPoints=card.session.points=[{...point,approach:false,time:point.time-200000,alt:5400,vertical:300},{...point,time:point.time-120000,alt:4800,gap:true},point];
      card.render()
    }""")
    button = page.locator(".tracker [data-action=stop-follow]")
    assert (
        page.locator(".stamp").bounding_box()["y"] + page.locator(".stamp").bounding_box()["height"]
        <= button.bounding_box()["y"]
    )
    assert page.locator(".flight-profile circle").count() == 9
    page.locator(".tracker").evaluate(
        "e=>{e.scrollIntoView({block:'center'});e.scrollTop=e.scrollHeight}"
    )
    assert button.evaluate("""b=>{
        const box=b.getBoundingClientRect();
        return b.getRootNode().elementFromPoint(box.x+box.width/2,box.y+box.height/2)===b
    }""")
    button.click()
    assert page.locator(".ended-flight").is_visible()
    page.locator("[data-action=follow]").click()
    page.evaluate("""()=>{card.session.points=card.testPoints;card.render()}""")
    page.locator("[data-profile-chart]").press("Home")
    assert page.evaluate("card.replay.index===0")
    page.locator("[data-profile-chart]").press("End")
    assert page.evaluate("card.replay.index===2")
    page.locator(".timeline [data-action=live-follow]").click()
    page.locator("[data-action=focus-follow]").click()
    assert not page.locator("aside").is_visible()
    page.locator("[data-action=focus-follow]").click()
    page.locator("[data-section=charts]").click()
    assert not page.locator(".flight-profile").count()
    page.locator("[data-section=charts]").click()
    button.click()
    assert "Straight-line gap estimate" in page.locator(".ended-flight").inner_text()
    page.locator("[data-action=ended-replay]").click()
    assert page.evaluate("card.session.archived && card.replay.points.length===3")
    assert not errors
    page.close()


def test_stale_session_recovery(browser):
    page, errors = open_dashboard(browser, 960)
    page.evaluate(
        """h=>{
       history.replaceState(null,"","/airport-traffic/0");
       window.card=document.querySelector("airport-traffic-za");
       card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.clock.fast_forward(620000)
    page.locator(".stale-session").wait_for()
    page.locator(".quota").click()
    assert page.evaluate("!card.reconnectDue")
    page.evaluate("card.shadowRoot.activeElement?.blur()")
    page.clock.fast_forward(34000)
    page.route(
        "http://test.local/airport-traffic/0",
        lambda route: route.fulfill(content_type="text/html", body="<html>Reconnected</html>"),
    )
    with page.expect_navigation(timeout=5000):
        page.clock.fast_forward(18000)
    assert page.evaluate("!!sessionStorage.getItem('airport-recovery:sensor.cpt_airborne')")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [345, 1120])
def test_discovery_and_custom_layout(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.auto=false;
      h.callWS=async m=>{
        if(m.action==="discovery")window.auto=m.discovery_mode==="on";
        return {watches:[],favourites:[],phones:[],local_types:{B738:1},discovery:{enabled:window.auto,
          aircraft:window.auto?[{id:"abc",first:Date.now(),last:Date.now(),registration:"ZS-SJW",airline:"Test",visits:1,aircraft_type:"B738"}]:[]}};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator("[data-action=favourites]").click()
    page.locator(".discovery summary").first.click()
    page.locator("[data-discovery-mode=on]").click()
    page.get_by_label("Discovery manufacturer").select_option("Boeing")
    assert "Locally rare" in page.locator(".discovered").inner_text()
    assert "No favourites yet" in page.locator(".saved").inner_text()
    page.locator("[data-discovery-mode=pause]").click()
    assert not page.evaluate("window.auto")
    page.locator(".favourites .dismiss").click()
    page.get_by_label("Appearance and layout").click()
    page.get_by_label("Radar width", exact=True).press("ArrowLeft")
    page.get_by_label("Board height", exact=True).press("ArrowRight")
    page.locator("[data-action=collapse-stats]").click()
    page.evaluate("card.appearanceKey=null;card.hass=card._hass")
    assert page.evaluate(
        "card.appearance.width===61 && card.appearance.board===37 && card.hideStats"
    )
    assert page.locator(".display-bar").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    page.locator("[data-action=appearance-reset]").click()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [330, 1150])
def test_operations_and_spotting_gallery(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """h=>{
        h.states["sensor.cpt_temperature"].attributes.wind_sector=[140,200];
        window.card=document.querySelector("airport-traffic-za");
        window.commands=[];
        h.callWS=async m=>{
          if(m.type.endsWith("/history"))return {hours:24,activity:{
            arrivals:1,possible:3,estimates:{"Probable landing":2},
            runways:{"01":{approach:6,arrival:1,possible:3,probable:2,departure:1}},
            operations:[{time:Date.now(),name:"SA123",end:"01",key:"K",event:"arrival"}],
            directions:[{end:"01",time:Date.now()}]}};
          commands.push(m);
          return {favourites:[],watches:[],local_types:{A320:1},phones:[{id:"a",name:"My phone"}],
            discovery:{enabled:true,rare_phone:m.phone,aircraft:[
              {first:Date.now()-4000000000,last:Date.now(),visits:2,aircraft_type:"A320",registration:"ZS-ABC"},
              {first:Date.now(),last:Date.now(),visits:1,aircraft_type:"B738",registration:"ZS-DEF"}]}};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.get_by_role("button", name="Runways", exact=True).click()
    panel = page.locator(".ops")
    assert "SA123" in panel.inner_text() and "METAR" in panel.inner_text()
    assert "100%" in panel.inner_text()
    assert "Variable crosswind" in panel.inner_text()
    assert panel.locator("svg").count() == 1
    assert "1 confirmed · 2 probable · 3 possible" in panel.inner_text()
    assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    page.locator(".activity .dismiss").click()
    page.locator("[data-action=spotting]").click()
    gallery = page.locator(".gallery-only")
    assert gallery.locator(".discovered article").count() == 2
    assert "This month" in gallery.inner_text() and "This week" in gallery.inner_text()
    assert gallery.locator(".discovered svg").count() >= 2
    assert gallery.locator(".spot-calendar span").count() == 28
    assert "First spot" in gallery.locator(".spot-calendar").inner_text()
    gallery.get_by_label("Discovery highlights").select_option("return")
    assert "ZS-ABC" in gallery.locator(".discovered").inner_text()
    assert "ZS-DEF" not in gallery.locator(".discovered").inner_text()
    gallery.locator(".rare-settings summary").click()
    gallery.locator("[data-rare-limit]").select_option("3")
    gallery.locator("[data-rare-phone]").select_option("a")
    gallery.locator("[data-rare-save]").click()
    assert page.evaluate(
        "commands.at(-1).discovery_mode==='rare' && commands.at(-1).phone==='a' && commands.at(-1).rare_limit===3"
    )
    assert gallery.locator(".library-body").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert not errors
    page.close()


def test_follow_distance_events_and_live_estimate(browser):
    page, errors = open_dashboard(browser, 1180)
    page.evaluate(
        """h=>{
        h.states["sensor.cpt_airborne"].attributes.airport_elevation_ft=151;
        window.card=document.querySelector("airport-traffic-za");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator("[data-action=follow]").click()
    page.evaluate("""()=>{
        const p=card.session.points[0];
        card.session.points=[{...p,time:p.time-260000,event:"departure"},
          {...p,x:4,y:-20,approach:true,runway_hint:"01",time:p.time-120000},
          {...p,approach:true,runway_hint:"01"}];
        card.render();
    }""")
    page.locator("[data-action=estimate-position]").click()
    assert page.locator(".position-estimate circle").count() == 1
    assert "projected" in page.locator("[data-estimate-status]").inner_text()
    assert page.locator(".predicted-aircraft").evaluate(
        "e=>e.getAnimations()[0].effect.getKeyframes().length>10"
    )
    page.evaluate("card.setAttribute('wide-map','');card.cockpit=true;card.render()")
    assert page.locator(".cockpit-panel .deck-rate").text_content() == "-720"
    page.evaluate("card.removeAttribute('wide-map');card.cockpit=false;card.render()")
    page.clock.fast_forward(62000)
    assert not page.locator(".position-estimate circle").count()
    page.evaluate("""()=>{
        const p=card.session.points.at(-1);
        card.session.points[2]={...p,time:p.time-45000};
        card.session.points.push({...p,x:.5,y:-1,ground:true,event:"arrival",alt:120});
        card.render();
    }""")
    assert page.locator(".approach-chart circle").count() >= 3
    assert page.locator(".approach-chart .glide-line").count() == 1
    page.locator('.approach-chart circle[data-index="1"]').press("Enter")
    assert page.evaluate("card.replay.index===1")
    page.locator(".event-picks button").last.click()
    assert page.evaluate("card.replay.index===3")
    assert "Landing" in page.locator(".event-picks").inner_text()
    assert not page.locator(".position-estimate").count()
    assert not errors
    page.close()


def test_saved_workspaces_and_drag(browser):
    page, errors = open_dashboard(browser, 1300)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.get_by_label("Appearance and layout").click()
    preset = page.get_by_label("Saved layout")
    preset.select_option("spotting")
    assert page.evaluate("card.appearance.width===48")
    page.get_by_label("Radar width", exact=True).press("ArrowRight")
    preset.select_option("weather")
    assert page.evaluate("card.appearance.forecast===80")
    preset.select_option("spotting")
    assert page.evaluate("card.appearance.width===49")
    preset.select_option("follow")
    assert page.evaluate("card.hasAttribute('focus-follow')")
    page.get_by_text("Done", exact=True).click()
    page.locator("[data-action=follow]").click()
    assert not page.locator("aside").is_visible()
    page.locator("[data-action=focus-follow]").click()
    for field in ("width", "board"):
        bar = page.locator(f"[data-divider={field}]")
        bar.scroll_into_view_if_needed()
        rect = bar.bounding_box()
        x = rect["x"] + rect["width"] / 2
        y = rect["y"] + rect["height"] / 2
        before = page.evaluate(f"card.appearance.{field}")
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 60, y + 85, steps=6)
        page.mouse.up()
        assert page.evaluate(f"card.appearance.{field}") > before
        assert not page.evaluate("card.resizing")
    page.locator("[data-action=layers]").click()
    assert page.locator(".layers .resize-panel input").first.evaluate("el=>el.clientWidth>100")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [355, 1240])
def test_illustrated_airport_replay(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """async ([h,path])=>{
      const {showHistory}=await import(path+"/follow.js");
      window.card=document.querySelector("airport-traffic-za");
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const start=Date.now()-700000;
      const a={id:"a",key:"A",name:"SAA123",type:"A320",x:1.4,y:-5,approach:true,runway_hint:"01",track:345,ground:false,alt:940,speed:145};
      const b={...a,id:"b",key:"B",name:"SFR345",approach:false,x:-1.8,y:7,event:"departure"};
      const c={...a,id:"c",key:"C",name:"LNK123",x:9,y:12,approach:false,runway_hint:null};
      const d={...a,id:"d",key:"D",name:"CPT987",uncertain:true};
      const frame=(i,planes)=>({time:start+i*210000,gap:i===3,planes:planes.map(p=>({...p,time:start+i*210000}))});
      const points=[frame(0,[a,c,d]),frame(1,[{...a,x:0,y:1,event:"arrival",ground:true,approach:false},b,{...c,x:1},d]),
        frame(2,[{...a,key:"E",outcome:"Probable landing"},{...c,x:-2}]),frame(3,[{...c,x:-5}])];
      showHistory(card,{id:"airport",name:"FACT",airport:true,day:"2026-12-16",points});
      window.recording=JSON.stringify(points);
    }""",
        [snapshot(), CARD_PATH],
    )
    page.locator("[data-action=play-follow]").click()
    assert page.locator(".illustrated-track").count() == 2
    assert page.locator(".airport-replay .roll-strip").count() == 2
    assert page.locator(".roll-plane").first.evaluate("p=>p.getAnimations().length===1")
    assert page.locator('.target[data-id="c"]').evaluate("p=>p.getAnimations().length===1")
    assert not page.locator('.target[data-id="d"]').evaluate("p=>p.getAnimations().length")
    assert page.evaluate("JSON.stringify(card.replay.points)===recording")
    page.locator("[data-action=play-follow]").click()
    assert page.locator(".illustrated-track").count() == 2
    assert page.locator(".roll-plane").first.evaluate(
        "p=>p.getAnimations()[0].playState==='paused'"
    )
    page.locator("[data-action=runway-clips]").click()
    assert page.locator(".clips-body option").count() == 3
    page.locator(".clips-body select").select_option(index=2)
    assert "Probable landing" in page.locator(".clip-stage").inner_text()
    page.locator(".clips-body .locate").click()
    assert page.evaluate("card.replay.index===2 && card.replay.plane==='a'")
    page.locator("[data-action=play-follow]").click()
    assert not page.locator(".illustrated-track,.roll-strip").count()
    page.locator("[data-action=play-follow]").click()
    page.locator("[data-action=illustrate]").click()
    page.evaluate("card.replay.index=0;card.render()")
    page.locator("[data-action=play-follow]").click()
    assert not page.locator(".illustrated-track,.roll-strip").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [340, 1280])
def test_runway_director_camera_and_filters(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """async ([h,path])=>{
          window.card=document.querySelector("airport-traffic-za");
          const {showHistory,tickReplay}=await import(path+"/follow.js");
          window.advance=()=>tickReplay(card,card.replay.next);
          card.setConfig({entity:"sensor.cpt_airborne",theme:"midnight"});card.hass=h;
          const start=Date.now()-5000000;
          const a={id:"a",key:"a",name:"ETH844",registration:"ET-AUP",airline:"Ethiopian",
             type:"B789",x:-1.8,y:7,event:"departure",runway_hint:"01",track:345,alt:3000,speed:190};
          const b={...a,id:"b",key:"b",name:"SFR305",type:"B738",airline:"FlySafair",
              registration:"ZS-SJJ",x:1.4,y:-5,event:null,approach:true,outcome:"Probable landing"};
          const c={...a,id:"c",key:"c",name:"LIGHT",type:"C172",runway_hint:null,track:null,airline:null};
          const frame=(i,planes)=>({time:start+i*1000,planes:planes.map(p=>({...p,time:start+i*1000}))});
          showHistory(card,{id:"airport",name:"FACT",airport:true,day:"2026-12-16",
            points:[frame(0,[]),frame(210,[a]),frame(420,[b]),frame(4500,[c])]});
          window.initial=JSON.stringify(card.replay.points);
          card.rate=.25;
        }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    assert "1h 15m" in loc(".replay-duration").inner_text()
    loc("[data-action=play-follow]").click()
    assert loc(".runway-camera").evaluate("el=>el.getAnimations().length>0")
    assert loc(".roll-plane").get_attribute("data-family") == "Wide-body"
    assert loc(".roll-gear").evaluate("el=>el.getAnimations().length===1")
    loc("[data-action=camera]").click()
    assert not loc(".runway-camera").count()
    loc("[data-action=camera]").click()
    loc("[data-action=play-follow]").click()
    page.get_by_label("Zoom in").click()
    page.get_by_label("Reset zoom").click()
    assert page.evaluate("card.zoom===1 && card.replay.index===0")
    loc(".movement-rail .inbound").click()
    assert "SFR305" in loc(".director").inner_text()
    page.get_by_label("Previous movement").click()
    assert "ETH844" in loc(".director").inner_text()
    page.get_by_label("Next movement").click()
    loc("[data-action=runway-clips]").click()
    loc(".clips-body [data-kind=Takeoffs]").click()
    assert loc(".clips-body option").count() == 2
    assert loc(".clip-stage .roll-plane").get_attribute("data-family") == "Light aircraft"
    loc(".clips-body .next").click()
    assert "ETH844" in loc(".clip-stage").inner_text()
    page.get_by_label("Aircraft or airline").fill("nobody")
    assert loc(".clips-body .watch").is_disabled()
    page.get_by_label("Aircraft or airline").fill("ethiop")
    assert loc(".clips-body option").count() == 1
    loc(".clip-search input").last.fill("01")
    assert "ETH844" in loc(".clip-stage").inner_text()
    assert loc(".clips-body").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    loc(".clips-body [data-kind=Landings]").click()
    page.get_by_label("Aircraft or airline").fill("ZS-SJJ")
    assert loc(".clip-stage .roll-plane").get_attribute("data-family") == "Airliner"
    loc(".clips-body .loop").click()
    loc(".clips-body .watch").click()
    loc(".queue-controls").wait_for()
    assert page.evaluate("card.replay.queue.length===1 && card.replay.index===2")
    page.evaluate("advance()")
    assert page.evaluate("card.replay.playing && card.replay.index===2")
    loc("[data-action=loop]").click()
    page.evaluate("advance()")
    assert page.evaluate("card.replay.finished && !card.replay.playing")
    loc("[data-action=all-scans]").click()
    assert page.evaluate("JSON.stringify(card.replay.points)===initial")
    loc("[data-action=loop]").click()
    loc("[data-action=play-follow]").click()
    page.evaluate("advance()")
    assert page.evaluate("card.replay.index===3 && card.replay.playing")
    page.evaluate("advance()")
    assert page.evaluate("card.replay.index===0 && card.replay.playing")
    loc("[data-action=play-follow]").click()
    loc("[data-action=loop]").click()
    page.emulate_media(reduced_motion="reduce")
    loc("[data-action=play-follow]").click()
    assert not loc(".runway-camera,.illustrated-track,.roll-strip").count()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [340, 1280])
def test_cinematic_controls(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """async ([h,path])=>{
          window.card=document.querySelector("airport-traffic-za");
          const {showHistory,tickReplay}=await import(path+"/follow.js");
          window.advance=()=>tickReplay(card,card.replay.next);
          h.user={id:"test"};
          card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<400?"ha":"midnight"});
          card.hass=h;
          const a={id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
            runway_hint:"01",track:345,alt:3000,speed:190};
          const b={...a,id:"b",key:"b",name:"TEST02",type:"B738",x:1.4,y:-5,event:null,
            approach:true,outcome:"Probable landing"};
          const c={...a,id:"c",key:"c",name:"OTHER",type:"R44",speed:336,runway_hint:null};
          const frame=(i,p)=>({time:Date.now()+i,planes:[{...p,time:Date.now()+i}]});
          showHistory(card,{id:"airport",name:"FACT",airport:true,day:"2026-12-16",
            points:[frame(-420000,a),frame(-210000,b),frame(0,c)]});
          window.original=JSON.stringify(card.replay.points);
          card.setAttribute("wide-map","");card.render();
        }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=runway-clips]").click()
    assert loc(".clips-body select").get_attribute("size") == "3"
    loc(".clips-body .map-only").click()
    assert loc(".clips-body option").count() == 2
    loc(".confidence").click()
    assert loc(".clips-body option").count() == 2
    loc(".remember").click()
    page.keyboard.press("Escape")
    loc(".runway-clips").wait_for(state="detached")
    assert page.evaluate('card.hasAttribute("wide-map")')
    loc("[data-action=runway-clips]").click()
    assert loc(".clips-body option").count() == 2
    loc(".clips-body .reset").click()
    assert loc(".clips-body option").count() == 3
    loc(".highlights").click()
    loc(".queue-controls").wait_for()
    assert "Up next · TEST02" in loc(".director").inner_text()
    assert page.evaluate("card.replay.queue.length===2")
    page.evaluate("card.replay.next=Date.now()+card.replay.duration*.53;card.render()")
    loc(".queue-controls [data-action=play-follow]").click()
    assert loc(".runway-camera .air-shadow").count() == 1
    assert page.evaluate("card.replay.progress>.45 && card.replay.progress<.8")
    assert page.evaluate(
        "card.replay.animations.length>=5 && card.replay.animations.every(a=>a.playState==='paused')"
    )
    slider = loc("[data-clip-position]")
    slider.fill("550")
    assert "Rotation" in loc(".clip-phase").inner_text()
    assert loc(".roll-plane").evaluate(
        "el=>Math.abs(el.getAnimations()[0].effect.getComputedTiming().progress-.55)<.001"
    )
    loc(".queue-controls [data-action=rate]").click()
    loc(".queue-controls [data-action=rate]").click()
    assert page.evaluate("card.rate===.25 && card.replay.progress===.55")
    loc("[data-action=camera-mode]").click()
    assert page.evaluate("card.replay.cameraMode==='Fixed'")
    assert loc(".runway-paint").count()
    loc("[data-action=camera-mode]").click()
    assert loc(".radar-inset .inset-plane").evaluate(
        "p=>p.getAnimations().length===1 && p.getCTM().e>0"
    )
    assert loc(".scope-info").evaluate("el=>el.scrollWidth<=el.clientWidth+2")
    loc(".queue-controls [data-action=play-follow]").click()
    assert page.evaluate("card.replay.next-Date.now()<12000 && card.replay.next>Date.now()")
    page.evaluate("advance()")
    slider.fill("480")
    assert "Touchdown" in loc(".clip-phase").inner_text()
    loc("[data-action=all-scans]").click()
    assert not loc(".radar-inset").count()
    assert page.evaluate("JSON.stringify(card.replay.points)===original")
    loc("[data-action=next]").click()
    assert "TEST02 · Selected aircraft absent" in loc(".airport-replay").inner_text()
    loc(".replay-planes button").click()
    assert "Check aircraft type and speed" in loc(".airport-replay").inner_text()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [355, 1240])
def test_automatic_director_and_instruments(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 820})
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");window.requests=[];
      h.callWS=async m=>{requests.push(m.type);return {}};
      card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<400?"ha":"midnight"});
      card.hass=h;
      card.stars=[{kind:"registration",value:"ZS-SZF"}];
      card.setAttribute("wide-map","");card.render();
      window.report=(visible,alt)=>{
        const a=h.states["sensor.cpt_airborne"].attributes,p=a.aircraft[0];
        const time=new Date(Date.now()-2000).toISOString();
        const attrs={...a,updated:time,aircraft:visible?[{...p,observed:time,altitude_ft:alt,
          approach:"final",track:345,speed_kt:135,runway_hint:"01",east_km:1.4,north_km:-5,
          flight_phase:"Final approach",distance_km:5.2}]:[]};
        card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],attributes:attrs}}};
      };
    }""",
        snapshot(),
    )
    loc = page.locator
    assert page.evaluate("!card.director")
    page.get_by_label("Automatic airport director").click()
    assert page.evaluate("card.follow==='ZS-SZF' && !card.boost")
    page.clock.fast_forward(23000)
    page.evaluate("card.tick()")
    assert page.evaluate("card.follow==='G-XWBD'")
    page.evaluate("report(true,1500)")
    assert page.evaluate("card.follow==='ZS-SZF' && card.session.continueLanding")
    assert loc(".runway-paint").count() == 1
    assert loc(".final-projection").count() == 1
    assert loc(".runway-paint text").count() == 0
    assert page.evaluate("""()=>{
      const box=s=>card.shadowRoot.querySelector(s).getBoundingClientRect();
      const a=box(".target .jet"), b=box(".compact-follow");
      return a.right<b.left || a.bottom<b.top;
    }""")
    page.evaluate("""()=>{
      const p=card.session.points.at(-1);
      p.station={observed:new Date(p.time-60000).toISOString(),wind:355,speed_kt:10};
    }""")
    loc(".compact-follow [data-action=instruments]").click()
    assert loc(".compact-follow .gauges svg").count() == 3
    assert loc(".compact-follow .gauges progress").count() == 1
    assert "Headwind 10 kt" in loc(".compact-follow .gauges").inner_text()
    loc(".move-panel").press("ArrowLeft")
    assert page.evaluate("!!card.panelPositions.live")
    loc(".move-panel").press("Home")
    assert page.evaluate("!card.panelPositions.live")
    page.clock.fast_forward(210000)
    page.evaluate("report(true,700)")
    page.clock.fast_forward(210000)
    page.evaluate("report(false)")
    assert loc(".landing-preview").count() == 1
    assert "Illustrated" in loc(".director-status").inner_text()
    page.clock.fast_forward(12000)
    page.evaluate("card.tick()")
    assert page.evaluate("!card.session && card.director && card.zoom===1")
    assert page.evaluate("!requests.some(t=>t.endsWith('/follow_refresh'))")
    loc(".director-status").click()
    assert page.evaluate("!card.director && !card.session")
    assert not errors
    page.close()


def test_spotting_playlists_and_bookmarks(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """async ([h,path])=>{
      window.card=document.querySelector("airport-traffic-za");
      const {showHistory}=await import(path+"/follow.js");
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const p={id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
          airline:"Example Air",first_visit:true,rare_type:true,international:true,time:Date.now(),
          runway_hint:"01",track:345,alt:3000,speed:190};
      const b={...p,id:"b",name:"OTHER",key:"b",type:"B738",first_visit:false,international:false,rare_type:false,airline:"Other"};
      card.setAttribute("wide-map","");
      window.start=()=>showHistory(card,{id:"airport",name:"FACT",airport:true,points:[{time:p.time,planes:[p,b]}]});
      start();
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=runway-clips]").click()
    loc(".playlists summary").click()
    for topic in ("International", "Wide-body", "First sighting", "Rare type"):
        loc(f'[data-topic="{topic}"]').click()
        assert loc(".clips-body select option").count() == 1
    loc(".playlists input").fill("Example Air")
    loc(".save-airline").click()
    assert loc(".clips-body select option").count() == 1
    loc(".watch").click()
    loc("[data-clip-position]").fill("635")
    loc("[data-action=bookmark]").click()
    assert page.evaluate("card.replay.bookmarks.length===1")
    loc("[data-action=side-size]").click()
    assert loc(".large-side .roll-plane").count() == 1
    assert loc(".large-side .nav-light").evaluate("el=>el.getAnimations()[0].playState==='paused'")
    loc("[data-action=camera-mode]").click()
    page.evaluate("start()")
    assert page.evaluate("card.replay.cameraMode==='Fixed'")
    loc("[data-action=runway-clips]").click()
    loc(".playlists summary").click()
    assert loc(".playlists input").input_value() == "Example Air"
    loc('[data-topic="Bookmarks"]').click()
    loc(".moments button").click()
    assert page.evaluate("card.replay.progress===.635 && !card.replay.playing")
    loc("[data-action=bookmark]").click()
    assert page.evaluate("!card.replay.bookmarks.length")
    assert not errors
    page.close()


def test_native_fullscreen_exit_with_open_clips(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """async ([h,path])=>{
      window.card=document.querySelector("airport-traffic-za");
      const {showHistory}=await import(path+"/follow.js");
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const p={id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
          time:Date.now(),runway_hint:"01",track:345,alt:3000,speed:190};
      showHistory(card,{id:"airport",name:"FACT",airport:true,points:[{time:p.time,planes:[p]}]});
    }""",
        [snapshot(), CARD_PATH],
    )
    page.get_by_label("Fullscreen radar").click()
    page.locator(".scope-info [data-action=runway-clips]").click()
    page.evaluate("document.exitFullscreen()")
    page.locator(".runway-clips").wait_for(state="detached")
    assert page.evaluate("card.hasAttribute('wide-map') && !!card.replay")
    page.keyboard.press("Escape")
    assert page.evaluate("!card.hasAttribute('wide-map') && !!card.replay")
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [360, 1280])
def test_extended_final_director(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 840})
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<400?"ha":"midnight"});
        const {strip}=await import(path+"/runway-evidence.js");
        const a=h.states["sensor.cpt_airborne"].attributes;
        a.airport_elevation_ft=151;
        const axis=strip({icao:"FACT",data:a},"01");
        const p=a.aircraft[0];
        window.scan=(km,alt,visible=true,climb=-960)=>{
          const pos=axis.at(-km/axis.len);
          const time=new Date(Date.now()-1500).toISOString();
          const flight={...p,callsign:"LNK929T",aircraft_type:"E190",track:(axis.angle+360)%360,
             approach:km>16?"likely":"final",runway_hint:"01",east_km:pos.x,north_km:pos.y,
             vertical_fpm:climb,altitude_ft:alt,speed_kt:180,observed:time};
          card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],
             attributes:{...a,updated:time,aircraft:visible?[flight]:[]}}}};
        };
        scan(22,5925);
        card.setAttribute("wide-map","");card.render();
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    page.get_by_label("Automatic airport director").click()
    assert not loc(".final-projection").count()
    assert "Outside the 16 km" in loc(".compact-follow").inner_text()
    page.clock.fast_forward(210000)
    page.evaluate("scan(9.9,1800)")
    assert loc(".final-projection").count() == 1
    assert loc(".compact-follow .landing-confidence [data-touchdown]").count() == 1
    assert "Extended final" in loc(".compact-follow").inner_text()
    loc(".compact-follow [data-action=instruments]").click()
    assert "Aligned" in loc(".compact-follow .gauges").inner_text()
    assert "3° reference" in loc(".compact-follow .flight-guidance").inner_text()
    assert loc(".compact-follow .flight-scales").count() == 1
    assert "KT GS" in loc(".compact-follow .flight-scales").text_content()
    assert "649 ft relative" in loc(".compact-follow .flight-guidance").inner_text()
    assert page.evaluate(
        """async path=>{
        const {finalLeg}=await import(path+"/airport-motion.js");
        const {strip}=await import(path+"/runway-evidence.js");
        const {approachDisplay}=await import(path+"/approach.js");
        const s=card.session, p=s.points.at(-1);
        const axis=strip(card,p.runway_hint);
        const stop=type=>axis.along(finalLeg({...card,session:{...s,points:[s.points[0],{...p,type}]}}).steps.at(-1)[1]);
        return stop("B789")>stop("A320") && stop("A320")>stop("AT76") &&
          approachDisplay(card,{...p,alt:140}).includes("Approximately ground level");
    }""",
        CARD_PATH,
    )
    assert loc(".compact-follow").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert page.evaluate(
        """async path=>{
        const {finalLeg}=await import(path+"/airport-motion.js");
        const s=card.session, p=s.points.at(-1);
        return [{gap:true},{vertical:300},{speed:300},{alt:5900},{maneuver:"Go-around"},
          {track:220},{uncertain:true},{runway_hint:"19"}].every(change=>
          !finalLeg({...card,session:{...s,points:[s.points[0],{...p,...change}]}}));
    }""",
        CARD_PATH,
    )
    loc(".compact-follow [data-action=cockpit]").click()
    assert page.evaluate("card.hasAttribute('flight-deck')")
    assert "Approach trend" in loc(".compact-follow").inner_text()
    assert "3° reference" in loc(".deck-path").inner_text()
    height = loc("[data-meter=alt] b").inner_text()
    page.clock.fast_forward(2200)
    assert height and height != loc("[data-meter=alt] b").inner_text()
    assert "Estimated tapes" in loc(".cockpit-panel [data-deck-motion]").inner_text()
    assert "No track" not in loc(".cockpit-panel .flight-scales").text_content()
    assert "km remaining" in loc("[data-runway-distance]").inner_text()
    assert loc(".glide-estimate").is_visible()
    loc("[data-action=minimal-deck]").click()
    assert not loc(".cockpit-panel .deck-tools").is_visible()
    assert not loc(".cockpit-panel .gauges,.cockpit-panel [data-section]").count()
    assert loc(".cockpit-panel").evaluate("e=>e.scrollHeight<=e.clientHeight+2")
    assert loc(".cockpit-panel .landing-phases [aria-current=true]").inner_text() == "Approach"
    loc("[data-action=minimal-deck]").click()
    assert loc(".deck-head .move-panel").is_visible()
    loc("[data-action=auto-cinema]").click()
    assert loc(".landing-screen .runway-sock").is_visible()
    assert loc(".landing-screen").evaluate(
        "el=>el.getRootNode().querySelector('.map').getBoundingClientRect().bottom<=el.getBoundingClientRect().top+1"
    )
    loc("[data-action=auto-cinema]").click()
    assert not loc(".landing-screen").count()
    assert loc(".deck-path [data-action=fix-pick]").count()
    assert loc("[data-section=secondary]").count()
    if width >= 900:
        gauge = loc(".cockpit-panel .flight-scales")
        gauge.scroll_into_view_if_needed()
        box = gauge.bounding_box()
        panel = loc(".cockpit-panel")
        before = panel.evaluate("e=>e.scrollTop")
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.mouse.wheel(0, 410)
        page.wait_for_function(
            "y=>card.shadowRoot.querySelector('.cockpit-panel').scrollTop>y",
            arg=before,
            timeout=3000,
        )
        assert panel.evaluate(
            "e=>e.querySelector('.deck-head').getBoundingClientRect().top>=e.getBoundingClientRect().top-1"
        )
    assert page.evaluate(
        """async path=>{
        const {finalLeg}=await import(path+"/airport-motion.js");
        const {strip}=await import(path+"/runway-evidence.js");
        const s=card.session, p=s.points.at(-1), axis=strip(card,"01");
        const at=km=>({...p,...axis.at(-km/axis.len),alt:2720});
        return Math.hypot(at(14.7).x,at(14.7).y)>16 &&
          !!finalLeg({...card,session:{...s,points:[s.points[0],at(14.7)]}}) &&
          !finalLeg({...card,session:{...s,points:[s.points[0],at(16.1)]}});
    }""",
        CARD_PATH,
    )
    remaining = page.evaluate("card.landing.leg.eta-Date.now()")
    page.clock.fast_forward(int(remaining) + 1100)
    assert page.evaluate("!card.lost && card.landing.active && card.session.points.length===2")
    assert loc(".landing-preview").count() == 1
    page.clock.fast_forward(2000)
    assert "Rollout" in loc(".compact-follow [data-landing-status]").inner_text()
    if width == 360:
        # A corrected radar report can retain the original observation time.
        page.evaluate("""()=>{
          card.planes=card.planes.map(p=>({...p,speed_kt:159}));
          card.render();
        }""")
        assert page.evaluate(
            "card.session.points.length===2 && card.session.points.at(-1).speed===159"
        )
        page.evaluate("""()=>{
          card.planes=card.planes.map(p=>({...p,vertical_fpm:650}));
          card.render();
        }""")
        assert page.evaluate("!card.landing && card.session.points.length===2")
        assert not loc(".landing-preview,.final-projection").count()
        assert not errors
        page.close()
        return
    page.clock.fast_forward(100000)
    page.evaluate("scan(0,0,false)")
    assert loc(".landing-preview").count() == 1
    assert "Unconfirmed" in loc(".compact-follow").inner_text()
    page.get_by_label("Airport TV", exact=True).click()
    assert "Landing unconfirmed" in loc(".director-box").inner_text()
    assert not loc(".tv-stage").count()
    page.get_by_label("Airport TV", exact=True).click()
    page.clock.fast_forward(3000)
    page.evaluate("scan(7,2050,true,650)")
    assert not loc(".landing-preview,.final-projection").count()
    assert not errors
    page.close()


def test_empty_highlights_and_operation_replay(browser):
    page, errors = open_dashboard(browser, 1180)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const time=Date.now(),p={id:"a",key:"one",name:"TEST44",type:"B789",x:-3,y:11,event:"departure",
          time,runway_hint:"01",track:345,alt:3000,speed:190};
      h.callWS=async msg=>{
        if(!msg.day)return {};
        if(msg.until_minute)return {frames:msg.until_minute-msg.from_minute>30?[]:[{time,planes:[p]}]};
        return {hours:24,trend:[],activity:{aircraft:1,arrivals:0,departures:1,
          hourly:Array(24).fill(0),movements:Array(24).fill([0,1]),runway_hours:{},visits:[],
          cases:[{time,batch:time,end:"01",type:p.type,airline:"ACME",name:p.name,key:p.key,level:"Departure",reason:"Recorded"}],
          peaks:{},means:{},airlines:[],types:[],estimates:{}}};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    loc = page.locator
    loc("[data-action=movement-library]").click()
    loc(".movement-type").select_option("Landings")
    loc(".day-board").wait_for(timeout=3500)
    assert "No matching" in loc(".day-board").inner_text()
    loc(".movement-type").select_option("Departures")
    assert "TEST44" in loc(".case-review").inner_text()
    search = loc(".movement-search")
    search.fill("rwy19")
    assert not loc(".case-review").count()
    search.fill("acme B789 rwy01 test44")
    assert loc(".case-review").count() == 1
    loc(".library-dialog .dismiss").click()
    loc("[data-action=daily]").click()
    loc(".day-board").wait_for(timeout=3500)
    assert "Loading" not in loc(".activity-data").inner_text()
    assert "No recorded positions" in loc(".play-dock").inner_text()
    loc(".day-board summary").first.click()
    loc(".case-review").click()
    loc("[data-clip-position]").wait_for(timeout=3000)
    assert page.evaluate("card.replay.queue[0].p.key==='one'")
    assert not errors
    page.close()


def test_quiet_director_preferences_and_return(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      window.queries=[];
      card.setConfig({entity:"sensor.cpt_airborne"});
      const a=h.states["sensor.cpt_airborne"].attributes;
      const p={id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
        time:Date.now(),runway_hint:"01",track:345,alt:3000,speed:190};
      h.callWS=async msg=>{
        queries.push(msg.type);
        if(msg.until_minute){
          const midnight=Math.floor((Date.now()+7200000)/86400000)*86400000-7200000;
          const time=Math.max(midnight-100,Date.now()-86399900);
          return {frames:msg.day===new Date(midnight+7200000).toISOString().slice(0,10)?[]:[
            {time,planes:[{...p,time}]},{time:time-86400000,planes:[{...p,time:time-86400000}]}]};
        }
        return {};
      };
      window.report=visible=>{
        const time=new Date().toISOString();
        const planes=visible?[{...a.aircraft[0],observed:time},{...a.aircraft[1],observed:time,
          airport_event:"departure",flight_phase:"Taking off",runway_hint:"01"}]:[];
        card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],
          attributes:{...a,updated:time,aircraft:planes}}}};
      };
      report(false);
    }""",
        snapshot(),
    )
    loc = page.locator
    page.get_by_label("Automatic airport director").click()
    assert "No aircraft" in loc(".director-box").inner_text()
    page.get_by_label("Director settings").click()
    loc(".director-dialog select[name=layout]").select_option("Runway focus")
    loc(".director-dialog select[name=overlay]").select_option("Hidden")
    loc(".director-dialog select[name=priority]").select_option("Departures")
    loc(".director-dialog select[name=seconds]").select_option("12")
    loc(".director-dialog input").check()
    loc(".director-dialog .watch").click()
    loc(".quiet-reel .roll-plane").wait_for()
    page.get_by_label("Airport TV", exact=True).click()
    loc(".tv-stage .roll-plane").wait_for(timeout=3000)
    assert loc(".tv-stage").bounding_box()["width"] > 760
    assert loc(".director-box").get_attribute("data-broadcast") == "Runway focus"
    assert page.evaluate("card.director.reel.length===1")
    assert "Recorded highlight" in loc(".tv-caption").inner_text()
    page.get_by_label("Airport TV progress").fill("420")
    page.evaluate("report(true)")
    assert page.evaluate("!!card.follow && !!card.director.resume")
    page.evaluate("report(false)")
    loc(".tv-player").wait_for()
    assert page.get_by_label("Airport TV progress").input_value() == "420"
    assert page.evaluate("!card.follow && !card.director.resume")
    loc("[data-action=tv-pause]").click()
    page.evaluate("""()=>{
      const d=card.director,c=d.reel[0];
      d.reel.push({...c,p:{...c.p,id:"b",name:"TEST02"},leg:{...c.leg,climb:true}});
      card.render();
    }""")
    assert "TEST02" in loc(".tv-queue").inner_text()
    assert loc(".tv-stage .auto-cut").evaluate("""e=>{
        const views=[...e.querySelectorAll(":scope > svg")];
        return views.length===3 && [0,.3,.48,.73,.9].every(t=>{
          for(const v of views)for(const a of v.getAnimations()){
            a.pause();
            a.currentTime=t*a.effect.getTiming().duration+a.effect.getTiming().delay;
          }
          return views.filter(v=>Number(getComputedStyle(v).opacity)>0).length===1;
        })
    }""")
    loc("[data-action=tv-next]").click()
    assert page.evaluate("card.director.until-Date.now()>9500")
    page.evaluate("card.director.reel.pop();card.director.index=0;card.render()")
    assert not loc("[data-tv-clock],[data-tv-wind]").count()
    assert page.evaluate("!card.replay && !card.session")
    ticker = loc(".tv-crawl").bounding_box()
    assert ticker and ticker["width"] >= 1180 and ticker["y"] > loc(".tv-stage").bounding_box()["y"]
    page.get_by_label("Director settings").click()
    for name, value in [("camera", "Approach"), ("layout", "Cinema"), ("clipSeconds", "12")]:
        loc(f".director-dialog select[name={name}]").select_option(value)
    loc(".director-dialog .watch").click()
    loc(".director-dialog").wait_for(state="detached")
    assert loc(".tv-stage .roll-strip").get_attribute("data-angle") == "2"
    assert page.evaluate("card.director.clipSeconds===12")
    assert loc(".map").bounding_box()["width"] < 400
    assert loc(".tv-stage .end-scene").is_visible()
    loc("[data-action=tv-theatre]").click()
    assert loc(".director-box").get_attribute("data-theatre") == "true"
    assert loc(".map").bounding_box()["width"] < 300
    assert loc(".tv-stage").bounding_box()["width"] >= 1180
    loc("[data-action=tv-theatre]").click()
    assert page.evaluate("card.director.layout==='Cinema'")
    for action in ("tv-next", "tv-previous"):
        assert loc("[data-action=" + action + "]").is_disabled()
    loc("[data-action=tv-restart]").click()
    assert page.evaluate("card.director.index===0 && !card.director.break")
    page.clock.fast_forward(20000)
    page.evaluate("card.tick()")
    assert page.evaluate("card.director.break && !card.director.show")
    assert not loc(".tv-track").count()

    def programme(name):
        page.get_by_label("Director settings").click()
        loc(".director-dialog select[name=program]").select_option(name)
        loc(".director-dialog select[name=camera]").select_option("Auto")
        loc(".director-dialog .watch").click()
        loc(".director-dialog").wait_for(state="detached")

    programme("Live only")
    assert not loc(".quiet-reel").count()
    programme("Highlights only")
    page.evaluate("report(true)")
    assert loc(".quiet-reel").count()
    assert page.evaluate("!card.session && !card.follow")
    programme("Arrivals only")
    assert page.evaluate("card.follow==='ZS-SZF'")
    programme("Departures only")
    assert page.evaluate("card.follow==='ZS-FGB'")
    loc("[data-action=tv-layout]").click()
    assert loc(".director-box").get_attribute("data-broadcast") == "Split"
    programme("Automatic")
    assert not loc(".quiet-reel").count()
    assert page.evaluate("card.follow==='ZS-FGB' && card.director.seconds===12")
    assert "SAA327" in loc(".director-box").inner_text()
    assert loc(".tv-departure .roll-plane").count() == 1
    assert loc(".tv-departure .auto-cut .end-scene").count() == 2
    assert loc(".tv-departure .auto-cut .end-scene").first.evaluate(
        "el=>el.getAnimations().some(a=>a.effect.getKeyframes().some(f=>f.opacity==='0'))"
    )
    page.clock.fast_forward(10000)
    page.evaluate("card.tick()")
    assert not loc(".tv-stage").count()
    page.clock.fast_forward(3000)
    page.evaluate("card.tick()")
    assert page.evaluate("card.follow==='ZS-SZF'")
    assert not page.evaluate("queries.some(q=>q.endsWith('/follow_refresh'))")
    assert not errors
    page.close()


def test_visit_conflict_and_local_type(browser):
    page, errors = open_dashboard(browser, 1220)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        card.setConfig({entity:"sensor.cpt_airborne"});
        const a=h.states["sensor.cpt_airborne"].attributes;
        window.fix=speed=>{
          const time=new Date().toISOString();
          card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],
             attributes:{...a,updated:time,aircraft:[{...a.aircraft[0],aircraft_type:"PA18",observed:time,speed_kt:speed}]}}}};
        };
        fix(325);
    }""",
        snapshot(),
    )
    loc = page.locator
    page.clock.fast_forward(210000)
    page.evaluate("fix(168)")
    assert "Check aircraft type and speed" in loc(".quality").inner_text()
    loc("[data-action=edit-type]").click()
    loc(".edit-type input").fill("B738")
    loc(".edit-type .watch").click()
    loc(".edit-type").wait_for(state="detached")
    assert "Local type" in loc(".type-edit").inner_text()
    assert page.evaluate(
        "card.planes[0].aircraft_type==='B738' && card.data.aircraft[0].aircraft_type==='PA18'"
    )
    loc(".type-edit").click()
    loc(".edit-type .undo").click()
    assert page.evaluate("card.planes[0].aircraft_type==='PA18'")
    assert not errors
    page.close()


@pytest.mark.parametrize("width,height", [(355, 810), (840, 420), (1240, 810)])
def test_cinema_band_and_slow_motion(browser, width, height):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": height})
    page.evaluate(
        """async ([h,path])=>{
      window.card=document.querySelector("airport-traffic-za");
      const {showHistory}=await import(path+"/follow.js");
      card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<400?"ha":"midnight"});card.hass=h;
      const time=Date.parse("2026-12-15T22:30:00Z");
      const p={id:"a",key:"a",name:"TEST01",type:"B789",x:1.4,y:-5,outcome:"Probable landing",
          approach:true,time,runway_hint:"01",track:345,alt:900,speed:140};
      card.setAttribute("wide-map","");
      showHistory(card,{id:"airport",name:"FACT",airport:true,day:"2026-12-16",
        points:[{time,planes:[p],station:{observed:new Date(time-300000).toISOString(),visibility_km:4,phenomena:["rain","mist"]}}]});
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=step-movement]").last.click()
    loc("[data-clip-position]").fill("510")
    loc("[data-action=side-size]").click()
    loc("[data-action=slow-focus]").click()
    loc("[data-action=side-track]").click()
    loc("[data-action=perspective]").click()
    assert loc(".perspective-runway").count() == 1
    for part in (".reverse-jet", ".approach-lights", ".runway-glow"):
        assert loc(".large-side " + part).evaluate("e=>e.getAnimations()[0].playState==='paused'")
    assert page.evaluate("card.replay.slow && card.replay.progress===.51")
    assert loc(".large-side .roll-plane").get_attribute("data-design") == "Boeing"
    assert loc(".large-side .side-track").evaluate("el=>el.getAnimations()[0].playState==='paused'")
    for item in (
        ".roll-flap",
        ".roll-spoiler",
        ".tyre",
        ".tyre-smoke",
        ".tyre-mist",
        ".terminal",
        ".livery",
        ".taxi-lights",
        ".edge-lights",
        ".strip-haze",
        ".strip-mist",
        ".strip-rain",
        ".wet-runway",
        ".spinner",
        ".suspension",
    ):
        assert loc(".large-side " + item).count() == 1
    assert loc(".large-side").evaluate("""el=>{
      const a=el.getBoundingClientRect(),b=el.closest(".plot").querySelector(".map").getBoundingClientRect();
      return a.top>=b.bottom-1 && a.height>40 && a.bottom<=innerHeight;
    }""")
    assert loc(".roll-plane").evaluate(
        "el=>Math.abs(el.getAnimations()[0].effect.getComputedTiming().progress-.51)<.001"
    )
    loc(".queue-controls [data-action=play-follow]").click()
    page.clock.fast_forward(900)
    assert page.evaluate(
        """async path=>{
      const {clipPosition}=await import(path+"/director.js");
      const t=clipPosition(card.replay);return t>.54 && t<.60;
    }""",
        CARD_PATH,
    )
    assert not errors
    page.close()


def test_identity_conflict_in_follow(browser):
    page, errors = open_dashboard(browser, 1250)
    data = snapshot()
    data["states"]["sensor.cpt_airborne"]["attributes"]["aircraft"][0].update(
        aircraft_type="R44", speed_kt=221
    )
    page.evaluate(
        """h=>{
          window.card=document.querySelector("airport-traffic-za");
          card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        }""",
        data,
    )
    assert "Check aircraft type and speed" in page.locator(".quality").inner_text()
    assert "ID confidence Low" in page.locator('.target[data-id="ZS-SZF"] title').text_content()
    assert page.locator('.target[data-id="ZS-SZF"] .jet').evaluate(
        """async (el,path)=>{
          const {aircraftIcon,identityCheck}=await import(path+"/tracking.js");
          return el.getAttribute("d")===aircraftIcon(null)[2] &&
            identityCheck({type:"C172",speed:260}).confidence==="Low" &&
            identityCheck({type:"C172",vertical:4800}).confidence==="Low" &&
            identityCheck({type:"R44",speed:210,callsign:"FA203"}).type===null &&
            identityCheck({type:"R44",speed:95}).type==="R44";
        }""",
        CARD_PATH,
    )
    page.locator("[data-action=follow]").click()
    page.get_by_label("Fullscreen radar").click()
    assert "Check aircraft type and speed" in page.locator(".compact-follow").inner_text()
    assert not errors
    page.close()


def test_estimated_runway_evidence(browser):
    page, errors = open_dashboard(browser, 1100)
    result = page.evaluate(
        """async ([h,path])=>{
      const {matchRunway,strip}=await import(path+"/runway-evidence.js");
      const card={icao:"FACT",data:h.states["sensor.cpt_airborne"].attributes};
      const axis=strip(card,"01");
      const p={...axis.at(-1.2),approach:true,time:400000,vertical:-720,alt:900,track:345};
      const prev={...axis.at(-2.4),time:190000,alt:1800};
      const wind={wind:330,speed_kt:10,time:100000};
      return [
        matchRunway(card,p,prev,wind),
        matchRunway(card,p,null,null),
        matchRunway(card,{...p,gap:true},prev,wind),
        matchRunway(card,{...p,vertical:500},prev,wind),
        matchRunway(card,{...p,track:112},prev,wind),
        matchRunway(card,{...p,uncertain:true},prev,wind),
        matchRunway(card,p,null,null,[{end:"01",key:"prior",time:100000}]),
        matchRunway(card,{...p,maneuver:"Go-around"},prev,wind),
        matchRunway(card,p,null,{...wind,time:500000})
      ];
    }""",
        [snapshot(), CARD_PATH],
    )
    assert [r["end"] for r in result] == [
        "01",
        "unknown",
        "unknown",
        "unknown",
        "unknown",
        "unknown",
        "01",
        "unknown",
        "unknown",
    ]
    assert "prior position" in result[0]["reason"] and "headwind" in result[0]["reason"]
    assert "recent aligned" in result[6]["reason"]
    assert not errors
    page.close()


@pytest.mark.parametrize("aligned", [True, False])
def test_optional_lost_final_reconnect(browser, aligned):
    page, errors = open_dashboard(browser, 1240)
    page.evaluate(
        """([h,aligned])=>{
          window.card=document.querySelector("airport-traffic-za");
          card.setConfig({entity:"sensor.cpt_airborne"});
          const a=h.states["sensor.cpt_airborne"].attributes, p=a.aircraft[0];
          window.report=(visible,alt)=>{
            const time=new Date(Date.now()-2000).toISOString();
            const attrs={...a,updated:time,aircraft:visible?[{...p,observed:time,altitude_ft:alt,
               approach:"final",track:aligned?345:240,speed_kt:135,runway_hint:"01",east_km:1.4,north_km:-5,
               flight_phase:"Final approach",distance_km:5.2}]:[]};
            card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],attributes:attrs}}};
          };
          report(true,1600);
        }""",
        [snapshot(), aligned],
    )
    page.locator("[data-action=follow]").click()
    assert bool(page.locator(".runway-paint").count()) == aligned
    assert ("Runway camera" in page.locator(".tracker").inner_text()) == aligned
    page.get_by_label("Reset zoom").click()
    assert not page.locator(".runway-paint").count()
    assert page.evaluate("!!card.follow")
    assert (
        page.locator(".tracker [data-action=continue-landing]").get_attribute("aria-pressed")
        == "false"
    )
    page.locator(".tracker [data-action=continue-landing]").click()
    page.clock.fast_forward(210000)
    page.evaluate("report(true,800)")
    page.clock.fast_forward(210000)
    page.evaluate("report(false)")
    assert page.evaluate("card.lost && card.session.points.length===2")
    assert bool(page.locator(".continuation").count()) == aligned
    assert bool(page.locator(".landing-preview").count()) == aligned
    assert "unconfirmed" in page.locator(".flight-summary").inner_text()
    page.clock.fast_forward(210000)
    page.evaluate("report(true,600)")
    assert page.evaluate("!card.lost && !!card.follow && card.session.points.length===3")
    assert not page.locator(".landing-preview,.continuation").count()
    assert "Contact restored" in page.locator(".tracker").inner_text()
    assert not errors
    page.close()


def test_director_late_climb_and_runway_end(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        const {showHistory}=await import(path+"/follow.js");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        const time=Date.now()-100000;
        const p={id:"a",key:"a",name:"TEST44",type:"B789",x:-3,y:11,event:"departure",
          time,runway_hint:"01",track:345,alt:3000,speed:190};
        card.setAttribute("wide-map","");
        showHistory(card,{id:"airport",name:"FACT",airport:true,points:[{time,planes:[p]}]});
        card.replay.cameraMode="Director";
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=step-movement]").last.click()
    for at in ("940", "1000"):
        loc("[data-clip-position]").fill(at)
        assert loc(".map .illustrated-track .airframe").evaluate("""el=>{
          const a=el.getBoundingClientRect(),b=el.closest(".map").getBoundingClientRect();
          return a.top>=b.top && a.bottom<=b.bottom && a.left>=b.left && a.right<=b.right;
        }""")
    loc("[data-clip-position]").fill("510")
    loc("[data-action=cinema-only]").click()
    for angle in ("Runway end", "Approach", "Side"):
        loc("[data-action=end-view]").click()
        assert angle in loc("[data-action=end-view]").inner_text()
        if angle != "Side":
            assert loc(".cinema-only .end-aircraft").evaluate(
                "e=>e.getAnimations()[0].playState==='paused'"
            )
        assert loc("[data-clip-position]").input_value() == "510"
    loc("[data-action=cinema-only]").click()
    assert loc(".map").is_visible()
    assert page.evaluate(
        """async path=>{
        const {flightCurve,trajectory}=await import(path+"/landing.js");
        const {windHeading}=await import(path+"/follow.js");
        const field={data:{airport_elevation_ft:120}};
        const near={x:1,y:2,time:8000,track:0,speed:100,alt:520,station:{observed:new Date(0).toISOString(),wind:90,speed_kt:10}};
        if(windHeading(field,near)!==6 || windHeading(field,{...near,alt:8000})!=null)return false;
        const a={x:0,y:0,track:350,time:0,speed:110};
        const b={x:0,y:7,track:25,time:90000,speed:190};
        const curve=flightCurve(a,b);
        return curve[0][1]===a && curve.at(-1)[1]===b && curve[12][1].x<0 && curve[12][1].y<3.5 &&
          curve[12][4]>0 && trajectory([a,b],25).track>25 && flightCurve(a,{...b,gap:true}).length===2;
    }""",
        CARD_PATH,
    )
    assert not errors
    page.close()


def test_ground_extension_and_rain(browser):
    page, errors = open_dashboard(browser, 1280)
    assert page.evaluate(
        """async ([h,path])=>{
      const {strip}=await import(path+"/runway-evidence.js");
      const {showHistory}=await import(path+"/follow.js");
      const card=document.querySelector("airport-traffic-za");
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const axis=strip(card,"01");
      const points=[-.8,.7,.75].map((at,i)=>{
        const time=Date.now()-(2-i)*90000;
        const pos=axis.at(at);
        if(i)pos.x+=.18*i;
        const station={observed:new Date(time).toISOString(),phenomena:["rain"]};
        return {time,station,planes:[{id:"a",key:"one",name:"TEST44",type:"B789",time,...pos,
          track:i?65:345,speed:i?16:140,approach:!i,ground:!!i,alt:i?150:600,
          runway_hint:"01",event:i===1?"arrival":null}]};
      });
      const show=()=>showHistory(card,{airport:true,id:"airport",name:"FACT",points,
          target:{key:"one",batch:points[1].time,time:points[1].time}});
      show();
      const leg=card.replay.queue[0].leg;
      if (!leg?.taxi || leg.steps.at(-1)[1].time!==points[2].time ||
        !card.shadowRoot.querySelector(".wheel-spray")?.getAnimations().length ||
        !card.shadowRoot.querySelector('.local-skyline[data-region="table"]')) return false;
      points[2].gap=true;
      show();
      return !card.replay.queue[0].leg.taxi;
    }""",
        [snapshot(), CARD_PATH],
    )
    assert not errors
    page.close()


def test_full_path_instruments_fit_and_trace_curves(browser):
    page, errors = open_dashboard(browser, 1536)
    page.set_viewport_size({"width": 1536, "height": 864})
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        const {showHistory}=await import(path+"/follow.js");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        card.setAttribute("wide-map","");
        const points=[0,1,2].map(i=>({time:Date.now()-(2-i)*90000,x:4*i,y:5*i,
          track:30+i*25,speed:165,alt:3500-i*600,name:"TEST44",type:"E190"}));
        showHistory(card,{id:"a",name:"TEST44",points});
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc(".compact-follow [data-action=cockpit]").click()
    loc(".cockpit-panel [data-action=smooth]").click()
    loc(".cockpit-panel [data-action=overview]").click()
    assert loc(".flight-path path").get_attribute("d").count("L") == 48
    for element in (
        ".cockpit-panel",
        ".cockpit-panel .flight-scales",
        ".cockpit-panel [data-action=live-follow]",
    ):
        box = loc(element).bounding_box()
        assert box["x"] + box["width"] <= 1536
    assert not errors
    page.close()


def test_recorded_departure_turn_stops_at_gap(browser):
    page, errors = open_dashboard(browser, 1280)
    assert page.evaluate(
        """async ([h,path])=>{
      const {strip}=await import(path+"/runway-evidence.js");
      const {showHistory}=await import(path+"/follow.js");
      const card=document.querySelector("airport-traffic-za");
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const axis=strip(card,"01");
      const points=[1.3,3].map((at,i)=>{
        const time=Date.now()-(1-i)*90000,pos=axis.at(at);
        if(i)pos.x+=3;
        return {time,planes:[{time,id:"a",key:"one",type:"B789",name:"TEST44",...pos,
          speed:180,track:i?48:345,alt:i?3000:950,runway_hint:"01",event:i?null:"departure"}]};
      });
      const show=()=>showHistory(card,{airport:true,id:"airport",name:"FACT",points,
        target:{key:"one",batch:points[0].time,time:points[0].time}});
      show();
      const leg=card.replay.queue[0].leg;
      if(!leg.climb || leg.steps.at(-1)[1].time!==points[1].time ||
        !leg.steps.some(s=>Math.abs(s[4])>0))return false;
      points[1].gap=true;
      show();
      return !card.replay.queue[0].leg.climb;
    }""",
        [snapshot(), CARD_PATH],
    )
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [350, 1280])
def test_complete_journey_and_evidence(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """async ([h,path])=>{
        const {showHistory}=await import(path+"/follow.js");
        const {strip}=await import(path+"/runway-evidence.js");
        const {runwayPerformance}=await import(path+"/operations.js");
        const {trajectory}=await import(path+"/landing.js");
        window.card=document.querySelector("airport-traffic-za");
        h.states["sensor.cpt_airborne"].attributes.airport_elevation_ft=151;
        card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<400?"ha":"midnight"});
        card.hass=h;
        const axis=strip(card,"01");
        window.journeyTest=(out=false,gap=false,warn=false)=>{
          const points=[13,8,3].map((km,i)=>({
            name:"TEST42",type:warn?"PA18":"B738",time:Date.now()-(2-i)*80000,
            ...axis.at(out?1+(16-km)/axis.len:-km/axis.len),track:345,speed:140,
            approach:!out,vertical:out?1250:-780,alt:200+(out?16-km:km)*172,
            event:out && i===0?"departure":null,runway_hint:"01",gap:gap && i===1
          }));
          window.visit={id:"a",name:"TEST42",registration:"ZS-XYZ",points,
            identity_context:{peak:warn?315:165},outcome:out?null:"Probable landing"};
          showHistory(card,visit);
          window.saved=JSON.stringify(points);
        };
        journeyTest();
        const [a,b]=visit.points;
        const near={...b,...axis.at(0),alt:152,paired:true,earlier:a,time:a.time+179000};
        window.stats=runwayPerformance(card,[
          {end:"01",level:"Probable landing",inbound:near},
          {end:"01",level:"Confirmed",inbound:b,time:b.time+146000},
          {end:"19",level:"Possible landing"}]);
        window.rate=trajectory([a,b],15).vertical;
        }""",
        [snapshot(), CARD_PATH],
    )
    assert page.evaluate(
        "rate===-780 && stats.includes('Near-field') && stats.includes('Ground · Median') && stats.includes('2 runway ends')"
    )
    loc = page.locator
    loc("[data-action=journey]").first.click()
    assert loc(".journey-marker").count() == 1
    assert loc(".journey-body [data-profile-chart]").first.is_visible()
    loc("[data-journey]").first.fill(
        str(page.evaluate("card.replay.journey.segments.at(-1).span*.52+160"))
    )
    assert "Unconfirmed" in loc(".journey-body").first.inner_text()
    assert "Touchdown" in loc("[data-journey-phase]").first.inner_text()
    assert loc(".trail").evaluate_all(
        "els=>els.length>0 && els.every(el=>getComputedStyle(el).fill==='none')"
    )
    assert page.evaluate("!card.replay.playing && card.replay.index===2")
    assert loc(".journey-body .roll-plane").first.is_visible()
    assert loc(".journey-body").first.evaluate("e=>e.scrollWidth<=e.clientWidth+2")
    loc("[data-action=play-follow]").first.click()
    page.clock.fast_forward(6500)
    assert page.evaluate("!card.replay.playing && JSON.stringify(visit.points)===saved")
    loc(".journey-body [data-profile-chart]").first.press("Home")
    assert page.evaluate("card.replay.index===0")
    loc("[data-action=journey]").first.click()
    assert not loc(".journey-marker").count()
    page.evaluate("journeyTest(true)")
    loc("[data-action=journey]").first.click()
    assert "Departure" in loc(".journey-body").first.inner_text()
    loc("[data-journey]").first.fill(str(page.evaluate("card.replay.journey.segments[0].span*.60")))
    assert "Lift-off" in loc("[data-journey-phase]").first.inner_text()
    page.evaluate("journeyTest(false,true)")
    loc("[data-action=journey]").first.click()
    assert not loc(".journey-marker").count()
    assert "Coverage gap" in loc(".journey-body").first.inner_text()
    assert "1m 20s" in loc(".journey-body").first.inner_text()
    loc(".journey-body").first.get_by_text("Jump to next report").click()
    assert not loc(".journey-body").first.get_by_text("Jump to next report").count()
    assert page.evaluate("card.replay.index===1 && !card.replay.playing")
    page.evaluate("journeyTest(false,false,true)")
    loc("[data-action=journey]").first.click()
    assert page.evaluate("card.replay.journey.segments.every(s=>!s.leg)")
    assert "Earlier in this visit" in loc(".tracker").inner_text()
    page.evaluate("""()=>{
      journeyTest();
      const j=window.visit;
      for(const p of j.points)delete p.name;
      j.points[1].time-=30000;
      card.setAttribute('wide-map','');
      card.cockpit=true;
      card.render();
    }""")
    loc(".cockpit-panel [data-action=journey]").click()
    assert page.evaluate("card.replay.journey.segments[0].span===50")
    loc(".chapters").get_by_role("button", name="Flare", exact=True).click()
    assert "Flare" in loc("[data-journey-phase]").first.inner_text()
    loc("[data-action=journey-layout]").click()
    assert "TEST42" in loc(".journey-stage").inner_text()
    assert loc(".journey-stage .end-scene").count() == 2
    assert loc(".journey-trace").get_attribute("points")
    assert not loc(".flight-guidance [data-fix-heading]").first.is_visible()
    loc("[data-action=journey-layout]").click()
    assert loc(".journey-stage").get_attribute("data-film") == "Cinema"
    assert loc(".journey-stage").is_visible()
    assert page.evaluate(
        """async path=>{
      const {strip}=await import(path+"/runway-evidence.js");
      const {runwayLeg}=await import(path+"/airport-motion.js");
      const {buildJourney}=await import(path+"/journey.js");
      const axis=strip(card,"01");
      const p={...visit.points.at(-1),...axis.at(.12),alt:150,outcome:"Probable landing"};
      const leg=runwayLeg(card,p,null);
      const g={...p,...axis.at(.7),time:p.time+30000,event:"arrival",ground:true,speed:30};
      const plan=points=>buildJourney({icao:card.icao,data:card.data,session:{},replay:{points}});
      const aligned=plan([p,g])[0],opposite=plan([{...p,track:165},g])[0];
      if(!aligned.leg || opposite.leg || Math.abs(axis.along(aligned.steps.at(-1)[1])-.7)>.001)return false;
      return leg.entry===.51 && leg.steps[0][1]===p && leg.steps.at(-1)[0]===1 &&
        leg.steps.every((s,i)=>!i || axis.along(s[1])>=axis.along(leg.steps[i-1][1])) &&
        !runwayLeg(card,{...p,alt:1800},null);
    }""",
        CARD_PATH,
    )
    loc("[data-action=live-follow]").first.click()
    assert not page.evaluate("card.session")
    assert not errors
    page.close()


def test_tv_auto_cameras_and_stale_final(browser):
    page, errors = open_dashboard(browser, 1350)
    page.set_viewport_size({"width": 1350, "height": 580})
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        const {strip}=await import(path+"/runway-evidence.js");
        const a=h.states["sensor.cpt_airborne"].attributes;
        a.airport_elevation_ft=151;
        const axis=strip({icao:"FACT",data:a},"01");
        const pos=axis.at(-2/axis.len);
        window.radar=()=>{
          a.updated=new Date().toISOString();
          const p={...a.aircraft[0],approach:"final",runway_hint:"01",track:345,vertical_fpm:-780,
            altitude_ft:550,speed_kt:140,east_km:pos.x,north_km:pos.y,observed:a.updated};
          card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...h.states["sensor.cpt_airborne"],
            attributes:{...a,aircraft:[p]}}}};
        };
        card.setConfig({entity:"sensor.cpt_airborne"});radar();
        card.setAttribute("wide-map","");card.render();
    }""",
        [snapshot(), CARD_PATH],
    )
    page.get_by_label("Automatic airport director").click()
    page.get_by_label("Airport TV", exact=True).click()
    page.get_by_label("Director settings").click()
    assert page.locator(".director-dialog .watch").evaluate(
        "e=>e.getBoundingClientRect().bottom<=innerHeight"
    )
    page.locator(".director-dialog select[name=program]").select_option("Live only")
    page.locator(".director-dialog .watch").click()
    assert page.evaluate("!!card.follow")
    assert "Next estimated arrival" in page.locator("[data-tv-inbound]").inner_text()
    page.clock.fast_forward(60000)
    page.evaluate("card.tick()")
    assert not page.evaluate("card.follow")
    page.evaluate("radar()")
    assert page.evaluate("!!card.follow")
    assert not errors
    page.close()


def test_turns_and_approach_sequences(browser):
    page, errors = open_dashboard(browser, 1200)
    assert page.evaluate(
        """async ([h,path])=>{
      const {flightCurve}=await import(path+"/landing.js");
      const {landingEvidence}=await import(path+"/operations.js");
      const {strip}=await import(path+"/runway-evidence.js");
      const {showHistory}=await import(path+"/follow.js");
      const card=document.querySelector("airport-traffic-za");
      h.states["sensor.cpt_airborne"].attributes.airport_elevation_ft=151;
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
      const a={x:0,y:0,track:133,time:0,speed:175}, b={x:8,y:6,track:345,time:120000,speed:140};
      const curve=flightCurve(a,b);
      if (!curve.some(s=>s[4]<-1) || curve[24][4] || curve[0][4] ||
          curve.some((s,i)=>i && Math.abs(s[3]-curve[i-1][3])>40))return false;
      const axis=strip(card,"01");
      const points=[13,8,3].map((km,i)=>{
        const time=Date.now()-(2-i)*80000;
        return {time,planes:[{id:"a",key:"one",name:"TEST44",type:"B789",time,
          ...axis.at(-km/axis.len),track:345,speed:140,approach:true,vertical:-780,alt:200+km*172,
          runway_hint:"01",outcome:i===2?"Probable landing":null}]};
      });
      const p=points[2].planes[0];
      const {approachPlan,approachProgress}=await import(path+"/landing.js");
      const plan=approachPlan({...p,speed:184,type:"E190"},12.7);
      const heavy=approachPlan({...p,speed:184},12.7);
      if (!(plan.eta>heavy.eta && approachProgress(plan,.5)>.5 &&
          Math.abs(1-approachProgress(plan,1))<.0001))return false;
      const proof=landingEvidence(card,{level:p.outcome,inbound:{...p,...axis.at(0),
        alt:150,paired:true,earlier:points[1].planes[0]}});
      if(!proof.includes("Near-field report") || !proof.includes("Exact touchdown unknown"))return false;
      const label=landingEvidence(card,{level:p.outcome,inbound:{...p,paired:true}});
      if(!label.includes("90/100") || !label.includes("Est. touchdown") ||
        landingEvidence(card,{level:"Signal lost",inbound:p})) return false;
      const show=()=>showHistory(card,{airport:true,id:"airport",name:"FACT",points,
          target:{key:"one",batch:p.time,time:p.time}});
      show();
      const leg=card.replay.queue[0].leg;
      if(leg.fixes!==3 || leg.steps[0][1].time!==points[0].time ||
         !leg.steps.every((s,i)=>!i||s[0]>leg.steps[i-1][0]))return false;
      points[2].gap=true;show();
      return !card.replay.queue[0].leg;
    }""",
        [snapshot(), CARD_PATH],
    )
    assert not errors
    page.close()


def test_inspect_returns_to_cinematic_queue(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        const {showHistory}=await import(path+"/follow.js");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        const time=Date.parse("2026-12-15T22:30:00Z");
        const p={id:"a",key:"a",name:"TEST01",type:"B789",x:1.4,y:-5,outcome:"Probable landing",
          landing_evidence:"Two aligned descents",approach:true,time,runway_hint:"01",track:345,alt:900,speed:140};
        card.setAttribute("wide-map","");
        showHistory(card,{id:"airport",name:"FACT",airport:true,day:"2026-12-16",points:[{time,planes:[p]}]});
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=step-movement]").last.click()
    loc("[data-clip-position]").fill("510")
    for _ in range(3):
        loc("[data-action=camera-mode]").click()
    assert page.evaluate("card.replay.cameraMode==='Director'")
    loc("[data-action=solo-replay]").click(timeout=3000)
    assert "Probable landing" in loc(".flight-summary").first.inner_text()
    assert "Two aligned descents" in loc(".landing-basis").first.inner_text()
    loc("[data-action=back-replay]").first.click(timeout=3000)
    assert page.evaluate(
        "card.replay.queue.length===1 && card.replay.cursor===0 && !card.replay.playing && card.replay.progress===.51"
    )
    assert loc("[data-clip-position]").input_value() == "510"
    assert not errors
    page.close()


def test_tv_inspection_and_optional_scans(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");window.polls=[];
        h.user={id:"test",is_admin:true};
        const a=h.states["sensor.cpt_airborne"].attributes;
        // Measure inspection duration separately from the 90 second expiry
        // of an unaligned final, even on slower headless renderers.
        a.aircraft[0].observed=new Date().toISOString();
        a.free_airports=1;a.aircraft[0].approach="final";a.aircraft[0].origin="JNB";a.aircraft[0].destination="CPT";
        h.callWS=async m=>{if(m.type.endsWith("/follow_refresh"))polls.push(m);return {watches:[],refreshed:false}};
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        }""",
        snapshot(),
    )
    loc = page.locator
    page.get_by_label("Automatic airport director").click()
    assert "JNB → CPT" in loc(".director-box").inner_text()
    page.get_by_label("Director settings").click()
    early = loc(".director-dialog [name=early]")
    assert not early.is_checked()
    early.check()
    loc(".director-dialog .watch").click()
    page.wait_for_function("!!card.boost?.automatic")
    page.get_by_label("Airport TV", exact=True).click()
    loc("airport-traffic-za[airport-tv]").wait_for()
    assert not loc(".compact-follow").is_visible()
    page.evaluate("""()=>{
      const time=ms=>new Date(Date.now()+ms).toISOString();
      card.timing={arrivals:[{flight:"AB123",time:time(20000)},{flight:"VOID",time:time(5000),cancelled:true}],
        departures:[{flight:"CD321",time:time(35000)},{flight:"EF987",time:time(50000)}]};
      card.movements={arrivals:[{flight:"AB001",time:time(-12000)}]};
      card.weather={observed:time(-12000),wind:255,speed_kt:17,temperature_c:18};
      card.render();
    }""")
    assert "SAST" in loc("[data-tv-clock]").inner_text()
    assert page.evaluate(
        """async path=>{
        const {countdown}=await import(path+"/broadcast.js");
        return countdown(3948)==="1h 05m 48s" && countdown(3599)==="59m 59s";
    }""",
        CARD_PATH,
    )
    assert "255° 17 kt" in loc("[data-tv-wind]").inner_text()
    assert "AB123" in loc("[data-tv-ticker]").inner_text()
    assert "AB001" in loc("[data-tv-recent]").inner_text()
    upcoming = loc("[data-tv-next]").inner_text()
    assert "VOID" not in upcoming and "AB123" in upcoming and len(upcoming.splitlines()) == 3
    page.clock.fast_forward(2000)
    assert upcoming != loc("[data-tv-next]").inner_text()
    loc(".map .target[data-id='ZS-SZF']").dispatch_event("click")
    assert "Inspecting" in loc(".director-status").inner_text()
    page.clock.fast_forward(31000)
    page.evaluate("card.tick()")
    assert page.evaluate("card.director.tv && !card.director.inspect && card.follow==='ZS-SZF'")
    page.get_by_label("Airport TV", exact=True).click()
    loc("airport-traffic-za[airport-tv]").wait_for(state="detached")
    page.clock.fast_forward(23000)
    page.evaluate("card.tick()")
    page.wait_for_function("polls.length===1 && !card.boost.left && !card.boost.waiting")
    assert loc("[data-action=boost]").first.get_attribute("aria-pressed") == "false"
    assert "No early refresh" in loc("[data-boost-state]").first.inner_text()
    page.evaluate("card.tick()")
    assert page.evaluate("polls.length===1")
    assert not errors
    page.close()


def test_daily_collection_sound_and_warnings(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """async ([h,path])=>{
        window.card=document.querySelector("airport-traffic-za");
        const {showHistory}=await import(path+"/follow.js");
        card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
        const p={id:"a",key:"a",name:"TEST01",type:"B789",x:-1.8,y:7,event:"departure",
          airline:"Example Air",foreign_operator:true,time:Date.now(),runway_hint:"01",track:345,alt:3000,speed:190};
        const b={...p,id:"b",name:"OTHER",key:"b",type:"C172",speed:310};
        card.setAttribute("wide-map","");
        showHistory(card,{id:"airport",name:"FACT",airport:true,points:[{time:p.time,planes:[p,b],
          station:{observed:new Date(p.time-6000000).toISOString(),phenomena:["rain"]}}]});
        }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=runway-clips]").click()
    loc(".clips-body select").select_option(index=1)
    assert "Check aircraft type and speed" in loc(".clip-stage").inner_text()
    loc(".playlists summary").click()
    assert loc('[data-topic="International operator"]').inner_text().endswith("1")
    assert loc('[data-topic="International"]').inner_text().endswith("0")
    loc(".daily-spotting summary").click()
    assert "Example Air (1)" in loc(".daily-spotting").inner_text()
    assert "C172" not in loc(".daily-spotting").inner_text()
    assert "1 excluded by identity checks" in loc(".daily-spotting").inner_text()
    assert "Spotlight · TEST01" in loc(".daily-spotting").inner_text()
    loc(".daily-spotting button").first.click()
    sound = loc("[data-action=replay-sound]")
    assert sound.get_attribute("aria-pressed") == "false"
    assert not loc(".strip-rain").count()
    sound.click()
    assert page.evaluate("card.replay.queue.length===1 && !!card.replaySound")
    page.evaluate("window.audioBus=card.replaySound")
    loc("[data-clip-position]").fill("520")
    assert page.evaluate("!card.replay.playing")
    loc("[data-action=all-scans]").click()
    assert page.evaluate("!card.replaySound && audioBus.ctx.state==='closed'")
    assert not errors
    page.close()


def test_fullscreen_view_and_early_refresh(browser):
    page, errors = open_dashboard(browser, 1250)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");window.polls=[];
      h.user={id:"test",is_admin:true};h.states["sensor.cpt_airborne"].attributes.free_airports=1;
      h.callWS=async m=>{if(m.type.endsWith("/follow_refresh"))polls.push(m);return {watches:[],refreshed:true}};
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    page.locator("[data-action=follow]").click()
    assert page.evaluate("polls.length===0")
    page.locator("[data-action=boost]").click()
    page.clock.fast_forward(53000)
    page.evaluate("card.tick()")
    assert page.evaluate("polls.length===1 && polls[0].aircraft===card.session.id")
    page.get_by_label("Fullscreen radar").click()
    page.locator("[data-action=deck]").click()
    page.locator("[data-panel-size=flightwidth]").press("ArrowRight")
    assert page.evaluate("card.flightwidth===31")
    page.locator("[data-action=panels]").click()
    assert not page.locator(".compact-follow").is_visible()
    page.locator("[data-action=panels]").click()
    page.locator("[data-action=clean]").click()
    assert not page.locator(".maptools").is_visible()
    page.locator(".restore-tools").click()
    page.locator("[data-action=deck]").click()
    page.locator("[data-layout=weather]").click()
    assert page.evaluate("card.appearance.preset==='weather'")
    page.get_by_label("Exit fullscreen").click()
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [355, 1280])
def test_helicopter_journey_and_discovery(browser, width):
    page, errors = open_dashboard(browser, width)
    page.evaluate(
        """async ([h,path])=>{
      window.card=document.querySelector("airport-traffic-za");
      const a=h.states["sensor.cpt_airborne"].attributes;
      a.airport_elevation_ft=151;
      const start=Date.now()-180000;
      const fix={key:"rotor",id:"rotor",name:"ZSABC",type:"B06",registration:"ZS-ABC",track:90,y:1.7};
      const ground={...fix,x:2,ground:true,speed:0,alt:0,time:start};
      const air={...fix,x:3,ground:false,speed:52,vertical:300,alt:501,time:start+60000};
      const points=[ground,air,{...air,x:3.6,vertical:-300,time:start+120000},{...ground,x:4,time:start+180000}];
      window.rotorVisit={...fix,points,start,end:Date.now(),count:4};
      window.scans=points.map(p=>({time:p.time,planes:[{...p}]}));
      const summary={...rotorVisit,points:undefined};
      h.callWS=async msg=>msg.track?{track:structuredClone(rotorVisit)}:
        msg.visits?{visits:{rotor:structuredClone(points)}}:
        msg.until_minute?{frames:structuredClone(scans)}:{tracks:[summary,
          {...summary,key:"conflict",name:"SFR123"},{...summary,key:"jet",type:"B738"}]};
      card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<500?"ha":"midnight"});
      card.hass=h;
      const {rotorLeg}=await import(path+"/rotor.js");
      const {identityCheck,aircraftIcon}=await import(path+"/tracking.js");
      const {showHistory}=await import(path+"/follow.js");
      window.showScans=()=>showHistory(card,{airport:true,id:"radar",name:"FACT",points:structuredClone(scans)});
      window.shape=aircraftIcon("B06")[2];
      const hover={...ground,ground:false,speed:2,alt:183,vertical:0};
      const check=(a,b)=>rotorLeg(card,a,b)?.rotor;
      const low={...hover,time:start+120000};
      if(check(hover,air)!=="rise" || check({...air,vertical:-275},low)!=="sink" ||
         check(hover,low)!=="hover" || check(ground,{...air,gap:true}) ||
         check(ground,{...air,uncertain:true}) || check(air,null) ||
         check(ground,{...air,time:start+331000}) || check(ground,{...air,vertical:-300}) ||
         check(ground,{...air,name:"SFR123"}) || check(ground,{...air,x:21}) ||
         check({...hover,x:9},{...low,x:9}) || check({...ground,x:9},{...air,x:9,vertical:null})) throw Error("Invalid movement classification");
      if(identityCheck({...air,identity_context:{registration_peak:340}}).type ||
        identityCheck({...air,corrected:true,identity_context:{type_changed:true,registration_peak:340}}).type!=="B06")
          throw Error("Invalid identity");
    }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    loc("[data-action=flight-history]").click()
    assert loc(".record").count() == 3
    loc(".rotor-filter").click()
    assert loc(".record").count() == 1
    assert "takeoff" in loc(".scene-badge").inner_text()
    assert "landing" in loc(".scene-badge").inner_text()
    assert loc("[data-scene=Landing]").inner_text() == "Landing · 1"
    assert loc("[data-scene=Takeoff]").inner_text() == "Takeoff · 1"
    assert loc("[data-scene=Flight]").inner_text() == "Flight · 1"
    assert loc("[data-scene=Hover]").is_disabled()
    loc("[data-scene=Landing]").click()
    assert "Play landing" in loc(".record").inner_text()
    loc(".library-body input[type=search]").fill("missing")
    assert loc("[data-scene=Landing]").inner_text() == "Landing · 0"
    assert not loc(".record").count()
    loc(".library-body input[type=search]").fill("")
    loc(".rotor-centre select").select_option("review")
    assert "SFR123" in loc(".record").inner_text()
    loc(".rotor-centre select").select_option("play")
    assert loc(".record").count() == 1
    for direction in ["out", "in"]:
        loc(f"[data-demo={direction}]").click()
        stage = loc(".rotor-demo .rotor-strip")
        assert stage.get_attribute("data-rotor") == direction
        assert stage.evaluate("e=>e.scrollWidth<=e.clientWidth+2")
        assert stage.evaluate("""e=>[".main-rotor",".tail-rotor",".roll-plane",".roll-shadow",".rotor-camera"]
          .every(s=>e.querySelector(s).getAnimations().length>0)""")
        assert page.evaluate("!card.replay && !card.session")
        loc(".demo-play").click()
        loc(".demo-panel input").fill("5500")
        phase = "Hover" if direction == "in" else "Transition"
        assert phase in loc(".demo-panel output").inner_text()
        assert loc(".demo-play").inner_text() == "Play"
        loc(".demo-loop").click()
        assert loc(".demo-loop").get_attribute("aria-pressed") == "true"
        loc(".demo-expand").click()
        assert loc(".demo-full").is_visible()
        assert loc(".demo-full").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
        if width < 500:
            assert stage.locator("> svg").evaluate("e=>e.viewBox.baseVal.width<=100")
        loc(".demo-close").click()
        assert not loc(".rotor-demo svg").count()
    loc("[data-scene=Landing]").click()
    loc(".record").click()
    loc(".journey-player").first.wait_for()
    assert page.evaluate("card.replay.journey.slot===2 && card.replay.journey.auto")
    assert loc(".rotor-strip").first.get_attribute("data-rotor") == "in"
    loc("[data-action=journey-evidence]").first.click()
    assert "Ground · 0 kt" in loc(".journey-evidence").first.inner_text()
    loc("[data-action=live-follow]").first.click()
    loc("[data-action=flight-history]").click()
    loc(".rotor-filter").click()
    loc(".record").click()
    loc(".journey-player").first.wait_for()
    assert page.evaluate(
        "card.replay.journey.segments.map(s=>s.leg?.rotor||'-').join()==='out,-,in'"
    )
    page.evaluate("card.setAttribute('wide-map','');card.cockpit=true;card.render()")
    loc(".chapters").get_by_text("Vertical lift", exact=True).click()
    assert loc(".journey-marker path").get_attribute("d") == page.evaluate("shape")
    assert loc(".dial-aircraft").first.get_attribute("d") == page.evaluate("shape")
    loc("[data-journey]").first.fill("26")
    assert "171 ft MSL" in loc("[data-journey-phase]").first.inner_text()
    for _ in range(3):
        loc("[data-action=journey-layout]").click()
    assert page.evaluate("card.replay.journey.auto")
    assert loc(".journey-stage .main-rotor").is_visible()
    loc("[data-journey]").first.fill("90")
    assert loc(".journey-stage .rotor-strip").get_attribute("data-rotor") == "flight"
    assert "Simulated" in loc("[data-journey-phase]").first.inner_text()
    loc(".chapters").get_by_text("Vertical descent", exact=True).click()
    assert "Vertical descent" in loc("[data-journey-phase]").first.inner_text()
    assert loc(".journey-stage .rotor-strip").get_attribute("data-rotor") == "in"
    loc("[data-journey]").first.fill("180")
    assert "Reported" in loc("[data-journey-phase]").first.inner_text()
    assert "Ground" in loc("[data-journey-phase]").first.inner_text()
    assert "Ground" in loc(".flight-scales").first.text_content()
    assert loc("[data-deck-motion]").first.is_hidden()
    loc("[data-action=live-follow]").first.click()
    page.evaluate("showScans()")
    assert page.evaluate("card.session.clips.map(c=>c.rotor).join()==='out,in'")
    loc("[data-action=runway-clips]").first.click()
    loc(".playlists summary").click()
    loc("[data-topic=Helicopters]").click()
    assert loc(".runway-clips select option").count() == 2
    loc(".runway-clips .watch").click()
    loc(".runway-clips").wait_for(state="detached")
    loc(".rotor-strip").first.wait_for()
    assert loc(".rotor-strip").first.get_attribute("data-rotor") == "out"
    assert not errors
    page.close()


def test_rotor_tv_and_live_only_queue(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const a=h.states["sensor.cpt_airborne"].attributes;
      a.aircraft=[];a.airport_elevation_ft=151;
      const ground={id:"a",key:"a",name:"ZSABC",type:"B06",ground:true,alt:151,x:2,y:1,speed:0};
      const air={...ground,ground:false,alt:500,vertical:360,x:2.6,speed:40};
      h.callWS=async msg=>({frames:[ground,air,{...air,vertical:-300},ground].map((p,i)=>{
        const time=Date.now()-(4-i)*50000;
        return {time,planes:[{...p,time}]};
      })});
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    loc = page.locator
    page.get_by_label("Automatic airport director").click()
    page.get_by_label("Airport TV", exact=True).click()
    for program in ["Highlights only", "Helicopters only", "Live only"]:
        page.get_by_label("Director settings").click()
        loc(".director-dialog select[name=priority]").select_option("Helicopters")
        loc(".director-dialog select[name=program]").select_option(program)
        loc(".director-dialog .watch").click()
        loc(".director-dialog").wait_for(state="detached")
        if program != "Live only":
            loc(".tv-stage .main-rotor").wait_for()
            assert "Helicopter" in loc(".tv-queue").inner_text()
            assert loc(".tv-stage").evaluate("""e=>{
              const stage=e.getBoundingClientRect();
              const board=e.parentElement.getBoundingClientRect();
              const radar=e.closest(".plot").querySelector(".map").getBoundingClientRect();
              return stage.top>=Math.max(radar.bottom,board.bottom) &&
                radar.left>=board.right && stage.bottom<=innerHeight-32;
            }""")
            loc("[data-action=tv-next]").click()
            assert loc(".tv-stage .rotor-strip").get_attribute("data-rotor") == "in"
        else:
            assert not loc(".tv-queue,.tv-stage").count()
    page.evaluate("""()=>{
      const p={id:"rotor",callsign:"ZSABC",registration:"ZS-ABC",aircraft_type:"B06",
        altitude_ft:600,speed_kt:40,vertical_fpm:-350,track:120,east_km:1,north_km:1,distance_km:1.4};
      window.report=ground=>{
        const time=new Date().toISOString();
        const fix={...p,ground,observed:time,...(ground?{altitude_ft:0,speed_kt:0,east_km:1.6}: {})};
        const h=card._hass,s=h.states["sensor.cpt_airborne"];
        card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...s,
          attributes:{...s.attributes,aircraft:[fix],updated:time}}}};
      };
      report(false);
    }""")
    assert page.evaluate("card.follow==='rotor'")
    page.clock.fast_forward(60000)
    page.evaluate("report(true)")
    assert loc(".tv-stage .rotor-strip").get_attribute("data-rotor") == "in"
    page.clock.fast_forward(12000)
    page.evaluate("card.tick()")
    assert not loc(".tv-stage").count()
    page.get_by_label("Director settings").click()
    loc(".director-dialog select[name=priority]").select_option("Balanced")
    loc(".director-dialog select[name=program]").select_option("Helicopters only")
    loc(".director-dialog .watch").click()
    loc(".director-dialog").wait_for(state="detached")
    page.evaluate("""()=>{
      report(false);
      const s=card._hass.states["sensor.cpt_airborne"],a=s.attributes;
      const jet={...a.aircraft[0],id:"jet",aircraft_type:"B738",approach:"final"};
      card.hass={...card._hass,states:{...card._hass.states,"sensor.cpt_airborne":
        {...s,attributes:{...a,aircraft:[jet,...a.aircraft]}}}};
    }""")
    assert page.evaluate("card.follow==='rotor' && !card.director.more")
    assert not errors
    page.close()


def test_remote_helicopter_and_live_journey(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """async ([h,path])=>{
      const {rotorAt}=await import(path+"/rotor.js");
      const {startFollow,replayAction}=await import(path+"/follow.js");
      window.card=document.querySelector("airport-traffic-za");
      const s=h.states["sensor.cpt_airborne"];
      const base={id:"rotor",callsign:"ZSABC",registration:"ZS-ABC",aircraft_type:"R44",
        north_km:0,track:90,ground:false};
      window.report=(x,alt,speed)=>{
        const time=new Date().toISOString();
        const plane={...base,east_km:x,altitude_ft:alt,speed_kt:speed,ground:alt===0,
          observed:time,distance_km:x,vertical_fpm:null};
        card.hass={...h,states:{...h.states,"sensor.cpt_airborne":{...s,
          attributes:{...s.attributes,aircraft:[plane],updated:time}}}};
      };
      card.setConfig({entity:"sensor.cpt_airborne"});
      report(12.8,1750,112);
      startFollow(card,"rotor");
      card.render();
      window.startJourney=()=>{
        replayAction(card,"journey");
        replayAction(card,"seek-journey",75);
        card.render();
      };
      window.check=()=>{
        const points=card.replay.points;
        const [a,b,c]=points;
        const landing=rotorAt(card,points,1);
        const climb=points.slice().reverse().map((p,i)=>({...p,time:points[i].time}));
        return landing?.rotor==="in" && landing.base===null &&
          landing.confidence==="Estimated transition" && rotorAt(card,climb,0)?.rotor==="out" &&
          !rotorAt(card,[b,c],0) && !rotorAt(card,[a,{...b,gap:true},c],1) &&
          !rotorAt(card,[a,b,{...c,x:26}],1) && !rotorAt(card,[a,b,{...c,uncertain:true}],1) &&
          !rotorAt(card,[{...a,speed:60},b,c],1) && !rotorAt(card,[{...a,alt:450},b,c],1) &&
          !rotorAt(card,[a,b,{...c,registration:"ZS-XYZ"}],1);
      };
    }""",
        [snapshot(), CARD_PATH],
    )
    page.clock.fast_forward(210000)
    page.evaluate("report(14.4,925,94);startJourney()")
    rail = page.locator("[data-journey]").first
    assert float(rail.input_value()) == 75
    page.clock.fast_forward(210000)
    paused = rail.get_attribute("max")
    rail.fill(paused)
    page.evaluate("report(18.2,0,0)")
    assert page.evaluate("check()")
    assert rail.input_value() == paused
    assert page.locator(".chapters [aria-pressed=true]").first.get_attribute("data-slot") == "0"
    assert "Landing replay available" in page.locator(".landing-cue").first.inner_text()
    page.clock.fast_forward(210000)
    page.evaluate("report(18.2,0,0)")
    assert rail.input_value() == paused
    page.get_by_text("Latest report", exact=True).first.click()
    assert not page.get_by_text("Latest report", exact=True).count()
    assert "new live report" not in page.locator(".journey-contact").first.inner_text()
    assert float(rail.get_attribute("max")) >= 420
    assert not page.evaluate("card.replay.playing")
    page.locator('[data-action="watch-landing"]').first.click()
    assert page.evaluate("card.replay.playing && card.replay.journey.slot===1")
    assert "Estimated transition" in page.locator(".journey-body").first.inner_text()
    rail.fill("320")
    assert "ft MSL" not in page.locator("[data-journey-phase]").first.inner_text()
    assert "Landing replay available" not in page.locator(".landing-cue").first.inner_text()
    page.locator("[data-action=journey-evidence]").first.click()
    evidence = page.locator(".journey-evidence").first.inner_text()
    assert "1750 ft MSL" in evidence and "925 ft MSL" in evidence
    assert "Ground · 0 kt" in evidence and "Pad elevation unknown" in evidence
    assert page.evaluate(
        """async path=>{
      const {rotorSetting}=await import(path+"/rotor.js");
      const at=(lat,lon)=>rotorSetting({data:{centre:[lat,lon]}},{site:{x:0,y:5}});
      return at(-33.95,18.42)==="Coastal" && at(-26.21,28.03)==="Urban" &&
        at(-33.85,22.35)==="Mountain" && at(-29.4,22.1)==="Countryside" &&
        rotorSetting(card,{site:{x:1,y:0}})==="Airport";
    }""",
        CARD_PATH,
    )
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [355, 1280])
def test_highlights_library_and_workspace(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 812})
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      const a=h.states["sensor.cpt_airborne"].attributes;
      a.airport_elevation_ft=151;
      const heli={id:"r",key:"r",name:"ZSABC",registration:"ZS-ABC",type:"R44",y:1,track:90};
      const jet={id:"j",key:"j",name:"TEST47",type:"B738",ground:false,y:4,speed:156,track:90};
      const ground={...heli,ground:true,alt:0,speed:0,x:1};
      const air={...heli,ground:false,alt:525,speed:46,x:2,vertical:360};
      const rows=[ground,air,{...air,x:3,alt:720,vertical:-300},ground];
      window.reads=0;
      h.callWS=async msg=>{
        if(!msg.until_minute)return {};
        reads++;
        return {frames:rows.map((p,i)=>{
          const time=Date.now()-(4-i)*60000;
          return {time,planes:[{...p,time},{...jet,x:2+i*4,time,alt:1800+i*450,approach:i===2},
            {...jet,key:"u",id:"u",name:"UNSAFE",x:2+i,time,alt:1300+i*400,uncertain:true}]};
        })};
      };
      card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<500?"ha":"midnight"});
      card.hass=h;
    }""",
        snapshot(),
    )
    page.evaluate("""()=>{
      const previous=card._hass.callWS;
      card._hass.callWS=async m=>{
        if(m.action!=="favourites")return previous(m);
        const visit={icao:card.icao,aircraft_type:"R44",registration:"ZS-ABC",
          first:Date.now()-120000,last:Date.now(),id:"r"};
        return {favourites:[{value:"ZS-ABC",visits:[visit]},{value:"ZSABC",visits:[visit]}],
          discovery:{aircraft:[{...visit,visits:3}]}};
      };
    }""")
    loc = page.locator
    loc("[data-action=catalogue]").click()
    loc(".guide-tabs button").last.click()
    assert "1 / 193 spotted" in loc(".guide-tabs").inner_text()
    assert loc(".guide-list button").count() == 1
    # The collection inserts artwork after IntersectionObserver reports the row.
    loc(".guide-list .model-thumb").wait_for(state="visible")
    info = loc(".guide-log").inner_text()
    assert "ZS-ABC" in info and "1 logbook" in info and "3 automatic" in info
    assert "3 highlights" in info
    loc(".guide-log button").click()
    loc(".scene-play").first.wait_for()
    assert loc(".scene-play").count() == 3
    assert page.get_by_label("Find aircraft", exact=True).input_value() == "R44"
    assert page.get_by_label("Saved highlight searches").bounding_box()["width"] > 90
    loc(".scene-library .dismiss").click()
    page.evaluate("reads=0")
    loc = page.locator
    loc("[data-action=scenes]").click()
    results = loc(".scene-play")
    results.first.wait_for()
    assert results.count() == 6
    assert "UNSAFE" not in loc(".scene-library").inner_text()
    picker = page.get_by_label("Highlight movement")
    picker.select_option("Approaches")
    assert results.count() == 1 and "TEST47" in results.first.inner_text()
    picker.select_option("Climbs")
    assert results.count() == 3
    page.get_by_label("Find aircraft").fill("ZS-ABC")
    assert results.count() == 1
    picker.select_option("Hover phases")
    assert results.count() == 2
    loc(".scene-fields input").first.fill("23:00")
    assert not results.count()
    loc(".scene-fields input").first.fill("00:00")
    assert page.evaluate("reads===1")
    loc(".save-scene").click()
    assert loc(".save-scene").inner_text() == "Remove filter"
    assert loc(".scene-library").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    results.first.click()
    loc(".journey-player").wait_for()
    assert page.evaluate("card.replay.journey.slot===2")
    assert "Hover" in loc("[data-journey-phase]").first.inner_text()
    loc("[data-action=play-follow]").first.click()
    assert "Reported" in loc(".report-info").first.inner_text()
    loc("[data-action=journey-reference]").first.click()
    assert loc(".journey-marker").is_visible()
    assert not loc(".map .target").is_visible()
    loc("[data-action=journey-reference]").first.click()
    assert loc(".map .target").is_visible()
    size = loc("[data-action=journey-size]")
    height = loc(".map").bounding_box()["height"]
    size.click()
    assert loc(".map").bounding_box()["height"] < height
    size.click()
    assert loc(".map").bounding_box()["height"] > height
    assert loc(".map").bounding_box()["y"] >= 0
    assert loc(".journey-player [data-profile-chart]").is_visible()
    assert loc(".chapters").evaluate("""row=>{
        const box=row.getBoundingClientRect();
        return [...row.children].every(b=>{
          const r=b.getBoundingClientRect();
          return r.left>=box.left-1 && r.right<=box.right+1 &&
            (r.bottom<=box.top+1 || r.top>=box.bottom-1 || r.top>=box.top-1 && r.bottom<=box.bottom+1);
        });
    }""")
    loc("[data-action=scene-return]").first.click()
    results.first.wait_for()
    assert results.count() == 2 and picker.input_value() == "Hover phases"
    assert page.get_by_label("Find aircraft").input_value() == "ZS-ABC"
    loc(".all-scenes").click()
    loc(".tv-track").wait_for()
    assert page.evaluate("reads===2 && card.director.reel.length===2")
    loc("[data-action=tv-next]").click()
    assert "2/2" in loc(".director-status").inner_text()
    loc("[data-action=scene-return]").click()
    results.first.wait_for()
    assert results.count() == 2
    loc(".scene-library .dismiss").click()
    loc("[data-action=scenes]").click()
    page.get_by_label("Saved highlight searches").select_option("0")
    assert picker.input_value() == "Hover phases" and results.count() == 2
    loc(".save-scene").click()
    assert loc(".save-scene").inner_text() == "Save filter"
    page.get_by_label("Find aircraft").fill("")
    picker.select_option("Approaches")
    results.first.click()
    loc(".flyby").wait_for()
    assert page.evaluate("card.replay.journey.slot===1")
    assert loc(".flyby .roll-plane").evaluate("e=>e.getAnimations().length===1")
    assert not errors
    page.close()


def test_airframe_art_and_rotation(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      h.states["sensor.cpt_airborne"].attributes.aircraft=[];
      const a={id:"a",key:"a",name:"TEST47",type:"B738",ground:false,y:3,track:90,speed:160};
      h.callWS=async msg=>({frames:[0,1,2,3].map(i=>{
        const time=Date.now()-(4-i)*60000;
        return {time,planes:[{...a,x:4*i,time,alt:1000+i*500},
          {...a,id:"b",key:"b",name:"ZSDEF",type:"R44",x:i,time,alt:1700-i*250,speed:55}]};
      })});
      card.setConfig({entity:"sensor.cpt_airborne"});card.hass=h;
    }""",
        snapshot(),
    )
    loc = page.locator
    loc("[data-action=flight-history]").click()
    loc("[data-demo=in]").click()
    icons = page.evaluate(
        """async path=>{
      const {aircraftIcon}=await import(path+"/tracking.js");
      return ["R44","B06","A139"].map(type=>aircraftIcon(type)[2]);
    }""",
        CARD_PATH,
    )
    assert len(set(icons)) == 3
    for code, design, blades in [
        ("R44", "Robinson", 2),
        ("A139", "Twin", 5),
        ("B06", "Bell 206", 2),
        ("EC20", "EC120", 3),
        ("EC30", "EC130", 3),
        ("AS50", "AS350", 3),
        ("UH1", "UH-1", 2),
    ]:
        loc(".demo-panel select").select_option(code)
        assert loc(".demo-panel").count() == 1
        assert loc(".rotor-demo .roll-plane").get_attribute("data-design") == design
        assert loc(".rotor-demo .main-rotor>g").count() == blades
        assert loc(".rotor-demo .utility-gear").count() == int(code == "A139")
    loc(".library-dialog .dismiss").click()
    page.get_by_label("Automatic airport director").click()
    page.get_by_label("Airport TV", exact=True).click()
    loc(".tv-track").wait_for()
    assert page.evaluate("""()=>{
      const d=card.director;
      return d.reel.length===6 && d.reel.every((c,i)=>!i || c.p.id!==d.reel[i-1].p.id);
    }""")
    assert "1/6" in loc(".director-status").inner_text()
    loc(".tv-stage .film-model.decoded").wait_for()
    assert loc(".tv-stage .model-thumb").is_visible()
    assert loc(".tv-stage .film-model").get_attribute("data-model") == page.evaluate(
        "card.director.show.p.type"
    )
    assert loc(".tv-stage .film-classic").evaluate("e=>getComputedStyle(e).opacity==='0'")
    loc("[data-action=tv-clean]").click()
    assert not loc(".tv-transport").is_visible()
    assert loc(".tv-stage").is_visible()
    loc("[data-action=tv-clean]").click()
    assert loc(".tv-transport").is_visible()
    loc("[data-action=tv-pause]").click()
    rail = page.get_by_label("Airport TV progress")
    rail.fill("650")
    stamp = loc("[data-tv-stamp]").text_content()
    page.clock.fast_forward(13000)
    page.evaluate("card.tick()")
    assert rail.input_value() == "650" and loc("[data-tv-stamp]").text_content() == stamp
    assert page.evaluate("""()=>{
       const s=card.shadowRoot;
       return [".tv-marker",".motion-trail",".tv-stage .roll-plane"].every(k=>{
         const a=s.querySelector(k).getAnimations()[0];
         return a.playState==="paused" && Math.abs(a.effect.getComputedTiming().progress-.65)<.001;
       })
    }""")
    loc("[data-action=tv-rewind]").click()
    assert int(rail.input_value()) < 450
    loc("[data-action=tv-speed]").click()
    assert page.evaluate("card.director.speed===.5")
    loc("[data-action=tv-pause]").click()
    page.clock.fast_forward(2000)
    page.evaluate("card.tick()")
    assert 490 < int(rail.input_value()) < 620
    assert loc("[data-tv-stamp]").text_content() != stamp
    assert not loc(".map .target").count()
    assert loc(".plot").evaluate("""e=>{
      const marker=e.querySelector(".tv-marker").getAnimations()[0];
      const stage=e.querySelector(".tv-stage .roll-plane").getAnimations()[0];
      const trail=e.querySelector(".tv-track .motion-trail").getAnimations()[0];
      return [stage,trail].every(a=>a.effect.getTiming().delay===marker.effect.getTiming().delay &&
        a.effect.getTiming().duration===marker.effect.getTiming().duration);
    }""")
    before = page.evaluate("card.director.until")
    loc("[data-action=tv-map]").click()
    assert not loc(".tv-track").count()
    assert "Live radar" in loc("[data-action=tv-map]").inner_text()
    loc("[data-action=tv-map]").click()
    assert page.evaluate("card.director.until") == before
    loc("[data-action=tv-next]").click()
    assert "2/6" in loc(".director-status").inner_text()
    assert loc(".tv-stage .rotor-strip").get_attribute("data-rotor") == "flight"
    assert not errors
    page.close()


@pytest.mark.parametrize("width", [355, 1280])
def test_local_catalogue(browser, width):
    page, errors = open_dashboard(browser, width)
    page.set_viewport_size({"width": width, "height": 780})
    page.evaluate(
        """h=>{
      window.card=document.querySelector("airport-traffic-za");
      card.setConfig({entity:"sensor.cpt_airborne",appearance:innerWidth<500?"ha":"midnight"});
      card.hass=h;
    }""",
        snapshot(),
    )
    loc = page.locator
    loc(".library [data-action=catalogue]").click()
    assert loc(".guide-list button").count() == 193
    assert loc(".catalogue").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert loc(".guide-list").evaluate("""async list=>{
        const body=list.parentElement, seen=new Set();
        for(const b of list.children){
          b.click();
          const img=body.querySelector(".guide-cutout");
          if(!img || !body.querySelector(".guide-example").textContent.includes(" · "))return false;
          if(!body.querySelector(".guide-example").textContent.includes("("+b.value+")"))return false;
          if(seen.has(img.src))continue;
          await img.decode();
          seen.add(img.src);
          const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
          canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
          ctx.drawImage(img,0,0);
          const rows=Number(img.parentElement.style.getPropertyValue("--rows"));
          for(let row=0;row<rows;row++){
            const h=canvas.height/rows,y=h*row;
            const alpha=ctx.getImageData(0,y,canvas.width,1).data;
            if(alpha.some((x,i)=>i%4===3 && x>127))return false;
            const middle=ctx.getImageData(canvas.width/2,y,1,h).data;
            if(!middle.some((x,i)=>i%4===3 && x>127))return false;
          }
        }
        return seen.size===162;
    }""")
    for code in ("A320", "B738", "C172", "R44"):
        loc(f'.guide-list button[value="{code}"]').click()
        assert loc(".guide-cutout").evaluate("""async img=>{
            await img.decode();
            const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
            canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
            ctx.drawImage(img,0,0);
            return canvas.width>=1280 && ctx.getImageData(0,0,1,1).data[3]===0 &&
              ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3]>0;
        }""")
    loc(".view-art").click()
    assert loc(".guide-art").is_visible()
    search = page.get_by_label("Find aircraft type")
    for code in [
        "A388",
        "B738",
        "E75L",
        "B77F",
        "C172",
        "AT76",
        "C130",
        "PC12",
        "PC24",
        "UH1",
        "EC30",
    ]:
        search.fill(code)
        assert loc(".guide-list [aria-pressed=true]").get_attribute("value") == code
        assert loc(".guide-art").get_attribute("width") == "1920"
        assert "undefined" not in loc(".guide-art").inner_html()
    page.get_by_label("Enlarge illustration").click()
    assert loc(".catalogue.enlarged .guide-cutout").is_visible()
    page.get_by_label("Shrink illustration").click()
    search.fill("EC120")
    assert "Colibri" in loc(".catalogue article").inner_text()
    assert "Illustrated model" in loc(".guide-example").inner_text()
    loc(".view-art").click()
    assert loc(".guide-art .roll-plane").evaluate("""el=>{
      const r=el.getBoundingClientRect(),v=el.closest("svg").getBoundingClientRect();
      return r.left>=v.left && r.top>=v.top && r.bottom<=v.bottom &&
        getComputedStyle(el).transform==="none"
    }""")
    search.fill("no match")
    assert not loc(".guide-list button").count()
    search.fill("")
    page.get_by_label("Aircraft category").select_option("Helicopter")
    assert loc(".guide-list button").count() > 10
    page.route("**/airframes/R44.webp", lambda route: route.fulfill(status=404, body=""))
    loc('.guide-list button[value="R44"]').click()
    loc(".guide-art").wait_for()
    loc(".catalogue .dismiss").click()
    assert not errors
    page.close()


def test_cinema_models_and_fallback(browser):
    page, errors = open_dashboard(browser, 1200)
    page.evaluate(
        """async ([h,path])=>{
          window.card=document.querySelector("airport-traffic-za");
          card.setConfig({entity:"sensor.cpt_airborne"});
          card.hass=h;
          const {rollStrip,animateStrips}=await import(path+"/airport-motion.js");
          const {applyAppearance}=await import(path+"/editor.js");
          const host=document.createElement("div");
          host.className="fixture";
          card.shadowRoot.append(host);
          window.shot=(type,mode="auto",uncertain=false)=>{
            applyAppearance(card,"artwork",mode);
            const p={type,name:"T49",time:Date.now(),uncertain};
            host.innerHTML=rollStrip([{p,end:"19",takeoff:true,kind:"Takeoff"}],card);
            animateStrips(host,{duration:10000,fill:"both"});
          };
        }""",
        [snapshot(), CARD_PATH],
    )
    loc = page.locator
    page.evaluate("shot('E295')")
    loc(".fixture .film-model.decoded").wait_for()
    assert loc(".fixture .model-gear").evaluate("e=>e.getAnimations().length===1")
    assert loc(".fixture .film-cutout").get_attribute("href").endswith("E295.webp")
    page.evaluate("shot('E295','classic')")
    assert not loc(".fixture .film-model").count()
    assert loc(".fixture .roll-plane").is_visible()
    page.evaluate("shot('E295','photo',true)")
    assert not loc(".fixture .film-model").count()
    page.evaluate("shot('ZZZZ','photo')")
    assert not loc(".fixture .film-model").count()
    page.route("**/airframes/A35K.webp", lambda r: r.fulfill(status=404, body=""))
    with page.expect_response("**/airframes/A35K.webp"):
        page.evaluate("shot('A35K','photo')")
    assert loc(".fixture .film-classic").evaluate("e=>getComputedStyle(e).opacity==='1'")
    assert not errors, errors
    page.close()


def test_offline_flight_arcade(browser):
    requests = set()
    page, errors = open_dashboard(browser, 1000, requests=requests)
    page.set_default_timeout(30000)
    page.evaluate(
        """h=>{
        window.card=document.querySelector("airport-traffic-za");
        card.setConfig({entity:"sensor.cpt_airborne"});
        card.hass=h;
        }""",
        snapshot(),
    )
    loc = page.locator
    assert not any("flight-game.js" in url for url in requests)
    loc(".library [data-action=fly]").click()
    loc(".launch:enabled").wait_for()
    assert loc(".plane option").count() == 193
    assert loc(".flight-game .strip").input_value() == "01"
    assert any("FACT-height.png" in url for url in requests)
    loc(".flight-game .mute").click()
    assert loc(".flight-game .mute").inner_text() == "Muted"
    loc("[data-mode=strike]").click()
    mission = loc(".flight-game .drill")
    assert mission.locator("option").count() == 73
    assert mission.locator('option[value="arrow"]').count() == 1
    assert mission.locator('option[value="breach"]').count() == 1
    mission.select_option("walker")
    assert "guided" in loc(".flight-game .brief").inner_text()
    loc(".flight-game .launch").click()
    assert "Missile walker" in loc(".flight-game output").inner_text()
    page.keyboard.press("n")
    assert loc(".flight-game .chart").is_visible()
    loc(".flight-game .home-mark").click()
    assert not loc(".flight-game .chart").is_visible()
    for key in ("KeyQ", "KeyE", "KeyT", "KeyF"):
        assert loc(f'.flight-game [data-key="{key}"]').is_visible()
    assert loc(".flight-game .missile").is_visible()
    assert loc(".flight-game .fire").is_visible()
    page.keyboard.press("p")
    assert loc(".flight-game .hold").inner_text() == "Resume"
    loc(".flight-game .hangar").click()
    assert mission.input_value() == "walker"
    loc("[data-mode=intercept]").click()
    assert mission.input_value() == ""
    mission.select_option("bomber")
    loc(".flight-game .practice input").check()
    assert mission.is_disabled()
    loc("[data-mode=free]").click()
    assert mission.is_visible()
    mission.select_option("trail")
    assert "rings" in loc(".flight-game .brief").inner_text()
    loc(".flight-game .exit").click()
    loc(".flight-game").wait_for(state="detached")
    assert not errors
    page.close()

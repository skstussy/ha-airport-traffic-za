"""Airport-relative, synthetic, time-controlled track replays."""

from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, patch

import pytest

from custom_components.ha_airport_traffic_za.const import ACSA_PAGES, AIRPORTS, links
from custom_components.ha_airport_traffic_za.feeds import FeedError, aircraft, radar
from custom_components.ha_airport_traffic_za.movements import FIELDS, MovementTracker

T = datetime(2026, 12, 14, 21, 59, tzinfo=UTC)
APPROACH = dict(
    hex="abc",
    flight="ZA01",
    lat=-33.90,
    lon=18.59,
    alt_baro=1650,
    track=166,
    gs=150,
    baro_rate=-680,
)
GROUND = dict(APPROACH, lat=-33.974, lon=18.604, alt_baro="ground", baro_rate=None, gs=7)
CLIMB = dict(APPROACH, lat=-34.04, lon=18.62, baro_rate=1300, alt_baro=2200)


def replay(tracker, sec, *rows):
    now = T + timedelta(seconds=sec)
    planes = aircraft(rows, tracker.centre, 80, False, now)
    return tracker.update(planes, now)


def test_coverage():
    assert set(FIELDS) == set(AIRPORTS)
    assert len(ACSA_PAGES) == 9
    for code in AIRPORTS:
        assert ("acsa" in links(code)) == (code in ACSA_PAGES)


def test_arrival_eta_sorted_and_landing():
    tracker = MovementTracker("FACT")
    result = replay(tracker, 0, dict(APPROACH, lat=-33.84, hex="def"), APPROACH)
    assert result["live_arrivals"] == 2
    assert T + timedelta(minutes=1) < result["calculated_eta"] < T + timedelta(minutes=3)
    first = result["movements"]["arrivals"][0]
    assert first["flight"] == "ZA01"
    assert first["time_source"] == "calculated"
    assert first["time"] == result["calculated_eta"].isoformat()
    landed = replay(tracker, 90, GROUND)
    assert landed["recent_landings"] == 1 and landed["live_arrivals"] == 0
    assert landed["calculated_eta"] is None
    assert landed["movements"]["arrivals"][0]["status"] == "Landed"
    assert replay(tracker, 180, GROUND)["movements"]["arrivals"] == landed["movements"]["arrivals"]
    assert replay(tracker, 1290)["recent_landings"] == 0


def test_no_landing_on_signal_loss_or_stale_transition():
    tracker = MovementTracker("FACT")
    replay(tracker, 0, APPROACH)
    lost = replay(tracker, 60)
    assert lost["recent_landings"] == 0 and lost["calculated_eta"] is None
    assert replay(tracker, 200, GROUND)["recent_landings"] == 0


def test_confidence_and_slow_shared_poll():
    tracker = MovementTracker("FACT")
    low = dict(APPROACH, lat=-33.76, lon=18.55, gs=55, alt_baro=350, baro_rate=-180)
    planes = aircraft([low], tracker.centre, 40, False, T)
    result = tracker.update(planes, T)
    assert planes[0]["approach"] == "possible"
    assert not result["movements"]["arrivals"] and result["calculated_eta"] is None
    assert (
        replay(tracker, 30, dict(low, alt_baro=4200))["movements"]["arrivals"][0]["approach"]
        == "likely"
    )
    assert replay(tracker, 90, APPROACH)["movements"]["arrivals"][0]["approach"] == "final"
    now = T + timedelta(seconds=515)
    planes = aircraft([GROUND], tracker.centre, 40, False, now)
    assert tracker.update(planes, now, 420)["recent_landings"] == 1


async def test_last_seen_separate_from_real_observations():
    tracker = MovementTracker("FACT")
    sample = dict(APPROACH, flight="SAA0303")

    async def read(*rows):
        with patch(
            "custom_components.ha_airport_traffic_za.feeds.fetch", return_value={"ac": list(rows)}
        ):
            return await radar(None, "FACT", tracker.centre, 40, 5, None, tracker)

    live = await read(sample)
    assert live["traffic"]["aircraft"][0]["booking_code"] == "SA303"
    assert live["traffic"]["aircraft"][0]["operator"] == "SAA"
    lost = await read()
    assert not lost["traffic"]["aircraft"] and lost["airborne"] == 0
    assert not lost["movements"]["arrivals"] and not lost["calculated_eta"]
    old = lost["traffic"]["last_seen"]
    assert len(old) == 1 and old[0]["approach"] == "final" and "calculated_eta" not in old[0]
    assert not (await read(sample))["traffic"]["last_seen"]
    assert not tracker.last_seen([], datetime.now(UTC) + timedelta(minutes=16), 40)
    await read(sample)
    assert not (await read(GROUND))["traffic"]["last_seen"]


@pytest.mark.parametrize("elapsed, expected", [(223, 1), (421, 0)])
def test_free_poll_landing_needs_fresh_ground_report(elapsed, expected):
    tracker = MovementTracker("FACT")
    replay(tracker, 0, APPROACH)
    now = T + timedelta(seconds=elapsed)
    planes = aircraft([GROUND], tracker.centre, 80, False, now)
    assert tracker.update(planes, now, 210)["recent_landings"] == expected


def test_go_around_suppresses_departure():
    tracker = MovementTracker("FACT")
    replay(tracker, 0, APPROACH)
    assert replay(tracker, 60, CLIMB)["live_departures"] == 0
    assert replay(tracker, 120, dict(CLIMB, lat=-34.075))["live_departures"] == 0


def test_departure_once_and_expiry():
    tracker = MovementTracker("FACT")
    assert replay(tracker, 0, GROUND)["live_departures"] == 0
    d = replay(tracker, 60, CLIMB)
    assert d["live_departures"] == 1 and d["live_arrivals"] == 0
    event = d["movements"]["departures"][0]
    assert event["time"] == (T + timedelta(seconds=60)).isoformat()
    assert event["time_source"] == "observed"
    assert replay(tracker, 120, CLIMB)["movements"]["departures"] == [event]
    assert replay(tracker, 1260)["live_departures"] == 0
    assert replay(MovementTracker("FACT"), 0, CLIMB)["live_departures"] == 1


def test_high_altitude_airport():
    p = dict(APPROACH, lat=-26.07, lon=28.26, track=194, alt_baro=7100)
    assert replay(MovementTracker("FAOR"), 0, p)["live_arrivals"] == 1
    assert replay(MovementTracker("FACT"), 0, dict(APPROACH, alt_baro=7100))["live_arrivals"] == 0


@pytest.mark.parametrize(
    "override",
    [
        {"baro_rate": 0},
        {"track": 89},
        {"gs": None},
        {"track": None},
        {"seen_pos": 96},
        {"baro_rate": None},
        {"alt_baro": None},
        {"alt_baro": 32000},
        {"gs": 0},
        {"lat": -33.52},
        {"track": 346},
        {"baro_rate": 1200},
    ],
)
def test_false_positives(override):
    result = replay(MovementTracker("FACT"), 0, {**APPROACH, **override})
    assert result["calculated_eta"] is None
    assert result["live_departures"] == result["live_arrivals"] == 0


def test_vertical_rate_fallback():
    t = MovementTracker("FACT")
    replay(t, 0, dict(APPROACH, baro_rate=None, lat=-33.87, alt_baro=2250))
    assert replay(t, 50, dict(APPROACH, baro_rate=None))["live_arrivals"] == 1


async def test_home_centre_one_request():
    free = AsyncMock(return_value={"ac": [APPROACH, dict(CLIMB, hex="def")]})
    with patch("custom_components.ha_airport_traffic_za.feeds.fetch", free):
        data = await radar(None, "FACT", (-33.7, 18.35), 5, 1, None, MovementTracker("FACT"))
    free.assert_called_once()
    assert free.call_args.args[1].startswith("https://api.adsb.lol/v2/point/")
    assert len(free.call_args.args) == 2
    assert data["airborne"] == data["overhead"] == 0
    assert data["live_arrivals"] == data["live_departures"] == 1
    assert data["traffic"]["aircraft"] == []


async def test_stale_feed_not_reused():
    with patch(
        "custom_components.ha_airport_traffic_za.feeds.fetch",
        return_value={"now": 1, "ac": [APPROACH]},
    ):
        with pytest.raises(FeedError, match="out of date"):
            await radar(None, "FACT", (-33.97403, 18.60433), 40, 5, None, MovementTracker("FACT"))


async def test_uncertain_report_does_not_fire_overhead_or_become_ground():
    from custom_components.ha_airport_traffic_za.flight_events import observations
    from custom_components.ha_airport_traffic_za.watch import evaluate, selection

    tracker = MovementTracker("FACT")
    slow = dict(GROUND, flight="ZSRGM", alt_baro=0, gs=1)

    async def read(row):
        with patch(
            "custom_components.ha_airport_traffic_za.feeds.fetch", return_value={"ac": [row]}
        ):
            return await radar(None, "FACT", tracker.centre, 40, 5, None, tracker)

    result = await read(slow)
    p = result["traffic"]["aircraft"][0]
    assert result["uncertain"] == 1
    assert p["uncertain"] and p["movement"] == "Uncertain"
    assert result["nearest"] is None
    assert result["airborne"] == result["on_ground"] == result["overhead"] == 0
    assert [name for name, _ in observations(result)] == ["detected"]
    key = f"traffic|{p['id']}|ZSRGM"
    with pytest.raises(ValueError):
        selection(key, result, {}, T)
    confirmed = await read(dict(slow, alt_baro=650, gs=77))
    assert confirmed["airborne"] == confirmed["overhead"] == 1
    assert confirmed["on_ground"] == confirmed["recent_landings"] == 0
    watch = selection(key, confirmed, {}, T)
    watch.update(events=["overhead"], sent=[], created=T.isoformat())
    assert not evaluate(watch, result, {}, T)[0]
    assert "overhead" in evaluate(watch, confirmed, {}, T)[0]


def test_slow_fixed_wing_at_altitude():
    tracker = MovementTracker("FACT")
    planes = aircraft(
        [
            dict(APPROACH, t="PA22", alt_baro=1925, gs=1),
            dict(APPROACH, hex="def", t="EC30", alt_baro=1925, gs=1),
            dict(GROUND, hex="ghi", t="A320", gs=1),
        ],
        tracker.centre,
        40,
        False,
        T,
    )
    result = tracker.update(planes, T)
    assert [p["id"] for p in planes if p.get("uncertain")] == ["abc"]
    assert not result["live_arrivals"]


def test_low_slow_track_needs_corroboration():
    tracker = MovementTracker("FACT")

    def sample(sec, lat):
        now = T + timedelta(seconds=sec)
        planes = aircraft(
            [dict(GROUND, lat=lat, alt_baro=120, gs=None)], tracker.centre, 40, False, now
        )
        tracker.update(planes, now)
        return planes[0]

    assert sample(0, -33.97)["uncertain"]
    assert sample(60, -33.9701)["uncertain"]
    assert not sample(120, -33.95).get("uncertain")
    assert sample(600, -33.93)["uncertain"]


def test_level_segment_after_descent_is_only_possible():
    tracker = MovementTracker("FACT")
    replay(tracker, 0, dict(APPROACH, alt_baro=2450, lat=-33.86))
    when = T + timedelta(seconds=60)
    planes = aircraft([dict(APPROACH, baro_rate=0)], tracker.centre, 40, False, when)
    result = tracker.update(planes, when)
    assert planes[0]["approach"] == "possible"
    assert result["calculated_eta"] is None
    assert not result["movements"]["arrivals"]
    assert replay(tracker, 100, GROUND)["recent_landings"] == 0


def test_unaligned_descent_requires_unique_schedule_for_hint():
    row = dict(flight="SA327", scheduled=T + timedelta(minutes=5), cancelled=False)
    sample = dict(APPROACH, flight="SAA0327", lat=-33.974, lon=18.78, track=270)
    for services, expected in [
        ([], None),
        ([row], "possible"),
        ([row, row], None),
        ([dict(row, cancelled=True)], None),
        ([dict(row, scheduled=T + timedelta(hours=4))], None),
    ]:
        tracker = MovementTracker("FACT")
        tracker.scheduled_arrivals = services
        planes = aircraft([sample], tracker.centre, 40, False, T)
        result = tracker.update(planes, T)
        assert planes[0].get("approach") == expected
        assert result["calculated_eta"] is None and result["live_arrivals"] == 0


def test_last_seen_outcomes_and_confirmed_phases():
    t = MovementTracker("FACT")

    def read(seconds, row):
        now = T + timedelta(seconds=seconds)
        planes = aircraft([row], t.centre, 80, False, now)
        t.update(planes, now)
        return planes[0], t.last_seen(planes, now, 40)

    low = dict(APPROACH, lat=-33.956, lon=18.60, alt_baro=420)
    approach, _ = read(0, low)
    assert approach["flight_phase"] == "Final approach"
    assert t.last_seen([], T + timedelta(seconds=10), 40)[0]["outcome"] == "Possible landing"
    assert not t.landings
    landed, _ = read(30, GROUND)
    assert landed["flight_phase"] == "Confirmed on ground" and landed["airport_event"] == "arrival"
    taxi, _ = read(60, GROUND)
    assert taxi["flight_phase"] == "Taxiing" and "airport_event" not in taxi
    taking_off, _ = read(100, dict(CLIMB, lat=-34.0, alt_baro=900))
    assert taking_off["flight_phase"] == "Taking off" and taking_off["airport_event"] == "departure"
    _, missing = read(200, dict(CLIMB, lat=-34.38))
    assert missing[0]["outcome"] == "Departed coverage"

    read(240, dict(CLIMB, lat=-34.30))
    assert t.last_seen([], T + timedelta(seconds=450), 40)[0]["outcome"] == "Likely left coverage"


@pytest.mark.parametrize("rate,probable", [(-740, True), (-2200, False)])
def test_lost_final_requires_vertical_agreement_and_elapsed_time(rate, probable):
    tracker = MovementTracker("FACT")

    def observe(sec, p):
        now = T + timedelta(seconds=sec)
        rows = aircraft([p], tracker.centre, 80, False, now)
        tracker.update(rows, now)
        assert not tracker.last_seen(rows, now, 80)

    observe(0, dict(APPROACH, lat=-33.925, lon=18.5895, alt_baro=870))
    observe(24, dict(APPROACH, lat=-33.94, lon=18.594, alt_baro=580, gs=140, baro_rate=rate))
    early = tracker.last_seen([], T + timedelta(seconds=30), 80)[0]
    assert early.get("outcome") != "Probable landing"
    assert "_threshold_seconds" not in early
    lost = tracker.last_seen([], T + timedelta(seconds=70), 80)[0]
    assert (lost.get("outcome") == "Probable landing") is probable
    if probable:
        assert "RWY 19" in lost["landing_evidence"]
        assert "Two aligned descents" in lost["landing_evidence"]
    observe(92, CLIMB)
    new = tracker.last_seen([], T + timedelta(seconds=130), 80)[0]
    assert "landing_evidence" not in new and not tracker.landings


def test_different_registration_does_not_confirm_landing():
    tracker = MovementTracker("FACT")
    replay(tracker, 0, dict(APPROACH, r="ZS-ABC"))
    replay(tracker, 30, dict(GROUND, r="ZS-XYZ"))
    assert not tracker.landings


@pytest.mark.parametrize("touch", [True, False])
def test_runway_and_missed_approach(touch):
    tracker = MovementTracker("FACT")

    def observe(seconds, row):
        now = T + timedelta(seconds=seconds)
        planes = aircraft([row], tracker.centre, 80, False, now)
        tracker.update(planes, now)
        tracker.last_seen(planes, now, 80)
        return planes[0]

    first = observe(0, dict(APPROACH, lat=-33.94, lon=18.594, alt_baro=900))
    assert first["runway_hint"] == "19"
    last = observe(25, dict(APPROACH, lat=-33.954, lon=18.5985, alt_baro=390))
    assert last["supported_final"]
    assert tracker.last_seen([], T + timedelta(seconds=45), 80)[0]["outcome"] == "Probable landing"
    assert not tracker.landings
    if touch:
        assert observe(55, GROUND)["airport_event"] == "arrival"
    climb = observe(128, CLIMB)
    assert climb["runway_hint"] == "19"
    assert climb["maneuver"] == ("Possible touch-and-go" if touch else "Possible go-around")
    assert bool(tracker.landings) == touch
    assert bool(tracker.departures) == touch

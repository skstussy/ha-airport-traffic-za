"""History retains only the observed fixes required for bounded replay."""

import json
from datetime import UTC, datetime, timedelta

from custom_components.ha_airport_traffic_za.history import MAX_POINTS, MAX_TRACKS, FlightHistory

NOW = datetime(2026, 12, 19, 12, tzinfo=UTC)


def sample(seconds=0, **changes):
    return {
        "id": "adc001",
        "callsign": "TEST1",
        "registration": "ZS-ABC",
        "aircraft_type": "C172",
        "east_km": 4.2,
        "north_km": 2,
        "speed_kt": 90,
        "altitude_ft": 1500,
        "observed": (NOW + timedelta(seconds=seconds)).isoformat(),
        "latitude": -33.1,
        "longitude": 18.8,
        "private": "exclude",
        **changes,
    }


def test_retained_service_routes_require_unique_movement_and_service():
    h = FlightHistory()
    a = sample(
        callsign="BAW043", booking_code="BA0043", airline="British Airways", airport_event="arrival"
    )
    service = {"flight": "BA43", "scheduled": NOW.isoformat(), "airport": "LHR"}
    h.record([a], 210, NOW)

    def match(*rows):
        h.match_routes({"_services": {"arrivals": rows}})
        return h.read(now=NOW + timedelta(seconds=10), day="2026-12-19", minutes=(0, 1440))[
            "frames"
        ][0]["planes"][0]

    for rows in [
        [dict(service, cancelled=True)],
        [dict(service, flight="BA430")],
        [dict(service, scheduled=(NOW + timedelta(hours=2)).isoformat())],
        [service, dict(service, airport="JNB")],
        [dict(service, id="someone-else")],
    ]:
        p = match(*rows)
        assert p["foreign_operator"] and not p["international"] and "route_match" not in p
    p = match(service)
    assert p["international"] and p["route_match"] == "LHR" and "origin" not in p
    assert "route_match" not in match(service, dict(service, airport="JNB"))
    assert match(service)["international"]
    assert "route_match" not in match(dict(service, cancelled=True))
    h = FlightHistory()
    h.record([a, dict(a, id="abc002", registration="G-XYZ")], 210, NOW)
    assert "route_match" not in match(service)
    h = FlightHistory()
    h.record([dict(a, origin="JNB")], 210, NOW)
    assert not match(service)["international"]
    h = FlightHistory()
    h.record(
        [
            dict(
                a,
                airport_event="departure",
                airline="Airlink",
                booking_code="4Z43",
                callsign="LNK43",
            )
        ],
        210,
        NOW,
    )
    service["flight"] = "4Z43"
    assert "route_match" not in match(service)
    h.match_routes({"_services": {"departures": [service]}})
    p = match()
    assert p["international"] and not p["foreign_operator"]


def test_replay_spotting_context():
    h = FlightHistory()
    h.record([sample(airport_event="arrival", origin="LHR")], 60, NOW)
    h.record(
        [sample(60, callsign="TEST2", airport_event="departure", destination="JNB")],
        60,
        NOW + timedelta(seconds=60),
    )

    def frames():
        return h.read(now=NOW + timedelta(seconds=150), day="2026-12-19", minutes=(0, 1440))[
            "frames"
        ]

    a, b = [f["planes"][0] for f in frames()]
    assert a["first_visit"] and a["international"] and a["rare_type"]
    assert not b["first_visit"] and not b["international"]
    h.record(
        [sample(120, id="abc002", registration="ZS-XYZ", origin="ZZZ")],
        60,
        NOW + timedelta(seconds=120),
    )
    assert not frames()[0]["planes"][0]["rare_type"]
    assert not frames()[-1]["planes"][0]["international"]
    assert all("rare_type" not in p for t in h.tracks.values() for p in t["points"])


def test_identity_and_route_evidence_stays_local_to_visit():
    h = FlightHistory()
    a = sample(aircraft_type="PA18", speed_kt=325)
    b = sample(210, aircraft_type="PA18", speed_kt=168, airport_event="arrival")
    h.record([a], 210, NOW)
    h.record([b], 210, NOW + timedelta(seconds=210))
    displayed = h.with_identity([b])[0]
    assert displayed["identity_context"]["peak"] == 325 and "identity_context" not in b
    now = NOW + timedelta(seconds=220)
    row_data = h.read(now=now)["tracks"][0]
    detail = h.read(row_data["key"], now)["track"]
    assert (
        detail["identity_context"] == row_data["identity_context"] == displayed["identity_context"]
    )
    assert "identity_context" not in h.tracks[row_data["key"]]
    assert "identity_context" not in detail["points"][-1]
    row = {"id": b["id"], "callsign": "TEST1", "time": b["observed"], "origin": "LHR"}

    def frames():
        return h.read(now=NOW + timedelta(seconds=220), day="2026-12-19", minutes=(0, 1440))[
            "frames"
        ]

    h.match_routes({"arrivals": [row, {**row, "origin": "JNB"}]})
    assert not frames()[-1]["planes"][0]["international"]
    h.match_routes({"arrivals": [row]})
    p = frames()[-1]["planes"][0]
    assert p["route_match"] == "LHR" and p["international"] and "origin" not in p
    h.match_routes({"arrivals": [row, {**row, "origin": "JNB"}]})
    assert not frames()[-1]["planes"][0]["international"]
    c = sample(420, aircraft_type="B738", speed_kt=140, callsign="OTHER")
    h.record([c], 210, NOW + timedelta(seconds=420))
    context = h.with_identity([c])[0]["identity_context"]
    assert context["peak"] == 140 and context["type_changed"]
    d = sample(630, registration="ZS-XYZ")
    h.record([d], 210, NOW + timedelta(seconds=630))
    assert h.with_identity([d])[0]["identity_context"]["registration_changed"]


def test_history_gaps_and_expiry():
    h = FlightHistory()
    h.record([sample()], 210, NOW)
    h.record([], 210, NOW + timedelta(seconds=210))
    h.record([sample(420)], 210, NOW + timedelta(seconds=420))
    h.record([sample(420)], 210, NOW + timedelta(seconds=425))
    rows = h.read(now=NOW + timedelta(seconds=425))["tracks"]
    assert len(rows) == 1 and rows[0]["count"] == 2
    key = rows[0]["key"]
    track = h.read(key, NOW + timedelta(seconds=425))["track"]
    preview = h.read(now=NOW + timedelta(seconds=425), visits=[key, "expired"])["visits"]
    assert list(preview) == [key] and preview[key][1]["gap"]
    assert not {"station", "latitude", "longitude", "private"} & preview[key][0].keys()
    assert track["points"][1]["gap"] and track["points"][0]["x"] == 4.2
    assert all(k not in json.dumps(track) for k in ["latitude", "longitude", "private"])
    assert h.read(key, NOW + timedelta(hours=2))["track"]["points"] == track["points"][-1:]
    assert h.read(key, NOW + timedelta(hours=3))["track"] is None
    assert h.read(now=NOW + timedelta(hours=3)) == {"tracks": []}


def test_history_identity_and_limits():
    h = FlightHistory()
    for i, updates in enumerate(
        ({}, {"registration": "ZS-XYZ"}, {"callsign": "TEST2", "registration": "ZS-XYZ"})
    ):
        h.record([sample(i * 60, **updates)], 60, NOW + timedelta(seconds=i * 60))
    assert len(h.tracks) == 3
    h.record(
        [sample(1800, callsign="TEST2", registration="ZS-XYZ")], 60, NOW + timedelta(seconds=1800)
    )
    assert len(h.tracks) == 4
    h = FlightHistory()
    for i in range(MAX_POINTS + 5):
        h.record([sample(i * 30)], 30, NOW + timedelta(seconds=i * 30))
    assert h.read(now=NOW + timedelta(seconds=2100))["tracks"][0]["count"] == MAX_POINTS
    h.record(
        [sample(2200, id=str(n)) for n in range(MAX_TRACKS)], 30, NOW + timedelta(seconds=2200)
    )
    assert len(h.tracks) == MAX_TRACKS
    assert not any(t["id"] == "adc001" for t in h.tracks.values())


def test_partial_callsign_uses_registration():
    h = FlightHistory()
    for i, name in enumerate(["N", "UNKNOWN", "TEST1", "?"]):
        h.record([sample(i, callsign=name)], 210, NOW + timedelta(seconds=i))
        assert h.read(now=NOW)["tracks"][0]["name"] == ("ZS-ABC" if i < 2 else "TEST1")
    assert len(h.tracks) == 1


def test_saved_history_limits_restore_and_retention():
    changes = []
    archive = FlightHistory(7, lambda: changes.append(True))
    archive.record([sample(booking_code="SA321", flight_number="SA321")], 210, NOW)
    saved = json.loads(json.dumps(archive.snapshot()))
    archive.record([sample(210)], 210, NOW + timedelta(seconds=210))
    assert len(saved[0]["points"]) == 1
    assert len(changes) == 2
    restarted = FlightHistory(7)
    restarted.restore([{}, None, *saved], NOW)
    restarted.record([sample(210)], 210, NOW + timedelta(seconds=210))
    key = saved[0]["key"]
    assert restarted.read(key, NOW)["track"]["points"][-1]["gap"]
    assert restarted.read(now=NOW + timedelta(days=6))["tracks"][0]["booking"] == "SA321"
    assert not restarted.read(now=NOW + timedelta(days=8))["tracks"]
    shorter = FlightHistory(1)
    shorter.restore(saved, NOW + timedelta(days=1))
    assert not shorter.tracks
    assert all(k not in json.dumps(saved) for k in ["private", "latitude", "longitude"])


def test_activity_by_sast_date_and_snapshot_replay():
    h = FlightHistory(1)
    second = sample(
        id="other", callsign="OTHER", airline="Test", altitude_ft=7000, airport_event="departure"
    )
    h.record(
        [sample(airline="Test"), second, sample(id="bad", uncertain=True, speed_kt=999)], 210, NOW
    )
    h.record([sample(210, airport_event="arrival", ground=True)], 210, NOW + timedelta(seconds=210))
    h.record([sample(1300)], 210, NOW + timedelta(seconds=1300))
    h.record([sample(36000)], 210, NOW + timedelta(hours=10))
    query = dict(now=NOW + timedelta(hours=10), day="2026-12-19")
    a = h.read(**query)["activity"]
    assert a["aircraft"] == a["hourly"][14] == 2
    assert a["airlines"] == [("Test", 2)] and a["types"] == [("C172", 2)]
    assert a["peaks"]["alt"]["value"] == 7000 and a["peaks"]["speed"]["value"] == 90
    assert a["arrivals"] == a["departures"] == 1
    assert h.read(now=query["now"], day="2026-12-20")["activity"]["hourly"][0] == 1
    frames = h.read(**query, minutes=(840, 900))["frames"]
    assert [len(f["planes"]) for f in frames] == [3, 1, 1]
    assert [f["gap"] for f in frames] == [False, False, True]
    assert len(h.read(**query, minutes=(840, 841))["frames"]) == 1
    assert not h.read(**query, minutes=(900, 1000))["frames"]


def test_weekly_trends_distinguish_quiet_days_and_missing_coverage():
    h = FlightHistory(7)
    h.record([], 210, NOW - timedelta(days=2))
    h.record([sample(vertical_fpm=430, airport_event="departure")], 210, NOW)
    h.record([sample(210, vertical_fpm=-600)], 210, NOW + timedelta(seconds=210))
    h.record(
        [sample(1500, ground=True, airport_event="arrival")], 210, NOW + timedelta(seconds=1500)
    )
    now = NOW + timedelta(seconds=1501)
    restored = FlightHistory(7)
    restored.restore(h.snapshot(), now, batches=h.batches)
    data = restored.read(now=now, day="2026-12-19")
    trend = data["trend"]
    assert len(trend) == 7 and trend[-3]["aircraft"] == 0 and trend[-2]["aircraft"] is None
    assert trend[-1]["partial"] and trend[-1]["polls"] == 3 and trend[-1]["gaps"] == 1
    a = data["activity"]
    assert data["week"]["samples"] == 1
    assert data["week"]["movements"][14] == [1, 1]
    assert data["week"]["registrations"] == [("ZS-ABC", 1)]
    assert data["week"]["types"] == [("C172", 1)]
    assert a["movements"][14] == [1, 1]
    assert a["visits"] == [("ZS-ABC", 2)]
    key = a["groups"]["totals"]["Departures"][0]
    assert len(a["groups"]["types"]["C172"]) == 2
    points = restored.read(key, now)["track"]["points"]
    assert [p["phase"] for p in points] == ["Climbing", "Descending"]
    assert (
        restored.read(now=now, day="2026-12-19", minutes=(840, 900))["frames"][0]["planes"][0][
            "key"
        ]
        == key
    )
    restored.prune(now + timedelta(days=8))
    assert not restored.batches


def test_coverage_means_and_ranked_history_links():
    h = FlightHistory(7)
    h.record([sample()], 210, NOW)
    h.record([sample(60, altitude_ft=3500, speed_kt=130)], 210, NOW + timedelta(seconds=60))
    h.record(
        [sample(270, ground=True, speed_kt=0, altitude_ft=0)], 210, NOW + timedelta(seconds=270)
    )
    h.record([], 210, NOW + timedelta(hours=1))
    now = NOW + timedelta(hours=1)
    data = h.read(now=now, day="2026-12-19")
    row = data["trend"][-1]
    assert row["hourly"][13:16] == [None, 1, 0]
    assert row["coverage"] == round((210 + 60 + 210 + 210) / 864, 1)
    assert data["trend"][-2]["coverage"] is None
    stats = data["activity"]
    assert stats["means"] == {"alt": 2500, "speed": 110}
    for record in stats["peaks"].values():
        assert h.read(record["key"], now)["track"]["registration"] == "ZS-ABC"


def test_follow_profile_station_and_weekly_links():
    h = FlightHistory(1)
    for i in (0, 210, 2400):
        h.record([sample(i, airline="Demo")], 210, NOW + timedelta(seconds=i))
    now = NOW + timedelta(seconds=2400)
    for i in (300, -120, -120):
        h.record_weather(
            dict(
                observed=(NOW + timedelta(seconds=i)).isoformat(),
                wind=270,
                speed_kt=12,
                gust_kt=22,
                report="omit",
            ),
            now,
        )
    assert len(h.weather) == 2 and "omit" not in str(h.weather)
    stored = FlightHistory(1)
    stored.restore(h.snapshot(), now, batches=h.batches, weather=h.weather)
    assert stored.weather == h.weather
    keys = list(h.tracks)
    assert len(keys) == 2
    assert stored.read(now=now, follow="adc001")["track"]["key"] == keys[-1]
    assert stored.read(now=now, follow="unseen")["track"] is None
    assert stored.read(now=now, profile="zsabc")["profile"]["visits"] == 2
    assert stored.read(now=now, profile="ZS-AAA")["profile"] is None
    assert "station" not in stored.read(keys[0], now)["track"]["points"][0]
    assert (
        stored.read(keys[0], now, include_weather=True)["track"]["points"][0]["station"]
        == h.weather[0]
    )
    data = stored.read(now=now, day="2026-12-19")
    for field, name in (("airlines", "Demo"), ("types", "C172"), ("registrations", "ZS-ABC")):
        assert data["week"]["groups"][field][name] == sorted(keys)
    frames = stored.read(now=now, day="2026-12-19", minutes=(840, 900), include_weather=True)[
        "frames"
    ]
    assert [f["station"] for f in frames] == [h.weather[0], h.weather[0], h.weather[1]]
    assert stored.weather_at(h.weather[0]["time"] - 1) is None
    assert stored.weather_at(h.weather[-1]["time"] + 5400001) is None
    stored.prune(now + timedelta(days=1))
    assert not stored.weather


def test_fortnight_and_elapsed_day_comparison():
    h = FlightHistory(14)
    for seconds in [-7 * 86400 - 3600, -7 * 86400, -86400, -86400 + 210, -3600, 0]:
        h.record(
            [
                sample(
                    seconds,
                    airline="Local",
                    id="different" if seconds == -86400 + 210 else "adc001",
                )
            ],
            210,
            NOW + timedelta(seconds=seconds),
        )
    data = h.read(day="2026-12-19", now=NOW)
    assert data["same_day"]["totals"] == [1, 1]  # Ignore yesterday's later report
    assert data["same_week"]["hours"] == 2
    assert data["same_week"]["airline"] == [("Local", 2, 2)]
    assert data["same_week"]["type"] == [("C172", 2, 2)]
    assert data["week"]["returns"] == [("ZS-ABC", 3)]
    assert data["trend"][-1]["elapsed_coverage"] == round(420 / 504, 1)
    assert data["trend"][-1]["partial"]
    assert h.read(day="2026-12-05", now=NOW)["same_day"] is None


def test_restart_gap_and_local_profile():
    h = FlightHistory(1)
    h.record(
        [
            sample(),
            *[sample(id=str(i), registration=f"ZS-{i}", aircraft_type="A320") for i in range(20)],
        ],
        210,
        NOW,
    )
    resumed = FlightHistory(1)
    resumed.restore(h.snapshot(), NOW)
    resumed.record([sample(30)], 210, NOW + timedelta(seconds=30))
    track = resumed.read(follow="adc001", now=NOW + timedelta(seconds=30))["track"]
    assert track["points"][-1]["break_reason"] == "restart"
    resumed.tracks[track["key"]]["outcome"] = "Possible landing"
    data = resumed.read(day="2026-12-19", now=NOW + timedelta(seconds=30))
    assert data["activity"]["possible"] == 1
    assert data["activity"]["arrivals"] == 0
    assert data["activity"]["groups"]["totals"]["Possible landings"] == [track["key"]]
    profile = resumed.profile("zsabc")
    assert profile["sample"] == 21 and profile["type_count"] == 1


def test_future_forecast_verified_only_after_matching_report():
    archive = FlightHistory(1)
    target = NOW + timedelta(hours=1)
    cells = [None] * 25
    cells[12] = [0, 5, 7, 20, {"temp": 21}]
    grid = {"frames": [{"time": int(target.timestamp()), "cells": cells}]}
    assert not archive.verify_forecast(grid, NOW)["matches"]
    cells[12][2] = 12
    archive.verify_forecast(grid, NOW + timedelta(minutes=30))
    assert len(archive.forecasts) == 1
    other = FlightHistory(1)
    other.restore([], target, forecasts=archive.forecasts + [{}, None])
    report = dict(wind=25, speed_kt=12, temperature_c=20)
    other.record_weather(dict(report, observed=NOW.isoformat()), target)
    assert not other.verify_forecast(grid, target)["matches"]
    later = target + timedelta(minutes=15)
    other.record_weather(dict(report, observed=later.isoformat()), later)
    result = other.verify_forecast(grid, later)
    assert len(result["winds"]) == 2
    assert result["matches"] == [
        dict(time=int(target.timestamp() * 1000), lead=60, speed_kt=5, temperature_c=1)
    ]
    other.prune(later + timedelta(days=2))
    assert not other.forecasts
    restored = FlightHistory(1)
    restored.restore([], later + timedelta(days=2), scores=list(other.scores.values()) + [None, {}])
    result = restored.verify_forecast({}, later + timedelta(days=2))
    assert not result["matches"] and len(result["week"]) == 1
    assert result["week"][0]["temperature_c"] == 1
    restored.prune(later + timedelta(days=7))
    assert not restored.scores


def test_daily_runway_counts_and_change_evidence():
    h = FlightHistory(1)
    for i, end in enumerate(["01", "01", "19", "19"]):
        at = i * 90
        h.record(
            [sample(at, id=str(i), runway_hint=end, approach="final")],
            90,
            NOW + timedelta(seconds=at),
        )
    h.record([sample(360, id="3", vertical_fpm=700)], 90, NOW + timedelta(seconds=360))
    h.record(
        [sample(450, id="3", runway_hint="19", approach="final")], 90, NOW + timedelta(seconds=450)
    )
    h.record(
        [
            sample(540, id="3", runway_hint="19", airport_event="arrival", ground=True),
            sample(540, id="4", runway_hint="19", airport_event="departure"),
        ],
        90,
        NOW + timedelta(seconds=540),
    )
    list(h.tracks.values())[0]["outcome"] = "Probable landing"
    a = h.read(day="2026-12-19", now=NOW + timedelta(minutes=10))["activity"]
    assert len(a["runway_hours"]["01"]) == 24
    assert a["runway_hours"]["01"][14] == 2
    assert sum(a["runway_hours"]["19"]) == 3
    assert a["runways"]["01"] == {"approach": 2, "estimated": 1, "probable": 1}
    assert {row["event"] for row in a["operations"][:2]} == {"arrival", "departure"}
    assert all(row["key"] in a["groups"]["totals"]["RWY " + row["end"]] for row in a["operations"])
    assert a["runways"]["19"] == {"approach": 3, "arrival": 1, "departure": 1}
    assert a["arrivals"] == 1 and a["estimates"]["Repeated approach"] == 1
    assert [d["end"] for d in a["directions"]] == ["01", "19"]
    assert a["alignment"]["end"] == "19"
    assert {case["level"] for case in a["cases"]} >= {
        "Departure",
        "Probable landing",
        "Confirmed",
        "Repeated approach",
    }
    assert a["movements"][14] == [1, 1]
    assert len(a["groups"]["totals"]["RWY 19"]) == 3


def test_approach_outcomes_are_separate_from_arrivals():
    h = FlightHistory(1)
    h.record([sample(id=i, approach="final", runway_hint="01") for i in "abcd"], 210, NOW)
    now = NOW + timedelta(seconds=210)
    h.record(
        [
            sample(210, id="a", altitude_ft=2100, vertical_fpm=450),
            sample(210, id="b", maneuver="Possible go-around"),
            sample(210, id="c", airport_event="arrival", ground=True),
        ],
        210,
        now,
        missing=[sample(id="d", outcome="Departed coverage")],
    )
    a = h.read(now=now, day="2026-12-19")["activity"]
    by_level = {c["level"]: c for c in a["cases"]}
    assert set(by_level) == {
        "Confirmed",
        "Possible go-around",
        "Signal lost",
        "Possible missed approach",
    }
    assert a["arrivals"] == 1
    assert by_level["Confirmed"]["inbound"]["runway_hint"] == "01"
    assert "inbound" not in by_level["Signal lost"]


def test_airport_replay_reports_last_outcome_and_cloud_base():
    h = FlightHistory(1)
    h.record(
        [sample(approach="likely", runway_hint="01", altitude_ft=3200, booking_code="BA0043")],
        210,
        NOW,
    )
    h.record([sample(210, approach="final", runway_hint="01")], 210, NOW + timedelta(seconds=210))
    now = NOW + timedelta(seconds=420)
    h.record(
        [],
        210,
        now,
        missing=[
            dict(sample(210), outcome="Probable landing", landing_evidence="Two aligned descents")
        ],
    )
    frames = h.read(now=now, day="2026-12-19", minutes=(840, 900))["frames"]
    assert len(frames) == 2 and "outcome" not in frames[0]["planes"][0]
    assert frames[1]["planes"][0]["outcome"] == "Probable landing"
    assert "outcome" not in next(iter(h.tracks.values()))["points"][-1]
    assert frames[1]["planes"][0]["landing_evidence"] == "Two aligned descents"
    summary = h.read(now=now, day="2026-12-19")["activity"]
    assert summary["cases"][0]["reason"] == "Two aligned descents"
    case = summary["cases"][0]
    assert case["inbound"]["earlier"]["alt"] == 3200
    assert case["booking_code"] == "BA0043" and case["type"] == "C172"
    assert "private" not in str(case)
    assert summary["arrivals"] == 0
    h.record([sample(420)], 210, now)
    assert "landing_evidence" not in next(iter(h.tracks.values()))
    h.record_weather(
        {
            "observed": NOW.isoformat(),
            "speed_kt": 8,
            "clouds": [{"base_ft": 4500}, {"base_ft": 1400}, {"base_ft": None}],
        },
        now,
    )
    assert h.weather[-1]["base_ft"] == 1400


def test_operator_and_registration_evidence_across_visits():
    history = FlightHistory()
    first = sample(callsign="SFR123", aircraft_type="B407", airline="FlySafair", speed_kt=360)
    second = sample(1200, callsign="ZSABC", aircraft_type="B407", speed_kt=85)
    other = sample(
        1200,
        id="other",
        callsign="SAA001",
        aircraft_type="B738",
        registration="ZS-XYZ",
        airline="Other",
    )
    history.record([first], 210, NOW)
    a = history.with_identity([first])[0]["identity_context"]
    history.record([second, other], 210, NOW + timedelta(seconds=1200))
    b, c = [p["identity_context"] for p in history.with_identity([second, other])]
    assert a["callsign_operator"] == "FlySafair" and not a["operator_conflict"]
    assert b["peak"] == 85 and b["registration_peak"] == 360 and not b["callsign_operator"]
    assert c["operator_conflict"] and c["registration_peak"] == 90
    assert "identity_context" not in second

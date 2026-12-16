<img align="right" width="96" src="custom_components/ha_airport_traffic_za/brand/icon.png" alt="">

# HA Airport Traffic ZA

Track aircraft around **22 South African airports** in Home Assistant. Watch approaching flights, see calculated arrival times and check recent departures. **Radar, live movements, ETAs and weather are free. No account or API key required.**

[![Validate](https://github.com/skstussy/ha-airport-traffic-za/actions/workflows/validate.yml/badge.svg)](https://github.com/skstussy/ha-airport-traffic-za/actions/workflows/validate.yml)
[![HACS custom integration](https://img.shields.io/badge/HACS-Custom-41BDF5?logo=homeassistant&logoColor=white)](https://hacs.xyz/)
[![License MIT](https://img.shields.io/badge/License-MIT-318676)](LICENSE)

[Install](#install) · [Radar and automations](docs/guide.md) · [Mobile preview](docs/mobile.png) · [Report an issue](https://github.com/skstussy/ha-airport-traffic-za/issues)

![Cape Town radar with two calculated arrivals and a recent landing](docs/arrivals.png)

*Illustrative Cape Town data. [Traffic view](docs/radar.png) · [Phone layout](docs/mobile.png)*

**New in 0.2.0** — Open **Arrivals** for likely approaches, calculated ETAs and recent landings. Open **Departures** for aircraft detected taking off in the last 20 minutes. Select a flight still on the map to inspect its track. Times on the card use SAST.

The live board infers movements from aircraft positions. It cannot predict future departures or confirm a gate time. At nine airports, **ACSA flights** opens the official board for scheduled flights and updates. [How detection works](docs/guide.md#flight-board)

## Install

1. In **HACS → ⋮ → Custom repositories**, add `https://github.com/skstussy/ha-airport-traffic-za` as an **Integration**. Download **HA Airport Traffic ZA** and restart Home Assistant.
2. Open **Settings → Devices & services → Add integration → HA Airport Traffic ZA**. Choose Cape Town (CPT / FACT) or another South African airport.
3. Refresh the browser and add **Airport Traffic ZA** to your dashboard. For a manual card, paste the YAML below. Change the entity ID to your airport’s **Airborne** sensor if needed.

```yaml
type: custom:airport-traffic-za
entity: sensor.cpt_airborne
```

The integration registers the card automatically. Give it a wide section for a side-by-side map and board. On phones the list moves below the radar.

**Manual install** works on Home Assistant 2026.4 or newer. Copy [ha_airport_traffic_za](custom_components/ha_airport_traffic_za) into `/config/custom_components/`, including `www` and `translations`. Restart and follow steps 2 and 3.

**Updating from 0.1.0?** Update in HACS, restart Home Assistant and reload the dashboard. Keep your existing card YAML. To run entirely free, leave both optional provider switches off. Existing metered integrations stay enabled if you previously configured them.

## Choose your feeds

| Feature | Source | Default interval |
| --- | --- | --- |
| Radar, nearest aircraft, overhead and ground counts | [adsb.lol](https://api.adsb.lol/docs) · no key | 60 seconds |
| Arrival and departure detection, calculated ETA | Local calculations on radar updates · no extra requests | 60 seconds |
| METAR, wind, gusts, temperature, pressure and flight category | [NOAA Aviation Weather Center](https://aviationweather.gov/data/api/) · no key | 10 minutes |
| Alternative radar with route and ETA fields where supplied | [Flightradar24 API](https://fr24api.flightradar24.com/) · optional token | 60 seconds |
| Optional schedules, gates and provider delays | [FlightAware AeroAPI](https://www.flightaware.com/commercial/aeroapi/) · optional key | 30 minutes |

**Paid requests start when you enable a provider in Configure.** Check your API plan first. One airport at the default intervals makes about 1,440 radar requests and, if enabled, 48 board requests per day, plus reloads. Flightradar24 replaces the free radar source. FlightAware runs independently. The live board uses the same radar data as the map.

Open [Flightradar24 Cape Town](https://www.flightradar24.com/data/airports/723/cape-town-international-airport) for its disruption index or [FlightAware FACT](https://www.flightaware.com/live/airport/FACT) for the full airport board. The card’s **Avg delay** reports the mean delay in its current FlightAware sample. [Read about coverage and calculations](docs/guide.md#flight-board).

## South African coverage

| Region | Airports |
| --- | --- |
| Western Cape | Cape Town (CPT), George (GRJ) |
| Gauteng | O.R. Tambo (JNB), Lanseria (HLA) |
| KwaZulu-Natal | King Shaka (DUR), Margate (MGH), Mkuze (MZQ), Pietermaritzburg (PZB), Richards Bay (RCB) |
| Eastern Cape | King Phalo (ELS), Chief Dawid Stuurman (PLZ), Mthatha (UTT) |
| Free State | Bram Fischer (BFN) |
| Limpopo | Hoedspruit (HDS), Phalaborwa (PHW), Polokwane (PTG) |
| Mpumalanga | Kruger Mpumalanga (MQP), Skukuza (SZK) |
| North West | Mahikeng (MBD) |
| Northern Cape | Kimberley (KIM), Sishen (SIS), Upington (UTN) |

Availability depends on local receivers, airport reports and provider coverage. Missing observations can leave individual sensors unavailable. Use this integration for personal information only. It is unsuitable for navigation or flight operations.

## Credits

Aircraft data © [adsb.lol contributors](https://www.adsb.lol/) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Public-domain map data from [Natural Earth](https://www.naturalearthdata.com/) and airport coordinates, elevations and runway headings from [OurAirports](https://ourairports.com/data/). Weather from NOAA AWC. Optional feeds are subject to their providers’ terms. This independent project has no affiliation with the providers.

[MIT licence](LICENSE) · [Development](CONTRIBUTING.md)

<p align="center">
  <img src="custom_components/ha_airport_traffic_za/brand/icon.png" width="112" alt="HA Airport Traffic ZA">
</p>

<h1 align="center">HA Airport Traffic ZA</h1>
<p align="center">A live aircraft radar and airport board for Home Assistant at 22 South African airports.</p>

<p align="center">
  <a href="https://github.com/skstussy/ha-airport-traffic-za/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/skstussy/ha-airport-traffic-za?color=168772"></a>
  <a href="https://github.com/skstussy/ha-airport-traffic-za/actions/workflows/validate.yml"><img alt="Validate" src="https://github.com/skstussy/ha-airport-traffic-za/actions/workflows/validate.yml/badge.svg"></a>
  <a href="https://hacs.xyz/"><img alt="HACS custom integration" src="https://img.shields.io/badge/HACS-Custom-41BDF5?logo=homeassistant&logoColor=white"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-5874a1"></a>
</p>

[Install](#install) · [User manual](docs/guide.md) · [Check your setup](docs/guide.md#check-your-setup) · [Airport list](#south-african-coverage) · [Support](#support)

**No account, subscription or API key needed.** Tap an aircraft to see its altitude, speed and direction. Follow approaches, check calculated arrival times and trigger a notification when a flight passes over your home.

![The Cape Town card with local terrain, selectable aircraft, traffic list and airport weather](docs/radar.png)

*Illustrative flight data from the bundled dashboard card.* [Phone layout](docs/mobile.png) · [Flight details](docs/details.png) · [Arrivals board](docs/arrivals.png)

## What’s new in 0.3.0

- Shaded terrain makes the coastline, valleys and mountain ranges easier to recognise. All 22 local maps ship with the integration.
- Tap **Airborne**, **On ground** or **Overhead** to filter the map and list together. Tap **Calc. ETA** to open the arrivals board.
- Expand the radar, hide labels or zoom in. Tap the flight strip for vertical speed, heading and position time. Tap the weather strip for the raw airport observation.

## Install

Requires **Home Assistant 2026.4 or newer** and internet access for flight and weather reports.

1. In **HACS → ⋮ → Custom repositories**, add `https://github.com/skstussy/ha-airport-traffic-za` as an **Integration**. Download **HA Airport Traffic ZA** and restart Home Assistant.
2. Open **Settings → Devices & services → Add integration → HA Airport Traffic ZA**. Choose your airport. Leave both optional provider switches off for free operation.
3. Refresh your browser. On a dashboard, add a **Manual** card and paste the example below. Replace `sensor.cpt_airborne` with the **Airborne** entity from your airport’s device.

```yaml
type: custom:airport-traffic-za
entity: sensor.cpt_airborne
```

Use a wide section for the side-by-side layout. The card stacks vertically on phones. Home Assistant loads the card with the integration.

**Already installed?** Update in HACS, restart Home Assistant and refresh any open dashboards. Your airports, settings and YAML stay in place. [Manual installation and recovery](docs/guide.md#installation-and-updates)

## What the free board shows

| View | What to look for |
| --- | --- |
| Traffic | Nearby aircraft, callsigns, registrations, aircraft types and up to 12 recent positions per track |
| Arrivals | Likely approaches, calculated ETAs and landings detected during the last 20 minutes |
| Departures | Takeoffs and initial climbs detected during the last 20 minutes |
| Weather | Airport observation time, wind, temperature, flight category and the raw METAR where available |

The board estimates movements from reported positions. It can miss flights, especially on the ground. For scheduled departures and confirmed changes, **ACSA flights** opens the official board at nine airports. See [how estimates work](docs/guide.md#flight-board).

The free setup uses [adsb.lol](https://api.adsb.lol/docs) every minute and [NOAA AWC](https://aviationweather.gov/data/api/) every ten minutes. The radar and movement board share a request. Flightradar24 and FlightAware remain [optional metered providers](docs/guide.md#optional-schedules). Previously enabled providers stay enabled after an update.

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

## Support

[Report a bug](https://github.com/skstussy/ha-airport-traffic-za/issues/new) · [Troubleshooting](docs/guide.md#troubleshooting) · [Contributing](CONTRIBUTING.md)

**Testing paid providers.** I use the free feeds. The optional Flightradar24 and FlightAware paths are tested with simulated responses. If you can help reproduce a provider-specific bug, [open an issue](https://github.com/skstussy/ha-airport-traffic-za/issues) with the provider, airport code, expected behaviour and what you saw. A redacted example usually helps. If you can offer temporary access, mention that in the issue so we can arrange it privately. Use a provider-approved, revocable test account with a spending limit and expiry. Never post keys, passwords, billing details or unredacted logs.

If the integration has been useful, you can support development here.

[Buy me a coffee on Ko-fi](https://ko-fi.com/skstussy43571) · [Donate with PayPal](https://www.paypal.com/donate/?hosted_button_id=G2PU9CH6A53HU)

## Credits

Aircraft data © [adsb.lol contributors](https://www.adsb.lol/) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Airport weather from NOAA Aviation Weather Center. Public-domain map data from [Natural Earth](https://www.naturalearthdata.com/) and airport coordinates, elevations and runway headings from [OurAirports](https://ourairports.com/data/).

Relief uses [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) accessed on 16 December 2026. Global GMTED2010 and SRTM elevation data courtesy of the U.S. Geological Survey. Global ETOPO1 data from NOAA. [Terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Independent community project developed with generative AI assistance. Optional feeds are subject to their providers’ terms. [MIT licence](LICENSE)

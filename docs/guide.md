# Radar and automations

## Set up your view

Each airport has its own device and settings. Add the integration again to monitor another airport. Duplicate entries for the same airport are blocked.

Go to **Settings → Devices & services → HA Airport Traffic ZA → Configure**. The default radar covers 40 km around the airport. Choose 5–150 km for the radar and 1–20 km for the overhead count. The smaller radius must fit inside the larger one.

**Centre radar on Home Assistant** moves both circles to your configured home location if it is within 100 km of the airport. This sends coordinates rounded to three decimal places to the selected radar service and includes the centre in the Airborne sensor attributes. Share dashboard access accordingly. Reload the entry after moving Home Assistant. If home is out of range after a move, radar falls back to the airport. Weather and schedules always refer to the airport.

### Reading the radar

- North is at the top. Rings divide the displayed radius into four equal distances in kilometres. The diamond marks the airport. Use **+** and **−** to zoom locally without fetching more data.
- Mint symbols show aircraft positions, amber marks ground reports and white highlights the selected aircraft. Select a marker or list row for the aircraft details. Unknown altitudes are excluded from airborne and overhead counts. Ground status is approximate, especially for zero-altitude Flightradar24 reports.
- Trails connect up to 12 observed positions while the card is open. They reset on reload, loss of contact or a long gap. The card shows up to 100 aircraft. The list covers the configured radius even when zoomed in.
- The time in the header is the last radar refresh in South African Standard Time (UTC+2). The weather line shows the observation time. Hover over it for the raw report.

## Sensors and alerts

Cape Town examples assume default entity names. Confirm your IDs in **Developer Tools → States** before creating automations.

| Sensor | Meaning |
| --- | --- |
| `sensor.cpt_airborne` | Count with the `aircraft` position list used by the card |
| `sensor.cpt_on_ground` | Ground reports anywhere inside the radar circle |
| `sensor.cpt_overhead` | Airborne reports inside the smaller circle at any altitude |
| `sensor.cpt_nearest_aircraft` | Closest airborne callsign with position, altitude in feet, speed in knots, registration, type and distance |
| `sensor.cpt_live_arrivals` | Likely approaches now. The `arrivals` attribute lists approaching flights and recent landings. |
| `sensor.cpt_live_departures` | Departures detected in the last 20 minutes with the `departures` list |
| `sensor.cpt_recent_landings` | Landings detected in the last 20 minutes |
| `sensor.cpt_calculated_eta` | Earliest calculated arrival as a timestamp with a `flight` attribute. Unknown when no approach qualifies. |
| Temperature, wind speed, wind gust, wind direction, pressure, flight category | METAR observations. A variable wind gives an unknown numeric direction. Gusts may be absent. |
| En route | Airborne inbound count and two flight lists. Requires FlightAware. |
| Next arrival, next departure | Earliest non-cancelled time on each board. Requires FlightAware. |
| Average delay, delayed flights | Mean delay in minutes and number at least 15 minutes late. Requires FlightAware. |

This automation creates a Home Assistant notification when the overhead count crosses from zero to a positive number. For alerts near your house, enable home centring first.

```yaml
alias: Aircraft overhead
triggers:
  - trigger: numeric_state
    entity_id: sensor.cpt_overhead
    above: 0
actions:
  - action: persistent_notification.create
    data:
      title: Aircraft overhead
      message: >-
        {{ states('sensor.cpt_overhead') }} aircraft inside the overhead radius.
        Nearest {{ states('sensor.cpt_nearest_aircraft') }},
        {{ state_attr('sensor.cpt_nearest_aircraft', 'distance_km') }} km away.
mode: single
```

## Flight board

### Free live movements

The **Arrivals** and **Departures** tabs work as soon as the first radar report arrives. The default adsb.lol request covers both your chosen map radius and the area within 40 km of the airport. Changing the map centre to home leaves the airport as the reference for the board. A flight outside your map can still appear on the board. Refresh every 30–60 seconds for best coverage. Longer intervals may skip an entire movement.

| Label | How to read it |
| --- | --- |
| Approaching · Calc. ETA | A descending aircraft is heading toward the airport. The estimate combines speed toward the airport, distance and descent rate, with an allowance for slowing down. |
| Landed · Observed | The receiver saw an approaching aircraft report ground status near the field. A lost signal alone never counts as a landing. |
| Departed · Observed | The receiver saw an aircraft climb after a ground report, or a nearby initial climb away from the field along a runway direction. The time is the first qualifying observation. |

The detector uses local elevation and true runway headings from [OurAirports](https://ourairports.com/data/). Where heading data is missing it uses the flight path relative to the field. Track changes, nearby airports, missing ground coverage and gaps in reports can all cause errors. The ETA estimates arrival near the airport. It cannot include holding instructions or taxi time. Only aircraft that still appear on the map can be selected from the board.

History is held in memory for 20 minutes and clears when the entry reloads or Home Assistant restarts. The lists show up to 25 approaches, 15 recent landings and 25 recent departures. Each row includes a UTC `time` and a `time_source` of `calculated` or `observed`. Home Assistant displays timestamp sensors in the viewer’s time zone. The card uses South African time.

### Official airport information

**ACSA flights** opens the selected airport’s live search at CPT, JNB, DUR, BFN, PLZ, UTN, ELS, GRJ and KIM. For example, the [Cape Town flight board](https://www.airports.co.za/airports/cape-town-international-airport/the-airport/flight-information) provides scheduled and updated flight details. ACSA’s [website terms](https://www.airports.co.za/globals/terms-and-conditions) restrict reuse in other works. The integration links directly to the site and does not copy or poll its board.

### Optional schedules

The following options can incur charges. To use the free live board, keep both provider switches off. If you use Flightradar24 as the radar source, movement detection only sees the configured map area to avoid increasing metered usage.

Enable **FlightAware** under Configure and enter an AeroAPI key with access to airport flights. A board update fetches one page of `/airports/{ICAO}/flights`. The integration keeps up to 15 upcoming arrivals and 15 upcoming departures from that page. Open either tab and select **FlightAware** for upcoming flights. Choose **Live radar** to return to the movement estimates. Times use estimates when available and schedules otherwise. Gate times take priority over runway times within each group. The board can lag between polls. It is a sample, particularly at busy airports.

En route means the provider reported takeoff but has yet to report landing. Ground counts come from the radar feed independently. For delay calculations, each non-cancelled flight must have both a scheduled and an estimated time for the same event. Early flights contribute zero minutes. No comparable times gives an unknown average. **Delay index** opens Flightradar24’s own airport page.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Card missing | Refresh your browser after restart. Confirm that the integration loaded and that the card points to the Airborne entity. The bundled module is served at `/ha_airport_traffic_za/airport-traffic-za.js`. |
| Radar shows zero | Increase the radius and check the observation time. Short overflights can fall between polls. Receiver coverage and ground visibility vary. |
| Weather unavailable | The station must return a METAR less than three hours old. Other feeds keep updating. |
| Paid feed unavailable | Check Home Assistant logs, API entitlements and credits. Access denials retry after at least an hour. Rate limits retry after at least 15 minutes. Correcting a key in Configure reloads the entry immediately. |
| Replace or remove an API key | With a provider enabled, a blank password field retains its key. Switch it off and save to remove the stored key. Protect your Home Assistant backups. |

When reporting a problem, include the airport code, Home Assistant version and integration diagnostics. Exclude API keys, home coordinates and raw state dumps.

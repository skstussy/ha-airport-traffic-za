<img align="right" src="../custom_components/ha_airport_traffic_za/brand/icon.png" width="84" alt="">

# HA Airport Traffic ZA user manual

**Version 0.5.0** · [Project](../README.md) · [Releases](https://github.com/skstussy/ha-airport-traffic-za/releases)

Start with the airport radar. You can enable home-centred tracking later without changing the airport used for weather or arrival estimates.

[Install](#installation-and-updates) · [Card settings](#card-settings) · [Verify](#check-your-setup) · [Controls](#using-the-card) · [Flight alerts](#flight-alerts) · [Sensors](#sensors-and-alerts) · [Flight board](#flight-board) · [Help](#troubleshooting)

## Installation and updates

### Install through HACS

1. Use Home Assistant 2026.4 or newer. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Paste `https://github.com/skstussy/ha-airport-traffic-za`, choose **Integration**, then download **HA Airport Traffic ZA**. The dashboard card is part of this download.
3. Restart Home Assistant. Open **Settings → Devices & services → Add integration** and search for **HA Airport Traffic ZA**.
4. Pick your airport. Cape Town International (CPT / FACT) is the default. Leave the two optional provider switches off. No keys are needed.
5. Refresh the dashboard. Choose **Edit dashboard → Add card**, search for **Airport Traffic ZA** and select it.
6. Pick an airport by name and code. Adjust the [card settings](#card-settings), check the preview and choose **Save → Done**.

The card finds the airport’s sensors automatically. Keep **Airborne**, **Live arrivals**, **Live departures** and **Temperature** enabled. To add a second airport, repeat steps 3–6.

### Install manually

Download the versioned `ha-airport-traffic-za-*.zip` asset from [Releases](https://github.com/skstussy/ha-airport-traffic-za/releases/latest). Extract it into the Home Assistant configuration directory. The final path should be `/config/custom_components/ha_airport_traffic_za/manifest.json`. Keep the `brand`, `translations` and `www` folders, including all terrain files. Restart and continue from step 3 above.

### Upgrade or roll back

Back up Home Assistant before updating. Use the same installation method for upgrades. Restart Home Assistant, then refresh the browser or reopen the companion app. You can open existing cards in the visual editor. A restart clears recent track history. To roll back, reinstall the previous release through HACS or restore the previous integration folder from your backup and restart. Remove duplicate manual dashboard resources if you previously registered the bundled card yourself.

## Card settings

Open **Edit dashboard** and tap the pencil on an Airport Traffic ZA card. Changes appear in the preview. Choose **Save** to keep them or **Cancel** to leave the card as it was. No YAML or entity IDs are required.

<p align="center">
  <img src="editor.png" width="400" alt="Airport Traffic ZA settings showing the airport selector, display controls and radar switches">
</p>

| Setting | What it changes |
| --- | --- |
| Airport | Choose from airports already added to Home Assistant. Each card displays one airport. |
| Card title | Enter a name such as “Kitchen radar”. Leave it blank to show the airport name. |
| Opening tab | Start on **Traffic**, **Arrivals** or **Departures**. |
| Starting zoom | Choose 1×, 2×, 4× or 8×. The monitored area stays the same. |
| Layout | **Automatic** puts the list beside the radar when space allows. **Radar above flight list** always stacks them. |
| Radar | Toggle aircraft labels, flight trails, shaded terrain and range rings independently. The selected aircraft keeps its label. |
| Card sections | Show or hide traffic counts, airport weather and airport links. Turn on **Open flight details** to start with the flight strip expanded. |
| Reset display settings | Restore the default view and clear the custom title. The airport, dashboard layout and visibility rules are preserved. |

Settings apply to one card. For example, you can have one Cape Town card open on **Arrivals** and a second on **Departures**. Tapping tabs or zoom controls while viewing a dashboard changes the current view only. To change coverage, update frequency or home centring for all cards using an airport, open [the integration settings](#track-aircraft-near-home).

## Check your setup

| Check | Expected result |
| --- | --- |
| Open Configure | Both metered provider switches are off for a free installation. |
| Look at the header | The airport name and codes match your choice. The time beside **RADAR** advances after a successful refresh, normally every minute. |
| Tap **On ground** | The map and list show only ground reports. Tap the same counter or the filter name on the map to clear it. An empty filtered list is normal. |
| Tap a plane or traffic row | The aircraft highlights in mint and the strip beneath the map shows its callsign. Tap the strip to expand its details. |
| Open **Arrivals** | See likely approaches with calculated ETAs, recent detected landings or a clear empty state. A dash in **Calc. ETA** means no qualifying approach. |
| Open **Departures** | The list starts building from observations after setup. It can take several minutes to see activity. |
| Tap the weather strip | A raw observation appears when the airport publishes a current report. |

## Using the card

![Radar controls and flight selection](radar.png)

*Illustrative Cape Town traffic. The controls work with the free sources.*

| Control | Action |
| --- | --- |
| **Airborne**, **On ground**, **Overhead** | Filter the map and the traffic list. Counts refer to the configured circles, independent of zoom. |
| **Calc. ETA** | Open the live arrivals list. The displayed time belongs to the earliest qualifying approach. The selected flight can have a different ETA. |
| **−**, **1×**, **+** | Adjust the local zoom from 1× to 8×. Tap the multiplier to reset. |
| Tag symbol | Hide or show callsigns. The selected aircraft keeps priority when labels overlap. |
| Corner brackets | Put the radar above the flight list. Tap again to restore the default layout. |
| Flight strip | Show registration, track in degrees, vertical speed, distance, movement and position time. A dash means a field was missing. |
| Weather strip | Show or hide the original METAR airport weather report. |
| **Traffic**, **Arrivals**, **Departures** | Switch lists. Select an active movement to locate its aircraft. The Traffic tab clears map filters. |

On narrow cards the list sits below the radar. For a tablet or desktop, allow more than 755 pixels of card width to see both panels side by side. Use **Tab** to move between interactive controls and **Enter** or **Space** to activate a focused aircraft.

<p align="center">
  <img src="mobile.png" width="300" alt="Phone radar and traffic list">
  <img src="details.png" width="300" alt="Expanded aircraft details and METAR on a phone">
</p>

### Reading the radar

- **White** indicates an aircraft position, **amber** indicates a ground report and **mint** highlights the selection. The small central diamond marks the airport when it is in view. A marker can have an unknown altitude and be excluded from airborne and overhead counts.
- North is up. The range badge gives the outer ring’s radius. The three inner rings divide that radius into quarters. Zoom changes the map while the traffic list keeps its configured range.
- The shaded relief covers a 128 km square around each airport. A wide or offset view may switch to the vector map. All layers are bundled locally. Only radar and weather readings require network access in free mode.
- Trails join up to 12 reported positions while the dashboard is open. They clear on reload, lost contact or a long gap. The card shows up to 100 aircraft. Use the list to find a plane in a crowded group.
- Header time is the last radar refresh. Position time belongs to a specific aircraft. Weather time is the airport observation time. Card times use South African Standard Time (UTC+2). Altitude is in feet, speed in knots and distance in kilometres.

### Track aircraft near home

Each airport has its own device and settings. Add the integration again to monitor another airport. Duplicate entries for the same airport are blocked.

Go to **Settings → Devices & services → HA Airport Traffic ZA → Configure**. The default radar covers 40 km around the airport. Choose 5–150 km for the radar and 1–20 km for the overhead count. The smaller radius must fit inside the larger one.

**Centre radar on Home Assistant** moves both circles to your configured home location if it is within 100 km of the airport. This sends coordinates rounded to three decimal places to the selected radar service and includes the centre in the Airborne sensor attributes. Share dashboard access accordingly. Reload the entry after moving Home Assistant. If home is out of range after a move, radar falls back to the airport. Weather and schedules always refer to the airport.

## Flight alerts

Use the Home Assistant automation editor to watch a flight number, airline or aircraft registration. You can use these triggers without a dashboard card. They use your existing airport radar and work with both paid switches off.

### Create a flight alert

1. Open **Settings → Automations & scenes → Create automation** and start an empty automation.
2. Choose **Add trigger → Device**. Select the airport device you configured, for example **CPT** or the name you gave it. Select the device itself to see its flight triggers.
3. Choose one of the three triggers below and fill in its matching field.
4. Open **When to trigger** and choose a movement. The default is **Appears on radar**.
5. Under **Then do**, add a notification or another action. For a phone alert, choose your mobile app’s notification action and type a message such as “SA327 is approaching Cape Town.”
6. Name the automation and save. To check a real match, open the automation’s traces after the flight. Running the actions manually only tests the action.

| Trigger | Enter or select | Example movement |
| --- | --- | --- |
| **Track a flight number** | `SA327` or the broadcast callsign `SAA327` | **Approaches the airport** |
| **Track an airline** | **FlySafair (FA / SFR)** or a custom three-letter ICAO airline code | **Departure detected** |
| **Track an aircraft registration** | `ZS-ABC` or `ZSABC` | **Enters the overhead radius** |

The examples illustrate matching. Actual flights and times vary. For simultaneous matches, consider **Parallel** automation mode if your actions take time.

### When to trigger

| Choice | What the radar must observe |
| --- | --- |
| Appears on radar | A matching track appears inside the configured radar circle. Ground reports count too. |
| Enters the overhead radius | A matching airborne track appears inside the smaller circle. [Enable home centring](#track-aircraft-near-home) to use your home as the centre. |
| Approaches the airport | A matching aircraft qualifies for the live arrivals board and gets a calculated ETA. A revised ETA alone does not trigger again. |
| Landing detected | A recent qualifying approach is followed by a nearby ground report. A lost signal alone cannot confirm a landing. |
| Departure detected | The radar detects a takeoff or qualifying initial climb. The 20-minute history does not repeat the alert on each poll. |

Each airport keeps its own history. The first successful radar report after setup, reload or restart establishes a baseline without triggering alerts. A single missed observation or a failed request does not rearm a match. Two consecutive successful reports without the match allow it to trigger again. Separate aircraft can trigger independently. Fast movements between polls, limited receiver coverage and missing identifiers can prevent alerts.

### Matching flights and airlines

- **Flight number** matches the complete identifier. For listed airlines, numeric callsigns and booking numbers match across airline codes and leading zeros. For example, `4Z123` matches `LNK0123`. The shorter `4Z12` does not.
- **Airline** matches the reported operator prefix. The dropdown includes 21 carriers, including Airlink, CemAir, FlySafair, LIFT and South African Airways. For another operator, enter its three-letter ICAO code.
- **Registration** matches the reported tail number. Use this to follow one airframe across different flight numbers. A missing registration cannot match.
- Case, spaces and hyphens are ignored. The free feed generally supplies a radio callsign. A codeshare number or a different operational callsign may have no direct match. In that case use the exact callsign displayed on the radar. No schedule subscription is needed.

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

### Create an overhead alert

For an alert near your house, [enable home centring](#track-aircraft-near-home) first.

1. Open **Settings → Automations & scenes → Create automation** and start an empty automation.
2. Add a **Numeric state** trigger. Choose your airport’s **Overhead** sensor and set **Above** to **0**.
3. Add the **Persistent notification** action to create a notification. Use “Aircraft overhead” as the title and “An aircraft entered the overhead radius” as the message.
4. Save the automation. It triggers when the count crosses from zero to a positive number. It can trigger again after the count returns to zero.

## Flight board

![Live approaches with calculated ETAs and recent observed landings](arrivals.png)

*Sample board. The live and optional schedule sources are displayed separately.*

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

These optional features can incur charges. To use the free live board, keep both provider switches off. If you use Flightradar24 as the radar source, movement detection only sees the configured map area to avoid increasing metered usage.

Enable **FlightAware** under Configure and enter an AeroAPI key with access to airport flights. A board update fetches one page of `/airports/{ICAO}/flights`. The integration keeps up to 15 upcoming arrivals and 15 upcoming departures from that page. Open either tab and select **FlightAware** for upcoming flights. Choose **Live radar** to return to the movement estimates. Times use estimates when available and schedules otherwise. Gate times take priority over runway times within each group. The board can lag between polls. It is a sample, particularly at busy airports.

En route means the provider reported takeoff but has yet to report landing. Ground counts come from the radar feed independently. For delay calculations, each non-cancelled flight must have both a scheduled and an estimated time for the same event. Early flights contribute zero minutes. No comparable times gives an unknown average. **Delay index** opens Flightradar24’s own airport page.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| **Offline** next to an airport | The airport is configured and selectable. Save the card as usual. The radar retries automatically. Weather can still update independently. |
| Flight triggers missing | Check that **HA Airport Traffic ZA** is at least 0.5.0, restart Home Assistant, then select the airport device under **Add trigger → Device**. |\n| Airport missing from settings | Wait for Home Assistant to finish loading. Check **Devices & services** for the airport and confirm that its **Airborne** sensor is enabled. If you renamed the sensor, choose the airport again and save. |
| Editor missing after an update | Restart Home Assistant and reload the dashboard with a hard refresh, or fully reopen the companion app. Check that Marketplace or HACS shows version 0.4.1 or newer. |
| Card missing | Refresh your browser after restart. Confirm that the integration loaded and search for **Airport Traffic ZA** in **Add card**. The bundled module is served at `/ha_airport_traffic_za/airport-traffic-za.js`. |
| Map or icon looks outdated | Restart Home Assistant after the upgrade. Hard-refresh the browser or reopen the companion app. Check that the latest `www` files installed together. |
| No aircraft after filtering | Tap **Traffic** to clear the filter, then tap the zoom multiplier to reset the view. |
| No arrivals or departures | Confirm that the movement sensors are enabled. Allow time for a qualifying track. The ground receiver may miss a landing. |
| Radar shows zero | Increase the radius and check the observation time. Short overflights can fall between polls. Receiver coverage and ground visibility vary. |
| Weather unavailable | The station must return a METAR less than three hours old. Other feeds keep updating. |
| Paid feed unavailable | Check Home Assistant logs, API entitlements and credits. Access denials retry after at least an hour. Rate limits retry after at least 15 minutes. Correcting a key in Configure reloads the entry immediately. |
| Replace or remove an API key | With a provider enabled, a blank password field retains its key. Switch it off and save to remove the stored key. Protect your Home Assistant backups. |

When reporting a problem, include the airport code, Home Assistant version and integration diagnostics. Exclude API keys, home coordinates and raw state dumps.

## Feedback and support

**Testing paid providers.** I use the free feeds. The optional Flightradar24 and FlightAware paths are tested with simulated responses. If you can help reproduce a provider-specific bug, [open an issue](https://github.com/skstussy/ha-airport-traffic-za/issues) with the provider, airport code, expected behaviour and what you saw. A redacted example usually helps. If you can offer temporary access, mention that in the issue so we can arrange it privately. Use a provider-approved, revocable test account with a spending limit and expiry. Never post keys, passwords, billing details or unredacted logs.

[Buy me a coffee on Ko-fi](https://ko-fi.com/skstussy43571) · [Donate with PayPal](https://www.paypal.com/donate/?hosted_button_id=G2PU9CH6A53HU)

[Back to the project](../README.md) · [Data sources and credits](../README.md#credits)

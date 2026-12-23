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

<p align="center">
  <strong>☕ Tip Me</strong> · <a href="https://ko-fi.com/skstussy43571">Ko-fi</a> · <a href="https://www.paypal.com/donate/?hosted_button_id=G2PU9CH6A53HU">PayPal</a>
</p>

[Install](#install) · [User manual](docs/guide.md) · [Check your setup](docs/guide.md#check-your-setup) · [Airport list](#south-african-coverage) · [Support](#support)

**No account, subscription or API key needed.** Tap an aircraft to see its altitude, speed and direction. Follow approaches, check calculated arrival times and trigger a notification when a flight passes over your home.

![The Cape Town card with local terrain, selectable aircraft, traffic list and airport weather](docs/radar.png)

*Illustrative flight data from the bundled dashboard card.* [Phone layout](docs/mobile.png) · [Flight details](docs/details.png) · [Arrivals board](docs/arrivals.png)

## What’s new in 0.50.0

[Download SKYSHIELD ZA for offline play](https://github.com/skstussy/ha-airport-traffic-za/releases/download/0.50.0/SKYSHIELD-ZA-Preview-13.html) and open the saved file in Chrome. Preview 13 includes 45 campaign missions, 22 combat aircraft, touch controls and cinematic replay. For multiplayer across devices, open the flight arcade on the same Home Assistant instance.

- **SKYSHIELD ZA · Flight arcade** includes 3D cockpit and chase views, Arcade and Simulation handling, and selectable weather. It starts on the selected airport's runway. Fly any of the 193 guide entries with simplified handling by aircraft family, or defend the field from fictional alien aircraft and ground units. The game loads on demand and uses bundled scenery, generated sounds and WebGL 2.
- **Cinema** adds layered scenery, moving clouds, closer aircraft tracking and more detail on the runway, helipad and undercarriage.
- **Aircraft guide** adds local aircraft previews across the card and side-by-side comparison. Scale is approximate and shown only when both lengths are known.
- **Follow** adds helicopter descent and hover cues, clearer altitude references and an optional, explicitly unconfirmed final for eligible archived approaches.
- **Airport TV** adds Flight theatre with a radar inset and more aircraft filters for live and recorded scenes.
- **My Collection** shows catalogue progress and missing aircraft. You can import corroborated sightings from retained history without starting automatic collection.

[Read the controls and limitations](docs/guide.md#flight-arcade).

## What’s new in 0.49.0

- **Type-matched Cinema** brings transparent side views into Airport TV, runway replays, helicopter demos and Follow journeys. Choose Automatic, Photorealistic or Classic in Appearance.
- **Aircraft catalogue** has dedicated offline illustrations for all 193 codes. [Selected profiles](docs/aircraft-reference.md) include dimensions, seating and cruise information.
- **Runway cameras** zoom into lift-off and touchdown. Gear, rotor, light and propeller effects follow the scene clock.
- **Airport TV** adds aircraft thumbnails, Clean view, larger controls and clearer time labels.
- **My Collection** connects spotted types to registrations, visit counts and playable highlights. The saved-filter menu has more room on narrow displays.

Artwork ships with the integration. Native Home Assistant themes and Midnight remain available. No new API key, paid data or radar requests are needed. [Controls and limitations](docs/guide.md#new-controls-in-0490)

## What’s new in 0.47.0

- **Highlights library** opens individual runway movements, approaches, helicopter scenes, climbs, descents and turns. Filter a retained day by aircraft and SAST time.
- **Helicopter graphics** distinguish Robinson, Bell 206 and wheeled twin-engine aircraft. Compare the three animated demos in Flight history.
- **Airport TV** varies aircraft and scenes during quiet periods, pauses between repeats and resumes eligible live coverage in Automatic mode.
- **Replay map** follows the illustrated flight alongside recorded TV highlights. Switch to live radar without restarting the film.
- **Follow** offers Balanced, Film and Radar sizes for inline journeys, alongside the interactive flight profile.

Uses the existing local archive and free feed. Native Home Assistant appearance and Midnight remain available. [See the controls and limitations](docs/guide.md#new-controls-in-0470).

## What’s new in 0.46.0

- **Helicopter highlights** in Flight history count visits with a landing, takeoff, hover or airborne scene. Choose a category and open a visit to start at that event.
- **Airport TV** gives the radar, flight board and film separate space, including on phones in portrait and landscape.
- **Helicopter graphics** feature a new radar silhouette, side icons, a glazed cabin, skids and animated main and tail rotors. Illustrated scenery changes with the reported location using bundled maps and regional cues.
- **Follow** shows an in-app landing replay alert. **Watch landing** stays available after later ground reports while the supporting observations remain in the session.
- **Replay evidence** in Journey Director shows the source observations, confidence and what was illustrated or why a scene was skipped.

Catching up clears the new-report message. Chapter highlights stay aligned at report boundaries. Gap guidance now covers airborne helicopter scenes. Ground reports use a Ground label, history keeps filters accessible and compact playback has more room.

Native Home Assistant themes and Midnight remain available. No additional radar requests, paid services or configuration changes are required. [Read the v0.46.0 guide](docs/guide.md#new-controls-in-0460).

## What’s new in 0.45.0

- **Remote helicopter movements** can use three consecutive reports to illustrate a wider transition. The estimated scene requires ground contact reported by the feed and a compatible change in altitude and speed.
- **Journey Director** now shows airborne helicopter turns, climbs and descents with animated rotors, moving scenery and synchronised instruments.
- **Flight history → Helicopters** shows playable scenes, separates identification conflicts and adds fullscreen demo playback with pause, seek and loop.
- **Airport TV → Helicopters only** follows live helicopters and plays recorded helicopter scenes during quiet periods.
- **Follow** adds new reports to manual journeys without moving a paused cursor. Choose **Watch landing** when the latest transition qualifies.

Gap controls, duration rounding, historical contact messages, rotor clearance, demo scrolling and conflicting identification labels have been improved.

Native Home Assistant themes and Midnight remain available. No additional provider polling, paid service or configuration change is required. [Read the v0.45.0 guide](docs/guide.md#new-controls-in-0450).

## What’s new in 0.44.0

- **Helicopter operations** use consecutive radar reports to recognise ground transitions away from runways. Low climbs, descents and possible hovers have their own labels.
- **Helicopter simulation** animates both rotors, vertical lift, hover, forward flight and settling onto the skids. The tracking camera, shadows and cockpit use the same playback clock.
- **Flight history** adds a Helicopters filter and two local demos. Airport TV can prioritise helicopters, and airport replay includes a helicopter playlist.
- **Identification** checks the callsign, airline, reported type and speeds across retained visits. Conflicting identities use a neutral symbol. Browser corrections remain local.
- **Journey Director and Follow** add automatic views by phase, new live report counts, a smoother return to live tracking and a shortcut across timed coverage gaps.

The cockpit and amber marker use the correct aircraft symbol. TV camera cuts show one scene at a time and Live only clears the recorded queue preview. Initial climb has a distinct chapter. Reported endpoints restore measured readings, and instrument tick labels have more space.

Native Home Assistant appearance and Midnight remain available. No additional radar requests or paid services are required. Illustrations are estimates. Signal loss alone never confirms a landing.

Try **Flight history → Demo takeoff** or **Demo landing**. [See the helicopter controls](docs/guide.md#new-controls-in-0440).

## What’s new in 0.43.0

- **Runway simulation** starts low arrivals closer to flare or rollout when the last report supports it. Aircraft type, speed and remaining runway shape the illustrated movement.
- **Journey Director** adds Split and Cinema views in the fullscreen cockpit. The camera switches angles during runway scenes and the radar draws a growing amber trail.
- **Journey timeline** shows elapsed time, flight phases, report boundaries and gaps. Select a phase, drag the slider or use the recorded profile to seek.
- **Follow** can replay a Journey while monitoring for new reports. Manual playback offers a return to live tracking when contact resumes. Optional automatic playback returns on its own.
- **Airport TV** adds Arrivals only and Departures only, a preview of upcoming highlights, extra time for longer sequences and a quick layout switch.

Runway captions recover missing callsigns. Simulated instruments hide the reported-data label. Overlapping aircraft symbols separate, the simulation label moves off the runway, TV combines repeated details and countdowns, and singular counts use the correct wording.

Both native Home Assistant styling and Midnight are supported. The features use local history and existing radar updates without additional provider requests or paid services. Estimated movement and times are illustrative. A lost signal alone never confirms touchdown.

[Using the new controls](docs/guide.md#new-controls-in-0430) · [Journey Director preview](docs/journey43.png)

## What’s new in 0.42.0

- **Complete journey replay** links the recorded flight path, altitude and speed chart, and runway animation. Open **Flight history**, select a flight with two or more reports and choose **Play journey**.
- **Flight simulation** eases turns and camera corrections, keeps long replay legs in view and shows vertical speed alongside estimated altitude and speed.
- **Airport TV** switches camera angles during a movement. The director shows report age, counts down to estimated arrivals, retires stale finals and separates probable and possible landings in the 24-hour summary.
- **Aircraft identification** carries evidence of conflicting types, registrations and implausible speeds into history, Follow, replays, TV and spotting while the visit is retained.
- **Runway performance** groups landing evidence by runway end, including ground coverage, median approach speed and descent rate, and timing differences to later radar reports.

Curved trails no longer fill in black. The simulated vertical-speed indicator follows the estimated descent. Auto cinema has a dedicated band below the radar, Minimal gives landing labels more room, TV stops holding stale approaches and the director’s Apply button stays accessible on short screens.

Native Home Assistant appearance and Midnight remain available. The new features use existing local history and radar updates without additional polling, subscriptions or API keys.

[Using the new controls](docs/guide.md#new-controls-in-0420) · [Journey replay preview](docs/journey42.png)

## What’s new in 0.41.0

- **Flight simulation** slows aircraft progressively on final, eases bank through turns and draws curved trails along the same path as the aircraft. Fresh reports correct the estimate.
- **Airport TV** adds a Cinema layout with inset radar on larger screens, a live instrument banner, a rotating flight board, selectable cameras and 8–30 second highlights.
- **Runway cameras** show more distinct jets and turboprops, terminal and taxiway details, and windsocks and clouds when a suitable airport observation is available.
- **Follow** gains a single-screen Minimal deck, an animated flight path reference, a four-stage landing strip and optional Auto cinema.
- **Runway replays** adds flight, airline, type, registration and runway search. Play longer recorded approaches and departure turns, review later radar evidence and find more complete clips in daily highlights.

The update also fixes Full path clipping, removes secondary panels from Minimal, aligns approach markings with the runway, synchronises trails, reduces autoplay work and clarifies when a landing is still unconfirmed.

[Open the 0.41.0 guide](docs/guide.md#new-controls-in-0410).

## What’s new in 0.40.0

- **Flight simulation** follows curved paths through consecutive radar fixes, with progressive banking, aircraft-specific acceleration and braking, and a taxi extension when a second ground fix supports it.
- **Airport TV** has Automatic, Live only and Highlights only programmes, a full-width ticker, rotating runway views and playback controls.
- **Runway scenery** adds stylised airport skylines, including Table Mountain at Cape Town, more detailed airframes, moving gear and wet-runway spray.
- **Follow** adds a Minimal deck, a larger moving horizon, separate reported and simulated values, and a moving height and distance marker on supported finals.
- **Runway replays** lets you filter by movement type, review landing evidence and play supported approaches through rollout. A lost signal alone never confirms a landing.

[Open the 0.40.0 guide](docs/guide.md#new-controls-in-0400).

## What’s new in 0.39.0

- Follow smoother turns, acceleration and braking between reliable reports. A recorded ground fix can support an illustrated runway exit.
- Airport TV can fill quiet periods with highlights from the last 24 hours across SAST midnight. Choose a layout in Director settings, watch the flight ticker and see local traffic totals between clips.
- Select **Cinema only** and cycle through **Side**, **Runway end** and **Approach**. The new views share the clip clock, including pause, reverse seeking and slow motion.
- Open **Fullscreen cockpit** for estimated speed and altitude tapes, a larger horizon, turn estimates, clickable final approach reports and a collapsible instrument section.
- Open **Activity → Review operations** to see the evidence for a landing or replay a movement. Hourly counts separate recorded arrivals and departures from estimates.

[Open the 0.39.0 guide](docs/guide.md#new-controls-in-0390).

## What’s new in 0.38.0

- **Flight motion** shows a moving hollow estimate between radar reports. Watch a supported approach progress through flare, touchdown and braking. A recorded ground position can show a turn off the runway.
- **Airport TV** pairs live radar with a larger runway view, a flight banner and an optional SAST clock and weather display. Recorded highlights can fill quiet periods.
- **Cinematic replay** adds an automatic Director angle, larger aircraft with airline-inspired colours, moving scenery, engine effects, tyre smoke and improved night lighting.
- **Follow** keeps the playback controls visible as you scroll through the fullscreen cockpit. Compare reported readings with estimated height, speed and progress towards the threshold.
- **Airport operations** explains why a lost approach qualifies as a possible or probable landing. A missed report alone cannot confirm touchdown.

Native Home Assistant themes and Midnight remain available. Everything runs on existing feeds and local history. No subscription, API key or extra radar polling is required.

[Open the 0.38.0 guide](docs/guide.md#new-controls-in-0380).

## What’s new in 0.37.0

- **Landing continuation** can now begin at the estimated threshold crossing between radar updates. Watch a simulated flare, touchdown and deceleration while the observed aircraft stays at its last reported position.
- **Airport TV** shows available route and aircraft details, up to three movement countdowns, recent reports, weather and wind. It switches between runway and overview shots and can play recorded highlights in quiet periods.
- **Cinematic replay** adds a **Perspective** option, more distinctive aircraft profiles, sequenced approach lights, runway illumination at night and reverse thrust effects. Optional sound uses locally generated aircraft family profiles.
- **Follow → Fullscreen cockpit** enlarges the instruments and adds live estimates, approach trends and touchdown progress. Reported readings remain separate.
- **Today’s highlights** starts a selection of recorded movements from the dashboard. Open **Activity** for landing evidence, aircraft and airline rankings, and runway activity by hour. **Daily spotting** explains exclusions and picks a spotlight aircraft.

Native Home Assistant themes and Midnight remain available. No new credentials, paid service or additional polling are required. Early scans remain optional and subject to the existing quota.

These visual estimates are for hobby viewing. They never confirm a landing, change recorded positions or trigger airport events.

[See the 0.37.0 guide](docs/guide.md#new-controls-in-0370).

## What’s new in 0.36.0

- **Airport TV.** Start Automatic airport director and choose **TV** for a fullscreen radar with flight details and up to three upcoming aircraft. Tap an aircraft to inspect it for 30 seconds, or choose **Resume**.
- **Landing continuation.** A hollow marker estimates progress to the threshold on supported close and extended finals. Follow shows the countdown and confidence. After signal loss, the illustrated rollout varies with aircraft family and speed.
- **Cinematic replay.** Try **Track side view** for a moving runway, more distinct aircraft profiles, animated fans and landing gear, and weather effects from recorded airport reports. **Sound** adds locally synthesised engines and touchdown sounds. It starts off.
- **Follow instruments.** Read ground speed, true track and reported altitude on scales. Compare an aligned approach with a geometric 3° reference and see how old the report is.
- **Daily spotting.** Open **Airport replay → Runway clips → Daily spotting** for the busiest hour, airline and type counts, and curated collections. Separate filters distinguish international routes from foreign operators.

Early scans are optional and off by default. Eligible administrators can enable them in Director settings. The existing free quota and regular radar interval still apply. Native Home Assistant themes and Midnight remain available. No new key, subscription or external service is required.

Illustrations are for hobby viewing. They never confirm a landing, change a recorded position or trigger an airport event.

[See the 0.36.0 guide](docs/guide.md#new-controls-in-0360).

## What’s new in 0.35.0

- **Longer final approaches.** Follow can illustrate a well-supported descent from up to 16 km away. A hollow marker shows estimated progress towards the threshold while the reported aircraft stays visible.
- **Automatic airport director.** Choose a priority and time per flight, see upcoming aircraft and opt into recorded highlights during quiet periods. Eligible live traffic takes over automatically.
- **Cinematic replay.** Large side view gets a dedicated area. Slow motion focuses on rotation and touchdown. Watch the gear, flaps, spoilers and wheels, with runway lights at night and haze when recorded visibility supports it.
- **Identification and spotting.** Type and speed conflicts remain visible as an aircraft slows. Save a local type correction by registration. Explore a more varied highlight reel, better international flight matching and daily spotting records.
- **Follow instruments.** See estimated flight path, vertical speed, height above airport elevation, relative wind, centreline offset and a 3° reference when data permits.

The director explains quiet periods, near-zero heading differences read **Aligned**, and an idle airport dashboard can retry an upgrade refresh when its tab becomes visible.

Native Home Assistant themes and Midnight remain available. No new paid services, API keys or radar requests are required. Illustrations are estimates for hobby viewing. They never confirm a landing or add observations to Home Assistant.

[See the 0.35.0 guide](docs/guide.md#new-controls-in-0350).

## What’s new in 0.34.0

- Use **▶ Automatic airport director** on the radar to follow arrivals and departures hands-free. A final approach takes priority. In quiet periods the view returns to the airport.
- Move the fullscreen Follow or replay panel and switch between remembered camera angles. The camera keeps both ends of the runway in view.
- Watch smoother rotation, flare and rollout with animated lights, gear and shadows. Choose **Large side view** during a clip.
- Open **Runway clips → Spotting playlists & bookmarks** for today’s highlights, wide-bodies, international flights, first sightings, rare types, favourites and your preferred airline. Bookmark individual moments and revisit them in the same recording.
- Follow adds graphical altitude, ground speed and vertical speed instruments, with estimated runway alignment, approach progress and wind components when available.

The update also reduces grid and label clutter, explains unavailable landing previews and handles Chrome leaving native fullscreen while the clips dialog is open.

Automatic landing previews are illustrations of a possible outcome. They never confirm a landing or add observations. Native Home Assistant themes and Midnight remain available. No new radar requests, paid services or API keys are required.

[See the 0.34.0 guide](docs/guide.md#new-controls-in-0340).

## What’s new in 0.33.0

Open **Runways → Replay airport → Runway clips** and choose **Highlights** to watch up to ten well-supported movements from the recording.

- Switch between **Track**, **Fixed** and **Overview**. Overview includes a miniature radar. The runway shows threshold and touchdown markings, and the aircraft casts a changing shadow.
- Pause a runway illustration, drag the movement slider through rotation or flare, then resume at the same point. The speed button cycles through 1×, 2×, 0.25× and 0.5×.
- Filter by confidence or choose **On-map only**. Save a favourite filter in this browser and see which flight comes next.
- Follow frames aligned final approaches automatically with Auto zoom. If coverage ends, you can preview an estimated landing and replay the recorded flight.
- Conflicting aircraft details now trigger a warning and a generic symbol across the radar and replay.

[See the 0.33.0 guide](docs/guide.md#new-controls-in-0330). All new features use existing local data. Native Home Assistant themes and Midnight remain available.

## What’s new in 0.32.0

Open **Runways → Replay airport → Runway clips** to watch takeoffs, landings or a filtered sequence. Search by runway, flight, aircraft or airline. Choose **Watch matches** to skip quiet periods and **Loop** for continuous playback.

- The runway camera follows the roll and returns to the previous radar range. The side view shows aircraft profiles, rotation, flare, lights, gear and shadows.
- Runway estimates explain the evidence behind a match. Ambiguous clips keep a schematic view.
- **Illustrate final** in Follow can show an unconfirmed landing while waiting for contact. This is optional and uses no extra radar requests.
- Resetting zoom preserves Follow and replay. Longer recordings now show hours, minutes and seconds.

[Read the replay guide](docs/guide.md#new-controls-in-0320). Motion is illustrative. Recorded tracks, statistics and exports stay unchanged. Native Home Assistant themes and Midnight remain available.

## What’s new in 0.31.0

**Replay airport** animates consecutive observations for multiple aircraft. Where a runway and movement can be matched, see an illustrated roll and a magnified side view of the landing or takeoff. Open **Runway clips** to replay a single movement. Turn off **Illustrate** to step through the original snapshots.

- **Follow** adds a widening uncertainty indicator, descent details, possible go-around markers and opt-in earlier scans for eligible free installations.
- **Runways** adds a larger diagram, movement shares, an hourly selector and crosswind ranges when direction varies.
- **Weather** shows forecast visibility, low cloud cover, observed cloud bases and additional conditions along the projected track.
- **Spotting** adds a discovery calendar, achievements, frequent visitors and a choice of local rarity thresholds.
- **Fullscreen** adds quick layouts, panel widths, a map-only view and optional auto-hide.

[Explore the controls](docs/guide.md#new-controls-in-0310). Home Assistant themes and Midnight are supported. The normal polling schedule stays unchanged unless you request earlier scans. Illustrations are for hobby viewing only.

## What’s new in 0.30.0

- **Runways** shows current approaches, recent departures, runway diagrams, wind components and the recorded tracks behind each estimate. Confirmed, probable and possible landings have separate totals.
- **Follow** adds larger instruments in Focus, a selectable approach profile, replay event markers and an optional hollow marker for short position estimates.
- **Weather** synchronises the runway charts and map, plays rain and clouds together, and adds runway crosswind warnings and a seven-day forecast error chart.
- **Spotting** opens a private illustrated gallery with new and returning aircraft, daily, weekly and monthly statistics, and optional Companion App alerts for locally rare types.
- **Layouts** remembers separate Radar, Follow, Weather and Spotting arrangements. Drag the desktop dividers or use the keyboard to resize panels.

[Explore the new controls](docs/guide.md#new-controls-in-0300). Home Assistant themes and Midnight remain available. These features use the same free feeds and polling schedule.

## What’s new in 0.29.0

- **Runway activity** highlights the likely runway end with the number of supporting aircraft. Open Activity for approaches, departures, confirmed arrivals and separate landing estimates.
- **Follow** adds an interactive flight profile, phase shortcuts, a threshold countdown on aligned approaches and an expandable summary with replay and GPX export.
- **Weather** adds animated wind streamlines, headwind and crosswind charts, forecast error history and adjustable dashboard warnings.
- **Automatic spotting** is optional and private. Filter discoveries by manufacturer, airline or type, and see new visitors, rare types and your best day.
- **Appearance and layout** lets you resize the radar, board, Follow and forecast panels. Focus on Follow hides the desktop list during tracking. Home Assistant themes and Midnight remain available.

[Explore the new controls](docs/guide.md#new-controls-in-0290). The update uses the existing free data feeds. Automatic spotting starts off.

## What’s new in 0.28.0

- **Movements** now show estimated runway ends where the track supports them. Activity separates probable landings, possible go-arounds and touch-and-goes from ground-confirmed arrivals.
- **Follow** lets you select recorded points on the full path, compare altitude and speed, check the climb or descent between reports, and download the track as GPX. A summary appears when tracking ends.
- **Weather** adds animated runway airflow, a replay weather strip, recent runway wind components and next-hour forecast errors measured against later METAR reports. Light drizzle gets a minor change label.
- **Spotting** adds a collection gallery, manufacturer and registration rankings, personal records, optional model photo links and opt-in first-time aircraft type alerts for configured airports.
- **Appearance** is a button beside the bell. Choose density, adjust the desktop split, collapse traffic totals or have the radar follow HA sunrise and sunset. Forecast and Follow scroll independently on desktop. The card still follows Home Assistant by default and includes Midnight.

[How to use the new controls](docs/guide.md#new-controls-in-0280)

## What’s new in 0.27.0

**Follow Home Assistant** is the new default. Choose **Midnight**, **Light** or **Dark** in the card editor or open the radar layers menu to change the appearance on this device. The radar map has its own Automatic, Day and Night settings.

[Home Assistant light theme](docs/ha27.png) · [Midnight](docs/midnight27.png) · [New controls](docs/guide.md#new-controls-in-0270) · Screenshots use illustrative data.

- **Follow** distinguishes the total report span from observed and airborne time. Look for shaded gaps, estimated flight phases and archived airport conditions.
- **Activity → Weekly patterns** compares matching hours, ranks spotting times and links returning aircraft to their retained flights. Optional 14-day local history enables week-on-week comparisons.
- **Airport forecast** adds north-up runway diagrams, clearer deterioration markers and a comparison of the current model with the airport observation.
- **Aircraft profiles** show illustrated airframe classes, first visits and uncommon types in your local sample.
- **Flight history → ☆ → Spotted once** records a visit privately without subscribing to future sightings. Check the identifiers and duplicate warning before saving.

Update through HACS, restart Home Assistant and refresh the dashboard. The free polling schedule and your current history setting stay unchanged.

## What’s new in 0.26.0

**Follow an aircraft from its first retained report.** If the live position matches a saved flight, Follow opens with the earlier track, graphs and coverage gaps. The panel counts history and live reports separately. [Example Follow panel](docs/follow26.png)

**Explore a week of flights.** Open **Activity → Weekly patterns** and select an airline, aircraft type or registration to see its flights. Compare peak hours and check how many days have data. To collect a full week, choose **Configure → Flight history retention → 7 days**.

**Compare runway ends.** In **Airport forecast → Crosswind trend**, select an hour to compare headwind, tailwind and crosswind for every runway direction. Look for changes in gusts and visibility. Replay now shows saved airport weather when available. [Example charts](docs/weather26.png)

**Identify returning aircraft.** Open a profile to see first and last reports and the number of visits in local history. The catalogue now covers more light aircraft, including the Sling High Wing and Jabiru families.

**Add an earlier sighting.** Use the star in **Flight history** and tick **Add this retained sighting to my logbook** before saving. Search or filter the collection by airport, model code or date. [Example logbook](docs/logbook26.png)

[Guide to the new controls](docs/guide.md#new-controls-in-0260) · Examples use synthetic data. The theme, free polling schedule and HACS installation process stay the same.

### Earlier improvements in 0.25.0

**See where coverage ends.** Start Follow and enable **Radar layers → Predictions**. An amber marker and countdown estimate where the aircraft could leave the radar area. A widening halo shows uncertainty around the short projection. The aircraft icon stays at its last reported position. Opt into **Auto replay on contact loss** to review the recorded track while the dashboard watches for a fresh report.

![Illustrative Follow radar with a projected exit beyond the current zoom and mini instruments](docs/follow25.png)

**Identify more flights.** The offline catalogue recognises 12 additional carriers, including ASKY. Aircraft profiles distinguish the operator’s flag from the registration country and show family and engine details where known. [Example profile](docs/profile25.png)

**Compare busy periods.** **Activity → Weekly patterns** compares observed hours, weekdays, movement totals, aircraft types, airlines and registrations. Set **Configure → Flight history retention → 7 days** to collect a full week. [Example weekly patterns](docs/patterns25.png)

**Check the forecast.** See changes in wind, precipitation and low cloud, compare model estimates with observations and open the crosswind chart for each runway pair. [Example forecast](docs/weather25.png)

**Keep a spotting collection.** Save favourites directly from history or replay. Add private notes, search visits, review monthly totals and reopen a retained track at the current airport. [Example collection](docs/logbook25.png)

All examples use synthetic data. The free polling schedule, dashboard theme and HACS installation process are unchanged. [See the 0.25.0 guide](docs/guide.md#new-controls-in-0250).

### Earlier improvements in 0.24.0

**Find a busy hour.** Open **Activity → Hourly heatmap** and select an aircraft count to set the replay date and time. See daily coverage, ranked airlines and aircraft, and average airborne readings. The time controls fold away to keep the charts visible.

![Seven-day Cape Town activity heatmap, radar coverage and replay controls](docs/activity24.png)

*Illustrative data.* [Follow](docs/follow24.png) · [Aircraft details](docs/profile24.png) · [Weather comparison](docs/weather24.png) · [Spotting logbook](docs/logbook24.png)

**Identify a returning aircraft.** The expanded profile pairs a type silhouette with the model, airline and flag when known. Tap **Sightings here** for retained tracks with that registration.

**Keep Follow in view.** Tap **Mini panel** for a floating display of time, distance, ground track and vertical speed. Follow uses a simpler layout on the ground and calls out lost and restored contact.

**Compare airport weather.** See current observations beside the hourly forecast, differences between the two, and the runway end with the greatest estimated headwind. Actual runway use is unknown. Missing winds in the visible area offer a surface fallback.

**Build a personal spotting logbook.** **★ Aircraft** now records new visits by your favourites at configured airports. Browse first and last sightings, airport counts and frequently seen aircraft. Export a CSV whenever you like. Each favourite keeps up to 100 visits in private Home Assistant storage, independently of flight history and phone alerts.

The existing dashboard theme and free polling schedule are unchanged. [Read the illustrated guide](docs/guide.md#spotting-logbook).

### Earlier improvements in 0.23.0

**Explore an airport replay.** Select a plane to highlight its trail and see what changed since its previous report. Tap **Inspect** for the individual recording, then **Back to airport replay** to return to the same moment.

![Cape Town airport replay showing FA203 climbing, with altitude and speed changes](docs/replay23.png)

*Illustrative data.* [Activity](docs/activity23.png) · [Favourite aircraft](docs/favourites23.png) · [User guide](docs/guide.md#airport-activity-and-replay)

**Compare busy periods.** Open **Activity** to compare today with yesterday, check hourly arrivals and departures, or open the flights behind a statistic. Select **7 days** in Flight history retention to build up a full week. The default is still 24 hours.

**Review a Follow session.** When contact is lost, check the first and last sightings, peaks, distance, climb and descent. Replay the observed track with one tap.

**See weather along the route.** Play regional rain and cloud estimates, adjust their opacity and compare local wind with conditions along the short projected path. The card distinguishes model estimates from airport observations.

**Save favourite aircraft.** Use **★ Aircraft** for registrations, flight numbers and callsigns. See recent sightings across your configured airports and optionally receive Companion App alerts. Notifications are off by default. All five features use existing feeds and polling intervals.

### Earlier improvements in 0.22.0

**Replay the airport.** Open **Activity**, choose a date and tap an hourly bar. Select **Replay airport** to see the aircraft recorded together. Tap a marker to inspect its last recorded readings. **Skip gaps** shortens pauses when coverage drops out.

![Airport replay with four recorded aircraft over Cape Town and the selected flight in the side panel](docs/airport22.png)

**Explore the day.** See distinct aircraft, arrivals, departures, the busiest hour, airlines, aircraft types and the highest and fastest observations. Search **Flight history** by date, callsign, flight number or registration. Configured airports now keep up to 24 hours of history locally across restarts. Choose seven days or two hours in memory only under **Configure → Flight history retention**.

**Follow a flight through approach and touchdown.** A low final followed by signal loss can show **Possible landing**. A ground report is required to confirm an arrival. Graph markers point out large turns, climbs and descents.

**Watch the weather change.** Regional playback eases between consecutive cloud estimates. Compare rain intensity, wind direction at three heights, the lowest forecast visibility and the strongest forecast gust. These features use the existing free feeds and polling intervals.

*Illustrative data.* [Activity preview](docs/activity22.png) · [History limits and privacy](docs/guide.md#flight-history) · [Airport replay](docs/guide.md#airport-activity-and-replay)

### Earlier improvements in 0.21.0

**Tap an altitude or speed graph to replay that moment.** The radar, readings and weather move together. Turn on **Timed** to play one recorded minute per second at 1×. Coverage gaps stay visible. Fullscreen replay controls stay in place as the weather changes.

![Fullscreen replay showing the selected report on both graphs and the nearest wind level](docs/overview21.png)

**Follow between radar updates.** Check the report age and next radar refresh in fullscreen. Compare the last segment with the total track distance and see changes in speed and altitude. Open **Inspect grid** or the Follow instruments to compare surface, 850 hPa and 700 hPa winds.

**Jump to a weather change.** In **Airport forecast**, select a highlighted period to see its first hour on the map. Collapse trends or Follow weather for more space. These features reuse the existing weather and radar data.

*Illustrative data.* [Forecast preview](docs/forecast21.png) · [Replay instruments](docs/replay21.png) · [Follow guide](docs/guide.md#smart-aircraft-follow)

### Earlier improvements in 0.20.0

**Tap an hour to see the forecast on the radar.** Open **Airport forecast**, compare temperature, wind and precipitation trends and choose **Show 12 h** to look further ahead. The timeline highlights the same hour and scrolls the forecast into view. Daylight changes appear as estimated sunrise or sunset windows.

![Interactive Cape Town forecast with the 19:00 hour selected](docs/forecast20.png)

**Compare wind at different heights.** In **Radar layers and colour key → Wind altitude**, choose Surface, 850 hPa, 700 hPa or Auto. Arrows and animated particles use the selected level. Auto follows aircraft altitude during Follow and replay when a suitable level is available. The windsock always shows the airport observation.

**Follow an approach.** Check the direct distance to the airport, a time estimate for inbound approaches and modelled headwind or tailwind near the aircraft. When the short projected track reaches another grid cell, Follow shows the weather estimate there.

*Illustrative data.* [Follow instruments](docs/track20.png) · [Weather map](docs/map20.png) · [Weather guide](docs/guide.md#weather-layers)

**Easier replay and navigation.** Fullscreen **Full path** keeps controls clear of the route. Weather labels yield to aircraft callsigns. Flight history holds its order while open, and **Layers** is available beside the expanded timeline.

The optional model uses the same shared hourly request and no additional aircraft quota. Free personal, non-commercial use remains subject to [Open-Meteo’s limits](https://open-meteo.com/en/pricing).

### Earlier improvements in 0.19.0

**Check the next six hours.** Open **Airport forecast** below the radar for seven hourly readings in SAST. Swipe across the panel on a phone. Each column includes temperature, conditions, wind and gusts, precipitation chance and amount, humidity and visibility.

![Cape Town airport forecast from the current hour through six hours ahead](docs/forecast19.png)

**Watch the wind move.** Open **Radar layers and colour key → Regional weather**, then choose **Wind particles**. Adjust particle density, blend cloud and rain shading or highlight **Model risks**. Follow and replay show estimates at the aircraft’s position, including winds aloft when a pressure level is near the reported altitude.

![Cape Town radar with modelled wind particles, blended shading and a gust marker](docs/wind19.png)

*Illustrative data.* [Phone forecast](docs/mobile19.png) · [Weather guide](docs/guide.md#weather-layers)

**Create an optional forecast alert.** In Home Assistant, select an airport device and choose **Airport forecast changes (Open-Meteo)**. Set a condition and cooldown, then add your own action. Forecasts use the free personal, non-commercial service within [Open-Meteo’s limits](https://open-meteo.com/en/pricing). They require no API key or additional aircraft radar requests.

### Earlier improvements in 0.18.0

**Explore nine hours of weather around the airport.** Open **Radar layers and colour key → Regional weather**. Play hourly estimates from three hours ago through six hours ahead, or choose a time. Aircraft stay live. Tap an empty spot on the map for wind, total cloud cover and precipitation at that grid cell. Choose **Now** to return to the current hour.

![Simulated Cape Town radar with an hourly weather forecast selected three hours ahead](docs/timeline18.png)

*Illustrative data.* [Phone layout](docs/mobile18.png) · [Runway wind display](docs/wind18.png) · [Weather guide](docs/guide.md#weather-layers)

**Read airport conditions.** A blue sector shows the reported range of wind directions. Tap the windsock for the report age, surface conditions and a wind arrow for each runway end. If RainViewer has no coverage, **Use model rain** switches to hourly precipitation estimates. Optional weather maps remain off by default and use no aircraft radar quota.

**Save your view.** Select **Remember at** in the layer menu to keep weather choices and opacity for that airport in this browser. History uses the registration for incomplete callsigns. Replay fits the route and controls on shorter screens and uses the matching model hour.

### Earlier improvements in 0.17.0

**See the wind at the airport.** Tap the striped windsock to inspect wind direction, speed, gusts, cloud layers, visibility and estimated runway wind components. Live Follow compares the airport surface wind with the aircraft’s ground track.

**Choose weather layers.** Open **Radar layers and colour key** to show cloud and visibility reports, precipitation radar or regional model estimates. Where radar coverage is missing, try **Model rain**. The optional external maps start off and require no API key for personal use. They leave the free aircraft request allowance unchanged.

![Airport windsock and model wind arrows with hourly precipitation on the Cape Town radar](docs/weather17.png)

*Simulated flight and weather reports.* [Weather and coverage guide](docs/guide.md#weather-layers) · [Phone layout](docs/mobile17.png) · [Runway winds](docs/wind17.png)

**Replay the full path.** Open a recording and tap **Full path** to fit the observed route on the map. History refreshes as reports arrive and retains your search. New weather triggers support local Home Assistant automations.

### Earlier improvements in 0.16.0

**Replay an aircraft after it leaves the radar.** Open **Flight history** to search recent observations, including aircraft you never selected. The integration uses reports it already receives. See [current history settings](docs/guide.md#flight-history).

**Find and pin airports.** Tap **☆ Airports** and search by city, name, province, IATA or ICAO code. Star your favourites to switch in one tap. The province dropdown is still available.

**Inspect a flight.** Step through reports, change playback speed or enable **Smooth** for labelled estimated motion. Check track distance, altitude change and peak readings. In fullscreen, tap **Show instruments** for graphs. The free quota panel now estimates spare requests for browsing.

![Flight history replay with step buttons, flight progress and instrument graphs](docs/replay16.png)

*Simulated data.* [Flight history and playback](docs/guide.md#flight-history) · [Airport favourites](docs/guide.md#switch-airports)

### Earlier improvements in 0.15.0

**Tap the airport name to switch airports.** The dropdown groups all 22 airports by province. Pick an airport to view its radar, arrivals, departures and available weather. Tap **Back to CPT** (or your own default code) to return. Your dashboard configuration stays the same.

**Explore with one configured airport.** [Quick view](docs/guide.md#switch-airports) uses free public data while you’re looking at the card. It supports Follow and replay, shares recent reports across viewers and reserves requests for your configured airports. Those keep their sensors, schedules and alerts running. Selecting another configured airport uses its existing data.

### Earlier improvements in 0.14.0

**Follow an aircraft beside the map.** Select a live aircraft and tap **Follow**. On a wide dashboard, instruments and graphs sit below the traffic list. On phones, they sit below the map. See the aircraft type, airline and registration when known, flight phase, altitude, ground speed, track, vertical speed and time tracked. Turn on **HA home** for distance and direction from home.

**Replay reported positions.** After two observations, press **Replay** or drag the timeline. The map shows the selected flight at the recorded time. New radar reports keep arriving. **Go live** returns to the latest fix. Trail colours show climbs, descents and level or unknown changes.

![Follow dashboard beside the radar, with a recorded flight trail, timeline and instrument readings](docs/follow-desktop.png)

*Illustrative flight data.* [Phone layout](docs/follow.png) · [Follow and replay guide](docs/guide.md#smart-aircraft-follow)

**Read the estimate separately from the report.** Enable **Predictions** to see a widening fan and 15, 30 and 60 second marks. A significant turn shortens the estimate to 30 seconds. Follow can estimate when a steady track will cross the coverage boundary.

**Keep your place.** Fullscreen has compact Follow and replay controls and restores dashboard scrolling on exit. The expand and fullscreen icons are distinct and the layers menu keeps its width. Position age and the radar countdown are labelled separately. Free radar polling is unchanged.

### Earlier improvements in 0.13.1

**Keep your place on the dashboard.** Follow, zoom and radar updates preserve the surrounding page’s scroll position. If the terrain image fails to load, the radar switches to the local vector map. A version mismatch gives you a **Reload dashboard** button.

**Know when to expect another report.** Follow shows a countdown to the next scheduled radar poll. Blue **Awaiting refresh** is normal between polls. Amber **Delayed** indicates an overdue update or a repeated old position. Red **Signal lost** means the card is waiting to regain contact. You can also see the status in fullscreen.

**Read changes at a glance.** The navy and mint dashboard has clearer controls, consistent movement labels and altitude and speed graphs with ranges and changes since the previous observation. The free feed uses the same request budget.

**Smart Aircraft Follow** keeps one aircraft centred and adjusts the zoom as it approaches the airport. Select an aircraft and tap **Follow** to see its flight phase, report age and altitude and ground speed graphs. Use **Auto zoom** to switch back after zooming manually.

**Recover from a missed report.** The card waits for the same aircraft to reappear. The trail and graphs break across gaps. Follow can resume after a reload in the same tab. It uses existing radar updates within your configured coverage and makes no extra provider requests.

**Check your update.** After updating in HACS, restart Home Assistant and reload the dashboard. Expand **Free radar quota** to compare the integration and dashboard versions.

## What’s new in 0.12.0

**Identify the aircraft above you.** Select a flight and expand its details for the model, category, airline logo and flag, route when available, compass direction, position age and altitude and speed changes. Enable **HA home** for distance and direction from home. Open fullscreen to keep the selected aircraft’s details on the radar.

**Read the radar at a glance.** Switch on optional altitude labels, track arrows and short predictions. The dashed projection and hollow dot expire after 60 seconds. The aircraft marker stays tied to the reported position. Runway numbers move aside for aircraft, and labels avoid town names.

**Spot incomplete reports.** A ring with a dot indicates unknown track. A short callsign falls back to registration. Use the **Uncertain** counter to find ambiguous reports. Expired calculated ETAs show **Awaiting update**.

Update in HACS, restart Home Assistant and reload the dashboard. Existing settings and the free polling interval are unchanged. All identification and prediction work runs locally. [Aircraft details](docs/guide.md#identify-an-aircraft) · [Layer guide](docs/guide.md#optional-radar-layers)

## What’s new in 0.11.0

**Explore the radar.** Drag to pan, zoom with the mouse wheel or buttons, and open fullscreen. Tap **Follow** to centre the map on a live aircraft as reports arrive. Tap the zoom multiplier to return to the original view.

**See the runways.** Zoom in for numbered runway ends. Use the layers button for runway outlines, dashed 10 km extensions, an optional HA home marker and the colour key. Lines connect displaced aircraft icons to their reported positions in crowded areas. The map is for visual reference only.

**Filter traffic.** Choose commercial, private or light aircraft, helicopters, approaches, departures, watched flights or last seen positions. Set your own aircraft colours in the visual editor. Low, slow reports with insufficient evidence now show **Uncertain** and stay out of airborne counts and overhead alerts.

Update in HACS, restart Home Assistant and reload the dashboard. The card keeps the versioned assets introduced in 0.10.1. Existing settings and free provider polling stay the same. [Radar controls and colour guide](docs/guide.md#using-the-card)

## Upgrade fix in 0.10.1

If the dashboard shows **Configuration error** after updating, install 0.10.1 or later, restart Home Assistant and reload the dashboard. The card now loads all scripts and assets from the same versioned folder, so a cached copy of an older module cannot block startup. Your existing card settings and radar allowance stay the same.

## What’s new in 0.10.0

**Find a flight and keep its last position in view.** Search the current board and radar by callsign, flight number, registration, aircraft type, airline or route. Try `SA327`, `SAA327` or `helicopter`. The card uses the data already in Home Assistant. No extra requests, keys or setup are needed.

The header shows the age of the last successful radar update and the expected time to the next one. Recognised aircraft types have distinct silhouettes. A dashed grey marker shows the selected aircraft’s **last seen** position for up to 15 minutes. A missing signal never confirms a landing.

**Possible approaches** stay in Traffic. Only likely and final approaches qualify for calculated arrivals and approach alerts. The movement tracker also accounts for longer polling when airports share a free allowance. [How tracking works](docs/guide.md#using-the-card)

## Flight watches

**Watch one flight from the card.** Expand a flight in **Timetable** or select an airborne aircraft on the radar. Tap **Watch**, choose your Companion App device and select the events you want. No YAML, extra provider requests or paid keys are required.

<p align="center">
  <img src="docs/watch-scheduled.png" width="290" alt="Watching a scheduled Cape Town arrival with a 15-minute delay threshold">
  <img src="docs/watch-airborne.png" width="290" alt="Watching an airborne aircraft for approach, landing, overhead and delay events">
</p>

*Illustrative flights and phone.* The header bell opens **My flight alerts**. Watches run in Home Assistant while the dashboard is closed and expire automatically. A calculated delay needs a matching schedule and radar observation. The public CPT timetable can also report a delay, cancellation or diversion independently. [Set up phone alerts](docs/guide.md#watch-a-single-flight-on-your-phone)

## Free radar usage

**Check your free radar usage at a glance.** Tap **Free radar quota** to see how many requests this integration has made across all airports and how often your airport polls. **RATE LIMIT** shows when radar can retry in South African time. The provider can also count requests from other apps on your connection.

<img src="docs/quota.png" width="460" alt="Example of the expanded local quota counter, effective polling interval and retry time on the Cape Town card">

*Illustrative counts and retry time.* One free airport now defaults to **210 seconds**. Adjust radar, weather and schedule refresh times under **Settings → Devices & services → HA Airport Traffic ZA → Configure**. [How polling and quota sharing work](docs/guide.md#polling-and-radar-quota)

## Flight routes and duration

**See where a flight is going and how long the trip takes.** In **Timetable**, tap a flight to expand its route, full airport names, duration, direct distance and source status. For aircraft currently in range, check the live details and tap **Show on radar**. The bundled lookup covers 192 airports and 31 airlines. Logos and flags load locally.

**Duration** is the published gate-to-gate time. **Est. duration** is a rough local estimate for a known route. Neither affects the radar ETA or delay alerts. [How flight details work](docs/guide.md#flight-details-and-duration)

![Example of an expanded flight between Johannesburg and Cape Town with aircraft details and a Show on radar button](docs/route.png)

## Free timetable and delay alerts

**See which flights are early or late without an API key.** Under **Devices & services → HA Airport Traffic ZA → Configure → Free schedule source**, choose **Cape Town public timetable (free)** for CPT or a dedicated **Home Assistant calendar** for any of the 22 airports. New installations start with the timetable off. Your existing choice survives upgrades. Leave the metered switches off for free operation.

Open **Arrivals** or **Departures → Timetable**. Each matched flight shows its scheduled time and either the calculated arrival ETA or a detected movement. The difference is an estimate because aircraft can spend time taxiing between a runway and a gate. A missing radar signal never counts as a delay.

![Sample Cape Town timetable showing an approach 21 minutes late, another five minutes early and an observed landing](docs/timetable.png)

*Illustrative data.* [Set up the free timetable](docs/guide.md#free-timetable) · [Create a visual early or late alert](docs/guide.md#early-and-late-alerts)

## Visual automations and card settings

**Build an alert for one flight, an airline or a specific aircraft.** In the visual automation editor, choose the airport device, select **Track a flight number**, **Track an airline** or **Track an aircraft registration**, then choose when to trigger. All three use the existing radar feed. No YAML or extra API calls are needed.

For example, select **Track an airline → FlySafair → Approaches the airport** and add a phone notification. Each approaching aircraft can trigger independently, even when the total number of arrivals stays the same.

[Visual automation guide](docs/guide.md#flight-alerts) · [Flight number and callsign matching](docs/guide.md#matching-flights-and-airlines)

**Set up the card visually, without YAML.** Pick your airport by name, choose the opening tab and zoom, and use the switches to customise the radar. Each card remembers its own settings. Try a full radar on your tablet and a compact arrivals view on your phone.

[Preview the editor](docs/editor.png) · [Card settings](docs/guide.md#card-settings)

## Install

Requires **Home Assistant 2026.4 or newer** and internet access for flight and weather reports.

1. In **HACS → ⋮ → Custom repositories**, add `https://github.com/skstussy/ha-airport-traffic-za` as an **Integration**. Download **HA Airport Traffic ZA** and restart Home Assistant.
2. Open **Settings → Devices & services → Add integration → HA Airport Traffic ZA**. Choose your airport. Leave both optional provider switches off for free operation.
3. Refresh your browser. Open **Edit dashboard → Add card** and search for **Airport Traffic ZA**.
4. Select the card, choose your airport and adjust the preview. Select **Save → Done**.

To change a card later, open **Edit dashboard** and tap the pencil on the card. Use a wide section for the side-by-side layout. The card stacks vertically on phones. Home Assistant loads the card with the integration.

**Already installed?** Update in Marketplace or HACS, restart Home Assistant and refresh any open dashboards. Existing cards work with the visual editor. [Manual installation and recovery](docs/guide.md#installation-and-updates)

## What the free board shows

| View | What to look for |
| --- | --- |
| Traffic | Nearby aircraft, callsigns, registrations, aircraft types and up to 12 recent positions per track |
| Arrivals | Likely approaches, calculated ETAs and landings detected during the last 20 minutes |
| Departures | Takeoffs and initial climbs detected during the last 20 minutes |
| Timetable | Opt in to see scheduled flights, radar matches and estimated differences. Choose **Flight is running late** or **Flight is early** on the airport device to automate a threshold. |
| Weather | Airport observations, wind components and optional [RainViewer radar](https://www.rainviewer.com/) and [Open-Meteo estimates](https://open-meteo.com/) |

The board estimates movements from reported positions. It can miss flights, especially on the ground. For scheduled departures and confirmed changes, **ACSA flights** opens the official board at nine airports. See [how estimates work](docs/guide.md#flight-board).

Free radar defaults to **210 seconds per airport** for a single airport. That uses about 412 of [adsb.lol’s 500 daily requests per public IP](https://www.adsb.lol/docs/open-data/api). Additional free airports share the allowance automatically. Tap **Free radar quota** on the card to check local requests and polling frequency. Other apps can use the same allowance. [Adjust polling and troubleshoot rate limits](docs/guide.md#polling-and-radar-quota).

Radar and the movement board share a request. [NOAA AWC](https://aviationweather.gov/data/api/) weather defaults to ten minutes. Flightradar24 and FlightAware remain [optional metered providers](docs/guide.md#optional-schedules). Previously enabled providers stay enabled after an update.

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

## Credits

The card uses an offline list of common aircraft models and families, following [ICAO aircraft type designators](https://www.icao.int/operational-safety/Designators-and-indicators). References include [Airways New Zealand’s designator list](https://ifis.airways.co.nz/script/planning/designators.asp) and [Boeing’s Dreamliner family](https://www.boeing.com/Commercial/787).

Aircraft data © [adsb.lol contributors](https://www.adsb.lol/) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Airport weather from NOAA Aviation Weather Center. Public-domain map data from [Natural Earth](https://www.naturalearthdata.com/) and airport coordinates, elevations and runway data from [OurAirports](https://ourairports.com/data/).

To regenerate the bundled runway outlines, run `python tools/build_runways.py path/to/runways.csv` with the OurAirports CSV. The generator fills missing runway endpoints from ATNS eAIP AD 2.12 for [King Shaka](https://cad.atns.co.za/SmartAIM/EAipPackages/15-JUL-22/2022-07-15-000000/html/eAIP/FA-AD-2-FALE-en-US.html) and [Upington](https://cad.atns.co.za/SmartAIM/EAipPackages/15-JUL-22/2022-07-15-000000/html/eAIP/FA-AD-2-FAUP-en-US.html). The existing Hoedspruit card key uses [HDS at the air force base](https://eastgateairport.co.za/aviation/) for the runway overlay. These static layers do not show closures, clearances or the active runway. Never use the radar for navigation.

The optional CPT timetable reads the independent [Cape Town arrivals](https://www.capetown-airport.com/arrivals.php) and [departures](https://www.capetown-airport.com/departures.php) pages hourly by default. Page layout and availability can change. The calendar option reads timed events from the selected Home Assistant entity.

Aircraft designators and engine categories for the expanded light aircraft catalogue were checked against [FAA Order JO 7360.1K, Appendix A](https://www.faa.gov/documentLibrary/media/Order/FAA_Order_JO_7360.1K_Aircraft_Type_Designators.pdf). Designators can cover more than one model.

Airport and city names and coordinates come from [OurAirports](https://ourairports.com/data/). Country flags are from [country-flag-icons](https://github.com/catamphetamine/country-flag-icons) under its [MIT licence](custom_components/ha_airport_traffic_za/www/routes/LICENSE-flags.txt). The 12 additions in 0.25.0 use local ICAO letter badges. The registration lookup uses [ICAO nationality marks](https://www.icao.int/nationality-marks). See the [IATA entry for ASKY](https://www.iata.org/en/about/members/airline-list/asky/555/) for SKK and KP. Existing airline marks come from the [airlines-logos-dataset](https://github.com/imgmongelli/airlines-logos-dataset). The marks belong to their respective owners and are displayed for carrier identification. No airline endorsement is implied.

Relief uses [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) accessed on 16 December 2026. Global GMTED2010 and SRTM elevation data courtesy of the U.S. Geological Survey. Global ETOPO1 data from NOAA. [Terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Independent community project developed with generative AI assistance. Optional feeds are subject to their providers’ terms. [MIT licence](LICENSE)

<p align="center">
  <strong>☕ Tip Me</strong> · <a href="https://ko-fi.com/skstussy43571">Ko-fi</a> · <a href="https://www.paypal.com/donate/?hosted_button_id=G2PU9CH6A53HU">PayPal</a>
</p>

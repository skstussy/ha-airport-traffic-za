<img align="right" src="../custom_components/ha_airport_traffic_za/brand/icon.png" width="84" alt="">

# HA Airport Traffic ZA user manual

**Version 0.50.0** · [Project](../README.md) · [Releases](https://github.com/skstussy/ha-airport-traffic-za/releases) · [Weather layers](#weather-layers)

Start with the airport radar. You can enable home-centred tracking later without changing the airport used for weather or arrival estimates.

[Install](#installation-and-updates) · [Card settings](#card-settings) · [Verify](#check-your-setup) · [Controls](#using-the-card) · [Flight alerts](#flight-alerts) · [Timetable](#free-timetable) · [Delay alerts](#early-and-late-alerts) · [Sensors](#sensors-and-alerts) · [Flight board](#flight-board) · [Help](#troubleshooting)

## Installation and updates

### Install through HACS

1. Use Home Assistant 2026.4 or newer. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Paste `https://github.com/skstussy/ha-airport-traffic-za`, choose **Integration**, then download **HA Airport Traffic ZA**. The dashboard card is part of this download.
3. Restart Home Assistant. Open **Settings → Devices & services → Add integration** and search for **HA Airport Traffic ZA**.
4. Pick your airport. Cape Town International (CPT / FACT) is the default. Leave the two optional provider switches off. No keys are needed.
5. Refresh the dashboard. Choose **Edit dashboard → Add card**, search for **Airport Traffic ZA** and select it.
6. Pick an airport by name and code. Adjust the [card settings](#card-settings), check the preview and choose **Save → Done**.

The card finds the airport’s sensors automatically. Keep **Airborne**, **Live arrivals**, **Live departures** and **Temperature** enabled. One configured airport lets you [browse all 22 airports](#switch-airports). Repeat steps 3–6 if you want another airport monitored in the background.

### Install manually

Download the versioned `ha-airport-traffic-za-*.zip` asset from [Releases](https://github.com/skstussy/ha-airport-traffic-za/releases/latest). Extract it into the Home Assistant configuration directory. The final path should be `/config/custom_components/ha_airport_traffic_za/manifest.json`. Keep the `brand`, `translations` and `www` folders, including all terrain files. Restart and continue from step 3 above.

### Upgrade or roll back

Back up Home Assistant before updating. Use the same installation method for upgrades. Restart Home Assistant, then refresh the browser or reopen the companion app. You can open existing cards in the visual editor. Configured airports now retain saved flight history across restarts by default. Collection begins with the first new report after upgrading. To roll back, reinstall the previous release through HACS or restore the previous integration folder from your backup and restart. Remove duplicate manual dashboard resources if you previously registered the bundled card yourself.

## Switch airports

Tap **☆ Airports** to search by city, name, province, IATA or ICAO code. For example, try **Johannesburg**, **JNB** or **FAOR**. Use the star beside an airport to pin or unpin its shortcut. Favourites belong to the current Home Assistant user in this browser. Pinning an airport makes no provider request.

You can also use the province dropdown.

1. Tap the airport name or the arrow beside the airport codes at the top of the card.
2. Find the province and choose an airport. For example, under **Gauteng**, choose **JNB · Johannesburg · O.R. Tambo**.
3. Tap **Back to CPT** (or your own default code) to return. Reloading the dashboard also restores the saved airport. To change the default, use [Card settings](#card-settings).

On the dedicated airport dashboard, Quick view can temporarily update a matching city heading. Custom titles stay unchanged. The airport code on the radar identifies the active view.

**Configured airports** use their existing sensors, coverage, alerts and enabled schedules. Switching views leaves all those devices and automations running.

**Quick view** works for airports you haven’t added. It shows free airport-centred radar within 40 km, an overhead count within 5 km, radar-based arrivals and departures, and weather when available. Follow and replay work here too. Each airport keeps its own Follow history in the tab. Leaving a view stops collecting new points there. To enable background monitoring, flight alerts, a timetable or custom coverage, add that airport under **Settings → Devices & services → Add integration → HA Airport Traffic ZA**.

Quick view requests a report while the card is visible and refreshes about every 3½ minutes. Viewers share recent results. Switching quickly can cause a short wait. Quick view uses the same [free allowance](#polling-and-radar-quota) as your configured airports. With one airport running all day at the default interval, about 88 of 500 daily requests remain for browsing, restarts and other uses. Quick view pauses when the remaining allowance is reserved for scheduled updates. The local daily count resets at 02:00 SAST.

## Card settings

Open **Edit dashboard** and tap the pencil on an Airport Traffic ZA card. Changes appear in the preview. Choose **Save** to keep them or **Cancel** to leave the card as it was. No YAML or entity IDs are required.

<p align="center">
  <img src="editor.png" width="400" alt="Airport Traffic ZA settings showing the airport selector, display controls and radar switches">
</p>

| Setting | What it changes |
| --- | --- |
| Airport | Choose the default from airports already added to Home Assistant. Each card displays one airport at a time. |
| Card title | Enter a name such as “Kitchen radar”. Leave it blank to show the airport name. |
| Opening tab | Start on **Traffic**, **Arrivals** or **Departures**. |
| Starting zoom | Choose 1×, 2×, 4× or 8×. The monitored area stays the same. |
| Layout | **Automatic** puts the list beside the radar when space allows. **Radar above flight list** always stacks them. |
| Radar | Choose aircraft labels, trails, terrain, rings, runways, altitude, predictions, home, last seen and [weather layers](#weather-layers). External weather layers are off by default. |
| Aircraft colours | Expand the section to choose eight colours. Reset display settings restores the original palette. |
| Card sections | Show or hide traffic counts, airport weather and airport links. Turn on **Open flight details** to start with the flight strip expanded. |
| Reset display settings | Restore the default view and clear the custom title. The airport, dashboard layout and visibility rules are preserved. |

Settings apply to one card. For example, you can have one Cape Town card open on **Arrivals** and a second on **Departures**. Tapping tabs or zoom controls while viewing a dashboard changes the current view only. To change coverage, update frequency or home centring for all cards using an airport, open [the integration settings](#track-aircraft-near-home).

## Check your setup

| Check | Expected result |
| --- | --- |
| Open Configure | Both metered provider switches are off for a free installation. |
| Look at the header | The airport name and codes match your choice. The time beside **RADAR** advances after a successful refresh, normally every 3½ minutes for one free airport. |
| Tap **On ground** | The map and list show only ground reports. Tap the same counter or the filter name beside the traffic selector to clear it. An empty filtered list is normal. |
| Tap a plane or traffic row | The aircraft highlights in mint and the strip beneath the map shows its callsign. Tap the strip to expand its details. |
| Open **Arrivals** | See likely approaches with calculated ETAs, recent detected landings or a clear empty state. A dash in **Calc. ETA** means no qualifying approach. |
| Open **Departures** | The list starts building from observations after setup. It can take several minutes to see activity. |
| Tap the weather strip | A raw observation appears when the airport publishes a current report. |

## Flight arcade

### SKYSHIELD ZA · Preview 13

[Download the standalone game](https://github.com/skstussy/ha-airport-traffic-za/releases/download/0.50.0/SKYSHIELD-ZA-Preview-13.html) or open the flight arcade from the dashboard card in Home Assistant with integration version 0.50.0.

Open the offline HTML file in a WebGL 2 browser. You can rebuild it from the repository root with `python tools/build_skyshield.py`. The file includes the guide list, all 22 airport height grids and the same 3D renderer and simulation as the card. It works without the Home Assistant server. The standalone departure selector changes only the demo.

#### Getting started in Preview 13

Open `dist/SKYSHIELD-ZA-Preview-13.html` in Chrome. For a short first flight, choose **Attack helicopter**, **Drill · Missile walker** and **Start on runway**. Hold W to climb, press B to hover above 12 metres and hold M after the target ring turns green. Open **Pilot & loadout** after landing or completing the drill.

**On a phone**, use landscape and choose Rookie, Chase and Auto graphics. Tap **Start on runway** and **Auto takeoff**. A helicopter stops climbing and hovers at about 36 m. A fixed-wing aircraft levels off around 85 m and raises retractable gear. Steering, braking or moving the throttle takes over. On the right stick, drag up to pitch the nose up, down to pitch down. A helicopter flies forward when you tilt its nose down. Drag sideways to pan, use the separate tilt buttons to bank, and tap **Hover** to steady it. On a jet, sideways stick rolls and the lower arrow buttons steer. **Level** resets attitude. Hold **Gun**, or hold **Missile** once the lock indicator turns green. The gun cools for 2.5 seconds after sustained fire. Six missiles reload in five seconds.

**Layout** lets you drag individual flight controls. Tap **Done** to save or **Reset layout** to undo the moves. Portrait, landscape and left/right layouts are independent. You can pause before arranging the controls. Switch the stick side, opacity and size under **Keyboard, gamepad & touch layout**. Gamepad users can calibrate the neutral position and tune dead zones and response curves for each axis.

The hangar shows rotation speed, maximum hull and nominal cruise speed. The terrain uses local elevation samples. Buildings, bridges, traffic, vegetation, stadiums and towers are scenic illustrations. The game does not use live aircraft, live weather or a mapping service.

| XP | Rank | Combat unlocks |
| --- | --- | --- |
| 0 | Cadet | Falcon jet, Viper helicopter, standard missiles |
| 100 | Pilot | Kestrel jet, Lynx helicopter, faster Dart missiles and Copper paint |
| 240 | Lieutenant | Merlin jet, Rhino helicopter, stronger Hammer missiles and Indigo paint |
| 500 | Lieutenant | Cheetah interceptor, Red Hawk attack helicopter, Sand paint |
| 540 | Captain | Rank |
| 600 | Captain | Impala jet and Cobalt paint |
| 1,000 | Captain | Gryphon multirole jet, Arctic paint |
| 1,100 | Captain | Rooivalk helicopter |
| 1,200 | Commander | Rank |
| 1,500 | Commander | Phantom stealth helicopter |
| 1,800 | Commander | Cheetah II jet and Desert paint |
| 2,000 | Commander | Spectre stealth jet, Obsidian paint |
| 2,100 | Commander | Scorpion attack helicopter |
| 2,300 | Commander | Atlas helicopter |
| 2,600 | Commander | Wraith interceptor and Savanna paint |
| 2,800 | Commander | Ghost reconnaissance helicopter |
| 3,400 | Commander | Tempest heavy multirole jet and Protea paint |
| 3,600 | Commander | Titan heavy assault helicopter |
| 4,300 | Commander | Valkyrie experimental jet and Midnight paint |
| 4,800 | Commander | Black Eagle jet and Graphite paint |

Agile variants trade the standard handling for quicker turns and higher speed. Reinforced variants have 135 hull points and a lower maximum speed. Dart, standard and Hammer missiles deal 6, 8 and 12 damage respectively. The weapons use the same lock, six-round magazine and reload rules.

A completed debrief credits each pilot with 20 XP per personal kill up to 180, 35 per teammate recovered and 100 for winning. The pilot log includes flight time, wins, kills, rescues and badges. The demo stores progress and preferences locally. Offline rooms use Pilot 1 for the host and Pilots 2–4 for guests. To continue one of these careers solo, select it under **Pilot & loadout**. The four slots share the browser’s control and display settings. HA profiles use a separate key per signed-in user on each device. Changing the HTML file path, clearing browser data or blocking local storage may reset these values.

- For a solo partner, enable **AI wingman** under **Pilot & loadout**. Sable follows your formation by default. Use **Radio** to order an attack, regroup or follow a waypoint. The wingman can support an attack on an exposed enemy but leaves the carrier to you.
- Press **N** or select **Map** for a north-up tactical map. Select a point to mark it or **Base** for the runway. A single amber waypoint is shared by the squad. Flight continues while the map is open. Radar chevrons indicate contacts more than 40 m above or below you. The selected contact shows its relative altitude in feet.
- In combat, land on the runway, close the throttle and brake to a stop. Stay still for four seconds to restore hull, missiles, countermeasures and gun cooling.
- Try **Break the Siege** in a jet or helicopter. Destroy the dropship to stop reinforcements, take out the command base and eliminate its remaining guards. Use guns on targets that do not match your missile type.

#### Operation Stormfront

Load the standalone Preview 13 file in Chrome. To move progress, open Preview 9, 10, 11 or 12 in its original location, use **Pilot & loadout → Export pilot**, then choose **Import pilot** in the new file. Each browser stores its own data. A second local copy of your career helps recover from a corrupt entry. Keep exported backups if you intend to clear browser data.

- **Test locked aircraft** lets you fly any combat aircraft in Flight school without earning XP. Drag the aircraft in the hangar or change inspection zoom. Choose a paint pattern and tail number. Each 300 earned XP in a particular aircraft increases its mastery level.
- Equip up to two different stores. Press **1** or **2**, or tap the corresponding store. Rockets fire straight ahead. Chaff distracts incoming seekers. Bombs guide toward a nearby ground target below you. EMP temporarily disables nearby ordinary invaders. Jammer interrupts enemy tracking. The stores unlock at 0, 100, 240, 500 and 750 XP respectively. Competitive modes use standard equipment.
- In **Simulation**, unload the jet to recover vision after a high-G turn. Lower the nose, add power and level out of a stall. In a helicopter press **H** for terrain assistance. A critically damaged rotorcraft descends automatically. Carry forward speed and flare near the runway with **B**.
- In **Co-op invasion**, protect the airport through three assaults. Friendly aircraft and ground defences join the fight, civilian traffic departs, and supply ships repair hostile aircraft. In **Search and rescue**, cover the rescue helicopter as it hovers over the survivor and returns to base. **Emergency diversion** is a free-flight challenge using an illustrative relief strip.
- Under controls, tune keyboard, mouse, touch, jet and helicopter responses separately. Press **N** for the map. Use **+** and **−** to zoom. **Route** adds up to 12 local points. Fly within 180 m to advance to the next point. For a shared squad waypoint, finish route editing and select a single location.

#### Operation Southern Skies

Choose any of the 45 numbered missions to load the departure airport and aircraft role. Use **Flight school** for guided takeoff and landing. Try **Mountain Run** to fly the five low gates or **Broken Arrow** to pick up a stranded pilot and bring them home. In **Blackout**, find the transmitters, close the distance or wait for a break in jamming. In **Harbour Siege**, take down the shield drone before the destroyer.

Completing a mission with its secondary objective earns 300 extra points and 50 XP. Finish within half the standard time with full hull, intact base and the bonus for Platinum. The best medal for each mission is saved per pilot. Some solo missions offer **Retry checkpoint** after a defeat. The checkpoint stays in memory until you start another flight or change the setup. Retrying does not repeatedly credit kills.

Every 100 XP unlocks a module slot, up to seven. Select upgrades under **Pilot & loadout**. Compare speed, control sensitivity and hull against the base aircraft. Earn badges to unlock a star or stripes. Use **Export pilot** to keep a local JSON backup of your career, badges, upgrades and campaign medals. Import it before flying in a new copy of the demo. Use **Undo import** to reverse the last import in that session. Replay files and device controls are separate.

Under **Graphics, controls & sound**, run **Test graphics** for a short hangar benchmark. Combat can be more demanding. Leave graphics on Auto for adaptive resolution. Adjust cockpit field of view, enable optional automatic guns or use the keyboard and touch settings to move the controls inward or upward.

#### Operation Thunderstrike

Chapters 16–25 can be played in any order. Medals carry benefits into later flights. **Silent Dawn** requires identifying contacts within 900 m and restores long-range radar. **Broken Skies** pits you against a carrier pair deployment. **Coastal Strike** reduces reinforcements once the nest is defeated. **Black Mountain** follows seven markers below the 215 m radar ceiling. **Rescue One** unlocks one emergency hull repair per sortie. **City Under Siege** speeds up runway service. Protect the convoy in **Thunder Run** for 96 seconds, attack **The Leviathan** from behind and stop the bombers in **Last Defence**. Use the new individual drills to learn when each enemy exposes its weak point.

In **Eye of the Invasion**, defeat the scouts, then the four orbiting nodes. Approach the first green ring on runway heading. Fly down the illuminated passage and fire at the reactor as soon as it appears. Follow the remaining rings to escape within 24 seconds. Return to the runway with gear down for the final landing. Solo pilots can retry a checkpoint after a loss.

Use **Graphics details & performance** to adjust terrain textures, shadows, clouds, water reflections, supersampling, draw distance, blur and particle density. High settings cost battery and GPU time. The FPS display gives a rolling history, estimated memory and a preset suggestion. Optional fuel applies in Simulation. Keep enough for a return and stop on the runway to refuel in combat.

#### Operation Supercell

Chapters 26–35 take you from **First Light** at Cape Town to **The Overlord** at Johannesburg. Choose any chapter directly. The game supplies the airfield and aircraft role. Scan or rally at the green marker, then turn towards the next contact. For **Broken Arrowhead**, slow the helicopter below 16 m/s and hover under 65 m within 150 m of each pickup. Bring the crews back to the airfield. In the finale, destroy six moving relays, enter along the runway heading, fire at the reactor and follow the rings to escape within 16 seconds. Land back at base.

**Easy flight** selects chase view, automatic takeoff, stabilisation, assisted targeting and the Mobile graphics setting. Use **Assist** to track a target, turn sharply, cycle views, bring back all buttons or **Return & land** on the departure runway. Steering cancels the automatic approach. Use manual controls for the alternate strip. Helicopters can hold terrain clearance with **H**. Moving the power slider releases the hold. Tilt steering, double-tap evasive turns and vibration are optional. Motion input depends on browser permission and device support.

Choose **Pause → Save & exit** for one unfinished solo flight per pilot on this device. Reopen the same file in the same browser and select **Continue**. Finishing the resumed sortie clears its slot. Its replay starts at resume. An exported pilot profile does not include the paused world or replay library.

Try **Protect the VIP**, **Airport capture** and **Formation challenge** alone or in a room. Choose a squadron name and emblem. Optional AI cover adds wingmen to unused places in Supercell and the three challenges. Up to four people can join. Use **Map** to assign orders. A victory with at least 100 mastery XP in a combat aircraft earns its ace medal and unlocks the Aurora finish. Each aircraft can earn its own medal.

Local terrain uses bundled airport elevation grids. Landmarks, traffic and weather are illustrative scenery. The demo does not need map keys, online imagery or the aircraft catalogue. **Auto** and **Mobile** reduce effects and render resolution under load. The performance readout shows frame rate, frame time, connection delay and JS heap size when available. The fallback buffer estimate excludes other graphics memory. The 5 MB limit applies to the standalone HTML file. Saved films, profiles and exports use additional local space.

#### Operation Iron Horizon

For a quick introduction, pick **Jet interceptor → Easy flight → Mission → Carrier qualification**. Start on the runway. Let the catapult accelerate you to flying speed. Fly past the marker, then choose **Assist → Return & land**. For a manual trap, align with the deck, extend the gear, slow below 195 knots and touch down in the wire zone. **Air refuelling** is a separate challenge. Approach from behind at about 224 knots and hold station 25–130 m behind the tanker for five seconds.

Chapters 36–45 take you from **Silent Skies** to **Iron Horizon**. Try **Valley of Fire** for a seven-gate run below 190 m, **Black Hawk** for two helicopter rescues or **Night Hunter** for cloaked aircraft. Use **Assist → Thermal** in Night Hunter. Destroy the shield bearer before attacking Titan Prime in the finale. Return to land after clearing the last wave. Damaged sites can be repaired by hovering nearby. Watch the diversion cue if the runway is lost.

In the cockpit, drag across the upper part of the screen to look around. The amber brackets identify what you are looking at. The gun sight follows the nose. Release to look forward again. Try **Assist → Roll** or **Loop** in a jet above 480 ft and 224 knots. In Simulation, stores affect acceleration and engine damage can pull the aircraft off course. Switch **Stabilise** on for help in a turn.

**Recover** restores the latest automatic solo checkpoint for the current pilot. Checkpoints are requested about every 20 seconds and at mission milestones. A sudden shutdown can lose the most recent seconds. Use **Save & exit** for a separate manual slot before closing the file.

#### Flight replay · Cinema 4.0

In replay, choose **Movie cuts** for Quick (15 s), Trailer (30 s), Best moments (60 s), Combat (90 s), Squadron (150 s) or Full mission. These are maximum lengths of source footage. Tap a thumbnail to seek. Drag a numbered camera key to adjust its timing. Choose a title, credits, soundtrack and letterboxing before saving. **Replay storage** keeps all films by default. Choosing a limit removes older unfavourited recordings for this pilot when you next save. Playback speed and slow motion affect the finished runtime. Select **Photo mode** to pause, orbit and zoom before saving a PNG. Choose **Edit Movie** to set your camera keys, grade, sound levels, resolution and frame shape. Portrait WebM centres and crops the picture to 9:16. Check the framing before sharing. Recording uses real-time playback and requires browser support for WebM.


Finish a flight or select **Hangar**. Leave the multiplayer room before viewing. Choose **Replay last flight** for the whole sortie or **Watch highlights** for selected moments. The automatic director uses takeoffs, landings, hits, close passes, locks, gunfire, missiles and kills to choose shots and slow down key moments. On short flights it plays the entire recording.

**Watch Cinematic Movie** puts opening and end titles over the director cut. Select **Edit Movie** and scrub to set in and out points. Mark slow sections with **Slow start** and **Slow end**. Position the camera at successive times and choose **Add camera key**, then **Play edit** to preview the path. Between keys the camera interpolates in world space. Choose a colour grade and adjust engine, weapon and music levels before exporting in 720p or 1080p. Export follows playback in real time and preserves the screen aspect ratio inside a 16∶9 frame. **PNG** saves a clean still. The two step buttons move by 0.1 s. Save to keep bookmarks and edit decisions in a new local recording. **Replay storage** lets you rename, favourite and sort recordings, check usage and see a browser space estimate where supported.

Change pilot or camera, jump to an event, scrub the timeline or select a playback rate from 0.1× to 8×. In **Free drone**, drag to look and use W/A/S/D, Q/E, the mouse wheel or the on-screen movement buttons. **Hide controls** clears the view. The replay recreates sound effects from flight data. Live spoken radio calls are optional under Graphics, controls & sound and require an installed offline English voice. The exported soundtrack excludes those calls. It never records your microphone.

**Save** stores a compressed flight in this browser for this pilot. The library lists airport, mission, duration, size and date. Select a flight and choose **Watch** or **Delete**. Reopening the same file in the same profile retains saved flights where local storage is available. Unsaved footage is replaced on the next launch. Each restart or checkpoint retry begins a new recording. Long flights use more memory and disk space.

In compatible browsers, **Export WebM** records the current playback from the playhead in real time. Choose **Stop & save** or let playback reach the end. Keep the window open during export. Capture quality depends on your device. No footage is sent to Home Assistant.

#### Two to four pilots

1. Pick your airport, runway, mission and difficulty before selecting **Host**. Choose a callsign and paint colour.
2. In the offline demo, use **Open cockpit** for each guest. Press **Join** in each new window. If your browser blocks popups, open another copy of the file in the same browser profile, select the same airport and enter the six-character code. Keep all windows visible. Keyboard input goes to the focused window.
3. With matching Preview 13 integration code installed on Home Assistant, guests can instead join from another signed-in browser or Companion App on the same HA instance. Use the same airport and code. The standalone demo and HA have separate rooms.
4. Each guest picks their aircraft, callsign, colour and camera, then selects **Ready to fly**. The host selects **Launch together**. Mix jets, helicopters and civilian aircraft or match the host. For an escort flight, host Free flight in a civilian aircraft and add a jet guest.
5. Follow your teammates on the radar. The readout shows bearing, distance, hull and, for armed teammates, missile count. Select **Attack my target** from the radio menu to direct teammates to your contact. Everyone shares the score and objectives. The debrief also lists individual kills.
6. Three replacement aircraft are available across the team. After a loss, watch another pilot for ten seconds before returning to the runway. Once the reserves run out, stay in spectator view until the mission ends. Losing all aircraft with no replacements waiting ends the sortie.
7. Any pilot can pause, resume or return the team to the hangar. The host controls restarts and cinematic skips. Hiding a game tab pauses the team. For a brief HA connection loss, leave the original window open for up to 30 seconds and resume once everyone reconnects. Use **Mission vote** in the combat lobby for a new assignment. The host applies the vote. A disconnected guest can be covered by AI. If the host leaves, keep the other game windows open while the squad chooses a replacement host. Keep the same game version on all devices.

**Recovery** lets you save a downed pilot. Look for SOS on the map. Fly within 165 metres of their last position below 80 metres above ground, at less than 95 m/s, for 1.5 seconds. This returns the pilot to the runway and refunds a pending reserve. You can also rescue a spectator when the team has no reserves left. The scoreboard shows kills, losses, accuracy and saves.

Use **Tab** or the circular radio button to open squad commands. **Join formation** assists an airborne guest behind the leader. Steering cancels it. **Wing** cycles teammate cameras. Park beside a damaged teammate on the runway with both aircraft stopped and throttles closed to halve repair time. Helicopters recover downed pilots faster. A cooperative victory awards 25 extra XP per pilot.

Choose **Air race** in the jet mission list for an eight-gate race with standard interceptors. **Formation flight** is unarmed practice. **Airport defence** lasts four waves. **Survival** continues until the squad falls. **Team dogfight** alternates Blue and Red seats with a shared five-kill target and a five-minute limit.

**Free-for-all** is an optional competitive room mode. Choose it before hosting. All seats use the same standard interceptor and weapon set. Both pilots must be airborne above 12 metres to engage. Flares can divert a missile. Each loss costs six seconds before returning to the runway. First to three kills wins, or the leader at five minutes. Equal scores at timeout are a draw. Co-op remains the default with friendly fire disabled.

The host runs the simulation. Home Assistant relays temporary game packets between dashboard connections. No separate game server, external account or paid service is required. When the host leaves, remaining pilots can regroup under the lowest occupied guest seat. In co-op the next host continues from the latest shared state, so a few frames or effects can be lost. Competitive matches regroup in the hangar. An open co-op seat can join during flight and start on the runway. Each connected player can replay the squad from the time they joined. Saved films stay on the device where they were recorded.

The host is squad leader. Guests can choose an air, ground, electronic warfare, rescue or heavy assault role. The host can opt into friendly gunfire before launch. In **Map**, select an individual or the whole squad. Tap a point to assign a waypoint, **Priority** to share the selected target, **Salvo** for a coordinated launch in two seconds (each pilot needs a valid lock), **Support** to request covering fire, or **RTB** for a runway marker. Choose a formation and **Form up** to engage spacing assistance. Steer to release. **Eject** on the map requires a second tap. Your squad can recover you at the SOS marker.

The host can open a mission vote for a combat squad, apply the most popular choice and enable a three-second countdown. An assist earns 10 XP. **Base destruction** uses alternating teams. Fly within 380 metres of the enemy depot below 260 metres and fire the gun to damage it. In **Last pilot standing**, there are no respawns. Select **Final Stand** or vote for **Mothership assault** for the coordinated carrier mission.

#### South African campaign

Select a numbered entry under **Mission**. The game sets the departure and combat aircraft for that mission. These choices only affect the game. Rookie extends the clock and reduces enemy hull strength. Ace shortens the clock and strengthens enemy hulls. Earn medals in three different campaign missions to unlock **Night patrol**. Medals are saved locally when browser storage is available.

| Mission | Departure | Objective |
| --- | --- | --- |
| First Contact | Cape Town (FACT) | Intercept two scouts before they call for help. |
| Coastal Defence | Durban (FALE) | Defend the runway from bombers and clear their escort. |
| Air Superiority | Johannesburg (FAOR) | Engage the stealth fighter while visible and bring down the gunship and interceptor. |
| Ground Assault | Bloemfontein (FABL) | Stop the armoured column approaching the airport. |
| Rescue Operation | George (FAGG) | Clear the zone, then hover within 130 m of the beacon, below 200 ft and slower than 12 m/s for five continuous seconds. |
| Lightning Strike | Lanseria (FALA) | Destroy both shield emitters and the remaining guards in a storm. |
| Blackout | Lanseria (FALA) | Locate the radar jammers and eliminate the patrol. |
| Convoy Escort | Bloemfontein (FABL) | Stop the artillery and protect the convoy for 96 seconds. |
| Harbour Siege | Cape Town (FACT) | Defend the fleet and destroy the guarded flagship. |
| Night Hunters | Johannesburg (FAOR) | Find two cloaked craft and an elite fighter. |
| Mountain Run | George (FAGG) | Pass five gates and stay below the 280 m radar ceiling. |
| Broken Arrow | George (FAGG) | Recover a pilot and fly back to the runway. |
| Alien Fortress | Bloemfontein (FABL) | Destroy the generator, artillery and foundry. |
| Last Line | Johannesburg (FAOR) | Survive three waves and take down the destroyer. |
| Final Stand | Current airport | Clear the invasion, enter the storm, destroy both turrets, hit the exposed vent from below and fly more than 1.55 km away before the shockwave. Use guns for targets your missiles cannot lock onto. |

#### Flight controls and missions

Choose **Arcade** for direct control or **Simulation** for damped inputs, momentum, stall behaviour, drag and stricter landing limits. Adjust sensitivity from 35% to 175% and optionally reverse pitch. Drag the 3D model in the hangar to change the viewing angle. Choose Clear, Dawn, Sunset, Night or Storm for synthetic conditions. These are independent of live weather. The flight decks and exterior models represent aircraft families. They are not exact reproductions of individual types.

Open **Flight arcade** from the card library. Choose a runway at the current airport. Select **Free flight** to fly a guide aircraft and try a gentle landing in either direction. Select **Jet interceptor** for airborne aliens or **Attack helicopter** for ground units. All modes start on the runway. Climb above 12 metres to start the first wave. Clear three waves to expose the mothership, then destroy it before its reinforcements overwhelm you.

The **Mission** selector also offers these four timed flights on Normal difficulty. Stop the clock by pausing. The timer starts after lift-off above 12 metres. Each mission launches from your selected runway.

| Mission | Aircraft | Time | Objective |
| --- | --- | --- | --- |
| Sky Trail | Free flight, any guide aircraft | 210 s | Cross the five rings in order. Follow the circled marker. The signed feet figure tells you how high or low the next ring is relative to your aircraft. |
| Runway Guard | Jet interceptor | 150 s | Shoot down both bombers before they destroy the airport. Their escort can be bypassed. |
| Blackout | Attack helicopter | 180 s | Fly to the generator, destroy it and clear all three guards. |
| Eye of the Storm | Jet or attack helicopter | 240 s | Enter the cloud wall, dodge pulses and destroy the mothership from below. |

On a successful mission, each remaining second rounded up earns five extra points. Your debrief shows a medal, elapsed flight time, points and weapon accuracy if you fired. Gold requires at least 90% hull, a fully intact airport and a finish in under 67% of the time limit. Silver requires at least 60% hull and airport health. Other successful flights earn bronze. Where browser storage is available, personal bests stay on this device, grouped by mission, airport, runway, aircraft and handling. The game does not sync scores with Home Assistant.

| Action | Keyboard | Mouse | Touch |
| --- | --- | --- | --- |
| Set power | W / S | Wheel | Left slider |
| Climb, dive, steer | Down pulls up, Up dives, Left and Right turn | Drag up to climb, down to dive, sideways to turn | Right stick |
| Brake / helicopter hover | B | Brake or Hover | Brake or Hover |
| Fixed-wing yaw | A / D | A / D | A / D |
| Helicopter pan | Left / Right or A / D | Horizontal drag | Right stick, sideways |
| Helicopter tilt left or right | Q / E | Tilt buttons | Tilt buttons |
| Cycle radar contact | T | Target | Target |
| Divert guided fire | F | Flare | Flare |
| Level attitude | L | Level | Level |
| Machine gun | Space | Left button | Gun |
| Guided missiles | M | Right button | Missile |
| Cockpit / chase view | C | Camera button | Camera button |
| Tactical map | N | Map | Map |
| Cycle all six cameras | V | Choose in hangar | Choose in hangar |
| Helicopter targeting zoom | Z | Zoom | Zoom |
| Retractable landing gear | G | Gear | Gear |
| Fighter afterburner | Hold Shift | Boost | Boost |
| Pause, restart | P, R | Pause, Hangar | Pause, Hangar |
| Skip cinematic | Enter | Skip | Skip |

Hold power until the rotation cue, then pull up. Release the controls to hold attitude. Lower retractable gear before landing. The airbrake slows fixed-wing aircraft while airborne. If a stall warning appears, reduce nose-up pitch and add power. Helicopters climb above 54% collective and descend below 46%. Use B to hover and tilt forward to move. Helicopter pan rotates the nose and camera together. Side tilt lets you strafe while keeping the same heading. You can combine both inputs. Use Level to stop banking. Jet pitch and roll continue through 360 degrees. Use L to level. The heading-up radar shows the runway in green, ground units as squares, air contacts as triangles and a shielded mothership in purple. Follow the circled contact using the left/right bearing and distance. Aircraft patrol separate sectors until you approach. Jet weapons engage within 1.6 km and helicopter weapons within 850 m.

Choose a **Drill** from the Mission selector to inspect an enemy in the hangar and train against it from the runway. Drills end after a single kill. Return to **Campaign** for the full formation and shield mechanics.

- **Jet interceptor** encounters scouts that evade tracking, interceptors that escort and flank, and bombers that make repeated passes on the runway. Each successful bomb removes 20% of the airport's health. Destroy the bomber before it releases its payload.
- **Attack helicopter** faces siege crawlers with rotating guns, missile walkers and shield generators. Green links mark protected units. Destroy the generator to drop their shields. Climb if terrain masks a target.
- Use **Target** to cycle the circled radar contact. The weapons still need a target in your sights. Release **Flare** when the missile warning appears. Flares divert guided shots for just over a second and need six seconds to recharge. Dodge ordinary plasma fire by moving.

The final encounter takes place inside a storm. Follow the gold radar marker, stay below the ship, then pitch up and lock onto its glowing vent. Select **Final wave practice** to try this run from the runway without the other waves. Hold the target in the aiming area until the lock tone. Missiles track air targets in the jet and ground targets in the helicopter. Both aircraft can lock onto the exposed mothership. The six-round launcher automatically reloads in five seconds. Four seconds of continuous gunfire causes a 2.5-second cooldown. Release the trigger early to dissipate heat.

Flight and mission time freeze while the cinematic camera reveals the ship. Use **Skip** or Enter to return to your chosen camera. The vent angle cue gives a pitch reference when the core is above your view. A pulse locks onto your current position for three seconds. Move until the border turns green. Flares only deflect missiles. The damaged mothership charges pulses more often. Final wave practice omits defenders and pulses. The breakup sequence can also be skipped.

Choose Cockpit, Chase, Cinematic, Wingman, Missile or Free look in the hangar. Missile follows a missile in flight, with a chase view when none are airborne. Drag in Free look to orbit. Wingman follows another active pilot when available.

In **Keyboard, gamepad & touch layout**, choose an action and press its binding button followed by a new key. Assign gamepad buttons by number. The left stick controls steering. Choose left- or right-handed touch steering and adjust size and opacity. **Default bindings** restores the original key and button assignments. The table above lists the defaults.

Expand **Graphics, controls & sound** to select Auto, Low, Medium, High or Ultra quality, adjust the input dead zone, or show FPS and guest latency. Use the separate engine, weapons, music and radio sliders or adjust the overall volume. Engine pitch, wind, thunder, warning tones, weapon sounds and the reactor explosion are synthesised locally. The soundtrack responds to nearby threats. Use the top sound button to mute all game audio.

The game requires a WebGL 2 browser or WebView. It loads local assets from Home Assistant and synthesises effects on your device. Sound can be muted at any time. Leaving the tab pauses the game. The game never creates flights, updates sightings, issues alerts or requests radar reports. The underlying card and HA feed can continue refreshing independently.

The 22 airport terrain grids are built from [Mapzen Terrarium elevation tiles](https://registry.opendata.aws/terrain-tiles/) using `node tools/build_terrain.cjs --flight`. Each covers a 64 km square at 250 m spacing with 12 m elevation steps. Terrain is levelled near the runway. Buildings, skies, enemies and flight characteristics are illustrative. Stay within 29 km east/west and north/south of the airport. This is an arcade game for entertainment only.

## More controls in 0.50.0

**Follow** offers **Illustrate final** only on eligible, uninterrupted archived descents with matching runway hints. It shows an unconfirmed illustration and leaves the actual history, counts and exports unchanged. Helicopters use vertical movement cues. Below-field reports show a reference warning.

**Airport TV** includes a Flight theatre layout, aircraft-family programmes and a floating radar. **My Collection** can review missing types and import retained registrations with repeated, consistent reports. Import is a manual action for the current user and airport. It does not enable automatic spotting or phone alerts.

## New controls in 0.49.0

### Aircraft catalogue

Use **Aircraft catalogue** in the toolbar, or **View in catalogue** on an identified aircraft. Search by type code, model or engine description and narrow the list by category. Select an entry to see its family, available engine details and reliable matches on the current radar. **Full size** enlarges the image. Tap again to return. **Show diagram** switches to a scalable illustration.

All 193 codes have a dedicated transparent AI illustration. The images represent models, including families with several variants. They cannot establish the identity, equipment or paint scheme of a particular registration. [Specifications and sources](aircraft-reference.md) describe example configurations. A missing image leaves the diagram available.

### My Collection

Choose **Aircraft catalogue → My Collection** to see types spotted at this airport. A tick marks each collected type in the full list. The counter compares distinct saved types with all 193 supported codes. It uses your existing Home Assistant records. Opening the catalogue does not enable automatic collection or write new sightings.

Select a type for first and last sightings in SAST, saved registrations and visit totals. Personal logbook visits and automatic visits can overlap. They stay separate, and multiple favourites for the same visit count once. Today's takeoff and landing counts represent playable scenes and include estimates. **Browse highlights** starts a search for this type. Change the date to explore retained recordings.

### Aircraft artwork and the camera

Use **Appearance → Cinema aircraft**. **Automatic** uses local type artwork for reliable matches and respects reduced motion by selecting Classic. **Photorealistic** also uses the detailed images in static previews. **Classic** keeps the original schematic view. Unknown, conflicting or unavailable models fall back to the schematic. The setting is local to this browser and independent of the HA theme.

The side cameras in Airport TV, runway replay, Follow journeys and helicopter demos use the same model artwork. The runway-end and approach cameras retain their own perspective drawings. Sizes are compressed for readability. Gear, rotors, control surfaces, strobes, shadows and touchdown effects illustrate a phase of flight. They do not indicate measured equipment states.

In TV choose **Clean view** during a scene to hide the radar, ticker and transport controls. **Show controls** restores the layout. **Exit TV** is always available. The report time belongs to a specific aircraft observation, the scan time to an archived group of observations and the simulated clock to the illustrated movement between them. The weather clock remains live.

### Pause or slow a recorded TV scene

Choose **Automatic airport director → TV** and a programme that includes highlights. **Pause** freezes the film and illustrated radar together. Drag the progress bar to inspect a paused frame or use **−2s** to step back. Cycle **1×**, **0.5×** and **0.25×** for slow motion. **Resume** continues from the selected frame. The amber clock estimates the time within the scene. The original observation time remains in the caption. The weather and board clock stay live.

Automatic TV can interrupt a recording for eligible live traffic. **After live** identifies the held clip and position. When coverage ends the reel returns there, preserving pause and speed if the scene is still available. Supported landing continuations are illustrations and remain unconfirmed. Live radar and live coverage cannot be rewound. **Highlights only** and library playlists stay with recordings.

### Reuse a highlight search

**Highlights library → Save filter** remembers the search text, movement and inclusive 24-hour SAST time window in this browser for the current user and airport. Select a different day to reuse the filter. Choose **Remove filter** to forget it. Up to 25 filters are available per airport. **Play all** loops the matching scenes, including later pages, in result order. **Back to results** restores the day, filters and scroll position after viewing a scene or playlist. The library reads Home Assistant history and cannot recover expired recordings.

### Read the Follow display

During a journey the reported readings sit next to the graph. The amber readout describes the illustrated phase, altitude, speed and movement when supported. **Hide reported marker** removes the reference symbol during interpolation. A recorded endpoint still shows the measured position. Estimates never become reports. Reduced motion keeps the film static.

## New controls in 0.47.0

### Find a particular scene

Open **Highlights library** and select a retained date. Enter a flight, registration, type or airline and narrow the two local times if needed. The end minute is included. The list uses the report time in SAST. Filtering the loaded day uses no further requests. Choose **Show more** for the next 40 scenes.

**Takeoffs** and **Landings** include supported rotorcraft transitions. **Approaches** includes airborne approach segments and supported runway arrivals with a final approach. **Helicopters** includes airborne scenes. **Hover phases** includes illustrated hovers within a supported landing or departure. Select a result to start at that phase. The separate **Low hover only** filter under **Flight history → Helicopters** counts visits with independent low hover scenes. Visit counts and scene counts can differ.

The library uses retained scans. Gaps, conflicting identities, implausible speeds and missing measurements can prevent a clip. In Journey, open **Replay evidence** for the recorded fixes and a reason. For a quick automatic runway playlist, **Today’s highlights** remains available.

### Compare helicopters

In **Flight history**, start **Demo takeoff** or **Demo landing**. Use the model selector to compare a Robinson R44, Bell 206, AW139, EC120, EC130, AS350 and UH-1. Try pausing at hover to compare the glazing, main rotor, tail boom and undercarriage. The same local artwork appears in supported replays. Other types use family illustrations. Colours, rotor speed, location details and the timing of intermediate poses are illustrative. They do not identify a particular operator or mission.

### Watch the replay map

Start **Automatic airport director → TV**. In Automatic mode a suitable live flight takes priority. During quieter periods TV mixes supported runway events with climbs, descents, approaches and turns from the last 24 hours. **Helicopters only** can mix airborne scenes with ground transitions. Arrivals and departures programmes retain their respective movement filters. **Live only** skips the recorded programme. **Highlights only** stays with recordings.

The Director shows the aircraft and clip number. A single clip has a 45-second break before repeating, with **Replay clip** still available. Tap **Replay map** to switch to live radar, then **Live radar** to return to the illustrated track. These controls leave the film clock running. The film caption gives the original report time. The board clock and current weather remain live. Reduced motion keeps the illustration static.

### Adjust Follow

Open **Follow → Play journey**. Tap **Balanced** to enlarge the film, then **Film** for a larger radar, then **Radar** to restore the balanced view. The size applies to the current inline journey. The altitude, speed and vertical-rate lines each have their own scale. Tap the profile to seek to a report, or choose a chapter for a specific phase. Longer chapter lists scroll vertically. Fullscreen **Journey Director** retains Cockpit, Split, Cinema and Auto views.

## New controls in 0.46.0

### Jump straight to a helicopter scene

Open **Flight history → Helicopters**. Each of **Landing**, **Takeoff**, **Hover** and **Flight** counts playable visits matching your search and SAST date. A single visit can appear in several categories. Hover includes possible hovers and low hover transitions. Select a category and tap a result such as **Play landing** to begin at its first qualifying scene. Journey Director starts in Auto. Tap the category again to return to all playable visits.

If the counts are zero, wait for the local history check or try **Demo landing**. During longer visits, use the chapters to revisit a particular phase. The demo is synthetic and stays outside your history.

### Inspect a replay

Choose **Replay evidence** in a journey to see the reported times, altitudes, ground speeds and distance between fixes. A remote estimated transition also shows the supporting third report. A ground flag does not establish elevation. Hover, touchdown timing, rotor movement and landing sites are illustrations. Gaps and uncertain reports can prevent a scene.

The radar symbol faces the reported track. The helicopter pictogram in the list identifies the aircraft class. Airport, coastal, urban, mountain and countryside backgrounds use a nearby fix or the leg midpoint, the bundled coastline and towns, and approximate regional mountain belts. Scenery is illustrative and cannot identify an actual helipad.

### Catch up with a landing

During **Follow**, the in-app **Landing replay available** message appears for a supported arrival. **Watch landing** plays the latest qualifying arrival from the current Follow buffer, even after subsequent taxi reports. It leaves ongoing radar collection active. **Latest report** catches up on the journey timeline. **Go live** returns to tracking. No notification service or early scans are required.

### Watch Airport TV

**Split**, **Radar focus**, **Runway focus** and **Cinema** adapt to available screen space. On a phone, rotate to landscape for a separate flight board beside the radar and animation. Scroll the flight board to see additional controls on small screens.

## New controls in 0.45.0

### Find a playable helicopter visit

Open **Flight history → Helicopters**. Choose **Playable only** to see visits with a flight, hover, takeoff or landing scene. Choose **Check identification** to inspect flagged records separately. Use the search box or date selector to narrow either list. The card checks saved reports in small batches on your own Home Assistant server.

**Demo takeoff** and **Demo landing** open a synthetic Bell 206. Pause or drag the slider to examine a phase. **Loop** repeats playback. **Fullscreen** expands the player to the dashboard window. Escape returns to the dialog. **Close demo** removes the player. Reduced motion starts the player paused.

### Understand the flight and landing scenes

**Flight** shows the helicopter between compatible airborne reports. The illustrated bank follows the same curved path as the map. Relative height, scenery and shadows are illustrative. In the fullscreen cockpit, **Auto** uses Split for airborne helicopter scenes and Cinema for vertical movements.

**Estimated transition** can appear when a remote ground report has no usable site elevation. The card requires a stationary or slow ground report plus two consecutive airborne reports showing descent and deceleration, or climb and acceleration. The ground leg must fit the observed speed and time and cannot exceed 10 km. No interval may exceed 330 seconds. A missing scan, conflicting identification or signal loss cannot establish a landing. The pad and timing are illustrative. Intermediate altitude stays blank when elevation is unknown. The original observations remain unchanged.

### Keep following live updates

During live **Follow**, choose **Play journey**. New reports extend the manual Journey timeline, including while paused. Choose **Latest report** to seek to its end, **Watch landing** to replay a supported arrival at the latest ground transition, or **Go live** to resume tracking. Archived visits and ordinary report replay keep their original timelines.

For a dedicated TV programme select **Director settings → Airport TV programme → Helicopters only**. Live helicopters take priority. During quiet periods the director uses up to ten recent helicopter clips from local history over the last 24 hours. With no suitable clips it waits for live traffic. The separate **Helicopters** priority still allows other aircraft in mixed programmes.

## New controls in 0.44.0

### Watch a helicopter

Open **Flight history** and choose **Demo takeoff** or **Demo landing**. These short synthetic examples stay in the dialog and never enter your recordings, GPX files or airport totals. Reduced motion shows a still illustration.

For a real visit, select **Helicopters**, choose a date or search by registration, then select a flight. Multi-report visits open Journey Director playback. Select a chapter to inspect the illustrated movement. A single report only shows the recorded position.

![Synthetic Bell 206 hovering during a split-screen Journey in Midnight](rotor44.png)

### What the recording can show

- **Ground transition** requires a ground report and an airborne report with compatible position, speed, altitude or vertical motion. No runway match is needed. The helipad is symbolic. Its position, rotor speed and exact lift or touchdown time are illustrative.
- **Estimated** covers possible hover, ascent from low speed or descent towards hover near the airport. Two airborne reports cannot establish touchdown. When the ground report has no usable elevation away from the field, the simulated altitude stays blank.
- **No helicopter scene** means the data cannot support one. Reports more than 330 seconds apart, missing scans, uncertain identification or incompatible motion can prevent a scene. Short movements can fall between free radar updates. The regular track remains available.
- A callsign or speed inconsistent with the reported type can lower ID confidence. Check the warning before using **Local aircraft type**. A correction applies to the registration in this browser and leaves source reports unchanged.

### Airport TV and manual clips

In **Director settings**, choose **Helicopters** as the priority. **Automatic** follows live traffic and can play supported recorded movements during quiet periods. **Highlights only** uses local clips from the last 24 hours. **Live only** excludes recorded clips. Priority favours helicopters but allows other traffic when none qualify.

To select an individual clip, open **Activity → Replay airport → Runway clips → Spotting playlists & bookmarks → Helicopters**. Choose a movement to preview it or use **Watch matches**. Daily highlights include helicopter ground transitions. Possible hovers remain available for manual review.

### Journey and Follow

In the fullscreen cockpit, cycle the layout button through **Split**, **Cinema** and **Auto**. Auto uses the larger scene for helicopter operations and landings, Split for runway departures and Cockpit between scenes. Cycle again to return to manual Cockpit. During manual Follow playback a count indicates how many newer reports are waiting. **Go live** rejoins the latest position.

Each coverage gap shows its duration and SAST times. **Jump to next report** pauses at the next observation without drawing a route through the gap. The simulation label clears at measured endpoints. The graph always shows original reports.

## New controls in 0.43.0

### Journey Director

Choose **Play journey** on a flight with at least two reports, then **Journey Director**. In the fullscreen cockpit tap **Cockpit ↻** to cycle through Split, Cinema, Auto and Cockpit. Split leaves more room for radar. Cinema enlarges the runway illustration. In both views the map expands during flight segments and the camera changes angle during runway movements. Use **Full deck** to restore the controls from Minimal.

![Synthetic runway replay with radar, timeline and instruments](journey43.png)

Select a chapter to pause at its start. Scroll the chapter row sideways for later phases. The timeline uses seconds across the recording, with an estimated duration for runway scenes beyond the recorded interval. Mint sections show connected reports, amber sections show runway illustrations and hatching marks gaps or unsupported transitions. Dividers mark segment boundaries. The clock follows playback in SAST. The profile and report strip retain the recorded readings. Use the speed button for ¼×, ½×, 1× or 2× compressed playback.

Low fixes over the runway can start directly in the flare or rollout. A short illustration does not establish that wheels touched down. The amber symbol indicates simulated movement. When the two symbols overlap, only one is shown. With reduced motion, use the labels and recorded positions.

### Replay while following

After two reports, select **Play journey** in Follow. Radar collection continues while you replay that snapshot. If the aircraft returns after a gap, **Contact restored** appears and **Go live** rejoins it. Enable **Auto replay on contact loss** for automatic playback and return. This option and **Illustrate final** are mutually exclusive. Stopping Follow shows the flight summary.

### Airport TV programmes

In **Director settings**, select **Arrivals only** or **Departures only** to filter live selections and local highlights. Eligible live flights take priority. **Up next** previews other recorded clips during quiet periods. A recorded climb, multi-report approach or taxi exit can extend the base highlight time. Use the layout button marked **↻** to switch for this session. Save a preferred layout in settings.

## New controls in 0.42.0

### Replay a complete visit

Open **Flight history** and select a track with at least two reports. Choose **Play journey** in the replay controls. From an airport replay you can also inspect one aircraft and choose **Play journey** for the part in the selected recording.

![Synthetic runway 01 landing in Journey mode, with a solid radar report and amber simulated position](journey42.png)

The solid symbol marks a recorded report. The amber aircraft illustrates movement between compatible reports. A supported departure can start with the runway roll and lift-off, then join the recorded climb. A supported arrival can continue through the flare, touchdown and rollout. A probable or possible landing stays unconfirmed. A gap or uncertain position skips the intervening animation. Reduced motion keeps the reported fixes and readouts.

Use **Pause** and the journey slider to inspect a moment, including a runway sequence. The slider scales sections by elapsed time. The profile uses recorded time and independent scales for altitude, ground speed and vertical speed. Select a graph point or use the arrow keys on the graph to jump to a report. **Exit journey** returns to report playback. **Go live** returns to current traffic. Journey mode compresses time and leaves history, exports and movement totals unchanged.

### Follow and Airport TV

In **Follow**, enable **Estimated position** to see a hollow aircraft while the reading is fresh. The cockpit distinguishes simulated instruments from the reported strip. **Illustrate final → Auto cinema** puts the runway scene below the map. Tap **Minimal** to simplify the deck.

Open **Automatic airport director → TV → ⚙** and choose **Auto** under **TV camera** for a changing view during takeoff and landing. Select a fixed camera to keep one view. Cinema on larger screens retains a live radar inset even during a recorded clip. The arrival countdown uses available approach estimates. TV moves on when a final expires. Manual Follow can keep watching for contact. The 24-hour summary lists unconfirmed landings separately.

### Compare runway evidence

Open **Runway replays** or **Runways** and expand **Runway performance** when landing records are available. In Runway replays, the day, search and movement filters apply to the summary. Each row shows confirmed, probable and possible landings, the share with a ground report and how many estimates have a later comparable report. Median speed and descent rate use the eligible approach fixes.

Near-field comparisons use a later aligned report within 1 km of the threshold and 200 ft of field elevation. Ground comparisons use a subsequent ground report. Timing is the median absolute difference from the estimated touchdown time. The window count shows how often the near-field report fell inside the illustrated range. Ground reports can lag and neither comparison establishes the exact touchdown time.

### Check aircraft identity

A warning can come from any reliable report in a retained visit, even if the latest speed looks normal. Conflicting registrations and types also lower confidence. Inspect the warning before relying on a type or registration. Local type corrections stay in this browser. Spotting can show retained evidence while its linked history is available. An expired track cannot provide that evidence.

## New controls in 0.41.0

### Set up Cinema in Airport TV

Open **Automatic airport director → TV → ⚙**. Set **Airport TV layout** to **Cinema** and apply. On a large landscape display, the runway fills the lower screen during a movement. The small radar stays live even when the camera plays a recorded highlight. Narrow screens keep the stacked view. The flight banner uses reported altitude, ground speed and vertical speed, with a route when available. The board rotates through upcoming arrivals and departures in SAST.

**TV camera** can switch automatically or stay on **Side**, **Runway end** or **Approach**. Choose 8, 12, 20 or 30 seconds per recorded highlight. **Seconds per flight** controls live selection. The director gives extra weight to approaching heavy aircraft and types that appear only once among the current airborne contacts. Choose **Live only** to skip recordings. These preferences stay in this browser for the current user and airport.

### Watch an approach

In **Follow → Fullscreen cockpit**, enable **Illustrate final** and turn **Auto cinema** on to enlarge the runway view during supported finals. Choose **Minimal** to keep the primary instruments and landing stages in view. Use **Full deck** for the secondary instruments and charts. In replay, enable **Smooth** and **Full path** to see the curves between reliable fixes.

The reported strip gives altitude above mean sea level. Simulated tapes use the same altitude reference, while the landing estimate shows height above the airfield. The horizon estimates flight path and bank from movement. A new report can change the path or cancel the illustration. The four stages are approach, flare, touchdown and rollout. The last stages run on a compressed animation clock. A completed illustration still needs a ground report before a landing can be confirmed.

The striped windsock shows the downwind component visible to that camera. Light wind makes the fabric droop. Sky cover, wind, haze and rain depend on an airport observation close to the flight time. Replay never substitutes today’s weather for a missing observation. Aircraft, terminals, terrain and taxiways are stylised.

### Find a recording and compare evidence

In **Runway replays**, choose a day and enter a flight number, registration, aircraft type, airline or runway. Combine terms such as **B789 RWY01**. Filters separate confirmed, probable and possible landings. **Daily highlights** favours clips with longer approach sequences, recorded climbs or taxi fixes while retaining variety.

When radar coverage supports it, a landing row shows an estimated touchdown window and the time difference to a later near-field or ground report. The estimate is reconstructed from earlier observations using the aircraft family and speed. Its range is illustrative. A radar report can come before or after touchdown, so the difference cannot measure the exact touchdown error. Use this for hobby viewing only.

## New controls in 0.40.0

### Choose what Airport TV shows

Start **Automatic airport director → TV → ⚙** and choose the **Airport TV programme**. **Automatic** prioritises eligible live aircraft and fills quiet periods with highlights from the last 24 hours. **Live only** stays on radar when traffic is quiet. **Highlights only** cycles through local recordings, with a weather and statistics break after every three clips. The separate quiet highlights checkbox controls Director outside TV. An earlier saved preference with quiet highlights off starts TV in Live only.

**Previous** and **Next** switch between available flights. **Replay clip** restarts a recorded highlight. Live radar follows incoming reports. During highlights the camera cycles through side, runway end and approach views. During a supported live final it can move from radar to approach and then runway end. The bottom ticker includes upcoming and recent movements in SAST. Hover or focus to pause it, or use reduced motion for a stationary list.

### Read the Follow instruments

Open **Follow → Fullscreen cockpit → Minimal** for a compact view. **Full deck** brings back tools and charts. Drag **Move** in the sticky header or focus it and use the arrow keys. Press Home to reset its position.

The reported strip stays on the latest observation. Animated tapes, bank, flight path and the amber marker are estimates. During an illustrated final the chart compares height above the field with a 3° reference starting 50 ft above the threshold. The camera can show a matched final when automatic framing and runways are enabled. **Illustrate final** controls simulated flare and rollout. A new climb or conflicting report cancels the illustration. Actual pitch, bank and gear position are unavailable.

### Review a landing or departure

Open **Runway replays**, choose a SAST date and filter the latest 300 recorded events for that day. **Confirmed landings** shows recorded arrivals. **Unconfirmed landings** groups possible and probable outcomes. **Other approaches** includes possible missed approaches, go-arounds, repeated approaches and signal loss. A climb after approach can have several explanations.

Select a row to play the supported sequence or open the closest scan. The map includes consecutive usable approach fixes and can continue into a recorded climb. Only a measured exit followed by a suitable ground report can extend the illustrated taxi route. A gap, conflicting identity or implausible jump prevents interpolation. Scenery is stylised. Rain effects require a recent observation for the recorded time.

The evidence score ranks the available clues. Possible landings start at 20, probable at 60. A descending pair on the same runway, close alignment and a plausible descent each add 10. A confirmed ground transition scores 100. The scale does not measure probability. Estimated touchdown uses a slowing approach to a nominal point 300 m beyond the threshold and is omitted when evidence is insufficient. Only recorded arrivals contribute to arrival counts and confirmed arrival alerts. These illustrations are for hobby viewing only.

## New controls in 0.39.0

### Watch Airport TV overnight

Start **Automatic airport director**, select **TV**, then open the gear. Choose **Split**, **Radar focus** or **Runway focus** and choose the **Automatic** programme. The card combines available local recordings from today and yesterday, limited to the past 24 hours. A restart or short retention period can leave fewer clips available. After three clips a brief summary shows counts from the available recordings. The weather overlay uses the latest airport report. Qualifying live traffic takes priority.

The ticker lists upcoming flights in SAST. Board times and estimated arrivals have separate labels. Hover or focus the ticker to stop scrolling. Reduced motion keeps it stationary.

### Replay a movement

In **Activity**, expand **Review operations**. Pick an entry to play its runway clip. If a supported runway clip is unavailable, the recording opens on the closest scan. The review covers the latest 60 entries for the selected SAST day. Select an hour under **Hourly arrivals and departures** to set the airport replay interval. Only a recorded arrival adds to the arrival count. A probable or possible landing indicates a missing ground report. The runway hint requires two distinct aircraft aligned within an hour and shows the time of that evidence.

In runway clips, select **Cinema only** to enlarge the illustration. Cycle **Side → Runway end → Approach**. Select **Cinema only** again to restore the map. The illustration uses the recorded time and available station weather. Curves between fixes and runway rolls are visual estimates. A taxi turn requires a suitable ground observation. Gaps remain gaps.

### Use the flight deck

In Follow, open **Fullscreen cockpit**. Select a point on the final approach height chart to inspect that report. Collapse **Secondary instruments** to shorten the panel. Enable **Illustrate final** for an automatic runway view on a supported descending final. A new climb or conflicting report cancels the continuation. The solid radar target and recording retain the reported coordinates.

Estimated tapes use ground speed, altitude and ground track. The horizon shows flight path and an approximate bank derived from course changes. With a recent wind report within 10 km and 1,500 ft of the field, a heading estimate assumes surface wind applies at the aircraft. Radar does not supply the pilot’s indicated airspeed, nose heading or actual attitude. Use only for recreational spotting.

## New controls in 0.38.0

### Read a moving estimate

Select an aircraft, choose **Follow**, then turn on **Estimated position**. The solid marker shows the last radar report. A hollow amber aircraft moves along the reported track, with a widening wedge for uncertainty. The estimate lasts up to 60 seconds, or 30 seconds after a sharp turn. A speed trend from successive reports affects the first 30 seconds. Missing or unreliable data can suppress the estimate.

**Illustrate final** uses a separate runway estimate for suitable approaches. A new observation takes priority. The compressed landing sequence can show flare, touchdown and braking. In replay a slow ground report beyond the centreline can support an illustrated turn off the runway. A lost signal by itself cannot establish an exit.

### Watch Airport TV

Choose **Automatic airport director → TV**. The director switches between radar and a larger illustrated runway view on supported finals and detected departures. The banner shows the flight and available airline, model and registration. Airline colours are stylised, and the runway view is drawn locally. Quiet periods can show labelled recordings from local history until live traffic returns.

Open **Director settings → Airport TV overlay** to show both weather and the SAST clock, either one, or neither. The movement list stays available. **Show recorded highlights during quiet periods** controls the recorded clips. Preferences are local to this browser, account and airport. Early radar scans remain optional and quota limited.

### Direct the replay

Start a runway clip in **Airport replay**. With **Camera** on, cycle the angle through **Track**, **Fixed**, **Overview** and **Director**. Director changes the framing during the clip. Try **Large side view** with **Perspective** to see the aircraft profile, terminal, lights and touchdown effects. Scrub to a moment, choose **Inspect**, then choose **Back to airport replay**. The playlist stays paused at the same point.

### Use the fullscreen cockpit

In fullscreen Follow, choose **Fullscreen cockpit**. The controls stay at the top as you scroll over the gauges. The instrument strip shows reported data. Amber bars show estimates when available, including height above the field during an illustrated landing. The approach diagram compares the reported height with a dashed three-degree reference and shows progress along the last 16 km. **Compact Follow** returns to the smaller panel.

### Interpret a missing arrival

A low descending final followed by signal loss may be labelled **Possible landing**. A **Probable landing** requires two consistent inbound observations, a close runway match, plausible height and descent, and no signal after the estimated threshold time. The final report must be within 4 km of the threshold on approach or at most 600 m beyond it. The flight summary and runway clip details show the available evidence for new estimates. A new report for the same track clears the old estimate.

Both labels are unconfirmed. The app keeps illustrated positions out of history, exports and automations. Only a qualifying ground observation can confirm an arrival. These displays are for hobby viewing.

## New controls in 0.37.0

### Watch an estimated landing

Choose **Follow → Illustrate final**. Automatic airport director enables this for its selections. The 16 km limit is measured along the runway centreline from the threshold. A matched runway, two consistent inbound reports and plausible speed, height, alignment and descent are required to start a rollout between scans. An amber symbol and a labelled readout show the estimated flare, touchdown and slowing aircraft. The height estimate is relative to the airport elevation. The rollout is time-compressed.

The solid marker stays at the reported position. A newer report takes precedence, including a go-around. Weaker evidence may leave the aircraft waiting for another report or allow only a short illustration after contact loss. A completed illustration never confirms a landing or changes the archive, sensors or alerts. All motion is for hobby viewing.

### Use Airport TV

Start **Automatic airport director → TV**. Look for the current flight and camera, weather observation time, wind, upcoming movements and a rotating list of recent movements. Times use SAST. Flight details depend on available matches. **Est.** indicates a calculated arrival. **Board** uses the supplied board time. The next three timed flights may differ from the director’s preferred viewing order.

With no eligible live movement, TV can show recorded highlights from today’s local archive. Live traffic takes priority. Use **Director settings → Show recorded highlights during quiet periods** to set a preference. TV enables highlights by default until you save a preference. Tap an aircraft for a 30-second inspection or choose **Resume**. The radar polling interval stays unchanged.

### Try the cockpit and runway camera

In **Follow**, choose **Fullscreen cockpit** to enlarge the flight scales, path and wind instruments. **Compact Follow** restores the smaller layout. Radar and early scan timers remain accessible with instruments closed. Where readings permit, estimates use reported vertical speed and a bounded ground speed trend for up to 60 seconds, or 30 seconds after a sharp turn. Approach trend compares two reports with the runway axis and a geometric 3° reference. It cannot measure aircraft attitude or operational stability.

During a runway clip, use **Perspective** to change the side view and **Track side view** to follow the aircraft. Approach lights, night illumination and jet reverse thrust follow the playback position. **Sound** starts off. The generated sound varies by aircraft family and is an approximation. Pause or leave replay to silence it.

### Explore the day

Choose **Today’s highlights** to play up to ten supported runway movements from the local SAST day. Available history depends on retention and radar coverage. With recordings but no suitable highlights you can still browse the scans.

**Activity** separates confirmed, probable and possible landings. Aircraft rankings use visits and airline rankings use distinct aircraft. Select a runway heatmap cell to set the hour for replay. Each aircraft counts once per runway and hour with an approach or movement hint. A dark cell can mean no coverage or no qualifying aircraft.

**Runway clips → Daily spotting** covers the recording you opened, which can be a shorter interval than Activity. It skips aircraft whose only usable reports have identity warnings. Both views exclude uncertain positions. The spotlight favours a least common aircraft type in the recording, with larger aircraft preferred on ties.

### After restarting Home Assistant

Allow up to 45 seconds for the Airborne sensor to load. A dedicated airport dashboard showing an older card can reload once per installed version in each tab. Interaction postpones that reload. Follow, fullscreen, replay and open dialogs block it. Use **Reload dashboard** for a manual update.

## New controls in 0.36.0

### Set up Airport TV

Start **Automatic airport director** and choose **TV**. The radar fills the screen and hides the usual panels. The Director shows the selected flight, operator, aircraft and route when known. **Next** lists up to three other eligible aircraft. New reports can reorder this list. Tap an aircraft for a 30-second inspection or use **Resume** to return sooner. **Exit TV** brings back the controls. **■ Director** ends automatic selection.

Open the gear beside Director to opt into **Early scans on reliable descents**. This preference is saved per airport and user in this browser. The option appears for administrators with one free radar airport on the standard 210-second interval and 500-request daily allowance. A selection can request up to three earlier scans while the dashboard is visible. An early timing retry counts towards that limit. Home Assistant checks the shared budget and can decline. The normal radar schedule continues. Turn the option off to use scheduled polls only.

### Read the approach display

Choose **Follow → Illustrate final** or let Director select a flight. The solid aircraft stays at its last report. A hollow symbol estimates progress along a supported final to the runway threshold. The countdown uses the reported ground speed. On a well-supported approach the illustration continues through touchdown and rollout. Otherwise wait for another report. If contact drops, an eligible approach can continue as a short, unconfirmed landing illustration. Aircraft family and speed influence the roll and braking. A new report replaces the estimate. The calculated positions stay out of history, sensors and alerts.

**Show instruments** adds ground speed in knots, true track in degrees and reported altitude in feet. On aligned approaches a runway marker shows direction. The approach profile uses a dashed 3° line ending 50 ft above airport elevation. Height within 50 ft of field elevation is described as approximately ground level. Terrain directly beneath the aircraft can differ. These estimates are for hobby viewing only.

### Replay a runway movement

In **Airport replay → Runway clips**, choose **Watch matches**. Switch on **Track side view** to follow the aircraft along the strip. Try **Large side view** and **Slow motion** together. Drag the slider to examine the gear at touchdown. Mist, rain and wet runway effects depend on an airport observation from the preceding 90 minutes. The illustrated scene cannot establish the actual runway surface condition.

**Sound** starts off. Turn it on to hear a locally generated engine and a brief tyre sound on landing. Pausing or seeking quiets the audio. Leaving the movement queue closes it. No aircraft recordings or sound downloads are used.

### Review daily spotting

Open **Daily spotting** in **Runway clips**. The summary counts distinct aircraft in the selected SAST recording, including aircraft without runway events. If there are no clips, look in the airport replay panel. A partial recording covers only its own time range. Busiest hour uses distinct aircraft in each clock hour. Least common types are relative to this recording.

Choose a collection for up to ten supported movements across the recording. These buttons ignore search filters. Use **Highlights** instead to work within your current filters. A warning flags conflicting identities and keeps them out of automatic collections. The **International** playlist requires a known foreign endpoint. A retained movement can match a unique timetable flight within 90 minutes. **International operator** uses the identified airline and makes no claim about its route.

## New controls in 0.35.0

### Watch the next arrival

Choose **Automatic airport director** on the radar, then open the gear beside **■ Director**. Pick Balanced, Arrivals, Departures, Wide-bodies or Favourites. Choose 12, 22, 45 or 90 seconds per flight. A final approach can stay longer. The line below the controls shows upcoming aircraft, an arrival estimate when available or a reason for waiting. The queue changes with each report.

**Show recorded highlights during quiet periods** is off by default. When enabled, it plays short side views from today’s supported airport recordings in SAST. The map stays live. A suitable live report takes priority. This reads local history and leaves the radar polling interval unchanged. Preferences are saved for your Home Assistant user and airport in this browser. Starting the director is still opt-in.

### Understand an estimated approach

Use **Follow → Illustrate final** with Auto zoom and the runway layer. The director enables this for its selections. Beyond 8 km, an illustration requires two consistent inbound reports, a runway hint, a plausible height above the field, close alignment and a steady descent. It can start up to 16 km from the runway threshold. A hollow marker shows estimated progress towards the runway threshold. The aircraft symbol stays at the reported fix. A missed report on a supported final may trigger a short illustrated landing. New reports replace the estimate. A gap, go-around or conflicting data can suppress it.

**Show instruments** adds a flight-path display calculated from vertical rate and ground speed. Actual pitch and bank are unavailable. The arrows show vertical speed and airport wind relative to the reported track when available. On an aligned approach the bars show lateral offset and height relative to a geometric 3° line passing 50 ft above the threshold, using airport elevation. This is a hobby display. Never use it for navigation.

### Watch a movement in detail

In **Airport replay**, choose a runway clip, then **Large side view**. **Slow motion** runs the rotation or touchdown portion at one third of the selected speed and keeps the camera, aircraft and progress slider together. The illustration uses estimated daylight for edge lights and recorded visibility below 8 km for haze. A slow, off-centre ground report near the far end of a runway can support an illustrated turn off the strip. No exit is inferred from contact loss alone.

### Check a type or review your spotting day

Select a registered live aircraft outside Follow, then choose **Correct type**. Enter a two to four character ICAO aircraft type such as B738. Use **Local type → Use reported type** to undo it. The last 200 corrections stay in this browser for your Home Assistant user. Home Assistant retains the original reports. The card can flag a conflicting type, registration or earlier speed during a visit even after the aircraft slows.

The spotting logbook counts distinct aircraft by visit start date in SAST. First sightings and personal bests use the retained logbook. Highlight selection favours a mix of aircraft, airlines and directions. The international filter can use a unique matched timetable endpoint even after the flight leaves the board. A callsign alone cannot establish a route.

After a HACS update restart Home Assistant and reload the dashboard. On future updates, an idle dedicated airport tab can retry its refresh when it becomes visible. Active Follow, replay, director and fullscreen sessions are protected.

## New controls in 0.34.0

### Watch the airport hands-free

Choose **Automatic airport director** beside Layers on the live radar. This is an opt-in mode for the current session. It uses existing radar reports and local history. Favourites and heavy aircraft have priority within the rotation. Approaches and departures rotate every 22 seconds by default. A final approach takes precedence and stays on screen until the report changes or expires. When nothing qualifies, the director shows the airport overview. Use **■ Director** or the same toolbar button to stop.

The director enables **Illustrate final** for its automatic selections. If radar contact ends on a supported descending final, the illustration runs for about ten seconds before selection resumes. Gaps, conflicting readings and go-arounds can prevent the illustration. The last observed report remains the source of the instruments. Motion, lights, gear and touchdown are artistic estimates for hobby viewing.

### Arrange Follow and replay

In fullscreen the flight panel sits beside or below the radar. Drag **Move** or focus it and use the arrow keys. Double-click it or press Home to restore automatic placement. Live and replay positions are separate. The camera angle is saved per Home Assistant user and airport in this browser. Choose **Large side view** while watching a movement to enlarge the runway animation. Reduced motion still applies.

**Show instruments** opens graphical altitude, ground speed and vertical speed readings. Dial limits are 45,000 ft, 600 kt and ±4,000 ft/min. Read the numbers for exact reported values. On suitable approaches, the card estimates track difference and lateral offset from the runway centreline. The progress bar covers the final 16 km along that line. Headwind or tailwind and crosswind use the airport METAR at the report time, up to 90 minutes old. Variable wind or missing reports leave components unavailable.

### Personalise runway clips

In **Runways → Replay airport → Runway clips**, expand **Spotting playlists & bookmarks**. Topics narrow the current replay and filters. **Today** ranks the current SAST day’s movements by spotting interest. **Best approaches** and **Best departures** require matched or strongly estimated runway evidence. Use the Landings or Takeoffs filter with **International** to separate them. International needs a known foreign endpoint or a unique matching timetable observation. Coverage depends on the source. Unknown routes stay unclassified.

**Rare type** means one aircraft address for that type across this airport’s retained history. **First sighting** means the earliest retained visit for a registration. Both can change when history expires. **Favourites** uses your saved flights and registrations. **Save airline** remembers one airline in this browser for the current user and airport. Save a blank value to clear it.

During a clip, select **Bookmark** to pause and save that moment. Open the same recording and choose a timestamp in the playlists section to return to it. **Remove bookmark** deletes the current mark. The browser keeps the last 100 marks per user and airport. Bookmarks do not preserve expired recordings. If Chrome exits native fullscreen with the clips dialog open, the card closes the dialog and keeps the wide layout. Escape again or select **Exit fullscreen** to return.

## New controls in 0.33.0

### Watch highlights or build a playlist

Open **Runways → Replay airport → Runway clips**. Choose a flight, airline, type, registration or runway. **On-map only** keeps movements with a usable runway path. The confidence button cycles through the evidence levels described below. The counts show how many clips have an on-map path and how many use the side view alone.

**Watch matches** plays the filtered list in the displayed order. **Highlights** ranks on-map movements with a matched runway hint or strong estimate by spotting interest and plays up to ten in time order. If none qualify, the button is disabled. **Save filters** remembers one combination for this Home Assistant user and airport in this browser. **Clear filters** deletes that preference. **Loop** repeats the current sequence.

### Control the camera and timing

Use the button beside **Camera** to change the angle. **Track** follows the illustrated aircraft, **Fixed** holds the runway in view, and **Overview** shows a wider area and a small north-up radar. The gold marker shows the illustration. Other dots represent recorded positions. Switch **Camera** off to keep the normal radar range. Manual zoom takes precedence for the current scan.

Pause to inspect a movement. Within a playlist, drag **Movement progress** to a phase or use the arrow keys on the slider. Seeking pauses playback. Press **Play** to continue. The speed button cycles through 1×, 2×, 0.25× and 0.5×. The next flight appears below the controls. **All scans** returns to the recording. **Go live** returns to current traffic.

The phase and percentage describe the animation. The time, altitude and speed readings belong to recorded reports. The camera is a rendered map view. Runway use, rotation, touchdown, shadows and gear motion are illustrative. They do not confirm an arrival or change the logbook, analytics or GPX exports.

### Follow an arrival

Keep **Auto zoom** and the runway layer enabled. On a supported, descending final, Follow frames the last observed aircraft position and the runway together. Manual zoom takes control back. If contact is lost, **Illustrate final** can show a possible landing. It is optional and mutually exclusive with automatic track replay. A gap, conflicting reading, manoeuvre or poor alignment can prevent the illustration. A fresh report restores tracking. The flight summary offers **Replay track** when at least two reports are available.

### Read identity warnings

Identity confidence describes the available information. The card compares reported aircraft type with ground speed and vertical rate and checks registration-like callsigns. An inconsistency shows a low-confidence warning and a generic marker while retaining the reported data. These checks cannot establish the true aircraft model. The history list checks the latest report, and replay checks each report individually.

## New controls in 0.32.0

### Watch a sequence of runway movements

1. Open **Runways → Replay airport**. Choose **Play** for the complete recording or open **Runway clips** to skip straight to movements.
2. Choose **Takeoffs**, **Landings** or **All**. Search by callsign, registration, aircraft type or airline. Enter a runway such as **01** or type **unknown** for movements with no match.
3. Use **Previous**, **Next** and **Play again** to preview side views. **Show recorded scan** opens the actual report. **Watch matches** starts at the first match and skips the time between movements. Turn on **Loop** to keep watching.
4. In the replay panel, amber ticks mark departures and mint ticks mark landings, including estimates. Select a tick to cue a movement and press **Play**. Use the arrows beside **Runway clips** to reach movements that share a marker. **All scans** returns to the timeline. **Go live** ends replay.

**Camera** follows illustrated runway movements automatically, then returns to your previous range. Switch it off for a fixed view. Manual zoom overrides the camera for the current scan. The zoom multiplier resets the range without ending replay or Follow. On a phone, try fullscreen in portrait. Reduced motion keeps playback on the recorded snapshots and disables the moving camera.

### Read the evidence

**Matched** means a runway hint was stored with the report. It is still an estimate. For missing hints, the card checks runway alignment and descent or climb, using earlier positions, changes in altitude, recent aligned traffic and archived wind when available. **Tentative** and **Strong estimate** describe this supporting evidence. Wind alone cannot select a runway. Ambiguous matches remain **Unresolved**. Clips without a usable runway path show a schematic side view only.

The side view illustrates a typical roll, rotation, flare and gear movement. The aircraft profile depends on the reported type. Speeds, runway use, exact touchdown and lift-off positions in the animation are illustrative. Times and instrument values come from recorded reports. Illustrations never add reports to history, statistics or GPX.

### Continue a lost final in Follow

Enable **Illustrate final** while following a flight. It starts off and shares the contact-loss action with **Auto replay**. Choosing one turns the other off. If contact is lost during a reliable, descending final close to a matched runway, an amber illustration shows a possible landing. The last observed position stays on the map. A countdown appears while the estimated touchdown time is ahead. A passed estimate does not confirm arrival.

Follow keeps listening for the same aircraft during its normal contact window. A new valid report replaces the illustration. Use the flight summary and replay controls to review the recorded track. This feature makes no additional radar requests. It is for hobby viewing only.

## New controls in 0.31.0

### See aircraft move during replay

1. Open **Runways** or **Activity** and choose a date. Pick an hour or keep the full day.
2. Select **Replay airport** and press **Play**. **Illustrate** starts on. Use the speed control to slow the animation.
3. Look for an amber aircraft moving along the runway and a side view labelled **Illustration**. The side view magnifies the landing roll or takeoff so you can see it even at the full radar range.
4. Open **Runway clips** to choose a recorded or estimated movement, replay its illustration or jump to the associated report. Clips can include the first or last scan of the recording. An unknown runway gets a schematic only.

The app connects nearby, reliable, consecutive reports for each aircraft. It leaves coverage gaps blank. Where a ground transition or a classified landing has supporting runway evidence, the animation follows the estimated runway centreline. Without that evidence, a disappearing aircraft simply fades. A lost signal alone never creates a landing. Multiple movements grouped in one scan can play in sequence for readability. This sequence, the roll speed, the exact runway position and the moment the aircraft leaves or touches the ground are illustrative.

Times, instrument readings, counts, saved tracks and GPX use the recorded data. Pausing or stepping returns to a recorded scan. Turn **Illustrate** off for snapshots only. Reduced motion disables moving aircraft illustrations.

### Follow and earlier scans

**Estimated position** adds a hollow marker and a widening wedge for increasing uncertainty. It does not represent a measured probability. The final approach readout uses the aircraft’s reported descent rate and ground speed. A possible go-around or touch-and-go is an estimate and can be selected in the flight profile.

**Early scans** is optional. An administrator following a reliable descending or approaching aircraft can request up to three earlier scans per activation. This requires one configured free radar at the default 210-second interval. Quick views, paid feeds, replay and hidden dashboards do not request these scans. A check starts 90 seconds after the previous radar update and stops when the next regular update is close. An accepted scan consumes the shared free allowance. The server checks provider pauses, reserves the remaining scheduled polls plus 12 requests and enforces a shared 90-second cooldown. If there is insufficient allowance, regular updates continue.

### Runways and weather

The runway diagram illustrates directions for the selected day. Percentages use matched approaches plus matched departures, including approaches without a confirmed landing. The hourly bars use recorded arrival and departure events. Select an hour to set the replay range. When wind direction varies, the runway rows show a crosswind range across that sector at the reported wind speed.

Open **Airport forecast → Show trends** for visibility and low cloud coverage. **Runway wind history & forecast accuracy** shows the lowest reported cloud base in feet above the airport when available, alongside visibility observations. Cloud coverage and cloud base measure different things. The projected track weather uses the existing model grid. No additional weather feed is required.

### Spotting and fullscreen

**Spotting** shows the last 28 days of first sightings in the retained collection, visit leaders and milestones. Under **Rare aircraft alerts**, choose a maximum of one to five distinct local aircraft of a type. Select **Apply rare alerts** with the device set to Off to update the gallery without enabling notifications.

Enter fullscreen and select **View** to switch layouts, hide panels, enable five-second control hiding, or select **Map only**. Move the pointer or press a key to restore idle controls. **Show controls** leaves map-only mode. On wider screens the two sliders resize the weather and instrument panels for the current view.

## New controls in 0.30.0

### Runway operations

Open **Runways** from the toolbar or select the live runway estimate below the map. The date picker uses South African time. For today, the top strip lists aircraft on aligned approaches and matched departures in the last 20 minutes. The north-up diagram shows the selected day’s inbound and outbound directions. Current weather appears only for today when a recent steady wind is available.

Select a landing total, runway end or recent movement to open its supporting flights. The landing totals cover the airport, including flights without a reliable runway match. The individual runway rows cover only matched tracks. Only ground-confirmed arrivals count as confirmed. A wind component describes conditions on that heading and cannot establish runway use. The latest 30 matched events are available below the diagram.

<img src="runway-operations.png" alt="Sample Cape Town runway usage with a current approach, separate landing totals and observed wind components" width="540">

### Follow and approach replay

Choose an aircraft and select **Follow → Focus on Follow** for a larger instrument view. **Show flight board** brings the list back. **Estimated position** is off by default. Turning it on adds a hollow marker and elapsed time while keeping the last observed aircraft visible. The estimate assumes constant ground speed and track and expires within 60 seconds, or 30 seconds after a substantial heading change. Missing, uncertain, ground and stale reports can suppress it. Estimates stay out of recorded history, statistics and GPX.

In **Charts**, select a point on the approach profile to replay the recorded altitude and straight-line distance to the estimated threshold. The chart uses nearby reliable reports within 40 km and appears when there is enough data. Altitude is as reported. Missing legs break the line. Select a landing or departure marker to jump to the recorded event. Sparse radar reports can miss a turn, an approach or a touchdown.

![Illustrative Focus view with observed aircraft and separate projected marker](follow-estimate.png)

### Weather playback and verification

Open **Airport forecast → Play rain & clouds** to animate hourly model estimates from the selected forecast hour. Pause using the same control or the weather timeline. Select a time in **Crosswind trend** to update the comparison, forecast selection and map together. The bars use a common scale for headwind and crosswind. Negative headwind is a tailwind. The observed station block keeps its own timestamp.

Under **Radar layers and colour key → Airport hazards**, choose a runway crosswind warning threshold or Off. It defaults to 15 kt and applies to the dashboard only. Warnings identify the affected runway pair because reciprocal ends have the same crosswind magnitude.

**Runway wind history & forecast accuracy** shows daily mean absolute wind speed and temperature errors. Each column uses SAST and shows how many forecast hours matched observations. The two measures have independent scales. A dash means no match for that measurement. With saved history enabled, the integration retains up to seven days of hourly error values separately from raw reports, even with one-day flight history. Memory-only mode stays limited to the short session. Only forecasts loaded before their target hour qualify.

### Spotting gallery and alerts

Select **Spotting** at a configured airport to open your private gallery. Collection starts off. Choose **Start collecting** to use future radar scans. Totals cover today, the week from Monday and the current month in SAST. New means first seen in the retained collection. Returning aircraft have at least two visits and were seen in that period. An aircraft can appear in both counts.

With collection running, open **Rare aircraft alerts**, select your own Home Assistant Companion device and choose **Apply rare alerts**. The first reliable scan sets a baseline without sending a notification. Subsequent scans group newly collected aircraft within the chosen local rarity limit (one airframe of their type by default) into one alert per scan. This is a local count and can reflect limited coverage. Select Off and apply to stop alerts. Pausing collection also turns them off. Existing favourites, type alerts and manual sightings remain independent.

<img src="spotting-gallery.png" alt="Illustrative private gallery with period totals, airline and type filters, and returning aircraft" width="385">

### Saved layouts

Use **Appearance and layout → Saved layout** to choose Radar, Follow, Weather or Spotting. Each remembers its own panel sizes, density, totals and Follow preference in this browser. Theme and radar colours are shared across the four layouts. The presets adjust the layout without enabling notifications, collection or weather feeds. **Use card settings** resets the saved arrangements.

On a desktop, drag the divider beside the radar or the horizontal divider below the flight board while following. You can also focus a divider and use the arrow keys. Minimum sizes keep the controls accessible. Narrow screens retain the stacked layout.

## New controls in 0.29.0

### Read the runway estimate

With runways enabled, look below the live radar for an estimated runway end. Each aircraft contributes one vote from a recent matched movement (under 20 minutes) or a current aligned approach (under six minutes). The card needs a majority and hides the estimate during replay. Enable runway extensions to see the approach corridor. Tap the estimate for **Activity**.

The selected day shows approaches, confirmed arrivals, unconfirmed landing estimates and departures by estimated runway end. Tap a row to review the supporting flights. Repeated approaches and successive alignments can suggest a change of direction. Missing coverage and parallel runways can make these estimates incomplete. Only movements with a runway match appear in the runway breakdown. Use these estimates for hobby tracking only.

### Explore a flight

![Cape Town radar, estimated runway 01 and a three-line flight profile](follow-profile.png)

*Sample data with Focus on Follow and a 72 vh Follow height.*

In **Follow**, open **Charts** and **Flight profile**. Select a point or a phase to replay it. The three lines share time, with separate scales for altitude, ground speed and vertical speed. Breaks indicate missing data. On a close, aligned approach the threshold estimate assumes the reported speed and direction continue. A delayed report or a turn can change it. Replay calculates the interval from the recorded report.

Stop tracking to see a summary. Recorded segments and straight-line estimates across gaps are shown separately. Expand the summary, replay a multi-point flight or export GPX before starting another session. The just-ended summary lives in this card session. Flight history keeps its existing retention rules.

### Compare weather

Open **Radar layers and colour key** and select **Wind streamlines**. Choosing particles switches off streamlines and vice versa. Reduced motion uses static arrows. With **Airport hazards** enabled, set wind, visibility and storm thresholds. Select **Remember** to keep the preferences for this airport. The settings affect the station banner and hourly forecast warnings. Home Assistant automation thresholds stay independent.

Open **Airport forecast** to compare runway headwind and crosswind. Negative headwind indicates a tailwind. Select **Runway wind history & forecast accuracy** for wind and temperature errors. Open a forecast before the hour and allow time for a matching airport report in the first half hour and the next grid refresh. Lower errors indicate closer forecasts. Follow can show weather changes when the track includes comparable reports.

### Build a private spotting collection

Go to **Aircraft → Automatic spotting → Start collecting** at the selected airport. Collection is off by default. Once enabled, Home Assistant records reliable new radar sightings even when the card is closed. It uses the existing scan schedule, saves no coordinates in the collection and leaves alerts off unless you opt in. Each user keeps up to 1,000 recently seen aircraft per airport. A gap of at least 30 minutes starts another visit.

Filter by manufacturer, airline, type or highlights. New visitors and best days use first sightings in the retained collection and South African dates. Rare means one aircraft of that type in retained local radar history. **Pause collection** keeps discoveries. **Manage collection** lets you clear this airport’s discoveries and stop collection. Favourites and manual sightings stay separate.

### Adjust your workspace

Use **Appearance and layout** to adjust radar width, board height, Follow height and forecast height. Heights use a percentage of the viewport (vh). Desktop panels reserve space for essential controls. Select **Focus on Follow** to hide the desktop board during tracking. Fold individual instruments to reduce scrolling. The layout is remembered in this browser for your user and card entity. **Use card settings** restores the configured defaults.

On the dedicated airport dashboard, a visible, idle card can offer a timed reconnect if radar updates stop for over ten minutes. Interaction cancels the pending reload. Recovery is rate-limited and disabled during Follow, fullscreen and open dialogs.

## New controls in 0.28.0

[Appearance panel](display28.png) · [Spotting gallery](collection28.png) · Both examples use simulated traffic.

**Appearance and layout.** Select the sliders beside the bell. Choose **Compact**, **Standard** or **Detailed** and adjust the radar/list split on desktop. Switch between the native Home Assistant theme, Midnight, Light and Dark. **HA sunrise / sunset** uses the HA location’s `sun.sun` state and falls back to the display theme if unavailable. Display choices are local to this browser, user and card entity. **Use card settings** resets them. Hide traffic totals for the current view. The expanded forecast and Follow panel scroll separately on desktop. In fullscreen, select **Show instruments**.

**Runway and movement evidence.** An estimated runway uses heading and lateral distance from a runway centreline. Close matches to parallel runways are omitted. Two descending, aligned approach reports ending very low near the field followed by signal loss may show **Probable landing**. Weaker final evidence may show **Possible landing**. Neither increments arrivals. Ground confirmation still requires a qualifying approach and a subsequent nearby ground report. A climb along the runway after a low approach can indicate a go-around. An intervening ground report supports a possible touch-and-go. Check the sampled reports in Activity. Sparse coverage can miss movements. These estimates cannot establish runway clearance or pilot intentions.

**Follow and replay.** In single-flight replay, show the full path and select a dot to move both instrument charts. Between-report vertical speed uses two reliable consecutive airborne readings. A possible holding pattern shows a north-up sketch of the sampled turn. Session time starts when Follow starts. Report span can include earlier retained positions. The estimated coverage exit assumes constant course and speed. **Export GPX** saves the full selected track to this device, omitting uncertain points and breaking segments at gaps. Positions are reconstructed from radar offsets. Elevation is reported altitude converted to metres, omitted on the ground. Review location data before sharing. Stopping Follow or reaching the tracking timeout shows a dismissible summary.

**Weather.** The animated dashes show airflow across the runway diagram. The arrow remains available with reduced motion. Hourly changes are graded by size and newly detected risks. A trace below 0.5 mm alone is minor. Precipitation amount covers the preceding hour and probability is shown separately. With a model layer enabled, individual replay offers up to eight selectable surface weather estimates along the recorded track where the grid covers the time and location.

Open **Airport forecast → Runway wind history & forecast accuracy** for the most recent eight local wind reports with one reference end per runway. For a configured airport with weather access, the first available next-hour forecast loaded during the preceding hour is saved. Wind speed and temperature are compared separately with the first available METAR from the target time through 30 minutes later. The mean absolute error averages the size of the differences. Counts can differ if fields are missing. Raw reports follow flight history retention. The weekly chart keeps up to seven days of error measurements when persistence is enabled. No older forecasts are backfilled, and no extra polling is needed.

**Spotting.** Open **★ Aircraft → My collection** after logging a sighting. Rankings count merged visits. A type is new for 24 hours after the first logged visit. A rarity highlight means a single aircraft of that type in the configured airport’s retained radar history. Model examples and searches open Wikimedia Commons on request. Photographs are illustrative and the source page gives the author and reuse terms. Registration and private notes are excluded from the search.

**First-time type alerts** are off by default. Select your own connected Companion App device and choose **Apply alerts** at a configured airport. Retained reliable types form the initial list. If empty, the first reliable scan establishes it silently. New type codes are grouped per scan, up to 4,096 remembered codes per user and airport. Turning the alert off clears that list. These alerts run in HA with the dashboard closed.

## New controls in 0.27.0

### Appearance and map colours

The default **Follow Home Assistant** uses your profile’s active theme, including changes between light and dark. For the original navy and mint colours, select **Midnight**. **Light** and **Dark** use fixed palettes. Set the default under **Edit card → Appearance**. In YAML, `appearance` accepts `ha`, `midnight`, `light` or `dark`.

Open **Radar layers and colour key** on the map to override this on one browser. The selection is stored locally per HA user, airport entity and card theme settings. **Use card settings** clears that override. **Radar map** has a separate `radar_theme` option. Automatic (`auto`) follows the chosen appearance. Use `day` or `night` to keep the same terrain contrast when the rest of the dashboard changes.

[Home Assistant light example](ha27.png) · [Midnight example](midnight27.png) · Both use sample flights.

### Follow and replay

Read **Report span** as the time from the first retained point to the selected report. **Observed** excludes gaps and uncertain segments. **Airborne** counts only those segments with airborne reports at both ends. These figures cover the retained track and can be shorter than the actual flight. Distance uses straight segments between reliable reports. Hovering, sparse reports and turns can affect the estimates.

Tap either graph or use the arrow keys to select a report. Shading indicates missing or uncertain data. A short gap can occur when HA restores a track after a restart. Smooth replay marks estimated motion and skips interpolation across broken segments. Estimated climb, descent, cruise and possible holding describe sampled movement. A loop does not establish an ATC instruction. The airport METAR shows its age at the selected report, with weather and sky fields when available.

[Example of shaded gaps and observed time](follow27.png)

### Activity comparisons

**Weekly patterns** lists the leading hours by mean traffic, the number of sampled days, and returning registrations with at least 30 minutes between visits. Select a returning aircraft to see its flights. Possible landings have their own history link and do not increase ground-confirmed arrivals.

Day and week comparisons count each aircraft once per hour. They use only matching SAST hours with observations in both periods and stop at the same time of day. The two totals and the change include airline and type breakdowns. Check coverage before comparing partial hours. Today’s coverage uses both elapsed time and the whole 24-hour day. Choose **14 days · Compare weeks** to begin retaining enough data for two full weeks. The comparison appears as soon as matching hours exist.

### Weather and sightings

Select an hour under **Crosswind trend** to update the north-up runway sketch. The arrow shows airflow. The component arrows show airflow relative to each runway end. Observations with a variable wind sector have no preferred end. Visibility changes appear when crossing 1, 3, 5 or 10 km. **Current model agreement** compares recent station and model samples. It cannot establish future forecast accuracy or indicate runway use. For hobby display only.

Aircraft drawings illustrate the class, with the model name shown separately. **First visit** refers only to retained local history. A locally rare type has one aircraft among at least 20 identified by type in the local sample.

From **Flight history**, use the star beside a retained flight, check the registration and callsign and select **Spotted once**. You can also save from its individual replay or a live aircraft when that exact position is in history. This imports reliable positions into your personal logbook without a favourite or alerts. An overlapping visit is flagged. Future visits require another manual save or a favourite. Manual sightings are grouped by identifier, with up to 100 identifiers and 100 visits per identifier. The logbook shows returning aircraft and your next collection milestone. Open a visit for replay while its track remains available at the selected airport.

[Runway diagram](weather27.png) · [Spotted once](spot27.png) · Both use sample data.

## New controls in 0.26.0

### Start Follow with earlier reports

Choose an aircraft and press **Follow**. The card looks up its latest retained flight at this airport. It joins the earlier positions only when the radar identifier, position and observation time match and the registrations agree where available. Up to 120 reports fit in the session. If a match is unavailable, Follow begins with the live reading. The timer measures your Follow session, while the timeline spans the available reports.

![Follow showing earlier positions, one live report and a coverage gap](follow26.png)

The chart shows the change since the previous reading. Instant vertical speed describes the latest sample. They can point in opposite directions after a climb or descent between polls. Gaps break the trail. **Predictions** shows a position estimate for up to 60 seconds, reduced to 30 after a turn. A coverage exit is a separate estimate assuming the same course and speed. Treat a single report as low confidence.

### Find the flights behind a ranking

Under **Activity**, compare the selected SAST day and the day before, including their peak hours. Stripes indicate missing hours. A low flat bar means a radar update arrived with no confirmed aircraft. The seven-day indicator counts days with observations and lists partial days separately. Select **Weekly patterns**, then choose a ranked airline, type or registration. Flight history lists matching retained tracks in the week ending on the selected date. One flight can contribute to several aircraft-hours. Use **Clear filter** to search all retained tracks.

### Inspect runway winds and recorded weather

Open **Airport forecast → Crosswind trend**. Select a point or hour below either line to compare all runway ends at that hour. A gap means a model sample is missing. The table uses model surface wind. The observed comparison uses the latest eligible METAR. L and R indicate wind from the left or right when facing that runway heading. Runway use is unknown. These estimates are for hobby use only.

![Interactive crosswind trends and runway components](weather26.png)

Change buttons include gust changes of at least 8 kt or crossings of 30 kt, and visibility changes of at least 5 km or crossings of 5 km. When replaying a flight or an airport, check **Airport METAR** for observed wind, gusts, visibility and temperature. A new METAR can show changes since the previous report. The archive uses the latest observation at or before the playback time, up to 90 minutes old. Collection starts after upgrading at configured airports, using the same retention as flight history and existing weather polls. Quick view has no saved station archive. Historical regional layers still depend on provider availability.

### Identify and log visitors

Open the aircraft details. A registration lookup shows the first and last reliable report and visit count in local history at this airport. A 30-minute break starts a new visit. Aircraft type, family and engine labels come from an offline catalogue. A registration used as a callsign needs no airline match. If two registration-like identifiers differ, check both before saving.

Use **Flight history → ☆** at a configured airport. Tick **Add this retained sighting to my logbook** to include the selected track when saving a favourite. This skips uncertain fixes and merges overlapping visits without sending a retrospective alert. Leave the box clear to log future visits only. New favourites default to alerts off.

![Spotting logbook with visit filters and first and returning sightings](logbook26.png)

Open **★ Aircraft → Visit history** to combine a search with an airport, aircraft type or SAST date. Use **Clear filters** to reset. First and returning sightings refer to the retained logbook across configured airports. The collection totals and CSV include all visible visits even when the visit list is filtered.

## New controls in 0.25.0

### Follow and replay

In **Radar layers**, turn on **Predictions**, then follow an airborne aircraft. The hollow dot and widening halo show a short estimate for up to 60 seconds, or 30 after a turn. The aircraft icon remains on the observation. The amber diamond estimates the crossing of the configured radar circle at constant speed and track. At high zoom an arrow points towards an exit outside the view. Approaches, gaps, uncertain reports and recent sharp turns suppress the exit estimate. Coverage can end earlier or later. These graphics never create observations.

**Auto replay on contact loss** is off by default. Turn it on for a Follow session with at least two readings. When the aircraft disappears from a working feed, replay starts once. The dashboard still watches for a fresh matching report and returns to live tracking if one arrives during the watch. Use **Go live** to return sooner. Fullscreen users can find the switch under **Show instruments**. A single reading gets a compact summary until more data arrives.

### Profiles and weekly patterns

Expand a flight to see the matched aircraft family, engine configuration and registration country when known. These are catalogue matches. The operator flag comes from the callsign lookup. An airline and a registry can legitimately have different countries. Unidentified ground contacts can be vehicles.

Open **Activity → Weekly patterns** to compare the selected day and six preceding SAST dates. The retention label above the heatmap explains how far back the archive can reach. Missing hours are excluded. An observed hour with no aircraft contributes zero. A weekday average divides the sum of its hourly aircraft counts by its number of observed hours. Ties use the earliest hour. Coverage is estimated against a whole day, including the current unfinished day. Partial hours can undercount traffic.

The rankings count each aircraft once per observed hour, even if several reports or track segments exist. Shares use all aircraft-hours, including those without identified operators or types. Departure totals include inferred departures. Tap a weekday to inspect it.

![Illustrative weekly activity comparison](patterns25.png)

### Forecast changes

Open **Airport forecast**. Select a change to jump to its map hour. Diamond markers flag hourly changes in precipitation, storm risk onset, low cloud crossing 75%, surface wind changes of at least 8 kt, or a direction change of at least 45° when both winds are at least 5 kt. Missing hours break comparisons. **Crosswind trend** shows absolute modelled crosswind for each runway axis over the selected horizon. Actual runway use is unknown.

Grid shift compares the weighted centres of modelled precipitation and low cloud above 50% between successive complete grids. Small shifts under a quarter of a cell are labelled as little change. Growth and decay can shift the centre too. In Follow with a model layer on, the short projected path can show intermediate conditions when it crosses cells. All estimates are for hobby use only.

![Illustrative weather changes and crosswind trends](weather25.png)

### My collection

Use the star beside a history row, or select a recorded aircraft during replay and choose **Save**. Add an optional private note of up to 280 characters. **★ Aircraft → Visit history** searches registration, callsign, aircraft type, airline, airport and month. Monthly totals use visit start times in SAST. **First sighting** means the earliest visit for that aircraft in your retained collection. Saving a favourite starts logging future visits at configured airports. Older visits may lack an airline.

Use **Replay** or **View position** when the matching observation is still in the current airport’s history. Switch to the matching configured airport to inspect visits elsewhere. If multiple retained tracks overlap a visit, the most recent matching one is linked. Notes stay out of CSV exports and routine badge updates. Removing a favourite also clears its notes and visits.

<img src="logbook25.png" width="455" alt="Illustrative visit search, monthly counts and replay">

## Using the card

![Radar controls and flight selection](radar.png)

*Illustrative Cape Town traffic. The controls work with the free sources.*

The header shows how long ago Home Assistant refreshed radar and when the next poll is expected. This countdown runs in your browser. **Overdue** means the expected refresh is more than 15 seconds late. Each aircraft can have an older position time. Open the flight strip to check it.

**Search** filters the current flight list and radar. Try a flight number, callsign, registration, airline, aircraft type or model name, airport code or city. For example, `Dreamliner` finds recognised 787 variants. Spaces, hyphens and capitalisation do not matter. Airline and route matches depend on available data. The search stays active across tabs. Tap **×** to clear it. Summary counts still describe the whole area.

### Identify an aircraft

Expand a live aircraft’s details to see a type silhouette, manufacturer and model where recognised. The airline badge and flag identify the inferred operator and its home country. The flag does not indicate the aircraft’s registration country. A missing type or operator is explained in the profile. Select **Sightings here** for the same registration at the current airport, including its present track. The search ignores spaces, punctuation and letter case.

![Illustrative Boeing 787 profile with operator flag and registration history shortcut](profile24.png)

Select a marker or traffic row and open the flight strip. The card looks up model names locally, for example `B789` becomes **Boeing 787-9 Dreamliner**. A code can refer to a family of aircraft. An unfamiliar code remains visible. An incomplete callsign such as `N` falls back to the registration when available. Flight alerts keep the original identifiers.

The expanded panel shows the recognised airline, its home-country flag and logo, plus the route when the provider supplies one or the timetable has a unique matching flight. The arrow on the map points along the reported **ground track**, which can differ from the direction the nose points. A ring with a dot means the track is unknown. Zero degrees is a valid northbound track.

**Position time** is the time of the aircraft report. The age beside it updates every second. Altitude and speed changes compare two recent reports of the same aircraft while this card remains open. A down arrow with 350 ft means 350 ft lower since the previous report. Vertical speed is shown separately in feet per minute. Changes disappear after contact loss, a long gap or an uncertain report. They work with trails disabled.

**Last seen** shows the latest reported position of a missing airborne aircraft. Select its row for a grey marker with a dashed ring. A returning report replaces it automatically. Up to 25 missing tracks from the map area are kept in memory for 15 minutes from observation, prioritising approaches. They clear on integration reload or restart. They never add to live counts, trigger alerts, generate ETAs or confirm landings. Arrivals and its timetable can also show these recent approaches separately from the scheduled services. Flight watches require a current aircraft or eligible timetable entry.

| Control | Action |
| --- | --- |
| **Airborne**, **On ground**, **Overhead** | Filter the map and the traffic list. Counts refer to the configured circles, independent of zoom. |
| **Calc. ETA** | Open the live arrivals list. The displayed time belongs to the next qualifying approach. Once a calculated ETA passes, **Awaiting update** replaces the expired time until another observation arrives. The selected flight can have a different ETA. |
| **−**, **1×**, **+** | Adjust the local zoom from 1× to 8×. The mouse wheel zooms around the pointer. Drag the map to pan. Tap the multiplier to reset zoom while keeping Follow or replay open. |
| **Follow** | Keep a live aircraft centred, adjust the zoom automatically and chart its reported altitude and speed. [Recover a lost track](#smart-aircraft-follow). |
| Layers | Toggle runway overlays, HA home, last seen rows, altitude labels, track lines and predictions. Changes last for the current view unless you opt to remember weather layers. Use the card editor to save defaults. |
| Fullscreen | Enlarge the radar. The selected aircraft’s model, available route, position age and basic flight data stay on screen. Tap the same button to exit. Some embedded browsers can only expand within the dashboard. |
| **All traffic** | Select commercial, private / light, helicopters, approaching, departing, watched, uncertain or last seen. Tap the **Uncertain** count beside the selector to isolate those reports. Search works inside the selection. **Last seen** plots all matching historical positions and turns history back on. |
| Tag symbol | Hide or show callsigns. The selected aircraft keeps priority when labels overlap. |
| Corner brackets | Put the radar above the flight list. Tap again to restore the default layout. |
| Flight strip | Show the aircraft profile, track in degrees and compass points, changes since the previous report and position time. A dash means a field was missing. |
| Weather strip | Show or hide the original METAR airport weather report. |
| **Traffic**, **Arrivals**, **Departures** | Switch lists. Select an active movement to locate its aircraft. The Traffic tab clears map filters. |

On narrow cards the list sits below the radar. For a tablet or desktop, allow more than 755 pixels of card width to see both panels side by side. Use **Tab** to move between interactive controls and **Enter** or **Space** to activate a focused aircraft.

<p align="center">
  <img src="mobile.png" width="300" alt="Phone radar and traffic list">
  <img src="details.png" width="300" alt="Expanded aircraft details and METAR on a phone">
</p>

### Flight history

The list refreshes when the radar receives a new batch. The search, focus and scroll position are preserved. Existing rows keep their positions, new tracks appear at the end and expired tracks become unavailable. Reopen the list to sort by most recent report. Select **Full path** in the playback controls to fit the entire recording. In fullscreen the controls sit beside or below the route to keep the last position visible. Start and End mark the first and last observations, which can be well away from takeoff and landing. Dashed lines show the sampled route. Gaps and uncertain positions interrupt the line. Tap **Full path** again to centre on the current sample.

Open **Flight history** for the airport on the card. Choose a date in South African Standard Time (SAST) or search by callsign, flight number, registration or aircraft type and choose a row. A single observation opens as a still position. With two or more observations you can play the recorded track even after the aircraft has left coverage. **Go live** returns to the live map and resumes any still-valid Follow session.

<img src="history16.png" width="340" alt="Recent aircraft, registration, recorded time range and report count">

Configured airports collect reports even with the dashboard closed. Quick view keeps a separate airport-centred history from reports requested by viewers. Records are shared with authorised viewers of the corresponding radar. Opening history uses the HA connection and makes no additional provider requests.

Go to **Settings → Devices & services → HA Airport Traffic ZA → Configure → Flight history retention**. Each configured airport defaults to **24 hours**. Select **7 days** for one week, **14 days · Compare weeks** for two weeks or **2 hours · Memory only** to delete the saved archive and stop writing new tracks to disk. Quick view always uses memory. Changing the radar centre or radius resets the archive. Removing an airport deletes its saved history.

Saved history includes aircraft identifiers, times, positions relative to the radar centre and readings. Home Assistant stores it locally in private integration storage, separate from Recorder and the Follow timeline in your tab. Protect backups that may contain this data. Saves are batched for up to a minute, so an abrupt shutdown can lose recent reports. After a restart the first new segment of a resumed track shows a gap.

The saved archive holds up to 2,000 tracks, 120 positions per track and 16,000 positions in total per airport. The optional 14-day setting raises the limits to 4,000 tracks and 32,000 positions per airport, keeping the same per-track limit. Old tracks can drop out earlier at busy airports. In memory only, the limits are 100 tracks and 60 positions per track. History begins with available reports and cannot backfill earlier flights.

### Favourite aircraft

Open **★ Aircraft** or tap **☆ Save** in the aircraft details. Choose **Registration** to recognise one airframe across flights, or **Flight number or callsign** to follow a service even when the aircraft changes. Save up to 50 favourites per Home Assistant account. Home Assistant stores this list privately and separately from your browser’s airport pins and single-flight watches.

Look for highlighted matches on the radar. **Recent sightings** lists up to ten retained tracks per favourite from configured airports you can view and the current Quick view. Tap a sighting for the current airport to find its track in history. Switch airports first to inspect a different airport’s recording.

<img src="logbook24.png" width="360" alt="Illustrative logbook with two visits by the same favourite at Cape Town and Johannesburg">

**Notify on sighting** defaults to **Off**. Select your Companion App phone and save to receive alerts even when the dashboard is closed. Each configured airport can alert again after 30 minutes without a sighting. Quick view highlights matches without sending alerts. Use **Edit** to turn notifications off or **Remove** to delete the favourite. When the favourite has logged visits, confirm **Remove & clear visits** to remove both.

### Spotting logbook

Open **★ Aircraft** after saving a favourite. From the next radar update, Home Assistant logs new, reliable sightings at configured airports you can read, including when the dashboard is closed and notifications are off. Quick view is excluded. Earlier history is only added when you explicitly select a retained sighting. **Recent sightings** can still open retained history tracks.

A visit groups reports of the same aircraft at one airport less than 30 minutes apart. A longer gap can start a new visit even when an aircraft stayed parked. Totals count visits, which may include overflights. The log combines overlapping matches for the same aircraft and airport across your favourites. Check **Visit history** and choose **Show more** for older visits or **Export CSV** for all retained visits visible to your account. The file includes airport, identifier, registration, callsign, flight, type, first and last times in SAST and matched favourites.

Each favourite stores at most 100 visits, newest first, with no coordinates. Statistics cover this retained window. The logbook lives in private Home Assistant storage independently of the flight history retention setting, including when flight history uses memory only. Export visits before removing a favourite. Protect local backups and downloaded CSV files.

### Airport activity and replay

Compare today with yesterday and see the seven days ending on the selected date. An asterisk marks a partial day. A dash means no retained data. Check the first and last update, update count and long gaps before comparing days. From 0.23.0, coverage includes successful updates with no traffic. Older recordings can only show updates that captured aircraft. Choose **7 days** in [Flight history retention](#flight-history) to start building a week of data.

Tap a total, a movement count under **Arrivals and departures by hour**, an airline, aircraft type, frequent aircraft or a highest or fastest reading to open matching tracks in history. **Clear filter** returns to the full list.

Open **Activity** beside **Flight history**. Choose a SAST date. Each distinct aircraft counts once for the day and once in each hour when it reported. The chart uses the time of the radar update. The highest and fastest readings come from airborne aircraft. Uncertain reports are excluded from statistics. Arrivals require an approach followed by a ground report near the field. Departures include qualifying climbs. These counts depend on the retained observations and can miss movements between updates.

![Illustrative Cape Town activity, coverage, heatmap and airborne averages](activity24.png)

Open **Hourly heatmap** for up to seven days of hourly aircraft counts. On a phone, scroll sideways to see later hours. Zero means updates arrived with no reliable aircraft. A dot means no retained updates. Tap a positive count to choose that date and hour for replay. Brightness is scaled to the busiest hour shown.

The coverage percentage estimates how much of the full 24-hour SAST day was sampled. Each successful update accounts for up to one polling interval before it arrived. Overlaps count once and future hours contribute nothing. Changing polling intervals or expiring records can affect this estimate. Airborne averages use each reliable report that contains the relevant reading, so aircraft with more reports have more influence.

Tap a bar to select an hour, or open **Edit times** to set **From** and **Through** on one date. Both minutes are included. Select **Replay airport**. Each frame shows the retained positions from one radar update. With **Illustrate** enabled, aircraft move between reliable fixes and can fade out or complete an illustrated runway roll. Tap a marker or a name to pause and inspect a report. **Go live** restores the current radar. The live board keeps updating separately.

A mint trail indicates a climb, blue a descent and grey a level segment or unknown altitude. Gaps interrupt the trail. Select a plane to highlight its path and see altitude and speed changes between consecutive reports. Choose **Inspect** for that aircraft’s track within the selected interval. **Back to airport replay** returns to the same frame.

![Example airport replay showing the selected aircraft and its change in altitude and speed](replay23.png)

**Skip gaps** shortens each labelled coverage gap to a quarter second. Elapsed and remaining times measure the recorded interval. In an individual replay, amber diamonds mark altitude changes of at least 1,000 ft and turns of at least 30° between reliable consecutive airborne reports. Select the corresponding reading on the graph to view the change.

**Follow status.** Look for likely approach, final approach, confirmed on ground, taxiing and taking off. A low, descending final near the field followed by signal loss may show **Possible landing · Unconfirmed**. It never counts as an arrival by itself. **Likely left coverage** indicates an outward track near the edge. **Departed coverage** requires a newer position beyond the map radius, when the feed includes one. Use **Hide last report** to collapse lost-signal details.

**Track distance** sums straight segments between consecutive reliable observations. Missing or uncertain readings break the path. **Altitude change** compares the first and displayed observations. **Peak altitude** and **Top speed** use the readings up to the selected point. Actual distance and peaks between reports are unknown. Amber data checks highlight unusual speed or type combinations and registration-like callsigns that differ from the reported registration. These are hints and do not change the original report.

### Smart Aircraft Follow

Choose **Mini panel** while following live traffic to float the readouts on the map. Tap **×** to dismiss the panel while tracking continues. The direction arrow shows reported ground track. Vertical speed uses ft/min. The timer measures time following live traffic, while replay measures elapsed time between reports. Track distance skips gaps and uncertain segments. Ground reports hide empty speed graphs and airborne readings. Contact messages on the card show when the last report arrived or tracking resumed.

![Illustrative aircraft approach with the Follow mini panel](follow24.png)

After signal loss or at the end of an individual recording, review the **Flight summary**. First and last sightings, peak readings and distance describe the observed part of the flight. Cumulative climb and descent exclude gaps, uncertain segments and ground reports. Movement labels distinguish possible arrivals, probable departures and possible overflights when enough evidence exists. After signal loss, **Replay track** appears when there are at least two reports.

1. Select a live aircraft on the radar or in the list and tap **Follow**. The card clears the search and filters so a change of flight phase won't hide the aircraft.
2. The radar stays centred on reported positions. **Auto zoom** uses flight phase, speed, altitude and approach distance. It can zoom in on takeoff, final approach and slow low-level traffic. The wheel and zoom buttons switch to manual zoom. Tap **Auto zoom** to resume it.
3. On desktop, look beneath the traffic list. Smaller and expanded layouts place the instruments below the map. **Observed** shows the age of the aircraft report. **Radar in** counts down to the next scheduled poll, including in fullscreen. After a prediction expires the marker stays at the reported position. **Last known** indicates lost contact. The timer beside the report count measures elapsed tracking time. **Track** shows direction over the ground, which can differ from the direction the aircraft is pointing. Enable **HA home** for live distance and bearing from home. A level track at 18,000 ft or higher is labelled **Likely cruise** when vertical speed is available.
4. Read altitude in feet and ground speed in knots. The first report shows the reading. Arrows show changes between consecutive usable reports. The range below each graph covers its visible readings. Hover over a point for its value and SAST time. Amber highlights changes of at least 1,000 ft or 30 kt between consecutive reliable reports. The summary compares the first and selected reports, with distance totals excluding gaps. Uncertain readings are omitted and lines break across missed reports. The optional **Predictions** layer shows a separate moving estimate and a countdown. It never adds points to a graph.
5. Enter fullscreen with the four corners icon for a compact view. The horizontal arrow expands the map within the dashboard. Exit fullscreen with the on-screen control or Escape to return to your previous scroll position.
6. Tap **Stop**, **Following** or the zoom multiplier to finish. Panning, selecting a different aircraft, filtering or typing a new search also ends Follow. Use **Watch** separately for Home Assistant notifications.

#### Replay a flight

Tap the altitude or ground speed graph to select the closest report in time. Both graphs keep the full recording visible and mark the selected observation. With a graph focused, use arrow keys to step or Home and End to jump to either end. In fullscreen, open **Show instruments** first.

![Illustrative full path with linked graphs and winds at three levels](overview21.png)

Use the previous and next buttons for individual reports. Tap **1×** to cycle through **2×**, **0.25×**, **0.5×** and **1×**. Each step covers one observation. By default, 1× plays one report per second. **Timed** scales the delay to the recorded interval. At 1× a three-minute interval takes three seconds to play. The controls show the time to the next report while playing and the interval since the previous one while paused. A coverage gap can cause a long wait. Use the next button to skip it.

**Approach information.** Follow shows straight-line distance from the report to the airport even on a home-centred map. Track distance totals the reliable recorded segments. The direct time estimate uses reported ground speed and distance from a reliable inbound approach aligned within roughly 26° of the airport. It assumes a straight course and constant speed. It excludes turns, holding and taxiing. The estimate expires at the calculated time.

<img src="replay21.png" width="450" alt="Illustrative replay readings with altitude and speed graphs and a wind comparison">

**Wind along the track.** Enable a regional model layer for local weather estimates. Compare surface wind at 10 m with the 850 hPa and 700 hPa estimates in the aircraft’s cell. The highlighted row in Follow shows the nearest suitable pressure level. **Inspect grid** highlights the map level in the selected cell. Tap **Hide weather** to collapse the weather readings in Follow. When an above-ground pressure level is within 2,000 ft of the reported altitude, the instrument panel shows estimated headwind or tailwind and crosswind relative to the ground track. The airport surface report and the model sample have separate labels. For a reliable moving aircraft, **Projected** samples the end of a straight-line estimate up to 60 seconds after the report, shortened to 30 seconds after a turn. The current hourly estimate often covers both positions. Projections expire between reports and stay off during replay.

**Smooth** is optional. During playback, the marker can travel along a straight line to the next fix. **Estimated motion** labels this animation. Readings stay on the recorded sample. The marker skips animation for gaps, uncertain positions, off-screen destinations or a device preference for reduced motion. In fullscreen, **Show instruments** opens the graphs and progress summary. Use **Hide instruments** to collapse them.

After two reports, press **Replay** to begin playback. Drag the slider to preview a time and release it to centre the map on that observation. Arrow keys step through samples. Use **Pause** to inspect the altitude, speed, track and flight phase. Mint segments indicate an altitude increase, blue a decrease and grey no change or unknown altitude. Gaps and uncertain samples break the line. Lines connect observations and cannot show the exact path flown between them.

The amber **Replay** label shows the recorded SAST time. In individual replay only the recorded aircraft appears on the map. The live boards keep updating separately. Playback pauses at the end of the captured sequence. **Go live** returns to the latest report, including reports that arrived during replay. A reload resumes live Follow. Finishing Follow clears the timeline.

![Follow dashboard and replay controls with simulated data](follow-desktop.png)

**Tracking** changes to blue **Awaiting refresh** after 90 seconds or one polling interval, whichever is shorter. This is normal on the 210-second free schedule. The countdown uses the radar refresh time, so it can differ from the aircraft’s position age. Amber **Delayed** means the radar is more than 15 seconds overdue or the latest snapshot contains a position more than one interval plus 15 seconds old. **Low confidence** flags an uncertain reading.

**Signal lost** means the radar no longer has a usable report. The card waits for a newer position with the same aircraft ID and refuses a conflicting registration. The deadline is 15 minutes after the last position, or two polling intervals plus 150 seconds if longer. Signal loss cannot confirm a landing. Tracking is limited to the configured radar and its available reports.

The tab keeps up to 120 reports for one followed aircraft per user and airport sensor. Browser session storage lets a reload resume Follow. If storage is blocked, tracking works in memory. Closing the tab ends collection. No background requests, new credentials or settings are required. Expand **Free radar quota** to check the dashboard and integration versions after an update.

If the dashboard and integration versions differ, select **Reload dashboard** after the Home Assistant restart. A missing airport icon or terrain image falls back to an inline radar symbol or the bundled vector map until you reload. If Home Assistant displays a page loading error before the card appears, reload the page and check the Home Assistant logs if it recurs.

### Weather layers

Open **Airport forecast** to compare the latest station observation with the current model hour. The card flags observed rain during a dry model hour, temperature differences of at least 3 °C, speed differences of at least 5 kt and direction differences of at least 60° with both winds at 3 kt or more. The station samples a point in time while the model gives a grid estimate. The comparison pauses for observations older than 90 minutes.

**Most headwind** compares runway ends using sustained observed wind and runway geometry. The card omits the ranking when the reported direction varies, the observation is too old or there is no meaningful headwind. This is a hobby display. Actual runway use is unknown.

![Illustrative difference between station rain and a dry hourly model, with runway components](weather24.png)

When the chosen pressure level has no usable wind in the visible area, select **Use surface** in the map legend. Rain and cloud transitions ease between estimates and soften changes in colour. They respect reduced motion.

The forecast shows the minimum visibility and peak gust from available hours in the selected period. Wind arrows point downwind and the numbers give the direction the wind comes from. While browsing other forecast hours, choose **Now** to restore live aircraft weather.

Enable regional rain or clouds and play the timeline to see estimates change between consecutive hours. The animation blends hourly values and cannot predict the paths of individual storms. Missing hours and reduced motion disable transitions. Adjust **Rain & cloud opacity** separately from overall model opacity and radar opacity. The weather key moves to keep a selected replay aircraft visible.

In Follow, compare model wind near the aircraft with weather along its short projection. If no suitable wind level is within 2,000 ft, look for the surface label. The next-hour forecast describes the projected location at the stated time. Airport observations and these model estimates have different sources. The rain scale shows estimated hourly precipitation in millimetres. The airport windsock uses station observations.

Open **Airport forecast** below the radar or in the fullscreen weather panel. The current hour and the following six hours show local time in SAST. Tap **Show 12 h** to extend the panel and timeline. Choose **Show 6 h** to return. The miniature graphs show ranges for temperature, surface wind and precipitation probability. Sunrise and sunset windows are the hours bracketing a model daylight change. Swipe horizontally on a phone. The forecast stays centred on the selected airport when you pan the map. It hides during flight replay. Opening the panel requests the same hourly grid used by the regional layers. You can leave the overlays off.

The coloured periods group consecutive hours with matching conditions. Tap one to show its first hour on the map. Look for rain, precipitation, thunderstorms, strong winds, gusts, low visibility and low cloud. **Improving** marks the first hourly sample where the previous indicators clear. Missing hours interrupt the grouping. These are hourly model estimates. **Show trends** expands the graphs in fullscreen. Use **Hide trends** to collapse them.

![Cape Town hourly forecast with rain and improving conditions, using illustrative data](forecast21.png)

Select a forecast column to open that hour on the map. If you have no regional layer enabled this temporarily turns on model wind. Choosing a future hour on the timeline highlights and reveals that column in the open forecast. Disabled columns indicate missing samples or offline radar. The **Layers** shortcut beside the expanded timeline opens the map controls.

![Radar and matching weather timeline with illustrative data](map20.png)

The percentage bar shows precipitation probability. The amount in mm covers the hour ending at the displayed time. RH means relative humidity. A dash means the model supplied no value. The airport’s observed conditions can differ from a forecast for the same hour.

Tap the **windsock** or expand the weather strip below the radar. The time is the [airport METAR observation](https://aviationweather.gov/help/data/) in SAST. The striped tail points downwind. The label gives the direction the wind comes **from** relative to true north. For example, **180° 13G21 kt** means a southerly wind of 13 knots gusting to 21. A limp sock means calm. A dashed circle indicates variable or unknown direction. The blue sector shows the reported range of wind directions, including ranges crossing north. The optional **Wind compass** marks north in mint. The animation illustrates reported values and respects reduced motion.

<img src="wind18.png" width="320" alt="Airport observations and wind components for both ends of each runway">

*Illustrative data.* Cloud bases are in feet above the airport. Crosswind L or R indicates the side the wind comes from when facing along that runway. Head and tail components use sustained surface wind and the true orientation of the bundled runway ends. Live Follow shows how that same surface wind lines up with the aircraft's ground track. Winds aloft may differ considerably. These estimates give no indication of which runway is active. For hobby use only. Never rely on this dashboard for flight decisions or severe weather warnings.

Open **Radar layers and colour key** in the top right of the map, including in fullscreen.

- **Aircraft only** hides weather overlays. **Airport weather** shows the windsock, station hazards, clouds and visibility. **Regional weather** adds the three model layers and opens the timeline.
- **Remember at** stores weather layers and opacity per airport and Home Assistant user in this browser. Remembered external layers will request data again when the airport is opened. Clear the checkbox to forget the preference. The selected time and playback state are temporary.
- **Timeline** appears when a model layer has loaded. Select an hour from **−3h** through **+6h** (**+12h** in the extended view) or tap **Play weather** to step through available hours. Times are SAST. Disabled hours have no matching data. Forecasts show the model at each hour. Aircraft remain live. The windsock, station badge and measured rain overlay hide while browsing another hour. **Now** or **Close timeline** restores the live view.
- Tap the map away from aircraft to inspect a grid cell, or choose **Inspect grid** for the airport cell. The readout follows the selected hour. A dash indicates missing data. Model cloud percentage includes all heights and can be high alongside a CAVOK airport report.

![Hourly regional weather timeline with a forecast selected](timeline18.png)

For permanent dashboard defaults, use the card editor under **Radar**. Keep **Airport weather** enabled under **Card sections**.

| Option | What it shows |
| --- | --- |
| Windsock | Wind speed and direction at the airport, even when the map is centred on home. If the airport is off screen, use the weather strip. |
| Airport hazards | Reported rain, thunderstorms, hail, fog and other weather at the station. Nearby weather is labelled separately. Only a hail report (GR) indicates hail. |
| Clouds & visibility | Reported layers and visibility at the airport. CAVOK indicates at least 10 km visibility and no significant weather or cloud under the reporting criteria. |
| Rain radar | Optional [RainViewer](https://www.rainviewer.com/) precipitation tiles. Tap **▶ Rain** to loop up to two hours of 10-minute frames and **Latest** to return. Hatching marks gaps. **No radar coverage** means the view is outside the published coverage mask. **Rain unavailable** indicates a failed request. Neither indicates dry conditions. |
| Model rain | Hourly estimated precipitation in mm over the preceding hour. Blue starts above zero, green at 1 mm, amber at 4 mm and red at 10 mm. Includes all precipitation types. |
| Model clouds | Estimated cloud fraction in percent, shown with light shading. This is a weather model, separate from the airport's cloud heights. |
| Model wind | Arrows point downwind at the chosen level. Speeds are in knots. Zoom in to see more readings. |
| Wind altitude | Choose Surface (10 m above ground), 850 hPa (roughly 5,000 ft MSL), 700 hPa (roughly 10,000 ft MSL) or Auto. Choosing a level enables model wind. **Remember at** saves the choice. |
| Wind particles | Moving streaks follow model wind. Choose Light, Normal or Dense. Blue indicates less than 10 kt, mint starts at 10 kt, amber at 20 kt and coral at 30 kt. Reduced motion uses static arrows. |
| Blend shading | Smooths transitions in model rain and cloud shading. The samples remain 24 km apart. Tap the map for the original cell values. |
| Model risks | Highlights forecast thunderstorms, at least 4 mm of precipitation in an hour, winds from 20 kt, gusts from 30 kt, visibility below 5 km or low cloud cover of at least 75%. |

**Auto** uses the nearest suitable pressure level at the aircraft’s cell during Follow or replay. For ground, uncertain, lost or out-of-range aircraft and without a suitable level it uses surface wind. The legend identifies the active level. Altitudes of pressure surfaces vary by location and hour. Cells with missing data or a pressure level at or below the terrain show a gap. An exclamation mark replaces a longer risk badge when space is tight. Tap the cell for details.

**Inspect grid** shows the selected pressure level’s model height and wind where available. It also includes gusts, visibility, low cloud cover and the freezing level in feet above mean sea level (MSL) when available. The model cannot confirm hail. Low cloud percentage describes coverage. Use the station report for observed cloud bases.

**Follow** uses the position on the map to look up the matching model cell locally when regional layers are active. For an airborne aircraft it can also show the closest wind estimate at 850 or 700 hPa if the model level is above local terrain and within 2,000 ft of the reported altitude. The displayed height is approximate. Flight replay uses the hour of the recorded position. A missing hour or a position outside the grid has no matching estimate.

**Station indicators.** Red highlights reported thunderstorms and hail. Amber highlights other reported phenomena, heavy rain, wind from 20 kt, gusts from 30 kt, reported visibility below 5 km, ceiling below 1,000 ft or an estimated sustained crosswind of at least 15 kt on any listed runway. These are dashboard display thresholds. Tap the badge for the full report. Runway arrows show airflow with each runway heading up. The blue sector shows direction variability while the component estimates use the reported mean direction.

**Cape Town tip.** If radar coverage is missing, tap **Use model rain** to switch to the hourly estimate. Model opacity starts at 50%. Model layers use a 5 × 5 grid of public sample locations spaced 24 km apart around the airport. Blocks show estimates shared across each cell. Detail is limited at close zoom. Adjust model and radar opacity independently. Weather layer controls and aircraft remain usable if a provider fails.

**Replay.** The windsock and current station observations are hidden on the replay map. Enabled regional overlays follow the recorded time using the latest available frame at or before the selected point. Radar frames more than 30 minutes behind the observation are omitted. The model uses the matching hour. These are provider estimates and composites, with their own timestamps. Availability depends on the provider’s retained frames.

**Free operation and privacy.** The windsock, station warnings, Follow and runway estimates reuse the existing airport reports. Optional maps have separate limits from aircraft radar. Rain radar requests the [RainViewer frame list and geographic tile indices](https://www.rainviewer.com/api/weather-maps-api.html) from the browser. This exposes the browser's public IP and approximate map region to the provider. The card sends no exact home coordinates or aircraft identifiers. [RainViewer usage terms](https://www.rainviewer.com/api.html) apply. Regional model layers request one shared grid per viewed airport per hour from Home Assistant, using public airport coordinates. Estimates and arrows are adapted from [Open-Meteo](https://open-meteo.com/en/docs) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use these free layers for personal, non-commercial dashboards within the [provider limits](https://open-meteo.com/en/terms).

**Weather automations.** Create a device trigger on a configured airport, choose **Airport weather changes** and select a condition. Options include rain, thunderstorm, hail, fog, sustained wind of at least 20 kt, gusts of at least 30 kt, visibility below 5 km and a shift into IFR or LIFR. Only a transition in new airport observations fires the trigger. The first reading sets a baseline. Quick view and model layers never trigger these automations. Use the existing wind sensors for your own numeric thresholds.

**Forecast automations.** In Home Assistant, create an automation using the configured airport device and **Airport forecast changes (Open-Meteo)**. Select a next-hour condition and add an action such as notifying your phone. The defaults are precipitation probability of at least 60%, sustained wind of at least 20 kt, gusts of at least 30 kt, visibility below 5 km or a thunderstorm forecast. Enter a threshold in the selected unit to override the default. The storm option uses weather codes 95, 96 and 99. Changing a trigger leaves the map colours and markers unchanged.

The first valid forecast after startup or automation reload establishes a baseline. Only a transition into the condition can fire the trigger. Missing values cannot trigger it or clear an episode. The cooldown defaults to 120 minutes. Zero disables the cooldown. No alert is sent automatically unless you add an action.

An enabled forecast trigger works even with the dashboard closed. It shares the current hourly grid when available and otherwise requests just the public airport location, cached until the next hour. [Open-Meteo counts locations and the number of variables](https://open-meteo.com/en/pricing) toward the free personal-use limits. A regional request includes 25 locations and 19 hourly variables. Limit the number of airports with active regional maps. Animating or replaying cached frames uses no extra weather requests.

**After an update**, restart Home Assistant and reload the dashboard. On future upgrades the dedicated airport dashboard can refresh once per version in an idle browser tab after ten seconds. Interacting with the page cancels the refresh. Other dashboards retain the manual reload option.

### Optional radar layers

| Layer | What it shows |
| --- | --- |
| **Altitude** | Reported feet below each visible live aircraft label when available. Turn labels on to see other aircraft. |
| **Track lines** | A short arrow pointing along the last reported ground track. Its length is fixed. |
| **Predictions** | A dashed projection assumes constant speed and ground track. A hollow dot shows estimated progress from the observation. Follow adds ticks at 15, 30 and 60 seconds. A track change over 30° widens the fan and shortens the prediction to 30 seconds. Follow skips speeds below 10 kt. |
| **HA home** | A marker and the selected aircraft’s approximate distance and compass direction from the configured HA location, calculated locally in your browser when coordinates are available. |

The aircraft icon remains at its reported fix or connects to it by a fine line in a cluster. Predictions skip ground, uncertain and historical tracks, missing speeds or directions, and older reports. The shaded fan illustrates increasing uncertainty and has no statistical confidence level. A prediction may have expired by the time the radar receives the report.

**Est. coverage exit** uses the intersection of the last straight ground track with the configured radar circle at constant speed. The time is in SAST and independent of map zoom. It is omitted during approaches, major turns, gaps and replay. Changes of course, landing and reception can all end tracking at a different time. Estimates are for general interest only and never change counts, ETAs, alerts or the radar request interval.

### Reading the radar

- **Green** shows approaches, **blue** climbing aircraft, **orange** delays, **purple** your watched flights, **yellow** helicopters and **white** other traffic. **Turquoise** highlights the selected live aircraft and **grey** marks historical positions. When categories overlap, watch status takes priority over delays, then helicopter type, then movement. The list icon keeps its category colour when selected.
- Delays require a unique timetable match and either a reported delay or a difference of at least 15 minutes. Scheduled watches appear on matching aircraft once the timetable has linked them to radar. The card reads your own watch list from Home Assistant on radar updates. No extra calls go to flight providers.
- Commercial and private / light are hints based on recognised operators, timetable matches and aircraft types. Departing requires a detected departure climb. Approaching includes possible approaches. A marker can belong to more than one category.
- **Uncertain** covers missing altitude, ambiguous low and slow reports, and speeds below 10 kt on selected fixed-wing types pending movement evidence. A numeric zero in ADS-B alone cannot confirm ground status. Uncertain tracks remain selectable and detectable but cannot trigger overhead alerts or count as airborne, on ground or nearest.
- Zoom in to see runway numbers. Dashed lines extend 10 km past each end and do not identify the active runway. The airport diamond gives way to runway detail as you zoom in. Use this display for general interest only. Never use it for navigation.
- A fine line links a displaced marker to its actual reported position. Panning moves the range rings with the view. The dotted coverage boundary stays at the original radar centre. The map controls never change provider coverage or overhead alerts.
- **HA home** is off by default. Enabling it displays the home coordinates available to the browser when in view. Anyone viewing the card can see this marker. This is separate from centring the radar on home.
- North is up. The range badge gives the outer ring’s radius. The three inner rings divide that radius into quarters. Zoom changes the map while the traffic list keeps its configured range.
- The shaded relief covers a 128 km square around each airport. A wide or offset view may switch to the vector map. The base map and terrain are bundled locally. The default setup requests radar and airport weather readings. External weather layers and the Cape Town timetable are optional.
- Ordinary trails join up to 12 reported positions and clear on reload, lost contact or a long gap. Follow keeps a separate trail for the selected aircraft. The card shows up to 100 aircraft. Use the list to find a plane in a crowded group.
- Header time is the last radar refresh. Position time belongs to a specific aircraft. Weather time is the airport observation time. Card times use South African Standard Time (UTC+2). Altitude is in feet, speed in knots and distance in kilometres.

### Track aircraft near home

Each airport has its own device and settings. Add the integration again to monitor another airport. Duplicate entries for the same airport are blocked.

Go to **Settings → Devices & services → HA Airport Traffic ZA → Configure**. The default radar covers 40 km around the airport. Choose 5–150 km for the radar and 1–20 km for the overhead count. The smaller radius must fit inside the larger one.

**Centre radar on Home Assistant** moves both circles to your configured home location if it is within 100 km of the airport. This sends coordinates rounded to three decimal places to the selected radar service and includes the centre in the Airborne sensor attributes. Share dashboard access accordingly. Reload the entry after moving Home Assistant. If home is out of range after a move, radar falls back to the airport. Weather and schedules always refer to the airport.

### Polling and radar quota

The quota counter follows the shared local count across airport switches. Expand it to see the estimated number of spare Quick view requests after reserving scheduled polling through the next 02:00 SAST reset. This conservative estimate cannot account for other applications on the same public IP.

<img src="quota.png" width="460" alt="Example of the expanded Free radar quota bar and a rate limit with a retry time in SAST">

*Example with simulated usage.* A rate limit can occur before the local counter reaches 500 if other apps use the same public IP.

Go to **Settings → Devices & services → HA Airport Traffic ZA → Configure**. Each airport has independent settings. All dashboard cards for that airport share the same requests. Saving reloads the airport. Saved tracks are retained when the radar centre and radius stay the same.

| Source | Default | Available settings |
| --- | --- | --- |
| Free adsb.lol radar | 210 seconds | 210–900 seconds, subject to the shared minimum |
| NOAA weather | 10 minutes | 10–60 minutes |
| Cape Town public timetable | 60 minutes | 60–180 minutes |
| Home Assistant calendar | 10 minutes | 10–60 minutes |
| Optional Flightradar24 | 60 seconds | 30–600 seconds |
| Optional FlightAware | 30 minutes | 5–120 minutes |

[adsb.lol allows 500 keyless requests per day per public IP](https://www.adsb.lol/docs/open-data/api). One request per minute would use 1,440 a day. At 210 seconds, one airport uses about 412 scheduled requests a day, leaving room for reloads. Two free airports use at least 420 seconds each, three use at least 630 seconds each, and so on. The card shows the effective interval after the next poll. Upgrades retain slower choices and apply the minimum to faster free settings. Metered radar keeps its own interval.

Tap **Free radar quota** below the airport name. The count covers this integration’s attempts across all free airports in the current daily window, including failed requests. It starts when this feature is installed. Home Assistant saves the local count and retry deadline across restarts. A provider may count differently, apply a shorter burst limit or see other apps using the same connection. The bar cannot show the provider’s exact remaining balance.

**RATE LIMIT** means requests are paused. The displayed SAST time is the earliest retry, based on the provider’s `Retry-After` when supplied, with a minimum 15-minute pause for quota responses. The local counter also stops requests at 500 until the next daily window. Leave Home Assistant running. Weather and enabled schedules update separately. **OFFLINE** covers other unavailable radar states. Check **Settings → System → Logs** for the provider error.

## Flight alerts

### Watch a single flight on your phone

Open the [Home Assistant Companion App](https://companion.home-assistant.io/docs/notifications/notifications-basic/) on your phone and allow notifications. Use the same Home Assistant account on the dashboard. Each phone needs a unique device name.

1. Under **Arrivals** or **Departures → Timetable**, expand a flight and tap **Watch**. Alternatively, select an airborne aircraft on the map or in **Traffic** and tap **Watch** below its details.
2. Choose your phone and events. **Calculated delay** starts at 15 minutes. Choose 5, 10, 15, 30 or 60 minutes. A radar observation and matching schedule are required. For the public Cape Town board, you can also choose reports of a delay, cancellation or diversion. These reports follow the timetable refresh interval and can arrive independently of radar.
3. Tap **Start watching**. Each selected event can alert once, including matches already present. A watch runs on Home Assistant with the dashboard closed and uses the current polling intervals.
4. Tap the header bell to see your watches for this airport, or tap **Stop watching** to remove one. A check mark means Home Assistant accepted the notification request. Phone delivery still depends on notification settings and connectivity.

Scheduled watches follow one flight number, airport, direction and scheduled date and time. They end on observed arrival or departure, cancellation, diversion or three hours after the scheduled time. A retimed service may require a new watch. Airborne watches follow the selected aircraft ID and callsign until a detected landing or two hours. They can alert on approach, landing or an overhead sighting. An arrival delay needs a timetable match. Short movements, changed callsigns and coverage gaps can prevent alerts. A missing aircraft never implies it is late.

Home Assistant saves watch selections and sent events locally across restarts. A watch can send the flight identifier, airport, timing and status to the selected phone. Anyone using your signed-in dashboard account can manage its watches. Use separate accounts for private selections.

### Recurring flight alerts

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
- **Airline** matches the reported operator prefix. The dropdown includes 31 carriers, including Airlink, CemAir, FlySafair, LIFT and South African Airways. For another operator, enter its three-letter ICAO code.
- **Registration** matches the reported tail number. Use this to follow one airframe across different flight numbers. A missing registration cannot match.
- Case, spaces and hyphens are ignored. The free feed generally supplies a radio callsign. A codeshare number or a different operational callsign may have no direct match. In that case use the exact callsign displayed on the radar. No schedule subscription is needed.

## Free timetable

The timetable starts **off** on new entries. An upgrade keeps your existing source. Choose one source per airport. The existing live radar, weather and movement triggers work with either source or with the timetable off.

1. Open **Settings → Devices & services → HA Airport Traffic ZA** and choose **Configure** for your airport.
2. Under **Free schedule source**, select **Cape Town public timetable (free)** for CPT, or **Home Assistant calendar (free)** for any supported airport. For the calendar option, also select **Flight calendar**.
3. Leave **Flightradar24** and **FlightAware** off for free operation. Save. The entry reloads and resumes polling.
4. On the card, open **Arrivals** or **Departures** and tap **Timetable**. Keep the **Matched flights** sensor enabled. Check the source and last timetable refresh at the bottom. Choose **Live radar** to see unmatched movements too.

![Example timetable with estimated delays, a landing and upcoming flights](timetable.png)

*Illustrative data. Times are in South African Standard Time (SAST).* The board lists radar matches first, then up to three recent timetable reports from the last 20 minutes and up to 12 upcoming entries per direction. **Awaiting radar** means there is a schedule without a matching observation. A scheduled flight can disappear after its booked time and reappear when detected. Absence alone never means late, landed or cancelled.

### Flight details and duration

1. Open **Arrivals → Timetable** for flights to your airport or **Departures → Timetable** for flights from it. Read the route from left to right. For example, **London Heathrow LHR → Cape Town CPT** is an inbound service. Flags identify the countries of the two airports.
2. Tap the flight to see full airport names, direct distance and flight duration. **Duration** is a published gate-to-gate time. **Est. duration** uses a rough calculation based on distance. **ETA** is the predicted arrival clock time from a live approach. All clock times on the card use SAST.
3. When the flight matches a current track, the panel can show its callsign, registration, aircraft type, altitude and speed. Tap **Show on radar** to switch to Traffic and select that aircraft. If the aircraft is outside the configured radar circle or its track has expired, the button is hidden.
4. Tap the flight again to collapse the panel. The panel stays open during updates while the same service remains listed.

![Expanded flight showing airports, distance, duration and the matching aircraft](route.png)

*Illustrative data.* The timetable may report a flight as en route before it appears on local radar. For a matched movement, the main status shows the calculated difference from schedule. Expand the row to check the separate source status and check the timetable refresh time. A provider’s **Delayed** label alone never starts a radar alert.

**Distance and duration.** The integration calculates the shortest distance between airport coordinates. Actual paths can be longer. The fallback estimate assumes 590–860 km/h depending on distance, adds 32 minutes for ground movement, climb and descent, and rounds to five minutes. Wind, routing, aircraft type and holds can change actual time considerably. It is the duration of the whole sector, independent of the remaining time to landing.

The local directory covers 192 airports, including all 22 selectable airports. A route outside the directory falls back to the supplied city or code. Missing coordinates leave distance and local duration estimates blank. Unknown carriers use a generic aircraft symbol. For calendar entries include the other airport code to enable the route calculations.

### Cape Town public timetable

Home Assistant reads the independent [arrivals](https://www.capetown-airport.com/arrivals.php) and [departures](https://www.capetown-airport.com/departures.php) pages once on setup and hourly afterwards by default. Each refresh reads four to six board pages for the current and adjacent time windows. It can also request up to four detail pages, using the next two non-cancelled services with routes in each direction for today. Published durations must match the service, route, day and scheduled time. If details are unavailable the card can still use local estimates.

The requests use public flight numbers from the board. The site receives no home coordinates, calendar entries, radar observations or automation filters. The calendar source makes no airport website requests.

This is a public website, so a format change, access restriction or wrong date can make the timetable unavailable. The integration keeps radar and weather running independently. For a second opinion check the [Trip.com CPT board](https://www.trip.com/flights/status/cpt/) or [ACSA](#official-airport-information). These two sites are for manual checks only.

### Use a calendar at any airport

Use a separate [Local Calendar](https://www.home-assistant.io/integrations/local_calendar/) for each airport, or select an existing Home Assistant calendar that you control. Open **Calendar** in Home Assistant and add a timed event. Use the **start** for the scheduled time at the selected airport. Set the end a few minutes later. The end is ignored.

| Example title | Event start |
| --- | --- |
| `ARR SA303 JNB` | Scheduled arrival at your selected airport from Johannesburg |
| `DEP FA160 DUR` | Scheduled departure from your selected airport to Durban |
| `ARR DLH574` | Scheduled arrival using the operating callsign, with the route omitted |

The route is optional. Use a single flight number without spaces or punctuation and a three-letter airport code if known. All-day events, descriptions and unrelated titles are ignored. The selected calendar is read every ten minutes by default using [Get calendar events](https://www.home-assistant.io/actions/calendar.get_events/). It covers the previous three hours and 20 minutes and the next six hours. Calendar flight details are visible to Home Assistant users with access to the sensor. Update or remove individual events when a service changes or is cancelled.

### How delay estimates work

- The integration compares a scheduled time with a calculated approach ETA or an observed landing or departure. For example, a **14:18** schedule and **14:39** ETA give **21 minutes late**. A subsequent landing at **14:35** updates the comparison to **17 minutes late**.
- Airline times can refer to gates. Radar detects movement near the runway. Taxi time, ground coverage, polling interval and approach changes can all affect the difference. Check with the airline before making travel decisions.
- Each direction is matched separately at the selected airport using the [flight number rules](#matching-flights-and-airlines). The schedule can fall on either side of midnight. A unique match must be within 90 minutes early to 180 minutes late. The integration skips ambiguous matches, cancellations and diversions. It uses the primary flight number on the public board. Codeshares and unusual radio callsigns can go unmatched.
- The estimated average includes current approach ETAs and observed movements from the last 20 minutes. Early flights contribute zero to the average. Individual comparisons retain their sign. The late count uses a fixed 15-minute threshold. Both delay sensors show **unknown** without a sample.

## Early and late alerts

1. [Enable a free timetable](#free-timetable). Open **Settings → Automations & scenes → Create automation → Create new automation**.
2. Choose **Add trigger → Device** and select your airport. Choose **Flight is running late** or **Flight is early**.
3. For advance notice, choose **Calculated arrival ETA** under **When to trigger**. For an observed movement, choose **Landing detected** or **Departure detected**.
4. Set **Minimum difference (minutes)**. The default is 15. Choose 1–180 minutes late or 1–90 minutes early. Leave all filters blank for any flight, or combine a flight number, airline and registration. Every filled filter must match.
5. For example, select **Flight is running late**, **Calculated arrival ETA**, **15** and **SA303**. Under **Then do**, choose your phone’s notification action and enter “SA303 is estimated at least 15 minutes late at Cape Town.” Save.

Each trigger fires once per matching scheduled service at its chosen stage. Revised ETAs can cross the threshold without firing twice. Current matches establish a baseline at startup and when attaching the trigger. Choose a separate landing trigger for a second notification. Check **Traces** after an actual match. Running the actions manually tests only the notification.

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
| Matched flights | Number of radar matches. Carries both timetable lists, airport directory for the displayed flights, source and last update. Each route can include origin, destination, airline, distance in km, duration in minutes and its source. Requires a free schedule source. |
| Scheduled arrival, scheduled departure | Next non-cancelled scheduled time in each direction from the free source |
| Estimated average delay, estimated late flights | Average minutes late and number at least 15 minutes late in the free matched sample |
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

The **Arrivals** and **Departures** tabs work as soon as the first radar report arrives. The default adsb.lol request covers both your chosen map radius and the area within 40 km of the airport. Changing the map centre to home leaves the airport as the reference for the board. A flight outside your map can still appear on the board. Brief movements may fall between polls. A landing requires a fresh ground report after an approach. The tracker allows one effective polling interval plus 90 seconds, with a minimum window of three minutes and a maximum of 20 minutes. Slower polling can still miss landings.

A brief level segment after a measured descent can still show **Possible approach**. A unique nearby timetable arrival can also support that label when a descending track is closing on the field before turning onto the runway heading. These hints alone cannot trigger an approach alert or generate an ETA. The card also labels a descending inbound track **Possible approach** when it is unusually low for its distance. These tracks stay in Traffic and do not qualify for arrival or approach alerts. **Likely approach** and **Final approach** generate calculated ETAs. Final requires a close, aligned track near the airport. These labels are estimates. Timetable delay calculations compare the same whole minutes shown on the card.

| Label | How to read it |
| --- | --- |
| Approaching · Calc. ETA | A descending aircraft is heading toward the airport. The estimate combines speed toward the airport, distance and descent rate, with an allowance for slowing down. |
| Landed · Observed | The receiver saw an approaching aircraft report ground status near the field. A lost signal alone never counts as a landing. |
| Departed · Observed | The receiver saw an aircraft climb after a ground report, or a nearby initial climb away from the field along a runway direction. The time is the first qualifying observation. |

The detector uses local elevation and true runway headings from [OurAirports](https://ourairports.com/data/). Where heading data is missing it uses the flight path relative to the field. Track changes, nearby airports, missing ground coverage and gaps in reports can all cause errors. The ETA estimates arrival near the airport. It cannot include holding instructions or taxi time. Only aircraft that still appear on the map can be selected from the board.

The movement list is held in memory for 20 minutes and clears when the entry reloads or Home Assistant restarts. The lists show up to 25 approaches, 15 recent landings and 25 recent departures. Each row includes a UTC `time` and a `time_source` of `calculated` or `observed`. Home Assistant displays timestamp sensors in the viewer’s time zone. The card uses South African time.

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
| Flight triggers missing | Check that **HA Airport Traffic ZA** is at least 0.5.0, restart Home Assistant, then select the airport device under **Add trigger → Device**. |
| Airport missing from settings | Wait for Home Assistant to finish loading. Check **Devices & services** for the airport and confirm that its **Airborne** sensor is enabled. If you renamed the sensor, choose the airport again and save. |
| Editor missing after an update | Restart Home Assistant and reload the dashboard with a hard refresh, or fully reopen the companion app. Check that Marketplace or HACS shows version 0.4.1 or newer. |
| Configuration error after upgrading to 0.10.0 | Install 0.10.1 or later, restart Home Assistant and reload the dashboard. Every card module now uses a versioned URL. There is no need to recreate the card or clear browser data. |
| Card missing | Refresh your browser after restart. Confirm that the integration loaded and search for **Airport Traffic ZA** in **Add card**. The integration registers its own module under `/ha_airport_traffic_za/<version>/`. |
| Map or icon looks outdated | Restart Home Assistant after the upgrade. Hard-refresh the browser or reopen the companion app. Check that the latest `www` files installed together. |
| No aircraft after filtering | Tap **Traffic** to clear the filter, then tap the zoom multiplier to reset the view. |
| No arrivals or departures | Confirm that the movement sensors are enabled. Allow time for a qualifying track. The ground receiver may miss a landing. |
| Radar shows zero | Increase the radius and check the observation time. Short overflights can fall between polls. Receiver coverage and ground visibility vary. |
| Weather unavailable | The station must return a METAR less than three hours old. Other feeds keep updating. |
| Timetable missing or unavailable | Enable a free schedule source and the **Matched flights** sensor. Check the selected calendar and title format, or wait for the public timetable to refresh. A blocked or changed page does not disable radar. |
| No early or late alert | Look for a matching flight on **Timetable**. Check your stage, threshold and filters. A schedule alone does not trigger an alert. |
| Paid feed unavailable | Check Home Assistant logs, API entitlements and credits. Access denials retry after at least an hour. Rate limits retry after at least 15 minutes. Correcting a key in Configure reloads the entry immediately. |
| Replace or remove an API key | With a provider enabled, a blank password field retains its key. Switch it off and save to remove the stored key. Protect your Home Assistant backups. |

When reporting a problem, include the airport code, Home Assistant version and integration diagnostics. Exclude API keys, home coordinates and raw state dumps.

## Feedback and support

**Testing paid providers.** I use the free feeds. The optional Flightradar24 and FlightAware paths are tested with simulated responses. If you can help reproduce a provider-specific bug, [open an issue](https://github.com/skstussy/ha-airport-traffic-za/issues) with the provider, airport code, expected behaviour and what you saw. A redacted example usually helps. If you can offer temporary access, mention that in the issue so we can arrange it privately. Use a provider-approved, revocable test account with a spending limit and expiry. Never post keys, passwords, billing details or unredacted logs.

[Buy me a coffee on Ko-fi](https://ko-fi.com/skstussy43571) · [Donate with PayPal](https://www.paypal.com/donate/?hosted_button_id=G2PU9CH6A53HU)

[Back to the project](../README.md) · [Data sources and credits](../README.md#credits)

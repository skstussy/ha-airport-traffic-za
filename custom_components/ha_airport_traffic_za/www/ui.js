import { ageLabel, airframe, registry, compass, countries, displayName, fromHome, modelName, trackKnown } from "./aircraft.js";
import { aircraftIcon, approachLabel, phase, readingWarning, identityCheck } from "./tracking.js";

const esc = (value) =>
  String(value ?? "—").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (n, suffix = "") =>
  Number.isFinite(n) ? Math.round(n).toLocaleString("en-ZA") + suffix : "—";
const clock = (iso, seconds = false) => {
  const d = new Date(iso);
  return !iso || isNaN(d)
    ? "—"
    : d.toLocaleTimeString("en-GB", {
        timeZone: "Africa/Johannesburg",
        hour: "2-digit",
        minute: "2-digit",
        ...(seconds ? { second: "2-digit" } : {}),
      });
};

export { esc, num, clock };

const shapes = {
  layers: "M2 8 12 3 22 8 12 13Z M2 12 12 17 22 12 M2 16 12 21 22 16",
  fullscreen: "M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15",
  split: "M3 4H21V20H3Z M14 4V20 M17 9H18 M17 13H18",
  widen: "M3 4H21V20H3Z M6 12H18 M9 9L6 12L9 15 M15 9L18 12L15 15",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21a3 3 0 0 0 4 0",
  flight:
    "M2 17h20M6 14l10.8-9.6c1.8-1.6 4.4-.2 3.2 1.9L9 15l-5-3 1-1z M12 8 6 7l2-2 7 1 M18 8l-2 6",
  ground: "M3 20h18 M3 8l3 2 12 4c3.3 1 4 4 1 4L6 14l-4-4z M10 11 8 5l2-1 6 9",
  radar:
    "M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12 20 4 M12 11a1 1 0 1 0 .01 0",
  clock: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M12 7v5l3 2",
  weather:
    "M9 19h9a4 4 0 1 0-1-7.9A6 6 0 1 0 9 19 M17 3v2 M21 5l-1 1 M21 9h2 M13 5l1 1",
  wind: "M2 8h10a3 3 0 1 0-3-3 M2 12h17a3 3 0 1 0-3-3 M5 16h9a3 3 0 1 1-3 3",
  compass: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0 M12 7l4 10-4-2-4 2z",
  fit: "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  shrink: "M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5",
  labels: "M3 3h9l9 9-9 9-9-9z M8 7a1 1 0 1 0 0 2a1 1 0 1 0 0-2",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  reset: "M4 11a8 8 0 1 1 2 7M4 5v6h6",
  chevron: "M6 9l6 6 6-6",
  link: "M5 19 19 5M7 5h12v12",
  expand: "M10 6l6 6-6 6",
  up: "M5 16 17 4 M7 4h10v10",
  down: "M5 4l12 12 M7 16h10V6",
  check: "M4 12l5 5L20 6",
  warning: "M12 4 2 21h20z M12 10v4 M12 17v.1",
};
export function icon(key, size = 18) {
  return `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${shapes[key]}"/></svg>`;
}
export const neutral = "M0-10A10 10 0 1 0 0 10A10 10 0 1 0 0-10 M0-6A6 6 0 1 1 0 6A6 6 0 1 1 0-6 M0-2A2 2 0 1 0 0 2A2 2 0 1 0 0-2";

export function jet(angle, size = 20, type) {
  if (!trackKnown(angle))
    return `<svg class="icon" role="img" aria-label="Track unknown" viewBox="-17 -17 34 34" width="${size}" height="${size}"><path d="${neutral}" fill-rule="evenodd" fill="currentColor"/></svg>`;
  const [family,,plane] = aircraftIcon(type);
  if (family==="Helicopter") return `<svg class="icon" role="img" aria-label="Helicopter · Track ${Math.round(angle)}°" viewBox="0 0 32 32" width="${size}" height="${size}">
    <g fill="currentColor">
      <path d="M4 14L3 9H6L8 14L14 15L17 12H23Q28 12 31 20Q31 23 26 23H19L13 18Z"/>
      <path d="M18 14H21V18H17ZM23 14Q26 14 28 19H23Z" fill="var(--surface,#091626)"/>
    </g>
    <path d="M10 9H31M21 9V12M18 22L17 26M26 22L27 26M15 26H29L31 25M1 12L7 18M1 18L7 12" stroke="currentColor" stroke-width="2" fill="none"/>
  </svg>`;
  return `<svg class="icon" aria-hidden="true" viewBox="-17 -17 34 34" width="${size}" height="${size}"><path d="${plane}" fill="currentColor" transform="rotate(${Number(angle) || 0})"/></svg>`;
}
export const flag = `<svg class="flag" aria-label="South Africa" role="img" viewBox="0 0 30 20"><path fill="#ed4a46" d="M0 0h30v10H0z"/><path fill="#375cc7" d="M0 10h30v10H0z"/><path d="M0 0 15 10 0 20M15 10H30" fill="#131b23" stroke="#fff" stroke-width="10"/><path d="M0 0 15 10 0 20" fill="#141a20" stroke="#ffbe43" stroke-width="10" stroke-linejoin="bevel"/><path d="M0 0 15 10 0 20M15 10H30" stroke="#129c66" stroke-width="6" fill="none"/></svg>`;
export function empty(title, note = "", key = "radar") {
  return `<div class="empty"><span>${icon(key, 26)}</span><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ""}</div>`;
}
export const waiting = (iso) => Date.parse(iso) <= Date.now();
const estimate = (iso) => waiting(iso) ? "Awaiting update" : clock(iso);
const positionAge = (p) => {
  const when = Date.parse(p.observed);
  return `<span data-age="${when}">${ageLabel(when)}</span>`;
};

function trend(value, unit) {
  if (!Number.isFinite(value)) return "";
  const change = (value > 0 ? "+" : "") + value + " " + unit;
  return `<span class="trend" title="Change since previous report" aria-label="${change} since previous report">${value > 0 ? "↑" : value < 0 ? "↓" : "→"} ${Math.abs(value)} ${unit}</span>`;
}

// Local side profiles illustrate the airframe class. Never imply a specific livery.
export function illustration(kind,type,name) {
  if (!name || kind==="Aircraft" || kind==="Military aircraft") return jet(0,42,type);
  const heli=kind==="Helicopter",prop=["Light aircraft","Turboprop","Twin turboprop"].includes(kind);
  const wide=kind==="Wide-body";
  if (heli) return `<svg viewBox="0 0 112 50" role="img" aria-label="${esc(name)} · Helicopter illustration" width="96">
    <g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
      <path d="M29 6H109M69 6V16M54 45H91Q97 45 99 42M62 36L59 45M85 37L88 45"/>
      <circle cx="11" cy="20" r="9"/><path d="M6 15L16 25M6 25L16 15"/>
    </g>
    <path fill="currentColor" d="M11 20L9 7H14L21 19L48 21L55 14H79Q92 14 98 30Q101 39 84 39H63Q52 38 47 29Z"/>
    <path fill="var(--surface,#0a1423)" d="M60 18H71V29H58ZM74 18H81Q91 20 94 31H75Z"/>
  </svg>`;
  const path=prop?"M7 10L15 12L22 25L54 23L65 14H77L84 23L101 25V35L75 37L13 30Z":
    `M4 5H13L28 20H83Q92 20 98 26Q115 30 102 35H35L12 29Z`;
  const cabin=prop?"M67 16H76L81 24H65Z":"M87 23L94 26H86Z";
  return `<svg viewBox="0 0 112 50" role="img" aria-label="${esc(name)} · ${kind} illustration" width="96">
    <path fill="currentColor" d="${path}"/>
    <path d="${cabin}" fill="var(--surface,#0a1423)"/>
    ${prop?'<path stroke="currentColor" stroke-width="2" d="M104 16V44M48 14H85M53 14L65 32"/>' :
    `<path d="M33 26H82${wide?"M33 30H82":""}" stroke="var(--surface,#0a1423)" stroke-width="2" stroke-dasharray="2 3"/>
     <path d="M66 30L37 43H27L48 30Z" fill="var(--sky)"/><rect x="53" y="35" width="17" height="8" rx="3" fill="currentColor"/>`}
  </svg>`;
}

function profile(p, home, places) {
  const code = p.operator;
  const country = Object.hasOwn(countries, code) && countries[code];
  const carrier = country ? `<img class="carrier" alt="" src="${routeIcon(code + ".png")}">
    <img class="nation" alt="${country}" title="Operator country · ${country}" src="${routeIcon("flag-" + country + ".svg")}">` : "";
  const idCheck=identityCheck(p);
  const kind = aircraftIcon(idCheck.type)[0];
  const name = modelName(p.aircraft_type);
  const nation=registry(p.registration);
  const hardware=airframe(idCheck.type,kind);
  const normal=v=>String(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
  const registered=p.registration && normal(displayName(p))===normal(p.registration);
  const conflict=p.registration && /^Z[STU][A-Z]{3}$/.test(normal(p.callsign)) && !registered;
  const anonymous=p.ground && !p.registration && !p.aircraft_type && (!p.callsign || p.callsign.toLowerCase()===String(p.id).toLowerCase());
  const route = p.origin && p.destination ? `<div class="profile-route">
    ${endpoint(p.origin, places)} → ${endpoint(p.destination, places)}<small>${p.matchedRoute ? "Timetable match" : "Provider route"}</small></div>` : "";
  const bearing = fromHome(p, home);
  const metrics = [
    ["Registration", esc(p.registration)],
    ["Track", trackKnown(p.track) ? Math.round(p.track) % 360 + "° " + compass(p.track) : "Unknown"],
    ["Vertical speed", num(p.vertical_fpm, " ft/min")],
    ["Radar distance", esc(p.distance_km.toFixed(1)) + " km"],
    ["Movement", esc([phase(p),p.maneuver,p.runway_hint && "Est. RWY "+p.runway_hint].filter(Boolean).join(" · "))],
    ["Position time", clock(p.observed, true) + " · " + positionAge(p)],
  ];
  if (bearing) metrics.push(["From home", bearing]);
  if (p.eta) metrics.push(["Provider ETA", clock(p.eta)]);
  if (p.trend?.altitude != null) metrics.push(["Altitude change", trend(p.trend.altitude, "ft")]);
  if (p.trend?.speed != null) metrics.push(["Speed change", trend(p.trend.speed, "kt")]);
  return `<div class="extra">
    <div class="profile">${p.aircraft_type?`<span class="airframe-icon" title="${kind} · type silhouette">${illustration(kind,idCheck.type,name)}</span>`:""}<b>${esc(name || p.aircraft_type || "Unknown type")}</b>
      <small>${kind}${name ? " · " + esc(p.aircraft_type) : ""}</small>
      <small class="${idCheck.warning?"amber":"identity-note"}">ID confidence · ${idCheck.confidence}${idCheck.warning?" · "+esc(idCheck.warning):""}</small>
      ${hardware?`<small class="spec">${esc(hardware)}</small>`:""}
      ${nation?`<small>Registry · ${esc(nation)}</small>`:""}
      <small class="identity-note">${anonymous?"Unidentified ground contact · Radar ID only. This may be a surface vehicle.":name && p.registration?"Type and registration reported":name?"Type identified · Partial identity":"Limited identification"}</small>
      ${p.airline ? `<div class="operator">${carrier}${esc(p.airline)} ${esc(p.booking_code || p.flight_number || "")}</div><small>Airline inferred from callsign</small>` : ""}
      ${route}
      ${anonymous?"":!p.aircraft_type?'<small class="identity-note">The feed did not supply an aircraft type.</small>':!name?'<small class="identity-note">Type code reported. Model details unavailable.</small>':""}
      ${conflict?`<small class="amber">Callsign ${esc(p.callsign)} differs from registration ${esc(p.registration)}. They can legitimately differ. Sightings use the registration.</small>`:
        registered?'<small class="identity-note">Registration used as flight identifier</small>':!anonymous && !p.airline && p.callsign?'<small class="identity-note">No airline match for this callsign.</small>':""}
      ${anonymous?"":p.registration?`<button class="reg-history" data-action="registration-history" data-registration="${esc(p.registration)}">${icon("clock",15)} ${esc(p.registration)} · Sightings here ›</button>`:
        '<small class="identity-note">Registration unavailable. Only the reported identifier can be shown.</small>'}
    </div>
    ${metrics.map(([name, value]) => `<div><small>${name}</small><b>${value}</b></div>`).join("")}
  </div>`;
}

// Only look up a registration while its profile is open. A late reply may
// update the current matching profile, never the next selected aircraft.
export function profileVisits(card) {
  const button=()=>card.shadowRoot.querySelector(".profile .reg-history");
  const reg=button()?.dataset.registration;
  if (!reg || !card._hass.callWS) return;
  const source=card.preview?.source || card.icao;
  const key=JSON.stringify([card._hass.user?.id,source,card.icao,reg,card.data?.updated]);
  const display=result=>{
    const target=button();
    if (!result || target?.dataset.registration!==reg || card.profileQuery?.key!==key) return;
    const label=document.createElement("small");
    label.className="profile-visits";
    const stamp=t=>new Date(t+7200000).toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"})+" "+clock(t);
    label.textContent=`Retained visits · ${result.visits} · First ${stamp(result.first)} · Last ${stamp(result.last)} SAST`;
    if (result.visits===1) label.textContent+=" · First visit in retained history";
    if (result.sample>=20 && result.type_count===1 && result.model)
      label.textContent+=` · Locally rare · Only ${result.model} among ${result.sample} typed aircraft`;
    target.after(label);
  };
  if (card.profileQuery?.key===key) return display(card.profileQuery.result);
  const state=card.profileQuery={key};
  Promise.resolve(card._hass.callWS({type:"ha_airport_traffic_za/history",icao:card.icao,source,profile:reg}))
    .then(data=>display(state.result=data.profile)).catch(()=>{ /* The history shortcut stays available. */ });
}

export function details(p, open, home, places) {
  if (!p) return "";
  if (p.historical) return lastPosition(p, false);
  const route = p.origin && p.destination
    ? `${esc(p.origin)} → ${esc(p.destination)}` : esc(p.registration);
  const metric = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`;
  return `<section class="details">
   <button data-action="detail" aria-expanded="${open}" aria-label="Flight details for ${esc(displayName(p))}">
    <span class="mark">${jet(p.track, 25, identityCheck(p).type)}</span>
    <span class="identity"><strong>${esc(displayName(p))}</strong><small>${esc(p.aircraft_type)} · ${route}</small></span>
    ${metric("Altitude", p.ground ? "Ground" : num(p.altitude_ft, " ft"))}
    ${metric("Speed", num(p.speed_kt, " kt"))}
    ${p.calculated_eta ? metric("Calc. ETA", `<span class="mint eta-value">${estimate(p.calculated_eta)}</span>`) : metric("Distance", esc(p.distance_km.toFixed(1)) + " km")}
    ${icon("chevron", 16)}
   </button>${open ? profile(p, home, places) : ""}
  </section>`;
}

export function scopeInfo(p) {
  if (!p) return "";
  const name = modelName(p.aircraft_type) || p.aircraft_type || "Unknown type";
  const route = p.origin && p.destination ? " · " + p.origin + " → " + p.destination : "";
  const status = p.historical ? "Last seen" : p.uncertain ? "Uncertain" : p.ground ? "Ground" :
    [num(p.altitude_ft, " ft"), num(p.speed_kt, " kt"), trackKnown(p.track) ? compass(p.track) : "Track unknown"].join(" · ");
  return `<div class="scope-info"><b>${esc(displayName(p))}</b> ${esc(name + route)}
    <small>${status} · ${positionAge(p)}</small>
    ${readingWarning(p)?`<small class="amber">⚠ ${esc(readingWarning(p))}</small>`:""}</div>`;
}

export function lastPosition(p, selectable = true) {
  const inbound = ["final", "likely"].includes(p.approach);
  const tag = selectable ? "button" : "div";
  const number = p.flight_number || p.booking_code;
  return `<${tag} class="history" ${selectable ? `data-id="${esc(p.id)}"` : ""}>
    ${jet(p.track, 22, identityCheck(p).type)}
    <span><b>${esc(displayName(p))}${number && number !== p.callsign ? " · " + esc(number) : ""}</b>
    <small>${p.outcome ? esc(p.outcome)+(["Possible landing","Probable landing"].includes(p.outcome)?" · Unconfirmed":"") : inbound ? approachLabel[p.approach] + " · Landing unconfirmed" : "Last known position"}</small></span>
    <span>Last seen<small>${clock(p.observed)} SAST</small></span>
  </${tag}>`;
}

export function trafficRow(p, current) {
  const warning = readingWarning(p);
  const climb = Number(p.vertical_fpm) || 0;
  const status = p.ground ? "Ground" : num(p.altitude_ft, " ft");
  return `<button class="row traffic ${p === current ? "chosen" : ""}" data-id="${esc(p.id)}" aria-pressed="${p === current}">
    <span class="badge" style="color:${p.colour}" title="${p.colourLabel}">${jet(p.track, 21, identityCheck(p).type)}</span>
    <div><b>${p.starred?'<span class="amber">★ </span>':""}${esc(displayName(p))}</b><small>${esc(p.aircraft_type)} · ${esc(p.registration)}</small>${warning ? `<small class="amber quality">⚠ ${esc(warning)}</small>` : ""}</div>
    <div>${num(p.speed_kt, " kt")}<small>${esc(p.distance_km.toFixed(1))} km</small></div>
    <div>${status}<small>${Math.abs(climb) > 125 ? icon(climb > 0 ? "up" : "down", 13) : ""}${esc(phase(p))}</small></div>
  </button>`;
}

export function liveBoard(rows, tab, planes) {
  if (!rows)
    return empty(
      "Movement data unavailable",
      "Check the Live arrivals and Live departures sensors.",
      "warning",
    );
  if (!rows.length)
    return tab === "arrivals"
      ? empty(
          "No approaching aircraft",
          "No landings detected in the last 20 minutes.",
          "ground",
        )
      : empty(
          "No departures detected",
          "Showing the last 20 minutes.",
          "flight",
        );
  return rows
    .map((r) => {
      const eta = r.time_source === "calculated";
      const active = planes.some((p) => p.id === r.id);
      const tag = active ? "button" : "div";
      const action = active
        ? `data-id="${esc(r.id)}" title="Show aircraft on radar"`
        : "";
      return `<${tag} class="row movement" ${action}>
      <span class="badge ${eta ? "mint" : ""}">${icon(eta ? "ground" : tab === "arrivals" ? "check" : "flight", 20)}</span>
      <div><b>${esc(displayName(r))}</b><small>${esc(r.aircraft_type || r.registration)}${r.runway_hint?" · Est. RWY "+esc(r.runway_hint):""}</small></div>
      <div class="${eta ? "mint" : ""}">${esc(approachLabel[r.approach] || r.status)}<small>${eta ? num(r.airport_distance_km, " km") : esc(r.registration)}</small></div>
      <div><b>${eta ? estimate(r.time) : clock(r.time)}</b><small>${eta ? "Calc. ETA" : "Observed"}</small></div></${tag}>`;
    })
    .join("");
}

export function schedule(rows) {
  if (!rows) return empty("Schedule unavailable", "", "warning");
  if (!rows.length) return empty("No scheduled flights returned.", "", "clock");
  return rows
    .map(
      (r) => `<div class="row schedule">
    <div><b>${esc(r.flight)}</b><small>${esc(r.aircraft_type)}</small></div>
    <div>${esc(r.airport)}<small>${r.cancelled ? "Cancelled" : r.en_route ? "En route" : esc(r.status)}</small></div>
    <div>${clock(r.time)}<small class="${r.delay_min >= 15 ? "amber" : ""}">${r.delay_min > 0 ? "+" + num(r.delay_min, " min") : r.estimated ? "Est." : "Sched."}</small></div>
    </div>`,
    )
    .join("");
}

const routeIcon = (file) => new URL("routes/" + file, import.meta.url).href;
function endpoint(code, places, fallback) {
  const place = places?.[code];
  const flag = /^[A-Z]{2}$/.test(place?.country)
    ? `<img class="nation" alt="${place.country}" src="${routeIcon("flag-" + place.country + ".svg")}">`
    : "";
  const city = place?.city || fallback;
  return `<span>${flag}${esc(city || code)}${city && code ? ` <em>${esc(code)}</em>` : ""}</span>`;
}

function duration(r) {
  const mins = r.duration_min;
  if (!Number.isFinite(mins)) return "";
  return [
    mins >= 60 ? Math.floor(mins / 60) + "h" : "",
    mins % 60 ? (mins % 60) + "m" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function routePanel(r, places, active, from, to) {
  const metric = (name, value) =>
    value != null && value !== ""
      ? `<div><small>${name}</small><b>${esc(value)}</b></div>`
      : "";
  const airport = (code) =>
    places?.[code]?.name || (code === r.airport && r.city) || code;
  return `<div class="route-panel">
    ${metric("From", airport(from))}
    ${metric("To", airport(to))}
    ${metric(r.duration_source === "scheduled" ? "Scheduled duration" : "Estimated duration", duration(r))}
    ${metric("Direct distance", r.distance_km != null ? num(r.distance_km, " km") : null)}
    ${metric("Timetable status", r.reported_status)}
    ${metric("Callsign", r.callsign)}
    ${metric("Registration", active?.registration || r.registration)}
    ${metric("Aircraft", active?.aircraft_type || r.aircraft_type)}
    ${
      active
        ? `${metric("Altitude", active.ground ? "Ground" : num(active.altitude_ft, " ft"))}
      ${metric("Speed", num(active.speed_kt, " kt"))}
      <button data-id="${esc(active.id)}" class="locate">${icon("radar", 17)} Show on radar</button>`
        : ""
    }
    ${!from || !to ? "<small>Route information unavailable for this flight.</small>" : ""}
  </div>`;
}

export function timetable(board, tab, planes, expanded) {
  const rows = board?.[tab];
  if (!rows)
    return empty(
      "Timetable unavailable",
      "Live radar works independently.",
      "warning",
    );
  if (!rows.length)
    return empty(
      "No scheduled flights in view",
      "No recent matches or upcoming services in this window.",
      "clock",
    );
  const date = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", {
      timeZone: "Africa/Johannesburg",
      day: "numeric",
      month: "short",
    });
  const labels = { approaching: "Runway ETA", landed: "Landed", departed: "Departed" };
  return (
    '<small class="timing-note">Radar estimates use runway times. Gate times may vary.</small>' +
    rows
      .map((r) => {
        const key = [tab, r.flight, r.scheduled].join("|");
        const open = expanded === key;
        const delta = r.delay_min;
        const matched = Number.isFinite(delta);
        const active =
          matched &&
          r.id &&
          planes.find(
            (p) =>
              p.id === r.id &&
              (!p.registration ||
                !r.registration ||
                p.registration === r.registration),
          );
        const overdue = matched && r.movement === "approaching" && waiting(r.time);
        const status = overdue ? "Awaiting update" : matched
          ? delta === 0
            ? "On time"
            : Math.abs(delta) + " min " + (delta > 0 ? "late" : "early")
          : r.reported_status ||
            (r.cancelled ? "Cancelled / diverted" : "Awaiting radar");
        const tone = overdue ? "" : r.cancelled
          ? "cancel"
          : delta > 0 || (!matched && /delay/i.test(status))
            ? "late"
            : matched || /en route|on-time/i.test(status)
              ? "early"
              : "";
        const day =
          date(r.scheduled) === date(board.updated)
            ? ""
            : date(r.scheduled) + " · ";
        const origin =
          r.origin || (tab === "arrivals" ? r.airport : board.home_airport);
        const dest =
          r.destination ||
          (tab === "arrivals" ? board.home_airport : r.airport);
        const airline = /^[A-Z]{3}$/.test(r.operator)
          ? `<img class="carrier" src="${routeIcon(r.operator + ".png")}" alt="">`
          : jet(45, 19);
        const length = duration(r);
        return `<section class="journey">
        <button data-flight="${esc(key)}" aria-expanded="${open}">
          <span class="carrier-line">${airline}<b>${esc(r.flight)}</b><span>${esc(r.airline || r.callsign || "")}</span>${icon("chevron", 15)}</span>
          <span class="route">${endpoint(origin, board.places, tab === "arrivals" ? r.city : null)}<span aria-label="to">→</span>${endpoint(dest, board.places, tab === "departures" ? r.city : null)}</span>
          <span class="journey-times">
            <span><small>${day}Scheduled</small><b>${clock(r.scheduled)}</b></span>
            ${length ? `<span><small>${r.duration_source === "scheduled" ? "Duration" : "Est. duration"}</small><b>${length}</b></span>` : ""}
            <span class="journey-status ${tone}">${matched && !overdue ? `<small>${esc(labels[r.movement])} ${clock(r.time)}</small>` : ""}<b>${esc(status)}</b></span>
          </span>
        </button>
        ${open && !r.cancelled && !["landed", "departed"].includes(r.movement) ? `<button class="watch" data-watch="${esc(key)}">${icon("bell", 16)} Watch ${esc(r.flight)}</button>` : ""}
        ${open ? routePanel(r, board.places, active, origin, dest) : ""}
      </section>`;
      })
      .join("")
  );
}

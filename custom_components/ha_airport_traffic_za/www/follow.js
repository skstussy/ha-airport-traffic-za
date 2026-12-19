// Follow is local to this tab. Save only the selected aircraft's sampled
// offsets and readings, never HA state, credentials or the home coordinates.
import { ageLabel, displayName, trackKnown } from "./aircraft.js";
import { phase, refreshStatus } from "./tracking.js";
import { clock, esc, num } from "./ui.js";

const limit = 120;
const interval = card => (card.data?.radar_interval_seconds || 210) * 1000;
const timeout = card => Math.max(900000, 2 * interval(card) + 150000);
const storageKey = card =>
  JSON.stringify(["airport-follow-v1", card._hass.user?.id, card.config.entity, card.icao]);

function save(card) {
  try {
    if (card.session) sessionStorage.setItem(storageKey(card), JSON.stringify(card.session));
    else sessionStorage.removeItem(storageKey(card));
  } catch { /* Storage may be disabled in a dashboard webview. */ }
}

export function stopFollow(card) {
  if (card.session) {
    card.session = null;
    save(card);
  }
  card.follow = null;
  card.lost = false;
}

function restore(card) {
  try {
    const s = JSON.parse(sessionStorage.getItem(storageKey(card)));
    if (!s || typeof s.id !== "string" || !Array.isArray(s.points) ||
        !s.points.length || s.points.length > limit ||
        !s.points.every(p => p && [p.time, p.x, p.y].every(Number.isFinite))) return;
    if (s.points.at(-1).time + timeout(card) <= Date.now()) {
      save(card);
      return;
    }
    card.session = s;
    card.zoom = [1, 2, 4, 8].includes(s.zoom) ? s.zoom : 1;
  } catch { /* Ignore a corrupted or inaccessible session. */ }
}

export function startFollow(card, id) {
  const p = card.planes.find(p => p.id === id);
  if (!p || !Number.isFinite(Date.parse(p.observed))) return;
  card.query = "";
  card.filter = card.category = "all";
  card.session = { id, auto: true, points: [], registration: p.registration };
  updateFollow(card);
}

export function setZoom(card, zoom, auto = false) {
  card.zoom = zoom;
  if (card.session) {
    card.session.auto = auto;
    card.session.zoom = card.zoom = auto ?
      autoZoom(card, card.planes.find(p => p.id === card.session.id)) : zoom;
    save(card);
  }
}

// Fit the last fix, nearby airport and one minute of straight-line motion.
// Avoid jumping in too far on an en-route jet or a low-quality report.
function autoZoom(card, p) {
  if (!p || p.uncertain) return card.zoom;
  const radius = card.data.radius_km;
  const horizon = (p.speed_kt || 0) * 1.852 / 60;
  const detail = p.ground ? 3 : p.approach === "final" ? 6 :
    p.altitude_ft > 10000 || p.speed_kt > 300 ? 25 : 12;
  const needed = Math.max(detail, horizon * 1.5,
    p.approach ? (p.airport_distance_km ?? p.distance_km) * 1.2 : 0);
  return [8, 4, 2, 1].find(z => radius / z >= needed) || 1;
}

export function updateFollow(card) {
  if (card.online && !card.restored) {
    card.restored = true;
    restore(card);
  }
  const s = card.session;
  if (!s) return;
  const prev = s.points.at(-1);
  const now = Date.now();
  const p = card.planes.find(p => p.id === s.id);
  const time = Date.parse(p?.observed);
  if ((prev && (prev.time > now + 10000 || now >= prev.time + timeout(card))) ||
      (p && s.registration && p.registration && p.registration !== s.registration)) {
    stopFollow(card);
    card.view = [0,0];
    card.zoom = card.options.zoom;
    return;
  }
  const valid = p && Number.isFinite(time) && time <= now + 10000 &&
    time > now - timeout(card) && (!prev || time >= prev.time);
  if (valid && (!prev || time > prev.time)) {
    s.name = displayName(p);
    s.registration ||= p.registration;
    s.points.push({ time, x: p.east_km, y: p.north_km, alt: p.altitude_ft,
      speed: p.speed_kt, track: p.track, uncertain: !!p.uncertain,
      gap: !!s.missed || !!prev && time - prev.time > interval(card) + 120000 });
    s.points = s.points.slice(-limit);
    s.missed = false;
    s.zoom = card.zoom = s.auto ? autoZoom(card, p) : card.zoom;
    save(card);
  }
  const last = s.points.at(-1);
  if (!last) return stopFollow(card);
  const overdue = last.time + interval(card) + 150000;
  card.lost = !valid || !!s.missed || now >= overdue;
  if (card.lost && !s.missed) {
    s.missed = true;
    save(card);
  }
  card.follow = card.lost ? null : s.id;
  card.selected = s.id;
  card.view = card.lost ? [last.x, last.y] : [p.east_km, p.north_km];
  card.followDeadline = card.lost ? last.time + timeout(card) : overdue;
}

export function followTrail(s) {
  return s.points.map(p => [p.x, p.y, p.gap, p.uncertain]);
}


export function projectionSeconds(points) {
  const last = points.at(-1), prev = points.at(-2);
  if (last.uncertain || !trackKnown(last.track) || last.speed < 10) return 0;
  if (!prev || last.gap || prev.uncertain || !trackKnown(prev.track)) return 60;
  const angle = Math.abs(last.track - prev.track);
  return Math.min(angle, 360 - angle) > 30 ? 30 : 60;
}

function chart(points, key, label, unit) {
  const last = points.at(-1), prior = points.at(-2);
  const first = points[0].time, span = last.time - first;
  const usable = p => p && !p.uncertain && Number.isFinite(p[key]);
  const values = points.filter(usable).map(p => p[key]);
  const min = Math.min(...values), max = Math.max(...values);
  const change = usable(last) && usable(prior) && !last.gap ?
    Math.round(last[key]) - Math.round(prior[key]) : null;
  const reading = change === null ? num(usable(last) ? last[key] : null, unit) :
    change === 0 ? "Steady" : (change > 0 ? "↑ " : "↓ ") + num(Math.abs(change), unit);
  const range = !values.length ? "No readings" : min === max ? num(min, unit) :
    num(min) + " – " + num(max, unit);
  let previous, lines = "", dots = "";
  for (const p of points) {
    if (!usable(p)) {
      previous = null;
      continue;
    }
    const x = span ? 7 + 186 * (p.time - first) / span : 100;
    const y = max === min ? 20 : 35 - 30 * (p[key] - min) / (max - min);
    if (previous && !p.gap) lines += `M${previous}L${x},${y}`;
    // Draw the dots outside the stretched line viewport so they stay round.
    dots += `<circle cx="${x / 2}%" cy="${y * 2.5}%" r="${p === last ? 3.5 : 2.5}"><title>${clock(p.time,true)} · ${num(p[key],unit)}</title></circle>`;
    previous = [x, y];
  }
  const hint = change === null ? "Latest reading" : "Change since previous report";
  return `<div class="series ${key}"><small>${label}</small>
    <b title="${hint}">${reading}</b>
    <svg role="img" aria-label="${label} · ${range} · ${hint} · ${reading}">
      <svg viewBox="0 0 200 40" preserveAspectRatio="none">
        <path stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" d="${lines}"/>
      </svg>
      <g fill="currentColor">${dots}</g></svg>
    <small>${values.length > 1 ? range : values.length ? "One reading" : "No readings"}</small></div>`;
}

// The feed's next poll is timed from the radar snapshot. Aircraft observation
// times may be older, including when a provider repeats the same position.
function signal(card) {
  const last = card.session.points.at(-1);
  if (card.lost) return ["lost", "Signal lost", "Waiting until " + clock(card.followDeadline,true) + " SAST"];
  const now = Date.now(), period = interval(card);
  const { next, delayed } = refreshStatus(card.data.updated, period / 1000, now);
  const age = now - last.time;
  if (delayed || Date.parse(card.data.updated) - last.time > period + 15000)
    return ["amber", "Delayed", delayed ? "Radar refresh overdue" : next];
  if (last.uncertain) return ["amber", "Low confidence", next];
  if (age >= Math.min(90000, period)) return ["awaiting", "Awaiting refresh", next];
  return ["mint", last.gap ? "Contact restored" : "Tracking", next];
}

export function signalLabel(card) {
  const [tone, status] = signal(card);
  return `<span data-signal class="${tone}" role="status">${status}</span>`;
}

export function tickFollow(card) {
  if (!card.session) return;
  const [tone, status, next] = signal(card);
  for (const label of card.shadowRoot.querySelectorAll("[data-signal]")) {
    if (label.textContent !== status) {
      label.className = tone;
      label.textContent = status;
    }
  }
  const refresh = card.shadowRoot.querySelector("[data-refresh]");
  if (refresh && refresh.textContent !== next) refresh.textContent = next;
}

export function followPanel(card, p) {
  const s = card.session;
  if (!s) return "";
  const points = s.points, last = points.at(-1);
  const note = last.uncertain ? "Uncertain reading omitted" :
    points.length === 1 ? "Waiting for next report" : last.gap ? "Gap in coverage" : "Change since last report";
  const prediction = !card.lost && card.options.vectors && !p.ground &&
    p.speed_kt <= 750 && projectionSeconds(points);
  const end = last.time + prediction * 1000;
  return `<section class="tracker" aria-label="Aircraft tracking">
    <div class="track-row">
      <b>${esc(s.name)} ${signalLabel(card)}</b>
      <button data-action="auto" aria-pressed="${s.auto === true}" ${card.lost ? "disabled" : ""}>Auto zoom</button>
      <button data-action="stop-follow">Stop</button>
    </div>
    <div class="track-meta"><small>${card.lost ? "Last seen" : esc(phase(p))} · <span data-age="${last.time}">${ageLabel(last.time)}</span> · ${points.length} report${points.length === 1 ? "" : "s"}</small>
      <small data-refresh>${signal(card)[2]}</small></div>
    <div class="series-grid">${chart(points,"alt","Altitude"," ft")}${chart(points,"speed","Ground speed"," kt")}</div>
    <small>${points.length > 1 ? clock(points[0].time,true) + " – " : ""}${clock(last.time,true)} SAST · ${note}</small>
    ${prediction ? `<small data-projection-end="${end}">${predictionNote(end)}</small>` : ""}
  </section>`;
}

export function predictionNote(end) {
  const left = Math.ceil((end - Date.now()) / 1000);
  return left > 0 ? "Prediction expires in " + left + "s" :
    "Prediction expired · Showing last report";
}

// Follow is local to this tab. Save only the selected aircraft's sampled
// offsets and readings, never HA state, credentials or the home coordinates.
import { ageLabel, displayName, trackKnown } from "./aircraft.js";
import { approachLabel } from "./tracking.js";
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
  card.followDeadline = card.lost ? last.time + timeout(card) :
    now < last.time + 90000 ? last.time + 90000 : overdue;
}

export function followTrail(s) {
  return s.points.map(p => [p.x, p.y, p.gap, p.uncertain]);
}

function phase(p) {
  if (p.uncertain) return "Uncertain";
  if (p.ground) return p.movement || "On ground";
  if (p.approach) return approachLabel[p.approach];
  if (p.vertical_fpm > 125) return "Climbing";
  if (p.vertical_fpm < -125) return "Descending";
  if (Number.isFinite(p.vertical_fpm)) return p.altitude_ft >= 18000 ? "Likely cruise" : "Level flight";
  return p.movement || "Airborne";
}

export function projectionSeconds(points) {
  const last = points.at(-1), prev = points.at(-2);
  if (last.uncertain || !trackKnown(last.track) || last.speed < 10) return 0;
  if (!prev || last.gap || prev.uncertain || !trackKnown(prev.track)) return 60;
  const angle = Math.abs(last.track - prev.track);
  return Math.min(angle, 360 - angle) > 30 ? 30 : 60;
}

function chart(points, key, label, unit) {
  const first = points[0].time, span = points.at(-1).time - first;
  const values = points.filter(p => !p.uncertain && Number.isFinite(p[key])).map(p => p[key]);
  const min = Math.min(...values), max = Math.max(...values);
  const value = points.at(-1).uncertain ? null : points.at(-1)[key];
  let previous, lines = "", dots = "";
  for (const p of points) {
    if (p.uncertain || !Number.isFinite(p[key])) {
      previous = null;
      continue;
    }
    const x = 4 + 192 * (p.time - first) / (span || 1);
    const y = max === min ? 20 : 35 - 30 * (p[key] - min) / (max - min);
    if (previous && !p.gap) lines += `M${previous}L${x},${y}`;
    dots += `<circle cx="${x}" cy="${y}" r="2.5"><title>${clock(p.time,true)} · ${num(p[key],unit)}</title></circle>`;
    previous = [x, y];
  }
  const summary = values.length ? num(min,unit) + " to " + num(max,unit) : "No readings";
  return `<div class="series ${key}"><small>${label}</small><b>${num(value,unit)}</b>
    <svg role="img" aria-label="${label} · ${summary}" viewBox="0 0 200 40" preserveAspectRatio="none">
      <path stroke="currentColor" fill="none" stroke-width="2" d="${lines}"/>
      <g fill="currentColor">${dots}</g></svg></div>`;
}

export function followPanel(card, p) {
  const s = card.session;
  if (!s) return "";
  const points = s.points, last = points.at(-1);
  const aging = Date.now() >= last.time + 90000;
  const status = card.lost ? "Signal lost" :
    p.uncertain ? "Low confidence" : aging ? "Aging report" :
    points.length === 1 ? "First report" : last.gap ? "Contact restored" : "Tracking";
  const note = card.lost ? "Waiting until " + clock(card.followDeadline,true) :
    p.uncertain ? "Uncertain reading omitted" : points.length === 1 ?
    "Waiting for next report" : "Observed readings";
  const prediction = !card.lost && card.options.vectors && !p.ground &&
    p.speed_kt <= 750 && projectionSeconds(points);
  const end = last.time + prediction * 1000;
  return `<section class="tracker" aria-label="Aircraft tracking">
    <div class="track-row">
      <b>${esc(s.name)} <span class="${card.lost || p.uncertain || aging ? "amber" : "mint"}">${status}</span></b>
      <button data-action="auto" aria-pressed="${s.auto === true}" ${card.lost ? "disabled" : ""}>Auto zoom</button>
      <button data-action="stop-follow">Stop</button>
    </div>
    <small>${card.lost ? "Last seen" : esc(phase(p))} · <span data-age="${last.time}">${ageLabel(last.time)}</span> · ${points.length} report${points.length === 1 ? "" : "s"}</small>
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

// Follow is local to this tab. Keep aircraft identity, offsets and instrument
// readings, never HA state, credentials or the home coordinates.
import { ageLabel, compass, displayName, fromHome, modelName, trackKnown } from "./aircraft.js";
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
  card.replay = null;
  card.scrubbing = false;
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
        !s.points.every((p,i) => p && [p.time, p.x, p.y].every(Number.isFinite) &&
          p.time > 0 && p.time <= Date.now() + 10000 && (!i || p.time > s.points[i-1].time))) return;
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
    s.started ??= prev?.time ?? now;
    s.points.push({ time, x: p.east_km, y: p.north_km, alt: p.altitude_ft,
      name: s.name, type: p.aircraft_type, airline: p.airline, vertical: p.vertical_fpm,
      ground: !!p.ground, phase: phase(p), approach: !!p.approach,
      speed: p.speed_kt, track: p.track, uncertain: !!p.uncertain,
      gap: !!s.missed || !!prev && time - prev.time > interval(card) + 120000 });
    s.points = s.points.slice(-limit);
    s.missed = false;
    s.zoom = s.auto ? autoZoom(card, p) : card.zoom;
    if (!card.replay) card.zoom = s.zoom;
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
  const fix = card.replay?.points[card.replay.index];
  card.view = fix ? [fix.x, fix.y] : card.lost ? [last.x, last.y] : [p.east_km, p.north_km];
  card.followDeadline = card.lost ? last.time + timeout(card) : overdue;
}

// Replay holds a snapshot of the current session. Live collection, expiry
// and registration checks keep running independently of the playback cursor.
export function replayAction(card, action, index) {
  const points = card.replay?.points || card.session?.points;
  if (action === "live-follow" || !points || points.length < 2) {
    card.replay = null;
    if (card.session?.zoom) card.zoom = card.session.zoom;
    return;
  }
  const r = card.replay ||= { points: points.slice(), index: 0, playing: false };
  if (action === "scrub") {
    r.playing = false;
    r.index = Math.max(0, Math.min(points.length - 1, index));
  } else {
    if (r.index === points.length - 1) r.index = 0;
    r.playing = !r.playing;
    r.next = Date.now() + 1000;
  }
}

export function replayFrame(card) {
  const r = card.replay;
  if (!r) return null;
  const fix = r.points[r.index];
  return {
    id: card.session.id, callsign: fix.name || card.session.name,
    registration: card.session.registration, aircraft_type: fix.type,
    observed: new Date(fix.time).toISOString(), east_km: fix.x, north_km: fix.y,
    altitude_ft: fix.alt, speed_kt: fix.speed, track: fix.track, vertical_fpm: fix.vertical,
    ground: fix.ground, uncertain: fix.uncertain, distance_km: Math.hypot(fix.x, fix.y),
  };
}

export function tickReplay(card, now) {
  const r = card.replay;
  if (!r?.playing || now < r.next || card.drag || card.scrubbing ||
      card.shadowRoot.querySelector("dialog[open]")) return;
  r.next = now + 1000;
  r.index++;
  if (r.index >= r.points.length - 1) r.playing = false;
  card.render();
}

export function sampleLabel(fix) {
  return clock(fix.time, true) + " SAST · " + (fix.uncertain ? "Uncertain" :
    num(fix.alt, " ft") + " · " + num(fix.speed, " kt"));
}

export function timeline(card, compact = false) {
  if (!card.session) return "";
  const r = card.replay;
  const points = r?.points || card.session.points;
  if (points.length < 2) return "";
  const index = r?.index ?? points.length - 1;
  const play = r?.playing ? "Pause" : r && index < points.length - 1 ? "Play" : "Replay";
  return `<div class="timeline">
    <button data-action="play-follow">${play}</button>
    <input type="range" data-timeline aria-label="Recorded position" min="0" max="${points.length - 1}"
      value="${index}" aria-valuetext="${sampleLabel(points[index])}">
    <button data-action="live-follow" ${r ? "" : "disabled"}>${r ? "Go live" : "Latest"}</button>
    <small data-sample>${compact ? "" : r ? sampleLabel(points[index]) : clock(points[0].time,true) + " – " + clock(points.at(-1).time,true) + " SAST"}</small>
    ${!compact && (card.options.trails || r) ? '<small class="trail-key">Trail <span>↑ Climb</span><span>↓ Descent</span><span>— Level / unknown</span></small>' : ""}
  </div>`;
}

export function followTrail(card) {
  const r = card.replay;
  const points = r ? r.points.slice(0, r.index + 1) : card.session.points;
  return points.map((p, i) => {
    const prior = points[i-1];
    const delta = Number.isFinite(p.alt) && Number.isFinite(prior?.alt) ? p.alt - prior.alt : 0;
    const color = delta > 0 ? "#61f2d2" : delta < 0 ? "#8acaff" : "#bac8de";
    return [p.x, p.y, p.gap, p.uncertain, color];
  });
}

export function projectionSeconds(points) {
  const last = points.at(-1), prev = points.at(-2);
  if (last.uncertain || last.ground || !trackKnown(last.track) ||
      !Number.isFinite(last.speed) || last.speed < 10 || last.speed > 750) return 0;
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

function signalLabel(card) {
  const [tone, status] = signal(card);
  return `<span data-signal class="${tone}" role="status">${status}</span>`;
}

function elapsedTime(start, end) {
  const elapsed = Math.max(0, Math.floor((end - start) / 1000));
  return Math.floor(elapsed / 60) + "m " + elapsed % 60 + "s";
}

export function tickFollow(card) {
  if (!card.session) return;
  const duration = card.shadowRoot.querySelector("[data-duration-start]");
  if (duration) duration.textContent = elapsedTime(Number(duration.dataset.durationStart), Date.now());
  const [tone, status, next] = signal(card);
  for (const label of card.shadowRoot.querySelectorAll("[data-signal]")) {
    if (label.textContent !== status) {
      label.className = tone;
      label.textContent = status;
    }
  }
  const edge = card.shadowRoot.querySelector("[data-edge]");
  if (edge && Date.now() >= Number(edge.dataset.edge)) edge.remove();
  const refresh = card.shadowRoot.querySelector("[data-refresh]");
  const label = next.replace("Next in","Radar in");
  if (refresh && refresh.textContent !== label) refresh.textContent = label;
}

// Intersect the ground-track ray with the configured coverage circle, in km.
// This is a straight-line estimate, independent of the displayed radar zoom.
function boundary(fix, radius) {
  if (fix.approach || fix.gap || !projectionSeconds([fix]) || !(radius > 0)) return "";
  const angle = fix.track * Math.PI / 180;
  const along = fix.x * Math.sin(angle) + fix.y * Math.cos(angle);
  const remaining = radius ** 2 - fix.x ** 2 - fix.y ** 2;
  if (remaining < 0) return "";
  const km = Math.sqrt(along ** 2 + remaining) - along;
  const exit = fix.time + km * 3600000 / (fix.speed * 1.852);
  if (exit <= Date.now()) return "";
  return `<small data-edge="${exit}">Est. coverage exit ~${clock(exit)} SAST · if course holds</small>`;
}

function course(p) {
  return trackKnown(p.track) ? Math.round(p.track) % 360 + "° " + compass(p.track) : "—";
}

function phaseText(card, p) {
  if (card.replay) return card.replay.points[card.replay.index].phase || "Recorded";
  return card.lost ? "Last seen" : phase(p);
}

export function compactFollow(card, p) {
  const r = card.replay;
  const fix = r ? r.points[r.index] : card.session.points.at(-1);
  const age = `<span data-age="${fix.time}">${ageLabel(fix.time)}</span>`;
  return `<div class="scope-info compact-follow">
    <b>${esc(fix.name || card.session.name)}</b>
    ${r ? `<strong class="amber">Replay · ${clock(fix.time,true)} SAST</strong>` : signalLabel(card) + " · " + age}
    <small>${esc(phaseText(card,p))} · ${num(fix.alt," ft")} · ${num(fix.speed," kt")} · ${course(fix)}</small>
    ${timeline(card,true)}
  </div>`;
}

export function followPanel(card, p, home) {
  const s = card.session;
  if (!s) return "";
  const r = card.replay;
  const points = r ? r.points.slice(0,r.index+1) : s.points, last = points.at(-1);
  const current = !r && !card.lost;
  const aircraft = current ? p : last;
  const type = current ? p.aircraft_type : last.type;
  const identity = [aircraft.airline, modelName(type) || type, s.registration].filter(Boolean).join(" · ");
  const note = last.uncertain ? "Uncertain reading omitted" : last.gap ? "Gap in coverage" :
    points.length > 1 ? "Change since last report" : r ? "First recorded position" : "Waiting for next report";
  const prediction = current && card.options.vectors && projectionSeconds(points);
  const end = last.time + prediction * 1000;
  const bearing = current && fromHome(p,home);
  const start = Number.isFinite(s.started) ? s.started : points[0].time;
  const duration = r ? elapsedTime(points[0].time, last.time) :
    `<span data-duration-start="${start}">${elapsedTime(start, Date.now())}</span>`;
  const metric = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`;
  return `<section class="tracker" aria-label="Aircraft tracking">
    <div class="track-row">
      <b>${esc(last.name || s.name)} ${r ? `<span class="amber">Replay · ${r.index+1}/${r.points.length}</span>` : signalLabel(card)}</b>
      <button data-action="auto" aria-pressed="${s.auto === true}" ${card.lost || r ? "disabled" : ""}>Auto zoom</button>
      <button data-action="stop-follow">Stop</button>
    </div>
    ${identity ? `<small class="airframe">${esc(identity)}</small>` : ""}
    <div class="track-meta"><strong>${esc(phaseText(card,p))}</strong>
      <small>${duration} · ${points.length} report${points.length === 1 ? "" : "s"}</small></div>
    <div class="instruments">
      ${metric("Altitude",num(last.alt," ft"))}
      ${metric("Ground speed",num(last.speed," kt"))}
      ${metric("Track",course(last))}
      ${metric("Vertical speed",num(last.vertical," ft/min"))}
    </div>
    ${bearing ? `<small>From home · ${esc(bearing)}</small>` : ""}
    <div class="track-meta timing">
      <small>${r ? "Recorded" : "Position"} · ${r ? clock(last.time,true) + " SAST" : `<span data-age="${last.time}">${ageLabel(last.time)}</span>`}</small>
      ${r ? `<small>${card.online ? "List shows live data" : "Radar offline"}</small>` : `<small data-refresh>${signal(card)[2].replace("Next in","Radar in")}</small>`}
    </div>
    <div class="series-grid">${chart(points,"alt","Altitude"," ft")}${chart(points,"speed","Ground speed"," kt")}</div>
    <small>${note}</small>
    ${prediction ? `<small data-projection-end="${end}" data-turn="${prediction === 30}">${predictionNote(end, prediction === 30)}</small>` : ""}
    ${prediction === 60 ? boundary(last, card.data.radius_km) : ""}
  </section>`;
}

export function predictionNote(end, turn = false) {
  const left = Math.ceil((end - Date.now()) / 1000);
  return left > 0 ? "Prediction expires in " + left + "s" + (turn ? " · Turn detected" : "") :
    "Prediction expired · Showing last report";
}

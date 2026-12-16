// HA Airport Traffic ZA • local map, no external scripts or tile requests.
import geography from "./map.js";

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
const point = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
const plane =
  "M0 -14 Q2 -14 2 -9 L2 -4 12 3 12 6 2 3 1.5 9 5 12 5 14 0 12 -5 14 -5 12 -1.5 9 -2 3 -12 6 -12 3 -2 -4 -2 -9 Q-2 -14 0 -14Z";
const colours = { air: "#58e5ca", ground: "#ffbe71", active: "#ffffff" };

function basemap(data, scale) {
  const [lat, lon] = data.centre;
  const project = ([x, y]) => [
    300 + (x - lon) * 111.195 * Math.cos(((lat + y) * Math.PI) / 360) * scale,
    250 - (y - lat) * 111.195 * scale,
  ];
  const layer = (name, fill, stroke, width) => {
    const paths = geography[name].filter(
      (line) =>
        name === "land" ||
        line.some(
          ([x, y]) =>
            Math.abs(x - lon) < 5 / scale && Math.abs(y - lat) < 4 / scale,
        ),
    );
    const d = paths
      .map((line) => "M" + line.map((p) => point(...project(p))).join("L"))
      .join("");
    return d
      ? `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
      : "";
  };
  const towns = geography.places
    .map((p) => {
      const [x, y] = project(p);
      if (
        x < 25 ||
        x > 575 ||
        y < 25 ||
        y > 475 ||
        Math.hypot(x - 300, y - 250) < 35
      )
        return "";
      return `<text x="${x}" y="${y}" fill="#7599af" text-anchor="middle" font-size="14">${esc(p[2])}</text>`;
    })
    .join("");
  const [x, y] = project([...data.airport_position].reverse());
  return `<rect width="600" height="500" fill="#071522"/>
    ${layer("land", "#102636", "#36586e", 1.5)}
    ${layer("roads", "none", "#244357", 1)}
    ${layer("rivers", "none", "#164760", 1.4)}
    ${layer("lakes", "#071522", "#265065", 1)}
    ${towns}
    <g transform="translate(${point(x, y)})">
      <rect x="-5" y="-5" width="10" height="10" fill="#9eadff" transform="rotate(45)"/>
      <text y="24" fill="#c6d0fc" text-anchor="middle" font-size="14" font-weight="700">${esc(data.iata)}</text>
    </g>`;
}

function grid(range) {
  let markup = "";
  for (let i = 0; i < 360; i += 5) {
    markup += `<path transform="rotate(${i} 300 250)" d="M300 23v${i % 30 ? 4 : 10}" stroke="#73919f"/>`;
  }
  for (let r = 1; r <= 4; r++) {
    markup += `<circle cx="300" cy="250" r="${r * 56}" fill="none" stroke="#709baa"
      stroke-opacity="${r === 4 ? 0.55 : 0.33}" stroke-dasharray="${r === 4 ? "none" : "4 4"}"/>
      <text x="307" y="${246 - r * 56}" fill="#92b1c4" font-size="12">${+((range * r) / 4).toFixed(1)}</text>`;
  }
  return `<path d="M76 250H524 M300 26V474" stroke="#8dc1cc" opacity=".28"/>
    ${markup}<text x="300" y="16" text-anchor="middle" fill="#e0f1fc" font-size="13">N</text>`;
}

function targets(planes, selected, trails, scale) {
  const labels = [];
  return [...planes]
    .sort((a, b) => Number(b.id === selected) - Number(a.id === selected))
    .map((p) => {
      const x = 300 + p.east_km * scale,
        y = 250 - p.north_km * scale;
      if (Math.hypot(x - 300, y - 250) > 225) return "";
      const active = p.id === selected;
      const color = active
        ? colours.active
        : p.ground
          ? colours.ground
          : colours.air;
      const trail = (trails.get(p.id) || []).map(([e, n]) =>
        point(300 + e * scale, 250 - n * scale),
      );
      const left = x > 455;
      const tx = x + (left ? -21 : 21);
      const mid = tx + (left ? -36 : 36);
      const show =
        labels.length < 10 &&
        !labels.some(
          ([a, b]) => Math.abs(a - mid) < 94 && Math.abs(b - y) < 26,
        );
      if (show) labels.push([mid, y]);
      return `<g>
      <polyline points="${trail.join(" ")}" stroke="${color}" fill="none" stroke-width="1.8" opacity=".65"/>
      <g class="target" role="button" tabindex="0" aria-label="${esc(p.callsign)}" data-id="${esc(p.id)}" transform="translate(${point(x, y)})">
      <circle r="19" fill="${active ? "#ffffff14" : "transparent"}" stroke="${active ? color : "transparent"}"/>
      <path d="${plane}" fill="${color}" stroke="#081c29" stroke-width="1" transform="rotate(${Number(p.track) || 0})"/>
      ${show ? `<text y="5" x="${tx - x}" text-anchor="${left ? "end" : "start"}" fill="${color}" font-size="15" stroke="#0a1b29" stroke-width="4" paint-order="stroke" font-weight="600">${esc(p.callsign)}</text>` : ""}
      </g></g>`;
    })
    .reverse()
    .join("");
}

function details(p) {
  if (!p) return "";
  const route =
    p.origin && p.destination
      ? `${esc(p.origin)} → ${esc(p.destination)}`
      : esc(p.registration);
  return `<section class="details"><div><strong>${esc(p.callsign)}</strong><small>${esc(p.aircraft_type)} · ${route}</small></div>
  <div>${p.ground ? "Ground" : num(p.altitude_ft, " ft")}<small>Altitude</small></div>
  <div>${num(p.speed_kt, " kt")}<small>Speed</small></div>
  <div>${p.calculated_eta ? `<span class="mint">${clock(p.calculated_eta)}</span><small>Calc. ETA</small>` : `${esc(p.distance_km.toFixed(1))} km<small>${esc(p.movement || "Distance")}</small>`}</div></section>`;
}

function liveBoard(rows, tab, planes) {
  if (!rows)
    return "<p>Live movement sensor unavailable. Check the airport’s Live arrivals and Live departures sensors.</p>";
  if (!rows.length)
    return tab === "arrivals"
      ? "<p>No approaching aircraft or recent landings detected.</p>"
      : "<p>No departures detected in the last 20 minutes.</p>";
  return rows
    .map((r) => {
      const eta = r.time_source === "calculated";
      const active = planes.some((p) => p.id === r.id);
      const tag = active ? "button" : "div";
      const action = active
        ? `data-id="${esc(r.id)}" title="Show aircraft on radar"`
        : "";
      return `<${tag} class="row movement" ${action}>
      <div><b>${esc(r.flight)}</b><small>${esc(r.aircraft_type || r.registration)}</small></div>
      <div class="${eta ? "mint" : ""}">${esc(r.status)}<small>${eta ? num(r.airport_distance_km, " km") : esc(r.registration)}</small></div>
      <div><b>${clock(r.time)}</b><small>${eta ? "Calc. ETA" : "Observed"}</small></div>
    </${tag}>`;
    })
    .join("");
}

function schedule(rows) {
  if (!rows) return "<p>Schedule unavailable.</p>";
  if (!rows.length) return "<p>No scheduled flights returned.</p>";
  return rows
    .map(
      (r) => `<div class="row">
    <div><b>${esc(r.flight)}</b><small>${esc(r.aircraft_type)}</small></div>
    <div>${esc(r.airport)}<small>${r.cancelled ? "Cancelled" : r.en_route ? "En route" : esc(r.status)}</small></div>
    <div>${clock(r.time)}<small class="${r.delay_min >= 15 ? "amber" : ""}">${r.delay_min > 0 ? "+" + num(r.delay_min, " min") : r.estimated ? "Est." : "Sched."}</small></div>
    </div>`,
    )
    .join("");
}

class AirportTrafficZA extends HTMLElement {
  static getStubConfig(hass) {
    return {
      entity:
        Object.keys(hass.states).find(
          (k) => hass.states[k].attributes.za_sensor === "airborne",
        ) || "sensor.cpt_airborne",
    };
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (["Enter", " "].includes(e.key) && e.target.matches(".target")) {
        e.preventDefault();
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    this.shadowRoot.addEventListener("click", (e) => {
      const el = e.target.closest(
        "[data-id],[data-tab],[data-zoom],[data-mode]",
      );
      if (!el) return;
      if (el.dataset.id) {
        this.selected = el.dataset.id;
        this.tab = "traffic";
        const p = this.planes.find((p) => p.id === this.selected);
        if (p && p.distance_km > this.data.radius_km / this.zoom) this.zoom = 1;
      } else if (el.dataset.mode) this.mode = el.dataset.mode;
      else if (el.dataset.tab) this.tab = el.dataset.tab;
      else
        this.zoom = Math.max(
          1,
          Math.min(8, this.zoom * Number(el.dataset.zoom)),
        );
      this.render();
    });
  }
  getCardSize() {
    return 10;
  }
  setConfig(config) {
    if (!config.entity)
      throw Error(
        "Select an Airborne sensor using entity: sensor.cpt_airborne",
      );
    this.config = config;
    this.zoom = 1;
    this.tab = "traffic";
    this.mode = "live";
    this.trails = new Map();
    this.selected = null;
    this.last = [];
    this.siblings = {};
    this.data = null;
    if (this._hass) this.hass = this._hass;
  }
  set hass(hass) {
    this._hass = hass;
    if (!this.config) return;
    const radar = hass.states[this.config.entity];
    const icao = radar?.attributes.airport_icao || this.data?.airport_icao;
    if (!icao) {
      this.shadowRoot.innerHTML =
        "<ha-card><p style='padding:16px'>Waiting for the airport Airborne sensor. Check the entity ID.</p></ha-card>";
      return;
    }
    const count = Object.keys(hass.states).length;
    if (this.icao !== icao || this.count !== count || this.last[0] !== radar) {
      this.siblings = {};
      for (const s of Object.values(hass.states)) {
        if (s.attributes.airport_icao === icao)
          this.siblings[s.attributes.za_sensor] = s.entity_id;
      }
      this.count = count;
      this.icao = icao;
    }
    const weather = hass.states[this.siblings.temperature],
      board = hass.states[this.siblings.inbound];
    const arrivals = hass.states[this.siblings.live_arrivals],
      departures = hass.states[this.siblings.live_departures];
    const current = [radar, weather, board, arrivals, departures];
    if (current.every((v, i) => v === this.last[i]) && this.last.length) return;
    this.last = current;
    const attrs = radar?.attributes;
    this.online = !!(
      Array.isArray(attrs?.aircraft) && radar.state !== "unavailable"
    );
    this.weather =
      weather?.state === "unavailable" ? null : weather?.attributes;
    this.board = board?.state === "unavailable" ? null : board?.attributes;
    if (this.online) {
      if (this.data?.updated !== attrs.updated) {
        if (
          String(this.data?.centre) !== String(attrs.centre) ||
          Date.parse(attrs.updated) - Date.parse(this.data?.updated) > 900000
        )
          this.trails.clear();
        const next = new Map();
        for (const p of attrs.aircraft) {
          const history = this.trails.get(p.id) || [];
          next.set(p.id, [...history.slice(-11), [p.east_km, p.north_km]]);
        }
        this.trails = next;
      }
      this.data = attrs;
    } else this.trails.clear();
    this.planes = this.online ? attrs.aircraft : [];
    this.movements = {
      arrivals:
        arrivals?.state === "unavailable"
          ? undefined
          : arrivals?.attributes.arrivals,
      departures:
        departures?.state === "unavailable"
          ? undefined
          : departures?.attributes.departures,
    };
    if (!this.data?.board_enabled) this.mode = "live";
    if (!this.planes.some((p) => p.id === this.selected))
      this.selected = (
        this.planes.find((p) => !p.ground) || this.planes[0]
      )?.id;
    this.render();
  }
  render() {
    const root = this.shadowRoot;
    const d = this.data || {},
      w = this.weather,
      b = this.board;
    const current = this.planes.find((p) => p.id === this.selected);
    const traffic = this.tab === "traffic";
    const live = this.mode === "live";
    const next = this.movements.arrivals?.find(
      (r) => r.time_source === "calculated",
    );
    const acsa = d.acsa?.startsWith("https://www.airports.co.za/airports/")
      ? d.acsa
      : null;
    const scroll = root.querySelector(".list")?.scrollTop || 0;
    const focus = root.activeElement;
    const range = d.radius_km / this.zoom;
    const scale = 224 / range;
    const mapKey = String(d.centre) + ":" + range;
    if (this.online && this.mapKey !== mapKey) {
      this.base = basemap(d, scale) + grid(range);
      this.mapKey = mapKey;
    }
    const rows = this.planes
      .map(
        (
          p,
        ) => `<button class="row ${p === current ? "chosen" : ""}" data-id="${esc(p.id)}">
      <div><b><span class="${p.ground ? "amber" : "mint"}">●</span> ${esc(p.callsign)}</b><small>${esc(p.registration)}</small></div>
      <div>${esc(p.aircraft_type)}<small>${num(p.speed_kt, " kt")}</small></div>
      <div>${p.ground ? "Ground" : num(p.altitude_ft, " ft")}<small>${esc(p.distance_km.toFixed(1))} km</small></div>
    </button>`,
      )
      .join("");
    const wind = w?.wind === "VRB" ? "VRB" : num(w?.wind, "°");
    const fr24 =
      this.icao === "FACT"
        ? "723/cape-town-international-airport"
        : d.iata?.toLowerCase();
    const stats = [
      ["Airborne", this.online ? this.last[0].state : "—"],
      [
        "On ground",
        this.online
          ? (d.ground_count ?? this.planes.filter((p) => p.ground).length)
          : "—",
      ],
      [
        "Overhead",
        this.online
          ? (d.overhead_count ??
            this.planes.filter(
              (p) =>
                !p.ground &&
                p.altitude_ft != null &&
                p.distance_km <= d.overhead_km,
            ).length)
          : "—",
      ],
      live
        ? ["Calc. ETA", this.online && next ? clock(next.time) : "—"]
        : ["Avg delay", num(b?.average_delay, " min")],
    ];
    root.innerHTML = `<style>${styles}</style><ha-card><div class="frame">
      <header><div class="code">${esc(d.iata || this.icao)}</div>
        <div class="name"><strong>${esc(d.airport || this.icao)}</strong><small>${esc(this.icao)} · South Africa</small></div>
        <div class="time"><b class="${this.online ? "mint" : "amber"}">${this.online ? "●  RADAR" : "OFFLINE"}</b><small>${this.online ? clock(d.updated, true) + " SAST" : "Retrying"}</small></div>
      </header>
      <section class="stats">${stats.map(([k, v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join("")}</section>
      <main><div class="chart">
        <div class="scope">${
          this.online
            ? `<svg viewBox="0 0 600 500" role="group" aria-label="North-up airport radar">
          ${this.base}${targets(this.planes, this.selected, this.trails, scale)}</svg>
          <div class="range">${+range.toFixed(1)} KM</div>
          <div class="zoom"><button aria-label="Zoom in" data-zoom="2" ${this.zoom === 8 ? "disabled" : ""}>+</button><button aria-label="Zoom out" data-zoom=".5" ${this.zoom === 1 ? "disabled" : ""}>−</button></div>`
            : "<p>Radar unavailable. Waiting for a new position report.</p>"
        }
        </div>${details(current)}
      </div><aside>
        <nav>${["traffic", "arrivals", "departures"].map((t) => `<button data-tab="${t}" aria-pressed="${t === this.tab}">${t}</button>`).join("")}</nav>
        ${!traffic && d.board_enabled ? `<div class="modes"><button data-mode="live" aria-pressed="${live}">Live radar</button><button data-mode="schedule" aria-pressed="${!live}">FlightAware</button></div>` : ""}
        <div class="list">${
          traffic
            ? rows ||
              `<p>${this.online ? "No aircraft reported in range." : "Radar unavailable."}</p>`
            : live
              ? this.online
                ? liveBoard(this.movements[this.tab], this.tab, this.planes)
                : "<p>Radar unavailable.</p>"
              : !b
                ? "<p>FlightAware unavailable.</p>"
                : schedule(b?.[this.tab])
        }</div>
        ${!traffic && live ? `<small class="stamp">Radar estimates · SAST · 20 min history</small>` : !traffic && b ? `<small class="stamp">Board updated ${clock(b.updated)} SAST · FlightAware</small>` : ""}
      </aside></main>
      <footer><div title="${esc(w?.report)}">${w ? `<b>${num(w.temperature_c, " °C")}</b> · ${esc(w.category || w.sky)} &nbsp; Wind ${wind} ${num(w.speed_kt, " kt")} · ${clock(w.observed)}` : "METAR unavailable"}</div>
      <div>${acsa ? `<a target="_blank" rel="noopener noreferrer" href="${esc(acsa)}">ACSA flights ↗</a>` : ""}${fr24 ? `<a target="_blank" rel="noopener noreferrer" href="https://www.flightradar24.com/data/airports/${encodeURI(fr24).replaceAll('"', "%22")}">Delay index ↗</a>` : ""}
      <a target="_blank" rel="noopener noreferrer" href="https://www.flightaware.com/live/airport/${encodeURIComponent(this.icao)}">FlightAware ↗</a></div></footer>
      <small class="credit">${esc(d.attribution || "Radar offline")} · NOAA AWC · Natural Earth${d.truncated ? " · Partial coverage" : ""}</small>
    </div></ha-card>`;
    const list = root.querySelector(".list");
    if (this.previousTab === this.tab + this.mode) list.scrollTop = scroll;
    this.previousTab = this.tab + this.mode;
    if (focus) {
      const replacement = [...root.querySelectorAll("button,.target")].find(
        (el) =>
          el.tagName === focus.tagName &&
          JSON.stringify(el.dataset) === JSON.stringify(focus.dataset),
      );
      replacement?.focus({ preventScroll: true });
    }
  }
}

const styles = `
  :host {display:block;container-type:inline-size;color-scheme:dark}
  * {box-sizing:border-box}
  ha-card {display:block;overflow:hidden;border:1px solid #284156;background:#0b1928;color:#edf7ff;
    font:14px/1.35 system-ui,sans-serif;font-variant-numeric:tabular-nums;border-radius:18px}
  header,footer,.details,nav,.stats,.row {display:flex;align-items:center}
  header {padding:18px 20px;gap:14px}
  .code {font-size:24px;background:#163745;color:#75f2d8;border-radius:10px;padding:9px 12px;font-weight:750}
  strong {font-size:18px;letter-spacing:-.35px}
  b {font-weight:650}
  small {display:block;margin-top:3px;color:#97b0c4;font-size:12px}
  .time {margin-left:auto;white-space:nowrap;text-align:right}
  .time b,.range {font:600 11px ui-monospace,monospace;letter-spacing:1.3px}
  .stats {border-block:1px solid #253b4e;padding:13px 0;background:#0f2032}
  .stats div {flex:1;text-align:center;border-right:1px solid #253b4e}
  .stats div:last-child {border:none}
  .stats small {margin:0 0 3px}
  .stats strong {font-size:22px}
  main {display:grid;grid-template-columns:minmax(0,1.65fr) minmax(295px,1fr)}
  .chart {align-self:center}
  .scope {position:relative;min-height:180px;display:grid;align-items:center}
  svg {display:block;width:100%;font-family:ui-monospace,monospace}
  .range,.zoom {position:absolute;left:12px;border:1px solid #345064;border-radius:7px;background:#071524eb}
  .range {top:12px;padding:6px 8px;color:#aec9d9;pointer-events:none}
  .zoom {bottom:12px}
  .zoom button {width:34px;height:34px;font-size:18px}
  .zoom button:disabled {opacity:.35}
  .details {padding:14px 16px;justify-content:space-between;gap:6px;background:#102537}
  .details strong {color:#74f3d9;font-size:15px}
  aside {border-left:1px solid #253b4e;display:flex;flex-direction:column;min-height:0}
  .movement>div:nth-child(2) {width:36%}
  .movement>div:first-child {width:36%}
  .movement>div:last-child {width:28%}
  .modes {padding:8px 12px;display:flex;gap:6px}
  .modes button {padding:6px 10px;border-radius:6px;font-size:12px}
  .modes [aria-pressed=true] {color:#75f2d8;background:#163745}
  nav {border-bottom:1px solid #253b4e}
  button {appearance:none;color:inherit;cursor:pointer;border:0;background:transparent;font:inherit}
  button:hover {background:#153346}
  nav button {flex:1;text-transform:capitalize;font-size:13px;padding:14px 0;color:#a7bbce;border-bottom:2px solid transparent}
  nav [aria-pressed=true] {color:#70eed2;border-color:#56e6c8}
  .list {height:0;min-height:150px;flex:1;overflow:auto;scrollbar-width:thin;scrollbar-color:#345064 transparent}
  .row {width:100%;text-align:left;padding:12px 14px;font-size:13px;justify-content:space-between;border-bottom:1px solid #1e3346}
  .row div {overflow-wrap:anywhere}
  .row>div:first-child {width:40%}
  .row>div:nth-child(2) {width:30%}
  .row>div:last-child {width:30%;text-align:right}
  .row span {font-size:10px}
  .chosen {background:#13363f;box-shadow:inset 3px 0 #58e5ca}
  .target {cursor:pointer}
  .target:hover path,.target:focus path {fill:white}
  .mint {color:#58e5ca}
  .amber {color:#ffbe71}
  footer {border-top:1px solid #284156;justify-content:space-between;gap:8px;padding:14px 18px 6px;color:#c5d9e8;font-size:13px;flex-wrap:wrap}
  a {color:#80dce2;text-decoration:none;margin-right:8px}
  .credit,.stamp {padding:8px 14px 12px;font-size:11px;color:#8ba6bb}
  p {color:#a5bbce;text-align:center;padding:18px}
  @container(max-width:710px){
    main {display:block}
    aside {border:0}
    .list {flex:none;max-height:230px;min-height:0;height:auto}
    header {padding:14px;gap:9px}
    strong {font-size:15px}
    small {font-size:11px}
    .code,.stats strong {font-size:18px}
    .code {padding:7px}
    .details {font-size:12px;padding:12px}
    .details strong {font-size:13px}
    .range {font-size:10px;padding:4px}
    .zoom button {width:29px;height:29px}
    footer {font-size:12px}
  }
  @container(max-width:355px){.code{display:none}.stats strong{font-size:16px}.details{font-size:11px}}
`;

if (!customElements.get("airport-traffic-za")) {
  customElements.define("airport-traffic-za", AirportTrafficZA);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "airport-traffic-za",
    name: "Airport Traffic ZA",
    preview: true,
    description:
      "Explore nearby aircraft, weather and flight boards at South African airports.",
  });
}

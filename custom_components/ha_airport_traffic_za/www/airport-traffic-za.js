// HA Airport Traffic ZA · renderer and state shared by all dashboard sizes.
import { basemap, grid, targets } from "./scope.js";
import { radarAge, searchFlights } from "./tracking.js";
import {
  esc,
  clock,
  num,
  icon,
  jet,
  flag,
  empty,
  details,
  lastPosition,
  trafficRow,
  liveBoard,
  schedule,
  timetable,
} from "./ui.js";
import { styles } from "./styles.js";
import { openWatches } from "./alerts.js";
import { cardOptions, firstAirport, isAirport } from "./editor.js";
const mark = new URL("icon.png", import.meta.url).href;
class AirportTrafficZA extends HTMLElement {
  static getConfigElement() {
    return document.createElement("airport-traffic-za-editor");
  }
  static getStubConfig(hass, entities) {
    const entity = firstAirport(hass, entities);
    return entity ? { entity } : {};
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.addEventListener("input", (e) => {
      if (!e.target.matches(".search input")) return;
      this.query = e.target.value;
      this.render(true);
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (["Enter", " "].includes(e.key) && e.target.matches(".target")) {
        e.preventDefault();
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    this.shadowRoot.addEventListener("click", (e) => {
      const watch = e.target.closest("[data-watch]");
      if (watch) {
        openWatches(this, watch.dataset.watch);
        return;
      }
      const el = e.target.closest(
        "[data-id],[data-tab],[data-zoom],[data-mode],[data-action],[data-flight]",
      );
      if (!el) return;
      if (el.dataset.action) {
        const action = el.dataset.action;
        if (action === "clear-search") this.query = "";
        else if (action === "reset") this.zoom = 1;
        else if (action === "eta") {
          this.query = "";
          this.tab = "arrivals";
          this.mode = "live";
          this.filter = "all";
        } else if (["air", "ground", "overhead", "all"].includes(action)) {
          this.filter = this.filter === action ? "all" : action;
          this.tab = "traffic";
          this.mode = "live";
          this.zoom = 1;
        } else if (
          ["expanded", "labels", "detail", "metar", "quota"].includes(action)
        ) {
          this[action] = !this[action];
        }
      } else if (el.dataset.flight) {
        this.openFlight =
          this.openFlight === el.dataset.flight ? null : el.dataset.flight;
      } else if (el.dataset.id) {
        if (this.tab !== "traffic") this.filter = "all";
        this.selected = el.dataset.id;
        this.mode = "live";
        if (el.classList.contains("locate")) {
          this.query = "";
          this.detail = true;
        }
        this.tab = "traffic";
        const p = [...this.planes, ...this.history].find((p) => p.id === this.selected);
        if (p && p.distance_km > this.data.radius_km / this.zoom) this.zoom = 1;
      } else if (el.dataset.mode) this.mode = el.dataset.mode;
      else if (el.dataset.tab) {
        this.tab = el.dataset.tab;
        this.filter = "all";
        if (this.tab === "traffic") this.mode = "live";
      } else
        this.zoom = Math.max(
          1,
          Math.min(8, this.zoom * Number(el.dataset.zoom)),
        );
      this.render();
      if (el.dataset.action === "clear-search")
        this.shadowRoot.querySelector(".search input")?.focus({ preventScroll: true });
      if (el.classList.contains("locate"))
        this.shadowRoot
          .querySelector(".chart")
          ?.scrollIntoView({ block: "nearest" });
      if (el.dataset.flight && this.openFlight) {
        const list = this.shadowRoot.querySelector(".list");
        const selected = list.querySelector(
          "[data-flight][aria-expanded=true]",
        ).parentElement;
        list.scrollTop +=
          selected.getBoundingClientRect().top -
          list.getBoundingClientRect().top;
      }
    });
  }
  connectedCallback() {
    this.tick();
    this.timer = setInterval(() => this.tick(), 1000);
  }
  disconnectedCallback() {
    clearInterval(this.timer);
  }
  tick() {
    if (!this.online) return;
    if (this.expiry <= Date.now()) this.render();
    const age = this.shadowRoot.querySelector(".freshness");
    if (age) age.textContent = radarAge(this.data.updated, this.data.radar_interval_seconds);
  }
  getCardSize() {
    return 13;
  }
  setConfig(config) {
    this.shadowRoot.querySelector("dialog")?.remove();
    this.config = config;
    this.query = "";
    this.history = [];
    this.expiry = Infinity;
    this.options = cardOptions(config);
    this.zoom = this.options.zoom;
    this.filter = "all";
    this.expanded = this.options.stacked;
    this.labels = this.options.labels;
    this.metar = false;
    this.openFlight = null;
    this.detail = this.options.details;
    this.icao = null;
    this.mapKey = null;
    this.tab = this.options.default_tab;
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
    const icao = isAirport(radar)
      ? radar.attributes.airport_icao
      : this.data?.airport_icao;
    if (!icao) {
      this.shadowRoot.innerHTML = `<style>${styles}</style><ha-card>${empty(
        this.config.entity ? "Airport unavailable" : "Choose an airport",
        this.config.entity
          ? "Check the Airborne sensor or select another airport in the card settings."
          : "Choose a configured airport in the card settings. If the list is empty, wait for Home Assistant to finish loading or check Devices & services.",
      )}</ha-card>`;
      return;
    }
    const count = Object.keys(hass.states).length;
    if (
      this.icao !== icao ||
      this.count !== count ||
      this.last[0] !== radar ||
      !this.siblings.live_arrivals ||
      !this.siblings.live_departures
    ) {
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
    const timing = hass.states[this.siblings.matched_flights];
    const current = [radar, weather, board, arrivals, departures, timing];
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
      if (this.options.trails && this.data?.updated !== attrs.updated) {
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
    this.history = this.online ? (attrs.last_seen || []) : [];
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
    this.hasTiming = !!timing;
    this.timing = timing?.state === "unavailable" ? null : timing?.attributes;
    if (
      (this.mode === "schedule" && !this.data?.board_enabled) ||
      (this.mode === "timing" && !this.hasTiming)
    )
      this.mode = "live";
    if (!this.online) this.filter = "all";
    this.render();
  }

  quotaBar(status, limited) {
    const {
      radar_daily_limit: limit,
      radar_requests: calls,
      radar_interval_seconds: seconds,
    } = status;
    if (
      ![limit, calls, seconds].every(Number.isFinite) ||
      limit <= 0 ||
      calls < 0 ||
      seconds <= 0
    )
      return "";
    const percent = Math.min(100, (100 * calls) / limit);
    const caution = limited || percent >= 85;
    return `<button class="quota ${caution ? "amber" : ""}" data-action="quota" aria-expanded="${!!this.quota}">
      <span>Free radar quota</span>
      <span class="meter" aria-hidden="true"><i style="width:${percent}%"></i></span>
      <strong>${calls} / ${limit} <small>local</small></strong>
      ${icon("chevron", 14)}
    </button>
    ${
      this.quota
        ? `<div class="budget">
      <b>adsb.lol · ${limit} requests per public IP per day</b>
      <div>This integration counted ${calls} requests across all free airports in the current quota window. Other apps may use the same allowance. The provider’s remaining balance is unknown.</div>
      <div>${esc(this.icao)} polls every ${seconds} s · about ${Math.ceil(86400 / seconds)} scheduled requests per day.</div>
    </div>`
        : ""
    }`;
  }

  render(searching = false) {
    if (this.shadowRoot.querySelector("dialog[open]")) return;
    const root = this.shadowRoot,
      d = this.data || this.last[0]?.attributes || {},
      w = this.weather,
      timing = this.mode === "timing",
      b = timing ? this.timing : this.board;
    const status = this.last[0]?.attributes || {};
    const until = status.rate_limited_until;
    const limited = !this.online && Date.parse(until) > Date.now();
    const radarMessage = limited ? "Radar rate limited" : "Radar unavailable";
    const radarDetail = limited
      ? `Requests paused. Automatic retry from ${clock(until)} SAST.`
      : "Waiting for a new position report.";
    const traffic = this.tab === "traffic",
      live = this.mode === "live";
    const next = this.movements.arrivals?.find(
      (r) => r.time_source === "calculated",
    );
    const acsa = d.acsa?.startsWith("https://www.airports.co.za/airports/")
      ? d.acsa
      : null;
    const scroll = root.querySelector(".list")?.scrollTop || 0;
    const focus = root.activeElement;
    const range = d.radius_km / this.zoom,
      scale = 224 / range;
    const mapKey = [d.centre, d.airport_icao, range].join(":");
    if (this.online && this.mapKey !== mapKey) {
      this.base =
        basemap(d, scale, this.options.terrain) +
        (this.options.rings ? grid(range) : "");
      this.mapKey = mapKey;
    }
    const air = (p) => !p.ground && p.altitude_ft != null;
    const match = {
      all: () => true,
      ground: (p) => p.ground,
      air,
      overhead: (p) => air(p) && p.distance_km <= d.overhead_km,
    };
    const find = searchFlights(this.query, this.timing, this.planes);
    const planes = this.planes.filter(match[this.filter]).filter(find);
    const now = Date.now();
    const recent = this.history
      .map((p) => ({ ...p, historical: true, expires: Date.parse(p.observed) + 900000 }))
      .filter((p) => p.expires > now);
    this.expiry = Math.min(Infinity, ...recent.map((p) => p.expires));
    const history = this.filter === "all" ? recent.filter(find) : [];
    const current =
      planes.find((p) => p.id === this.selected) ||
      history.find((p) => p.id === this.selected) ||
      planes.find(air) ||
      planes[0] || history[0];
    if (!this.query) this.selected = current?.id;
    const plotted = current?.historical ? [...planes, current] : planes;
    const route =
      current &&
      [
        ...(this.timing?.arrivals || []),
        ...(this.timing?.departures || []),
      ].find(
        (r) =>
          r.id &&
          r.id === current.id &&
          r.callsign === current.callsign &&
          r.origin &&
          r.destination,
      );
    const fr24 =
      this.icao === "FACT"
        ? "723/cape-town-international-airport"
        : d.iata?.toLowerCase();
    const stats = [
      ["air", "Airborne", this.last[0]?.state, jet(45, 23)],
      [
        "ground",
        "On ground",
        d.ground_count ?? this.planes.filter(match.ground).length,
        icon("ground", 21),
      ],
      [
        "overhead",
        "Overhead",
        d.overhead_count ?? this.planes.filter(match.overhead).length,
        icon("radar", 22),
      ],
      live
        ? ["eta", "Calc. ETA", next ? clock(next.time) : "—", icon("clock", 21)]
        : [
            "delay",
            timing ? "Est. avg delay" : "Avg delay",
            num(timing ? b?.estimated_delay : b?.average_delay, " min"),
            icon("clock", 21),
          ],
    ];
    const filterLabel = {
      air: "Airborne",
      ground: "On ground",
      overhead: "Overhead",
    }[this.filter];
    const scope = this.online
      ? `<svg class="map" viewBox="0 0 600 500" role="group" aria-label="North-up airport radar">
       ${this.base}${targets(plotted, current?.id, this.trails, scale, this.labels)}</svg>
       <div class="range">${icon("radar", 15)} ${+range.toFixed(1)} km</div>
       <div class="maptools">
         <button data-action="labels" aria-label="Aircraft labels" title="Aircraft labels" aria-pressed="${this.labels}">${icon("labels")}</button>
         <button data-action="expanded" aria-label="${this.expanded ? "Restore layout" : "Expand radar"}" title="${this.expanded ? "Restore layout" : "Expand radar"}">${icon(this.expanded ? "shrink" : "fit")}</button>
       </div>
       <div class="zoom">
         <button aria-label="Zoom out" data-zoom=".5" ${this.zoom === 1 ? "disabled" : ""}>${icon("minus")}</button>
         <button aria-label="Reset zoom" data-action="reset" title="Reset zoom">${this.zoom}×</button>
         <button aria-label="Zoom in" data-zoom="2" ${this.zoom === 8 ? "disabled" : ""}>${icon("plus")}</button>
       </div>
       ${filterLabel ? `<button class="clear" data-action="all">${filterLabel} ×</button>` : ""}
       `
      : empty(radarMessage, radarDetail, "warning");
    const boardRows = (live ? this.movements : b)?.[this.tab]?.filter(find);
    const recentArrivals = this.tab === "arrivals" && (live || timing);
    const pastRows = history
      .filter((p) => traffic || (recentArrivals && ["final", "likely"].includes(p.approach)))
      .map((p) => lastPosition(p)).join("");
    let rows;
    if (live && !this.online) {
      rows = empty(radarMessage, radarDetail, "warning");
    } else if (this.query && (traffic ? planes : boardRows)?.length === 0 && !pastRows) {
      rows = empty("No matching flights", "Try a flight number, registration, airline or route.");
    } else if (traffic) {
      rows = planes.map((p) => trafficRow(p, current)).join("") + pastRows ||
        empty("No aircraft in view", filterLabel
          ? "Clear the filter to see all traffic."
          : "The list updates with the next radar report.");
    } else if (pastRows && boardRows?.length === 0) {
      rows = pastRows;
    } else if (live) {
      rows = liveBoard(boardRows, this.tab, this.planes) + pastRows;
    } else if (timing) {
      const filtered = b && { ...b, [this.tab]: boardRows };
      rows = pastRows + timetable(filtered, this.tab, this.planes, this.openFlight);
    } else {
      rows = b ? schedule(boardRows) : empty("FlightAware unavailable", "", "warning");
    }
    const wind = w?.wind === "VRB" ? "VRB" : num(w?.wind, "°");
    const link = (url, text) =>
      `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${text} ${icon("link", 12)}</a>`;
    const tabCount = traffic
      ? planes.length
      : boardRows?.length;
    const markup = `<style>${styles}</style><ha-card>
      <header>
        <img alt="" width="50" height="50" src="${mark}">
        <div class="name"><div class="location">${flag} ${esc(d.iata || "ZA")} <i></i> ${esc(this.icao)}</div><strong>${esc(this.options.title || d.airport || this.icao)}</strong></div>
        <button class="watch-list" aria-label="My flight alerts" title="My flight alerts" data-watch="">${icon("bell", 18)}</button>
        <div class="time">
          <span class="signal ${this.online ? "mint" : "amber"}"><i></i>${this.online ? "RADAR" : limited ? "RATE LIMIT" : "OFFLINE"}</span>
          <span>${this.online ? clock(d.updated, true) + " SAST" : limited ? clock(until) + " SAST" : "Retrying"}</span>
        </div>
      </header>
      ${this.online ? `<div class="freshness">${radarAge(d.updated, d.radar_interval_seconds)}</div>` : ""}
      ${this.quotaBar(status, limited)}
      ${
        this.options.stats
          ? `<section class="stats" aria-label="Traffic filters and timing">
        ${stats
          .map(([key, label, value, mark]) => {
            const filter = !!match[key];
            const enabled = key === "delay" || this.online;
            return `<button data-action="${key}" class="${key}" ${key === "delay" || !enabled ? "disabled" : ""} ${filter ? `aria-pressed="${this.filter === key}"` : ""} title="${filter ? "Filter by " + label.toLowerCase() : live ? "View arrivals" : "Average delay"}">
            <span>${mark}</span><div><small>${label}</small><strong>${enabled ? esc(value) : "—"}</strong></div>
          </button>`;
          })
          .join("")}
      </section>`
          : ""
      }
      <main class="${this.expanded ? "expanded" : ""}">
        <div class="chart"><div class="scope">${scope}</div>
          ${details(route ? { ...current, origin: route.origin, destination: route.destination } : current, this.detail)}
          ${current && !current.historical && !current.ground && current.altitude_ft != null ? `<button class="watch" data-watch="${esc("traffic|" + current.id + "|" + current.callsign)}">${icon("bell", 16)} Watch ${esc(current.callsign)}</button>` : ""}
        </div>
        <aside>
          <nav aria-label="Flight boards">${["traffic", "arrivals", "departures"].map((t) => `<button data-tab="${t}" aria-pressed="${t === this.tab}">${t}${t === this.tab && tabCount != null && (this.online || !live) ? `<span>${tabCount}</span>` : ""}</button>`).join("")}</nav>
          ${
            !traffic && (d.board_enabled || this.hasTiming)
              ? `<div class="modes">
            <button data-mode="live" aria-pressed="${live}">Live radar</button>
            ${this.hasTiming ? `<button data-mode="timing" aria-pressed="${timing}">Timetable</button>` : ""}
            ${d.board_enabled ? `<button data-mode="schedule" aria-pressed="${this.mode === "schedule"}">FlightAware</button>` : ""}
          </div>`
              : ""
          }
          <div class="search">
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/></svg>
            <input type="search" value="${esc(this.query)}" placeholder="Search flights, aircraft or routes" aria-label="Search flights" autocomplete="off" spellcheck="false">
            <button data-action="clear-search" aria-label="Clear search" ${this.query ? "" : "hidden"}>×</button>
          </div>
          <div class="list">${rows}</div>
          ${!traffic && live ? `<small class="stamp">${icon("radar", 14)} Radar estimates · SAST · 20 min history</small>` : !traffic && b ? `<small class="stamp">${timing ? esc(b.source) : "FlightAware"} · ${clock(b.updated)} SAST</small>` : ""}
        </aside>
      </main>
      ${
        !this.options.weather
          ? ""
          : w
            ? `<button class="weather" data-action="metar" aria-expanded="${this.metar}" title="View METAR">
        <span>${icon("weather", 22)}<b>${num(w.temperature_c, " °C")}</b> ${w.category || w.sky ? `<em>${esc(w.category || w.sky)}</em>` : ""}</span>
        <span>${icon("wind", 20)} ${wind} <b>${num(w.speed_kt, " kt")}</b></span>
        <span><span class="wide">METAR</span> ${clock(w.observed)} ${icon("chevron", 15)}</span>
      </button>${this.metar ? `<div class="report"><small>Airport weather · ${clock(w.observed)} SAST</small><code>${esc(w.report || "Raw report unavailable")}</code></div>` : ""}`
            : `<div class="weather">${icon("weather")} METAR unavailable</div>`
      }
      <footer>
        ${this.options.links ? `<div class="links">${acsa ? link(acsa, "ACSA flights") : ""}${fr24 ? link("https://www.flightradar24.com/data/airports/" + fr24, "Delay index") : ""}${link("https://www.flightaware.com/live/airport/" + encodeURIComponent(this.icao), "FlightAware")}</div>` : ""}
        <small class="credit">${esc(d.attribution || "Radar offline")} · NOAA AWC · Natural Earth · USGS / NOAA${d.truncated ? " · Partial coverage" : ""}</small>
      </footer>
    </ha-card>`;
    // Keep the input, caret and mobile keyboard intact while typing.
    if (searching) {
      const next = document.createElement("template");
      next.innerHTML = markup;
      for (const selector of [".chart", "nav", ".list", ".search button"])
        root.querySelector(selector).replaceWith(next.content.querySelector(selector));
      this.previousTab = this.tab + this.mode + this.filter + this.query;
      return;
    }
    root.innerHTML = markup;
    const list = root.querySelector(".list");
    const section = this.tab + this.mode + this.filter + this.query;
    if (this.previousTab === section) list.scrollTop = scroll;
    this.previousTab = section;
    if (focus?.matches(".search input")) {
      const input = root.querySelector(".search input");
      input.focus({ preventScroll: true });
      input.setSelectionRange(focus.selectionStart, focus.selectionEnd);
    } else if (focus) {
      const replacement = [...root.querySelectorAll("button,.target")].find(
        (el) =>
          el.tagName === focus.tagName &&
          JSON.stringify(el.dataset) === JSON.stringify(focus.dataset),
      );
      replacement?.focus({ preventScroll: true });
    }
  }
}
if (!customElements.get("airport-traffic-za")) {
  customElements.define("airport-traffic-za", AirportTrafficZA);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "airport-traffic-za",
    name: "Airport Traffic ZA",
    preview: true,
    getEntitySuggestion: (hass, entityId) =>
      isAirport(hass.states[entityId])
        ? { config: { type: "custom:airport-traffic-za", entity: entityId } }
        : null,
    description:
      "Choose a South African airport and customise the radar, weather and flight boards.",
  });
}

// Card-local preferences only. Provider credentials belong to the integration.
import { palette } from "./tracking.js";
import { esc } from "./ui.js";

const views = {
  traffic: "Traffic",
  arrivals: "Arrivals",
  departures: "Departures",
};
const zooms = [1, 2, 4, 8];
const radarOptions = {
  labels: ["Aircraft labels", true],
  trails: ["Flight trails", true],
  terrain: ["Shaded terrain", true],
  altitudes: ["Altitude labels", false],
  headings: ["Track direction lines", false],
  vectors: ["Predicted tracks", false],
  runways: ["Runway outlines", true],
  extensions: ["Extended centrelines", true],
  home: ["HA home marker and distance", false],
  history: ["Last seen positions", true],
  rings: ["Range rings", true],
  windsock: ["Animated airport windsock", true],
  windCompass: ["Wind compass", false],
  hazards: ["Airport weather alerts", true],
  sky: ["Clouds and visibility", false],
  rain: ["Rain radar · external RainViewer tiles", false],
  modelRain: ["Model precipitation · Open-Meteo", false],
  modelCloud: ["Model clouds · Open-Meteo", false],
  modelWind: ["Model wind · Open-Meteo", false],
  particles: ["Wind particles with model wind", false],
  blend: ["Blend model rain and clouds", false],
  modelRisk: ["Model risks · Open-Meteo", false],
};
const sections = {
  stats: ["Traffic counts", true],
  details: ["Open flight details", false],
  weather: ["Airport weather", true],
  links: ["Airport links", true],
};
const toggles = { ...radarOptions, ...sections };
const appearances={ha:"Follow Home Assistant",midnight:"Midnight",light:"Light",dark:"Dark"};
const artwork={auto:"Automatic",photo:"Photorealistic",classic:"Classic"};
const maps={auto:"Automatic",day:"Day",night:"Night",sun:"HA sunrise / sunset"};
const densities={compact:"Compact",standard:"Standard",detailed:"Detailed"};
const splits={even:"Balanced",default:"Standard",radar:"Larger radar",custom:"Custom width"};
const layouts={
  radar:{width:62,board:36,instruments:68,forecast:58,workspace:"board",totals:"show",split:"default",density:"standard"},
  follow:{width:55,board:35,instruments:88,forecast:48,workspace:"focus",totals:"hide",split:"custom",density:"detailed"},
  weather:{width:68,board:36,instruments:62,forecast:80,workspace:"board",totals:"hide",split:"custom",density:"standard"},
  spotting:{width:48,board:64,instruments:60,forecast:42,workspace:"board",totals:"show",split:"custom",density:"compact"}
};
const layoutDefaults={preset:"radar",density:"standard",split:"default",width:62,board:36,instruments:68,forecast:58,workspace:"board",totals:"show"};
const rangeLimits={width:[42,75],board:[30,85],instruments:[40,95],forecast:[40,95]};
const choices=(items,current)=>Object.entries(items).map(([key,label])=>
  `<option value="${key}" ${key===current?"selected":""}>${label}</option>`).join("");

export function appearanceFields(options,local=false) {
  const field=(key,label,items)=>`<label>${label}<select ${local?"data-appearance":"name"}="${key}">${choices(items,options[key])}</select></label>`;
  return field("appearance","Appearance",appearances)+field("radar_theme","Radar map",maps)+
    (local?field("artwork","Cinema aircraft",artwork)+field("preset","Saved layout",{radar:"Radar",follow:"Follow",weather:"Weather",spotting:"Spotting"})+field("density","Density",densities)+field("split","Desktop layout",splits)+
      field("workspace","While following",{board:"Show flight board",focus:"Focus on Follow"})+
      Object.entries({width:"Radar width",board:"Board height",instruments:"Follow height",forecast:"Forecast height"}).map(([k,label])=>{
        const [lo,hi]=rangeLimits[k],value=options[k]??layoutDefaults[k];
        return `<label class="resize-panel">${label}<span><input type="range" aria-label="${label}" min="${lo}" max="${hi}" data-appearance="${k}" value="${value}"><output>${value}${k==="width"?"%":"vh"}</output></span></label>`;
      }).join(""):"");
}

export function applyAppearance(card,field,value) {
  const {config,_hass:hass}=card;
  if (!config || !hass) return;
  const defaults=cardOptions(config);
  const dark=hass.themes?.darkMode ?? matchMedia("(prefers-color-scheme: dark)").matches;
  const key="airport-appearance:"+JSON.stringify([hass.user?.id,config.entity,defaults.appearance,defaults.radar_theme]);
  const sun=hass.states?.["sun.sun"]?.state;
  if (!field && card.sunState===sun && key===card.appearanceKey && dark===card.appearanceDark) return;
  card.sunState=sun;
  card.appearanceKey=key;
  card.appearanceDark=dark;
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch { /* Storage may be disabled. */ }
  const profiles={};
  for (const name of Object.keys(layouts)) {
    const entry=saved?.profiles?.[name];
    if (entry) profiles[name]=entry;
  }
  const previous=Object.hasOwn(layouts,saved?.preset)?saved.preset:"radar";
  const preset=field==="preset" && Object.hasOwn(layouts,value)?value:previous;
  if (preset!==previous) {
    profiles[previous]=Object.fromEntries(Object.keys(layouts.radar).filter(k=>saved?.[k]!=null).map(k=>[k,saved[k]]));
    saved={...saved,...layouts[preset],...profiles[preset],appearance:saved?.appearance,radar_theme:saved?.radar_theme};
  }
  const options=card.appearance={
    ...layoutDefaults,preset,
    artwork:Object.hasOwn(artwork,saved?.artwork)?saved.artwork:"auto",
    workspace:saved?.workspace==="focus"?"focus":"board",
    totals:saved?.totals==="hide"?"hide":"show",
    density:Object.hasOwn(densities,saved?.density)?saved.density:"standard",
    split:Object.hasOwn(splits,saved?.split)?saved.split:"default",
    appearance:Object.hasOwn(appearances,saved?.appearance)?saved.appearance:defaults.appearance,
    radar_theme:Object.hasOwn(maps,saved?.radar_theme)?saved.radar_theme:defaults.radar_theme,
  };
  for (const [key,[lo,hi]] of Object.entries(rangeLimits)) {
    if (Number.isInteger(saved?.[key])) options[key]=Math.min(hi,Math.max(lo,saved[key]));
  }
  if (saved?.width==null) options.width=({even:50,radar:70})[options.split]??62;
  if (field) {
    if (field==="reset") Object.assign(options,{...layoutDefaults,artwork:"auto",appearance:defaults.appearance,radar_theme:defaults.radar_theme});
    else if (Object.hasOwn(rangeLimits,field)) {
      const [lo,hi]=rangeLimits[field];
      options[field]=Math.max(lo,Math.min(hi,Number(value)));
      if (field==="width") options.split="custom";
    } else if (Object.hasOwn(options,field)) {
      options[field]=value;
      if (field==="split" && value!=="custom") options.width=({even:50,radar:70})[value]??62;
    }
    try {
      if (field==="reset") localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({...options,profiles}));
    } catch { /* Keep the selection for this view. */ }
  }
  const light=options.appearance==="ha"?!dark:options.appearance==="light";
  card.setAttribute("layout",options.preset);
  card.setAttribute("appearance",options.appearance);
  card.setAttribute("scheme",light?"light":"dark");
  card.setAttribute("density",options.density);
  card.setAttribute("split",options.split);
  card.hideStats=options.totals==="hide";
  card.toggleAttribute("focus-follow",options.workspace==="focus");
  card.style.setProperty("--radar-split",options.width/(100-options.width)+"fr");
  for (const k of ["board","instruments","forecast"]) card.style.setProperty("--"+k+"-height",options[k]+"vh");
  const day=toDaylight(sun,light);
  card.toggleAttribute("day-map",options.radar_theme==="sun"?day:options.radar_theme==="auto"?light:options.radar_theme==="day");
}

function toDaylight(sun,fallback) {
  return sun==="above_horizon" || (sun!=="below_horizon" && fallback);
}

const preferences = [
  "appearance", "radar_theme",
  "title",
  "default_tab",
  "zoom",
  "stacked",
  ...Object.keys(toggles),
  ...Object.keys(palette).map((k) => "colour_" + k),
];

export function cardOptions(config) {
  const result = {
    appearance:Object.hasOwn(appearances,config.appearance)?config.appearance:"ha",
    radar_theme:Object.hasOwn(maps,config.radar_theme)?config.radar_theme:"auto",
    title: typeof config.title === "string" ? config.title.trim() : "",
    default_tab: Object.hasOwn(views, config.default_tab)
      ? config.default_tab
      : "traffic",
    zoom: zooms.includes(Number(config.zoom)) ? Number(config.zoom) : 1,
    stacked: config.stacked === true,
  };
  for (const [name, [, fallback]] of Object.entries(toggles)) {
    result[name] = typeof config[name] === "boolean" ? config[name] : fallback;
  }
  if (result.particles) result.modelWind=true;
  result.colours = {};
  for (const [k, [, fallback]] of Object.entries(palette)) {
    const value = config["colour_" + k];
    result.colours[k] = typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }
  return result;
}

export function isAirport(state) {
  return (
    state?.attributes?.za_sensor === "airborne" &&
    !!state.attributes.airport_icao
  );
}
function airports(hass) {
  return Object.values(hass?.states || {})
    .filter(isAirport)
    .map((state) => {
      const a = state.attributes;
      const name = a.airport || a.friendly_name || a.airport_icao;
      const code = [a.iata, a.airport_icao].filter(Boolean).join(" / ");
      return {
        id: state.entity_id,
        label: `${name} (${code})${state.state === "unavailable" ? " · Offline" : ""}`,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
export function firstAirport(hass, unused = []) {
  const options = airports(hass);
  const preferred = new Set(unused || []);
  return (options.find((item) => preferred.has(item.id)) || options[0])?.id;
}

const group = (label, entries) => `<fieldset><legend>${label}</legend>
  <div class="pair">${Object.entries(entries)
    .map(
      ([key, [name]]) => `<label class="switch">
    <input name="${key}" type="checkbox" role="switch"><span>${name}</span>
  </label>`,
    )
    .join("")}</div></fieldset>`;

class AirportTrafficEditor extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${styles}</style>
      <div class="form">
      <label>Airport<select name="entity"></select></label>
      <p class="status" role="status" hidden></p>
      <label>Card title <input type="text" name="title" maxlength="60" placeholder="Use airport name" autocomplete="off"></label>
      <div class="pair">
        <label>Opening tab<select name="default_tab">${Object.entries(views)
          .map(([k, v]) => `<option value="${k}">${v}</option>`)
          .join("")}</select></label>
        <label>Starting zoom<select name="zoom">${zooms.map((z) => `<option value="${z}">${z}×</option>`).join("")}</select></label>
      </div>
      <div class="pair">${appearanceFields({})}</div>
      <label>Layout<select name="stacked"><option value="auto">Automatic</option><option value="stacked">Radar above flight list</option></select></label>
      ${group("Radar", radarOptions)}
      ${group("Card sections", sections)}
      <details><summary>Aircraft colours</summary><div class="pair">
        ${Object.entries(palette).map(([k, [name]]) =>
          `<label class="switch"><input type="color" name="colour_${k}">${name}</label>`).join("")}
      </div></details>
      <div class="help">For another airport, radar radius or update interval, open <a href="/config/integrations" target="_blank" rel="noopener">Devices &amp; services ↗</a> and choose HA Airport Traffic ZA.</div>
      <button type="button">Reset display settings</button>
      </div>`;
    this.fields = Object.fromEntries(
      [...root.querySelectorAll("[name]")].map((el) => [el.name, el]),
    );
    root.addEventListener("input", (e) => {
      if (e.target === this.fields.title) this.change("title", e.target.value);
    });
    root.addEventListener("change", ({ target }) => {
      if (target === this.fields.title) return;
      const key = target.name;
      const value =
        target.type === "checkbox"
          ? target.checked
          : key === "zoom"
            ? Number(target.value)
            : key === "stacked"
              ? target.value === "stacked"
              : target.value;
      this.change(key, value);
    });
    root.querySelector("button").addEventListener("click", () => {
      const config = { ...this.config };
      for (const name of preferences) delete config[name];
      this.commit(config);
    });
  }

  setConfig(config) {
    this.config = { ...config };
    const options = cardOptions(config);
    const fields = this.fields;
    const title = typeof config.title === "string" ? config.title : "";
    if (fields.title.value !== title) fields.title.value = title;
    for (const [key, value] of Object.entries(options.colours))
      fields["colour_" + key].value = value;
    fields.appearance.value=options.appearance;
    fields.radar_theme.value=options.radar_theme;
    fields.default_tab.value = options.default_tab;
    fields.zoom.value = String(options.zoom);
    fields.stacked.value = options.stacked ? "stacked" : "auto";
    for (const name of Object.keys(toggles))
      fields[name].checked = options[name];
    this.syncAirports();
  }

  set hass(hass) {
    this._hass = hass;
    this.syncAirports();
  }

  syncAirports() {
    if (!this._hass || !this.config) return;
    const list = airports(this._hass);
    const selected = this.config.entity;
    const signature = JSON.stringify([list, selected]);
    if (signature === this.signature) return;
    this.signature = signature;
    const select = this.fields.entity;
    const status = this.shadowRoot.querySelector(".status");
    const missing = selected && !list.some((item) => item.id === selected);
    const placeholder = missing
      ? "Saved airport unavailable"
      : list.length
        ? "Choose an airport"
        : "Waiting for airport sensors";
    select.innerHTML =
      (!selected || missing
        ? `<option disabled value="">${placeholder}</option>`
        : "") +
      list
        .map(
          ({ id, label }) =>
            `<option value="${esc(id)}">${esc(label)}</option>`,
        )
        .join("");
    select.value = missing ? "" : selected || "";
    select.disabled = !list.length;
    status.textContent = !list.length
      ? "Waiting for Home Assistant to load airport sensors. If none appear, check HA Airport Traffic ZA in Devices & services and enable Airborne."
      : missing
        ? "Check the saved airport’s Airborne sensor or choose another airport."
        : "";
    status.hidden = !status.textContent;
  }

  change(key, value) {
    const config = { ...this.config, [key]: value };
    if (key === "title" && !value) delete config.title;
    this.commit(config);
  }
  commit(config) {
    this.setConfig(config);
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config },
        bubbles: true,
        composed: true,
      }),
    );
  }
}

const styles = `
  :host{display:block;container-type:inline-size;color:var(--primary-text-color,#1c3142);font:14px/1.45 var(--primary-font-family,system-ui,sans-serif)}
  *{box-sizing:border-box}
  .form{display:grid;gap:15px;padding:6px 2px 14px}
  label{display:grid;min-width:0;gap:5px;font-weight:550}
  select,input[type=text]{font:inherit;font-weight:400;color:inherit;min-width:0;width:100%;height:44px;border:1px solid var(--divider-color,#bac7d3);border-radius:9px;padding:0 10px;background:var(--card-background-color,#fff);text-overflow:ellipsis}
  option{color:var(--primary-text-color,#1c3142);background:var(--card-background-color,#fff)}
  .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14px;row-gap:4px}
  summary{cursor:pointer;font-weight:600} input[type=color]{width:32px;padding:0;background:none;border:0;cursor:pointer}
  fieldset{min-width:0;border:1px solid var(--divider-color,#bac7d3);border-radius:12px;margin:0;padding:4px 12px 10px}
  legend{font-weight:650;padding:0 6px}
  .switch{display:flex;align-items:center;gap:9px;line-height:1.3;font-weight:400;min-height:40px;cursor:pointer}
  input[type=checkbox]{appearance:none;cursor:pointer;width:34px;height:20px;margin:0;flex:none;background:var(--secondary-text-color,#60788f);border-radius:16px;padding:3px}
  input[type=checkbox]:checked{background:var(--primary-color,#0284a0)}
  input[type=checkbox]:before{content:"";display:block;width:14px;height:14px;border-radius:50%;background:white}
  input[type=checkbox]:checked:before{transform:translateX(14px)}
  .help,.status{font-size:13px;color:var(--secondary-text-color,#53687b);margin:0}
  .status{border-left:3px solid var(--warning-color,#f5a423);padding-left:10px}
  button,a{color:var(--primary-color,#006a85);font:inherit;font-weight:600}
  button{cursor:pointer;justify-self:start;padding:8px 0;background:transparent;border:0}
  :focus-visible{outline:2px solid var(--primary-color,#038bb0);outline-offset:2px}
  @container(max-width:370px){fieldset .pair{grid-template-columns:1fr}.pair{column-gap:8px}}
`;

if (!customElements.get("airport-traffic-za-editor"))
  customElements.define("airport-traffic-za-editor", AirportTrafficEditor);

export function divider(card,field) {
  const width=field==="width", [min,max]=rangeLimits[field];
  const label=width?"Resize radar and board":"Resize flight board and Follow";
  return `<div class="panel-divider" data-divider="${field}" tabindex="0" role="separator" aria-label="${label}" title="${label} · Drag or use arrow keys"
    aria-orientation="${width?"vertical":"horizontal"}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${card.appearance?.[field]??layoutDefaults[field]}"></div>`;
}

export function bindDividers(card) {
  const root=card.shadowRoot;
  let drag;
  function resize(el,value,commit) {
    const field=el.dataset.divider,[lo,hi]=rangeLimits[field];
    const v=Math.round(Math.max(lo,Math.min(hi,value)));
    if (commit) applyAppearance(card,field,v);
    else card.style.setProperty(field==="width"?"--radar-split":"--board-height",field==="width"?v/(100-v)+"fr":v+"vh");
    el.setAttribute("aria-valuenow",v);
    const range=root.querySelector(`[data-appearance="${field}"]`);
    if (range) {
      range.value=v;
      range.nextElementSibling.textContent=v+(field==="width"?"%":"vh");
      if (field==="width") root.querySelector("[data-appearance=split]").value="custom";
    }
  }
  root.addEventListener("pointerdown",e=>{
    const el=e.target.closest("[data-divider]");
    if (!el || !e.isPrimary || e.button!==0) return;
    const rect=el.closest("main").getBoundingClientRect();
    drag={el,rect,id:e.pointerId,old:card.appearance[el.dataset.divider]};
    card.resizing=true;
    el.setPointerCapture(e.pointerId);
  });
  root.addEventListener("pointermove",e=>{
    if (drag?.id!==e.pointerId) return;
    const {el,rect}=drag;
    const width=el.dataset.divider==="width";
    resize(el,width?Math.min(rect.width-334,e.clientX-rect.left)*100/rect.width:(e.clientY-rect.top)*100/innerHeight,false);
  });
  function finish(e) {
    if (drag?.id!==e.pointerId) return;
    const {el,old}=drag;
    drag=null;
    card.resizing=false;
    resize(el,e.type==="pointerup"?Number(el.getAttribute("aria-valuenow")):old,true);
  }
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) root.addEventListener(name,finish);
  root.addEventListener("keydown",e=>{
    const el=e.target.closest("[data-divider]");
    if (!el) return;
    const amount={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.key];
    if (!amount) return;
    e.preventDefault();
    resize(el,card.appearance[el.dataset.divider]+amount,true);
  });
}

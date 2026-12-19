// Public airport views use only the integration's bundled catalogue and HA websocket.
import { esc, icon, flag } from "./ui.js";
import { isAirport } from "./editor.js";

export const provinces = {
  "Eastern Cape": {
    FAEL: ["ELS", "East London · King Phalo"],
    FAPE: ["PLZ", "Gqeberha · Chief Dawid Stuurman"],
    FAUT: ["UTT", "Mthatha"],
  },
  "Free State": { FABL: ["BFN", "Bloemfontein · Bram Fischer"] },
  "Gauteng": {
    FAOR: ["JNB", "Johannesburg · O.R. Tambo"],
    FALA: ["HLA", "Lanseria"],
  },
  "KwaZulu-Natal": {
    FALE: ["DUR", "Durban · King Shaka"],
    FAMG: ["MGH", "Margate"],
    FAMU: ["MZQ", "Mkuze"],
    FAPM: ["PZB", "Pietermaritzburg"],
    FARB: ["RCB", "Richards Bay"],
  },
  "Limpopo": {
    FAHT: ["HDS", "Hoedspruit"],
    FAPH: ["PHW", "Phalaborwa"],
    FAPP: ["PTG", "Polokwane"],
  },
  "Mpumalanga": {
    FAKN: ["MQP", "Kruger Mpumalanga"],
    FASZ: ["SZK", "Skukuza"],
  },
  "North West": { FAMM: ["MBD", "Mahikeng"] },
  "Northern Cape": {
    FAKM: ["KIM", "Kimberley"],
    FASS: ["SIS", "Sishen"],
    FAUP: ["UTN", "Upington"],
  },
  "Western Cape": {
    FACT: ["CPT", "Cape Town"],
    FAGG: ["GRJ", "George"],
  },
};
export const airports = Object.assign({}, ...Object.values(provinces));

// Only the single-purpose dashboard can borrow the default city's title.
// Leave custom headings, other dashboards and the saved Lovelace config alone.
export function syncHeading(card,restore=false) {
  const old=card.borrowedHeading;
  const active=!restore && card.away && /^\/airport-traffic(?:\/\d+)?\/?$/.test(location.pathname);
  const city=airports[card.icao]?.[1];
  if (old) {
    if (active && old.node.isConnected && old.node.data===city) return;
    if (old.node.data===old.shown) old.node.data=old.original;
    card.borrowedHeading=null;
  }
  if (!active || !city || !card.isConnected) return;
  const source=card._hass.states[card.config.entity]?.attributes.airport_icao;
  const original=airports[source]?.[1];
  if (!original) return;
  for (let root=card.getRootNode();root.host;root=root.host.getRootNode()) {
    if (root.host.localName!=="hui-root") continue;
    const candidates=root.querySelectorAll('[slot="title"],.toolbar .title,.toolbar .main-title,.toolbar-title,.header .title,ha-top-app-bar-fixed .title');
    for (const el of candidates) {
      const node=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE && n.data.trim()===original);
      if (node && el.textContent.trim()===original) {
        card.borrowedHeading={node,original:node.data,shown:city};
        node.data=city;
        return;
      }
    }
    return;
  }
}

export function chooseAirport(card, code) {
  if (!Object.hasOwn(airports, code)) return;
  const source = card._hass.states[card.config.entity]?.attributes.airport_icao;
  const configured = Object.values(card._hass.states)
    .find(s => isAirport(s) && s.attributes.airport_icao === code);
  card.resetAirport();
  if (code !== source) {
    card.away = airports[source]?.[0] || "default";
    if (configured) card.entity = configured.entity_id;
    else {
      const [iata, airport] = airports[code];
      card.preview = {source, code, next:0, status:"loading"};
      card.icao = code;
      card.updateData([{state:"unavailable", attributes:{iata, airport, airport_icao:code}}]);
      refreshPreview(card);
      return;
    }
  }
  card.hass = card._hass;
}

export function airportPicker(card, data) {
  const source = card._hass.states[card.config.entity]?.attributes.airport_icao;
  const options = Object.entries(provinces).map(([province, group]) =>
    `<optgroup label="${province}">${Object.entries(group).map(([code, [iata, name]]) =>
      `<option value="${code}" ${code === card.icao ? "selected" : ""}>${iata} · ${name}${code === source ? " (default)" : ""}</option>`
    ).join("")}</optgroup>`
  ).join("");
  const title = !card.away && card.options.title || data.airport || card.icao;
  return `<label class="name">
    <span class="location">${flag} ${esc(data.iata || "ZA")} <i></i> ${esc(card.icao)} ${icon("chevron",16)}</span>
    <strong>${esc(title)}</strong>
    <select aria-label="Change airport by province" title="Change airport by province">${options}</select>
  </label>`;
}

export function awayBar(card) {
  if (!card.away) return "";
  return `<div class="away"><span><b>Viewing ${esc(airports[card.icao]?.join(" · "))}</b> · ${card.preview ? "Quick view · Free radar" : "Configured airport"}</span>
    <button data-action="default-airport">Back to ${esc(card.away)}</button></div>`;
}

export function previewMessage(view) {
  switch (view?.status) {
    case "loading": return ["Loading airport", "Requesting the latest radar report…"];
    case "wait": return ["Switching airports", "The next free request will start shortly."];
    case "reserved": return ["Quick view paused", "Saving the remaining free requests for configured airports. Try again after 02:00 SAST."];
    case "limited": return ["Free radar paused", "The provider has limited requests. Quick view will retry automatically."];
    case "failed": return ["Airport unavailable", "Quick view will retry automatically. You can still switch airports."];
    default: return null;
  }
}

export async function refreshPreview(card) {
  const view = card.preview;
  if (!view || !card.isConnected || document.hidden || card.offscreen || Date.now() < view.next) return;
  view.next = Infinity;
  let result;
  try {
    result = await card._hass.callWS({
      type:"ha_airport_traffic_za/preview", source:view.source, icao:view.code,
    });
    if (result.status === "ok" && result.traffic?.airport_icao !== view.code) throw Error();
  } catch {
    result = {status:"failed", retry:60};
  }
  // A response for an earlier selection must never paint the newly selected map.
  if (card.preview !== view) return;
  view.next = Date.now() + 1000 * (result.retry || 210);
  view.status = result.status;
  const {traffic, weather, movements, airborne, radar_requests} = result;
  const sensor = attributes => attributes && ({attributes});
  card.updateData(traffic ? [
    {state:String(airborne), attributes:{...traffic, radar_requests, radar_quota_day:result.radar_quota_day,
      free_airports:result.free_airports}},
    sensor(weather), null, sensor(movements), sensor(movements),
  ] : [{...card.last[0], state:"unavailable"}]);
}

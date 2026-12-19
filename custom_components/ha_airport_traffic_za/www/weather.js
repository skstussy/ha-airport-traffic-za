// METAR describes conditions at one station. Never spread them across the map.
import {clock, esc, icon, num} from "./ui.js";
import {compass} from "./aircraft.js";
import runways from "./runways.js";

const descriptions = {
  rain:"Rain", storm:"Thunderstorm", hail:"Hail", fog:"Fog", drizzle:"Drizzle",
  pellets:"Small hail / snow pellets", mist:"Mist", snow:"Snow", vicinity:"Weather nearby",
};
const sky = {FEW:"Few", SCT:"Scattered", BKN:"Broken", OVC:"Overcast", VV:"Vertical visibility",
  CAVOK:"CAVOK", NSC:"No significant cloud", CLR:"Clear", SKC:"Clear"};
const deg = Math.PI / 180;
const finite = Number.isFinite;
const speed = n => finite(n) ? num(n," kt")+" · "+num(n*1.852," km/h") : "—";
const direction = w => finite(w.wind) && w.wind >= 0 && w.wind <= 360 && w.speed_kt > 0;
const from = w => w.speed_kt === 0 ? "Calm" : direction(w) ?
  String(w.wind).padStart(3,"0")+"° "+compass(w.wind) : w.wind === "VRB" ? "Variable" : "—";
const warnings = w => (w.phenomena || []).map(k => descriptions[k]).filter(Boolean).join(" · ");
const visibility = w => finite(w.visibility_km) ?
  (w.visibility_minimum ? "≥ " : "")+(w.visibility_km < 1 ? num(w.visibility_km*1000," m") : w.visibility_km+" km") : "—";
const cloudText = w => (w.clouds || []).map(c =>
  [sky[c.cover] || c.cover, finite(c.base_ft) ? num(c.base_ft," ft") : "", c.type].filter(Boolean).join(" ")
).join(" · ") || sky[w.sky] || w.sky || "—";

function components(w,bearing) {
  const delta = w.wind*deg-bearing;
  const head = w.speed_kt*Math.cos(delta), cross = w.speed_kt*Math.sin(delta);
  const value = n => Math.abs(n).toFixed(1)+" kt";
  return [(head < -0.05 ? "Tail " : "Head ")+value(head),
    "Cross "+value(cross)+(Math.abs(cross)<0.05 ? "" : cross>0 ? " R" : " L")];
}

export function followWeather(card, fix) {
  const w=card.weather;
  if (!w || !card.options.weather || card.replay || card.lost) return "";
  const along=direction(w) && finite(fix.track) && !fix.uncertain && !fix.ground ?
    components(w,fix.track*deg).join(" · ")+" relative to track" : from(w)+" · "+num(w.speed_kt," kt");
  return `<button class="follow-weather" data-action="weather-info">
    <b>${esc(card.icao)} surface · ${clock(w.observed)} SAST</b>
    <small>${esc(along)}</small>
    <small>${esc([warnings(w),cloudText(w)].filter(Boolean).join(" · "))}${w.clouds?.some(c=>finite(c.base_ft))?" above airport":""}</small>
  </button>`;
}

function runwayRows(icao,w) {
  if (!direction(w)) return "<small>Runway components need a steady reported direction.</small>";
  // METAR uses true north. Runway numbers are rounded magnetic headings.
  return (runways[icao] || []).map(([a,x,y,b,u,v]) => {
    const bearing = Math.atan2((u-x)*Math.cos((v+y)*deg/2),v-y);
    return [a,b].map((id,i) => {
      const [along,across]=components(w,bearing+i*Math.PI);
      return `<div class="wind-row"><b>RWY ${esc(id)}</b>
        <span>${along}</span><span>${across}</span></div>`;
    }).join("");
  }).join("");
}

export function weatherDetails(icao,w) {
  const cells = [
    ["Wind from",from(w)],["Wind speed",speed(w.speed_kt)],["Gusts",speed(w.gust_kt)],
    ["Visibility",visibility(w)],["Temperature",num(w.temperature_c," °C")],
    ["Dew point",num(w.dewpoint_c," °C")],["Pressure",num(w.pressure_hpa," hPa")],
    ["Flight category",w.category || "—"],
  ];
  const codes = (w.weather_codes || []).join(" ");
  return `<div class="report">
    <small>${esc(icao)} · Airport weather · ${clock(w.observed)} SAST${Date.now()-Date.parse(w.observed)>5400000 ? " · Older than 90 min" : ""}</small>
    ${warnings(w) || codes ? `<b class="amber">${esc([warnings(w),codes].filter(Boolean).join(" · "))}</b>` : ""}
    <div class="wx-values">${cells.map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    <small>Clouds · heights above airport</small>${esc(cloudText(w))}
    <h4>Runway wind · estimated</h4>
    ${runwayRows(icao,w)}
    <small>L / R indicates the side the wind comes from. Surface observations only. For display, never for flight planning.</small>
    <code>${esc(w.report || "Raw report unavailable")}</code></div>`;
}

export function openWeather(card) {
  if (!card.weather) return;
  const dialog = document.createElement("dialog");
  dialog.className = "alerts wx-dialog";
  dialog.setAttribute("aria-label","Airport weather");
  dialog.innerHTML = `<div class="alert-top"><strong>${icon("weather")} Airport weather</strong>
    <button aria-label="Close" class="dismiss">×</button></div>
    ${weatherDetails(card.icao,card.weather)}`;
  card.shadowRoot.append(dialog);
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclose = () => {
    dialog.remove();
    card.render();
    card.shadowRoot.querySelector("[data-action=weather-info]")?.focus({preventScroll:true});
  };
  dialog.showModal();
}

export function station(card) {
  const {weather:w,options:o} = card;
  if (!w || !o.weather || !o.windsock || card.replay || !finite(w.speed_kt) || w.speed_kt<0) return "";
  const [x,y] = card.base.airport;
  const angle = direction(w) ? w.wind+90 : 90;
  const speed = w.speed_kt;
  const gust = Math.max(speed,w.gust_kt || 0);
  const stretch = n => .55+.45*Math.min(n/15,1);
  const wind = speed===0 ? "Calm" : (direction(w) ? w.wind+"°" : w.wind==="VRB" ? "VRB" : "—")+" "+speed+(gust>speed?"G"+gust:"")+" kt";
  const animated = direction(w) ? "flutter" : "";
  return `<g class="windsock" transform="translate(${x+20},${y-20})" role="button" tabindex="0"
      data-action="weather-info" aria-label="Airport wind · ${esc(wind)} · Open weather">
    <title>Wind from ${esc(from(w))} · ${esc(wind)} · ${clock(w.observed)} SAST</title>
    <path d="M-16 16L0 0" stroke="#c8dedb" stroke-width="1.6"/>
    <circle r="6" fill="#122737" stroke="#dcebf8"/>
    ${!direction(w) && speed>0 ? '<circle r="9" fill="#0e2435" stroke="#ffce84" stroke-width="2" stroke-dasharray="3 2"/>' :
    `<g transform="rotate(${angle})"><g class="${animated}" style="--duration:${Math.max(.32,1.65-gust*.045)}s;--len:${stretch(speed)};--gust:${stretch(gust)}" transform="scale(${stretch(speed)} 1)">
      <path d="M0-5L25-2V2L0 5Z" fill="#ff624e" stroke="#072135" stroke-width="1"/>
      <path d="M5-4L10-3.6V3.6L5 4Z M15-3L20-2.4V2.4L15 3Z" fill="white"/>
    </g></g>`}
    <circle r="1.8" fill="#fff"/>
    <text x="0" y="-${direction(w)&&Math.sin(angle*deg)<-.45 ? 28 : 10}" text-anchor="middle" fill="#fff" stroke="#071622" stroke-width="3" paint-order="stroke" font-size="10" font-weight="700">${esc(wind)}</text>
  </g>`;
}

export function stationBadge(card) {
  const {weather:w,options:o} = card;
  if (!o.weather || !w || card.replay || (!o.sky && !o.hazards)) return "";
  const report = [o.hazards && (warnings(w) || w.weather_codes?.join(" ")),
    o.sky && cloudText(w),o.sky && finite(w.visibility_km) && "Vis "+visibility(w)].filter(Boolean);
  if (!report.length) return "";
  return `<button class="wx-station ${o.hazards && warnings(w) ? "amber" : ""}" data-action="weather-info">
    ${esc(card.icao)} · ${clock(w.observed)} · ${esc(report.join(" · "))}</button>`;
}

export function weatherLayers(card) {
  const o = card.options;
  if (!o.weather) return "";
  return `<b class="wx-title">${icon("weather",16)} Weather</b>
    ${Object.entries({windsock:"Windsock",sky:"Clouds & visibility",hazards:"Airport hazards",rain:"Rain radar"})
      .map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" ${o[k]?"checked":""}>${v}</label>`).join("")}
    <small>${card.replay ? "Current station reports hidden in replay." : card.weather ?
        "Wind, clouds and hazards at "+esc(card.icao)+" · "+clock(card.weather.observed)+" SAST" : "Airport METAR unavailable"}</small>
    <small>External RainViewer tiles · Hatching marks missing coverage. Try model rain if unavailable.</small>
    ${o.rain ? `<label class="wx-opacity">Radar opacity <input aria-label="Rain opacity" type="range" min="10" max="100" step="5" data-opacity value="${card.opacity}"><output>${card.opacity}%</output></label>
      <small>${card.replay ? "Rain follows recorded time." : "Past 2 hours · 10-minute frames"} · Coverage can vary.</small>` : ""}
    <b class="wx-title">Hourly model · Open-Meteo</b>
    ${Object.entries({modelRain:"Model rain",modelCloud:"Model clouds",modelWind:"Model wind"})
      .map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" ${o[k]?"checked":""}>${v}</label>`).join("")}
    <small>Airport grid · 24 km spacing. Cloud %, precipitation in the preceding hour (mm), surface wind in kt. Estimates only.</small>
    ${o.modelRain || o.modelCloud || o.modelWind ? `<label class="wx-opacity">Model opacity <input aria-label="Model opacity" type="range" min="10" max="100" step="5" data-opacity="model" value="${card.modelOpacity}"><output>${card.modelOpacity}%</output></label>` : ""}
    ${card.weather ? '<button class="mint" data-action="weather-info">Airport weather ↗</button>' : ""}`;
}

// METAR describes conditions at one station. Never spread them across the map.
import {clock, esc, icon, num} from "./ui.js";
import {compass} from "./aircraft.js";
import runways from "./runways.js";

const layers=["windsock","sky","hazards","rain","modelRain","modelCloud","modelWind","windCompass","particles","streamlines","blend","modelRisk"];
const preferenceKey=card=>"airport-weather-v1:"+(card._hass.user?.id || "local")+":"+card.icao;

export function loadWeather(card,defaults) {
  card.weatherKey=preferenceKey(card);
  card.limits={wind:20,vis:5,storm:true,cross:15};
  card.rememberWeather=card.storageError=false;
  card.forecastOpen=false;
  card.hideTrends=null;
  card.horizon=6;
  card.windLevel='surface';
  card.density=450;
  card.opacity=60;
  card.modelOpacity=50;
  card.shadeOpacity=100;
  card.modelCell=null;
  card.modelOpen=card.modelPlaying=card.modelPaused=false;
  card.modelHour=0;
  for (const k of layers) card.options[k]=defaults[k];
  try {
    const saved=JSON.parse(localStorage.getItem(card.weatherKey));
    if (!saved || typeof saved!=="object") return;
    card.rememberWeather=true;
    if ([10,15,20,25,30,40].includes(saved.limits?.wind)) card.limits.wind=saved.limits.wind;
    if ([1,3,5,8,10].includes(saved.limits?.vis)) card.limits.vis=saved.limits.vis;
    if ([0,5,10,15,20,25,30].includes(saved.limits?.cross)) card.limits.cross=saved.limits.cross;
    if (typeof saved.limits?.storm==="boolean") card.limits.storm=saved.limits.storm;
    if (["surface","850","700","auto"].includes(saved.windLevel)) card.windLevel=saved.windLevel;
    if ([180,450,900].includes(saved.density)) card.density=saved.density;
    for (const k of layers) if (typeof saved[k]==="boolean") card.options[k]=saved[k];
    for (const k of ["opacity","modelOpacity","shadeOpacity"]) {
      if (Number.isFinite(saved[k]) && saved[k]>=10 && saved[k]<=100) card[k]=saved[k];
    }
  } catch { /* The card still works without browser storage. */ }
}

export function saveWeather(card) {
  try {
    if (card.rememberWeather) {
      const values=Object.fromEntries(layers.map(k=>[k,card.options[k]]));
      localStorage.setItem(card.weatherKey,JSON.stringify({...values,limits:card.limits,windLevel:card.windLevel,density:card.density,opacity:card.opacity,modelOpacity:card.modelOpacity,shadeOpacity:card.shadeOpacity}));
    } else localStorage.removeItem(card.weatherKey);
    card.storageError=false;
  } catch { card.storageError=true; }
}

export function weatherPreset(card,preset) {
  const regional=preset==="regional";
  const station=preset!=="aircraft";
  Object.assign(card.options,{windsock:station,sky:station,hazards:station,rain:false,
    modelRain:regional,modelCloud:regional,modelWind:regional,modelRisk:false,blend:regional});
  card.modelPlaying=card.modelPaused=card.rainLoop=false;
  card.modelHour=0;
  card.modelCell=null;
  card.modelOpen=regional;
  if (!regional) card.forecastOpen=false;
  card.layers=false;
  saveWeather(card);
}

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
function warnings(w,limits={wind:20,vis:5,storm:true}) {
  const heavy=w.weather_codes?.some(c=>c.startsWith("+") && c.includes("RA"));
  const alerts=(w.phenomena || []).filter(k=>k!=="storm" || limits.storm).map(k=>k==="rain" && heavy?"Heavy rain":descriptions[k]).filter(Boolean);
  if (w.speed_kt>=limits.wind) alerts.push("Strong wind · "+w.speed_kt+" kt");
  if (w.gust_kt>=30) alerts.push("Gusts "+w.gust_kt+" kt");
  if (finite(w.visibility_km) && !w.visibility_minimum && w.visibility_km<limits.vis) alerts.push("Reduced visibility");
  if (w.clouds?.some(c=>["BKN","OVC","VV"].includes(c.cover) && finite(c.base_ft) && c.base_ft<1000)) alerts.push("Low ceiling");
  return alerts.join(" · ");
}

const age=w=>`<span data-wx-age="${Date.parse(w.observed)}">${weatherAge(Date.parse(w.observed))}</span>`;
export const weatherAge=t=>finite(t)?Math.max(0,Math.floor((Date.now()-t)/60000))+" min ago":"—";
const severity=w=>w.phenomena?.some(k=>["hail","storm"].includes(k)) ? "severe" : "caution";
const bearingOf=([,x,y,,u,v])=>Math.atan2((u-x)*Math.cos((v+y)*deg/2),v-y);
export function crossAlerts(icao,cell,limit=15) {
  if (!limit) return [];
  return crosswinds(icao).flatMap(({label,read})=>{
    const kt=read(cell);
    return kt>=limit?[`RWY ${label} crosswind ${kt.toFixed(1)} kt`]:[];
  });
}
const hazards=(icao,w,limits)=>[warnings(w,limits),...(direction(w)?crossAlerts(icao,[0,0,w.speed_kt,w.wind],limits?.cross):[])].filter(Boolean).join(" · ");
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
  if (!w || !card.options.weather || card.browsingWeather || card.replay || card.lost) return "";
  const along=direction(w) && finite(fix.track) && !fix.uncertain && !fix.ground ?
    components(w,fix.track*deg).join(" · ")+" relative to track" : "";
  return `<button class="follow-weather" data-action="weather-info">
    <b>${esc(card.icao)} surface · ${clock(w.observed)} SAST · Observed</b>
    <small>${esc(from(w))} · ${num(w.speed_kt," kt")}</small>
    ${along?`<small>${esc(along)}</small>`:""}
    <small>${esc([warnings(w),cloudText(w)].filter(Boolean).join(" · "))}${w.clouds?.some(c=>finite(c.base_ft))?" above airport":""}</small>
  </button>`;
}

// Keep each component pair with its own runway heading, including near ties.
// Use surveyed endpoints in the same local projection as the component calculation.
function runwayDiagram(icao,w) {
  const strips=runways[icao];
  if (!strips?.length || !direction(w)) return "";
  const cos=Math.cos(strips[0][2]*deg);
  const points=strips.flatMap(([a,x,y,b,u,v])=>[[a,x*cos,-y],[b,u*cos,-v]]);
  const bounds=i=>{
    const values=points.map(p=>p[i]);
    const lo=Math.min(...values),hi=Math.max(...values);
    return [(lo+hi)/2,hi-lo];
  };
  const [cx,width]=bounds(1),[cy,height]=bounds(2);
  const scale=86/Math.max(width,height,.0001);
  const coords=points.map(([name,x,y])=>[name,70+(x-cx)*scale,70+(y-cy)*scale]);
  return `<svg class="wind-plan" viewBox="0 0 220 140" role="img" aria-label="North-up ${esc(icao)} runways · wind from ${w.wind} degrees">
    <circle cx="70" cy="70" r="68" fill="none" stroke="var(--line)"/>
    <g transform="rotate(${w.wind} 70 70)" stroke="var(--mint)" stroke-width="1.6" opacity=".65" stroke-linecap="round" stroke-dasharray="7 17">
      <path class="runway-flow" style="--flow-period:${Math.max(.4,12/Math.max(1,w.speed_kt))}s" d="M30 20V120M50 8V132M70 5V135M90 8V132M110 20V120"/>
    </g>
    ${strips.map((_,i)=>{
      const [,x,y]=coords[2*i], [,u,v]=coords[2*i+1];
      return `<path d="M${x} ${y}L${u} ${v}" stroke="currentColor" stroke-width="6" stroke-linecap="round" opacity=".7"/>
        <path d="M${x} ${y}L${u} ${v}" stroke="var(--surface,#091626)" stroke-dasharray="3 3"/>`;
    }).join("")}
    <g text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">
      ${coords.map(([name,x,y],i)=>{
        const [,u,v]=coords[i^1],a=Math.atan2(y-v,x-u);
        return `<text x="${x+13*Math.cos(a)}" y="${y+4+13*Math.sin(a)}">${esc(name)}</text>`;
      }).join("")}
      <text x="179" y="20">N ↑</text><text x="179" y="118">${Math.round(w.wind)}°</text>
      <text x="179" y="133">${Number(w.speed_kt.toFixed(1))} kt</text>
    </g>
    <circle cx="179" cy="67" r="36" fill="none" stroke="var(--line)"/>
    <path d="M179 40V94M168 81L179 94L190 81" transform="rotate(${w.wind} 179 67)" fill="none" stroke="var(--mint)" stroke-width="4" stroke-linecap="round"/>
  </svg><small>North up · Arrow shows airflow · Components relative to each runway</small>`;
}

export function windHistory(icao,reports) {
  const strips=runways[icao] || [];
  return reports.slice().reverse().map(w=>{
    const ends=strips.map(row=>{
      if (w.speed_kt===0) return "Calm";
      if (!direction(w)) return "Variable or missing direction";
      return "RWY "+esc(row[0])+" · "+components(w,bearingOf(row)).join(" · ");
    });
    return `<small>${new Date(w.time+7200000).toISOString().slice(5,10)} ${clock(w.time)} · ${w.speed_kt} kt · ${[...new Set(ends)].join(" / ")}</small>`;
  }).join("");
}

export function runwayWinds(icao,w) {
  if (!w || (!direction(w) && w.speed_kt!==0)) return "<small>No steady model wind for this hour</small>";
  return runwayDiagram(icao,w)+(runways[icao] || []).map(row=>[row[0],row[3]].map((id,i)=>{
    const [along,across]=w.speed_kt===0?["Calm","Cross 0 kt"]:components(w,bearingOf(row)+i*Math.PI);
    return `<div class="runway-wind"><b>RWY ${esc(id)}</b><span class="${along.startsWith("Tail")?"amber":"mint"}">${along==="Calm"?"":along.startsWith("Tail")?"↑ ":"↓ "}${along}</span><span>${across.endsWith(" R")?"← ":across.endsWith(" L")?"→ ":""}${across}</span></div>`;
  }).join("")).join("");
}

// Rank geometric runway ends by observed headwind only. This never indicates ATC use.
export function windAlignment(icao,w) {
  if (!w || !direction(w) || w.wind_sector?.length || !finite(Date.parse(w.observed)) ||
      Math.abs(Date.now()-Date.parse(w.observed))>5400000) return "";
  const ends=(runways[icao] || []).flatMap(row=>[row[0],row[3]].map((id,i)=>{
    const bearing=bearingOf(row)+i*Math.PI;
    return {id,bearing,head:w.speed_kt*Math.cos(w.wind*deg-bearing)};
  })).sort((a,b)=>b.head-a.head);
  const best=ends[0];
  if (!best || best.head<0.1) return "";
  const top=ends.filter(e=>best.head-e.head<.1).map(e=>esc(e.id)).join(" / ");
  return `<div class="alignment"><b>Most headwind · RWY ${top}</b>
    ${runwayWinds(icao,w)}
    <small>Observed estimates · L/R from each runway heading · Actual runway in use unknown</small></div>`;
}

export function crosswinds(icao) {
  return (runways[icao] || []).map(row=>{
    const bearing=bearingOf(row);
    return {label:row[0]+" / "+row[3],head:cell=>{
      const speed=cell?.[2],dir=cell?.[3];
      if (speed===0) return 0;
      return finite(speed) && finite(dir)?speed*Math.cos(dir*deg-bearing):null;
    },read:cell=>{
      const speed=cell?.[2], dir=cell?.[3];
      if (speed===0) return 0;
      return finite(speed) && finite(dir) ? Math.abs(speed*Math.sin(dir*deg-bearing)) : null;
    }};
  });
}

export function stationComparison(card,frame,label) {
  const w=card.weather, row=frame?.cells?.[12];
  if (!w || !row || !finite(Date.parse(w.observed))) return "";
  const [mm,,speed,dir,d={}]=row;
  const observed=Date.parse(w.observed);
  const stale=Math.abs(Date.now()-observed)>5400000;
  const differences=[];
  const rain=w.phenomena?.includes("rain") || w.weather_codes?.some(code=>code.includes("RA"));
  if (rain && mm===0) differences.push("Rain reported locally despite a dry model hour");
  if (finite(speed) && finite(w.speed_kt) && Math.abs(w.speed_kt-speed)>=5) differences.push("Wind speeds differ by ≥5 kt");
  if (direction(w) && speed>=3 && w.speed_kt>=3 && finite(dir) && Math.abs((w.wind-dir+540)%360-180)>=60)
    differences.push("Wind directions differ by ≥60°");
  if (finite(w.temperature_c) && finite(d.temp) && Math.abs(w.temperature_c-d.temp)>=3)
    differences.push("Temperatures differ by ≥3°C");
  const delta=(a,b,unit)=>{
    if (!finite(a) || !finite(b)) return "";
    const difference=(Math.round(a*10)-Math.round(b*10))/10;
    return (difference>0?"+":"")+difference+unit;
  };
  const offsets=[delta(w.speed_kt,speed," kt"),delta(w.temperature_c,d.temp,"°C")].filter(Boolean);
  if (direction(w) && finite(dir) && speed>0) offsets.push(Math.round(Math.abs((w.wind-dir+540)%360-180))+"° apart");
  const decimal=(v,u)=>finite(v)?Number(v.toFixed(1))+u:"—";
  const comparable=Math.abs(frame.time*1000-observed)<=3600000 && !stale;
  const agreement=!comparable?"Samples too far apart":offsets.length<2?"Limited data":differences.length?"Mixed":"Close";
  const station=[warnings(w)||cloudText(w),decimal(w.temperature_c,"°C")].join(" · ");
  const model=label+" · "+decimal(d.temp,"°C");
  return `<div class="wx-compare">
    <div><b>Observed · ${clock(w.observed)}</b><span>${esc(station)}</span>
    <span>${esc(from(w))} · ${decimal(w.speed_kt," kt")}</span></div>
    <div><b>Model · ${clock(frame.time*1000)}</b><span>${esc(model)}</span>
    <span>${finite(dir)&&speed>0?Math.round(dir)+"° ":""}${decimal(speed," kt")}</span><span>${finite(mm)?mm+" mm · 1 h":"Rain estimate unavailable"}</span></div>
    <small>Current model agreement · ${agreement} · Local check only, not a forecast probability</small>
    ${comparable && offsets.length?`<small>Observed minus model · ${offsets.join(" · ")}</small>`:""}
    ${stale?'<small class="amber">Older observation · comparison paused</small>':differences.length?`<small class="amber">${differences.join(" · ")}. Station and hourly grid samples can differ.</small>`:""}
    </div>${windAlignment(card.icao,w)}`;
}

function runwayRows(icao,w) {
  if (!direction(w)) return "<small>Runway components need a steady reported direction.</small>";
  // METAR uses true north. Runway numbers are rounded magnetic headings.
  return (runways[icao] || []).map(row => {
    const [a,,,b]=row;
    const bearing = bearingOf(row);
    return [a,b].map((id,i) => {
      const [along,across]=components(w,bearing+i*Math.PI);
      const cross=Math.abs(w.speed_kt*Math.sin(w.wind*deg-bearing));
      const relative=w.wind-bearing/deg-i*180;
      return `<div class="wind-row"><b>RWY ${esc(id)}</b>
        <svg viewBox="-20 -20 40 40" aria-label="Wind relative to runway heading up" role="img">
          <rect x="-5" y="-18" width="10" height="36" rx="1" fill="#455e72"/>
          <path d="M0 -16V16" stroke="white" stroke-dasharray="3 3"/>
          <path d="M0 -17V15M-5 9L0 15L5 9" transform="rotate(${relative})" fill="none" stroke="currentColor" stroke-width="2.6"/>
        </svg>
        <span class="${along.startsWith("Head")?"mint":"amber"}">${along}</span>
        <span class="${cross>=15?"amber":""}">${across}</span></div>`;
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
    <small>${esc(icao)} · Airport weather · ${clock(w.observed)} SAST · ${age(w)}${Date.now()-Date.parse(w.observed)>5400000 ? " · Older than 90 min" : ""}</small>
    ${hazards(icao,w) || codes ? `<b class="wx-alert ${severity(w)}">${esc([hazards(icao,w),codes].filter(Boolean).join(" · "))}</b>` : ""}
    <div class="wx-values">${cells.map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    ${direction(w) && w.wind_sector?.length===2 ? `<small>Direction varies · ${esc(w.wind_sector.join("° – "))}° from true north</small>`:""}
    <small>Clouds · heights above airport</small>${esc(cloudText(w))}
    <h4>Runway wind · estimated</h4>
    ${windAlignment(icao,w)}${runwayRows(icao,w)}
    <small>Arrows show airflow with each runway heading up. L / R indicates the side the wind comes from. Surface observations only. For display, never for flight planning.</small>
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

function sector(w,compassOn) {
  const point=(d,r)=>[Math.sin(d*deg)*r,-Math.cos(d*deg)*r].join(" ");
  const [a,b]=w.wind_sector || [];
  const arc=direction(w) && finite(a) && finite(b) ? `<path class="wind-sector" d="M0 0 L${point(a,25)} A25 25 0 0 1 ${point(b,25)}Z" fill="#6fe9ff" fill-opacity=".19" stroke="#8fe5ff" stroke-width="1.2"/>` : "";
  return arc+(compassOn?`<circle r="25" fill="none" stroke="#99bfda" stroke-dasharray="1 3"/>
    <path d="M0 -26V-21 M0 26V21 M26 0H21 M-26 0H-21" stroke="#b9edff" stroke-width="2"/>
    <path d="M-3 -26L0 -31L3 -26Z" fill="#61f2d2"/>`:"");
}

// Move the annotation, never the reported aircraft position.
export function sockLocation(card,planes,scale) {
  if (!card.weather || !card.options.weather || !card.options.windsock || card.replay || card.browsingWeather) return null;
  const [x,y]=card.base.airport;
  const coords=planes.map(p=>[300+(p.east_km-card.view[0])*scale,250-(p.north_km-card.view[1])*scale]);
  const candidates=[[34,-33],[-34,-33],[48,0],[-48,0],[35,42],[-35,42],[0,-60]];
  const ranked=candidates.map(([dx,dy])=>{
    const u=x+dx,v=y+dy;
    const count=coords.filter(([a,b])=>Math.abs(a-u)<62 && b>v-57 && b<v+44).length;
    const clipped=u<52 || u>548 || v<48 || v>470;
    return {u,v,score:count+(clipped?10:0)};
  });
  const {u,v}=ranked.sort((a,b)=>a.score-b.score)[0];
  return [u,v];
}

export function station(card) {
  const {weather:w,options:o} = card;
  if (!card.sock || !w || !o.weather || !o.windsock || card.replay || !finite(w.speed_kt) || w.speed_kt<0) return "";
  const [x,y] = card.base.airport;
  const [u,v]=card.sock;
  const angle = direction(w) ? w.wind+90 : 90;
  const speed = w.speed_kt;
  const gust = Math.max(speed,w.gust_kt || 0);
  const stretch = n => .55+.45*Math.min(n/15,1);
  const wind = speed===0 ? "Calm" : (direction(w) ? w.wind+"°" : w.wind==="VRB" ? "VRB" : "—")+" "+speed+(gust>speed?"G"+gust:"")+" kt";
  const animated = direction(w) ? "flutter" : speed===0 ? "droop" : "";
  return `<g class="windsock" transform="translate(${u},${v})" role="button" tabindex="0"
      data-action="weather-info" aria-label="Airport wind · ${esc(wind)} · Open weather">
    <title>Wind from ${esc(from(w))} · ${esc(wind)} · ${clock(w.observed)} SAST</title>
    <path d="M${x-u} ${y-v}L0 0" stroke="#c8dedb" stroke-width="1.6"/>
    ${sector(w,o.windCompass)}
    <circle r="6" fill="#122737" stroke="#dcebf8"/>
    ${!direction(w) && speed>0 ? '<circle r="9" fill="#0e2435" stroke="#ffce84" stroke-width="2" stroke-dasharray="3 2"/>' :
    `<g transform="rotate(${angle})"><g class="${animated}" style="--duration:${Math.max(.32,1.65-gust*.045)}s;--len:${stretch(speed)};--gust:${stretch(gust)+(gust>speed ? .1 : 0)}" transform="scale(${stretch(speed)} 1)">
      <path d="M0-5L25-2V2L0 5Z" fill="#ff624e" stroke="#072135" stroke-width="1"/>
      <path d="M5-4L10-3.6V3.6L5 4Z M15-3L20-2.4V2.4L15 3Z" fill="white"/>
    </g></g>`}
    <circle r="1.8" fill="#fff"/>
    <text x="0" y="-${o.windCompass || w.wind_sector?.length ? 34 : direction(w)&&Math.sin(angle*deg)<-.45 ? 28 : 10}" text-anchor="middle" fill="#fff" stroke="#071622" stroke-width="3" paint-order="stroke" font-size="10" font-weight="700">${esc(wind)}</text>
  </g>`;
}

export function stationBadge(card) {
  const {weather:w,options:o} = card;
  if (!o.weather || !w || card.browsingWeather || card.replay || (!o.sky && !o.hazards)) return "";
  const report = [o.hazards && (hazards(card.icao,w,card.limits) || w.weather_codes?.join(" ")),
    o.sky && cloudText(w),o.sky && finite(w.visibility_km) && "Vis "+visibility(w)].filter(Boolean);
  if (!report.length) return "";
  return `<button class="wx-station ${o.hazards && hazards(card.icao,w,card.limits) ? "wx-alert "+severity(w) : ""}" data-action="weather-info">
    ${esc(card.icao)} · ${clock(w.observed)} · ${esc(report.join(" · "))} · ${age(w)}</button>`;
}

export function weatherLayers(card) {
  const o = card.options;
  if (!o.weather) return "";
  return `<b class="wx-title">${icon("weather",16)} Weather</b>
    <div class="wx-presets">${Object.entries({aircraft:"Aircraft only",airport:"Airport weather",regional:"Regional weather"})
      .map(([k,v])=>`<button data-action="weather-preset" data-preset="${k}">${v}</button>`).join("")}</div>
    ${Object.entries({windsock:"Windsock",sky:"Clouds & visibility",hazards:"Airport hazards",rain:"Rain radar",windCompass:"Wind compass"})
      .map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" ${o[k]?"checked":""}>${v}</label>`).join("")}
    ${o.hazards?`<b class="wx-title">Dashboard warnings</b>
      <label>Wind ≥<select data-limit="wind" aria-label="Wind warning threshold">${[10,15,20,25,30,40].map(n=>`<option value="${n}" ${n===card.limits.wind?"selected":""}>${n} kt</option>`).join("")}</select></label>
      <label>Visibility below<select data-limit="vis" aria-label="Visibility warning threshold">${[1,3,5,8,10].map(n=>`<option value="${n}" ${n===card.limits.vis?"selected":""}>${n} km</option>`).join("")}</select></label>
      <label>Runway crosswind ≥<select data-limit="cross" aria-label="Crosswind warning threshold">${[0,5,10,15,20,25,30].map(n=>`<option value="${n}" ${n===card.limits.cross?"selected":""}>${n?n+" kt":"Off"}</option>`).join("")}</select></label>
      <label><input type="checkbox" data-limit="storm" ${card.limits.storm?"checked":""}>Storm warning</label>
      <small>Station banner and hourly watch list only. METAR details and Home Assistant automations keep their existing thresholds.</small>`:""}
    <label><input type="checkbox" data-remember ${card.rememberWeather?"checked":""}>Remember at ${esc(card.icao)}</label>
    ${card.storageError?"<small>Browser storage unavailable</small>":""}
    <small>${card.replay ? "Current station reports hidden in replay." : card.weather ?
        "Wind, clouds and hazards at "+esc(card.icao)+" · "+clock(card.weather.observed)+" SAST" : "Airport METAR unavailable"}</small>
    <small>External RainViewer tiles · Hatching marks missing coverage. Try model rain if unavailable.</small>
    ${o.rain ? `<label class="wx-opacity">Radar opacity <input aria-label="Rain opacity" type="range" min="10" max="100" step="5" data-opacity value="${card.opacity}"><output>${card.opacity}%</output></label>
      <small>${card.replay ? "Rain follows recorded time." : "Past 2 hours · 10-minute frames"} · Coverage can vary.</small>` : ""}
    <b class="wx-title">Hourly model · Open-Meteo</b>
    ${Object.entries({modelRain:"Model rain",modelCloud:"Model clouds",modelWind:"Model wind",particles:"Wind particles",streamlines:"Wind streamlines",blend:"Blend shading",modelRisk:"Model risks"})
      .map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" ${o[k]?"checked":""}>${v}</label>`).join("")}
    <label class="wx-opacity">Wind altitude <select data-wind-level>
      ${[["surface","Surface · 10 m"],["850","850 hPa · ~5,000 ft"],["700","700 hPa · ~10,000 ft"],["auto","Auto · Follow / replay"]].map(([v,label])=>
        `<option value="${v}" ${v===card.windLevel?"selected":""}>${label}</option>`).join("")}
    </select></label>
    <small>Choosing a level enables model wind. Auto uses the nearest suitable level or surface wind. Gaps indicate unavailable winds.</small>
    ${o.particles && o.modelWind?`<label class="wx-opacity">Particle density <select data-density>${[180,450,900].map((v,i)=>`<option value="${v}" ${v===card.density?"selected":""}>${["Light","Normal","Dense"][i]}</option>`).join("")}</select></label>
      <small>${card.motion.matches?"Reduced motion · Static arrows":"Wind · Blue under 10 kt, mint 10+, amber 20+, coral 30+"}</small>`:""}
    ${o.modelRisk?"<small>Forecast and model indicators only. Check the station report for observed weather.</small>":""}
    <small>Tap map for 24 km grid details. Total cloud includes high cloud even under CAVOK. Precipitation in the preceding hour (mm), wind in kt. Estimates only.</small>
    ${o.modelRain || o.modelCloud ? `<label class="wx-opacity">Rain & cloud opacity <input aria-label="Rain and cloud opacity" type="range" min="10" max="100" step="5" data-opacity="shade" value="${card.shadeOpacity}"><output>${card.shadeOpacity}%</output></label>` : ""}
    ${o.modelRain || o.modelCloud || o.modelWind ? `<label class="wx-opacity">Model opacity <input aria-label="Model opacity" type="range" min="10" max="100" step="5" data-opacity="model" value="${card.modelOpacity}"><output>${card.modelOpacity}%</output></label>` : ""}
    ${card.weather ? '<button class="mint" data-action="weather-info">Airport weather ↗</button>' : ""}`;
}

// North-up geometry uses the same threshold coordinates as the radar.
// Counts are for the selected day. Weather is explicitly current and only shown today.
function variableCrosswind(w,bearing) {
  let [lo,hi]=w.wind_sector;
  if (hi<lo) hi+=360;
  const angle=bearing/deg;
  const values=[lo,hi];
  for (let n=Math.ceil((lo-angle)/90);angle+90*n<=hi;n++) values.push(angle+90*n);
  const speeds=values.map(d=>Math.abs(Math.sin(d*deg-bearing))*w.speed_kt);
  return [Math.min(...speeds),Math.max(...speeds)];
}

function movementGraph(pairs) {
  if (!pairs?.length) return "";
  const peak=Math.max(1,...pairs.flat());
  return `<div class="ops-hours"><b>Recorded movements · SAST</b>
    <small><span class="mint">Arrivals</span> / <span class="amber">departures</span> · Select an hour for replay</small>
    <div>${pairs.map(([a,d],i)=>`<button data-hour-index="${i}" title="${i}:00 · ${a} arrivals · ${d} departures" aria-label="${i}:00 · ${a} arrivals · ${d} departures">
      <span><i style="height:${32*a/peak}px"></i><i style="height:${32*d/peak}px"></i></span>${String(i).padStart(2,"0")}</button>`).join("")}</div></div>`;
}

export function operationsBoard(card,a,today) {
  const strips=runways[card.icao] || [], rows=a.runways||{};
  const w=today && card.options.weather && card.weather;
  const wind=w && direction(w) && !w.wind_sector?.length && Math.abs(Date.now()-Date.parse(w.observed))<=5400000;
  const sector=w && direction(w) && w.wind_sector?.length===2 && w.wind_sector.every(finite) &&
    w.wind_sector.every(d=>d>=0 && d<=360) && Math.abs(Date.now()-Date.parse(w.observed))<=5400000;
  const recent=a.operations||[];
  const total=Object.values(rows).reduce((sum,r)=>sum+(r.approach||0)+(r.departure||0),0);
  const now=Date.now();
  const live=today && card.online && now-Date.parse(card.data?.updated)<600000;
  const inbound=(card.planes||[]).filter(p=>p.approach && !p.uncertain && !p.ground && p.runway_hint && now-Date.parse(p.observed)<360000);
  const outbound=(card.movements?.departures||[]).filter(p=>p.runway_hint && p.time_source==="observed" && now-Date.parse(p.time)>=0 && now-Date.parse(p.time)<1200000);
  const movement=(label,list)=>`<div><b>${label}</b><small>${list.map(p=>esc(p.callsign||p.flight||p.registration||p.id)+" · "+esc(p.runway_hint)).join(" / ")||"No matches"}</small></div>`;
  const totals=`<div class="ops-totals">${[["Arrivals",a.arrivals],["Probable landing",a.estimates?.["Probable landing"]],["Possible landings",a.possible]].map(([key,n],i)=>
    `<button data-group="totals" data-label="${key}" ${n?"":"disabled"}><strong>${n||0}</strong>${["Confirmed","Probable","Possible"][i]}</button>`).join("")}</div>`;
  if (!strips.length) return totals+"<small>No runway geometry for this airport</small>";
  const cos=Math.cos(strips[0][2]*deg);
  const ends=strips.flatMap(([a,x,y,b,u,v])=>[[a,x*cos,-y],[b,u*cos,-v]]);
  const xs=ends.map(e=>e[1]),ys=ends.map(e=>e[2]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  const k=136/Math.max(.00001,Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  const diagram=ends.map(([id,x,y],i)=>{
    const [,u,v]=ends[i^1],r=rows[id]||{};
    const angle=Math.atan2(v-y,u-x)*180/Math.PI;
    const length=k*Math.hypot(v-y,u-x);
    const X=160+k*(x-cx),Y=113+k*(y-cy);
    const arr=r.approach||r.arrival,dep=r.departure;
    const track=(inbound,amount)=>{
      if (!amount) return "";
      const start=inbound?-46:length-20,finish=inbound?20:length+46;
      const animate=matchMedia("(prefers-reduced-motion: reduce)").matches?"":`<animateTransform attributeName="transform" type="translate" values="${start} ${inbound?8:14};${finish} ${inbound?8:14}" dur="4s" repeatCount="indefinite"/>`;
      return `<g transform="translate(${inbound?-26:length+28} ${inbound?8:14})">${animate}<path d="M10 0L-7 -3L-12 -8L-9 0L-12 8L-7 3Z M2 0L-5 -12L-1 0L-5 12Z" fill="${inbound?"var(--mint)":"var(--amber)"}" stroke="var(--surface)" stroke-width=".7"/></g>`;
    };
    return `<g transform="translate(${X} ${Y}) rotate(${angle})">
      ${i%2?"":`<path d="M0 0H${length}" stroke="currentColor" opacity=".55" stroke-width="9"/>
      <path d="M0 0H${length}" stroke="var(--surface)" stroke-dasharray="4 4"/>`}
      ${arr?'<path stroke="var(--mint)" stroke-width="2.8" fill="none" d="M-34 8H-4l-6 -5m6 5l-6 5"/>':""}
      ${dep?`<path transform="translate(${length} 0)" stroke="var(--amber)" stroke-width="2.8" fill="none" d="M4 14H34l-6 -5m6 5l-6 5"/>`:""}
      ${track(true,arr)}${track(false,dep)}
      <g transform="translate(-16 -7) rotate(${-angle})"><text text-anchor="middle" y="4" stroke="var(--surface)" stroke-width="3" paint-order="stroke" fill="currentColor">${esc(id)}</text></g>
    </g>`;
  }).join("");
  return `<section class="ops">${live?`<div class="ops-live">${movement("On approach · RWY",inbound)}${movement("Departures · Last 20 min",outbound)}</div>`:""}${totals}<small>All arrivals · Estimates stay separate from ground confirmations. Runway assignments use track alignment.</small>
    <div class="ops-visual"><svg viewBox="48 -21 224 268" role="img" aria-label="North-up runway activity for the selected day">${diagram}<text x="224" y="26" fill="currentColor">N ↑</text></svg>
    <div class="ops-dist"><b>Share of matched approaches + departures</b>
    ${ends.map(([id])=>{
      const r=rows[id]||{},n=(r.approach||0)+(r.departure||0);
      return `<button data-group="totals" data-label="RWY ${esc(id)}" ${n?"":"disabled"}>${esc(id)} <meter min="0" max="${total||1}" value="${n}"></meter> ${total?Math.round(n*100/total)+"%":"—"}</button>`;
    }).join("")}<small>Illustrated directions · Select a runway for recorded flights</small></div></div>
    ${movementGraph(a.movements)}
    <div class="ops-key"><b class="mint">→ Inbound</b><b class="amber">→ Outbound</b> Selected day</div>
    <small>${wind?`Current METAR · ${clock(w.observed)} SAST · ${w.wind}° ${w.speed_kt} kt · Wind alone cannot establish runway use`:sector?`METAR · ${clock(w.observed)} SAST · ${w.wind}° ${w.speed_kt} kt · Direction varies ${w.wind_sector.join("°–")}° · Crosswind range at reported speed`:today?"No recent steady wind available":"Past date · Current wind hidden"}</small>
    ${ends.map(([id],i)=>{
      const r=rows[id]||{},bearing=bearingOf(strips[i>>1])+(i%2)*Math.PI;
      const cross=wind && Math.abs(w.speed_kt*Math.sin(w.wind*deg-bearing));
      const range=sector && variableCrosswind(w,bearing);
      const high=card.options.hazards && card.limits.cross && (range?range[1]:cross)>=card.limits.cross;
      return `<button class="ops-end" data-group="totals" data-label="RWY ${esc(id)}" ${rows[id]?"":"disabled"}>
        <b>RWY ${esc(id)} · ${r.approach||0} ${r.approach===1?"approach":"approaches"} · ${r.departure||0} ${r.departure===1?"departure":"departures"}</b>
        <small>${r.arrival||0} confirmed · ${r.probable||0} probable · ${r.possible||0} possible</small>
        ${range?`<small class="${high?"amber":""}">Variable crosswind ${range.map(n=>n.toFixed(1)).join("–")} kt${high?" · Possible crosswind warning":""}</small>`:""}
        ${wind?`<small class="${high?"amber":""}">${components(w,bearing).join(" · ")}${high?" · Crosswind warning":""}</small>`:""}</button>`;
    }).join("")}
    ${a.directions?.length?`<small>Repeated alignment · ${a.directions.map(d=>clock(d.time)+" RWY "+esc(d.end)).join(" → ")}</small>`:""}
    <b>Latest matched tracks · SAST</b>
    ${recent.map(r=>`<button class="rank" data-group="totals" data-label="RWY ${esc(r.end)}" data-key="${esc(r.key)}">${clock(r.time)} · ${esc(r.name)}<b>${esc(r.event)} · ${esc(r.end)} ›</b></button>`).join("")||"<small>No aligned reports for this day. Coverage may be incomplete.</small>"}
    </section>`;
}

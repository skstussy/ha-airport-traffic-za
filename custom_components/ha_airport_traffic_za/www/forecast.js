// Forecasts are hourly model samples. Keep them separate from airport observations.
import {clock,esc,icon} from "./ui.js";
import {compass} from "./aircraft.js";
export function modelEnabled(card) {
  const o=card.options;
  return o.weather && (o.modelWind || o.modelRain || o.modelCloud || o.modelRisk);
}

export const HOUR=3600000;
export const hours=Array.from({length:10},(_,i)=>i-3);
export const offsetLabel=n=>n===0?"Now":(n>0?"+":"")+n+"h";

export function current(card, offset=card.modelHour) {
  const time=card.replay?.points[card.replay.index].time ?? (Date.now()+offset*HOUR);
  return card.model?.frames?.findLast(f=>time>=f.time*1000 && time-f.time*1000<HOUR);
}

export const wantsModel=card=>modelEnabled(card) || (card.options.weather && card.forecastOpen && !card.replay);

const finite=Number.isFinite;
const fmt=(n,unit="",precision=0)=>finite(n)?Number(n.toFixed(precision))+unit:"—";
const feet=m=>finite(m)?Math.round(m*3.28084):null;
const vis=m=>finite(m)?fmt(m/1000," km",1):"—";
const wind=(speed,dir)=>finite(speed)?(speed>0 && finite(dir)?compass(dir)+" ":"")+fmt(speed," kt",1):"—";
const storm=code=>[95,96,99].includes(code);

function condition(code) {
  if (!finite(code)) return "—";
  if (storm(code)) return "Storm risk";
  if ([45,48].includes(code)) return "Fog";
  if ([56,57,66,67].includes(code)) return "Freezing precip.";
  if (code>=51 && code<=55) return "Drizzle";
  if (code>=61 && code<=65) return "Rain";
  if (code>=80 && code<=82) return "Showers";
  if ((code>=71 && code<=77) || code===85 || code===86) return "Snow";
  return ["Clear","Mostly clear","Partly cloudy","Overcast"][code] || "—";
}

// Use neutral cloud symbols when daylight information is unavailable.
function glyph(code,day) {
  if (!finite(code)) return "";
  const sun='<circle cx="10" cy="10" r="4" stroke="#ffd186"/><path stroke="#ffd186" d="M10 2v1m0 14v1M2 10h1m14 0h1M4 4l1 1m10 10 1 1M4 16l1-1M15 5l1-1"/>';
  const sky=day===0?'<path stroke="#c7ccff" d="M13 3a7 7 0 1 0 4 11A9 9 0 0 1 13 3Z"/>':sun;
  const cloud='<path fill="#142e43" stroke="#abd8ff" d="M8 18a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 20 18Z"/>';
  const detail=storm(code)?'<path d="M14 14l-3 6h5l-3 5" stroke="#ffc67d"/>':
    code>=51?'<path d="M10 21l-1 2m6-2-1 2m6-2-1 2" stroke="#7ebfff"/>':
    code>=45?'<path d="M5 21h14m-11 3h14" stroke="#acc3d3"/>':"";
  return `<svg class="condition-mark" viewBox="0 0 28 27" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${code<3?sky:""}${code>0?cloud:""}${detail}</svg>`;
}

// These are visual thresholds, independent of configurable device triggers.
export function risks(row) {
  const [mm,,speed,,d={}]=row||[];
  const flags=[];
  if (storm(d.code)) flags.push("Storm risk");
  if (mm>=4) flags.push("Heavy precip.");
  if (d.gust>=30) flags.push("Gusts");
  if (speed>=20) flags.push("Strong wind");
  if (finite(d.vis) && d.vis<5000) flags.push("Low visibility");
  if (d.low>=75) flags.push("Low cloud");
  return flags;
}

export function forecastPanel(card) {
  if (!card.options.weather || card.replay || !card.data) return "";
  const open=card.forecastOpen;
  const head=`<button class="outlook-button" data-action="forecast-panel" aria-expanded="${!!open}">
    ${icon("weather",18)} Airport forecast <small>${open?"Next 6 h":"Next 6 h · Open-Meteo"}</small>${icon("chevron",15)}</button>`;
  if (!open) return `<section class="outlook">${head}</section>`;
  const frames=Array.from({length:7},(_,i)=>current(card,i));
  const cells=frames.map(f=>f?.cells[12]);
  const ready=cells.some(Boolean);
  const content=ready?frames.map((frame,i)=>{
    const row=cells[i];
    const [mm,,speed,dir,d={}]=row||[];
    const flags=risks(row);
    const time=frame?clock(frame.time*1000):"—";
    const nextDay=frame && new Date(frame.time*1000+7200000).getUTCDate()!==new Date(Date.now()+7200000).getUTCDate();
    return `<div class="outlook-hour ${i===0?"present":""}">
      ${glyph(d.code,d.day)}<b>${time} <small>${i===0?"Now":nextDay?"Tomorrow":"+"+i+"h"}</small></b>
      <strong>${fmt(d.temp,"°C",1)}</strong><span>${condition(d.code)}</span>
      <span>${wind(speed,dir)}</span><span>Gust ${fmt(d.gust," kt")}</span>
      <span class="chance">Precip. ${fmt(d.prob,"%")}</span>
      ${finite(d.prob)?`<i class="chance-bar" style="--chance:${d.prob}%"></i>`:""}
      <span>${fmt(mm," mm",2)} · 1 h</span><span>RH ${fmt(d.humidity,"%")}</span>
      <span>Vis ${vis(d.vis)}</span>
      ${flags.length?`<em>${flags.join(" · ")}</em>`:""}
    </div>`;
  }).join(""):"";
  return `<section class="outlook">${head}
    <div class="outlook-body">
      <small>${esc(card.icao)} · Hourly estimates · SAST · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></small>
      ${ready?`<div class="outlook-strip" role="region" aria-label="Hourly airport forecast" tabindex="0">${content}</div>
      <small>Precipitation covers the preceding hour. RH = relative humidity. Dashes indicate missing data.</small>`:
      `<small role="status">${card.model?.frames?"Forecast unavailable · retries automatically":"Loading forecast…"}</small>`}
    </div></section>`;
}

export function modelDetails(row) {
  const d=row?.[4];
  if (!d) return "";
  const flags=risks(row);
  return `<span>Gust ${fmt(d.gust," kt")} · Visibility ${vis(d.vis)} · Low cloud ${fmt(d.low,"%")}</span>
    <span>Freezing level ${fmt(feet(d.freeze)," ft")} MSL</span>
    ${flags.length?`<b class="amber">Model · ${flags.join(" · ")}</b>`:""}`;
}

export function followModel(card,fix) {
  if (!modelEnabled(card) || card.browsingWeather || (card.lost && !card.replay)) return "";
  const frame=current(card);
  if (!frame || ![fix.x,fix.y].every(finite)) return "";
  // Use the radar projection, including a user-centred radar. Never send a fix to a provider.
  const [ax,ay]=card.base.airport;
  const scale=224*card.zoom/card.data.radius_km, step=card.model.spacing;
  const x=Math.round((fix.x-card.view[0]+(300-ax)/scale)/step);
  const y=Math.round((fix.y-card.view[1]+(ay-250)/scale)/step);
  if (Math.abs(x)>2 || Math.abs(y)>2) return '<small>Position outside weather grid</small>';
  const row=frame.cells[12+x+5*y];
  if (!row) return '<small>Model unavailable at this position</small>';
  const [mm,cloud,speed,dir,d={}]=row;
  const levels=[850,700].map(p=>({p,z:d["z"+p],speed:d["speed"+p],dir:d["dir"+p]}))
    .filter(l=>[l.z,l.speed,l.dir,d.elevation,fix.alt].every(finite) && l.z>d.elevation &&
      Math.abs(feet(l.z)-fix.alt)<=2000)
    .sort((a,b)=>Math.abs(feet(a.z)-fix.alt)-Math.abs(feet(b.z)-fix.alt));
  const level=!fix.ground && !fix.uncertain && levels[0];
  return `<div class="follow-weather model-follow">
    <b>${card.replay?"Replay":"Track"} grid · ${clock(frame.time*1000)} SAST · Model</b>
    <small>Surface ${wind(speed,dir)} · Cloud ${fmt(cloud,"%")} · ${fmt(mm," mm",2)} (1 h)</small>
    ${level?`<small>${level.p} hPa · ~${feet(level.z)} ft MSL · ${wind(level.speed,level.dir)}</small>`:""}
    ${risks(row).length?`<small class="amber">${risks(row).join(" · ")}</small>`:""}
  </div>`;
}

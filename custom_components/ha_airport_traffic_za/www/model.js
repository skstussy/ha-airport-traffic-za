// Regional estimates are distinct from station observations and measured radar.
import {compass} from "./aircraft.js";
import {clock,esc} from "./ui.js";

export function modelEnabled(card) {
  const o=card.options;
  return o.weather && (o.modelWind || o.modelRain || o.modelCloud);
}

export async function refreshModel(card) {
  if (!card.data || !modelEnabled(card) || !card.isConnected || card.offscreen || document.hidden ||
      Date.now() < card.model?.next) return;
  const model=card.model={next:Infinity};
  try {
    const r=await card._hass.callWS({type:"ha_airport_traffic_za/weather_grid",
      source:card.preview?.source || card.icao, icao:card.icao});
    if (card.model!==model) return;
    model.frames=r.frames || [];
    model.spacing=r.spacing;
    model.next=Date.now()+1000*Math.max(r.retry||600,5);
  } catch {
    model.frames=[];
    model.next=Date.now()+600000;
  }
  if (card.model===model && card.isConnected && modelEnabled(card)) card.render();
}

const HOUR=3600000;
const hours=Array.from({length:10},(_,i)=>i-3);
const offsetLabel=n=>n===0?"Now":(n>0?"+":"")+n+"h";

function current(card, offset=card.modelHour) {
  const time=card.replay?.points[card.replay.index].time ?? (Date.now()+offset*HOUR);
  return card.model?.frames?.findLast(f=>time>=f.time*1000 && time-f.time*1000<HOUR);
}

// Aircraft stay live during model animation. A flight replay always owns the clock.
export function syncModel(card) {
  if (card.replay || !modelEnabled(card) || !card.online || card.model?.frames?.length===0) {
    card.modelHour=0;
    card.modelPlaying=false;
    card.modelOpen=card.modelPaused=false;
  }
  if (!modelEnabled(card)) card.modelCell=null;
  card.browsingWeather=!!(card.modelHour || card.modelPlaying);
  if (card.browsingWeather) card.rainLoop=false;
}

export function modelAction(card, action, el) {
  if (action==="model-toggle") {
    card.modelOpen=!card.modelOpen;
    card.modelHour=0;
    card.modelPlaying=card.modelPaused=false;
  } else if (action==="model-play") {
    card.modelPlaying=!card.modelPlaying;
    card.modelNext=Date.now()+1500;
    if (card.modelPlaying && !card.modelPaused) card.modelHour=hours.find(n=>current(card,n)) ?? 0;
    card.modelPaused=!card.modelPlaying;
  } else if (action==="model-hour") {
    card.modelPlaying=card.modelPaused=false;
    card.modelHour=Number(el.dataset.hour);
  } else if (action==="model-cell") {
    card.modelCell=card.modelCell==null ? 12 : null;
  }
}

export function tickModel(card) {
  if (!card.modelPlaying || card.offscreen || document.hidden || card.drag || card.scrubbing ||
      card.layers || card.shadowRoot.querySelector("dialog[open]") || Date.now()<card.modelNext) return;
  const next=hours.find(n=>n>card.modelHour && current(card,n));
  card.modelNext=Date.now()+1500;
  if (next==null) card.modelPlaying=false;
  else card.modelHour=next;
  card.render();
}

export function inspectCell(card, point) {
  if (!modelEnabled(card) || !current(card) || card.layers) return;
  const [cx,cy]=card.base.airport;
  const step=card.model.spacing*224*card.zoom/card.data.radius_km;
  const x=Math.round((point.x-cx)/step), y=Math.round((cy-point.y)/step);
  const i=Math.abs(x)<=2 && Math.abs(y)<=2 ? 12+x+5*y : null;
  card.modelCell=card.modelCell===i ? null : i;
  card.render();
}

function cellDetails(card,frame) {
  const i=card.modelCell;
  if (i==null) return "";
  const x=i%5-2, y=Math.floor(i/5)-2;
  const distance=Math.round(Math.hypot(x,y)*card.model.spacing);
  const label=(distance?distance+" km "+compass(Math.atan2(x,y)*180/Math.PI)+" of ":"At ")+esc(card.icao);
  const [mm,cloud,speed,bearing]=frame?.cells[i] || [];
  const value=(n,unit)=>Number.isFinite(n)?n+unit:"—";
  const from=speed>0 && Number.isFinite(bearing)?"from "+bearing+"° ":"";
  return `<div class="model-detail"><b>${label} · Model estimate</b>
    <span>Surface wind ${from}${value(speed," kt")}</span>
    <span>Total cloud ${value(cloud,"%")} · Precip. ${value(mm," mm")} (1 h)</span></div>`;
}

export function modelLegend(card) {
  if (!modelEnabled(card)) return "";
  const frame=current(card);
  const offset=card.modelHour;
  const kind=card.replay?"Replay model":offset>0?"Forecast":offset<0?"Past model":"Model";
  const text=frame ? clock(frame.time*1000)+" SAST" : !card.model?.frames ? "Loading…" : "Unavailable";
  const available=!!card.model?.frames?.length;
  const control=!card.replay && available;
  const days=ms=>Math.floor((ms+2*HOUR)/(24*HOUR));
  const day=frame && days(frame.time*1000)-days(Date.now());
  return `<div class="rain-bar model-legend">
    <strong>${kind} · ${text}${day>0?" tomorrow":day<0?" yesterday":""}</strong>
    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
    ${control ? `<button data-action="model-toggle" aria-expanded="${!!card.modelOpen}">${card.modelOpen?"Close timeline":"Timeline"}</button>` : ""}
    ${frame || card.modelCell!=null ? `<button data-action="model-cell">${card.modelCell==null?"Inspect grid":"Close details"}</button>` : ""}
    ${control && card.modelOpen ? `<div class="model-hours" role="group" aria-label="Weather timeline">
      ${hours.map(n=>`<button data-action="model-hour" data-hour="${n}" aria-pressed="${offset===n}" ${current(card,n)?"":"disabled"}>${offsetLabel(n)}</button>`).join("")}
    </div><button data-action="model-play">${card.modelPlaying?"Pause weather":card.modelPaused?"▶ Resume":"▶ Play weather"}</button>
    <span>Hourly estimates · Aircraft live</span>` : ""}
    ${cellDetails(card,frame)}
  </div>`;
}

export function modelMap(card,scale) {
  const frame=current(card);
  if (!frame || !modelEnabled(card)) return "";
  const {modelWind,modelRain,modelCloud}=card.options;
  const [cx,cy]=card.base.airport;
  const step=card.model.spacing*scale;
  const cells=frame.cells.map((row,i)=>{
    if (!row) return "";
    const x=cx+(i%5-2)*step, y=cy-(Math.floor(i/5)-2)*step;
    if (x+step/2<0 || x-step/2>600 || y+step/2<0 || y-step/2>500) return "";
    const [mm,cloud,speed,bearing]=row;
    const precip=modelRain && Number.isFinite(mm) && mm>0;
    const clouds=modelCloud && Number.isFinite(cloud);
    const wind=modelWind && [speed,bearing].every(Number.isFinite);
    const colour=mm>=10?"#ff705b":mm>=4?"#ffc15d":mm>=1?"#34d6ad":"#409bff";
    const shade=(fill,opacity)=>`<rect x="${-step/2}" y="${-step/2}" width="${step}" height="${step}" fill="${fill}" opacity="${opacity}"/>`;
    const label=[precip && mm+" mm",clouds && cloud+"%",wind && Math.round(speed)+" kt"].filter(Boolean).join(" · ");
    const compact=precip ? mm+" mm" : clouds ? cloud+"%" : wind ? Math.round(speed)+" kt" : "";
    const text=step>=215 ? label : compact;
    const length=text.length*3+6;
    const show=text && step>=100 && x>length && x<600-length && y>4 && y<429 &&
      !card.planes.some(p=>Math.abs(300+(p.east_km-card.view[0])*scale-x)<length+48 &&
        Math.abs(250-(p.north_km-card.view[1])*scale-y-42)<24);
    return `<g transform="translate(${x},${y})">
      ${card.modelCell===i?`<rect x="${-step/2}" y="${-step/2}" width="${step}" height="${step}" stroke="#70ffe1" stroke-width="3" stroke-dasharray="6 3" fill="#70ffe1" fill-opacity=".12"/>`:""}
      ${clouds?shade("#d1e3f6",cloud*.0028):""}
      ${precip?shade(colour,.54):""}
      ${wind && speed>0 ? `<g transform="rotate(${bearing+180}) translate(-22 0)">
        <path d="M0 12V-14" stroke="#9ee9ff" stroke-width="2" stroke-dasharray="5 4" class="flow" style="--period:${Math.max(.36,1.65-speed*.055)}s"/>
        <path d="M0-19L-4-11H4Z" fill="#a2e7ff" stroke="#0d3842"/></g>` : ""}
      ${show ? `<text x="0" y="42" text-anchor="middle" fill="#d4e9fa" stroke="#081933" stroke-width="3" paint-order="stroke" font-size="10">${text}</text>` : ""}
    </g>`;
  });
  return `<g class="model-grid" pointer-events="none" opacity="${card.modelOpacity/100}">${cells.join("")}</g>`;
}

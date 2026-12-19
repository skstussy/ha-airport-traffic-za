// Regional estimates are distinct from station observations and measured radar.
import {clock} from "./ui.js";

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

function current(card) {
  const time=card.replay?.points[card.replay.index].time || Date.now();
  return card.model?.frames?.findLast(f=>time>=f.time*1000 && time-f.time*1000<3600000);
}

export function modelLegend(card) {
  if (!modelEnabled(card)) return "";
  const frame=current(card);
  const text=frame ? clock(frame.time*1000)+" SAST" : !card.model?.frames ? "Loading…" : "Unavailable";
  return `<div class="rain-bar model-legend">Model · ${text}
    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></div>`;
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

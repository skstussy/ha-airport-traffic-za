// Regional estimates are distinct from station observations and measured radar.
import {compass} from "./aircraft.js";
import {clock,esc} from "./ui.js";

import {HOUR,wantsModel,current,hours,changesAt,offsetLabel,modelEnabled,modelDetails,risks} from "./forecast.js";
import {overlaps} from "./scope.js";
import {rainColour} from "./wind.js";

export async function refreshModel(card) {
  if (!card.data || !wantsModel(card) || !card.isConnected || card.offscreen || document.hidden ||
      Date.now() < card.model?.next) return;
  const model=card.model={next:Infinity};
  try {
    const r=await card._hass.callWS({type:"ha_airport_traffic_za/weather_grid",
      source:card.preview?.source || card.icao, icao:card.icao});
    if (card.model!==model) return;
    model.frames=r.frames || [];
    model.spacing=r.spacing;
    model.verification=r.verification;
    model.next=Date.now()+1000*Math.max(r.retry||600,5);
  } catch {
    model.frames=[];
    model.next=Date.now()+600000;
  }
  if (card.model===model && card.isConnected && wantsModel(card)) card.render();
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

const timelineHours=card=>card.horizon===12?[...hours,7,8,9,10,11,12]:hours;

export function tickModel(card) {
  if (!card.modelPlaying || card.offscreen || document.hidden || card.drag || card.scrubbing ||
      card.layers || card.shadowRoot.querySelector("dialog[open]") || Date.now()<card.modelNext) return;
  const next=timelineHours(card).find(n=>n>card.modelHour && current(card,n));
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
  if (card.modelCell!=null) card.reveal=".model-detail";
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
    ${frame?.cells[i]?.[4]?"":`<span>Surface wind ${from}${value(speed," kt")}</span>`}
    <span>Total cloud ${value(cloud,"%")} · Precip. ${value(mm," mm")} (1 h)</span>
    ${modelDetails(frame?.cells[i],card.options.modelWind && card.activeLevel)}</div>`;
}

export function modelLegend(card,field,scale) {
  if (!modelEnabled(card)) return "";
  const frame=current(card);
  const offset=card.modelHour;
  const kind=card.replay?"Replay model":offset>0?"Forecast":offset<0?"Past model":"Model";
  const text=frame ? clock(frame.time*1000)+" SAST" : !card.model?.frames ? "Loading…" : "Unavailable";
  const available=!!card.model?.frames?.length;
  const control=!card.replay && available;
  const shown=timelineHours(card);
  const altitude=card.activeLevel==="surface"?"Surface wind":card.activeLevel+" hPa wind";
  const [cx,cy]=card.base.airport;
  const step=scale*card.model?.spacing;
  const missing=frame && !field?.cells.some((r,i)=>{
    if (!Number.isFinite(r?.[2]) || (r[2]!==0 && !Number.isFinite(r[3]))) return false;
    const x=cx+(i%5-2)*step,y=cy-(Math.floor(i/5)-2)*step;
    return x+step/2>=0 && x-step/2<=600 && y+step/2>=0 && y-step/2<=500;
  });
  const days=ms=>Math.floor((ms+2*HOUR)/(24*HOUR));
  const day=frame && days(frame.time*1000)-days(Date.now());
  return `<div class="rain-bar model-legend">
    <strong>${kind} · ${text}${day>0?" tomorrow":day<0?" yesterday":""}</strong>
    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
    ${control ? `<button data-action="model-toggle" aria-expanded="${!!card.modelOpen}">${card.modelOpen?"Close timeline":"Timeline"}</button>` : ""}
    ${frame || card.modelCell!=null ? `<button data-action="model-cell">${card.modelCell==null?"Inspect grid":"Close details"}</button>` : ""}
    ${card.modelOpen || card.modelCell!=null ? '<button data-action="show-layers">Layers</button>' : ""}
    ${control && card.modelOpen ? `<div class="model-hours${shown.length===16?" extended":""}" role="group" aria-label="Weather timeline">
      ${shown.map(n=>{
        const change=changesAt(current(card,n-1),current(card,n)).join(" · ");
        return `<button ${change?`class="change-hour" title="${change}" aria-description="${change}"`:""} data-action="model-hour" data-hour="${n}" aria-pressed="${offset===n}" ${current(card,n)?"":"disabled"}>${offsetLabel(n)}</button>`;}).join("")}
    </div><button data-action="model-play">${card.modelPlaying?"Pause weather":card.modelPaused?"▶ Resume":"▶ Play weather"}</button>
    ${shown.some(n=>changesAt(current(card,n-1),current(card,n)).length)?`<span>◆ ${changesAt(current(card,offset-1),frame).join(" · ") || "Marked hours indicate changes"}</span>`:""}
    <span>Hourly estimates · Aircraft live</span>` : ""}
    ${card.options.modelRain?'<span class="rain-scale">Precip. mm / h <i>&lt;1</i><i>1–4</i><i>4–10</i><i>10+</i></span>':""}
    ${cloudTransition(card,frame)?`<span>${transitionLabels(card,frame,current(card,card.modelHour+1)).join(" · ")} · interpolated</span>`:""}
    ${card.options.blend && (card.options.modelCloud || card.options.modelRain)?"<span>Blended · 24 km grid</span>":""}
    ${card.options.modelRisk?"<span>Model risks · Tap cells for details</span>":""}
    ${card.options.modelWind?`<span class="wind-altitude ${missing?"amber":""}">${card.windLevel==="auto"?"Auto · ":""}${altitude}${missing?" unavailable in view":""}${missing && card.activeLevel!=="surface"?` <button data-action="surface-wind">Use surface</button>`:""}</span>`:""}
    ${cellDetails(card,frame)}
  </div>`;
}

// Values change only between adjacent model hours. A missing cell stays missing.
function transitionLabels(card,frame,next) {
  const changes=k=>frame.cells.some((r,i)=>Number.isFinite(r?.[k]) &&
    Number.isFinite(next.cells[i]?.[k]) && r[k]!==next.cells[i][k]);
  return [card.options.modelCloud && changes(1) && "Cloud transition",
    card.options.modelRain && changes(0) && "Rain transition"].filter(Boolean);
}

export function cloudTransition(card,frame) {
  if (!frame || !card.modelPlaying || card.motion.matches ||
      card.modelHour>=timelineHours(card).at(-1)) return;
  const next=current(card,card.modelHour+1);
  if (next?.time-frame.time===3600 && (card.options.modelRain || transitionLabels(card,frame,next).length)) return next;
}

export function modelMap(card,scale,field) {
  const frame=current(card);
  if (!frame || !modelEnabled(card)) return "";
  const {modelWind,modelRain,modelCloud,modelRisk,blend}=card.options;
  const particles=modelWind && (card.options.particles || card.options.streamlines) && !card.motion.matches;
  const smooth=blend && (modelRain || modelCloud) || cloudTransition(card,frame);
  const annotations=[];
  const occupied=[...card.base.occupied];
  function reserve(x,y,w,h) {
    const box=[x-w,y-h,x+w,y+h];
    if (box[0]<3 || box[2]>597 || box[1]<3 || box[3]>497 || overlaps(occupied,...box)) return false;
    occupied.push(box);
    return true;
  }
  const canvas=(cls,width,height)=>`<foreignObject x="0" y="0" width="600" height="500"><canvas class="${cls}" width="${width}" height="${height}" style="width:600px;height:500px;display:block"></canvas></foreignObject>`;
  const [cx,cy]=card.base.airport;
  const step=card.model.spacing*scale;
  const cells=frame.cells.map((row,i)=>{
    if (!row) return "";
    const x=cx+(i%5-2)*step, y=cy-(Math.floor(i/5)-2)*step;
    if (x+step/2<0 || x-step/2>600 || y+step/2<0 || y-step/2>500) return "";
    const [mm,cloud,speed,bearing]=field.cells[i];
    const precip=modelRain && Number.isFinite(mm) && mm>0;
    const clouds=modelCloud && Number.isFinite(cloud);
    const wind=modelWind && [speed,bearing].every(Number.isFinite);
    const colour=rainColour(mm);
    const flags=modelRisk?risks(row):[];
    const shade=(fill,opacity)=>`<rect class="wx-fill" style="opacity:calc(var(--shade,1) * ${opacity})" x="${-step/2}" y="${-step/2}" width="${step}" height="${step}" fill="${fill}" opacity="${opacity}"/>`;
    const label=[precip && mm+" mm",clouds && cloud+"%",wind && Math.round(speed)+" kt"].filter(Boolean).join(" · ");
    const compact=precip ? mm+" mm" : clouds ? cloud+"%" : wind ? Math.round(speed)+" kt" : "";
    const text=step>=215 ? label : compact;
    const length=text.length*3+6;
    const show=text && step>=100 && y>4 && y<429 && reserve(x,y+38,length+3,8);
    if (show) annotations.push(`<text x="${x}" y="${y+42}" text-anchor="middle" fill="#ebf7ff" stroke="#061423" stroke-width="4" paint-order="stroke" font-size="10">${text}</text>`);
    if (flags.length && step>=50) {
      const colour=flags.includes("Storm risk")?"#ff957d":"#ffd186";
      const label=flags[0]+(flags.length>1?" +"+(flags.length-1):"");
      for (const badge of step>=126?[label,"!"]:["!"]) {
        const width=badge.length*6.5+14;
        const position=[-.28,-.12,.12,.28,0].map(d=>y+step*d)
          .find(v=>reserve(x,v,width/2+2,11));
        if (position===undefined) continue;
        annotations.push(`<g class="model-risk" transform="translate(${x},${position})"><title>${flags.join(" · ")}</title>
        <rect x="${-width/2}" y="-9" width="${width}" height="18" rx="6" fill="#122335" stroke="${colour}"/>
        <text text-anchor="middle" y="3.5" font-size="10" font-weight="700" fill="${colour}">${badge}</text></g>`);
        break;
      }
    }
    return `<g transform="translate(${x},${y})">
      ${card.modelCell===i?`<rect x="${-step/2}" y="${-step/2}" width="${step}" height="${step}" stroke="#70ffe1" stroke-width="3" stroke-dasharray="6 3" fill="#70ffe1" fill-opacity=".12"/>`:""}
      ${!smooth && clouds?shade("#d1e3f6",cloud*.0028):""}
      ${!smooth && precip?shade(colour,Math.min(.7,.22+.19*Math.sqrt(mm))):""}
      ${wind && !particles && speed>0 ? `<g transform="rotate(${bearing+180}) translate(-22 0)">
        <path d="M0 12V-14" stroke="#9ee9ff" stroke-width="2" stroke-dasharray="5 4" class="flow" style="--period:${Math.max(.36,1.65-speed*.055)}s"/>
        <path d="M0-19L-4-11H4Z" fill="#a2e7ff" stroke="#0d3842"/></g>` : ""}
    </g>`;
  });
  return `<g pointer-events="none"><g class="model-grid" style="--shade:${card.shadeOpacity/100}" opacity="${card.modelOpacity/100}">
    ${smooth?canvas("model-shade",150,125):""}${cells.join("")}
    ${particles?canvas("wind-particles",1200,1000):""}</g>
    <g class="model-labels">${annotations.join("")}</g></g>`;
}

// SVG labels and HTML overlays use different coordinate systems. Check the
// final screen boxes again when fullscreen, card width or panel height changes.
export function avoidWeatherPanel(root) {
  const hud=root.querySelector(".wx-hud");
  const intersects=(a,b)=>a.left<b.right+4 && a.right>b.left-4 && a.top<b.bottom+4 && a.bottom>b.top-4;
  // Prioritise the selected target and its callsign. Move the compact key
  // inside the map, preserving the normal timeline and instrument layout.
  if (hud && getComputedStyle(hud).position==="absolute") {
    hud.style.transform="";
    const map=root.querySelector(".map").getBoundingClientRect();
    const key=hud.getBoundingClientRect();
    // Keep the open controls stable when ordinary traffic moves on either side.
    const targets=hud.querySelector(".outlook-body")?".target.locked":".target";
    const boxes=[...root.querySelectorAll(targets+",.compact-follow,.mini-follow,.forecast,.maptools,.zoom")].map(el=>
      [el.getBoundingClientRect(),el.matches(".target.locked")?1000:el.matches(".target")?1:2000]);
    if (key.height && boxes.some(([box])=>intersects(key,box))) {
      let best=Infinity;
      for (const top of [key.top,map.bottom-key.height-57,map.top+(map.height-key.height)/2]) {
        for (const left of [key.left,map.right-key.width-14]) {
          if (top<map.top+48 || top+key.height>map.bottom || left<map.left) continue;
          const candidate={top,left,bottom:top+key.height,right:left+key.width};
          const score=boxes.reduce((v,[box,w])=>v+(intersects(candidate,box)?w:0),0);
          if (score<best) {
            best=score;
            hud.style.transform=`translate(${left-key.left}px,${top-key.top}px)`;
          }
        }
      }
    }
  }
  const obstacles = [...root.querySelectorAll(".wx-hud,.compact-follow,.mini-follow,.forecast,.rings text")]
    .map(el=>el.getBoundingClientRect()).filter(b=>b.width && b.height);
  for (const label of root.querySelectorAll(".model-labels > *")) {
    const box=label.getBoundingClientRect();
    const covered=obstacles.some(b=>box.left<b.right+3 && box.right>b.left-3 &&
      box.top<b.bottom+3 && box.bottom>b.top-3);
    label.style.visibility=covered?"hidden":"";
  }
}

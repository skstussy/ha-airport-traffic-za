// Forecasts are hourly model samples. Keep them separate from airport observations.
import {clock,esc,icon} from "./ui.js";
import {compass,trackKnown} from "./aircraft.js";
import {crossAlerts,windHistory,stationComparison,crosswinds,runwayWinds} from "./weather.js";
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

// Day and night symbols follow the model.
function glyph(code,day) {
  if (!finite(code)) return "";
  const sun='<circle cx="10" cy="10" r="4" stroke="#ffd186"/><path stroke="#ffd186" d="M10 2v1m0 14v1M2 10h1m14 0h1M4 4l1 1m10 10 1 1M4 16l1-1M15 5l1-1"/>';
  const sky=day===0?'<path stroke="#c7ccff" d="M13 3a7 7 0 1 0 4 11A9 9 0 0 1 13 3Z"/>':sun;
  const cloud='<path fill="#142e43" stroke="#abd8ff" d="M8 18a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 20 18Z"/>';
  const detail=storm(code)?'<path d="M14 14l-3 6h5l-3 5" stroke="#ffc67d"/>':
    code>=51?'<path d="M10 21l-1 2m6-2-1 2m6-2-1 2" stroke="#7ebfff"/>':
    code>=45?'<path d="M5 21h14m-11 3h14" stroke="#acc3d3"/>':"";
  return `<svg class="condition-mark" viewBox="0 0 28 27" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${code<3 && finite(day)?sky:""}${code>0?cloud:""}${detail}</svg>`;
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

// Summarise consecutive airport samples. Missing hours break a run and
// missing individual readings cannot establish that a risk has cleared.
function outlookBands(card,cells,frames) {
  const periods=[];
  let previous=[];
  cells.forEach((row,i)=>{
    if (!row) { previous=[]; return; }
    const [mm,,speed,,d={}]=row;
    const flags=risks(row);
    const rain=[51,53,55,56,57,61,63,65,66,67,80,81,82].includes(d.code);
    if (rain && !(mm>=4)) flags.push("Rain");
    else if (mm>0 && mm<4) flags.push("Precip.");
    const readings={"Storm risk":d.code,Rain:d.code,"Heavy precip.":mm,"Precip.":mm,
      Gusts:d.gust,"Strong wind":speed,"Low visibility":d.vis,"Low cloud":d.low};
    const easing=previous.length && !flags.length && previous.every(f=>finite(readings[f]));
    const label=easing?"Improving":flags.join(" · ");
    previous=flags;
    if (!label) return;
    const last=periods.at(-1);
    if (last?.label===label && last.end===i-1) last.end=i;
    else periods.push({start:i,end:i,label,tone:easing?"better":storm(d.code)?"storm":flags.length===1 && ["Rain","Precip."].includes(flags[0])?"wet":"watch"});
  });
  if (!periods.length) return "";
  const time=i=>clock(frames[i].time*1000);
  return `<div class="risk-strip" role="group" aria-label="Airport outlook in SAST">
    ${periods.map(({start,end,label,tone})=>`<button class="${tone}" data-action="forecast-pick"
      data-period="${start}" ${card.online?"":"disabled"}
      aria-pressed="${card.modelHour>=start && card.modelHour<=end}">
      <b>${time(start)}${end>start?"–"+time(end):""}</b> ${label}</button>`).join("")}
  </div>`;
}

function trend(rows,label,colour,read,unit,precision=0,interactive=false) {
  const values=rows.map(row=>row && read(row));
  const valid=values.filter(finite);
  if (!valid.length) return "";
  const lo=Math.min(...valid),hi=Math.max(...valid);
  let line="", dots="",start=true;
  values.forEach((v,i)=>{
    if (!finite(v)) {start=true;return;}
    const x=interactive?160*(i+.5)/values.length:values.length===1?80:5+150*i/(values.length-1),y=hi===lo?15:26-22*(v-lo)/(hi-lo);
    line+=(start?"M":"L")+x+","+y;
    dots+=interactive?`<path d="M${x} ${y}h.01" stroke="currentColor" stroke-linecap="round" stroke-width="6" vector-effect="non-scaling-stroke"/>`:
      `<circle cx="${x}" cy="${y}" r="2"/>`;
    start=false;
  });
  const range=fmt(lo,"",precision)+(lo===hi?"":"–"+fmt(hi,"",precision))+unit;
  return `<div class="trend-trace" style="--trace:${colour}"><small>${label}</small><b>${range}</b>
    <svg viewBox="0 0 160 30" ${interactive?'preserveAspectRatio="none"':""} aria-hidden="true" fill="currentColor"><path d="${line}" stroke="currentColor" stroke-width="1.8" ${interactive?'vector-effect="non-scaling-stroke"':""} fill="none"/>${dots}</svg></div>`;
}

function trends(cells,frames) {
  const light=[];
  for (let i=1;i<cells.length;i++) {
    const prev=cells[i-1]?.[4]?.day, day=cells[i]?.[4]?.day;
    if (![prev,day].every(finite) || prev===day) continue;
    light.push((day?"Sunrise":"Sunset")+" between "+clock(frames[i-1].time*1000)+" and "+clock(frames[i].time*1000));
  }
  return `<div class="trends">
    ${trend(cells,"Temp","#ffc77d",r=>r[4]?.temp,"°C",1)}
    ${trend(cells,"Surface wind","#61f2d2",r=>r[2]," kt",1)}
    ${trend(cells,"Precip.","#85c5ff",r=>r[4]?.prob,"%")}
  </div><div class="conditions-trends">
    ${trend(cells,"Visibility","#8acaff",r=>finite(r[4]?.vis)?r[4].vis/1000:null," km",1)}
    ${trend(cells,"Low cloud cover","#a4dcca",r=>r[4]?.low,"%")}
  </div>${light.length?`<small class="day-change">${light.join(" · ")} SAST</small>`:""}`;
}

// Compare the weighted centres of complete fields. A shift can reflect
// growth or decay as well as motion. Never infer cell movement across a gap.
function fieldShift(a,b,read) {
  const centre=f=>{
    if (f?.cells?.length!==25) return;
    let x=0,y=0,total=0;
    for (let i=0;i<25;i++) {
      const value=read(f.cells[i]);
      if (!finite(value)) return;
      total+=value;x+=value*(i%5-2);y+=value*(Math.floor(i/5)-2);
    }
    return total?[x/total,y/total]:null;
  };
  const before=centre(a),after=centre(b);
  if (before===undefined || after===undefined) return "";
  if (!before || !after) return after?"forming":before?"clearing":"";
  const x=after[0]-before[0], y=after[1]-before[1];
  return Math.hypot(x,y)<.25?"little shift":"toward "+compass(Math.atan2(x,y)*180/Math.PI);
}

export function changesAt(before,after) {
  if (after?.time-before?.time!==3600) return [];
  const a=before.cells[12],b=after.cells[12];
  if (!a || !b) return [];
  const labels=[];
  if ([a[2],b[2]].every(finite) && Math.abs(b[2]-a[2])>=8)
    labels.push("Wind "+(b[2]>a[2]?"+":"")+fmt(b[2]-a[2]," kt",1));
  const ga=a[4]?.gust,gb=b[4]?.gust;
  if ([ga,gb].every(finite) && (Math.abs(gb-ga)>=8 || (ga>=30)!==(gb>=30)))
    labels.push("Gust "+fmt(ga,"",1)+" → "+fmt(gb," kt",1));
  const va=a[4]?.vis,vb=b[4]?.vis;
  if ([va,vb].every(finite) && ([1000,3000,5000,10000].some(limit=>(va<limit)!==(vb<limit))))
    labels.push("Visibility "+vis(va)+" → "+vis(vb));
  const angle=Math.abs((b[3]-a[3]+540)%360-180);
  if ([a[3],b[3]].every(finite) && Math.min(a[2],b[2])>=5 && angle>=45) labels.push("Wind shift "+Math.round(angle)+"°");
  if ([a[0],b[0]].every(finite) && (a[0]>0)!==(b[0]>0)) labels.push(b[0]>0?"Precipitation starts":"Precipitation eases");
  if ([a[4]?.low,b[4]?.low].every(finite) && (a[4].low>=75)!==(b[4].low>=75)) labels.push(b[4].low>=75?"Low cloud builds":"Low cloud eases");
  if ([a[4]?.code,b[4]?.code].every(finite) && storm(b[4].code) && !storm(a[4].code)) labels.push("Storm risk");
  return labels;
}

function windComparison(cells,head,cross) {
  const readings=cells.map(c=>[head(c),cross(c)]);
  const limit=Math.max(1,...readings.flat().filter(finite).map(Math.abs));
  const x=i=>160*(i+.5)/cells.length;
  return `<svg class="wind-comparison" preserveAspectRatio="none" viewBox="0 0 160 48" role="img" aria-label="Headwind and absolute crosswind, same scale, below zero indicates tailwind">
    <path d="M0 24H160" stroke="var(--sub)" stroke-dasharray="2 2" stroke-width=".7"/>
    ${readings.map(([along,across],i)=>[along,across].map((v,j)=>!finite(v)?"":`<path d="M${x(i)+(j?2:-2)} 24v${-20*v/limit}" stroke="${j?"var(--sky)":"var(--mint)"}" stroke-width="3"><title>${j?"Crosswind":"Headwind"} ${fmt(v," kt",1)}</title></path>`).join("")).join("")}</svg>`;
}

function watchList(card,cells,frames) {
  if (!card.options.hazards || !card.limits) return "";
  const limits=card.limits;
  const alerts=cells.map((cell,i)=>{
    if (!cell) return "";
    const w=cell[4]||{};
    const reasons=[...crossAlerts(card.icao,cell,limits.cross),cell[2]>=limits.wind && wind(cell[2],cell[3]),finite(w.vis) && w.vis<limits.vis*1000 && "Vis "+vis(w.vis),limits.storm && storm(w.code) && "Storm risk"].filter(Boolean);
    return reasons.length?`<button data-action="forecast-pick" data-watch-hour="${i}" ${card.online?"":"disabled"}>${clock(frames[i].time*1000)} · ${reasons.join(" · ")}</button>`:"";
  }).join("");
  return alerts?`<small class="amber">Forecast warnings · Your thresholds</small><div class="change-events weather-watch">${alerts}</div>`:"";
}

function changePanel(card,frames,cells) {
  const events=frames.map((f,i)=>{
    const labels=changesAt(frames[i-1],f);
    const previous=frames[i-1]?.cells[12],sample=f?.cells[12];
    if (!labels.length) return "";
    const rain=labels.includes("Precipitation starts");
    const trace=rain && sample[0]<.5 && labels.length===1;
    const newRisk=risks(sample).some(flag=>!risks(previous).includes(flag));
    const severity=trace || labels.every(l=>l.includes("eases"))?"Minor":newRisk?"Significant":"Moderate";
    if (rain) labels.push(fmt(sample[0]," mm",2)+" in 1 h · Chance "+fmt(sample[4]?.prob,"%"));
    const worse=severity!=="Minor" && (newRisk ||
      (labels.some(v=>v.startsWith("Visibility")) && sample[4].vis<previous[4].vis) ||
      labels.includes("Precipitation starts"));
    return labels.length?`<button class="${worse?"deterioration":""}" data-action="forecast-pick" data-change="${i}" aria-pressed="${card.modelHour===i}" ${card.online?"":"disabled"}><b>${clock(f.time*1000)} · ${severity}${worse?" · Worsening":""}</b> ${labels.join(" · ")}</button>`:"";
  }).join("");
  const i=card.modelHour || 0,a=frames[i],b=frames[i+1];
  const drift=[];
  if (b?.time-a?.time===3600) {
    const rain=fieldShift(a,b,c=>c?.[0]);
    const low=fieldShift(a,b,c=>finite(c?.[4]?.low)?Math.max(0,c[4].low-50):null);
    if (rain) drift.push("Precip. "+rain);
    if (low) drift.push("Low cloud "+low);
  }
  const selected=i;
  const charts=crosswinds(card.icao).map(({label,read,head})=>{
    const line=trend(cells,"RWY "+label,"#85c5ff",read," kt",1,true);
    if (!line) return "";
    const bars=cells.map((cell,h)=>{
      const v=read(cell),time=clock(frames[h]?frames[h].time*1000:Date.now()+h*HOUR);
      const title=`RWY ${label} · ${time} · ${finite(v)?fmt(v," kt",1):"Unavailable"}`;
      return `<button data-action="runway-hour" data-pair="${label}" data-runway-hour="${h}" title="${title}" aria-label="${title}"
        aria-pressed="${selected===h}" ${finite(v) && card.online?"":"disabled"}>${time.slice(0,2)}</button>`;
    }).join("");
    return `<div class="runway-chart">${windComparison(cells,head,read)}${line}<div class="runway-picks">${bars}</div></div>`;
  }).join("");
  const sample=cells[selected];
  const detail=sample?`<div class="runway-readout" aria-live="polite"><b>Model · ${clock(frames[selected].time*1000)} SAST · ${wind(sample[2],sample[3])}</b>
    ${runwayWinds(card.icao,{speed_kt:sample[2],wind:sample[3]})}</div>`:"<small>Select an available model hour.</small>";
  return `<section class="change-panel">
    ${drift.length?`<small>Grid shift · ${clock(a.time*1000)} → ${clock(b.time*1000)} SAST<br>${drift.join(" · ")} · Model pattern only</small>`:""}
    ${events?`<small>Change timeline · SAST · Select an hour to inspect</small><div class="change-events">${events}</div>`:""}
    ${charts?`<details ${card.crossOpen?"open":""}><summary>Crosswind trend · Next ${frames.length-1} h</summary>
      <small>Select an hour to compare runway ends · Bars for first end · Mint headwind (below zero = tailwind), blue absolute crosswind · Line shows crosswind in kt</small>
      <div class="cross-charts">${charts}</div>${detail}<small>Hourly surface estimates · L/R relative to runway heading · Runway use unknown</small></details>`:""}
  </section>`;
}

function weeklyAccuracy(matches) {
  const days=Array.from({length:7},(_,i)=>new Date(Date.now()+7200000-(6-i)*24*HOUR).toISOString().slice(0,10));
  const daily=days.map(day=>{
    const rows=matches.filter(r=>new Date(r.time+7200000).toISOString().startsWith(day));
    const mean=k=>{
      const values=rows.map(r=>r[k]).filter(finite);
      return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
    };
    return {day,count:rows.length,wind:mean("speed_kt"),temp:mean("temperature_c")};
  });
  const peak=k=>Math.max(.1,...daily.map(d=>d[k]||0));
  const bar=(d,k)=>finite(d[k])?`<i class="${k}" style="height:${Math.max(2,36*d[k]/peak(k))}px"></i>`:"";
  return `<div class="accuracy-week"><b>Last seven days · Mean absolute error</b>
    <small>Wind (kt) and temperature (°C) · Independent scales · Missing matches shown as —</small>
    <div>${daily.map(d=>`<div><span>${d.day.slice(5).replace("-","/")}</span><div>${bar(d,"wind")}${bar(d,"temp")}</div>
      <b class="wind">${finite(d.wind)?d.wind.toFixed(1):"—"}</b><b class="temp">${finite(d.temp)?d.temp.toFixed(1):"—"}</b><small>n=${d.count}</small></div>`).join("")}</div></div>`;
}

function verification(card) {
  const data=card.model?.verification;
  if (!data) return "";
  const {winds,matches}=data;
  const mean=(key,unit)=>{
    const values=matches.map(m=>m[key]).filter(finite);
    return values.length?fmt(values.reduce((a,b)=>a+b,0)/values.length,unit,1)+" (n="+values.length+")":"—";
  };
  const date=t=>new Date(t+7200000).toISOString().slice(5,10)+" "+clock(t);
  return `<button class="trend-toggle" data-action="verify-weather" aria-expanded="${!!card.showVerification}">Runway wind history &amp; forecast accuracy ${icon("chevron",13)}</button>
    ${card.showVerification?`<div class="verification">
    <b>Next-hour forecasts · Mean absolute error</b>
    ${weeklyAccuracy(data.week||matches)}
    ${matches.length?`<div class="error-history">
      ${trend(matches,"Wind error","#82beff",m=>m.speed_kt," kt",1)}
      ${trend(matches,"Temperature error","#ffc574",m=>m.temperature_c,"°C",1)}</div>
      <small>Matched hours only · ${date(matches[0].time)} → ${date(matches.at(-1).time)} · Lower is closer</small>`:
      `<small>Open the forecast before the hour to save a prediction. The next check needs a METAR dated ${clock((Math.floor(Date.now()/HOUR)+1)*HOUR)}–${clock((Math.floor(Date.now()/HOUR)+1.5)*HOUR)} SAST. Results update with the weather grid.</small>`}
    <small>${matches.length?"Wind speed "+mean("speed_kt"," kt")+" · Temperature "+mean("temperature_c","°C"):"Awaiting the first matching METAR"}</small>
    <small>First forecast viewed before each hour vs first report within 30 min after the hour · SAST</small>
    ${matches.slice(-6).reverse().map(m=>`<small>${date(m.time)} · ${m.lead} min ahead · Δ ${fmt(m.speed_kt," kt",1)} / ${fmt(m.temperature_c,"°C",1)}</small>`).join("")}
    <div class="conditions-trends">${trend(winds||[],"Reported lowest cloud base","#a4dcca",r=>r.base_ft," ft AGL")}
    ${trend(winds||[],"Reported visibility","#8acaff",r=>r.visibility_km," km",1)}</div>
    <b>Recent METAR · One end per runway</b>${windHistory(card.icao,winds)||"<small>Waiting for wind observations</small>"}</div>`:""}`;
}

export function forecastPanel(card) {
  if (!card.options.weather || card.replay || !card.data) return "";
  const open=card.forecastOpen, span=card.horizon || 6;
  const hideTrends=card.hideTrends ?? card.matches(":fullscreen,[wide-map]");
  const range="Next "+span+" h"+(open?"":" · Open-Meteo");
  const head=`<button class="outlook-button" data-action="forecast-panel" aria-expanded="${!!open}">
    ${icon("weather",18)} Airport forecast <small>${range}</small>${icon("chevron",15)}</button>`;
  if (!open) return `<section class="outlook">${head}</section>`;
  const frames=Array.from({length:span+1},(_,i)=>current(card,i));
  const cells=frames.map(f=>f?.cells[12]);
  const ready=cells.some(Boolean);
  const values=key=>cells.map(c=>c?.[4]?.[key]).filter(finite);
  const visibility=values("vis"), gusts=values("gust");
  const extremes=[visibility.length?"Min visibility "+vis(Math.min(...visibility)):"",
    gusts.length?"Peak gust "+fmt(Math.max(...gusts)," kt",1):""].filter(Boolean);
  const content=ready?frames.map((frame,i)=>{
    const row=cells[i];
    const [mm,,speed,dir,d={}]=row||[];
    const flags=risks(row);
    const time=frame?clock(frame.time*1000):"—";
    const nextDay=frame && new Date(frame.time*1000+7200000).getUTCDate()!==new Date(Date.now()+7200000).getUTCDate();
    return `<button class="outlook-hour" data-action="forecast-pick" data-offset="${i}" aria-pressed="${i===card.modelHour}" ${row && card.online?"":"disabled"}>
      ${glyph(d.code,d.day)}<b>${time} <small>${i===0?"Now":nextDay?"Tomorrow":"+"+i+"h"}</small></b>
      <strong>${fmt(d.temp,"°C",1)}</strong><span>${condition(d.code)}</span>
      <span>${wind(speed,dir)}</span><span>Gust ${fmt(d.gust," kt",1)}</span>
      <span class="chance">Precip. ${fmt(d.prob,"%")}</span>
      ${finite(d.prob)?`<i class="chance-bar" style="--chance:${d.prob}%"></i>`:""}
      <span>${fmt(mm," mm",2)} · 1 h${mm>0?(mm<.5?" · Trace/light":mm<4?" · Moderate":" · Heavy"):""}</span><span>RH ${fmt(d.humidity,"%")}</span>
      <span>Vis ${vis(d.vis)}</span>
      ${flags.length?`<em>${flags.join(" · ")}</em>`:""}
    </button>`;
  }).join(""):"";
  return `<section class="outlook">${head}
    <div class="outlook-body">
      <small>${esc(card.icao)} · Hourly estimates · SAST · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></small>
      ${ready?`<div class="outlook-options">
        <span>${card.online?"Select an hour to update the map":"Radar offline"}</span>
        <button data-action="forecast-span" aria-label="12 hour forecast" aria-pressed="${span===12}">${span===12?"Show 6 h":"Show 12 h"}</button>
      </div>${card.online?`<button class="instrument-toggle weather-play" data-action="precip-play">${card.modelPlaying && card.options.modelCloud && card.options.modelRain?"Pause rain & clouds":"Play rain & clouds"}</button>`:""}<small class="extremes">${extremes.join(" · ")}</small>${outlookBands(card,cells,frames)}${watchList(card,cells,frames)}
      <div class="outlook-strip" style="--columns:${span+1}" role="region" aria-label="Hourly airport forecast" tabindex="0">${content}</div>
      <small>Precipitation covers the preceding hour. RH = relative humidity. Dashes indicate missing data.</small>
      ${stationComparison(card,frames[0],condition(cells[0]?.[4]?.code))}
      <button class="trend-toggle" data-action="toggle-trends" aria-expanded="${!hideTrends}">${hideTrends?"Show":"Hide"} trends ${icon("chevron",13)}</button>
      ${hideTrends?"":trends(cells,frames)}
      ${changePanel(card,frames,cells)}${verification(card)}`:
      `<small role="status">${card.model?.frames?"Forecast unavailable · retries automatically":"Loading forecast…"}</small>`}
    </div></section>`;
}

export function modelDetails(row,level) {
  const d=row?.[4];
  if (!d) return "";
  const flags=risks(row);
  return `<span>Surface wind ${row[2]>0 && finite(row[3])?"from "+row[3]+"°":"at 10 m"} · Gust ${fmt(d.gust," kt")}</span>
    <span>Visibility ${vis(d.vis)} · Low cloud ${fmt(d.low,"%")}</span>
    ${windProfile(row,null,level)}
    <span>Freezing level ${fmt(feet(d.freeze)," ft")} MSL</span>
    ${flags.length?`<b class="amber">Model · ${flags.join(" · ")}</b>`:""}`;
}

// Convert radar offsets to the airport-centred grid, even when HA is the radar centre.
function relative(card,fix) {
  const [ax,ay]=card.base.airport;
  const scale=224*card.zoom/card.data.radius_km;
  return [fix.x-card.view[0]+(300-ax)/scale,fix.y-card.view[1]+(ay-250)/scale];
}

function cellAt(card,frame,[east,north]) {
  const x=Math.round(east/card.model.spacing), y=Math.round(north/card.model.spacing);
  if (Math.abs(x)>2 || Math.abs(y)>2) return undefined;
  return frame.cells[12+x+5*y];
}

function pressure(row,p) {
  const d=row?.[4];
  if (!d) return null;
  const z=d["z"+p],speed=d["speed"+p],dir=d["dir"+p];
  if (![z,speed,dir,d.elevation].every(finite) || z<=d.elevation || speed<0 || dir<0 || dir>360) return null;
  return {p,z,speed,dir};
}

// Station observations stay separate. All three model rows refer to
// the same grid cell and hour, even when the map shows a manual level.
function windProfile(row,level,mapLevel) {
  const arrow=(dir,speed)=>finite(dir) && speed>0 ?
    `<svg viewBox="-10 -10 20 20" width="18" height="18" style="transform:rotate(${dir+180}deg)" role="img" aria-label="Wind from ${fmt(dir,"°")}"><path d="M0 8V-7M-5-2L0-8L5-2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`:"";
  const line=(key,name,reading,dir,speed)=>`<div class="wind-line${level?.p===key || String(mapLevel)===String(key)?" nearest":""}">
    <span>${name}</span><strong>${arrow(dir,speed)}${reading}</strong></div>`;
  return `<div class="wind-profile">
    ${[700,850].map(p=>{
      const sample=pressure(row,p);
      const name=p+" hPa"+(sample?" · ~"+feet(sample.z)+" ft MSL":" · unavailable");
      return line(p,name,sample?wind(sample.speed,sample.dir):"—",sample?.dir,sample?.speed);
    }).join("")}
    ${line("surface","Surface · 10 m",wind(row[2],row[3]),row[3],row[2])}
  </div>`;
}

function nearest(row,fix) {
  if (!fix || fix.ground || fix.uncertain || !finite(fix.alt)) return null;
  const delta=l=>Math.abs(feet(l.z)-fix.alt);
  return [850,700].map(p=>pressure(row,p)).filter(l=>l && delta(l)<=2000)
    .sort((a,b)=>delta(a)-delta(b))[0];
}

// Keep the same pressure surface across the map. Never replace missing samples
// with ground wind in the middle of an upper-level field.
export function windFrame(card,frame) {
  let level=card.windLevel || "surface";
  if (level==="auto") {
    const sample=card.replay?.points[card.replay.index];
    const fix=sample?.planes?sample.planes.find(p=>p.id===card.replay.plane):sample ?? (!card.lost && card.session?.points.at(-1));
    const row=frame && fix && card.base && cellAt(card,frame,relative(card,fix));
    level=nearest(row,fix)?.p || "surface";
  }
  card.activeLevel=level;
  if (!frame || !card.options.modelWind || level==="surface") return frame;
  return {...frame,cells:frame.cells.map(row=>{
    if (!row) return null;
    const l=pressure(row,level);
    return [row[0],row[1],l?.speed,l?.dir,row[4]];
  })};
}

const component=(amount,pos,neg)=>Math.abs(amount)<.05?"0 kt":(amount>0?pos:neg)+" "+fmt(Math.abs(amount)," kt",1);

function trackWind(level,fix) {
  if (!level || !trackKnown(fix.track) || !(fix.speed>0)) return "";
  const angle=(level.dir-fix.track)*Math.PI/180;
  return `<small>Est. ${component(level.speed*Math.cos(angle),"headwind","tailwind")} · ${component(level.speed*Math.sin(angle),"cross from R","cross from L")} along track</small>`;
}

export function airportProgress(card,fix) {
  if (!card.base || fix.uncertain || (card.lost && !card.replay)) return "";
  const [x,y]=relative(card,fix);
  const distance=Math.hypot(x,y);
  let eta="";
  if (fix.approach && !fix.ground && !fix.gap && trackKnown(fix.track) && fix.speed>=30 && fix.speed<=750 && distance>.1) {
    const angle=fix.track*Math.PI/180;
    const closing=-(x*Math.sin(angle)+y*Math.cos(angle))/distance;
    const mins=distance*60/(fix.speed*1.852);
    if (closing>=.9 && mins<=60 && (card.replay || fix.time+mins*60000>Date.now()))
      eta=`<small data-eta-until="${fix.time+mins*60000}">Direct estimate ~${clock(fix.time+mins*60000,true)} SAST · ${mins<1?"under 1":Math.round(mins)} min from report</small>`;
  }
  return `<div class="airport-progress"><b>${fmt(distance," km",1)} to ${esc(card.icao)}</b> · straight line${eta}</div>`;
}

export function localWind(card,fix) {
  if (!fix || fix.uncertain || fix.ground || card.browsingWeather || !modelEnabled(card) || !card.base) return "";
  const frame=current(card);
  const row=frame && cellAt(card,frame,relative(card,fix));
  if (!row) return "";
  const level=nearest(row,fix);
  return `<small class="local-wind">Model at position · ${clock(frame.time*1000)} SAST · ${level?
    level.p+" hPa "+wind(level.speed,level.dir):"Surface "+wind(row[2],row[3])+" · No close altitude sample"}</small>`;
}

// Project only as far as the short aircraft vector, then compare model hours at that location.
function ahead(card,frame,fix,seconds,row) {
  if (card.replay || !seconds || fix.gap || !trackKnown(fix.track)) return "";
  const expires=fix.time+seconds*1000;
  if (expires<=Date.now()) return "";
  const [x,y]=relative(card,fix);
  const rad=fix.track*Math.PI/180;
  const km=fix.speed*1.852*seconds/3600;
  const end=[x+km*Math.sin(rad),y+km*Math.cos(rad)];
  // Keep the horizon tied to the aircraft projection, even across an hour boundary.
  const target=expires>=frame.time*1000+HOUR ? current(card,1) : frame;
  const next=target?cellAt(card,target,end):null;
  let text="Outside weather grid";
  if (next===null) text="No estimate";
  else if (next===row) text="Same model cell · No model change";
  else if (next) {
    const l=nearest(next,fix);
    text=[l?l.p+" hPa "+wind(l.speed,l.dir):"Surface "+wind(next[2],next[3]),
      "Cloud "+fmt(next[1],"%"),fmt(next[0]," mm",2),...risks(next)].join(" · ");
    const changes=[];
    const delta=(start,end,name,unit)=>{
      if (!finite(start) || !finite(end) || Math.abs(end-start)<.05) return;
      changes.push(name+" "+(end>start?"+":"")+fmt(end-start,unit,1));
    };
    const here=nearest(row,fix);
    if (here && here.p===l?.p) delta(here.speed,l.speed,"Wind"," kt");
    else delta(row[2],next[2],"Surface wind"," kt");
    delta(row[1],next[1],"Cloud"," pp");
    delta(row[0],next[0],"Precip."," mm");
    if (changes.length) text+=" · Change from current cell · "+changes.join(" · ");
  }
  const later=current(card,1);
  const outlook=next && later && later!==target && cellAt(card,later,end);
  const halfway=cellAt(card,fix.time+seconds*500>=frame.time*1000+HOUR?target || {cells:[]}:frame,
    [(x+end[0])/2,(y+end[1])/2]);
  const leg=halfway?`<br>+${seconds/2}s · ${wind(halfway[2],halfway[3])} surface · ${fmt(halfway[0]," mm",2)} · ${fmt(halfway[1],"%")} cloud ${risks(halfway).join(" · ")}`:"";
  const forecast=outlook?`<br>Forecast at that location · ${clock(later.time*1000)} SAST · Surface ${wind(outlook[2],outlook[3])} · ${fmt(outlook[0]," mm",2)} · ${fmt(outlook[1],"%")} cloud`:"";
  const visibility=next?.[4]?.vis;
  if (finite(visibility)) text+=" · Visibility "+vis(visibility);
  if (finite(next?.[4]?.low)) text+=" · Low cloud "+fmt(next[4].low,"%");
  return `<small class="ahead" data-ahead="${expires}">Projected +${seconds}s · ${fmt(km," km",1)} · ${text}${leg}${forecast}</small>`;
}

export function routeWeather(card) {
  if (!card.replay || card.session.airport || !modelEnabled(card) || !card.model?.frames || !card.base) return "";
  const {points,index}=card.replay;
  let previous=null;
  const samples=points.flatMap((p,i)=>{
    if (p.gap || p.uncertain) previous=null;
    if (p.uncertain) return [];
    const frame=card.model.frames.findLast(f=>p.time>=f.time*1000 && p.time-f.time*1000<HOUR);
    const cell=frame && cellAt(card,frame,relative(card,p));
    if (!cell) { previous=null;return []; }
    const changes=[];
    if (previous) {
      for (const [key,label,unit] of [[2,"Wind"," kt"],[0,"Precip."," mm"],[1,"Cloud","%"]]) {
        if (![cell[key],previous[key]].every(finite)) continue;
        const d=Number((cell[key]-previous[key]).toFixed(2));
        if (d) changes.push(label+" "+(d>0?"+":"")+d+unit);
      }
    }
    previous=cell;
    return [`<button data-action="fix-pick" data-index="${i}" aria-pressed="${i===index}">${clock(p.time)} · ${wind(cell[2],cell[3])} · ${fmt(cell[0]," mm",2)}${changes.length?`<small>${changes.join(" · ")}</small>`:""}</button>`];
  });
  if (samples.length<2) return "";
  const stops=samples.length<=8?samples:Array.from({length:8},(_,i)=>samples[Math.round(i*(samples.length-1)/7)]);
  return `<small>Along track · Hourly surface model where available · Changes from previous continuous report</small><div class="route-weather">${stops.join("")}</div>`;
}

export function followModel(card,fix,seconds) {
  if (!modelEnabled(card) || card.browsingWeather || (card.lost && !card.replay)) return "";
  const frame=current(card);
  if (!frame || !card.base || ![fix.x,fix.y].every(finite)) return "";
  const row=cellAt(card,frame,relative(card,fix));
  if (row===undefined) return '<small>Position outside weather grid</small>';
  if (!row) return '<small>Model unavailable at this position</small>';
  const [mm,cloud]=row;
  const level=nearest(row,fix);
  return `<div class="follow-weather model-follow">
    <b>${card.replay?"Replay":"Track"} grid · ${clock(frame.time*1000)} SAST · Model</b>
    ${!level && !fix.ground && !fix.uncertain?"<small>No model wind within 2,000 ft of aircraft altitude · Available winds are for comparison only</small>":""}
    ${windProfile(row,level)}
    <small>Cloud ${fmt(cloud,"%")} · ${fmt(mm," mm",2)} (1 h)</small>
    ${level?`<small class="mint">Nearest level · ${level.p} hPa</small>`:""}
    ${trackWind(level,fix)}
    ${risks(row).length?`<small class="amber">${risks(row).join(" · ")}</small>`:""}
    ${ahead(card,frame,fix,seconds,row)}
  </div>`;
}

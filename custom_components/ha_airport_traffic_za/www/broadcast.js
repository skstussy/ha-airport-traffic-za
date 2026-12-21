import { thumbnail } from "./artwork.js";
import { identityCheck } from "./tracking.js";
import { livery } from "./cinema.js";
import { modelName } from "./aircraft.js";

// TV uses existing feed times only. A director rotation isn't an ETA.
import { clock, num, esc } from "./ui.js";

function schedule(card) {
  const next=[],recent=[];
  for (const key of ["arrivals","departures"]) {
    const dir=key==="arrivals"?"ARR":"DEP";
    for (const f of card.timing?.[key] || []) {
      const time=Date.parse(f.time || f.scheduled),name=f.flight||f.callsign||f.registration;
      if (name && !f.cancelled && time>Date.now() && time<Date.now()+86400000)
        next.push({name,time,id:f.id,label:dir+(f.movement==="approaching"?" est.":" board")});
    }
    for (const r of card.movements[key]||[]) {
      const time=Date.parse(r.time),name=r.flight||r.callsign||r.registration;
      if (name && time<=Date.now() && time>Date.now()-10800000 && r.time_source!=="calculated")
        recent.push({time,label:`${dir} · ${name} · ${clock(time,true)} SAST`});
    }
  }
  for (const p of card.online?card.planes:[]) {
    if (!p.approach || p.uncertain || p.maneuver || identityCheck(p).warning) continue;
    const time=p.id===card.follow && card.director.eta || Date.parse(p.calculated_eta);
    const name=p.callsign||p.registration||p.id;
    if (!name || !(time>Date.now())) continue;
    const match=next.findIndex(f=>f.label.startsWith("ARR") && (f.name===name || p.id && p.id===f.id));
    if (match!==-1) next.splice(match,1);
    next.push({name,time,label:"ARR est.",approach:true});
  }
  return {next:next.sort((a,b)=>a.time-b.time),recent:recent.sort((a,b)=>b.time-a.time)};
}

export function countdown(seconds) {
  const pad=n=>String(n).padStart(2,"0");
  return seconds>=3600?`${Math.floor(seconds/3600)}h ${pad(Math.floor(seconds/60)%60)}m ${pad(seconds%60)}s`:
    `${Math.floor(seconds/60)}m ${pad(seconds%60)}s`;
}

export function stationId(p,caption,live=false) {
  const [base,accent]=livery(p.airline);
  const id=identityCheck(p);
  const info=[p.airline,modelName(id.type)||id.type,p.registration,id.warning?"⚠ "+id.warning:"ID · "+id.confidence,p.origin && p.destination?p.origin+" → "+p.destination:p.route_match].filter(Boolean).join(" · ");
  if (live) {
    const values=[[p.alt,"ft MSL"],[p.speed,"kt"],[p.vertical,"ft/min"]]
      .filter(([value])=>Number.isFinite(value)).map(([value,unit])=>Math.round(value)+" "+unit);
    if (values.length) return captionMarkup(p,base,accent,[info,...values].filter(Boolean).join(" · "),caption);
  }
  return captionMarkup(p,base,accent,info,caption);
}

function captionMarkup(p,base,accent,info,caption) {
  return `<div class="tv-caption" style="--tail:${base};--stripe:${accent}">
    ${p.uncertain?"":thumbnail(identityCheck(p).type)}<b>${esc(p.name||p.callsign||p.id)}</b><span>${esc(info||"Aircraft details unavailable")}</span>
    <strong>${esc(caption)}</strong></div>`;
}

export function broadcast(card) {
  card.director.schedule=schedule(card);
  const mode=card.director.overlay||"Weather and clock";
  return `<section class="tv-info${card.director.break && card.director.quiet?" tv-intermission":""}">
    ${mode.includes("clock")?'<strong data-tv-clock></strong>':""}
    ${mode.startsWith("Weather")?'<b data-tv-wind></b>':""}
    <section class="tv-crawl" tabindex="0" aria-label="Upcoming flights in SAST"><span class="tv-ribbon"><span data-tv-ticker></span><span data-tv-copy aria-hidden="true"></span></span></section>
    <strong class="tv-inbound" data-tv-inbound></strong>
    <div class="tv-board" aria-label="Flight board in SAST"></div><div data-tv-next></div><span data-tv-recent></span></section>`;
}

export function tickBroadcast(card) {
  const box=card.shadowRoot.querySelector(".tv-info"),schedule=card.director?.schedule;
  if (!box || !schedule) return;
  const set=(key,text)=>{
    const node=box.querySelector("[data-tv-"+key+"]");
    if (node && node.textContent!==text) node.textContent=text;
  };
  const now=Date.now(), w=card.weather;
  set("clock",clock(now,true)+" SAST");
  const stale=!(now-Date.parse(w?.observed)<=5400000);
  set("wind",w?[card.icao,stale?"Last weather":"Weather",clock(w.observed),w.category||w.sky,
    num(w.temperature_c," °C"),"Wind "+(Number.isFinite(w.wind)?w.wind+"° ":"")+num(w.speed_kt," kt")].filter(Boolean).join(" · "):card.icao+" · Weather unavailable");
  const upcoming=schedule.next.filter(f=>f.time>now);
  const inbound=upcoming.find(f=>f.approach);
  set("inbound",inbound?"Next estimated arrival · "+inbound.name+" · "+countdown(Math.ceil((inbound.time-now)/1000)):"");
  const age=box.closest(".director-box").querySelector("[data-fix-age]");
  if (age) age.textContent=countdown(Math.max(0,Math.floor((now-Number(age.dataset.fixAge))/1000)))+" ago";
  const ticker=box.querySelector("[data-tv-ticker]");
  const rows=upcoming.slice(0,12).map(f=>`${f.label}  ${f.name}  ${clock(f.time)} SAST`);
  const recent=schedule.recent.filter(f=>f.time>now-10800000);
  if (rows.length<4) rows.push(...recent.slice(0,4).map(r=>"Recent "+r.label));
  set("ticker",rows.join("     ✈     ") || card.director.stats || "Awaiting schedule");
  if (ticker) {
    const ribbon=ticker.parentElement;
    set("copy",rows.length?ticker.textContent:"");
    ribbon.style.animationName=rows.length?"":"none";
    const duration=Math.max(20,rows.length*5);
    if (!ribbon.style.animationDelay) ribbon.style.animationDelay="-"+(Math.floor(now/1000)%duration)+"s";
    ribbon.style.animationDuration=duration+"s";
  }
  const board=box.querySelector(".tv-board");
  const lines=["ARR","DEP"].map(dir=>{
    const list=upcoming.filter(f=>f!==inbound && f.label.startsWith(dir));
    if (!list.length) return "";
    const slot=card.motion?.matches?0:Math.floor(now/7000)%list.length;
    const f=list[slot];
    return f.label+"   "+f.name+"   "+clock(f.time);
  }).filter(Boolean).join("\n");
  if (board && board.textContent!==lines) {
    board.textContent=lines;
    if (lines && !card.motion?.matches)
      board.animate([{opacity:.45,transform:"translateY(3px)"},{opacity:1,transform:"none"}],{duration:400});
  }
  const flights=upcoming.filter(f=>f!==inbound).slice(0,3);
  set("next",flights.length?flights.map(f=>{
    const s=Math.ceil((f.time-now)/1000);
    return `${f.label}  ${f.name}   ${countdown(s)}`;
  }).join("\n"):inbound?"":"Awaiting movement times");
  set("recent",recent.length?"Recent · "+recent[Math.floor(now/6000)%recent.length].label:"No recent reports");
}

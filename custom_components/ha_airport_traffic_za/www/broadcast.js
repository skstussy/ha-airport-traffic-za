// TV uses existing feed times only. A director rotation isn't an ETA.
import { clock, num } from "./ui.js";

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
    if (!p.approach || p.uncertain || p.maneuver) continue;
    const time=p.id===card.follow && card.director.eta || Date.parse(p.calculated_eta);
    const name=p.callsign||p.registration||p.id;
    if (!name || !(time>Date.now())) continue;
    const match=next.findIndex(f=>f.label.startsWith("ARR") && (f.name===name || p.id && p.id===f.id));
    if (match!==-1) next.splice(match,1);
    next.push({name,time,label:"ARR est."});
  }
  return {next:next.sort((a,b)=>a.time-b.time),recent:recent.sort((a,b)=>b.time-a.time)};
}

export function broadcast(card) {
  card.director.schedule=schedule(card);
  return '<section class="tv-info"><b data-tv-wind></b><div data-tv-next></div><span data-tv-recent></span></section>';
}

export function tickBroadcast(card) {
  const box=card.shadowRoot.querySelector(".tv-info"),schedule=card.director?.schedule;
  if (!box || !schedule) return;
  const set=(key,text)=>{
    const node=box.querySelector("[data-tv-"+key+"]");
    if (node.textContent!==text) node.textContent=text;
  };
  const now=Date.now(), w=card.weather;
  const stale=!(now-Date.parse(w?.observed)<=5400000);
  set("wind",w?[card.icao,stale?"Last weather":"Weather",clock(w.observed),w.category||w.sky,
    num(w.temperature_c," °C"),"Wind "+(Number.isFinite(w.wind)?w.wind+"° ":"")+num(w.speed_kt," kt")].filter(Boolean).join(" · "):card.icao+" · Weather unavailable");
  const flights=schedule.next.filter(f=>f.time>now).slice(0,3);
  set("next",flights.length?flights.map(f=>{
    const s=Math.ceil((f.time-now)/1000);
    return `${f.label}  ${f.name}   ${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
  }).join("\n"):"Awaiting movement times");
  const recent=schedule.recent.filter(f=>f.time>now-10800000);
  set("recent",recent.length?"Recent · "+recent[Math.floor(now/6000)%recent.length].label:"No recent reports");
}

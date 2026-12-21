import { clock, esc } from "./ui.js";

import { approachPlan } from "./landing.js";
import { modelName } from "./aircraft.js";
import { geometry } from "./approach.js";

function forecast(card,p) {
  if (!p || p.gap || p.maneuver || p.uncertain || !(p.speed>=55 && p.speed<=220)) return;
  const g=geometry(card,p);
  if (!(g.km>0 && g.km<=16 && Math.abs(g.offset)<=.4 && Math.abs(g.heading)<=10 &&
      p.vertical< -100 && g.height>0 && g.angle>=-5 && g.angle<=-1 &&
      Math.abs(g.deviation)<Math.max(180,42*g.km))) return;
  const plan=approachPlan(p,g.km);
  // Nominal touchdown 300 m past the threshold. A later observation
  // brackets the event but cannot identify the instant the wheels touched.
  const t=plan.eta+300*3600/(plan.target*1.852);
  if (t-p.time<=240000) return {t,margin:plan.margin};
}

// A transparent display ranking, never a calibrated probability or an event.
export function landingEvidence(card,c) {
  const confirmed=c.level==="Confirmed", probable=c.level==="Probable landing";
  if (!confirmed && !probable && c.level!=="Possible landing") return "";
  const p=c.inbound;
  let score=confirmed?100:probable?60:20;
  const clues=[];
  let eta="";
  if (p && card) {
    const g=geometry(card,p);
    const aligned=g.km>0 && g.km<=16 && Math.abs(g.offset)<=.4 && Math.abs(g.heading)<=10;
    const descent=p.vertical< -100 && g.height>0 && g.angle>=-5 && g.angle<=-1;
    if (p.paired) clues.push("successive descents");
    if (aligned) clues.push("aligned");
    if (descent) clues.push("descending");
    if (!confirmed) score+=clues.length*10;
    const estimate=forecast(card,p);
    const near=Number.isFinite(g.height) && Math.abs(g.height)<=200 && Math.abs(g.km)<=1 &&
      Math.abs(g.offset)<=.4 && Math.abs(g.heading)<=15;
    const earlier=near && p.paired && p.earlier?.runway_hint===p.runway_hint &&
      p.time>p.earlier?.time && p.time-p.earlier.time<=330000 && forecast(card,p.earlier);
    const prediction=earlier || estimate;
    if (prediction) {
      const {t,margin}=prediction;
      eta=" · Est. touchdown "+clock(t,true)+" SAST (±"+margin+"s)";
      const ground=confirmed && !earlier && c.time>p.time && c.time-p.time<=330000;
      if (earlier || ground) {
        const offset=Math.round(((earlier?p.time:c.time)-t)/1000);
        eta+=" · "+(earlier?"Near-field":"Ground")+" report "+Math.abs(offset)+"s "+
          (offset<0?"before":"after")+" estimate · Exact touchdown unknown";
      }
    }
  }
  return `<small>Landing evidence ${score}/100${clues.length?" · "+clues.join(", "):""}${eta}</small>`;
}

const group=c=>c.level==="Departure"?"Departures":c.level==="Confirmed"?"Landings":
  ["Possible landing","Probable landing"].includes(c.level)?"Unconfirmed landings":"Other approaches";
const review=(card,cases)=>cases.map(c=>`<button class="case-review" data-replay-at="${c.batch}" data-track="${esc(c.key)}" data-time="${c.time}">
    <b>▷ ${clock(c.time,true)} · ${esc(c.name)}${c.end?" · RWY "+esc(c.end):""}</b>
    <span>${esc([c.flight_number,c.booking_code,c.airline,c.type,c.registration].filter(Boolean).join(" · "))}</span>
    <span>${esc(c.level)} · ${esc(c.reason)}</span>${landingEvidence(card,c)}</button>`).join("");
export function movementLibrary(card,a,type,query="") {
  const normalize=s=>s.toLowerCase().replace(/[-\s]/g,"");
  const terms=query.trim().split(/\s+/).map(normalize);
  const cases=(a.cases||[]).filter(c=>{
    if (type!=="All movements" && group(c)!==type && c.level!==type) return false;
    const index=normalize([c.name,c.flight_number,c.booking_code,c.airline,c.registration,c.type,
      c.type && modelName(c.type),c.end && "RWY"+c.end].filter(Boolean).join("|"));
    return terms.every(word=>index.includes(word));
  });
  return `<section class="day-board"><strong>${type} · ${cases.length} · SAST</strong>
    <small>Latest 300 events per day. Select a sequence or inspect the closest radar scan.</small>
    <small>Evidence score, not probability · Possible 20, probable 60, +10 per clue, ground confirmation 100. Only confirmed landings count as arrivals.</small>
    ${review(card,cases)||"<small>No matching movements recorded.</small>"}</section>`;
}

// The bins count distinct aircraft per runway and hour, not touchdowns.
// A single aircraft may appear in several bins.
export function dailyOperations(a,card) {
  const rows=Object.entries(a.runway_hours||{}).sort();
  const peak=Math.max(1,...rows.flatMap(([,values])=>values));
  const ranking=(title,items)=> {
    const top=(items||[]).filter(([name])=>name!=="Unknown").slice(0,3);
    return top.length?`<small>${title} · ${top.map(([name,n])=>esc(name)+" ("+n+")").join(" · ")}</small>`:"";
  };
  const hours=Array.from({length:24},(_,i)=>String(i).padStart(2,"0"));
  const map=rows.map(([end,values])=>`<div class="rwy-grid"><b>${esc(end)}</b>${values.map((n,i)=>{
    const tip=`RWY ${esc(end)} · ${hours[i]}:00 SAST · ${n} aircraft`;
    return `<button title="${tip}" aria-label="${tip}" data-hour-index="${i}" style="--intensity:${n?(.25+.75*n/peak):.08}"></button>`;
  }).join("")}</div>`).join("");
  const recent=a.alignment;
  const cases=(a.cases||[]).slice(0,60);
  const hourly=(a.movements||[]).map(([arr,dep],i)=>arr+dep?
    `<button data-hour-index="${i}">${hours[i]}h · ↓ ${arr} ↑ ${dep}</button>`:"").join("");
  const evidence=review(card,cases);
  return `<section class="day-board">
    <strong>Landing evidence</strong>
    <div>${a.arrivals} confirmed · ${a.estimates?.["Probable landing"]||0} probable · ${a.possible||0} possible</div>
    <small>${a.departures} departures · Only confirmed landings count as arrivals.</small>
    ${recent?`<b>${Date.now()-recent.time<3600000?"Likely active":"Last supported"} · RWY ${esc(recent.end)}</b><small>Two aircraft aligned within an hour · ${clock(recent.time)} SAST · Estimated</small>`:""}
    ${a.possible || a.estimates?.["Probable landing"]?"<small>Ground coverage gap · Final track ended without a ground report. This does not confirm a landing.</small>":""}
    ${evidence?`<details><summary>Review operations · Latest ${cases.length}</summary><small>Play a clip or inspect the nearest recorded scan</small>${evidence}</details>`:""}
    ${hourly?`<details><summary>Hourly arrivals ↓ and departures ↑ · SAST</summary><div class="op-hours">${hourly}</div></details>`:""}
    ${ranking("Aircraft by visits",a.visits)}
    ${ranking("Airlines by aircraft",a.airlines)}
    ${map?`<b>Runway activity · SAST</b>
      <div class="rwy-grid"><span>RWY</span>${hours.map((h,i)=>`<span>${i%4?"":h}</span>`).join("")}</div>
      ${map}<small>Distinct aircraft on approach or moving on each estimated runway per hour. Brighter cells show more traffic (peak ${peak}). Tap an hour to set the replay range.</small>`:""}
    </section>`;
}

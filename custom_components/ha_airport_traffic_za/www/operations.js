import { esc } from "./ui.js";

// The bins count distinct aircraft per runway and hour, not touchdowns.
// A single aircraft may appear in several bins.
export function dailyOperations(a) {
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
  return `<section class="day-board">
    <strong>Landing evidence</strong>
    <div>${a.arrivals} confirmed · ${a.estimates?.["Probable landing"]||0} probable · ${a.possible||0} possible</div>
    <small>${a.departures} departures · Only confirmed landings count as arrivals.</small>
    ${ranking("Aircraft by visits",a.visits)}
    ${ranking("Airlines by aircraft",a.airlines)}
    ${map?`<b>Runway activity · SAST</b>
      <div class="rwy-grid"><span>RWY</span>${hours.map((h,i)=>`<span>${i%4?"":h}</span>`).join("")}</div>
      ${map}<small>Distinct aircraft on approach or moving on each estimated runway per hour. Brighter cells show more traffic (peak ${peak}). Tap an hour to set the replay range.</small>`:""}
    </section>`;
}

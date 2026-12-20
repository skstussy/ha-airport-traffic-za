// Session-only wall display. Selection uses the current radar snapshot and
// the same bounded, local track history as manual Follow.
import { favourite } from "./favourites.js";
import { applyArchiveTypes } from "./identification.js";
import { startFollow, stopFollow, indexFlights } from "./follow.js";
import { recordingMatches, strip } from "./runway-evidence.js";
import { pickHighlights } from "./director.js";
import { clock, esc } from "./ui.js";
import { finalLeg, continuation, runwayClips, rollStrip, animateStrips } from "./airport-motion.js";
import { aircraftIcon, identityCheck, phase } from "./tracking.js";

const priorities=["Balanced","Arrivals","Departures","Wide-bodies","Favourites"];
const durations=[12,22,45,90];
const settingsKey=card=>JSON.stringify(["airport-director",card._hass.user?.id,card.icao]);
function preferences(card) {
  let saved;
  try {saved=JSON.parse(localStorage.getItem(settingsKey(card)));} catch {}
  return {priority:priorities.includes(saved?.priority)?saved.priority:priorities[0],
    seconds:durations.includes(saved?.seconds)?saved.seconds:22,idle:saved?.idle===true};
}

export function directorSettings(card) {
  const d=card.director;
  if (!d) return;
  const dialog=document.createElement("dialog");
  dialog.className="alerts director-dialog";
  dialog.setAttribute("aria-label","Director settings");
  const options=(values,selected)=>values.map(v=>`<option ${v===selected?"selected":""}>${v}</option>`).join("");
  dialog.innerHTML=`<div class="alert-top"><strong>Airport director</strong><button class="dismiss" aria-label="Close">×</button></div>
    <form class="clips-body">
      <label>Priority<select name="priority">${options(priorities,d.priority)}</select></label>
      <label>Seconds per flight<select name="seconds">${options(durations,d.seconds)}</select></label>
      <label><input name="idle" type="checkbox" ${d.idle?"checked":""}> Show recorded highlights during quiet periods</label>
      <small>Final approaches stay in view until the next report. Live traffic takes precedence over highlights. Preferences stay in this browser.</small>
      <div class="clip-filters"><button class="watch">Apply</button></div>
    </form>`;
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.querySelector("form").onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const prefs={priority:data.get("priority"),seconds:Number(data.get("seconds")),idle:data.has("idle")};
    Object.assign(d,prefs,{until:0,reselect:true});
    try {localStorage.setItem(settingsKey(card),JSON.stringify(prefs));} catch {}
    dialog.close();
  };
  dialog.onclose=()=>{dialog.remove();card.render();};
  card.shadowRoot.append(dialog);
  dialog.showModal();
}

// Fetch a bounded set of local scans once per radar update. No additional
// feed calls. The inset is independent of the live selection and replay state.
async function loadReel(card,d) {
  const stamp=card.data.updated;
  if (!card._hass.callWS || d.loaded===stamp && "loaded" in d) return;
  d.loaded=stamp;
  const icao=card.icao,day=new Date(Date.now()+7200000).toISOString().slice(0,10);
  d.note="Checking today’s recordings";
  try {
    const {frames}=await card._hass.callWS({type:"ha_airport_traffic_za/history",
      icao,source:card.preview?.source||icao,day,from_minute:0,until_minute:1440});
    if (card.director!==d || card.icao!==icao || d.loaded!==stamp) return;
    const snapshots=frames||[];
    for (const frame of snapshots) for (const p of frame.planes) applyArchiveTypes(card,[p]);
    const archive={icao,data:card.data,session:{tracks:indexFlights(snapshots)}};
    archive.session.matches=recordingMatches(archive,snapshots);
    const clips=runwayClips(archive,snapshots);
    d.reel=pickHighlights(card,clips).filter(c=>!identityCheck(c.p).warning);
    d.note=d.reel.length?"":"No supported clips today";
  } catch {d.note="Local replay unavailable";}
  if (card.isConnected && card.director===d && !card.session && d.idle) {
    d.until=0;
    card.render();
  }
}

export function directorBadge(card) {
  const d=card.director;
  if (!d) return "";
  const c=d.show;
  return `<div class="director-box">
    <button class="director-status" data-action="live-director" title="Stop automatic airport director">■ Director · ${d.reason}</button>
    <button data-action="director-options" aria-label="Director settings" title="Priority, duration and quiet highlights">⚙</button>
    <small>${esc(d.line)}${d.eta?` · Est. arrival <span data-touchdown="${d.eta}">${clock(d.eta,true)}</span>`:""}</small>
    ${c?`<div class="quiet-reel"><small>Recorded highlight · ${clock(c.p.time,true)} SAST</small>${rollStrip([c],card)}</div>`:""}
  </div>`;
}

export function animateDirector(card) {
  const d=card.director;
  const shot=JSON.stringify([card.follow,d.reason]);
  if (shot!==d.shot && !card.motion.matches) {
    card.shadowRoot.querySelector(".map")?.animate([{opacity:.72},{opacity:1}],{duration:380,easing:"ease-out"});
  }
  d.shot=shot;
  const el=card.shadowRoot.querySelector(".quiet-reel");
  if (el && !card.motion.matches) animateStrips(el,{duration:7600,delay:Math.min(0,card.director.until-Date.now()-7600),fill:"both"});
}

export function toggleDirector(card) {
  stopFollow(card);
  card.director=card.director?null:{...preferences(card),until:0};
  card.view=[0,0];
  card.zoom=card.options.zoom || 1;
  card.panelPositions=null;
  card.query="";
  card.filter=card.category="all";
  card.tab="traffic";
  card.mode="live";
  card.render();
}

function rank(card,p,now) {
  const age=now-Date.parse(p.observed);
  if (!p.id || p.ground || p.maneuver || p.uncertain || identityCheck(p).warning ||
      ![p.east_km,p.north_km,p.altitude_ft].every(Number.isFinite) ||
      !(age>=-10000 && age<((card.data.radar_interval_seconds||210)+150)*1000)) return;
  const final=p.approach==="final";
  const outbound=p.airport_event==="departure" || /taking off|initial climb/i.test(phase(p));
  if (!p.approach && !outbound) return;
  const star=favourite(card,p);
  const heavy=["Wide-body","Freighter"].includes(aircraftIcon(p.aircraft_type)[0]);
  const distance=Math.hypot(p.east_km,p.north_km);
  const score=(final?100:0)+(star?40:0)+(heavy?20:0)+(p.approach?5:0)-Math.min(15,distance);
  const prefer=card.director.priority;
  const priority=prefer==="Arrivals"?p.approach:prefer==="Departures"?outbound:
    prefer==="Wide-bodies"?heavy:prefer==="Favourites"?star:false;
  return {p,score:score+(priority?45:0),final,outbound,reason:(star?"★ ":"")+(heavy?"Heavy · ":"")+
    (final?"Final":outbound?"Departure":"Approach")};
}

export function directLive(card) {
  const d=card.director;
  if (!d) return;
  if (card.replay || card.session?.archived) {card.director=null;return;}
  const now=Date.now();
  if (card.online && card.lost && continuation(card) && now<card.landingStart+11000) {
    d.reason="Possible landing · Illustrated";
    d.eta=null;
    d.line="Last fix retained · Unconfirmed";
    d.until=card.landingStart+11000;
    return;
  }
  const list=card.online?card.planes.map(p=>rank(card,p,now)).filter(Boolean)
    .sort((a,b)=>b.score-a.score):[];
  const current=list.find(c=>c.p.id===card.follow);
  let next=list[0];
  const stay=current && (current.final || !next.final && !d.reselect && now<d.until);
  if (stay) next=current;
  else if (current && !next.final && !d.reselect) next=list[(list.indexOf(current)+1)%list.length];
  d.reselect=false;
  d.show=null;
  d.eta=null;
  d.reason=next?.reason || "Airport overview";
  if (!next) {
    if (card.session) stopFollow(card);
    card.view=[0,0];
    card.zoom=1;
    card.selected=null;
    d.line=!card.online?"Waiting for radar":card.planes.length?"Waiting for a reliable approach or departure":"No aircraft in range";
    if (d.idle && card.online) {
      loadReel(card,d);
      if (d.reel?.length) {
        if (!d.quiet || now>=d.until) {
          d.index=((d.index??-1)+1)%d.reel.length;
          d.until=now+8000;
        }
        d.show=d.reel[d.index];
      } else d.line+=" · "+(d.note||"No local history");
    }
    d.quiet=true;
    if (!d.show) d.until=now+22000;
    return;
  }
  d.quiet=false;
  const i=list.indexOf(next);
  const order=[...list.slice(i+1),...list.slice(0,i)];
  d.line=order.length?"Next · "+order.slice(0,3).map(({p})=>p.callsign||p.registration||p.id).join(" › "):
    next.final?"Holding final":"Watching for next flight";
  const eta=Date.parse(next.p.calculated_eta);
  if (Number.isFinite(eta) && next.p.approach) d.eta=eta;
  if (!stay || d.until<=now) d.until=now+d.seconds*1000;
  if (current!==next) {
    stopFollow(card);
    startFollow(card,next.p.id);
    if (card.session) card.session.continueLanding=true;
  }
  if (!d.eta && next.p.approach) d.eta=finalLeg(card)?.eta;
  if (next.outbound && card.session?.auto && card.options.runways) {
    const axis=strip(card,next.p.runway_hint);
    if (axis) {
      const start=axis.at(0),x=next.p.east_km,y=next.p.north_km;
      card.view=[(x+start.x)/2,(y+start.y)/2];
      card.zoom=Math.max(1,Math.min(8,card.data.radius_km/Math.max(4,.68*Math.hypot(x-start.x,y-start.y))));
    }
  }

}

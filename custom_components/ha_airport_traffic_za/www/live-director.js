import { airborneScenes, rotation, supported } from "./scenes.js";
import { traceCurve } from "./landing.js";
import { airScene, helicopter, rotorAt } from "./rotor.js";
import { broadcast, tickBroadcast, stationId } from "./broadcast.js";
import { landingStatus, approachPlan, flightCurve } from "./landing.js";
const programs=["Automatic","Live only","Highlights only","Arrivals only","Departures only","Helicopters only","Wide-bodies","Business jets","Light aircraft","Turboprops"];
const rotorOnly=d=>d.tv && d.program==="Helicopters only";
function programmeMatch(d,p) {
  if (!d.tv) return true;
  const groups={"Wide-bodies":["Wide-body"],"Business jets":["Business jet"],
    "Light aircraft":["Light aircraft"],"Turboprops":["Turboprop","Twin turboprop"],
    "Helicopters only":["Helicopter"]};
  const families=groups[d.program];
  if (!families) return true;
  const type=p && !p.uncertain && identityCheck(p).type;
  return !!type && families.includes(aircraftIcon(type)[0]);
}
function eligible(d,outbound) {
  return !d.tv || (d.program!=="Arrivals only" || !outbound) && (d.program!=="Departures only" || outbound);
}

export function clipLength(d,clip) {
  const leg=clip?.leg;
  const extra=leg?.climb?3:leg?.fixes>1?Math.min(6,leg.fixes*2):0;
  return 1000*((d.clipSeconds||8)+extra+(leg?.taxi?3:leg?.exit?2:0));
}

// Wall time drives both views. Keep a brief hold at the final pose.
const duration=d=>(clipLength(d,d.show)-400)/(d.speed||1);
function progress(d,now=Date.now()) {
  return d.pausedAt??Math.max(0,Math.min(1,1-(d.until-400-now)/duration(d)));
}
function playAt(d,u,paused) {
  d.pausedAt=paused?u:null;
  d.until=paused?Infinity:Date.now()+400+(1-u)*duration(d);
}
export function stepTV(card,step) {
  const d=card.director;
  if (d.quiet && d.reel?.length) {
    if (step) d.viewAngle=((d.viewAngle||0)+step+3)%3;
    d.index=(d.index+step+d.reel.length)%d.reel.length;
    d.show=d.reel[d.index];
    d.break=false;
    d.played=1;
    playAt(d,0,false);
  } else d.step=step;
  card.render();
}

export function tvControl(card,action,value) {
  const d=card.director;
  if (!d?.tv || !d.show) return;
  let u=progress(d),paused=d.pausedAt!=null;
  if (action==="tv-pause") {
    paused=!paused;
    if (!paused && u===1) u=0;
  } else if (action==="tv-rewind") u=Math.max(0,u-2000/(clipLength(d,d.show)-400));
  else if (action==="tv-speed") d.speed=({1:.5,.5:.25,.25:1})[d.speed||1];
  else if (action==="tv-seek") {u=value;paused=true;}
  playAt(d,u,paused);
  if (action!=="tv-seek") return card.render();
  // Keep the input attached during pointer capture and preserve camera offsets.
  for (const a of d.animations||[]) {
    a.pause();
    a.currentTime=(u-d.startFraction)*duration(d);
  }
  tickTransport(card);
}

export function tickTransport(card) {
  const d=card.director,c=d?.show;
  if (!d?.tv || !c) return;
  const u=progress(d),root=card.shadowRoot,rail=root.querySelector("[data-tv-seek]");
  if (!rail) return;
  const span=c.spanMs||((c.leg?.model?.seconds||8)*1000);
  const stamp=c.p.time+(u-(c.p.ground || c.airborne || c.rotor || c.takeoff?1:0))*span;
  const time=clock(stamp,true)+" SAST";
  const label="Simulated · "+time+" · "+Math.round(100*u)+"%";
  if (!card.scrubbing) rail.value=u*1000;
  rail.setAttribute("aria-valuetext",label);
  root.querySelector("[data-tv-elapsed]").textContent=label;
  const caption=root.querySelector("[data-tv-stamp]");
  if (caption) caption.textContent="Illustrated track · "+time;
}

function transport(d) {
  return `<div class="tv-player">
    <button data-action="tv-pause">${d.pausedAt==null?"Pause":"Resume"}</button>
    <button data-action="tv-rewind" title="Rewind two seconds">−2s</button>
    <button data-action="tv-speed" title="Cycle playback speed">${d.speed||1}×</button>
    <output data-tv-elapsed></output>
    <input type="range" aria-label="Airport TV progress" data-tv-seek min="0" max="1000" value="${Math.round(1000*progress(d))}">
  </div>`;
}

function refreshReel(card,d) {
  if (d.library) return;
  d.reelMode=d.tv?d.program:"Director";
  const cutoff=Date.now()-86400000;
  const pool=d.clips.filter(c=>c.p.time>=cutoff && programmeMatch(d,c.p) && eligible(d,c.takeoff) && (!rotorOnly(d) || c.rotor) && !identityCheck(c.p).warning);
  const prefer=d.priority==="Helicopters";
  const flights=d.tv && !["Arrivals only","Departures only"].includes(d.program)?
    (d.flights||[]).filter(c=>c.p.time>=cutoff && programmeMatch(d,c.p) && c.kind!=="Cruise" && (!rotorOnly(d) || c.rotor)):[];
  const moves=rotorOnly(d)?pool.filter(supported):prefer?pickHighlights(card,pool.filter(c=>c.rotor)).concat(
    pickHighlights(card,pool.filter(c=>!c.rotor))):pickHighlights(card,pool);
  d.reel=d.tv?rotation(moves,flights,prefer):moves.slice(0,10);
  d.index=-1;
  d.played=0;
  d.note=d.reel.length?"":"No supported clips in 24h";
}

function previews(d) {
  if (!highlights(d) || !d.tv || !d.quiet || d.inspect || !d.reel?.length) return "";
  const list=[];
  for (let step=1;step<=Math.min(3,d.reel.length-(d.show?1:0));step++) {
    const c=d.reel[(d.index+step)%d.reel.length];
    list.push([c.rotor || c.airborne?"":c.takeoff?"↗":"↘",c.p.name||c.p.registration||c.p.id,c.p.type,c.rotor || c.airborne?c.kind:"RWY "+c.end].filter(Boolean).join(" "));
  }
  return list.length?`<small class="tv-queue">Up next · ${esc(list.join("  ›  "))}</small>`:"";
}

const highlights=d=>d.tv?d.program!=="Live only":d.idle;
const recorded=d=>d.tv && d.program==="Highlights only";
// Session-only wall display. Selection uses the current radar snapshot and
// the same bounded, local track history as manual Follow.
import { favourite } from "./favourites.js";
import { applyArchiveTypes } from "./identification.js";
import { armDirectorScan, startFollow, stopFollow, indexFlights } from "./follow.js";
import { recordingMatches, strip } from "./runway-evidence.js";
import { pickHighlights } from "./director.js";
import { modelName } from "./aircraft.js";
import { clock, esc } from "./ui.js";
import { finalLeg, continuation, runwayClips, rollStrip, animateStrips } from "./airport-motion.js";
import { aircraftIcon, identityCheck, phase } from "./tracking.js";

const priorities=["Balanced","Arrivals","Departures","Wide-bodies","Favourites","Helicopters"];
const durations=[12,22,45,90];
const layouts=["Split","Runway focus","Radar focus","Flight theatre","Cinema"];
const cameras=["Auto","Side","Runway end","Approach"];
const lengths=[8,12,20,30];
const overlays=["Weather and clock","Weather only","Show clock","Hidden"];
const settingsKey=card=>JSON.stringify(["airport-director",card._hass.user?.id,card.icao]);
function preferences(card) {
  let saved;
  try {saved=JSON.parse(localStorage.getItem(settingsKey(card)));} catch {}
  return {camera:cameras.includes(saved?.camera)?saved.camera:"Auto",clipSeconds:lengths.includes(saved?.clipSeconds)?saved.clipSeconds:8,
    layout:layouts.includes(saved?.layout)?saved.layout:layouts[0],overlay:overlays.includes(saved?.overlay)?saved.overlay:overlays[0],priority:priorities.includes(saved?.priority)?saved.priority:priorities[0],
    seconds:durations.includes(saved?.seconds)?saved.seconds:22,program:programs.includes(saved?.program)?saved.program:saved?.idle===false?"Live only":"Automatic",idle:saved?.idle===true,early:saved?.early===true};
}

export function cycleLayout(card) {
  const d=card.director;
  d.layout=layouts[(layouts.indexOf(d.layout)+1)%layouts.length];
  card.render();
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
      <label>Airport TV programme<select name="program">${options(programs,d.program)}</select></label>
      <label>Airport TV layout<select name="layout">${options(layouts,d.layout)}</select></label>
      <label>TV camera<select name="camera">${options(cameras,d.camera)}</select></label>
      <label>Base highlight seconds<select name="clipSeconds">${options(lengths,d.clipSeconds)}</select></label>
      <label>Airport TV overlay<select name="overlay">${options(overlays,d.overlay)}</select></label>
      <label><input name="idle" type="checkbox" ${d.idle?"checked":""}> Director outside TV · Quiet highlights</label>
      ${card._hass.user?.is_admin && card.data.radar_interval_seconds===210 && card.data.free_airports===1 && card.data.radar_daily_limit===500?`<label><input name="early" type="checkbox" ${d.early?"checked":""}> Early scans on reliable descents · up to 3 per selection, spare free quota only</label>`:""}
      <small>Tap an aircraft to inspect it for 30 seconds. Final approaches expire shortly after the estimated landing. Auto switches cameras during each flight. Longer approaches, climbs and taxi sequences get extra time. Arrivals only and Departures only filter live and recorded traffic. Aircraft programmes filter both live and recorded scenes. Flight theatre floats the radar over the film. Automatic TV returns to live traffic as soon as a reliable flight appears. Preferences stay in this browser.</small>
      <div class="clip-filters"><button class="watch">Apply</button></div>
    </form>`;
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.querySelector("form").onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const prefs={clipSeconds:Number(data.get("clipSeconds")),camera:data.get("camera"),program:data.get("program"),layout:data.get("layout"),overlay:data.get("overlay"),priority:data.get("priority"),seconds:Number(data.get("seconds")),idle:data.has("idle"),early:data.has("early")};
    d.resume=null;
    d.pausedAt=null;
    Object.assign(d,prefs,{break:false,until:0,reselect:true,holdScans:false});
    if (d.clips) refreshReel(card,d);
    if ((!d.early || recorded(d)) && card.boost?.automatic) card.boost=null;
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
  const icao=card.icao,now=Date.now(),local=now+7200000;
  d.note="Checking the last 24 hours";
  try {
    const parts=await Promise.allSettled([0,1].map(back=>card._hass.callWS({
      type:"ha_airport_traffic_za/history",icao,source:card.preview?.source||icao,
      day:new Date(local-back*86400000).toISOString().slice(0,10),
      from_minute:back?Math.floor(local%86400000/60000):0,until_minute:1440})));
    if (card.director!==d || card.icao!==icao || d.loaded!==stamp) return;
    if (parts.every(p=>p.status==="rejected")) throw Error();
    const byTime=new Map();
    for (const part of parts) for (const frame of part.value?.frames||[])
      if (frame.time>=now-86400000 && frame.time<=now) byTime.set(frame.time,frame);
    const snapshots=[...byTime.values()].sort((a,b)=>a.time-b.time);
    for (let i=1;i<snapshots.length;i++)
      if (snapshots[i].time-snapshots[i-1].time>((card.data.radar_interval_seconds||210)+120)*1000) snapshots[i].gap=true;
    for (const frame of snapshots) for (const p of frame.planes) applyArchiveTypes(card,[p]);
    const archive={icao,data:card.data,session:{tracks:indexFlights(snapshots)}};
    archive.session.matches=recordingMatches(archive,snapshots);
    const clips=runwayClips(archive,snapshots);
    const current=d.show || d.resume?.clip || (d.break && d.reel?.[d.index]);
    d.clips=clips;
    d.flights=airborneScenes(archive,archive.session.tracks);
    const played=d.played;
    refreshReel(card,d);
    const index=current?d.reel.findIndex(c=>c.p.id===current.p.id && c.p.time===current.p.time && c.kind===current.kind):-1;
    if (index>=0) {d.index=index;d.played=played;}
    else if (d.quiet) {d.until=0;d.break=false;}
    const count=(n,unit)=>n+" "+unit+(n===1?"":"s");
    const probable=clips.filter(c=>c.kind==="Probable landing").length;
    const possible=clips.filter(c=>c.kind==="Possible landing").length;
    d.stats=`Last 24h · ${count(snapshots.length,"scan")} · ${count(clips.filter(c=>c.takeoff && (!c.rotor || c.rotor==="out")).length,"departure")} · ${count(clips.filter(c=>c.kind==="Landing" || c.rotor==="in").length,"observed arrival")} · ${probable} probable · ${possible} possible${parts.some(p=>p.status==="rejected")?" · Partial history":""}`;
  } catch {
    if (card.director!==d || d.loaded!==stamp) return;
    if (d.reel?.length) return;
    d.clips=[];d.flights=[];d.reel=[];d.stats="";d.note="Local replay unavailable";
  }
  if (card.isConnected && card.director===d && !card.session && highlights(d)) {
    card.render();
  }
}

function flightLine(card,p) {
  if (!p) return "";
  const id=identityCheck(p);
  const info=[p.callsign||p.id,p.airline,p.registration,id.warning?"⚠ "+id.warning:modelName(id.type)||id.type];
  const key=p.approach?"arrivals":"departures";
  const rows=(card.timing?.[key]||[]).filter(f=>f.id===p.id && !f.cancelled &&
    (!f.registration || p.registration===f.registration) && (!f.callsign || p.callsign===f.callsign) &&
    Math.abs(Date.parse(f.time)-Date.parse(p.observed))<1800000);
  const match=rows.length===1?rows[0]:null;
  const from=p.origin || match?.origin, to=p.destination || match?.destination;
  card.director.route=from && to?from+" → "+to:from?"From "+from:to?"To "+to:"";
  if (from && to) info.push(from+" → "+to);
  else if (from || to) info.push(from?"From "+from:"To "+to);
  for (const [n,unit] of [[p.altitude_ft,"ft MSL"],[p.speed_kt,"kt"],[p.vertical_fpm,"ft/min"]])
    if (Number.isFinite(n)) info.push(Math.round(n)+" "+unit);
  return info.filter(Boolean).join(" · ");
}

export function inspectAircraft(card,id) {
  const d=card.director;
  if (!d || card.session?.archived) return;
  stopFollow(card);
  d.inspect=id;
  d.until=Date.now()+30000;
  d.show=null;
  d.eta=null;
  card.view=[0,0];
  card.zoom=1;
  card.selected=id;
}

export function directorBadge(card) {
  const d=card.director;
  if (!d) return "";
  const c=d.show, run=card.landing, fix=card.session?.points.at(-1);
  const ended=run?.active && Date.now()>=run.start+run.duration+1500;
  const onFinal=run && !ended;
  const elapsed=d.eta && Date.now()>=d.eta;
  const canStep=d.quiet?d.reel?.length>1:d.more;
  const reason=c?`${c.p.name||c.p.registration||c.p.id} · ${d.index+1}/${d.reel.length} · ${c.kind}`:ended?"Last report · Landing unconfirmed":d.reason;
  const track=card.session?.points;
  const previous=track?.at(-2);
  const heli=helicopter(fix) && !card.lost && (rotorAt(card,track,track.length-2) ||
    (rotorOnly(d) && previous && !fix.ground && airScene(previous,fix,flightCurve(previous,fix,track.at(-3)))));
  const takeoff=!helicopter(fix) && !onFinal && (d.departureFix!==fix || Date.now()<d.departureStart+9600) && !card.lost && fix?.event==="departure" && fix.runway_hint && !fix.uncertain && !fix.ground && !fix.gap;
  const rotor=(d.departureFix!==fix || Date.now()<d.departureStart+9600) && heli;
  const stage=d.tv && (c || rotor || (onFinal?{...run.leg,kind:"Estimated landing"}:
    takeoff?{p:fix,end:fix.runway_hint,takeoff:true,kind:"Illustrated takeoff"}:null));
  const title=c?"Recorded highlight · Report "+new Date(c.p.time+7200000).toISOString().slice(5,10)+" · "+clock(c.p.time,true)+" SAST":rotor?"Helicopter illustration":takeoff?"Departure illustration":"Estimated final · Unconfirmed";
  return `<div class="director-box" data-broadcast="${d.layout}" data-theatre="${!!(d.tv && stage && !d.clean && d.layout==="Flight theatre")}" data-clean="${!!(d.clean && d.tv && stage)}">
    <button class="director-status" data-action="live-director" title="Stop automatic airport director">■ Director · ${esc(reason)}</button>
    ${d.library?'<button data-action="scene-return">Back to results</button>':'<button data-action="director-options" aria-label="Director settings" title="Priority, duration and quiet highlights">⚙</button>'}
    <button data-action="airport-tv" aria-pressed="${!!d.tv}" aria-label="Airport TV">${d.tv?"Exit TV":"TV"}</button>
    ${d.tv?`<button data-action="tv-layout" title="Cycle TV layout">${d.layout} ↻</button>
      ${stage?`<button data-action="tv-clean" aria-pressed="${!!d.clean}">${d.clean?"Show controls":"Clean view"}</button>`:""}`:""}
    ${d.tv && !d.clean?`<button data-action="tv-theatre" aria-pressed="${d.layout==="Flight theatre"}" title="Fullscreen film with inset radar">${d.layout==="Flight theatre"?"Restore layout":"Flight theatre"}</button>`:""}
    ${previews(d)}
    ${d.tv && !d.inspect && (c || d.break || card.session)?`<div class="tv-transport">
      <button data-action="tv-previous" ${!canStep?"disabled":""}>‹ Previous</button>
      <button data-action="tv-restart" ${!d.quiet?"disabled":""}>Replay clip</button>
      <button data-action="tv-next" ${!canStep?"disabled":""}>Next ›</button>
      ${c?`<button data-action="tv-map" aria-pressed="${!d.liveMap}" title="Switch between recorded track and live traffic">${d.liveMap?"Live radar":"Replay map"} ↻</button>`:""}
      <span>${d.program}</span></div>`:""}
    ${d.tv && c?transport(d):""}
    ${d.resume?`<small>After live · ${esc(d.resume.clip.p.name||d.resume.clip.p.id)} · ${Math.round(d.resume.u*100)}%${d.resume.paused?" · Paused":""}</small>`:""}
    ${d.inspect?'<button data-action="resume-director">Resume</button>':""}
    ${d.tv && card.session?`<small>${card.lost?"Signal lost":"Observed"} · ${clock(fix.time,true)} SAST · <span data-fix-age="${fix.time}"></span></small>`:""}
    ${d.flight && (!d.tv || !fix)?`<small class="director-flight">${esc(d.flight)}</small>`:""}
    <small>${ended?"":esc(d.line)}${!d.tv && d.eta && !elapsed && !ended?` · Est. arrival <span data-touchdown="${d.eta}">${clock(d.eta,true)}</span>`:""}</small>
    ${d.tv?landingStatus(card):""}
    ${d.tv && fix && !stage?stationId({...fix,route_match:d.route},ended || card.lost?"Last radar fix · "+clock(fix.time,true):"Live radar · "+reason,true):""}
    ${d.tv?broadcast(card):""}
    ${d.early && card.boost?.automatic?'<small data-boost-state>Early scans · Checking quota</small>':""}
    ${stage?`<div class="tv-stage ${c?"quiet-reel":takeoff || rotor?"tv-departure":"tv-final"}">
      ${stationId(c?stage.p:{...(rotor?fix:stage.p),route_match:d.route},title,!c)}${rollStrip([stage],card)}</div>`:
      c?`<div class="quiet-reel"><small>Recorded highlight · ${clock(c.p.time,true)} SAST</small>${rollStrip([c],card)}</div>`:""}
  </div>`;
}

// The inset uses the regular basemap projection, but never a live target
// or live weather. A common negative delay preserves progress on rerender.
function frameClip(card,c) {
  const xy=(c.leg||c).steps.map(row=>row[1]);
  const mid=k=>(Math.min(...xy.map(p=>p[k]))+Math.max(...xy.map(p=>p[k])))/2;
  const x=mid("x"),y=mid("y");
  card.view=[x,y];
  const radius=Math.max(1,...xy.map(p=>1.2*Math.hypot(p.x-x,p.y-y)));
  card.zoom=Math.max(1,Math.min(8,card.data.radius_km/radius));
}

export function tvTrack(card,scale) {
  const c=card.director.show,steps=(c.leg||c).steps;
  const xy=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
  const [x,y]=xy(steps[0][1]);
  const angle=steps[0][3]??c.leg?.angle??c.p.track??0;
  const label=String(c.p.name||c.p.id).slice(0,16),mini=["Cinema","Flight theatre"].includes(card.director.layout);
  const width=Math.max(mini?126:80,label.length*(mini?18:12)+18);
  return `<defs><clipPath id="scope"><circle cx="300" cy="250" r="224"/></clipPath></defs>
    <g pointer-events="none" class="tv-track">
      <polyline points="${steps.map(([,p])=>xy(p)).join(" ")}" fill="none" stroke="#ffe4a7" stroke-dasharray="4 5" stroke-width="2"/>
      <g class="tv-marker" transform="translate(${x} ${y})" fill="#ffd28a" stroke="#071628" stroke-width="1.3">
        <path d="${aircraftIcon(identityCheck(c.p).type)[2]}" transform="rotate(${angle}) scale(${mini?1.45:1})"/>
        <g class="tv-registration" stroke="none" transform="translate(0 ${y<95?76:0})">
          <rect x="${-width/2}" y="${mini?-59:-52}" width="${width}" height="${mini?36:28}" rx="6" fill="#10243b"/>
          <text y="-32" fill="#fff" font-size="${mini?29:19}" text-anchor="middle">${esc(label)}</text>
        </g>
      </g>
      <rect x="${mini?52:124}" y="2" width="${mini?496:352}" height="${mini?36:28}" rx="8" fill="#10243b"/>
      <text data-tv-stamp x="300" y="${mini?28:22}" text-anchor="middle" fill="#ffd28a" font-size="${mini?25:18}">Illustrated track · ${clock(c.p.time,true)} SAST</text>
    </g>`;
}

function animateTrack(card,opts) {
  const marker=card.shadowRoot.querySelector(".tv-marker");
  if (!marker) return;
  const c=card.director.show,leg=c.leg||c,scale=224*card.zoom/card.data.radius_km;
  const xy=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
  traceCurve(marker,leg.steps,xy,opts);
  marker.animate(leg.steps.map(([offset,p])=>({offset,transform:`translate(${xy(p).join("px,")}px)`})),opts);
  // Flip the callsign beneath the marker near the top of the map.
  marker.lastElementChild.animate(leg.steps.map(([offset,p])=>({
    offset,transform:`translateY(${xy(p)[1]<95?76:0}px)`,easing:"steps(1,end)"
  })),opts);
  let last=leg.angle??c.p.track??0;
  marker.firstElementChild.animate(leg.steps.map(([offset,,,track])=>{
    if (Number.isFinite(track)) last+=((track-last)%360+540)%360-180;
    return {offset,transform:`rotate(${last}deg)`};
  }),opts);
}

export function animateDirector(card) {
  const d=card.director;
  const box=card.shadowRoot.querySelector(".director-box");
  if (box) box.closest(".plot").parentElement.style.setProperty("--director-bottom",box.offsetTop+box.offsetHeight+8+"px");
  d.animations=null;
  if (d.tv) {tickBroadcast(card);tickTransport(card);}
  const shot=JSON.stringify([card.follow,d.reason,d.inspect,d.tv,card.landing?.active,d.show?.index,d.show?.p.id,d.show?.p.time,d.show?.kind]);
  if (shot!==d.shot && !card.motion.matches) {
    card.shadowRoot.querySelector(".map")?.animate([{opacity:.72,scale:d.tv && !box?.querySelector(".tv-stage")?(card.session?".95":"1.06"):"1"},{opacity:1,scale:"1"}],{duration:d.tv?850:380,easing:"ease-out"});
  }
  if (shot!==d.shot && d.tv && !card.motion.matches) {
    box?.querySelector(".tv-caption")?.animate([{opacity:.95,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:450,easing:"ease-out"});
  }
  if (d.tv && (d.show || card.session) && shot!==d.shot && !card.motion.matches)
    box?.querySelector(".tv-stage")?.animate([{opacity:.82,filter:"brightness(.72)"},{opacity:1,filter:"brightness(1)"}],{duration:360,easing:"ease-out"});
  d.shot=shot;
  const out=box?.querySelector(".tv-departure"),fix=card.session?.points.at(-1);
  if (out) {
    if (d.departureFix!==fix) {d.departureFix=fix;d.departureStart=Date.now();}
    d.departureDue=d.departureStart+9600;
    if (!card.motion.matches) animateStrips(out,{duration:9600,delay:d.departureStart-Date.now(),fill:"both"});
  }
  if (card.motion.matches) return;
  const f=box?.querySelector(".tv-final"),run=card.landing;
  if (f && run && !run.active) {
    // Approach occupies the first 39% of the illustration. The landing
    // clock takes over at the same pose when the threshold is reached.
    animateStrips(f,{duration:(run.leg.eta-run.leg.p.time)/.39,
      delay:run.leg.p.time-Date.now(),fill:"both"});
  }
  const el=card.shadowRoot.querySelector(".quiet-reel");
  if (el && d.show) {
    d.startFraction=progress(d);
    const opts={duration:duration(d),delay:-d.startFraction*duration(d),fill:"both"};
    animateStrips(el,opts);
    animateTrack(card,opts);
    const track=card.shadowRoot.querySelector(".tv-track");
    d.animations=[...el.getAnimations({subtree:true}),...(track?.getAnimations({subtree:true})||[])];
    if (d.pausedAt!=null) for (const a of d.animations) {a.pause();a.currentTime=0;}
  }
}

export function playLibrary(card,items,filters) {
  stopFollow(card);
  card.director={...preferences(card),tv:true,library:filters,program:"Highlights only",
    reel:items,index:-1,played:0,until:0,early:false};
  card.query="";
  card.filter=card.category="all";
  card.mode="live";
  card.tab="traffic";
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

function rank(card,p,now,counts) {
  if (!programmeMatch(card.director,p)) return;
  const age=now-Date.parse(p.observed);
  if (!p.id || p.ground || p.maneuver || p.uncertain || identityCheck(p).warning ||
      ![p.east_km,p.north_km,p.altitude_ft].every(Number.isFinite) ||
      !(age>=-10000 && age<((card.data.radar_interval_seconds||210)+150)*1000)) return;
  const final=p.approach==="final";
  // A close final can be over well before a free-tier radar refresh.
  // Only retire this observation. A fresh fix is independently eligible.
  let expires=Date.parse(p.observed)+(card.data.radar_interval_seconds||210)*1000;
  if (card.director.tv && card.director.program==="Automatic" && p.approach==="possible" &&
      !p.airport_event && !favourite(card,p)) return;
  if (final && card.director.tv) {
    const axis=strip(card,p.runway_hint),pos={x:p.east_km,y:p.north_km};
    const km=axis && -axis.along(pos)*axis.len;
    if (axis && km>=-.6 && km<=16 && axis.offset(pos)<.85 && Number.isFinite(p.track) && p.speed_kt>=35 &&
        p.speed_kt<=250 && p.vertical_fpm<0 && Math.abs((p.track-axis.angle+540)%360-180)<16) {
      const plan=approachPlan({...p,time:Date.parse(p.observed),speed:p.speed_kt},Math.max(0,km));
      expires=plan.eta+Math.max(16,plan.margin)*1000;
    } else expires=Math.min(expires,Date.parse(p.observed)+90000);
    const run=card.landing;
    if (p.id===card.follow && run && run.fix===card.session?.points.at(-1) &&
        run.fix.time===Date.parse(p.observed) && run.leg.consistent && run.leg.confidence==="Matched")
      expires=Math.max(expires,run.start+run.duration+1500);
    if (now>=expires) return;
  }
  const outbound=p.airport_event==="departure" || /taking off|initial climb/i.test(phase(p));
  const heli=helicopter(p) && (rotorOnly(card.director) || card.director.priority==="Helicopters");
  if (rotorOnly(card.director) && !heli) return;
  if ((!p.approach && !outbound && !heli) || !eligible(card.director,outbound) ||
      heli && !outbound && !p.approach && card.director.tv && card.director.program==="Arrivals only") return;
  const star=favourite(card,p);
  const heavy=["Wide-body","Freighter"].includes(aircraftIcon(p.aircraft_type)[0]);
  const distance=Math.hypot(p.east_km,p.north_km);
  const unique=p.aircraft_type && counts.get(p.aircraft_type)===1;
  const featured=(unique?4:0)+(heavy && p.approach?10:0);
  const score=featured+(final?100:0)+(star?40:0)+(heavy?20:0)+(p.approach?5:0)-Math.min(15,distance);
  const prefer=card.director.priority;
  const priority=prefer==="Arrivals"?p.approach:prefer==="Departures"?outbound:
    prefer==="Wide-bodies"?heavy:prefer==="Favourites"?star:false;
  return {p,expires:final?expires:Infinity,score:score+(heli?125:priority?45:0),final,outbound,reason:(star?"★ ":"")+(heavy?"Heavy · ":"")+
    (heli?"Helicopter":final?"Final":outbound?"Departure":"Approach")};
}

export function directLive(card) {
  const d=card.director;
  if (!d) return;
  if (card.replay || card.session?.archived) {card.director=null;return;}
  const now=Date.now();
  if (d.clips && d.reelMode!==(d.tv?d.program:"Director")) {
    refreshReel(card,d);
    d.until=0;
  }
  if (d.inspect && !programmeMatch(d,card.planes.find(p=>p.id===d.inspect))) d.inspect=null;
  d.flight=d.route="";
  if (d.inspect && now<d.until) {
    d.reason="Inspecting";
    d.flight=flightLine(card,card.planes.find(p=>p.id===d.inspect));
    d.line="Automatic selection resumes after 30s";
    return;
  }
  if (d.inspect) {
    d.inspect=null;
    d.reselect=true;
    card.selected=null;
  }
  // Keep a followed helicopter on screen through the first ground fix.
  // Ordinary live ranking skips ground traffic, so give this scene one turn.
  const fix=card.session?.points.at(-1);
  if (d.tv && !recorded(d) && eligible(d,false) && !d.step && card.online && !card.lost &&
      fix?.ground && programmeMatch(d,fix) && helicopter(fix) && (d.departureFix!==fix || now<d.departureStart+9600) &&
      rotorAt(card,card.session.points,card.session.points.length-2)?.rotor==="in") {
    d.show=null;
    d.reason="Helicopter landing";
    d.eta=null;
    d.line="Ground report · Timing illustrated";
    d.until=(d.departureFix===fix?d.departureStart:now)+9600;
    return;
  }
  if (programmeMatch(d,fix) && !rotorOnly(d) && eligible(d,false) && !recorded(d) && !d.step && card.online && card.lost && continuation(card) && now<card.landingStart+11000) {
    const result=card.history.find(h=>h.id===card.session.id && Date.parse(h.observed)===card.session.points.at(-1).time);
    d.reason=(result?.outcome==="Probable landing"?"Probable":"Possible")+" landing · Illustrated";
    d.eta=null;
    d.line="Last fix retained · Unconfirmed";
    d.flight=card.session.name;
    d.until=card.landingStart+11000;
    return;
  }
  const counts=new Map();
  for (const p of card.planes) if (!p.ground && !p.uncertain && p.aircraft_type)
    counts.set(p.aircraft_type,(counts.get(p.aircraft_type)||0)+1);
  const list=card.online && !recorded(d)?card.planes.map(p=>rank(card,p,now,counts)).filter(Boolean)
    .sort((a,b)=>b.score-a.score):[];
  const current=list.find(c=>c.p.id===card.follow);
  let next=list[0];
  const landing=card.landing;
  const hold=d.tv && !d.reselect && !d.step && current && landing?.fix===fix &&
    now<landing.start+landing.duration+1500;
  const stay=current && (hold || current.final || !next.final && !d.reselect && now<d.until);
  d.more=list.length>1;
  if (d.step && current) next=list[(list.indexOf(current)+d.step+list.length)%list.length];
  else if (stay) next=current;
  else if (current && !next.final && !d.reselect) next=list[(list.indexOf(current)+1)%list.length];
  d.step=0;
  d.reselect=false;
  // A live cutaway borrows the screen, never the playlist cursor.
  if (next && d.tv && d.show && !d.resume && progress(d,now)<1) {
    d.resume={clip:d.show,u:progress(d,now),played:d.played,paused:d.pausedAt!=null};
    d.pausedAt=null;
  }
  d.show=null;
  d.eta=null;
  d.reason=next?.reason || "Airport overview";
  if (!next) {
    if (card.session) stopFollow(card);
    card.view=[0,0];
    card.zoom=1;
    card.selected=null;
    d.line=!card.online?"Waiting for radar":card.planes.length?"Waiting for a reliable approach or departure":"No aircraft in range";
    if (recorded(d)) d.line="Recorded highlights · Last 24h";
    if (rotorOnly(d)) d.line="Helicopters only · Waiting for live helicopters";
    if (highlights(d) && (card.online || recorded(d))) {
      // Refresh the archive between clips. Keep a paused or interrupted
      // scene in its original reel even when newer highlights arrive.
      if (!d.library && !d.resume && (!d.reel?.length || now>=d.until)) loadReel(card,d);
      if (!d.library && d.reel?.some(c=>c.p.time<now-86400000)) {
        d.reel=d.reel.filter(c=>c.p.time>=now-86400000);
        d.index=-1;
        d.until=0;
      }
      if (d.reel?.length) {
        if (d.resume) {
          const {clip,u,played,paused}=d.resume;
          d.resume=null;
          const index=d.reel.findIndex(c=>c.p.id===clip.p.id && c.p.time===clip.p.time && c.kind===clip.kind);
          if (index>=0) {
            d.index=index;d.played=played;d.show=d.reel[index];d.quiet=true;
            playAt(d,u,paused);
          }
        }
        if (!d.quiet || now>=d.until) {
          d.pausedAt=null;
          d.break=d.tv && !d.library && d.reel.length===1 && d.played>=1;
          if (d.break) d.played=0;
          else {
            d.index=((d.index??-1)+1)%d.reel.length;
            d.played=(d.played||0)+1;
          }
          if (d.break) d.until=now+45000;
          else {d.show=d.reel[d.index];playAt(d,0,false);}
        }
        if (d.break) d.line=rotorOnly(d)?"Helicopters only · Last 24h · "+d.reel.length+(d.reel.length===1?" clip":" clips"):d.stats;
        else {
          d.show=d.reel[(d.index||0)%d.reel.length];
          if (d.library) {
            d.line="Library · "+d.library.day+" · "+d.library.kind;
            if (d.show.materialize) d.show={...d.show,...d.show.materialize()};
          }
          if (d.tv && !d.liveMap) frameClip(card,d.show);
          if (rotorOnly(d)) d.line="Recorded helicopters · Last 24h · Watching for live traffic";
        }
      } else d.line+=" · "+(d.note||"No local history");
    }
    if (!highlights(d) || !d.reel?.length) d.break=false;
    d.quiet=true;
    if (!d.show && d.until<=now) d.until=now+22000;
    return;
  }
  d.quiet=false;d.break=false;d.played=0;
  const i=list.indexOf(next);
  d.flight=flightLine(card,next.p);
  const rotation=[...list.slice(i+1),...list.slice(0,i)];
  const order=[...rotation.filter(c=>c.p.approach),...rotation.filter(c=>!c.p.approach)];
  d.line=order.length?"Next · "+order.slice(0,3).map(({p})=>p.callsign||p.registration||p.id).join(" › "):
    rotorOnly(d)?"Watching for next helicopter":next.final?"Holding final":"Watching for next flight";
  const eta=Date.parse(next.p.calculated_eta);
  if (Number.isFinite(eta) && next.p.approach) d.eta=eta;
  if (!stay || current!==next || d.until<=now) d.until=now+d.seconds*1000;
  d.until=Math.min(d.until,next.expires);
  if (current!==next) {
    stopFollow(card);
    startFollow(card,next.p.id);
    if (card.session) card.session.continueLanding=true;
  }
  const leg=next.p.approach && finalLeg(card);
  if (leg) {
    d.eta=leg.eta;
    if (d.tv && card.session.auto && card.options.runways) {
      const a=strip(card,leg.end),target=a.at(.55),p=leg.p;
      card.view=[(target.x+p.x)/2,(target.y+p.y)/2];
      card.zoom=Math.max(1,Math.min(8,card.data.radius_km/Math.max(4,.8*Math.hypot(p.x-target.x,p.y-target.y))));
    }
    d.reason=(next.reason.includes("★")?"★ ":"")+(next.reason.includes("Heavy")?"Heavy · ":"")+(leg.extended?"Approach · RWY "+leg.end:"Final · RWY "+leg.end);
  }
  armDirectorScan(card,d,next.p);
  if (next.outbound && card.session?.auto && card.options.runways) {
    const axis=strip(card,next.p.runway_hint);
    if (axis) {
      const start=axis.at(0),x=next.p.east_km,y=next.p.north_km;
      card.view=[(x+start.x)/2,(y+start.y)/2];
      card.zoom=Math.max(1,Math.min(8,card.data.radius_km/Math.max(4,.68*Math.hypot(x-start.x,y-start.y))));
    }
  }

}

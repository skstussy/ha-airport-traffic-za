// The director has its own movement cursor. Its index always points to a
// real scan, even when several aircraft share a timestamp.
import { rotorPhase } from "./rotor.js";
import { toggleSound, mixReplay } from "./cinema.js";
import { rollStrip, animateStrips } from "./airport-motion.js";
import { clock, esc } from "./ui.js";
import { aircraftIcon, identityCheck } from "./tracking.js";
import { favourite } from "./favourites.js";

const angles=["Track","Fixed","Overview","Director"];
const keyFor=(card,name)=>JSON.stringify(["runway-"+name,card._hass.user?.id,card.icao]);
function read(card,name) {
  try {return JSON.parse(localStorage.getItem(keyFor(card,name)));} catch {return null;}
}
function write(card,name,value) {
  try {localStorage.setItem(keyFor(card,name),JSON.stringify(value));return true;} catch {return false;}
}

export function cameraPreferences(card) {
  const mode=read(card,"angle"), saved=read(card,"bookmarks");
  return {cameraMode:angles.includes(mode)?mode:"Track",
    bookmarks:Array.isArray(saved)?saved.filter(v=>typeof v?.id==="string" && Number.isFinite(v.at) && v.at>=0 && v.at<=1).slice(-100):[]};
}

const clipId=c=>JSON.stringify([c.p.id,c.p.time,c.kind]);
const highlight=c=>c.leg && !identityCheck(c.p).warning && (c.rotor?c.confidence==="Ground transition":["Matched","Strong estimate"].includes(c.confidence));

// Free feeds often lack routes. Only use a unique service already matched
// by HA to this aircraft and movement. Never infer a country from a callsign.
function international(card,{takeoff,p}) {
  if (p.international) return true;
  if (p.route_match || (takeoff?p.destination:p.origin)) return false;
  const board=card.timing;
  const rows=(board?.[takeoff?"departures":"arrivals"]||[]).filter(row=>
    !row.cancelled && row.id===p.id && (!row.callsign || row.callsign===p.name) && (!row.registration || !p.registration || row.registration===p.registration) &&
    Math.abs(Date.parse(row.time)-p.time)<=300000);
  const country=rows.length===1 && board.places?.[rows[0].airport]?.country;
  return !!country && country!=="ZA";
}

function topicsFor(card,c,airline) {
  const p=c.p, tags=[];
  if (identityCheck(p).warning) return tags;
  if (c.rotor) tags.push("Helicopters");
  if (p.foreign_operator) tags.push("International operator");
  if (!c.rotor && highlight(c)) tags.push(c.takeoff?"Best departures":"Best approaches");
  if (international(card,c)) tags.push("International");
  if (aircraftIcon(identityCheck(p).type)[0]==="Wide-body") tags.push("Wide-body");
  if (p.rare_type && identityCheck(p).type) tags.push("Rare type");
  if (p.first_visit) tags.push("First sighting");
  if (favourite(card,{...p,callsign:p.name,booking_code:p.booking})) tags.push("Favourites");
  if (airline && p.airline===airline) tags.push("My airline");
  return tags;
}

// Greedy selection rewards varied directions, types and airlines, with a
// strong penalty for repeating the same aircraft. Preserve playback order.
export function pickHighlights(card,list) {
  const airline=read(card,"airline");
  const pool=list.filter(highlight).map(c=>({c,score:topicsFor(card,c,airline).length+
    Math.min(3,(c.leg?.fixes||1)-1)+(c.leg?.climb || c.leg?.taxi?2:c.leg?.exit?1:0)}));
  const chosen=[];
  while (pool.length && chosen.length<10) {
    pool.sort((a,b)=>b.score-a.score);
    const {c}=pool.shift();
    chosen.push(c);
    for (const item of pool) {
      const x=item.c;
      if (x.p.id===c.p.id) item.score-=8;
      if (x.takeoff===c.takeoff) item.score-=1;
      if (x.p.type && x.p.type===c.p.type) item.score-=.7;
      if (x.p.airline && x.p.airline===c.p.airline) item.score-=.7;
    }
  }
  return chosen.sort((a,b)=>a.index-b.index);
}

// Count distinct aircraft, not observations. Only compare the loaded SAST
// interval, which may be a partial day. Never add illustrated positions.
export function spottingReport(frames) {
  const seen=new Map(), hours=new Map(), reported=new Set(), all=new Set();
  for (const frame of frames) for (const p of frame.planes) {
    if (!p.id) continue;
    all.add(p.id);
    if (p.uncertain) continue;
    reported.add(p.id);
    if (identityCheck(p).warning) continue;
    const hour=new Date(p.time+7200000).getUTCHours();
    if (!hours.has(hour)) hours.set(hour,new Set());
    hours.get(hour).add(p.id);
    const item=seen.get(p.id);
    seen.set(p.id,{name:p.registration||p.name||p.id,type:p.type||item?.type,airline:p.airline||item?.airline});
  }
  const explanation=`<small class="spotting-count">${reported.size} distinct aircraft in this recording · ${reported.size-seen.size} excluded by identity checks · ${all.size-reported.size} with uncertain positions only. Activity includes identity warnings and covers the selected SAST day.</small>`;
  if (!seen.size) return all.size?explanation:"";
  const ranked=field=>{
    const counts=new Map();
    for (const row of seen.values()) if (row[field])
      counts.set(row[field],(counts.get(row[field])||0)+1);
    return [...counts].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
  };
  const types=ranked("type"), airlines=ranked("airline");
  const [hour,traffic]=[...hours].sort((a,b)=>b[1].size-a[1].size)[0];
  const top=rows=>rows.slice(0,3).map(([k,n])=>esc(k)+" ("+n+")").join(" · ");
  const freq=new Map(types);
  const spotlight=[...seen.values()].filter(v=>v.type).sort((a,b)=>freq.get(a.type)-freq.get(b.type) ||
    Number(/Wide-body|Freighter/.test(aircraftIcon(b.type)[0]))-Number(/Wide-body|Freighter/.test(aircraftIcon(a.type)[0])))[0];
  return `<small>${seen.size} aircraft · Busiest hour ${String(hour).padStart(2,"0")}:00 SAST (${traffic.size})</small>
    ${explanation}
    ${spotlight?`<small class="mint">Spotlight · ${esc(spotlight.name)} · ${esc(spotlight.type)} · Among the least common types (${freq.get(spotlight.type)})</small>`:""}
    ${airlines.length?`<small>Airlines · ${top(airlines)}</small>`:""}
    ${types.length?`<small>Types · ${top(types)}</small><small>Least common · ${top(types.filter(t=>t[1]===types.at(-1)[1]))}</small>`:""}`;
}

// One clock drives the camera, map, phase label and side elevation. Store a
// fraction while paused so changing speed never moves the playhead.
// Spend three times as long over rotation or flare. The public cursor
// always measures path progress, so a bookmark has the same meaning at any rate.
function focusStart(r) {
  const clip=r.queue?.[r.cursor];
  return clip?.rotor?(clip.takeoff?.18:.60):clip?.takeoff?.48:.36;
}
function elapsedFraction(r,t) {
  if (!r.slow) return t;
  return (t+2*Math.max(0,Math.min(.22,t-focusStart(r))))/1.44;
}

export function clipPosition(r) {
  if (!r.playing) return r.progress??0;
  const t=Math.max(0,Math.min(1,1-(r.next-Date.now())/r.duration));
  if (!r.slow) return t;
  const u=t*1.44, start=focusStart(r);
  return Math.min(1,u<=start?u:u<=start+.66?start+(u-start)/3:u-.44);
}

export function cue(r,rate,play,progress=clipPosition(r)) {
  r.progress=progress;
  r.playing=play;
  r.duration=(r.queue?.[r.cursor]?.rotor?11000:r.queue?.[r.cursor]?.leg?.fixes?8500:6400)/rate*(r.slow?1.44:1);
  r.next=Date.now()+(1-elapsedFraction(r,progress))*r.duration;
}

export function selectMovement(r,cursor,play,rate) {
  const clip=r.queue[cursor];
  delete r.hold;
  r.notice="";
  r.cursor=cursor;
  r.finished=false;
  delete r.manualScan;
  r.index=clip.index;
  r.plane=clip.p.id;
  cue(r,rate,play,0);
}

export function advanceMovement(r,rate) {
  if (r.cursor+1<r.queue.length || r.loop)
    selectMovement(r,(r.cursor+1)%r.queue.length,true,rate);
  else {
    r.playing=false;
    r.progress=1;
    r.finished=true;
  }
}

function phaseAt(clip,t) {
  if (clip.rotor) return rotorPhase(clip.rotor,t);
  if (clip.leg?.climb && t>.84) return "Recorded departure climb";
  if (clip.leg?.taxi && t>.94) return "Taxi";
  if (clip.leg?.exit && t>.87) return "Runway exit";
  if (clip.takeoff) return t<.5?"Takeoff roll":t<.65?"Rotation":"Climb";
  return t<.34?"Approach":t<.47?"Flare":t<.57?"Touchdown":"Rollout";
}

function bookmarkLabel(r,t) {
  const id=clipId(r.queue[r.cursor]);
  return !r.playing && r.bookmarks.some(b=>b.id===id && b.at===Math.round(t*1000)/1000)?"Remove bookmark":"Bookmark";
}

export function updateProgress(card,position) {
  const r=card.replay;
  if (!r?.queue) return;
  const root=card.shadowRoot;
  if (!r.controls?.slider?.isConnected) r.controls={
    slider:root.querySelector("[data-clip-position]"),mark:root.querySelector("[data-action=bookmark]"),
    phase:root.querySelector(".clip-phase")
  };
  const {slider,mark,phase}=r.controls;
  if (!slider) return;
  const t=position??clipPosition(r);
  const label=phaseAt(r.queue[r.cursor],t)+" · "+Math.round(t*100)+"%";
  const value=Math.round(t*1000);
  if (slider.valueAsNumber!==value) slider.value=value;
  if (label!==slider.getAttribute("aria-valuetext") || !r.playing) {
    slider.setAttribute("aria-valuetext",label);
    if (mark && !r.playing) {
      const text=bookmarkLabel(r,t);
      if (mark.textContent!==text) mark.textContent=text;
    }
    if (phase && phase.textContent!=="Illustrated · "+label) phase.textContent="Illustrated · "+label;
  }
}

// Seek the existing animations during drag. Replacing the range input here
// would lose native pointer capture, especially on touch screens.
export function seekClip(card,input) {
  const r=card.replay;
  if (!r?.queue) return;
  clearTimeout(card.playTimer);
  r.finished=false;
  r.notice="";
  card.shadowRoot.querySelector(".director [role=status]")?.remove();
  cue(r,card.rate,false,input.valueAsNumber/1000);
  mixReplay(card);
  const root=card.shadowRoot;
  for (const a of r.animations||[]) {
    a.pause();
    a.currentTime=r.progress*r.duration+a.effect.getTiming().delay;
  }
  updateProgress(card);
  root.querySelector(".queue-controls [data-action=play-follow]").textContent="Play";
}

export function directorAction(card,action,button) {
  const r=card.replay;
  if (!card.session?.airport || !r) return;
  if (action==="replay-sound" && r.queue) toggleSound(card);
  else if (action==="perspective" && r.queue) r.perspective=!r.perspective;
  else if (action==="side-track" && r.queue) r.sideTrack=!r.sideTrack;
  else if (action==="slow-focus" && r.queue) {
    const at=clipPosition(r);
    r.slow=!r.slow;
    cue(r,card.rate,r.playing,at);
  } else if (action==="side-size") {r.largeSide=!r.largeSide;r.cinema=false;}
  else if (action==="cinema-only" && r.queue) r.cinema=!r.cinema;
  else if (action==="end-view" && r.queue) r.endView=((r.endView||0)+1)%3;
  else if (action==="bookmark") {
    const event=r.queue?.[r.cursor];
    if (!event) return;
    cue(r,card.rate,false);
    const id=clipId(event),at=Math.round(r.progress*1000)/1000;
    const rest=r.bookmarks.filter(b=>b.id!==id || b.at!==at);
    const adding=rest.length===r.bookmarks.length;
    if (adding) rest.push({id,at});
    r.bookmarks=rest.slice(-100);
    r.notice=write(card,"bookmarks",r.bookmarks)?adding?"Moment saved":"Moment removed":"Browser storage unavailable · This replay only";
  } else if (action==="camera") {
    r.camera=r.camera===false;
    delete r.manualScan;
  } else if (action==="camera-mode") {
    r.cameraMode=angles[(angles.indexOf(r.cameraMode||"Track")+1)%angles.length];
    if (!write(card,"angle",r.cameraMode)) r.notice="Camera angle · This replay only";
    r.camera=true;
    delete r.manualScan;
  } else if (action==="loop") r.loop=!r.loop;
  else if (action==="all-scans") {
    r.queue=null;
    r.animations=[];
    r.playing=false;
    r.filters=null;
  } else if (action==="movement" || action==="step-movement") {
    const list=r.queue||card.session.clips;
    const dir=Number(button.dataset.step);
    const cursor=action==="movement"?Number(button.dataset.cursor):
      r.queue?(r.cursor+dir+list.length)%list.length:
      dir>0?list.findIndex(c=>c.index>r.index):list.findLastIndex(c=>c.index<r.index);
    r.queue=list;
    r.illustrate=true;
    selectMovement(r,cursor<0?(dir>0?0:list.length-1):cursor,false,card.rate);
  } else return;
  card.render();
}

const site=c=>c.rotor?esc(c.confidence):"RWY "+esc(c.end);

export function movementRail(card) {
  const r=card.replay, list=r.queue||card.session.clips;
  if (!list.length) return "";
  // One marker per visual column. Previous/next can reach every event,
  // including ties and the first or last scan.
  const columns=new Map();
  for (const [cursor,c] of list.entries()) {
    const x=Math.round(100*c.index/Math.max(1,r.points.length-1));
    if (!columns.has(x) || cursor===r.cursor) columns.set(x,{cursor,c});
  }
  const event=r.queue?.[r.cursor];
  const next=r.queue?.[r.cursor+1] || (r.loop && r.queue?.[0]);
  return `<div class="director">
    <div class="movement-rail" aria-label="Movement timeline">
      ${[...columns].map(([x,{cursor,c}])=>`<button data-action="movement" data-cursor="${cursor}" style="left:${x}%"
        aria-current="${event===c}" class="${c.takeoff?"outbound":"inbound"}" title="${clock(c.p.time,true)} · ${esc(c.p.name)} · ${esc(c.kind)}" aria-label="${clock(c.p.time,true)} ${esc(c.p.name)} ${esc(c.kind)}"></button>`).join("")}
    </div>
    <div class="director-actions">
      <button data-action="step-movement" data-step="-1" aria-label="Previous movement">‹</button>
      <button data-action="runway-clips">Runway clips · ${list.length}</button>
      <button data-action="step-movement" data-step="1" aria-label="Next movement">›</button>
      <button data-action="loop" aria-pressed="${!!r.loop}">Loop</button>
      <button data-action="camera" aria-pressed="${r.camera!==false}" title="Automatically frame illustrated runway movements">Camera</button>
      <button data-action="camera-mode" aria-label="Camera angle · ${r.cameraMode||"Track"}" title="Switch between aircraft tracking, fixed runway, overview and automatic Director shots">${r.cameraMode||"Track"} ↻</button>
      ${event?`<button data-action="slow-focus" aria-pressed="${!!r.slow}" title="Slow rotation or touchdown to one third speed">Slow motion</button>
        <button data-action="bookmark" title="Save or remove this exact moment in the current recording">${bookmarkLabel(r,clipPosition(r))}</button>
        <button data-action="cinema-only" aria-pressed="${!!r.cinema}">Cinema only</button>
        ${event.rotor?"":`<button data-action="end-view" title="Cycle side, runway end and close approach views">${["Side","Runway end","Approach"][r.endView||0]} ↻</button>
        <button data-action="perspective" aria-pressed="${!!r.perspective}">Perspective</button>
        <button data-action="side-track" aria-pressed="${!!r.sideTrack}">Track side view</button>`}
        <button data-action="side-size" aria-pressed="${!!r.largeSide}">Large side view</button>
        <button data-action="replay-sound" aria-pressed="${!!card.replaySound}">Sound · ${card.replaySound?"On":"Off"}</button>`:""}
      ${event?'<button data-action="all-scans">All scans</button>':""}
    </div>
    ${r.notice?`<small role="status">${r.notice}</small>`:""}
    ${event?`<small>Movement ${r.cursor+1}/${list.length} · ${esc(event.p.name)} · ${esc(event.kind)} · ${site(event)}${event.leg?"":" · Side view only"}</small>${next?`<small>Up next · ${esc(next.p.name)} · ${esc(next.kind)} · ${site(next)}</small>`:""}`:
      '<small><span class="mint">↓ Landing</span> · <span class="amber">↑ Takeoff</span> · Select a marker to cue a movement</small>'}
  </div>`;
}

export function openClips(card) {
  const clips=card.session?.clips,r=card.replay;
  if (!clips?.length || !r) return;
  if (r.queue) cue(r,card.rate,false);
  else r.playing=false;
  clearTimeout(card.playTimer);
  card.render();
  const dialog=document.createElement("dialog");
  dialog.className="alerts runway-clips";
  dialog.setAttribute("aria-label","Runway illustrations");
  dialog.innerHTML=`<div class="alert-top"><strong>Runway illustrations</strong><button class="dismiss" aria-label="Close">×</button></div>
        <datalist id="recorded-airlines">${[...new Set(clips.map(c=>c.p.airline).filter(Boolean))].sort().map(a=>`<option value="${esc(a)}"></option>`).join("")}</datalist>
    <div class="clips-body">
      <div class="clip-filters">${["All","Takeoffs","Landings"].map(v=>`<button data-kind="${v}">${v}</button>`).join("")}</div>
      <div class="clip-search">
        <label>Aircraft or airline<input type="search" placeholder="Flight, type or reg."></label>
        <label>Runway<input placeholder="01 or unknown" maxlength="10"></label>
      </div>
      <div class="clip-filters">
        <button class="map-only">On-map only</button>
        <button class="confidence" title="Cycle through runway confidence levels"></button>
        <button class="highlights" title="Play up to ten well-supported on-map movements">Highlights</button>
      </div>
      <details class="daily-spotting"><summary>Daily spotting · ${esc(card.session.day||card.icao)}</summary>
        <small>Selected recording only · Excludes uncertain identities · Collections ignore filters</small>
        ${card.session.spotting||"<small>No reliable sightings</small>"}
        <div class="clip-filters"></div>
      </details>
      <details class="playlists"><summary>Spotting playlists &amp; bookmarks</summary>
        <div class="clip-filters">${["Today","Helicopters","Best approaches","Best departures","International","International operator","Wide-body","Rare type","First sighting","Favourites","My airline","Bookmarks"].map(t=>`<button data-topic="${t}">${t}</button>`).join("")}</div>
        <label>Favourite airline<input list="recorded-airlines" maxlength="100" placeholder="Choose or type an airline"></label>
        <button class="save-airline">Save airline</button>
        <small>Within this replay · Today uses SAST. First visit by registration and sole aircraft of a type use retained history. International requires a known route. International operator identifies a foreign airline, regardless of route. Select a bookmark to return to its exact moment.</small>
        <div class="clip-filters moments"></div>
      </details>
      <div class="clip-filters"><button class="remember">Save filters</button><button class="reset">Clear filters</button></div>
      <small role="status" class="filter-status"></small>
      <label>Movement<select${card.matches(":fullscreen,[wide-map]")?' size="3"':""}></select></label>
      <div class="clip-stage"></div>
      <div class="clip-filters">
        <button class="prev">Previous</button><button class="again">Play again</button><button class="next">Next</button>
      </div>
      <div class="clip-filters">
        <button class="watch">Watch matches</button><button class="locate">Show recorded scan</button>
        <button class="loop" aria-pressed="${!!r.loop}">Loop</button>
      </div>
      <small>Watch matches skips inactive periods. Times are recorded reports in SAST. Runway use and motion are illustrative. Exact touchdown and lift-off points are unknown.</small>
    </div>`;
  const get=s=>dialog.querySelector(s), select=get("select"),stage=get(".clip-stage");
  const [search,runway]=dialog.querySelectorAll("input");
  const key=JSON.stringify(["airport-clips-v1",card._hass.user?.id,card.icao]);
  const levels=["Any confidence","Matched","Strong estimate","Tentative","Unresolved","Ground transition","Estimated"];
  const airline=get(".playlists input");
  airline.value=read(card,"airline")||"";
  let topic="";
  get(".save-airline").onclick=()=>{
    topic=airline.value.trim()?"My airline":"";
    const ok=write(card,"airline",airline.value.trim());
    filter();
    get(".filter-status").textContent+=ok?" · Saved":" · Browser storage unavailable";
  };
  for (const b of dialog.querySelectorAll("[data-topic]")) b.onclick=()=>{
    topic=topic===b.dataset.topic?"":b.dataset.topic;
    filter();
  };
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
  let {kind="All",query="",end="",mapped=false,confidence=0}=r.filters||saved||{};
  if (!Number.isInteger(confidence) || !levels[confidence]) confidence=0;
  if (!["All","Takeoffs","Landings"].includes(kind)) kind="All";
  const settings=()=>({kind,query:search.value,end:runway.value,mapped,confidence});
  get(".remember").onclick=()=>{
    try {
      localStorage.setItem(key,JSON.stringify(settings()));
      get(".filter-status").textContent="Saved in this browser for "+card.icao;
    } catch {get(".filter-status").textContent="Browser storage unavailable";}
  };
  get(".reset").onclick=()=>{
    try {localStorage.removeItem(key);} catch {}
    r.filters=null;
    topic="";kind="All";search.value=runway.value="";mapped=false;confidence=0;
    filter();
  };
  get(".map-only").onclick=()=>{mapped=!mapped;filter();};
  get(".confidence").onclick=()=>{confidence=(confidence+1)%levels.length;filter();};
  search.value=query;
  runway.value=end;
  let list;
  function play() {
    const clip=list[select.selectedIndex];
    if (!clip) {
      stage.textContent="No matching movements. Try a different runway or flight.";
      return;
    }
    stage.innerHTML=rollStrip([clip],card)+(clip.p.landing_evidence?`<small class="landing-basis">${esc(clip.p.landing_evidence)}</small>`:"")+`<small>${esc([clip.p.airline,clip.p.type,clip.p.registration,clip.p.route_match && "Timetable · "+clip.p.route_match].filter(Boolean).join(" · "))}${clip.leg?"":" · Side view only"}</small>`;
    const labels=topicsFor(card,clip,airline.value.trim());
    if (labels.length) stage.insertAdjacentHTML("beforeend",`<small class="mint">${labels.join(" · ")}</small>`);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      animateStrips(stage,{duration:5200,fill:"forwards"});
    else stage.insertAdjacentHTML("beforeend","<small>Reduced motion · Static view</small>");
  }
  function filter() {
    const q=search.value.trim().toUpperCase(), rw=runway.value.trim().toUpperCase();
    get(".map-only").setAttribute("aria-pressed",String(mapped));
    get(".confidence").textContent=levels[confidence]+" ↻";
    get(".confidence").setAttribute("aria-pressed",String(!!confidence));
    list=clips.filter(({takeoff,p,end,leg,confidence:level})=>
      (!mapped || leg) && (!confidence || level===levels[confidence]) &&
      (kind==="All" || (!leg?.rotor || level==="Ground transition") && takeoff===(kind==="Takeoffs")) &&
      (!rw || (end||"").toUpperCase().startsWith(rw)) &&
      [p.name,p.airline,p.registration,p.type,p.booking].some(s=>String(s||"").toUpperCase().includes(q)));
    const tags=new Map(list.map(c=>[c,topicsFor(card,c,airline.value.trim())]));
    const day=t=>Math.floor((t+7200000)/86400000);
    const matches=(c,t)=>t==="Today"?day(c.p.time)===day(Date.now()):
      t==="Bookmarks"?r.bookmarks.some(b=>b.id===clipId(c)):tags.get(c).includes(t);
    for (const b of dialog.querySelectorAll("[data-topic]")) {
      b.setAttribute("aria-pressed",String(topic===b.dataset.topic));
      b.textContent=b.dataset.topic+" · "+list.filter(c=>matches(c,b.dataset.topic)).length;
    }
    if (topic) list=list.filter(c=>matches(c,topic));
    if (topic==="Today") list.sort((a,b)=>tags.get(b).length-tags.get(a).length);
    const moments=get(".moments");
    moments.replaceChildren();
    for (const b of r.bookmarks.slice().reverse()) {
      const i=list.findIndex(c=>clipId(c)===b.id);
      if (i<0) continue;
      const jump=document.createElement("button");
      jump.textContent=list[i].p.name+" · "+clock(list[i].p.time,true)+" · "+Math.round(b.at*100)+"%";
      jump.onclick=()=>{
        r.queue=list;
        r.illustrate=true;
        selectMovement(r,i,false,card.rate);
        cue(r,card.rate,false,b.at);
        dialog.close();
      };
      moments.append(jump);
    }
    for (const b of dialog.querySelectorAll("[data-kind]")) b.setAttribute("aria-pressed",String(b.dataset.kind===kind));
    select.innerHTML=list.map(c=>`<option>${identityCheck(c.p).warning?"⚠ ":""}${clock(c.p.time,true)} · ${esc(c.p.name)} · ${esc(c.kind)} · ${site(c)}</option>`).join("");
    const current=list.indexOf(r.queue?.[r.cursor]);
    select.selectedIndex=current>=0?current:Math.max(0,list.findIndex(c=>c.index>=r.index));
    for (const b of dialog.querySelectorAll(".watch,.prev,.next,.locate,.again,select")) b.disabled=!list.length;
    const count=list.filter(c=>c.leg).length;
    get(".highlights").disabled=!list.some(highlight);
    get(".filter-status").textContent=count+" on map · "+(list.length-count)+" side view only";
    get(".watch").textContent="Watch matches · "+list.length;
    play();
  }
  for (const b of dialog.querySelectorAll("[data-kind]")) b.onclick=()=>{kind=b.dataset.kind;filter();};
  search.oninput=runway.oninput=filter;
  select.onchange=get(".again").onclick=play;
  const step=d=>{select.selectedIndex=(select.selectedIndex+d+list.length)%list.length;play();};
  get(".prev").onclick=()=>step(-1);
  get(".next").onclick=()=>step(1);
  get(".loop").onclick=()=>get(".loop").setAttribute("aria-pressed",String(r.loop=!r.loop));
  get(".highlights").onclick=()=>{
    watch(pickHighlights(card,list));
  };
  get(".watch").onclick=()=>watch(list);
  const supported=clips.filter(highlight);
  for (const [label,items] of [
    ["Day’s highlights",supported],
    ["Approaches",supported.filter(c=>!c.takeoff)],
    ["Departures",supported.filter(c=>c.takeoff)],
    ["Helicopters",supported.filter(c=>c.rotor)],
    ["Heavy jets",supported.filter(c=>["Wide-body","Freighter"].includes(aircraftIcon(c.p.type)[0]))],
    ["New visitors",supported.filter(c=>c.p.first_visit)]
  ]) {
    const button=document.createElement("button");
    button.disabled=!items.length;
    button.textContent=label+" · "+Math.min(10,items.length);
    button.onclick=()=>watch(pickHighlights(card,items));
    get(".daily-spotting .clip-filters").append(button);
  }
  function watch(queue) {
    r.queue=queue;
    r.filters=settings();
    r.illustrate=true;
    selectMovement(r,0,true,card.rate);
    dialog.close();
  };
  get(".locate").onclick=()=>{
    const clip=list[select.selectedIndex];
    r.queue=null;
    delete r.hold;
    r.animations=[];
    r.index=clip.index;
    r.plane=clip.p.id;
    dialog.close();
  };
  get(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();card.render();};
  card.shadowRoot.append(dialog);
  dialog.showModal();
  filter();
}

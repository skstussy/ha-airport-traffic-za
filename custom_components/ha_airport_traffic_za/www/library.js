import { modelPreview } from "./artwork.js";
import { catalogue } from "./catalogue.js";
import { playLibrary } from "./live-director.js";
import { fullscreen } from "./navigation.js";
import { dailyOperations, movementLibrary } from "./operations.js";
// Airport preferences stay in this browser. History queries use the local HA archive.
import { airports, chooseAirport, provinces } from "./airports.js";
import { clock, esc, icon, num } from "./ui.js";
import { openFavourites, logRows } from "./favourites.js";
import { operationsBoard } from "./weather.js";
import { archiveIdentity, applyArchiveTypes } from "./identification.js";
import { identityCheck } from "./tracking.js";
import { animateStrips, rollStrip, runwayClips } from "./airport-motion.js";
import { helicopter, rotorLeg, rotorPhase } from "./rotor.js";
import { buildJourney, sceneCategory } from "./journey.js";
import { airborneScenes, supported } from "./scenes.js";
import { recordingMatches } from "./runway-evidence.js";
import { indexFlights, showHistory } from "./follow.js";

const key = card => "airport-favourites-v1:" + (card._hass.user?.id || "local");
function favourites(card) {
  if (card.pinKey !== key(card)) {
    card.pinKey = key(card);
    card.pins = new Set();
    try {
      const values = JSON.parse(localStorage.getItem(card.pinKey));
      if (Array.isArray(values)) card.pins = new Set(values.filter(k => Object.hasOwn(airports,k)));
    } catch { /* Keep in memory if storage is disabled. */ }
  }
  return card.pins;
}

export function toolbar(card) {
  const pins = [...favourites(card)].map(code =>
    `<button data-airport="${code}" aria-pressed="${code === card.icao}" title="${esc(airports[code][1])}">★ ${airports[code][0]}</button>`
  ).join("");
  return `<div class="library">
    <button data-action="find-airport" title="Search and pin airports">☆ Airports</button>
    ${pins}
    <button data-action="activity">Activity</button>
    <button data-action="movement-library">Runway replays</button>
    <button data-action="daily" title="Play the best supported movements recorded today">Today’s highlights</button>
    <button data-action="scenes">Highlights library</button>
    <button data-action="operations">Runways</button>
    ${card.preview?"":'<button data-action="spotting">Spotting</button>'}
    <button data-action="catalogue">Aircraft catalogue</button>
    <button data-action="fly">Flight arcade</button>
    <button data-action="favourites">★ Aircraft${card.stars?.length?" · "+card.stars.length:""}</button>
    <button data-action="flight-history">${icon("clock",15)} Flight history</button>
  </div>`;
}

const normal = v => v.toLowerCase().replace(/[^a-z0-9]/g,"");
// The demo runs only inside the dialog. It cannot become a saved track,
// affect live Follow, or enter a favourite, export or movement count.
function demo(card,box,out,type="B06") {
  const models={B06:"Bell 206",R44:"Robinson R44",A139:"AW139 twin",EC20:"EC120",EC30:"EC130",AS50:"AS350",UH1:"UH-1"};
  box.stopDemo?.();
  const dialog=box.closest("dialog");
  const stamp=Date.now(),base=card.data?.airport_elevation_ft??0;
  const fix={name:"Demo · "+models[type],type,x:0,y:0};
  const ground={...fix,ground:true,alt:base,speed:0,time:stamp-(out?60000:0)};
  const air={...fix,x:1.2,ground:false,alt:base+350,vertical:out?450:-450,speed:48,time:stamp-(out?0:60000)};
  const leg=rotorLeg({data:{airport_elevation_ft:base}},out?ground:air,out?air:ground);
  box.innerHTML=rollStrip([{...leg,confidence:"Synthetic",reason:card.motion?.matches?
    "Reduced motion · Static sample":out?"Spin-up · Vertical lift · Hover · Climb away":
    "Deceleration · Hover · Vertical descent · Skids down · Spin-down"}],card);
  const duration=11000;
  box.insertAdjacentHTML("beforeend",`<div class="demo-panel">
    <output></output><input type="range" min="0" max="${duration}" value="0" aria-label="Demo progress">
    <div class="clip-filters"><select aria-label="Demo helicopter">${Object.entries(models).map(([k,name])=>`<option value="${k}" ${k===type?"selected":""}>${name}</option>`).join("")}</select><button class="demo-play"></button>
      <button class="demo-loop" aria-pressed="false">Loop</button>
      <button class="demo-expand">Fullscreen</button><button class="demo-close">Close demo</button>
    </div></div>`);
  const play=box.querySelector(".demo-play"),seek=box.querySelector("input"),loop=box.querySelector(".demo-loop");
  const expand=box.querySelector(".demo-expand"),label=box.querySelector("output");
  let frame,time=0,start=0,running=false;
  // Drive every layer from one seekable clock. No timers survive the dialog.
  animateStrips(box,{duration,fill:"both"});
  const animations=box.getAnimations({subtree:true});
  for (const a of animations) a.pause();
  function draw() {
    if (!box.isConnected || !dialog.open) return;
    if (running) {
      time=performance.now()-start;
      if (time>=duration && loop.getAttribute("aria-pressed")==="true") {
        time%=duration;
        start=performance.now()-time;
      } else if (time>=duration) {time=duration;running=false;}
    }
    if (!running || Math.floor(time/100)!==Math.floor(seek.valueAsNumber/100)) {
      seek.value=time;
      const phase=rotorPhase(leg.rotor,time/duration);
      seek.setAttribute("aria-valuetext",phase);
      label.textContent=phase+" · "+(time/1000).toFixed(1)+" / 11 s";
    }
    const action=running?"Pause":time===duration?"Replay":"Play";
    if (play.textContent!==action) play.textContent=action;
    for (const a of animations) a.currentTime=time;
    if (running) frame=requestAnimationFrame(draw);
  }
  play.onclick=()=>{
    cancelAnimationFrame(frame);
    if (time===duration) time=0;
    start=performance.now()-time;
    running=!running;
    draw();
  };
  seek.oninput=()=>{
    cancelAnimationFrame(frame);
    running=false;
    time=+seek.value;
    draw();
  };
  loop.onclick=()=>loop.setAttribute("aria-pressed",String(loop.getAttribute("aria-pressed")!=="true"));
  // The camera centres the model at x=160. Narrow the field of view in
  // portrait mode while keeping both rotor tips and the pad in frame.
  const scene=box.querySelector(".rotor-strip>svg");
  const frameScene=()=>{
    const width=dialog.classList.contains("demo-full")?
      Math.min(160,Math.max(88,Math.round(scene.clientWidth*64/Math.max(1,scene.clientHeight)))):160;
    scene.setAttribute("viewBox",`${160-width/2} 0 ${width} 64`);
  };
  const observer=new ResizeObserver(frameScene);
  observer.observe(scene);
  expand.onclick=()=>{
    expand.textContent=dialog.classList.toggle("demo-full")?"Exit fullscreen":"Fullscreen";
    dialog.scrollTop=0;
    frameScene();
  };
  box.querySelector("select").onchange=e=>demo(card,box,out,e.target.value);
  box.stopDemo=()=>{
    observer.disconnect();
    cancelAnimationFrame(frame);
    for (const a of animations) a.cancel();
    dialog.classList.remove("demo-full");
    box.replaceChildren();
    delete box.stopDemo;
  };
  box.querySelector(".demo-close").onclick=box.stopDemo;
  if (card.motion?.matches) draw();
  else play.click();
}

function sceneSummary(card,t,rows) {
  if (!rows?.length) return {label:"Positions unavailable"};
  const points=rows.map(p=>({...p,name:t.name,registration:t.registration}));
  applyArchiveTypes(card,points,t.registration,t.identity_context);
  if (points.some(p=>identityCheck(p).warning)) return {conflict:true,label:"Check identification"};
  const segments=buildJourney({data:card.data,icao:card.icao,session:t,replay:{points}});
  const labels=new Set();
  for (const s of segments) {
    if (s.leg?.rotor) labels.add((s.leg.confidence==="Ground transition"?"":"Est. ")+s.leg.kind.replace("Helicopter ",""));
    if (s.film) labels.add("Flight");
  }
  const reason=points.length<2?"Single report":segments.some(s=>s.gap)?"Coverage gap or uncertain report":
    points.every(p=>p.ground)?"Ground reports only":"Insufficient movement evidence";
  if (labels.size && !segments.some(s=>s.leg?.rotor) && points.some(p=>p.ground))
    labels.add("Ground transition unsupported");
  return {categories:new Set(segments.map(sceneCategory).filter(Boolean)),playable:!!labels.size,label:labels.size?[...labels].join(" · "):"Track only · "+reason};
}

export function openLibrary(card, action, filter=null) {
  if (filter?.track) {
    showHistory(card,filter.track);
    card.shadowRoot.querySelector(".timeline")?.scrollIntoView({block:"nearest"});
    return;
  }
  if (action==="catalogue") return catalogue(card,filter,mode=>guideRecords(card,mode),code=>
    browseScenes(card,null,code));
  if (action==="scenes") return browseScenes(card,filter);
  if (action==="movement-library") return openActivity(card,false,false,true);
  if (action==="daily") return openActivity(card,false,true);
  if (action==="activity" || action==="operations") return openActivity(card,action==="operations");
  const search = action === "find-airport";
  const title = search ? "Search airports" : "Flight history · " + card.icao;
  const dialog = document.createElement("dialog");
  dialog.className = "alerts library-dialog";
  dialog.setAttribute("aria-label",title);
  dialog.innerHTML = `<div class="alert-top"><strong>${esc(title)}</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body"><input type="search" autofocus aria-label="${esc(title)}"
      placeholder="${search ? "City, airport, province or code" : "Callsign, registration or type"}">
      ${search ? "<small>Tap a star to pin an airport in this browser.</small>" :
        `<div class="history-date"><select aria-label="Filter by SAST date"><option value="">All dates</option></select>
        <small class="retention">Observed reports · SAST</small></div>
        <div class="clip-filters rotor-tools">
          <button class="rotor-filter" aria-pressed="false">Helicopters</button>
          <button data-demo="out">Demo takeoff</button><button data-demo="in">Demo landing</button>
        </div><div class="rotor-demo"></div>
        <div class="rotor-centre" hidden><select aria-label="Helicopter replays">
          <option value="all">All matching IDs</option><option value="play">Playable only</option>
          <option value="review">Check identification</option></select><small></small>
          <div class="rotor-highlights clip-filters" aria-label="Helicopter highlights"></div></div>`}
      ${filter?`<button class="clear-history" type="button">${esc(filter.label)} · Clear filter ×</button>`:""}
      <div class="library-results"></div><small role="status"></small></div>`;
  card.shadowRoot.append(dialog);
  const list = dialog.querySelector(".library-results");
  const status = dialog.querySelector("[role=status]");
  const field = dialog.querySelector("input");
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  let selected, tracks, pending = false;
  dialog.addEventListener("close", () => {
    dialog.querySelector(".rotor-demo")?.stopDemo?.();
    if (!dialog.isConnected) return;
    dialog.remove();
    if (selected?.save) return openFavourites(card,selected.save,openLibrary);
    if (selected?.code) chooseAirport(card, selected.code);
    else if (selected?.points && card.data) showHistory(card,selected);
    else card.render();
    card.shadowRoot.querySelector(`[data-action="${action}"]`)?.focus({preventScroll:true});
    if (selected?.points) {
      const scope=card.shadowRoot.querySelector(".scope");
      const timeline=card.shadowRoot.querySelector(".timeline");
      // Leave space for the pinned Home Assistant header above the route.
      if (scope && timeline && (card.replay?.journey || timeline.getBoundingClientRect().bottom-scope.getBoundingClientRect().top <= innerHeight-64))
        scope.scrollIntoView({block:"start"});
      else timeline?.scrollIntoView({block:"end"});
    }
  });
  const command = historyCommand(card);
  const date=dialog.querySelector("select");
  if (date) date.onchange=draw;
  const rotorFilter=dialog.querySelector(".rotor-filter");
  const centre=dialog.querySelector(".rotor-centre"),mode=centre?.querySelector("select");
  let highlight="";
  const highlights=centre?.querySelector(".rotor-highlights");
  if (mode) {
    mode.onchange=()=>{highlight="";draw();};
    for (const name of ["Landing","Takeoff","Hover","Flight"]) {
      const button=document.createElement("button");
      button.dataset.scene=name;
      button.onclick=()=>{
        highlight=highlight===name?"":name;
        mode.value="play";
        list.scrollTop=0;
        draw();
      };
      highlights.append(button);
    }
  }
  const summaries=new Map();
  let checking=false;
  async function inspectVisits() {
    if (checking || !tracks || centre.hidden) return;
    checking=true;
    try {
      while (dialog.open && !centre.hidden) {
        const batch=tracks.filter(t=>!t.expired && helicopter(archiveIdentity(card,t)) &&
          !identityCheck(archiveIdentity(card,t)).warning && summaries.get(t.key)?.track!==t).slice(0,24);
        if (!batch.length) break;
        let visits;
        try {
          const keys=batch.filter(t=>!t.points && t.count>1).map(t=>t.key);
          if (keys.length) ({visits}=await card._hass.callWS({...command,visits:keys}));
        } catch { /* Show the track link even if the preview is unavailable. */ }
        if (!dialog.open) return;
        for (const t of batch) {
          const summary=t.count===1?{label:"Track only · Single report"}:sceneSummary(card,t,t.points||visits?.[t.key]);
          summaries.set(t.key,{track:t,...summary});
        }
        draw();
      }
    } finally {checking=false;}
  }
  dialog.oncancel=e=>{
    if (dialog.classList.contains("demo-full")) {
      e.preventDefault();
      dialog.querySelector(".demo-expand").click();
    }
  };
  if (rotorFilter) rotorFilter.onclick=()=>{
    rotorFilter.setAttribute("aria-pressed",String(rotorFilter.getAttribute("aria-pressed")!=="true"));
    centre.hidden=rotorFilter.getAttribute("aria-pressed")!=="true";
    dialog.classList.toggle("rotor-open",!centre.hidden);
    draw();
  };
  for (const button of dialog.querySelectorAll("[data-demo]")) button.onclick=()=>{
    demo(card,dialog.querySelector(".rotor-demo"),button.dataset.demo==="out");
  };
  const filterButton=dialog.querySelector(".clear-history");
  if (filterButton) filterButton.onclick=()=>{filter=null;filterButton.remove();draw();};
  const pins = favourites(card);
  const pinLabel = code => (pins.has(code) ? "Unpin " : "Pin ") + airports[code][0];
  function draw() {
    const term = normal(field.value);
    if (search) {
      list.innerHTML = Object.entries(provinces).map(([province, group]) => {
        const rows = Object.entries(group).filter(([code,[iata,name]]) => {
          const suffix = ["FACT","FAOR","FALE","FALA","FABL","FAPE","FAKN","FAPP"].includes(code) ? " International" : "";
          return [province,code,iata,name+suffix].some(value => normal(value).includes(term));
        }).map(([code,[iata,name]]) => `<div class="airport-choice">
          <button data-code="${code}"><b>${iata}</b> · ${esc(name)}<small>${code}${code === card.icao ? " · Current" : ""}</small></button>
          <button data-pin="${code}" aria-label="${pinLabel(code)}" aria-pressed="${pins.has(code)}">${pins.has(code) ? "★" : "☆"}</button>
        </div>`).join("");
        return rows ? `<strong>${province}</strong>${rows}` : "";
      }).join("");
    } else {
      if (!tracks || pending) return;
      // Keep the button under the pointer stable when a new radar report arrives.
      const existing=new Map([...list.children].map(row=>[row.firstElementChild.dataset.record,row]));
      const keys=filter?.keys && new Set(filter.keys);
      let playable=0,conflicts=0;
      const counts=new Map();
      for (const t of tracks) {
        const rowData=archiveIdentity(card,t);
        if (!centre.hidden && !helicopter(rowData)) continue;
        if (filter?.registration && normal(t.registration || "")!==normal(filter.registration)) continue;
        if (keys && !keys.has(t.key)) continue;
        if (date.value && (sastDate(t.start)>date.value || sastDate(t.end)<date.value)) continue;
        if (!normal([t.name,t.registration,t.type,t.booking,t.flight,sastDate(t.start),sastDate(t.end)].join(" ")).includes(term)) continue;
        const identity=identityCheck(rowData);
        const scene=summaries.get(t.key);
        const conflict=identity.warning || scene?.conflict;
        if (!centre.hidden) {
          if (conflict) conflicts++;
          else if (scene?.playable && !t.expired) {
            playable++;
            for (const name of scene.categories) counts.set(name,(counts.get(name)||0)+1);
          }
          if (highlight && !scene?.categories?.has(highlight)) continue;
          if (!!conflict!==(mode.value==="review") || mode.value==="play" && (!scene?.playable || t.expired)) continue;
        }
        let row=existing.get(t.key),button=row?.firstElementChild;
        if (!button) {
          button=document.createElement("button");
          button.className="record";
          button.dataset.record=t.key;
          row=document.createElement("div");
          row.className="record-entry";
          row.append(button);
          list.append(row);
        }
        existing.delete(t.key);
        button.disabled=!!t.expired;
        const label=t.registration || t.booking || t.flight || (t.name!==t.id && t.name);
        if (label) {
          const star=row.children[1] || document.createElement("button");
          star.dataset.saveRecord=t.key;
          star.setAttribute("aria-label","Save or edit "+label);
          star.textContent="☆";
          if (!star.parentNode) row.append(star);
        } else row.children[1]?.remove();
        const playScene=!centre.hidden && highlight;
        button.dataset.highlight=playScene||"";
        const html=`<span>${conflict?"":modelPreview(rowData)}<b>${esc(t.name)}</b><small>${esc([t.booking || t.flight,rowData.type,t.registration].filter(Boolean).join(" · "))}</small>
          ${centre.hidden?"":`<small class="scene-badge">${esc(conflict?"Check identification":scene?.label||"Checking reports…")}</small>`}
          <small class="${identity.warning?"amber":""}">ID confidence · ${identity.confidence}${identity.warning?" · "+esc(identity.warning):""}</small>
          <small>${esc(t.phase || "")}${t.phase==="Possible landing"?" · Unconfirmed":t.phase==="Probable landing"?" · Corroborated final, unconfirmed":""}${t.runway_hint?" · Est. RWY "+esc(t.runway_hint):""}${t.maneuver?" · "+esc(t.maneuver):""}</small></span>
          <span><small>${sastDate(t.start)}${sastDate(t.start)!==sastDate(t.end)?" → "+sastDate(t.end):""}</small>${clock(t.start,true)}${t.count > 1 ? " – " + clock(t.end,true) : ""}
          <small>${t.expired?"Expired":playScene?"▶ Play "+playScene.toLowerCase():t.count > 1 ? "Replay · " + t.count + " reports" : "View · 1 report"}</small></span>`;
        if (html!==button.innerHTML) button.innerHTML=html;
      }
      for (const button of existing.values()) button.remove();
      if (!centre.hidden) {
        for (const button of highlights.children) {
          const name=button.dataset.scene,count=counts.get(name)||0;
          button.textContent=(name==="Hover"?"Low hover only":name)+" · "+count;
          button.setAttribute("aria-pressed",String(highlight===name));
          button.disabled=!count && highlight!==name;
        }
        centre.querySelector("small").textContent=`${playable} playable · ${conflicts} to review · Hover within a landing or takeoff counts under that movement.`;
        if (!checking) queueMicrotask(inspectVisits);
      }
    }
    status.textContent = list.children.length ? "" : !search && !tracks.length ?
      "No recorded aircraft yet. History builds with radar updates." : "No matches";
    if (filter?.registration && list.children.length)
      status.textContent=`${list.children.length} retained track${list.children.length===1?"":"s"} for ${filter.registration} at ${card.icao} · Includes current reports`;
  }
  field.oninput = draw;
  list.onclick = async e => {
    const button = e.target.closest("button");
    if (!button || pending) return;
    const {code,pin,record,highlight:scene} = button.dataset;
    if (button.dataset.saveRecord) {
      const t=tracks.find(t=>t.key===button.dataset.saveRecord);
      if (!t) return;
      selected={save:{record:t.expired?null:t,id:t.id,registration:t.registration,callsign:t.name,booking_code:t.booking,flight_number:t.flight}};
      dialog.close();
    } else if (pin) {
      if (pins.has(pin)) pins.delete(pin);
      else pins.add(pin);
      button.setAttribute("aria-label",pinLabel(pin));
      button.setAttribute("aria-pressed",String(pins.has(pin)));
      button.textContent = pins.has(pin) ? "★" : "☆";
      try { localStorage.setItem(card.pinKey,JSON.stringify([...pins])); }
      catch { status.textContent = "Favourites available until this card closes."; }
    } else if (code) {
      if (code !== card.icao) selected = {code};
      dialog.close();
    } else if (record) {
      pending = true;
      status.textContent = "Loading positions…";
      try {
        const {track} = await card._hass.callWS({...command,track:record});
        if (!dialog.open) return;
        if (!track?.points?.length || track.key !== record) throw Error();
        selected = track;
        if (!centre.hidden && mode.value!=="review" && track.points.length>1)
          selected={...track,startJourney:true,highlight:scene};
        dialog.close();
      } catch { status.textContent = "Track unavailable or expired. Reopen history to refresh."; }
      finally { pending = false; }
    }
  };
  dialog.showModal();
  if (search) draw();
  else {
    status.textContent = "Loading history…";
    if (!card.data || !card._hass.callWS) {
      status.textContent = "Waiting for radar data. Reopen history after the first report.";
      return;
    }
    let sequence = 0;
    async function refresh() {
      const token = ++sequence;
      try {
        const result = await card._hass.callWS(command);
        if (!dialog.isConnected || !dialog.open || token !== sequence || pending) return;
        const scroll = list.scrollTop;
        const active = card.shadowRoot.activeElement?.dataset.record;
        // Preserve the open list order. The next opening sorts by newest again.
        const fresh=new Map((result.tracks || []).map(t=>[t.key,t]));
        tracks=(tracks || []).map(t=>{
          const updated=fresh.get(t.key);
          fresh.delete(t.key);
          if (updated && t.end===updated.end && t.count===updated.count && !t.expired &&
              JSON.stringify(t)===JSON.stringify(updated)) return t;
          return updated || {...t,expired:true};
        });
        tracks.push(...fresh.values());
        const hours=result.hours || 2;
        dialog.querySelector(".retention").textContent=`Last ${hours} h · SAST${card.preview?" · Quick view":""}`;
        const saved=date.value;
        date.innerHTML='<option value="">All dates</option>'+dateChoices(hours);
        date.value=saved;
        draw();
        list.scrollTop = scroll;
        if (active) {
          const row = [...list.querySelectorAll(".record")].find(el=>el.dataset.record===active);
          (row || field).focus({preventScroll:true});
        }
      } catch {
        if (token===sequence) status.textContent = "History unavailable. Check your connection and reopen.";
      }
    }
    dialog.addEventListener("reports", refresh);
    refresh();
  }
}

// All dates and intervals are airport local time, independent of browser zone.
const sastDate=ms=>Number.isFinite(ms)?new Date(ms+7200000).toISOString().slice(0,10):"";
const historyCommand=card=>({type:"ha_airport_traffic_za/history",icao:card.icao,
  source:card.preview?.source || card.icao});
// Native time inputs can force AM/PM even with an explicit language.
function minute(field) {
  const match=/^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(field.value);
  field.setAttribute("aria-invalid",String(!match));
  return match?Number(match[1])*60+Number(match[2]):NaN;
}
const hhmm=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function dateChoices(hours) {
  const now=Date.now(), cutoff=sastDate(now-hours*3600000);
  const choices=[];
  for (let i=0;i<=14;i++) {
    const day=sastDate(now-i*86400000);
    if (day<cutoff) break;
    choices.push(`<option value="${day}">${i===0?"Today · ":""}${day}</option>`);
  }
  return choices.join("");
}

function trendChart(trend) {
  if (!trend?.length) return "";
  const last=trend.at(-1), prior=trend.at(-2);
  const max=Math.max(1,...trend.map(d=>d.aircraft || 0));
  const day=day=>day.slice(8)+"/"+day.slice(5,7);
  const total=d=>d?.aircraft==null?"—":d.aircraft+(d.partial?"*":"");
  const bars=trend.map(d=>`<button data-day="${d.day}" ${d.polls?"":"disabled"}
      aria-label="${d.day} · ${total(d)} aircraft" title="${d.day} · ${d.polls?d.arrivals+' arrivals · '+d.departures+' departures':'No retained data'}">
      <b>${total(d)}</b><i style="height:${Math.max(2,48*d.aircraft/max)}px"></i><small>${day(d.day)}</small></button>`).join("");
  const coverage=last.polls?`${clock(last.first,true)}–${clock(last.last,true)} SAST · ${last.polls} updates · ${last.gaps} long gaps`:"No recorded updates on this day";
  const observed=trend.filter(d=>d.polls);
  const complete=observed.filter(d=>!d.partial);
  const busy=d=>{
    const counts=d?.hourly || [];
    const peak=Math.max(-1,...counts.filter(Number.isFinite));
    return peak<0?"—":peak===0?"Quiet":String(counts.indexOf(peak)).padStart(2,"0")+":00 ("+peak+")";
  };
  return `<div class="coverage"><b>${last.day===sastDate(Date.now())?"Today / yesterday":"Selected / previous day"}</b>
    <small>Aircraft ${total(last)} / ${total(prior)} · Arrivals ${last.polls?last.arrivals:"—"} / ${prior?.polls?prior.arrivals:"—"} · Departures ${last.polls?last.departures:"—"} / ${prior?.polls?prior.departures:"—"}</small>
    <small>Peak hour · ${busy(last)} / ${busy(prior)} · SAST</small>
    <small>${coverage}</small>
    ${last.coverage!=null?`<small class="coverage-label" title="Estimate based on polling intervals, including updates with no aircraft">≈ ${last.elapsed_coverage!=null?last.elapsed_coverage+"% of elapsed day · ":""}${last.coverage}% of 24 h covered · SAST</small>`:""}</div>
    <div class="week">${bars}</div><small>7 days · * Partial day · — No retained data</small>
    <div class="week-progress"><progress max="7" value="${observed.length}" aria-label="Days with observations"></progress>
      <small>${observed.length}/7 days observed · ${complete.length} complete · ${observed.length-complete.length} partial</small></div>`;
}

function heatmap(trend) {
  if (!trend?.some(d=>d.hourly)) return "";
  const peak=Math.max(1,...trend.flatMap(d=>d.hourly||[]));
  const axis=Array.from({length:24},(_,i)=>`<small>${i%3===0?String(i).padStart(2,"0"):""}</small>`).join("");
  return `<details class="heat"><summary>Hourly heatmap · 7 days</summary>
    <div class="heat-scroll"><div class="heat-grid"><span></span>${axis}
    ${trend.map(d=>`<small>${d.day.slice(8)}/${d.day.slice(5,7)}</small>${Array.from({length:24},(_,i)=>{
      const n=d.hourly?.[i], label=`${d.day} · ${String(i).padStart(2,"0")}:00 · ${n==null?"No data":n+" aircraft"}`;
      return `<button title="${label}" aria-label="${label}" data-heat="${d.day}" data-slot="${i}"
        style="--heat:${n?0.2+0.8*n/peak:0}" ${n?"":"disabled"}>${n==null?"·":n}</button>`;
    }).join("")}`).join("")}</div></div>
    <small>Aircraft per hour · SAST · Brighter cells are busier. A dot means no data. Select a count for replay.</small></details>`;
}

function comparison(title,data) {
  if (!data) return `<small>${title} · No overlapping observations yet</small>`;
  const [a,b]=data.totals;
  const line=(name,n,m)=>`<div class="week-line"><span>${esc(name)}</span><b>${n} / ${m}</b><span>${n>m?"+":""}${n-m}</span></div>`;
  return `<details class="comparison"><summary>${title} · ${a} / ${b}</summary>
    <small>Aircraft-hours · Selected / previous · ${data.hours} matched hours through the same time SAST. Partial hours can affect totals.</small>
    ${line("All aircraft",a,b)}
    ${["airline","type"].map(k=>data[k]?.length?`<b>${k==="type"?"Aircraft type changes":"Airline changes"}</b>${data[k].map(row=>line(...row)).join("")}`:"").join("")}</details>`;
}

function patterns(trend,week,report) {
  if (!week || !trend?.length) return "";
  const rows=trend.filter(d=>d.hourly?.some(Number.isFinite));
  if (!rows.length) return "";
  const fmt=i=>String(i).padStart(2,"0")+":00";
  const hours=Array.from({length:24},(_,i)=>{
    const sample=rows.map(d=>d.hourly[i]).filter(Number.isFinite);
    if (!sample.length) return null;
    const mean=sample.reduce((a,b)=>a+b,0)/sample.length;
    return {i,mean,n:sample.length};
  }).filter(Boolean);
  const order=[...hours].sort((a,b)=>b.mean-a.mean);
  // Ties use the earliest observed hour for both extremes.
  const quiet=order.find(h=>h.mean===order.at(-1).mean);
  const range=h=>fmt(h.i)+" · "+Number(h.mean.toFixed(1));
  const ranks=(field,title)=>week[field]?.length?`<b>${title}</b>${week[field].map(([name,n])=>
    `<button class="week-line" data-week="${field}" data-label="${esc(name)}" ${week.groups?.[field]?.[name]?.length?"":"disabled"}><span>${esc(name)}</span><meter min="0" max="${week.samples}" value="${n}"></meter><span>${n} · ${Math.round(n*100/week.samples)}% ›</span></button>`).join("")}`:"";
  return `<details class="patterns"><summary>Weekly patterns · ${rows.length} observed day${rows.length===1?"":"s"}</summary>
    <small>Hourly means · SAST · Missing hours excluded. Partial coverage can lower counts.</small>
    <div class="weekly-range"><b>Busiest · ${range(order[0])}</b><br>Quietest · ${range(quiet)}</div>
    <small>Best observed spotting hours · ${order.filter(h=>h.mean>0).slice(0,3).map(h=>fmt(h.i)+" ("+h.n+"d)").join(" · ") || "No traffic yet"}</small>
    ${comparison("Day vs previous day",report.same_day)}
    ${report.hours===336?comparison("Week vs previous week",report.same_week):"<small>Choose 14 days in Configure to compare weeks.</small>"}
    <b>Weekday · aircraft per observed hour</b>
    ${rows.map(d=>{
      const values=d.hourly.filter(Number.isFinite);
      const day=new Date(d.day+"T12:00:00Z").toLocaleDateString("en-GB",{weekday:"short",timeZone:"UTC"});
      const peak=Math.max(...values), time=fmt(d.hourly.indexOf(peak));
      return `<button class="rank" data-day="${d.day}"><span>${day} · ${values.length} h · ${d.elapsed_coverage??d.coverage??"—"}% ${d.elapsed_coverage!=null?"of elapsed day":"covered"}<small>${peak?"Peak "+time+" · "+peak+" aircraft":"Quiet during observed hours"}${d.partial?" · Partial":""}</small></span><b>${(values.reduce((a,b)=>a+b,0)/values.length).toFixed(1)} ›</b></button>`;
    }).join("")}
    <details><summary>Hour · mean aircraft · total in / out</summary>
      ${hours.map(h=>`<div class="week-line"><span>${fmt(h.i)} · ${h.n}d</span><b>${h.mean.toFixed(1)}</b><span>${week.movements[h.i].join(" / ")}</span></div>`).join("")}
    </details>
    ${week.samples?`<small>Top eight · Share of ${week.samples} aircraft-hours. Each aircraft counts once per observed hour. Unknown labels omitted.</small>
      ${ranks("airlines","Weekly airlines")}${ranks("types","Weekly types")}${ranks("registrations","Registrations")}
      ${week.returns?.length?`<b>Returning aircraft · Visits</b><small>At least 30 minutes between visits</small>${week.returns.map(([reg,count])=>`<button class="rank" data-week="returns" data-label="${esc(reg)}"><span>${esc(reg)}</span><b>${count} ›</b></button>`).join("")}`:""}`:""}
    </details>`;
}

function activitySummary(a,trend,hours,week,report,card) {
  const peak=Math.max(...a.hourly);
  const hourly=trend?.at(-1)?.hourly;
  const missing=i=>hourly && hourly[i]==null && !a.hourly[i];
  const stamp=i=>String(i).padStart(2,"0")+":00";
  const stat=(label,value,key)=>`<button class="stat" data-group="totals" data-label="${label}" ${key?`data-key="${esc(key)}"`:value && value!=="—"?"":"disabled"}>
    <small>${label}</small><strong>${value}</strong></button>`;
  const rank=(items,title,group)=>`<details><summary>${title}</summary>${items.map(([name,n],index)=>
    `<button class="rank" data-group="${group}" data-label="${esc(name)}"><span><em>${index+1}</em> ${esc(name)}</span><b>${n} ›</b></button>`).join("")}</details>`;
  const record=(key,unit)=>{
    const v=a.peaks[key];
    return v?`${num(v.value,unit)}<small>${esc(v.name)} · ${clock(v.time)}</small>`:"—";
  };
  return `<div class="activity-stats">${stat("Aircraft",a.aircraft)}${stat("Arrivals",a.arrivals)}${stat("Departures",a.departures)}</div>
    ${dailyOperations(a,card)}
    ${a.possible!=null?`<small>${a.arrivals} ground-confirmed arrivals · ${a.possible?`<button data-group="totals" data-label="Possible landings">${a.possible} possible landing${a.possible===1?"":"s"} ›</button>`:"0 possible landings"} · Unconfirmed excluded from arrivals</small>`:""}
    ${Object.entries(a.estimates||{}).filter(([,n])=>n).map(([label,n])=>`<button class="rank" data-group="totals" data-label="${esc(label)}">${esc(label)} · Unconfirmed <b>${n} ›</b></button>`).join("")}
    ${Object.keys(a.runways||{}).length?`<div class="runway-activity"><b>Runway estimates · Selected day</b>
      <small>Track alignment only · Movements without a runway match are omitted.</small>
      ${Object.entries(a.runways).sort().map(([end,r])=>`<button class="rank" data-group="totals" data-label="RWY ${esc(end)}">
        <b>RWY ${esc(end)} ›</b><span>${r.approach||0} approaches · ${r.arrival||0} confirmed arrivals<br>${r.estimated||0} unconfirmed landings · ${r.departure||0} departures</span></button>`).join("")}
      ${a.directions?.length?`<small>Repeated alignment · Two aircraft within an hour<br>${a.directions.map(d=>clock(d.time)+" RWY "+esc(d.end)).join(" → ")}</small>`:""}
    </div>`:""}
    ${trendChart(trend)}
    <div class="activity-title">Aircraft per hour · SAST</div>
    <div class="hour-bars">${a.hourly.map((count,i)=>`<button data-hour-index="${i}" class="${missing(i)?"missing":""}" title="${stamp(i)} · ${missing(i)?"No observations":count+" aircraft"}"
      aria-label="${stamp(i)} · ${missing(i)?"No observations":count+" aircraft"}" style="--height:${peak?count/peak*100:0}%" ${count?"":"disabled"}></button>`).join("")}</div>
    <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    <small>${peak?`Busiest hour · ${stamp(a.hourly.indexOf(peak))} · ${peak} aircraft. Tap a bar to select that hour.`:hourly?.some(Number.isFinite)?"No confirmed aircraft in observed hours.":"No observations for this date."}</small>
    <small>Striped hours have no data. A flat bar means zero confirmed aircraft.</small>
    <div class="hour-info"></div>
    <small class="retention">History · ${hours>=168?(hours/24)+" days":(hours || 2)+" h"}${hours<168?(hours===2?" · Short history":" · Choose 7 days in Configure for a full heatmap"):""} · No backfill</small>
    ${heatmap(trend)}
    ${patterns(trend,week,report)}
    ${a.means && (a.means.alt!=null || a.means.speed!=null)?`<div class="means"><small>Airborne averages · per report</small><b>${num(a.means.alt," ft")} · ${num(a.means.speed," kt")}</b></div>`:""}
    ${a.movements?`<details><summary>Arrivals and departures by hour</summary>${a.movements.map(([arr,dep],i)=>a.hourly[i]?
      `<button class="rank" data-group="hours" data-label="${i}"><span>${stamp(i)}</span><b>${arr} in · ${dep} out ›</b></button>`:"").join("") || "<small>No movements</small>"}</details>`:""}
    ${peak?`<div class="activity-stats records">${stat("Highest",record("alt"," ft"),a.peaks.alt?.key)}${stat("Fastest",record("speed"," kt"),a.peaks.speed?.key)}</div>
      ${rank(a.airlines,"Airlines","airlines")}${rank(a.types,"Aircraft types","types")}${rank(a.visits || [],"Frequent aircraft · tracks","visits")}`:""}
    <small>Unique aircraft from retained reports. Arrivals require ground confirmation. Departures include inferred climbs. Coverage may be incomplete.</small>`;
}

function openActivity(card,operations=false,daily=false,library=false) {
  const heading=library?"Runway replays":operations?"Runway operations":"Airport activity";
  const dialog=document.createElement("dialog");
  dialog.className="alerts library-dialog activity";
  dialog.setAttribute("aria-label",heading);
  dialog.innerHTML=`<div class="alert-top"><strong>${esc(card.icao)} · ${heading}</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body">
      <select aria-label="Activity date in SAST">${dateChoices(card.preview?2:168)}</select>
      ${library?`<select aria-label="Movement type" class="movement-type">
        <option>All movements</option><option value="Landings">Confirmed landings</option><option>Probable landing</option><option>Possible landing</option><option>Departures</option><option>Unconfirmed landings</option><option>Other approaches</option>
      </select><input type="search" class="movement-search" aria-label="Search runway replays" placeholder="Flight, type, airline, registration or runway" maxlength="80">`:""}
      <div class="activity-data"></div>
    </div>
    <div class="play-dock"><details><summary class="range-label">All day · Edit times (SAST)</summary>
      <div class="range-fields"><label>From<input type="text" data-sast placeholder="HH:MM" maxlength="5" autocomplete="off" value="00:00"></label>
        <label>Through<input type="text" data-sast placeholder="HH:MM" maxlength="5" autocomplete="off" value="23:59"></label></div></details>
      <button class="play-airport">Replay airport</button><small role="status"></small></div>
    </div>`;
  const date=dialog.querySelector("select"), body=dialog.querySelector(".activity-data");
  const [from,to]=dialog.querySelectorAll("input[data-sast]");
  const timeLabel=dialog.querySelector(".range-label");
  const play=dialog.querySelector(".play-airport"), status=dialog.querySelector("[role=status]");
  const command=historyCommand(card);
  let selection,filter,activity,weekly,operation,sequence=0;
  card.shadowRoot.append(dialog);
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{
    if (!dialog.isConnected) return;
    dialog.remove();
    if (filter) {
      openLibrary(card,"flight-history",filter);
    } else if (selection) {
      showHistory(card,selection);
      card.shadowRoot.querySelector(".timeline")?.scrollIntoView({block:"nearest"});
    } else {
      card.render();
      card.shadowRoot.querySelector(library?'[data-action="movement-library"]':operations?'[data-action="operations"]':'[data-action="activity"]')?.focus({preventScroll:true});
    }
  });
  const type=dialog.querySelector(".movement-type");
  const search=dialog.querySelector(".movement-search");
  const matches=()=>movementLibrary(card,activity,type.value,search.value);
  if (type) type.onchange=search.oninput=()=>{if (activity) body.innerHTML=matches();};
  async function refresh() {
    if (play.disabled) return;
    const token=++sequence;
    try {
      const result=await card._hass.callWS({...command,day:date.value});
      if (!dialog.open || token!==sequence) return;
      const {hours,trend}=result;
      activity=result.activity;
      if (activity?.cases) activity.cases=activity.cases.map(c=>{
        const row=archiveIdentity(card,c);
        if (!row.corrected || !row.inbound) return row;
        const inbound={...row.inbound,type:row.type};
        if (inbound.earlier) inbound.earlier={...inbound.earlier,type:row.type};
        return {...row,inbound};
      });
      weekly=result.week?.groups;
      const day=date.value;
      if (hours) {date.innerHTML=dateChoices(hours);date.value=day;}
      const expanded=new Set([...body.querySelectorAll("details[open]")].map(d=>d.querySelector("summary").textContent));
      const scroll=dialog.querySelector(".library-body").scrollTop;
      body.innerHTML=library?matches():operations?operationsBoard(card,activity,date.value===sastDate(Date.now())):activitySummary(activity,trend,hours,result.week,result,card);
      markHour();
      body.querySelectorAll("details").forEach(d=>d.open=expanded.has(d.querySelector("summary").textContent));
      dialog.querySelector(".library-body").scrollTop=scroll;
    } catch {
      if (token===sequence) body.textContent="Activity unavailable. Check the radar connection.";
    }
  }
  date.onchange=()=>{activity=null;body.textContent="Loading…";status.textContent="";refresh();};
  function markHour() {
    const start=minute(from),end=minute(to);
    const index=start%60===0 && end-start===59 ? start/60 : -1;
    timeLabel.textContent=(start===0 && end===1439?"All day":(from.value||"—")+"–"+(to.value||"—"))+" · Edit times (SAST)";
    for (const el of body.querySelectorAll("[data-hour-index]"))
      el.setAttribute("aria-pressed",String(Number(el.dataset.hourIndex)===index));
    const row=activity?.movements?.[index];
    const info=body.querySelector(".hour-info");
    if (info) info.textContent=row?`${from.value} · ${activity.hourly[index]} aircraft · ${row[0]} in · ${row[1]} out`:"";
  }
  from.oninput=to.oninput=()=>{status.textContent="";markHour();};
  body.onclick=e=>{
    if (play.disabled) return;
    const data=e.target.closest("button")?.dataset;
    if (data?.replayAt) {
      const batch=Number(data.replayAt),minute=Math.floor((batch+7200000)%86400000/60000);
      operation={batch,key:data.track,time:Number(data.time)};
      from.value=hhmm(Math.max(0,minute-10));
      to.value=hhmm(Math.min(1439,minute+10));
      markHour();
      play.click();
      operation=null;
      return;
    }
    if (data?.heat) {
      if (![...date.options].some(o=>o.value===data.heat)) return;
      const changed=date.value!==data.heat;
      date.value=data.heat;
      const hour=data.slot.padStart(2,"0");
      from.value=hour+":00";to.value=hour+":59";markHour();
      status.textContent=`Selected ${date.value} · ${hour}:00–${hour}:59 SAST`;
      if (changed) {
        body.textContent="Loading…";
        refresh();
      }
      return;
    }
    if (data?.day && [...date.options].some(o=>o.value===data.day)) {
      date.value=data.day;date.onchange();return;
    }
    if (data?.week) {
      const keys=weekly?.[data.week]?.[data.label];
      if (Array.isArray(keys) && keys.length) {
        filter={keys,label:"Week ending "+date.value+" · "+data.label};
        dialog.close();
      }
      return;
    }
    if (data?.group) {
      const keys=data.key?[data.key]:activity.groups?.[data.group]?.[data.label];
      if (keys?.length) {
        const label=data.group==="hours"?data.label.padStart(2,"0")+":00":data.label;
        filter={keys,label:date.value+" · "+label};dialog.close();
      }
      return;
    }
    const i=e.target.closest("[data-hour-index]")?.dataset.hourIndex;
    if (i==null) return;
    const hour=i.padStart(2,"0");
    from.value=hour+":00";to.value=hour+":59";markHour();
    status.textContent=`Selected ${hour}:00–${hour}:59 SAST`;
  };
  play.onclick=async()=>{
    const auto=daily,target=operation;
    const start=minute(from), end=minute(to)+1;
    if (!Number.isInteger(start) || !Number.isInteger(end) || !(end>start)) {status.textContent="Choose increasing times on one date.";return;}
    play.disabled=date.disabled=from.disabled=to.disabled=true;
    status.textContent="Loading recorded traffic…";
    try {
      const {frames}=await card._hass.callWS({...command,day:date.value,from_minute:start,until_minute:end});
      if (!dialog.open) return;
      if (!frames?.length) {status.textContent="No recorded positions in this interval.";return;}
      selection={airport:true,target,daily:auto,name:card.icao,id:"airport-replay",points:frames,day:date.value};
      dialog.close();
    } catch {status.textContent="Could not load this interval.";}
    finally {
      play.disabled=date.disabled=from.disabled=to.disabled=false;
      if (auto && dialog.open) refresh();
    }
  };
  dialog.addEventListener("reports",refresh);
  dialog.showModal();
  if (daily) {
    date.value=sastDate(Date.now());
    play.click();
    daily=false;
    return;
  }
  date.onchange();
}

// Read one retained SAST day. Filtering and paging never request a fresh scan.
// One query per archive, regardless of how many models the visitor opens.
// The personal log and automatic sightings may overlap. Keep the counts separate.
async function guideRecords(card,mode) {
  let discovery,rarity={};
  const airport=card.icao;
  const types=new Map(),today=new Map();
  const add=(raw,auto)=>{
    const item=archiveIdentity(card,raw),code=item.aircraft_type;
    if (identityCheck(item).warning || item.uncertain || item.icao!==airport || !code || !Number.isFinite(item.first) || !Number.isFinite(item.last)) return;
    const row=types.get(code)||{first:item.first,last:item.last,regs:new Map(),visits:0,discoveries:0,automatic:0};
    if (auto) {row.discoveries++;row.automatic+=item.visits||1;}
    else row.visits++;
    if (item.registration) {
        const key=item.registration.toUpperCase().replace(/[^A-Z0-9]/g,"");
        const reg=row.regs.get(key)||{label:item.registration,first:item.first,last:item.last,personal:0,auto:0};
        reg.first=Math.min(reg.first,item.first);reg.last=Math.max(reg.last,item.last);
        if (auto) reg.auto+=item.visits||1;
        else reg.personal++;
        row.regs.set(key,reg);
      }
    row.first=Math.min(row.first,item.first);
    row.last=Math.max(row.last,item.last);
    types.set(code,row);
  };
  const day=sastDate(Date.now());
  const read=async()=>{
    if (card.preview) return false;
    const reply=await card._hass.callWS({type:"ha_airport_traffic_za/watches",icao:airport,view:airport,
        action:mode?"discovery":"favourites",...(mode?{discovery_mode:mode}:{})});
      discovery=reply.discovery;
      rarity=reply.local_types||{};
    if (!Array.isArray(reply.favourites)) return false;
    for (const row of logRows(reply.favourites)) add(row,false);
    for (const row of reply.discovery?.aircraft||[]) add(row,true);
    return true;
  };
  const archive=async()=>{
    const data=await card._hass.callWS({...historyCommand(card),day,from_minute:0,until_minute:1440});
    if (card.icao!==airport || !Array.isArray(data.frames)) return false;
    for (const scene of sceneIndex(card,data.frames).rows) {
      const id=identityCheck(scene.p);
      if (!id.type || id.warning || scene.p.uncertain) continue;
      const row=today.get(id.type)||{total:0,out:0,land:0};
      row.total++;
      if (scene.rotor==="out" || !scene.airborne && !scene.rotor && scene.takeoff) row.out++;
      if (scene.rotor==="in" || !scene.airborne && !scene.rotor && !scene.takeoff) row.land++;
      today.set(id.type,row);
    }
    return true;
  };
  const [saved,history]=await Promise.all([read().catch(()=>false),archive().catch(()=>false)]);
  return {saved,history,types,today,discovery,rarity};
}

function sceneIndex(card,frames) {
  for (const frame of frames) for (const p of frame.planes) applyArchiveTypes(card,[p]);
  const tracks=indexFlights(frames);
  const archive={icao:card.icao,data:card.data,session:{tracks}};
  archive.session.matches=recordingMatches(archive,frames);
  const rows=runwayClips(archive,frames).filter(supported).concat(airborneScenes(archive,tracks))
    .sort((a,b)=>b.p.time-a.p.time);
  return {tracks,rows};
}

function browseScenes(card,restore,code="") {
  const dialog=document.createElement("dialog");
  dialog.className="alerts library-dialog scene-library";
  dialog.setAttribute("aria-label","Highlights library");
  const categories=["All movements","Takeoffs","Landings","Approaches","Helicopters","Hover phases","Climbs","Turns","Descents"];
  dialog.innerHTML=`<div class="alert-top"><strong>${esc(card.icao)} · Highlights library</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body">
      <input type="search" placeholder="Flight, registration, type or airline" aria-label="Find aircraft" maxlength="80">
      <div class="scene-fields">
        <select aria-label="Highlight date">${dateChoices(card.preview?2:168)}</select>
        <select aria-label="Highlight movement">${categories.map(k=>`<option>${k}</option>`).join("")}</select>
        <label>From · SAST<input type="text" data-sast placeholder="HH:MM" maxlength="5" autocomplete="off" value="00:00"></label>
        <label>Through · SAST<input type="text" data-sast placeholder="HH:MM" maxlength="5" autocomplete="off" value="23:59"></label>
      </div>
      <div class="scene-tools">
        <select aria-label="Saved highlight searches"></select>
        <button class="watch save-scene">Save filter</button>
        <button class="watch all-scenes" disabled>Play all</button>
      </div>
      <small role="status"></small><div class="library-results"></div>
    </div>`;
  card.shadowRoot.append(dialog);
  const [day,kind]=dialog.querySelectorAll("select");
  const [search,from,to]=dialog.querySelectorAll("input");
  const status=dialog.querySelector("[role=status]"),list=dialog.querySelector(".library-results");
  const command=historyCommand(card);
  let seq=0,rows=[],tracks,frames,selection,playlist,filtered=[];
  const owner=JSON.stringify(["airport-scene-searches",card._hass.user?.id,card.icao]);
  const saved=dialog.querySelector(".scene-tools select"),save=dialog.querySelector(".save-scene");
  const play=dialog.querySelector(".all-scenes");
  let presets=[];
  try {
    const data=JSON.parse(localStorage.getItem(owner));
    if (Array.isArray(data)) presets=data.filter(f=>categories.includes(f?.kind) &&
      [f.search,f.from,f.to].every(v=>typeof v==="string" && v.length<=80)).slice(0,25);
  } catch {}
  const fields=()=>({kind:kind.value,search:search.value.trim(),from:from.value,to:to.value});
  function apply(f) {
    search.value=f.search;kind.value=f.kind;from.value=f.from;to.value=f.to;
  }
  if (restore && [...day.options].some(o=>o.value===restore.day)) {
    day.value=restore.day;
    apply(restore);
  }
  if (code) search.value=code;
  const matchPreset=()=>presets.findIndex(f=>Object.keys(fields()).every(k=>fields()[k]===f[k]));
  function menu() {
    saved.replaceChildren(new Option("Saved filters",""));
    presets.forEach((f,i)=>saved.add(new Option([f.search,f.kind,f.from+"–"+f.to].filter(Boolean).join(" · "),i)));
  }
  menu();
  saved.onchange=()=>{if (saved.value!=="") {apply(presets[+saved.value]);draw();}};
  save.onclick=()=>{
    const i=matchPreset();
    if (i>=0) presets.splice(i,1);
    else if (presets.length>=25) {status.textContent="Remove a saved filter first (25 maximum).";return;}
    else presets.unshift(fields());
    menu();draw();
    try {localStorage.setItem(owner,JSON.stringify(presets));}
    catch {status.textContent="Browser storage unavailable · Changes last until closed.";}
  };
  play.onclick=()=>{if (filtered.length) {playlist=filtered;dialog.close();}};
  const matches=c=>{
    switch (kind.value) {
      case "Takeoffs": return c.rotor==="out" || !c.airborne && !c.rotor && c.takeoff;
      case "Landings": return c.rotor==="in" || !c.airborne && !c.rotor && !c.takeoff;
      case "Helicopters": return !!c.rotor;
      case "Hover phases": return !!c.rotor && !c.airborne;
      case "Approaches": return c.kind==="Approach" || !c.airborne && !c.rotor && !c.takeoff && (c.leg.entry||0)<.39;
      case "Climbs": return c.kind==="Climbing flight" || c.rotor==="rise";
      case "Descents": return c.kind==="Descending flight" || c.rotor==="sink";
      case "Turns": return c.kind==="Banking turn";
      default:return true;
    }
  };
  function draw() {
    const q=normal(search.value),start=minute(from)*60000,end=(minute(to)+1)*60000;
    const idx=matchPreset();
    saved.value=idx<0?"":String(idx);
    save.textContent=idx<0?"Save filter":"Remove filter";
    save.disabled=!(end>start);
    play.disabled=true;filtered=[];
    list.replaceChildren();
    if (!(end>start)) {status.textContent="Use HH:MM (00:00–23:59 SAST) in increasing order.";return;}
    const items=rows.filter(c=>{
      const p=c.p,time=(p.time+7200000)%86400000;
      return time>=start && time<end && matches(c) &&
        normal([p.name,p.registration,p.type,p.airline,p.id,c.end].join(" ")).includes(q);
    });
    filtered=items;play.disabled=!items.length;
    status.textContent=items.length?`${items.length} playable · Report times in SAST · Motion illustrated`:"No supported scenes in this interval.";
    function page(start) {
      for (const c of items.slice(start,start+40)) {
        const p=c.p,button=document.createElement("button");
        button.className="scene-play";
        const caption=[p.type,p.registration,c.end?"RWY "+c.end:"",c.airborne?"Between reports":c.confidence].filter(Boolean);
        button.innerHTML=`<time>${clock(p.time,true)}</time><span>${modelPreview(p)}<b>${esc(p.name||p.id)} · ${esc(c.kind)}</b>
          <small>${esc(caption.join(" · "))}</small></span><strong>▶</strong>`;
        button.onclick=()=>{
          if (c.airborne || c.rotor) {
            const points=tracks.get(p.trackKey);
            selection={points,id:p.id,name:p.name||p.id,registration:p.registration,
              startJourney:true,sceneStart:points[p.position-1].time,sceneHover:kind.value==="Hover phases"};
          } else selection={airport:true,name:card.icao,id:"airport-replay",day:day.value,points:frames,
            target:{key:p.key,id:p.id,time:p.time,batch:frames[c.index].time}};
          dialog.close();
        };
        list.append(button);
      }
      if (items.length>start+40) {
        const more=document.createElement("button");
        more.className="watch";
        more.textContent="Show more";
        more.onclick=()=>{more.remove();page(start+40);};
        list.append(more);
      }
    }
    page(0);
    if (restore) {
      while (list.querySelector(".watch") && list.children.length<restore.count)
        list.querySelector(".watch").click();
      list.scrollTop=restore.scroll;
      dialog.querySelector(".library-body").scrollTop=restore.body;
      restore=null;
    } else list.scrollTop=0;
  }
  async function load() {
    const token=++seq;
    rows=[];filtered=[];play.disabled=true;list.replaceChildren();
    status.textContent="Checking local reports…";
    try {
      const result=await card._hass.callWS({...command,day:day.value,from_minute:0,until_minute:1440});
      if (seq!==token || !dialog.open || !dialog.isConnected) return;
      frames=result.frames||[];
      ({tracks,rows}=sceneIndex(card,frames));
      draw();
    } catch {
      if (seq===token) status.textContent="Could not load local history. Try another date.";
    }
  }
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if (!dialog.isConnected) return;
    const state={...fields(),day:day.value,scroll:position,body:outer,count:list.children.length};
    dialog.remove();
    if (playlist && card.icao===command.icao) {
      playLibrary(card,playlist,state);
      if (!card.matches(":fullscreen,[wide-map]")) {
        card.director.tvEntered=true;
        fullscreen(card);
      } else card.render();
    } else if (selection && card.icao===command.icao) {
      showHistory(card,{...selection,sceneFilters:state});
      card.shadowRoot.querySelector(".scope")?.scrollIntoView({block:"start"});
    } else card.shadowRoot.querySelector('[data-action="scenes"]')?.focus({preventScroll:true});
  };
  let position=0,outer=0;
  dialog.addEventListener("click",e=>{
    if (e.target.closest(".scene-play,.all-scenes")) {
      position=list.scrollTop;
      outer=dialog.querySelector(".library-body").scrollTop;
    }
  },true);
  day.onchange=load;
  search.oninput=kind.onchange=from.oninput=to.oninput=draw;
  dialog.showModal();
  load();
}

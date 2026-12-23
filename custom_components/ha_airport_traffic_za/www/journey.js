// An edit list points into the recording. No inferred coordinates or times
// enter the reports used by charts, history, GPX or the movement counters.
import { animateStrips, rollStrip, runwayLeg } from "./airport-motion.js";
import { flightCurve } from "./landing.js";
import { matchRunway, strip } from "./runway-evidence.js";
import { flightScene, airScene, helicopter, rotorAt, rotorPhase, rotorPhases, rotorSample } from "./rotor.js";
import { aircraftIcon, identityCheck } from "./tracking.js";
import { clock, esc } from "./ui.js";

const clamp=t=>Math.max(0,Math.min(1,t));
export const journeyTime=r=>r.playing?clamp(1-(r.next-Date.now())/r.duration):r.journey.fraction;

// Use the same evidence for the browser, Journey and Airport TV.
export function flightHighlight(a,b,steps) {
  if (helicopter(a)) return airScene(a,b,steps);
  if (a.ground || b.ground || a.gap || b.gap || steps.length<3 ||
      a.type!==b.type || helicopter(b) || [a,b].some(p=>identityCheck(p).warning ||
        !Number.isFinite(p.alt) || !Number.isFinite(p.speed) || p.speed<15)) return;
  const scene=flightScene(a,b,steps);
  if (b.approach) scene.kind="Approach";
  if (scene.kind!=="Cruise") return scene;
}

// Offer a clearly labelled what-if ending only for an uninterrupted descent
// which the normal runway model can draw. Retain the original visit verbatim.
export function illustratedFinal(card) {
  const session=card.session;
  if (!session?.archived || session.airport || card.director || session.outcome || card.replay?.journey) return;
  const points=(card.replay?.points||session.points)?.slice(-2);
  if (points?.length!==2) return;
  const [a,b]=points;
  if (!b.approach || b.outcome || b.ground || a.ground || helicopter(a) || helicopter(b) ||
      a.maneuver || a.uncertain || a.gap || identityCheck(a).warning ||
      !(b.time>a.time && b.time-a.time<=180000 && a.alt>b.alt && b.vertical< -150 &&
        b.speed>=35 && b.speed<=225 && b.runway_hint && b.runway_hint===a.runway_hint)) return;
  const view={icao:card.icao,data:card.data,session:{...session,outcome:"Possible landing"},replay:{points}};
  const leg=buildJourney(view).at(-1);
  if (leg?.leg && !leg.leg.takeoff && leg.index===leg.to) return leg;
}

export function buildJourney(card) {
  const {points}=card.replay,segments=[],last=points.length-1;
  function roll(i,j,departure) {
    const a=j==null?{...points[i],outcome:card.session.outcome||points[i].outcome}:points[i];
    const b=points[j],event=departure?b:b||a;
    if ([a,b].some(p=>p && (p.gap || p.maneuver || p.uncertain || identityCheck(p).warning))) return;
    if (helicopter(event)) return;
    const match=matchRunway(card,event,points[(departure?j:i)-1],event.station);
    if (!["Matched","Strong estimate"].includes(match.confidence)) return;
    const view={icao:card.icao,data:card.data,session:{matches:new Map([[event,match]])}};
    const leg=runwayLeg(view,a,b);
    if (!leg || !!leg.takeoff!==departure) return;
    // A measured ground fix must join the runway in the direction of
    // travel. Leave incompatible taxi positions as a report change.
    const fix=leg.p;
    if (Number.isFinite(fix.track) && Math.abs((fix.track-leg.angle+540)%360-180)>35 ||
        Number.isFinite(fix.speed) && (fix.speed<0 || fix.speed>380) ||
        (departure?fix.vertical< -200:fix.vertical>200)) return;
    const ground=departure?a:b;
    if (ground && !leg.exit) {
      const axis=strip(card,leg.end);
      const along=axis.along(ground);
      if (axis.offset(ground)>.12 || along<-.05 || along>1.05) return;
      const anchor=departure?leg.steps.findIndex(([u])=>u>=.68):0;
      const join=leg.steps[anchor][1];
      if (departure?along>=axis.along(join):along<=Math.max(0,axis.along(join))) return;
      if (departure) {
        const start=leg.steps[0][1];
        for (const step of leg.steps.slice(0,anchor)) {
          const weight=(axis.along(join)-axis.along(step[1]))/(axis.along(join)-axis.along(start));
          step[1]={x:step[1].x+weight*(ground.x-start.x),y:step[1].y+weight*(ground.y-start.y)};
        }
      } else {
        const start=Math.max(0,axis.along(join)),end=axis.along(leg.steps.at(-1)[1]);
        for (const step of leg.steps.slice(1)) {
          const weight=clamp((axis.along(step[1])-start)/(end-start));
          const base=axis.at(start);
          step[1]={x:base.x+(ground.x-base.x)*weight,y:base.y+(ground.y-base.y)*weight};
        }
      }
    }
    const label=departure?"Departure":b?"Landing":"Landing · Unconfirmed";
    const ms=Math.round(leg.model.seconds*1000*(1-leg.entry));
    segments.push({index:i??j,to:j??i,leg,steps:leg.steps,ms,label:label+" · RWY "+leg.end});
    return true;
  }
  if (points[0].event==="departure") roll(null,0,true);
  for (let i=0;i<last;i++) {
    const a=points[i],b=points[i+1],dt=b.time-a.time;
    const gap=b.gap || a.uncertain || b.uncertain || dt<=0 || dt>330000;
    const rotor=!gap && rotorAt(card,points,i);
    if (rotor) {
      segments.push({index:i,to:i+1,leg:rotor,steps:rotor.steps,ms:rotor.model.seconds*1000,
        label:rotor.kind+" · "+rotor.confidence});
      continue;
    }
    if (!gap && a.ground!==b.ground && roll(i,i+1,!!a.ground)) continue;
    const steps=gap || a.ground!==b.ground || a.maneuver || b.maneuver?[]:
      flightCurve(a,b,points[i-1],points[i+2]);
    const move=steps.length>2;
    const film=move && flightHighlight(a,b,steps);
    segments.push({index:i,to:i+1,gap,film,steps:move?steps:[],ms:move?Math.min(7500,Math.max(1800,dt/42)):1100,
      label:film?film.kind:gap?"Coverage gap · No interpolation":!move?"Report change · No interpolation":
        a.ground?"Ground track":b.approach?"Approach":b.vertical>125?"Climb":b.vertical< -125?"Descent":"Flight"});
  }
  if (["Probable landing","Possible landing"].includes(card.session.outcome||points[last].outcome)) {
    roll(last,null,false);
  }
  // The rail is in elapsed seconds. Only a runway extension outside the
  // recorded interval needs an estimated duration, never stored as a fix.
  let cursor=0;
  for (const s of segments) {
    const a=points[s.index],b=points[s.to];
    s.start=cursor;
    s.span=Math.max(.01,(b.time-a.time)/1000);
    s.origin=a.time;
    if (s.index===s.to) {
      const km=s.steps.slice(1).reduce((d,[,p],i)=>d+Math.hypot(p.x-s.steps[i][1].x,p.y-s.steps[i][1].y),0);
      s.span=Math.max(8,Math.round(km*3600/(1.852*Math.max(30,a.speed||120)*.72)));
      if (s.leg.takeoff) s.origin-=s.span*1000;
    }
    cursor+=s.span;
  }
  return segments;
}

function autoLayout(j) {
  const s=j.segments[j.slot];
  j.layout=s.film?"Split":s.leg?s.leg.rotor || !s.leg.takeoff?"Cinema":"Split":"Cockpit";
}

// Only extend a manual Journey. Normal replay is a frozen snapshot.
// Preserve the active segment's clock, including a paused endpoint.
export function extendJourney(card) {
  const r=card.replay,j=r?.journey;
  if (!j || r.automatic || card.session.archived || card.scrubbing) return;
  const live=card.session.points;
  const tail=r.points.at(-1),anchor=live.findIndex(p=>p.time===tail.time);
  if (anchor<0 || (anchor===live.length-1 && live[anchor]===tail)) return;
  const active=j.segments[j.slot],t=journeyTime(r);
  const time=active.origin+1000*active.span*t;
  // Respect Follow's rolling buffer. If the cursor itself would be evicted,
  // keep the snapshot intact and offer Go live instead of jumping forward.
  const skip=Math.max(0,r.points.length-anchor-1);
  if (skip>active.index) return;
  r.points=[...r.points.slice(skip,-1),...live.slice(anchor)];
  const segments=buildJourney(card);
  const slot=segments.findIndex(s=>s.index===active.index-skip && s.to===active.to-skip);
  j.total=segments.at(-1).start+segments.at(-1).span;
  j.segments=segments;
  j.added=(j.added||0)+live.length-anchor-1;
  const target=slot>=0?slot:Math.max(0,segments.findLastIndex(s=>s.origin<=time));
  const s=segments[target];
  cue(card,target,slot>=0?t:(time-s.origin)/(1000*s.span),r.playing);
}

// Re-evaluate against the live buffer, even when replay is a frozen snapshot.
// A subsequent taxi report must not bury a supported arrival.
function latestLanding(card) {
  const {session}=card;
  if (card.director || session.archived || session.airport) return;
  const points=session.points;
  if (!points.some((p,i)=>i && p.ground && !points[i-1].ground)) return;
  const segments=buildJourney({data:card.data,icao:card.icao,session,replay:{points}});
  return segments.findLast(s=>s.index!==s.to && s.leg && !s.leg.takeoff &&
    (s.leg.rotor?s.leg.rotor==="in":points[s.index].approach));
}

export function landingButton(card) {
  const landing=latestLanding(card);
  if (!landing) return "";
  const fix=card.session.points[landing.to];
  const fresh=fix.time!==card.session.watchedLanding;
  return `<span class="landing-cue" role="status">${fresh?"Landing replay available · ":""}${clock(fix.time,true)} SAST
    <button data-action="watch-landing">Watch landing</button></span>`;
}

function cue(card,slot,fraction,playing) {
  const r=card.replay,j=r.journey;
  j.slot=Math.max(0,Math.min(j.segments.length-1,slot));
  const segment=j.segments[j.slot];
  if (j.auto) autoLayout(j);
  j.fraction=clamp(fraction);
  if (j.fraction===1 && j.slot===j.segments.length-1) j.added=0;
  r.index=j.fraction===1?segment.to:segment.index;
  r.playing=playing;
  r.duration=segment.ms/card.rate;
  r.next=Date.now()+(1-j.fraction)*r.duration;
}

export function journeyAction(card,action,value) {
  if (action==="watch-landing") {
    const landing=latestLanding(card);
    if (!landing) return;
    const points=card.session.points.slice();
    card.session.watchedLanding=points[landing.to].time;
    card.replay={points,index:landing.index,playing:false};
    journeyAction(card,"journey");
    const j=card.replay.journey;
    j.auto=true;
    cue(card,j.segments.findIndex(s=>s.index===landing.index && s.to===landing.to),0,true);
    return;
  }
  const r=card.replay,j=r.journey;
  if (action==="illustrate-final") {
    if (!illustratedFinal(card)) return;
    const projected=buildJourney({icao:card.icao,data:card.data,
      session:{...card.session,outcome:"Possible landing"},replay:{points:r.points}});
    const last=projected.at(-1);
    if (!last?.leg || last.index!==last.to) return;
    last.label="Illustrated final · "+last.label;
    r.journey={segments:projected,total:last.start+last.span,layout:"Cockpit",zoom:card.zoom,overview:r.overview};
    r.overview=false;
    cue(card,projected.length-1,0,true);
    return;
  }
  if (action==="journey") {
    r.playing=false;
    if (j) {
      card.zoom=j.zoom;
      r.overview=j.overview;
      delete r.journey;
    } else {
      const segments=buildJourney(card);
      if (!segments.length) return;
      const last=segments.at(-1);
      r.journey={segments,total:last.start+last.span,layout:"Cockpit",zoom:card.zoom,overview:r.overview};
      r.overview=false;
      const highlight=card.session.highlight;
      const slot=card.session.sceneStart!=null?
        segments.findIndex(s=>s.index!==s.to && r.points[s.index].time===card.session.sceneStart):
        highlight?segments.findIndex(s=>sceneCategory(s)===highlight):-1;
      if (slot>=0) r.journey.auto=true;
      const mode=segments[slot]?.leg?.rotor;
      const hover=mode && card.session.sceneHover?rotorPhases[mode].find(([,name])=>/hover/i.test(name)):null;
      cue(card,Math.max(0,slot),hover?.[0]||0,true);
    }
    return;
  }
  const n=j.segments.length,t=journeyTime(r);
  if (action==="journey-reference") {
    j.hideReport=!j.hideReport;
    return;
  }
  if (action==="journey-size") {
    j.size=({Balanced:"Film",Film:"Radar",Radar:"Balanced"})[j.size||"Balanced"];
    return;
  }
  if (action==="journey-evidence") {
    j.evidence=!j.evidence;
    return;
  }
  if (action==="journey-layout") {
    if (j.auto) {j.auto=false;j.layout="Cockpit";}
    else if (j.layout==="Cinema") {j.auto=true;autoLayout(j);}
    else j.layout=j.layout==="Cockpit"?"Split":"Cinema";
    return;
  }
  if (action==="advance") {
    if (j.slot+1===n) cue(card,j.slot,1,false);
    else cue(card,j.slot+1,0,true);
  } else if (action==="seek-journey") {
    const pos=Math.max(0,Math.min(j.total,value));
    const slot=j.segments.findLastIndex(s=>pos>=s.start);
    const s=j.segments[slot];
    cue(card,slot,pos===j.total?1:(pos-s.start)/s.span,false);
  } else if (action==="scrub") {
    const pos=j.segments.findIndex(s=>s.index===value && !(value===0 && s.leg?.takeoff && s.to===0));
    if (pos<0) cue(card,n-1,1,false);
    else cue(card,pos,0,false);
  } else if (action==="play-follow" && t>=1 && j.slot===n-1) cue(card,0,0,true);
  else cue(card,j.slot,t,action==="play-follow"?!r.playing:r.playing);
}

export function journeyCentre(card) {
  const r=card.replay,segment=r.journey.segments[r.journey.slot];
  const points=[r.points[segment.index],r.points[segment.to],...segment.steps.map(s=>s[1])];
  const mid=k=>(Math.min(...points.map(p=>p[k]))+Math.max(...points.map(p=>p[k])))/2;
  const x=mid("x"),y=mid("y");
  const tight=segment.leg?.rotor || /Approach|Ground|Descent/.test(segment.label);
  const radius=Math.max(tight?1:segment.leg?2:4,...points.map(p=>(tight?1.14:1.28)*Math.hypot(p.x-x,p.y-y)));
  card.zoom=Math.max(1,Math.min(8,card.data.radius_km/radius));
  return [x,y];
}

function clockLabel(s,t) {
  return (s.index===s.to?"Est. ":"Replay · ")+clock(s.origin+1000*s.span*t,true)+" SAST";
}

function duration(seconds) {
  const n=Math.round(seconds);
  return n<60?n+" s":Math.floor(n/60)+"m "+String(n%60).padStart(2,"0")+"s";
}

export function liveUpdates(card) {
  if (!card.replay || card.session.archived || card.lost) return "";
  const n=card.session.points.filter(p=>p.time>card.replay.points.at(-1).time).length;
  const added=card.replay.journey?.added;
  if (added && !n) return `${added} new live report${added===1?"":"s"} added`;
  return n?`${n} new live report${n===1?"":"s"} · Go live to catch up`:"";
}

function chapters(j) {
  return j.segments.map((s,i)=>{
    const label=s.label.split(" · ")[0];
    if (!s.leg && !s.gap && i && j.segments[i-1].label===s.label) return "";
    const kind=s.leg?"runway":s.steps.length?"track":"gap";
    const phases=s.leg?.rotor?rotorPhases[s.leg.rotor]:s.leg?.takeoff?[[0,"Roll"],[.54,"Lift-off"],[.7,"Initial climb"]]:
      s.leg?.entry===.51?[[.51,"Rollout"]]:s.leg?[[0,"Final"],[.39,"Flare"],[.51,"Touchdown"],[.57,"Rollout"]]:[[0,s.gap?"Gap · "+duration(s.span):label]];
    const entry=s.leg?.entry||0;
    return phases.filter(([u])=>u>=entry).map(([u,name])=>{
      const time=s.start+s.span*(u-entry)/(1-entry);
      return `<button data-action="journey-cue" data-second="${time}" data-slot="${i}" class="${kind}" aria-pressed="false" title="${esc(s.label)}">${esc(name)}</button>`;
    }).join("");
  }).join("");
}

export function sceneCategory(s) {
  if (s.film?.rotor) return "Flight";
  if (!s.leg?.rotor) return "";
  return s.leg.rotor==="in"?"Landing":s.leg.rotor==="out"?"Takeoff":"Hover";
}

function evidence(r,s) {
  const {journey:j,points}=r,leg=s.leg||s.film;
  const a=points[s.index],b=points[s.to];
  const fix=p=>[clock(p.time,true),p.ground?"Ground":Number.isFinite(p.alt)?Math.round(p.alt)+" ft MSL":"Altitude unavailable",
    Number.isFinite(p.speed)?Math.round(p.speed)+" kt":"Speed unavailable"].join(" · ");
  let reason;
  if (s.gap) reason=a.uncertain || b.uncertain?"Uncertain report":b.break_reason==="restart"?"History restored after restart":
    b.break_reason==="missing"?"Aircraft missing between scans":"Gap between reports";
  else if ([a,b].some(p=>identityCheck(p).warning)) reason="Conflicting aircraft identification";
  else if (a.maneuver || b.maneuver) reason="Manoeuvre flagged";
  else if (leg) reason=leg.reason || "Runway alignment and movement evidence";
  else if (a.ground!==b.ground) reason="Ground transition lacks a compatible speed, height or trend";
  else if (a.gap) reason="First report after a gap · The curve needs a continuous track";
  else if (a.x===b.x && a.y===b.y) reason="No change in reported position";
  else if (!s.steps.length) reason="Distance exceeds the movement limit for this report interval";
  else if (helicopter(a)) reason="Map path only · The helicopter scene needs compatible speeds, heights and identification";
  else reason="Path estimated between fixes";
  const ids=[s.index,s.to];
  if (leg?.confidence==="Estimated transition") ids.push(leg.takeoff?s.to+1:s.index-1);
  const distance=Math.hypot(a.x-b.x,a.y-b.y);
  return `<div class="journey-evidence">
    <button data-action="journey-evidence" aria-expanded="${!!j.evidence}">Replay evidence ${j.evidence?"▴":"▾"}</button>
    ${j.evidence?`<div><b>Recorded · SAST</b>
      ${[...new Set(ids)].sort((x,y)=>x-y).map(i=>`<small>${i+1} · ${fix(points[i])}</small>`).join("")}
      ${a!==b && Number.isFinite(distance)?`<small>Active pair · ${distance.toFixed(2)} km apart · ${duration(s.span)}</small>`:""}
      <b>${esc(leg?.confidence || (s.steps.length?"Estimated path":"Reports only"))}</b>
      <small>${esc(reason)}</small>
      ${leg?`<small>Illustrated path and phase timing${leg.rotor && leg.base===null?" · Pad elevation unknown":""}</small>`:""}</div>`:""}
  </div>`;
}

export function journeyControls(card,back,profile) {
  const r=card.replay,j=r.journey,s=j.segments[j.slot];
  const t=journeyTime(r),last=j.segments.at(-1);
  const pins=j.segments.map(s=>`<i class="${s.leg?"runway":s.steps.length?"track":"gap"}" style="width:${100*s.span/j.total}%"></i>`).join("");
  const contact=card.session.archived?"":card.lost?"Watching for contact":r.returned?"Contact restored · Go live to rejoin":"Following in background";
  const updates=liveUpdates(card);
  const rotorMissing=helicopter(r.points[r.index]) && !j.segments.some(s=>s.leg?.rotor || s.film);
  return `<div class="timeline journey-player" data-layout="${j.layout}" data-size="${j.size||"Balanced"}">
    <button data-action="play-follow">${r.playing?"Pause":t===1 && s===last?"Replay":"Play"}</button>
    <div class="journey-rail"><input data-journey type="range" min="0" step="any" max="${j.total}" value="${s.start+s.span*t}" aria-label="Journey progress">
    <div class="chapter-bar">${pins}</div></div>
    <button data-action="live-follow">Go live</button>
    <div class="play-options">${back}<button data-action="journey">Exit journey</button>
    ${s.steps.length && !card.motion.matches?`<button data-action="journey-reference" aria-pressed="${!j.hideReport}">${j.hideReport?"Show":"Hide"} reported marker</button>`:""}
    ${landingButton(card)}${j.added?`<button data-action="journey-cue" data-second="${j.total}">Latest report</button>`:""}
    <button data-action="rate">${card.rate}×</button>
    ${card.matches(":fullscreen,[wide-map]")?"":`<button data-action="journey-size" title="Cycle balanced, larger film and larger radar">${j.size||"Balanced"} ↻</button>`}${card.cockpit?`<button data-action="journey-layout" title="Cycle cockpit, split, cinema and automatic phase views">${j.auto?"Auto · ":""}${j.layout} ↻</button>`:`<button data-action="cockpit">Journey Director</button>`}</div>
    <div class="chapters" aria-label="Journey chapters">${chapters(j)}</div>
    ${contact?`<small role="status" class="journey-contact">${r.automatic?"Automatic replay · ":""}${contact} · ${updates?updates+" · ":""}${r.points.length} reports · ${duration((r.points.at(-1).time-r.points[0].time)/1000)} · ${esc(card.session.outcome||r.points.at(-1).phase||"Last fix")}</small>`:""}
    <div class="journey-body"><div class="journey-shot"><b>${esc(s.label)}</b> · ${j.slot+1}/${j.segments.length}
    ${s.gap?`<small>${duration(s.span)} · ${clock(s.origin,true)} – ${clock(r.points[s.to].time,true)} SAST
      ${t<1?`<button data-action="journey-cue" data-second="${s.start+s.span}">Jump to next report</button>`:""}</small>`:""}
    ${rotorMissing?"<small>No helicopter scene · Flight needs consecutive reliable airborne reports. Landing needs a compatible ground report. Signal loss alone is insufficient.</small>":""}
    <small data-journey-clock>${clockLabel(s,t)}</small><small data-journey-phase></small>
    ${(s.leg || s.film) && (!card.cockpit || j.layout==="Cockpit")?rollStrip([s.leg||s.film],card):""}
    </div><div class="journey-data"><small class="report-info">Reported · ${r.points[r.index].ground?"Ground":Number.isFinite(r.points[r.index].alt)?Math.round(r.points[r.index].alt)+" ft MSL":"—"} · ${Number.isFinite(r.points[r.index].speed)?Math.round(r.points[r.index].speed)+" kt":"—"}</small><small>Report ${r.index+1}/${r.points.length} · ${clock(r.points[r.index].time,true)} SAST · Tap graph dots to seek</small>
    ${evidence(r,s)}${profile}</div></div></div>`;
}

export function journeyStage(card) {
  const j=card.replay?.journey;
  if (!j || !card.cockpit || card.minimalDeck || j.layout==="Cockpit") return "";
  const s=j.segments[j.slot];
  if (!s.leg && !s.film) return "";
  return `<section class="journey-stage" data-film="${j.layout}">${rollStrip([s.leg||s.film],card)}</section>`;
}

// Sample both the curved flight segments and the more sparsely timed
// runway poses using their actual offsets, including a paused seek.
function sample(card,s,t) {
  const {points}=card.replay,a=points[s.index],b=points[s.to];
  const i=Math.max(1,s.steps.findIndex(row=>row[0]>=t));
  const l=s.steps[i-1],h=s.steps[i],u=(t-l[0])/(h[0]-l[0]);
  const mix=(a,b,v)=>Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*v:null;
  const pos={x:mix(l[1].x,h[1].x,u),y:mix(l[1].y,h[1].y,u)};
  if (!s.leg) return {...pos,track:mix(l[3],h[3],u),bank:mix(l[4],h[4],u),
    vertical:mix(a.vertical,b.vertical,t),alt:mix(a.alt,b.alt,t),speed:mix(a.speed,b.speed,t)};
  if (s.leg.rotor) return {...pos,...rotorSample(s.leg,a,b,i,u)};
  const {takeoff:out,p,angle}=s.leg,field=card.data.airport_elevation_ft;
  const {entry,model}=s.leg,phase=entry+t*(1-entry);
  const air=out?clamp((phase-.54)/.46):clamp(1-t/Math.max(.001,(.51-entry)/(1-entry)));
  const braking=clamp((phase-.51)/(s.leg.exit?.36:.49));
  const factor=out?clamp(phase/.85)**(model.seconds===11?1.14:model.seconds===8?.88:1):
    (1-braking)**(model.brake-1);
  const height=Number.isFinite(field) && Number.isFinite(p.alt)?Math.max(0,p.alt-field):null;
  return {...pos,track:(angle+360)%360,bank:0,
    alt:height==null?null:field+height*air**1.35,
    speed:mix(out && a.ground?a.speed||0:!out && b.ground?b.speed||0:0,p.speed,factor),
    vertical:mix(0,p.vertical,clamp(air*4))};
}

export function animateJourney(card,scale,deckMotion) {
  const r=card.replay,j=r.journey,s=j.segments[j.slot],root=card.shadowRoot;
  const reduced=card.motion?.matches,world=root.querySelector(".map .world");
  const t=journeyTime(r);
  // The incoming map is already projected for the new leg. Start it at
  // the previous projection and ease to rest without moving any fixes.
  const prev=j.camera;
  if (prev && prev.slot!==j.slot && world && r.playing && !reduced) {
    const x=300+(card.view[0]-prev.view[0])*prev.scale;
    const y=250-(card.view[1]-prev.view[1])*prev.scale;
    world.animate([{transform:`translate(${x}px,${y}px) scale(${prev.scale/scale}) translate(-300px,-250px)`},
      {transform:"none"}],{duration:Math.min(680,r.duration*.38),easing:"ease-out"});
  }
  j.camera={slot:j.slot,view:card.view.slice(),scale};
  if ((s.leg || s.film) && !reduced) {
    for (const box of root.querySelectorAll(".journey-body,.journey-stage")) {
      animateStrips(box,{duration:r.duration,delay:-t*r.duration,fill:"both"});
      if (!r.playing) for (const anim of box.getAnimations({subtree:true})) {
        anim.pause();anim.currentTime=0;
      }
    }
  }
  let marker,trace;
  const target=world?.querySelector(".target.locked")||world?.querySelector(".target");
  const screen=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
  const obs=screen(r.points[r.index]);
  if (world && s.steps.length && !reduced) {
    const [family,,icon]=aircraftIcon(identityCheck(r.points[r.index]).type);
    world.insertAdjacentHTML("beforeend",`<polyline class="journey-trace" pointer-events="none" fill="none" stroke="#ffd28a" stroke-width="2" stroke-dasharray="4 4"/>
      <g class="journey-marker" aria-label="Simulated position" pointer-events="none" fill="#ffd28a" stroke="#101c2b">
      <path data-family="${family}" d="${icon}"/>
      <title>Simulated position</title></g>`);
    marker=world.lastElementChild;
    trace=marker.previousElementSibling;
  }
  // Restrict UI text updates to a few per second. The symbol follows
  // the same clock even if a frame is dropped or a tab is backgrounded.
  let refresh=-Infinity;
  const cursors=root.querySelectorAll(".journey-body .profile-cursor");
  const draw=()=>{
    if (card.replay!==r || r.journey!==j || !card.isConnected) return;
    const u=journeyTime(r);
    const update=!r.playing || u===1 || Date.now()-refresh>=125;
    if (update) refresh=Date.now();
    if (update && !card.scrubbing) for (const slider of root.querySelectorAll("[data-journey]"))
      slider.value=s.start+s.span*u;
    // Single-fix runway extensions have only one measured endpoint.
    const reported=u===0 && (s.index!==s.to || !s.leg?.takeoff) ||
      u===1 && (s.index!==s.to || s.leg?.takeoff);
    const entry=s.leg?.entry||0,pose=entry+(1-entry)*u+1e-9;
    if (update) {
      for (const row of root.querySelectorAll(".journey-player .chapters")) {
        const current=[...row.children].findLast(el=>Number(el.dataset.slot)<=j.slot && Number(el.dataset.second)<=s.start+s.span*u+.0001);
        const old=row.querySelector('[aria-pressed="true"]');
        if (current && old!==current) {
          old?.setAttribute("aria-pressed","false");
          current.setAttribute("aria-pressed","true");
          const item=current.getBoundingClientRect(),area=row.getBoundingClientRect();
          if (item.top<area.top || item.bottom>area.bottom)
            row.scrollTop+=item.top-area.top-2;
        }
      }
      const label=reported?"Reported · "+clock(r.points[u===1?s.to:s.index].time,true)+" SAST":clockLabel(s,u);
      for (const el of root.querySelectorAll("[data-journey-clock],.replay-mark"))
        el.textContent=el.classList.contains("replay-mark") && s.steps.length && !reported?"Simulated · "+label:label;
      for (const input of root.querySelectorAll("[data-journey]")) input.setAttribute("aria-valuetext",s.label+" · "+label);
    }
    const phase=s.film?s.film.kind:!s.leg?"":s.leg.rotor?rotorPhase(s.leg.rotor,u):s.leg.takeoff?(pose<.54?"Runway roll":pose<.7?"Lift-off":"Climb"):
      pose<.39?"Final":pose<.51?"Flare":pose<.57 && entry<.51?"Touchdown":"Rollout";
    const p=reported?r.points[u===1?s.to:s.index]:s.steps.length?sample(card,s,u):null;
    const movement=!p || reported?"":Number.isFinite(p.vertical) && Math.abs(p.vertical)>80?(p.vertical>0?"↑ ":"↓ ")+Math.abs(Math.round(p.vertical))+" ft/min":
      Number.isFinite(p.track)?Math.round((p.track+360)%360)+"°":"";
    const text=[reported?"Reported":p?"Simulated":"Recorded reports",reported && s.leg?.rotor?"":phase,p?.ground?"Ground":Number.isFinite(p?.alt)?Math.round(p.alt)+" ft MSL":"",
      Number.isFinite(p?.speed)?Math.round(p.speed)+" kt":"",movement].filter(Boolean).join(" · ");
    if (update) for (const label of root.querySelectorAll("[data-journey-phase]"))
      if (label.textContent!==text) label.textContent=text;
    if (update && p && card.cockpit && !reduced) deckMotion(card,reported?p:r.points[r.index],reported?null:{...p,track:(p.track+360)%360});
    if (marker) {
      const [x,y]=screen(p);
      marker.setAttribute("transform",`translate(${x} ${y})`);
      if (update) {
        trace.setAttribute("points",s.steps.filter(([v])=>v<u).map(([,q])=>screen(q)).concat([[x,y]]).join(" "));
        const close=Math.hypot(x-obs[0],y-obs[1])<38;
        // At a recorded endpoint show only the reported aircraft.
        const exact=reported && close;
        marker.style.display=exact?"none":"";
        if (target) {
          target.style.visibility=!exact && (close || j.hideReport)?"hidden":"";
          target.style.opacity=exact?"1":".7";
        }
        const leaders=world.querySelector(".leaders");
        if (leaders) leaders.style.visibility=target?.style.visibility||"";
      }
      const size=j.size==="Film"?1.65:1;
      marker.firstElementChild.setAttribute("transform",`rotate(${p.track??0}) scale(${size*Math.cos((p.bank||0)*Math.PI/180)} ${size})`);
      if (s.index!==s.to && r.index===s.index)
        for (const line of cursors) line.style.transform="translateX("+line.dataset.advance*u+"%)";

    }
    if (r.playing && u<1) {
      if (reduced || !marker) card.tapeTimer=setTimeout(draw,250);
      else card.clipFrame=requestAnimationFrame(draw);
    }
  };
  draw();
}

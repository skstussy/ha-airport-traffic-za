// An edit list points into the recording. No inferred coordinates or times
// enter the reports used by charts, history, GPX or the movement counters.
import { animateStrips, rollStrip, runwayLeg } from "./airport-motion.js";
import { flightCurve } from "./landing.js";
import { matchRunway } from "./runway-evidence.js";
import { identityCheck } from "./tracking.js";
import { clock, esc } from "./ui.js";

const clamp=t=>Math.max(0,Math.min(1,t));
export const journeyTime=r=>r.playing?clamp(1-(r.next-Date.now())/r.duration):r.journey.fraction;

export function buildJourney(card) {
  const {points}=card.replay,segments=[],last=points.length-1;
  function roll(i,j,departure) {
    const a=j==null?{...points[i],outcome:card.session.outcome||points[i].outcome}:points[i];
    const b=points[j],event=departure?b:b||a;
    if ([a,b].some(p=>p && (p.gap || p.maneuver || p.uncertain || identityCheck(p).warning))) return;
    const match=matchRunway(card,event,points[(departure?j:i)-1],event.station);
    if (!["Matched","Strong estimate"].includes(match.confidence)) return;
    const view={icao:card.icao,data:card.data,session:{matches:new Map([[event,match]])}};
    const leg=runwayLeg(view,a,b);
    if (!leg || !!leg.takeoff!==departure) return;
    const label=departure?"Departure":b?"Landing":"Landing · Unconfirmed";
    segments.push({index:i??j,to:j??i,leg,steps:leg.steps,ms:9600,label:label+" · RWY "+leg.end});
    return true;
  }
  if (points[0].event==="departure") roll(null,0,true);
  for (let i=0;i<last;i++) {
    const a=points[i],b=points[i+1],dt=b.time-a.time;
    const gap=b.gap || a.uncertain || b.uncertain || dt<=0 || dt>330000;
    if (!gap && a.ground!==b.ground && roll(i,i+1,!!a.ground)) continue;
    const steps=gap || a.ground!==b.ground || a.maneuver || b.maneuver?[]:
      flightCurve(a,b,points[i-1],points[i+2]);
    const move=steps.length>2;
    segments.push({index:i,to:i+1,steps:move?steps:[],ms:move?Math.min(7500,Math.max(1800,dt/42)):1100,
      label:gap?"Coverage gap · No interpolation":!move?"Report change · No interpolation":
        a.ground?"Ground track":b.approach?"Approach":b.vertical>125?"Climb":b.vertical< -125?"Descent":"Flight"});
  }
  if (["Probable landing","Possible landing"].includes(card.session.outcome||points[last].outcome)) {
    roll(last,null,false);
  }
  return segments;
}

function cue(card,slot,fraction,playing) {
  const r=card.replay,j=r.journey;
  j.slot=Math.max(0,Math.min(j.segments.length-1,slot));
  const segment=j.segments[j.slot];
  j.fraction=clamp(fraction);
  r.index=j.fraction===1?segment.to:segment.index;
  r.playing=playing;
  r.duration=segment.ms/card.rate;
  r.next=Date.now()+(1-j.fraction)*r.duration;
}

export function journeyAction(card,action,value) {
  const r=card.replay,j=r.journey;
  if (action==="journey") {
    r.playing=false;
    if (j) {
      card.zoom=j.zoom;
      r.overview=j.overview;
      delete r.journey;
    } else {
      const segments=buildJourney(card);
      if (!segments.length) return;
      r.journey={segments,zoom:card.zoom,overview:r.overview};
      r.overview=false;
      cue(card,0,0,true);
    }
    return;
  }
  const n=j.segments.length,t=journeyTime(r);
  if (action==="advance") {
    if (j.slot+1===n) cue(card,j.slot,1,false);
    else cue(card,j.slot+1,0,true);
  } else if (action==="seek-journey") {
    const pos=Math.max(0,Math.min(n,value/100)),slot=Math.min(n-1,Math.floor(pos));
    cue(card,slot,(value-slot*100)/100,false);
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
  const radius=Math.max(segment.leg?2:4,...points.map(p=>1.24*Math.hypot(p.x-x,p.y-y)));
  card.zoom=Math.max(1,Math.min(8,card.data.radius_km/radius));
  return [x,y];
}

export function journeyControls(card,back,profile) {
  const r=card.replay,j=r.journey,s=j.segments[j.slot];
  return `<div class="timeline journey-player">
    <button data-action="play-follow">${r.playing?"Pause":journeyTime(r)===1?"Replay":"Play"}</button>
    <input data-journey type="range" min="0" max="${j.segments.length*100}" value="${Math.round(100*(j.slot+journeyTime(r)))}" aria-label="Journey progress">
    <button data-action="live-follow">Go live</button>
    <div class="play-options"><button data-action="journey">Exit journey</button>
    <button data-action="rate">${card.rate}×</button>${back}</div>
    <div class="journey-body"><b>${esc(s.label)}</b> · ${j.slot+1}/${j.segments.length}
    <small data-journey-phase></small>
    ${s.leg?rollStrip([s.leg],card):""}
    <small>Report ${r.index+1}/${r.points.length} · ${clock(r.points[r.index].time,true)} SAST · Tap graph dots to seek</small>
    ${profile}</div></div>`;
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
  const {takeoff:out,p,angle}=s.leg,field=card.data.airport_elevation_ft;
  const airborne=out?clamp((t-.54)/.46):clamp(1-t/.51);
  return {...pos,track:(angle+360)%360,bank:0,alt:mix(field,p.alt,airborne**1.35),
    speed:mix(0,p.speed,out?clamp(t/.85):1-clamp((t-.51)/.49)),
    vertical:mix(0,p.vertical,clamp(airborne*4))};
}

export function animateJourney(card,scale,deckMotion) {
  const r=card.replay,j=r.journey,s=j.segments[j.slot],root=card.shadowRoot;
  const reduced=card.motion?.matches,world=root.querySelector(".map .world");
  const t=journeyTime(r);
  if (s.leg && !reduced) {
    for (const box of root.querySelectorAll(".journey-body")) {
      animateStrips(box,{duration:r.duration,delay:-t*r.duration,fill:"both"});
      if (!r.playing) for (const anim of box.getAnimations({subtree:true})) {
        anim.pause();anim.currentTime=0;
      }
    }
  }
  let marker;
  if (world && s.steps.length && !reduced) {
    world.insertAdjacentHTML("beforeend",`<g class="journey-marker" pointer-events="none" fill="#ffd28a" stroke="#101c2b">
      <path d="M0 -11L3 -3L11 2V5L2 3L2 7L5 10H-5L-2 7L-2 3L-11 5V2L-3 -3Z"/>
      <text y="-17" text-anchor="middle" font-size="11" stroke-width="3" paint-order="stroke">Simulated</text></g>`);
    marker=world.lastElementChild;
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
      slider.value=Math.round(100*(j.slot+u));
    const phase=!s.leg?"":s.leg.takeoff?(u<.54?"Runway roll":u<.7?"Lift-off":"Climb"):
      u<.39?"Final":u<.51?"Flare":u<.57?"Touchdown":"Rollout";
    const p=s.steps.length?sample(card,s,u):null;
    const text=[p?"Simulated":"Recorded reports",phase,Number.isFinite(p?.alt)?Math.round(p.alt)+" ft MSL":"",
      Number.isFinite(p?.speed)?Math.round(p.speed)+" kt":""].filter(Boolean).join(" · ");
    if (update) for (const label of root.querySelectorAll("[data-journey-phase]"))
      if (label.textContent!==text) label.textContent=text;
    if (marker) {
      marker.setAttribute("transform",`translate(${300+(p.x-card.view[0])*scale} ${250-(p.y-card.view[1])*scale})`);
      marker.firstElementChild.setAttribute("transform",`rotate(${p.track}) scale(${Math.cos(p.bank*Math.PI/180)} 1)`);
      if (s.index!==s.to && r.index===s.index)
        for (const line of cursors) line.style.transform="translateX("+line.dataset.advance*u+"%)";
      if (update && card.cockpit) deckMotion(card,r.points[r.index],{...p,track:(p.track+360)%360});
    }
    if (r.playing && u<1) {
      if (reduced || !marker) card.tapeTimer=setTimeout(draw,250);
      else card.clipFrame=requestAnimationFrame(draw);
    }
  };
  draw();
}

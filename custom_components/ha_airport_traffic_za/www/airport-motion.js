// Purely visual transitions. Never append synthetic points to a recording.
import runways from "./runways.js";
import { aircraftIcon } from "./tracking.js";
import { clock, esc } from "./ui.js";

function strip(card,end) {
  const row=runways[card.icao]?.find(r=>r[0]===end || r[3]===end);
  if (!row || !card.data?.centre) return;
  const [lat,lon]=card.data.centre;
  const xy=i=>[(row[i]-lon)*111.195*Math.cos((row[i+1]+lat)*Math.PI/360),(row[i+1]-lat)*111.195];
  const [x,y]=xy(row[0]===end?1:4),[u,v]=xy(row[0]===end?4:1);
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
  if (!(len>.2)) return;
  return {at:t=>({x:x+t*dx,y:y+t*dy}),angle:Math.atan2(dx,dy)*180/Math.PI,
    along:p=>((p.x-x)*dx+(p.y-y)*dy)/len/len,
    offset:p=>Math.abs((p.x-x)*dy-(p.y-y)*dx)/len};
}

// A ground transition or a classified final is required. Losing a signal alone is never a landing.
function runwayLeg(card,a,b) {
  const takeoff=b?.event==="departure" && !b.ground && (!a || a.ground);
  const landing=a?.approach && !a.ground && (b?.event==="arrival" && b.ground ||
    !b && ["Probable landing","Possible landing"].includes(a.outcome));
  if ((!takeoff && !landing) || a?.maneuver || b?.maneuver || a?.uncertain || b?.uncertain || b?.gap) return;
  const p=takeoff?b:a, end=p.runway_hint || (takeoff?a:b)?.runway_hint;
  const axis=strip(card,end);
  if (!axis || (a && b && b.time<=a.time) || a?.runway_hint && b?.runway_hint && a.runway_hint!==b.runway_hint) return;
  const t=axis.along(p);
  if (axis.offset(p)>1.8 || (takeoff?t<.3:t>.6)) return;
  const at=axis.at;
  // Keep the roll on the centreline, even if the nearest fix is over the strip.
  const departure=t0=>at(Math.min(.88,t)*t0);
  const arrival=t0=>at(Math.max(0,t)+(.84-Math.max(0,t))*t0);
  const steps=takeoff?
    [[0,departure(.03),.65],[.2,departure(.1),.66],[.4,departure(.35),.68],[.55,departure(.68),.75],[.68,departure(1),.96],[1,p,1.12]]:
    [[0,p,1.12],[.39,arrival(0),.88],[.51,arrival(.18),.69],[.7,arrival(.66),.67],[.88,arrival(.91),.65],[1,arrival(1),.65]];
  return {p,end,steps,takeoff,angle:axis.angle,kind:takeoff?"Takeoff":a.outcome || "Landing"};
}

export function airportMotion(card) {
  const r=card.replay;
  if (!card.session?.airport || !r || r.illustrate===false) return [];
  const a=r.points[r.index],b=r.points[r.index+1];
  if (b?.gap) return [];
  const next=new Map((b?.planes||[]).map(p=>[p.trackKey,p]));
  const plans=[];
  for (const p of a.planes) {
    const q=next.get(p.trackKey);
    next.delete(p.trackKey);
    const leg=runwayLeg(card,p,q);
    if (leg) plans.push({...leg,source:p});
    else if (q && !p.uncertain && !q.uncertain && !q.gap && q.time>p.time && p.ground===q.ground &&
      Math.hypot(q.x-p.x,q.y-p.y)<(q.time-p.time)/1000*(p.ground ? .055 : .38)+.5)
      plans.push({p,source:p,steps:[[0,p,1],[1,q,1]]});
    else if (!q && b) plans.push({p,source:p,fade:true});
  }
  for (const q of next.values()) {
    if (q.gap || q.uncertain) continue;
    const leg=runwayLeg(card,null,q);
    plans.push(leg || {p:q,appear:true});
  }
  // Radar polls can group several operations together. Separate same-strip rolls
  // for legibility without asserting a measured sequence or changing scan time.
  const groups=new Map();
  for (const m of plans.filter(p=>p.end)) {
    const key=runways[card.icao].find(row=>row[0]===m.end || row[3]===m.end);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(m);
  }
  for (const group of groups.values()) group.forEach((m,i)=>{
    m.slot=i;
    m.slots=group.length;
  });
  return plans;
}

// Magnified side view keeps the runway roll visible even at a 40 km radar range.
export function rollStrip(plans) {
  return plans.filter(m=>m.end).map(m=>`<div class="roll-strip" data-roll="${m.takeoff?"out":"in"}" data-slot="${m.slot||0}" data-slots="${m.slots||1}">
    <small>Illustration · ${esc(m.p.name)} · RWY ${esc(m.end)} · ${esc(m.kind)}</small>
    <svg viewBox="0 0 300 48" role="img" aria-label="Illustrated ${esc(m.kind)} · schematic">
      <path d="M6 40H294" stroke="#52667c" stroke-width="10"/><path d="M9 40H291" stroke="#d6e0ee" stroke-dasharray="9 6"/>
      <path d="M11 36v8m4-8v8m270-8v8m4-8v8" stroke="#fff" stroke-width="2"/>
      <ellipse class="roll-shadow" rx="16" ry="2" fill="#041022" opacity=".65"/>
      <g class="roll-plane" fill="var(--mint)" stroke="#06182b" stroke-width=".7">
        <path d="M-17 -3L-21 -11H-17L-10 -5H11Q15 -5 19 -1Q22 2 13 3H-9L-20 0Z"/>
        <path d="M-11 -2H10" stroke="#06182b" stroke-width="1.2" stroke-dasharray="1 2"/>
        <path d="M13 -3H16L18 -1H13Z" fill="#06182b"/>
        <path d="M6 -1L-7 4H-12L-1 -1Z" fill="#82c2ff"/>
        <path d="M-16 -4L-19 -8H-16L-12 -4Z" fill="#ffca79"/>
        <g class="roll-gear" fill="#0c1522"><path d="M-4 2V5M12 2V5"/><circle cx="-4" cy="5" r="1.45"/><circle cx="12" cy="5" r="1.28"/></g>
      </g></svg></div>`).join("");
}

export function animateAirport(card,scale,duration) {
  const root=card.shadowRoot, world=root.querySelector(".map .world");
  if (!world || card.replay.illustrate===false) return;
  const plans=airportMotion(card);
  const targets=new Map([...world.querySelectorAll(".target")].map(el=>[el.dataset.id,el]));
  const full=card.replay.duration||duration;
  const opts={duration:full,delay:duration-full,fill:"forwards"};
  const xy=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
  for (const m of plans) {
    const source=targets.get(m.source?.id);
    if (m.fade) {source?.animate([{opacity:1,offset:.68},{opacity:0}],opts);continue;}
    if (!m.end && source) {
      const end=xy(m.steps[1][1]);
      if (Math.hypot(end[0]-300,end[1]-250)<=224)
        source.animate(m.steps.map(([,p])=>({transform:`translate(${xy(p).join("px,")}px)`})),opts);
      continue;
    }
    if (!m.end && !m.appear) continue;
    const [x,y]=xy(m.p);
    if (m.appear && Math.hypot(x-300,y-250)>224) continue;
    const angle=m.angle??m.p.track;
    if (!Number.isFinite(angle)) continue;
    const icon=aircraftIcon(m.p.type)[2];
    world.insertAdjacentHTML("beforeend",`<g class="illustrated-track" pointer-events="none" clip-path="url(#scope)">
      <g><path d="${icon}" transform="rotate(${angle})" stroke="#06182b" fill="#ffca79"/>
      <text y="-22" text-anchor="middle" font-size="11" fill="#ffda98" stroke="#071625" stroke-width="3" paint-order="stroke">${esc(m.p.name)}${m.end?" · "+esc(m.end):""}</text></g></g>`);
    const ghost=world.lastElementChild.firstElementChild;
    if (source) source.style.opacity="0";
    ghost.animate((m.steps||[[0,m.p,1],[1,m.p,1]]).map(([offset,p,size])=>({
      offset,transform:`translate(${xy(p).join("px,")}px) scale(${size})`,
      opacity:m.appear?offset:m.slots>1 && (offset===0 || offset===1)?0:!source && !offset ? .25 : 1
    })),slotTiming(opts,m.slot,m.slots));
  }
  animateStrips(root,opts);
  const badge=root.querySelector(".replay-mark");
  if (badge && plans.length) badge.textContent+=" · Illustrated";
}

function slotTiming(opts,slot=0,slots=1) {
  const duration=opts.duration/slots;
  return {...opts,duration,delay:(opts.delay||0)+duration*slot,fill:"both"};
}

function animateStrips(root,base) {
  for (const el of root.querySelectorAll(".roll-strip")) {
    const opts=slotTiming(base,+el.dataset.slot,+el.dataset.slots);
    if (el.dataset.roll==="out") el.querySelector(".roll-gear").animate([{opacity:1,offset:.73},{opacity:0}],opts);
    const steps=el.dataset.roll==="out"?[[0,24,30,0],[.2,34,30,0],[.4,72,30,0],[.55,120,29,-7],[.7,171,23,-10],[1,275,11,-9]]:
      [[0,24,11,-4],[.35,104,25,-4],[.5,145,30,-3],[.6,180,30,0],[.8,243,30,0],[1,275,30,0]];
    el.querySelector(".roll-plane").animate(steps.map(([offset,x,y,a])=>({offset,transform:`translate(${x}px,${y}px) rotate(${a}deg)`})),opts);
    el.querySelector(".roll-shadow").animate(steps.map(([offset,x,y])=>({offset,transform:`translate(${x}px,37px) scaleX(${y/30})`,opacity:y/48})),opts);
  }
}

// Boundary events can have just one fix. Show a schematic only, never invent a location.
export function runwayClips(frames) {
  const clips=[];
  for (const [index,frame] of frames.entries()) for (const p of frame.planes) {
    if (p.uncertain || p.maneuver) continue;
    const takeoff=p.event==="departure";
    const kind=takeoff?"Takeoff":p.event==="arrival"?"Landing":
      ["Possible landing","Probable landing"].includes(p.outcome)?p.outcome:null;
    if (kind) clips.push({index,p,kind,takeoff,end:p.runway_hint||"unknown"});
  }
  return clips;
}

export function openClips(card) {
  const clips=card.session?.clips;
  if (!clips?.length || !card.replay) return;
  card.replay.playing=false;
  clearTimeout(card.playTimer);
  card.render();
  const dialog=document.createElement("dialog");
  dialog.className="alerts runway-clips";
  dialog.setAttribute("aria-label","Runway illustrations");
  dialog.innerHTML=`<div class="alert-top"><strong>Runway illustrations</strong><button class="dismiss" aria-label="Close">×</button></div>
    <div class="clips-body"><small>Side views illustrate a typical roll. Times are recorded reports in SAST. Actual touchdown and lift-off points are unknown.</small>
    <label>Movement<select>${clips.map(c=>`<option>${clock(c.p.time,true)} · ${esc(c.p.name)} · ${esc(c.kind)} · RWY ${esc(c.end)}</option>`).join("")}</select></label>
    <div class="clip-stage"></div>
    <button class="again">Play again</button> <button class="locate">Show recorded scan</button></div>`;
  const select=dialog.querySelector("select");
  const stage=dialog.querySelector(".clip-stage");
  const play=()=>{
    const clip=clips[select.selectedIndex];
    stage.innerHTML=rollStrip([clip]);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      animateStrips(stage,{duration:5200,fill:"forwards"});
    else stage.insertAdjacentHTML("beforeend","<small>Reduced motion · Static view</small>");
  };
  const initial=clips.findIndex(c=>c.index>=card.replay.index);
  select.selectedIndex=Math.max(0,initial);
  select.onchange=play;
  dialog.querySelector(".again").onclick=play;
  dialog.querySelector(".locate").onclick=()=>{
    const clip=clips[select.selectedIndex];
    card.replay.index=clip.index;
    card.replay.plane=clip.p.id;
    dialog.close();
  };
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();card.render();};
  card.shadowRoot.append(dialog);
  dialog.showModal();
  play();
}

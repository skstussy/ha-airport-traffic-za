// A disposable presentation clock. Nothing here is appended to a track,
// saved in session storage, or reported back to the integration.
import { geometry } from "./approach.js";
import { aircraftIcon, identityCheck } from "./tracking.js";

const course=t=>Number.isFinite(t) && t>=0 && t<=360;
const turn=(a,b)=>(b-a+540)%360-180;
const rad=Math.PI/180;

export function bankAngle(speed,rate) {
  return Math.min(28,Math.max(-28,Math.atan(speed*.51444*rate*rad/9.81)/rad));
}

// Hermite segments share a velocity at ordinary fixes. Limit tangents on
// sparse turns so the curve can't fold back along its own chord.
export function flightCurve(a,b,previous,next) {
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),dt=(b.time-a.time)/1000;
  if (!len || dt<=0 || dt>330 || a.gap || b.gap || a.maneuver || b.maneuver ||
      a.uncertain || b.uncertain || !!a.ground!==!!b.ground ||
      len>dt*(a.ground?.055:.38)+.5) return [[0,a,1],[1,b,1]];
  const bearing=(Math.atan2(dx,dy)/rad+360)%360;
  const velocity=(p,left,right)=>{
    const usable=left && right && !left.uncertain && !right.uncertain &&
      !left.maneuver && !right.maneuver && !p.gap && !right.gap &&
      !!left.ground===!!p.ground && !!right.ground===!!p.ground &&
      p.time-left.time>0 && p.time-left.time<=330000 && right.time-p.time>0 && right.time-p.time<=330000;
    const direction=course(p.track)?p.track:usable?
      Math.atan2(right.x-left.x,right.y-left.y)/rad:bearing;
    const angle=(bearing+Math.max(-82,Math.min(82,turn(bearing,direction))))*rad;
    const measured=Number.isFinite(p.speed) && p.speed>=0?p.speed*.00051444:
      usable?Math.hypot(right.x-left.x,right.y-left.y)*1000/(right.time-left.time):len/dt;
    const size=Math.min(1.45*len,Math.max(.05*len,measured*dt));
    return [Math.sin(angle)*size,Math.cos(angle)*size];
  };
  const v=velocity(a,previous,b),w=velocity(b,a,next);
  const steps=Array.from({length:25},(_,i)=>{
    const t=i/24,u=1-t;
    const value=(d,j)=>d*t*t*(3-2*t)+v[j]*t*u*u-w[j]*t*t*u;
    const slope=(d,j)=>6*t*u*d+v[j]*u*(1-3*t)+w[j]*t*(3*t-2);
    const track=bearing+turn(bearing,Math.atan2(slope(dx,0),slope(dy,1))/rad);
    return [t,i===0?a:i===24?b:{x:a.x+value(dx,0),y:a.y+value(dy,1)},1,track,0];
  });
  if (!a.ground) for (let i=1;i<24;i++) {
    const t=i/24,l=Math.max(0,i-3),r=Math.min(24,i+3);
    const rate=(steps[r][3]-steps[l][3])*24/((r-l)*dt);
    const fallback=len/dt/.00051444;
    const speed=(a.speed??fallback)*(1-t)+(b.speed??fallback)*t;
    const ease=Math.min(1,i/5,(24-i)/5);
    steps[i][4]=bankAngle(speed,rate)*ease*ease*(3-2*ease);
  }
  return steps;
}

// Reveal each segment as the marker traverses it. A turn at changing
// speed needs distance-based dash lengths keyed to the same time samples.
export function traceCurve(marker,steps,xy,opts) {
  if (steps.length<3) return;
  const coords=steps.map(([,p])=>xy(p));
  let length=0;
  const keys=coords.map(([x,y],i)=>{
    if (i) length+=Math.hypot(x-coords[i-1][0],y-coords[i-1][1]);
    return {offset:steps[i][0],distance:length};
  });
  if (!(length>1)) return;
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  path.setAttribute("class","motion-trail");
  path.setAttribute("d","M"+coords.map(q=>q.join(" ")).join("L"));
  path.setAttribute("fill","none");
  path.setAttribute("stroke","#8acaff");
  path.setAttribute("stroke-width","1.7");
  path.setAttribute("stroke-dasharray",String(length));
  path.setAttribute("opacity",".72");
  path.setAttribute("pointer-events","none");
  path.setAttribute("clip-path","url(#scope)");
  marker.before(path);
  path.animate(keys.map(({offset,distance})=>({offset,strokeDashoffset:(length-distance)+"px"})),opts);
}

export function animateCourse(el,steps,opts) {
  const jet=el.querySelector(".jet:not(.unknown-track)");
  if (!jet || steps.length<3) return;
  jet.animate(steps.map(([offset,,,angle,bank])=>({
    offset,transform:`rotate(${angle}deg) scaleX(${Math.cos(bank*rad)})`
  })),opts);
}

export function rollout(p) {
  const family=aircraftIcon(identityCheck(p).type)[0];
  const heavy=["Wide-body","Freighter"].includes(family);
  const light=["Light aircraft","Twin turboprop","Turboprop","Helicopter"].includes(family);
  const speed=Number.isFinite(p.speed)?p.speed:140;
  const length=Math.max(.49,Math.min(.94,(heavy ? .9 : light ? .6 : .81)+(speed-140)*.001));
  return {length,brake:heavy?1.65:light?2.55:2.05,seconds:heavy?11:light?8:9.7};
}

// A visual model, not aircraft performance data. Ease down towards a
// family reference speed without accelerating a slower observed approach.
// Integrate v(u) = target + delta * (1-u)^2 for one common animation clock.
export function approachPlan(p,km) {
  const family=aircraftIcon(identityCheck(p).type)[0];
  const reference=({"Wide-body":145,Freighter:145,"Twin turboprop":105,
    Turboprop:95,"Light aircraft":68,Helicopter:55})[family]??132;
  const delta=Math.max(0,Math.min(p.speed-reference,km*6));
  const target=p.speed-delta,average=target+delta/3;
  const seconds=km*3600/(1.852*average);
  const margin=Math.ceil(seconds*(identityCheck(p).type ? .12 : .2)+4);
  return {km,target,delta,average,eta:p.time+seconds*1000,margin};
}

export function approachProgress(plan,u) {
  return (plan.target*u+plan.delta*(u-u*u+u**3/3))/plan.average;
}

export function prepareLanding(card,leg) {
  const s=card.session, now=Date.now(), old=card.landing;
  card.landing=null;
  if (!leg || !s?.continueLanding || card.replay || s.archived || !card.online) return;
  const {p,end,eta}=leg, fix=s.points.at(-1);
  if (!fix || fix.maneuver || fix.vertical>=0 || fix.ground) return;
  if (old?.fix===fix && old.leg.end===end && (old.active || !card.lost)) {
    card.landing=old;
    old.active=card.lost || now>=eta;
    return;
  }
  const g=geometry(card,p,end), model=rollout(p);
  const seconds=(eta-p.time)/1000;
  // Close finals also need two reports, a plausible descent and a reliable
  // runway match to start a roll before a missing scan.
  const prior=s.points.at(-2);
  const allowed=leg.confidence==="Matched" && leg.consistent && !identityCheck(prior).warning &&
    prior.alt-p.alt>=100 && p.time-prior.time>=10_000 &&
    g.km>0 && seconds<=240 && Math.abs(g.heading)<=8 && Math.abs(g.offset)<=.4 &&
    g.height>0 && Math.abs(g.deviation)<=Math.max(180,g.km*42) &&
    g.angle<=-1 && g.angle>=-5 && p.speed>=55 && p.speed<=220 && now<=eta+1000;
  if (!allowed && !card.lost) return;
  const duration=model.seconds*1000;
  const loss=card.landingStart??now;
  const progress=Math.min(1,Math.max(0,(loss-p.time)/Math.max(1,eta-p.time)));
  const start=card.lost?loss-approachProgress(leg,progress)*.39*duration:eta-.39*duration;
  card.landing={fix,leg,model,start,duration,active:card.lost || now>=eta,
    height:g.height};
}

export function landingSample(run,now=Date.now()) {
  const {leg,model,start,duration,height}=run;
  const t=Math.max(0,Math.min(1,(now-start)/duration));
  const elapsed=Math.min(1,Math.max(0,(now-leg.p.time)/Math.max(1,leg.eta-leg.p.time)));
  const inbound=run.active?Math.min(1,t/.39):approachProgress(leg,elapsed);
  const brake=Math.max(0,(t-.51)/.49);
  const speed=(leg.target+leg.delta*(1-(run.active?inbound:elapsed))**2)*Math.pow(1-brake,model.brake-1);
  const ft=t<.39?height-(height-Math.min(50,height))*inbound:Math.min(50,height)*Math.max(0,(.51-t)/.12)**1.6;
  const phase=t<.39?"Approach":t<.51?"Flare":t<.57?"Touchdown":t<1?"Rollout":"Illustration complete";
  return {speed,ft,t,phase,progress:t<.39?inbound*.39:t};
}

export function landingReadout(run,now=Date.now()) {
  const {start,duration,height}=run;
  const {speed,ft,t,phase,progress}=landingSample(run,now);
  if (t>=1) return "Illustration complete · Awaiting radar confirmation";
  const seconds=Math.max(0,Math.ceil((start+.51*duration-now)/1000));
  const spread=Math.min(run.leg.margin,Math.ceil(seconds*.25));
  const countdown=t<.51?" · Touchdown in "+(seconds>20?Math.max(0,seconds-spread)+"–"+(seconds+spread):seconds)+"s":"";
  return `Estimated · ${phase}${countdown} · ${Math.round(speed)} kt${Number.isFinite(height)?" · "+Math.round(ft)+" ft above field":""} · ${Math.round(progress*100)}%`;
}

// Integrate a bounded ground-speed trend once for the marker and readouts.
// Never extrapolate an acceleration indefinitely or across a missing scan.
export function trajectory(points,seconds) {
  const p=points.at(-1),prev=points.at(-2);
  const span=prev?(p.time-prev.time)/1000:0;
  const limit=Math.min(.45,p.speed*.004);
  const trend=span>=10 && !prev.uncertain && !prev.ground && !p.gap && Number.isFinite(prev.speed)?
    Math.max(-limit,Math.min(limit,(p.speed-prev.speed)/span)):0;
  const accelerating=Math.min(30,seconds);
  const speed=p.speed+trend*accelerating;
  const distance=(speed*seconds-.5*trend*accelerating**2)*1.852/3600;
  const alt=Number.isFinite(p.alt) && Number.isFinite(p.vertical) && Math.abs(p.vertical)<=6000?
    p.alt+p.vertical*seconds/60:null;
  const rate=span>=10 && span<=330 && !p.maneuver && !p.approach && !p.gap && !prev.gap && !prev.uncertain &&
    !prev.maneuver && !prev.ground && course(prev.track) && course(p.track) && Math.abs(turn(prev.track,p.track))<=45?
    Math.max(-.25,Math.min(.25,turn(prev.track,p.track)/span)):0;
  const delta=rate*accelerating;
  // Ease into the measured turn and roll out before the heading is frozen.
  const u=Math.min(1,accelerating/5,(30-accelerating)/5);
  const ease=u*u*(3-2*u);
  return {speed,distance,alt,vertical:alt===null?null:p.vertical,track:course(p.track)?(p.track+delta+360)%360:null,
    drift:delta*(1-.5*accelerating/Math.max(.01,seconds)),bank:bankAngle(speed,rate)*ease};
}

export function landingStatus(card) {
  const run=card.landing;
  return run?`<div class="landing-phases">${["Approach","Flare","Touchdown","Rollout"].map(phase=>
    `<span data-phase="${phase}" aria-current="${landingSample(run).phase===phase}">${phase}</span>`).join("")}</div><small class="estimated-motion" data-landing-status>${landingReadout(run)}</small>`:"";
}

export function tickLanding(card) {
  const run=card.landing;
  if (!run || card.replay || card.session?.points.at(-1)!==run.fix) return;
  if (!run.active && Date.now()>=run.leg.eta) {
    card.render();
    return;
  }
  if (Date.now()>=run.start+run.duration+1500 &&
      card.shadowRoot.querySelector(".tv-final,.landing-screen")) {
    card.render();
    return;
  }
  const label=landingReadout(run),phase=landingSample(run).phase;
  for (const node of card.shadowRoot.querySelectorAll(".landing-phases span")) {
    const current=String(node.dataset.phase===phase);
    if (node.getAttribute("aria-current")!==current) node.setAttribute("aria-current",current);
  }
  for (const node of card.shadowRoot.querySelectorAll("[data-landing-status]"))
    if (node.textContent!==label) node.textContent=label;
}

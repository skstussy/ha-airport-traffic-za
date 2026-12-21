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
    steps[i][4]=bankAngle(speed,rate)*Math.min(1,i/4,(24-i)/4);
  }
  return steps;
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
  const start=card.lost?loss-progress*.39*duration:eta-.39*duration;
  card.landing={fix,leg,model,start,duration,active:card.lost || now>=eta,
    height:g.height};
}

export function landingSample(run,now=Date.now()) {
  const {leg,model,start,duration,height}=run;
  const t=Math.max(0,Math.min(1,(now-start)/duration));
  const inbound=run.active?Math.min(1,t/.39):Math.min(1,Math.max(0,(now-leg.p.time)/Math.max(1,leg.eta-leg.p.time)));
  const brake=Math.max(0,(t-.51)/.49);
  const speed=leg.p.speed*Math.pow(1-brake,model.brake-1);
  const ft=t<.39?height-(height-Math.min(50,height))*inbound:Math.min(50,height)*Math.max(0,(.51-t)/.12);
  const phase=t<.39?"Approach":t<.51?"Flare":t<.57?"Touchdown":t<1?"Rollout":"Illustration complete";
  return {speed,ft,t,phase,progress:t<.39?inbound*.39:t};
}

export function landingReadout(run,now=Date.now()) {
  const {start,duration,height}=run;
  const {speed,ft,t,phase,progress}=landingSample(run,now);
  if (t>=1) return "Illustration complete · Awaiting radar confirmation";
  const countdown=t<.51?" · Touchdown in "+Math.ceil((start+.51*duration-now)/1000)+"s":"";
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
  return {speed,distance,alt,track:course(p.track)?(p.track+delta+360)%360:null,
    drift:delta*(1-.5*accelerating/Math.max(.01,seconds)),bank:bankAngle(speed,seconds<30?rate:0)};
}

export function landingStatus(card) {
  const run=card.landing;
  return run?`<small class="estimated-motion" data-landing-status>${landingReadout(run)}</small>`:"";
}

export function tickLanding(card) {
  const run=card.landing;
  if (!run || card.replay || card.session?.points.at(-1)!==run.fix) return;
  if (!run.active && Date.now()>=run.leg.eta) {
    card.render();
    return;
  }
  if (card.director?.tv && !card.lost && Date.now()>=run.start+run.duration+1500 &&
      card.shadowRoot.querySelector(".tv-final")) {
    card.render();
    return;
  }
  const label=landingReadout(run);
  for (const node of card.shadowRoot.querySelectorAll("[data-landing-status]"))
    if (node.textContent!==label) node.textContent=label;
}

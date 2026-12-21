// Rotorcraft clips require adjacent reports from the same visit.
// The landing site, timing and intermediate poses are illustrations.
import { aircraftIcon, identityCheck } from "./tracking.js";

export const helicopter=p=>aircraftIcon(p?.aircraft_type||p?.type)[0]==="Helicopter";
export const rotorPhases={
  out:[[0,"Spin-up"],[.18,"Vertical lift"],[.38,"Hover"],[.5,"Transition"],[.72,"Climb away"]],
  in:[[0,"Approach"],[.24,"Deceleration"],[.5,"Hover"],[.62,"Vertical descent"],[.82,"Skids down"],[.87,"Spin-down"]],
  rise:[[0,"Low hover"],[.32,"Transition"],[.64,"Climb away"]],
  sink:[[0,"Descent"],[.36,"Deceleration"],[.68,"Low hover"]],
  hover:[[0,"Possible hover"]]
};
export const rotorPhase=(mode,t)=>rotorPhases[mode].findLast(([u])=>u<=t+1e-8)[1];

// Normalised time, horizontal progress, height and pitch. Reverse lift
// for landing, including the change in tilt as the aircraft slows.
const lift=[[0,0,0,0],[.13,0,0,0],[.18,0,0,0],[.28,0,.17,0],
  [.38,0,.35,0],[.44,0,.37,0],[.5,0,.35,2],[.59,.04,.38,6],
  [.72,.23,.52,7],[.86,.57,.76,5],[1,1,1,3]];
const rise=[[0,0,.35,0],[.18,0,.37,0],[.32,0,.35,2],[.48,.06,.41,6],
  [.64,.24,.53,7],[.82,.58,.77,5],[1,1,1,3]];
const poses={out:lift,rise,hover:[[0,0,.36,0],[.25,.25,.38,1],[.5,.5,.36,0],[.75,.75,.34,-1],[1,1,.36,0]]};
for (const [mode,rows] of [["in",lift],["sink",rise]])
  poses[mode]=rows.slice().reverse().map(([t,x,h,a])=>[1-t,1-x,h,-a]);

export function rotorLeg(card,a,b) {
  if (!a || !b || b.gap || a.id && b.id && a.id!==b.id || ![a,b].every(p=>helicopter(p) && !p.uncertain && !p.maneuver &&
      !identityCheck(p).warning && [p.x,p.y,p.time].every(Number.isFinite)) ||
      a.registration && b.registration && a.registration!==b.registration ||
      a.type && b.type && a.type!==b.type || a.ground && b.ground) return;
  const dt=(b.time-a.time)/1000,km=Math.hypot(b.x-a.x,b.y-a.y);
  if (dt<=0 || dt>330 || km>dt*.095+.08) return;
  const ground=!!a.ground!==!!b.ground;
  const out=ground?!!a.ground:b.alt>a.alt;
  const [low,high]=out?[a,b]:[b,a];
  const field=card.data.airport_elevation_ft;
  const near=Number.isFinite(field) && Math.hypot(low.x,low.y)<4;
  // Providers encode ground as altitude 0 even at elevated airports.
  // Do not extend the airport reference to an unknown remote landing site.
  const base=ground && (low.alt===0 || low.alt==null)?(near?field:null):low.alt;
  const height=base==null?null:high.alt-base;
  const rate=(out?1:-1)*high.vertical;
  const slow=p=>Number.isFinite(p.speed) && p.speed>=0 && p.speed<=12;
  if ((!ground && !Number.isFinite(base)) || !Number.isFinite(high.alt) || (!slow(low) && !(ground && low.speed==null)) ||
      high.speed>185 || high.speed<0 || height>2500 || height>dt*55+70) return;
  let mode;
  if (ground) {
    if (height==null) {
      // Remote ground report with no elevation. Require measured vertical
      // motion and leave the altitude tape empty throughout the transition.
      if (!(rate>=100) || !slow(low) || km>3) return;
    } else if (height<15 || rate< -80 || !(rate>=75 || height>=60)) return;
    mode=out?"out":"in";
  } else {
    // Airport elevation is a local reference, never terrain at a distant site.
    if (!near || base<field-20 || base>field+350) return;
    if (height<45 && km<.12 && slow(high) && [a,b].every(p=>Number.isFinite(p.vertical) && Math.abs(p.vertical)<100))
      mode="hover";
    else if (height>=75 && rate>=100 && Math.abs(low.vertical??0)<150) mode=out?"rise":"sink";
    else return;
  }
  const angle=Number.isFinite(high.track)?high.track:Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;
  const kind=({out:"Helicopter takeoff",in:"Helicopter landing",rise:"Climb from low hover",
    sink:"Descent to low hover",hover:"Possible hover"})[mode];
  const steps=poses[mode].map(([t,x,h])=>[t,{x:a.x+(b.x-a.x)*x,y:a.y+(b.y-a.y)*x},.7+.4*h]);
  return {rotor:mode,p:high,takeoff:out,kind,end:"",entry:0,angle,steps,base,
    model:{seconds:ground?11:7},confidence:ground?"Ground transition":"Estimated",
    reason:ground?"Ground and airborne reports · Site and timing illustrated":"Low and slow near airport · No ground contact inferred"};
}

export function rotorSample(leg,a,b,i,u) {
  const rows=poses[leg.rotor],hover=leg.rotor==="hover";
  const value=k=>rows[i-1][k]+(rows[i][k]-rows[i-1][k])*u;
  const h=value(2),t=value(0);
  const progress=hover?t:Math.max(0,(h-.37)/.63);
  const fraction=hover || leg.takeoff?progress:1-progress;
  const lift=leg.rotor==="out" || leg.rotor==="in";
  // The side view exaggerates the hover for visibility. Keep the tapes
  // within a short vertical lift even when the next report is much higher.
  const height=leg.p.alt-leg.base;
  const hold=lift?Math.min(20,height*.35):0;
  const altitude=hover?a.alt+(b.alt-a.alt)*t:leg.base+
    hold*Math.min(1,h/.35)+(height-hold)*Math.max(0,(h-.37)/.63);
  const vertical=lift && h<.35?(leg.takeoff?1:-1)*240*Math.sin(Math.PI*h/.35):hover?0:(leg.p.vertical||0)*progress;
  const speed=leg.p.speed==null?null:(a.speed||0)*(1-fraction)+(b.speed||0)*fraction;
  return {alt:leg.base==null?null:altitude,speed,
    track:leg.angle,bank:0,vertical};
}

export function animateRotor(el,opts) {
  const mode=el.dataset.rotor,rows=poses[mode],out=mode==="out";
  for (const [selector,turns] of [[".main-rotor",26],[".tail-rotor",62]]) {
    el.querySelector(selector).animate(rows.map(([offset])=>{
      const t=out?offset:1-offset;
      const spin=mode==="in" || out?(out?1:-1)*(t<.18?t*t/.36:t-.09):offset;
      return {offset,transform:"rotate("+(spin*360*turns)+"deg)"};
    }),opts);
  }
  const frames=rows.map(([offset,x,h,a])=>[offset,mode==="hover"?160:100+x*120,43-26*h,a]);
  // Tighten the shot during hover, keeping the scenery anchored to the pad.
  el.querySelector(".rotor-camera").animate(frames.map(([offset,x,y])=>{
    const zoom=y>31?1.26:1.08;
    return {offset,transform:`translate(160px,30px) scale(${zoom}) translate(${-x}px,-32px)`};
  }),opts);
  return frames;
}

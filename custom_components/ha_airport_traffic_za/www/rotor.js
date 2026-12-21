// Rotorcraft clips require adjacent reports from the same visit.
// The landing site, timing and intermediate poses are illustrations.
import geography from "./map.js";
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

function compatible(a,b) {
  if (!a || !b || b.gap || a.id && b.id && a.id!==b.id || ![a,b].every(p=>helicopter(p) && !p.uncertain && !p.maneuver &&
      !identityCheck(p).warning && [p.x,p.y,p.time].every(Number.isFinite)) ||
      a.registration && b.registration && a.registration!==b.registration ||
      a.type && b.type && a.type!==b.type || a.ground && b.ground) return;
  const dt=(b.time-a.time)/1000,km=Math.hypot(b.x-a.x,b.y-a.y);
  return dt>0 && dt<=330 && km<=dt*.095+.08;
}

// For a sparse remote transition require a second airborne fix on the
// same side of the ground report. Never use sea level as pad elevation.
function supportedTrend(high,outer,out,dt,km) {
  if (!outer || outer.ground || !(out?compatible(high,outer):compatible(outer,high)) ||
      ![outer.alt,outer.speed,high.speed].every(Number.isFinite) ||
      high.speed<15 || outer.speed<high.speed+5 || outer.speed>185 ||
      outer.alt-high.alt<150 || (out?1:-1)*high.vertical< -80) return false;
  const seconds=Math.abs(outer.time-high.time)/1000;
  return outer.alt-high.alt<=seconds*40 && km<=Math.min(10,dt*high.speed*.00051444+.15);
}

export function rotorLeg(card,a,b,previous,next) {
  if (!compatible(a,b)) return;
  const dt=(b.time-a.time)/1000,km=Math.hypot(b.x-a.x,b.y-a.y);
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
  let mode,estimated=false;
  if (ground) {
    if (height==null) {
      if (!slow(low)) return;
      if (!(rate>=100) || km>3) {
        if (!supportedTrend(high,out?next:previous,out,dt,km)) return;
        estimated=true;
      }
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
  return {rotor:mode,site:low,p:high,takeoff:out,kind,end:"",entry:0,angle,steps,base,
    model:{seconds:ground?11:7},confidence:estimated?"Estimated transition":ground?"Ground transition":"Estimated",
    reason:estimated?"Remote ground report · Speed and altitude trend · Site and timing estimated":
      ground?"Ground and airborne reports · Site and timing illustrated":"Low and slow near airport · No ground contact inferred"};
}

export function rotorAt(card,points,i) {
  return rotorLeg(card,points[i],points[i+1],points[i-1],points[i+2]);
}

// Keep the curved flight path and instrument samples used by the map.
// The side view only changes the framing, bank and pitch of the model.
export function airScene(a,b,steps) {
  if (!compatible(a,b) || a.ground || b.ground || steps.length<3 ||
      ![a.alt,b.alt,a.speed,b.speed].every(Number.isFinite)) return;
  const rise=Math.max(-1,Math.min(1,(b.alt-a.alt)/700));
  const turn=steps.some(s=>Math.abs(s[4])>2);
  const kind=rise>.18?"Climbing flight":rise<-.18?"Descending flight":turn?"Banking turn":"Cruise";
  const frames=steps.map(([t,,,,bank])=>{
    const travel=(a.speed*t+(b.speed-a.speed)*t*t/2)/((a.speed+b.speed)/2||1);
    const x=100+120*travel,h=.68+rise*(t-.5)*.42;
    return [t,x,43-24*h,Math.max(-7,Math.min(7,bank*.23-rise*3)),bank];
  });
  return {p:a,site:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},rotor:"flight",kind,frames,takeoff:rise>0,confidence:"Simulated",
    reason:"Between airborne reports · Relative height and bank illustrated"};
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

// Use the ground/low fix for a transition and the midpoint for flight.
// The bundled map is coarse. These are scenery cues, never site identification.
export function rotorSetting(card,{site}) {
  const [lat,lon]=card?.data?.centre||[];
  if (!site || Math.hypot(site.x,site.y)<4) return "Airport";
  if (![lat,lon,site.x,site.y].every(Number.isFinite)) return "Countryside";
  const east=111.32*Math.cos(lat*Math.PI/180);
  const x=lon+site.x/east,y=lat+site.y/111.32;
  for (const ring of geography.land) {
    for (let i=1;i<ring.length;i++) {
      const [ax,ay]=ring[i-1],[bx,by]=ring[i];
      if (y<Math.min(ay,by)-.05 || y>Math.max(ay,by)+.05) continue;
      const dx=(bx-ax)*east,dy=(by-ay)*111.32,px=(x-ax)*east,py=(y-ay)*111.32;
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
      if (Math.hypot(px-t*dx,py-t*dy)<4.5) return "Coastal";
    }
  }
  if (geography.places.some(([a,b])=>Math.hypot((a-x)*east,(b-y)*111.32)<10)) return "Urban";
  // Approximate mountain belts around the Cape, Outeniqua and escarpment.
  if (x>18.28 && x<19.45 && y< -33.5 && (x<18.47 || x>18.83) ||
      x>21 && x<23.6 && y> -33.96 && y< -33.62 ||
      x>30.25 && x<31 && y< -24 && y> -25.9) return "Mountain";
  return "Countryside";
}

export function animateRotor(el,opts) {
  const mode=el.dataset.rotor,flight=mode==="flight",out=mode==="out";
  const rows=flight?JSON.parse(el.dataset.poses):poses[mode];
  for (const [selector,turns] of [[".main-rotor",26],[".tail-rotor",62]]) {
    el.querySelector(selector).animate(rows.map(([offset])=>{
      const t=out?offset:1-offset;
      const spin=mode==="in" || out?(out?1:-1)*(t<.18?t*t/.36:t-.09):offset;
      return {offset,transform:"rotate("+(spin*360*turns)+"deg)"};
    }),opts);
  }
  const frames=flight?rows:rows.map(([offset,x,h,a])=>[offset,mode==="hover"?160:100+x*120,43-22*h,a]);
  if (flight) {
    el.querySelector(".rotor-disc").animate(rows.map(([offset,,,,bank])=>({
      offset,transform:`translateY(-10px) scaleY(${.105+Math.abs(Math.sin(bank*Math.PI/180))*.62})`
    })),opts);
  }
  // Tighten the shot during hover, keeping the scenery anchored to the pad.
  el.querySelector(".rotor-camera").animate(frames.map(([offset,x,y])=>{
    const zoom=flight?1:y>31?1.2:1.04;
    return {offset,transform:`translate(160px,32px) scale(${zoom}) translate(${-x}px,-32px)`};
  }),opts);
  return frames;
}

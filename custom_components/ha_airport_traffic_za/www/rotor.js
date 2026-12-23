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
  return flightScene(a,b,steps,true);
}

export function flightScene(a,b,steps,rotor=false) {
  const rise=Math.max(-1,Math.min(1,(b.alt-a.alt)/700));
  const turn=steps.some(s=>Math.abs(s[4])>2);
  const kind=rise>.18?"Climbing flight":rise<-.18?"Descending flight":turn?"Banking turn":"Cruise";
  const frames=steps.map(([t,,,,bank])=>{
    const travel=(a.speed*t+(b.speed-a.speed)*t*t/2)/((a.speed+b.speed)/2||1);
    const x=100+120*travel,h=.68+rise*(t-.5)*.42;
    return [t,x,43-24*h,Math.max(-7,Math.min(7,bank*.23-rise*3)),bank];
  });
  return {p:a,site:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},rotor:rotor?"flight":null,airborne:true,kind,frames,steps,takeoff:rise>0,confidence:"Simulated",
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
  const spinFrames=rows.map(([offset])=>{
    const t=out?offset:1-offset;
    const rpm=mode==="in" || out?Math.min(1,t/.18):1;
    return {offset,rpm};
  });
  for (const [selector,base,gain] of [[".rotor-blur",0,.32],[".main-rotor",1,-.48],[".tail-rotor",1,-.35]])
    el.querySelector(selector).animate(spinFrames.map(({offset,rpm})=>({offset,opacity:base+gain*rpm})),opts);
  const frames=flight?rows:rows.map(([offset,x,h,a])=>[offset,mode==="hover"?160:100+x*120,43-22*h,a]);
  if (flight) {
    el.querySelector(".rotor-disc").animate(rows.map(([offset,,,,bank])=>({
      offset,transform:`translateY(-10px) rotate(${bank*.19}deg) scaleY(${.105+Math.abs(Math.sin(bank*Math.PI/180))*.62})`
    })),opts);
  }
  // Settle onto the gear at zero pitch and damp the last hover.
  if (!flight && (out || mode==="in")) {
    for (const row of frames) {
      const u=out?row[0]:1-row[0];
      if (u<=.18) row[3]=0;
      if (u===.38 || Math.abs(u-.44)<.001) row[3]=u<.4?-.7:.5;
    }
  }
  // Tighten the shot during hover, keeping the scenery anchored to the pad.
  el.querySelector(".rotor-camera").animate(frames.map(([offset,x,y])=>{
    const zoom=flight?1.22:y>31?1.2:1.04;
    return {offset,transform:`translate(160px,32px) scale(${zoom}) translate(${-x}px,-32px)`};
  }),opts);
  return frames;
}

// Geometry is local to the mast. All gear touches the same y=7 baseline.
// The utility colours are illustrative and do not infer a rescue mission.
export function helicopterProfile(type) {
  const robinson=/^R(22|44|66)$/.test(type),bell=/^B(06|206)$/.test(type);
  const twin=/^(A139|A169|A109|S76|S92|H160)$/.test(type);
  const duct=type==="EC20" || type==="EC30",huey=/^UH1/.test(type);
  const star=/^(AS50|H125|AS35|S350)$/.test(type);
  const design=duct?(type==="EC20"?"EC120":"EC130"):star?"AS350":huey?"UH-1":robinson?"Robinson":bell?"Bell 206":twin?"Twin":"Utility";
  const blades=type==="A139" || type==="H160"?5:twin || /^(B407|B412|B429|EC35|EC45|H145)$/.test(type)?4:
    star || duct?3:2;
  const tail=robinson?-24:twin?-28:-25;
  // Three-bladed light singles share skid geometry, with different
  // cabins, engine fairings and either a shrouded fan or an exposed tail.
  const small=type==="EC20",nose=small?10:star?12:14;
  const skids=`<g fill="none" stroke-linecap="round">
      <path d="M-5 3L-7 6H9L11 5M6 3L7 6" stroke="#55748a" stroke-width=".9"/>
      <path d="M-4 3L-6 7M6 3L8 7M-10 7H10Q12 7 13 5" stroke="#deedf1" stroke-width=".95"/>
    </g>`;
  const cabin=huey?`${skids}
    <path d="M-25 -5L-26 -11H-24L-21 -6L-10 -4L-8 -7H5L8 -5L12 -1Q14 4 10 4H-7L-11 -1L-24 -4L-25 0Z" fill="#8b9b69"/>
    <path d="M-11 -5L-8 -8H1L3 -6H-6L-9 -4Z" fill="#c0cbb0"/>
    <path d="M-12 -6H-7L-6 -7.8H-11Z" fill="#314452"/>
    <path d="M-8 -5H3V3.6H-8Z" fill="#62725c"/><path d="M-7 -4H-3V0H-7ZM-2 -4H2V0H-2ZM4 -5H7L8 0H4ZM8 -4L12 0H9ZM9 1H12L11 3H9Z" fill="#112f45"/>
    <path stroke="#ffc65d" stroke-width=".8" d="M-20 -5L-13 -3.6M-8 2H6"/>
    <path d="M-7 -3.5H-4L-7 -1ZM4.4 -4.4H6L4.6 -1Z" fill="#99c8de" stroke="none"/>`:
    duct || star?`${skids}
    <path fill="${star?"#e65636":small?"#18b9b2":"#357ce0"}" d="M-25 -4L-26 -10H-24L-20 -5L-8 -3L-4 -6H4Q${nose} -5 ${nose} 1Q${nose} 4 6 4H-4L-10 0L-24 -3L-25 0Z"/>
    <path d="M-10 -3L-7 -7.5H1L4 -5.7H-4L-7 -2Z" fill="#dceaf3"/>
    <path d="M-8 -6H-4M-6 -7H-3" stroke="#2b475f" stroke-width=".85"/>
    <path d="M-21 -4L-9 -1L-4 2Q4 4 ${nose} 1.7" stroke="#fff0cc" stroke-width="1.1" fill="none"/>
    <path d="M-4 -4H0L.4 .7H-4ZM1 -5H4L5.2 1H1.5ZM5 -4.8Q${nose-1} -4 ${nose-.4} 1L6 1Z" fill="#103248"/>
    <path d="M-3 -3.4H-.5L-3 -.3ZM1.4 -4.4H3.6L2 -.6ZM6 -4L${nose-1} -.5L7 -1Z" fill="#8cd5ea" stroke="none"/>
    ${small?"":'<path d="M-7 -2L-5 -4V0H-6Z" fill="#103248"/>'}
    ${star?'<path d="M-17 -4H-12L-15 -2H-18Z" fill="#ffcc50"/>':'<circle cx="-25" cy="-4.5" r="4.4" fill="#ddecf1"/><circle cx="-25" cy="-4.5" r="3.6" fill="#172c3b"/>'}`:
    robinson?`
    <path d="M-24 -4L-25 -9H-23L-21 -4.5L-4 -2L-2 -5Q1 -7 6 -5.5C12 -3 11 3 7 4Q1 5 -4 2L-6 .2L-21 -3L-23 0H-24Z" fill="#f9f5ec"/>
    <path d="M-21 -4L-5 -1.4L-2 1Q5 3 10 .7Q9 4 5 4L-3 3L-6 0Z" fill="#e35942"/>
    <path d="M-2 -3Q-.5 -5 1 -5L1.6 .6L-2 .2ZM2 -5.3C7 -6 11 -2 9.5 .5Q6 2 2.6 .7Z" fill="#123651"/>
    <path d="M3 -4.7Q7 -5 9 -.7L6 -2L4 0ZM-1.5 -2.5L.5 -4L-.6 -1Z" fill="#92ddfa" stroke="none"/>
    <path d="M-5 -1L-2 .4V3H-5ZM1.8 1V3.8" fill="#506278"/>
    <path d="M-5 3L-7 7M5 3L7 7M-9 7H8Q10 7 11 5.5" fill="none" stroke="#d3e7f1" stroke-width=".95"/>
    <path d="M-3 -1L0 -7L2 -5" fill="#86acbc"/>`:twin?`
    <path d="M-28 -5L-29 -11H-26L-22 -5L-11 -4L-7 -6H7L16 .5Q17 3 11 4H-5L-13 -.8L-24 -3L-27 .4H-28Z" fill="#ffb136"/>
    <path d="M-10 -5L-7 -7.6H2L6 -5Z" fill="#d9ecf6"/>
    <path d="M-10 -6H-6M-9 -7.4H-5" stroke="#435461" stroke-width="1.2"/>
    <path d="M-25 -4.6L-11 -3L-4 1.6H15L11 4H-6L-14 -1.5L-24 -3Z" fill="#d73b36"/>
    <path d="M-19 -3.5L-10 -1L-4 2H12" fill="none" stroke="#fff9ee" stroke-width=".8"/>
    <path d="M-7 -4H-4V0H-7ZM-3 -4H0V0H-3ZM1 -4H4V0H1ZM5 -5H7L9 0H5ZM8 -4.6L14 0H10Z" fill="#17344a"/>
    <path d="M5.5 -4.5H7L6 -1Z M9 -3L12 -.6H10Z" stroke="none" fill="#99dbff"/>
    <path d="M-8 -4.5H.6V3H-8ZM-5 3V6M10 3V6" fill="none"/>
    <g class="utility-gear" fill="#162c3d" stroke="#adc6d6"><circle cx="-5" cy="5.8" r="1.2"/><circle cx="10" cy="6" r="1"/></g>
    <path d="M-8 3H-2L-1 4.5H-8Z" fill="#ddedf7"/>`:`
    <g fill="none" stroke-linecap="round">
      <path d="M-5 3L-6 6H9L11 5M6 3L7 6" stroke="#708999" stroke-width=".85"/>
      <path d="M-4 3L-6 7M6 3L8 7M-9 7H10Q12 7 13 5.5" stroke-width="1.45"/>
      <path d="M-4 3L-6 7M6 3L8 7M-9 7H10Q12 7 13 5.5" stroke="#d8ecf2" stroke-width=".82"/>
    </g>
    <path d="M-26 -5L-27 -10H-25L-21 -5L-7 -3L-4 -6H4Q9 -6 12 .2Q13 4 7 4.3H-2Q-7 4 -9 .3L-24 -3L-25 0H-26Z"/>
    <path d="M-22 -4.5L-9 -2L-4 1.6L10 2Q8 4 -3 3.6L-10 -.5Z" fill="#0a5970" stroke="none"/>
    <path d="M-22 -4.6L-9 -2.1L-4 1.4L10 1.8" fill="none" stroke="#ffb947" stroke-width=".63"/>
    <path d="M-6 -4.7H-1V.4H-4L-7 -1ZM.1 -5H4L4.9 .65H.1ZM5 -4.9Q9 -4.3 11.5 1L6 1Z" fill="#102d46"/>
    <path d="M-5 -4H-2L-5 -1ZM.7 -4.4H3.5L1 -.6ZM6 -4Q9 -2.5 10.4 .3L7 -1Z" fill="#8edcf6" opacity=".84" stroke="none"/>
    <path d="M-.45 1V3M5.6 1.4V3M-3 -6L-2 -7H1L2 -6Z" fill="#5a7586"/>
    ${bell?'<path d="M-10 -3L-7 -6.8H.6L3 -5.8H-6L-8 -2Z" fill="#dcecf2"/><path d="M-9 -5.6H-6" stroke="#112838" stroke-width="1.3"/>':""}`;
  return `<g class="roll-plane" data-family="Helicopter" data-design="${design}" fill="var(--mint)" stroke="#071c32" stroke-width=".42" stroke-linejoin="round">
    <path class="landing-beam" d="M10 2l24 4v6Z" stroke="none" fill="#ffedab" opacity=".45"/>
    ${cabin}
    <path d="M0 -6V-10M-2 -9.7H2" fill="none" stroke="#b7cad7" stroke-width="1"/>
    <g class="rotor-disc" transform="translate(0 -10) scale(1 .105)">
      <circle class="rotor-blur" r="21" stroke-width="3.5" fill="none" stroke="#def9ff" opacity=".1"/>
      <circle r="23" opacity=".21" fill="#e6f9ff" stroke="#bad6e0"/>
      <g class="main-rotor">${Array.from({length:blades},(_,i)=>`
        <g transform="rotate(${360*i/blades})"><path d="M0 -.6L23 -1V1.6L0 .6Z" fill="#ebf7fc"/>
        <path d="M20 0h2.8" stroke="#ffc34b" stroke-width="2.6"/></g>`).join("")}</g>
    </g>
    <g transform="translate(${tail} -4.5)">
      <circle r="3.8" fill="#e2f4fa" opacity=".24"/>
      <g class="tail-rotor" stroke-width="1">${(duct?[0,36,72,108,144]:[0,...(twin?[90]:[])]).map(angle=>`
        <g transform="rotate(${angle})"><path d="M-3.7 0H3.7" stroke="#e5f2ff"/>
        <path d="M-3.7 0h1M2.7 0h1" stroke="#fa674f"/></g>`).join("")}</g>
      <circle r=".8" fill="#294457"/>
    </g>
    <circle class="nav-light" cx="${tail-1}" cy="${twin?-11:robinson?-9:-10}" r=".65" fill="#ff4747"/>
    <circle cx="${twin?14:robinson?9:10.5}" cy="2" r=".65" fill="#fff6d7"/>
    </g>`;
}

import { filmModel, animateModel } from "./artwork.js";
// Purely visual transitions. Never append synthetic points to a recording.
import { helicopterProfile, animateRotor, rotorSetting, helicopter, rotorLeg, rotorAt } from "./rotor.js";
import { animateScenery, runwayEnd, runwayScene, engineVoice, scenery, livery } from "./cinema.js";
import { extendedEvidence } from "./approach.js";
import runways from "./runways.js";
import { aircraftIcon, identityCheck } from "./tracking.js";
import { esc } from "./ui.js";

import { strip, matchRunway } from "./runway-evidence.js";

import { traceCurve, approachPlan, approachProgress, rollout, flightCurve, animateCourse } from "./landing.js";

// A ground transition or a classified final is required. Losing a signal alone is never a landing.
export function runwayLeg(card,a,b) {
  if (helicopter(a) || helicopter(b)) {
    const track=card.session?.tracks?.get(a?.trackKey);
    return rotorLeg(card,a,b,track?.[a?.position-1],track?.[b?.position+1]);
  }
  const takeoff=b?.event==="departure" && !b.ground && (!a || a.ground);
  const landing=a?.approach && !a.ground && (b?.event==="arrival" && b.ground ||
    !b && ["Probable landing","Possible landing"].includes(a.outcome));
  if ((!takeoff && !landing) || a?.maneuver || b?.maneuver || a?.uncertain || b?.uncertain || b?.gap) return;
  const p=takeoff?b:a;
  const evidence=card.session?.matches?.get(takeoff?b:b?.ground?b:a);
  const end=evidence?evidence.end:p.runway_hint || (takeoff?a:b)?.runway_hint;
  const axis=strip(card,end);
  if (!axis || (a && b && b.time<=a.time) || a?.runway_hint && b?.runway_hint && a.runway_hint!==b.runway_hint) return;
  const t=axis.along(p);
  if (axis.offset(p)>1.8 || (takeoff?t<.3:t>.6)) return;
  const at=axis.at;
  // Keep the roll on the centreline, even if the nearest fix is over the strip.
  const model=rollout(p);
  const departure=t0=>at(Math.min(model.length,t)*t0);
  const arrival=t0=>at(Math.max(0,t)+(Math.max(model.length,t+.18)-Math.max(0,t))*t0);
  const steps=takeoff?
    [[0,departure(.03),.65],[.12,departure(.06),.65],[.24,departure(.15),.66],[.36,departure(.3),.67],[.48,departure(.51),.69],[.55,departure(.67),.75],[.61,departure(.82),.84],[.68,departure(1),.96],[1,p,1.12]]:
    [[0,p,1.12],[.39,arrival(0),.88],[.51,arrival(.18),.69],[.6,arrival(.45),.68],[.7,arrival(.69),.67],[.8,arrival(.86),.66],[.9,arrival(.965),.65],[1,arrival(1),.65]];
  if (takeoff) {
    // Accelerate along the runway, then ease into the reported climb.
    for (const step of steps.slice(0,-1)) step[1]=departure(.03+.97*(step[0]/.68)**(model.seconds===11?2.22:model.seconds===8?1.78:2));
    const lift=steps.at(-2)[1];
    const fraction=model.seconds===11?.43:model.seconds===8?.51:.47;
    const mid={x:lift.x+(p.x-lift.x)*fraction,y:lift.y+(p.y-lift.y)*fraction};
    steps.splice(-1,0,[.84,mid,1.06]);
  }
  if (landing) for (const step of steps) if (step[0]>.51) {
    const u=(step[0]-.51)/.49;
    step[1]=arrival(.18+.82*(1-Math.pow(1-u,model.brake)));
  }
  // A measured off-centre ground fix can support a turn off the runway.
  // Never invent a taxiway exit for a lost final.
  const exit=!takeoff && t<.4 && b?.ground && b.event==="arrival" && !b.uncertain && !b.gap &&
    b.time-a.time<=330000 && axis.along(b)>.55 && axis.along(b)<1 &&
    axis.offset(b)>.06 && axis.offset(b)<.45 && Number.isFinite(b.speed) && b.speed>=0 && b.speed<45;
  if (exit) {
    const stop=axis.along(b)-.04;
    for (const step of steps) if (step[0]>.51) step[0]=.51+(step[0]-.51)*(.36/.49);
    const start=Math.max(0,t);
    for (const step of steps.slice(1)) step[1]=at(start+(axis.along(step[1])-start)*(stop-start)/(Math.max(model.length,t+.18)-start));
    const join=at(axis.along(b)),begin=at(stop);
    for (let i=1;i<=6;i++) {
      const t=i/6,u=1-t;
      const pos=k=>u*u*begin[k]+2*u*t*join[k]+t*t*b[k];
      steps.push([i===6?1:.87+t*.13,i===6?b:{x:pos("x"),y:pos("y")},.65]);
    }
  }
  // Start a low arrival at its measured position and brake over remaining runway.
  // Advancing the camera clock too avoids replaying a second approach.
  const field=card.data.airport_elevation_ft;
  const agl=Number.isFinite(field) && Number.isFinite(p.alt)?p.alt-field:null;
  let entry=0;
  if (landing && agl!==null) {
    if (agl< -180 || (t>=0 && agl>350) || (t<0 && -t*axis.len>2 && agl< -50) ||
        p.vertical>250 || (Number.isFinite(p.speed) && p.speed<0)) return;
    if (t>=0 || (agl<=50 && -t*axis.len<.35)) {
      entry=t>=0 && agl<=25?.51:.39;
      const stop=exit?axis.along(b)-.04:Math.min(.97,Math.max(model.length,t+.12));
      if (stop<=t) return;
      const contact=entry===.51?t:Math.max(0,t)+.12*(stop-Math.max(0,t));
      const endTime=exit?.87:1;
      const tail=steps.filter(([u])=>u>entry);
      for (const step of tail) {
        if (step[0]<=endTime) {
          const brake=(step[0]-.51)/(endTime-.51);
          step[1]=at(contact+(stop-contact)*(1-(1-brake)**model.brake));
        }
        step[0]=(step[0]-entry)/(1-entry);
      }
      steps.splice(0,steps.length,[0,p,entry===.51?.69:.88],...tail);
    }
  }
  return {p,end,steps,takeoff,exit,entry,model,angle:axis.angle,kind:takeoff?"Takeoff":a.outcome || "Landing",...evidence};
}

export function airportMotion(card) {
  const r=card.replay;
  if (!card.session?.airport || !r || r.illustrate===false) return [];
  if (r.queue) {
    const clip=r.queue[r.cursor];
    return [clip.leg || {...clip,schematic:true}];
  }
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
      Math.hypot(q.x-p.x,q.y-p.y)<(q.time-p.time)/1000*(p.ground ? .055 : .38)+.5) {
      const track=card.session.tracks?.get(p.trackKey);
      plans.push({p,source:p,steps:flightCurve(p,q,track?.[p.position-1],track?.[q.position+1])});
    } else if (!q && b) plans.push({p,source:p,fade:true});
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

// A side elevation, independent of the map scale and of the measured fixes.
function profile(card,p) {
  const type=identityCheck(p).type;
  const classic=schematic(type,p.airline);
  const art=filmModel(card,p,aircraftIcon(type)[0]);
  if (!art) return classic;
  // Keep the original mechanics on the same timeline even during image decode.
  const start=classic.indexOf(">")+1;
  return classic.slice(0,start)+'<g class="film-classic">'+classic.slice(start,-4)+'</g>'+art+'</g>';
}

function schematic(type,airline) {
  const [base,accent]=livery(airline);
  const family=aircraftIcon(type)[0];
  const wide=family==="Wide-body" || family==="Freighter";
  const light=family==="Light aircraft" || family==="Turboprop";
  const twin=family==="Twin turboprop";
  const business=family==="Business jet";
  if (family==="Helicopter") return helicopterProfile(type);
  const quad=/^(A34.|A388|B74.)$/.test(type);
  const upperDeck=type==="A388" || /^B74/.test(type);
  const airbus=/^A3/.test(type),boeing=/^B7/.test(type),embraer=/^E(1|2|7|9)/.test(type);
  const design=light || twin?"Prop":airbus?"Airbus":boeing?"Boeing":embraer?"Embraer":"Other";
  const long=/^(B77W|B78X|A35K|A346|B748|B739|B39M|A321|A21N)$/.test(type);
  const short=/^(B736|B737|A318|A319|E170)$/.test(type);
  const nose=(wide?24:light?12:embraer?16:twin?14:boeing?20:18)+(long?2:short?-2:0);
  const spinner=light?13:twin?8:business?-6:wide?7:embraer?4:airbus?6:5;
  const sweep=wide?-16:boeing?-13:embraer?-8:-10;
  const wheel=light || twin?1.18:wide?1.7:1.46;
  const fan=light||twin?`<ellipse class="spinner" cx="${spinner}" cy="-1" rx=".8" ry="7.5" fill="#d5f4ff" opacity=".84"/>`:
    `<g transform="translate(${spinner} ${business?-1:2.6})"><ellipse rx="1.1" ry="1.6" fill="#081528"/>
       <path class="spinner" d="M0 -1.4V1.4M-.7 0H.7" stroke="#b6dce6" stroke-width=".55"/></g>`;
  const tail=(wide?-27:light?-15:embraer?-18:-20)+(long?-3:short?2:0);
  return `<g class="roll-plane" data-family="${family}" data-design="${design}" fill="#e0f0fa" stroke="#071c32" stroke-width=".65">
    ${!light && !twin?`<path d="M4 -2L${sweep} ${embraer?-6:-7}l-4 -3 1 5 14 5ZM${tail+5} -3l-8 -3 3 4h9Z" fill="#97b6ca"/>`:""}
    <path d="M${tail} -2l-2 ${wide?-11:-7}h4l7 ${wide?8:5}H${nose-7}Q${nose-(airbus?1:4)} ${wide?-7:-5} ${nose} ${boeing?0:-1}Q${nose+2} 2 ${nose-5} 3H-8Z"/>
    <g class="livery">
      <path d="M${tail} -2l-2 ${wide?-11:-7}h4l7 ${wide?8:5}Z" fill="${base}"/>
      <path d="M${tail+3} -2L-8 2H${nose-5}" fill="none" stroke="${base}" stroke-width="1.5"/>
      <path d="M${tail} -4l7 3H${nose-4}" fill="none" stroke="${accent}" stroke-width=".85"/>
    </g>
    <path d="M${tail+8} -2H${nose-8}" stroke="#102639" stroke-width="1.35" stroke-dasharray="1.2 2"/>
    <path d="M${nose-7} -4h3l3 3h-6Z" fill="#102639"/>
    ${light?'<path d="M-7 -5H9L6 -7H-11ZM13 -6V5" stroke="#9cd8ff" stroke-width="1.5"/>':
      `<path d="M6 -1L-9 4H-14L-2 -1Z" fill="#91ceff"/>
       ${business || twin?"":`<rect x="-1" y="1" width="${spinner+1}" height="${wide?4:embraer?2.6:3.2}" rx="${airbus?1.6:1}" fill="#7cb6d7"/>`}`}
    <path d="M${tail+1} -4l-1 -4h2l4 4Z" fill="${accent}"/>
    ${upperDeck?`<path d="M${type==="A388"?-17:1} -5l4 -3H14Q18 -8 21 -4Z"/>
      <path d="M${type==="A388"?-13:6} -6H15" stroke="#193a56" stroke-dasharray="1 2"/>`:""}
    ${quad?'<rect x="-9" y="2" width="7" height="3.3" rx="1.5" fill="#94bfd4"/>':""}
    ${twin?'<path d="M-9 -6H8L4 -8H-14Z"/><rect x="-4" y="-6" width="11" height="3.8" rx="2" fill="#99bdce"/><path d="M8 -10V5M-1 -5H7" stroke="#aec7dc" stroke-width="1.6"/>':""}
    ${business?'<path d="M-24 -9H-13L-18 -12H-25Z"/><rect x="-14" y="-3" width="8" height="3.5" rx="1.5" fill="#b3d7ec"/>':""}
    ${!light?`<path class="roll-flap" d="M-8 3h-7l-2 -1h9Z" fill="#91ceff"/>
    <path class="roll-spoiler" d="M-5 0l-6 -1" stroke="#ffcb85" stroke-width="1.6"/>`:""}
    ${airbus?'<path d="M-13 3l-2 -5 3 2 1 3Z" fill="#ffca79"/>':boeing?'<path d="M-13 4l-5 -5 3 1 4 3Z" fill="#6abce9"/>':embraer?'<path d="M-13 4l-3 -6 3 2 2 3ZM-21 -9h7" stroke="#bbe4f5"/>':""}
    ${twin?'<path d="M-23 -9h9l-6 -2h-5Z" fill="#9ac6db"/>':""}
    ${!light && !twin && !business?`<path d="M${nose-8} -3v5h1v-5ZM-11 -3v5" stroke="#24607b" stroke-width=".5"/>
      <path d="M-2 1h${wide?9:7}l-1 3h-6Z" fill="${boeing?"#7394b1":embraer?"#c1d7ed":"#91cede"}"/>`:""}
    ${engineVoice({type})[3]?'<g class="reverse-jet" opacity="0"><path d="M0 1l7 -3 5 1M0 4l7 2h7" stroke="#fff5d6" stroke-dasharray="2 1" fill="none"/><path d="M1 1v3" stroke="#26374a" stroke-width="2"/></g>':""}
    ${light || twin?"":'<path class="engine-wake" d="M-2 3h-10m8 1h-16m13 1h-7" stroke="#d6efff" stroke-width=".75" opacity=".1"/>'}
    ${fan}
    <path class="landing-beam" d="M${nose-2} 2l25 3v5Z" stroke="none" fill="#ffedab" opacity=".45"/>
    <circle class="nav-light" cx="-8" cy="2" r="1.7" fill="#ff4747" stroke="#fff"/>
    <g class="suspension"><g class="roll-gear" fill="#182639" stroke="#dceeff" stroke-width=".5">
      <path d="M-7 2L-4 6L-1 2M${nose-9} 2l3 4" fill="none" stroke="#97aebe" stroke-width=".7"/>
      <path d="M-4 2V6M${nose-6} 2V6" stroke-width="1.3"/>
      <circle cx="-4" cy="6" r="${wheel}"/><circle cx="${nose-6}" cy="6" r="1.2"/>
      <path class="tyre" d="M-5.2 6h2.4M-4 4.8v2.4" stroke="white" stroke-width=".6"/>
      ${wide?'<circle cx="-7" cy="6" r="1.55"/>':""}
    </g></g></g>`;
}

// Approximate daylight from airport position and report time. Weather is
// taken only from a contemporary airport observation, never today's weather
// substituted for an old replay.
function conditions(m,card) {
  // A confirmed arrival clip starts airborne, but the station snapshot
  // belongs to the event scan. Use that same clock for light and weather.
  const time=m.source?.time??m.p.time,station=m.station||m.p.station;
  const [lat,lon]=card?.data?.centre||[];
  const date=new Date(time);
  const day=(time-Date.UTC(date.getUTCFullYear(),0,1))/86400000;
  const rad=Math.PI/180,declination=-23.44*Math.cos((day+10)*2*Math.PI/365.25)*rad;
  const hour=((time/3600000%24)-12)*15+lon;
  const sun=Math.sin(lat*rad)*Math.sin(declination)+Math.cos(lat*rad)*Math.cos(declination)*Math.cos(hour*rad);
  const night=sun<0;
  const age=time-Date.parse(station?.observed);
  const haze=age>=0 && age<=5400000 && Number.isFinite(station.visibility_km) && station.visibility_km<8;
  const solarX=hour<0?58:262;
  return `<rect class="strip-sky" width="320" height="64" rx="4" fill="${night?"#08162e":"#497899"}" opacity="${night?.96:.26}"/>
    ${night && sun<-.09?'<path d="M9 7h1M26 14h1M83 6h.8M127 5h1M215 13h1M255 9h.7M275 16h1M302 5h1" stroke="white" opacity=".75"/>':""}
    ${Math.abs(sun)<.14?`<g class="twilight"><rect width="320" y="16" height="31" fill="#f18d79" opacity=".36"/><rect width="320" y="28" height="15" fill="#ffc595" opacity=".5"/><circle cx="${solarX}" cy="${37-sun*105}" r="18" fill="#ffc697" opacity=".22"/><circle cx="${solarX}" cy="${37-sun*105}" r="10" fill="#ffc697" opacity=".42"/><circle cx="${solarX}" cy="${37-sun*105}" r="6" fill="#ffdc87"/></g>`:""}
    ${night?'<rect class="night-lights" width="320" y="42" height="21" opacity=".12"/>':""}
    ${haze?'<rect class="strip-haze" width="320" height="45" fill="#a4bace" opacity=".36"/>':""}`;
}

function rotorStrip(m,card) {
  const sky=conditions(m,card),night=sky.includes("night-lights");
  const label=m.p.name||m.p.callsign||card?.session?.name||m.p.registration||m.p.id;
  const setting=rotorSetting(card,m);
  const pad=m.rotor==="out" || m.rotor==="in";
  return `<div class="roll-strip rotor-strip" data-setting="${setting}" data-rotor="${m.rotor}" data-roll="${m.takeoff?"out":"in"}"
    ${m.frames?'data-poses="'+esc(JSON.stringify(m.frames))+'"':""}
    data-slot="${m.slot||0}" data-slots="${m.slots||1}">
    <small>Illustration · ${esc(label)} · ${esc(m.kind)} · ${esc(m.confidence)} · ${setting}</small>
    <svg viewBox="80 0 160 64" role="img" aria-label="Illustrated ${esc(m.kind)}">
      <svg width="320" height="64" overflow="hidden">
      ${sky}<g class="rotor-camera">${scenery(night,card?.icao,setting)}
      <path d="M-80 44H400V78H-80Z" fill="#274940"/>
      ${pad?`<g transform="translate(${m.takeoff?100:220} 51)">
        <ellipse rx="34" ry="8" fill="#233d46" stroke="#b4c8bd" stroke-width=".45"/>
        <path d="M-30 -4H30M-30 4H30" stroke="#87ffd1" stroke-linecap="round" stroke-width="1.7" stroke-dasharray=".2 9.8"/>
        <ellipse rx="31" ry="7" fill="#415664" stroke="#d9e4e5" stroke-width=".65"/>
        <ellipse rx="22" ry="5" fill="none" stroke="#f7cd63" stroke-width=".85"/>
        <path d="M-7 -3V3M7 -3V3M-7 0H7" stroke="#fff" stroke-width="2"/>
        <path d="M-30 -3H31M-30 3H31" stroke="#88ffd4" stroke-dasharray="1 59" stroke-width="2"/>
      </g>`:""}
      <ellipse class="roll-shadow" rx="16" ry="2" fill="#061323"/>
      ${profile(card,m.p)}</g></svg></svg>
    <small class="runway-reason">${esc(m.reason)}</small></div>`;
}

export function rollStrip(plans,card) {
  return plans.filter(m=>m.end || m.rotor || m.airborne).map(m=>{
    if (m.airborne && !m.rotor) {
      const sky=conditions(m,card);
      return `<div class="roll-strip flyby" data-slot="0" data-slots="1" data-poses="${esc(JSON.stringify(m.frames))}">
        <small>Illustration · ${esc(m.p.name||m.p.callsign||card?.session?.name||m.p.registration||m.p.id||"Aircraft")} · ${esc(m.kind)} · Between reports</small>
        <svg viewBox="80 0 160 64" role="img" aria-label="Illustrated ${esc(m.kind)}">
          ${sky}${scenery(sky.includes("night-lights"),card.icao,"Countryside")}
          <path fill="#274940" d="M0 44H320V64H0Z"/>
          ${profile(card,m.p)}
        </svg></div>`;
    }
    if (m.rotor) return rotorStrip(m,card);
    if (helicopter(m.p) && !identityCheck(m.p).warning) return "";
    const scene=runwayScene(m,card && strip(card,m.end)?.angle), sky=conditions(m,card)+scene.clouds;
    const night=sky.includes("night-lights");
    const film=card?.cockpit && card.replay?.journey && card.replay.journey.layout!=="Cockpit";
    const perspective=film || (card?.replay?.queue?card.replay.perspective:card?.director?.tv);
    const tv=card?.director?.tv && card.director;
    const fixed=["Side","Runway end","Approach"].indexOf(tv?.camera);
    const cuts=(film || tv && fixed<0) && !card.motion?.matches;
    const angle=cuts?(m.takeoff?1:2):fixed>=0?fixed:card?.replay?.queue?card.replay.endView||0:
      !card?.director?.tv?0:
      m.takeoff?1:card.landing?.active?1:2;
    const cinema=(film || ["Cinema","Flight theatre"].includes(tv?.layout)) && !card.motion?.matches;
    const track=cinema || card?.replay?.queue && (card.replay.cinema || card.replay.sideTrack || card.replay.cameraMode==="Director");
    return `<div class="roll-strip${cuts?" auto-cut":""}" data-entry="${m.entry||m.leg?.entry||0}" data-angle="${angle}" data-exit="${!!(m.exit||m.leg?.exit)}" data-roll="${m.takeoff?"out":"in"}" data-slot="${m.slot||0}" data-slots="${m.slots||1}">
    <small>${identityCheck(m.p).warning?`<span class="amber">⚠ ${esc(identityCheck(m.p).warning)} · </span>`:""}Illustration · ${esc(m.p.name||m.p.callsign||card?.session?.name||m.p.registration||m.p.id)} · RWY ${esc(m.end)} · ${esc(m.kind)}${m.fixes||m.leg?.fixes?" · Approach sequence · "+(m.fixes||m.leg.fixes)+" fixes":""}${m.climb||m.leg?.climb?" · Recorded climb":""}${m.taxi||m.leg?.taxi?" · Recorded taxi fix":""}</small>
    <svg viewBox="${cinema?"80 0 160 64":"0 0 320 64"}" role="img" aria-label="Illustrated ${esc(m.kind)} · ${aircraftIcon(identityCheck(m.p).type)[0]} · side view">
      <svg width="320" height="64" overflow="hidden">${sky}${scenery(night,card?.icao)}
      ${scene.sock}
      <g class="${track?"side-track":"side-fixed"}">
      <path d="M-175 45H495V64H-175Z" fill="#264748" opacity=".72"/>
      <path d="M-170 42H490M122 42Q132 43 140 51M252 42Q235 43 218 51" stroke="#556376" stroke-width="4" fill="none"/>
      <path d="M-170 42H490M122 42Q132 43 140 51M252 42Q235 43 218 51" stroke="#f3cb6b" stroke-width=".55" fill="none"/>
      <path d="M-170 44H0M320 44H490" stroke="#ffedb6" stroke-width="2" stroke-dasharray="2 9"/>
      <path d="M-32 47H0M-32 54H0" stroke="#fff" stroke-width="1.5" stroke-dasharray="1 5"/>
      <path class="approach-lights" d="M-120 49H6" stroke="#fffbd1" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="1 21"/>
      ${perspective?`<g class="perspective-runway">
        <path d="M-170 43l43 -8 18 6 39 -11 58 10 27 -5 55 5 48 -7 40 7 74 -10 52 9 41 -4 60 8Z" fill="#41657d" opacity=".55"/>
        <path d="M6 48L316 40V63L6 55Z" fill="#3c4b61" stroke="#aec4df" stroke-width=".75"/>
        <path d="M8 51.5h6m5 0h8m6 0h10m7 0h13m9 0h17m10 0h19m12 0h22m14 0h28m18 0h33m20 0h38" stroke="white" stroke-width="1.1"/>
        <path d="M8 48v7M12 48v7" stroke="#78f5cd" stroke-width="1.7"/>
        <path d="M28 49l15 -.3m-15 5.3 15 .3M247 46l38 -1m-38 12 38 1" stroke="#fff" stroke-width="2"/>
        <path d="M9 47L314 39M9 56L314 64" stroke="#f6eec4" stroke-width="1.6" stroke-dasharray="1 8"/>
      </g>`:`<path d="M6 52H314" stroke="#435569" stroke-width="13"/>
      <path d="M7 46H313M7 58H313" stroke="#bedaf2" stroke-width="1.5" stroke-dasharray="2 8"/>
      <path d="M18 52H302" stroke="#f0f5fa" stroke-dasharray="12 8"/>
      <path d="M10 48v8m4-8v8m292-8v8m4-8v8" stroke="#fff" stroke-width="2"/>
      <path d="M5 46v12" stroke="#62ebbb" stroke-width="2"/><path d="M315 46v12" stroke="#ff8c79" stroke-width="2"/>
      <path d="M40 48h16m-16 8h16m206-8h16m-16 8h16" stroke="#fff" stroke-width="2.5"/>
      <path d="M78 48h8m-8 8h8m148-8h8m-8 8h8" stroke="#fff" stroke-width="1.4"/>
      `}
      ${night?'<g class="runway-glow" fill="#fff4bd"><ellipse rx="27" ry="3" opacity=".4"/><ellipse rx="14" ry="2.5"/></g><path class="edge-lights" d="M7 44H313M7 60H313" stroke="#fff7be" stroke-width="2.6" stroke-linecap="round" stroke-dasharray=".1 10"/>':""}
      ${night?'<g class="taxi-lights" fill="none" stroke-linecap="round"><path d="M8 44H312M8 60H312" stroke="#ffda74" opacity=".2" stroke-width="5" stroke-dasharray=".1 10"/><path d="M15 41H308" stroke="#63cfff" stroke-width="1.25" stroke-dasharray=".1 8"/></g>':""}
      ${m.exit||m.leg?.exit?'<path class="turn-off" d="M202 52Q227 52 244 39" fill="none" stroke="#fed274" stroke-width="1.35"/>':""}
      <path d="M74 50h57m-43 4h57m32 -4h63m-56 4h46" stroke="#101822" opacity=".36" stroke-width=".9" stroke-dasharray="18 1 8 2 5"/>
      <path d="M0 44H320M0 60H320" stroke="#e6ecdb" stroke-width=".44" opacity=".68"/>
      ${scene.wet}
      ${scene.wet && aircraftIcon(identityCheck(m.p).type)[0]!=="Helicopter"?'<g class="wheel-spray" opacity="0" fill="#eaf6ff"><path d="M0 0Q-13 -7 -29 -4L-6 1M-6 -2l-17 -6 12 6"/><circle cx="-20" cy="-7" r=".7"/><circle cx="-34" cy="-5" r=".8"/></g>':""}
      <ellipse class="roll-shadow" rx="19" ry="2.1" fill="#041022" opacity=".65"/>
      ${!m.takeoff && aircraftIcon(identityCheck(m.p).type)[0]!=="Helicopter"?'<ellipse class="tyre-mist" rx="6" ry="2.5" fill="#fff" opacity="0"/><g class="tyre-smoke" fill="#dce8f4" opacity="0"><ellipse rx="8" ry="2"/><ellipse cx="-5" cy="-2" rx="4" ry="3"/></g>':""}
      ${profile(card,m.p)}</g>${scene.mist}${scene.rain}</svg></svg>
    ${angle?runwayEnd(m,sky,scene,angle===2,card?.icao,night,cinema):""}
    ${cuts?runwayEnd(m,sky,scene,angle!==2,card?.icao,night,cinema):""}
    ${m.confidence?`<small class="runway-reason">${esc(m.confidence)} · ${esc(m.reason)}</small>`:""}</div>`;}).join("");
}

// The inset always uses the airport's original range, independent of camera zoom.
function radarInset(card,world,leg,opts) {
  const r=card.replay,k=54/card.data.radius_km;
  const dot=p=>`translate(${60+p.x*k}px,${60-p.y*k}px)`;
  const traffic=r.points[r.index].planes.filter(p=>p.id!==leg.p.id);
  world.closest(".plot").insertAdjacentHTML("beforeend",`<svg class="radar-inset" viewBox="0 0 120 120" role="img" aria-label="Airport overview, north up · ${esc(leg.p.name)} illustrated">
    <circle cx="60" cy="60" r="58" fill="#071827" stroke="#85bacb" opacity=".94"/>
    <g stroke="#537489" fill="none"><circle cx="60" cy="60" r="29"/><path d="M6 60H114M60 16V114"/></g>
    <text x="60" y="14" fill="#bedfe9" font-size="10" text-anchor="middle">N</text>
    <circle cx="60" cy="60" r="3" stroke="#5af0c2" fill="none"/>
    ${traffic.map(p=>`<circle r="2.5" fill="#95d8ff" style="transform:${dot(p)}"/>`).join("")}
    <path class="inset-plane" d="M0 -6L4 5L0 3L-4 5Z" fill="#ffca79" stroke="#081627" />
  </svg>`);
  world.closest(".plot").querySelector(".radar-inset .inset-plane").animate(
    leg.steps.map(([offset,p])=>({offset,transform:dot(p)+" rotate("+leg.angle+"deg)"})),opts);
}

function paintRunway(world,x,y,length,leg,zoom) {
  const tick=Math.min(1/zoom,length/85);
  world.insertAdjacentHTML("beforeend",`<g class="runway-paint" transform="translate(${x},${y}) rotate(${leg.angle})">
    <path d="M0 0V-${length}" vector-effect="non-scaling-stroke" stroke="#fff" stroke-dasharray="6 5" stroke-opacity=".85"/>
    ${[0,1].map(end=>`<g transform="translate(0,${-end*length}) rotate(${180*end}) scale(${tick})">
      <path d="M-6 0H6" stroke="${end?"#ff9286":"#68ffe1"}" stroke-width="2"/>
      <path d="M-4 -2v-7m2 0v7m4 0v-7m2 0v7" stroke="white" stroke-width="1.2"/>
      <path d="M-4 -21v-10M4 -21v-10" stroke="#fff" stroke-width="2.4"/>
    </g>`).join("")}
    <text transform="scale(${tick})" x="12" y="4" stroke="#061326" stroke-width="3" paint-order="stroke" fill="#bcfff5" font-size="12">${esc(leg.end)}</text>
  </g>`);
  const paint=world.lastElementChild;
  if (!world.classList.contains("runway-camera") && world.querySelector(".runway-ends text"))
    paint.querySelector("text").remove();
  const marker=world.querySelector(":scope > .target,:scope > .illustrated-track");
  if (marker) world.insertBefore(paint,marker);
}

function camera(card,world,plans,xy,opts) {
  const legs=plans.filter(m=>m.steps && m.end);
  if (!legs.length) return;
  // Keep callsigns out of the runway numbers. The strip carries the full label.
  const leg=legs[0];
  const badge=card.shadowRoot.querySelector(".replay-mark");
  if (badge) badge.textContent+=" · RWY "+[...new Set(legs.map(m=>m.end))].join(" / ");
  if (card.replay.camera===false || card.replay.manualScan===card.replay.index) return;
  const axis=strip(card,leg.end);
  const [x,y]=xy(axis.at(0)), [u,v]=xy(axis.at(1));
  const length=Math.hypot(u-x,v-y);
  const panel=card.shadowRoot.querySelector(".scope-info.airport-replay");
  const narrow=panel && world.ownerSVGElement.clientWidth<600;
  const mode=card.replay.cameraMode||"Track";
  const auto=mode==="Director";
  if (mode==="Overview" || auto) radarInset(card,world,leg,opts);
  const mid=[(x+u)/2,(y+v)/2];
  const extent=Math.max(length/2,...leg.steps.map(([,p])=>{
    const [a,b]=xy(p);
    return Math.hypot(a-mid[0],b-mid[1]);
  }));
  const fit=mode==="Track" || auto?13:(narrow?135:206)/extent;
  const zoom=Math.max(1,Math.min(mode==="Overview"?3:13,fit,(narrow?165:235)/length));
  if (zoom<=1) return;
  const keys=[];
  // Sample the same piecewise route as the marker. Ease the camera independently
  // so that changing range doesn't send a distant fix sweeping across the scope.
  for (const m of legs.filter(m=>m.end===leg.end)) {
    for (let i=0;i<=40;i++) {
      const t=i/40;
      const next=m.steps.findIndex(([at])=>at>t);
      const [t0,a]=m.steps[next<0?m.steps.length-2:next-1];
      const [t1,b]=m.steps[next<0?m.steps.length-1:next];
      const k=(t-t0)/(t1-t0);
      const [mx,my]=xy({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});
      // Blend the overview, tracking and fixed runway shots on the same
      // normalized path as the aircraft, including reverse seeks.
      const ease=f=>{const v=Math.min(1,Math.max(0,f));return v*v*(3-2*v);};
      const follow=auto?ease((t-.08)/.23)*(m.takeoff?1-.55*ease((t-.74)/.26):1-ease((t-.67)/.19)):Number(mode==="Track");
      const cx=mid[0]+(mx-mid[0])*follow,cy=mid[1]+(my-mid[1])*follow;
      const ramp=Math.min(1,t/(m.takeoff ? .22:.42),(1-t)/(m.takeoff ? .34:.22));
      const weight=auto?.18+.82*ease(t/.38)*(1-.62*ease((t-.76)/.24)):mode==="Track"?ramp*ramp*(3-2*ramp):1;
      // Limit zoom by the most distant runway end at every camera key.
      const bound=Math.max(Math.hypot(cx-x,cy-y),Math.hypot(cx-u,cy-v),1);
      let z=1+(Math.max(1,Math.min(zoom,202/bound))-1)*weight;
      // Fit all three points inside the circular scope, including late climb.
      const radius=narrow?151:202;
      if (auto) z=Math.min(z,radius/Math.max(1,bound,Math.hypot(mx-cx,my-cy)));
      const dx=auto?300-z*cx:300*(1-z)-(cx-300)*(z-1+weight);
      const dy=auto?250-z*cy:250*(1-z)-(cy-250)*(z-1+weight);
      keys.push({offset:((m.slot||0)+t)/(m.slots||1),z,
        transform:`translate(${dx}px,${dy}px) scale(${z})`});
    }
  }
  world.classList.add("runway-camera");
  if (card.options.runways) paintRunway(world,x,y,length,leg,zoom);
  world.animate(keys.map(({offset,transform})=>({offset,transform})),opts);
  for (const target of world.querySelectorAll(".target")) {
    const wrap=document.createElementNS("http://www.w3.org/2000/svg","g");
    wrap.classList.add("airframe");
    wrap.append(...target.childNodes);
    target.append(wrap);
  }
  for (const icon of world.querySelectorAll(".airframe")) {
    icon.animate(keys.map(({offset,z})=>({offset,scale:String(1/z)})),opts);
  }
  const range=card.shadowRoot.querySelector(".range");
  if (range) range.textContent="RWY "+leg.end+" · "+leg.p.name;
}

function avoidMovingLabels(world,shifts) {
  if (!shifts.size) return;
  const occupied=[];
  for (const label of [...world.querySelectorAll(".target .tag")].reverse()) {
    const target=label.closest(".target");
    const [dx,dy]=shifts.get(target.dataset.id)||[0,0];
    const a=target.transform.baseVal[0].matrix,b=label.transform.baseVal[0].matrix;
    const rect=label.querySelector("rect");
    const x=a.e+b.e,y=a.f+b.f;
    const box=[x+Math.min(0,dx),y+Math.min(0,dy),
      x+rect.width.baseVal.value+Math.max(0,dx),y+rect.height.baseVal.value+Math.max(0,dy)];
    if (occupied.some(([l,t,r,b])=>l<box[2] && t<box[3] && r>box[0] && b>box[1]))
      label.style.visibility="hidden";
    else occupied.push(box);
  }
}

export function animateAirport(card,scale,duration) {
  const root=card.shadowRoot, world=root.querySelector(".map .world");
  if (!world || card.replay.illustrate===false) return;
  const plans=airportMotion(card);
  const prior=card.replay.queue || card.replay.hold!=null?new Set(root.getAnimations()):null;
  const compact=root.querySelector(".scope-info.airport-replay");
  if ((card.replay.largeSide || card.replay.cinema) && card.replay.queue) {
    const strip=root.querySelector(".airport-replay .roll-strip");
    if (strip) {
      const overlay=document.createElement("div");
      overlay.className="runway-inset large-side"+(card.replay.cinema?" cinema-only":"");
      if (card.replay.cinema) {
        const picture=strip.querySelector(".end-scene")||strip.querySelector("svg");
        picture.setAttribute("viewBox","80 0 160 64");
      }
      overlay.append(strip);
      world.closest(".plot").append(overlay);
    }
  } else if (compact && compact.offsetTop>world.ownerSVGElement.clientHeight*.4) {
    // The lower half of a portrait screen has room for either the controls
    // or the animation. Keep the active strip over the map, above both.
    const strips=compact.querySelectorAll(".roll-strip");
    if (strips.length) {
      const overlay=document.createElement("div");
      overlay.className="runway-inset";
      overlay.append(...strips);
      world.closest(".plot").append(overlay);
    }
  }
  // Keep each callsign attached to its own moving aircraft. Suppress only
  // lower-priority tags whose swept bounds intersect during this transition.
  const xy=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
  const shifts=new Map();
  for (const m of plans) {
    if (!m.source || m.end || m.rotor || !m.steps) continue;
    const [x,y]=xy(m.source),[u,v]=xy(m.steps.at(-1)[1]);
    if (Math.hypot(u-300,v-250)<=224) shifts.set(m.source.id,[u-x,v-y]);
  }
  avoidMovingLabels(world,shifts);
  const targets=new Map([...world.querySelectorAll(".target")].map(el=>[el.dataset.id,el]));
  const full=card.replay.duration||duration;
  const opts={duration:full,delay:duration-full,fill:"both"};
  for (const m of plans) {
    if (m.schematic) continue;
    const source=targets.get(m.source?.id || (card.replay.queue && m.p.id));
    if (m.fade) {source?.animate([{opacity:1,offset:.68},{opacity:0}],opts);continue;}
    if (!m.end && !m.rotor && source) {
      const end=xy(m.steps.at(-1)[1]);
      if (Math.hypot(end[0]-300,end[1]-250)<=224) {
        if (card.options.trails) traceCurve(source,m.steps,xy,opts);
        animateCourse(source,m.steps,opts);
        source.animate(m.steps.map(([offset,p])=>({offset,transform:`translate(${xy(p).join("px,")}px)`})),opts);
      }
      continue;
    }
    if (!m.end && !m.rotor && !m.appear) continue;
    const [x,y]=xy(m.p);
    if (m.appear && Math.hypot(x-300,y-250)>224) continue;
    const angle=m.angle??m.p.track;
    if (!Number.isFinite(angle)) continue;
    const icon=aircraftIcon(identityCheck(m.p).type)[2];
    world.insertAdjacentHTML("beforeend",`<g class="illustrated-track" pointer-events="none" clip-path="url(#scope)">
      <g><g class="airframe"><path d="${icon}" transform="rotate(${angle})" stroke="#06182b" fill="#ffca79"/>
      ${m.end?"":`<text y="-22" text-anchor="middle" font-size="11" fill="#ffda98" stroke="#071625" stroke-width="3" paint-order="stroke">${esc(m.p.name)}</text>`}</g></g></g>`);
    const ghost=world.lastElementChild.firstElementChild;
    if (m.end || m.rotor) {
      const frame=ghost.firstElementChild;
      const shadow=frame.firstElementChild.cloneNode();
      shadow.classList.add("air-shadow");
      shadow.setAttribute("fill","#020c17");
      frame.prepend(shadow);
      shadow.animate(m.steps.map(([offset,,size])=>{
        const height=Math.max(0,(size-.68)*25);
        return {offset,translate:height+"px "+(1+height)+"px",opacity:.46-height*.025};
      }),slotTiming(opts,m.slot,m.slots));
    }
    if (source) {
      if (m.slots>1) source.style.opacity="0";
      else source.animate([{opacity:1},{opacity:0,offset:.05},{opacity:0}],opts);
    }
    if ((m.end || m.rotor) && !(m.slots>1)) {
      ghost.parentNode.animate([{opacity:0},{opacity:1,offset:.05},{opacity:1,offset:.96},
        {opacity:card.replay.queue?1:.35}],opts);
    }
    if (card.replay.queue && card.options.trails) traceCurve(ghost.parentNode,m.steps,xy,opts);
    if (m.fixes || m.taxi || m.climb) {
      let course=angle;
      ghost.firstElementChild.animate(m.steps.map(([offset,p,,track,bank=0],i)=>{
        const prior=m.steps[i-1]?.[1];
        const bearing=track??(prior && offset>.87 && m.exit?
          Math.atan2(p.x-prior.x,p.y-prior.y)*180/Math.PI:angle);
        course+=((bearing-course)%360+540)%360-180;
        return {offset,rotate:(course-angle)+"deg",scale:Math.cos(bank*Math.PI/180)+" 1"};
      }),opts);
    } else if (m.exit) {
      const last=m.steps.at(-1)[1],before=m.steps.at(-2)[1];
      const turn=(Math.atan2(last.x-before.x,last.y-before.y)*180/Math.PI-m.angle+540)%360-180;
      ghost.firstElementChild.animate([{rotate:"0deg"},{offset:.89,rotate:"0deg"},{rotate:turn+"deg"}],opts);
    }
    ghost.animate((m.steps||[[0,m.p,1],[1,m.p,1]]).map(([offset,p,size])=>({
      offset,transform:`translate(${xy(p).join("px,")}px) scale(${size})`,
      opacity:m.appear?offset:m.slots>1 && (offset===0 || offset===1)?0:!source && !offset ? .25 : 1
    })),slotTiming(opts,m.slot,m.slots));
  }
  camera(card,world,plans,xy,opts);
  animateStrips(root,opts);
  if (prior) {
    const r=card.replay;
    r.animations=root.getAnimations().filter(a=>!prior.has(a) && a.effect.target.closest(".world,.roll-strip,.radar-inset"));
    if (!r.playing) for (const a of r.animations) {
      a.pause();
      a.currentTime=0;
    }
  }
  const badge=root.querySelector(".replay-mark");
  if (badge && plans.length) badge.textContent+=" · Illustrated";
}

function slotTiming(opts,slot=0,slots=1) {
  const duration=opts.duration/slots;
  return {...opts,duration,delay:(opts.delay||0)+duration*slot,fill:"both"};
}

export function animateStrips(root,base) {
  for (const el of root.querySelectorAll(".roll-strip")) {
    const opts=slotTiming(base,+el.dataset.slot,+el.dataset.slots);
    const entry=Number(el.dataset.entry)||0;
    if (entry) {
      opts.duration/=1-entry;
      opts.delay-=entry*opts.duration;
    }
    if (+el.dataset.slots>1) {
      el.animate([{opacity:0},{opacity:1,offset:.02},{opacity:1,offset:.98},{opacity:0}],opts);
    }
    const out=el.dataset.roll==="out";
    // Both cameras share one timeline, including time already played
    // when a radar refresh or a settings change rebuilds the stage.
    if (el.classList.contains("auto-cut")) {
      const [end,finish]=el.querySelectorAll(".end-scene");
      const [first,last]=out?[.30,.73]:[.35,.80];
      // Hard cuts prevent the translucent sky revealing a second aircraft.
      const side=el.querySelector("svg");
      for (const view of [side,end,finish])
        view.animate([[0,end],[first,side],[last,finish],[1,finish]].map(([offset,active])=>
          ({offset,opacity:active===view?1:0,easing:"steps(1,end)"})),opts);
    }
    const plane=el.querySelector(".roll-plane");
    animateModel(el,opts);
    for (const cloud of el.querySelectorAll(".high-clouds"))
      cloud.animate([{transform:"translateX(-9px)"},{transform:"translateX(13px)"}],opts);
    if (el.classList.contains("flyby")) {
      plane.animate(JSON.parse(el.dataset.poses).map(([offset,x,y,pitch,bank])=>({
        offset,transform:`translate(${160+(x-160)*.32}px,${y}px) rotate(${pitch}deg) scale(${1.13+.16*Math.sin(offset*Math.PI)}) scaleY(${Math.cos(bank*Math.PI/180)})`
      })),opts);
      continue;
    }
    const flap=el.querySelector(".roll-flap"),spoiler=el.querySelector(".roll-spoiler");
    if (flap) {
      flap.style.transformOrigin="-8px 3px";
      flap.animate((out?[[0,-14],[.74,-14],[1,-4]]:[[0,-16],[.38,-32],[.72,-32],[1,-8]])
        .map(([offset,a])=>({offset,transform:"rotate("+a+"deg)"})),opts);
      if (!out) {
        spoiler.style.transformOrigin="-5px 0";
        spoiler.animate([[0,0],[.49,0],[.55,53],[.82,53],[1,0]]
          .map(([offset,a])=>({offset,transform:"rotate("+a+"deg)"})),opts);
      }
    }
    const tyre=el.querySelector(".tyre");
    if (tyre) tyre.style.transformOrigin="-4px 6px";
    tyre?.animate((out?[[0,0],[.2,80],[.5,550],[.68,950],[1,1120]]:[[0,0],[.47,0],[.66,520],[.84,850],[1,930]])
      .map(([offset,a])=>({offset,transform:"rotate("+a+"deg)"})),opts);
    el.querySelector(".tyre-smoke")?.animate([
      {offset:0,opacity:0,transform:"translate(136px,50px)"},
      {offset:.51,opacity:0,transform:"translate(144px,51px) scale(.4)"},
      {offset:.535,opacity:.7,transform:"translate(145px,49px)"},
      {offset:.64,opacity:0,transform:"translate(122px,42px) scale(2)"},{offset:1,opacity:0}
    ],opts);
    el.querySelector(".tyre-mist")?.animate([
      {offset:0,opacity:0},{offset:.52,opacity:0,transform:"translate(147px,51px) scale(.3)"},
      {offset:.555,opacity:.52,transform:"translate(150px,49px) scale(.86)"},
      {offset:.68,opacity:0,transform:"translate(143px,46px) scale(2.4)"},{offset:1,opacity:0}
    ],opts);
    el.querySelector(".nav-light").animate(Array.from({length:17},(_,i)=>({
      offset:i/16,opacity:i%2?.2:1
    })),opts);
    el.querySelector(".landing-beam").animate(out?
      [{opacity:.65},{offset:.66,opacity:.65},{opacity:0}]:
      [{opacity:.68},{offset:.5,opacity:.68},{opacity:.08}],opts);
    if (tyre && plane.dataset.family!=="Light aircraft") {
      const gear=out?[[0,1],[.68,1],[.74,.88],[.83,.15],[.87,0],[1,0]]:[[0,0],[.04,.12],[.14,.92],[.18,1],[1,1]];
      el.querySelector(".roll-gear").animate(gear.map(([offset,v])=>({
        offset,transform:`translateY(${(1-v)*3}px) scaleY(${v})`,opacity:v
      })),opts);
    }
    const rotor=plane.dataset.family==="Helicopter";
    const steps=rotor?animateRotor(el,opts):out?[[0,32,43,0],[.18,40,43,0],[.36,65,43,0],[.5,103,43,0],[.53,113,42.8,-2],[.56,124,42,-6],[.6,139,40.5,-9],[.65,159,38,-10],[.81,217,27,-10],[1,291,14,-8]]:
      [[0,32,15,1],[.22,81,31,0],[.37,114,40,-4],[.47,139,42.5,-5],[.51,149,42.7,-4],[.56,161,43,-1],[.59,168,43,0],[.72,195,43,0],[.87,215,43,0],[1,222,43,0]];
    const exit=el.dataset.exit==="true" && !rotor;
    if (exit) steps.splice(-1,1,[.93,228,40,0],[1,244,34,0]);
    if (out && !rotor) {
      const prop=plane.dataset.design==="Prop";
      const heavy=["Wide-body","Freighter"].includes(plane.dataset.family);
      for (const step of steps) if (step[0]<.5)
        step[1]=32+71*(step[0]/.5)**(heavy?2.23:prop?1.77:2);
      for (const step of steps) if (step[0]>.5) {
        step[3]*=prop?.76:1;
        step[2]=43-(43-step[2])*(prop?.84:.94);
      }
    }
    if (!out && !rotor && !exit) {
      const family=plane.dataset.family;
      const factor=["Wide-body","Freighter"].includes(family)?1.22:["Light aircraft","Twin turboprop","Turboprop"].includes(family) ? .7 : 1;
      for (const step of steps) if (step[0]>.51) step[1]=149+(step[1]-149)*factor;
    }
    el.querySelector(".wheel-spray")?.animate(steps.map(([offset,x,y])=>({
      offset,transform:`translate(${x-4}px,${y+8}px) scaleX(${out?.4+offset:1.6-offset})`,
      opacity:out?(offset<=.56?offset:0):offset<.51?0:(1-offset)*1.25
    })),opts);
    animateScenery(el,steps,opts);
    // Zoom the whole tracked side shot around the contact patch, never the
    // aircraft alone. Camera transforms use the same clock as seek and pause.
    const shot=el.querySelector(".side-track");
    if (shot && !rotor) {
      shot.style.transformOrigin="160px 43px";
      shot.animate(steps.map(([offset])=>{
        const k=Math.max(0,1-Math.abs(offset-(out?.58:.51))/.37);
        return {offset,scale:String(1+.32*k*k*(3-2*k))};
      }),opts);
    }
    const perspective=el.querySelector(".perspective-runway");
    plane.animate(steps.map(([offset,x,y,a])=>{
      const size=(1.08+(perspective?x/1750:0))*(exit && offset>.87?1-(offset-.87)*2:1);
      const top=Math.max(plane.dataset.family==="Wide-body"?17:14,y-7*(size-1));
      return {offset,transform:`translate(${x}px,${top}px) rotate(${a}deg) scale(${size})`};
    }),opts);
    el.querySelector(".roll-shadow").animate(steps.map(([offset,x,y])=>({offset,transform:`translate(${x+(43-y)*.46}px,${exit && offset>.87?y+8:51}px) scale(${.6+y/108},${1.5-y/90})`,opacity:(y/43)**2*.7})),opts);
  }
}

// Only a dedicated clip can borrow time from neighbouring scans. Leave
// the original reports and ordinary scan-to-scan playback untouched.
function extendSequence(card,leg,p) {
  if (!leg) return;
  const track=card.session.tracks?.get(p.trackKey);
  if (!track) return;
  const axis=strip(card,leg.end);
  const next=track[p.position+1];
  if (leg.takeoff) {
    if (!next || next.frame!==track[p.position].frame+1 || next.ground || next.gap ||
        identityCheck(next).warning || !Number.isFinite(next.alt) || !Number.isFinite(p.alt) ||
        next.alt<=p.alt || axis.along(next)<=axis.along(p)) return;
    const climb=flightCurve(p,next,null,track[p.position+2]);
    if (climb.length<3) return;
    for (const step of leg.steps) if (step[0]>.68) step[0]=.68+(step[0]-.68)*.5;
    leg.steps.push(...climb.slice(1).map(([u,q,,angle,bank])=>[u===1?1:.84+.16*u,q,1.12,angle,bank]));
    leg.climb=true;
    return;
  }
  let last=leg.p;
  const segments=[];
  for (let i=last.position-1;i>=0;i--) {
    const a=track[i];
    if (!a?.approach || a.ground || !Number.isFinite(a.alt) || !Number.isFinite(last.alt) ||
        a.alt<=last.alt || a.runway_hint && a.runway_hint!==leg.end || identityCheck(a).warning ||
        axis.along(a)>=axis.along(last) || a.frame+1!==track[i+1].frame || track[i+1].gap) break;
    const path=flightCurve(a,last,track[i-1],track[i+2]);
    if (path.length<3) break;
    segments.unshift(path);
    last=a;
  }
  if (segments.length) {
    const span=.24/(leg.p.time-last.time);
    if (leg.entry) {
      for (const step of leg.steps.slice(1)) step[0]=leg.entry+(1-leg.entry)*step[0];
      leg.entry=0;
    }
    leg.steps[0][0]=.24;
    const approach=segments.flatMap(s=>s.slice(0,-1).map(([t,q,,angle,bank])=>
      [(s[0][1].time-last.time+t*(s.at(-1)[1].time-s[0][1].time))*span,q,1.12,angle,bank]));
    leg.steps.unshift(...approach);
    leg.fixes=segments.length+1;
  }
  if (!leg.exit || !next?.ground || next.frame!==track[p.position].frame+1 ||
      !Number.isFinite(next.speed) || next.speed<0 || next.speed>35 || next.time<=p.time ||
      Math.hypot(next.x-p.x,next.y-p.y)>(next.time-p.time)*.000019+.04) return;
  const taxi=flightCurve(p,next);
  if (taxi.length<3) return;
  for (const step of leg.steps) if (step[0]>.87) step[0]=.87+(step[0]-.87)*.54;
  leg.steps.push(...taxi.slice(1).map(([t,q,,angle])=>[t===1?1:.9402+.0598*t,q,.65,angle]));
  leg.taxi=true;
}

// Boundary events can have just one fix. Show a schematic only, never invent a location.
export function runwayClips(card,frames) {
  const clips=[];
  for (const [index,frame] of frames.entries()) for (const p of frame.planes) {
    if (p.uncertain || p.maneuver) continue;
    // Preserve the neutral, warning-labelled schematic for a provider
    // event with conflicting identity. Never promote it to a rotor clip.
    if (helicopter(p) && !identityCheck(p).warning) {
      const track=card.session.tracks?.get(p.trackKey);
      const leg=!frame.gap && (track?rotorAt(card,track,p.position-1):
        rotorLeg(card,frames[index-1]?.planes.find(q=>q.trackKey===p.trackKey),p));
      if (leg) clips.push({...leg,index,spanMs:p.time-(track?.[p.position-1]?.time??frames[index-1]?.time),p,station:frame.station,leg:{...leg,station:frame.station,source:p}});
      continue;
    }
    const takeoff=p.event==="departure";
    const kind=takeoff?"Takeoff":p.event==="arrival"?"Landing":
      ["Possible landing","Probable landing"].includes(p.outcome)?p.outcome:null;
    if (!kind) continue;
    const prior=frames[index-1]?.planes.find(q=>q.trackKey===p.trackKey);
    const leg=frame.gap || p.gap ? null : takeoff || p.ground?
      runwayLeg(card,prior,p):runwayLeg(card,p,null);
    extendSequence(card,leg,p);
    const evidence=card.session.matches.get(p);
    clips.push({index,p,kind,takeoff,spanMs:prior && prior.ground!==p.ground && p.time-prior.time<=330000?p.time-prior.time:null,station:frame.station,...evidence,leg:leg && {...leg,station:frame.station,source:p}});
  }
  return clips;
}

export function continuation(card) {
  if (!card.lost || !card.session?.continueLanding) return;
  return finalLeg(card);
}

export function finalLeg(card) {
  const s=card.session;
  if (!s || card.replay || !card.online || s.archived) return;
  const p=s.points.at(-1),prior=s.points.at(-2);
  if (!p || identityCheck(p).warning || p.gap || p.ground || !p.approach || !(p.final || p.likely) || p.uncertain || p.maneuver ||
      !Number.isFinite(p.alt) || !(p.vertical< -100) || !(p.speed>=35 && p.speed<=250) ||
      !Number.isFinite(p.track) || p.track<0 || p.track>360 ||
      prior && (prior.maneuver || prior.uncertain || prior.alt!=null && prior.alt<=p.alt)) return;
  const evidence=matchRunway(card,p,prior,p.station);
  const axis=strip(card,evidence.end);
  if (!axis || -axis.along(p)*axis.len>16 || axis.offset(p)>.85 || axis.along(p)>.15 || Math.abs((p.track-axis.angle+540)%360-180)>16) return;
  const extended=Math.hypot(p.x,p.y)>8 || !p.final;
  if (extended && extendedEvidence(card,p,prior,evidence.end)) return;
  const leg=runwayLeg(card,{...p,runway_hint:evidence.end,outcome:"Possible landing"},null);
  if (!leg) return;
  const plan=approachPlan(p,Math.max(0,-axis.along(p)*axis.len));
  const consistent=!!prior && !prior.gap && !prior.ground && prior.alt>p.alt &&
    p.time-prior.time<=330000 && p.time>prior.time && axis.offset(p)<.35 &&
    Math.hypot(prior.x,prior.y)>Math.hypot(p.x,p.y) && (!prior.runway_hint || prior.runway_hint===leg.end);
  return {...leg,...evidence,...plan,extended,consistent};
}

export function animateContinuation(card,scale) {
  const leg=card.lost?continuation(card):finalLeg(card);
  if (!leg) return;
  const root=card.shadowRoot,world=root.querySelector(".map .world");
  if (!world) return;
  if (card.session.auto && card.options.runways) {
    const axis=strip(card,leg.end),start=axis.at(0);
    const x=300+(start.x-card.view[0])*scale,y=250-(start.y-card.view[1])*scale;
    const len=axis.len*scale;
    paintRunway(world,x,y,len,leg,Math.max(1,100/len));
    const range=root.querySelector(".range");
    if (range) range.textContent+=" · Est. RWY "+leg.end;
  }
  if (!card.lost && card.session.continueLanding && leg.eta>Date.now() &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const to=p=>[300+(p.x-card.view[0])*scale,250-(p.y-card.view[1])*scale];
    const a=to(leg.p),b=to(strip(card,leg.end).at(0));
    world.insertAdjacentHTML("beforeend",`<g class="final-projection" clip-path="url(#scope)" pointer-events="none">
      <path d="M${a.join(" ")}L${b.join(" ")}" stroke="#ffda98" stroke-width="1.5" stroke-dasharray="4 5"/>
      <g><circle r="10" stroke="#ffda98" stroke-width="1" fill="none"/>
      <path d="M0 -8L2 -2L8 2V4L2 2L1 6L4 8H-4L-1 6L-2 2L-8 4V2L-2 -2Z" transform="rotate(${leg.angle})" fill="none" stroke="#ffda98" stroke-width="1.3"/>
      <text x="12" y="-9" font-size="11" fill="#ffda98" stroke="#061326" stroke-width="3" paint-order="stroke">Est.</text></g></g>`);
    world.lastElementChild.lastElementChild.animate(Array.from({length:25},(_,i)=>{
      const u=approachProgress(leg,i/24);
      const v=a.map((n,k)=>n+(b[k]-n)*u);
      return {transform:"translate("+v.join("px,")+"px)"};
    }),
      {duration:leg.eta-leg.p.time,delay:leg.p.time-Date.now(),fill:"both"});
    world.lastElementChild.animate([{opacity:.94},{opacity:.94,offset:.97},{opacity:0}],
      {duration:leg.eta-leg.p.time,delay:leg.p.time-Date.now(),fill:"both"});
  }
  const run=card.landing;
  const camera=root.querySelector(".automatic-final");
  const screen=root.querySelector(".cockpit-panel.auto-cinema :is(.automatic-final,.continuation) .roll-strip");
  if (screen && run && !card.director?.tv && Date.now()<run.start+run.duration) {
    screen.classList.add("landing-screen");
    world.closest(".plot").append(screen);
  }
  if (camera && run && !run.active && !card.motion?.matches)
    animateStrips(screen?.classList.contains("landing-screen")?screen.parentElement:camera,{duration:(leg.eta-leg.p.time)/.39,delay:leg.p.time-Date.now(),fill:"both"});
  if (!run?.active || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const opts={duration:run.duration,delay:run.start-Date.now(),fill:"both"};
  animateStrips(root,opts);
  world.insertAdjacentHTML("beforeend",`<g class="landing-preview" pointer-events="none" clip-path="url(#scope)">
    <g><path d="${aircraftIcon(identityCheck(leg.p).type)[2]}" transform="rotate(${leg.angle})" fill="#ffca79" stroke="#071626"/>
    <text y="-23" font-size="10" text-anchor="middle" fill="#ffda98" stroke="#071626" stroke-width="3" paint-order="stroke">Illustration</text></g></g>`);
  world.lastElementChild.firstElementChild.animate(leg.steps.map(([offset,p,size])=>({
    offset,transform:`translate(${300+(p.x-card.view[0])*scale}px,${250-(p.y-card.view[1])*scale}px) scale(${size})`,
    opacity:offset===1?0:.93
  })),opts);
}

// Geometric estimates for hobby viewing. ADS-B reports ground track,
// not aircraft pitch, bank, indicated airspeed or a published glide slope.
import { ageLabel } from "./aircraft.js";
import { strip } from "./runway-evidence.js";
import { aircraftIcon, identityCheck } from "./tracking.js";
import { esc, num } from "./ui.js";

const valid=Number.isFinite;
const delta=(a,b)=>(a-b+540)%360-180;
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
const course=v=>valid(v) && v>=0 && v<=360;

export function geometry(card,p,end=p.runway_hint) {
  const axis=strip(card,end);
  const elevation=card.data?.airport_elevation_ft;
  const height=valid(elevation) && valid(p.alt)?p.alt-elevation:null;
  const angle=valid(p.vertical) && valid(p.speed) && p.speed>=35?
    Math.atan2(p.vertical*60,p.speed*6076)*180/Math.PI:null;
  if (!axis || !course(p.track)) return {height,angle};
  const start=axis.at(0), a=axis.angle*Math.PI/180;
  const offset=(p.x-start.x)*Math.cos(a)-(p.y-start.y)*Math.sin(a);
  const km=-axis.along(p)*axis.len;
  const deviation=valid(height) && km>0?height-(50+km*3280.84*Math.tan(Math.PI/60)):null;
  return {axis,km,offset,angle,height,deviation,heading:delta(p.track,axis.angle)};
}

// A second descending observation is essential on longer finals. A turn
// onto final is allowed, but never extrapolate across a gap or go-around.
export function extendedEvidence(card,p,prior,end) {
  const g=geometry(card,p,end);
  const r=Math.hypot(p.x,p.y);
  if (!(g.km>0 && g.km<=16)) return "Outside the 16 km preview range from the threshold";
  if (!prior || prior.ground || prior.uncertain || prior.maneuver || identityCheck(prior).warning ||
      p.gap || prior.gap || !(p.time>prior.time && p.time-prior.time<=330000) ||
      !valid(prior.alt) || prior.alt-p.alt<150 || Math.hypot(prior.x,prior.y)<r+.5 ||
      prior.runway_hint && prior.runway_hint!==end) return "Need two consistent descending reports";
  if (!(p.final || p.likely) || !p.runway_hint || Math.abs(g.heading)>8 || Math.abs(g.offset)>.4)
    return "Need closer runway alignment";
  if (!valid(g.height) || !valid(g.angle) || g.height<250 || g.height>3500 ||
      Math.abs(g.deviation)>Math.max(300,g.km*42) || g.angle< -4.5 || g.angle> -1.7 ||
      !(p.speed>=70 && p.speed<=220)) return "Height, speed or descent outside preview range";
  return "";
}

// Track over the ground is available, magnetic heading and indicated
// airspeed are not. Keep units and the geometric reference on the scales.
export function flightScales(p,heading,aligned) {
  const tape=(x,value,step,unit)=>{
    if (!valid(value)) return "";
    const ticks=[];
    const base=Math.floor(value/step);
    for (let n=base-2;n<=base+2;n++) {
      if (unit==="KT GS" && n<0) continue;
      const y=34+(value/step-n)*16;
      if (y<7 || y>62 || Math.abs(y-34)<14) continue;
      ticks.push(`<path d="M22 ${y}h6" stroke="currentColor"/><text x="-3" y="${y+3}">${n*step}</text>`);
    }
    return `<g transform="translate(${x} 0)"><rect width="58" height="66" x="-29" fill="var(--surface,#0a192b)" rx="4"/>
      ${ticks.join("")}<path d="M-27 26H21L28 34L21 42H-27Z" fill="var(--mint)"/>
      <text y="37" x="-3" fill="var(--surface,#0a192b)" font-size="11" font-weight="bold">${Math.round(value)}</text>
      <text y="78">${unit}</text></g>`;
  };
  const track=course(p.track)?p.track%360:null;
  const markings=[];
  if (valid(track)) for (let i=-6;i<=6;i++) {
    const a=Math.round(track/5)*5+i*5, x=145+(a-track)*2.1;
    if (x<79 || x>211) continue;
    const degrees=(a+360)%360;
    markings.push(`<path d="M${x} 20v${a%15===0?10:5}" stroke="currentColor"/>
      ${a%15===0?`<text x="${x}" y="14">${({0:"N",90:"E",180:"S",270:"W"})[degrees]||degrees}</text>`:""}`);
  }
  return `<svg class="flight-scales" viewBox="0 0 290 82" role="img" aria-label="Ground speed, true track and reported altitude">
    <g fill="currentColor">${tape(30,p.speed,10,"KT GS")}${p.ground?'<text x="260" y="38" fill="var(--mint)" font-weight="bold">Ground</text>':tape(260,p.alt,100,"FT ALT")}
      ${markings.join("")}<path d="M145 24l-5 9h10Z" fill="var(--mint)"/>
      <text x="145" y="49" font-weight="bold" font-size="12">${valid(track)?String(Math.round(track)%360).padStart(3,"0")+"° TRK":"No track"}</text>
      ${aligned?`<g class="runway-bug"><path d="M${145-heading*2.1} 31v-12" stroke="var(--amber)" stroke-width="3"/>
        <text x="145" y="68" font-size="8">RWY ${esc(p.runway_hint)} · ${Math.abs(heading)<.5?"Aligned":Math.round(Math.abs(heading))+"° "+(heading>0?"right":"left")+" of axis"}</text></g>`:""}
    </g></svg>`;
}

export function approachDisplay(card,p) {
  const j=card.replay?.journey;
  if (p.uncertain || p.ground && !j?.segments[j.slot].leg) return "";
  const {height,angle,km,offset,heading,deviation}=geometry(card,p);
  const rotor=aircraftIcon(identityCheck(p).type)[0]==="Helicopter";
  const below=valid(height) && height< -50;
  const aligned=!rotor && !below && p.approach && !p.maneuver && !p.gap && km>0 && km<=16 && Math.abs(heading)<=25 && Math.abs(offset)<2;
  const points=card.replay?.points || card.session?.points;
  const prev=points?.[(card.replay?.index??points.length-1)-1];
  const comparable=aligned && prev && !prev.uncertain && !prev.ground && !prev.maneuver &&
    prev.runway_hint===p.runway_hint && prev.time<p.time && p.time-prev.time<=330000 &&
    [angle,deviation,p.speed,prev.speed,prev.alt].every(valid);
  const steady=comparable && Math.abs(heading)<=8 && Math.abs(offset)<=.4 &&
    Math.abs(deviation)<=Math.max(180,km*42) && angle>=-4.5 && angle<=-1.5 &&
    p.alt<prev.alt && Math.abs(p.speed-prev.speed)<=20;
  const w=p.station,age=p.time-Date.parse(w?.observed);
  const wind=age>=0 && age<=5400000 && course(w.wind) && course(p.track) && valid(w.speed_kt) && w.speed_kt>0;
  const relative=wind?Math.round(delta(w.wind,p.track)):null;
  const vsi=valid(p.vertical);
  const rate=vsi?clamp(p.vertical/4000,1):0;
  const y=valid(angle)?clamp(angle*3,19):0;
  const offsetText=Math.abs(offset)<.005?"On centreline":Math.round(Math.abs(offset)*1000)+" m "+(offset<0?"left":"right");
  const slopeText=Math.abs(deviation)<5?"On reference":num(Math.round(Math.abs(deviation))," ft")+(deviation<0?" below":" above");
  const nearField=valid(height) && Math.abs(height)<=50;
  const confidence=p.gap?"Gap before fix":p.warning || identityCheck(p).warning?"Check identity":"Reported data";
  const label=card.replay?"Recorded fix":card.lost?"Last fix":"Report age";
  return `<section class="flight-guidance">
    <small data-fix-heading>${label} · ${card.replay?"":`<span data-age="${p.time}">${ageLabel(p.time)}</span> · `}${confidence}</small>
    ${flightScales(p,heading,aligned)}
    <small class="amber" data-deck-motion hidden></small>
    <svg viewBox="${card.cockpit?"-9 -13 289 108":"0 0 278 84"}" role="img" aria-label="Estimated flight path against a level reference, vertical speed and wind relative to track">
      <defs><clipPath id="horizon-mask"><circle cx="46" cy="41" r="37"/></clipPath></defs>
      <g class="horizon-dial" clip-path="url(#horizon-mask)">
        <path fill="#295976" d="M6 0H86V82H6Z"/>
        <g class="bank-reference"><g class="pitch-reference" data-level="${y}" transform="translate(0 ${y})"><path d="M-6 41H99V105H-6Z" fill="#604c3c"/>
        <path d="M-6 41H99M34 26H58M34 56H58M40 34H52M40 48H52M39 19H53" stroke="#fff" opacity=".8"/></g></g>
        ${valid(angle)?'<path d="M20 40H38L46 45L54 40H72" stroke="#ffdc80" fill="none" stroke-width="3"/>':""}
        <path d="M46 4v5m-18 1 2 4m34 -4 -2 4M14 23l4 2m60 -2 -4 2" stroke="white" stroke-width="1.5"/>
        <text class="path-angle" x="46" y="67" fill="white">${valid(angle)?angle.toFixed(1)+"°":"—"}</text>
      </g>
      <g stroke="currentColor" opacity=".6"><path d="M105 9V75M100 9H110M100 25H110M97 42H113M100 59H110M100 75H110"/></g>
      ${vsi?`<path class="deck-vsi" fill="var(--mint)" transform="translate(105 ${42-33*rate})" d="M0 0L-11 -5V5Z"/>`:""}
      <g fill="currentColor"><text x="127" y="13">+4k</text><text x="127" y="46">0</text><text x="127" y="78">−4k</text>
      <text x="171" y="30">V/S</text><text class="deck-rate" x="171" y="46">${vsi?Math.round(p.vertical):"—"}</text><text x="171" y="60">ft/min</text></g>
      <circle cx="240" cy="40" r="31" stroke="currentColor" fill="none" opacity=".4"/>
      <path fill="currentColor" class="dial-aircraft" transform="translate(240 40) scale(.86)" d="${aircraftIcon(identityCheck(p).type)[2]}"/>
      ${wind?`<path transform="rotate(${relative} 240 40)" d="M240 4v18m-5 -6 5 6 5 -6" stroke="var(--mint)" stroke-width="3" fill="none"/>`:""}
    </svg>
    <small>Est. flight path · Attitude unavailable · ${wind?"Wind from "+(Math.abs(relative)<1?"ahead":Math.abs(relative)+"° "+(relative<0?"left":"right")):"No directional wind"}</small>
    ${rotor?`<small>Helicopter · ${!vsi?"Rate unknown":p.vertical< -120?"Descending":p.vertical>120?"Climbing":valid(p.speed)&&p.speed<12?"Possible hover":"Near level"}</small>`:""}
    ${below?"<small>Below field elevation · Check altitude reference</small>":""}
    ${nearField?"<small>Approximately ground level · Airport elevation reference</small>":valid(height)?`<small>${num(Math.round(height)," ft")} relative to airport elevation</small>`:""}
    ${aligned?`<div class="path-guide"><small class="${steady?"mint":"amber"}">Approach trend · ${!comparable?"Need comparable reports":steady?"Steady descent":"Changing speed or path"} · Visual estimate</small><small>RWY ${esc(p.runway_hint)} · ${offsetText}</small>
      <div><i style="left:${50+clamp(offset*90,48)}%"></i></div>
      ${valid(deviation) && !nearField?`<small>3° reference · ${slopeText} · 50 ft at threshold</small>
      <div><i style="left:${50+clamp(deviation/10,48)}%"></i></div>`:""}</div>`:""}
  </section>`;
}

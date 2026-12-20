// Display-only estimates. Never replace the recorded runway, event or outcome.
import runways from "./runways.js";

export function strip(card,end) {
  const row=runways[card.icao]?.find(r=>r[0]===end || r[3]===end);
  if (!row || !card.data?.centre) return;
  const [lat,lon]=card.data.centre;
  const xy=i=>[(row[i]-lon)*111.195*Math.cos((row[i+1]+lat)*Math.PI/360),(row[i+1]-lat)*111.195];
  const [x,y]=xy(row[0]===end?1:4),[u,v]=xy(row[0]===end?4:1);
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
  if (!(len>.2)) return;
  return {len,at:t=>({x:x+t*dx,y:y+t*dy}),angle:Math.atan2(dx,dy)*180/Math.PI,
    along:p=>((p.x-x)*dx+(p.y-y)*dy)/len/len,
    offset:p=>Math.abs((p.x-x)*dy-(p.y-y)*dx)/len};
}

const delta=(a,b)=>Math.abs((a-b+540)%360-180);
const usable=p=>p && !p.uncertain && !p.maneuver && !p.ground && [p.x,p.y].every(Number.isFinite);

// Prefer a measured ground transition's adjacent airborne sample. A weak wind
// or a popular runway must never resolve ambiguous parallel approaches.
export function matchRunway(card,p,prior,station,recent=[]) {
  const unknown={end:"unknown",confidence:"Unresolved",reason:"Insufficient track alignment · side view only"};
  const outbound=p.event==="departure";
  if (p.uncertain || p.maneuver) return unknown;
  const linked=prior && !p.gap && usable(prior) && p.time>prior.time && p.time-prior.time<=330000;
  const fix=p.ground && linked?prior:p;
  const end=p.runway_hint || fix.runway_hint;
  if (end && strip(card,end)) {
    if (linked && prior.runway_hint && prior.runway_hint!==end)
      return {...unknown,reason:"Conflicting runway hints · side view only"};
    return {end,confidence:"Matched",reason:"Stored runway hint from track alignment"};
  }
  if (!usable(fix) || !Number.isFinite(fix.alt) || fix.gap ||
      (!outbound && !fix.approach) || (outbound?fix.vertical < -200:fix.vertical > 200)) return unknown;
  const rates=Number.isFinite(fix.vertical) && (outbound?fix.vertical>200:fix.vertical< -200);
  const course=Number.isFinite(fix.track) && fix.track>=0 && fix.track<=360;
  const segment=linked && prior!==fix && Math.hypot(fix.x-prior.x,fix.y-prior.y)>.35;
  const matches=[];
  for (const row of runways[card.icao]||[]) for (const name of [row[0],row[3]]) {
    const axis=strip(card,name);
    if (!axis) continue;
    const along=axis.along(fix)*axis.len, offset=axis.offset(fix);
    if ((outbound ? along<.3*axis.len || along>19 : along< -17 || along>.6) ||
        offset>Math.min(1.45,.48+Math.abs(along)*.065)) continue;
    const heading=course?delta(fix.track,axis.angle):null;
    if (course && heading>24) continue;
    const aligned=segment && axis.offset(prior)<1.8 &&
      delta(Math.atan2(fix.x-prior.x,fix.y-prior.y)*180/Math.PI,axis.angle)<15;
    const height=segment && Number.isFinite(prior.alt) && (outbound?fix.alt-prior.alt:prior.alt-fix.alt)>100;
    if ((!course || heading>16) && !aligned) continue;
    if (!rates && !height) continue;
    const reasons=["Centreline "+offset.toFixed(1)+" km"];
    if (course) reasons.push(Math.round(heading)+"° track difference");
    if (aligned) reasons.push("prior position aligned");
    if (height) reasons.push("altitude trend");
    if (rates) reasons.push(outbound?"climbing":"descending");
    const score=offset+(heading??12)/32-(aligned ? .3 : 0);
    matches.push({end:name,score,reasons,angle:axis.angle,aligned,height});
  }
  matches.sort((a,b)=>a.score-b.score);
  const best=matches[0];
  if (!best) return unknown;
  if (matches[1] && matches[1].score-best.score<.35)
    return {...unknown,reason:"Two runway directions fit · side view only"};
  const {reasons,angle}=best;
  const busy=recent.some(r=>r.end===best.end && r.key!==p.trackKey && p.time>r.time && p.time-r.time<=1800000);
  const age=fix.time-(station?.time??Date.parse(station?.observed));
  const wind=age>=0 && age<=5400000 && Number.isFinite(station?.wind) && station.speed_kt>=4 &&
    delta(station.wind,angle)<65;
  if (busy) reasons.push("recent aligned traffic");
  if (wind) reasons.push("headwind support");
  if (!best.aligned && (!course || !rates || (!busy && !wind))) return unknown;
  return {end:best.end,confidence:best.aligned && best.height && (busy||wind)?"Strong estimate":"Tentative",
    reason:reasons.join(" · ")};
}

export function recordingMatches(card,frames) {
  const matches=new Map();
  let recent=[];
  for (const frame of frames) {
    if (frame.gap) recent=[];
    recent=recent.filter(r=>frame.time-r.time<=1800000);
    for (const p of frame.planes) {
      if (!p.event && !p.outcome && !p.approach) continue;
      const prior=card.session.tracks.get(p.trackKey)?.[p.position-1];
      matches.set(p,matchRunway(card,p,frame.gap?null:prior,frame.station,recent));
      if (p.runway_hint && !p.uncertain && !p.maneuver)
        recent.push({end:p.runway_hint,key:p.trackKey,time:p.time});
    }
  }
  return matches;
}

// Session-only wall display. Selection uses the current radar snapshot and
// the same bounded, local track history as manual Follow.
import { favourite } from "./favourites.js";
import { startFollow, stopFollow } from "./follow.js";
import { continuation } from "./airport-motion.js";
import { aircraftIcon, identityCheck, phase } from "./tracking.js";

export function toggleDirector(card) {
  stopFollow(card);
  card.director=card.director?null:{until:0};
  card.view=[0,0];
  card.zoom=card.options.zoom || 1;
  card.panelPositions=null;
  card.query="";
  card.filter=card.category="all";
  card.tab="traffic";
  card.mode="live";
  card.render();
}

function rank(card,p,now) {
  const age=now-Date.parse(p.observed);
  if (!p.id || p.ground || p.maneuver || p.uncertain || identityCheck(p).warning ||
      ![p.east_km,p.north_km,p.altitude_ft].every(Number.isFinite) ||
      !(age>=-10000 && age<((card.data.radar_interval_seconds||210)+150)*1000)) return;
  const final=p.approach==="final";
  const outbound=p.airport_event==="departure" || /taking off|initial climb/i.test(phase(p));
  if (!p.approach && !outbound) return;
  const star=favourite(card,p);
  const heavy=["Wide-body","Freighter"].includes(aircraftIcon(p.aircraft_type)[0]);
  const distance=Math.hypot(p.east_km,p.north_km);
  const score=(final?100:0)+(star?40:0)+(heavy?20:0)+(p.approach?5:0)-Math.min(15,distance);
  return {p,score,final,reason:(star?"★ ":"")+(heavy?"Heavy · ":"")+
    (final?"Final":outbound?"Departure":"Approach")};
}

export function directLive(card) {
  const d=card.director;
  if (!d) return;
  if (card.replay || card.session?.archived) {card.director=null;return;}
  const now=Date.now();
  if (card.online && card.lost && continuation(card) && now<card.landingStart+11000) {
    d.reason="Possible landing · Illustrated";
    d.until=card.landingStart+11000;
    return;
  }
  const list=card.online?card.planes.map(p=>rank(card,p,now)).filter(Boolean)
    .sort((a,b)=>b.score-a.score):[];
  const current=list.find(c=>c.p.id===card.follow);
  // Stay with a final through its next observation. Rotate other movements
  // in priority order, allowing a new final to take the camera immediately.
  let next=list[0];
  if (current && (current.final || !next.final && now<d.until)) {
    d.reason=current.reason;
    if (now>=d.until) d.until=now+22000;
    return;
  }
  if (current && !next.final) next=list[(list.indexOf(current)+1)%list.length];
  d.until=now+22000;
  d.reason=next?.reason || "Airport overview";
  if (next && current===next) return;
  stopFollow(card);
  card.view=[0,0];
  card.zoom=card.options.zoom || 1;
  card.selected=null;
  if (next) {
    startFollow(card,next.p.id);
    if (card.session) card.session.continueLanding=true;
  }
}

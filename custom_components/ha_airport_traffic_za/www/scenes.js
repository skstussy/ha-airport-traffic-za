// Archive-only candidates. Keep gaps and conflicts out of the playlist.
// Collect lightweight descriptors first. Rebuild curves only for visible clips.
import { flightCurve } from "./landing.js";
import { flightHighlight } from "./journey.js";
import { rotorAt, helicopter } from "./rotor.js";
import { identityCheck } from "./tracking.js";

export function airborneScenes(card,tracks) {
  const scenes=[];
  for (const points of tracks.values()) for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    if (a.ground || b.ground || a.gap || b.gap || a.maneuver || b.maneuver ||
        a.uncertain || b.uncertain || a.id!==b.id || a.registration!==b.registration ||
        ![a.x,a.y,b.x,b.y,a.time,b.time].every(Number.isFinite) ||
        helicopter(a) && rotorAt(card,points,i-1)) continue;
    const curve=()=>flightCurve(a,b,points[i-2],points[i+1]);
    const film=flightHighlight(a,b,curve());
    if (!film) continue;
    scenes.push({p:b,spanMs:b.time-a.time,index:b.frame,kind:film.kind,rotor:film.rotor,airborne:true,
      materialize:()=>({...flightHighlight(a,b,curve()),p:b,station:b.station})});
  }
  return scenes;
}

export function supported(c) {
  return !!c.leg && !identityCheck(c.p).warning && (!!c.rotor ||
    ["Matched","Strong estimate"].includes(c.confidence));
}

// Rotate both registration and scene type. Keep strong runway footage and
// reserve room for new flight segments even on busy airport days.
export function rotation(movements,flights,preferRotor) {
  const pool=[...movements,...flights].sort((a,b)=>b.p.time-a.p.time);
  const chosen=[],ids=new Map(),kinds=new Map();
  const id=c=>c.p.registration||c.p.id;
  while (pool.length && chosen.length<10) {
    const last=chosen.at(-1);
    let best=-Infinity,index=0;
    for (const [i,c] of pool.entries()) {
      const score=(preferRotor && c.rotor?7:0)+(c.airborne?0:4)+(c.rotor==="out" ? .1 : 0)-
        (last && id(last)===id(c)?14:0)-(ids.get(id(c))||0)*5-
        (kinds.get(c.kind)||0)*3-(last?.kind===c.kind?5:0);
      if (score>best) {best=score;index=i;}
    }
    const [c]=pool.splice(index,1);
    ids.set(id(c),(ids.get(id(c))||0)+1);
    kinds.set(c.kind,(kinds.get(c.kind)||0)+1);
    chosen.push(c.airborne?{...c,...c.materialize()}:c);
  }
  return chosen;
}

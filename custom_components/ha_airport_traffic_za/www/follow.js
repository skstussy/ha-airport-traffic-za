import { modelPreview } from "./artwork.js";
// Follow is local to this tab. Keep aircraft identity, offsets and instrument
// readings, never HA state, credentials or the home coordinates.
import { traceCurve, approachPlan, flightCurve, animateCourse, landingStatus, tickLanding, trajectory, landingSample } from "./landing.js";
import { illustratedFinal, animateJourney, extendJourney, journeyAction, journeyCentre, journeyControls, landingButton, liveUpdates } from "./journey.js";
import { mixReplay } from "./cinema.js";
import { applyArchiveTypes } from "./identification.js";
import { flightScales, approachDisplay, extendedEvidence, geometry } from "./approach.js";
import { ageLabel, compass, displayName, fromHome, modelName, trackKnown } from "./aircraft.js";
import { favourite, starButton } from "./favourites.js";
import { aircraftIcon, phase, refreshStatus, readingWarning, identityCheck } from "./tracking.js";
import { clock, esc, num } from "./ui.js";
import { routeWeather, followModel, airportProgress, localWind } from "./forecast.js";
import { airportMotion, animateAirport, rollStrip, runwayClips, continuation, finalLeg } from "./airport-motion.js";
import { recordingMatches, strip as runwayAxis } from "./runway-evidence.js";
import { pickHighlights, spottingReport, cameraPreferences, movementRail, selectMovement, advanceMovement, cue, updateProgress, clipPosition } from "./director.js";
import runways from "./runways.js";
import { followWeather } from "./weather.js";

const limit = 120;
const interval = card => (card.data?.radar_interval_seconds || 210) * 1000;
const timeout = card => Math.max(900000, 2 * interval(card) + 150000);
const storageKey = card =>
  JSON.stringify(["airport-follow-v1", card._hass.user?.id, card.entity, card.icao]);

function save(card) {
  if (card.director || card.session?.archived) return;
  try {
    if (card.session) sessionStorage.setItem(storageKey(card), JSON.stringify(card.session));
    else sessionStorage.removeItem(storageKey(card));
  } catch { /* Storage may be disabled in a dashboard webview. */ }
}

export function stopFollow(card) {
  clearTimeout(card.playTimer);
  clearTimeout(card.clipUpdate);
  cancelAnimationFrame(card.clipFrame);
  card.replay = null;
  card.scrubbing = false;
  if (card.session) {
    const archived = card.session.archived;
    card.session = null;
    if (!archived) save(card);
  }
  card.cockpit=false;
  card.followReport=null;
  card.cameraFrom=null;
  card.landing=null;
  card.estimatePosition=false;
  card.boost=null;
  card.follow = null;
  card.lost = false;
}

function restore(card) {
  try {
    const s = JSON.parse(sessionStorage.getItem(storageKey(card)));
    if (!s || typeof s.id !== "string" || !Array.isArray(s.points) ||
        !s.points.length || s.points.length > limit ||
        !s.points.every((p,i) => p && [p.time, p.x, p.y].every(Number.isFinite) &&
          p.time > 0 && p.time <= Date.now() + 10000 && (!i || p.time > s.points[i-1].time))) return;
    if (s.points.at(-1).time + timeout(card) <= Date.now()) {
      save(card);
      return;
    }
    card.session = s;
    card.zoom = [1, 2, 4, 8].includes(s.zoom) ? s.zoom : 1;
  } catch { /* Ignore a corrupted or inaccessible session. */ }
}

export function startFollow(card, id) {
  card.endedFlight=card.finished=null;
  const p = card.planes.find(p => p.id === id);
  if (!p || !Number.isFinite(Date.parse(p.observed))) return;
  card.query = "";
  card.filter = card.category = "all";
  card.session = { id, auto: true, points: [], registration: p.registration };
  updateFollow(card);
  if (card.session && card._hass.callWS) includeHistory(card,card.session);
}

// Anchor on the same aircraft and exact live fix. An address or callsign alone
// can span different visits. Never move a replay cursor under the user's hand.
async function includeHistory(card,session) {
  const live=session.points[0],icao=card.icao,owner=storageKey(card);
  try {
    const {track}=await card._hass.callWS({type:"ha_airport_traffic_za/history",icao,
      source:card.preview?.source || icao,follow:session.id});
    if (!card.isConnected || session!==card.session || owner!==storageKey(card) ||
        track?.id!==session.id || !Array.isArray(track.points) ||
        session.points[0]!==live || card.replay || card.scrubbing ||
        (session.registration && track.registration && session.registration!==track.registration)) return;
    const i=track.points.findIndex(p=>Math.abs(p.time-live.time)<=1 &&
      p.x===live.x && p.y===live.y);
    if (i<=0) return;
    const older=track.points.slice(0,i).map(p=>({...p,retained:true,name:track.name,phase:recordedPhase(p)}));
    if (!older.every((p,j)=>[p.time,p.x,p.y].every(Number.isFinite) &&
        p.time<live.time && (!j || p.time>older[j-1].time))) return;
    live.gap=!!track.points[i].gap || live.time-older.at(-1).time>interval(card)+120000;
    live.priorGap=live.gap;
    live.break_reason=track.points[i].break_reason;
    live.station ||= track.points[i].station;
    session.points=[...older,...session.points].slice(-limit);
    applyArchiveTypes(card,session.points,session.registration,track.identity_context);
    save(card);
    card.render();
  } catch { /* Older or unavailable integrations still have live Follow. */ }
}

function provenance(card,points) {
  const last=points.at(-1);
  const gaps=points.slice(1).filter(p=>p.gap).length;
  const n=points.filter(p=>p.retained).length;
  const source=card.session.archived?"":card.replay?
    (last.retained?"From flight history":"Recorded during Follow"):
    n?`${n} from history · ${points.length-n} during Follow`:"";
  const labels=[source,gaps?`${gaps} coverage gap${gaps===1?"":"s"}`:""].filter(Boolean);
  return labels.length?`<small class="track-source">${labels.join(" · ")}</small>`:"";
}

function stationAtFix(weather,time) {
  const age=time-Date.parse(weather?.observed);
  if (!(age>=0 && age<=5400000)) return;
  const {observed,wind,speed_kt,gust_kt,visibility_km,visibility_minimum,temperature_c}=weather;
  return {observed,wind,speed_kt,gust_kt,visibility_km,visibility_minimum,temperature_c,category:weather.category,sky:weather.sky,phenomena:weather.phenomena};
}

function recordedWeather(card,points) {
  if (!card.options.weather || !card.replay) return "";
  const index=card.replay.index;
  const w=points[index]?.station;
  if (!w) return '<small>Archived METAR unavailable for this report</small>';
  const prior=index && points[index-1].station;
  const wind=w.wind==="VRB"?"VRB":trackKnown(w.wind)?w.wind+"°":"—";
  const format=(n,unit)=>Number.isFinite(n)?n+unit:"—";
  const changes=[];
  if (prior && prior.observed!==w.observed && !points[index].gap) {
    for (const [field,label,unit] of [["speed_kt","Wind"," kt"],["gust_kt","Gust"," kt"],["visibility_km","Vis"," km"]]) {
      if (field==="visibility_km" && (w.visibility_minimum || prior.visibility_minimum)) continue;
      if (![w[field],prior[field]].every(Number.isFinite)) continue;
      const d=Number((w[field]-prior[field]).toFixed(1));
      if (d) changes.push(label+" "+(d>0?"+":"")+d+unit);
    }
    if (trackKnown(w.wind) && trackKnown(prior.wind) && w.wind!==prior.wind)
      changes.push(`${prior.wind}° → ${wind}`);
  }
  return `<div class="follow-weather archived-weather"><b>Airport METAR · ${clock(w.observed)} SAST</b>
    <small>${wind} ${format(w.speed_kt," kt")}${Number.isFinite(w.gust_kt)?" · Gust "+w.gust_kt+" kt":""} · Vis ${w.visibility_minimum?"≥":""}${format(w.visibility_km," km")} · ${format(w.temperature_c,"°C")}</small>
    <small>${Math.floor((points[index].time-Date.parse(w.observed))/60000)} min before fix · ${esc([w.category,w.sky,...(Array.isArray(w.phenomena)?w.phenomena:[])].filter(Boolean).join(" · ") || "Airport observation")}</small>
    ${changes.length?`<small class="amber">Since prior report · ${changes.join(" · ")}</small>`:""}</div>`;
}

export function setZoom(card, zoom, auto = false) {
  if (card.session?.airport) card.replay.manualScan=card.replay.index;
  if (card.replay?.overview) card.replay.overview = false;
  card.zoom = zoom;
  if (card.session) {
    card.session.auto = auto;
    card.session.zoom = card.zoom = auto ?
      autoZoom(card, card.planes.find(p => p.id === card.session.id)) : zoom;
    save(card);
  }
}

// Fit the last fix, nearby airport and one minute of straight-line motion.
// Avoid jumping in too far on an en-route jet or a low-quality report.
function autoZoom(card, p) {
  if (!p || p.uncertain) return card.zoom;
  const radius = card.data.radius_km;
  const horizon = (p.speed_kt || 0) * 1.852 / 60;
  const close=p.approach==="final" || /taking off|initial climb/i.test(phase(p));
  const detail = p.ground ? 3 : close ? 6 : p.approach ? 12 :
    p.altitude_ft > 10000 || p.speed_kt > 300 ? 25 :
    (p.altitude_ft>0 && p.altitude_ft<3000 && p.speed_kt<140 ? 8 : 12);
  const needed = Math.max(detail, horizon * 1.5,
    p.approach ? (p.airport_distance_km ?? p.distance_km) * 1.2 : 0);
  return [8, 4, 2, 1].find(z => radius / z >= needed) || 1;
}

function replayCentre(card,fix) {
  const r=card.replay;
  if (r.journey) return journeyCentre(card);
  if (!r.overview) {
    const next=r.points[r.index+1];
    if (!r.playing || !card.smooth || !next || next.gap || fix.uncertain || next.uncertain)
      return [fix.x,fix.y];
    const span=Math.hypot(next.x-fix.x,next.y-fix.y);
    // Fit both reports and the banked segment, including long base turns.
    if (span*1.15>card.data.radius_km/card.zoom) {
      card.zoom=Math.max(1,Math.min(card.zoom,card.data.radius_km/(span*.69)));
      return [(fix.x+next.x)/2,(fix.y+next.y)/2];
    }
    return [fix.x,fix.y];
  }
  const mid = values => (Math.min(...values)+Math.max(...values))/2;
  const x=mid(r.points.map(p=>p.x)), y=mid(r.points.map(p=>p.y));
  const radius=Math.max(1,...r.points.map(p=>Math.hypot(p.x-x,p.y-y)));
  // The original radar circle always contains all fixes if the bounding box does not.
  const fit=[8,4,2,1].find(z=>card.data.radius_km/z>=radius*1.12);
  card.zoom=fit || 1;
  return fit ? [x,y] : [0,0];
}

export function pathOverview(card,scale) {
  if (!card.replay?.overview) return "";
  const points=card.replay.points;
  const path=points.map((p,i)=>{
    const x=300+(p.x-card.view[0])*scale, y=250-(p.y-card.view[1])*scale;
    const start=!i || p.gap || p.uncertain || points[i-1].uncertain;
    const name=i===0?"Start":i===points.length-1?"End":"";
    const dy=i===0?-21:30;
    const dot=`<circle role="button" tabindex="0" pointer-events="all" data-action="fix-pick" data-index="${i}" aria-label="${esc(sampleLabel(p))}" aria-pressed="${i===card.replay.index}" cx="${x}" cy="${y}" r="${i===card.replay.index?7:name?5:4}" stroke="#071322" fill="${p.uncertain?"#ffc67d":"#8acaff"}"><title>${sampleLabel(p)}</title></circle>`;
    const label=name?`<text x="${x}" y="${y+dy}" fill="#fff" stroke="#071322" stroke-width="3" paint-order="stroke" text-anchor="middle" font-size="11">${name} · ${clock(p.time)}</text>`:"";
    const halo=i===card.replay.index?`<ellipse class="point-halo" cx="${x}" cy="${y}" rx="12" ry="12" stroke="#ffca76" fill="none" stroke-width="2.5"/>`:"";
    const curve=!start && card.smooth?trailCurve(points,i):"";
    return {cmd:curve?curve.map(q=>"L"+(300+(q.x-card.view[0])*scale)+" "+(250-(q.y-card.view[1])*scale)).join(""):(start?"M":"L")+x+" "+y,mark:halo+dot+label};
  });
  return `<g class="flight-path" pointer-events="none"><path d="${path.map(p=>p.cmd).join("")}" stroke="#a9d6ff" stroke-dasharray="4 4" stroke-width="2.4" fill="none"/>${path.map(p=>p.mark).join("")}</g>`;
}

export function updateFollow(card) {
  if (card.session?.archived) {
    const fix = card.replay.points[card.replay.index];
    card.view = card.session.airport ? [0,0] : replayCentre(card,fix);
    return;
  }
  if (card.online && !card.restored) {
    card.restored = true;
    restore(card);
  }
  const s = card.session;
  if (!s) return;
  const prev = s.points.at(-1);
  const now = Date.now();
  const p = card.planes.find(p => p.id === s.id);
  const time = Date.parse(p?.observed);
  if ((prev && (prev.time > now + 10000 || now >= prev.time + timeout(card))) ||
      (p && s.registration && p.registration && p.registration !== s.registration)) {
    rememberFlight(card);
    stopFollow(card);
    card.view = [0,0];
    card.zoom = card.options.zoom;
    return;
  }
  const valid = p && Number.isFinite(time) && time <= now + 10000 &&
    time > now - timeout(card) && (!prev || time >= prev.time);
  // A provider can revise ground state or flag a go-around on the same
  // timestamp. Replace that fix instead of drawing a second observation.
  const revised=valid && prev && p!==card.followReport && time===prev.time && !s.missed &&
    (!!p.ground!==prev.ground || !!p.uncertain!==prev.uncertain ||
     p.maneuver!==prev.maneuver || p.vertical_fpm!==prev.vertical ||
     p.altitude_ft!==prev.alt || p.speed_kt!==prev.speed || p.track!==prev.track ||
     p.east_km!==prev.x || p.north_km!==prev.y || p.aircraft_type!==prev.type ||
     (p.approach==="final")!==prev.final || (p.approach==="likely")!==prev.likely ||
     p.runway_hint!==prev.runway_hint || !!p.approach!==prev.approach);
  if (valid) card.followReport=p;
  if (valid && (!prev || time > prev.time || revised)) {
    if (prev && s.auto && !card.lost && !card.replay && !s.missed && !p.maneuver &&
        !p.uncertain && !prev.uncertain && !prev.maneuver && time-prev.time<=330000 &&
        !card.motion?.matches && !card.director) {
      card.cameraFrom=card.view.slice();
    }
    if (revised) s.points.pop();
    s.name = displayName(p);
    s.registration ||= p.registration;
    s.started ??= prev?.time ?? now;
    s.points.push({ time, maneuver:p.maneuver, runway_hint:p.runway_hint, station:stationAtFix(card.weather,time), x: p.east_km, y: p.north_km, alt: p.altitude_ft,
      name: s.name, registration:p.registration, type:p.aircraft_type, corrected:p.corrected, reportedType:p.reportedType, visitWarning:p.visitWarning, identity_context:p.identity_context, airline: p.airline, vertical: p.vertical_fpm,
      ground: !!p.ground, phase: phase(p), approach: !!p.approach, final:p.approach==="final", likely:p.approach==="likely", event:p.airport_event,
      speed: p.speed_kt, track: p.track, uncertain: !!p.uncertain, warning: readingWarning(p),
      break_reason:s.missed?"missing":"delay",
      priorGap:revised && !!prev.priorGap,
      gap: revised?prev.gap:!!s.missed || !!prev && time - prev.time > interval(card) + 120000 });
    s.points = s.points.slice(-limit);
    s.missed = false;
    s.zoom = s.auto ? autoZoom(card, p) : card.zoom;
    if (!card.replay) card.zoom = s.zoom;
    save(card);
  }
  const last = s.points.at(-1);
  if (!last) return stopFollow(card);
  extendJourney(card);
  const overdue = last.time + interval(card) + 150000;
  const lost = !valid || !!s.missed || now >= overdue;
  if (lost && !card.lost) {
    card.lostCollapsed=false;
    card.landingStart=now;
    const result=card.history.find(h=>h.id===s.id && Date.parse(h.observed)===last.time);
    s.outcome=result?.outcome;
    if (s.autoReplay && !card.replay && s.points.length>1 && card.online) {
      replayAction(card,"journey");
      card.replay.automatic=true;
    }
  }
  if (!lost && card.lost) {
    delete s.outcome;
    if (card.replay?.automatic) replayAction(card,"live-follow");
    else if (card.replay) card.replay.returned=true;
  }
  card.lost = lost;
  if (card.lost && !s.missed) {
    s.missed = true;
    save(card);
  }
  card.follow = card.lost ? null : s.id;
  card.selected = s.id;
  const fix = card.replay?.points[card.replay.index];
  card.view = fix ? replayCentre(card,fix) : card.lost ? [last.x, last.y] : [p.east_km, p.north_km];
  card.followDeadline = card.lost ? last.time + timeout(card) : overdue;
  // Frame the observed fix and both ends together. Manual zoom, a go-around
  // or a fresh non-final report immediately gives the normal tracker control.
  const leg=!fix && s.auto && card.options.runways && (lost?continuation(card):finalLeg(card));
  if (leg) {
    const far=runwayAxis(card,leg.end).at(1);
    card.view=[(last.x+far.x)/2,(last.y+far.y)/2];
    const radius=Math.hypot(last.x-far.x,last.y-far.y)*.65;
    card.zoom=Math.max(1,Math.min(8,card.data.radius_km/Math.max(2,radius)));
  } else if (!fix && s.auto && s.zoom) card.zoom=s.zoom;
}

// Index once per frozen recording. An ICAO address can be reused across visits.
function recordedPhase(p) {
  if (p.phase && p.phase!=="Recorded") return p.phase;
  return phase({ground:p.ground,uncertain:p.uncertain,altitude_ft:p.alt,vertical_fpm:p.vertical});
}

export function indexFlights(frames) {
  const tracks=new Map();
  for (const [index,frame] of frames.entries()) for (const plane of frame.planes) {
    const key=plane.key || JSON.stringify([plane.id,plane.registration,plane.name]);
    const points=tracks.get(key) || [];
    plane.phase=recordedPhase(plane);
    plane.trackKey=key;
    plane.position=points.length;
    const gap=plane.gap || frame.gap || (!!points.length && points.at(-1).frame!==index-1);
    points.push({...plane,gap,station:frame.station,frame:index});
    tracks.set(key,points);
  }
  return tracks;
}

export function airportTrails(card) {
  const r=card.replay, trails=new Map();
  for (const p of r.points[r.index].planes) {
    const points=card.session.tracks.get(p.trackKey);
    let start=p.position;
    while (start>0 && start>p.position-24 && !points[start].gap && !points[start].uncertain && !points[start-1].uncertain) start--;
    trails.set(p.id,trailPoints(points.slice(start,p.position+1),r.illustrate!==false));
  }
  return trails;
}

export function switchReplay(card,action) {
  const s=card.session,r=card.replay;
  if (action==="back-replay" && s?.parent) {
    const {session,replay,zoom}=s.parent;
    // A clip has its own progress and queue independent of the inspected track.
    if (!replay.queue) replay.index=r.points[r.index].frame;
    Object.assign(card,{session,replay,zoom});
    card.render();
  } else if (action==="solo-replay" && s?.airport) {
    const p=r.points[r.index].planes.find(p=>p.id===r.plane);
    if (!p) return;
    if (r.queue) cue(r,card.rate,false);
    else r.playing=false;
    const points=s.tracks.get(p.trackKey),last=points.at(-1);
    showHistory(card,{id:p.id,name:p.name,registration:p.registration,
      points,outcome:last.outcome,landing_evidence:last.landing_evidence,parent:{session:s,replay:r,zoom:card.zoom}},p.position);
  }
}

export function showHistory(card, track, index=0) {
  card.director=null;
  clearTimeout(card.playTimer);
  card.query = "";
  card.category = card.filter = "all";
  card.tab = "traffic";
  card.mode = "live";
  card.follow = null;
  card.lost = false;
  card.followDeadline = Infinity;
  card.zoom = 1;
  if (!track.airport) applyArchiveTypes(card,track.points,track.registration,track.identity_context);
  if (!track.airport) for (const p of track.points) {
    p.phase=recordedPhase(p);
    p.warning = readingWarning({...p,registration:track.registration,callsign:track.name});
  }
  card.session = {...track, archived:true};
  if (track.airport) {
    for (const frame of track.points) for (const p of frame.planes) applyArchiveTypes(card,[p]);
    card.session.spotting=spottingReport(track.points);
    card.session.tracks=indexFlights(track.points);
    card.session.matches=recordingMatches(card,track.points);
    card.session.clips=runwayClips(card,track.points);
  }
  card.replay = {points:track.points, index, playing:false, ...(track.airport?cameraPreferences(card):{})};
  if (!track.airport && track.startJourney && track.points.length>1)
    journeyAction(card,"journey");
  if (track.airport && track.target) {
    const {key,time,batch}=track.target;
    const queue=card.session.clips.filter(c=>c.p.key===key && (!track.target.id || c.p.id===track.target.id) && c.p.time===time && (c.end || c.rotor));
    if (queue.length) {
      Object.assign(card.replay,{queue,illustrate:true});
      selectMovement(card.replay,0,true,card.rate);
    } else {
      card.replay.index=track.points.reduce((best,p,i)=>Math.abs(p.time-batch)<Math.abs(track.points[best].time-batch)?i:best,0);
    }
  } else if (track.airport && track.daily) {
    const queue=pickHighlights(card,card.session.clips);
    if (queue.length) {
      Object.assign(card.replay,{queue,illustrate:true});
      selectMovement(card.replay,0,true,card.rate);
    } else card.replay.noHighlights=true;
  }
  card.render();
}

// Replay holds a snapshot of the current session. Live collection, expiry
// and registration checks keep running independently of the playback cursor.
export function replayAction(card, action, index) {
  const points = card.replay?.points || card.session?.points;
  if (action === "continue-landing") {
    card.session.continueLanding=!card.session.continueLanding;
    if (card.session.continueLanding) card.session.autoReplay=false;
    card.landingStart=Date.now();
    save(card);
    return;
  }
  if (action === "auto-replay") {
    card.session.autoReplay=!card.session.autoReplay;
    if (card.session.autoReplay) card.session.continueLanding=false;
    save(card);
    return;
  }
  if (card.replay?.queue && ["scrub","previous","next","illustrate"].includes(action)) {
    card.replay.queue=null;
    card.replay.animations=[];
  }
  if (action==="illustrate" && card.session?.airport) {
    delete card.replay.hold;
    card.replay.illustrate=card.replay.illustrate===false;
    card.replay.next=Date.now()+(card.replay.duration=stepDuration(card));
    return;
  }
  if (action === "instruments") {
    card.instruments = !card.instruments;
    return;
  }
  clearTimeout(card.playTimer);
  if (card.session?.archived && action === "live-follow") {
    stopFollow(card);
    card.restored = false;
    card.view = [0,0];
    card.zoom = card.options.zoom;
    return;
  }
  if (action === "live-follow" || !points || (points.length < 2 && !card.replay?.queue)) {
    if (card.replay && !card.lost && card.session?.auto && !card.motion?.matches)
      card.cameraFrom=card.view.slice();
    card.replay = null;
    if (card.session?.zoom) card.zoom = card.session.zoom;
    return;
  }
  if (action === "rate") card.rate = card.rate === 2 ? 0.25 : card.rate === 0.25 ? 0.5 : card.rate === 0.5 ? 1 : 2;
  if (action === "smooth") card.smooth = !card.smooth;
  if (action === "timed") card.timed = !card.timed;
  if (action === "skip-gaps") card.skipGaps = !card.skipGaps;
  if (["smooth","rate","timed","skip-gaps"].includes(action) && !card.replay) return;
  const r = card.replay ||= { points: points.slice(), index: action === "previous" ? points.length - 1 : 0, playing: false };
  if (!card.session.airport && (action==="journey" || action==="illustrate-final" || action==="watch-landing" || r.journey)) {
    journeyAction(card,action,index);
    if (action==="watch-landing") save(card);
    return;
  }
  if (r.queue) {
    if (action==="play-follow" && r.finished) selectMovement(r,0,true,card.rate);
    else {
      const playing=action==="play-follow"?!r.playing:r.playing;
      const t=clipPosition(r);
      cue(r,card.rate,playing,playing && t>=1?0:t);
    }
    return;
  }
  if (action === "overview") {
    if (!r.overview) r.previousZoom = card.zoom;
    else card.zoom = r.previousZoom;
    r.overview = !r.overview;
  }
  if (["previous","next"].includes(action)) {
    index = r.index + (action === "previous" ? -1 : 1);
    action = "scrub";
  }
  if (card.session.airport && action!=="scrub" && (r.hold!=null ||
      r.playing && r.illustrate!==false && airportMotion(card).some(m=>m.end || m.rotor))) {
    const t=r.hold??clipPosition(r);
    if (action==="play-follow") r.playing=!r.playing;
    r.hold=r.playing?null:t;
    r.duration=stepDuration(card);
    r.next=Date.now()+r.duration*(1-t);
    return;
  }
  if (action === "scrub") {
    delete r.hold;
    r.playing = false;
    r.index = Math.max(0, Math.min(points.length - 1, index));
  } else if (action === "play-follow") {
    if (!r.playing && r.index === points.length - 1) r.index = 0;
    r.playing = !r.playing;
  }
  r.next = Date.now() + (r.duration=stepDuration(card));
}

// At 1× in timed mode, a minute of recorded time takes one second.
// Gaps keep their duration but never animate an unobserved route.
function stepDuration(card) {
  const {points,index} = card.replay;
  const ms = points[index+1]?.time - points[index].time;
  if (card.skipGaps && points[index+1]?.gap) return 250;
  const normal=card.timed && ms>0?ms/60:1000;
  const slots=Math.max(0,...airportMotion(card).map(m=>m.slots||0));
  return Math.max(normal,Math.min(4,slots)*4200)/card.rate;
}

export function replayFrame(card) {
  const r = card.replay;
  if (!r) return null;
  const fix = r.points[r.index];
  if (card.session.airport) return {
    observed:new Date(fix.time).toISOString(),
    traffic:fix.planes.map(p=>({
      id:p.id,callsign:p.name,registration:p.registration,aircraft_type:p.type,corrected:p.corrected,visitWarning:p.visitWarning,
      starred:favourite(card,{...p,callsign:p.name,booking_code:p.booking}),
      observed:new Date(p.time).toISOString(),east_km:p.x,north_km:p.y,track:p.track,
      ground:p.ground,uncertain:p.uncertain,altitude_ft:p.alt,speed_kt:p.speed,vertical_fpm:p.vertical,
      colour:p.uncertain?"#ffc67d":p.ground?"#afc2d5":"#8acaff"
    }))
  };
  return {
    id: card.session.id, callsign: fix.name || card.session.name,
    registration: card.session.registration, aircraft_type: fix.type, corrected:fix.corrected, visitWarning:fix.warning||fix.visitWarning,
    observed: new Date(fix.time).toISOString(), east_km: fix.x, north_km: fix.y,
    altitude_ft: fix.alt, speed_kt: fix.speed, track: fix.track, vertical_fpm: fix.vertical,
    ground: fix.ground, uncertain: fix.uncertain, distance_km: Math.hypot(fix.x, fix.y),
  };
}

export function tickReplay(card, now) {
  const r = card.replay;
  if (!r?.playing || now < r.next || card.drag || card.scrubbing ||
      card.shadowRoot.querySelector("dialog[open]")) return;
  delete r.manualScan;
  delete r.hold;
  if (r.journey) journeyAction(card,"advance");
  else if (r.queue) advanceMovement(r,card.rate);
  else {
    r.index++;
    const loop=r.loop && card.session.airport;
    if (r.index>=r.points.length) r.index=loop?0:r.points.length-1;
    if (r.index===r.points.length-1 && !loop) r.playing=false;
    else r.next = now + (r.duration=stepDuration(card));
  }
  card.render();
}

// Animate only between two known, consecutive fixes. Keep the numeric instruments
// on the recorded sample and never feed estimates back into history or live radar.
export function animateReplay(card, scale) {
  clearTimeout(card.playTimer);
  clearTimeout(card.tapeTimer);
  const r = card.replay;
  clearTimeout(card.clipUpdate);
  cancelAnimationFrame(card.clipFrame);
  if (r) r.animations=[];
  mixReplay(card);
  if (r?.journey && card.isConnected) {
    if (r.playing) card.playTimer=setTimeout(()=>tickReplay(card,Date.now()),Math.max(1,Math.ceil(r.next-Date.now())));
    animateJourney(card,scale,deckMotion);
    return;
  }
  if (!r || (!r.playing && !r.queue && r.hold==null) || !card.isConnected) return;
  const duration = r.queue?r.duration*(1-clipPosition(r)):
    r.hold!=null?r.duration*(1-r.hold):Math.max(1,r.next-Date.now());
  if (r.playing) card.playTimer = setTimeout(() => tickReplay(card,Date.now()),Math.max(1,Math.ceil(r.queue?r.next-Date.now():duration)));
  if (r.queue) {
    let drawn=-Infinity;
    const draw=(now=performance.now())=>{
      if (!card.isConnected || card.replay!==r || !r.queue) return;
      const t=clipPosition(r);
      // Keep the compositor running smoothly without invalidating the
      // accessibility tree for every frame of a multi-clip playlist.
      if (now-drawn>=220 || t>=1) {
        updateProgress(card,t);
        mixReplay(card,t);
        drawn=now;
      }
      if (r.slow && r.playing && !document.hidden) for (const a of r.animations) {
        if (a.playState!=="paused") a.pause();
        a.currentTime=t*r.duration+a.effect.getTiming().delay;
      }
      if (r.playing && Date.now()<r.next) {
        if (r.slow && !document.hidden) card.clipFrame=requestAnimationFrame(draw);
        else card.clipUpdate=setTimeout(()=>draw(),225);
      }
    };
    draw();
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (card.session.airport) return animateAirport(card,scale,duration);
  const a = r.points[r.index], b = r.points[r.index+1];
  if (!b || b.gap || a.uncertain || b.uncertain) return;
  const cursor=card.shadowRoot.querySelector(".profile-cursor");
  if (cursor) cursor.animate([{transform:"translateX(0)"},{transform:"translateX("+cursor.dataset.advance+"%)"}],{duration,fill:"forwards"});
  if (!card.smooth) return;
  const steps=flightCurve(a,b,r.points[r.index-1],r.points[r.index+2]);
  if (card.cockpit && r.playing && steps.length>2) {
    const start=performance.now();
    const tick=()=>{
      if (!card.isConnected || card.replay!==r || !r.playing || !card.cockpit || r.points[r.index]!==a) return;
      const t=Math.min(1,(performance.now()-start)/duration);
      const mix=k=>[a[k],b[k]].every(Number.isFinite)?a[k]+(b[k]-a[k])*t:null;
      const pos=t*(steps.length-1),i=Math.min(steps.length-2,Math.floor(pos));
      const read=k=>steps[i][k]+(steps[i+1][k]-steps[i][k])*(pos-i);
      const track=read(3),bank=read(4);
      deckMotion(card,a,{speed:mix("speed"),alt:mix("alt"),vertical:mix("vertical"),track:(track+360)%360,bank});
      if (t<1) card.tapeTimer=setTimeout(tick,100);
    };
    tick();
  }
  const x = (b.x-a.x)*scale, y = (a.y-b.y)*scale;
  const marker = card.shadowRoot.querySelector(".map .target");
  const ox=300+(a.x-card.view[0])*scale, oy=250-(a.y-card.view[1])*scale;
  if (!marker || Math.hypot(ox+x-300,oy+y-250)>224 || Math.hypot(x,y) < 1) return;
  const label = card.shadowRoot.querySelector(".replay-mark");
  if (label) label.textContent += " · Estimated motion";
  const opts={duration,fill:"forwards"};
  marker.animate(steps.map(([offset,p])=>({offset,
    transform:`translate(${ox+(p.x-a.x)*scale}px,${oy+(a.y-p.y)*scale}px)`})),opts);
  if (card.options.trails) traceCurve(marker,steps,p=>[ox+(p.x-a.x)*scale,oy+(a.y-p.y)*scale],opts);
  animateCourse(marker,steps,opts);
}

export function sampleLabel(fix) {
  if (fix.planes) return clock(fix.time,true)+" SAST · "+fix.planes.length+" aircraft";
  return clock(fix.time, true) + " SAST · " + (fix.uncertain ? "Uncertain" :
    (fix.ground?"Ground":num(fix.alt, " ft")) + " · " + num(fix.speed, " kt"));
}

export function timeline(card, compact = false) {
  if (!card.session) return "";
  const r = card.replay;
  const points = r?.points || card.session.points;
  const airport=card.session.airport;
  const back=card.session.sceneFilters?'<button data-action="scene-return">Back to results</button>':card.session.parent?'<button data-action="back-replay">Back to airport replay</button>':"";
  if (r?.journey) return journeyControls(card,back,profileChart(points,r.index));
  if (r?.queue) return `<div class="timeline queue-controls">
    <button data-action="play-follow">${r.playing?"Pause":r.finished?"Replay":"Play"}</button>
    <button data-action="rate" aria-label="Playback speed ${card.rate}×">${card.rate}×</button>
    <button data-action="live-follow">Go live</button>
    <input data-clip-position type="range" min="0" max="1000" value="${Math.round(clipPosition(r)*1000)}" aria-label="Movement progress">
    <small class="clip-phase"></small>${back}</div>`;
  if (points.length < 2) return r ? `<div class="timeline single"><button data-action="live-follow">Go live</button><small>${airport?"Single radar snapshot":"Single recorded position"}${!airport && aircraftIcon(points[0].type)[0]==="Helicopter"?" · Need two reliable reports for a helicopter scene":""}</small>${back}</div>` : "";
  const index = r?.index ?? points.length - 1;
  const to = r?.playing && index+1<points.length ? index+1 : index;
  const gap = to ? elapsedTime(points[to-1].time, points[to].time) : "";
  const gapLabel = points[to].gap ? "Coverage gap" : to>index ? "To next report" : "Since prior report";
  const reason=points[to].gap?({
    restart:"History restored after restart",
    missing:"Not seen on consecutive radar updates",
    delay:"Long interval between reports"
  }[points[to].break_reason] || "Continuity unknown"):"";
  const play = r?.playing ? "Pause" : r && index < points.length - 1 ? "Play" : "Replay";
  return `<div class="timeline">
    <button data-action="play-follow">${play}</button>
    <input type="range" data-timeline aria-label="Recorded position" min="0" max="${points.length - 1}"
      value="${index}" aria-valuetext="${sampleLabel(points[index])}">
    <button data-action="live-follow" ${r ? "" : "disabled"}>${r ? "Go live" : "Latest"}</button>
    <div class="play-options">
      ${back}
      ${!airport && !card.director?'<button data-action="journey" title="Play the complete recorded visit with supported runway illustrations">Play journey</button>':""}
      ${illustratedFinal(card)?'<button data-action="illustrate-final" title="Illustration only. No landing was recorded.">Illustrate final · Unconfirmed</button>':""}
      ${landingButton(card)}
      <button data-action="previous" aria-label="Previous report" ${index === 0 ? "disabled" : ""}>◀</button>
      <button data-action="next" aria-label="Next report" ${index === points.length-1 ? "disabled" : ""}>▶</button>
      <button data-action="rate" title="Playback speed · 1× plays one ${card.timed ? "recorded minute" : "report"} per second" aria-label="Playback speed ${card.rate}×">${card.rate}×</button>
      <button data-action="timed" aria-pressed="${!!card.timed}" title="Scale playback by the time between reports">Timed</button>
      ${points.some(p=>p.gap)?`<button data-action="skip-gaps" aria-pressed="${!!card.skipGaps}" title="Shorten coverage gaps to a quarter second">Skip gaps</button>`:""}
      ${airport?`<button data-action="illustrate" aria-pressed="${r.illustrate!==false}" title="Animate between scans and illustrate matched runway events">Illustrate</button>`:`<button data-action="smooth" aria-pressed="${card.smooth}" title="Estimate movement between recorded positions">Smooth</button>
      <button data-action="overview" aria-pressed="${!!r?.overview}" title="Fit all recorded positions">Full path</button>`}
    </div>
    ${liveUpdates(card)?`<small class="amber" role="status">${liveUpdates(card)}</small>`:""}
    ${r?.automatic?'<small class="amber">Signal lost · Automatic replay · Watching for contact</small>':""}
    <small class="report-gap">${to ? gapLabel+" · "+gap : "First report"}${reason?" · "+reason+" · No interpolation":""}${card.timed ? " · 1× = 1 min/s" : ""}</small>
    ${r?`<small class="replay-duration">${elapsedTime(points[0].time,points[index].time)} elapsed · ${elapsedTime(points[index].time,points.at(-1).time)} remaining</small>`:""}
    <small data-sample>${compact ? "" : r ? sampleLabel(points[index]) : clock(points[0].time,true) + " – " + clock(points.at(-1).time,true) + " SAST"}</small>
    ${!airport && !compact && (card.options.trails || r) ? '<small class="trail-key">Recorded trail <span>↑ Climb</span><span>↓ Descent</span><span>— Level / unknown</span></small>' : ""}
  </div>`;
}

export function followTrail(card) {
  const r = card.replay;
  const points = r ? r.points.slice(0, r.index + 1) : card.session.points;
  return trailPoints(points,!r || r.journey || card.smooth);
}

function trailCurve(points,i) {
  const steps=flightCurve(points[i-1],points[i],points[i-2],points[i+1]);
  return steps.length>2?steps.slice(1).map(step=>step[1]):null;
}

function trailPoints(points,smooth) {
  return points.map((p, i) => {
    const prior = points[i-1];
    const delta = Number.isFinite(p.alt) && Number.isFinite(prior?.alt) ? p.alt - prior.alt : 0;
    const color = delta > 0 ? "#61f2d2" : delta < 0 ? "#8acaff" : "#bac8de";
    return [p.x, p.y, p.gap, p.uncertain, color, smooth && prior && trailCurve(points,i)];
  });
}

export function projectionSeconds(points) {
  const last = points.at(-1), prev = points.at(-2);
  if (last.uncertain || last.ground || !trackKnown(last.track) ||
      !Number.isFinite(last.speed) || last.speed < 10 || last.speed > 750) return 0;
  if (!prev || last.gap || prev.uncertain || !trackKnown(prev.track)) return 60;
  const angle = Math.abs(last.track - prev.track);
  return Math.min(angle, 360 - angle) > 30 ? 30 : 60;
}

// Keep the entire recording visible while the cursor and deltas move.
function chart(points, index, key, label, unit) {
  const last = points[index], prior = points[index-1];
  const first = points[0].time, span = points.at(-1).time - first;
  const position = p => span ? 7 + 186 * (p.time - first) / span : 100;
  const usable = p => p && !p.uncertain && Number.isFinite(p[key]);
  const values = points.filter(usable).map(p => p[key]);
  const min = Math.min(...values), max = Math.max(...values);
  const change = usable(last) && usable(prior) && !last.gap ?
    Math.round(last[key]) - Math.round(prior[key]) : null;
  const reading = change === null ? num(usable(last) ? last[key] : null, unit) :
    change === 0 ? "Steady" : (change > 0 ? "↑ " : "↓ ") + num(Math.abs(change), unit);
  const range = !values.length ? "No readings" : min === max ? num(min, unit) :
    num(min) + " – " + num(max, unit);
  let previous, lines = "", dots = "", breaks = "";
  for (const [i,p] of points.entries()) {
    if (i && (p.gap || p.uncertain || points[i-1].uncertain)) {
      const left=position(points[i-1]);
      breaks+=`<rect x="${left}" width="${position(p)-left}" height="40" fill="var(--amber)" opacity=".16"/>`;
    }
    if (!usable(p)) {
      previous = null;
      continue;
    }
    const x = position(p);
    const y = max === min ? 20 : 35 - 30 * (p[key] - min) / (max - min);
    if (previous && !p.gap) lines += `M${previous}L${x},${y}`;
    // Draw the dots outside the stretched line viewport so they stay round.
    dots += `<circle class="${p === last ? "selected" : ""}" cx="${x / 2}%" cy="${y * 2.5}%" r="${p === last ? 3.5 : 2.5}"><title>${clock(p.time,true)} · ${num(p[key],unit)}</title></circle>`;
    const event=changeMarker(points,i,key);
    if (event) dots+=`<svg x="${x/2}%" y="${y*2.5}%" overflow="visible" width="1" height="1">
      <polygon class="flight-event" fill="#ffc67d" stroke="#081522" points="0,-6 5,0 0,6 -5,0"><title>${event} · ${clock(p.time,true)} SAST</title></polygon></svg>`;
    previous = [x, y];
  }
  const hint = change === null ? "Selected reading" : "Change from prior reading";
  const seek = points.length > 1 ? `role="slider" tabindex="0" data-chart="${key}"
    aria-valuemin="1" aria-valuemax="${points.length}" aria-valuenow="${index+1}"
    aria-valuetext="${sampleLabel(last)}"` : 'role="img"';
  // Visual emphasis only. Missing, uncertain and separated samples have no delta.
  const significant = Math.abs(change) >= (key === "alt" ? 1000 : 30);
  return `<div class="series ${key}"><small>${label}</small>
    <b class="${significant ? "significant" : ""}" title="${hint}">${reading}</b>
    <svg ${seek} aria-label="${label} · ${range} · ${hint} · ${reading}">
      <svg viewBox="0 0 200 40" preserveAspectRatio="none">
        ${breaks}<path stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" d="${lines}"/>
      </svg>
      ${points.length>1 ? `<line class="cursor" x1="${position(last)/2}%" x2="${position(last)/2}%" y2="100%" stroke="currentColor" stroke-dasharray="3 2"/>` : ""}
      <g fill="currentColor">${dots}</g></svg>
    <small>${values.length > 1 ? range : values.length ? "One reading" : "No readings"}</small></div>`;
}

// The feed's next poll is timed from the radar snapshot. Aircraft observation
// times may be older, including when a provider repeats the same position.
function signal(card) {
  const last = card.session.points.at(-1);
  if (card.lost) return ["lost", "Signal lost", "Waiting until " + clock(card.followDeadline,true) + " SAST"];
  const now = Date.now(), period = interval(card);
  const { next, delayed } = refreshStatus(card.data.updated, period / 1000, now);
  const age = now - last.time;
  if (delayed || Date.parse(card.data.updated) - last.time > period + 15000)
    return ["amber", "Delayed", delayed ? "Radar refresh overdue" : next];
  if (last.uncertain) return ["amber", "Low confidence", next];
  if (age >= Math.min(90000, period)) return ["awaiting", "Awaiting refresh", next];
  return ["mint", last.priorGap?"Tracking · Prior gap":last.gap ? "Contact restored" : "Tracking", next];
}

function signalLabel(card) {
  const [tone, status] = signal(card);
  return `<span data-signal class="${tone}" role="status">${status}</span>`;
}

function elapsedTime(start, end) {
  const elapsed = Math.max(0, Math.round((end - start) / 1000));
  const hours=Math.floor(elapsed/3600);
  return (hours?hours+"h ":"")+Math.floor(elapsed%3600/60)+"m "+elapsed%60+"s";
}

export function tickFollow(card) {
  if (!card.session || card.session.archived) return;
  for (const duration of card.shadowRoot.querySelectorAll("[data-duration-start]"))
    duration.textContent = elapsedTime(Number(duration.dataset.durationStart), Date.now());
  const [tone, status, next] = signal(card);
  for (const label of card.shadowRoot.querySelectorAll("[data-signal]")) {
    if (label.textContent !== status) {
      label.className = tone;
      label.textContent = status;
    }
  }
  if (card.replay) return;
  boostTick(card);
  tickLanding(card);
  for (const node of card.shadowRoot.querySelectorAll("[data-flight-estimate]")) node.textContent=estimateText(card);
  updateEstimate(card);
  for (const label of card.shadowRoot.querySelectorAll("[data-touchdown]")) {
    const t=Number(label.dataset.touchdown);
    label.textContent=t>Date.now()?"in "+elapsedTime(Date.now(),t):"estimate elapsed · no ground confirmation";
  }
  for (const eta of card.shadowRoot.querySelectorAll("[data-eta-until]")) {
    if (Date.now()>=Number(eta.dataset.etaUntil)) eta.remove();
  }
  for (const item of card.shadowRoot.querySelectorAll("[data-ahead]")) {
    if (Date.now()>=Number(item.dataset.ahead)) item.remove();
  }
  for (const edge of card.shadowRoot.querySelectorAll("[data-edge]")) {
    const end=Number(edge.dataset.edge);
    if (Date.now()>=end) edge.remove();
    else if (edge.dataset.exitLabel) edge.textContent=exitLabel(end);
  }
  const label = next.replace("Next in","Radar in");
  for (const refresh of card.shadowRoot.querySelectorAll("[data-refresh],[data-countdown]"))
    if (refresh.textContent !== label) refresh.textContent = label;
}

// Intersect the ground-track ray with the configured coverage circle, in km.
// This is a straight-line estimate, independent of the displayed radar zoom.
function exitLabel(exit) {
  return "Est. coverage exit ~"+clock(exit)+" SAST · in "+elapsedTime(Date.now(),exit)+" if course holds";
}

function boundary(fix, radius) {
  if (fix.approach || fix.gap || !(radius > 0) || ![fix.x,fix.y].every(Number.isFinite)) return;
  const angle = fix.track * Math.PI / 180;
  const along = fix.x * Math.sin(angle) + fix.y * Math.cos(angle);
  const remaining = radius ** 2 - fix.x ** 2 - fix.y ** 2;
  if (remaining < 0) return;
  const km = Math.sqrt(along ** 2 + remaining) - along;
  const exit = fix.time + km * 3600000 / (fix.speed * 1.852);
  if (exit <= Date.now()) return;
  return {exit,x:fix.x+km*Math.sin(angle),y:fix.y+km*Math.cos(angle)};
}

function coverage(card,points) {
  if (!card.options.vectors || !card.follow || card.replay || projectionSeconds(points)!==60) return;
  return boundary(points.at(-1),card.data.radius_km);
}

// The diamond is a coverage boundary crossing, never an aircraft report.
export function exitMarker(card,scale) {
  if (!card.session || !card.online) return "";
  const e=coverage(card,card.session.points);
  if (!e) return "";
  const dx=(e.x-card.view[0])*scale,dy=(card.view[1]-e.y)*scale;
  const distance=Math.hypot(dx,dy), factor=Math.min(1,214/distance);
  const x=300+dx*factor,y=250+dy*factor;
  const label=factor<1?"Exit beyond view":"Est. exit";
  return `<g data-edge="${e.exit}" pointer-events="none" stroke="#ffc77d" fill="none">
    <path d="M300 250L${x} ${y}" stroke-dasharray="2 7" opacity=".64"/>
    <path transform="translate(${x} ${y}) rotate(${Math.atan2(dx,-dy)*180/Math.PI})" d="${factor<1?"M-6 5L0-5L6 5":"M0-6L6 0L0 6L-6 0Z"}" stroke-width="2"/>
    <text x="${x}" y="${y+(dy<0?18:-11)}" text-anchor="middle" font-size="10" fill="#ffc77d" stroke="#071625" stroke-width="3" paint-order="stroke">${label}</text>
  </g>`;
}

function course(p) {
  return trackKnown(p.track) ? Math.round(p.track) % 360 + "° " + compass(p.track) : "—";
}

function phaseText(card, p) {
  if (card.replay) return card.replay.points[card.replay.index].phase || "Recorded";
  if (!card.lost) return phase(p);
  const outcome=card.history.find(row=>row.id===card.session.id &&
    Date.parse(row.observed)===card.session.points.at(-1).time)?.outcome;
  return ["Possible landing","Probable landing"].includes(outcome) ? outcome+" · Unconfirmed" : outcome || "Last seen";
}

// GPX tracks use the inverse of the radar offset calculation. Never bridge
// uncertain positions, gaps or missing reports with an invented leg.
export function trackGPX(points,[lat0,lon0]) {
  const segments=[];
  let start=true;
  for (const p of points) {
    if (p.uncertain || ![p.x,p.y,p.time].every(Number.isFinite)) { start=true; continue; }
    const lat=lat0+p.y/111.195;
    const lon=lon0+p.x/(111.195*Math.cos((lat+lat0)*Math.PI/360));
    if (start || p.gap) segments.push([]);
    start=false;
    const elevation=!p.ground && Number.isFinite(p.alt)?`<ele>${(p.alt*.3048).toFixed(1)}</ele>`:"";
    segments.at(-1).push(`<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${elevation}<time>${new Date(p.time).toISOString()}</time></trkpt>`);
  }
  if (!segments.length) return "";
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Airport Traffic ZA" xmlns="http://www.topografix.com/GPX/1/1"><trk>${segments.map(s=>`<trkseg>${s.join("")}</trkseg>`).join("")}</trk></gpx>`;
}

export function downloadTrack(card,session=card.session) {
  const xml=trackGPX(card.replay?.points || session.points,session.centre || card.data.centre);
  if (!xml) return;
  const link=document.createElement("a");
  link.download=`${card.icao}-${String(session.name || "flight").replace(/[^a-z0-9_-]/gi,"_")}.gpx`;
  link.href=URL.createObjectURL(new Blob([xml],{type:"application/gpx+xml"}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

function trackTools(card) {
  const samples=card.replay?.points || card.session.points;
  if (!samples.some(p=>!p.uncertain)) return "";
  return `<button class="instrument-toggle" data-action="export-track" title="All reliable recorded points · altitude as reported">Export GPX</button>`;
}

export function rememberFlight(card) {
  const s=card.session;
  if (!s?.archived && s?.points?.length && s.points.at(-1).time<=Date.now()+10000) {
    card.finished={icao:card.icao,id:s.id,name:s.name,outcome:s.outcome,registration:s.registration,points:s.points.slice(),centre:card.data.centre};
    card.endedFlight=`<div class="ended-flight"><button data-action="dismiss-summary" aria-label="Dismiss flight summary">×</button>
      <b>Follow ended · ${esc(s.name)}</b>${summary(card,s.points,true)}
      ${s.points.length>1?'<button data-action="ended-replay">Replay flight</button>':""}
      ${s.points.some(validFix)?'<button data-action="ended-export">Export GPX</button>':""}</div>`;
  }
}

function summary(card,points,ended=false) {
  if (!ended && ((!card.lost && !card.session.archived) || (card.replay && card.replay.index!==card.replay.points.length-1))) return "";
  const valid=points.filter(p=>!p.uncertain);
  const first=points[0], last=points.at(-1);
  let up=0,down=0,legs=0;
  for (let i=1;i<points.length;i++) {
    const p=points[i],q=points[i-1];
    if (p.gap || p.uncertain || q.uncertain || p.ground || q.ground || ![p.alt,q.alt].every(Number.isFinite)) continue;
    const delta=p.alt-q.alt;
    up+=Math.max(0,delta);down+=Math.max(0,-delta);legs++;
  }
  const movement=valid.findLast(p=>p.event==="arrival" || p.event==="departure")?.event;
  const approach=last.approach && !last.maneuver && !last.uncertain && !last.ground;
  const evidence=card.session.landing_evidence || (card.lost && !card.replay &&
    card.history.find(h=>h.id===card.session.id && Date.parse(h.observed)===last.time)?.landing_evidence);
  const outcome=card.session.outcome || (card.lost && !card.replay ? phaseText(card) : "");
  const landing=outcome?.match(/^(Possible|Probable) landing/)?.[0];
  const label=movement==="arrival"?"Arrival · ground confirmed":movement==="departure"?"Probable departure":
    landing?landing+" · unconfirmed":approach?"Approach · landing unconfirmed":valid.some(p=>p.phase==="Taking off")?"Probable departure":
    legs>=2 && !points.some(p=>p.gap || p.ground || p.uncertain) && valid.every(p=>p.alt>=10000) &&
      Math.hypot(first.x-last.x,first.y-last.y)>=card.data.radius_km?"Possible overflight":"Movement undetermined";
  const stats=distanceStats(points);
  const maneuver=valid.findLast(p=>p.maneuver);
  const stamp=p=>new Date(p.time+7200000).toISOString().slice(0,10)+" "+clock(p.time,true);
  return `<div class="flight-summary"><b>Flight summary · ${label}</b>
    <small>${stamp(first)}${first.time===last.time?"":" → "+stamp(last)} SAST</small>
    ${gapDistance(points)}
    ${stats.legs?`<small>Recorded distance ${stats.km.toFixed(1)} km · Peak ${peakReading(points,"alt"," ft")}</small>`:""}
    ${maneuver?`<small>${esc(maneuver.maneuver)}</small>`:""}
    ${landing && evidence?`<small class="landing-basis">${esc(evidence)}</small>`:""}
    ${outcome && !landing?`<small>${esc(outcome)}</small>`:""}
    <small>${points.every(p=>p.ground)?"Ground reports only":legs?`Climb ${num(up," ft")} · Descent ${num(down," ft")}`:"Insufficient altitude samples"} · ${points.length} report${points.length===1?"":"s"}</small>
    <details class="summary-detail" ${card.summaryOpen?"open":""}><summary>Flight breakdown</summary>
      <small>Peak speed ${peakReading(points,"speed"," kt")} · ${valid.length} reliable reports</small>
      ${observation(points)}</details>
    ${!ended && !card.replay && points.length>1?'<button class="instrument-toggle" data-action="summary-replay">Replay track</button>':""}</div>`;
}

const validFix = p => !p.uncertain;
function peakReading(points,k,unit) {
  const values=points.filter(validFix).map(p=>p[k]).filter(Number.isFinite);
  return values.length ? num(Math.max(...values),unit) : "—";
}

function gapDistance(points) {
  let previous,km=0,missing=false,bridges=0;
  for (const p of points) {
    if (p.uncertain) { missing=true;continue; }
    if (previous && (missing || p.gap)) {
      km+=Math.hypot(p.x-previous.x,p.y-previous.y);
      bridges++;
    }
    previous=p;
    missing=false;
  }
  if (!bridges && points.every(validFix)) return "";
  return `<small class="amber">Partial track · Distance, climb and descent exclude gaps and uncertain legs.${bridges?" Straight-line gap estimate "+km.toFixed(1)+" km (excluded).":""}</small>`;
}

function distanceStats(points) {
  let km = 0, legs = 0, latest = null;
  for (let i=1; i<points.length; i++) {
    const a=points[i-1], b=points[i];
    if (b.gap || !validFix(a) || !validFix(b)) continue;
    const distance = Math.hypot(b.x-a.x,b.y-a.y);
    km += distance;
    if (i===points.length-1) latest=distance;
    legs++;
  }
  return {km,legs,latest};
}

// Heuristics describe sampled movement only. Never infer ATC clearances.
export function flightTrend(points) {
  const last=points.at(-1);
  if (!last || last.ground || last.uncertain) return "";
  const run=[];
  for (const fix of points.slice(-8).reverse()) {
    if (fix.uncertain || fix.ground || !Number.isFinite(fix.alt)) break;
    run.unshift(fix);
    if (fix.gap) break;
  }
  if (run.length<2) return "";
  const prev=run.at(-2);
  const minutes=(last.time-prev.time)/60000;
  if (minutes<=0) return "";
  const rate=(last.alt-prev.alt)/minutes;
  if (Math.abs(rate)>125) return rate>0?"Climbing":"Descending";
  const heights=run.map(p=>p.alt);
  if (run.length>=5 && Math.max(...heights)-Math.min(...heights)<=600 && run.every(p=>trackKnown(p.track))) {
    const turns=run.slice(1).map((p,i)=>(p.track-run[i].track+540)%360-180);
    const turn=turns.reduce((a,b)=>a+b,0);
    const displacement=Math.hypot(last.x-run[0].x,last.y-run[0].y);
    if (Math.abs(turn)>=270 && turns.every(d=>Math.abs(d)<165) && displacement<distanceStats(run).km*.45)
      return "Possible holding pattern";
  }
  if (run.length>=3 && Math.min(...heights.slice(-3))>=10000 &&
      Math.max(...heights.slice(-3))-Math.min(...heights.slice(-3))<=300) return "Likely cruise";
  return "Level segment";
}

function circuit(points) {
  let run=[];
  for (const p of points.slice(-8)) {
    if (p.gap) run=[];
    if (p.uncertain || p.ground || !Number.isFinite(p.alt)) run=[];
    else run.push(p);
  }
  const x=run.map(p=>p.x),y=run.map(p=>p.y);
  const left=Math.min(...x),top=Math.max(...y);
  const scale=60/Math.max(.01,Math.max(...x)-left,top-Math.min(...y));
  return `<svg width="72" height="72" role="img" aria-label="North-up sampled turn" style="float:right"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${run.map(p=>[6+(p.x-left)*scale,6+(top-p.y)*scale].join(",")).join(" ")}"/></svg>`;
}

function observation(points) {
  if (points.length<2) return "";
  let covered=0,airborne=0;
  for (let i=1;i<points.length;i++) {
    const p=points[i],prev=points[i-1];
    if (p.gap || p.uncertain || prev.uncertain) continue;
    const dt=p.time-prev.time;
    covered+=dt;
    if (!p.ground && !prev.ground) airborne+=dt;
  }
  const trend=flightTrend(points);
  const [a,b]=points.slice(-2);
  const rate=trend && !b.gap && !a.ground && !a.uncertain && [a.alt,b.alt].every(Number.isFinite) && b.time>a.time ?
    `Between reports ${num(Math.round((b.alt-a.alt)*60000/(b.time-a.time))," ft/min")}<br>`:"";
  return `<small class="observation">${trend==="Possible holding pattern"?circuit(points):""}${rate}${trend?`<b>${trend} · Estimated</b><br>`:""}Report span ${elapsedTime(points[0].time,points.at(-1).time)} · Observed ${elapsedTime(0,covered)} · Airborne ${elapsedTime(0,airborne)}<br>Distance joins recorded positions. Gaps and uncertain legs excluded from distance and observed time.</small>`;
}

function progress(points) {
  if (points.length<2) return "";
  const {km,legs,latest}=distanceStats(points);
  const a=points[0], b=points.at(-1);
  if (points.every(p=>p.ground)) return `<div class="progress ground-progress">
    <span>Ground track<b>${legs?km.toFixed(2)+" km":"—"}</b></span>
    <span>On radar<b>${elapsedTime(a.time,b.time)}</b></span></div>`;
  const delta = validFix(a) && validFix(b) && [a.alt,b.alt].every(Number.isFinite) ? b.alt-a.alt : null;
  const speed = validFix(a) && validFix(b) && [a.speed,b.speed].every(Number.isFinite) ? b.speed-a.speed : null;
  return `<div class="progress">
    <span>Track distance<b>${legs ? km.toFixed(1)+" km" : "—"}</b></span>
    <span>Last segment<b>${latest===null?"—":latest.toFixed(1)+" km"}</b></span>
    <span>Altitude change<b>${delta>0 ? "+" : ""}${num(delta," ft")}</b></span>
    <span>Speed change<b>${speed>0 ? "+" : ""}${num(speed," kt")}</b></span>
    <span>Peak altitude<b>${peakReading(points,"alt"," ft")}</b></span>
    <span>Top speed<b>${peakReading(points,"speed"," kt")}</b></span>
  </div>`;
}

function changeMarker(points,i,key) {
  const p=points[i], prev=points[i-1];
  if (!prev || p.gap || prev.uncertain || p.uncertain || p.ground || prev.ground) return "";
  if (key==="alt" && [p.alt,prev.alt].every(Number.isFinite)) {
    const delta=p.alt-prev.alt;
    return Math.abs(delta)>=1000 ? (delta>0?"Climb":"Descent")+" · "+num(Math.abs(delta)," ft") : "";
  }
  if (key==="speed" && trackKnown(p.track) && trackKnown(prev.track)) {
    const diff=Math.abs(p.track-prev.track);
    const turn=Math.round(Math.min(diff,360-diff));
    return turn>=30?"Turn · "+turn+"°":"";
  }
  return "";
}

function thresholdVector(card,p,end) {
  const row=runways[card.icao]?.find(r=>r[0]===end || r[3]===end);
  if (!row) return;
  const i=row[0]===end?1:4;
  const [lat,lon]=card.data.centre;
  return [(row[i]-lon)*111.195*Math.cos((row[i+1]+lat)*Math.PI/360)-p.x,(row[i+1]-lat)*111.195-p.y];
}

function boostAvailable(card) {
  const radar=card.last?.[0]?.attributes;
  return card.follow && !card.preview && !card.replay && !card.lost && card.online &&
    card._hass?.user?.is_admin && radar?.radar_interval_seconds===210 &&
    radar.free_airports===1 && radar.radar_daily_limit===500;
}

// Give the server a margin beyond its 90 s minimum (clock skew and fetch latency).
const scanDelay=95000;
export function armDirectorScan(card,d,p) {
  if (!d.early || !p.approach || !["likely","final"].includes(p.approach) ||
      !boostAvailable(card) || !(p.vertical_fpm< -100) || !card.session || card.boost ||
      d.declined===card.data.updated || d.holdScans) return;
  card.boost={session:card.session,left:3,automatic:true,note:"Early scans complete"};
}

function syncScan(card,boost,text) {
  if (boost!==card.boost) return;
  boost.status=text;
  const active=boost.left>0 || boost.waiting;
  for (const el of card.shadowRoot.querySelectorAll('[data-action="boost"]')) {
    if (el.getAttribute("aria-pressed")===String(active)) continue;
    el.setAttribute("aria-pressed",String(active));
    el.textContent=active?"Stop early scans":"Early scans · up to 3";
  }
  for (const el of card.shadowRoot.querySelectorAll("[data-boost-state]")) el.textContent=text;
}

function boostTick(card) {
  const boost=card.boost;
  if (!boost || boost.session!==card.session || !boostAvailable(card)) return;
  const last=card.session.points.at(-1);
  const age=Date.now()-Date.parse(card.data.updated);
  const eligible=!last.uncertain && !last.ground && !last.maneuver && !last.gap && !identityCheck(last).warning &&
    (boost.automatic ? card.director?.early && (last.final || last.likely) && last.vertical< -100 :
      last.approach || last.vertical<=-300);
  const active=boost.left>0 && eligible && age<180000;
  const text=boost.waiting?"Requesting earlier scan…":!boost.left?boost.note:
    !active?"Waiting for descent or next scan":`Early scan check in ${Math.max(0,Math.ceil(Math.max(scanDelay-age,(boost.retryAt||0)-Date.now())/1000))}s · ${boost.left} left`;
  syncScan(card,boost,text);
  if (!active || age<scanDelay || boost.waiting || boost.updated===card.data.updated ||
      boost.retryAt>Date.now() || card.offscreen || document.hidden || !card.isConnected ||
      card.shadowRoot.querySelector("dialog[open]")) return;
  const stamp=boost.updated=card.data.updated;
  boost.waiting=true;
  boost.left--;
  const end=note=>{
    boost.note=note;
    boost.left=0;
    if (card.director && boost===card.boost) card.director.declined=stamp;
  };
  card._hass.callWS({type:"ha_airport_traffic_za/follow_refresh",icao:card.icao,aircraft:last.id||card.session.id})
    .then(result=>{
      if (result?.refreshed) return;
      if (result?.retry_after>0 && !boost.retried && boost.left && age+result.retry_after*1000<178000) {
        boost.retried=true;
        boost.updated=null;
        boost.retryAt=Date.now()+result.retry_after*1000;
      } else end("Regular scans · No early refresh available");
    }).catch(()=>end("Regular scans · Early refresh unavailable"))
    .finally(()=>{
      boost.waiting=false;
      if (card.boost===boost) syncScan(card,boost,boost.left?"Checking free quota…":boost.note);
    });
}

function estimateControl(card,compact=false) {
  if (card.replay || card.lost) return "";
  const enabled=card.boost?.session===card.session && card.boost?.left>0;
  const boost=boostAvailable(card)?`<button class="instrument-toggle" data-action="boost" aria-pressed="${enabled}"
    title="During descent, request up to three earlier scans using spare local quota">${enabled?"Stop early scans":"Early scans · up to 3"}</button>
    ${card.boost && !compact?`<small data-boost-state>${esc(card.boost.status||"Checking free quota…")}</small>`:""}`:"";
  return `${boost}<button class="instrument-toggle" data-action="estimate-position" aria-pressed="${!!card.estimatePosition}">Estimated position · ${card.estimatePosition?"On":"Off"}</button>
    ${card.estimatePosition?'<small data-estimate-status>Waiting for a fresh usable report</small>':""}`;
}

// Leave the observed aircraft and all recorded coordinates untouched.
export function settleCamera(card,scale) {
  const from=card.cameraFrom;
  card.cameraFrom=null;
  if (!from || !card.follow || card.replay || card.director || !card.session?.auto) return;
  // Ease only the final part of a large reframe. Map and all observed
  // symbols move together, regardless of the time since the previous scan.
  const dx=(card.view[0]-from[0])*scale,dy=(from[1]-card.view[1])*scale;
  const factor=Math.min(1,28/Math.max(1,Math.hypot(dx,dy)));
  card.shadowRoot.querySelector(".map .world")?.animate([
    {transform:`translate(${dx*factor}px,${dy*factor}px)`},{transform:"none"}
  ],{duration:750,easing:"ease-out"});
}

export function updateEstimate(card) {
  if (card.cockpit) refreshDeck(card);
  const host=card.shadowRoot.querySelector(".position-estimate");
  if (!host) return;
  const p=card.session?.points.at(-1);
  const age=p?(Date.now()-p.time)/1000:Infinity;
  const end=p && projectionSeconds(card.session.points);
  const path=seconds=>trajectory(card.session.points,seconds);
  const bound=p?.approach && p.runway_hint && thresholdVector(card,p,p.runway_hint);
  const {distance,alt}=end?path(age):{distance:0,alt:null};
  const show=card.online && !card.lost && end && !p.gap && !p.maneuver && !identityCheck(p).warning && age>=0 && age<=Math.min(end,interval(card)/1000) &&
    (!bound || distance<Math.hypot(...bound)) && (!p.approach || alt===null || alt>(card.data.airport_elevation_ft??0));
  for (const el of card.shadowRoot.querySelectorAll("[data-estimate-status]"))
    el.textContent=show?`Hollow marker · ${distance.toFixed(1)} km projected from reported track · ${Math.floor(age)}s after report · Wedge shows increasing uncertainty`:
      "Estimate hidden · Needs a fresh, reliable airborne track (up to 60 seconds)";
  if (!show || card.landing?.active || card.shadowRoot.querySelector(".final-projection")) {card.lastProjection=null;host.replaceChildren();return;}
  const scale=Number(host.dataset.scale),a=p.track*Math.PI/180;
  const x=300+(p.x-card.view[0])*scale, y=250-(p.y-card.view[1])*scale;
  // Animate the hollow estimate independently of the solid radar marker.
  // Keep the same animation across timer ticks and restart on a new fix.
  const reduced=card.motion?.matches;
  const remember=()=>{
    const angle=a+path(age).drift*Math.PI/180;
    card.lastProjection={id:card.follow,time:p.time,drawn:Date.now(),
      x:p.x+Math.sin(angle)*distance,y:p.y+Math.cos(angle)*distance};
  };
  if (!reduced && host.firstElementChild) {remember();return;}
  const reach=Math.min(path(Math.min(end,interval(card)/1000)).distance,bound?Math.hypot(...bound):Infinity)*scale;
  const tx=x+Math.sin(a)*reach,ty=y-Math.cos(a)*reach;
  const spread=reach*(end===30 ? .36 : .16);
  const dx=Math.cos(a)*spread,dy=Math.sin(a)*spread;
  host.innerHTML=`<path class="uncertainty-cone" d="M${x} ${y}L${tx-dx} ${ty-dy}L${tx+dx} ${ty+dy}Z" fill="#ffca79" fill-opacity=".14" stroke-width="1" stroke-dasharray="3 5"/>
    <path d="M${x} ${y}L${tx} ${ty}" stroke-dasharray="3 4"/>
    <g class="predicted-aircraft"><circle r="9"/>
    <path d="${aircraftIcon(identityCheck(p).type)[2]}" transform="rotate(${p.track}) scale(.5)" fill="#ffca79" stroke="none"/>
    <text y="-14" text-anchor="middle" font-size="12" stroke="#081522" stroke-width="3" fill="#ffd28a" paint-order="stroke">Est.</text></g>`;
  const marker=host.lastElementChild;
  if (!reduced) {
    const last=card.lastProjection;
    if (last && last.id===card.follow && last.time<p.time &&
        Date.now()-last.drawn<8000 && p.time-last.time<=330000 && !p.gap && !p.maneuver) {
      const sx=300+(last.x-card.view[0])*scale,sy=250-(last.y-card.view[1])*scale;
      if (Math.hypot(sx-x,sy-y)<96) {
        // Blend the projected symbol into the new course. The solid fix
        // is always drawn immediately at its actual reported position.
        marker.animate([{translate:(sx-x)+"px "+(sy-y)+"px"},{translate:"0px 0px"}],
          {duration:900,easing:"ease-out"});
        const fade=marker.cloneNode(true);
        fade.setAttribute("class","prior-estimate");
        host.insertBefore(fade,marker);
        const anim=fade.animate([{transform:`translate(${sx}px,${sy}px)`,opacity:.7},
          {transform:`translate(${x}px,${y}px)`,opacity:0}],{duration:810,easing:"ease-out",fill:"both"});
        anim.onfinish=()=>fade.remove();
      }
    }
  }
  remember();
  const position=t=>{
    const sample=path(t),angle=a+sample.drift*Math.PI/180;
    const d=Math.min(reach,sample.distance*scale);
    return `translate(${x+Math.sin(angle)*d}px,${y-Math.cos(angle)*d}px)`;
  };
  if (reduced) marker.style.transform=position(age);
  else {
    marker.animate(Array.from({length:31},(_,i)=>({transform:position(end*i/30)})),
      {duration:end*1000,delay:-age*1000,fill:"both"});
    marker.querySelector("path").animate(Array.from({length:31},(_,i)=>({
      transform:"rotate("+(p.track+((path(end*i/30).track-p.track+540)%360)-180)+"deg)"
    })),{duration:end*1000,delay:-age*1000,fill:"both"});
    marker.animate([{opacity:.05},{opacity:1}],{duration:480});
  }
}

function gauges(card,p) {
  if (p.uncertain) return "<small>Instruments withheld · Uncertain report</small>";
  const dial=(label,value,max,unit,signed=false)=>{
    const valid=Number.isFinite(value);
    const ratio=Math.min(1,Math.max(signed?-1:0,value/max));
    const deg=valid?(signed?ratio:ratio*2-1)*75:0;
    return `<div><svg viewBox="0 0 100 54" aria-hidden="true">
      <path d="M9 44A42 42 0 0 1 91 44" stroke="var(--line)" stroke-width="7" fill="none"/>
      <path d="M9 44A42 42 0 0 1 91 44" pathLength="100" stroke="var(--sub)" stroke-width="4" stroke-dasharray="1 9" fill="none"/>
      ${valid?`<path d="M47 52L50 12L53 52Z" fill="var(--mint)" transform="rotate(${deg} 50 54)"/>`:""}
      </svg><small>${label}</small><b>${valid?num(value," "+unit):"—"}</b></div>`;
  };
  const axis=p.approach && !p.maneuver && !p.ground && runwayAxis(card,p.runway_hint);
  let alignment="";
  if (axis && trackKnown(p.track)) {
    const delta=(p.track-axis.angle+540)%360-180;
    const km=-axis.along(p)*axis.len;
    const w=stationAtFix(p.station,p.time);
    let wind="Wind components unavailable";
    if (w && trackKnown(w.wind) && Number.isFinite(w.speed_kt)) {
      const angle=(w.wind-axis.angle)*Math.PI/180;
      const head=Math.round(w.speed_kt*Math.cos(angle)),cross=Math.round(w.speed_kt*Math.sin(angle));
      wind=(head<0?"Tailwind ":"Headwind ")+Math.abs(head)+" kt · Crosswind "+Math.abs(cross)+" kt"+(cross?cross>0?" from right":" from left":"");
    }
    const progress=km>=0 && km<=16 && Math.abs(delta)<=25 && axis.offset(p)<2?
      `<progress max="16" value="${16-km}" aria-label="Estimated progress over final 16 km"></progress>Est. final 16 km · ${Math.round((16-km)*100/16)}%`:"";
    alignment=`<small>Est. RWY ${esc(p.runway_hint)} · Track ${Math.abs(delta)<.5?"Aligned":Math.round(Math.abs(delta))+"° "+(delta<0?"left":"right")+" of heading"} · ${axis.offset(p).toFixed(2)} km off axis<br>${wind}${progress}</small>`;
  }
  return `${approachDisplay(card,p)}<div class="gauges"><small>${card.replay?"Recorded":card.lost?"Last recorded":"Observed"} · ${clock(p.time,true)} SAST</small>
    <div>${dial("Altitude",p.alt,45000,"ft")}${dial("Ground speed",p.speed,600,"kt")}${dial("Vertical",p.ground?null:p.vertical,4000,"ft/min",true)}</div>${alignment}</div>`;
}

function threshold(card,p) {
  if (p.maneuver) return `<small class="amber">${esc(p.maneuver)} · Estimated from the recorded track</small>`;
  if (!p.runway_hint || !p.approach || p.uncertain || p.ground || (!card.replay && card.lost) ||
      !trackKnown(p.track) || !(p.speed>=35 && p.speed<=380)) return "";
  const vector=thresholdVector(card,p,p.runway_hint);
  if (!vector) return "";
  const [dx,dy]=vector;
  const km=Math.hypot(dx,dy),r=p.track*Math.PI/180;
  const closing=(dx*Math.sin(r)+dy*Math.cos(r))/km;
  if (km<=.1) return `<small class="runway-threshold">RWY ${esc(p.runway_hint)} · At threshold on last report · Touchdown unconfirmed</small>`;
  if (!(km<=16 && closing>.9)) return "";
  const t=approachPlan(p,km/closing).eta;
  const descent=Number.isFinite(p.vertical) && p.vertical<0 ?
    `<br>Descent · ${Math.round(-p.vertical*60/p.speed)} ft/NM · ${(-Math.atan(p.vertical*60/(p.speed*6076))*180/Math.PI).toFixed(1)}° at report`:"";
  const remaining=card.replay?elapsedTime(p.time,t)+" from report":t>Date.now()?"in "+elapsedTime(Date.now(),t):"estimate elapsed · no ground confirmation";
  return `<small class="runway-threshold">RWY ${esc(p.runway_hint)} threshold · ${km.toFixed(1)} km at report<br>Est. threshold <b data-touchdown="${t}">${remaining}</b> · Speed profile${descent}</small>`;
}

function section(card,id,label,body) {
  if (!body) return "";
  const open=!card.folded?.has(id);
  return `<button class="instrument-toggle" data-action="fold" data-section="${id}" aria-expanded="${open}">${open?"▾":"▸"} ${label}</button>${open?body:""}`;
}

// Shared time scale with independent units. Leave breaks in every trace.
function profileChart(points,index) {
  const span=points.at(-1).time-points[0].time;
  if (!(span>0)) return "";
  const x=i=>7+186*(points[i].time-points[0].time)/span;
  const fields=[["alt","Altitude"," ft","#84c8ff"],["speed","Speed"," kt","#60e4be"],["vertical","Vertical"," ft/min","#ffc36c"]];
  const fix=points[index];
  let legend="",lines="";
  for (const [key,name,unit,colour] of fields) {
    const valid=p=>!p.uncertain && !(key==="alt" && p.ground) && Number.isFinite(p[key]);
    const values=points.filter(valid).map(p=>p[key]);
    if (!values.length) continue;
    const lo=Math.min(...values),hi=Math.max(...values);
    let path="";
    points.forEach((p,i)=>{
      if (!valid(p)) return;
      const y=hi===lo?31:55-48*(p[key]-lo)/(hi-lo);
      path+=(i && !p.gap && valid(points[i-1])?"L":"M")+x(i)+","+y;
      lines+=`<circle cx="${x(i)}" cy="${y}" r="${index===i?2.7:1.3}" fill="${colour}" />`;
    });
    lines+=`<path d="${path}" fill="none" stroke="${colour}" stroke-width="1.4"/>`;
    legend+=`<span><i style="background:${colour}"></i>${name} ${key==="alt" && fix.ground?"Ground":valid(fix)?num(fix[key],unit):"—"}</span>`;
  }
  if (!legend) return "";
  const phases=points.map((p,i)=>{
    if (p.uncertain) return "Unknown";
    if (p.ground) return "Ground";
    if (p.approach) return p.phase==="Final approach"?"Final approach":"Approach";
    const prev=points[i-1];
    const rate=p.vertical ?? (prev && !prev.uncertain && !p.gap && !prev.ground && [p.alt,prev.alt].every(Number.isFinite)?(p.alt-prev.alt)*60000/(p.time-prev.time):null);
    return rate==null?"Unknown":rate>125?"Climb":rate< -125?"Descent":p.alt>=10000?"Cruise":"Level";
  });
  const advance=index+1<points.length?(x(index+1)-x(index))/2:0;
  return `<div class="flight-profile"><div>${legend}</div>
    <svg viewBox="0 0 200 62" data-profile-chart role="slider" tabindex="0" aria-label="Combined flight profile" aria-valuemin="1" aria-valuemax="${points.length}" aria-valuenow="${index+1}" aria-valuetext="${esc(sampleLabel(fix))}">
      ${lines}${points.map((p,i)=>!p.uncertain && ["arrival","departure"].includes(p.event)?`<path class="profile-event" fill="#ffcb72" d="M${x(i)-4} 0h8l-4 6z"><title>${clock(p.time,true)} · ${p.event}</title></path>`:"").join("")}<line class="profile-cursor" data-advance="${advance}" x1="${x(index)}" x2="${x(index)}" y1="0" y2="62" stroke="white" stroke-dasharray="2 2"/></svg>
    <small>Independent scales · Estimated phases</small><div class="phase-list">${phases.map((name,i)=>i && name===phases[i-1] && !points[i].gap?"":`<button data-action="fix-pick" data-index="${i}" aria-pressed="${i<=index && !phases.slice(i+1,index+1).some((n,j)=>n!==name || points[i+1+j].gap)}">${clock(points[i].time)} ${name}</button>`).join("")}</div></div>`;
}

function approachGraph(card,points,index) {
  const end=points[index]?.runway_hint || points.findLast(p=>p.approach && !p.uncertain && p.runway_hint)?.runway_hint;
  if (!end || !points.some(p=>p.approach && p.runway_hint===end && !p.uncertain)) return "";
  const samples=points.flatMap((p,i)=>{
    if (p.uncertain || (p.runway_hint && p.runway_hint!==end) || !Number.isFinite(p.alt) || p.event==="departure") return [];
    const delta=thresholdVector(card,p,end);
    if (!delta || !(Math.hypot(...delta)<=40)) return [];
    return [{i,alt:p.alt,d:Math.hypot(...delta)}];
  });
  if (samples.length<2) return "";
  const range=Math.max(1,...samples.map(s=>s.d));
  const field=card.data.airport_elevation_ft;
  const reference=Number.isFinite(field);
  const start=reference?field+50:0;
  const span=Math.min(range,16),top=start+span*3280.84*Math.tan(Math.PI/60);
  const hi=Math.max(100,...samples.map(s=>s.alt),reference?top:0);
  const lo=Math.min(reference?field:0,...samples.map(s=>s.alt));
  const glide=reference?`<path class="glide-line" d="M${286-268*span/range} ${82-72*(top-lo)/(hi-lo)}L286 ${82-72*(start-lo)/(hi-lo)}" stroke="#ffcb72" stroke-width="2" stroke-dasharray="4 3" fill="none"/>`:"";
  let path="";
  const dots=samples.map(({i,alt,d},j)=>{
    const x=286-268*d/range,y=82-72*(alt-lo)/(hi-lo);
    path+=(j && samples[j-1].i===i-1 && !points[i].gap?"L":"M")+x+" "+y;
    return `<circle tabindex="0" role="button" data-action="fix-pick" data-index="${i}" aria-label="${clock(points[i].time,true)} · ${d.toFixed(1)} km · ${alt} ft" cx="${x}" cy="${y}" r="${i===index?6:4}" fill="${i===index?"#fff":"#60e4be"}" stroke="#071322"><title>${d.toFixed(1)} km · ${alt} ft</title></circle>`;
  }).join("");
  const s=samples.find(p=>p.i===index);
  return `<div class="approach-chart"><b>RWY ${esc(end)} · Approach profile</b>
    <small>${s?`${num(s.alt," ft")} · ${s.d.toFixed(1)} km to threshold`:"Select a recorded point"} · Reported altitude</small>
    ${reference?'<small>Dashed amber · 3° reference over the last 16 km · 50 ft at threshold</small>':""}
    <svg viewBox="0 0 300 103" aria-label="Altitude versus straight-line distance to runway threshold">
      <path d="M18 82H286V8" fill="none" stroke="#66859c" stroke-dasharray="3 3"/>
      ${glide}<path d="${path}" fill="none" stroke="#84c8ff" stroke-width="2"/>${dots}
      <g fill="#cee6f8" font-size="10"><text x="14" y="97">${range.toFixed(1)} km</text><text x="286" y="97" text-anchor="end">Threshold · 0 km</text></g>
    </svg></div>`;
}

function graphs(card) {
  const points = card.replay?.points || card.session.points;
  const index = card.replay?.index ?? points.length-1;
  const eventsOnTrack=points.map((p,i)=>!p.uncertain && (p.maneuver || ["departure","arrival"].includes(p.event))?
    `<button data-action="fix-pick" data-index="${i}" aria-pressed="${index===i}">${clock(p.time,true)} ${p.maneuver?esc(p.maneuver):p.event==="arrival"?"↘ Landing":"↗ Departure"}${p.runway_hint?" · "+esc(p.runway_hint):""}</button>`:"").join("");
  const markers=eventsOnTrack?`<div class="phase-list event-picks">${eventsOnTrack}</div>`:"";
  if (points.length<2 && markers) return markers;
  if (points.length<2) return card.replay || card.lost || points[0].ground ? "" :
    '<small class="series-pending">One reading · Charts start with a second report</small>';
  if (points.every(p=>p.ground) && !points.some(p=>Number.isFinite(p.speed))) return markers;
  const onlySpeed=points.every(p=>p.ground);
  const events=["alt","speed"].map(key=>changeMarker(points,index,key)).filter(Boolean);
  const marked=points.some((_,i)=>changeMarker(points,i,"alt") || changeMarker(points,i,"speed"));
  return `${onlySpeed?"":section(card,"profile","Flight profile",profileChart(points,index))}${markers}${approachGraph(card,points,index)}<div class="series-grid">${onlySpeed?"":chart(points,index,"alt","Altitude"," ft")}${points.some(p=>Number.isFinite(p.speed))?chart(points,index,"speed","Ground speed"," kt"):""}</div>
    ${points.length>1?"<small>Tap a graph or use arrow keys to replay a report</small>":""}
    ${points.some((p,i)=>i && (p.gap || p.uncertain))?"<small>Shading marks gaps or uncertain readings.</small>":""}
    ${marked?`<small class="amber">◆ ${events.join(" · ") || "Climb / descent on altitude · Turn on speed"}</small>`:""}`;
}

export function seekChart(card, event, chart) {
  const points = card.replay?.points || card.session.points;
  const index = card.replay?.index ?? points.length-1;
  let next;
  if (event.type === "keydown") {
    next = {ArrowLeft:index-1, ArrowDown:index-1, ArrowRight:index+1, ArrowUp:index+1,
      Home:0, End:points.length-1}[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
  } else {
    const rect = chart.getBoundingClientRect();
    const fraction = ((event.clientX-rect.left)/rect.width - .035) / .93;
    const time = points[0].time + fraction*(points.at(-1).time-points[0].time);
    next = points.reduce((best,p,i) =>
      Math.abs(p.time-time) < Math.abs(points[best].time-time) ? i : best, 0);
  }
  replayAction(card, "scrub", next);
  card.render();
  if (event.type === "keydown")
    card.shadowRoot.querySelector(`.${card.matches(":fullscreen,[wide-map]")?"compact-follow":"tracker"} ${chart.hasAttribute("data-profile-chart")?"[data-profile-chart]":`[data-chart="${chart.dataset.chart}"]`}`)?.focus({preventScroll:true});
}

function projectionLabel(card, points) {
  if (card.replay || card.lost) return "";
  if (!card.options.vectors) {
    const edge=points.length>1 && projectionSeconds(points)===60 && boundary(points.at(-1),card.data.radius_km);
    return edge?`<small class="edge-note" data-exit-label="true" data-edge="${edge.exit}">${exitLabel(edge.exit)}</small>`:"";
  }
  const seconds = projectionSeconds(points);
  if (!seconds) return "";
  const end = points.at(-1).time + seconds * 1000;
  const e=coverage(card,points);
  return `${e && points.length===1?'<small class="amber">Low confidence · Single observation</small>':""}${e?`<small class="edge-note" data-exit-label="true" data-edge="${e.exit}">${exitLabel(e.exit)}</small>`:""}<small data-projection-end="${end}" data-turn="${seconds === 30}">${predictionNote(end, seconds === 30)}</small>`;
}

function weatherInstruments(card,fix,points) {
  const weather=routeWeather(card)+recordedWeather(card,card.replay?.points)+followWeather(card,fix)+followModel(card,fix,projectionSeconds(points));
  if (card.browsingWeather) return '<small class="weather-note">Live aircraft weather paused · Select Now to restore</small>';
  if (!weather) return "";
  return `<button class="weather-toggle" data-action="toggle-weather" aria-expanded="${!card.weatherCollapsed}">
    ${card.weatherCollapsed?"Show":"Hide"} weather</button>${card.weatherCollapsed?"":weather}`;
}

function saveRecorded(card) {
  if (!card.replay) return "";
  const frame=replayFrame(card);
  const p=frame.traffic?frame.traffic.find(p=>p.id===card.replay.plane):frame;
  return p?starButton(card,p):"";
}

function autoReplay(card) {
  if (card.replay || card.lost) return "";
  return `<button class="instrument-toggle" data-action="auto-replay" aria-pressed="${!!card.session.autoReplay}">Auto replay on contact loss · ${card.session.autoReplay?"On":"Off"}</button>`;
}

function identification(p,registration) {
  const id=identityCheck({...p,registration:registration||p.registration});
  return `<small class="${id.warning?"amber":"identity-note"}">${p.corrected?"Local type · "+esc(p.type)+" · ":""}ID confidence · ${id.confidence}${id.warning?" · ⚠ "+esc(id.warning):""}</small>`;
}

function confidence(leg) {
  return "Landing estimate · "+(leg.confidence==="Matched" && leg.consistent?"Higher confidence":"Tentative");
}

function estimateText(card) {
  if (!card.online || card.lost || card.replay || card.landing || !card.session) return "";
  const points=card.session.points,p=points.at(-1);
  if (!p || p.gap || p.maneuver || identityCheck(p).warning || !Number.isFinite(p.alt) ||
      !Number.isFinite(p.vertical) || Math.abs(p.vertical)>6000) return "";
  const age=(Date.now()-p.time)/1000;
  if (age<0 || age>=projectionSeconds(points)) return "";
  const {speed,alt}=trajectory(points,age);
  if (age>=interval(card)/1000) return "";
  if (p.approach && alt<=(card.data.airport_elevation_ft??0)) return "";
  return `Estimated now · ${num(Math.round(alt)," ft")} · ${Math.round(speed)} kt`;
}

function cockpitButton(card) {
  return `<button class="instrument-toggle" data-action="cockpit" aria-pressed="${!!card.cockpit}">${card.cockpit?"Compact Follow":"Fullscreen cockpit"}</button>`;
}

function landingPanel(card) {
  if (card.replay || card.session.archived) return "";
  const leg=card.landing?.active?{...card.landing.leg}:continuation(card);
  const enabled=!!card.session.continueLanding;
  const button=`<button class="instrument-toggle" data-action="continue-landing" aria-pressed="${enabled}" title="Estimate flare and rollout on a well-supported final or after contact loss. Replaces automatic replay.">Illustrate final · ${enabled?"On":"Off"}</button>`;
  const aligned=!card.lost && finalLeg(card);
  if (!leg) {
    const p=card.session.points.at(-1);
    const extended=p.runway_hint && (p.final || p.likely) && (Math.hypot(p.x,p.y)>8 || !p.final);
    const v=p.runway_hint && thresholdVector(card,p,p.runway_hint);
    const reason=p.gap?"Gap in radar reports":p.maneuver?"Possible go-around":p.uncertain || identityCheck(p).warning?"Uncertain reading":
      v && Math.hypot(...v)>16?"Outside the 16 km preview range from the threshold":
      (p.final || p.likely) && !p.runway_hint?"Waiting for a reliable runway match":
      extended && extendedEvidence(card,p,card.session.points.at(-2),p.runway_hint) ||
      (!(p.final || p.likely) || p.ground?"No airborne final":!(p.vertical< -100)?"Descent unconfirmed":"Insufficient runway alignment or speed evidence");
    const camera=aligned && card.session.auto && card.options.runways;
    const offer=card.lost && !enabled && finalLeg(card);
    const forecast=aligned && enabled && aligned.eta>Date.now()?`<small class="landing-confidence">${confidence(aligned)} · Est. threshold <b data-touchdown="${aligned.eta}">${aligned.eta>Date.now()?"in "+elapsedTime(Date.now(),aligned.eta):"estimate elapsed · no ground confirmation"}</b></small>`:"";
    return `<small class="estimated-motion" data-flight-estimate>${estimateText(card)}</small>`+button+forecast+landingStatus(card)+(camera?`<small class="mint">Runway camera · Est. RWY ${esc(aligned.end)} · Observed position${aligned.extended && enabled?" · Extended final · Hollow marker estimates progress to threshold":""}</small>`:
      offer?'<small class="amber">Contact lost on final · Enable the illustration to preview a possible landing</small>':
      enabled && !aligned?`<small>Waiting for a reliable aligned final · ${reason}${card.lost?" · Last fix retained":""}</small>`:"");
  }
  leg.kind=phaseText(card,leg.p).match(/^(Possible|Probable) landing/)?.[0] || "Estimated landing";
  return `${button}<div class="continuation"><small>${confidence(leg)} · Unconfirmed · ${card.lost?"Watching for contact":"Awaiting next report"}</small>
    ${landingStatus(card)}${rollStrip([leg],card)}<small>Last report retained · Illustration only</small></div>`;
}

function airportPanel(card,compact) {
  const r=card.replay, sample=r.points[r.index];
  const selected=sample.planes.find(p=>p.id===r.plane);
  const plans=(r.playing || r.queue || r.hold!=null) && !matchMedia("(prefers-reduced-motion: reduce)").matches?airportMotion(card):[];
  for (const m of plans) m.station??=sample.station;
  const absent=!selected && r.plane && [...card.session.tracks.values()].find(t=>t[0]?.id===r.plane)?.[0]?.name;
  const illustrated=plans.find(m=>(m.end || m.rotor) && m.p.id===r.plane);
  let change="";
  if (selected) {
    const points=card.session.tracks.get(selected.trackKey);
    const fix=points[selected.position], prior=points[selected.position-1];
    if (prior && !fix.gap && !fix.uncertain && !prior.uncertain) {
      const delta=(k,unit)=>[prior[k],fix[k]].every(Number.isFinite)?
        (fix[k]>prior[k]?"+":"")+num(fix[k]-prior[k],unit):"—";
      change=`<small>Change · ${delta("alt"," ft")} · ${delta("speed"," kt")}</small>`;
    }
  }
  const rows=sample.planes.map(p=>`<button data-action="inspect-record" data-plane="${esc(p.id)}"
    aria-pressed="${selected===p}"><b>${esc(p.name)}${identityCheck(p).warning?" ⚠":""}</b><span>${p.uncertain?"Uncertain":p.ground?"Ground":num(p.alt," ft")} · ${num(p.speed," kt")}</span></button>`).join("");
  return `<section class="${compact?"scope-info compact-follow":"tracker"} airport-replay">
    <b>${esc(card.icao)} · Airport replay</b>
    <small>${esc(card.session.day)} · Scan ${clock(sample.time,true)} SAST · ${r.index+1}/${r.points.length}</small>
    ${compact?timeline(card,true):""}
    ${movementRail(card)}
    ${r.noHighlights?"<small>No supported highlights today · Showing recorded scans</small>":""}
    ${!card.session.clips.length && card.session.spotting?`<details><summary>Daily spotting · Selected recording</summary>${card.session.spotting}</details>`:""}
    ${r.illustrate!==false && r.points.length>1?'<small class="amber">Illustrated motion · Times and readings stay on the recorded scan</small>':""}
    ${rollStrip(plans,card)}
    <small>${sample.planes.length} recorded · Live board updates separately</small>
    ${selected?`<small class="mint">${esc(selected.name)} · ${esc(selected.phase)} · ${course(selected)} · Report ${clock(selected.time,true)}</small>`:""}
    ${selected?identification(selected):""}${change}${recordedWeather(card,r.points)}${localWind(card,selected)}${saveRecorded(card)}
    ${!selected && r.plane?`<small class="amber">${illustrated?"Illustrated before first report · "+clock(illustrated.p.time,true)+" SAST":(esc(absent||r.plane)+" · Selected aircraft absent from this update")}</small>`:""}
    ${selected?`<button class="instrument-toggle" data-action="solo-replay">Inspect ${esc(selected.name)} · ${card.session.tracks.get(selected.trackKey).length===1?"1 report":card.session.tracks.get(selected.trackKey).length+" reports"} ›</button>`:""}
    ${r.points.length>1?'<small class="trail-key">Trails <span>↑ Climb</span><span>↓ Descent</span><span>— Level / unknown</span></small>':""}
    <div class="replay-planes">${rows}</div>
  </section>`;
}

function contactNote(card,fix) {
  if (card.replay || (!card.lost && !fix.gap)) return "";
  const lost=card.lost;
  if (!lost && fix.priorGap) return '<small class="contact-note">Prior coverage gap · Before Follow began</small>';
  return `<small class="contact-note ${lost?"amber":"mint"}" role="status">
    ${lost?`Last contact · ${clock(fix.time,true)} SAST`:
    `Contact restored · ${clock(fix.time,true)} SAST · Track resumes after a gap`}</small>`;
}

function vectorReadout(fix) {
  const heading=trackKnown(fix.track)?`<span title="Ground track"><i style="transform:rotate(${fix.track}deg)">↑</i> ${course(fix)}</span>`:"";
  const rate=fix.vertical;
  const climb=!fix.ground && Number.isFinite(rate)?`<span title="Vertical speed">${rate>0?"↗":rate<0?"↘":"→"} ${num(rate," ft/min")}</span>`:"";
  return heading+climb;
}

function strip(card,points) {
  const fix=points.at(-1), {legs,km}=distanceStats(points);
  const time=elapsedTime(points[0].time,fix.time);
  const live=!card.lost && !card.replay;
  const since=Number.isFinite(card.session.started)?card.session.started:points[0].time;
  const speed=Number.isFinite(fix.speed)?`<span>${num(fix.speed," kt")}</span>`:"";
  return `<div class="flight-strip" aria-label="Flight instruments">
    ${fix.ground?'<span>Ground</span>':`<span>${num(fix.alt," ft")}</span>`}${speed}${vectorReadout(fix)}
    ${legs?`<span>Track ${km.toFixed(fix.ground?2:1)} km</span>`:""}
    ${live?`<span title="Time following">Session <span data-duration-start="${Number(since)}">${elapsedTime(since,Date.now())}</span></span>`:`<span>${points.length>1?time:"1 report"}</span>`}</div>`;
}

export function miniPanel(card) {
  if (!card.mini || !card.session || card.replay || card.layers) return "";
  const {points,name}=card.session;
  const fix=points.at(-1);
  return `<div class="mini-follow" role="group" aria-label="Compact Follow">
    <button data-action="mini" title="Hide mini panel" aria-label="Hide mini panel">×</button>
    <b>${esc(name)}</b> &nbsp; ${signalLabel(card)}
    ${fix.warning?`<small class="amber">⚠ ${esc(fix.warning)}</small>`:""}${strip(card,points)}${card.lost?`<small>Last report · ${clock(fix.time,true)} SAST</small>`:""}
    </div>`;
}

// Estimate a nose direction only near the field with a contemporaneous
// station wind. Wind is reported FROM, so add that vector to ground speed.
export function windHeading(card,p) {
  const w=stationAtFix(p.station,p.time);
  const height=p.alt-card.data?.airport_elevation_ft;
  if (!w || !Number.isFinite(p.alt) || !Number.isFinite(card.data?.airport_elevation_ft) ||
      !(height>0 && height<1500 && Math.hypot(p.x,p.y)<10) || p.ground || p.gap || p.maneuver ||
      !trackKnown(w.wind) || !trackKnown(p.track) || !(p.speed>=55 && w.speed_kt>=0 && w.speed_kt<p.speed*.5) ||
      !Number.isFinite(w.speed_kt) || p.time-Date.parse(w.observed)>3600000) return;
  const rad=Math.PI/180,angle=(w.wind-p.track)*rad;
  const drift=Math.atan2(w.speed_kt*Math.sin(angle),p.speed+w.speed_kt*Math.cos(angle));
  return Math.round(p.track+drift/rad+360)%360;
}

function deckMotion(card,p,sample) {
  const root=card.shadowRoot.querySelector(".cockpit-panel .flight-guidance");
  if (!root) return;
  const label=root.querySelector("[data-deck-motion]");
  const moving=!!sample && !card.motion?.matches;
  if (!moving && label.hidden) return;
  const {heading}=geometry(card,p);
  const aligned=!!root.querySelector(".runway-bug");
  const track=sample?.track??p.track;
  const diff=((track-p.track+540)%360)-180;
  const svg=flightScales(moving?{...p,...sample,track,ground:false}:p,heading+(moving?diff:0),aligned);
  // Keep the gauge mounted during pointer, scroll and focus interactions.
  const gauge=root.querySelector(".flight-scales");
  gauge.setAttribute("aria-label",moving?"Estimated ground speed, track and altitude":"Ground speed, true track and reported altitude");
  gauge.innerHTML=svg.slice(svg.indexOf(">")+1,svg.lastIndexOf("</svg>"));
  const pitch=root.querySelector(".pitch-reference");
  const path=geometry(card,moving?{...p,...sample}:p).angle;
  const rate=moving?sample.vertical:p.vertical;
  root.querySelector(".path-angle").textContent=Number.isFinite(path)?path.toFixed(1)+"°":"—";
  root.querySelector(".deck-rate").textContent=Number.isFinite(rate)?Math.round(rate):"—";
  root.querySelector(".deck-vsi")?.setAttribute("transform","translate(105 "+(42-33*Math.max(-1,Math.min(1,(rate||0)/4000)))+")");
  const y=Number.isFinite(path)?Math.min(19,Math.max(-19,path*3)):Number(pitch.dataset.level);
  pitch.setAttribute("transform","translate(0 "+y+")");
  const bank=moving?sample.bank||0:0;
  root.querySelector(".bank-reference").setAttribute("transform",`rotate(${-bank} 46 41)`);
  const headingLabel=root.querySelector("[data-fix-heading]");
  if (headingLabel) headingLabel.hidden=moving;
  label.hidden=!moving;
  const nose=moving && !card.landing?.active?windHeading(card,{...p,...sample,track}):undefined;
  label.textContent=moving && card.minimalDeck?`Simulated · Bank ~${Math.round(bank)}°`:moving?`Simulated · Estimated tapes · Ground track · Bank ~${Math.abs(Math.round(bank))}° ${Math.abs(bank)<.5?"":bank>0?"right":"left"} · ${nose==null?"Heading unavailable":"Est. heading "+nose+"° true (surface wind)"}`:"";
}

function refreshDeck(card) {
  const el=card.shadowRoot.querySelector(".deck-estimate");
  if (!el || card.replay) return;
  const run=card.landing,p=card.session.points.at(-1);
  let sample;
  if (run) {
    const {t,ft,speed}=landingSample(run);
    if (t<1) {
      const descent=-(Math.max(0,run.height-50)/Math.max(.01,run.leg.km))*speed*1.852/60;
      const vertical=t<.39?descent:t<.51?descent*((.51-t)/.12)**.6:0;
      sample={alt:ft,speed,vertical};
    }
  } else if (estimateText(card)) {
    const points=card.session.points;
    sample=trajectory(points,(Date.now()-points.at(-1).time)/1000);
  }
  el.hidden=!sample;
  deckMotion(card,p,run && sample?{...sample,alt:p.alt-run.height+sample.alt,track:(run.leg.angle+360)%360}:sample);
  const distance=card.shadowRoot.querySelector("[data-runway-distance]");
  const marker=card.shadowRoot.querySelector(".glide-estimate");
  if (!sample) {
    if (distance) distance.textContent="";
    marker?.setAttribute("visibility","hidden");
    return;
  }
  if (distance && run) {
    const g=geometry(card,p,run.leg.end);
    const fraction=Math.max(0,1-landingSample(run).progress/.39);
    const km=Math.max(0,g.km*fraction),delta=Math.round(sample.alt-50-km*171.95);
    distance.textContent=` · Simulated ${km.toFixed(1)} km remaining · ${Math.round(sample.alt)} ft above field`+
      (km>0?` · ${Math.abs(delta)} ft ${delta>=0?"above":"below"} 3°`:"");
    if (marker) {
      marker.setAttribute("visibility","visible");
      marker.setAttribute("cx",268-km*16);
      marker.setAttribute("cy",56-46*Math.min(1,sample.alt/3200));
    }
  }
  for (const key of ["alt","speed"]) {
    const box=el.querySelector("[data-meter="+key+"]");
    const value=sample[key],scale=key==="alt"?(run?run.height:p.alt):p.speed;
    box.querySelector("b").textContent=num(Math.round(value),key==="alt"?" ft":" kt");
    box.querySelector("i").style.width=Math.max(0,Math.min(100,85*value/Math.max(1,scale)))+"%";
  }
}

function deckPath(card,p) {
  if (!p.approach || p.ground || p.uncertain || p.maneuver || p.gap) return "";
  const {km,height}=geometry(card,p);
  if (!(km>0 && km<=16 && height>0)) return "";
  const progress=1-km/16,x=12+256*progress,y=56-46*Math.min(1,height/3200);
  return `<section class="deck-path">
    <small>RWY ${esc(p.runway_hint)} · ${km.toFixed(1)} km to threshold at report · ${Math.round(progress*100)}%<span data-runway-distance></span></small>
    <svg viewBox="0 0 320 68" role="group" aria-label="Select reported height on final versus a three degree reference">
      <path d="M12 56H309M12 41H268M12 26H268M12 11H268" stroke="currentColor" opacity=".14"/>
      <circle class="glide-estimate" visibility="hidden" r="5" fill="var(--amber)"/>
      <path d="M12 15.7L268 55.3" stroke="var(--amber)" stroke-dasharray="5 4"/>
      <path d="M268 57h40" stroke="currentColor" stroke-width="4"/>
      <path d="M${x} ${y}V56H12" stroke="var(--mint)" fill="none"/>
      <circle r="4" cx="${x}" cy="${y}" fill="var(--mint)"/>
      ${(card.replay?.points||card.session.points).map((fix,i)=>{
        if (!fix.approach || fix.runway_hint!==p.runway_hint || fix.gap || fix.uncertain || fix.maneuver || fix.ground) return "";
        const g=geometry(card,fix);
        if (!(g.km>0 && g.km<=16 && g.height>0)) return "";
        return `<circle r="5" tabindex="0" role="button" data-action="fix-pick" data-index="${i}"
          cx="${268-g.km*16}" cy="${56-46*Math.min(1,g.height/3200)}" fill="none" pointer-events="all" stroke="var(--sky)"
          aria-label="${clock(fix.time,true)} · ${Math.round(g.height)} ft above field"><title>${clock(fix.time,true)} · ${g.km.toFixed(1)} km · ${Math.round(g.height)} ft</title></circle>`;
      }).join("")}
      <text x="274" y="46" fill="currentColor" font-size="10">${esc(p.runway_hint)}</text>
    </svg><small>Select a report · Height above field · Dashed 3° reference</small></section>`;
}

function cockpitView(card,p,points,fix,age) {
  const r=card.replay;
  const model=[modelName(fix.type)||fix.type,card.session.registration].filter(Boolean).join(" · ");
  const camera=!r && !card.lost && card.session.auto && card.options.runways && !card.landing && finalLeg(card);
  return `<div class="scope-info compact-follow cockpit-panel${card.autoCinema?" auto-cinema":""}${card.minimalDeck?" minimal-deck":""}">
    <div class="deck-head">
      <div class="follow-heading"><button class="deck-mode" data-action="minimal-deck" aria-pressed="${!!card.minimalDeck}">${card.minimalDeck?"Full deck":"Minimal"}</button><b>${esc(fix.name||card.session.name)}</b>
        ${r?r.journey?'<span data-journey-clock></span>':"Replay · "+clock(fix.time,true)+" SAST":signalLabel(card)+" · Fix "+age}${cockpitButton(card)}</div>
      ${!r?`<div class="deck-time"><span data-countdown>${signal(card)[2].replace("Next in","Radar in")}</span>
        ${card.boost && !card.lost?`<span data-boost-state>${esc(card.boost.status||"Checking free quota…")}</span>`:""}</div>`:""}
      ${card.minimalDeck?r?`<div class="mini-controls">${r.journey?'<span data-journey-phase></span>':""}<button data-action="play-follow">${r.playing?"Pause":"Play"}</button><button data-action="live-follow">Go live</button></div>`:"":timeline(card,true)}
    </div>
    <div class="instrument-body">
      ${!card.minimalDeck && !r?.journey?modelPreview(fix,"",true):""}
      <small>${esc(phaseText(card,p))} · ${esc(model||"Unknown aircraft")}</small>
      <small>${r?"Recorded values":"Reported values · Altitude MSL"}</small>
      ${strip(card,points)}
      ${!card.minimalDeck && camera && camera.consistent?`<div class="deck-camera">${rollStrip([{...camera,kind:"Final · Reported position"}],card)}</div>`:""}
      ${!r?`<div class="deck-estimate" hidden><span>Estimated · ${card.landing?"Height above field":"Altitude"} &amp; speed</span>
        <div data-meter="alt"><b></b><i></i></div><div data-meter="speed"><b></b><i></i></div></div>`:""}
      ${!r && !card.minimalDeck?`<button class="deck-mode" data-action="auto-cinema" aria-pressed="${!!card.autoCinema}" title="Show the illustrated final below the radar">Auto cinema · ${card.autoCinema?"On":"Off"}</button>`:""}
      ${!r && card.landing && (card.minimalDeck?card.autoCinema && Date.now()<card.landing.start+card.landing.duration:!card.landing.active)?`<div class="automatic-final">${rollStrip([{...card.landing.leg,kind:"Estimated final"}],card)}</div>`:""}
      ${card.minimalDeck?landingStatus(card):landingPanel(card)}${card.minimalDeck && !fix.uncertain?approachDisplay(card,fix):gauges(card,fix)}
      ${card.minimalDeck?"":`${deckPath(card,fix)}${threshold(card,fix)}${airportProgress(card,fix)}
      <div class="deck-tools">${estimateControl(card,true)}${autoReplay(card)}${saveRecorded(card)}${trackTools(card)}</div>
      ${section(card,"secondary","Secondary instruments",identification(fix,card.session.registration)+provenance(card,points)+contactNote(card,fix)+
        observation(points)+summary(card,points)+weatherInstruments(card,fix,points))}${section(card,"charts","Charts",graphs(card))}
      ${section(card,"progress","Track statistics",progress(points))}`}
    </div>
  </div>`;
}

export function compactFollow(card, p) {
  if (card.session.airport) return airportPanel(card,true);
  const r = card.replay;
  const points = r ? r.points.slice(0,r.index+1) : card.session.points;
  const fix = r ? r.points[r.index] : card.session.points.at(-1);
  const age = `<span data-age="${fix.time}">${ageLabel(fix.time)}</span>`;
  if (card.cockpit) return cockpitView(card,p,points,fix,age);
  return `<div class="scope-info compact-follow">
    <div class="follow-heading"><b>${esc(fix.name || card.session.name)}</b>
    ${r ? `<strong class="amber" ${r.journey?"data-journey-clock":""}>${r.points.length===1?"Recorded position":"Replay"} · ${clock(fix.time,true)} SAST</strong>` : signalLabel(card) + (card.lost ? " · Last known " : " · Observed ") + age}</div>
    <small>${esc(phaseText(card,p))}</small>
    ${identification(fix,card.session.registration)}${strip(card,points)}${provenance(card,points)}${contactNote(card,fix)}
    ${r ? "" : `<small data-countdown>${signal(card)[2].replace("Next in","Radar in")}</small>${projectionLabel(card,points)}`}
    ${!r && card.boost && !card.lost?`<small class="early-clock" data-boost-state>${esc(card.boost.status||"Checking free quota…")}</small>`:""}
    ${timeline(card,true)}${saveRecorded(card)}
    ${landingPanel(card)}${card.lost && !card.instruments?summary(card,points):""}
    ${cockpitButton(card)}
    <button class="instrument-toggle" data-action="instruments" aria-expanded="${!!card.instruments}">${card.instruments ? "Hide instruments" : "Show instruments"}</button>
    ${card.instruments ? `<div class="instrument-body"><small>${esc([modelName(fix.type) || fix.type,card.session.registration].filter(Boolean).join(" · "))}</small>${gauges(card,fix)}${airportProgress(card,fix)}${threshold(card,fix)}
      ${trackTools(card)}${observation(points)}${autoReplay(card)}${section(card,"charts","Charts",graphs(card))}${summary(card,points)}${estimateControl(card,true)}${weatherInstruments(card,fix,points)}${section(card,"progress","Track statistics",progress(points))}</div>` : ""}
  </div>`;
}

export function followPanel(card, p, home) {
  const s = card.session;
  if (!s) return "";
  if (s.airport) return airportPanel(card,false);
  const r = card.replay;
  const points = r ? r.points.slice(0,r.index+1) : s.points, last = points.at(-1);
  const current = !r && !card.lost;
  const aircraft = current ? p : last;
  const type = current ? p.aircraft_type : last.type;
  const identity = [aircraft.airline, modelName(type) || type, s.registration].filter(Boolean).join(" · ");
  const note = last.uncertain ? "Uncertain reading omitted" : last.gap ? "Change unavailable across gap" :
    card.lost && !r ? "Last received report" : points.length > 1 ? "Chart change over "+elapsedTime(points.at(-2).time,last.time) : r ? "First recorded position" : "";

  const bearing = current && fromHome(p,home);
  const start = Number.isFinite(s.started) ? s.started : points[0].time;
  const duration = r ? elapsedTime(points[0].time, last.time) :
    `<span data-duration-start="${start}">${elapsedTime(start, Date.now())}</span>`;
  const metric = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`;
  const header = `<section class="tracker" aria-label="Aircraft tracking">
    <div class="track-row">
      <b>${esc(last.name || s.name)} ${r ? `<span class="amber">${r.points.length===1 ? "Recorded position" : `Replay · ${r.index+1}/${r.points.length}`}</span>` : signalLabel(card)}</b>
      ${r?"":`<button data-action="mini" aria-pressed="${!!card.mini}">Mini panel</button>`}
      ${s.archived ? "" : `<button data-action="auto" aria-pressed="${s.auto === true}" ${card.lost || r ? "disabled" : ""}>Auto zoom</button>`}
      ${s.archived ? '<span class="archive-label">History</span>' : '<button data-action="stop-follow">Stop</button>'}
    </div>
    ${card.lost && !r?`<button class="instrument-toggle" data-action="lost-panel" aria-expanded="${!card.lostCollapsed}">${card.lostCollapsed?"Show":"Hide"} last report</button>`:""}
  `;
  if (card.lost && !r && card.lostCollapsed) {
    return header + `<small>Last known · <span data-age="${last.time}">${ageLabel(last.time)}</span> · ${esc(signal(card)[2])}</small></section>`;
  }
  return header + `
    <div class="tracking-tools">${cockpitButton(card)}<button class="instrument-toggle" data-action="focus-follow" aria-pressed="${card.hasAttribute("focus-follow")}">${card.hasAttribute("focus-follow")?"Show flight board":"Focus on Follow"}</button>${estimateControl(card)}</div>
    ${modelPreview(last,"",true)}${identity ? `<small class="airframe">${esc(identity)}</small>` : ""}${identification(last,s.registration)}
    <div class="track-meta"><strong>${esc(phaseText(card,p))}</strong>
      <small>${r?"Recorded span":"Following for"} ${duration} · ${points.length} report${points.length === 1 ? "" : "s"}</small></div>
    ${last.runway_hint||last.maneuver?`<small class="amber">${esc([last.runway_hint && "Estimated RWY "+last.runway_hint,last.maneuver].filter(Boolean).join(" · "))}</small>`:""}
    ${provenance(card,points)}${contactNote(card,last)}${saveRecorded(card)}
    ${landingPanel(card)}
    ${last.ground?strip(card,points):`<div class="instruments">
      ${metric("Altitude",last.ground?"Ground":num(last.alt," ft"))}
      ${metric("Ground speed",num(last.speed," kt"))}
      ${metric("Track",trackKnown(last.track)?`<i class="track-arrow" style="transform:rotate(${last.track}deg)">↑</i> ${course(last)}`:"—")}
      ${metric("Instant vertical speed",(Number.isFinite(last.vertical)?last.vertical>0?"↗ ":last.vertical<0?"↘ ":"":"")+num(last.vertical," ft/min"))}
    </div>`}
    ${bearing ? `<small>From home · ${esc(bearing)}</small>` : ""}
    ${gauges(card,last)}${threshold(card,last)}${airportProgress(card,last)}${weatherInstruments(card,last,points)}
    <div class="track-meta timing">
      <small>${r ? "Recorded" : card.lost ? "Last known" : "Observed"} · ${r ? clock(last.time,true) + " SAST" : `<span data-age="${last.time}">${ageLabel(last.time)}</span>`}</small>
      ${r ? `<small>${card.online ? "List shows live data" : "Radar offline"}</small>` : `<small data-refresh>${signal(card)[2].replace("Next in","Radar in")}</small>`}
    </div>

    ${section(card,"charts","Charts",graphs(card))}
    ${summary(card,points)}
    ${note && (!last.ground || card.lost || last.gap || last.uncertain)?`<small>${note}</small>`:""}
    ${section(card,"progress","Track statistics",progress(points)+observation(points))}
    ${projectionLabel(card,points)}${autoReplay(card)}${trackTools(card)}

  </section>`;
}

export function predictionNote(end, turn = false) {
  const left = Math.ceil((end - Date.now()) / 1000);
  return left > 0 ? "Position dot · Prediction expires in " + left + "s" + (turn ? " · Turn detected" : "") :
    "Position dot · Prediction expired after "+(turn?30:60)+"s · Last report shown";
}

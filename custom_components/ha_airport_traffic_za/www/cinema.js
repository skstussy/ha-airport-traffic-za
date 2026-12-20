import { aircraftIcon, identityCheck } from "./tracking.js";

// Locally drawn colour bands, selected only by an identified operator.
const colours=new Map([
  ["flysafair",["#1973bf","#eb1770"]],["south african airways",["#07559e","#159a6b"]],
  ["airlink",["#13345d","#c89152"]],["lift",["#252433","#ffcf2d"]],
  ["emirates",["#c52342","#20905c"]],["qatar airways",["#76213f","#b6becc"]],
  ["british airways",["#182e68","#d82646"]],["klm",["#10a7e1","#15395e"]],
  ["ethiopian airlines",["#279343","#efb715"]],["turkish airlines",["#bc1034","#eee"]],
  ["delta air lines",["#172f69","#dc153e"]],["lufthansa",["#152b52","#ffc500"]],
  ["virgin atlantic",["#c31343","#753167"]],["kenya airways",["#be183c","#199151"]]
]);

export function livery(name) {
  return colours.get(String(name||"").trim().toLowerCase()) || ["#16788d","#ffbc70"];
}

// Stylised engine voices. Pitch and filter pairs approximate families,
// without downloading samples or claiming to identify the fitted engine.
export function engineVoice(p) {
  const type=identityCheck(p).type;
  const family=aircraftIcon(type)[0];
  if (/prop|Light|Helicopter/i.test(family)) return [51,355,"triangle",false];
  if (["Wide-body","Freighter"].includes(family)) return [60,750,"sine",true];
  if (/^E[1279]/.test(type)) return [111,1280,"sine",true];
  if (/^A3/.test(type)) return [86,1020,"sine",true];
  if (/^B7/.test(type)) return [76,920,"sine",true];
  return [92,850,"sine",family==="Business jet"];
}

// Local Web Audio only. Created from the replay button's user gesture.
// Keep the envelopes tied to clip progress, including pause and slow motion.
export function muteReplay(card) {
  const bus=card.replaySound;
  if (!bus) return;
  card.replaySound=null;
  bus.ctx.close().catch(()=>{});
}

export function toggleSound(card) {
  if (card.replaySound) return muteReplay(card);
  const replay=card.replay;
  let ctx;
  const fail=()=>{
    if (ctx && card.replaySound?.ctx!==ctx) {ctx.close().catch(()=>{});return;}
    muteReplay(card);
    replay.notice="Audio unavailable in this browser";
  };
  try {
    ctx=new AudioContext();
    const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    const src=ctx.createBufferSource();
    src.buffer=noise;
    src.loop=true;
    const rumble=ctx.createBiquadFilter(), fan=ctx.createOscillator();
    const gain=()=>{const g=ctx.createGain();g.gain.value=0;g.connect(ctx.destination);return g;};
    const engine=gain(),tone=gain(),wheels=gain();
    const burst=ctx.createBiquadFilter();
    burst.type="bandpass";
    burst.frequency.value=1200;
    src.connect(burst).connect(wheels);
    src.connect(rumble).connect(engine);
    fan.connect(tone);
    fan.start();
    src.start();
    card.replaySound={ctx,fan,engine,tone,wheels,rumble,replay};
    ctx.resume().catch(()=>{if (card.replaySound?.ctx===ctx) {fail();card.render();}});
  } catch {
    if (ctx && !card.replaySound) ctx.close().catch(()=>{});
    muteReplay(card);
    replay.notice="Audio unavailable in this browser";
  }
}

export function mixReplay(card,t) {
  const bus=card.replaySound;
  if (!bus) return;
  const r=card.replay;
  if (r!==bus.replay || !r?.queue || !card.isConnected) return muteReplay(card);
  const {ctx,engine,fan,tone,wheels,rumble}=bus;
  const play=r.playing && !document.hidden && !card.offscreen && t!=null && t<1;
  const {p,takeoff:out}=r.queue[r.cursor];
  const [pitch,filter,wave,jet]=engineVoice(p);
  if (fan.type!==wave) fan.type=wave;
  const reverse=play && jet && !out && t>.53?Math.sin(Math.min(1,(t-.53)/.34)*Math.PI):0;
  const power=play?(out ? .28+.72*Math.sin(Math.PI*.83*t):.25+.43*(1-t)+.32*Math.exp(-100*(t-.62)**2)):0;
  const set=(param,x)=>{
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(x,ctx.currentTime,.035);
    // A backgrounded tab may stop drawing before the next animation frame.
    if (param===engine.gain || param===tone.gain || param===wheels.gain)
      param.setTargetAtTime(0,ctx.currentTime+.15,.04);
  };
  set(rumble.frequency,160+power*filter+reverse*820);
  set(fan.frequency,pitch*(1+power*2.3));
  set(engine.gain,power*.22+reverse*.095);
  set(tone.gain,power*.019);
  set(wheels.gain,play && !out ? .25*Math.exp(-1100*(t-.514)**2):0);
}

// The camera follows the same keyframes as the aircraft, so pausing or
// dragging the timeline also freezes the scenery, precipitation and engines.
export function animateScenery(el,steps,opts) {
  el.querySelector(".side-track")?.animate(steps.map(([offset,x])=>({
    offset,transform:"translateX("+(160-x)*.87+"px)"
  })),opts);
  if (el.querySelector(".side-track")) el.querySelector(".terminal")?.animate(steps.map(([offset,x])=>({
    offset,transform:"translateX("+(160-x)*.25+"px)"
  })),opts);
  const exhaust=el.querySelector(".engine-wake");
  if (exhaust) exhaust.animate(steps.map(([offset])=>({
    offset,opacity:el.dataset.roll==="out"?.12+.6*Math.sin(offset*Math.PI):.15,
    transform:"scaleX("+(.45+.53*Math.sin(offset*Math.PI))+")"
  })),opts);
  el.querySelector(".strip-rain")?.animate([{transform:"translate(0,0)"},{transform:"translate(-32px,64px)"}],
    {...opts,duration:opts.duration/14,iterations:14});
  el.querySelector(".approach-lights")?.animate([{strokeDashoffset:"22"},{strokeDashoffset:"0"}],
    {...opts,duration:opts.duration/10,iterations:10});
  el.querySelector(".runway-glow")?.animate(steps.map(([offset,x,y])=>({
    offset,transform:`translate(${x+31}px,52px) scaleX(${1+(43-y)/24})`,opacity:.56*(y/43)**3
  })),opts);
  if (el.dataset.roll==="in") el.querySelector(".reverse-jet")?.animate(
    [[0,0],[.53,0],[.59,1],[.7,.9],[.87,0],[1,0]].map(([offset,v])=>({
      offset,opacity:v,transform:"scaleX("+v+")"
    })),opts);
  const rotor=el.querySelector(".spinner");
  if (rotor) {
    rotor.style.transformOrigin="center";
    rotor.style.transformBox="fill-box";
    rotor.animate([{transform:"scaleY(1)"},{transform:"scaleY(.15)"},{transform:"scaleY(1)"}],
      {...opts,duration:opts.duration/42,iterations:42});
  }
  const gear=el.querySelector(".suspension");
  if (gear && el.dataset.roll==="in") gear.animate([[0,0],[.475,0],[.515,-1.2],[.55,-.35],[.6,-.6],[.72,0],[1,0]]
    .map(([offset,y])=>({offset,transform:"translateY("+y+"px)"})),opts);
}

// A distant terminal and near-field markers move at different speeds.
export function scenery(night) {
  const lamps=night?"#ffd691":"#b5d6e4";
  return `<g class="terminal" fill="${night?"#152741":"#516e83"}" stroke="#b3d5e2" stroke-width=".35">
    <path d="M-80 44v-9h21v-3h37v12M24 44v-7h16l8 -5h39l6 4h14v8M184 44V19h5v25M180 19l-3 -7h19l-3 7ZM186 12V5M219 44V33l25 -6 24 6v11M310 44V32h56v12H410V34H450V44"/>
    <path d="M28 39H104M50 35H83M222 36H264M314 36H361M415 38H446M-76 39H-29" stroke="${lamps}" stroke-width="1.6" stroke-dasharray="3 2"/>
    <path d="M180 14H193" stroke="${lamps}" stroke-width="2"/><circle cx="186" cy="5" r=".9" fill="#ff5b50"/>
  </g>`;
}

export function runwayScene(m) {
  const w=m.station||m.p.station,age=m.p.time-Date.parse(w?.observed);
  const wx=age>=0 && age<=5400000 && Array.isArray(w.phenomena)?w.phenomena:[];
  const rain=wx.some(code=>["rain","drizzle"].includes(code));
  const mist=wx.some(code=>["fog","mist"].includes(code));
  const drops=rain?Array.from({length:105},(_,i)=>`M${(i*137)%370} ${(i*41)%128-65}l-1.6 3.2`).join(""):"";
  return {
    rain:rain?`<path class="strip-rain" d="${drops}" stroke="#c4e8ff" stroke-width=".55" opacity=".58"/>`:"",
    mist:mist?'<rect class="strip-mist" width="320" height="47" fill="#c8d9e7" opacity=".32"/>':"",
    wet:rain?'<path class="wet-runway" d="M6 48H314M6 54H314M6 57H314" stroke="#9ac5db" opacity=".48" stroke-dasharray="14 2 12 6"/>':""
  };
}

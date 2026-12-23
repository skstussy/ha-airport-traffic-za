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
  set(wheels.gain,play && !out && !r.queue[r.cursor].rotor ? .25*Math.exp(-1100*(t-.514)**2):0);
}

// The camera follows the same keyframes as the aircraft, so pausing or
// dragging the timeline also freezes the scenery, precipitation and engines.
export function animateScenery(el,steps,opts) {
  const out=el.dataset.roll==="out";
  for (const scene of el.querySelectorAll(".end-scene")) {
    const end=scene.querySelector(".end-aircraft"),close=scene.dataset.close==="true";
    if (el.closest("[data-broadcast=Cinema]")) scene.setAttribute("viewBox","64 0 192 64");
    // Camera at the far end for arrivals, behind the aircraft for departures.
    const frames=steps.map(([offset,x,y])=>{
      const t=Math.max(0,Math.min(1,(x-32)/(out?259:220)));
      const depth=out?t:1-t;
      const scale=(close?1.52:1.04)/(1+3.6*depth);
      const base=29+18*scale;
      const shift=el.dataset.exit==="true" && offset>.87?160*(offset-.87):0;
      const left=160+shift+(close?(out?-34:34):0);
      return {offset,left,base,scale,alt:(43-y)*.57};
    });
    end.animate(frames.map(({offset,left,base,scale,alt})=>({
      offset,transform:`translate(${left}px,${base-8*scale-alt}px) scale(${scale})`
    })),opts);
    scene.querySelector(".end-shadow").animate(frames.map(({offset,left,base,scale,alt})=>({
      offset,transform:`translate(${left+alt*.3}px,${base}px) scale(${scale})`,opacity:.64-alt*.03
    })),opts);
    end.querySelector(".end-gear")?.animate((out?[[0,1],[.64,1],[.73,.62],[.82,0],[1,0]]:
      [[0,0],[.05,.28],[.19,1],[.51,1],[.53,.84],[.62,1],[1,1]])
      .map(([offset,v])=>({offset,opacity:v,transform:"scaleY("+v+")"})),opts);
    const plume=scene.querySelector(".end-spray");
    plume?.animate(frames.map(({offset,left,base,scale})=>({offset,
      opacity:offset<.51 || offset>.87?0:.55*(.88-offset)/.37,
      transform:`translate(${left}px,${base}px) scale(${scale*(1+offset)})`})),opts);
  }
  for (const sock of el.querySelectorAll(".runway-streamer")) {
    const cycles=Math.max(1,Math.round(opts.duration/660));
    sock.animate([{transform:"rotate(-4deg)"},{transform:"rotate(6deg)"},{transform:"rotate(-4deg)"}],
      {...opts,duration:opts.duration/cycles,iterations:cycles});
  }
  for (const mist of el.querySelectorAll(".strip-mist"))
    mist.animate([{opacity:.33},{opacity:.45},{opacity:.29}],opts);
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
  for (const rain of el.querySelectorAll(".strip-rain")) rain.animate([{transform:"translate(0,0)"},{transform:"translate(-32px,64px)"}],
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
// Stylised regional skylines, independent of the radar geography.
const profiles={
  FACT:["table",3,7],FAOR:["city",5,10],FALE:["coast",4,9],FALA:["ridge",3,6],
  FABL:["plain",2,4],FAPE:["coast",3,7],FAEL:["coast",2,6],FAGG:["peaks",2,5],
  FAKN:["bush",4,5],FAKM:["plain",2,3],FAPM:["ridge",2,4],FAPP:["plain",3,4],
  FAUP:["plain",3,3],FARB:["coast",2,4],FASZ:["bush",2,2],FAHT:["peaks",2,3],
  FAMG:["coast",1,3],FAMM:["plain",2,5],FAMU:["bush",1,3],FAPH:["bush",2,4],
  FASS:["ridge",1,3],FAUT:["ridge",2,5]
};
export function scenery(night,icao,setting="Airport") {
  const distance=`<g class="high-clouds" fill="${night?"#9da9c8":"#fff5df"}" opacity="${night?.15:.42}">
    ${[0,1,2,3,4,5,6,7].map(i=>`<path transform="translate(${i*68-98} ${6+i*7%13}) scale(${1+i%3*.28})" d="M-24 1Q-20 -1 -11 0Q-7 -4 -4 -2Q1 -8 7 -2Q13 -4 16 0L29 1Z"/>`).join("")}
    </g><path d="M-100 40L-42 21L18 33L56 15L80 24L128 19L183 33L210 18L230 24L292 13L346 31L390 23L430 42Z" fill="${night?"#2d405b":"#90a7b2"}" opacity=".54"/>`;
  if (setting!=="Airport") {
    const far=night?"#182e49":"#60869a",near=night?"#112339":"#38576c";
    const city=()=>Array.from({length:72},(_,i)=>{
      const h=5+(i*17%11)+(i%7===1?6:0);
      return `<g transform="translate(${i*7.5-105} ${44-h})"><rect width="7.2" height="${h}" fill="${i%3?near:far}"/>
        <path d="M1 2H6M1 4H6" stroke="${night?"#ffcf81":"#a8c4d0"}" stroke-dasharray="1 1" stroke-width=".8"/></g>`;
    });
    const coast=setting==="Coastal";
    return `${distance}<g data-setting="${setting}">
      <path fill="${far}" d="M-110 36Q-52 22 0 34T55 33T110 30T165 29T240 31T320 30T430 32V45H-110Z"/>
      ${setting==="Urban"?city().join("")+`<path fill="${near}" d="M78 43V20H83V16H84V20H89V43M201 43V24L214 17V43M275 43V22H286V43"/><path d="M80 22V38M204 25V40M211 23V40M278 24V39" stroke="${night?"#ffd390":"#95b7ce"}" stroke-width="2" stroke-dasharray="1 2"/>`:setting==="Mountain"?`<path fill="${far}" d="M-110 38L-62 19L0 34L48 12L62 19L73 15L94 27L131 9L150 23L174 14L190 23L227 13L240 26L270 15L320 32L366 14L430 33V45H-110Z"/>
        <path fill="${near}" d="M-110 36L-20 25L0 39L42 23L80 37L118 24L157 37L196 27L225 34L248 23L279 32L303 24L320 34L390 22L430 36V45H-110Z"/>`:
      coast?`<path d="M-110 33L-30 25L12 32L58 29L99 35H-110ZM223 35L264 29L298 32L331 23L383 31L430 26V35Z" fill="${near}"/>
        <path fill="${night?"#134566":"#327f9b"}" d="M-100 34H420V45H-100Z"/>
        <path d="M-100 36H420M-100 40H420M-100 43H420" fill="none" stroke="#a8dbe6" opacity=".6" stroke-width=".5" stroke-dasharray="7 19 3 8 12 6"/>
        <path d="M109 40h17l-3 2h-10ZM113 37h9v3h-9ZM116 35h2v2h-2ZM63 39h8l-2 1h-4ZM67 32v6h-4ZM161 37h6l-2 1h-3ZM247 39h8l-2 1h-4ZM251 32v6h-4Z" fill="#e3edf1"/>`:
        `<path d="M-110 38Q-48 28 0 40T91 40T162 38T255 38T320 36T430 38V45H-110Z" fill="${near}"/>`}
    </g>`;
  }
  const [region,bays,h]=profiles[icao]||["plain",2,4];
  const ridge={
    table:"0 37 36 27 51 15 66 29 81 23 89 10 98 11 135 10 146 23 155 19 164 11 180 27 209 36 257 29 320 40",
    peaks:"0 32 18 22 41 28 72 11 94 21 103 18 132 33 169 21 192 27 226 13 239 21 257 16 307 33 320 28",
    ridge:"0 33 29 23 48 27 74 19 135 35 190 25 221 31 269 18 312 31 320 30"
  }[region]||"0 37 42 32 96 36 129 30 209 36 268 31 320 36";
  const windows=Array.from({length:bays},(_,i)=>`<g transform="translate(${112+i*12} ${43-h})">
    <path d="M0 0l6 -3 6 3v${h}H0Z"/><path d="M1 2H11" stroke="${night?"#ffcb81":"#b8d7f4"}" stroke-dasharray="2 1" stroke-width="1.3"/></g>`).join("");
  const skyline=`<g class="local-skyline" data-region="${region}" fill="${night?"#102137":"#415e73"}">
    <polygon points="-110 44 -110 35 -42 27 ${ridge} 365 30 430 36 430 44" opacity=".78"/>
    ${region==="coast"?'<path d="M-110 32H430V41H-110Z" fill="#58bbcb" opacity=".45"/><path d="M0 35h320" stroke="#abd5eb" stroke-dasharray="3 9 16 25"/>':""}
    ${region==="city"?'<path d="M70 40V26h11v6h8V21h7v-7h1v7h4v12h8V19h10v8h7v-3h6v16ZM233 40V22h7v5h10v-8h4v11h16v10Z"/><path d="M72 31h45m116 -1h37" stroke="#ffc680" stroke-dasharray="2 3"/>':""}
    ${region==="bush"?'<path d="M14 43v-9q-24 -2 0 -8q24 4 2 8v9M275 43V32q-22 -4 1 -9q25 7 2 9v11"/>':""}
  </g>`;
  const lamps=night?"#ffd691":"#b5d6e4";
  return `${distance}${skyline}<g class="terminal" fill="${night?"#152741":"#516e83"}" stroke="#b3d5e2" stroke-width=".35">
    ${windows}
    ${Array.from({length:bays},(_,i)=>`<g transform="translate(${113+i*12} 40)">
      <path d="M0 0l-4 2v2h-1v-3l5 -3Z" fill="${night?"#334867":"#91afc3"}"/><path d="M-4 2v2" stroke="${lamps}"/></g>`).join("")}
    <path d="M-80 44v-9h21v-3h37v12M24 44v-7h16l8 -5h39l6 4h14v8M184 44V19h5v25M180 19l-3 -7h19l-3 7ZM186 12V5M219 44V33l25 -6 24 6v11M310 44V32h56v12H410V34H450V44"/>
    <path d="M28 39H104M50 35H83M222 36H264M314 36H361M415 38H446M-76 39H-29" stroke="${lamps}" stroke-width="1.6" stroke-dasharray="3 2"/>
    <path d="M178 12H195L193 18H180Z" fill="${night?"#243855":"#2f6171"}"/>
    <path d="M181 12l1 6m3 -6v6m4 -6v6m3 -6l-1 6M178 19h17M185 23v17" stroke="#c1dbe7" stroke-width=".5"/>
    <path d="M222 39h42m-211 -1h29" stroke="${lamps}" stroke-width="1.4" stroke-dasharray="1 1.6"/>
    <path d="M180 14H193" stroke="${lamps}" stroke-width="2"/><circle cx="186" cy="5" r=".9" fill="#ff5b50"/>
  </g>`;
}

export function runwayEnd(m,sky,scene,close,icao,night,cinema=false) {
  const [base,accent]=livery(m.p.airline);
  const type=identityCheck(m.p).type,family=aircraftIcon(type)[0];
  const rotor=family==="Helicopter";
  const regional=/^E(1|2|7|9)/.test(type);
  const span=regional?25:family==="Wide-body" || family==="Freighter"?37:/Light|prop/.test(family)?21:29;
  const jet=!rotor && !/Light|prop/.test(family);
  const engines=jet?(/^(A34.|A388|B74.)$/.test(type)?[11,21]:regional?[8]:[10]):[];
  const axis=close?`translate(${m.takeoff?-34:34} 0)`:"";
  const focus=close?(m.takeoff?-34:34):0;
  const frame=cinema?`${70+focus} 0 180 64`:"0 0 320 64";
  return `<svg class="end-scene" data-close="${close}" viewBox="${frame}" role="img" aria-label="Illustrated ${close?"approach":"runway end"} view"><svg width="320" height="64" overflow="hidden">
    ${sky}<g transform="scale(1 .69)">${scenery(night,icao)}</g><path d="M0 27l32 -6 36 4 28 -5 49 8 58 -7 37 4 40 -7 40 7V64H0Z" fill="#274554"/>
    <path d="M0 32H320" stroke="#ffda9d" stroke-dasharray="1 6"/>
    <g transform="${axis}">
    <path d="M154 29H166L249 65H71Z" fill="#414e62" stroke="#eaf3ff" stroke-width=".7"/>
    <path d="M154 29L71 65M166 29L249 65" stroke="#ffeaac" stroke-width="2" stroke-dasharray="1 7"/>
    <path d="M160 30V65" stroke="white" stroke-width="1.3" stroke-dasharray="1 2 2 3 3 4 5 6 9"/>
    <path d="M117 52l-8 9m19 -9 -6 9m17 -9 -4 9m68 -9 8 9m-19 -9 6 9m-17 -9 4 9" stroke="white" stroke-width="5"/>
    <path d="M144 41l-5 5m37 -5 5 5M150 36l-2 3m22 -3 2 3" stroke="white" stroke-width="2"/>
    </g>${scene.endSock}
    ${!m.takeoff && !rotor?'<path class="end-spray" d="M-3 0Q-26 -10 -21 -2L-7 0M3 0Q26 -10 21 -2L7 0" fill="#e5f4ff" opacity="0"/>':""}
    <ellipse class="end-shadow" rx="25" ry="2" fill="#06142b"/>
    <g class="end-aircraft" transform="translate(160 37)" stroke="#1b3756" stroke-width=".65">
      <g class="end-gear" stroke="#cfdeef"><path d="M-6 1V7M6 1V7M0 1V7" stroke-width="1.4"/>
        <path d="M-6 5V8M6 5V8M0 6V8" stroke="#061324" stroke-width="2"/></g>
      ${rotor?'<path d="M-23 -8H23M0 -8V0" stroke="#e7f7ff" stroke-width="1.3"/>':
      `<path d="M-11 -5L0 -4 11 -5 0 -2Z" fill="${base}"/>
      <path d="M-1 0V-12H1V0" fill="${accent}"/>
      ${[-1,1].map(dir=>`<g transform="scale(${dir} 1)">
        <path d="M0 0L${span} -3v-2l1 3L3 3Z" fill="#dce9f9"/>
        <circle cx="${span}" cy="-3" r="1" fill="${(dir===1)===!!m.takeoff?"#50ffad":"#ff7070"}"/>
        ${/prop/.test(family)?'<circle cx="9" r="6" fill="#d9efff" opacity=".24"/><circle cx="9" r="1.6" fill="#223247"/><path d="M9 -6V6M3 0H15" stroke="#d4eaff"/>':""}
        ${engines.map(x=>`<circle cx="${x}" cy="2" r="${regional?2:span>30?3.1:2.4}" stroke="#e9f2ff" stroke-width="1" fill="#142439"/>`).join("")}
      </g>`).join("")}`}
      <circle r="5" fill="#e6f5ff"/><path d="M-4 -2Q0 -5 4 -2L3 0H-3Z" fill="${m.takeoff?base:"#13293d"}"/>
      <path d="M-4 2H4" stroke="${accent}" stroke-width="1.4"/>
    </g>${scene.mist}${scene.rain}</svg></svg>`;
}

export function runwayScene(m,heading) {
  const w=m.station||m.p.station,age=(m.source?.time??m.p.time)-Date.parse(w?.observed);
  const wx=age>=0 && age<=5400000 && Array.isArray(w.phenomena)?w.phenomena:[];
  const fresh=age>=0 && age<=5400000;
  const cover=fresh?String(w.sky||"").toUpperCase():"";
  const clouds=/(OVC|OVERCAST)/.test(cover)?1:/(BKN|BROKEN)/.test(cover)?.74:/SCT|SCATTERED/.test(cover)?.45:/FEW/.test(cover)?.24:0;
  const sock=end=>{
    if (!fresh || !Number.isFinite(heading) || !Number.isFinite(w.wind) || w.wind<0 || w.wind>360 ||
        !Number.isFinite(w.speed_kt) || w.speed_kt<0) return "";
    const rad=(w.wind+180-heading)*Math.PI/180;
    const component=end?Math.sin(rad)*(m.takeoff?1:-1):Math.cos(rad);
    const reach=Math.min(1,w.speed_kt/15);
    const x=component*reach*14,y=11-9*reach;
    return `<g class="runway-sock" transform="translate(${end?95:212} ${end?27:30})">
      <title>Wind from ${w.wind}° · ${w.speed_kt} kt</title>
      <path d="M0 0V15" stroke="#e7eef6" stroke-width=".9"/>
      <g transform="rotate(${Math.atan2(y,x)*180/Math.PI}) scale(${Math.hypot(x,y)/14} 1)">
        <g class="${reach?"runway-streamer":"calm"}">
          <path d="M0 -2.2L14 -1V1L0 2.2Z" fill="#ff6533" stroke="#542d22" stroke-width=".35"/>
          <path d="M4 -1.8V1.8M10 -1.3V1.3" stroke="#fff" stroke-width="2.6"/>
        </g></g></g>`;
  };
  const rain=wx.some(code=>["rain","drizzle"].includes(code));
  const mist=wx.some(code=>["fog","mist"].includes(code));
  const drops=rain?Array.from({length:105},(_,i)=>`M${(i*137)%370} ${(i*41)%128-65}l-1.6 3.2`).join(""):"";
  return {
    sock:sock(false),endSock:sock(true),
    clouds:clouds?`<g fill="#c0cbd9" opacity="${.22+.42*clouds}">
      ${Array.from({length:Math.ceil(10*clouds)},(_,i)=>`<path transform="translate(${(i*131)%338-26} ${(i*7)%12})" d="M0 6Q7 -1 15 2Q25 -6 36 1Q47 -1 55 6Z"/>`).join("")}
      <rect width="320" height="42" fill="#677d91" opacity="${clouds*.5}"/></g>`:"",
    rain:rain?`<path class="strip-rain" d="${drops}" stroke="#c4e8ff" stroke-width=".55" opacity=".58"/>`:"",
    mist:mist?'<rect class="strip-mist" width="320" height="64" fill="#c8d9e7" opacity=".32"/>':"",
    wet:rain?'<path class="wet-runway" d="M6 48H314M6 54H314M6 57H314" stroke="#9ac5db" opacity=".48" stroke-dasharray="14 2 12 6"/>':""
  };
}

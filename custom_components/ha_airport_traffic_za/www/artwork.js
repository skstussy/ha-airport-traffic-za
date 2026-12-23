// Artwork is presentation only. Never infer a registration or update a fix.
import { portraits } from "./portraits.js";
import { referenceLength } from "./reference.js";
import { identityCheck } from "./tracking.js";

const sheets={wide:4,classic:4,heavy:3,cargo:3,regional:3,rotors:4,twins:3,props:4,
  utility:3,light:4,piston:4,business:3,military:3};
export function portrait(code) {
  if (!Object.hasOwn(portraits,code)) return null;
  const [file,x,y,width,height,w,h]=portraits[code];
  const rows=sheets[file]||1;
  return {src:new URL("airframes/"+file+".webp",import.meta.url).href,
    row:Math.floor((y+height/2)*rows/h)/rows,rows,x,y,width,height,w,h};
}

export function thumbnail(code) {
  const art=portrait(code);
  if (!art) return "";
  return `<svg class="model-thumb" aria-hidden="true" viewBox="${art.x} ${art.y} ${art.width} ${art.height}" overflow="hidden">
    <image href="${art.src}" width="${art.w}" height="${art.h}"/></svg>`;
}

// Use lazy cropped sheets in long lists. Retain the live marker for unknown types.
export function modelPreview(p,icon="",large=false) {
  if (!p || p.uncertain) return icon;
  const code=identityCheck(p).type, art=portrait(code);
  if (!art) return icon;
  if (large) return thumbnail(code)||icon;
  return `<span class="list-photo" aria-hidden="true"><span style="aspect-ratio:${art.width}/${art.height}">
    <img loading="lazy" decoding="async" alt="" src="${art.src}" style="width:${100*art.w/art.width}%;left:${-100*art.x/art.width}%;top:${-100*art.y/art.height}%"></span></span>`;
}

// Range compression keeps a trainer legible alongside a wide-body on phones.
// The local y=7 baseline is shared with the wheels and skids of the classic view.
const widths={"Wide-body":56,Freighter:54,"Military transport":54,Helicopter:47,
  "Light aircraft":30,"Business jet":39,"Twin turboprop":40,Turboprop:32};
const fixed=new Set("C150 C152 C172 C177 C182 C206 C207 C208 KODI PC6T C408 DHC6 PA18 PA22 PA28 P28A PA32 C180 C185 SR20 SR22 SLG2 SLG4 SLH4 RV3 RV4 RV6 RV7 RV8 RV9 RV10 RV12 RV14 DA20 DA40 DV20 JABI JAB2 JAB4 SVNH".split(" "));
const props=new Set("C130 C30J A400".split(" "));

// Main hub x/y, tail hub x/y and blade clearance as percentages of the
// visible profile, measured on each illustration. Keep the fin in the cut.
const hubs={
  A109:[61,12,7,44,17], A139:[62,10,6,21,30], A169:[59,13,7,26,16],
  AS50:[62,6,10,46,15], AS55:[64,8,9,48,12], B06:[61,6,5,49,12],
  B206:[60,6,7,44,10], B407:[62,7,10,43,12], B412:[62,11,5,30,16],
  B429:[60,9,9,50,13], B505:[60,5,9,47,10], EC20:[63,6,10,49,10],
  EC30:[60,6,9,51,14], EC35:[61,11,9,48,29], EC45:[61,9,8,50,13],
  H125:[60,6,9,46,10], H145:[59,9,9,49,12], R22:[63,5,5,45,9],
  R44:[59,7,8,46,16], R66:[61,4,7,42,12], S76:[60,15,7,22,25],
  S92:[61,22,7,27,26], UH1:[61,10,6,27,17], UH1H:[62,14,5,28,18]
};

export function filmModel(card,p,family) {
  const mode=card?.appearance?.artwork||"auto";
  const code=identityCheck(p).type,art=portrait(code);
  if (!art || mode==="classic" || p.uncertain || (mode==="auto" && card?.motion?.matches)) return "";
  const heli=family==="Helicopter",prop=/Light aircraft|prop/.test(family)||props.has(code);
  const length=referenceLength(code);
  const nominal=length && !heli?26+length*.48:widths[family]||46;
  const w=Math.min(nominal,22*art.width/art.height),h=w*art.height/art.width;
  const left=heli?-.61*w:-w/2;
  const gearFixed=fixed.has(code)||heli;
  const wheels=!gearFixed && (art.rows>1 || code==="B738" || code==="A320");
  const bottom=gearFixed||wheels?7:4;
  const top=bottom-h,tail=left+w*.06,nose=left+w*.91;
  const [mx,my,tx,ty,trim]=hubs[code]||[60,8,7,44,13];
  const disk=top+h*my/100,hub=left+w*mx/100;
  const tailX=left+w*tx/100,tailY=top+h*ty/100;
  const radius=w*Math.min(mx/100,1-mx/100)*1.04;
  const count=/^(A139|S92)$/.test(code)?5:/^(AS50|AS55|H125|EC20|EC30)$/.test(code)?3:
    /^(R22|R44|R66|B06|B206|B505|UH1|UH1H)$/.test(code)?2:4;
  const twin=family==="Twin turboprop" || /^(BE5.|C3..|C4..|PA34|PA44|DA42|DA62)$/.test(code) || props.has(code);
  const propX=left+w*(twin?.72:.963);
  // A separate undercarriage for clean flight profiles. On existing gear-down
  // images the wheel strip is masked progressively once clear of the runway.
  const gear=gearFixed||wheels?"":`<g class="model-gear" fill="#192737" stroke="#c8d4da" stroke-width=".5">
    ${[-w*.085,w*.35].map((x,i)=>`<g transform="translate(${x} 0)"><path d="M0 2.1V6M-1.6 3L0 5.3" stroke-width=".72"/><path d="M0 4v1" stroke="#596675" stroke-width=".94"/>
    <circle cy="6.25" r=".86" stroke-width=".16"/><circle cy="6.25" r=".28" fill="#d5e0eb" stroke="none"/>${!i && w>40?'<circle cx="-1.5" cy="6.25" r=".73"/>':""}</g>`).join("")}</g>`;
  const rotor=heli?`<g transform="translate(${hub} ${disk})">
    <path d="M0 ${h*(trim-my)/100+.8}V0" stroke="#424f59" stroke-width=".55"/>
    <g class="film-disc" transform="scale(1 .11)">
      <circle class="disc-haze" r="${radius}" fill="#c9e4fa" stroke="#dceeff" stroke-width=".6" opacity=".24"/>
      <circle r="${radius*.93}" stroke="#edfbff" stroke-dasharray="4 9" stroke-width="1.2" opacity=".24" fill="none"/>
      <g class="film-blade">${Array.from({length:count},(_,i)=>`<g transform="rotate(${360*i/count})">
        <path d="M0 0H${radius}" stroke="#384450" stroke-width="1.5"/>
        <path d="M${radius-.9} 0h.9" stroke="#ffbf62" stroke-width="1.5"/></g>`).join("")}</g>
    </g><ellipse rx=".8" ry=".35" fill="#77848b"/></g>
    <g transform="translate(${tailX} ${tailY})">
    <circle r="2.55" fill="#b0c8d4" opacity=".36"/><path class="film-tail" d="M-2.5 0H2.5M0 -2.5V2.5" stroke="#495560" stroke-width=".34"/></g>`:"";
  return `<g class="film-model" data-model="${code}" stroke="none" fill="none">
    ${gear}
    <svg class="model-body" x="${left}" y="${top}" width="${w}" height="${h}"
      viewBox="${art.x} ${art.y} ${art.width} ${art.height}" overflow="hidden">
      <image class="film-cutout" href="${art.src}" width="${art.w}" height="${art.h}"/>
    </svg>
    ${rotor}
    ${prop?`<g transform="translate(${propX} ${top+h*.55})"><ellipse rx=".8" ry="${h*.36}" fill="#eef7ff" opacity=".23"/>
      <ellipse class="film-prop" rx=".42" ry="${h*.36}" fill="#d9e7ec"/></g>`:""}
    ${!heli&&!prop?`<path class="film-flap" d="M-1 1l-6 1.25 -1.6 -.22" stroke="#a9b6bc" stroke-width=".58"/>`:""}
    <circle class="model-strobe" cx="${tail}" cy="${top+h*(heli?.29:.09)}" r=".43" fill="white"/>
    <circle cx="${heli?tail:-w*.13}" cy="${heli?top+h*.36:1}" r=".4" fill="#ff493b"/>
    <path class="model-light" d="M${nose} 2l16 3v3Z" fill="#fff4c1" opacity="0"/>
  </g>`;
}

export function animateModel(el,opts) {
  const model=el.querySelector(".film-model");
  if (!model) return;
  const image=model.querySelector(".film-cutout");
  image.style.transformBox="fill-box";
  // SVG load events can fire before a rebuilt camera is connected. Decode
  // the actual image and reveal it only for this instance of the scene.
  const ready=()=>model.classList.add("decoded");
  if (image.decode) image.decode().then(ready,()=>{});
  else {
    const probe=new Image();
    probe.onload=ready;
    probe.src=image.getAttribute("href");
  }
  const out=el.dataset.roll==="out",flight=el.classList.contains("flyby"),heli=el.dataset.rotor;
  const fx=(selector,frames,timing=opts)=>model.querySelector(selector)?.animate(frames,timing);
  const spin=(selector,turns)=>fx(selector,Array.from({length:31},(_,i)=>{
    const offset=i/30,t=heli==="in"?1-offset:offset;
    const phase=heli==="out" || heli==="in"?(t<.18?t*t/.36:t-.09)*(heli==="in"?-1:1):offset;
    return {offset,transform:"rotate("+360*turns*phase+"deg)"};
  }));
  spin(".film-blade",26);
  spin(".film-tail",62);

  const code=model.dataset.model;
  const wheels=!fixed.has(code)&&!heli&&!model.querySelector(".model-gear");

  // Clip on the raster itself. Nested SVG viewport clips use a different
  // coordinate system in Chrome, which would leave the parked blades visible.
  const art=portrait(code);
  if (heli) {
    const [mx,my,,,trim]=hubs[code]||[60,8,7,44,13];
    const at=(x,y)=>`${art.x+art.width*x/100}px ${art.y+art.height*y/100}px`;
    const edge=["A139","EC35"].includes(code)?trim:my+4;
    image.style.clipPath=`polygon(${at(0,0)},${at(11,0)},${at(11,edge)},${at(mx-8,edge)},${at(mx-7,trim)},${at(100,trim)},${at(100,100)},${at(0,100)})`;
    const spin=out?[[0,0],[.18,1],[1,1]]:heli==="in"?[[0,1],[.82,1],[1,0]]:[[0,1],[1,1]];
    fx(".film-blade",spin.map(([offset,rpm])=>({offset,opacity:1-rpm*.56})));
    fx(".disc-haze",spin.map(([offset,rpm])=>({offset,opacity:rpm*.29})));
    if (heli==="flight") fx(".film-disc",JSON.parse(el.dataset.poses).map(([offset,,,,bank])=>({
      offset,transform:`rotate(${bank*.19}deg) scaleY(${.105+Math.abs(Math.sin(bank*Math.PI/180))*.55})`
    })));
  }
  const gear=flight?[[0,0],[1,0]]:out?[[0,1],[.68,1],[.86,0],[1,0]]:[[0,0],[.19,1],[.51,1],[.54,.86],[.61,1],[1,1]];
  if (wheels) {
    const clearance=art.h-art.y-art.height;
    image.animate(gear.map(([offset,v])=>({
      offset,clipPath:`inset(0 0 ${clearance+art.height*(1-v)*.125}px 0)`
    })),opts);
  }
  fx(".model-gear",gear.map(([offset,v])=>({offset,transform:`translateY(${(1-v)*3}px) scaleY(${v})`,opacity:v})));
  fx(".model-light",flight?[{opacity:0},{opacity:0}]:out?[{opacity:.46},{offset:.61,opacity:.5},{opacity:0}]:
    [{opacity:.42},{offset:.51,opacity:.55},{opacity:.06}]);
  fx(".film-flap",(flight?[[0,0],[1,0]]:out?[[0,-10],[.67,-10],[1,0]]:[[0,0],[.35,-16],[.65,-16],[1,0]])
    .map(([offset,a])=>({offset,transform:"rotate("+a+"deg)"})));
  const cycles=Math.max(1,Math.round(opts.duration/1300));
  fx(".model-strobe",[1,.05,.05,1,.05,.05].map((opacity,i)=>({opacity,offset:[0,.055,.12,.14,.2,1][i]})),
    {...opts,iterations:cycles,duration:opts.duration/cycles});
  fx(".film-prop",[{transform:"scaleY(1)"},{transform:"scaleY(.14)"},{transform:"scaleY(1)"}],
    {...opts,iterations:55,duration:opts.duration/55});
}

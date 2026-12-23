// Ten six-second windows, preserving time order and the actual recording bounds.
export function reelWindows(film,style){
  const {start,stop}=film;
  if(stop-start<=60)return [[start,stop]];
  const score={battle:10,kill:9,missile:7,damage:6,lock:4,gun:3,scene:8};
  const bins=Array.from({length:Math.floor((stop-start)/6)},(_,i)=>({i,rank:0}));
  for(const m of film.marks){
    const b=bins[Math.min(bins.length-1,Math.max(0,Math.floor((m.t-start)/6)))];
    const bonus=style==="Squadron"&&m.i>0?14:style==="Combat"&&score[m.type]?8:0;
    b.rank=Math.max(b.rank,bonus+(score[m.type]||({bookmark:14,lift:6,near:8,land:7}[m.type]||1)))+.1;
  }
  if(style==="Best moments"){bins[0].rank+=20;bins.at(-1).rank+=20;}
  return bins.sort((a,b)=>b.rank-a.rank||a.i-b.i).slice(0,10).sort((a,b)=>a.i-b.i)
    .map(b=>b.i===bins.length-1?[stop-6,stop]:[start+6*b.i,start+6*b.i+6]);
}
export function reelView(p,view,style,at){
  const n=Math.floor(at/4);
  if(p.scene)return view;
  if(style==="Squadron"&&(p.partners.length||p.traffic?.some(q=>q.bot))&&n%2===1)return "Formation";
  if(p.fortress&&p.stage===1&&n%3===1)return "Panorama";
  if(!p.air||!["Chase","Cinematic","Fly-by","Wingtip","Dogfight","Reverse"].includes(view))return view;
  if(p.rotor&&p.agl<95&&n%2===0)return "Rescue";
  if(style==="Combat"&&n%3===1&&p.foes.some(e=>!e.shield&&!e.stealth))return "Invader POV";
  if(p.agl<140&&n%3===2)return "Ridge";
  return view;
}
export function orbitControls(dlg,select,update,freeze){
  const panel=dlg.querySelector(".orbit12"),pad=panel.querySelector("button"),zoom=panel.querySelector("input");
  let point;const pose={yaw:.7,pitch:.21,arm:1.42};
  dlg.querySelector(".photo12").onclick=()=>{
    select.value="Orbit";freeze();select.onchange();
  };
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);point=[e.clientX,e.clientY];};
  pad.onpointermove=e=>{
    if(!point||!pad.hasPointerCapture(e.pointerId))return;
    pose.yaw+=(e.clientX-point[0])*.018;
    pose.pitch=Math.max(-1.48,Math.min(1.48,pose.pitch+(e.clientY-point[1])*.014));
    point=[e.clientX,e.clientY];update();
  };
  zoom.oninput=()=>{pose.arm=Number(zoom.value);update();};
  return ()=>{panel.hidden=select.value!=="Orbit";return pose;};
}

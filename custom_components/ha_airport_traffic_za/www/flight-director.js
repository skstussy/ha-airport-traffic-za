// Pick asymmetric event windows. Merge nearby actions and keep the story chronological.
export function movieCuts13(film,style="Best moments"){
  const {start,stop}=film,limit=({"Quick":15,"Trailer":30,Combat:90,Squadron:150})[style]||60;
  if(stop-start<=limit||style==="Full mission")return [[start,stop]];
  const ranks={battle:16,scene:15,kill:14,bookmark:15,near:12,missile:10,land:8,lift:9,gate:6,gun:5,lock:4,damage:6,end:11};
  const events=film.marks.map(m=>{
    const combat=["kill","missile","damage","gun","lock"].includes(m.type);
    return {...m,rank:(ranks[m.type]||1)+(style==="Combat"&&combat?13:style==="Squadron"&&m.i>0?14:0)};
  }).sort((a,b)=>b.rank-a.rank||a.t-b.t);
  const parts=[];let remaining=limit;
  function add(a,b){
    a=Math.max(a,start);b=Math.min(b,stop);
    let open=[[a,b]];
    for(const [x,y] of parts)open=open.flatMap(([l,r])=>y<=l||x>=r?[[l,r]]:[[l,x],[y,r]].filter(([u,v])=>u<v));
    for(const [x,y] of open){
      const len=Math.min(y-x,remaining);
      if(len<.01)continue;
      parts.push([x,x+len]);remaining-=len;
    }
  }
  add(start,start+Math.min(3,limit*.14));add(stop-Math.min(4,limit*.19),stop);
  for(const e of events){
    if(remaining<1.5)break;
    const span=Math.min(remaining,["scene","battle"].includes(e.type)?10:e.type==="kill"?8:e.type==="land"?7:5);
    const lead=e.type==="kill"?.62:e.type==="missile"?.26:.48;
    add(e.t-lead*span,e.t+(1-lead)*span);
  }
  // Quiet flights use distributed establishing shots instead of repetitive empty time.
  for(let i=1;i<=32&&remaining>.05;i++){
    const mid=start+(stop-start)*((i*.618034)%1),width=Math.min(remaining,7);
    add(mid-width*.5,mid+width*.5);
  }
  if(remaining>.001)add(start,stop);
  const clips=[];
  for(const [a,b] of parts.sort((p,q)=>p[0]-q[0])){
    if(clips.length&&a-clips.at(-1)[1]<.001)clips.at(-1)[1]=b;
    else clips.push([a,b]);
  }
  return clips;
}
export function movieTime13(cuts,clip,at,start,end){
  if(!cuts.length)return {t:at-start,left:end-at,duration:end-start};
  let t=0,duration=0;
  for(const [i,[a,b]] of cuts.entries()){
    duration+=b-a;
    if(i<clip)t+=b-a;
    if(i===clip)t+=Math.max(0,Math.min(b-a,at-a));
  }
  return {t,left:Math.max(0,duration-t),duration};
}
export function direct13(p,shot,marks,t,style){
  if(p.scene)return;
  if(p.win&&p.partners?.length){p.view="Formation";return;}
  if(!p.air){p.view=p.touchAt!=null?"Touchdown":p.speed>2?"Taxi":t<3?"Startup":"Runway";return;}
  if(p.touchAt!=null&&p.t-p.touchAt<2){p.view="Touchdown";return;}
  if(p.missiles.length&&p.missiles[0].age>.15){p.view="Missile";return;}
  const near=marks.find(m=>m.type==="kill"&&t>=m.t-.23&&t<=m.t+1.6);
  if(near&&p.blasts.length){p.view="Impact";shot.slow=t-near.t<.59;return;}
  if(marks.some(m=>m.type==="near"&&Math.abs(m.t-t)<1.4)){p.view="Pursuit";return;}
  if(p.rotor&&p.agl<70&&p.air&&p.speed<32)p.view="Rescue";
  if(p.air&&p.agl<50&&!p.rotor&&p.vz<-.5&&p.gear>.5)p.view="Touchdown";
  if(style==="Squadron"&&p.partners.length&&Math.floor(t/6)%2===0)p.view="Formation";
}
export function filmstrip13(deck,film,edit,seek,redraw){
  const row=deck.querySelector(".strip13"),track=deck.querySelector(".keys13");
  row.replaceChildren();track.replaceChildren();
  for(const {t,url} of film.thumbs||[]){
    const b=document.createElement("button"),image=document.createElement("img");
    image.src=url;image.width=84;image.height=48;image.alt="Preview at "+Math.round(t)+" seconds";b.append(image);
    b.onclick=()=>seek(t);row.append(b);
  }
  row.hidden=!row.children.length;
  const span=Math.max(.01,film.stop-film.start);
  for(const [i,key] of edit.keys.entries()){
    const b=document.createElement("button");b.textContent=i+1;
    const place=()=>{b.style.left=100*(key.t-film.start)/span+"%";b.title="Camera "+(i+1)+" · "+key.t.toFixed(1)+" s";};
    place();track.append(b);
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);};
    b.onpointermove=e=>{
      if(!b.hasPointerCapture(e.pointerId))return;
      const rect=track.getBoundingClientRect();
      key.t=Math.max(edit.start,Math.min(edit.stop,film.start+(e.clientX-rect.left)*span/rect.width));place();
    };
    b.onpointerup=b.onpointercancel=()=>{edit.keys.sort((a,b)=>a.t-b.t);seek(key.t);redraw();};
    b.onkeydown=e=>{if(["ArrowRight","ArrowLeft"].includes(e.key)){
      e.preventDefault();key.t=Math.max(edit.start,Math.min(edit.stop,key.t+(e.key==="ArrowRight"?.1:-.1)));place();seek(key.t);
      edit.keys.sort((a,b)=>a.t-b.t);
    }};
  }
}
export function disposableFilms(keys,meta,keep,current){
  if(!Number.isInteger(keep)||keep<1)return [];
  return keys.filter(k=>k!==current&&!meta[k]?.star&&meta[k]?.time)
    .sort((a,b)=>meta[b].time-meta[a].time).slice(keep-1);
}

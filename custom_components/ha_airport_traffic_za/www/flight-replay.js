import {movieCuts13,movieTime13,filmstrip13,direct13,disposableFilms} from "./flight-director.js";
import {orbitControls,reelView} from "./flight-cinematics.js";
import {moviePath,studioPanel} from "./flight-studio.js";
import {operations} from "./flight-missions.js";
import {planeNames} from "./flight-sortie.js";
import {sound} from "./flight-audio.js";
// Capture render state only. Never clone the cyclic simulation, terrain or callbacks.
function flatState(p){
  const o={};
  for(const k in p){
    const v=p[k];
    if(v===null||["number","boolean","string"].includes(typeof v))o[k]=v;
  }
  return o;
}
function tapePose(p){
  const o=flatState(p);
  o.racks=p.racks?.slice();
  for(const k of ["forward","up","right"])if(p[k])o[k]=p[k].slice();
  for(const key of ["missiles","tracers","shots","sparks","trail","plumes","blasts","impacts","flares","wrecks"]){
    o[key]=(p[key]||[]).map(item=>{
      const state=flatState(item);
      for(const part of ["origin","aim","target","start","end"])if(item[part])state[part]=flatState(item[part]);
      return state;
    });
  }
  return o;
}
// Five-second sections, one boundary frame in common for seamless interpolation.
// During capture only the current section needs to stay expanded.
async function packFlight(section){
  const blob=new Blob([JSON.stringify(section,(_,v)=>typeof v==="number"&&Number.isFinite(v)?Math.round(v*10000)/10000:v)]);
  if(typeof CompressionStream==="undefined")return blob;
  try{return await new Response(blob.stream().pipeThrough(new CompressionStream("gzip")),{headers:{"content-type":"application/gzip"}}).blob();}
  catch{return blob;}
}
export async function unpackFlight(blob){
  const text=blob.type==="application/gzip"?await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text():await blob.text();
  return JSON.parse(text);
}
export function flightTape(icao,end){
  const frames=[],marks=[],pages=[],previous=[],near=new Set();
  let t=0,next=0,scene="",finished=false;
  function record(g,dt){
    t+=dt;
    const pilots=[g,...(g.partners||[])];
    for(const [i,p] of pilots.entries()){
      const last=previous[i]||{};
      const mark=(name,type)=>marks.push({t,name,type,i});
      if(!!last.air!==!!p.air)mark(p.air?"Takeoff":p.down||p.result&&!p.win?"Impact":"Landing",p.air?"lift":"land");
      if(last.gear!=null&&last.gear!==p.gearTarget)mark("Gear","gear");
      if(p.kills>(last.kills||0))mark("Kill "+p.kills,"kill");
      if(p.ammo<last.ammo)mark("Missile away","missile");
      if(p.hit>(last.hit||0))mark("Hit","damage");
      if(p.acquired>=.45&&!(last.lock)&&t>(last.nextLock||0)){mark("Target lock","lock");last.nextLock=t+6;}
      if(p.flash>0&&!last.flash&&t>(last.nextGun||0)){mark("Guns","gun");last.nextGun=t+3;}
      if(p.lap>(last.lap||0))mark("Gate "+p.lap,"gate");
      Object.assign(last,{gear:p.gearTarget,air:p.air,kills:p.kills,ammo:p.ammo,hit:p.hit,lock:p.acquired>=.45,flash:p.flash,lap:p.lap});
      previous[i]=last;
    }
    for(const e of g.foes)if(!e.ground&&!e.shield&&!e.stealth&&Math.hypot(g.x-e.x,g.y-e.y,g.z-e.z)<90&&!near.has(e)){
      marks.push({t,name:"Close pass",type:"near",i:0});near.add(e);
    }
    for(const e of near)if(!g.foes.includes(e))near.delete(e);
    if((g.operation==="eye"||g.fortress)&&g.stage!==previous.stage){
      previous.stage=g.stage;if(g.stage)marks.push({t,name:["","Shield ring","Tunnel","Reactor","Escape","Regroup"][g.stage],type:"battle",i:0});
    }
    if(g.scene&&scene!==g.scene)marks.push({t,name:"Carrier · "+g.scene,type:"scene",i:0});
    scene=g.scene;
    if(g.result&&!finished){finished=true;marks.push({t,name:g.result,type:"end",i:0});next=t;}
    if(t<next)return;
    next=t+.095;
    const o=tapePose(g);
    o.gates=g.gates?.map(flatState);o.foes=g.foes.map(flatState);o.partners=pilots.slice(1).map(tapePose);
    for(const k of ["base","carrier","asset","beacon","contact","stats","mark","support","portal"])if(g[k])o[k]=flatState(g[k]);
    if(g.carrier?.pulseTarget)o.carrier.pulseTarget=flatState(g.carrier.pulseTarget);
    o.bases=(g.bases||[]).map(flatState);o.racks=g.racks?.slice();
    o.sites=g.sites?.map(flatState);
    for(const [i,e] of g.foes.entries())if(e.beam)o.foes[i].beam=flatState(e.beam);
    if(g.strike13?.until>g.t)o.strike13=structuredClone(g.strike13);
    o.traffic=(g.traffic||[]).map(flatState);
    o.payload=(g.payload||[]).map(flatState);
    frames.push({t,o});
    if(t-frames[0].t>=5){
      const page=frames.splice(0,frames.length-1);
      page.push(frames[0]);pages.push({at:page[0].t,blob:packFlight(page)});
    }
  }
  const thumbs=[];
  let due=0,interval=8;
  function thumbnail(surface){
    if(t<due||!frames.length||surface.width<2)return;
    due=t+interval;
    if(thumbs.length===24){thumbs.splice(0,24,...thumbs.filter((_,i)=>i%2===0));interval*=2;}
    try{
      const c=document.createElement("canvas");c.width=128;c.height=72;
      c.getContext("2d").drawImage(surface,0,0,128,72);
      thumbs.push({t,url:c.toDataURL("image/webp",.56)});
    }catch{due=Infinity;}
  }
  async function seal(){
    const parts=await Promise.all([...pages,{at:frames[0].t,blob:packFlight(frames)}].map(async p=>({at:p.at,blob:await p.blob})));
    const p=frames[0].o;
    return {icao,end,parts,thumbs:thumbs.slice(),marks:marks.slice(),start:parts[0].at,stop:frames.at(-1).t,
      title:p.operation||p.drill||p.mode,bytes:parts.reduce((a,p)=>a+p.blob.size,0)+thumbs.reduce((n,p)=>n+p.url.length,0)};
  }
  return {icao,end,frames,marks,record,seal,thumbnail};
}
export function tapeFrame(frames,t){
  let lo=0,hi=frames.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(frames[mid].t<=t)lo=mid+1;else hi=mid;}
  const i=lo;
  const a=frames[Math.max(0,i-1)],b=frames[i];
  const p={...a.o};
  if(!b||t<=a.t)return p;
  const k=(t-a.t)/(b.t-a.t);
  function blend(o,n){
    const out={...o};
    if(!n||n.role!==o.role||Math.hypot(n.x-o.x,n.y-o.y)>130)return out;
    for(const key of ["x","y","z","pitch","bank","heading","rotorAngle","gear","sceneTime","t","speed"]){
      if(!Number.isFinite(n[key]-o[key]))continue;
      let d=n[key]-o[key];
      if(["heading","bank","pitch","rotorAngle"].includes(key))d=Math.atan2(Math.sin(d),Math.cos(d));
      out[key]=o[key]+d*k;
    }
    for(const key of ["right","up","forward"])if(o[key]&&n[key])out[key]=o[key].map((v,j)=>v+(n[key][j]-v)*k);
    return out;
  }
  for(const key of ["partners","foes","missiles","shots","traffic","payload"])if(p[key])p[key]=p[key].map((v,j)=>blend(v,b.o[key][j]));
  return blend(p,b.o);
}
function libraryAction(action,...args){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("skyshield.films",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("films");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("films","readwrite");
      const result=tx.objectStore("films")[action](...args);
      tx.oncomplete=()=>{resolve(result.result);db.close();};
      tx.onabort=()=>{reject(tx.error);db.close();};
    };
  });
}
export function highlightCuts(film){
  const weight={bookmark:9,battle:11,gear:2,scene:10,kill:9,land:8,lift:7,near:6,missile:5,end:5,gate:4,damage:3,gun:2,lock:1};
  const {start,stop,marks}=film;
  if(stop-start<=40)return [[start,stop]];
  const centers=[start+3,stop-3];
  for(const m of [...marks].sort((a,b)=>weight[b.type]-weight[a.type])){
    if(centers.length>=9)break;
    if(centers.every(t=>Math.abs(m.t-t)>6))centers.push(m.t);
  }
  for(let i=1;i<8&&centers.length<5;i++){
    const x=start+(stop-start)*i/8;
    if(centers.every(t=>Math.abs(x-t)>6))centers.push(x);
  }
  return centers.sort((a,b)=>a-b).map((t,i,all)=>[i?Math.max(start,t-3):start,i===all.length-1?stop:Math.min(stop,t+3)]);
}
export function cinemaShot(marks,at,o){
  const row=marks.filter(m=>m.t>at-2.6&&m.t<at+1.25);
  const moment=["scene","battle","kill","land","missile","lift","near","gear","gun","lock","gate","damage"].map(k=>row.find(m=>m.type===k)).find(Boolean);
  const i=moment?.i??Math.floor(at/12)%((o.partners?.length||0)+1);
  const actor=i?o.partners[i-1]:o;
  const lead=moment?at-moment.t:0;
  const cycle=["Cinematic","Chase","Wingtip","Fly-by","Underbelly","Cockpit","Ground observer"];
  const view=({scene:"Cinematic",lift:lead<.6?"Runway":"Chase",land:"Runway",near:"Reverse",gear:"Underbelly",battle:"Panorama",
    kill:lead<0&&actor?.missiles?.length?"Missile":"Cinematic",missile:lead<.08?"Underbelly":"Missile",
    gun:"Dogfight",lock:"Dogfight",damage:"Enemy",gate:"Wingtip"})[moment?.type]||
    (at<2.7?"Startup":!actor?.air?"Runway":actor.missiles?.length?"Missile":
       o.partners?.length&&Math.floor(at/5)%3===1?"Formation":actor.agl<70?"Fly-by":cycle[Math.floor(at/5)%cycle.length]);
  return {view,i,slow:moment?.type==="kill"&&lead>-.35&&lead<.55,caption:moment?.name||""};
}
export function replayDeck(dlg,uid,draw,exit,prepare){
  const find=s=>dlg.querySelector(s),deck=find(".cinema"),library=find(".films"),range=find(".seek"),marks=find(".events"),toggle=find(".playback");
  const angle=find(".angle"),focus=find(".subject"),rate=find(".rate"),short=find(".short"),exporter=find(".export-video");
  const [surface,overlay]=dlg.querySelectorAll("canvas"),audio=sound(),cache=new Map();
  let raf,film,at,last,playing=false,prefix=uid+"/",generation=0,cuts=[],clip=0,slow=false;
  let cam={},drone={},lastAt=-1,recording,muted=false,saving=false;
  const message=s=>find(".film-note").textContent=s;
  const clock=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
  const studio=studioPanel(dlg,library,message);
  let style="",movie=false,edit,editing=false,pose,info,transition={},selection,slowStart=null;
  const grade=find(".grade");
  const filter=()=>({Amber:"sepia(.32) saturate(1.35)",Steel:"saturate(.68) hue-rotate(12deg) contrast(1.15)",Noir:"grayscale(1) contrast(1.22)"}[grade.value]||"none");
  function soundtrack(){audio.mix(.56,true,[...[...dlg.querySelectorAll(".film-mix")].map(i=>i.value/100),.65]);}
  for(const slider of dlg.querySelectorAll(".film-mix"))slider.oninput=soundtrack;
  function refreshStrip(){
    if(!film)return;
    filmstrip13(deck,film,edit,t=>{range.value=t;range.oninput();},refreshEdit);
  }
  const movieFields={caption:find(".caption13"),credits:find(".credits13"),score:find(".score13"),wide:find(".wide13")};
  function loadFields(){
    for(const [key,el] of Object.entries(movieFields)){
      if(key==="wide")el.checked=edit.wide!==false;else el.value=edit[key]||(key==="score"?"Orchestral":"");
    }
  }
  for(const [key,el] of Object.entries(movieFields)){
    const update=()=>{
      if(!film||deck.hidden)return;
      edit[key]=key==="wide"?el.checked:el.value;film.edit=edit;
    };
    if(key==="caption"||key==="credits")el.oninput=update;
    el.onchange=()=>{if(film&&!deck.hidden){update();restart();}};
  }
  function refreshEdit(){
    if(!film)return;
    find(".edits").textContent=edit.start.toFixed(1)+" – "+edit.stop.toFixed(1)+" s · "+edit.keys.length+" keys · "+edit.slow.length+" slow sections"+(slowStart!=null?" · Slow from "+slowStart.toFixed(1):"");
    film.edit=edit;refreshStrip();
  }
  function resetEdit(){
    editing=false;slowStart=null;edit={start:film.start,stop:film.stop,keys:[],slow:[],grade:"Natural"};
    grade.value=edit.grade;loadFields();refreshEdit();
  }
  const orbit=orbitControls(dlg,angle,restart,()=>{playing=false;editing=false;movie=false;focus.value="";});
  function compose(c,canvas){
    const w=canvas.width,h=canvas.height,r=(w<h?Math.max:Math.min)(w/surface.width,h/surface.height);
    const x=(w-surface.width*r)/2,y=(h-surface.height*r)/2;
    c.fillStyle="#000";c.fillRect(0,0,w,h);
    c.filter=filter();c.drawImage(surface,x,y,w-2*x,h-2*y);c.filter="none";
    c.drawImage(overlay,x,y,w-2*x,h-2*y);
  }
  let still=false;
  async function list(){
    try{
      const keys=await libraryAction("getAllKeys");
      const entries=keys.reverse().filter(k=>k.startsWith(prefix));
      studio.list(entries);
      library.title="Saved on this device. Delete old flights to free space.";
    }catch{message("Local replay storage is unavailable.");}
  }
  async function pageAt(index){
    if(!cache.has(index)){
      cache.set(index,unpackFlight(film.parts[index].blob));
      for(const i of cache.keys())if(Math.abs(i-index)>2)cache.delete(i);
    }
    return cache.get(index);
  }
  function stopVideo(){
    if(recording&&recording.rec.state!=="inactive")recording.rec.stop();
    find(".record13").hidden=true;recording=null;exporter.textContent="Export WebM";
  }
  function render(now){
    cancelAnimationFrame(raf);
    if(deck.hidden||!dlg.open||!film)return;
    const gen=++generation;
    if(playing)at+=Math.max(0,Math.min(now-last,250))*.001*Number(rate.value)*(slow?.42:1);
    last=now;
    if(cuts.length&&at>=cuts[clip][1]){
      if(clip+1<cuts.length){at=cuts[++clip][0];cam={};}
      else at=film.stop;
    }
    const stop=editing?edit.stop:(cuts.at(-1)?.[1]??film.stop);
    at=Math.min(stop,at);
    range.value=at;
    if(at>=stop)playing=false;
    toggle.textContent=playing?"Pause":"Play";
    let index=0;
    while(index+1<film.parts.length&&film.parts[index+1].at<=at)index++;
    pageAt(index).then(frames=>{
      if(gen!==generation||!film||!dlg.open)return;
      if(index+1<film.parts.length)pageAt(index+1).catch(()=>{});
      const o=tapeFrame(frames,at),shot=cinemaShot(film.marks,at,o);
      const auto=angle.value==="Director";
      const targets=o.foes.filter(e=>!e.shield&&!e.stealth);
      const group=targets.map(e=>e.role+"#"+(e.uid??e.index)).join();
      if(selection!==group){
        selection=group;
        const old=focus.value;
        for(const el of [...focus.options])if(el.value.startsWith("enemy"))el.remove();
        for(const e of targets)focus.add(new Option("Track "+e.role+" "+(e.uid??e.index??""),"enemy"+(e.uid??e.index)));
        focus.value=old;if(focus.selectedIndex<0)focus.selectedIndex=0;
      }
      const enemy=targets.find(e=>"enemy"+(e.uid??e.index)===focus.value);
      const idx=focus.value===""?(auto?shot.i:0):+focus.value;
      const pilots=[o,...o.partners],a=pilots[idx]||o;
      const p={...o,...a,partners:pilots.filter(q=>q!==a),view:auto?shot.view:angle.value};
      p.orbitPose=orbit();
      if(auto){
        p.view=reelView(p,p.view,style,at);
        direct13(p,shot,film.marks.filter(m=>m.i===idx&&Math.abs(m.t-at)<2),at,style);
      }
      if(enemy){p.subject=enemy;p.view="Enemy";p.scene=null;}
      p.wrecks=o.wrecks;p.blasts=o.blasts;p.sparks=o.sparks;p.scene=o.scene;
      p.missiles=p.missiles.map(m=>m.target?m:{...m,target:o.contact||o.foes[0]||flatState(o)});
      if(p.view==="Missile"&&!p.missiles.length)p.view="Chase";
      if(p.view==="Enemy"&&!p.foes.some(e=>!e.shield&&!e.stealth))p.view="Chase";
      if(!auto||enemy)p.scene=null;
      p.chase=p.view!=="Cockpit";p.replay=true;p.hangar=false;p.drone=drone;
      p.path=editing?moviePath(edit.keys,at):null;
      if(p.path){p.chase=true;p.scene=null;}
      const timing=movieTime13(cuts,clip,at,editing?edit.start:film.start,stop);
      p.soundStyle=edit.score;
      if(movie||editing)p.movie={...info,...timing,wide:edit.wide,caption:edit.caption,credits:edit.credits};
      if(Math.abs(lastAt-at)>.75||lastAt>at)transition={};
      if(auto&&!p.path&&!enemy)p.transition=transition;
      slow=(auto&&shot.slow)||edit.slow.some(([a,b])=>at>=a&&at<=b);
      const token=p.view+"/"+idx+"/"+Math.floor(at/5);
      if(cam.token!==token||Math.abs(lastAt-at)>1)cam={token};
      p.shot=cam;
      find(".time").textContent=film.icao+"   "+clock(at-film.start)+" / "+clock(film.stop-film.start)+"   ·   "+p.view+(slow?"   0.42×":"");
      surface.style.filter=filter();
      draw(p,film);pose=p.capturePose;
      if(still){
        still=false;const png=document.createElement("canvas");png.width=surface.width;png.height=surface.height;compose(png.getContext("2d"),png);
        const a=document.createElement("a");a.download="Skyshield-"+film.icao+"-"+at.toFixed(2)+".png";a.href=png.toDataURL();a.click();
      }
      if(playing&&!muted){
        audio.update(p);
        if(at-lastAt<2)for(const m of film.marks)if(m.t>lastAt&&m.t<=at){
          const name=({lift:"lift",kill:"boom",missile:"missile",lock:"lock",gun:"gun",damage:"damage",gate:"gate",scene:m.name.includes("collapse")?"detonate":"reveal"})[m.type];
          if(name)audio.effect(name);
        }
      }
      lastAt=at;
      if(recording){
        const {c,canvas}=recording;
        find(".record13").value=Math.max(0,Math.min(1,(timing.t-recording.begin)/Math.max(.001,timing.duration-recording.begin)));
        compose(c,canvas);
      }
      if(playing)raf=requestAnimationFrame(render);
      else{audio.pause();if(at===stop)stopVideo();}
    }).catch(err=>{if(gen===generation){playing=false;audio.pause();stopVideo();find(".time").textContent="Replay unavailable · "+err.message;}});
  }
  function restart(){
    if(playing&&!muted)audio.start();
    last=performance.now();render(last);
  }
  function highlights(enabled){
    style="";movie=editing=false;
    cuts=enabled?movieCuts13(film):[];clip=0;
    short.textContent=enabled?"Full mission":"Highlights";
    short.setAttribute("aria-pressed",String(enabled));
  }
  async function show(data,brief=false){
    if(!data||!deck.hidden||saving)return;
    saving=true;
    try{
      if(data.seal)data=await data.seal();
      if(data.frames?.length)data={...data,parts:[{at:data.frames[0].t,blob:await packFlight(data.frames)}],start:data.frames[0].t,stop:data.frames.at(-1).t};
      if(!data.parts?.length||!await prepare(data))return;
      cache.clear();film=data;range.min=at=data.start;range.max=data.stop;lastAt=-1;
      const p=(await pageAt(0))[0].o;
      const names=[p,...p.partners].map((a,i)=>a.callsign||a.code&&a.mode==="free"&&a.code||"Pilot "+(i+1));
      info={site:data.icao,title:operations[p.operation]?.title||data.title||"Flight",duration:data.stop-data.start,names,plane:p.mode==="free"?p.code:planeNames[+!!p.rotor]?.[p.kit]||p.mode};
      selection=null;pose=null;transition={};slowStart=null;
      if(data.edit){edit=data.edit;grade.value=edit.grade;loadFields();refreshEdit();}else resetEdit();
      focus.replaceChildren(new Option("Auto pilot",""),...names.map((n,i)=>new Option(n,i)));
      marks.replaceChildren(new Option("Jump to event",""),...data.marks.map(m=>new Option(clock(m.t-at)+" "+m.name+(m.i?" · "+names[m.i]:""),m.t)));
      find(".ticks").replaceChildren(...data.marks.slice(0,300).map(m=>{
        const el=document.createElement("i");el.style.left=100*(m.t-at)/Math.max(.01,data.stop-at)+"%";el.dataset.type=m.type;return el;
      }));
      deck.hidden=false;dlg.classList.add("screening");angle.value="Director";rate.value="1";cam={};drone={};
      highlights(!!brief);movie=brief==="movie";playing=true;slow=false;soundtrack();restart();
    }catch{film=null;exit();message("Unable to load that replay.");}
    finally{saving=false;}
  }
  find(".reel12").onchange=e=>{
    const choice=e.target.value;if(!choice)return;
    e.target.value="";highlights(choice!=="Full mission");style=choice;movie=true;
    if(cuts.length)cuts=movieCuts13(film,style);
    angle.value="Director";focus.value="";at=cuts[0]?.[0]??film.start;cam={};playing=true;restart();
  };
  find(".movie").onclick=()=>{highlights(true);movie=true;angle.value="Director";focus.value="";at=film.start;playing=true;restart();};
  grade.onchange=()=>{edit.grade=grade.value;refreshEdit();restart();};
  find(".clear-edit").onclick=()=>{resetEdit();restart();};
  find(".run-edit").onclick=()=>{highlights(false);editing=true;at=edit.start;playing=true;restart();};
  find(".trim-in").onclick=()=>{if(at<edit.stop)edit.start=at;refreshEdit();};
  find(".trim-out").onclick=()=>{if(at>edit.start)edit.stop=at;refreshEdit();};
  find(".slow-in").onclick=()=>{slowStart=at;refreshEdit();};
  find(".slow-out").onclick=()=>{if(slowStart!=null&&at>slowStart){edit.slow.push([slowStart,at]);slowStart=null;}refreshEdit();};
  find(".add-key").onclick=()=>{
    if(!pose)return;
    edit.keys=edit.keys.filter(k=>Math.abs(at-k.t)>.01);edit.keys.push({t:at,...pose});edit.keys.sort((a,b)=>a.t-b.t);refreshEdit();
  };
  find(".bookmark").onclick=()=>{
    const name="Bookmark "+clock(at-film.start);
    film.marks.push({t:at,name,type:"bookmark",i:0});marks.add(new Option(name,at));
    const tick=document.createElement("i");tick.style.cssText="background:#ff6ec5;height:10px;left:"+100*(at-film.start)/Math.max(.01,film.stop-film.start)+"%";find(".ticks").append(tick);
  };
  for(const dir of [-1,1])find(dir===1?".next-frame":".prev-frame").onclick=()=>{range.value=at+dir*.1;range.oninput();};
  find(".still").onclick=()=>{still=true;playing=false;restart();};
  toggle.onclick=()=>{if(at>=(editing?edit.stop:(cuts.at(-1)?.[1]??film.stop))){at=editing?edit.start:(cuts[0]?.[0]??film.start);clip=0;}playing=!playing;restart();};
  range.oninput=()=>{playing=false;highlights(false);at=+range.value;cam={};restart();};
  marks.onchange=()=>{if(marks.value){range.value=+marks.value-.38;range.oninput();marks.selectedIndex=0;}};
  angle.onchange=focus.onchange=()=>{cam={};restart();};
  short.onclick=()=>{highlights(!cuts.length);angle.value="Director";focus.value="";at=film.start;playing=true;restart();};
  find(".replay-audio").onclick=e=>{muted=!muted;e.target.textContent=muted?"Unmute":"Sound on";if(muted)audio.pause();restart();};
  find(".hide-ui").onclick=()=>deck.classList.toggle("minimal");
  const drag=find(".drone-pad");
  drag.onpointerdown=e=>{
    if(angle.value!=="Free drone")return;
    drag.setPointerCapture(e.pointerId);drone.x=e.clientX;drone.y=e.clientY;
  };
  drag.onpointermove=e=>{
    if(!drag.hasPointerCapture(e.pointerId))return;
    drone.yaw=(drone.yaw||0)+(e.clientX-drone.x)*.009;
    drone.pitch=Math.max(-1.42,Math.min(1.42,(drone.pitch||0)+(e.clientY-drone.y)*.009));
    drone.x=e.clientX;drone.y=e.clientY;restart();
  };
  function flyDrone(dx,dy,dz){
    const a=drone.yaw||0;
    drone.east=(drone.east||0)+dx*Math.cos(a)+dy*Math.sin(a);
    drone.north=(drone.north||0)-dx*Math.sin(a)+dy*Math.cos(a);
    drone.up=(drone.up||0)+dz;restart();
  }
  drag.onwheel=e=>{if(angle.value==="Free drone"){e.preventDefault();flyDrone(0,-Math.sign(e.deltaY)*12,0);}};
  for(const b of deck.querySelectorAll("[data-fly]"))b.onclick=()=>flyDrone(...b.dataset.fly.split(",").map(Number));
  dlg.addEventListener("keydown",e=>{
    if(!film||deck.hidden||e.target.tagName==="SELECT")return;
    const move={KeyW:[0,8,0],KeyS:[0,-8,0],KeyA:[-8,0,0],KeyD:[8,0,0],KeyQ:[0,0,-6],KeyE:[0,0,6]}[e.code];
    if(move&&angle.value==="Free drone"){e.preventDefault();flyDrone(...move);}
    if(e.code==="Space"&&e.target.tagName!=="BUTTON"){e.preventDefault();toggle.click();}
  });
  find(".save-film").onclick=async()=>{
    try{
      const key=prefix+film.icao+" · "+(film.title||"Flight")+" · "+clock(film.stop-film.start)+" · "+((film.bytes||0)/1048576).toFixed(2)+" MB · "+new Date().toISOString();
      await libraryAction("put",film,key);
      studio.update(key,{bytes:film.bytes,time:Date.now()});find(".save-film").textContent="Saved";
      const keep=+find(".keep13").value;
      if(keep){
        const keys=(await libraryAction("getAllKeys")).filter(k=>k.startsWith(prefix));
        for(const old of disposableFilms(keys,studio.metadata(),keep,key)){
          if(!studio.metadata()[old]?.star){await libraryAction("delete",old);studio.update(old,null);}
        }
      }
      list();
    }catch{find(".save-film").textContent="Storage full";}
  };
  exporter.disabled=!globalThis.MediaRecorder?.isTypeSupported("video/webm")||!surface.captureStream;
  exporter.onclick=()=>{
    if(recording){stopVideo();return;}
    try{
      const canvas=document.createElement("canvas");
      canvas.height=+find(".resolution").value;canvas.width=canvas.height*16/9;
      if(find(".aspect12").value==="9:16"){const wide=canvas.width;canvas.width=canvas.height;canvas.height=wide;}
      const stream=canvas.captureStream(30),chunks=[],name="Skyshield-"+film.icao+".webm";
      if(!muted){audio.start();const track=audio.capture()?.getAudioTracks()[0];if(track)stream.addTrack(track);}
      const rec=new MediaRecorder(stream,{mimeType:"video/webm",videoBitsPerSecond:4800000});
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onstop=()=>{
        for(const track of stream.getTracks())track.stop();
        if(!chunks.length)return;
        const url=URL.createObjectURL(new Blob(chunks,{type:"video/webm"})),link=document.createElement("a");
        link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
      };
      rec.start(1000);recording={canvas,c:canvas.getContext("2d"),rec,begin:0};find(".record13").hidden=false;exporter.textContent="Stop & save";
      if(at>=(editing?edit.stop:(cuts.at(-1)?.[1]??film.stop))){at=editing?edit.start:(cuts[0]?.[0]??film.start);clip=0;}
      recording.begin=movieTime13(cuts,clip,at,editing?edit.start:film.start,editing?edit.stop:film.stop).t;
      playing=true;restart();
    }catch{stopVideo();exporter.textContent="Export unavailable";}
  };
  function close(){
    surface.style.filter="";still=false;stopVideo();generation++;cancelAnimationFrame(raf);audio.close();deck.hidden=true;deck.classList.remove("minimal");
    dlg.classList.remove("screening");find(".save-film").textContent="Save";cache.clear();film=null;
  }
  find(".end-film").onclick=()=>{close();exit();};
  dlg.addEventListener("close",close);
  find(".load-film").onclick=async()=>{if(library.value)try{await show(await libraryAction("get",library.value));}catch{message("Replay not available.");}};
  find(".delete-film").onclick=async()=>{if(library.value&&confirm("Delete this local replay?"))try{await libraryAction("delete",library.value);studio.update(library.value,null);list();}catch{message("Could not delete replay.");}};
  return {show,slot:n=>{prefix=uid+"/"+n+"/";find(".keep13").value="0";list();}};
}

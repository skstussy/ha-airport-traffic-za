import {advancedAssist13} from "./flight-piloting.js";
// Assistance is opt-in. All movements are integrated in fixed simulation steps.
const limit12=(x,a,b)=>Math.max(a,Math.min(b,x));
const error12=x=>Math.atan2(Math.sin(x),Math.cos(x));
function attitude12(p,a,h,b){
  const s=Math.sin(a),c=Math.cos(a),v=Math.sin(h),u=Math.cos(h),t=Math.sin(b),r=Math.cos(b);
  p.heading=a;p.pitch=h;p.bank=b;
  p.forward=[s*u,c*u,v];p.right=[c*r+s*v*t,-s*r+c*v*t,-u*t];p.up=[c*t-s*v*r,-s*t-c*v*r,u*r];
}
export function engageAssist(p,command){
  if(!["home","left","right","track"].includes(command)){advancedAssist13(p,command);return;}
  if(p.competitive||!p.air||p.down)return;
  p.manoeuvre=null;
  if(command==="home"){
    p.track=false;p.evade=0;p.returning=p.returning?0:1;p.terrainHold=false;
    if(p.returning)p.takeoff=false;
  }else if(command==="track"&&p.mode!=="free"){
    p.track=!p.track;p.returning=0;
  }else if(command==="left"||command==="right"){
    p.returning=0;p.track=false;p.evade=1.25;p.breakSide=command==="left"?-1:1;
  }
}
export function controlAssist(g,dt,manual){
  if(g.competitive||g.takeoff||!g.air)return;
  if(manual){g.manoeuvre=null;g.track=false;g.returning=0;g.evade=0;return;}
  if(g.evade>0){
    g.evade-=dt;
    const k=Math.max(0,g.evade/1.25);
    attitude12(g,g.heading+g.breakSide*dt*(g.rotor?.85:1.25),g.rotor?-.1:.085,g.breakSide*Math.sin(k*Math.PI)*(g.rotor?.56:1.22));
    if(!g.rotor)g.power=1;
    return;
  }
  const e=g.pinned||g.contact;
  if(g.track&&e&&!e.stealth&&!e.shield){
    const d=Math.hypot(e.x-g.x,e.y-g.y);
    const err=error12(Math.atan2(e.x-g.x,e.y-g.y)-g.heading);
    const pitch=Math.atan2(e.z-(e.boss?62:0)-g.z,d);
    const desired=g.rotor?limit12(pitch+.11,-.42,.24):limit12(pitch,g.agl<70?.07:-.5,.54);
    attitude12(g,g.heading+limit12(err*2,-1,1)*dt,g.pitch+limit12(desired-g.pitch,-.3,.3)*dt*2.6,g.bank+(limit12(err,-.63,.63)-g.bank)*dt*4);
    return;
  }
  if((g.easy||g.stabilise)&&!g.manoeuvre&&!g.returning){
    const h=g.rotor?0:g.agl<26?.1:0;
    attitude12(g,g.heading,g.pitch+(h-g.pitch)*dt*1.4,g.bank*(1-dt*2.4));
  }
}
// Fly to the extended centreline, turn onto final and flare inside the threshold.
export function flyHome(g,dt){
  if(!g.air||!g.returning)return;
  const relief=(g.leader||g).runwayHP===0;
  const [a13,b13]=g.r.relative(g),rotor=g.rotor;
  const u=a13-(relief?4300:0),v=b13-(relief?1280:0);
  const elevation=relief?g.terrain.height(g.x,g.y):0;
  const threshold=g.deckTrial?104:rotor?Math.min(130,g.r.len*.25):Math.min(320,g.r.len*.33);
  const speed=rotor?Math.min(48,Math.hypot(threshold-u,v)*.62):g.rotate*(g.deckTrial?1.04:1.16);
  g.gearTarget=1;
  if(rotor||g.returning===1&&u< -1800&&Math.abs(v)<350)g.returning=2;
  const final=g.returning===2;
  const a=final?(rotor?Math.atan2(-v,threshold-u):Math.atan2(-v,Math.max(70,speed*1.6))):Math.atan2(-v,-2600-u);
  const err=error12(g.r.angle+a-g.heading),turn=limit12(err*2.3,-.64,.64);
  const heading=g.heading+turn*dt;
  if(!rotor&&final&&u> -420&&(u>(g.deckTrial?315:g.r.len*.78)||Math.abs(v)>Math.min(16,g.r.width*.38)||Math.abs(err)>.21||g.z-elevation>64)){
    g.returning=1;g.goAround=g.t+5;
  }
  const d=Math.hypot(threshold-u,v);
  const target=rotor?Math.min(95,Math.max(-1,(d-14)*.36)):final?Math.min(145,(threshold-u)*Math.min(.056,3.05/speed)):160;
  const floor=g.terrain.height(g.x+g.vx*2.5,g.y+g.vy*2.5);
  // Taper clearance on the approach. Retaining a 75 m floor until short final
  // would require a jet to descend faster than the landing gear can absorb.
  const clearance=final?limit12((d-300)*.031,0,75):75;
  let safe=final&&d<300?target+elevation:Math.max(target+elevation,floor+clearance);
  if(g.goAround>g.t)safe=Math.max(safe,155);
  if(final&&!rotor&&u< -300){
    const probe=g.terrain.height(g.x+g.vx*5,g.y+g.vy*5);
    safe=Math.max(safe,probe+Math.min(56,-u*.034));
  }
  const demand=rotor?limit12(speed*Math.max(0,Math.cos(err)),0,48):speed;
  g.speed+=limit12(demand-g.speed,-dt*29,dt*22);
  g.vz=limit12((safe-g.z)*1.4,rotor?-4:final&&u> -200?-3.15:-14,22);
  g.vx=Math.sin(heading)*g.speed;g.vy=Math.cos(heading)*g.speed;
  g.power=rotor?.5+g.vz*.01:limit12(speed/g.top,0,1);
  attitude12(g,heading,rotor?-g.speed*.004:Math.atan2(g.vz,g.speed),limit12(turn,-.5,.5));
}
const exclusions12=new Set(["field","terrain","r","wing","partner","partners","pilots","leader","ai","visual","capturePose","transition"]);
export function freezeSortie(g,icao){
  if(g.competitive||g.result||g.pilots||g.second||g.trial)throw Error("Solo flight required");
  const state=p=>Object.fromEntries(Object.entries(p).filter(([k,v])=>!exclusions12.has(k)&&typeof v!=="function"));
  return structuredClone({version:12,icao,end:g.r.end,flight:state(g),bot:g.ai&&state(g.ai)});
}
export function flightStore(key,action,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("skyshield.sorties12",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("slots");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("slots","readwrite"),store=tx.objectStore("slots");
      const result=action==="save"?store.put(value,key):action==="clear"?store.delete(key):store.get(key);
      tx.oncomplete=()=>{db.close();resolve(result.result);};tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
export function mobileFlight(dlg,command,opts){
  const find=s=>dlg.querySelector(s),panel=find(".helpers"),tilt=find(".tilt-flight");
  let centre,last=0,point,enabled=false,axes=[0,0];
  tilt.onclick=async()=>{
    if(enabled){enabled=false;tilt.textContent="Tilt steering";axes=[0,0];return;}
    try{
      const sensor=window.DeviceOrientationEvent;
      if(!sensor||sensor.requestPermission&&await sensor.requestPermission()!=="granted")throw Error();
      centre=null;enabled=true;tilt.textContent="Tilt on · hold steady";
    }catch{tilt.textContent="Tilt unavailable";}
  };
  window.addEventListener("deviceorientation",e=>{
    if(!enabled||e.beta==null||e.gamma==null)return;
    const a=(screen.orientation?.angle||window.orientation||0)*Math.PI/180;
    centre||=[e.beta,e.gamma,a];if(centre[2]!==a){centre=null;axes=[0,0];return;}
    const x=e.gamma-centre[1],y=e.beta-centre[0];
    const curve=n=>Math.sign(n)*limit12((Math.abs(n)-3)/26,0,1);
    axes=[curve(x*Math.cos(a)+y*Math.sin(a)),curve(x*Math.sin(a)-y*Math.cos(a))];
    tilt.textContent="Tilt on · tap to stop";
  },opts);
  find(".tools12").onclick=()=>panel.hidden=!panel.hidden;
  panel.onclick=e=>{if(e.target.dataset.cmd){command(e.target.dataset.cmd);panel.hidden=true;}};
  find(".pad").addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch"||!find(".double-break").checked)return;
    const now=performance.now();
    if(point&&now-last<320&&Math.hypot(e.clientX-point.x,e.clientY-point.y)<35){
      command(e.clientX<innerWidth/2?"left":"right");last=0;
    }else{point={x:e.clientX,y:e.clientY};last=now;}
  });
  return {axis:i=>axes[i],recenter(){centre=null;axes=[0,0];}};
}

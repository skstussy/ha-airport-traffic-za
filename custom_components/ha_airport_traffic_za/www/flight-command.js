// Host-authoritative orders, local input assists and the shared squad recording feed.
export const dutyNames=["Squad leader","Air superiority","Ground attack","Electronic warfare","Rescue pilot","Heavy assault"];
export const formations=["Vic","Diamond","Echelon","Line abreast"];
export function station(shape,id){
  const n=Math.max(1,id),side=n%2?1:-1;
  if(shape==="Diamond")return n===3?[0,144]:[side*63,72];
  if(shape==="Echelon")return [n*58,n*58];
  if(shape==="Line abreast")return [side*Math.ceil(n/2)*85,0];
  return [side*Math.ceil(n/2)*52,Math.ceil(n/2)*65];
}
export function issueOrder(g,order,id,point){
  if(g.competitive||!g.pilots)return;
  const group=g.pilots.filter(p=>!p.down&&(id===""||p.id===Number(id)));
  if(!group.length)return;
  const target=g.pinned||g.contact;
  for(const p of group){
    if(order==="Form up"&&p!==g)p.assist=true;
    if(order==="Release")p.assist=false;
    if(order==="Priority"&&target?.role)p.pinned=target;
    if(order==="Waypoint"||order==="RTB"){
      const dest=order==="RTB"?g.r.point(180,0):point;
      if(dest)p.personal={x:dest.x,y:dest.y,z:g.terrain.height(dest.x,dest.y)+25,by:"Command"};
      p.assist=false;
    }
    if(order==="Salvo")p.strikeAt=g.t+2;
  }
  if(order==="Support"){
    if(!target?.role||target.shield||target.boss||g.supportAt>g.t)return;
    g.supportAt=g.t+40;g.support={...g.base,z:190,tx:target.x,ty:target.y,tz:target.z,until:g.t+1.2};
    g.damage(target,5);
  }
  g.radio={text:(id===""?"Squad":group[0].callsign)+" · "+order+(order==="Salvo"?" · Lock now":""),until:g.t+4};
  g.effect("radio");
}
export function commandStep(g,dt){
  if(g.competitive)return;
  for(const p of g.pilots){
    if(p.down)continue;
    if(p.hp<.36*p.maxHull&&!p.sos){
      p.sos=true;g.radio={text:p.callsign+" needs cover!",until:g.t+4};g.effect("radio");
    }
    if(p.personal&&Math.hypot(p.personal.x-p.x,p.personal.y-p.y)<110)p.personal=null;
    if(p.duty==="Electronic warfare"&&p.alert&&!(p.jamAt>g.t)){
      p.jamAt=g.t+34;for(const q of g.pilots)q.ecm=q.t+2.4;
    }
    if(!g.friendlyFire||!p.flash||p.bullet===p.fired||!p.air)continue;
    p.bullet=p.fired;
    const dir=p.jet?p.forward:[Math.sin(p.heading)*Math.cos(p.pitch),Math.cos(p.heading)*Math.cos(p.pitch),Math.sin(p.pitch)];
    for(const q of g.pilots){
      if(q===p||!q.air||q.down)continue;
      const v=[q.x-p.x,q.y-p.y,q.z-p.z],d=Math.hypot(...v);
      if(d>900||v.reduce((s,x,i)=>s+dir[i]*x,0)<Math.max(0,d-20/d))continue;
      q.hit=.3;q.hp=Math.max(0,q.hp-2);q.effect("damage");if(!q.hp)q.lose("Friendly fire");
      break;
    }
  }
}
// Deduplicate data common to the whole room. No video leaves the device.
export function packRoom(frames){
  const list=Object.values(frames);
  if(!list.length)return frames;
  const head=list[0],shared={};
  for(const key of ["lead","team","stats","base","carrier","blasts","sparks","wrecks","beacon","course","mission"]){
    shared[key]=head[key];for(const f of list)delete f[key];
  }
  if(head.enemies&&!head.enemies.some(e=>e.role==="rival")){
    shared.enemies=head.enemies;
    for(const f of list){f.masked=f.enemies.map(e=>e.occluded);delete f.enemies;}
  }
  return {...frames,shared};
}
export function unpackRoom(body,seat){
  const f=body[seat];if(!f||!body.shared)return f;
  const frame={...body.shared,...f};
  if(f.masked)frame.enemies=frame.enemies.map((e,i)=>({...e,occluded:f.masked[i]}));
  return frame;
}

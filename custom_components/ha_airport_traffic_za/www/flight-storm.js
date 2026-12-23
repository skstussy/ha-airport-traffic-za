// Optional equipment is simulated by the host alongside the primary weapons.
export const stores={Rockets:0,Chaff:100,Bomb:240,EMP:500,Jammer:750};
export function hardpoints(value,xp=Infinity){
  const list=[];
  for(const v of [value?.[0],value?.[1]])list.push(Object.hasOwn(stores,v)&&stores[v]<=xp&&!list.includes(v)?v:"");
  return list;
}
export function auxiliary(p,dt,keys){
  if(p.competitive||p.mode==="free"||!p.air||p.down||p.trial)return;
  const g=p.leader||p;
  const dist=e=>Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z);
  for(let i=0;i<2;i++){
    const item=p.racks[i];
    p.readyIn[i]=Math.max(0,p.readyIn[i]-dt);
    if(!item||p.readyIn[i]||!keys.has(i?"Digit2":"Digit1"))continue;
    if(item==="Chaff"){
      for(const s of p.shots)if(s.kind==="seeker"){s.diverted=true;s.life=.38;s.vz+=118;}
      p.effect("flare");p.readyIn[i]=9;
    }else if(item==="Jammer"){
      p.ecm=p.t+7;p.effect("radio");p.readyIn[i]=22;
    }else if(item==="EMP"){
      for(const e of g.foes)if(!e.boss&&dist(e)<950)e.disabled=5;
      p.emp=p.t;p.effect("rupture");p.readyIn[i]=23;
    }else{
      const bomb=item==="Bomb";
      const target=bomb&&g.foes.filter(e=>e.ground&&!e.stealth&&!e.shield&&e.z<p.z&&dist(e)<1050).sort((a,b)=>dist(a)-dist(b))[0];
      if(bomb&&!target){p.message={text:"Bomb · Fly above ground unit within 1 km",until:p.t+1};continue;}
      const a=p.heading,b=p.pitch-(p.rotor?.11:0);
      p.payload.push({x:p.x,y:p.y,z:p.z+1,bomb,target,life:bomb?6:2.2,
        vx:Math.sin(a)*Math.cos(b)*610,vy:Math.cos(a)*Math.cos(b)*610,vz:Math.sin(b)*610});
      p.readyIn[i]=bomb?12:.42;p.effect("missile");
    }
  }
  for(const m of p.payload){
    m.life-=dt;
    const d=e=>Math.hypot(e.x-m.x,e.y-m.y,e.z-m.z);
    if(m.bomb&&!g.foes.includes(m.target)){m.life=0;continue;}
    for(const k of ["x","y","z"])m[k]+=dt*(m.bomb?(m.target[k]-m[k])*240/Math.max(1,d(m.target)):m["v"+k]);
    const e=g.foes.find(e=>!e.boss&&!e.stealth&&!e.shield&&d(e)<(e.ground?46:34));
    if(e||m.z<g.terrain.height(m.x,m.y)){
      p.burst({x:m.x,y:m.y,z:m.z},false);m.life=0;
      if(e)p.damage(e,m.bomb?16:3);
    }
  }
  p.payload=p.payload.filter(m=>m.life>0);
}

// An evacuation flight, a pair of interceptors and airport air defence share
// the same timeline on every client. Their attacks only run on the leader.
export function battleStep(g,dt){
  if(!["invasion","defence","survival","extraction"].includes(g.operation))return;
  const team=g.pilots||[g];
  g.traffic=[];
  for(let j=0;j<4;j++){
    const civil=j<2,t=g.elapsed-j*5;
    if(t<0||civil&&t>115)continue;
    const u=Math.min(1,t/11),along=t*u*(civil?116:158),orbit=!civil&&t>24;
    const a=(t-24)*.074;
    const pos=g.r.point(orbit?3792+Math.sin(a)*2110:along,(orbit?2110*(1-Math.cos(a)):0)+(j%2?72:-72));
    const z=Math.max(0,g.terrain.height(pos.x,pos.y))+Math.min(civil?1700:330,Math.max(0,along-820)*(civil?.098:.18));
    g.traffic.push({...pos,z,heading:g.r.angle+(orbit?a:0),civil});
  }
  if(g.operation==="extraction"){
    const b=g.beacon;
    const rescuer=team.find(p=>!p.down&&p.rotor&&p.air&&p.agl<65&&Math.abs(p.speed)<15&&Math.hypot(p.x-b.x,p.y-b.y)<140);
    if(!g.picked){
      g.holdTime=rescuer?g.holdTime+dt:0;
      g.phase="RESCUE "+Math.floor(g.holdTime)+"/5";
      if(g.holdTime>=5){
        g.picked=true;g.evacId=rescuer.id??0;rescuer.rescues++;g.effect("gate");
        g.beacon=g.r.point(240,0,30);g.mark={...g.beacon,by:"RETURN"};
      }
    }else{
      g.phase="RETURN SURVIVOR";
      const p=team[g.evacId];
      if(p.down)g.finish("Rescue ship lost");
      else if(p.agl<45&&Math.hypot(p.x-b.x,p.y-b.y)<180)g.finish("Rescue complete",true);
    }
  }
  const live=g.foes.filter(e=>!e.boss&&!e.shield&&!e.stealth&&!(e.drop>0));
  if(!live.length)return;
  const supply=live.find(e=>e.role==="dropship");
  if(supply&&g.elapsed>=(g.resupply||14)){
    g.resupply=g.elapsed+14;
    for(const e of live)if(e!==supply)e.hp=Math.min(e.max,e.hp+3);
    g.radio={text:"Supply ship repairing invaders",until:g.t+3};
  }
  if(g.elapsed>(g.portalTime||26)&&g.foes.length<9&&g.operation!=="defence"){
    g.portalTime=g.elapsed+32;
    g.launch(g.carrier,g.foes.length,g.rotor?"walker":"swarm");
    const unit=g.foes.at(-1);
    g.portal={...unit.goal,until:g.t+3};
    if(!unit.ground)unit.start={...unit.goal,z:unit.goal.z+150};
    g.effect("incoming");
  }
  if(g.t>(g.groundFire||0)){
    for(const ally of [g.base,...g.traffic.filter(p=>!p.civil)]){
      const victim=live.find(e=>!e.ground&&!e.protect&&Math.hypot(ally.x-e.x,ally.y-e.y)<1350);
      if(!victim)continue;
      g.groundFire=g.t+4;
      g.support={x:ally.x,y:ally.y,z:ally.z+9,tx:victim.x,ty:victim.y,tz:victim.z,until:g.t+.26};
      g.damage(victim,1,{kills:0,hits:0});
      break;
    }
  }
}

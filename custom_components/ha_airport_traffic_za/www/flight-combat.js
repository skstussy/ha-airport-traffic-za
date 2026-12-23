import {hostile13,horizonAction} from "./flight-horizon.js";
import {cellSpecies} from "./flight-supercell.js";
import {carrierStep,startScene} from "./flight-missions.js";
import {thunderSpecies} from "./flight-thunder.js";
// Local arcade actors. World positions are in metres relative to the game airport.
export const species={
  ...hostile13,...cellSpecies,...thunderSpecies,
  swarm:{name:"Swarm drone",hull:2,radius:23,color:"#ff9a3c",brief:"Rapid close passes. Lead the turn with guns."},
  destroyer:{name:"Destroyer",hull:34,radius:117,color:"#ffa86c",brief:"Heavy escort. Watch for paired plasma salvos."},
  burrow:{name:"Burrower",hull:7,radius:37,color:"#d3e862",brief:"Wait for it to surface, then fire before it tunnels away."},
  guard:{name:"Shield drone",hull:6,radius:33,color:"#6cffe8",brief:"Follows the heaviest contact. Disable its shield link first."},
  elite:{name:"Elite",hull:10,radius:49,color:"#ff7966",brief:"Can divert a missile every eight seconds. Follow up with a second shot."},
  artillery:{name:"Artillery",hull:13,radius:57,color:"#ff9332",brief:"Siege cannon with a long range. Stop it before the next barrage."},
  jammer:{name:"Jammer",hull:8,radius:39,color:"#b1a0ff",brief:"Interferes with radar and locks in repeated four-second bursts."},
  rival:{name:"Rival",hull:100,radius:14,color:"#ff805e",brief:"Opposing pilot"},
  foundry:{name:"Foundry",hull:26,radius:82,color:"#ffae44",brief:"Alien command base. Destroy its central spire."},
  dropship:{name:"Dropship",hull:17,radius:73,color:"#ff6490",brief:"Deploys a strike team every 20 seconds."},
  scout:{name:"Scout",hull:4,radius:38,color:"#63eaff",brief:"Fast recon craft. Breaks away when tracked."},
  interceptor:{name:"Interceptor",hull:7,radius:49,color:"#ff5c94",brief:"Flanks in pairs and pursues your flight path."},
  bomber:{name:"Bomber",hull:10,radius:79,color:"#ffb052",brief:"Heads for the runway. Intercept before its bombing run."},
  crawler:{name:"Siege crawler",hull:6,radius:37,color:"#ff9857",brief:"Tracks your movement with a rotating twin turret."},
  walker:{name:"Missile walker",hull:8,radius:41,color:"#e399ff",brief:"Launches guided bolts. Use flares when warned."},
  generator:{name:"Shield generator",hull:9,radius:53,color:"#59f5ce",brief:"Shields nearby units. Destroy its rotating emitter first."},
  ghost:{name:"Stealth",hull:8,radius:50,color:"#a49dff",brief:"Fades from radar. Fire when the violet vanes light up."},
  gunship:{name:"Gunship",hull:23,radius:84,color:"#ff764b",brief:"Armoured gunship with dual plasma cannons and guided salvos."},
  turret:{name:"Power node",hull:7,radius:32,color:"#ff784b",brief:"Destroy both hull turrets to open the vent."},
  carrier:{name:"Mothership",hull:44,radius:260,color:"#ffc465",brief:"Deploys reinforcements. Fly below the hull to hit its vent."}
};
const teams={
  air:[[],["scout","scout"],["bomber","interceptor","scout"],["bomber","interceptor","interceptor","scout"],["interceptor","scout"]],
  ground:[[],["crawler","crawler"],["walker","crawler","crawler"],["generator","walker","crawler","walker"],["crawler","walker"]]
};
const between=(n,min,max)=>Math.max(min,Math.min(max,n));
const difference=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rangeTo=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
const horizontal=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const bearingTo=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y);
export function fieldUnit(g,e,i,override) {
  const team=teams[g.rotor?"ground":"air"][g.wave];
  const role=override||(g.operation==="scramble"&&i===2?"bomber":g.drill||team[i%team.length]);
  const unit=species[role];
  if(["warbringer","kraken","prime13","overlord","behemoth"].includes(role)||role==="titan"||role==="leviathan"){e.capital=true;e.armour=role==="titan"?8:16;}
  if(role==="caller")g.weather="Storm";
  const hull=Math.ceil(unit.hull*(g.difficulty==="Ace"?1.45:g.difficulty==="Rookie"?.65:1));
  Object.assign(e,{role,index:i,wing:i%2?1:-1,hp:hull,max:hull,action:"Patrol",
    bank:0,pitch:0,flash:0,damageFlash:0,evasion:0,breakTime:0,fire:3+i*.8,phase:i*1.93,
    turret:e.heading,charge:0,protect:null,stagger:0});
  // One escort group shares a sector. Other contacts stay dispersed.
  const leader=g.foes.find(other=>other!==e&&other.index===0&&!other.boss);
  if(!g.drill && g.wave!==4 && leader &&
      (role==="interceptor"||leader.role==="generator"&&i<=2)){
    e.leader=leader;
    const a=leader.heading+e.wing*1.8;
    e.goal.x=leader.goal.x+Math.sin(a)*(g.rotor?190:320);
    e.goal.y=leader.goal.y+Math.cos(a)*(g.rotor?190:320);
  }
  if(g.drill){
    const r=g.rotor?580:1250;
    e.goal.x=g.x+Math.sin(g.heading)*r;e.goal.y=g.y+Math.cos(g.heading)*r;
  }
  e.patrol={x:e.goal.x,y:e.goal.y};
  const ground=g.terrain.height(e.goal.x,e.goal.y);
  e.goal.z=e.ground?ground+12:Math.max(ground+(role==="bomber"?260:105),g.z+30);
  e.heading=bearingTo(e.goal,g);
  if(g.drill){Object.assign(e,e.goal);e.drop=0;}
}
export function blocked(g,p) {
  const steps=Math.min(32,Math.ceil(horizontal(g,p)/100));
  for(let i=1;i<steps;i++){
    const k=i/steps;
    if(g.terrain.height(g.x+(p.x-g.x)*k,g.y+(p.y-g.y)*k)>g.z+3+(p.z-g.z-3)*k)return true;
  }
  return false;
}
export function guidance(g){
  const units=g.foes.filter(e=>!e.shield&&!e.stealth);
  const generators=units.filter(e=>e.role==="generator"||e.role==="guard");
  g.jammed=g.staticUntil>g.t||!(g.ecm>g.t)&&units.some(e=>e.role==="jammer"&&e.t%9<4&&horizontal(g,e)<3600);
  for(const e of units){
    e.protect=!generators.includes(e)&&!e.boss?generators.find(gen=>horizontal(e,gen)<620)||null:null;
    e.occluded=rangeTo(g,e)<2600&&blocked(g,e);
  }
  if(!units.includes(g.pinned))g.pinned=null;
  const urgent=units.find(e=>e.role==="bomber"&&horizontal(e,g.base)<2800);
  const closest=units.sort((a,b)=>rangeTo(g,a)-rangeTo(g,b))[0];
  g.contact=g.pinned||units.find(e=>e.role==="dropship")||units.find(e=>e.node)||units.find(e=>e.boss)||urgent||closest?.protect||closest;
}
export function cycleContact(g) {
  const list=g.foes.filter(e=>!e.shield&&!e.stealth);
  if(!list.length)return;
  const index=list.indexOf(g.pinned||g.contact);
  g.pinned=list[(index+1)%list.length];
  g.contact=g.pinned;
}
function launchBolt(g,e,kind){
  const guided=kind==="seeker";
  const d=rangeTo(e,g),speed=guided?169:215+g.wave*38;
  const seconds=Math.max(.28,d/speed);
  const lead=guided?.17:.23+.11*g.wave;
  const origin={x:e.x,y:e.y,z:e.z+(e.ground?9:0)};
  const shot={...origin,kind,life:guided?7:seconds+.8,age:0,
    vx:(g.x-e.x)/seconds+g.vx*lead,vy:(g.y-e.y)/seconds+g.vy*lead,
    vz:(g.z+2-origin.z)/seconds+g.vz*lead};
  g.shots.push(shot);
  e.flash=.18;
  if(guided)g.effect("incoming");
}
function airUnit(g,e,dt,d) {
  const scout=e.role==="scout"||e.role==="swarm",heavy=e.role==="bomber";
  const lead=e.leader&&g.foes.includes(e.leader)?e.leader:null;
  const engaged=d<2500||lead&&rangeTo(g,lead)<2100;
  const pursuit={x:g.x+g.vx*.9,y:g.y+g.vy*.9};
  const targetHeight=Math.max(90,g.z+(scout?35:0));
  let aim=bearingTo(e,pursuit),z=targetHeight,speed=scout?155:heavy?86:180;
  const turnRate=scout?1.65:heavy?.4:1.24;
  const threatened=g.missiles.some(m=>m.target===e)||g.lock===e||e.damageFlash>0;
  e.stagger=Math.max(0,e.stagger-dt);
  if(threatened && !heavy&&!e.stagger && e.t>2.3){
    e.evasion=scout?1.55:1.16;
    e.stagger=5.7;
    e.veer=e.heading+e.wing*(scout?1.45:1.23);
  }
  if(e.role==="interceptor"&&lead&&!engaged&&e.t>3){
    // Staggered formation on the leader's outside wing.
    const offset=e.wing*185;
    const anchor={x:lead.x+Math.cos(lead.heading)*offset-Math.sin(lead.heading)*140,
      y:lead.y-Math.sin(lead.heading)*offset-Math.cos(lead.heading)*140};
    aim=horizontal(e,anchor)<35?lead.heading:bearingTo(e,anchor);
    speed=between(90+horizontal(e,anchor)*.38,88,217);
    e.action="Formation";z=lead.z+33;
  }else if(heavy){
    const dist=horizontal(e,g.base);
    e.action=e.breakTime>0?"Regroup":"Bomb run";
    aim=e.breakTime>0?e.exit:bearingTo(e,g.base);
    z=g.base.z+270;
    if(dist<190&&!e.breakTime){
      e.breakTime=13;e.exit=e.heading+.32;
      g.shots.push({x:e.x,y:e.y,z:e.z,kind:"bomb",age:0,life:3.5,vx:(g.base.x-e.x)/3.2,
        vy:(g.base.y-e.y)/3.2,vz:(g.base.z-e.z)/3.2});
      g.effect("incoming");
    }
  }else if(e.evasion>0){
    e.action="Evade";e.evasion=Math.max(0,e.evasion-dt);
    aim=e.veer;z=e.z+e.wing*120;speed+=48;
  }else if(lead&&!engaged){
    e.action="Escort";
    const station={x:lead.x+Math.cos(lead.heading)*e.wing*280-Math.sin(lead.heading)*130,
      y:lead.y-Math.sin(lead.heading)*e.wing*280-Math.cos(lead.heading)*130};
    aim=bearingTo(e,station);speed=between(horizontal(e,station)*.8,67,210);z=lead.z+36;
  }else if(e.breakTime>0 || d<230){
    if(!e.breakTime){e.breakTime=2.55;e.exit=e.heading+e.wing*.69;}
    e.action="Break";aim=e.exit;z=e.z+95;
  }else if(engaged||e.pursuing&&d<4200){
    e.pursuing=true;
    e.action=scout?"Harass":d>980?"Flank":"Pursuit";
    aim+=scout?Math.sin(e.t*1.76+e.phase)*.52:e.wing*between((d-880)/1300,0,.82);
    z+=Math.sin(e.phase+e.t*.9)*72;
    speed=between(g.speed*.8+25,88,scout?195:265);
  }else{
    e.pursuing=false;
    e.action="Patrol";
    aim=bearingTo(e,e.patrol)+e.wing*between(1.96-horizontal(e,e.patrol)/930,0,2);
    z=e.goal.z+Math.sin(e.t+e.phase)*38;
    speed=110;
  }
  e.breakTime=Math.max(0,e.breakTime-dt);
  if(e.role==="swarm"){speed=194;aim+=.65*Math.sin(3.2*e.t+e.phase);z+=31*Math.sin(e.t*3);}
  if(e.role==="elite"){speed=218;aim+=.48*Math.sin(e.t*4);}
  if(e.role==="razor"){speed=264;aim+=.29*Math.sin(e.t*4);z+=48*Math.cos(e.t*1.7);}
  if(e.capital){speed=49;z+=110;}
  if(e.role==="destroyer"){speed=66;z+=135;}
  const rate=between(difference(aim-e.heading),-turnRate,turnRate);
  e.bank+=(between(rate*.69,-1,1)-e.bank)*dt*4;
  e.heading+=rate*dt;
  e.x+=Math.sin(e.heading)*speed*dt;e.y+=Math.cos(e.heading)*speed*dt;
  const vz=between(z-e.z,-57,67);
  e.z=Math.max(g.terrain.height(e.x,e.y)+50,e.z+vz*dt);
  e.pitch=Math.atan2(vz,speed);
}
function surfaceUnit(g,e,dt,d){
  const aim=bearingTo(e,g);
  e.turret+=between(difference(aim-e.turret),-1.9,1.9)*dt;
  e.deployBeam=Math.max(0,e.deployBeam-dt);
  if(e.role==="generator"){e.action="Project shield";return;}
  const walker=e.role==="walker"||e.role==="siege";
  let course,speed;
  if(e.role==="crawler"&&["assault","final"].includes(g.operation)){
    e.action="Siege";course=bearingTo(e,g.base);speed=10;
    if(horizontal(e,g.base)<140){
      speed=0;e.siege=(e.siege||0)+dt;
      if(e.siege>5){e.siege=0;g.base.hp=Math.max(0,g.base.hp-10);g.burst(g.base,false);if(!g.base.hp)g.finish("Airport overrun");}
    }
  }else if(e.leader&&g.foes.includes(e.leader)){
    e.action="Guard";
    course=bearingTo(e,e.leader)+e.wing*(horizontal(e,e.leader)<270?1.8:1.15);
    speed=walker?9:14;
  }else if(d>1190){
    e.action="Patrol";
    course=bearingTo(e,e.patrol)+e.wing*(horizontal(e,e.patrol)<85?1.8:.78);
    speed=walker?6:9;
  }else if(d<270||e.damageFlash>.05){
    e.action="Withdraw";course=aim+Math.PI;speed=walker?16:24;
  }else{
    e.action=walker?"Track":"Advance";course=aim+Math.sin(e.t*.65+e.phase)*.65;
    speed=walker?5:13;
  }
  e.heading+=between(difference(course-e.heading),-.95,.95)*dt;
  const dx=speed*Math.sin(e.heading)*dt,dy=speed*Math.cos(e.heading)*dt;
  const h=g.terrain.height(e.x+dx,e.y+dy);
  if(g.terrain.base+h<=0 || Math.abs(h+12-e.z)>5){e.heading+=Math.PI;return;}
  e.x+=dx;e.y+=dy;e.z=h+12;
  e.stride=(e.stride||0)+dt*speed*.27;
}
export function invaders(g,dt){
  for(const e of g.foes.slice()){
    e.t+=dt;
    if(e.disabled>0){e.disabled-=dt;e.action="EMP";continue;}
    e.pulse=Math.max(0,(e.pulse||0)-dt);
    e.flash=Math.max(0,(e.flash||0)-dt);
    e.damageFlash=Math.max(0,(e.damageFlash||0)-dt);
    const target=e.role==="reaper12"&&g.pilots?.some(p=>p.lifted&&!p.down)?
      g.pilots.filter(p=>p.lifted&&!p.down).sort((a,b)=>a.hp/a.maxHull-b.hp/b.maxHull)[0]:(g.partners||[]).reduce((a,p)=>p.lifted&&!p.down&&(!a.lifted||rangeTo(p,e)<rangeTo(a,e))?p:a,g);
    const d=rangeTo(target,e);
    if(e.role==="core"){e.heading+=dt;e.weak=true;continue;}
    if(e.role==="wraith"&&!(e.drop>0)){
      e.weak=e.t%9>6;e.stealth=e.t%9<6&&e.t>2&&d>320;
      if(e.stealth){airUnit(target,e,dt,d);e.action="Ambush";e.fire=.32;continue;}
    }
    if(e.role==="ghost"){
      e.stealth=(e.t%8)>4.7&&d>280;
      if(e.stealth){e.action="Cloak";airUnit(target,e,dt,d);continue;}
    }
    if(e.role==="scout"&&g.operation==="contact"&&e.t>27&&!g.called&&d<2000){
      g.called=true;g.launch(g.carrier,4,"interceptor");g.effect("incoming");
    }
    if(e.drop>0){
      e.drop=Math.max(0,e.drop-dt);
      const k=1-e.drop/2,f=k*k*(3-2*k);
      for(const n of ["x","y","z"])e[n]=e.start[n]*(1-f)+e.goal[n]*f;
      e.z=Math.max(e.z,g.terrain.height(e.x,e.y)+50);
      continue;
    }
    if(horizonAction(g,e,target,d,dt))continue;
    if(e.role==="phantom12"){
      e.stealth=e.t%10<6&&d>275;e.weak=e.t%10>=6&&e.t%10<8;
      if(e.stealth){
        const dest={x:target.x-175*Math.sin(target.heading),y:target.y-175*Math.cos(target.heading)};
        const a=bearingTo(e,dest);e.heading=a;e.fire=.45;e.action="Ambush";
        e.x+=dt*255*Math.sin(a);e.y+=dt*255*Math.cos(a);
        e.z=Math.max(g.terrain.height(e.x,e.y)+55,e.z+between(target.z-e.z,-55,55)*dt);continue;
      }
    }
    if(e.role==="tempest12"){
      e.weak=e.t%9<3;g.weather="Storm";e.pulse=e.weak?0:.28;
      if(e.t%9<dt)g.effect("thunder");
      if(!e.weak&&d<640)target.staticUntil=target.t+.4;
    }
    if(e.role==="behemoth")e.weak=Math.abs(Math.sin(e.heading-bearingTo(e,target)))>.81;
    if(e.role==="overlord"){
      e.weak=e.t%12>9;
      if(e.t%12<dt)for(const wing of g.foes)if(!wing.boss&&wing!==e)wing.fire=.3;
    }
    if(e.role==="colossus"){
      e.weak=e.t%12>8;e.turret=bearingTo(e,target);e.heading=bearingTo(e,g.base);
      e.action=e.weak?"Brace":"Advance";e.stride=e.t*2;
      if(!e.weak){e.x+=dt*12*Math.sin(e.heading);e.y+=dt*12*Math.cos(e.heading);}
      else if(horizontal(e,g.base)<2000)g.base.hp=Math.max(0,g.base.hp-2*dt);
      if(!g.base.hp)return g.finish("Defences breached");
      e.z=g.terrain.height(e.x,e.y)+24;
    }
    if(e.role==="mk2"){
      e.weak=e.t%10>7;
      if(e.weak){
        e.pitch=(e.t%10-7)*Math.PI*2/3;
        e.z=Math.max(g.terrain.height(e.x,e.y)+56,e.z+Math.sin(e.pitch)*185*dt);
        e.x+=Math.sin(e.heading)*Math.cos(e.pitch)*185*dt;e.y+=Math.cos(e.heading)*Math.cos(e.pitch)*185*dt;
        e.action="Loop";continue;
      }
    }
    if(e.role==="queen"||e.role==="nest"||e.role==="titan"){
      e.deploy-=dt;e.weak=e.deploy<3;e.action=e.weak?"Launching":"Fabricate";
      if(e.deploy<=0&&g.foes.length<8&&!g.drill){
        for(const side of e.ground?[1]:[-1,1]){
          const drone=g.spawn();drone.ground=false;drone.goal={x:e.x+side*175,y:e.y+85};
          fieldUnit(g,drone,g.foes.length,"swarm");Object.assign(drone,drone.goal);
          drone.wing=side;drone.heading=e.heading;
        }
        e.deploy=18;g.effect("incoming");
      }
      if(e.ground){e.heading+=.24*dt;continue;}
    }
    if(e.role==="harvester"||e.role==="siege"){
      const walker=e.role==="siege";
      if(walker)surfaceUnit(g,e,dt,d);
      e.weak=e.t%10>6;e.action=e.weak?(walker?"Charge":"Siphon"):"Store energy";
      if(e.weak)g.base.hp=Math.max(0,g.base.hp-dt*(walker?1.1:1.65));
      if(!g.base.hp)return g.finish("Power grid lost");
      if(!walker)continue;
    }
    if(e.role==="leviathan")e.weak=Math.cos(bearingTo(e,target)-e.heading)<-.56;
    if(e.role==="caller"){e.weak=e.t%8<2;if(e.t%8<dt)g.effect("thunder");}
    if(e.role==="elite"&&e.t>(e.decoy||0)){
      const threat=(g.pilots||[g]).find(p=>p.missiles.some(m=>m.target===e&&rangeTo(e,m)<460));
      if(threat){
        const m=threat.missiles.find(m=>m.target===e);
        threat.missiles.splice(threat.missiles.indexOf(m),1);e.decoy=e.t+8;e.flash=.54;
        g.burst({x:m.x,y:m.y,z:m.z},false);e.evasion=1.5;e.veer=e.heading+1.8;
      }
    }
    if(e.role==="burrow"){
      const k=e.t%10;
      const buried=between(Math.min(k-5,10-k),0,1);
      e.stealth=buried>.83;
      if(buried>0){
        e.x+=dt*34*Math.sin(e.heading);e.y+=dt*34*Math.cos(e.heading);
        e.z=g.terrain.height(e.x,e.y)+12-46*buried;e.action="Tunnel";continue;
      }
      e.z=g.terrain.height(e.x,e.y)+12;
    }
    if(e.role==="jammer"){e.action=e.t%9<4?"Jam radar":"Cooling";e.heading+=dt;continue;}
    if(e.role==="warbringer"||e.role==="kraken"||e.role==="artillery"||e.role==="destroyer"&&g.asset){
      const site=g.asset||g.base;
      e.heading=e.turret=bearingTo(e,site);e.action="Barrage";
      if(e.role==="destroyer")e.z=e.goal.z+110+Math.sin(e.t)*20;
      e.salvo=(e.salvo??18)-dt;
      e.charge=between(1-e.salvo/3,0,1);
      if(e.salvo<=0){
        e.salvo=14;
        g.shots.push({x:e.x,y:e.y,z:e.z+16,age:0,life:3.5,kind:"bomb",asset:!!g.asset,
          vx:(site.x-e.x)/3.2,vy:(site.y-e.y)/3.2,vz:(site.z-e.z-16)/3.2});
        g.effect("incoming");
      }
      if(e.role==="artillery")continue;
    }
    if(e.role==="guard"){
      const lead=g.foes.filter(p=>!p.boss&&p!==e&&p.role!=="guard").sort((a,b)=>b.max-a.max)[0];
      if(lead){e.x=lead.x+120*Math.sin(e.t);e.y=lead.y+120*Math.cos(e.t);e.z=lead.z+58;
        e.heading=e.t;e.action="Protect";continue;}
    }
    if(e.boss){
      e.z=e.homeZ+10*Math.sin(e.t);
      if(e.shield)continue;
      carrierStep(target,e,dt);
      if(target.result)return;
      if(horizontal(e,target)>1120)continue;
      if(!e.revealed){e.revealed=true;startScene(g,"reveal");return;}
      if(!e.ward&&!g.practice && (e.deploy-=dt)<=0 && g.foes.length<5){
        g.launch(e,g.foes.length);e.deploy=7;
      }
    }else if(e.role==="foundry"){
      e.heading+=dt*.12;e.turret=bearingTo(e,target);e.action="Defend base";
    }else if(e.role==="dropship"){
      const home=g.foes.find(p=>p.role==="foundry")||e.goal;
      const a=e.t*.16;
      e.x=home.x+410*Math.cos(a);e.y=home.y+410*Math.sin(a);
      e.z=g.terrain.height(e.x,e.y)+135+24*Math.sin(e.t);
      e.action="Deploy troops";e.heading=-a;
      e.deploy-=dt;
      if(e.deploy<=0&&g.foes.length<8){
        const walker=g.spawn();
        walker.ground=true;
        walker.goal={x:e.x,y:e.y,z:g.terrain.height(e.x,e.y)+12};
        fieldUnit(g,walker,3,"walker");Object.assign(walker,walker.goal);
        walker.deployBeam=2;walker.landing=2;walker.z=walker.dropFrom=e.z;
        e.deploy=20;g.effect("incoming");
      }
    }else if(e.landing>0){
      e.landing=Math.max(0,e.landing-dt);
      e.z=e.goal.z+(e.dropFrom-e.goal.z)*e.landing*.5;e.action="Deploy";continue;
    }else if(e.node){
      const a=g.r.angle+Math.PI*(g.fortress?1/3:.5)*e.node+e.t*.11;
      e.x=g.carrier.x+Math.sin(a)*172;e.y=g.carrier.y+Math.cos(a)*172;e.z=g.carrier.z-59+(g.fortress?40*Math.sin(e.t*.6+e.node):0);
      e.turret=e.heading=bearingTo(e,target);e.action="Guard vent";
    }else if(e.role==="kraken"){e.turret=bearingTo(e,target);}
    else if(e.ground){if(!["siege","colossus"].includes(e.role))surfaceUnit(target,e,dt,d);}
    else if(e.role!=="destroyer"||!g.asset)airUnit(target,e,dt,d);
    const guided=["scorpion13","reaper12","colossus","tempest12"].includes(e.role)||e.capital||e.role==="siege"||e.role==="wraith"||e.role==="caller"||e.node===1||e.role==="gunship"&&Math.sin(e.t)>0||e.role==="walker"||e.role==="interceptor"&&g.wave>=3;
    if(e.role==="generator"||e.role==="bomber")continue;
    const angle=Math.abs(difference(bearingTo(e,target)-(e.ground?e.turret:e.heading)));
    const firing=!(target.ecm>target.t)&&d<(target.rotor?1050:1950)*(target.stealthKit?.68:1) && (e.boss||angle<.69) && !blocked(target,e);
    e.fire=Math.max(0,e.fire-dt);
    e.charge=firing?between(1-e.fire,0,1):0;
    if(firing && !e.fire){
      launchBolt(target,e,guided?"seeker":"plasma");
      if((e.role==="gunship"||e.role==="destroyer")&&!guided){launchBolt(target,e,"plasma");target.shots.at(-1).vx+=7;}
      e.fire=((e.role==="gunship"?2.4:e.boss?2.1:guided?6:5-g.wave*.68)+Math.random())*
        (g.difficulty==="Ace"?.74:g.difficulty==="Rookie"?1.45:1);
    }
  }
  guidance(g);
}
export function incoming(g,dt,keys){
  g.flareWait=Math.max(0,g.flareWait-dt);
  if(keys.has("KeyF")&&!g.flareWait){
    g.flareWait=g.modules?.includes("flares")?4:6;g.flareAt=g.t;g.effect("flare");
    for(let i=0;i<14;i++){
      const a=g.heading+Math.PI+(i%2?1:-1)*(.45+i*.041);
      g.flares.push({x:g.x,y:g.y,z:g.z+2,vx:Math.sin(a)*67,vy:Math.cos(a)*67,vz:31-i*4,life:2.2});
    }
  }
  for(const f of g.flares){
    f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.vz-=dt*15;f.life-=dt;
  }
  g.flares=g.flares.filter(p=>p.life>0);
  g.alert=null;
  for(const s of g.shots){
    s.age+=dt;
    if(s.kind==="seeker"){
      if(!s.diverted&&(g.t-g.flareAt<1.15||g.ecm>g.t)){
        s.diverted=true;s.life=Math.min(s.life,.63);
        s.vx+=Math.cos(g.heading)*245;s.vy-=Math.sin(g.heading)*245;s.vz+=47;
      }
      if(!s.diverted){
        if(!s.warned){s.warned=true;g.effect("incoming",{pan:Math.sin(bearingTo(g,s)-g.heading)});}
          g.alert=s;
        const speed=g.rotor?172:268;
        const d=Math.max(1,rangeTo(s,g));
        for(const k of ["x","y","z"])s["v"+k]+=((g[k]-s[k])/d*speed-s["v"+k])*dt*2.65;
      }
    }
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.life-=dt;
    if(s.kind==="bomb"){
      if(s.age>=3.19){
        if(s.asset&&g.asset){
          g.asset.hp=Math.max(0,g.asset.hp-20);s.life=0;g.burst(g.asset,false);continue;
        }
        g.base.hp=Math.max(0,g.base.hp-20);s.life=0;
        g.burst(g.base,false);
        if(g.base.hp<=0){g.finish("Airport overrun");return;}
      }
    }else if(s.z<g.terrain.height(s.x,s.y)){s.life=0;}
    else if(!s.diverted && rangeTo(g,s)<(s.kind==="seeker"?32:42)){
      g.hp=Math.max(0,g.hp-(s.kind==="seeker"?19:5+g.wave*2));
      g.hit=.35;s.life=0;g.effect("damage");
      if(!g.hp){g.finish("Hull breach");return;}
    }
  }
  g.shots=g.shots.filter(s=>s.life>0);
}

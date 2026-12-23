import {conditions13,updateSystems13} from "./flight-piloting.js";
import {horizonKill,challenges13} from "./flight-horizon.js";
import {controlAssist,flyHome} from "./flight-assist.js";
import {cellKill,teamOps} from "./flight-supercell.js";
import {thunderInit,thunderKill} from "./flight-thunder.js";
import {auxiliary,hardpoints} from "./flight-storm.js";
import {peaceful,waveRoles,waveMode,sectorKill} from "./flight-campaign.js";
import {equip,service,wingStep,duelHit,callOrder} from "./flight-sortie.js";
import {setOperation,sceneStep,startScene,missionStep,tour} from "./flight-missions.js";
import {fieldUnit,invaders,incoming,cycleContact} from "./flight-combat.js";
// Arcade simulation in metres, seconds and radians. The tracking store is never used.
import runways from "./runways.js";
import {strip} from "./runway-evidence.js";
import {aircraftIcon} from "./tracking.js";

export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);

export function airfield(card) {
  const centre=card.data?.airport_position||card.data?.centre;
  return (runways[card.icao]||[]).flatMap(row=>[row[0],row[3]].map(end=>{
    const r=strip({icao:card.icao,data:{centre}},end);
    if (!r) return;
    const {x,y}=r.at(0),angle=r.angle*Math.PI/180;
    const s=Math.sin(angle),c=Math.cos(angle);
    return {x:x*1000,y:y*1000,end,angle,width:row[6]||35,len:r.len*1000,
      point:(along,side,z=0)=>({x:x*1000+s*along+c*side,y:y*1000+c*along-s*side,z}),
      relative:p=>[(p.x-x*1000)*s+(p.y-y*1000)*c,(p.x-x*1000)*c-(p.y-y*1000)*s]};
  })).filter(Boolean);
}

export async function landscape(icao,field) {
  const image=new Image();
  image.src=new URL("terrain/"+icao+"-height.png",import.meta.url).href;
  await image.decode();
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext("2d");
  ctx.drawImage(image,0,0);
  const bytes=ctx.getImageData(0,0,256,256).data;
  const grid=new Float32Array(65536),base=bytes[4*32896]*12;
  const radius=Math.max(1800,...field.map(r=>Math.hypot(r.x,r.y)+400));
  for(let i=0;i<grid.length;i++) {
    const d=Math.hypot(i%256-128,(i>>8)-128)*250;
    grid[i]=(bytes[i*4]*12-base)*clamp((d-radius)/1500,0,1);
  }
  function height(x,y) {
    const u=clamp(128+x/250,0,254.999),v=clamp(128-y/250,0,254.999);
    const i=Math.floor(u)+256*Math.floor(v),a=u%1,b=v%1;
    return (grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+256]*(1-a)+grid[i+257]*a)*b;
  }
  return {height,grid,base,icao};
}

export function profile(code,mode) {
  const kind=mode==="strike"?"Helicopter":mode==="intercept"?"Military aircraft":aircraftIcon(code)[0];
  const rotor=mode==="strike"||mode==="free"&&kind==="Helicopter";
  const jet=mode==="intercept"||kind==="Military aircraft";
  const light=kind==="Light aircraft";
  const rotate=rotor?0:jet?66:light?26:kind.includes("urboprop")?40:kind==="Business jet"?49:64;
  const twin=mode==="free"&&(kind==="Twin turboprop"||/^(BE5.|C3..|C4..|PA34|PA44|DA42|DA62)$/.test(code));
  const prop=mode==="free"&&(light||kind.includes("urboprop")||/^(C130|C30J|A400)$/.test(code));
  const fixed=rotor||light&&!twin||mode==="free"&&/^(C208|PC6T)$/.test(code);
  const wide=kind==="Wide-body"||kind==="Freighter";
  const deck=rotor?"Rotorcraft":jet?"Interceptor":light?"Trainer":prop?"Utility":"Transport";
  return {rotor,jet,rotate,light,prop,twin,wide,fixed,deck,top:rotor?80:jet?238:light?84:rotate*3.8,
    label:mode==="strike"?"Viper · Attack helicopter":mode==="intercept"?"Falcon · Interceptor":kind};
}

// The jet rotates around its own axes. Its forward vector passes through
// vertical without a pitch clamp, Euler singularity or automatic levelling.
function rotateAxes(a,b,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for(let i=0;i<3;i++) [a[i],b[i]]=[a[i]*c+b[i]*s,b[i]*c-a[i]*s];
}
function yawAxes(g,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const v of [g.forward,g.up,g.right]) [v[0],v[1]]=[v[0]*c+v[1]*s,v[1]*c-v[0]*s];
}

export const vent=e=>e.boss?{x:e.x,y:e.y,z:e.z-62}:e;
export const coreVisible=(g,e)=>!e.shield&&!e.ward && Math.hypot(g.x-e.x,g.y-e.y)<1120 && g.z<e.z-108;

export class Flight {
  constructor(field,terrain,mode,code,end,effect=()=>{},settings={}) {
    const r=field.find(r=>r.end===end)||field[0];
    Object.assign(this,r.point(32,0),profile(code,mode),{r,field,terrain,mode,code,effect,
      heading:r.angle,pitch:0,bank:0,speed:0,power:0,vz:0,t:0,air:false,
      wave:0,hp:100,score:0,ammo:6,reload:0,salvo:0,missiles:[],gunHeat:0,gunWait:0,acquired:0,foes:[],shots:[],sparks:[],cool:0,flash:0,hit:0,cleared:0});
    this.kills=0;this.wrecks=[];this.difficulty=settings.difficulty||"Normal";this.colour=settings.colour||"Ice";
    this.level();
    this.vx=this.vy=this.side=0;
    this.sim=settings.handling==="Simulation";
    this.sensitivity=clamp(Number(settings.sensitivity)||1,.35,1.75);
    this.invert=!!settings.invert;
    this.weather=settings.weather||"Clear";
    this.chase=!!settings.chase;
    this.gear=1;this.gearTarget=1;
    this.rollRate=this.pitchRate=this.yawRate=this.load=0;
    this.afterburner=this.airbrake=this.stall=false;
    this.trail=[];this.plumes=[];this.blasts=[];
    this.base={...r.point(r.len*.45,0),z:0,hp:100};
    this.flares=[];this.flareAt=-Infinity;this.flareWait=0;this.tracers=[];this.impacts=[];
    setOperation(this,settings.operation);
    thunderInit(this,settings.history);
    this.fuel=this.operation==="fuel13"?37:settings.fuel&&!settings.arena?100:null;
    this.rescues=this.losses=this.fired=this.hits=this.compression=0;
    this.colour=settings.colour||"Ice";
    this.competitive=!!settings.arena||this.operation==="race"||settings.operation==="race";
    equip(this,this.competitive?0:settings.kit,this.competitive?"Standard":settings.weapon,this.competitive?[]:settings.modules);
    this.fov=settings.fov||76;
    this.arenaMode=settings.arenaMode;
    this.pattern=settings.pattern||"Plain";this.keyScale=settings.keyScale||1;
    this.racks=hardpoints(this.competitive||mode==="free"?[]:settings.racks);
    this.tail=String(settings.tail||"").toUpperCase().replace(/[^A-Z0-9-]/g,"").slice(0,8);
    this.readyIn=[0,0];this.payload=[];this.assists=0;this.stress=0;this.spin=0;this.terrainHold=false;
    if(this.arenaMode==="bases")this.bases=[-1,1].map(side=>({...r.point(3650,side*2150),hp:100,wait:0}));
    this.easy=!this.competitive&&settings.handling==="Easy";
    this.aimHelp=this.competitive?0:clamp(Number(settings.aimHelp??(this.easy?.8:0)),0,1);
    this.fill=!!settings.fill&&!this.competitive;
    this.autoFire=!this.competitive&&!!settings.autoFire;
    this.decal=settings.decal||"";this.teams=!!settings.teams;
    this.arena=!!settings.arena;
    this.drill=null;this.pinned=null;this.flashSide=1;
    this.sampleAt=0;this.agl=0;this.rotorAngle=0;
  }
  skipScene(){if(this.scene)sceneStep(this,0,true);}
  cycleTarget(){cycleContact(this);}
  toggleGear() {
    if(!this.fixed && this.air && (this.agl>2||!this.gearTarget)){
      this.gearTarget=1-this.gearTarget;
      this.effect("gear");
    }
  }
  level() {
    const s=Math.sin(this.heading),c=Math.cos(this.heading);
    this.forward=[s,c,0];this.right=[c,-s,0];this.up=[0,0,1];
    this.bank=this.pitch=this.rollRate=this.pitchRate=this.yawRate=0;
  }
  fly(dt,roll,stick,yaw) {
    if(this.sim){
      // Damped angular rates, with less control authority close to the stall.
      const authority=this.rotor?1:clamp(this.speed/this.rotate,.38,1);
      const blend=1-Math.exp(-dt*(this.jet?7:this.rotor?5:4));
      this.rollRate+=(roll*authority-this.rollRate)*blend;
      this.pitchRate+=(stick*authority-this.pitchRate)*blend;
      this.yawRate+=(yaw-this.yawRate)*blend;
      roll=this.rollRate;stick=this.pitchRate;yaw=this.yawRate;
    }
    // A held input changes attitude. Releasing it stops the angular rate.
    if(this.jet && this.air) {
      rotateAxes(this.right,this.up,-roll*2.4*dt);
      rotateAxes(this.forward,this.up,stick*.94*dt);
      const coordinated=roll?0:Math.sin(this.bank)*Math.max(0,Math.cos(this.bank))*
        (this.sim?clamp(60/Math.max(50,this.speed),.22,.68):.72);
      yawAxes(this,(yaw*.63+(this.manoeuvre?0:coordinated))*dt);
      const [x,y,z]=this.forward;
      if(Math.hypot(x,y)>.00001)this.heading=Math.atan2(x,y);
      this.pitch=Math.asin(clamp(z,-1,1));
      this.bank=Math.atan2(-this.right[2],this.up[2]);
    } else {
      this.heading+=dt*(yaw*(this.rotor?1.15:.5)+(this.rotor?0:this.air?Math.tan(this.bank)*(this.sim?9.81/Math.max(20,this.speed):.42):roll*.26));
      this.bank=this.air?clamp(this.bank+roll*dt*(this.rotor?.75:.94),-.85,.85):0;
      this.pitch=this.air?clamp(this.pitch+stick*dt*(this.rotor?.54:.36),-.57,.55):0;
      if(this.jet)this.level();
    }
  }
  finish(result,win=false) {
    if(!win&&this.lose&&["Left the local flying area","Runway excursion","Gear-up landing","Hard landing","Hull breach","Pulse strike"].includes(result))return this.lose(result);
    this.result=result;
    this.win=win;this.finale=win&&this.mode!=="free"?2.25:0;
    if(win&&this.operation!=="eye"&&!this.fortress&&this.carrier&&!this.carrier.hp)startScene(this,"collapse");
    else this.effect(win?"success":"boom");
  }
  spawn(boss=false) {
    const direct=this.practice||this.operation==="tempest";
    const range=boss?(direct?(this.rotor?2180:3500):this.rotor?3200:6800):1150+Math.random()*600;
    const a=this.heading+(direct&&boss?0:(Math.random()-.5)*(boss?.14:.76));
    const x=clamp(this.x+range*Math.sin(a),-23200,23200),y=clamp(this.y+range*Math.cos(a),-23200,23200);
    const ground=this.mode==="strike"&&!boss;
    const z=this.terrain.height(x,y)+(ground?12:0);
    const health=boss?44:3+this.wave;
    const enemy={x,y,role:boss?"carrier":"scout",z:ground?z:Math.max(z+130,this.z+(boss?90:0)),ground,boss,
      hp:health,max:health,t:0,phase:this.foes.length*2,fire:3+Math.random()*2,deploy:6,
      heading:a+Math.PI};
    if(boss){
      enemy.z=Math.max(z+(this.rotor?295:490),this.z+(this.rotor?240:320));
      enemy.homeZ=enemy.z;
    }
    this.serial=(this.serial||0)+1;enemy.uid=this.serial;
    this.foes.push(enemy);
    return enemy;
  }
  burst(p,big) {
    this.blasts.push({x:p.x,y:p.y,z:p.z,time:this.t,big});
    this.effect("boom",{range:distance(this,p),pan:Math.sin(Math.atan2(p.x-this.x,p.y-this.y)-this.heading)});
    for(let i=0;i<(big?120:36);i++) {
      const v=(big?370:120)*Math.random(),a=Math.random()*6.28;
      this.sparks.push({x:p.x,y:p.y,z:p.z,vx:v*Math.cos(a),vy:v*Math.sin(a),vz:v*(Math.random()-.32),life:.5+Math.random()});
    }
  }
  damage(e,power,shooter=this) {
    // All cockpits shoot into the host's single enemy list and team score.
    if(this.leader)return this.leader.damage(e,power,this);
    if(this.arena)return duelHit(this,e,power,shooter);
    if(!this.foes.includes(e)||e.shield||e.stealth||e.boss&&e.ward||e.drop>0)return;
    if(this.operation==="dawn"&&!this.scanned)return;
    if(e.protect && this.foes.includes(e.protect)){
      e.protect.pulse=.32;this.effect("shield");return;
    }
    if([1,6,8,12].includes(power)){this.stats.hits++;shooter.hits++;}
    if(shooter.id!=null){
      e.contributors||=[];
      if(!e.contributors.includes(shooter.id))e.contributors.push(shooter.id);
    }
    e.damageFlash=.19;
    if(power<=12&&((shooter.duty==="Air superiority"&&!e.ground)||(shooter.duty==="Ground attack"&&e.ground)||shooter.duty==="Heavy assault"&&e.max>=20))power*=1.22;
    if(e.weak&&power<=12){power*=1.75;e.pulse=.32;}
    if(e.armour>0&&!e.weak&&power<=12){
      e.armour=Math.max(0,e.armour-power);e.pulse=.38;
      this.effect(e.armour?"shield":"rupture");return;
    }
    if(e.boss && e.hp>e.max*.5 && e.hp-power<=e.max*.5 && e.hp>power){
      this.effect("rupture");e.deploy=Math.min(e.deploy,1.4);
    }
    e.hp=Math.max(0,e.hp-power);
    if(e.hp)return;
    for(const p of this.pilots||[])if(p!==shooter&&e.contributors?.includes(p.id))p.assists++;
    this.stats.kills++;shooter.kills++;
    if(e.role==="bomber")this.stats.bombers++;
    if(e.role==="dropship")callOrder(this,"Dropship down · Clear the base");
    if(e.role==="foundry")callOrder(this,"Foundry destroyed · Sweep for survivors");
    if(!e.boss){
      this.wrecks.push({x:e.x,y:e.y,z:e.z,t:this.t,role:e.role,ground:e.ground,heading:e.heading});
      if(e.capital){
        this.wrecks.at(-1).capital=true;
        if(!this.drill&&!e.tier)for(let i=0;i<2;i++)this.launch(e,i,"swarm");
      }
    }
    this.burst(e,e.boss);this.score+=e.boss?1000:100*this.wave;
    this.foes.splice(this.foes.indexOf(e),1);
    for(const unit of this.foes)if(unit.protect===e)unit.protect=null;
    this.lock=this.seeking=null;this.acquired=0;
    this.missiles=this.missiles.filter(m=>m.target!==e);
    if(e.role==="caller"&&!this.foes.some(p=>p.role==="caller"))this.weather="Clear";
    if(horizonKill(this,e)||cellKill(this,e)||thunderKill(this,e))return;
    if(this.operation==="final"){
      if(e.boss){
        this.escape=this.rotor?38:20;this.stage=5;this.foes=[];this.shots=[];this.phase="ESCAPE";this.effect("charge");
      }else if(this.stage===1){
        if(this.foes.some(p=>p.role==="generator"))this.phase="HIT GENERATOR";
        else this.phase="CLEAR INVASION";
        if(this.foes.length===1){
          this.stage=2;this.checkpoint=2;this.carrier.shield=false;this.phase="ENTER STORM";
          this.effect("wave");
        }
      }else if(this.stage===3&&!this.foes.some(p=>p.node)){
        this.stage=4;this.checkpoint=3;this.carrier.ward=false;this.phase="HIT VENT";this.effect("gate");callOrder(this,"Defences offline · Strike from below");
      }
      return;
    }
    if(this.operation==="extraction"&&this.foes.length===1)return;
    if(sectorKill(this))return;
    if(["escort","run"].includes(this.operation)&&this.foes.length===1)return;
    if((this.operation==="nightwatch"||this.operation==="breach"||tour[this.operation])&&this.foes.length===1){
      if(["rescue","arrow","one"].includes(this.operation)){this.stage=2;this.checkpoint=1;this.effect("gate");return;}
      return this.finish("Mission complete",true);
    }
    if(this.operation==="scramble"&&this.stats.bombers===2)return this.finish("Airport defended",true);
    if(this.operation==="blackout"&&this.foes.length===1)return this.finish("Sector secured",true);
    if(this.drill) return this.finish("Training complete",true);
    if(e.boss) return this.finish("Mothership destroyed",true);
    if(this.carrier.shield && this.foes.length===1) {
      this.foes=[];this.hp=Math.min(this.maxHull,this.hp+24);this.cleared=this.t+3;
    }
  }
  weapons(dt,keys) {
    this.salvo=Math.max(0,this.salvo-dt);
    if(this.reload>0 && (this.reload=Math.max(0,this.reload-dt))<1e-7) {
      this.ammo=6;this.reload=0;this.effect("ready");
    }
    if(this.gunWait>0) {
      this.gunWait=Math.max(0,this.gunWait-dt);
      if(this.gunWait<1e-7){this.gunWait=this.gunHeat=0;}
    } else if(keys.has("Space")||this.autoFire&&this.lock&&!this.lock.protect) {
      this.gunHeat+=dt*(this.modules.includes("cooling")?.72:1);
      if(this.cool<=0){
        this.fired++;(this.leader||this).stats.shots++;this.effect("gun");this.flash=.055;this.cool=this.damageMode==="WEAPONS"||this.damageMode==="CONTROLS"?.19:.095;
        const e=this.lock;
        const dir=this.jet?this.forward:[Math.sin(this.heading)*Math.cos(this.pitch-.11),
          Math.cos(this.heading)*Math.cos(this.pitch-.11),Math.sin(this.pitch-.11)];
        const origin={x:this.x+Math.cos(this.heading)*this.flashSide*2,
          y:this.y-Math.sin(this.heading)*this.flashSide*2,z:this.z+1.5};
        this.flashSide*=-1;
        const aim=e?vent(e):{x:this.x+dir[0]*1500,y:this.y+dir[1]*1500,z:this.z+dir[2]*1500};
        this.tracers.push({origin,aim:{x:aim.x,y:aim.y,z:aim.z},age:0,side:-this.flashSide,
          duration:clamp(distance(origin,aim)/2400,.07,.57)});
        if(e){
          this.impacts.push({x:aim.x,y:aim.y,z:aim.z,life:.16,shield:!!e.protect});
          this.damage(e,1);
        }
      }
      if(this.gunHeat>=4-1e-7)this.gunWait=2.5;
    } else this.gunHeat=Math.max(0,this.gunHeat-dt*1.55);
    if(this.result)return;
    const valid=this.lock && !this.lock.protect && (this.lock.boss||this.lock.ground===this.rotor);
    const target=valid?this.lock:null;
    if(this.seeking!==target){this.acquired=0;this.seeking=target;}
    if(target && this.acquired<.45){
      this.acquired+=dt*(this.modules.includes("lock")?1.5:1);
      if(this.acquired>=.45)this.effect("lock");
    }
    if(target && this.acquired>=.45 && (keys.has("KeyM")||this.strikeAt>0&&this.t>=this.strikeAt&&this.t<this.strikeAt+.35) && !this.salvo && this.ammo) {
      this.fired++;(this.leader||this).stats.shots++;this.strikeAt=0;this.effect("missile");this.salvo=.32;
      const side=this.ammo%2?1:-1;
      this.missiles.push({x:this.x+Math.cos(this.heading)*side*5,y:this.y-Math.sin(this.heading)*side*5,z:this.z+1,target,life:6,age:0,side});
      if(!--this.ammo)this.reload=5;
    }
    for(const m of [...this.missiles]){
      const aim=vent(m.target),d=distance(m,aim),step=(this.weapon==="Dart"?1280:this.weapon==="Hammer"?640:880)*dt;
      m.life-=dt;m.age=(m.age||0)+dt;
      if(m.z<this.terrain.height(m.x,m.y)){m.life=0;this.burst(m,false);continue;}
      if(d<=step+18){
        this.impacts.push({x:aim.x,y:aim.y,z:aim.z,life:.34,missile:true});
        this.damage(m.target,this.weapon==="Hammer"?12:this.weapon==="Dart"?6:8);m.life=0;
        if(this.result)return;
      } else for(const k of ["x","y","z"])m[k]+=(aim[k]-m[k])*step/d;
    }
    this.missiles=this.missiles.filter(m=>m.life>0);
  }
  combat(dt,keys) {
    this.cool-=dt;
    if((this.operation==="eye"||this.fortress)&&this.stage===5)return;
    if(this.cell&&this.beacon&&this.stage>=2)return;
    if(peaceful(this.operation)||this.escape||this.stage>=2&&["rescue","arrow","one"].includes(this.operation))return;
    if(!this.foes.length && this.t>=this.cleared) {
      this.wave=this.practice||["tempest","final"].includes(this.operation)?4:
        this.operation==="blackout"?3:this.operation==="scramble"?2:this.wave+1;
      const roster=waveRoles(this);
      if(roster)this.wave=Math.min(3,this.round);
      const boss=this.spawn(true);
      this.carrier=boss;
      boss.shield=this.wave<4||this.operation==="final";
      if(this.operation==="final"){this.stage=1;boss.ward=true;this.phase="HIT GENERATOR";}
      boss.deploy=7;
      // Project ground units onto terrain and release airborne groups from the carrier.
      const count=roster?roster.length:this.operation==="breach"?3:(tour[this.operation]||teamOps[this.operation]||challenges13[this.operation])?.team.length??(this.practice?0:this.drill?1:this.wave===4?2:this.wave+1);
      for(let i=0;i<count;i++)this.launch(boss,i,roster?.[i]);
      this.effect("wave");
      callOrder(this,this.operation==="breach"?"Destroy the dropship and the foundry":this.wave===4?"Follow radar to the storm":this.rotor?"Engage the ground contacts":"Intercept the inbound formation");
    }
    if(this.fortress&&this.stage===0)this.carrier.fortress=true;
    if(this.operation==="final"&&this.stage===2&&this.carrier.revealed){
      this.stage=3;
      for(const side of [-1,1]){
        const node=this.spawn();
        Object.assign(node,{role:"turret",node:side,hp:7,max:7,ground:this.rotor,bank:0,pitch:0,flash:0,fire:3});
      }
    }
    invaders(this,dt);
    if(this.cell&&this.beacon)this.contact=this.beacon;
    if((this.operation==="eye"||this.fortress)&&this.gates)this.contact=this.gates[this.lap];
    if(this.scene||this.result)return;
    incoming(this,dt,keys);
    if(this.result||!this.lifted||this.mode==="free")return;
    this.aimWeapons(dt,keys);
  }
  aimWeapons(dt,keys){
    this.missiles=this.missiles.filter(m=>this.foes.includes(m.target));
    this.lock=null;
    let best=Infinity;
    for(const e of this.foes) {
      if(e.shield||e.stealth||e.drop>0||e.occluded||this.jammed&&distance(this,e)>480) continue;
      if(e.boss&&!coreVisible(this,e))continue;
      const aim=vent(e),d=distance(this,aim);
      const a=turn(Math.atan2(e.x-this.x,e.y-this.y)-this.heading);
      const pitch=Math.asin(clamp((aim.z-this.z)/Math.max(d,1),-1,1))-this.pitch+(this.rotor?.11:0);
      const delta=this.jet?Math.acos(clamp(((e.x-this.x)*this.forward[0]+(e.y-this.y)*this.forward[1]+
        (aim.z-this.z)*this.forward[2])/Math.max(1,d),-1,1)):Math.hypot(a,pitch*(this.rotor?.48:1));
      if(d<(e.boss?1280:(this.rotor?850:1600)*(this.modules.includes("radar")?1.18:1)) && delta<(e.boss?.22:.115+this.aimHelp*.17)+38/Math.max(d,1) && delta<best) {
        this.lock=e;best=delta;
      }
    }
    this.weapons(dt,keys);
  }
  launch(boss,i,override=null) {
    const e=this.spawn();
    const role=override||(this.operation==="breach"?["foundry","dropship","walker"][i]:null)||(this.operation==="nightwatch"?(this.rotor?"walker":"ghost"):null)||(tour[this.operation]||teamOps[this.operation]||challenges13[this.operation])?.team[i]||(this.mixed&&!this.drill&&!this.operation&&i===1?(this.rotor?"interceptor":"crawler"):null);
    if(role)e.ground=["scorpion13","colossus","siege","nest","harvester","artillery","burrow","jammer","crawler","walker","generator","foundry"].includes(role);
    // Separate patrol sectors. Never spawn within weapon range.
    const count=this.wave===4?3:this.wave+1;
    const bearing=this.r.angle+.45+(this.wave-1)*1.21+i*Math.PI*2/count;
    const range=(e.ground?1900:4400)*(1+.17*i+.1*this.wave);
    let x,y;
    for(let attempt=0;attempt<16;attempt++){
      const a=bearing+attempt*.41;
      x=clamp(this.x+range*Math.sin(a),-24500,24500);
      y=clamp(this.y+range*Math.cos(a),-24500,24500);
      if(Math.hypot(x-this.x,y-this.y)<range*.7)continue;
      if(e.ground && this.terrain.base+this.terrain.height(x,y)<=0)continue;
      if(this.foes.some(p=>p!==e&&!p.boss && Math.hypot((p.goal||p).x-x,(p.goal||p).y-y)<range*.6))continue;
      break;
    }
    e.patrol={x,y};
    e.goal={x,y,z:this.terrain.height(x,y)+(e.ground?12:Math.max(110,this.z-this.terrain.height(x,y)))};
    if(tour[this.operation]){
      const theta=this.r.angle+(i%2?1:-1)*(.16+.34*i);
      const radius=(e.ground?1100:2700)+i*240;
      e.goal.x=this.x+Math.sin(theta)*radius;e.goal.y=this.y+Math.cos(theta)*radius;
    }
    if(this.operation==="fortress"&&i>0){
      const base=this.foes.find(p=>p.role==="foundry");
      if(base){e.goal.x=base.x+260*Math.cos(i*1.42);e.goal.y=base.y+260*Math.sin(i*1.42);}
    }
    if(this.operation==="breach"&&i>0){
      const home=this.foes.find(p=>p.role==="foundry");
      e.goal.x=home.x+(i===1?380:165);e.goal.y=home.y+100;
    }
    if(this.asset){
      const a=i*2.32,rad=this.asset.sea?550:680;
      e.goal.x=this.asset.x+Math.sin(a)*rad;e.goal.y=this.asset.y+Math.cos(a)*rad;
    }
    fieldUnit(this,e,i,role);
    if(role==="kraken"&&this.asset){
      e.goal.x=this.asset.x+270;e.goal.y=this.asset.y;e.goal.z=this.asset.z+19;
    }
    if(waveMode(this.operation))e.max=e.hp=Math.ceil(e.hp*(1+Math.min(2,this.round*.075)));
    if(e.ground) {
      // The carrier projects a beam to the deployment site. The treaded
      // unit stays in contact with the terrain, even while materialising.
      Object.assign(e,e.goal);
      e.deployBeam=1.25;
    } else if(!this.drill){
      e.start={x:boss.x,y:boss.y,z:boss.z-22};e.drop=2;
      Object.assign(e,e.start);
    }
  }
  step(dt,keys,stickX=0,stickY=0) {
    if(this.scene)return sceneStep(this,dt);
    if(this.down&&!this.result){
      this.t+=dt;
      if(!this.arena)missionStep(this,dt);
      if(!this.arena&&!this.result&&(this.mode!=="free"||this.escort)&&this.pilots.some(p=>p.lifted))this.combat(dt,new Set());
      return;
    }
    if(this.result){
      if(this.finale>0){
        for(const p of this.blasts)p.time-=dt;
        this.finale-=dt;this.flash=0;this.lock=null;
        this.updateParticles(dt);
      }
      return;
    }
    const manual=stickX||stickY||["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyA","KeyD","KeyQ","KeyE","KeyB","KeyL","KeyS","KeyW"].some(k=>keys.has(k));
    if(this.rotor&&(keys.has("KeyW")||keys.has("KeyS")))this.terrainHold=false;
    controlAssist(this,dt,manual);
    if(this.takeoff){
      const cancel=stickX||stickY||["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyB","KeyL","KeyS"].some(k=>keys.has(k));
      if(cancel||this.agl>=(this.rotor?36:85)){
        this.takeoff=false;
        if(!cancel){this.level();this.power=this.rotor?.5:.78;if(!this.fixed)this.gearTarget=0;}
      }else{
        this.power=this.rotor?.83:1;
        if(!this.rotor&&this.speed>=this.rotate)stickY=clamp((.195-this.pitch)*4,0,1)*(this.invert?-1:1);
      }
    }
    updateSystems13(this,dt);
    auxiliary(this,dt,keys);
    if(this.result)return;
    const damage=this.arena?1:this.hp/this.maxHull;
    this.damageMode=damage<.28?"CONTROLS":damage<.51?"WEAPONS":damage<.73?"ENGINE":"";
    const axis=(a,b)=>(Number(keys.has(a))-Number(keys.has(b)))*(damage<.28?.72:1)*(a==="KeyW"?1:this.keyScale);
    this.t+=dt;
    this.flash=Math.max(0,this.flash-dt);this.hit=Math.max(0,this.hit-dt);
    const brake=keys.has("KeyB");
    const level=keys.has("KeyL")||this.rotor&&brake;
    const horizontal=axis("ArrowRight","ArrowLeft")||stickX;
    const roll=level?0:(this.rotor?axis("KeyE","KeyQ"):horizontal)*this.sensitivity;
    const stick=level?0:(axis("ArrowDown","ArrowUp")||stickY)*this.sensitivity*(this.invert?-1:1);
    this.airbrake=!this.rotor&&brake&&this.air;
    this.afterburner=this.jet&&!brake&&(keys.has("ShiftLeft")||keys.has("ShiftRight"));
    this.burnStage=this.afterburner?(this.burnSelect||2):0;
    this.gear+=clamp(this.gearTarget-this.gear,-dt*.7,dt*.7);
    this.rotorAngle=(this.rotorAngle+dt*(this.rotor?29+this.power*6:45+this.power*86))%(Math.PI*2);
    this.power=brake&&this.rotor?.5:brake&&!this.air?0:clamp(this.power+axis("KeyW","KeyS")*dt*.52,0,1);
    this.aileron=roll;this.elevator=stick;
    if(this.fuel!=null){
      this.fuel=Math.max(0,this.fuel-dt*(this.afterburner?(this.burnStage===1?.35:.54):.016+.077*this.power));
      if(!this.fuel){this.power=0;this.afterburner=false;}
    }
    const p=this.power*(this.engineOut?.48:damage<.73?.86:1);
    const yaw=(axis("KeyD","KeyA")||(this.rotor?horizontal:0))*this.sensitivity;
    this.rudder=yaw;
    if(level)this.level();
    if(this.rotor) {
      // Collective is independent of cyclic. A level rotor lifts vertically.
      if(!this.air && p>.54){this.air=true;this.effect("lift");}
      this.fly(dt,roll,stick,yaw);
      const forward=clamp(-Math.sin(this.pitch)*2.2,-.54,1)*this.top;
      const lateral=Math.sin(this.bank)*47;
      const ax=forward*Math.sin(this.heading)+lateral*Math.cos(this.heading);
      const ay=forward*Math.cos(this.heading)-lateral*Math.sin(this.heading);
      // Carry horizontal momentum through a pedal turn. Hover damps drift.
      const limit=dt*(brake?64:this.sim?13:24);
      const mass=this.sim&&!brake?1-Math.exp(-dt*1.25):1;
      this.vx+=clamp((ax-this.vx)*mass,-limit,limit);
      this.vy+=clamp((ay-this.vy)*mass,-limit,limit);
      this.speed=this.vx*Math.sin(this.heading)+this.vy*Math.cos(this.heading);
      this.side=this.vx*Math.cos(this.heading)-this.vy*Math.sin(this.heading);
      if(brake&&Math.abs(this.vz)<.12)this.vz=0;
      if(this.air) {
        // Ground effect fades over one rotor diameter.
        const cushion=clamp(1-this.agl/14,0,1);
        const diskLoss=this.sim&&!brake?(1-Math.cos(this.bank)*Math.cos(this.pitch))*25:0;
        const speed=Math.hypot(this.vx,this.vy);
        const translation=this.sim&&p>.54?Math.min(3,speed*.15):0;
        this.autorotate=this.sim&&damage<.23;
        let climb=(p>.54?(p-.54)*65:p<.46?(p-.46)*48:0)-diskLoss+translation;
        if(this.autorotate)climb=-(brake&&this.agl<13?3:Math.max(6,13-speed*.19));
        else if(this.terrainHold&&!brake){
          const ahead=this.terrain.height(this.x+this.vx*1.45,this.y+this.vy*1.45);
          climb=clamp((ahead+46-this.z)*1.2,-14,24);
        }
        if(damage<.46)this.rotorAngle-=dt*5;
        this.vz+=(climb*(1+cushion*(climb>0?.18:-.28))-this.vz)*dt*(brake?9:this.sim?1.7:3.6);
      }
    } else {
      const accel=this.deckTrial&&!this.air?54:(this.afterburner?(this.burnStage===1?32:39):this.jet?22:this.rotate/6.4)/this.massFactor;
      const gravity=this.air?Math.sin(this.pitch)*(this.sim?9.81:6):0;
      const demand=this.afterburner?this.top*(damage<.73?1.15:this.burnStage===1?1.23:1.46):p*this.top;
      const drag=this.sim&&this.air?(this.speed/this.top)**2*(this.gear*3+2.6*Math.abs(this.bank)+Math.abs(stick)*4):0;
      const force=brake?(this.air?-25:-32):clamp((demand-this.speed)*(this.sim?.8:3),-accel*.55,accel);
      this.speed=Math.max(0,this.speed+(force-gravity-drag)*dt);
      if(!this.air && this.speed>=this.rotate && stick>0){
        this.air=true;this.effect("lift");
      }
      this.fly(dt,roll,stick,yaw);
      const limit=this.rotate*(this.sim?.9:.79)*(1+Math.sin(this.bank)**2*(this.sim?.27:.08));
      this.stall=this.air&&this.speed<limit;
      const sink=Math.max(0,limit-this.speed)*(this.sim?1.22:.72);
      this.load=clamp(Math.cos(this.bank)+this.speed*(this.sim?this.pitchRate:stick)*(this.jet?.94:.36)/9.81,-9,12);
      this.stress=clamp(this.stress+dt*(this.sim&&this.load>6?(this.load-6)*.23:-.64),0,.91);
      if(this.sim&&this.jet&&this.air){
        this.spin=clamp(this.spin+dt*(this.stall&&Math.abs(this.bank)>.35?1.3:-1.65),0,1);
        if(this.spin&&!level)rotateAxes(this.right,this.up,dt*this.spin*Math.sign(this.bank||1));
      }
      if(this.stall && this.sim && this.pitch>-.22){
        if(this.jet)rotateAxes(this.forward,this.up,-dt*.28);
        else this.pitch-=dt*.28;
      }
      this.vz=this.air?Math.sin(this.pitch)*this.speed-sink:0;
      this.vx=this.speed*Math.cos(this.pitch)*Math.sin(this.heading);
      this.vy=this.speed*Math.cos(this.pitch)*Math.cos(this.heading);
    }
    conditions13(this,dt);
    if(this.returning)flyHome(this,dt);
    if(this.air) {
      this.z+=this.vz*dt;
      if(this.z>4400){this.z=4400;this.vz=Math.min(0,this.vz);}
    }
    this.x+=this.vx*dt;
    this.y+=this.vy*dt;
    if(this.weather==="Storm"&&this.air&&this.agl>25&&!this.returning){
      this.vz+=dt*(3.4*Math.sin(this.t*4.1)+2.8*Math.cos(this.t*2.9));
      this.z+=dt*Math.sin(this.t*3.2)*1.8;
      this.x+=dt*(3+Math.cos(this.t*.8)*2);
    }
    this.agl=this.z-this.terrain.height(this.x,this.y);
    if(Math.max(Math.abs(this.x),Math.abs(this.y))>29000) return this.finish("Left the local flying area");
    const runway=this.field.find(r=>{
      const [along,side]=r.relative(this);
      return along>=0 && along<r.len && Math.abs(side)<=r.width/2;
    });
    if(this.deckTrial&&!this.air&&this.r.relative(this)[0]>371)return this.finish("Deck overrun");
    if(!this.air && !runway) return this.finish("Runway excursion");
    if(this.agl>12) this.lifted=true;
    if(this.air && this.agl<=0) {
      this.touchAt=this.t;this.touchX=this.x;this.touchY=this.y;
      if(this.deckTrial){
        const [u,v]=this.r.relative(this);
        const ok=this.stage===4&&u>28&&u<345&&Math.abs(v)<19&&this.speed<101&&this.gear>.98&&this.vz> -6&&Math.abs(turn(this.heading-this.r.angle))<.28;
        this.speed=this.power=this.vx=this.vy=this.vz=0;this.air=false;this.returning=0;
        return this.finish(ok?"Arrested landing":"Missed the flight deck",ok);
      }
      if((this.leader||this).runwayHP===0){
        const [u,v]=this.r.relative(this);
        this.relief=u>4300&&u<6350&&Math.abs(v-1280)<33&&this.gear>.97&&this.vz> -7;
        this.air=false;
        return this.finish(this.relief&&this.stage===4?"Relief strip secured":"Runway closed",this.relief&&this.stage===4);
      }
      if(this.operation==="diversion"){
        const [along,side]=this.r.relative(this);
        const ok=along>=4300&&along<=6350&&Math.abs(side-1280)<33&&this.gear>.97&&this.vz> -7&&Math.abs(this.bank)<.29&&(this.rotor||this.speed<this.rotate*1.68);
        this.air=false;return this.finish(ok?"Diversion successful":"Missed alternate",ok);
      }
      if(this.gear<.98){
        if(this.sim&&runway&&this.vz> -3&&Math.abs(this.bank)<.12&&this.speed<this.rotate*1.35){
          this.air=false;this.hp=Math.max(1,this.hp-40);this.speed=this.power=0;
          return this.finish("Belly landing · pilot safe",this.mode==="free");
        }
        return this.finish("Gear-up landing");
      }
      const safe=runway && this.vz>(this.sim?-4:-7) && Math.abs(this.bank)<(this.sim?.18:.26) &&
        (this.rotor||this.speed<this.rotate*1.62 && Math.abs(turn(this.heading-runway.angle))<.32);
      if(!safe){
        if(this.mode!=="free"&&!this.arena&&this.hp<this.maxHull*.73&&runway&&this.vz> -9&&Math.abs(this.bank)<.36){
          this.speed=0;this.power=0;this.hp=Math.max(1,this.hp-8);this.effect("damage");
        }else return this.finish("Hard landing");
      }
      if(this.returning){this.power=0;this.speed=this.vx=this.vy=0;this.returning=0;}
      this.air=false;
      if(this.operation==="training"&&this.lifted)return this.finish(this.stage>=4?"Training complete":"Lesson unfinished",this.stage>=4);
      if(this.operation==="formation"&&this.lifted)return this.finish("Formation complete",true);
      if(this.operation==="trail"&&this.lifted)return this.finish("Course unfinished");
      if(this.mode==="free"&&this.lifted&&(!this.leader||this.leader.mode==="free"&&!this.leader.escort)) return this.finish("Landing successful",true);
      if(this.mode==="free")this.lifted=false;
      this.compression=Math.min(.3,.08+Math.abs(this.vz)*.04);
      this.air=false;this.vz=this.z=0;this.side=0;this.level();
    }
    if(this.t>=this.sampleAt){
      this.sampleAt=this.t+.055;
      const sample={x:this.x,y:this.y,z:this.z,time:this.t};
      if(this.air){
        const width=this.jet?5.65:this.light?5.6:this.wide?28:14;
        const side=this.jet?this.right:[Math.cos(this.heading)*Math.cos(this.bank),-Math.sin(this.heading)*Math.cos(this.bank),-Math.sin(this.bank)];
        this.trail.unshift({...sample,vapour:!this.rotor&&(this.afterburner||this.agl>650||Math.abs(this.load)>2.8),
          rx:width*side[0],ry:width*side[1],rz:width*side[2]});
      }
      this.trail=this.trail.filter(p=>this.t-p.time<3);
      for(const m of this.missiles)this.plumes.push({...sample,x:m.x,y:m.y,z:m.z});
      this.plumes=this.plumes.filter(p=>this.t-p.time<1.5);
      this.blasts=this.blasts.filter(p=>this.t-p.time<4.5);
    }
    if(this.route?.length&&Math.hypot(this.x-this.route[0].x,this.y-this.route[0].y)<180){
      this.route.shift();this.mark=this.route[0]||null;this.effect("gate");
    }
    this.updateParticles(dt);
    this.compression=Math.max(0,this.compression-dt*.5);
    service(this,dt);
    if(this.ai)wingStep(this,dt);
    for(const w of this.wrecks)if(w.capital&&!w.crashed&&w.z-(this.t-w.t)**2*23<this.terrain.height(w.x,w.y)+4){
      w.crashed=true;this.burst({...w,z:this.terrain.height(w.x,w.y)+6},true);
    }
    if(!this.leader){
      if(!this.arena)missionStep(this,dt);
      if(!this.arena&&!this.result&&(this.mode!=="free"||this.escort)&&(this.lifted||this.partners?.some(p=>p.lifted)))this.combat(dt,keys);
    }
  }
  updateParticles(dt){
    for(const t of this.tracers)t.age+=dt;
    this.tracers=this.tracers.filter(t=>t.age<t.duration);
    for(const p of this.impacts)p.life-=dt;
    this.impacts=this.impacts.filter(p=>p.life>0);
    for(const s of this.sparks) {
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.vz-=dt*38;s.life-=dt;
    }
    this.sparks=this.sparks.filter(s=>s.life>0);
  }
}

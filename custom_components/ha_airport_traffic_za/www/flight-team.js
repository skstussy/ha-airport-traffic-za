import {engageAssist} from "./flight-assist.js";
import {commandStep,station} from "./flight-command.js";
import {recovery,duelStep,navMark} from "./flight-sortie.js";
import {Flight} from "./flight.js";
import {guidance,incoming,blocked} from "./flight-combat.js";

// Pilot one owns physics and AI. Each guest sends controls, never scores or damage.
const controls="ArrowUp ArrowDown ArrowLeft ArrowRight KeyW KeyS KeyA KeyD KeyB KeyL KeyQ KeyE KeyM KeyF Space ShiftLeft ShiftRight Digit1 Digit2".split(" ");
const telemetry="victories aiCover temperature engineOut burnStage touchAt touchX touchY stabilise sensor snared track returning evade easy seat takeoff personal duty elevator aileron rudder fuel fastRepair jamAt strikeAt stress readyIn racks tail pattern terrainHold emp ecm assists assist lap damageMode jammed modules decal id maxHull kit weapon compression service serviced rescues losses fired hits rescueTime x y z heading pitch bank speed power vz vx vy agl side air lifted gear gearTarget rotorAngle mode code jet rotor kills down callsign colour stall afterburner airbrake load flash hp hit reload ammo gunHeat gunWait acquired flareAt flareWait".split(" ");
const teamFields="iron sites nextRaid runwayHP strike13 sector13 deckTrial fill vip rallied diverted defenceAt distress fortress cell shortRadar shape friendlyFire weather escapeClock bases support portal traffic asset hint called detected usedFlares injured round checkpoint teams arena winner orderMode mark message t wave score result win finale scene sceneTime reelTime elapsed deadline reserves radio phase stage escape campaignIndex difficulty".split(" ");
const enemyFields="tier beam fortress uid goal start patrol phase wing index charge homeZ deploy disabled nextPulse thunder pulseTarget evasion breakTime stagger siege contributors capital weak armour rivalId x y z role bank pitch heading ground boss hp max fire flash action drop shield damageFlash charge revealed stride turret t deployBeam pulse stealth node ward".split(" ");
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]??null]));
const pose=g=>({...pick(g,telemetry),...(g.jet?{right:g.right,forward:g.forward,up:g.up}:{})});
const index=(g,e)=>g.foes.indexOf(e);
const point=p=>({x:p.x,y:p.y,z:p.z});
const angles=new Set(["heading","bank","pitch","rotorAngle"]);
export function controlPacket(keys,sx,sy,actions={}){
  return {mask:controls.reduce((n,k,i)=>keys.has(k)?n|(1<<i):n,0),x:sx,y:sy,...actions};
}
export const radioCalls=["Form up","Go to waypoint","Cover me","Regroup","Attack my target","Returning to base","Ready","Join formation"];
export function transmit(pilot,call){
  const g=pilot.leader||pilot;
  if(!radioCalls.includes(call))return;
  if(call==="Join formation"&&!g.competitive){
    if(pilot===g){
      for(const mate of g.partners||[])mate.assist=true;
      call="Form up";
    }else pilot.assist=!pilot.assist;
  }
  g.orderMode=call;
  if(call==="Returning to base")navMark(g,pilot,g.r.point(60,0));
  if(call==="Attack my target"&&pilot.contact?.role){
    for(const p of g.pilots||[g])if(p!==pilot)p.pinned=pilot.contact;
  }
  g.radio={text:pilot.callsign+" · "+call,until:g.t+4};g.effect("radio");
}
export function formation(g,config){
  const seats=new Map(),pilots=[g];
  const setup=Array.isArray(config)?config:[{...config,seat:1}];
  g.pilots=pilots;g.reserves=3;g.kills=0;g.callsign||="One";
  function add(cfg,resuming=false){
    const sounds=[],seat=cfg.seat;
    const w=new Flight(g.field,g.terrain,g.competitive?"intercept":cfg.mode||g.mode,cfg.code||g.code,g.r.end,n=>sounds.push(n),
      {fuel:g.fuel!=null,arenaMode:g.arenaMode,racks:cfg.racks,tail:cfg.tail,pattern:cfg.pattern,keyScale:cfg.keyScale,teams:g.teams,autoFire:cfg.autoFire,modules:cfg.modules,decal:cfg.decal,kit:g.arena?0:cfg.kit,weapon:g.arena?"Standard":cfg.weapon,arena:g.arena,aimHelp:cfg.aimHelp,handling:g.sim?"Simulation":g.easy?"Easy":"Arcade",sensitivity:cfg.sensitivity,invert:cfg.invert,operation:g.operation});
    Object.assign(w,{leader:g,practice:g.practice,drill:g.drill,base:g.base,weather:g.weather,
      callsign:cfg.callsign||"Two",colour:cfg.colour||"Ice",kills:0,seat,difficulty:g.difficulty});
    seats.set(seat,{w,sounds,keys:new Set(),taps:new Set(),sx:0,sy:0,silence:0});
    if(w.easy&&!resuming){w.takeoff=true;w.terrainHold=w.rotor;}
    w.duty=cfg.duty;w.fastRepair=g.fastRepair;
    pilots.push(w);
    if(resuming){
      initialise(w,pilots.length-1);w.t=g.t;w.foes=g.foes;w.carrier=g.carrier;w.wave=g.wave;
      if(cfg.saved){
        for(const k of [...telemetry,"right","up","forward","missiles","shots","t"])if(k in cfg.saved)w[k]=cfg.saved[k];
        w.missiles=(w.missiles||[]).map(m=>({...m,target:g.foes[m.target]})).filter(m=>m.target);
        w.id=pilots.length-1;
      }
      g.wing=g.partner=pilots[1];g.partners=pilots.slice(1);
      g.mixed=pilots.some(p=>p.rotor)&&pilots.some(p=>p.jet);
      g.escort=g.mode==="free"&&!g.operation&&pilots.some(p=>p.mode==="intercept");
    }
  }
  for(const cfg of setup)add(cfg);
  g.wing=g.partner=pilots[1];g.partners=pilots.slice(1);
  g.mixed=pilots.some(p=>p.mode==="strike")&&pilots.some(p=>p.mode==="intercept");
  g.escort=g.mode==="free"&&!g.operation&&pilots.some(p=>p.mode==="intercept");
  const effect=g.effect;
  g.effect=(n,where)=>{
    if(["wave","boom","success","reveal","gate","thunder","rupture","detonate","collapse","charge","radio"].includes(n))
      for(const s of seats.values())s.sounds.push(n);
    effect(n,where);
  };
  function revive(p){
    const spawn=new Flight(g.field,g.terrain,p.mode,p.code,g.r.end,p.effect);
    for(const k of [...telemetry,"forward","right","up","pitchRate","rollRate","yawRate","salvo","acquired","cool","shots","flares","tracers","impacts","missiles","trail","plumes","lock","seeking","alert","pinned","gunWait","rotorAngle"]){
      if(!["duty","fastRepair","fuel","assists","racks","tail","pattern","lap","modules","decal","kills","callsign","colour","id","maxHull","weapon","kit","losses","rescues","hits","fired"].includes(k))p[k]=spawn[k];
    }
    Object.assign(p,g.r.point(p.startAt,0),{sos:false,down:0,lastGap:null,hp:p.maxHull,service:0,rescueTime:0,contact:null});
    p.effect("ready");
  }
  function lose(p,reason){
    if(p.down)return;
    p.losses++;p.hp=0;g.burst(point(p),false);
    p.down=g.arenaMode==="last"?-1:g.arena?6:g.reserves>0?10:-1;
    if(!g.arena&&g.reserves>0)g.reserves--;
    p.missiles=[];p.shots=[];p.lock=null;p.lifted=false;p.air=false;
    g.radio={text:p.callsign+" · "+reason,until:g.t+4};
    if(pilots.every(q=>q.down<0))g.finish("Squadron lost");
  }
  function initialise(p,i){
    p.id=i;
    if(g.arena)p.rival={role:"rival",rivalId:i,ground:false,max:100,hp:100};
    p.startAt=32+(pilots.length-i-1)*Math.min(78,(g.r.len-50)/pilots.length);
    Object.assign(p,g.r.point(p.startAt,0));
    p.lose=reason=>lose(p,reason);
  }
  pilots.forEach(initialise);
  function input(packet,id=1){
    const s=seats.get(id);
    if(!s||!Number.isInteger(packet?.mask)||![packet.x,packet.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1))return;
    const w=s.w;
    s.keys=new Set(controls.filter((_,i)=>packet.mask&(1<<i)));
    for(const k of s.keys)s.taps.add(k);
    s.sx=packet.x;s.sy=packet.y;s.silence=0;s.echo=packet.echo;
    if(packet.aid)engageAssist(w,packet.aid);
    if(packet.terrain&&w.rotor)w.terrainHold=!w.terrainHold;
    if(packet.takeoff&&!w.air&&!w.competitive)w.takeoff=true;
    if(packet.eject&&w.air&&!w.competitive)lose(w,"Ejected");
    if(packet.gear)w.toggleGear();
    if(packet.target&&w.mode!=="free")w.cycleTarget();
    if(packet.mark)navMark(g,w,packet.mark);
    if(packet.call)transmit(w,packet.call);
    if(Number.isFinite(packet.power)){w.returning=0;w.terrainHold=false;w.takeoff=w.assist=false;w.power=Math.min(1,Math.max(0,packet.power));}
  }
  function clear(s){s.keys.clear();s.taps.clear();s.sx=s.sy=0;}
  function reset(){for(const s of seats.values())clear(s);}
  function step(dt,held,x,y){
    if(g.scene||g.result){g.step(dt,held,x,y);reset();return;}
    commandStep(g,dt);
    if(!g.arena)recovery(g,dt,revive);
    for(const p of pilots)if(p.down>0&&(p.down-=dt)<=0)revive(p);
    for(const s of seats.values()){
      const w=s.w;
      s.silence+=dt;
      if(s.silence>.55)clear(s);
      s.remote=s.taps.size?new Set([...s.keys,...s.taps]):s.keys;
      s.taps.clear();
      if(w.down)continue;
      if(w.aiCover){
        if(!w.air&&g.air)w.takeoff=true;
        w.assist=g.air&&w.air;w.autoFire=true;
        if(w.lock&&w.acquired>=.45)s.remote.add("KeyM");
        if(w.alert)s.remote.add("KeyF");
        if(!g.air&&w.air&&!w.returning&&g.lifted)engageAssist(w,"home");
      }
      w.stage=g.stage;w.runwayHP=g.runwayHP;
      if(w.assist&&([...s.remote].some(k=>k!=="Space"&&k!=="KeyM"&&k!=="KeyF")||s.sx||s.sy||g.down))w.assist=false;
      w.step(dt,s.remote,s.sx,s.sy);
      if(w.assist&&w.air&&g.air&&g.agl>30&&w.agl>20){
        const [offset,back]=station(g.shape,w.id);
        const sin=Math.sin(g.heading),cos=Math.cos(g.heading);
        const dx=g.x+cos*offset-sin*back-w.x,dy=g.y-sin*offset-cos*back-w.y;
        const d=Math.hypot(dx,dy);
        const k=dt*Math.min(1.6,w.top*.4/Math.max(1,d));
        w.x+=dx*k;w.y+=dy*k;
        w.z+=Math.max(-24,Math.min(24,g.z+10-w.z))*dt;
        const aim=d<40?g.heading:Math.atan2(dx+g.vx,dy+g.vy);
        w.heading+=Math.atan2(Math.sin(aim-w.heading),Math.cos(aim-w.heading))*dt*2;
        w.level();w.power=w.rotor?.5:Math.min(1,Math.max(.4,g.speed/w.top));
        if(w.rotor){w.vx+=(g.vx-w.vx)*dt*3;w.vy+=(g.vy-w.vy)*dt*3;}
      }
      if(w.result){g.finish(w.result,!!w.win);return;}
    }
    if(!g.result)g.step(dt,held,x,y);
    if(g.arena){
      if(!g.result)duelStep(g,dt,p=>p===g?held:[...seats.values()].find(s=>s.w===p).remote,guidance,incoming);
      return;
    }
    for(const {w,remote} of seats.values()){
      w.asset=g.asset;w.foes=g.foes;w.wave=g.wave;w.carrier=g.carrier;
      if(!g.scene&&!g.result&&w.lifted&&!w.down&&g.foes.length){
        incoming(w,dt,remote);
        if(w.result){g.finish(w.result,!!w.win);return;}
        if(!w.down&&w.mode!=="free"){
          guidance(w);w.cool-=dt;w.aimWeapons(dt,remote);
        }
      }
    }
    if(g.foes.length&&!g.gates)guidance(g);
    if(g.cell&&g.beacon)g.contact=g.beacon;
    if((g.operation==="eye"||g.fortress)&&g.gates)g.contact=g.gates[g.lap];
    if(["one","arrow","rescue"].includes(g.operation)&&g.stage>=2)g.contact=g.beacon;
    if(g.result||g.scene)reset();
  }
  function snapshot(id=1){
    const {w,sounds,echo}=seats.get(id);
    const local=g.arena?w:g;
    const foe=e=>({...pick(e,enemyFields),protect:index(local,e.protect),
      occluded:Math.hypot(w.x-e.x,w.y-e.y)<2600&&blocked(w,e),pulseTarget:e.pulseTarget});
    const mission=pick(g,"serial cleared holdTime scanned reinforce backup ambush resupply portalTime groundFire exposure picked evacId runner supportAt".split(" "));
    return {mission,course:(g.operation==="eye"||g.fortress||g.iron&&g.gates)?{gates:g.gates,lap:g.lap}:null,self:pose(w),lead:pose(g),echo,others:pilots.filter(p=>p!==g&&p!==w).map(pose),
      friendly:pilots.filter(p=>p!==w).map(p=>({tracers:p.tracers.slice(-3),missiles:p.missiles.map(point)})),
      payload:w.payload.map(point),team:pick(g,teamFields),stats:g.stats,base:g.base.hp,
      enemies:local.foes.map(foe),carrier:g.scene==="collapse"||g.escape||(g.operation==="eye"||g.fortress)&&g.stage===5?foe(g.carrier):null,
      contact:index(local,w.contact),lock:index(local,w.lock),seeking:index(local,w.seeking),
      missiles:w.missiles.map(m=>({...point(m),age:m.age,life:m.life,side:m.side,target:index(local,m.target)})),
      shots:w.shots.slice(-12),alert:!!w.alert,flares:w.flares,impacts:w.impacts,tracers:w.tracers,
      blasts:g.blasts.slice(-5),sparks:g.sparks.slice(-16).map(p=>({...point(p),vx:p.vx})),wrecks:g.wrecks.slice(-8),beacon:g.beacon,
      sounds:sounds.splice(0).slice(-14)};
  }
  function frames(){return Object.fromEntries([...seats.keys()].map(id=>[id,snapshot(id)]));}
  function reseat(a,b){
    const seat=seats.get(a),other=seats.get(b);
    if(!seat)return;
    seats.delete(a);if(other)seats.set(a,other);
    seats.set(b,seat);seat.w.seat=b;if(other)other.w.seat=a;
  }
  function cover(id,enabled){
    const seat=seats.get(Number(id));if(!seat)return;
    const p=seat.w;
    if(enabled){seat.savedAuto=p.autoFire;clear(seat);}
    else if(p.aiCover){p.assist=false;p.autoFire=!!seat.savedAuto;}
    p.aiCover=enabled;
  }
  return {input,reset,step,snapshot,frames,reseat,add,cover};
}
// Promote a complete, received co-op frame. Rebuild behaviour on the new host,
// retaining only named state fields. Never copy callbacks from the network.
export function promote(g,records){
  const oldId=g.id,local={...pose(g),x:g.x,y:g.y,z:g.z};
  const team=formation(g,[]);
  Object.assign(g,local,{id:0,seat:0,duty:"Squad leader",second:false,assist:false});
  const ids=new Map([[oldId,0],...records.map((p,i)=>[p.saved.id,i+1])]);
  for(const cfg of records)team.add(cfg,true);
  for(const e of g.foes)if(e.contributors)e.contributors=e.contributors.map(i=>ids.get(i)).filter(i=>i!=null);
  if(g.runner!=null)g.runner=ids.get(g.runner)??0;
  if(g.evacId!=null)g.evacId=ids.get(g.evacId)??0;
  return team;
}

// Blend the last two authoritative poses without extrapolating through a pause.
export function receiver(g){
  let from,to,arrived=0,period=82;
  function apply(packet){
    const p=packet;
    if(!p?.self||!p.lead||!p.team||!Array.isArray(p.enemies)||p.enemies.length>16)return;
    from=to?[g,...g.partners].map(pose):null;
    const now=performance.now();if(arrived)period=Math.min(172,Math.max(65,.8*period+.2*(now-arrived)));
    to=p;arrived=now;
    const unpack=a=>({...pick(a,telemetry),...(a.jet?{right:a.right,forward:a.forward,up:a.up}:{})});
    Object.assign(g,unpack(p.self),pick(p.team,teamFields));
    if((g.arena||g.operation==="race")&&g.result)g.win=g.winner===(g.teams?g.id%2:g.id);
    if(g.gates&&g.operation!=="trail"&&g.operation!=="eye"&&!g.fortress)g.phase="GATE "+Math.min(g.lap+1,g.gates.length)+" / "+g.gates.length;
    if(g.flareAt==null)g.flareAt=-Infinity;
    if(p.mission)Object.assign(g,pick(p.mission,"serial cleared holdTime scanned reinforce backup ambush resupply portalTime groundFire exposure picked evacId runner supportAt".split(" ")));
    if(p.course){g.gates=p.course.gates;g.lap=p.course.lap;}
    if(g.personal)g.mark=g.personal;
    g.partner=unpack(p.lead);g.partners=[g.partner,...p.others.map(unpack)];
    g.partners.forEach((mate,i)=>Object.assign(mate,p.friendly[i]));
    g.payload=p.payload||[];g.base.hp=p.base;g.stats=p.stats;g.wrecks=p.wrecks||[];g.beacon=p.beacon;
    g.foes=p.enemies;
    for(const e of g.foes)e.protect=g.foes[e.protect]||null;
    g.carrier=p.carrier||g.foes.find(e=>e.boss);
    g.contact=g.cell&&g.beacon?g.beacon:g.gates?g.gates[g.operation==="trail"?g.stats.gates:g.lap]:["rescue","arrow","one"].includes(g.operation)&&g.stage>=2?g.beacon:g.foes[p.contact];
    g.lock=g.foes[p.lock];g.seeking=g.foes[p.seeking];g.alert=p.alert?p.shots.find(s=>s.kind==="seeker")||null:null;
    g.missiles=p.missiles.filter(m=>g.foes[m.target]).map(m=>({...m,target:g.foes[m.target]}));
    for(const key of ["shots","flares","impacts","tracers","blasts","sparks"])g[key]=p[key];
    for(const n of p.sounds)g.effect(n);
  }
  function smooth(){
    if(!from||g.scene||g.result)return;
    const elapsed=performance.now()-arrived,k=Math.min(1,elapsed/period);
    const predict=elapsed>period&&elapsed<420?Math.min(.095,(elapsed-period)*.001):0;
    const targets=[to.self,to.lead,...to.others];
    for(const [i,p] of [g,...g.partners].entries()){
      const start=from[i],end=targets[i];
      // A transfer or late join can put a different aircraft at this index.
      if(!start||!end||start.id!==end.id||start.mode!==end.mode||
        start.callsign!==end.callsign||start.code!==end.code||!!start.down!==!!end.down)continue;
      for(const key of ["x","y","z",...angles]){
        let diff=end[key]-start[key];
        if(angles.has(key))diff=Math.atan2(Math.sin(diff),Math.cos(diff));
        p[key]=start[key]+diff*k+(end.air&&key.length===1?(end["v"+key]||0)*predict:0);
      }
      if(p.jet)for(const key of ["right","forward","up"]){
        if(start[key]&&end[key])p[key]=end[key].map((v,i)=>start[key][i]*(1-k)+v*k);
      }
    }
  }
  return {apply,smooth};
}

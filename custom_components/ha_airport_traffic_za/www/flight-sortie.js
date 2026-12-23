// Saved rewards never change the number of missiles or the reload and heat timers.
export const kits=[
  {xp:0,label:"Standard",paint:"Ice"},
  {xp:100,label:"Kestrel / Lynx · Agile",paint:"Copper"},
  {xp:240,label:"Merlin / Rhino · Reinforced",paint:"Indigo"},
  {xp:500,label:"Cheetah / Red Hawk",paint:"Sand"},
  {xp:1000,label:"Gryphon / Phantom",paint:"Arctic"},
  {xp:2000,label:"Spectre",paint:"Obsidian"},
  {xp:2600,label:"Wraith / Ghost",paint:"Savanna"},
  {xp:3400,label:"Tempest / Titan",paint:"Protea"},
  {xp:4300,label:"Valkyrie",paint:"Midnight"},
  {xp:600,label:"Impala / Atlas",paint:"Cobalt"},
  {xp:1800,label:"Cheetah II",paint:"Desert"},
  {xp:4800,label:"Black Eagle",paint:"Graphite"}

];
export const planeNames=[["Falcon","Kestrel","Merlin","Cheetah","Gryphon","Spectre","Wraith","Tempest","Valkyrie","Impala","Cheetah II","Black Eagle"],["Viper","Lynx","Rhino","Red Hawk","Phantom","Scorpion","Ghost","Titan","Rooivalk","Atlas"]];
export const upgrades={engine:"Engine",turn:"Handling",armour:"Armour",radar:"Radar",lock:"Acquisition",flares:"Flares",cooling:"Gun cooling"};
export function moduleList(values,points=7){
  return Object.keys(upgrades).filter(k=>Array.isArray(values)&&values.includes(k)).slice(0,points);
}
export function rankOf(xp){
  return xp>=1200?"Commander":xp>=540?"Captain":xp>=240?"Lieutenant":xp>=100?"Pilot":"Cadet";
}
export function journal(old,g){
  const a={flights:0,wins:0,kills:0,seconds:0,xp:0,rescues:0,badges:[],...old};
  a.flights++;a.wins+=Number(!!g.win);a.kills+=g.kills||0;a.seconds+=Math.round(g.t);
  a.rescues+=g.rescues||0;
  a.survival=Math.max(a.survival||0,g.operation==="survival"?g.round:0);
  a.assists=(a.assists||0)+(g.assists||0);
  if(g.partners?.length&&!g.ai){
    a.squadFlights=(a.squadFlights||0)+1;
    a.squadWins=(a.squadWins||0)+Number(!!g.win);
  }
  const earned=(g.assists||0)*10+(g.secondary?50:0)+(g.partners?.length&&!g.arena&&!g.ai&&g.win?25:0)+(g.win?100:0)+Math.min(180,(g.kills||0)*20)+(g.rescues||0)*35;
  a.xp+=earned;
  a.mastery={...a.mastery};
  if(g.mode!=="free"){
    const name=planeNames[Number(!!g.rotor)][g.kit||0];
    a.mastery[name]=(a.mastery[name]||0)+earned;
    a.airKills={...a.airKills,[name]:(a.airKills?.[name]||0)+(g.kills||0)};
  }
  const badges=new Set(a.badges);
  if(g.win&&g.operation==="iron13")badges.add("Iron Horizon");
  if(g.win&&g.operation==="overlord12")badges.add("Supercell");
  if(g.win&&g.operation==="muster12")badges.add("Close formation");
  if(g.win&&g.partners?.length&&!g.arena&&!g.ai&&[g,...g.partners].every(p=>p.hp>0&&!p.down))badges.add("All home");
  if(g.mode!=="free"&&g.win){
    const type=planeNames[Number(!!g.rotor)][g.kit||0];
    if(type&&a.mastery[type]>=100)badges.add(type+" ace");
  }
  if(a.assists>=3)badges.add("Wing shield");
  if(a.kills>=10)badges.add("Double ace");
  if(a.squadWins>=3)badges.add("Squadron ace");
  if(g.win&&g.operation==="eye")badges.add("Thunderstrike");
  if(a.kills)badges.add("First strike");
  if(g.win&&g.hp===g.maxHull)badges.add("Clean return");
  if(g.win&&g.operation==="final")badges.add("Storm breaker");
  if(a.rescues)badges.add("Lifeline");
  if(g.arena&&g.win)badges.add("Top gun");
  if(g.win&&g.partners?.length&&!g.ai&&!g.arena)badges.add("Squadron");
  a.badges=[...badges];a.earned=earned;
  return a;
}
export function equip(p,kit,weapon,modules=[]){
  p.modules=p.mode==="free"?[]:moduleList(modules);
  p.kit=p.mode==="free"?0:Number.isInteger(kit)&&kit>0&&kit<planeNames[Number(p.rotor)].length?kit:0;
  p.weapon=p.mode==="free"?"Standard":weapon==="Dart"?"Dart":weapon==="Hammer"?"Hammer":"Standard";
  p.maxHull=p.kit===2?135:100;p.hp=p.maxHull;
  if(p.kit===1){p.top*=1.12;p.sensitivity*=1.13;}
  if(p.kit===2)p.top*=.94;
  if(p.kit===3){p.top*=p.rotor?1.17:1.32;p.maxHull=p.rotor?125:95;}
  if(p.kit===4){p.top*=1.19;p.sensitivity*=1.18;p.stealthKit=p.rotor;}
  if(p.kit===5){p.top*=1.24;p.stealthKit=true;}
  if(p.kit===5&&p.rotor){p.stealthKit=false;p.maxHull=155;p.top*=.78;}
  if(p.kit===6){p.top*=1.29;p.stealthKit=true;p.sensitivity*=1.2;p.maxHull=91;}
  if(p.kit===7){p.top*=p.rotor?.94:1.06;p.maxHull=p.rotor?182:161;p.sensitivity*=.88;}
  if(p.rotor&&p.kit===8){p.top*=1.16;p.maxHull=156;p.sensitivity*=1.1;}
  if(p.rotor&&p.kit===9){p.top*=.87;p.maxHull=210;p.sensitivity*=.81;}
  if(p.jet&&p.kit===9){p.top*=.86;p.sensitivity*=1.26;p.rotate*=.82;}
  if(p.jet&&p.kit===10){p.top*=1.41;p.sensitivity*=1.18;}
  if(p.jet&&p.kit===11){p.top*=1.49;p.stealthKit=true;p.maxHull=117;}
  if(p.jet&&p.kit===8){p.top*=1.56;p.sensitivity*=1.09;p.maxHull=92;}
  if(p.modules.includes("engine"))p.top*=1.09;
  if(p.modules.includes("turn"))p.sensitivity*=1.14;
  if(p.modules.includes("armour"))p.maxHull+=18;
  p.hp=p.maxHull;
}
export function navMark(g,pilot,mark){
  if(g.arena||!mark||![mark.x,mark.y].every(n=>Number.isFinite(n)&&Math.abs(n)<29000))return;
  g.mark={x:mark.x,y:mark.y,z:g.terrain.height(mark.x,mark.y)+30,by:pilot.callsign||"Lead"};
  g.effect("radio");
}
export function service(p,dt){
  if(!p.air&&p.mode!=="free"&&!p.down&&p.speed<2&&p.power<.1&&
      (p.fuel!=null&&p.fuel<99||p.hp<p.maxHull||p.ammo<6||p.gunHeat>0||p.flareWait>0)){
    const helper=(p.leader||p).pilots?.find(q=>q!==p&&!q.down&&!q.air&&q.speed<2&&q.power<.1&&Math.hypot(p.x-q.x,p.y-q.y)<145);
    p.service=(p.service||0)+dt*(helper?2:p.fastRepair?1.6:1);
    if(p.service>=4){
      Object.assign(p,{fuel:p.fuel==null?null:100,hp:p.maxHull,ammo:6,reload:0,gunHeat:0,gunWait:0,flareWait:0,service:0,serviced:p.t+3});
      p.effect("ready");
    }
  }else p.service=0;
}
export function callOrder(g,text){
  if(g.order===text)return;
  g.order=text;
  g.message={text,until:g.t+5};
  g.effect("radio");
}
export function recovery(g,dt,revive){
  for(const mate of g.pilots){
    if(!mate.down)continue;
    const rescuer=g.pilots.find(p=>!p.down&&p.air&&p.agl<80&&Math.hypot(p.vx,p.vy)<95&&Math.hypot(p.x-mate.x,p.y-mate.y)<165);
    mate.rescueTime=rescuer?(mate.rescueTime||0)+dt*(rescuer.duty==="Rescue pilot"?2:rescuer.rotor?1.35:1):0;
    if(mate.rescueTime<1.5)continue;
    if(mate.down>0)g.reserves++;
    rescuer.rescues++;g.score+=250;mate.rescueTime=0;
    revive(mate);callOrder(g,rescuer.callsign+" recovered "+mate.callsign);
  }
}
// An AI pilot occupies a separate formation slot. It never shoots a protected or hidden target.
export function wingStep(g,dt){
  const bot=g.ai;
  if(!bot||g.result||g.scene)return;
  const target=g.contact;
  const cover=g.orderMode==="Cover me",attack=g.orderMode==="Attack my target";
  const form=g.orderMode==="Regroup"||g.orderMode==="Form up";
  const point=["Go to waypoint","Returning to base"].includes(g.orderMode)&&g.mark;
  const focus=point||(attack||bot.callsign==="KITE"&&!form)&&target||g;
  const angle=g.heading;
  const offset=(cover?145:form?56:87)*(bot.callsign==="KITE"?.72:bot.callsign==="ECHO"?1.4:1);
  const d=bot.side*offset;
  const back=cover?205:form?38:72;
  const x=focus.x+d*Math.cos(angle)-Math.sin(angle)*back;
  const y=focus.y-d*Math.sin(angle)-Math.cos(angle)*back;
  const range=Math.hypot(x-bot.x,y-bot.y);
  const targetZ=Math.max(g.terrain.height(x,y)+12,focus.z+18);
  const aim=range<23?angle:Math.atan2(x-bot.x,y-bot.y);
  const turn=Math.atan2(Math.sin(aim-bot.heading),Math.cos(aim-bot.heading));
  const move=Math.min(range,dt*(bot.top*1.34));
  if(g.air||bot.air){
    bot.heading+=Math.max(-1.6,Math.min(1.6,turn*3))*dt;
    bot.bank+=((Math.min(.72,Math.max(-.72,turn)))-bot.bank)*dt*4;
    bot.x+=(x-bot.x)*move/Math.max(1,range);bot.y+=(y-bot.y)*move/Math.max(1,range);
    bot.z=Math.max(g.terrain.height(bot.x,bot.y)+5,bot.z+Math.max(-65*dt,Math.min(75*dt,targetZ-bot.z)));
    bot.agl=bot.z-g.terrain.height(bot.x,bot.y);
    bot.pitch=.14*Math.tanh((targetZ-bot.z)/20);bot.gear=bot.agl<15?1:0;
    bot.air=true;bot.speed=move/dt;bot.rotorAngle+=dt*33;
    const s=Math.sin(bot.heading),c=Math.cos(bot.heading),b=Math.sin(bot.bank),r=Math.cos(bot.bank);
    bot.forward=[s,c,0];bot.right=[c*r,-s*r,-b];bot.up=[c*b,-s*b,r];
  }
  bot.tracers=bot.tracers.filter(t=>(t.age+=dt)<t.duration);
  bot.flash=Math.max(0,bot.flash-dt);bot.cool-=dt;
  if(!g.lifted||bot.mode==="free"||form||bot.cool>0||!target||target.boss||target.shield||
    target.drop>0||target.occluded||target.stealth||target.protect||!g.foes.includes(target))return;
  if(Math.hypot(target.x-bot.x,target.y-bot.y,target.z-bot.z)>(bot.rotor?730:1180))return;
  bot.cool=attack?.65:1.5;bot.flash=.12;
  const pt=p=>({x:p.x,y:p.y,z:p.z});
  bot.tracers.push({origin:pt(bot),aim:pt(target),age:0,duration:.28});
  bot.fired++;g.stats.shots++;g.damage(target,1,bot);
}
// Rivals are stable target objects. Remote controls can never directly submit a hit.
export function duelStep(g,dt,keysFor,guide,defend){
  const pilots=g.pilots;
  g.elapsed+=dt;g.deadline=Math.max(0,300-g.elapsed);
  for(const p of pilots){
    p.foes=pilots.filter(q=>q!==p&&(!g.teams||q.id%2!==p.id%2)&&q.air&&q.lifted&&!q.down&&q.agl>12).map(q=>{
      const e=q.rival;
      Object.assign(e,{x:q.x,y:q.y,z:q.z,hp:q.hp,heading:q.heading,action:q.callsign,flash:q.flash});
      return e;
    });
    p.cool-=dt;
    guide(p);
    if(p.down||!p.air||!p.lifted||p.agl<=12){p.lock=p.seeking=null;p.acquired=0;p.missiles=[];continue;}
    const keys=keysFor(p);
    defend(p,dt,keys);
    p.aimWeapons(dt,keys);
  }
  if(g.arenaMode==="last"){
    const survivors=pilots.filter(p=>!p.down);
    g.phase=survivors.length+" LEFT";
    if(survivors.length<=1||!g.deadline){
      const winner=survivors.length===1?survivors[0]:null;
      g.winner=winner?.id??-1;g.finish(winner?winner.callsign+" survives":"Draw",winner===g);g.finale=0;
    }
    return;
  }
  if(g.arenaMode==="bases"){
    for(const side of [0,1]){
      const base=g.bases[side];
      base.wait=Math.max(0,base.wait-dt);
      for(const p of pilots)if(p.id%2!==side&&!p.down&&p.air&&p.agl>12&&p.agl<260&&Math.hypot(p.x-base.x,p.y-base.y)<380&&keysFor(p).has("Space")&&!p.gunWait&&!base.wait){
        base.hp=Math.max(0,base.hp-4);base.wait=.2;
      }
    }
    const [blue,red]=g.bases;
    g.phase="BASE "+blue.hp+" / "+red.hp;
    if(!blue.hp||!red.hp||!g.deadline){
      g.winner=blue.hp===red.hp?-1:Number(red.hp>blue.hp);
      g.finish(g.winner<0?"Draw":g.winner?"Red base survives":"Blue base survives",g.winner===0);g.finale=0;
    }
    return;
  }
  if(g.teams){
    const scores=[0,0];
    for(const p of pilots)scores[p.id%2]+=p.kills;
    g.phase="BLUE "+scores[0]+"  /  RED "+scores[1];
    if(Math.max(...scores)>=5||!g.deadline){
      g.winner=scores[0]===scores[1]?-1:Number(scores[1]>scores[0]);
      g.finish(g.winner<0?"Draw":g.winner?"Red wins":"Blue wins",g.winner===0);g.finale=0;
    }
    return;
  }
  const sorted=[...pilots].sort((a,b)=>b.kills-a.kills);
  g.phase="FIRST TO 3";
  if(sorted[0].kills>=3||!g.deadline){
    const winner=sorted[0].kills===sorted[1].kills?null:sorted[0];
    g.winner=winner?.id??-1;
    g.finish(winner?winner.callsign+" wins":"Draw",winner===g);
    g.finale=0;
  }
}
export function duelHit(g,e,power,shooter){
  const q=g.pilots.find(p=>p.rival===e);
  if(!q||q.down||q===shooter||!q.air||q.agl<=12||shooter.agl<=12||!shooter.foes.includes(e)||power>1&&q.t-q.flareAt<1.15)return;
  g.stats.hits++;shooter.hits++;
  q.hp=Math.max(0,q.hp-(power>1?40:8));q.hit=.24;q.effect("damage");
  if(!q.hp){shooter.kills++;q.lose("Shot down");}
}

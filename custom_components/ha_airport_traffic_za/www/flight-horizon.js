// Operation Iron Horizon. All positions and clocks belong to the simulated airfield.
const op13=(title,airport,mode,team,brief,limit=520)=>({title,airport,mode,team,brief,limit,iron:true,bonus:"Keep every installation operational"});
export const horizonTour={
  silent13:op13("Silent Skies","FALA","intercept",["spectre13","widow"],"Identify the unknown signal within 500 m. Destroy both raiders."),
  coast13:op13("Coastal Invasion","FALE","intercept",["kraken","hydra","razor"],"Defend the patrol group. The Kraken fires barrages at the ships."),
  shield13:op13("Broken Shield","FAOR","strike",["scorpion13","sentinel","scorpion13","walker"],"Protect the radar sites. Destroy the shield bearer first. Hover near damaged stations to repair them."),
  valley13:op13("Valley of Fire","FAGG","intercept",[],"Follow seven rings below 190 m above terrain. Five seconds of radar exposure ends the sortie."),
  hawk13:op13("Black Hawk","FAPE","strike",["scorpion13","walker","widow"],"Clear the search zone. Hover under 55 m within 120 m for four seconds at each of two SOS signals. Land at base."),
  sky13:op13("Sky Fortress","FACT","intercept",["warbringer","sentinel","hydra"],"Break the escort shield and intercept the heavy command bomber before it destroys the port."),
  hunt13:op13("Night Hunter","FAPP","intercept",["spectre13","spectre13","widow"],"Switch to Thermal under Assist to reveal cloaked contacts. Watch for capture beams."),
  defence13:op13("Last Defence","FABL","intercept",["warbringer","hydra","spectre13"],"Protect three forward airfields. Land at the relief strip if the main runway is lost."),
  void13:op13("Into the Void","FAKN","intercept",["tempest12","sentinel","widow","hydra"],"Cross the storm barrier below 250 m at the marker. Silence the storm guard."),
  iron13:op13("Iron Horizon","FAOR","intercept",["sentinel","prime13","spectre13"],"Destroy the shield, break Titan Prime's armour and eliminate the invasion engine. Land after the last drone falls.",880)
};
export const challenges13={
  rush13:{title:"Boss Rush",limit:900,team:["behemoth"],brief:"Defeat four increasingly powerful command groups. Recover ammunition between waves."},
  rescue13:{title:"Search and Rescue",limit:480,team:["scorpion13","walker"],brief:"Clear both threats, hover at each SOS for four seconds under 55 m, then land at home."},
  fuel13:{title:"Air refuelling",limit:480,team:[],brief:"Approach from behind. Match the tanker's 115 m/s (224 kt) within 22 m/s. Hold 25–130 m behind for five seconds."},
  deck13:{title:"Carrier qualification",limit:600,team:[],brief:"Launch from the training deck. Pass the offshore marker. Return along runway heading with gear down, under 195 kt, and catch a wire. Assist can land."}
};
export const enemies13={
  spectre13:["Spectre",14,55,"#bb9cff","Cloaks behind you. Thermal breaks the cloak.","ghost"],
  scorpion13:["Scorpion",21,52,"#ed8844","Mobile seeker battery. Use countermeasures.","walker"],
  widow:["Widow",23,63,"#ff6699","Break its beam with a flare or retreat past 430 m.","gunship"],
  warbringer:["Warbringer",48,116,"#ffaa67","Siege bomber. Break the armour during banking passes.","destroyer"],
  hydra:["Hydra",19,64,"#8fe4fa","Splits into three smaller drones.","interceptor"],
  kraken:["Kraken",57,135,"#51f7cb","An ocean dreadnought. Attack between salvos.","destroyer"],
  sentinel:["Sentinel",16,56,"#88efff","Attack first to drop the escort shields.","guard"],
  prime13:["Titan Prime",90,182,"#ffe67c","Three phases. Eliminate shield guards before firing at the engine.","destroyer"]
};
export const hostile13=Object.fromEntries(Object.entries(enemies13).map(([id,[name,hull,radius,color,brief]])=>[id,{name,hull,radius,color,brief}]));
const separation13=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function station13(g,u,v,z=0){
  const a=g.r.point(u,v);a.z=g.terrain.height(a.x,a.y)+z;return a;
}
export function beginHorizon(g,id){
  if(!horizonTour[id]&&!challenges13[id])return;
  g.iron=true;g.cell=true;g.sector13=0;
  if(["silent13","hawk13"].includes(id))g.weather="Dawn";
  if(["hunt13","shield13"].includes(id))g.weather="Night";
  if(["void13","iron13"].includes(id))g.weather="Storm";
  if(["silent13","void13"].includes(id))g.beacon=station13(g,3280,460,160);
  if(id==="valley13"){
    g.gates=Array.from({length:7},(_,i)=>station13(g,2070+1270*i,540*Math.sin(i*1.21),98));
    for(const gate of g.gates)gate.radius=107;
    g.contact=g.gates[0];
  }
  if(id==="fuel13"){g.fuel=37;g.beacon=station13(g,2100,0,290);}
  if(id==="deck13"){g.beacon=station13(g,2650,370,186);g.deckTrial=true;}
  if(!g.gates&&!["fuel13","deck13"].includes(id)){
    const air=id==="defence13";
    g.sites=["Relay","Hangar","Bridge","Convoy"].map((name,i)=>({
      ...station13(g,...(air&&i<3?[[1800,1150],[3250,-1100],[4100,420]][i]:[[420,535],[980,-485],[1590,935],[2040,-670]][i])),
      name:air&&i<3?["North strip","South strip","East strip"][i]:name,kind:air&&i<3?4:i,hp:100
    }));
    g.nextRaid=19;g.runwayHP=100;
  }
}
export function horizonKill(g,e){
  if(e.role==="hydra"&&!g.drill)for(let i=0;i<3;i++){
    g.launch(e,i,"swarm");
    const d=g.foes.at(-1);d.goal={x:e.x+160*Math.cos(i*2.09),y:e.y+160*Math.sin(i*2.09),z:e.z+48};
  }
  if(!g.iron||g.foes.length!==1)return false;
  if(g.beacon)return true;
  const id=g.operation;
  if(id==="rush13"&&g.sector13<3){
    const wave=[["warbringer","razor"],["overlord","hydra"],["prime13","sentinel"]][g.sector13++];
    g.wave=g.sector13+1;g.checkpoint=g.sector13;
    wave.forEach((role,i)=>g.launch(g.carrier,i,role));
    for(const p of g.pilots||[g]){p.ammo=6;p.reload=0;p.hp=Math.min(p.maxHull,p.hp+20);}
    g.effect("wave");return true;
  }
  if(["rescue13","hawk13","iron13"].includes(id)||g.runwayHP<=0){
    g.stage=["hawk13","rescue13"].includes(id)?2:4;
    g.checkpoint=1;g.beacon=g.stage===2?station13(g,1910,-620,22):g.r.point(230,0,8);g.holdTime=0;
    g.shots=[];return true;
  }
  g.finish("Airspace secure",true);return true;
}
export function horizonAction(g,e,target,d,dt){
  if(!enemies13[e.role])return false;
  const pilots=g.pilots||[g],aim=Math.atan2(target.x-e.x,target.y-e.y);
  if(e.role==="spectre13"){
    e.stealth=e.t%10<6&&d>285&&!pilots.some(p=>p.sensor==="Thermal"&&separation13(p,e)<2100);
    if(e.stealth){
      e.heading=Math.atan2(target.x-e.x-260*Math.sin(target.heading),target.y-e.y-260*Math.cos(target.heading));
      e.x+=Math.sin(e.heading)*dt*250;e.y+=Math.cos(e.heading)*dt*250;
      e.z=Math.max(g.terrain.height(e.x,e.y)+50,e.z+(target.z+18-e.z)*dt);
      e.action="Cloaked";e.fire=.38;return true;
    }
  }
  if(e.role==="sentinel"){
    for(const q of g.foes)if(!q.boss&&q.role!=="sentinel")q.protect=e;
    e.turret=aim;e.pulse=.22;e.weak=e.t%5<1.7;
  }
  if(e.role==="widow"){
    const caught=d<430&&e.t%8<3&&target.t-target.flareAt>1.3;
    e.beam=caught?{x:target.x,y:target.y,z:target.z}:null;
    if(caught){
      target.snared=target.t+.1;target.speed*=Math.exp(-dt*.28);
      target.vx*=Math.exp(-dt*1.6);target.vy*=Math.exp(-dt*1.6);e.action="Capture";
    }
  }
  if(e.role==="scorpion13")e.turret=aim;
  if(e.role==="kraken"){
    e.heading=e.t*.087;e.turret=aim;e.x=e.goal.x+85*Math.sin(e.heading);e.y=e.goal.y+85*Math.cos(e.heading);
    e.z=g.terrain.height(e.x,e.y)+19+2*Math.sin(e.t);e.weak=e.t%7>4;
  }
  if(e.role==="warbringer"){e.weak=Math.abs(Math.sin(e.heading-aim))>.65;e.bank=.22*Math.sin(e.t*.32);}
  if(e.role==="prime13"){
    const tier=e.hp/e.max<.34?2:e.hp/e.max<.68?1:0;
    if(tier>(e.tier||0)){
      e.tier=tier;e.armour=5;e.pulse=1;g.effect("charge");
      if(!g.drill)for(let i=0;i<2;i++)g.launch(e,i,tier===1?"razor":"swarm");
    }
    e.weak=e.t%6>3;e.action=["Siege","Swarm","Overload"][tier];
    if(tier===2)e.fire=Math.min(e.fire,2.8);
  }
  return false;
}
function raid13(g,team,dt){
  if(!g.sites)return;
  if(g.elapsed>g.nextRaid&&g.foes.length>1){
    const aggressor=g.foes.find(q=>!q.boss&&!q.drop&&q.role!=="sentinel");
    const surviving=g.sites.filter(s=>s.hp>0);
    if(aggressor&&surviving.length){
      const site=surviving.sort((a,b)=>separation13(a,aggressor)-separation13(b,aggressor))[0];
      const defended=team.some(p=>separation13(p,site)<570);
      site.hp=Math.max(0,site.hp-(defended?4:aggressor.capital?51:29));
      g.strike13={from:{x:aggressor.x,y:aggressor.y,z:aggressor.z},to:site,until:g.t+.72};
      if(!site.hp){
        g.burst(site,false);g.runwayHP=Math.max(0,g.runwayHP-50);
        if(g.operation==="defence13"&&g.sites.slice(0,3).every(s=>!s.hp))return g.finish("All three airfields lost");
      }
      g.mark={...site,by:site.name};g.radio={text:site.name+" · "+site.hp+"% · defend within 570 m",until:g.t+5};
    }
    g.nextRaid=g.elapsed+16;
  }
  for(const site of g.sites)if(site.hp>0&&site.hp<100&&team.some(p=>p.agl<85&&separation13(p,site)<154)){
    site.hp=Math.min(100,site.hp+16*dt);g.radio={text:"Repairs · "+site.name+" "+Math.ceil(site.hp)+"%",until:g.t+.45};
  }
}
export function horizonStep(g,dt){
  const id=g.operation,pilots=g.pilots||[g],team=pilots.filter(p=>p.air&&!p.down);
  raid13(g,team,dt);
  if(g.result||id==="valley13")return;
  if(id==="rush13")g.phase="BOSS "+(g.sector13+1)+" / 4";
  const boss=g.foes.find(e=>e.role==="prime13");
  if(boss)g.phase="TITAN · "+((boss.tier||0)+1)+" / 3";
  if(!g.beacon)return;
  const mark=g.beacon;
  if(id==="fuel13"){
    const a=Math.max(0,g.elapsed-38)*.026,t=Math.min(38,g.elapsed);
    Object.assign(mark,g.r.point(2100+115*t+4423*Math.sin(a),4423*(1-Math.cos(a)),300),{civil:true,heading:g.r.angle+a});
    mark.z=Math.max(mark.z,g.terrain.height(mark.x,mark.y)+185);
    g.traffic.push(mark);
    const linked=team.find(p=>{
      const x=mark.x-p.x,y=mark.y-p.y,s=Math.sin(mark.heading),c=Math.cos(mark.heading);
      return x*s+y*c>25&&x*s+y*c<130&&Math.abs(x*c-y*s)<26&&Math.abs(mark.z-p.z)<25&&Math.abs(p.speed-115)<22;
    });
    g.holdTime=linked?g.holdTime+dt:0;g.phase="TANKER · 224 KT · "+Math.floor(g.holdTime)+"/5";
    if(g.holdTime>=5){linked.fuel=100;return g.finish("Fuel transfer complete",true);}
  }else if(g.stage===4){
    const relief=g.runwayHP<=0;
    g.phase=relief?"RELIEF STRIP · LAND":"RETURN AND LAND";
    if(relief)Object.assign(mark,g.r.point(4900,1280,5));
    if(pilots.some(p=>p.lifted&&!p.air&&!p.down&&(!relief||p.relief)))return g.finish("Wing recovered",true);
  }else if(g.stage>=2){
    const ok=team.some(p=>separation13(p,mark)<120&&p.agl<55&&Math.hypot(p.vx,p.vy)<16);
    g.holdTime=ok?g.holdTime+dt:0;g.phase="SOS "+(g.stage-1)+" / 2 · "+Math.floor(g.holdTime)+"/4";
    if(g.holdTime>=4){
      g.stage++;g.checkpoint++;g.holdTime=0;g.effect("gate");
      Object.assign(mark,g.stage===3?station13(g,3070,540,28):g.r.point(250,0,8));
    }
  }else{
    g.phase=id==="deck13"?"OUTBOUND · MARKER":id==="void13"?"CROSS BELOW 250 M":"IDENTIFY · 500 M";
    if(team.some(p=>separation13(p,mark)<500&&(id!=="void13"||p.agl<250))){
      if(id==="deck13"){g.stage=4;Object.assign(mark,g.r.point(151,0,8));}
      else{
        g.beacon=null;g.mark=null;g.phase="CLEAR SECTOR";g.checkpoint=1;g.effect("gate");
        if(g.foes.length===1)g.finish("Sector secure",true);return;
      }
    }
  }
  g.mark={...mark,by:"Mission"};g.contact=mark;
}

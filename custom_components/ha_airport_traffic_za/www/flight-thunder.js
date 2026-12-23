// Operation Thunderstrike. Each sortie remains playable independently.
const chapter=(title,airport,mode,limit,team,brief,bonus)=>({title,airport,mode,limit,team,brief,bonus,thunder:true});
export const thunderTour={
  dawn:chapter("Silent Dawn","FACT","intercept",310,["wraith","scout"],"Fly within 900 m to identify the silent contacts. Then engage to restore long-range radar.","Take no damage"),
  broken:chapter("Broken Skies","FAOR","intercept",380,["mk2","titan","mk2"],"Break the interceptor screen. Disable the carrier before it deploys more pairs.","Use no flares"),
  coastal:chapter("Coastal Strike","FALE","strike",400,["harvester","nest","harvester"],"Stop the energy siphons before the runway goes dark. Destroy the nest to reduce later reinforcements.","Keep the runway intact"),
  black:chapter("Black Mountain","FAGG","intercept",280,[],"Stay below 215 m above terrain. Follow seven valley gates before radar locks.","Avoid radar entirely"),
  one:chapter("Rescue One","FALA","strike",460,["siege","nest"],"Clear the LZ. Hover under 60 m within 130 m for 5 seconds, then fly the pilot home to unlock support.","Take no damage"),
  city:chapter("City Under Siege","FAOR","strike",440,["siege","siege","harvester","nest"],"Stop the walkers before the grid falls. Save Johannesburg to restore fast field repairs.","Keep the runway intact"),
  run:chapter("Thunder Run","FABL","intercept",460,["caller","mk2","artillery"],"Protect the convoy through the storm for 96 seconds and clear its route.","Protect every truck"),
  leviathan:chapter("The Leviathan","FALE","intercept",460,["leviathan","wraith","mk2"],"Break the battleship’s armour. Attack its exposed engines from astern and clear the escape drones.","Finish above 75% hull"),
  last:chapter("Last Defence","FALA","intercept",480,["bomber","titan","bomber","caller"],"Defend the last airport. Silence the storm before the next carrier strike.","Keep the runway intact"),
  eye:chapter("Eye of the Invasion","FAOR","intercept",900,["mk2","wraith"],"Clear the sentries and four rotating shield nodes. Fly the green tunnel in runway direction. Fire on the core, escape through the far end and land at base.","Finish above 75% hull")
};
export const thunderRoles={
  mk2:["Interceptor Mk II",10,51,"#ff775f","Loops to evade. Fire on the exposed belly during a loop.","interceptor"],
  wraith:["Wraith",11,51,"#bb9aff","Ambushes under cloak. Fire as the cloak drops.","ghost"],
  harvester:["Harvester",15,53,"#75efb0","Drains base energy. Hit the glowing siphon during a drain.","generator"],
  leviathan:["Leviathan",66,151,"#ffaa52","Armoured battleship. Approach the engines from behind.","destroyer"],
  siege:["Siege Walker",17,57,"#f29cff","Charges a siege cannon. Hit its open breech while charging.","walker"],
  nest:["Drone Nest",21,68,"#bdef78","Builds drones. Strike its spawning chamber when it opens.","foundry"],
  caller:["Storm Caller",16,65,"#87c5ff","Creates a storm. Strike after a lightning discharge.","gunship"],
  titan:["Titan Carrier",43,130,"#ff8c99","Launches pairs of interceptors. Aim at the open launch bays.","dropship"],
  core:["Reactor",9,50,"#ffb153","Shoot through the tunnel and accelerate out.","generator"]
};
export const thunderSpecies=Object.fromEntries(Object.entries(thunderRoles).map(([id,[name,hull,radius,color,brief]])=>[id,{name,hull,radius,color,brief}]));
export function thunderInit(g,history={}){
  if(!thunderTour[g.operation])return;
  const id=g.operation;
  g.shortRadar=!history.dawn&&id!=="dawn";
  g.backup=!!history.one&&id!=="one";
  g.fastRepair=!!history.city;
  g.reinforce=!history.coastal&&["city","run","last","eye"].includes(id);
  if(id==="dawn"){g.weather="Sunset";g.phase="IDENTIFY · 900 m";}
  if(["run","eye"].includes(id))g.weather="Storm";
  if(id==="black")g.gates=Array.from({length:7},(_,i)=>{
    const p=g.r.point(2300+1450*i,Math.sin(i*1.23)*510);
    return {...p,z:g.terrain.height(p.x,p.y)+114,radius:102};
  });
}
export function thunderStep(g,dt){
  const id=g.operation,team=g.pilots||[g];
  if(g.backup&&team.some(p=>p.hp>0&&p.hp<p.maxHull*.42)){
    for(const p of team)if(!p.down)p.hp=Math.min(p.maxHull,p.hp+28);
    g.backup=false;g.effect("ready");g.message={text:"Rescue wing · Hull patched",until:g.t+4};
  }
  if(g.reinforce&&g.elapsed>26&&g.foes.length>1&&g.stage<2){
    g.reinforce=false;g.launch(g.carrier,5,g.rotor?"crawler":"swarm");g.effect("incoming");
  }
  if(id==="dawn"&&!g.scanned&&team.some(p=>g.foes.some(e=>!e.boss&&!e.drop&&Math.hypot(p.x-e.x,p.y-e.y,p.z-e.z)<900))){
    g.scanned=true;g.phase="CLEAR CONTACTS";g.effect("lock");
  }
  if((id!=="eye"&&!g.fortress)||g.stage<2)return;
  const boss=g.carrier;
  if(g.stage===5){
    g.phase="REGROUP · LAND AT BASE";
    if(team.some(p=>p.lifted&&!p.down&&!p.air&&Math.hypot(p.x-g.base.x,p.y-g.base.y)<g.r.len))g.finish(g.fortress?"Supercell dispersed":"Thunderstrike complete",true);
    return;
  }
  const gate=g.gates[g.lap];
  g.contact=gate;
  const level=g.stage;
  if(level===4){
    g.escapeClock-=dt;g.phase="ESCAPE "+Math.ceil(g.escapeClock)+"s";
    if(g.escapeClock<=0)return g.finish("Tunnel collapsed");
    if(Math.floor(g.escapeClock*2)!==Math.floor((g.escapeClock+dt)*2))g.burst(g.gates[Math.min(g.lap-1,Math.floor(((g.fortress?16:24)-g.escapeClock)*.55))],false);
  }
  for(const p of team){
    if(p.down||!p.air)continue;
    const [along,side]=g.r.relative(p),[centre,x]=g.r.relative(boss);
    const radial=Math.hypot(side-x,p.z-gate.z);
    if(g.lap>0&&Math.abs(along-centre)<875&&radial>gate.radius+13&&p.id===g.runner)return g.finish("Tunnel impact");
    if(level===3&&p.id===g.runner&&along>centre+240)return g.finish("Reactor missed");
    if(Math.hypot(p.x-gate.x,p.y-gate.y,p.z-gate.z)>gate.radius)continue;
    if(g.lap&&p.id!==g.runner)continue;
    g.runner=p.id;g.lap++;g.stats.gates=g.lap;g.effect("gate");
    if(g.lap===2){
      g.stage=3;g.phase="FIRE · REACTOR";
      const e=g.spawn();Object.assign(e,g.gates[5],{role:"core",ground:false,hp:g.fortress?14:9,max:g.fortress?14:9,bank:0,pitch:0,fire:99,turret:0});
    }
    if(g.lap===g.gates.length){
      g.stage=5;g.wave=3;g.checkpoint=4;g.gates=null;g.contact=null;g.mark={...g.base,by:"RTB"};
      boss.hp=0;g.wrecks.push({x:boss.x,y:boss.y,z:boss.z,heading:boss.heading,role:"carrier",t:g.t,capital:true});g.foes=[];g.burst(boss,true);g.effect("detonate");g.weather="Sunset";
    }else{g.contact=g.gates[g.lap];if(g.lap===1)g.phase="FOLLOW THE RINGS";}
    break;
  }
}
export function thunderKill(g,e){
  if(g.operation!=="eye"&&!g.fortress)return false;
  const boss=g.carrier;
  if(e.role==="core"){
    g.stage=4;g.escapeClock=g.fortress?16:24;g.effect("charge");g.checkpoint=3;
    return true;
  }
  if(g.foes.length>1)return true;
  if(!g.stage){
    g.phase=g.fortress?"BREAK SIX RELAYS":"DESTROY FOUR SHIELD NODES";g.wave=4;g.stage=1;g.checkpoint=1;
    boss.shield=false;boss.ward=true;
    for(let i=1;i<=(g.fortress?6:4);i++)Object.assign(g.spawn(),{role:"turret",node:i,hp:9,max:9,bank:0,pitch:0,flash:0,fire:3+i});
  }else if(g.stage===1){
    g.stage=2;g.checkpoint=2;g.lap=0;g.message=null;g.phase="LINE UP · RUNWAY HEADING";g.effect("gate");g.shots=[];
    const [a,s]=g.r.relative(boss);
    g.gates=Array.from({length:9},(_,i)=>({...g.r.point(a+(i-4)*235,s,boss.homeZ-170),radius:g.fortress?94:113}));
    g.contact=g.gates[0];boss.shield=true;
  }
  return true;
}

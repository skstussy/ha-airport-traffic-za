// Supercell uses airport-relative metres. All objectives run on the mission clock.
const sortie12=(title,airport,mode,limit,team,brief,bonus="Keep the runway intact")=>({title,airport,mode,limit,team,brief,bonus,supercell:true});
export const superTour={
  light12:sortie12("First Light","FACT","intercept",300,["phantom12","razor"],"Scan the beacon from within 700 m, then neutralise the contacts.","Take no damage"),
  cape12:sortie12("Cape Under Fire","FACT","intercept",400,["bomber","razor","behemoth","bomber"],"Intercept the bombers before the fortress reaches the airfield."),
  sea12:sortie12("Sea of Shadows","FALE","intercept",450,["destroyer","phantom12","reaper12"],"Protect the patrol group off Durban. Destroy the battleship first.","Protect every ship"),
  arrow12:sortie12("Broken Arrowhead","FAGG","strike",540,["colossus","nest"],"Defeat the guards. Hover under 65 m within 150 m of both crews for three seconds each and return to base.","Finish above 75% hull"),
  electric:sortie12("Electric Sky","FALA","intercept",390,["tempest12","razor","tempest12"],"Hunt the storm generators. Avoid the bright electrical fields that disrupt targeting.","Use no flares"),
  falls:sortie12("Johannesburg Falls","FAOR","strike",460,["colossus","artillery","colossus","jammer"],"Silence the barrage before the city loses power."),
  power12:sortie12("Operation Blackout","FABL","strike",440,["generator","walker","generator"],"Destroy the shield network. Hover within 150 m of each relay below 65 m to restore radar."),
  hive12:sortie12("The Swarm","FALE","intercept",500,["queen","queen","reaper12"],"Destroy both hive queens before their drone swarms overwhelm the wing.","Finish above 75% hull"),
  squad12:sortie12("Last Squadron","FALA","intercept",520,["razor","reaper12","behemoth","phantom12"],"Rally the defence flight within 700 m of the marker for covering fire, then clear the sector."),
  overlord12:sortie12("The Overlord","FAOR","intercept",1000,["overlord","queen","tempest12","razor"],"Silence the command flight and six rotating nodes. Enter on runway heading, shoot the reactor, escape and land.","Finish above 75% hull")
};
export const teamOps={
  vip12:{title:"Protect the VIP",limit:380,team:["razor","reaper12","phantom12"],brief:"Escort the gold transport for 80 seconds and clear its pursuers."},
  capture12:{title:"Airport capture",limit:430,team:["colossus","artillery","jammer"],brief:"Clear the garrison. Hold the marked runway below 95 m for 12 seconds. Use a helicopter for a steady hover."},
  muster12:{title:"Formation challenge",limit:260,team:[],brief:"Match the moving lead. Stay 35–260 m away and within 50 m of its height for 18 seconds."}
};
export const cellUnits={
  phantom12:["Phantom",11,45,"#b89bff","Closes under cloak. Watch for the violet tail as it decloaks.","ghost"],
  razor:["Razorwing",9,47,"#ff6b59","Fast rolling attacks. Lead the turn on its return pass.","interceptor"],
  queen:["Hive Queen",28,89,"#ff9cca","Spawns pairs of drones. Hit the glowing hatch.","dropship"],
  colossus:["Colossus",32,88,"#eda253","Armoured walker. Break its exposed knee drives when it braces.","walker"],
  tempest12:["Tempest",19,65,"#7bdfff","A moving storm cell. Strike between electrical pulses.","gunship"],
  reaper12:["Reaper",15,58,"#ff8276","Hunts the weakest aircraft. Keep damaged pilots covered.","elite"],
  behemoth:["Behemoth",52,144,"#ffd293","Flying fortress. Attack its side engines.","destroyer"],
  overlord:["Overlord",65,164,"#e5a7ff","Directs coordinated attacks. Destroy the command spine.","destroyer"]
};
export const cellSpecies=Object.fromEntries(Object.entries(cellUnits).map(([id,[name,hull,radius,color,brief]])=>[id,{name,hull,radius,color,brief}]));
function rallyPoint(g,a,s,h=34){
  const p=g.r.point(a,s);p.z=g.terrain.height(p.x,p.y)+h;return p;
}
export function cellInit(g,id){
  if(!superTour[id]&&!teamOps[id])return;
  g.cell=true;g.fortress=id==="overlord12";
  if(["electric","overlord12","sea12"].includes(id))g.weather="Storm";
  if(["power12","falls"].includes(id))g.weather="Night";
  if(["light12","squad12"].includes(id)){
    g.weather="Dawn";g.beacon=rallyPoint(g,2930,530,175);g.phase=id==="light12"?"SCAN · 700 m":"RALLY · 700 m";
  }
  if(id==="muster12")g.beacon=rallyPoint(g,1770,165,115);
  if(id==="vip12")g.vip={...rallyPoint(g,1900,400,245),hp:100,civil:true,heading:g.heading};
}
export function cellKill(g,e){
  if(!g.cell||g.fortress||g.foes.length!==1)return false;
  const id=g.operation;
  if(["arrow12","power12","capture12"].includes(id)){
    g.stage=2;g.checkpoint=1;g.holdTime=0;g.beacon=id==="capture12"?g.r.point(g.r.len*.65,0,22):rallyPoint(g,1820,-420);g.effect("gate");return true;
  }
  if(id==="vip12"||g.beacon)return true;
  if(teamOps[id]){g.finish("Sector secured",true);return true;}
  return false;
}
export function cellStep(g,dt){
  const id=g.operation,t=g.elapsed,pilots=g.pilots||[g],near=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  if(g.fortress&&g.stage){g.traffic=[];return;}
  const active=pilots.filter(p=>p.air&&!p.down);
  if(g.vip){
    const v=g.vip;
    Object.assign(v,rallyPoint(g,1850+1500*Math.sin(t*.046),850+850*Math.cos(t*.046),250));
    v.heading=g.r.angle+Math.atan2(-850*Math.sin(t*.046),1500*Math.cos(t*.046));
    const escort=active.some(p=>near(p,v)<850);
    if(!escort&&t>10&&g.foes.some(e=>!e.boss&&near(e,v)<2300))v.hp=Math.max(0,v.hp-dt*1.9);
    g.phase="VIP "+Math.ceil(v.hp)+"% · "+Math.max(0,Math.ceil(80-t))+" s";
    g.mark={...v,by:"VIP"};
    if(!v.hp)return g.finish("Transport lost");
    if(g.foes.length===1&&t>=80)return g.finish("VIP safely escorted",true);
  }
  if(!g.iron&&g.beacon){
    const p=g.beacon;
    if(id==="muster12"){
      const a=t*.045;
      Object.assign(p,rallyPoint(g,1610+1850*Math.sin(a),145+1850*(1-Math.cos(a)),120),{heading:g.r.angle+a});
      const ok=active.some(q=>near(q,p)>35&&near(q,p)<260&&Math.abs(q.z-p.z)<50);
      g.holdTime=Math.max(0,g.holdTime+(ok?dt:-.3*dt));g.phase="HOLD FORMATION "+Math.floor(g.holdTime)+"/18";
      if(g.holdTime>=18)return g.finish("Precision wing",true);
    }else if(id==="light12"||id==="squad12"){
      if(active.some(q=>near(q,p)<700)){
        g.rallied=true;g.beacon=null;g.mark=null;g.phase="CLEAR CONTACTS";g.effect("gate");
        if(g.foes.length===1)return g.finish("Sector secured",true);
      }
    }else if(g.stage>=2){
      const cap=id==="capture12",duration=cap?12:g.stage===4?1:3;
      const ok=active.some(q=>near(q,p)<(cap?440:150)&&q.agl<(cap?95:65)&&(cap||Math.hypot(q.vx,q.vy)<16));
      g.holdTime=ok?g.holdTime+dt:cap?Math.max(0,g.holdTime-dt*.4):0;
      g.phase=(cap?"CAPTURE":g.stage===4?"HOME":id==="power12"?"POWER":"PICKUP")+" "+Math.floor(g.holdTime)+"/"+duration;
      if(g.holdTime>=duration){
        if(cap||g.stage===4||id==="power12"&&g.stage===3)return g.finish(cap?"Airport captured":id==="power12"?"Grid restored":"Crews recovered",true);
        g.stage++;g.checkpoint++;g.holdTime=0;g.effect("gate");
        g.beacon=g.stage===3?rallyPoint(g,2850,610):g.r.point(230,0,28);
      }
    }
    if(g.beacon){g.contact=g.beacon;g.mark={...g.beacon,by:"Objective"};}
  }
  if(id==="power12")g.shortRadar=g.stage<3;
  if(g.foes.length>1&&g.stats.kills)g.checkpoint=Math.max(g.checkpoint,1);
  // Local airfield defence, relief helicopters and civilian diversion traffic.
  g.traffic=[];
  if(g.vip)g.traffic.push(g.vip);
  if(id==="muster12")g.traffic.push(g.beacon);
  const lead=active[0]||g;
  const count=(g.fill?Math.max(0,4-pilots.length-Number(!!g.ai)):0)+(g.rallied?2:0);
  for(let i=0;i<count;i++){
    const side=(i%2?1:-1)*(75+55*Math.floor(i/2)),back=75+40*i;
    const s=Math.sin(lead.heading),c=Math.cos(lead.heading);
    g.traffic.push({x:lead.x+c*side-s*back,y:lead.y-s*side-c*back,z:lead.z+17+i*9,heading:lead.heading,bot:true});
  }
  for(let i=0;i<4;i++){
    const a=t*(i===3?.09:.035)+i*2.1,civil=i===2;
    const r=i===3?620:civil?3800:2380;
    const p=rallyPoint(g,1330+r*Math.sin(a),r*Math.cos(a),civil?620+t*2:i===3?68:225);
    if(civil&&t>8){
      const out=rallyPoint(g,1330+r*Math.sin(8*.035+4.2),r*Math.cos(8*.035+4.2),650);
      if(t<150)g.traffic.push({...out,x:out.x+134*(t-8),z:out.z+(t-8)*4,civil,heading:Math.PI/2});
    }else g.traffic.push({...p,civil,heli:i===3,heading:g.r.angle-a});
  }
  if(t>8&&!g.diverted){g.diverted=true;g.radio={text:"Tower · Civil traffic diverting east",until:g.t+4};g.effect("radio");}
  if(t>(g.defenceAt||6)){
    g.defenceAt=t+(g.rallied?3:6);
    const origin=g.traffic.find(q=>q.bot)||g.base;
    const e=g.foes.find(q=>!q.boss&&!q.node&&!q.drop&&!q.stealth&&!q.protect&&near(q,origin)<(count?2600:1100)&&q.hp>3);
    if(e){g.support={...origin,z:origin.z+24,tx:e.x,ty:e.y,tz:e.z,until:g.t+.75};g.damage(e,count?2:1,{hits:0,kills:0});}
  }
  if(t>16&&!g.distress&&g.foes.length>2){
    g.distress=true;g.radio={text:g.vip?"VIP · Requesting escort":"Defence flight · Requesting cover",until:g.t+4};g.effect("radio");
  }
}

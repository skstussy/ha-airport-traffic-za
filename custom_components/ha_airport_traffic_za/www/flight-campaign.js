import {horizonTour,horizonStep} from "./flight-horizon.js";
import {cellStep,superTour,teamOps} from "./flight-supercell.js";
import {battleStep} from "./flight-storm.js";
// Host-side objectives. Positions are local metres, independent of real traffic.
export const sorties={
  silence:{title:"Blackout",airport:"FALA",mode:"strike",limit:310,team:["jammer","jammer","burrow","crawler"],brief:"Hunt two radar jammers during their transmission gaps. Clear the patrol."},
  escort:{title:"Convoy Escort",airport:"FABL",mode:"strike",limit:265,team:["artillery","crawler","burrow"],brief:"Cover three trucks heading north along the highway. Stop the guns and escort the trucks home."},
  harbour:{title:"Harbour Siege",airport:"FACT",mode:"intercept",limit:375,team:["destroyer","guard","swarm","swarm"],brief:"Fly to the fleet beacon. Eliminate the shield drone, destroyer and escorts before the ships sink."},
  hunters:{title:"Night Hunters",airport:"FAOR",mode:"intercept",limit:290,team:["ghost","elite","ghost"],brief:"Watch the radar in the dark. Engage when the stealth wings light up. Elites can shake off missiles."},
  mountain:{title:"Mountain Run",airport:"FAGG",mode:"intercept",limit:220,team:[],brief:"Cross five terrain-following gates below 280 m above ground. Avoid five seconds of radar exposure."},
  arrow:{title:"Broken Arrow",airport:"FAGG",mode:"strike",limit:340,team:["burrow","walker","swarm"],brief:"Eliminate the search party, hover below 60 m over the pilot for five seconds and fly back to the runway."},
  fortress:{title:"Alien Fortress",airport:"FABL",mode:"strike",limit:380,team:["foundry","generator","artillery","burrow","walker"],brief:"Disable the power relay and flatten the fortress before artillery destroys your airfield."},
  line:{title:"Last Line",airport:"FAOR",mode:"intercept",limit:485,team:["swarm","swarm","bomber"],brief:"Defeat three assaults on your airport, ending with a protected destroyer."}
};
export const extras={
  invasion:{title:"Co-op invasion",limit:540,brief:"Hold three sectors with friendly fighters and ground defence. Destroy supply ships before they repair the patrol. Expect portal reinforcements."},
  extraction:{title:"Search and rescue",limit:390,brief:"Hover over the survivor below 65 m and under 15 m/s for five seconds, then fly home. Fighters can cover your helicopter."},
  diversion:{title:"Emergency diversion",limit:360,brief:"Runway closed. Follow the alternate marker and touch down on the relief strip."},
  training:{title:"Flight school",limit:360,brief:"Follow the live instructor cues. Learn takeoff, level flight, navigation and landing."},
  race:{title:"Air race",limit:235,brief:"Race standard jets through eight gates in order. First pilot through the last gate wins."},
  formation:{title:"Formation flight",limit:0,brief:"Fly together. Choose Join formation on the radio for assisted station keeping. Land gently to finish."},
  survival:{title:"Survival",limit:0,brief:"Survive increasingly strong waves. Land to repair. Your longest run counts even on defeat."},
  defence:{title:"Airport defence",limit:420,brief:"Protect your runway against four waves of bombers, artillery and escorts."}
};
import {thunderTour,thunderStep} from "./flight-thunder.js";
export const courseMode=id=>id==="valley13"||id==="race"||id==="mountain"||id==="black";
export const waveMode=id=>["defence","line","survival","invasion"].includes(id);
export const peaceful=id=>courseMode(id)||id==="deck13"||id==="fuel13"||id==="muster12"||id==="formation"||id==="training"||id==="diversion";
const planar=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sideMission={
  contact:"Stop the call for help",coast:"Keep the runway intact",supremacy:"Use no flares",assault:"Keep the runway intact",
  rescue:"Take no damage",lightning:"Finish above 75% hull",silence:"Take no damage",escort:"Protect every truck",
  harbour:"Protect every ship",hunters:"Use no flares",mountain:"Avoid radar entirely",arrow:"Take no damage",
  fortress:"Keep the runway intact",line:"Keep the runway intact",final:"Finish above 75% hull"
};
export function optionalGoal(id){return horizonTour[id]?.bonus||superTour[id]?.bonus||teamOps[id]?.bonus||thunderTour[id]?.bonus||sideMission[id]||"";}
export function bonusMet(g){
  const goal=optionalGoal(g.operation);
  if(!goal||!g.win)return false;
  if(g.operation==="contact")return !g.called;
  if(["mountain","black"].includes(g.operation))return !g.detected;
  if(horizonTour[g.operation])return !g.sites||g.sites.every(s=>s.hp>0);
  if(goal==="Use no flares")return !g.usedFlares;
  if(goal.startsWith("Protect"))return g.asset?.hp===100;
  if(goal.startsWith("Keep"))return g.base.hp===100;
  return goal==="Take no damage"?!g.injured:g.hp>=g.maxHull*.75;
}
export function initSector(g,id){
  g.round=0;g.lap=0;g.exposure=0;g.checkpoint=0;g.hint="";
  if(id==="hunters")g.weather="Night";
  if(id==="silence")g.weather="Sunset";
  if(id==="extraction"){
    const p=g.r.point(2220,570);
    g.beacon={...p,z:g.terrain.height(p.x,p.y)+12};g.mark={...g.beacon,by:"SURVIVOR"};
  }
  if(id==="diversion"){
    g.mark={...g.r.point(4620,1280,30),by:"ALTERNATE"};g.phase="DIVERT TO RELIEF STRIP";
  }
  if(["arrow","one"].includes(id)){
    const p=g.r.point(2370,-395);
    g.beacon={...p,z:g.terrain.height(p.x,p.y)+17};
  }
  if(id==="training")g.hint="1 / 5    Raise power with W or the slider";
  if(id==="escort"||id==="run"||id==="harbour"||id==="sea12"||id==="coast13"){
    const sea=id==="harbour"||id==="sea12"||id==="coast13";
    let p=g.field[0].point(-540,820);
    if(sea){
      // Find a patch of sea in the actual bundled height grid.
      search:for(let r=1450;r<23000;r+=350)for(let j=0;j<36;j++){
        const x=r*Math.sin(j*.174533),y=r*Math.cos(j*.174533);
        if([0,270,-270].every(k=>g.terrain.height(x+k,y)+g.terrain.base<4)){p={x,y};break search;}
      }
    }
    g.asset={x:p.x,y:p.y,z:g.terrain.height(p.x,p.y)+3,hp:100,sea,heading:sea?1.57:g.field[0].angle};
    g.mark={...g.asset,by:sea?"FLEET":"CONVOY"};
  }
  if(courseMode(id)){
    g.gates=Array.from({length:id==="race"?8:5},(_,i)=>{
      const p=g.r.point(2030+i*1650,Math.sin(i*1.14)*(id==="race"?570:365));
      return {...p,z:g.terrain.height(p.x,p.y)+(id==="race"?172+56*Math.sin(i*2):127),radius:id==="race"?143:110};
    });
    g.contact=g.gates[0];
  }
}
export function waveRoles(g){
  if(!waveMode(g.operation))return null;
  const n=++g.round;
  if(g.operation==="invasion")return n===1?["dropship","swarm","crawler"]:n===2?["foundry","walker","bomber","scout"]:["destroyer","guard","artillery","elite"];
  if(g.operation==="line"&&n===1)return sorties.line.team;
  const air=["swarm","bomber","interceptor","elite","ghost","destroyer","guard","swarm"];
  const land=["crawler","artillery","burrow","walker","generator","jammer","crawler","walker"];
  const roster=(g.rotor?land:air).slice(0,Math.min(8,n+2));
  if(g.operation==="line"&&n===3)return ["destroyer","guard","elite","bomber","swarm"];
  return roster;
}
export function sectorKill(g){
  if(!waveMode(g.operation)||g.foes.length!==1)return false;
  if(g.round===(["invasion","line"].includes(g.operation)?3:g.operation==="defence"?4:-1))g.finish("Airport secured",true);
  else{
    g.foes=[];g.cleared=g.t+5;g.checkpoint=g.round;g.phase="REARM  ·  5s";g.effect("gate");
    for(const p of g.pilots||[g])if(!p.down)p.hp=Math.min(p.maxHull,p.hp+12);
  }
  return true;
}
export function sectorStep(g,dt){
  const id=g.operation,team=g.pilots||[g];
  if(g.cell)cellStep(g,dt);
  if(g.iron)horizonStep(g,dt);
  if(thunderTour[id]||g.fortress)thunderStep(g,dt);
  battleStep(g,dt);
  if(g.result)return;
  g.injured||=team.some(p=>p.hp<p.maxHull);
  g.usedFlares||=team.some(p=>p.flareWait>0);
  if(id==="training"){
    const n=g.stage;
    if(n===0&&g.power>.52)g.stage=1;
    if(n===1&&g.lifted)g.stage=2;
    if(n===2&&g.agl>30&&Math.abs(g.pitch)<.06&&Math.abs(g.bank)<.06)g.stage=3;
    if(n===3&&g.mapSeen)g.stage=4;
    g.hint=["1 / 5    Raise power with W or the slider",g.rotor?"2 / 5    Climb vertically above 12 m":"2 / 5    Pull up at rotation speed",
      "3 / 5    Climb above 100 ft, then press Level","4 / 5    Open Map to find the runway","5 / 5    Gear down · Land gently on the runway"][g.stage];
  }
  if(id==="formation"){g.phase="FORMATION";return;}
  if(waveMode(id)&&g.foes.length)g.phase="WAVE "+g.round+" · "+(g.foes.length-1)+" LEFT";
  if(courseMode(id)){
    if(id==="mountain"||id==="black"||id==="valley13"){
      const high=team.some(p=>p.air&&p.agl>(id==="valley13"?190:id==="black"?215:280));
      g.detected||=high;
      g.exposure=Math.max(0,g.exposure+(high?dt:-dt*.6));
      if(g.exposure>=5)return g.finish("Detected by radar");
    }
    for(const p of team){
      const gate=g.gates[p.lap];
      if(!gate||!p.air||p.down)continue;
      if(Math.hypot(p.x-gate.x,p.y-gate.y,p.z-gate.z)<gate.radius){
        p.lap++;g.stats.gates=Math.max(g.stats.gates,p.lap);g.score+=175;g.effect("gate");
        if(p.lap===g.gates.length){
          g.winner=p.id??0;
          return g.finish(id==="race"?(p.callsign||"You")+" won the race":"Pass cleared",id!=="race"||p===g);
        }
        if(p.lap===3)g.checkpoint=1;
      }
    }
    g.contact=g.gates[g.lap];g.phase=g.exposure>.1?"RADAR "+g.exposure.toFixed(1)+" / 5":"GATE "+(g.lap+1)+" / "+g.gates.length;
  }
  if(g.asset){
    const a=g.asset;
    if(!a.sea){
      const p=g.field[0].point(-540+Math.min(2480,g.elapsed*26),820);
      Object.assign(a,p,{z:g.terrain.height(p.x,p.y)+3});g.mark={...a,by:"CONVOY"};
    }
    g.phase=(a.sea?"FLEET ":"CONVOY ")+a.hp+"%";
    if(g.foes.length===1&&!a.sea){
      g.phase="ESCORT "+Math.max(0,Math.ceil(96-g.elapsed))+"s";
      if(g.elapsed>=96)g.finish("Convoy safe",true);
    }
    if(a.hp<=0)g.finish(a.sea?"Fleet lost":"Convoy lost");
  }
  if(["arrow","one"].includes(id)&&g.stage>=2){
    g.contact=g.beacon;
    const ok=team.some(p=>p.rotor&&p.air&&p.agl<60&&Math.hypot(p.vx,p.vy)<12&&planar(p,g.beacon)<130);
    if(g.stage===2){
      g.holdTime=ok?g.holdTime+dt:0;g.phase="PICKUP "+Math.floor(g.holdTime)+"/5";
      if(g.holdTime>=5){g.stage=3;g.checkpoint=2;g.contact=g.beacon=g.r.point(220,0,28);g.effect("gate");}
    }else{
      g.phase="RETURN TO BASE";
      if(team.some(p=>p.rotor&&p.air&&planar(p,g.beacon)<180&&p.agl<65))g.finish("Pilot recovered",true);
    }
  }
  if(g.stats.kills>=1&&sideMission[id]&&g.foes.length>1)g.checkpoint=Math.max(1,g.checkpoint);
  if(sideMission[id]&&id!=="final"&&!peaceful(id)&&g.stage===0&&g.elapsed>40&&g.foes.length>1&&!g.ambush){
    g.ambush=true;
    if(Math.random()<.45){g.launch(g.carrier,5,g.rotor?"burrow":"swarm");g.effect("incoming");}
  }
}
// A solo checkpoint keeps object identity between missiles, objectives and contacts.
// Deliberately keep the live terrain, WebGL resources and browser callbacks out of it.
export function takeCheckpoint(g){
  const isolate=p=>Object.fromEntries(Object.entries(p).filter(([key,v])=>
    !["field","terrain","r","wing","partner","partners","pilots","leader","ai"].includes(key)&&typeof v!=="function"));
  const state=structuredClone([isolate(g),g.ai&&isolate(g.ai)]);
  return ()=>{
    const [main,bot]=structuredClone(state);
    const restore=(p,s)=>{for(const key of Object.keys(isolate(p)))delete p[key];Object.assign(p,s);};
    restore(g,main);if(bot)restore(g.ai,bot);
    return g;
  };
}

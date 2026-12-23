import {horizonTour,challenges13,beginHorizon} from "./flight-horizon.js";
import {superTour,teamOps,cellInit} from "./flight-supercell.js";
import {thunderTour} from "./flight-thunder.js";
import {sorties,extras,initSector,sectorStep,bonusMet} from "./flight-campaign.js";
// All timers use simulation time. Pausing, cutaways and the hangar never consume it.
export const tour={
  contact:{title:"First Contact",airport:"FACT",mode:"intercept",limit:200,team:["scout","scout"],brief:"Cape Town · Track both scouts and stop their distress signal."},
  coast:{title:"Coastal Defence",airport:"FALE",mode:"intercept",limit:220,team:["bomber","interceptor","bomber"],brief:"Durban · Stop the two bombers and their escort before the runway falls."},
  supremacy:{title:"Air Superiority",airport:"FAOR",mode:"intercept",limit:300,team:["interceptor","ghost","gunship"],brief:"Johannesburg · Follow the stealth echoes. Destroy the gunship and its escorts."},
  assault:{title:"Ground Assault",airport:"FABL",mode:"strike",limit:320,team:["walker","crawler","crawler"],brief:"Bloemfontein · Stop the ground column before it reaches the terminal."},
  rescue:{title:"Rescue Operation",airport:"FAGG",mode:"strike",limit:300,team:["crawler","walker"],brief:"George · Clear the landing zone. Hover within 130 m of the beacon below 200 ft for five seconds."},
  lightning:{title:"Lightning Strike",airport:"FALA",mode:"strike",limit:380,team:["generator","walker","crawler","generator"],brief:"Lanseria · Knock out both emitters in a thunderstorm. Then clear the guards."},
  ...sorties,
  final:{title:"Final Stand",limit:600,team:["generator","walker","scout","interceptor"],brief:"Clear the invasion and generator. Enter the storm, hit both turrets, destroy the vent and outrun the shockwave."},
  ...thunderTour,...superTour,...horizonTour
};
export const operations={
  ...tour,...extras,...teamOps,...challenges13,
  breach:{title:"Break the Siege",limit:360,brief:"Destroy the hovering dropship before it deploys more walkers. Demolish the foundry and clear its guards. Use guns on cross-domain targets."},
  nightwatch:{title:"Night patrol",limit:180,brief:"Defeat a stealth patrol at night on Ace difficulty."},
  trail:{title:"Sky Trail",limit:210,brief:"Fly through five mint rings in order. Follow the circled marker and watch your height."},
  scramble:{title:"Runway Guard",limit:150,brief:"Intercept two inbound bombers before the airport falls. Their escorts will pursue you."},
  blackout:{title:"Grid Strike",limit:180,brief:"Destroy the shield generator and clear its three guards. Move sideways to dodge guided fire."},
  tempest:{title:"Eye of the Storm",limit:240,brief:"Enter the cloud wall. Strike the exposed vent from below and escape the marked pulse zone."}
};
export const sceneLength={reveal:3.6,collapse:5.2};
export function setOperation(g,id){
  g.operation=operations[id]?id:null;
  g.stage=0;g.phase="";g.escape=0;g.holdTime=0;
  if(id==="nightwatch"){g.difficulty="Ace";g.weather="Night";}
  if(id==="lightning")g.weather="Storm";
  if(id==="rescue"){
    const p=g.r.point(1380,180);
    g.beacon={...p,z:g.terrain.height(p.x,p.y)+28};
  }
  g.stats={kills:0,bombers:0,shots:0,hits:0,gates:0};
  g.scene=null;g.sceneTime=0;g.elapsed=0;g.deadline=null;
  initSector(g,id);cellInit(g,id);beginHorizon(g,id);
  if(id==="trail"){
    const span=g.rotor?740:g.jet?1920:1150;
    g.gates=[0,.12,.48,.35,-.08].map((offset,i)=>{
      const p=g.r.point(span*(i+1)+(g.rotor?0:550),offset*span);
      p.z=Math.max(0,g.terrain.height(p.x,p.y))+[110,155,195,155,115][i];
      p.radius=g.rotor?84:g.jet?140:105;
      return p;
    });
    g.contact=g.gates[0];
  }
}
export function startScene(g,id){
  g.scene=id;g.sceneTime=0;
  if(id==="collapse"){
    g.finale=sceneLength.collapse;
    g.shots=[];g.missiles=[];g.foes=[];g.alert=g.contact=null;
  }
  g.effect(id);
}
export function sceneStep(g,dt,skip=false){
  const end=sceneLength[g.scene];
  const last=g.sceneTime;
  if(!skip)g.reelTime=(g.reelTime||0)+dt;
  g.sceneTime=skip?end:Math.min(end,last+dt);
  if(g.scene==="collapse"){
    g.finale=end-g.sceneTime;
    for(const p of g.blasts)p.time-=dt;
    g.updateParticles(dt);
    for(const at of [.72,1.26,1.8]){
      if(!skip&&last<at&&g.sceneTime>=at)g.effect(at===1.8?"detonate":"rupture");
    }
  }
  if(g.sceneTime>=end){
    if(g.scene==="reveal"&&g.operation==="final")g.phase="HIT TURRETS";
    g.scene=null;
    if(g.win){g.blasts=[];g.sparks=[];g.effect("success");}
  }
}
export function objective(g){
  if(g.phase)return g.phase;
  if(g.operation==="breach")return g.foes.some(e=>e.role==="dropship")?"HIT DROPSHIP":g.foes.some(e=>e.role==="foundry")?"HIT FOUNDRY":"CLEAR GUARDS";
  if(tour[g.operation])return "HOSTILES "+g.foes.filter(e=>!e.boss).length;
  if(g.operation==="trail")return "RINGS "+g.stats.gates+"/5";
  if(g.operation==="scramble")return "BOMBERS "+g.stats.bombers+"/2";
  if(g.operation==="blackout")return g.foes.some(e=>e.role==="generator")?"HIT GENERATOR":"HOSTILES "+g.stats.kills+"/4";
  if(g.wave===4)return g.carrier?.revealed?"CORE "+Math.ceil(100*g.carrier.hp/g.carrier.max)+"%":"ENTER STORM";
  return "";
}
export function missionStep(g,dt){
  if(g.operation==="training"&&!g.lifted)sectorStep(g,dt);
  if(g.result||!(g.lifted||g.partners?.some(p=>p.lifted)||g.escape))return;
  if(g.escape){
    g.escape=Math.max(0,g.escape-dt);
    g.phase="ESCAPE "+Math.ceil(g.escape)+"s";
    const safe=(g.pilots||[g]).some(p=>p.lifted&&Math.hypot(p.x-g.carrier.x,p.y-g.carrier.y)>1550);
    if(safe||!g.escape)return g.finish(safe?"Airspace secured":"Caught in shockwave",safe);
    return;
  }
  if(g.operation==="rescue"&&g.stage===2){
    g.contact=g.beacon;
    const ok=(g.pilots||[g]).some(p=>p.rotor&&p.air&&p.agl<61&&Math.hypot(p.vx,p.vy)<12&&Math.hypot(p.x-g.beacon.x,p.y-g.beacon.y)<130);
    g.holdTime=ok?g.holdTime+dt:0;
    g.phase="HOVER "+Math.floor(g.holdTime)+"/5";
    if(g.holdTime>=5)return g.finish("Rescue complete",true);
  }
  g.elapsed+=dt;
  sectorStep(g,dt);
  if(g.result)return;
  if(operations[g.operation]?.limit){
    g.deadline=operations[g.operation].limit*(g.difficulty==="Rookie"?1.5:g.difficulty==="Ace"?.8:1)-g.elapsed;
    if(g.deadline<=0)return g.finish("Time expired");
  }
  if(g.operation==="trail"){
    const gate=g.gates[g.stats.gates];
    for(const pilot of g.pilots||[g]){
      if(!pilot.lifted)continue;
      const [along,side]=g.r.relative(pilot),[ga,gs]=g.r.relative(gate);
      const gap=along-ga;
      if(pilot.lastGap!=null && pilot.lastGap*gap<=0 && Math.hypot(side-gs,pilot.z-gate.z)<gate.radius){
        g.stats.gates++;g.score+=200;g.effect("gate");g.lastGap=null;
        for(const mate of g.partners||[])mate.lastGap=null;
        g.contact=g.gates[g.stats.gates];
        if(!g.contact)g.finish("Course complete",true);
        break;
      }
      pilot.lastGap=gap;
    }
  }
}
export function carrierStep(g,e,dt){
  const d=Math.hypot(g.x-e.x,g.y-e.y);
  if(e.ward||!e.hp)return;
  if(!e.thunder&&d<1940){e.thunder=true;g.effect("thunder");}
  if(!e.revealed||g.practice)return;
  // The weapon fixes a launch position. A pilot can evade in any direction.
  if(e.pulseTarget){
    const p=e.pulseTarget;
    p.left-=dt;
    if(p.left<=0&&!p.fired){
      p.fired=true;g.effect("rupture");
      const team=g.leader||g;
      for(const pilot of team.pilots||[g])if(Math.hypot(pilot.x-p.x,pilot.y-p.y,pilot.z-p.z)<p.radius){
        pilot.hp=Math.max(0,pilot.hp-24);pilot.hit=.42;pilot.effect("damage");
        if(!pilot.hp)pilot.finish("Pulse strike");
      }
    }
    if(p.left<-.65)e.pulseTarget=null;
  }else if(d<1250){
    e.nextPulse=(e.nextPulse??4)-dt;
    if(e.nextPulse<=0){
      e.nextPulse=e.hp<=e.max*.5?4.5:7;
      e.pulseTarget={x:g.x,y:g.y,z:g.z,radius:g.rotor?49:135,left:3};
      g.effect("charge");
    }
  }
}
export function debrief(g){
  const s=g.stats,accuracy=s.shots?Math.round(s.hits*100/s.shots)+"% hits":"";
  const bonus=g.win&&g.operation?Math.max(0,Math.ceil(g.deadline||0))*5:0;
  const secondary=bonusMet(g);
  const points=g.score+bonus+(secondary?300:0);
  const rank=!g.win?"Incomplete":secondary&&g.hp===g.maxHull&&g.base.hp===100&&g.elapsed<operations[g.operation].limit*.5?"Platinum":g.hp>=90&&g.base.hp===100&&(!g.operation||g.elapsed<operations[g.operation].limit*.67)?"Gold":
    g.hp>=60&&g.base.hp>=60?"Silver":"Bronze";
  const detail=g.operation==="trail"?s.gates+"/5 rings":g.mode==="free"?g.code:s.kills+" down";
  return {points,rank,summary:[rank,secondary?"Bonus +300":"",detail,accuracy,Math.ceil(g.elapsed)+"s",points+" pts"].filter(Boolean).join(" · ")};
}

import {formation,controlPacket,receiver} from "../custom_components/ha_airport_traffic_za/www/flight-team.js";
import {carrierStep,debrief,missionStep,operations,objective} from "../custom_components/ha_airport_traffic_za/www/flight-missions.js";
// Run with node --test tests/flight.mjs. No browser, network or live traffic.
import {buildAircraft} from "../custom_components/ha_airport_traffic_za/www/flight-models.js";
import {viewFrame,partPose} from "../custom_components/ha_airport_traffic_za/www/flight-view.js";
import test from "node:test";
import assert from "node:assert/strict";
import {Flight,airfield} from "../custom_components/ha_airport_traffic_za/www/flight.js";
import {typeCodes} from "../custom_components/ha_airport_traffic_za/www/aircraft.js";
import runways from "../custom_components/ha_airport_traffic_za/www/runways.js";

const field=airfield({icao:"FACT",data:{centre:[-33.97403,18.60433]}});
const create=(mode,code="C172")=>new Flight(field,{height:()=>0},mode,code,"01");
const advance=(g,frames,...keys)=>{
  const held=new Set(keys);
  for(let i=0;i<frames;i++)g.step(1/60,held);
};

test("Every aircraft can lift off and each airport has a runway",()=>{
  assert.equal(typeCodes.length,193);
  assert.equal(Object.keys(runways).length,22);
  for(const [icao,rows] of Object.entries(runways)){
    const gates=airfield({icao,data:{centre:[rows[0][2],rows[0][1]]}});
    assert.equal(gates.length,rows.length*2);
    for(const r of gates)for(const m of ["free","strike","intercept"]) {
      const g=new Flight(gates,{height:()=>0},m,"C172",r.end);
      assert.equal(g.r.end,r.end);
      assert.equal(g.z,0);
      assert.equal(g.wave,0);
      assert.ok(Math.abs(r.relative(g)[0]-32)<.01);
    }
  }
  for(const code of typeCodes){
    const g=create("free",code);
    advance(g,g.jet?240:550,"KeyW",g.rotor?"":"ArrowDown");
    advance(g,162,"KeyL");
    assert.ok(g.lifted && !g.result && !g.foes.length,code);
  }
});

for(const mode of ["intercept","strike"]) {
  test(mode+" builds lock only on appropriate targets, reloads and cools",()=>{
    const g=create(mode);
    advance(g,242,"KeyW",g.rotor?"":"ArrowDown");
    advance(g,105,"KeyL");
    assert.equal(g.wave,1);
    const e=g.carrier;
    const shoot=new Set(["KeyM"]);
    e.shield=false;e.boss=false;e.ground=!g.rotor;
    g.lock=e;
    for(let i=0;i<60;i++)g.weapons(1/60,shoot);
    assert.equal(g.ammo,6);
    e.ground=g.rotor;
    for(let i=0;i<25;i++)g.weapons(1/60,shoot);
    assert.equal(g.ammo,6);
    for(let i=0;i<180 && g.ammo;i++)g.weapons(1/60,shoot);
    assert.equal(g.ammo,0);
    assert.equal(g.reload,5);
    const idle=new Set();
    g.lock=null;
    for(let i=0;i<299;i++)g.weapons(1/60,idle);
    assert.equal(g.ammo,0);
    g.weapons(1/60,idle);
    assert.equal(g.ammo,6);
    for(let i=0;i<240;i++)g.weapons(1/60,new Set(["Space"]));
    assert.equal(g.gunWait,2.5);
    for(let i=0;i<149;i++)g.weapons(1/60,idle);
    assert.ok(g.gunWait>0);
    g.weapons(1/60,idle);
    assert.equal(g.gunWait,0);
  });
  test(mode+" carrier dispatches units, shield drops in wave four, victory stops flight",()=>{
    const g=create(mode);
    advance(g,242,"KeyW",g.rotor?"":"ArrowDown");
    advance(g,105,"KeyL");
    for(let wave=1;wave<=4;wave++){
      assert.equal(g.wave,wave);
      assert.equal(g.carrier.shield,wave!==4);
      assert.ok(g.foes.slice(1).every(e=>e.ground===g.rotor));
      if(wave<4){
        g.damage(g.carrier,999);
        assert.equal(g.result,undefined);
        for(const e of g.foes.slice(1)){e.drop=0;g.damage(e,10);}
        advance(g,186);
      }
    }
    g.damage(g.carrier,999);
    assert.ok(g.win);
    const t=g.t;
    advance(g,100,"KeyW");
    assert.equal(g.t,t);
  });
}

test("The fighter holds attitude and can loop and barrel roll",()=>{
  const g=create("intercept");
  g.air=true;g.z=1100;g.speed=145;g.power=.65;
  advance(g,15,"ArrowDown");
  const pitch=g.pitch;
  advance(g,12);
  assert.ok(Math.abs(g.pitch-pitch)<1e-6);
  g.level();
  advance(g,201,"ArrowDown");
  assert.ok(g.up[2]<-.99);
  advance(g,200,"ArrowDown");
  assert.ok(g.up[2]>.99);
  advance(g,79,"ArrowRight");
  assert.ok(g.up[2]<-.99);
  advance(g,78,"ArrowRight");
  assert.ok(g.up[2]>.99);
});

test("Helicopter lifts vertically, holds hover, tilts, moves and descends",()=>{
  const g=create("strike");
  const x=g.x,y=g.y;
  advance(g,190,"KeyW");
  assert.equal(g.x,x);assert.equal(g.y,y);
  assert.ok(g.z>24);
  assert.ok(g.foes.length>1 && g.foes.filter(e=>!e.boss).every(e=>e.ground&&e.z===12&&!e.drop));
  advance(g,150,"KeyB");
  const z=g.z;
  advance(g,60);
  assert.ok(Math.abs(g.z-z)<.1);
  advance(g,30,"ArrowUp");
  advance(g,60);
  assert.ok(g.speed>15 && Math.hypot(g.x-x,g.y-y)>12);
  advance(g,75,"KeyS");
  assert.ok(g.z<z);
});

for(const mode of ["intercept","strike"]) {
  test(mode+" has dispersed sectors and no immediate firing solution",()=>{
    const g=create(mode);
    advance(g,242,"KeyW",g.rotor?"":"ArrowDown");
    advance(g,135,"KeyL");
    const contacts=g.foes.filter(e=>!e.boss);
    assert.equal(contacts.length,2);
    assert.ok(Math.hypot(contacts[0].x-contacts[1].x,contacts[0].y-contacts[1].y)>2000);
    assert.ok(g.contact && !g.lock);
    assert.ok(contacts.every(e=>Math.hypot(e.x-g.x,e.y-g.y)>(g.rotor?850:1600)));
  });
  test(mode+" can complete the storm run from a standing start with pilot input alone",()=>{
    const g=create(mode);
    g.practice=true;
    let aimed=false;
    for(let i=1;i<2400&&!g.result;i++){
      const range=g.carrier?Math.hypot(g.x-g.carrier.x,g.y-g.carrier.y):Infinity;
      let keys=g.rotor
        ?i<200?["KeyW"]:i===200?["KeyB"]:i<252?["ArrowUp"]:[]
        :i<250?["KeyW","ArrowDown"]:i===250?["KeyL"]:[];
      if(!aimed && range<(g.rotor?800:1030)){
        aimed=true;
        if(g.rotor){advance(g,1,"KeyB");continue;}
      }
      if(aimed)keys=["KeyM","Space",g.pitch<(g.rotor?.36:.46)?"ArrowDown":""];
      g.step(1/60,new Set(keys));
      if(range>1150)assert.equal(g.ammo,6);
    }
    assert.ok(g.win && g.ammo<6);
    assert.equal(g.result,"Mothership destroyed");
  });
}

test("Three-dimensional models and cameras for every guide selection",()=>{
  const decks=new Set();
  for(const code of typeCodes){
    const g=create("free",code),model=buildAircraft(g);
    decks.add(g.deck);
    assert.ok(model.parts.some(p=>p.name==="deck"));
    assert.ok(model.parts.some(p=>p.name==="body"));
    assert.ok(model.parts.every(p=>p.array.length%18===0&&p.array.every(Number.isFinite)),code);
    assert.ok(model.parts.some(p=>p.name===(g.rotor?"rotor":"wheel")));
    for(const [w,h] of [[390,844],[1280,720]])for(const chase of [true,false]){
      g.chase=chase;
      const view=viewFrame(g,model,w,h);
      assert.ok(view.eye.every(Number.isFinite)&&view.basis.every(Number.isFinite));
      for(const p of model.parts){
        const m=partPose(p,g,view,w,h);
        assert.ok(m.position.every(Number.isFinite)&&m.transform.every(Number.isFinite));
      }
    }
  }
  assert.ok(decks.size>=4);
});

test("Combat controls and equipment do not leak from the last guide selection",()=>{
  for(const t of ["R44","C172","A388","C208"]){
    const g=create("intercept",t);
    assert.ok(g.jet&&!g.rotor&&!g.prop&&!g.light&&!g.fixed);
    assert.ok(buildAircraft(g).parts.some(p=>p.name==="burn"));
    g.toggleGear();assert.equal(g.gearTarget,1);
    advance(g,242,"KeyW","ArrowDown");
    g.toggleGear();advance(g,100,"KeyL");assert.equal(g.gear,0);
    g.toggleGear();advance(g,100,"KeyL");assert.equal(g.gear,1);
    const h=create("strike",t);
    assert.ok(h.rotor&&h.fixed&&!h.jet);
    assert.ok(buildAircraft(h).parts.some(p=>p.name==="tail"));
  }
});

test("Afterburner, energy loss, stall and gear-up landing",()=>{
  const g=create("intercept");
  g.air=true;g.z=1500;g.speed=235;g.power=1;
  advance(g,90,"ShiftLeft");
  assert.ok(g.speed>260&&g.afterburner);
  const boosted=g.speed;
  advance(g,78,"KeyB");
  assert.ok(g.airbrake&&!g.afterburner);
  assert.ok(Math.abs(boosted-g.speed-25*78/60)<.001);
  const slow=create("free","A320");
  slow.air=true;slow.z=55;slow.speed=20;
  advance(slow,20);
  assert.ok(slow.stall&&slow.vz<0);
  slow.gear=0;slow.gearTarget=0;
  advance(slow,210);
  assert.equal(slow.result,"Gear-up landing");
});

test("Inverted pitch and sensitivity, simulation inertia and hover",()=>{
  const make=settings=>new Flight(field,{height:()=>0},"strike","R44","01",()=>{},settings);
  const g=make({handling:"Simulation"}),normal=make({}),half=make({sensitivity:.5,invert:true});
  for(const h of [g,normal,half])advance(h,205,"KeyW");
  for(const h of [g,normal,half])advance(h,18,"ArrowUp");
  assert.ok(g.pitch<0&&Math.abs(g.pitch)<Math.abs(normal.pitch));
  assert.ok(Math.abs(half.pitch+normal.pitch/2)<.00001);
  const before=g.pitch;
  advance(g,50);assert.ok(g.pitch<before&&g.speed>0);
  advance(g,130,"KeyB");
  assert.ok(Math.abs(g.vz)<.1&&Math.abs(g.speed)<.1);
  advance(g,48,"KeyE");
  assert.ok(g.side>0);
  advance(g,70,"KeyA");assert.ok(g.heading<g.r.angle);
});

test("Ground effect and a stable chase camera through vertical flight",()=>{
  const hover=create("strike"),high=create("strike");
  for(const h of [hover,high]){h.air=true;h.power=.78;}
  high.z=high.agl=200;
  advance(hover,15);advance(high,15);
  assert.ok(hover.vz>high.vz);
  const jet=create("intercept"),model=buildAircraft(jet);
  jet.air=true;jet.z=1200;jet.chase=true;jet.speed=143;jet.power=.61;
  for(let i=0;i<440;i++){
    advance(jet,1,"ArrowDown");
    const v=viewFrame(jet,model,1280,720);
    for(const axis of v.camera)assert.ok(Math.abs(1-Math.hypot(...axis))<1e-6);
    assert.ok(v.eye[2]>0);
  }
});

test("Homing missiles leave smoke, explosions decay and victory freezes physics",()=>{
  const g=create("intercept");
  g.practice=true;
  advance(g,245,"KeyW","ArrowDown");
  const e=g.carrier;
  g.air=true;
  g.missiles.push({x:g.x,y:g.y,z:g.z,life:6,target:e});
  advance(g,10,"KeyL");
  assert.ok(g.plumes.length);
  g.damage(e,200);
  const t=g.t;
  assert.ok(g.blasts.length&&g.sparks.length);
  advance(g,145);
  assert.equal(g.sparks.length,0);
  assert.equal(t,g.t);
  assert.ok(g.win);
});

function drill(role,rotor=true){
  const g=create(rotor?"strike":"intercept");
  g.drill=role;
  g.z=g.agl=40;g.power=.5;g.air=g.lifted=true;
  g.combat(1/60,new Set());
  return g;
}

test("Helicopter pans on arrows, A/D or stick, and tilts independently without yaw",()=>{
  for(const mode of ["strike","free"]){
    const g=create(mode,"R44");
    advance(g,40,"KeyQ");
    const start=g.heading;
    advance(g,156,"KeyW");advance(g,60,"KeyB");
    assert.equal(g.heading,start);
    const x=g.x,y=g.y;
    advance(g,45,"ArrowRight");
    assert.ok(g.heading>start+.7 && g.bank===0);
    advance(g,45,"KeyA");
    assert.ok(Math.abs(g.heading-start)<1e-6);
    for(let i=0;i<60;i++)g.step(1/60,new Set(),-.6,0);
    assert.ok(g.heading<start-.6 && !g.bank && Math.hypot(g.x-x,g.y-y)<.01);
    const heading=g.heading;
    advance(g,38,"KeyE");
    assert.equal(g.heading,heading);
    assert.ok(g.bank>.4 && g.side>5);
    advance(g,32,"KeyQ","ArrowRight");
    assert.ok(g.bank<.1 && g.heading>heading+.5);
    advance(g,60,"KeyB");
    assert.ok(Math.abs(g.side)<.01 && !g.bank);
  }
});

test("Each training opponent starts in front and ends its own drill",()=>{
  for(const role of ["generator","walker","crawler","bomber","interceptor","scout"]){
    const g=drill(role,["generator","walker","crawler"].includes(role));
    const e=g.contact;
    assert.equal(e.role,role);
    assert.equal(g.foes.length,2);
    assert.ok(Math.abs(Math.sin(Math.atan2(e.x-g.x,e.y-g.y)-g.heading))<.01);
    g.damage(e,99);
    assert.equal(g.result,"Training complete");
    assert.ok(g.win&&!g.lock);
  }
});

test("A guided walker shot can be defeated with flares, with a six second cooldown",()=>{
  for(const defend of [true,false]){
    const g=drill("walker");
    advance(g,187);
    const shot=g.alert;
    assert.equal(shot.kind,"seeker");
    assert.ok(g.contact.charge===0);
    if(defend){
      advance(g,1,"KeyF");
      assert.ok(shot.diverted&&!g.alert);
      assert.equal(g.flares.length,14);
      advance(g,45,"KeyF");
      assert.equal(g.flares.length,14);
      assert.ok(!g.shots.includes(shot));
    }
    advance(g,225);
    assert.equal(g.hp,defend?100:81);
    assert.equal(g.flares.length,0);
    if(defend){
      advance(g,95);
      assert.equal(g.flareWait,0);
    }
  }
});

test("Ground escorts, generator protection, radar cycling and shield collapse",()=>{
  const g=create("strike");
  g.wave=2;g.z=g.agl=60;g.air=g.lifted=true;g.power=.5;
  advance(g,1);
  const [carrier,gen,guard,crawler]=g.foes;
  assert.ok(carrier.shield&&gen.role==="generator");
  assert.ok(guard.protect===gen && crawler.protect===gen && guard.action==="Guard");
  g.cycleTarget();
  const pinned=g.contact;
  advance(g,30);
  assert.equal(g.contact,pinned);
  g.damage(guard,8);
  assert.equal(guard.hp,guard.max);
  assert.ok(gen.pulse>0);
  g.lock=guard;g.weapons(.5,new Set(["KeyM"]));
  assert.ok(!g.acquired&&!g.missiles.length);
  g.damage(gen,99);
  assert.ok(!guard.protect&&!crawler.protect);
  g.damage(guard,8);
  assert.ok(!g.foes.includes(guard));
});

test("Bombers approach in formation, release ordnance and can overrun a runway",()=>{
  const g=create("intercept");
  g.z=110;g.wave=1;
  const tick=()=>{g.t+=1/60;g.combat(1/60,new Set());};
  for(let i=0;i<130;i++)tick();
  const [,bomber,escort]=g.foes;
  assert.equal(bomber.action,"Bomb run");
  assert.equal(escort.action,"Escort");
  assert.equal(escort.leader,bomber);
  Object.assign(bomber,g.base,{z:270,hp:10});
  tick();
  assert.ok(g.shots.some(s=>s.kind==="bomb"));
  for(let i=0;i<200;i++)tick();
  assert.equal(g.base.hp,80);
  assert.equal(bomber.action,"Regroup");
  g.base.hp=20;
  g.shots.push({...g.base,age:3.18,vx:0,vy:0,vz:0,life:.5,kind:"bomb"});
  tick();
  assert.equal(g.result,"Airport overrun");
});

test("Scout breaks lock, tracers alternate and impact effects expire",()=>{
  const g=drill("scout",false),e=g.contact;
  e.t=3;g.lock=e;
  g.combat(1/60,new Set());
  assert.equal(e.action,"Evade");
  g.cool=0;g.lock=e;g.weapons(1/60,new Set(["Space"]));
  g.cool=0;g.lock=e;g.weapons(1/60,new Set(["Space"]));
  assert.equal(g.tracers.length,2);
  assert.equal(g.tracers[0].side,-g.tracers[1].side);
  assert.equal(g.impacts.length,2);
  g.updateParticles(.7);
  assert.ok(!g.impacts.length&&!g.tracers.length);
});

test("From the runway, a pilot can hover and defeat the missile walker with either weapon",()=>{
  for(const key of ["KeyM","Space"]){
    const g=create("strike");
    g.drill="walker";
    advance(g,156,"KeyW");
    advance(g,75,"KeyB");
    assert.equal(g.lock?.role,"walker");
    assert.ok(g.acquired>=.45);
    advance(g,75,key);
    assert.equal(g.result,"Training complete");
    assert.equal(g.ammo,key==="KeyM"?4:6);
    assert.equal(g.hp,100);
  }
});

function sortie(mode,operation,code="C172"){
  const events=[];
  const g=new Flight(field,{base:20,height:()=>0},mode,code,"01",n=>events.push(n),{operation});
  g.events=events;
  return g;
}

test("Sky Trail requires all five ordered plane crossings inside the hoops",()=>{
  for(const code of ["C172","R44","B738"]){
    const g=sortie("free","trail",code);
    advance(g,120);
    assert.equal(g.elapsed,0);
    g.lifted=true;
    for(const [i,gate] of g.gates.entries()){
      assert.equal(g.contact,gate);
      const [a,b]=g.r.relative(gate);
      for(const offset of [-6,6]){
        Object.assign(g,g.r.point(a+offset,b,gate.z+gate.radius+1));
        missionStep(g,1/60);
      }
      assert.equal(g.stats.gates,i);
      Object.assign(g,g.r.point(a-6,b,gate.z));
      missionStep(g,1/60);
      assert.equal(g.stats.gates,i+1);
    }
    assert.equal(g.result,"Course complete");
    assert.equal(g.events.filter(n=>n==="gate").length,5);
    assert.equal(g.foes.length,0);
    assert.equal(debrief(g).rank,"Gold");
    assert.ok(debrief(g).points>=2000);
  }
});

test("Mission deadlines, airport defence, shield clearance and results",()=>{
  for(const id of Object.keys(operations)){
    const g=sortie(id==="trail"?"free":id==="blackout"?"strike":"intercept",id);
    g.lifted=true;
    if(["formation","survival"].includes(id)){
      missionStep(g,7200);assert.ok(!g.result);continue;
    }
    missionStep(g,operations[id].limit);
    assert.equal(g.result,"Time expired");
    assert.equal(debrief(g).rank,"Incomplete");
  }
  const g=sortie("intercept","scramble");
  advance(g,248,"KeyW","ArrowDown");advance(g,140,"KeyL");
  const bombers=g.foes.filter(e=>e.role==="bomber");
  assert.equal(bombers.length,2);
  g.damage(bombers[0],11);
  assert.equal(objective(g),"BOMBERS 1/2");
  assert.ok(!g.result);
  g.damage(bombers[1],11);
  assert.equal(g.result,"Airport defended");
  const h=sortie("strike","blackout");
  advance(h,175,"KeyW");advance(h,60,"KeyB");
  assert.equal(objective(h),"HIT GENERATOR");
  const [boss,gen,...guards]=h.foes;
  assert.ok(boss.shield&&guards.some(e=>e.protect));
  h.damage(gen,10);
  assert.equal(objective(h),"HOSTILES 1/4");
  for(const e of guards)h.damage(e,22);
  assert.equal(h.result,"Sector secured");
  assert.equal(h.stats.kills,4);
});

test("Carrier pulse marks a fixed point. Moving outside it saves the aircraft",()=>{
  for(const evade of [true,false]){
    const g=sortie("strike","tempest");
    const b={x:0,y:0,z:400,revealed:true,hp:44,max:44};
    g.x=g.y=0;g.z=100;
    carrierStep(g,b,4.1);
    assert.ok(b.pulseTarget&&g.events.includes("charge"));
    if(evade)g.x=60;
    carrierStep(g,b,3.01);
    assert.equal(g.hp,evade?100:76);
    carrierStep(g,b,.75);
    assert.equal(b.pulseTarget,null);
    g.practice=true;
    carrierStep(g,b,8);
    assert.equal(b.pulseTarget,null);
  }
});

for(const mode of ["strike","intercept"]){
  test(mode+" flies the timed finale, skips or watches cutaways and records sound cues",()=>{
    const g=sortie(mode,"tempest");
    advance(g,g.rotor?199:249,"KeyW",g.rotor?"":"ArrowDown");
    if(g.rotor){advance(g,1,"KeyB");advance(g,51,"ArrowUp");}
    else advance(g,1,"KeyL");
    for(let i=0;i<2200&&!g.scene&&!g.result;i++)advance(g,1);
    assert.equal(g.scene,"reveal");
    const state=[g.t,g.z,g.x,g.y,g.deadline,g.hp];
    advance(g,60,"Space","KeyW","KeyM");
    assert.deepEqual([g.t,g.z,g.x,g.y,g.deadline,g.hp],state);
    assert.ok(g.events.includes("thunder")&&g.events.includes("reveal"));
    const model=buildAircraft(g);
    for(const [w,h] of [[390,844],[1200,735]]){
      const view=viewFrame(g,model,w,h);
      assert.ok(view.external&&view.basis.every(Number.isFinite)&&view.eye.every(Number.isFinite));
    }
    if(g.rotor)g.skipScene();else advance(g,157);
    assert.equal(g.scene,null);
    let aimed=false;
    for(let i=0;i<1200&&!g.result;i++){
      const d=Math.hypot(g.x-g.carrier.x,g.y-g.carrier.y);
      if(!aimed&&d<(g.rotor?800:1030)){
        aimed=true;
        if(g.rotor){advance(g,1,"KeyB");continue;}
      }
      if(aimed)advance(g,1,"Space","KeyM",g.pitch<(g.rotor?.36:.46)?"ArrowDown":"");
      else advance(g,1);
    }
    assert.equal(g.result,"Mothership destroyed");
    assert.equal(g.scene,"collapse");
    assert.equal(g.foes.length+g.shots.length+g.missiles.length,0);
    assert.ok(g.events.includes("collapse"));
    if(g.rotor)g.skipScene();else advance(g,320);
    assert.equal(g.scene,null);
    assert.equal(g.finale,0);
    assert.equal(g.events.includes("detonate"),!g.rotor);
    assert.ok(g.events.includes("success"));
    assert.ok(g.stats.hits<=g.stats.shots&&g.stats.hits>0);
  });
}

function team(mode,op,drill){
  const g=sortie(mode,op),guest=sortie(mode,op);
  g.drill=guest.drill=drill;
  const sim=formation(g,{sensitivity:1}),remote=receiver(guest);
  function run(frames,lead=[],wing=[],sx=0){
    for(let i=0;i<frames;i++){
      if(i%5===0)sim.input(controlPacket(new Set(wing),sx,0));
      sim.step(1/60,new Set(lead),0,0);
      if(i%6===0||i===frames-1){
        const data=JSON.stringify(sim.snapshot());
        assert.ok(data.length<24576);
        remote.apply(JSON.parse(data));
      }
    }
  }
  return {g,guest,sim,run};
}

test("Pilot two can lift, hover and destroy the same walker as pilot one",()=>{
  const {g,guest,run}=team("strike",null,"walker");
  run(175,[],["KeyW"]);
  run(55,[],["KeyB"]);
  assert.equal(g.power,0);
  assert.equal(guest.power,.5);
  assert.ok(guest.air&&!g.air&&guest.partner.hp===100);
  assert.equal(guest.lock.role,"walker");
  assert.equal(guest.foes.length,g.foes.length);
  run(90,[],["KeyM"]);
  assert.ok(g.win&&guest.win);
  assert.equal(g.stats.kills,1);
  assert.equal(guest.stats.kills,1);
  assert.equal(guest.score,g.score);
  assert.equal(guest.result,"Training complete");
  assert.ok(guest.ammo<6&&g.ammo===6);
});

test("Shared jet intercept, independent bank and throttle, stale controls released",()=>{
  const {g,guest,run,sim}=team("intercept","scramble");
  run(250,["KeyW","ArrowDown"],["KeyW","ArrowDown"]);
  run(120,["KeyL"],["KeyL"]);
  assert.equal(g.foes.length,4);
  assert.deepEqual(guest.foes.map(e=>e.role),g.foes.map(e=>e.role));
  run(12,[],["ArrowRight"]);
  assert.ok(guest.bank>.1&&Math.abs(g.bank)<.001);
  sim.input(controlPacket(new Set(["KeyS"]),0,0));
  for(let i=0;i<60;i++)sim.step(1/60,new Set(),0,0);
  assert.ok(g.wing.power>.68&&g.wing.power<.8);
  assert.equal(g.power,1);
  sim.input({x:NaN,y:0,mask:1,power:NaN});
  assert.ok(Number.isFinite(g.wing.power));
});

test("Two pilots share Sky Trail gates, HP and score are kept separate from solo play",()=>{
  const {g,guest,run}=team("free","trail");
  const w=g.wing;
  w.air=w.lifted=true;
  const gate=g.gates[0];
  const [along]=g.r.relative(gate);
  Object.assign(w,g.r.point(along-3,0,gate.z),{speed:60,power:1});
  run(5);
  assert.equal(g.stats.gates,1);
  assert.equal(guest.stats.gates,1);
  assert.equal(guest.score,200);
  assert.equal(guest.contact,guest.gates[1]);
  assert.equal(create("free").score,0);
});

test("Cooperative carrier reveal and breakup are transmitted to both pilots",()=>{
  const {g,guest,run}=team("strike","tempest");
  run(174,["KeyW"],["KeyW"]);
  run(35,["KeyB"],["KeyB"]);
  const b=g.carrier;
  g.wing.x=b.x;g.wing.y=b.y-600;
  run(1);
  assert.equal(g.scene,"reveal");
  assert.equal(guest.scene,"reveal");
  assert.equal(guest.carrier.role,"carrier");
  g.skipScene();
  g.wing.damage(b,99);
  run(5);
  assert.equal(guest.scene,"collapse");
  assert.equal(guest.carrier.hp,0);
  assert.equal(guest.foes.length,0);
  run(320);
  assert.ok(g.win&&guest.win&&!guest.scene);
});

function deployCampaign(id,mode=operations[id].mode||"intercept"){
  const g=sortie(mode,id);
  Object.assign(g,{air:true,lifted:true,z:45,agl:45});
  g.combat(1/60,new Set());
  assert.deepEqual(g.foes.filter(e=>!e.boss).map(e=>e.role),operations[id].team);
  return g;
}

function clearPatrol(g){
  for(const enemy of [...g.foes].sort((a,b)=>Number(["generator","guard"].includes(b.role))-Number(["generator","guard"].includes(a.role)))){
    if(enemy.boss)continue;
    enemy.drop=0;
    g.damage(enemy,100);
  }
}

test("Campaign deployments, medals, lightning and stealth immunity",()=>{
  for(const id of ["contact","coast","supremacy","assault","lightning"]){
    const g=deployCampaign(id);
    if(id==="lightning")assert.equal(g.weather,"Storm");
    const ghost=g.foes.find(e=>e.role==="ghost");
    if(ghost){
      ghost.drop=0;ghost.stealth=true;
      g.damage(ghost,100);
      assert.equal(ghost.hp,ghost.max);
      ghost.stealth=false;
    }
    clearPatrol(g);
    assert.ok(g.win,id);
    assert.equal(g.stats.kills,operations[id].team.length);
    assert.ok(debrief(g).rank);
  }
  const g=sortie("intercept","nightwatch");
  assert.equal(g.weather,"Night");
  assert.equal(g.difficulty,"Ace");
});

test("George rescue requires five consecutive seconds low and slow at the beacon",()=>{
  const g=deployCampaign("rescue");
  clearPatrol(g);
  assert.equal(g.stage,2);
  Object.assign(g,g.beacon,{vx:0,vy:0,agl:28});
  missionStep(g,4);
  g.vx=16;missionStep(g,.1);
  assert.equal(g.holdTime,0);
  g.vx=0;missionStep(g,4.9);
  assert.ok(!g.win);
  missionStep(g,.2);
  assert.equal(g.result,"Rescue complete");
});

test("Final Stand protects vent until both turrets fall and shares the escape origin",()=>{
  for(const mode of ["strike","intercept"]){
    const g=deployCampaign("final",mode),b=g.carrier;
    const sim=formation(g,[{seat:1,mode}]),guest=sortie(mode,"final");
    const recv=receiver(guest);
    assert.ok(b.ward&&b.shield);
    clearPatrol(g);
    assert.equal(g.stage,2);
    Object.assign(g,{x:b.x,y:b.y-800});
    g.combat(1/60,new Set());
    assert.equal(g.scene,"reveal");
    g.skipScene();g.combat(1/60,new Set());
    assert.equal(g.stage,3);
    const nodes=g.foes.filter(e=>e.node);
    assert.equal(nodes.length,2);
    g.damage(nodes[0],80);g.damage(b,80);
    assert.equal(b.hp,b.max);
    g.damage(nodes[1],80);
    assert.equal(g.stage,4);
    g.damage(b,80);
    assert.ok(g.escape>0);
    recv.apply(sim.frames()[1]);
    assert.equal(guest.carrier.x,b.x);
    assert.equal(guest.escape,g.escape);
    g.y=b.y-1700;missionStep(g,.02);
    assert.equal(g.result,"Airspace secured");
    assert.equal(g.scene,"collapse");
  }
});

test("Four mixed aircraft share target, reserve pool and spectator state across seat changes",()=>{
  const g=sortie("intercept","supremacy");
  const sim=formation(g,[{seat:1,mode:"strike",callsign:"Buzz"},{seat:2,mode:"free",code:"C172"},{seat:3,mode:"intercept"}]);
  const [lead,heli,light,jet]=g.pilots;
  assert.ok(heli.rotor&&jet.jet&&light.light);
  assert.equal(new Set(g.pilots.map(p=>p.startAt)).size,4);
  heli.contact=g.spawn();
  sim.input(controlPacket(new Set(),0,0,{call:"Attack my target"}),1);
  assert.equal(jet.pinned,heli.contact);
  assert.ok(g.radio.text.includes("Buzz"));
  sim.reseat(1,3);
  assert.equal(sim.frames()[3].self.callsign,"Buzz");
  for(let i=2;i>=0;i--){
    heli.finish("Hull breach");
    assert.equal(heli.down,10);
    assert.equal(g.reserves,i);
    for(let t=0;t<601;t++)sim.step(1/60,new Set(),0,0);
    assert.equal(heli.down,0);
    assert.equal(heli.hp,100);
    assert.equal(heli.ammo,6);
  }
  heli.finish("Hull breach");
  assert.equal(sim.frames()[3].self.down,-1);
  assert.ok(!g.result);
  for(const p of [light,jet,lead])p.finish("Hard landing");
  assert.equal(g.result,"Squadron lost");
});

test("Six camera bases remain finite in both orientations, including an active missile",()=>{
  for(const mode of ["strike","intercept"]){
    const g=sortie(mode,null),model=buildAircraft(g);
    g.missiles=[{x:10,y:80,z:15,target:{x:22,y:112,z:40}}];
    for(const name of ["Cockpit","Chase","Cinematic","Wingman","Free look","Missile"]){
      g.view=name;g.chase=name!=="Cockpit";
      for(const [w,h] of [[390,844],[1200,735]]){
        const v=viewFrame(g,model,w,h);
        assert.equal(v.external,g.chase);
        assert.ok(v.eye.every(Number.isFinite)&&v.basis.every(Number.isFinite),name);
      }
    }
  }
});

test("A civilian landing cannot win a combat mission and all wing fire is visible",()=>{
  const g=sortie("intercept","contact");
  const sim=formation(g,[{seat:1,mode:"free",code:"C172"},{seat:2,mode:"strike"}]);
  const civil=g.wing,heli=g.pilots[2];
  Object.assign(civil,{air:true,lifted:true,speed:civil.rotate,power:.5,z:0});
  sim.step(1/60,new Set(),0,0);
  assert.ok(!civil.air&&!civil.result&&!g.result);
  heli.missiles.push({x:11,y:12,z:22});
  const guest=sortie("free","contact"),recv=receiver(guest);
  recv.apply(sim.frames()[1]);
  assert.equal(guest.partners[1].missiles[0].x,11);
  heli.x+=10;
  recv.apply(sim.frames()[1]);recv.smooth();
  assert.ok(Number.isFinite(guest.partners[1].x));
});

test("A civilian host can launch a jet escort patrol",()=>{
  const g=sortie("free",null),sim=formation(g,[{mode:"intercept",seat:1}]);
  assert.equal(g.escort,true);
  for(let i=0;i<300;i++){
    sim.input(controlPacket(new Set(["KeyW","ArrowDown"]),0,0));
    sim.step(1/60,new Set(),0,0);
  }
  assert.ok(g.wing.lifted&&g.foes.some(p=>p.role==="scout"));
  assert.ok(!g.lifted&&!g.result);
});

import {rankOf,journal,wingStep,navMark,service} from "../custom_components/ha_airport_traffic_za/www/flight-sortie.js";
import {transmit} from "../custom_components/ha_airport_traffic_za/www/flight-team.js";

const preview8=(mode,options={})=>new Flight(field,{base:80,height:()=>0},mode,"C172","01",()=>{},options);
test("Rewards persist across flights, equipment changes performance and six stores have separate mounts",()=>{
  const pilot=preview8("intercept",{kit:2,weapon:"Hammer"});
  const fast=preview8("intercept",{kit:1,weapon:"Dart"});
  assert.equal(pilot.hp,135);
  assert.ok(fast.top>pilot.top&&fast.sensitivity>pilot.sensitivity);
  for(const mode of ["strike","intercept"]){
    const model=buildAircraft(preview8(mode));
    assert.deepEqual(model.parts.filter(p=>p.slot!=null).map(p=>p.slot),[0,1,2,3,4,5]);
  }
  pilot.win=true;pilot.kills=2;
  const a=journal({},pilot),b=journal(a,pilot);
  assert.equal(rankOf(a.xp),"Pilot");assert.equal(rankOf(b.xp),"Lieutenant");
  assert.equal(b.kills,4);
  assert.equal(b.badges.filter(v=>v==="First strike").length,1);
  const civilian=preview8("free",{kit:2,weapon:"Hammer"});
  assert.equal(civilian.kit,0);assert.equal(civilian.weapon,"Standard");
});

test("Service needs four uninterrupted seconds at rest, restores the correct hull and magazines",()=>{
  for(const mode of ["intercept","strike"]){
    const g=preview8(mode,{kit:2});
    Object.assign(g,{hp:35,ammo:2,gunWait:1});
    service(g,3);g.speed=3;service(g,1);
    assert.equal(g.hp,35);g.speed=0;service(g,3);
    assert.equal(g.ammo,2);service(g,1);
    assert.equal(g.hp,135);assert.equal(g.ammo,6);assert.equal(g.gunWait,0);
    g.air=true;g.hp=35;service(g,5);assert.equal(g.hp,35);
  }
});

test("The dropship deploys a walker, both siege structures and guards must fall",()=>{
  for(const mode of ["intercept","strike"]){
    const g=preview8(mode,{operation:"breach"});
    Object.assign(g,{air:true,lifted:true,z:80,agl:80});
    g.combat(.01,new Set());
    const ship=g.foes.find(e=>e.role==="dropship"),base=g.foes.find(e=>e.role==="foundry");
    assert.ok(ship&&!ship.ground&&base.ground);
    ship.deploy=0;ship.drop=0;g.combat(.01,new Set());
    const deployed=g.foes.find(p=>p.landing>0);
    assert.ok(deployed.ground&&deployed.z>80);
    g.damage(ship,100);
    g.damage(base,100);
    assert.ok(!g.result);
    clearPatrol(g);assert.equal(g.result,"Mission complete");
  }
});

test("A guest can set the shared mark, invalid marks are ignored, AI obeys regroup and attack",()=>{
  const g=preview8("intercept"),sim=formation(g,[{mode:"intercept",seat:1,callsign:"Delta"}]);
  sim.input(controlPacket(new Set(),0,0,{mark:{x:850,y:15}}));
  assert.equal(sim.snapshot().team.mark.by,"Delta");
  navMark(g,g,{x:Infinity,y:3});assert.equal(g.mark.x,850);
  g.ai=g.wing;g.ai.side=-1;
  Object.assign(g,{air:true,lifted:true,z:80,agl:80});
  g.carrier=g.spawn(true);g.carrier.shield=true;
  g.contact=g.spawn();Object.assign(g.contact,{x:g.x,y:g.y+160,z:80,drop:0});
  const hp=g.contact.hp;
  transmit(g,"Regroup");wingStep(g,.05);assert.equal(g.contact.hp,hp);
  transmit(g,"Attack my target");wingStep(g,.05);assert.equal(g.contact.hp,hp-1);
});

test("Squad recovery returns a reserve, preserves kit, scores and revives the teammate",()=>{
  const g=preview8("strike"),sim=formation(g,[{seat:1,mode:"strike",kit:2}]);
  const w=g.wing;
  w.finish("Hard landing");assert.equal(g.reserves,2);
  Object.assign(g,{air:true,z:42,agl:42,power:.5});
  for(let i=0;i<95;i++)sim.step(1/60,new Set(["KeyB"]),0,0);
  assert.equal(w.down,0);assert.equal(w.hp,135);
  assert.equal(g.reserves,3);assert.equal(g.rescues,1);
  assert.equal(g.score,250);
});

test("Competitive dogfight protects the runway, honours flares and declares the correct winner on both clients",()=>{
  const g=preview8("intercept",{arena:true}),sim=formation(g,[{seat:1,mode:"strike",callsign:"Blue"}]);
  const wing=g.wing,guest=preview8("intercept",{arena:true}),remote=receiver(guest);
  assert.ok(wing.jet);
  sim.step(.02,new Set(),0,0);
  assert.equal(g.foes.length,0);
  const lift=p=>Object.assign(p,{air:true,lifted:true,agl:65,z:65,power:1,speed:120});
  lift(g);lift(wing);
  sim.step(.02,new Set(),0,0);
  assert.equal(sim.snapshot().enemies[0].rivalId,0);
  assert.equal(g.foes[0].rivalId,1);
  g.flareAt=g.t;
  wing.damage(g.rival,8);assert.equal(g.hp,100);g.flareAt=-10;
  for(let i=0;i<3;i++){
    for(let n=0;n<3;n++)wing.damage(g.rival,8);
    assert.equal(wing.kills,i+1);
    if(i<2){g.down=.001;sim.step(.02,new Set(),0,0);lift(g);}
    sim.step(.02,new Set(),0,0);
  }
  remote.apply(sim.snapshot());
  assert.equal(g.result,"Blue wins");assert.ok(!g.win&&guest.win);
  assert.equal(guest.kills,3);
  assert.equal(g.reserves,3);
});

import {tour as chapters} from "../custom_components/ha_airport_traffic_za/www/flight-missions.js";
import {takeCheckpoint,bonusMet as optionalComplete} from "../custom_components/ha_airport_traffic_za/www/flight-campaign.js";
import {flightTape,tapeFrame,unpackFlight,highlightCuts,cinemaShot} from "../custom_components/ha_airport_traffic_za/www/flight-replay.js";

test("45 chapters including the escort, fleet defence, night, jammer and fortress patrols",()=>{
  assert.equal(Object.keys(chapters).length,45);
  for(const id of ["silence","harbour","hunters","fortress","escort"]){
    const g=deployCampaign(id);
    assert.deepEqual(g.foes.filter(e=>!e.boss).map(e=>e.role),chapters[id].team);
    if(id==="hunters")assert.equal(g.weather,"Night");
    clearPatrol(g);
    if(id==="escort"){assert.ok(!g.win);g.elapsed=96;missionStep(g,.1);}
    assert.ok(g.win,id);
    assert.ok(optionalComplete(g));
  }
});

test("Full mission recorder blends over 360 degrees, snapshots targets and never awards XP",async()=>{
  const g=preview8("intercept");
  const tape=flightTape("FACT","01");
  const e={x:12,y:22,z:9};e.leader=e;g.foes.push(e);
  g.missiles.push({x:10,y:18,z:9,target:e});
  for(let i=0;i<640;i++){
    g.air=i>100;g.x=i;g.kills=Number(i>400);g.heading=i===638?6.28:.003;
    tape.record(g,.1);
  }
  const {frames,marks}=tape;
  const movie=await tape.seal();
  assert.ok(movie.stop-movie.start>63&&movie.parts.length>10);
  assert.equal((await unpackFlight(movie.parts[0].blob))[0].o.x,0);
  assert.ok(highlightCuts(movie).length>=5);
  assert.deepEqual(marks.map(m=>m.name),["Takeoff","Kill 1"]);
  e.x=9001;
  const shot=tapeFrame(frames,frames.at(-1).t-.05);
  assert.ok(Math.abs(shot.x-638.5)<.0001);
  assert.ok(Math.cos(shot.heading)>.999);
  assert.equal(shot.missiles[0].target.x,12);
  assert.equal(g.x,639);
  assert.doesNotThrow(()=>structuredClone(frames));
});

test("Equipment, distinct models and competitive restrictions",()=>{
  for(const mode of ["intercept","strike"]){
    const sizes=new Set();
    for(let kit=0;kit<(mode==="strike"?8:9);kit++){
      const g=preview8(mode,{kit,modules:["armour","engine","turn","lock","bogus"],decal:"Star"});
      assert.equal(g.kit,kit);assert.equal(g.modules.length,4);
      assert.equal(g.hp,g.maxHull);
      assert.ok(g.hp>=109);
      const model=buildAircraft(g);
      for(const p of model.parts)assert.ok(p.array.every(Number.isFinite));
      sizes.add(model.parts[0].array.length);
    }
    assert.ok(sizes.size>=4);
  }
  for(const options of [{arena:true},{operation:"race"}]){
    const g=preview8("intercept",{...options,kit:5,weapon:"Dart",modules:["engine"],autoFire:true});
    assert.equal(g.kit,0);assert.equal(g.weapon,"Standard");assert.deepEqual(g.modules,[]);assert.ok(!g.autoFire);
  }
});

test("Mountain detection, course checkpoint, race order and guest victory",()=>{
  const g=preview8("intercept",{operation:"mountain"});
  Object.assign(g,{lifted:true,air:true,agl:120});
  for(const gate of g.gates.slice(0,3)){
    Object.assign(g,gate);missionStep(g,.02);
  }
  assert.equal(g.lap,3);assert.equal(g.checkpoint,1);
  const resume=takeCheckpoint(g);
  g.agl=330;missionStep(g,5.1);assert.equal(g.result,"Detected by radar");
  resume();
  assert.ok(!g.result);assert.equal(g.gates[3],g.contact);
  for(const gate of g.gates.slice(3)){Object.assign(g,gate);missionStep(g,.02);}
  assert.equal(debrief(g).rank,"Platinum");
  const race=preview8("intercept",{operation:"race"}),sim=formation(race,[{mode:"strike",seat:1}]);
  assert.ok(race.wing.jet);
  for(const gate of race.gates){
    Object.assign(race.wing,gate,{lifted:true,air:true});missionStep(race,.05);
  }
  assert.ok(!race.win);
  const guest=preview8("intercept",{operation:"race"});
  receiver(guest).apply(sim.snapshot());assert.ok(guest.win);assert.equal(guest.lap,8);
});

test("Team dogfight filters allied targets, scores by side and synchronises winners",()=>{
  const options={arena:true,teams:true};
  const g=preview8("intercept",options);
  const sim=formation(g,[1,2,3].map(seat=>({seat,callsign:"Pilot "+seat})));
  for(const p of g.pilots)Object.assign(p,{air:true,lifted:true,agl:95,z:95,speed:120,power:1});
  sim.step(.01,new Set(),0,0);
  for(const p of g.pilots){
    assert.equal(p.foes.length,2);
    assert.ok(p.foes.every(e=>e.rivalId%2!==p.id%2));
  }
  g.wing.kills=2;g.pilots[3].kills=3;
  sim.step(.02,new Set(),0,0);
  assert.equal(g.result,"Red wins");assert.ok(!g.win);
  for(const seat of [1,2,3]){
    const guest=preview8("intercept",options);
    receiver(guest).apply(sim.snapshot(seat));assert.equal(guest.win,!!(seat%2));
  }
});
test("Escalating defence and survival, three-wave last line, recovery and formation assist",()=>{
  for(const [id,count] of [["line",3],["defence",4],["survival",9]]){
    const g=preview8("intercept",{operation:id});
    Object.assign(g,{lifted:true,air:true,z:80,agl:80});
    for(let i=1;i<=count;i++){
      g.combat(.01,new Set());assert.equal(g.round,i);
      clearPatrol(g);g.t+=6;
    }
    assert.equal(!!g.win,id!=="survival");
  }
  const g=preview8("strike",{operation:"formation"}),sim=formation(g,[{seat:1,mode:"strike"}]);
  for(const p of g.pilots)Object.assign(p,{z:80,agl:80,air:true,lifted:true,power:.5});
  sim.input(controlPacket(new Set(),0,0,{call:"Join formation"}));
  sim.step(.02,new Set(),0,0);assert.ok(g.wing.assist);
  sim.input(controlPacket(new Set(["KeyA"]),0,0));sim.step(.02,new Set(),0,0);
  assert.ok(!g.wing.assist);
});

test("Broken Arrow requires pickup and safe return, instructor requires navigation",()=>{
  const g=deployCampaign("arrow");clearPatrol(g);
  assert.equal(g.stage,2);Object.assign(g,g.beacon);
  for(let i=0;i<51;i++)missionStep(g,.1);
  assert.equal(g.stage,3);assert.ok(!g.result);
  Object.assign(g,g.beacon);missionStep(g,.1);assert.ok(g.win);
  const school=preview8("strike",{operation:"training"});
  advance(school,220,"KeyW");advance(school,60,"KeyB");
  assert.equal(school.stage,3);
  school.mapSeen=true;advance(school,2,"KeyB");
  assert.equal(school.stage,4);
  Object.assign(school,{z:.01,agl:.01,vz:-2,power:.38});advance(school,1);
  assert.ok(school.win);
});

import {auxiliary,hardpoints} from "../custom_components/ha_airport_traffic_za/www/flight-storm.js";
import {planeNames as aircraftNames} from "../custom_components/ha_airport_traffic_za/www/flight-sortie.js";

test("Stormfront hardpoints respect unlocks, shared cooldowns and competitive restrictions",()=>{
  assert.equal(aircraftNames.flat().length,22);
  assert.deepEqual(hardpoints(["EMP","Rockets"],240),["","Rockets"]);
  assert.deepEqual(hardpoints(["EMP","EMP"]),["EMP",""]);
  const g=preview8("intercept",{racks:["EMP","Rockets"]});
  Object.assign(g,{air:true,z:105,agl:105,lifted:true});
  const e=g.spawn();Object.assign(e,{x:g.x+32,y:g.y+28,z:g.z});
  auxiliary(g,.01,new Set(["Digit1","Digit2"]));
  assert.equal(e.disabled,5);assert.equal(g.ammo,6);
  assert.ok(g.readyIn.every(x=>x>0));
  assert.deepEqual(preview8("intercept",{arena:true,racks:["EMP","Chaff"]}).racks,["",""]);
  const h=preview8("strike",{racks:["Bomb","Jammer"]});
  Object.assign(h,{air:true,z:85,agl:85,lifted:true});
  const target=h.spawn();Object.assign(target,{x:h.x,y:h.y,z:12,ground:true,hp:40});
  auxiliary(h,.01,new Set(["Digit1","Digit2"]));
  for(let i=0;i<38;i++)auxiliary(h,.01,new Set());
  assert.equal(target.hp,24);assert.ok(h.ecm>0);
});

test("Elimination with no respawns and two-base destruction synchronise with the room",()=>{
  for(const arenaMode of ["last","bases"]){
    const options={arena:true,arenaMode,teams:arenaMode==="bases"};
    const g=preview8("intercept",options);
    const sim=formation(g,[{seat:1}]);
    if(arenaMode==="last"){
      g.wing.lose("Shot down");assert.equal(g.wing.down,-1);
      sim.step(.01,new Set(),0,0);
    }else{
      Object.assign(g,g.bases[1],{hp:100,z:85,agl:85,lifted:true,air:true,speed:100,power:1});
      g.bases[1].hp=4;sim.step(.01,new Set(["Space"]),0,0);
      assert.equal(g.bases[1].hp,0);
    }
    assert.equal(g.winner,0);assert.ok(g.win);
    const guest=preview8("intercept",options);receiver(guest).apply(sim.snapshot());assert.equal(guest.win,false);
  }
});

test("Full replay preserves every pilot and selects close-ups during highlights",async()=>{
  const g=preview8("strike"),sim=formation(g,[{seat:1},{seat:2},{seat:3}]);
  const tape=flightTape("FACT","01");
  for(let i=0;i<=1260;i++){
    g.t=i*.1;
    if(i===22)g.air=true;
    if(i===605)g.wing.ammo--;
    if(i===620)g.wing.kills++;
    if(i===1000)g.scene="reveal";
    if(i===1040)g.scene=null;
    if(i===1233)g.air=false;
    tape.record(g,.1);
  }
  const film=await tape.seal();
  assert.ok(film.stop>125);
  const shot=cinemaShot(film.marks,62.1,g);
  assert.equal(shot.i,1);assert.ok(shot.slow);
  assert.ok(film.marks.find(m=>m.type==="missile"&&m.i===1));
  const cuts=highlightCuts(film);
  assert.ok(cuts.some(([a,b])=>a<62.1&&b>62.1));
  assert.equal(cuts[0][0],film.start);assert.equal(cuts.at(-1)[1],film.stop);
  assert.equal((await unpackFlight(film.parts.at(-1).blob))[0].o.partners.length,3);
  assert.ok(JSON.stringify(sim.frames()).length<65536);
});

test("Dynamic invasion, assist credit, recovery and diversion landings",()=>{
  const g=preview8("intercept",{operation:"invasion"});
  formation(g,[{seat:1}]);
  Object.assign(g,{air:true,lifted:true,z:110,agl:110});
  g.combat(.02,new Set());assert.ok(g.foes.some(e=>e.role==="dropship"));
  missionStep(g,27);assert.ok(g.portal&&g.traffic.length===4);
  const e=g.foes.find(e=>e.role==="dropship");e.drop=0;
  g.damage(e,1,g.wing);g.damage(e,100,g);assert.equal(g.wing.assists,1);
  const h=preview8("strike",{operation:"extraction"});
  Object.assign(h,h.beacon,{air:true,lifted:true,agl:30});
  missionStep(h,5.5);assert.ok(h.picked);Object.assign(h,h.beacon);missionStep(h,.02);assert.ok(h.win);
  const a=preview8("free",{operation:"diversion"});
  Object.assign(a,a.r.point(4700,1280,.005),{air:true,lifted:true,speed:28,pitch:-.06});
  advance(a,3);assert.equal(a.result,"Diversion successful");
});

test("High load fades vision and terrain assist can follow a rise",()=>{
  const g=preview8("intercept",{handling:"Simulation"});
  Object.assign(g,{air:true,lifted:true,agl:800,z:800,speed:219,power:1});
  advance(g,46,"ArrowDown");assert.ok(g.stress>0);
  const h=preview8("strike");
  Object.assign(h,{air:true,lifted:true,terrainHold:true,power:.5,agl:20,z:20});
  advance(h,60);assert.ok(h.agl>25);
});

// Preview 11 regression coverage. Use simulation time, including the moving ship.
import {moviePath} from "../custom_components/ha_airport_traffic_za/www/flight-studio.js";
import {station,issueOrder,packRoom,unpackRoom} from "../custom_components/ha_airport_traffic_za/www/flight-command.js";
import {promote} from "../custom_components/ha_airport_traffic_za/www/flight-team.js";
import {thunderTour} from "../custom_components/ha_airport_traffic_za/www/flight-thunder.js";

test("Assisted takeoff hands control back on jets, trainers and helicopters",()=>{
  for(const mode of ["strike","intercept","free"]){
    const g=create(mode);g.takeoff=true;
    advance(g,1100);
    assert.ok(g.air&&!g.result&&!g.takeoff,mode+" "+[g.result,g.agl,g.takeoff]);
    assert.ok(g.agl>=34);assert.equal(g.pitch,0);
    const a=create(mode);a.takeoff=true;advance(a,1,"KeyB");assert.equal(a.takeoff,false);
  }
});
test("Thunderstrike sorties carry consequences and resolve their actual objectives",()=>{
  assert.equal(Object.keys(thunderTour).length,10);
  for(const id of ["dawn","broken","coastal","city","run","leviathan","last","one"]){
    const g=deployCampaign(id);
    for(let i=0;i<180;i++)g.combat(1/60,new Set());
    for(const foe of g.foes)assert.ok(Number.isFinite(foe.z),foe.role);
    if(id==="dawn"){
      const e=g.foes[1];g.damage(e,100);assert.ok(e.hp);
      g.x=e.x;g.y=e.y;missionStep(g,.1);assert.ok(g.scanned,[g.phase,g.operation,e.drop,e.x,e.y,e.z,g.z,g.result].join(","));
    }
    for(const e of g.foes)e.stealth=false;
    clearPatrol(g);if(!g.result)clearPatrol(g);
    if(id==="run"){g.elapsed=96;missionStep(g,.01);}
    if(id==="one"){
      assert.equal(g.stage,2);Object.assign(g,g.beacon);missionStep(g,5.1);
      Object.assign(g,g.beacon);missionStep(g,.1);
    }
    assert.ok(g.win,id+" "+g.phase+" "+g.foes.map(e=>e.role));
  }
  const g=preview8("intercept",{operation:"last",history:{coastal:"Gold",city:"Gold",dawn:"Silver",one:"Silver"}});
  assert.ok(!g.reinforce&&!g.shortRadar&&g.fastRepair&&g.backup);
  const m=sortie("intercept","black");m.lifted=m.air=true;
  for(const gate of m.gates){Object.assign(m,gate);missionStep(m,.1);}
  assert.ok(m.win);assert.equal(m.lap,7);
});
test("Eye of the Invasion requires nodes, entry, core, timed exit and return",async()=>{
  const g=deployCampaign("eye"),tape=flightTape("FAOR","01");
  clearPatrol(g);assert.equal(g.foes.filter(e=>e.node).length,4);
  g.combat(.02,new Set());clearPatrol(g);assert.equal(g.stage,2);
  tape.record(g,.12);
  for(let i=0;i<9;i++){
    Object.assign(g,g.gates[i]);missionStep(g,.05);tape.record(g,.12);
    if(i===1){
      assert.equal(g.stage,3);
      const core=g.foes.find(e=>e.role==="core");g.damage(core,12);
      assert.equal(g.stage,4);assert.ok(!g.win);
    }
  }
  assert.equal(g.stage,5);Object.assign(g,g.r.point(260,0),{air:false});
  missionStep(g,.1);assert.ok(g.win);assert.ok(g.wrecks.some(p=>p.capital));
  const data=await tape.seal();assert.ok(data.marks.some(m=>m.name==="Escape"));
  assert.equal((await unpackFlight(data.parts[0].blob))[0].o.gates.length,9);
});
test("Cinema keyframes interpolate in world space and clamp to edit range",()=>{
  const keys=[0,8].map(t=>({t,eye:[t,1,10],aim:[1,t,15],f:.75}));
  assert.equal(moviePath(keys,12),null);assert.equal(moviePath(keys,4).eye[0],4);
  assert.ok(moviePath(keys,1).eye[0]<1);
  for(const name of ["Startup","Formation","Dogfight","Panorama","Reverse"]){
    const g=deployCampaign("broken");Object.assign(g,{view:name,chase:true,replay:true,partners:[]});
    const v=viewFrame(g,buildAircraft(g),870,420);
    assert.ok([...v.eye,...v.basis,v.f].every(Number.isFinite));
  }
});
test("Room packets preserve late arrivals, orders, ejections and flying host transfer",()=>{
  const g=preview8("intercept",{operation:"broken"});
  const team=formation(g,[{seat:1,mode:"strike",callsign:"Sky"}]);
  g.air=g.lifted=true;g.z=g.agl=180;g.speed=155;g.power=.7;
  team.step(.02,new Set(),0,0);
  team.add({seat:2,mode:"intercept",callsign:"Wing"},true);
  team.add({seat:3,mode:"intercept",callsign:"Scout"},true);
  assert.equal(g.pilots.length,4);
  issueOrder(g,"Waypoint",1,{x:222,y:109});assert.equal(g.wing.personal.x,222);
  issueOrder(g,"Form up","");assert.ok(g.wing.assist);
  issueOrder(g,"Salvo","");assert.ok(g.wing.strikeAt>g.t);
  assert.deepEqual(station("Diamond",3),[0,144]);
  team.input(controlPacket(new Set(),0,0,{takeoff:true}),1);
  team.step(.02,new Set(),0,0);assert.ok(g.wing.air);
  const wire=JSON.stringify(packRoom(team.frames()));assert.ok(wire.length<65536);
  const p=preview8("strike",{operation:"broken"});
  receiver(p).apply(unpackRoom(JSON.parse(wire),1));
  assert.equal(p.mark.x,222);assert.equal(p.foes.length,g.foes.length);
  const before=p.t;
  const next=promote(p,[{seat:1,mode:"intercept",saved:p.partners[1]}]);
  next.step(.02,new Set(),0,0);assert.ok(p.t>before);assert.equal(p.id,0);assert.ok(p.air);
  assert.equal(next.snapshot().self.callsign,"Wing");
  team.input(controlPacket(new Set(),0,0,{eject:true}),1);assert.ok(g.wing.down);
});
test("Fuel use and runway replenishment in simulation",()=>{
  const g=preview8("strike",{fuel:true,handling:"Simulation"});g.power=.3;advance(g,90);
  assert.ok(g.fuel<100);g.power=0;g.fuel=51;advance(g,249);assert.ok(g.fuel>99);
});

test("A new helicopter host replaces a jet between frames without mixing flight axes",()=>{
  const a=preview8("intercept"),before=formation(a,[{mode:"strike",seat:1},{mode:"free",seat:2},{mode:"intercept",seat:3}]);
  const guest=preview8("free"),remote=receiver(guest);
  remote.apply(before.snapshot(2));
  const b=preview8("strike"),after=formation(b,[{mode:"free",seat:1},{mode:"intercept",seat:2}]);
  remote.apply(after.snapshot(1));remote.smooth();
  assert.ok(guest.partner.rotor&&guest.partners[1].forward.every(Number.isFinite));
});

// Preview 12 offline regressions.
import {engageAssist,freezeSortie} from "../custom_components/ha_airport_traffic_za/www/flight-assist.js";
import {superTour,teamOps,cellStep} from "../custom_components/ha_airport_traffic_za/www/flight-supercell.js";
import {squadCodec} from "../custom_components/ha_airport_traffic_za/www/flight-squadrons.js";
import {reelWindows} from "../custom_components/ha_airport_traffic_za/www/flight-cinematics.js";

test("Supercell chapters and squad missions launch with finite positions",()=>{
  assert.equal(Object.keys(superTour).length,10);
  for(const [id,spec] of Object.entries({...superTour,...teamOps})){
    const g=deployCampaign(id,spec.mode||(id==="capture12"?"strike":"intercept"));
    g.fill=true;cellStep(g,.1);
    assert.equal(g.cell,true,id);
    assert.equal(g.traffic.filter(e=>e.bot).length,3);
    for(const e of [...g.traffic,...g.foes])assert.ok(Number.isFinite(e.x+e.y+e.z),id+" "+e.role);
    for(let i=0;i<120;i++)g.combat(1/60,new Set());
    assert.ok(g.foes.every(e=>Number.isFinite(e.x+e.y+e.z)),id);
  }
});

test("Return assistance lands Easy aircraft and steering overrides automation",()=>{
  for(const mode of ["strike","free","intercept"]){
    const g=preview8(mode,{handling:"Easy"});
    g.takeoff=true;g.terrainHold=g.rotor;g.cleared=Infinity;
    advance(g,1100);
    assert.ok(g.air,mode+" takeoff "+g.result);
    engageAssist(g,"right");advance(g,4);assert.ok(g.evade>0);
    advance(g,1,"ArrowUp");assert.equal(g.evade,0);
    engageAssist(g,"home");
    for(let i=0;i<18000&&g.air&&!g.result;i++)advance(g,1);
    assert.ok(!g.air&&g.hp===g.maxHull,JSON.stringify([mode,g.result,g.returning,g.r.relative(g),g.speed,g.z,g.hp,g.heading,g.bank]));
  }
});
test("Saved solo state keeps target identity without copying terrain",()=>{
  const g=deployCampaign("cape12");g.contact=g.foes[1];g.missiles=[{target:g.contact,age:.5}];
  const {flight}=freezeSortie(g,"FACT");
  assert.equal(flight.terrain,undefined);
  assert.equal(flight.missiles[0].target,flight.foes[1]);
  assert.notEqual(flight.contact,g.contact);
  g.pilots=[g];assert.throws(()=>freezeSortie(g,"FACT"));
});
test("Squad deltas tolerate packet loss, mutation, reordering and late arrivals",()=>{
  const tx=squadCodec(),rx=squadCodec(),newcomer=squadCodec();
  const frames={1:{self:{x:1.1111,heading:.12345,hp:91},other:[false,null,4],pad:"fixed".repeat(160)}};
  const initial=tx.send(frames);rx.read(JSON.parse(initial))[1].self.hp=0;
  tx.send(frames);frames[1].self.x=4.0123;frames[1].other=[true,{x:12},null];
  const short=tx.send(frames);
  assert.ok(short.length<initial.length/2);
  const snap=rx.read(JSON.parse(short));
  assert.deepEqual(snap[1].self,{x:4.01,heading:.1235,hp:91});
  assert.deepEqual(snap[1].other,frames[1].other);
  assert.equal(newcomer.read(JSON.parse(short)),undefined);
  assert.equal(rx.read(JSON.parse(initial)),undefined);
  for(let i=0;i<5;i++)tx.send(frames);
  assert.deepEqual(newcomer.read(JSON.parse(tx.send(frames))),snap);
  assert.ok(JSON.parse(tx.send(frames,true)).full);
});
test("Cinema 3 cuts respect the recording, the 60 second cap and squad events",()=>{
  const film={start:20,stop:305,marks:[{type:"kill",i:2,t:254}]};
  for(const style of ["Combat","Squadron","Best moments"]){
    const list=reelWindows(film,style);
    assert.equal(list.reduce((s,[a,b])=>s+b-a,0),60);
    assert.ok(list.every(([a,b],i)=>a>=film.start&&b<=film.stop&&a>=(list[i-1]?.[1]||0)));
    assert.ok(list.some(([a,b])=>a<=254&&b>=254));
  }
});

test("Supercell milestones, squad challenges and the fortress return resolve",()=>{
  const clear=g=>{
    for(let i=0;i<6&&g.foes.length>1&&!g.stage;i++){
      for(const e of g.foes)e.stealth=false;
      clearPatrol(g);
    }
  };
  for(const id of ["light12","cape12","sea12","electric","falls","hive12","squad12","vip12"]){
    const g=deployCampaign(id);
    if(g.beacon){Object.assign(g,g.beacon);missionStep(g,.02);}
    clear(g);
    if(id==="vip12"){g.elapsed=80;missionStep(g,.02);}
    assert.ok(g.win,id+" "+g.phase+" "+g.foes.map(e=>e.role).join());
  }
  for(const id of ["capture12","arrow12","power12"]){
    const g=deployCampaign(id,"strike");clear(g);assert.equal(g.stage,2,id);
    for(let j=0;j<4&&!g.win;j++){
      Object.assign(g,g.beacon,{vx:0,vy:0,agl:35});
      for(let i=0;i<125&&!g.win;i++)missionStep(g,.1);
    }
    assert.ok(g.win,id);
  }
  const g=deployCampaign("muster12");
  for(let i=0;i<210&&!g.win;i++){
    Object.assign(g,g.beacon);g.x+=75;missionStep(g,.1);
  }
  assert.ok(g.win);
  const last=deployCampaign("overlord12");
  clear(last);assert.equal(last.foes.filter(e=>e.node).length,6);
  last.combat(.02,new Set());clearPatrol(last);
  for(let i=0;i<9;i++){
    Object.assign(last,last.gates[i]);missionStep(last,.05);
    if(i===1){clearPatrol(last);assert.equal(last.escapeClock,16);}
  }
  Object.assign(last,last.r.point(310,0,0),{air:false});missionStep(last,.05);
  assert.ok(last.win);assert.equal(last.scene,null);
});

test("All 22 loadouts and each guide handling class can take off and return unopposed",()=>{
  const pilots=[
    ...Array.from({length:12},(_,kit)=>preview8("intercept",{handling:"Easy",kit})),
    ...Array.from({length:10},(_,kit)=>preview8("strike",{handling:"Easy",kit})),
  ];
  const classes=new Set();
  for(const code of typeCodes){
    const g=new Flight(field,{base:80,height:()=>0},"free",code,"01",()=>{},{handling:"Easy"});
    const kind=[g.deck,g.fixed,g.rotate].join();
    if(!classes.has(kind)){pilots.push(g);classes.add(kind);}
  }
  for(const g of pilots){
    g.cleared=Infinity;g.takeoff=true;g.terrainHold=g.rotor;
    advance(g,1200);
    assert.ok(g.air,g.code+" "+g.kit+" takeoff");
    engageAssist(g,"home");
    for(let i=0;i<18000&&g.air&&!g.result;i++)advance(g,1);
    assert.ok(!g.air&&g.hp===g.maxHull,JSON.stringify([g.mode,g.kit,g.code,g.result,g.r.relative(g),g.z,g.speed]));
  }
});

// Preview 13, including negative paths and the last pilot leaving a challenge.
import {horizonTour,enemies13} from "../custom_components/ha_airport_traffic_za/www/flight-horizon.js";
import {movieCuts13,movieTime13,disposableFilms} from "../custom_components/ha_airport_traffic_za/www/flight-director.js";
import {rollingInterval} from "../custom_components/ha_airport_traffic_za/www/flight-hangar.js";
function eliminate13(g){
  for(let guard=0;guard<12&&!g.result&&g.foes.length>1;guard++){
    for(const e of g.foes)e.stealth=false;
    clearPatrol(g);
  }
}
test("All ten Iron Horizon chapters, pickups, radar gates and landing",()=>{
  assert.equal(Object.keys(horizonTour).length,10);
  for(const id of Object.keys(horizonTour)){
    const g=deployCampaign(id);
    assert.equal(g.iron,true);
    for(let k=0;k<170;k++)g.combat(1/60,new Set());
    for(const e of g.foes)assert.ok(Number.isFinite(e.x+e.y+e.z+e.hp),id+" "+e.role);
    if(g.gates){
      for(const gate of g.gates){Object.assign(g,gate,{agl:98});missionStep(g,.1);}
    }else{
      if(g.beacon){Object.assign(g,g.beacon,{agl:100});missionStep(g,.1);}
      eliminate13(g);
      if(id==="hawk13"){
        assert.equal(g.stage,2);
        for(let i=0;i<2;i++){Object.assign(g,g.beacon,{agl:25,vx:0,vy:0});for(let j=0;j<41;j++)missionStep(g,.1);}
      }
      if(id==="hawk13"||id==="iron13"){
        assert.equal(g.stage,4);Object.assign(g,g.r.point(120,0),{air:false});missionStep(g,.1);
      }
    }
    assert.ok(g.win,id+" "+g.phase+" "+g.result+" "+g.foes.map(e=>e.role));
  }
});
test("Radar exposure, airfield loss and delayed building repair",()=>{
  const valley=deployCampaign("valley13");valley.agl=360;missionStep(valley,5.1);
  assert.equal(valley.result,"Detected by radar");
  const g=deployCampaign("defence13");
  for(const e of g.foes)e.drop=0;
  g.elapsed=20;missionStep(g,.1);
  const hit=g.sites.find(q=>q.hp<100);assert.ok(hit);
  Object.assign(g,hit,{agl:10});const hp=hit.hp;missionStep(g,1);assert.ok(hit.hp>hp);
  g.x=18000;g.y=10000;
  for(let n=0;n<15&&!g.result;n++)missionStep(g,16.1);
  assert.equal(g.result,"All three airfields lost");
});
test("Boss rush, sensor cloak counter, Hydra split and Titan phase changes",()=>{
  assert.equal(Object.keys(enemies13).length,8);
  const g=deployCampaign("rush13");eliminate13(g);
  assert.equal(g.sector13,3);assert.ok(g.win);
  const p=deployCampaign("hunt13");
  const s=p.foes.find(e=>e.role==="spectre13");
  Object.assign(s,p.r.point(700,0,85),{drop:0});p.combat(.02,new Set());assert.ok(s.stealth);
  engageAssist(p,"Thermal");p.combat(.02,new Set());assert.ok(!s.stealth);
  const h=deployCampaign("coast13");
  const hydra=h.foes.find(e=>e.role==="hydra");hydra.drop=0;h.damage(hydra,100);
  assert.equal(h.foes.filter(e=>e.role==="swarm").length,3);
  const q=deployCampaign("iron13"),boss=q.foes.find(e=>e.role==="prime13");
  boss.drop=0;boss.hp=boss.max*.5;q.combat(.1,new Set());assert.equal(boss.tier,1);
  boss.hp=boss.max*.25;q.combat(.1,new Set());assert.equal(boss.tier,2);
});
test("Deck catapult, return and arrest, missed wires and tanker challenge",()=>{
  const d=preview8("intercept",{handling:"Easy",operation:"deck13"});
  d.takeoff=true;advance(d,1300);assert.ok(d.air);
  Object.assign(d,d.beacon);missionStep(d,.1);assert.equal(d.stage,4);
  engageAssist(d,"home");
  for(let n=0;n<10000&&!d.result;n++)advance(d,1);
  assert.equal(d.result,"Arrested landing",JSON.stringify([d.result,d.r.relative(d),d.z,d.vz,d.speed,d.heading,d.stage]));
  const miss=deployCampaign("deck13");Object.assign(miss,miss.r.point(630,0,.01),{pitch:-.05,speed:98,stage:4});miss.forward[2]=-.05;advance(miss,1);
  assert.equal(miss.result,"Missed the flight deck");
  const t=deployCampaign("fuel13");missionStep(t,.1);
  for(let i=0;i<52&&!t.win;i++){
    Object.assign(t,t.r.point(2100+115*t.elapsed-70,0,294),{speed:115});missionStep(t,.1);
  }
  assert.ok(t.win);assert.equal(t.fuel,100);
});
test("Assisted roll, control cancellation, solo recovery and optional aircraft systems",()=>{
  const g=preview8("intercept",{handling:"Easy"});
  g.cleared=Infinity;Object.assign(g,{lifted:true,air:true,speed:205,power:1,z:350,agl:350});
  engageAssist(g,"roll");advance(g,100);
  assert.ok(g.up[2]<-.9);
  advance(g,110);assert.ok(g.up[2]>.99);
  engageAssist(g,"loop");advance(g,10,"ArrowUp");assert.equal(g.manoeuvre,null);
  const damaged=preview8("intercept",{handling:"Simulation",fuel:true});
  damaged.hp=23;advance(damaged,2,"KeyW");assert.ok(damaged.engineOut);assert.ok(damaged.fuel<100);
  const snap=freezeSortie(g,"FACT");assert.equal(snap.flight.t,g.t);
});
test("Extended cinema windows preserve actions, chronology, end credits and budget",()=>{
  const film={start:1,stop:455,marks:[{type:"kill",t:154,i:2},{type:"land",t:454,i:0},{type:"missile",t:151,i:2}]};
  for(const [preset,sec] of [["Quick",15],["Trailer",30],["Best moments",60],["Combat",90],["Squadron",150],["Full mission",454]]){
    const cuts=movieCuts13(film,preset);
    assert.ok(cuts.every(([s,e],i)=>s<e&&s>=(cuts[i-1]?.[1]??1)&&e<=455));
    assert.ok(cuts.some(([s,e])=>s<=154&&e>=154));
    const timer=movieTime13(cuts,cuts.length-1,455,1,455);
    assert.ok(Math.abs(timer.duration-sec)<.07);assert.ok(timer.left<.001);
  }
  const meta={a:{time:5},b:{time:1,star:true},c:{time:2},d:{time:4}};
  assert.deepEqual(disposableFilms(Object.keys(meta),meta,2,"a"),["c"]);
  assert.deepEqual(disposableFilms(Object.keys(meta),meta,0,"a"),[]);
});
test("AI seat takeover is reversible and network pacing backs off under load",()=>{
  const g=preview8("intercept",{operation:"silent13"});
  const team=formation(g,[{seat:1,mode:"strike",callsign:"RED",code:"C172"}]);
  const pilot=g.partners[0];team.cover(1,true);assert.ok(pilot.aiCover);
  team.step(.02,new Set(),0,0);assert.ok(pilot.autoFire);
  team.cover(1,false);assert.ok(!pilot.aiCover&&!pilot.autoFire);
  assert.ok(rollingInterval(false,540,2)>rollingInterval(false,50,0));
});

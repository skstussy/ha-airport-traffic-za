// Orthonormal body frame and a level chase horizon transported through loops.
const climbOffset=(w,h)=>Math.min(.13,.116*h/(w*.69));
const plus=(a,b,s=1)=>a.map((x,i)=>x+s*b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const mul=(cols,v)=>cols[0].map((_,i)=>cols[0][i]*v[0]+cols[1][i]*v[1]+cols[2][i]*v[2]);
const transposeFrame=cols=>[0,1,2].flatMap(i=>cols.map(q=>q[i]));
function axes(a,p,b=0){
  const s=Math.sin(a),c=Math.cos(a),l=Math.sin(b),r=Math.cos(b),v=Math.sin(p),q=Math.cos(p);
  return [[c*r+s*v*l,-s*r+c*v*l,-q*l],[s*q,c*q,v],[c*l-s*v*r,-s*l-c*v*r,q*r]];
}
export function viewFrame(g,model,w,h){
  const body=g.jet?[g.right,g.forward,g.up]:axes(g.heading,g.pitch,g.bank);
  const center=[g.x,g.y,g.z+model.height+.12];
  const hangar=g.hangar,external=g.chase||hangar||!!g.scene||!!g.down;
  let camera=g.rotor?axes(g.heading,g.pitch-.11,g.bank):body;
  let eye=plus(center,body[2],g.jet?1.3:g.rotor?.8:model.height*.55);
  let f=Math.max(.59*w,.69*h),pan=[0,0];
  const extent=Math.max(model.size,model.span*2);
  if(g.scene){
    const b=g.carrier,t=g.sceneTime,ending=g.scene==="collapse";
    const k=ending?t/5.2:t/3.6;
    const eased=k*k*(3-2*k);
    // Arc below the rim to show the opening, then pull back during the breakup.
    const angle=Math.atan2(b.x-g.x,b.y-g.y)+(ending?-.5+k*.86:.92-eased*1.05);
    f=Math.max(.75*w,.84*h);
    const arm=(ending?480+490*eased:790-345*eased)*Math.max(1,h/w*.92);
    const floor=g.terrain.height(b.x-Math.sin(angle)*arm,b.y-Math.cos(angle)*arm);
    const z=Math.max(floor+26,b.z-(ending?157-325*eased:40+172*eased));
    eye=[b.x-Math.sin(angle)*arm,b.y-Math.cos(angle)*arm,z];
    const shake=ending?.009*Math.exp(-Math.abs(t-1.8)*2)*Math.sin(t*68):0;
    camera=axes(angle,Math.atan2(b.z-z-(ending?32:18),arm)+shake,shake*2-.032*Math.sin(k*Math.PI*2));
  }else if(hangar){
    const desktop=w>=850;
    const yaw=g.heading+(g.orbit??2.08);
    camera=axes(yaw,g.inspectPitch??-.225);
    f=Math.max(.86*w,.92*h);
    const available=desktop?Math.min(w*.415,h*1.18):Math.min(w*.78,h*.59);
    const distance=extent*f/available/(g.inspect||1);
    pan=desktop?[.47,-.07]:[0,.55];
    eye=plus(center,camera[1],-distance);
  }else if(g.replay&&["Taxi","Touchdown","Impact","Pursuit","Orbit","Ridge","Rescue","Invader POV","Startup","Dogfight","Formation","Panorama","Reverse","Wingtip","Underbelly","Runway","Enemy","Ground observer","Fly-by","Free drone"].includes(g.view)){
    const shot=g.shot||{},mode=g.view,drone=g.drone||{};
    let aim=center;
    if(mode==="Taxi"||mode==="Touchdown"){
      const track=axes(g.r.angle,0),touch=mode==="Touchdown";
      eye=plus(plus(center,track[0],extent*(touch?1.7:1.18)),track[1],extent*(touch?.57:.92));
      eye[2]=g.terrain.height(...eye)+(touch?1.7:2.9);
      aim=plus(center,track[1],extent*.08);
    }else if(mode==="Impact"&&g.blasts?.length){
      const b=g.blasts.at(-1);aim=[b.x,b.y,b.z];
      eye=plus(aim,axes(g.heading+.68,-.22)[1],b.big?-540:-144);shot.wide=true;
    }else if(mode==="Pursuit"||mode==="Impact"){
      eye=plus(plus(plus(center,body[1],-extent*1.57),body[2],extent*.26),body[0],extent*.22);
      aim=plus(center,body[1],extent*.39);
    }else if(mode==="Orbit"){
      const p=g.orbitPose;
      eye=plus(center,axes(g.heading+p.yaw,-p.pitch)[1],-extent*p.arm);
      shot.wide=true;
    }else if(mode==="Ridge"||mode==="Rescue"){
      const rescue=mode==="Rescue";
      const a=g.heading+(rescue?g.t*.42:1.26+.18*Math.sin(g.t*.6));
      eye=plus(center,axes(a,rescue?-.38:.12)[1],-extent*(rescue?2.5:1.64));
      aim=plus(center,body[1],extent*.19);shot.wide=true;
    }else if(mode==="Invader POV"){
      const e=g.foes.filter(q=>!q.shield&&!q.stealth).sort((a,b)=>Math.hypot(a.x-g.x,a.y-g.y)-Math.hypot(b.x-g.x,b.y-g.y))[0];
      if(e){
        const from=[e.x,e.y,e.z+(e.boss?65:12)];
        eye=plus(from,normal(plus(center,from,-1)),e.boss?490:e.capital?84:18);
      }else eye=plus(center,body[1],-extent*1.7);
    }else if(mode==="Startup"){
      eye=plus(plus(center,body[1],-extent*.69),body[0],extent*(.24+g.t*.055));
      eye[2]+=extent*.09;aim=plus(center,body[1],-extent*.29);
    }else if(mode==="Reverse"){
      eye=plus(plus(center,body[1],extent*1.65),body[2],extent*.28);
    }else if(["Formation","Panorama","Dogfight"].includes(mode)){
      const target=mode==="Formation"?[...g.partners,...(g.traffic||[]).filter(q=>q.bot)]:mode==="Panorama"?[g.carrier].filter(Boolean):
        g.foes.filter(q=>!q.shield&&!q.stealth).sort((a,b)=>Math.hypot(a.x-g.x,a.y-g.y)-Math.hypot(b.x-g.x,b.y-g.y)).slice(0,1);
      const points=[center,...target.map(q=>[q.x,q.y,q.z])];
      aim=center.map((_,i)=>points.reduce((n,v)=>n+v[i],0)/points.length);
      const span=Math.max(mode==="Panorama"?675:extent*1.8,...points.map(v=>Math.hypot(...plus(v,aim,-1))*2.15));
      const a=g.heading+(mode==="Dogfight"?1.39:.82)+Math.sin(g.t*.29)*.25;
      eye=plus(aim,axes(a,-.32)[1],-span);shot.wide=true;
    }else if(mode==="Wingtip"){
      eye=plus(plus(center,body[0],model.span*1.49),body[2],extent*.14);
      aim=plus(center,body[1],extent*.084);
    }else if(mode==="Underbelly"){
      eye=plus(plus(center,body[2],-extent*.42),body[1],-extent*.56);
      aim=plus(center,body[1],extent*.16);
    }else if(mode==="Free drone"){
      shot.home||=plus(plus(center,body[1],-62),body[2],18);
      shot.heading??=g.heading;
      eye=plus(shot.home,[drone.east||0,drone.north||0,drone.up||0]);
      camera=axes(shot.heading+(drone.yaw||0),-.24+(drone.pitch||0));
    }else if(mode==="Enemy"){
      const e=g.subject||g.foes.filter(q=>!q.shield&&!q.stealth).sort((a,b)=>Math.hypot(a.x-g.x,a.y-g.y)-Math.hypot(b.x-g.x,b.y-g.y))[0];
      if(e){
        const pos=[e.x,e.y,e.z+21];
        if(g.subject){aim=pos;shot.wide=true;}
        eye=plus(plus(pos,normal(plus(pos,center,-1)),e.boss?930:e.capital?385:125),[0,0,1],33);
      }
    }else{
      const runway=mode==="Runway",fly=mode==="Fly-by";
      if(!shot.fixed){
        const along=g.r.relative(g)[0];
        const a=g.r.point(Math.max(70,Math.min(g.r.len-30,along+(g.rotor?15:155))),g.r.width*.7+9,4.8);
        shot.fixed=runway?[a.x,a.y,a.z]:plus(plus(center,body[1],Math.max(70,g.speed*1.85)),body[0],fly?27:92);
        if(!runway&&!fly)shot.fixed[2]=g.terrain.height(...shot.fixed)+3.5;
      }
      eye=shot.fixed.slice();
    }
    eye[2]=Math.max(eye[2],g.terrain.height(eye[0],eye[1])+1.4);
    if(mode!=="Free drone"){
      const [dx,dy,dz]=plus(aim,eye,-1);
      camera=axes(Math.atan2(dx,dy),Math.atan2(dz,Math.hypot(dx,dy)));
      f=Math.max(.56*w,.7*h)*(shot.wide?1:Math.min(16,Math.max(1,Math.hypot(dx,dy,dz)/extent*.43)));
      const radial=(dx*g.vx+dy*g.vy+dz*g.vz)/Math.max(1,Math.hypot(dx,dy,dz));
      if(mode==="Fly-by"||mode==="Runway")g.doppler=343/(343+Math.min(135,Math.max(-135,radial||0)));
    }
  }else if(g.down||g.view==="Wingman"||g.view==="Cinematic"||g.view==="Free look"||g.view==="Missile"&&g.missiles?.length){
    const mate=g.partners?.filter(p=>!p.down)[g.watch||0]||g.partners?.find(p=>!p.down);
    const missile=g.view==="Missile"&&g.missiles?.[0];
    if(missile){
      const m=[missile.x,missile.y,missile.z],target=missile.target;
      const dir=normal(plus([target.x,target.y,target.z-(target.boss?62:0)],m,-1));
      const a=Math.atan2(dir[0],dir[1]);
      camera=axes(a,Math.asin(Math.min(1,dir[2]))-.105);
      eye=plus(plus(m,dir,-21),camera[2],3.8);
    }else{
      const focus=(g.down||g.view==="Wingman")&&mate?mate:g;
      const look=g.view==="Free look";
      const a=focus.heading+(look?(g.lookX||0):g.down||g.view==="Wingman"?0:.56+Math.sin(g.t*.36)*1.25);
      const p=look?-.18+(g.lookY||0):-.15+.055*Math.cos(g.t*.48);
      camera=axes(a,p);
      eye=plus([focus.x,focus.y,focus.z+3],camera[1],-Math.max(34,extent*2.18));
    }
    eye[2]=Math.max(eye[2],g.terrain.height(eye[0],eye[1])+1.7);
    f=Math.max(.78*w,.8*h);
  }else if(g.chase) {
    const dir=body[1];
    const last=g.horizon||body[0];
    let up=normal(cross(last,dir));
    if(Math.hypot(...up)<.1)up=body[2];
    if(Math.abs(dir[2])<.94){
      const vertical=normal(cross(normal(cross(dir,[0,0,1])),dir));
      up=normal(plus(up,vertical,.12));
    }
    const right=normal(cross(dir,up));
    g.horizon=right;
    const back=extent*Math.max(1.87,1.36*h/w);
    eye=plus(plus(center,dir,-back),up,back*.325);
    eye[2]=Math.max(eye[2],g.terrain.height(eye[0],eye[1])+model.height+1);
    // Raise the aim point and keep the aircraft below the targeting reticle.
    const focus=plus(center,up,back*climbOffset(w,h));
    const look=normal(plus(focus,eye,-1));
    const lateral=normal(cross(look,up));
    camera=[lateral,look,normal(cross(lateral,look))];
    f=Math.max(.69*w,.78*h);
  }else g.horizon=null;
  if(!external&&g.air){
    const shake=Math.min(.09,(g.hit||0)*.13+(g.rotor?.009:.002)+Math.abs(g.load-1)*.0016+(g.afterburner?.008:0));
    eye=plus(plus(eye,camera[0],Math.sin(g.t*42)*shake),camera[2],Math.cos(g.t*61)*shake);
    pan=[0,Math.max(-.04,Math.min(.04,(g.load-1)*.005))];
  }
  if(!external&&g.glance)camera=axes(g.heading+g.glance.x,g.pitch+g.glance.y,g.bank);
  if(!external&&g.fov)f*=Math.tan(Math.PI*38/180)/Math.tan(Math.PI*g.fov/360);
  if(g.zoom&&!hangar&&!g.scene)f*=2.45;
  if(g.replay){
    if(g.path){
      eye=g.path.eye.slice();f=g.path.f*w;
      const [x,y,z]=plus(g.path.aim,eye,-1);
      camera=axes(Math.atan2(x,y),Math.atan2(z,Math.hypot(x,y)));
    }
    const tr=g.transition;
    if(tr&&external&&tr.last&&tr.mode!==g.view){
      tr.from=tr.last;tr.start=g.t;
    }
    if(tr&&external&&tr.from&&!g.scene){
      const t=Math.max(0,Math.min(1,(g.t-tr.start)/.48)),u=t*t*(3-2*t);
      const blend=(v,b)=>v.map((n,i)=>n*u+b[i]*(1-u));
      eye=blend(eye,tr.from.eye);f=f*u+tr.from.f*(1-u);
      const [x,y,z]=blend(camera[1],tr.from.look);
      camera=axes(Math.atan2(x,y),Math.atan2(z,Math.hypot(x,y)));
      if(t===1)tr.from=null;
    }
    if(external)eye[2]=Math.max(eye[2],g.terrain.height(...eye)+1.4);
    if(tr){tr.mode=g.view;tr.last=external?{eye,look:camera[1],f}:null;}
    g.capturePose={eye,aim:plus(eye,camera[1],Math.max(22,Math.hypot(...plus(eye,center,-1)))),f:f/w};
    if(g.blasts?.some(b=>g.t-b.time<.65))pan=[.009*Math.sin(g.t*119),.014*Math.cos(g.t*87)];
  }
  return {body,center,eye,external,camera,f,pan,basis:transposeFrame([camera[0],camera[2],camera[1]])};
}

export function partPose(part,g,view,w,h){
  const {camera,body,center,eye,f}=view;
  let transform=body,base=part.name==="wheel"?center:plus(center,body[2],-(g.compression||0));
  const a=g.rotorAngle,cs=Math.cos(a),sn=Math.sin(a);
  if(part.name==="deck"){
    const dim=[w/(1.82*f),1,h/(1.28*f)];
    const lean=Math.sin(g.bank)*.038;
    base=plus(plus(eye,camera[0],lean),camera[2],g.load*.0011);
    transform=camera.map((v,i)=>v.map(x=>x*dim[i]));
  }else if(part.name==="door")transform=axes(0,0,Math.sin(Math.PI*g.gear)*1.42).map(v=>mul(body,v));
  else if(part.name==="rudder")transform=axes((g.rudder||0)*.45,0).map(v=>mul(body,v));
  else if(part.name==="elevator")transform=axes(0,-(g.elevator||0)*.41).map(v=>mul(body,v));
  else if(part.name==="wheel"){
    const angle=(1-g.gear)*1.5;
    const c=Math.cos(angle),s=Math.sin(angle);
    transform=[body[0],plus(body[1].map(x=>x*c),body[2],s),plus(body[2].map(x=>x*c),body[1],-s)];
  }else if(part.name.startsWith("flap")){
    const side=part.name==="flapR"?1:-1;
    const angle=Math.min(.52,Math.max(-.52,g.gear*.21+(g.aileron||0)*side*.42+(g.airbrake?.46:0)));
    const c=Math.cos(angle),s=Math.sin(angle);
    transform=[body[0],plus(body[1].map(x=>x*c),body[2],s),plus(body[2].map(x=>x*c),body[1],-s)];
  }else if(part.name==="rotor")transform=axes(a,0).map(v=>mul(body,v));
  else if(part.name==="tail")transform=axes(0,a*3).map(v=>mul(body,v));
  else if(part.name==="crew")transform=axes(.16*Math.sin(g.t*1.7)+.17*Math.sin(g.bank),0).map(v=>mul(body,v));
  else if(part.name==="fan")transform=axes(0,0,g.t*34).map(v=>mul(body,v));
  else if(part.name==="prop")transform=axes(0,0,a).map(v=>mul(body,v));
  else if(part.name==="burn")transform=[body[0],body[1].map(x=>x*(1+.022*sn+.008*cs)),body[2]];
  return {position:plus(base,mul(body,part.pivot)),transform:transform.flat()};
}

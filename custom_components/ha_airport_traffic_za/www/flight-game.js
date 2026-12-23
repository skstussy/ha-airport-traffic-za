import {recoverySlots,operationsBoard} from "./flight-hangar.js";
import {squadIdentity} from "./flight-squadrons.js";
import {engageAssist,freezeSortie,flightStore,mobileFlight} from "./flight-assist.js";
import {issueOrder,dutyNames,formations} from "./flight-command.js";
import {pilotOptions} from "./flight-options.js";
import {movieOverlay} from "./flight-studio.js";
import {squadModels} from "./flight-lobby.js";
import {hardpoints} from "./flight-storm.js";
import {pilotDesk,tactical} from "./flight-console.js";
import {flightTape,replayDeck} from "./flight-replay.js";
import {optionalGoal,bonusMet,takeCheckpoint} from "./flight-campaign.js";
import {navMark,planeNames,moduleList} from "./flight-sortie.js";
import {roomCode,roomLink} from "./flight-link.js";
import {promote,formation,controlPacket,receiver,radioCalls,transmit} from "./flight-team.js";
import {sound} from "./flight-audio.js";
import {encounter} from "./flight-cinema.js";
import {operations,objective,debrief,tour} from "./flight-missions.js";
import {species} from "./flight-combat.js";
import {panel,effects} from "./flight-panel.js";
import {Flight,airfield,landscape,clamp,distance,profile,vent,coreVisible} from "./flight.js";
import {world} from "./flight-world.js";
import {typeCodes,modelName} from "./aircraft.js";
import {esc} from "./ui.js";

// Project ordnance from the same world space as the aircraft and turrets.
function ballistics(c,g,w,h,project,{line,glow,ring}) {
  function streak(head,tail,color,width){
    const [x,y,d]=project(head),[a,b,k]=project(tail);
    if(d<1||k<1)return;
    line([[a,b],[x,y]],color+"66",width*3);
    line([[a,b],[x,y]],color,width);
    glow(x,y,width*3.4,color);
  }
  for(const mate of g.partners||[]){
    for(const t of mate.tracers||[]){
      const mix=k=>Object.fromEntries(["x","y","z"].map(a=>[a,t.origin[a]+k*(t.aim[a]-t.origin[a])]));
      const u=t.age/t.duration;
      streak(mix(u),mix(Math.max(0,u-.18)),"#8eedff",1.6);
    }
    for(const m of mate.missiles||[]){
      const [x,y,d,f]=project(m);
      if(d>1)glow(x,y,clamp(5*f/d,4,23),"#ffa043");
    }
  }
  for(const t of g.tracers){
    const [x,y,d]=project(t.aim);
    if(d<=0)continue;
    // Anchor the projected burst to the moving gun, even at full boost.
    const right=g.jet?g.right:[Math.cos(g.heading),-Math.sin(g.heading),-Math.sin(g.bank)];
    const muzzle={x:g.x+right[0]*t.side*4,y:g.y+right[1]*t.side*4,z:g.z+1+right[2]*t.side*4};
    const [ox,oy]=g.chase?project(muzzle):[w*(.5+t.side*.36),h*.88];
    const k=t.age/t.duration;
    const path=u=>[ox+(x-ox)*u,oy+(y-oy)*u];
    const points=[path(Math.max(0,k-.21)),path(k)];
    line(points,"#ff8a2e88",5);line(points,"#fff7ad",1.7);
    if(t.age<.06)glow(ox,oy,g.chase?18:70,"#ffac46");
  }
  for(const p of g.impacts){
    const [x,y,d,f]=project(p);
    if(d<=0)continue;
    const k=p.life/(p.missile?.34:.16),col=p.shield?"#78ffec":"#ff9e48";
    const radius=clamp((p.missile?61:24)*f/d,12,98);
    c.save();c.globalAlpha=k;
    glow(x,y,radius,col);
    if(p.shield||p.missile)ring(x,y,radius*(1.7-k),col);
    for(let i=0;i<10;i++){
      const a=i*2.4,r=radius*(1.5-k)*(.68+Math.sin(i)*.3);
      const dx=r*Math.cos(a),dy=r*Math.sin(a);
      line([[x+dx*.4,y+dy*.4],[x+dx,y+dy]],p.shield?col:"#fff8b3",2);
    }
    c.restore();
  }
  for(const p of [...g.flares,...g.shots]){
    const [x,y,d,f]=project(p);
    if(d<=1)continue;
    const col=!p.kind?"#ffca66":p.kind==="seeker"?"#ef6eff":p.kind==="bomb"?"#ff883d":"#ff224a";
    const size=p.kind?clamp(4*f/d,2,8):clamp(.07*f/d,.65,2.5);
    const trail=p.kind?.115:.048;
    streak(p,{x:p.x-p.vx*trail,y:p.y-p.vy*trail,z:p.z-p.vz*trail},col,size);
    if(p.kind==="seeker"&&!p.diverted)ring(x,y,size*2.4,col);
  }
  for(const m of g.missiles){
    const [x,y,d,f]=project(m);
    if(d<1)continue;
    const aim=vent(m.target),k=Math.min(1,54/Math.max(1,distance(aim,m)));
    const length=clamp(7*f/d,3,24);
    streak(m,{x:m.x+(m.x-aim.x)*k,y:m.y+(m.y-aim.y)*k,z:m.z+(m.z-aim.z)*k},"#ff992c",length*.4);
    const [a,b]=project(aim);
    c.save();c.translate(x,y);c.rotate(Math.atan2(b-y,a-x));c.scale(length,length);
    line([[1,0],[.53,.16],[-.38,.16],[-.62,.35],[-.52,0],[-.62,-.35],[-.38,-.16],[.53,-.16]],"#e6f4ff",1,true);
    glow(-.52,0,.82,"#ff7e29");c.restore();
  }
}

function instruments(c,g,w,h,project) {
  c.clearRect(0,0,w,h);c.lineWidth=1.5;
  const cx=w/2,cy=h/2,unit=clamp(Math.min(w/900,h/520),.72,1.35)*(g.hudScale||1);
  const tint="#99ffda",amber="#ffce75",red="#ff6988";
  function line(points,color,width=1,fill=false) {
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function ring(x,y,r,color,fill=false) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.stroke();}
  }
  function label(s,x,y,size=13,col=tint) {
    c.fillStyle=col;c.textAlign="center";c.font=`bold ${size*unit}px monospace`;
    c.save();c.lineWidth=2.8;c.strokeStyle="#011622bf";c.lineJoin="round";c.strokeText(s,x,y);c.restore();c.fillText(s,x,y);
  }
  function glow(x,y,r,col) {
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,"#fff");grad.addColorStop(.24,col);grad.addColorStop(1,col+"00");
    ring(x,y,r,grad,true);
  }
  const looking=!g.chase&&g.glance&&Math.hypot(g.glance.x,g.glance.y)>.025;
  const [aimX,aimY,depth]=g.chase||looking?project.aim:[cx,cy,1];
  encounter(c,g,w,h,project,{ring,line,glow,label});
  if(g.scene)return;
  effects(c,g,w,h,project,{ring,line,glow});
  if(g.replay){
    ballistics(c,g,w,h,project,{line,glow,ring});
    if(!g.chase)panel(c,g,w,h,{line,ring});
    return;
  }
  if(g.down){
    ballistics(c,g,w,h,project,{line,glow,ring});
    const watching=g.partners?.filter(p=>!p.down)[g.watch||0]||g.partners?.find(p=>!p.down);
    c.fillStyle="#06162ee6";c.fillRect(0,h*.75,w,59);
    label(watching?"WATCHING  "+watching.callsign+"  ·  "+watching.hp+" HP":"SQUADRON",cx,h*.75+21,15,tint);
    label(g.result||(g.down>0?"RESPAWN IN "+Math.ceil(g.down)+"s":"SPECTATING"),cx,h*.75+44,14,amber);
    return;
  }
  let nearCompass=false;
  const tags=[];
  function tag(name,x,y,col){
    const span=name.length*unit*3.7+6;
    x=clamp(x,span+2,w-span-2);
    for(let i=0;i<5;i++){
      if(!tags.some(t=>Math.abs(x-t.x)<span+t.span&&Math.abs(y-t.y)<18*unit)){
        if(y<h*.8&&y>48){tags.push({x,y,span});label(name,x,y,12,col);}
        return;
      }
      y+=18*unit;
    }
  }
  let sight=null;
  for(const e of g.foes) {
    if(e.stealth||g.jammed&&e.role!=="jammer"&&distance(g,e)>480)continue;
    if(e.boss && ((g.operation==="eye"||g.fortress)||e.shield||Math.hypot(g.x-e.x,g.y-e.y)>1120))continue;
    const [x,y,d,f]=project(vent(e)),type=species[e.role];
    const col=e.protect?"#5dffdc":g.lock===e?tint:type.color;
    if(distance(g,e)>(g.rotor?1250:2350))continue;
    if(d>1&&x>=22&&x<w-22&&(y<40||y>h*.82)){
      const sign=y<40?1:-1;
      const top=sign>0?Math.max(55,h*.12):h*.79;
      const px=Math.abs(x-cx)<110?clamp(cx+125*unit,24,w-24):x;
      line([[px,top],[px-9,top+sign*14],[px+9,top+sign*14]],col,1,true);
      if(e.boss){
        const degrees=Math.round(Math.atan2(vent(e).z-g.z,Math.hypot(g.x-e.x,g.y-e.y))*57.296);
        label("VENT "+degrees+"°",px,top+(sign>0?29:-20),12,amber);
      }
      continue;
    }
    if(d<1||x<22||x>w-22||y<40||y>h*.82) {
      const a=Math.atan2(e.x-g.x,e.y-g.y)-g.heading;
      const side=Math.sin(a)>0?1:-1,dx=cx+side*(cx-22);
      line([[dx,cy],[dx-side*15,cy-9],[dx-side*15,cy+9]],col,1,true);
      continue;
    }
    if(e.occluded){if(g.contact===e)label("MASKED",x,y,12,amber);continue;}
    if(looking){
      const offset=Math.hypot(x-cx,y-cy);
      if(offset<Math.min(w,h)*.18&&(!sight||offset<sight.offset))sight={offset,name:type.name,range:distance(g,e)};
    }
    const r=clamp(f*(e.boss?73:type.radius)/d,14,130);
    if(Math.abs(x-cx)<r+100&&y-r<h*.25&&y+r>h*.1)nearCompass=true;
    if(e.protect){
      const [a,b,k]=project(e.protect);
      if(k>1)line([[a,b],[x,y]],"#72ffe8aa",1.6);
      ring(x,y,r+4+Math.sin(g.t*4)*3,e.protect.pulse?"#94ffe89a":"#56f5eb33",true);
    }
    if(e.flash||e.charge)glow(x,y,Math.max(r*.6,16)*(e.flash?1.5:e.charge),"#ff4e81");
    if(g.seeking===e){
      const locked=g.acquired>=.45;
      const gap=r+12+(locked?0:10*(1-g.acquired/.45));
      for(const u of [-1,1])for(const v of [-1,1]){
        const a=x+gap*u,b=y+gap*v;
        line([[a-u*9,b],[a,b],[a,b-v*9]],locked?tint:amber,locked?3:1.5);
      }
      c.beginPath();c.arc(x,y,r+5,-Math.PI/2,Math.PI*(2*Math.min(1,g.acquired/.45)-.5));
      c.strokeStyle=tint;c.lineWidth=3;c.stroke();c.lineWidth=1.3;
    }
    ring(x,y,r,col);
    if(e.deployBeam>0 && g.carrier && !g.carrier.shield){
      const [a,b]=project(g.carrier);
      line([[a,b],[x-r*.35,y],[x+r*.35,y]],"#8be6ff47",1,true);
      line([[a,b],[x,y]],"#9ffaffaa",2);
    }
    if(e.boss){
      if(coreVisible(g,e)){
        glow(x,y,r*(.74+.12*Math.sin(g.t*6)),"#5afffa");
        ring(x,y,r*.91,"#ffca6b");
      }
    } else glow(x,y,Math.min(19,r*.21),col);

    c.fillStyle=col;c.fillRect(x-20,y-r-7,40*e.hp/e.max,3);
    const name=e.role==="rival"?e.action:e.boss?"CORE":type.name.toUpperCase();
    if(e.role==="generator"){
      const radius=Math.min(420,r*2.8);
      const dome=c.createRadialGradient(x,y,0,x,y,radius);
      dome.addColorStop(0,"#72fced08");dome.addColorStop(.89,"#26d9cb26");dome.addColorStop(1,"#30fcd799");
      c.beginPath();c.arc(x,y,radius,Math.PI,Math.PI*2);c.fillStyle=dome;c.fill();
      for(let i=1;i<=4;i++){
        c.beginPath();c.ellipse(x,y,radius*i/4,radius,0,Math.PI,Math.PI*2);c.strokeStyle="#84fff890";c.stroke();
      }
    }
    tag((e.protect||e.ward?"SHIELDED":name)+" "+Math.round(d)+"m",x,y+r+14,col);
    if(g.contact===e&&e.action&&w>600)label((e.weak?"WEAK POINT":e.armour>0?"ARMOUR "+e.armour:e.action).toUpperCase(),x,y-r-12,11,"#fff");
  }
  ballistics(c,g,w,h,project,{line,glow,ring});
  if(g.hit){c.fillStyle=`rgba(255,30,50,${g.hit})`;c.fillRect(0,0,w,h);}
  panel(c,g,w,h,{line,ring});
  c.save();c.shadowColor="#001822";c.shadowBlur=4;c.lineWidth=1.4;
  c.translate(cx,cy);c.rotate(g.bank);
  for(let a=-10;!g.chase && !looking && a<=10;a++) {
    const y=(g.pitch-(g.rotor?.11:0)+a*.16)*Math.max(.59*w,.69*h);
    if(Math.abs(y)>h*.2) continue;
    for(const s of [-1,1])line([[s*38*unit,y],[s*68*unit,y],[s*68*unit,y+4]],"#c7fff6ad",1.3);
  }
  c.restore();c.lineWidth=1.6;
  c.shadowColor="#06131a";c.shadowBlur=5;
  if(looking){
    const radius=17*unit;
    for(const s of [-1,1])line([[cx+s*radius*.55,cy-radius],[cx+s*radius,cy-radius],[cx+s*radius,cy+radius],[cx+s*radius*.55,cy+radius]],amber,1.5);
    label(sight?sight.name+" · "+Math.round(sight.range)+" m":"LOOK · RELEASE TO CENTRE",cx,cy+radius+15,12,amber);
  }
  if(depth>0){
    c.save();c.translate(aimX-cx,aimY-cy);
    ring(cx,cy,13*unit,tint);ring(cx,cy,2,tint,true);
    line([[cx-26,cy],[cx-9,cy],[cx,cy+5],[cx+9,cy],[cx+26,cy]],tint,1.6);
    c.restore();
  }
  const heading=((Math.round(g.heading*180/Math.PI)%360)+360)%360;
  c.save();
  if(nearCompass&&w>720&&h>450)c.translate(-w*.29,h*.18);
  label(String(heading).padStart(3,"0")+"°",cx,Math.max(65,h*.21),18);
  if(!g.chase&&g.air)label("RA "+Math.round(g.agl*3.281)+" ft   VS "+Math.round(g.vz*196.85)+" fpm"+(g.fuel!=null?"   FUEL "+Math.ceil(g.fuel)+"%":""),cx,h*.69,11);
  if(g.air) label(`P ${Math.round(g.pitch*57.296)}°   R ${Math.round(g.bank*57.296)}°`,cx,Math.max(52,h*.16),12);
  for(let i=-8;i<=8;i++) {
    const x=cx+(i-(heading%5)/5)*13*unit;
    if(i&&!(i%4)&&w>600&&h>430)label(((heading-heading%5+5*i+360)%360)+"",x,h*.22+22,10);
    line([[x,h*.22],[x,h*.22+(i%4?4:9)]],tint);
  }
  c.restore();
  for(const side of [-1,1]){
    const x=cx+side*w*(w<560?.285:.345);
    c.fillStyle="#092635b8";c.fillRect(x-40*unit,cy-24*unit,80*unit,48*unit);
    label(side<0?"KTS":"FT AGL",x,cy-8*unit,11);
    label(Math.round(side<0?(g.rotor?Math.hypot(g.speed,g.side):g.speed)*1.944:Math.max(0,g.agl||0)*3.281),x,cy+14*unit,21);
  }
  c.shadowBlur=0;
  const y=h*(.896-(g.hudOffset||0)),R=Math.min(w*.089,h*.086);
  // Heading-up scope. The turquoise line marks the departure runway.
  ring(cx,y,R+5,"#4a5e68",true);ring(cx,y,R+3,"#041720",true);
  ring(cx,y,R*.55,"#29505b");ring(cx,y,R,"#347077");
  const range=g.mode==="free"?Math.max(2800,Math.hypot(g.x,g.y)*1.24):(g.rotor?5500:11500)*(g.shortRadar?.5:1)*(g.modules?.includes("radar")?1.4:1);
  const scope=p=>{
    const a=Math.atan2(p.x-g.x,p.y-g.y)-g.heading;
    const d=Math.min(.96,Math.hypot(p.x-g.x,p.y-g.y)/range)*R;
    return [cx+d*Math.sin(a),y-d*Math.cos(a)];
  };
  for(const r of g.field)line([scope(r),scope(r.point(r.len,0))],tint,2);
  for(const e of g.foes) {
    if(e.stealth||g.shortRadar&&distance(g,e)>range||g.jammed&&e.role!=="jammer"&&distance(g,e)>480)continue;
    const [x,y]=scope(e),color=species[e.role].color;
    if(e.boss)ring(x,y,4.5,e.shield?"#c490ff":amber,true);
    else if(e.ground){c.fillStyle=color;c.fillRect(x-3,y-3,6,6);}
    else line([[x,y-4],[x-4,y+3],[x+4,y+3]],color,1,true);
    if(e===g.contact)ring(x,y,6.5,"#fff");
    if(!e.ground&&Math.abs(e.z-g.z)>40){
      const dir=e.z>g.z?-1:1;
      line([[x-3,y+dir*6],[x,y+dir*9],[x+3,y+dir*6]],color,1.5);
    }
  }
  for(const [index,b] of (g.bases||[]).entries()){
    const [x,y]=scope(b),[px,py,z]=project({...b,z:g.terrain.height(b.x,b.y)+78});
    const color=index?"#ff9d86":"#86d7ff";
    ring(x,y,5,color,true);
    if(z>5)tag((index===g.id%2?"DEFEND ":"ATTACK ")+b.hp+"%",px,py,color);
  }
  if(g.mark){
    const [a,b]=scope(g.mark),[px,py,d]=project(g.mark);
    line([[a,b-5],[a+5,b],[a,b+5],[a-5,b],[a,b-5]],amber,2);
    if(d>3&&px>20&&px<w-20&&py>50&&py<h*.8){
      line([[px,py-10],[px+10,py],[px,py+10],[px-10,py],[px,py-10]],amber,2);
      tag((g.asset?g.mark.by:"WP")+" "+Math.round(distance(g.mark,g))+" m",px,py+25,amber);
    }
  }
  let row=0;
  for(const mate of g.partners||[]){
    const color=g.teams?(mate.id%2?"#ff947c":"#7acaff"):(g.arena?["#ff8692","#ffb06d","#ec93ec"]:["#68d7ff","#a5f6a5","#edd0ff"])[row++];
    if(g.teams)row++;
    const [a,b]=scope(mate);
    ring(a,b,5,color,true);ring(a,b,7,"#12374e");
    const [px,py,d,f]=project(mate);
    const range=distance(mate,g);
    const name=(g.teams?(mate.id%2===g.id%2?"ALLY ":"FOE "):"")+(mate.callsign||"ALLY");
    const delta=Math.atan2(mate.x-g.x,mate.y-g.y)-g.heading;
    const bearing=Math.round(Math.atan2(Math.sin(delta),Math.cos(delta))*57.296);
    const cue=Math.abs(bearing)<5?"↑":(bearing<0?"L":"R")+Math.abs(bearing)+"°";
    const dist=range<1000?Math.round(range)+"m":(range/1000).toFixed(1)+"km";
    const caption=name+" "+(w<560&&!mate.down?cue+" "+dist:mate.down?(g.arena?"DOWN":"SOS "+cue+" "+dist):cue+" "+dist+" "+mate.hp+"HP"+(mate.mode==="free"?"":" "+mate.ammo+"M"));
    const seen=row===1&&!mate.down&&d>6&&px>75&&px<w-75&&py>65&&py<h*(g.chase?.8:.56)&&Math.abs(px-cx)>w*.1;
    const xx=seen?px:Math.min(w*.8,w-84*unit),yy=seen?Math.max(72,py-Math.min(h*.26,6*f/d)-14):Math.max(g.chase?120:92,h*(w<560?.17:.31))+(row-1)*17*unit;
    c.fillStyle="#06253ae3";c.fillRect(xx-82*unit,yy-13*unit,164*unit,19*unit);
    label(caption,xx,yy,Math.min(11,250/caption.length),color);
    if(seen)line([[px-6,yy+9],[px,yy+14],[px+6,yy+9]],color,2);
    if(mate.flash>0&&d>5)glow(px,py,Math.min(34,3*f/d),"#ffb63a");
  }
  const recovery=(g.partners||[]).find(p=>p.rescueTime>0);
  const msg=g.hint||g.assist&&"FORMATION ASSIST · steer to release"||g.damageMode&&g.damageMode+" DAMAGED · RTB"||(g.service?"SERVICE   "+Math.ceil(4-g.service)+"s":g.serviced>g.t?"REPAIRED  ·  REARMED":recovery?"RESCUING "+recovery.callsign:
    g.radio?.until>g.t?g.radio.text:g.message?.until>g.t?g.message.text:g.teams?(g.id%2?"RED":"BLUE")+" · "+g.kills+" kills":g.arena?"KILLS "+g.kills+"  /  3":
    g.ai?g.ai.callsign+"  ·  "+g.orderMode:g.partners?.length?"RESERVES "+g.reserves+"  /  "+g.kills+" KILLS":"");
  if(msg){
    const offset=g.chase?.79:.822,wide=Math.max(123,msg.length*3.7)*unit;
    c.fillStyle="#031629df";c.fillRect(cx-wide,h*offset-14*unit,wide*2,19*unit);
    label(msg,cx,h*offset,Math.min(12,w*.83/unit/msg.length*1.5),tint);
  }
  if((g.cell||["rescue","arrow","one"].includes(g.operation))&&g.beacon){
    const [px,py,d]=project(g.beacon);
    ring(...scope(g.beacon),6,"#afffec");
    if(d>2){glow(px,py,18,"#39ffae");label((g.cell?"OBJECTIVE ":"RESCUE ")+Math.round(distance(g,g.beacon))+"m",px,py-20,13);}
  }
  if(g.gates&&g.contact){
    const [x,y]=scope(g.contact);
    ring(x,y,6.5,tint);ring(x,y,3,amber,true);
    const [a,b,d,f]=project(g.contact);
    if(d>2)label("GATE "+((g.operation==="trail"?g.stats.gates:g.lap)+1),a,b-g.contact.radius*f/d-7,13,tint);
  }
  if(g.contact && (g.gates||g.contact===g.beacon||g.foes.includes(g.contact))){
    const e=g.contact,d=distance(g,e);
    const delta=Math.atan2(e.x-g.x,e.y-g.y)-g.heading;
    const deg=Math.round(Math.atan2(Math.sin(delta),Math.cos(delta))*57.296);
    const cue=Math.abs(deg)<4?"AHEAD":(deg>0?"R ":"L ")+Math.abs(deg)+"°";
    const height=Math.round((e.z-g.z)*3.281);
    const target=e.role==="rival"?e.action:e===g.beacon?(g.cell?"OBJECTIVE":"RESCUE"):g.gates?(height>0?"+":"")+height+"ft":e.boss?"CORE":species[e.role].name.split(" ").pop().toUpperCase();
    const xx=g.chase&&w>560?w*.18:cx;
    const yy=g.chase?(w>560?Math.max(g.partners?.length?98:58,h*.18):h*.33):h*.62;
    c.fillStyle="#001425bb";c.fillRect(xx-123*unit,yy,246*unit,23*unit);
    const alt=e.ground||g.gates?"":"  "+(height>0?"+":"")+height+"ft";
    const track=`${target}  ${cue}  ${d<1000?Math.round(d)+"m":(d/1000).toFixed(1)+" km"}${alt}`;
    label(track,xx,yy+16*unit,Math.min(14,372/track.length),amber);
  }
  line([[cx,y-6],[cx+4,y+5],[cx,y+3],[cx-4,y+5]],"#fff",1,true);
  if(g.chase||w<580||h<315)for(const sign of [-1,1]){
    const x=cx+sign*w*(w<520?.193:.235),value=sign<0?g.power:g.mode==="free"?clamp(.5+g.vz/60,0,1):g.hp/(g.maxHull||100);
    label(sign<0?(g.rotor?"COL ":"PWR ")+Math.round(g.power*100)+"%":g.mode==="free"?Math.round(g.vz*197)+" FPM":"HULL "+g.hp,x,y,14);
    for(let i=0;i<16;i++){
      c.fillStyle=i/16<value?(sign===1&&g.hp<30?red:tint):"#23404d";
      c.fillRect(x+(i-8)*w*.009,y+6,w*.007,h*.018);
    }
  }
  if(g.base.hp<100||g.foes.some(e=>e.role==="bomber")){
    const [a,b]=scope(g.base);
    ring(a,b,5,amber);
    label("BASE "+Math.ceil(g.base.hp)+"%",cx,h*.38,13,amber);
  }
  const pulse=g.carrier?.pulseTarget;
  const hazard=pulse&&!pulse.fired&&Math.hypot(g.x-pulse.x,g.y-pulse.y,g.z-pulse.z)<pulse.radius;
  const goal=objective(g);
  if(g.air&&goal&&!g.result&&!g.hint){
    const y=w<560?h*.37:Math.max(61,h*.09);
    const clock=g.deadline==null||g.escape?"":"  ·  "+Math.max(0,Math.ceil(g.deadline))+"s";
    const tx=w>=560&&h<550?w*.31:cx;
    c.fillStyle="#071628bd";c.fillRect(tx-113*unit,y-14*unit,226*unit,21*unit);
    label(goal+clock,tx,y,13,g.deadline!=null&&g.deadline<20?red:tint);
  }
  const terrainAlert=g.air&&g.agl<Math.max(18,-g.vz*3.4)&&g.vz< -4&&!g.rotor;
  const warning=g.takeoff?"AUTO TAKEOFF · STEER TO CANCEL":terrainAlert?"TERRAIN · PULL UP":g.fuel!=null&&g.fuel<15?"LOW FUEL · RTB":g.autorotate?"AUTOROTATE · B TO FLARE":g.spin>.25?"SPIN · LEVEL + POWER":g.stress>.4?"UNLOAD · HIGH G":g.ecm>g.t?"JAMMER ACTIVE":g.result?g.result:g.arena&&g.air&&g.agl<12?"CLIMB TO ENGAGE":g.down?"SPECTATOR":g.escape?"FLY CLEAR":["rescue","arrow","one"].includes(g.operation)&&g.stage===2?"HOVER AT BEACON":hazard?"MOVE · PULSE "+pulse.left.toFixed(1):g.alert?"MSL "+String(Math.round(Math.atan2(g.alert.x-g.x,g.alert.y-g.y)*6/Math.PI-g.heading*6/Math.PI+24)%12||12)+" O'CLOCK · "+(g.flareWait?"BREAK":"F FLARE"):g.jammed?"JAMMED · FIND TRANSMITTER":
    g.t-g.flareAt<1.15?"FLARES AWAY":g.lock?.protect?"SHIELD · HIT GENERATOR":g.stall?"STALL · ADD POWER":g.agl<45&&g.vz< -1&&g.gear<.98?"LOWER GEAR":
    g.afterburner?"AFTERBURNER":g.airbrake?"AIRBRAKE":Math.max(Math.abs(g.x),Math.abs(g.y))>23500?"TURN BACK · MAP EDGE":
    !g.air?(g.rotor?"COLLECTIVE ABOVE 54%":g.speed>=g.rotate?"PULL UP TO ROTATE":"ROTATE AT "+Math.ceil(g.rotate*1.944)+" KT"):
    !g.rotor&&g.speed<g.rotate*.9?"LOW SPEED":g.rotor&&g.power>.54&&g.agl<12?"VERTICAL LIFT":g.mode==="free"?"":g.cell&&g.beacon&&!g.lock?(g.phase||"FOLLOW THE MARKER"):g.lock?(g.lock.ground!==g.rotor&&!g.lock.boss?"GUNS ONLY":g.acquired>=.45?(g.lock.boss?"CORE LOCK":g.rotor?"GROUND LOCK":"AIR LOCK"):"ACQUIRING"):!g.foes.length?"SECTOR CLEAR":(g.operation==="eye"||g.fortress)&&g.stage?g.phase:g.operation==="final"&&g.stage<4?g.phase:g.wave===4?(Math.hypot(g.x-g.carrier.x,g.y-g.carrier.y)>1120?"ENTER THE STORM":
        coreVisible(g,g.carrier)?"AIM UP AT VENT":"DESCEND BELOW SHIP"):g.contact&&distance(g,g.contact)>(g.rotor?850:1600)?"FLY TO CONTACT":g.contact?.occluded?"CLIMB · MASKED":g.rotor?"TRACK GROUND UNIT":"TRACK AIRCRAFT";
  if(g.mode!=="free"){
    const y=g.chase&&w>560?Math.max(101,h*.18+15):h*(g.chase?.278:.31);
    const tx=g.chase&&w>560?Math.min(w-136*unit,w*.82):cx;
    const text=g.reload?"RELOAD "+g.reload.toFixed(1)+"s":"MSL "+g.ammo+"/6";
    c.fillStyle="#071628ba";c.fillRect(tx-134*unit,y-15*unit,268*unit,23*unit);
    label("HP "+g.hp,tx+95*unit,y,12,g.hp<30?red:tint);
    label(g.gunWait?"COOL "+g.gunWait.toFixed(1)+"s":"GUN "+Math.min(100,Math.round(g.gunHeat*25))+"%",tx-78*unit,y,13,g.gunWait?red:tint);
    label(text,tx+15*unit,y,13,g.reload?amber:g.acquired>=.45?tint:"#fff");
  }
  if(g.operation==="final"&&g.escape&&g.carrier){
    const k=1-g.escape/(g.rotor?38:20);
    c.save();c.strokeStyle="#ff973a";c.lineWidth=12;c.globalAlpha=.35+.2*Math.sin(g.t*7);
    c.strokeRect(0,0,w,h);c.restore();
    label("BLAST FRONT   "+Math.max(0,Math.ceil(1550-Math.hypot(g.x-g.carrier.x,g.y-g.carrier.y)))+" m TO SAFETY",cx,h*.57,14,amber);
    const [x,y,d,f]=project(g.carrier);
    if(d>2){glow(x,y,clamp((80+k*900)*f/d,28,2*w),"#ff9544");ring(x,y,clamp((180+k*1550)*f/d,22,w*2),amber);}
  }
  if(!g.chase && w>=580 && h>=315){
    c.shadowColor="#001522";c.shadowBlur=4;
    const v=g.mode==="free"?Math.round(g.vz*197)+" FPM":g.hp+" HP";
    label((g.rotor?"COL ":"THR ")+Math.round(g.power*100)+"%",cx-w*.23,h*.784,11);
    label(v,cx+w*.23,h*.784,11);
    c.shadowBlur=0;
  }
  if(warning&&!(g.air&&warning===goal&&!g.hint&&!g.result)){
    const wx=g.chase&&w>560?w*.18:cx;
    const wy=g.chase?(w>560?Math.max(g.partners?.length?98:58,h*.18)+25*unit:h*.718):h*.698;
    c.fillStyle="#071628b3";c.fillRect(wx-107*unit,wy,214*unit,27*unit);
    label(warning,wx,wy+18*unit,14,g.alert||hazard?red:amber);
  }
}

const modes=[
  ["free","Free flight","Explore, then return to the runway."],
  ["intercept","Jet interceptor","Dogfight with alien scouts."],
  ["strike","Attack helicopter","Hunt mobile alien ground units."]
];

export function openFlight(card) {
  if(!card.isConnected||card.shadowRoot.querySelector("dialog[open]"))return;
  let field=airfield(card),icao=card.icao;
  const dlg=document.createElement("dialog");
  dlg.className="flight-game";dlg.setAttribute("aria-label","SKYSHIELD ZA · Flight arcade");
  dlg.innerHTML=`<style>
  dialog.flight-game{background:#07121f;color:#e5f7ff;width:100dvw;height:100dvh;max-width:none;max-height:none;padding:0;border:none;overflow:hidden;margin:0;font:15px system-ui;box-sizing:border-box}
  .flight-game *{box-sizing:border-box}
  .flight-game canvas,.flight-game section{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .flight-game section{pointer-events:auto;overflow:auto;display:flex;background:linear-gradient(105deg,#021122ef,#0e2436ac 67%,#12294050);padding:55px 4vw 22px}
  .flight-game [hidden]{display:none!important}
  .flight-game article{width:min(100%,780px);margin:auto;display:grid;gap:14px}
  .flight-game h2{font-size:clamp(28px,6vw,59px);line-height:1;margin:0;letter-spacing:-.04em;color:white}
  .flight-game header,.flight-game footer{position:absolute;left:0;right:0;display:flex;align-items:center;gap:6px;padding:8px;z-index:1}
  .flight-game header{top:0;background:linear-gradient(#031226ea,#03122600)!important}
  .flight-game footer{bottom:0;pointer-events:none;justify-content:space-between}
  .flight-game footer div{display:flex;gap:4px}
  .flight-game button,.flight-game select{pointer-events:auto;background:#10283def;color:#fff;border:1px solid #9fd8f84a;border-radius:9px;font:600 14px system-ui;min-height:38px;padding:7px 12px;cursor:pointer;touch-action:none;user-select:none;margin:0}
  .flight-game header button{font-size:12px;padding:6px}
  .flight-game button:is(:active,[aria-pressed=true],.launch){background:#8bfadd;color:#072633;border-color:white}
  .flight-game button:disabled{opacity:.6}
  .flight-game button:hover{border-color:#8bfadd}
  .flight-game output{flex:1;font:700 clamp(10px,1.5vw,15px) monospace;text-shadow:1px 1px 3px #031322}
  .flight-game nav,.flight-game aside{border:none;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
  .flight-game nav button{text-transform:none;font-size:16px;text-align:left;padding:15px;line-height:1.35;white-space:normal}
  .flight-game small{display:block;font-size:13px;font-weight:400;margin-top:5px;color:inherit}
  .flight-game aside{grid-template-columns:minmax(0,1fr) auto;align-items:end}
  .flight-game select{display:block;max-width:100%;width:100%;margin-top:6px}
  .flight-game label{min-width:0;font-size:13px}
  .flight-game .model-thumb{width:156px;height:52px;display:inline-block;vertical-align:middle;margin-right:16px}
  .flight-game .training{line-height:1.55;color:#d6eaf8}
  .flight-game footer button{background:#06172ca8;padding:7px;min-width:44px;min-height:44px}
  .flight-game .launch{font-size:17px;padding:12px}
  .flight-game .callout{letter-spacing:.15em;color:#8bfadd;font-weight:700;font-size:13px}
  @media(max-width:650px){.flight-game nav{grid-template-columns:1fr}.flight-game nav button{padding:9px}.flight-game article{gap:9px}.flight-game footer{bottom:14%;flex-wrap:wrap;gap:8px}.flight-game footer button{min-width:35px;padding:5px;font-size:12px}.flight-game .model-thumb{width:98px}.flight-game nav small{margin-top:1px}}
  .flight-game footer{bottom:0;inset:0;display:block;padding:0;--size:clamp(86px,22vmin,136px);z-index:auto}
  .flight-game footer>*{position:absolute;touch-action:none;pointer-events:auto;user-select:none;-webkit-user-select:none}
  .flight-game .slider{left:max(14px,env(safe-area-inset-left));bottom:14%;height:clamp(108px,28vh,220px);width:44px;background:#041b2f99;box-shadow:inset 0 0 0 1px #d1fcff75;border-radius:22px;flex-direction:column;align-items:center;justify-content:space-between;padding:5px;color:#f1ffff;font:12px monospace;cursor:ns-resize}
  .flight-game .slider i{position:absolute;width:40px;height:16px;border-radius:7px;background:#9bffde;border:2px solid #19465e;bottom:0}
  .flight-game .stick{right:max(12px,env(safe-area-inset-right));bottom:6%;width:var(--size);height:var(--size);border-radius:50%;background:radial-gradient(circle,#0f243878,#09233655);box-shadow:inset 0 0 0 2px #e0fff894;align-items:center;justify-content:center;cursor:grab}
  .flight-game .stick i{width:36%;height:36%;background:#b5fff1a6;border:2px solid white;border-radius:50%}
  .flight-game .trim{bottom:1.3%;right:1%;gap:2px}
  .flight-game .trim button{font-size:12px;min-width:31px;min-height:31px;padding:5px 7px}
  .flight-game .stick{bottom:max(46px,10%)}
  .flight-game .slider.rotor:before{content:"";position:absolute;top:46%;height:8%;left:0;right:0;background:#e9cc5d85}
  .flight-game .brake{bottom:4%;left:max(10px,env(safe-area-inset-left))}
  .flight-game .fire{bottom:16%;left:calc(max(10px,env(safe-area-inset-left)) + 58px);border:2px solid #ffbc9d;color:#fff;background:#932540ad;height:58px;min-width:58px;border-radius:50%}
  .flight-game .missile{bottom:calc(16% + 66px);left:calc(max(10px,env(safe-area-inset-left)) + 56px);border:2px solid #ffe9a7;color:white;background:#4e3623cc;height:50px;min-width:62px;border-radius:16px}
  .flight-game .missile.ready{color:#052316;background:#8bfadd}
  @media(max-width:520px){.flight-game .missile,.flight-game .fire{left:60px;font-size:11px;min-width:49px;height:45px}.flight-game .missile{bottom:calc(16% + 49px)}}
  .flight-game header,.flight-game article{text-align:left}
  .flight-game .preview{font-size:14px}
  .flight-game .training{font-size:14px}
  .flight-game header{padding:max(7px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left))}
  .flight-game .pad{position:absolute;inset:0;touch-action:none;user-select:none;cursor:crosshair}
  .flight-game .paused{position:absolute;inset:0;background:#02142480;display:grid;place-content:center;font-weight:700;font-size:24px;pointer-events:none}
  .flight-game .pad,.flight-game footer{-webkit-touch-callout:none}
  @media(max-width:500px){.flight-game header button{font-size:11px;min-height:36px;padding:4px}.flight-game .stick{bottom:14%}.flight-game .fire{bottom:16%}}
  /* Hangar and live controls are scoped to this dialog. */
  .flight-game section{background:linear-gradient(90deg,#03101bf7 1%,#03101be8 27%,#051420ab 42%,#05152308 68%);padding:52px 4.4vw 22px;display:block}
  .flight-game article{position:relative;width:min(510px,44vw);margin:clamp(0px,calc(48vh - 340px),110px) auto 0 0;gap:13px}
  .flight-game .orbit{position:absolute;inset:50px 0 0 50%;cursor:grab;touch-action:none}
  .flight-game .orbit:active{cursor:grabbing}
  .flight-game .badge{font:700 11px monospace;color:#85f8cf;letter-spacing:.15em}
  .flight-game h2{font:italic 950 clamp(34px,4.7vw,60px)/.96 system-ui;letter-spacing:-.065em}
  .flight-game h2 em{color:#ffb362}
  .flight-game .callout{font:600 13px system-ui;letter-spacing:0;text-transform:none;color:#f5fdff}
  .flight-game .callout select{display:block!important;width:100%!important}
  .flight-game label,.flight-game .callout label,.flight-game summary{color:#c4d8e2;font:600 12px system-ui}
  .flight-game select{background:#102030ce;border-color:#8db5c755}
  .flight-game nav{gap:6px}
  .flight-game nav button{font-size:13px;min-height:55px;padding:7px 9px;line-height:1.2}
  .flight-game nav small{display:none}
  .flight-game nav button:before{display:block;font:600 10px monospace;opacity:.65;margin-bottom:5px}
  .flight-game nav button:nth-child(1):before{content:"01  /  EXPLORE"}
  .flight-game nav button:nth-child(2):before{content:"02  /  AIR"}
  .flight-game nav button:nth-child(3):before{content:"03  /  GROUND"}
  .flight-game .configuration{display:grid;gap:7px;grid-template-columns:repeat(3,minmax(0,1fr))}
  .flight-game .configuration select{font-size:13px;padding-left:7px;padding-right:3px}
  .flight-game .preview{font:600 13px monospace;color:#ffce8a}
  .flight-game .tuning{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .flight-game .tuning label:first-child{flex:1}
  .flight-game .amount{color:#86f9d0}
  .flight-game input{accent-color:#80eec9;vertical-align:middle}
  .flight-game input[type=range]{width:100%;margin:2px 0;display:block}
  .flight-game input[type=checkbox]{width:17px;height:17px;margin:0 7px 0 0}
  .flight-game .systems{right:max(10px,env(safe-area-inset-right));bottom:calc(max(46px,10%) + var(--size) + 10px)}
  .flight-game .systems button{font-size:12px;min-height:38px}
  .flight-game .systems .flare{color:#ffd18d}
  .flight-game .stick.rotor:before{content:"← PAN →";position:absolute;top:9%;color:#efffff;text-shadow:0 1px 3px #031426;font:700 10px monospace}
  .flight-game .brief{font-size:13px;line-height:1.35;color:#a6f7e0}
  @media(max-width:500px){.flight-game .systems{bottom:calc(14% + var(--size) + 9px)}}
  .flight-game article:has(.report:not([hidden])) h2{font-size:clamp(24px,3vw,36px)}
  .flight-game article:has(.report:not([hidden])){margin-top:0;gap:7px}
  .flight-game .report{background:#081b2beb;border-left:3px solid #97ffd7;padding:9px;color:#b8ffe0;font:bold 13px monospace;line-height:1.6}
  .flight-game .record{color:#ffcc80;font:12px monospace}
  .flight-game .audio{display:flex;align-items:center;gap:16px;padding:8px}
  .flight-game .audio label:first-child{flex:1}
  .flight-game .practice{display:flex;align-items:center}
  .flight-game .training{padding:7px 3px;color:#dce8ec;font-size:13px}
  .flight-game summary{cursor:pointer;color:#a8dcf6}
  .flight-game .launch{border:0;font-size:16px;font-weight:740;background:#8af2cb;box-shadow:0 4px 22px #72fcd128}
  .flight-game .boost-jet{left:max(9px,env(safe-area-inset-left));bottom:calc(14% + clamp(108px,28vh,220px) + 6px);color:#ffca85}
  .flight-game footer button:active{background:#70d6c2;color:#0b1827}
  @media(max-height:810px) and (min-width:850px){
    .flight-game article{margin-top:0;gap:8px}
  }
  @media(max-height:720px) and (min-width:850px){
    .flight-game section{padding-top:24px}
    .flight-game article{gap:8px}
    .flight-game header:has(.hangar[hidden]) output{visibility:hidden}
    .flight-game header:has(.hangar[hidden]){pointer-events:none}
  }
  @media(max-width:849px){
    .flight-game section{padding:clamp(150px,42dvh,470px) 12px 24px;background:linear-gradient(#02121e00 25%,#041626dc 44%,#02101afc 60%)}
    .flight-game article{width:min(570px,100%);margin:auto;gap:10px}
    .flight-game .orbit{inset:45px 0 auto 0;height:30dvh}
    .flight-game h2{font-size:clamp(32px,7vw,45px)}
    .flight-game .configuration select,.flight-game nav button{font-size:12px}
    .flight-game .boost-jet{font-size:11px;min-height:32px}
  }
  @media(max-width:520px){
    .flight-game header{flex-wrap:wrap;gap:3px}
    .flight-game header output{flex-basis:100%;text-align:center}
    .flight-game header{justify-content:center}
    .flight-game header button{min-height:31px}
    .flight-game .stick{bottom:6%;right:8px}
    .flight-game .slider{bottom:13%;height:21vh;left:6px}
    .flight-game .boost-jet{bottom:calc(34vh + 6px)}
    .flight-game .brake,.flight-game .trim{bottom:1%}
    .flight-game .fire,.flight-game .missile{left:55px}
    .flight-game .fire{bottom:10%}
    .flight-game .missile{bottom:calc(10% + 50px)}
    .flight-game .configuration select{font-size:11px}
    .flight-game nav{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
    .flight-game nav button{font-size:11px;padding:5px;min-height:46px}
    .flight-game nav button:before{font-size:9px}
    .flight-game article{gap:7px}
    .flight-game section{padding-top:clamp(142px,39dvh,450px)}
    .flight-game .stick{bottom:14%}
    .flight-game .trim{gap:0}
    .flight-game .trim button{min-width:35px;min-height:38px}
    .flight-game .fire{bottom:14%}
    .flight-game .missile{bottom:calc(14% + 49px)}
  }
  .flight-game .roster{flex-basis:100%;color:#8ffad7;font:12px monospace;line-height:1.6;white-space:pre-line}
  .flight-game .mission-row{display:grid;grid-template-columns:minmax(0,1fr) 30%;gap:8px}
  .flight-game .mission-row select{font-size:13px}
  .flight-game .briefing{color:#ffda97;font:12px monospace;line-height:1.5}
  .flight-game .pilot{display:grid;grid-template-columns:1fr 1fr 1.3fr;gap:7px;width:100%}
  .flight-game .pilot input,.flight-game .pilot select{width:100%;height:36px;border-radius:7px;background:#102636;border:1px solid #405f70;color:#fff;padding:6px;font-size:13px}
  .flight-game .pilot label{min-width:0}
  .flight-game .radio{position:absolute;left:9px;top:54px;max-width:135px;background:#071928dd;color:#aaf3ff;font-size:12px;padding:7px;border:1px solid #5793a6;border-radius:8px;z-index:2}
  .flight-game .zoom{position:absolute;right:10px;top:81px;min-height:32px;padding:6px 11px;z-index:2}
  .flight-game .stats{position:absolute;top:54px;right:10px;font:12px monospace;background:#052138bf;color:#92f1ff;padding:4px;pointer-events:none}
  .flight-game .crew{display:flex;align-items:center;gap:6px;padding:6px 0;border-block:1px solid #b9ecff26;flex-wrap:wrap}
  .flight-game .crew button{min-height:34px;font-size:13px;padding:6px 11px}
  .flight-game .crew .invite{width:92px;min-width:0;background:#001725;color:#9ef4ff;border:1px solid #52859a;padding:8px 4px;letter-spacing:2px;text-align:center;text-transform:uppercase;border-radius:7px;font:bold 14px monospace}
  .flight-game .crew b{font:700 12px monospace;color:#9adfff;margin-right:auto}
  .flight-game .crew .room-note{font:13px system-ui;color:#b7eaff;flex:1 0 100%}
  .flight-game .crew .room-note:empty{display:none}
  .flight-game .crew .identity{font:700 17px monospace;letter-spacing:2px;color:#91f5d6}
  .flight-game article{gap:8px}
  @media(max-height:790px) and (min-width:850px){
    .flight-game article{gap:6px}.flight-game h2{font-size:40px}
  }
  @media(max-width:470px){.flight-game .crew button{padding:6px 8px}.flight-game .crew b{font-size:11px}}
  .flight-game .desk{background:linear-gradient(115deg,#0b273aeb,#0a182aed);border:1px solid #86daff33;border-radius:10px;padding:10px 12px}
  .flight-game .desk summary{color:#b6dbed;font:700 12px monospace}
  .flight-game .rank{color:#97fce0;float:right}
  .flight-game .desk p,.flight-game .tips{font:12px/1.48 system-ui;color:#b5d2e4;margin:6px 0}
  .flight-game .desk .awards,.flight-game .pilot-spec{color:#ffd18e}
  .flight-game .desk .configuration{grid-template-columns:1.4fr 1fr 1fr;margin:8px 0}
  .flight-game .desk input[type=range]{width:100%}
  .flight-game .arena{font-size:12px;width:115px;min-height:34px;padding:4px}
  .flight-game .bindings{display:grid;grid-template-columns:1fr 1fr;gap:7px;align-items:end}
  .flight-game .bindings button{font-size:12px}
  .flight-game .radio{margin:0;min-height:32px}
  .flight-game .chart-toggle{position:absolute;top:54px;right:10px;z-index:2;color:#acffdc;font:700 12px monospace;min-height:32px}
  .flight-game .zoom{right:67px;top:54px}
  .flight-game .stats{right:135px;top:58px}
  .flight-game .chart{position:absolute;z-index:5;top:50%;left:50%;transform:translate(-50%,-50%);padding:10px;background:#03101ef5;border:1px solid #66e7cf60;box-shadow:0 10px 45px #001120cc;border-radius:16px;width:min(94vw,76dvh,520px)}
  .flight-game .chart canvas{position:relative;display:block;pointer-events:auto;cursor:crosshair;height:auto;width:100%;touch-action:none}
  .flight-game .chart div{display:flex;align-items:center;justify-content:space-between;gap:7px;font:700 12px monospace;color:#aeeedd}
  .flight-game .chart button{font-size:12px}
  .flight-game .chart .tips{margin:5px 0 0;font-size:11px}
  .flight-game footer.reverse{transform:scaleX(-1)}
  .flight-game footer.reverse>*{transform:scaleX(-1)}
  .flight-game footer{--size:clamp(78px,calc(22vmin * var(--touch,1)),154px)}
  .flight-game footer button{min-height:calc(var(--touch,1) * 40px);font-size:calc(var(--touch,1) * 12px)}
  .flight-game .report{white-space:pre-line}
  .flight-game .report .scores{display:grid;grid-template-columns:minmax(78px,1fr) repeat(4,auto);gap:2px 10px;font:12px/1.6 monospace;color:#def5ff;margin:6px 0}
  .flight-game .scores b{font-size:11px;color:#8fd0ea}
  @media(max-width:540px){.flight-game .radio{max-width:95px}.flight-game .stats{top:90px;right:8px}.flight-game .desk .configuration{grid-template-columns:1fr 1fr}.flight-game .desk .configuration label:first-child{grid-column:span 2}}
  .flight-game.screening> :is(header,section,footer,.stats,.zoom,.radio,.chart-toggle,.chart,.pad,.paused,.wheel,.watch){display:none!important}
  .flight-game .cinema{position:absolute;bottom:max(3%,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(94%,820px);background:#041324e8;border:1px solid #6ae7dd66;padding:10px;border-radius:14px;z-index:9}
  .flight-game :is(.cinema,.library,.profile-actions,.modules){display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}
  .flight-game .cinema .seek{flex:1 0 100%;width:100%;accent-color:#73fcd2;touch-action:none}
  .flight-game :is(.cinema,.library,.profile-actions) :is(button,select){min-height:32px;font-size:12px;max-width:155px;width:auto;padding:4px 8px}
  .flight-game .library{margin:1px 0;justify-content:flex-start}
  .flight-game .library:has(.review[hidden]):not(:has(.films option:nth-child(2))){display:none}
  .flight-game .library:not(:has(.films option:nth-child(2))) :is(.films,.load-film,.delete-film){display:none}
  .flight-game article>.launch{position:sticky;bottom:0;z-index:2;box-shadow:0 5px 16px #0007}
  .flight-game .compare{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;color:#b9dbef;font:12px monospace}
  .flight-game .profile-actions{justify-content:start}
  .flight-game .bench-note{display:block;margin:8px 0}
  .flight-game .budget{color:#88f9d3}
  @media(max-width:560px){.flight-game .orders{left:106px}.flight-game .watch{left:143px}.flight-game .zoom{right:65px}}

  .flight-game article:has(details[open])>.launch{position:static}
  .flight-game :is(.library,.profile-actions) button:disabled{opacity:.5}
  @media(max-width:540px){
    .flight-game .cinema{gap:4px;padding:6px}
    .flight-game .cinema :is(button,select){font-size:11px;padding:3px;max-width:97px}
    .flight-game .wheel{width:min(91vw,88vh)}
    .flight-game .wheel button{font-size:10px;min-width:0;line-height:1.2}
  }
  .flight-game .time,.flight-game .film-note,.flight-game .bench-note{font:12px monospace;color:#88f9d3}
  .flight-game .briefing svg{width:108px;height:48px;float:left;margin:0 12px 3px 0}
  .flight-game .briefing{min-height:52px;overflow:auto}
  .flight-game .route{stroke-dasharray:5 3;animation:flypath 1s linear infinite}
  @keyframes flypath{to{stroke-dashoffset:-16}}
  .flight-game .meter{height:6px;background:#214357;display:block;border-radius:4px;margin:4px 0}
  .flight-game .meter span{height:100%;display:block;background:linear-gradient(90deg,#3389c2,#6bf9ce);border-radius:4px}
  .flight-game .modules label{font-size:12px}
  .flight-game .orders,.flight-game .watch{position:absolute;z-index:3;left:min(150px,28vw);top:54px;font-size:12px;min-height:32px;padding:6px 9px}
  .flight-game .watch{left:min(191px,39vw)}
  .flight-game .wheel{position:absolute;top:50%;left:50%;width:min(82vw,88vh,365px);aspect-ratio:1;transform:translate(-50%,-50%);border:1px solid #75ffe1;border-radius:50%;background:radial-gradient(#071b28c9 40%,#183e50e8);z-index:8}
  .flight-game .wheel button{position:absolute;transform:translate(-50%,-50%);font:700 clamp(10px,2.5vmin,13px) system-ui;width:28%;padding:3px;min-height:38px}
  .flight-game .mini-aircraft{display:inline-block;width:48px;height:45px;margin:4px 14px;clip-path:polygon(50% 0,60% 28%,98% 70%,64% 61%,78% 95%,50% 80%,24% 95%,36% 61%,2% 70%,40% 28%);animation:spin-plane 7s linear infinite}
  .flight-game .mini-rotor{clip-path:polygon(40% 9%,50% 1%,60% 9%,63% 32%,99% 35%,99% 41%,63% 43%,54% 57%,53% 85%,68% 89%,68% 97%,32% 97%,32% 89%,47% 85%,46% 57%,37% 43%,1% 41%,1% 35%,37% 32%)}
  @keyframes spin-plane{to{transform:rotate(360deg)}}
  .flight-game .drone-pad{display:none;position:absolute;inset:0;z-index:5;touch-action:none;cursor:move}
  .flight-game.screening .drone-pad{display:block}
  .flight-game .cinema{border-radius:12px;padding:12px 15px;box-shadow:0 8px 50px #00132688;bottom:max(14px,env(safe-area-inset-bottom));gap:8px;max-height:88dvh;overflow:auto}
  .flight-game .cinema b{font:800 12px monospace;letter-spacing:.15em;color:#ffa965;margin-right:auto}
  .flight-game .cinema .time{color:#efffff}
  .flight-game .cinema .ticks{width:100%;height:6px;position:relative;margin:0 7px -9px;pointer-events:none}
  .flight-game .ticks i{position:absolute;width:2px;height:6px;background:#91d9ff}
  .flight-game .ticks i:is([data-type=kill],[data-type=scene]){background:#ffae62;height:9px}
  .flight-game .cinema .playback,.flight-game .short[aria-pressed=true]{background:#83f3cd;color:#09231e;min-width:67px}
  .flight-game .cinema .seek{margin:0;cursor:pointer}
  .flight-game .cinema.minimal{background:none;border:none;box-shadow:none;justify-content:flex-end;opacity:.42}
  .flight-game .cinema.minimal:hover{opacity:1}
  .flight-game .cinema.minimal>:not(.hide-ui),.flight-game .cinema:not(:has(.angle option:last-child:checked)) .drone-box{display:none}
  .flight-game .cinema.minimal .hide-ui{font-size:0}
  .flight-game .cinema.minimal .hide-ui:after{content:"Show controls";font-size:12px}
  .flight-game .library:has(.review[hidden]) .reel{display:none}
  .flight-game .library .reel{background:#ffb067;color:#1a2531}
  @media(max-width:540px){.flight-game .cinema{gap:4px;padding:7px}.flight-game .cinema b{font-size:10px}.flight-game .cinema .time{font-size:10px}}
  .flight-game .equipment{display:flex;gap:4px;position:absolute;right:10px;top:94px;z-index:2}
  .flight-game .equipment button{font:700 11px monospace;min-height:31px;padding:4px;color:#ffdd9c}
  .flight-game .tail{width:100%;background:#0b1d2b;color:#abfbea;border:1px solid #688291;border-radius:8px;padding:8px;text-transform:uppercase}
  .flight-game .chart>div{flex-wrap:wrap;gap:3px}
  .flight-game .chart button{padding:4px 7px;font-size:11px;min-height:29px}
  .flight-game .chart{max-height:98dvh;overflow:auto}
  .flight-game .chart canvas{height:auto;max-width:min(100%,calc(94dvh - 120px));margin:auto}
  .flight-game .scores{grid-template-columns:minmax(56px,1fr) repeat(5,auto)!important}
  .flight-game .squad-stats,.flight-game .mastery{font:12px monospace;color:#a8f8dc}
  .flight-game.screening .equipment{display:none}
  @media(max-width:540px){.flight-game .equipment{top:auto;right:8px;bottom:42%;flex-direction:column}.flight-game .equipment button{font-size:10px}}
  .flight-game .squad-models{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:5px}
  .flight-game .squad-models canvas{position:static;width:100%;height:auto;aspect-ratio:206/132;border:1px solid #376078;border-radius:8px;background:radial-gradient(#20485a,#041623)}
  .flight-game .poll{display:flex;gap:4px;align-items:center;flex-wrap:wrap;flex-basis:100%}
  .flight-game .poll :is(button,select){min-height:30px;font-size:11px;padding:5px;width:auto}
  .flight-game .tally,.flight-game .latency{font:11px monospace;color:#94f3d3}
  .flight-game .countdown{position:absolute;inset:0;display:grid;place-content:center;background:#04172c99;font:italic 950 15vh system-ui;z-index:15;color:#89ffde}
  .flight-game .edit,.flight-game .archive{font:600 13px system-ui;color:#82f6dc;cursor:pointer}
  .flight-game :is(.edit,.archive)[open]{width:100%;line-height:2}
  .flight-game :is(.edit,.archive) small{display:block;color:#bfd5ea}
  .flight-game .edit input{width:85px;vertical-align:middle}
  .flight-game .archive input{padding:6px;border-radius:7px}
  .flight-game .library:has(.review[hidden]) .movie-last{display:none}
  .flight-game .movie-last{background:#95ffe2;color:#072533}
  .flight-game .stats{white-space:pre;line-height:1.4}
  .flight-game .reset-layout,.flight-game .lift-off{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);z-index:3;background:#8bfadd;color:#072633}
  .flight-game .arrange>*{outline:1px dashed #ffe09e}
  .flight-game.screening :is(.reset-layout,.lift-off){display:none}
  .flight-game .phone-guide{display:none}
  @media(pointer:coarse),(max-width:850px){
    .flight-game .phone-guide{display:block;color:#a2ffe2;font-size:13px}
    .flight-game header{gap:3px;justify-content:flex-end}
    .flight-game header button{min-height:36px;padding:4px;font-size:11px}
    .flight-game header output{overflow:hidden;white-space:nowrap;flex:1;min-width:0;text-overflow:ellipsis}
    .flight-game article .launch{position:sticky;bottom:0;box-shadow:0 -5px 20px #03132380}
    .flight-game .cinema{max-height:54dvh;gap:4px;padding:6px}
    .flight-game .cinema :is(button,select){min-height:34px}
    .flight-game .cinema.minimal{max-height:none}
    .flight-game footer .trim button{min-height:38px;min-width:38px}
  }
  @media(max-height:500px) and (orientation:landscape){
    .flight-game footer .slider{left:max(8px,env(safe-area-inset-left));bottom:52px;height:30vh;min-height:92px}
    .flight-game footer .boost-jet{bottom:calc(57px + 30vh)}
    .flight-game footer .stick{bottom:52px;right:max(18px,env(safe-area-inset-right))}
    .flight-game footer .systems{bottom:calc(57px + var(--size))}
    .flight-game footer .fire{left:64px;bottom:53px}
    .flight-game footer .missile{left:64px;bottom:117px}
    .flight-game .equipment{top:51px;right:132px}
    .flight-game .trim{bottom:6px}
    .flight-game .brake{bottom:6px}
    .flight-game .stats{top:90px;right:130px}
    .flight-game .chart{max-height:94vh;overflow:auto}
  }
  @media(max-width:500px){
    .flight-game header{padding-inline:3px}
    .flight-game header output{display:none}
    .flight-game header button{flex:1;min-width:0;font-size:10px;padding:3px}
    .flight-game .slider{height:24vh;bottom:11%}
    .flight-game .boost-jet{bottom:36%}
    .flight-game .equipment{bottom:43%}
    .flight-game .systems{bottom:calc(14% + var(--size) + 15px)}
    .flight-game .trim{bottom:max(4%,env(safe-area-inset-bottom))}
    .flight-game .lift-off{bottom:36%;font-size:12px}
  }
  .flight-game .command{flex-wrap:wrap;margin-block:6px}
  .flight-game .command select{width:auto;font-size:12px;min-height:32px;padding:3px}
  .flight-game .chart{max-height:93dvh;overflow-y:auto}
  .flight-game .chart>div{flex-wrap:wrap}
  .flight-game .pilot .friendly input{width:auto;vertical-align:middle}
  .flight-game .flight12{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .flight-game .flight12 button{background:#0f3545;color:#9fffe0}
  .flight-game .helpers,.flight-game .pause-tools{position:absolute;right:10px;top:49px;max-height:73dvh;overflow:auto;border-radius:13px;padding:9px;display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#031826f5;border:1px solid #6ec9d5;z-index:6}
  .flight-game .pause-tools{top:61%;right:50%;transform:translateX(50%);display:flex;align-items:center;max-width:94vw;min-width:215px;justify-content:center}
  .flight-game .helpers button{min-height:44px;font-size:13px}
  .flight-game.screening :is(.helpers,.pause-tools){display:none}
  .flight-game .tools12{color:#8cfada}
  .flight-game .hint12,.flight-game .save-notice{color:#a0f8df;font:12px system-ui}
  .flight-game .coach12{pointer-events:none;position:absolute;top:28%;left:50%;transform:translateX(-50%);padding:4px 10px;border-radius:12px;background:#061d2ddb;color:#82ffdb;font:700 12px monospace;animation:pulse12 1.6s infinite}
  .flight-game.simple12:has(footer:not(.arrange)) :is(.equipment,.zoom,.boost-jet,.camera,.layout){display:none}
  .flight-game.simple12 footer:not(.arrange) .trim button:first-child,.flight-game.simple12 footer:not(.arrange) .trim button:last-child{display:none}
  .flight-game .crew input.unit12{min-width:6em;max-width:13em;text-transform:none;letter-spacing:normal}
  .flight-game .orbit12 button{min-height:42px;cursor:grab}
  .flight-game .orbit12 input{width:116px;vertical-align:middle}
  @media(max-width:520px){
    .flight-game header:has(.tools12:not([hidden])){flex-wrap:wrap;justify-content:center}
    .flight-game header:has(.tools12:not([hidden])) button{flex:1 1 16%;min-height:36px}
    .flight-game .helpers{top:93px}
    .flight-game header:has(.tools12:not([hidden]))~.stats{top:128px}
  }
  .flight-game canvas.mission13{position:static;width:100%;height:auto;aspect-ratio:52/15;border-radius:12px;border:1px solid #254657}
  .flight-game .float-stick{position:absolute;width:114px;height:114px;pointer-events:none;transform:translate(-50%,-50%);border:2px solid #acffd8aa;background:#06304766;border-radius:50%;z-index:4}
  .flight-game .float-stick i{position:absolute;width:40px;height:40px;left:37px;top:37px;border-radius:50%;border:2px solid #dfefef;background:#afffea70}
  .flight-game .helpers{max-height:calc(100dvh - 76px - env(safe-area-inset-bottom));right:max(8px,env(safe-area-inset-right));overscroll-behavior:contain}
  .flight-game .helpers button[aria-pressed=true]{background:#73fbd0;color:#05212f}
  @media(pointer:coarse){
    .flight-game header{padding-left:max(6px,env(safe-area-inset-left));padding-right:max(6px,env(safe-area-inset-right));padding-top:max(5px,env(safe-area-inset-top))}
    .flight-game .stick{background:#06233573;border:2px solid #d6ffffbf}
    .flight-game .trim{right:max(6px,env(safe-area-inset-right));bottom:max(6px,env(safe-area-inset-bottom))}
    .flight-game .helpers{max-height:calc(100dvh - 113px - env(safe-area-inset-bottom))}
    .flight-game .helpers button{min-height:42px}
  }
  @media(max-width:520px) and (orientation:portrait){
    .flight-game .chart-toggle,.flight-game .equipment,.flight-game .zoom{top:104px}
    .flight-game .orders,.flight-game .radio,.flight-game .watch{top:150px}
    .flight-game .stats{top:190px}
    .flight-game .cinema{max-height:45dvh;overflow-y:auto}
  }
  .flight-game .strip13{display:flex;gap:3px;overflow-x:auto;max-width:min(80vw,670px);margin:4px auto}
  .flight-game .strip13 button{padding:0;min-width:84px;line-height:0;overflow:hidden;border-radius:5px}
  .flight-game .keys13{height:32px;position:relative;background:linear-gradient(transparent 47%,#4782a1 47% 53%,transparent 53%);margin:6px 23px}
  .flight-game .keys13 button{position:absolute;top:0;transform:translateX(-50%);touch-action:none;color:#071b2c;background:#76f4c3;border-radius:9px;min-width:31px;cursor:grab}
  .flight-game .edit input[type=text]{max-width:172px;min-width:106px}
  .flight-game .edit[open]{flex-basis:100%;max-width:100%;overflow:auto}
  .flight-game .record13{height:5px;flex:1 0 100%;accent-color:#ffab68}
  @keyframes pulse12{50%{transform:translate(-50%,-4px)}}
  .flight-game.screening .coach12{display:none}
  @media(pointer:coarse){.flight-game .systems button,.flight-game .trim button{min-width:42px;min-height:41px}.flight-game .pause-tools button{white-space:nowrap}}
  @media(max-width:520px){.flight-game .flight12 button{font-size:12px}.flight-game header .tools12{min-width:39px}.flight-game .coach12{top:23%}.flight-game .hint12:before{content:"Rotate to landscape for more space. "}}
  @media(prefers-reduced-motion:reduce){.flight-game .coach12{animation:none}}
  </style><div class="countdown" hidden></div><div class="drone-pad"></div>
  <div class="cinema" hidden><b>SKYSHIELD / CINEMA 4.0</b><span class="time"></span><button class="hide-ui">Hide controls</button><button class="end-film">Close</button><div class="ticks"></div><input type="range" class="seek" step=".01" aria-label="Replay time">
  <button class="playback">Pause</button><select aria-label="Playback speed" class="rate"><option value=".1">0.1×</option><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option></select>
  <select aria-label="Playback camera" class="angle"><option value="Director">Automatic Director</option><option>Chase</option><option>Cinematic</option><option>Cockpit</option><option>Wingtip</option><option>Underbelly</option><option>Missile</option><option>Runway</option><option>Enemy</option><option>Ground observer</option><option>Fly-by</option><option>Startup</option><option>Reverse</option><option>Formation</option><option>Panorama</option><option>Dogfight</option><option>Taxi</option><option>Touchdown</option><option>Pursuit</option><option>Impact</option><option>Ridge</option><option>Rescue</option><option>Invader POV</option><option>Orbit</option><option>Free drone</option></select>
  <select class="subject" aria-label="Replay pilot"></select><select aria-label="Flight highlights" class="events"></select><button class="photo12">Photo mode</button>
  <span class="orbit12" hidden><button style="touch-action:none">Drag to orbit</button><input type="range" aria-label="Orbit distance" min=".52" max="5" step=".02" value="1.42"></span>
  <select class="reel12" aria-label="Make a movie"><option value="">Movie cuts…</option><option value="Quick">Quick · 15s</option><option value="Trailer">Trailer · 30s</option><option value="Best moments">Best moments · 60s</option><option value="Combat">Combat · 90s</option><option value="Squadron">Squadron · 2½ min</option><option>Full mission</option></select>
  <button class="short">Highlights</button>
  <button class="replay-audio">Sound on</button><button class="save-film">Save</button><button class="export-video" title="Record playback in real time from here">Export WebM</button>
  <div class="drone-box"><button data-fly="-12,0,0">←</button><button data-fly="0,15,0">Forward</button><button data-fly="0,-15,0">Back</button><button data-fly="12,0,0">→</button><button data-fly="0,0,10">Up</button><button data-fly="0,0,-10">Down</button></div></div>
  <canvas></canvas><canvas></canvas><div class="pad"></div><div class="float-stick" hidden><i></i></div><div class="paused" hidden>Paused</div>
  <button class="orders" hidden aria-label="Open command wheel">◎</button><button class="watch" hidden>Wing</button>
  <div class="wheel" hidden>${radioCalls.map((call,i)=>`<button style="left:${50+38*Math.sin(i*.7854)}%;top:${50-38*Math.cos(i*.7854)}%">${call}</button>`).join("")}<button style="left:50%;top:50%">Close</button></div>
  <select class="radio" aria-label="Team radio" hidden><option value="">Radio ▾</option>${radioCalls.map(t=>`<option>${t}</option>`).join("")}</select>
  <div class="equipment" hidden><button data-aux="Digit1"></button><button data-aux="Digit2"></button><button class="terrain-lock">H · Terrain</button></div>
  <button class="chart-toggle" hidden title="Tactical map (N)">Map</button>
  <div class="chart" hidden><div>TACTICAL <button class="map-in">+</button><button class="map-out">−</button><button class="add-route">Route</button><button class="clear-route">Clear</button><button class="home-mark">Base</button><button class="close-chart">Close</button></div>
  <div class="command" hidden>
  <select aria-label="Command pilot" class="recipient"></select>
  <select aria-label="Formation" class="shape">${formations.map(name=>`<option>${name}</option>`).join("")}</select>
  ${["Form up","Release","Priority","Salvo","Support","RTB"].map(name=>`<button>${name}</button>`).join("")}</div>
  <button class="eject" hidden>Eject</button>
  <canvas class="nav-board" width="640" height="640" aria-label="Tactical map"></canvas><p class="tips"></p></div>
  <button class="zoom" hidden>Zoom</button><div class="stats" hidden></div>
  <button class="lift-off" hidden>Auto takeoff</button><button class="reset-layout" hidden>Reset layout</button><header><output></output><button class="skip" hidden>Skip ↵</button><button class="camera" hidden>Chase</button><button class="gear" hidden>Gear down</button><button class="mute">Sound on</button><button class="hangar" hidden>Hangar</button><button class="hold" hidden>Pause</button><button class="tools12" hidden>Assist</button><button class="layout" hidden>Layout</button><button class="exit">Exit</button></header>
  <div class="helpers" hidden><button data-cmd="home">Return &amp; land</button><button data-cmd="track">Track target</button><button data-cmd="left">Break left</button><button data-cmd="right">Break right</button><button class="cycle12">Cycle view</button>
  <button data-cmd="loop">Loop</button><button data-cmd="roll">Roll</button>
  <button data-cmd="level13">Stabilise</button><button data-cmd="burn13">AB 2</button>
  <button data-cmd="Thermal">Thermal</button><button data-cmd="Night">Night vision</button>
  <button data-cmd="Normal">Normal vision</button><button class="compact12">Fewer buttons</button><button class="hide12">Close</button></div>
  <div class="pause-tools" hidden><button class="save12">Save &amp; exit</button><small class="save-notice"></small></div>
  <div class="coach12" hidden></div>
  <section><div class="orbit" aria-hidden="true"></div><article>
  <div class="badge">▰ &nbsp; FLIGHT ARCADE &nbsp; / &nbsp; PREVIEW 13 &nbsp; / &nbsp; OPERATION IRON HORIZON</div>
  <h2>SKYSHIELD <em>ZA</em></h2>
  <div class="report" role="status" hidden></div>
  <div class="library"><button class="retry" hidden>Retry checkpoint</button><button class="review" hidden>Replay last flight</button><button class="reel">Watch highlights</button><button class="movie-last">Watch Cinematic Movie</button><select aria-label="Saved flights" class="films"><option value="">Saved flights</option></select><button class="load-film">Watch</button><button class="delete-film">Delete</button><span class="film-note"></span></div>
  <div class="callout">${esc(icao)} &nbsp; / &nbsp; OFFLINE ARCADE</div>

  <nav>${modes.map(([id,title,desc])=>`<button data-mode="${id}">${title}<small>${desc}</small></button>`).join("")}</nav>
  <div class="flight12"><button class="easy12">Easy flight</button><button class="resume12" hidden>Continue</button><button class="recover13" hidden>Recover</button><span class="hint12"></span></div>
  <div class="phone-guide">Turn sideways for more room. Tap Start, then Auto takeoff. Drag the right stick up to climb or down to dive. Tap Level to steady the aircraft. Use Layout to move the controls.</div>
  <aside><label>Aircraft<select class="plane">${typeCodes.map(t=>`<option value="${t}">${t} · ${esc(modelName(t))}</option>`).join("")}</select></label>
  <label>Runway<select class="strip">${field.map(r=>`<option>${esc(r.end)}</option>`).join("")}</select></label></aside>
  <div class="mission-row"><label class="engagement">Mission<select class="drill"></select></label>
  <label>Difficulty<select class="difficulty"><option>Rookie</option><option selected>Normal</option><option>Ace</option></select></label></div>
  <div class="briefing" hidden></div>
  <details class="desk"><summary><span class="rank"></span>Pilot &amp; loadout</summary>
    <label class="local-profile">Offline career<select class="slot"><option value="1">Pilot 1 · Host</option><option value="2">Pilot 2</option><option value="3">Pilot 3</option><option value="4">Pilot 4</option></select></label>
    <p class="squad-stats"></p><p class="log"></p><p class="awards"></p>
    <div class="configuration">
      <label>Combat airframe<select class="kit"></select></label>
      <label>Missiles<select class="weapon"><option>Standard</option><option value="Dart" data-xp="100">Dart · 100 XP</option><option value="Hammer" data-xp="240">Hammer · 240 XP</option></select></label>
      <label>Solo paint<select class="livery"><option>Ice</option><option>Amber</option><option>Jade</option><option>Ruby</option></select></label>
    </div>
    <div class="configuration">
      <label>1 · Left store<select class="rack"><option value="">Empty</option></select></label>
      <label>2 · Right store<select class="rack"><option value="">Empty</option></select></label>
      <label>Pattern<select class="pattern"><option>Plain</option><option>Bushveld</option><option>Southern Cross</option><option>Digital</option><option value="Aurora">Aurora &#183; airframe medal</option></select></label>
      <label>Tail number<input class="tail" maxlength="8" placeholder="ZA-01"></label>
      <label>Inspection zoom<input type="range" class="inspect" min="70" max="240" value="100"></label>
      <label><input class="trial" type="checkbox"> Test locked aircraft · no XP</label>
    </div>
    <p class="mastery"></p>
    <div class="compare"></div><p class="pilot-spec"></p>
    <label>Achievement decal<select class="decal"><option value="">None</option><option value="Star">Star · One badge</option><option value="Stripes">Stripes · Three badges</option></select></label>
    <p class="budget"></p><div class="modules"></div>
    <label><input type="checkbox" class="ai"> AI wingman for solo flights</label><label>Wingman<select class="wing-style"><option value="SABLE">Sable · Cover</option><option value="KITE">Kite · Aggressive</option><option value="ECHO">Echo · Wide patrol</option></select></label>
    <p>Agile adds speed and turn rate. Reinforced adds 35 hull points. Dart trades damage for speed. Hammer trades speed for damage. Progress stays on this device.</p>
    <div class="profile-actions"><button class="export">Export pilot</button><button class="import">Import pilot</button><button class="undo" disabled>Undo import</button><input class="profile-file" type="file" accept=".json" hidden></div>
    <p class="restore-note"></p>
  </details>
  <canvas class="mission13" hidden width="520" height="150" aria-label="Squadron runway, contacts and campaign briefing"></canvas>
  <div class="crew"><select class="arena" aria-label="Room mode"><option value="">Co-op / 4</option><option value="duel">Free-for-all</option><option value="teams">Team dogfight</option><option value="bases">Base destruction</option><option value="last">Last pilot standing</option></select>
    <button class="host" disabled>Host</button>
    <input class="invite" aria-label="Room code" placeholder="Code" spellcheck="false" maxlength="6" autocomplete="off">
    <button class="join" disabled>Join</button>
    <span class="identity" hidden></span><button class="leave" hidden>Leave</button>
    <label>Squadron<input class="unit12" maxlength="16" placeholder="Optional squad name"></label>
    <label>Emblem<select class="emblem12"><option>&#9733;</option><option>&#9670;</option><option>&#9650;</option><option>&#9889;</option><option>&#10026;</option></select></label>
    <label><input type="checkbox" class="fill12"> AI cover for empty seats (Supercell &amp; squad challenges)</label>
    <div class="pilot" hidden>
      <label>Squad role<select class="duty">${dutyNames.map(name=>`<option>${name}</option>`).join("")}</select></label>
      <label class="friendly"><input type="checkbox"> Friendly gunfire</label>
      <label>Callsign<input class="callsign" maxlength="10" placeholder="Pilot"></label>
      <label>Paint<select class="paint"><option>Ice</option><option>Amber</option><option>Ruby</option><option>Jade</option></select></label>
      <label>Aircraft<select class="loadout"><option value="">Match host</option><option value="intercept">Falcon jet</option><option value="strike">Viper heli</option>${typeCodes.map(t=>`<option value="${t}">${t} · ${esc(modelName(t))}</option>`).join("")}</select></label>
    </div>
    <div class="roster" hidden></div>
    <div class="poll" hidden><button class="vote-open">Mission vote</button>
    <select class="vote" aria-label="Vote for mission" hidden><option value="">Choose mission</option><option value="rush13">Boss Rush</option><option value="rescue13">Search and Rescue</option><option value="invasion">Invasion</option><option value="survival">Survival</option><option value="defence">Airport defence</option><option value="final">Mothership assault</option><option value="formation">Formation</option></select>
    <button class="vote-apply" hidden>Apply vote</button><span class="tally"></span>
    <label><input type="checkbox" class="delay"> 3s countdown</label><span class="latency"></span></div>
    <div class="room-note" role="status"></div>
  </div>
  <div class="preview"></div>
  <div class="configuration">
    <label>Handling<select class="handling"><option>Arcade</option><option>Easy</option><option>Simulation</option></select></label>
    <label>Conditions<select class="weather-choice"><option>Clear</option><option>Sunset</option><option>Day cycle</option><option>Storm</option><option>Fog</option><option>Night</option><option>Dawn</option></select></label>
    <label>Camera<select class="view-choice"><option>Cockpit</option><option>Chase</option><option>Cinematic</option><option>Wingman</option><option>Missile</option><option>Free look</option></select></label>
  </div>
  <div class="tuning"><label>Sensitivity <b class="amount">100%</b><input aria-label="Sensitivity" type="range" class="response" min="35" max="175" value="100" step="5"></label>
  <label><input type="checkbox" class="invert"> Invert pitch</label></div>
  <label class="practice"><input type="checkbox"> Final wave practice</label>
  <div class="brief"></div>
  <div class="record" hidden></div>
  <details><summary>Graphics, controls &amp; sound</summary>
  <div class="configuration">
    <label>Graphics<select class="graphics"><option>Auto</option><option>Battery saver</option><option>Mobile</option><option>Low</option><option>Medium</option><option>High</option><option>Ultra</option></select></label>
    <label>Dead zone<input type="range" class="dead" min="0" max="40" value="8"></label>
    <label><input type="checkbox" class="meters"> FPS / latency</label>
  </div>
  <div class="configuration">${["Engine","Weapons","Music","Radio"].map(k=>`<label>${k}<input type="range" class="mix" min="0" max="100" value="80"></label>`).join("")}</div>
  <div class="configuration"><label>Cockpit FOV<input type="range" min="55" max="105" value="76" class="fov"></label>
  <label><input class="auto-fire" type="checkbox"> Auto gun on lock</label><button class="benchmark">Test graphics</button></div>
  <span class="bench-note"></span>
  <label><input class="voice" type="checkbox"> Spoken radio calls <span class="voice-info"></span></label>
  <div class="audio"><label>Volume<input class="volume" type="range" min="0" max="100" value="70"></label>
  <label><input class="music" type="checkbox" checked> Music</label></div><div class="training"></div></details>
  <details class="desk controls"><summary>Keyboard, gamepad &amp; touch layout</summary>
    <p>Choose an action and press its key button to rebind. Reusing a key swaps actions.</p>
    <div class="bindings"><label>Keyboard<select class="bind-action"></select></label><button class="set-key"></button>
    <label>Gamepad<select class="pad-slot"></select></label><label>Action<select class="bind-pad"></select></label></div>
    <div class="configuration"><label><input type="checkbox" class="float13" checked> Floating touch stick</label>
  <label><input type="checkbox" class="swipe13" checked> Swipe top of cockpit to look</label><label>Stick side<select class="touch-side"><option>Right</option><option>Left</option></select></label>
    <label>Size<input type="range" class="touch-scale" min="85" max="120" value="100"></label>
    <label>Opacity<input type="range" class="touch-fade" min="35" max="100" value="100"></label></div>
    <div class="configuration"><label>Side inset<input class="shift-x" type="range" min="0" max="8" value="0"></label>
    <label>Raise controls<input class="shift-y" type="range" min="0" max="12" value="0"></label></div>
    <div class="configuration">
      ${["Jet","Helicopter","Mouse","Touch","Keyboard"].map((k,i)=>`<label>${k} response<input type="range" min="40" max="160" value="100" class="fine gain${i}"></label>`).join("")}
      <label>HUD size<input class="hud-scale" type="range" min="75" max="120" value="100"></label>
      <label>HUD opacity<input class="hud-fade" type="range" min="40" max="100" value="100"></label>
      <label>Instrument height<input class="hud-offset" type="range" min="0" max="12" value="0"></label>
    </div>
    <div class="configuration"><label>Aim assistance<input class="help-aim" type="range" min="0" max="100" value="0"></label><button class="tilt-flight">Tilt steering</button><label><input type="checkbox" class="double-break" checked> Double-tap to evade</label><label><input type="checkbox" class="vibrate12"> Vibration</label></div>
  <button class="reset-bind">Default bindings</button>
    <p>N opens the map. Place a waypoint or choose Base. Come to a stop on the runway for four seconds to repair and rearm. Fly within 165 m of a downed teammate below 80 m and under 95 m/s for 1.5 seconds to recover them.</p>
  </details>
  <label><input type="checkbox" class="fuel"> Fuel · refill on runway</label><button class="launch" disabled>Loading local terrain…</button>
  </article></section>
  <footer hidden>
    <div class="slider" role="slider" aria-label="Throttle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"><b>100</b><i></i><b>0</b></div>
    <button class="missile" data-key="KeyM">Missile</button>
    <button class="boost-jet" data-key="ShiftLeft">Boost</button>
    <div class="systems"><button data-key="KeyT" title="Cycle radar contact (T)">Target</button><button data-key="KeyF" class="flare" title="Release countermeasures (F)">Flare</button></div>
    <div class="trim"><button data-key="KeyA" aria-label="Yaw left">A</button><button data-key="KeyL">Level</button><button data-key="KeyD" aria-label="Yaw right">D</button></div>
    <button class="brake" data-key="KeyB">Brake</button><button class="fire" data-key="Space">Gun</button>
    <div class="stick"><i></i></div></footer>`;
  card.shadowRoot.append(dlg);dlg.showModal();
  const find=s=>dlg.querySelector(s);
  const [canvas,hud]=dlg.querySelectorAll("canvas"),c=hud.getContext("2d");
  const menu=find("section"),launch=find(".launch"),plane=find(".plane"),strip=find(".strip");
  const bar=find("footer"),status=find("output"),pause=find(".hold"),audio=sound();
  const stick=find(".stick"),slider=find(".slider"),pad=find(".pad"),hangar=find(".hangar");
  let sx=0,sy=0,steering=null,origin;
  const pressed=new Set(),keys=new Set(),abort=new AbortController(),opts={signal:abort.signal};
  let mode="free",g,renderer,terrain,last,frame,muted=false,running=false,quality=1,slow=0;
  let link=null,duo=null,remote=null,ready=false,nextSend=0,pending={},otherSettings={};
  const squad=new Map(),names=["ONE","TWO","THREE","FOUR"];
  const roster=find(".roster"),callsign=find(".callsign"),paintChoice=find(".paint"),loadout=find(".loadout"),radio=find(".radio");
  const desk=pilotDesk(dlg,card._hass?.user?.id||"local");
  const arena=find(".arena"),kit=find(".kit"),weapon=find(".weapon"),livery=find(".livery");
  const chart=find(".chart"),chartToggle=find(".chart-toggle"),board=find(".nav-board");
  const recipient=find(".recipient"),shape=find(".shape"),eject=find(".eject");
  find(".command").onclick=e=>{
    if(!duo||e.target.tagName!=="BUTTON")return;
    issueOrder(g,e.target.textContent,recipient.value);toggleBoard();
  };
  shape.onchange=()=>{if(duo)g.shape=shape.value;};
  eject.onclick=()=>{
    if(!g.air||g.down)return;
    if(eject.textContent==="Eject"){eject.textContent="Confirm eject";return;}
    if(remote)pending.eject=true;else g.lose?.("Ejected");
    toggleBoard();
  };
  function toggleBoard(){
    if(!menu.hidden||!g||g.scene)return;
    chart.hidden=!chart.hidden;if(!chart.hidden)g.mapSeen=true;resetInput();dlg.focus();
    if(!chart.hidden){
      find(".chart .tips").textContent=g.arena?"Live rivals · Flight continues":"Tap a waypoint to share. SOS marks a downed pilot. Flight continues.";
      find(".command").hidden=!duo||g.competitive;
      eject.hidden=!link||!g.air||g.down||g.competitive;eject.textContent="Eject";
      if(duo&&!g.competitive){
        recipient.replaceChildren(new Option("Whole squad",""),...g.partners.map(p=>new Option(p.callsign,p.id)));
        find(".chart .tips").textContent="Select a pilot and tap the map to assign a waypoint. Priority shares your target. Salvo fires locked missiles in 2 s.";
      }
      find(".home-mark").hidden=g.arena;
      tactical(board,g);
    }
  }
  chartToggle.onclick=find(".close-chart").onclick=toggleBoard;
  function sendMark(p){
    if(duo&&recipient.value!==""){issueOrder(g,"Waypoint",recipient.value,p);toggleBoard();return;}
    if(remote)pending.mark={x:p.x,y:p.y};else navMark(g,g,p);
    toggleBoard();
  }
  let routing=false;
  find(".map-in").onclick=()=>{g.mapZoom=Math.min(8,(g.mapZoom||1)*2);tactical(board,g);};
  find(".map-out").onclick=()=>{g.mapZoom=Math.max(.5,(g.mapZoom||1)/2);tactical(board,g);};
  find(".add-route").onclick=e=>{routing=!routing;e.target.textContent=routing?"Finish":"Route";};
  find(".clear-route").onclick=()=>{g.route=[];g.mark=null;tactical(board,g);};
  board.onclick=e=>{
    if(g.arena)return;
    const r=board.getBoundingClientRect();
    const p={x:clamp(board.cx+((e.clientX-r.left)*2/r.width-1)*board.span,-28900,28900),
      y:clamp(board.cy+(1-(e.clientY-r.top)*2/r.height)*board.span,-28900,28900)};
    if(routing){
      g.route||=[];if(g.route.length>=12)return;
      g.route.push({...p,z:terrain.height(p.x,p.y)+50,by:"ROUTE"});g.mark=g.route[0];tactical(board,g);return;
    }
    g.route=[];sendMark(p);
  };
  find(".home-mark").onclick=()=>sendMark(g.r.point(70,0));
  const token=roomCode()+roomCode();
  const difficulty=find(".difficulty"),graphics=find(".graphics"),zoom=find(".zoom"),meters=find(".meters");
  let lastPad=new Set(),fast=0,fps=60,controlsAt=0,padKeys=new Set(),ax=0,ay=0;
  const options=pilotOptions(dlg,card._hass?.user?.id||"local",paint);
  const assistPanel=find(".helpers"),saveControls=find(".pause-tools");
  const mobile=mobileFlight(dlg,action=>{
    if(!running||!g)return;
    if(remote)pending.aid=action;else engageAssist(g,action);
  },opts);
  find(".cycle12").onclick=()=>{cycleView();assistPanel.hidden=true;};
  const compact=find(".compact12");
  function reduceButtons(value){
    dlg.classList.toggle("simple12",value);
    compact.textContent=value?"All buttons":"Fewer buttons";
  }
  compact.onclick=()=>{reduceButtons(!dlg.classList.contains("simple12"));assistPanel.hidden=true;};
  find(".hide12").onclick=()=>assistPanel.hidden=true;
  find(".easy12").onclick=()=>{
    if(link||arena.value||loading)return;
    reduceButtons(true);handling.value="Easy";view.value="Chase";difficulty.value="Rookie";graphics.value="Mobile";
    find(".help-aim").value=80;find(".auto-fire").checked=true;graphics.onchange();select();
    find(".hint12").textContent="Ready · Start on runway for automatic takeoff. Assist returns you home.";
  };
  const liftOff=find(".lift-off");
  liftOff.onclick=()=>{if(!running||g.air)return;if(remote)pending.takeoff=true;else g.takeoff=true;liftOff.hidden=true;};
  const dead=v=>Math.sign(v)*clamp((Math.abs(v)-Number(find(".dead").value)/100)/(1-Number(find(".dead").value)/100),0,1);
  function gamepad(){
    let pad;
    try{pad=navigator.getGamepads?.()?.[0];}catch{}
    ax=ay=0;padKeys.clear();
    if(!pad){lastPad.clear();return;}
    ax=options.axis(pad.axes[0]||0,0);ay=-options.axis(pad.axes[1]||0,1);
    const now=new Set();
    desk.buttons().forEach((k,i)=>{
      if(!pad.buttons[i]?.pressed)return;
      now.add(i);
      if(["KeyT","KeyG","KeyN","KeyV","KeyZ","KeyC","KeyP","KeyR"].includes(k)){
        if(!lastPad.has(i))command(k);
      }else padKeys.add(k);
    });
    lastPad=now;
  }
  const slot=find(".slot");
  find(".local-profile").hidden=!!card._hass;
  const tourKey="skyshield7.tour."+(card._hass?.user?.id||"local");
  const getUnit12=squadIdentity(find,tourKey+".squad");
  let profileKey=tourKey;
  let tape,resumePoint,replayField,replayTerrain;
  const retry=find(".retry"),review=find(".review");
  const deck=replayDeck(dlg,card._hass?.user?.id||"local",(p,data)=>{
    if(!renderer||running||!replayField)return;
    const w=dlg.clientWidth,h=dlg.clientHeight;
    Object.assign(p,{field:replayField,r:replayField.find(r=>r.end===data.end)||replayField[0],terrain:replayTerrain,detail:quality,visual:options.graphics(quality)});
    instruments(c,p,w,h,renderer.draw(p,w,h));movieOverlay(c,w,h,p);
  },()=>{if(renderer&&replayField!==field)renderer.resetField(field,terrain);replayField=null;paint();},async data=>{
    if(!renderer||running||link||loading)return false;
    replayField=field;replayTerrain=terrain;
    if(data.icao!==icao){
      if(!airports[data.icao]){find(".film-note").textContent="Select "+data.icao+" first";return false;}
      replayField=airfield({icao:data.icao,data:{airport_position:airports[data.icao]}});
      replayTerrain=await landscape(data.icao,replayField);
      if(!dlg.open||running||link||loading)return false;
      renderer.resetField(replayField,replayTerrain);
    }
    return true;
  });
  const continueFlight=find(".resume12"),recover=find(".recover13");
  const autoSlot=recoverySlots(message=>find(".hint12").textContent=message);
  async function savedLabel(){
    const key=profileKey;
    continueFlight.hidden=recover.hidden=true;
    try{
      await autoSlot.flush();
      const auto=await flightStore(autoSlot.slot(key),"read");
      if(auto?.flight&&profileKey===key&&!link){
        recover.textContent="Recover · "+auto.icao+" / "+(operations[auto.flight.operation]?.title||auto.flight.mode)+" · "+Math.floor(auto.flight.t)+" s";
        recover.hidden=false;
      }
    }catch{}
    try{
      const item=await flightStore(key,"read");
      if(item?.version===12&&profileKey===key&&!link){
        continueFlight.textContent="Continue · "+item.icao+" / "+(operations[item.flight.operation]?.title||item.flight.mode);
        continueFlight.hidden=false;
      }
    }catch{}
  }
  savedLabel();
  find(".save12").onclick=async()=>{
    if(running||link||menu.hidden===false||g.result||g.trial)return;
    const key=profileKey,active=g,button=find(".save12");button.disabled=true;
    try{
      await flightStore(key,"save",freezeSortie(g,icao));
      await autoSlot.finish(g,key);
      if(active===g&&!running){back();savedLabel();find(".hint12").textContent="Saved on this device";}
    }catch{find(".save-notice").textContent="Storage unavailable · flight still paused";}
    finally{button.disabled=false;}
  };
  recover.onclick=()=>restore13(true);
  continueFlight.onclick=()=>restore13(false);
  async function restore13(automatic){
    if(link||running||loading)return;
    const key=profileKey;continueFlight.disabled=recover.disabled=true;
    try{
      const item=await flightStore(automatic?autoSlot.slot(key):key,"read");
      if(!item||key!==profileKey||link||running||!dlg.open)return;
      if(icao!==item.icao&&!airports[item.icao]){
        find(".hint12").textContent="Open "+item.icao+" to continue this flight";return;
      }
      if(icao!==item.icao)await changeAirfield(item.icao);
      if(key!==profileKey||link||running||icao!==item.icao||!renderer||!dlg.open)return;
      const p=item.flight;
      mode=p.mode;plane.value=p.code;resumePoint=null;strip.value=item.end;arena.value="";practice.checked=false;trial.checked=false;
      handling.value=p.easy?"Easy":p.sim?"Simulation":"Arcade";select();
      drill.value=p.operation||p.drill||"";practice.checked=!!p.practice;select();
      Object.assign(g,p);g.hangar=false;g.recovered=!automatic;g.fromAuto=automatic;reduceButtons(g.easy);
      if(item.bot){g.ai=Object.assign(new Flight(field,terrain,p.mode,p.code,g.r.end),item.bot);g.partners=[g.ai];}
      tape=flightTape(icao,g.r.end);review.hidden=true;menu.hidden=true;hangar.hidden=pause.hidden=bar.hidden=false;
      flightControls(g);resetInput();mobile.recenter();mix();dlg.focus();resume();options.position();
    }catch{find(".hint12").textContent="Could not load saved flight";}
    finally{continueFlight.disabled=recover.disabled=false;}
  };
  deck.slot(1);
  find(".movie-last").onclick=()=>deck.show(tape,"movie");
  review.onclick=()=>deck.show(tape);
  find(".reel").onclick=()=>deck.show(tape,true);
  retry.onclick=()=>{
    if(!resumePoint||link)return;
    g=resumePoint();g.result=null;menu.hidden=true;retry.hidden=true;
    tape=flightTape(icao,g.r.end);review.hidden=true;
    hangar.hidden=pause.hidden=bar.hidden=false;flightControls(g);resetInput();dlg.focus();resume();
  };
  let progress={};
  try{progress=JSON.parse(localStorage.getItem(profileKey)||"{}")||{};}catch{}
  function selectSlot(n){
    if(card._hass)return;
    previousPilot=null;find(".undo").disabled=true;restoreNote.textContent="";
    deck.slot(n);slot.value=String(n);desk.slot(n);
    profileKey=tourKey+(n>1?"."+n:"");savedLabel();
    progress={};
    try{progress=JSON.parse(localStorage.getItem(profileKey)||"{}")||{};}catch{}
    drill.dataset.aircraftMode="";
    select();
  }
  slot.onchange=()=>selectSlot(Number(slot.value));
  const profileFile=find(".profile-file"),restoreNote=find(".restore-note");
  const backup=()=>({skyshield:12,career:desk.profile(),medals:{...progress}});
  let previousPilot;
  find(".export").onclick=()=>{
    const file=URL.createObjectURL(new Blob([JSON.stringify(backup())],{type:"application/json"}));
    const a=document.createElement("a");a.href=file;a.download="SKYSHIELD-Pilot-"+slot.value+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(file),15000);
  };
  find(".import").onclick=()=>profileFile.click();
  function restoreProfile(data){
    if(![9,10,11,12].includes(data?.skyshield)||!data.career||!data.medals)throw Error();
    const clean={};
    for(const id of Object.keys(tour))if(["Bronze","Silver","Gold","Platinum"].includes(data.medals[id]))clean[id]=data.medals[id];
    desk.restore(data.career);progress=clean;
    try{localStorage.setItem(profileKey,JSON.stringify(clean));}catch{}
    drill.dataset.aircraftMode="";select();restoreNote.textContent="Restored pilot "+slot.value;
  }
  profileFile.onchange=async()=>{
    const file=profileFile.files[0],key=profileKey;
    if(!file)return;
    try{
      if(file.size>50000)throw Error();
      const data=JSON.parse(await file.text());
      if(key!==profileKey||link||running)throw Error();
      const before=backup();restoreProfile(data);previousPilot=before;find(".undo").disabled=false;
    }catch{restoreNote.textContent="Use a valid SKYSHIELD pilot file in the solo hangar.";}
    profileFile.value="";
  };
  find(".undo").onclick=()=>{if(previousPilot&&!link)restoreProfile(previousPilot);find(".undo").disabled=true;};
  const airports=card.flightAirports||{FAPE:[-33.98972,25.61735],FAPP:[-23.84527,29.45862],FAKN:[-25.38333,31.10533],FACT:[-33.97403,18.60433],FALE:[-29.61338,31.11794],FAOR:[-26.14008,28.24680],FABL:[-29.09270,26.30240],FAGG:[-34.00560,22.37890],FALA:[-25.93896,27.92664]};
  let loading=false;
  async function chooseMission(){
    if(loading||link)return;
    const id=drill.value,mission=tour[id];
    if(!mission)return select();
    const dest=mission.airport;
    if(dest&&icao!==dest)await changeAirfield(dest);
    if(dest&&icao!==dest)return;
    if(mission.mode)mode=mission.mode;
    else if(mode==="free")mode="intercept";
    practice.checked=false;select();drill.value=id;select();
  }
  async function changeAirfield(dest){
    if(dest&&icao!==dest){
      loading=true;launch.disabled=drill.disabled=find(".host").disabled=find(".join").disabled=true;
      launch.textContent="Loading "+dest+"…";
      try{
        const next=airfield({icao:dest,data:{airport_position:airports[dest]}});
        const data=await landscape(dest,next);
        if(!dlg.open)return;
        icao=dest;field=next;terrain=data;
        strip.replaceChildren(...field.map(r=>new Option(r.end,r.end)));
        const picker=find(".callout select");
        if(picker)picker.value=icao;else find(".callout").textContent=icao+" / FLIGHT ARCADE";
        renderer.resetField(field,terrain);
      }catch{note.textContent="Could not load this field.";drill.value="";select();return;}
      finally{loading=false;roomUI();}
    }
  }
  function pilot(id,info){
    return {seat:id,unit:String(info.unit||"").slice(0,19),aimHelp:clamp(+info.aimHelp||0,0,1),duty:id===0?dutyNames[0]:dutyNames.slice(1).includes(info.duty)?info.duty:dutyNames[1],callsign:String(info.callsign||"").replace(/[^a-z0-9 -]/ig,"").trim().slice(0,10)||names[id],
      racks:hardpoints(info.racks),tail:String(info.tail||"").slice(0,8),pattern:["Bushveld","Digital","Southern Cross","Aurora"].includes(info.pattern)?info.pattern:"Plain",
      rank:String(info.rank||"Cadet").slice(0,11),keyScale:clamp(+info.keyScale||1,.4,1.6),modules:moduleList(info.modules),autoFire:!!info.autoFire,decal:["Star","Stripes"].includes(info.decal)?info.decal:"",kit:[1,2,3,4,5,6,7,8,9,10,11].includes(info.kit)?info.kit:0,weapon:["Hammer","Dart"].includes(info.weapon)?info.weapon:"Standard",
      colour:["Ice","Amber","Jade","Ruby","Copper","Indigo","Sand","Arctic","Obsidian","Savanna","Protea","Midnight","Cobalt","Desert","Graphite"].includes(info.colour)?info.colour:"Ice",
      mode:["free","strike","intercept"].includes(info.mode)?info.mode:mode,
      code:typeCodes.includes(info.code)?info.code:plane.value,
      sensitivity:clamp(Number(info.sensitivity)||1,.35,1.75),invert:!!info.invert,token:info.token};
  }
  function loadPilot(){
    const pick=link.host?"":loadout.value;
    return pilot(link.seat,{...settings(),token,duty:find(".duty").value,callsign:callsign.value,colour:paintChoice.value,
      mode:arena.value||drill.value==="race"?"intercept":pick?(typeCodes.includes(pick)?"free":pick):mode,code:typeCodes.includes(pick)?pick:plane.value});
  }
  let rosterPaint,rosterSeats=[],polling=false,countUntil=0,clockHandle;
  const votes=new Map(),vote=find(".vote"),counter=find(".countdown");
  function poll(active){
    polling=active;votes.clear();vote.value="";vote.hidden=!active;
    find(".vote-apply").hidden=!active||!link?.host;find(".tally").textContent="";
    find(".vote-open").hidden=active||!link?.host||!!arena.value||mode==="free";
  }
  function tally(seat,id){
    if(![...vote.options].some(o=>o.value===id))return;
    votes.set(seat,id);
    const counts={};
    for(const key of votes.values())if(key)counts[key]=(counts[key]||0)+1;
    const order=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
    const text=order.map(id=>operations[id].title+" "+counts[id]).join(" · ");
    find(".tally").textContent=text;link.send("setup",{tally:text});return order[0];
  }
  find(".vote-open").onclick=()=>{if(link?.host&&!running){poll(true);link.send("setup",{poll:true});}};
  vote.onchange=()=>link.host?tally(0,vote.value):link.send("ready",{vote:vote.value});
  find(".vote-apply").onclick=()=>{
    const mission=tally(0,vote.value);if(!mission||!link?.host)return;
    if(![...drill.options].some(p=>p.value===mission)){note.textContent="Choose a mission for the current aircraft role.";return;}
    poll(false);practice.checked=false;drill.value=mission;select();
    for(const seat of squad.keys())squad.set(seat,null);
    link.send("setup",{choice:mission});publishRoster();
  };
  function showRoster(list){
    rosterSeats=list.filter(p=>!p.aiCover).map(p=>p.seat);
    const board=find(".mission13");board.hidden=false;
    operationsBoard(board,[field.find(r=>r.end===strip.value)||field[0]],operations[drill.value],
      link?.host?Object.keys(progress).length:otherSettings.medals||0,list.length);

    roster.dataset.full=list.length>=4?"yes":"no";
    roster.textContent=list.map((p,i)=>(arena.value==="teams"?(i%2?"RED  ":"BLUE "):"")+names[p.seat]+"  /  "+(p.wait?"Choosing aircraft":(p.unit?p.unit+" / ":"")+p.callsign+" · "+(p.duty||"Wing")+" · "+p.rank+" · "+(p.mode==="free"?p.code:planeNames[Number(p.mode==="strike")][p.kit]||"Standard")+" · "+p.colour+" · "+(p.racks||[]).filter(Boolean).join(" / ")+(p.aiCover?" · AI":" · READY"))).join("\n");
    const thumbs=document.createElement("div");
    thumbs.className="squad-models";
    rosterPaint=squadModels(thumbs,list);
    roster.append(thumbs);
  }
  function publishRoster(){
    if(!link?.host)return;
    const list=[loadPilot(),...Array.from(squad,([seat,cfg])=>cfg||{seat,wait:true})].map(({seat,wait,aiCover,unit,duty,callsign,mode,code,kit,colour,rank,weapon,decal,racks})=>({seat,wait,aiCover,unit,duty,callsign,mode,code,kit,colour,rank,weapon,decal,racks}));
    showRoster(list);link.send("roster",list);
    ready=!!squad.size&&[...squad.values()].every(p=>p&&(!p.disconnected||p.aiCover));
    note.textContent=ready?"Squad ready · Launch when everyone can see their cockpit.":squad.size?"Waiting for pilots to ready up.":note.textContent;
    roomUI();
  }
  const wheel=find(".wheel");
  find(".orders").onclick=()=>wheel.hidden=!wheel.hidden;
  for(const button of wheel.children)button.onclick=()=>{wheel.hidden=true;radio.value=button.textContent;radio.onchange();};
  find(".watch").onclick=()=>{
    g.watch=((g.watch??-1)+1)%g.partners.length;
    g.chase=true;g.view="Wingman";paint();
  };
  radio.onchange=()=>{
    if(radio.value){if(remote)pending.call=radio.value;else transmit(g,radio.value);}
    radio.value="";dlg.focus();
  };
  const note=find(".room-note"),invite=find(".invite"),identity=find(".identity");
  const camera=find(".camera"),gear=find(".gear"),boost=find(".boost-jet");
  const handling=find(".handling"),weather=find(".weather-choice"),view=find(".view-choice");
  const drill=find(".drill"),flare=find(".flare");
  const sensitivity=find(".response"),invert=find(".invert"),practice=find(".practice input");
  const skip=find(".skip"),music=find(".music"),volume=find(".volume"),report=find(".report");
  // Only installed voices qualify. Never request a cloud synthesis service.
  const speech=window.speechSynthesis,speak=find(".voice");
  let localVoice,lastCall="",lastVoiceAt=-10000;
  function voiceOptions(){
    const installed=speech?.getVoices().filter(v=>v.localService&&/^en[-_]/i.test(v.lang))||[];
    localVoice=installed.find(v=>v.lang==="en-ZA")||installed[0];
    speak.disabled=!localVoice;
    find(".voice-info").textContent=localVoice?" · "+localVoice.name:" · No offline English voice available";
  }
  voiceOptions();
  speech?.addEventListener("voiceschanged",voiceOptions,opts);
  function radioVoice(g){
    if(!localVoice||!speak.checked||!speech||speech.speaking||speech.pending||muted)return;
    const cue=g.alert?"Missile inbound":g.radio?.until>g.t?g.radio.text:g.message?.until>g.t?g.message.text:"";
    if(!cue){lastCall="";return;}
    if(cue===lastCall||performance.now()-lastVoiceAt<3500)return;
    lastVoiceAt=performance.now();lastCall=cue;
    const call=new SpeechSynthesisUtterance(cue.replaceAll("·",",").slice(0,75));
    call.voice=localVoice;call.lang=localVoice.lang;call.rate=1.12;
    call.volume=Number(volume.value)*Number(dlg.querySelectorAll(".mix")[3].value)/10000;
    if(call.volume>0)speech.speak(call);
  }
  function mix(){audio.mix(Number(volume.value)/100,music.checked,Array.from(dlg.querySelectorAll(".mix"),m=>Number(m.value)/100));}
  dlg.querySelectorAll(".mix").forEach(el=>el.oninput=mix);
  volume.oninput=music.onchange=mix;
  function record(points){
    const box=find(".record");
    box.hidden=true;
    if(!g.operation||link)return;
    const key=["skyshield","best",profileKey,icao,g.r.end,g.mode,g.mode==="free"?g.code:"",g.operation,handling.value].join(".");
    try{
      let best=Number(localStorage.getItem(key))||0;
      if(points>best){best=points;localStorage.setItem(key,String(best));}
      box.hidden=!best;
      box.textContent="Personal best · "+best+" pts";
    }catch{/* Storage may be disabled for file URLs. The sortie still works. */}
  }
  const trial=find(".trial"),racks=[...dlg.querySelectorAll(".rack")];
  const gain=i=>Number(find(".gain"+i).value)/100;
  for(const el of dlg.querySelectorAll(".unit12,.emblem12,.fill12"))el.addEventListener("change",()=>{if(!link&&!running)select();});
  const aircraftResponse=()=>tourKey+".gain."+(mode==="free"?plane.value:mode+"."+kit.value);
  let responseKey="";
  sensitivity.addEventListener("change",()=>{try{localStorage.setItem(aircraftResponse(),sensitivity.value);}catch{}});
  const settings=()=>({...getUnit12(),aimHelp:+find(".help-aim").value/100,history:progress,fuel:find(".fuel").checked,arenaMode:arena.value,rank:find(".rank").textContent.split(" ")[0],
    racks:hardpoints(racks.map(el=>el.value),desk.profile().xp),tail:find(".tail").value,pattern:find(".pattern").value,keyScale:gain(4),
    modules:desk.gear(),decal:find(".decal").value,autoFire:find(".auto-fire").checked,fov:+find(".fov").value,teams:["teams","bases"].includes(arena.value),arena:!!arena.value,kit:arena.value?0:Number(kit.value),weapon:arena.value?"Standard":weapon.value,colour:livery.value,difficulty:difficulty.value,sensitivity:Number(sensitivity.value)/100*gain((link&&!link.host&&loadout.value?loadout.value:mode)==="strike"?1:0),invert:invert.checked,
    handling:handling.value,weather:weather.value,chase:view.value!=="Cockpit"});
  let orbitAngle=2.13,inspectPitch=-.225;
  plane.value="C172";
  function paint() {
    if(!renderer||!dlg.open||dlg.classList.contains("screening"))return;
    const w=dlg.clientWidth,h=dlg.clientHeight;
    if(!w||!h)return;
    g.visual=options.graphics(quality);
    if(slow>=2&&["Auto","Mobile","Battery saver"].includes(graphics.value)){
      g.visual.blur=0;g.visual.aa=0;
      g.visual.clouds=Math.min(.48,g.visual.clouds);
      g.visual.particles=Math.min(.4,g.visual.particles);
    }
    const scale=Math.min(devicePixelRatio,1.35,1600/w,1080/h);
    for(const el of [canvas,hud]) {
      const ratio=el===hud?scale:Math.min(1.85,2560/w,1600/h,quality*(g.visual.aa?1.5:1));
      const width=Math.round(w*ratio),height=Math.round(h*ratio);
      if(el.width!==width||el.height!==height){el.width=width;el.height=height;}
    }
    c.setTransform(scale,0,0,scale,0,0);
    find(".equipment").hidden=!menu.hidden||!!g.scene||!!g.down||g.competitive;
    for(const [i,b] of [...dlg.querySelectorAll("[data-aux]")].entries()){
      b.hidden=!g.racks?.[i];
      if(!b.hidden)b.textContent=(i+1)+" "+g.racks[i]+(g.readyIn[i]>0?" "+g.readyIn[i].toFixed(1):"");
    }
    find(".terrain-lock").hidden=!g.rotor;find(".terrain-lock").textContent=g.terrainHold?"H · 46 m":"H · Terrain";
    find(".missile").classList.toggle("ready",g.acquired>=.45 && g.ammo>0);
    const flareText=g.flareWait?"F "+g.flareWait.toFixed(1):"Flare";
    if(flare.textContent!==flareText)flare.textContent=flareText;
    const percent=Math.round(g.power*100);
    slider.querySelector("i").style.bottom=`calc(${percent}% - ${percent*.16}px)`;
    slider.setAttribute("aria-valuenow",percent);
    radio.hidden=find(".orders").hidden=!menu.hidden||(!link&&!g.ai)||!!g.scene||g.competitive;
    if(radio.hidden)wheel.hidden=true;
    find(".watch").hidden=!menu.hidden||!g.partners?.length||!!g.scene||g.competitive;
    chartToggle.hidden=!menu.hidden||!!g.scene;
    if(chartToggle.hidden)chart.hidden=true;
    if(!chart.hidden)tactical(board,g);
    skip.hidden=!menu.hidden||!g.scene||!!remote;
    const wasHidden=bar.hidden;
    bar.hidden=!menu.hidden||!!g.scene||!!g.down;
    camera.hidden=!menu.hidden||!!g.scene;
    gear.hidden=!menu.hidden||g.fixed||!!g.scene||!!g.down;
    boost.hidden=!g.jet;
    find(".layout").hidden=bar.hidden;
    find(".tools12").hidden=bar.hidden||g.competitive;
    if(bar.hidden||g.competitive)assistPanel.hidden=true;
    find("[data-cmd=home]").textContent=g.returning?"Cancel landing":"Return & land";
    find("[data-cmd=track]").disabled=g.mode==="free";
    find("[data-cmd=track]").textContent=g.track?"Stop tracking":"Track target";
    if(!assistPanel.hidden){
      for(const b of assistPanel.querySelectorAll("[data-cmd]")){
        const cmd=b.dataset.cmd;
        if(["roll","loop","burn13"].includes(cmd))b.hidden=!g.jet;
        if(["roll","loop","left","right","home"].includes(cmd))b.disabled=!g.air;
        if(cmd==="burn13")b.textContent="Burner "+(g.burnSelect||2);
        b.setAttribute("aria-pressed",String(cmd===(g.sensor||"Normal")||cmd==="level13"&&!!g.stabilise));
      }
    }
    const coach=find(".coach12");
    const hint=g.snared>g.t?"CAPTURE BEAM · FLARE":g.goAround>g.t?"GO AROUND":g.manoeuvre?g.manoeuvre.type.toUpperCase():g.returning?(g.returning===1?"RTB · EXTENDING":"FINAL · AUTO LAND"):g.track?"TRACK · STEER TO CANCEL":
      g.operation==="training"?["↑ POWER","↑ LIFT","↔ LEVEL","↗ MAP","ASSIST · RETURN"][g.stage]:"";
    coach.hidden=bar.hidden||!hint;if(hint)coach.textContent=hint;
    if(bar.hidden&&bar.classList.contains("arrange"))options.finish();
    if(wasHidden&&!bar.hidden)options.position();
    liftOff.hidden=bar.hidden||g.air||g.takeoff||g.competitive||g.speed>2||bar.classList.contains("arrange");
    const gearLabel=g.gear===1?"Gear ↓":g.gear===0?"Gear ↑":"Gear …";
    if(gear.textContent!==gearLabel)gear.textContent=gearLabel;
    gear.disabled=!g.air;
    zoom.hidden=!menu.hidden||!g.rotor||!!g.scene||!!g.down;
    zoom.textContent=g.zoom?"1×":"Zoom";
    find(".stats").hidden=!meters.checked||!menu.hidden;
    if(meters.checked)options.diagnostics(fps,link?.latency,canvas.width,canvas.height);
    const nextCamera=g.chase?"Cockpit":"Chase";
    if(camera.textContent!==nextCamera)camera.textContent=nextCamera;
    g.hangar=!menu.hidden;
    g.orbit=orbitAngle;g.inspect=Number(find(".inspect").value)/100;g.inspectPitch=inspectPitch;
    g.hudScale=Number(find(".hud-scale").value)/100;g.hudOffset=Number(find(".hud-offset").value)/100;
    hud.style.opacity=Number(find(".hud-fade").value)/100;
    g.detail=quality;
    const project=renderer.draw(g,w,h);
    if(running&&menu.hidden)tape?.thumbnail?.(canvas);
    if(menu.hidden)instruments(c,g,w,h,project);else c.clearRect(0,0,w,h);
    const text=`${icao} / ${g.r.end} · ${g.arena?"DOGFIGHT":g.operation?operations[g.operation].title:g.practice?"FINAL WAVE":g.mode==="free"?g.code:g.drill?"DRILL · "+species[g.drill].name:g.wave?`WAVE ${g.wave}/4 · ${g.score} PTS`:"TAKEOFF"}`;
    const caption=link?(names[link.seat])+" · "+text:text;
    if(status.value!==caption)status.value=caption;
  }
  function flightControls(p){
    stick.classList.toggle("rotor",p.rotor);
    const trim=find(".trim");
    for(const [button,side,key] of [[trim.firstElementChild,"left",p.rotor?"Q":"A"],[trim.lastElementChild,"right",p.rotor?"E":"D"]]){
      button.dataset.key="Key"+key;
      button.textContent=p.rotor?(key==="Q"?"◀ Tilt":"Tilt ▶"):(key==="A"?"◀":"▶");
      button.title=(p.rotor?"Tilt ":"Yaw ")+side+" ("+key+")";
      button.setAttribute("aria-label",button.title);
    }

    slider.classList.toggle("rotor",p.rotor);
    find(".brake").textContent=p.rotor?"Hover":"Brake";
  }
  function select() {
    report.hidden=true;retry.hidden=true;resumePoint=null;
    if(g?.result){
      find("h2").innerHTML="SKYSHIELD <em>ZA</em>";
      launch.textContent="Start on runway";
    }
    const code=plane.value,p=profile(code,mode);
    if(responseKey!==aircraftResponse()){
      responseKey=aircraftResponse();
      try{sensitivity.value=localStorage.getItem(responseKey)||"100";}catch{}
    }
    const combat=mode!=="free";
    if(!combat||link||arena.value)trial.checked=false;
    trial.disabled=!combat||!!link||!!arena.value;
    desk.configure((link&&!link.host&&loadout.value?loadout.value:mode)==="strike",trial.checked);
    find(".practice").hidden=find(".systems").hidden=!combat;
    if(drill.dataset.aircraftMode!==mode){
      const previous=drill.dataset.aircraftMode===""?drill.value:"";
      drill.dataset.aircraftMode=mode;
      const roles=p.rotor?["scorpion13","kraken","sentinel","crawler","walker","generator","artillery","jammer","burrow","siege","harvester","nest","colossus"]:["spectre13","widow","warbringer","hydra","kraken","sentinel","prime13","phantom12","razor","queen","tempest12","reaper12","behemoth","overlord","mk2","wraith","titan","leviathan","caller","scout","interceptor","bomber","ghost","gunship","swarm","guard","elite","destroyer"];
      const missions=combat?[p.rotor?"blackout":"scramble","tempest","breach"]:["trail"];
      missions.push("training","formation");
      if(combat)missions.push("survival","defence","invasion","vip12","capture12","muster12");
      if(mode==="strike")missions.push("extraction","rescue13","rush13");
      if(!combat)missions.push("diversion");
      if(mode==="intercept")missions.push("race","rush13","fuel13","deck13");
      drill.replaceChildren(new Option(combat?"Campaign · Four waves":"Free flight",""),
        ...Object.entries(tour).map(([id,m],i)=>new Option((progress[id]?"★ ":"")+String(i+1).padStart(2,"0")+" · "+m.title+(m.airport?" / "+m.airport:""),id)),
        ...(Object.keys(progress).length>=3&&combat?[new Option("Challenge · Night patrol","nightwatch")]:[]),
        ...missions.map(id=>new Option("Mission · "+operations[id].title,id)),
        ...(combat?roles:[]).map(id=>new Option("Drill · "+species[id].name,id)));
      if(previous&&[...drill.options].some(o=>o.value===previous))drill.value=previous;
    }
    drill.disabled=!!link||!!arena.value||combat&&practice.checked;
    if(trial.checked){practice.checked=false;drill.disabled=true;}
    const subject=trial.checked?"training":combat&&practice.checked?"carrier":drill.value;
    const operation=operations[subject]?subject:null;
    find(".briefing").hidden=!tour[operation];
    if(tour[operation])find(".briefing").textContent=`${tour[operation].iron?"IRON HORIZON":tour[operation].supercell?"SUPERCELL":tour[operation].thunder?"THUNDERSTRIKE":"ZA CAMPAIGN"}  /  ${Object.keys(progress).length} of 45 complete  ·  ${progress[operation]||"Unranked"}  ·  ${Object.keys(progress).length>=3?"Night patrol unlocked":"Earn 3 medals for Night patrol"}`;
    if(tour[operation]){
      const briefing=find(".briefing"),targets=tour[operation].team||[];
      if(tour[operation].supercell||tour[operation].iron)briefing.append(document.createElement("br"),
        (getUnit12().unit||"Defence flight")+" · "+(find(".fill12").checked?"AI cover enabled":"AI cover off"));
      if(tour[operation].thunder)briefing.append(document.createElement("br"),[
        progress.dawn?"Long radar":"Short radar",progress.coastal?"Nest destroyed":"Reinforcements active",
        progress.one?"Rescue wing online":"No rescue wing",progress.city?"Fast repairs":"Standard repairs"].join(" · "));
      const route=gates=>gates.map((_,i)=>[28+i*74/Math.max(1,gates.length-1),13+((i+operation.length)*17)%25]);
      const pts=route(targets.length?targets:["","","",""]);
      briefing.insertAdjacentHTML("afterbegin",`<svg viewBox="0 0 115 50" aria-hidden="true"><rect width="115" height="50" rx="6" fill="#061e31"/><circle cx="57" cy="25" r="22" fill="none" stroke="#385e73"/><path d="M10 40 L17 27" stroke="#ebf6ff" stroke-width="4"/><polyline class="route" points="13,34 ${pts.join(" ")}" fill="none" stroke="#70f7d3"/>${pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="${targets.length?"#ff907e":"#74ffe5"}"/>`).join("")}</svg>`);
      briefing.append(document.createElement("br"),"Bonus · "+optionalGoal(operation)+" / "+tour[operation].limit+"s");
    }
    const info=operation?operations[operation]:species[subject];
    find(".brief").textContent=(info?info.brief+" ":"")+(p.rotor?"← → pan · ↑ ↓ pitch · Q / E tilt · B hover":"")+
      (combat?(p.rotor?" · ":"")+"T target · F flares":"");
    flightControls(p);
    plane.parentElement.hidden=mode!=="free";
    find("aside").style.gridTemplateColumns=mode==="free"?"minmax(0,1fr) auto":"1fr";
    find(".amount").textContent=sensitivity.value+"%";
    find(".training").textContent=(p.rotor?
      "W / S adjusts collective. Above 54% lifts straight up, below 46% descends. B hovers. Tilt forward (↑) to move. Left/right arrows, A/D or horizontal drag turn the nose. Q/E tilt sideways without turning. ":
      "W / S adjusts power. Pull (↓) at rotation speed. B brakes. "+(p.jet?"Hold pitch for a loop or roll through 360°. ":""))+
      (p.rotor?"":"Arrows change pitch and bank. A / D steers. ")+"Attitude holds. L levels, P pauses, R restarts. Wheel or slider adjusts power. Drag up to pitch up, or use the thumbstick. Invert reverses pitch for all inputs. C switches cockpit/chase. V cycles cameras. Drag the view in Free look. Z toggles helicopter zoom. "+
      (p.jet?"Hold Shift for afterburner. ":"")+(p.fixed?"":"G toggles gear in flight. ")+
      (handling.value==="Simulation"?"Simulation adds inertia and energy loss in turns. ":"")+
      (mode==="free"?" Stay within 29 km. Return for a gentle landing.":
      " Space / left-click fires guns. M / right-click launches missiles on lock. T cycles radar contacts. F diverts incoming missiles for a moment, then recharges for six seconds. Destroy the shield generator first. Defend the runway from bombers.");
    for(const b of dlg.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode));
    find(".missile").hidden=find(".fire").hidden=mode==="free";
    if(!renderer)return;
    find(".auto-fire").disabled=!!arena.value||operation==="race";
    g=new Flight(field,terrain,mode,code,strip.value,(n,where)=>{if(!muted)audio.effect(n,where);},{...settings(),operation});
    g.trial=trial.checked;g.view=view.value;
    const planeName=g.mode==="free"?g.code:planeNames[Number(!!g.rotor)][g.kit];
    find(".preview").textContent=planeName+"   /   "+Math.round(g.top*1.944)+" kt cruise limit   ·   "+g.maxHull+" hull   ·   "+(g.rotor?"VTOL":"rotate "+Math.round(g.rotate*1.944)+" kt");
    const mx=desk.profile().mastery?.[planeName]||0;g.victories=desk.profile().airKills?.[planeName]||0;
    find(".mastery").textContent=g.trial?"Test flight · Flight school · Awards disabled":planeName+" · Mastery "+(1+Math.floor(mx/300))+" · "+mx+" XP · "+g.victories+" kills";
    const base=profile(code,mode);
    const values=[["Speed",g.top/base.top,1.5],["Handling",g.sensitivity/(Number(sensitivity.value)/100),1.5],["Armour",g.maxHull/100,1.6]];
    find(".compare").innerHTML=values.map(([name,v,scale])=>`<div>${name} ${Math.round(v*100)}%<i class="meter"><span style="width:${Math.min(100,v/scale*100)}%"></span></i></div>`).join("");
    find(".pilot-spec").textContent=g.mode==="free"?"Guide aircraft are unarmed. Combat upgrades apply to jets and attack helicopters.":g.arena?"Dogfight uses a standard jet and missiles for every pilot.":g.weapon+"   ·   "+({Standard:"8 damage / 880 m/s",Dart:"6 damage / 1280 m/s",Hammer:"12 damage / 640 m/s"})[g.weapon];
    if(arena.value)find(".brief").textContent=arena.value==="teams"?"Blue vs Red · Alternating seats · First team to 5 kills or highest after 5 minutes.":"Competitive jets · Host or join a room. First to 3 kills or highest after 5 minutes. Climb above 12 m to engage. Six-second respawns.";
    if(arena.value==="bases")find(".brief").textContent="Fly over the opposing base below 260 m, within 380 m, and fire guns. Destroy it before the other team destroys yours.";
    if(arena.value==="last")find(".brief").textContent="Elimination · Last surviving pilot wins. No respawns.";
    g.practice=combat&&practice.checked;
    g.drill=combat&&!g.practice&&!operation&&drill.value||null;
    record();
    paint();
  }
  function tick(now) {
    if(!running||!dlg.open)return;
    const elapsed=now-last;
    if(graphics.value==="Battery saver"&&elapsed<32){frame=requestAnimationFrame(tick);return;}
    fps=fps*.88+.12*1000/Math.max(1,elapsed);
    if(["Auto","Mobile","Battery saver"].includes(graphics.value)){
      slow=elapsed>37?slow+(elapsed>60?2:1):Math.max(0,slow-1);
      fast=elapsed<21?fast+1:0;
      if(quality>.5&&slow>=6){quality=Math.max(.5,quality*.8);slow=fast=0;controlsAt=now;}
      if(fast>=75&&now-controlsAt>3500){quality=Math.min(graphics.value==="Mobile"?.86:graphics.value==="Battery saver"?.62:1,quality+.08);controlsAt=now;fast=0;}
    }
    const prevFlight=g;
    gamepad();
    ax||=mobile.axis(0);ay||=mobile.axis(1);
    if(!running||g!==prevFlight)return;
    let dt=Math.min(.16,(now-last)/1000);last=now;
    // Preserve short taps even if the WebView renders slower than input.
    while(dt>0){
      const part=Math.min(dt,1/60);
      const priorScene=g.scene;
      const input=pressed.size||padKeys.size?new Set([...keys,...pressed,...padKeys]):keys;
      if(duo)duo.step(part,input,sx||ax,sy||ay);
      else if(!remote)g.step(part,input,sx||ax,sy||ay);
      else if(pressed.size)sendControl(input);
      if(!remote)tape?.record(g,part);
      if(!link&&tour[g.operation]&&!g.result&&g.checkpoint>(resumePoint?.level||0)){
        resumePoint=takeCheckpoint(g);resumePoint.level=g.checkpoint;
      }
      dt-=part;pressed.clear();
      if(!priorScene&&g.scene)resetInput();
    }
    if(!link)autoSlot.checkpoint(g,icao,profileKey);
    if(remote){remote.smooth();tape?.record(g,Math.max(0,Math.min(.16,elapsed/1000)));}
    if(link&&performance.now()>=nextSend){
      nextSend=performance.now()+link.interval;
      if(duo&&g.partners.length)link.send("frame",duo.frames());
      else if(remote)sendControl(keys);
    }
    if(find(".vibrate12").checked&&g.hit>.29&&!(g.buzz>g.t)){
      g.buzz=g.t+.32;try{navigator.vibrate?.(45);}catch{}
    }
    if(!muted){audio.update(g);radioVoice(g);}
    paint();
    if(g.result && !(g.finale>0)) {
      if(duo&&g.partners.length)link.send("end",duo.frames());
      duo=remote=null;
      running=false;resetInput();gear.hidden=camera.hidden=true;
      menu.hidden=false;hangar.hidden=bar.hidden=pause.hidden=true;
      menu.scrollTop=0;
      skip.hidden=true;
      if(!link)autoSlot.finish(g,profileKey).then(savedLabel);
      if(g.recovered)flightStore(profileKey,"clear").then(savedLabel).catch(()=>{});
      const result=debrief(g);
      g.secondary=bonusMet(g);
      retry.hidden=!!g.win||!resumePoint||!!link;
      review.hidden=!tape?.frames.length;
      const earned=retry.hidden&&!g.trial?desk.award(g):0;
      report.hidden=false;
      report.textContent=(g.arena?"Dogfight · "+Math.ceil(g.elapsed)+"s":result.summary)+" · +"+earned+" XP";
      const table=document.createElement("div");table.className="scores";
      for(const title of ["PILOT","KILLS","AST","LOST","HITS","SAVE"]){
        const el=document.createElement("b");el.textContent=title;table.append(el);
      }
      for(const p of [g,...(g.partners||[])].sort((a,b)=>b.kills-a.kills||(a.id||0)-(b.id||0))){
        for(const v of [p.callsign||"You",p.kills,p.assists,p.losses,p.fired?Math.round(p.hits*100/p.fired)+"%":"–",p.rescues]){
          const el=document.createElement("span");el.textContent=v??0;table.append(el);
        }
      }
      report.append(table);
      if(g.win&&tour[g.operation]){
        const rank=["Bronze","Silver","Gold","Platinum"];
        if(rank.indexOf(result.rank)>rank.indexOf(progress[g.operation]))progress[g.operation]=result.rank;
        try{localStorage.setItem(profileKey,JSON.stringify(progress));}catch{}
        drill.dataset.aircraftMode="";
      }
      if(!g.trial)record(g.win?result.points:0);
      find("h2").textContent=g.result;
      if(link)roomUI();
      launch.textContent=link?(link.host?"Fly again together":"Waiting for host"):"Fly again";
      paint();
      setTimeout(()=>{if(!running)audio.pause();},1200);
      return;
    }
    frame=requestAnimationFrame(tick);
  }
  function resume() {
    saveControls.hidden=true;
    cancelAnimationFrame(frame);find(".paused").textContent="Paused";find(".paused").hidden=true;running=true;last=performance.now();pause.textContent="Pause";
    if(!muted)audio.start();
    frame=requestAnimationFrame(tick);
  }
  function pausedPad(){
    if(running||!dlg.open||!menu.hidden)return;
    let pad;
    try{pad=navigator.getGamepads?.()?.[0];}catch{}
    const i=desk.buttons().indexOf("KeyP");
    if(i>=0&&pad?.buttons[i]?.pressed){
      if(!lastPad.has(i)){lastPad.add(i);pause.click();}
    }else lastPad.delete(i);
    if(!running)frame=requestAnimationFrame(pausedPad);
  }
  function hold() {
    if(!running)return;
    assistPanel.hidden=true;
    saveControls.hidden=!!link||!!g.trial||g.competitive||!!g.result;
    find(".save-notice").textContent="";
    running=false;cancelAnimationFrame(frame);audio.pause();resetInput();duo?.reset();pending={};pause.textContent="Resume";find(".paused").hidden=false;
    frame=requestAnimationFrame(pausedPad);
  }
  function start(network=false){
    if(!renderer)return;
    if(arena.value&&!network){if(!link)connect(true);return;}
    quality=({"Battery saver":.57,Mobile:.78,Low:.5,Medium:.75,High:1,Ultra:1.35})[graphics.value]||1;
    for(const el of dlg.querySelectorAll("details"))el.open=false;
    desk.save();chart.hidden=true;
    hold();if(!network||link.host)audio.close();mix();menu.hidden=true;select();hangar.hidden=pause.hidden=bar.hidden=false;
    if(network){
      reduceButtons(false);
      const self=link.host?loadPilot():otherSettings.pilot;
      if(!link.host){
        const before=g;
        g=new Flight(field,terrain,self.mode,self.code,strip.value,before.effect,{...settings(),operation:before.operation});
        g.view=view.value;g.practice=before.practice;g.drill=before.drill;
        remote=receiver(g);g.second=true;
      }
      g.callsign=self.callsign;g.colour=self.colour;
      g.duty=self.duty;
      if(link.host){
        g.shape=shape.value;g.friendlyFire=find(".friendly input").checked;
        duo=formation(g,[...squad.values()]);
      }
      flightControls(g);
      find(".systems").hidden=find(".missile").hidden=find(".fire").hidden=g.mode==="free";
    }
    if(!network&&!g.competitive&&find(".ai").checked){
      const bot=new Flight(field,terrain,g.mode,g.code,g.r.end);
      Object.assign(bot,g.r.point(20,-14),{callsign:find(".wing-style").value,colour:"Amber",side:-1});
      g.callsign="Lead";g.ai=bot;g.partners=[bot];g.orderMode="Cover me";
    }
    if(g.easy){g.takeoff=true;if(g.rotor)g.terrainHold=true;}
    mobile.recenter();
    lastCall="";lastVoiceAt=-10000;
    tape=flightTape(icao,g.r.end);review.hidden=true;
    nextSend=0;pending={};
    dlg.focus();resume();options.position();
  }
  function resetInput() {
    keys.clear();pressed.clear();steering=null;sx=sy=0;ghostStick.hidden=true;if(g)g.glance=null;stick.querySelector("i").style.transform="";
  }
  function back(){
    review.hidden=!tape?.frames.length;
    if(!link)savedLabel();
    duo=remote=null;resetInput();
    reduceButtons(false);hold();saveControls.hidden=assistPanel.hidden=true;menu.hidden=false;hangar.hidden=pause.hidden=bar.hidden=find(".paused").hidden=true;
    find("h2").innerHTML="SKYSHIELD <em>ZA</em>";launch.textContent="Start on runway";select();
  };
  hangar.onclick=()=>{link?.send("hangar");back();roomUI();};
  function steer(e) {
    if(!running||steering!==e.pointerId)return;
    if(e.currentTarget===pad && g.view!=="Free look"&&e.pointerType==="mouse" && g.mode!=="free"){
      if(e.buttons&1)keys.add("Space");else keys.delete("Space");
      if(e.buttons&2)keys.add("KeyM");else keys.delete("KeyM");
    }
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
    if(g.glance){g.glance.x=clamp(dx/130,-1.65,1.65);g.glance.y=clamp(-dy/170,-.9,.95);return;}
    const size=stick.clientWidth*.33;
    const divisor=Math.max(Math.hypot(dx,dy),origin.radius);
    if(g.view==="Free look"&&e.currentTarget===pad){
      g.lookX=clamp(dx/180,-2.9,2.9);g.lookY=clamp(-dy/230,-1,1);return;
    }
    const rate=gain(e.pointerType==="touch"?3:2);
    sx=clamp(dead(dx/divisor)*rate,-1,1);sy=clamp(dead(-dy/divisor)*rate,-1,1);
    if(!ghostStick.hidden)ghostStick.firstChild.style.transform=`translate(${sx*34}px,${sy*34}px)`;
    stick.querySelector("i").style.transform=`translate(${sx*size}px,${-sy*size}px)`;
  }
  function press(key){
    if(key==="KeyH"&&g.rotor){if(remote)pending.terrain=true;else g.terrainHold=!g.terrainHold;return;}
    if(key==="KeyT"){if(g.mode!=="free"){if(remote)pending.target=true;else g.cycleTarget();}return;}
    keys.add(key);
    if(["Space","KeyM","KeyB","KeyL","KeyF","Digit1","Digit2"].includes(key))pressed.add(key);
  }
  pad.oncontextmenu=e=>e.preventDefault();
  pad.onmousedown=e=>{
    if(running&&g.view!=="Free look"&&g.mode!=="free")press(e.button===2?"KeyM":"Space");
  };
  pad.onmouseup=e=>keys.delete(e.button===2?"KeyM":"Space");
  const ghostStick=find(".float-stick");
  for(const el of [pad,stick]){
    el.onpointerdown=e=>{
      if(!running||steering!==null)return;
      e.preventDefault();steering=e.pointerId;el.setPointerCapture(e.pointerId);
      if(el===pad&&e.pointerType==="touch"){
        if(!g.chase&&e.clientY<dlg.clientHeight*.42&&find(".swipe13").checked)g.glance={x:0,y:0};
        else if(find(".float13").checked){
          ghostStick.hidden=false;ghostStick.style.left=e.clientX+"px";ghostStick.style.top=e.clientY+"px";
        }
      }
      const rect=stick.getBoundingClientRect();
      origin=el===stick?{x:rect.x+rect.width/2,y:rect.y+rect.height/2,radius:rect.width*.33}:
        {x:e.clientX,y:e.clientY,radius:Math.min(105,dlg.clientHeight*.2)};
      if(el===pad && g.view!=="Free look"&&g.mode!=="free" && e.pointerType==="mouse")press(e.button===2?"KeyM":"Space");
      steer(e);
    };
    el.onpointermove=steer;
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{
      if(e.pointerId!==steering)return;
      steering=null;sx=sy=0;ghostStick.hidden=true;if(g)g.glance=null;stick.querySelector("i").style.transform="";
      if(el===pad && e.pointerType==="mouse"){keys.delete("Space");keys.delete("KeyM");}
    };
  }
  function throttle(e) {
    if(!running||!slider.hasPointerCapture(e.pointerId))return;
    const rect=slider.getBoundingClientRect();
    changePower((rect.bottom-e.clientY-8)/(rect.height-16));
  }
  slider.onpointerdown=e=>{e.preventDefault();slider.setPointerCapture(e.pointerId);throttle(e);};
  slider.onpointermove=throttle;
  dlg.addEventListener("wheel",e=>{
    if(!running||!e.deltaY||e.ctrlKey)return;
    e.preventDefault();e.stopPropagation();
    changePower(g.power-.06*Math.sign(e.deltaY));
  },{passive:false});
  function changePower(value){
    g.returning=0;g.takeoff=false;g.terrainHold=false;
    g.power=clamp(value,0,1);
    if(remote)pending.power=g.power;
  }
  function sendControl(input){
    if(link?.send("input",controlPacket(new Set([...input,...padKeys]),sx||ax,sy||ay,pending)))pending={};
  }
  function roomUI(){
    const active=!!link;
    find(".flight12").hidden=active;
    find(".poll").hidden=!active;
    find(".delay").parentElement.hidden=!link?.host;
    find(".vote-open").hidden=!link?.host||!!arena.value||mode==="free"||polling;
    find(".library").hidden=active;find(".profile-actions").hidden=active;
    arena.disabled=slot.disabled=active;
    kit.disabled=weapon.disabled=!!arena.value||active&&!link.host&&ready;
    find(".ai").disabled=active||!!arena.value;
    find(".pilot").hidden=roster.hidden=!active;
    loadout.parentElement.hidden=!!link?.host;
    find(".friendly").hidden=!link?.host||!!arena.value;
    const duty=find(".duty");duty.disabled=!!link?.host||ready||!!arena.value;
    duty.options[0].disabled=!link?.host;
    if(link?.host)duty.selectedIndex=0;else if(!duty.selectedIndex)duty.selectedIndex=1;
    for(const input of [callsign,paintChoice,loadout])input.disabled=active&&!link.host&&ready||input===loadout&&(!!arena.value||drill.value==="race");
    identity.title="Room code";
    // Keep the shared launch next to the room status, without covering setup controls.
    if(active)find(".crew").after(launch);
    else find("article").append(launch);
    for(const el of [find(".host"),find(".join"),invite]){
      el.hidden=active;el.disabled=!renderer;
    }
    for(const el of dlg.querySelectorAll(".callout select,[data-mode],.plane,.strip,.handling,.weather-choice,.difficulty,.practice input,.drill")){
      el.disabled=active||!!arena.value&&(el.matches("[data-mode],.drill,.practice input"))||el===drill&&mode!=="free"&&practice.checked;
    }
    if(!active)find(".mission13").hidden=true;
    identity.hidden=find(".leave").hidden=!active;
    identity.textContent=active?names[link.seat]+"  "+link.room:"";
    launch.disabled=!renderer||active&&(link.host?!ready:ready||!otherSettings.synced);
    launch.textContent=!active?(arena.value?"Host dogfight":"Start on runway"):link.host?(ready?"Launch together":"Waiting for pilot two"):
      ready?"Waiting for host":otherSettings.synced?"Ready to fly":"Connecting…";
  }
  function leaveRoom(reason=""){
    migration=null;
    clearTimeout(clockHandle);counter.hidden=true;countUntil=0;rosterPaint=null;poll(false);
    const previous=link;
    link=null;ready=false;otherSettings={};squad.clear();
    previous?.close();
    if(duo||remote)back();
    if(!running&&g?.partner)select();
    roomUI();note.textContent=reason;
  }
  function launchAt(at){
    clearTimeout(clockHandle);
    const current=link;countUntil=at;
    function count(){
      if(!dlg.open||link!==current)return;
      const left=countUntil-Date.now();
      if(left<=0){counter.hidden=true;countUntil=0;start(true);return;}
      counter.hidden=false;counter.textContent=Math.ceil(left/1000);clockHandle=setTimeout(count,Math.min(150,left));
    }
    count();
  }
  function launchTeam(){
    if(!link?.host||!ready||countUntil)return;
    poll(false);
    const at=find(".delay").checked&&!running?Date.now()+3000:0;
    link.send("start",{at});launchAt(at);
  }
  function receive(kind,data,seat){
    if(!link)return;
    if(kind==="setup"&&!link.host&&migration&&data?.mode){
      const info={...otherSettings.pilot,seat:link.seat,former:migration.former};
      otherSettings.pilot=info;migration=null;remote=receiver(g);ready=true;roomUI();link.send("ready",info);return;
    }
    if(kind==="setup"&&!link.host&&data?.joinSeat){
      if(data.joinSeat===link.seat&&!remote&&ready){start(true);if(data.paused)hold();}
      return;
    }
    if(kind==="setup"&&!link.host&&data?.poll){poll(true);return;}
    if(kind==="setup"&&!link.host&&data?.tally!=null){find(".tally").textContent=data.tally;return;}
    if(kind==="setup"&&!link.host&&data?.choice){
      poll(false);practice.checked=false;drill.value=data.choice;ready=false;select();roomUI();
      note.textContent="Mission updated · Ready up again.";return;
    }
    if(kind==="ready"&&link.host&&data?.vote!=null){if(polling)tally(seat,data.vote);return;}
    if(kind==="joined"&&link.host){
      seat=data;
      if(!squad.has(seat))squad.set(seat,null);
      publishRoster();
      link.send("setup",{medals:Object.keys(progress).length,arena:arena.value,mode,code:plane.value,strip:strip.value,mission:drill.value,
        practice:practice.checked,difficulty:difficulty.value,handling:handling.value,weather:weather.value});
    }else if(kind==="roster"&&!link.host){showRoster(data);}
    else if(kind==="offline"){
      if(running)hold();
      if(link.host){
        if(duo){
          const current=duo;
          for(const p of squad.values())if(p)p.disconnected=true;
          setTimeout(()=>{
            if(current!==duo)return;
            for(const [id,p] of squad)if(!p||p.disconnected)squad.delete(id);
            if(squad.size<g.partners.length){hangar.click();publishRoster();}
          },30000);
        }else squad.clear();
        ready=false;roomUI();
      }
      note.textContent="Reconnecting…";find(".paused").textContent="Reconnecting…";
    }else if(kind==="online"){
      find(".paused").textContent="Paused";
      note.textContent="Connected · Waiting for squad.";
      if(!link.host&&ready)link.send("ready",otherSettings.pilot);
    }else if(kind==="departed"&&link.host){
      if(duo){
        const was=squad.get(data);
        if(!was){squad.delete(data);publishRoster();return;}
        const autoResume=running;
        if(running)pause.click();
        was.disconnected=true;ready=false;
        if(!g.competitive){
          const team=duo;
          setTimeout(()=>{
            if(duo!==team||!link?.host||!was.disconnected||squad.get(data)!==was)return;
            was.aiCover=true;team.cover(data,true);publishRoster();
            if(ready&&autoResume&&!running){link.send("resume");resume();}
          },12000);
        }
        find(".paused").textContent="Waiting for "+was.callsign+" to reconnect…";
        note.textContent="Pilot disconnected · Waiting for rejoin.";
        setTimeout(()=>{if(was?.disconnected&&!was.aiCover&&squad.get(data)===was){squad.delete(data);hangar.click();publishRoster();}},30000);
      }else{squad.delete(data);note.textContent="Pilot left. Invite another or leave for solo.";publishRoster();}
    }else if(kind==="setup"&&!link.host&&data.denied){
      if(data.denied===link.seat)leaveRoom("Flight in progress. Join in the hangar.");
    }else if(kind==="setup"&&!link.host&&!otherSettings.synced){
      if(!modes.some(([m])=>m===data.mode)||!typeCodes.includes(data.code)||
        !field.some(r=>r.end===data.strip))throw Error("Invalid flight setup");
      selectSlot(link.seat+1);otherSettings.medals=Number(data.medals)||0;
      arena.value=["duel","teams","bases","last"].includes(data.arena)?data.arena:"";
      mode=data.mode;strip.value=data.strip;plane.value=data.code;
      difficulty.value=data.difficulty;weather.value=data.weather;handling.value=data.handling;practice.checked=!!data.practice;
      select();drill.value=data.mission;
      if(drill.selectedIndex<0&&data.mission==="nightwatch"){drill.add(new Option("Challenge · Night patrol","nightwatch"));drill.value="nightwatch";}
      if(drill.selectedIndex<0)throw Error("Unknown mission");
      select();otherSettings.synced=true;
      note.textContent="Joined · Check the mission and press Ready to fly.";
      roomUI();
    }else if(kind==="ready"&&link.host){
      const info=pilot(seat,data);
      if(migration){
        info.former=data.former;
        squad.set(seat,info);publishRoster();
        if(ready&&squad.size>=migration.expected)continueMission();
        return;
      }
      if(duo){
        const prior=[...squad].find(([,p])=>p?.token===info.token);
        if(!prior){
          if(g.competitive||g.pilots.length>=4||squad.get(seat)){link.send("setup",{denied:seat});return;}
          duo.add(info,true);squad.set(seat,info);publishRoster();
          link.send("setup",{joinSeat:seat,paused:!running});
          link.send("frame",duo.frames());return;
        }
        if(prior[0]!==seat){
          duo.reseat(prior[0],seat);
          const swapped=squad.get(seat);
          if(swapped)squad.set(prior[0],{...swapped,seat:prior[0]});
          else squad.delete(prior[0]);
        }
      }
      if(duo){duo.cover(seat,false);link.refresh();}
      squad.set(seat,info);publishRoster();
      if(duo&&running)link.send("resume");
      if(duo&&ready)find(".paused").textContent="Squad connected · Resume";
    }else if(kind==="start"&&!link.host&&ready){poll(false);launchAt(data?.at||0);}
    else if(kind==="input"&&duo&&running)duo.input(data,seat);
    else if((kind==="frame"||kind==="end")&&remote){
      remote.apply(data);
      if(kind==="end"&&!running)resume();
    }else if(kind==="pause"&&running)hold();
    else if(kind==="resume"&&!running&&menu.hidden){if(duo&&!ready)link.send("pause");else resume();}
    else if(kind==="hangar"){back();roomUI();}
  }
  // The lowest surviving seat promotes the last authoritative co-op frame.
  // Competitive matches restart in the hangar to preserve team assignments.
  let migration=null;
  function continueMission(){
    if(!migration||!link?.host)return;
    const records=[];
    for(const [seat,cfg] of squad){
      if(!cfg)return;
      const saved=migration.saved.find(p=>p.seat===cfg.former);
      if(!saved)return;
      records.push({...cfg,saved});
    }
    const old=migration;
    migration=null;
    const reserves=g.reserves;
    duo=promote(g,records);remote=null;g.reserves=reserves;
    if(old.wasRunning){link.send("resume");resume();}
    else find(".paused").textContent="You now host · Resume";
    ready=true;roomUI();
  }
  function migrate(current,reason){
    if(link!==current)return;
    if(migration){leaveRoom("Transfer interrupted · rejoin from the hangar");return;}
    const successor=Math.min(...rosterSeats.filter(n=>n>0));
    const canMove=!current.host&&dlg.open&&rosterSeats.includes(current.seat)&&Number.isFinite(successor)&&
      /Host disconnected|Reconnect timed out|No response/.test(reason);
    const takeOver=current.seat===successor;
    if(canMove&&remote&&!g.competitive&&!g.result&&g.partner&&g.stats){
      const wasRunning=running||find(".paused").textContent.startsWith("Reconnecting");
      hold();link=null;squad.clear();ready=false;chart.hidden=true;
      migration={deadline:performance.now()+18000,wasRunning,former:current.seat,saved:g.partners.slice(1).map(p=>({...p,missiles:[]})),expected:rosterSeats.filter(n=>n>0&&n!==current.seat).length};
      if(takeOver){mode=g.mode;plane.value=g.code;callsign.value=g.callsign;paintChoice.value=g.colour;remote=null;}
      find(".paused").textContent="Host lost · Transferring flight…";
      const transfer=migration;
      setTimeout(async()=>{
        if(!dlg.open||link||migration!==transfer)return;
        await connect(takeOver,current.room);
      },takeOver?350:1800);
      return;
    }
    leaveRoom(reason);
    if(!canMove)return;
    note.textContent="Host disconnected · regrouping in the hangar";
    setTimeout(()=>{
      if(!link&&dlg.open)connect(takeOver,current.room);
    },takeOver?350:1800);
  }
  async function connect(host,previousRoom=""){
    if(link||!renderer)return;
    if(trial.checked){trial.checked=false;select();}
    const room=previousRoom||(host?roomCode():invite.value.trim().toUpperCase());
    if(!/^[A-Z2-9]{6}$/.test(room)){note.textContent="Enter the six-character room code.";return;}
    const current=roomLink(card,icao,room,host,receive,reason=>migrate(current,reason));
    if(host&&!previousRoom&&slot.value!=="1")selectSlot(1);
    rosterSeats=[];
    link=current;roomUI();if(host)showRoster([loadPilot()]);
    note.textContent=host?"Share this code at "+icao+" · "+(card._hass?"Join on the same Home Assistant.":"Open this file in another window of this browser profile."):"Joining "+icao+"…";
    if(previousRoom&&host)note.textContent="Host disconnected · You now host this room. Ready up to relaunch.";
    try{
      await current.open();
      if(previousRoom&&migration&&host&&link===current){
        if(!migration.expected)continueMission();
        else setTimeout(()=>{if(link===current&&migration)continueMission();},12000);
      }
    }catch(e){
      if(link!==current)return;
      // Let the old subscription close and the new host register before retrying.
      if(previousRoom&&migration&&performance.now()<migration.deadline){
        current.close();link=null;
        const transfer=migration;
        setTimeout(()=>{if(dlg.open&&!link&&migration===transfer)connect(host,previousRoom);},920);
        return;
      }
      leaveRoom(e?.message||"Room unavailable. Check the airport and code.");
    }
  }
  callsign.onchange=paintChoice.onchange=publishRoster;
  loadout.onchange=()=>{desk.configure((loadout.value||mode)==="strike");};
  kit.addEventListener("change",publishRoster);
  find(".host").onclick=()=>connect(true);
  find(".join").onclick=()=>connect(false);
  find(".leave").onclick=()=>leaveRoom("Room closed. Solo play is available.");
  invite.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();connect(false);}};
  launch.onclick=()=>{
    if(!link)return start();
    if(link.host)return launchTeam();
    if(!ready&&otherSettings.synced){
      ready=true;otherSettings.pilot=loadPilot();link.send("ready",otherSettings.pilot);roomUI();note.textContent="Ready · Waiting for pilot one to launch.";
      if(!muted){mix();audio.start();audio.pause();}
    }
  };
  window.addEventListener("pagehide",()=>{if(!link&&running)autoSlot.checkpoint(g,icao,profileKey,true);if(link)leaveRoom("Rejoin from the hangar.");},opts);
  skip.onclick=()=>{if(g.scene&&running&&!remote){g.skipScene();resetInput();paint();}};
  pause.onclick=()=>{if(!running&&duo&&!ready)return;link?.send(running?"pause":"resume");running?hold():resume();};
  find(".exit").onclick=()=>dlg.close();
  find(".mute").onclick=e=>{
    muted=!muted;e.currentTarget.textContent=muted?"Muted":"Sound on";
    if(muted)audio.pause();else if(running)audio.start();
  };
  arena.onchange=()=>{
    if(arena.value){mode="intercept";drill.value="";practice.checked=false;}
    select();roomUI();
  };
  for(const b of dlg.querySelectorAll("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;select();};
  for(const input of [plane,strip,handling,weather,view,invert,practice,difficulty,kit,weapon,livery])input.onchange=select;
  for(const el of dlg.querySelectorAll(".decal,.modules input,.fov,.auto-fire"))el.addEventListener("change",select);
  let testing=false;
  find(".benchmark").onclick=()=>{
    if(testing||!renderer)return;
    testing=true;let count=0,begin=0;
    const output=find(".bench-note");
    output.textContent="Sampling 24 frames at High…";
    function measure(now){
      if(!dlg.open||running||!find(".cinema").hidden){testing=false;output.textContent="Test stopped";return;}
      if(count===3)begin=now;
      const normal=quality;quality=1;orbitAngle+=.036;paint();quality=normal;
      if(++count<28)requestAnimationFrame(measure);
      else{
        const rate=Math.round(24000/Math.max(1,now-begin));
        output.textContent=rate+" FPS in hangar · Try "+(rate>=55?"High":rate>=32?"Medium":"Low")+" or Auto";testing=false;paint();
      }
    }
    requestAnimationFrame(measure);
  };
  let previousPaint=0;
  function spin(now){
    if(!dlg.open)return;
    if(!running&&!menu.hidden&&renderer&&!testing&&!loading&&find(".cinema").hidden&&now-previousPaint>(link?220:82)&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      if(!orbit.matches(":active"))orbitAngle+=Math.min(.05,(now-previousPaint)*.00019);
      if(link){
        rosterPaint?.(now);
        find(".latency").textContent=link.host?"HOST · "+(squad.size+1)+"/4":link.latency?link.latency+" ms":"Connected";
      }
      previousPaint=now;paint();
    }
    requestAnimationFrame(spin);
  }
  requestAnimationFrame(spin);
  sensitivity.oninput=()=>{find(".amount").textContent=sensitivity.value+"%";};
  drill.onchange=chooseMission;
  zoom.onclick=()=>{g.zoom=!g.zoom;paint();};
  graphics.onchange=()=>{quality=({"Battery saver":.57,Mobile:.78,Low:.5,Medium:.75,High:1,Ultra:1.35})[graphics.value]||1;paint();};
  camera.onclick=()=>{if(g){g.chase=!g.chase;g.view=g.chase?"Chase":"Cockpit";g.horizon=null;paint();}};
  function cycleView(){
    const choices=["Cockpit","Chase","Cinematic","Wingman","Missile","Free look"];
    g.view=choices[(choices.indexOf(g.view)+1)%choices.length];
    g.chase=g.view!=="Cockpit";g.horizon=null;paint();
  }
  gear.onclick=()=>{if(g&&!g.result){if(remote)pending.gear=true;else g.toggleGear();}};
  for(const el of dlg.querySelectorAll(".rack,.trial,.tail,.pattern,.fine"))el.addEventListener("change",select);
  find(".inspect").oninput=paint;
  find(".terrain-lock").onclick=()=>press("KeyH");
  for(const b of dlg.querySelectorAll("[data-aux]")){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.aux);};
    b.onlostpointercapture=b.onpointerup=()=>keys.delete(b.dataset.aux);
  }
  const orbit=find(".orbit");
  orbit.onpointerdown=e=>{orbit.setPointerCapture(e.pointerId);};
  orbit.onpointermove=e=>{
    if(orbit.hasPointerCapture(e.pointerId)){orbitAngle+=e.movementX*.009;inspectPitch=clamp(inspectPitch+e.movementY*.006,-1.36,.04);paint();}
  };
  for(const b of bar.querySelectorAll("button")) {
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(running)press(b.dataset.key);};
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>keys.delete(b.dataset.key);
  }
  dlg.onclick=e=>e.stopPropagation();
  function command(code){
    if(code==="KeyV")cycleView();
    else if(code==="KeyN")toggleBoard();
    else if(code==="KeyZ"){if(g.rotor)zoom.click();}
    else if(code==="KeyC")camera.click();
    else if(code==="KeyG"&&!g.fixed)gear.click();
    else if(code==="KeyP")pause.click();
    else if(code==="KeyR"){if(!link)start();else if(link.host)launchTeam();}
    else if(running)press(code);
  }
  dlg.onkeydown=e=>{
    e.stopPropagation();
    if(!menu.hidden||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==="Tab"&&!find(".orders").hidden){e.preventDefault();find(".orders").click();return;}
    if(e.code==="Enter"&&g.scene){e.preventDefault();skip.click();return;}
    const code=desk.key(e.code);
    if(!code)return;
    e.preventDefault();
    if(e.target===slider && e.code.startsWith("Arrow")){
      changePower(g.power+(["ArrowUp","ArrowRight"].includes(e.code)?.02:-.02));return;
    }
    if(!e.repeat)command(code);
  };
  dlg.onkeyup=e=>{e.stopPropagation();keys.delete(desk.key(e.code));};
  window.addEventListener("blur",()=>{if(link)resetInput();else hold();},opts);
  window.addEventListener("resize",()=>{mobile.recenter();paint();options.position();},opts);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running){if(!link)autoSlot.checkpoint(g,icao,profileKey,true);pause.click();}},opts);
  dlg.onclose=()=>{
    link?.close();link=null;hold();abort.abort();audio.close();renderer?.dispose();dlg.remove();
    if(card.isConnected)card.render();
  };
  canvas.addEventListener("webglcontextlost",()=>{
    if(dlg.open){hold();pause.hidden=true;status.value="Graphics interrupted. Exit and reopen Flight arcade.";}
  });
  graphics.onchange();
  select();
  landscape(icao,field).then(t=>{
    if(!dlg.open)return;
    if(!field.length)throw Error("No runway data at this airport.");
    terrain=t;renderer=world(canvas,field,t);
    select();roomUI();
  }).catch(e=>{launch.textContent=e.message||"Local scenery unavailable";});
}

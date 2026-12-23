// Aircraft-specific handling, manoeuvre assists and simulated systems.
export function updateSystems13(g,dt){
  const load=(g.ammo/6+(g.fuel??50)/100+g.racks.filter(Boolean).length*.15);
  g.massFactor=g.sim?1+load*.062:1;
  const damage=1-g.hp/g.maxHull;
  g.engineOut=!!(g.sim&&damage>.63&&!g.rotor);
  g.temperature=(g.temperature??22)+((23+g.power*59+(g.burnStage||0)*11+damage*17)-(g.temperature??22))*dt*.35;
  if(g.hit>.21)g.hitSide=Math.sin(g.t*3)>0?1:-1;
  const thermalHint="Thermal · Spot contacts inside 2.1 km";
  if(g.sensor==="Thermal"&&g.operation==="hunt13")g.hint=thermalHint;
  else if(g.hint===thermalHint)g.hint="";
  if(g.manoeuvre){
    const u=Math.min(1,(g.t-g.manoeuvre.start)/g.manoeuvre.duration);
    const {heading,pitch,bank,type}=g.manoeuvre;
    const angle=(u-Math.sin(u*2*Math.PI)/(2*Math.PI))*2*Math.PI;
    const a=heading,h=pitch+(type==="loop"?angle:0),r=bank+(type==="roll"?angle:0);
    const s=Math.sin(a),c=Math.cos(a),v=Math.sin(h),w=Math.cos(h),q=Math.sin(r),b=Math.cos(r);
    g.forward=[s*w,c*w,v];g.right=[c*b+s*v*q,-s*b+c*v*q,-w*q];g.up=[c*q-s*v*b,-s*q-c*v*b,w*b];
    g.power=1;
    if(u>=1)g.manoeuvre=null;
  }
}
export function advancedAssist13(p,cmd){
  if(p.competitive)return;
  if(["Thermal","Night","Normal"].includes(cmd)){p.sensor=cmd;return;}
  if(cmd==="level13"){p.stabilise=!p.stabilise;return;}
  if(cmd==="burn13"&&p.jet){p.burnSelect=p.burnSelect===1?2:1;return;}
  if(!p.air||p.down||!p.jet||p.manoeuvre||!["loop","roll"].includes(cmd))return;
  if(p.agl<(cmd==="loop"?145:65)||p.speed<115){
    p.radio={text:"Climb above 480 ft and accelerate to 224 kt",until:p.t+4};return;
  }
  p.returning=0;p.evade=0;p.takeoff=p.track=false;
  p.manoeuvre={heading:p.heading,pitch:0,bank:0,type:cmd,start:p.t,duration:cmd==="loop"?6.4:3.3};
}
export function conditions13(g,dt){
  if(!g.air||g.returning||g.deckTrial)return;
  if(g.engineOut){
    const yaw=dt*(g.hitSide||1)*.13;
    g.heading+=yaw;
    if(g.jet){
      const s=Math.sin(yaw),c=Math.cos(yaw);
      for(const v of [g.right,g.forward,g.up])[v[0],v[1]]=[v[0]*c+v[1]*s,v[1]*c-v[0]*s];
    }
  }
  if(g.sim&&g.weather==="Storm"&&g.agl>2){
    const strength=Math.min(1,g.agl/32);
    g.y+=dt*strength*(4.8+Math.sin(1.4*g.t)*2.3);
    g.z+=dt*strength*(2*Math.sin(g.t*5.6)+1.25*Math.sin(g.t*13.3));
  }
}
export function glass13(c,g,w,h,project,glow,line){
  const t=g.t;
  if(g.touchAt!=null&&t-g.touchAt<1.9&&g.chase){
    for(let j=0;j<10;j++){
      const k=t-g.touchAt+.032*j;
      const [x,y,d,f]=project({x:g.touchX+Math.cos(g.heading)*(j%2?1:-1)*2+2*k,y:g.touchY-k*2,z:1+k*1.6});
      if(d>1){c.save();c.globalAlpha=Math.max(0,.26-k*.13);glow(x,y,Math.min(60,k*3*f/d),"#c8d0d5");c.restore();}
    }
  }
  if(!g.chase&&g.weather==="Storm"&&g.visual?.particles>.4){
    c.save();c.lineWidth=1.2;c.strokeStyle="#d7eaff77";
    for(let i=0;i<36;i++){
      const p=(t*(.23+i%5*.06)+i*.163)%1;
      c.beginPath();c.ellipse(w*((i*.618+p*.027)%1),h*(.76-p*.8),1.7,2+p*2,.28,0,6.29);c.stroke();
    }
    c.restore();
  }
  if(g.hp<g.maxHull*.36&&g.chase&&g.air){
    for(let j=0;j<5;j++){
      const [x,y,d,f]=project({x:g.x-(6+j)*Math.sin(g.heading),y:g.y-(6+j)*Math.cos(g.heading),z:g.z+2+.24*j});
      if(d>2)glow(x,y,Math.min(f*.52/d,22)*(1+.18*Math.sin(t*24+j)),j%2?"#ffda69":"#ff561b");
    }
  }
  const ray=(a,b,color)=>{
    const [x,y,d]=project(a),[u,v,z]=project(b);
    if(d>2&&z>2)line([[x,y],[u,v]],color,2);
  };
  for(const e of g.foes)if(e.beam)ray(e,e.beam,"#ff77be");
  if(g.strike13?.until>t)ray(g.strike13.from,g.strike13.to,"#ff985d");
  for(const s of g.sites||[]){
    if(s.hp>=100)continue;
    const [x,y,d,f]=project(s);
    if(d<3||d>9500)continue;
    if(!s.hp){
      for(let i=0;i<8;i++){
        const a=(i*.125+t*.12)%1;
        const [u,v,z]=project({...s,x:s.x+45*a,z:s.z+a*140});
        if(z>1){c.save();c.globalAlpha=.64*(1-a);c.fillStyle="#292938";c.beginPath();c.arc(u,v,Math.min(65,f*(15+a*30)/z),0,6.29);c.fill();c.restore();}
      }
      glow(x,y,Math.min(58,18*f/d),"#ff7e32");
    }
    if(!g.replay){c.save();c.fillStyle=s.hp?"#ffdc96":"#ff8579";c.font="bold 12px monospace";c.fillText(s.name+" "+Math.ceil(s.hp)+"%",x,y-12);c.restore();}
  }
  if(g.replay||g.hangar)return;
  if(!g.chase){
    c.save();c.font="bold "+Math.max(10,Math.min(15,w*.012))+"px monospace";
    c.fillStyle=g.engineOut?"#ff664a":"#98ffda";
    c.textAlign="center";
    c.fillText((g.sensor||"Normal").toUpperCase()+"   "+Math.round(g.temperature||22)+"°C"+(g.engineOut?"  ENGINE OUT":g.afterburner?"  AB "+g.burnStage:""),w*.5,h*.717);
    c.restore();
  }
}

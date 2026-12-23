import {glass13} from "./flight-piloting.js";
// Working flight deck artwork, drawn above the cockpit geometry in CSS pixels.
import {clamp} from "./flight.js";

export function panel(c,g,w,h,tools){
  const {line,ring}=tools;
  const cx=w/2,y=h*(.895-(g.hudOffset||0)),unit=Math.min(w/1000,h/620)*(g.hudScale||1);
  const analog=g.light||g.rotor,accent=g.rotor?"#f3b850":g.jet?"#71fed5":"#9feaff";
  const mint="#95ffbf",white="#e9f4f6",ink="#060d16";
  const speed=Math.hypot(g.speed,g.side)*1.944,feet=g.agl*3.281;
  const font=(s,x,y,n,col=white)=>{
    c.textAlign="center";c.fillStyle=col;c.font="bold "+n+"px monospace";c.fillText(s,x,y);
  };
  function arc(x,y,r,start,end,col,lw=1){
    c.beginPath();c.arc(x,y,r,start,end);c.lineWidth=lw;c.strokeStyle=col;c.stroke();
  }
  function rect(x,y,w,h,r,fill,col){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(col){c.strokeStyle=col;c.lineWidth=1;c.stroke();}
  }
  const gauge=(x,y,r,title,value,fraction,col)=>{
    ring(x,y,r+3,"#4d595c",true);ring(x,y,r+1,ink,true);
    arc(x,y,r-1,0,Math.PI*2,"#879090");
    arc(x,y,r*.77,2.2,6.82,col,2.4);
    arc(x,y,r*.77,6.87,7.21,"#ff6851",2.4);
    for(let i=0;i<=30;i++){
      const a=2.2+i/6,v=Math.cos(a),b=Math.sin(a);
      line([[x+v*r*.86,y+b*r*.86],[x+v*r*(i%5?.79:.69),y+b*r*(i%5?.79:.69)]],white,i%5?1:2);
    }
    const a=2.2+5*clamp(fraction,0,1);
    line([[x-Math.sin(a)*2,y+Math.cos(a)*2],[x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.78],[x+Math.sin(a)*2,y-Math.cos(a)*2]],"#ffac5b",1,true);
    ring(x,y,3,"#939faa",true);
    font(title,x,y-r*.26,r*.235,white);
    font(value,x,y+r*.51,r*.27,col);
  };
  function horizon(x,y,r){
    c.save();
    ring(x,y,r+3,"#111a22",true);
    ring(x,y,r,"#6baccd",true);c.clip();
    c.translate(x,y);c.rotate(g.bank);
    const disp=clamp(g.pitch,-1.2,1.2)*r*1.28;
    c.fillStyle="#935b38";c.fillRect(-r,disp,r*2,r*3);
    for(let a=-6;a<=6;a++){
      const b=a*10*r/48+disp;
      const v=a===0?r:a%2?r*.2:r*.35;
      line([[-v,b],[v,b]],white,a===0?2:1);
    }
    c.restore();
    line([[x-r*.62,y],[x-r*.19,y],[x,y+r*.1],[x+r*.19,y],[x+r*.62,y]],"#ffde58",2.5);
    arc(x,y,r,-2.85,-.28,"#d3ecf1",1.6);
  }
  c.save();
  if(!g.chase){
    const tint=c.createLinearGradient(0,0,0,h*.74);
    tint.addColorStop(0,"#001a3544");tint.addColorStop(.49,"#bddfec05");tint.addColorStop(1,"#d5faff13");
    c.fillStyle=tint;c.fillRect(0,0,w,h*.8);
    if(g.jet){
      for(const s of [-1,1]) {
        c.beginPath();c.moveTo(cx+s*w*.51,h*.87);
        c.bezierCurveTo(cx+s*w*.46,h*.22,cx+s*w*.51,-h*.08,cx+s*w*.14,-h*.1);
        for(const [width,color] of [[24,"#060e1b"],[18,"#445369"],[12,"#141e2b"]]){
          c.strokeStyle=color;c.lineWidth=width*unit;c.stroke();
        }
      }
      const ww=Math.min(w*.18,h*.35);
      line([[cx-ww,h*.73],[cx-ww*.82,h*.24],[cx-ww*.66,h*.18],[cx+ww*.66,h*.18],[cx+ww*.82,h*.24],[cx+ww,h*.73]],"#31d8b414",1,true);
      line([[cx-ww,h*.73],[cx-ww*.82,h*.24],[cx-ww*.66,h*.18],[cx+ww*.66,h*.18],[cx+ww*.82,h*.24],[cx+ww,h*.73]],"#baf4e899");
    }else{
      for(const side of [-1,1]){
        const x=cx+side*w*(g.rotor?.382:.415);
        const path=[[cx+side*w*.32,0],[x,h*.24],[x+side*w*.047,h*.8]];
        line(path,"#101a23",22*unit);line(path,"#637078",15*unit);line(path,"#222f39",10*unit);
        for(let i=0;i<4;i++)ring(x+side*w*.01175*i,h*(.24+i*.14),2.3*unit,"#829ba3",true);
      }
    }
    const metal=c.createLinearGradient(0,h*.74,0,h);
    for(const [pos,color] of [[0,"#728091"],[.13,"#273746"],[.22,"#101c25"],[.28,"#354350"],[1,"#0a111b"]])metal.addColorStop(pos,color);
    const shape=g.jet?.18:g.rotor?.32:.38;
    const path=[[0,h*.9],[cx-w*.41,h*.82],[cx-shape*w,h*.752],[cx+shape*w,h*.752],[cx+w*.41,h*.82],[w,h*.9],[w,h],[0,h]];
    line(path,metal,1,true);line(path,"#0d1722",3);
    line(path.slice(0,7),"#7b8f9f",1);
    const label=g.mode==="free"?g.code:(g.jet?["FALCON","KESTREL","MERLIN","CHEETAH","GRYPHON","SPECTRE","WRAITH","TEMPEST","VALKYRIE","IMPALA","CHEETAH II","BLACK EAGLE"]:["VIPER","LYNX","RHINO","RED HAWK","PHANTOM","SCORPION","GHOST","TITAN","ROOIVALK","ATLAS"])[g.kit||0];
    const slip=g.rotor?Math.round(g.side*1.944)+" SLIP":g.load.toFixed(1)+" G";
    const n=Math.max(8,10*unit);
    font(label+"   /   "+slip,cx,h*.792,n,accent);
    if(w>=580 && h>=315){
      for(const sign of [-1,1]){
        const x=cx+sign*w*.207,ww=Math.min(w*.254,285*unit),hh=h*.176;
        rect(x-ww/2,y-hh/2,ww,hh,7,"#141c23","#4b5b67");
        for(const i of [-1,1])for(const j of [-1,1]){
          const a=x+ww*.46*i,b=y+hh*.418*j;
          ring(a,b,2.4*unit,"#85919e",true);line([[a-2,b],[a+2,b]],ink);
        }
        const r=Math.min(h*.066,ww*.186);
        if(sign===1&&g.mode!=="free"&&ww>155){
          rect(x-ww*.43,y-hh*.41,ww*.86,hh*.82,4,"#031920","#173b46");
          font(g.weapon.toUpperCase()+" / "+g.ammo+" MSL",x,y-hh*.23,n,mint);
          for(let j=0;j<6;j++){
            const u=x+(j-2.5)*ww*.11;
            rect(u-ww*.04,y-hh*.13,ww*.08,hh*.13,1,j<g.ammo?"#65ffca":"#283e46","#1d474c");
          }
          font("HP "+g.hp+"   "+(g.rotor?"COL ":"N1 ")+Math.round(g.power*100)+"%",x,y+hh*.19,n,g.hp<35?"#ff744c":accent);
          rect(x-ww*.34,y+hh*.24,ww*.68*g.hp/g.maxHull,hh*.044,1,accent,accent);
        }else if(analog){
          if(sign<0){
            gauge(x-ww*.23,y,r,"KTS",Math.round(speed),speed/200,mint);
            horizon(x+ww*.21,y,r);
          }else{
            gauge(x-ww*.21,y,r,"AGL",Math.round(feet),feet/5000,white);
            gauge(x+ww*.23,y,r,g.rotor?"ROTOR":"RPM",g.rotor?Math.round(277+g.power*57):Math.round(700+2050*g.power),g.power*.76+.18,accent);
          }
        }else{
          rect(x-ww*.427,y-hh*.418,ww*.854,hh*.836,3,"#021019","#293744");
          const a=x-ww*.235;
          if(sign<0)horizon(a,y,r*.96);
          else gauge(a,y,r*.91,"N1",Math.round(g.power*100)+"%",g.power*.89,mint);
          const rows=sign<0?[["KTS",Math.round(speed)],["ALT",Math.round(feet)],["V/S",Math.round(g.vz*197)]]:
            [["THR",Math.round(g.power*100)+"%"],["GEAR",g.gear===1?"DN":g.gear===0?"UP":"…"],["MODE",g.airbrake?"BRK":g.afterburner?"AB":g.air?"AIR":"TAXI"]];
          for(let i=0;i<3;i++){
            const b=y+(i-1)*hh*.22;
            font(rows[i][0],x+ww*.031,b+n*.3,n,"#8db1c7");font(rows[i][1],x+ww*.263,b+n*.3,n*1.2,accent);
          }
          for(let i=0;i<5;i++)rect(x-ww*.35+i*ww*.157,y+hh*.429,ww*.08,hh*.05,1,"#7d8c93");
        }
      }
    }
  }
  c.restore();
}

export function effects(c,g,w,h,project,{ring,line,glow}){
  c.save();
  const night=g.weather==="Night";
  // Blend a small, enlarged copy into the periphery in a high-speed pass.
  const amount=g.visual?.particles??1;
  glass13(c,g,w,h,project,glow,line);
  if(g.replay&&g.chase&&!night&&g.weather!=="Storm"&&g.detail>.6){
    const low=g.weather==="Dawn"||g.weather==="Sunset";
    const a=g.r.angle+(g.weather==="Dawn"?-.26:low?.29:-.47)+g.t*.00062;
    const [x,y,d]=project({x:g.x+Math.sin(a)*20000,y:g.y+Math.cos(a)*20000,z:g.z+(low?2440:11800)});
    if(d>0&&x>0&&x<w&&y>0&&y<h){
      c.save();c.globalCompositeOperation="lighter";c.globalAlpha=.22;
      for(const k of [.39,.72,1.26,1.65])glow(x+(w*.5-x)*k,y+(h*.5-y)*k,h*.045*k,k<1?"#69bbff":"#ff9146");
      c.restore();
    }
  }
  if(g.movie&&g.detail>.7&&!g.scene){
    const scene=c.canvas.previousElementSibling;
    c.save();c.filter="blur(4px)";c.globalAlpha=.64;
    for(const y of [0,h*.84])c.drawImage(scene,0,y/h*scene.height,scene.width,scene.height*.16,0,y,w,h*.16);
    c.restore();
  }
  if(g.visual?.blur!==0&&g.detail>=.7&&g.speed>225&&!g.hangar&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
    const scene=c.canvas.previousElementSibling;
    if(scene instanceof HTMLCanvasElement){
      const k=Math.min(.014,(g.speed-225)*.00012);
      c.globalAlpha=.13;c.drawImage(scene,-k*w,-k*h,w*(1+2*k),h*(1+2*k));c.globalAlpha=1;
    }
  }
  if(!g.chase&&g.hp<g.maxHull*.55){
    const k=1-g.hp/g.maxHull;
    for(let i=0;i<7;i++){
      const a=i*2.4,u=w*.835,v=h*.32;
      const point=t=>[u+w*k*t*Math.cos(a+t),v+h*k*t*Math.sin(a+t)];
      line([point(0),point(.05),point(.075),point(.14),point(.21)],"#cff7ff99",1.3);
      line([point(.075),[u+w*.14*Math.cos(a+.35),v+h*.14*Math.sin(a+.35)]],"#adcdde77",.9);
    }
  }
  if(night||g.weather==="Dawn"||g.weather==="Sunset"){
    for(const r of g.field){
      const u=-30*(20-Math.floor((g.t*21)%20)),q=r.point(u,0);
      const [x,y,d,f]=project({...q,z:g.terrain.height(q.x,q.y)+1});
      if(d>5&&d<3700)glow(x,y,clamp(9*f/d,3,12),"#fff4cc");
    }
    for(const r of g.field.filter((_,i)=>i%2===0)){
      for(let j=0;j<=r.len;j+=42){
        for(const side of [-1,1]){
          const [x,y,d,f]=project(r.point(j,side*(r.width*.5+1),.7));
          if(d>1&&d<4400&&x>0&&x<w&&y>0&&y<h)glow(x,y,clamp(1.7*f/d,1.75,14),j<80?"#20ffae":j>r.len-200?"#ff4722":"#ffe9a9");
        }
        if(night&&j%84===0){
          const [x,y,d,f]=project(r.point(j,0,.25));
          if(d>5&&d<1800)glow(x,y,clamp(.83*f/d,1.4,6),"#ffdf94");
        }
      }
    }
  }
  if(!g.chase){
    const reflection=c.createLinearGradient(0,0,w*.22,h*.66);
    reflection.addColorStop(0,"#b8eaff31");reflection.addColorStop(.42,"#beeaff03");reflection.addColorStop(1,"#56c3e600");
    c.fillStyle=reflection;c.fillRect(0,0,w,h*.72);
    for(let i=0;i<3;i++){
      const x=w*(.13+i*.075+Math.sin(g.heading)*.055);
      line([[x,0],[x+w*.035,0],[x-w*.09,h*.25]],"#deefff10",1,true);
    }
  }
  if(g.chase&&!g.down){
    for(const side of [-1,1]){
      const r=g.jet?5.8:g.rotor?3.4:g.wide?28:g.light?5.6:13;
      const [a,b,d]=project({x:g.x+Math.cos(g.heading)*r*side,y:g.y-Math.sin(g.heading)*r*side,z:g.z+1.8-Math.sin(g.bank)*r*side});
      if(d>1){
        glow(a,b,night?8:4,side>0?"#2effaf":"#ff3346");
        if(g.t%1.46<.08&&g.detail>.52)glow(a,b,night?15:8,"#fffdf5");
      }
    }
    if(!g.rotor&&!g.prop && g.power>.07){
      const right=g.jet?g.right:[Math.cos(g.heading)*Math.cos(g.bank),-Math.sin(g.heading)*Math.cos(g.bank),-Math.sin(g.bank)];
      const forward=g.jet?g.forward:[Math.sin(g.heading)*Math.cos(g.pitch),Math.cos(g.heading)*Math.cos(g.pitch),Math.sin(g.pitch)];
      const length=g.jet?16:g.wide?56:32;
      const up=[right[1]*forward[2]-right[2]*forward[1],right[2]*forward[0]-right[0]*forward[2],right[0]*forward[1]-right[1]*forward[0]];
      for(const side of [-1,1]){
        const offset=side*(g.jet?.77:length*.1924);
        const base=[g.x,g.y,g.z+(g.jet?2.08:length*.097+.12)];
        const engine=base.map((a,i)=>a+right[i]*offset-forward[i]*(g.jet?7.24:length*.053)-up[i]*(g.jet?0:length*.056));
        const [x,y,d,f]=project({x:engine[0],y:engine[1],z:engine[2]});
        if(d<1)continue;
        if(g.jet){
          c.globalAlpha=g.afterburner?.98:g.power*.5;
          glow(x,y,f*(g.afterburner?1.15:.58)/d,g.afterburner?"#ff6428":"#ff9736");
          c.globalAlpha=1;
        }
        for(let i=1;i<=6;i++){
          const t=(i+((g.t*12)%1))*.62;
          const p=engine.map((a,k)=>a-forward[k]*t);
          const [xx,yy,depth]=project({x:p[0],y:p[1],z:p[2]});
          if(depth>1)smoke(xx,yy,(g.jet?.34:.8)*f/depth*(1+t*.42),.07*g.power);
        }
      }
    }
    // Vapour is shed in world space so the trail keeps its shape in a turn.
    for(const s of [-1,1]){
      let previous;
      for(const p of g.trail){
        if(!p.vapour){previous=null;continue;}
        const [x,y,z]=project({x:p.x+s*p.rx,y:p.y+s*p.ry,z:p.z+s*p.rz});
        if(z<1){previous=null;continue;}
        if(previous)line([previous,[x,y]],`rgba(230,247,255,${.46*(1-(g.t-p.time)/3)})`,Math.min(18,1+7*(g.t-p.time)));
        previous=[x,y];
      }
    }
  }
  function smoke(x,y,r,opacity){
    const grad=c.createRadialGradient(x,y,.04*r,x,y,r);
    grad.addColorStop(0,`rgba(49,50,57,${opacity})`);
    grad.addColorStop(.56,`rgba(117,115,112,${opacity*.55})`);
    grad.addColorStop(1,"#a3a4a500");
    ring(x,y,r,grad,true);
  }
  if(g.rotor&&g.power>.43&&g.agl<18){
    for(let i=0;i<25;i++){
      const k=(g.t*1.6+i*.13)%1,r=2+k*17,a=i*2.4+g.t*.46;
      const [x,y,d,f]=project({x:g.x+r*Math.cos(a),y:g.y+r*Math.sin(a),z:g.z-g.agl+k*2});
      if(d>1)smoke(x,y,clamp(f*(k*2.5+.5)/d,3,110),.19*(1-k)*(1-g.agl/18));
    }
  }
  for(const p of [...g.foes.filter(e=>!e.boss&&e.hp/e.max<.45),...(g.wrecks||[])]){
    const t=p.crashed||p.role&&p.hp==null?g.t-p.t:0;
    const floor=g.terrain.height(p.x,p.y);
    const z=Math.max(floor+2,p.z-23*t*t);
    const [x,y,d,f]=project({x:p.x,y:p.y,z});
    if(d<2||d>4200)continue;
    const r=clamp(f*18/d,2,81);
    if(t<13||p.capital)glow(x,y,r*(.86+.28*Math.cos(g.t*17)),"#ff5818");
    if(!p.ground&&z>floor+10&&t>0)for(const s of [-1,1]){
      const [u,v,k]=project({x:p.x+s*t*32,y:p.y-t*18,z:z+t*8});
      const a=t*5;
      if(k>2)line([[u,v],[u+r*Math.cos(a),v+r*Math.sin(a)],[u-r*.43*Math.sin(a),v+r*.43*Math.cos(a)]],"#242b3e",1,true);
    }
    for(let i=0;i<12;i++){
      const a=(g.t*.48+i/12)%1;
      smoke(x+r*(a*1.1+Math.cos(i*17)*.31),y-r*a*5,r*(.6+a),.75*(1-a));
    }
    if(t>1.2&&t<2.35)glow(x+r*.6,y,r*(2.35-t)*1.8,"#ffb133");
  }
  if(g.base.hp<100){
    for(let j=0;j<(100-g.base.hp)/20;j++){
      const [x,y,d,f]=project(g.field[0].point(318+j*95,-200,18));
      if(d>2){
        const r=clamp(31*f/d,3,92);
        glow(x,y,r,"#ff6e32");
        for(let i=0;i<10;i++){const u=(g.t*.32+i*.1)%1;smoke(x+r*u,y-r*5*u,r*(.7+u),1-u);}
      }
    }
  }
  if(g.stress>.01){
    const shade=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.max(w,h)*.52);
    shade.addColorStop(0,"#00000015");shade.addColorStop(.68,"#000000de");shade.addColorStop(1,"#000");
    c.globalAlpha=g.stress;c.fillStyle=shade;c.fillRect(0,0,w,h);c.globalAlpha=1;
  }
  for(const m of g.payload||[]){
    const [x,y,z]=project(m);
    if(z>1)glow(x,y,9,m.bomb?"#ff7933":"#ffce67");
  }
  if(g.support?.until>g.t){
    const s=g.support,[x,y,d]=project(s),[a,b,e]=project({x:s.tx,y:s.ty,z:s.tz});
    if(d>1&&e>1)line([[x,y],[a,b]],"#9bffdf",2);
  }
  if(g.portal?.until>g.t){
    const [x,y,z,f]=project({...g.portal,z:g.portal.z+100});
    if(z>3)for(let i=0;i<9;i++)ring(x,y,(66+13*Math.sin(i+g.t*3))*f/z,i%2?"#b088ffc4":"#65f3ff93");
  }
  if(g.emp!=null&&g.t-g.emp<1)ring(w/2,h/2,(g.t-g.emp)*w,"#98ecff");
  if(g.chase&&g.jet&&g.speed>308&&g.speed<377){
    const [x,y,z,f]=project({...g,z:g.z+2});
    if(z>1)for(let i=0;i<15;i++){
      c.beginPath();c.ellipse(x,y+i*2,(7+.27*i)*f/z,(3+.16*i)*f/z,0,0,Math.PI*2);
      c.strokeStyle="#f2fcff26";c.lineWidth=3;c.stroke();
    }
  }
  if(g.chase&&g.rotor&&g.visual?.blur!==0&&g.power>.1){
    for(let blade=0;blade<4;blade++){
      let last;
      for(let j=0;j<13;j++){
        const a=g.rotorAngle+1.571*blade-j*.058;
        const [x,y,d,f]=project({x:g.x+Math.cos(a)*5.35,y:g.y+Math.sin(a)*5.35,z:g.z+3.62-5.35*Math.sin(g.bank)*Math.cos(a+g.heading)});
        if(d>2&&last)line([last,[x,y]],"#c7e5f31c",Math.min(22,1.8*f/d));
        last=d>2?[x,y]:null;
      }
    }
  }
  for(const e of g.foes)if(e.pulse>0||e.weak||e.capital&&e.hp<e.max*.6){
    const [x,y,d,f]=project(e);
    if(d<5||e.stealth)continue;
    const r=Math.min(300,f*(e.capital?89:28)/d);
    if(e.pulse>0)ring(x,y,r*(1.45-e.pulse),"#79ecff");
    if(e.weak)glow(x,y,Math.max(3,r*.24),"#fa7940");
    if(e.capital&&e.hp<e.max*.6)glow(x+r*.38,y,r*.52,"#ff5224");
  }
  if(g.chase&&g.hp<g.maxHull*.69){
    for(let i=0;i<8;i++){
      const side=i%2?1:-1,k=(i%4)*.55;
      const [x,y,d,f]=project({x:g.x+Math.cos(g.heading)*side*k-Math.sin(g.heading)*3,y:g.y-Math.sin(g.heading)*side*k-Math.cos(g.heading)*3,z:g.z+2.8});
      if(d>1){ring(x,y,Math.max(1,.085*f/d),"#161a23",true);if(g.hp<g.maxHull*.4&&i<3)glow(x,y,(1+.25*Math.sin(g.t*25+i))*f/d,"#ff601a");}
    }
  }
  for(const p of g.plumes){
    const [x,y,z,f]=project(p);
    const age=g.t-p.time;
    if(z>2)smoke(x,y,Math.min(55,(2+age*13)*f/z),.78*(1-age/1.5));
  }
  for(const p of g.blasts){
    const t=g.t-p.time;
    const [x,y,z,f]=project(p);
    if(z<2)continue;
    const r=Math.min(190,(p.big?198:47)*f/z);
    for(let i=0;i<Math.max(4,Math.ceil(14*amount));i++){
      const u=x+r*(Math.sin(12.6*i)*.83+t*.42),v=y+r*(Math.cos(i*5)*.48-t*.68);
      smoke(u,v,(.35+t*.6)*r,Math.max(0,.81-t/5.55));
      if(t<1.1)glow(u,v,(1.13-t)*r*(.48+i%4/5),i%2?"#ff5519":"#ffae29");
    }
    if(t>.55&&t<1.43)glow(x+r*.65,y-r*.22,(1.43-t)*r*.91,"#ff923f");
    if(t<.65){c.globalAlpha=1-t/.65;ring(x,y,r*t*4,"#ffe8aa");c.globalAlpha=1;}
  }
  for(const p of g.sparks){
    const [x,y,z,f]=project(p);
    if(z<=0)continue;
    const r=clamp(f*3/z,1,14);
    if(p.vx>0)line([[x,y],[x+r,y-r],[x+r*1.4,y+r]],"#242631",1,true);
    else glow(x,y,r*2.5,"#ff8434");
  }
  if(g.weather==="Storm"){
    const t=g.t;
    c.beginPath();
    for(let i=0;i<50+190*amount;i++){
      const x=((i*.618+t*.09)%1)*w,y=((i*.377+t*(1.2+(i%13)*.06))%1)*h;
      const d=(i%6)*2.5+6+Math.abs(g.speed)*.055;
      c.moveTo(x,y);c.lineTo(x+d*(.22+g.bank*.16),y+d);
    }
    c.strokeStyle="#cceaff6b";c.lineWidth=.84;c.stroke();
    if(!g.chase){
      for(let i=0;i<(g.detail>.65?36+72*amount:32);i++){
        const v=(i*.8183+t*(.16+(i%6)*.035+Math.abs(g.speed)*.00085))%1;
        const x=((i*.6282+.025*Math.sin(i*13+v*5)-v*g.bank*.12+1)%1)*w;
        const y=h*v*.83,r=1+(i%5)*.68;
        c.beginPath();c.ellipse(x,y,r,r*(1.58+Math.abs(g.speed)*.008),-g.bank*.32,0,Math.PI*2);
        c.fillStyle="#658fa542";c.fill();
        c.beginPath();c.arc(x,y,r*.81,.24,2.49);c.strokeStyle="#d0f5ffd6";c.stroke();
        line([[x,y-r],[x,y-5*r]],"#d2eeff33",.8);
      }
    }
    if(t%8.5<.18){
      const x=w*(.25+.49*Math.abs(Math.cos(Math.floor(t/8.5))));
      const path=Array.from({length:14},(_,i)=>[x+Math.sin(i*23.65)*11-i*2,h*i*.034]);
      line(path,"#cff0ff66",8);line(path,"white",1.7);
      for(const j of [4,7,9])line([path[j], [x+j*4,h*j*.041],[x+j*9,h*j*.048]],"#9fe9ffe6",1);
    }
  }
  c.restore();
}

import {enemies13} from "./flight-horizon.js";
import {cellUnits} from "./flight-supercell.js";
import {thunderRoles} from "./flight-thunder.js";
// Original mechanical invaders. Local +Y points along the nose.
// Components pivot independently so turrets can track and walkers can stride.
export function buildInvaders(geometry,mesh,legacy) {
  const iron=[.24,.27,.4],dark=[.058,.069,.13],plate=[.45,.5,.66],brass=[.68,.39,.16];
  const pink=[1.75,.07,.37],violet=[.87,.3,1.55],aqua=[.08,1.45,1.1],blue=[.14,.8,1.6],gold=[1.65,.66,.08];
  const v=(x,y,z)=>({x,y,z});
  const tone=(c,s)=>c.map(k=>k*s);
  let geo;
  function object(draw){
    geo=geometry();draw();
    return mesh(geo.data);
  }
  function box(x,y,z,w,l,h,c){geo.box(v,x-w/2,y-l/2,z-h/2,w,l,h,c);}
  function gem(x,y,z,w,l,h,c,steps=10){
    const at=(i,k)=>v(x+w*Math.cos(i*2*Math.PI/steps)*k,y+l*Math.sin(i*2*Math.PI/steps)*k,z);
    for(let i=0;i<steps;i++){
      const a=at(i,1),b=at(i+1,1);
      geo.tri(a,b,v(x,y,z+h),tone(c,.81+.19*Math.cos(i)));
      geo.tri(a,b,v(x,y,z-h),tone(c,.64+.2*Math.cos(i)));
    }
  }
  function beam(a,b,width,c){
    const l=Math.hypot(b.x-a.x,b.y-a.y)||1;
    const u=width*(b.y-a.y)/l,t=-width*(b.x-a.x)/l;
    const pt=(p,i)=>v(p.x+[u,0,-u,0][i],p.y+[t,0,-t,0][i],p.z+[0,width,0,-width][i]);
    for(let i=0;i<4;i++)geo.quad(pt(a,i),pt(b,i),pt(b,(i+1)%4),pt(a,(i+1)%4),i<2?c:tone(c,.68));
  }
  function crown(r,z,col,n=16){
    const p=(i,r,h)=>v(Math.cos(i*2*Math.PI/n)*r,Math.sin(i*2*Math.PI/n)*r,h);
    for(let i=0;i<n;i++){
      geo.quad(p(i,r,z),p(i+.92,r,z),p(i+.92,r*.84,z+3),p(i,r*.84,z+3),i%3?iron:plate);
      geo.quad(p(i,r,z),p(i+.92,r,z),p(i+.92,r,z-2.2),p(i,r,z-2.2),col);
    }
  }
  const models={};
  models.foundry=object(()=>{
    crown(84,-8,brass,18);crown(70,-2,pink,18);
    gem(0,0,12,53,53,32,dark);gem(0,0,46,22,22,58,plate);
    gem(0,0,94,10,10,21,gold);
    for(let i=0;i<8;i++){
      const x=55*Math.sin(i*Math.PI/4),y=55*Math.cos(i*Math.PI/4);
      box(x,y,15,21,21,53,iron);box(x,y,38,23,23,4,brass);
      gem(x,y,44,12,12,22,pink);
      beam(v(x,y,36),v(0,0,60),3,gold);
    }
  });
  models.dropship=object(()=>{
    gem(0,0,2,45,62,20,dark);gem(0,27,10,25,28,16,plate);
    crown(29,-13,pink,16);
    for(const s of [-1,1]){
      beam(v(0,-18,4),v(58*s,16,4),20,iron);
      for(const a of [-1,1]){
        const x=52*s,y=a*29;
        gem(x,y,2,16,28,19,plate);gem(x,y,-12,11,12,10,violet);
        beam(v(x,y,3),v(x*.44,0,4),9,iron);
        for(let j=0;j<4;j++)box(x,y+j*4-8,17,12,2,3,dark);
      }
      for(let j=0;j<6;j++)box(s*29,-42+j*12,9,8,7,8,j%3?iron:pink);
    }
  });
  models.swarm=object(()=>{
    gem(0,0,0,11,19,7,dark);gem(0,11,2,6,8,4,gold);
    for(const s of [-1,1]){beam(v(0,4,0),v(22*s,-16,5),4,brass);gem(20*s,-14,5,4,10,4,pink);}
  });
  models.destroyer=object(()=>{
    gem(0,0,0,61,145,37,dark,18);crown(48,19,gold,24);
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const y=74-j*36,x=(56+j*11)*s;
      beam(v(18*s,y,12),v(x,y-42,26),18,plate);
      gem(x,y-42,26,14,30,14,iron);gem(x,y-69,28,9,7,8,pink);
      beam(v(x,y-30,34),v(x,y+6,34),4,gold);
    }
  });
  models.guard=object(()=>{gem(0,0,0,24,24,16,iron);crown(35,1,aqua,16);gem(0,0,12,14,14,12,aqua);});
  models.elite=object(()=>{
    gem(0,0,0,15,63,9,iron);gem(0,24,8,9,15,7,pink);
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const x=(25+i*9)*s;
      beam(v(s*8,22-i*14,0),v(x,-12-i*14,7*i),8,i%2?plate:brass);
      gem(x,-12-i*14,7*i,5,17,5,gold);
    }
  });
  models.burrow=object(()=>{
    gem(0,0,5,21,22,16,iron);
    for(let i=0;i<9;i++){
      const x=Math.sin(i*.698),y=Math.cos(i*.698);
      beam(v(x*14,y*14,0),v(x*32,y*32,20),8,brass);gem(x*32,y*32,20,5,5,14,gold);
    }
  });
  models.artillery=object(()=>{
    box(0,0,-3,68,55,16,dark);crown(32,10,pink);
    for(const s of [-1,1]){
      beam(v(s*12,-15,12),v(s*12,54,58),12,plate);
      beam(v(s*12,54,58),v(s*12,63,64),9,gold);
      box(s*32,0,1,12,57,17,iron);
    }
  });
  models.jammer=object(()=>{
    gem(0,0,0,34,34,14,dark);box(0,0,19,6,6,45,iron);
    for(let i=0;i<4;i++)crown(12+5*i,29+7*i,violet,20);
  });
  models.scout=object(()=>{
    gem(0,0,0,26,32,11,iron,12);crown(26,0,blue);
    gem(0,4,7,14,16,9,dark);gem(0,18,7,8,4,4,blue);
    for(const s of [-1,1]){
      const p=(x,y,z)=>v(s*x,y,z);
      beam(p(12,-14,0),p(35,1,3),6,plate);
      beam(p(35,1,3),p(30,25,2),4,iron);
      beam(p(32,22,2),p(24,33,4),1.9,blue);
      beam(p(9,-22,4),p(18,-41,14),3,iron);
      gem(s*12,-23,1,7,5,5,blue);
    }
  });
  models.ghost=object(()=>{
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const x=i*12,y=46-i*15;
        const p=v(x*s,y,4-i*2),q=v((x+14)*s,y-17,1-i*2),r=v((x+10)*s,-29-i*4,6);
        geo.tri(p,q,r,i%2?dark:iron);
        geo.tri(p,r,v(x*s,-20,2),iron);
        beam(p,q,1.2,violet);beam(q,r,1.6,dark);
        gem((x+10)*s,-27-i*4,6,4,9,3,violet);
      }
    }
    gem(0,0,4,12,29,9,dark);gem(0,8,12,5,14,3,violet);
  });
  models.gunship=object(()=>{
    gem(0,0,0,43,70,26,iron,16);crown(45,2,gold);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const y=i*36-42;
        beam(v(s*18,y,1),v(s*68,y-9,12),11,plate);
        gem(s*67,y,11,17,29,12,dark);gem(s*67,y-21,11,13,14,9,gold);
        gem(s*67,y,19,9,13,5,pink);
      }
      beam(v(16*s,22,-6),v(26*s,74,-8),6,dark);
      gem(26*s,74,-8,5,7,5,gold);
    }
    gem(0,47,12,25,23,12,dark);gem(0,62,15,21,10,5,pink);
  });
  models.turret=object(()=>{gem(0,0,0,30,30,19,iron);crown(28,0,gold);gem(0,0,-15,13,13,12,pink);});
  models.interceptor=mesh(legacy(false,false));
  models.bomber=object(()=>{
    gem(0,0,1,40,61,19,iron);gem(0,27,11,20,26,11,dark);
    gem(0,48,11,14,5,4,gold);
    for(const s of [-1,1]){
      const p=(x,y,z)=>v(x*s,y,z);
      const spine=p(29,5,18);
      for(const [a,b,c] of [[p(8,53,2),p(82,0,-4),plate],[p(82,0,-4),p(81,-35,5),iron],
        [p(81,-35,5),p(23,-46,4),dark],[p(23,-46,4),p(8,53,2),iron]]){
        geo.tri(a,b,spine,c);geo.tri(a,b,p(29,4,-11),dark);
      }
      beam(p(17,46,4),p(80,1,-3),2.8,brass);
      beam(p(79,-27,3),p(82,0,-3),1.8,gold);
      for(const j of [28,56]){
        box(j*s,-21,2,17,50,14,iron);box(j*s,-47,2,14,4,10,dark);
        box(j*s,-49,2,10,2,6,gold);
        for(let y=-37;y<0;y+=8)box(j*s,y,9,10,2,2,brass);
        beam(p(j,-13,7),p(j+7,-41,25),4,plate);
      }
      for(let j=0;j<5;j++)gem(s*13,j*10-22,-13,6,6,10,j%2?brass:gold);
    }
  });
  models.crawler=mesh(legacy(false,true));
  models.walker=object(()=>{
    gem(0,0,10,21,29,14,iron);gem(0,20,14,14,13,7,dark);
    gem(0,31,14,9,4,3,violet);
    for(const s of [-1,1]){
      box(s*14,-5,20,11,25,12,iron);
      for(let j=0;j<4;j++)box(s*14,-13+6*j,26,8,2,1,violet);
    }
  });
  models.generator=object(()=>{
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,pt=(r,z)=>v(r*Math.cos(a),r*Math.sin(a),z);
      beam(pt(13,-8),pt(41,-9),5,plate);
      beam(pt(36,-10),pt(29,22),4,iron);
      beam(pt(29,22),pt(23,32),2,aqua);
    }
    gem(0,0,-3,34,34,9,dark);crown(34,0,aqua);
    gem(0,0,14,12,12,26,aqua,6);
  });
  const sections=Array.from({length:12},(_,i)=>mesh(legacy(true,false,i)));
  const fin=object(()=>{
    const v1=v(174,0,16),v2=v(232,-25,6),v3=v(232,25,6),blade=v(278,0,91);
    geo.tri(v1,v2,blade,iron);geo.tri(v1,v3,blade,plate);geo.tri(v2,v3,blade,dark);
    beam(v(208,0,30),blade,3,aqua);
    for(const s of [-1,1]){
      beam(v(130,12*s,-29),v(212,21*s,-20),3,blue);
      beam(v(215,21*s,-21),v(250,9*s,-5),3,aqua);
      beam(v(215,21*s,-22),v(197,15*s,-41),7,dark);
      gem(197,15*s,-42,6,7,5,gold);
    }
    for(let i=0;i<7;i++){
      const a=(i-3)*.064;
      const pt=(r,z)=>v(Math.cos(a)*r,Math.sin(a)*r,z);
      beam(pt(243,-14),pt(261,-6),5,iron);
      beam(pt(261,-6),pt(262,0),3,i%3?aqua:gold);
    }
  });
  const iris=object(()=>{
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,p=(r,d,z)=>v(r*Math.cos(a+d),r*Math.sin(a+d),z);
      geo.quad(p(74,0,-62),p(74,.49,-62),p(39,.62,-47),p(39,.2,-47),j%2?plate:iron);
      beam(p(69,0,-64),p(39,.2,-47),2.2,aqua);
    }
    gem(0,0,-43,36,36,18,aqua,16);
  });
  const emitter=object(()=>{
    crown(23,19,aqua,12);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      gem(21*Math.cos(a),21*Math.sin(a),20,4,4,9,i%2?aqua:plate,5);
    }
  });
  const weapon=object(()=>{
    gem(0,0,0,15,14,7,plate);
    for(const s of [-1,1]){
      box(s*8,14,3,5,34,6,dark);
      box(s*8,31,3,6,7,7,iron);
      box(s*8,35,3,4,1,5,pink);
    }
  });
  const launcher=object(()=>{
    gem(0,2,0,14,15,9,iron);
    for(const s of [-1,1]){
      box(s*10,8,4,14,26,13,dark);
      box(s*10,6,11,15,22,2,plate);
      for(const a of [7,13])for(const b of [1,7]){
        box(s*a,22,b,5,4,5,iron);gem(s*a,24,b,2.3,4,2.3,violet);
      }
      for(let i=0;i<4;i++)box(s*17.4,i*4,5,1,2,7,violet);
    }
  });
  const limb=object(()=>{
    beam(v(0,0,0),v(19,1,14),4,plate);
    gem(19,1,14,6,6,7,dark);
    gem(19,1,14,6.5,6.5,4,violet);
    beam(v(15,-2,13),v(10,-2,6),2.6,iron);
    beam(v(20,0,12),v(26,3,-3),4.4,plate);
    beam(v(21,-2,11),v(26,0,-2),1.15,violet);
    beam(v(21,4,10),v(26,7,-2),1.15,violet);
    gem(28,4,-14,4,4,5,dark);
    beam(v(19,1,14),v(28,4,-15),3,iron);
    beam(v(29,4,-15),v(34,8,-22),3,plate);
    box(34,8,-21,9,10,3,dark);
  });
  const ventRing=object(()=>{
    crown(79,-64,gold,24);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      gem(65*Math.cos(a),65*Math.sin(a),-64,11,11,8,i%3?gold:aqua);
    }
  });
  // Twelve independent outer docks break away along with the main hull.
  const dock=object(()=>{
    const at=(r,a,z)=>v(r*Math.cos(a),r*Math.sin(a),z);
    for(let i=0;i<10;i++){
      const a=-.25+i*.05;
      geo.quad(at(247,a,1),at(247,a+.049,1),at(381,a+.049,-14),at(381,a,-14),i%2?iron:dark);
      geo.quad(at(381,a,-14),at(381,a+.049,-14),at(381,a+.049,14),at(381,a,14),plate);
      beam(at(382,a,-10),at(382,a+.042,-10),3,i%3?blue:gold);
      beam(at(272,a,-5),at(370,a,-19),4,iron);
    }
    gem(336,0,0,88,26,36,iron);gem(417,0,0,13,14,13,violet);
    for(const s of [-1,1]){
      beam(v(248,24*s,0),v(382,55*s,-28),10,plate);
      gem(380,55*s,-28,17,18,22,dark);gem(380,55*s,-42,11,10,12,pink);
    }
  });
  const sensor=object(()=>crown(18,9,blue,9));
  const truss=object(()=>{
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9,p=(k,r,z)=>v(r*Math.cos(k),r*Math.sin(k),z);
      beam(p(a,435,20),p(a+.34,435,20),10,plate);
      beam(p(a,438,11),p(a+.32,438,11),3,j%3?blue:gold);
      gem(424*Math.cos(a),424*Math.sin(a),43,19,18,57,iron);
      gem(424*Math.cos(a),424*Math.sin(a),98,5,5,10,violet);
    }
  });
  const bodies13={...cellUnits,...enemies13};
  const arcs=Object.fromEntries(Object.keys(bodies13).map((id,j)=>[id,object(()=>{
    const col=[violet,pink,gold,brass,aqua,pink,blue,violet][j%8],size=bodies13[id][2];
    for(const s of [-1,1]){
      const r=size*(j===1?.96:.7),tip=v(s*r,-r*(.52+.15*(j%4)),3+j);
      const base=v(s*r*.27,r*.31,0);
      beam(base,tip,r*.12,dark);beam(v(base.x,base.y,base.z+3),v(tip.x,tip.y,tip.z+4),r*.026,col);
      for(let i=0;i<4;i++)gem(s*r*(.4+i*.13),-r*i*.14,7,r*.08,r*.2,4,col);
      if(id==="kraken"||id==="widow")for(let k=0;k<6;k++){
        const x=s*(16+k*size*.09),h=size*.09;
        beam(v(x,-17,0),v(x*1.21,-size*(1.15-.09*k),-h),5,dark);
        gem(x*1.21,-size*(1.15-.09*k),-h,4,8,4,col);
      }
      if(id==="scorpion13")beam(v(s*14,-16,0),v(s*23,-18,55),6,iron);
      if(j>=6&&size>80)for(let i=0;i<5;i++)box(s*(34+i*9),-25,12,8,118-12*i,17,iron);
      if(j===3)box(s*28,0,8,17,42,48,plate);
    }
    gem(0,0,size*.18,size*.24,size*.33,size*.14,plate);
    gem(0,0,size*.29,size*.14,size*.21,size*.08,col);
  })]));
  return (e,paint)=>{
    if(bodies13[e.role]){
      const id=e.role;
      paint(arcs[id],[0,0,0],id==="razor"?.083*Math.sin(e.t*3):0);
      if(id==="queen"||id==="tempest12"||id==="overlord"){
        for(let i=0;i<4;i++){
          const a=e.t*.88+i*Math.PI/2;
          paint(id==="queen"?models.swarm:sensor,[57*Math.cos(a),57*Math.sin(a),18+9*Math.sin(a*3)],-a);
        }
        paint(emitter,[0,0,29],e.t);
      }
      if(id==="prime13"||id==="sentinel"){
        paint(emitter,[0,0,47],-e.t*.9);
        for(let i=0;i<6;i++){
          const a=e.t*(.38+.12*(e.tier||0))+i*Math.PI/3,r=id==="prime13"?140:52;
          paint(sensor,[r*Math.cos(a),r*Math.sin(a),24+20*Math.sin(2*a)],a);
        }
      }
      if(id==="scorpion13")paint(launcher,[0,-18,54],e.turret-e.heading);
      if(id==="colossus")for(const s of [-1,1]){
        paint(limb,[s*30,19+Math.sin(e.t*3)*9,-1],s<0?Math.PI:0);paint(launcher,[s*26,0,37],e.turret-e.heading);
      }
      e={...e,role:bodies13[id][5]};
    }
    if(e.role==="carrier"){
      const time=e.split||0;
      if(e.fortress)paint(truss,[0,0,0],-e.t*.46);
      for(let i=0;i<12;i++){
        const a=(i+.5)*Math.PI/6;
        const u=Math.max(0,time-.35-(i*7%12)*.089);
        const distance=u*(17+(i%3)*7)+Math.max(0,time-1.8)*(69+(i%5)*14);
        const offset=[Math.cos(a)*distance,Math.sin(a)*distance,(i%5-2)*u*31-u*u*14];
        const spin=u*u*.014*(i%2?1:-1);
        paint(sections[i],offset,spin);
        paint(fin,offset,spin-a);
        paint(dock,offset,spin-a);
      }
      if(time<1.8){
        paint(ventRing,[0,0,0],-e.t*.76);
        paint(iris,[0,0,0],e.t*(e.hp<=e.max*.5?1.8:.75));
      }
      return;
    }
    if(thunderRoles[e.role]){
      const id=e.role;
      if(e.capital){
        for(const s of [-1,1]){
          paint(models.destroyer,[s*49,7,0],s*.09);
          if(e.armour>0)paint(models.guard,[s*58,-30,27],s*e.t);
          paint(sensor,[s*55,-69,10],e.t*3);
        }
      }
      if(id==="nest"||id==="harvester"||id==="core"||id==="caller"){
        for(let i=0;i<3;i++){
          const a=e.t*.7+i*2.094;paint(sensor,[Math.sin(a)*36,Math.cos(a)*36,23+Math.sin(e.t*2)*10],a);
        }
        paint(emitter,[0,0,30],-e.t);
      }
      if(id==="mk2"||id==="wraith")for(const side of [-1,1])paint(models.swarm,[19*side,-20,side*Math.sin(e.t*4)*4],side*.25);
      if(id==="siege")paint(weapon,[0,-6,34],e.turret-e.heading);
      e={...e,role:thunderRoles[id][5]};
    }
    paint(models[e.role]);
    if(e.role==="foundry")paint(emitter,[0,0,35],e.t*.72);
    if(e.role==="dropship")paint(sensor,[0,0,-28],-e.t*1.4);
    if(e.role==="walker"){
      for(const s of [-1,1])for(let j=-1;j<=1;j++){
        const phase=(e.stride||0)+j*Math.PI+(s<0?Math.PI:0);
        paint(limb,[10*s,16*j+Math.cos(phase)*4,10+Math.max(0,Math.sin(phase))*5],s===1?-.24*j:Math.PI+.24*j);
      }
      paint(launcher,[0,0,26],e.turret-e.heading);
    }
    if(e.role==="turret")paint(weapon,[0,0,-16],0);
    if(e.role==="generator"||e.role==="guard"||e.role==="jammer")paint(emitter,[0,0,0],e.t*1.7);
    if(e.role==="scout")paint(sensor,[0,0,0],e.t*1.3);
    if(e.role==="crawler")paint(weapon,[0,0,18],e.turret-e.heading);
  };
}

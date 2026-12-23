// Shared landscape meshes. One instanced draw per object class at each detail level.
export function landscape13(geometry,mesh){
  const xyz=(x,y,z)=>({x,y,z}),dark=[.13,.17,.21],leaf=[.22,.36,.13],bark=[.33,.23,.15],sand=[.77,.67,.49],
    silver=[.71,.76,.78],red=[.67,.21,.12],window13=[.09,.28,.36],lit=[1.24,1.1,.61];
  function make(build){
    const m=geometry(),box=(...p)=>m.box(xyz,...p);
    build(box,m.tri,m.quad);return mesh(m.data);
  }
  const forest=make((b,t)=>{
    b(-.38,-.38,-2,.76,.76,6,bark);
    for(let i=0;i<6;i++){
      const p=j=>xyz(3.5*Math.sin(j*1.0472),3.5*Math.cos(j*1.0472),4.2);
      t(p(i),p(i+1),xyz(.21,0,10.6),i<3?leaf:[.13,.25,.095]);
      t(p(i),p(i+1),xyz(0,0,2),[.11,.22,.06]);
    }
  });
  const home=make((b,t,q)=>{
    b(-11,-10,-.65,22,20,.85,[.32,.42,.22]);b(-7,-5,-2,14,10,6.8,sand);
    for(const s of [-1,1]){
      q(xyz(-8,s*6,4.6),xyz(8,s*6,4.6),xyz(8,0,7.9),xyz(-8,0,7.9),s>0?red:[.44,.18,.12]);
      t(xyz(7*s,0,7.85),xyz(7*s,-6,4.6),xyz(7*s,6,4.6),sand);
      b(-5,s*5-.16,1.35,4,.32,2,window13);b(2,s*5-.16,.22,2,.32,3.3,bark);
      b(-11,s*10,.1,22,.2,1,leaf);
    }
    b(4,1,5,1.2,1.3,3,bark);
  });
  const storage=make(b=>{
    b(-26,-17,-6,52,34,17,silver);b(-27,-18,11,54,36,1,dark);
    for(let k=0;k<4;k++)b(-22+k*12,-17.4,0,9,.8,8,window13);
    for(let j=0;j<7;j++)b(-25+j*7,-39,0,6,15,4,[red,window13,sand][j%3]);
  });
  const pylon=make((b,t,q)=>{
    b(-1,-1,-5,2,2,37,dark);
    for(const s of [-1,1]){
      t(xyz(s*6,0,-2),xyz(0,0,30),xyz(s*4.8,0,-2),dark);
      b(-10,-.5,s*4+23,20,1,.8,dark);
      for(let j=0;j<6;j++){
        const point=(k,h)=>xyz(s*8,k*30,27+Math.sin(k*.5236)*-5+h);
        q(point(j,0),point(j,.24),point(j+1,.24),point(j+1,0),dark);
      }
    }
  });
  const tower=make(b=>{b(-2,-2,-8,4,4,89,silver);b(-2,-4,80,4,9,4,silver);b(-.6,0,84,1.2,1,1,[1.6,.1,.09]);});
  const blades=make((b,t)=>{
    for(let i=0;i<3;i++){
      const a=i*2.0944,p=(r,u)=>xyz(Math.sin(a)*r+Math.cos(a)*u,-5,Math.cos(a)*r-Math.sin(a)*u);
      t(p(0,-2.4),p(0,2.4),p(39,-2),silver);
      t(p(36,-2.2),p(36,-1.4),p(40,-2),red);
    }
  });
  const coach=make(b=>{
    b(-1.8,-10,.5,3.6,20,3.9,silver);b(-1.86,-9,2,3.72,18,1.65,window13);
    b(-1.83,-10,1.4,3.66,20,.5,red);b(-1.65,10,1,3.3,.2,.54,lit);
  });
  const rails=make(b=>{b(-3,-26,-.8,6,52,1,bark);for(const s of [-1,1])b(s,-26,.2,.22,52,.22,silver);});
  const antelope=make(b=>{
    b(-.45,-1.1,.88,.9,2.2,.85,bark);b(-.25,.66,1,.5,.62,1.37,sand);
    for(const s of [-1,1])for(const j of [-1,1])b(s*.29,j*.85,0,.14,.18,1.2,dark);
  });
  const station=make(b=>{b(-9,-9,-2,18,18,11,dark);b(-1,-1,9,2,2,15,silver);b(-12,-2,24,24,4,7,window13);});
  const bridge=make(b=>{b(-46,-8,6,92,16,2,dark);for(let j=-2;j<=2;j++)b(j*20,-6,-7,4,12,13,silver);});
  const truck=make(b=>{for(let j=0;j<5;j++){b(-2,j*13,0,4,10,3,leaf);b(-2,j*13+8,3,4,2,.74,window13);}});
  const strip=make(b=>{b(-23,-280,-1,46,560,2,dark);for(let i=0;i<12;i++)b(-1,-260+i*45,1,2,21,.2,lit);});
  const wreck=make(b=>{for(let i=0;i<11;i++)b(Math.cos(i*3.9)*14,Math.sin(i)*8,-2,6,6,3+i%5,dark);});
  const deck=make(b=>{
    b(-38,0,-14,76,374,14,[.19,.23,.28]);b(24,124,0,13,65,17,dark);
    b(21,138,17,17,45,7,window13);b(29,149,23,2,3,32,silver);
    for(let j=0;j<16;j++)for(const s of [-1,1]){
      b(s*19,j*23,.05,.7,22,.07,sand);b(s*26,j*23,.15,.8,1,.26,lit);
      b(0,j*23,.08,.44,11,.11,silver);
    }
    for(let i=0;i<5;i++)b(-19,112+i*18,.19,38,.55,.16,bark);
  });
  const ocean=make(b=>b(-30000,-30000,-12,60000,60000,0,[.04,.27,-.45]));
  const scar=make(b=>{for(let i=0;i<13;i++)b(Math.sin(i*2.6)*13,i*9,.22,8,9,.24,[.06,.055,.05]);});
  const dune=make((b,t)=>{
    for(let i=0;i<24;i++){
      const point=j=>xyz(411*Math.sin(j*.2618),310*Math.cos(j*.2618),-22);
      t(point(i),point(i+1),xyz(15,20,106),i%2?sand:[.61,.5,.36]);
    }
  });
  const island=make((b,t)=>{
    for(let j=0;j<24;j++){
      const p=i=>xyz(1030*Math.cos(i*.2618),678*Math.sin(i*.2618),0);
      t(p(j),p(j+1),xyz(0,0,24),leaf);
    }
    b(-12,-12,21,24,24,34,silver);b(-16,-16,55,32,32,4,red);
  });
  let lots,rail,wind,animals,id;
  function place(field,terrain){
    id=terrain.icao;
    let n=31337;
    const next=()=>((n=n*16807%2147483647)/2147483647);
    const groups=[[],[],[],[],[],[]],z=terrain.height;
    const push=(i,x,y,s)=>{const h=z(x,y);if(h+terrain.base>1)groups[i].push([x,y,h,s]);};
    const bush=["FAKN","FAHT","FAPH","FAPP","FASZ"].includes(id);
    for(let i=0;i<175;i++){
      const x=next()*18500-9250,y=next()*18500-9250;
      if(Math.hypot(x,y)<2450)continue;
      const town=!bush&&i%4===0;
      for(let j=0;j<(town?28:bush?78:42);j++){
        if(town)push(1,x+(j%7)*27,y+Math.floor(j/7)*31,1);
        else push(0,x+next()*670,y+next()*620,.48+next()*1.23);
      }
    }
    for(let i=0;i<26;i++)push(2,3110+i%6*80,-1450+Math.floor(i/6)*95,1);
    for(let j=0;j<32;j++)push(3,-3370,-2800+j*180,1);
    rail=field[0];wind=[];animals=[];
    for(let j=0;j<208;j++){
      const a=rail.point(-3950+j*52,1110);
      groups[4].push([a.x,a.y,z(a.x,a.y)+.51,1]);
    }
    for(let i=0;i<16;i++){
      const p=rail.point(1750+i%8*195,-2710-Math.floor(i/8)*245);
      p.z=z(p.x,p.y);if(p.z+terrain.base>0)wind.push(p);
    }
    if(bush)for(let i=0;i<18;i++)animals.push(rail.point(740+next()*90,420+next()*72));
    if(["FAOR","FALA","FAGM"].includes(id))for(let j=0;j<5;j++)push(5,-5900+j*560,1600+340*Math.sin(j),1);
    lots=[forest,home,storage,pylon,rails,dune].map((m,i)=>({m,all:groups[i],data:new Float32Array(4*groups[i].length)}));
  }
  function draw(g,view,spin){
    const [x,y]=view.eye,quality=g.visual?.range??g.detail??1,reach=quality<.63?1700:quality<.92?3500:7200;
    const near=p=>(p.x-x)**2+(p.y-y)**2<reach*reach;
    if(g.deckTrial){
      ocean();const p=g.r.point(0,0);deck(p.x,p.y,0,g.r.angle);return;
    }
    for(const [i,lot] of lots.entries()){
      let count=0;
      const range=i===5?12000:reach;
      for(const p of lot.all){
        if((p[0]-x)**2+(p[1]-y)**2>range*range)continue;
        lot.data.set(p,count*4);count++;
      }
      if(count)lot.m(0,0,0,i===4?rail.angle:0,null,1,lot.data.subarray(0,count*4));
    }
    for(const p of wind)if(near(p)){tower(p.x,p.y,p.z);spin(blades,p,g.t*.71+p.x*.008);}
    for(let j=0;j<8;j++){
      const p=rail.point(-3500+(g.t*31+5100)%10000-j*21,1110);
      if(near(p))coach(p.x,p.y,g.terrain.height(p.x,p.y)+1,rail.angle);
    }
    for(const p of animals)if(near(p)){
      const dx=p.x+19*Math.sin(g.t*.04);
      antelope(dx,p.y,g.terrain.height(dx,p.y),p.y);
    }
    if(id==="FACT")island(-16200,18200,-g.terrain.base);
    for(const p of g.sites||[])(p.hp>0?[station,storage,bridge,truck,strip][p.kind]:wreck)(p.x,p.y,p.z,g.r.angle);
    if(g.runwayHP===0){const p=g.r.point(103,0);scar(p.x,p.y,0,g.r.angle);}
  }
  return {place,draw};
}

// Scenic silhouettes only. Keep the airfield and mission corridors clear.
export function district({tri,quad,box},icao,site,height,base,r,rand){
  const stone=[.77,.62,.43],roof=[.35,.22,.16],glass=[.13,.31,.43],grey=[.52,.57,.57],sand=[.84,.78,.63];
  const block=(x,y,w,l,h,col)=>{
    box(site,x,y,-18,w,l,h+18,col);
    box(site,x-1,y-1,h,w+2,l+2,1.8,grey);
    box(site,x+w*.12,y+l*.3,h+2,w*.27,l*.4,5,stone);
  };
  if(["FAOR","FALA","FAGM"].includes(icao)){
    // Open drum with a crown of illuminated panels, and a stepped glass district.
    const ring=(i,z,r=31)=>site(510+r*Math.cos(i*Math.PI/16),100+r*Math.sin(i*Math.PI/16),z);
    for(let i=0;i<32;i++){
      for(const [z,h,c] of [[-22,175,i%3?grey:glass],[153,17,[1.2,.13,.05]]])
        quad(ring(i,z),ring(i+1,z),ring(i+1,z+h),ring(i,z+h),c);
      quad(ring(i,170),ring(i+1,170),ring(i+1,170,18),ring(i,170,18),sand);
      quad(ring(i,170,18),ring(i+1,170,18),ring(i+1,0,18),ring(i,0,18),glass);
    }
    for(let i=0;i<11;i++){
      const x=i*77-390,h=68+rand()*146;
      block(x,530,62,63,h,glass);block(x+3,533,37,42,h+17,grey);
    }
  }
  if(["FAWK","FAWB","FASK","FAGC"].includes(icao)){
    for(let s of [-1,1]){
      block(115*s-65,450,130,42,29,stone);
      block(s*61-12,452,24,24,58,sand);
      for(let j=0;j<10;j++)box(site,58*s+j*12*s,448,30,12,44,4,roof);
      for(let j=0;j<7;j++)box(site,s*j*7-4,474-j*j*.44,0,8,18,23,stone);
    }
    for(let i=0;i<5;i++)box(site,-32+i*2,-540+i*2,-14+i*14,64-i*4,64-i*4,15,stone);
    for(let x of [-30,21])for(let y of [-539,-489])box(site,x,y,0,10,10,51,roof);
  }
  if(icao==="FACT"||icao==="FAGG"){
    const cape=icao==="FACT";
    for(let j=0;j<(cape?1:9);j++){
      const x=cape?-18200:j*2240-9800,y=cape?-850:9700+800*Math.cos(j*1.91),z=height(x,y);
      const h=cape?669-base:Math.max(z+160,800+440*rand()-base);
      const peak=(i,u)=>{
        const a=i*Math.PI/18,d=(cape?1090:2020)*(1-u)*(.95+.09*Math.sin(7*a+j));
        return {x:x+d*Math.cos(a)+220*u,y:y+d*Math.sin(a),z:z+(h-z)*u-120*(1-u)};
      };
      for(let i=0;i<36;i++){
        const col=[.31+.095*Math.sin(i),.32+.055*Math.sin(i),.27];
        tri(peak(i,0),peak(i+1,0),peak(i,.74),col);
        tri(peak(i+1,0),peak(i+1,.74),peak(i,.74),col);
        tri(peak(i,.74),peak(i+1,.74),peak(i,1),grey);
      }
    }
  }
  if(icao==="FALE"||icao==="FAGG"){
    for(let j=0;j<31;j++){
      const x=j*120-1740;
      block(x,-790,45+rand()*40,42,18+rand()*83,j%2?sand:glass);
      box(site,x,-868,0,120,22,1,sand);
    }
  }
  // Broken granite outcrops in clusters and road junction signals.
  for(let j=0;j<90;j++){
    const p=r.point(rand()*8500-2600,(j%2?-1:1)*(1350+rand()*3800));
    for(let i=0;i<7;i++){
      const x=p.x+rand()*100,y=p.y+rand()*90,z=height(x,y),size=3+rand()*17;
      if(z+base<5)continue;
      const v=a=>({x:x+size*Math.cos(a),y:y+size*Math.sin(a),z:z-3});
      for(let k=0;k<5;k++)tri(v(1.25664*k),v(1.25664*(k+1)),{x:x+3,y,z:z+.8*size},k%2?[.36,.31,.27]:[.52,.45,.38]);
    }
  }
  for(const along of [-460,1760])for(const sign of [-1,1]){
    const a=r.point(along,820+sign*11),z=height(a.x,a.y);
    const v=(x,y,h)=>({x:x+a.x,y:y+a.y,z:z+h});
    box(v,0,0,0,.32,.32,6,grey);box(v,-.3,-.25,4,.9,.8,2,[.07,.08,.1]);
    box(v,-.12,-.35,sign>0?5.4:4.25,.54,1,.41,sign>0?[1.7,.08,.06]:[.1,1.6,.4]);
  }
}
export function rescueModel(geometry,mesh){
  const body=geometry(),blade=geometry(),v=(x,y,z)=>({x,y,z});
  const pale=[.9,.93,.86],red=[1.25,.16,.06],dark=[.05,.12,.15];
  body.box(v,-1,-2,0,2,4,1.7,pale);body.box(v,-.95,2,.18,1.9,1.22,1.36,dark);
  body.box(v,-.18,-6.4,.91,.36,4.4,.41,red);body.box(v,-.1,-6.3,1.2,.24,.75,1.1,pale);
  body.box(v,-.12,-.12,1.7,.24,.24,.8,dark);
  for(const s of [-1,1]){
    body.box(v,s*.91-.06,-1.96,-.48,.12,4,.13,dark);
    body.box(v,s*.91-.06,0,-.4,.12,.2,.4,dark);
    body.box(v,s-.04,-.5,.64,.08,1,.3,red);body.box(v,s-.04,-.15,.28,.08,.3,1,red);
    body.box(v,s-.04,.66,.85,.08,1.26,.64,dark);
    blade.box(v,-.15,s*2.9-2.9,0,.3,5.8,.06,dark);blade.box(v,s*2.9-2.9,-.15,0,5.8,.3,.06,dark);
  }
  const a=mesh(body.data),b=mesh(blade.data);
  return (p,t)=>{a(p.x,p.y,p.z,p.heading);b(p.x,p.y,p.z+2.5,t*19);};
}

// Project arcs and debris in the same coordinates as the carrier's segmented hull.
export function encounter(c,g,w,h,project,{line,ring,glow,label}){
  const b=g.carrier;
  if(!b||g.wave!==4)return;
  const t=g.sceneTime,ending=g.scene==="collapse",clock=g.t+(g.reelTime||0);
  const [x,y,d,f]=project(b);
  const [vx,vy,vz]=project({...b,z:b.z-68});
  c.save();
  const stripe=(p,q,col,width)=>{
    const [a,b,z]=project(p),[i,j,k]=project(q);
    if(z>1&&k>1)line([[a,b],[i,j]],col,width);
  };
  function orbit(r,z,angle){
    return {x:b.x+r*Math.sin(angle),y:b.y+r*Math.cos(angle),z:b.z+z};
  }
  if(b.revealed&&d>1&&Math.hypot(g.x-b.x,g.y-b.y)<1125){
    const size=Math.min(w,260*f/d);
    c.globalCompositeOperation="lighter";
    if(vz>1&&g.z<b.z-60&&(!ending||t<1.8)){
      glow(vx,vy,size*(.25+.04*Math.sin(clock*6)),b.hp>b.max*.5?"#27cfdc":"#ff5728");
    }
    if(ending||b.hp<b.max*.5){
      for(let i=0;i<9;i++){
        const angle=clock*.26+i*2.4;
        const p=orbit(137+41*Math.sin(i*15),16,angle);
        const [sx,sy,z]=project(p);
        if(z<0)continue;
        const heat=ending?Math.min(1,Math.max(0,(t-i*.13)*2))*Math.max(0,1-t/3):.35;
        if(heat)glow(sx,sy,size*heat*(.23+.07*Math.sin(clock*17+i)),"#ff590f");
      }
    }
    if(ending&&t>1.75){
      const age=t-1.75;
      const opacity=Math.max(0,1-age/2.75);
      c.globalAlpha=opacity;
      glow(x,y,size*(.31+Math.min(1.4,age*2)),"#ff7a30");
      const radius=age*590;
      for(let i=0;i<96;i++){
        const a=i*Math.PI/48;
        stripe(orbit(radius,0,a),orbit(radius,0,a+Math.PI/48),"#ffc382",5*opacity+.5);
      }
      for(let i=0;i<95;i++){
        const a=i*6.28/95;
        const particle=u=>orbit((86+Math.abs(Math.sin(i*40))*254)*u,Math.cos(i*30)*122*u-u*u*17,a);
        stripe(particle(age),particle(Math.max(0,age-.08)),i%2?"#ff902c":"#ffeed6",1+i%3);
      }
    }
    if(ending&&t>1.16){
      for(let j=0;j<52;j++){
        const a=j*2.39996,k=Math.max(0,t-1.16-(j%7)*.105);
        const radius=93+(j%11)*25+k*(47+j%9*12);
        const height=(j%5)*13+k*(j%4*27)-k*k*32;
        const [x,y,d]=project(orbit(radius,height,a));
        if(d<2)continue;
        const r=Math.min(42,Math.max(2,f*7/d));
        glow(x,y,r*3,j%3?"#ff6724":"#ffd76b");
        c.save();c.translate(x,y);c.rotate(k*3.4+a);c.fillStyle="#291e27";c.fillRect(-r,-r*.39,r*2,r*.78);c.restore();
      }
    }
    if(!ending&&g.scene){
      const a=t*2.15;
      for(let j=0;j<4;j++){
        let p=orbit(82,-68,a+j*1.57);
        for(let k=1;k<14;k++){
          const q=orbit(82+k*13,-68+k*4+Math.sin(clock*27+k*16)*9,a+j*1.57+.12*Math.sin(k*2+clock*4));
          stripe(p,q,"#4278e38e",5);stripe(p,q,"#a2eaff",1.3);p=q;
        }
      }
    }
  }
  c.restore();
  if(g.scene){
    const alpha=Math.min(1,t*3,Math.max(0,((ending?5.2:3.6)-t)*3));
    c.save();
    c.globalAlpha=alpha;c.fillStyle="#020912";
    c.fillRect(0,0,w,h*.115);c.fillRect(0,h*.86,w,h*.14);
    const head=ending?"REACTOR BREACH":"CONTACT   /   MOTHERSHIP";
    const sub=ending?"Airspace secured":b.ward?"Destroy both turrets to expose the vent":"Stay below the hull  ·  Aim up at the vent";
    label(head,w*.5,h*.913,19,ending?"#ffc482":"#9affee");
    label(sub,w*.5,h*.961,14,"#e7f6ff");
    c.restore();
  }else if(b.pulseTarget){
    const p=b.pulseTarget,[a,k,r]=project(p);
    const safe=Math.hypot(p.x-g.x,p.y-g.y,p.z-g.z)>=p.radius;
    if(r>1)ring(a,k,Math.min(w,p.radius*f/r),safe?"#8effdd":"#ff5c7b");
    if(p.fired){
      stripe({...b,z:b.z-64},p,"#ed338a6b",34);
      stripe({...b,z:b.z-64},p,"#ffe4ed",6);
      if(r>1)glow(a,k,Math.min(w,82*f/r),"#ff4285");
    }else{
      c.save();c.strokeStyle=safe?"#70ffcf":"#ff446d";c.lineWidth=5;
      c.globalAlpha=.5+.25*Math.sin(clock*11);c.strokeRect(2,2,w-4,h-4);c.restore();
    }
  }
}

// Procedural family airframes. Local axes are starboard, nose and up.
// Each animated attachment has its own pivot in this frame.
export function buildAircraft(g){
  const {jet,rotor,prop,light,wide}=g;
  const twin=g.twin||/^(C130|C30J|A400)$/.test(g.code);
  const heavy=/^(A34.|A388|B74.|C130|C30J|A400)$/.test(g.code);
  const size=rotor?12:jet?16:light?10:wide?56:prop?22:32;
  const height=rotor?1.72:jet?1.96:light?1.42:size*.097;
  const span=jet?5.85:rotor?6.25:light?5.72:size*.52;
  const parts=[];
  let array;
  const part=(name,pivot=[0,0,0])=>{
    array=[];parts.push({name,pivot,array});
  };
  const tri=(a,b,c,col)=>array.push(...a,...col,...b,...col,...c,...col);
  const quad=(a,b,c,d,col)=>{tri(a,b,c,col);tri(a,c,d,col);};
  const tint=(c,n)=>c.map(v=>v*n);
  const black=[.046,.06,.09],steel=[.4,.48,.56],grey=[.22,.28,.35];
  const custom=({Cobalt:[.08,.26,.52],Desert:[.72,.55,.33],Graphite:[.12,.13,.15],Savanna:[.43,.46,.24],Protea:[.49,.19,.24],Midnight:[.09,.15,.25],Sand:[.69,.53,.32],Arctic:[.89,.96,.98],Obsidian:[.095,.11,.16],Copper:[.93,.36,.105],Indigo:[.32,.29,.68],Amber:[.87,.47,.13],Ruby:[.72,.14,.19],Jade:[.07,.58,.39]})[g.colour];
  const paint=custom||([null,null,null,[.46,.53,.48],[.34,.45,.57],[.16,.21,.29]][g.kit])|| (jet?[.39,.49,.57]:rotor?[.21,.29,.27]:[.88,.923,.94]);
  const trim=jet?[.105,.18,.26]:rotor?[.09,.15,.18]:[.045,.22,.37];
  const stripe=rotor?[1,.59,.12]:[.99,.35,.094],cyan=[.05,.78,.82];
  const cabin=[.075,.21,.32],shine=[.17,.42,.54],rubber=[.06,.065,.075];
  const axis=(x,y,z)=>[x,y,z];
  const swap=(x,y,z)=>[x,z,y];
  const across=(x,y,z)=>[y,x,z];
  // Rings follow the longitudinal axis. Radius and centre vary at each station.
  function loft(rows,col,steps=32,orient=axis) {
    let last;
    for(const [y,w,h,z=0,x=0,c=col] of rows) {
      const next=[];
      for(let i=0;i<steps;i++){
        const a=i*Math.PI*2/steps;
        next.push(orient(x+w*Math.cos(a),y,z+h*Math.sin(a)));
      }
      if(last) for(let i=0;i<steps;i++){
        const j=(i+1)%steps;
        quad(last[i],last[j],next[j],next[i],c);
      }
      last=next;
    }
  }
  const tube=(a,b,r,z,x,col,orient=axis,n=12)=>loft([[a,0,0,z,x],[a,r,r,z,x],[b,r,r,z,x],[b,0,0,z,x]],col,n,orient);
  function prism(path,thickness,col){
    const lower=path.map(p=>p.map((v,i)=>v-thickness[i]));
    for(let i=1;i<path.length-1;i++){
      tri(path[0],path[i],path[i+1],col);
      tri(lower[0],lower[i+1],lower[i],tint(col,.8));
    }
    for(let i=0;i<path.length;i++){
      const j=(i+1)%path.length;
      quad(path[i],lower[i],lower[j],path[j],tint(col,.62));
    }
  }
  function box(x,y,z,w,l,h,col){
    prism([[x,y,z],[x+w,y,z],[x+w,y+l,z],[x,y+l,z],[x,y,z]], [0,0,h],col);
  }
  function fin(x,y,z,h,l,cant=0) {
    const a=x+cant;
    prism([[x,y,z],[x,y+l,z],[a,y+.34*l,z+h],[a,y-.08*l,z+h]],[.09,0,0],trim);
    prism([[a,y-.08*l,z+h],[a,y+.34*l,z+h],[a,y+.39*l,z+h*.93],[a,y-.07*l,z+h*.93]],[.1,0,0],stripe);
    for(const s of [-1,1]){
      const j=x+cant*.66+(s===1?.04:-.13);
      tri([j,y+.09*l,z+h*.8],[j,y+.42*l,z+h*.48],[j,y+.15*l,z+h*.51],cyan);
    }
  }
  function stencil(label,point,width){
    if(!label||typeof document==="undefined")return;
    const plate=document.createElement("canvas");plate.width=64;plate.height=10;
    const ctx=plate.getContext("2d");ctx.fillStyle="#fff";ctx.font="bold 9px monospace";
    ctx.fillText(label,0,8);
    const count=Math.min(64,Math.ceil(ctx.measureText(label).width)),pix=ctx.getImageData(0,0,64,10).data;
    const v=(x,y)=>point((x/count-.5)*width,(.5-y/10)*width*10/count);
    quad(v(-1,-1),v(count+1,-1),v(count+1,11),v(-1,11),black);
    for(let y=0;y<10;y++)for(let x=0;x<count;x++)if(pix[(y*64+x)*4+3]>95)
      quad(v(x,y),v(x+1,y),v(x+1,y+1),v(x,y+1),[.97,.98,1]);
  }
  part("body");
  if(g.mode!=="free")for(const s of [-1,1]){
    const y=jet?-.46:1.9,x=jet?1.39:1.06;
    stencil(g.callsign||"ZA",(a,b)=>[s*(x+.01),y+a*s,b+.08],1.15);
    stencil(g.tail||"ZA-01",(a,b)=>jet?[s*(1.25+(g.kit===5?1.57:.64)*(.37+b/2)),a*s-5.61,1.26+b]:[s*.41,a*s-4.05,.65+b],1.36);
    for(let i=0;i<Math.min(10,g.victories||0);i++)
      box(s*(x+.016),y+s*((i%5)-2)*.154,.34+Math.floor(i/5)*.155,.016,.092,.106,[1,.76,.22]);
    const item=g.racks?.[s<0?0:1];
    if(item){
      const xx=s*(jet?3.18:2.16);
      tube(-2.2,.12,item==="Bomb"?.38:.23,-.43,xx,trim);
      if(item==="Rockets")for(let n=0;n<6;n++)tube(.1,.21,.051,-.43+.12*Math.cos(n*1.047),xx+.12*Math.sin(n*1.047),black);
      else tube(.12,.19,.19,-.43,xx,item==="EMP"?cyan:stripe);
    }
  }
  if(jet){
    loft([[-6.4,.86,.52,.03],[-4,1.36,.87],[1,1.3,.91],[3.6,.94,.75],[5.9,.68,.64],[7.7,.12,.13,-.12,0,trim],[8.1,0,0,-.16]],paint);
    loft([[.1,.04,.05,.87],[1.5,.72,.61,.79],[3,.65,.63,.73],[4.8,.08,.06,.64]],cabin,22);
    loft([[2.54,.72,.68,.74],[2.64,.72,.68,.74]],trim,22);
    tube(7.8,8.5,.037,-.15,0,steel);
    for(const s of [-1,1]) {
      const v=(x,y,z)=>[x*s,y,z];
      prism([v(.67,4,.06),v(1.9,.55,.16),v(5.85,-3.55,.19),v(5.75,-4.45,.12),v(1.01,-4.87,.16)], [0,0,.2],paint);
      prism([v(1,-4.86,.18),v(4.93,-4.53,.145),v(4.28,-3.8,.18),v(1,-3.65,.22)],[0,0,.06],steel);
      tri(v(1.76,-.65,.23),v(4.92,-3.19,.23),v(1.12,-3.55,.3),trim);
      tri(v(2.8,-1.94,.28),v(4.18,-3.1,.27),v(2.08,-3.24,.31),cyan);
      prism([v(.72,-4.68,.12),v(3.2,-7.12,.03),v(3.18,-7.83,.04),v(.65,-7.03,.18)],[0,0,.13],paint);
      const x=.77*s;
      loft([[-6.65,.57,.56,-.03,x],[-4,.75,.82,-.05,x],[.6,.69,.6,-.24,x],[1.45,.63,.5,-.34,x],[1.46,0,0,-.34,x,black]],paint);
      loft([[-7.18,.46,.46,0,x],[-6.62,.6,.58,0,x]],grey);
      tube(-7.2,-7.14,.44,0,x,black);
      const gold=[1.4,.82,.19];
      fin(s*1.07,-6.56,.47,g.kit===5?1.55:2.46,3.8,(g.kit===5?1.57:.64)*s);
      if(g.kit===9){
        tube(-5.14,-2.1,.28,.16,s*5.66,steel);
        loft([[-5.45,0,0,.16,s*5.66],[-5,.29,.29,.16,s*5.66],[-2,.29,.29,.16,s*5.66],[-1.66,0,0,.16,s*5.66]],stripe);
      }else if(g.kit===10){
        prism([v(.72,4.14,.31),v(3.27,1.15,.27),v(1.07,1.31,.28)],[0,0,.14],steel);
        prism([v(1.24,1.24,.29),v(6.8,-4.51,.19),v(1.5,-4.57,.21)],[0,0,.12],paint);
      }else if(g.kit===11){
        prism([v(.3,5.12,.34),v(7.8,-4.82,.01),v(3.54,-4.22,.21),v(.62,-6.31,.32)],[0,0,.17],trim);
        fin(2.21*s,-5.38,.32,1.1,2.46,s*1.88);
      }
      if(g.kit===6){
        prism([v(0,5.9,.24),v(8.4,-2.8,.03),v(4.8,-6.54,.16),v(2.64,-4.72,.36),v(1,-6.51,.3)],[0,0,.26],paint);
        tri(v(2,3,.58),v(7.2,-2.75,.34),v(2.2,-3.22,.58),trim);
      }
      if(g.kit===7){
        prism([v(1.1,1.4,.16),v(8.8,-1.7,.3),v(8.5,-4,.31),v(.98,-5,.21)],[0,0,.27],paint);
        loft([[-5,.2,.1,-.16,s*6.45],[-3,.42,.45,-.17,s*6.45],[.5,.4,.31,-.1,s*6.45],[1.36,.01,.01,-.1,s*6.45]],grey);
        fin(8.3*s,-3.8,.42,1.4,1.98,.41*s);
      }
      if(g.kit===8){
        prism([v(0,7,.34),v(5.91,-3.36,.32),v(3.7,-7.86,.08),v(.42,-6.77,.19)],[0,0,.21],paint);
        prism([v(.2,4.61,.41),v(3.05,2.16,.31),v(1,2.39,.42)],[0,0,.1],trim);
        tube(-8,-6.94,.49,.02,s*.77,trim);
        tube(-8.05,-8,.4,.02,s*.77,[1.34,.59,.2]);
      }
      if(g.kit===3){
        prism([v(.65,3.85,.3),v(5.61,-3.5,.38),v(1.03,-2.7,.27)],[0,0,.11],trim);
        prism([v(.7,3,.34),v(2.21,2.9,.34),v(2,1.63,.34),v(.6,1.45,.34)],[0,0,.09],paint);
        tube(-7.58,-7.2,.38,0,x,grey);
      }
      if(g.kit===4){
        prism([v(1,2,.18),v(7.21,-3,.01),v(7.1,-4.36,.15),v(1,-4.3,.26)],[0,0,.18],paint);
        fin(s*7.03,-4.32,.33,.82,1.17,.17*s);
        tube(-4.32,-1.41,.26,-.13,s*5.9,trim);
      }
      if(g.kit===5){
        prism([v(0,6,.09),v(7.7,-2.8,.12),v(4.1,-6.5,.16),v(2,-5,.16),v(.1,-6.7,.32)],[0,0,.24],paint);
        tri(v(1,4.7,.39),v(7.6,-2.81,.37),v(5.8,-2.4,.39),grey);
      }
      if(g.decal==="Stripes")for(let i=0;i<3;i++)
        prism([v(3.25+i*.32,-3.9,.6),v(3.43+i*.32,-3.9,.6),v(3.77+i*.32,-2.84,.6),v(3.59+i*.32,-2.84,.6)],[0,0,.025],gold);
      if(g.decal==="Star"){
        const pt=i=>v(3.68+Math.sin(i*1.257)*.65,-3.17+Math.cos(i*1.257)*.65,.56);
        for(let i=0;i<5;i++)tri(pt(i),pt(i+2),pt(i+3),gold);
      }
      for(const u of [2.45,3.71,4.96]){
        box(s*u-.06,-4,.16,.12,1.45,.46,grey);
        box(s*u-.12,-4,-.29,.24,1.36,.08,steel);
      }
      for(let i=0;i<5;i++)box(s*1.88-.08,-5.94+i*.17,.17,.22,.095,.075,grey);
      if(g.kit===1){
        prism([v(.52,2,.34),v(2.55,.9,.18),v(2.39,.49,.18),v(.67,.8,.36)],[0,0,.09],paint);
      }else if(g.kit===2)loft([[-5,.03,.03,-.19,s*1.84],[-4,.33,.35,-.19,s*1.84],[.3,.26,.22,-.19,s*1.84],[1,.01,.01,-.19,s*1.84]],grey);
      tube(-4.52,-4.33,.118,.16,s*5.74,s>0?[.04,1,.64]:[1.2,.15,.1]);
    }
    for(const s of [-1,1]){
      for(let i=0;i<9;i++){
        const a=i*Math.PI*2/9;
        tube(-7.23,-6.65,.045,.46*Math.sin(a),s*.77+.46*Math.cos(a),steel);
      }
      box(s*1.28-.08,-3.5,.82,.15,3.9,.09,trim);
      for(let i=0;i<7;i++)box(s*1.02-.22,-3+i*.26,.83,.44,.11,.04,black);
      for(let j=0;j<3;j++)box(s*(2+j*.62)-.23,-4.4,.34,.47,.055,.04,stripe);
    }
    for(const s of [-1,1]){
      part(s>0?"flapR":"flapL",[s*1.3,-4.55,.23]);
      prism([[0,0,0],[s*3.85,.21,0],[s*3.69,-.24,0],[0,-.65,0]],[0,0,.085],trim);
    }
    part("burn");
    for(const s of [-1,1]){
      const x=.77*s;
      loft([[-7.24,0,0,0,x],[-7.23,.43,.43,0,x]],[2.2,.52,.19]);
      loft([[-7.25,.36,.36,0,x],[-8.5,.32,.32,0,x],[-10.4,0,0,0,x,[.38,.57,1.6]]],[1.5,1.2,.67]);
    }
  }else if(rotor){
    loft([[-6.62,.12,.18,.88],[-2.1,.43,.46,.24],[-1.25,.87,.91,.16],[1.75,1.06,.97],[3.6,.86,.76,-.16],[4.72,.2,.26,-.25],[4.83,0,0,-.24]],paint);
    loft([[.07,.63,.52,.48],[1.4,.94,.76,.5],[2.67,.91,.66,.36],[4.39,.43,.42,-.06]],cabin);
    for(const side of [-1,1]){
      tube(-1.87,.1,.38,.68,side*.72,trim);
      tube(-1.9,-1.86,.28,.68,side*.72,black);
      const x=side*.96;
      quad([x,.9,.34],[x,1.7,.86],[x,2.48,.84],[x,2.6,.25],shine);
      if(g.mode==="strike"){
        prism([[x,1.24,.12],[side*3.65,.32,-.22],[side*3.55,-.4,-.24],[x,-.12,.03]],[0,0,.15],paint);
        for(const u of [1.72,2.48,3.24])box(u*side-.11,-.34,-.21,.22,.84,.2,steel);
        if(g.kit===8){
          tube(-2.1,1.68,.43,.39,side*1.46,paint);
          for(let j=0;j<4;j++)tube(-.9,1.11,.13,-.36,side*(1.87+j*.43),trim);
          fin(side*1.2,-5.63,.84,.97,.53,.43*side);
        }else if(g.kit===9){
          box(side*1.43-.54,-3.12,-.43,1.08,4.94,1.55,paint);
          for(let i=0;i<4;i++)box(side*1.98-.04,-2.64+i*.95,.28,.08,.62,.52,cabin);
          tube(-1.48,1.28,.63,.66,side*2.07,grey);
          tube(.37,3.48,.14,-.29,side*2.39,steel);
        }
        if(g.kit===5){
          tube(-1.48,1.61,.52,.21,side*1.62,grey);
          tube(1.61,1.68,.38,.21,side*1.62,black);
          for(let k=0;k<6;k++)tube(1.68,2.1,.08,.2+Math.sin(k*1.05)*.24,side*1.62+Math.cos(k*1.05)*.24,steel);
        }
        if(g.kit===6){
          prism([[x,3.6,0],[side*3.9,-.4,.09],[side*1.6,-2.53,.3],[x,-1,.12]],[0,0,.23],trim);
          fin(side*.65,-5.84,.83,1.02,1.78,.89*side);
        }
        if(g.kit===7){
          box(side*1.41-.41,-2.26,-.61,.82,4,1.47,paint);
          tube(-2.83,.64,.5,.85,side*1.25,grey);
          prism([[x,.6,.18],[side*5.13,.31,.16],[side*5.12,-.98,.28],[x,-.91,.45]],[0,0,.24],paint);
          tube(-1.03,1.12,.36,-.08,side*4.52,trim);
        }
        if(g.kit===3){
          tube(-2.42,1.42,.49,.72,side*1.26,paint);
          tube(-2.45,-2.4,.37,.72,side*1.26,black);
          fin(side*1.03,-5.99,.64,1.23,1.24,.47*side);
          tube(4.1,5.38,.11,-.86,.27*side,steel);
        }
        if(g.kit===4){
          prism([[x,2.72,.34],[side*4.38,-.15,.02],[side*3.12,-1.51,.07],[x,-1.67,.34]],[0,0,.18],paint);
          fin(side*.57,-5.9,.55,1.38,1.15,side*.75);
        }
        if(g.decal)for(let j=0;j<(g.decal==="Star"?5:3);j++){
          const a=j*1.257,k=g.decal==="Star";
          const pt=(t,r)=>[side*(2.1+(k?Math.sin(t)*r:j*.28)),.38+Math.cos(t)*r,.44];
          if(k)tri(pt(a,.48),pt(a+2.514,.48),pt(a+3.771,.48),stripe);
          else box(side*(1.8+j*.32),-.16,.29,.18,.69,.06,stripe);
        }
        if(g.kit===2)box(side*.99-.09,-1.8,.29,.18,2.61,.7,grey);
        if(g.kit===1)fin(side*.9,-5.07,.93,.82,.45,.34*side);
        for(let i=0;i<5;i++)box(side*.91-.04,-1.65+i*.23,.49,.1,.115,.29,black);
      }
      tube(-1.2,3.6,.08,-1.58,side*1.01,black);
      for(const v of [0,2.5])tube(-1.59,-.55,.064,v,side*1.01,grey,swap);
    }
    tube(.84,1.8,.12,0,0,steel,swap);
    tube(1.56,1.84,.3,0,0,trim,swap);
    fin(.045,-6.68,.76,1.74,1.26);
    box(-1.24,-5.22,.98,2.48,.47,.12,trim);
    for(const x of [-4.6,-4.25])tube(x,x+.13,.34,.61,0,stripe);
    tube(-.2,.18,.3,-.69,0,black);
    tube(3.96,4.69,.26,-.58,0,trim);
    tube(4.68,4.72,.17,-.58,0,cyan);
    for(const side of [-1,1]){
      for(let i=0;i<6;i++)box(side*.85-.16,-1.7+i*.21,1.01,.32,.11,.06,black);
      box(side*1.05-.03,.76,.28,.06,1.95,.07,trim);
      box(side*1.03-.04,1.65,.33,.08,.08,.55,trim);
      tube(1.09,1.72,.035,.1,side*.21,steel,swap);
      tube(-1.96,-1.65,.315,.68,side*.72,steel);
      tube(-2,-1.96,.26,.68,side*.72,black);
    }
    part("rotor",[0,0,1.73]);
    box(-.64,-.07,.04,1.28,.14,.14,steel);
    box(-.07,-.64,.04,.14,1.28,.14,steel);
    const count=/^(R22|R44|B06|B206)$/.test(g.code)&&g.mode==="free"?2:4;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;
      const point=(u,v)=>[u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a),.022*u];
      prism([point(.12,-.1),point(6.22,-.25),point(6.22,.06),point(.12,.1)],[0,0,.05],black);
      quad(point(5.87,-.24),point(6.22,-.25),point(6.22,.06),point(5.87,.06),stripe);
    }
    part("tail",[.28,-6.19,1.35]);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      const t=(u,v)=>[0,u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)];
      prism([t(0,-.1),t(1.06,-.12),t(1.08,.12),t(0,.08)],[.05,0,0],steel);
    }
  }else{
    const L=size,r=L*(light?.067:.059);
    const body=light?[[-.5,.035,.18],[-.37,.24,.16],[-.17,.72,.06],[-.06,1,.16],[.23,1,.16],[.34,.82,-.12],[.48,.71,-.1],[.5,.2,-.08]]:[[-.5,.03,.23],[-.38,.53,.14],[-.21,1,0],[.27,1,0],[.39,.91,0],[.47,.56,-.08],[.5,0,-.12]];
    loft(body.map(([a,b,c])=>[a*L,b*r,b*r,c*r]),paint,26);
    fin(.04,-.47*L,.37*r,.185*L,.191*L);
    for(const s of [-1,1]){
      const v=(x,y,z)=>[x*s,y,z],z=light?.64:prop?r*.7:-r*.41;
      const sweep=prop?.05:.23;
      prism([v(0,L*.16,z),v(span,L*(.12-sweep),z+span*.055),v(span,L*(.03-sweep),z+span*.052),v(0,-L*.089,z)],[0,0,r*.21],tint(paint,.94));
      prism([v(0,-L*.315,r*.6),v(.39*span,-.435*L,r*.76),v(.39*span,-.49*L,r*.72),v(0,-.45*L,r*.51)],[0,0,.1],steel);
      box(s*span-.05,L*(.03-sweep),z+span*(prop?.06:.116),.1,L*.09,span*(prop?.02:.08),trim);
      tube(L*(.031-sweep),L*(.06-sweep),r*.08,z+span*.066,s*span,s===1?[.1,1,.45]:[1.2,.18,.11]);
      if(light){
        const xp=s*r*1.015;
        for(const start of [-.06,.095]){
          box(xp-.013,start*L,r*.924,.035,.132*L,r*.7,cabin);
          box(xp-.016,start*L,r*.41,.04,.132*L,r*.075,shine);
        }
        quad(v(r,.232*L,.18*r),v(r*.8,.223*L,1.09*r),v(0,.295*L,1.1*r),v(0,.362*L,.52*r),cabin);
        prism([v(.53,.12,-.23),v(.53,.28,-.23),v(span*.68,.55,.8),v(span*.68,.47,.8)],[.055,0,.055],steel);
      }
      for(let i=0;i<(light?0:17);i++){
        const pos=L*(.26-i*(light?.136:.026));
        box(s*r-.046,pos,.41*r,.092,light?.93:L*.012,.37*r,cabin);
      }
      const aft=light?-.053:-.21;
      quad(v(r,.27*L,0),v(r,aft*L,0),v(r,aft*L,-r*.24),v(r,.27*L,-r*.24),trim);
      if(!light)quad(v(r*.94,.35*L,.22*r),v(r*.65,.35*L,.79*r),v(0,.455*L,.66*r),v(0,.477*L,.25*r),cabin);
      if(!prop||twin){
        for(const u of heavy?[.31,.62]:[.37]){
          const x=s*u*span,e=r*(prop?.41:.63),p=z-e*.86;
          box(x-.11,0,z,.22,L*.15,e,grey);
          tube(-.027*L,.18*L,e,p,x,trim);
          tube(.179*L,.19*L,e*1.02,p,x,steel);
          tube(.19*L,.191*L,e*.84,p,x,black);
          tube(-.052*L,-.027*L,e*.74,p,x,grey);
          if(prop)propeller(x,.205*L,p,span*.143);
        }
      }
    }
    if(prop&&!twin)propeller(0,L*.501,-.1*r,span*.207);
  }
  function propeller(x,y,z,r){
    const parent=array;
    part("prop",[x,y,z]);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      const v=(u,b)=>[r*(u*Math.cos(a)-b*Math.sin(a)),0,r*(u*Math.sin(a)+b*Math.cos(a))];
      prism([v(0,-.07),v(1,-.05),v(1,.06),v(0,.06)],[0,.055,0],black);
    }
    tube(-.45,.14,.15,0,0,steel);
    array=parent;
  }
  if(jet||rotor){
    if(jet)for(const s of [-1,1]){
      part("fan",[s*.77,1.474,-.34]);
      tube(0,.05,.1,0,0,steel);
      for(let j=0;j<13;j++){
        const fan=(a,r)=>[Math.cos(a)*r,.024,Math.sin(a)*r],a=j*6.283/13;
        tri(fan(a,.07),fan(a+.06,.43),fan(a+.33,.42),j%2?trim:steel);
      }
    }
    part("crew",[0,jet?2.1:1.8,0]);
    for(const y of jet?[0]:[-.68,.78]){
      const z=jet?1.31:y>0?.93:1.16;
      box(-.28,y-.39,z-.48,.56,.42,.47,trim);
      loft([[y-.25,0,0,z],[y-.13,.21,.22,z],[y+.12,.214,.206,z],[y+.23,0,0,z]],steel);
      loft([[y+.12,.223,.113,z+.012],[y+.24,.153,.085,z]],black);
      box(-.14,y+.222,z+.023,.27,.02,.033,cyan);
      for(const s of [-1,1])tube(y-.08,y+.08,.086,z,s*.192,trim);
    }
  }
  if(!rotor){
    for(const s of [-1,1]){
      part("elevator",[0,jet?-7.06:-.45*size,jet?.17:height*.51]);
      const a=jet?3.1:span*.38;
      prism([[0,0,0],[s*a,-.036*size,0],[s*a,-.065*size,0],[0,-.034*size,0]],[0,0,.064],paint);
      if(!jet){
        part(s>0?"flapR":"flapL",[s*span*.33,-size*(prop?.06:.13),light?.64:height*(prop?.5:-.22)]);
        prism([[0,0,0],[s*span*.57,prop?0:-size*.062,span*.025],[s*span*.57,-size*(prop?.035:.097),span*.025],[0,-size*.035,0]],[0,0,.052],trim);
      }
      if(jet||s>0){
        part("rudder",[jet?s*1.07:0,jet?-6.55:-size*.47,jet?.47:height*.33]);
        const h=jet?(g.kit===5?1.55:2.46):size*.18,d=jet?s*(g.kit===5?1.57:.64):0;
        prism([[0,0,0],[d,.03*size,h],[d,.012*size,h],[0,-size*.037,0]],[.07,0,0],trim);
      }
    }
    for(const j of [0,-1,1]){
      const x=j*(jet?1.39:span*.194),y=(j?-.09:.32)*size;
      if(!g.fixed){
        part("door",[x-.16*height,y,-height*.35]);
        box(0,-height*.42,0,height*.32,height*.84,.045,paint);
      }
      part("wheel",[x,y,-height*.28]);
      const R=height*(j?.168:.133),bottom=-height*.72+R+.11;
      tube(bottom,.1,height*.033,0,0,steel,swap);
      tube(bottom,bottom*.55,height*.047,0,0,grey,swap);
      tube(-R*.56,R*.56,R*.23,bottom,0,black,across,12);
      box(-R*.25,-.24,.04,R*.5,.35,.28,grey);
      tube(-R*.52,R*.52,R,bottom,0,rubber,across,18);
      tube(-R*.54,R*.54,R*.47,bottom,0,steel,across,14);
    }
  }
  if(g.mode==="strike"||g.mode==="intercept"){
    for(let i=0;i<6;i++){
      const side=i%2?1:-1,j=Math.floor(i/2);
      const x=side*(jet?2.45+1.255*j:1.72+.76*j);
      const l=jet?1.57:1.13,r=g.weapon==="Hammer"?.19:.145;
      part("missile",[x,jet?-3.32:.38,jet?-.47:-.61]);
      parts.at(-1).slot=i;
      loft([[-l,.04,.04],[-l+.13,r,r],[l*.59,r,r],[l*.91,.055,.055],[l,0,0]],[.86,.91,.95],10);
      tube(.41*l,.5*l,r+.008,0,0,g.weapon==="Dart"?cyan:stripe);
      tube(-l,-l+.11,.077,0,0,black);
      for(const s of [-1,1]){
        prism([[0,-l,0],[.32*s,-l,0],[.32*s,-l+.13,0],[0,-l+.54,0]],[0,0,.035],grey);
        prism([[0,-l,0],[0,-l,s*.31],[0,-l+.13,s*.31],[0,-l+.53,0]],[.032,0,0],grey);
      }
    }
  }
  // The interior is a separate close-range mesh in cockpit coordinates.
  part("deck");
  const frame=light?[.27,.25,.23]:rotor?[.12,.16,.16]:[.1,.14,.18];
  for(const s of [-1,1]){
    const t=(x,y,z)=>[s*x,y,z];
    if(g.kit>=1){
      const accent=[null,cyan,steel,stripe,[.6,.86,1],[.64,.44,1],[.39,.88,.81],[.92,.45,.38],[.66,.81,1],cyan,steel,stripe][g.kit];
      prism([t(.66,1,-.13),t(.7,1,.23),t(.73,1,.23),t(.7,1,-.13)],[0,.07,0],trim);
      for(let n=0;n<g.kit;n++)box(.69*s-.013,.89,.13-n*.036,.026,.018,.018,accent);
    }
    const rim=jet?.77:rotor?.68:.73;
    prism([t(.78,.89,-.56),t(.85,.91,.22),t(rim,.88,.53),t(rim-.05,.9,.53),t(.78,.91,.22),t(.7,.89,-.56)],[0,.08,0],frame);
    if(!jet)prism([t(.75,.89,.55),t(.86,.9,.19),t(.28,1,.67)],[0,.04,0],frame);
    if(rotor)prism([t(.62,1,-.4),t(.72,1,.53),t(.69,1,.53),t(.59,1,-.4)],[0,.06,0],grey);
    if(jet)prism([t(.73,1,-.35),t(.48,1,-.21),t(.2,1,-.24),t(.18,1,-.43)],[0,.12,.03],frame);
    for(let j=0;j<6;j++)tube(.85,.87,.008,-.32+j*.094,s*(.755+.007*j),steel);
  }
  box(-1.3,.93,-.35,2.6,.38,.6,frame);
  box(-.36,1,-.282,.72,.42,.1,black);
  return {parts,size,height,span};
}

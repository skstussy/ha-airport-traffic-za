// Sample in the same projected 600 × 500 coordinates as the map. Do not
// interpolate a bearing directly (359° and 1° should average to north).
const W=600,H=500;
const finite=Number.isFinite;
const clamp=n=>Math.max(0,Math.min(4,n));
export const rainColour=mm=>mm>=10?"#ff705b":mm>=4?"#ffc15d":mm>=1?"#34d6ad":"#409bff";
const windColour=kt=>kt>=30?"#ff927a":kt>=20?"#ffcb79":kt>=10?"#61f2d2":"#a2e7ff";

function field(cells,airport,step) {
  const values=cells.map(row=>{
    if (!row) return null;
    const [mm,cloud,speed,from]=row;
    const angle=(from??0)*Math.PI/180;
    const valid=finite(speed) && (speed===0 || finite(from));
    return [mm,cloud,valid?-speed*Math.sin(angle):null,valid?speed*Math.cos(angle):null];
  });
  return (x,y,channel)=>{
    const u=(x-airport[0])/step+2,v=(airport[1]-y)/step+2;
    if (u<-.5 || v<-.5 || u>=4.5 || v>=4.5) return null;
    if (!finite(values[Math.round(v)*5+Math.round(u)]?.[channel])) return null;
    const i=Math.floor(clamp(u)),j=Math.floor(clamp(v));
    const dx=clamp(u)-i,dy=clamp(v)-j;
    let weighted=0,total=0;
    for (let a=0;a<2;a++) for (let b=0;b<2;b++) {
      const weight=(a?dx:1-dx)*(b?dy:1-dy);
      if (!weight) continue;
      const value=values[5*(j+b)+i+a]?.[channel];
      if (finite(value)) {weighted+=value*weight;total+=weight;}
    }
    return total?weighted/total:null;
  };
}

// Keep the categorical legend colours, soften jumps at the band edges.
const rainPalette=Array.from({length:1201},(_,i)=>blendedRain(i/100));
const cloudPalette=Array.from({length:101},(_,i)=>`rgb(${191+Math.round(34*i/100)} ${213+Math.round(23*i/100)} ${237+Math.round(13*i/100)})`);
function blendedRain(mm) {
  for (const edge of [1,4,10]) {
    const t=(mm/edge-.9)*5;
    if (t>0 && t<1) return `color-mix(in srgb, ${rainColour(edge)} ${Math.round(t*100)}%, ${rainColour(edge/2)})`;
  }
  return rainColour(mm);
}

function paintShade(canvas,sample,o,next,mix=0) {
  const ctx=canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for (let y=0;y<H;y+=4) for (let x=0;x<W;x+=4) {
    let cloud=o.modelCloud && sample(x+2,y+2,1);
    if (next && finite(cloud)) {
      const target=next(x+2,y+2,1);
      if (finite(target)) cloud+=(target-cloud)*mix;
    }
    let rain=o.modelRain && sample(x+2,y+2,0);
    if (next && finite(rain)) {
      const target=next(x+2,y+2,0);
      if (finite(target)) rain+=(target-rain)*mix;
    }
    if (cloud>0) {
      // A smooth falloff softens thin edges without inventing cloud cells.
      const density=cloud/100;
      // Continuous colour ramp avoids flashing as a cell crosses a threshold.
      ctx.fillStyle=cloudPalette[Math.min(100,Math.round(cloud))];
      ctx.globalAlpha=.33*density*density*(3-2*density);
      ctx.fillRect(x/4,y/4,1,1);
    }
    if (rain>0) {
      ctx.fillStyle=rainPalette[Math.min(1200,Math.round(rain*100))];
      ctx.globalAlpha=Math.min(.7,.22+.19*Math.sqrt(rain))*Math.min(1,rain*10);
      ctx.fillRect(x/4,y/4,1,1);
    }
  }
}

export function stopWind(card) {
  cancelAnimationFrame(card.windFrame);
  cancelAnimationFrame(card.cloudFrame);
  card.windFrame=null;
}

export function drawField(card,frame,scale,nextFrame) {
  stopWind(card);
  if (!frame) return;
  const shade=card.shadowRoot.querySelector(".model-shade");
  const canvas=card.shadowRoot.querySelector(".wind-particles");
  if (!canvas && !shade) return;
  const sample=field(frame.cells,card.base.airport,scale*card.model.spacing);
  if (shade) paintShade(shade,sample,card.options);
  if (shade && nextFrame) {
    const next=field(nextFrame.cells,card.base.airport,scale*card.model.spacing);
    let last=0;
    function transition(now) {
      if (!card.isConnected || !shade.isConnected || !card.modelPlaying || card.offscreen || document.hidden) return;
      const mix=Math.max(0,Math.min(1,1-(card.modelNext-Date.now())/1500));
      if (now-last>=120 || mix===1) {
        // Ease between hours to avoid a sharp stop at each forecast boundary.
        paintShade(shade,sample,card.options,next,mix*mix*(3-2*mix));
        last=now;
      }
      if (mix<1) card.cloudFrame=requestAnimationFrame(transition);
    }
    card.cloudFrame=requestAnimationFrame(transition);
  }
  if (!canvas) return;
  const ctx=canvas.getContext("2d");
  const ctxScale=canvas.width/W;
  ctx.scale(ctxScale,ctxScale);
  ctx.lineCap="round";
  ctx.lineWidth=1.35;
  if (card.options.streamlines) {
    // Integrate through the interpolated vector field once per model frame.
    // Dashed traces move downwind, with bounded work on high-density screens.
    const lines=[];
    for (let row=0;row<9;row++) for (let col=0;col<11;col++) {
      let x=col*58+14+(row%2)*20,y=row*59+12;
      const path=new Path2D();
      path.moveTo(x,y);
      let speed=0;
      for (let step=0;step<17;step++) {
        const dx=sample(x,y,2),dy=sample(x,y,3);
        if (!finite(dx) || !finite(dy) || Math.hypot(dx,dy)<.2) break;
        speed=Math.hypot(dx,dy);
        x+=dx*5/speed;y+=dy*5/speed;
        path.lineTo(x,y);
      }
      if (speed) lines.push({path,speed});
    }
    ctx.setLineDash([9,18]);
    ctx.globalAlpha=.75;
    let previous=-Infinity;
    function flow(now) {
      if (!card.isConnected || !canvas.isConnected || card.offscreen || card.motion.matches) return;
      card.windFrame=requestAnimationFrame(flow);
      if (document.hidden || card.drag || now-previous<50) return;
      previous=now;
      ctx.clearRect(0,0,W,H);
      for (const {path,speed} of lines) {
        ctx.strokeStyle=windColour(speed);
        ctx.lineDashOffset=-(now*.002*Math.min(50,speed))%27;
        ctx.stroke(path);
      }
    }
    flow(performance.now());
    return;
  }
  const count=card.density;
  const seed=()=>({x:Math.random()*W,y:Math.random()*H,life:1+Math.random()*3});
  const particles=Array.from({length:count},seed);
  let last=0;
  function draw(now) {
    if (!card.isConnected || !canvas.isConnected || card.offscreen) return;
    card.windFrame=requestAnimationFrame(draw);
    if (now-last<40 || document.hidden || card.drag) return;
    const dt=Math.min(.09,(now-last)/1000);
    last=now;
    ctx.clearRect(0,0,W,H);
    for (let i=0;i<count;i++) {
      const p=particles[i];
      const dx=sample(p.x,p.y,2),dy=sample(p.x,p.y,3);
      const speed=Math.hypot(dx,dy);
      if (!finite(dx) || !finite(dy) || speed<.2 || p.life<=0 || p.x<0 || p.x>W || p.y<0 || p.y>H) {
        particles[i]=seed();
        continue;
      }
      p.x+=dx*dt*2.35;
      p.y+=dy*dt*2.35;
      p.life-=dt;
      const alpha=Math.min(1,Math.max(0,p.life*2));
      ctx.globalAlpha=.45*alpha;
      ctx.strokeStyle=windColour(speed);
      const length=Math.min(16,3+speed*.5)/speed;
      ctx.beginPath();
      ctx.moveTo(p.x-dx*length,p.y-dy*length);
      ctx.lineTo(p.x,p.y);
      ctx.stroke();
      ctx.globalAlpha=alpha;
      ctx.beginPath();
      ctx.moveTo(p.x-dx*length*.4,p.y-dy*length*.4);
      ctx.lineTo(p.x,p.y);
      ctx.stroke();
    }
  }
  draw(performance.now());
}

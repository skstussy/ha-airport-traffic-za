const qualityLabels={tex:"Textures",shadows:"Shadows",clouds:"Cloud density",water:"Reflections",aa:"Anti-aliasing",range:"Draw distance",blur:"Motion blur",particles:"Particles"};
export function pilotOptions(dlg,uid,paint){
  const q=s=>dlg.querySelector(s),bar=q("footer"),key="skyshield.prefs11."+uid;
  const options=Object.keys(qualityLabels);
  q(".controls").insertAdjacentHTML("beforebegin",`<details class="render-prefs"><summary>Graphics details &amp; performance</summary><div class="configuration">
  ${options.map(k=>'<label>'+qualityLabels[k]+'<select class="opt-'+k+'">'+(k==="aa"?'<option>Auto</option><option value="0">Off</option><option value="1">1.5× SSAA</option>':'<option>Auto</option><option value="0">'+(["blur","clouds","shadows","water"].includes(k)?"Off":"Low")+'</option><option value=".7">Medium</option><option value="1">High</option>').concat('</select></label>')).join("")}
  </div><small>Auto adjusts with the graphics preset. On phones start with Auto. High settings use more battery.</small></details>`);
  q(".controls").insertAdjacentHTML("beforeend",`<div class="calibration configuration">${["Roll / pan","Pitch"].map((label,i)=>'<label>'+label+' dead zone<input type="range" min="0" max="42" value="10" class="dz'+i+'"></label><label>Curve<select class="curve'+i+'"><option value="1">Linear</option><option value="1.6">Fine</option><option value="2.2">Precision</option></select></label>').join("")}</div><button class="calibrate">Set stick centre</button><small class="axes"></small><p>In flight tap Layout, drag controls to fit, then tap Done. Positions are saved separately for portrait and landscape.</p>`);
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{};}catch{}
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}};
  for(const e of dlg.querySelectorAll(".calibration :is(input,select),.render-prefs select")){
    e.value=prefs[e.className]??e.value;
    e.onchange=()=>{prefs[e.className]=e.value;save();paint();};
  }
  q(".calibrate").onclick=()=>{
    const pad=navigator.getGamepads?.()?.[0];
    if(!pad){q(".axes").textContent="Connect a controller and press a button";return;}
    prefs.centre=Array.from(pad.axes).slice(0,2);save();q(".axes").textContent=prefs.centre.map(n=>n.toFixed(3)).join(" / ");
  };
  function axis(v,i){
    const zone=+q(".dz"+i).value/100;
    const x=v-(prefs.centre?.[i]||0);
    return Math.sign(x)*Math.min(1,Math.max(0,(Math.abs(x)-zone)/(1-zone)))**Number(q(".curve"+i).value);
  }
  for(const edge of ["left","right","top","bottom"])bar.style.setProperty("--edge-"+edge,"env(safe-area-inset-"+edge+",0px)");
  const controls=[...bar.querySelectorAll("button,.slider,.stick")];
  const layout=q(".layout"),reset=q(".reset-layout");
  let moving=null;
  const group=()=>[innerWidth>innerHeight?"wide":"tall",bar.classList.contains("reverse")?"left":"right"].join(".");
  function place(el,i,x,y){
    const b=el.getBoundingClientRect();
    const style=getComputedStyle(bar),edge=n=>parseFloat(style.getPropertyValue("--edge-"+n))||0;
    const left=Math.max(edge("left")+b.width/2,Math.min(innerWidth-edge("right")-b.width/2,x));
    const top=Math.max(47+edge("top")+b.height/2,Math.min(innerHeight-edge("bottom")-b.height/2,y));
    const dx=left-b.x-b.width/2,dy=top-b.y-b.height/2;
    const flip=bar.classList.contains("reverse")&&!el.parentElement.matches(".systems,.trim");
    el.style.translate=((+el.dataset.x||0)+(flip?-dx:dx))+"px "+((+el.dataset.y||0)+dy)+"px";
    [el.dataset.x,el.dataset.y]=el.style.translate.split(" ").map(parseFloat);
  }
  function position(){
    controls.forEach((el,i)=>{
      el.style.translate="";el.dataset.x=el.dataset.y="0";
      const xy=prefs[group()]?.[i];
      if(xy&&el.offsetWidth)place(el,i,xy[0]*innerWidth,xy[1]*innerHeight);
    });
  }
  const setLayout=state=>{
    bar.classList.toggle("arrange",state);layout.textContent=state?"Done":"Layout";reset.hidden=!state;
    moving=null;save();
  };
  layout.onclick=()=>setLayout(!bar.classList.contains("arrange"));
  reset.onclick=()=>{delete prefs[group()];position();save();};
  bar.addEventListener("pointerdown",e=>{
    if(!bar.classList.contains("arrange"))return;
    const el=e.target.closest("button,.slider,.stick");
    if(!el)return;
    e.stopImmediatePropagation();e.preventDefault();el.setPointerCapture(e.pointerId);moving=el;
  },true);
  bar.addEventListener("pointermove",e=>{
    if(!moving||!moving.hasPointerCapture(e.pointerId))return;
    e.stopImmediatePropagation();const i=controls.indexOf(moving);
    place(moving,i,e.clientX,e.clientY);
    (prefs[group()]||={})[i]=[e.clientX/innerWidth,e.clientY/innerHeight];
  },true);
  bar.addEventListener("pointerup",()=>{moving=null;save();},true);
  bar.addEventListener("pointercancel",()=>{moving=null;save();},true);
  const samples=[];let stamp=0;
  function diagnostics(fps,ping,w,h){
    const now=performance.now();if(now-stamp<420)return;stamp=now;
    samples.push(fps);if(samples.length>36)samples.shift();
    const heap=performance.memory?.usedJSHeapSize;
    q(".stats").textContent=Math.round(fps)+" FPS · "+(1000/Math.max(1,fps)).toFixed(1)+" ms/frame · "+(ping?ping+" ms":"local")+" · "+(heap?Math.round(heap/1048576)+" MB JS":"~"+Math.ceil(w*h*12/1048576)+" MB buffers")+"\n"+
      samples.map(v=>"▁▂▃▄▅▆▇█"[Math.min(7,Math.floor(v/8))]).join("")+"  "+(fps<25?"Try Low":fps<44?"Medium":"High");
  }
  function graphics(scale){
    const result={};
    for(const k of options){
      const x=prefs["opt-"+k];
      result[k]=x!=null&&x!=="Auto"?+x:k==="aa"?+(scale>1.25):Math.min(1,scale);
    }
    if(scale<.68){
      result.particles=Math.min(.35,result.particles);result.blur=0;result.aa=0;
      result.range=Math.min(.5,result.range);result.water=Math.min(.5,result.water);
    }
    return result;
  }
  return {axis,graphics,position,diagnostics,finish:()=>setLayout(false)};
}

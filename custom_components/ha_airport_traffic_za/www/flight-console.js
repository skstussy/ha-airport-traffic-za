import {stores} from "./flight-storm.js";
import {kits,rankOf,journal,moduleList,upgrades,planeNames} from "./flight-sortie.js";

// Local profile and preferences. Never write a control setting to Home Assistant.
const bindings={
  ArrowDown:"Pull up",ArrowUp:"Pitch down",ArrowLeft:"Left",ArrowRight:"Right",
  KeyW:"Power up",KeyS:"Power down",KeyA:"Yaw left",KeyD:"Yaw right",KeyQ:"Tilt left",KeyE:"Tilt right",
  Digit1:"Left store",Digit2:"Right store",KeyH:"Terrain hold",KeyB:"Brake / hover",KeyL:"Level",ShiftLeft:"Boost",KeyG:"Gear",Space:"Gun",KeyM:"Missile",
  KeyT:"Target",KeyF:"Flare",KeyC:"Chase",KeyZ:"Zoom",KeyV:"Camera",KeyN:"Tactical map",KeyP:"Pause",KeyR:"Restart"
};
export function pilotDesk(dlg,uid){
  const get=s=>dlg.querySelector(s),all=s=>Array.from(dlg.querySelectorAll(s));
  function read(key,fallback){
    const id="skyshield."+uid+"."+key;
    for(const suffix of ["",".backup"]){
      try{
        const data=JSON.parse(localStorage.getItem(id+suffix));
        if(data&&typeof data==="object"&&(!key.startsWith("career")||Array.isArray(data.badges)&&Number.isFinite(data.xp)))return data;
      }catch{}
    }
    return fallback;
  }
  function store(key,data){
    const id="skyshield."+uid+"."+key;
    try{
      const value=JSON.stringify(data);
      localStorage.setItem(id,value);localStorage.setItem(id+".backup",value);
    }catch{get(".restore-note").textContent="Storage unavailable. Export your pilot before closing.";}
  }
  const defaults=["Space","KeyM","KeyF","KeyB","KeyQ","KeyE","KeyS","KeyW","KeyG","KeyN","KeyT","KeyV","ArrowDown","ArrowUp","ArrowLeft","ArrowRight"];
  const keys=Object.keys(bindings);
  const options=read("settings",{});
  let mapping=options.keys||Object.fromEntries(keys.map(k=>[k,k])),buttons=options.pad||defaults.slice();
  for(const key of keys)mapping[key]??=key;
  const action=get(".bind-action"),set=get(".set-key"),slot=get(".pad-slot"),pad=get(".bind-pad");
  keys.forEach(k=>{action.add(new Option(bindings[k],k));pad.add(new Option(bindings[k],k));});
  defaults.forEach((_,i)=>slot.add(new Option("Button "+i,i)));
  function redraw(){set.textContent=mapping[action.value];pad.value=buttons[slot.value];}
  let listening=false;
  action.onchange=slot.onchange=()=>{listening=false;redraw();};
  set.onclick=()=>{listening=true;set.textContent="Press key…";set.focus();};
  set.onblur=()=>{listening=false;redraw();};
  set.onkeydown=e=>{
    e.stopPropagation();e.preventDefault();
    if(!listening||e.ctrlKey||e.metaKey||e.altKey)return;
    if(!/^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Digit[0-9]|Space|ShiftLeft|Bracket(Left|Right))$/.test(e.code))return;
    const prev=keys.find(k=>mapping[k]===e.code);
    if(prev)mapping[prev]=mapping[action.value];
    mapping[action.value]=e.code;listening=false;redraw();save();
  };
  pad.onchange=()=>{buttons[slot.value]=pad.value;save();};
  get(".reset-bind").onclick=()=>{mapping=Object.fromEntries(keys.map(k=>[k,k]));buttons=defaults.slice();redraw();save();};
  redraw();
  const fields=all(".view-choice,.graphics,.dead,.meters,.handling,.response,.invert,.mix,.music,.volume,.touch-side,.touch-scale,.touch-fade,.kit,.weapon,.livery,.ai");
  fields.push(...all(".auto-fire,.fov,.shift-x,.shift-y,.wing-style"));
  fields.push(...all(".fine,.rack,.tail,.hud-offset,.hud-scale,.hud-fade,.pattern"));
  fields.push(get(".voice"),get(".help-aim"),get(".double-break"),get(".vibrate12"),get(".float13"),get(".swipe13"));
  for(const rack of all(".rack"))for(const [name,xp] of Object.entries(stores)){
    const opt=new Option(name+(xp?" · "+xp+" XP":""),name);opt.dataset.xp=xp;rack.add(opt);
  }
  function save(){
    const prefs={};
    fields.forEach((el,i)=>prefs[i]=el.type==="checkbox"?el.checked:el.value);
    store("settings",{keys:mapping,pad:buttons,prefs});
  }
  function apply(){
    const bar=get("footer");
    bar.classList.toggle("reverse",get(".touch-side").value==="Left");
    bar.style.setProperty("--touch",get(".touch-scale").value/100);
    bar.style.left=bar.style.right=get(".shift-x").value+"%";
    bar.style.bottom=get(".shift-y").value+"%";
    bar.style.opacity=get(".touch-fade").value/100;
  }
  let careerKey="career";
  const blank={xp:0,flights:0,kills:0,rescues:0,seconds:0,wins:0,badges:[]};
  let career={...blank};
  const points=()=>Math.min(7,Math.floor(career.xp/100));
  const gear=()=>moduleList(career.modules,points());
  const decal=get(".decal");
  decal.onchange=()=>{career.decal=decal.value;store(careerKey,career);};
  function modules(){
    const chosen=gear();
    get(".budget").textContent=chosen.length+" / "+points()+" fitted · earn one slot per 100 XP";
    for(const input of all(".modules input")){
      input.checked=chosen.includes(input.value);
      input.disabled=!input.checked&&chosen.length>=points();
    }
  }
  for(const [key,name] of Object.entries(upgrades)){
    const label=document.createElement("label"),input=document.createElement("input");
    input.value=key;input.type="checkbox";label.append(input," "+name);get(".modules").append(label);
    input.onchange=()=>{
      career.modules=moduleList(all(".modules input:checked").map(x=>x.value),points());
      modules();store(careerKey,career);
    };
  }
  function update(a){
    career={...a};
    for(const rack of all(".rack")){
      for(const opt of rack.options)opt.disabled=Number(opt.dataset.xp||0)>a.xp;
      if(rack.selectedOptions[0]?.disabled)rack.selectedIndex=0;
    }
    get(".squad-stats").textContent=(a.squadFlights||0)+" squad flights · "+(a.squadWins||0)+" wins · "+(a.assists||0)+" assists";
    const pattern=get(".pattern");
    pattern.options[4].disabled=!a.badges.some(b=>b.endsWith(" ace")&&planeNames.flat().includes(b.slice(0,-4)));
    if(pattern.selectedOptions[0]?.disabled)pattern.value="Plain";
    decal.options[1].disabled=!a.badges.length;
    decal.options[2].disabled=a.badges.length<3;
    decal.value=a.decal||"";
    if(!decal.selectedOptions[0]||decal.selectedOptions[0].disabled)decal.value="";
    modules();
    get(".rank").textContent=rankOf(a.xp)+"  /  "+a.xp+" XP";
    get(".log").textContent=a.flights+" flights   ·   "+a.wins+" wins   ·   "+a.kills+" kills   ·   "+a.rescues+" rescues   ·   "+Math.floor(a.seconds/60)+" min"+(a.survival?" · Best wave "+a.survival:"");
    get(".awards").textContent=a.badges.join("   /   ")||"Win a sortie for 100 XP. Each kill earns 20 XP.";
    for(const name of [".kit",".weapon",".livery",".paint"]){
      for(const opt of get(name).options)opt.disabled=Number(opt.dataset.xp||0)>a.xp;
    }
  }
  for(const [i,k] of kits.entries()){
    get(".kit").add(new Option(k.label+(i?" · "+k.xp+" XP":""),i));
    get(".kit").lastElementChild.dataset.xp=k.xp;
    if(i)for(const name of [".livery",".paint"]){
      get(name).add(new Option(k.paint+" · "+k.xp+" XP",k.paint));
      get(name).lastElementChild.dataset.xp=k.xp;
    }
  }
  update(read(careerKey,blank));
  fields.forEach((el,i)=>{
    const v=options.prefs?.[i];
    if(v!=null){
      if(el.type==="checkbox")el.checked=v;
      else if(!el.options||[...el.options].some(o=>o.value===v&&!o.disabled))el.value=v;
    }
    el.addEventListener("change",()=>{apply();save();});
  });
  apply();
  return {
    gear,profile:()=>structuredClone(career),
    restore:raw=>{
      const a={...blank};
      for(const k of ["xp","flights","kills","rescues","seconds","wins","survival","assists","squadFlights","squadWins"]){
        const n=raw[k]??0;
        if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error("Invalid pilot");
        a[k]=n;
      }
      a.mastery={};a.airKills={};
      for(const name of planeNames.flat())if(Number.isSafeInteger(raw.airKills?.[name])&&raw.airKills[name]>=0)a.airKills[name]=raw.airKills[name];
      for(const name of planeNames.flat())if(Number.isSafeInteger(raw.mastery?.[name])&&raw.mastery[name]>=0)a.mastery[name]=raw.mastery[name];
      a.badges=["First strike","Clean return","Storm breaker","Lifeline","Top gun","Squadron","Wing shield","Double ace","Squadron ace","Thunderstrike","Supercell","Iron Horizon","Close formation","All home",...planeNames.flat().map(v=>v+" ace")].filter(k=>Array.isArray(raw.badges)&&raw.badges.includes(k));
      a.modules=moduleList(raw.modules,Math.floor(a.xp/100));a.decal=raw.decal;
      update(a);store(careerKey,a);
      for(const name of [".kit",".weapon",".livery",".paint"]){
        if(get(name).selectedOptions[0]?.disabled)get(name).selectedIndex=0;
      }
    },
    configure:(rotor,trial=false)=>{
      const kit=get(".kit");
      for(const [i,opt] of [...kit.options].entries()){
        const cost=rotor?[0,100,240,500,1500,2100,2800,3600,1100,2300][i]:kits[i].xp;
        opt.hidden=!planeNames[+rotor][i];opt.disabled=opt.hidden||!trial&&cost>career.xp;
        opt.textContent=(planeNames[+rotor][i]||"Jet only")+(i?" · "+cost+" XP":"");
      }
      if(kit.selectedOptions[0]?.disabled)kit.selectedIndex=0;
    },
    key:code=>keys.find(k=>mapping[k]===code)||(code==="ShiftRight"&&mapping.ShiftLeft==="ShiftLeft"?"ShiftLeft":""),
    buttons:()=>buttons,save,
    slot:n=>{
      careerKey=n===1?"career":"career."+n;
      update(read(careerKey,blank));
      for(const name of [".kit",".weapon",".livery",".paint"]){
        const el=get(name);
        if(el.selectedOptions[0]?.disabled)el.selectedIndex=0;
      }
    },
    award:g=>{
      const career=journal(read(careerKey,blank),g);
      update(career);store(careerKey,career);return career.earned;
    }
  };
}

// North-up board. The simulation continues while setting a waypoint.
export function tactical(board,g){
  const c=board.getContext("2d"),z=board.width,m=z/2;
  const pilots=[g,...(g.partners||[])],visible=g.foes.filter(p=>!p.stealth&&(!g.jammed||p.role==="jammer"));
  const span=Math.max(3200,...[...pilots,...visible,g.mark||g,g.beacon||g].map(p=>Math.max(Math.abs(p.x),Math.abs(p.y))*1.2));
  const zoom=g.mapZoom||1;
  board.span=span/zoom;
  board.cx=zoom>1?g.x:0;board.cy=zoom>1?g.y:0;
  const xy=p=>[m+(p.x-board.cx)*m/board.span,m-(p.y-board.cy)*m/board.span];
  c.fillStyle="#061827";c.fillRect(0,0,z,z);c.strokeStyle="#154052";c.lineWidth=1.5;
  c.beginPath();
  for(let i=0;i<z;i+=z/10){c.moveTo(i,0);c.lineTo(i,z);c.moveTo(0,i);c.lineTo(z,i);}
  for(const r of [m*.33,m*.66,m*.98]){c.moveTo(m+r,m);c.arc(m,m,r,0,Math.PI*2);}
  c.stroke();
  c.font="bold 17px monospace";c.fillStyle="#86c5d4";c.fillText("N ↑   /   "+(board.span*.002).toFixed(1)+" KM",15,27);
  for(const r of g.field){c.strokeStyle="#d0dfef";c.lineWidth=5;c.beginPath();c.moveTo(...xy(r));c.lineTo(...xy(r.point(r.len,0)));c.stroke();}
  const labels=[];
  function marker(p,label,col,size){
    const [x,y]=xy(p);
    c.fillStyle=col;c.save();c.translate(x,y);
    if(p.heading!=null){
      c.rotate(p.heading);c.beginPath();c.moveTo(0,-size);c.lineTo(size*.7,size);c.lineTo(0,size*.45);c.lineTo(-size*.7,size);c.closePath();c.fill();
    }else c.fillRect(-size*.5,-size*.5,size,size);
    c.restore();
    let b=y+6;
    while(b<z-25&&labels.some(t=>Math.abs(t.x-x)<130&&Math.abs(t.b-b)<21))b+=21;
    labels.push({x,b});
    c.textAlign=x>m?"right":"left";c.fillText(label,x+(x>m?-15:15),b);c.textAlign="left";
  }
  const route=[g,...(g.route||[]),...(g.gates?.slice(g.operation==="trail"?g.stats.gates:g.lap)||[])];
  if(route.length===1&&g.mark)route.push(g.mark);
  c.beginPath();c.moveTo(...xy(g));c.strokeStyle="#8af7d4";c.setLineDash([7,5]);
  for(const pt of route.slice(1))c.lineTo(...xy(pt));
  c.stroke();c.setLineDash([]);
  for(const [i,pt] of (g.route||[]).entries())marker(pt,"WP "+(i+1),"#ffc66d",9);
  for(const p of g.traffic||[])marker(p,p.heli?"SAR":p.bot?"WING":p.civil?(g.vip?"VIP":"EVAC"):"CAP","#8fbfff",6);
  for(const [i,p] of (g.bases||[]).entries())marker(p,i?"RED":"BLUE",i?"#ff8668":"#61cdff",16);
  if(route.length>1)c.fillText("NEXT "+(Math.hypot(g.x-route[1].x,g.y-route[1].y)*.001).toFixed(2)+" KM",z-175,28);
  for(const p of visible)if(p.role!=="rival")marker(p,p.role.toUpperCase(),p.shield?"#c3a1ff":"#ff8996",8);
  if(g.beacon)marker(g.beacon,"RESCUE","#81ffbd",14);
  if(g.gates&&g.contact)marker(g.contact,"RING","#fbce88",13);
  if(g.mark)marker(g.mark,"WP · "+g.mark.by,"#ffcf68",15);
  for(const p of pilots)marker(p,(p===g?"YOU":p.callsign)+(p.down?" · SOS":""),p===g?"#94ffcf":g.arena?"#ff7264":"#82ceff",12);
}

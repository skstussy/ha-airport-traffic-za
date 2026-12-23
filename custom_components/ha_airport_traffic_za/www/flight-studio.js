// Replay edit decisions live alongside the compressed pages. No frame is rewritten.
export function moviePath(keys,t){
  if(!keys?.length||t<keys[0].t||t>keys.at(-1).t)return null;
  const i=keys.findIndex(k=>k.t>=t),b=keys[i],a=keys[i-1]||b;
  const x=(t-a.t)/(b.t-a.t||1),u=x*x*(3-2*x);
  const mix=(v,w)=>v+(w-v)*u;
  const vector=(v,w)=>v.map((n,j)=>mix(n,w[j]));
  return {eye:vector(a.eye,b.eye),aim:vector(a.aim,b.aim),f:mix(a.f,b.f)};
}
export function movieOverlay(c,w,h,g){
  const m=g.movie;
  if(!m)return;
  c.save();
  const rail=m.wide===false?0:h*.064;
  c.fillStyle="#030910";c.fillRect(0,0,w,rail);c.fillRect(0,h-rail,w,rail);
  const opening=m.t<2.6,ending=m.left<2.5&&!opening;
  if(opening||ending){
    c.globalAlpha=Math.min(1,opening?(2.6-m.t)*2:(2.5-m.left)*2);
    const d=c.createLinearGradient(0,0,w*.79,0);
    d.addColorStop(0,"#01101ff5");d.addColorStop(1,"#01101f00");c.fillStyle=d;c.fillRect(0,rail,w,h-2*rail);
    const line=(str,sz,y,col)=>{c.font="800 "+sz+"px system-ui";c.textAlign="left";c.fillStyle=col;c.fillText(str,w*.065,h*y,w*.76);};
    line("S K Y S H I E L D   /   Z A     +     "+m.site,Math.max(11,w*.011),.365,"#81ffe1");
    line((ending?g.result||"END OF FLIGHT":m.caption||m.title).toUpperCase(),w*.046,.47,"#f7fdff");
    line(ending?Math.round(g.score||0)+" PTS    /    "+(g.stats?.kills||0)+" KILLS    /    "+Math.round(m.duration)+" s":m.plane+"   /   RWY "+g.r.end,w*.017,.535,"#ffba70");
    if(ending&&m.credits)line(m.credits,Math.max(11,w*.015),.67,"#81ffe1");
    if(ending)line("PILOTS    "+m.names.join("   ·   "),Math.max(11,w*.013),.603,"#bce3ee");
  }
  c.restore();
}
export function studioPanel(dlg,library,message){
  const q=s=>dlg.querySelector(s);
  q(".library").insertAdjacentHTML("beforeend",`<details class="archive"><summary>Replay storage</summary><input maxlength="40" placeholder="Flight name" aria-label="Flight name"><button class="rename">Rename</button><button class="star-film">☆ Favourite</button><button class="sort-film">Sort by name</button><small class="storage"></small><label>After saving, keep<select class="keep13"><option value="0">All films</option><option value="5">5 newest + favourites</option><option value="10">10 newest + favourites</option><option value="20">20 newest + favourites</option></select></label><small>Choosing a limit deletes older unstarred films on the next save for this pilot.</small></details>`);
  q(".cinema").insertAdjacentHTML("beforeend",`<button class="movie">Watch Cinematic Movie</button><button class="prev-frame" aria-label="Previous frame">−1</button><button class="next-frame" aria-label="Next frame">+1</button><button class="bookmark">Bookmark</button><button class="still">PNG</button>
  <progress class="record13" hidden max="1"></progress>
  <details class="edit"><summary>Edit Movie</summary>
  <div class="strip13" hidden></div><div class="keys13"></div>
  <label>Title <input type="text" maxlength="45" class="caption13" placeholder="Mission title"></label>
  <label>Credits <input type="text" maxlength="60" class="credits13" placeholder="Squadron credits"></label>
  <label>Music <select class="score13"><option>Orchestral</option><option>Pursuit</option><option>Ambient</option><option>Off</option></select></label>
  <label><input class="wide13" type="checkbox" checked> Letterbox</label>
  <small>Tap a thumbnail to seek. Drag a numbered camera key to retime it.</small>
  <button class="trim-in">Set in</button><button class="trim-out">Set out</button><button class="slow-in">Slow start</button><button class="slow-out">Slow end</button>
  <button class="add-key">Add camera key</button><button class="run-edit">Play edit</button><button class="clear-edit">Clear edits</button>
  <select class="grade" aria-label="Colour grade"><option>Natural</option><option>Amber</option><option>Steel</option><option>Noir</option></select><select class="aspect12" aria-label="Export shape"><option>16:9</option><option>9:16</option></select><select class="resolution" aria-label="Video quality"><option value="720">720p</option><option value="1080">1080p</option></select>
  ${["Engine","Weapons","Music"].map(name=>'<label>'+name+' <input type="range" class="film-mix" value="65"></label>').join("")}
  <small class="edits"></small><small>Seek to each shot, choose a camera or position Free drone, then add a key. Save keeps the edit with your flight.</small></details>`);
  let alpha=false;
  const metadata=()=>{try{return JSON.parse(localStorage.getItem("skyshield.filmIndex")||"{}");}catch{return {};}};
  function update(key,info){
    const data=metadata();
    if(info)data[key]={...data[key],...info};else delete data[key];
    try{localStorage.setItem("skyshield.filmIndex",JSON.stringify(data));}catch{message("Replay index unavailable");}
  }
  function list(entries){
    const data=metadata(),name=k=>data[k]?.name||k.split("/").at(-1),star=k=>+!!data[k]?.star;
    let count=0;
    for(const k of entries)count+=data[k]?.bytes||Number(k.match(/([\d.]+) MB/)?.[1]||0)*1048576;
    q(".storage").textContent=entries.length+" recordings · "+(count/1048576).toFixed(2)+" MB";
    navigator.storage?.estimate?.().then(s=>{if(s.quota)q(".storage").textContent+=" · "+Math.round((s.quota-s.usage)/1048576)+" MB browser space remaining";}).catch(()=>{});
    entries.sort((a,b)=>star(b)-star(a)||(alpha?name(a).localeCompare(name(b)):(data[b]?.time||0)-(data[a]?.time||0)));
    library.replaceChildren(new Option("Saved flights ("+entries.length+")",""),...entries.map(k=>new Option((star(k)?"★ ":"")+name(k),k)));
  }
  function refresh(){
    const key=library.value;
    list([...library.options].slice(1).map(o=>o.value));library.value=key;library.onchange();
  }
  library.onchange=()=>{
    const m=metadata()[library.value];
    q(".archive input").value=m?.name||"";q(".star-film").textContent=m?.star?"★ Unfavourite":"☆ Favourite";
  };
  q(".rename").onclick=()=>{if(library.value){update(library.value,{name:q(".archive input").value.trim()});refresh();}};
  q(".star-film").onclick=()=>{if(library.value){update(library.value,{star:!metadata()[library.value]?.star});refresh();}};
  q(".sort-film").onclick=e=>{alpha=!alpha;e.target.textContent=alpha?"Newest first":"Sort by name";refresh();};
  return {list,update,metadata};
}

// The director has its own movement cursor. Its index always points to a
// real scan, even when several aircraft share a timestamp.
import { rollStrip, animateStrips } from "./airport-motion.js";
import { clock, esc } from "./ui.js";

export function selectMovement(r,cursor,play,rate) {
  const clip=r.queue[cursor];
  r.cursor=cursor;
  r.finished=false;
  delete r.manualScan;
  r.index=clip.index;
  r.plane=clip.p.id;
  r.playing=play;
  r.duration=6400/rate;
  r.next=Date.now()+r.duration;
}

export function advanceMovement(r,rate) {
  if (r.cursor+1<r.queue.length || r.loop)
    selectMovement(r,(r.cursor+1)%r.queue.length,true,rate);
  else {
    r.playing=false;
    r.finished=true;
  }
}

export function directorAction(card,action,button) {
  const r=card.replay;
  if (!card.session?.airport || !r) return;
  if (action==="camera") {
    r.camera=r.camera===false;
    delete r.manualScan;
  } else if (action==="loop") r.loop=!r.loop;
  else if (action==="all-scans") {
    r.queue=null;
    r.playing=false;
    r.filters=null;
  } else if (action==="movement" || action==="step-movement") {
    const list=r.queue||card.session.clips;
    const dir=Number(button.dataset.step);
    const cursor=action==="movement"?Number(button.dataset.cursor):
      r.queue?(r.cursor+dir+list.length)%list.length:
      dir>0?list.findIndex(c=>c.index>r.index):list.findLastIndex(c=>c.index<r.index);
    r.queue=list;
    r.illustrate=true;
    selectMovement(r,cursor<0?(dir>0?0:list.length-1):cursor,false,card.rate);
  } else return;
  card.render();
}

export function movementRail(card) {
  const r=card.replay, list=r.queue||card.session.clips;
  if (!list.length) return "";
  // One marker per visual column. Previous/next can reach every event,
  // including ties and the first or last scan.
  const columns=new Map();
  for (const [cursor,c] of list.entries()) {
    const x=Math.round(100*c.index/Math.max(1,r.points.length-1));
    if (!columns.has(x) || cursor===r.cursor) columns.set(x,{cursor,c});
  }
  const event=r.queue?.[r.cursor];
  return `<div class="director">
    <div class="movement-rail" aria-label="Movement timeline">
      ${[...columns].map(([x,{cursor,c}])=>`<button data-action="movement" data-cursor="${cursor}" style="left:${x}%"
        aria-current="${event===c}" class="${c.takeoff?"outbound":"inbound"}" title="${clock(c.p.time,true)} · ${esc(c.p.name)} · ${esc(c.kind)}" aria-label="${clock(c.p.time,true)} ${esc(c.p.name)} ${esc(c.kind)}"></button>`).join("")}
    </div>
    <div class="director-actions">
      <button data-action="step-movement" data-step="-1" aria-label="Previous movement">‹</button>
      <button data-action="runway-clips">Runway clips · ${list.length}</button>
      <button data-action="step-movement" data-step="1" aria-label="Next movement">›</button>
      <button data-action="loop" aria-pressed="${!!r.loop}">Loop</button>
      <button data-action="camera" aria-pressed="${r.camera!==false}" title="Automatically frame illustrated runway movements">Camera</button>
      ${event?'<button data-action="all-scans">All scans</button>':""}
    </div>
    ${event?`<small>Movement ${r.cursor+1}/${list.length} · ${esc(event.p.name)} · ${esc(event.kind)} · RWY ${esc(event.end)}${event.leg?"":" · Side view only"}</small>`:
      '<small><span class="mint">↓ Landing</span> · <span class="amber">↑ Takeoff</span> · Select a marker to cue a movement</small>'}
  </div>`;
}

export function openClips(card) {
  const clips=card.session?.clips,r=card.replay;
  if (!clips?.length || !r) return;
  r.playing=false;
  clearTimeout(card.playTimer);
  card.render();
  const dialog=document.createElement("dialog");
  dialog.className="alerts runway-clips";
  dialog.setAttribute("aria-label","Runway illustrations");
  dialog.innerHTML=`<div class="alert-top"><strong>Runway illustrations</strong><button class="dismiss" aria-label="Close">×</button></div>
    <div class="clips-body">
      <div class="clip-filters">${["All","Takeoffs","Landings"].map(v=>`<button data-kind="${v}">${v}</button>`).join("")}</div>
      <div class="clip-search">
        <label>Aircraft or airline<input type="search" placeholder="Flight, type or reg."></label>
        <label>Runway<input placeholder="01 or unknown" maxlength="10"></label>
      </div>
      <label>Movement<select></select></label>
      <div class="clip-stage"></div>
      <div class="clip-filters">
        <button class="prev">Previous</button><button class="again">Play again</button><button class="next">Next</button>
      </div>
      <div class="clip-filters">
        <button class="watch">Watch matches</button><button class="locate">Show recorded scan</button>
        <button class="loop" aria-pressed="${!!r.loop}">Loop</button>
      </div>
      <small>Watch matches skips inactive periods. Times are recorded reports in SAST. Runway use and motion are illustrative. Exact touchdown and lift-off points are unknown.</small>
    </div>`;
  const get=s=>dialog.querySelector(s), select=get("select"),stage=get(".clip-stage");
  const [search,runway]=dialog.querySelectorAll("input");
  let {kind="All",query="",end=""}=r.filters||{};
  search.value=query;
  runway.value=end;
  let list;
  function play() {
    const clip=list[select.selectedIndex];
    if (!clip) {
      stage.textContent="No matching movements. Try a different runway or flight.";
      return;
    }
    stage.innerHTML=rollStrip([clip])+`<small>${esc([clip.p.airline,clip.p.type,clip.p.registration].filter(Boolean).join(" · "))}${clip.leg?"":" · Side view only"}</small>`;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      animateStrips(stage,{duration:5200,fill:"forwards"});
    else stage.insertAdjacentHTML("beforeend","<small>Reduced motion · Static view</small>");
  }
  function filter() {
    const q=search.value.trim().toUpperCase(), rw=runway.value.trim().toUpperCase();
    list=clips.filter(({takeoff,p,end})=>
      (kind==="All" || takeoff===(kind==="Takeoffs")) &&
      (!rw || end.toUpperCase().startsWith(rw)) &&
      [p.name,p.airline,p.registration,p.type,p.booking].some(s=>String(s||"").toUpperCase().includes(q)));
    for (const b of dialog.querySelectorAll("[data-kind]")) b.setAttribute("aria-pressed",String(b.dataset.kind===kind));
    select.innerHTML=list.map(c=>`<option>${clock(c.p.time,true)} · ${esc(c.p.name)} · ${esc(c.kind)} · RWY ${esc(c.end)}</option>`).join("");
    const current=list.indexOf(r.queue?.[r.cursor]);
    select.selectedIndex=current>=0?current:Math.max(0,list.findIndex(c=>c.index>=r.index));
    for (const b of dialog.querySelectorAll(".watch,.prev,.next,.locate,.again,select")) b.disabled=!list.length;
    get(".watch").textContent="Watch matches · "+list.length;
    play();
  }
  for (const b of dialog.querySelectorAll("[data-kind]")) b.onclick=()=>{kind=b.dataset.kind;filter();};
  search.oninput=runway.oninput=filter;
  select.onchange=get(".again").onclick=play;
  const step=d=>{select.selectedIndex=(select.selectedIndex+d+list.length)%list.length;play();};
  get(".prev").onclick=()=>step(-1);
  get(".next").onclick=()=>step(1);
  get(".loop").onclick=()=>get(".loop").setAttribute("aria-pressed",String(r.loop=!r.loop));
  get(".watch").onclick=()=>{
    r.queue=list;
    r.filters={kind,query:search.value,end:runway.value};
    r.illustrate=true;
    selectMovement(r,0,true,card.rate);
    dialog.close();
  };
  get(".locate").onclick=()=>{
    const clip=list[select.selectedIndex];
    r.queue=null;
    r.index=clip.index;
    r.plane=clip.p.id;
    dialog.close();
  };
  get(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();card.render();};
  card.shadowRoot.append(dialog);
  dialog.showModal();
  filter();
}

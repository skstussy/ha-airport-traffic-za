// The field guide shares model data with live profiles. Its local images
// represent examples, independent of the reported operator and registration.
import { airframe, modelName, typeCodes } from "./aircraft.js";
import { helicopterProfile } from "./rotor.js";
import { aircraftIcon, identityCheck } from "./tracking.js";
import { esc } from "./ui.js";

import { portrait, thumbnail } from "./artwork.js";
import { reference, referenceLength } from "./reference.js";

function cutout(code,art) {
  return `<span class="guide-window" style="--row:${art.row};--rows:${art.rows};aspect-ratio:${art.w*art.rows/art.h}">
    <img class="guide-cutout" alt="AI illustration · ${esc(modelName(code))}" src="${art.src}">
  </span>`;
}
const index=typeCodes.map(code=>{
  const [kind,,symbol]=aircraftIcon(code);
  return {code,kind,symbol,name:modelName(code),spec:airframe(code,kind)};
});
const normal=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");

function nacelle(x,y,size=1) {
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M-93 0l15 -7v14l-15 -3Z" fill="#314959"/>
    <path d="M-80 -12L-28 -23H12V23L-80 12Z" fill="url(#guide-metal)"/>
    <path d="M-60 -17Q-50 -26 10 -24V24Q-51 26 -60 17Z" fill="url(#guide-paint)"/>
    <path d="M-51 -16H6" stroke="#bceefa" stroke-width="2"/>
    <ellipse cx="11" rx="6" ry="24" fill="#0b1c2e" stroke="#ccdeeb" stroke-width="3"/>
    <path d="M-11 -21V21" stroke="#185879" fill="none"/>
  </g>`;
}

function fixed({code,kind,spec}) {
  const light=kind==="Light aircraft" || kind==="Turboprop";
  const prop=light || kind==="Twin turboprop" || spec.includes("turboprop");
  const twin=spec.includes("2 piston") || kind==="Twin turboprop";
  const quad=spec.includes("4 "),biz=kind==="Business jet" || /^E1[34]|^CRJ|^B71/.test(code);
  const cargo=kind==="Freighter" || kind==="Military transport";
  const wide=kind==="Wide-body" || cargo;
  const upper=code==="A388" || /^B74/.test(code);
  const short=/^(A318|A319|B73[5-7]|E170|E135)/.test(code);
  const long=/^(B77W|A35K|A346|B78X|B748|A321|A21N)/.test(code);
  const width=light?.67:short?.86:long?1.07:biz?.9:1;
  const band=`<path d="M-240 -8H278" stroke="#163448" stroke-width="7" stroke-dasharray="2 ${biz?20:12}" stroke-linecap="round"/>`;
  const blade=`<ellipse rx="4" ry="88" fill="#aacfe0" opacity=".24"/>
    <path d="M-3 -85L4 -82L2 83L-4 86Z" fill="#1b3140"/><path d="M0 -84v9M0 84v-9" stroke="#ffd477" stroke-width="6"/>
    <path d="M-8 -9Q30 0 -8 9Z" fill="url(#guide-metal)"/>`;
  return `<g transform="translate(500 258) scale(${width} ${light?1.25:wide?1.08:biz?.82:1})">
    <path d="M-336 -19L-404 -163L-364 -161L-224 -28Z" fill="url(#guide-paint)"/>
    <path d="M-386 -128L-348 -142L-332 -127L-380 -113Z" fill="#ffbb57"/>
    ${biz || prop?'<path d="M-441 -163L-312 -160L-327 -147H-401Z" fill="url(#guide-metal)"/>':""}
    ${!prop && !biz?'<path d="M70 -4L-134 -88L-201 -104L-160 -66L-29 9Z" fill="#8faabe"/>':""}
    <path d="M-400 -25L-250 -32H284Q310 -32 342 -10Q405 9 349 24Q324 34 268 34H-199L-400 -14Z" fill="url(#guide-metal)"/>
    <path d="M-384 -19L-211 14H303Q351 14 369 6Q352 27 282 27H-189Z" fill="url(#guide-paint)"/>
    <path d="M-388 -22L-213 10H311" fill="none" stroke="#ea9d3e" stroke-width="4"/>
    ${upper?`<path d="M${code==="A388"?-275:58} -26l43 -27H257Q297 -53 328 -19L292 -27Z" fill="url(#guide-metal)"/>
      <path d="M${code==="A388"?-227:114} -40H270" stroke="#25475d" stroke-width="8" stroke-dasharray="6 7"/>`:""}
    ${cargo?'<rect x="-242" y="-26" width="95" height="49" rx="6" stroke="#637b8b" fill="none"/>':
      light?'<path d="M-12 -25H70V5H-12ZM79 -25H173L220 4H79Z" fill="#133952"/>':band}
    <path d="M285 -24H307L333 -8H294ZM266 -24H279L287 -8H266Z" fill="#163448"/>
    <path d="M291 -22H304L313 -16H298Z" fill="#6c9cab"/>
    <path d="M-365 -16L-441 -48H-393L-302 -16Z" fill="url(#guide-metal)"/>
    ${prop?`<path d="M-180 -49H142L179 -31H-62Z" fill="url(#guide-metal)"/>
      ${twin || quad?`${nacelle(124,-14)}<g transform="translate(144 -12)">${blade}</g>
        ${quad?nacelle(4,-8,.85)+'<g transform="translate(22 -8) scale(.88)">'+blade+'</g>':""}`:
        `<path d="M-37 32L96 -35" stroke="#dae5e9" stroke-width="6"/><g transform="translate(383 6)">${blade}</g>`}`:
      `<path d="M77 6L-177 60L-239 52L-217 70H-97L-12 33L107 21Z" fill="url(#guide-metal)"/>
        <path d="M-210 55L-240 53L-258 18L-245 21Z" fill="#1a8f9d"/>
        ${biz?nacelle(-183,-6,1.1):`${quad?nacelle(-51,59,.92):""}${nacelle(118,49,wide?1.32:1)}`}`}
  </g>`;
}

function plate(row) {
  const {code,kind,name,symbol}=row;
  return `<svg class="guide-art" viewBox="0 -41.25 1000 562.5" width="1920" height="1080" role="img" aria-label="${esc(name)} family illustration">
    <defs>
      <linearGradient id="guide-metal" x2="0" y2="1"><stop stop-color="#cadde8"/><stop offset=".24" stop-color="white"/><stop offset=".65" stop-color="#d3e6f2"/><stop offset="1" stop-color="#708ca1"/></linearGradient>
      <linearGradient id="guide-paint" x2="0" y2="1"><stop stop-color="#47d5d0"/><stop offset=".65" stop-color="#057391"/><stop offset="1" stop-color="#103853"/></linearGradient>
      <pattern id="guide-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40V0H40" stroke="#a7e6fe" opacity=".14" fill="none"/></pattern>
    </defs>
    <rect y="-42" width="1000" height="564" fill="#0d253b"/><rect y="-42" width="1000" height="564" fill="url(#guide-grid)"/>
    <path d="M42 85V43H92M908 43H958V85M42 395V437H92M908 437H958V395" stroke="#7096ae" stroke-width="2" fill="none"/>
    <text x="61" y="80" fill="#78ecdd" font-size="28" font-weight="700">${code}</text>
    <path d="${symbol}" fill="#8daec2" transform="translate(913 89) scale(1.8)"/>
    <ellipse cx="496" cy="373" rx="315" ry="9" fill="#041422" opacity=".5"/>
    ${kind==="Helicopter"?`<g transform="translate(540 274) scale(13)">${helicopterProfile(code)}</g>`:fixed(row)}
    <text x="500" y="434" text-anchor="middle" fill="#d9efff" font-size="25" letter-spacing="3">${kind.toUpperCase()} · FAMILY ILLUSTRATION</text>
  </svg>`;
}

export function catalogue(card,initial,loadCollection,openHighlights) {
  const dialog=document.createElement("dialog");
  dialog.className="alerts catalogue";
  dialog.setAttribute("aria-label","Aircraft catalogue");
  const types=[...new Set(index.map(r=>r.kind))].sort();
  dialog.innerHTML=`<div class="alert-top"><strong>Aircraft catalogue</strong><button class="dismiss" aria-label="Close">×</button></div>
    <div class="guide-tabs"><button aria-pressed="true">All ${index.length} types</button>
      <button aria-pressed="false">My Collection</button><span role="status"></span></div>
    <div class="album-bar" hidden></div>
    <div class="guide-search"><input type="search" aria-label="Find aircraft type" placeholder="Code, model or engine">
      <select aria-label="Aircraft category"><option value="">All types</option>${types.map(t=>`<option>${t}</option>`).join("")}</select></div>
    <div class="guide-body"><div class="guide-list"></div><article></article></div>`;
  card.shadowRoot.append(dialog);
  const search=dialog.querySelector("input"),group=dialog.querySelector("select");
  const list=dialog.querySelector(".guide-list"),article=dialog.querySelector("article");
  const [all,mine]=dialog.querySelectorAll(".guide-tabs button"),status=dialog.querySelector("[role=status]");
  let collection,onlyMine=false,highlight,missing=false;
  const airport=card.icao,bar=dialog.querySelector(".album-bar");
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting) {
      const b=entry.target;
      if (b.isConnected && !b.querySelector("svg")) b.insertAdjacentHTML("afterbegin",thumbnail(b.value));
      observer.unobserve(b);
    }
  },{root:list,rootMargin:"120px"});
  function album(message="") {
    bar.hidden=!onlyMine;
    if(!onlyMine || !collection) return;
    const d=collection.discovery;
    bar.innerHTML=`<button aria-pressed="${missing}" class="missing">${missing?"Collected only":"Include missing"}</button>
      ${d?`<span>Auto spotting · ${d.enabled?"On":"Off"}</span>
        ${d.enabled?"":'<button data-mode="on">Start collecting</button>'}
        <button data-mode="import">Import history</button>`:""}
      <small role="status">${esc(message || (d?.enabled?"Private · New sightings added automatically":"Only saved sightings count. Automatic spotting is optional."))}</small>`;
    bar.querySelector(".missing").onclick=()=>{missing=!missing;album();draw();};
    for (const b of bar.querySelectorAll("[data-mode]")) b.onclick=async()=>{
      const mode=b.dataset.mode;
      if (card.icao!==airport || card.preview) return;
      if (mode==="import" && !confirm("Add new registrations with at least two consistent retained reports at "+airport+"? Keeps existing records and fills available spaces up to 1,000. Automatic spotting and alerts stay unchanged.")) return;
      for (const el of dialog.querySelectorAll(".album-bar button,.guide-tabs button")) el.disabled=true;
      bar.querySelector("small").textContent="Saving…";
      try {
        const data=await loadCollection(mode);
        if(!dialog.open || card.icao!==airport) return;
        if(!data.saved || !data.discovery) throw Error();
        update(data);
        missing=!data.types.size;draw();
        album(mode==="import"?data.discovery.imported+" new registrations imported":"Automatic spotting enabled");
      } catch {album("Could not verify the change. Reopen the catalogue to check.");}
      finally {all.disabled=mine.disabled=false;}
    };
  }
  function compare(row) {
    const menu=article.querySelector(".compare select");
    const other=index.find(r=>r.code===menu.value);
    const output=menu.parentElement.nextElementSibling;
    if(!other) {output.replaceChildren();return;}
    const pair=[row,other],scale=pair.every(r=>referenceLength(r.code));
    const max=scale?Math.max(...pair.map(r=>referenceLength(r.code))):1;
    output.innerHTML=`<small>${scale?"Scaled by published example length · approximate":"Visual comparison only · dimensions incomplete"}</small>`+
      pair.map(r=>`<p><b>${r.code}</b> ${esc(r.name)}</p>
        <div style="width:${scale?100*referenceLength(r.code)/max:100}%">${thumbnail(r.code)}</div>
        ${reference(r.code)||`<small>${esc(r.spec||r.kind)}</small>`}`).join("");
  }
  function observations() {
    const panel=article.querySelector(".guide-log");
    if (!panel || !collection) return;
    const data=collection.types.get(selected);
    const date=t=>new Date(t+7200000).toISOString().slice(0,16).replace("T"," ");
    const sightings=data?`<b>Spotted · ${data.visits} logbook visits · ${data.automatic} automatic visits · ${data.discoveries} discovered aircraft</b>
        <p>First ${date(data.first)} · Last ${date(data.last)} SAST</p>
        <p>First seen here ${date(data.first).slice(0,10)} · ${data.regs.size} registrations
        ${collection.rarity[selected]>0 && collection.rarity[selected]<=(collection.discovery?.rare_limit||1)?" · Locally rare in retained history":""}</p>
        ${[...data.regs.values()].map(r=>`<div class="visit-stamp"><b>${esc(r.label)}</b>
          ${Math.max(r.personal,r.auto)>1?"Repeat visitor":"First visit"} · ${r.personal} logged · ${r.auto} automatic
          <small>${date(r.first)} → ${date(r.last)} SAST</small></div>`).join("")||"Registration unavailable"}`:
        collection.saved?"No saved sightings here.":card.preview?"Quick View · Logbook available at configured airports only.":"Logbook unavailable.";
    const day=collection.today.get(selected);
    panel.innerHTML=`${sightings}
      <p>${collection.history?`Today · ${day?.out||0} takeoff clips · ${day?.land||0} landing clips · ${day?.total||0} highlights`:"Today’s archive unavailable"}</p>
      <button class="watch">Browse ${selected} highlights</button>`;
    panel.querySelector("button").onclick=()=>{highlight=selected;dialog.close();};
  }
  let selected=initial || identityCheck(card.planes.find(p=>p.id===card.selected)||{}).type || "B738";
  function detail(row) {
    selected=row.code;
    for (const b of list.children) b.setAttribute("aria-pressed",String(b.value===selected));
    const sightings=card.planes.filter(p=>identityCheck(p).type===selected)
      .map(p=>p.registration||p.callsign||p.id).filter(Boolean);
    const preview=portrait(row.code);
    const art=preview?cutout(row.code,preview):"";
    article.innerHTML=`<button class="enlarge" aria-label="Enlarge illustration" aria-pressed="false">${art}${plate(row)}<span>Full size ↗</span></button>
      ${preview?`<button class="view-art" aria-pressed="true">AI illustration · Show diagram</button>
      <small class="guide-example">Illustrated model · ${esc(row.name)} (${row.code})</small>`:""}
      <h3>${esc(row.name)}</h3><b>${row.code} · ${row.kind}</b>
      <p>${esc(row.spec || "Engine details unavailable")}</p>
      ${reference(row.code)}
      ${sightings.length?`<p>On radar · ${esc(sightings.join(" · "))}</p>`:""}
      <details class="compare"><summary>Compare aircraft</summary>
        <label>Compare with <select aria-label="Compare with"><option value="">Choose a type</option>
          ${index.filter(r=>r.code!==selected).map(r=>`<option value="${r.code}">${r.code} · ${esc(r.name)}</option>`).join("")}
        </select></label><section></section></details>
      <section class="guide-log"></section>
      <small>Offline illustration · Colours and details may vary by variant.</small>`;
    article.querySelector(".compare select").onchange=()=>compare(row);
    observations();
    article.scrollTop=0;
    const zoom=article.querySelector(".enlarge");
    if (preview) {
      const img=zoom.querySelector("img"),swap=article.querySelector(".view-art");
      const panel=img.parentElement;
      const fallback=()=>{panel.remove();swap.remove();article.querySelector(".guide-example")?.remove();};
      const fit=()=>panel.style.aspectRatio=img.naturalWidth*preview.rows/img.naturalHeight;
      img.onload=fit;
      img.onerror=fallback;
      if (img.complete) img.naturalWidth?fit():fallback();
      swap.onclick=()=>{
        panel.hidden=!panel.hidden;
        article.querySelector(".guide-example").hidden=panel.hidden;
        swap.setAttribute("aria-pressed",String(!panel.hidden));
        swap.textContent=panel.hidden?"Show AI illustration":"AI illustration · Show diagram";
      };
    }
    zoom.onclick=()=>{
      const active=dialog.classList.toggle("enlarged");
      zoom.setAttribute("aria-pressed",String(active));
      zoom.setAttribute("aria-label",active?"Shrink illustration":"Enlarge illustration");
      zoom.lastElementChild.textContent=active?"Back to list":"Full size ↗";
    };
  }
  function draw() {
    const q=normal(search.value);
    const rows=index.filter(r=>(!onlyMine || missing || collection?.types.has(r.code)) && (!group.value || group.value===r.kind) &&
      normal([r.code,r.name,r.kind,r.spec].join(" ")).includes(q));
    observer.disconnect();
    list.classList.toggle("album",onlyMine);
    list.replaceChildren();
    for (const row of rows) {
      const button=document.createElement("button");
      button.value=row.code;
      if (collection?.types.has(row.code)) button.className="spotted-type";
      button.innerHTML=`<b>${row.code}</b> ${esc(row.name)}`;
      button.onclick=()=>detail(row);
      list.append(button);
      if (onlyMine) {
        button.setAttribute("aria-label",row.code+" "+row.name+(button.className?" · Collected":" · Missing"));
        observer.observe(button);
      }
    }
    if (!rows.length) {
      article.textContent=onlyMine?"No matching saved sightings at this airport.":"No matching type in the offline catalogue.";
      return;
    }
    detail(rows.find(r=>normal(r.code)===q)||rows.find(r=>r.code===selected)||rows[0]);
    list.scrollTop=list.querySelector('[aria-pressed="true"]').offsetTop-list.offsetTop;
  }
  function view(mineOnly) {
    onlyMine=mineOnly;missing=!collection?.types.size;album();
    all.setAttribute("aria-pressed",String(!onlyMine));
    mine.setAttribute("aria-pressed",String(onlyMine));
    search.value=group.value="";
    draw();
  }
  all.onclick=()=>view(false);
  mine.onclick=()=>view(true);
  search.oninput=group.onchange=draw;
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{observer.disconnect();dialog.remove();card.render();if(highlight) openHighlights(highlight);};
  dialog.showModal();
  draw();
  status.textContent="Reading local records…";
  mine.disabled=true;
  function update(data) {
    if (!dialog.open || !dialog.isConnected) return;
    collection=data;
    const count=index.filter(row=>data.types.has(row.code)).length;
    status.textContent=data.saved?`${card.icao} · ${count} / ${index.length} spotted · ${(100*count/index.length).toFixed(1)}%`:card.preview?"Quick View · Return to your configured airport for My Collection":"Local collection unavailable";
    mine.disabled=!data.saved;
    for(const button of list.children) button.classList.toggle("spotted-type",data.types.has(button.value));
    observations();
  }
  loadCollection().then(update).catch(()=>{status.textContent="Local collection unavailable";});
}

import { modelPreview } from "./artwork.js";
import {modelName} from "./aircraft.js";
import {aircraftIcon,identityCheck} from "./tracking.js";
import {archiveIdentity} from "./identification.js";

function confidence(row) {
  const id=identityCheck(row);
  return `<small class="${id.warning?"amber":""}">ID confidence · ${id.confidence}${id.warning?" · ⚠ "+esc(id.warning):""}${row.corrected?" · Local type":""}</small>`;
}
import {clock, esc, illustration} from "./ui.js";

const normal = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g,"");
const flight = p => p?.booking_code || p?.flight_number || (p?.callsign!==p?.id && p?.callsign) || "";

export function favourite(card,p) {
  return card.stars?.some(item => {
    if (item.manual) return false;
    const values=item.kind==="registration" ? [p.registration] : [p.callsign,p.booking_code,p.flight_number];
    return values.some(v=>normal(v)===normal(item.value));
  });
}

export function starButton(card,p) {
  if (!p || (!flight(p) && !p.registration)) return "";
  const saved=favourite(card,p);
  return `<button class="star-flight" data-action="star-flight" data-plane="${esc(p.id)}">
    ${saved?"★ Manage":"☆ Save"} ${esc(p.registration || flight(p))}</button>`;
}

const stamp = time => new Date(time + 7200000).toISOString().slice(0,19).replace("T"," ");
const visitLabel = v => v.registration || v.callsign || v.id;

// Two saved identifiers can match the same tracked aircraft. Count a single visit.
export function logRows(items) {
  const rows=[], last=new Map();
  const visits=items.flatMap(item=>(item.visits || []).map(v=>({...v,matched:item.value})));
  for (const v of visits.sort((a,b)=>a.first-b.first)) {
    const key=v.icao+"/"+v.id, old=last.get(key);
    if (old && v.first-old.last<1800000) {
      old.last=Math.max(old.last,v.last);
      if ((v.track_end || 0) > (old.track_end || 0)) Object.assign(old,{track:v.track,track_end:v.track_end,count:v.count});
      old.aircraft_type ||= v.aircraft_type;
      old.airline ||= v.airline;
      old.registration ||= v.registration;
      old.callsign ||= v.callsign;
      old.matched+=" / "+v.matched;
    } else {
      rows.push(v);
      last.set(key,v);
    }
  }
  return rows.sort((a,b)=>b.last-a.last);
}

function counts(rows,field) {
  const totals=new Map();
  for (const v of rows) {
    const key=field(v);
    totals.set(key,(totals.get(key)||0)+1);
  }
  return [...totals].sort((a,b)=>b[1]-a[1]);
}

function collection(rows) {
  const airlines=counts(rows.filter(v=>v.airline),v=>v.airline);
  const first=new Map();
  for (const v of rows) if (!first.has(v.id) || v.first<first.get(v.id).first) first.set(v.id,v);
  const months=new Map();
  for (const v of rows) {
    const key=stamp(v.first).slice(0,7);
    if (!months.has(key)) months.set(key,[]);
    months.get(key).push(v);
  }
  const types=counts(rows.filter(v=>v.aircraft_type),v=>v.aircraft_type);
  const options=values=>[...new Set(values.filter(Boolean))].sort().map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join("");
  return `<small>Identified airlines · ${airlines.length}${airlines.length?" · ":""}${airlines.slice(0,4).map(([name,n])=>esc(name)+" × "+n).join(" · ")}</small>
    <small>Aircraft types · ${types.length} · ${types.slice(0,5).map(([type,n])=>esc(type)+" × "+n).join(" · ") || "Unreported"}</small>
    <details class="months"><summary>Monthly totals · SAST</summary>
      ${[...months].sort(([a],[b])=>b.localeCompare(a)).map(([m,visits])=>{
        const n=visits.length, fresh=visits.filter(v=>first.get(v.id)===v).length;
        return `<small><b>${m}</b> · ${n} visit${n===1?"":"s"} · ${new Set(visits.map(v=>v.id)).size} aircraft · ${fresh} first sighting${fresh===1?"":"s"}</small>`;
      }).join("")}
    </details>
    <details class="collection"><summary>Visit history · ${rows.length}</summary>
      <input type="search" aria-label="Search visits" placeholder="Registration, flight, airport or month">
      <div class="visit-filters">
        <select aria-label="Visit airport"><option value="">All airports</option>${options(rows.map(v=>v.icao))}</select>
        <select aria-label="Visit type"><option value="">All types</option>${options(rows.map(v=>v.aircraft_type))}</select>
        <label>On date · SAST<input type="date" aria-label="Visit date"></label>
        <button type="button" data-reset-visits>Clear filters</button>
      </div>
      <small class="visit-count" aria-live="polite"></small>
      <small>First sighting means earliest in this logbook. Replay requires a retained track at the current airport.</small>
      <div class="visit-list"></div><button data-more>Show more</button>
    </details>`;
}

function bindCollection(spotter,rows,icao) {
  const input=spotter.querySelector(".collection input");
  if (!input) return;
  const list=spotter.querySelector(".visit-list"),more=spotter.querySelector("[data-more]");
  const first=new Map();
  rows.forEach(v=>first.set(v.id,Math.min(first.get(v.id)??Infinity,v.first)));
  const [port,type,date]=spotter.querySelectorAll(".visit-filters select,.visit-filters input");
  let limit=20;
  function draw() {
    const term=normal(input.value);
    const matches=rows.filter(v=>(!port.value || v.icao===port.value) &&
      (!type.value || v.aircraft_type===type.value) &&
      (!date.value || stamp(v.first).slice(0,10)<=date.value && stamp(v.last).slice(0,10)>=date.value) &&
      normal([v.registration,v.callsign,v.booking_code,v.icao,v.airline,v.aircraft_type,stamp(v.first)].join(" ")).includes(term));
    spotter.querySelector(".visit-count").textContent=`${matches.length} visits · ${new Set(matches.map(v=>v.id)).size} aircraft`;
    list.innerHTML=matches.slice(0,limit).map(v=>`<div class="visit">
      <b>${esc(visitLabel(v))} · ${esc(v.icao)}</b>${first.get(v.id)===v.first?' · <span class="mint">First sighting</span>':' · <span class="amber">Returning</span>'}
      <small>${esc([v.callsign,v.aircraft_type,v.airline].filter(Boolean).join(" · "))} · ${stamp(v.first)}${v.last===v.first?"":" → "+(stamp(v.last).slice(0,10)===stamp(v.first).slice(0,10)?clock(v.last,true):stamp(v.last))}</small>
      ${confidence(v)}
      ${v.icao===icao && v.track?`<button data-visit="${esc(v.track)}">${v.count>1?"Replay":"View position"} ›</button>`:""}
    </div>`).join("") || "<small>No matching visits</small>";
    more.hidden=matches.length<=limit;
  }
  input.oninput=port.onchange=type.onchange=date.oninput=()=>{limit=20;draw();};
  spotter.querySelector("[data-reset-visits]").onclick=()=>{
    input.value=port.value=type.value=date.value="";
    input.oninput();
  };
  more.onclick=()=>{limit+=20;draw();};
  draw();
}

// Open the original Commons page with its author and licence only on request.
// No registration, position or logbook data is sent in a model search.
const examples=new Map([
  ["B738","20190618_-_Boeing_737-85P_ZS-SJW.jpg"],
  ["A320","South_African_Airways,_ZS-SZG,_Airbus_A320-232_(50125000598).jpg"],
  ["A346","Airbus_A340-642_'ZS-SNC'_South_African_Airways_(16145593745).jpg"]
]);

function manufacturer(type) {
  const name=modelName(type);
  if (/^(Dash |Twin Otter)/.test(name)) return "De Havilland Canada";
  if (/^Jetstream/.test(name)) return "British Aerospace";
  if (/^Kodiak/.test(name)) return "Quest / Daher";
  if (/^Savannah/.test(name)) return "ICP";
  if (/^HondaJet/.test(name)) return "Honda";
  return name.split(" ")[0] || "Unidentified";
}

function gallery(rows,local,icao) {
  const typed=rows.filter(v=>v.aircraft_type);
  const types=counts(typed,v=>v.aircraft_type);
  const ranking=pairs=>pairs.slice(0,6).map(([key,n])=>esc(key)+" × "+n).join(" · ") || "—";
  const record=len=>ranking(counts(rows,v=>stamp(v.first).slice(0,len)).slice(0,1));
  const olderTypes=new Set();
  for (const row of typed) {
    if (Date.now()-row.first>=86400000) olderTypes.add(row.aircraft_type);
  }
  return `<details class="spot-gallery"><summary>My collection · ${types.length} types</summary>
    <small>Best day · ${record(10)} visits<br>Best month · ${record(7)} visits</small>
    <small>Manufacturers · ${ranking(counts(typed,v=>manufacturer(v.aircraft_type)))}</small>
    <small>Frequent registrations · ${ranking(counts(rows.filter(v=>v.registration),v=>v.registration))}</small>
    <small>New = first logged in 24 h. Rare at ${esc(icao)} = only one aircraft of this type in retained radar history. Photos show examples of the model.</small>
    <div>${types.map(([type,n])=>{
      const name=modelName(type), file=examples.get(type);
      const url="https://commons.wikimedia.org/wiki/"+(file?"File:"+encodeURIComponent(file):"Special:MediaSearch?type=image&search="+encodeURIComponent(name+" aircraft"));
      return `<article>${modelPreview({type},illustration(aircraftIcon(type)[0],type,name || type),true)}
        <b>${esc(name || type)}</b><small>${esc(type)} · ${n} visit${n===1?"":"s"}</small>
        ${olderTypes.has(type)?"":"<strong>New to log</strong>"}
        ${local?.[type]===1?`<strong>Rare at ${esc(icao)}</strong>`:""}
        ${name?`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${file?"Example photo":"Find photos"} ↗</a>`:""}</article>`;
    }).join("")}</div>
  </details>`;
}

function locallyRare(data,row) {
  const n=data.local_types?.[row.aircraft_type];
  return n>0 && n<=(data.discovery.rare_limit||1);
}

function spotCalendar(rows,start) {
  const days=new Map(),airlines=new Map();
  for (const row of rows) {
    const day=stamp(row.first).slice(0,10);
    days.set(day,(days.get(day)||0)+1);
    if (row.airline) airlines.set(row.airline,(airlines.get(row.airline)||0)+row.visits);
  }
  const ranking=items=>items.sort((a,b)=>b[1]-a[1]).slice(0,3).map(([label,n])=>esc(label)+" × "+n).join(" · ")||"—";
  const types=new Set(rows.map(r=>r.aircraft_type).filter(Boolean));
  const awards=[[rows.length>=1,"First spot"],[types.size>=5,"5 types"],[airlines.size>=10,"10 airlines"],[days.size>=7,"7 active days"],[rows.some(r=>r.visits>=5),"Regular visitor"],[rows.length>=100,"100 airframes"]];
  return `<div class="spot-calendar"><b>New aircraft · Last 28 days</b>
    <div>${Array.from({length:28},(_,i)=>{
      const date=stamp(start-(27-i)*86400000).slice(0,10),n=days.get(date)||0;
      return `<span title="${date} · ${n} new" aria-label="${date} · ${n} new" style="--heat:${n?Math.min(80,18+Math.sqrt(n)*12):0}%">${date.slice(8)}</span>`;
    }).join("")}</div>
    <small>Brighter days have more first visits · SAST</small>
    <strong>${awards.filter(([ok])=>ok).map(([,title])=>"★ "+title).join(" · ")}</strong>
    <small>Most visits · ${ranking(rows.map(r=>[r.registration||r.callsign||r.id,r.visits]))}</small>
    <small>Airlines by visits · ${ranking([...airlines])}</small></div>`;
}

function discoveryPanel(data,icao) {
  const {enabled,aircraft:rows}=data.discovery;
  const today=stamp(Date.now()).slice(0,10);
  const newToday=rows.filter(r=>stamp(r.first).startsWith(today));
  const types=new Set(newToday.map(r=>r.aircraft_type).filter(Boolean));
  const best=counts(rows,r=>stamp(r.first).slice(0,10))[0];
  const milestone=[1,5,10,25,50,100,250,500,1000].filter(n=>newToday.length>=n).at(-1);
  const rare=rows.filter(r=>locallyRare(data,r));
  const start=Date.parse(today+"T00:00:00+02:00");
  const periods=[["Today",start],["This week",start-((new Date(start+7200000).getUTCDay()+6)%7)*86400000],["This month",Date.parse(today.slice(0,7)+"-01T00:00:00+02:00")]];
  const group=(key,unknown)=>[...new Set(rows.map(r=>key(r)||unknown))].sort().map(k=>`<option value="${esc(k)}">${esc(k)}</option>`).join("");
  return `<details class="discovery"><summary>Automatic spotting · ${esc(icao)} · ${enabled?"On":"Off"} · ${rows.length} aircraft</summary>
    <small>Private · Collects from future reliable scans, even with the card closed. Keeps the 1,000 most recently seen aircraft. Alerts are optional and separate from favourites.</small>
    <button data-discovery-mode="${enabled?"pause":"on"}">${enabled?"Pause collection":"Start collecting"}</button>
    ${enabled?`<details class="rare-settings"><summary>Rare aircraft alerts · ${data.discovery.rare_phone?"On":"Off"}</summary>
      <small>After one baseline scan, notify once per newly collected aircraft of a locally rare type. Pausing turns alerts off.</small>
      <label>Maximum local aircraft per rare type<select data-rare-limit>${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===(data.discovery.rare_limit||1)?"selected":""}>${n}</option>`).join("")}</select></label>
      <label>Companion device<select data-rare-phone><option value="">Off</option>${data.phones.map(d=>`<option value="${esc(d.id)}" ${d.id===data.discovery.rare_phone?"selected":""}>${esc(d.name)}</option>`).join("")}</select></label>
      <button data-rare-save>Apply rare alerts</button></details>`:""}
    ${rows.length?`<div class="ops-totals spot-periods">${periods.map(([label,t])=>`<div><b>${label}</b><strong>${rows.filter(r=>r.first>=t).length} new</strong><small>${rows.filter(r=>r.last>=t && r.visits>1).length} returners</small></div>`).join("")}</div>
      <small>Calendar periods · Monday start · Returners have multiple visits and were seen in the period.</small>
      <div class="discovery-stats"><b>Today · ${newToday.length} new visitors · ${types.size} types</b>
      <small>${milestone?`Daily milestone · ${milestone} new · `:""}${rare.length} locally rare aircraft</small>
      <small>Best day in collection · ${best[0]} · ${best[1]} new</small></div>
      ${spotCalendar(rows,start)}
      <div class="discover-filters">
      <select aria-label="Discovery airline" data-discover="airline"><option value="">All airlines</option>${group(r=>r.airline,"Unknown")}</select>
      <select aria-label="Discovery manufacturer" data-discover="maker"><option value="">All manufacturers</option>${group(r=>manufacturer(r.aircraft_type),"Unidentified")}</select>
      <select aria-label="Discovery type" data-discover="type"><option value="">All types</option>${group(r=>r.aircraft_type,"Unknown")}</select>
      <select aria-label="Discovery highlights" data-discover="highlight"><option value="">All sightings</option><option value="new">New today</option><option value="return">Returning visitors</option><option value="rare">Locally rare</option></select></div>
      <small>Rare means up to ${data.discovery.rare_limit||1} aircraft of this type in retained local radar history. Dates use SAST.</small>
      <div class="discovered"></div>
      <details><summary>Manage collection</summary><small>Clear this airport’s discoveries and stop collection. Personal sightings remain saved.</small>
      <button data-discovery-mode="clear">Clear discoveries at ${esc(icao)}</button></details>`:"<small>New visitors will appear here after enabling collection.</small>"}
    </details>`;
}

function bindDiscovery(dialog,data,request) {
  const panel=dialog.querySelector(".discovery");
  const rows=data.discovery.aircraft;
  for (const b of panel.querySelectorAll("[data-discovery-mode]")) b.onclick=()=>{
    const mode=b.dataset.discoveryMode;
    if (mode!=="clear" || confirm("Clear this airport’s discovery list and stop collection?")) request("discovery",{discovery_mode:mode});
  };
  const apply=panel.querySelector("[data-rare-save]");
  if (apply) apply.onclick=()=>request("discovery",{discovery_mode:"rare",rare_limit:Number(panel.querySelector("[data-rare-limit]").value),phone:panel.querySelector("[data-rare-phone]").value});
  if (!rows.length) return;
  let limit=18;
  const today=stamp(Date.now()).slice(0,10);
  function draw() {
    const value=k=>panel.querySelector(`[data-discover="${k}"]`).value;
    const airline=value("airline"),maker=value("maker"),type=value("type"),highlight=value("highlight");
    const isNew=r=>stamp(r.first).startsWith(today);
    const isRare=r=>locallyRare(data,r);
    const selected=rows.filter(r=>(!airline || (r.airline||"Unknown")===airline) &&
      (!maker || manufacturer(r.aircraft_type)===maker) && (!type || (r.aircraft_type||"Unknown")===type) &&
      (!highlight || (highlight==="new"?isNew(r):highlight==="return"?r.visits>1:isRare(r))));
    panel.querySelector(".discovered").innerHTML=`<small>${selected.length} matching aircraft</small>${selected.slice(0,limit).map(r=>{
      const type=identityCheck(r).type,name=modelName(type)||type||"Unidentified";
      return `<article class="${isNew(r)?"new-visitor":""}">${type?modelPreview(r,illustration(aircraftIcon(type)[0],type,name),true):""}
        <b>${esc(visitLabel(r))}</b><small>${esc(name)} · ${esc(r.airline||"Unknown airline")}</small>
        ${confidence(r)}<small>First seen ${stamp(r.first).slice(0,16)} SAST</small>
        <small>${r.visits} visit${r.visits===1?"":"s"} · ${stamp(r.last).slice(5,16)}</small>
        <strong>${[isNew(r)&&"New today",r.visits>1&&"Returning",isRare(r)&&"Locally rare"].filter(Boolean).join(" · ")}</strong></article>`;
    }).join("")}${selected.length>limit?'<button data-more-discoveries>Show more discoveries</button>':""}`;
    const more=panel.querySelector("[data-more-discoveries]");
    if (more) more.onclick=()=>{limit+=18;draw();};
  }
  panel.onchange=()=>{limit=18;draw();};
  draw();
}

function records(rows) {
  const days=new Map(), first=new Map();
  for (const v of rows) {
    const key=stamp(v.first).slice(0,10);
    if (!days.has(key)) days.set(key,new Set());
    days.get(key).add(v.id);
    if (!first.has(v.id) || first.get(v.id)>key) first.set(v.id,key);
  }
  const today=stamp(Date.now()).slice(0,10);
  const count=days.get(today)?.size||0;
  const best=[...days].sort((a,b)=>b[1].size-a[1].size)[0];
  const fresh=[...first.values()].filter(day=>day===today).length;
  const badge=count>=10?"Double digits":count>=5?"Five aircraft":fresh?"New discovery":count?"First spot":"Awaiting a sighting";
  return `<div class="daily-records"><b>Today · ${badge}</b>
    <small>${count} distinct aircraft · ${fresh} first sightings · SAST</small>
    <small>Personal best · ${best[1].size} on ${best[0]} · Retained logbook</small></div>`;
}

function logbook(rows,local,icao) {
  const ports=counts(rows,v=>v.icao);
  const planes=counts(rows,v=>v.id);
  const totals=ports.map(([id,n])=>esc(id)+" · "+n).join("  /  ");
  const top=planes.slice(0,5).map(([id,n])=>esc(visitLabel(rows.find(v=>v.id===id)))+" × "+n).join(" · ");
  const first=Math.min(...rows.map(v=>v.first));
  return `<section class="logbook"><b>Spotting logbook</b>
    <small>Configured airports · A visit ends after 30 minutes without a sighting. Up to 100 visits per favourite, stored locally. SAST.</small>
    ${rows.length?`${records(rows)}<div class="log-totals"><span><b>${rows.length}</b>Visits</span><span><b>${planes.length}</b>Aircraft</span><span><b>${ports.length}</b>Airports</span></div>
      <small class="milestone">${planes.length} unique aircraft · ${planes.filter(([,n])=>n>1).length} returning · ${counts(rows.filter(v=>v.aircraft_type),v=>v.aircraft_type).length} types<br>
        Next milestone · ${[5,10,25,50,100,250,500,1000].find(n=>n>planes.length) || (Math.floor(planes.length/1000)+1)*1000} aircraft</small>
      <small>First · ${stamp(first)}<br>Latest · ${stamp(rows[0].last)}</small>
      <small>Visits by airport · ${totals}</small><small>Most seen · ${top}</small>
      <button type="button" data-export>Export CSV</button>
      ${gallery(rows,local,icao)}${collection(rows)}`:
      "<small>New sightings of favourites will appear here from the next radar update. Alerts can stay off.</small>"}
    </section>`;
}

function exportLog(rows) {
  // Quote fields and neutralise spreadsheet formulas even for feed-supplied labels.
  const field=value=>{
    const raw=String(value??"");
    return '"'+(/^\s*[=+@-]|^[\t\r\n]/.test(raw)?"'":"")+raw.replaceAll('"','""')+'"';
  };
  const records=[["Airport","Aircraft ID","Registration","Callsign","Flight","Type","First SAST","Last SAST","Favourites"],
    ...rows.map(v=>[v.icao,v.id,v.registration,v.callsign,v.booking_code,v.aircraft_type,stamp(v.first),stamp(v.last),v.matched])];
  const csv=records.map(row=>row.map(field).join(",")).join("\r\n");
  const link=document.createElement("a");
  link.download="airport-sightings.csv";
  link.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

// The server returns only the signed-in user's list and readable archives.
// Phone selection is explicit and independent of single-flight alerts.
export function openFavourites(card,plane,openHistory,gallery=false) {
  const dialog=document.createElement("dialog");
  dialog.className="alerts library-dialog favourites";
  const heading=gallery?"Spotting gallery":"Favourite aircraft";
  if (gallery) dialog.classList.add("gallery-only");
  dialog.setAttribute("aria-label",heading);
  dialog.innerHTML=`<div class="alert-top"><strong>★ ${heading}</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body">
      <form>${plane?`<small class="verify">Check identifiers · Registration ${esc(plane.registration || "unknown")} · Callsign ${esc(plane.callsign || "unknown")}
        ${plane.registration && /^Z[STU][A-Z]{3}$/.test(normal(plane.callsign)) && normal(plane.registration)!==normal(plane.callsign)?" · Identifiers differ. Verify the registration before logging.":""}</small>`:""}
      <label>Save by<select name="kind"><option value="registration">Registration</option>
        <option value="flight">Flight number or callsign</option></select></label>
        <input name="value" aria-label="Registration or flight" placeholder="ZS-ABC or SA327" required minlength="2" maxlength="16">
        <textarea name="note" maxlength="280" rows="2" aria-label="Private note" placeholder="Private note · optional"></textarea>
        ${plane?.record && !card.preview?`<label class="save-visit"><input type="checkbox" name="sighting"> Add this retained sighting to my logbook · ${stamp(plane.record.start)} SAST</label>`:""}
        <label>Notify on sighting<select name="phone"><option value="">Off</option></select></label>
        <small>Alerts use your configured airports, even with the dashboard closed. Quick view only highlights matches. Alerts reset after 30 minutes without a sighting.</small>
        <button type="submit" disabled>Save favourite</button>
        <div class="manual-spot" hidden>
          <button type="button" data-once>Spotted once</button>
          <small>Log this retained visit only. No favourite, future tracking or alerts.</small>
        </div>
        <small class="duplicate amber" aria-live="polite"></small>
      </form>
      ${card.preview?"":`<details class="type-alert"><summary>First-time type alerts · ${esc(card.icao)}</summary>
        <small>Starts with retained aircraft types, or the first reliable scan if empty. One notification per new type while enabled. Turning off clears this list.</small>
        <label>Notify on new type<select disabled data-type-phone></select></label><button disabled data-set-type>Apply alerts</button>
      </details>`}
      <small role="status">Loading your favourites…</small>
      <div class="autolog"></div><div class="spotter"></div><div class="saved"></div>
    </div>`;
  const form=dialog.querySelector("form"), input=form.elements.value;
  const {kind,phone,note}=form.elements;
  input.disabled=note.disabled=kind.disabled=true;
  const save=form.querySelector("button"), status=dialog.querySelector("[role=status]");
  const list=dialog.querySelector(".saved");
  const command={type:"ha_airport_traffic_za/watches",icao:card.preview?.source || card.icao,view:card.icao};
  let items=[],selection,busy=false;
  const once=form.querySelector(".manual-spot");
  const duplicate=form.querySelector(".duplicate");
  function refreshSpot() {
    const record=plane?.record;
    const valid=record && !card.preview && input.value && normal(input.value)===normal(kind.value==="registration"?plane.registration:flight(plane));
    const exists=valid && items.some(i=>i.visits?.some(v=>v.icao===card.icao && (v.track===record.key ||
      (normal(v.id)===normal(plane.id) && v.first<=record.end && v.last>=record.start))));
    once.hidden=!valid;
    once.querySelector("button").disabled=!!exists || busy;
    duplicate.textContent=exists?"Already in your logbook · Overlapping reports count once.":"";
  }
  function fill() {
    input.value=kind.value==="registration" ? plane?.registration || "" : flight(plane);
  }
  if (plane) kind.value=plane.registration?"registration":"flight";
  function loadSaved() {
    refreshSpot();
    const match=items.find(i=>!i.manual && i.kind===kind.value && normal(i.value)===normal(input.value));
    const check=form.elements.sighting;
    if (check) {
      check.disabled=!plane || !input.value || normal(input.value)!==normal(kind.value==="registration"?plane.registration:flight(plane));
      if (check.disabled) check.checked=false;
    }
    phone.value=match?.phone || "";
    note.value=match?.note || "";
    if (once && plane?.record) once.querySelector("button").title="Save this visit only for "+input.value;
  }
  kind.onchange=()=>{if(plane) fill();loadSaved();};
  input.oninput=loadSaved;
  fill();
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{
    if (!dialog.isConnected) return;
    dialog.remove();
    card.render();
    if (selection) openHistory(card,"flight-history",selection);
    else card.shadowRoot.querySelector(gallery?'[data-action="spotting"]':'[data-action="favourites"]')?.focus({preventScroll:true});
  });
  async function request(action,fields={}) {
    if (busy) return;
    save.disabled=busy=true;
    try {
      const data=await card._hass.callWS({...command,action,...fields});
      if (!dialog.isConnected || !Array.isArray(data.favourites)) throw Error();
      card.watchToken=null;
      items=data.favourites;
      card.stars=items.filter(item=>!item.manual);
      if (data.discovery && !card.preview) {
        data.discovery.aircraft=data.discovery.aircraft.map(r=>archiveIdentity(card,r));
        const host=dialog.querySelector(".autolog");
        const open=host.querySelector("details")?.open;
        const filters=[...host.querySelectorAll("[data-discover]")].map(el=>el.value);
        const top=dialog.querySelector(".library-body").scrollTop;
        host.innerHTML=discoveryPanel(data,card.icao);
        host.querySelector("details").open=gallery || open || action==="discovery";
        host.querySelectorAll("[data-discover]").forEach((el,i)=>{
          if (filters[i] && [...el.options].some(o=>o.value===filters[i])) el.value=filters[i];
        });
        bindDiscovery(dialog,data,request);
        if (gallery) dialog.querySelector(".library-body").scrollTop=top;
      }
      const rows=logRows(items).map(r=>archiveIdentity(card,r));
      const spotter=dialog.querySelector(".spotter");
      spotter.innerHTML=logbook(rows,card.preview?null:data.local_types,card.icao);
      bindCollection(spotter,rows,card.icao);
      spotter.onclick=async e=>{
        const button=e.target.closest("[data-visit]");
        if (!button || busy) return;
        const key=button.dataset.visit;
        save.disabled=busy=true;
        try {
          const {track}=await card._hass.callWS({type:"ha_airport_traffic_za/history",
            icao:card.icao,source:command.icao,track:key});
          if (!dialog.open) return;
          if (track?.key!==key || !track.points?.length) throw Error();
          selection={track};
          dialog.close();
        } catch { button.textContent="Track expired or unavailable"; }
        finally {save.disabled=busy=false;}
      };
      const download=spotter.querySelector("[data-export]");
      if(download) download.onclick=()=>exportLog(rows);
      phone.innerHTML='<option value="">Off</option>'+data.phones.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
      const typePhone=dialog.querySelector("[data-type-phone]");
      if (typePhone && Object.hasOwn(data,"type_phone")) {
        const apply=dialog.querySelector("[data-set-type]");
        typePhone.innerHTML=phone.innerHTML;
        typePhone.value=data.type_phone || "";
        typePhone.disabled=apply.disabled=false;
        apply.onclick=()=>request("type_alert",{phone:typePhone.value});
      }
      if (action==="save_favourite") {input.value="";plane=null;form.querySelector(".verify")?.remove();form.querySelector(".save-visit")?.remove();}
      loadSaved();
      input.disabled=note.disabled=kind.disabled=false;
      status.textContent=action==="discovery"?(data.discovery.enabled?"Automatic spotting enabled":"Automatic spotting off"):action==="type_alert"?(data.type_phone?"First-time type alerts enabled":"Type alerts off"):fields.manual?(action==="remove_favourite"?"Manual sightings removed":"Sighting logged · No alerts or automatic tracking"):action==="favourites"?"Up to 10 recent tracks per favourite · SAST":action==="remove_favourite"?"Favourite removed":fields.sighting?"Favourite saved · Sighting added to logbook":"Favourite saved";
      if (gallery) status.textContent=data.discovery?`${card.icao} · Private collection · ${data.discovery.enabled?"Collecting":"Off"} · Rare alerts ${data.discovery.rare_phone?"on":"off"}`:"Collection unavailable at this airport";
      list.innerHTML=items.map((item,i)=>{
        const device=data.phones.find(d=>d.id===item.phone);
        const sightings=item.sightings || [];
        const visits=item.visits || [];
        const places=counts(visits,v=>v.icao).map(([id,n])=>esc(id)+" × "+n).join(" · ");
        const sighting=s=>`${esc(s.icao)} · ${esc(s.name)} · ${new Date(s.time+7200000).toISOString().slice(0,10)} ${clock(s.time)}`;
        return `<section class="star-item">${modelPreview(visits[0]||sightings[0])}
          <b>${esc(item.value)}</b> · ${item.manual?"Manual sightings":item.kind==="flight"?"Flight":"Registration"}
          ${item.note?`<small class="private-note">${esc(item.note)}</small>`:""}
          <small>${item.phone?"Notify · "+esc(device?.name || "Phone unavailable"):"Alerts off"}</small>
          ${item.manual?"":`<small>${sightings.length?"Last seen · "+sighting(sightings[0]):"No retained sightings"}</small>`}
          ${visits.length?`<small class="log-visit">${visits.length} visit${visits.length===1?"":"s"} · ${places}<br>First · ${stamp(visits.at(-1).first)}<br>Latest · ${stamp(visits[0].last)}</small>`:""}
          ${item.manual?"":`<button data-edit="${i}">Edit</button>`}<button data-delete="${i}">${visits.length?"Remove & clear visits":"Remove"}</button>
          ${sightings.length?`<details><summary>Recent sightings</summary>${sightings.map((s,j)=>
            s.icao===card.icao?`<button data-sighting="${i}" data-index="${j}">${sighting(s)} ›</button>`:`<small>${sighting(s)}</small>`).join("")}</details>`:""}
        </section>`;
      }).join("") || "<small>No favourites yet.</small>";
    } catch (e) {status.textContent=e?.message || "Favourites unavailable. Please retry.";}
    finally {busy=false;save.disabled=input.disabled;refreshSpot();}
  }
  once.querySelector("button").onclick=()=>{
    if (!plane?.record || once.hidden || busy) return;
    request("save_favourite",{manual:true,sighting:plane.record.key,kind:kind.value,value:input.value,
      ...(note.value.trim()?{note:note.value.trim()}:{}),phone:""});
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const sighting=form.elements.sighting?.checked && !form.elements.sighting.disabled && plane?.record?.key;
    request("save_favourite",{...(sighting?{sighting}:{}),value:input.value,kind:kind.value,phone:phone.value,note:note.value.trim()});
  };
  list.onclick=e=>{
    const d=e.target.closest("button")?.dataset;
    if (!d || busy) return;
    if (d.edit!=null) {
      const item=items[d.edit];
      form.querySelector(".save-visit")?.remove();
      form.querySelector(".verify")?.remove();plane=null;refreshSpot();
      kind.value=item.kind;input.value=item.value;phone.value=item.phone || "";note.value=item.note || "";
      dialog.scrollTop=0;dialog.querySelector(".library-body").scrollTop=0;note.focus();
    } else if (d.delete!=null) {
      const {kind,value}=items[d.delete];
      if (items[d.delete].visits?.length && !e.target.closest("button").hasAttribute("data-confirm")) {
        const button=e.target.closest("button");
        button.dataset.confirm="true";
        button.textContent=items[d.delete].manual?"Confirm removal of manual sightings":"Confirm removal of favourite and visits";
        return;
      }
      request("remove_favourite",{kind,value,...(items[d.delete].manual?{manual:true}:{})});
    } else if (d.sighting!=null) {
      const item=items[d.sighting];
      selection={label:item.value,keys:[item.sightings[d.index].key]};
      dialog.close();
    }
  };
  card.shadowRoot.append(dialog);
  dialog.showModal();
  if (gallery) dialog.addEventListener("reports",()=>{
    if (dialog.open && !busy && !dialog.querySelector(".rare-settings[open],.discovery details[open],select:focus"))
      request("favourites");
  });
  request("favourites");
  // Offer the same one-off action on live aircraft only when that exact report
  // is in this airport's archive. A late response must not retarget the form.
  if (plane?.id && !plane.record && !card.preview && !plane.uncertain && plane.observed) {
    const selected=plane;
    Promise.resolve().then(()=>card._hass.callWS({type:"ha_airport_traffic_za/history",
      icao:card.icao,source:card.icao,follow:plane.id})).then(({track})=>{
      if (!dialog.open || plane!==selected || track?.id!==selected.id ||
          !track.key || !track.points?.some(point=>!point.uncertain &&
            Math.abs(point.time-Date.parse(selected.observed))<=1 &&
            point.x===selected.east_km && point.y===selected.north_km)) return;
      if (selected.registration && normal(track.registration)!==normal(selected.registration)) return;
      plane={...selected,record:{key:track.key,start:track.points[0].time,end:track.points.at(-1).time}};
      refreshSpot();
    }).catch(()=>{ /* The standard favourite action works without history. */ });
  }
}

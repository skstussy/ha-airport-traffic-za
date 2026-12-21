import { esc } from "./ui.js";
import { readingWarning } from "./tracking.js";

const key=card=>JSON.stringify(["airport-type-overrides",card._hass.user?.id]);
const normal=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
function overrides(card) {
  const owner=key(card);
  if (card.typesOwner!==owner) {
    card.typesOwner=owner;
    card.types=new Map();
    try {
      const saved=JSON.parse(localStorage.getItem(owner));
      if (Array.isArray(saved)) for (const [reg,type] of saved.slice(-200))
        if (typeof type==="string" && /^[A-Z0-9]{2,4}$/.test(type)) card.types.set(reg,type);
    } catch {}
  }
  return card.types;
}

// Carry a conflicting reading across this visit, including preview airports
// with no persistent history. Overrides never change HA data or route matches.
export function identify(card,planes) {
  const saved=overrides(card);
  const now=Date.now(),visits=card.idVisits??=new Map();
  for (const [k,v] of visits) if (now-v.time>1800000) visits.delete(k);
  return planes.map(raw=>{
    const reg=normal(raw.registration),time=Date.parse(raw.observed);
    const id=JSON.stringify([card.icao,raw.id,reg,raw.callsign]);
    const prior=visits.get(id);
    const type=saved.get(reg);
    const p=type?{...raw,reportedType:raw.aircraft_type,aircraft_type:type,corrected:true}:raw;
    const changed=!type && prior?.type && raw.aircraft_type && prior.type!==raw.aircraft_type;
    const warning=readingWarning(p) || (changed?"Aircraft type changed during visit":prior?.override===type?prior?.warning:null);
    if (Number.isFinite(time) && (!prior || time>=prior.time))
      visits.set(id,{time,override:type,type:raw.aircraft_type||prior?.type,warning});
    return warning?{...p,visitWarning:warning}:p;
  });
}

export function archiveIdentity(card,row) {
  const type=overrides(card).get(normal(row.registration));
  return type?{...row,aircraft_type:type,type,corrected:true}:row;
}

export function applyArchiveTypes(card,points,registration,context) {
  const saved=overrides(card);
  let warning;
  for (const p of points) {
    if (context) p.identity_context=context;
    p.registration ||= registration;
    const type=saved.get(normal(p.registration||registration));
    if (type) {
      if (!p.corrected || p.type!==type) {
        delete p.visitWarning;
        delete p.warning;
      }
      p.reportedType??=p.type;
      p.type=type;
      p.corrected=true;
    }
    warning=readingWarning(p)||warning;
    if (warning) p.visitWarning=warning;
  }
}

export function editType(card,id) {
  const p=card.planes.find(p=>p.id===id);
  const reg=normal(p?.registration);
  if (!reg) return;
  const dialog=document.createElement("dialog");
  dialog.className="alerts edit-type";
  dialog.setAttribute("aria-label","Local aircraft type");
  dialog.innerHTML=`<div class="alert-top"><strong>${esc(p.registration)} · Local aircraft type</strong><button class="dismiss" aria-label="Close">×</button></div>
    <form class="clips-body"><small>Reported type · ${esc((p.corrected?p.reportedType:p.aircraft_type)||"Unknown")}. Applies to this registration in this browser only. Original observations stay in Home Assistant.</small>
      <label>ICAO type code<input maxlength="4" required pattern="[a-zA-Z0-9]{2,4}" placeholder="B738"></label>
      <small role="status"></small><div class="clip-filters"><button class="watch">Use locally</button>
      <button type="button" class="undo">Use reported type</button></div></form>`;
  const input=dialog.querySelector("input");
  input.value=overrides(card).get(reg)||"";
  const owner=key(card);
  const apply=value=>{
    if (owner!==key(card)) return;
    const values=new Map(overrides(card));
    values.delete(reg);
    if (value) values.set(reg,value.toUpperCase());
    if (values.size>200) values.delete(values.keys().next().value);
    try {localStorage.setItem(owner,JSON.stringify([...values]));}
    catch {dialog.querySelector("[role=status]").textContent="Browser storage unavailable";return;}
    card.types=values;
    card.planes=identify(card,card.data.aircraft);
    dialog.close();
  };
  dialog.querySelector("form").onsubmit=e=>{e.preventDefault();apply(input.value);};
  dialog.querySelector(".undo").onclick=()=>apply("");
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();card.render();};
  card.shadowRoot.append(dialog);
  dialog.showModal();
}

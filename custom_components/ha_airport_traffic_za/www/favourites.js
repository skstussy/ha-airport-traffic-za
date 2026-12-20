import {clock, esc} from "./ui.js";

const normal = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g,"");
const flight = p => p?.booking_code || p?.flight_number || (p?.callsign!==p?.id && p?.callsign) || "";

export function favourite(card,p) {
  return card.stars?.some(item => {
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
function logRows(items) {
  const rows=[], last=new Map();
  const visits=items.flatMap(item=>(item.visits || []).map(v=>({...v,matched:item.value})));
  for (const v of visits.sort((a,b)=>a.first-b.first)) {
    const key=v.icao+"/"+v.id, old=last.get(key);
    if (old && v.first-old.last<1800000) {
      old.last=Math.max(old.last,v.last);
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

function logbook(rows) {
  const ports=counts(rows,v=>v.icao);
  const planes=counts(rows,v=>v.id);
  const totals=ports.map(([id,n])=>esc(id)+" · "+n).join("  /  ");
  const top=planes.slice(0,5).map(([id,n])=>esc(visitLabel(rows.find(v=>v.id===id)))+" × "+n).join(" · ");
  const first=Math.min(...rows.map(v=>v.first));
  return `<section class="logbook"><b>Spotting logbook</b>
    <small>Configured airports · A visit ends after 30 minutes without a sighting. Up to 100 visits per favourite, stored locally. SAST.</small>
    ${rows.length?`<div class="log-totals"><span><b>${rows.length}</b>Visits</span><span><b>${planes.length}</b>Aircraft</span><span><b>${ports.length}</b>Airports</span></div>
      <small>First · ${stamp(first)}<br>Latest · ${stamp(rows[0].last)}</small>
      <small>Visits by airport · ${totals}</small><small>Most seen · ${top}</small>
      <button type="button" data-export>Export CSV</button>
      <details><summary>Recent visits</summary>${rows.slice(0,25).map(v=>`<small><b>${esc(visitLabel(v))} · ${esc(v.icao)}</b> ${esc(v.callsign || "")} · ${stamp(v.last)}</small>`).join("")}</details>`:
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
export function openFavourites(card,plane,openHistory) {
  const dialog=document.createElement("dialog");
  dialog.className="alerts library-dialog favourites";
  dialog.setAttribute("aria-label","Favourite aircraft");
  dialog.innerHTML=`<div class="alert-top"><strong>★ Favourite aircraft</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body">
      <form><label>Save by<select name="kind"><option value="registration">Registration</option>
        <option value="flight">Flight number or callsign</option></select></label>
        <input name="value" aria-label="Registration or flight" placeholder="ZS-ABC or SA327" required minlength="2" maxlength="16">
        <label>Notify on sighting<select name="phone"><option value="">Off</option></select></label>
        <small>Alerts use your configured airports, even with the dashboard closed. Quick view only highlights matches. Alerts reset after 30 minutes without a sighting.</small>
        <button type="submit" disabled>Save favourite</button>
      </form>
      <small role="status">Loading your favourites…</small>
      <div class="spotter"></div><div class="saved"></div>
    </div>`;
  const form=dialog.querySelector("form"), input=form.elements.value;
  const {kind,phone}=form.elements;
  const save=form.querySelector("button"), status=dialog.querySelector("[role=status]");
  const list=dialog.querySelector(".saved");
  const command={type:"ha_airport_traffic_za/watches",icao:card.preview?.source || card.icao,view:card.icao};
  let items=[],selection,busy=false;
  function fill() {
    input.value=kind.value==="registration" ? plane?.registration || "" : flight(plane);
  }
  if (plane) kind.value=plane.registration?"registration":"flight";
  kind.onchange=()=>{if(plane) fill();phone.value="";};
  fill();
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{
    if (!dialog.isConnected) return;
    dialog.remove();
    card.render();
    if (selection) openHistory(card,"flight-history",selection);
    else card.shadowRoot.querySelector('[data-action="favourites"]')?.focus({preventScroll:true});
  });
  async function request(action,fields={}) {
    if (busy) return;
    save.disabled=busy=true;
    try {
      const data=await card._hass.callWS({...command,action,...fields});
      if (!dialog.isConnected || !Array.isArray(data.favourites)) throw Error();
      card.watchToken=null;
      items=card.stars=data.favourites;
      const rows=logRows(items);
      const spotter=dialog.querySelector(".spotter");
      spotter.innerHTML=logbook(rows);
      const download=spotter.querySelector("[data-export]");
      if(download) download.onclick=()=>exportLog(rows);
      phone.innerHTML='<option value="">Off</option>'+data.phones.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
      if (action==="save_favourite") {input.value="";plane=null;}
      const match=items.find(i=>i.kind===kind.value && normal(i.value)===normal(input.value));
      phone.value=match?.phone || "";
      status.textContent=action==="favourites"?"Up to 10 recent tracks per favourite · SAST":action==="remove_favourite"?"Favourite removed":"Favourite saved";
      list.innerHTML=items.map((item,i)=>{
        const device=data.phones.find(d=>d.id===item.phone);
        const sightings=item.sightings || [];
        const visits=item.visits || [];
        const places=counts(visits,v=>v.icao).map(([id,n])=>esc(id)+" × "+n).join(" · ");
        const sighting=s=>`${esc(s.icao)} · ${esc(s.name)} · ${new Date(s.time+7200000).toISOString().slice(0,10)} ${clock(s.time)}`;
        return `<section class="star-item">
          <b>${esc(item.value)}</b> · ${item.kind==="flight"?"Flight":"Registration"}
          <small>${item.phone?"Notify · "+esc(device?.name || "Phone unavailable"):"Alerts off"}</small>
          <small>${sightings.length?"Last seen · "+sighting(sightings[0]):"No retained sightings"}</small>
          ${visits.length?`<small class="log-visit">${visits.length} visit${visits.length===1?"":"s"} · ${places}<br>First · ${stamp(visits.at(-1).first)}<br>Latest · ${stamp(visits[0].last)}</small>`:""}
          <button data-edit="${i}">Edit</button><button data-delete="${i}">${visits.length?"Remove & clear visits":"Remove"}</button>
          ${sightings.length?`<details><summary>Recent sightings</summary>${sightings.map((s,j)=>
            s.icao===card.icao?`<button data-sighting="${i}" data-index="${j}">${sighting(s)} ›</button>`:`<small>${sighting(s)}</small>`).join("")}</details>`:""}
        </section>`;
      }).join("") || "<small>No favourites yet.</small>";
    } catch (e) {status.textContent=e?.message || "Favourites unavailable. Please retry.";}
    finally {save.disabled=busy=false;}
  }
  form.onsubmit=e=>{
    e.preventDefault();
    request("save_favourite",{value:input.value,kind:kind.value,phone:phone.value});
  };
  list.onclick=e=>{
    const d=e.target.closest("button")?.dataset;
    if (!d || busy) return;
    if (d.edit!=null) {
      const item=items[d.edit];
      kind.value=item.kind;input.value=item.value;phone.value=item.phone || "";
      dialog.scrollTop=0;phone.focus();
    } else if (d.delete!=null) {
      const {kind,value}=items[d.delete];
      if (items[d.delete].visits?.length && !e.target.closest("button").hasAttribute("data-confirm")) {
        const button=e.target.closest("button");
        button.dataset.confirm="true";
        button.textContent="Confirm removal of favourite and visits";
        return;
      }
      request("remove_favourite",{kind,value});
    } else if (d.sighting!=null) {
      const item=items[d.sighting];
      selection={label:item.value,keys:[item.sightings[d.index].key]};
      dialog.close();
    }
  };
  card.shadowRoot.append(dialog);
  dialog.showModal();
  request("favourites");
}

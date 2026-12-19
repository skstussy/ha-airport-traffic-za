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
      <div class="saved"></div>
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
      phone.innerHTML='<option value="">Off</option>'+data.phones.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
      if (action==="save_favourite") {input.value="";plane=null;}
      const match=items.find(i=>i.kind===kind.value && normal(i.value)===normal(input.value));
      phone.value=match?.phone || "";
      status.textContent=action==="favourites"?"Up to 10 recent tracks per favourite · SAST":action==="remove_favourite"?"Favourite removed":"Favourite saved";
      list.innerHTML=items.map((item,i)=>{
        const device=data.phones.find(d=>d.id===item.phone);
        const sightings=item.sightings || [];
        const sighting=s=>`${esc(s.icao)} · ${esc(s.name)} · ${new Date(s.time+7200000).toISOString().slice(0,10)} ${clock(s.time)}`;
        return `<section class="star-item">
          <b>${esc(item.value)}</b> · ${item.kind==="flight"?"Flight":"Registration"}
          <small>${item.phone?"Notify · "+esc(device?.name || "Phone unavailable"):"Alerts off"}</small>
          <small>${sightings.length?"Last seen · "+sighting(sightings[0]):"No retained sightings"}</small>
          <button data-edit="${i}">Edit</button><button data-delete="${i}">Remove</button>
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

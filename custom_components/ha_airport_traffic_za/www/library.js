// Airport preferences stay in this browser. Flight history is fetched only on request.
import { airports, chooseAirport, provinces } from "./airports.js";
import { clock, esc, icon } from "./ui.js";
import { showHistory } from "./follow.js";

const key = card => "airport-favourites-v1:" + (card._hass.user?.id || "local");
function favourites(card) {
  if (card.pinKey !== key(card)) {
    card.pinKey = key(card);
    card.pins = new Set();
    try {
      const values = JSON.parse(localStorage.getItem(card.pinKey));
      if (Array.isArray(values)) card.pins = new Set(values.filter(k => Object.hasOwn(airports,k)));
    } catch { /* Keep in memory if storage is disabled. */ }
  }
  return card.pins;
}

export function toolbar(card) {
  const pins = [...favourites(card)].map(code =>
    `<button data-airport="${code}" aria-pressed="${code === card.icao}" title="${esc(airports[code][1])}">★ ${airports[code][0]}</button>`
  ).join("");
  return `<div class="library">
    <button data-action="find-airport" title="Search and pin airports">☆ Airports</button>
    ${pins}
    <button data-action="flight-history">${icon("clock",15)} Flight history</button>
  </div>`;
}

const normal = v => v.toLowerCase().replace(/[^a-z0-9]/g,"");
export function openLibrary(card, action) {
  const search = action === "find-airport";
  const title = search ? "Search airports" : "Flight history · " + card.icao;
  const dialog = document.createElement("dialog");
  dialog.className = "alerts library-dialog";
  dialog.setAttribute("aria-label",title);
  dialog.innerHTML = `<div class="alert-top"><strong>${esc(title)}</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body"><input type="search" autofocus aria-label="${esc(title)}"
      placeholder="${search ? "City, airport, province or code" : "Callsign, registration or type"}">
      <small>${search ? "Tap a star to pin an airport in this browser." :
        "Last 2 hours · SAST · " + (card.preview ? "Quick view reports only" : "Observed radar reports")}</small>
      <div class="library-results"></div><small role="status"></small></div>`;
  card.shadowRoot.append(dialog);
  const list = dialog.querySelector(".library-results");
  const status = dialog.querySelector("[role=status]");
  const field = dialog.querySelector("input");
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  let selected, tracks, pending = false;
  dialog.addEventListener("close", () => {
    if (!dialog.isConnected) return;
    dialog.remove();
    if (selected?.code) chooseAirport(card, selected.code);
    else if (selected?.points && card.data) showHistory(card,selected);
    else card.render();
    card.shadowRoot.querySelector(`[data-action="${action}"]`)?.focus({preventScroll:true});
    if (selected?.points) {
      const scope=card.shadowRoot.querySelector(".scope");
      const timeline=card.shadowRoot.querySelector(".timeline");
      // Leave space for the pinned Home Assistant header above the route.
      if (scope && timeline && timeline.getBoundingClientRect().bottom-scope.getBoundingClientRect().top <= innerHeight-64)
        scope.scrollIntoView({block:"start"});
      else timeline?.scrollIntoView({block:"end"});
    }
  });
  const command = {type:"ha_airport_traffic_za/history", icao:card.icao,
    source:card.preview?.source || card.icao};
  const pins = favourites(card);
  const pinLabel = code => (pins.has(code) ? "Unpin " : "Pin ") + airports[code][0];
  function draw() {
    const term = normal(field.value);
    if (search) {
      list.innerHTML = Object.entries(provinces).map(([province, group]) => {
        const rows = Object.entries(group).filter(([code,[iata,name]]) => {
          const suffix = ["FACT","FAOR","FALE","FALA","FABL","FAPE","FAKN","FAPP"].includes(code) ? " International" : "";
          return [province,code,iata,name+suffix].some(value => normal(value).includes(term));
        }).map(([code,[iata,name]]) => `<div class="airport-choice">
          <button data-code="${code}"><b>${iata}</b> · ${esc(name)}<small>${code}${code === card.icao ? " · Current" : ""}</small></button>
          <button data-pin="${code}" aria-label="${pinLabel(code)}" aria-pressed="${pins.has(code)}">${pins.has(code) ? "★" : "☆"}</button>
        </div>`).join("");
        return rows ? `<strong>${province}</strong>${rows}` : "";
      }).join("");
    } else {
      if (!tracks || pending) return;
      // Keep the button under the pointer stable when a new radar report arrives.
      const existing=new Map([...list.children].map(b=>[b.dataset.record,b]));
      for (const t of tracks) {
        if (!normal([t.name,t.registration,t.type].join(" ")).includes(term)) continue;
        let button=existing.get(t.key);
        if (!button) {
          button=document.createElement("button");
          button.className="record";
          button.dataset.record=t.key;
          list.append(button);
        }
        existing.delete(t.key);
        button.disabled=!!t.expired;
        const html=`<span><b>${esc(t.name)}</b><small>${esc([t.type,t.registration].filter(Boolean).join(" · "))}</small></span>
          <span>${clock(t.start,true)}${t.count > 1 ? " – " + clock(t.end,true) : ""}
          <small>${t.expired?"Expired":t.count > 1 ? "Replay · " + t.count + " reports" : "View · 1 report"}</small></span>`;
        if (html!==button.innerHTML) button.innerHTML=html;
      }
      for (const button of existing.values()) button.remove();
    }
    status.textContent = list.children.length ? "" : !search && !tracks.length ?
      "No recorded aircraft yet. History builds with radar updates." : "No matches";
  }
  field.oninput = draw;
  list.onclick = async e => {
    const button = e.target.closest("button");
    if (!button || pending) return;
    const {code,pin,record} = button.dataset;
    if (pin) {
      if (pins.has(pin)) pins.delete(pin);
      else pins.add(pin);
      button.setAttribute("aria-label",pinLabel(pin));
      button.setAttribute("aria-pressed",String(pins.has(pin)));
      button.textContent = pins.has(pin) ? "★" : "☆";
      try { localStorage.setItem(card.pinKey,JSON.stringify([...pins])); }
      catch { status.textContent = "Favourites available until this card closes."; }
    } else if (code) {
      if (code !== card.icao) selected = {code};
      dialog.close();
    } else if (record) {
      pending = true;
      status.textContent = "Loading positions…";
      try {
        const {track} = await card._hass.callWS({...command,track:record});
        if (!dialog.open) return;
        if (!track?.points?.length || track.key !== record) throw Error();
        selected = track;
        dialog.close();
      } catch { status.textContent = "Track unavailable or expired. Reopen history to refresh."; }
      finally { pending = false; }
    }
  };
  dialog.showModal();
  if (search) draw();
  else {
    status.textContent = "Loading history…";
    if (!card.data || !card._hass.callWS) {
      status.textContent = "Waiting for radar data. Reopen history after the first report.";
      return;
    }
    let sequence = 0;
    async function refresh() {
      const token = ++sequence;
      try {
        const result = await card._hass.callWS(command);
        if (!dialog.isConnected || !dialog.open || token !== sequence || pending) return;
        const scroll = list.scrollTop;
        const active = card.shadowRoot.activeElement?.dataset.record;
        // Preserve the open list order. The next opening sorts by newest again.
        const fresh=new Map((result.tracks || []).map(t=>[t.key,t]));
        tracks=(tracks || []).map(t=>{
          const updated=fresh.get(t.key);
          fresh.delete(t.key);
          return updated || {...t,expired:true};
        });
        tracks.push(...fresh.values());
        draw();
        list.scrollTop = scroll;
        if (active) {
          const row = [...list.children].find(el=>el.dataset.record===active);
          (row || field).focus({preventScroll:true});
        }
      } catch {
        if (token===sequence) status.textContent = "History unavailable. Check your connection and reopen.";
      }
    }
    dialog.addEventListener("reports", refresh);
    refresh();
  }
}

// Airport preferences stay in this browser. Flight history is fetched only on request.
import { airports, chooseAirport, provinces } from "./airports.js";
import { clock, esc, icon, num } from "./ui.js";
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
    <button data-action="activity">Activity</button>
    <button data-action="flight-history">${icon("clock",15)} Flight history</button>
  </div>`;
}

const normal = v => v.toLowerCase().replace(/[^a-z0-9]/g,"");
export function openLibrary(card, action) {
  if (action==="activity") return openActivity(card);
  const search = action === "find-airport";
  const title = search ? "Search airports" : "Flight history · " + card.icao;
  const dialog = document.createElement("dialog");
  dialog.className = "alerts library-dialog";
  dialog.setAttribute("aria-label",title);
  dialog.innerHTML = `<div class="alert-top"><strong>${esc(title)}</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body"><input type="search" autofocus aria-label="${esc(title)}"
      placeholder="${search ? "City, airport, province or code" : "Callsign, registration or type"}">
      ${search ? "<small>Tap a star to pin an airport in this browser.</small>" :
        `<div class="history-date"><select aria-label="Filter by SAST date"><option value="">All dates</option></select>
        <small class="retention">Observed reports · SAST</small></div>`}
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
  const command = historyCommand(card);
  const date=dialog.querySelector("select");
  if (date) date.onchange=draw;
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
        if (date.value && (sastDate(t.start)>date.value || sastDate(t.end)<date.value)) continue;
        if (!normal([t.name,t.registration,t.type,t.booking,t.flight,sastDate(t.start),sastDate(t.end)].join(" ")).includes(term)) continue;
        let button=existing.get(t.key);
        if (!button) {
          button=document.createElement("button");
          button.className="record";
          button.dataset.record=t.key;
          list.append(button);
        }
        existing.delete(t.key);
        button.disabled=!!t.expired;
        const html=`<span><b>${esc(t.name)}</b><small>${esc([t.booking || t.flight,t.type,t.registration].filter(Boolean).join(" · "))}</small>
          <small>${esc(t.phase || "")}${t.phase==="Possible landing"?" · Unconfirmed":""}</small></span>
          <span><small>${sastDate(t.start)}${sastDate(t.start)!==sastDate(t.end)?" → "+sastDate(t.end):""}</small>${clock(t.start,true)}${t.count > 1 ? " – " + clock(t.end,true) : ""}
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
        const hours=result.hours || 2;
        dialog.querySelector(".retention").textContent=`Last ${hours} h · SAST${card.preview?" · Quick view":""}`;
        const saved=date.value;
        date.innerHTML='<option value="">All dates</option>'+dateChoices(hours);
        date.value=saved;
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

// All dates and intervals are airport local time, independent of browser zone.
const sastDate=ms=>Number.isFinite(ms)?new Date(ms+7200000).toISOString().slice(0,10):"";
const historyCommand=card=>({type:"ha_airport_traffic_za/history",icao:card.icao,
  source:card.preview?.source || card.icao});
function dateChoices(hours) {
  const now=Date.now(), cutoff=sastDate(now-hours*3600000);
  const choices=[];
  for (let i=0;i<=7;i++) {
    const day=sastDate(now-i*86400000);
    if (day<cutoff) break;
    choices.push(`<option value="${day}">${i===0?"Today · ":""}${day}</option>`);
  }
  return choices.join("");
}

function activitySummary(a) {
  const peak=Math.max(...a.hourly);
  const stamp=i=>String(i).padStart(2,"0")+":00";
  const stat=(label,value)=>`<div><small>${label}</small><strong>${value}</strong></div>`;
  const rank=(items,title)=>`<details><summary>${title}</summary>${items.map(([name,n])=>
    `<div class="rank"><span>${esc(name)}</span><b>${n}</b></div>`).join("")}</details>`;
  const record=(key,unit)=>{
    const v=a.peaks[key];
    return v?`${num(v.value,unit)}<small>${esc(v.name)} · ${clock(v.time)}</small>`:"—";
  };
  return `<div class="activity-stats">${stat("Aircraft",a.aircraft)}${stat("Arrivals",a.arrivals)}${stat("Departures",a.departures)}</div>
    <div class="activity-title">Aircraft per hour · SAST</div>
    <div class="hour-bars">${a.hourly.map((count,i)=>`<button data-hour-index="${i}" title="${stamp(i)} · ${count} aircraft"
      aria-label="${stamp(i)} · ${count} aircraft" style="--height:${peak?count/peak*100:0}%" ${count?"":"disabled"}></button>`).join("")}</div>
    <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    <small>${peak?`Busiest hour · ${stamp(a.hourly.indexOf(peak))} · ${peak} aircraft. Tap a bar to select that hour.`:"No reliable observations for this date."}</small>
    ${peak?`<div class="activity-stats records">${stat("Highest",record("alt"," ft"))}${stat("Fastest",record("speed"," kt"))}</div>
      ${rank(a.airlines,"Airlines")}${rank(a.types,"Aircraft types")}`:""}
    <small>Unique aircraft from retained reports. Arrivals require ground confirmation. Departures include inferred climbs. Coverage may be incomplete.</small>`;
}

function openActivity(card) {
  const dialog=document.createElement("dialog");
  dialog.className="alerts library-dialog activity";
  dialog.setAttribute("aria-label","Airport activity");
  dialog.innerHTML=`<div class="alert-top"><strong>${esc(card.icao)} · Airport activity</strong>
    <button class="dismiss" aria-label="Close">×</button></div>
    <div class="library-body">
      <select aria-label="Activity date in SAST">${dateChoices(card.preview?2:168)}</select>
      <div class="activity-data"></div>
      <div class="activity-title">Airport replay · SAST</div>
      <div class="range-fields"><label>From<input type="time" value="00:00"></label>
        <label>Through<input type="time" value="23:59"></label></div>
      <button class="play-airport">Replay airport</button><small role="status"></small>
    </div>`;
  const date=dialog.querySelector("select"), body=dialog.querySelector(".activity-data");
  const [from,to]=dialog.querySelectorAll("input");
  const play=dialog.querySelector(".play-airport"), status=dialog.querySelector("[role=status]");
  const command=historyCommand(card);
  let selection,sequence=0;
  card.shadowRoot.append(dialog);
  dialog.querySelector(".dismiss").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{
    if (!dialog.isConnected) return;
    dialog.remove();
    if (selection) {
      showHistory(card,selection);
      card.shadowRoot.querySelector(".timeline")?.scrollIntoView({block:"nearest"});
    } else {
      card.render();
      card.shadowRoot.querySelector('[data-action="activity"]')?.focus({preventScroll:true});
    }
  });
  async function refresh() {
    if (play.disabled) return;
    const token=++sequence;
    try {
      const {activity,hours}=await card._hass.callWS({...command,day:date.value});
      if (!dialog.open || token!==sequence) return;
      const day=date.value;
      if (hours) {date.innerHTML=dateChoices(hours);date.value=day;}
      const expanded=[...body.querySelectorAll("details")].map(d=>d.open);
      body.innerHTML=activitySummary(activity);
      body.querySelectorAll("details").forEach((d,i)=>d.open=!!expanded[i]);
    } catch {
      if (token===sequence) body.textContent="Activity unavailable. Check the radar connection.";
    }
  }
  date.onchange=()=>{body.textContent="Loading…";status.textContent="";refresh();};
  body.onclick=e=>{
    const i=e.target.closest("[data-hour-index]")?.dataset.hourIndex;
    if (i==null) return;
    const hour=i.padStart(2,"0");
    from.value=hour+":00";to.value=hour+":59";
    status.textContent=`Selected ${hour}:00–${hour}:59 SAST`;
  };
  play.onclick=async()=>{
    const start=from.valueAsNumber/60000, end=to.valueAsNumber/60000+1;
    if (!(end>start)) {status.textContent="Choose increasing times on one date.";return;}
    play.disabled=date.disabled=from.disabled=to.disabled=true;
    status.textContent="Loading recorded traffic…";
    try {
      const {frames}=await card._hass.callWS({...command,day:date.value,from_minute:start,until_minute:end});
      if (!dialog.open) return;
      if (!frames?.length) {status.textContent="No recorded positions in this interval.";return;}
      selection={airport:true,name:card.icao,id:"airport-replay",points:frames,day:date.value};
      dialog.close();
    } catch {status.textContent="Could not load this interval.";}
    finally {play.disabled=date.disabled=from.disabled=to.disabled=false;}
  };
  dialog.addEventListener("reports",refresh);
  dialog.showModal();
  date.onchange();
}

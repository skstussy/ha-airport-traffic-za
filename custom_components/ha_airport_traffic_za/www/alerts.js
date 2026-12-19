import { displayName } from "./aircraft.js";
// Personal watches live in HA. The browser never sends a service name or notification text.
import { clock, esc, icon } from "./ui.js";

const labels = {
  delay: "Calculated delay",
  reported: "Timetable reports a delay, cancellation or diversion",
  approaching: "Approach detected with ETA",
  landed: "Landing detected",
  departed: "Departure detected",
  overhead: "Inside the overhead radius",
};

const date = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Johannesburg",
  });

export function openWatches(card, key) {
  const [direction, , scheduled] = key.split("|");
  const airborne = direction === "traffic";
  const selected = airborne && card.planes.find((p) => `traffic|${p.id}|${p.callsign}` === key);
  const flight = airborne
    ? selected ? displayName(selected) : key.split("|").slice(2).join("|")
    : key.split("|")[1];
  const icao = card.icao;
  const root = card.shadowRoot;
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "watch-title");
  dialog.className = "alerts";
  dialog.innerHTML = `<div class="alert-top"><span class="alert-icon">${icon("bell", 22)}</span>
    <div><small>${esc(icao)} · COMPANION APP</small>
    <strong id="watch-title">${key ? "Watch " + esc(flight) : "My flight alerts"}</strong></div>
    <button class="dismiss" aria-label="Close alerts">×</button></div>
    <div class="alert-body">Loading your devices…</div><div class="alert-error" role="alert"></div>`;
  root.append(dialog);
  dialog.addEventListener("close", () => {
    dialog.remove();
    card.render();
    [...root.querySelectorAll("[data-watch]")]
      .find((el) => el.dataset.watch === key)
      ?.focus({ preventScroll: true });
  });
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  dialog.showModal();
  const body = dialog.querySelector(".alert-body");
  const error = dialog.querySelector(".alert-error");

  function showList(data, message) {
    dialog.querySelector("#watch-title").textContent = "My flight alerts";
    body.innerHTML = `${message ? `<p class="mint" role="status">${esc(message)}</p>` : ""}
    ${
      data.watches.length
        ? data.watches
            .map(
              (w) => `<section class="watch-item">
      <div><b>${esc(w.flight)}</b> · ${esc(w.phone_name)}</div>
      <small>${w.direction === "traffic" ? "Airborne" : w.direction === "arrivals" ? "Arrival" : "Departure"} · Expires ${date(w.expires)} at ${clock(w.expires)} SAST</small>
      ${w.events.map((k) => `<small>${w.sent.includes(k) ? "✓ " : ""}${esc(labels[k])}${k === "delay" ? " ≥ " + esc(w.minutes) + " min" : ""}</small>`).join("")}
      <button data-remove="${esc(w.watch_id)}">Stop watching</button></section>`,
            )
            .join("")
        : "<p>No active watches for this airport. Select an aircraft on the radar or expand a scheduled flight and tap Watch.</p>"
    }`;
  }

  function showForm(data) {
    const devices = data.phones;
    const events = airborne
      ? [
          "approaching",
          "landed",
          "overhead",
          ...(card.hasTiming ? ["delay"] : []),
        ]
      : [
          "delay",
          ...(card.timing?.source === "Calendar" ? [] : ["reported"]),
          ...(direction === "arrivals"
            ? ["approaching", "landed"]
            : ["departed"]),
        ];
    const existing = data.watches.filter((w) => w.key === key);
    const available = devices.filter(
      (d) => !existing.some((w) => w.phone_name === d.name),
    );
    body.innerHTML = `<p class="alert-meta">${airborne ? "Airborne · Watch for up to 2 hours" : `${direction === "arrivals" ? "Arrival" : "Departure"} · ${date(scheduled)} · ${clock(scheduled)} SAST`}</p>
      ${existing.map((w) => `<div class="watch-item">Watching on ${esc(w.phone_name)} <button data-remove="${esc(w.watch_id)}">Stop watching</button></div>`).join("")}
      ${
        !devices.length
          ? "<p>No phone available. Sign in to the Home Assistant Companion App with this account and enable notifications. Each phone needs a unique device name.</p>"
          : available.length
            ? `<form>
      <label class="device">Notify on<select name="phone" required>${available.length > 1 ? '<option value="">Choose a phone</option>' : ""}${available.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("")}</select></label>
      <fieldset><legend>Alert me when</legend>
      ${events
        .map(
          (
            k,
          ) => `<label class="event"><input type="checkbox" name="events" value="${k}" ${k === (airborne ? "landed" : "delay") ? "checked" : ""}>${esc(labels[k])}</label>
      ${k === "delay" ? `<label class="threshold">At least<select name="minutes">${[5, 10, 15, 30, 60].map((n) => `<option value="${n}" ${n === 15 ? "selected" : ""}>${n} min</option>`).join("")}</select></label>` : ""}`,
        )
        .join("")}
      </fieldset>
      <small>One alert per selected event, including current matches. ${events.includes("delay") ? "Minutes late require a matching schedule and radar observation. " : ""}Coverage gaps can miss events.</small>
      <button class="confirm" type="submit">${icon("bell", 17)} Start watching</button></form>`
            : ""
      }`;
    const form = body.querySelector("form");
    if (!form) return;
    const threshold = form.querySelector(".threshold");
    form.onchange = () => {
      if (threshold)
        threshold.hidden = !form.querySelector('[value="delay"]').checked;
    };
    form.onchange();
    form.onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(form);
      const events = fields.getAll("events");
      if (!events.length) {
        error.textContent = "Select at least one alert.";
        return;
      }
      request("add", {
        key,
        phone: fields.get("phone"),
        events,
        minutes: Number(fields.get("minutes") || 15),
      });
    };
  }

  let busy = false;
  async function request(action, fields = {}) {
    if (busy) return;
    busy = true;
    error.textContent = "";
    body.querySelectorAll("button").forEach((el) => (el.disabled = true));
    try {
      const data = await card._hass.callWS({
        type: "ha_airport_traffic_za/watches",
        icao,
        action,
        ...fields,
      });
      if (!dialog.isConnected) return;
      card.watchToken = null;
      card.watches = new Set(data.watches.map((w) => w.key));
      if (action === "list" && key) showForm(data);
      else
        showList(
          data,
          action === "add"
            ? "Flight watch saved."
            : action === "remove"
              ? "Flight watch removed."
              : "",
        );
    } catch (err) {
      if (action === "list") body.textContent = "";
      error.textContent =
        err?.code === "invalid_watch"
          ? err.message
          : "Could not load or save alerts. Check your connection and integration version.";
    } finally {
      busy = false;
      body.querySelectorAll("button").forEach((el) => (el.disabled = false));
    }
  }
  body.addEventListener("click", (e) => {
    const remove = e.target.closest("[data-remove]");
    if (remove) request("remove", { watch_id: remove.dataset.remove });
  });
  request("list");
}

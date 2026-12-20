import { inspectCell } from "./model.js";
import { setZoom, stopFollow } from "./follow.js";

// View offsets are kilometres from the sensor centre. Never change the feed radius.
export function resetView(card) {
  stopFollow(card);
  card.view = [0, 0];
  card.zoom = 1;
}

function pan(card, east, north) {
  const ratio = Math.max(1, Math.hypot(east, north) / card.data.radius_km);
  card.view = [east / ratio, north / ratio];
}

const position = (e, svg) =>
  new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());

// Fullscreen removes the card from the page layout. The dashboard can lose
// all its scrollable height before the first fullscreenchange event arrives.
export function scrollPositions(card) {
  const positions = new Map();
  for (let el = card; el; el = el.assignedSlot || el.parentElement || el.getRootNode().host) {
    if (el.scrollTop) positions.set(el, el.scrollTop);
  }
  return positions;
}

function redrawFullscreen(card) {
  card.scrubbing = false;
  card.deckOpen=false;
  card.removeAttribute("panels-hidden");
  card.removeAttribute("map-only");
  card.removeAttribute("controls-idle");
  card.render();
  card.shadowRoot.querySelector("[data-action=fullscreen]")?.focus({ preventScroll: true });
  if (card.matches(":fullscreen,[wide-map]") || !card.beforeFullscreen) return;
  const positions = card.beforeFullscreen;
  card.beforeFullscreen = null;
  const restore = () => {
    for (const [el, top] of positions) {
      if (el.isConnected && el.scrollTop !== top) el.scrollTop = top;
    }
  };
  restore();
  // Chrome can resize the viewport after the exit event.
  requestAnimationFrame(() => {
    if (card.isConnected && !card.beforeFullscreen) restore();
  });
}

export async function fullscreen(card) {
  // Native transitions redraw on fullscreenchange, including Escape. Only
  // the embedded fallback needs a manual redraw after changing the attribute.
  if (card.hasAttribute("wide-map")) {
    card.removeAttribute("wide-map");
  } else if (card.matches(":fullscreen")) {
    return document.exitFullscreen();
  } else {
    card.beforeFullscreen = scrollPositions(card);
    try {
      await card.requestFullscreen();
      return;
    } catch {
      // Mobile webviews and embedded dashboards may deny native fullscreen.
      card.setAttribute("wide-map", "");
    }
  }
  redrawFullscreen(card);
}

export function navigation(card) {
  const root = card.shadowRoot;
  let idle;
  card.wakeControls=()=>{
    clearTimeout(idle);
    card.removeAttribute("controls-idle");
    if (card.autoHide && card.matches(":fullscreen,[wide-map]")) idle=setTimeout(()=>{
      if (!card.deckOpen && !card.layers && !card.scrubbing && !card.drag &&
          !root.querySelector("dialog[open]") && !root.activeElement?.matches("input,select"))
        card.setAttribute("controls-idle","");
    },5000);
  };
  for (const type of ["pointermove","pointerdown","keydown","wheel","focusin"])
    root.addEventListener(type,card.wakeControls,{passive:true});
  root.addEventListener("input",({target})=>{
    if (target.dataset.panelSize) {
      const key=target.dataset.panelSize;
      card[key]=Number(target.value);
      card.style.setProperty("--"+key,target.value+"vw");
      target.nextElementSibling.textContent=target.value+"%";
    }
  });
  card.addEventListener("fullscreenchange", () => redrawFullscreen(card));
  root.addEventListener("keydown", (e) => {
    if (e.key!=="Escape" || e.defaultPrevented || root.querySelector("dialog[open]")) return;
    if (card.deckOpen || card.layers) {
      card.deckOpen=card.layers=false;
      card.render();
    } else if (card.hasAttribute("wide-map")) fullscreen(card);
  });
  // Chromium needs a rendered element for its non-passive wheel hit region.
  // A ShadowRoot listener alone can miss native scroll wheel input.
  card.addEventListener("wheel", (e) => {
    const map = e.composedPath()[0].closest(".map");
    if (!map || !e.deltaY || e.ctrlKey || card.drag) return;
    e.preventDefault();
    const zoom = Math.min(8, Math.max(1, card.zoom * (e.deltaY < 0 ? 2 : 0.5)));
    if (zoom === card.zoom) return;
    const { x, y } = position(e, map);
    const delta = (card.data.radius_km / 224) * (1 / card.zoom - 1 / zoom);
    if (!card.session) pan(card, card.view[0] + (x - 300) * delta, card.view[1] - (y - 250) * delta);
    setZoom(card, zoom);
    card.render();
  }, { passive: false });

  root.addEventListener("pointerdown", (e) => {
    const map = e.target.closest(".map");
    if (!map || e.button !== 0 || !e.isPrimary || e.target.closest(".target,.windsock,[data-action=fix-pick]")) return;
    map.setPointerCapture(e.pointerId);
    card.drag = { map, start: position(e, map), id: e.pointerId };
  });
  root.addEventListener("pointermove", (e) => {
    const d = card.drag;
    if (e.pointerId !== d?.id) return;
    const p = position(e, d.map);
    const x = p.x - d.start.x, y = p.y - d.start.y;
    if (!d.moved && Math.hypot(x, y) < 4) return;
    Object.assign(d, { x, y, moved: true });
    d.map.querySelector(".world").setAttribute("transform", `translate(${x},${y})`);
  });
  function finish(e) {
    const d = card.drag;
    if (e.pointerId !== d?.id) return;
    card.drag = null;
    if (e.type === "pointerup" && d.moved) {
      stopFollow(card);
      const unit = card.data.radius_km / (224 * card.zoom);
      pan(card, card.view[0] - d.x * unit, card.view[1] + d.y * unit);
    }
    if (e.type==="pointerup" && !d.moved) inspectCell(card,d.start);
    if (d.moved || d.pending) card.render();
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(name, finish);
}

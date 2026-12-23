import { inspectCell } from "./model.js";
import { setZoom, stopFollow } from "./follow.js";

// View offsets are kilometres from the sensor centre. Never change the feed radius.
export function resetView(card) {
  card.director=null;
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
  // Desktop Chrome can consume Escape before the modal receives cancel.
  // Keep the immersive layout for this exit only and let Escape dismiss it next.
  const clips=card.shadowRoot.querySelector("dialog.runway-clips[open]");
  if (clips && !card.matches(":fullscreen,[wide-map]") && card.beforeFullscreen) {
    card.setAttribute("wide-map","");
    clips.close();
  }
  if (card.director && !card.matches(":fullscreen,[wide-map]")) {
    if (card.director.library) {
      card.director=null;
      card.view=[0,0];card.zoom=card.options.zoom||1;
    } else Object.assign(card.director,{tv:false,tvEntered:false,resume:null,pausedAt:null,speed:1});
  }
  card.scrubbing = false;
  card.deckOpen=false;
  card.removeAttribute("panels-hidden");
  card.removeAttribute("map-only");
  card.removeAttribute("controls-idle");
  card.render();
  if (card.matches(":fullscreen,[wide-map]"))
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

// Positions are relative to the available travel so resizing never strands
// the handle outside the map. Use separate placements for live and replay.
export function positionPanel(card) {
  const panel=card.shadowRoot.querySelector(".scope-info.compact-follow");
  if (!panel || getComputedStyle(panel).position!=="absolute") return;
  const key=card.replay?"replay":"live";
  const plot=panel.closest(".plot");
  const handle=document.createElement("button");
  handle.className="move-panel";
  handle.textContent="⠿ Move";
  handle.title="Drag or use arrow keys · Double click or press Home to reset";
  handle.setAttribute("aria-label","Move panel");
  (panel.querySelector(".deck-head .follow-heading")||panel).prepend(handle);
  const positions=card.panelPositions??={};
  const width=()=>Math.max(0,plot.clientWidth-panel.offsetWidth-16);
  const height=()=>Math.max(0,plot.clientHeight-panel.offsetHeight-16);
  const clamp=v=>Math.max(0,Math.min(1,v));
  function place([x,y]) {
    // Percentage offsets keep the handle reachable after a rotation.
    Object.assign(panel.style,{right:"auto",bottom:"auto",
      left:"calc("+x*100+"% + "+(8-16*x)+"px)",top:"calc("+y*100+"% + "+(8-16*y)+"px)",
      transform:"translate("+(-100*x)+"%,"+(-100*y)+"%)"});
  }
  if (positions[key]) place(positions[key]);
  function move(x,y) {
    positions[key]=[clamp((x-8)/(width()||1)),clamp((y-8)/(height()||1))];
    place(positions[key]);
  }
  handle.onpointerdown=e=>{
    if (e.button || !e.isPrimary) return;
    handle.setPointerCapture(e.pointerId);
    const box=panel.getBoundingClientRect(),base=plot.getBoundingClientRect();
    card.panelDrag={id:e.pointerId,x:e.clientX-box.left+base.left,y:e.clientY-box.top+base.top};
  };
  handle.onpointermove=e=>{
    const d=card.panelDrag;
    if (d?.id===e.pointerId) move(e.clientX-d.x,e.clientY-d.y);
  };
  handle.onlostpointercapture=()=>{
    card.panelDrag=null;
    if (card.panelPending) {card.panelPending=false;card.render();}
  };
  handle.ondblclick=()=>{delete positions[key];card.render();};
  handle.onkeydown=e=>{
    const arrows={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};
    if (e.key==="Home") handle.ondblclick();
    else if (arrows[e.key]) {
      const [x,y]=arrows[e.key];
      const box=panel.getBoundingClientRect(),base=plot.getBoundingClientRect();
      move(box.left-base.left+x,box.top-base.top+y);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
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
      card.director=null;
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

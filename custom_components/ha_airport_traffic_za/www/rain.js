// Optional public tiles only. Send tile indices, never an HA location, credentials or flight IDs.
import {clock} from "./ui.js";

const RAD = Math.PI / 180, N = 128, SIZE = 512;
const tiles = new Map();
let catalogue, refreshAt = 0;

async function get(url) {
  const r = await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",
    signal:AbortSignal.timeout(12000)});
  if (!r.ok) throw Error("Weather feed unavailable");
  return r;
}

function frames() {
  if (!catalogue || Date.now() >= refreshAt) {
    refreshAt = Date.now()+300000;
    catalogue = get("https://api.rainviewer.com/public/weather-maps.json").then(r=>r.json()).then(data=>{
      const list = data.radar.past.filter(f=>Number.isInteger(f.time) &&
        /^\/v2\/radar\/[a-zA-Z0-9_-]{1,64}$/.test(f.path) && f.time*1000<=Date.now()+60000)
        .sort((a,b)=>a.time-b.time).slice(-13);
      if (!list.length) throw Error("No radar frames");
      return list;
    });
  }
  return catalogue;
}

function tile(path,x,y,mask) {
  const key = path+"/512/7/"+x+"/"+y+(mask?"/0/0_0.png":"/2/1_0.png");
  if (!tiles.has(key)) {
    if (tiles.size>=64) tiles.delete(tiles.keys().next().value);
    const request = get("https://tilecache.rainviewer.com"+key).then(r=>r.blob()).then(blob=>{
      if (blob.type!=="image/png" || blob.size>3000000) throw Error("Invalid tile");
      return createImageBitmap(blob);
    }).then(img=>{
      if (img.width!==SIZE || img.height!==SIZE) throw Error("Wrong tile size");
      return img;
    });
    tiles.set(key,request);
    // A failed frame should not cause a burst of retries during playback.
    request.catch(()=>setTimeout(()=>{if (tiles.get(key)===request) tiles.delete(key)},120000));
  }
  return tiles.get(key);
}

// Invert the card's local north-up projection row by row. This keeps the same
// geographic position at every zoom and while panning or following a track.
export function rainRows([lat,lon],[east,north],scale) {
  const rows = [];
  for(let row=0;row<500;row++){
    const phi = lat+(north+(249.5-row)/scale)/111.195;
    const width = 111.195*Math.cos((lat+phi)*RAD/2);
    const x = N*(180+lon+(east-300/scale)/width)/360;
    const y = N*(1-Math.asinh(Math.tan(phi*RAD))/Math.PI)/2;
    rows.push({x,y,step:N/(360*scale*width)});
  }
  return rows;
}

async function raster(rows,path) {
  const keys = new Map();
  for(const {x,y,step} of rows) {
    for(let tx=Math.floor(x);tx<=Math.floor(x+600*step);tx++) {
      const ty=Math.floor(y);
      keys.set(tx+","+ty,[tx,ty]);
    }
  }
  if (keys.size>12) throw Error("Invalid extent");
  const canvas=document.createElement("canvas");
  canvas.width=600;
  canvas.height=500;
  const ctx=canvas.getContext("2d");
  const project = async mask => Promise.all([...keys.values()].map(async ([tx,ty])=>{
    const layer=await tile(mask?"/v2/coverage/0":path,tx,ty,mask);
    rows.forEach(({x,y,step},row)=>{
      if(Math.floor(y)!==ty || x+step*600<tx || x>=tx+1) return;
      ctx.drawImage(layer,0,Math.min(SIZE-1,(y-ty)*SIZE),SIZE,1,(tx-x)/step,row,1/step,1);
    });
  }));
  await project(true);
  const mask=ctx.getImageData(0,0,600,500);
  let covered=0;
  for(let i=3;i<mask.data.length;i+=4) if(mask.data[i]<128) covered++;
  if (!covered) return null;
  ctx.clearRect(0,0,600,500);
  await project(false);
  if (covered<600*500) {
    // Mask out missing regions and use a light hatch at screen resolution.
    const pixels=ctx.getImageData(0,0,600,500);
    for(let i=0;i<600*500;i++) if(mask.data[4*i+3]>=128){
      pixels.data.set([179,202,225,(i%600+Math.floor(i/600))%12===0 ? 145 : 0],4*i);
    }
    ctx.putImageData(pixels,0,0);
  }
  return canvas;
}

export function rainControls(card) {
  if (card.browsingWeather || !card.options.weather || !card.options.rain) return "";
  const loop=card.rainLoop && !card.replay;
  return `<div class="rain-bar">
    ${card.replay ? "" : `<button data-action="rain-loop" aria-pressed="${!!loop}" title="Animate the past two hours">${loop?"Latest":"▶ Rain"}</button>`}
    <span data-rain-state>Loading…</span>
    <button data-action="use-model" hidden>Use model rain</button>
    <a href="https://www.rainviewer.com/" target="_blank" rel="noopener noreferrer">RainViewer</a></div>`;
}

export function drawRain(card,scale) {
  if (card.replay) card.rainLoop=false;
  card.rainView = null;
  const el = card.shadowRoot.querySelector("[data-rain-state]");
  if (!el) return;
  card.rainView = {el,scale,next:0,sequence:0};
  tickRain(card);
}

export async function tickRain(card) {
  const v=card.rainView;
  if (!v || v.pending || !card.isConnected || card.offscreen || document.hidden || Date.now()<v.next) return;
  const canvas=card.shadowRoot.querySelector(".rain-canvas");
  if (!canvas || !v.el.isConnected) return;
  const ctx=canvas.getContext("2d");
  const control=v.el.parentElement.querySelector("[data-action=rain-loop]");
  const fallback=v.el.parentElement.querySelector("[data-action=use-model]");
  if(control) control.hidden=false;
  const time=card.replay?.points[card.replay.index].time;
  v.pending=true;
  try {
    const list=await frames();
    if (card.rainView!==v) return;
    const frame=time ? list.findLast(f=>f.time*1000<=time) :
      card.rainLoop ? list[v.sequence++ % list.length] : list.at(-1);
    if (!frame || (time||Date.now())-frame.time*1000>(card.rainLoop ? 8100000 : 1800000)) {
      ctx.clearRect(0,0,600,500);
      v.el.textContent=time?"No matching frame":"Radar out of date";
      return;
    }
    const key=[frame.path,card.data.centre,card.view,v.scale].join(":");
    if (card.lastRain?.key!==key) {
      const image=await raster(rainRows(card.data.centre,card.view,v.scale),frame.path);
      if (card.rainView!==v) return;
      card.lastRain={key,image};
    }
    ctx.clearRect(0,0,600,500);
    if (!card.lastRain.image) {
      v.el.textContent="No radar coverage";
      if (control) {
        control.hidden=true;
        card.rainLoop=false;
      }
      return;
    }
    ctx.drawImage(card.lastRain.image,0,0);
    v.el.textContent=(card.rainLoop?"Past ":"")+clock(frame.time*1000)+" SAST";
  } catch {
    ctx.clearRect(0,0,600,500);
    v.el.textContent="Rain unavailable";
  } finally {
    fallback.hidden=v.el.textContent.includes("SAST");
    v.pending=false;
    v.next=Date.now()+(card.rainLoop?900:60000);
  }
}

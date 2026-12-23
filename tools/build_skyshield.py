"""Build the single-file SKYSHIELD ZA demo from the local card and height grids."""

import base64
import json
import re
import runpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
www = root / "custom_components/ha_airport_traffic_za/www"
AIRPORTS = runpy.run_path(str(www.parent / "const.py"))["AIRPORTS"]


# Use the same simulation as the HA card. Inline only the guide and runway
# definitions used by the game, without live card services or third-party code.
def source(name, end=None):
    text = (www / (name + ".js")).read_text(encoding="utf8")
    if end:
        assert end in text
        text = text.split(end)[0]
    return (
        re.sub(r"^import .*?;$", "", text, flags=re.M)
        .replace("export default ", "const runways=")
        .replace("export ", "")
    )


def bundle(folder, pattern):
    return json.dumps(
        {
            p.name.split(".")[0].split("-height")[0]: "data:image/"
            + p.suffix[1:]
            + ";base64,"
            + base64.b64encode(p.read_bytes()).decode()
            for p in (www / folder).glob(pattern)
        }
    )


head = """<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SKYSHIELD ZA · Offline Preview 13</title>
<style>body{margin:0;background:#071424;color:white;font:18px system-ui;text-align:center}main{margin:25vh auto;width:min(540px,90vw)}button{padding:12px 28px;background:#8bfadd;border:none;border-radius:13px;font:inherit;cursor:pointer}small{color:#8ea6c6;display:block;margin:25px}</style>
<main><h1>SKYSHIELD ZA</h1><button id="return">Return to hangar</button><small>Offline preview · Airport Traffic ZA · v0.50.0</small>
<small>Airport data from OurAirports. Elevation from Mapzen Terrarium, USGS and NOAA. Arcade scenery for entertainment only.</small></main><div id="game"></div>
<script type="module">
function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
"""
code = "\n".join(
    [
        source("aircraft", "export function airframe"),
        source("tracking", "export const approachLabel"),
        source("runways"),
        source("runway-evidence", "const delta"),
        source("flight-horizon"),
        source("flight-landscape"),
        source("flight-piloting"),
        source("flight-director"),
        source("flight-hangar"),
        source("flight-supercell"),
        source("flight-assist"),
        source("flight-scenery"),
        source("flight-cinematics"),
        source("flight-squadrons"),
        source("flight-thunder"),
        source("flight-options"),
        source("flight-studio"),
        source("flight-command"),
        source("flight-storm"),
        source("flight-campaign"),
        source("flight-replay"),
        source("flight-sortie"),
        source("flight-console"),
        source("flight-missions"),
        source("flight-combat"),
        source("flight-invaders"),
        source("flight"),
        source("flight-models"),
        source("flight-view"),
        source("flight-panel"),
        source("flight-world"),
        source("flight-audio"),
        source("flight-cinema"),
        source("flight-link"),
        source("flight-team"),
        source("flight-lobby"),
        source("flight-game"),
    ]
)
code = code.replace('new URL("terrain/"+icao+"-height.png",import.meta.url).href', "heights[icao]")
tail = """
const host=document.querySelector("#game"),shadow=host.attachShadow({mode:"open"});
host.render=()=>{};
host.flightAirports=Object.fromEntries(Object.entries(ports).map(([k,a])=>[k,[a[2],a[3]]]));
const options={},mixer=[];
const invitation=new URLSearchParams(location.hash.slice(1));
const originAirport=invitation.get("airport");
const inviteCode=invitation.get("room");
function show(code,mode="free",chosen="C172",mute=false){
  const ap=ports[code];
  host.data={airport_position:[ap[2],ap[3]]};host.icao=code;
  openFlight(host);
  const dlg=shadow.querySelector("dialog");
  const row=dlg.querySelector(".callout");
  row.innerHTML='<label>DEPARTURE &nbsp; <select style="display:inline;width:auto;max-width:100%;font-size:14px"></select></label>';
  const picker=row.querySelector("select");
  for(const [key,a] of Object.entries(ports))picker.add(new Option(key+" · "+a[1],key,false,key===code));
  const plane=dlg.querySelector(".plane");
  const identity=dlg.querySelector(".identity");
  const second=document.createElement("button");
  second.textContent="Open cockpit";
  second.className="second";
  second.hidden=true;
  identity.after(second);
  const mirror=new MutationObserver(()=>{
    second.hidden=!identity.textContent.startsWith("ONE")||dlg.querySelector(".roster").dataset.full==="yes";
  });
  mirror.observe(identity,{childList:true});
  mirror.observe(dlg.querySelector(".room-note"),{childList:true});
  dlg.addEventListener("close",()=>mirror.disconnect(),{once:true});
  second.onclick=()=>{
    const room=identity.textContent.trim().split(" ").pop();
    const link=new URL(location.href);
    link.hash=new URLSearchParams({airport:picker.value,room});
    window.open(link.href,"_blank","popup,noopener,width=960,height=740");
  };
  if(code===originAirport&&/^[A-Z2-9]{6}$/.test(inviteCode||"")){
    dlg.querySelector(".invite").value=inviteCode;
    dlg.querySelector(".room-note").textContent="Press Join to connect to pilot one.";
  }
  for(const [name,value] of Object.entries(options)){
    const el=dlg.querySelector(name);
    if(el.type==="checkbox")el.checked=value;else el.value=value;
  }
  dlg.querySelectorAll(".mix").forEach((input,i)=>{if(mixer[i]!=null)input.value=mixer[i];});
  if(options[".graphics"])dlg.querySelector(".graphics").dispatchEvent(new Event("change"));
  if(options[".response"])dlg.querySelector(".response").dispatchEvent(new Event("input"));
  plane.value=chosen;
  dlg.querySelector('[data-mode="'+mode+'"]').click();
  if(options[".drill"]){
    const drill=dlg.querySelector(".drill");
    drill.value=options[".drill"];
    drill.dispatchEvent(new Event("change"));
  }
  if(mute)dlg.querySelector(".mute").click();
  picker.onchange=()=>{
    const id=picker.value,m=dlg.querySelector('[aria-pressed="true"]').dataset.mode,t=plane.value,muted=dlg.querySelector('.mute').textContent==="Muted";
    for(const name of [".handling",".weather-choice",".view-choice",".invert",".response",".practice input",".drill",".volume",".music",".difficulty",".graphics",".meters",".dead"]){
      const el=dlg.querySelector(name);
      options[name]=el.type==="checkbox"?el.checked:el.value;
    }
    dlg.querySelectorAll(".mix").forEach((input,i)=>mixer[i]=input.value);
    if(tour[options[".drill"]]?.airport)options[".drill"]="";
    dlg.addEventListener('close',()=>show(id,m,t,muted),{once:true});
    dlg.close();
  };
}
document.getElementById("return").onclick=()=>show(host.icao||"FACT");
show(Object.hasOwn(ports,originAirport)?originAirport:"FACT");
</script></html>"""
assert "import.meta" not in code
out = root / "dist/SKYSHIELD-ZA-Preview-13.html"
out.parent.mkdir(exist_ok=True)
assert {p.name[:4] for p in (www / "terrain").glob("*-height.png")} == set(AIRPORTS)
page = (
    head
    + "const ports="
    + json.dumps(AIRPORTS)
    + ",heights="
    + bundle("terrain", "*-height.png")
    + ";\n"
    + code
    + tail
).encode("utf8")
if len(page) >= 5_000_000:
    raise ValueError("Offline demo exceeds 5 MB")
out.write_bytes(page)
print(out, out.stat().st_size, "bytes")

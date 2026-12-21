// Geometry is in a 600 x 500 north-up plane. All assets resolve relative to this module.
import runways from "./runways.js";
import geography from "./map.js";
import { displayName, trackKnown } from "./aircraft.js";
import { esc, neutral, num } from "./ui.js";
import { aircraftIcon, identityCheck } from "./tracking.js";

function contrast(hex) {
  const [red, green, blue] = hex.slice(1).match(/../g).map((v) => parseInt(v, 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140 ? "#062d2f" : "#ffffff";
}

const point = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
const coords = (p, scale, [east, north]) => [
  300 + (p.east_km - east) * scale,
  250 - (p.north_km - north) * scale,
];

const bounds = Object.fromEntries(
  ["roads", "rivers", "lakes", "land"].map((type) => [
    type,
    geography[type].map((line) => {
      const xs = line.map((p) => p[0]),
        ys = line.map((p) => p[1]);
      return [
        Math.min(...xs),
        Math.max(...xs),
        Math.min(...ys),
        Math.max(...ys),
        line,
      ];
    }),
  ]),
);
// Live estimates only. One vote per aircraft, prefer its latest evidence.
export function runwayActivity(card) {
  if (!card.online || card.replay || !card.options.runways || !card.data || Date.now()-Date.parse(card.data.updated)>600000) return;
  const votes=new Map();
  const recent=[...(card.movements?.arrivals||[]),...(card.movements?.departures||[])];
  for (const r of recent.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))) {
    const age=Date.now()-Date.parse(r.time);
    if (r.runway_hint && r.id && r.time_source!=="calculated" && age>=0 && age<1200000)
      votes.set(r.id,{end:r.runway_hint,source:"movement"});
  }
  for (const p of card.planes||[]) {
    if (p.id && p.runway_hint && p.approach && !p.uncertain && !p.ground && Date.now()-Date.parse(p.observed)<360000)
      votes.set(p.id,{end:p.runway_hint,source:"approach"});
  }
  const totals=new Map();
  for (const {end} of votes.values()) totals.set(end,1+(totals.get(end)||0));
  const best=[...totals].sort((a,b)=>b[1]-a[1])[0];
  if (!best || best[1]*2<=votes.size) return;
  const [end,n]=best;
  const inbound=[...votes.values()].filter(v=>v.end===end && v.source==="approach").length;
  return {end,n,inbound,total:votes.size};
}

function runwayLayer(rows, project, scale, extensions, labels,active) {
  const strips = rows.map(([a, lon, lat, b, lon2, lat2, width]) => {
    const [x, y] = project([lon, lat]), [u, v] = project([lon2, lat2]);
    const length = Math.hypot(u - x, v - y);
    const dx = (u - x) / length, dy = (v - y) / length;
    const extent = 10 * scale;
    const w = Math.max(3.5, width * scale / 1000);
    if (scale >= 12) {
      labels.push([a,x,y,-dx,-dy], [b,u,v,dx,dy]);
    }
    const chosen=active===a || active===b;
    const ax=active===a?x:u,ay=active===a?y:v,sign=active===a?1:-1;
    // Match the backend lateral tolerance at the near and far gates.
    const gate=(km,side)=>{
      const width=Math.min(1.2,.45+km*.055)*scale*side;
      return point(ax-sign*dx*km*scale+dy*width,ay-sign*dy*km*scale-dx*width);
    };
    return `<g class="runway"><title>Runway ${esc(a)} / ${esc(b)}</title>
      ${chosen?`<g class="active-runway" pointer-events="none">
        <title>Estimated RWY ${esc(active)} · Geometric alignment only</title>
        ${extensions?`<polygon points="${gate(0,-1)} ${gate(13.64,-1)} ${gate(16,-1)} ${gate(16,1)} ${gate(13.64,1)} ${gate(0,1)}" fill="#61f2d2" fill-opacity=".16" stroke="#61f2d2" stroke-dasharray="4 3"/>`:""}
        <path d="M${point(x,y)}L${point(u,v)}" stroke="#61f2d2" stroke-width="${w+6}" stroke-linecap="round"/>
        <circle cx="${ax}" cy="${ay}" r="6" stroke="#071421" fill="#ffca76"/>
      </g>`:""}
      ${extensions ? `<path class="extension" d="M${point(x, y)}l${point(-dx * extent, -dy * extent)}M${point(u, v)}l${point(dx * extent, dy * extent)}" stroke="#8de2dc" opacity=".72" stroke-width="1.6" stroke-dasharray="6 5"/>` : ""}
      <path d="M${point(x,y)}L${point(u,v)}" stroke="#d6efff" stroke-width="${w + 2}"/>
      <path d="M${point(x,y)}L${point(u,v)}" stroke="#243f56" stroke-width="${w}"/>
    </g>`;
  });
  return strips.join("");
}

export function basemap(data, scale, options, [east, north], home) {
  const { terrain, extensions } = options;
  const strips = options.runways && runways[data.airport_icao];
  const [lat, lon] = data.centre;
  const project = ([x, y]) => [
    300 - east * scale + (x - lon) * 111.195 * Math.cos(((lat + y) * Math.PI) / 360) * scale,
    250 + north * scale - (y - lat) * 111.195 * scale,
  ];
  const layer = (name, fill, stroke, width) => {
    const sx = 4 / scale + Math.abs(east) / 85,
      sy = 3 / scale + Math.abs(north) / 110;
    const d = bounds[name]
      .filter(
        ([w, e, s, n]) =>
          e >= lon - sx && w <= lon + sx && n >= lat - sy && s <= lat + sy,
      )
      .map(
        ([, , , , line]) =>
          "M" + line.map((p) => point(...project(p))).join("L"),
      )
      .join("");
    return d
      ? `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
      : "";
  };
  const towns = [], ends = [];
  for (const p of geography.places) {
    const [x, y] = project(p);
    if (
      x < 45 || x > 555 || y < 48 || y > 450 ||
      Math.hypot(x - 300, y - 250) < 36 ||
      towns.some(([u, v]) => Math.abs(u - x) < 95 && Math.abs(v - y) < 25)
    ) continue;
    towns.push([x, y, p[2]]);
  }
  const [x, y] = project([...data.airport_position].reverse());
  const [hx, hy] = home ? project(home) : [];
  const size = 128 * scale;
  const url = /^FA[A-Z]{2}$/.test(data.airport_icao)
    ? new URL(`terrain/${data.airport_icao}.webp`, import.meta.url).href
    : null;
  // For areas beyond the packaged relief footprint, switch to the vector map.
  const relief =
    terrain &&
    url &&
    size / 2 >= Math.max(Math.abs(x - 300) + 300, Math.abs(y - 250) + 250);
  // A wide TV panel exposes the area outside the 600 × 500 viewBox.
  // Feather the edges outside the range rings, including vector overlays.
  const svg = `<defs><radialGradient id="map-fade" gradientUnits="userSpaceOnUse" cx="300" cy="250" r="250">
    <stop offset="90%" stop-color="white"/><stop offset="100%" stop-color="white" stop-opacity="0"/>
    </radialGradient><mask id="map-edge" maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="500">
    <rect width="600" height="500" fill="url(#map-fade)"/></mask></defs>
    <g class="basemap"><rect x="-3000" y="-3000" width="6600" height="6500" fill="#061326"/><g mask="url(#map-edge)">
    ${relief ? `<image href="${esc(url)}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"/>` : layer("land", "#172e40", "#457084", 1.2)}
    <g opacity=".62">${layer("roads", "none", "#405c70", 0.95)}
    ${layer("rivers", "none", "#316181", 1.1)}
    ${layer("lakes", "#081f35", "#2a5674", 1)}</g>
    <defs><radialGradient id="vignette"><stop offset="53%" stop-color="#04101e" stop-opacity="0"/><stop offset="100%" stop-color="#04101e" stop-opacity=".5"/></radialGradient>
    <pattern id="lattice" width="40" height="40" patternUnits="userSpaceOnUse" x="20" y="10"><path d="M0 40V0H40" stroke="#83ddff" stroke-opacity=".08" fill="none" vector-effect="non-scaling-stroke"/></pattern></defs>
    <rect width="600" height="500" fill="url(#lattice)"/><rect width="600" height="500" fill="url(#vignette)"/></g></g>
    ${strips ? runwayLayer(strips, project, scale, extensions, ends,options.activeEnd) : ""}
    ${home ? `<g class="home" transform="translate(${point(hx,hy)})"><title>Home</title><path d="M-11 0L0-10 11 0H8V9H2V2H-2V9H-8V0Z" fill="#61f2d2" stroke="#071421" stroke-width="2"/></g>` : ""}
    ${strips && scale >= 12 ? "" : `<g class="airport-pin" transform="translate(${point(x, y)})" fill="#c5d8ff">
      <circle r="6" fill="#0d233c" stroke="#a7bcff" stroke-width="2"/>
      <path d="M0-3 3 0 0 3 -3 0Z"/>
      <text y="27" stroke="#0b1b30" paint-order="stroke" stroke-width="4" text-anchor="middle" font-size="13" font-weight="750">${esc(data.iata)}</text>
    </g>`}
    ${east || north ? `<circle cx="${300 - east * scale}" cy="${250 + north * scale}" r="${data.radius_km * scale}" stroke="#61f2d2" stroke-opacity=".5" stroke-dasharray="2 6" fill="none"/>` : ""}`;
  return { svg, towns, ends, airport: [x,y] };
}

export function grid(range) {
  let ticks = "";
  for (let i = 0; i < 360; i += 5) {
    ticks += `<path transform="rotate(${i} 300 250)" d="M300 21v${i % 30 ? 4 : 10}" stroke="#9bdaec" stroke-opacity="${i % 30 ? 0.38 : 0.88}"/>`;
  }
  let rings = "";
  for (let i = 1; i <= 4; i++) {
    rings += `<circle cx="300" cy="250" r="${56 * i}" fill="none" stroke="#78baca" stroke-opacity="${i === 4 ? 0.62 : 0.38}" stroke-width="1" stroke-dasharray="${i === 4 ? "none" : "4 5"}"/>`;
    if (i < 4)
      rings += `<text x="307" y="${246 - i * 56}" fill="#a2c1d2" font-size="11" stroke="#102133" stroke-width="2" paint-order="stroke">${+((range * i) / 4).toFixed(1)}</text>`;
  }
  return `<path d="M76 250H524M300 26V474" stroke="#80bdd2" opacity=".31"/>${rings}${ticks}
    <g fill="#c3deed" font-size="13" text-anchor="middle" font-weight="700">
    <text x="300" y="16">N</text><text x="541" y="255">E</text><text x="300" y="495">S</text><text x="59" y="255">W</text></g>`;
}

export function overlaps(boxes, l, t, r, b) {
  return boxes.some(([x,y,u,v]) => x < r+6 && u > l-6 && y < b+4 && v > t-4);
}

// Preserve actual positions. Move runway text aside with a leader and suppress
// place names hidden under markers before assigning aircraft labels.
function mapLabels(base, occupied) {
  const labels = [];
  for (const [id,x,y,dx,dy] of base.ends) {
    const w = id.length * 5 + 3;
    for (const [along,side] of [[18,0],[18,25],[18,-25],[38,0],[38,28],[38,-28],
      [12,50],[12,-50],[60,0],[60,36],[60,-36],[82,0],[82,50],[82,-50]]) {
      const cx = x + along*dx - side*dy, cy = y + along*dy + side*dx;
      const box = [cx-w,cy-10,cx+w,cy+10];
      if (overlaps(occupied, ...box)) continue;
      occupied.push(box);
      if (side || along > 18)
        labels.push(`<path d="M${point(x,y)}L${point(cx,cy)}" stroke="#b3cddd" stroke-width="1"/>`);
      labels.push(`<text x="${cx}" y="${cy+5}">${esc(id)}</text>`);
      break;
    }
  }
  const towns = [];
  for (const [x,y,name] of base.towns) {
    const w = name.length * 4.3;
    const box = [x-w,y-13,x+w,y+4];
    if (overlaps(occupied, ...box)) continue;
    occupied.push(box);
    towns.push(`<text x="${x}" y="${y}">${esc(name)}</text>`);
  }
  return `<g text-anchor="middle" font-size="13" stroke="#091726" stroke-width="4" paint-order="stroke">
    <g class="towns" fill="#9ab6c8" font-weight="500">${towns.join("")}</g>
    <g class="runway-ends" fill="#e1f3ff" font-weight="700">${labels.join("")}</g></g>`;
}

// Anchor to the actual fix, never a displaced icon. The hollow dot estimates
// travel since that report. Both expire after one minute.
function vector(p, origin, scale, color, seconds = 60, followed = false) {
  const time = Date.parse(p.observed), elapsed = Date.now() - time;
  if (p.ground || p.uncertain || p.historical || !trackKnown(p.track) ||
      !Number.isFinite(time) || elapsed < 0 || elapsed >= seconds * 1000 ||
      !Number.isFinite(p.speed_kt) || p.speed_kt < 1 || p.speed_kt > 750) return "";
  const distance = p.speed_kt * 1.852 * scale * seconds / 3600;
  // A visual caution band, not a statistical confidence interval.
  const spread = distance * Math.tan((seconds === 30 ? 18 : 8) * Math.PI / 180);
  const fan = !followed ? "" : `<path class="cone" d="M0 0L${-spread} ${-distance}H${spread}Z"
    fill="${color}" fill-opacity=".14" stroke-opacity=".35"/>` +
    [15,30,60].filter(t => t <= seconds).map(t => {
      const y = -distance * t / seconds;
      return `<path class="horizon" data-seconds="${t}" d="M-4 ${y}h8" stroke-width="1.8"><title>Estimated +${t}s</title></path>`;
    }).join("");
  return `<g class="vector" ${followed ? "data-follow-vector" : ""} transform="translate(${point(...origin)}) rotate(${p.track})" stroke="${color}" fill="none">
    ${fan}
    <path d="M0 0V-${distance}" stroke-dasharray="4 4" stroke-width="1.6"/>
    ${followed?`<ellipse class="uncertainty" data-spread="${spread/distance}" cy="${-distance*elapsed/(seconds*1000)}"
      rx="${6+spread*elapsed/(seconds*1000)}" ry="${6+distance*.1*elapsed/(seconds*1000)}"
      fill="${color}" fill-opacity=".12" stroke-dasharray="2 3" stroke-opacity=".8"/>`:""}
    <circle data-start="${time}" data-duration="${seconds*1000}" data-length="${distance}" cy="${-distance*elapsed/(seconds*1000)}" r="4" stroke-width="2"/>
  </g>`;
}

// Prioritise the selected callsign, keep labels clear of all marker centres,
// and omit lower-priority labels where a cluster leaves too little room.
export function targets(planes, selected, trails, scale, labelsOn, view, options, base) {
  const { colours, altitudes, vectors, headings } = options;
  const [east, north] = view;
  const visible = planes
    .map((p) => ({ p, xy: coords(p, scale, view) }))
    .filter(({ xy: [x, y] }) => Math.hypot(x - 300, y - 250) <= 225);
  // Keep the selected aircraft at its reported position. Link displaced
  // markers to the original fix, including in dense stands and taxiways.
  visible.sort((a, b) => Number(b.p.id === selected) - Number(a.p.id === selected));
  const pins = [], leaders = [];
  for (const item of visible) {
    const [x, y] = item.xy;
    item.origin = item.xy;
    for (let i = 0; i < 256; i++) {
      const angle = i * 2.399963, r = 24 * Math.sqrt(i);
      const u = x + r * Math.cos(angle), v = y + r * Math.sin(angle);
      if (i && (u < 20 || u > 580 || v < 26 || v > 473)) continue;
      if (pins.some(([a, b]) => (a-u)**2 + (b-v)**2 < 36**2)) continue;
      if (i) {
        leaders.push(`<path d="M${point(x,y)}L${point(u,v)}" stroke="#bae5f9" opacity=".62"/><circle cx="${x}" cy="${y}" r="2.5" fill="#bae5f9"/>`);
        item.xy = [u, v];
      }
      break;
    }
    pins.push(item.xy);
  }
  const occupied = visible.map(({ p, xy: [x,y] }) => {
    const r = p.id === selected ? 24 : 17;
    return [x-r,y-r,x+r,y+r];
  });
  base.occupied=occupied;
  const [ax,ay] = base.airport;
  const sock=options.sock;
  const zone=sock && [sock[0]-46,sock[1]-46,sock[0]+46,sock[1]+27];
  if (zone) occupied.push(zone);
  occupied.push(
    ...(!base.ends.length ? [[ax-20,ay+10,ax+20,ay+32]] : []),
    [0, 0, 102, 68],
    [455, 0, 600, 73],
    [0, 420, 145, 500],
    [524, 420, 600, 500],
  );
  const geographyLabels = mapLabels(base, occupied);
  if (vectors || headings) {
    for (const {p, origin: [x,y]} of visible) {
      if (p.ground || p.historical || p.uncertain || !trackKnown(p.track)) continue;
      const rad = p.track * Math.PI / 180;
      const length = Math.max(headings ? 38 : 0, vectors && p.speed_kt > 0 &&
        Date.now() - Date.parse(p.observed) < 60000 ? Math.min(120,p.speed_kt * scale * 1.852 / 60) : 0);
      for (let r=20; r<length+6; r+=10) {
        const u=x+Math.sin(rad)*r, v=y-Math.cos(rad)*r;
        occupied.push([u-5,v-5,u+5,v+5]);
      }
    }
  }
  let labels = 0;
  const tails = [];
  const markers = visible
    .map(({ p, xy: [x, y], origin }) => {
      const active = p.id === selected;
      const identity=identityCheck(p);
      const [kind, , plane] = aircraftIcon(identity.type);
      const color = p.historical ? colours.history : active ? colours.selected : p.colour;
      if (vectors) tails.push(vector(p, origin, scale, color, active ? options.projection : 60,
        active && options.projection !== undefined));
      const oriented = trackKnown(p.track);
      if (headings && oriented && !p.ground && !p.historical && !p.uncertain)
        tails.push(`<path class="heading" transform="translate(${point(...origin)}) rotate(${p.track})"
          d="M0 -16V-38 M-3 -34L0 -38L3 -34" stroke="${color}" stroke-width="1.6" fill="none"/>`);
      const name = esc(displayName(p));
      const trail = trails.get(p.id) || [];
      for (let j = 1; j < trail.length; j++) {
        if (trail[j][2] || trail[j][3] || trail[j-1][3]) continue;
        const [a, b] = trail[j - 1],
          [c, d, , , , curve] = trail[j];
        const tail=curve?curve.map(q=>point(300+(q.x-east)*scale,250-(q.y-north)*scale)).join(" L"):point(300+(c-east)*scale,250-(d-north)*scale);
        tails.push(
          `<path d="M${point(300 + (a-east) * scale, 250 - (b-north) * scale)} L${tail}" class="trail" fill="none" stroke="${trail[j][4] || color}" stroke-width="${active ? 2.7 : 1.6}" opacity="${active ? 0.45 + 0.5 * j / trail.length : 0.52 * j / trail.length}" stroke-linecap="round"/>`,
        );
      }
      let tag = "";
      if (active || (labelsOn && labels < 14)) {
        const text = String(displayName(p)).slice(0, 10);
        const altitude = altitudes && !p.historical && !p.ground && Number.isFinite(p.altitude_ft)
          ? num(p.altitude_ft, " ft") : "";
        const width = Math.max(text.length * 9.2, altitude.length * 8) + 15;
        const h = altitude ? 39 : 24;
        const side = x < 350 ? 1 : -1;
        for (const dy of [0, -28, 28, -50, 50, -74, 74, -98, 98]) {
          for (const dir of [side, -side]) {
            const l = x + (dir === 1 ? 31 : -31 - width),
              t = y - h/2 + dy,
              r = l + width,
              b = t + h;
            if (l < 6 || t < 8 || r > 594 || b > 492) continue;
            if (overlaps(occupied,l,t,r,b)) continue;
            const edge=dir===1?l:r;
            if (zone && overlaps([zone],Math.min(x,edge),Math.min(y,y+dy),Math.max(x,edge),Math.max(y,y+dy))) continue;
            occupied.push([l, t, r, b]);
            labels++;
            tag = `<g class="tag" transform="translate(${point(l - x, t - y)})">
            <path d="M${dir === 1 ? 0 : width} ${h/2} L${dir === 1 ? -17 : width + 17} ${h/2 - dy}" stroke="${color}" opacity=".7"/>
            <rect width="${width}" height="${h}" rx="5" fill="${active ? color : "#071522"}" fill-opacity="${active ? 1 : 0.86}" stroke="${color}" stroke-opacity="${active ? 1 : 0.22}"/>
            <text x="${width / 2}" y="17" text-anchor="middle" fill="${active ? contrast(color) : color}" font-size="14" font-weight="700">${esc(text)}${altitude ? `<tspan class="alt" x="${width/2}" dy="15" font-size="12" font-weight="500">${altitude}</tspan>` : ""}</text>
          </g>`;
            break;
          }
          if (tag) break;
        }
      }
      return `<g class="target ${p.historical ? "historical" : ""} ${active ? "locked" : ""}" tabindex="0" data-id="${esc(p.id)}" role="button" aria-pressed="${active}" aria-label="${p.historical ? "Last seen " : ""}${name}" transform="translate(${point(x, y)})">
       <title>${p.historical ? "Last seen · " : ""}${name} · ${kind} · ${esc(p.aircraft_type)} · ${esc(p.registration)} · ID confidence ${identity.confidence}${identity.warning?" · "+esc(identity.warning):""}${oriented ? "" : " · Track unknown"}</title>
       <circle r="21" fill="transparent"/>
       ${identity.warning?'<text x="11" y="-13" font-size="15" fill="#ffd286" stroke="#061625" stroke-width="3" paint-order="stroke">⚠</text>':""}
       ${p.starred?'<text class="star-marker" x="-18" y="-13" fill="#ffcb79" stroke="#071626" stroke-width="3" paint-order="stroke" font-size="16">★</text>':""}
       ${p.historical ? '<circle r="22" stroke="#bfd0de" stroke-width="2" stroke-dasharray="5 4" fill="#081421" fill-opacity=".7"/>' : active ? `<circle r="21" stroke="${color}" stroke-width="1.3" fill="#4dffdb" fill-opacity=".12"/><circle r="25" stroke="${color}" fill="none" stroke-opacity=".5" stroke-dasharray="8 31.27" stroke-width="2"/>` : ""}
       <path class="jet${oriented ? "" : " unknown-track"}" d="${oriented ? plane : neutral}" fill-rule="${oriented ? "nonzero" : "evenodd"}" transform="${oriented ? "rotate(" + p.track + ")" : ""} scale(${active ? 1.14 : 1})" fill="${color}" stroke="#03101d" stroke-width=".9"/>
       ${tag}
    </g>`;
    })
    .reverse();
  return `<defs><clipPath id="scope"><circle cx="300" cy="250" r="224"/></clipPath></defs><g clip-path="url(#scope)">${tails.join("")}</g><g class="leaders">${leaders.join("")}</g>${geographyLabels}${markers.join("")}`;
}

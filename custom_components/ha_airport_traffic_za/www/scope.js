// Geometry is in a 600 x 500 north-up plane. All assets resolve relative to this module.
import runways from "./runways.js";
import geography from "./map.js";
import { esc } from "./ui.js";
import { aircraftIcon } from "./tracking.js";

function contrast(hex) {
  const [red, green, blue] = hex.slice(1).match(/../g).map((v) => parseInt(v, 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140 ? "#062d2f" : "#ffffff";
}

const point = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
const coords = (p, scale, [east, north]) => [
  300 + (p.east_km - east) * scale,
  250 - (p.north_km - north) * scale,
];
const track = (p) => (Number.isFinite(p.track) ? p.track : 0);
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
function runwayLayer(rows, project, scale, extensions) {
  const labels = [];
  const strips = rows.map(([a, lon, lat, b, lon2, lat2, width]) => {
    const [x, y] = project([lon, lat]), [u, v] = project([lon2, lat2]);
    const length = Math.hypot(u - x, v - y);
    const dx = (u - x) / length, dy = (v - y) / length;
    const extent = 10 * scale;
    const w = Math.max(3.5, width * scale / 1000);
    if (scale >= 12) {
      for (const [id, cx, cy] of [[a, x - 17 * dx, y - 17 * dy], [b, u + 17 * dx, v + 17 * dy]])
        labels.push(`<text x="${cx}" y="${cy + 5}">${esc(id)}</text>`);
    }
    return `<g class="runway"><title>Runway ${esc(a)} / ${esc(b)}</title>
      ${extensions ? `<path class="extension" d="M${point(x, y)}l${point(-dx * extent, -dy * extent)}M${point(u, v)}l${point(dx * extent, dy * extent)}" stroke="#8de2dc" opacity=".72" stroke-width="1.6" stroke-dasharray="6 5"/>` : ""}
      <path d="M${point(x,y)}L${point(u,v)}" stroke="#d6efff" stroke-width="${w + 2}"/>
      <path d="M${point(x,y)}L${point(u,v)}" stroke="#243f56" stroke-width="${w}"/>
    </g>`;
  });
  return strips.join("") + `<g class="runway-ends" fill="#e1f3ff" font-size="13" font-weight="700" stroke="#091726" stroke-width="4" paint-order="stroke" text-anchor="middle">${labels.join("")}</g>`;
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
  const labels = [];
  const towns = geography.places
    .map((p) => {
      const [x, y] = project(p);
      if (
        x < 45 ||
        x > 555 ||
        y < 48 ||
        y > 450 ||
        Math.hypot(x - 300, y - 250) < 36 ||
        labels.some(([u, v]) => Math.abs(u - x) < 95 && Math.abs(v - y) < 25)
      )
        return "";
      labels.push([x, y]);
      return `<text x="${x}" y="${y}" fill="#9ab6c8" text-anchor="middle" font-size="13" font-weight="500" stroke="#102333" stroke-width="3" paint-order="stroke">${esc(p[2])}</text>`;
    })
    .join("");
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
  return `<rect width="600" height="500" fill="#061326"/>
    ${relief ? `<image href="${esc(url)}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"/>` : layer("land", "#172e40", "#457084", 1.2)}
    <g opacity=".62">${layer("roads", "none", "#405c70", 0.95)}
    ${layer("rivers", "none", "#316181", 1.1)}
    ${layer("lakes", "#081f35", "#2a5674", 1)}</g>
    <defs><radialGradient id="vignette"><stop offset="53%" stop-color="#04101e" stop-opacity="0"/><stop offset="100%" stop-color="#04101e" stop-opacity=".5"/></radialGradient>
    <pattern id="lattice" width="40" height="40" patternUnits="userSpaceOnUse" x="20" y="10"><path d="M0 40V0H40" stroke="#83ddff" stroke-opacity=".14" fill="none"/></pattern></defs>
    <rect width="600" height="500" fill="url(#lattice)"/><rect width="600" height="500" fill="url(#vignette)"/>
    ${towns}
    ${strips ? runwayLayer(strips, project, scale, extensions) : ""}
    ${home ? `<g class="home" transform="translate(${point(hx,hy)})"><title>Home</title><path d="M-11 0L0-10 11 0H8V9H2V2H-2V9H-8V0Z" fill="#61f2d2" stroke="#071421" stroke-width="2"/></g>` : ""}
    ${strips && scale >= 12 ? "" : `<g transform="translate(${point(x, y)})" fill="#c5d8ff">
      <circle r="6" fill="#0d233c" stroke="#a7bcff" stroke-width="2"/>
      <path d="M0-3 3 0 0 3 -3 0Z"/>
      <text y="27" stroke="#0b1b30" paint-order="stroke" stroke-width="4" text-anchor="middle" font-size="13" font-weight="750">${esc(data.iata)}</text>
    </g>`}
    ${east || north ? `<circle cx="${300 - east * scale}" cy="${250 + north * scale}" r="${data.radius_km * scale}" stroke="#61f2d2" stroke-opacity=".5" stroke-dasharray="2 6" fill="none"/>` : ""}`;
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

// Prioritise the selected callsign, keep labels clear of all marker centres,
// and omit lower-priority labels where a cluster leaves too little room.
export function targets(planes, selected, trails, scale, labelsOn, view, colours) {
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
  const occupied = visible.map(({ xy: [x, y] }) => [
    x - 17,
    y - 17,
    x + 17,
    y + 17,
  ]);
  occupied.push(
    [280, 260, 320, 282],
    [0, 0, 102, 68],
    [495, 0, 600, 73],
    [0, 420, 145, 500],
    [524, 420, 600, 500],
  );
  let labels = 0;
  const tails = [];
  const markers = visible
    .map(({ p, xy: [x, y] }) => {
      const active = p.id === selected;
      const [kind, , plane] = aircraftIcon(p.aircraft_type);
      const color = p.historical ? colours.history : active ? colours.selected : p.colour;
      const trail = trails.get(p.id) || [];
      for (let j = 1; j < trail.length; j++) {
        const [a, b] = trail[j - 1],
          [c, d] = trail[j];
        tails.push(
          `<path d="M${point(300 + (a-east) * scale, 250 - (b-north) * scale)} L${point(300 + (c-east) * scale, 250 - (d-north) * scale)}" stroke="${color}" stroke-width="${active ? 2.7 : 1.6}" opacity="${(j / trail.length) * (active ? 0.94 : 0.52)}" stroke-linecap="round"/>`,
        );
      }
      let tag = "";
      if (active || (labelsOn && labels < 14)) {
        const text = String(p.callsign || p.id).slice(0, 10);
        const width = text.length * 9 + 15;
        const side = x < 350 ? 1 : -1;
        for (const dy of [0, -26, 26, -48, 48]) {
          for (const dir of [side, -side]) {
            const l = x + (dir === 1 ? 25 : -25 - width),
              t = y - 12 + dy,
              r = l + width,
              b = t + 24;
            if (l < 6 || t < 8 || r > 594 || b > 492) continue;
            if (
              occupied.some(
                ([a, h, c, k]) =>
                  a < r + 3 && c > l - 3 && h < b + 2 && k > t - 2,
              )
            )
              continue;
            occupied.push([l, t, r, b]);
            labels++;
            tag = `<g transform="translate(${point(l - x, t - y)})">
            <path d="M${dir === 1 ? 0 : width} 12 L${dir === 1 ? -11 : width + 11} ${12 - dy}" stroke="${color}" opacity=".7"/>
            <rect width="${width}" height="24" rx="5" fill="${active ? color : "#071522"}" fill-opacity="${active ? 1 : 0.86}" stroke="${color}" stroke-opacity="${active ? 1 : 0.22}"/>
            <text x="${width / 2}" y="17" text-anchor="middle" fill="${active ? contrast(color) : color}" font-size="14" font-weight="700">${esc(text)}</text>
          </g>`;
            break;
          }
          if (tag) break;
        }
      }
      return `<g class="target ${p.historical ? "historical" : ""} ${active ? "locked" : ""}" tabindex="0" data-id="${esc(p.id)}" role="button" aria-pressed="${active}" aria-label="${p.historical ? "Last seen " : ""}${esc(p.callsign)}" transform="translate(${point(x, y)})">
       <title>${p.historical ? "Last seen · " : ""}${esc(p.callsign)} · ${kind} · ${esc(p.aircraft_type)} · ${esc(p.registration)}</title>
       <circle r="21" fill="transparent"/>
       ${p.historical ? '<circle r="22" stroke="#bfd0de" stroke-width="2" stroke-dasharray="5 4" fill="#081421" fill-opacity=".7"/>' : active ? `<circle r="21" stroke="${color}" stroke-width="1.3" fill="#4dffdb" fill-opacity=".12"/><circle r="25" stroke="${color}" fill="none" stroke-opacity=".5" stroke-dasharray="8 31.27" stroke-width="2"/>` : ""}
       <path class="jet" d="${plane}" transform="rotate(${track(p)}) scale(${active ? 1.14 : 1})" fill="${color}" stroke="#03101d" stroke-width=".9"/>
       ${tag}
    </g>`;
    })
    .reverse();
  return `<defs><clipPath id="scope"><circle cx="300" cy="250" r="224"/></clipPath></defs><g clip-path="url(#scope)">${tails.join("")}</g><g class="leaders">${leaders.join("")}</g>${markers.join("")}`;
}

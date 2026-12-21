import { modelName } from "./aircraft.js";

// Static silhouettes, facing north in the same coordinate system as the radar.
// Only identify specialised aircraft when the type itself is distinctive.
// North-facing cabin, glass cut-out, swept rotor tips, hub and tailplane.
// Use a single path so the dial and every projected marker share the silhouette.
const rotorBody="M0 -13Q4 -13 5 -8L10 -13L12 -11L6 -5L14 2L12 4L5 -2Q4 2 1.8 3L1.3 10L6 11V13H1L0 16L-1 13H-6V11L-1.3 10L-1.8 3Q-4 2 -5 -2L-12 4L-14 2L-6 -5L-12 -11L-10 -13L-5 -8Q-4 -13 0 -13Z "+
  "M-3 -8Q0 -9 3 -8Q0 -14 -3 -8Z M-1.5 -5A1.5 1.5 0 1 0 1.5 -5A1.5 1.5 0 1 0 -1.5 -5";
const shapes = [
  ["Turboprop", /^(PC12|PC6T|C208|TBM[789]|P46T|P46M|KODI)$/,
    "M-1-14H1V-12H9V-11H2L3-5L15-2V1H3L1 10L6 12V14H-6V12L-1 10L-3 1H-15V-2L-3-5L-2-11H-9V-12H-1Z"],
  ["Twin turboprop", /^(AT[47].|DH8.|DHC6|B190|BE20|BE9L|B350|JS[34].|SF34|C408)$/,
    "M0-15Q3-14 2-4L7-3V-8H4V-9H12V-8H9V-3L16-1V2H10L9 5H7L6 2H2L1 10L6 12V14H-6V12L-1 10L-2 2H-6L-7 5H-9L-10 2H-16V-1L-9-3V-8H-12V-9H-4V-8H-7V-3L-2-4Q-3-14 0-15Z"],
  ["Helicopter", /^(R22|R44|R66)$/,
    "M-4 -7Q-4 -14 0 -14Q5 -14 4 -5L14 1L13 4L4 -2Q3 1 1 2L1 11L5 12V14H1L0 16L-1 14H-5V12L-1 11L-1 2Q-4 1 -4 -4L-14 -10L-13 -13ZM-3 -8H3Q0 -15 -3 -8Z"],
  ["Helicopter", /^(B06|B206)$/,
    "M-4 -6Q-4 -14 0 -15Q4 -14 4 -6H15V-3H4V1L1.5 4L1 11L6 12V14H1L0 16L-1 14H-6V12L-1 11L-1.5 4L-4 1V-3H-15V-6ZM-3 -9H3Q0 -16 -3 -9ZM-2 -2V1H2V-2Z"],
  ["Helicopter", /^(A139|A169|A109|S76|S92|H160)$/,
    rotorBody+" M-8 -2H-5V6H-8Z M5 -2H8V6H5Z M-2 1H2V6H-2Z"],
  ["Helicopter", /^(EC20|EC30)$/,
    "M-4 -6Q-4 -15 0 -15Q5 -15 4 -6L14 1L13 3L4 -3L2 3L1 10L5 11V13H2L0 16L-2 13H-5V11L-1 10L-2 3L-4 -3L-13 3L-14 1L-4 -6L-1 -7V-17H1V-7Z M-3 -9H3Q0 -15 -3 -9Z"],
  ["Helicopter", /^(UH1.|UH1)$/,
    "M-5 -9Q0 -16 5 -9V-5H16V-3H5V4L2 6L1 12L6 13V14H1L0 17L-1 14H-6V13L-1 12L-2 6L-5 4V-3H-16V-5H-5Z M-4 -7H4Q0 -14 -4 -7Z"],
  ["Helicopter", /^(B47|B505|CABR)$/,
    rotorBody],
  ["Helicopter", /^(EC..|H1[346][05]|AS3.|AS5.|A119|B2(12|22|30)|B4(07|12|29)|UH1.|UH1|MD52|H500|BK17|GAZL|H125|S350)$/,
    rotorBody+" M-7 -2H-5V5H-7Z M5 -2H7V5H5Z"],
  ["Light aircraft", /^(BE55|BE58|DA42|DA62|PA34|PA44|C310|C340|C402|C414|C421)$/,
    "M0-13Q2-12 2-6L6-5V-10H9V-5L15-3V0H9L8 3H7L6 0H2L1 9L7 11V13H-7V11L-1 9L-2 0H-6L-7 3H-8L-9 0H-15V-3L-9-5V-10H-6V-5L-2-6Q-2-12 0-13Z"],
  ["Light aircraft", /^(C1(20|40|50|52|62|70|72|75|77|80|82|85|88)|C2(06|07|10)|P28.|PA(18|22|24|28|32|34|44|46)|C(310|340|402|414|421)|P32.|M20.|DV20|DA(20|40|42|62)|SR2[02]|SLG.|SLH4|SVNH|JAB.|RV[0-9A-Z]{1,2}|BE(33|36|55|58)|PIVI|SAV.)$/,
    "M-2 -6 L-2 -10 Q0 -14 2 -10 L2 -6 L14 -5 V-1 L2 -1 L1 9 L6 10 V12 H-6 V10 L-1 9 L-2 -1 H-14 V-5Z"],
  ["Business jet", /^(PC24|C25[ABCM]|GLF.|GL[0-9].|G[25678]..|GLEX|LJ..|C(5..|6..|7..)|F(2TH|900|7X|8X)|E(50P|55P)|CL(30|35|60)|HDJT)$/,
    "M0 -14 Q2 -13 2 -7 V-3 L12 4 V6 L2 2 V5 H4 V9 H2 L1 10 L5 13 V14 H-5 V13 L-1 10 L-2 9 H-4 V5 H-2 V2 L-12 6 V4 L-2 -3 V-7 Q-2 -13 0 -14Z"],
  ["Freighter", /^(BLCF|A3ST|A337|A306F|B77F|B74F|B76F|A33F)$/,
    "M0 -15 Q3 -15 3 -10 V-3 L15 2 V6 L3 3 L2 10 L8 12 V14 H-8 V12 L-2 10 L-3 3 L-15 6 V2 L-3 -3 V-10 Q-3 -15 0 -15Z"],
  ["Military transport", /^(C130|C30J|A400|C17)$/,
    "M0 -15 Q3 -14 3 -7 V-4 L6 -4 V-6 H8 V-4 L11 -3 V-5 H13 V-3 L16 -2 V2 H3 L2 9 L8 12 V14 H-8 V12 L-2 9 L-3 2 H-16 V-2 L-13 -3 V-5 H-11 V-3 L-8 -4 V-6 H-6 V-4 H-3 V-7 Q-3 -14 0 -15Z"],
  ["Military aircraft", /^(F1[4568]|F35|EUFI|RFAL|SB39|HAWK|L39)$/,
    "M0 -16 L3 -3 L12 8 L3 6 L6 13 L0 11 L-6 13 L-3 6 L-12 8 L-3 -3Z"],
  ["Airliner", /^(A(31[89]|32[01]|2[01]N|19N)|BCS[13]|E75[LS]|B7[1235].|B3[789]M|E(1[3479].|2[09].)|CRJ.)$/,
    "M0-15 Q3-14 2-5 L7-2V-5H10V0L15 3V6L2 2L1 9L6 12V14L0 13L-6 14V12L-1 9L-2 2L-15 6V3L-10 0V-5H-7V-2L-2-5Q-3-14 0-15Z"],
  ["Wide-body", /^(A34[2356]|A388|B74[48])$/,
    "M0-16Q3-15 3-9V-5L6-4V-7H8V-3L11-1V-4H13V0L16 3V6L3 2L2 10L8 13V15L0 13L-8 15V13L-2 10L-3 2L-16 6V3L-13 0V-4H-11V-1L-8-3V-7H-6V-4L-3-5V-9Q-3-15 0-16Z"],
  ["Wide-body", /^(A3(0.|10|3.|4.|5.|8.)|B(74.|76.|77.|78.))$/,
    "M0 -16 Q3 -15 3 -9 V-5 L7 -3 V-6 H10 V-1 L16 3 V6 L3 2 L2 10 L8 13 V15 L0 13 L-8 15 V13 L-2 10 L-3 2 L-16 6 V3 L-10 -1 V-6 H-7 V-3 L-3 -5 V-9 Q-3 -15 0 -16Z"],
];

export function aircraftIcon(type) {
  return shapes.find(([, pattern]) => pattern.test(String(type || "").trim().toUpperCase())) ||
    ["Aircraft", null, "M0 -14 Q2 -14 2 -9 L2 -4 12 3 12 6 2 3 1.5 9 5 12 5 14 0 12 -5 14 -5 12 -1.5 9 -2 3 -12 6 -12 3 -2 -4 -2 -9 Q-2 -14 0 -14Z"];
}

export const approachLabel = {
  possible: "Possible approach", likely: "Likely approach", final: "Final approach",
};

// Advisory only. A callsign can legitimately differ from a registration.
export function readingWarning(p) {
  if (p.visitWarning) return p.visitWarning;
  const evidence=p.identity_context;
  if (evidence?.registration_changed) return "Registration differs across retained visits";
  if (evidence?.operator_conflict) return "Callsign and reported operator disagree";
  if (evidence?.type_changed && !p.corrected) return "Aircraft type differs for this registration";
  if (evidence?.rate>Math.abs(p.vertical_fpm??p.vertical??0)) {
    const warning=readingWarning({...p,identity_context:null,vertical_fpm:evidence.rate,ground:false});
    if (warning) return warning+" · Earlier in this visit";
  }
  if (evidence?.peak>(p.speed_kt??p.speed??0)) {
    const warning=readingWarning({...p,identity_context:null,speed_kt:evidence.peak,ground:false});
    if (warning) return warning+" · Earlier in this visit";
  }
  if (evidence && !p.corrected && evidence.registration_peak>Math.max(evidence.peak||0,p.speed_kt??p.speed??0)) {
    const warning=readingWarning({...p,identity_context:null,speed_kt:evidence.registration_peak,ground:false});
    if (warning) return warning+" · Same registration and type on another visit";
  }
  const speed=p.speed_kt??p.speed;
  const climb=p.vertical_fpm??p.vertical;
  const reg = String(p.registration || "").toUpperCase().replace(/-/g,"");
  const call = String(p.callsign || p.name || "").toUpperCase().trim();
  const type = String(p.aircraft_type || p.type || "").trim().toUpperCase();
  if (speed < 0 || speed > 800 || (p.ground && speed > 180))
    return "Check reported speed";
  // Conservative plausibility flags for ground speed, not flight limits.
  const family=aircraftIcon(type)[0];
  if ((/^(R22|R44|R66)$/.test(type) && speed>185) ||
      (/^(PA18|C150|C152|C172|P28A)$/.test(type) && speed>230) ||
      (family==="Helicopter" && speed>210) ||
      (family==="Light aircraft" && speed>370) ||
      (family.toLowerCase().includes("turboprop") && speed>480))
    return "Check aircraft type and speed";
  if (family==="Helicopter" && (evidence?.callsign_operator ||
      /^(SFR|GBB|LNK|SAA|KEM|ETH|UAE|BAW|DLH|QTR|KLM|SWR|AFR|FA|4Z|SA|GE|5Z)[0-9]/.test(call) ||
      /^(FlySafair|Airlink|South African Airways|LIFT|CemAir)$/i.test(p.airline||"")))
    return "Helicopter type conflicts with airline identification";
  if (!p.ground && /^(R22|R44|C150|C152|C172)$/.test(type) && Math.abs(climb)>4500)
    return "Check aircraft type and vertical rate";
  if (/^Z[STU][A-Z]{3}$/.test(call) && reg && call !== reg)
    return "Callsign differs from registration · Verify both identifiers";
  return "";
}

export function identityCheck(p) {
  const warning=readingWarning(p)||p.warning;
  const type=p.aircraft_type||p.type;
  const confidence=warning?"Low":p.corrected?"Local override":!type?"Unknown":p.registration && modelName(type)?"Reported type and registration":"Partial";
  return {warning,confidence,type:warning?null:type};
}

export function phase(p) {
  if (p.uncertain) return "Uncertain";
  if (p.flight_phase) return p.flight_phase;
  if (p.ground) return p.movement || "On ground";
  if (approachLabel[p.approach]) return approachLabel[p.approach];
  if (p.vertical_fpm > 125) return "Climbing";
  if (p.vertical_fpm < -125) return "Descending";
  if (Number.isFinite(p.vertical_fpm)) return p.altitude_ft >= 18000 ? "Likely cruise" : "Level flight";
  return p.movement || "Airborne";
}

const duration = (seconds) => seconds < 60 ? seconds + "s" :
  Math.floor(seconds / 60) + "m " + String(seconds % 60).padStart(2, "0") + "s";

export function refreshStatus(updated, interval, now = Date.now()) {
  const age = Math.max(0, Math.floor((now - Date.parse(updated)) / 1000));
  if (!Number.isFinite(age)) return { age: "", next: "" };
  const left = interval - age;
  const next = !interval ? "" : left > 0 ? "Next in " + duration(left) :
    left >= -15 ? "Updating…" : "Overdue";
  return { age: duration(age) + " ago", next, delayed: left < -15 };
}

export function radarAge(updated, interval, now) {
  const { age, next } = refreshStatus(updated, interval, now);
  return next ? age + " · " + next : age;
}

const normal = (v) => String(v ?? "").toLowerCase().replace(/[\s-]/g, "");

export function searchFlights(query, board, planes) {
  const term = normal(query);
  if (!term) return () => true;
  const routes = [...(board?.arrivals || []), ...(board?.departures || [])];
  const fields = (r) => {
    const place = (code) => board?.places?.[code];
    return [
      r.flight, r.flight_number, r.booking_code, r.callsign, r.airline,
      r.registration, r.aircraft_type, modelName(r.aircraft_type), aircraftIcon(r.aircraft_type)[0],
      r.origin, r.destination, r.city, r.airport, r.status, r.movement,
      approachLabel[r.approach], r.reported_status,
      ...[r.origin, r.destination, r.airport].flatMap((code) =>
        [place(code)?.city, place(code)?.name]),
    ].some((v) => normal(v).includes(term));
  };
  const matches = new Set([...routes, ...planes].filter((r) => r.id && fields(r)).map((r) => r.id));
  return (r) => matches.has(r.id) || fields(r);
}

export const palette = {
  approach: ["Approach", "#78ed9e"],
  climb: ["Climbing", "#70b7ff"],
  delayed: ["Delayed", "#ffab59"],
  watched: ["Watched", "#cd9cff"],
  helicopter: ["Helicopter", "#ffe365"],
  other: ["Other", "#e4f6ff"],
  history: ["Last seen", "#a4b8cf"],
  selected: ["Selected", "#64ffe1"],
};

export const categories = {
  all: "All traffic", commercial: "Commercial", light: "Private / light",
  helicopter: "Helicopters", approach: "Approaching", departing: "Departing",
  uncertain: "Uncertain", watched: "Watched", history: "Last seen",
};

// Use only an exact, unique timetable match for service-specific indicators.
export function classify(planes, timing, watches, colours) {
  const services = ["arrivals", "departures"].flatMap((direction) =>
    (timing?.[direction] || []).map((r) => ({ ...r, key: `${direction}|${r.flight}|${r.scheduled}` })));
  return planes.map((p) => {
    const matches = services.filter((r) => r.id && r.id === p.id && r.callsign === p.callsign && !r.cancelled);
    const row = matches.length === 1 ? matches[0] : null;
    // Keep reported categories searchable even when the map uses a neutral silhouette.
    const kind = aircraftIcon(p.aircraft_type)[0];
    const helicopter = kind === "Helicopter";
    const light = ["Light aircraft", "Business jet", "Turboprop"].includes(kind) || /^(BE20|BE9L|B350)$/.test(p.aircraft_type);
    const commercial = !!(p.airline || row || ["Wide-body", "Freighter", "Airliner"].includes(kind) ||
      /^(AT[47].|DH8.|B190)$/i.test(p.aircraft_type));
    const watched = watches.has(`traffic|${p.id}|${p.callsign}`) || !!(row && watches.has(row.key));
    const delayed = row?.delay_min >= 15 || /^delayed\b/i.test(row?.reported_status || "");
    const air = !p.ground && !p.uncertain && p.altitude_ft != null;
    const approach = air && !!p.approach;
    const departing = air && p.movement === "Climbing";
    const colour = watched ? "watched" : delayed ? "delayed" : helicopter ? "helicopter"
      : approach ? "approach" : departing || (air && p.vertical_fpm > 125) ? "climb" : "other";
    return { ...p, tags: { uncertain: !!p.uncertain, commercial, light, helicopter, approach, departing, watched },
      colour: colours[colour], colourLabel: palette[colour][0] };
  });
}

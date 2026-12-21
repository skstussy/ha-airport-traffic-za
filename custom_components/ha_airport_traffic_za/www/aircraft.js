// Common ICAO designators. Where several variants share a code, show the family.
const models = {
  SLH4:"Sling 4 High Wing", JABI:"Jabiru LSA / J120 family", JAB2:"Jabiru J160 / J170",
  JAB4:"Jabiru J200 / J400 family", SVNH:"Savannah MXP-740", DV20:"Diamond DA20 family",
  LJ45:"Learjet 45", PA24:"Piper Comanche", PA32:"Piper Cherokee Six family",
  BE33:"Beechcraft Debonair / Bonanza", BE55:"Beechcraft Baron 55",
  C17:"Boeing C-17 Globemaster III", E140:"Embraer ERJ 140", CRJX:"Bombardier CRJ1000",
  A169:"Leonardo AW169", B505:"Bell 505", CL35:"Bombardier Challenger 350 family",
  F2TH:"Dassault Falcon 2000", F900:"Dassault Falcon 900", F7X:"Dassault Falcon 7X",
  F8X:"Dassault Falcon 8X", HDJT:"HondaJet", SF34:"Saab 340", JS41:"Jetstream 41",
  TBM9:"Daher TBM 900 family", KODI:"Kodiak 100", P46T:"Piper Malibu Meridian",
  A306: "Airbus A300-600", A310: "Airbus A310", A338: "Airbus A330-800",
  B77F: "Boeing 777 Freighter", B74F: "Boeing 747 Freighter", B76F: "Boeing 767 Freighter",
  C408: "Cessna SkyCourier",
  GLF4: "Gulfstream IV", CL60: "Bombardier Challenger 600 family",
  PA46: "Piper PA-46", C25A: "Cessna Citation CJ2", C25B: "Cessna Citation CJ3",
  C25C: "Cessna Citation CJ4", C25M: "Cessna Citation M2",
  EC20: "Eurocopter EC120 Colibri", UH1: "Bell UH-1 Iroquois", UH1H: "Bell UH-1H Iroquois",
  H125: "Airbus H125", H145: "Airbus H145",
  A19N: "Airbus A319neo", A20N: "Airbus A320neo", A21N: "Airbus A321neo",
  B712: "Boeing 717-200", B732: "Boeing 737-200", B733: "Boeing 737-300",
  B734: "Boeing 737-400", B735: "Boeing 737-500", B736: "Boeing 737-600",
  B737: "Boeing 737-700", B738: "Boeing 737-800", B739: "Boeing 737-900",
  B37M: "Boeing 737 MAX 7", B38M: "Boeing 737 MAX 8", B39M: "Boeing 737 MAX 9",
  B744: "Boeing 747-400", B748: "Boeing 747-8", B752: "Boeing 757-200",
  B753: "Boeing 757-300", B762: "Boeing 767-200", B763: "Boeing 767-300",
  B764: "Boeing 767-400", B772: "Boeing 777-200", B773: "Boeing 777-300",
  B77L: "Boeing 777-200LR / Freighter", B77W: "Boeing 777-300ER",
  B788: "Boeing 787-8 Dreamliner", B789: "Boeing 787-9 Dreamliner",
  B78X: "Boeing 787-10 Dreamliner", BCS1: "Airbus A220-100", BCS3: "Airbus A220-300",
  A332: "Airbus A330-200", A333: "Airbus A330-300", A339: "Airbus A330-900",
  A342: "Airbus A340-200", A343: "Airbus A340-300", A345: "Airbus A340-500",
  A346: "Airbus A340-600", A359: "Airbus A350-900", A35K: "Airbus A350-1000",
  A388: "Airbus A380-800", E75L: "Embraer E175", E75S: "Embraer E175",
  E290: "Embraer E190-E2", E295: "Embraer E195-E2", E135: "Embraer ERJ 135",
  E145: "Embraer ERJ 145", CRJ2: "Bombardier CRJ100/200", CRJ7: "Bombardier CRJ700",
  CRJ9: "Bombardier CRJ900", AT43: "ATR 42", AT45: "ATR 42-500", AT46: "ATR 42-600",
  AT72: "ATR 72", AT75: "ATR 72-500", AT76: "ATR 72-600", DH8A: "Dash 8-100",
  DH8B: "Dash 8-200", DH8C: "Dash 8-300", DH8D: "Dash 8-400", DHC6: "Twin Otter",
  B190: "Beechcraft 1900", BE20: "Beechcraft King Air 200", BE9L: "Beechcraft King Air 90",
  B350: "Beechcraft King Air 350", BE58: "Beechcraft Baron 58", BE36: "Beechcraft Bonanza 36",
  PC12: "Pilatus PC-12", PC6T: "Pilatus Turbo Porter", PC24: "Pilatus PC-24",
  C208: "Cessna Caravan", C172: "Cessna 172 Skyhawk", C182: "Cessna 182 Skylane",
  C206: "Cessna 206 Stationair", C210: "Cessna 210 Centurion", C510: "Cessna Citation Mustang",
  C56X: "Cessna Citation Excel / XLS", C680: "Cessna Citation Sovereign",
  C700: "Cessna Citation Longitude", E50P: "Embraer Phenom 100", E55P: "Embraer Phenom 300",
  GLEX: "Bombardier Global Express", GLF5: "Gulfstream V family", GLF6: "Gulfstream G650 family",
  PA18: "Piper Super Cub", PA22: "Piper PA-22", PA28: "Piper Cherokee",
  P28A: "Piper PA-28", P28R: "Piper Arrow", PA34: "Piper Seneca", PA44: "Piper Seminole",
  SR20: "Cirrus SR20", SR22: "Cirrus SR22", SLG2: "Sling 2", SLG4: "Sling 4",
  B06: "Bell 206 family", B206: "Bell 206", B407: "Bell 407", B412: "Bell 412", B429: "Bell 429",
  R22: "Robinson R22", R44: "Robinson R44", R66: "Robinson R66",
  EC30: "Airbus EC130 / H130", EC35: "Airbus EC135 / H135", EC45: "Airbus EC145 / H145",
  AS50: "Airbus AS350 / H125", AS55: "Airbus AS355", A109: "Leonardo AW109",
  A139: "Leonardo AW139", S76: "Sikorsky S-76", S92: "Sikorsky S-92",
  C130: "Lockheed C-130 Hercules", C30J: "Lockheed Martin C-130J", A400: "Airbus A400M",
};

// Types with predictable model names are included in the offline index too.
export const typeCodes=Object.keys(models).concat(
  "A318 A319 A320 A321 E170 E175 E190 E195 C150 C152 C177 C180 C185 C207 C310 C340 C402 C414 C421 RV3 RV4 RV6 RV7 RV8 RV9 RV10 RV12 RV14 DA20 DA40 DA42 DA62".split(" ")
).sort();

export function modelName(type) {
  const code = String(type || "").trim().toUpperCase();
  if (Object.hasOwn(models, code)) return models[code];
  if (/^A(31[89]|32[01])$/.test(code)) return "Airbus " + code;
  if (/^E(170|175|190|195)$/.test(code)) return "Embraer " + code;
  if (/^C(150|152|177|180|185|207|310|340|402|414|421)$/.test(code)) return "Cessna " + code.slice(1);
  if (/^RV(3|4|6|7|8|9|10|12|14)$/.test(code)) return "Van’s RV-" + code.slice(2);
  if (/^DA(20|40|42|62)$/.test(code)) return "Diamond " + code;
  return "";
}

// Display fallback only. Keep the original identifiers for alerts and matches.
export function displayName(p) {
  const raw = String(p.callsign ?? p.flight ?? "").trim();
  return raw.length < 2 || /^(N\/A|UNKNOWN|NONE|NULL|[-?]+)$/i.test(raw) || raw === p.id
    ? p.registration || p.id || raw || "—" : raw;
}

export function trackKnown(value) {
  return Number.isFinite(value) && value >= 0 && value <= 360;
}

export function compass(angle) {
  return ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"]
    [Math.round((angle + 360) / 22.5) % 16];
}

export function fromHome(p, home) {
  if (!home || ![p.longitude, p.latitude, ...home].every(Number.isFinite)) return "";
  const rad = Math.PI / 180;
  const lat = home[1] * rad, dest = p.latitude * rad, lon = (p.longitude - home[0]) * rad;
  const y = Math.sin(lon) * Math.cos(dest);
  const x = Math.cos(lat) * Math.sin(dest) - Math.sin(lat) * Math.cos(dest) * Math.cos(lon);
  const distance = 6371 * Math.atan2(Math.hypot(y,x),
    Math.sin(lat) * Math.sin(dest) + Math.cos(lat) * Math.cos(dest) * Math.cos(lon));
  return distance.toFixed(1) + " km" + (distance < 0.05 ? "" : " " + compass(Math.atan2(y,x) / rad));
}

export function ageLabel(when, now = Date.now()) {
  if (!Number.isFinite(when)) return "—";
  const secs = Math.max(0, Math.floor((now - when) / 1000));
  return secs < 60 ? secs + "s ago" : Math.floor(secs / 60) + "m " + secs % 60 + "s ago";
}

export function changes(p, previous, interval) {
  const elapsed = (Date.parse(p.observed) - Date.parse(previous?.observed)) / 1000;
  if (!(elapsed > 0 && elapsed <= Math.min(1200, (interval || 210) + 120)) ||
      previous.callsign !== p.callsign || previous.registration !== p.registration ||
      p.uncertain || previous.uncertain || p.ground || previous.ground) return {};
  const change = (key) => Number.isFinite(p[key]) && Number.isFinite(previous[key])
    ? Math.round(p[key] - previous[key]) : null;
  return { altitude: change("altitude_ft"), speed: change("speed_kt") };
}

// Home country of the identified carrier, independent of departure and registration.
export const countries = {
  SKK:"TG", ATC:"TZ", UGD:"UG", SEY:"SC", RAM:"MA", AWA:"GH",
  QFA:"AU", ETD:"AE", AIC:"IN", SVA:"SA", IBE:"ES", TAP:"PT",
  AFR:"FR", BOT:"BW", MAU:"MU", LNK:"ZA", BAW:"GB", KEM:"ZA", CPA:"HK", CFG:"DE",
  DAL:"US", EDW:"CH", MSR:"EG", UAE:"AE", ETH:"ET", SFR:"ZA", KQA:"KE", KLM:"NL",
  LAM:"MZ", GBB:"ZA", DLH:"DE", PFZ:"ZM", QTR:"QA", RWD:"RW", SIA:"SG", SAA:"ZA",
  SWR:"CH", DTA:"AO", THY:"TR", UAL:"US", VIR:"GB", AZB:"ZM", VRE:"CI",
};

// Nationality marks are independent of the callsign and operating airline.
const marks = {
  ZS:"South Africa",ZT:"South Africa",ZU:"South Africa",ET:"Ethiopia",V5:"Namibia",
  A2:"Botswana","3D":"Eswatini","7P":"Lesotho","9J":"Zambia",
  C9:"Mozambique","7Q":"Malawi","5H":"Tanzania","5Y":"Kenya","5X":"Uganda",
  "9XR":"Rwanda","3B":"Mauritius","5N":"Nigeria",D2:"Angola","9S":"DR Congo",
  A6:"United Arab Emirates",A7:"Qatar",TC:"Türkiye",PH:"Netherlands",G:"United Kingdom",
  F:"France",D:"Germany",HB:"Switzerland",VH:"Australia",VT:"India",ZK:"New Zealand",
  "9V":"Singapore",EI:"Ireland",EC:"Spain",C:"Canada",CN:"Morocco",CS:"Portugal"
};

export function registry(value) {
  const reg=String(value || "").trim().toUpperCase();
  if (/^N[1-9]\d{0,4}[A-HJ-NP-Z]{0,2}$/.test(reg) && reg.length<=6) return "United States";
  if (/^Z[STU][A-Z]{3}$/.test(reg)) return "South Africa";
  if (/^Z-[A-Z]{3}$/.test(reg)) return "Zimbabwe";
  const prefix=reg.match(/^([A-Z0-9]{1,3})-[A-Z0-9]{2,5}$/)?.[1];
  return Object.hasOwn(marks,prefix)?marks[prefix]:"";
}

const families = [
  [/^A(31[89]|32[01]|19N|2[01]N)$/, "Airbus A320"],
  [/^B(73.|3[789]M)$/, "Boeing 737"],
  [/^BCS/, "Airbus A220"], [/^E(17|19|29)/, "Embraer E-Jet"],
  [/^E1[34]/, "Embraer ERJ"], [/^CRJ/, "Bombardier CRJ"], [/^DH8/, "De Havilland Dash 8"],
  [/^C(25|5|6|7)/, "Cessna Citation"], [/^F(900|2TH|7X|8X)/, "Dassault Falcon"]
];

export function airframe(type,kind) {
  const code=String(type || "").trim().toUpperCase();
  const model=modelName(code);
  if (!model) return "";
  const family=families.find(([pattern])=>pattern.test(code))?.[1] ||
    model.replace(/^(Airbus A3\d\d|Boeing 7\d7)-.*/,"$1").replace(/ family$/,"");
  const engines=/^(A34.|A388|B74.|C17)$/.test(code)?"4 jets":
    /^(C130|C30J|A400)$/.test(code)?"4 turboprops":
    /^(F900|F7X|F8X)$/.test(code)?"3 jets":
    ["Business jet","Wide-body","Airliner","Freighter"].includes(kind)?"2 jets":
    kind==="Twin turboprop"?"2 turboprops":kind==="Turboprop"?"1 turboprop":
    /^(DA42|DA62|PA34|PA44|BE55|BE58|C310|C340|C402|C414|C421)$/.test(code)?"2 piston engines":
    /^(C1..|C206|C207|C210|SLG[24]|SLH4|SVNH|RV\d+|JAB[24I]|DV20|DA20|DA40|BE33|BE36|PA24|PA32|SR2.|PA18|PA22|P28.|PA28|R22|R44)$/.test(code)?"1 piston engine":
    /^(A109|A139|A169|EC35|EC45|H145|AS55|S76|S92|B412|B429)$/.test(code)?"2 turboshafts":
    kind==="Helicopter"?"1 turboshaft":"";
  return [family!==model?family+" family":"",engines].filter(Boolean).join(" · ");
}

// Common ICAO designators. Where several variants share a code, show the family.
const models = {
  A306: "Airbus A300-600", A310: "Airbus A310", A338: "Airbus A330-800",
  B77F: "Boeing 777 Freighter", B74F: "Boeing 747 Freighter", B76F: "Boeing 767 Freighter",
  C408: "Cessna SkyCourier",
  GLF4: "Gulfstream IV", CL60: "Bombardier Challenger 600 family",
  PA46: "Piper PA-46", C25A: "Cessna Citation CJ2", C25B: "Cessna Citation CJ3",
  C25C: "Cessna Citation CJ4", C25M: "Cessna Citation M2",
  B206: "Bell 206", H125: "Airbus H125", H145: "Airbus H145",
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
  B06: "Bell 206 family", B407: "Bell 407", B412: "Bell 412", B429: "Bell 429",
  R22: "Robinson R22", R44: "Robinson R44", R66: "Robinson R66",
  EC30: "Airbus EC130 / H130", EC35: "Airbus EC135 / H135", EC45: "Airbus EC145 / H145",
  AS50: "Airbus AS350 / H125", AS55: "Airbus AS355", A109: "Leonardo AW109",
  A139: "Leonardo AW139", S76: "Sikorsky S-76", S92: "Sikorsky S-92",
  C130: "Lockheed C-130 Hercules", C30J: "Lockheed Martin C-130J", A400: "Airbus A400M",
};

export function modelName(type) {
  const code = String(type || "").trim().toUpperCase();
  if (Object.hasOwn(models, code)) return models[code];
  if (/^A(31[89]|32[01])$/.test(code)) return "Airbus " + code;
  if (/^E(170|175|190|195)$/.test(code)) return "Embraer " + code;
  if (/^C(150|152|177|180|185|207|310|340|402|414|421)$/.test(code)) return "Cessna " + code.slice(1);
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
  AFR:"FR", BOT:"BW", MAU:"MU", LNK:"ZA", BAW:"GB", KEM:"ZA", CPA:"HK", CFG:"DE",
  DAL:"US", EDW:"CH", MSR:"EG", UAE:"AE", ETH:"ET", SFR:"ZA", KQA:"KE", KLM:"NL",
  LAM:"MZ", GBB:"ZA", DLH:"DE", PFZ:"ZM", QTR:"QA", RWD:"RW", SIA:"SG", SAA:"ZA",
  SWR:"CH", DTA:"AO", THY:"TR", UAL:"US", VIR:"GB", AZB:"ZM", VRE:"CI",
};

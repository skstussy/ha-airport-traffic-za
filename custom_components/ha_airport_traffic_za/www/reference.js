// Representative configurations from published fleet and manufacturer data.
// Dimensions in metres, published seating, cruising speed and optional source.
// See docs/aircraft-reference.md for links. Never apply to measured telemetry.
const facts={
  A319:[33.8,33.86,132,"844 km/h"],
  A320:[37.6,33.86,157,"844 km/h"],
  A321:[44.5,35.8,191,"832 km/h"],
  A21N:[44.5,35.8,194,"845 km/h"],
  A332:[58.4,60.1,223,"855 km/h"],
  A333:[63.4,60.1,282,"855 km/h"],
  A359:[66.8,64.7,306,"888 km/h"],
  B738:[39.47,35.79,160,"844 km/h"],
  B739:[42.11,35.9,180,"844 km/h"],
  B712:[37.8,28.45,110,"811 km/h"],
  B752:[47.32,41.1,199,"844 km/h"],
  B753:[54.5,41,234,"844 km/h"],
  B763:[54.94,50.6,216,"844 km/h"],
  B764:[61.37,51.9,238,"845 km/h"],
  BCS1:[35,35.1,109,"829 km/h"],
  BCS3:[38.7,35.1,130,"829 km/h"],
  CRJ9:[36,24.9,70,"829 km/h"],
  A388:[72.7,79.8,469,null,"British Airways"],
  A35K:[73.79,64.75,331,null,"British Airways"],
  B77W:[73.9,64.8,297,null,"British Airways"],
  B789:[62.8,60,216,null,"British Airways"],
  SLG2:[6.675,9.165,2,"117 KTAS","Sling"],
  C172:[8.3,11,4,"124 KTAS max","Textron"],
};

export const referenceLength=code=>facts[code]?.[0];

export function reference(code) {
  if (!Object.hasOwn(facts,code)) return "";
  const [length,span,seats,cruise,source="Delta"]=facts[code];
  return `<div class="guide-facts"><span>Length <b>${length} m</b></span>
    <span>Wingspan <b>${span} m</b></span>
    <span>Seats <b>${seats}</b></span>
    ${cruise?`<span>Cruise <b>${cruise}</b></span>`:""}
    </div><small>${source} example · Configuration varies</small>`;
}

import {buildAircraft} from "./flight-models.js";
import {profile} from "./flight.js";

// Project actual airframe triangles into small lobby canvases without allocating
// an additional WebGL context for every pilot.
export function squadModels(container,list){
  const previews=[];
  for(const p of list){
    if(p.wait)continue;
    const model=buildAircraft({...profile(p.code,p.mode),...p});
    const canvas=document.createElement("canvas");canvas.width=206;canvas.height=132;
    canvas.setAttribute("aria-label",p.callsign+" · "+p.colour);
    const c=canvas.getContext("2d"),faces=[];
    for(const {name,array:a} of model.parts){
      if(name!=="body"&&name!=="rotor")continue;
      for(let i=0;i<a.length;i+=18){
        const color="rgb("+a.slice(i+3,i+6).map(n=>Math.round(Math.min(1,n)*255)).join(",")+")";
        const points=[0,6,12].map(j=>a.slice(i+j,i+j+3));
        faces.push({points,color,rotor:name==="rotor"});
      }
    }
    container.append(canvas);
    const scale=150/Math.max(model.size,model.span*2);
    previews.push(t=>{
      const rows=[];
      for(const face of faces){
        const a=t*.00056+p.seat*.75+(face.rotor?t*.011:0),s=Math.sin(a),r=Math.cos(a);
        let depth=0;
        const points=face.points.map(([x,y,z])=>{
          const d=y*r-x*s;
          depth+=d*.8-z*.57;
          return [103+scale*(x*r+y*s),60-scale*(z*.8+d*.57)];
        });
        rows.push({points,depth,color:face.color});
      }
      c.clearRect(0,0,206,132);
      for(const f of rows.sort((a,b)=>b.depth-a.depth)){
        const [a,b,d]=f.points;
        c.fillStyle=f.color;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.fill();
      }
      c.fillStyle="#a3fbd5";c.font="bold 17px monospace";c.textAlign="center";
      c.fillText(p.callsign+"  "+(p.weapon||""),103,126);
    });
  }
  const render=t=>{for(const paint of previews)paint(t);};
  render(0);return render;
}

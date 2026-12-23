import {freezeSortie,flightStore} from "./flight-assist.js";
// Serialise writes per flight. Keep explicit saves separate from recovery points.
export function recoverySlots(report){
  let active,stamp,next=0,chain=Promise.resolve();
  const slot=key=>key+".recovery13";
  const enqueue=fn=>chain=chain.then(fn).catch(()=>report("Auto save unavailable · check browser storage"));
  function checkpoint(g,icao,key,force=false){
    if(!g?.lifted||g.down||g.trial||g.scene||g.pilots||g.second||g.competitive||g.result)return;
    if(active!==g){active=g;stamp=-1;next=0;}
    if(!force&&g.t<next&&stamp===g.checkpoint)return;
    stamp=g.checkpoint;next=g.t+20;
    try{
      const item=freezeSortie(g,icao);item.at=Date.now();
      enqueue(()=>flightStore(slot(key),"save",item));
    }catch{report("Could not save this checkpoint");}
  }
  return {checkpoint,flush:()=>chain,slot,
    finish(g,key){if(active===g||g.fromAuto){active=null;return enqueue(()=>flightStore(slot(key),"clear"));}return chain;}};
}
export function operationsBoard(canvas,field,chapter,progress,count){
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  c.fillStyle="#051a28";c.fillRect(0,0,w,h);
  c.strokeStyle="#103848";c.lineWidth=1;
  for(let x=0;x<w;x+=24){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
  for(let y=0;y<h;y+=24){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
  const p=field[0];
  c.save();c.translate(w*.27,h*.54);c.rotate(p.angle);
  for(let n=1;n<=3;n++){c.beginPath();c.arc(0,0,n*24,0,7);c.strokeStyle="#225061";c.stroke();}
  c.fillStyle="#a8fff0";c.fillRect(-3,-21,6,39);c.strokeStyle="#ffac56";c.setLineDash([5,4]);
  c.beginPath();c.moveTo(0,-24);c.lineTo(0,-65);c.stroke();
  for(let i=0;i<Math.min(4,chapter?.team?.length||0);i++){
    const a=(i%2?1:-1)*(.16+.34*i);c.beginPath();c.arc(60*Math.sin(a),-60*Math.cos(a),4,0,7);c.fillStyle="#ff9275";c.fill();
  }
  c.restore();c.textAlign="left";c.fillStyle="#79f3cf";c.font="bold 15px monospace";
  c.fillText("MISSION BRIEF  /  RWY "+p.end,w*.51,34);
  c.fillStyle="#f0f7ff";c.font="bold 19px system-ui";c.fillText(chapter?.title||"Local flight",w*.51,67,w*.46);
  c.font="15px monospace";c.fillStyle="#aac8dd";c.fillText(count+" / 4 pilots",w*.51,98);
  c.fillText("Host campaign · "+progress+" / 45",w*.51,123,w*.46);
}
export function rollingInterval(guest,rtt,load){
  return (guest?76:90)+Math.min(87,Math.max(0,(rtt-145)*.27))+Math.min(48,load*16);
}

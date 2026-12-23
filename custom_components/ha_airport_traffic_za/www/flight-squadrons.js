// Patches reference a periodic complete snapshot, never another patch.
// A missing baseline costs at most one refresh interval on an active connection.
export function squadCodec(){
  let sent,received,sequence=0,base=0,last=0;
  const stringify=v=>JSON.stringify(v,(k,n)=>typeof n==="number"?Math.round(n*(/^(x|y|z|vx|vy|vz)$/.test(k)?100:10000))/(/^(x|y|z|vx|vy|vz)$/.test(k)?100:10000):n);
  function diff(a,b){
    if(a===b)return;
    if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return [b];
    const keys=Object.keys(b);
    if(Object.keys(a).length!==keys.length||keys.some(k=>!Object.hasOwn(a,k)))return [b];
    let patch;
    for(const k of keys){
      const v=diff(a[k],b[k]);if(v===undefined)continue;
      patch??=Object.create(null);patch[k]=Array.isArray(v)&&typeof v[0]!=="object"?v[0]:v;
    }
    return patch;
  }
  function apply(a,p){
    if(p===null||typeof p!=="object")return p;
    if(Array.isArray(p))return p[0];
    for(const k of Object.keys(p))if(Object.hasOwn(a,k))a[k]=apply(a[k],p[k]);
    return a;
  }
  return {
    send(value,force){
      const seq=++sequence,raw=stringify(value),body=JSON.parse(raw);
      if(!force&&sent&&seq-sent.seq<8&&Object.keys(body).join()===sent.keys){
        const patch=JSON.stringify({seq,base:sent.seq,changes:diff(sent.body,body)||{}});
        if(patch.length<raw.length)return patch;
      }
      sent={seq,keys:Object.keys(body).join(),body};
      return JSON.stringify({seq,full:body});
    },
    read(packet){
      if(!packet.seq)return packet;
      if(packet.seq<=last)return;
      if(packet.full){received=packet.full;base=packet.seq;}
      else if(packet.base!==base||!received)return;
      last=packet.seq;
      const body=structuredClone(received);
      return packet.full?body:apply(body,packet.changes);
    }
  };
}
export function squadIdentity(find,key){
  const name=find(".unit12"),badge=find(".emblem12"),fill=find(".fill12");
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved){name.value=saved.name;badge.value=saved.badge;fill.checked=!!saved.fill;}
  }catch{}
  const value=()=>({name:name.value.replace(/[^a-z0-9 -]/ig,"").trim().slice(0,16),badge:badge.value,fill:fill.checked});
  for(const control of [name,badge,fill])control.addEventListener("change",()=>{try{localStorage.setItem(key,JSON.stringify(value()));}catch{}});
  return ()=>{const s=value();return {unit:s.name?s.badge+" "+s.name:"",fill:s.fill};};
}

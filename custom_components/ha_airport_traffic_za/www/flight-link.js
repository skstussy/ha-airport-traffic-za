import {rollingInterval} from "./flight-hangar.js";
import {squadCodec} from "./flight-squadrons.js";
import {packRoom,unpackRoom} from "./flight-command.js";
// Home Assistant uses the dashboard's existing authenticated websocket. The standalone
// file exchanges the same packets between windows within a single browser profile.
export function roomCode(){
  const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>alphabet[v%32]).join("");
}
export function roomLink(card,airport,room,host,receive,lost){
  const hass=card._hass,id=roomCode()+roomCode();
  const codec=squadCodec();
  const peers=new Map(),echoes={};
  let channel,unsubscribe,closed=false,busy=0,seat=0,paired=false,offlineAt=0;
  let last=performance.now(),latency=0,full=true,load=0;
  const fail=reason=>{if(!closed){close();lost(reason);}};
  function deliver({kind,data}){
    if(closed)return;
    // A promoted host may still receive the old host's queued shutdown.
    // Guest exits are reported to the HA host as "departed" instead.
    if(host&&hass&&kind==="left")return;
    if(kind==="left")return hass&&paired?disconnect():fail("Host disconnected.");
    if(kind==="seat"){seat=Number(data);return;}
    if(kind==="joined")full=true;
    if(kind==="joined"||kind==="setup")paired=true;
    last=performance.now();
    if(kind==="ping"){
      if(!host&&data)try{const echo=JSON.parse(data)?.echo?.[seat];if(echo)latency=Math.round(last-echo);}catch{}
      if(host&&data)try{const ping=JSON.parse(data);if(ping?.seat)echoes[ping.seat]=ping.time;}catch{}
      return;
    }
    try{
      let source=0;
      if(host&&(kind==="input"||kind==="ready")){
        source=Number(data[0]);data=data.slice(2);
        if(![1,2,3].includes(source))return;
      }
      const body=data?JSON.parse(data):null;
      if(kind==="setup"&&body?.closed)return host?undefined:fail("Host disconnected.");
      if(kind==="frame"||kind==="end"){
        const decoded=codec.read(body);if(!decoded)return;
        const frame=unpackRoom(decoded,seat);
        if(!frame)return;
        if(frame.echo)latency=Math.round(last-frame.echo);
        return receive(kind,frame,seat);
      }
      if(host&&kind==="input"&&Number.isFinite(body?.lag))latency=Math.round(.85*latency+.15*Math.min(body.lag,900));
      receive(kind,body,source||seat);
    }catch{fail("Flight data could not be read. Create a new room.");}
  }
  function send(kind,value){
    if(closed||offlineAt)return false;
    if(busy>=3&&(kind==="frame"||kind==="input"))return false;
    if(kind==="input")value={...value,echo:performance.now(),lag:latency};
    if(kind==="start"||kind==="resume")full=true;
    if(kind==="frame"||kind==="end")value=packRoom(value);
    const data=(kind==="frame"||kind==="end")?codec.send(value,full||kind==="end"):value===undefined?"":JSON.stringify(value,(_,n)=>typeof n==="number"?Math.round(n*10000)/10000:n);
    if(kind==="frame")full=false;
    if(channel)channel.postMessage({id,host,kind,data});
    else{
      load=.8*load+.2*busy;busy++;
      card._hass.callWS({type:"ha_airport_traffic_za/skyshield_send",kind,data})
        .catch(()=>{if(!closed&&!offlineAt)disconnect();}).finally(()=>busy--);
    }
    return true;
  }
  function disconnect(){
    if(offlineAt||closed)return;
    offlineAt=performance.now();receive("offline");
    if(unsubscribe)Promise.resolve().then(unsubscribe).catch(()=>{});
    unsubscribe=null;
  }
  const timer=setInterval(async()=>{
    if(!card.isConnected)return close();
    const now=performance.now();
    if(hass&&card._hass.connected===false)disconnect();
    if(offlineAt){
      if(!hass)return fail("Host disconnected.");
      if(now-offlineAt>30000)return fail("Reconnect timed out. Create a new room.");
      if(card._hass.connected!==false&&!busy){
        busy++;
        try{await subscribe();full=true;offlineAt=0;last=performance.now();receive("online");}
        catch{/* Host and guests may reconnect in a different order. */}
        finally{busy--;}
      }
      return;
    }
    if(!host&&now-last>19000){
      if(hass&&paired)return disconnect();
      return fail("No response. Check the airport and room code.");
    }
    if(channel&&host)for(const [key,p] of peers){
      if(now-p.last>19000){peers.delete(key);deliver({kind:"departed",data:String(p.seat)});}
    }
    if(paired)send("ping",host?{echo:echoes}:{seat,time:performance.now()});
    else if(channel&&!host)send("join");
  },2000);
  function close(){
    clearInterval(timer);
    if(closed)return;
    if(channel&&paired)send("left");
    else if(host&&paired&&unsubscribe)send("setup",{closed:true});
    closed=true;channel?.close();
    if(unsubscribe)Promise.resolve().then(unsubscribe).catch(()=>{});
  }
  async function subscribe(){
    unsubscribe=await card._hass.connection.subscribeMessage(deliver,{
      type:"ha_airport_traffic_za/skyshield_join",airport,room,host
    },{resubscribe:false});
    if(closed)await unsubscribe();
  }
  async function open(){
    if(hass)return subscribe();
    channel=new BroadcastChannel("skyshield13-"+airport+"-"+room);
    channel.onmessage=({data:p})=>{
      if(!p||p.id===id||p.peer&&p.peer!==id)return;
      if(host){
        if(p.host)return;
        let guest=peers.get(p.id);
        if(p.kind==="join"){
          const number=guest?.seat||[1,2,3].find(n=>![...peers.values()].some(v=>v.seat===n));
          if(!number){channel.postMessage({id,host,peer:p.id,kind:"full"});return;}
          peers.set(p.id,{seat:number,last:performance.now()});
          channel.postMessage({id,host,peer:p.id,kind:"seat",data:String(number)});
          deliver({kind:"joined",data:String(number)});return;
        }
        if(!guest)return;
        guest.last=performance.now();
        if(p.kind==="left"){peers.delete(p.id);deliver({kind:"departed",data:String(guest.seat)});return;}
        if(["ready","input"].includes(p.kind))p.data=guest.seat+":"+p.data;
        else if(!["pause","resume","hangar","ping"].includes(p.kind))return;
      }else{
        if(!p.host&&!["pause","resume","hangar"].includes(p.kind))return;
        if(p.kind==="full")return fail("Room full.");
      }
      deliver(p);
    };
    if(!host)send("join");
  }
  return {host,room,send,open,close,refresh(){full=true;},get interval(){return rollingInterval(!host,latency,load);},get latency(){return latency;},get seat(){return seat;}};
}

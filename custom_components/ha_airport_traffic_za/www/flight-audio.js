// Synthesis runs only inside a user-started flight. No sample downloads.
export function sound() {
  let ctx,master,engine,rumble,mod,depth,volume,noise,wind,drone,hum;
  let nextRadio=0,spool=0;
  let mixLevels=[.8,.8,.8,.8],bus=1,nextChop=0,nextWarning=0,previousSpeed=0,passed=false;
  let level=.7,music=true,nextBeat=0,beat=0;
  function rush(high,low,length,gain,delay=0,pan=0){
    if(!ctx||ctx.state!=="running"||!mixLevels[bus])return;
    gain*=mixLevels[bus];
    const t=ctx.currentTime+delay,s=ctx.createBufferSource(),amp=ctx.createGain();
    s.buffer=noise;s.loop=true;
    const filter=ctx.createBiquadFilter();filter.type="lowpass";
    filter.frequency.setValueAtTime(high,t);filter.frequency.exponentialRampToValueAtTime(low,t+length);
    amp.gain.setValueAtTime(.001,t);amp.gain.linearRampToValueAtTime(gain,t+.014);
    amp.gain.exponentialRampToValueAtTime(.001,t+length);
    s.connect(filter).connect(amp);
    if(ctx.createStereoPanner){
      const side=ctx.createStereoPanner();side.pan.value=pan; amp.connect(side).connect(master);
    }else amp.connect(master);
    s.start(t);s.stop(t+length);
  }
  function tone(start,end,duration,type="sine",gain=.32,delay=0) {
    if(!ctx||ctx.state!=="running"||!mixLevels[bus])return;
    gain*=mixLevels[bus];
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),v=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    v.gain.setValueAtTime(gain,t);v.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.connect(v).connect(master);o.start(t);o.stop(t+duration);
  }
  return {
    mix(value,enabled,levels){
      if(levels)mixLevels=levels;
      level=value;music=enabled;
      if(ctx)master.gain.setTargetAtTime(level*.32,ctx.currentTime,.025);
    },
    start(){
      if(!window.AudioContext)return;
      if(!ctx){
        ctx=new AudioContext();
        master=ctx.createGain();master.gain.value=level*.32;
        const limiter=ctx.createDynamicsCompressor();
        master.connect(limiter).connect(ctx.destination);
        engine=ctx.createOscillator();engine.type="triangle";
        volume=ctx.createGain();volume.gain.value=.06;engine.connect(volume).connect(master);engine.start();
        mod=ctx.createOscillator();depth=ctx.createGain();depth.gain.value=.055*mixLevels[0];
        mod.connect(depth).connect(volume.gain);mod.start();
        const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data=buf.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        noise=buf;
        wind=ctx.createGain();wind.gain.value=0;
        drone=ctx.createGain();drone.gain.value=0;
        hum=ctx.createOscillator();hum.frequency.value=51;hum.type="sawtooth";
        const resonator=ctx.createBiquadFilter();resonator.frequency.value=144;
        hum.connect(resonator).connect(drone).connect(master);hum.start();
        const n=ctx.createBufferSource();n.buffer=buf;n.loop=true;
        rumble=ctx.createBiquadFilter();rumble.type="lowpass";n.connect(rumble).connect(volume);n.start();
        const air=ctx.createBiquadFilter();air.type="bandpass";air.frequency.value=670;
        n.connect(air).connect(wind).connect(master);
      }
      ctx.resume().catch(()=>{});
    },
    update(g){
      if(!ctx)return;
      const t=ctx.currentTime;
      spool+=(g.power-spool)*.12;
      engine.frequency.setTargetAtTime(((g.jet?110:35)+spool*(g.jet?165:55))*([1,1.13,.81,1.24,.91,.73,.87,.69,1.38][g.kit]||1)*(g.doppler||1),t,.12);
      depth.gain.setTargetAtTime(.055*mixLevels[0],t,.1);
      volume.gain.setTargetAtTime(mixLevels[0]*(g.afterburner?.39:.06+g.power*.18),t,.12);
      mod.frequency.value=g.rotor?9+g.power*4:36;
      bus=0;
      if(g.rotor&&t>nextChop){
        nextChop=t+.135-.06*spool;
        rush(315,67,.087,.5+g.power*.7,0,Math.sin(g.rotorAngle)*.37);
      }
      const friend=g.partners?.find(p=>!p.down&&Math.hypot(p.x-g.x,p.y-g.y,p.z-g.z)<175&&Math.abs(p.speed-g.speed)>80);
      if(friend&&!passed){
        const pan=Math.sin(Math.atan2(friend.x-g.x,friend.y-g.y)-g.heading);
        rush(1100,90,1.4,1.6,0,pan);tone(490,98,1.4,"triangle",.27);
      }
      passed=!!friend;
      if(previousSpeed<343&&g.speed>=343){rush(510,39,1.8,2);tone(110,24,1.7,"triangle",1.5);}
      previousSpeed=g.speed;
      bus=3;
      if(g.air&&t>nextRadio){
        nextRadio=t+18; rush(950,740,.29,.056);tone(820,770,.09,"sine",.036);
      }
      if(g.alert&&t>nextWarning){
        const d=Math.hypot(g.alert.x-g.x,g.alert.y-g.y);
        nextWarning=t+(d>340?.56:.2);tone(1220,1120,.13,"sine",.36);
      }
      rumble.frequency.value=280+Math.abs(g.speed)*15;
      const b=g.wave===4?g.carrier:null;
      const d=b?Math.hypot(b.x-g.x,b.y-g.y):Infinity;
      const intensity=Math.max(0,1-d/2450);
      const gust=g.weather==="Storm"?.15:0;
      wind.gain.setTargetAtTime(mixLevels[0]*(.001+gust+Math.abs(g.speed)*.00095+intensity*.38),t,.17);
      drone.gain.setTargetAtTime((g.win?0:intensity)*.29*mixLevels[1],t,.3);
      hum.frequency.setTargetAtTime(40+intensity*16+Math.sin(t*2)*2,t,.12);
      // Schedule at most one beat per frame after a pause or dropped frame.
      bus=2;
      if(music&&g.soundStyle!=="Off"&&g.air&&!g.result&&t>=nextBeat){
        const intense=!!b||!!g.alert;
        const interval=g.soundStyle==="Ambient"?.84:g.soundStyle==="Pursuit"?.245:intense?.32:.57;
        nextBeat=t+interval;
        const note=(g.soundStyle==="Ambient"?[65.41,98,146.83,164.81,130.81,98,73.42,110]:g.soundStyle==="Pursuit"?[55,55,82.41,55,65.41,98,73.42,73.42]:[55,82.41,110,130.81,98,73.42,82.41,65.41])[beat%8];
        tone(note,note,interval*2.6,"triangle",intense?.18:.105);
        if(g.movie||g.cell){
          const chord=beat%16<8?110:98;
          if(beat%8===0)for(const interval12 of [1,1.5,2.003,2.38]){
            const pitch=chord*interval12;
            tone(pitch*.991,pitch,interval*8,"triangle",.057);
          }
          if(beat%2===0){
            const horn=chord*[2,2.38,3,3.56][(beat>>1)%4];
            tone(horn*.98,horn,interval*1.84,"triangle",.078);
            tone(94,34,.27,"sine",.19);
          }
        }
        if(beat%4===0){
          tone(note*2,note*2,1.5,"sine",.095);
          tone(note*3,note*3,1.9,"sine",.06,.05);
          if(intense)tone(115,39,.22,"sine",.4);
        }
        beat++;
      }
    },
    effect(n,where){
      bus=["radio","ready","gate","incoming","lock","wave","success"].includes(n)?3:1;
      if(n==="radio"){rush(2900,800,.25,.21);tone(580,580,.14,"sine",.21);tone(820,820,.16,"sine",.2,.14);return;}
      if(n==="boom"&&where){
        const attenuation=Math.max(.06,1/(1+where.range/750));
        rush(1100,60,1.8,1.82*attenuation,Math.min(.6,where.range/5000),where.pan);
        tone(91,26,.85,"triangle",.69*attenuation);return;
      }
      if(n==="thunder"){
        rush(480,67,3,.93);rush(210,52,3.7,1.2,.31);tone(70,31,2.8,"triangle",.48);
      }else if(n==="gate"){
        tone(440,660,.16);tone(880,880,.31,"sine",.18,.09);
      }else if(n==="charge"){
        tone(103,960,2.96,"sawtooth",.19);rush(110,2300,2.7,.63);
        for(let i=0;i<5;i++)tone(444+i*110,570+i*100,.19,"sine",.35,i*.56);
      }else if(n==="collapse"||n==="rupture"||n==="detonate"){
        const main=n==="detonate";
        rush(main?3800:1600,46,main?3:1.3,1.65);
        tone(main?119:155,31,main?3.2:.9,"triangle",.93);
        for(let i=0;i<6;i++)rush(2800,154,.76,.55,i*.11,i%2?.86:-.86);
      }else if(n==="gear"){tone(92,57,.57,"triangle");tone(144,49,.17,"square",.23,1.29);}
      else if(n==="reveal"){
        rush(1360,180,2.5,.61,0,-.65);rush(900,140,2.9,.65,.32,.65);
        tone(146,73,3.4,"triangle",.57);tone(220,110,3.5,"triangle",.38,.17);
        tone(95,26,3,"sawtooth",.34);tone(196,43,2.6,"triangle",.55,.12);
      }else if(n==="gun"){
        rush(5100,460,.13,.74);
        tone(195,33,.09,"sawtooth",.6);tone(1050,98,.044,"square",.17);
      }else if(n==="missile"){
        rush(3300,290,1.4,1.13);
        tone(115,1400,.62,"sawtooth",.3);tone(250,64,.8,"triangle",.55);
      }else if(n==="lock"){tone(1000,1000,.11);tone(1250,1250,.14,"sine",.25,.11);}
      else if(n==="boom"||n==="damage"){
        rush(1500,90,n==="boom"?1.5:.49,1.45);
        for(let i=0;i<5;i++)tone(65+Math.random()*150,18,n==="boom"?1.1:.36,"sawtooth",.37,i*.025);
      }else if(n==="flare"){tone(1650,120,.5,"sawtooth",.16);tone(950,85,.45,"triangle",.22,.12);}
      else if(n==="incoming"){for(let i=0;i<3;i++)tone(620,960,.12,"square",.09,i*.2);}
      else if(n==="shield"){tone(330,85,.19,"sine",.42);tone(910,370,.1,"triangle",.24);}
      else if(n==="wave")tone(220,90,.65,"square",.12);
      else [440,660,880].forEach((hz,i)=>tone(hz,hz,.4,"sine",.26,i*.12));
    },
    capture(){
      if(!ctx)return;
      const node=ctx.createMediaStreamDestination();
      master.connect(node);
      return node.stream;
    },
    pause(){ctx?.suspend().catch(()=>{});},
    close(){ctx?.close().catch(()=>{});ctx=null;beat=nextBeat=nextChop=previousSpeed=nextWarning=0;}
  };
}

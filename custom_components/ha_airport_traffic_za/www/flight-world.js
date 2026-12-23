import {landscape13} from "./flight-landscape.js";
import {district,rescueModel} from "./flight-scenery.js";
import {profile} from "./flight.js";
import {buildInvaders} from "./flight-invaders.js";
import {species} from "./flight-combat.js";
import {buildAircraft} from "./flight-models.js";
import {viewFrame,partPose} from "./flight-view.js";
// Local metres. The sky uses the same camera basis as the depth-tested landscape.
const vertex=`#version 300 es
in vec3 position, tint;
in vec4 cluster13;
uniform vec3 eye, offset;
uniform mat3 basis, pose;
uniform vec2 pan;
uniform float local;
uniform vec3 sunlight;
uniform float floorZ;
uniform vec2 lens, model;
uniform float sky;
out vec3 colour, world, objectPoint;
void main(){
  colour=tint;objectPoint=position;
  if(sky>0.){
    world=transpose(basis)*vec3((position.xy-pan)/lens,1.);
    gl_Position=vec4(position.xy,1.,1.);
  }else{
    world=offset+(local>0.?pose*position:vec3(position.x*model.y+position.y*model.x,position.y*model.y-position.x*model.x,position.z));
    if(cluster13.w>0.)world=world*cluster13.w+cluster13.xyz;
    if(local==2.){
      world-=sunlight*(world.z-floorZ)/max(sunlight.z,.18);
      world.z=floorZ;
    }
    vec3 p=basis*(world-eye);
    gl_Position=vec4(p.xy*lens+pan*p.z,p.z*1.00002-1.0,p.z);
  }
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 colour, world, objectPoint;
uniform vec3 finish;
uniform vec3 eye;
uniform float sky,clock;
uniform vec4 storm;
uniform vec3 sunlight;
uniform float local;
uniform vec2 weather;
uniform float impact;
uniform vec4 atmosphere; // night, detail, dawn, damage to airport
uniform vec3 terminal;
uniform vec2 tower;
uniform sampler2D grain, background;
uniform float sensor13;
uniform vec4 plume, renderPrefs;
out vec4 pixel;
float noise(vec2 p){return texture(grain,p).r;}
void main(){
  if(sky>1.5){
    vec2 uv=(gl_FragCoord.xy-plume.xy)/plume.z;
    float strength=1.-smoothstep(.08,.47,length(uv-.5));
    float wobble=noise(uv*vec2(.017,.093)+vec2(clock*.09,-clock*.54))-.5;
    vec2 bend=vec2(wobble,sin(uv.y*51.+clock*33.)*.28)*strength*plume.w;
    pixel=texture(background,uv+bend);
    return;
  }
  vec3 light=normalize(sunlight);
  float dusk=weather.x,rain=weather.y;
  float night=atmosphere.x,quality=atmosphere.y;
  float bolt=rain*pow(max(0.,cos(clock*1.39)*sin(clock*2.12)),20.);
  if(local==2.){pixel=vec4(.036,.052,.08,.47);return;}
  vec3 ray=normalize(sky>0.?world:world-eye);
  float sun=max(0.,dot(ray,light));
  vec3 fog=vec3(.82,.86,.89)+vec3(.23,.09,.02)*pow(sun,9.);
  fog=mix(fog,mix(vec3(.92,.52,.36),vec3(1.,.82,.46),pow(sun,8.)),dusk);
  fog=mix(fog,vec3(.47,.56,.64)+bolt*.45,rain);
  vec3 c=colour;
  if(sky>0.){
    c=mix(fog,mix(vec3(.036,.22,.47),vec3(.07,.079,.255),dusk),pow(max(0.,ray.z),.46));
    if(ray.z>0.){
      vec2 p=ray.xy/(ray.z+.03)*.024+clock*.00024;
      float f=noise(p)*.56+noise(p*2.3)*.25+noise(p*5.)*.12+noise(p*11.)*.07;
      c=mix(c,mix(vec3(.67,.73,.84),vec3(1.,.985,.93),smoothstep(.5,.74,f)),
        smoothstep(.49,.68,f)*smoothstep(.0,.24,ray.z)*.93);
      c=mix(c,c*vec3(1.,.75,.65)+vec3(.11,.015,.012)*sun,dusk*.91);
      c=mix(c,vec3(.18,.25,.35)+vec3(.42,.42,.4)*f, rain*smoothstep(0.,.26,ray.z));
      c+=(1.-rain)*vec3(1.,.8,.52)*(.33*pow(sun,48.)+.7*pow(sun,740.)+smoothstep(.9996,.9998,sun));
    }
  }else{
    float d=distance(world,eye);
    vec2 uv=world.xy;
    if(local>0.){
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      float diffuse=max(.0,dot(n,light));
      float edge=pow(1.-abs(dot(n,ray)),3.);
      float gloss=pow(max(.0,dot(reflect(ray,n),light)),22.);
      if(c.r<1.05){
        vec3 skyLight=vec3(.46,.54,.66)+n.z*.17;
        c*=skyLight+mix(vec3(.62,.59,.52),vec3(.94,.41,.2),dusk)*diffuse;
        c+=vec3(.24,.31,.42)*edge+gloss*.32;
        if(local==1.){
          vec2 uv=objectPoint.xy+objectPoint.z*vec2(.49,1.36);
          float coat=noise(uv*.0037)+.19*noise(uv*.011);
          if(finish.y>.1&&d<100.){
            vec2 panel=fract(uv*2.8)-.5;
            float hole=1.-smoothstep(.036,.092,length(panel));
            c*=1.-.9*hole*step(1.-finish.y*.37,noise((floor(uv*2.8)+.5)/256.));
          }
          if(finish.x==4.)c=mix(c,mix(vec3(.02,.08,.22),vec3(.06,.96,.73),smoothstep(.35,.8,sin(uv.x*1.3+uv.y*.92))),.65);
          if(finish.x==1.)c=mix(c,coat>.64?vec3(.16,.23,.095):vec3(.52,.43,.21),.46);
          if(finish.x==2.&&abs(uv.y+3.55)<.61)c=mix(c,uv.y< -3.6?vec3(.07,.38,.2):vec3(.94,.68,.08),.86);
          if(finish.x==3.)c*=.66+.56*step(.48,noise((floor(uv*3.)+.5)/256.));
          float seam=min(abs(fract(uv.x*.82)-.5),abs(fract(uv.y*.75)-.5));
          c*=1.-.15*(1.-smoothstep(.003,.016,seam))*(1.-smoothstep(19.,53.,d));
          c+=mix(vec3(.15,.32,.54),vec3(.94,.73,.56),dusk)*smoothstep(.07,.68,reflect(ray,n).z)*.14;
          c*=1.-.79*finish.y*smoothstep(.47,.82,coat);
          c+=vec3(.18,.41,.6)*gloss*.6;
          if(colour.b>colour.r*1.52&&colour.r<.23){
            vec3 refl=reflect(ray,n);
            float horizon=smoothstep(-.04,.06,refl.z);
            c+=mix(vec3(.05,.08,.07),vec3(.13,.34,.56),horizon)*(.26+edge);
            c+=vec3(1.,.83,.56)*pow(max(0.,dot(refl,light)),60.);
          }
        }
      }
    }else if(c.b<0.){
      c.b=-c.b;
      if(c.r<.09){
        float wave=noise(uv*vec2(.00028,.0017)+clock*.002);
        float ripples=noise(uv*vec2(.001,.006)-clock*.003);
        float shimmer=smoothstep(.58,.81,.56*wave+.44*ripples);
        c=mix(vec3(.02,.145,.23),vec3(.08,.48,.55),wave);
        float swell=.5+.5*sin(uv.x*.052+uv.y*.085+3.6*wave+clock*1.65);
        c+=vec3(.14,.27,.28)*smoothstep(.84,1.,swell)*smoothstep(.51,.73,ripples);
        float crest=smoothstep(.55,.94,.56*wave+.3*ripples+.19*swell);
        c+=vec3(.48,.64,.63)*crest*shimmer;
        float reflection=pow(1.-abs(ray.z),3.)*renderPrefs.w;
        c=mix(c,fog,reflection*.65);
        c+=vec3(1.,.82,.63)*pow(max(0.,dot(reflect(ray,vec3(0.,0.,1.)),light)),26.)*(.44+shimmer*.92);
        vec3 waveN=normalize(vec3((wave-.5)*.21,(ripples-.5)*.27,1.));
        vec3 reflected=reflect(ray,waveN);
        float glare=pow(max(0.,dot(reflected,light)),132.)*renderPrefs.w;
        if(renderPrefs.w>.8){
          vec2 skyUV=(eye.xy+reflected.xy*780./max(.1,reflected.z)+clock*vec2(18.,6.))*.000012;
          c+=.23*reflection*smoothstep(.48,.68,noise(skyUV)*.7+noise(skyUV*3.3)*.3);
        }
        c+=mix(vec3(.33,.51,.68),vec3(.89,.58,.36),dusk)*reflection*.26+glare*vec3(1.,.89,.64);
        if(quality>.72){
          float breakers=smoothstep(.71,.9,wave*.54+ripples*.46+.09*sin(uv.y*.085+clock*1.15));
          c=mix(c,vec3(.82,.96,1.),breakers*(colour.r>.069?.79:.25));
          c+=.08*noise(reflected.xy*.1+clock*.0007);
        }
        c+=.14*shimmer+.18*smoothstep(.76,.89,ripples*.51+wave*.49);
      }else{
        vec2 city=mat2(.92,.39,-.39,.92)*uv;
        vec2 block=city/vec2(163.,215.);
        float field=noise((floor(block)+.5)/256.);
        float patches=noise(uv*.00017);
        float grass=noise(uv*.012);
        c=mix(c,vec3(.54,.45,.21),.58*field);
        c*=.48+.54*field+.38*patches+.22*grass+.09*noise(uv*.09);
        vec2 road=abs(fract(block+.5)-.5)*vec2(163.,215.);
        float curb=min(road.x,road.y);
        float detail=1.-smoothstep(3800.,10500.,length(uv));
        float outer=smoothstep(520.,1650.,length(uv));
        float grid=detail*outer*(1.-smoothstep(4.,6.+d*.0004,curb));
        c=mix(c,vec3(.24,.245,.24)+.14*step(3.5,curb),grid*.87);
        c+=grid*.35*(1.-smoothstep(.1,.32,curb))*step(.45,fract((city.x+city.y)*.12));
        c=mix(c,c*vec3(.63,.78,.51),smoothstep(.53,.72,patches)*.9);
        float rock=smoothstep(.09,.36,length(vec2(dFdx(world.z),dFdy(world.z)))/max(.01,length(dFdx(world.xy))+length(dFdy(world.xy))));
        c=mix(c,vec3(.37,.33,.3)*(.66+.62*grass),rock*.76);
        if(renderPrefs.x>.5){
          float grainy=noise(uv*.00073)*.55+noise(uv*.003)*.32+noise(uv*.013)*.13;
          float furrows=.5+.5*sin((city.x*.48+floor(block.y)*2.)+grainy*.4);
          c+=vec3(.075,.085,.036)*(furrows-.48)*(1.-smoothstep(350.,2000.,d))*(1.-grid);
          float dunes=smoothstep(.56,.84,field)*smoothstep(.3,.64,patches);
          c=mix(c,vec3(.74,.58,.36)*(.73+.37*grass),dunes*(1.-grid)*.83);
          float radius=length((fract(block)-.5)*vec2(.8,1.));
          if(field<.19)c=mix(c,vec3(.13,.34,.09)*(.86+.13*cos(radius*99.)),.8*(1.-smoothstep(.28,.29,radius)));
          float moss=noise(uv*.00018+grainy*.002);
          c*=.84+.31*grainy;
          c=mix(c,c*vec3(.63,1.08,.81),smoothstep(.45,.68,moss)*.72*(1.-grid));
          c+=vec3(.09,.14,.035)*(noise(uv*vec2(.14,.05))-.5)*(1.-smoothstep(50.,400.,d));
          c=mix(c,vec3(.25,.28,.32)*(.6+grainy),rock*.64);
          if(renderPrefs.x>.8){
            float strata=sin(world.z*.21+noise(uv*.003)*4.);
            c+=rock*strata*.042;
            float crops=smoothstep(.0,.4,field)*(1.-rock)*(1.-grid)*outer;
            c+=vec3(.045,.066,.02)*cos((uv.x+uv.y*field)*1.9)*crops*(1.-smoothstep(180.,900.,d));
            c=mix(c,vec3(.21,.23,.27)+.06*grainy,grid*.48);
            c+=.34*grid*(1.-smoothstep(.07,.21,abs(curb-3.48)))*(1.-smoothstep(155.,780.,d));
          }
          c+=vec3(.95,.76,.44)*night*grid*step(.94,fract((city.x+city.y)*.025));
        }
        if(renderPrefs.x>.48&&d<2900.){
          vec3 grain13=texture(grain,uv/vec2(119.,91.)).gba;
          vec3 detail13=texture(grain,uv/vec2(22.,37.)).gba;
          float lane=smoothstep(.65,.94,grain13.b*.73+detail13.g*.27);
          float blend13=(1.-smoothstep(900.,2900.,d))*(1.-grid);
          c=mix(c,c*(.71+.31*grain13.g+.28*detail13.r)+vec3(.25,.18,.08)*lane,blend13);
          c=mix(c,vec3(.57,.49,.31)*(.78+.4*detail13.g),blend13*smoothstep(.67,.96,field)*.4);
        }
        float mowing=sin(uv.x*.56+uv.y*.14)*.04;
        c+=mowing*(1.-outer)*(1.-smoothstep(200.,700.,d));
      }
    }
    else if(c.r>.19&&c.r<.25&&c.b>.27&&c.b<.34){
      c*=.8+.18*noise(uv*.08)+.1*noise(uv*.008);
      if(d<375.){
        vec2 joint=uv*.076;
        float slash=abs(fract(joint.x+.34*joint.y+.044*noise(uv*.018))-.5);
        c*=1.-.42*(1.-smoothstep(.001,.007,slash))*step(.53,noise(uv*.0013))*(1.-smoothstep(95.,375.,d));
        c+=rain*vec3(.43,.49,.52)*smoothstep(.63,.73,noise(uv*.0011))*pow(1.-abs(ray.z),3.);
      }
      c+=rain*vec3(.22,.25,.28)*smoothstep(.28,.82,noise(uv*.0017))*pow(1.-abs(ray.z),5.);
    }
    if(local==0.){
      float cloudShade=renderPrefs.y*renderPrefs.z*smoothstep(.49,.73,noise((uv+clock*vec2(18.,6.))*.000012));
      if(renderPrefs.y>.55&&world.z<.14){
        vec2 fromTower=world.xy-tower;
        float along=clamp(-dot(fromTower,light.xy)/dot(light.xy,light.xy),0.,51./max(.16,light.z));
        c*=1.-.36*(1.-smoothstep(8.,14.,length(fromTower+light.xy*along)));
      }
      c*=mix(vec3(1.),vec3(.81,.68,.64),dusk)*(1.-.19*cloudShade);
      if(dusk>.5&&colour.r>.9&&colour.g>.7)c+=vec3(.36,.17,.07);
    }
    c*=1.-rain*.24;
    if(rain>.1&&d>600.&&renderPrefs.y>.54){
      vec2 wind=(eye.xy+ray.xy*min(4800.,d)+vec2(clock*25.,0.))*.000018;
      float curtain=smoothstep(.43,.76,noise(wind)+.09*noise(wind*vec2(26.,2.)));
      c=mix(c,vec3(.36,.44,.5),.56*curtain*smoothstep(600.,5200.,d)*(1.-smoothstep(.06,.42,ray.z)));
    }
    if(local==4.){
      if(max(colour.r,max(colour.g,colour.b))>1.05)c=colour*(.94+.16*sin(clock*6.+world.z*.11));
      c+=impact*vec3(.96,.49,.19);
    }
    if(c.r>1.1)c*=.9+.19*sin(clock*6.+world.z*.09);
    c=mix(c,fog,1.-exp(-d*(.000043+finish.z*.00086+rain*.00019+d*.0000000025)));
  }
  if(sky>0.)c=mix(c,fog,finish.z*(.78-.36*max(0.,ray.z)));
  if(local!=3.){
    if(sky>0.){
      float stars=step(.986,noise(floor(ray.xy*950.)/256.))*step(.45,noise(floor(ray.xy*950.)*.073));
      vec3 dark=mix(vec3(.092,.134,.232),vec3(.005,.011,.047),smoothstep(0.,.64,ray.z));
      dark+=vec3(.7,.83,1.)*(stars*.85*smoothstep(.08,.51,ray.z)+pow(sun,370.)*.42+smoothstep(.99963,.99978,sun));
      c=mix(c,dark,night);
      c+=atmosphere.z*vec3(.13,.05,.11)*exp(-abs(ray.z)*4.);
    }else{
      float d=distance(eye,world);
      if(local==0.&&colour.b>0.){
        float scar=1.-smoothstep(8.,42.+atmosphere.w*150.,distance(world.xy,terminal.xy));
        c*=1.-scar*atmosphere.w*.82;
      }
      if(max(colour.r,max(colour.g,abs(colour.b)))<1.04)c*=mix(vec3(1.),local>0.?vec3(.52,.57,.81):vec3(.12,.19,.34),night);
      else c+=max(colour-vec3(1.),vec3(0.))*night;
      if(local==0.&&colour.g>.23&&colour.b>.345&&colour.r<.18){
        vec2 windowCell=vec2(world.x+world.y,world.z)/vec2(4.,3.);
        float lit=step(.27,noise((floor(windowCell)+.5)/256.));
        c+=vec3(1.,.71,.34)*night*lit*step(.16,fract(windowCell.x))*step(.22,fract(windowCell.y));
      }
      c=mix(c,vec3(.065,.099,.16),night*smoothstep(1800.,13000.,d)*.72);
    }
    // Two advected cloud decks. Clip each sample to the depth of the visible surface.
    if(renderPrefs.z>.0){
      float depth=sky>0.?36000.:distance(eye,world);
      for(int layer=1;layer>=0;layer--){
        if(renderPrefs.z<.9&&layer==1)continue;
        float alt=layer==0?780.-rain*400.:1730.;
        float along=(alt-eye.z)/(abs(ray.z)<.001?.001:ray.z);
        float within=1.-smoothstep(14.,113.,abs(alt-eye.z));
        if((along<0.||along>depth)&&within<.001)continue;
        float t=mix(clamp(along,0.,depth),min(100.,depth),within);
        vec2 u=(eye.xy+t*ray.xy+clock*vec2(18.,6.))*.000012+float(layer)*.23;
        float mass=.59*noise(u)+.26*noise(u*3.3)+.1*noise(u*8.2)+.05*noise(u*22.);
        if(quality>.85){
          float turbulence=noise(u*6.+vec2(clock*.00068,0.));
          mass+=.092*(turbulence-.5)+.13*within*noise(u*14.+ray.xy*.005);
        }
        float cover=smoothstep(.53-renderPrefs.z*.06-rain*.12,.69,mass)*min(1.,renderPrefs.z*1.3)*(1.-smoothstep(7900.,21000.,t))*smoothstep(0.,93.,depth);
        vec3 cloud=mix(vec3(.42,.53,.69),vec3(1.,.985,.91),smoothstep(.45,.76,mass));
        if(quality>.85){
          // Integrate light and density at three heights across the cloud.
          float volume=0.;
          for(int j=-1;j<2;j++){
            vec2 sampleUV=u+ray.xy*float(j)*.00155;
            float density=.68*noise(sampleUV)+.32*noise(sampleUV*4.2);
            volume+=smoothstep(.45-rain*.11,.72,density)/3.;
          }
          cover=mix(cover,volume* smoothstep(0.,115.,depth)*(1.-smoothstep(6000.,15600.,t)),.36);
          cloud*=1.-.21*volume;
          float shadowMass=noise(u+light.xy*.0035)*.64+noise(u*3.3+light.xy*.012)*.36;
          cloud+=vec3(1.,.92,.78)*clamp(mass-shadowMass,-.2,.23)*.83;
          cloud+=bolt*vec3(.5,.6,1.)*smoothstep(.3,.77,volume);
          float rim=noise(u+light.xy*.0016);
          float sunlit=clamp(.54+2.1*(mass-rim),.0,1.);
          float billow=noise(u*4.+vec2(clock*.0004,0.));
          cloud*=.69+sunlit*.37+.22*billow;
          cloud+=vec3(1.,.82,.52)*(1.-cover)*pow(sun,5.)*.65;
        }
        cloud*=vec3(1.,1.-dusk*.21,1.-dusk*.37)*(1.-rain*.43)*(1.-night*.82);
        c=mix(c,cloud,cover*(.81+.15*within));
      }
    }
  }
  // Render the near and far walls of an annular storm in world space.
  // Depth clips the clouds against foreground terrain and the cockpit fly-through.
  if(storm.w>0. && local!=3.){
    vec2 rel=eye.xy-storm.xy;
    float len=max(.001,length(ray.xy));
    vec2 dir=ray.xy/len;
    float t=-dot(rel,dir);
    float near2=dot(rel,rel)-t*t;
    float depth=sky>0.?60000.:distance(eye,world);
    if(near2<4202500.){
      float arc=sqrt(max(0.,2250000.-near2));
      float front=(t-arc)/len,back=(t+arc)/len;
      float sampleAt=front>=0.?front:back;
      float ring=abs(length(rel)-1500.);
      if(ring<400.)sampleAt=150.;
      if(sampleAt>0.&&sampleAt<depth+430.){
        vec3 q=eye+ray*sampleAt-storm.xyz;
        vec2 uv=vec2(dot(q.xy,vec2(.71,.35)),q.z+.23*q.y)*.000037+ray.xy*.019;
        float n=noise(uv+clock*.00073)*.54+noise(uv*2.77-clock*.0013)*.28+noise(uv*6.1)*.13+noise(uv*14.)*.05;
        float cover=(1.-smoothstep(600.,1500.,abs(q.z)+(n-.5)*900.))*
          (1.-smoothstep(2250000.,4100000.,near2))*
          smoothstep(-380.,200.,depth-sampleAt);
        float flash=pow(max(0.,sin(clock*3.)*sin(clock*8.3)),14.);
        vec3 smoke=mix(vec3(.055,.09,.21),vec3(.83,.87,.96),smoothstep(.18,.87,n+.13*ray.z));
        smoke+=vec3(.47,.62,1.)*flash*smoothstep(.35,.65,n);
        c=mix(c,smoke,cover);
      }
    }
    float inside=1.-smoothstep(0.,410.,abs(length(rel)-1500.));
    c=mix(c,vec3(.54,.61,.75)+.14*noise(ray.xy*.08+clock*.003),inside*.87);
  }
  if(storm.w>0. && local!=3.){
    float radius=distance(eye.xy,storm.xy);
    float night=1.-smoothstep(930.,2350.,radius);
    float arcs=pow(max(0.,sin(clock*2.7+.4)),18.)*pow(max(0.,sin(clock*8.)),4.);
    float hole=1.-smoothstep(0.,.64,length(ray-normalize(storm.xyz-eye)));
    if(local==0.){
      c*=mix(vec3(1.),vec3(.31,.43,.61),night);
      if(sky==0.)c+=night*vec3(.025,.16,.21)*exp(-distance(world.xy,storm.xy)*.005);
      else c+=night*hole*vec3(.13,.25,.34);
    }else if(local==4.&&distance(world.xy,storm.xy)<430.){
      float angle=atan(world.y-storm.y,world.x-storm.x);
      float sweep=pow(max(0.,cos(angle*3.-clock*2.)),8.);
      c+=vec3(.024,.09,.13)*sweep;
      if(storm.w>1.5)c+=vec3(.62,.11,.02)*sweep;
    }
    c+=night*arcs*vec3(.18,.23,.38);
  }
  if(local==0.&&sky==0.&&renderPrefs.x>.6&&colour.b>.33&&colour.g>.23&&colour.r<.18){
    vec2 mullion=abs(fract(vec2(world.x+world.y,world.z)/vec2(3.,3.4))-.5);
    c*=.72+.35*smoothstep(.02,.1,min(mullion.x,mullion.y));
    c+=vec3(.26,.28,.33)*renderPrefs.w*pow(max(0.,ray.z+.18),2.);
  }
  if(local!=3.) c+=vec3(.55,.63,1.)*bolt;
  if(sensor13>0.&&local!=3.){
    float energy=dot(c,vec3(.28,.56,.16));
    if(sensor13<1.5)c=vec3(.19,1.,.44)*min(1.,sqrt(max(.0,energy))*1.55);
    else{
      c=mix(vec3(.022,.025,.092),vec3(.22,.32,.41),clamp(energy,0.,1.));
      if(local==4.||local==1.)c=mix(vec3(.92,.15,.026),vec3(1.,1.,.81),clamp(energy+.24,0.,1.));
    }
  }
  pixel=vec4(c,1.);
}`;

const shade=(c,k)=>c.map(v=>k*v);
const white=[.99,.97,.88],slate=[.22,.25,.3],glass=[.12,.3,.39],plasma=[1,.13,.31];
function geometry() {
  const data=[];
  function tri(a,b,c,colour) {
    for(const p of [a,b,c]) data.push(p.x,p.y,p.z,...colour);
  }
  function quad(a,b,c,d,colour) {
    tri(a,b,c,colour);tri(c,d,a,colour);
  }
  function box(point,x,y,z,w,l,h,colour) {
    const corners=[[x,y],[x+w,y],[x+w,y+l],[x,y+l]];
    const base=corners.map(([u,v])=>point(u,v,z)),top=corners.map(([u,v])=>point(u,v,z+h));
    quad(...top,colour);
    if(h) for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      quad(base[i],base[j],top[j],top[i],shade(colour,[.55,.74,.65,.88][i]));
    }
  }
  return {tri,quad,box,data};
}

const steelGrey=[.48,.54,.61];
function roadDeck(r,height,x){
  const q=r.point(x,820);
  return height(q.x,q.y)+.6+33*Math.max(0,1-Math.abs(x-740)/535);
}
function airport(field,{height,base,icao}) {
  const {tri,quad,box,data}=geometry();
  const point=(x,y)=>({x,y,z:height(x,y)-.15});
  for(let y=-31750;y<31750;y+=250) for(let x=-31750;x<31750;x+=250) {
    const a=point(x,y),b=point(x+250,y),c=point(x+250,y+250),d=point(x,y+250);
    const h=(a.z+b.z+c.z+d.z)*.25+base;
    const k=Math.min(1.3,Math.max(.52,1+(b.z-d.z)*.003));
    const edge=h<=0&&[a,b,c,d].some(q=>q.z+base>.15);
    const colour=h<=0?[edge?.079:.035,.32,-.42]:shade(h>base+350?[.43,.4,-.34]:[.38,.46,-.23],k);
    tri(a,b,c,colour);tri(c,d,a,colour);
  }
  const terrainCount=data.length;
  for(const [i,r] of field.entries()) {
    const {point:p,len,width}=r,w=width/2;
    const paint=(a,b,l,s,c=white)=>box(p,a,b,.08+i*.002,l,s,0,c);
    if(i%2===0) {
      box(p,0,-w,0,len,width,0,slate);
      for(let j=0;j<len;j+=10) {
        const k=Math.sin(j*113);
        paint(j,-w,Math.min(9.95,len-j),width,shade(slate,.96+k*.045));
      }
      for(let j=90;j<len-90;j+=56) box(p,j,-.54,.14,28,1.08,0,white);
      for(const side of [-1,1]) {
        box(p,0,side*(w-1),.13,len,.36,0,white);
        for(let j=0;j<len;j+=42)box(p,j,side*(w+1),0,.55,.55,.6,[1,.85,.38]);
      }
    }
    for(let j=-5;j<=5;j++) if(j) box(p,5,j*w/6,.16,22,w/11,0,white);
    for(const sign of [-1,1]) {
      box(p,230,sign*w*.58-2,.16,46,4,0,white);
      for(let j=0;j<3;j++)box(p,125,sign*(w*.45+2*j),.16,22,1,0,white);
    }
  }
  // Painted runway numbers, grass shoulders, taxi lights and access lanes.
  const digits=["012456","25","02346","02356","1235","01356","013456","025","0123456","012356"];
  for(const r of field) {
    const p=r.point,w=r.width*.5;
    for(const [i,digit] of [...r.end.slice(0,2)].entries()) {
      const a=65,b=(i-.5)*8;
      const seg=[[a+16,b-3,1.4,6],[a+9,b-3,7,1.4],[a+9,b+1.6,7,1.4],[a+8,b-3,1.4,6],
        [a,b-3,8,1.4],[a,b+1.6,8,1.4],[a,b-3,1.4,6]];
      for(const id of digits[Number(digit)]||"") {
        const [x,y,l,s]=seg[id];box(p,x,y,.19,l,s,0,white);
      }
    }
    for(let j=0;j<r.len/2;j+=30){
      box(p,j,w+3,-.04,30,2,0,[.56,.5,.31]);
      box(p,j,w+9,-.02,29,3,0,[.3,.36,.17]);
    }
  }
  // Threshold centreline, crossbars, sequenced strobes and touchdown blocks.
  for(const r of field){
    const p=r.point;
    for(let j=1;j<=20;j++){
      const a=-j*30,q=p(a,0),h=height(q.x,q.y);
      const count=j%5===0?9:1;
      for(let n=-count;n<=count;n++){
        box(p,a,n*1.75,h+.32,1.1,1,.44,[1.58,1.42,.89]);
      }
    }
    for(const side of [-1,1]){
      for(let k=0;k<11;k++)box(p,3,side*(1+k*r.width*.041),.16,.65,.65,.26,[.15,1.66,.62]);
      for(let i=2;i<6&&i*146<r.len/2;i++)for(let j=0;j<(i<4?2:1);j++)
        box(p,i*146,side*(r.width*.29+2.3*j),.2,24,1.3,0,white);
    }
  }
  const p=field[0].point;
  box(p,50,-304,-.1,1050,212,0,[.42,.43,.42]);
  box(p,5,-109,-.05,field[0].len,25,0,[.29,.3,.32]);
  box(p,5,-97,.015,field[0].len,.34,0,[1,.73,.24]);
  for(let i=70;i<field[0].len;i+=240) {
    box(p,i,-108,-.04,24,105,0,[.28,.29,.3]);
    box(p,i+12,-97,-.01,.42,94,0,[1,.71,.18]);
    for(let j=-90;j< -34;j+=11)box(p,i,j,0,.9,.9,.8,[.12,.72,1]);
  }
  for(let i=0;i<8;i++) {
    const x=240+i*96;
    // Service lanes, ramp floodlights and boarding bridges.
    box(p,x,-187,.18,85,2,0,[.96,.82,.26]);
    box(p,x+40,-201,3.5,8,36,3,slate);
    box(p,x+36,-175,3.6,9,20,3.4,[.8,.85,.88]);
    box(p,x+36,-164,0,1,5,3.6,slate);
    box(p,x+5,-158,0,.6,.6,19,slate);
    box(p,x+3,-159,19,5,2,1,white);
    box(p,x+16,-154,0,4,9,2,[.87,.6,.13]);
    box(p,x+16,-152,2,4,4,1.4,glass);
    box(p,x,-278,0,87,89,15+i%3*3,[.82,.8,.72]);
    box(p,x+3,-190,1,81,2,11,glass);
    box(p,x-1,-279,15+i%3*3,89,94,1,slate);
    box(p,x,-189,13,87,2,.8,[.9,.43,.13]);
    for(let j=0;j<7;j++){
      box(p,x+5+j*11,-188,1,.6,.5,11,slate);
      box(p,x+5+j*11,-188,8,10,.5,.7,[.55,.72,.78]);
    }
    for(let j=0;j<4;j++)box(p,x+9+j*20,-180,.02,.4,54,0,white);
  }
  box(p,165,-167,0,12,12,39,white);
  box(p,160,-172,39,22,22,4,slate);
  box(p,162,-170,43,18,18,7,glass);
  box(p,159,-173,50,24,24,2,white);
  box(p,170,-162,52,1,1,12,plasma);
  // Apron lights, arched hangars, parked twins and threshold approach lights.
  for(const r of field){
    for(let j=0;j<10;j++)for(const side of [-1,1]){
      box(r.point,-14-j*23,side*3,.1,1.8,.8,.42,[1.8,1.63,1.22]);
      box(r.point,2+j*2,side*r.width*.48,.18,1,.8,.55,[.2,1.7,.83]);
    }
    for(let j=60;j<r.len;j+=330){
      box(r.point,j,r.width*.5+5,0,4.6,1,1.35,[1.2,.76,.09]);
      for(let k=1;k<4;k++)box(r.point,j+k,r.width*.5+4.9,.22,.42,1.2,.88,slate);
    }
  }
  for(let i=0;i<6;i++){
    const a=330+i*138;
    box(p,a,168,-.1,112,89,.1,[.37,.4,.42]);
    box(p,a,212,0,72,44,14,slate);
    for(let k=0;k<12;k++){
      box(p,a+6*k,211,13,6.04,46,1.6+6*Math.sin((k+.5)*Math.PI/12),[.73,.78,.83]);
      box(p,a+6*k,211,1,5.6,1.2,11,k%2?glass:slate);
    }
    box(p,a-2,210,11.8,76,1,1.1,[1.35,.61,.13]);
    const x=a+32;
    box(p,x-1.7,173,1.6,3.4,27,3.3,white);
    box(p,x-15,184,2,30,4,.71,[.78,.81,.87]);
    box(p,x-6,196,3.8,12,2,.5,white);
    box(p,x-.4,196,4.3,.8,4,4.7,glass);
    box(p,x-1.65,172.8,3,3.3,.5,1.1,glass);
    for(const s of [-1,1])box(p,x+s*6-1,182,1.1,2,6,2,slate);
  }
  let seed=813;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const xyz=(x,y,z)=>({x,y,z});
  for(let i=0;i<1150;i++) {
    const x=rand()*12000-6000,y=rand()*12000-6000,z=height(x,y);
    if(z+base<3 || field.some(r=>{
      const [u,v]=r.relative({x,y});
      return u> -850 && u<r.len+850 && Math.abs(v)<500;
    }))continue;
    const w=18+rand()*35,l=18+rand()*35,h=13+rand()**4*60;
    box(xyz,x-6,y-4,z+.3,w+6,l+4,0,[.18,.205,.174]);
    if(h<19&&i%2===0){
      for(let j=0;j<4;j++){
        const u=x+(j%2)*22,v=y+Math.floor(j/2)*18;
        box(xyz,u,v,z-3,16,11,8,[.85,.78,.61]);
        for(let k=0;k<5;k++)box(xyz,u-1,v+k*2.4,z+5,18,2.5,3-Math.abs(2-k),i%3?[.56,.238,.13]:slate);
        box(xyz,u+4,v-.25,z+1,5,.5,2.1,glass);
      }
      continue;
    }
    box(xyz,x,y,z-6,w,l,h,shade([.89,.86,.8],.65+rand()*.35));
    if(h>24) {
      box(xyz,x+w*.62,y+l*.62,z+h-6,w*.26,l*.27,5,steelGrey);
      if(i%7===0){
        box(xyz,x+3,y+4,z+h-6,.72,.72,16,slate);
        box(xyz,x+2.5,y+3.5,z+h+10,1.8,1.8,1.3,[1.9,.13,.07]);
      }
      box(xyz,x+2,y+2,z+h-6,w*.55,l*.35,3,slate);
      for(let k=9;k<h-4;k+=8)box(xyz,x-1,y-1,z+k-6,w+2,l+2,2,glass);
    }
  }
  // Relief runway follows the sampled terrain to avoid a floating apron.
  for(const r of field){
    const strip=(a,b,d)=>{const v=r.point(a,b);v.z=height(v.x,v.y)+d;return v;};
    for(let n=4300;n<6350;n+=50){
      box(strip,n,1247,1,50,66,.12,slate);
      box(strip,n,1279,1.4,28,2,.08,white);
      for(const s of [-1,1])box(strip,n,1280+s*32,1.5,2,2,.55,[1.4,1.58,1.61]);
    }
  }
  if(icao==="FACT"){
    const ridge=(a,d,z)=>xyz(-15800+Math.cos(a)*d,-3400+Math.sin(a)*d*.58,z-base);
    for(let i=0;i<66;i++){
      const a=i*Math.PI/33,b=(i+1)*Math.PI/33;
      const top=t=>ridge(t,2150+82*Math.cos(t*9),1030+17*Math.cos(6*t));
      tri(top(a),top(b),ridge(0,0,1045),[.41,.39,.31]);
      quad(top(a),top(b),ridge(b,3340,5),ridge(a,3340,5),shade([.46,.43,.39],.76+.25*Math.sin(17*a)));
    }
  }
  // A divided ring road and cable stayed overpass on the inland side.
  const road=field[0].point;
  for(let i=-2000;i<4600;i+=40){
    const z=roadDeck(field[0],height,i);
    const z1=roadDeck(field[0],height,i+40);
    const curve=(x,y,d)=>road(x,820+y,z+(z1-z)*(x-i)/40+d);
    box(curve,i,-14,-1,40,28,1,slate);
    box(curve,i,-.46,0,40,.92,.65,[.58,.63,.68]);
    for(const s of [-1,1]){
      box(curve,i,s*13.5,0,40,.4,.64,steelGrey);
      for(let j=0;j<4;j++)box(curve,i+j*10,s*7,.07,4,.26,0,white);
      if(i%160===0){
        box(curve,i,s*13,0,.52,.52,10,slate);
        box(curve,i,s*13,10,1,1,.5,[1.48,1.12,.64]);
      }
    }
    if(i>500&&i<960)box(road,i,811,z-42,5,18,41,steelGrey);
  }
  for(const a of [600,880])for(const s of [-1,1]){
    const z=roadDeck(field[0],height,a),y=820+s*13;
    box(road,a-3,y-2,z,6,4,81,white);
    box(road,a-3,y-2,z+81,6,4,1,[1.44,.15,.07]);
    for(const sign of [-1,1])for(let j=1;j<=7;j++){
      const x=a+j*18*sign,b=roadDeck(field[0],height,x);
      quad(road(a,y,z+78),road(a+1,y,z+78),road(x+1,y,b),road(x,y,b),white);
    }
  }
  // Illustrative local landmarks. Positions are scenic placements, not surveyed coordinates.
  const anchor=road(2250,-1890),floor=height(anchor.x,anchor.y);
  const site=(x,y,z)=>xyz(anchor.x+x,anchor.y+y,floor+z);
  if(["FACT","FALE","FABL","FAPE"].includes(icao)){
    const rim=(a,r,z)=>site(162*r*Math.cos(a),131*r*Math.sin(a),z+9*Math.cos(a*2));
    box(site,-61,-43,1,122,86,2,[.11,.5,.23]);
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,b=a+.0982;
      quad(rim(a,.82,-24),rim(b,.82,-24),rim(b,1,47),rim(a,1,47),i%2?white:steelGrey);
      quad(rim(a,1,47),rim(b,1,47),rim(b,.64,48),rim(a,.64,48),white);
      quad(rim(a,.64,48),rim(b,.64,48),rim(b,.59,6),rim(a,.59,6),i%3?glass:slate);
      if(icao==="FALE"){
        const u=(t,d)=>site(168*Math.cos(t),d,151*Math.sin(t));
        if(i<32)quad(u(a,-6),u(b,-6),u(b,6),u(a,6),white);
      }
    }
  }else{
    // Hillbrow-style telecommunications tower and adjoining commercial skyline.
    for(let i=0;i<24;i++){
      const x=rand()*730-365,y=rand()*740-370;
      if(Math.hypot(x,y)<98)continue;
      const h=34+rand()*96;
      box(site,x,y,-26,45,36,h+26,glass);
      for(let j=0;j<h;j+=9)box(site,x-1,y-1,j,47,38,1.8,steelGrey);
    }
    box(site,-10,-10,-35,20,20,245,white);
    for(let j=0;j<7;j++)box(site,-28,-28,156+j*6,56,56,6,j%2?glass:steelGrey);
    for(let j=0;j<8;j++)box(site,-2,-2,210+j*8,4,4,8,j%2?white:[1,.2,.08]);
  }
  if(["FACT","FALE"].includes(icao)){
    // Find a coastal grid cell for the breakwater and cargo quay.
    harbour:for(let radius=2000;radius<24000;radius+=320)for(let angle=0;angle<6.28;angle+=.12){
      const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
      if(height(x,y)+base>.2)continue;
      const quay=(u,v,z)=>xyz(x+u,y+v,z-base);
      box(quay,-535,-78,-6,1070,156,12,slate);
      for(let j=-4;j<=4;j++){
        const u=j*116;
        for(const side of [-1,1])box(quay,u+side*14,-14,6,6,32,64,[.94,.39,.12]);
        box(quay,u-20,-75,70,40,207,7,[.96,.55,.14]);
        box(quay,u,75,47,2,2,24,white);
        for(let k=0;k<6;k++)box(quay,u+33,k*17-62,6,24,13,9+(k%3)*6,[glass,white,[.88,.24,.13]][(j+6+k)%3]);
      }
      break harbour;
    }
  }else if(icao==="FAOR"){
    for(let j=0;j<3;j++)for(let k=0;k<12;k++)
      box(site,560+j*430+10*k,440+9*k,-50+10*k,402-k*20,376-18*k,62,shade([.77,.59,.27],1.05-k*.02));
  }else if(icao==="FALA"){
    box(site,428,-230,3,670,411,3,[.035,.32,-.42]);
    box(site,421,-231,-35,21,419,44,steelGrey);
    for(let j=0;j<12;j++)box(site,487+j*47,200,-18,37,32,38,j%2?slate:white);
  }else if(icao==="FABL"){
    for(let i=0;i<7;i++){
      box(site,300+i*26,-223,-14,24,36,81,white);
      box(site,302+i*26,-218,67,20,26,7,steelGrey);
    }
    for(let j=0;j<3;j++)for(let i=0;i<12;i++)box(site,312+j*64,-114,i*11,13,13,11,i%2?[.82,.21,.14]:white);
  }
  // Clusters of trees along field edges. Leave the runway corridor clear.
  for(let i=0;i<(icao==="FAGG"?4000:2200);i++) {
    const x=rand()*6800-3400,y=rand()*6800-3400,z=height(x,y);
    if(z+base<4||field.some(r=>{
      const [u,v]=r.relative({x,y});
      return u> -500&&u<r.len+500&&Math.abs(v)<140;
    }))continue;
    const size=3+rand()*7;
    box(xyz,x-.35,y-.35,z-1,.7,.7,size*.82,[.19,.13,.089]);
    tri(xyz(x-size,y,z+.22),xyz(x+size,y,z+.22),xyz(x+size*.9,y-size*2.2,z+.22),[.17,.22,.12]);
    const color=shade(i%3?[.18,.32,.14]:[.39,.42,.135],.65+rand()*.57);
    if(i%3===0){
      for(let j=0;j<6;j++){
        const k=j*Math.PI/3;
        const p=a=>xyz(x+size*1.42*Math.cos(a),y+size*1.42*Math.sin(a),z+size*.83);
        tri(xyz(x,y,z+size*1.56),p(k),p(k+Math.PI/3),shade(color,.85+.17*Math.sin(k)));
        tri(xyz(x,y,z+size),xyz(x+size*1.82*Math.cos(k),y+size*1.82*Math.sin(k),z+size*.8),
          xyz(x+size*1.15*Math.cos(k+.68),y+size*1.15*Math.sin(k+.68),z+size*1.41),shade(color,.63+.1*j));
      }
    }
    const tip=xyz(x,y,z+size*1.74),foot=xyz(x,y,z+size*.36);
    for(let j=0;j<5;j++){
      const edge=a=>xyz(x+size*Math.cos(a*1.2566),y+size*Math.sin(a*1.2566),z+size*.66);
      const cap=a=>xyz(x+.67*size*Math.cos(a*1.2566),y+.67*size*Math.sin(a*1.2566),z+size*1.43);
      tri(tip,cap(j),cap(j+1),shade(color,.78+j*.14));
      quad(cap(j),edge(j),edge(j+1),cap(j+1),shade(color,.67+j*.12));
      tri(foot,edge(j),edge(j+1),shade(color,.68));
    }
  }
  district({tri,quad,box},icao,site,height,base,field[0],rand);
  // Keep the full terrain for the skyline. Partition buildings, vegetation and
  // apron furniture once, then discard distant and behind-camera cells per draw.
  const cells=new Map(),stride=1600;
  for(let i=terrainCount;i<data.length;i+=18){
    const x=Math.floor(data[i]/stride),y=Math.floor(data[i+1]/stride),id=x*1024+y;
    if(!cells.has(id))cells.set(id,{x:(x+.5)*stride,y:(y+.5)*stride,rows:[]});
    cells.get(id).rows.push(i);
  }
  const packed=new Float32Array(data.length),ranges=[];
  for(let i=0;i<terrainCount;i++)packed[i]=data[i];
  let pos=terrainCount;
  for(const {x,y,rows} of cells.values()){
    ranges.push([x,y,pos/6,rows.length*3]);
    for(const i of rows)for(let j=0;j<18;j++)packed[pos++]=data[i+j];
  }
  return {packed,ranges,count:terrainCount/6};
}

function ship(boss,ground,sector=null) {
  const {tri,quad,box,data}=geometry();
  const xyz=(x,y,z)=>({x,y,z});
  const metal=[.26,.25,.38],dark=[.052,.064,.108],edge=[.54,.58,.73];
  const hot=[1.45,.13,.36],amber=[1.45,.54,.08],teal=[.16,.94,1];
  if(ground) {
    // A low slung siege crawler with segmented treads and twin plasma guns.
    box(xyz,-36,-24,-11.8,72,65,.15,[.14,.15,.1]);
    box(xyz,-23,-24,-8,46,50,13,dark);
    box(xyz,-19,-19,4,38,38,9,metal);
    box(xyz,-11,-14,13,22,22,6,dark);
    box(xyz,-8,8,14,16,1,3,hot);
    box(xyz,-8,25,-4,16,3,6,amber);
    for(const side of [-1,1]){
      const x=side*24-7;
      box(xyz,x,-31,-12,14,62,14,dark);
      for(let j=0;j<10;j++){
        box(xyz,x-1,-31+j*6.3,-12,16,4.8,15,metal);
        box(xyz,x+1,-31+j*6.3,3,12,2.7,1,edge);
      }
      box(xyz,x,-28,4,14,55,4,metal);
      box(xyz,x+1,27,4,12,1,3,amber);
      for(let j=0;j<4;j++)box(xyz,side*20-2,-22+j*7,8,4,3,1,hot);
      tri(xyz(x,-24,7),xyz(x+12,-24,7),xyz(side*30,-35,26),metal);
    }
    return data;
  }
  if(!boss){
    // Swept paired wings, a glass canopy and four ion exhausts.
    for(const s of [-1,1]){
      const v=(x,y,z)=>xyz(s*x,y,z);
      const nose=v(0,44,0),spine=v(0,-21,13),root=v(10,7,1),tail=v(15,-33,3);
      const wing=v(54,-29,10),tip=v(48,-4,14),belly=v(0,-6,-10);
      tri(nose,root,spine,edge);tri(root,tail,spine,metal);
      tri(nose,root,belly,dark);tri(root,tail,belly,slate);
      tri(root,tail,wing,dark);tri(root,wing,tip,metal);
      tri(root,tip,v(39,0,11),hot);tri(root,wing,v(35,-14,5),edge);
      tri(v(9,-21,0),v(14,-30,2),v(24,-38,27),metal);
      // Paired mandibles and luminous vanes around the flight core.
      for(let j=0;j<4;j++){
        const p=j*5;
        tri(v(13+p,-16,7+p*.2),v(17+p,-16,8+p*.2),v(20+p,-28,17+p*.22),j%2?hot:edge);
        tri(v(13+p,-16,7+p*.2),v(18+p,-26,5+p*.2),v(20+p,-28,17+p*.22),dark);
      }
      const joint=v(34,9,5),fang=v(15,36,-1);
      tri(v(48,-4,14),joint,v(22,-10,7),metal);
      tri(v(48,-4,14),joint,fang,edge);
      tri(v(48,-4,14),fang,v(37,6,7),dark);
      tri(joint,fang,v(31,8,5),hot);
      tri(v(5,20,6),v(1,32,3),v(7,-4,11),hot);
      tri(v(0,21,6),v(0,-6,17),v(8,-10,8),glass);
      for(const dx of [12,33]){
        box(xyz,s*dx-4,-34,0,8,20,7,dark);
        box(xyz,s*dx-3,-35,1,6,2,5,teal);
        box(xyz,s*dx-3,-14,2,6,2,3,hot);
      }
    }
    return data;
  }
  const begin=sector==null?0:sector*2,end=sector==null?24:begin+2;
  const radius=260;
  const ring=(i,r,z)=>({x:Math.cos(i*Math.PI/12)*r*radius,y:Math.sin(i*Math.PI/12)*r*radius,z:z*radius});
  const levels=[[0,.32],[.24,.27],[.32,.12],[.65,.08],[1,0],[.95,-.048],[.46,-.14],[.35,-.23],[.29,-.24],[.19,-.11],[0,-.11]];
  const colors=[glass,[.3,.8,1],slate,[.32,.32,.45],plasma,[.12,.13,.21],plasma,amber,dark,teal];
  for(let i=begin;i<end;i++)for(let j=1;j<levels.length;j++) {
    const a=levels[j-1],b=levels[j];
    quad(ring(i,...a),ring(i+1,...a),ring(i+1,...b),ring(i,...b),
      shade(colors[j-1],.85+.15*Math.cos(i)+.14*(i%2)));
  }
  for(let i=begin;i<end;i++){
    const A=i+.08,B=i+.91;
    quad(ring(A,.36,-.232),ring(B,.36,-.232),ring(B,.66,-.136),ring(A,.66,-.136),i%3?metal:hot);
    quad(ring(A,.18,-.118),ring(B,.18,-.118),ring(B,.285,-.241),ring(A,.285,-.241),i%2?dark:metal);
    const inner=ring(i,.56,.12),outer=ring(i,1,-.04);
    const cap=ring(i+.49,.74,i%3===0?.33:.18);
    tri(inner,outer,cap,i%2?edge:metal);
    tri(outer,cap,ring(i+1,1,-.04),dark);
    tri(ring(i,.94,.024),ring(i+.85,.94,.024),ring(i+.4,.77,.15),i%3?hot:teal);
    quad(ring(i,.82,-.084),ring(i+.72,.82,-.084),ring(i+.72,.8,-.13),ring(i,.8,-.13),amber);
  }
  return data;
}

function plusAxis([x,y,z],a,u,b,v){
  return {x:x+a[0]*u+b[0]*v,y:y+a[1]*u+b[1]*v,z:z+a[2]*u+b[2]*v};
}

export function world(canvas,field,terrain) {
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false});
  if(!gl) throw Error("Enable WebGL 2 in your browser to fly.");
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u=Object.fromEntries("eye basis lens clock sky offset model storm pose local floorZ sunlight weather pan impact atmosphere terminal tower background plume finish renderPrefs sensor13".split(" ").map(n=>[n,gl.getUniformLocation(program,n)]));
  const noise=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,noise);
  // Keep the field pattern consistent across retries and airport changes.
  let seed=593;
  const pixels=Uint8Array.from({length:65536},()=>((seed=seed*16807%2147483647)/2147483647)*256);
  const detail13=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++){
    const x=(i%256)*Math.PI/128,y=(i>>8)*Math.PI/128;
    detail13.set([pixels[i],Math.floor(128+66*Math.sin(26*x+4*Math.sin(y*3))+50*Math.cos(y*9)),
      (pixels[i]+pixels[(i+256)%65536]+pixels[(i+1)%65536])/3,
      Math.floor(125+73*Math.sin(x*2+y*3+Math.cos(y*5))+38*Math.cos(y*2))],i*4);
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,detail13);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  // Copy only the patch behind the exhaust, before drawing the aircraft.
  const background=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,background);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.uniform1i(u.background,1);
  gl.activeTexture(gl.TEXTURE0);
  let patch=1;
  const buffers=new Set();
  const attributes=["position","tint"].map(n=>gl.getAttribLocation(program,n));
  const clusterLoc=gl.getAttribLocation(program,"cluster13"),instances=gl.createBuffer();
  buffers.add(instances);gl.vertexAttrib4f(clusterLoc,0,0,0,0);
  function mesh(data) {
    const tiles=data.packed?data:null;
    if(tiles)data=tiles.packed;
    const buffer=gl.createBuffer();buffers.add(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,tiles?data:new Float32Array(data),gl.STATIC_DRAW);
    const count=data.length/6;
    const render=(x=0,y=0,z=0,a=0,view,quality=1,batch=null)=>{
      gl.uniform3f(u.offset,x,y,z);gl.uniform2f(u.model,Math.sin(a),Math.cos(a));
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for(const [i,loc] of attributes.entries()) {
        gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12);
      }
      if(batch){
        gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,batch,gl.STREAM_DRAW);
        gl.enableVertexAttribArray(clusterLoc);gl.vertexAttribPointer(clusterLoc,4,gl.FLOAT,false,16,0);
        gl.vertexAttribDivisor(clusterLoc,1);
        gl.drawArraysInstanced(gl.TRIANGLES,0,count,batch.length/4);
        gl.vertexAttribDivisor(clusterLoc,0);gl.disableVertexAttribArray(clusterLoc);
      }else if(!tiles)gl.drawArrays(gl.TRIANGLES,0,count);
      else{
        gl.drawArrays(gl.TRIANGLES,0,tiles.count);
        const [u,v]=view.eye,[dx,dy,dz]=view.camera[1];
        const reach=quality<.6?4400:quality<.9?7300:24000;
        for(const [cx,cy,start,n] of tiles.ranges){
          if(Math.hypot(cx-u,cy-v)>reach+1200)continue;
          if(Math.abs(dz)<.33&&(cx-u)*dx+(cy-v)*dy< -1800)continue;
          gl.drawArrays(gl.TRIANGLES,start,n);
        }
      }
    };
    render.release=()=>{buffers.delete(buffer);gl.deleteBuffer(buffer);};
    return render;
  }
  const sky=mesh([-1,-1,0,0,0,0,3,-1,0,0,0,0,-1,3,0,0,0,0]);
  const district13=landscape13(geometry,mesh);
  district13.place(field,terrain);
  let ground=mesh(airport(field,terrain));
  function resetField(next,data){
    const fresh=mesh(airport(next,data));ground.release();ground=fresh;
    field=next;terrain=data;district13.place(field,terrain);
  }
  const renderAlien=buildInvaders(geometry,mesh,ship);
  function alien(e,scale=1) {
    const c=Math.cos(e.heading),s=Math.sin(e.heading);
    const b=Math.sin(e.bank),r=Math.cos(e.bank),v=Math.sin(e.pitch),q=Math.cos(e.pitch);
    const right=[c*r+s*v*b,-s*r+c*v*b,-q*b],front=[s*q,c*q,v],up=[c*b-s*v*r,-s*b-c*v*r,q*r];
    gl.uniform1f(u.local,4);
    gl.uniform1f(u.impact,(e.damageFlash||0)*4);
    renderAlien(e,(draw,offset=[0,0,0],angle=0)=>{
      const cos=Math.cos(angle),sin=Math.sin(angle);
      const x=right.map((value,i)=>value*cos-front[i]*sin);
      const y=front.map((value,i)=>value*cos+right[i]*sin);
      gl.uniformMatrix3fv(u.pose,false,[...x,...y,...up].map(value=>value*scale));
      const pos=[e.x,e.y,e.z].map((a,i)=>a+scale*(right[i]*offset[0]+front[i]*offset[1]+up[i]*offset[2]));
      draw(...pos);
    });
  }
  const hoop=geometry();
  for(let i=0;i<64;i++){
    const node=(n,r)=>({x:Math.sin(n*Math.PI/32)*r,y:0,z:Math.cos(n*Math.PI/32)*r});
    hoop.quad(node(i,1),node(i+.94,1),node(i+.94,.96),node(i,.96),i%8?[.23,1.5,1.2]:[1.6,.85,.29]);
    if(i%8===0)hoop.tri(node(i-1,.95),node(i+1,.95),node(i,.82),[1.7,1.35,.63]);
  }
  const drawGate=mesh(hoop.data);
  // Local +Y runs along the runway. Segments disappear behind the escaping pilot.
  const hull=geometry();
  for(let i=0;i<24;i++){
    const point=(j,y,r=1)=>({x:Math.sin(j*Math.PI/12)*r,y,z:Math.cos(j*Math.PI/12)*r});
    const band=(a,b,r,color)=>hull.quad(point(i,a,r),point(i+.97,a,r),point(i+.97,b,r),point(i,b,r),color);
    band(-1.04,1.04,1.08,i%2?[.067,.105,.17]:[.14,.18,.24]);
    for(const j of [-.92,-.64,-.36,-.08,.2,.48,.76]){
      band(j,j+.068,1.04,[.23,.29,.38]);band(j,j+.012,1.029,i%4?[.12,.61,.92]:[1.65,.48,.15]);
    }
    if(i%3===0){
      const rail=(a,b,r,color)=>hull.quad(point(i+a,-1.04,r),point(i+b,-1.04,r),point(i+b,1.04,r),point(i+a,1.04,r),color);
      rail(.21,.8,1.026,[.018,.031,.054]);
      rail(.3,.42,1.02,[.12,1.16,1.58]);rail(.6,.72,1.02,[.16,.7,.97]);
    }
  }
  const tunnel=mesh(hull.data);
  const vehicles=[white,[.98,.52,.08],[.11,.36,.78],[.71,.09,.08]].map((color,j)=>{
    const {box,data}=geometry(),v=(x,y,z)=>({x,y,z});
    box(v,-1,-2,.22,2,4,1,color);
    box(v,-.9,-1.52,1.22,1.8,2.6,.72,glass);
    box(v,-.92,-1.55,1.94,1.84,2.65,.14,color);
    if(j===1)box(v,-1.12,-4.1,.6,2.24,3.8,2.3,color);
    for(const side of [-1,1]){
      box(v,side*.69-.16,2,.66,.32,.15,.25,[1.6,1.55,1.27]);
      box(v,side*.7-.2,-2.08,.66,.4,.12,.29,[1.51,.05,.04]);
      for(const axle of [-1.28,1.18])box(v,side-.1,axle,0,.2,.64,.59,[.045,.05,.06]);
    }
    return mesh(data);
  });
  function scenery(make){
    const {box,quad,tri,data}=geometry(),v=(x,y,z)=>({x,y,z});
    make((...args)=>box(v,...args),v,quad,tri);return mesh(data);
  }
  const windsock=scenery((box,v,quad)=>{
    box(-.11,-.11,0,.22,.22,10,white);
    const rim=(j,k)=>v((.87-k*.07)*Math.cos(j*.63),k*1.14,10-k*.12+(.87-k*.07)*Math.sin(j*.63));
    for(let j=0;j<10;j++)for(let k=0;k<6;k++)quad(rim(j,k),rim(j+1,k),rim(j+1,k+1),rim(j,k+1),k%2?white:[1.4,.23,.05]);
  });
  const liner=scenery((box,v,quad,tri)=>{
    box(-1.9,-15,1.6,3.8,31,3.6,white);
    box(-1.7,14,2.3,3.4,4,2.1,white);
    box(-1.7,16,3.8,3.4,2.1,.51,glass);
    for(const s of [-1,1]){
      quad(v(0,6,2.9),v(s*18,-5,3.7),v(s*18,-7,3.6),v(0,-1,2.9),steelGrey);
      tri(v(0,-9,4),v(0,-16,4),v(s*6,-16,4),white);
      box(6*s-1.2,-1,1,2.4,5,2,[.16,.41,.72]);
      for(let j=0;j<20;j++)box(1.91*s-.03,j*1.3-12,3.8,.08,.48,.55,glass);
      box(s*2-.32,-4,0,.64,2,2,slate);
    }
    tri(v(0,-8,5),v(0,-16,4),v(0,-16,11),[.15,.39,.67]);
  });
  const vessel=scenery(box=>{
    box(-10,-46,-6,20,92,10,slate);box(-9,-42,4,18,34,10,steelGrey);
    box(-10,-34,14,20,14,5,white);box(-1,-32,16,2,2,22,steelGrey);
    box(-7,21,4,14,13,8,glass);box(-1,32,10,2,13,2,white);
  });
  const intercept=scenery((box,v,quad,tri)=>{
    box(-1,-7,.6,2,14,2,steelGrey);
    tri(v(-7,-4,2),v(7,-4,2),v(0,5,2),[.36,.43,.58]);
    tri(v(0,-7,2),v(0,-7,6),v(0,-2,2),glass);
    box(-.8,-7.25,1.1,1.6,.23,.93,[1.62,.52,.12]);
  });
  const depot=scenery(box=>{
    box(-47,-34,-7,94,68,21,slate);box(-26,-15,14,52,37,22,steelGrey);
    for(let i=0;i<4;i++)box(-41+i*25,-22,14,7,7,53,glass);
  });
  const wake=scenery((box,v,quad,tri)=>{
    for(const s of [-1,1])for(let i=0;i<21;i++){
      const y=-i*8;
      tri(v(s*(10-y*.24),y,0),v(s*(12-y*.24),y-12,.1),v(s*(18-y*.24),y-11,.15),[.65,.82,.87]);
    }
  });
  const rescue=rescueModel(geometry,mesh);
  function traffic(g){
    const fieldEnd=field[0],time=g.t;
    for(const dir of [0,1]){
      const a=fieldEnd.point(dir?fieldEnd.len-150:158,fieldEnd.width*.5+20);
      windsock(a.x,a.y,0,fieldEnd.angle+1.28+Math.sin(time*1.38)*.28+.095*Math.cos(time*3.2));
    }
    const taxi=fieldEnd.point(95+((time*8+188)%Math.max(500,fieldEnd.len-180)),-96);
    liner(taxi.x,taxi.y,.08,fieldEnd.angle);
    for(let i=0;i<4;i++){
      const p=fieldEnd.point(279+i*192,-150);
      liner(p.x,p.y,.1,fieldEnd.angle-Math.PI*.5);
    }
    for(const q of g.traffic||[])if(q.heli)rescue(q,time);else (q.civil?liner:intercept)(q.x,q.y,q.z,q.heading);
    for(const b of g.bases||[])depot(b.x,b.y,terrain.height(b.x,b.y),0);
    if(g.asset){
      const a=g.asset;
      for(let i=-1;i<=1;i++){
        if(a.sea){
          const x=a.x+i*162+Math.sin(time*.05)*70,y=a.y+i*63;
          vessel(x,y,a.z+Math.sin(time+i),a.heading);
          wake(x-34,y,a.z-2.15+Math.sin(time*3)*.12,a.heading);
        }
        else{
          const p=fieldEnd.point(-540+Math.min(2480,g.elapsed*26)+i*29,820);
          vehicles[1](p.x,p.y,roadDeck(fieldEnd,terrain.height,-540+Math.min(2480,g.elapsed*26)+i*29),a.heading);
        }
      }
    }
    const r=field[0];
    for(let i=0;i<(g.detail>.85?49:17);i++){
      const ramp=i<5,side=i%2?1:-1;
      const u=ramp?55+(i*221+g.t*9)%978:-2000+(383*i+g.t*(24+i%9))%6600;
      const x=side===1?u:ramp?1088-u:2600-u;
      const y=ramp?-121+side*3:820+side*(i%4<2?4:10);
      const p=r.point(x,y,ramp?.11:roadDeck(r,terrain.height,x));
      if(Math.hypot(g.x-p.x,g.y-p.y,g.z-p.z)<2800)vehicles[ramp?1:i%4](p.x,p.y,p.z,r.angle+(side<0?Math.PI:0));
    }
  }
  const models=new Map();
  function airframeFor(p){
    const key=[p.mode,p.code,p.colour,p.kit,p.weapon,p.decal,p.tail,p.callsign,Math.min(10,p.victories||0),p.racks?.join(",")].join("/");
    if(!models.has(key)){
      if(models.size>=14){
        const [old,model]=models.entries().next().value;
        for(const part of model.parts)part.render.release();
        models.delete(old);
      }
      const model=buildAircraft({...profile(p.code,p.mode),mode:p.mode,code:p.code,colour:p.colour,kit:p.kit,decal:p.decal,weapon:p.weapon,tail:p.tail,callsign:p.callsign,victories:p.victories,racks:p.racks});
      for(const part of model.parts){part.render=mesh(part.array);delete part.array;}
      models.set(key,model);
    }
    const model=models.get(key);
    models.delete(key);models.set(key,model);return model;
  }
  function draw(g,w,h) {
    const aircraft=airframeFor(g);
    const view=viewFrame(g,aircraft,w,h);
    const {eye:[x,y,z],basis,f,pan}=view;
    const cycle=g.weather==="Day cycle",sunPhase=(g.t/300-.25)*Math.PI*2;
    const dawn=g.weather==="Dawn"||cycle&&Math.cos(sunPhase)>0;
    const altitude=Math.sin(sunPhase);
    const dusk=cycle?Math.max(0,1-Math.abs(altitude)*2):Number(g.weather==="Sunset"||dawn),rain=g.weather==="Storm";
    gl.uniform1f(u.sensor13,g.sensor==="Thermal"?2:g.sensor==="Night"?1:0);
    const terminal=field[0].point(490,-200,0);
    const tower=field[0].point(171,-161);gl.uniform2f(u.tower,tower.x,tower.y);
    gl.uniform3f(u.terminal,terminal.x,terminal.y,0);
    const visual=g.visual||{};
    gl.uniform4f(u.renderPrefs,visual.tex??1,visual.shadows??1,visual.clouds??1,visual.water??1);
    gl.uniform4f(u.atmosphere,cycle?Math.max(0,Math.min(1,-altitude*2.6)):g.weather==="Night"?1:0,g.detail||1,dawn?1:0,1-g.base.hp/100);
    const az=g.r.angle+(dawn?-.26:dusk?.29:-.47)+g.t*.00062;
    const light=[Math.sin(az),Math.cos(az),cycle?Math.max(.1,.68*altitude):dusk?.122:.59+.045*Math.sin(g.t*.011)];
    const finish=p=>gl.uniform3f(u.finish,Math.max(0,["Plain","Bushveld","Southern Cross","Digital","Aurora"].indexOf(p.pattern)),1-(p.hp??100)/(p.maxHull||100),g.weather==="Fog"?1:0);
    finish(g);
    gl.uniform3fv(u.sunlight,light);
    gl.uniform2f(u.weather,dusk,rain?1:0);
    gl.uniform2fv(u.pan,pan);
    gl.uniform1f(u.local,0);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniformMatrix3fv(u.basis,false,basis);
    gl.uniform2f(u.lens,2*f/w,2*f/h);
    const carrier=(g.wave===4||g.scene==="collapse")&&!g.hangar?g.carrier:null;
    if(carrier)gl.uniform4f(u.storm,carrier.x,carrier.y,carrier.z,carrier.hp<=carrier.max*.5?2:1);
    else gl.uniform4f(u.storm,0,0,0,0);
    gl.uniform3f(u.eye,x,y,z);gl.uniform1f(u.clock,g.t+(g.reelTime||0));
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
    gl.uniform1f(u.sky,1);sky();
    gl.enable(gl.DEPTH_TEST);gl.uniform1f(u.sky,0);
    if(!g.deckTrial){ground(0,0,0,0,view,visual.range??g.detail);traffic(g);}
    district13.draw(g,view,(draw,p,a)=>{
      const s=Math.sin(a),c=Math.cos(a);
      gl.uniform1f(u.local,1);gl.uniformMatrix3fv(u.pose,false,[c,0,s,0,1,0,-s,0,c]);
      draw(p.x,p.y,p.z+82);gl.uniform1f(u.local,0);
    });
    const parts=aircraft.parts.filter(p=>(p.slot==null||p.slot<g.ammo)&&p.name!=="deck" &&
      (p.name!=="flapL"||g.hp>18)&&(p.name!=="burn"||g.afterburner)&&(p.name!=="wheel"||g.gear>.03));
    const drawPart=(part,mode)=>{
      const {position,transform}=partPose(part,g,view,w,h);
      gl.uniformMatrix3fv(u.pose,false,transform);
      gl.uniform1f(u.local,mode);
      part.render(...position);
    };
    const display=g.hangar&&(g.practice?"carrier":g.drill);
    if(visual.shadows!==0&&!display&&g.agl<120 && (view.external || g.air)){
      gl.uniform1f(u.floorZ,g.z-g.agl+.23);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      for(const part of parts)if(part.name!=="burn")drawPart(part,2);
      gl.disable(gl.BLEND);
    }
    gl.uniform1f(u.local,0);
    if(g.gates&&g.contact&&!g.hangar){
      const p=g.contact,r=p.radius,s=Math.sin(g.r.angle)*r,c=Math.cos(g.r.angle)*r;
      gl.uniform1f(u.local,4);gl.uniform1f(u.impact,0);
      gl.uniformMatrix3fv(u.pose,false,[c,-s,0,s,c,0,0,0,r]);
      drawGate(p.x,p.y,p.z);
      if((g.operation==="eye"||g.fortress))for(let i=0;i<g.gates.length;i++){
        const segment=g.gates[i];
        if(g.stage===4&&i<Math.min(g.lap-1,((g.fortress?16:24)-g.escapeClock)*.55))continue;
        tunnel(segment.x,segment.y,segment.z);
      }
    }
    if(g.scene==="collapse"&&carrier){
      alien({...carrier,heading:carrier.t*.2+g.sceneTime*.21,bank:0,pitch:0,
        t:carrier.t+g.sceneTime,split:g.sceneTime,damageFlash:0});
    }
    if(!g.hangar)for(const e of g.foes){
      if(e.stealth&&g.sensor!=="Thermal"||e.role==="rival")continue;
      if(e.boss && !((g.operation==="eye"||g.fortress)&&g.stage>=1) && (e.shield||!g.scene&&Math.hypot(e.x-g.x,e.y-g.y)>1120))continue;
      alien(e.boss?{...e,heading:(e.t+(g.reelTime||0))*.2,t:e.t+(g.reelTime||0),bank:0,pitch:0}:e);
    }
    if(!g.hangar&&!g.scene)for(const mate of g.partners||[]){
      if(mate.down)continue;
      finish(mate);
      const model=airframeFor(mate);
      const partnerView=viewFrame({...mate,partners:null,hangar:false,chase:false,view:"Cockpit",zoom:false},model,w,h);
      for(const part of model.parts){
        if(part.name==="flapL"&&mate.hp<=18||part.slot>=mate.ammo||part.name==="deck"||part.name==="burn"&&!mate.afterburner||part.name==="wheel"&&mate.gear<=.03)continue;
        const {position,transform}=partPose(part,mate,partnerView,w,h);
        gl.uniformMatrix3fv(u.pose,false,transform);
        gl.uniform1f(u.local,1);part.render(...position);
      }
    }
    finish(g);
    if(!g.hangar&&!g.scene)for(const wreck of g.wrecks||[]){
      const age=g.t-wreck.t,groundZ=terrain.height(wreck.x,wreck.y);
      const z=Math.max(groundZ+2,wreck.z-age*age*23);
      if(z>groundZ+3||Math.hypot(wreck.x-x,wreck.y-y)<9000)alien({...wreck,z,bank:Math.min(1.8,age*2.4),pitch:-Math.min(1,age),t:age,turret:0},.68);
    }
    if(view.external&&g.jet&&g.afterburner&&!g.scene&&!g.down&&!g.hangar&&g.detail>=.75){
      const v=[g.x-x,g.y-y,g.z+2.1-z].map((n,i)=>n-11*g.forward[i]);
      const k=i=>v[0]*basis[i]+v[1]*basis[i+3]+v[2]*basis[i+6];
      const d=k(2),scale=canvas.width/w;
      if(d>4){
        const size=Math.min(384,Math.floor(7*f*scale/d));
        const px=Math.floor((canvas.width-size)*.5+scale*k(0)*f/d);
        const py=Math.floor((canvas.height-size)*.5+scale*k(1)*f/d);
        if(size>8&&px>=0&&py>=0&&px+size<=canvas.width&&py+size<=canvas.height){
          gl.activeTexture(gl.TEXTURE1);
          if(size!==patch){
            patch=size;
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          }
          gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,px,py,size,size);
          gl.activeTexture(gl.TEXTURE0);
          gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);gl.scissor(px,py,size,size);
          gl.uniform4f(u.plume,px,py,size,.043);gl.uniform1f(u.sky,2);sky();
          gl.uniform1f(u.sky,0);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST);
        }
      }
    }
    if(display){
      const scale=Math.max(aircraft.size,aircraft.span*2)*.43/species[display].radius;
      const groundUnit=["crawler","walker","generator","jammer","artillery","burrow","colossus","nest","siege","harvester"].includes(display);
      alien({role:display,x:g.x,y:g.y,z:g.z+(groundUnit?scale*12+.2:aircraft.height*1.5),
        heading:g.heading,turret:g.heading+.26,pitch:0,bank:0,t:0},scale);
    }else if(g.down&&!g.scene){gl.uniform1f(u.local,0);}
    else if(view.external){
      for(const part of parts)drawPart(part,1);
    }else{
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawPart(aircraft.parts.find(p=>p.name==="deck"),3);
    }
    const project=p=>{
      const k=i=>(p.x-x)*basis[i]+(p.y-y)*basis[i+3]+(p.z-z)*basis[i+6];
      const d=k(2);
      return [w*(1+pan[0])/2+k(0)*f/d,h*(1-pan[1])/2-k(1)*f/d,d,f];
    };
    const aim=plusAxis(view.center,view.body[1],1200,view.body[2],g.rotor?-132:0);
    project.aim=project(aim);
    return project;
  }
  return {draw,resetField,dispose(){
    for(const buf of buffers)gl.deleteBuffer(buf);
    gl.deleteTexture(background);gl.deleteTexture(noise);gl.deleteProgram(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }};
}

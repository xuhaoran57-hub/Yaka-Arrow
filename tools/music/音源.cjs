'use strict';
// Original synthesizers. All voices write to a circular timeline, including tails.
const {bpm,form,once}=require('./曲目.cjs')[process.argv[2]];
const sr=48000,step=sr*60/bpm/4,frames=form.length*16*step,pi=Math.PI,tau=2*pi;
const {sin,cos,exp,sqrt,tanh,min,max,round,abs}=Math;
let seed=417956;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const noise=()=>random()*2-1;
function midi(name){return 12*(1+Number(name.slice(-1)))+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[name[0]]+(name.includes('#')?1:0);}
const hz=n=>440*2**((n-69)/12);
const bus=()=>[new Float32Array(frames),new Float32Array(frames)];
const bed=bus(),pulse=bus(),hook=bus(),accent=bus();
const toFrame=at=>((round(at*step)%frames)+frames)%frames;
function add(track,at,length,amp,pan,gen){
  const [l,r]=track,left=amp*sqrt(1-pan),right=amp*sqrt(1+pan);
  let i=once?round(at*step):toFrame(at);
  for(let j=0,n=round(sr*length);j<n;j++){
    if(i<0){i++;continue;}
    const s=gen(j/sr,j);
    l[i]+=s*left;r[i]+=s*right;
    if(++i===frames){if(once)break;i=0;}
  }
}
function wave(harmonics){
  const t=new Float32Array(16385);
  for(let i=0;i<t.length;i++)
    for(let j=0;j<harmonics.length;j++)t[i]+=harmonics[j]*sin(tau*(j+1)*i/16384);
  return phase=>{
    const p=phase*16384,i=Math.floor(p),x=p-i;
    return t[i&16383]*(1-x)+t[(i&16383)+1]*x;
  };
}
const sine=wave([1]);
const cloud=wave([.82,.28,.27,.16,.12,.08,.05,.036,.03,.02,.012,.009]);
const velvet=wave([1,.32,.19,.05,.058,.023,.015]);
const reed=wave([.91,.15,.264,.105,.07,.085,.068,.012,.028,.018,.012]);
const bright=wave([.8,.36,.25,.17,.123,.04,.08,.076,.032,.06,.027,.024,.02,.03]);
const square=wave([.89,.025,.247,.015,.10,0,.044,0,.024,0,.014]);
const low=wave([.8,.44,.27,.19,.14,.095,.055,.08,.076,.043,.054,.03,.04,.02]);
const edge=t=>1-exp(-t);
const tail=(t,gate,s)=>t<=gate?1:exp((gate-t)/s);
function pad(at,key,duration,amp,pan){
  const f=hz(key),time=duration*step/sr;
  const a=.055+.065*random(),v=.16+.12*random(),u=random();
  for(const direction of [1,-1]){
    const start=random(),freq=f*(1+direction*(.00175+random()*.0011));
    add(bed,at,time+1.96,amp*.52,pan+direction*.49,t=>{
      const phase=start+freq*t+.095*sine(v*t+u+direction*.08);
      const fade=edge(t/a)*tail(t,time,.296)*(.83+.17*sine(.36*t+u));
      return (cloud(phase)*.73+sine(phase*2+u)*.18+sine(phase)*.22)*fade;
    });
  }
}
function foundation(at,key,duration,amp){
  const f=hz(key),gate=duration*step/sr;
  add(bed,at,gate+.85,amp,0,t=>velvet(f*t+.09)*edge(t/.082)*tail(t,gate,.117));
}
function chime(track,at,key,amp,pan,ring=.21){
  const f=hz(key),p=random();
  add(track,at,ring*8,amp,pan,t=>{
    const x=f*t,hit=exp(-t/.047);
    const tone=sine(x+.24*hit*sine(2.002*x))+.20*sine(2.005*x)*exp(-t/.14)+.11*hit*sine(5.008*x+p);
    return tone*edge(t/.0028)*exp(-t/ring);
  });
}
function keyChord(at,chord,amp){
  chord.forEach((key,i)=>{
    const f=hz(key),p=random();
    add(pulse,at+i*.019,.56,amp,(i-1.5)*.21,t=>{
      const phase=f*t+.69*exp(-t/.008)*t;
      return (bright(phase)*exp(-t/.048)+.72*velvet(phase+.02*sine(p+t*4.3)))*
        edge(t/.003)*exp(-t/.106)*tail(t,.152,.042);
    });
  });
}
function lead(at,key,len,amp,pan,companion=false,slide=0){
  const f=hz(key),gate=len*step/sr,start=random(),v=4.83+random()*.36;
  const bend=f*(2**(slide/12)-1)*.026;
  const release=companion?.052:.061;
  add(hook,at,gate+release*8,amp,pan,t=>{
    const envelope=edge(t/(companion?.009:.0065))*(.695+.305*exp(-t/.15))*tail(t,gate,release);
    const vibrato=sin(tau*(v*t+start))*.000185*f*edge(max(0,t-.10)/.14);
    const phase=f*t+bend*edge(t/.026)+vibrato;
    const hit=exp(-t/.058);
    if(companion)return (velvet(phase)*.62+.32*square(phase)+.21*hit*sine(phase*3.01))*envelope;
    const air=exp(-t/.021)*.022*noise();
    return (.61*reed(phase)+.29*sine(phase)+.128*sine(phase*2.001)+
      .155*hit*bright(phase*2)+.135*hit*sine(phase*3.003)+air)*envelope;
  });
  if(companion)return;
  for(const side of [-1,1]){
    add(hook,at+.06,gate+.39,amp*.161,side*.77,t=>{
      const phase=t*f*(1+side*.0033)+side*.073+bend*edge(t/.026);
      return square(phase+.016*sine(t*4.7+start))*edge(t/.023)*tail(t,gate,.055);
    });
  }
}
function bass(at,key,len,amp,glide=0){
  const f=hz(key),gate=len*step/sr;
  const sweep=f*(2**(glide/12)-1)*.032;
  let filtered=0;
  add(pulse,at,gate+.17,amp,0,t=>{
    const phase=t*f+.063*edge(t/.016)+sweep*edge(t/.032);
    const cutoff=1-exp(-tau*(235+1440*exp(-t/.055))/sr);
    const bite=low(phase+.012*sine(phase*2))*.49+square(phase*2)*.24;
    filtered+=cutoff*(bite-filtered);
    return tanh(1.1*filtered+.64*sine(phase))*(.72+.28*exp(-t/.16))*edge(t/.0023)*tail(t,gate,.022);
  });
}
const kicks=[];
function kick(at,amp){
  kicks.push([toFrame(at),amp]);
  add(pulse,at,.56,amp,0,t=>{
    const x=48.8*t+1.56*edge(t/.025)+.48*edge(t/.003);
    const body=1.45*sine(x)*exp(-t/.113)+.29*sine(2*x)*exp(-t/.055);
    const tap=(.29*noise()+.21*sine(1520*t))*exp(-t/.0029);
    return tanh(body+tap)*edge(t/.0006)*tail(t,.34,.04);
  });
}
const coef=hz=>1-exp(-tau*hz/sr);
function band(lo,hi){
  const a=coef(lo),b=coef(hi);
  let s=0,h=0;
  return input=>{s+=b*(input-s);h+=a*(s-h);return s-h;};
}
function snare(at,amp,soft=false){
  const air=band(1200,9500),snap=band(430,2600);
  add(pulse,at,.48,amp,.035,t=>{
    const x=177*t+.83*edge(t/.016),n=noise();
    const skin=(.65*sine(x)+.31*sine(x*1.82))*exp(-t/.06);
    const body=(air(n)*1.01+snap(n)*.71)*exp(-t/(soft?.049:.081));
    return tanh(skin+body)*edge(t/.0009)*tail(t,.177,.041);
  });
  if(!soft)for(const side of [-1,1]){
    const clap=band(990,6300);
    add(pulse,at+.084+.03*side,.34,amp*.43,.63*side,t=>{
      const env=(t<.024?exp(-(t%.008)*300):0)+.57*exp(-t/.077);
      return clap(noise())*env*edge(t/.001)*tail(t,.158,.031);
    });
  }
}
function hat(at,amp,pan,open=false){
  const air=band(6400,14200),metal=band(3800,11600);
  add(pulse,at,open?.43:.16,amp,pan,t=>{
    const cym=metal((sine(3741*t)+sine(6327*t))*(sine(484*t)+sine(2451*t)));
    return (air(noise())*1.5+.12*cym)*edge(t/.001)*exp(-t/(open?.089:.023))*tail(t,open?.19:.085,.019);
  });
}
function glint(at,key,amp,pan){
  const f=hz(key);
  add(pulse,at,.205,amp,pan,t=>{
    const x=f*t;
    return (.64*square(x)+.25*sine(x*2)+.11*sine(3*x))*edge(t/.0025)*exp(-t/.061)*tail(t,.094,.015);
  });
}
function tom(at,key,amp,pan){
  const f=hz(key);
  add(pulse,at,.47,amp,pan,t=>{
    const x=f*t+.51*edge(t/.023);
    return (velvet(x)+noise()*.24*exp(-t/.012))*edge(t/.001)*exp(-t/.099)*tail(t,.24,.043);
  });
}
function wash(at,amp,reverse=false){
  const len=reverse?1.8:2.1;
  for(const side of [1,-1]){
    const air=band(reverse?1300:3700,10800);
    let smooth=0;
    add(pulse,at-(reverse?len*sr/step:0),len,amp,.72*side,t=>{
      const k=reverse?t/len:1-t/len;
      const env=k*k*k*min(1,t/.014,(len-t)/.025);
      smooth+=coef(1200+k**3*10400)*(air(noise())-smooth);
      return smooth*env;
    });
  }
}
// Tuned sheet metal, struck at the rim. Non-harmonic partials decay independently.
function rim(track,at,key,amp,pan,ring=.21){
  const f=hz(key);
  add(track,at,ring*7,amp,pan,t=>{
    const x=f*t,d=exp(-t/ring);
    return (sine(x)*d+.54*sine(2.756*x)*d**2+.26*sine(5.409*x)*d**3+
      .29*(noise()+sine(8.94*x))*exp(-t/.008))*edge(t/.0011);
  });
}
function swell(at,key,amp,pan){
  const f=hz(key),len=step*3/sr;
  add(bed,at-3,len+.25,amp,pan,t=>{
    const x=t*f;
    return (.74*velvet(x)+.41*sine(x*2.006))*min(1,t/len)**3*tail(t,len,.037);
  });
}
// Bowed, slightly detuned saws. Use a separate bus for the phase change.
function bow(track,at,key,len,amp,pan){
  const f=hz(key),gate=len*step/sr;
  add(track,at,gate+.36,amp,pan,t=>{
    const x=f*t+.032*sine(5.22*t);
    return tanh(.60*bright(x)+.58*cloud(x*1.005+.13)+.44*reed(.996*x))*
      edge(t/.012)*(.64+.34*exp(-t/.081))*tail(t,gate,.051);
  });
}
module.exports={sr,step,frames,bus,bed,pulse,hook,accent,midi,random,noise,pad,foundation,chime,keyChord,lead,bass,kicks,kick,snare,hat,glint,tom,wash,rim,swell,bow};

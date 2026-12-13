'use strict';
// Run with Node.js. No external samples, plugins or packages.
const fs=require('node:fs'),path=require('node:path');
const id=process.argv[2],score=require('./曲目.cjs')[id];
if(!score || !process.argv[3])throw Error('node 导出.cjs <track id> <output folder>');
const {title,once}=score;
const arrange=require(id==='outer'?'./编曲.cjs':'./配器.cjs');
const {sr,frames:N,step,bus,bed,pulse,hook,accent,kicks,noise}=require('./音源.cjs');
const output=path.resolve(process.argv[3]),parts=path.join('分轨',title);
const {min,max,abs,exp,log10,sqrt,tanh,round}=Math;
const db=x=>Number((20*log10(max(1e-9,x))).toFixed(2));
function metrics(track,title){
  let energy=0,peak=0,diff=0;
  const [l,r]=track;
  for(let i=0;i<N;i++){
    if(!Number.isFinite(l[i]+r[i]))throw Error('Non-finite signal at '+i);
    energy+=l[i]**2+r[i]**2;
    peak=max(peak,abs(l[i]),abs(r[i]));
    diff+=(l[i]-r[i])**2;
  }
  const rms=sqrt(energy/(2*N));
  console.log(title,{rms:db(rms),peak:db(peak),correlation:(1-diff/energy).toFixed(3)});
  return rms;
}
// A circular, first-order DC/band filter. Warm the state from the end.
function bandlimit(track,lo,hi,level=1){
  const a=1-exp(-2*Math.PI*lo/sr),b=1-exp(-2*Math.PI*hi/sr);
  for(const channel of track){
    let lp=0,hp=0;
    for(let i=once?0:-sr;i<N;i++){
      const x=channel[i<0?i+N:i];lp+=b*(x-lp);hp+=a*(lp-hp);
      if(i>=0)channel[i]=(lp-hp)*level;
    }
  }
}
function delay(track,taps){
  const wet=bus();
  for(const [steps,amount,pan] of taps){
    let j=once?0:N-round(steps*step);
    for(let i=once?round(steps*step):0;i<N;i++){
      wet[0][i]+=track[1][j]*amount*sqrt(1-pan);
      wet[1][i]+=track[0][j]*amount*sqrt(1+pan);
      if(++j===N)j=0;
    }
  }
  bandlimit(wet,215,3680);
  for(let c=0;c<2;c++)for(let i=0;i<N;i++)track[c][i]+=wet[c][i];
}
// Eight mutually scattering delay lines. Pre-roll the last seconds to let
// the previous pass decay across the start point rather than fading to silence.
function space(track,amount,seconds,highpass){
  const wet=bus(),times=[1559,1873,2081,2281,2593,2819,3163,3469];
  const lines=times.map(n=>new Float32Array(n)),z=new Float64Array(8),tap=new Int32Array(8);
  const gain=times.map(n=>10**(-3*n/(sr*seconds))),damp=.38;
  const [l,r]=track;
  let sub=0;
  const a=1-exp(-2*Math.PI*highpass/sr);
  for(let i=once?0:-round(sr*(seconds+.48));i<N;i++){
    const k=i<0?i+N:i,x=(l[k]+r[k])*.5;
    sub+=a*(x-sub);
    let mean=0;
    for(let j=0;j<8;j++){z[j]+=damp*(lines[j][tap[j]]-z[j]);mean+=z[j];}
    const input=(x-sub)-mean*.25;
    for(let j=0;j<8;j++){
      lines[j][tap[j]]=(z[j]+input)*gain[j];
      if(++tap[j]===times[j])tap[j]=0;
    }
    if(i>=0){
      wet[0][i]=(z[0]+z[3]-z[4]-z[7]+.4*z[2])*amount;
      wet[1][i]=(z[1]+z[2]-z[5]-z[6]+.4*z[3])*amount;
    }
  }
  bandlimit(wet,highpass,7360);
  for(let c=0;c<2;c++)for(let i=0;i<N;i++)track[c][i]+=wet[c][i];
}
function makeMix(){
  const tracks=[bed,pulse,hook];
  if(id==='boss'){
    tracks.push(accent);
    bandlimit(accent,130,8500);
    space(accent,.082,1.23,490);
  }
  bandlimit(bed,63,7190,1.06);bandlimit(pulse,28,15100);bandlimit(hook,108,6070);
  delay(hook,[[3,.222,-.64],[6,.123,.72],[9,.063,-.48],[12,.028,.3]]);
  delay(bed,[[2,.117,.52],[5,.063,-.55]]);
  space(bed,.117,2.56,220);space(pulse,.06,.93,680);space(hook,.105,1.96,330);
  for(const track of [bed,hook])for(let i=0;i<N;i++){
    const side=(track[0][i]-track[1][i])*.17;
    track[0][i]+=side;track[1][i]-=side;
  }
  const pump=new Float32Array(N);
  for(const [onset,amp] of kicks){
    for(let j=-168;j<sr*.41;j++){
      if(once && (onset+j<0 || onset+j>=N))continue;
      const i=(onset+j+N)%N;
      const duck=amp/.515*(j<0?(1+j/168)**2:exp(-j/(sr*.089)));
      pump[i]=max(pump[i],duck);
    }
  }
  const mix=bus(),crest=new Float32Array(N);
  for(let c=0;c<2;c++)for(let i=0;i<N;i++){
    bed[c][i]*=1-.29*pump[i];
    hook[c][i]*=1-.085*pump[i];
    pulse[c][i]=.685*tanh(pulse[c][i]*1.51);
    accent[c][i]*=1-.17*pump[i];
    const v=mix[c][i]=bed[c][i]+pulse[c][i]+hook[c][i]+accent[c][i];
    crest[i]=max(crest[i],abs(v));
  }
  const rms=metrics(mix,'pre');
  const trim=(once?.115:id==='menu'?.120:.141)/rms;
  // Stereo-linked peak control, with a short look-ahead and slow release.
  // Identical gain on all stems keeps the summed mix phase-accurate.
  let reduction=0;
  const look=round(sr*.0028),hold=new Float32Array(N);
  for(let i=-sr/2;i<N;i++){
    const k=i<0?i+N:i;
    reduction=max(reduction*.99973,1-.795/(trim*crest[k]));
    if(i>=0)hold[k]=reduction;
  }
  reduction=0;
  for(let i=N+look*6-1;i>=0;i--){
    const k=i>=N?i-N:i;
    reduction=max(reduction-1/look,hold[k]);
    if(i>=N)continue;
    const gain=trim*(1-reduction)*(once?min(1,i/240,(N-i-1)/(sr*.6)):1);
    for(let c=0;c<2;c++){
      for(const stem of tracks)stem[c][i]*=gain;
      mix[c][i]*=gain;
    }
  }
  return mix;
}
function write(track,name){
  const block=Buffer.alloc(44+4*N);
  block.write('RIFF',0);block.writeUInt32LE(block.length-8,4);block.write('WAVEfmt ',8);
  block.writeUInt32LE(16,16);block.writeUInt16LE(1,20);block.writeUInt16LE(2,22);
  block.writeUInt32LE(sr,24);block.writeUInt32LE(4*sr,28);block.writeUInt16LE(4,32);
  block.writeUInt16LE(16,34);block.write('data',36);block.writeUInt32LE(N*4,40);
  for(let i=0;i<N;i++)for(let c=0;c<2;c++){
    const sample=round(32767*track[c][i]+(noise()+noise())*.5);
    if(abs(sample)>32767)throw Error('Clip @ '+i);
    block.writeInt16LE(sample,44+i*4+2*c);
  }
  fs.writeFileSync(path.join(output,name+'.wav'),block);
  metrics(track,name);
}
console.time('render');
arrange(id,score);
const mix=makeMix();
fs.mkdirSync(output,{recursive:true});
write(mix,title);
if(!once && id!=='menu'){
  fs.mkdirSync(path.join(output,parts),{recursive:true});
  write(bed,path.join(parts,'01 环境'));
  write(pulse,path.join(parts,'02 交战'));
  write(hook,path.join(parts,'03 连锁'));
  if(id==='boss')write(accent,path.join(parts,'04 换相'));
}
console.timeEnd('render');

'use strict';
// Render a listening guide outside the game. Use the exact same masters and stems.
const fs=require('node:fs'),path=require('node:path');
const catalog=require('./曲目.cjs'),dir=process.argv[2],rate=48000;
const {sin,cos,PI,round,min,max,abs}=Math;
// Number of bars, then entries of the rhythm, chain, and second-phase parts (in bars).
const montage=[
  ['menu',4],['outer',8,[2,4]],['dock',4],['inner',4],['final',4],
  ['loss',3],['boss',8,[0,2,4]],['victory',4]
];
const read=name=>fs.readFileSync(path.join(dir,name+'.wav'));
const frames=(id,bars)=>round(bars*rate*240/catalog[id].bpm);
const size=montage.reduce((n,[id,bars])=>n+frames(id,bars),0);
const mix=new Float32Array(2*size);
let start=0;
for(const [id,bars,steps] of montage){
  const {title,once}=catalog[id];
  const length=frames(id,bars);
  const files=steps?['01 环境','02 交战','03 连锁','04 换相'].slice(0,steps.length+1)
    .map(name=>read(path.join('分轨',title,name))):[read(title)];
  const extra=once?0:round(rate*.034);
  for(let part=0;part<files.length;part++){
    const data=files[part],onset=part?frames(id,steps[part-1]):0;
    const filter=[0,0];
    for(let i=onset;i<length+extra;i++){
      const u=i/rate;
      let gain=sin(.5*PI*min(1,(i-onset)/(rate*(part && onset?.25:once?.008:.031))));
      if(id==='outer' && !part)gain*=1+.47*max(0,min(1,(4.1-u)/.28));
      if(extra)gain*=cos(.5*PI*max(0,1-(length+extra-i)/(rate*.21)));
      // The chain-breaking field and low-health duck just before the defeat cue.
      const danger=id==='final'?max(0,min(1,(u-7.5)/.38)):0;
      for(let c=0;c<2;c++){
        const v=data.readInt16LE(44+i*4+c*2)/32768;
        filter[c]+=.057*(v-filter[c]);
        mix[(start+i)*2+c]+=gain*(v+danger*(filter[c]-v))*(1-.64*danger);
      }
    }
  }
  start+=length;
}
const out=Buffer.alloc(44+size*4);
read(catalog.menu.title).copy(out,0,0,44);
out.writeUInt32LE(out.length-8,4);out.writeUInt32LE(size*4,40);
for(let i=0;i<mix.length;i++){
  if(!Number.isFinite(mix[i]) || abs(mix[i])>=1)throw Error('Invalid sample '+i);
  out.writeInt16LE(round(32767*mix[i]),44+2*i);
}
process.stdout.write(out);

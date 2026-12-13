'use strict';
const {bed,pulse,hook,accent,midi,pad,foundation,chime,keyChord,lead,bass,kick,
       snare,hat,glint,tom,wash,rim,swell,bow}=require('./音源.cjs');

function melody(id,row,start){
  if(!row)return;
  let end=0,prev;
  for(const token of row.split(' ')){
    const [,s,name,d]=/^(\d+)([A-G]#?\d):([\d.]+)$/.exec(token);
    const pos=+s,key=midi(name),len=+d,t=start+pos;
    if(pos<end || pos+len>16)throw Error(start+' / '+token);
    const slide=pos-end<.45 && Math.abs(prev-key)<5?(prev-key)*.34:-.21;
    const v=(key>74?.86:1)*(pos%4?.91:1)*(len<2?.87:1);
    if(id==='menu' || id==='loss'){
      chime(hook,t,key,.12*v,-.14,.39);
      lead(t+.17,key,len*.94,(id==='loss'?.085:.064)*v,.13,true);
    }else if(id==='final'){
      bow(hook,t,key,len,.128*v,-.24);
      chime(hook,t+.03,key+12,.053*v,.39,.20);
    }else{
      lead(t,key,len,(id==='inner'?.112:.145)*v,.025,false,slide);
      if(id==='inner')chime(hook,t+3,key-12,.047*v,-.57,.44);
      if(id==='boss' || id==='victory')bow(hook,t+.05,key-12,len,.078*v,-.3);
      if(id==='dock')rim(hook,t,key,.058*v,.34,.1);
    }
    prev=key;end=pos+len;
  }
}
function ending(id,bar,t,root,chord,line){
  if(bar===3)return;
  const win=id==='victory';
  if(win){
    for(const p of (bar===2?[0]:bar?[0,6,8,14]:[0,4,8,12])){
      kick(t+p,p===0?.43:.26);
      bass(t+p,root,bar===2?9:2.9,.18);
    }
    for(const p of (bar===2?[0]:bar?[4,10,12,13,14,15]:[4,12]))snare(t+p,p%4?.117:.21,true);
    if(bar!==1)wash(t,.112);
    if(bar===2)wash(t,.087,true);
    chord.forEach((key,i)=>bow(bed,t+i*.11,key,bar===2?10:6,.062,(i-2)*.21));
    for(let i=0;i<(bar===2?10:7);i++)
      chime(bed,t+i*1.25,line[i%5]+(i>=5?12:0),.062-i*.002,(i%2?.45:-.45),.34);
  }else{
    if(bar===0){tom(0,40,.28,-.25);tom(2,35,.146,.25);}
    for(let i=0;i<4;i++)chime(bed,t+i*1.18,chord[4-i],.079,(2-i)*.28,.49);
    bow(pulse,t,root+12,bar===2?6:12,.076,.18);
    if(bar===2)chime(bed,t+2,midi('E5'),.046,.41,.43);
  }
}
function harbor({bar,t,root,chord,line}){
  // Leave the first four bars open. The melody moves from glass to a low answer.
  const lift=bar>=8 && bar<14;
  [0,3,6,10,12,14].forEach((pos,i)=>{
    if(!lift && (i===1 || i===4))return;
    const degree=(bar%2?[1,3,0,2,4,2]:[0,2,1,3,2,4])[i];
    chime(bed,t+pos+.03,line[degree],.044,(i%2?.51:-.55),.3);
  });
  if(bar%4===3){
    swell(t+16,line[2]+12,.047,.49);
    chime(bed,t+11,line[2]+12,.025,-.41,.46);
  }
  if(bar<4 || bar>=15)return;
  for(const p of (lift?[0,6,10]:[0,10])){
    kick(t+p,p===0?.272:.173);
    bass(t+p,root+(p===6?7:0),p===0?4.4:2.9,.108);
  }
  snare(t+8.1,.123,true);
  for(const p of (lift?[2,4,6,7,10,12,14]:[2,6,10,14]))hat(t+p+.07,.051,p%4?.32:-.26);
  if(lift)keyChord(t+6,chord.slice(1),.023);
}
function foundry({bar,t,root,chord,line,turn,middle}){
  // The two presses strike alternate sides, with a short double tap before beat four.
  const pattern=middle?[0,4,7,10,14]:[0,3,5,8,11,12,14];
  pattern.forEach((p,i)=>{
    const key=line[[0,2,1,3,2,4,1][i]];
    rim(bed,t+p,key,p%4===0?.052:.031,i%2?.46:-.45,middle?.28:.148);
    if(i%2===0)chime(bed,t+p,key-12,.059,.15,.223);
  });
  const hits=middle?[0,6,10,13]:turn?[0,3,6,8]:bar%2?[0,4,7,10,14]:[0,3,6,8,11,14];
  hits.forEach((p,i)=>{
    bass(t+p,root+[0,12,0,7,0,12][i],middle?2.74:1.66,i%2?.143:.206,p===3?-3:0);
    if(i%2===0 || p===3)kick(t+p,i?.422:.55);
  });
  for(const p of (middle?[8]:[4,12]))snare(t+p+.045,.305);
  for(const p of (middle?[2,6,14]:[2,5,7,10,13,14]))hat(t+p+.06,p%2?.069:.104,p%2?.46:-.3,p===14);
  for(const p of (middle?[6,14]:[2,6,9,14]))keyChord(t+p+.065,chord.slice(0,4),.032);
  if(bar%2)for(const p of [1,9,11.5])rim(pulse,t+p,root+23,.061,p===1?-.57:.53,.118);
  if(turn)for(let i=0;i<4;i++)tom(t+12+i,root+24-i*3,.21,i*.3-.45);
}
function mirrors({bar,t,root,line,middle,turn}){
  const arc=bar%2?[4,2,3,1,0,1,3,2]:[0,2,1,3,4,3,1,2];
  arc.forEach((degree,i)=>{
    if(middle && i%2)return;
    const pan=(i-3.5)*.17*(bar%2?1:-1);
    chime(bed,t+i*2,line[degree]+(middle?12:0),i%4?.043:.062,pan,.324);
    if(i%2===0)chime(bed,t+i*2+3,line[degree]+12,.027,-pan,.29);
  });
  if(bar%2===0)swell(t+8,line[4],.072,.62);
  if(bar%4===3)swell(t+16,line[2]+12,.048,-.63);
  for(const p of (middle?[0,7,10]:[0,6,9,14])){
    if(p<14)kick(t+p,p?.327:.46);
    bass(t+p,root+(p===6?7:p===14?12:0),p===0?5.55:p===14?1.77:2.83,.175);
  }
  snare(t+8.04,.24);
  for(const p of [2,5,6,10,13,14])hat(t+p+(p%2?.165:.02),p%2?.061:.088,p%2?.42:-.24,p===6);
  if(!middle)for(const p of [1,3,11,15])glint(t+p+.11,line[(p+bar)%5],.037,p>8?.6:-.6);
  if(turn)for(const p of [11,13,14.5])tom(t+p,root+(p===11?24:19),.16,p===11?.38:-.38);
}
function reactor({bar,t,root,line,middle}){
  // 3+3+2. Distant answering notes remain audible in the preparation room.
  const degrees=bar%2?[2,1,0,3,1,2]:[0,1,2,0,4,3];
  for(const [i,p] of [0,3,6,8,11,14].entries()){
    const k=line[degrees[i]];
    chime(bed,t+p,k-12,p%8?.050:.081,p%8?.32:-.21,.22);
    if(p===6 || p===14)rim(bed,t+p,k+12,.020,p===6?-.63:.59,.4);
    if(middle || p%8===0)bow(bed,t+p,root+12,1.8,.048,-.26);
    if(p!==11)bass(t+p,root+(p===6?12:0),p%8?1.41:2.55,.168);
  }
  if(bar%2===1)swell(t+16,line[2],.073,.22);
  for(const p of (middle?[0,3,6,8,11]:[0,3,8]))kick(t+p,p%8?.253:.454);
  for(const p of [6,14]){tom(t+p,root+19,.202,p===6?.28:-.27);snare(t+p,.139,true);}
  for(const p of [2,5,10,13,15])hat(t+p,.084,.29,p===13);
}
function redline({bar,t,root,chord,line,middle,turn}){
  // The dotted figure on the bed leads into a denser sixteenth-note countermelody.
  [0,3,6,8,11,14].forEach((p,i)=>{
    const key=line[[0,2,1,0,3,1][i]];
    bow(bed,t+p,key-12,middle?2.44:1.48,p%8?.072:.103,i%2?.41:-.4);
    chime(bed,t+p,key,.052,i%2?-.36:.42,.175);
  });
  const beats=middle?[0,3,6,9,12]:[0,2,4,6,8,10,12,14];
  for(const p of beats){
    if(turn && p>11)break;
    bass(t+p,root+(p%8===6?12:p===10?7:0),middle?2.51:1.74,p%4?.155:.201);
    if(p%4===0 || p===6 || p===14 && bar%2)kick(t+p,p%4?.349:.519);
    hat(t+p+.035,p%4?.115:.064,p%4?.34:-.31,p===10);
  }
  for(const p of (middle?[8]:[4,12]))snare(t+p+.04,.286);
  for(const p of (middle?[0,9]:[2,7,10,15]))keyChord(t+p,chord.slice(0,4),.026);
  if(turn)for(let j=0;j<7;j++)snare(t+12+j*.5,.076+j*.019,true);
  // Independent of the chain lead. Offbeats and chord answers intensify phase two.
  for(const p of [1,3,5,7,9,11,13,15]){
    const i=(p-1)/2,key=line[[0,1,2,1,3,2,4,3][i]];
    bow(accent,t+p,key+12,.79,i%2?.085:.103,i%2?.47:-.51);
    if(i%2)rim(accent,t+p,key,.093,i%4===1?.28:-.28,.095);
  }
  for(const p of [0,6,10])bow(accent,t+p,chord[p===6?2:0],p===0?4.9:2.22,.121,.02);
}
module.exports=(id,{form,tune,harmony,once})=>{
  for(let bar=0;bar<form.length;bar++){
    if(once && bar===3)break;
    const t=bar*16,[note,voicing,notes]=harmony[form[bar]],root=midi(note);
    const chord=voicing.split(' ').map(midi),line=notes.split(' ').map(midi);
    const middle=bar>=8 && bar<16,turn=bar%8===7 || bar===form.length-1;
    const length=once && bar===2?7.8:14.89;
    foundation(t,root+12,length,.064);
    chord.forEach((k,i)=>pad(t+.039*i,k,length,(id==='boss'?.034:.045)*(i===4?.79:1),(i-2)*.2));
    melody(id,tune[bar],t);
    if(once){ending(id,bar,t,root,chord,line);continue;}
    ({menu:harbor,dock:foundry,inner:mirrors,final:reactor,boss:redline})[id]({bar,t,root,chord,line,middle,turn});
    if(id!=='menu'){
      if(turn)wash(t+16,id==='boss'?.154:.091,true);
      if(bar%8===0)wash(t,id==='boss'?.157:.096);
    }
  }
};

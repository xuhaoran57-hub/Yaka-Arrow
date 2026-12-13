'use strict';
const {form,harmony,tune,reply}=require('./乐谱.cjs');
const {bed,midi,random,pad,foundation,chime,keyChord,lead,bass,kick,snare,hat,glint,tom,wash}=require('./音源.cjs');
const arps=[
  [0,2,1,3,2,4,3,1],[0,2,4,3,1,2,0,3],
  [1,2,3,4,3,2,4,2],[0,3,1,4,2,3,1,2]
];
const beats=[
  [[0,2.75,0],[3,1.6,12],[6,1.75,7],[8,2.5,0],[11,1.65,12],[14,1.65,7]],
  [[0,3.4,0],[4,1.6,0],[6,1.8,12],[8,2.75,0],[11,2.5,7],[14,1.5,12]],
  [[0,1.75,0],[2,1.8,12],[5,1.55,0],[7,1,7],[8,3.4,0],[12,1.6,12],[14,1.5,7]],
  [[0,2.85,0],[3,2.1,7],[6,1.8,12],[8,3.6,0],[12,1.7,7],[14,1.75,0]]
];
function melody(row,bar,companion=false){
  if(!row)return;
  let prev;
  const level=bar>=16 && bar<20?.82:bar>=24?.98:1;
  for(const token of row.split(' ')){
    const match=/^(\d+)([A-G]#?\d):([\d.]+)$/.exec(token);
    if(!match)throw Error(token);
    const [,start,name,duration]=match,pos=+start,key=midi(name),len=+duration;
    if(+start+len>16.05 || prev && prev.end>pos+.02)throw Error('overlap '+bar+' '+token);
    const slide=prev && Math.abs(prev.end-pos)<.36 && Math.abs(prev.key-key)<=5?(prev.key-key)*.43:-.26;
    const amp=(companion?(bar>=24?.061:.054):.144)*level*(pos%4===0?1:.92)*(len<1.5?.77:1)*
      (key>74?.86:1)*(1+.05*(random()-.5));
    lead(bar*16+pos+(companion?.087:0),key,len,amp,companion?-.31:.035,companion,slide);
    prev={key,end:pos+len};
  }
}
function arrange(){
  if(tune.length!==form.length)throw Error('Form mismatch');
  for(let bar=0;bar<form.length;bar++){
    const sym=form[bar],start=16*bar,turn=bar%8===7,light=bar>=16 && bar<20,half=bar>=16 && bar<24;
    const lift=bar>=8 && bar<16 || bar>=24;
    const [letter,voicing,notes]=harmony[sym],root=midi(letter);
    const chord=voicing.split(' ').map(midi),line=notes.split(' ').map(midi);
    const next=midi(harmony[form[(bar+1)%form.length]][0]);
    // A soft bass and broken glass chords let the exploration layer work by itself.
    foundation(start-.12,root+12,14.72,light?.073:.061);
    chord.forEach((key,index)=>{
      const pan=[-.09,-.36,.27,-.21,.38][index];
      const amp=(half?.054:.044)*[1.08,.81,1.02,.92,.84][index];
      if(sym==='E7' && index===4){
        pad(start-.18,key+1,7.25,amp,pan);
        pad(start+7.42,key,7.75,amp,pan);
      }else pad(start-.21+.043*index,key,15.1,amp,pan);
    });
    const pattern=arps[bar%4];
    for(let j=0;j<8;j++){
      if((light && j%2===0) || (turn && j>4) || (!lift && j===3))continue;
      const pan=(j%2===0?-.49:.43)+.17*Math.cos(bar*1.3);
      const gain=(j%4===0?.066:j%2===0?.049:.039)*(light?1.23:1);
      const key=line[pattern[j]]+(j===5 && bar%2===0?12:0);
      chime(bed,start+2*j+(j%2?.047:.01),key,gain,pan,light?.42:.205);
    }
    if(bar%4===1 || bar%4===3){
      chime(bed,start+9,line[1]+12,.024,-.29,.39);
      chime(bed,start+12,line[2]+12,.018,.33,.54);
    }
    melody(tune[bar],bar);melody(reply[bar],bar,true);
    // Kick, syncopated bass and clav stabs. A half-time middle leaves space for the falling answer.
    const patternB=light?[[0,5.6,0],[6,1.9,7],[9,5.4,12]]:
      half?[[0,4.7,0],[6,1.9,7],[9,3.4,0],[13,2.5,12]]:beats[bar%4];
    for(const [pos,len,octave] of patternB){
      if(turn && pos>=12 || (bar===31 && pos>8))continue;
      bass(start+pos,root+octave,len,octave===0?.191:.147,octave===12 && pos===6?-2.35:0);
    }
    if(turn && bar!==31){
      bass(start+12,root+7,1.8,.17);
      bass(start+14,next-1,1.85,.18,2);
    }
    if(!light)for(const pos of (lift?[2,6,11,14]:[6,14])){
      if(turn && pos>=11)continue;
      keyChord(start+pos+.04,chord.slice(1),pos===6?.029:.021);
    }
    const strikes=light?[0,10]:half?[0,6,11]:turn?[0,4,8,11]:
      (lift?[0,4,8,12]:[[0,6,8,11],[0,4,8,14],[0,3,6,8,11],[0,4,8,12]][bar%4]);
    for(const pos of strikes)kick(start+pos,(pos%4===0?.515:.373)*(light?.78:1));
    for(const pos of (half?[8]:[4,12]))snare(start+pos+.052,light?.187:pos===4?.266:.283);
    if(bar%4===2 && !light)snare(start+15.09,.088,true);
    if(lift && !turn && bar%2===1)snare(start+7.08,.076,true);
    if(lift && !turn){
      const ribbon=bar%2===0?[[1,0],[2,1],[3,2],[5,1],[9,0],[10,2],[11,3],[13,2],[15,1]]:
        [[1,2],[3,1],[5,0],[7,1],[9,3],[10,2],[11,1],[13,0]];
      for(const [pos,degree] of ribbon){
        glint(start+pos+.052,line[degree]+12,pos%2?.018:.026,Math.sin(pos*.73+bar)*.62);
      }
    }
    for(let j=0;j<16;j++){
      if(light && j%4!==2 || turn && j>=12)continue;
      if(j%2===1 && !(lift && [3,11,15].includes(j) || j===15 && bar%4===1))continue;
      const open=j%8===6 && !half;
      const amp=(open?.121:j%2!==0?.043:j%4===0?.060:.102)*(.91+.14*random());
      hat(start+j+(j%2?.113:.018),amp,j%2?.46:j%4===2?-.29:.17,open);
    }
    if(bar%8===3 && !half)tom(start+15,root+19,.139,.32);
    if(turn){
      if(bar===7 || bar===23){
        for(const [pos,amp] of [[12.6,.076],[13,.1],[13.55,.09],[14,.153],[15,.189]])snare(start+pos,amp,true);
      }else{
        tom(start+10,midi('E3'),.20,-.34);tom(start+13,midi('B2'),.24,.19);
        tom(start+14.5,midi('E2'),.28,.32);
      }
      wash(start+16,bar===15?.069:.124,true);
    }
    if(bar%8===0)wash(start+.037,light?.063:.134);
  }
}
module.exports=arrange;

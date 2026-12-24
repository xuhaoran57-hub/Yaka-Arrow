// Feedback runs on the simulation clock, never on draw count or the voyage RNG.
function frequencyPulse(center,radius,ink){
  if(!preferences.effects || reducedMotion.matches)return;
  fx.push({kind:'pulse',msg:'',x:center.x,y:center.y,radius,ink,end:t+.24});
}
function drawFrequencyPulse(f,now){
  if(!preferences.effects || reducedMotion.matches || now>=f.end)return;
  const life=Math.min(1,(f.end-now)/.24);
  ctx.save();ctx.globalAlpha=.85*life;
  dial(f.x,f.y,f.radius*(1-.9*life*life),f.ink);
  ctx.restore();
}
const chainTiers=[
  ['连星','#89f6ea'],['破阵','#91c6ff'],['流光','#f1aaff'],['星瀑','#ffe18b']
];
function chainMilestone(arrow,at){
  const tier=arrow.hops/5;
  if(training || !Number.isInteger(tier) || tier<1 || tier>4)return;
  const side=arrow===twinArrow?-1:1;
  fx=fx.filter(f=>f.kind!=='chainTier' || f.side!==side);
  fx.push({kind:'chainTier',side,tier,x:at.x,y:at.y,end:t+.74,msg:chainTiers[tier-1][0]+'  × '+arrow.hops});
  sound.play('chainTier'+tier);
}
function drawChainTier(f,now){
  const stage=chainTiers[f.tier-1];
  if(!stage || f.end<now)return;
  const [,ink]=stage,u=clampUnit(1-(f.end-now)/.74);
  const motion=preferences.effects && !reducedMotion.matches;
  ctx.save();
  const x=f.side>0?13.7:2.3,y=.73;
  ctx.globalAlpha=Math.min(1,(1-u)*5);
  caption(f.msg,x,y,.38,ink,14);
  for(let i=0;i<f.tier;i++)mirrorGem(x+(i-(f.tier-1)/2)*.31,y+.37,.095,ink);
  if(motion && u<.68){
    ctx.globalAlpha*=1-u/.68;
    const count=preferences.effects===2?4+f.tier*2:4;
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count+u*f.side;
      const dx=Math.cos(angle),dy=Math.sin(angle),r=.26+u*(1.2+f.tier*.33);
      pixelLine(f.x+dx*r,f.y+dy*r,f.x+dx*(r+.28),f.y+dy*(r+.28),i%2?ink:'#fff6ce',2);
    }
  }
  ctx.restore();
}
const precisionDuration=.08;
function precisionBreak(enemy,arrow){
  if(training || bossRulesVersion<10 || !arrow.deliberate || arrow.passes!==2 || enemy.hp>0 || a.precise)return;
  m.precisionSlow=precisionDuration;
  fx.push({kind:'cutArc',x:enemy.x,y:enemy.y,msg:'精准击破',end:t+.43});
}
function precisionTime(dt){
  if(!m?.precisionSlow)return dt;
  const slow=Math.min(dt,m.precisionSlow);
  m.precisionSlow-=slow;
  if(m.precisionSlow<1e-8)delete m.precisionSlow;
  return dt-slow*.5;
}
function drawCutArc(f,now){
  if(!preferences.effects || reducedMotion.matches || f.end<=now)return;
  const u=clampUnit(1-(f.end-now)/.43),r=.28+u*1.1;
  ctx.save();ctx.globalAlpha=1-u;
  for(const side of [-1,1]){
    const x=f.x+side*r,y=f.y-side*r*.49;
    pixelLine(f.x,f.y,x,y,'#74f9db',3);
    pixelLine(x,y,x-side*.19,y-.04,'#fff5ce',2);
    pixelLine(x,y,x-side*.07,y+side*.18,'#fff5ce',2);
  }
  ctx.restore();
}
function countsAsEnemy(enemy){
  return !enemy.part && !enemy.prism && !enemy.pillar && !enemy.relayPost;
}
function recordDefeatRun(enemy,stats){
  if(training || !countsAsEnemy(enemy) || bossRulesVersion<10)return;
  if(stats)stats.kills=(stats.kills??0)+1;
  const row=m.series??={fast:0,clean:0,best:0,longest:0,last:0};
  row.fast=t-row.last<=1.6?row.fast+1:1;
  row.clean++;row.last=t;
  row.best=Math.max(row.best,row.fast);row.longest=Math.max(row.longest,row.clean);
  const rank=({3:'迅击',5:'连破',8:'横扫',12:'超越'})[row.fast];
  const clean=row.clean%5===0;
  if(!rank && !clean)return;
  const parts=[];
  if(rank)parts.push(rank+' '+row.fast);
  if(clean)parts.push('无伤 '+row.clean);
  fx=fx.filter(f=>f.kind!=='series');
  fx.push({kind:'series',x:8,y:9.42,msg:parts.join(' · '),end:t+.82});
}
function breakDefeatRun(){
  if(m.series){m.series.clean=0;m.series.fast=0;}
}
function validSeries(row,time){
  return ['fast','clean','best','longest'].every(k=>Number.isSafeInteger(row?.[k]) && row[k]>=0) &&
    row.fast<=row.best && row.clean<=row.longest && Number.isFinite(row.last) && row.last>=0 && row.last<=time;
}
// Different silhouettes remain distinct with the colour channel removed.
const eliteCrests={
  蜂拥:['#61ffce','10101','10101','01010','01010','00100'],
  分裂:['#ff9172','00100','00100','01010','10001','11011'],
  修复:['#75f4a2','00100','00100','11111','00100','00100'],
  供能:['#71c7ff','01110','11011','10001','11011','01110'],
  相位:['#cf9aff','11100','10100','11111','00101','00111'],
  回声:['#ff90ea','01000','10100','00101','00101','00010'],
  加固:['#ffce7b','11111','10101','10101','01110','00100'],
  迅捷:['#8ff6da','10100','01010','00101','01010','10100'],
  召集:['#fba9d7','10101','11111','00100','01110','10101'],
  共鸣:['#a4ddff','00100','01110','11011','01110','00100'],
  静默:['#dab3ff','0110000','1001010','1001001','0110110','1001001','0101001','0000110']
};
function drawEliteCrest(e,r,age=0,second=false){
  const crest=eliteCrests[second?e.extraAffix:e.elite];
  if(!crest || age<0 || age>.34)return;
  const [ink,...rows]=crest,dying=e.hp<=0;
  const u=dying?age/.34:0;
  const reach=r+.055+(reducedMotion.matches || !preferences.effects?0:u*.58);
  ctx.save();ctx.globalAlpha=1-u;
  for(const sign of e.extraAffix?[second?-1:1]:[-1,1]){
    const x=e.x+sign*reach;
    for(const v of [-1,1]){
      const y=e.y+v*reach*.64;
      pixelLine(x,y,x-sign*.19,y-v*.17,ink,2);
      pixelLine(x,y,x,y-v*.22,ink,2);
      if(dying && preferences.effects===2 && !reducedMotion.matches)mirrorGem(x,y,.13*(1-u),ink);
    }
  }
  const size=rows.length,unit=Math.max(.29,13/arcadeView.cssUnit)/size,half=size/2;
  const cx=Math.max(.35,Math.min(15.65,e.x+reach*(second?-.83:.83))),cy=Math.max(.35,e.y-reach*.78);
  ctx.fillStyle='#231831';ctx.fillRect(cx-unit*(half+1),cy-unit*(half+1),(size+2)*unit,(size+2)*unit);
  ctx.fillStyle=ink;
  rows.forEach((row,j)=>{
    for(let i=0;i<size;i++)if(row[i]==='1')ctx.fillRect(cx+(i-half)*unit,cy+(j-half)*unit,unit,unit);
  });
  ctx.restore();
  if(!second && e.extraAffix)drawEliteCrest(e,r,age,true);
}
function drawFinalStrike(enemy,u){
  if(reducedMotion.matches || preferences.effects===0 || u<0 || u>=.86)return;
  const angle=enemy.finalHeading??-.58;
  const ink=sectorInks[sector],reach=2.3+u*4;
  const rays=preferences.effects===2?4+enemy.type%5:3;
  ctx.save();
  ctx.globalAlpha=Math.min(1,(.86-u)*3);
  if(u<.38){
    const q=1-(1-u/.38)**3;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    for(const side of [-1,1]){
      const offset=side*(.055+q*.14);
      pixelLine(enemy.x-dx*reach+dy*offset,enemy.y-dy*reach-dx*offset,
        enemy.x+dx*reach+dy*offset,enemy.y+dy*reach-dx*offset,side<0?'#fff8d4':ink,side<0?3:2);
    }
  }
  for(let i=0;i<rays;i++){
    const theta=angle+2*Math.PI*i/rays+u*.26;
    const d=.5+u*(1.8+(i%2)*.8);
    const x=enemy.x+d*Math.cos(theta),y=enemy.y+d*Math.sin(theta)*.77;
    pixelLine(x,y,x+.46*Math.cos(theta),y+.46*Math.sin(theta),ink,2);
    if(u>.24)mirrorGem(x,y,.18*(1-u),i%2?ink:'#fff0b3');
  }
  ctx.restore();
}
function drawArrowSignature(burst,u,intensity){
  if(!intensity || reducedMotion.matches || u<0 || u>.55)return;
  const {x,y,heading}=burst;
  const dx=Math.cos(heading),dy=Math.sin(heading),r=.2+u*.74;
  ctx.save();ctx.globalAlpha=(1-u/.55)*(intensity===2?1:.62);
  switch(voyageArrow){
    case '双生':
      for(const side of [-1,1])mirrorGem(x+side*dy*r,y-side*dx*r,.11,side===1?'#93fcfc':'#b1abff');
      break;
    case '重鸣':
      dial(x,y,r,'#ff976a');dial(x,y,r*.65,'#ffe5a5');break;
    case '共振':
      for(let i=0;i<6;i++)mirrorGem(x+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3),.066,'#c398ff');
      break;
    case '静默':
      for(const side of [-1,1])pixelLine(x+side*dy*.07,y-side*dx*.07,x+dx*r*1.85,y+dy*r*1.85,'#89fbea',2);
      break;
    default:mirrorGem(x,y,r*.45,'#fff1ae');
  }
  ctx.restore();
}

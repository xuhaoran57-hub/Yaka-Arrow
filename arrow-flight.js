const arrowTypes={
  标准:{jumpRadius:4,outDamage:2,speedScale:1,recallRadius:.6,recallDamage:2,description:'均衡弹速与回程宽度。'},
  双生:{jumpRadius:3,outDamage:1,speedScale:1,recallRadius:.6,recallDamage:1,description:'同时发出两支箭，优先分头索敌。连跳半径 3 格，每支箭的基础直击伤害减 1。'},
  重鸣:{jumpRadius:4,outDamage:2,speedScale:.7,recallRadius:1.2,recallDamage:4,description:'去程和回程慢 30%，基础回程宽度翻倍，回程直接伤害 +2。'},
  共振:{jumpRadius:3,outDamage:2,speedScale:1,recallRadius:.6,recallDamage:2,description:'连跳半径 3 格，挂标时向周围 1.5 格内的敌人传一次标记。'},
  静默:{jumpRadius:0,outDamage:2,speedScale:1,recallRadius:.6,recallDamage:2,description:'朝首个目标直线贯穿，抵达舱壁后悬停，松手召回。'}
};
// Each alternate form overrides one rule of its arrow. Profiles are built once for the simulation.
const arrowForms=Object.fromEntries(Object.entries({
  标准:[{name:'长翎',description:'基础续跳半径从 4 格增至 5 格。',jumpRadius:5},
    {name:'回环',description:'基础回程命中半径从 0.6 格增至 0.9 格。',recallRadius:.9}],
  双生:[{name:'远应',description:'两支箭的基础续跳半径从 3 格增至 4 格。',jumpRadius:4},
    {name:'齐鸣',description:'每支箭的基础去程伤害从 1 增至 2。',outDamage:2}],
  重鸣:[{name:'轻轴',description:'飞行速度从标准箭的 70% 提至 85%。',speedScale:.85},
    {name:'阔刃',description:'基础回程命中半径从 1.2 格增至 1.6 格。',recallRadius:1.6}],
  共振:[{name:'传声',description:'挂标的传播半径从 1.5 格增至 2 格。',markReach:2},
    {name:'余韵',description:'本箭写下和传播的标记多持续 1 秒。',markExtension:1}],
  静默:[{name:'穿云',description:'直线贯穿的基础去程伤害从 2 增至 3。',outDamage:3},
    {name:'归帆',description:'回程飞行速度提高 25%。',returnScale:1.25}]
}).map(([type,variants])=>[type,[{...arrowTypes[type],name:'原型'},...variants.map(v=>({...arrowTypes[type],...v}))]]));
function arrowProfile(type=voyageArrow,form=voyageForm){return arrowForms[type][form];}
function baseOutboundDamage(tipLevel=level(12)){
  const base=arrowProfile().outDamage;
  if(!tipLevel)return base;
  return usesLegacyPiercingTip()?base+tipLevel:base*(100+tipLevel*piercingTipPercent)/100;
}
function equippedArrowName(type=voyageArrow,form=voyageForm){return type+'箭'+(form?' · '+arrowProfile(type,form).name:'');}
function silentEndpoint(origin,heading){
  const dx=Math.cos(heading),dy=Math.sin(heading);
  const tx=Math.abs(dx)<1e-9?Infinity:((dx>0?15.92:.08)-origin.x)/dx;
  const ty=Math.abs(dy)<1e-9?Infinity:((dy>0?9.92:.08)-origin.y)/dy;
  const distance=Math.max(0,Math.min(tx,ty));
  return deckPoint(origin.x+distance*dx,origin.y+distance*dy);
}
function recallRadius(modules=owned,type=voyageArrow,targets=a?.recallTargets?.size??0,form=voyageForm){
  const extra=modules.includes(moduleEffects.wideTrack)?Math.min(3,targets)*.25:0;
  return arrowProfile(type,form).recallRadius+(modules.includes(5)?.5:0)+extra;
}
function recallSpeed(arrow=a){
  const quick=arrow.state==='back'?arrow.quick:has(8)&&fast>t;
  const ballast=arrow.state==='back'?arrow.ballast:has(moduleEffects.ballast);
  const profile=arrowProfile();
  return (quick?24:12)*profile.speedScale*(profile.returnScale??1)*(1+.25*level(14))*(ballast?1.25:1)*(ventVelocity()?1.5:1);
}

// Control points stay aboard the deck, even on a U-turn at the hull.
function deckPoint(x,y) {
  return {x:Math.max(.08,Math.min(15.92,x)),y:Math.max(.08,Math.min(9.92,y))}
}

function cubicPoint(bend,u,target) {
  const v=1-u, w0=v*v*v, w1=3*v*v*u, w2=3*v*u*u, w3=u*u*u;
  // Carry the far handle with the target. A moving enemy never detaches from the arc.
  const far=deckPoint(bend.far.x+target.x-bend.end.x,bend.far.y+target.y-bend.end.y);
  return {
    x:w0*bend.start.x+w1*bend.near.x+w2*far.x+w3*target.x,
    y:w0*bend.start.y+w1*bend.near.y+w2*far.y+w3*target.y
  }
}

function makeArrowBend(arrow,target) {
  const dx=target.x-arrow.x, dy=target.y-arrow.y, gap=Math.hypot(dx,dy);
  if(gap<.16)return null;
  const ux=dx/gap, uy=dy/gap, nx=-uy, ny=ux;
  const hx=Math.cos(arrow.heading), hy=Math.sin(arrow.heading);
  const reversal=(1-hx*ux-hy*uy)/2;
  const lead=Math.min(1.35,gap*(.38+.15*reversal));
  const bow=Math.min(1.7,gap*(.44+.27*reversal));
  const across=hx*nx+hy*ny;
  let side=Math.abs(across)>.12?Math.sign(across):1;
  const midX=arrow.x+dx*.56, midY=arrow.y+dy*.56;
  let far=deckPoint(midX+nx*side*bow,midY+ny*side*bow);
  if((far.x-midX)*nx*side+(far.y-midY)*ny*side<bow*.6){
    side=-side;
    far=deckPoint(midX+nx*side*bow,midY+ny*side*bow)
  }
  return measuredBend(arrow,target,deckPoint(arrow.x+hx*lead,arrow.y+hy*lead),far);
}
function makeReboundBend(arrow,target){
  const dx=Math.cos(arrow.heading),dy=Math.sin(arrow.heading);
  return measuredBend(arrow,target,deckPoint(arrow.x+dx*.8-dy*.75,arrow.y+dy*.8+dx*.75),
    deckPoint(target.x-dx*.65-dy*.75,target.y-dy*.65+dx*.75));
}
function measuredBend(arrow,target,near,far){
  const bend={start:{x:arrow.x,y:arrow.y},near,far,end:{x:target.x,y:target.y},lengths:[0],segment:1,traveled:0};
  // Travel by arc length so the arrow runs through a reversal without stopping at its apex.
  let prev=bend.start;
  for(let i=1;i<=20;i++){
    const point=cubicPoint(bend,i/20,target);
    bend.lengths.push(bend.lengths[i-1]+Math.hypot(point.x-prev.x,point.y-prev.y));
    prev=point
  }
  return bend
}

function flyArrow(target,distance,dt,wall=null,arrow=a) {
  const x=arrow.x, y=arrow.y;
  let bend=arrow.bend;
  const suction=ventVelocity();
  if(suction)bend=arrow.bend=null;
  // Large jumps include the boss changing stations. Reacquire from the current tangent.
  if(bend&&dist(target,bend.end)>1.5)bend=arrow.bend=makeArrowBend(arrow,target);
  let arrived;
  if(bend){
    const lengths=bend.lengths, last=lengths.length-1;
    bend.traveled=Math.min(lengths[last],bend.traveled+distance);
    while(bend.segment<last&&bend.traveled>lengths[bend.segment])bend.segment++;
    const i=bend.segment;
    const frac=(bend.traveled-lengths[i-1])/Math.max(.000001,lengths[i]-lengths[i-1]);
    arrived=bend.traveled>=lengths[last];
    const point=arrived?target:cubicPoint(bend,(i-1+frac)/last,target);
    arrow.x=point.x;arrow.y=point.y
  }else{
    arrived=move(arrow,target,distance)
  }
  if(suction && !arrived)arrow.x=deckPoint(arrow.x+suction*dt,arrow.y).x;
  const plate=arrow.state==='out' && roomTerrain.length && plateContact({x,y},arrow);
  if(plate){
    arrow.x=plate.x;arrow.y=plate.y;arrow.goal=null;arrow.bend=null;arrived=false;
    if(arrow.silentEnd)arrow.silentEnd=plate.end;
    else arrow.plateEnd=plate.end;
    arrowImpact(arrow,'echo',arrow);
  }
  if(wall){
    const entry=wallEntry({x,y},arrow,wall);
    if(entry!==null){
      arrow.x=x+(arrow.x-x)*entry;arrow.y=y+(arrow.y-y)*entry;
      arrow.goal=null;arrow.bend=null;arrow.state='wait';arrow.waitSince=t;arrived=false;
      arrowImpact(arrow,'echo',arrow);
    }
  }
  if(isFinalCore(boss) && boss.phase===3)chargeFromPillars({x,y},arrow,arrow);
  if(Math.hypot(arrow.x-x,arrow.y-y)>.00001){
    arrow.heading=Math.atan2(arrow.y-y,arrow.x-x);
    recordArrowWake(x,y,dt,arrived,arrow)
  }
  if(plate)arrow.heading=plate.heading;
  return arrived
}
function chargeFromPillars(from,to,arrow=a){
  for(const e of es){
    if(!e.pillar)continue;
    const bit=1<<(e.pillar-1);
    if((a.pillarMask & bit) || segmentDistance(e,from,to)>pillarRadius)continue;
    a.pillarMask=(a.pillarMask??0)|bit;
    arrow.energy=Math.min(maxEnergy,(arrow.energy??0)+2);
    m.pillarCrossings=(m.pillarCrossings??0)+1;e.rangAt=t;sound.play('pillar');
  }
}

const wakeLifetime=.5, burstLifetime=.32;
const arrowWake=[],twinWake=[],arrowBursts=[];
function resetArrowEffects(){arrowWake.length=twinWake.length=0;arrowBursts.length=0}

function recordArrowWake(x,y,dt,arrived,arrow=a){
  const wake=arrow===twinArrow?twinWake:arrowWake;
  let last=wake[wake.length-1];
  const power=arrow.state==='out'&&outboundPowered(arrow);
  if(arrow.newTrace||!last||t-last.at>wakeLifetime){
    last={x,y,at:t-dt,start:true,power,energy:arrow.energy??0,returning:arrow.state==='back'};
    wake.push(last);arrow.newTrace=false
  }
  // Sample travel, not frames. The tail has the same lifetime on a phone and a fast display.
  if(arrived||dist(arrow,last)>=.09||t-last.at>=.02){
    wake.push({x:arrow.x,y:arrow.y,at:t,power,energy:arrow.energy??0,returning:arrow.state==='back',accent:wakeAccent(arrow)})
  }
}

const twinWakeColors=['#335971','#41969e','#69c5c1','#92ead7'];
const wakeColors=[
  ['#883050','#bb355e','#ee4165','#ff5268'],
  ['#9f4055','#de555e','#ff785e','#ff9e68'],
  ['#b05b55','#ed875d','#ffb66d','#ffde86']
];
const outfitWakes={
  金羽:[['#924325','#dd7a25','#ffd968','#fffaea'],['#a8612c','#ffad59','#fff096','#fffdec']],
  霜焰:[['#255782','#24a0ba','#9ff7f0','#fbffff'],['#8e4367','#e774a5','#ffc0ca','#fff7dc']],
  铜辉:[['#72373a','#ce5847','#f9ac76','#fff3c0'],['#653c39','#c9775b','#ffc698','#fff2d6']],
  弦光:[['#682f8c','#a446ae','#e580e6','#f7f0ff'],['#24558c','#599bdb','#9fffdc','#f0fff8']],
  靛星:[['#292565','#494ab3','#938dff','#dfeaff'],['#26357b','#3a7acd','#81d9ff','#f4ffff']],
  五色弧:[['#512e91','#df549e','#ffb966','#fff6c1'],['#394280','#4991d2','#71e6d7','#eafff8']],
  星雨:[['#293c76','#495dcb','#59cbff','#dcffff'],['#484190','#757bff','#86deff','#ffffff']],
  月轮:[['#522c70','#9f55af','#efa1eb','#ffecff'],['#67378b','#c96dbc','#ffb1cc','#fff5f5']],
  曙光:[['#9b3a41','#ed6b41','#ffa538','#ffffab'],['#ac4255','#fa696f','#ffbf54','#ffffff']],
  极昼:[['#336874','#44b99d','#89ffc0','#e0ffc9'],['#337680','#5ce3ad','#b5ffc6','#fffcdc']],
  赤霞:[['#79274c','#b64542','#fc7861','#ffcfac'],['#92406d','#d16556','#ff8c6c','#fff0b0']],
  双曜:[['#2d466a','#378e99','#64eddd','#cbfff3'],['#424887','#5779d2','#73dcec','#d0ffd8']],
  熔金:[['#723638','#ae5621','#ec9a32','#ffdc85'],['#815136','#d4742f','#fcbe5d','#fff5ae']],
  虹音:[['#682d72','#ce4f9f','#f591c7','#ffdaf7'],['#784697','#a76adb','#ff9af2','#fff3ff']],
  夜航:[['#303455','#435395','#8d94f9','#ddd8ff'],['#2a3e85','#6867dc','#bdb2ff','#fff8fa']],
  紫电:[['#543871','#8051a5','#bc75d7','#e49cfc'],['#725689','#aa71bc','#e097dc','#ffb2ef']],
  冰蓝:[['#354e84','#4d7fae','#67aeda','#95dcfa'],['#547092','#76a1c4','#9fd6e2','#c1f1f3']],
  航标青焰:[['#255747','#39936b','#65d698','#b1ffd1'],['#42745c','#66b379','#a3e99c','#e0ffd1']],
  双星流金:[['#705128','#a97a32','#edbd59','#ffe9a0'],['#9b6336','#d68b47','#ffbc73','#fff0b8']],
  星云玫瑰:[['#532d75','#a54597','#ff81b6','#ffcae8'],['#803165','#d95896','#ff98b8','#fff0dc']],
  流星蜜金:[['#932846','#f16d39','#ffd153','#ffffdf'],['#893a71','#ee706b','#ffe38d','#fff4c9']],
  月海微光:[['#2c3a88','#3f8cc9','#52e6cd','#eefff5'],['#443f93','#7391f3','#80e0ff','#fff8f6']],
  暮色极光:[['#442760','#ab5ac7','#ff9f94','#fff1a0'],['#26457b','#5c86df','#e79eff','#fff8ff']]
};
function drawWakeStrip(begin,end,now,wake){
  const palette=outfitWakes[outfit.trail];
  const glints=preferences.effects===2 && !reducedMotion.matches && wake!==twinWake &&
    Object.values(dutyStyles).find(([name])=>name===outfit.trail);
  for(let i=begin+1;i<end;i++){
    const last=wake[i-1],point=wake[i];
    const life=Math.max(0,1-(now-point.at)/wakeLifetime);
    const tone=Math.min(3,Math.floor(life*4));
    const heat=Math.min(2,Math.floor((point.energy??0)/3));
    const color=wake===twinWake?twinWakeColors[tone]:(heat<2 && palette?palette[heat]:wakeColors[heat])[tone];
    const width=point.power?4:heat===2&&life>.44?3:2;
    pixelLine(last.x,last.y,point.x,point.y,color,width);
    if(glints && i%7===0 && life>.15){
      const x=point.x+.11*Math.sin(14*now+i),y=point.y-.25*(1-life);
      pixelLine(x-.045,y,x+.045,y,glints[1],2);
      pixelLine(x,y-.075,x,y+.075,'#fffce4');
    }
    if(point.accent && life>.55 && !reducedMotion.matches && preferences.effects!==0){
      const bright=point.accent>=3;
      if(bright || i%(4-point.accent)===0)pixelLine(last.x,last.y,point.x,point.y,point.accent===4?'#c2fff4':'#fff1ba',bright?2:1);
      if(bright && i%5===0 && preferences.effects!==1){
        const dx=point.x-last.x,dy=point.y-last.y;
        for(const s of [-1,1])pixelLine(last.x+s*dy,last.y-s*dx,point.x+s*dy,point.y-s*dx,'#ffbc64');
      }
    }else if(point.power || (point.returning && life>.63 && i%4<2)){
      pixelLine(last.x,last.y,point.x,point.y,point.power?'#ffd366':wake===twinWake?'#bcfbeb':palette?palette[1][3]:'#ffa592');
    }
  }
}
function drawArrowWake(now,wake=arrowWake){
  while(wake.length&&now-wake[0].at>=wakeLifetime)wake.shift();
  let begin=0;
  for(let i=1;i<wake.length;i++){
    if(wake[i].start){drawWakeStrip(begin,i,now,wake);begin=i}
  }
  drawWakeStrip(begin,wake.length,now,wake)
}

function arrowImpact(enemy,kind,arrow=a){
  if(arrowBursts.length>=24)arrowBursts.shift();
  const heading=Number.isFinite(arrow.heading)?arrow.heading:0;
  const dx=Math.cos(heading),dy=Math.sin(heading),size=enemySize(enemy);
  const rx=size*.41,ry=size*(enemy.type===6?.21:.33);
  const contact=kind==='hit'||kind==='boost'||kind==='return';
  const edge=contact?1/Math.hypot(dx/rx,dy/ry):0;
  const mastery=kind==='shatter' && archiveEnabled && !training?arrowMastery(voyageArrow):null;
  const star=mastery?.count>=6?mastery.award.ink:null;
  const halo=kind==='shatter' && Object.values(dutyStyles).find(([name])=>name===outfit.trail)?.[1];
  arrowBursts.push({x:enemy.x-dx*edge,y:enemy.y-dy*edge,heading,at:t,kind,star,halo});
  if(contact)sound.strike(kind);
}
const sparkRays=[[.08,1.12],[-.64,.76],[.85,.84],[-1.42,1],[1.76,.64],[-2.38,.85],[2.88,.68]];
function shieldBreak(enemy){
  arrowImpact(enemy,'shield');
  sound.play('shield');
}
function recordArrowRay(fromX,fromY,enemy,kind){
  if(arrowBursts.length>=24)arrowBursts.shift();
  arrowBursts.push({x:enemy.x,y:enemy.y,fromX,fromY,heading:Math.atan2(enemy.y-fromY,enemy.x-fromX),at:t,kind});
}
function drawArrowImpacts(now){
  while(arrowBursts.length&&now-arrowBursts[0].at>=burstLifetime)arrowBursts.shift();
  const intensity=reducedMotion.matches?Math.min(preferences.effects,1):preferences.effects;
  for(const burst of arrowBursts){
    const u=(now-burst.at)/burstLifetime,fade=1-u;
    if(['hit','boost','return'].includes(burst.kind))drawArrowSignature(burst,u,intensity);
    if(burst.kind==='shield'){
      // A cyan hexagon breaks outwards. Keep the centre clear for damage sparks.
      const spread=intensity===2?.48*(1-fade*fade):0;
      if(intensity || u<.34)for(let i=0;i<6;i++){
        const angle=Math.PI*i/3,dx=Math.cos(angle),dy=Math.sin(angle);
        const x=burst.x+dx*(.45+spread),y=burst.y+dy*(.45+spread);
        const half=.19*(intensity===2?fade:1);
        pixelLine(x-dy*half,y+dx*half,x+dy*half,y-dx*half,u<.36?'#eeffff':'#75cfff',u<.36?3:2);
      }
      continue;
    }
    if(intensity<2 && ['shatter','boost','hit','return','echo','armor'].includes(burst.kind)){
      if(intensity && u<.48){
        const color=burst.kind==='armor'?'#ff9679':burst.kind==='return'?'#abffe6':'#ffdf9c';
        pixelLine(burst.x-.14,burst.y,burst.x+.14,burst.y,color,2);
        pixelLine(burst.x,burst.y-.14,burst.x,burst.y+.14,color,2);
      }
      continue;
    }
    if(burst.kind==='starRay'){
      pixelLine(burst.fromX,burst.fromY,burst.x,burst.y,u<.5?'#ffce5a':'#bd893d',u<.5?3:1);
      const arm=.09+.28*fade;
      pixelLine(burst.x-arm,burst.y,burst.x+arm,burst.y,'#fff3ab',2);
      pixelLine(burst.x,burst.y-arm,burst.x,burst.y+arm,'#fff3ab',2);
      continue;
    }
    if(burst.kind==='splitRay'){
      const k=Math.min(1,u*3);
      const x=burst.fromX+(burst.x-burst.fromX)*k,y=burst.fromY+(burst.y-burst.fromY)*k;
      pixelLine(burst.fromX,burst.fromY,x,y,u<.55?'#ffd269':'#b78356',u<.5?3:1);
      pixelLine(x-.12*Math.cos(burst.heading),y-.12*Math.sin(burst.heading),x,y,'#fff4bd',3);
      continue;
    }
    if(burst.kind==='bell'){
      dial(burst.x,burst.y,3*(1-fade*fade),'#aaffdf');
      dial(burst.x,burst.y,Math.max(.05,3*(1-fade*fade)-.17),'#b99af3');continue;
    }
    if(burst.kind==='aftermark'){
      dial(burst.x,burst.y,.14+.83*fade,'#ffdc8c');
      pixelLine(burst.x-.35*fade,burst.y,burst.x+.35*fade,burst.y,'#fff7ce',2);continue;
    }
    if(burst.kind==='avalanche'){
      dial(burst.x,burst.y,.2+1.8*u,u<.5?'#f1ffff':'#83d9ed');
      dial(burst.x,burst.y,.12+1.3*u,'#acd0ff');continue;
    }
    if(burst.kind==='detonate'){
      if(intensity===2 || u<.52)dial(burst.x,burst.y,intensity===2?.18+u*1.2:.52,u<.55?'#b4fff2':'#56bdb5');
      if(intensity===2 && u<.54){
        const size=.41*fade;
        for(const side of [-1,1]){
          pixelLine(burst.x+size*side,burst.y,burst.x,burst.y-size,'#aeffda',2);
          pixelLine(burst.x+size*side,burst.y,burst.x,burst.y+size,'#62dbbd',2);
        }
      }
      continue;
    }
    if(burst.kind==='armor'){
      for(const sign of [-1,1]){
        const x=burst.x+sign*(.3+u*.65);
        pixelLine(x,burst.y-.46*fade,x+sign*.16,burst.y,'#ffe8b1',3);
        pixelLine(x+sign*.16,burst.y,x,burst.y+.46*fade,'#ff796c',3);
      }
      continue;
    }
    if(burst.kind==='shatter'){
      drawLiveryBurst(burst,u);
      if(burst.halo && u<.72){
        const r=.18+u*.82;
        for(const sign of [-1,1]){
          pixelLine(burst.x,burst.y-r,burst.x+sign*r,burst.y,burst.halo,2);
          pixelLine(burst.x,burst.y+r,burst.x+sign*r,burst.y,burst.halo,1);
        }
      }
      for(let i=0;i<8;i++){
        const direction=burst.heading+i*Math.PI/4, reach=(.12+.85*u)*(i%2?.7:1);
        const x=burst.x+Math.cos(direction)*reach,y=burst.y+Math.sin(direction)*reach+u*u*.24;
        if(burst.star && i%2===0){
          const r=.10*fade;
          pixelLine(x-r,y,x+r,y,burst.star,2);
          pixelLine(x,y-r,x,y+r,'#fff6be',2);
        }else pixelLine(x,y,x+.06*fade,y-.05*fade,i%3?'#a697c3':'#ffdb78',u<.48?3:2);
      }
      continue;
    }
    const scale=burst.kind==='boost'?1.4:burst.kind==='echo'?.8:1;
    const color=burst.kind==='echo'?'#7ff9e0':u<.59?'#ffc258':'#f77d49';
    for(const [relative,reach] of sparkRays){
      const angle=burst.heading+relative,dx=Math.cos(angle)*scale,dy=Math.sin(angle)*scale;
      const tip=(.11+.60*(1-fade*fade))*reach,base=Math.max(.07,tip-.21*fade);
      pixelLine(burst.x+dx*base,burst.y+dy*base,burst.x+dx*tip,burst.y+dy*tip,color,u<.18?2:1);
    }
    if(u<.48){
      const extent=(1-u/.48)*scale;
      pixelLine(burst.x-.21*extent,burst.y,burst.x+.21*extent,burst.y,'#ffaf45',3);
      pixelLine(burst.x,burst.y-.22*extent,burst.x,burst.y+.22*extent,'#fff0a5',2);
      pixelLine(burst.x-.10*extent,burst.y,burst.x+.10*extent,burst.y,'#fff8d9',2);
    }
  }
}

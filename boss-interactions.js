// Keep telegraphs and collisions on the same saved cycle clock.
// All positions in these rigs are world positions, including in mirrored rooms.
const oldGateNotes={
  [crabBoss]:['引开两钳，再往外走。金线亮时松手穿双轴，卸钳露核 3 秒。','肩灯换侧。双钳各锁一次，单穿也能停一钳。'],
  [ramBoss]:['站在入场箭头和条纹墩之间，虚线变实再横移。撞墩扣 4 血，眩晕 2 秒。','看边缘预警，换向连冲。诱撞一座亮墩就能打断连冲。']
};
const interactionNotes={
  [crabBoss]:['黄圈跟人，变红就横移。引开两钳，金线亮时松手穿双轴，露核 3 秒。','肩灯换侧。躲开第一钳后再看第二个圈，回箭穿轴可停下对应的钳子。'],
  [ramBoss]:['虚线变实就横移，车身入场后发箭。引它撞条纹墩可扣 4 血，眩晕 2 秒。','换向连冲也会先锁线。横移后追击，诱撞一座亮墩就能打断连冲。'],
  [craneBoss]:['引吊钩到方座上，回程切扣砸座扣 6 血。没切开就躲开圆影。','轮流引向发亮的支座。远轨会折返，红圈固定后撤离。'],
  [tugBoss]:['引带缆蜂挡住锁定重弹，反炸蜂巢。也可先拆炮，趁舰桥外露追击。','两舷分开时引蜂挡炮，合拢时连打。双舷停工后留意舰桥瞄线。'],
  [conductorBoss]:['去程碰亮领拍号角，双环合拢时松手回送，消波并扣 5 血。','读两格短拍、三格长拍。漏拍往亮缝躲。','换边接第二拍。第一拍漏掉可补救，连中加 1 秒破绽。']
};
function interactionHint(room,stage=1){
  const type=firstRotationType+room-firstRotationRoom;
  if(bossRulesVersion>=23 && type===craneBoss && stage===1)return '吊钩对准方座时回程切扣。砸中扣 6 血，取消扇射，本轮副箭恢复完整破甲。';
  if(bossRulesVersion>=22 && type===conductorBoss && stage===1)return '去程碰亮号角，双环合拢时松手回送。前 4 次扣 5 血，第 5 次起扣 10 血。';
  return (bossRulesVersion<16 && oldGateNotes[type] || interactionNotes[type])?.[stage-1];
}
function bounded(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
function pilotPoint(){return {x:p.x,y:p.y};}

// Count successful volleys at the first launch point, including a twin volley only once.
const fireLockBosses=new Set([crabBoss,craneBoss,tugBoss,scribeBoss,conductorBoss]);
const fireLockRadius=1.05,fireLockGap=1.25,fireLockDelay=1;
function resolveFireLock(outcome){
  const counts=m.fireLocks;
  if(!counts?.pending)return;
  counts[outcome]++;
  delete counts.pending;
}
function clearFireLock(e,reason){
  if(e.fireLock?.at!==undefined)resolveFireLock(reason);
  delete e.fireLock;
}
function updateFireLock(e,launched=false){
  if(!fireLockBosses.has(e.type))return;
  if(t<e.spawn || e.hp<=0 || e.shieldUntil>t || e.breach>t || e.rig.suppressed){
    clearFireLock(e,e.hp<=0?'ended':e.shieldUntil>t?'phase':'breach');return;
  }
  const mark=e.fireLock;
  if(mark && dist(mark,p)>=fireLockRadius)clearFireLock(e,'escaped');
  else if(mark && t-mark.last>fireLockGap)clearFireLock(e,'expired');
  const counts=m.fireLocks;
  if(launched){
    const lock=e.fireLock??={...pilotPoint(),shots:0};
    lock.last=t;
    if(lock.shots<3 && ++lock.shots===3){
      lock.at=t+fireLockDelay;
      if(counts){counts.total++;counts.pending=true;}
      bossCue(e,'连击受阻');
      sound.play('warn');
    }
  }
  if(e.fireLock?.at!==undefined && t>=e.fireLock.at){
    e.fireLock.at=t+fireLockDelay;
    const before=p.hp;
    bossAttack(e);sound.effect('counter');hurt(e,'定点反击');
    if(counts){
      const loss=Math.max(0,before-Math.max(0,p.hp));
      if(counts.pending)resolveFireLock(loss?'hit':'blocked');
      else{counts.repeats++;if(loss)counts.repeatHits++;}
      counts.damage+=loss;
    }
  }
}

const clawFirst=.8,clawSecond=1.6,clawClose=2.65,clawEnd=3.04;
const clawDropRadius=.88;
const clawDrops=[
  {slot:'farClaw',bit:1,key:'first',y:5.25,start:0,lock:clawFirst,land:1.45},
  {slot:'nearClaw',bit:2,key:'second',y:6.65,start:clawFirst,lock:clawSecond,land:2.55}
];
function clawSide(e,s){
  return (mirror?-1:1)*(e.phase===2 && s.round%2?-1:1);
}
function clawJaw(s,bit){
  const mark=bit===1?s.first:s.second;
  if(!mark)return;
  const end=s.second && !s.stopped?{x:(s.first.x+s.second.x)/2,y:(s.first.y+s.second.y)/2}:mark;
  return {mark,end};
}
function stepTrackingClaws(e,s,u,dt){
  if(s.unlatched){
    if(u>=5.25 && !(e.breach>t))newBossCycle(e,t);
    return;
  }
  const side=clawSide(e,s);
  for(const {key,start,lock} of clawDrops){
    if(u>=start && (!s[key] || u<lock))s[key]=pilotPoint();
    if(crossesTime(u,dt,lock))sound.play('warn');
  }
  // Luring the drops apart lines up both axles with the lamp and the return lane.
  const other=s.second??s.first,span=other.x-s.first.x;
  const dx=(Math.abs(span)<.45?side:Math.sign(span))*bounded(Math.abs(span)*.48,.82,1.32);
  const mid=bounded((s.first.x+other.x)/2,3.8,12.2);
  const lane=y=>mid+(y-5.95)*dx/1.4;
  const open=e.breach>t;
  const reach=ramp(u,0,clawFirst)*(1-ramp(u,clawEnd,3.85));
  const spread=bossRulesVersion>=17?Math.sign(dx)*ramp(u,clawFirst,clawSecond)*(1-ramp(Math.abs(span),.25,1.2)):0;
  e.x=lane(3.95);e.y=3.95;
  const lamp=rigPart('lamp');lamp.x=lane(2.55);lamp.y=2.55;
  for(const {slot,y,bit,key,land} of clawDrops){
    const arm=rigPart(slot),ext=bit===1?reach:reach*ramp(u,clawFirst,clawSecond);
    arm.x=e.x+(lane(y)-e.x)*ext;arm.y=e.y+(y-e.y)*ext;
    arm.x+=spread*ext*(bit===1?-.95:.8);
    arm.hp=ext>0 && !open && !(s.stopped&bit)?1:0;
    if(!arm.hp)continue;
    if(bossRulesVersion>=16){
      if(crossesTime(u,dt,land)){
        bossAttack(e);cueImpact(s[key],'slam',{radius:clawDropRadius});
        if(dist(p,s[key])<clawDropRadius)hurtAt(e,'落钳',s[key],clawDropRadius);
      }
    }else if(!s.bitPlayer && u>=clawClose && u<clawEnd){
      if(crossesTime(u,dt,clawClose)){bossAttack(e);sound.effect('melee');}
      const {mark,end}=clawJaw(s,bit);
      if(segmentDistance(p,mark,end)<.88){hurt(e,'合钳');s.bitPlayer=true;}
    }
  }
  if(!open && s.round && crossesTime(u,dt,4.15))aimedVolley(e,3,.26,3.2);
  if(u>=5.25 && !(e.breach>t))newBossCycle(e,t);
}
function stopTrackingClaw(b,s,arm,arrow,u){
  if(u<clawFirst || (arm.part==='nearClaw' && u<clawSecond) || u>=clawEnd || s.unlatched)return;
  const bit=arm.part==='farClaw'?1:2;
  if(arrow.clawCycle!==s.start){arrow.clawCycle=s.start;arrow.clawMask=0;}
  arrow.clawMask|=bit;s.stopped=(s.stopped??0)|bit;arm.hp=0;
  if(arrow.clawMask===3){
    s.unlatched=true;s.cellReady=true;b.breach=t+3;
    rewardBossMove(b,'双钳脱落 · 露核 3 秒');
  }else bossCue(b,'停钳');
}
// Axles stand still between the second lock and retraction. Predict the
// curved return to a moving hand, with the same initial overlap rule as recall().
function clawsAligned(arrow,radius){
  const s=boss.rig,u=t-s.start;
  if(u<clawSecond || u>=clawEnd || s.stopped || boss.shieldUntil>t ||
    !['wait','out'].includes(arrow.state))return false;
  const far=rigPart('farClaw'),near=rigPart('nearClaw');
  if(!far.hp || !near.hp)return false;
  const tip={x:arrow.x,y:arrow.y},home=pilotPoint(),speed=recallSpeed(arrow),pace=4*(1+.12*level(16));
  let mask=0,blocked=(dist(tip,far)<radius?1:0)|(dist(tip,near)<radius?2:0);
  for(let age=u+simulationStep;age<clawEnd;age+=simulationStep){
    movePilot(simulationStep,pace,home);
    resolveHullContact(boss,home,s.start+age);
    const from={x:tip.x,y:tip.y},done=move(tip,home,speed*simulationStep);
    for(let bit=1;bit<=2;bit++){
      const part=bit===1?far:near;
      if(blocked&bit){if(dist(tip,part)>=radius)blocked&=~bit;}
      else if(segmentDistance(part,from,tip)<radius)mask|=bit;
    }
    if(mask===3)return true;
    if(done)break;
  }
  return false;
}

// A transit car remains alive at the boundary. Only its in-bounds travel
// and its stunned stop are targets. The edge arrow is not an enemy.
const crossingBuffers=[[3.4,3.1],[12.6,7.75]];
const bufferRadius=.72;
// The silent arrow keeps its launch heading. Lead the car along the locked
// lane only as far as its first buffer contact (or the edge of the arena).
function crossingAim(e,speed){
  const s=e.rig,dx=s.exit.x-e.x,dy=s.exit.y-e.y;
  if(!dx && !dy)return e;
  const post=s.buffer===null?null:fixedPoint(...crossingBuffers[s.buffer]);
  const end=post?returnEntryTime(post,e.x,e.y,dx,dy,bufferRadius)??1:1;
  const ratio=crossingSpeed(s)/(speed*Math.hypot(dx,dy));
  const aim={x:e.x,y:e.y};
  // Each estimate of flight time refines the car's travel by a factor <= .55.
  for(let i=0;i<8;i++){
    const f=Math.min(end,dist(p,aim)*ratio);
    aim.x=e.x+dx*f;aim.y=e.y+dy*f;
  }
  return aim;
}
function planCrossing(e,s){
  const vertical=s.edge%2===1,fromEnd=s.edge>=2,extent=vertical?10:16,width=vertical?16:10;
  const along=vertical?p.y:rigX(p.x),across=vertical?rigX(p.x):p.y;
  let slope=0;
  if(e.phase===2){
    const sign=s.round%4<2?1:-1;
    slope=bounded(sign*.30,Math.max((across-width)/along,-across/(extent-along)),
      Math.min(across/along,(width-across)/(extent-along)));
  }
  const point=at=>{
    const q=bounded(across+slope*(at-along),0,width);
    return vertical?fixedPoint(q,at):fixedPoint(at,q);
  };
  s.origin=point(fromEnd?extent:0);s.exit=point(fromEnd?0:extent);
  s.aim=pilotPoint();
  s.buffer=null;
  let nearest=Infinity;
  crossingBuffers.forEach(([x,y],i)=>{
    const post=fixedPoint(x,y),distance=dist(post,s.origin);
    if(s.cooling!==i && distance<nearest && segmentDistance(post,s.origin,s.exit)<bufferRadius){
      s.buffer=i;nearest=distance;
    }
  });
}
function resetCrossing(e,s,last){
  s.edge=last?.edge===undefined?0:(last.edge+1)%4;
  s.followUp=e.phase===2 && last?.stall===t && !last.followUp && last.hitPost===undefined;
  s.cooling=last?.hitPost??null;s.transit=true;
  planCrossing(e,s);
  e.x=s.origin.x;e.y=s.origin.y;
}
function stepCrossing(e,s,u,dt){
  if(s.stall){
    if(t>=s.stall)newBossCycle(e,t);
    return;
  }
  if(u<ramLockTime){
    planCrossing(e,s);e.x=s.origin.x;e.y=s.origin.y;
  }
  if(crossesTime(u,dt,ramLockTime))sound.play('warn');
  if(u<ramLaunchTime())return;
  if(crossesTime(u,dt,ramLaunchTime())){bossAttack(e);sound.effect('rush');}
  s.transit=false;
  const old={x:e.x,y:e.y};
  e.angle=Math.atan2(s.exit.y-e.y,s.exit.x-e.x);
  const left=move(e,s.exit,crossingSpeed(s)*dt);
  const post=s.buffer===null?null:fixedPoint(...crossingBuffers[s.buffer]);
  const hit=post && segmentDistance(post,old,e)<bufferRadius;
  if(!hit && segmentDistance(p,old,e)<.70)hurt(e,'冲锋');
  if(hit){
    sound.stopEffects('rush');sound.effect('crash');
    s.hitPost=s.buffer;s.stall=t+2;e.breach=s.stall;s.transit=false;
    rewardBossMove(e,'撞墩 · 眩晕 2 秒',ramImpactDamage);
    if(e.rig!==s || e.hp<=0)return;
  }else if(!left)return;
  else s.stall=t; // Finish a committed pass before switching phase.
  if(e.phase===1 && e.hp===e.maxHp/2){enterBossPhase(e);return;}
  if(left && !hit)newBossCycle(e,t+(s.followUp?.38:0));
}

const craneLock=2.6,craneRelease=3.7,craneFall=.65,craneRadius=1.25,craneFanAt=4.85,craneFanSpread=.19;
function craneSeat(e,s){
  return e.phase===1?e.x:rigX(s.round%2?10.9:6.2);
}
function cutCrane(e,s,hook,u){
  if(!s.drop && u>=1.25 && u<craneRelease){
    cueBurst('cable',hook,.44,{},1);
    s.drop={x:hook.x,y:4,at:t,cut:true};hook.hp=0;
  }
}
function stepHomingCrane(e,s,u,dt){
  const head=rigPart('hoist'),hook=rigPart('hook'),far=e.phase===2 && s.round%2;
  if(!s.drop){
    if(!s.aim || u<craneLock)s.aim=pilotPoint();
    if(crossesTime(u,dt,craneLock))sound.play('warn');
    const target=far && u<1.15?rigX(13):s.aim.x;
    head.x+=bounded(target-head.x,-7*dt,7*dt);head.y=far?1.02:1.32;
    hook.x=head.x;hook.y=head.y+1.88;hook.hp=1;
    if(u>=craneRelease){
      s.drop={...s.aim,at:t,cut:false};hook.hp=0;sound.effect('drop');
    }
  }
  if(s.drop && !s.landed && t>=s.drop.at+craneFall){
    bossAttack(e);
    s.landed=true;
    const onSeat=s.drop.cut && Math.abs(s.drop.x-craneSeat(e,s))<.95;
    cueImpact(s.drop,'slam',{radius:craneRadius,success:onSeat});
    for(const bee of live().filter(f=>f.type===0 && dist(f,s.drop)<1.65))loseEnemyHealth(bee,8);
    if(dist(p,s.drop)<craneRadius)hurtAt(e,'配重落点',s.drop,craneRadius);
    if(onSeat){
      s.suppressed=true;rewardBossMove(e,bossRulesVersion>=23?'扇射取消 · 副箭破甲增强':'击穿支座 · 扇射取消',6);
      if(e.rig!==s || e.hp<=0)return;
    }
  }
  if(crossesTime(u,dt,.45) && !live().some(f=>f.type===0))spawn(0,rigX(4),4.5,.8,true);
  if(!s.suppressed && crossesTime(u,dt,craneFanAt-.46))sound.effect('charge');
  if(crossesTime(u,dt,craneFanAt) && !s.suppressed)aimedVolley(e,5,craneFanSpread,3.7);
  if(u>=6.2)newBossCycle(e,t);
}

// The cable is attached to a real, killable bee. A locked line can snag
// it long enough for the cannonball, even when the player sidesteps.
function towBee(){return es.find(f=>f.towed && f.hp>0 && f.spawn<=t);}
const tugLock=2.7,tugFire=3.45;
function stepCableTug(e,s,u,dt){
  const gap=e.phase===2?1.25+2.95*Math.sin(u*Math.PI/7)**2:2.4;
  const gun=rigPart('gun'),hive=rigPart('hive');
  gun.x=rigX(8-gap);hive.x=rigX(8+gap);e.x=rigX(e.phase===2?8-gap:8);
  if(hive.hp>0 && crossesTime(u,dt,.35)){
    const helpers=es.filter(f=>f.tugBee && f.hp>0);
    for(let i=helpers.length;i<2;i++){
      const bee=spawn(0,hive.x+(i?.4:-.4),hive.y+.4,.55,true);
      bee.tugBee=true;helpers.push(bee);
    }
    hive.firedAt=t;
    for(const [i,bee] of helpers.entries())bee.towed=i===0;
  }
  if(gun.hp>0 && u>=1.2 && u<tugFire){
    if(u<tugLock || !s.aim){
      s.aim=pilotPoint();s.muzzle={x:gun.x,y:gun.y};
    }else gun.x=s.muzzle.x;
    gun.angle=Math.atan2(s.aim.y-gun.y,s.aim.x-gun.x);
    if(crossesTime(u,dt,tugLock)){
      sound.play('warn');
      const bee=towBee();
      if(hive.hp>0 && bee && segmentDistance(bee,s.muzzle,tugLineEnd(s))<.61)bee.snared=t+1.7;
    }
  }
  if(gun.hp>0 && crossesTime(u,dt,tugFire)){
    bossAttack(e);gun.firedAt=t;s.shell={...s.muzzle};
    cueBurst('jet',gun,.32,{angle:gun.angle,count:1,spread:0,centerGap:0});
  }
  if(s.shell){
    const old={...s.shell},done=move(s.shell,tugLineEnd(s),10*dt),bee=towBee();
    if(hive.hp>0 && bee && segmentDistance(bee,old,s.shell)<.62){
      delete s.shell;s.backfire=true;
      loseEnemyHealth(bee,bee.hp);
      if(hive.hp>0)loseEnemyHealth(hive,hive.hp);
      sound.effect('counter');bossCue(e,'炮击回传 · 蜂巢停工');
    }else if(segmentDistance(p,old,s.shell)<.43){hurt(e,'重弹');delete s.shell;}
    else if(done || s.shell.x<0 || s.shell.x>16 || s.shell.y<0 || s.shell.y>10)delete s.shell;
  }
  if(!s.backfire){
    if(crossesTime(u,dt,5.05))s.bridge=pilotPoint();
    if(crossesTime(u,dt,5.75) && s.bridge){
      e.angle=Math.atan2(s.bridge.y-e.y,s.bridge.x-e.x);volley(e,3,.22,4);
    }
  }
  if(u>=7)newBossCycle(e,t);
}
function tugLineEnd(s){
  const angle=Math.atan2(s.aim.y-s.muzzle.y,s.aim.x-s.muzzle.x);
  return {x:s.muzzle.x+20*Math.cos(angle),y:s.muzzle.y+20*Math.sin(angle)};
}

// Every beat has its own horn, stamp and one-second response window.
// The optional second response can never deal the direct damage twice.
function conductorScore(e,u){
  const firstLong=e.phase>=2 && [1,2].includes(e.rig.round%4);
  const secondAt=(firstLong?2.95:2.15)+1.45;
  const second=e.phase===3 && u>=secondAt;
  const long=second?!firstLong:firstLong,offset=second?secondAt:0;
  const open=long?2.95:2.15,close=open+1;
  return {second,offset,age:u-offset,open,close,beats:long?3:2,
    horn:(e.rig.round%2===1)!==second?'rightHorn':'leftHorn'};
}
function conductorAnswered(s,score){return score.second?s.encore:s.answered;}
function touchHorn(e,part,arrow){
  const s=e.rig,beat=conductorScore(e,t-s.start);
  if(part===beat.horn && !conductorAnswered(s,beat) && beat.age>=0 && beat.age<beat.close)
    arrow.hornBeat=s.start+beat.offset;
}
function answerPhrase(e,flights){
  const s=e.rig,beat=conductorScore(e,t-s.start);
  if(conductorAnswered(s,beat) || !flights.some(f=>f.hornBeat===s.start+beat.offset))return;
  if(beat.age<beat.open){
    if(!s.early){s.early=true;bossCue(e,'早了 · 等双环合拢');}
    return;
  }
  if(beat.age>=beat.close)return;
  if(m.tactics && !s.phraseOffered){s.phraseOffered=true;m.tactics.windows++;}
  if(beat.second)s.encore=true;
  if(beat.second && s.answered){
    e.breach=Math.max(e.breach??0,t)+1;bossCue(e,'连拍 · 破绽加 1 秒');
  }else{
    s.answered=true;e.breach=t+2;
    const boosted=m.tactics && ++m.tactics.answers>=5;
    rewardBossMove(e,boosted?'回送 · 音浪取消 · 10':'回送 · 音浪取消',boosted?10:5);
  }
}
function waveGap(e,horn){
  if(e.phase===1 && !e.rig.round)return 0;
  return horn.x<8?-.38:.38;
}
function stepScoredConductor(e,s,u,dt){
  const beat=conductorScore(e,u),horn=rigPart(beat.horn);
  if(beat.second && crossesTime(u,dt,beat.offset)){delete s.aim;delete s.early;}
  // A second horn can rescue a missed phrase, but can never score a second damage reward.
  if(m.tactics && !s.phraseOffered && beat.age>=beat.open){s.phraseOffered=true;m.tactics.windows++;}
  const active=!conductorAnswered(s,beat);
  if(active && beat.age<beat.close){
    if(!s.aim || beat.age<beat.open)s.aim=pilotPoint();
    if(crossesTime(beat.age,dt,beat.open))sound.play('warn');
  }
  if(crossesTime(beat.age,dt,beat.close) && !s.answered){
    const aim=s.aim??p;
    const center=Math.atan2(aim.y-horn.y,aim.x-horn.x)+waveGap(e,horn);
    for(const side of [-1,1]){horn.angle=center+side*.50;volley(horn,3,.14,3.8);}
    if(!s.early)bossCue(e,'漏拍 · 移入亮缝');
  }
  if(e.phase>=2 && crossesTime(u,dt,1.05))
    aimedVolley(rigPart(beat.horn==='leftHorn'?'rightHorn':'leftHorn'),1,0,3.0);
  if((e.phase<3 || beat.second) && beat.age>=beat.close+1.8)newBossCycle(e,t);
}

const interactivePatterns={
  [crabBoss]:stepTrackingClaws,[ramBoss]:stepCrossing,[craneBoss]:stepHomingCrane,
  [tugBoss]:stepCableTug,[conductorBoss]:stepScoredConductor
};

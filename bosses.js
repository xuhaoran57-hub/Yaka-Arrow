// The numeric room and actor IDs are part of saved voyages.
const firstRotationRoom=27,firstRotationType=19,rigPartType=27;
const [crabBoss,ramBoss,craneBoss,tugBoss,scribeBoss,tideBoss,trainBoss,conductorBoss]=[19,20,21,22,23,24,25,26];
const rotationBosses=[
  {name:'双钳门卫',hp:60,at:[9,4],parts:[['lamp',10,2.3],['farClaw',10.9,5.4],['nearClaw',11.2,6.4]],metric:'双轴卸钳',
   notes:['借背灯把箭送过钳轴，双圈亮起时松手。','伸钳侧交替，等两轴就位再收。']},
  {name:'撞轨哨车',hp:60,at:[8,3],parts:[],metric:'诱撞缓冲墩',
   notes:['站在车头与条纹墩之间，瞄线锁定后横移。','短冲后另有长冲，用第二次锁线诱撞。']},
  {name:'落锤吊机',hp:64,at:[9,4],parts:[['hoist',5,2.4],['hook',5,3.45]],metric:'配重命中',
   notes:['吊起哨箭，等箱影套住机座，收箭扫过方扣。','看轨道箭头，远轨会先停再折返。']},
  {name:'并舷拖舰',hp:64,at:[8,3.75],parts:[['gun',5.6,4.8],['hive',10.4,4.8]],metric:'舷部停工',
   notes:['拆左炮减轻弹幕，或拆右巢腾出走廊。','舰桥折向高桅船，两舷靠拢时可借蜂连打。']},
  {name:'回声书记官',hp:64,at:[8,3.5],parts:[['reel',8,2]],metric:'回声击中读头',
   notes:['把回程写过竖起的读头，然后离开自己的轨迹。','读头交替竖起，把下一条回程写到对侧。']},
  {name:'引潮星仪',hp:64,at:[8,5],parts:[['probe',8,2.2],['lens',8,3.65]],metric:'透镜反潮',
   notes:['借横流调整虚线，让回程先过透镜再穿球心。','透镜停靠后会折返，背风板后可等退潮。']},
  {name:'断环列车',hp:100,at:[3,4],parts:[['wagon',3,5.8],['coupler',8,5.3]],metric:'截停列车',
   notes:['踩亮道岔踏板，让下一辆车驶入检修支线。','先放机车通过，再踩板可把供电车留在近侧。','两车并线时，把回程拉过受电臂，车组会断电停车。']},
  {name:'终曲指挥机',hp:100,at:[8,3.4],parts:[['leftHorn',5.7,4.65],['rightHorn',10.3,4.65]],metric:'回送广播',
   notes:['去程触到张开的号角，灯环落入刻槽时松手。','跟随张口的领拍号角，侧移避开另一舷慢弹。','两次落拍都可应答，回送一次就能让指挥臂停摆。']}
];
function rotationRoom(room){return rotationBosses[room-firstRotationRoom];}
function rotationActor(enemy){return enemy && rotationBosses[enemy.type-firstRotationType];}
function drawBossRoster(voyageSeed){
  return sectorPlans.map((plan,s)=>{
    // Separate streams for the four draws. Combat, doors and rewards keep their own RNG.
    let bits=voyageSeed^Math.imul(s+1,0x9e3779b9);
    bits=Math.imul(bits^(bits>>>16),0x85ebca6b);
    bits=Math.imul(bits^(bits>>>13),0xc2b2ae35);
    const pick=((bits^(bits>>>16))>>>0)%3;
    return pick?firstRotationRoom+2*s+pick-1:plan.bossRoom;
  });
}
function validBossRoster(rooms,voyageSeed){
  if(rooms==null)return true;
  const expected=drawBossRoster(voyageSeed);
  return Array.isArray(rooms) && rooms.length===expected.length && expected.every((room,i)=>rooms[i]===room);
}
function bossTitle(room){return room===relayBossRoom?relayPlan.bossName:rotationRoom(room)?.name??sectorPlans.find(plan=>plan.bossRoom===room)?.bossName;}
function bossOpening(room){
  if(room===relayBossRoom)return regionalUnit(dispatcher)[2];
  if(bossRulesVersion>=14 && interactionHint(room))return interactionHint(room);
  if(bossRulesVersion>=19 && room===firstRotationRoom+trainBoss-firstRotationType)
    return '开场踩亮踏板截停机车，推迟扇射，趁破绽连击。'+(bossRulesVersion>=22?'第 4 次截停机车起，每次再扣 5 血。':'');
  if(room===firstRotationRoom+tideBoss-firstRotationType)return '箭过透镜后横移，金线穿过球心就松手。'+(bossRulesVersion>=23?'反潮后趁露核连击，穿甲更强。':'');
  return rotationRoom(room)?.notes[0]??phaseNotes[sectorPlans.findIndex(plan=>plan.bossRoom===room)]?.[0]??'';
}
function practiceFocus(room,phase,metrics){
  const avoid=metrics?.dodgeTip??'';
  const tactic=phase===1?bossOpening(room):bossHint(room,phase).split('。')[0]+'。';
  return '第 '+phase+' 阶段 · '+(metrics?.fatalHit??bossTitle(room))+'　'+avoid+tactic;
}
function bossHint(room,phase=1){
  if(room===relayBossRoom)return phaseNotes[relaySector][phase-1]??bossOpening(room);
  if(bossRulesVersion>=25 && (phase===4 || phase===3 && !medalRooms.slice(9).includes(room)))
    return '击破青色电容，横移离开锁定圈，趁破绽收箭。';
  if(bossRulesVersion>=14 && interactionHint(room,phase))return interactionHint(room,phase);
  const hint=rotationRoom(room)?.notes[phase-1]??phaseNotes[sectorPlans.findIndex(plan=>plan.bossRoom===room)]?.[phase-1]??'';
  if(bossRulesVersion>=12 && room===firstRotationRoom+ramBoss-firstRotationType)
    return hint+' 撞墩扣 '+ramImpactDamage+' 血，飞轮外露 2 秒，趁机追击。';
  if(bossRulesVersion>=3 && room===firstRotationRoom+tideBoss-firstRotationType)return hint+
    (bossRulesVersion>=25?' 反潮露核 1.6 秒，趁机连击提高穿甲伤害。':bossRulesVersion>=23?' 反潮露核 1.6 秒，穿甲部分由 3 倍升到 6.5 倍。':' 反潮露核，同一发连续命中可穿甲。');
  if(bossRulesVersion>=3 && room===firstRotationRoom+tugBoss-firstRotationType)return hint+' 拆掉任一舷会露出舰桥。';
  if(bossRulesVersion>=19 && room===firstRotationRoom+trainBoss-firstRotationType && phase===1)return bossOpening(room);
  if(bossRulesVersion>=3 && room===3)return hint+' 同一发折回再中守卫，可以击穿刚打出的裂口。';
  return bossRulesVersion>=3 && hint?hint+' 同一发连续命中本体可穿甲。':hint;
}
function rigX(x){return mirror?16-x:x;}
function rigPart(slot){return es.find(e=>e.part===slot);}
function positionPart(slot,x,y,active=true){
  const part=rigPart(slot);
  part.x=rigX(x);part.y=y;part.hp=active?part.maxHp:0;
  return part;
}
function setupRotationBoss(room){
  const spec=rotationRoom(room),type=firstRotationType+room-firstRotationRoom;
  const e=spawn(type,rigX(spec.at[0]),spec.at[1],.8,true);
  e.boss=true;e.phase=1;e.hp=e.maxHp=spec.hp;boss=e;
  for(const [slot,x,y] of spec.parts){
    const part=spawn(rigPartType,rigX(x),y,.8,true);
    part.part=slot;part.hp=part.maxHp=type===tugBoss?6:1;
  }
  if(type===trainBoss){rigPart('coupler').hp=0;rigPart('wagon').hp=0;}
  newBossCycle(e,e.spawn);
}
function newBossCycle(e,start,phaseChange=false){
  const last=e.rig;
  const round=phaseChange?0:(e.rig?.round??-1)+1;
  const onPlate=e.rig?.onPlate;
  e.rig={start,round};
  if(e.type===trainBoss)e.rig.onPlate=onPlate??(dist(p,railPlate)<.65);
  if(e.type===ramBoss){
    if(bossRulesVersion>=14)resetCrossing(e,e.rig,last);
    else e.rig.origin={x:e.x,y:e.y};
  }
}
function bossCue(e,msg){fx.push({x:e.x,y:e.y-.55,msg,end:t+.8});}
function rewardBossMove(e,message,damage=0){
  if(e.breach>t || e.rig.suppressed)clearFireLock(e,'breach');
  m.bossMoves=(m.bossMoves??0)+1;bossCue(e,message);sound.play('chord');
  if(damage)loseEnemyHealth(e,damage,'mechanism');
}
// One flight includes its return, both twin arrows and their on-hit effects.
// Chip damage always gets through. Closely spaced hits leave a deeper crack for the next impact.
const hullArmor={
  6:{strength:24,chip:.16,pierce:2.4},
  [crabBoss]:{strength:11,chip:.34},
  [ramBoss]:{strength:10,chip:.065,pierce:3.2},
  10:{strength:23,chip:.59,pierce:3},
  [craneBoss]:{strength:28,chip:.31,pierce:2.2},
  [tugBoss]:{strength:30,chip:.27,pierce:2},
  [regentType]:{strength:21,chip:.115},
  [scribeBoss]:{strength:23,chip:.22,pierce:2.6},
  [tideBoss]:{strength:20,chip:.08},
  8:{strength:21,chip:.2},
  [trainBoss]:{strength:25,chip:.28,pierce:2.6},
  [conductorBoss]:{strength:13,chip:.10,pierce:3.5}
};
const ramImpactDamage=4;
// Wear depends only on the saved combat clock. Shields, protected parts and
// phase gates still apply, and already piercing damage keeps its multiplier.
function hullWearStart(e){
  if(bossRulesVersion<12 || !e?.boss || !hullArmor[e.type] || (isFinalCore(e) && e.phase===3))return Infinity;
  if(e.type===6)return 32;
  // Ease prolonged fights against the thickest final hull at the inner-sector
  // wear time. This changes chip damage only, after the opening exchanges.
  if(bossRulesVersion>=19 && e.type===trainBoss)return 58;
  // Preserve the advantage of a well-timed countercurrent on the orrery.
  if(e.type===tideBoss && !m.bossMoves)return 80;
  return 38+10*sector;
}
function damageThroughHull(e,amount,kind,arrow,preview=false){
  const armor=hullArmor[e.type];
  if(bossRulesVersion<3 || !bossRoster || !e.boss || !armor || (e.type===6 && e.breach>t) || (isFinalCore(e) && e.phase===3) ||
    kind==='mechanism' || kind==='reflected')return amount;
  if(bossRulesVersion>=14 && e.type===crabBoss && e.breach>t && e.rig.cellReady){
    if(!preview)e.rig.cellReady=false;
    return amount;
  }
  // During a lock the hull braces against rapid follow-ups on the same flight.
  const locked=e.fireLock?.at!==undefined && !(e.breach>t);
  const rapid=t-(a.hullHitAt??-1)<=.2;
  // In the inner sectors a proc can open the hull for the shaft or recall.
  // Successful counters restore the full chain for the duration of the breach.
  // Silent arrows fly straight and cannot chain jumps.
  // A weight on the seat suppresses the crane until its cycle resets.
  const closed=!(e.breach>t);
  const craneSplit=bossRulesVersion>=23 && e.type===craneBoss && !e.rig?.suppressed && kind==='split';
  const followUp=closed && (craneSplit || (bossRulesVersion>=19 && sector>=2 && voyageArrow!=='静默' &&
    kind!=='hit' && kind!=='boost' && kind!=='return'));
  if(locked && rapid)amount*=.5;
  const stress=locked?0:(a.hullStress??0);
  const charge=Math.max(0,(arrow.energy??0)-3);
  const ram=bossRulesVersion>=12 && e.type===ramBoss;
  // Primary hits increment the hop counter only after applying damage.
  const longFork=bossRulesVersion>=18 && !locked && arrow.hops>=2 && (kind==='hit' || kind==='boost') && activeRefit('fork');
  const resistance=armor.strength-(ram?1:0)-(e.breach>t?(ram?3:2):0)-.5*charge-(longFork?2:0);
  const piercing=Math.min(amount,Math.max(0,stress+amount-resistance));
  if(!preview){
    a.hullStress=Math.min(armor.strength,stress+amount*(rapid && !followUp?4:1));
    a.hullHitAt=t;
  }
  if(!preview && piercing>0 && !a.hullPierced){
    a.hullPierced=true;
    if(bossRulesVersion>=11)spotlight(kind==='return'?'回程破甲':'破甲',e);
    else{bossCue(e,kind==='return'?'回程穿甲':'穿甲');spotlight('破甲 · 趁势追击',e);}
    arrowImpact(e,'armor',arrow);sound.play('armor');
  }
  let weakPoint=0;
  if(e.type===regentType && ['hit','boost','split','return'].includes(kind))weakPoint=amount*.7*charge;
  if(e.type===6 && arrow.last===e && (kind==='hit' || kind==='boost'))weakPoint=amount*.4;
  // The outer sector also limits split shots under its original rule.
  const pierce=bossRulesVersion>=23 && e.type===tideBoss && closed?3:armor.pierce??6.5;
  const multiplier=followUp || (bossRulesVersion>=11 && sector===0 && kind==='split')?1:pierce;
  const start=hullWearStart(e);
  const minimum=bossRulesVersion>=14 && ram && e.breach>t?.52:armor.chip;
  const chip=t>start?minimum+(1-minimum)*ramp(t,start,start+12):minimum;
  const bonus=m.sortie && sector!==0?(sector===1 ? .8 : sector===2 ? .65 : .42):1;
  return amount*chip+bonus*(piercing*(multiplier-chip)+weakPoint);
}
function crossesTime(age,dt,at){return age>=at && age-dt<at;}
function aimedVolley(source,count,spread,speed){source.angle=Math.atan2(p.y-source.y,p.x-source.x);volley(source,count,spread,speed);}
function clampUnit(v){return Math.max(0,Math.min(1,v));}
function ramp(v,lo,hi){return clampUnit((v-lo)/(hi-lo));}
function fixedPoint(x,y){return {x:rigX(x),y};}
function stepGateCrab(e,s,u,dt){
  const side=e.phase===2 && s.round%2?-1:1,edge=x=>side>0?x:16-x;
  e.x=rigX(edge(9));rigPart('lamp').x=rigX(edge(10));
  const closing=u>=3.8 && u<4.45;
  for(const [slot,x,y,delay,bit] of [['farClaw',10.9,5.4,.15,1],['nearClaw',11.2,6.4,.65,2]]){
    const reach=ramp(u,delay,delay+.65)*(1-ramp(u,4.45,5.4));
    const arm=positionPart(slot,edge(8.4+(x-8.4)*reach),4+(y-4)*reach,!s.unlatched && u<5.4 && !(s.stopped&bit));
    if(closing && arm.hp>0 && Math.abs(p.x-arm.x)<.64 && p.y>=arm.y-.4)hurt(e,'合钳');
  }
  if(s.round && crossesTime(u,dt,5.55))aimedVolley(e,3,.26,3.2);
  if(u>=6.6)newBossCycle(e,t);
}
const trackBuffers=[[3,8.35],[13,8.35]];
const ramLockTime=.95,ramDashTime=1.62,ramDashDuration=1.6;
// Give the extra second to the fixed lane, after the pilot can safely dodge.
function ramLaunchTime(rules=bossRulesVersion){return ramDashTime+(rules>=16?1:0);}
function crossingSpeed(s,rules=bossRulesVersion){
  return rules>=16?(s.followUp?5.5:4.5):(s.followUp?11:9);
}
function ramChargeCommitted(e,clock,rules){
  if(!rules || e.type!==ramBoss || e.phase!==1 || !e.rig?.aim || e.rig.stall)return false;
  const age=clock-e.rig.start;
  if(rules>=14)return !!e.rig.exit && !!e.rig.origin && age>=ramLockTime &&
    age<=ramLaunchTime(rules)+dist(e.rig.origin,e.rig.exit)/crossingSpeed(e.rig,rules)+simulationStep;
  return age>=ramLockTime && age<=ramDashTime+ramDashDuration+simulationStep;
}
function stepRailRam(e,s,u,dt){
  const probe=e.phase===2 && s.round%2===0,duration=probe?.44:ramDashDuration;
  if(!s.aim || u<ramLockTime)s.aim={x:p.x,y:p.y};
  if(u>=ramDashTime && !s.stall){
    const dx=s.aim.x-s.origin.x,dy=s.aim.y-s.origin.y,length=Math.hypot(dx,dy)||1;
    const next={x:e.x+9*dt*dx/length,y:e.y+9*dt*dy/length};
    e.angle=Math.atan2(dy,dx);
    const buffered=!probe && trackBuffers.some(([x,y])=>{
      const buffer=fixedPoint(x,y);return dist(buffer,e)>=.67 && segmentDistance(buffer,e,next)<.67;
    });
    e.x=Math.max(.8,Math.min(15.2,next.x));e.y=Math.max(.8,Math.min(9.2,next.y));
    if(dist(e,p)<.70)hurt(e,'冲锋');
    const wall=next.x!==e.x || next.y!==e.y;
    if(buffered || wall || u>=ramDashTime+duration){
      s.backing=wall && !buffered;
      s.stall=t+(buffered?2:probe?.55:.9);
      if(buffered){
        e.breach=s.stall;
        const impact=bossRulesVersion>=12?ramImpactDamage:0;
        rewardBossMove(e,'撞墩 · 飞轮外露',impact);
        // Impact can cross the half-health gate and replace the rig immediately.
        if(e.hp<=0 || e.rig!==s)return;
      }
      if(e.phase===1 && e.hp===e.maxHp/2){enterBossPhase(e);return;}
    }
  }
  if(s.backing && t>=s.stall-.45)move(e,s.origin,2.3*dt);
  if(s.stall && t>=s.stall)newBossCycle(e,t);
}
function stepCargoCrane(e,s,u,dt){
  const reverse=e.phase===2 && s.round%2;
  const x=reverse?11+2*ramp(u,0,1)-10*ramp(u,1.7,6.6):3+10*ramp(u,0,6.6);
  const railY=reverse?1.65:2;
  positionPart('hoist',x,railY);
  const hook=positionPart('hook',x,railY+1.3,!s.drop && u<6.6);
  if(!s.drop && u>=6.6){s.drop={x:hook.x,y:4,at:t};sound.effect('drop');}
  if(s.drop && !s.landed && t>=s.drop.at+.65){
    s.landed=true;const onBase=Math.abs(s.drop.x-e.x)<.95;
    sound.effect('slam',{success:onBase});
    for(const bee of live().filter(f=>f.type===0 && dist(f,s.drop)<1.65))loseEnemyHealth(bee,8);
    if(dist(p,s.drop)<1.25)hurt(e,'配重落点');
    if(onBase){s.suppressed=true;rewardBossMove(e,'配重击中机座',6);}
  }
  if(e.rig!==s || e.hp<=0)return;
  if(crossesTime(u,dt,1.0) && !live().some(f=>f.type===0))spawn(0,rigX(4),4.5,.8,true);
  if(crossesTime(u,dt,7.5) && !s.suppressed)aimedVolley(e,5,.19,3.7);
  if(u>=8.4)newBossCycle(e,t);
}
function stepTwinTug(e,s,u,dt){
  const gap=e.phase===2?1.25+2.95*Math.sin(u*Math.PI/7)**2:2.4;
  const gun=rigPart('gun'),hive=rigPart('hive');
  gun.x=rigX(8-gap);hive.x=rigX(8+gap);e.x=rigX(e.phase===2?8-gap:8);
  if(gun.hp>0 && (crossesTime(u,dt,1.3)||crossesTime(u,dt,4.6))){
    gun.angle=Math.atan2(8-gun.y,rigX(u<3?4:11)-gun.x);volley(gun,5,.14,3.6);
  }
  if(hive.hp>0 && crossesTime(u,dt,2.3)){
    const missing=2-es.filter(f=>f.tugBee && f.hp>0).length;
    if(missing>0)hive.firedAt=t;
    for(let i=0;i<missing;i++)spawn(0,hive.x+i*.4,hive.y+.4,.7,true).tugBee=true;
  }
  if(crossesTime(u,dt,5.75)){e.angle=Math.PI/2;volley(e,2,.85,4);}
  if(u>=7)newBossCycle(e,t);
}
function readerStand(e){return fixedPoint(e.phase===2 && e.rig.round%2?5.6:10.4,5.2);}
function stepEchoScribe(e,s,u,dt){
  const head=readerStand(e);
  move(e,u>=3.2?head:fixedPoint(8,3.5),4*dt);
  if(crossesTime(u,dt,3.6) && e.nextPath){
    bossAttack(e);sound.effect('rewind');
    const path=e.nextPath;delete e.nextPath;
    e.replay={path,index:1,start:t+1,x:path[0].x,y:path[0].y,hit:false};
  }
  if(e.replay && t>=e.replay.start){
    const echo=e.replay;
    let travel=8*dt;
    while(travel>0 && echo.index<echo.path.length){
      const from={x:echo.x,y:echo.y},to=echo.path[echo.index],step=Math.min(travel,dist(echo,to));
      const arrived=move(echo,to,step);travel-=step;
      if(!echo.hit && segmentDistance(p,from,echo)<.43){echo.hit=true;hurt(e,'回程重放');}
      if(segmentDistance(head,from,echo)<.55){
        delete e.replay;e.breach=t+1.8;s.suppressed=true;rewardBossMove(e,'回声震停读头',5);break;
      }
      if(arrived)echo.index++;else break;
    }
    if(echo.index>=echo.path.length)delete e.replay;
  }
  if(e.rig!==s || e.hp<=0)return;
  if(crossesTime(u,dt,5.0) && !s.suppressed)aimedVolley(e,3,.27,3.4);
  if(u>=7.2 && !e.replay)newBossCycle(e,t);
}
function tideDirection(e){return (e.rig.round%2?-1:1)*(mirror?-1:1);}
const tideEnd=4.7;
function tideFlow(e){
  const s=e.rig,u=t-s.start;
  return u>=1.2 && u<tideEnd?tideDirection(e)*(s.reversed?-1:1)*1.65:0;
}
function tideLensX(e,u){
  const path=e.phase===1?ramp(u,1,4.6):u<2.3?ramp(u,1,2.3):1-ramp(u,3,4.6);
  return 8+(e.rig.round%2?-1:1)*(1-2*path);
}
function driftTidePilot(pilot,flow,dt){
  if(flow && !(pilot.y>6 && Math.abs(pilot.x-8)>4.6)){pilot.x+=flow*dt;constrainPilot(pilot);}
}
function tideRecallAligned(arrow,radius){
  if(boss?.type!==tideBoss || boss.hp<=0 || boss.shieldUntil>t || boss.rig.reversed ||
    !['out','wait'].includes(arrow.state))return false;
  const flow=tideFlow(boss);
  if(!flow)return false;
  const speed=recallSpeed(arrow),end=boss.rig.start+tideEnd;
  if(dist(arrow,boss)-radius>=(end-t)*speed)return false;
  // Follow a recall with the current movement input, using the same step order as combat.
  const home={x:p.x,y:p.y},tip={x:arrow.x,y:arrow.y},lens={...rigPart('lens')};
  const pilotSpeed=4*(1+.12*level(16));
  let lensBlocked=dist(tip,lens)<radius,coreBlocked=dist(tip,boss)<radius,crossedLens=false;
  for(let when=t+simulationStep;when-boss.rig.start<tideEnd;when+=simulationStep){
    movePilot(simulationStep,pilotSpeed,home);
    driftTidePilot(home,flow,simulationStep);
    resolveHullContact(boss,home,when);
    lens.x=rigX(tideLensX(boss,when-boss.rig.start));
    const x=tip.x,y=tip.y,arrived=move(tip,home,speed*simulationStep),dx=tip.x-x,dy=tip.y-y;
    const lensHit=lensBlocked || crossedLens?null:returnEntryTime(lens,x,y,dx,dy,radius);
    const coreHit=coreBlocked?null:returnEntryTime(boss,x,y,dx,dy,radius);
    if(coreHit!==null)return crossedLens || (lensHit!==null && lensHit<coreHit);
    if(arrived)break;
    if(lensHit!==null)crossedLens=true;
    if(lensBlocked && dist(tip,lens)>=radius)lensBlocked=false;
    if(coreBlocked && dist(tip,boss)>=radius)coreBlocked=false;
  }
  return false;
}
function stepTideOrrery(e,s,u,dt){
  positionPart('lens',tideLensX(e,u),3.65);
  const flow=tideFlow(e);
  driftTidePilot(p,flow,dt);
  for(const arrow of [a,twinArrow])if(arrow?.state==='wait')arrow.x=deckPoint(arrow.x+flow*dt,arrow.y).x;
  for(const b of shots)if(!b.reflected)b.x+=flow*dt;
  if(crossesTime(u,dt,1.55) || (crossesTime(u,dt,3.5) && !(bossRulesVersion>=3 && e.breach>t)))aimedVolley(e,5,.23,2.6);
  if(u>=6.5)newBossCycle(e,t);
}
const railPlate={x:8,y:7.55};
// The first pass of each phase fires after the switch window. Diverting the
// engine still gives the pilot the full two seconds to attack the open hull.
function trainVolleyAt(rig){
  return bossRulesVersion>=19 && rig.round===0 && rig.divert!=='engine'?2.85:5.1;
}
function trainX(u){return u<5.6?2+12*ramp(u,0,5.6):14-12*ramp(u,5.6,8.8);}
function stepSwitchTrain(e,s,u,dt){
  const wagon=rigPart('wagon'),joint=rigPart('coupler'),plate=dist(p,railPlate)<.65;
  if(m.tactics && !s.plateOffered && u>=0){s.plateOffered=true;m.tactics.windows++;}
  if(plate && !s.onPlate && !s.divert && u<4.25){
    s.divert=u<=2.05?'engine':e.phase>=2?'wagon':null;
    if(s.divert)bossCue(e,s.divert==='engine'?'机车进支线':'供电车进支线');
  }
  s.onPlate=plate;
  const cut=s.powerCut!==undefined,unpowered=cut && u<s.powerCut+2;
  const clock=cut?u-Math.min(2,u-s.powerCut):u;
  function drive(body,age,diverted){
    const stop=diverted?2*ramp(age,2.05,4.05):0;
    body.x=rigX(trainX(Math.max(0,age-stop)));
    body.y=diverted?4+1.65*(ramp(age,1.55,2.05)-ramp(age,4.05,4.7)):4;
  }
  drive(e,clock,s.divert==='engine');
  if(e.phase>=2){wagon.hp=1;drive(wagon,clock-2.2,s.divert==='wagon');}
  const stoppedAt=s.divert==='engine'?2.05:4.25;
  if(s.divert && crossesTime(u,dt,stoppedAt)){
    sound.effect('brake');
    const engine=s.divert==='engine';
    if(engine)e.breach=t+2;
    if(m.tactics)m.tactics[engine?'engines':'wagons']++;
    const boosted=engine && m.tactics?.engines>=4;
    rewardBossMove(e,boosted?'截停机车 · 追加 5':engine?'机车停靠 · 腹甲打开':'供电车停靠',boosted?5:0);
    if(e.hp<=0 || e.rig!==s)return;
  }
  if(e.phase===3 && clock>=5.5 && clock<7.4){
    wagon.x=e.x+(mirror?-1:1)*1.0;wagon.y=e.y+1.65;
    joint.hp=cut?0:1;joint.x=(e.x+wagon.x)/2;joint.y=(e.y+wagon.y)/2;
  }else joint.hp=0;
  if(!unpowered && ((dist(e,p)<.7) || (wagon.hp>0 && dist(wagon,p)<.65)))hurt(e,'车组撞击');
  if(crossesTime(u,dt,trainVolleyAt(s)) && !s.powerCut)aimedVolley(e,3,.25,3.5);
  if(clock>=9.2)newBossCycle(e,t);
}
function singingHorn(e,u){
  if(bossRulesVersion>=14)return conductorScore(e,u).horn;
  const second=e.phase===3 && u>=3.3;
  const right=(e.phase>=2 && e.rig.round%2===1)!==second;
  return right?'rightHorn':'leftHorn';
}
function musicBeat(e){
  const u=t-e.rig.start;
  if(bossRulesVersion>=14)return conductorScore(e,u).age;
  return e.phase===3 && u>=3.3?u-3.3:u;
}
function stepFinalConductor(e,s,u,dt){
  const phrases=e.phase===3?2:1;
  for(let i=0;i<phrases;i++){
    if(crossesTime(u,dt,3.15+3.3*i) && !s.answered){
      const horn=rigPart(singingHorn(e,u));
      horn.angle=Math.atan2(p.y-horn.y,p.x-horn.x);
      for(const side of [-1,1]){horn.angle+=side*.50;volley(horn,3,.14,3.8);horn.angle-=side*.50;}
    }
  }
  if(e.phase>=2 && crossesTime(u,dt,1.05)){
    const other=rigPart(singingHorn(e,u)==='leftHorn'?'rightHorn':'leftHorn');
    aimedVolley(other,1,0,3.0);
  }
  if(u>=3.3*phrases+1.65)newBossCycle(e,t);
}
const bossPatterns=[stepGateCrab,stepRailRam,stepCargoCrane,stepTwinTug,stepEchoScribe,stepTideOrrery,stepSwitchTrain,stepFinalConductor];
// The ram and train use their own moving hitboxes and safe stops.
const rotationHullRadius=1.05;
function solidRotationHull(e,when=t){
  return bossRulesVersion>=15 && rotationActor(e) && e.type!==ramBoss && e.type!==trainBoss &&
    e.hp>0 && when>=e.spawn+.5 && !(e.shieldUntil>when);
}
// Also used on a copy of the pilot by the return guides. Invulnerability
// prevents damage, but must not allow zero-length casts inside the hull.
function resolveHullContact(e,pilot,when=t){
  if(!solidRotationHull(e,when))return false;
  const d=dist(e,pilot);
  if(d>rotationHullRadius+1e-8)return false;
  if(d<rotationHullRadius){
    pilot.x=e.x+(d?(pilot.x-e.x)*rotationHullRadius/d:0);
    pilot.y=e.y+(d?(pilot.y-e.y)*rotationHullRadius/d:rotationHullRadius);
    constrainPilot(pilot);
  }
  return true;
}
function stepRotationBoss(e,dt){
  if(t<e.spawn || e.shieldUntil>t)return;
  const s=e.rig,u=t-s.start;
  const pattern=bossRulesVersion>=14?interactivePatterns[e.type]:null;
  // Each active rig cycle offers one main interaction. The conductor and train
  // only count their specific answer and engine windows when those open.
  if(m.tactics && !s.offered && u>=0 && !s.stall && ![conductorBoss,trainBoss].includes(e.type)){
    s.offered=true;m.tactics.windows++;
  }
  (pattern??bossPatterns[e.type-firstRotationType])(e,s,u,dt);
  if(resolveHullContact(e,p))hurt(e,'机身碰撞');
  if(pattern && e.type===ramBoss && (e.rig.transit || e.rig.stall)){e.charge=false;return;}
  if(e.hp<=0 || e.rig!==s)return;
  const echoAt=pattern && e.type===ramBoss?ramLaunchTime():.3;
  if(silenceLevel>=8 && s.round%4===3 && crossesTime(u,dt,echoAt)){
    e.action='回声齐射';e.charge=true;e.interruptible=true;e.until=t+1;
    sound.effect('charge');
  }
  if(e.charge && t>=e.until){e.echoFiredAt=t;aimedVolley(e,5,.3,4.5);e.charge=false;}
}
function changeRotationPhase(e){
  const old=e.rig,parked={x:e.x,y:e.y};
  const carry=bossRulesVersion>=14 && interactivePatterns[e.type]?Math.max(0,(e.breach??0)-t):0;
  const flywheelTime=bossRulesVersion && e.type===ramBoss?Math.max(0,(e.breach??0)-t):0;
  delete e.nextPath;delete e.replay;delete e.breach;clearFireLock(e,'phase');
  for(const f of [a,twinArrow])if(f){delete f.mirrorTrace;delete f.lensCycle;delete f.hornBeat;delete f.clawMask;}
  for(const [slot,x,y] of rotationActor(e).parts){
    if(carry && e.type===crabBoss && slot==='lamp')continue;
    const part=positionPart(slot,x,y,slot!=='coupler' && (slot!=='wagon'||e.phase>=2));
    delete part.defeatedAt;part.knot=0;
  }
  newBossCycle(e,e.shieldUntil,true);
  if(flywheelTime)e.breach=e.shieldUntil+flywheelTime;
  if(carry){
    e.breach=e.shieldUntil+carry;
    if(e.type===crabBoss){
      e.rig.unlatched=true;e.rig.cellReady=old.cellReady;
      rigPart('farClaw').hp=rigPart('nearClaw').hp=0;
    }
    if(e.type===ramBoss){
      Object.assign(e,parked);
      e.rig={...old,start:e.shieldUntil,stall:e.breach,transit:false,round:0};
    }
  }
}
function bossOutboundContact(e,arrow){
  if(bossRulesVersion>=14 && boss?.type===conductorBoss && !(boss.shieldUntil>t))return touchHorn(boss,e.part,arrow);
  if(boss?.type===conductorBoss && !(boss.shieldUntil>t) && !boss.rig.answered && e.part===singingHorn(boss,t-boss.rig.start)){
    const u=musicBeat(boss);
    if(u>=0 && u<3.15)arrow.hornBeat=boss.rig.start+(boss.phase===3 && t-boss.rig.start>=3.3?3.3:0);
  }
}
function answerBossBeat(flights){
  if(boss?.type!==conductorBoss || boss.shieldUntil>t)return;
  if(bossRulesVersion>=14)return answerPhrase(boss,flights);
  if(boss.rig.answered)return;
  const u=musicBeat(boss),stamp=boss.rig.start+(boss.phase===3 && t-boss.rig.start>=3.3?3.3:0);
  if(u>=2.15 && u<3.15 && flights.some(f=>f.hornBeat===stamp)){
    boss.rig.answered=true;boss.breach=t+2;rewardBossMove(boss,'回送 · 音浪取消',5);
  }
}
function bossReturnContact(e,arrow){
  const b=boss;if(!rotationActor(b) || b.shieldUntil>t || b.hp<=0)return;
  const s=b.rig,u=t-s.start;
  if(bossRulesVersion>=14){
    if(b.type===crabBoss && ['farClaw','nearClaw'].includes(e.part))return stopTrackingClaw(b,s,e,arrow,u);
    if(b.type===craneBoss && e.part==='hook')return cutCrane(b,s,e,u);
  }
  if(b.type===crabBoss && ['farClaw','nearClaw'].includes(e.part) && u>=.8 && u<4.45){
    const bit=e.part==='farClaw'?1:2;s.stopped=(s.stopped??0)|bit;
    if(a.clawCycle!==s.start){a.clawCycle=s.start;a.clawMask=0;}
    a.clawMask|=bit;e.hp=0;
    if(a.clawMask===3 && !s.unlatched){s.unlatched=true;b.breach=t+2;rewardBossMove(b,'卸钳 · 电池外露');}
  }else if(b.type===craneBoss && e.part==='hook' && !s.drop && u<6.6){
    s.drop={x:e.x,y:4,at:t};e.hp=0;sound.effect('cable');
  }else if(b.type===tideBoss && e.part==='lens'){
    arrow.lensCycle=s.start;
  }else if(b.type===tideBoss && e===b && arrow.lensCycle===s.start && !s.reversed && tideFlow(b)){
    s.reversed=true;
    recordTideCue(arrow,'hit');
    for(const shot of shots){
      if(bossRulesVersion>=2){
        shot.reflected=true;shot.angle=Math.atan2(b.y-shot.y,b.x-shot.x);
      }else shot.angle=tideDirection(b)>0?Math.PI:0;
      shot.speed=7;
    }
    if(bossRulesVersion>=3){
      b.breach=t+1.6;
      rewardBossMove(b,'反潮 · 核心外露',1+Math.min(3,arrow.piercedCount??0));
    }else rewardBossMove(b,'反潮',bossRulesVersion>=2?7:5);
  }else if(b.type===trainBoss && e.part==='coupler' && !s.powerCut){
    if(m.tactics)m.tactics.couplers++;
    s.powerCut=u;b.breach=t+2;rewardBossMove(b,'断电停靠',4);
  }
}
function inertRigPart(e){return e.type===rigPartType && e.part!=='gun' && e.part!=='hive';}

// Every moving attachment has a stable enemy index, including while retracted or destroyed.
function validRotationBattle(data,battle){
  const spec=rotationRoom(data.room),foes=battle.enemies;
  if(foes.some(e=>e.fireLock!==undefined && (!spec || !e.boss || !fireLockBosses.has(e.type))))return false;
  if(!spec)return foes.every(e=>(e.type<firstRotationType || (data.bossRulesVersion>=24 && regionalUnit(e.type))) && e.part===undefined && e.rig===undefined);
  const type=firstRotationType+data.room-firstRotationRoom,leaders=foes.filter(e=>e.boss),e=leaders[0];
  const point=v=>v && Number.isFinite(v.x) && Number.isFinite(v.y) && v.x>=0 && v.x<=16 && v.y>=0 && v.y<=10;
  const time=value=>Number.isFinite(value) && value>=0;
  if(leaders.length!==1 || e.type!==type || e.maxHp!==(data.bossRulesVersion>=25?sortieBossHP(data.room):spec.hp) || e.hp<=0 || e.hp>e.maxHp ||
    !point(e) || !e.rig || !time(e.rig.start) || e.rig.start>data.time+1.5+1e-8 ||
    !Number.isSafeInteger(e.rig.round) || e.rig.round<0 || battle.wave!==1 || battle.mirror!==roomMirrored(data.seed,data.room))return false;
  const finishingCharge=e.hp===e.maxHp/2 && ramChargeCommitted(e,data.time,data.bossRulesVersion);
  const expectedPhase=e.hp>e.maxHp/2 || finishingCharge?1:spec.notes.length===3 && e.hp<=e.maxHp*.3?3:2;
  if(e.phase!==expectedPhase)return false;
  const parts=foes.filter(f=>f.type===rigPartType);
  if(parts.length!==spec.parts.length || !spec.parts.every(([slot])=>parts.some(f=>f.part===slot && point(f) &&
    f.maxHp===(type===tugBoss?6:1) && f.hp<=f.maxHp)))return false;
  if(foes.some(f=>f!==e && f.type!==rigPartType && f.type!==capacitor && (f.type!==0 || !(f.silenceWing || type===craneBoss || type===tugBoss))))return false;
  const s=e.rig;
  for(const k of ['plateOffered','phraseOffered','offered'])if(s[k]!==undefined &&
    (!(data.bossRulesVersion>=22) || s[k]!==true ||
      k!==(type===trainBoss?'plateOffered':type===conductorBoss?'phraseOffered':'offered')))return false;
  const lock=e.fireLock;
  const counts=battle.metrics?.fireLocks;
  if(counts!==undefined && (!(data.bossRulesVersion>=17) || !fireLockBosses.has(type) ||
     !validLockCounts(counts,battle.metrics.hurt,true) || (counts.pending && lock?.at===undefined) ||
     (lock?.at!==undefined && !counts.pending && !counts.hit && !counts.blocked)))return false;
  if(lock!==undefined && (!(data.bossRulesVersion>=17) || !point(lock) || ![1,2,3].includes(lock.shots) ||
     !time(lock.last) || lock.last<e.spawn || lock.last>data.time || data.time-lock.last>fireLockGap+1e-8 ||
     (lock.shots===3?(!time(lock.at) || lock.at<data.time || lock.at>data.time+fireLockDelay+1e-8):lock.at!==undefined)))return false;
  if(type===ramBoss && (!point(s.origin) || (s.aim!==undefined && !point(s.aim))))return false;
  if(data.bossRulesVersion>=14 && interactivePatterns[type]){
    if(![s.aim,s.first,s.second,s.muzzle,s.shell,s.bridge].every(v=>v===undefined || point(v)) ||
       ![s.unlatched,s.cellReady,s.bitPlayer,s.followUp,s.backfire,s.encore,s.early].every(v=>v===undefined || typeof v==='boolean'))return false;
    if(type===ramBoss){
      const post=id=>id===0 || id===1;
      if(!point(s.aim) || !point(s.exit) || ![0,1,2,3].includes(s.edge) ||
         !(s.cooling===null || post(s.cooling)) || !(s.buffer===null || post(s.buffer)) ||
         (s.hitPost!==undefined && (!post(s.hitPost) || s.buffer!==s.hitPost || !s.stall)) ||
         typeof s.transit!=='boolean' || s.transit!==(!s.stall && data.time-s.start<ramLaunchTime(data.bossRulesVersion)) ||
         dist(s.origin,s.exit)<9.99)return false;
    }else if(s.transit!==undefined)return false;
    if(type===crabBoss && (s.second && !s.first || s.cellReady && !s.unlatched))return false;
    if(type===crabBoss && data.bossRulesVersion>=16 && !s.unlatched &&
       clawDrops.some(({key,lock})=>data.time-s.start>=lock && !s[key]))return false;
    if(type===craneBoss && s.drop && typeof s.drop.cut!=='boolean')return false;
    if(type===tugBoss && ((s.aim && !s.muzzle) || (s.shell && !s.aim) ||
       foes.some(f=>f.snared!==undefined && (!f.tugBee || !time(f.snared)))))return false;
    for(const arrow of [battle.arrow,battle.twinArrow]){
      if(arrow && ((arrow.hornBeat!==undefined && (type!==conductorBoss || !time(arrow.hornBeat))) ||
         (arrow.clawMask!==undefined && (type!==crabBoss || ![1,2,3].includes(arrow.clawMask) || !time(arrow.clawCycle)))))return false;
    }
  }
  if(s.drop!==undefined && (type!==craneBoss || !point(s.drop) || !time(s.drop.at)))return false;
  if(s.divert!=null && (type!==trainBoss || !['engine','wagon'].includes(s.divert)))return false;
  if([s.powerCut,s.stall,e.shieldUntil].some(v=>v!==undefined && !time(v)))return false;
  if(s.stopped!==undefined && (!Number.isInteger(s.stopped) || s.stopped<0 || s.stopped>3))return false;
  return [s.answered,s.unlatched,s.suppressed,s.reversed,s.onPlate,s.landed,s.backing].every(v=>v===undefined || typeof v==='boolean');
}

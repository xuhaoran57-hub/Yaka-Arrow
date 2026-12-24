// Multi-wave encounters and rewards for rule 25.
const relayRooms=['送电前厅','折跃码头','巡轨站台','引力井','弧光闸','重构机库','环流中枢','双向调度场','分流变电所','失控运输线'];
const [dualRailRoom,splitPowerRoom,transportRoom]=[43,44,45];
const relayRoomTips=[
  '上下两道亮轨同时向相反方向推移。换轨调整收箭角度。',
  '前两波左右供电。击破一侧青色输送机，解除该侧减伤。',
  '前两波金圈标出调度设备。每 5 秒运来一批追兵，每波最多两批。拆掉设备停止增援。'
];
const [feeder,warper,tramGun,anchorUnit,arcGuard,rebuilder,dispatcher,capacitor]=[40,41,42,43,44,45,46,47];
const relayUnits=[
  ['能量输送机',7,'青线连接的友军减伤。拆掉输送机即可断电。','#64ffce'],
  ['折跃机',6,'菱形光标预告折跃落点，提前横移。','#bb9bff'],
  ['轨道炮台',8,'沿亮轨往返，停下锁线时横移或打断。','#ff906e'],
  ['重力锚点',8,'紫圈收缩后吸引圈内的领航员。靠近圈外侧移动。','#c395ff'],
  ['电弧守卫',9,'红色连线即将放电，离开连线或拆掉一端。','#ffe47d'],
  ['重构无人机',6,'绿线连向残骸时截频，阻止它重构追兵。','#98fc94'],
  ['环流调度官',320,'先拆青色电容，沿轨道横移，避开锁线与电弧。','#67ffcd'],
  ['相位电容',12,'击碎电容可解除蓄力，并让回程更容易击穿首领。','#78eaff']
];
const relayWave=(id,escort)=>({opening:[[id,5,3],[escort,11,3.3],[1,7.4,5.6],[0,10,6]],
  support:[[3,2,3],[0,14,5.5],[1,4,6],[0,12,2]]});
const relayGroups=[
  [relayWave(feeder,2),relayWave(tramGun,1)],
  [relayWave(warper,2),relayWave(feeder,warper)],
  [relayWave(tramGun,4),relayWave(tramGun,feeder)],
  [relayWave(anchorUnit,3),relayWave(tramGun,anchorUnit)],
  [relayWave(arcGuard,1),relayWave(feeder,arcGuard)],
  [relayWave(rebuilder,4),relayWave(arcGuard,rebuilder)],
  [{opening:[[dispatcher,8,3.4]]}],
  [relayWave(tramGun,warper),relayWave(warper,tramGun)],
  [1,2].map(i=>({opening:[[feeder,3,2.3],[feeder,13,2.3],[1,4.5,5],[i===1?2:4,11.5,5]],
    support:[[0,2,4],[1,13,4],[2,6,3],[0,9,3]]})),
  [relayWave(feeder,warper),relayWave(feeder,tramGun)]
];
function dressRelayChart(map,key){
  for(const node of map.nodes){
    if(node.type==='elite')node.affix=eliteAffixes[Math.floor(chartRandom(key^0x713ac40b,relaySector,node.id)()*eliteAffixes.length)];
  }
  expandJunctions(map);
  return map;
}

// The authored opening and reserves still teach each room. The remaining waves
// use a separate stream, so killing targets in a different order never rerolls loot.
const missionSeconds={悬赏战:8,防守战:15,生存战:18};
const missionTips={
  歼灭战:'消灭所有波次的敌人。',
  突破战:'末波击破金环堡垒即可撤离，回程穿甲。',
  追猎战:'末波击破金环标记的移动目标即可撤离。',
  拆解战:'末波拆掉两座青色供能塔即可撤离。',
  悬赏战:'消灭全部敌人。末波 '+missionSeconds.悬赏战+' 秒内击破金环目标，额外获得 2 晶币。',
  防守战:'末波守住闸门 '+missionSeconds.防守战+' 秒，清场可提前结束。漏防会受击。',
  生存战:'末波坚持 '+missionSeconds.生存战+' 秒即可撤离，清场可提前结束。',
  精英战:'消灭全部敌人，包括精英和护卫。避开红圈后回切破绽。',
  首领战:'击破首领即可过关，无需清理援军。'
};
function sortieMission(key,area,node){
  if(node.type==='boss')return '首领战';
  if(node.type==='elite')return '精英战';
  if(node.layer<=2 && area===0 || node.type==='event')return '歼灭战';
  const threat=threatFor(node,key,area,1);
  if(threat==='增援加倍' || threat==='精英随行')return '歼灭战';
  const roll=chartRandom(key^0x16db213b,area,node.id)();
  if(threat==='限时' && roll>=.9)return '悬赏战';
  return roll<.5?'歼灭战':roll<.61?'突破战':roll<.71?'追猎战':roll<.81?'拆解战':roll<.90?'悬赏战':roll<.95?'防守战':'生存战';
}
function sortieWaves(room,formation,node,rules=bossRulesVersion){
  if(node.type==='boss')return 1;
  if(node.layer===1 && room===0)return 1;
  if(node.resupply)return 2;
  if(rules>=27 && node.type==='elite' && room!==sentinelRoom)
    return Math.max(3,roomWaves(room,formation).length);
  if(node.layer===2 && node.type==='battle' && room<10)return Math.max(roomWaves(room,formation).length,2);
  if(room<10 && node.type==='battle')return room===8?4:3;
  return node.type==='event'?3:4;
}
const assaultTeams=[
  [[0,guideBee,1,2,0],[1,0,2,blastBee,0],[3,1,0,2,4],[1,2,4,0,0]],
  [[1,4,medicDrone,2,0],[0,3,1,railGun,2],[4,0,shieldUnit,7,1],[1,4,2,3,0]],
  [[1,phaseUnit,4,2,0],[3,1,pulseNode,2,4],[4,2,echoGun,1,3],[1,4,2,3,0]],
  [[1,4,executor,sentinel,0],[4,3,energyPrism,sentinel,1],[sentinel,1,executor,energyPrism,4]],
  [[1,2,warper,arcGuard,0],[3,0,anchorUnit,tramGun,1],[4,2,feeder,rebuilder,1],[1,2,arcGuard,tramGun,0]]
];
function sortieGroup(key,area,node,room,formation,round){
  const base=roomWaves(room,formation);
  if(room===templateRoomStart+1 && formation===regionalStart && round===1)
    return {opening:[[0,3,4],[1,7,5],[2,9,2],[0,13,3]],support:base[0].support};
  if(round<=base.length)return base[round-1];
  const pool=assaultTeams[area],index=Math.floor(chartRandom(key^0x81bd40,area,node.id)()*pool.length);
  const workshop=room===templateRoomStart+1 && formation===regionalStart;
  const types=pool[area===3 || workshop?round-2:(index+round-1)%pool.length];
  const side=round%2===1;
  const layout=round%3===0?[[3,6],[5,4.5],[7,3],[11,2.2],[13,5]]:[[4,4.4],[8,6],[12,3.7],[7.2,2.1],[12.4,6.4]];
  const opening=types.map((type,i)=>[type,side?16-layout[i][0]:layout[i][0],layout[i][1]]);
  if(round===sortieWaves(room,formation,node)){
    switch(sortieMission(key,area,node)){
      case '突破战':opening[3]=[4,8,2.7];break;
      case '追猎战':opening[3]=[3,8,3];break;
      case '拆解战':opening[2]=[feeder,4,2.1];opening[3]=[feeder,12,2.1];break;
      case '防守战':opening.splice(0,5,[1,3,1],[4,6,2],[1,10,2],[4,13,1]);break;
    }
  }
  return {opening,support:[[1,2,3.2],[0,14,2.7],[3,side?12:4,4.5]]};
}
function missionTip(mission,area){
  const tip=missionTips[mission];
  if(mission==='首领战' && area===0)return tip+'半血变招。离开红圈后，趁破绽回切。';
  if(mission==='首领战' && area===relaySector)return tip+'击破青色电容解除蓄力。';
  return tip;
}
// Rule 25 voyages retain their automatic shields and original recharge rules.
function plateEnabled(){
  return bossRulesVersion===25 || has(moduleEffects.shield);
}
function startSortie(){
  const node=currentNode(),mission=sortieMission(seed,sector,node);
  const plate=bossRulesVersion===25?2:Number(plateEnabled());
  m.sortie={mission,stage:1,plate,blocks:0,charge:0,started:0,targets:[],bonus:0};
}
function reinforcePlate(){
  const s=m.sortie;
  if(!s || s.plate || !plateEnabled() || (bossRulesVersion>=26 && s.charge<shieldCharges))return;
  s.plate=1;s.charge=0;
  cueBurst('shield',p,.52);
  // Wave entry tops up before its row exists. Count only in-wave recovery here.
  const row=s.pressure?.[wave-1];
  if(row)row.restored++;
  fx.push({x:p.x,y:p.y-.6,msg:'护盾恢复',end:t+.55});
}
function blockSortieHit(){
  const s=m.sortie;
  if(!s?.plate || !plateEnabled())return false;
  s.plate--;s.blocks++;s.charge=0;
  cueBurst('block',p,.4,{},1);
  if(s.pressure)s.pressure[wave-1].blocks++;
  if(bossRulesVersion===25){
    inv=t+1.05;
    fx.push({x:p.x,y:p.y-.6,msg:'护盾抵挡',end:t+.6});
  }else playLegend(moduleEffects.shield,p);
  return true;
}
const plateHits=(area,rules=bossRulesVersion)=>rules>=26?shieldCharges:area===1 || area===relaySector?2:3;
const plateInterval=()=>boss ? .8 : .72;
function chargePlate(){
  const s=m.sortie;
  if(!s || s.plate || !plateEnabled() || t<(s.chargeAt??0))return;
  s.chargeAt=t+plateInterval();
  if(++s.charge>=plateHits(sector))reinforcePlate();
}
function scaleWaveEnemy(e){
  if(!m.sortie || boss || e.silenceWing || n===0 || e.prism)return;
  const early=sector===0 && encounter.layer===2;
  const tier=[1.4,2.1,5.6,6.5,3.35][sector];
  const weight=e.type===0 ? .85 : e.type===7 ? .7 : 1;
  const tough=['elite','challenge'].includes(encounter.type);
  const dockElite=bossRulesVersion>=27 && sector===1 && encounter.type==='elite';
  const factor=early?1:tier*weight*(dockElite?1.06:tough && n!==sentinelRoom?1.25:1);
  const hp=Math.round(e.maxHp*factor);
  e.hp=e.maxHp=e.elite?Math.max(hp,[54,96,180,200,140][sector]):Math.max(1,hp);
}
function deploySortie(arrivals){
  const s=m.sortie;
  if(boss){
    boss.hp=boss.maxHp=sortieBossHP(n);
    startBossStage(1);
    return;
  }
  s.started=t;
  if(n===transportRoom && wave<=2)s.transport={source:es.indexOf(arrivals[0]),sent:0};
  else delete s.transport;
  if(bossRulesVersion===25){
    reinforcePlate();
    if(sector===2 || sector===1 && wave===2)s.plate=2;
  }
  if(sector===2){
    // Do not invent earlier waves when resuming an older save.
    if(wave===1)s.pressure=[];
    s.pressure?.push({hp:p.hp,contacts:0,damage:0,blocks:0,restored:0});
  }
  if(n===sentinelRoom && wave===1)makeElite(arrivals[0]);
  for(const e of arrivals){
    scaleWaveEnemy(e);
    if(e.elite && encounter.type==='elite'){
      s.leader=es.indexOf(e);
      s.stage=1;
    }
  }
  if(wave!==sortieWaves(n,encounter.formation,currentNode()))return;
  const mark=(e,scale)=>{
    e.hp=e.maxHp=Math.round(e.maxHp*scale);
    s.targets.push(es.indexOf(e));
  };
  if(missionSeconds[s.mission])s.deadline=t+missionSeconds[s.mission];
  switch(s.mission){
    case '突破战':mark(arrivals[3],3);break;
    case '追猎战':mark(arrivals[3],3.5);break;
    case '拆解战':mark(arrivals[2],1.4);mark(arrivals[3],1.4);break;
    case '悬赏战':mark(arrivals[0],1.3);break;
    case '防守战':s.targets=arrivals.map(e=>es.indexOf(e));break;
  }
}
function sortieObjectiveDone(){
  const s=m.sortie;
  if(!s || boss || p.hp<=0)return false;
  if(s.mission==='防守战' || s.mission==='生存战')return t>=s.deadline;
  return s.mission!=='悬赏战' && s.targets.length>0 && s.targets.every(i=>es[i].hp<=0);
}
function activeMission(){
  return m.sortie?.mission??(boss?'首领战':encounter?.type==='elite'?'精英战':'歼灭战');
}
function remainingEnemies(){
  // Match the kill ledger. Undeployed reinforcements, scenery and boss parts are not survivors.
  return es.reduce((count,e)=>count+Number(e.hp>0 && countsAsEnemy(e)),0);
}
function battleOutcome(won){
  const mission=activeMission(),remaining=remainingEnemies();
  let reason;
  if(!won)reason='战败';
  else if(boss && boss.hp<=0)reason='首领击破';
  else if(sortieObjectiveDone())reason=missionResults[mission];
  // A defender can also leave through the gate, so an empty lane need not be a wipe.
  else if(mission==='防守战' && !remaining)reason='防守提前完成';
  else reason=remaining?'战斗结束':'敌军全灭';
  return {mission,reason,remaining};
}
function outcomeText(row){
  return row.reason+' · 剩余敌人 '+row.remaining;
}
function sortieHit(e){
  const s=m.sortie;
  chargePlate();
  if(e.hp>0)return;
  if(bossRulesVersion===25 && (e.elite || [rebuilder,feeder,beaconType,hiveType].includes(e.type)))reinforcePlate();
  if(s.mission==='悬赏战' && es[s.targets[0]]===e && t<=s.deadline){
    s.bonus=2;bossCue(e,'悬赏达成 +2');
  }
  if(e.type===capacitor && boss?.hp>0){
    delete s.warning;
    boss.breach=t+3.2;
    bossCue(boss,'断电 · 回程破甲');
    loseEnemyHealth(boss,boss.maxHp*.045,'mechanism');
  }
}
function guardGate(e,dt){
  if(!m.sortie || m.sortie.mission!=='防守战' || !m.sortie.targets.includes(es.indexOf(e)))return false;
  if(!(e.tunedUntil>t) && move(e,{x:8,y:9.45},dt*.82)){
    hurt(e,'闸门失守');e.hp=0;e.defeatedAt=t;
  }
  return true;
}
// Timed area attacks always lock where the pilot was. The last phase
// accelerates the cycle, while the vulnerable interval remains playable.
const sortieBlastRadius=1.32;
function sortieWarning(e,s,final){
  if(s.warning && t>=s.warning.at){
    const w=s.warning;delete s.warning;
    const missed=dist(w,p)>sortieBlastRadius;
    cueImpact(w,'slam',{radius:sortieBlastRadius});
    if(!missed)hurtAt(e,'锁定轰击',w,sortieBlastRadius);
    const counter=missed && bossRulesVersion>=27 && evolved('core');
    if(counter)s.coreUntil=t+1;
    const hot=e.boss && t>=200;
    e.breach=Math.max(e.breach??0,t+(hot?3:2));
    bossCue(e,counter?'星核 · 命中后松手':hot?'过热 · 趁机追击':'破绽 · 回切');
  }
  if(!s.warning && t>=s.next && !(e.breach>t) && !(e.shieldUntil>t)){
    s.warning={x:p.x,y:p.y,at:t+1.45};
    s.next=t+(final?5.5:8);sound.play('warn');
  }
}
function advanceBossStage(){
  const stage=sortieBossStage(boss,sector);
  if(stage>m.sortie.stage)startBossStage(stage);
}
function stepSortie(){
  const s=m.sortie;
  if(boss){
    advanceBossStage();
    if(s.stage>1 || sector===relaySector)sortieWarning(boss,s,s.stage===stageCuts[sector].length+1);
    return;
  }
  const e=es[s.leader];
  if(!e || e.hp<=0){delete s.warning;return;}
  if(s.stage===1 && e.hp<=e.maxHp*.7){
    s.stage=2;s.next=t+.7;
    const escort=[guideBee,railGun,pulseNode,executor,tramGun][sector];
    const wing=spawn(escort,e.x<8?12:4,4,1.2);wing.escort=true;
    prepareRegionalWave([wing]);scaleWaveEnemy(wing);
    bossCue(e,'护卫入场');
  }
  if(s.stage===2 && e.hp<=e.maxHp*.35){
    s.stage=3;s.next=Math.min(s.next,t+.4);bossCue(e,'急速锁定');
  }
  if(s.stage>=2)sortieWarning(e,s,s.stage===3);
}

const stageCuts=[[.5],[.5,.25],[.5,.25],[.75,.5,.3],[.65,.3]];
function sortieBossStage(e,area){
  return 1+stageCuts[area].filter(cut=>e.hp<=e.maxHp*cut).length;
}
// Per encounter budgets. No loadout, previous clear time or player stats enter these values.
function sortieBossHP(room){
  return ({3:180,27:165,28:190,16:340,29:530,30:540,42:2730,20:1180,31:1480,32:1460,9:5250,33:4250,34:5100})[room];
}
function startBossStage(stage){
  const s=m.sortie;
  s.stage=stage;s.started=t;s.next=t+4;
  delete s.warning;
  if(bossRulesVersion===25)reinforcePlate();
  if(stage>1){
    // Some voyage thresholds do not coincide with the hull's own phase change.
    cueBossPhase();
    if(bossRulesVersion<5)bossCue(boss,'第 '+stage+' 阶段');
  }
  if(sector===0)return;
  // Every phase gets its own destructible power circuit. Old equipment
  // powers down on the transition, even if a burst skipped an entire phase.
  for(const e of es)if(e.type===capacitor && (e.hp>0 || e.region?.cast)){
    e.hp=0;regionalDamage(e);
  }
  if(sector===relaySector){
    boss.phase=stage;
    if(stage>1)discoverEnemy(boss);
  }
  const count=sector===finaleSector && stage<=2 || sector===relaySector?2:1;
  for(let j=0;j<count;j++){
    const left=(stage+j)%2;
    const e=spawn(capacitor,rigX(left?3.5:12.5),stage===2?5.6:3.4,1,true);
    e.hp=e.maxHp=[0,18,32,45,24][sector];e.circuit=stage;
    prepareRegionalWave([e]);
  }
}
function sortieScale(e,kind,arrow){
  let factor=1;
  const grace=sector===0?16:18;
  if(!boss && t-m.sortie.started>grace)factor*=1+Math.min(2,(t-m.sortie.started-grace)/9);
  if(bossRulesVersion>=27 && !boss && encounter.type==='elite' && n!==sentinelRoom && t>50)
    factor*=1+Math.min(3,(t-50)/10);
  if(e.power!==undefined && es[e.power]?.hp>0)factor*=.6;
  if(kind==='return' && e.breach>t)factor*=1.45;
  if(e.boss){
    const fatigue=(bossRulesVersion>=27?[70,90,112,136,98]:[70,110,145,170,125])[sector];
    if(t>fatigue)factor*=1+Math.min(3,(t-fatigue)/(bossRulesVersion>=27?15:20));
    if(t>=200 && e.breach>t)factor*=3;
  }
  if(e.boss && kind==='mechanism')factor*=1.6;
  if(kind==='return' && m.sortie.mission==='突破战' && e===es[m.sortie.targets[0]])factor*=2;
  if(arrow?.resonant && (e.boss || e.elite))factor*=1.2;
  const perks=rewardHistory.evolutions;
  if(perks && bossRulesVersion<27){
    if(perks.includes('sweep') && kind==='return' && arrow?.deliberate && arrow.hit?.size>=2)factor*=1.5;
    if(perks.includes('focus') && kind==='return' && e.knot>t)factor*=1.35;
    if(perks.includes('cut') && (e.tunedUntil>t || e.breach>t))factor*=1.35;
    if(perks.includes('jump') && arrow?.hops>=3 && kind==='boost')factor*=1.5;
  }
  return factor;
}
function stepRelay(e,dt){
  const r=e.region;
  if(e.type===feeder){
    const transport=m.sortie.transport;
    if(transport && es[transport.source]===e && transport.sent<2 && t>=m.sortie.started+5*(1+transport.sent)){
      const side=transport.sent++?14:2;
      for(const type of [0,1])spawn(type,side,3+type*2,.85);
      bossCue(e,'运输增援 '+transport.sent+'/2');
    }
    if(t>=r.ready){
      if(n===splitPowerRoom && wave<=2){
        for(const ally of es)if(regionalAlly(e,ally) && ally.power===undefined && ally.type!==feeder &&
          (ally.x<8)===(e.x<8))ally.power=es.indexOf(e);
        r.ready=t+.7;return;
      }
      const ally=es.find(o=>regionalAlly(e,o) && o.power===undefined && o.type!==feeder);
      if(ally)ally.power=es.indexOf(e);
      r.ready=t+.7;
    }
    return;
  }
  if(e.type===warper){
    if(!r.shift && t>=r.ready){
      r.shift={x:bounded(p.x+(p.x<8?1.8:-1.8),1,15),y:bounded(p.y-1.2,1,8.4),at:t+1.1};
    }
    if(!r.shift && move(e,p,dt*1.4))hurt(e);
    return;
  }
  if(e.type===tramGun || e.type===dispatcher){
    const speed=e.type===dispatcher ? .55+.2*e.phase : 1;
    if(!(e.tunedUntil>t))e.x=8+4.5*Math.sin((t-e.spawn)*speed*.62);
    if(t<r.ready)return;
    r.ready=t+(e.type===dispatcher?4.8-.45*e.phase:5.3);
    if(e.type===dispatcher && e.phase>1 && e.turn++%2===0){
      const tower=es.find(o=>o.type===capacitor && o.hp>0 && o.spawn<=t);
      if(tower){r.link=es.indexOf(tower);regionalCast(e,'电弧',tower);return;}
      if(e.phase===3){regionalCast(e,'牵引');return;}
    }
    regionalCast(e,'轨道');return;
  }
  if(t<r.ready)return;
  if(e.type===capacitor){
    const stage=m.sortie.stage;
    r.ready=t+(stage>=3?5.2:7);
    if(stage===1)return;
    if(stage===2){regionalCast(e,'轨道');return;}
    if(stage===3){regionalCast(e,'牵引');return;}
    regionalCast(e,'轨道');return;
  }
  if(e.type===anchorUnit){
    r.ready=t+5.5;regionalCast(e,'牵引');
  }else if(e.type===arcGuard){
    const ally=es.find(o=>regionalAlly(e,o));
    if(ally){
      r.link=es.indexOf(ally);r.ready=t+4.8;regionalCast(e,'电弧',ally);
    }else if(move(e,p,dt*1.4))hurt(e);
  }else if(e.type===rebuilder && !r.rebuilt){
    const wreck=es.find(o=>o.hp<=0 && o.defeatedAt>=m.sortie.started && !o.salvaged);
    if(wreck){wreck.salvaged=true;r.rebuilt=true;regionalCast(e,'重构',wreck);}
  }
}
function resolveRelayCast(e,r,partner){
  switch(r.cast){
    case '轨道':
      volley(e,e.type===dispatcher?1+2*Number(e.phase>1):1,.28,e.type===dispatcher?5.2:8);break;
    case '牵引':
      if(dist(p,r.aim)<2.6){
        move(p,e,1.6);constrainPilot(p);
        fx.push({...regionalPoint(p),msg:'牵引',end:t+.45});
      }
      break;
    case '电弧':
      if(partner?.hp>0 && segmentDistance(p,e,partner)<.62)hurt(e,'电弧');break;
    case '重构':spawn(1,r.aim.x,r.aim.y,.85);break;
  }
}
function relayRail(){
  const on=(t%7),lane=2.6+5*(Math.floor(t/7)%2);
  return {on,lane,dir:lane<5?1:-1};
}
function relayLanes(){
  const {on}=relayRail();
  return n===dualRailRoom?[{on,lane:2.6,dir:1},{on,lane:7.6,dir:-1}]:[relayRail()];
}
function driftRelay(dt){
  for(const {on,lane,dir} of relayLanes()){
    if(on>2 && on<6 && Math.abs(p.y-lane)<.72)p.x=bounded(p.x+dir*(n===dualRailRoom?2.2:1.4)*dt,.5,15.5);
  }
}

// One post-boss evolution per stop. Never consume a prerequisite or invalidate the active refit.
const evolutions={
  sweep:['穿云回响','主动收箭时，从第二个目标起，回程直接伤害提高 50%。'],
  focus:['印记共振','回程穿过标记目标，直接伤害提高 35%。'],
  jump:['跃迁增幅','第四跳起的强化跳伤害提高 50%。'],
  cut:['趁隙追击','对定频或露出破绽的目标伤害提高 35%。'],
  get armor(){return ['保险回路',bossRulesVersion>=26?'每场战斗第一次体力受损时，清除身边 3 格内的敌弹。':'每场战斗第一次体力受损后立即补一层护盾。'];},
  tempo:['精准回路','完美接箭时清除身边 2 格内的敌弹。']
};
const evolutionStops=[1,relaySector,2];
function evolutionOptions(){
  if(bossRulesVersion>=27)return stagedOptions();
  const list=rewardHistory.evolutions??[];
  const choices=['sweep','focus','jump','cut','armor','tempo'].filter(id=>!list.includes(id) &&
    !(has(18) && ['sweep','focus'].includes(id)) &&
    (id!=='focus' || has(3)) && (id!=='jump' || has(0) && voyageArrow!=='静默'));
  // Let the third pick still offer a different way to play.
  return choices.slice(0,3);
}
function offerEvolution(choice){
  const options=evolutionOptions(),modern=bossRulesVersion>=27;
  const actions=options.map(id=>{
    const [name,effect]=evolutionInfo(id);
    return [name+'　'+effect,()=>{
      if(pendingReward!==choice || choice.tuned || !evolutionOptions().includes(id))return;
      (rewardHistory.evolutions??=[]).push(id);
      if(bossRulesVersion>=29)evolutionTotal(name);
      choice.tuned=true;
      logs.push(planFor(sector).name+' · 进化 · '+name+'　'+effect);
      document.getElementById('records').innerText=logs.join('\n');
      choice.text+=' 进化「'+name+'」。';
      updateRoomHud();sound.play('chord');showReward();writeVoyage();
    }];
  });
  const title=modern?evolutionStages[evolutionStops.indexOf(sector)]: '选择一项进化';
  panel(bossVictoryText()+' · '+title+'，保留到本航次结束。',actions);
  if(modern)previewEvolutions(options);
}
const fusionNames={boost:'熔芯',flux:'回流'};
const fusionEffects={boost:'去程首击和强化跳额外造成 3 点伤害。',flux:'主动回程直接命中额外造成 3 点伤害。'};
function fusionOptions(){
  if(bossRulesVersion<25 || ![relaySector,2,finaleSector].includes(sector) || rewardHistory.fusion)return [];
  const pairs=[['boost',12,13,fusionEffects.boost],['flux',14,15,fusionEffects.flux]];
  return pairs.filter(([key,left,right])=>has(left) && has(right) && (key!=='flux' || !has(18)));
}
function fusionActions(stop){
  return fusionOptions().map(([key,left,right,effect])=>[
    '融合 · '+fusionNames[key]+'　消耗'+moduleCatalog[left].name+'和'+moduleCatalog[right].name+'各 1 级，6 晶币。'+effect,
    ()=>{
      if(stop!==pendingReward || crystals<6 || !fusionOptions().some(row=>row[0]===key))return;
      spendCrystals(6,'模块融合');
      for(const id of [left,right])owned.splice(owned.indexOf(id),1);
      rewardHistory.fusion=key;
      logs.push('融合 · '+fusionNames[key]+'　'+effect);
      document.getElementById('records').innerText=logs.join('\n');
      sound.play('chord');updateRoomHud();showReward();writeVoyage();
    },{disabled:crystals<6,tip:'本航次限一次。保留免费整备。'}
  ]);
}
function validEvolutions(data){
  const history=data.rewardHistory,ids=history?.evolutions;
  const active=data.bossRulesVersion>=25;
  if(history?.fusion!==undefined && (!active || ![relaySector,2,finaleSector].includes(data.sector) ||
    !Object.hasOwn(fusionNames,history.fusion)))return false;
  if(!active)return ids===undefined && data.reward?.tuned===undefined;
  const i=evolutionStops.indexOf(data.sector);
  const awarded=i>=0 && data.room===(data.bossRoster?.[data.sector]??relayBossRoom) &&
    (data.stage==='hub' || (data.stage==='reward' && data.reward?.tuned===true));
  if(data.reward?.tuned!==undefined && !awarded)return false;
  const earned=data.sector===finaleSector?3:Math.max(0,i)+Number(awarded);
  if(!earned && ids===undefined)return true;
  return Array.isArray(ids) && ids.length===earned && new Set(ids).size===ids.length &&
    ids.every((id,j)=>data.bossRulesVersion>=27?
      evolutionPools[j].includes(id) && fitsEvolution(id,data.owned,data.voyageArrow,ids.slice(0,j)):
      Object.hasOwn(evolutions,id));
}
function validSortie(data,node){
  const b=data.battle,s=b.metrics.sortie,foes=b.enemies;
  if(!(data.bossRulesVersion>=25))return s===undefined && foes.every(e=>e.type<feeder && e.power===undefined && e.circuit===undefined);
  const area=data.sector,mission=sortieMission(data.seed,area,node),now=data.time;
  const count=x=>Number.isSafeInteger(x) && x>=0;
  const time=x=>Number.isFinite(x) && x>=0;
  const target=i=>count(i) && foes[i];
  if(!s || s.mission!==mission || ![0,1,2].includes(s.plate) || !count(s.blocks) ||
     (s.pressure!==undefined && (area!==2 || node.type==='boss' ||
       !validWavePressure(s.pressure,b.wave,s.blocks,b.metrics.hurt,data.bossRulesVersion))) ||
     !count(s.charge) || s.charge>=plateHits(area,data.bossRulesVersion) || !time(s.started) || s.started>now ||
     (s.chargeAt!==undefined && (!time(s.chargeAt) || s.chargeAt>now+1)) ||
     (s.next!==undefined && (!time(s.next) || s.next>now+8.0001)) ||
     (s.warning!==undefined && !(time(s.warning?.x) && time(s.warning.y) && s.warning.x<=16 &&
       s.warning.y<=10 && time(s.warning.at) && s.warning.at>=now && s.warning.at<=now+1.46)))return false;
  if(data.bossRulesVersion>=26){
    const equipped=data.owned.includes(moduleEffects.shield);
    if(s.plate>1 || (s.plate && s.charge) ||
       (!equipped && (s.plate || s.blocks || s.charge || s.chargeAt!==undefined)) ||
       (equipped && !s.blocks && !s.plate) ||
       (s.pressure && s.pressure.reduce((v,r)=>v+r.restored-r.blocks,Number(equipped))!==s.plate))return false;
  }
  if(data.bossRulesVersion>=27 && !validSkillState(data))return false;
  if(data.room===transportRoom && b.wave<=2){
    const q=s.transport;
    if(!q || target(q.source)?.type!==feeder || !count(q.sent) || q.sent>2 ||
       now+1e-6<s.started+5*q.sent)return false;
  }else if(s.transport!==undefined)return false;
  if(s.awakeAt!==undefined && (!(data.bossRulesVersion>=27) || data.sector!==relaySector ||
     data.rewardHistory?.awakenedBy!=='task' || !time(s.awakeAt) || s.awakeAt>now))return false;
  const finalWave=b.wave===sortieWaves(data.room,data.encounter.formation,node,data.bossRulesVersion);
  const marks=finalWave?({突破战:1,拆解战:2,悬赏战:1,追猎战:1,防守战:4})[mission]??0:0;
  const deadline=finalWave && missionSeconds[mission];
  if(!Array.isArray(s.targets) || s.targets.length!==marks || !s.targets.every(target) ||
     new Set(s.targets).size!==marks || s.deadline!==(deadline?s.started+deadline:undefined) ||
     !(s.bonus===0 || s.bonus===2 && mission==='悬赏战' && marks && target(s.targets[0]).hp<=0))return false;
  const types=({突破战:[4],追猎战:[3],拆解战:[feeder,feeder],防守战:[1,4,1,4]})[mission];
  if(marks && types && s.targets.some((id,i)=>foes[id].type!==types[i]))return false;
  const boss=foes.find(e=>e.boss),escort=foes.filter(e=>e.escort);
  if(!!boss!==(node.type==='boss') || !Number.isInteger(s.stage) || s.stage<1)return false;
  if(boss){
    if(boss.maxHp!==sortieBossHP(data.room) || boss.hp<=0 || boss.hp>boss.maxHp ||
       s.stage!==sortieBossStage(boss,area) || foes.filter(e=>e.boss).length!==1 ||
       (area===relaySector && (boss.type!==dispatcher || boss.phase!==s.stage)))return false;
  }else if(s.stage>3 || (s.stage>1 && !target(s.leader)?.elite))return false;
  if((s.leader!==undefined)!==(node.type==='elite') || (s.leader!==undefined && !target(s.leader)?.elite))return false;
  if(escort.length!==Number(!boss && s.stage>=2) ||
    escort.some(e=>e.type!==[guideBee,railGun,pulseNode,executor,tramGun][area]))return false;
  return foes.every(e=>(e.type!==capacitor || boss && area!==0 && count(e.circuit) && e.circuit>0 && e.circuit<=s.stage) &&
    (e.power===undefined || target(e.power)?.type===feeder && target(e.power).hp>0 && target(e.power)!==e));
}

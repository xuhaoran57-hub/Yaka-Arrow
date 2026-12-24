const $=s=>document.querySelector(s),ctx=playCanvas.getContext('2d');
const names=['登舰舱','气闸廊','天线井','警戒中枢','双轨货道','引力机房','失压栈桥','蜂群船坞','能源汇流舱','静默核心','装甲哨站','突袭机库','巡逻枢纽','蜂群卸载桥','护航装配线','重装泊位','母舰锚地','折线货栈','双炉装配间','镜轨回廊','镜面议厅','裂巢孵化舱','断链阵列','封锁枢纽','外环编队舱','船坞编队舱','内核编队舱',...rotationBosses.map(spec=>spec.name),'终局守卫',...relayRooms];
// Escort bees in these rooms hold their post for a moment before they start chasing.
const holdRooms=new Set([3,7,9,10,11,12,13,14,15,17,18]);
const hints=['先击破近处的侦察蜂，再收箭换攻远端炮台。','金环标出离你最近的首击目标。','让哨箭借蜂跃向后排，侧翼追兵靠拢时收箭穿回。','裂刃守卫先呼叫增援；侧移可让箭从后排穿回本体。','从中央缺口切换两条运输轨。','金环蓄力可被截频；引力碟会吸拢附近敌人。','远端射手与近侧蜂群之间隔着断层。','船坞后的侦察蜂成对出现；打断金环装配能阻止下一批。','连续三波，优先处理逼近的射手。','本体前置，双中继在后。半血换位召援；重炮蓄力可打断。','精英盾甲机正面减伤；绕到侧后，让回程从背后穿过它。','精英突袭机冲刺更频繁；侧移躲开冲刺再收箭。','精英铁卫压在中央；先借护卫蜂连锁，再收箭打本体。'];
const hpTable=[2,6,6,4,8,4,24,32,60,6,carrierHealth,regentHealth,6,8,10,4,5,6,6,...rotationBosses.map(spec=>spec.hp),1,...regionalUnits.map(row=>row[1]),...relayUnits.map(row=>row[1])];
const sectorRoomHints=['借卸货线上的工蜂跳到后排炮台。','先拆装配台侧后的护卫，再沿装配线收箭。','把回程拉过盾卫正面，再切入装配台。','借甲板边沿的装配蜂跃上母舰。','借铁卫靠近干扰器，拆掉它再跳到远炮。','观察两座炉的金环，优先打断先启动的一座。','从墙端换侧，给镜后的炮位留一条回程。','让箭停在执政官背后，回切发光的背核。','先击碎前排蜂巢，用新生蜂接向后排。','站在断链圈外续跳，或直接击破信标。','从蜂巢一翼切入，用回程穿过断链圈。'];
const labels=['侦察蜂','巡逻铁卫','脉冲炮台','突袭机','盾甲机','引力碟','裂刃守卫','蜂群装配台','静默核心','中继器','蜂群母舰','镜面执政官','分裂蜂巢','断链信标','抓箭者','干扰器','系链双子','反射盾卫','镜像机',...rotationBosses.map(spec=>spec.name),'首领部件',...regionalUnits.map(row=>row[0]),...relayUnits.map(row=>row[0])];
let n=0,owned=[],keys=new Set(),phase,p,a,twinArrow=null,es,shots,t,m,logs=[],prev=0,inv,fast,fx,endEffectTime;
const controlHolds=new Map();
const simulationStep = 1 / 240;
const maxEnergy = 8, perfectCatchWindow = .15, clearSlowMotion = .4;
const echoWindow=.25;
const swapCooldown=4,swapProtection=.2;
let frameRemainder = 0;
let catchStreak=0, resonanceUntil=0, hitstopRemaining=0, clearTimeLeft=0;
const has=i=>owned.includes(i),dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y),nearest=(u,ls)=>ls.slice().sort((l,r)=>dist(u,l)-dist(u,r))[0];
const live=(withPillars=false,includeTransit=false)=>es.filter(e=>e.hp>0 && t>=e.spawn &&
 (includeTransit || !e.rig?.transit) && (withPillars || !e.pillar));
function move(u,v,d){let len=dist(u,v),f=len?Math.min(1,d/len):0;u.x+=(v.x-u.x)*f;u.y+=(v.y-u.y)*f;return len<=d}

let seed,rng,health,wave,mirror,boss,elapsed,pendingReward=null;
let waveReserve=[];
const level=(i,modules=owned)=>modules.filter(x=>x===i).length;
const capacity=(modules=owned,perks=voyageMirror)=>6+mirrorLevel('hull',perks)+2*level(17,modules);
function nextRandomState(state){return (Math.imul(state,1664525)+1013904223)>>>0}
function random(){rng=nextRandomState(rng);return rng/4294967296}
function requestNewVoyage(runSeed,...launch){
 if(runSeed===undefined)runSeed=randomVoyageSeed(launch[0]);
 else guidedSeed=null;
 const slot=readVoyage();
 if(slot.state==='ready'||slot.state==='invalid'||slot.state==='legacy')showSlot('replace',slot,runSeed,...launch);
 else if(!knowsTraining() && !meta.echoes && !meta.unlocked.length)startTraining(runSeed,...launch);
 else newRun(runSeed,undefined,...launch);
}
function newRun(s,comparison,...launch){
 rememberTraining();
 claimVoyageSlot();
 seed=s;rng=s;health=6;elapsed=0;owned=[];logs=[];
 $('#records').textContent='';startVoyage(comparison,...launch);
}
function safeArrival(x,y){
 if(!training && n!==carrierRoom && dist(p,{x,y})<2){x=x<8?14:2;if(dist(p,{x,y})<2)y=y<5?8:2}
 return {x,y};
}
function spawn(type,x,y,delay=.8,atSource=false){
 if(!atSource)({x,y}=safeArrival(x,y));
 const maxHp=innerHealth(type,Math.max(1,Math.round(hpTable[type]*(encounter?.hpScale??1))));
 let e={type,x,y,hp:maxHp,maxHp,spawn:t+delay,next:t+delay+1.5,charge:false,knot:0,immune:0,angle:0,turn:0,adds:0};
 if(encounter?.type==='boss' && (type===dispatcher || type===6 || type===carrierType || type===regentType || (sector===finaleSector && type===8))){
  e.boss=true;e.phase=1;e.hp=e.maxHp=type===8?finalCoreHealth:type===6?60:hpTable[type];
 }
 es.push(e);if(type===8||e.boss)boss=e;return e
}
function spawnRoomEnemy([type, x, y, slot]) {
 const enemy = spawn(type, mirror ? 16-x : x, y);
 if (slot === 'elite') makeElite(enemy);
 else if(slot==='scout')enemy.hp=enemy.maxHp=1;
 else if(slot==='signal')Object.assign(enemy,{action:'点射',charge:true,interruptible:true,turn:1,
   angle:Math.atan2(p.y-enemy.y,p.x-enemy.x),until:enemy.spawn+1,next:enemy.spawn+3.8});
 else if(slot==='prism'){enemy.prism=true;enemy.hp=enemy.maxHp=1;}
 else if(slot==='flank')enemy.hp=enemy.maxHp=12;
 else if(slot==='flankGun')enemy.next+=.9;
 else if (slot==='lead' || slot==='lag'){
  enemy.hp=enemy.maxHp=Math.round(16*encounter.hpScale);
  if(slot==='lag')enemy.next+=1.9;
 }
 else if (n===carrierRoom && slot!==undefined){
  enemy.bay=slot;enemy.hp=enemy.maxHp=slot==='outer'?4:12;
 }
 else if (slot !== undefined) enemy.relaySlot = slot;
 return enemy;
}
// Elite variants: triple health, a larger body and one affix from the door plaque.
function makeElite(enemy){
 enemy.elite=encounter?.affix||'加固';
 // Replace the normal growth bonus on a promoted unit instead of stacking the two.
 if(m.core?.extra)enemy.extraAffix=m.core.extra;
 const base=m.core?Math.round(hpTable[enemy.type]*encounter.hpScale)*1.15:enemy.maxHp;
 enemy.hp=enemy.maxHp=Math.round(base*3*(silenceLevel>=19?1.4:silenceLevel>=1?1.2:1));
 if(hasAffix(enemy,'加固'))enemy.ward=1;
 if(hasAffix(enemy,'召集'))enemy.summonAt=enemy.spawn+(flankCaller(enemy)?1.5:roomVersion?8:4);
}
function canSummon(e){return m.sortie?es.filter(o=>o.type===0 && o.hp>0).length<5:roomVersion || e.adds<6;}
function sendWave() {
 const berth=encounter.type==='battle' && encounter.layer===2 && isEscortBerth(sector,n,currentNode());
 const group=m.sortie?sortieGroup(seed,sector,currentNode(),n,encounter.formation,wave+1):undefined;
 const formation=planWave(n,wave,encounter.density,mirror,berth,encounter.formation,openingWaveFor(n,encounter,silenceLevel),group);
 wave++;
 waveReserve=coreReserve(bossRulesVersion,sector,n,encounter,wave,formation.reserve);
 if(encounter.threat==='增援加倍'){
  const reserve=waveReserve.length?waveReserve:[[0,3,2.4]];
  waveReserve=reserve.flatMap(([type,x,y])=>[[type,x,y],[type,16-x,Math.min(9,y+.45)]]);
 }
 if (phase === 'play') sound.play('wave');
 const arrivals=formation.opening.map(spawnRoomEnemy);
 if(rotationRoom(n))setupRotationBoss(n);
 if(silenceLevel>=3){
  const wing=spawnRoomEnemy([0,wave%2?4:12,3]);wing.silenceWing=true;
 }
 if(encounter.formation!==undefined && encounter.type==='elite' && wave===1){
  const index=formationEliteIndex(arrivals.map(e=>e.type),seed,sector,currentNode().id,encounter.affix,bossRulesVersion);
  makeElite(arrivals[index]);
 }
 if(wave===1 && encounter.threat==='精英随行')spawnRoomEnemy([1,3,2.4,'elite']);
 if(m.sortie && sector===relaySector && wave===1 && encounter.type==='elite')makeElite(arrivals[2]);
 if(bossRulesVersion>=24)prepareRegionalWave(arrivals);
 if(m.sortie)deploySortie(arrivals);
 prepareInnerWave(arrivals);
}
function pendingOuterOpening(){
 if(wave!==1 || !waveReserve.length)return null;
 const opening=outerOpeningWave(n,encounter,silenceLevel);
 return opening?.reserve.length===waveReserve.length?opening:null;
}
function reserveReady(remaining){
 if(!waveReserve.length)return false;
 const opening=pendingOuterOpening();
 if(opening===crossfireWave)return es.some(e=>e.type===2 && e.hp<e.maxHp);
 // 护炉纵队、回钩屏障的侧翼在第三名守卫仍在场时进舱。
 if(bossRulesVersion>=2 && encounter.type==='battle' && !encounter.threat &&
   ((n===templateRoomStart+1 && encounter.formation===0) || (n===templateRoomStart+2 && encounter.formation===10)))return remaining<=3;
 return remaining<=(opening===outerFlankWave?3:2);
}
function deployWaveReserve(){
 const opening=pendingOuterOpening();
 const wing=coreReserve(bossRulesVersion,sector,n,encounter,wave);
 const arrivals=waveReserve.map((member,i)=>{
  if(wing){
   const enemy=spawnRoomEnemy(member);
   if(enemy.type===3){enemy.spawn+=.85;enemy.next+=.85;}
   return enemy;
  }
  if(!opening)return spawnRoomEnemy(member);
  const [type,x,y]=member;
  const bee=spawn(type,mirror?16-x:x,y,opening===crossfireWave ? .7 : .8,true);
  if(opening===crossfireWave)bee.crossfireLane=i;
  else bee.flanking=true;
  return bee;
 });
 if(m.sortie)arrivals.forEach(scaleWaveEnemy);
 if(m.core)for(const e of arrivals){
  e.sideWing=true;
  if(n===lockdownRoom && e.type===3)e.next=e.spawn+.5;
 }
 waveReserve=[];
 const first=arrivals[0];
 const message=wing?'侧翼增援':opening===outerFlankWave?'侧舷来袭':opening===crossfireWave?'双蜂入场':'增援';
 fx.push({x:first.x,y:first.y,msg:message,end:first.spawn});
 sound.play('wave');
}
function activateScene() {
 if(phase!=='paused')frameRemainder=0;
 phase = doorway?'hub':'play';
 if(phase==='play'){
  discover('soundtrack/'+gameMusic.zones[sector]);
  if(encounter?.type==='boss')discover('soundtrack/boss');
 }
 prev = performance.now();
 resetForegroundClock(prev);
 panel('');
 if(phase==='play')playCanvas.focus({preventScroll:true});
}
let resultMusic='',musicPreview='',musicPreviewPaused=false;
function resetSceneState(){
 resetBattleVfx();
 resultMusic='';
 clearReplay();
 bossTransitionAt=null;
 roomTerrain=[];deckPlan=null;
 clearControlInputs();t=inv=fast=wave=0;waveReserve=[];boss=null;pendingReward=null;pilotFacingLeft=false;
 catchStreak=resonanceUntil=hitstopRemaining=clearTimeLeft=0;
 twinArrow=null;shots=[];resetArrowEffects();endEffectTime=0;fx=[];es=[];m={hurt:0,fire:0,active:0,back:0,passive:0,system:0,returnActive:0,boosts:0,breaks:0,damage5:0,firstUse:{}};
}
// Start a fight in one of the room layouts. The spec comes from the chart node (or an event).
function startEncounter(room,spec){
 n=room;resetSceneState();doorway=null;setDoorway([]);
 if(comparisonMode && n===regentRoom)m.rearReachedAt=null;
 const layer=spec.layer||1;
 const cleared=completedRoutes.reduce((sum,trail)=>sum+trail.length,layer-1);
 encounter={type:spec.type,layer,affix:spec.affix||null,rule:spec.rule||null,band:spec.band??null,
  threat:spec.threat??null,
  density:spec.density??cleared,hpScale:spec.hpScale??Math.min(1.2,1+.05*cleared)};
 if(spec.type==='boss' && archiveEnabled){
  // Snapshot before the first spawn. Discovering phase one cannot hide its own banner.
  const fact=rotationRoom(room)?'boss-phase/'+(firstRotationType+room-firstRotationRoom):'phase/'+sector;
  encounter.openingSeen=archiveFacts.has(fact+'/1');
 }
 mirror=roomMirrored(seed,n);
 if(spec.formation!==undefined){
  encounter.formation=spec.formation;encounter.terrain=spec.terrain;
 }
 if(bossRulesVersion>=22)m.tactics=newTactics();
 prepareInnerBattle();
 if(bossRulesVersion>=25 && !training && !sparring && currentNode())startSortie();
 if(measureBattleDetails() && sweepBonusEnabled()){
  m.closeReturns=0;
  m.closeBonus={hits:0,damage:0,kills:0};
 }
 prepareBattleTerrain();
 p={x:n===6?(mirror?14:2):8,y:9,hp:health};a={...p,state:'hand'};
 for(const tile of roomTerrain)if(tile.kind==='relay'){
  const post=spawn(9,tile.x,tile.y,0,true);
  post.prism=true;post.relayPost=true;post.hp=post.maxHp=1;
 }
 if(m.sortie)startRelicBattle();
 if(m.sortie?.plate)cueBurst('shield',p,.52);
 if(has(moduleEffects.stealBeat))m.stealCharges=1;
 if(trialMode==='random' && trialDraft?.startedAt && trialBuildAtLeast(trialDraft.build,'2026-12-09.1'))m.recallWindows=newRecallWindows(activeRoomTitle(),layer);
 if(m.recallWindows && measureTrialActions()){
  m.effectiveRecalls=0;
  if(measureTrialImpact())m.impact={total:0,paid:[],first:null,spent:0,finalHits:{}};
  if(sweepBonusEnabled())m.recallWindows.cue={shown:0,released:0,hit:0};
 }
 if(voyageArrow==='双生')twinArrow={...a};
 prepareRoomDeck(n);updateRoomHud();activateScene();resizeArcadeSurface();sendWave();
 if(bossRulesVersion>=17 && !training && !sparring &&
    (trialMode!=='random' || trialBuildAtLeast(trialDraft?.build,trialBonusBuild))){
  if(boss && fireLockBosses.has(boss.type))m.fireLocks=newLockCounts();
  if(bossRulesVersion>=18 && ['fork','relay'].includes(rewardHistory.refit))
   m.refitBonus={hits:0,damage:0,first:null};
 }
  if(boss?.type===tideBoss && bossRulesVersion>=2 && m.recallWindows && trialBuildAtLeast(trialDraft.build,'2026-12-11.3')){
   m.recallWindows.tide={offered:0,taken:0,hit:0};
  }
 navigationHint.textContent=encounterHint();
 beginBossOpening();
 draw();writeVoyage();
}
function encounterHint(){
 if(m.sortie)return '胜利条件 · '+missionTip(m.sortie.mission,sector)+(bossRulesVersion>=27?taskHint():'')+(sector===relaySector?'亮轨顺箭头推移。':'')+roomAdvice();
 return roomAdvice();
}
function roomAdvice(){
 if(bossRulesVersion>=24){
  const advice=regionalAdvice({room:n,formation:encounter?.formation},sector);
  const affix=regionalAffixTips[encounter?.affix];
  if(advice || affix)return (affix??'')+(advice??'')+(deckPlan?.hint??'');
 }
 if(m.core && m.core.plan!=='常规'){
  const cue=overloadHint(m.core.affix,m.core.extra) || innerCue(n,m.core.plan);
  if(usingTouchInput())return cue;
  const terrain=encounter.terrain===undefined?'':sectorTerrains[sector][encounter.terrain][1];
  return cue+terrain+(deckPlan?.hint??'');
 }
 if(usingTouchInput() && encounter?.affix)return eliteTouchHint(encounter.affix);
 if(usingTouchInput() && encounter?.type==='challenge' && deckPlan)return deckPlan.hint;
 let hint='';
 if(bossRulesVersion>=9 && encounter?.type==='boss' && preferences.hints){
  if(sparring?.focus)hint=sparring.focus;
  else if(!rivalAt(n) && encounter.openingSeen===false && (boss?.phase??1)===1)hint='初遇 · '+bossTitle(n)+'　'+bossOpening(n);
 }
 if(!hint)hint=roomTactics();
 return deckPlan?deckPlan.name+' · '+deckPlan.hint+hint:hint;
}
function roomTactics(){
 const lesson=bandOpening(currentNode());
 if(lesson && wave===1)return lesson.hint;
 const rival=encounter?.type==='boss' && rivalAt(n);
 if(rival)return '复仇目标 · 上次止步第 '+rival.phase+' 阶段。'+bossHint(n,rival.phase);
 if(rotationRoom(n))return bossHint(n,boss?.phase??1);
 const fieldHint=silenceLevel>=16 && encounter?.type==='battle' && encounter.threat!=='静默场'
  ?' 断链圈内会切断续跳。':'';
 if(encounter?.terrain!==undefined){
  const [,hint]=sectorTerrains[sector][encounter.terrain];
  const opening=openingWaveFor(n,encounter,silenceLevel);
  let tactic='';
  if(opening===crossfireWave)tactic='向炮台一侧横移，两只蜂同时带圈时松手。';
  if(opening===oldBeaconColumn)tactic='正面的信标会截断连跳。先拆信标，或从远离炮位的一侧绕进后排。';
  if(opening===beaconColumnWave)tactic='沿炮台一侧出箭。铁卫和炮台同时亮圈时松手，回程能穿过两者。';
  if(opening===dockCrossGuns)tactic='两侧炮位依次锁线。横移避开第一发，可借前排切到第二门炮。';
  const rule=encounter.rule==='限时'?fightLimit()+' 秒内清场':encounter.rule==='无伤'?'无伤清场':threatLabel(encounter.threat);
  return tactic+hint+eliteAdvice(encounter.affix,bossRulesVersion)+(rule?'　'+rule:'')+fieldHint;
 }
 if(sector===finaleSector)return bossRulesVersion>=3?'击毁中继或换位后的护航蜂，下一轮扫射中央会留出缺口。末段用回程穿过充能柱打穿核心。':roomVersion?'借后方中继回切核心，第三阶段让回程穿过充能柱。':'';
 if(n===3 && bossRulesVersion>=11)return m.tactics?'红线锁定后横移，避开落点红圈。趁守卫露出破绽，收箭穿过机身。':'躲开守卫冲刺，趁破绽追击。拉出回程线，让同一发再穿过本体。';
 if(n===regentRoom && bossRulesVersion>=3)return '从盾后直射或收箭回切背核。高频能可击穿背甲，命中背核能打断重炮。';
 if(n===regentRoom && voyageArrow==='静默')return '绕过镜墙，走到执政官盾后，直射薄荷色背核。';
 let hint=n===galleryRoom && es.some(e=>e.type===catcherType && e.hp>0)
  ?'抓箭者会扣箭 1.5 秒。合钳时松手可立即拽出'+(has(18)?'。':'，造成 4 点基础伤害。'):hints[n]??(roomVersion?sectorRoomHints[n-13]:'')??'';
 if(encounter.type==='boss' && n===3)return hint+'首领半血后进入第二阶段；打断后有 2 秒破绽。';
 if(encounter.type==='challenge')hint+='挑战：'+(encounter.rule==='限时'?fightLimit()+' 秒内清场。':'不受伤清场。');
 else if(encounter.threat)hint=threatLabel(encounter.threat)+' · '+threatAdvice(encounter.threat);
 if(n===freightRoom && es.some(e=>e.type===jammerType && e.hp>0))hint+=' 干扰器周围 3 格内起跳，续跳距离减 2 格。击破它，当次续跳就恢复。';
 if(n===galleryRoom)hint+=' 次波的镜像机会沿刚才的回程反击，看到粉紫虚线就换位。';
 if(n===reflectorRoom && es.some(e=>e.hp>0 && reflectsArrow(e))){
  hint+=' 反射盾卫会把箭弹到盾后。'+(has(18)?'用长线回扫卸盾，再发箭直击。':'等箭弹开，松手回扫盾面。');
 }
 if(n===escortRoom){
  const members=es.filter(e=>e.type===tetherType && e.hp>0).length;
  if(members===2)hint+=' 同一次发箭击中两名系链双子才能破链。只中一只就收箭，要重新配对。';
  if(members===1)hint+=' 系链已断，剩下的一只可以直接击破。';
 }
 return (eliteAdvice(encounter?.affix,bossRulesVersion)+hint+fieldHint).trim();
}
function eligible(i,upgrade=false){
 return playableModuleIds.has(i) && !rewardHistory.banished?.includes(i) && inPoolVersion(i,voyagePoolVersion) && (!tuningIds.includes(i) || voyageTunings.includes(i)) && canTakeModule(moduleCatalog[i],owned,poolArrow(),upgrade);
}
function setHealth(value){health=value;if(p)p.hp=value}
function grant(i){
 if(rewardHistory.reserved===i)cancelReservation();
 rememberModules([i]);
 const pairs=combosWith(i,owned),node=currentNode();
 if(pairs.length && node && !has(i)){
  announceLinks(pairs,i);
  for(const [rare,legend] of pairs)logs.push(planFor(sector).name+' L'+node.layer+' · 构筑成形 · '+moduleCatalog[rare].name+'＋'+moduleCatalog[legend].name);
  $('#records').textContent=logs.join('\n');
 }
 if(!pairs.length && node && !has(i) && moduleCatalog[i].quality==='legendary')announceLinks([],i);
 if(i===moduleEffects.silentLine && voyageArrow==='静默' && !has(i))recordTrialStyle('silent');
 const style=bossRulesVersion>=13 && rewardHistory.refit;
 const before=style && refitRank(style);
 const fitsBefore=bossRulesVersion>=27 && style && growthCards(style).length;
 owned.push(i);if(i===17 && !relicKit())setHealth(Math.min(capacity(),health+2));
 if(style && fitsBefore===3 && growthCards(style).length===4 && refitRank(style)===2){
   announceRefit(style,true,pairs);sound.play('chord3');
 }
 if(style && refitRank(style)>before && before>=1){
  const rank=refitRank(style);
  if(bossRulesVersion>=27 && rank===3 && !rewardHistory.awakenedBy)rewardHistory.awakenedBy=sector===relaySector?'prep':'late';
  recordTrialGrowth();
  announceRefit(style,true,pairs);
  logs.push(refitStyle(style)+' · '+growthLabel(style)+' · '+moduleCatalog[i].name);
  $('#records').textContent=logs.join('\n');
  if(rank===3 && bossRulesVersion>=27)sound.effect('forgeAwake');
  else sound.play(rank===3?'award':'chord3');
 }
}
function finish(){
 if(phase!=='play')return;
 if(m.fireLocks)resolveFireLock('ended');
 if(sparring?.rush && rushFailure())setHealth(0);
 phase='end';
 waveReserve=[];
 health=Math.max(0,p.hp);
 elapsed+=t;
 const won=health>0;
 const outcome=!training && !sparring?battleOutcome(won):null;
 const finishHp=p.hp;
 let evolutionReport;
 if(!training){
  voyageStats.fights++;
  if(outcome)(voyageStats.battleResults??=[]).push({fight:voyageStats.fights,room:activeRoomTitle(),won,...outcome});
  if(!sparring && bossRulesVersion>=29 && m.sortie && rewardHistory.evolutions?.length)evolutionReport=collectEvolutionStats();
  if(voyageStats.returns!==undefined)voyageStats.returns+=m.back;
  if(bossRulesVersion>=9 && !sparring){
   if(bossRulesVersion>=10){
    recordMoment(health>0);
    recordBossResult(health>0);
   }
   if(m.finals)collectFinales();
   // Never fill in unmeasured contributions from the first part of a legacy run.
   if(m.closeBonus && (voyageStats.closeBonus || !voyageStats.closeReturns)){
    const totals=voyageStats.closeBonus??={hits:0,damage:0,kills:0};
    totals.hits+=m.closeBonus.hits;
    totals.damage=roundDamage(totals.damage+m.closeBonus.damage);
    totals.kills+=m.closeBonus.kills;
   }
   for(const key of returnFields)voyageStats[key]=roundDamage((voyageStats[key]??0)+(m[key]??0));
   if(rewardHistory.refit){
    if(m.refitBonus && (voyageStats.refitBonus || voyageStats.refitDamage===undefined)){
     const totals=voyageStats.refitBonus??={hits:0,damage:0};
     totals.hits+=m.refitBonus.hits;
     totals.damage=roundDamage(totals.damage+m.refitBonus.damage);
    }
    voyageStats.refitTriggers=(voyageStats.refitTriggers??0)+refitCount(m);
    for(const key of ['refitDamage','refitBlocks','refitMarks'])voyageStats[key]=roundDamage((voyageStats[key]??0)+(m[key]??0));
   }
  }
 }
 clearControlInputs();
 if(won)clearReplay();
 else if(replayFrames.length){paintCombat(t);captureReplayFrame(true);}
 resultMusic=!won?'loss':encounter.type==='boss'?'victory':'';
 if(resultMusic)discover('soundtrack/'+resultMusic);
 const cleanSweep=won && !outcome?.remaining && bossRulesVersion>=11 && encounter.type==='battle' && !boss &&
   m.casts===1 && m.series?.longest>=3;
 if(cleanSweep){
  fx=fx.filter(f=>f.kind!=='series');
  fx.push({kind:'oneCast',msg:'一箭清舱',x:8,y:4.8,end:t+.6});
  sound.play('chainTier4');
 }else if(!resultMusic && !useMissionVictory(outcome))sound.play('clear');
 const roomName=activeRoomTitle(),leader=encounter.type==='boss'?bossTitle(n):null;
 sound.stopEffects('charge');
 if(won && leader)sound.effect('wreck');
 let report=roomName+(leader && leader!==roomName?' · '+leader:'')+' · '+t.toFixed(1)+' 秒 · 受击 '+m.hurt+' · 回程命中 '+m.back;
 if(outcome)report+=' · '+outcome.mission+' · '+outcomeText(outcome);
 report+=' · 主动收箭 '+m.active+'（命中 '+m.returnActive+'） · 悬停收箭 '+m.passive+' · 系统收箭 '+(m.system??0)+' · 强化跳 '+m.boosts+' · 截频 '+m.breaks;
 if(bossRulesVersion>=9 && m.active)report+=' · '+returnReport(m);
 if(m.finals)report+=' · '+finaleReport(m.finals);
 if(m.fireLocks?.total)report+=' · 定点锁定 '+m.fireLocks.total+' 次 · 反击扣血 '+m.fireLocks.damage;
 if(m.core)report+=' · '+(m.core.extra?'超载 · ':'')+m.core.plan+' · 出招 '+m.core.fired+' 次 · 援军出招 '+m.core.sideFired+' 次 · 解除连线 '+m.core.broken+' 次';
 if(encounter.threat)report+=' · '+threatLabel(encounter.threat)+(encounter.threat==='限时' && t>fightLimit(false)+1e-8?'（超时）':'');
 if(has(moduleEffects.momentum))report+=' · 借势跨距 '+(m.momentumLinks??0);
 if(has(moduleEffects.swap))report+=' · 换位 '+(m.swaps??0);
 if(twinArrow)report+=' · 分头首发 '+(m.dividedCasts??0)+'/'+(m.twinCasts??0);
 if(has(moduleEffects.cross))report+=' · 交错 '+(m.crossHits??0);
 if(has(moduleEffects.merge))report+=' · 合流 '+(m.mergeHits??0);
 if(n===regentRoom)report+=' · 背核去程 '+(m.coreShots??0)+' · 背核回程 '+(m.coreReturns??0);
 if(rotationRoom(n))report+=' · '+rotationRoom(n).metric+' '+(m.bossMoves??0)+' 次';
 if(m.grabs)report+=' · 扣箭 '+m.grabs+' 次 · 主动拽出 '+(m.pullouts??0)+' 次';
 if(m.sortie)report+=' · 护盾抵挡 '+m.sortie.blocks+' 次';
 if(evolutionReport)report+=' · '+evolutionStatsText(evolutionReport);
 if(isFinalCore(boss))report+=' · 阶段 '+(m.sortie?.stage??boss.phase)+(m.sortie?'/4':'/3')+' · 充能柱 '+(m.pillarCrossings??0)+' 次';
 if(has(moduleEffects.rest))report+=' · 休止符打断兑现 '+(m.restBreaks??0)+' 枚 / 自然到期 '+(m.restExpired??0)+' 枚';
 if(m.starBursts)report+=' · 群星归线（1 / 2 / 3 / 4 标）各 '+m.starBursts.join(' / ')+' 次';
 if(m.firstUse && Object.values(moduleEffects).some(has)){
  const first=Object.values(moduleEffects).filter(has).map(id=>moduleCatalog[id].name+' '+(m.firstUse[id]===undefined?'未触发':m.firstUse[id].toFixed(2)+' 秒'));
  report+=' · 前 5 秒伤害 '+m.damage5+' · 首次触发 '+first.join(' / ');
 }
 if(!won && m.fatalHit)report+=' · 致命一击：'+m.fatalHit;
 if(cleanSweep)report+=' · 一箭清舱';
 logs.push(report);
 $('#records').innerText=logs.join('\n');
 if(!won && (sparring || comparisonMode || tourMode))beginVoyageEnding(false);
 if(sparring){finishPractice(won);return;}
 if(tourMode && !won){tourResult('战败，未获得奖励');return;}
 if(comparisonMode){finishComparison(won);return;}
 if(!won){recordTrialBattle(false,null,outcome);bossPhase=boss?.boss?(m.sortie?.stage??boss.phase):0;endVoyage(false);return;}
 recordDutyClear();
 pendingReward=encounterReward(outcome);
 if(cleanSweep && pendingReward.kind==='module')pendingReward.note='一箭清舱 · '+pendingReward.note;
 recordTrialBattle(true,pendingReward,outcome);
 // A manual recall can land the final blow between two simulation steps.
 const lastBlast=battleVfx.bursts.some(b=>b.kind==='blast' && t-b.at<=simulationStep+1e-9);
 if(useMissionVictory(outcome)){
  startMissionVictory(outcome,cleanSweep,finishHp);
  panel('');document.body.dataset.phase='clear';
 }else if(lastBlast || arrowBursts.some(burst=>burst.kind==='shatter' && t-burst.at<=simulationStep+1e-9)){
  clearTimeLeft=leader && bossRulesVersion>=5 && !reducedMotion.matches?bossClearTime:clearSlowMotion;
  panel('');document.body.dataset.phase='clear';
 }else showReward();
 writeVoyage();
}
function firstTarget(exclude=null){
 const targets=live(true).filter(e=>!e.prism && (n!==carrierRoom || e.type!==carrierType));
 const wall=mirrorWallAt(t,wallArrowMargin);
 const visible=wall && targets.filter(e=>wallEntry(p,outboundAim(e,p),wall)===null);
 const choices=visible?.length?visible:targets;
 return nearest(p,exclude && choices.length>1?choices.filter(e=>e!==exclude):choices);
}
function arrowsHome(){return a.state==='hand' && (!twinArrow || twinArrow.state==='hand');}
function volleyState(){
 if(!twinArrow || a.state===twinArrow.state)return a.state;
 for(const state of ['held','out','wait','back'])if(a.state===state || twinArrow.state===state)return state;
 return 'hand';
}
function launchedArrow(goal,resonant,boost){
 return {x:p.x,y:p.y,state:'out',goal,first:true,visited:new Set(),chain:new Set(),power:boost,storedCutBoost:boost,
   energy:0,hops:0,resonant,heading:Math.atan2(goal.y-p.y,goal.x-p.x),bend:null,newTrace:true};
}
function silentAim(goal,arrow){
 if(bossRulesVersion>=16 && goal.type===ramBoss && !goal.rig.transit && !goal.rig.stall){
  const shot=arrow??{goal,first:true,power:a.storedCutBoost,resonant:a.resonant || inCatchWindow()};
  return crossingAim(goal,launchSpeed(shot,false));
 }
 return outboundAim(goal,p);
}
function launch(){
 if(phase!=='play' || !arrowsHome() || training?.step===3)return;
 const goal=firstTarget();
 if(!goal)return;
 if(bossRulesVersion>=11 && encounter?.type==='battle' && !training)m.casts=(m.casts??0)+1;
 if(n===carrierRoom)es=es.filter(e=>!e.bay || e.hp>0);
 const other=twinArrow && firstTarget(goal),resonant=!!a.resonant,echo=a.echo;
 a=launchedArrow(goal,resonant,!!a.storedCutBoost);
 if(echo){a.echo=true;a.energy=1;}
 if(m.sortie?.relic)relicLaunch();
 if(m.recallWindows){m.recallWindows.casts++;a.observedWindows=0;}
 if(voyageArrow==='静默'){
  const aim=silentAim(goal,a);
  a.heading=Math.atan2(aim.y-p.y,aim.x-p.x);a.silentEnd=silentEndpoint(p,a.heading);
  if(silentCharged())a.chargedLine=true;
  delete m.silentRest;
 }
 if(other){
  a.power=false; // A stored boost belongs to whichever arrow lands the next main hit.
  twinArrow=launchedArrow(other,resonant,false);
  m.twinCasts=(m.twinCasts??0)+1;
  if(other!==goal && !goal.pillar && !other.pillar)m.dividedCasts=(m.dividedCasts??0)+1;
  if(other===goal && !mirrorWallAt(t,wallArrowMargin)){
   const aim=outboundAim(goal,p),dx=aim.x-p.x,dy=aim.y-p.y,offset=.36/Math.max(1,Math.hypot(dx,dy));
   for(const [arrow,side] of [[a,-1],[twinArrow,1]]){
    const bendPoint=f=>deckPoint(p.x+dx*f-side*dy*offset,p.y+dy*f+side*dx*offset);
    arrow.bend=measuredBend(arrow,aim,bendPoint(.3),bendPoint(.7));
   }
  }
 }
 if(bossRulesVersion>=24)regionalLaunch();
 if(boss && bossRulesVersion>=17)updateFireLock(boss,true);
 sound.play('launch');
}
function catchArrow(arrow=a){
 arrow.state='hand';arrow.energy=0;arrow.hops=0;arrow.resonant=false;
 delete arrow.laidTrace;
 delete arrow.echo;
 delete arrow.chargedLine;
 if(voyageArrow==='静默' && finaleReady('silent'))m.silentRest=t;
 if(!arrowsHome())return;
 if(m.precision && !a.precise)m.precision=0;
 if(a.mirrorTrace || twinArrow?.mirrorTrace){
   // One echo per volley. On the same tick the secondary arrow lands last.
   const other=arrow===a?twinArrow:a;
   const path=arrow.mirrorTrace?.length>1?arrow.mirrorTrace:other?.mirrorTrace;
   const machine=boss?.type===scribeBoss?boss:es.find(e=>echoCarrier(e) && e.hp>0);
   if(machine && path?.length>1)machine.nextPath=path;
   delete a.mirrorTrace;if(twinArrow)delete twinArrow.mirrorTrace;
 }
 if(a.tetherOpen)resetTether();
 sound.play('catch');
 if(keys.has(' ')){catchStreak=0;return;}
 a.catchRemaining=silenceLevel>=17?.12:perfectCatchWindow;
 if(!training && !silenceLevel && bossRulesVersion>=11)a.echoRemaining=echoWindow;
}
function inCatchWindow(){
 return arrowsHome() && a.catchRemaining!==undefined && frameRemainder<=a.catchRemaining+1e-9;
}
function inEchoWindow(){
 return arrowsHome() && a.echoRemaining!==undefined && frameRemainder<=a.echoRemaining+1e-9 && !inCatchWindow();
}
function pressCast(){
 if(!arrowsHome())return;
 if(inCatchWindow()){
  a.resonant=true;catchStreak++;
  registerPerfectCatch();
  if(m.sortie?.relic)relicPerfect();
  if(m.sortie)chargePlate();
  const third=catchStreak===3;
  if(third){catchStreak=0;resonanceUntil=t+3;}
  if(bossRulesVersion>=13)rhythmBeat(third);
  else if(third)rhythmRefit();
  fx=fx.filter(effect=>effect.kind!=='catch');
  fx.push({x:p.x,y:p.y,kind:'catch',msg:third?'三连共鸣':catchStreak===2?'二连共鸣':'共鸣',end:t+.45});
  sound.play(third?'chord3':catchStreak===2?'chord2':'chord');
 }else if(inEchoWindow()){
  catchStreak=0;a.echo=true;
  if(bossRulesVersion>=13)rhythmBeat(false);
  fx.push({kind:'catch',x:p.x,y:p.y,msg:'余音 +1',end:t+.4});
  sound.play('catch');
 }else if(a.catchRemaining!==undefined)catchStreak=0;
 delete a.catchRemaining;delete a.echoRemaining;
 launch();
}
function seekNextTarget(arrow=a){
 delete arrow.chasing;
 const linking=arrow.last && !arrow.first && (arrow.goal===arrow.last || arrow.state==='wait' || arrow.state==='held');
 arrow.goal=next(arrow);
 if(!arrow.goal && arrow.state!=='wait' && voyageArrow!=='静默'){
  const source=silenceSource(arrow);
  if(source && next(arrow,true)){
   if(m.tactics && linking){
    const kind=source===boss?3:source.type===beaconType?2:source===centralSilence()?1:0;
    m.tactics.blocked[kind]++;
   }
   signalChainStop(arrow,source);
  }
 }else if(m.tactics && arrow.goal && linking && !silenceSource(arrow)){
  // Count a real link from a hit or hover, never a first shot or a target lost in flight.
  const field=centralSilence();
  if(field && dist(field,arrow)<=beaconRadius)m.tactics.continued[1]++;
  else if(es.some(e=>e.elite==='静默' && e.hp>0 && e.spawn<=t && dist(e,arrow)<=eliteChainRadius))
   m.tactics.continued[0]++;
 }
 if(arrow.goal && !arrow.first && m.chaseLinks>0 && m.chaseUntil>t){
  m.chaseLinks--;arrow.chasing=true;recordModuleUse(moduleEffects.chase);
 }
 if(arrow.goal && arrow.momentum){
  if(dist(arrow,arrow.goal)>jumpReach(outboundPowered(arrow),arrow)){
   m.momentumLinks=(m.momentumLinks??0)+1;recordModuleUse(moduleEffects.momentum);
  }
  delete arrow.momentum;
 }
 if(arrow.goal)delete arrow.waitSince;
 else if(arrow.waitSince===undefined)arrow.waitSince=t;
 if(arrow.goal && arrow.goal===arrow.last){
  a.reboundUsed=true;arrow.bend=makeReboundBend(arrow,outboundAim(arrow.goal,arrow));
 }else arrow.bend=arrow.goal&&!arrow.first && n!==galleryRoom && n!==regentRoom?makeArrowBend(arrow,outboundAim(arrow.goal,arrow)):null;
 arrow.state=arrow.goal?'out':'wait';
}
function activeJammer(enemy){
 return enemy.type===jammerType && enemy.hp>0 && enemy.spawn<=t;
}
function jumpReach(powered,from=a,bonus=0){
 const leap=powered && bossRulesVersion>=11 && !boss && has(0)?1:0;
 if(bossRulesVersion>=18 && from.hops===7 && activeRefit('fork'))bonus+=3;
 const reach=(powered&&has(1)?8:arrowProfile().jumpRadius+leap)+(has(18)?2:0)+(resonanceUntil>t?1:0)+bonus;
 const jammed=(n===freightRoom || bossRulesVersion>=24) && es.some(e=>activeJammer(e) && dist(from,e)<=jammerRadius);
 return Math.max(0,reach-(jammed?jammerPenalty:0));
}
function outboundPowered(arrow=a){
 return arrow.power || (twinArrow && a.storedCutBoost) || m.stealCharges>0 || (has(moduleEffects.everring) && m.ringBeat===2);
}
const deckSilenceCenter={x:8,y:5},escortSilenceCenter={x:8,y:6.5};
function centralSilence(){
 if(encounter?.threat!=='静默场' && !(silenceLevel>=16 && encounter?.type==='battle'))return null;
 // Both stationary twins must allow a second outbound hit with the standard arrow.
 return n===escortRoom && isEscortBerth(sector,n,currentNode())?escortSilenceCenter:deckSilenceCenter;
}
// Spawn and battle time already survive checkpoints, including hit stops and pauses.
const chainPeriod=5,chainOn=3.6,chainWarning=.8,eliteChainRadius=1.5;
function chainCycle(){return m?.sortie?.relic?.period??chainPeriod;}
function chainFieldState(source,now=t){
 const central=source===deckSilenceCenter || source===escortSilenceCenter;
 const age=now-(central?0:source.spawn);
 if(age<0)return 'incoming';
 if(!(bossRulesVersion>=20) || (central && silenceLevel>=16))return 'active';
 const offset=(age+1e-9)%chainCycle();
 return offset<chainOn?'active':offset<chainCycle()-chainWarning?'open':'warning';
}
function silenceSource(point){
 // A permanent field always wins in an overlap, even during a moving field's downtime.
 if(isFinalCore(boss) && boss.hp>0 && (boss.phase===3 || (boss.phase===2 && dist(boss,point)<=beaconRadius)))return boss;
 const field=centralSilence();
 if(field && dist(point,field)<=beaconRadius && chainFieldState(field)==='active')return field;
 let mobile=null;
 for(const e of es){
  if(e.hp<=0 || e.spawn>t)continue;
  if(e.type===beaconType && dist(e,point)<=beaconRadius)return e;
  if(e.elite==='静默' && dist(e,point)<=eliteChainRadius && chainFieldState(e)==='active')mobile=e;
 }
 return mobile;
}
function inSilenceField(point){return !!silenceSource(point);}
function next(arrow=a,ignoreField=false){
 if(voyageArrow==='静默' || arrow.deflectTo || arrow.plateEnd)return;
 const reach=jumpReach(outboundPowered(arrow),arrow,(arrow.momentum?2:0)+(!arrow.first && m.chaseLinks>0 && m.chaseUntil>t?2:0));
 if(!ignoreField && inSilenceField(arrow))return arrow.last?.pillar && dist(arrow,boss)<=reach?boss:undefined;
 const wall=mirrorWallAt(t,wallArrowMargin);
 const targets=live().filter(e=>e!==arrow.last && dist(arrow,e)<=reach && (e.type!==carrierType || arrow.last?.bay) &&
  (!inertRigPart(e) || !arrow.visited.has(e)) &&
  (!e.prism || e.relayPost || !arrow.visited.has(e)) &&
  (!arrow.last?.prism || (arrow.last.relayPost?!e.relayPost || !arrow.visited.has(e):!e.boss && !arrow.visited.has(e))) &&
  (!wall || wallEntry(arrow,outboundAim(e,arrow),wall)===null));
 const fresh=targets.filter(e=>!arrow.visited.has(e));
 const choices=(has(2) || arrow.last?.relayPost || arrow.last?.part) && fresh.length?fresh:targets;
 const other=twinArrow && (arrow===a?twinArrow:a);
 const result=nearest(arrow,other?.goal && choices.length>1?choices.filter(e=>e!==other.goal):choices);
 if(result)return result;
 const last=arrow.last;
 if(has(moduleEffects.rebound) && !a.reboundUsed && last?.hp>0 && !last.prism && last.type!==carrierType &&
   dist(arrow,last)<=reach && (!wall || wallEntry(arrow,outboundAim(last,arrow),wall)===null))return last;
}
function hoverBoostReady(arrow=a){
 return arrow.state==='wait' && has(moduleEffects.hoverBoost) && t-arrow.waitSince>=.4-1e-9;
}
function arrowHeldBy(enemy){
 if(a.state==='held' && a.last===enemy)return a;
 if(twinArrow?.state==='held' && twinArrow.last===enemy)return twinArrow;
}
function gripArrow(enemy,arrow){
 if(enemy.type!==catcherType || enemy.hp<=0 || arrowHeldBy(enemy))return false;
 arrow.state='held';arrow.heldUntil=t+gripDuration;
 arrow.last=enemy;arrow.visited.add(enemy);arrow.goal=null;arrow.bend=null;
 delete arrow.chasing;delete arrow.waitSince;
 m.grabs=(m.grabs??0)+1;
 return true;
}
function resumeFromGrip(arrow){
 if(arrow.last?.type===catcherType)arrow.last.firedAt=t;
 delete arrow.heldUntil;
 arrow.fromX=arrow.x;arrow.fromY=arrow.y;
 if(arrow.silentEnd)arrow.state='out';
 else seekNextTarget(arrow);
}
function recall(manual=true,only=null){
 if(phase!=='play')return;
 const flights=(only?[only]:twinArrow?[a,twinArrow]:[a]).filter(arrow=>
  arrow.state==='out' || arrow.state==='wait' || (manual && arrow.state==='held'));
 if(!flights.length)return;
 if(manual)releaseReplayCue();
 if(manual && m.recallWindows)observeRecallWindow(flights,true);
  if(manual && m.recallWindows?.tide && preferences.hints){
   for(const arrow of flights)if(visibleTideCues.has(arrow))recordTideCue(arrow,'taken');
  }
 if(manual)answerBossBeat(flights);
 if(manual && bossRulesVersion>=13){
  leaveRecallTrace(flights[0]);
  if(flights.length===2 && flights.every(f=>f.hops>0) && !(bossRulesVersion>=27 && awakened('twins')))twinFinale();
 }
 sound.play('recall');
 const firstRecall=!twinArrow || a.knots===undefined;
 // A pre-metrics checkpoint can contain a twin that has already returned.
 const prior=firstRecall?null:a.recallKind??((flights.includes(a)?twinArrow:a).deliberate?'active':'passive');
 if(firstRecall)a.knots=0;
 for(const arrow of flights){
  const holder=arrow.state==='held'?arrow.last:null;
  if(manual && hoverBoostReady(arrow)){
   a.storedCutBoost=true;recordModuleUse(moduleEffects.hoverBoost);
   fx.push({x:arrow.x,y:arrow.y,msg:'蓄鸣',end:t+.5});
  }
  delete arrow.waitSince;
  delete arrow.chasing;
  arrow.deliberate=manual && !!(holder||arrow.goal||next(arrow)||((arrow.silentEnd || arrow.plateEnd || arrow.deflectTo) && arrow.state==='out'));
  if(bossRulesVersion>=27 && m.sortie)evolutionRecall(arrow);
  if(bossRulesVersion>=24 && firstRecall && arrow===flights[0] && arrow.deliberate)ventAbsorber();
  delete arrow.plateEnd;
  delete arrow.deflectTo;delete arrow.momentum;arrow.state='back';arrow.bend=null;arrow.quick=has(8)&&fast>t;arrow.hit=new Set();
  if(((n===galleryRoom || bossRulesVersion>=24) && es.some(e=>echoCarrier(e) && e.hp>0)) || boss?.type===scribeBoss)arrow.mirrorTrace=[{x:arrow.x,y:arrow.y}];
  if(manual && has(moduleEffects.ballast)){arrow.ballast=true;recordModuleUse(moduleEffects.ballast);}
  arrow.returnRadius=recallRadius()*(a.wideRelic?2:1);
  arrow.block=new Set(live().filter(enemy=>dist(enemy.type===regentType?regentCore(enemy):enemy,arrow)<arrow.returnRadius));
  if(holder){
   holder.firedAt=t;
   delete arrow.heldUntil;
   // The pull happens at the clamp. The returning shaft cannot hit it a second time.
   arrow.hit.add(holder);m.pullouts=(m.pullouts??0)+1;
   const before=holder.hp;
   if(!has(18))loseEnemyHealth(holder,gripDamage);
   fx.push({x:holder.x,y:holder.y,msg:holder.hp<before?'硬拽 −'+(before-holder.hp):'硬拽',end:t+.6});
   arrowImpact(holder,'echo',arrow);
  }
 }
 if(a.tetherFirst && ![a,twinArrow].some(f=>f && (f.state==='out' || f.state==='wait' || f.state==='held')))resetTether();
 if(has(moduleEffects.wideTrack) && a.recallTargets?.size)recordModuleUse(moduleEffects.wideTrack);
 if(manual && bossRulesVersion>=27 && evolved('core'))releaseCore();
 if(manual && has(moduleEffects.starRecall) && !has(18))recallStars(flights[0]);
 const kind=manual?(flights.some(arrow=>arrow.deliberate)?'active':'passive'):'system';
 // Count one volley. A later player release takes precedence over its automatic half.
 if(!prior || (manual && (prior==='system' || (prior==='passive' && kind==='active')))){
  if(prior)m[prior]=Math.max(0,(m[prior]??0)-1);
  m[kind]=(m[kind]??0)+1;
  a.recallKind=kind;
  if(kind==='active' && m.sortie?.relic)relicRecall(flights);
  if(kind==='active' && m.recallWindows?.cue)releaseTrialSweep();
 }
}

function starRecallTargets(){
 const targets=[];
 for(const enemy of a.recallTargets??[]){
  if(enemy.hp>0 && enemy.knot>t && !(enemy.shieldUntil>t))targets.push(enemy);
  if(targets.length===4)break;
 }
 return targets;
}
function recallStars(origin){
 const targets=starRecallTargets();
 if(!targets.length)return;
 const bonus=targets.length===1?5:2,first={x:targets[0].x,y:targets[0].y};
 let from=origin,detonated=0;
 for(const enemy of targets){
  // A previous detonation can advance the core's phase and clear its escorts.
  if(enemy.hp<=0 || !(enemy.knot>t) || enemy.shieldUntil>t)continue;
  recordArrowRay(from.x,from.y,enemy,'starRay');
  from={x:enemy.x,y:enemy.y};
  const link=bossRulesVersion>=18 && prepareRelay(enemy,true);
  const etch=enemy.etch??0,marks=consumeMark(enemy,true);
  loseEnemyHealth(enemy,2+bonus+marks,undefined,a,marks-etch);
  if(link?.marked)resolveRelay(enemy,link);
  detonated++;
 }
 (m.starBursts??=[0,0,0,0])[detonated-1]++;
 countReturnMarks(detonated,from);
 playLegend(moduleEffects.starRecall,first,' · 去程命中 '+a.recallTargets.size+' 个不同目标，收箭引爆 '+detonated+' 枚标记');
 sound.effect('knot');hitstopRemaining=Math.max(hitstopRemaining,.04);
}

// Fraction of this segment at which the arrow first enters the open hit circle.
function returnEntryTime(enemy, fromX, fromY, dx, dy, radius) {
 const offsetX = fromX - enemy.x, offsetY = fromY - enemy.y;
 const outside = offsetX*offsetX + offsetY*offsetY - radius*radius;
 if (outside < 0) return 0;
 const toward = -(offsetX*dx + offsetY*dy);
 if (toward <= 0) return null;
 const lengthSquared = dx*dx + dy*dy;
 const discriminant = toward*toward - lengthSquared*outside;
 if (discriminant <= 0) return null;
 const entry = outside / (toward + Math.sqrt(discriminant));
 return entry < 1 ? entry : null;
}
function sweepBonusEnabled(){
 return !training && bossRulesVersion>=5 && encounter?.type==='battle';
}
function closeRecallTarget(enemy){
 return !enemy.bay && [0,1,3,4].includes(enemy.type) && dist(enemy,p)<=2;
}
function hitReturningEnemies(fromX, fromY, arrow=a) {
 if(m.sortie?.relic)relicSweep({x:fromX,y:fromY},arrow);
 if(arrow.mirrorTrace)appendMirrorPoint(arrow.mirrorTrace,arrow);
 const longLine=has(18);
 const cutReady=has(moduleEffects.returnCut) && !a.returnCutUsed;
 if(longLine && !cutReady && n!==reflectorRoom && !rotationRoom(n) && !es.some(reflectsArrow))return;
 const from={x:fromX,y:fromY},radius = arrow.returnRadius;
 if(bossRulesVersion>=27 && m.sortie)evolutionSweep(from,arrow);
 const contacts = [];
 for (const enemy of live()) {
  if(longLine && !cutReady && !reflectsArrow(enemy) && !enemy.part && !rotationActor(enemy))continue;
  if (enemy.type===carrierType && !arrow.visited?.has(enemy)) continue;
  if (arrow.hit.has(enemy)) continue;
  if (arrow.block.has(enemy)) {
   if (dist(enemy.type===regentType?regentCore(enemy):enemy,arrow) >= radius) arrow.block.delete(enemy);
   continue;
  }
  const entry = recallContact(enemy,from,arrow,radius);
  if (entry !== null) contacts.push({enemy, entry});
 }
 contacts.sort((left, right) => left.entry - right.entry);
 for (const {enemy} of contacts) {
  // An earlier mark on this segment may already have killed this target.
  if (enemy.hp <= 0) continue;
  arrow.hit.add(enemy);
  if(rotationRoom(n))bossReturnContact(enemy,arrow);
  if(longLine && reflectsArrow(enemy)){
   enemy.shieldDown=true;
   fx.push({x:enemy.x,y:enemy.y-.4,msg:'卸盾 · 可直击',end:t+.8});
   shieldBreak(enemy);
   navigationHint.textContent=encounterHint();
  }
  if(enemy.type===regentType && enemy.shieldUntil>t){arrowImpact(enemy,'echo');continue;}
  if(!longLine){
   const canCrush=has(moduleEffects.crush),crush=canCrush && a.crushHits>0;
   const lineBonus=has(moduleEffects.silentLine) && arrow.piercedCount>=2;
   const amount=returnPower(arrow,crush,lineBonus);
   const before=enemy.hp;
   // Count different enemies actually damaged by a deliberate return, once per volley.
   const sweeping=arrow.deliberate && arrow.hops>0 && sweepBonusEnabled() && !a.sweepPaid && !enemy.prism;
   const second=sweeping && a.sweepFirst && enemy!==a.sweepFirst;
   const close=sweeping && !a.sweepFirst && bossRulesVersion>=23 && closeRecallTarget(enemy);
   damage(enemy, amount+Number(!!second || close), fromX, fromY, 'return',arrow,close?1:0);
   if(enemy.hp<before){
    if(arrow.deliberate){
     recordReturnStrike(before,enemy.hp,second);
     if(m.sortie)chargePlate();
     if(m.effectiveRecalls!==undefined)recordTrialReturn(second);
    }
    if(m.sortie?.relic)relicReturn(enemy,arrow,amount,second);
    if(sweeping && !a.sweepFirst)a.sweepFirst=enemy;
    if(close){
     m.closeReturns=(m.closeReturns??0)+1;
     fx.push({x:enemy.x,y:Math.max(1.3,enemy.y),msg:'近身收箭 +1',end:t+.55});
    }
    if(second){
     a.sweepPaid=true;sound.play('sweep');earnAchievement('sweep');
     fx.push({x:enemy.x,y:Math.max(1.3,enemy.y),msg:'双穿 +1',end:t+.55});
    }
    m.back++;if(arrow.deliberate)m.returnActive++;
    if(rewardHistory.refit)returnRefit(enemy,arrow);
    if(arrow.sampledReturn)recordWindowHit(enemy,arrow);
    if(canCrush)a.crushHits=(a.crushHits??0)+1;
    if(crush)recordModuleUse(moduleEffects.crush);
    if(lineBonus)recordModuleUse(moduleEffects.silentLine);
   }
   detonateMark(enemy,true,arrow);
   if(enemy.hp<before)returnContactFeedback(arrow,enemy);
  }
  if(enemy.hp>0 && !a.returnCutUsed && has(moduleEffects.returnCut)){
   const cut=interruptTarget(enemy);
   if(cut){a.returnCutUsed=true;recordModuleUse(moduleEffects.returnCut);interruptCharge(cut,false,true,arrow);}
  }
 }
}

function recordModuleUse(id,at=a){
 cueModule(id,at,m.firstUse?.[id]===undefined);
 if(!training && voyageStats.uses)voyageStats.uses[id]=(voyageStats.uses[id]??0)+1;
 if(m.firstUse && m.firstUse[id]===undefined){
  m.firstUse[id]=t;
  if(comparisonMode && n===regentRoom && id===comparisonCards[voyageArrow])m.firstUseBehind=behindRegent(boss,p);
 }
 if(comparisonMode && id===comparisonCards[voyageArrow])m.comparisonUses=(m.comparisonUses??0)+1;
}
function playLegend(id,enemy,detail=''){
 recordModuleUse(id,enemy);
 if(!rewardHistory.activated.includes(id)){
  rewardHistory.activated.push(id);
  const node=currentNode();
  if(node){
   logs.push(planFor(sector).name+' L'+node.layer+' · 首次触发 '+moduleCatalog[id].name+' · 本舱 '+t.toFixed(2)+' 秒'+detail);
   $('#records').textContent=logs.join('\n');
  }
  sound.play('legend');
 }
 if(bossRulesVersion<11)fx.push({x:enemy.x,y:enemy.y,msg:moduleCatalog[id].name,end:t+.55});
}
function tuneEnemy(enemy){
 if(!has(moduleEffects.tune) || enemy.shieldUntil>t)return;
 const until=t+2;
 if(enemy.tunedUntil!==until)playLegend(moduleEffects.tune,enemy);
 enemy.tunedUntil=until;
}
function canInterrupt(enemy){
 return enemy.charge && enemy.interruptible && enemy.immune<=t && !(enemy.shieldUntil>t);
}
function interruptTarget(enemy){
 if(canInterrupt(enemy))return enemy;
 if(enemy.bay && ['装配','回声齐射'].includes(boss?.action) && canInterrupt(boss))return boss;
 return null;
}
function pullEnemy(enemy,target,distance){
 if(enemy.relayPost || enemy.part || rotationActor(enemy))return;
 const wall=mirrorWallAt(t,wallEnemyMargin);
 if(!wall){move(enemy,target,distance);return;}
 const to={x:enemy.x,y:enemy.y};
 move(to,target,distance);
 slideAlongWall(enemy,to.x-enemy.x,to.y-enemy.y,wall);
}
function clearNearbyShots(origin,radius,limit,hostileOnly=false){
 const machine=(n===galleryRoom || bossRulesVersion>=24) && es.find(e=>e.hp>0 && e.replay && echoCarrier(e) && t>e.replay.start);
 const projectiles=machine?[...shots,machine.replay]:shots;
 let cleared=projectiles.filter(shot=>(!hostileOnly || !shot.reflected) && dist(origin,shot)<=radius);
 if(limit!==undefined)cleared=cleared.sort((l,r)=>dist(origin,l)-dist(origin,r)).slice(0,limit);
 if(!cleared.length)return cleared;
 shots=shots.filter(shot=>!cleared.includes(shot));
 if(machine && cleared.includes(machine.replay))finishMirrorReplay(machine);
 return cleared;
}
function interruptCharge(enemy,fromMark,fromReturn=false,arrow=a){
 if(enemy.boss)sound.stopEffects('charge');
 cueBurst('cut',enemy,.38);
 const perfect=perfectReturnCut(enemy,arrow,fromReturn || fromMark);
 enemy.cutWind=chargeProgress(enemy,t);
 innerCut(enemy);
 if(enemy.region?.cast)stopRegionalCast(enemy,true);
 if(fromMark)recordModuleUse(moduleEffects.markCut);
 if(has(moduleEffects.cutJump))recordModuleUse(moduleEffects.cutJump);
 enemy.charge=false;enemy.immune=t+3;fast=t+1;m.breaks++;
 if(bossRulesVersion>=27 && m.sortie){practiceRefit('counter');evolutionCut();}
 if(m.tactics){m.tactics.cuts++;if(enemy.boss)m.tactics.bossCuts++;}
 recordCommission('break');
 if(m.breaks===1 && has(moduleEffects.interlude)){
  inv=Math.max(inv,t+1);recordModuleUse(moduleEffects.interlude);
  fx.push({x:p.x,y:p.y-.5,msg:'幕间 · 无敌',end:t+.7});
 }
 if(has(moduleEffects.chase)){m.chaseLinks=2;m.chaseUntil=t+3;}
 if(has(moduleEffects.stealBeat)){m.stealCharges=3;playLegend(moduleEffects.stealBeat,enemy);}
 if(has(moduleEffects.releaseEnergy)){
  arrow.energy=Math.min(maxEnergy,(arrow.energy??0)+2);recordModuleUse(moduleEffects.releaseEnergy);
 }
 const silenced=has(moduleEffects.silence);
 // Let an available bell clear the whole circle and count all of its shots.
 const bellReady=has(moduleEffects.bell) && !(m.bellReady>t);
 if(silenced || (bossRulesVersion>=11 && has(6) && !bellReady)){
  const radius=silenced?2.5:1.6;
  const cleared=clearNearbyShots(enemy,radius,silenced?4:2);
  if(bossRulesVersion>=11)frequencyPulse(enemy,radius,'#ffcc7a');
  if(cleared.length){
   if(silenced)recordModuleUse(moduleEffects.silence);
   for(const shot of cleared)arrowImpact(shot,'echo');
  }
 }
 hitstopRemaining=Math.max(hitstopRemaining,.06);enemy.staggerUntil=t+.14;
 if(has(7)&&!rotationActor(enemy) && enemy.type!==8 && enemy.type!==carrierType && enemy.type!==regentType)pullEnemy(enemy,p,enemy.type>=6?.6:2);
 if(has(11))enemy.expose=t+2;
 if((fromMark || fromReturn) && has(moduleEffects.cutJump))a.storedCutBoost=true;
 fx.push({x:enemy.x,y:enemy.y,msg:perfect?'极限截频 · 频能 +1':'截频',end:t+.7});
 if(enemy.boss && enemy.type===6){enemy.breach=t+2;fx.push({x:enemy.x,y:enemy.y+.9,msg:'破绽',end:t+2});}
 tuneEnemy(enemy);
 if(has(moduleEffects.seal) && enemy.hp>0){
  markEnemy(enemy);recordModuleUse(moduleEffects.seal);
  const others=live().filter(e=>e!==enemy && !e.prism && !(e.shieldUntil>t) && dist(e,enemy)<=2 &&
   (e.type!==regentType || behindRegent(e,enemy))).sort((l,r)=>dist(l,enemy)-dist(r,enemy)).slice(0,2);
  for(const other of others)markEnemy(other);
 }
 if(enemy.rests?.length){
  const count=enemy.rests.length;delete enemy.rests;
  m.restBreaks=(m.restBreaks??0)+count;
  loseEnemyHealth(enemy,8*count);arrowImpact(enemy,'detonate');
  fx.push({x:enemy.x,y:enemy.y,msg:'休止符 +'+(8*count),end:t+.55});
 }
 ringBell(enemy);
 if(bossRulesVersion>=13)counterWave(enemy,true);
 else counterRefit(enemy);
}
function ringBell(origin){
 if(!has(moduleEffects.bell) || m.bellReady>t)return;
 m.bellReady=t+3;
 playLegend(moduleEffects.bell,origin);arrowImpact(origin,'bell');
 m.bellClears=(m.bellClears??0)+clearNearbyShots(origin,3).length;
 for(const enemy of live()){
  if(enemy.prism || dist(origin,enemy)>3 || (enemy.type===regentType && enemy!==origin && !behindRegent(enemy,origin)))continue;
  loseEnemyHealth(enemy,4);
 }
}
function writeMark(enemy,main,duration){
 if(bossRulesVersion>=18 && enemy.boss && activeRefit('relay'))stackBossSeal(enemy,main);
 if(!(enemy.knot>t))delete enemy.etch;
 else if(main && has(moduleEffects.etch)){
  enemy.etch=Math.min(2,(enemy.etch??0)+1);recordModuleUse(moduleEffects.etch);
 }
 enemy.knot=Math.max(enemy.knot??0,t+duration);
}
function markNeighbours(origin,radius){
 return live().filter(e=>e!==origin && !e.prism && !(e.shieldUntil>t) && dist(e,origin)<=radius &&
    (e.type!==regentType || behindRegent(e,origin)));
}
function markEnemy(enemy,main=false,duration=has(moduleEffects.longMark)?8:5){
 if(main && has(3))showModuleName(3);
 if(duration===8)recordModuleUse(moduleEffects.longMark);
 else if(duration===5 && m.sortie?.relic && hasRelic('memory')){duration=8;relicTrigger('memory',enemy);}
 const profile=arrowProfile();
 duration+=profile.markExtension??0;
 writeMark(enemy,main,duration);
 if(voyageArrow==='共振' && enemy.hp>0 && !(enemy.shieldUntil>t)){
  for(const other of markNeighbours(enemy,profile.markReach??1.5))writeMark(other,false,duration);
 }
}
function consumeMark(enemy,returning=false){
 const extra=returning && enemy.relaySeal && !enemy.fireLock?.at?enemy.relaySeal.layers-1:0;
 if(extra)refitSignal('relay',enemy,enemy.relaySeal.layers+' 层引爆');
 const etch=enemy.etch??0;
 enemy.knot=0;delete enemy.etch;delete enemy.relaySeal;delete enemy.avalancheAt;delete enemy.avalancheDamage;
 return etch+extra;
}
function detonateMark(enemy,returning,arrow=a){
 if(!(enemy.knot>t) || enemy.shieldUntil>t)return;
 if(!returning)recordModuleUse(moduleEffects.jumpMark,enemy);
 else cueBurst('seal',enemy,.34);
 const etch=enemy.etch??0,marks=consumeMark(enemy,returning);
 const links=relayPath(enemy);
 const transmission=bossRulesVersion>=13?prepareRelay(enemy,returning):null;
 // Resolve the neighbouring seal before splash, rewrites or Avalanche can create a new one.
 if(has(moduleEffects.pairedMark) && !a.pairedUsed){
  a.pairedUsed=true;
  const other=nearest(enemy,live().filter(e=>e!==enemy && !e.prism && !e.pillar && e.knot>t && !(e.shieldUntil>t) &&
   dist(e,enemy)<=2 && (e.type!==regentType || behindRegent(e,enemy))));
  if(other){
   const marks=consumeMark(other);loseEnemyHealth(other,2+marks);arrowImpact(other,'detonate');
   if(returning)countReturnMarks(1,other);
   recordModuleUse(moduleEffects.pairedMark,other);
  }
 }
 if(returning){
  a.knots++;countReturnMarks(1,enemy);
  if(a.knots===1 && has(moduleEffects.homeTide)){
   const cleared=clearNearbyShots(p,2,3);
   if(cleared.length){
    recordModuleUse(moduleEffects.homeTide);
    for(const shot of cleared)arrowImpact(shot,'echo');
   }
  }
 }
 sound.effect('knot');hitstopRemaining=Math.max(hitstopRemaining,.04);
 arrowImpact(enemy,'detonate');
 if(has(moduleEffects.rest) && !a.restUsed && enemy.hp>0){
  a.restUsed=true;(enemy.rests??=[]).push(t+2);playLegend(moduleEffects.rest,enemy);
 }
 const cut=enemy.hp>0 && has(moduleEffects.markCut) && interruptTarget(enemy);
 if(cut)interruptCharge(cut,true,false,arrow);
 // Shared knots count both arrows. An outbound jump detonation never earns this bonus.
 const duet=returning && a.knots===1 && bossRulesVersion>=22 && sector>=2 && has(3) && has(6) &&
   enemy.hp>0 && !(enemy.shieldUntil>t) && !enemy.fireLock?.at && !enemy.ward && !enemy.part && !enemy.prism;
 const accent=duet?(enemy.immune>t || enemy.breach>t?2:1):0;
 const before=enemy.hp;
 if(enemy.hp>0)loseEnemyHealth(enemy,2+marks+accent+(returning && has(10) && a.knots>1?2:0),undefined,a,marks-etch);
 if(accent && enemy.hp<before && m.tactics)m.tactics.seals++;
 if(accent && enemy.hp<before || !motionLevel() || training)
  fx.push({x:enemy.x,y:enemy.y,msg:accent && enemy.hp<before?'标频＋截频 · 引爆 +'+accent:'引爆标记',end:t+.55});
 if(bossRulesVersion>=13)resolveRelay(enemy,transmission);
 else refitBurst('relay',enemy);
 if(links && !(bossRulesVersion>=27 && awakened('relay')))relayFinale(links);
 if(has(4)){
  for(const other of live()){
   if(other===enemy || other.prism || dist(other,enemy)>2 || other.shieldUntil>t || (other.type===regentType && !behindRegent(other,enemy)))continue;
   loseEnemyHealth(other,2);arrowImpact(other,'echo');
  }
 }
 if(has(moduleEffects.avalanche) && !a.avalancheUsed){
  a.avalancheUsed=true;playLegend(moduleEffects.avalanche,enemy);arrowImpact(enemy,'avalanche');
  const nearby=live().filter(other=>other!==enemy && !other.prism && dist(other,enemy)<=3 && !(other.shieldUntil>t) &&
   (other.type!==regentType || behindRegent(other,enemy)))
   .sort((left,right)=>dist(left,enemy)-dist(right,enemy)).slice(0,3);
  if(!nearby.length && enemy.hp>0)sound.effect('snow');
  if(enemy.hp>0)loseEnemyHealth(enemy,4);
  for(const other of nearby){
   markEnemy(other);
   cueBurst('ice',enemy,.15,{tx:other.x,ty:other.y});
   if(other.avalancheAt===undefined || t+.15<other.avalancheAt){
    other.avalancheAt=t+.15;
    other.avalancheDamage=7;
   }
  }
 }
 if(has(moduleEffects.rewrite) && !a.rewriteUsed){
  a.rewriteUsed=true;
  if(enemy.hp>0 && !((enemy.type===regentType || isFinalCore(enemy)) && enemy.shieldUntil>t)){markEnemy(enemy);recordModuleUse(moduleEffects.rewrite);}
 }
 if(has(moduleEffects.aftermark) && !a.aftermarkUsed){
  a.aftermarkUsed=true;
  if(enemy.hp>0 && !(enemy.shieldUntil>t)){
   (enemy.aftermarks??=[]).push(t+.4);playLegend(moduleEffects.aftermark,enemy);
  }
 }
}
function splitArrow(origin,echo=false){
 playLegend(moduleEffects.split,origin);
 const wall=mirrorWallAt(t,wallArrowMargin);
 const targets=live().filter(e=>e!==origin && !e.prism && dist(origin,e)<=4 && (!wall || wallEntry(origin,outboundAim(e,origin),wall)===null))
  .sort((left,right)=>dist(origin,left)-dist(origin,right));
 if(origin.hp>0)targets.push(origin);
 for(let i=0;i<2 && targets.length;i++){
  const enemy=targets[i%targets.length];
  if(enemy.hp<=0)continue;
  const self=enemy===origin;
  const fromX=self?origin.x+(i?-.75:.75):origin.x, fromY=self?origin.y-.6:origin.y;
  recordArrowRay(fromX,fromY,enemy,'splitRay');
  damage(enemy,(self?5:3)*(echo ? .7 : 1),fromX,fromY,'split');
 }
}
function tetherProtected(enemy){
 return enemy.type===tetherType && enemy.hp>0 && enemy.spawn<=t && !a.tetherOpen &&
  es.some(e=>e!==enemy && e.type===tetherType && e.hp>0 && e.spawn<=t);
}
function resetTether(){
 delete a.tetherFirst;delete a.tetherStrike;delete a.tetherOpen;
 fx=fx.filter(effect=>effect.kind!=='tether');
}
// The first physical outbound contact is held until the other member is struck in this cast.
// Both shafts share the volley on a; splash, delayed damage and recalls cannot open the link.
function hitTether(enemy,amount,x,y,kind,arrow,primary){
 if(!arrow || arrow.state!=='out' || (kind!=='hit' && kind!=='boost'))return false;
 if(!a.tetherFirst){
  a.tetherFirst=enemy;
  a.tetherStrike={amount,x,y,boost:kind==='boost',secondary:arrow===twinArrow};
  if(bossRulesVersion>=27 && !primary)a.tetherStrike.incidental=true;
  fx.push({x:enemy.x,y:enemy.y-.35,kind:'tether',msg:'系链 1/2',end:t+.55});
  return false;
 }
 if(a.tetherFirst===enemy)return false;
 const first=a.tetherFirst,strike=a.tetherStrike,firstArrow=strike.secondary?twinArrow:a;
 resetTether();a.tetherOpen=true;
 damage(first,strike.amount,strike.x,strike.y,strike.boost?'boost':'hit',firstArrow,0,!strike.incidental);
 if(first.hp<=0 && has(moduleEffects.momentum))firstArrow.momentum=true;
 fx.push({x:(first.x+enemy.x)/2,y:(first.y+enemy.y)/2-.45,kind:'tether',msg:'破链',end:t+.55});
 return true;
}
function reflectsArrow(enemy){return enemy.type===reflectorType && !enemy.shieldDown;}
function reflectedEndpoint(guard,arrow){
 // The shield faces the pilot and sheds the shot over its rim. Even the last guard
 // leaves a return path that can cross its body from outside the starting hit circle.
 const angle=dist(guard,p)>.01?Math.atan2(guard.y-p.y,guard.x-p.x):arrow.heading;
 const reach=recallRadius()+1,dx=Math.cos(angle),dy=Math.sin(angle);
 return deckPoint(guard.x+reach*dx-.2*dy,guard.y+reach*dy+.2*dx);
}
function deflectArrow(guard,arrow){
 guard.shieldFlash=t+.23;
 arrow.deflectTo=reflectedEndpoint(guard,arrow);
 arrow.last=guard;arrow.visited.add(guard);arrow.goal=null;arrow.first=false;arrow.pierce=false;
 arrow.state='out';delete arrow.waitSince;delete arrow.chasing;
 arrow.bend=makeArrowBend(arrow,arrow.deflectTo);
 arrowImpact(guard,'echo',arrow);fx.push({x:guard.x,y:guard.y-.4,msg:'反射',end:t+.45});
}
function breakWard(enemy){
 if(armorTransfer(enemy) && enemy.ward)grantLegacyShield(enemy);
 enemy.ward=0;enemy.shieldFlash=t+.23;fx.push({x:enemy.x,y:enemy.y,msg:'装甲击碎',end:t+.6});shieldBreak(enemy);
}
// A lethal outbound hit cannot be detonated on recall. Give it a small, non-recursive
// burst on fresh targets, preserving marked enemies for the return stroke.
function burstFallenMark(enemy,kind){
 if(bossRulesVersion<11 || !has(3) || enemy.boss || enemy.part || enemy.prism ||
    (kind!=='hit' && kind!=='boost'))return;
 const nearby=live().filter(e=>!e.boss && !e.part && !e.prism && !e.pillar && !e.relayPost &&
   !(e.knot>t) && dist(enemy,e)<=1.8)
  .sort((left,right)=>dist(enemy,left)-dist(enemy,right)).slice(0,2);
 if(nearby.length)frequencyPulse(enemy,1.8,'#79ffdd');
 for(const target of nearby){
  loseEnemyHealth(target,1,'markSplash');
  arrowImpact(target,'echo');
 }
 if(bossRulesVersion>=13)passFallenSeal(enemy);
}
// Store damage in hundredths so repeated fractional hits reach exact kill and phase thresholds.
const roundDamage=value=>Math.round(value*100)/100;
function loseEnemyHealth(enemy,amount,kind,arrow=a,bonus=0,skills=null){
 if(enemy.rig?.transit)return;
 if(enemy.hp<=0 || inertRigPart(enemy) || enemy.prism || enemy.pillar || enemy.shieldUntil>t || tetherProtected(enemy))return;
 if(reflectsArrow(enemy) && kind!=='return')return;
 if(roomVersion && hasAffix(enemy,'加固') && enemy.ward){breakWard(enemy);return;}
 const bossTarget=enemy.boss || enemy.type===8;
 const scale=(enemy.tunedUntil>t?(bossTarget?3:1.5):1)*(m.sortie?sortieScale(enemy,kind,arrow):1);
 // Price just the added points against the same pre-hit hull and shield. Never
 // apply a second hit, consume an opening twice or add the credit to total HP loss.
 const close=kind==='return';
 const meter=bonus>0 && (close?m.closeBonus:m.refitBonus);
 // The flat close-return point keeps its original 1 / 1.5 contribution, independent of phase multipliers.
 const scaled=(points,flat)=>m.sortie && close && flat?(points-flat)*scale+flat*Math.min(scale,enemy.tunedUntil>t?1.5:1):points*scale;
 const preview=points=>{
  const through=enemy.boss?damageThroughHull(enemy,points,kind,arrow,true):points;
  return Math.max(0,through-(enemy.resonanceShield??0)-(enemy.supply?.hp??0));
 };
 const base=meter && preview((amount-bonus)*scale);
 const withoutSkills=skills && preview(scaled(skills.base,skills.flat));
 let adjusted=scaled(amount,bonus);
 if(enemy.boss)adjusted=damageThroughHull(enemy,adjusted,kind,arrow);
 if(enemy.supply){
  const blocked=Math.min(adjusted,enemy.supply.hp);
  enemy.supply.hp=roundDamage(enemy.supply.hp-blocked);adjusted-=blocked;
  if(!enemy.supply.hp){delete enemy.supply;shieldBreak(enemy);}
 }
 if(enemy.resonanceShield>0){
  const absorbed=Math.min(enemy.resonanceShield,adjusted);
  enemy.resonanceShield=roundDamage(enemy.resonanceShield-absorbed);adjusted-=absorbed;
  if(!enemy.resonanceShield)shieldBreak(enemy);
 }
 const firstHull=(enemy.type===carrierType || enemy.type===regentType || isFinalCore(enemy) || rotationActor(enemy)) && enemy.phase===1;
 const threshold=firstHull?enemy.maxHp/2:(isFinalCore(enemy) || (rotationActor(enemy) && sector===finaleSector)) && enemy.phase===2?enemy.maxHp*.3:0;
 const dealt=threshold?Math.min(adjusted,Math.max(0,enemy.hp-threshold)):adjusted;
 const remaining=roundDamage(enemy.hp-dealt);
 const lost=roundDamage(enemy.hp-Math.max(0,remaining));
 if(skills){
  const without=roundDamage(enemy.hp-Math.min(withoutSkills,Math.max(0,enemy.hp-threshold)));
  splitEvolutionDamage(skills.parts,roundDamage(without-Math.max(0,remaining)));
 }
 if(meter){
  const without=roundDamage(enemy.hp-Math.min(base,Math.max(0,enemy.hp-threshold)));
  const extra=roundDamage(without-Math.max(0,remaining));
  if(!close)meter.hits++;
  if(extra>0){
   meter.damage=roundDamage(meter.damage+extra);
   if(close){
    meter.hits++;
    if(remaining<=0 && without>0)meter.kills++;
   }else meter.first??=Number(t.toFixed(2));
  }
 }
 if(m.tactics && enemy.boss){
  const state=enemy.breach>t?'breach':'closed';
  m.tactics[state]=roundDamage(m.tactics[state]+enemy.hp-Math.max(0,remaining));
 }
 if(m.impact)m.impact.total=roundDamage(m.impact.total+enemy.hp-Math.max(0,remaining));
 if(m.damage5!==undefined && t<=5)m.damage5=roundDamage(m.damage5+Math.min(Math.max(0,enemy.hp),dealt));
 enemy.hp=remaining;
 if(bossRulesVersion>=24 && dealt>0)regionalDamage(enemy);
 if(m.sortie && dealt>0)sortieHit(enemy);
 enemy.flashUntil=t+2/60;
 if(threshold && enemy.hp<=threshold && !ramChargeCommitted(enemy,t,bossRulesVersion))enterBossPhase(enemy);
 if(m.sortie && enemy.boss && enemy.hp>0 && dealt>0)advanceBossStage();
 if(enemy.hp<=0){
  enemy.defeatedAt=t;
  if(enemy.boss && kind==='mechanism')battleVfx.counterKill=true;
  cueDefeat(enemy);
  if(m.sortie?.relic)relicDefeat(enemy);
  breakCoreLink(enemy);
  if(enemy.boss)enemy.finalHeading=Number.isFinite(arrow?.heading)?arrow.heading:Math.atan2(enemy.y-p.y,enemy.x-p.x);
  recordDefeatRun(enemy,archiveEnabled && !sparring?voyageStats:null);
  if(p.hp===1 && (enemy.boss || enemy.elite || (kind==='return' && arrow.deliberate)))spotlight('一线逆转',enemy);
  if(bossRulesVersion>=3 && isFinalCore(boss) && ((boss.phase===1 && enemy.relaySlot) || (boss.phase===2 && enemy.type===0))){
   if(!boss.sweepOffline)bossCue(boss,'扫射中线断电');
   boss.sweepOffline=true;
  }
  if(enemy.part && boss?.type===tugBoss){
   const message=enemy.part==='gun'?'左炮停工':'右巢停工';
   if(bossRulesVersion>=3)boss.breach=t+2;
   rewardBossMove(boss,message+(bossRulesVersion>=3?' · 舰桥外露':''));
  }
  arrowImpact(enemy,'shatter');
  burstFallenMark(enemy,kind);
  if(hasAffix(enemy,'共鸣') && !armorTransfer(enemy))grantLegacyShield(enemy);
  if(enemy.type===tetherType)navigationHint.textContent=encounterHint();
  if(enemy.type===jammerType){
   navigationHint.textContent=encounterHint();
   fx.push({x:enemy.x,y:enemy.y,msg:'干扰解除',end:t+.55});
  }
  if(enemy.type===catcherType){
   const held=arrowHeldBy(enemy);
   if(held)resumeFromGrip(held);
  }
  if(enemy.type===hiveType){
   for(const at of hatchPositions(enemy))spawn(0,at.x,at.y,at.delay,true);
  }
 }
 return lost;
}
function damage(e,d,x,y,kind='hit',arrow=null,bonus=0,primary=true){
 if(reflectsArrow(e) && kind!=='return'){arrowImpact(e,'echo',arrow??a);return;}
 if(e.prism || e.pillar){arrowImpact(e,'echo');return;}
 if(e.type===regentType && kind!=='return' && !behindRegent(e,{x,y})){
  e.shieldFlash=t+.23;arrowImpact({x:e.x,y:e.y+.67,type:regentType},'echo');return;
 }
 if(e.shieldUntil>t){arrowImpact(e,'echo');return}
 if(tetherProtected(e) && !hitTether(e,d,x,y,kind,arrow,primary)){arrowImpact(e,'echo',arrow??a);return}
 if(e.type===regentType && kind!=='split'){
  const returning=kind==='return',metric=returning?'coreReturns':'coreShots';
  d+=returning?5:2;m[metric]=(m[metric]??0)+1;
  if(bossRulesVersion>=3 && e.charge && e.action==='重炮'){
   e.charge=false;bossCue(e,'背核命中 · 重炮熄火');
  }
  arrowImpact({...regentCore(e),type:regentType},'detonate');
 }
 if(e.ward){breakWard(e);return}
 if(e.type===4&&Math.cos(Math.atan2(y-e.y,x-e.x)-e.angle)>.25){
  if(d>1)signalGuard(e);
  d--;
 }
 if(e.expose>t){d+=2;e.expose=0}
 if(e.breach>t)d+=1;
 const other=twinArrow && arrow && (arrow===a?twinArrow:a);
 const cross=other && has(moduleEffects.cross);
 const merge=other && kind==='return' && has(moduleEffects.merge);
 const paired=cross && other.crossPending?.has(e);
 const joined=merge && other.returnDamaged?.has(e) && !arrow.returnDamaged?.has(e);
 const before=e.hp;
 arrowImpact(e,kind,arrow??a);
 let parts,skillPoints=0;
 if(bossRulesVersion>=27 && m.sortie && primary && arrow && ['hit','boost','return'].includes(kind) && rewardHistory.evolutions?.length){
   if(bossRulesVersion>=29)parts=[];
   skillPoints=evolutionBonus(e,arrow,kind,parts);
   d+=skillPoints;
 }
 if(m.sortie && rewardHistory.fusion){
   if(rewardHistory.fusion==='boost' && (kind==='boost' || kind==='hit' && arrow?.first))d+=3;
   if(rewardHistory.fusion==='flux' && kind==='return' && arrow?.deliberate)d+=3;
 }
 const hit=Math.max(1,d),twinBonus=(paired?1:0)+(joined?3:0);
 let skills;
 if(parts?.length){
  // Reapply the one-point minimum and the flat return bonus without any evolutions.
  const base=Math.max(1,d-skillPoints);
  skills={parts,base:base+twinBonus,flat:bonus?base-Math.max(1,d-skillPoints-bonus):0};
 }
 loseEnemyHealth(e,hit+twinBonus,kind,arrow??a,bonus?hit-Math.max(1,d-bonus):0,skills);
 if(other && e.hp<before){
  if(cross){
   if(paired){
    other.crossPending.delete(e);m.crossHits=(m.crossHits??0)+1;recordModuleUse(moduleEffects.cross);
   }else (arrow.crossPending??=new Set()).add(e);
  }
  if(merge){
   (arrow.returnDamaged??=new Set()).add(e);
   if(joined){m.mergeHits=(m.mergeHits??0)+1;recordModuleUse(moduleEffects.merge);fx.push({x:e.x,y:e.y,msg:'合流 +3',end:t+.45});}
  }
 }
 if(e.hp>0){
  const heading=Math.atan2(e.y-y,e.x-x);
  if(!e.bay && [0,1,3,4].includes(e.type)){
   e.x=Math.max(.5,Math.min(15.5,e.x+.1*Math.cos(heading)));
   e.y=Math.max(.5,Math.min(9.5,e.y+.1*Math.sin(heading)));
  }else e.recoilAngle=heading;
 }
}
function volleyFirst(arrow){return arrow.first && (!twinArrow || !a.firstStrikeUsed);}
function strikeOutbound(enemy,primary,impactFrom,arrow=a){
 if(enemy.part)bossOutboundContact(enemy,arrow);
 const hop=voyageArrow==='静默'?1:(arrow.hops??0)+1;
 const boost=primary && arrow.power;
 const base=baseOutboundDamage()+(has(19)?2:0);
 const firstBonus=primary && volleyFirst(arrow) && arrow.resonant?2:0;
 const hullBonus=primary && enemy.type===carrierType && arrow.last?.bay?2:0;
 const pursuit=primary && !arrow.first && voyageArrow!=='静默' && has(moduleEffects.pursuit) && Math.hypot(enemy.x-arrow.fromX,enemy.y-arrow.fromY)>=3-1e-9;
 if(pursuit)recordModuleUse(moduleEffects.pursuit);
 const long=primary && hop>=5 && has(moduleEffects.longChain);
 if(long){
  recordModuleUse(moduleEffects.longChain,enemy);
  if(hop%5===0)cueBurst('chain',enemy,.39);
 }
 if(boost)cueBurst('boost',enemy,.29,{heading:arrow.heading??0});
 const third=primary && hop===3 && has(moduleEffects.thirdBeat);
 if(third)recordModuleUse(moduleEffects.thirdBeat);
 const forkBonus=primary && hop===3 && bossRulesVersion>=18 && activeRefit('fork') && !enemy.fireLock?.at;
 const amount=base*(boost?2:1)+firstBonus+hullBonus+Number(pursuit)-(hop>=5 && !long?1:0)+(long && hop%5===0?2:0)+(third?2:0)+Number(forkBonus);
 const origin=enemy.type===regentType && impactFrom;
 const hpBeforeHit=enemy.hp,wasAlive=hpBeforeHit>0;
 damage(enemy,Math.max(1,amount),origin?origin.x:arrow.fromX??p.x,origin?origin.y:arrow.fromY??p.y,boost?'boost':'hit',arrow,Number(forkBonus),primary);
 if(primary && enemy.hp<hpBeforeHit && m.rhythmUntil)rhythmHit(enemy);
 if(primary && enemy.hp<hpBeforeHit && m.finals?.rhythm)rhythmFinale(enemy);
 if(primary && enemy.hp<hpBeforeHit && arrow.chargedLine)silentFinale(arrow,enemy);
 if(wasAlive && enemy.hp<=0 && has(moduleEffects.momentum))arrow.momentum=true;
 arrow.energy=Math.min(maxEnergy,(arrow.energy??0)+1);
 if(primary){
  arrow.hops=hop;
  if(bossRulesVersion>=27 && m.sortie && enemy.hp<hpBeforeHit)evolutionOutbound(arrow,enemy,hop,boost);
  chainMilestone(arrow,enemy);
  if(bossRulesVersion>=13){
   if(enemy.hp<hpBeforeHit){
    forkVolley(enemy,hop);
    twinCross(enemy,arrow,false);
   }
  }else if(hop===3)refitBurst('fork',enemy);
  if(hop===5){
    recordCommission('leap');
    if(bossRulesVersion>=27)practiceRefit('fork');
    forkFinale(enemy);
  }else if(hop%5===0 && bossRulesVersion>=27 && awakened('fork'))forkFinale(enemy);
  if(!training)voyageStats.longest=Math.max(voyageStats.longest,hop);
  if(hop===12)earnAchievement('chain');
  sound.hop(hop,arrow.energy);
  if(boost)hitstopRemaining=Math.max(hitstopRemaining,.05);
 }
}
function hit(impactFrom=a,arrow=a){
 const e=arrow.goal;
 if(reflectsArrow(e)){deflectArrow(e,arrow);return;}
 if(e.pillar || e.relayPost){
  if(e.relayPost)arrowImpact(e,'echo',arrow);
  arrow.last=e;arrow.fromX=arrow.x;arrow.fromY=arrow.y;arrow.visited.add(e);seekNextTarget(arrow);return;
 }
 const open=!e.prism && !(isFinalCore(e) && e.shieldUntil>t) && (e.type!==regentType || (behindRegent(e,impactFrom) && !(e.shieldUntil>t)));
 if(open && !(e.shieldUntil>t) && (has(moduleEffects.wideTrack) || has(moduleEffects.starRecall))){
  (a.recallTargets??=new Set()).add(e);
 }
 const first=volleyFirst(arrow);
 const cut=open && first && has(6) && interruptTarget(e);
 const ring=has(moduleEffects.everring) && m.ringBeat===2;
 if(has(moduleEffects.everring))m.ringBeat=((m.ringBeat??0)+1)%3;
 const reserve=m.stealCharges>0 && !e.prism;
 if(reserve){m.stealCharges--;playLegend(moduleEffects.stealBeat,e);}
 const chainBoost=!!(arrow.power || a.storedCutBoost || reserve || (cut && has(moduleEffects.cutJump)));
 const boost=chainBoost || ring;
 if(has(0) && arrow.power && arrow.chain?.size===3)showModuleName(0);
 arrow.power=boost;a.storedCutBoost=false;
 if(open && !m.mainHit && !(e.shieldUntil>t)){m.mainHit=true;tuneEnemy(e);}
 strikeOutbound(e,true,impactFrom,arrow);
 if(twinArrow && open && first)a.firstStrikeUsed=true;
 if(open && first && has(moduleEffects.openingBeat)){
  arrow.energy=Math.min(maxEnergy,arrow.energy+1);recordModuleUse(moduleEffects.openingBeat);
 }
 if(open && first && has(moduleEffects.lateBeat) && e.hp>0 && !e.charge && !(e.shieldUntil>t))e.listenUntil=t+2;
 if(ring){arrow.energy=Math.min(maxEnergy,arrow.energy+2);m.lastRing=t;playLegend(moduleEffects.everring,e);}
 if(e===arrow.last && a.reboundUsed)recordModuleUse(moduleEffects.rebound,e);
 if(open && has(3) && !((e.type===regentType || isFinalCore(e)) && e.shieldUntil>t)){
  markEnemy(e,true);
  if(bossRulesVersion>=27 && boost && evolved('spark') && e.knot>t)m.sortie.spark=true;
  if(first && has(moduleEffects.sideMark) && !(e.shieldUntil>t)){
   const other=nearest(e,live().filter(enemy=>enemy!==e && !enemy.prism && !(enemy.shieldUntil>t) && dist(e,enemy)<=2 &&
    (enemy.type!==regentType || behindRegent(enemy,e))));
   if(other){markEnemy(other);recordModuleUse(moduleEffects.sideMark);}
  }
 }
 if(open && first && arrow.resonant && has(moduleEffects.harmony) && !(e.shieldUntil>t)){
  const nearby=nearest(e,markNeighbours(e,3));
  if(!has(3))markEnemy(e,false,5);
  if(nearby)markEnemy(nearby,false,5);
  recordModuleUse(moduleEffects.harmony);
 }
 if(cut && !(isFinalCore(cut) && cut.shieldUntil>t)){
  showModuleName(6);interruptCharge(cut,false,false,arrow);
 }
 else if(open && bossRulesVersion>=13)counterWave(e,false);
 if(open && first && arrow.resonant)ringBell(e);
 if(open && boost && has(moduleEffects.jumpMark))detonateMark(e,false,arrow);
 if(open && has(moduleEffects.split) && (boost || (first && (arrow.resonant || arrow.echo))))splitArrow(e,!boost && arrow.echo);
 arrow.pierce=boost&&e.hp<=0&&has(9);arrow.fromX=arrow.x;arrow.fromY=arrow.y;arrow.visited.add(e);
 if(boost)m.boosts++;
 // Everring counts all main hits. Its own pulse still counts towards three different targets.
 if(chainBoost)arrow.chain.clear();
 else if(has(0)){if(arrow.chain.has(e))arrow.chain.clear();arrow.chain.add(e)}
 arrow.power=(!twinArrow && !!a.storedCutBoost) || (!chainBoost&&arrow.chain.size===3);arrow.first=false;arrow.last=e;
 if(voyageArrow==='静默'){
  if(open && !(e.shieldUntil>t))arrow.piercedCount=(arrow.piercedCount??0)+1;
  if(bossRulesVersion>=9 && arrow.piercedCount)m.lineHits=Math.max(m.lineHits??0,arrow.piercedCount);
  arrow.goal=null;
 }
 if(!gripArrow(e,arrow) && voyageArrow!=='静默')seekNextTarget(arrow);
}
function hurtAt(attacker,attack,at,radius){
 hurt(attacker,attack,attacker.type,false,{x:at.x,y:at.y,radius});
}
function hurt(attacker,attack='接触',sourceType=attacker?.type,salvo=false,impact=null){
 if(training || t<inv)return;
 if(attack==='接触' && attacker && [0,1,4].includes(attacker.type))attacker.contactAt=t;
 if(m.sortie && !(attack==='定点反击' && attacker?.fireLock?.at) && blockSortieHit())return;
 m.hurt++;voyageStats.hurt++;sectorClean=false;
 breakDefeatRun();
 const loss=has(19)?2:1;
 if(attack==='接触' && p.hp>0 && m.sortie?.pressure){
  const row=m.sortie.pressure[wave-1];
  row.contacts++;row.damage+=Math.min(loss,p.hp);
 }
 if(salvo && p.hp>0 && m.core?.salvo){
  m.core.salvo.hits++;
  m.core.salvo.damage+=Math.min(loss,p.hp);
  m.core.salvo.fatal=p.hp<=loss;
 }
 sound.play('hurt');p.hp-=loss;p.hurtAt=t;
 if(m.sortie?.relic){
  relicHurt();
  if(salvo && m.core?.salvo && p.hp>0)m.core.salvo.fatal=false;
 }
 if(bossRulesVersion===25 && m.sortie && m.hurt===1 && rewardHistory.evolutions?.includes('armor'))reinforcePlate();
 inv=t+(silenceLevel>=9?.7:.85);
 if(p.hp<=0){
   m.fatalType=sourceType===rigPartType?boss?.type:sourceType;
   const source=labels[m.fatalType];
   m.fatalHit=source?source+' · '+attack:attack;
   battleVfx.fatal=impact?.radius?impact:impact?{angle:impact.angle}:attacker?{x:attacker.x,y:attacker.y}:null;
   m.dodgeTip=({接触:'横移与追兵拉开距离。',机身碰撞:'退到首领红圈外，沿侧面移动再发箭。',冲刺:'方向锁定后，横移离开冲刺路线。',冲锋:'哨车锁线后横移，让它撞向缓冲墩。',
      横扫:'首领蓄力时先退出近身范围。',合钳:'在钳臂闭合前移出钳口。',落钳:'黄圈变红后移出落点，留意下一钳。',配重落点:'锁定后离开落点，或提前回切吊扣。',重弹:'炮线变实后横移，引带缆蜂挡炮。',
     锁定轰击:'红圈锁定后横移，反击结束时收箭。',定点反击:'原地连发三次会被锁定，移出预警圈再连发。',回程重放:'看到紫色预告线时横移出线。',车组撞击:'先离开机车和供电车的轨道。'})[attack]??'横向移动，离开弹道。';
   if(bossRulesVersion>=24 && regionalUnit(sourceType))m.dodgeTip=regionalUnit(sourceType)[2];
   if(m.tactics && attack==='接触'){
     if(sourceType===6)m.dodgeTip='冲刺停下后机身仍会撞伤你。绕开落点红圈，再用回程追击。';
     if(n===reflectorRoom && sourceType===4)m.dodgeTip='先退到盾甲机红圈外，绕到橙色背弧再收箭。';
   }
 }
}

// Count one hostile action per simulation instant, even for a split volley.
function bossAttack(e){
 if(m.tactics && (e.boss || e.part) && m.attackAt!==t){m.attackAt=t;m.tactics.attacks++;}
}
function volley(e,count,spread,speed,centerGap=0){
 bossAttack(e);
 if(e.boss || e.part)cueBurst('jet',e,.3,{angle:e.angle,count,spread,centerGap});
 e.firedAt=t;
 speed*=silenceLevel>=13?1.2:silenceLevel>=2?1.1:1;
 if(!training && bossRulesVersion>=5 && !silenceLevel && sector===0 && encounter?.type==='battle' && encounter.layer<=3)speed*=.9;
 const sourceType=e.type===rigPartType?boss?.type:e.type;
 const attack=e.charge && ['点射','扇射','扫射','重炮','回声齐射'].includes(e.action)?e.action:'弹幕';
 for(let j=0;j<count;j++){
  const offset=j-(count-1)/2;
  if(Math.abs(offset)<centerGap)continue;
  shots.push({x:e.x,y:e.y,angle:e.angle+offset*spread,speed,sourceType,attack});m.fire++;
 }
}
function reinforcementPoint(e,i){
 if(flankCaller(e))return {x:i?14.6:1.4,y:4.4};
 const side=e.turn%2?1:-1;
 return safeArrival(bounded(e.x+side*(i?1.6:.5),1,15),Math.max(1,e.y-2.2));
}
function adds(e,count){
 for(let i=0;i<count;i++){
  const at=reinforcementPoint(e,i);
  spawn(0,at.x,at.y,.8+i*.15,true);
 }}
function reinforceCore(core) {
 if(core.phase===3)return;
 if (core.phase===2 || core.second) {
  const missing = 2 - es.filter(enemy=>enemy.type===0 && enemy.hp>0).length;
  if (missing > 0) adds(core,missing);
  return;
 }
 for (const member of coreRelays) {
  const slot = member[3];
  const occupied = es.some(enemy=>enemy.relaySlot===slot && enemy.hp>0);
  if (!occupied) spawnRoomEnemy(member);
 }
}
function attack(e){
 e.firedAt=t;
 if(innerAttack(e))return;
 if(e.boss && ['冲刺','横扫'].includes(e.action)){
  bossAttack(e);cueBurst('melee',e,.32,{angle:e.angle??0});
 }
 switch(e.action){
 case '回声齐射':volley(e,5,.3,4.5);break;
 case '点射':volley(e,1,0,5);break;
 case '冲刺':e.dash=t+.55;break;
 case '横扫':if(dist(e,p)<2.3)hurt(e,'横扫');break;
 case '引力场':for(let other of live())if(other!==e&&other.type<6&&dist(e,other)<5)pullEnemy(other,e,1.4);break;
 case '扇射':volley(e,e.type===carrierType && e.phase===2?7:5,.19,4);break;
 case '呼援':if(e.adds<2){adds(e,2);e.adds+=2}break;
 case '装配':
  if(e.type===carrierType){
   for(const member of carrierBees){
    if(!es.some(drone=>drone.hp>0 && drone.bay===member[3]))spawnRoomEnemy(member);
   }
   volley(e,e.phase===2?3:1,.18,3.5);
  }else if(e.adds<6){adds(e,2);e.adds+=2}
  break;
 case '扫射':{
  const unguarded=bossRulesVersion>=3 && isFinalCore(e) && e.phase<3 &&
   !es.some(f=>f.hp>0 && (e.phase===1?f.relaySlot:f.type===0));
  volley(e,9,.15,3.8,e.sweepOffline?3:unguarded?2:0);delete e.sweepOffline;break;
 }
 case '重炮':volley(e,3,.09,6.5);break;
 }
 e.charge=false
}
function enterBossPhase(e){
 cueBossPhase();
 delete e.relaySeal;
 e.phase++;e.shieldUntil=t+(e.type===regentType?wallShiftTime:1.5);e.charge=false;e.dash=0;e.next=e.shieldUntil;e.adds=0;shots=[];
 discoverEnemy(e);
 if(e.type===regentType || isFinalCore(e) || rotationActor(e))consumeMark(e);
 if(rotationActor(e)){changeRotationPhase(e);navigationHint.textContent=encounterHint();}
 delete e.aftermarks;
 delete e.rests;
 if(isFinalCore(e)){
  e.turn=0;e.immune=0;e.expose=0;e.tunedUntil=0;
  if(e.phase===2){e.x=coreStationX(mirror);e.y=3.2;}
  else{
   delete e.sweepOffline;
   for(const other of es)if(other!==e)other.hp=0;
   for(const id of [1,2]){
    const pos=pillarPosition(id,mirror),pillar=spawn(9,pos.x,pos.y,0,true);
    pillar.pillar=id;pillar.hp=pillar.maxHp=1;
   }
  }
 }
 if(bossRulesVersion<5)fx.push({x:e.x,y:e.y,msg:e.phase===3?(isFinalCore(e)?'全场断链':'第三阶段'):'第二阶段',end:e.shieldUntil});
}
function dashReach(e){return 9*.55*(roomVersion && hasAffix(e,'迅捷')?1.4:1);}
function dashEndpoint(e){
 const run=e.charge?dashReach(e):Math.max(0,e.dash-t)*9;
 return {x:bounded(e.x+Math.cos(e.angle)*run,.5,15.5),y:bounded(e.y+Math.sin(e.angle)*run,.5,9.5)};
}
function contactRadius(e){return e.type>=6?.85:e.elite?.8:.62;}
function enemyStep(e,dt){
 if(e.type===rigPartType)return;
 if(rotationActor(e)){stepRotationBoss(e,dt);return;}
 if(t<e.spawn+(e.crossfireLane!==undefined?1.25:.5))return;
 if(m.sortie && guardGate(e,dt))return;
 if(e.type===mirrorMachineType){stepMirrorMachine(e,dt);return;}
 if((e.region || e.guide) && stepRegional(e,dt))return;
 if(e.boss && e.phase===1 && e.hp<=e.maxHp/2)enterBossPhase(e);
 if(e.shieldUntil>t)return;
 if(bossRulesVersion>=11 && e.boss && e.type===6 && e.dash && t>=e.dash){
  if(!(p.hurtAt>=e.dash-.55)){
   e.breach=t+1;
   bossCue(e,'冲刺落空 · 破绽');
  }
  e.dash=0;
 }
 if(e.type===8 && !e.boss && e.hp<=30&&!e.second){e.second=true;e.x=e.x<9?12:4;e.y=3;e.charge=false;e.next=t+1;fx.push({...e,msg:'切换中继',end:t+1})}
 if(hasAffix(e,'召集') && t>=e.summonAt && canSummon(e)){
  adds(e,2);e.summonAt=t+8;
  if(m.tactics)m.tactics.calls++;
  if(!roomVersion)e.adds+=2;
 }
 if(m.coverFire)supportStep(e);
 if(e.charge && (e.action==='蓄能' || e.action==='协射')){
  if(t<e.until-.35)e.angle=Math.atan2(p.y-e.y,p.x-e.x);
  if(t>=e.until)attack(e);
  return;
 }
 if(e.type===9 || e.bay || e.type===hiveType || e.type===beaconType || e.type===catcherType || e.type===jammerType || e.type===tetherType || e.type===reflectorType)return;
 if(e.type===0&&holdRooms.has(n)&&t<e.spawn+2.2)return;
 const rushing=escortRush(e);
 const swarm=e.type===0 && bossRulesVersion>=24 && es.some(o=>o.hp>0 && o.elite==='蜂拥' && t>=o.spawn && t<o.spawn+4);
 const haste=hasAffix(e,'迅捷')?1.4:swarm?1.35:rushing && e.type!==2?1.3:1;
 const rooted=e.tunedUntil>t && !e.boss && e.type!==8;
 if(e.flanking || e.crossfireLane!==undefined){
  const exit=e.flanking?outerFlankExit(mirror):crossfireExit(e.crossfireLane,mirror);
  e.angle=Math.atan2(exit.y-e.y,exit.x-e.x);
  if(!rooted && move(e,exit,(e.flanking?3.8:2.4)*dt)){delete e.flanking;delete e.crossfireLane;}
 }else if(e.dash>t){
  const stride=9*(roomVersion?haste:1)*dt;
  if(!rooted){e.x=Math.min(15.5,Math.max(.5,e.x+Math.cos(e.angle)*stride));e.y=Math.min(9.5,Math.max(.5,e.y+Math.sin(e.angle)*stride))}
 }
 else if(e.snared>t)return;
 else if(e.type===0||e.type===1||e.type===4){
  const chase=(silenceLevel>=6?1.1:1)*(sector===relaySector && e.type!==0 ? .88 : 1);
  if(!rooted){
   if(n===2&&e.type===1&&e.x>8&&wave===1&&t<3.8){if(t>1.2)move(e,{x:7,y:6.5},2*chase*dt)}
   else move(e,p,[1.45,1.15,0,0,.8][e.type]*haste*chase*dt);
  }
  e.angle=Math.atan2(p.y-e.y,p.x-e.x)
 }else if(e.charge){
  if(e.huntPoint)e.angle=Math.atan2(e.huntPoint.y-e.y,e.huntPoint.x-e.x);
  else if(t<e.until-.35)e.angle=Math.atan2(p.y-e.y,p.x-e.x);
  if(t>=e.until)attack(e);
 }
 else if(t>=e.next-(rushing && e.type===2 && !e.turn ? .5 : 0)){
  const seq={2:['点射'],3:['冲刺'],5:['引力场'],6:['呼援','冲刺','横扫'],7:['装配','扇射'],8:e.second || e.phase>=2?['重炮','扫射','扫射']:['重炮','扫射'],[carrierType]:['装配','扇射'],[regentType]:e.phase===2?['扇射','重炮']:['点射','扇射']}[e.type];
  e.action=seq[e.turn++%seq.length];
  if(e.type===carrierType && !es.some(drone=>drone.bay && drone.hp>0))e.action='装配';
  if(silenceLevel>=8 && e.boss && e.turn%4===0)e.action='回声齐射';
  e.angle=Math.atan2(p.y-e.y,p.x-e.x);e.charge=true;e.until=t+enemyWindup(e);
  const cadence=e.type===carrierType?(e.phase===2?2.45:3):e.type===6?(e.phase===2?2.2:2.8):3.8;
  e.next=t+cadence/haste*(stationMarket() && encounter?.type==='elite' ? .85 : 1);
  e.interruptible=['呼援','点射','引力场','装配','重炮','回声齐射'].includes(e.action);
  if(m.tactics && e.boss && e.interruptible && !(e.immune>t))m.tactics.windows++;
  innerWindup(e);
  if(e.listenUntil>t && canInterrupt(e)){
   delete e.listenUntil;recordModuleUse(moduleEffects.lateBeat);interruptCharge(e,false);
  }else{
   if(e.boss)sound.effect('charge');
   else if(e.interruptible&&e.type>=6)sound.play('warn');
   if(e.type===8 && e.action==='重炮')reinforceCore(e);
  }
 }
 if(dist(p,e)<contactRadius(e))hurt(e,e.dash>t?'冲刺':'接触');
}
function movePilot(dt,speed,pilot=p){
 const x=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
 const y=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
 const norm=Math.hypot(x,y)||1;
 const dx=x/norm*speed*dt,dy=y/norm*speed*dt,wall=!doorway && mirrorWallAt(t,wallPilotMargin);
 if(wall)slideAlongWall(pilot,dx,dy,wall);
 else{pilot.x+=dx;pilot.y+=dy;}
 constrainPilot(pilot,x);
 return x!==0 || y!==0;
}
function constrainPilot(point,directionX=0){
 point.x=Math.max(.45,Math.min(15.55,point.x));
 point.y=Math.max(.45,Math.min(9.55,point.y));
 if(!doorway && n===carrierRoom)point.y=Math.max(carrierDeckEdge,point.y);
 if(!doorway && n===4 && (point.y<4 || point.y>6) && Math.abs(point.x-8)<.55){
  point.x=directionX>0?7.44:directionX<0?8.56:(point.x<8?7.44:8.56);
 }
}
function swapTargetVisible(){
 return phase==='play' && !training && voyageArrow==='标准' && has(moduleEffects.swap) && a.state==='wait';
}
function swapLandingClear(){
 const spot={x:a.x,y:a.y};
 constrainPilot(spot);
 const wall=mirrorWallAt(t,wallPilotMargin);
 if(wall)pushOutsideWall(spot,wall);
 return dist(spot,a)<1e-8;
}
function swapWithArrow(){
 if(!swapTargetVisible() || (m.swapReady??0)>t+1e-9 || !swapLandingClear())return;
 const x=p.x,y=p.y;
 p.x=a.x;p.y=a.y;a.x=x;a.y=y;
 // The teleport has no flight segment. The next jump starts from the pilot's old position.
 delete a.deflectTo;
 a.fromX=x;a.fromY=y;a.newTrace=true;
 seekNextTarget(a);
 inv=Math.max(inv,t+swapProtection);
 m.swapReady=t+swapCooldown;m.swaps=(m.swaps??0)+1;recordModuleUse(moduleEffects.swap);
 fx.push({x:p.x,y:p.y,msg:'换位',end:t+.4});sound.play('swap');
 writeVoyage();
}
function launchSpeed(arrow,record=true){
 const quickdraw=volleyFirst(arrow) && has(moduleEffects.quickdraw) && arrow.goal && interruptTarget(arrow.goal);
 if(record && quickdraw && !arrow.quickdrawUsed){arrow.quickdrawUsed=true;recordModuleUse(moduleEffects.quickdraw);}
 return (outboundPowered(arrow)?20:10)*arrowProfile().speedScale*(1+.2*level(13))*(arrow.resonant?1.3:1)*(quickdraw?1.4:1);
}
function stepStraightArrow(arrow,dt,wall){
 const from={x:arrow.x,y:arrow.y};
 const piercing=voyageArrow==='静默';
 const arrived=flyArrow(arrow.plateEnd??arrow.silentEnd,launchSpeed(arrow)*dt,dt,wall,arrow);
 const contacts=[];
 for(const enemy of live()){
  if((enemy.prism && (piercing || !enemy.relayPost)) || (piercing?arrow.visited.has(enemy):enemy===arrow.last))continue;
  const target=enemy.type===regentType?outboundAim(enemy,from):enemy;
  const entry=returnEntryTime(target,from.x,from.y,arrow.x-from.x,arrow.y-from.y,enemy.boss ? .55 : .38);
  if(entry!==null)contacts.push({enemy,entry});
 }
 for(const {enemy,entry} of contacts.sort((a,b)=>a.entry-b.entry)){
  if(enemy.hp<=0)continue;
  if(!piercing){
   arrow.x=from.x+(arrow.x-from.x)*entry;arrow.y=from.y+(arrow.y-from.y)*entry;
   delete arrow.plateEnd;arrow.heading=Math.atan2(arrow.y-from.y,arrow.x-from.x);
   arrow.goal=enemy;hit(from,arrow);return;
  }
  arrow.goal=enemy;hit(from,arrow);
  if(arrow.deflectTo)return;
  if(arrow.state==='held'){
   arrow.x=from.x+(arrow.x-from.x)*entry;arrow.y=from.y+(arrow.y-from.y)*entry;
   return;
  }
 }
 if(arrived){
  delete arrow.plateEnd;arrow.goal=null;
  if(piercing){arrow.state='wait';arrow.waitSince=t;}
  else seekNextTarget(arrow);
 }
}
function stepArrow(arrow,dt,wall){
 if(silenceLevel>=12 && arrow.state==='wait'){
  arrow.waitSince??=t;
  if(t-arrow.waitSince>=2-1e-9)recall(false,arrow);
 }
 if(arrow.state==='wait' && roomTerrain.length)arrow.x=deckPoint(arrow.x+ventVelocity()*dt,arrow.y).x;
 if(arrow.state==='held'){
  if(t<arrow.heldUntil-1e-9)return;
  resumeFromGrip(arrow);
 }
 if(arrow.state==='hand'){arrow.x=p.x;arrow.y=p.y;}
 else if(arrow.state==='back'){
  const travel=recallSpeed(arrow)*dt,oldX=arrow.x,oldY=arrow.y;
  const home=wall?stepMirrorRecall(arrow,p,wall,travel,(x,y)=>{
   arrow.heading=Math.atan2(arrow.y-y,arrow.x-x);recordArrowWake(x,y,dt,false,arrow);hitReturningEnemies(x,y,arrow);
  }):flyArrow(p,travel,dt,null,arrow);
  if(!wall)hitReturningEnemies(oldX,oldY,arrow);
  if(home)catchArrow(arrow);
 }else if(arrow.deflectTo){
  if(arrow.state==='out' && flyArrow(arrow.deflectTo,12*arrowProfile().speedScale*dt,dt,null,arrow)){
   arrow.state='wait';arrow.waitSince=t;
  }
  if(arrow.state==='wait' && has(20))recall(false,arrow);
 }else if(arrow.silentEnd || arrow.plateEnd){
  if(arrow.state==='out')stepStraightArrow(arrow,dt,wall);
  if(arrow.state==='wait' && has(20))recall(false,arrow);
 }else{
  if(wall)pushOutsideWall(arrow,wall);
  if(!arrow.goal||arrow.goal.hp<=0||arrow.goal.rig?.transit)seekNextTarget(arrow);
  if(arrow.goal){
   const from={x:arrow.x,y:arrow.y},aim=outboundAim(arrow.goal,arrow);
   const speed=launchSpeed(arrow);
   const arrived=flyArrow(aim,speed*(arrow.chasing?1.3:1)*dt,dt,wall,arrow);
   if(arrow.goal && !arrow.plateEnd && arrow.pierce){
    const victim=live().find(e=>e!==arrow.goal && e!==arrow.last && !e.prism && dist(arrow,e)<.5 && (!wall || wallEntry(arrow,e,wall)===null));
    if(victim){
     if(reflectsArrow(victim)){deflectArrow(victim,arrow);return;}
     strikeOutbound(victim,false,from,arrow);arrow.pierce=false;
     if(gripArrow(victim,arrow))return;
    }
   }
   if(arrived)hit(from,arrow)
  }else arrow.state='wait'
  // 失真 · 速返: the arrow cannot hover, so an empty search sends it straight home.
  if(arrow.state==='wait'&&has(20))recall(false,arrow);
 }
}
function tick(dt){
 // Hitstop holds the battlefield still. The player's 150 ms input window keeps running.
 if(a.echoRemaining!==undefined){
  a.echoRemaining-=dt;
  if(a.echoRemaining < -1e-9)delete a.echoRemaining;
  else a.echoRemaining=Math.max(0,a.echoRemaining);
 }
 if(a.catchRemaining!==undefined){
  a.catchRemaining-=dt;
  if(a.catchRemaining < -1e-9){delete a.catchRemaining;catchStreak=0;}
  else a.catchRemaining=Math.max(0,a.catchRemaining);
 }
 if(hitstopRemaining>0){
  const stopped=Math.min(hitstopRemaining,dt);
  hitstopRemaining-=stopped;dt-=stopped;
  if(dt<1e-9)return;
 }
 dt=precisionTime(dt);
 t+=dt;
 if(bossRulesVersion>=18 && m.trace && m.trace.until<=t){
  delete m.trace;
  delete a.laidTrace;
  if(twinArrow)delete twinArrow.laidTrace;
  for(const enemy of es)delete enemy.traceHit;
 }
 if(boss?.hp>0 && crossesTime(t,dt,hullWearStart(boss)))bossCue(boss,'装甲松动 · 持续进攻');
 for(const enemy of es){
  if(archiveEnabled && !training && enemy.hp>0 && enemy.spawn<=t && !recordedEnemies.has(enemy)){
   discoverEnemy(enemy);recordedEnemies.add(enemy);
  }
  if(enemy.relaySeal && enemy.knot<=t)delete enemy.relaySeal;
  if(enemy.listenUntil<=t)delete enemy.listenUntil;
  while(enemy.rests?.[0]<=t){
   enemy.rests.shift();
   if(!enemy.rests.length)delete enemy.rests;
   if(enemy.hp>0 && !(enemy.shieldUntil>t)){
    m.restExpired=(m.restExpired??0)+1;loseEnemyHealth(enemy,4);arrowImpact(enemy,'detonate');
   }
  }
  if(enemy.avalancheAt<=t){
   const blastDamage=enemy.avalancheDamage??4; // In-flight blasts from older v2 saves.
   delete enemy.avalancheAt;delete enemy.avalancheDamage;
   if(enemy.hp>0 && enemy.knot>t && !(enemy.shieldUntil>t)){
    sound.effect('snow');
    loseEnemyHealth(enemy,blastDamage+consumeMark(enemy));arrowImpact(enemy,'avalanche');
   }
  }
  while(enemy.aftermarks?.[0]<=t){
   enemy.aftermarks.shift();
   if(!enemy.aftermarks.length)delete enemy.aftermarks;
   if(enemy.hp>0 && !(enemy.shieldUntil>t)){
    const amount=enemy.knot>t?8+consumeMark(enemy):5;
    loseEnemyHealth(enemy,amount);arrowImpact(enemy,'aftermark');
   }
  }
 }
 movePilot(dt,4*(1+.12*level(16))*relicSpeed()*(bossRulesVersion>=27 && m.sortie?evolutionSpeed():1));
 if(m.sortie && sector===relaySector)driftRelay(dt);
 if(training?.step===3)p.y=Math.max(5.5,p.y);
 if(roomTerrain.length){driftOnDeck(p,dt);constrainPilot(p);}
 if(m.rearReachedAt===null && behindRegent(boss,p))m.rearReachedAt=t;
const wall=mirrorWallAt(t,wallArrowMargin);
const enemyWall=wall && mirrorWallAt(t,wallEnemyMargin);
 if(!training)for(const e of live(false,true)){
 const traceStart=bossRulesVersion>=18 && m.trace && {x:e.x,y:e.y};
 if(roomTerrain.length && !e.relayPost)driftOnDeck(e,dt);
 const footX=e.x,footY=e.y;
 const moveTime=m.sortie?.relic?.sand>t && looseUnit(e)?dt*.4:dt;
 if(enemyWall && e.type<6){
  const start={x:e.x,y:e.y};
  enemyStep(e,moveTime);slideAlongWall(start,e.x-start.x,e.y-start.y,enemyWall);
  e.x=start.x;e.y=start.y;
 }else enemyStep(e,moveTime);
 if(traceStart && (e.x!==traceStart.x || e.y!==traceStart.y))crossTrace(e,traceStart);
 if((e.type===0 || e.type===1 || e.type===4) && (e.x!==footX || e.y!==footY)){
  e.stride=((e.stride??0)+Math.hypot(e.x-footX,e.y-footY)/.92)%1;e.steppedAt=t;
 }
}
 if(m.sortie?.relic && p.hp>0)tickRelics();
 if(bossRulesVersion>=24)stepRegionalHazards();
 if(m.sortie && p.hp>0 && !(boss && boss.hp<=0))stepSortie();
 if(boss?.fireLock)updateFireLock(boss);
 let reflectedHits=0;
 shots=shots.filter(b=>{
 const shotTime=m.sortie?.relic?.sand>t && !b.reflected?dt*.4:dt;
  if(b.prismTurn && dist(b,b.prismTurn)<=b.speed*shotTime+.001){
  b.x=b.prismTurn.x;b.y=b.prismTurn.y;b.angle=b.prismTurn.angle;delete b.prismTurn;
 }
 const speed=deckPlan?.zone===2 && !b.reflected && insideCover(b)?b.speed*.65:b.speed;
 const next={x:b.x+(Math.cos(b.angle)*speed+ventVelocity())*shotTime,y:b.y+Math.sin(b.angle)*speed*shotTime};
 if(wall && wallEntry(b,next,wall)!==null)return false;
 if(m.trace && refitAbsorbs(b,next))return false;
  if(b.reflected && boss?.hp>0 && segmentDistance(boss,b,next)<.48){reflectedHits++;return false;}
  b.x=next.x;b.y=next.y;
  const distance=dist(b,p);
  if(!b.reflected && distance<.42){
   if(deckBlocks(b))return !!b.reflected;
   if(training?.step===3){training.wasHit=true;p.hurtAt=t;}
   else hurt(null,b.attack??'弹幕',b.sourceType,b.salvo,b);
   return false;
  }
  if(bossRulesVersion>=8)grazeShot(b,distance);
  return b.x>0&&b.x<16&&b.y>0&&b.y<10;
});
 // Wait for the projectile filter to finish so it cannot reinsert cleared bullets.
 if(bossRulesVersion>=26 && m.sortie && p.hurtAt===t && m.hurt===1 && rewardHistory.evolutions?.includes('armor')){
  clearNearbyShots(p,3,undefined,true);
  if(bossRulesVersion>=27){m.sortie.armorUntil=t+1.6;perkCue('armor',p);}
  else fx.push({x:p.x,y:p.y-.6,msg:'保险回路 · 清弹',end:t+.55});
 }
 if(reflectedHits)loseEnemyHealth(boss,(bossRulesVersion>=3?.2:2)*reflectedHits,'reflected');

if(arrowsHome()){
 a.x=p.x;a.y=p.y;
 if(twinArrow){twinArrow.x=p.x;twinArrow.y=p.y;}
 if(keys.has(' '))launch();
}else{
 stepArrow(a,dt,wall);
 if(twinArrow)stepArrow(twinArrow,dt,wall);
 if(twinArrow && bossRulesVersion>=13)twinThread();
}
fx=fx.filter(f=>f.end>t);
trimBattleVfx(t);
if(training){tickTraining();return;}
if(m.recallWindows)sampleFlightWindows();
if(m.residue && p.hp>0)tickResidue();
if(m.finals?.trace?.echo && p.hp>0)tickTraceFinale();
if(bossRulesVersion>=27 && m.sortie?.echoes?.length && p.hp>0)tickEvolutions();
let remaining=es.filter(e=>e.hp>0 && !e.relayPost).length;
if(p.hp<=0 || (boss && boss.hp<=0) || (sparring?.rush && rushFailure()))finish();
else if(!remaining && bossRulesVersion>=24 && es.some(e=>e.region?.blast!==undefined))return;
else if(m.sortie && sortieObjectiveDone())finish();
else if(reserveReady(remaining))deployWaveReserve();
else if(wave<battleWaveCount(n,encounter.formation,currentNode()) && remaining<=(n===1 && !m.sortie?1:0))sendWave();
else if(!remaining)finish()
}
function line(x,y,X,Y,color,w=.035){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
function draw(effectTime=t) {
 if(!p || phase==='menu')return;
 if(interlude && interlude.mode!=='opening'){drawVoyageEnding();return;}
 if(doorway){
  paintDoorway();
  if(phase==='hub')updateHallGuide();
 }else paintCombat(effectTime);
 const lesson=m?.lessonUntil;
 if(lesson && (lesson<=t || !preferences.hints)){delete m.lessonUntil;navigationHint.textContent=encounterHint();}
 navigationHint.hidden=!!training || !(phase==='hub' || (phase==='play' && (t<4.2 || lesson>t) && navigationHint.textContent));
 updateBattleHud();
}
function cancelCastInput(){
 // Pausing or losing touch capture must preserve the linked volley for the saved battle.
 if(!training && !a?.tetherFirst && !a?.tetherOpen)recall(false);
}
function input(k,on,eventTime,manual=true){
 // A press between two display frames belongs to its own simulation step.
 if((k===' ' || (k==='e' && on)) && phase==='play' && eventTime>prev)advanceScene(eventTime);
 if(k==='e'){if(on)swapWithArrow();return;}
 if(on){
  if(phase!=='play' && phase!=='hub')return;
  if(k===' ' && phase==='hub'){useNearbyDoor();return;}
  if(keys.has(k))return;
  keys.add(k);if(k===' ')pressCast();
 }else{
  keys.delete(k);
  if(k===' '){if(manual)recall();else cancelCastInput();}
 }
}
function clearControlInputs(){keys.clear();controlHolds.clear();}
// A held action ends when its last physical input releases it.
function controlInput(key,on,source,time,manual=true){
 if(on && phase==='play' && interlude?.mode==='opening')skipInterlude();
 if(manual && (phase==='play' || phase==='hub') && runTiming.pending===null){
  const now=performance.now();
  runTiming.pending=Number.isFinite(time) && time>0 && time<=now && now-time<5000?time:now;
 }
 if(key==='e'){input(key,on,time,manual);return;}
 const held=controlHolds.get(key);
 if(on){
  if(held){held.add(source);return;}
  controlHolds.set(key,new Set([source]));
 }else if(held){
  if(!held.delete(source) || held.size)return;
  controlHolds.delete(key);
 }else if(source!=='keyboard')return;
 input(key,on,time,manual);
}
onkeydown=e=>{
 const k=e.key.toLowerCase();
 if(interlude && phase==='end' && !e.repeat && (k==='escape' || k===' ' || k==='enter')){
   e.preventDefault();skipInterlude();return;
 }
 if((phase!=='play' && phase!=='hub') || ![' ','e','w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
 if(k==='e' && (!has(moduleEffects.swap) || phase!=='play' || e.ctrlKey || e.metaKey || e.altKey))return;
 if(k===' ' && e.target.closest?.('button:not([data-k])'))return;
 e.preventDefault();
 if(!e.repeat)controlInput(k,true,'keyboard',e.timeStamp);
};
onkeyup=e=>{
 const k=e.key.toLowerCase();
 if(k===' ' && !keys.has(k) && (a?.tetherFirst || a?.tetherOpen || a?.state==='held' || twinArrow?.state==='held'))return;
 controlInput(k,false,'keyboard',e.timeStamp);
};
onblur=()=>{
 accountForegroundTime(performance.now());
 sound.stopEffects();
 clearControlInputs();cancelCastInput();
 if(phase==='play' || phase==='hub'){
  phase='paused';writeVoyage();showPause();
 }
};
function showPause(){
 phase='paused';
 sound.stopEffects();
 sound.stopMusic();
 panel(training?'训练已暂停。':sparring?'首领挑战已暂停。退出练习后可继续原航次。':'任务已暂停。'+saveIssue,[
  [training?'继续训练':'继续游戏',()=>{activateScene();draw();}],
  ...(!training && !doorway && n>=0 && encounter?[['战场情报',showBattleGuide,{controls:'battle-guide'}]]:[]),
  ['查看战报',()=>setBookOpen(true),{controls:'logbook'}],
  ...(!training?[['本局配装',showLoadout,{controls:'loadout'}]]:[]),
  ['设置',()=>openOptions(true),{controls:'menu-options'}],
  training?[trainingSkip.textContent,leaveTraining]:[tourMode?'结束体验':sparring?.rush?'结束连战':sparring?'结束练习':dailyMode?'保存并返回'+challengeName:comparisonMode?'保存并返回对照设置':'保存并返回主菜单',()=>leaveVoyage()]
 ]);
 draw();
 if(document.hasFocus())instruments.panel.querySelector('button').focus({preventScroll:true});
}
for(const b of document.querySelectorAll('[data-k]')){
  b.onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();b.setPointerCapture(e.pointerId);controlInput(b.dataset.k,true,e.pointerId,e.timeStamp);
  };
  b.onpointerup=e=>controlInput(b.dataset.k,false,e.pointerId,e.timeStamp);
  b.onpointercancel=b.onlostpointercapture=e=>controlInput(b.dataset.k,false,e.pointerId,e.timeStamp,false);
}
$('#pause').onclick=()=>{if(phase==='paused'){activateScene();draw();}else onblur();};
// Input can advance the scene between animation frames. Charge each interval once,
// including visible decision time, independently of the simulation catch-up limit.
let foregroundAt=null;
function resetForegroundClock(now=performance.now()){
 foregroundAt=document.hidden?null:now;
}
function accountForegroundTime(now){
 if(document.hidden){foregroundAt=null;return;}
 const from=foregroundAt??now;
 foregroundAt=Math.max(from,now);
 if(now<=from || bossRulesVersion<25 || training || sparring || revealed || interlude)return;
 if(phase==='play' || phase==='hub' && doorway?.kind!=='base' || phase==='end' && pendingReward)
  voyageStats.activeSeconds=(voyageStats.activeSeconds??0)+(now-from)/1000;
}
document.addEventListener('visibilitychange',()=>resetForegroundClock());
window.addEventListener('pageshow',()=>resetForegroundClock());
function advanceScene(now){
 accountForegroundTime(now);
 const dt=Math.max(0, Math.min(.25,(now-prev)/1000));prev=Math.max(prev,now);
 if(interlude && phase!=='paused'){
  advanceInterlude(dt);
  return dt;
 }
 if(phase==='play' || phase==='hub'){
  const scene=phase;
  frameRemainder+=dt;
  const steps=Math.floor(frameRemainder/simulationStep + 1e-9);
  frameRemainder=Math.max(0,frameRemainder-steps*simulationStep);
  for(let i=0;i<steps&&phase===scene;i++){
   if(scene==='hub')tickHall(simulationStep);else tick(simulationStep);
  }
  if(!training && !sparring && phase===scene && t>=nextAutosave)writeVoyage();
 }
 return dt;
}
function updateSceneMusic(){
 const fight=phase==='play',menu=phase==='menu',preview=menu && musicPreview;
 const paused=phase==='paused' || (menu && ((typeof fromPause!=='undefined' && fromPause) || musicPreviewPaused));
 const override=menu?(preview || 'menu'):(phase==='end' || phase==='settling')?resultMusic:'';
 const status=sound.updateMusic(!paused,fight,fight && Math.max(a?.hops??0,twinArrow?.hops??0)>=4 && !arrowsHome(),
  fight && inSilenceField(p),fight && isFinalCore(boss) && boss.phase===3,training?0:sector,fight && encounter?.type==='boss',
  fight && boss?.phase>=2,fight && p.hp<=2,override,!!preview);
 if(preview && (status==='ended' || status==='failed')){
  soundtrack.select('');
  if(status==='failed')$('#options-status').textContent='原声加载失败，已恢复场景配乐。';
 }
 if(menu && preview && musicPreview)soundtrack.tick();
}
function frame(now){
 const scene=phase,dt=advanceScene(now);
 updateSceneMusic();
 if(scene==='play' || scene==='hub'){
  draw();
  if(scene==='play' && phase==='play' && !interlude)captureReplayFrame();
 }
 else if(interlude && phase!=='paused')drawVoyageEnding();
 else if(phase==='end' && endEffectTime<wakeLifetime){
  const slowed=Math.min(dt,clearTimeLeft);
  endEffectTime+=dt-.75*slowed;
  if(clearTimeLeft>0){
   clearTimeLeft-=slowed;
   if(clearTimeLeft<1e-9){clearTimeLeft=0;showReward();}
  }
  draw(t+endEffectTime);
 }
 sampleFlightFrame(now,(phase==='play' || phase==='hub') && !document.hidden,performance.now());
 requestAnimationFrame(frame)
}
phase='menu';requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{
 accountForegroundTime(performance.now());
 foregroundAt=null;
 if(phase!=='menu')writeVoyage();
 if(trialMode==='random')flushTrialUpload(true);
});
if (arenaElement) {
 const resizeObserver=new ResizeObserver(()=>{
  if (resizeArcadeSurface()) {
   if(doorway)positionRoomDoors();
   draw(phase==='end'?t+endEffectTime:t);
  }
 });
 resizeObserver.observe(playCanvas);
 resizeObserver.observe(battleHudElement);
}

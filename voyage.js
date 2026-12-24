// One voyage: the base, then a hidden sector chart. Each finished chamber opens up to three
// doors; only the door plaques tell the player what lies behind them.
let sector=0, chart=null, nodeId=null, route=[], crystals=0, echoCharges=0, exitsEcho=false;
// The existing run-level rules snapshot also keeps early battles stable after an update.
const currentBossRules=29;
let bossRoster=null,bossRulesVersion=0;
let completedRoutes=[],voyageId,dockLayout=2,coreLayout=2,roomVersion=0,voyageTunings=[];
let voyageArrow='标准',voyageForm=0,standardExclusives=true,voyagePoolVersion=currentPoolVersion;
const expandedGrowth=()=>archiveEnabled && bossRulesVersion>=5;
const launchPoolVersion=()=>dailyMode?dailyPoolVersion:trialMode==='recall'?2:
  !expandedGrowth()?5:bossRulesVersion>=28?currentPoolVersion:bossRulesVersion>=26?7:6;
let runEchoes=0, revealed=false, encounter=null, bossPhase=0;
function newRewardHistory(expanded=false){
  return {screens:0,seenLegendary:false,prepClaimed:false,activated:[],...(expanded?{version:1,seen:[],banished:[]}:{})};
}
let rewardHistory=newRewardHistory();
const metaKey=progressPrefix+'meta.1';
// Each tier stores its own permanent ID. The original two IDs still mean rank one.
const mirrorPerks={
  hull:{name:'加固舱服',effect:rank=>'体力上限 +'+rank,tiers:[[40],[180,2]]},
  crystal:{name:'备用晶匣',effect:rank=>'初始晶币 +'+rank,tiers:[[30],[90,0],[180,2]]},
  redraw:{name:'调频券',effect:rank=>'前 '+rank+' 区各免费重抽一次',tiers:[[75,0],[165,1],[290,3]]},
  discount:{name:'商会信标',effect:rank=>'前 '+rank+' 区首件原价模块各减 1 晶币',tiers:[[90,1],[180,2],[320,3]]}
};
const tierId=(key,rank)=>rank===1?key:key+rank;
function mirrorLevel(key,ids=voyageMirror){
  let rank=0;
  while(rank<mirrorPerks[key].tiers.length && ids.includes(tierId(key,rank+1)))rank++;
  return rank;
}
function validMirror(ids){
  return Array.isArray(ids) && new Set(ids).size===ids.length &&
    Object.keys(mirrorPerks).reduce((sum,key)=>sum+mirrorLevel(key,ids),0)===ids.length;
}
function mirrorAvailable(key){
  return expandedGrowth() && voyageOrder(bossRulesVersion).indexOf(sector)<mirrorLevel(key) && rewardHistory[key+'At']!==sector;
}
function sectorGate(required){
  return required===undefined || archiveFacts.has('sector/'+required)?'':'先通关'+sectorPlans[required].name;
}
let voyageMirror=[];
let threatVersion=0;
const silentArrowKey=progressPrefix+'core-victory.1',catchKey=progressPrefix+'perfect-catches.1';
let coreVictory=false,voyagePerfect=0;
function newVoyageStats(partial=false){return {partial,fights:0,hurt:0,longest:0,perfect:0,returns:0,unlocks:[],uses:{}};}
let voyageStats=newVoyageStats();
function validMoment(row){
  return !!row && Number.isInteger(row.zone) && row.zone>=0 && row.zone<=relaySector &&
    (row.fight===undefined || Number.isSafeInteger(row.fight) && row.fight>0) &&
    Number.isInteger(row.layer) && row.layer>=1 && row.layer<=25 &&
    typeof row.name==='string' && row.name.length>0 && row.name.length<=60 &&
    typeof row.boss==='boolean' && typeof row.won==='boolean' &&
    ['back','catches','fast','clean','cuts','hurt','seconds'].every(key=>Number.isSafeInteger(row[key]) && row[key]>=0 && row[key]<=1e9);
}
function recordMoment(won){
  const isBoss=encounter.type==='boss';
  const row={fight:voyageStats.fights,zone:sector,layer:encounter.layer,name:isBoss?bossTitle(n):activeRoomTitle(),boss:isBoss,won,
    back:m.back,catches:m.catches??0,fast:m.series?.best??0,clean:m.series?.longest??0,
    cuts:m.breaks,hurt:m.hurt,seconds:Math.round(t)};
  if(!validMoment(row))return;
  const previous=voyageStats.moment;
  const rank=r=>[+r.won,+r.boss,+(r.hurt===0),r.fast,r.clean,r.cuts,r.back,r.catches];
  if(previous){
    const before=rank(previous),after=rank(row);
    const i=after.findIndex((v,j)=>v!==before[j]);
    if(i<0 || after[i]<before[i])return;
  }
  voyageStats.moment=row;
}
function momentTitle(row){
  return planFor(row.zone).name+' · L'+row.layer+' · '+row.name;
}
function momentFacts(row,results){
  const result=results?.find(r=>r.fight===row.fight);
  const victory=result && result.reason!=='敌军全灭'?(row.hurt?'':'无伤 · ')+outcomeText(result):row.hurt?'清场':'无伤清场';
  const facts=[row.won?victory:'战斗中断',row.seconds+' 秒'];
  if(row.fast>=3)facts.push(row.fast+' 连杀');
  if(row.clean>=3)facts.push('连续无伤击破 '+row.clean);
  if(row.cuts)facts.push('打断 '+row.cuts);
  if(row.back)facts.push('回程命中 '+row.back);
  if(row.catches)facts.push('完美接箭 '+row.catches);
  return facts.join(' · ');
}
function validVoyageStats(stats){
  return stats && typeof stats.partial==='boolean' &&
    validReturnStats(stats) && validCareerStats(stats) &&
    (stats.battleResults===undefined || (Array.isArray(stats.battleResults) && stats.battleResults.length<=stats.fights &&
      stats.battleResults.every((row,i,rows)=>row && Number.isSafeInteger(row.fight) && row.fight>(rows[i-1]?.fight??0) &&
        row.fight<=stats.fights && typeof row.room==='string' && row.room.length>0 && row.room.length<=80 &&
        typeof row.won==='boolean' && validBattleOutcome(row,row.won)))) &&
    (stats.evolutionStats===undefined || validEvolutionStats(stats.evolutionStats)) &&
    (stats.activeSeconds===undefined || Number.isFinite(stats.activeSeconds) && stats.activeSeconds>=0) &&
    validFinales(stats.finals,stats) &&
    (stats.moment===undefined || (stats.fights>0 && validMoment(stats.moment))) &&
    (stats.refitBonus===undefined || (stats.fights>0 && validRefitBonus(stats.refitBonus))) &&
    ['rareSeen','guided'].every(k=>stats[k]===undefined || typeof stats[k]==='boolean') &&
    ['refitTriggers','refitBlocks','refitMarks','refitDamage'].every(k=>stats[k]===undefined ||
      (Number.isFinite(stats[k]) && stats[k]>=0 && stats[k]<=1e9 && (k==='refitDamage' || Number.isInteger(stats[k])))) &&
    (stats.avenged===undefined || careerRooms.includes(stats.avenged)) &&
    (stats.uses===undefined || (stats.uses && typeof stats.uses==='object' && !Array.isArray(stats.uses) &&
      Object.entries(stats.uses).every(([id,count])=>String(Number(id))===id && Object.values(moduleEffects).includes(Number(id)) &&
        Number.isSafeInteger(count) && count>0))) &&
    (stats.returns===undefined || (Number.isSafeInteger(stats.returns) && stats.returns>=0)) &&
    (stats.unlocks===undefined || (Array.isArray(stats.unlocks) && stats.unlocks.length<=64 &&
      stats.unlocks.every(label=>typeof label==='string' && label.length<=64))) &&
    [stats.fights,stats.hurt,stats.longest,stats.perfect].every(n=>Number.isSafeInteger(n) && n>=0);
}
function voyageGrade(stats,won){
  if(stats.partial)return null;
  if(!won)return 'C';
  if(stats.hurt===0)return 'S';
  return stats.hurt<=stats.fights?'A':'B';
}
function voyageStatsText(stats,grade){
  return (stats.partial?'续航后统计 · ':'')+(grade?'评级 '+grade+' · ':'')+'受击 '+stats.hurt+' 次 · 最长连跳 '+stats.longest+
    ' 跳 · 完美接箭 '+stats.perfect+' 次'+(stats.returns===undefined?'':' · 回程命中 '+stats.returns+' 次');
}
function currentReportSummary(){
  const inFight=!doorway && (phase==='play' || phase==='paused');
  const seconds=Math.round(elapsed+(inFight?t:0));
  const stats=inFight && voyageStats.returns!==undefined?{...voyageStats,returns:voyageStats.returns+(m?.back??0)}:voyageStats;
  return '战斗 '+seconds+' 秒 · '+voyageStatsText(stats,revealed?voyageGrade(voyageStats,health>0):null);
}
function catchProgress(){
  try{
    const saved=JSON.parse(localStorage.getItem(catchKey));
    if(Number.isInteger(saved?.total) && saved.total>=0 && saved.total<=100 && saved.runs && typeof saved.runs==='object')return saved;
  }catch{}
  return {total:0,runs:{}};
}
function registerPerfectCatch(){
  if(training)return;
  if(m.sortie && bossRulesVersion>=27){practiceRefit('rhythm');evolutionCatch();}
  else if(m.sortie && rewardHistory.evolutions?.includes('tempo'))clearNearbyShots(p,2);
  voyageStats.perfect++;
  if(bossRulesVersion>=9)m.catches=(m.catches??0)+1;
  if(tourMode || dailyMode || comparisonMode || sparring || voyagePerfect>=100)return;
  const id=voyageId,count=++voyagePerfect;
  withEchoLock(()=>{
    const progress=catchProgress(),previous=progress.runs[id]??0;
    if(progress.total>=100 || count<=previous)return;
    progress.total=Math.min(100,progress.total+count-previous);
    if(progress.total===100)progress.runs={};else progress.runs[id]=count;
    try{
      localStorage.setItem(catchKey,JSON.stringify(progress));
      if(progress.total===100 && voyageId===id && archiveEnabled)noteUnlock('共振箭已解锁');
    }catch{}
  });
}
function knowsSilentArrow(){return coreVictory ||= savedVictory(silentArrowKey);}
function readMeta(){
  try{
    const saved=JSON.parse(localStorage.getItem(metaKey));
    if(Number.isSafeInteger(saved?.echoes) && saved.echoes>=0 && validTunings(saved.unlocked??[])){
      const journal=Array.isArray(saved.journal)?saved.journal.slice(0,12).filter(validJournalEntry):[];
      const claimed=[...Object.keys(achievements),...commissionIds,...careerPrizes.map(p=>p.id)].filter(id=>Array.isArray(saved.claimed) && saved.claimed.includes(id));
      if(Array.isArray(saved.claimed))for(const id of new Set(saved.claimed))if(dutyPrize(id))claimed.push(id);
      const styles=voyageStyles.filter(s=>(Array.isArray(saved.styles) && saved.styles.includes(s.name)) ||
        archiveFacts.has('style/'+s.name)).map(s=>s.name);
      const rival=validRival(saved.rival)?{room:saved.rival.room,phase:saved.rival.phase}:null;
      const bestRuns=bestTable(saved.bestRuns,journal);
      const career=readCareer(saved.career,journal);
      return {echoes:saved.echoes,lastPaid:saved.lastPaid??null,unlocked:saved.unlocked??[],mirror:validMirror(saved.mirror)?saved.mirror:[],styles,journal,claimed,rival,bestRuns,career};
    }
  }catch{}
  return null;
}
const meta=readMeta()??{echoes:0,lastPaid:null,unlocked:[],mirror:[],styles:[],journal:[],claimed:[],rival:null,career:emptyCareer()};
const outfit=readOutfit();
// These milestones have independent keys so wallet writes or another tab cannot undo a victory.
const heavyArrowKey=progressPrefix+'carrier-victory.1',twinArrowKey=progressPrefix+'outer-victory.1';
let carrierVictory=false,outerVictory=false;
function savedVictory(key){try{return localStorage.getItem(key)==='1';}catch{return false;}}
function saveVictory(key){try{localStorage.setItem(key,'1');}catch{}}
function knowsHeavyArrow(){return carrierVictory ||= savedVictory(heavyArrowKey);}
function knowsTwinArrow(){return outerVictory ||= savedVictory(twinArrowKey) || knowsHeavyArrow();}
function rememberCarrierVictory(){
  const first=!knowsHeavyArrow();carrierVictory=true;saveVictory(heavyArrowKey);return first;
}
function rememberOuterVictory(){
  const first=!knowsTwinArrow();outerVictory=true;saveVictory(twinArrowKey);return first;
}
const loreLines=[
  '日志：静默来临前，外环的每一扇门开启时都会先响一声哨。',
  '日志：领航员的红围巾，是用退役的信号旗改的。',
  '日志：核心第一次安静下来时，没有人觉得那是坏事。',
  '日志：鸣镝本是战场上的号令，后来成了回家的路标。'
];
const nodeDecks={event:['observation',-1],shop:['drydock',1],repair:['drydock',-1],prep:['reactor',1]};
const combatKinds=new Set(['battle','elite','challenge','boss']);

const currentNode=()=>chart && nodeId!==null?chart.nodes[nodeId]:null;
function voyageChart(index){return generateChart(seed,index,dockLayout,coreLayout,roomVersion,silenceLevel,bossRoster,bossRulesVersion);}
function activeRoomTitle(){return roomTitle(n,currentNode());}
function gainCrystals(amount){
  crystals+=amount;
  if(amount>0){sound.play('coin');showLootNotice('晶币 +'+amount,'#93ebff');}
}
function spendCrystals(amount,kind,moduleId){
  if(!amount)return;
  crystals-=amount;
  if(trialDraft)recordTrialPurchase(kind,amount,moduleId);
}
function heal(amount){
  const before=health;
  setHealth(Math.min(capacity(),health+amount));
  if(health>before)showLootNotice('体力 +'+(health-before),'#87ffcd');
}
function sentinelRecovery(){return bossRulesVersion>=29?3:1;}

function startVoyage(comparison,difficulty=0,rotateBosses=true,bossRules=currentBossRules,openingArrow='标准',ruleBuild=trialBuild){
  clearLinkNotice();
  roomVersion=trialMode==='recall' || comparisonMode || comparison?0:1;
  bossRoster=roomVersion && rotateBosses?drawBossRoster(seed):null;
  bossRulesVersion=bossRoster && !dailyMode?bossRules:0;
  silenceLevel=roomVersion && validSilence(difficulty)?Math.min(difficulty,unlockedSilence()):0;sectorClean=true;
  sector=0;dockLayout=2;coreLayout=2;chart=voyageChart(sector);nodeId=null;route=[];completedRoutes=[];
  voyageId=newLocalId();
  rewardHistory=newRewardHistory(roomVersion===1);voyageTunings=[];voyageArrow='标准';voyageForm=0;standardExclusives=true;voyagePoolVersion=launchPoolVersion();
  if(voyagePoolVersion===8)rewardHistory.relics=newRelicKit();
  if(openingArrow==='静默' && archiveEnabled && roomVersion && knowsSilentArrow())voyageArrow=openingArrow;
  if(weeklyMode){
    const profile=weeklyProfile(seed);
    voyageArrow=profile.arrow;owned=[profile.module];
  }
  trialDraft=sparring?null:loadTrialDraft();
  if(trialMode==='random' && trialDraft){trialDraft.startedAt=Date.now();trialDraft.launchedAt=null;trialDraft.build=ruleBuild;}
  voyageMirror=[];
  voyagePerfect=0;
  voyageStats=newVoyageStats();
  if(seed===guidedSeed && bossRulesVersion>=9 && !sparring)voyageStats.guided=true;
  guidedSeed=null;
  threatVersion=trialMode==='recall'?0:1;
  crystals=0;echoCharges=0;exitsEcho=false;runEchoes=0;revealed=false;encounter=null;bossPhase=0;
  if(sparring)enterPracticeRoom();
  else if(comparison)enterComparisonRoom(comparison);
  else enterBase();
}
function enterBase(saved){
  n=-1;nodeId=null;resetSceneState();encounter=null;
  p=saved?saved.pilot:{x:8,y:7.6,hp:health};a={...p,state:'hand'};
  if(expandedGrowth()){
    Object.assign(meta,readMeta()??meta);
    recoverJournalArchive(meta.journal);
  }
  // Keep the launch door prominent on the first visit. All facilities remain reachable.
  const first=expandedGrowth() && !meta.journal.length && !meta.echoes && !meta.mirror.length && !meta.unlocked.length && !archiveFacts.has('sector/0');
  facilityToggle.setAttribute('aria-expanded',String(!first));
  const prompt=dailyMode?challengeName+' · '+dailyDate(seed)+'　穿过舱门出航。':
    first?'点「出航」进入第一舱。每次过关后，再选择下一扇门。':'每次过关后，选择下一扇门继续航程。';
  openDoorway({kind:'base',prompt},[launchSpec()],saved);
}
function launchSpec(){
  return {key:'launch',kind:'launch',badge:'出航',title:'星区 '+(sector+1)+' · '+planFor(sector).name,
    status:(chart.steps-1)+' 舱 + 首领',hint:'每完成一舱，才会看到下一步能选的舱门。'};
}
const baseFacilities={tuning:showTuning,smith:showSmith,mirror:showMirror,wardrobe:showWardrobe};
const facilityToggle=document.getElementById('facility-toggle');
facilityToggle.onclick=()=>{
  if(phase!=='hub' || doorway?.kind!=='base' || hall.entering || dailyMode)return;
  facilityToggle.setAttribute('aria-expanded','true');updateBattleHud();
  instruments['tuning-open'].focus({preventScroll:true});
};
for(const [facility,show] of Object.entries(baseFacilities)){
  instruments[facility+'-open'].onclick=()=>{
    if(dailyMode || phase!=='hub' || doorway?.kind!=='base' || hall.entering)return;
    if(expandedGrowth())discover('facility/'+facility);
    clearControlInputs();resetHallDoors();writeVoyage();
    phase=facility;show();draw();instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  };
}
function closeBaseFacility(){
  if(!Object.hasOwn(baseFacilities,phase))return;
  const button=instruments[phase+'-open'];
  activateScene();draw();button.focus({preventScroll:true});
}
function showSmith(){
  const catches=catchProgress().total,archived=launchPoolVersion()<5?'固定试玩使用原箭型':'';
  const requirement={双生:knowsTwinArrow()?'':'击破外环首领解锁',重鸣:knowsHeavyArrow()?'':'击破船坞首领解锁',
    共振:archived || (catches>=100?'':'完美接箭 '+catches+'/100'),静默:archived || (knowsSilentArrow()?'':'击破终局首领解锁')};
  const actions=Object.entries(arrowTypes).map(([type,arrow])=>{
    const equipped=voyageArrow===type,locked=requirement[type];
    const progress=archiveEnabled && roomVersion && !locked?'　'+masteryLabel(type):'';
    return [type+'箭 · '+(equipped?'已装备':locked||'装备')+'　'+arrow.description+progress,()=>{
      voyageArrow=type;voyageForm=0;updateRoomHud();writeVoyage();closeBaseFacility();
    },{disabled:equipped || locked}];
  });
  if(archiveEnabled && roomVersion)actions.push(['选择形态 · '+arrowProfile().name,showArrowForms]);
  actions.push(['返回中转舱',closeBaseFacility]);
  panel('箭匠 · 本次出航装备'+equippedArrowName(),actions);
}
function showTuning(message=''){
  const hadFocus=instruments.panel.contains(document.activeElement);
  Object.assign(meta,readMeta()??meta);
  const actions=tuningIds.filter(id=>(expandedGrowth() || !advancedTunings[id]) && inPoolVersion(id,voyagePoolVersion)).map(id=>{
    const card=moduleCatalog[id],gate=advancedTunings[id],cost=gate?.cost??tuningPrice[card.quality],unlocked=meta.unlocked.includes(id);
    const requirement=sectorGate(gate?.sector);
    const detail=unlocked?'已解锁':(requirement || (meta.echoes<cost?'余额不足':'解锁'))+' · '+cost+' 残响';
    return [card.name,()=>withEchoLock(()=>{
      if(phase!=='tuning')return;
      const wallet=readMeta();
      if(!wallet || wallet.unlocked.includes(id) || wallet.echoes<cost || sectorGate(gate?.sector)){showTuning();return;}
      const next={...wallet,echoes:wallet.echoes-cost,unlocked:[...wallet.unlocked,id]};
      try{localStorage.setItem(metaKey,JSON.stringify(next));}
      catch{showTuning('本机未能保存解锁。');return;}
      Object.assign(meta,next);sound.play(card.quality==='legendary'?'legend':'coin');showTuning('已解锁「'+card.name+'」。');draw();
    }),{card,disabled:unlocked || !!requirement || meta.echoes<cost,detail}];
  });
  actions.push(['返回中转舱',closeBaseFacility]);
  panel('调音台 · 可用残响 '+meta.echoes+'　'+(message||'解锁后，持有所需频段即可在航次中抽取。'),actions);
  if(hadFocus)instruments.panel.querySelector('button:enabled').focus({preventScroll:true});
}
function showMirror(message=''){
  Object.assign(meta,readMeta()??meta);
  const actions=[];
  for(const [key,perk] of Object.entries(mirrorPerks)){
    const limit=expandedGrowth()?perk.tiers.length:Number(key==='hull' || key==='crystal');
    if(!limit)continue;
    const rank=Math.min(limit,mirrorLevel(key,meta.mirror)),full=rank===limit;
    const [cost,required]=perk.tiers[rank]??[],gate=sectorGate(required);
    const price=full?'已满级':(gate?gate+' · ':'')+cost+' 残响';
    const label=perk.name+' '+rank+'/'+limit+'　'+(full?'':'下一级 · ')+perk.effect(full?rank:rank+1)+'　'+price;
    actions.push([label,()=>withEchoLock(()=>{
      if(phase!=='mirror')return;
      const wallet=readMeta();
      if(!wallet || full || mirrorLevel(key,wallet.mirror)!==rank || wallet.echoes<cost || sectorGate(required)){showMirror();return;}
      const next={...wallet,mirror:[...wallet.mirror,tierId(key,rank+1)],echoes:wallet.echoes-cost};
      try{localStorage.setItem(metaKey,JSON.stringify(next));}catch{showMirror('本机未能保存升级。');return;}
      Object.assign(meta,next);sound.play('coin');showMirror(perk.name+'已升至 '+(rank+1)+' 级。');draw();
    }),{disabled:full || !!gate || meta.echoes<cost}]);
  }
  if(stationMarket()){
    const payout=commissionValue(pendingCommissions(meta));
    actions.push(['领航委托　'+(payout?'可领取 '+payout+' 残响':bossRulesVersion>=8?dutySummary():'频段专精与静默首通奖励'),()=>showCommissions()]);
  }
  if(archiveEnabled && roomVersion)actions.push(['静默等级 · '+silenceLevel+'　选择本航次的难度',showSilenceSettings]);
  actions.push(['返回中转舱',closeBaseFacility]);
  panel('镜舱 · 可用残响 '+meta.echoes+'　'+(message||'永久升级，出航时生效。'),actions);
  instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
}
function showWardrobe(message='',focus=0){
  Object.assign(meta,readMeta()??meta);
  const labels={scarf:'围巾',trail:'主箭拖尾',voice:'哨音'};
  const actions=Object.keys(outfitOptions).map((key,index)=>[labels[key]+' · '+outfit[key]+'　切换',()=>{
    const options=availableOutfits(key,meta.styles);
    const latest=readOutfit(outfit);
    latest[key]=options[(options.indexOf(outfit[key])+1)%options.length];
    Object.assign(outfit,latest);
    let saved=true;
    try{localStorage.setItem(outfitKey,JSON.stringify(outfit));}catch{saved=false;}
    if(key==='voice')sound.hop(1,2);
    showWardrobe(saved?'':'本次外观仅在此页生效。',index);draw();
  }]);
  if(archiveEnabled && roomVersion){
    recoverJournalArchive(meta.journal);
    addLiveryActions(actions);
    for(const style of voyageStyles){
      const progress=styleProgress(style),owned=meta.styles.includes(style.name);
      const state=owned?'已兑换':progress<style.steps?style.goal+' '+progress+'/'+style.steps+' · '+style.cost+' 残响':
        (meta.echoes<style.cost?'余额不足 · ':'兑换 · ')+style.cost+' 残响';
      actions.push([style.name+' · '+labels[style.slot]+'　'+state,()=>withEchoLock(()=>{
        if(phase!=='wardrobe')return;
        const wallet=readMeta();
        if(!wallet || wallet.styles.includes(style.name) || styleProgress(style)<style.steps || wallet.echoes<style.cost){showWardrobe();return;}
        const next={...wallet,echoes:wallet.echoes-style.cost,styles:[...wallet.styles,style.name]};
        try{localStorage.setItem(metaKey,JSON.stringify(next));}catch{showWardrobe('本机未能保存兑换。');return;}
        Object.assign(meta,next);discover('style/'+style.name);sound.play('coin');
        showWardrobe(style.name+'已加入'+labels[style.slot]+'，可在上方切换。',Object.keys(labels).indexOf(style.slot));
      }),{disabled:owned || progress<style.steps || meta.echoes<style.cost}]);
    }
  }
  actions.push(['返回中转舱',closeBaseFacility]);
  const paired=Object.values(dutyStyles).some(([name])=>name===outfit.trail);
  panel('衣柜 · 可用残响 '+meta.echoes+'　'+(message||(paired?outfit.trail+'拖尾及击破已装备。':'镜舱领航委托可解锁拖尾与击破套装。')),actions);
  if(archiveEnabled && roomVersion)decorateLivery();
  instruments.panel.querySelectorAll('button')[focus]?.focus({preventScroll:true});
}
function canTradeDistortion(pool,build,arrow){
  return pool.some(card=>card.kind==='distortion' && canTakeModule(card,build,arrow));
}
function tradeUnavailable(node){
  if(node.title!=='失真交易')return '';
  if(health<=2)return '体力不足';
  return canTradeDistortion(voyagePool(),owned,voyageArrow)?'':'失真模块已取尽';
}
function shopForecast(node){
  const {stock}=shopArrival(node,true);
  const prices=stock.filter(item=>eligible(item.id)).map(item=>shopPrice(item.price,{kind:'shop'}));
  if(showcaseCard()!==null)prices.push(shopPrice(showcasePrice(),{kind:'shop'}));
  if(!prices.length)return {status:'暂无可购模块',hint:'仅提供商店服务。'};
  const low=Math.min(...prices),short=Math.max(0,low-crystals);
  const deal=node.layer===2?'特价':saleAt(node)?'特卖':'模块';
  return {status:deal+' '+low+' 起 · '+(short?'差 '+short+' 晶币':'可购买'),
    hint:'持有 '+crystals+' 晶币，最低价 '+low+' 晶币。'+(short?'当前买不起模块。':'可购买模块。')};
}
function exitSpec(target,echo,forecast){
  if(target.scrambled)return {key:target.id,kind:'noise',badge:'杂波',title:'信号干扰',status:'舱型未知',hint:'门牌信号被遮蔽，穿过舱门后揭晓。'};
  const kind=nodeKinds[target.type];
  const threat=threatFor(target,seed,sector,threatVersion);
  let status=doorDetails(target),hint=doorHint(target);
  const rival=target.type==='boss' && rivalAt(target.room);
  if(rival){
    status='复仇目标 · 残响 +5';
    hint='上次倒在第 '+rival.phase+' 阶段。'+bossHint(rival.room,rival.phase);
  }
  const blocked=tradeUnavailable(target);
  if(blocked){
    status=blocked+' · 改领补给';
    hint='无法交易，可改取 3 晶币或回复 2 体力。';
  }
  if(target.type==='battle')status+=' · +2 晶币';
  if(target.type==='elite' && target.room!==sentinelRoom){
    const carrier=elitePreview(target,seed,sector,bossRulesVersion);
    status=(target.affix?(carrier || displayAffix(target.affix))+' · ':'')+'稀有 · +'+(target.layer<4?5:4)+' 晶币';
    if(carrier)hint=carrier+' · '+eliteAdvice(target.affix,bossRulesVersion);
    if(target.overload){
      status+=' · 残响 +'+(10+overloadEchoes);
      const tactic=overloadHint(target.affix,target.overload);
      hint=(tactic?carrier+' · '+tactic:hint+eliteAdvice(target.overload,bossRulesVersion))+'清场额外获得 '+overloadEchoes+' 残响。';
    }
    if(carrier && target.terrain!==undefined)hint+=sectorTerrains[sector][target.terrain].slice(0,2).join(' · ');
    if(stationMarket())hint='本舱蓄力攻击间隔缩短 15%。'+hint;
    if(bossRulesVersion>=8)hint+='本舱奖励首次重抽免费。';
  }
  if(bossRulesVersion>=8 && !rewardHistory.contract){
    if(target.title==='藏宝舱')hint+='也可在废弃实验室付 1 体力，下战过关领 6 晶币。';
    if(target.title==='隐藏航线')hint+='神秘商人可预付 3 晶币，下战过关领 7 晶币。';
  }
  if(target.type==='challenge')status+=' · +3 晶币';
  if(target.type==='repair'){
    const restore=Math.min(capacity()-health,silenceLevel>=5?2:3);
    const upgrade=upgradeChoices().length>0;
    status=restore>0?'回复 '+restore+' 体力'+(upgrade?' / 强化':''):upgrade?'满血 · 可强化模块':'满血 · 无可强化模块';
    if(bossRulesVersion>=22 && upgrade && !restore)status='满血 · 可免费强化';
    hint=status+'。'+(upgrade?'可选一个基础属性提升一级。':'');
  }else if(target.type==='shop' && bossRulesVersion>=22){
    ({status,hint}=shopForecast(target));
  }else if(target.type==='shop'){
    const pool=moduleOptions(voyagePool(),owned,voyageArrow).filter(card=>card.quality!=='legendary');
    let price='修理包 4';
    if(pool.length){
      if(target.layer===2)price='特价 '+discountShopPrice;
      else{
        const common=pool.some(card=>card.quality==='common');
        const costs=pool.filter(card=>!common || card.quality==='common').map(card=>shopPrice(marketPrice(regularShopPrice(card))));
        const low=Math.min(...costs),high=Math.max(...costs);
        price=(common?'普通模块 ':'稀有模块 ')+low+(low===high?'':'–'+high);
      }
    }
    status='持有 '+crystals+' 晶币 · '+price;
    if(pool.length && saleAt(target))status+=' · 首件特卖 −2';
    hint=price+' 晶币，可用 '+crystals+' 晶币。'+(showcaseCard()!==null?'传说专柜 '+shopPrice(showcasePrice())+' 晶币。':'');
  }
  if(threat)status+=' · '+threatLabel(threat)+(threat==='限时'?' '+fightLimit(false)+' 秒':'')+' ↑';
  if(threat)hint=threatLabel(threat)+' · '+threatAdvice(threat)+' 达标后模块升档。';
  const cover=target.type==='event'?null:deckForNode(seed,sector,target,bossRulesVersion);
  if(cover)hint+=cover.name+' · '+cover.hint;
  if(target.type==='prep' && stationMarket())hint='可花 '+servicePrice({kind:'prep'},'forged')+' 晶币任选一项基础属性升一级，再免费回复、重调或强化。';
  if(target.type==='prep' && stationMarket() && bossRulesVersion>=23 && (sector===2 || sector===relaySector))hint+='另可花 4 晶币购买修理包。';
  const lesson=bandOpening(target);
  if(lesson){
    status=lesson.name+' · +2 晶币';
    hint=lesson.hint+(cover?cover.name+' · '+cover.hint:'');
  }
  if(target.formation>=regionalStart)hint=regionalAdvice(target,sector)+(target.affix?eliteAdvice(target.affix,bossRulesVersion):'');
  if(relicKit()){
    if(relicRoom(target)){
      status='遗物二选一 · '+(target.type==='elite'?'精英':'战斗');
      hint='过关获得遗物，自动生效。'+(target.type==='elite'?eliteAdvice(target.affix,bossRulesVersion):'')+(cover?cover.hint:'');
    }else if(target.type==='repair'){
      status='维修 / 领取遗物';hint='回复体力或领取一件遗物。';
    }else if(target.type==='prep'){
      hint=(freePrepUpgrade()?'回复、重调或整备，模块最多增加一级。':'可回复、重调或付费精炼。')+(sector===finaleSector?'可选购遗物。':'');
    }else if(target.type==='shop')hint+=' 可选购遗物，购买模块和精炼共享一次机会。';
  }
  if(target.resupply)hint='过关回复 1 体力。'+hint;
  if(bossRulesVersion>=25 && combatKinds.has(target.type)){
    const mission=sortieMission(seed,sector,target);
    if(target.type!=='boss')status=mission+' · '+status;
    hint=missionTip(mission,sector)+hint;
  }
  // 回声探路: the plaque also lists the doors waiting behind this one.
  if(forecast==='merge')status+=' · 后续汇合';
  else if(forecast==='same')status+=' · 同类出口';
  else if(echo && target.exits.length){
    const next=target.exits.map(id=>chart.nodes[id]);
    if(bossRulesVersion>=22){
      status+=' · 门后 '+next.map(node=>forecastName(chart,node)).join('/');
      hint+=' 门后可选 '+next.map(node=>forecastName(chart,node,true)).join('、')+'。';
    }else status+=' · 门后 '+next.map(node=>node.scrambled?'？':nodeKinds[node.type].short).join('/');
  }
  if(preferences.hints && onRarePath(target))hint='稀有航线 · 此路可达特殊门。'+hint;
  return {key:target.id,kind:target.type,band:target.band,threat,badge:target.overload?'超载精英':kind.label,title:nodeTitle(target),status,hint};
}
function openDoorway(state,specs,saved){
  doorway=state;
  recordTrialDoors(specs);
  setDoorway(specs);
  if(state.kind==='base')prepareRoomDeck(-1);
  const nextChart=state.kind==='warp'?voyageChart(nextSector()):chart;
  for(const door of specs){
    const target=nextChart.nodes[typeof door.key==='number'?door.key:nextChart.start];
    if(target)loadDeck((combatKinds.has(target.type)?deckForRoom(target.room):nodeDecks[target.type]??['observation'])[0]);
  }
  updateRoomHud();activateScene();resizeArcadeSurface();positionRoomDoors();
  if(saved){
    t=saved.time;pilotFacingLeft=saved.facingLeft;
    hall.target=findDoor(saved.hall.target);hall.entering=findDoor(saved.hall.entering);
    hall.entryTime=saved.hall.entryTime;
  }
  renderRouteMap();draw();if(!saved)writeVoyage();
}
// Forecast only information the player is allowed to see. The full text and the
// short door line encode the same choices, even when several lead to battles.
function forecastName(map,node,full=false){
  if(node.scrambled)return '？';
  if(node.type==='battle'){
    const band=bands[node.band]?.name??'',threat=threatFor(node,seed,map.sector,threatVersion);
    return full?'战斗'+(band?' · '+band+'倾向':'')+(threat?' · '+threatLabel(threat):''):
      '战·'+band.slice(0,1)+(doorThreats[threat]?.icon??'');
  }
  if(node.overload)return full?'超载精英':'超';
  const kind=nodeKinds[node.type];
  return full?kind?.label:kind?.short;
}
// Describe which extra information made a paid fork distinguishable.
function forecastDetail(map,node){
  const routes=node.exits.map(id=>map.nodes[id]).filter(d=>!d.scrambled && d.exits.some(i=>!map.nodes[i].scrambled));
  const distinct=label=>new Set(routes.map(d=>d.exits.map(i=>{
    const next=map.nodes[i];
    return next.scrambled?'？':label(next);
  }).sort().join('/'))).size>1;
  if(routes.length!==node.exits.length || distinct(d=>d.overload?'超':d.type))return 'route';
  return distinct(d=>d.type==='battle'?d.type+d.band:d.type)?'band':'threat';
}
function forecastKind(map,node){
  // Both visible finale doors already identify the same boss. Never spend a beacon here.
  if(map.guardian!==undefined || node.exits.length<2)return null;
  const doors=node.exits.map(id=>map.nodes[id]);
  const visible=doors.filter(d=>!d.scrambled && d.exits.some(i=>!map.nodes[i].scrambled));
  if(!visible.length)return null;
  if(visible.length===doors.length){
    const keys=visible.map(d=>d.exits.slice().sort((a,b)=>a-b).join('/'));
    if(keys.every(k=>k===keys[0]) && visible.every(d=>d.exits.every(i=>!map.nodes[i].scrambled)))return 'merge';
    const types=visible.map(d=>d.exits.map(id=>forecastName(map,map.nodes[id])).sort().join('/'));
    if(types.every(k=>k===types[0]))return 'same';
  }
  return 'different';
}
function echoVisible(map,node,forksOnly){
  if(bossRulesVersion>=22 && forksOnly)return forecastKind(map,node)==='different';
  return (!forksOnly || node.exits.length>1) && node.exits.some(id=>{
    const target=map.nodes[id];
    return !target.scrambled && target.exits.some(next=>!map.nodes[next].scrambled);
  });
}
function guaranteedEchoUses(map,from=map.start,forksOnly=stationMarket()){
  // On a branching route even the shorter path must deliver the promised uses.
  const uses=new Map();
  function count(id){
    if(uses.has(id))return uses.get(id);
    const node=map.nodes[id];
    const remaining=node.exits.length?Math.min(...node.exits.map(count)):0;
    const total=Number(node.title!=='隐藏航线' && echoVisible(map,node,forksOnly))+remaining;
    uses.set(id,total);return total;
  }
  return count(from);
}
function beaconBlock(){
  if(relicSurvey())return hasRelic('compass')?'已携带星图罗盘':'已装配回声探路';
  let map=chart,uses=guaranteedEchoUses(map,nodeId);
  while(uses<=echoCharges && warpFrom(map,map.nodes[map.boss])){
    map=voyageChart(nextSector(map.sector));
    uses+=guaranteedEchoUses(map);
  }
  if(!uses)return stationMarket()?'后续没有可探路的分岔':'后续没有可探路的舱门';
  if(uses<=echoCharges)return '已有航标足够探路';
  return crystals<2?'晶币不足':'';
}
function openExits(saved){
  const node=currentNode(),warp=warpFrom(chart,node);
  if(!saved){
    const complimentary=node.title==='隐藏航线';
    exitsEcho=!warp && !relicSurvey() && (complimentary || (echoCharges>0 && echoVisible(chart,node,stationMarket())));
    if(exitsEcho && !complimentary)echoCharges--;
  }
  const echo=relicSurvey() || exitsEcho, keep=p;
  const info=bossRulesVersion>=22 && !warp?forecastKind(chart,node):null;
  if(!saved && info==='different' && hasRelic('compass'))relicPulse('compass');
  const free=info==='merge' || info==='same'?info:undefined;
  const forecast=free??(info==='different' && echo?
    (hasRelic('compass')?'compass':has(21)?'module':node.title==='隐藏航线'?'gift':'spent'):undefined);
  resetSceneState();
  p=saved?saved.pilot:{x:keep.x,y:Math.max(keep.y,upperDoorY+1.4),hp:health};a={...p,state:'hand'};
  if(warp){
    const destination=planFor(nextSector()).name;
    const exchange=nextSector()===finaleSector && stationMarket() && bossRulesVersion>=23;
    openDoorway({kind:'warp',prompt:'跃迁门已开启 · '+destination},[
      {kind:'warp',key:'warp',badge:'跃迁',title:nextSector()===finaleSector?'终局整备':'星区 '+(completedRoutes.length+2)+' · '+destination,status:'',hint:'前往'+destination+(exchange?' · 整备时可花 10 晶币换 15 残响。':'')}
    ],saved);
  }else{
    const prompt=sector===1 && node.layer===1?'船坞前哨 · 选择泊位。':
      sector===1 && node.exits.includes(chart.boss)?nodeTitle(chart.nodes[chart.boss])+'已开放。':
      node.exits.length===3?'三门分岔 · 中门通往'+nodeTitle(chart.nodes[node.exits[1]])+'。':node.exits.length>1?'两扇舱门已开启。':'前方舱门已开启。';
    const deal=fieldDeals[rewardHistory.contract];
    for(const id of node.exits)noteSpecial(chart.nodes[id],'seen');
    const remaining=free && echoCharges?' 航标保留 '+echoCharges+' 次。':'';
    const detail=info==='different' && echo?forecastDetail(chart,node):undefined;
    openDoorway({kind:'exits',forecast,detail,prompt:deal?(deal.goal??'下战过关')+' +'+deal.gain+' 晶币 · 战败失效':prompt+remaining},node.exits.map(id=>exitSpec(chart.nodes[id],echo,echo?undefined:free)),saved);
  }
  if(!saved)sound.doors(hallDoors.map(door=>door.kind));
}
function prepareSceneDeck(node){
  if(n>=0)prepareRoomDeck(n);
  else prepareRoomDeck(-2,nodeDecks[node.type]||['observation',1]);
}
function passDoor(door){
  chooseTrialDoor(door.key);
  if(door.key==='launch' && !dailyMode){
    const wallet=readMeta()??meta;
    voyageMirror=wallet.mirror.filter(id=>expandedGrowth() || id==='hull' || id==='crystal');
    discover('arrow/'+voyageArrow);
    if(silenceLevel>=20)setHealth(4);
    setHealth(Math.min(capacity(),health+mirrorLevel('hull')));
    gainCrystals(mirrorLevel('crystal'));
    voyagePoolVersion=launchPoolVersion();standardExclusives=true;
    voyageTunings=wallet.unlocked.filter(id=>inPoolVersion(id,voyagePoolVersion));
  }
  if(door.key==='warp'){
    completedRoutes.push(route);
    sectorClean=true;
    sector=nextSector();chart=voyageChart(sector);route=[];
    enterNode(chart.start);
  }else enterNode(door.key==='launch'?chart.start:door.key);
}
function enterNode(id){
  const node=chart.nodes[id];
  // Each daily room starts its own reward sequence. A shop refresh in an earlier room cannot move it.
  if(dailyMode)rng=chartSeed(seed,sector,id);
  nodeId=id;route.push(id);exitsEcho=false;
  discover('soundtrack/'+gameMusic.zones[sector]);
  noteSpecial(node,'entered');
  if(sector===2 && node.layer===1)discover('arrival/core');
  if(bossRulesVersion>=27)checkAwakening();
  recordTrialRoom(node);
  if(combatKinds.has(node.type)){
    startEncounter(node.room,{...node,threat:threatFor(node,seed,sector,threatVersion)});
  }else openNodeScene(node);
  renderRouteMap();
}
function openNodeScene(node){
  n=-1;resetSceneState();doorway=null;setDoorway([]);encounter=null;
  p={x:8,y:7.6,hp:health};a={...p,state:'hand'};
  prepareSceneDeck(node);updateRoomHud();resizeArcadeSurface();
  phase='end';pendingReward=nodeChoice(node);
  showReward();
  if(node.type==='event')announceEvent(node);
  draw();writeVoyage();
}
function nodeChoice(node){
  switch(node.type){
    case 'shop':return shopArrival(node);
    case 'repair':return {kind:'repair'};
    case 'prep':
      if(sector===0)return {...moduleReward('prep','首领前整备 · 选取调音模块后整备。'),next:'prep'};
      if(sector===finaleSector)return {...moduleReward('boss',bossTitle(bossRoster?.[2]??regentRoom)+'战利品 · 选取模块后整备。'),next:'prep'};
      return {kind:'prep'};
  }
  const event=node.event;
  if(tradeUnavailable(node))return {kind:'crate'};
  if(event.kind==='story')return event.story===0
    ?{kind:'story',story:0,options:drawDistortions(voyagePool(),owned,random,voyageArrow)}
    :{kind:'story',story:event.story};
  if(event.kind==='ambush')return {kind:'ambush'};
  if(event.kind==='merchant')return {kind:'shop',stock:rollStock(),healed:false,merchant:true};
  return {kind:'crate'};
}
function afterReward(returnHome=false){
  if(!pendingReward)return;
  accountForegroundTime(performance.now());
  pendingReward=null;
  const node=currentNode();
  if(!node){enterBase();return;}
  if(node.type!=='challenge')noteSpecial(node,'resolved');
  if(tourMode){advanceTour();return;}
  if(node.room!==sentinelRoom)runEchoes+=5;
  finishTrialDoor();
  if(returnHome===true || (!node.exits.length && !warpFrom(chart,node)))endVoyage(true);
  else openExits();
}
function openSub(choice){
  if(choice.kind==='prep' || choice.back==='prep'){
    if(pendingReward?.forged)choice.forged=true;
    if(pendingReward?.prepExtra)choice.prepExtra=true;
    if(pendingReward?.relicSold)choice.relicSold=true;
  }
  pendingReward=choice;showReward();writeVoyage();
}
function fightHere(type){
  const node=currentNode();
  pendingReward=null;
  startEncounter(node.event.room,{...node.event,type,layer:node.layer});
}

// Rewards ------------------------------------------------------------------------------
function poolArrow(){return voyageArrow==='标准' && !standardExclusives?null:voyageArrow;}
function inRewardPool(card,history,rules=bossRulesVersion){
  if(card.id===18 && rules>=27 && history?.evolutions?.some(id=>
    ['jump','cut','sweep','focus','spark','seal','echo','core','breach'].includes(id)))return false;
  return !history?.banished?.includes(card.id) &&
    !(card.id===18 && (history?.fusion==='flux' || history?.evolutions?.some(id=>['sweep','focus'].includes(id)))) && !(card.id===18 && ['twins','trace','relay'].includes(history?.refit));
}
function voyagePool(){
  const pool=sectorCards(sector,voyageTunings,poolArrow(),voyagePoolVersion);
  return pool.filter(card=>inRewardPool(card,rewardHistory));
}
const rewardTiers=['roots','normal','elite','challenge','boss','threat','rescue','prep'];
function offerModules(tier,band){
  const source=voyageDraftTier(tier,rewardHistory.version===1);
  const extra=tier!=='roots' && hasRelic('dice') && relicKit().diceAt!==sector;
  const pool=voyagePool(),options=drawModules(pool,owned,source,random,rewardHistory,band,voyageArrow,[],null,extra?4:3);
  if(extra && options.length===4){relicKit().diceAt=sector;relicPulse('dice');}
  if(bossRulesVersion>=13 && tier!=='roots' && tier!=='prep')guideRefitOffer(options,pool);
  if(tier!=='roots' && tier!=='prep')rewardHistory.screens++;
  if(options.some(id=>moduleCatalog[id].quality==='legendary'))rewardHistory.seenLegendary=true;
  return options;
}
function moduleReward(tier,note,band=null){
  const choice={kind:'module',options:offerModules(tier,band),note};
  if(rewardHistory.version===1){Object.assign(choice,{tier,band});markOfferSeen(choice,choice.options);}
  return choice;
}
const fieldDeals={
  lab:{room:'藏宝舱',title:'废弃实验室',gain:6},
  trader:{room:'隐藏航线',title:'神秘商人',gain:7},
  flawless:{room:'藏宝舱',title:'无伤校准',gain:10,goal:'下战无伤过关',passed:()=>m.hurt===0},
  express:{room:'隐藏航线',title:'限时快递',gain:11,get goal(){return '下战 '+(bossRulesVersion>=25?60:30)+' 秒内过关';},passed:()=>t<=(bossRulesVersion>=25?60:30)+1e-8}
};
function dealActions(choice,id,offer){
  const deal=fieldDeals[id],lab=deal.room==='藏宝舱';
  const available=()=>bossRulesVersion>=8 && !rewardHistory.contract && currentNode()?.title===deal.room;
  const canPay=()=>lab?health>1:crystals>=3;
  if(!available())return [];
  const cost=lab?'耗 1 体力修复仪器，放弃补给':'预付 3 晶币并离店';
  const actions=[[deal.title+'　'+cost+'。'+(deal.goal??'下一战过关')+'领 '+deal.gain+' 晶币，未达成作废。'+
    (canPay()?'':lab?'至少保留 1 体力。':'晶币不足。'),()=>{
      if(pendingReward!==choice || !available() || !canPay())return;
      if(lab)setHealth(health-1);
      else{spendCrystals(3,'神秘商人预付');closeTrialOffer(offer);}
      rewardHistory.contract=id;
      noteSpecial(currentNode(),'signed');
      afterReward();
    },{disabled:!canPay(),...(!lab?{badge:'contract',contract:id,cost:3}:{})}]];
  if(bossRulesVersion>=9 && !deal.goal)actions.push(...dealActions(choice,lab?'flawless':'express',offer));
  return actions;
}
function encounterReward(outcome){
  const reward=roomSpoils(outcome),deal=fieldDeals[rewardHistory.contract];
  if(m.sortie?.bonus){
    gainCrystals(m.sortie.bonus);
    reward[reward.kind==='notice'?'text':'note']+=' 悬赏 +2 晶币。';
  }
  if(deal){
    delete rewardHistory.contract;
    const passed=!deal.passed || deal.passed();
    if(passed){
      gainCrystals(deal.gain);
      if(bossRulesVersion>=9)discover('event/'+deal.room+'/paid');
    }
    reward[reward.kind==='notice'?'text':'note']+=' '+deal.title+(passed?'兑现 · 晶币 +'+deal.gain+'。':'未达成，合约已结束。');
  }
  return reward;
}
function bossVictoryText(){
  const result=voyageStats.battleResults?.at(-1);
  const recorded=result?.fight===voyageStats.fights && result?.reason==='首领击破';
  return bossTitle(n)+'已击破'+(recorded?' · 剩余敌人 '+result.remaining:'');
}
function roomSpoils(outcome){
  const kind=encounter.type;
  const result=outcome?outcomeText(outcome):'战斗胜利';
  if(relicKit())relicClear();
  if(kind==='challenge'){
    const passed=encounter.rule==='限时'?t<=fightLimit():m.hurt===0;
    if(!passed)return {kind:'notice',text:result+'。挑战失败，'+(encounter.rule==='限时'?'超过 '+fightLimit()+' 秒':'途中受了伤')+'，没有奖励。'};
    gainCrystals(3);
    noteSpecial(currentNode(),'resolved');
    return moduleReward('challenge',result+' · 挑战成功 · 晶币 +3。');
  }
  if(n===sentinelRoom && kind==='elite'){
    const before=health;
    runEchoes+=15;heal(sentinelRecovery());
    const detail=health>before?'回复 '+(health-before)+' 体力':'体力已满';
    return {kind:'notice',text:'终局守卫击破 · '+result+' · 残响 +15 · '+detail+'。前往最终首领。'};
  }
  if(kind==='elite'){
    const bonus=encounter.layer<4?1:0;
    const extra=currentNode()?.overload?overloadEchoes:0;
    gainCrystals(4+bonus);runEchoes+=10+extra;
    if(relicKit() && relicRoom(currentNode()))return {kind:'relic',note:result+' · 晶币 +'+(4+bonus)+' · 残响 +'+(10+extra)+'。'};
    return moduleReward('elite',result+(extra?' · 超载精英击破 · 残响 +'+(10+extra):'')+' · 晶币 +'+(4+bonus)+'。');
  }
  if(kind==='boss'){
    const recovery=silenceLevel>=7?1:2;
    gainCrystals(5);runEchoes+=35;heal(recovery);
    let unlock='';
    if(!dailyMode && sector===0 && n===chart.nodes[chart.boss].room && rememberOuterVictory())unlock='双生箭已解锁。';
    if(!dailyMode && sector===1 && n===chart.nodes[chart.boss].room && rememberCarrierVictory())unlock='重鸣箭已解锁。';
    if(!dailyMode && sector===finaleSector && !knowsSilentArrow()){coreVictory=true;saveVictory(silentArrowKey);unlock='静默箭已解锁。';}
    unlock+=avengeBoss()+recordBossClear();
    if(archiveEnabled && unlock)for(const item of unlock.trim().split('。').filter(Boolean))noteUnlock(item.trim());
    if(sector>0 || rewardHistory.prepClaimed)return {kind:'notice',text:bossVictoryText()+' · 晶币 +5 · 回复 '+recovery+' 体力。'+unlock};
    // Older v2 voyages already past prep still receive their outstanding card.
    return moduleReward('boss',bossVictoryText()+' · 回复 '+recovery+' 体力。'+unlock);
  }
  gainCrystals(2);
  if(kind==='distress')return moduleReward('rescue',result+' · 救援成功 · 晶币 +2。');
  if(encounter.threat){
    const upgraded=encounter.threat!=='限时' || t<=fightLimit(false)+1e-8;
    if(upgraded && expandedGrowth())earnAchievement('threat'+encounter.threat);
    return moduleReward(upgraded?'threat':'normal',result+' · '+threatLabel(encounter.threat)+' · '+(upgraded?'模块奖励升一档。':'超过 '+fightLimit(false)+' 秒，获得普通舱奖励。')+' 晶币 +2。',encounter.band);
  }
  const repair=currentNode()?.resupply && health<capacity();
  if(repair)heal(1);
  const note=result+' · 晶币 +2。'+(repair?'回复 1 体力。':'');
  if(kind==='battle' && relicKit() && relicRoom(currentNode()))return {kind:'relic',note};
  return moduleReward(owned.length>(weeklyMode?1:0)?'normal':'roots',note,encounter.band);
}
function shopPrice(price,stop=pendingReward){
  return relicDiscount(price>discountShopPrice && mirrorAvailable('discount')?price-1:price,stop);
}
function rollStock(roll=random,node=currentNode()){
  const stock=drawStock(voyagePool(),owned,roll,voyageArrow,node?.layer===2);
  for(const item of stock)item.price=marketPrice(item.price);
  return stock;
}
const upgradeChoices=()=>cards.map(card=>card.id).filter(i=>cardKind(i)==='basic'&&eligible(i,true) && (!relicKit() || level(i)<2));
function retuneTargets(oldId){
  if(weeklyMode && oldId===weeklyProfile(seed).module)return [];
  if(!owned.includes(oldId))return [];
  const original=moduleCatalog[oldId],remaining=[...owned];
  remaining.splice(remaining.indexOf(oldId),1);
  // A retune cannot remove the last copy needed by a permanent refit or evolution.
  if(!remaining.includes(oldId) && ((oldId===3 && rewardHistory.evolutions?.includes('focus')) ||
    (oldId===0 && rewardHistory.evolutions?.includes('jump'))))return [];
  if(rewardHistory.refit && !supportsRefit(rewardHistory.refit,voyageArrow,remaining))return [];
  if(bossRulesVersion>=27 && rewardHistory.evolutions?.some(id=>
    !fitsEvolution(id,remaining,voyageArrow,rewardHistory.evolutions)))return [];
  return voyagePool().filter(card=>{
    if(card.id===oldId || card.quality!==original.quality || !canTakeModule(card,remaining,poolArrow()))return false;
    if(rewardHistory.version!==1 || original.kind==='basic')return original.kind==='basic' && card.kind==='basic';
    if(['basic','distortion','root'].some(kind=>(card.kind===kind)!==(original.kind===kind)))return false;
    const result=[...remaining,card.id];
    return remaining.every(id=>cardKind(id)==='basic' || canTakeModule(moduleCatalog[id],result.filter(other=>other!==id),poolArrow()));
  }).map(card=>card.id);
}
const retuneSources=()=>[...new Set(owned)].filter(id=>retuneTargets(id).length);

// Panels -------------------------------------------------------------------------------
function showReward(){
  const choice=pendingReward;
  showRewardOptions(choice);
  decorateStation(choice);
}
function showRewardOptions(choice){
  switch(choice.kind){
    case 'relic':return relicReward(choice,false);
    case 'module':return showModules(choice);
    case 'notice':{
      const node=currentNode();
      if(relicKit() && node?.type==='boss' && sector!==finaleSector && !choice.relicDone)return relicReward(choice,true);
      if(bossRulesVersion>=12 && sector===0 && node?.type==='boss' && !rewardHistory.refit &&
        !tourMode && !dailyMode && !sparring)return showOuterRefits(choice);
      if(bossRulesVersion>=25 && node?.type==='boss' && sector!==0 && sector!==finaleSector && !choice.tuned)
        return offerEvolution(choice);
      const notice=actions=>{
        panel(choice.text,actions);
        if(node?.type==='boss' && !dailyMode)showBossPrize(choice.text);
      };
      if(sector>0 && warpFrom(chart,node)){
        if((readMeta()??meta).lastPaid===voyageId)return panel(choice.text,[['返航结算',()=>afterReward(true)]]);
        const nextChart=voyageChart(nextSector());
        const onward=(nextSector()===relaySector?'前往中继站　8 舱':sector===2?'前往终局　2 舱':coreLayout===1?'开启内核试航　2 舱':'前往内核　8 舱')+' · '+bossTitle(nextChart.nodes[nextChart.boss].room);
        const warning='续航途中战败，整趟航次的残响保留一半。';
        panel(choice.text+' '+warning,[
          ['返航结算　'+(runEchoes+5)+' 残响',()=>afterReward(true)],
          [onward,()=>afterReward((readMeta()??meta).lastPaid===voyageId)]
        ]);
        if(!dailyMode)showBossPrize(choice.text,warning);
        return;
      }
      const label=warpFrom(chart,node)?'开启跃迁门':node && !node.exits.length?'返航结算':'继续';
      return notice([[label,afterReward]]);
    }
    case 'shop':return showShop(choice);
    case 'repair':return showRepair();
    case 'prep':return showPrep();
    case 'upgrade':return showUpgrade(choice);
    case 'retune':return showRetune(choice);
    case 'story':return showStory(choice);
    case 'ambush':return panel('信号是诱饵——舱门在身后锁死，伏击！',[['迎战',()=>fightHere('ambush')]]);
    case 'crate':return panel('补给箱：里面还有能用的东西，只能拿走一样。',[
      ['取出晶币　+3 晶币',()=>{if(pendingReward===choice){gainCrystals(3);afterReward();}}],
      ['取出修理包　回复 2 体力',()=>{if(pendingReward===choice){heal(2);afterReward();}},{disabled:health>=capacity()}],
      ...(relicKit()?relicDraw('crate').map(id=>relicAction(choice,id,afterReward)):[]),
      ...dealActions(choice,'lab')
    ]);
  }
}
const revealedLegendaryOffers=new WeakSet();
function showModules(choice,mode=null){
  if(!choice.fresh)markOfferSeen(choice,choice.options);
  const offer=recordTrialOffer('舱室奖励',choice.options);
  function claim(id){
    if(pendingReward!==choice || (id!==undefined && !choice.options.includes(id)))return;
    if(mode){changeReward(choice,mode,id,offer);return;}
    closeTrialOffer(offer,id);
    if(id!==undefined)grant(id);
    if(choice.next==='prep'){
      if(sector===0)rewardHistory.prepClaimed=true;
      openSub({kind:'prep'});
    }else afterReward();
  }
  const actions=choice.options.map(id=>[moduleCatalog[id].name,()=>claim(id),{card:moduleCatalog[id],fresh:choice.fresh?.includes(id),
    locked:choice.locked===id,disabled:mode==='lock'?!previewRewardReroll(choice,id):mode==='banish' && choice.locked===id}]);
  if(!actions.length)actions.push(['继续',()=>claim()]);
  panel(mode?(mode==='lock'?'锁定一张牌 · 本屏重抽时保留，领牌后解除。':'放逐一张牌 · 有候选时补位，本航次停止提供，已装配等级保留。'):choice.note||'选取调音模块',actions);
  if(!mode && !dailyMode && choice.tier==='boss' && choice.note && currentNode()?.type==='boss')showBossPrize(choice.note);
  if(rewardHistory.version===1 && choice.tier && choice.tier!=='roots' && choice.options.length)rewardToolbar(choice,mode,offer);
  if(rewardHistory.version===1)appendRewardTerms();
  if(!mode && !revealedLegendaryOffers.has(choice.options) && choice.options.some(id=>moduleCatalog[id].quality==='legendary')){
    revealedLegendaryOffers.add(choice.options);sound.play('legend');
  }
}
function showShop(shop){
  if(!shop.fresh)markOfferSeen(shop,shop.stock.map(item=>item.id));
  // Price the same shelf slot on every visit, including a shelf from an older v2 save.
  if(currentNode().layer===2){
    const special=shop.stock.find(item=>cardKind(item.id)==='basic')??shop.stock[0];
    if(special)special.price=discountShopPrice;
  }
  const shelf=marketShelf(shop);
  const canBuy=item=>!stopGrowthUsed(shop) && !item.sold && crystals>=shopPrice(item.price) && eligible(item.id);
  const arrival=trialArrival();
  if(arrival?.room && arrival.shopAffordable===undefined){
    arrival.shopAffordable=shelf.some(canBuy);
  }
  const offer=trialDraft && recordTrialOffer(shop.merchant?'隐藏商人':'商店',shelf.map(item=>item.id),shelf.filter(canBuy).map(item=>item.id));
  const actions=shelf.map(item=>{
    const {name}=moduleCatalog[item.id];
    const price=shopPrice(item.price);
    return [name,()=>{
      if(pendingReward!==shop || !canBuy(item) || price!==shopPrice(item.price))return;
      if(offer){
        if(!offer.available.includes(item.id))offer.available.push(item.id);
        offer.picked.push(item.id);
      }
      if(item.price>discountShopPrice && mirrorAvailable('discount'))rewardHistory.discountAt=sector;
      if(relicKit()){shop.boughtModule=true;useRelicDiscount(shop);}
      spendCrystals(price,item===shop.showcase?'传说专柜':'购买模块',item.id);
      item.sold=true;grant(item.id);sound.play('coin');refreshStation('已购入「'+name+'」',price);
    },{disabled:!canBuy(item)}];
  });
  actions.push(...relicShelf(shop));
  const medCost=relicDiscount(4,shop);
  const healBlocked=shop.healed||crystals<medCost||health>=capacity(),recovery=silenceLevel>=11?1:2,restock=silenceLevel>=15?3:2;
  const restored=Math.min(capacity()-health,recovery);
  actions.push(['修理包　'+(shop.healed?'已售出':restored?'回复 '+restored+' 体力':'体力已满'),()=>{
    if(pendingReward!==shop || shop.healed || crystals<medCost || health>=capacity())return;
    useRelicDiscount(shop);spendCrystals(medCost,'修理包');shop.healed=true;heal(recovery);refreshStation('体力 +'+restored,medCost);
  },{badge:'heal',cost:shop.healed?0:medCost,disabled:healBlocked}]);
  if(stationMarket())actions.push(serviceAction(shop,'forged'),serviceAction(shop,'scrapped'));
  actions.push(['重新进货',()=>{
    if(pendingReward!==shop || crystals<restock)return;
    closeTrialOffer(offer);
    spendCrystals(restock,'重新进货');shop.stock=rollStock();delete shop.fresh;refreshStation('已更换普通货架',restock);
  },{badge:'reroll',cost:restock,disabled:crystals<restock}]);
  if(bossRulesVersion>=7)actions.push(refitActions(shop),reserveAction(shop));
  actions.push(...dealActions(shop,'trader',offer),['离开',()=>{if(pendingReward===shop){closeTrialOffer(offer);afterReward();}}]);
  panel('',actions);
  styleShop(shop,shelf,actions);
}
function showRepair(){
  const bonus=hasRelic('parts');
  const recovery=Math.min(capacity()-health,(silenceLevel>=5?2:3)+Number(bonus));
  panel('维修与改装 · 可免费选择一项服务。',[
    [recovery?'回复 '+recovery+' 体力':'体力已满',()=>{if(bonus)relicPulse('parts');heal(recovery);afterReward();},{disabled:health>=capacity()}],
    ...(relicKit()?relicDraw('repair').map(id=>relicAction(pendingReward,id,afterReward)):
      [['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'repair'}),{disabled:!upgradeChoices().length}]]),
    ['离开',afterReward]
  ]);
}
function showPrep(){
  const amount=Math.ceil(capacity()*(silenceLevel>=18?.2:.3));
  const extra=[],stop=pendingReward;
  if(stationMarket()){
    const next=nextSector();
    const offerBeacon=next!==finaleSector && next!==undefined && !relicSurvey() && guaranteedEchoUses(voyageChart(next))>=2;
    if(!stopGrowthUsed(stop))extra.push(serviceAction(stop,'forged'));
    extra.push(...fusionActions(stop));
    if(sector===finaleSector)extra.push(...relicShelf(stop));
    if(bossRulesVersion>=23 && sector>=2){
      const final=sector===finaleSector,cost=final?10:4;
      if(trialMode==='random' && measureBattleDetails() && !stop.forged && !stop.prepExtra){
        const door=trialArrival();
        if(door && !door.prepOffer && door.purchases && !door.purchasesPartial)
          door.prepOffer={balance:crystals,missing:capacity()-health,
            ...(sector===relaySector?{beacon:offerBeacon && !echoCharges && crystals>=4}:{})};
      }
      const recovery=Math.min(capacity()-health,silenceLevel>=11?1:2);
      const name=final?'兑换残响':'修理包';
      const detail=final?'航次残响 +15':recovery?'回复 '+recovery+' 体力':'体力已满';
      const blocked=()=>stop!==pendingReward || !!stop.prepExtra || crystals<cost || (!final && health>=capacity());
      extra.push([name+'　'+(stop.prepExtra?'本舱已使用':detail+'（'+cost+' 晶币）'),()=>{
        if(blocked())return;
        stop.prepExtra=true;
        spendCrystals(cost,name);
        if(final)runEchoes+=15;
        else heal(recovery);
        sound.play('coin');showReward();writeVoyage();
      },{disabled:blocked(),tip:final?'航次结束时结算，战败照常折算。保留免费整备。':'每舱限购一次。保留免费整备。'}]);
    }
    if(offerBeacon){
      const label=echoCharges?'已有 '+echoCharges+' 次探路':'下区探路 2 次（4 晶币）';
      extra.push(['预购航标　'+label,()=>{
        if(pendingReward!==stop || crystals<4 || echoCharges || relicSurvey())return;
        spendCrystals(4,'预购航标');echoCharges=2;sound.play('coin');showReward();writeVoyage();
      },{disabled:crystals<4 || echoCharges>0,tip:bossRulesVersion>=22?'下一区的两次有效探路。后续汇合或预告相同则顺延。':'下个星区前两次分岔，在门牌上显示再下一层的出口。'}]);
    }
  }
  const freeUpgrade=!stopGrowthUsed(stop) && freePrepUpgrade();
  panel((relicKit()?'整备舱 · '+(stopGrowthUsed(stop)?'已获得模块，可回复或重调':freeUpgrade?'强化和精炼共享一次机会':'构筑已成型，可回复、重调或付费精炼'):'整备舱 · 免费三选一，选后离舱')+(stationMarket()?'　可先加购 · 持有 '+crystals+' 晶币':''),[
    ['回复 '+amount+' 体力',()=>{heal(amount);afterReward();},{badge:'heal',disabled:health>=capacity()}],
    ['重调模块　'+(rewardHistory.version===1?'替换一件同品质模块':'把一个基础属性换成另一个'),()=>openSub({kind:'retune',back:'prep'}),{disabled:!retuneSources().length}],
    ...(freeUpgrade?[['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'prep'}),{disabled:!upgradeChoices().length}]]:[]),
    ...extra,
    ['直接前进',afterReward]
  ]);
  instruments.panel.classList.add('station-prep');
  const first=freeUpgrade?3:2;
  for(const button of [...instruments.panel.querySelectorAll('.action')].slice(first,first+extra.length))button.classList.add('paid-service');
}
function showUpgrade(choice){
  const options=upgradeChoices();
  rememberModules(options);
  const actions=options.map(id=>{
    const card=moduleCatalog[id],rank=level(id);
    const effect=id===12?rewardMagnitude(card):moduleDescription(card);
    return [card.name+(rank?' → '+(rank+1)+' 级':'')+'　'+effect,()=>{grant(id);afterReward();},{glyph:id}];
  });
  actions.push(['返回',()=>openSub({kind:choice.back})]);
  panel('选择要强化的基础属性。',actions);
}
function showRetune(choice){
  if(choice.from===undefined){
    const actions=retuneSources().map(id=>['重调 '+moduleCatalog[id].name,()=>openSub({kind:'retune',back:choice.back,from:id}),{glyph:id}]);
    actions.push(['返回',()=>openSub({kind:choice.back})]);
    panel(rewardHistory.version===1?'选择换出一件模块，保留其余模块和改装所需的频段。':'选择要换掉的基础属性。',actions);
    return;
  }
  const targets=retuneTargets(choice.from);
  rememberModules(targets);
  const actions=targets.map(id=>[moduleCatalog[id].name+'　'+moduleDescription(moduleCatalog[id]),()=>{
    if(!retuneTargets(choice.from).includes(id))return;
    const door=trialArrival();
    if(door && bossRulesVersion>=28)door.retune={from:choice.from,to:id};
    owned.splice(owned.indexOf(choice.from),1);setHealth(Math.min(health,capacity()));grant(id);afterReward();
  },{glyph:id}]);
  actions.push(['返回',()=>openSub({kind:'retune',back:choice.back})]);
  panel('把「'+moduleCatalog[choice.from].name+'」换成：',actions);
}
function showStory(choice){
  switch(choice.story){
    case 0:{
      if(!choice.options){
        choice.options=drawDistortions(voyagePool(),owned,random,voyageArrow);
        markOfferSeen(choice,choice.options);
        writeVoyage();
      }else if(!choice.fresh)markOfferSeen(choice,choice.options);
      const offer=recordTrialOffer('失真回波',choice.options,health>2?choice.options:[]);
      const actions=choice.options.map(id=>[moduleCatalog[id].name,()=>{
          if(pendingReward!==choice || health<=2 || !canTakeModule(moduleCatalog[id],owned,voyageArrow))return;
          closeTrialOffer(offer,id);
          setHealth(health-2);
          grant(id);
          openSub({kind:'notice',text:'获得稀有失真模块「'+moduleCatalog[id].name+'」：'+moduleCatalog[id].description});
        },{card:moduleCatalog[id],fresh:choice.fresh?.includes(id),disabled:health<=2}]);
      actions.push(['离开',()=>{closeTrialOffer(offer);afterReward();}]);
      panel('失真回波 · 付 2 体力取走一个模块。剩余体力 '+health+'。',actions);
      if(rewardHistory.version===1)appendRewardTerms();
      return;
    }
    case 1:return panel('求救信号：断续的呼救从货舱深处传来。',[
      ['前往救援　额外一场战斗，奖励稀有模块',()=>fightHere('distress')],
      ['无视',afterReward]
    ]);
    case 2:{
      if(choice.fragment===undefined){choice.fragment=passengerFragment();writeVoyage();}
      return panel('沉默的乘客：一名不说话的乘客递来一枚旧芯片。',[
      ['支付 3 晶币　获得一段日志和 20 残响',()=>{
        if(pendingReward!==choice || crystals<3)return;
        spendCrystals(3,'乘客日志');runEchoes+=20;
        const line=loreLines[choice.fragment];
        logs.push(line);document.getElementById('records').innerText=logs.join('\n');
        const skip=preferences.skipSeen && archiveEnabled && archiveFacts.has('passenger/'+choice.fragment);
        discover('passenger/'+choice.fragment);
        if(skip)afterReward();
        else openSub({kind:'notice',text:line+'（残响 +20，航次结束时结算）'});
      },{disabled:crystals<3}],
      ['离开',afterReward]
      ]);
    }
    case 3:{
      const blocked=beaconBlock(),when=bossRulesVersion>=22?'出口不同的分岔':stationMarket()?'分岔':'开门';
      return panel('截获航标：'+(blocked?blocked+'。':bossRulesVersion>=22?'预告下一层的类型、战斗倾向与威胁。后续汇合或预告相同则保留次数。':'频道里闪过一段航标信号。'),[
        ['调频接收　2 晶币 · '+when+'时多探一层',()=>{
          if(pendingReward!==choice || beaconBlock())return;
          spendCrystals(2,'截获航标');echoCharges++;
          openSub({kind:'notice',text:'航标已接收 · 还有 '+echoCharges+' 次探路，可在'+when+'时查看门后舱室的出口。'});
        },{disabled:!!blocked}],
        ['离开',afterReward]
      ]);
    }
  }
}

// End of voyage ------------------------------------------------------------------------
function endVoyage(won){
  beginVoyageEnding(won);
  resultMusic=won?'victory':'loss';
  discover('soundtrack/'+resultMusic);
  phase='settling';pendingReward=null;revealed=true;
  panel('正在结算残响…');
  withEchoLock(()=>showVoyageResult(won));
}
function showVoyageResult(won){
  phase='end';
  const kept=settleVoyageEchoes(won?runEchoes:Math.floor(runEchoes/2),won);
  const node=currentNode();
  let result;
  if(won)result=sector===finaleSector?bossTitle(n)+'已击破，领航员完成了全部 '+(completedRoutes.flat().length+route.length)+' 舱航程。':(node?.type==='boss'?bossTitle(n)+'已击破，':'')+'领航员从'+names[n]+'返航。';
  else{
    result='战败 · '+planFor(sector).name+(node?' L'+node.layer:'')+' · '+activeRoomTitle()+'。';
    if(m?.fatalHit)result+='致命一击：'+m.fatalHit+'。';
    if(rewardHistory.contract)result+=fieldDeals[rewardHistory.contract].title+'未兑现。';
    if(bossPhase)result+='倒在'+bossTitle(n)+'第 '+bossPhase+' 阶段。';
    result+=m?.dodgeTip || (bossPhase?bossHint(n,bossPhase):'');
  }
  renderRouteMap();
  if(dailyMode){
    panel(challengeName+' · '+dailyDate(seed)+'　'+result+' '+currentReportSummary()+(saveIssue?'　'+saveIssue:''),[
      ['查看完整航图',()=>setBookOpen(true)],
      [weeklyMode?'对照每周航迹':'对照每日航迹',()=>showDailySetup(voyageId)]
    ]);
    return;
  }
  const mapAction=['查看航迹图',()=>setBookOpen(true),{controls:'logbook'}];
  // A retry has its own ID, but keeps the sampled rules, including unversioned saves.
  const retryBuild=trialDraft?.build??null;
  const retry=['相同种子重开',()=>requestNewVoyage(seed,silenceLevel,!!bossRoster,bossRulesVersion,'标准',retryBuild)];
  const actions=[];
  if(won && sector===finaleSector && node?.type==='boss' && archiveEnabled && roomVersion){
    const next=silenceLevel+1;
    if(next<=unlockedSilence())actions.push(['挑战静默 '+next,()=>requestNewVoyage(undefined,next)]);
    if(voyageArrow!=='静默' && knowsSilentArrow())actions.push(['试用静默箭',()=>requestNewVoyage(undefined,0,true,currentBossRules,'静默')]);
  }
  actions.push(...(won?[mapAction,retry]:[retry,mapAction]),['新航次',()=>requestNewVoyage()]);
  if(!won && archiveEnabled && node?.type==='boss' && bossPhase && bossRulesVersion>=8 && medalRooms.includes(n)){
    const room=n,arrow=voyageArrow;
    discover('practice/'+room);
    const focus=bossRulesVersion>=9 && preferences.hints?practiceFocus(room,bossPhase,m):'';
    actions.push(['练习此首领 · 不消耗航次'+(focus?' · 第 '+bossPhase+' 阶段':''),()=>{
      if(phase!=='end' || sparring || n!==room)return;
      showPractice();beginPractice(room,arrow,focus);
    }]);
  }
  panel(result,actions);
  if(archiveEnabled && roomVersion)recoverJournalArchive(meta.journal);
  showDebrief(won,kept);
  instruments.panel.querySelector('.panel-actions button')?.focus({preventScroll:true});
}
function validJournalEntry(e){
  return e && typeof e.id==='string' && Number.isInteger(e.seed) && e.seed>=0 && e.seed<=0xffffffff &&
    validBossRoster(e.bossRoster,e.seed) && (!e.bossRoster || e.roomVersion===1) && typeof e.won==='boolean' && Number.isSafeInteger(e.at) && e.at>=0 && e.at<=8.64e15 &&
    Number.isFinite(e.elapsed) && e.elapsed>=0 && Number.isSafeInteger(e.earned) && e.earned>=0 && Object.hasOwn(arrowTypes,e.arrow) &&
    [1,2].includes(e.dockLayout) && [1,2].includes(e.coreLayout) && [0,1].includes(e.roomVersion??0) && validSilence(e.silenceLevel??0) &&
    Number.isInteger(e.form??0) && (e.form??0)>=0 && (e.form??0)<arrowForms[e.arrow].length &&
    Array.isArray(e.trails) && (e.trails.length>0 || e.comparison!==undefined) && e.trails.length<=voyageOrder(e.bossRulesVersion).length && e.trails.every(trail=>
      Array.isArray(trail) && trail.length<=8 && trail.every(id=>Number.isInteger(id) && id>=0 && id<64)) &&
    (e.relics===undefined || (e.bossRulesVersion>=28 && Array.isArray(e.relics) && e.relics.length<=relicLimit &&
      new Set(e.relics).size===e.relics.length && e.relics.every(id=>typeof id==='string' && Object.hasOwn(relicCatalog,id)))) &&
    Array.isArray(e.owned) && e.owned.every(id=>Number.isInteger(id) && !!moduleCatalog[id]) &&
    Array.isArray(e.logs) && e.logs.every(line=>typeof line==='string') && typeof e.place==='string' &&
    (e.stats?.evolutionStats===undefined || e.bossRulesVersion>=29) &&
    (e.stats===undefined || (validVoyageStats(e.stats) && (e.grade===null || ['S','A','B','C'].includes(e.grade)))) &&
    (dailyMode?e.dailyVersion===1 && dailyDate(e.seed) && validDailyTrails(dailyCharts(e.seed,e.bossRoster??null),e.trails):e.dailyVersion===undefined) &&
    (e.comparison===undefined || validComparisonResult(e.comparison)) &&
    (e.trialText===undefined || (typeof e.trialText==='string' && typeof e.trialNote==='string'));
}
function journalEntry(won,earned){
  return {id:voyageId,seed,won,earned,at:Date.now(),elapsed:Math.round(elapsed),arrow:voyageArrow,form:voyageForm,
    stats:{...voyageStats},grade:voyageGrade(voyageStats,won),
    ...(comparisonMode?{comparison:comparisonResult()}:{}),...(dailyMode?{dailyVersion:1}:{}),
    ...(bossRoster?{bossRoster:[...bossRoster],bossRulesVersion}:{}),place:currentNode()?nodeTitle(currentNode()):'中转舱',dockLayout,coreLayout,roomVersion,silenceLevel,
    trails:comparisonMode?[]:[...completedRoutes,route].map(trail=>[...trail]),owned:[...owned],logs:[...logs],...(relicKit()?{relics:[...relicKit().slots]}:{}),
    ...(trialDraft?{trialText:trialDraftText(),trialNote:trialDraft.note}:{})};
}

// Route log: only the walked trail during the voyage, the whole chart once it ends.
function sectorDiagram(map,trail,showAll,currentId,peerTrail=null){
  const plan=planFor(map.sector),cell=map.threeWay!==undefined || map.nodes[map.start].exits.length===3?54:46,row=30,pad=18;
  const width=pad*2+(map.guardian!==undefined?1:plan.width-1)*cell,height=pad*2+(map.steps-1)*row;
  const step=new Map(trail.map((id,i)=>[id,i]));
  const peer=new Map((peerTrail??[]).map((id,i)=>[id,i]));
  const at=node=>[pad+node.col*cell,pad+(node.layer-1)*row];
  let lines='',marks='';
  for(const node of map.nodes)for(const id of node.exits){
    const walked=step.has(node.id)&&step.get(id)===step.get(node.id)+1;
    if(!walked && !showAll)continue;
    const [x1,y1]=at(node),[x2,y2]=at(map.nodes[id]);
    const segment='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"';
    lines+=segment+' stroke="'+(walked?'#ffd9a0':'#5d5680')+'" stroke-width="'+(walked?(peerTrail?4:2):1)+'"/>';
    if(peer.has(node.id) && peer.get(id)===peer.get(node.id)+1)lines+=segment+' stroke="#76eced" stroke-width="2" stroke-dasharray="3 2"/>';
  }
  for(const node of map.nodes){
    const seen=step.has(node.id);
    if(!seen && !showAll)continue;
    const [x,y]=at(node),kind=nodeKinds[node.type],current=node.id===currentId;
    const peerMark=peer.has(node.id)?'<rect x="'+(x-14)+'" y="'+(y-12)+'" width="28" height="24" rx="3" fill="none" stroke="#76eced" stroke-dasharray="3 2"/>':'';
    marks+='<g opacity="'+(seen || peer.has(node.id)?1:.4)+'">'+peerMark+'<rect x="'+(x-12)+'" y="'+(y-10)+'" width="24" height="20" rx="2" fill="#17142a" stroke="'
      +(peerTrail && seen?'#ffd9a0':current?'#fff2d6':kind.signal)+'" stroke-width="'+(current || (peerTrail && seen)?2:1)+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="13" fill="'
      +kind.signal+'">'+kind.short+'</text></g>';
  }
  const describe=path=>path.length?path.map(id=>nodeKinds[map.nodes[id].type].label).join(' → '):'未抵达';
  const summary=peerTrail?'本机 '+describe(trail)+'，对照 '+describe(peerTrail):trail.length?describe(trail):'尚未出航';
  return '<figure'+(map.sector===finaleSector?' class="final-route"':'')+'><figcaption>'+plan.name+'</figcaption><svg viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" role="img" aria-label="'+plan.name+' · '+summary+'">'+lines+marks+'</svg></figure>';
}
function renderRouteMap(){
  const host=document.getElementById('route-map'),caption=document.getElementById('route-caption');
  if(!host)return;
  if(!chart || comparisonMode){host.replaceChildren();if(caption)caption.textContent='';return;}
  const maps=completedRoutes.map((trail,i)=>sectorDiagram(voyageChart(voyageOrder(bossRulesVersion)[i]),trail,!dailyMode || revealed,null));
  const showAll=revealed || (!dailyMode && doorway?.kind==='warp');
  maps.push(sectorDiagram(chart,route,showAll,nodeId));
  if(dailyMode && revealed){
    for(let i=sector+1;i<sectorPlans.length;i++)maps.push(sectorDiagram(voyageChart(i),[],true,null));
  }
  host.innerHTML=maps.join('');
  if(caption)caption.textContent=dailyMode && revealed?'本期四个星区全图已揭示，金色连线为本机航迹。':
    showAll?'本星区全图已揭示，暗色为未经过的舱室。':'当前星区只显示已走的航迹。';
}

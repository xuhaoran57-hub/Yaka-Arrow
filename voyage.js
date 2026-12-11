// One voyage: the base, then a hidden sector chart. Each finished chamber opens one or two
// doors; only the door plaques tell the player what lies behind them.
let sector=0, chart=null, nodeId=null, route=[], crystals=0, echoCharges=0, exitsEcho=false;
const currentBossRules=4;
let bossRoster=null,bossRulesVersion=0;
let completedRoutes=[],voyageId,dockLayout=2,coreLayout=2,roomVersion=0,voyageTunings=[];
let voyageArrow='标准',voyageForm=0,standardExclusives=true,voyagePoolVersion=currentPoolVersion;
const launchPoolVersion=()=>dailyMode?dailyPoolVersion:trialMode==='recall'?2:currentPoolVersion;
let runEchoes=0, revealed=false, encounter=null, bossPhase=0;
function newRewardHistory(expanded=false){
  return {screens:0,seenLegendary:false,prepClaimed:false,activated:[],...(expanded?{version:1,seen:[],banished:[]}:{})};
}
let rewardHistory=newRewardHistory();
const metaKey=progressPrefix+'meta.1';
const mirrorPerks={hull:{name:'加固舱服',effect:'体力上限 +1',cost:40},crystal:{name:'备用晶匣',effect:'初始频晶 +1',cost:30}};
const validMirror=ids=>Array.isArray(ids) && ids.length<=2 && new Set(ids).size===ids.length && ids.every(id=>Object.hasOwn(mirrorPerks,id));
let voyageMirror=[];
let threatVersion=0;
const silentArrowKey=progressPrefix+'core-victory.1',catchKey=progressPrefix+'perfect-catches.1';
let coreVictory=false,voyagePerfect=0;
function newVoyageStats(partial=false){return {partial,fights:0,hurt:0,longest:0,perfect:0};}
let voyageStats=newVoyageStats();
function validVoyageStats(stats){
  return stats && typeof stats.partial==='boolean' &&
    [stats.fights,stats.hurt,stats.longest,stats.perfect].every(n=>Number.isSafeInteger(n) && n>=0);
}
function voyageGrade(stats,won){
  if(stats.partial)return null;
  if(!won)return 'C';
  if(stats.hurt===0)return 'S';
  return stats.hurt<=stats.fights?'A':'B';
}
function voyageStatsText(stats,grade){
  return (stats.partial?'续航后统计 · ':'')+(grade?'评级 '+grade+' · ':'')+'受击 '+stats.hurt+' 次 · 最长连锁 '+stats.longest+
    ' 跳 · 完美接箭 '+stats.perfect+' 次';
}
function currentReportSummary(){
  const inFight=!doorway && (phase==='play' || phase==='paused');
  const seconds=Math.round(elapsed+(inFight?t:0));
  return '战斗 '+seconds+' 秒 · '+voyageStatsText(voyageStats,revealed?voyageGrade(voyageStats,health>0):null);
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
  voyageStats.perfect++;
  if(dailyMode || comparisonMode || voyagePerfect>=100)return;
  const id=voyageId,count=++voyagePerfect;
  withEchoLock(()=>{
    const progress=catchProgress(),previous=progress.runs[id]??0;
    if(progress.total>=100 || count<=previous)return;
    progress.total=Math.min(100,progress.total+count-previous);
    if(progress.total===100)progress.runs={};else progress.runs[id]=count;
    try{localStorage.setItem(catchKey,JSON.stringify(progress));}catch{}
  });
}
function knowsSilentArrow(){return coreVictory ||= savedVictory(silentArrowKey);}
function readMeta(){
  try{
    const saved=JSON.parse(localStorage.getItem(metaKey));
    if(Number.isSafeInteger(saved?.echoes) && saved.echoes>=0 && validTunings(saved.unlocked??[])){
      const journal=Array.isArray(saved.journal)?saved.journal.slice(0,12).filter(validJournalEntry):[];
      const claimed=Object.keys(achievements).filter(id=>Array.isArray(saved.claimed) && saved.claimed.includes(id));
      const styles=voyageStyles.filter(s=>(Array.isArray(saved.styles) && saved.styles.includes(s.name)) ||
        archiveFacts.has('style/'+s.name)).map(s=>s.name);
      return {echoes:saved.echoes,lastPaid:saved.lastPaid??null,unlocked:saved.unlocked??[],mirror:validMirror(saved.mirror)?saved.mirror:[],styles,journal,claimed};
    }
  }catch{}
  return null;
}
const meta=readMeta()??{echoes:0,lastPaid:null,unlocked:[],mirror:[],styles:[],journal:[],claimed:[]};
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
function voyageChart(index){return generateChart(seed,index,dockLayout,coreLayout,roomVersion,silenceLevel,bossRoster);}
function activeRoomTitle(){return roomTitle(n,currentNode());}
function gainCrystals(amount){crystals+=amount;if(amount>0)sound.play('coin');}
function heal(amount){setHealth(Math.min(capacity(),health+amount));}

function startVoyage(comparison,difficulty=0,rotateBosses=true,bossRules=currentBossRules,openingArrow='标准'){
  roomVersion=trialMode==='recall' || comparisonMode || comparison?0:1;
  bossRoster=roomVersion && rotateBosses?drawBossRoster(seed):null;
  bossRulesVersion=bossRoster && !dailyMode?bossRules:0;
  silenceLevel=roomVersion && validSilence(difficulty)?Math.min(difficulty,unlockedSilence()):0;sectorClean=true;
  sector=0;dockLayout=2;coreLayout=2;chart=voyageChart(sector);nodeId=null;route=[];completedRoutes=[];
  voyageId=newLocalId();
  rewardHistory=newRewardHistory(roomVersion===1);voyageTunings=[];voyageArrow='标准';voyageForm=0;standardExclusives=true;voyagePoolVersion=launchPoolVersion();
  if(openingArrow==='静默' && archiveEnabled && roomVersion && knowsSilentArrow())voyageArrow=openingArrow;
  trialDraft=loadTrialDraft();
  if(trialMode==='random'){trialDraft.startedAt=Date.now();trialDraft.build=trialBuild;}
  voyageMirror=[];
  voyagePerfect=0;
  voyageStats=newVoyageStats();
  threatVersion=trialMode==='recall'?0:1;
  crystals=0;echoCharges=0;exitsEcho=false;runEchoes=0;revealed=false;encounter=null;bossPhase=0;
  if(comparison)enterComparisonRoom(comparison);
  else enterBase();
}
function enterBase(saved){
  n=-1;nodeId=null;resetSceneState();encounter=null;
  p=saved?saved.pilot:{x:8,y:7.6,hp:health};a={...p,state:'hand'};
  const prompt=dailyMode?'每日挑战 · '+dailyDate(seed)+'　穿过舱门出航。':'外环的航图被静默吞没：每打完一舱，才会打开下一步的门。';
  openDoorway({kind:'base',prompt},[launchSpec()],saved);
}
function launchSpec(){
  return {key:'launch',kind:'launch',badge:'出航',title:'星区 '+(sector+1)+' · '+sectorPlans[sector].name,
    status:(chart.steps-1)+' 舱 + 首领',hint:'航图看不见：每完成一舱，才会打开通往下一步的一或两扇门。'};
}
const baseFacilities={tuning:showTuning,smith:showSmith,mirror:showMirror,wardrobe:showWardrobe};
for(const [facility,show] of Object.entries(baseFacilities)){
  instruments[facility+'-open'].onclick=()=>{
    if(dailyMode || phase!=='hub' || doorway?.kind!=='base' || hall.entering)return;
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
    return [type+'箭 · '+(equipped?'已装备':locked||'装备')+'　'+arrow.description,()=>{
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
  const actions=tuningIds.map(id=>{
    const card=moduleCatalog[id],cost=tuningPrice[card.quality],unlocked=meta.unlocked.includes(id);
    const detail=unlocked?'已解锁':(meta.echoes<cost?'余额不足 · ':'解锁 · ')+cost+' 残响';
    return [card.name,()=>withEchoLock(()=>{
      if(phase!=='tuning')return;
      const wallet=readMeta();
      if(!wallet || wallet.unlocked.includes(id) || wallet.echoes<cost){showTuning();return;}
      const next={...wallet,echoes:wallet.echoes-cost,unlocked:[...wallet.unlocked,id]};
      try{localStorage.setItem(metaKey,JSON.stringify(next));}
      catch{showTuning('本机未能保存解锁。');return;}
      Object.assign(meta,next);sound.play(card.quality==='legendary'?'legend':'coin');showTuning('已解锁「'+card.name+'」。');draw();
    }),{card,disabled:unlocked || meta.echoes<cost,detail}];
  });
  actions.push(['返回中转舱',closeBaseFacility]);
  panel('调音台 · 可用残响 '+meta.echoes+'　'+(message||'解锁后，持有所需频段即可在航次中抽取。'),actions);
  if(hadFocus)instruments.panel.querySelector('button:enabled').focus({preventScroll:true});
}
function showMirror(message=''){
  Object.assign(meta,readMeta()??meta);
  const actions=Object.entries(mirrorPerks).map(([id,perk])=>{
    const learned=meta.mirror.includes(id);
    return [perk.name+' · '+perk.effect+'　'+(learned?'已装配':perk.cost+' 残响'),()=>withEchoLock(()=>{
      if(phase!=='mirror')return;
      const wallet=readMeta()??meta;
      if(wallet.mirror.includes(id) || wallet.echoes<perk.cost){showMirror();return;}
      const next={...wallet,mirror:[...wallet.mirror,id],echoes:wallet.echoes-perk.cost};
      try{localStorage.setItem(metaKey,JSON.stringify(next));}catch{showMirror('本机未能保存升级。');return;}
      Object.assign(meta,next);sound.play('coin');showMirror(perk.name+'已装配。');draw();
    }),{disabled:learned || meta.echoes<perk.cost}];
  });
  if(archiveEnabled && roomVersion)actions.push(['静默等级 · '+silenceLevel+'　选择本航次的难度',showSilenceSettings]);
  actions.push(['返回中转舱',closeBaseFacility]);
  panel('镜舱 · 可用残响 '+meta.echoes+'　'+(message||'每项限一次，出航时生效。'),actions);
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
  panel('衣柜 · 可用残响 '+meta.echoes+'　'+(message||'选择围巾、拖尾或哨音即可切换。'),actions);
  instruments.panel.querySelectorAll('button')[focus]?.focus({preventScroll:true});
}
function exitSpec(target,echo){
  if(target.scrambled)return {key:target.id,kind:'noise',badge:'杂波',title:'信号干扰',status:'舱型未知',hint:'门牌信号被遮蔽，穿过舱门后揭晓。'};
  const kind=nodeKinds[target.type];
  const threat=threatFor(target,seed,sector,threatVersion);
  let status=doorDetails(target),hint=doorHint(target);
  if(target.type==='repair'){
    const restore=Math.min(capacity()-health,silenceLevel>=5?2:3);
    const upgrade=upgradeChoices().length>0;
    status=restore>0?'回复 '+restore+' 体力'+(upgrade?' / 强化':''):upgrade?'满血 · 可强化模块':'满血 · 无可强化模块';
    hint=status+'。'+(upgrade?'可选一个基础属性提升一级。':'');
  }else if(target.type==='shop'){
    const pool=moduleOptions(voyagePool(),owned,voyageArrow).filter(card=>card.quality!=='legendary');
    let price='修理包 4';
    if(pool.length){
      if(target.layer===2)price='特价 '+discountShopPrice;
      else{
        const common=pool.some(card=>card.quality==='common');
        const costs=pool.filter(card=>!common || card.quality==='common').map(card=>regularShopPrice(card)+Number(silenceLevel>=4));
        const low=Math.min(...costs),high=Math.max(...costs);
        price=(common?'普通模块 ':'稀有模块 ')+low+(low===high?'':'–'+high);
      }
    }
    status='持有 '+crystals+' 频晶 · '+price;
    hint=price+' 频晶，可用 '+crystals+' 频晶。';
  }
  if(threat)status+=' · '+threat+(threat==='限时'?' 60 秒':'');
  // 回声探路: the plaque also lists the doors waiting behind this one.
  if(echo && target.exits.length)status+=' · 门后 '+target.exits.map(id=>chart.nodes[id].scrambled?'？':nodeKinds[chart.nodes[id].type].short).join('/');
  if(threat)hint=doorThreats[threat].hint+' 奖励品质升一档。';
  return {key:target.id,kind:target.type,band:target.band,threat,badge:kind.label,title:nodeTitle(target),status,hint};
}
function openDoorway(state,specs,saved){
  doorway=state;
  recordTrialDoors(specs);
  setDoorway(specs);
  if(state.kind==='base')prepareRoomDeck(-1);
  const nextChart=state.kind==='warp'?voyageChart(sector+1):chart;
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
function openExits(saved){
  const node=currentNode(),warp=warpFrom(chart,node);
  if(!saved){
    exitsEcho=!warp && !has(21) && echoCharges>0;
    if(exitsEcho)echoCharges--;
  }
  const echo=has(21) || exitsEcho, keep=p;
  resetSceneState();
  p=saved?saved.pilot:{x:keep.x,y:Math.max(keep.y,upperDoorY+1.4),hp:health};a={...p,state:'hand'};
  if(warp){
    const destination=sectorPlans[sector+1].name;
    openDoorway({kind:'warp',prompt:'跃迁门已开启 · '+destination},[
      {kind:'warp',key:'warp',badge:'跃迁',title:sector+1===finaleSector?'终局整备':'星区 '+(sector+2)+' · '+destination,status:'',hint:'前往'+destination}
    ],saved);
  }else{
    const prompt=sector===1 && node.layer===1?'船坞前哨 · 选择泊位。':
      sector===1 && node.exits.includes(chart.boss)?nodeTitle(chart.nodes[chart.boss])+'已开放。':node.exits.length>1?'两扇舱门已开启。':'前方舱门已开启。';
    openDoorway({kind:'exits',prompt},node.exits.map(id=>exitSpec(chart.nodes[id],echo)),saved);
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
    voyageMirror=[...wallet.mirror];
    discover('arrow/'+voyageArrow);
    if(silenceLevel>=20)setHealth(4);
    if(voyageMirror.includes('hull'))setHealth(Math.min(capacity(),health+1));
    if(voyageMirror.includes('crystal'))gainCrystals(1);
    voyageTunings=[...wallet.unlocked];standardExclusives=true;voyagePoolVersion=launchPoolVersion();
  }
  if(door.key==='warp'){
    completedRoutes.push(route);
    sectorClean=true;
    sector++;chart=voyageChart(sector);route=[];
    enterNode(chart.start);
  }else enterNode(door.key==='launch'?chart.start:door.key);
}
function enterNode(id){
  const node=chart.nodes[id];
  // Each daily room starts its own reward sequence. A shop refresh in an earlier room cannot move it.
  if(dailyMode)rng=chartSeed(seed,sector,id);
  nodeId=id;route.push(id);exitsEcho=false;
  if(sector===2 && node.layer===1)discover('arrival/core');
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
  showReward();draw();writeVoyage();
}
function nodeChoice(node){
  switch(node.type){
    case 'shop':return {kind:'shop',stock:rollStock(),healed:false};
    case 'repair':return {kind:'repair'};
    case 'prep':
      if(sector===0)return {...moduleReward('prep','首领前整备 · 选取调音模块后整备。'),next:'prep'};
      if(sector===finaleSector)return {...moduleReward('boss',bossTitle(bossRoster?.[2]??regentRoom)+'战利品 · 选取模块后整备。'),next:'prep'};
      return {kind:'prep'};
  }
  const event=node.event;
  if(event.kind==='story')return event.story===0
    ?{kind:'story',story:0,options:drawDistortions(voyagePool(),owned,random)}
    :{kind:'story',story:event.story};
  if(event.kind==='ambush')return {kind:'ambush'};
  if(event.kind==='merchant')return {kind:'shop',stock:rollStock(),healed:false,merchant:true};
  return {kind:'crate'};
}
function afterReward(returnHome=false){
  if(!pendingReward)return;
  pendingReward=null;
  const node=currentNode();
  if(!node){enterBase();return;}
  runEchoes+=5;
  finishTrialDoor();
  if(returnHome===true || (!node.exits.length && !warpFrom(chart,node)))endVoyage(true);
  else openExits();
}
function openSub(choice){pendingReward=choice;showReward();writeVoyage();}
function fightHere(type){
  const node=currentNode();
  pendingReward=null;
  startEncounter(node.event.room,{...node.event,type,layer:node.layer});
}

// Rewards ------------------------------------------------------------------------------
function poolArrow(){return voyageArrow==='标准' && !standardExclusives?null:voyageArrow;}
function voyagePool(){
  const pool=sectorCards(sector,voyageTunings,poolArrow(),voyagePoolVersion);
  return rewardHistory.banished?.length?pool.filter(card=>!rewardHistory.banished.includes(card.id)):pool;
}
const rewardTiers=['roots','normal','elite','challenge','boss','threat','rescue','prep'];
function offerModules(tier,band){
  const source=voyageDraftTier(tier,rewardHistory.version===1);
  const options=drawModules(voyagePool(),owned,source,random,rewardHistory,band,voyageArrow);
  if(tier!=='roots' && tier!=='prep')rewardHistory.screens++;
  if(options.some(id=>moduleCatalog[id].quality==='legendary'))rewardHistory.seenLegendary=true;
  return options;
}
function moduleReward(tier,note,band=null){
  const choice={kind:'module',options:offerModules(tier,band),note};
  if(rewardHistory.version===1){Object.assign(choice,{tier,band});markOfferSeen(choice,choice.options);}
  return choice;
}
function encounterReward(){
  const kind=encounter.type;
  if(kind==='challenge'){
    const passed=encounter.rule==='限时'?t<=challengeTime:m.hurt===0;
    if(!passed)return {kind:'notice',text:'挑战失败：'+(encounter.rule==='限时'?'没能在 '+challengeTime+' 秒内清场':'途中受了伤')+'，没有奖励。'};
    gainCrystals(3);
    return moduleReward('challenge','挑战成功 · 频晶 +3。');
  }
  if(kind==='elite'){
    const bonus=encounter.layer<4?1:0;
    gainCrystals(4+bonus);runEchoes+=10;
    return moduleReward('elite','精英击破 · 频晶 +'+(4+bonus)+'。');
  }
  if(kind==='boss'){
    const recovery=silenceLevel>=7?1:2;
    gainCrystals(5);runEchoes+=35;heal(recovery);
    let unlock='';
    if(!dailyMode && sector===0 && n===chart.nodes[chart.boss].room && rememberOuterVictory())unlock='双生箭已解锁。';
    if(!dailyMode && sector===1 && n===chart.nodes[chart.boss].room && rememberCarrierVictory())unlock='重鸣箭已解锁。';
    if(!dailyMode && sector===finaleSector && !knowsSilentArrow()){coreVictory=true;saveVictory(silentArrowKey);unlock='静默箭已解锁。';}
    unlock+=recordBossClear();
    if(sector>0 || rewardHistory.prepClaimed)return {kind:'notice',text:bossTitle(n)+'已击破 · 频晶 +5 · 回复 '+recovery+' 体力。'+unlock};
    // Older v2 voyages already past prep still receive their outstanding card.
    return moduleReward('boss',bossTitle(n)+'已击破 · 回复 '+recovery+' 体力。'+unlock);
  }
  gainCrystals(2);
  if(kind==='distress')return moduleReward('rescue','救援成功 · 频晶 +2。');
  if(encounter.threat){
    const upgraded=encounter.threat!=='限时' || t<=threatTime+1e-8;
    return moduleReward(upgraded?'threat':'normal',encounter.threat+' · '+(upgraded?'清场，模块奖励升一档。':'超过 60 秒，获得普通舱奖励。')+' 频晶 +2。',encounter.band);
  }
  return moduleReward(owned.length?'normal':'roots','舱室已清 · 频晶 +2。',encounter.band);
}
function rollStock(){
  const stock=drawStock(voyagePool(),owned,random,voyageArrow,currentNode()?.layer===2);
  if(silenceLevel>=4)for(const item of stock)if(item.price!==discountShopPrice)item.price++;
  return stock;
}
const upgradeChoices=()=>cards.map(card=>card.id).filter(i=>cardKind(i)==='basic'&&eligible(i,true));
function retuneTargets(oldId){
  if(!owned.includes(oldId))return [];
  const original=moduleCatalog[oldId],remaining=[...owned];
  remaining.splice(remaining.indexOf(oldId),1);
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
  switch(choice.kind){
    case 'module':return showModules(choice);
    case 'notice':{
      const node=currentNode();
      if(sector>0 && warpFrom(chart,node)){
        if((readMeta()??meta).lastPaid===voyageId)return panel(choice.text,[['返航结算',()=>afterReward(true)]]);
        const nextChart=voyageChart(sector+1);
        const onward=(sector===2?'前往终局　2 舱':coreLayout===1?'开启内核试航　2 舱':'前往内核　8 舱')+' · '+bossTitle(nextChart.nodes[nextChart.boss].room);
        return panel(choice.text+' 续航途中战败，整趟航次的残响保留一半。',[
          ['返航结算　'+(runEchoes+5)+' 残响',()=>afterReward(true)],
          [onward,()=>afterReward((readMeta()??meta).lastPaid===voyageId)]
        ]);
      }
      const label=warpFrom(chart,node)?'开启跃迁门':node && !node.exits.length?'返航结算':'继续';
      return panel(choice.text,[[label,afterReward]]);
    }
    case 'shop':return showShop(choice);
    case 'repair':return showRepair();
    case 'prep':return showPrep();
    case 'upgrade':return showUpgrade(choice);
    case 'retune':return showRetune(choice);
    case 'story':return showStory(choice);
    case 'ambush':return panel('信号是诱饵——舱门在身后锁死，伏击！',[['迎战',()=>fightHere('ambush')]]);
    case 'crate':return panel('补给箱：里面还有能用的东西，只能拿走一样。',[
      ['取出频晶　+3 频晶',()=>{gainCrystals(3);afterReward();}],
      ['取出修理包　回复 2 体力',()=>{heal(2);afterReward();},{disabled:health>=capacity()}]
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
  const canBuy=item=>!item.sold && crystals>=item.price && eligible(item.id);
  const arrival=trialArrival();
  if(arrival?.room && arrival.shopAffordable===undefined){
    arrival.shopAffordable=shop.stock.some(canBuy);
  }
  const offer=trialDraft && recordTrialOffer(shop.merchant?'隐藏商人':'商店',shop.stock.map(item=>item.id),shop.stock.filter(canBuy).map(item=>item.id));
  const actions=shop.stock.map(item=>{
    const {name,description,quality,arrow}=moduleCatalog[item.id];
    return [name+'　'+(shop.fresh?.includes(item.id)?'新 · ':'')+qualityNames[quality]+' · '+(arrow?arrow+'箭专属 · ':'')+(item.sold?'已售出':description+'（'+item.price+' 频晶）'),()=>{
      if(!canBuy(item))return;
      if(offer)offer.picked.push(item.id);
      crystals-=item.price;item.sold=true;grant(item.id);sound.play('coin');showReward();writeVoyage();
    },{disabled:!canBuy(item)}];
  });
  const healBlocked=shop.healed||crystals<4||health>=capacity(),recovery=silenceLevel>=11?1:2,restock=silenceLevel>=15?3:2;
  actions.push(['修理包　'+(shop.healed?'已售出':'回复 '+recovery+' 体力（4 频晶）'),()=>{
    if(healBlocked)return;
    crystals-=4;shop.healed=true;heal(recovery);showReward();writeVoyage();
  },{disabled:healBlocked}]);
  actions.push(['重新进货　换一批模块（'+restock+' 频晶）',()=>{
    if(crystals<restock)return;
    closeTrialOffer(offer);
    crystals-=restock;shop.stock=rollStock();delete shop.fresh;showReward();writeVoyage();
  },{disabled:crystals<restock}]);
  actions.push(['离开',()=>{closeTrialOffer(offer);afterReward();}]);
  panel((shop.merchant?'隐藏商人：信号里藏着一位商人。':'流动商人。')+'持有频晶 '+crystals+'。',actions);
}
function showRepair(){
  const recovery=Math.min(capacity()-health,silenceLevel>=5?2:3);
  panel('维修站：工具齐全，但只够做一件事。',[
    [recovery?'回复 '+recovery+' 体力':'体力已满',()=>{heal(recovery);afterReward();},{disabled:health>=capacity()}],
    ['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'repair'}),{disabled:!upgradeChoices().length}],
    ['离开',afterReward]
  ]);
}
function showPrep(){
  const amount=Math.ceil(capacity()*(silenceLevel>=18?.2:.3));
  panel('整备舱：首领就在下一扇门后。',[
    ['回复 '+amount+' 体力',()=>{heal(amount);afterReward();},{disabled:health>=capacity()}],
    ['重调模块　'+(rewardHistory.version===1?'替换一件同品质模块':'把一个基础属性换成另一个'),()=>openSub({kind:'retune',back:'prep'}),{disabled:!retuneSources().length}],
    ['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'prep'}),{disabled:!upgradeChoices().length}],
    ['直接前进',afterReward]
  ]);
}
function showUpgrade(choice){
  const options=upgradeChoices();
  rememberModules(options);
  const actions=options.map(id=>{
    const card=moduleCatalog[id],rank=level(id);
    const effect=id===12?rewardMagnitude(card):card.description;
    return [card.name+(rank?' → '+(rank+1)+' 级':'')+'　'+effect,()=>{grant(id);afterReward();}];
  });
  actions.push(['返回',()=>openSub({kind:choice.back})]);
  panel('选择要强化的基础属性。',actions);
}
function showRetune(choice){
  if(choice.from===undefined){
    const actions=retuneSources().map(id=>['重调 '+moduleCatalog[id].name,()=>openSub({kind:'retune',back:choice.back,from:id})]);
    actions.push(['返回',()=>openSub({kind:choice.back})]);
    panel(rewardHistory.version===1?'选择换出一件模块，保留其余模块所需的频段。':'选择要换掉的基础属性。',actions);
    return;
  }
  const targets=retuneTargets(choice.from);
  rememberModules(targets);
  const actions=targets.map(id=>[moduleCatalog[id].name+'　'+moduleDescription(moduleCatalog[id]),()=>{
    if(!retuneTargets(choice.from).includes(id))return;
    owned.splice(owned.indexOf(choice.from),1);setHealth(Math.min(health,capacity()));grant(id);afterReward();
  }]);
  actions.push(['返回',()=>openSub({kind:'retune',back:choice.back})]);
  panel('把「'+moduleCatalog[choice.from].name+'」换成：',actions);
}
function showStory(choice){
  switch(choice.story){
    case 0:{
      if(!choice.options){
        choice.options=drawDistortions(voyagePool(),owned,random);
        markOfferSeen(choice,choice.options);
        writeVoyage();
      }else if(!choice.fresh)markOfferSeen(choice,choice.options);
      const offer=recordTrialOffer('失真回波',choice.options,health>2?choice.options:[]);
      const actions=choice.options.map(id=>[moduleCatalog[id].name,()=>{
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
      ['支付 3 频晶　获得一段日志和 20 残响',()=>{
        if(pendingReward!==choice || crystals<3)return;
        crystals-=3;runEchoes+=20;
        const line=loreLines[choice.fragment];
        logs.push(line);document.getElementById('records').innerText=logs.join('\n');
        openSub({kind:'notice',text:line+'（残响 +20，航次结束时结算）'});
        discover('passenger/'+choice.fragment);
      },{disabled:crystals<3}],
      ['离开',afterReward]
      ]);
    }
    case 3:return panel('截获航标：频道里闪过一段航标信号。',[
      ['调频接收　2 频晶：下一次开门时多探一层',()=>{
        crystals-=2;echoCharges++;
        openSub({kind:'notice',text:'航标已接收：下一次开门时，门牌会显示门后舱室的出口。'});
      },{disabled:crystals<2}],
      ['离开',afterReward]
    ]);
  }
}

// End of voyage ------------------------------------------------------------------------
function endVoyage(won){
  phase='settling';pendingReward=null;revealed=true;
  panel('正在结算残响…');
  withEchoLock(()=>showVoyageResult(won));
}
function showVoyageResult(won){
  phase='end';
  const kept=settleVoyageEchoes(won?runEchoes:Math.floor(runEchoes/2),won);
  const node=currentNode();
  let result;
  if(won)result=sector===finaleSector?bossTitle(n)+'已击破，领航员完成了全部 25 舱航程。':(node?.type==='boss'?bossTitle(n)+'已击破，':'')+'领航员从'+names[n]+'返航。';
  else{
    result='战败 · '+sectorPlans[sector].name+(node?' L'+node.layer:'')+' · '+activeRoomTitle()+'。';
    if(m?.fatalHit)result+='致命一击：'+m.fatalHit+'。';
    if(bossPhase)result+='倒在'+bossTitle(n)+'第 '+bossPhase+' 阶段。';
    result+=m?.dodgeTip || (bossPhase?bossHint(n,bossPhase):'');
  }
  if(won && sector===finaleSector && silenceLevel>=10)result+=' 《'+trueEnding[0]+'》'+trueEnding[1];
  renderRouteMap();
  if(dailyMode){
    panel('每日挑战 · '+dailyDate(seed)+'　'+result+' '+currentReportSummary()+(saveIssue?'　'+saveIssue:''),[
      ['查看完整航图',()=>setBookOpen(true)],
      ['对照每日航迹',()=>showDailySetup(voyageId)]
    ]);
    return;
  }
  const mapAction=['查看航迹图',()=>setBookOpen(true),{controls:'logbook'}];
  const retry=['相同种子重开',()=>requestNewVoyage(seed,silenceLevel,!!bossRoster,bossRulesVersion)];
  const actions=[];
  if(won && sector===finaleSector && node?.type==='boss' && archiveEnabled && roomVersion){
    if(!silenceLevel && unlockedSilence()>=1)actions.push(['挑战静默 1',()=>requestNewVoyage(undefined,1)]);
    if(voyageArrow!=='静默' && knowsSilentArrow())actions.push(['试用静默箭',()=>requestNewVoyage(undefined,0,true,currentBossRules,'静默')]);
  }
  actions.push(...(won?[mapAction,retry]:[retry,mapAction]),['新航次',()=>requestNewVoyage()]);
  panel(result,actions);
  const stats=document.createElement('p');stats.className='result-stats';
  stats.textContent=currentReportSummary()+' · 残响 +'+kept+'（余额 '+meta.echoes+'） · 种子 '+seed+(saveIssue?'　'+saveIssue:'');
  instruments.panel.querySelector('.panel-copy').after(stats);
  if(archiveEnabled && roomVersion){
    recoverJournalArchive(meta.journal);
    const goal=nextStyleGoal();
    if(goal){const line=document.createElement('p');line.className='result-stats';line.textContent=goal;stats.after(line);}
  }
  instruments.panel.querySelector('button')?.focus({preventScroll:true});
}
function validJournalEntry(e){
  return e && typeof e.id==='string' && Number.isInteger(e.seed) && e.seed>=0 && e.seed<=0xffffffff &&
    validBossRoster(e.bossRoster,e.seed) && (!e.bossRoster || e.roomVersion===1) && typeof e.won==='boolean' && Number.isSafeInteger(e.at) && e.at>=0 && e.at<=8.64e15 &&
    Number.isFinite(e.elapsed) && e.elapsed>=0 && Number.isSafeInteger(e.earned) && e.earned>=0 && Object.hasOwn(arrowTypes,e.arrow) &&
    [1,2].includes(e.dockLayout) && [1,2].includes(e.coreLayout) && [0,1].includes(e.roomVersion??0) && validSilence(e.silenceLevel??0) &&
    Number.isInteger(e.form??0) && (e.form??0)>=0 && (e.form??0)<arrowForms[e.arrow].length &&
    Array.isArray(e.trails) && (e.trails.length>0 || e.comparison!==undefined) && e.trails.length<=4 && e.trails.every(trail=>
      Array.isArray(trail) && trail.length<=8 && trail.every(id=>Number.isInteger(id) && id>=0 && id<64)) &&
    Array.isArray(e.owned) && e.owned.every(id=>Number.isInteger(id) && !!moduleCatalog[id]) &&
    Array.isArray(e.logs) && e.logs.every(line=>typeof line==='string') && typeof e.place==='string' &&
    (e.stats===undefined || (validVoyageStats(e.stats) && (e.grade===null || ['S','A','B','C'].includes(e.grade)))) &&
    (dailyMode?e.dailyVersion===1 && dailyDate(e.seed) && validDailyTrails(dailyCharts(e.seed,e.bossRoster??null),e.trails):e.dailyVersion===undefined) &&
    (e.comparison===undefined || validComparisonResult(e.comparison)) &&
    (e.trialText===undefined || (typeof e.trialText==='string' && typeof e.trialNote==='string'));
}
function journalEntry(won,earned){
  return {id:voyageId,seed,won,earned,at:Date.now(),elapsed:Math.round(elapsed),arrow:voyageArrow,form:voyageForm,
    stats:{...voyageStats},grade:voyageGrade(voyageStats,won),
    ...(comparisonMode?{comparison:comparisonResult()}:{}),...(dailyMode?{dailyVersion:1}:{}),
    ...(bossRoster?{bossRoster:[...bossRoster]}:{}),place:currentNode()?nodeTitle(currentNode()):'中转舱',dockLayout,coreLayout,roomVersion,silenceLevel,
    trails:comparisonMode?[]:[...completedRoutes,route].map(trail=>[...trail]),owned:[...owned],logs:[...logs],
    ...(trialDraft?{trialText:trialDraftText(),trialNote:trialDraft.note}:{})};
}

// Route log: only the walked trail during the voyage, the whole chart once it ends.
function sectorDiagram(map,trail,showAll,currentId,peerTrail=null){
  const plan=sectorPlans[map.sector],cell=46,row=30,pad=18;
  const width=pad*2+(plan.width-1)*cell,height=pad*2+(map.steps-1)*row;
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
  const maps=completedRoutes.map((trail,i)=>sectorDiagram(voyageChart(i),trail,!dailyMode || revealed,null));
  const showAll=revealed || (!dailyMode && doorway?.kind==='warp');
  maps.push(sectorDiagram(chart,route,showAll,nodeId));
  if(dailyMode && revealed){
    for(let i=sector+1;i<sectorPlans.length;i++)maps.push(sectorDiagram(voyageChart(i),[],true,null));
  }
  host.innerHTML=maps.join('');
  if(caption)caption.textContent=dailyMode && revealed?'当日四个星区全图已揭示，金色连线为本机航迹。':
    showAll?'本星区全图已揭示，暗色为未经过的舱室。':'当前星区只显示已走的航迹。';
}

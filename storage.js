const requestedTrial=new URLSearchParams(location.search).get('trial');
const trialMode=['recall','random'].includes(requestedTrial)?requestedTrial:null;
const comparisonMode=requestedTrial==='compare';
let sparring=null;
const weeklyMode=!requestedTrial && new URLSearchParams(location.search).has('weekly');
const dailyMode=weeklyMode || (!requestedTrial && new URLSearchParams(location.search).has('daily'));
const requestedTour=new URLSearchParams(location.search).get('tour');
const tourMode=!requestedTrial && !dailyMode && ['lab','trader','trial','distortion'].includes(requestedTour)?requestedTour:null;
const progressPrefix=weeklyMode?'whistle-arrow.weekly.':tourMode?'whistle-arrow.tour.':dailyMode?'whistle-arrow.daily.':comparisonMode?'whistle-arrow.compare-trial.':trialMode?'whistle-arrow.'+trialMode+'-trial.':'whistle-arrow.';
const voyageKey=progressPrefix+'voyage.1', preferencesKey='whistle-arrow.preferences.1';
const newLocalId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const preferences={muted:false,volume:100,musicVolume:75,hints:true,shake:2,effects:2,stickRight:false,stickSize:100,stickOpacity:100,skipSeen:false,quickDoors:true,replay:true};
try {
  preferences.muted=localStorage.getItem('loom-muted')==='1';
  const saved=JSON.parse(localStorage.getItem(preferencesKey));
  if(saved && typeof saved.muted==='boolean')preferences.muted=saved.muted;
  for(const key of ['volume','musicVolume']){
    if(Number.isInteger(saved?.[key]) && saved[key]>=0 && saved[key]<=100)preferences[key]=saved[key];
  }
  if(saved && typeof saved.hints==='boolean')preferences.hints=saved.hints;
  if(typeof saved?.shake==='boolean')preferences.shake=saved.shake?2:0;
  for(const key of ['shake','effects'])if([0,1,2].includes(saved?.[key]))preferences[key]=saved[key];
  preferences.stickRight=saved?.stickRight===true;
  preferences.skipSeen=saved?.skipSeen===true;
  preferences.quickDoors=saved?.quickDoors!==false;
  preferences.replay=saved?.replay!==false;
  for(const [key,min,max] of [['stickSize',80,125],['stickOpacity',35,100]]){
    const value=saved?.[key];
    if(Number.isInteger(value) && value>=min && value<=max)preferences[key]=value;
  }
} catch {}
function applyInterfaceSettings(body=document.body){
  body.dataset.hints=preferences.hints?'on':'off';
  body.dataset.effects=String(preferences.effects);
  body.dataset.stick=preferences.stickRight?'right':'left';
  body.style.setProperty('--stick-scale',preferences.stickSize/100);
  body.style.setProperty('--stick-opacity',preferences.stickOpacity/100);
}
applyInterfaceSettings();

const outfitKey=progressPrefix+'outfit.1';
const outfitOptions={scarf:['信号红','极光青','星芒金'],trail:['赤焰','紫电','冰蓝'],voice:['清哨','木笛','晶铃']};
const voyageStyles=[
  {name:'航标青焰',slot:'trail',milestone:'arrival',goal:'首次抵达内核',steps:3,cost:90},
  {name:'归航和声',slot:'voice',milestone:'clear',goal:'首次击破终局首领',steps:4,cost:140},
  {name:'双星流金',slot:'trail',milestone:'arrows',goal:'用两种不同的箭各击破一位首领',steps:2,cost:180},
  {name:'星云玫瑰',slot:'trail',milestone:'bosses',goal:'集齐 6 枚不同的首领勋章',steps:6,cost:220},
  {name:'流星蜜金',slot:'trail',track:'leap',goal:'镜舱 · 星桥',steps:24,cost:120},
  {name:'月海微光',slot:'trail',track:'mark',goal:'镜舱 · 潮痕',steps:18,cost:120},
  {name:'暮色极光',slot:'trail',track:'break',goal:'镜舱 · 止拍',steps:12,cost:120}
];
function availableOutfits(slot,styles){
  const earned=slot==='trail' && archiveEnabled?Object.keys(masteryAwards).map(arrowMastery)
    .filter(m=>m.count>=3).map(m=>m.award.trail):[];
  if(slot==='trail' && archiveEnabled){
    for(const [arrow,[,,trail]] of Object.entries(expertTrials))if(archiveFacts.has('expert/'+arrow))earned.push(trail);
    for(const [key,[name]] of Object.entries(dutyStyles))if(archiveFacts.has('watch-style/'+key))earned.push(name);
  }
  return [...outfitOptions[slot],...voyageStyles.filter(s=>s.slot===slot && styles.includes(s.name)).map(s=>s.name),...earned];
}
function readOutfit(fallback={}){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(outfitKey));}catch{saved=fallback;}
  return Object.fromEntries(Object.entries(outfitOptions).map(([key,options])=>
    [key,availableOutfits(key,meta.styles).includes(saved?.[key])?saved[key]:options[0]]));
}

function changePreferences(values) {
  Object.assign(preferences,values);
  applyInterfaceSettings();
  sound.applyPreferences();
  try {localStorage.setItem(preferencesKey,JSON.stringify(preferences));return true;}
  catch {return false;}
}

// Enemies are shared by targeting, chaining and return-hit bookkeeping. Persist their
// indices so all these references point to the same restored enemy objects.
const arrowTargets=['goal','last','tetherFirst','firstWindowHit','sweepFirst'], arrowGroups=['visited','chain','hit','block','crossPending','returnDamaged','recallTargets','windowTargets','windowThreats'];
function packArrow(flight=a) {
  const arrow={...flight};
  const ids=new Map(es.map((enemy,i)=>[enemy,i]));
  for(const key of arrowTargets)if(flight[key]!=null)arrow[key]=ids.get(flight[key]);
  for(const key of arrowGroups)if(flight[key])arrow[key]=Array.from(flight[key],enemy=>ids.get(enemy));
  return arrow;
}
function unpackArrow(stored,enemies) {
  const arrow={energy:0,hops:0,...stored};
  for(const key of arrowTargets)if(stored[key]!=null)arrow[key]=enemies[stored[key]];
  for(const key of arrowGroups)if(stored[key])arrow[key]=new Set(stored[key].map(i=>enemies[i]));
  return arrow;
}
function captureVoyage() {
  const stage=doorway?'hub':pendingReward?'reward':'battle';
  const data={version:2,voyageId,savedAt:Date.now(),stage,room:n,seed,rng,health,elapsed,owned,logs,voyageStats:{...voyageStats},silenceLevel,sectorClean,
    ...(bossRoster?{bossRoster:[...bossRoster]}:{}),sector,dockLayout,coreLayout,roomVersion,threatVersion,voyageTunings,voyageMirror,voyageArrow,voyageForm,voyagePerfect,standardExclusives,voyagePoolVersion,route,completedRoutes,node:nodeId,crystals,echoCharges,exitsEcho,runEchoes,rewardHistory,pilot:p,time:t,facingLeft:pilotFacingLeft};
  if(bossRoster && bossRulesVersion)data.bossRulesVersion=bossRulesVersion;
  if(dailyMode)data.dailyVersion=1;
  if(weeklyMode)data.weeklyVersion=1;
  if(trialDraft)data.trialDraft=trialDraft;
  if(stage==='hub'){
    data.hall={target:hall.target?.key??null,entering:hall.entering?.key??null,entryTime:hall.entryTime};
  }else if(stage==='reward'){
    data.reward=pendingReward;
    if(encounter)data.encounter=encounter;
  }else{
    data.encounter=encounter;
    // A checkpoint can precede the draw that prunes expired trails.
    data.battle={wave,reserve:waveReserve,mirror,inv,fast,catchStreak,resonanceUntil,hitstopRemaining,enemies:es,shots,arrow:packArrow(),metrics:m,fx,
      wake:arrowWake.slice(-256),bursts:arrowBursts,remainder:frameRemainder,endEffectTime};
    if(twinArrow){data.battle.twinArrow=packArrow(twinArrow);data.battle.twinWake=twinWake.slice(-256);}
  }
  return data;
}
function legacyBerthNotice(data,node){
  return data.sector===1 && savedDockLayout(data)===1 && node?.layer===2 && data.reward?.kind==='notice';
}
function savedDockLayout(data){
  return data.dockLayout??(data.sector===1?1:2);
}
function savedCoreLayout(data){
  const inTrial=data.sector===2 || (data.stage==='hub' && data.sector===1 && data.room===carrierRoom);
  return data.coreLayout??(inTrial?1:2);
}
function recoverArrowUnlocks(data){
  if(dailyMode)return;
  const outerReceipt=data.stage==='hub' || (data.stage==='reward' && ['module','notice'].includes(data.reward.kind));
  const pastOuter=data.sector>0 || (outerReceipt && data.room===(data.bossRoster?.[0]??sectorPlans[0].bossRoom) &&
    data.node===generateChart(data.seed,0,savedDockLayout(data),savedCoreLayout(data),data.roomVersion??0,data.silenceLevel??0,data.bossRoster,data.bossRulesVersion).boss);
  if((pastOuter || data.voyageArrow==='双生') && !knowsTwinArrow())rememberOuterVictory();
  const pastCarrier=data.sector>=2 || (data.sector===1 && data.room===(data.bossRoster?.[1]??carrierRoom) && data.stage!=='battle');
  if((pastCarrier || data.voyageArrow==='重鸣') && !knowsHeavyArrow())rememberCarrierVictory();
  if((data.voyageArrow==='静默' || (data.sector===finaleSector && data.room===(data.bossRoster?.[finaleSector]??sectorPlans[finaleSector].bossRoom) && data.stage==='reward')) && !knowsSilentArrow()){
    coreVictory=true;saveVictory(silentArrowKey);
  }
}
function validVoyage(data) {
  const uint=v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff;
  const between=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const index=(v,length)=>between(v,0,length-1);
  const positive=v=>Number.isFinite(v)&&v>=0;
  const point=v=>v && Number.isFinite(v.x)&&Number.isFinite(v.y);
  const list=(v,limit,valid)=>Array.isArray(v)&&v.length<=limit&&v.every(valid);
  if(!data || !validTunings(data.voyageTunings??[]))return false;
  if(!weeklyMode && data.weeklyVersion!==undefined)return false;
  if(dailyMode){
    const profile=weeklyMode?weeklyProfile(data.seed):null;
    if(weeklyMode && (!profile || !data.bossRoster || data.weeklyVersion!==1 || !Array.isArray(data.owned) ||
      data.owned[0]!==profile.module))return false;
    if(data.dailyVersion!==1 || !dailyDate(data.seed) || data.roomVersion!==1 || data.dockLayout!==2 || data.coreLayout!==2 ||
      data.threatVersion!==1 || data.voyagePoolVersion!==dailyPoolVersion || data.standardExclusives!==true ||
      data.rewardHistory?.version!==1 || data.silenceLevel!==0 || data.voyageArrow!==(profile?.arrow??'标准') ||
      data.voyageForm!==0 || data.voyageMirror?.length!==0 || data.voyageTunings?.length!==0)return false;
    if(data.node===null && (data.health!==6 || data.crystals!==0 || data.owned?.length!==(weeklyMode?1:0)))return false;
  }else if(data.dailyVersion!==undefined)return false;
  const {voyageArrow:type='标准',voyagePoolVersion:version=1}=data;
  if(!between(version,1,currentPoolVersion) || (version>=7 && !(data.bossRulesVersion>=26)))return false;
  if((['共振','静默'].includes(type) && version<5) || !between(data.voyagePerfect??0,0,100))return false;
  if(!Object.keys(arrowTypes).includes(type) || (data.standardExclusives!==undefined && typeof data.standardExclusives!=='boolean'))return false;
  const allowed=id=>playableModuleIds.has(id) && inPoolVersion(id,version) && (type!=='静默' || !needsJumpTarget.has(id)) && (!moduleCatalog[id].arrow || moduleCatalog[id].arrow===type) &&
    (moduleCatalog[id].arrow!=='标准' || data.standardExclusives===true) && (!tuningIds.includes(id) || data.voyageTunings?.includes(id));
  if(data.version!==2 || !positive(data.savedAt) || data.savedAt>8.64e15 ||
    (data.voyageId!==undefined && (typeof data.voyageId!=='string' || !data.voyageId.length || data.voyageId.length>80)) ||
    !uint(data.seed) || !uint(data.rng) || !positive(data.time) || !positive(data.elapsed) ||
    !voyageOrder(data.bossRulesVersion).includes(data.sector) || !list(data.owned,60,allowed) ||
    !list(data.logs,data.bossRulesVersion>=25?128:60,s=>typeof s==='string') || !uint(data.crystals) || !between(data.echoCharges,0,9) ||
    typeof data.exitsEcho!=='boolean' || !uint(data.runEchoes) || !between(data.room,-1,names.length-1) ||
    !point(data.pilot) || typeof data.facingLeft!=='boolean')return false;
  if(!validRelics(data))return false;
  if(data.owned.filter(id=>id===moduleEffects.shield).length>1)return false;
  if(!validMirror(data.voyageMirror??[]))return false;
  if(data.voyageStats!==undefined && !validVoyageStats(data.voyageStats))return false;
  if(['finals','moment','kills','precise','bossResults'].some(key=>data.voyageStats?.[key]!==undefined) && !(data.bossRulesVersion>=10))return false;
  if(data.voyageStats?.bossResults?.some(row=>!row.won || (!data.bossRoster?.includes(row.room) && !(data.bossRulesVersion>=25 && row.room===relayBossRoom))))return false;
  const versionedRooms=data.roomVersion??0,variant=rotationRoom(data.room);
  const guard=data.room===sentinelRoom,long=data.bossRulesVersion>=25;
  const order=voyageOrder(data.bossRulesVersion),relay=data.room>=relayRoom;
  if((long && (!data.bossRoster || savedDockLayout(data)!==2 || savedCoreLayout(data)!==2)) ||
    (relay && (!long || data.sector!==relaySector)))return false;
  if(data.room>=dualRailRoom && !(data.bossRulesVersion>=27))return false;
  if(guard && (!(data.bossRulesVersion>=24) || data.sector!==finaleSector))return false;
  const composed=data.room>=templateRoomStart && !variant && !guard && !relay;
  if(!validBossRoster(data.bossRoster,data.seed) || (data.bossRoster && !versionedRooms))return false;
  if(data.bossRulesVersion!==undefined && (!between(data.bossRulesVersion,1,currentBossRules) || dailyMode))return false;
  const silence=data.silenceLevel??0;
  const form=data.voyageForm??0;
  if(!index(form,arrowForms[type].length) || !validSilence(silence) || ((silence>0 || form>0) && (!archiveEnabled || versionedRooms!==1)) ||
    (data.sectorClean!==undefined && typeof data.sectorClean!=='boolean'))return false;
  if(![0,1].includes(data.threatVersion??0) || ![0,1].includes(versionedRooms))return false;
  const maxHp=capacity(data.owned,data.voyageMirror??[]);
  const history=data.rewardHistory;
  if(data.voyageStats?.refitBonus!==undefined && (!(data.bossRulesVersion>=18) ||
    !['fork','relay'].includes(history?.refit)))return false;
  const distinct=(ids,limit,test)=>list(ids,limit,test) && new Set(ids).size===ids.length;
  if(history!==undefined && (!history || !uint(history.screens) || typeof history.seenLegendary!=='boolean' ||
    typeof history.prepClaimed!=='boolean' || !list(history.activated,cards.filter(c=>c.quality==='legendary').length,id=>playableModuleIds.has(id) && inPoolVersion(id,version) && moduleCatalog[id].quality==='legendary') ||
    new Set(history.activated).size!==history.activated.length))return false;
  if(!validEvolutions(data) || !validAwakening(data))return false;
  if(data.voyageStats?.evolutionStats!==undefined && (!(data.bossRulesVersion>=29) ||
    !validEvolutionStats(data.voyageStats.evolutionStats,(history?.evolutions??[]).map(id=>evolvedSkills[id][0]))))return false;
  if(history?.version!==undefined && history.version!==1)return false;
  if(history?.contract!==undefined && (!(data.bossRulesVersion>=8) || !(data.bossRulesVersion>=9?
    Object.hasOwn(fieldDeals,history.contract):['lab','trader'].includes(history.contract))))return false;
  if(history?.refit!==undefined && (!(data.bossRulesVersion>=7) || !supportsRefit(history.refit,type,data.owned)))return false;
  if(data.voyageStats?.finals?.twins && (!(data.bossRulesVersion>=13) || history?.refit!=='twins'))return false;
  if(history?.refitDrafts!==undefined && (!(data.bossRulesVersion>=13) || !history.refit ||
    data.sector<1 || !between(history.refitDrafts,1,2)))return false;
  if(!(data.bossRulesVersion>=5) && data.voyageMirror?.some(id=>id!=='hull' && id!=='crystal'))return false;
  for(const key of ['redraw','discount']){
    const used=history?.[key+'At'];
    if(used!==undefined && (history.version!==1 || !between(order.indexOf(used),0,order.indexOf(data.sector)) || order.indexOf(used)>=mirrorLevel(key,data.voyageMirror??[])))return false;
  }
  if(history?.version===1 && (!distinct(history.seen,cards.length,allowed) ||
    !distinct(history.banished,cards.length,id=>history.seen.includes(id))))return false;
  if(history?.version!==1 && (history?.seen!==undefined || history?.banished!==undefined))return false;
  if(history?.reserved!==undefined && (!(data.bossRulesVersion>=7) || !history.seen?.includes(history.reserved) ||
    history.banished.includes(history.reserved) || moduleCatalog[history.reserved].quality==='legendary'))return false;
  if(!between(data.health,1,maxHp) || !between(data.pilot.hp,1,maxHp))return false;
  if(composed?(versionedRooms!==1 || data.room!==templateRoomStart+data.sector):!guard && !variant && !relay && data.room>=galleryRoom && data.sector!==2)return false;
  // The route has to follow the hidden chart, door by door, from the sector entrance.
  if(data.dockLayout!==undefined && ![1,2].includes(data.dockLayout))return false;
  if(data.coreLayout!==undefined && ![1,2].includes(data.coreLayout))return false;
  const chart=generateChart(data.seed,data.sector,savedDockLayout(data),savedCoreLayout(data),versionedRooms,silence,data.bossRoster,data.bossRulesVersion);
  if(!validChartTrail(chart,data.route))return false;
  const prior=data.completedRoutes===undefined?[]:data.completedRoutes;
  if(!Array.isArray(prior) || prior.length!==order.indexOf(data.sector) || !prior.every((trail,i)=>{
    const previous=generateChart(data.seed,order[i],savedDockLayout(data),savedCoreLayout(data),versionedRooms,silence,data.bossRoster,data.bossRulesVersion);
    return validChartTrail(previous,trail) && previous.boss!==null && trail.at(-1)===previous.boss;
  }))return false;
  const node=data.route.length?chart.nodes[data.route.at(-1)]:null;
  const fight=node?.type==='event'?node.event:node;
  if((composed || node?.formation!==undefined || variant || (data.bossRoster && node?.type==='boss')) && data.room!==fight?.room)return false;
  if(variant && (node?.type!=='boss' || !data.bossRoster || data.room!==data.bossRoster[data.sector]))return false;
  if(data.sector>=2 && savedDockLayout(data)!==2)return false;
  if(data.sector===finaleSector && savedCoreLayout(data)!==2)return false;
  if(data.node!==(node?node.id:null) || (data.sector>0 && !node))return false;
  if(data.sector>0){
    if(combatKinds.has(node.type)){
      if(data.room!==node.room || (data.stage!=='hub' && data.encounter?.type!==node.type))return false;
    }else if(node.type==='event'){
      const fight=node.event.kind==='ambush'?'ambush':node.event.story===1?'distress':null;
      if(data.room!==-1 && (!fight || data.room!==node.event.room || (data.stage!=='hub' && data.encounter?.type!==fight)))return false;
      if(data.room===-1 && (data.encounter || data.stage==='battle'))return false;
    }else if(data.room!==-1 || data.encounter || data.stage==='battle')return false;
    if(data.encounter && data.encounter.layer!==node.layer)return false;
  }
  const affixes=data.bossRulesVersion>=24?eliteAffixes.concat(regionalAffixes[data.sector]??[]):versionedRooms?eliteAffixes:originalAffixes;
  const regional=!!(data.bossRulesVersion>=24 && regionalGroupAt(data.sector,node?.formation));
  const validEncounter=e=>e && ['battle','elite','challenge','boss','ambush','distress'].includes(e.type) &&
    (e.openingSeen===undefined || (e.type==='boss' && typeof e.openingSeen==='boolean')) &&
    e.formation===fight?.formation && e.terrain===fight?.terrain &&
    (!composed || (e.layer===node.layer && (node.type==='event'?e.type===(fight.kind==='ambush'?'ambush':'distress'):e.type===node.type) && e.affix===(node.affix??null))) &&
    (e.threat==null || (e.type==='battle' && e.threat===threatFor(node,data.seed,data.sector,data.threatVersion))) &&
    between(e.layer,1,chart.steps) && (e.affix===null||affixes.includes(e.affix) && (!regionalAffixTips[e.affix] || node?.affix===e.affix)) &&
    (e.rule===null||challengeRules.includes(e.rule)) && (e.band===null||index(e.band,bands.length)) &&
    between(e.density,0,Math.max(12,prior.reduce((sum,trail)=>sum+trail.length,chart.steps-1))) && Number.isFinite(e.hpScale) && e.hpScale>0 && e.hpScale<=3;
  const validChoice=c=>{
    if(!c || typeof c!=='object')return false;
    if(c.relicDone!==undefined && (version!==8 || c.relicDone!==true || c.kind!=='notice' || node.type!=='boss' || data.sector===finaleSector))return false;
    if(c.relicSold!==undefined && (version!==8 || c.relicSold!==true || !(c.kind==='shop' ||
      (data.sector===finaleSector && (c.kind==='prep' || c.back==='prep')))))return false;
    if([c.memberUsed,c.boughtModule,c.excludeEcho].some(v=>v!==undefined && (version!==8 || v!==true || c.kind!=='shop')))return false;
    if(version===8 && c.forged && (c.boughtModule || (node.type==='prep' && [0,finaleSector].includes(data.sector))))return false;
    const offerLimit=version===8 && history.relics.diceAt===data.sector && c.kind==='module'?4:3;
    const visible=c.kind==='shop' && Array.isArray(c.stock)?c.stock.map(item=>item?.id):c.options;
    if(c.fresh!==undefined && (history?.version!==1 || !Array.isArray(visible) ||
      !distinct(c.fresh,offerLimit,id=>visible.includes(id) && history.seen.includes(id))))return false;
    const available=id=>allowed(id) && !history?.banished?.includes(id);
    if(c.forged!==undefined && (!(data.bossRulesVersion>=6) || c.forged!==true ||
      !(c.kind==='shop' || c.kind==='prep' || c.back==='prep')))return false;
    if(c.prepExtra!==undefined && (!(data.bossRulesVersion>=23) || c.prepExtra!==true || data.sector<2 ||
      node.type!=='prep' || !(c.kind==='prep' || (c.back==='prep' && ['retune','upgrade'].includes(c.kind)))))return false;
    switch(c.kind){
      case 'relic':return version===8 && typeof c.note==='string' && data.encounter?.type===node.type &&
        relicRoom(node,data.route,data.seed,data.sector,chart);
      case 'module':return distinct(c.options,offerLimit,available) && (c.note===undefined||typeof c.note==='string') &&
        (c.eliteUsed===undefined || (c.eliteUsed===true && data.bossRulesVersion>=8 && node.type==='elite' && c.tier==='elite')) &&
        (c.peak===undefined || (history?.version===1 && offerGrades.legendary.includes(c.peak))) &&
        (history?.version===1 ? (Array.isArray(c.fresh) && c.options.every(id=>history.seen.includes(id)) &&
          rewardTiers.includes(c.tier) && (c.band===null || index(c.band,bands.length)) &&
          (c.tier!=='roots' || (c.options.length===3 && moduleRoots.every((id,i)=>c.options[i]===id)))) : c.tier===undefined) &&
        (c.locked===undefined || (c.tier && c.tier!=='roots' && c.options.includes(c.locked))) &&
        (c.final===undefined||(c.final===true&&node.type==='boss')) &&
        (c.next===undefined||(c.next==='prep'&&node.type==='prep'));
      case 'notice':return typeof c.text==='string' && (c.final===undefined||(c.final===true&&node.type==='boss'));
      case 'shop':return (node.type==='shop'||node.type==='event') && typeof c.healed==='boolean' && (c.merchant===undefined||c.merchant===true) &&
        (c.scrapped===undefined || (data.bossRulesVersion>=6 && c.scrapped===true)) &&
        (c.showcase===undefined || (data.bossRulesVersion>=6 && data.sector>0 && (c.showcase===null ||
          (available(c.showcase?.id) && moduleCatalog[c.showcase.id].quality==='legendary' &&
            c.showcase.price===(data.sector===1?12:15) && typeof c.showcase.sold==='boolean')))) &&
        list(c.stock,3,item=>item && available(item.id) && between(item.price,1,20) && typeof item.sold==='boolean' &&
          ['sale','held'].every(k=>item[k]===undefined || (data.bossRulesVersion>=7 && item[k]===true))) &&
        (version!==8 || c.stock.filter(item=>item.sold).length+Number(!!c.showcase?.sold)<=Number(!!c.boughtModule)) &&
        (c.released===undefined || (data.bossRulesVersion>=7 && c.released===true));
      case 'repair':case 'prep':return node.type===c.kind;
      case 'upgrade':return c.back===node.type && ['repair','prep'].includes(c.back) &&
        (version!==8 || (!c.forged && c.back==='prep' && freePrepUpgrade(data.sector,data.owned.length,version)));
      case 'retune':return c.back==='prep' && node.type==='prep' && (c.from===undefined||data.owned.includes(c.from));
      case 'story':return node.type==='event' && index(c.story,eventStories.length) &&
        (c.fragment===undefined || (c.story===2 && index(c.fragment,loreLines.length))) &&
        (c.options===undefined || (c.story===0 && list(c.options,2,id=>(history?.version===1?available(id):playableModuleIds.has(id)) &&
          moduleCatalog[id].kind==='distortion' && canTakeModule(moduleCatalog[id],data.owned,data.voyageArrow)) && new Set(c.options).size===c.options.length));
      case 'ambush':case 'crate':return node.type==='event';
    }
    return false;
  };
  if(data.stage==='hub'){
    const h=data.hall,doors=warpFrom(chart,node)?['warp']:node?node.exits:['launch'];
    return doors.length>0 && (node || data.room===-1) && h && [h.target,h.entering].every(key=>key===null||doors.includes(key)) &&
      positive(h.entryTime);
  }
  if(!node)return false;
  if(data.stage==='reward'){
    if(!validChoice(data.reward) || (data.encounter!==undefined && !validEncounter(data.encounter)))return false;
    if(data.sector===0)return true;
    const kind=data.reward.kind;
    if(guard)return kind==='notice' && data.encounter?.type==='elite';
    if(data.encounter)return kind==='relic' || (node.type==='boss'?kind==='notice':kind==='module' || (kind==='notice' && (node.type==='challenge' || legacyBerthNotice(data,node))));
    if(node.title==='失真交易' && kind==='crate'){
      const pool=sectorCards(data.sector,data.voyageTunings??[],type,version).filter(c=>inRewardPool(c,history,data.bossRulesVersion??0));
      return data.health<=2 || !canTradeDistortion(pool,data.owned,type);
    }
    if(node.type==='event')return kind==='notice' || kind===({story:'story',merchant:'shop',crate:'crate',ambush:'ambush'}[node.event.kind]);
    if(kind==='module')return data.sector===finaleSector && node.type==='prep' && data.reward.next==='prep';
    return ['shop','repair','prep','upgrade','retune'].includes(kind);
  }
  if(data.stage!=='battle' || !validEncounter(data.encounter) || !index(data.room,names.length))return false;
  const b=data.battle;
  const cover=deckForNode(data.seed,data.sector,node,data.bossRulesVersion);
  const outerOpening=outerOpeningWave(data.room,data.encounter,silence,data.trialDraft?.build??null);
  const groups=roomWaves(data.room,data.encounter.formation);
  if(!b || !between(b.wave,1,battleWaveCount(data.room,data.encounter.formation,node,data.bossRulesVersion??0)) || typeof b.mirror!=='boolean' || (composed && b.mirror!==roomMirrored(data.seed,data.room)) ||
    ![b.inv,b.fast,b.remainder,b.endEffectTime].every(positive) || !b.metrics ||
    !['hurt','fire','active','back','passive','returnActive','boosts','breaks'].every(k=>uint(b.metrics[k])) ||
    (b.metrics.system!==undefined && !uint(b.metrics.system)) ||
    (b.metrics.casts!==undefined && (!(data.bossRulesVersion>=11) || data.encounter.type!=='battle' || !uint(b.metrics.casts))) ||
    (b.metrics.bossMoves!==undefined && (!variant || !uint(b.metrics.bossMoves))) ||
    (b.metrics.fireLocks!==undefined && !variant) ||
    (b.metrics.recallWindows!==undefined && !validRecallWindows(b.metrics.recallWindows)) ||
    (b.metrics.effectiveRecalls!==undefined && (!b.metrics.recallWindows || !between(b.metrics.effectiveRecalls,0,b.metrics.active))) ||
    (b.metrics.closeReturns!==undefined && (!(data.bossRulesVersion>=23) || data.encounter.type!=='battle' ||
      !between(b.metrics.closeReturns,0,b.metrics.effectiveRecalls??b.metrics.active))) ||
    (b.metrics.comparisonUses!==undefined && !uint(b.metrics.comparisonUses)) ||
    (b.metrics.rearReachedAt!==undefined && (data.room!==regentRoom || !comparisonMode || (b.metrics.rearReachedAt!==null &&
      (!positive(b.metrics.rearReachedAt) || b.metrics.rearReachedAt>data.time+1e-8)))) ||
    (b.metrics.firstUseBehind!==undefined && (data.room!==regentRoom || !comparisonMode || typeof b.metrics.firstUseBehind!=='boolean')) ||
    (b.metrics.mainHit!==undefined && typeof b.metrics.mainHit!=='boolean') ||
    (b.metrics.refitUsed!==undefined && (!history?.refit || b.metrics.refitUsed!==true)) ||
    !validRefitProgress(data,b.metrics,history?.refit,point) ||
    (b.metrics.refitAt!==undefined && (!(data.bossRulesVersion>=12) || !b.metrics.refitUsed ||
      !Number.isFinite(b.metrics.refitAt) || b.metrics.refitAt<0 || b.metrics.refitAt>data.time+.00500001)) ||
    (b.metrics.advancedReady!==undefined && (!(data.bossRulesVersion>=8) || !b.metrics.refitUsed ||
      !advancedRefits[history.refit] || !positive(b.metrics.advancedReady) || b.metrics.advancedReady>data.time+2+1e-8)) ||
    (b.metrics.advancedUses!==undefined && (!between(b.metrics.advancedUses,1,2) || (!b.metrics.advancedReady &&
      (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed || !['trace','counter','rhythm'].includes(history.refit))))) ||
    (b.metrics.counterUntil!==undefined && (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed || history.refit!=='counter' ||
      !positive(b.metrics.counterUntil) || b.metrics.counterUntil>data.time+4+1e-8)) ||
    (b.metrics.rhythmUntil!==undefined && (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed || history.refit!=='rhythm' ||
      !positive(b.metrics.rhythmUntil) || b.metrics.rhythmUntil>data.time+
      (data.bossRulesVersion>=13 && growthCards('rhythm',data.owned).length>=2?5:3)+1e-8)) ||
    (b.metrics.residue!==undefined && (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed || history.refit!=='trace' ||
      !point(b.metrics.residue) || !positive(b.metrics.residue.next) || b.metrics.residue.next>data.time+.5+1e-8 || b.metrics.advancedUses===2)) ||
    (b.metrics.refitDamage!==undefined && (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed || !positive(b.metrics.refitDamage) || b.metrics.refitDamage>1e9)) ||
    (b.metrics.refitBlocks!==undefined && (!(data.bossRulesVersion>=9) || !b.metrics.refitUsed ||
      !(history.refit==='trace' || (data.bossRulesVersion>=13 && history.refit==='counter')) ||
      !between(b.metrics.refitBlocks,1,(history.refit==='counter'?2:1)*(b.metrics.refitPulses??1)))) ||
    (b.metrics.refitMarks!==undefined && (!(data.bossRulesVersion>=9) || history?.refit!=='relay' ||
      !between(b.metrics.refitMarks,1,b.metrics.refitPulses??b.metrics.advancedUses??0))) ||
    (b.metrics.precision!==undefined && (!(data.bossRulesVersion>=8) || !between(b.metrics.precision,0,3))) ||
    !validReturnStats(b.metrics) ||
    (!(data.bossRulesVersion>=9) && returnFields.some(key=>b.metrics[key]!==undefined)) ||
    (b.metrics.catches!==undefined && (!(data.bossRulesVersion>=9) || !uint(b.metrics.catches))) ||
    (b.metrics.precisionSlow!==undefined && (!(data.bossRulesVersion>=10) || !positive(b.metrics.precisionSlow) || b.metrics.precisionSlow>precisionDuration)) ||
    (b.metrics.series!==undefined && (!(data.bossRulesVersion>=10) || !validSeries(b.metrics.series,data.time))) ||
    !validFinaleBattle(data,b,type,history?.refit) ||
    (b.metrics.lineHits!==undefined && (!(data.bossRulesVersion>=9) || type!=='静默' || !uint(b.metrics.lineHits))) ||
    (b.metrics.lessonUntil!==undefined && (!(data.bossRulesVersion>=9) || !positive(b.metrics.lessonUntil) || b.metrics.lessonUntil>data.time+3.2+1e-8)) ||
    (b.metrics.grazeReady!==undefined && (!(data.bossRulesVersion>=8) || !positive(b.metrics.grazeReady) || b.metrics.grazeReady>data.time+1.2+1e-8)) ||
    (b.metrics.coverReady!==undefined && (!cover || !positive(b.metrics.coverReady) || b.metrics.coverReady>data.time+coverRecharge+1e-8)) ||
    (b.metrics.trace!==undefined && (!b.metrics.refitUsed || history?.refit!=='trace' || !point(b.metrics.trace) ||
      !positive(b.metrics.trace.until) || b.metrics.trace.until>data.time+(data.bossRulesVersion>=18?2.5:1.5)+1e-8)) ||
    (b.metrics.damage5!==undefined && !positive(b.metrics.damage5)) ||
    (b.metrics.starBursts!==undefined && (!data.owned.includes(moduleEffects.starRecall) || !list(b.metrics.starBursts,4,uint) || b.metrics.starBursts.length!==4)) ||
    ['coreShots','coreReturns','bellClears','pillarCrossings','restBreaks','restExpired','crossHits','mergeHits','twinCasts','dividedCasts','grabs','pullouts'].some(k=>b.metrics[k]!==undefined && !uint(b.metrics[k])) ||
    (b.metrics.pullouts??0)>(b.metrics.grabs??0) ||
    (b.metrics.momentumLinks!==undefined && (!data.owned.includes(moduleEffects.momentum) || !uint(b.metrics.momentumLinks))) ||
    (b.metrics.swaps!==undefined && (!data.owned.includes(moduleEffects.swap) || !uint(b.metrics.swaps))) ||
    (b.metrics.swapReady!==undefined && (!data.owned.includes(moduleEffects.swap) || !positive(b.metrics.swapReady) || b.metrics.swapReady>data.time+swapCooldown+1e-8)) ||
    (b.metrics.ringBeat!==undefined && !between(b.metrics.ringBeat,0,2)) ||
    (b.metrics.stealCharges!==undefined && (!data.owned.includes(moduleEffects.stealBeat) || !between(b.metrics.stealCharges,0,3))) ||
    (b.metrics.chaseLinks!==undefined && (!data.owned.includes(moduleEffects.chase) || !between(b.metrics.chaseLinks,0,2) ||
      !positive(b.metrics.chaseUntil) || b.metrics.chaseUntil>data.time+3+1e-8)) ||
    (b.metrics.lastRing!==undefined && (!positive(b.metrics.lastRing) || b.metrics.lastRing>data.time+1e-9)) ||
    (b.metrics.bellReady!==undefined && (!positive(b.metrics.bellReady) || b.metrics.bellReady>data.time+3+1e-8)) ||
    (b.metrics.firstUse!==undefined && (!b.metrics.firstUse || typeof b.metrics.firstUse!=='object' || Array.isArray(b.metrics.firstUse) ||
      Object.entries(b.metrics.firstUse).some(([id,time])=>!Object.values(moduleEffects).includes(Number(id)) || !positive(time) || time>data.time+1e-9))) ||
    !Array.isArray(b.enemies) || !b.enemies.every(e=>point(e)&&index(e.type,hpTable.length)&&Number.isFinite(e.hp)&&positive(e.maxHp)&&positive(e.spawn)&&positive(e.next)&&Number.isFinite(e.angle) &&
      (e.avalancheAt===undefined||positive(e.avalancheAt)) &&
      (e.avalancheDamage===undefined||(e.avalancheAt!==undefined && e.avalancheDamage===7)) &&
      (e.tunedUntil===undefined||positive(e.tunedUntil)) &&
      (e.sweepOffline===undefined || (e.sweepOffline===true && data.bossRulesVersion>=3 && isFinalCore(e) && e.phase<3)) &&
      (e.listenUntil===undefined||(data.owned.includes(moduleEffects.lateBeat) && positive(e.listenUntil) && e.listenUntil<=data.time+2+1e-8)) &&
      (e.defeatedAt===undefined||(e.hp<=0 && positive(e.defeatedAt) && e.defeatedAt<=data.time+1e-8)) &&
      (e.firedAt===undefined||(positive(e.firedAt) && e.firedAt<=data.time+1e-8)) &&
      (e.echoFiredAt===undefined||(rotationActor(e) && positive(e.echoFiredAt) && e.echoFiredAt<=data.time+1e-8)) &&
      (e.stride===undefined||(positive(e.stride) && e.stride<1)) &&
      (e.steppedAt===undefined||(positive(e.steppedAt) && e.steppedAt<=data.time+1e-8)) &&
      (e.contactAt===undefined||(positive(e.contactAt) && e.contactAt<=data.time+1e-8)) &&
      (e.cutWind===undefined||(positive(e.cutWind) && e.cutWind<=1)) &&
      (e.etch===undefined||between(e.etch,1,2)) &&
      (e.relaySeal===undefined || (data.bossRulesVersion>=18 && history?.refit==='relay' && e.boss &&
        e.knot>data.time && point(e.relaySeal) && e.relaySeal.x>=0 && e.relaySeal.x<=16 &&
        e.relaySeal.y>=0 && e.relaySeal.y<=10 && between(e.relaySeal.layers,1,3))) &&
      (e.traceHit===undefined || (data.bossRulesVersion>=18 && b.metrics.trace && e.traceHit===true && !e.boss && !e.part)) &&
      (e.aftermarks===undefined||list(e.aftermarks,128,(at,i)=>positive(at) && at>=data.time-1e-8 && at<=data.time+.4+1e-8 && (!i || at>=e.aftermarks[i-1]))) &&
      (e.rests===undefined||(data.owned.includes(moduleEffects.rest) && list(e.rests,512,(at,i)=>positive(at) &&
        at>=data.time-1e-8 && at<=data.time+2+1e-8 && (!i || at>=e.rests[i-1])))) &&
      (e.elite===undefined || affixes.includes(e.elite)) &&
      (e.finalHeading===undefined || (e.boss && e.hp<=0 && Number.isFinite(e.finalHeading))) &&
      (e.silenceWing===undefined || (e.silenceWing===true && silence>=3 && e.type===0 && !e.bay && !e.elite && !e.boss)) &&
      (e.flanking===undefined || (e.flanking===true && e.type===0 && outerOpening===outerFlankWave && (b.wave===1 || e.hp<=0))) &&
      (e.crossfireLane===undefined || (e.type===0 && outerOpening===crossfireWave && index(e.crossfireLane,crossfireWave.reserve.length) && (b.wave===1 || e.hp<=0))) &&
      (e.resonanceShield===undefined || (versionedRooms===1 && !e.prism && !e.pillar && positive(e.resonanceShield))) &&
      (e.type!==hiveType || data.room===hatcheryRoom || data.room===lockdownRoom || (composed && data.sector===2)) &&
      (e.type!==beaconType || data.room===beaconRoom || data.room===lockdownRoom || (composed && data.sector===2)) &&
      (e.type!==catcherType || regional || (data.sector===2 && data.room===galleryRoom)) &&
      (e.type!==jammerType || regional || (data.sector===1 && data.room===freightRoom)) &&
      (e.type!==reflectorType || regional || (data.sector===1 && data.room===reflectorRoom)) &&
      (e.shieldDown===undefined || (e.type===reflectorType && e.shieldDown===true && data.owned.includes(18))) &&
      (e.pillar===undefined || (data.sector===finaleSector && between(e.pillar,1,2))) &&
      (e.rangAt===undefined || (e.pillar && positive(e.rangAt) && e.rangAt>=e.spawn && e.rangAt<=data.time)) &&
      (e.relayPost===undefined || (composed && e.relayPost===true && e.prism===true && e.type===9 && e.spawn===0 && e.hp===1 && e.maxHp===1)) &&
      ((e.type!==regentType && (e.prism===undefined || e.relayPost)) || data.room===regentRoom) &&
      ((e.type!==carrierType && e.bay===undefined) || data.room===carrierRoom)) ||
    !list(b.shots,256,e=>point(e)&&Number.isFinite(e.angle)&&positive(e.speed) &&
      (e.graze===undefined || (data.bossRulesVersion>=8 && ['far','near','done'].includes(e.graze))) &&
      (e.sourceType===undefined || index(e.sourceType,labels.length)) &&
      (e.salvo===undefined || (e.salvo===true && b.metrics.core?.plan==='双发齐射' && !!b.metrics.core.salvo)) &&
      (e.attack===undefined || ['点射','扇射','扫射','重炮','回声齐射','弹幕'].includes(e.attack)) &&
      (e.reflected===undefined || (e.reflected===true && (cover?.zone===2 ||
        (data.bossRulesVersion>=2 && data.room===firstRotationRoom+tideBoss-firstRotationType && e.speed===7))))) ||
    !list(b.fx,256,e=>point(e)&&typeof e.msg==='string'&&positive(e.end) &&
      (e.regionBlast===undefined || (data.bossRulesVersion>=24 && [1.45,2.35,3.5].includes(e.regionBlast))) &&
      (e.kind!=='pulse' || (data.bossRulesVersion>=11 && e.end<=data.time+.24+1e-8 &&
        (([1.6,1.8,2.5].includes(e.radius) && ['#79ffdd','#ffcc7a'].includes(e.ink)) ||
         (data.bossRulesVersion>=18 && history?.refit==='relay' && [2.5,3.5].includes(e.radius) && e.ink==='#cd9bff') ||
         (data.bossRulesVersion>=18 && history?.refit==='fork' && e.radius===4 && e.ink==='#ffe584')))) &&
      (e.refit===undefined || (data.bossRulesVersion>=9 && e.refit===history?.refit))) ||
    !list(b.wake,256,e=>point(e)&&Number.isFinite(e.at)&&(e.energy===undefined||between(e.energy,0,maxEnergy))) ||
    !list(b.bursts,24,e=>point(e)&&Number.isFinite(e.at)&&Number.isFinite(e.heading) &&
      (!['splitRay','starRay'].includes(e.kind)||(Number.isFinite(e.fromX)&&Number.isFinite(e.fromY)))))return false;
  const tiles=composed?terrainElements(data.sector,data.encounter.terrain,b.mirror):[];
  const posts=b.enemies.filter(e=>e.relayPost),anchors=tiles.filter(tile=>tile.kind==='relay');
  if(posts.length!==anchors.length || !anchors.every(anchor=>posts.some(e=>e.x===anchor.x && e.y===anchor.y)))return false;
  if(!validSortie(data,node) || !validRotationBattle(data,b) || !validRegionalBattle(data,node))return false;
  const machines=b.enemies.filter(e=>e.type===mirrorMachineType);
  const echoes=b.enemies.filter(e=>e.elite==='回声');
  function validMirrorPath(path,minimum){
    return Array.isArray(path) && path.length>=minimum && path.length<=8192 &&
      path.every(v=>point(v) && v.x>=0 && v.x<=16 && v.y>=0 && v.y<=10);
  }
  if(machines.length && (machines.length!==1 || data.sector!==2 || (!regional && (data.room!==galleryRoom || b.wave<2 || (!long && b.wave!==2)))))return false;
  for(const enemy of b.enemies){
    if(enemy.nextPath!==undefined && (!(echoCarrier(enemy) || enemy.type===scribeBoss) || !validMirrorPath(enemy.nextPath,2)))return false;
    const echo=enemy.replay;
    if(echo===undefined)continue;
    if(!(echoCarrier(enemy) || enemy.type===scribeBoss) || !point(echo) || !validMirrorPath(echo.path,2) ||
      !between(echo.index,1,echo.path.length-1) || !positive(echo.start) || echo.start>data.time+mirrorWarningTime+1e-8 ||
      typeof echo.hit!=='boolean' || segmentDistance(echo,echo.path[echo.index-1],echo.path[echo.index])>1e-7)return false;
  }
  if(!validInnerBattle(data,node))return false;
  const tactics=b.metrics.tactics;
  if(data.bossRulesVersion>=22){
    if(!validTactics(tactics) || (b.metrics.attackAt!==undefined &&
      !(Number.isFinite(b.metrics.attackAt) && b.metrics.attackAt>=0 && b.metrics.attackAt<=data.time)))return false;
    const actor=b.enemies.find(e=>e.boss);
    if((tactics.engines+tactics.wagons+tactics.couplers && actor?.type!==trainBoss) ||
       (tactics.answers && actor?.type!==conductorBoss) ||
       tactics.engines+tactics.wagons+tactics.couplers+tactics.answers>(b.metrics.bossMoves??0))return false;
  }else if(tactics!==undefined)return false;
  const tethered=b.enemies.filter(e=>e.type===tetherType);
  const wings=b.enemies.filter(e=>e.silenceWing);
  if(wings.length>b.wave)return false;
  const echoSalvo=action=>silence>=8 && action==='回声齐射';
  if(tethered.length && (tethered.length!==2 || !regional && !isEscortBerth(data.sector,data.room,node)))return false;
  if(data.room===carrierRoom){
    const ships=b.enemies.filter(e=>e.type===carrierType),ship=ships[0];
    if(data.sector!==1 || node.type!=='boss' || ships.length!==1 || !ship.boss || ship.hp<=0 ||
       ship.maxHp!==(long?sortieBossHP(data.room):carrierHealth) || !between(ship.phase,1,2) || !uint(ship.turn) || !positive(ship.immune) ||
       typeof ship.charge!=='boolean' || (ship.shieldUntil!==undefined && !positive(ship.shieldUntil)) ||
       (ship.charge && ((!['装配','扇射'].includes(ship.action) && !echoSalvo(ship.action)) || !positive(ship.until) ||
         ship.interruptible!==(ship.action==='装配' || echoSalvo(ship.action)))))return false;
    const bees=b.enemies.filter(e=>e!==ship && !e.silenceWing && e.type!==capacitor),occupied=bees.filter(e=>e.hp>0).map(e=>e.bay);
    if(bees.some(e=>e.boss || e.type!==0 || !carrierBees.some(member=>member[3]===e.bay)) ||
       new Set(occupied).size!==occupied.length)return false;
  }
  if(data.room===regentRoom){
    const ruler=b.enemies.find(e=>e.type===regentType),prism=b.enemies.find(e=>e.prism===true);
    const guard=b.enemies.find(e=>e.type===2);
    if(b.enemies.filter(e=>e.type!==capacitor).length-wings.length!==3 || !guard || guard.boss || guard.prism!==undefined || guard.maxHp!==12 || !ruler?.boss || ruler.prism!==undefined ||
       !prism || prism.boss || prism.type!==9 || prism.hp!==1 || prism.maxHp!==1 ||
       ruler.x!==8 || ruler.y!==5.05 || prism.x!==(b.mirror?16-8.55:8.55) || prism.y!==2.72 ||
       ruler.maxHp!==(long?sortieBossHP(data.room):regentHealth) || ruler.hp<=0 || ruler.hp>ruler.maxHp || ruler.phase!==(ruler.hp<=ruler.maxHp/2?2:1) ||
       typeof ruler.charge!=='boolean' || !uint(ruler.turn) || !positive(ruler.immune) ||
       (ruler.phase===1?ruler.shieldUntil!==undefined:!positive(ruler.shieldUntil) || ruler.shieldUntil<wallShiftTime || ruler.shieldUntil>data.time+wallShiftTime+1e-8) ||
       (ruler.shieldFlash!==undefined && !positive(ruler.shieldFlash)) ||
       (ruler.charge && ((!['点射','扇射','重炮'].includes(ruler.action) && !echoSalvo(ruler.action)) || !positive(ruler.until))))return false;
  }
  if(data.sector===finaleSector && !variant && !guard){
    const cores=b.enemies.filter(e=>e.type===8),core=cores[0];
    if(node.type!=='boss' || cores.length!==1 || !isFinalCore(core) || core.maxHp!==(long?sortieBossHP(data.room):finalCoreHealth) ||
      core.hp<=0 || core.hp>core.maxHp || core.phase!==(core.hp>core.maxHp/2?1:core.hp>core.maxHp*.3?2:3) ||
      core.x!==(core.phase===1?8:coreStationX(b.mirror)) || core.y!==(core.phase===1?5:3.2) ||
      typeof core.charge!=='boolean' || !uint(core.turn) || !positive(core.immune) ||
      (core.phase===1?core.shieldUntil!==undefined:!positive(core.shieldUntil) || core.shieldUntil>data.time+1.5+1e-8) ||
      (core.charge && ((!['重炮','扫射'].includes(core.action) && !echoSalvo(core.action)) ||
        core.interruptible!==(core.action==='重炮' || echoSalvo(core.action)) || !positive(core.until))))return false;
    const pillars=b.enemies.filter(e=>e.pillar),others=b.enemies.filter(e=>e!==core && !e.pillar && e.type!==capacitor);
    if(core.pillar!==undefined || others.some(e=>e.boss || (e.type!==0 && !(e.type===9 && coreRelays.some(slot=>slot[3]===e.relaySlot)))) ||
      pillars.length!==(core.phase===3?2:0) || new Set(pillars.map(e=>e.pillar)).size!==pillars.length ||
      (core.phase===3 && others.some(e=>e.hp>0)) ||
      pillars.some(e=>{
        const spot=pillarPosition(e.pillar,b.mirror);
        return e.boss || e.type!==9 || e.hp!==1 || e.maxHp!==1 || e.x!==spot.x || e.y!==spot.y || e.spawn>data.time;
      }))return false;
  }
  if(b.reserve!==undefined){
    const member=v=>Array.isArray(v)&&v.length===3&&index(v[0],6)&&
      Number.isFinite(v[1])&&v[1]>=0&&v[1]<=16&&Number.isFinite(v[2])&&v[2]>=0&&v[2]<=10;
    const doubled=data.encounter.threat==='增援加倍';
    if(!list(b.reserve,doubled?8:4,member))return false;
    if(b.reserve.length && !doubled && (data.encounter.density<6||!(groups[b.wave-1]??(long && sortieGroup(data.seed,data.sector,node,data.room,data.encounter.formation,b.wave))).support)){
      const expected=coreReserve(data.bossRulesVersion,data.sector,data.room,data.encounter,b.wave) ??
        (b.wave===1?outerOpening?.reserve:null);
      if(expected?.length!==b.reserve.length ||
        !expected.every((member,i)=>member.every((value,j)=>value===b.reserve[i][j])))return false;
    }
  }
  const enemyId=id=>index(id,b.enemies.length);
  if((b.catchStreak!==undefined&&!between(b.catchStreak,0,2)) ||
     (b.resonanceUntil!==undefined&&(!positive(b.resonanceUntil)||b.resonanceUntil>data.time+3+1e-9)) ||
     (b.hitstopRemaining!==undefined&&(!positive(b.hitstopRemaining)||b.hitstopRemaining>.06)))return false;
  function validArrow(arrow){
    if(!point(arrow) || !['hand','out','wait','held','back'].includes(arrow.state) ||
      !arrowTargets.every(k=>arrow[k]==null||enemyId(arrow[k])) ||
      !arrowGroups.every(k=>arrow[k]==null||list(arrow[k],b.enemies.length,enemyId)))return false;
    if(arrow.wideRelic!==undefined && (version!==8 || arrow!==b.arrow || arrow.wideRelic!==true || !history.relics.slots.includes('wheel')))return false;
    if(arrow.relicEcho!==undefined && (version!==8 || arrow.relicEcho!==true || !history.relics.slots.includes('echo')))return false;
    if(arrow.observedWindows!==undefined && (!b.metrics.recallWindows || arrow!==b.arrow || !between(arrow.observedWindows,0,3)))return false;
    if(arrow.tideCue!==undefined && (!tideCueStages.includes(arrow.tideCue) || !b.metrics.recallWindows?.tide?.[arrow.tideCue]))return false;
    if(arrow.sweepCue!==undefined && (arrow!==b.arrow || !['shown','released','hit'].includes(arrow.sweepCue) ||
      !b.metrics.recallWindows?.cue?.[arrow.sweepCue]))return false;
    if(arrow.effectiveRecall!==undefined && (arrow!==b.arrow || arrow.effectiveRecall!==true ||
      arrow.recallKind!=='active' || !b.metrics.effectiveRecalls))return false;
    if(arrow.windowTargets!==undefined || arrow.windowThreats!==undefined){
      if(!arrow.observedWindows || !Array.isArray(arrow.windowTargets) || !Array.isArray(arrow.windowThreats) ||
        !arrow.windowThreats.every(id=>arrow.windowTargets.includes(id)))return false;
    }
    if(arrow.firstWindowHit!==undefined && !arrow.windowTargets?.includes(arrow.firstWindowHit))return false;
    if(arrow.sweepFirst!==undefined && (arrow!==b.arrow || !(data.bossRulesVersion>=5) || data.encounter.type!=='battle' ||
      ![b.arrow,b.twinArrow].some(f=>f?.deliberate && f.hit?.includes(arrow.sweepFirst))))return false;
    if(arrow.sweepPaid!==undefined && (arrow.sweepPaid!==true || arrow.sweepFirst===undefined))return false;
    if(arrow.quickdrawUsed!==undefined && (arrow.quickdrawUsed!==true || !data.owned.includes(moduleEffects.quickdraw)))return false;
    if(arrow.passes!==undefined && !between(arrow.passes,1,arrow.hit?.length??0))return false;
    if(arrow.finishes!==undefined && !between(arrow.finishes,1,arrow.passes??0))return false;
    if(arrow.lastBeat!==undefined && (arrow!==b.arrow || !(data.bossRulesVersion>=7) || arrow.lastBeat!==true))return false;
    if(arrow.precise!==undefined && (arrow!==b.arrow || !(data.bossRulesVersion>=8) || arrow.precise!==true))return false;
    if(arrow.hitWindows!==undefined && (arrow.firstWindowHit===undefined || !between(arrow.hitWindows,0,3)))return false;
    if(arrow.nextWindowSample!==undefined && (arrow.observedWindows===undefined || !positive(arrow.nextWindowSample) ||
      arrow.nextWindowSample>data.time+.05+1e-8))return false;
    if(arrow.sampledReturn!==undefined && (arrow.sampledReturn!==true || !Array.isArray(b.arrow.windowTargets)))return false;
    if(arrow.mirrorTrace!==undefined && ((!machines.length && !echoes.length && variant!==rotationBosses[scribeBoss-firstRotationType]) || !validMirrorPath(arrow.mirrorTrace,1) ||
      (arrow.state!=='back' && !(type==='双生' && arrow.state==='hand'))))return false;
    if(arrow.plateEnd!==undefined && (arrow.state!=='out' || type==='静默' || arrow.goal!=null || arrow.bend!=null ||
      !tiles.some(tile=>tile.kind==='plate') || !point(arrow.plateEnd) || arrow.plateEnd.x<0 || arrow.plateEnd.x>16 ||
      arrow.plateEnd.y<0 || arrow.plateEnd.y>10))return false;
    if(arrow.deflectTo!==undefined && (!point(arrow.deflectTo) || (!regional && data.room!==reflectorRoom) ||
      arrow.deflectTo.x<0 || arrow.deflectTo.x>16 || arrow.deflectTo.y<0 || arrow.deflectTo.y>10 ||
      !['out','wait'].includes(arrow.state) || arrow.goal!=null || b.enemies[arrow.last]?.type!==reflectorType ||
      !arrow.visited?.includes(arrow.last)))return false;
    if(arrow.tetherFirst!==undefined || arrow.tetherStrike!==undefined || arrow.tetherOpen!==undefined){
      if(arrow!==b.arrow || tethered.length!==2)return false;
      const flights=[b.arrow,b.twinArrow].filter(Boolean);
      if(arrow.tetherOpen!==undefined){
        if(arrow.tetherOpen!==true || arrow.tetherFirst!==undefined || arrow.tetherStrike!==undefined ||
          flights.every(f=>f.state==='hand'))return false;
      }else{
        const strike=arrow.tetherStrike,first=b.enemies[arrow.tetherFirst];
        if(!tethered.includes(first) || tethered.some(e=>e.hp<=0 || e.spawn>data.time) ||
          !flights.some(f=>f.state==='out' || f.state==='wait' || f.state==='held') ||
          !point(strike) || !Number.isFinite(strike.amount) || strike.amount<1 ||
          (strike.incidental!==undefined && (!(data.bossRulesVersion>=27) || strike.incidental!==true)) ||
          typeof strike.boost!=='boolean' || typeof strike.secondary!=='boolean' || (strike.secondary && type!=='双生'))return false;
      }
    }
    if(arrow.hullStress!==undefined || arrow.hullHitAt!==undefined || arrow.hullPierced!==undefined){
      const armor=hullArmor[b.enemies.find(enemy=>enemy.boss)?.type];
      if(arrow!==b.arrow || !(data.bossRulesVersion>=3) || !armor ||
        !positive(arrow.hullStress) || arrow.hullStress>armor.strength || !positive(arrow.hullHitAt) || arrow.hullHitAt>data.time+1e-8 ||
        (arrow.hullPierced!==undefined && arrow.hullPierced!==true))return false;
    }
    if((arrow.energy!==undefined&&!between(arrow.energy,0,maxEnergy)) ||
      (arrow.archiveMarks!==undefined && (arrow!==b.arrow || !uint(arrow.archiveMarks))) ||
      (arrow.recallKind!==undefined && (arrow!==b.arrow || !['active','passive','system'].includes(arrow.recallKind) || !(b.metrics[arrow.recallKind]>0))) ||
      (arrow.silentEnd!==undefined && (type!=='静默' || !point(arrow.silentEnd) || arrow.silentEnd.x<0 || arrow.silentEnd.x>16 || arrow.silentEnd.y<0 || arrow.silentEnd.y>10)) ||
      (type==='静默' && (arrow.state==='out' || arrow.state==='held') && !arrow.silentEnd) ||
      (arrow.piercedCount!==undefined && (type!=='静默' || !between(arrow.piercedCount,0,arrow.visited?.length??0))) ||
      (arrow.chargedLine!==undefined && arrow!==b.arrow) ||
      (arrow.pairedUsed!==undefined && (arrow.pairedUsed!==true || !data.owned.includes(moduleEffects.pairedMark))) ||
      ['splitPair','splitFour','threaded'].some(k=>arrow[k]!==undefined && (arrow[k]!==true || arrow!==b.arrow ||
        !(data.bossRulesVersion>=13) || history?.refit!==(k==='threaded'?'twins':'fork') || !b.metrics.refitUsed)) ||
      (arrow.splitTen!==undefined && (arrow.splitTen!==true || arrow!==b.arrow || !(data.bossRulesVersion>=18) ||
        history?.refit!=='fork' || !b.metrics.refitUsed)) ||
      (arrow.laidTrace!==undefined && (arrow.laidTrace!==true || arrow.state!=='back' || !(data.bossRulesVersion>=18) ||
        !b.metrics.trace || (arrow!==b.arrow && b.arrow.laidTrace))) ||
      (arrow.chasing!==undefined && (arrow.chasing!==true || !data.owned.includes(moduleEffects.chase) || !['out','wait'].includes(arrow.state))) ||
      (arrow.momentum!==undefined && (arrow.momentum!==true || !data.owned.includes(moduleEffects.momentum) || !['out','wait'].includes(arrow.state))) ||
      (arrow.ballast!==undefined && (arrow.ballast!==true || type!=='重鸣' || !data.owned.includes(moduleEffects.ballast))) ||
      (arrow.crushHits!==undefined && (type!=='重鸣' || !data.owned.includes(moduleEffects.crush) || !between(arrow.crushHits,1,arrow.hit?.length??0))) ||
      (arrow.pillarMask!==undefined && (data.sector!==finaleSector || !between(arrow.pillarMask,1,3) || !b.enemies.some(e=>e.pillar))) ||
      (arrow.hops!==undefined&&!uint(arrow.hops)) ||
      ['resonant','storedCutBoost','avalancheUsed','rewriteUsed','reboundUsed','aftermarkUsed','restUsed','returnCutUsed'].some(k=>arrow[k]!==undefined && typeof arrow[k]!=='boolean') ||
      (arrow.waitSince!==undefined && (arrow.state!=='wait' || !positive(arrow.waitSince) || arrow.waitSince>data.time)) ||
      (arrow.catchRemaining!==undefined&&(arrow.state!=='hand'||!positive(arrow.catchRemaining)||arrow.catchRemaining>perfectCatchWindow+1e-9)) ||
      (arrow.echoRemaining!==undefined && (!(data.bossRulesVersion>=11) || silence || arrow!==b.arrow ||
        arrow.state!=='hand' || !positive(arrow.echoRemaining) || arrow.echoRemaining>echoWindow+1e-9)) ||
      (arrow.echo!==undefined && (!(data.bossRulesVersion>=11) || silence || arrow!==b.arrow ||
        arrow.echo!==true || arrow.resonant || arrow.echoRemaining!==undefined)) ||
      (arrow.firstStrikeUsed!==undefined && (type!=='双生' || arrow.firstStrikeUsed!==true)) ||
      (arrow.crossPending!==undefined && (type!=='双生' || !data.owned.includes(moduleEffects.cross) || !Array.isArray(arrow.crossPending))) ||
      (arrow.returnDamaged!==undefined && (type!=='双生' || !data.owned.includes(moduleEffects.merge) || !Array.isArray(arrow.returnDamaged) ||
        !arrow.returnDamaged.every(id=>arrow.hit?.includes(id)))))return false;
    if(['out','wait','held'].includes(arrow.state) && (!Array.isArray(arrow.visited)||!Array.isArray(arrow.chain)))return false;
    if(arrow.state==='held'){
      const holder=b.enemies[arrow.last];
      if(holder?.type!==catcherType || holder.hp<=0 || holder.spawn>data.time || dist(arrow,holder)>.5+1e-8 ||
        arrow.goal!=null || arrow.bend!=null || !arrow.visited.includes(arrow.last) || !Number.isFinite(arrow.heldUntil) ||
        arrow.heldUntil<=data.time || arrow.heldUntil>data.time+gripDuration+1e-8)return false;
    }else if(arrow.heldUntil!==undefined)return false;
    if(arrow.state==='back' && (!Array.isArray(arrow.hit)||!Array.isArray(arrow.block)||!positive(arrow.returnRadius)))return false;
    if(arrow.recallTargets!==undefined && (arrow!==b.arrow || !Array.isArray(arrow.recallTargets) ||
      !(data.owned.includes(moduleEffects.wideTrack) || data.owned.includes(moduleEffects.starRecall)) ||
      new Set(arrow.recallTargets).size!==arrow.recallTargets.length ||
      arrow.recallTargets.some(i=>b.enemies[i].prism || b.enemies[i].pillar)))return false;
    if(arrow.state==='back' && (form || type!=='标准' || data.owned.includes(moduleEffects.wideTrack))){
      const seen=Math.min(3,b.arrow.recallTargets?.length??0);
      // With twins one arrow can auto-recall before the other lands its next hit.
      let count=type==='双生'?0:seen;
      while(count<=seen && arrow.returnRadius!==recallRadius(data.owned,type,count,form)*(b.arrow.wideRelic?2:1))count++;
      if(count>seen)return false;
    }
    const bend=arrow.bend;
    return bend==null || ([bend.start,bend.near,bend.far,bend.end].every(point) && list(bend.lengths,21,positive) &&
      bend.lengths.length===21 && between(bend.segment,1,20) && positive(bend.traveled));
  }
  if(!validArrow(b.arrow))return false;
  if(type!=='双生')return b.twinArrow===undefined && b.twinWake===undefined;
  if(!validArrow(b.twinArrow) || !list(b.twinWake,256,e=>point(e)&&Number.isFinite(e.at)&&(e.energy===undefined||between(e.energy,0,maxEnergy))))return false;
  const other=b.twinArrow;
  if(other.state==='held' && b.arrow.state==='held' && other.last===b.arrow.last)return false;
  if(other.firstStrikeUsed!==undefined || other.catchRemaining!==undefined || (b.arrow.catchRemaining!==undefined && other.state!=='hand'))return false;
  return !other.crossPending?.some(id=>b.arrow.crossPending?.includes(id));
}

let slotBaseline, saveIssue='', nextAutosave=0;
function readVoyage() {
  let raw;
  try {raw=localStorage.getItem(voyageKey);} catch {return {state:'unavailable'};}
  if(raw===null)return {state:'empty',raw};
  try {
    const data=JSON.parse(raw);
    if(validVoyage(data))return {state:'ready',data,raw};
    if(data && data.version===1)return {state:'legacy',raw};
  } catch {}
  return {state:'invalid',raw};
}
function claimVoyageSlot() {
  try {slotBaseline=localStorage.getItem(voyageKey);} catch {slotBaseline=undefined;}
  saveIssue='';
}
function writeVoyage(remove=false,leaving=false) {
  if(tourMode)return false;
  if(training || sparring)return false;
  nextAutosave=t+8;
  if(!remove && (!p || (!['hub','play','paused','end'].includes(phase) && !Object.hasOwn(baseFacilities,phase)) || (phase==='end'&&!pendingReward)))return false;
  let saved=false;
  try {
    const current=localStorage.getItem(voyageKey);
    if(current!==(slotBaseline??null)){
      saveIssue='另一页已更新航次，此页的进度无法写入。';return false;
    }
    const data=remove?null:captureVoyage();
    if(leaving && data?.trialDraft?.leaves!==undefined)
      data.trialDraft={...data.trialDraft,leaves:data.trialDraft.leaves+1};
    const raw=remove?null:JSON.stringify(data);
    if(remove)localStorage.removeItem(voyageKey);else localStorage.setItem(voyageKey,raw);
    slotBaseline=raw;saveIssue='';saved=true;retryDiscoveries();
  }catch{
    saveIssue='本次进度未能保存，请检查浏览器的本地存储空间或权限。';
  }
  if(!remove){
    if(saved && leaving && trialDraft?.leaves!==undefined)trialDraft.leaves++;
    storeTrialRun(undefined,saved && leaving);
    if(saved)autoSaveTrialJson();
  }
  return saved;
}
// Purchases and settlements share one wallet across tabs. On plain HTTP, an
// IndexedDB readwrite transaction provides the same serialization as Web Locks.
async function withEchoLock(action){
  let started=false;
  const run=()=>{if(!started){started=true;action();}};
  if(navigator.locks){
    try{await navigator.locks.request(metaKey,run);return;}
    catch(error){if(started)throw error;}
  }
  let open;
  try{open=indexedDB.open(metaKey,1);}catch{run();return;}
  open.onupgradeneeded=()=>open.result.createObjectStore('wallet');
  open.onerror=run;
  open.onsuccess=()=>{
    const db=open.result;
    try{
      const transaction=db.transaction('wallet','readwrite');
      transaction.objectStore('wallet').get(0).onsuccess=run;
      transaction.oncomplete=()=>db.close();
      transaction.onabort=()=>{db.close();run();};
    }catch{db.close();run();}
  };
}
// Persist the receipt together with the balance before clearing the checkpoint.
// A reload between those two writes can safely finish the same settlement again.
function settleVoyageEchoes(earned,won){
  let checkpoint;
  try{checkpoint=localStorage.getItem(voyageKey);}
  catch{
    if(meta.lastPaid===voyageId)return 0;
    if(typeof won==='boolean')storeTrialRun(won);
    meta.echoes+=earned;meta.lastPaid=voyageId;
    if(typeof won==='boolean')meta.rival=rivalAfterSettlement(meta.rival,won);
    if(comparisonMode || dailyMode){
      meta.journal=[journalEntry(won,earned),...meta.journal].slice(0,12);
      saveIssue='本场记录暂存在本页。';
    }
    return earned;
  }
  const balance=readMeta()??meta;
  if(comparisonMode)balance.journal=recentComparisons(balance.journal);
  if(checkpoint!==(slotBaseline??null)){
    Object.assign(meta,balance);saveIssue='另一页已更新航次。';return 0;
  }
  const paid=balance.lastPaid===voyageId?0:earned;
  if(typeof won==='boolean')storeTrialRun(won);
  const receipt={...balance,echoes:balance.echoes+paid,lastPaid:voyageId};
  if(typeof won==='boolean' && !balance.journal?.some(entry=>entry.id===voyageId)){
    // Persist the next target in the same receipt as the voyage payout.
    receipt.rival=rivalAfterSettlement(balance.rival,won);
    receipt.journal=[journalEntry(won,earned),...(balance.journal??[])].slice(0,12);
    if(archiveEnabled && balance.lastPaid!==voyageId){
      receipt.career=addCareer(balance.career??emptyCareer(),receipt.journal[0]);
    }
    if(archiveEnabled && won){
      receipt.bestRuns={...balance.bestRuns};
      updateBest(receipt.bestRuns,receipt.journal[0]);
    }
  }
  Object.assign(meta,receipt);
  try{localStorage.setItem(metaKey,JSON.stringify(receipt));}
  catch{saveIssue=comparisonMode?'本场对照记录暂存在本页。':'残响暂存于本页，航次存档已保留。';return paid;}
  try{localStorage.setItem(progressPrefix+'settled.'+voyageId,'1');}catch{}
  writeVoyage(true);return paid;
}
function restoreVoyage(slot) {
  if(slot.state!=='ready')return false;
  rememberTraining();
  const data=slot.data;
  slotBaseline=slot.raw;saveIssue='';
  seed=data.seed;rng=data.rng;elapsed=data.elapsed;health=data.health;owned=data.owned;logs=data.logs;
  voyageId=data.voyageId??('v2-'+data.seed+'-'+data.savedAt);
  sector=data.sector;dockLayout=savedDockLayout(data);coreLayout=savedCoreLayout(data);roomVersion=data.roomVersion??0;bossRoster=data.bossRoster??null;
  bossRulesVersion=bossRoster?(data.bossRulesVersion??0):0;
  silenceLevel=data.silenceLevel??0;
  sectorClean=data.sectorClean??(!data.route.length || (data.route.length===1 && data.stage==='battle' && data.battle.metrics.hurt===0) ||
    (data.voyageStats?.partial===false && data.voyageStats.hurt===0 && !data.battle?.metrics.hurt));
  chart=voyageChart(sector);route=data.route;nodeId=data.node;
  completedRoutes=data.completedRoutes??[];
  rewardHistory=data.rewardHistory??newRewardHistory();
  trialDraft=loadTrialDraft(data.trialDraft,nodeId!==null);
  if(trialDraft?.resumes!==undefined){
    const previous=sampleValue('run.'+voyageId)?.activity?.resumes;
    trialDraft.resumes=Math.max(trialDraft.resumes,Number.isSafeInteger(previous)?previous:0)+1;
  }
  voyageTunings=data.voyageTunings??[];
  voyageMirror=data.voyageMirror??[];
  voyagePerfect=data.voyagePerfect??0;
  voyageStats=data.voyageStats?{...data.voyageStats}:newVoyageStats(nodeId!==null);
  threatVersion=data.threatVersion??0;
  voyageArrow=data.voyageArrow??'标准';voyageForm=data.voyageForm??0;
  standardExclusives=data.standardExclusives??false;voyagePoolVersion=data.voyagePoolVersion??1;
  if(voyageForm>0)discover('memory/'+voyageArrow);
  if(voyageForm===2)discover('core-arrow/'+voyageArrow);
  recoverArrowUnlocks(data);
  crystals=data.crystals;echoCharges=data.echoCharges;exitsEcho=data.exitsEcho;runEchoes=data.runEchoes;
  revealed=false;bossPhase=0;encounter=data.encounter??null;
  document.getElementById('records').textContent=logs.join('\n');
  const node=currentNode();
  if(node && archiveEnabled){
    if(sector===2 || sector===finaleSector)discover('arrival/core');
    const cleared=completedRoutes.length+Number(node.type==='boss' && data.stage!=='battle');
    recoverArchive(voyageArrow,[...owned,...(rewardHistory.seen??[])],cleared,logs,silenceLevel,bossRoster,bossRulesVersion);
    if(cleared>completedRoutes.length && sectorClean)discover('achievement/clean');
    if(voyageStats.longest>=12)discover('achievement/chain');
    if(data.reward?.kind==='module')rememberModules(data.reward.options);
  }
  if(data.stage==='hub'){
    if(!node)enterBase(data);
    else{n=data.room;prepareSceneDeck(node);openExits(data);}
  }else if(data.stage==='reward'){
    n=data.room;resetSceneState();doorway=null;setDoorway([]);
    t=data.time;p=data.pilot;a={...p,state:'hand'};pilotFacingLeft=data.facingLeft;
    prepareSceneDeck(node);updateRoomHud();resizeArcadeSurface();
    phase='end';pendingReward=data.reward;
    prev=performance.now();resetForegroundClock(prev);
    if(legacyBerthNotice(data,node)){
      // The old berth already credited crystals and elite echoes before showing this notice.
      if(readMeta()?.lastPaid===voyageId){
        runEchoes+=5;endVoyage(true);return true;
      }
      pendingReward=moduleReward(node.type==='elite'?'elite':'normal',data.reward.text,node.band??null);
      writeVoyage();
    }
    showReward();draw();
  }else{
    n=data.room;resetSceneState();doorway=null;setDoorway([]);
    const b=data.battle;
    t=data.time;p=data.pilot;pilotFacingLeft=data.facingLeft;
    wave=b.wave;waveReserve=b.reserve??[];mirror=b.mirror;inv=b.inv;fast=b.fast;es=b.enemies;shots=b.shots;
    prepareBattleTerrain();
    catchStreak=b.catchStreak??0;resonanceUntil=b.resonanceUntil??0;hitstopRemaining=b.hitstopRemaining??0;
    a=unpackArrow(b.arrow,es);twinArrow=b.twinArrow?unpackArrow(b.twinArrow,es):null;m=b.metrics;fx=b.fx;boss=es.find(e=>e.type===8||e.boss)??null;
    arrowWake.push(...b.wake);if(b.twinWake)twinWake.push(...b.twinWake);arrowBursts.push(...b.bursts);endEffectTime=b.endEffectTime;
    openingPresented=!!boss;
    prepareRoomDeck(n);updateRoomHud();activateScene();resizeArcadeSurface();
    frameRemainder=b.remainder;
    navigationHint.textContent=m.lessonUntil>t && preferences.hints?sweepLesson:encounterHint();
    draw();
  }
  renderRouteMap();
  if(trialDraft?.resumes!==undefined)storeTrialRun();
  nextAutosave=t+8;
  return true;
}

// Only independent playtest voyages keep a history of the choices shown to the player.
let trialDraft=null;
const trialSources=['舱室奖励','商店','隐藏商人','失真回波'];
const trialNote=document.getElementById('trial-note');
const trialPurchaseKinds=['购买遗物','模块融合','购买模块','传说专柜','修理包','重新进货','精炼','拆卸','神秘商人预付','预购航标','截获航标','乘客日志','兑换残响','改装·连跳分裂','改装·标记连爆','改装·回程留痕','改装·打断反击','改装·双生交汇','改装·连贯接箭','锁定','重抽','放逐'];
const purchaseSources=['商店','隐藏商人','整备','事件','舱室奖励'];

function validFreeRefit(offer){
  return offer && Array.isArray(offer.offered) && offer.offered.length>=1 && offer.offered.length<=3 &&
    offer.offered.every(name=>Object.values(refits).some(([title])=>title===name)) &&
    new Set(offer.offered).size===offer.offered.length &&
    (offer.choice===null || offer.choice==='跳过' || offer.offered.includes(offer.choice));
}
function validImpactSummary(battle){
  const s=battle.refitStats,v=s.impact;
  if(v===undefined)return true;
  const count=n=>Number.isSafeInteger(n) && n>=0;
  return v && s.rank!==undefined && count(v.effective) && v.effective<=battle.refitUses &&
    Number.isFinite(v.total) && v.total>=s.damage && v.total<=1e9 &&
    count(v.spent) && v.spent<=2*v.effective &&
    (v.effective>0?Number.isFinite(v.first) && v.first>=s.first && v.first<=battle.seconds && (s.damage>0 || s.blocks>0):
      v.first===null && !s.damage && !s.blocks);
}
function validRefitStats(battle){
  const s=battle.refitStats;
  return s && (battle.refitUses>0?Number.isFinite(s.first) && s.first>=0 && s.first<=battle.seconds:
    battle.refitUses===0 && s.first===null && !(s.damage || s.blocks || s.marks)) &&
    Number.isFinite(s.damage) && s.damage>=0 && s.damage<=1e9 && validImpactSummary(battle) &&
    (s.bonus===undefined || (s.impact && validRefitBonus(s.bonus,battle.seconds,s.impact.total-s.damage))) &&
    (s.rank===undefined?[0,1].includes(s.blocks) && [0,1,2].includes(s.marks):
      [0,1,2,3].includes(s.rank) && [s.blocks,s.marks].every(n=>Number.isSafeInteger(n) && n>=0) &&
      s.blocks<=battle.refitUses*2 && s.marks<=battle.refitUses);
}
function validTrialDoor(row){
  const prep=Array.isArray(row?.options) && row.options.some(o=>o?.key===row.chosen && o.kind==='prep');
  const relay=prep && row.sector===relaySector && bossRulesVersion>=25;
  const final=row?.sector===finaleSector && prep || row?.sector===2 && row.chosen==='warp';
  const count=n=>Number.isSafeInteger(n) && n>=0;
  const build=ids=>Array.isArray(ids) && ids.length<=60 && ids.every(id=>playableModuleIds.has(id));
  const key=id=>count(id) || id==='launch' || id==='warp';
  return row && count(row.sector) && voyageOrder(bossRulesVersion).includes(row.sector) && (row.from===null || count(row.from)) &&
    count(row.layer) && count(row.hp) && count(row.crystals) && count(row.echoes) && build(row.build) && Array.isArray(row.options) &&
    row.options.length>=1 && row.options.length<=3 && row.options.every(o=>o && key(o.key) && Object.hasOwn(nodeKinds,o.kind) &&
      (o.band===null || (count(o.band) && o.band<bands.length)) && (o.affix===null || eliteAffixes.includes(o.affix) || (bossRulesVersion>=24 && o.kind==='elite' && !o.overload && regionalAffixes[row.sector]?.includes(o.affix))) &&
      (o.formation===undefined || (bossRulesVersion>=24 && ['battle','elite'].includes(o.kind) && regionalNames[row.sector]?.includes(o.formation))) &&
      (o.special!=='终局守卫' || (bossRulesVersion>=24 && row.sector===finaleSector && o.kind==='elite')) &&
      (o.overload===undefined || (o.kind==='elite' && o.affix!==o.overload && eliteAffixes.includes(o.overload))) &&
      (o.rule===null || challengeRules.includes(o.rule)) && (o.special===undefined || (typeof o.special==='string' && o.special.length<=32)) &&
      typeof o.label==='string' && (o.threat===null || Object.hasOwn(doorThreats,o.threat))) &&
    (row.chosen===null || row.options.some(o=>o.key===row.chosen)) &&
    (row.room===undefined || (row.chosen!==null && typeof row.room==='string' && row.room.length>0 && row.room.length<=64)) &&
    (row.forecast===undefined || ['merge','same','spent','module','gift'].includes(row.forecast) ||
      bossRulesVersion>=28 && row.forecast==='compass') &&
    (row.detail===undefined || (row.forecast && ['route','band','threat'].includes(row.detail))) &&
    (row.wait===undefined || (Number.isFinite(row.wait) && row.wait>=0 && row.options.length>1)) &&
    (row.battle?.sortie===undefined || bossRulesVersion>=25 && validSortieReport(row.battle.sortie,row.battle.hurt,bossRulesVersion,row.battle.seconds) &&
      (!row.battle.sortie.pressure || (row.chosen==='warp'?nextSector(row.sector):row.sector)===2)) &&
    (row.battle?.tactics===undefined || validTactics(row.battle.tactics)) &&
    (row.battle?.outcome===undefined || validBattleOutcome(row.battle.outcome,row.battle.won,row.battle.sortie?.mission)) &&
    (row.shopAffordable===undefined || typeof row.shopAffordable==='boolean') &&
    (row.hold===undefined || ['兑现','失效'].includes(row.hold)) &&
    (row.reserved===undefined || row.reserved===true) &&
    (row.battle?.phase===undefined || [1,2,3].includes(row.battle.phase) || (bossRulesVersion>=25 && row.sector===finaleSector && row.battle.phase===4)) &&
    (row.battle?.fatal===undefined || (typeof row.battle.fatal==='string' && row.battle.fatal.length<=80)) &&
    (row.battle?.refitUses===undefined || count(row.battle.refitUses)) &&
    (row.battle?.refitStats===undefined || validRefitStats(row.battle)) &&
    (row.battle?.core===undefined || (row.sector===2 &&
      validCoreCounts(row.battle.core,row.battle.seconds,row.battle.hurt,row.battle.won))) &&
    (row.refitStages===undefined || (row.chosen!==null && Array.isArray(row.refitStages) &&
      row.refitStages.length>0 && new Set(row.refitStages).size===row.refitStages.length &&
      row.refitStages.every(stage=>['install','boost','awake'].includes(stage)))) &&
    (row.refitShelf===undefined || (row.refitShelf && row.chosen!==null &&
      typeof row.refitShelf.affordable==='boolean' && typeof row.refitShelf.opened==='boolean')) &&
    (row.battle?.finalHits===undefined || (row.battle.finalHits && typeof row.battle.finalHits==='object' &&
      !Array.isArray(row.battle.finalHits) && Object.entries(row.battle.finalHits).every(([id,at])=>
        Object.hasOwn(finaleCards,id) && row.battle.combat?.finals?.[id]>0 && Number.isFinite(at) && at>=0 && at<=row.battle.seconds))) &&
    (row.freeRefit===undefined || (row.sector===0 && row.battle?.won && row.options.some(o=>o.key===row.chosen && o.kind==='boss') &&
      validFreeRefit(row.freeRefit))) &&
    (row.formed===undefined || (row.chosen!==null && Array.isArray(row.formed) && row.formed.length<=2 &&
      new Set(row.formed).size===row.formed.length &&
      row.formed.every(id=>typeof id==='string' && Object.hasOwn(finaleCards,id)))) &&
    (row.battle?.combat===undefined || validTrialCombat(row.battle.combat)) &&
    (row.purchases===undefined || (Array.isArray(row.purchases) && (!row.purchases.length || row.chosen!==null) &&
      row.purchases.every(p=>p && trialPurchaseKinds.includes(p.kind) && purchaseSources.includes(p.source) &&
        count(p.amount) && p.amount>0 && count(p.balance) && (p.module===undefined || playableModuleIds.has(p.module))))) &&
    (row.purchasesPartial===undefined || (row.purchasesPartial===true && Array.isArray(row.purchases))) &&
    validRelicDoor(row,bossRulesVersion,nodeKinds[row.options.find(o=>o.key===row.chosen)?.kind]?.label,
      ['外环','船坞','内核','终局','中继站'][row.sector],final) &&
    (row.prepOffer===undefined || (!row.purchasesPartial &&
      (relay || prep && row.sector===2 || final) && bossRulesVersion>=23 &&
      validPrepOffer(row.prepOffer,row.purchases,final,relay))) &&
    (row.prepOffer!==undefined || !row.purchases || validBeaconOrders(row.purchases,relay || prep && row.sector<=1)) &&
    (row.retune===undefined || (bossRulesVersion>=28 && (prep || final) && row.after && row.retune &&
      row.retune.from!==row.retune.to && [row.retune.from,row.retune.to].every(id=>playableModuleIds.has(id)))) &&
    (row.battle===null || (row.battle && Number.isFinite(row.battle.seconds) && row.battle.seconds>=0 &&
      count(row.battle.hurt) && typeof row.battle.won==='boolean' && typeof row.battle.reward==='string' &&
      (row.battle.recalls===undefined || ['active','passive','system'].every(k=>count(row.battle.recalls?.[k]))))) &&
    (row.battle?.bossMechanic===undefined || (rotationBosses.some(spec=>spec.name===row.battle.bossMechanic?.name && spec.metric===row.battle.bossMechanic.action) && count(row.battle.bossMechanic.count))) &&
    (row.battle?.bossMechanic?.locks===undefined || (row.options.some(o=>o.key===row.chosen && o.kind==='boss') &&
      lockBossNames.includes(row.battle.bossMechanic.name) &&
      validLockCounts(row.battle.bossMechanic.locks,row.battle.hurt))) &&
    (row.battle?.recallWindows===undefined || validRecallWindows(row.battle.recallWindows)) &&
    (row.after===null || (row.after && count(row.after.hp) && count(row.after.crystals) && count(row.after.echoes) &&
      build(row.after.gained) && build(row.after.removed)));
}
function loadTrialDraft(saved,partial=false){
  if(!trialMode)return null;
  const cardList=ids=>Array.isArray(ids) && ids.length<=4 && ids.every(id=>playableModuleIds.has(id));
  const validOffer=row=>row && trialSources.includes(row.source) && Number.isInteger(row.sector) && voyageOrder(bossRulesVersion).includes(row.sector) &&
    Number.isInteger(row.layer) && row.layer>0 && typeof row.closed==='boolean' &&
    cardList(row.offered) && (row.offered.length<=3 || (bossRulesVersion>=28 && row.source==='舱室奖励') || (['商店','隐藏商人'].includes(row.source) && moduleCatalog[row.offered[3]].quality==='legendary')) &&
    cardList(row.available) && row.available.every(id=>row.offered.includes(id)) &&
    cardList(row.picked) && row.picked.every(id=>row.available.includes(id)) &&
    (row.edit===undefined || (row.closed && ['reroll','banish'].includes(row.edit) && !row.picked.length &&
      (row.edit!=='banish' || row.offered.includes(row.banished))));
  const hasOffers=typeof saved?.partial==='boolean' && Array.isArray(saved.offers) && saved.offers.every(validOffer);
  const hasDoors=Array.isArray(saved?.doors) && saved.doors.length<=(bossRulesVersion>=25?35:bossRulesVersion>=24?26:25) && saved.doors.every(validTrialDoor);
  const counter=x=>Number.isSafeInteger(x) && x>=0?x:0;
  return {...(trialMode==='random' && bossRulesVersion>=22?{resumes:counter(saved?.resumes),leaves:counter(saved?.leaves)}:{}),
    partial:hasOffers?saved.partial:partial,offers:hasOffers?saved.offers:[],
    ...(saved?.launchedAt===null || (Number.isSafeInteger(saved?.launchedAt) && saved.launchedAt>=saved.startedAt)?{launchedAt:saved.launchedAt}:{}),
    ...(typeof saved?.build==='string' || saved?.build===null?{build:saved.build}:{}),
    ...(Number.isSafeInteger(saved?.startedAt) && saved.startedAt>0 && saved.startedAt<=8.64e15?{startedAt:saved.startedAt}:{}),
    note:typeof saved?.note==='string'?saved.note.slice(0,trialNote.maxLength):'',
    doors:hasDoors?saved.doors:[],doorsPartial:hasDoors?Boolean(saved.doorsPartial):partial};
}

function recordTrialDoors(specs){
  if(!trialDraft)return;
  const last=trialDraft.doors.at(-1);
  if(last && last.sector===sector && last.from===nodeId)return;
  const options=specs.map(s=>{
    const target=Number.isInteger(s.key) && s.kind!=='noise'?chart.nodes[s.key]:null;
    const group=regionalGroupAt(sector,target?.formation);
    return {key:s.key,kind:s.kind,band:s.band??null,affix:target?.affix??null,rule:target?.rule??null,
      ...(group?{formation:group.name}:{}),
      ...(target?.overload?{overload:target.overload}:{}),
      ...(target?.title?{special:target.title}:{}),
      threat:s.threat??null,label:[s.badge,s.title,s.status].filter(Boolean).join(' · ')};
  });
  trialDraft.doors.push({sector,from:nodeId,layer:currentNode()?.layer??0,hp:health,crystals,echoes:runEchoes,build:[...owned],
    ...(doorway?.forecast?{forecast:doorway.forecast,detail:doorway.detail}:{}),
    options,chosen:null,battle:null,after:null,purchases:[]});
}
function chooseTrialDoor(key){
  if(key==='launch' && trialDraft?.startedAt && trialDraft.launchedAt==null)
    trialDraft.launchedAt=Math.max(trialDraft.startedAt,Date.now());
  const row=trialDraft?.doors.at(-1);
  if(row && row.sector===sector && row.from===nodeId && row.chosen===null && row.options.some(o=>o.key===key)){
    row.chosen=key;
    if(bossRulesVersion>=22 && row.options.length>1)row.wait=Number(t.toFixed(2));
  }
}
function trialArrival(){
  const row=trialDraft?.doors.at(-1);
  if(!row || row.chosen===null || (row.chosen==='warp'?nextSector(row.sector):row.sector)!==sector)return null;
  const target=Number.isInteger(row.chosen)?row.chosen:chart.start;
  return target===nodeId?row:null;
}
function measureTrialActions(){
  return trialMode==='random' && trialDraft?.startedAt && bossRulesVersion>=10 &&
    trialBuildAtLeast(trialDraft.build,trialActionBuild);
}
function measureTrialImpact(){
  return bossRulesVersion>=13 && measureTrialActions() && trialBuildAtLeast(trialDraft.build,trialImpactBuild);
}
function measureBattleDetails(){
  return bossRulesVersion>=23 && !training && !sparring &&
    (trialMode!=='random' || trialBuildAtLeast(trialDraft?.build,trialDetailBuild));
}
// Stages are earned after a battle or during shopping. Preserve the first door
// even if a module is removed again before leaving or the panel is reopened.
function recordTrialGrowth(install=false){
  if(!measureTrialImpact() || !rewardHistory.refit)return;
  const door=trialArrival();
  if(!door)return;
  const rank=refitRank(rewardHistory.refit);
  for(const [stage,met] of [['install',install],['boost',rank>=2],['awake',rank>=3]]){
    if(met && !trialDraft.doors.some(d=>d.refitStages?.includes(stage)))(door.refitStages??=[]).push(stage);
  }
}
function recordRefitShelf(opened=false){
  if(!measureTrialImpact() || rewardHistory.refit)return;
  const door=trialArrival();
  if(!door)return;
  const shelf=door.refitShelf??={affordable:crystals>=refitCost,opened:false};
  if(opened && !shelf.opened){
    shelf.opened=true;
    storeTrialRun();writeVoyage();
  }
}
// A clear can be saved before the slow-motion animation ends. Only count a
// presented panel, with one decision per door across redraws and resumes.
function showTrialRefits(choices){
  if(!measureTrialActions() || !trialBuildAtLeast(trialDraft.build,trialRefitBuild))return;
  const door=trialArrival();
  if(!door?.battle?.won || door.freeRefit)return;
  door.freeRefit={offered:choices.map(({id})=>refits[id][0]),choice:null};
  storeTrialRun();
}
function chooseTrialRefit(choice){
  const offer=trialArrival()?.freeRefit;
  if(offer?.choice===null)offer.choice=choice;
}
// One shelf per arrival. Opening a replacement preview never commits a choice.
function showTrialRelic(stop,name,cost){
  if(trialMode!=='random')return;
  const door=trialArrival();
  if(!door)return;
  const source=stop.kind==='shop'?(stop.merchant?'隐藏商人':'商店'):
    stop.kind==='prep'?'终局整备':stop.kind==='crate'?'补给箱':nodeKinds[currentNode().type].label;
  const offer=door.relicOffer??={source,offered:[],available:[],slots:relicKit().slots.map(k=>relicCatalog[k][0]),
    seen:stop.kind!=='shop',choice:null,replaced:null};
  if(!offer.offered.includes(name))offer.offered.push(name);
  if(stop.kind!=='shop' && crystals>=cost && !offer.available.includes(name))offer.available.push(name);
  return offer;
}
function viewTrialRelics(save=true){
  const offer=trialArrival()?.relicOffer;
  if(!offer || offer.choice!==null)return;
  const changed=!offer.seen;
  offer.seen=true;
  for(const button of instruments.panel.querySelectorAll('.shop-relics button[data-relic]:enabled')){
    const name=relicCatalog[button.dataset.relic][0];
    if(!offer.available.includes(name))offer.available.push(name);
  }
  if(save && changed)writeVoyage();
}
function declineTrialRelic(){
  const offer=trialArrival()?.relicOffer;
  if(offer?.choice===null)offer.choice='放弃';
}
function recordTrialStyle(id){
  if(!measureTrialActions() || !Object.hasOwn(finaleCards,id) || (id==='twins' && bossRulesVersion<13))return;
  const door=trialArrival();
  if(!door || trialDraft.doors.some(d=>d.formed?.includes(id)))return;
  (door.formed??=[]).push(id);
  if(id===rewardHistory.refit)recordTrialGrowth(true);
}
function recordTrialPurchase(kind,amount,moduleId){
  const row=trialArrival();
  if(!row)return;
  // A shelf saved before the ledger existed can only report subsequent purchases.
  if(!row.purchases){row.purchases=[];row.purchasesPartial=true;}
  const stop=pendingReward;
  const source=stop.kind==='shop'?(stop.merchant?'隐藏商人':'商店'):
    stop.kind==='prep'?'整备':stop.kind==='story'?'事件':'舱室奖励';
  row.purchases.push({kind,source,amount,balance:crystals,...(moduleId!=null?{module:moduleId}:{})});
  if(kind.startsWith('改装·'))recordTrialStyle(rewardHistory.refit);
}
function recordTrialRoom(node){
  const row=trialArrival();
  if(!row)return;
  if(node.type==='boss')row.room=bossTitle(node.room);
  else if(node.title)row.room=node.title;
  else if(node.type==='event'){
    const {kind,story}=node.event;
    row.room=kind==='story'?eventStories[story]:({merchant:'隐藏商人',crate:'补给箱',ambush:'伏击'}[kind]??nodeTitle(node));
  }else row.room=nodeTitle(node);
  if(bossRulesVersion>=27 && sector===relaySector && node.type==='boss')
    row.relayAwakening=refitRank(rewardHistory.refit)===3?rewardHistory.awakenedBy:'none';
}
function recordTrialBattle(won,reward,outcome){
  const row=trialArrival();
  if(!row)return;
  row.battle={won,seconds:Number(t.toFixed(2)),hurt:m.hurt,reward:reward?.note??reward?.text??''};
  if(outcome)row.battle.outcome=outcome;
  if(m.sortie)row.battle.sortie={mission:m.sortie.mission,waves:wave,blocks:m.sortie.blocks,bonus:m.sortie.bonus};
  if(bossRulesVersion>=27 && m.sortie){
    const id=rewardHistory.refit;
    row.battle.sortie.mastery={
      fits:id?growthCards(id).length:0,steps:rewardHistory.awakeningSteps??0,
      source:rewardHistory.awakenedBy??null,triggers:m.finals?.[id]?.triggers??0,
      ...(m.sortie.awakeAt!==undefined?{at:Number(m.sortie.awakeAt.toFixed(2))}:{}),
      skills:Object.fromEntries(Object.entries(m.sortie.procs??{}).map(([k,v])=>[evolutionInfo(k)[0],v])),
      ...(bossRulesVersion>=29?{skillDamage:Object.fromEntries(Object.keys(m.sortie.procs??{}).map(id=>
        [evolvedSkills[id][0],m.sortie.skillDamage?.[id]??0]))}:{})
    };
  }
  if(m.sortie?.pressure)Object.assign(row.battle.sortie,{
    pressure:m.sortie.pressure.map(stats=>({...stats})),
    evolutions:(rewardHistory.evolutions??[]).map(id=>evolutionInfo(id)[0]),
    fusion:fusionNames[rewardHistory.fusion]??null
  });
  if(m.core)row.battle.core={...m.core};
  if(m.tactics)row.battle.tactics={...m.tactics,blocked:[...m.tactics.blocked],continued:[...m.tactics.continued]};
  if(!won && m.fatalHit)row.battle.fatal=m.fatalHit;
  if(boss?.phase)row.battle.phase=m.sortie?.stage??boss.phase;
  if(rewardHistory.refit){
    row.battle.refitUses=refitCount(m);
    if(measureTrialActions() && trialBuildAtLeast(trialDraft.build,trialRefitBuild) && (!m.refitUsed || m.refitAt!==undefined))
      row.battle.refitStats={first:m.refitAt??null,damage:m.refitDamage??0,blocks:m.refitBlocks??0,marks:m.refitMarks??0,
        ...(bossRulesVersion>=13?{rank:refitRank(rewardHistory.refit)}:{}),
        ...(m.impact && m.refitBonus?{bonus:{...m.refitBonus}}:{}),
        ...(m.impact?{impact:{effective:m.impact.paid.length,first:m.impact.first,total:m.impact.total,spent:m.impact.spent}}:{})};
  }
  if(m.impact && Object.keys(m.impact.finalHits).length)row.battle.finalHits={...m.impact.finalHits};
  if(trialDraft.startedAt)row.battle.recalls={active:m.active,passive:m.passive,system:m.system??0};
  if(m.recallWindows)row.battle.recallWindows=m.recallWindows;
  if(m.effectiveRecalls!==undefined)row.battle.combat=measureTrialCombat();
  const spec=rotationRoom(n);
  if(spec)row.battle.bossMechanic={name:spec.name,action:spec.metric,count:m.bossMoves??0,
    ...(m.fireLocks?{locks:{...m.fireLocks}}:{})};
  if(!won)finishTrialDoor();
}
function finishTrialDoor(){
  const row=trialArrival();
  if(!row)return;
  declineTrialRelic();
  const removed=[...row.build],gained=[];
  if(rewardHistory.reserved!==undefined && currentNode()?.type==='shop')row.reserved=true;
  for(const id of owned){
    const index=removed.indexOf(id);
    if(index<0)gained.push(id);else removed.splice(index,1);
  }
  row.after={hp:health,crystals,echoes:runEchoes,gained,removed};
}
function trialForkCounts(doors){
  const forks=doors.filter(d=>d.options.length>=2 && d.chosen!==null);
  const optional=forks.filter(d=>d.options.some(o=>o.threat) && d.options.some(o=>!o.threat));
  const taken=optional.filter(d=>d.options.find(o=>o.key===d.chosen).threat);
  return {forks:forks.length,optional:optional.length,taken:taken.length};
}
function trialDoorText(){
  const {doors,doorsPartial}=trialDraft;
  const {forks,optional,taken}=trialForkCounts(doors);
  const lines=['选门明细','已选择分岔 '+forks+' 次，其中威胁可避开 '+optional+' 次，主动进入威胁 '+taken+' 次。'];
  if(doorsPartial)lines.push('选门记录从本次续玩开始。');
  for(const d of doors){
    const place=d.from===null?'中转舱':planFor(d.sector).name+' L'+d.layer;
    const sides=d.options.length===3?['左','中','右']:['左','右'];
    const list=d.options.map((o,i)=>(d.options.length>=2?sides[i]+'门 · ':'')+o.label);
    const picked=d.options.findIndex(o=>o.key===d.chosen);
    lines.push(place+' · '+['','单门','双门','三门'][list.length]+' · 体力 '+d.hp+' · 晶币 '+d.crystals,
      list.join(' ｜ ')+' → '+(picked===-1?'待选':list.length===1?'已进入':'进入'+sides[picked]+'门'));
    if(picked===-1)continue;
    const outcome=[];
    if(d.purchasesPartial)outcome.push('消费从续玩后记录');
    for(const item of d.purchases??[]){
      const module=item.module===undefined?'':'「'+moduleCatalog[item.module].name+'」';
      outcome.push(item.kind+module+' −'+item.amount+' 晶币');
    }
    if(d.battle){
      const {won,seconds,hurt,reward,outcome:result}=d.battle;
      if(!result || !reward.includes('剩余敌人 '))outcome.push(result?outcomeText(result):won?'胜利':'战败');
      outcome.push(seconds+' 秒','受击 '+hurt+' 次');
      if(reward)outcome.push(reward);
    }
    if(d.after){
      const {gained,removed}=d.after;
      if(gained.length)outcome.push('取得 '+gained.map(id=>moduleCatalog[id].name).join('、'));
      if(removed.length)outcome.push('换出 '+removed.map(id=>moduleCatalog[id].name).join('、'));
      outcome.push('结算体力 '+d.after.hp,'晶币 '+d.after.crystals,'本舱残响 +'+(d.after.echoes-d.echoes));
    }
    lines.push('进门后 · '+(outcome.join(' · ')||'进行中'));
  }
  return lines.join('\n');
}

function recordTrialOffer(source,offered,available=offered){
  if(!trialDraft || !currentNode())return null;
  const {layer}=currentNode();
  const last=trialDraft.offers.at(-1);
  // Repainting or loading an open shelf is the same decision. Restocking closes it first.
  if(last && !last.closed && last.sector===sector && last.layer===layer && last.source===source &&
    last.offered.length===offered.length && last.offered.every((id,i)=>id===offered[i]))return last;
  const row={sector,layer,source,offered:[...offered],available:[...available],picked:[],closed:false};
  trialDraft.offers.push(row);
  return row;
}

function closeTrialOffer(offer,picked){
  if(!offer || offer.closed)return;
  if(picked!==undefined)offer.picked.push(picked);
  offer.closed=true;
}

function trialOfferStats(){
  const {offers,partial}=trialDraft;
  const node=currentNode(),outerBoss=sector===0?chart.steps:completedRoutes[0].length;
  const outerLayer=sector===0?(node?.layer??0):outerBoss;
  const isLegend=id=>moduleCatalog[id].quality==='legendary',isDual=id=>cardKind(id)==='dual';
  const firstGold=offers.find(row=>row.sector===0 && row.offered.some(isLegend));
  const closed=offers.filter(row=>row.closed),dual=closed.filter(row=>row.offered.some(isDual));
  return {outerBoss,outerLayer,firstGold,closed:closed.length,shown:dual.length,
    available:dual.filter(row=>row.available.some(isDual)).length,picked:dual.filter(row=>row.picked.some(isDual)).length,
    legendBeforeBoss:outerLayer>=outerBoss && !partial?Boolean(firstGold && firstGold.layer<outerBoss):null};
}
function trialDraftText(){
  const {offers,partial}=trialDraft,node=currentNode();
  const {outerBoss,outerLayer,firstGold,closed,shown,available,picked}=trialOfferStats();
  function goldBefore(layer){
    if(firstGold && firstGold.layer<layer)return '已见（外环 L'+firstGold.layer+'）';
    if(partial)return '此前记录不全';
    return outerLayer>=layer?'未见':'尚未抵达';
  }
  const label=id=>moduleCatalog[id].name;
  const inactive=owned.filter(id=>moduleCatalog[id].quality==='legendary' && !rewardHistory.activated.includes(id));
  const lines=[
    (trialMode==='recall'?'固定种子试玩':'随机种子试玩 · '+(trialDraft.build??'未标版本'))+' · 种子 '+seed+' · '+voyageArrow+'箭',
    '航次 '+voyageId+' · '+(revealed?(health>0?'返航':'战败'):'进行中')+' · '+(node?planFor(sector).name+' L'+node.layer:'中转舱'),
    currentReportSummary(),
    '已抵达外环首领　'+(outerLayer>=outerBoss?'是':'否'),
    '外环整备前见传说　'+goldBefore(outerBoss-1)+'　　外环首领前见传说　'+goldBefore(outerBoss),
    '已结束 '+closed+' 屏，其中出现双频 '+shown+' 屏，可选 '+available+' 屏，实际选取 '+picked+' 屏',
    '持有且尚未触发的传说　'+(inactive.map(label).join('、')||'无')
  ];
  if(partial)lines.push('本航次从续玩时开始记录牌面。');
  lines.push('',trialDoorText(),'','选牌明细');
  for(const row of offers){
    const names=row.offered.map(id=>label(id)+'（'+qualityNames[moduleCatalog[id].quality]+(row.available.includes(id)?'':'，当时不可选')+'）');
    const picked=row.picked.map(label).join('、') || (row.edit==='reroll'?(row.free?'重抽（免费）':'重抽（2 晶币）'):row.edit==='banish'?'放逐 '+label(row.banished)+'（4 晶币）':row.closed?'未选取':'待选');
    lines.push(planFor(row.sector).name+' L'+row.layer+' · '+row.source+'　'+(names.join('、')||'无可展示模块')+' → '+picked);
  }
  if(!offers.length)lines.push('尚无牌面。');
  return lines.join('\n');
}

function renderTrialDraft(){
  const section=document.getElementById('trial-report');
  section.hidden=!trialDraft || Boolean(training);
  if(!section.hidden){
    trialNote.value=trialDraft.note;
    document.getElementById('trial-offers').textContent=trialDraftText();
  }
}

trialNote.oninput=()=>{if(trialDraft)trialDraft.note=trialNote.value.slice(0,300);};
trialNote.onchange=()=>{
  if(!trialDraft || training)return;
  if(!revealed){writeVoyage();return;}
  const id=voyageId,note=trialDraft.note;
  withEchoLock(()=>{
    const wallet=readMeta(),entry=wallet?.journal.find(e=>e.id===id);
    if(!entry?.trialText || entry.trialNote===note)return;
    entry.trialNote=note;
    try{localStorage.setItem(metaKey,JSON.stringify(wallet));Object.assign(meta,wallet);}catch{}
  });
};
function trialSummary(draft,note){
  return draft+(note.trim()?'\n\n试玩者的收箭说明\n'+note.trim():'');
}
function downloadReportText(filename,text){
  const json=filename.endsWith('.json');
  const url=URL.createObjectURL(new Blob([json?text:'\uFEFF'+text],{type:json?'application/json':'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download=filename;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function downloadTrialReport(runSeed,id,draft,note,records){
  const text=trialSummary(draft,note)+'\n\n战斗战报\n'+(records.join('\n')||'尚无战斗记录。');
  downloadReportText('哨箭-试玩-'+runSeed+'-'+id+'.txt',text);
}
document.getElementById('trial-export').onclick=()=>{
  if(trialDraft && !training)downloadTrialReport(seed,voyageId,trialDraftText(),trialDraft.note,logs);
};

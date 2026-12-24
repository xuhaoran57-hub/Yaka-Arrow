// Rule 28. Stable inventory keys are independent of module and enemy IDs.
const relicCatalog={
  compass:['星图罗盘','普通','提前查看下一层出口、战斗倾向与威胁，保留航标次数。'],
  jets:['应急推进器','普通','实际扣血后移速提高 40%，持续 3 秒。'],
  repair:['自动维修器','普通','每打赢 4 场战斗，回复 1 点体力。'],
  cell:['启动电容','普通','每战第一发主箭获得 3 点频能。'],
  memory:['记忆晶体','普通','普通标记持续时间从 5 秒延长至 8 秒。'],
  purse:['磁性钱包','普通','每次击破精英额外获得 2 晶币。'],
  gear:['幸运齿轮','普通','每区可免费重抽一次模块，精英自带的免费次数优先。'],
  parts:['备用零件','普通','维修舱的免费回复额外恢复 1 点体力。'],
  mute:['消音线圈','稀有','每主动收箭 3 次，沿途消除最多 4 枚普通敌弹。'],
  gravity:['引力核心','稀有','每战首次击破敌人时，将 4 格内的普通敌人拉向击破位置。'],
  listen:['监听装置','稀有','每战自动打断首次可打断的敌人蓄力。'],
  bypass:['断链破解器','稀有','周期性断链每次多失效 1.5 秒，永久断链不受影响。'],
  wheel:['折返飞轮','稀有','连续 3 次完美接箭后，下一发回程范围翻倍。'],
  salvage:['回收装置','稀有','每战首次击破精英或特殊装置时，回复 1 点体力。'],
  club:['黑市会员卡','稀有','每次到访商店，第一件模块、遗物或修理包打八折。'],
  prism:['棱镜碎片','稀有','每战首次主动回程双穿，在命中处清除 2.5 格内普通敌弹。'],
  sand:['时间沙漏','传说','每战首次体力降至 30% 或以下，普通敌人移动和敌弹减速 60%，持续 4 秒。'],
  ember:['不灭余响','传说','本航次抵挡一次致命伤害，恢复至 2 点体力。仍计入受伤。'],
  echo:['无限回廊','传说','每主动收箭 5 次，留下回程残影，造成 35% 回程直伤。长线失真时无效。'],
  dice:['命运骰子','传说','每区首次随机模块奖励额外提供一个候选，不改变开局频段。'],
  blade:['裂刃残片','首领','每完美接箭 5 次，向周围 3 格释放刀刃，造成 2 点伤害。'],
  hive:['蜂群核心','首领','每战召唤一台辅助无人机，持续 8 秒，每秒射击一次。'],
  track:['环流转子','首领','每主动收箭 3 次，沿回程铺设加速轨道，持续 3 秒，移速提高 30%。'],
  mirror:['镜面碎核','首领','每战首次触发流派终极时，追加一次弱化镜像攻击。']
};
const relicLimit=5;
const zoneRelic=['blade','hive','mirror',null,'track'];
const relicPrices={普通:7,稀有:12,传说:20};
const relicKeys=Object.keys(relicCatalog);
function newRelicKit(){return {slots:[],uses:{},repair:0,spent:false,found:0};}
function relicKit(){return bossRulesVersion>=28 && voyagePoolVersion===8 && !sparring && !training?rewardHistory.relics:null;}
function hasRelic(id){return !!relicKit()?.slots.includes(id);}
function relicPulse(id){
  const kit=relicKit();
  kit.uses[id]=(kit.uses[id]??0)+1;
  sound.effect('relic',{id});
}
function relicSurvey(){return has(21)||hasRelic('compass');}
function relicDiscount(amount,stop=pendingReward){
  return stop?.kind==='shop' && !stop.memberUsed && hasRelic('club')?Math.max(1,Math.round(amount*.8)):amount;
}
function useRelicDiscount(stop,member=hasRelic('club')){
  if(!stop.memberUsed && member){stop.memberUsed=true;relicPulse('club');}
}
function freeGear(){return hasRelic('gear') && relicKit().gearAt!==sector;}
// Late free upgrades help sparse builds catch up. Paid forging stays available.
function freePrepUpgrade(area=sector,levels=owned.length,pool=voyagePoolVersion){
  return pool!==8 || area===1 || (area===relaySector && levels<13) || (area===2 && levels<18);
}
function stopGrowthUsed(stop){
  return !!relicKit() && (stop.forged || stop.boughtModule || (stop.kind==='prep' && (sector===0 || sector===finaleSector)));
}
function relicRoom(node,trail=route,key=seed,area=sector,map=chart){
  if(node.room===sentinelRoom)return false;
  if(node.type==='elite')return chartRandom(key^0x72bc91,area,node.id)()<.3;
  if(node.type!=='battle' || !area || area===finaleSector || threatFor(node,key,area,1))return false;
  // Only the third unmodified fight in each later zone. Include a previewed door once.
  return trail.filter(i=>i!==node.id && map.nodes[i].type==='battle' && !threatFor(map.nodes[i],key,area,1)).length===2;
}
function relicDraw(source,count=1,excludeEcho=has(18)){
  const roll=chartRandom(seed^0x6b3913,sector,nodeId*31+['boss','elite','battle','repair','shop','merchant','crate','final'].indexOf(source));
  const options=[],kit=relicKit();
  for(let i=0;i<count;i++){
    const r=roll(),premium=['elite','boss','merchant','final'].includes(source);
    const rarity=premium?(r<.22?'传说':'稀有'):r<.06?'传说':r<.36?'稀有':'普通';
    const pool=relicKeys.filter(k=>!kit.slots.includes(k) && !options.includes(k) &&
      !(k==='ember' && kit.spent) && relicCatalog[k][1]!=='首领' &&
      !(k==='compass' && sector===finaleSector) && !(k==='echo' && excludeEcho));
    const preferred=pool.filter(k=>relicCatalog[k][1]===rarity);
    const choices=preferred.length?preferred:pool.filter(k=>!premium || relicCatalog[k][1]!=='普通');
    if(choices.length)options.push(choices[Math.floor(roll()*choices.length)]);
  }
  return options;
}
function equipRelic(id,replace){
  const kit=relicKit();
  if(!kit || !Object.hasOwn(relicCatalog,id) || kit.slots.includes(id) || (id==='ember' && kit.spent))return false;
  if(kit.slots.length===relicLimit){
    const i=kit.slots.indexOf(replace);
    if(i<0)return false;
    kit.slots[i]=id;
    if(replace==='repair')kit.repair=0;
  }else kit.slots.push(id);
  kit.found++;
  if(relicCatalog[id][1]==='传说')showLootNotice('传说遗物 · '+relicCatalog[id][0],'#ffda82',id);
  logs.push(planFor(sector).name+' · 遗物 '+relicCatalog[id][0]+(replace?' 替换 '+relicCatalog[replace][0]:''));
  sound.play('link');
  return true;
}
// Replacement is a preview. The saved reward is untouched until the final choice.
function relicAction(stop,id,claim,cost=0){
  const [name,grade,description]=relicCatalog[id];
  const offer=showTrialRelic(stop,name,cost);
  const buy=replace=>{
    if(pendingReward!==stop || stop.relicDone || stop.relicSold || crystals<cost ||
       (cost && cost!==relicDiscount(relicPrices[grade],stop)) || !equipRelic(id,replace))return;
    if(offer){
      if(!offer.available.includes(name))offer.available.push(name);
      offer.seen=true;offer.choice=name;offer.replaced=replace?relicCatalog[replace][0]:null;
    }
    if(cost)spendCrystals(cost,'购买遗物');
    claim();
  };
  const open=()=>{
    const kit=relicKit();
    if(kit.slots.length<relicLimit)return buy();
    panel('换入「'+name+'」'+(cost?' · '+cost+' 晶币':'')+'　'+description+'  选择要换下的遗物。',[
      ...kit.slots.map(k=>['换下 '+relicCatalog[k][0]+'　'+(k==='ember' && kit.spent?'本航次已经耗尽。':relicCatalog[k][2]),()=>buy(k),{relic:k}]),
      ['取消，保留原配装',showReward]
    ]);
    instruments.panel.classList.add('relic-choice','relic-swap');
  };
  return [name+' · '+grade+'遗物'+(cost?'（'+cost+' 晶币）':'')+'　'+description,open,{relic:id,cost,disabled:crystals<cost}];
}
function relicReward(stop,bossPrize){
  const source=bossPrize?'boss':currentNode().type;
  const options=bossPrize?[zoneRelic[sector],...relicDraw(source)]:relicDraw(source,2);
  const done=()=>{
    if(!bossPrize)return afterReward();
    stop.relicDone=true;
    showReward();writeVoyage();
  };
  const count=relicKit().slots.length;
  const title=bossPrize?bossVictoryText():stop.note;
  panel(title+'　遗物 '+count+'/'+relicLimit+' · '+(count===relicLimit?'选一件替换现有遗物':'任选一件，自动生效'),[
    ...options.map(id=>relicAction(stop,id,done)),
    [bossPrize?'取 3 晶币，保留现有遗物':'放弃遗物，领取 1 晶币',()=>{
      if(pendingReward!==stop || stop.relicDone)return;
      declineTrialRelic();
      gainCrystals(bossPrize?3:1);done();
    }]
  ]);
  instruments.panel.classList.add('relic-choice');
  // The clear animation can finish after the auto-save at the end of battle.
  if(trialMode==='random' && trialArrival()?.relicOffer)storeTrialRun();
}
function relicShelf(stop){
  if(!relicKit() || stop.relicSold)return [];
  const final=stop.kind==='prep',source=final?'final':stop.merchant?'merchant':'shop';
  // Scrapping long line can unlock echo, but must not reroll the current shelf.
  if(!final && has(18))stop.excludeEcho=true;
  return relicDraw(source,stop.merchant?2:1,stop.excludeEcho || has(18)).map(id=>{
    const price=relicDiscount(relicPrices[relicCatalog[id][1]],stop),member=hasRelic('club');
    return relicAction(stop,id,()=>{
      if(!final)useRelicDiscount(stop,member);
      stop.relicSold=true;
      refreshStation('已装配「'+relicCatalog[id][0]+'」',price);
    },price);
  });
}
function relicProgress(kit){
  return {equipped:kit.slots.map(id=>relicCatalog[id][0]),found:kit.found,spent:kit.spent,
    uses:Object.entries(kit.uses).map(([id,count])=>({name:relicCatalog[id][0],count}))};
}

function validRelics(data){
  const kit=data.rewardHistory?.relics,r=data.battle?.metrics?.sortie?.relic;
  if(data.voyagePoolVersion!==8)return kit===undefined && r===undefined;
  const key=k=>typeof k==='string' && Object.hasOwn(relicCatalog,k);
  const counter=v=>Number.isSafeInteger(v) && v>=0;
  const record=(o,test)=>o && typeof o==='object' && !Array.isArray(o) && Object.entries(o).every(([id,v])=>key(id)&&test(v,id));
  if(!(data.bossRulesVersion>=28) || !kit || !Array.isArray(kit.slots) || kit.slots.length>relicLimit ||
     !kit.slots.every(key) || new Set(kit.slots).size!==kit.slots.length ||
     !counter(kit.found) || Math.min(kit.found,relicLimit)!==kit.slots.length || kit.found>80 || !counter(kit.repair) || kit.repair>3 ||
     !record(kit.uses,counter) || typeof kit.spent!=='boolean' || Number(kit.spent)!==(kit.uses.ember??0) ||
     [kit.gearAt,kit.diceAt].some(area=>area!==undefined && !longRoute.includes(area)))return false;
  if(data.stage!=='battle')return r===undefined;
  if(!kit.slots.length)return r===undefined;
  const has=id=>kit.slots.includes(id);
  const instant=(v,max=0)=>Number.isFinite(v) && v>=0 && v<=data.time+max+1e-8;
  const point=p=>p && [p.x,p.y].every(Number.isFinite);
  if(!r || !counter(r.perfect) || !record(r.flash,(at,id)=>has(id)&&instant(at)))return false;
  for(const [field,id] of Object.entries({charged:'cell',wheel:'wheel',salvage:'salvage',gravity:'gravity',listen:'listen',mirror:'mirror'}))
    if(r[field]!==undefined && (r[field]!==true || !has(id)))return false;
  for(const [id,limit] of [['jets',3],['sand',4]])if(r[id]!==undefined && (!has(id)||!instant(r[id],limit)))return false;
  for(const [field,id,max] of [['track','track',3],['trail','echo',.22]]){
    const row=r[field];
    if(row!==undefined && (!has(id)||!point(row?.from)||!point(row.to)||!instant(row.until,max)))return false;
  }
  for(const [field,id] of [['blade','blade'],['pulse','prism']]){
    const row=r[field];
    if(row!==undefined && (!has(id)||!point(row)||!instant(row.until,.32)))return false;
  }
  return r.period===(has('bypass')?6.5:undefined) &&
    (r.reflection===undefined || (r.mirror && point(r.reflection) && instant(r.reflection.at,.25))) &&
    (r.nextShot===undefined || (has('hive') && counter(r.nextShot) && r.nextShot>0 && r.nextShot<=8)) &&
    (r.mute===undefined || (counter(r.mute) && r.mute<=4 && (!r.mute||has('mute')))) &&
    (r.prism===undefined || (r.prism===true && has('prism')));
}

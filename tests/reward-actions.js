function runRewardActionRegressions(){
  const panel=instruments.panel;
  const card=id=>panel.querySelector('button[data-module="'+id+'"]');
  const action=name=>panel.querySelector('[data-reward-action="'+name+'"]');
  const byName=name=>[...panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  let assertions=0;
  function check(value,message){if(!value)throw Error(message);assertions++;}
  function equal(actual,expected,message){
    check(JSON.stringify(actual)===JSON.stringify(expected),message+'，实际 '+JSON.stringify(actual)+'，预期 '+JSON.stringify(expected));
  }
  function enter(door){
    door.button.click();
    for(let i=0;i<500 && phase==='hub';i++)tickHall(1/60);
    check(phase!=='hub','已穿门');
  }
  function clearRoom(){
    for(let i=0;i<1200 && phase==='play';i++){
      for(const enemy of es)enemy.hp=0;
      tick(simulationStep);
    }
    check(phase==='end' && pendingReward?.kind==='module','已清场选卡');
  }
  function checkpoint(){
    const slot=readVoyage();equal(slot.state,'ready','存档可续玩');
    check(restoreVoyage(slot),'恢复奖励');return slot.raw;
  }
  function rewind(raw){localStorage.setItem(voyageKey,raw);checkpoint();}
  function openOffer(ids,tier='normal'){
    const choice={kind:'module',tier,band:1,options:ids};
    markOfferSeen(choice,ids);openSub(choice);
  }
  function visit(node){
    const trail=chartRoutes(chart).find(path=>path.includes(node.id));
    route=trail.slice(0,trail.indexOf(node.id));nodeId=route.at(-1);
    enterNode(node.id);
  }

  let testSeed=0;
  for(;testSeed<300;testSeed++){
    const map=generateChart(testSeed,0,2,2,1);
    if(map.nodes[map.start].exits.some(id=>map.nodes[id].type==='battle') && map.nodes.some(node=>node.type==='shop'))break;
  }
  check(testSeed<300,'找到既有战斗又有商店的航线');
  newRun(testSeed);enter(hallDoors[0]);clearRoom();
  equal(pendingReward.options,moduleRoots,'首舱固定三根');
  equal(pendingReward.fresh,moduleRoots,'本航次首次亮牌');
  check(!action('reroll') && !action('lock') && !action('banish'),'首舱免费三选一');
  const firstRng=rng,firstCard=card(0),firstOptions=pendingReward;
  firstCard.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
  check(!firstCard.querySelector('.card-demo').hidden,'悬停开启演示');
  firstCard.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));
  check(firstCard.querySelector('.card-demo').hidden,'离开收起演示');
  const originalTimer=window.setTimeout;let hold;
  try{
    window.setTimeout=(fn,delay)=>{if(delay===420)hold=fn;return 0;};
    firstCard.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',isPrimary:true}));hold();
  }finally{window.setTimeout=originalTimer;}
  firstCard.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',isPrimary:true}));firstCard.click();
  check(pendingReward===firstOptions && !owned.length,'长按松手只预览');
  panel.querySelector('.reward-terms summary').click();showReward();checkpoint();
  equal([rng,pendingReward.fresh,owned],[firstRng,moduleRoots,[]],'预览、图鉴、重绘、读档均不改牌面');
  card(0).click();enter(hallDoors.find(door=>door.kind==='battle'));crystals=28;clearRoom();
  const initial=[...pendingReward.options],paid=rewardHistory.screens,initialFunds=crystals;
  check(initial.some(id=>id===3 || id===6),'首次常规奖励提供第二频段');
  const nextRoot=initial.find(id=>id===3 || id===6);
  check(card(nextRoot).querySelector('.card-flags').textContent.includes('联动') && !pendingReward.fresh.includes(nextRoot),'已见频根能解锁双频');
  const pos=1,pinned=initial[pos],fresh=pendingReward.fresh.includes(pinned),stale=card(pinned);
  const impressions=trialDraft?.offers.length;
  action('lock').click();action('cancel').click();
  equal(crystals,initialFunds,'取消锁定免费');
  action('lock').click();card(pinned).click();stale.click();
  const raw=checkpoint();
  equal([crystals,pendingReward.locked,pendingReward.options],[initialFunds-3,pinned,initial],'锁定一次扣款，旧按钮和读档均不触发领取');
  check(!trialDraft || trialDraft.offers.length===impressions,'锁定与读档不重复记录展示');
  action('banish').click();check(card(pinned).disabled,'锁定卡不能误放逐');action('cancel').click();
  action('reroll').click();
  const firstRoll=[...pendingReward.options],nextRng=rng;
  check(firstRoll.some(id=>!initial.includes(id)) && firstRoll[pos]===pinned,'重抽只付费于实际变牌，原位保留锁定卡');
  equal(pendingReward.fresh.includes(pinned),fresh,'保留锁定卡的新标记');
  rewind(raw);action('reroll').click();
  equal([pendingReward.options,rng,crystals],[firstRoll,nextRng,initialFunds-5],'相同存档重抽的结果、随机序列与花费一致');
  action('reroll').click();checkpoint();
  equal([pendingReward.options[pos],rewardHistory.screens,crystals],[pinned,paid,initialFunds-7],'连续重抽保留卡位且不增加免费亮牌次数');
  action('unlock').click();check(pendingReward.locked===undefined && crystals===initialFunds-7,'免费解除');
  if(trialDraft)check(trialDraft.offers.filter(o=>o.edit==='reroll' && o.closed && !o.picked.length).length===2,'两次重抽记录成两次真实放弃');

  grant(12);openOffer([12,3,15]);
  check(card(12).textContent.includes('20%'),'穿甲尖牌面给出每级比例');
  equal(card(12).querySelector('.card-stat').textContent,'基础去程伤害 2.4 → 2.8','标准箭显示当前与下一级的实际伤害');
  const untouched=pendingReward.options.slice(1),wallet=crystals;
  action('banish').click();card(12).click();checkpoint();
  equal([pendingReward.options.slice(1),level(12),crystals,rewardHistory.banished],[untouched,1,wallet-4,[12]],'放逐只替换本位且保留已装配等级');
  if(trialDraft)check(trialDraft.offers.some(o=>o.edit==='banish' && o.banished===12 && o.closed) && trialDraftText().includes('放逐 穿甲尖'),'试玩记录保存放逐对象');
  if(trialMode==='random'){
    const paid=sampleValue('run.'+voyageId).doors.at(-1).purchases;
    equal(paid.map(p=>[p.kind,p.amount,p.module??null]),[
      ['锁定',3,moduleCatalog[pinned].name],['重抽',2,null],['重抽',2,null],['放逐',4,'穿甲尖']
    ],'逐笔记录实际选牌支出，撤销、读档和免费解锁不重复记账');
    check(paid.every(p=>p.source==='舱室奖励') && paid.at(-1).balance===crystals,'选牌来源和扣款后余额');
  }
  check(!upgradeChoices().includes(12),'维修与整备不能强化已放逐的装备');
  const saved=readVoyage().data;
  for(const edit of [d=>d.reward.locked=59,d=>d.rewardHistory.seen=d.rewardHistory.seen.filter(id=>id!==12),
    d=>d.reward.options[0]=12,d=>d.reward.tier='invalid',d=>delete d.reward.tier,d=>d.reward.peak='invalid']){
    const broken=structuredClone(saved);edit(broken);check(!validVoyage(broken),'损坏的构筑记录被拒绝');
  }
  crystals=1;showReward();const frozen=JSON.stringify([rng,owned,pendingReward]);
  for(const key of ['reroll','lock','banish']){check(action(key).disabled,'晶币不足 '+key);action(key).click();}
  equal(JSON.stringify([rng,owned,pendingReward]),frozen,'余额不足不推进随机数或候选');
  for(let s=0;s<4;s++){
    const prior=sector;sector=s;
    for(const tier of ['normal','threat','elite','boss','rescue','challenge','prep'])
      check(!offerModules(tier,1).includes(12),'跨区奖励持续过滤放逐');
    check(!rollStock().some(row=>row.id===12),'跨区货架过滤放逐');sector=prior;
  }
  crystals=12;visit(chart.nodes.find(node=>node.type==='shop'));
  check(pendingReward.stock.every(row=>rewardHistory.seen.includes(row.id)),'商店亮牌计入本局已见');
  byName('重新进货').click();checkpoint();
  check(pendingReward.stock.every(row=>row.id!==12 && rewardHistory.seen.includes(row.id)),'重新进货、读档后继续过滤');

  owned=[0,3,22,26,12,17];visit(chart.nodes.find(node=>node.type==='prep'));
  check(pendingReward.next==='prep' && pendingReward.tier==='prep','外环首领前免费奖励支持构筑操作');
  card(pendingReward.options[0]).click();byName('重调模块').click();
  check(!retuneSources().includes(0) && !retuneSources().includes(3),'双频仍在使用的频根不能换掉');
  check(retuneTargets(26).every(id=>moduleCatalog[id].quality==='legendary') && retuneTargets(26).length,'传说可重调且只能换同品质');
  byName('重调 '+moduleCatalog[26].name).click();checkpoint();
  const replace=retuneTargets(26)[0],before=owned.length;
  byName(moduleCatalog[replace].name).click();
  equal([owned.length,has(26),has(replace),phase],[before,false,true,'hub'],'读档后同品质替换并开门');
  owned=[0,3,22,18,26];check(!retuneTargets(22).length,'长线和雪崩同时持有时保留去程引爆依赖');
  owned=[17,0];check(retuneTargets(0).includes(3) && !retuneTargets(17).includes(12),'独立根可换，放逐继续生效');

  const history=newRewardHistory(true);
  const highestQuality=ids=>['legendary','rare','common'].find(grade=>ids.some(id=>moduleCatalog[id].quality===grade));
  for(const [type,samples] of Object.entries({fullNormal:[[.0499,'legendary'],[.05,'rare'],[.2999,'rare'],[.30,'common']],
    fullElite:[[.1999,'legendary'],[.20,'rare']],fullThreat:[[.2999,'legendary'],[.30,'rare']],
    challenge:[[.9999,'legendary']],boss:[[.2999,'legendary'],[.30,'rare']],rescue:[[.1999,'legendary'],[.20,'rare']]}))
    for(const [roll,expected] of samples)equal(highestQuality(drawModules(cards,[0],type,()=>roll,history)),expected,type+' 整屏品质边界 '+roll);
  const dockBuild=[0,1,2,29,52,12,13,14,15,16,17],dockPool=sectorCards(1).filter(c=>![3,6].includes(c.id));
  const beforeDockDraw=rng;rng=0;
  const dockOffer=drawModules(dockPool,dockBuild,'fullNormal',random,history);
  rng=beforeDockDraw;
  equal([dockOffer.length,highestQuality(dockOffer)],[3,'rare'],'船坞已有基础升级占一格时，稀有屏用合法稀有补满');
  const scarce=cards.filter(c=>[12,21,25].includes(c.id));
  equal(drawModules(scarce,[0],'fullNormal',()=>.8,history),[12],'普通候选只剩一张时保留单卡屏');
  equal(drawModules(scarce.filter(c=>c.id!==12),[0],'fullNormal',()=>.8,history),[],'普通候选耗尽时不升档');
  const rare=drawModules(cards.filter(c=>c.quality!=='legendary'),[0],'challenge',()=>.1,history);
  check(rare.length===3 && rare.some(id=>moduleCatalog[id].quality==='rare'),'挑战没有合格传说时降档');
  owned=[0,3,12,14];visit(chart.nodes.find(node=>node.type==='prep'));crystals=25;
  openOffer([25,5,15],'challenge');
  action('lock').click();card(5).click();
  for(let i=0;i<3;i++){
    action('reroll').click();
    const options=pendingReward.options;
    check(options[1]===5 && options.filter(id=>moduleCatalog[id].quality==='legendary').length===1,'锁定普通牌仍获得一张挑战传说');
    check(options.filter(id=>cardKind(id)==='basic' && has(id)).length<=1 && new Set(options).size===options.length,'同屏最多一项已有基础升级，无重名');
  }
  const gold=pendingReward.options.find(id=>moduleCatalog[id].quality==='legendary');
  action('banish').click();card(gold).click();
  check(rewardHistory.banished.includes(gold) && pendingReward.options.some(id=>moduleCatalog[id].quality==='legendary'),'放逐传说时优先由其他合格传说补位');
  const bans=[...rewardHistory.banished],narrow=[25,26,5,15];
  rewardHistory.banished=sectorCards(sector,voyageTunings,poolArrow()).filter(c=>!narrow.includes(c.id)).map(c=>c.id);
  rememberModules(rewardHistory.banished);openOffer([25,5,15],'challenge');crystals=10;showReward();
  action('lock').click();check(card(25).disabled && !card(5).disabled,'只有传说位能换牌时，避免为无效锁定扣费');
  card(5).click();action('reroll').click();
  equal([pendingReward.options,crystals],[[26,5,15],5],'剩余唯一替补兑现，锁定卡仍在原位');
  const pinnedPool=[5,12,21,25,26];
  rewardHistory.banished=sectorCards(sector,voyageTunings,poolArrow()).filter(c=>!pinnedPool.includes(c.id)).map(c=>c.id);
  rememberModules(rewardHistory.banished);crystals=20;rng=1000;openOffer([25,5,21]);
  action('lock').click();card(25).click();action('reroll').click();
  equal([pendingReward.options[0],highestQuality(pendingReward.options.slice(1))],[25,'common'],'重抽普通档时只保留原锁定的传说');
  checkpoint();action('unlock').click();action('banish').click();card(5).click();
  equal(pendingReward.options,[25,12],'读档解锁后，放逐仍受这次普通档的上限约束');
  rng=1000;showReward();
  check(action('reroll').disabled,'下一次普通档没有新候选时禁用重抽');
  const funds=crystals;
  changeReward(pendingReward,'reroll',null,null);
  equal([pendingReward.options,crystals,rng],[[25,12],funds,1000],'无合法重抽保留原牌、晶币和随机数');
  openOffer([12]);checkpoint();action('banish').click();card(12).click();
  equal(pendingReward.options,[],'旧存档没有记录品质时，放逐最后一张普通牌也不会补入稀有或传说');
  rewardHistory.banished=bans;
  owned=[0];visit(chart.nodes.find(node=>node.type==='prep'));crystals=10;
  const only=[3,6,15],filtered=voyagePool().filter(c=>!only.includes(c.id)).map(c=>c.id);
  rememberModules(filtered);rewardHistory.banished.push(...filtered);openOffer(only,'prep');pendingReward.next='prep';writeVoyage();
  check(action('reroll').disabled,'无新候选不收取重抽费');
  const frozenRng=rng;changeReward(pendingReward,'reroll',null,null);equal([crystals,rng],[10,frozenRng],'牌池耗尽时保持余额和随机数');
  for(const id of only){crystals=4;showReward();action('banish').click();card(id).click();}
  checkpoint();equal(pendingReward.options,[],'最后一张放逐后允许存读档');byName('继续').click();
  equal([pendingReward.kind,rewardHistory.prepClaimed],['prep',true],'空奖励只结算一次并进入整备');
  newRun(testSeed);equal([rewardHistory.seen,rewardHistory.banished],[[],[]],'新航次重置已见和放逐');
  const bitmap=document.createElement('canvas');bitmap.width=116;bitmap.height=32;
  for(const c of moduleCatalog){drawRewardDemo(bitmap,c,.27);drawRewardDemo(bitmap,c,.8);check(Boolean(rewardMagnitude(c)),c.name+' 有效果预览与数值');}
  return assertions+' 项检查通过 · 奖励消费、读档、放逐范围、整备、品质边界、'+cards.length+' 张卡预览'+(trialDraft?'及试玩记录':'');
}

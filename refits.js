// One specialization per voyage. Both arrows share per-room charges.
const refits={
  fork:['连跳分裂','第 3 跳分出一枚副箭，对 4 格内另一名敌人造成 3 点伤害。'],
  relay:['标记连爆','引爆时，对 3 格内另一名带标敌人追加 3 点伤害，保留其标记。'],
  trace:['回程留痕','主动收箭首次穿伤处留下 1.5 秒光环，抵消一枚敌弹。'],
  counter:['打断反击','首次打断蓄力时反击，造成 2 点伤害。'],
  twins:['双生交汇','两箭同趟回程扫中同一目标，追加 3 点伤害。'],
  rhythm:['连贯接箭','首次三连共鸣获得 0.8 秒无敌。']
};
const refitCost=4;
const refitStyles={fork:'裂星连跳',relay:'传印连爆',counter:'截频连击',trace:'余波回廊',twins:'双生共振',rhythm:'三拍强奏'};
const deepRefits={
  counter:'4 秒内再次打断，反击 3 点并重置计时，最多追加 2 次。',
  trace:'0.5 秒和 1 秒后各震荡一次，对 2 格内最多 3 名普通敌人各造成 1 点，消弹后仍生效。',
  twins:'交汇处产生一次共振，对 2.5 格内最多 3 名其他普通敌人各造成 2 点。',
  rhythm:'同时强化 3 秒，接下来两次去程主命中各追加 1 点。'
};
function refitStyle(id){
  return bossRulesVersion>=9?refitStyles[id]:refits[id][0];
}
function refitCount(row){return Number(!!row.refitUsed)+(row.advancedUses??0);}
function refitContribution(row){
  return '触发 '+(row.refitTriggers??refitCount(row))+' 次 · 直伤 '+(row.refitDamage??0)+
    (row.refitBlocks?' · 消弹 '+row.refitBlocks:'')+(row.refitMarks?' · 传印 '+row.refitMarks:'');
}
function dealRefitDamage(enemy,amount,kind,arrow){
  const hp=enemy.hp;
  loseEnemyHealth(enemy,amount,kind,arrow);
  if(bossRulesVersion>=9 && enemy.hp<hp)m.refitDamage=roundDamage((m.refitDamage??0)+hp-Math.max(0,enemy.hp));
}
function counterRefit(enemy){
  if(enemy.hp<=0)return;
  if(triggerRefit('counter',enemy)){
    if(bossRulesVersion>=9)m.counterUntil=t+4;
    dealRefitDamage(enemy,2);
  }else if(m.counterUntil>=t && (m.advancedUses??0)<2){
    m.counterUntil=t+4;m.advancedUses=(m.advancedUses??0)+1;
    dealRefitDamage(enemy,3);
    refitSignal('counter',enemy,'连击 +3');
    counterFinale(enemy);
  }
}
function refitPulse(center,radius,power){
  const targets=live().filter(e=>e!==center && !e.boss && !e.part && !e.elite && !e.ward && !e.pillar &&
    !e.prism && !e.relayPost && !tetherProtected(e) && !(e.shieldUntil>t) && !reflectsArrow(e) && dist(center,e)<=radius)
    .sort((x,y)=>dist(center,x)-dist(center,y)).slice(0,3);
  for(const target of targets){dealRefitDamage(target,power);arrowImpact(target,'echo');}
}
function tickResidue(){
  const wave=m.residue;
  if(!wave || t<wave.next)return;
  refitPulse(wave,2,1);
  m.advancedUses=(m.advancedUses??0)+1;
  if(m.advancedUses===2)delete m.residue;
  else wave.next+=.5;
}
function rhythmRefit(){
  if(!triggerRefit('rhythm',p))return;
  if(finaleReady('rhythm'))openFinale('rhythm',p).charges=3;
  inv=Math.max(inv,t+.8);
  if(bossRulesVersion>=9)m.rhythmUntil=t+3;
}
function rhythmHit(enemy){
  if(!(m.rhythmUntil>t) || enemy.hp<=0 || (m.advancedUses??0)>=2)return;
  m.advancedUses=(m.advancedUses??0)+1;
  dealRefitDamage(enemy,1);
}
const advancedRefits={
  fork:'此后每隔至少 2 秒，第三跳还能再分裂，最多追加 2 次。',
  relay:'此后每隔至少 2 秒，引爆给 3 格内一个未标记的小怪挂标 3 秒，最多 2 次。'
};
function refitEffect(id){
  const extra=bossRulesVersion>=9 && deepRefits[id]?'每舱一次。'+deepRefits[id]:
    (bossRulesVersion>=8 && advancedRefits[id] || '每舱一次。');
  return refits[id][1]+extra+finaleHint(id);
}
function supportsRefit(id,arrow,build){
  if(!Object.hasOwn(refits,id))return false;
  if(id==='fork')return arrow!=='静默' && build.includes(0);
  if(id==='relay')return build.includes(3) && !build.includes(18);
  if(id==='counter')return build.includes(6);
  if(id==='twins')return arrow==='双生' && !build.includes(18);
  return id!=='trace' || !build.includes(18);
}
function refitReady(id){
  return rewardHistory.refit===id && !m.refitUsed && bossRulesVersion>=7 && !training && !sparring;
}
function refitSignal(id,at,msg){
  fx.push({x:at.x,y:Math.max(1,at.y-.55),msg,end:t+.64,...(bossRulesVersion>=9?{refit:id}:{})});
}
function triggerRefit(id,at){
  if(!refitReady(id))return false;
  m.refitUsed=true;
  refitSignal(id,at,refitStyle(id));
  return true;
}
function refitBurst(id,source){
  const repeat=!!m.refitUsed;
  if(repeat){
    if(bossRulesVersion<8 || training || sparring || rewardHistory.refit!==id ||
       !(m.advancedReady<=t) || (m.advancedUses??0)>=2)return;
  }else if(!refitReady(id))return;
  const spread=repeat && id==='relay';
  const target=nearest(source,live().filter(e=>e!==source && !e.prism && !e.pillar && !e.part &&
    !(e.shieldUntil>t) && !reflectsArrow(e) && !tetherProtected(e) &&
    (e.type!==regentType || behindRegent(e,source)) &&
    (spread?!e.boss && !e.ward && !(e.knot>t):id==='fork' || e.knot>t) &&
    dist(source,e)<=(id==='fork'?4:3)));
  if(!target)return;
  if(repeat){
    m.advancedUses=(m.advancedUses??0)+1;
    refitSignal(id,target,(spread?'传印':'追击')+' '+m.advancedUses+'/2');
  }else triggerRefit(id,target);
  if(bossRulesVersion>=8)m.advancedReady=t+2;
  recordArrowRay(source.x,source.y,target,'splitRay');
  if(spread){
    writeMark(target,false,3);
    if(bossRulesVersion>=9)m.refitMarks=(m.refitMarks??0)+1;
  }else dealRefitDamage(target,3);
}
function returnRefit(enemy,arrow){
  if(arrow.deliberate && triggerRefit('trace',enemy)){
    m.trace={x:enemy.x,y:enemy.y,until:t+1.5};
    if(bossRulesVersion>=9)m.residue={x:enemy.x,y:enemy.y,next:t+.5};
  }else if(twinArrow && enemy.hp>0 && (arrow===a?twinArrow:a).hit?.has(enemy) && triggerRefit('twins',enemy)){
    dealRefitDamage(enemy,3,'return',arrow);
    if(bossRulesVersion>=9)refitPulse(enemy,2.5,2);
  }
}
function refitAbsorbs(shot,next){
  const trace=m.trace;
  if(!trace || shot.reflected || trace.until<=t || segmentDistance(trace,shot,next)>.85)return false;
  if(bossRulesVersion>=9)m.refitBlocks=1;
  delete m.trace;arrowImpact(trace,'echo');return true;
}
function refitActions(shop){
  const choice=rewardHistory.refit;
  const label=choice?'已改装 · '+refits[choice][0]:'航程改装　本航次限选一项（'+refitCost+' 晶币）';
  return [label,()=>{
    if(pendingReward!==shop || rewardHistory.refit)return;
    const actions=Object.entries(refits).filter(([key])=>supportsRefit(key,voyageArrow,owned)).map(([key,[name]])=>
      [name+(bossRulesVersion>=9?' · '+refitStyle(key):'')+'　'+refitEffect(key),()=>{
        if(pendingReward!==shop || crystals<refitCost || rewardHistory.refit || !supportsRefit(key,voyageArrow,owned))return;
        rewardHistory.refit=key;spendCrystals(refitCost,'改装·'+name);
        noteUnlock('航程改装 · '+refitStyle(key));sound.play('link');showReward();writeVoyage();
        if(bossRulesVersion>=9)announceRefit(key);
      },{disabled:crystals<refitCost}]);
    actions.push(['取消',showReward]);
    panel('仅本航次可用，选定后不可更换。每舱重置。花费 '+refitCost+' 晶币，'+
      (crystals<refitCost?'还差 '+(refitCost-crystals)+' 晶币。':'购后余 '+(crystals-refitCost)+' 晶币。'),actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{badge:'refit',disabled:!!choice}];
}
function saleAt(node,zone=sector){
  return bossRulesVersion>=7 && node.type==='shop' && node.layer>2 &&
    chartRandom(Math.imul(seed^0x1627d9,0x85ebca77),zone,node.id)()<.25;
}
function shopArrival(node){
  const stock=rollStock(),shop={kind:'shop',stock,healed:false};
  if(bossRulesVersion<7)return shop;
  const reserved=rewardHistory.reserved;
  if(reserved!==undefined){
    delete rewardHistory.reserved;
    if(eligible(reserved) && voyagePool().some(c=>c.id===reserved) && stock.length){
      const found=stock.find(item=>item.id===reserved);
      const item=found??{id:reserved,price:marketPrice(regularShopPrice(moduleCatalog[reserved])),sold:false};
      if(!found)stock[stock.length-1]=item;
      item.held=true;
    }else shop.released=true;
    const arrival=trialArrival();
    if(arrival)arrival.hold=shop.released?'失效':'兑现';
  }
  if(stock.length && saleAt(node)){
    const item=stock[0];
    item.sale=true;item.price=Math.max(discountShopPrice,item.price-2);
  }
  return shop;
}
function anotherShop(){
  let map=chart,from=nodeId;
  while(map){
    const seen=new Set(),queue=[...map.nodes[from].exits];
    while(queue.length){
      const id=queue.pop();if(seen.has(id))continue;
      seen.add(id);
      const node=map.nodes[id];
      if(node.type==='shop')return true;
      queue.push(...node.exits);
    }
    if(map.sector>=2 || !warpFrom(map,map.nodes[map.boss]))return false;
    map=voyageChart(map.sector+1);from=map.start;
  }
  return false;
}
function cancelReservation(){
  if(rewardHistory.reserved===undefined)return;
  delete rewardHistory.reserved;
  const row=trialArrival();
  if(row?.reserved)delete row.reserved;
  else if(row && !row.hold)row.hold='失效';
}
function reserveAction(shop){
  const held=rewardHistory.reserved,possible=anotherShop();
  const items=shop.stock.filter(item=>!item.sold && eligible(item.id));
  const label=held!==undefined?'取消留货　'+moduleCatalog[held].name:
    !possible?'留货　后续没有流动商店':!items.length?'留货　没有可留商品':'跨店留货　免费保留一个普通货架名额';
  return [label,()=>{
    if(pendingReward!==shop)return;
    if(held!==undefined){cancelReservation();showReward();writeVoyage();return;}
    if(!possible)return;
    const actions=items.map(item=>[moduleCatalog[item.id].name+'　'+moduleDescription(moduleCatalog[item.id]),()=>{
      if(pendingReward!==shop || !shop.stock.includes(item) || item.sold || !eligible(item.id) || !anotherShop())return;
      rewardHistory.reserved=item.id;
      const row=trialArrival();
      if(row)row.reserved=true;
      showReward();writeVoyage();
    },{glyph:item.id}]);
    actions.push(['取消',showReward]);
    panel('下一家流动商店留货一件，占一个货架位，按到店价出售。路线可能绕开商店。买入、放逐或不再可装配时自动取消。',actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{badge:'hold',disabled:held===undefined && (!possible || !items.length)}];
}

// One specialization per voyage. The two advanced effects share a single
// cooldown and charge count across the two arrows of a twin volley.
const refits={
  fork:['连跳分裂','第 3 跳分出一枚副箭，对 4 格内另一名敌人造成 3 点伤害。'],
  relay:['标记连爆','引爆时，对 3 格内另一名带标敌人追加 3 点伤害，保留其标记。'],
  trace:['回程留痕','主动收箭首次穿伤处留下 1.5 秒光环，抵消一枚敌弹。'],
  counter:['打断反击','首次打断蓄力时反击，造成 2 点伤害。'],
  twins:['双生交汇','两箭同趟回程扫中同一目标，追加 3 点伤害。'],
  rhythm:['连贯接箭','首次三连共鸣获得 0.8 秒无敌。']
};
const refitCost=4;
const advancedRefits={
  fork:'此后每隔至少 2 秒，第三跳还能再分裂，最多追加 2 次。',
  relay:'此后每隔至少 2 秒，引爆给 3 格内一个未标记的小怪挂标 3 秒，最多 2 次。'
};
function refitEffect(id){
  return refits[id][1]+(bossRulesVersion>=8 && advancedRefits[id] || '每舱一次。');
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
function triggerRefit(id,at){
  if(!refitReady(id))return false;
  m.refitUsed=true;
  fx.push({x:at.x,y:Math.max(1,at.y-.55),msg:refits[id][0],end:t+.64});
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
    fx.push({x:target.x,y:Math.max(1,target.y-.55),msg:(spread?'传印':'追击')+' '+m.advancedUses+'/2',end:t+.64});
  }else triggerRefit(id,target);
  if(bossRulesVersion>=8)m.advancedReady=t+2;
  recordArrowRay(source.x,source.y,target,'splitRay');
  if(spread)writeMark(target,false,3);
  else loseEnemyHealth(target,3);
}
function returnRefit(enemy,arrow){
  if(arrow.deliberate && triggerRefit('trace',enemy)){
    m.trace={x:enemy.x,y:enemy.y,until:t+1.5};
  }else if(twinArrow && enemy.hp>0 && (arrow===a?twinArrow:a).hit?.has(enemy) && triggerRefit('twins',enemy)){
    loseEnemyHealth(enemy,3,'return',arrow);
  }
}
function refitAbsorbs(shot,next){
  const trace=m.trace;
  if(!trace || shot.reflected || trace.until<=t || segmentDistance(trace,shot,next)>.85)return false;
  delete m.trace;arrowImpact(trace,'echo');return true;
}
function refitActions(shop){
  const choice=rewardHistory.refit;
  const label=choice?'已改装 · '+refits[choice][0]:'航程改装　本航次限选一项（'+refitCost+' 晶币）';
  return [label,()=>{
    if(pendingReward!==shop || rewardHistory.refit)return;
    const actions=Object.entries(refits).filter(([key])=>supportsRefit(key,voyageArrow,owned)).map(([key,[name]])=>
      [name+'　'+refitEffect(key),()=>{
        if(pendingReward!==shop || crystals<refitCost || rewardHistory.refit || !supportsRefit(key,voyageArrow,owned))return;
        rewardHistory.refit=key;spendCrystals(refitCost,'改装·'+name);
        noteUnlock('航程改装 · '+name);sound.play('link');showReward();writeVoyage();
      },{disabled:crystals<refitCost}]);
    actions.push(['取消',showReward]);
    panel('仅本航次可用，选定后不可更换。每舱重置。花费 '+refitCost+' 晶币，'+
      (crystals<refitCost?'还差 '+(refitCost-crystals)+' 晶币。':'购后余 '+(crystals-refitCost)+' 晶币。'),actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{disabled:!!choice}];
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
    }]);
    actions.push(['取消',showReward]);
    panel('下一家流动商店留货一件，占一个货架位，按到店价出售。路线可能绕开商店。买入、放逐或不再可装配时自动取消。',actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{disabled:held===undefined && (!possible || !items.length)}];
}

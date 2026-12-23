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
function refitCount(row){return row.refitPulses??(Number(!!row.refitUsed)+(row.advancedUses??0));}
function refitContribution(row){
  const bonus=row.refitBonus;
  return '触发 '+(row.refitTriggers??refitCount(row))+' 次 · 直伤 '+(row.refitDamage??0)+
    (bonus?' · 加伤命中 '+bonus.hits+' 次 · 额外扣血 '+bonus.damage:
      bossRulesVersion>=18 && ['relay','fork'].includes(rewardHistory.refit)?' · 加伤未知':'')+
    (row.refitBlocks?' · 消弹 '+row.refitBlocks:'')+(row.refitMarks?' · 传印 '+row.refitMarks:'');
}
function dealRefitDamage(enemy,amount,kind,arrow,pulse){
  const hp=enemy.hp;
  loseEnemyHealth(enemy,amount,kind,arrow);
  if(bossRulesVersion>=9 && enemy.hp<hp){
    m.refitDamage=roundDamage((m.refitDamage??0)+hp-Math.max(0,enemy.hp));
    if(m.impact)creditRefit(pulse);
    return true;
  }
  return false;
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
function refitPulse(center,radius,power,pulse){
  const targets=live().filter(e=>e!==center && !e.boss && !e.part && !e.elite && !e.ward && !e.pillar &&
    !e.prism && !e.relayPost && !tetherProtected(e) && !(e.shieldUntil>t) && !reflectsArrow(e) && dist(center,e)<=radius)
    .sort((x,y)=>dist(center,x)-dist(center,y)).slice(0,3);
  for(const target of targets){dealRefitDamage(target,power,undefined,undefined,pulse);arrowImpact(target,'echo');}
}
function tickResidue(){
  const wave=m.residue;
  if(!wave || t<wave.next)return;
  refitPulse(wave,2,1,wave.pulse);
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
  if(dealRefitDamage(enemy,1) && m.impact)m.impact.spent++;
}
const advancedRefits={
  fork:'此后每隔至少 2 秒，第三跳还能再分裂，最多追加 2 次。',
  relay:'此后每隔至少 2 秒，引爆给 3 格内一个未标记的小怪挂标 3 秒，最多 2 次。'
};
function refitEffect(id){
  if(bossRulesVersion>=13){
    const path=refitPath(id);
    if(bossRulesVersion>=27)return path.base+' '+path.detail+' 两件强化 · '+path.core+'。'+taskText(id)+'觉醒 · '+path.awake+'。'+finaleHint(id);
    return path.base+' '+path.detail+' 适配两件 · '+path.core+'。'+(awakeningCost()===4?'四':'三')+'件觉醒 · '+path.awake+'。'+finaleHint(id);
  }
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
  if(bossRulesVersion>=12 && m.effectiveRecalls!==undefined)m.refitAt=Number(t.toFixed(2));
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
  if(bossRulesVersion>=13){
    if(arrow.deliberate && activeRefit('trace'))pulseOnReturn(enemy);
    if(rewardHistory.refit==='twins')twinCross(enemy,arrow,true);
    return;
  }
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
  if(!trace || trace.spent || shot.reflected || trace.until<=t)return false;
  if(trace.to){
    if(Math.min(segmentDistance(shot,trace,trace.to),segmentDistance(next,trace,trace.to))>traceRadius)return false;
  }else if(segmentDistance(trace,shot,next)>.85)return false;
  if(bossRulesVersion>=9)m.refitBlocks=(m.refitBlocks??0)+1;
  if(m.impact)creditRefit();
  if(bossRulesVersion>=18)trace.spent=true;
  else delete m.trace;
  arrowImpact(bossRulesVersion>=18?shot:trace,'echo');return true;
}
// The first boss uses the existing prize checkpoint. Rebuilding the panel
// after reload must not draw from the voyage RNG or reroll the offer.
const refitRoots={fork:0,relay:3,counter:6};
function outerRefitChoices(){
  const keys=['twins','fork','relay','counter','trace','rhythm'];
  const compatible=keys.filter(id=>supportsRefit(id,voyageArrow,owned));
  // Stable ties preserve the original arrow and root preferences.
  if(bossRulesVersion>=13){
    const progress=id=>Math.min(awakeningCost(),growthCards(id).length);
    compatible.sort((left,right)=>progress(right)-progress(left));
  }
  const choices=compatible.slice(0,3).map(id=>({id}));
  // Long Line and Silent arrows can leave fewer than three compatible fits.
  // Only supply a missing root when necessary, respecting banished modules.
  for(const [id,root] of Object.entries(refitRoots)){
    if(choices.length===3)break;
    if(eligible(root) && supportsRefit(id,voyageArrow,[...owned,root]))choices.push({id,root});
  }
  return choices;
}
function showOuterRefits(prize){
  const choices=outerRefitChoices();
  const actions=choices.map(({id,root})=>{
    const [name,effect]=refits[id],extra=root===undefined?'':' · 赠'+moduleCatalog[root].name;
    return [name+extra+'　'+(bossRulesVersion>=13?refitPath(id).base:effect),()=>{
      if(pendingReward!==prize || rewardHistory.refit || !outerRefitChoices().some(row=>row.id===id && row.root===root))return;
      if(root!==undefined)grant(root);
      rewardHistory.refit=id;
      chooseTrialRefit(name);
      recordTrialStyle(id);
      noteUnlock('免费改装 · '+refitStyle(id));
      sound.play('link');
      afterReward();
      announceRefit(id);
    },{tip:refitEffect(id)}];
  });
  actions.push(['跳过改装　之后可在商店花 '+refitCost+' 晶币改装',()=>{
    if(pendingReward!==prize)return;
    chooseTrialRefit('跳过');afterReward();
  }]);
  panel(prize.text,actions);
  showBossPrize(prize.text);
  const host=instruments.panel;
  host.classList.add('refit-prize');
  // Multiple first-clear unlocks must not push the actual reward below the fold.
  host.querySelector('.prize-banner').append(host.querySelector('.panel-copy'));
  const detail=host.querySelector('.prize-detail'),unlocks=detail.querySelectorAll('.signal-item');
  if(unlocks.length){
    const journal=document.createElement('details');
    journal.append(reportNode('summary','','本次解锁 · '+unlocks.length+' 条记录'),detail);
    host.append(journal);
  }else detail.remove();
  const title='航程改装 · 免费'+(choices.length===3?'三选一':'选一项');
  const heading=bossRulesVersion>=13?refitGuide(choices.map(row=>row.id),title):reportNode('h3','refit-title',title);
  if(bossRulesVersion<13)heading.append(reportNode('small','','本航次有效 · 选定后不可更换'));
  const group=host.querySelector('.panel-actions');
  group.style.setProperty('--refit-count',choices.length);
  group.before(heading);
  const buttons=host.querySelectorAll('.panel-actions button');
  choices.forEach(({id,root},i)=>{
    const button=buttons[i],icon=document.createElement('canvas');
    icon.width=icon.height=32;icon.setAttribute('aria-hidden','true');
    icon.getContext('2d').drawImage(refitTile(id),0,0);
    button.classList.add('refit-pick');button.dataset.refit=id;
    button.style.setProperty('--refit-color',refitArt[id][0]);
    const title=reportNode('b','',button.firstChild.textContent.trim());
    if(root!==undefined && bossRulesVersion>=13){
      title.textContent=refits[id][0];
      title.append(reportNode('em','refit-gift','赠'+moduleCatalog[root].name));
    }
    title.prepend(icon);button.firstChild.replaceWith(title);
    const finale=id==='twins' && bossRulesVersion<13?null:finaleCards[id];
    button.append(reportNode('small','',bossRulesVersion>=13?growthLabel(id)+' · '+finale[0]:
      finale?'终极 · '+finale[0]:'交汇共振 · 范围伤害'));
  });
  host.setAttribute('aria-label',title);
  host.scrollTop=0;
  if(bossRulesVersion>=13)previewRefits(group);
  showTrialRefits(choices);
}
function refitActions(shop){
  const choice=rewardHistory.refit;
  if(bossRulesVersion>=13 && !choice)recordRefitShelf();
  const early=bossRulesVersion>=12 && sector===0;
  const label=choice?'已改装 · '+refits[choice][0]:'航程改装　'+(early?'提前安装，替代首领后的免费改装':'本航次限选一项');
  return [label,()=>{
    if(pendingReward!==shop || rewardHistory.refit)return;
    if(bossRulesVersion>=13)recordRefitShelf(true);
    const available=Object.entries(refits).filter(([key])=>supportsRefit(key,voyageArrow,owned));
    const actions=available.map(([key,[name]])=>
      [name+(bossRulesVersion>=9?' · '+refitStyle(key):'')+'　'+(bossRulesVersion>=13?growthLabel(key)+' · '+refitPath(key).base:refitEffect(key)),()=>{
        if(pendingReward!==shop || crystals<refitCost || rewardHistory.refit || !supportsRefit(key,voyageArrow,owned))return;
        rewardHistory.refit=key;spendCrystals(refitCost,'改装·'+name);
        if(bossRulesVersion>=27)checkAwakening();
        noteUnlock('航程改装 · '+refitStyle(key));sound.play('link');refreshStation('已改装「'+name+'」',refitCost);
        if(bossRulesVersion>=9 && !rewardHistory.awakenedBy)announceRefit(key);
      },{disabled:crystals<refitCost,tip:refitEffect(key)}]);
    actions.push(['取消',showReward]);
    panel((early?'击破外环首领后可免费选一次。现在购买将放弃免费机会。':'')+'仅本航次可用，选定后不可更换。每舱重置。花费 '+refitCost+' 晶币，'+
      (crystals<refitCost?'还差 '+(refitCost-crystals)+' 晶币。':'购后余 '+(crystals-refitCost)+' 晶币。'),actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    if(bossRulesVersion>=13){
      const group=instruments.panel.querySelector('.panel-actions'),ids=available.map(([key])=>key);
      if(ids.length)group.before(refitGuide(ids,'改装效果'));
      previewRefits(group,ids);
    }
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{badge:'refit',cost:choice?0:refitCost,disabled:!!choice}];
}
function saleAt(node,zone=sector){
  return bossRulesVersion>=7 && node.type==='shop' && node.layer>2 &&
    chartRandom(Math.imul(seed^0x1627d9,0x85ebca77),zone,node.id)()<.25;
}
function shopArrival(node,preview=false){
  // Forecast with a private copy of the voyage stream. Never claim a reservation on the door.
  let state=rng;
  const stock=preview?rollStock(()=> (state=nextRandomState(state))/4294967296,node):rollStock();
  const shop={kind:'shop',stock,healed:false};
  if(bossRulesVersion<7)return shop;
  const reserved=rewardHistory.reserved;
  if(reserved!==undefined){
    if(!preview)delete rewardHistory.reserved;
    if(eligible(reserved) && voyagePool().some(c=>c.id===reserved) && stock.length){
      const found=stock.find(item=>item.id===reserved);
      const item=found??{id:reserved,price:marketPrice(regularShopPrice(moduleCatalog[reserved])),sold:false};
      if(!found)stock[stock.length-1]=item;
      item.held=true;
    }else shop.released=true;
    const arrival=!preview && trialArrival();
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
    if(map.sector===2 || !warpFrom(map,map.nodes[map.boss]))return false;
    map=voyageChart(nextSector(map.sector));from=map.start;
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
    if(held!==undefined){cancelReservation();refreshStation('已取消留货');return;}
    if(!possible)return;
    const actions=items.map(item=>[moduleCatalog[item.id].name+'　'+moduleDescription(moduleCatalog[item.id]),()=>{
      if(pendingReward!==shop || !shop.stock.includes(item) || item.sold || !eligible(item.id) || !anotherShop())return;
      rewardHistory.reserved=item.id;
      const row=trialArrival();
      if(row)row.reserved=true;
      refreshStation('已留货「'+moduleCatalog[item.id].name+'」');
    },{glyph:item.id}]);
    actions.push(['取消',showReward]);
    panel('下一家流动商店留货一件，占一个货架位，按到店价出售。路线可能绕开商店。买入、放逐或不再可装配时自动取消。',actions);
    instruments.panel.classList.add('station-service');instruments.panel.scrollTop=0;
    instruments.panel.querySelector('button:enabled')?.focus({preventScroll:true});
  },{badge:'hold',disabled:held===undefined && (!possible || !items.length)}];
}

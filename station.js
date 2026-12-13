// Versioned with the route so reloading a voyage cannot change its prices.
const stationMarket=()=>archiveEnabled && bossRulesVersion>=6;

// Each route can only visit a node once. The persisted identity also covers
// retries from a mid-fight checkpoint and two tabs playing the same save.
const commissions=[
  {key:'leap',title:'跃频 · 星桥',task:'单趟连跳达到 5 次',steps:[1,8,24],style:'流星蜜金'},
  {key:'mark',title:'标频 · 潮痕',task:'回程引爆标记',steps:[1,6,18],style:'月海微光'},
  {key:'break',title:'截频 · 止拍',task:'打断敌人的蓄力',steps:[1,4,12],style:'暮色极光'}
];
const commissionPayouts=[15,30,55];
const commissionIds=[
  ...commissions.flatMap(track=>track.steps.map(step=>track.key+'/'+step)),
  ...silenceRules.map((_,i)=>'silence/'+(i+1))
];
function commissionCount(key){
  let count=0;
  for(const fact of archiveFacts)if(fact.startsWith('duty/'+key+'/'))count++;
  return count;
}
function recordCommission(key){
  if(!stationMarket() || training || phase!=='play' || !voyageId || nodeId===null)return;
  const fact='duty/'+key+'/'+voyageId+'/'+sector+'/'+nodeId;
  if(archiveFacts.has(fact))return;
  const track=commissions.find(item=>item.key===key),count=commissionCount(key);
  if(count>=track.steps.at(-1) || !discover(fact))return;
  if(track.steps.includes(count+1))noteUnlock(track.title+' · 已达成 '+(count+1)+' 舱');
}
function pendingCommissions(wallet){
  const ready=[];
  for(const track of commissions){
    const count=commissionCount(track.key);
    track.steps.forEach((step,i)=>{
      if(count>=step)ready.push({id:track.key+'/'+step,amount:commissionPayouts[i]});
    });
  }
  for(let i=1;i<=silenceRules.length;i++){
    if(archiveFacts.has('clear/'+i))ready.push({id:'silence/'+i,amount:15+5*i});
  }
  if(bossRulesVersion>=9)for(const id of archiveFacts){
    if(!id.startsWith('bounty/'))continue;
    const amount=dutyPrize(id);
    if(amount)ready.push({id,amount});
  }
  return ready.filter(row=>!wallet.claimed.includes(row.id));
}
const commissionValue=rows=>rows.reduce((sum,row)=>sum+row.amount,0);
function claimCommissions(){
  withEchoLock(()=>{
    if(phase!=='mirror' || !instruments.panel.classList.contains('commission-board'))return;
    const wallet=readMeta()??meta,ready=pendingCommissions(wallet),amount=commissionValue(ready);
    if(!amount){showCommissions();return;}
    const next={...wallet,echoes:wallet.echoes+amount,claimed:[...wallet.claimed,...ready.map(row=>row.id)]};
    try{localStorage.setItem(metaKey,JSON.stringify(next));}catch{showCommissions('未能保存，奖励仍可领取。');return;}
    Object.assign(meta,next);sound.play('coin');showCommissions('已领取 '+amount+' 残响。');draw();
  });
}
function showCommissions(message=''){
  Object.assign(meta,readMeta()??meta);
  const ready=pendingCommissions(meta),amount=commissionValue(ready);
  panel('领航委托 · 持有 '+meta.echoes+' 残响　'+(message||(bossRulesVersion>=8?'外观自动入柜，残响在此领取。':'每项每舱计一次，跨航次累计。')),[
    [amount?'领取 '+ready.length+' 项 · +'+amount+' 残响':'暂无待领奖励',claimCommissions,{disabled:!amount}],
    ['返回镜舱',()=>showMirror()]
  ]);
  const board=document.createElement('div');board.className='commission-list';
  board.tabIndex=0;board.setAttribute('role','region');board.setAttribute('aria-label','委托目标与奖励');
  const add=(title,task,count,limit,prize)=>{
    const item=document.createElement('section'),head=document.createElement('b'),bar=document.createElement('progress');
    head.textContent=title+'　'+count+' / '+limit;
    bar.max=limit;bar.value=count;bar.setAttribute('aria-label',title+'进度');
    const desc=document.createElement('span'),reward=document.createElement('small');
    desc.textContent=task;reward.textContent=prize;
    item.append(head,desc,bar,reward);board.append(item);
  };
  if(bossRulesVersion>=8)addDutyGoals(add);
  for(const track of commissions){
    const count=commissionCount(track.key),next=track.steps.findIndex(v=>v>count);
    const goal=next===-1?'已完成 · 衣柜可兑换'+track.style:'下阶段 +'+commissionPayouts[next]+' 残响 · 最终开放'+track.style;
    add(track.title,track.task,count,track.steps[next]??track.steps.at(-1),goal);
  }
  const cleared=silenceRules.filter((_,i)=>archiveFacts.has('clear/'+(i+1))).length;
  const level=silenceRules.findIndex((_,i)=>!archiveFacts.has('clear/'+(i+1)))+1;
  add('静默 · 深潜','各难度首次击破终局首领',cleared,silenceRules.length,
    level?'静默 '+level+' 首通 +'+(15+level*5)+' 残响':'全部完成');
  const host=instruments.panel;
  host.classList.add('commission-board');host.querySelector('.panel-actions').before(board);
  host.scrollTop=0;host.querySelector('button:enabled')?.focus({preventScroll:true});
}
function marketPrice(base){
  if(base===discountShopPrice)return base;
  return Math.round(base*(stationMarket()?1+Math.min(2,sector)*.5:1))+Number(silenceLevel>=4);
}
const showcasePrice=()=>sector===1?12:15;
function showcaseCard(){
  if(!stationMarket() || !sector)return null;
  const choices=moduleOptions(voyagePool(),owned,voyageArrow).filter(c=>c.quality==='legendary');
  if(!choices.length)return null;
  // The showcase is separate from the three rotating slots. Peeking at a
  // door or restocking never changes its roll or consumes the voyage RNG.
  const roll=chartRandom(seed^0x225dea19,sector,nodeId);
  return choices[Math.floor(roll()*choices.length)].id;
}
function marketShelf(shop){
  if(!stationMarket() || !sector)return shop.stock;
  if(shop.showcase===undefined){
    const id=showcaseCard();
    shop.showcase=id===null?null:{id,price:showcasePrice(),sold:false};
    if(shop.showcase)rememberModules([id]);
  }
  return shop.showcase?[...shop.stock,shop.showcase]:shop.stock;
}
// Do not let removal strand prerequisites (including jump-mark + long line).
function removableModules(){
  return [...new Set(owned)].filter(id=>{
    if(['root','basic'].includes(cardKind(id)))return false;
    const rest=owned.filter(x=>x!==id);
    return rest.every(other=>cardKind(other)==='basic' ||
      canTakeModule(moduleCatalog[other],rest.filter(x=>x!==other),poolArrow()));
  });
}
function serviceTargets(stop,key){
  return key==='forged'?upgradeChoices().filter(id=>stop.kind==='prep' || owned.includes(id)):removableModules();
}
function servicePrice(stop,key){
  return key==='scrapped'?5:8+Math.min(2,sector)+(stop.kind==='prep'?2:0);
}
function serviceAction(stop,key){
  const forge=key==='forged',name=forge?'精炼':'拆卸',cost=servicePrice(stop,key);
  const options=serviceTargets(stop,key);
  const detail=forge?(stop.kind==='prep'?'任选基础属性 +1 级':'已装基础模块升 1 级'):'移除一件进阶或失真模块';
  const info=stop[key]?'本舱已使用':!options.length?(forge?'暂无可升级的基础模块':'暂无可安全拆卸的模块'):detail+'（'+cost+' 晶币）';
  return [name+'　'+info,()=>showService(stop,key),{badge:key,disabled:stop[key] || !options.length || crystals<cost}];
}
function showService(stop,key){
  if(stop!==pendingReward || stop[key] || !stationMarket())return;
  const cost=servicePrice(stop,key),forge=key==='forged';
  const actions=serviceTargets(stop,key).map(id=>{
    const card=moduleCatalog[id];
    const label=(forge?card.name+' · '+level(id)+' → '+(level(id)+1)+' 级':'拆卸「'+card.name+'」')+'　'+
      (forge && id===12?rewardMagnitude(card):moduleDescription(card));
    return [label,()=>{
      if(stop!==pendingReward || stop[key] || crystals<cost || !serviceTargets(stop,key).includes(id))return;
      if(forge)grant(id);
      else owned.splice(owned.indexOf(id),1);
      spendCrystals(cost,forge?'精炼':'拆卸',id);stop[key]=true;
      sound.play('coin');showReward();writeVoyage();
    },{glyph:id}];
  });
  actions.push(['取消',showReward]);
  panel((forge?'精炼 · 选择基础模块':'拆卸 · 移除整件模块，效果和代价一并消失')+'　花费 '+cost+' / 持有 '+crystals+' 晶币。',actions);
  instruments.panel.classList.add('station-service');
  instruments.panel.scrollTop=0;
  instruments.panel.querySelector('button')?.focus({preventScroll:true});
}
function styleShop(shelf){
  const host=instruments.panel;
  host.classList.add('station-shop');
  const match=recommendShelf(shelf);
  const buttons=host.querySelectorAll('.panel-actions button');
  shelf.forEach((item,i)=>{
    const button=buttons[i],card=moduleCatalog[item.id];
    button.dataset.quality=card.quality;
    button.classList.add('shelf-item');
    button.prepend(moduleIcon(card));
    if(!item.sold){
      const cost=shopPrice(item.price),price=document.createElement('strong');
      price.className='shelf-price';
      price.textContent=(item.held?'留货 ':'')+(item.sale?'特卖 ':item.price===discountShopPrice?'特价 ':'')+cost+' 晶币';
      const detail=button.querySelector('span');
      detail.textContent=detail.textContent.replace(/（\d+ 晶币）$/,'');
      button.insertBefore(price,detail);
      if(crystals<cost)price.classList.add('shortfall');
      if(match?.item===item)button.append(reportNode('small','shelf-match','推荐 · '+match.reason));
      const delta=eligible(item.id)?buildDelta(item.id):'';
      const balance=!eligible(item.id)?'当前不可装配':crystals<cost?'还差 '+(cost-crystals)+' 晶币':'购后余 '+(crystals-cost)+' 晶币';
      button.append(reportNode('small','shelf-delta',[delta,balance].filter(Boolean).join(' · ')));
    }
  });
}

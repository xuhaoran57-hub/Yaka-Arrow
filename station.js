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
    if(bossRulesVersion>=27 && rewardHistory.evolutions?.some(skill=>!fitsEvolution(skill,rest,voyageArrow,rewardHistory.evolutions)))return false;
    return rest.every(other=>cardKind(other)==='basic' ||
      canTakeModule(moduleCatalog[other],rest.filter(x=>x!==other),poolArrow()));
  });
}
function serviceTargets(stop,key){
  if(key==='forged' && stopGrowthUsed(stop))return [];
  return key==='forged'?upgradeChoices().filter(id=>stop.kind==='prep' || owned.includes(id)):removableModules();
}
function servicePrice(stop,key){
  return key==='scrapped'?5:8+Math.min(2,sector)+(stop.kind==='prep'?2:0);
}
function serviceAction(stop,key){
  const forge=key==='forged',name=forge?'精炼':'拆卸',cost=servicePrice(stop,key);
  const options=serviceTargets(stop,key);
  const detail=forge?(stop.kind==='prep'?'任选基础属性 +1 级':'已装基础模块升 1 级'):'移除一件进阶或失真模块';
  const info=stop[key]?'本舱已使用':forge && stopGrowthUsed(stop)?'已购买模块':!options.length?(forge?'暂无可升级的基础模块':'暂无可安全拆卸的模块'):
    stop.kind==='shop'?detail:detail+'（'+cost+' 晶币）';
  return [name+'　'+info,()=>showService(stop,key),{badge:key,cost:stop[key]?0:cost,disabled:stop[key] || !options.length || crystals<cost}];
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
      sound.play('coin');refreshStation((forge?'已精炼':'已拆卸')+'「'+card.name+'」',cost);
    },{glyph:id}];
  });
  actions.push(['取消',showReward]);
  panel((forge?'精炼 · 选择基础模块':'拆卸 · 移除整件模块，效果和代价一并消失')+'　花费 '+cost+' / 持有 '+crystals+' 晶币。',actions);
  instruments.panel.classList.add('station-service');
  instruments.panel.scrollTop=0;
  instruments.panel.querySelector('button')?.focus({preventScroll:true});
}
// Only the active page is presentation state. A submenu or a sale may rebuild the
// panel, while a new shop (including a restored save) opens on the module shelf.
const shopPages=new WeakMap();
function refreshStation(message,cost=0){
  showReward();writeVoyage();
  const receipt=instruments.panel.querySelector('.shop-receipt');
  if(!receipt)return;
  receipt.textContent=message+(cost?'　−'+cost+' 晶币':'');
  setTimeout(()=>receipt.remove(),2500);
}
function shopCrystal(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=11;canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('2d');
  // Facets share the same 11-pixel grid as the module and service icons.
  const colors=['','#633242','#cc6238','#ffae39','#ffe477','#fff9cf'];
  const rows=['00001110000','00114441100','01455443310','01454333210','14344133221','14331113221','14331113221','01333132210','00133222100','00012221000','00001110000'];
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v!=='0'){g.fillStyle=colors[v];g.fillRect(x,y,1,1);}
  }));
  return canvas;
}
function shopPriceTag(cost,tag=''){
  const price=reportNode('strong','shelf-price');
  if(tag)price.append(reportNode('small','shop-offer',tag));
  if(cost){
    price.append(shopCrystal(),cost+' 晶币');
    if(cost>crystals){price.classList.add('shortfall');price.dataset.missing=cost-crystals;}
  }
  return price;
}
function presentStock(button,offer){
  const {icon,title,quality,grade,fresh,description,note,recommend,cost,deal,unavailable,sold}=offer;
  button.classList.add('shop-option');
  button.dataset.quality=quality;
  const picture=reportNode('span','shelf-art'),head=reportNode('span','shop-item-head');
  picture.append(icon);
  head.append(reportNode('strong','shop-item-name',title),reportNode('small','shop-grade',grade));
  if(fresh && !sold)head.append(reportNode('small','shop-new','新'));
  const detail=reportNode('span','shop-description',description);
  button.replaceChildren(picture,head,detail);
  if(note)detail.append(reportNode('small','shop-stat',note));
  if(recommend)detail.append(reportNode('small','shelf-match','推荐 · '+recommend));
  const foot=reportNode('span','shop-item-foot');
  if(sold){
    button.classList.add('shop-sold');
    foot.append(reportNode('strong','shop-stamp','已售出'));
  }else{
    const balance=unavailable || (cost>crystals?'还差 '+(cost-crystals)+' 晶币':'购后余 '+(crystals-cost)+' 晶币');
    foot.append(shopPriceTag(cost,deal),reportNode('small','shelf-delta',balance));
  }
  button.append(foot);
}
function shopDepartment(key,title,info){
  const section=reportNode('section','shop-'+key);
  section.id='shop-'+key;
  section.setAttribute('aria-label',title);
  const heading=reportNode('div','shop-row');
  heading.append(reportNode('h3','',title),reportNode('span','shop-info',info));
  const bin=reportNode('div','shop-bin');section.append(heading,bin);
  return {key,section,heading,bin};
}
function shopHeader(shop,departments){
  const header=reportNode('div','shop-head');
  if(shop.merchant)header.classList.add('hidden-merchant');
  const title=reportNode('div','shop-title');
  title.append(reportNode('h2','',shop.merchant?'隐藏商人':'流动商店'),
    reportNode('small','',planFor(sector).name+' · 第 '+currentNode().layer+' 舱'));
  const wallet=reportNode('div','shop-wallet');
  wallet.setAttribute('aria-label','持有 '+crystals+' 晶币');
  wallet.append(shopCrystal(),reportNode('strong','',crystals),reportNode('small','','晶币'));
  const nav=reportNode('div','shop-tabs');
  nav.setAttribute('role','radiogroup');nav.setAttribute('aria-label','商店分区');
  for(const {key,section} of departments){
    const label=reportNode('label',''),input=document.createElement('input');
    input.type='radio';input.name='shop-page';input.value=key;
    input.setAttribute('aria-controls',section.id);
    input.checked=key===(shopPages.get(shop)??'modules');
    input.onchange=()=>{
      if(!input.checked)return;
      shopPages.set(shop,key);
      if(key==='relics')viewTrialRelics();
      instruments.panel.querySelector('.panel-actions').scrollTop=0;
    };
    const text={modules:'模块',relics:'遗物',services:'服务'}[key];
    label.append(input,reportNode('span','',text));nav.append(label);
  }
  header.append(title,nav,wallet);
  return header;
}
function shopService(button,label,meta,shop){
  const {badge,cost,contract}=meta;
  button.dataset.shopAction=contract??badge;
  const [name,detail]=label.split('　');
  button.classList.add('shop-service');
  const text=reportNode('span','shop-service-text');
  text.append(reportNode('strong','',name+(contract?' · 签约离店':'')));
  if(contract){
    const deal=fieldDeals[contract];
    text.append(reportNode('small','',(deal.goal??'下战过关')+'领 '+deal.gain+' 晶币，失败不退'));
  }else if(detail)text.append(reportNode('small','',detail));
  button.replaceChildren(serviceIcon(badge),text);
  if(contract)button.classList.add('shop-deal');
  if(cost)button.append(shopPriceTag(cost));
  else if(badge==='hold' && !button.disabled && rewardHistory.reserved===undefined)
    button.append(reportNode('strong','shop-free','免费'));
  if(badge==='reroll')button.title='只更换普通货架。'+(shop.showcase?'传说专柜保留。':'')+(stopGrowthUsed(shop)?'本店限购次数不会重置。':'');
}
function styleShop(shop,shelf,actions){
  const host=instruments.panel,group=host.querySelector('.panel-actions');
  const buttons=[...group.querySelectorAll('button')],locked=stopGrowthUsed(shop),kit=relicKit();
  const hint=locked?(shop.forged?'已精炼，不能再买模块':'已购模块，不能再买或精炼'):
    kit?'模块购买和精炼共一次':'';
  const modules=shopDepartment('modules','模块货架',hint);
  const relics=kit && shopDepartment('relics','被动遗物',
    '已装 '+kit.slots.length+'/'+relicLimit+(kit.slots.length===relicLimit?' · 满槽可替换':shop.merchant?' · 两件选一':' · 自动生效'));
  modules.bin.classList.add('shop-stock-'+shelf.length);
  if(relics){
    const rack=reportNode('div','shop-rack');
    for(let i=0;i<relicLimit;i++){
      const id=kit.slots[i],slot=reportNode('span','');
      if(id){
        const [name,grade,effect]=relicCatalog[id],spent=id==='ember' && kit.spent;
        slot.title=name+' · '+(spent?'已耗尽':effect);
        slot.setAttribute('aria-label',slot.title);slot.setAttribute('role','img');
        slot.style.setProperty('--grade',spent?'#ff877c':relicTints[grade]);
        slot.append(relicIcon(id));
        if(spent)slot.classList.add('spent');
      }
      rack.append(slot);
    }
    relics.heading.append(rack);
  }
  const services=shopDepartment('services','补给服务','体力 '+health+' / '+capacity());
  const departments=[modules,relics,services].filter(Boolean);
  const header=shopHeader(shop,departments);
  host.classList.add('station-shop');host.scrollTop=0;
  host.setAttribute('aria-label',shop.merchant?'隐藏商人':'流动商店');
  host.querySelector('.panel-copy').replaceWith(header);
  const receipt=reportNode('div','shop-receipt');receipt.setAttribute('role','status');
  const discounts=[];
  if(mirrorAvailable('discount'))discounts.push('首件非特价模块减 1 晶币');
  if(hasRelic('club') && !shop.memberUsed)discounts.push('首件商品八折');
  if(shop.released)discounts.push('原留货已不可装配');
  if(discounts.length)modules.section.append(reportNode('small','shop-discount',discounts.join(' · ')));
  const match=locked?null:recommendShelf(shelf);
  const exit=buttons.at(-1);exit.classList.add('shop-exit');
  const active=departments.find(d=>d.key===shopPages.get(shop))??modules;
  active.heading.querySelector('.shop-info').after(receipt);
  group.replaceChildren(...departments.map(d=>d.section),exit);
  shelf.forEach((item,i)=>{
    const button=buttons[i],card=moduleCatalog[item.id],available=eligible(item.id);
    button.dataset.shelfIndex=i;
    button.classList.add('shelf-item');
    const upgrades=card.kind==='basic' && has(item.id) && !item.sold && available;
    const label=[item.held?'留货':'',item.sale?'特卖':item.price===discountShopPrice?'特价':''].filter(Boolean).join(' ');
    presentStock(button,{
      title:card.name+(upgrades?' · '+(level(item.id)+1)+' 级':''),icon:moduleIcon(card),
      grade:item===shop.showcase?'传说专柜':qualityNames[card.quality],quality:card.quality,fresh:shop.fresh?.includes(item.id),
      description:(card.arrow?card.arrow+'箭专属 · ':'')+moduleDescription(card),
      note:!item.sold && available && !locked?buildDelta(item.id):'',
      recommend:match?.item===item?match.reason:'',cost:shopPrice(item.price),deal:label,
      unavailable:locked?'已达限购':!available?'当前不可装配':'',sold:item.sold
    });
    modules.bin.append(button);
  });
  if(!shelf.length)modules.bin.append(reportNode('span','shop-empty','没有可装配的模块'));
  if(relics && shop.relicSold)relics.bin.append(reportNode('span','shop-empty','本店遗物已售出'));
  for(let i=shelf.length;i<buttons.length-1;i++){
    const button=buttons[i],[label,,meta]=actions[i];
    if(meta.relic){
      const [name,grade,description]=relicCatalog[meta.relic];
      presentStock(button,{title:name,icon:relicIcon(meta.relic),quality:({普通:'common',稀有:'rare',传说:'legendary'})[grade],grade,description,cost:meta.cost});
      relics.bin.append(button);
    }else{
      shopService(button,label,meta,shop);
      if(meta.badge==='reroll')modules.section.append(button);
      else services.bin.append(button);
    }
  }
  // Wide layouts present all shelves together. Narrow layouts use the tab change above.
  if(relics && !shop.relicSold && trialMode==='random' && relics.section.getClientRects().length)viewTrialRelics(false);
}

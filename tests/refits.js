function runRefitChecks(){
  let checks=0;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  const reload=()=>check(writeVoyage() && restoreVoyage(readVoyage()),'改装和商店读档');
  const map=(value,s)=>generateChart(value,s,2,2,1,0,null,7);
  const shops=(value,s)=>map(value,s).nodes.filter(n=>n.type==='shop');
  const candidates=Array.from({length:128},(_,i)=>i);
  const seedWithStores=candidates.find(key=>shops(key,0).length && shops(key,1).some(n=>n.layer>2));
  function visit(s,id){
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    route=chartRoutes(chart).find(row=>row.includes(id)).slice(0,chart.nodes[id].layer-1);
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();passDoor(findDoor(id));
  }
  function begin(value=seedWithStores,rules=7){
    newRun(value,undefined,0,true,rules);passDoor(hallDoors[0]);crystals=24;owned=[0,3,6];
  }
  const first=shops(seedWithStores,0)[0].id;
  begin(seedWithStores,6);visit(0,first);
  check(!byName('航程改装') && !byName('跨店留货'),'旧版商店隔离');
  begin();visit(0,first);
  byName('跨店留货').click();
  const item=pendingReward.stock[0].id;
  byName(moduleCatalog[item].name).click();reload();
  check(crystals===24 && rewardHistory.reserved===item,'留货免费且可读取');
  byName('重新进货').click();reload();
  check(rewardHistory.reserved===item && crystals===22,'本店刷新不碰留货');
  byName('离开').click();visit(1,shops(seedWithStores,1).find(n=>n.layer>2).id);reload();
  const goods=pendingReward.stock;
  check(goods.some(g=>g.id===item && g.held) && new Set(goods.map(g=>g.id)).size===goods.length &&
    !Object.hasOwn(rewardHistory,'reserved'),'跨星区履约、去重并清除留货');
  const sold=goods.findIndex(g=>g.held),cost=shopPrice(goods[sold].price);
  instruments.panel.querySelectorAll('.shelf-item')[sold].click();reload();
  check(owned.includes(item) && crystals===22-cost,'按到店价购买');
  let found=false;
  for(const key of candidates){
    begin(key);const sales=shops(key,2).filter(n=>saleAt(n,2));
    if(!sales.length)continue;
    visit(2,sales[0].id);reload();
    const deal=pendingReward.stock[0],price=marketPrice(regularShopPrice(moduleCatalog[deal.id]));
    check(deal.sale && deal.price===price-2 && instruments.panel.textContent.includes('特卖'),'首批特卖可保存');
    instruments.panel.querySelector('.shelf-item').click();check(crystals===24-deal.price,'特卖实扣');
    byName('重新进货').click();check(!pendingReward.stock.some(item=>item.sale),'重复刷新不重复特卖');
    found=true;break;
  }
  check(found,'存在特卖');
  begin(0);visit(2,shops(0,2).at(-1).id);
  check(byName('留货')?.disabled && instruments.panel.textContent.includes('后续没有流动商店'),'最后一家禁止留货');
  check(!supportsRefit('fork','静默',[0]) && !supportsRefit('trace','标准',[18]) && !supportsRefit('twins','标准',[]),'排除不兼容路线');
  for(const [id,root] of [['fork',0],['relay',3],['counter',6]]){
    begin();owned=[root];
    check(retuneSources().includes(root),'没有改装时可以换出频段 '+id);
    rewardHistory.refit=id;
    check(!retuneSources().includes(root) && !retuneTargets(root).length,'保留改装所需频段 '+id);
    reload();
  }
  for(const [key,[name]] of Object.entries(refits)){
    begin();if(key==='twins')voyageArrow='双生';
    visit(0,first);byName('航程改装').click();
    const buy=byName(name);check(!!buy && !buy.disabled,'可选 '+name);
    buy.click();buy.onclick();reload();
    check(crystals===20 && rewardHistory.refit===key && byName('已改装').disabled,'每趟只购买一次 '+name);
    if(trialMode==='random'){
      const paid=randomTrialSample().runs.find(r=>r.id===voyageId).doors.at(-1).purchases;
      check(paid.length===1 && paid[0].amount===4 && paid[0].kind==='改装·'+name,'改装消费归档 '+name);
    }
  }
  function battle(id){
    begin();rewardHistory.refit=id;
    es=[];t=1;
    const x=spawn(1,7,5,0,true),y=spawn(1,9,5,0,true);
    x.hp=y.hp=40;return [x,y];
  }
  function run(id){
    const [x,y]=battle(id);
    switch(id){
      case 'fork':
        a={...a,first:false,hops:2,fromX:2,fromY:4,state:'out',energy:2};
        strikeOutbound(x,true,p);check(y.hp===37,'第三跳分裂');break;
      case 'relay':
        x.knot=y.knot=t+4;a.knots=0;detonateMark(x,true);check(y.hp===37 && y.knot>t,'邻近带标目标连爆且保留标记');break;
      case 'counter':
        x.charge=true;x.until=t+1;interruptCharge(x,false);check(x.hp===38,'打断反击');break;
      case 'twins':
        voyageArrow='双生';twinArrow={...a,hit:new Set([x])};returnRefit(x,a);
        check(x.hp===37,'双箭交汇');break;
      case 'rhythm':
        catchStreak=2;a.catchRemaining=.1;pressCast();check(inv===t+.8 && resonanceUntil===t+3,'三连接箭保留共鸣并附加保护');break;
      case 'trace':
        begin();rewardHistory.refit=id;
        returnRefit(es[0],{deliberate:true});reload();
        const shot={x:m.trace.x,y:m.trace.y};
        check(refitAbsorbs(shot,shot) && !refitAbsorbs(shot,shot),'留痕跨档且只消一枚');break;
    }
    check(m.refitUsed && !triggerRefit(id,p),'每舱只触发一次 '+id);
    resetSceneState();check(refitReady(id),'新舱恢复改装 '+id);
  }
  for(const key of Object.keys(refits))run(key);
  return checks+' 项通过 · 六类改装、特卖、留货、交易与存档';
}

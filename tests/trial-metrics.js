// Exercise the real panels, save slot and cumulative JSON in the isolated trial profile.
function runTrialMetricChecks(){
  let checks=0;
  function check(ok,label){if(!ok)throw Error(label);checks++;}
  function equal(actual,expected,label){
    check(JSON.stringify(actual)===JSON.stringify(expected),label+' · 实际 '+JSON.stringify(actual));
  }
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  const sample=()=>randomTrialSample().runs.find(r=>r.id===voyageId);
  const ledger=()=>sample().doors.at(-1).purchases;
  function reload(){
    check(writeVoyage(),'保存航次');const slot=readVoyage();
    check(restoreVoyage(slot),'恢复 '+currentNode()?.type+' / '+pendingReward?.kind);
  }
  function visit(value,id,modules=[]){
    newRun(value);passDoor(hallDoors[0]);
    completedRoutes=[0,1].map(s=>chartRoutes(voyageChart(s))[0]);sector=2;chart=voyageChart(2);
    for(const module of modules)grant(module);
    crystals=80;setHealth(4);
    const target=id==='prep'?chart.prep:id;
    const trail=chartRoutes(chart).find(path=>path.includes(target));
    route=trail.slice(0,trail.indexOf(target));nodeId=route.at(-1);n=currentNode().room??-1;
    openExits();passDoor(findDoor(target));
  }
  newRun(0);sector=2;crystals=10;
  let events=0,blocked=0;
  for(seed=0;seed<1024;seed++){
    chart=voyageChart(2);
    for(const node of chart.nodes){
      if(node.event?.story!==3)continue;
      nodeId=node.id;events++;
      const paths=chartRoutes(chart).filter(route=>route.includes(node.id));
      const valid=paths.every(path=>path.slice(path.indexOf(node.id)).some(id=>chart.nodes[id].exits.length>1));
      const unavailable=!!beaconBlock();blocked+=Number(unavailable);
      equal(!unavailable,valid,'航标有效性 '+seed+' / '+nodeId);
    }
  }
  equal([events,blocked],[306,110],'内核航标分布');
  visit(13,10);reload();
  const invalid=byName('调频接收');
  check(invalid.disabled && instruments.panel.textContent.includes('没有可探路的分岔'),'末段单门有禁用说明');
  invalid.onclick();equal([crystals,echoCharges,ledger()],[80,0,[]],'即使直接调用也不收费');
  visit(0,7,[21]);check(byName('调频接收').disabled,'探路模块覆盖航标');
  visit(0,7);const stale=byName('调频接收');
  echoCharges=1;stale.onclick();equal([crystals,echoCharges,ledger()],[80,1,[]],'剩余探路足够时拒绝旧按钮');
  echoCharges=0;crystals=1;stale.onclick();equal([crystals,echoCharges],[1,0],'支付前复查余额');
  visit(7,5);byName('调频接收').click();reload();
  equal([crystals,echoCharges,ledger().map(p=>p.kind)],[78,1,['截获航标']],'单门后仍有分岔时可购');
  instruments.panel.querySelector('button').click();equal([echoCharges,exitsEcho],[1,false],'单门不消耗');
  visit(0,7);byName('调频接收').click();instruments.panel.querySelector('button').click();reload();
  equal([crystals,echoCharges,exitsEcho],[78,0,true],'立即分岔只扣一次');
  check(hallDoors.some(d=>d.status.textContent.includes('门后')),'显示探路信息');
  const map={start:0,nodes:[{exits:[1,2]},{exits:[3],scrambled:true},{exits:[3]},{exits:[],scrambled:true}]};
  equal(guaranteedEchoUses(map),0,'全部信号被遮蔽时不消费');
  map.nodes[3].scrambled=false;equal(guaranteedEchoUses(map),1,'一扇门可提供新信息时可用');
  newRun(5);sector=1;chart=voyageChart(1);nodeId=15;crystals=2;
  check(currentNode().event.story===3 && !guaranteedEchoUses(chart,nodeId) && !beaconBlock(),'船坞末段仍可为内核分岔购买航标');
  echoCharges=guaranteedEchoUses(voyageChart(2));
  check(!!beaconBlock(),'跨星区已有次数足够时不可再购');

  visit(0,11,[0,3,6,12,20]);
  byName('精炼').click();byName('取消').click();equal(ledger(),[],'取消不入账');
  byName('精炼').click();const forge=byName(moduleCatalog[12].name);forge.click();forge.click();reload();
  byName('拆卸').click();byName('拆卸「失真 · 速返').click();reload();
  byName('修理包').click();byName('重新进货').click();
  equal(ledger().map(p=>[p.source,p.kind,p.amount,p.balance]),[
    ['商店','精炼',10,70],['商店','拆卸',5,65],['商店','修理包',4,61],['商店','重新进货',2,59]
  ],'服务实扣、连续购买与续档');
  equal(ledger().slice(0,2).map(p=>p.module),[moduleCatalog[12].name,moduleCatalog[20].name],'精炼拆卸保留模块名');
  const item=marketShelf(pendingReward).find(x=>x!==pendingReward.showcase && eligible(x.id));
  const price=shopPrice(item.price);
  byName(moduleCatalog[item.id].name).click();reload();
  equal(ledger().at(-1),{kind:'购买模块',source:'商店',amount:price,balance:59-price,module:moduleCatalog[item.id].name},'记录实际成交价');
  byName('离开').click();
  const paid=sample().doors.at(-2);
  equal(paid.purchases.reduce((sum,p)=>sum+p.amount,0),-paid.after.crystals,'离店余额可核对');
  visit(0,11,[0,3,6,12,20]);
  const featured=pendingReward.showcase,featuredPrice=shopPrice(featured.price);
  byName(moduleCatalog[featured.id].name).click();reload();
  equal(ledger().map(p=>[p.kind,p.amount,p.module]),[['传说专柜',featuredPrice,moduleCatalog[featured.id].name]],'传说专柜单独记账');
  visit(0,11,[0,3,6,12]);
  delete trialArrival().purchases;reload();
  byName('重新进货').click();reload();
  check(sample().doors.at(-1).purchasesPartial && ledger().length===1,'旧货架不补造消费');
  visit(5,17);byName('修理包').click();reload();
  equal(ledger().map(p=>[p.source,p.kind,p.amount]),[['隐藏商人','修理包',4]],'单列事件中的隐藏商人');
  visit(1,3);byName('支付 3 晶币').click();equal(ledger().at(-1).kind,'乘客日志','事件消费');

  newRun(0);passDoor(hallDoors[0]);crystals=40;grant(12);
  sector=1;chart=voyageChart(1);completedRoutes=[chartRoutes(voyageChart(0))[0]];
  route=chartRoutes(chart)[0].slice(0,-2);nodeId=route.at(-1);
  openExits();passDoor(findDoor(chart.prep));
  byName('预购航标').click();reload();byName('精炼').click();byName(moduleCatalog[12].name).click();reload();
  equal(ledger().map(p=>[p.source,p.kind,p.amount]),[['整备','预购航标',4],['整备','精炼',11]],'整备服务分类');
  check(trialDoorText().includes('预购航标 −4 晶币'),'战报包含实际消费');

  for(const [build,rules] of [['2026-12-11.5',4],['2026-12-09.3',1],[null,0]]){
    newRun(13,undefined,0,!!rules,rules,'标准',build);passDoor(hallDoors[0]);reload();
    const previous=voyageId; p.hp=0;tick(simulationStep);
    byName('相同种子重开').click();
    check(previous!==voyageId,'重开生成独立编号');
    equal([seed,trialDraft.build??null,sample().build,sample().bossRulesVersion,bossRulesVersion],
      [13,build,build,rules,rules],'同种重开保留开局版本和规则');
    equal(usesLegacyPiercingTip(),rules<=1,'穿甲尖沿用开局规则');
    reload();equal(sample().build,build,'跨档后版本不变');
  }
  newRun(13);equal([sample().build,bossRulesVersion],[trialBuild,currentBossRules],'独立新航次采用新版');
  equal(sample().launchedAt,null,'中转舱未出航');
  reload();passDoor(hallDoors[0]);
  const launched=sample().launchedAt;check(launched>=sample().startedAt,'出航以穿门为准');
  reload();equal(sample().launchedAt,launched,'恢复航次不重计出航');
  requestNewVoyage(9,0,true,4,'标准','2026-12-11.5');
  document.getElementById('slot-accept').click();
  equal([seed,sample().build,bossRulesVersion],[9,'2026-12-11.5',4],'覆盖提示保留重开参数');
  return checks+' 项检查通过 · 1,024 个种子，'+events+' 个内核航标，其中 '+blocked+' 个无效购买已拦截 · 消费明细、旧规则重开与存档';
}

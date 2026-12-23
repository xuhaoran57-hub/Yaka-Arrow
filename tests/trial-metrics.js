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
  function lineUp(){
    newRun(0);passDoor(hallDoors[0]);t=1;es=[];p.x=8;p.y=9;
    spawn(0,8,7.8,0,true);spawn(2,8,5.4,0,true);
    const goal=spawn(2,11,3,0,true);
    input(' ',true);Object.assign(a,{x:8,y:3,first:false,hops:1,energy:1,goal});
    sampleFlightWindows();
  }
  const advance=until=>{
    for(let i=0;i<480 && !until();i++)tick(simulationStep);
    check(until(),'回程完成');
  };
  const hints=preferences.hints;
  preferences.hints=false;lineUp();drawCombatCoaching(null);
  equal([m.recallWindows.offered.multi,m.recallWindows.cue.shown],[1,0],'关闭提示只记录几何机会');
  input(' ',false);advance(arrowsHome);writeVoyage();
  equal([sample().doors[0].combat.effective,sample().doors[0].recallWindows.cue.hit],[1,0],'无提示的有效收箭不计作响应提示');
  preferences.hints=true;lineUp();drawCombatCoaching(null);drawCombatCoaching(null);
  equal(m.recallWindows.cue,{shown:1,released:0,hit:0},'同一发重复绘制不重计');
  input(' ',false);advance(()=>a.effectiveRecall);reload();advance(arrowsHome);writeVoyage();
  const observed=sample().doors[0];
  equal(observed.recallWindows.cue,{shown:1,released:1,hit:1},'松手双穿跨续档计一次');
  equal([observed.combat.active,observed.combat.effective,observed.combat.sweeps],[1,1,1],'穿过两名敌人只算一发有效收箭');
  check(observed.combat.damage>0 && observed.combat.kills>0,'按实际扣血记录回程贡献');
  for(const e of es)e.hp=0;tick(simulationStep);
  equal(sample().doors[0].combat,observed.combat,'结算不重复累计战斗快照');
  lineUp();drawCombatCoaching(null);es[0].x=13;drawCombatCoaching(null);input(' ',false);
  equal(m.recallWindows.cue.released,0,'提示消失后松手不算响应');
  lineUp();drawCombatCoaching(null);input(' ',false,undefined,false);advance(arrowsHome);
  equal([m.recallWindows.cue.released,m.effectiveRecalls],[0,0],'系统收箭不计入主动命中');
  function closeShot(hp,shield=0,guard=false,twins=false){
    lineUp();
    const target=es[0];
    es.splice(1,1);
    if(twins)twinArrow={...a,hit:new Set(),block:new Set()};
    input(' ',false);
    const power=returnPower(a);
    Object.assign(target,{type:guard?4:1,hp:hp??power+1,resonanceShield:shield,angle:-Math.PI/2});
    for(const arrow of [a,twinArrow].filter(Boolean)){
      arrow.y=9;hitReturningEnemies(8,3,arrow);
    }
    storeTrialRun();
    const combat=sample().doors[0].combat;
    check(validTrialCombat(combat),'近身明细符合导出格式');
    return [combat.closeReturns,combat.closeBonus.hits,combat.closeBonus.damage,combat.closeBonus.kills];
  }
  equal(closeShot(1),[1,0,0,0],'基础伤害足够时仍触发，实际多扣为零');
  equal(closeShot(null),[1,1,1,1],'仅加伤使本次命中击破');
  equal(closeShot(10,20),[0,0,0,0],'护盾完全吸收不奖加伤');
  equal(closeShot(10,0,true),[1,1,1,0],'盾甲正面减伤后比较同一次命中');
  equal(closeShot(20,0,false,true),[1,1,1,0],'双生同一发近身收益只计一次');
  lineUp();Object.assign(es[1],{type:1,y:7.2,hp:10,maxHp:10});
  input(' ',false);advance(()=>m.closeReturns===1);reload();advance(arrowsHome);writeVoyage();
  const hit=sample().doors[0].combat;
  equal([hit.closeReturns,hit.closeBonus,hit.sweeps],[1,{hits:1,damage:1,kills:0},1],'近身、双穿和跨档不重计');
  const invalidBonus=JSON.parse(readVoyage().raw);invalidBonus.battle.metrics.closeBonus.kills=2;
  check(!validVoyage(invalidBonus),'拒绝近身击破超过触发数');
  newRun(0,undefined,0,true,23,'标准','2026-12-21.2');passDoor(hallDoors[0]);reload();
  check(sample().doors[0].combat.closeBonus===undefined,'同规则旧开局不补造近身收益');
  newRun(0);passDoor(hallDoors[0]);t=1;es=[];spawn(2,8,5,0,true);
  input(' ',true);input(' ',false);writeVoyage();
  equal([sample().doors[0].combat.active,sample().doors[0].combat.effective],[1,0],'首击前松手无伤不算有效收箭');
  newRun(0,undefined,0,true,10,'标准','2026-12-13.6');passDoor(hallDoors[0]);reload();
  check(!sample().doors[0].combat && !m.recallWindows.cue,'旧版同规则重开不补零');
  preferences.hints=hints;
  function visit(value,id,modules=[]){
    newRun(value,undefined,0,true,24);passDoor(hallDoors[0]);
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
      const valid=paths.every(path=>path.slice(path.indexOf(node.id)).some(id=>{
        const doors=chart.nodes[id].exits.map(i=>chart.nodes[i]);
        const previews=doors.map(d=>d.exits.map(i=>forecastName(chart,chart.nodes[i])).sort().join('/'));
        return new Set(previews).size>1;
      }));
      const unavailable=!!beaconBlock();blocked+=Number(unavailable);
      equal(!unavailable,valid,'航标有效性 '+seed+' / '+nodeId);
    }
  }
  equal([events,blocked],[306,186],'内核航标分布');
  visit(4055616904,8);
  check(byName('调频接收').disabled && forecastKind(chart,currentNode())==='merge','所有路径只通向同一整备舱时禁售');
  bossRulesVersion=21;check(!beaconBlock(),'旧航次保留航标旧定价规则');
  visit(13,10);reload();
  const invalid=byName('调频接收');
  check(invalid.disabled && instruments.panel.textContent.includes('没有可探路的分岔'),'末段单门有禁用说明');
  invalid.onclick();equal([crystals,echoCharges,ledger()],[80,0,[]],'即使直接调用也不收费');
  visit(0,7,[21]);check(byName('调频接收').disabled,'探路模块覆盖航标');
  visit(0,7);const stale=byName('调频接收');
  echoCharges=1;stale.onclick();equal([crystals,echoCharges,ledger()],[80,1,[]],'剩余探路足够时拒绝旧按钮');
  echoCharges=0;crystals=1;stale.onclick();equal([crystals,echoCharges],[1,0],'支付前复查余额');
  visit(219,1);byName('调频接收').click();reload();
  equal([crystals,echoCharges,ledger().map(p=>p.kind)],[78,1,['截获航标']],'单门后仍有分岔时可购');
  instruments.panel.querySelector('button').click();equal([echoCharges,exitsEcho],[1,false],'单门不消耗');
  visit(0,7);byName('调频接收').click();instruments.panel.querySelector('button').click();reload();
  equal([crystals,echoCharges,exitsEcho],[78,0,true],'立即分岔只扣一次');
  check(hallDoors.some(d=>d.status.textContent.includes('门后')),'显示探路信息');
  t=3.5;writeVoyage(false,true);
  equal([sample().doors.at(-1).forecast,sample().doors.at(-1).wait,sample().activity.state,sample().activity.leaves],
    ['spent',3.5,'saved',1],'记录门前等待与主动返回');
  const resumeSlot=readVoyage(),resumeCount=sample().activity.resumes;
  check(restoreVoyage(resumeSlot),'恢复等待中的分岔');
  equal([sample().activity.resumes,sample().activity.state,echoCharges],[resumeCount+1,'active',0],'读档继续且不重复扣次');
  const priorId=voyageId;
  newRun(2696513289,undefined,0,true,24);markTrialReplaced(resumeSlot);
  equal(sampleValue('run.'+priorId).activity.state,'replaced','只有成功替换后才标记重开');
  route=[0,2,4];nodeId=4;crystals=2;owned=[0,13];echoCharges=1;
  const beforePreview=rng;openExits();
  const statuses=hallDoors.map(d=>d.status.textContent);
  check(statuses.some(s=>s.includes('战·跃/战·截') && s.includes('免费强化')) &&
    statuses.some(s=>s.includes('差 2 晶币') && s.includes('战·截')),'实测分岔预告倾向和差价');
  equal([rng,echoCharges,sample().doors.at(-1).forecast],[beforePreview,0,'spent'],'门牌预览不消耗商店随机数');
  {
    newRun(3,undefined,0,true,28);passDoor(hallDoors[0]);
    const market=chart.nodes.find(node=>node.type==='shop');
    const trail=chartRoutes(chart).find(path=>path.includes(market.id));
    route=trail.slice(0,trail.indexOf(market.id));nodeId=route.at(-1);n=currentNode().room??-1;
    crystals=45;owned=[0,3];setHealth(3);
    for(const id of ['memory','club','jets','cell','gear'])equipRelic(id);
    openExits();passDoor(findDoor(market.id));reload();
    const pick=()=>instruments.panel.querySelector('button[data-relic]');
    const item=pick().dataset.relic,[name,grade]=relicCatalog[item];
    const current=()=>sample().doors.at(-1).relicOffer;
    equal([current().seen,current().offered,current().choice],[false,[name],null],'到店未打开遗物页');
    instruments.panel.querySelector('.shop-tabs [value="relics"]').click();
    pick().click();byName('取消，保留原配装').click();reload();
    equal([current().seen,current().available,current().choice,ledger()],[true,[name],null,[]],'预览、取消和续档保留同一次机会');
    pick().click();
    const swap=instruments.panel.querySelector('button[data-relic="memory"]');
    swap.click();swap.onclick();reload();
    equal([current().choice,current().replaced,current().slots.length,ledger().map(o=>o.amount)],
      [name,'记忆晶体',5,[Math.round(relicPrices[grade]*.8)]],'会员换入、换出与实际购买各记录一次');
    byName('离开').click();
    const visits=sample().doors.filter(d=>d.relicOffer);
    equal([visits.length,visits[0].relicOffer.choice,visits[0].after.removed],[1,name,[]],'离店不覆盖已确认选择');
  }
  {
    newRun(3,undefined,0,true,28);passDoor(hallDoors[0]);
    completedRoutes=[0].map(area=>chartRoutes(voyageChart(area))[0]);
    sector=1;chart=voyageChart(1);owned=[0,12,12,15];
    route=chartRoutes(chart)[0].slice(0,-2);nodeId=route.at(-1);n=currentNode().room??-1;
    openExits();passDoor(findDoor(chart.prep));byName('重调模块').click();
    byName('重调 '+moduleCatalog[12].name).click();
    const to=retuneTargets(12)[0];
    byName(moduleCatalog[to].name).click();reload();
    const settled=sample().doors.at(-2);
    equal(settled.retune,{from:moduleCatalog[12].name,to:moduleCatalog[to].name},'整备重调记录换入换出');
    equal([settled.after.removed,settled.after.gained,settled.after.upgrades],
      [[moduleCatalog[12].name],[moduleCatalog[to].name],Number(to===15)],'模块替换净变化与重复升级');
  }
  for(const rules of [27,28]){
    newRun(3,undefined,0,true,rules);passDoor(hallDoors[0]);
    const fork=chart.nodes.find(node=>forecastKind(chart,node)==='different');
    const path=chartRoutes(chart).find(ids=>ids.includes(fork.id));
    nodeId=fork.id;route=path.slice(0,path.indexOf(nodeId)+1);
    if(rules===28)equipRelic('compass');else owned=[21];
    echoCharges=2;openExits();reload();reload();
    equal([sample().doors.at(-1).forecast,echoCharges,relicKit()?.uses.compass??0],
      rules===28?['compass',2,1]:['module',2,0],'探路按来源记录，续档不重复触发 '+rules);
  }
  for(const [key,id,kind,visible] of [[0,1,'same',false],[0,12,'merge',false],[654,16,'gift',true]]){
    newRun(key,undefined,0,true,24);completedRoutes=[0,1].map(s=>chartRoutes(voyageChart(s))[0]);
    sector=2;chart=voyageChart(2);nodeId=id;
    route=chartRoutes(chart).find(path=>path.includes(id));
    route=route.slice(0,route.indexOf(id)+1);echoCharges=1;openExits();
    equal([doorway.forecast,exitsEcho,echoCharges],[kind,visible,1],'汇合、相同预告与隐藏航线免费探路 '+kind);
    if(kind==='merge')check(hallDoors.every(d=>d.status.textContent.includes('后续汇合')),'汇合门给出免费说明');
  }
  const same={nodes:[{exits:[1,2]},{exits:[3]},{exits:[4]},{exits:[],type:'repair'},{exits:[],type:'repair'}]};
  equal(forecastKind(same,same.nodes[0]),'same','不同节点但同一预告不扣次');
  const map={start:0,nodes:[{exits:[1,2]},{exits:[3],scrambled:true},{exits:[3]},{exits:[],scrambled:true}]};
  equal(guaranteedEchoUses(map),0,'全部信号被遮蔽时不消费');
  map.nodes[3].scrambled=false;equal(guaranteedEchoUses(map),1,'一扇门可提供新信息时可用');
  newRun(5,undefined,0,true,24);sector=1;chart=voyageChart(1);nodeId=15;crystals=2;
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
  byName('航程改装').click();byName('连跳分裂').click();reload();
  equal(sample().doors.at(-1).formed,['fork'],'改装成型位置随商店保存');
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
  for(const first of ['精炼','修理包']){
    visit(0,'prep',[12]);
    const buy=()=>{byName('修理包').click();reload();};
    const forge=()=>{byName('精炼').click();byName(moduleCatalog[12].name).click();reload();};
    if(first==='精炼'){forge();buy();}else{buy();forge();}
    const door=sample().doors.at(-1);
    equal(door.prepOffer,{balance:80,missing:2},'首次可买条件不随重绘、加购或精炼刷新');
    equal([door.purchases[0].kind,door.purchases[0].balance,crystals,health],
      [first,first==='精炼'?68:76,64,6],'整备消费顺序、扣款和修理');
    byName('直接前进').click();
    const closed=sample().doors.at(-2);
    equal([closed.after.crystals,closed.after.echoes],[-16,5],'整备消费和离舱残响只结一次');
  }
  newRun(2696513289,undefined,0,true,24);passDoor(hallDoors[0]);crystals=28;
  sector=2;chart=voyageChart(sector);completedRoutes=[0,1].map(i=>chartRoutes(voyageChart(i))[0]);
  route=chartRoutes(chart)[0];nodeId=chart.boss;n=currentNode().room;
  openExits();passDoor(hallDoors[0]);
  instruments.panel.querySelector('.panel-actions button').click();
  byName('兑换残响').click();reload();
  check(byName('兑换残响').disabled && crystals===18,'终局兑换后续档保留限购');
  byName('直接前进').click();
  const warp=sample().doors.at(-2);
  equal(warp.prepOffer.balance,28,'终局领卡后按首次展示余额记账');
  equal([warp.sector,warp.room,warp.options[warp.chosen].kind,warp.purchases,warp.after.crystals,warp.after.echoes],
    ['内核','终局整备','跃迁',[{kind:'兑换残响',source:'整备',amount:10,balance:18}],-10,20],'终局整备沿用出发舱位，兑换和离舱收益各计一次');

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
  const trip=runFullVoyage(0,'shop',2,25,'none');
  const relay=trip.preps.find(s=>s.sector===relaySector);
  check(relay?.beacon && relay.balance===4 && relay.index===22 && !sample().doorsPartial,'中继站预购航标，购买和离舱续档保留前 23 次选门');
  const record=sample().doors[relay.index];
  equal([record.prepOffer,record.purchases,record.after.crystals],
    [{balance:4,missing:0,beacon:true},[{kind:'预购航标',source:'整备',amount:4,balance:0}],-4],'中继站首次报价和逐笔余额');
  return checks+' 项检查通过 · 1,024 个种子，'+events+' 个内核航标，其中 '+blocked+' 个无效购买已拦截 · 消费明细、旧规则重开与存档';
}

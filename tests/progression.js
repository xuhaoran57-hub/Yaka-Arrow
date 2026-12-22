function runProgressionRegressions(){
  // These fixtures construct pre-relay trails and compare earlier save versions.
  function fixtureRun(key,comparison,level=0,rotate=true,rules=24){
    newRun(key,comparison,level,rotate,rules);
  }
  let checks=0;
  function check(value,message){if(!value)throw Error(message);checks++;}
  function equal(a,b,message){check(JSON.stringify(a)===JSON.stringify(b),message+'，实际 '+JSON.stringify(a));}
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  function enter(door){door.button.click();for(let i=0;i<500 && phase==='hub';i++)tickHall(1/60);}
  function visit(s,nodeIdFor){
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    const id=nodeIdFor(chart),trail=chartRoutes(chart).find(row=>row.includes(id));
    route=trail.slice(0,trail.indexOf(id));nodeId=route.at(-1)??null;enterNode(id);
  }
  function save(){
    check(writeVoyage(),'写入存档');const slot=readVoyage();
    equal(slot.state,'ready','可续读 '+n+' / '+silenceLevel+' / '+phase);
    check(restoreVoyage(slot),'加载存档');return slot;
  }
  function selectLevel(value){
    instruments['mirror-open'].click();byName('静默等级').click();
    const select=document.getElementById('silence-level');
    check([...select.options].some(o=>o.value===String(value)),'进入已解锁等级 '+value);
    select.value=String(value);select.onchange();byName('应用到本次出航').click();byName('返回中转舱').click();
    equal(silenceLevel,value,'镜舱应用难度');
  }
  function openForms(){
    instruments['smith-open'].click();byName('选择形态').click();
  }
  function equipType(type){
    if(voyageArrow===type)return;
    instruments['smith-open'].click();byName(type+'箭').click();
  }
  function tickFor(seconds){for(let i=0;i<Math.ceil(seconds/simulationStep) && phase==='play';i++)tick(simulationStep);}
  function seedFor(predicate,difficulty=0){
    for(let value=0;value<4096;value++)if(generateChart(value,0,2,2,1,difficulty).nodes.some(predicate))return value;
    throw Error('未找到目标舱室种子');
  }
  function finishFight(){
    for(let i=0;i<1500 && phase==='play';i++){for(const e of es)e.hp=0;tick(simulationStep);}
    check(phase==='end' && pendingReward,'实装清场结算');showReward();
  }
  function coreAt(level){
    fixtureRun(5);selectLevel(level);enter(hallDoors[0]);
    equal([health,es.filter(e=>e.silenceWing).length],[level===20?4:6,Number(level>=3)],'出航体力与首波增援');
    visit(3,map=>map.boss);tickFor(.9);
    const checkpoint=save();
    equal(checkpoint.data.silenceLevel,level,'等级随航次恢复');
    if(level===10 || level===20){
      for(const threshold of [.5,.3]){
        loseEnemyHealth(boss,boss.maxHp);t=boss.shieldUntil+.01;
        equal(boss.hp,boss.maxHp*threshold,'真实伤害触发阈值');save();
      }
    }
    finishFight();byName('返航结算').click();
    equal(readMeta().journal[0].silenceLevel,level,'战报保存实际难度');
    equal(unlockedSilence(),Math.min(20,level+1),'逐级解锁');
  }
  fixtureRun(22); // This seed draws all four original bosses.
  if(!archiveEnabled){
    equal(silenceLevel,0,'固定试玩使用常规难度');
    check(!discover('ending') && !archiveFacts.size,'固定试玩和对照不收录档案');
    return checks+' 项隔离检查通过';
  }
  equal(unlockedSilence(),0,'新档从常规航次起步');
  check(!facilityToggle.hidden && instruments['smith-open'].hidden && !document.getElementById('archive-open').hidden,'初次进站优先出航，始终可看日志');
  facilityToggle.click();
  check(facilityToggle.hidden && !instruments['smith-open'].hidden,'首次出航也能主动展开整备设施');
  instruments['wardrobe-open'].click();
  check(voyageStyles.every(style=>byName(style.name).disabled),'新档七种航程奖励显示门槛');
  byName('返回中转舱').click();
  const tuningCard=id=>instruments.panel.querySelector('[data-module="'+id+'"]');
  localStorage.setItem(metaKey,JSON.stringify({...meta,echoes:600}));
  instruments['tuning-open'].click();
  check([60,61,62].every(id=>tuningCard(id).disabled),'即使余额充足，新档进阶模块仍受星区门槛限制');
  Object.assign(meta,{echoes:0});localStorage.setItem(metaKey,JSON.stringify(meta));
  byName('返回中转舱').click();
  openForms();check(byName('长翎').disabled && byName('回环').disabled,'新档的两种标准箭形态有明确门槛');
  byName('返回箭匠').click();byName('返回中转舱').click();
  document.getElementById('archive-open').click();
  check(!document.getElementById('journal-archive').hidden && document.getElementById('archive-achievements').children.length===31,'未结算也能查看三十一项成就');
  document.getElementById('journal-back').click();equal([phase,doorway.kind],['hub','base'],'航海日志返回出航前的中转舱');
  selectLevel(0);enter(hallDoors[0]);tickFor(.9);
  check(archiveFacts.has('arrow/标准') && archiveFacts.has('enemy/0') && !archiveFacts.has('enemy/'+regentType),'首次实际遭遇收录，未来首领保密');
  const enemy=es[0];enemy.hp=enemy.maxHp=80;
  a=launchedArrow(enemy,false,false);
  for(let i=0;i<11;i++)strikeOutbound(enemy,true,p);
  check(!archiveFacts.has('achievement/chain'),'十一跳未达成');
  strikeOutbound(enemy,true,p);check(archiveFacts.has('achievement/chain'),'同一次主箭命中十二跳');
  grant(3);recall(true);
  for(let i=0;i<5;i++){enemy.knot=t+5;detonateMark(enemy,true);}
  check(!archiveFacts.has('achievement/marks'),'五枚标记未达成');
  save();const target=es[0];target.knot=t+5;detonateMark(target,true);
  check(archiveFacts.has('achievement/marks'),'一趟召回在存读档两侧累计六印');
  hurt();save();check(!sectorClean,'本区受击跨存档生效');
  visit(0,map=>map.boss);tickFor(.9);boss.hp=boss.maxHp/2;tickFor(.6);
  check(archiveFacts.has('phase/0/1') && archiveFacts.has('phase/0/2'),'实战两阶段均收录');finishFight();
  check(archiveFacts.has('sector/0') && archiveFacts.has('memory/标准') && !archiveFacts.has('achievement/clean'),'外环首次日志和箭型回忆，受伤后无无伤成就');
  check(archiveFacts.has('achievement/boss3') && archiveFacts.has('achievement/pilot标准') && instruments.panel.classList.contains('boss-prize'),'首领与箭型成就同步入档并显示击破演出');
  instruments.panel.querySelector('[data-module]').click();enter(hallDoors[0]);check(sectorClean,'跃迁后重算本区无伤');
  visit(1,map=>map.boss);finishFight();check(archiveFacts.has('achievement/clean'),'本区无伤击破首领');
  byName('返航结算').click();check(!archiveFacts.has('ending') && unlockedSilence()===0,'船坞提前返航不解锁阶梯或结局');
  check(instruments.panel.textContent.includes('首次抵达内核（2/3）') && !archiveFacts.has('arrival/core'),'船坞返航记录进度，实际跃迁才达成');
  showMainMenu();document.getElementById('menu-journal').click();
  const credit=readMeta().echoes,claim=document.querySelector('[data-claim="marks"]');
  claim.click();claim.click();claimAchievement('marks');
  equal([readMeta().echoes,readMeta().claimed],[credit+60,['marks']],'多次点击及旧按钮只发一次成就残响');
  const unpaid=unclaimedAchievements(readMeta()),all=document.getElementById('claim-all');
  check(!all.hidden && unpaid.length>=3,'待领成就优先展示');
  all.click();all.click();claimAchievement('marks');
  equal([readMeta().echoes,unclaimedAchievements(readMeta()),all.hidden],[credit+60+achievementPayout(unpaid),[],true],'一键领取只发未领项');
  equal(readMeta().journal[0].earned,credit,'成就残响独立于本次航次结算');
  const select=document.getElementById('codex-kind');select.value='phase';select.onchange();
  check(document.getElementById('archive-codex').textContent.includes('裂刃守卫') && !document.getElementById('archive-codex').textContent.includes('静默核心'),'图鉴只展示已出现的阶段');
  fixtureRun(22);enter(hallDoors[0]);visit(1,map=>map.boss);finishFight();
  byName('前往内核').click();enter(hallDoors[0]);
  equal([sector,styleProgress(voyageStyles[0])],[2,3],'穿过跃迁门即达成内核目标');
  save();setHealth(0);finish();
  check(instruments.panel.textContent.includes('航标青焰（90 残响）') && instruments.panel.textContent.includes('下一目标'),'战败结算展示开放兑换与下一项进度');
  fixtureRun(22);instruments['wardrobe-open'].click();
  const wallet=readMeta(),locked={...wallet,echoes:89};delete locked.styles;
  localStorage.setItem(metaKey,JSON.stringify(locked));showWardrobe();
  check(!readMeta().styles.length && byName('航标青焰').disabled,'旧钱包兼容，达成后仍须足额支付');
  localStorage.setItem(metaKey,JSON.stringify(wallet));showWardrobe();
  const redeem=byName('航标青焰');redeem.click();redeem.click();
  equal([readMeta().styles,readMeta().echoes],[['航标青焰'],wallet.echoes-90],'重复点击只兑换一次');
  const oldWallet=readMeta();delete oldWallet.styles;
  localStorage.setItem(metaKey,JSON.stringify(oldWallet));
  check(readMeta().styles.includes('航标青焰'),'旧版页面再次写入余额仍保留已兑外观');
  for(let i=0;i<3;i++)byName('主箭拖尾').click();
  equal(readOutfit().trail,'航标青焰','新拖尾加入轮换并保存在本机');
  byName('返回中转舱').click();
  for(let level=0;level<=20;level++){
    coreAt(level);
    if(level===0)check(instruments.panel.textContent.includes('归航和声') && styleProgress(voyageStyles[2])===1,'首通开放哨音，单一箭型累计一次');
    equal(archiveFacts.has('ending'),level>=10,'真结局门槛 '+level);
    equal(archiveFacts.has('achievement/summit'),level===20,'满级成就门槛 '+level);
    if(level===10)check(instruments.panel.textContent.includes(trueEnding[1]),'终局显示真结局正文');
    if(silenceLetters[level])check(instruments.panel.textContent.includes(silenceLetters[level][1]),'静默里程碑来信 '+level);
    if(level<20)check(byName('挑战静默 '+(level+1)),'结算可直达下一难度');
  }
  byName('相同种子重开').click();equal([seed,silenceLevel],[5,20],'同种子重开保留上趟难度');
  fixtureRun(5);
  for(let i=0;i<100;i++)registerPerfectCatch();
  for(const type of ['双生','重鸣','共振','静默']){
    fixtureRun(5);equipType(type);enter(hallDoors[0]);
    check(archiveFacts.has('arrow/'+type) && !archiveFacts.has('memory/'+type),'出航时先收录箭型 '+type);
    visit(0,map=>map.boss);finishFight();check(archiveFacts.has('memory/'+type),'首次用该箭型击破首领 '+type);
  }
  fixtureRun(5);instruments['wardrobe-open'].click();
  const echoBalance=readMeta().echoes;
  byName('归航和声').click();byName('双星流金').click();
  for(let i=0;i<3;i++)byName('哨音').click();
  byName('主箭拖尾').click();
  equal([readMeta().echoes,readOutfit().voice,readOutfit().trail],[echoBalance-320,'归航和声','双星流金'],'不同箭型的首领战开放第三档，两类效果都可装备');
  check(nextStyleGoal().includes('星云玫瑰'),'剩余目标指向首领勋章');
  byName('返回中转舱').click();
  for(const type of Object.keys(arrowTypes))for(const i of [1,2]){
    fixtureRun(5);equipType(type);openForms();
    const form=arrowForms[type][i];
    if(i===1 && type!=='标准')check(byName(arrowForms[type][2].name).disabled,'星区胜利尚未开放核心形态 '+type);
    byName(form.name).click();save();equal([voyageArrow,voyageForm],[type,i],'中转舱保留装备 '+form.name);
    enter(hallDoors[0]);tickFor(.9);
    if(form.jumpRadius!==arrowTypes[type].jumpRadius)equal(jumpReach(false),form.jumpRadius,'续跳范围 '+form.name);
    if(form.recallRadius!==arrowTypes[type].recallRadius)equal(recallRadius(),form.recallRadius,'回程范围 '+form.name);
    if(form.speedScale!==arrowTypes[type].speedScale || form.returnScale)check(Math.abs(recallSpeed()-12*form.speedScale*(form.returnScale??1))<1e-9,'实际回程速度 '+form.name);
    if(form.outDamage!==arrowTypes[type].outDamage){
      const target=es[0];target.hp=target.maxHp=30;launch();strikeOutbound(target,true,p);
      equal(30-target.hp,form.outDamage,'实际去程伤害 '+form.name);
    }
    if(type==='共振'){
      const source=spawn(1,8,3,0,true),other=spawn(1,i===1?9.8:9.2,3,0,true);markEnemy(source,true);
      equal([source.knot,other.knot],[t+(i===1?5:6),t+(i===1?5:6)],'传播和计时 '+form.name);
    }
    if(arrowsHome())launch();recall(true);
    const saved=save();voyageForm=0;
    check(validVoyage(saved.data) && restoreVoyage(saved) && voyageForm===i,'读档按保存的箭型形态还原在途箭');
    visit(3,map=>map.boss);finishFight();byName('返航结算').click();
    equal(readMeta().journal[0].form,i,'归档保留形态 '+form.name);
  }
  const passenger=node=>node.type==='event' && node.event.kind==='story' && node.event.story===2;
  const passengerSeed=seedFor(passenger),heard=new Set();
  for(let i=0;i<loreLines.length;i++){
    fixtureRun(passengerSeed);enter(hallDoors[0]);visit(0,map=>map.nodes.find(passenger).id);
    check(byName('支付 3 晶币').disabled,'晶币不足不能购买录音');
    crystals=3;showReward();
    const fragment=pendingReward.fragment;save();
    equal(pendingReward.fragment,fragment,'乘客的芯片跨读档保留');
    const buy=byName('支付 3 晶币'),echoes=runEchoes;buy.click();buy.click();
    equal([crystals,runEchoes,logs.at(-1)],[0,echoes+20,loreLines[fragment]],'一次购买仅扣费与记账一次');
    save();check(pendingReward.text.includes(loreLines[fragment]) && archiveFacts.has('passenger/'+fragment),'读档保留购买回执与碎片');
    heard.add(fragment);
  }
  equal(heard.size,4,'相同种子的乘客优先给四段未读录音');
  showMainMenu();showJournal();
  check(document.getElementById('archive-stories').children.length===17 && document.getElementById('archive-stories').textContent.includes(trueEnding[1]) && readMeta().journal.length===12,'十二趟战报之外，十七段拾遗均可阅读');
  const oldFacts=[...archiveFacts].sort();archiveFacts.clear();loadArchive();
  equal([...archiveFacts].sort(),oldFacts,'永久档案可从浏览器存储完整重建');
  fixtureRun(22);selectLevel(20);enter(hallDoors[0]);
  check(centralSilence() && inSilenceField({x:8,y:5}),'普通战斗的中央断链场');
  save();check(navigationHint.textContent.includes('断链圈'),'重读普通舱后仍能看到断链圈的提示');
  const pilot=p.hp;hurt();equal([p.hp,inv],[pilot-1,t+.7],'受击保护时长');
  catchArrow();equal(a.catchRemaining,.12,'高静默完美接箭窗口');
  const foe=es[0];const hp=foe.maxHp;makeElite(foe);equal(foe.maxHp,Math.round(hp*3*1.4),'累计精英体力加成');
  volley(foe,1,0,5);equal(shots.at(-1).speed,6,'累计弹速加成');
  a={...p,x:p.x+2,state:'wait',waitSince:t,energy:0,visited:new Set(),chain:new Set()};t+=2.001;
  stepArrow(a,simulationStep,null);equal([a.state,m.system],['back',1],'二秒悬停系统召回');
  for(const s of [0,1,2]){
    const map=voyageChart(s),scrambled=map.nodes.filter(node=>node.scrambled);
    equal(scrambled.length,2,'每个常规星区两处杂波');
    for(const node of scrambled){const door=exitSpec(node,true);equal([door.kind,door.band,door.threat],['noise',undefined,undefined],'探路也不透露门后身份');}
  }
  let single=false;
  for(let k=0;k<150 && !single;k++){
    const map=generateChart(k,0,2,2,1,14);
    check(!chartProblems(map).length,'高静默航图仍满足路线约束');
    single=map.nodes.some(node=>node.type==='elite' && node.parents.some(id=>map.nodes[id].exits.length===1));
  }
  check(single,'静默 14 实际生成单门精英');
  visit(1,map=>map.nodes.find(node=>isEscortBerth(1,node.room,node)).id);tickFor(.9);
  const pair=es.filter(e=>e.type===tetherType);
  check(pair.length===2 && pair.every(e=>!inSilenceField(e)),'中央断链场保留标准箭击中两名系链守卫的路线');
  for(const s of [0,1,2,3]){
    visit(s,map=>map.boss);tickFor(.9);t=Math.max(t,boss.spawn+.51);boss.turn=3;boss.next=t;boss.charge=false;enemyStep(boss,.01);
    equal([boss.action,canInterrupt(boss)],['回声齐射',true],'第四次首领蓄力可读可打断');
    if(s===1)check(interruptTarget(es.find(e=>e.bay))===boss,'可经装配蜂打断母舰齐射');
    save();const previous=m.fire;attack(boss);equal(m.fire-previous,5,'读档后齐射五发');
  }
  const slot=save(),legacy=JSON.parse(slot.raw);
  delete legacy.silenceLevel;delete legacy.sectorClean;delete legacy.voyageForm;legacy.battle.enemies=legacy.battle.enemies.filter(e=>!e.silenceWing);
  localStorage.setItem(voyageKey,JSON.stringify(legacy));check(restoreVoyage(readVoyage()) && silenceLevel===0 && voyageForm===0,'老航次缺少新字段按常规原型恢复');
  for(const form of [-1,3,'1']){const bad=JSON.parse(slot.raw);bad.voyageForm=form;check(!validVoyage(bad),'无效形态被拒绝');}
  for(const value of [-1,21,1.5,'10']){const bad=JSON.parse(slot.raw);bad.silenceLevel=value;check(!validVoyage(bad),'无效难度被拒绝');}
  fixtureRun(5);enter(hallDoors[0]);visit(1,map=>map.start);
  const oldSector=JSON.parse(save().raw);delete oldSector.sectorClean;oldSector.voyageStats.hurt=2;
  localStorage.setItem(voyageKey,JSON.stringify(oldSector));check(restoreVoyage(readVoyage()) && sectorClean,'旧档已在下一区首舱，前一区受伤不取消本区无伤资格');
  const shop=node=>node.type==='shop' && node.layer===2,repair=node=>node.type==='repair';
  fixtureRun(seedFor(shop,20),undefined,20);enter(hallDoors[0]);crystals=12;setHealth(1);
  visit(0,map=>map.nodes.find(shop).id);
  const checkpoint=rng,stock=rollStock();rng=checkpoint;
  const normal=drawStock(voyagePool(),owned,random,voyageArrow,true);
  equal(stock,normal.map(item=>({...item,price:item.price===2?2:item.price+1})),'高静默商店保留第二层特价');
  byName('修理包').click();equal([health,crystals],[2,8],'商店修理包回复 1 体力，花费 4 晶币');
  byName('重新进货').click();equal(crystals,5,'高静默进货花费 3 晶币');save();
  fixtureRun(seedFor(repair,20),undefined,20);enter(hallDoors[0]);setHealth(1);visit(0,map=>map.nodes.find(repair).id);
  byName('回复 2 体力').click();equal(health,3,'维修站回复 2 体力');
  grant(17);setHealth(1);visit(1,map=>map.nodes.find(node=>node.type==='prep').id);
  byName('回复 2 体力').click();equal(health,3,'8 点上限的整备按 20% 向上取整');
  visit(1,map=>map.boss);finishFight();equal(health,4,'首领回复 1 体力');

  // Upgrade an existing two-perk wallet, then use the benefits on a real chart.
  const startBalance=3000;
  localStorage.setItem(metaKey,JSON.stringify({...readMeta(),echoes:startBalance,mirror:['hull','crystal'],unlocked:[28]}));
  fixtureRun(seedFor(shop));instruments['mirror-open'].click();
  check(byName('加固舱服').textContent.includes('1/2') && byName('备用晶匣').textContent.includes('1/3'),'旧镜舱升级各保留一级');
  check(!validMirror(['crystal3','crystal']) && !validMirror(['discount','discount']),'拒绝缺级及重复升级');
  const redraw=byName('调频券');redraw.click();redraw.click();
  equal(readMeta().echoes,startBalance-75,'旧按钮不能购买下一级');
  for(const [key,perk] of Object.entries(mirrorPerks)){
    for(let i=mirrorLevel(key,readMeta().mirror);i<perk.tiers.length;i++)byName(perk.name).click();
    check(byName(perk.name).disabled,'满级不可购买 '+key);
  }
  equal(readMeta().echoes,startBalance-1570,'九次升级各按本级价格扣除');
  byName('返回中转舱').click();instruments['tuning-open'].click();
  for(const id of [60,61,62]){const button=tuningCard(id);button.click();button.click();}
  equal([readMeta().unlocked,readMeta().echoes],[[28,60,61,62],startBalance-1570-330],'调音台保留旧卡，进阶模块各扣款一次');
  byName('返回中转舱').click();enter(hallDoors[0]);save();
  equal([capacity(),health,crystals,voyageTunings,voyagePoolVersion],[8,8,3,[28,60,61,62],6],'出航快照和续航加成一致');
  check(!sectorCards(1,tuningIds,'标准',5).some(card=>card.id>=60),'旧版牌池排除进阶卡');
  finishFight();tuningCard(0).click();
  visit(0,map=>map.nodes.find(shop).id);
  crystals=40;showReward();
  const buy=item=>byName(moduleCatalog[item.id].name).click();
  const special=pendingReward.stock.find(item=>item.price===2);
  buy(special);equal([crystals,mirrorAvailable('discount')],[38,true],'特价不消耗商会折扣');
  const regular=pendingReward.stock.find(item=>!item.sold && eligible(item.id));
  buy(regular);save();
  equal([crystals,mirrorAvailable('discount'),shopPrice(6)],[39-regular.price,false,6],'非特价模块只减一次并跨读档保存');
  visit(0,map=>map.nodes.find(node=>node.type==='battle' && node.layer>1).id);
  finishFight();crystals=0;showReward();
  const reroll=()=>instruments.panel.querySelector('[data-reward-action="reroll"]');
  check(!reroll().disabled && reroll().textContent.includes('免费'),'零晶币时可用调频券');
  reroll().click();const used=save();
  equal([crystals,reroll().disabled,rewardHistory.redrawAt],[0,true,0],'续档不重发券');
  const invalid=JSON.parse(used.raw);invalid.rewardHistory.redrawAt=1;
  check(!validVoyage(invalid),'不能使用后续星区的免费重抽次数');
  visit(1,map=>map.start);save();
  check(mirrorAvailable('redraw') && mirrorAvailable('discount'),'下个星区独立计次');
  visit(3,map=>map.start);
  check(!mirrorAvailable('redraw') && !mirrorAvailable('discount'),'终局没有额外赠送次数');

  fixtureRun(22);enter(hallDoors[0]);tickFor(.8);
  for(const id of [0,3,6,60,61,62])grant(id);
  const dummy=es[0];dummy.hp=dummy.maxHp=80;a=launchedArrow(dummy,false,false);
  const loss=()=>{const before=dummy.hp;strikeOutbound(dummy,true,p);return before-dummy.hp;};
  const base=loss();equal([loss(),loss(),loss()],[base,base+2,base],'三叠音仅在第 3 跳追加伤害');
  recall(true);shots=[.4,.6,.9,1.5,2.4].map(d=>({x:p.x+d,y:p.y}));
  for(let i=0;i<2;i++){dummy.knot=t+2;detonateMark(dummy,true);}
  equal(shots.map(b=>b.x),[p.x+1.5,p.x+2.4],'归潮仅首爆清除最近三枚敌弹');
  interruptCharge(dummy,false);const first=inv;equal(first,t+1,'幕间首次打断提供一秒无敌');
  t+=4;interruptCharge(dummy,false);equal(inv,first,'同舱第二次打断不刷新无敌');
  function verifyStation(){
    // New markets pin the showcase, preserve paid services across all back
    // buttons and reapply neither price scaling nor per-sector discounts.
    const findShop=s=>{
      for(let i=0;i<300;i++)if(generateChart(i,s,2,2,1).nodes.some(x=>x.type==='shop' && x.layer>2))return i;
      throw Error('缺少商店样本');
    };
    const chooseShop=map=>map.nodes.find(x=>x.type==='shop' && x.layer>2).id;
    fixtureRun(findShop(1));enter(hallDoors[0]);crystals=60;
    for(const id of [0,3,6,12,20])grant(id);
    visit(1,chooseShop);
    const showcase=pendingReward.showcase;
    check(showcase && showcase.price===12 && moduleCatalog[showcase.id].quality==='legendary','船坞一件传说，独立于普通货架');
    check(pendingReward.stock.every(x=>x.price===Math.round(regularShopPrice(moduleCatalog[x.id])*1.5)),'船坞按基础价的一倍半定价');
    const firstShop=save();
    const badShop=structuredClone(firstShop.data);badShop.reward.showcase.price=1;
    check(!validVoyage(badShop),'拒绝被改价的传说货位');
    const label=moduleCatalog[showcase.id].name;
    const legend=byName(label);legend.click();legend.click();save();
    equal([crystals,level(showcase.id),byName(label).disabled],[49,1,true],'传说首件减免和防重复点击');
    byName('重新进货').click();save();
    equal([crystals,pendingReward.showcase.id,pendingReward.showcase.sold],[47,showcase.id,true],'进货不刷新传说或折扣');
    check(!trialDraft || (!trialDraft.partial && trialDraft.offers.some(row=>row.offered.length===4 && row.picked.includes(showcase.id))),'随机试玩四货位记录跨档保留');
    byName('精炼').click();byName('取消').click();equal(crystals,47,'取消服务不扣币');
    byName('精炼').click();const forge=byName(moduleCatalog[12].name);forge.click();forge.click();save();
    equal([crystals,level(12),byName('精炼').disabled],[38,2,true],'花 9 晶币强化一次，存取后保留限购');
    byName('拆卸').click();check(!byName('拆卸「'+moduleCatalog[0].name),'频段根不能被拆卸');
    byName('拆卸「失真 · 速返').click();save();
    equal([crystals,has(20),byName('拆卸').disabled],[33,false,true],'花 5 晶币移除失真并保留限购');
    visit(1,map=>map.prep);
    byName('预购航标').click();byName('精炼').click();byName(moduleCatalog[12].name).click();
    byName('强化模块').click();save();byName('返回').click();save();
    equal([crystals,level(12),byName('精炼').disabled,byName('预购航标').disabled],[18,3,true,true],'整备精炼与航标不因返回或续档刷新');
    byName('直接前进').click();save();equal([echoCharges,exitsEcho],[2,false],'首领单门不浪费探路');
    visit(2,map=>map.start);finishFight();instruments.panel.querySelector('[data-module]').click();
    check(exitsEcho && echoCharges===1 && hallDoors.every(d=>d.status.textContent.includes('门后')),'内核首次分岔才消耗航标');
    save();equal([echoCharges,marketPrice(4),marketPrice(6),marketPrice(2)],[1,8,12,2],'内核双倍价保留特价，续档不再扣航标');
    const preview=hallDoors[0],nativeTimeout=window.setTimeout,originalRng=rng;
    try{
      let hold;
      window.setTimeout=callback=>{hold=callback;return 0;};
      preview.button.onpointerdown({pointerType:'touch'});hold();preview.button.onpointerup();
      preview.button.onclick({detail:1});
      check(hall.preview===preview && !hall.target && rng===originalRng,'长按只预览，不自动穿门或消耗随机数');
    }finally{window.setTimeout=nativeTimeout;}
    preview.button.onpointerdown({pointerType:'touch'});preview.button.onpointerup();
    preview.button.onclick({detail:1});check(hall.target===preview,'长按后的下一次轻触正常自动前往');
    fixtureRun(findShop(1),undefined,0,true,5);enter(hallDoors[0]);visit(1,chooseShop);save();
    check(!byName('精炼') && pendingReward.showcase===undefined && marketPrice(6)===6,'上一版本航次不改变货架和定价');
    const oldReport='甲板 · 3.0 秒 · 受伤 1 · 回程命中 2 · 主动收箭 1 · 前 5 秒伤害 9 · 首次触发 借势 1.25 秒 / 换位 未触发 · 致命一击：扇射';
    equal(readableReport([oldReport]),'甲板 · 3.0 秒 · 受击 1 · 回程命中 2 · 触发 借势\n  致命一击 · 扇射','玩家版战报保留触发与致命原因');
    let additions=0;
    for(let i=0;i<32;i++){
      const old=generateChart(i,0,2,2,1,0,null,5),next=generateChart(i,0,2,2,1,0,null,6);
      check(!chartProblems(next).length && old.nodes.every(node=>node.exits.every(id=>next.nodes[node.id].exits.includes(id))),'增加分岔保留原路径 '+i);
      additions+=next.nodes.filter(node=>node.exits.length>old.nodes[node.id].exits.length).length;
    }
    check(additions>0,'存在实际新增的选门机会');
    fixtureRun(22);enter(hallDoors[0]);
    const checkpoint=save(),beforeCount=commissionCount('leap');
    recordCommission('leap');recordCommission('leap');restoreVoyage(checkpoint);recordCommission('leap');
    equal(commissionCount('leap'),beforeCount+1,'同舱回档重试不刷委托');
    fixtureRun(22);instruments['mirror-open'].click();byName('领航委托').click();
    const wallet=readMeta(),ready=pendingCommissions(wallet),payout=commissionValue(ready);
    check(ready.filter(item=>item.id.startsWith('silence/')).length===20 && payout>0,'旧档 20 级首通均可补领');
    const claimBoard=byName('领取');claimBoard.click();claimBoard.click();
    equal([readMeta().echoes,pendingCommissions(readMeta()).length],[wallet.echoes+payout,0],'共用钱包一次入账，旧按钮无效');
    byName('返回镜舱').click();byName('返回中转舱').click();
    for(const track of commissions){
      const item=voyageStyles.find(s=>s.track===track.key);
      check(item.name===track.style && item.steps===track.steps.at(-1),'委托与衣柜条件一致 '+track.key);
      for(let i=commissionCount(track.key);i<item.steps;i++)discover('duty/'+track.key+'/test/'+i);
      equal(styleProgress(item),item.steps,'委托满阶解锁拖尾 '+item.name);
    }
    instruments['wardrobe-open'].click();const beforeStyle=readMeta().echoes;
    byName('流星蜜金').click();
    equal([readMeta().echoes,readMeta().styles.includes('流星蜜金')],[beforeStyle-120,true],'新拖尾消耗残响且永久保留');
    byName('返回中转舱').click();
  }
  verifyStation();
  fixtureRun(22,undefined,0,true,4);enter(hallDoors[0]);
  equal([health,crystals,voyageMirror,voyageTunings],[7,1,['hull','crystal'],[28]],'历史航次不混入新增局外成长');
  return checks+' 项检查通过 · 商店与选门、领航委托、镜舱与调音台、20 级静默、10 种箭型形态、真结局、图鉴与成就、跨档恢复和首领齐射';
}

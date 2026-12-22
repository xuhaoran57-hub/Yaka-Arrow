function runTourChecks(){
  const click=prefix=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(prefix)).click();
  click('进入'+eventTours[tourMode]);
  if(currentNode().title!==eventTours[tourMode] || archiveEnabled || trialDraft || writeVoyage())throw Error('定向体验隔离');
  if(tourMode==='trial'){
    if(phase!=='play' || encounter.type!=='challenge')throw Error('试炼实战');
    p.hp=0;finish();
  }else if(tourMode==='distortion')click('离开');
  else{
    click(tourMode==='lab'?'无伤校准':'限时快递');
    if(phase!=='play' || !rewardHistory.contract)throw Error('体验续战');
    finish();
    if(rewardHistory.contract || !pendingReward.note.includes('兑现'))throw Error('体验兑现');
    afterReward();
  }
  if(!instruments.panel.textContent.includes('不保存奖励') || [...testStorage.keys()].some(k=>k.startsWith('whistle-arrow.')))throw Error('体验写入存储');
  return '通过 · '+eventTours[tourMode]+' · 临时体验无存储';
}
function runBetaChecks(){
  let checks=0;
  const check=(ok,label)=>{if(!ok)throw Error(label);checks++;};
  const start=(key=0,rules=24)=>{newRun(key,undefined,0,true,rules);passDoor(hallDoors[0]);};
  const reload=()=>check(writeVoyage() && restoreVoyage(readVoyage()),'航次读档');
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  const sample=()=>randomTrialSample().runs.find(r=>r.id===voyageId);
  function visit(s,id){
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    const path=chartRoutes(chart).find(row=>row.includes(id));route=path.slice(0,path.indexOf(id));
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();passDoor(findDoor(id));
  }
  start(1);
  check(!canPractice(chart.nodes[chart.boss].room),'初见前练习锁定');
  visit(0,chart.boss);
  const room=n;
  check(medalRooms.length===12 && medalRooms.every(id=>bossOpening(id)) && encounterHint().includes('初遇'),'十二首领初遇战术');
  setHealth(1);hurt(null,'点射',2);finish();
  check(canPractice(room) && !archiveFacts.has('achievement/boss'+room),'首败开放练习，未发击破奖励');
  if(trialMode==='random'){
    const row=sample();
    check(row.completed===false && row.doors.at(-1).battle.phase===1 && row.doors.at(-1).battle.fatal.includes('点射'),'阶段与死因');
  }
  const snapshot=()=>JSON.stringify([...testStorage].filter(([key])=>!key.startsWith(practicePrefix)));
  const original=snapshot();
  byName('练习此首领').click();
  check(sparring && phase==='play' && n===room && !trialDraft,'战败面板直达');
  check(sparring.focus.includes('点射') && encounterHint().includes('第 1 阶段'),'练习带入致命攻击与阶段');
  boss.hp=0;t=26;finish();
  check(bestChallenge(room,'标准').includes('最佳 S / 26.0'),'练习成绩保存');
  bestChallenge(room,'标准',{hurt:1,time:5});bestChallenge(room,'标准',{hurt:0,time:28});
  check(bestChallenge(room,'标准').includes('26.0') && bestChallenge(room,'双生').includes('尚无'),'先比评级，再比用时，分箭型保存');
  byName('返回主菜单').click();check(original===snapshot(),'练习成绩独立于试玩、经济、存档');
  start(0,7);precisionReturn();check(!m.precision,'旧规则不增加新判定');
  start();
  for(let i=1;i<=4;i++){
    a={state:'back',deliberate:true};const target={x:2,y:3,hp:0};
    returnContactFeedback(a,target);returnContactFeedback(a,target);returnContactFeedback(a,target);
    check(m.precision===Math.min(3,i) && a.precise && wakeAccent(a)===4,'连穿反馈每发一次 '+i);
  }
  a={x:8,y:9,state:'back'};catchArrow();check(!m.precision,'空发断连');
  start();t=1;
  es.forEach((e,i)=>{e.x=1+i;e.y=1;e.spawn=0;});
  input(' ',true);check(a.state==='out','出箭后测试擦身');
  const graze={x:p.x-1,y:p.y-.55,speed:4,angle:0};
  shots=[graze];
  for(let i=0;i<43;i++)tick(simulationStep);
  check(graze.graze==='near' && !m.grazeReady,'擦身未离开');
  reload();const energy=a.energy;
  for(let i=0;i<50;i++)tick(simulationStep);
  check(m.grazeReady>t && a.energy===energy+1 && !m.hurt,'擦身出圈加频能');
  reload();const saved=shots[0],prior=a.energy;
  t+=2;grazeShot(saved,.5);grazeShot(saved,1);check(prior===a.energy,'旧弹不重复触发');
  inv=t+1;const other={};for(const r of [1,.5,1])grazeShot(other,r);
  check(prior===a.energy,'无敌期不奖励');
  inv=0;const tooClose={};for(const r of [.5,1,.5,1])grazeShot(tooClose,r);
  check(prior===a.energy,'出生过近不奖励');
  start();setHealth(1);loseEnemyHealth(es[0],500,'return',{deliberate:true});
  check(fx.some(f=>f.msg==='一线逆转'),'残血反杀反馈');
  start();setHealth(1);
  for(let i=0;i<=6;i++){t=i/10;if(i<=2)recordReplayCue('反潮');captureReplayFrame();}
  hurt(null,'点射',2);finish();
  const view=$('.loss-replay');
  check(view.textContent.includes('末次受击') && view.textContent.includes('反潮提示'),'受击与机会');
  view.querySelector('button:last-child').click();check(view.querySelector('input').value==='2','定位到错失机会');
  start();recordReplayCue('双穿');t=.14;recordReplayCue('双穿');releaseReplayCue();t=.4;checkMissedCue();
  check(!missedCue,'及时松手不误报');
  if(trialMode==='random'){
    const offer=recordTrialOffer('舱室奖励',[12,13]);closeTrialOffer(offer,12);grant(12);writeVoyage();
    check(sample().offers.at(-1).picked[0]===moduleCatalog[12].name,'逐屏选取信息');
  }
  for(const rules of [7,8])for(const id of ['fork','relay']){
    start(0,rules);owned=[0,3];rewardHistory.refit=id;
    t=1;const [x,y]=es;
    for(const e of es)e.spawn=10;
    Object.assign(x,{x:6,y:5,spawn:0});
    Object.assign(y,{x:7,y:5,spawn:0,hp:40,maxHp:40,knot:3});
    refitBurst(id,x);refitBurst(id,x);
    check(y.hp===37 && y.knot===3 && !m.advancedUses,'首触与双箭共享 '+id);
    t=3;refitBurst(id,x);refitBurst(id,x);
    if(rules===7){check(!m.advancedUses && y.hp===37 && y.knot===3,'旧档改装不追加');continue;}
    check(m.advancedUses===1 && (id==='relay'?y.knot===6 && y.hp===37:y.hp===34),'追加与不递归 '+id);
    t=6;refitBurst(id,x);t=10;refitBurst(id,x);
    check(m.advancedUses===2 && (id==='relay'?y.knot===9 && y.hp===37:y.hp===31),'每舱上限 '+id);
    reload();check(m.advancedUses===2 && m.advancedReady===8,'追加进度读档');
  }
  for(const [key,id,cost] of [[0,'trader',3],[1,'lab',0]]){
    start(key);crystals=0;setHealth(1);
    const deal=fieldDeals[id],special=chart.nodes.find(e=>e.title===deal.room);
    visit(0,special.id);
    check(instruments.panel.querySelector('.station-window')?.dataset.scene===id,'特殊事件插画 '+id);
    check(byName(deal.title).disabled,'不可透支 '+id);
    crystals=10;setHealth(4);showReward();
    if(cost && trialMode==='random'){
      const reserve=()=>{byName('跨店留货').click();byName(moduleCatalog[pendingReward.stock[0].id].name).click();};
      reserve();reload();
      check(!sample().doors.some(d=>d.reserved),'未离店不算带出');
      byName('取消留货').click();check(!trialArrival().reserved && !trialArrival().hold,'店内取消不算带出和失效');
      reserve();reload();
    }
    const sign=byName(deal.title);sign.click();sign.onclick();
    check(phase==='hub' && crystals===10-cost && health===(cost?4:3) && rewardHistory.contract===id,'交易扣款一次 '+id);
    reload();
    if(cost && trialMode==='random')check(sample().doors.flatMap(d=>d.purchases).filter(p=>p.kind==='神秘商人预付').length===1,'预付归档');
    if(cost && trialMode==='random')check(sample().doors.filter(d=>d.reserved).length===1,'隐藏航线留货带出计一次');
    visit(0,chart.boss);reload();boss.hp=0;finish();
    check(!rewardHistory.contract && crystals===15-cost+deal.gain && pendingReward.note.includes('兑现'),'下战兑现 '+id);
    reload();finish();check(crystals===15-cost+deal.gain,'兑现后读档 '+id);
  }
  const eliteSeed=Array.from({length:64},(_,k)=>k).find(k=>generateChart(k,0,2,2,1,0,null,8).nodes.some(n=>n.type==='elite'));
  start(eliteSeed);owned=[0];visit(0,chart.nodes.find(node=>node.type==='elite').id);
  finish();const free=byName('重抽 · 精英免费'),balance=crystals;
  free.click();free.onclick();reload();
  check(pendingReward.eliteUsed && rewardHistory.redrawAt===undefined && crystals===balance && !byName('重抽 · 精英免费'),'精英仅本屏首抽免费');
  if(archiveEnabled){
    const sunday=Date.parse('2030-01-06T15:59:59Z'),monday=sunday+1000;
    check(dutyPeriods(sunday).week==='2029-12-31' && dutyPeriods(monday).week==='2030-01-07','北京时间跨周');
    start();recordDutyClear(sunday);reload();recordDutyClear(sunday);
    check(dutyCount('day/2030-01-06')===1 && dutyCount('week/2029-12-31')===1,'同舱续航只记录一次');
    for(const i of [1,2]){start(i);recordDutyClear(sunday);}
    check(dutyCount('day/2030-01-06')===3 && dutyCount('week/2029-12-31')===3 && !dutyCount('week/2030-01-07'),'日周切换与跨航次');
    check(['星雨','月轮'].every(s=>availableOutfits('trail',[]).includes(s)),'日周套装解锁');
    start(eliteSeed);visit(0,chart.nodes.find(e=>e.type==='elite').id);recordDutyClear(monday);
    visit(0,chart.boss);recordDutyClear(monday);
    check(pathRank('标准')===3 && !pathRank('双生') && availableOutfits('trail',[]).includes('曙光'),'按序完成箭型挑战');
    for(const [s] of sectorPlans.entries())for(const type of atlasSteps(s)){
      sector=s;encounter={type};recordDutyClear(monday);
    }
    check(availableOutfits('trail',[]).includes('极昼'),'四区图鉴解锁');
    newRun(1);instruments['mirror-open'].click();byName('领航委托').click();
    check(instruments.panel.textContent.includes('今日巡航') && instruments.panel.textContent.includes('双生箭挑战') &&
      instruments.panel.textContent.includes('终局探索'),'委托进度展示');
    byName('返回镜舱').click();byName('返回中转舱').click();instruments['wardrobe-open'].click();
    for(let i=0;i<16 && outfit.trail!=='星雨';i++)byName('主箭拖尾').click();
    check(readOutfit().trail==='星雨','衣柜装备与恢复');
    start();arrowImpact(es[0],'shatter');check(arrowBursts.at(-1).halo===dutyStyles.day[1],'击破跟随套装');
  }
  start();const previous=preferences.effects;
  for(const intensity of [0,1,2]){
    preferences.effects=intensity;
    for(let i=0;i<4;i++)drawSectorLights(i,1.25);
    for(const type of Object.keys(masteryAwards)){voyageArrow=type;drawArrowFins({x:4,y:5},-.2);}
    drawBossSigil({x:8,y:5,type:4},.3,false);
    for(const kind of ['shop','repair','lab','trader'])paintStationWindow(document.createElement('canvas'),kind);
    check(!m.hurt && !m.active,'纯绘制不更改战斗 '+intensity);
  }
  preferences.effects=previous;voyageArrow='标准';
  visit(3,voyageChart(3).boss);
  const timeline=voyageTimeline();
  check(timeline.querySelectorAll('section').length===4 && timeline.textContent.includes(bossTitle(n)) &&
    timeline.textContent.includes('25 舱'),'按实际航迹回顾');
  for(let i=0;i<130;i++){runTiming.pending=i*20;sampleFlightFrame(i*20,true,i*20+9);}
  sampleFlightFrame(3200,false,3200);
  showPause();showLoadout();
  const diag=$('.performance-log').textContent;
  check(diag.includes('50.0 FPS') && diag.includes('120 帧') && diag.includes('24 次') && diag.includes('9.0 毫秒') && diag.includes('JS 堆'),'性能窗口与输入延迟');
  start();
  const oldHints=preferences.hints;
  preferences.hints=false;recordReturnStrike(2,1,true);
  check(!m.lessonUntil && !archiveFacts.has('lesson/sweep'),'关闭提示不消耗首见教学');
  preferences.hints=true;recordReturnStrike(1,-2,true);
  const deadline=m.lessonUntil;
  t+=.2;recordReturnStrike(0,-1,true);recordReturnStrike(4,2,true);
  check(deadline===3.2 && deadline===m.lessonUntil && m.returnKills===1 && m.returnDamage===4 && m.sweeps===3,'一次教学、有效直伤与击破去重');
  reload();check(m.returnKills===1 && m.returnDamage===4,'回程收益读档');
  preferences.hints=oldHints;
  if(trialMode==='random'){
    check(leadingBands([0,0,3]).join('/')==='跃频/标频','重复卡不重复计票');
    const option=$('#option-drills'),attempt={room};
    check(!option.checked && !randomTrialSample().drills.length,'练习默认不记录');
    option.click();recordDrill(attempt);recordDrill(attempt,true);option.click();recordDrill({room});
    check(randomTrialSample().drills.length===1 && randomTrialSample().drills[0].won,'练习选填后关闭');
    const rating=$('#door-rating');rating.value='4';rating.onchange();
    check(randomTrialSample().doorAnswers.some(row=>row.agreement===4),'问卷导出');
  }
  check(new Set(Object.values(refitStyles)).size===6,'六种流派');
  for(const rules of [8,9])for(const id of ['counter','trace','twins','rhythm']){
    start(0,rules);owned=[6];rewardHistory.refit=id;
    t=1;const [x,y]=es;
    es.forEach(e=>e.spawn=10);
    Object.assign(x,{x:6,y:5,spawn:0,hp:40,maxHp:40});
    Object.assign(y,{x:7,y:5,spawn:0,hp:40,maxHp:40});
    const deep=rules===9;
    if(id==='counter'){
      counterRefit(x);t=4;counterRefit(x);t=7;counterRefit(x);counterRefit(x);
      check(x.hp===(deep?32:38),'连续打断与上限 '+rules);reload();
      check((m.refitDamage??0)===(deep?8:0),'反击有效伤害续档');
    }else if(id==='trace'){
      returnRefit(x,{deliberate:true});refitAbsorbs(x,x);t=1.5;tickResidue();
      check(!m.trace && y.hp===(deep?39:40),'消弹后仍有余波 '+rules);
      reload();t=2;tickResidue();tickResidue();
      check(!m.residue && (m.refitDamage??0)===(deep?4:0),'余波续档两次封顶');
    }else if(id==='twins'){
      voyageArrow='双生';twinArrow={...a,hit:new Set([x])};
      returnRefit(x,a);returnRefit(x,a);
      check(x.hp===37 && y.hp===(deep?38:40),'交汇仅一次 '+rules);
    }else{
      rhythmRefit();t=2;rhythmHit(x);t=4;rhythmHit(x);
      check(inv===1.8 && x.hp===(deep?39:40),'首个三连 3 秒截止 '+rules);
      reload();check(!deep || m.rhythmUntil===4,'强奏读档');
    }
  }
  check(!rareDue([]) && !rareDue([{bossRulesVersion:8,stats:{fights:9}}]),'保底不追溯旧航次');
  const misses=Array.from({length:2},()=>({bossRulesVersion:9,stats:{fights:2}}));
  check(rareDue(misses) && !rareDue([{bossRulesVersion:9,stats:{fights:2,rareSeen:true}},...misses]),'连续两趟未遇门才保底');
  for(let level=0;level<=silenceRules.length;level++){
    check([0,1].some(key=>outerSpecial(key,level,rareStops,24)),'保底回退航图可达 '+level);
  }
  for(const [key,id,ok] of [[1,'flawless',false],[0,'express',true]]){
    guidedSeed=key;start(key);crystals=10;setHealth(5);
    const deal=fieldDeals[id],special=outerSpecial(key,0,[deal.room],24);
    check(voyageStats.guided && onRarePath(chart.nodes[chart.threeWay]),'保底入口 '+id);
    visit(0,special.node.id);
    check(voyageStats.rareSeen && archiveFacts.has('event/'+deal.room+'/entered'),'遇见并进入 '+id);
    const sign=byName(deal.title);sign.click();sign.onclick();reload();
    check(rewardHistory.contract===id,'进阶合约读档 '+id);
    visit(0,chart.boss);m.hurt=1;t=30;boss.hp=0;finish();
    check(!rewardHistory.contract && pendingReward.note.includes(ok?'兑现':'未达成'),'风险合约判定 '+id);
    if(id==='express'){t=30.01;check(!deal.passed(),'超时不兑现');}
    const paid=crystals;reload();finish();check(crystals===paid,'进阶合约防重 '+id);
  }
  renderArchive([]);check($('#event-index').querySelectorAll('a').length===4 && $('#event-index').textContent.includes('已兑现'),'特殊事件图鉴');
  const weekTest=Date.parse('2031-01-05T18:00:00Z');
  for(const i of [0,1,2]){start(i);recordDutyClear(weekTest);recordDutyClear(weekTest);}
  const periods=dutyPeriods(weekTest),later=dutyPeriods(weekTest+86400000*7);
  check(rotatingGoals(periods).every((g,i)=>g.task!==rotatingGoals(later)[i].task),'跨日跨周轮换任务');
  check(pendingCommissions(meta).filter(r=>r.id.includes('2031-01-06') && ['day','week'].includes(r.id.split('/')[1]))
    .reduce((n,r)=>n+r.amount,0)===20,'三战和三航次可重复领日周奖励');
  newRun(3);instruments['mirror-open'].click();byName('领航委托').click();
  const claim=byName('领取'),before=readMeta().echoes,amount=commissionValue(pendingCommissions(readMeta()));
  claim.click();claim.onclick();
  check(readMeta().echoes===before+amount && !pendingCommissions(readMeta()).length,'跨期奖励领取一次，重复点击无效');
  const proofs={标准:{sweeps:1},双生:{dividedCasts:2},重鸣:{returnKills:2},共振:{catches:2},静默:{lineHits:2}};
  for(const [arrow,evidence] of Object.entries(proofs)){
    start();voyageArrow=arrow;
    check(Object.entries(arrowTasks).filter(([,task])=>task[1](evidence)).length===1,'独立箭术 '+arrow);
    Object.assign(m,evidence);recordDutyClear();recordDutyClear();
  }
  check(arrowTaskCount()===5 && availableOutfits('trail',[]).includes('五色弧') && atlasProgress().includes('4/4'),'五箭收藏和四区奖励');
  for(const id of Object.keys(refitStyles)){
    start();rewardHistory.refit=id;announceRefit(id);
    check($('#link-earned').textContent.includes(refitStyles[id]) && $('#link-earned canvas').width===32,'成型徽记 '+id);
    clearLinkNotice();triggerRefit(id,p);const state=JSON.stringify([m,p,rng]);
    for(const intensity of [0,1,2]){
      preferences.effects=intensity;drawRefitSignals(t+.1);drawRefitSignals(t+.45);
    }
    check(state===JSON.stringify([m,p,rng]) && fx.some(e=>e.refit===id),'三档触发不干扰战斗 '+id);
  }
  preferences.effects=previous;
  let exposure='';
  if(trialMode==='random'){
    const totals=[{count:0,seen:0},{count:0,seen:0}];
    for(let key=0;key<1024;key++){
      const roster=drawBossRoster(key);
      const maps=[7,8].map(rules=>generateChart(key,0,2,2,1,0,roster,rules));
      if(maps[0].threeWay!=null && JSON.stringify(maps[0])!==JSON.stringify(maps[1]))throw Error('旧三门被改写 '+key);
      for(const [i,map] of maps.entries()){
        const odds=map.nodes.map(()=>0);odds[map.start]=1;
        for(const node of [...map.nodes].sort((a,b)=>a.layer-b.layer)){
          for(const id of node.exits)odds[id]+=odds[node.id]/node.exits.length;
        }
        if(Math.abs(odds[map.boss]-1)>1e-8 || odds[map.threeWay]===1)throw Error('航路断开或强制三门 '+key);
        if(map.threeWay!=null){totals[i].count++;totals[i].seen+=odds[map.threeWay];}
      }
    }
    check(totals[0].count===634 && totals[1].seen>totals[0].seen,'外环保留原图并增加曝光机会');
    exposure=' · 外环三门生成与等概率曝光 '+totals.map(r=>r.count+'/1024、'+(r.seen/1024*100).toFixed(1)+'%').join(' → ');
  }
  return checks+' 项通过 · Beta 体验验证'+exposure;
}

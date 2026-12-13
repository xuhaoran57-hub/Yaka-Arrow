function runBetaChecks(){
  let checks=0;
  const check=(ok,label)=>{if(!ok)throw Error(label);checks++;};
  const start=(key=0,rules=currentBossRules)=>{newRun(key,undefined,0,true,rules);passDoor(hallDoors[0]);};
  const reload=()=>check(writeVoyage() && restoreVoyage(readVoyage()),'航次读档');
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  const sample=()=>randomTrialSample().runs.find(r=>r.id===voyageId);
  function visit(s,id){
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);route=chartRoutes(chart).find(row=>row.includes(id)).slice(0,chart.nodes[id].layer-1);
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();passDoor(findDoor(id));
  }
  start(1);
  check(!canPractice(chart.nodes[chart.boss].room),'初见前练习锁定');
  visit(0,chart.boss);
  const room=n;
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

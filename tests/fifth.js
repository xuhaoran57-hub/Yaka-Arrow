function runFifthChecks(){
  const checks=[];
  function check(ok,label){if(!ok)throw Error(label);checks.push(label);}
  const action=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  function start(key=0){
    newRun(key);passDoor(hallDoors[0]);t=2;
  }
  start();
  const evidence={标准:{sweeps:2},双生:{dividedCasts:3,returnActive:2},重鸣:{returnKills:3},共振:{},静默:{lineHits:3}};
  for(const [arrow,data] of Object.entries(evidence)){
    voyageArrow=arrow;const [,,trail,pass]=expertTrials[arrow];
    check(!pass({},0) && pass(data,arrow==='共振'?1:0),'专属条件 '+arrow);
    Object.assign(m,data);resonanceUntil=arrow==='共振'?1:0;
    const before=voyageStats.unlocks.length;
    recordExpertClear();recordExpertClear();
    check(voyageStats.unlocks.length===before+1 && expertLevel(arrow).level===1,'精通不重复 '+arrow);
    check(availableOutfits('trail',[]).includes(trail) && outfitWakes[trail],'拖尾可装备 '+arrow);
  }
  for(const room of medalRooms)markMastery('标准',room);
  discover('technique/标准');
  check(expertLevel('标准').level===6 && masteryLabel('标准').includes('穿星者'),'旧等级和新挑战合计六级');
  showMainMenu();showJournal();
  check($('#expert-log').querySelectorAll('.career-card').length===5 && $('#expert-log').textContent.includes('5 / 5'),'五箭进度');

  showMainMenu();
  discover('practice/'+medalRooms[0]);showPractice();
  const choose=id=>{practiceMode.value=id;practiceMode.onchange();};
  choose('standard');
  check(practiceStart.disabled,'未到齐四区不可发起');
  for(const room of medalRooms)discover('practice/'+room);
  showPractice();choose('standard');
  const lineup=selectedRush(),arrow=practiceArrow.value;
  const outside=()=>JSON.stringify([...testStorage].filter(([key])=>!key.startsWith(practicePrefix)));
  const original=outside();
  check(lineup.length===4 && !validRush([lineup[1],...lineup.slice(1)]) && !practiceStart.disabled,'每区选择一位已遭遇首领');
  practiceStart.click();
  const defeated=()=>{t=3;boss.hp=0;finish();};
  for(const [i,room] of lineup.entries()){
    check(phase==='play' && n===room && sparring.zone===i && !trialDraft,'进入连战 '+(i+1));
    if(!i){setHealth(2);m.hurt=4;}
    if(i===1)check(p.hp===4,'跨战保留体力并回复两点');
    if(i===2)check(p.hp===6,'跨战回复上限');
    defeated();
    if(i<3){const next=action('下一战');next.click();next.click();}
  }
  check(instruments.panel.textContent.includes('四区通关') && rushRecord('standard',arrow,lineup).includes('12.00'),'完整连战计总时');
  check(!rushRecord('timed',arrow,lineup).includes('12.00') && !rushRecord('standard',arrow,[medalRooms[1],...lineup.slice(1)]).includes('12.00'),'规则和路线分别记录');
  action('重新连战').click();check(n===lineup[0] && p.hp===6,'重试从第一场满血开始');
  showPause();action('结束连战').click();
  for(const [id,reason] of [['timed','本战超时'],['flawless','受到伤害'],['extreme','本战超时'],['extreme','受到伤害']]){
    choose(id);practiceStart.click();
    if(reason==='本战超时'){t=45;tick(simulationStep);}
    else{m.hurt=1;defeated();}
    check(phase==='end' && instruments.panel.textContent.includes(reason) && !action('下一战'),id+reason);
    action('选择挑战').click();
    check($('#practice-goals').textContent.includes('尚无通关成绩'),'失败不落榜 '+id);
  }
  check(!sparring && original===outside() && !practiceRecord(lineup[0]).includes('✓'),'连战不污染原档、残响、单场勋章与试玩');

  start(6);
  recordDefeatRun({part:'gun'},voyageStats);recordDefeatRun({pillar:true},voyageStats);
  check(!voyageStats.kills,'部件和机关不计击破');
  const target=es.find(e=>!e.part);target.hp=1;
  loseEnemyHealth(target,5);loseEnemyHealth(target,5);
  precisionReturn();precisionReturn();
  check(voyageStats.kills===1 && voyageStats.precise===1,'单个敌人和同次出箭只计一次');
  check(!validVoyageStats({...voyageStats,precise:-1}) && !validVoyageStats({...voyageStats,kills:2.5}),'拒绝损坏统计');
  start(5);
  Object.assign(voyageStats,{kills:25,precise:5});
  check(writeVoyage() && restoreVoyage(readVoyage()) && voyageStats.precise===5 && voyageStats.kills===25,'战斗统计可续档');
  t=2;setHealth(0);finish();
  const paid=readMeta(),lost=paid.journal[0];
  check(paid.career.kills===25 && paid.career.precise===5 && pendingCareer(paid).length===2,'战败保留两项里程碑');
  settleVoyageEchoes(50,false);
  check(readMeta().career.kills===25 && readMeta().echoes===paid.echoes,'结算重入不多计');
  showMainMenu();showJournal();
  const claim=$('#claim-career'),save=localStorage.setItem;
  localStorage.setItem=()=>{throw Error('quota');};
  try{claim.click();}finally{localStorage.setItem=save;}
  check(pendingCareer(readMeta()).length===2 && readMeta().echoes===paid.echoes && $('#career-log').textContent.includes('奖励保留'),'写失败不吞奖励');
  $('#claim-career').click();claim.click();
  const claimed=readMeta();
  check(!pendingCareer(claimed).length && claimed.echoes===paid.echoes+10 && !$('#claim-career'),'重复领取不增发');
  check(readCareer(undefined,[lost,lost]).kills===25 && readCareer({kills:-2,styles:[]},[lost]).precise===5,'旧档按航次去重迁移');
  check(pendingCareer({career:{kills:300,precise:75,styles:Object.keys(finaleCards)}}).length===9,'九个里程碑');
  check(!addCareer(emptyCareer(),{...lost,won:true,stats:{...lost.stats,finals:{fork:{count:1,damage:2}}}}).styles.length,'提前返航不计流派通关');

  start(4);
  m.finals={trace:{damage:0}};recordDutyClear();
  check(!badgeCount(),'零伤终极不发徽章');
  for(const id of Object.keys(finaleCards)){
    m.finals={[id]:{damage:2}};
    recordDutyClear();recordDutyClear();
    check(archiveFacts.has('style-badge/'+id) && voyageStats.unlocks.filter(label=>label.includes(finaleCards[id][0]+'徽章')).length===1,'独立且唯一的徽章 '+id);
  }
  showMainMenu();showJournal();
  check($('#style-log').querySelectorAll('canvas').length===7 && $('#style-log').textContent.includes('徽章 7 / 7'),'七枚像素徽章可回看');
  archiveFacts.delete('style-badge/fork');
  recoverJournalArchive([{...lost,stats:{...lost.stats,finals:{fork:{count:1,damage:2}}}}]);
  check(!archiveFacts.has('style-badge/fork'),'旧战报战败不推断徽章');
  recoverJournalArchive([{...lost,won:true,stats:{...lost.stats,finals:{fork:{count:1,damage:2}}}}]);
  check(badgeCount()===Object.keys(styleBadges).length,'旧胜利战报有伤害补发');
  renderStyleBadges($('#journal-archive'),{career:{styles:['relay']}});
  check($('#style-log').querySelectorAll('.gilded').length===1 && $('#style-log .gilded').textContent.includes('星印连锁'),'通关流派独立金边');

  start(7);
  const current=chart.boss;
  routeToBoss();
  function routeToBoss(){
    route=chartRoutes(chart).find(trail=>trail.at(-1)===current).slice(0,-1);
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();passDoor(findDoor(current));
  }
  const defeatedBy=n;
  m.hurt=6;t=13;setHealth(0);finish();
  const bossLoss=readMeta().career.byBoss[defeatedBy];
  check(bossLoss?.runs===1 && !bossLoss.wins && bossLoss.best===null,'首领战败只记交战');
  const row={room:defeatedBy,won:true,ms:3200,hurt:0};
  check(!validVoyageStats({...lost.stats,fights:2,bossResults:[row,row]}) &&
    !validVoyageStats({...lost.stats,bossResults:[{...row,ms:-1}]}),'拒绝重复星区和负用时');
  const entry={...lost,won:true,grade:'S',elapsed:120,stats:{...lost.stats,fights:15,hurt:0,longest:18,bossResults:[row]},
    trails:voyageOrder(lost.bossRulesVersion).map(i=>chartRoutes(generateChart(lost.seed,i,2,2,1,lost.silenceLevel,lost.bossRoster,lost.bossRulesVersion))[0])};
  check(!!recordCandidate(entry),'完整航图可计入最快');
  const faster={...entry,id:'faster',grade:'B',elapsed:95,stats:{...entry.stats,hurt:20,bossResults:[{...row,ms:3100,hurt:1}]}};
  let history=addCareer(addCareer(emptyCareer(),entry),faster);
  for(let i=0;i<13;i++)history=addCareer(history,{...lost,arrow:'重鸣',id:'later'+i});
  const saved=readCareer(JSON.parse(JSON.stringify(history)),[]);
  const stats=saved.byBoss[defeatedBy];
  check(saved.longest===18 && saved.byArrow['标准'].best===95 && saved.byArrow['重鸣'].runs===13,'超出战报保留窗口且最快不看评级');
  check(stats.clean===1 && stats.wins===2 && stats.best===3100,'首领无伤与最快分别统计');
  const legacy=readCareer(undefined,[entry,entry,lost]);
  check(legacy.byArrow['标准'].runs===1 && legacy.longest===18,'迁移按航次标识去重');
  const corrupt=readCareer({...saved,byArrow:{'标准':{runs:-1}}},[]);
  check(!corrupt.byArrow['标准'] && corrupt.byBoss[defeatedBy].best===3100,'局部损坏不吞其他记录');
  showMainMenu();showJournal();renderLifetime($('#journal-archive'),saved);
  const tables=$('#lifetime-log').querySelectorAll('tbody');
  check(tables[0].rows.length===5 && tables[1].rows.length===13 && tables[0].textContent.includes('86.7%'),'五箭使用率和十三位首领战绩');

  newRun(18);instruments['wardrobe-open'].click();
  const balance=meta.echoes,combat=[...owned].join()+' '+health+' '+rng;
  check(phase==='wardrobe' && instruments.panel.querySelectorAll('.livery-choice').length===3,'衣柜提供三类独立新外观');
  const initial=localStorage.getItem(outfitKey);
  for(const [key,name] of Object.entries(liveryLabels)){
    const options=liveryChoices(key,meta);
    check(options.length>=3,key+' 包含进度奖励');
    for(const [choice] of options.slice(1)){
      action(name).click();
      check(livery[key]===choice && readLivery()[key]===choice,'保存 '+choice);
    }
  }
  check(document.body.dataset.theme==='落日港' && !liveryChoices('theme',meta).some(row=>row[0]==='紫夜航线'),'主题即刻应用，未通关不开放紫夜');
  check(liveryChoices('theme',{career:{styles:['fork']}}).some(row=>row[0]==='紫夜航线'),'流派通关开放紫夜');
  check(localStorage.getItem(outfitKey)===initial && meta.echoes===balance && combat===[...owned].join()+' '+health+' '+rng,'外观不消耗余额、不改变战斗及原套装');
  const selected=localStorage.getItem(liveryKey);
  localStorage.setItem(liveryKey,JSON.stringify({pilot:'未知',burst:12,theme:'紫夜航线'}));
  check(Object.keys(liveryLabels).every(key=>readLivery()[key]===liveryOptions[key][0][0]),'无效和未解锁外观回退');
  localStorage.setItem(liveryKey,selected);
  action('主箭拖尾').click();
  for(let i=0;i<24 && outfit.trail!=='金羽';i++)action('主箭拖尾').click();
  check(readOutfit().trail==='金羽','精通拖尾可轮换与重载');
  action('返回中转舱').click();passDoor(hallDoors[0]);
  const lines=pixelLine,rings=dial,originalEffects=preferences.effects;
  let strokes=0;
  try{
    pixelLine=dial=()=>strokes++;
    for(const [name] of liveryOptions.burst.slice(1)){
      livery.burst=name;strokes=0;
      drawLiveryBurst({x:4,y:4,heading:1},.4);
      check(strokes>0,'绘制击破 '+name);
    }
    arrowBursts.length=0;preferences.effects=0;strokes=0;
    arrowImpact(es[0],'shatter');drawArrowImpacts(t+.01);
    check(strokes===0,'关闭特效不渲染新击破');
  }finally{pixelLine=lines;dial=rings;preferences.effects=originalEffects;applyLivery(readLivery());}
  return checks.length+' 项通过 · '+checks.join('、');
}
// Follow the moving boss and recall at the first contact. Straight arrows
// cannot chain from another target when the two ships separate.
function flyCloseSilent(){
  for(let step=0;step*simulationStep<90 && phase==='play';step++){
    const x=boss.x+Math.sin(step/310)*1.3,y=boss.y+1.2;
    input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
    if(arrowsHome())input(' ',true);
    if(volleyState()==='wait' || (volleyState()==='out' && (a.hops??0)>=1))input(' ',false);
    tick(simulationStep);
  }
}
// Only use movement, cast and recall inputs. Exercise each arrow against
// every boss, taking the actual next-fight action and carrying health over.
function runRushTrials(){
  const rows=[];
  for(const room of medalRooms)discover('practice/'+room);
  for(let rotation=0;rotation<3;rotation++){
    const rooms=sectorPlans.map((_,zone)=>medalRooms[3*zone+rotation]);
    for(const arrow of Object.keys(arrowTypes)){
      showPractice();practiceMode.value='timed';practiceArrow.value=arrow;
      [...rushRoute.querySelectorAll('select')].forEach((s,i)=>s.value=rooms[i]);
      updatePractice();practiceStart.click();
      const times=[];
      for(const [index,room] of rooms.entries()){
        if(n!==room || phase!=='play')throw Error('连战房间错位 '+room);
        if(bossRulesVersion>=14 && interactivePatterns[boss.type])flyInteractiveTrial();
        else if(boss.type===tideBoss)flyTideTrial('遇线');
        else if(n===regentRoom)flyMirrorBattle();
        else if(n===3 || n===carrierRoom)flyPerimeterTrial();
        else if(rotation && arrow==='静默' && (index===0 || index===3))flyCloseSilent();
        else flyDockBattle();
        if(phase!=='end' || p.hp<=0 || boss.hp>0 || sparring.rush.results.length!==index+1)
          throw Error(arrow+'箭 · '+bossTitle(room)+' 未完成 · '+t.toFixed(2)+' 秒 · 受击 '+m.hurt);
        times.push(t.toFixed(2));
        if(index<3)instruments.panel.querySelector('button').click();
      }
      if(!rushRecord('timed',arrow,rooms).includes('最佳'))throw Error('连战未保存成绩');
      rows.push(arrow+'箭 · 路线 '+(rotation+1)+' · '+times.join(' / ')+' 秒');
    }
  }
  return '限时连战 '+rows.length+' 趟 · '+(rows.length*4)+' 场通过\n'+rows.join('\n');
}

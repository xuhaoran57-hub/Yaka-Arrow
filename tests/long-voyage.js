// Use real generated nodes and the normal save decoder, including after the original last wave.
function runLongVoyageChecks(){
  let checks=0,where='',played=0,cleared=0;
  const rooms=new Map(),missions=new Map(),bosses=new Map(),elite=new Map();
  function check(ok,message){
    if(!ok)throw Error(where+' · '+message+' / '+[n,phase,wave,t].join('/'));
    checks++;
  }
  const copy=x=>JSON.parse(JSON.stringify(x));
  const save=()=>{
    draw();
    check(writeVoyage(),'写入存档');
    const slot=readVoyage();
    check(slot.state==='ready','读档 '+slot.state);
    const state=()=>JSON.stringify([t,wave,waveReserve,m.sortie,es.map(e=>[e.hp,e.circuit,e.region,e.power])]);
    const before=state();
    check(restoreVoyage(slot) && state()===before,'续战保留波次、供电关系与预警');
    return JSON.parse(slot.raw);
  };
  const board=({key,id,zone},cards=[],arrow='标准')=>boardTimingTrial(key,id,cards,25,zone,arrow);
  function step(count){
    for(let i=0;i<count && phase==='play';i++)tick(simulationStep);
  }
  check(voyageOrder(25).join()==='0,1,4,2,3' && voyageOrder(24).join()==='0,1,2,3','航图版本');
  for(let level=0;level<=silenceRules.length;level++){
    const key=guidedFallback(level);
    check(key!==null && outerSpecial(key,level,rareStops),'保底特殊门 '+level);
  }
  for(let i=0;i<256;i++){
    const key=Math.imul(i,0x9e3779b1)>>>0,roster=drawBossRoster(key);
    const level=i%4===1?20:0;
    for(const zone of longRoute){
      where='种子 '+key+' / '+zone;
      const map=generateChart(key,zone,2,2,1,level,roster,25);
      check(!chartProblems(map).length,'航图 '+chartProblems(map));
      const lengths=[...new Set(chartRoutes(map).map(r=>r.length))].sort().join();
      check(lengths===(zone===3?'2,3':'8') && map.offset===8*longRoute.indexOf(zone),'航迹长度');
      if(!zone)check(generateChart(key,0,2,2,1,level,roster,24).steps===7,'旧外环不变');
      for(const node of map.nodes){
        if(level || !combatKinds.has(node.type))continue;
        const sample={key,id:node.id,zone},mission=sortieMission(key,zone,node);
        const count=sortieWaves(node.room,node.formation,node);
        check(count>0 && count<=4 && count>=roomWaves(node.room,node.formation).length,'保留开场与原波次');
        if(node.type==='boss')bosses.set(node.room,sample);
        else if(node.type==='elite')elite.set(zone,sample);
        else if(node.type==='battle' && zone===relaySector)rooms.set(node.room,sample);
        if(!missions.has(mission) && node.type==='battle' && node.layer>2 && !node.scrambled)missions.set(mission,sample);
        if(node.type==='battle' && !['生存战','歼灭战'].includes(mission)){
          const group=sortieGroup(key,zone,node,node.room,node.formation,count);
          check(group.opening.length>=4,'末波有足够目标');
        }
      }
    }
  }
  check(missions.size===7 && rooms.size===6 && bosses.size===13 && elite.size===5,'所有任务、各区精英、中继站与轮换首领');
  where='前台钟与帧间输入';
  for(const fps of [15,20,30,60,120,144])for(const source of ['keyboard',88]){
    newRun(3);passDoor(hallDoors[0]);
    const zero=prev;
    for(let i=0;i<fps*2;i++){
      if(i%Math.floor(fps/2)===0)controlInput(' ',i%(2*Math.floor(fps/2))===0,source,zero+(i+.5)*1000/fps);
      if(i===3)input('e',true,zero+(i+.75)*1000/fps);
      frame(zero+(i+1)*1000/fps);
    }
    check(Math.abs(voyageStats.activeSeconds-2)<1e-8,'按下、松开与换位不吞计时 '+fps+' / '+source);
  }
  const clock=()=>voyageStats.activeSeconds;
  const timed=(ms,label)=>{
    const before=clock();frame(prev+ms);
    check(Math.abs(clock()-before-ms/1000)<1e-8,label);
  };
  timed(800,'前台用时独立于模拟追帧上限');
  const beforeHidden=clock();
  const hidden=Object.getOwnPropertyDescriptor(document,'hidden');
  try{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    frame(prev+9000);
  }finally{
    if(hidden)Object.defineProperty(document,'hidden',hidden);else delete document.hidden;
  }
  resetForegroundClock(prev);
  check(clock()===beforeHidden,'后台不计时');
  timed(40,'切回前台继续计时');
  save();timed(100,'战斗续档不补离线时间');
  for(const e of es)e.hp=0;
  finish();frame(prev+500);
  check(phase==='end' && pendingReward,'可用的奖励面板');
  timed(1250,'选牌算前台时间');
  check(writeVoyage() && restoreVoyage(readVoyage()),'选牌时续档');
  timed(400,'选牌读档保留计时');
  afterReward();timed(600,'选门算前台时间');
  where='规则 25 原有护盾与计时';
  newRun(3,undefined,0,true,25);frame(prev+100);check(!voyageStats.activeSeconds,'出航前不计时');
  passDoor(hallDoors[0]);frame(prev+100);
  const duration=voyageStats.activeSeconds;
  instruments.pause.click();frame(prev+200);check(duration>0 && duration===voyageStats.activeSeconds,'仅前台操控计时');
  instruments.pause.click();
  const hp=p.hp;
  hurt(es[0]);inv=0;hurt(es[0]);
  check(p.hp===hp && !m.hurt && !m.sortie.plate && m.sortie.blocks===2,'护盾抵挡保留无伤');
  for(let i=0;i<3;i++){chargePlate();chargePlate();if(i<2){check(!m.sortie.plate,'防止瞬时充满');t+=.85;}}
  check(m.sortie.plate===1 && !m.sortie.charge,'间隔命中回充');
  const invalid=save();invalid.battle.metrics.sortie.plate=3;
  check(!validVoyage(invalid),'拒绝多余护盾');
  check(fightLimit()===90 && fightLimit(false)===100,'限时门与挑战时限');
  const clear=()=>{
    for(const e of [...es])if(!e.relayPost && e.hp>0){e.hp=0;regionalDamage(e);breakCoreLink(e);}
    step(1);
    for(let i=0;i<260 && phase==='play' && es.some(e=>e.region?.blast!==undefined);i++)step(1);
  };
  where='规则 26 传说护盾';
  const shieldId=moduleEffects.shield,shield=moduleCatalog[shieldId];
  check(currentBossRules>=26 && shield.quality==='legendary' && shield.kind==='utility','通用传说护盾');
  check(!voyagePool().includes(shield) && !eligible(shieldId),'旧航次和旧牌池不混入新模块');
  for(const arrow of Object.keys(arrowTypes)){
    const pool=sectorCards(0,[],arrow);
    check(pool.includes(shield) && canTakeModule(shield,[],arrow) &&
      !canTakeModule(shield,[shieldId],arrow,true),'各箭型通用且不可叠加 '+arrow);
    check(drawModules(pool,[],'challenge',()=>0,{screens:1},null,arrow).includes(shieldId),'传说奖励可取得 '+arrow);
  }
  const modern=({key,id,zone},modules=[])=>boardTimingTrial(key,id,modules,26,zone);
  newRun(3);passDoor(hallDoors[0]);
  check(!plateEnabled() && !m.sortie.plate && !m.sortie.charge,'新开航次无初始盾');
  rewardHistory.evolutions=['armor'];
  const fire=offset=>({x:p.x+offset,y:p.y,speed:0,angle:0});
  shots=[fire(0),fire(2),fire(4)];step(1);
  check(m.hurt===1 && shots.length===1 && !m.sortie.plate,'首次实际受伤清除三格内敌弹');
  t+=1;shots=[fire(0),fire(2)];step(1);
  check(m.hurt===2 && shots.length===1,'保险回路每战只触发一次');
  modern(elite.get(0),[shieldId]);
  shots=[fire(0),fire(0)];step(1);
  check(m.sortie.blocks===1 && m.hurt===1 && !m.sortie.plate,'同帧两发敌弹只挡第一发');
  const target=es.find(e=>e.hp>0 && !e.ward && !e.relayPost);
  loseEnemyHealth(target,1,'out');
  check(m.sortie.charge===1,'有效命中充能一次');
  t+=.75;a.catchRemaining=perfectCatchWindow;pressCast();
  check(m.sortie.charge===2,'完美接箭与命中共用充能进度');
  modern(elite.get(2));
  check(!m.sortie.plate && !plateEnabled() && !instruments.crystals.textContent.includes('护盾'),'未装备不发盾');
  hurt(es[0]);
  check(m.hurt===1 && !m.sortie.plate,'未装备直接受伤，保险回路不补盾');
  for(let i=0;i<12;i++){t+=.81;chargePlate();}
  check(!m.sortie.charge && m.sortie.chargeAt===undefined,'未装备不积累充能');
  const phantom=save();phantom.battle.metrics.sortie.plate=1;
  check(!validVoyage(phantom),'无模块不得存盾');
  for(const zone of longRoute){
    modern(elite.get(zone),[shieldId]);
    const hp=p.hp;
    check(m.sortie.plate===1 && plateHits(zone)===10 && !m.sortie.charge,'每区开战一层');
    hurt(es[0]);
    check(!m.sortie.plate && !m.hurt && m.sortie.blocks===1 && hp===p.hp && inv<=t &&
      fieldDeals.flawless.passed() && rewardHistory.activated.includes(shieldId),'仅挡一次，保留无伤，无附加无敌');
    hurt(es[0]);
    check(m.hurt===1 && p.hp===hp-1 && !fieldDeals.flawless.passed() && !m.sortie.plate,'同一时刻第二次命中会扣血');
    for(let i=0;i<9;i++){t+=.73;chargePlate();chargePlate();}
    check(m.sortie.charge===9 && !m.sortie.plate,'限速且九次不足以回充');
    if(zone===2){
      const raw=save();
      raw.battle.metrics.sortie.charge=10;check(!validVoyage(raw),'拒绝 10 点未结算充能');
      raw.battle.metrics.sortie.charge=0;raw.battle.metrics.sortie.plate=2;
      check(!validVoyage(raw),'拒绝两层护盾');
      for(let i=0;wave===1 && i<4;i++)clear();
      check(wave===2 && m.sortie.charge===9 && !m.sortie.plate,'内核换波仅保留充能进度');
    }
    t+=.73;chargePlate();
    check(m.sortie.plate===1 && !m.sortie.charge,'第十次回充一层');
    t+=.73;chargePlate();
    check(m.sortie.plate===1 && !m.sortie.charge,'满盾不储备充能');
    if(zone===2)save();
  }
  modern(elite.get(1),[shieldId]);hurt(es[0]);
  for(let i=0;wave===1 && i<4;i++)clear();
  check(wave===2 && !m.sortie.plate,'船坞第二波不补盾');
  for(const type of [rebuilder,feeder,beaconType,hiveType,0]){
    t+=.85;sortieHit({type,hp:0,elite:type===0});
  }
  check(!m.sortie.plate && m.sortie.charge===5,'击破设施和精英只计正常充能');
  modern(bosses.get(relayBossRoom),[shieldId]);
  hurt({fireLock:{at:1}},'定点反击');
  check(m.hurt===1 && m.sortie.plate===1 && !m.sortie.blocks,'首领定点反击仍穿盾');
  t+=1;hurt(es[0]);chargePlate();t+=.75;chargePlate();
  check(m.sortie.charge===1,'首领战充能保持 0.8 秒间隔');
  boss.hp=boss.maxHp*.6;advanceBossStage();
  check(m.sortie.stage===2 && !m.sortie.plate && m.sortie.charge===1,'转阶段不回盾');
  for(const [mission,sample] of missions){
    where=mission;board(sample);
    const goal=$('#battle-goal'),progress=$('#goal-progress'),action=$('#goal-action');
    check(!goal.hidden && goal.dataset.highlight==='true' && navigationHint.textContent.startsWith('胜利条件') &&
      action.textContent && progress.textContent,'开战时突出胜利条件');
    check(m.sortie.mission===mission && exitSpec(currentNode(),false).status.includes(mission) &&
      encounterHint().includes(missionTips[mission]),'门牌和实战任务一致');
    const count=sortieWaves(n,encounter.formation,currentNode());
    for(let i=0;i<12 && wave<count;i++)clear();
    check(wave===count && phase==='play','能进入末波');
    const bad=save();bad.battle.metrics.sortie.targets.push(999);
    check(!validVoyage(bad),'拒绝无效目标');
    const s=m.sortie;
    const hints=preferences.hints;preferences.hints=false;draw();
    check(!goal.hidden && progress.textContent,'关掉提示仍显示任务进度');
    preferences.hints=hints;
    if(['突破战','拆解战','追猎战'].includes(mission)){
      check(s.targets.length===(mission==='拆解战'?2:1),'有效目标数');
      check(progress.textContent===(mission==='拆解战'?'0/2':'100%'),'末波显示任务目标');
      const type=({突破战:4,追猎战:3,拆解战:feeder})[mission];
      for(const i of s.targets){
        check(es[i].type===type,'目标种类');
        if(mission!=='拆解战'){
          es[i].hp=es[i].maxHp/2;draw();
          check(progress.textContent==='50%','进度跟随金环目标体力');
        }
        loseEnemyHealth(es[i],10000,'return');
        if(mission==='拆解战' && i===s.targets[0]){
          draw();check(progress.textContent==='1/2' && !sortieObjectiveDone(),'拆除第一座塔不结算');
        }
      }
      check(es.some(e=>e.hp>0) && sortieObjectiveDone(),'无需清理杂兵');
      step(1);
    }else{
      if(mission==='悬赏战'){
        check(action.textContent.includes('清场') && action.textContent.includes('悬赏 8 秒'),'悬赏倒计时属于可选奖励');
        loseEnemyHealth(es[s.targets[0]],10000,'return');
        draw();check(s.bonus===2 && !sortieObjectiveDone() && action.textContent.includes('清场 · 悬赏已得'),'悬赏需要清场');
      }
      if(s.deadline && mission!=='悬赏战'){
        check(!sortieObjectiveDone(),'开始时未超时');
        t=s.deadline;check(sortieObjectiveDone(),'到时完成');t=s.started;
      }
      for(let i=0;i<4 && phase==='play';i++)clear();
    }
    check(phase==='end' && health>0,'目标或提前清场结算');
    const result=voyageStats.battleResults.at(-1);
    const targeted=['突破战','拆解战','追猎战'].includes(mission);
    const expected=targeted?missionResults[mission]:mission==='防守战'?'防守提前完成':'敌军全灭';
    check(result.mission===mission && result.reason===expected &&
      result.remaining===remainingEnemies() && (targeted?result.remaining>0:result.remaining===0),'过关原因及实际存活数');
    const label=outcomeText(result);
    check(readableReport(logs).includes(label) && (pendingReward.note??pendingReward.text).includes(label),'逐舱战报和奖励一致');
    const invalid=copy(voyageStats);invalid.battleResults[0].remaining=-1;
    check(!validVoyageStats(invalid),'拒绝负数存活记录');
    delete invalid.battleResults;
    check(validVoyageStats(invalid),'接受无逐舱结果的旧战报');
    check(writeVoyage() && restoreVoyage(readVoyage()) && instruments.panel.textContent.includes(label) &&
      $('#battle-goal').hidden && voyageStats.battleResults.length===1,'待领奖存档保留结果，隐藏实时目标');
    if(mission==='生存战' || mission==='防守战'){
      board(sample);
      for(let i=0;i<12 && wave<count;i++)clear();
      t=m.sortie.deadline-.4;draw();
      check(progress.textContent==='剩 1 秒' && goal.dataset.highlight==='false','末波倒计时常驻');
      t=m.sortie.deadline;step(1);
      const timed=voyageStats.battleResults.at(-1);
      check(timed.reason===missionResults[mission] && timed.remaining>0 && timed.remaining===remainingEnemies(),
        '倒计时结束允许留敌并显示实际原因');
    }
  }
  board(missions.get('悬赏战'));
  for(let i=0;i<12 && !m.sortie.deadline;i++)clear();
  t=m.sortie.deadline+.01;step(1);draw();
  check(phase==='play' && !sortieObjectiveDone() && $('#goal-action').textContent==='清场 · 悬赏结束',
    '错过奖励时限不等于过关');
  board([...bosses.values()][0]);draw();
  check($('#goal-action').textContent==='击破首领' && $('#goal-progress').textContent==='100%','首领目标和体力');
  spawn(1,5,4,0,true);boss.hp=0;step(1);
  const victory=voyageStats.battleResults.at(-1);
  check(victory.reason==='首领击破' && victory.remaining>0 &&
    (pendingReward.note??pendingReward.text).includes('剩余敌人 '+victory.remaining),'首领战结算说明存活援军');
  board(missions.get('歼灭战'));
  const enemies=remainingEnemies();
  for(const prop of ['part','prism','pillar','relayPost'])es.push({hp:1,[prop]:true});
  check(remainingEnemies()===enemies,'场景装置和首领部件不算剩余敌人');
  p.hp=0;finish();finish();
  check(voyageStats.battleResults.length===1 && voyageStats.battleResults[0].reason==='战败' &&
    voyageStats.battleResults[0].remaining===enemies,'战败只结算一次并保留剩余敌人数');
  for(const [zone,sample] of elite){
    where=planFor(zone).name+'精英';board(sample);
    const leader=es[m.sortie.leader];check(leader?.elite,'精英身份');
    leader.hp=Math.floor(leader.maxHp*.7);step(1);
    check(m.sortie.stage===2 && es.filter(e=>e.escort).length===1,'一次增援');save();
    es[m.sortie.leader].hp=1;step(230);
    check(m.sortie.stage===3 && m.sortie.warning && es.filter(e=>e.escort).length===1,'低血量加速和预告');
    save();
  }
  where='内核接触与护盾';
  board(elite.get(2));
  const prior=es,hints=preferences.hints,initial=p.hp;
  const flank=dx=>({type:1,hp:10,spawn:0,x:p.x+dx,y:p.y});
  es=[flank(-2),flank(2)];
  preferences.hints=true;
  check(es.every(warnBodyContact) && !innerContactHint(),'提前亮出碰撞边界，有盾不提示夹击');
  check(innerEscapeDirection(es,1)===-1,'靠下边界时向上绕开右侧追兵');
  check(!innerEscapeDirection([...es,{...flank(1),y:p.y-1}],1),'上方被堵时不指向追兵或边界');
  const pressure=m.sortie.pressure[0];
  hurt(es[0]);hurt(es[1]);inv=0;hurt(es[1]);inv=0;
  check(pressure.hp===initial && pressure.blocks===2 && !pressure.contacts && innerContactHint().includes('夹击'),
    '抵挡与无敌不统计接触扣血，无盾夹击提示');
  preferences.hints=false;
  check(!innerContactHint() && warnBodyContact(es[0]),'关闭文字仍能看见碰撞边界');
  preferences.hints=hints;
  hurt(es[0]);hurt(es[1]);
  check(pressure.contacts===1 && pressure.damage===1 && pressure.restored===1 && p.hp===initial-1,
    '保险回路恢复只计一次');
  es=prior;
  const snapshot=save();
  snapshot.battle.metrics.sortie.pressure[0].damage=3;
  check(!validVoyage(snapshot),'拒绝超额接触扣血');
  delete snapshot.battle.metrics.sortie.pressure;
  check(validVoyage(snapshot),'旧战斗缺失明细也能续档');
  for(const [room,sample] of bosses){
    where=bossTitle(room);board(sample,mixedTimingBuild);
    const count=stageCuts[sector].length+1;
    check(boss.maxHp===sortieBossHP(room) && m.sortie.stage===1,'首领入场');
    save();
    const original=tick,seen=new Set([1]);
    tick=dt=>{
      original(dt);
      if(phase!=='play' || seen.has(m.sortie.stage))return;
      seen.add(m.sortie.stage);
      if(room===relayBossRoom)check(bossHint(room,m.sortie.stage)===phaseNotes[relaySector][m.sortie.stage-1],'环流调度官阶段提示');
      const data=copy(captureVoyage());
      check(validVoyage(data),'换阶段可存 '+m.sortie.stage);
      data.battle.metrics.sortie.stage=99;
      check(!validVoyage(data),'阶段校验');
    };
    try{flySteadyBoss();}finally{tick=original;}
    check(phase==='end' && (health<=0 || seen.size===count),'完整换阶段或战败，无滞留 '+[seen.size,count,boss.hp]);
  }
  for(const arrow of Object.keys(arrowTypes))for(const [room,sample] of rooms){
    where=arrow+'箭 · '+names[room];
    const modules=mixedTimingBuild.filter(id=>arrow!=='静默' || !needsJumpTarget.has(id));
    board(sample,modules,arrow);
    let saved=0;
    for(let i=0;i<240*210 && phase==='play';i++){
      const x=rigX(Math.floor(i/650)%2?3.3:12.7);
      input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>8.18);input('s',p.y<8.02);
      if(arrowsHome())input(' ',true);
      else if(['held','wait'].includes(volleyState()) || a.hops>=4)input(' ',false);
      tick(simulationStep);
      if(phase==='play' && wave>saved && t>=m.sortie.started+2.25){
        check(validVoyage(copy(captureVoyage())),'飞行中可存档');
        if(arrow==='标准')save();
        saved=wave;
      }
    }
    check(phase==='end','无卡死');played++;
    if(health>0)cleared++;
  }
  where='进化';
  board(bosses.get(relayBossRoom));
  boss.hp=0;finish();
  check(writeVoyage() && restoreVoyage(readVoyage()) && !pendingReward.tuned,'领取进化前续档');
  const options=evolutionOptions();
  const pick=instruments.panel.querySelector('.panel-actions button');
  check(pick && options.length>1 && pick.textContent.includes(evolutions[options[0]][0]),'提供不同进化');
  pick.click();pick.onclick();
  check(pendingReward.tuned && rewardHistory.evolutions.length===2,'防止重复领取');
  check(writeVoyage() && restoreVoyage(readVoyage()) && pendingReward.tuned && !evolutionOptions().includes(options[0]),'进化后续档');
  const clone=copy(captureVoyage());
  clone.rewardHistory.evolutions.pop();check(!validVoyage(clone),'奖励和已领取标记必须一致');
  owned=[0,3];rewardHistory.evolutions=['focus','jump'];rewardHistory.refit=undefined;
  check(!retuneTargets(0).length && !retuneTargets(3).length,'重调保留进化前置模块');
  where='融合';
  const relay=rooms.get(relayRoom);
  board(relay,[12,13,14,15]);crystals=12;
  route=chartRoutes(chart)[0].slice(0,-2);nodeId=route.at(-1);openExits();
  passDoor(findDoor(chart.prep));
  const action=[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith('融合'));
  check(action && !action.disabled,'融合可用');action.click();action.click();
  check(owned.join()==='14,15' && crystals===6 && rewardHistory.fusion==='boost' && !fusionOptions().length,'融合仅限一次');
  check(writeVoyage() && restoreVoyage(readVoyage()) && pendingReward.kind==='prep' && rewardHistory.fusion==='boost','融合读档保留免费整备');
  return checks+' 项通过 · 256 个种子、两条终局路线、七种任务、五区精英、十三位首领 · 中继站五箭实战通过 '+cleared+'/'+played+' · 护盾、计时、进化、融合及续档';
}

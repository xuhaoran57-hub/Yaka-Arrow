// Run with regression.html?trial=random&fx. Use the real simulation, overlay and save format.
function runBattleFxChecks(){
  const heard=[],effect=sound.effect;
  sound.effect=(id,detail)=>{heard.push(id==='relic'?detail.id:id);return true;};
  try{return checkBattlePresentation(heard);}finally{sound.effect=effect;}
}
function checkBattlePresentation(heard){
  let count=0;
  function check(ok,message){
    if(!ok)throw Error(message+' · '+[seed,sector,n,phase,t].join('/'));
    count++;
  }
  function stepTo(time){
    for(let i=0;i<4000 && phase==='play' && t<time;i++)tick(simulationStep);
    check(t>=time,'模拟推进到 '+time);
  }
  function findBurst(kind){return battleVfx.bursts.find(f=>f.kind===kind);}
  const cards=[0,3,22,25,26,32,33];
  const snap=()=>JSON.stringify([t,rng,p,m,es,shots,voyageStats.uses]);
  preferences.effects=2;preferences.skipSeen=false;
  const roster=new Map();
  for(let key=0;key<100;key++)drawBossRoster(key).forEach((room,zone)=>roster.set(room,{key,zone}));
  roster.set(relayBossRoom,{key:3,zone:relaySector});
  check(roster.size===13,'首领名单');
  for(const [room,{key,zone}] of roster){
    boardTimingTrial(key,null,cards,29,zone);
    check(n===room && interlude?.mode==='opening','首领登场 '+room);
    heard.length=0;
    const before=snap();
    for(let i=0;i<5;i++){advanceScene(prev+230);draw();}
    check(interlude.age>1 && before===snap(),'登场时世界冻结');
    check(heard.join()==='rail','入场机械声只响一次');
    showPause();const age=interlude.age;advanceScene(prev+180);check(interlude.age===age,'暂停不消耗演出');
    activateScene();
    for(let i=0;i<4;i++){advanceScene(prev+240);draw();}
    check(heard.join()==='rail,arrive','暂停与恢复不重播，落地才有重击');
    interludeSkip.click();check(!interlude && t===0 && openingPresented,'略过登场');
    stepTo(.92);
    heard.length=0;
    check(writeVoyage() && restoreVoyage(readVoyage()) && !interlude && !battleVfx.bursts.length,'读档无旧过场或残片');
    check(!heard.length,'续战不重放登场和战斗声音');
    startBossStage(2);
    check(bossTransitionAt===t,'航程阶段变化也有演出');
    check(heard.at(-1)==='phase','阶段切换同步变形声');
    draw();stepTo(1.23);draw();
  }
  const {key}=roster.get(29);
  function boardCrane(){
    boardTimingTrial(key,null,cards,29,1);
    if(interlude)skipInterlude();
    stepTo(boss.rig.start+1.55);
  }
  for(const onSeat of [false,true]){
    boardCrane();
    const s=boss.rig,hook=rigPart('hook');
    heard.length=0;
    hook.x=craneSeat(boss,s)+(onSeat?0:2);
    cutCrane(boss,s,hook,t-s.start);
    check(s.drop.cut && findBurst('cable'),'断索');draw();
    stepTo(s.drop.at+craneFall);
    check(findBurst('slam')?.success===onSeat && !!s.suppressed===onSeat,'落点与压制');
    draw();stepTo(s.start+4.76);draw();
    stepTo(s.start+4.89);
    check(!!findBurst('jet')!==onSeat,'扇射与取消');draw();
    check(heard.filter(k=>['cable','slam','charge','jet'].includes(k)).join()===
      (onSeat?'cable,slam':'cable,slam,charge,jet'),'压住支座取消蓄力和炮声');
  }
  preferences.skipSeen=true;
  boardTimingTrial(key,null,cards,29,1);
  check(!interlude && skipOpening(),'略过已见');
  preferences.skipSeen=false;
  boardTimingTrial(key,null,cards,29,1);
  heard.length=0;
  skipInterlude();draw();
  check(!heard.length,'略过登场不补播');
  boardTimingTrial(key,null,cards,29,1);
  for(let i=0;i<12 && interlude;i++)advanceScene(prev+250);
  check(!interlude && t===0,'自然结束首领登场');
  function board(ids=[],modules=cards,at=1){
    newRun(3,undefined,0,true,29);owned=modules.slice();
    for(const id of ids)check(equipRelic(id),'装配 '+id);
    enterNode(chart.start);
    stepTo(at);
  }
  function chains(level){
    preferences.effects=level;
    board();
    const origin=spawn(0,8,4.7,0,true);
    for(const e of [origin,spawn(1,6,4.2,0,true),spawn(1,9.5,5.2,0,true)])e.hp=e.maxHp=48;
    markEnemy(origin,true);
    heard.length=0;
    detonateMark(origin,false);splitArrow(origin);
    check(['ice','split','duet'].every(findBurst),'跃标、雪崩与超频同时保留');
    const before=snap(),emitted=heard.length;draw();draw();
    check(heard.length===emitted && heard.includes('split') && heard.includes('duet') && !heard.includes('snow'),'模块声不随重绘重复');
    check(snap()===before,'绘制不改变战斗或消耗随机数');
    stepTo(1.22);draw();
    check(heard.includes('snow'),'雪崩在伤害结算时发声');
    check(!findBurst('ice') && !es.some(e=>e.avalancheAt),'延迟伤害已结算');
    return snap();
  }
  const basic=chains(0);
  check(chains(1)===basic && chains(2)===basic,'三档数据一致');
  board(['ember','sand','hive','gravity','memory']);
  const bee=spawn(blastBee,4,4,0,true);prepareRegionalWave([bee]);
  heard.length=0;
  loseEnemyHealth(bee,500,'return');
  const when=bee.region.blast;
  check(when===t+1 && !findBurst('blast') && findBurst('relic')?.x===bee.x,'蜂先预警，引力位于击破点');
  stepTo(when-.2);draw();check(!findBurst('blast'),'不提前爆炸');
  check(heard.includes('armed') && !heard.includes('blast'),'蜂倒计时和爆炸分离');
  stepTo(when);draw();check(findBurst('blast')?.radius===blastBeeRadius,'真实爆炸与预警半径一致');
  p.hp=1;inv=0;hurt(null,'弹幕',craneBoss,false,{angle:.53});
  check(!interlude && p.hp===2 && relicKit().spent && !battleVfx.fatal,'不灭余响优先于失败');
  check(heard.includes('blast') && heard.includes('ember') && !heard.includes('loss'),'真爆炸与复活，失败声未响');
  for(let i=0;i<300;i++)cueBurst('scrap',bee,.2);
  check(battleVfx.bursts.length<=44 && battleVfx.bursts.some(b=>b.id==='ember'),'预算保护复活');
  draw();inv=0;p.hp=1;hurt(null,'弹幕',craneBoss,false,{angle:.53});finish();
  check(interlude?.mode==='loss' && battleVfx.fatal.angle===.53 && m.fatalHit.includes('落锤吊机'),'真实致命一击');
  const fights=voyageStats.fights;
  for(let i=0;i<6;i++){advanceScene(prev+230);draw();}
  interludeSkip.click();finish();
  check(heard.filter(k=>['loss','offline'].includes(k)).join()==='loss,offline','真正战败才断电');
  check(!interlude && phase==='end' && fights===voyageStats.fights,'跳过不重复结算');
  board(['mirror','prism','blade','echo','track'],[moduleEffects.shield],.12);
  check(findBurst('shield') && blockSortieHit() && findBurst('block'),'护盾成形和破盾');
  heard.length=0;
  for(const id of relicKit().slots)relicTrigger(id,es[0]);
  check(heard.join()===relicKit().slots.join(),'每件遗物生效一次，图形与计数不重复发声');
  draw();
  check(!battleVfx.fatal && !findBurst('blast'),'换舱清理');
  board([],[]);
  for(const e of es)e.hp=0;
  const last=spawn(blastBee,3,3,0,true);
  prepareRegionalWave([last]);loseEnemyHealth(last,500,'return');
  stepTo(last.region.blast-.02);check(phase==='play','最后一只爆裂蜂不能跳过危险期');
  stepTo(last.region.blast);
  check(phase==='end' && clearTimeLeft>0 && pendingReward && findBurst('blast'),'爆炸完成后再展示奖励');
  const delay=interlude.duration;
  check(interlude.mode==='clear' && delay>=.4 && delay<=.7,'蜂爆后留出普通胜利收尾时间');
  for(let i=0;i<Math.ceil(delay/.11);i++)frame(prev+110);
  check(clearTimeLeft===0 && phase==='end' && pendingReward,'爆炸结束，奖励保留');
  beginVoyageEnding(true);
  check(interlude?.mode==='return','返航演出');
  for(let i=0;i<8;i++)frame(prev+220);
  check(!interlude,'返航自然结束');
  boardCrane();
  const before=snap();
  Object.defineProperty(reducedMotion,'matches',{configurable:true,value:true});
  try{
    beginBossOpening();beginVoyageEnding(false);
    check(!interlude && motionLevel()===0 && snap()===before,'减弱动态不冻结战斗');
    cueImpact(boss,'slam',{radius:1.25});
    check(battleVfx.shakeAt<0,'减弱动态不震屏');
    draw();
  }finally{delete reducedMotion.matches;}
  m.sortie.warning={x:1,y:1,at:t};
  sortieWarning(boss,m.sortie,false);
  check(battleVfx.bursts.some(b=>b.kind==='slam' && b.x===1 && b.y===1 && b.radius===sortieBlastRadius),'锁定轰击使用真实半径');
  check(writeVoyage() && readVoyage().state==='ready','范围冲击播放中仍可续档');
  inv=0;p.hp=1;
  const point={x:p.x-.4,y:p.y+.28};
  hurtAt(boss,'配重落点',point,craneRadius);
  check(battleVfx.fatal?.radius===craneRadius && !dist(battleVfx.fatal,point),'范围致命伤保留真实落点');
  finish();advanceScene(prev+220);draw();skipInterlude();
  // Simulate a real objective victory. Skipping cannot award kills for the escort,
  // pay twice, or leak the presentation clock into the next room.
  board([],[]);
  const goal=spawn(1,8,4,0,true);
  Object.assign(m.sortie,{mission:'突破战',targets:[es.indexOf(goal)]});
  loseEnemyHealth(goal,500,'return');
  const left=remainingEnemies();tick(simulationStep);
  check(left>0 && phase==='end' && interlude?.result?.remaining===left,'存活护卫退出');
  check($('#goal-action').textContent==='突破成功' && $('#goal-progress').textContent==='撤离 '+left,'顶部目标同步切换到结算结果');
  const paid=JSON.stringify([snap(),voyageStats,pendingReward,crystals,health]);
  const saved=readVoyage();
  check(saved.state==='ready' && JSON.parse(saved.raw).stage==='reward','胜利动画播放前已写入待领奖存档');
  for(let i=0;i<3;i++){advanceScene(prev+175);draw();}
  check(remainingEnemies()===left && heard.includes('evacuate'),'撤离只影响画面');
  skipInterlude();skipInterlude();finish();draw();
  check(!interlude && !clearTimeLeft && paid===JSON.stringify([snap(),voyageStats,pendingReward,crystals,health]),'跳过与重复结算不影响奖励');
  check(restoreVoyage(saved) && !interlude && !battleVfx.cleared,'从待领奖存档恢复不重放动画');
  for(const [i,mission] of missionExamples.entries()){
    heard.length=0;prepareClosingExample(15+i);
    const {result,duration}=interlude,before=snap();
    check(result.mission===mission && result.remaining===remainingEnemies(),'胜利场景匹配 '+mission);
    for(const fraction of [.12,.36,.55,.92]){setInterludeAge(duration*fraction);draw();}
    check(before===snap() && heard.includes('evacuate')===!!result.remaining,'退场不改变模拟 '+mission);
    if(mission==='悬赏战'){
      check(heard.includes('payout')===result.paid && result.title===(result.paid?'悬赏完成':'清场完成'),'悬赏超时不兑现');
    }
    if(i===0)check(result.medals.join()==='一箭清舱,7 连破,无伤完成','仅一个主表现，副徽章保留');
  }
  for(const id of styleExamples){
    prepareStyleExample(id);const start=t;
    heard.length=0;
    check(awakeningStatus().pending && !awakened(id),'四件就绪 '+id);
    stepStyleExample(id,start,.83);draw();
    check(awakened(id) && heard.filter(k=>k==='awakening').length===1,'只觉醒一次 '+id);
    stepStyleExample(id,start,1.7);draw();
    check(awakeningStatus().near,'触发前提示 '+id);
    stepStyleExample(id,start,2.1);draw();
    const row=m.finals[id],cd=awakeningTasks[id].cooldown;
    check(row.triggers===1 && awakeningStatus().seconds>cd-.1 && heard.includes(finaleSounds[id]),'终极与冷却同步 '+id);
    if(id==='trace')check(!heard.includes('shear') && !row.damage,'回声尚未到达');
    if(id==='rhythm')check(row.charges===4 && !heard.includes('spend'),'四层蓄能');
    stepStyleExample(id,start,3.4);
    if(id==='trace')check(heard.filter(k=>k==='shear').length===1 && row.damage>0,'延迟切割一次');
    if(id==='rhythm')check(row.charges===0 && heard.filter(k=>k==='spend').length===4,'实际命中消耗层数');
    const state=snap(),sounds=heard.length;
    for(const level of [0,1,2]){preferences.effects=level;draw();draw();}
    check(state===snap() && sounds===heard.length,'重绘三档不改伤害或重播 '+id);
    t=row.at+cd;
    check(finaleReady(id) && !awakeningStatus().seconds,'战斗时钟冷却完成 '+id);
  }
  return count+' 项通过 · 十三位首领、暂停与跳过、旧档续战、落锤与扇射、三档同输入、蜂爆、遗物复活、战败结算、音效时机、九类胜利、六种觉醒';
}

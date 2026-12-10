async function runEnemyMotionRegressions(){
  await actors.decode();
  function check(ok,label){if(!ok)throw Error(label);}
  // Record the drawn geometry, including each joint's transform. This also works from file://.
  function drawing(enemy){
    const calls=[],image=ctx.drawImage,rect=ctx.fillRect;
    function record(fn,args){
      const m=ctx.getTransform(),numbers=[m.a,m.b,m.c,m.d,m.e,m.f,...args.filter(value=>typeof value==='number')];
      check(numbers.every(Number.isFinite),'部件坐标有效');
      calls.push(numbers.map(n=>Math.round(n*1000)/1000));fn.apply(ctx,args);
    }
    ctx.drawImage=(...args)=>record(image,args);ctx.fillRect=(...args)=>record(rect,args);
    try{drawEnemy(enemy);}finally{ctx.drawImage=image;ctx.fillRect=rect;}
    return JSON.stringify(calls);
  }
  function checkpoint(e){
    const i=es.indexOf(e),before=drawing(e);
    check(writeVoyage(),'战斗存档');const slot=readVoyage();
    check(slot.state==='ready' && restoreVoyage(slot),'动作中途可续档');
    check(drawing(es[i])===before,'相同时刻恢复完全相同的部件姿态');return es[i];
  }
  newRun(3);enterNode(chart.start);es=[];boss=null;
  let turret=spawn(2,6,4,0,true);
  t=.6;turret.next=t;enemyStep(turret,simulationStep);
  const start=drawing(turret);
  t+=.74;enemyStep(turret,simulationStep);
  check(turret.charge && enemyPose(turret,t).wind>.7 && start!==drawing(turret),'炮台实际蓄力会伸管');
  turret=checkpoint(turret);
  interruptCharge(turret,false);
  check(enemyPose(turret,t).cut>.99 && enemyPose(turret,t).kick===0,'截频拨回武器');
  turret=checkpoint(turret);
  t=turret.until+.02;enemyStep(turret,simulationStep);
  check(!shots.length && turret.firedAt===undefined,'打断的点射没有子弹和后坐');
  t=turret.next;enemyStep(turret,simulationStep);t=turret.until;enemyStep(turret,simulationStep);
  check(shots.length===1 && turret.firedAt===t && enemyPose(turret,t).kick===1,'后坐与首枚子弹同一模拟步');
  turret=checkpoint(turret);
  const walker=spawn(1,6,4,0,true);t+=.51;
  for(let i=0;i<31;i++)tick(simulationStep);
  check(walker.stride>0 && Math.abs(enemyPose(walker,t).step)>.1,'追击位移驱动双脚');
  const stride=walker.stride;walker.tunedUntil=t+2;
  for(let i=0;i<40;i++)tick(simulationStep);
  check(walker.stride===stride && enemyPose(walker,t).step===0,'定身后停止迈步');
  walker.tunedUntil=0;walker.x=p.x;walker.y=p.y;inv=0;enemyStep(walker,simulationStep);
  check(walker.contactAt===t && enemyPose(walker,t).contact===1,'铁卫碰撞命中与出拳同步');
  const contact=walker.contactAt;t+=.04;enemyStep(walker,simulationStep);
  check(walker.contactAt===contact,'无敌期重叠不会连续重播出拳');
  for(const [type,action] of [[3,'冲刺'],[5,'引力场'],[6,'横扫'],[6,'呼援'],[6,'冲刺'],[7,'装配'],[7,'扇射'],[8,'重炮'],[8,'扫射'],[10,'装配'],[11,'回声齐射']]){
    const e=spawn(type,8,4,0,true);
    e.action=action;e.charge=true;e.until=t+enemyWindup(e);e.phase=1;
    const rest=drawing(e);t=e.until-.04;const aim=drawing(e);
    t=e.until;attack(e);
    check(rest!==aim && aim!==drawing(e) && e.firedAt===t,'蓄力与出招 '+labels[type]+' '+action);
  }
  es=[];boss=null;
  const clamp=spawn(catcherType,8,4,0,true);a=launchedArrow(clamp,false,false);
  const open=drawing(clamp);check(gripArrow(clamp,a),'夹住主箭');t+=.15;
  const closed=drawing(clamp);recall(true);
  check(closed!==open && drawing(clamp)!==closed && clamp.firedAt===t,'夹爪随扣箭闭合，硬拽时回弹');
  const guard=spawn(reflectorType,6,5,0,true);a=launchedArrow(guard,false,false);
  const idle=drawing(guard);deflectArrow(guard,a);
  check(drawing(guard)!==idle && guard.shieldFlash>t,'折返前的实际反射驱动盾面动作');
  const mirrorUnit=spawn(mirrorMachineType,7,4,0,true);
  mirrorUnit.next=t;mirrorUnit.nextPath=[{x:4,y:3},{x:9,y:6}];stepMirrorMachine(mirrorUnit,simulationStep);
  const focus=drawing(mirrorUnit);t=mirrorUnit.replay.start-.03;
  check(drawing(mirrorUnit)!==focus,'镜像机回放前收拢透镜');t+=.04;stepMirrorMachine(mirrorUnit,simulationStep);
  check(mirrorUnit.firedAt===t,'回放光束开始时透镜弹开');
  for(let room=firstRotationRoom;room<firstRotationRoom+rotationBosses.length;room++){
    es=[];sector=Math.floor((room-firstRotationRoom)/2);t=0;setupRotationBoss(room);
    t=boss.spawn;stepRotationBoss(boss,simulationStep);
    const rest=drawing(boss);
    const sampleAt=boss.type===scribeBoss?4.78:1.42;
    while(t<boss.spawn+sampleAt){t+=simulationStep;stepRotationBoss(boss,simulationStep);}
    const state=JSON.stringify(es),aim=drawing(boss);
    for(const part of es.filter(e=>e.part && e.hp>0))drawing(part);
    check(rest!==aim && state===JSON.stringify(es),'首领和机关随招式变化，绘制不推进战斗 '+labels[boss.type]);
  }
  return '通过 · 敌人蓄力、出招、截频、步态、八套首领机关与动作续档';
}

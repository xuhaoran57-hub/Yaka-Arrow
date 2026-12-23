async function runEnemyMotionRegressions(){
  await Promise.all([actors,hullArt,partArt,deviceArt,guardianArt,regionalArt,relayArt].map(image=>image.decode()));
  function check(ok,label){if(!ok)throw Error(label);}
  check(hullArt.naturalWidth===384 && hullArt.naturalHeight===612 && hullRigs.length===rotationBosses.length,'首领图集与关卡匹配');
  check(partArt.naturalWidth===320 && partArt.naturalHeight===240,'机关图集完整');
  check(deviceArt.naturalWidth===400 && deviceArt.naturalHeight===300,'特殊敌人与装置图集完整');
  check(guardianArt.naturalWidth===400 && guardianArt.naturalHeight===400,'四区首领图集完整');
  check(regionalArt.naturalWidth===400 && regionalArt.naturalHeight===300,'区域图集完整');
  check(relayArt.naturalWidth===512 && relayArt.naturalHeight===256,'中继站图集完整');
  check(regionalFrames.length===regionalUnits.length+relayUnits.length,'新单位都有机体');
  // Canvas readback is unavailable in some browsers when opening an offline file.
  function checkTiles(sheet,columns,rows,label){
    if(location.protocol==='file:')return;
    const w=sheet.width/columns,h=sheet.height/rows,g=sheet.getContext('2d');
    for(let i=0;i<columns*rows;i++){
      const pixels=g.getImageData(i%columns*w,Math.floor(i/columns)*h,w,h).data;
      let solid=0,empty=0;
      for(let a=3;a<pixels.length;a+=4){if(pixels[a]>190)solid++;if(pixels[a]===0)empty++;}
      check(solid>40 && empty>w*h*.1,label+' 透明图块 '+i);
    }
  }
  for(const flash of [false,true])checkTiles(bossPartSheet(flash),4,3,'机关');
  const units=[12,13,14,15,16,17,18,9,{type:9,pillar:1},{type:9,prism:true},
    {type:9,prism:true,relayPost:true},7,6,10,11,8];
  const added=regionalFrames.map((_,i)=>guideBee+i);
  for(const [i,unit] of [...units,...added].entries()){
    check(encounterFrame(typeof unit==='number'?{type:unit}:unit)===i,'战斗图块映射 '+i);
    const normal=encounterSheet(i),lit=encounterSheet(i,true);
    check(normal!==lit && normal===encounterSheet(i) && lit===encounterSheet(i,true),'机体和受击缓存 '+i);
    for(const sheet of [normal,lit])checkTiles(sheet,1+(encounterRig(i).parts?.length??0),1,'机体与关节 '+i);
    if(i>=regionalFrameStart){
      const {art,id}=atlasTiles[i],isRelay=unit>=feeder;
      check(art===(isRelay?relayArt:regionalArt) && id===unit-(isRelay?feeder:guideBee),'分区图格 '+labels[unit]);
      const larger=encounterSheet(i,false,true);
      check(normal.height===Math.round(enemySize({type:unit})*pixelsPerUnit) &&
        larger.height===Math.round(enemySize({type:unit,elite:'加固'})*pixelsPerUnit),'精英机体尺寸 '+labels[unit]);
    }
  }
  for(const [zone,type] of guardianTypes.entries()){
    const room=sectorPlans[zone].bossRoom;
    check(bossPortraitReady(room) && !!bossStamp(room,zone),'首领开场剪影 '+labels[type]);
    const portrait=bossSurface(80,44);
    paintBossPortrait(portrait.getContext('2d'),room,zone);
    checkTiles(portrait,1,1,'星区首领 '+labels[type]);
  }
  check(bossPortraitReady(relayBossRoom) && !!bossStamp(relayBossRoom,relaySector),'调度官出场剪影');
  for(let type=0;type<=capacitor;type++){
    if(type===rigPartType)continue;
    const portrait=bossSurface(80,44);
    paintEnemyPortrait(portrait.getContext('2d'),type);checkTiles(portrait,1,1,labels[type]+' 图鉴头像');
  }
  // Record the drawn geometry, including each joint's transform. This also works from file://.
  function drawing(enemy,original=false){
    const calls=[],image=ctx.drawImage,rect=ctx.fillRect;
    function record(fn,args){
      const m=ctx.getTransform(),numbers=[m.a,m.b,m.c,m.d,m.e,m.f,...args.filter(value=>typeof value==='number')];
      check(numbers.every(Number.isFinite),'部件坐标有效');
      calls.push(numbers.map(n=>Math.round(n*1000)/1000));fn.apply(ctx,args);
    }
    ctx.drawImage=(...args)=>record(image,args);ctx.fillRect=(...args)=>record(rect,args);
    try{drawEnemy(enemy,t,null,original);}finally{ctx.drawImage=image;ctx.fillRect=rect;}
    return JSON.stringify(calls);
  }
  function checkpoint(e){
    const i=es.indexOf(e),before=drawing(e);
    check(writeVoyage(),'战斗存档');const slot=readVoyage();
    check(slot.state==='ready' && restoreVoyage(slot),'动作中途可续档');
    check(drawing(es[i])===before,'相同时刻恢复完全相同的部件姿态');return es[i];
  }
  newRun(3);enterNode(chart.start);es=[];boss=null;
  for(const unit of [...units,...added]){
    const e={x:8,y:4,angle:0,spawn:0,hp:5,maxHp:10,...(typeof unit==='number'?{type:unit}:unit)};
    const state=JSON.stringify(e),rest=drawing(e);
    check(rest!==drawing(e,true),'独立机体已接入战斗 '+labels[e.type]);
    check(rest===drawing(e) && state===JSON.stringify(e),'绘制结果稳定且不改战斗数据 '+labels[e.type]);
    if(!e.prism && !e.pillar)checkTiles(encounterPortrait(e.type),1,1,'战报头像 '+labels[e.type]);
  }
  const fixture=type=>({type,x:8,y:4,angle:Math.PI/2,spawn:0,hp:10,maxHp:10,region:{}});
  for(const [type,action] of [[medicDrone,'维修'],[railGun,'磁轨'],[echoGun,'回声炮'],[pulseNode,'共振'],
    [sentinel,'突进'],[executor,'执行'],[tramGun,'轨道'],[anchorUnit,'牵引'],[arcGuard,'电弧'],
    [rebuilder,'重构'],[dispatcher,'轨道'],[dispatcher,'牵引'],[dispatcher,'电弧'],[capacitor,'轨道']]){
    const e=fixture(type);
    const rest=drawing(e);
    const wind=drawing({...e,action,charge:true,until:t+.1,region:{cast:action}});
    const fire=drawing({...e,firedAt:t});
    check(wind!==rest && wind!==fire,labels[type]+' 蓄力与释放 '+action);
    if(type===dispatcher)check(drawing({...e,phase:1})!==drawing({...e,phase:3}),'调度官引擎随阶段展开');
  }
  for(const type of [warper,phaseUnit]){
    const e=fixture(type);
    check(drawing(e)!==drawing({...e,region:{shift:{at:t+.1}}}),labels[type]+' 转移前收臂');
  }
  const effects=preferences.effects,clock=t;
  try{
    preferences.effects=0;
    for(const type of added){
      const e=fixture(type),rest=drawing(e);
      t+=.45;
      check(rest===drawing(e),'关闭特效后停止待机动作 '+labels[type]);
    }
  }finally{preferences.effects=effects;t=clock;}
  const hive={type:hiveType,x:8,y:4,angle:0,spawn:0,hp:6,maxHp:6};
  check(drawing(hive)!==drawing({...hive,hp:1}),'蜂房随耐久下降向外分离');
  const linked={type:tetherType,x:8,y:4,angle:0,spawn:0,hp:5,maxHp:5};
  const unlit=drawing(linked);a.tetherFirst=linked;
  const latched=drawing(linked);delete a.tetherFirst;a.tetherOpen=true;
  check(latched!==unlit && latched!==drawing(linked),'双子随挂链与解锁改变翼姿');
  delete a.tetherOpen;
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
  check(drawing({...guard,shieldDown:true,shieldFlash:0})!==idle,'破盾后装甲回落');
  const mirrorUnit=spawn(mirrorMachineType,7,4,0,true);
  mirrorUnit.next=t;mirrorUnit.nextPath=[{x:4,y:3},{x:9,y:6}];stepMirrorMachine(mirrorUnit,simulationStep);
  const focus=drawing(mirrorUnit);t=mirrorUnit.replay.start-.03;
  check(drawing(mirrorUnit)!==focus,'镜像机回放前收拢透镜');t+=.04;stepMirrorMachine(mirrorUnit,simulationStep);
  check(mirrorUnit.firedAt===t,'回放光束开始时透镜弹开');
  // Display real renderer samples at 2x for a visual check of tiny silhouettes.
  const preview=bossSurface(576,336),g=preview.getContext('2d');
  preview.style.cssText='width:min(100%,1152px);image-rendering:pixelated';
  preview.setAttribute('aria-label','普通、精英、半血受损与首领解体对照');
  document.querySelector('#results').after(preview);
  function clear(){
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#1c1834';ctx.fillRect(0,0,576,360);screenAxes();
  }
  clear();
  for(let type=0;type<6;type++){
    const unit={type,x:1.4+type*2.64,y:1.14,angle:0,hp:10,maxHp:10,spawn:0};
    const clean=drawing(unit);
    for(const affix of eliteAffixes){
      const elite={...unit,elite:affix,ward:1,summonAt:t+1};
      const before=JSON.stringify(elite);
      check(clean!==drawing(elite) && before===JSON.stringify(elite),'精英装甲与状态隔离 '+type+' / '+affix);
    }
    const hurt={...unit,hp:4};
    check(clean!==drawing(hurt),'受损外观 '+type);
  }
  clear();
  for(let type=0;type<6;type++){
    const unit={type,x:1.4+type*2.64,y:1.12,angle:0,hp:10,maxHp:10,spawn:0};
    drawEnemy(unit);drawEnemy({...unit,y:3.13,elite:eliteAffixes[type%5],ward:1,summonAt:t+.3});
    drawEnemy({...unit,y:5.12,hp:4});
  }
  g.drawImage(playCanvas,0,0,576,216,0,0,576,216);
  function breakup(unit,display=false){
    const state=JSON.stringify(unit);
    for(const [i,progress] of [.09,.32,.54,.72].entries()){
      clear();drawHullBreakup(unit,progress);
      check(ctx.getTransform().a===pixelsPerUnit && ctx.globalAlpha===1,'绘制环境还原');
      if(display)g.drawImage(playCanvas,unit.x*36-108,unit.y*36-70,216,180,i*144,216,144,120);
    }
    check(state===JSON.stringify(unit),'解体不写入战斗数据');
  }
  for(const type of [6,8,carrierType,regentType])breakup({type,x:8,y:4,hp:0,maxHp:60,boss:true,phase:2,angle:0,spawn:0});
  function advanceTo(age){
    while(t<boss.spawn+age){t+=simulationStep;stepRotationBoss(boss,simulationStep);}
  }
  function checkWarning(locked){
    const original=warningPath,state=JSON.stringify(es);
    let drawn;
    warningPath=(from,to,width,fixed)=>{drawn=fixed;original(from,to,width,fixed);};
    try{drawBossArena(boss);}finally{warningPath=original;}
    check(drawn===locked,labels[boss.type]+(locked?' 锁线后显示固定预警':' 锁线前显示追踪预警'));
    check(state===JSON.stringify(es),'绘制预警不推进战斗 '+labels[boss.type]);
  }
  for(let room=firstRotationRoom;room<firstRotationRoom+rotationBosses.length;room++){
    es=[];sector=Math.floor((room-firstRotationRoom)/2);t=0;setupRotationBoss(room);
    const index=room-firstRotationRoom,normal=bossHullSheet(index),lit=bossHullSheet(index,true);
    check(normal!==lit && normal===bossHullSheet(index) && lit===bossHullSheet(index,true),'首领图层与闪白缓存');
    for(const sheet of [normal,lit])checkTiles(sheet,3,1,labels[boss.type]);
    const portrait=bossSurface(80,44);
    paintBossPortrait(portrait.getContext('2d'),room,sector);checkTiles(portrait,1,1,'首领头像');
    t=boss.spawn;stepRotationBoss(boss,simulationStep);
    const rest=drawing(boss);
    // The car is off-screen while aiming. The tug hull recoils only after the gun fires.
    if(bossRulesVersion>=14 && boss.type===ramBoss){
      advanceTo(ramLockTime-.1);checkWarning(false);
      advanceTo(ramLaunchTime()-.2);checkWarning(true);
      check(boss.rig.transit,'冲锋前哨车仍在场外');
      // Compare at the same position so translation alone cannot pass the pose check.
      check(rest!==drawing(boss),'哨车入场前车身蓄力');
      advanceTo(ramLaunchTime()+.2);
      check(!boss.rig.transit && dist(boss,boss.rig.origin)>0,'哨车入场后沿锁定路线移动');
    }else if(bossRulesVersion>=14 && boss.type===tugBoss){
      advanceTo(tugLock-.1);checkWarning(false);
      advanceTo(tugFire-.1);checkWarning(true);
      check(rigPart('gun').firedAt===undefined,'拖舰锁线期间尚未开火');
      advanceTo(tugFire+.05);
      check(Math.abs(rigPart('gun').firedAt-boss.spawn-tugFire)<=simulationStep+1e-8,'拖舰按时开火');
    }else advanceTo(boss.type===scribeBoss?4.78:1.42);
    const state=JSON.stringify(es),aim=drawing(boss);
    for(const part of es.filter(e=>e.part)){
      check(Number.isInteger(partTiles[part.part]) && partTiles[part.part]<12,'机关图块 '+part.part);
      drawing(part);
    }
    check(rest!==aim,'首领姿态随招式变化 '+labels[boss.type]);
    check(state===JSON.stringify(es),'绘制首领和机关不推进战斗 '+labels[boss.type]);
    breakup({...boss,x:8,y:4,hp:0},room===firstRotationRoom);
  }
  // End the synthetic rotation fixtures on a real route for the journal and exit snapshot.
  sector=chart.sector;
  if(!trialMode || trialMode==='random'){
    boardTimingTrial(3,null,[],27,relaySector);
    for(let i=0;i<1000 && !boss.charge;i++)tick(simulationStep);
    check(boss.type===dispatcher && boss.region.cast==='轨道','中继站首领真实蓄力');
    for(let i=0;i<120;i++)tick(simulationStep);
    checkpoint(boss);
    checkTiles(encounterPortrait(dispatcher),1,1,'调度官战报');
    breakup({...boss,x:8,y:4,hp:0});
  }
  return '通过 · 36 组机体、47 个图鉴头像、六种普通敌人、五种精英装甲、十三位首领解体、蓄力、出招、截频、步态、机关和续档';
}

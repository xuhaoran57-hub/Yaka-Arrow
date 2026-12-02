function runCombatRegressions() {
  const rates = [15, 20, 30, 60, 120, 144];
  const referenceRuns = new Map();
  const report = {passed:0, failures:[], rows:[]};
  const living = type => es.filter(enemy => enemy.type === type && enemy.hp > 0);
  function equal(actual, expected, message) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(message + '，期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual));
    }
  }

  for (const fps of rates) for (const runSeed of [0, 1]) {
    const row = {fps, seed:runSeed, passed:0, total:0};
    report.rows.push(row);
    let clockStart, frameNumber;
    function syncClock() {
      clockStart = prev;
      frameNumber = 0;
    }
    function frames(count = 1) {
      for (let i = 0; i < count; i++) frame(clockStart + (++frameNumber)*1000/fps);
    }
    function seconds(duration) { frames(Math.round(duration*fps)); }
    function waitFor(predicate,message,limit=5){
      for(let i=0;i<fps*limit && !predicate();i++)frames();
      equal(Boolean(predicate()),true,message);
    }
    function keyboard(key,down){
      window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key}));
    }
    function firstTraining(){
      localStorage.removeItem(voyageKey);localStorage.removeItem(trainingKey);
      trainingSeen=false;meta.echoes=0;
      showMainMenu();requestNewVoyage(runSeed);syncClock();
      equal([training?.step,phase,readVoyage().state],[0,'play','empty'],'首次新航次进入训练，航次槽仍为空');
    }
    // Keep stepping the walkable scene until the chosen door hands over to the next chamber.
    function arrive() {
      syncClock();
      for(let i=0;i<fps*4 && phase==='hub';i++)frames();
      syncClock();
    }
    function launchVoyage() {
      newRun(runSeed);syncClock();
      equal([phase,doorway.kind,hallDoors.map(d=>d.key)],['hub','base',['launch']],'中转舱只有出航门');
      hallDoors[0].button.click();arrive();
      equal([phase,n,t,route],['play',sectorPlans[0].openingRoom,0,[chart.start]],'仅在穿过出航门后进入 L1 战斗');
    }
    // Start one of the room layouts directly, outside the route, at a given density.
    function room(index,density=0,type='battle',extra={}) {
      newRun(runSeed);
      // Fight from the sector entrance so autosaves stay on a valid route.
      route=[chart.start];nodeId=chart.start;
      startEncounter(index,{type,layer:1,density,...extra});
      equal([phase,n,t],['play',index,0],'直接开启遭遇');
      syncClock();
    }
    function withExampleChart(run) {
      const generated=generateChart;
      generateChart=(_,sector)=>exampleChart(sector);
      try { run(); } finally { generateChart=generated; }
    }
    const panelButtons=()=>[...document.querySelectorAll('#panel button')];
    function returnRoom(modules) {
      room(5);
      es = [];
      wave = waves[n].length;
      owned = modules;
    }
    function releaseFrom(x, y, goal) {
      a = {x, y, state:'out', goal, visited:new Set(), heading:0};
      input(' ', false);
      equal(a.state, 'back', '松手召回');
    }
    function practiceTargets(modules=[]){
      returnRoom(modules);
      p.x=2;p.y=5;
      const targets=[spawn(2,6,5,0),spawn(2,9,5,0)];
      for(const enemy of targets)enemy.hp=enemy.maxHp=50;
      return targets;
    }
    function recallPracticeShot(){
      tick(simulationStep);
      input(' ',false);
      for(let step=0;step<240 && a.state==='back';step++)tick(simulationStep);
      equal(a.state,'hand','箭已回手');
    }
    function check(name, run) {
      row.total++;
      try {
        run();
        row.passed++;
        report.passed++;
      } catch (error) {
        report.failures.push(fps + ' FPS / 种子 ' + runSeed + ' / ' + name + ' — ' + error.message);
      }
    }

    check('首次训练：用四个真实战斗动作出航',()=>{
      firstTraining();
      keyboard(' ',true);
      waitFor(()=>training.step===1,'一次连跳击破三只蜂');
      seconds(.2);
      equal([a.state,a.hops,training.step],['wait',3,1],'保持原箭悬停，等待松手');
      keyboard(' ',false);
      waitFor(()=>training.step===2,'回手后进入穿靶');
      keyboard(' ',true);waitFor(()=>training.targets.length===2,'引导蜂后出现两台靶机');
      keyboard('d',true);waitFor(()=>p.x>=10.95,'移动到接箭圈');keyboard('d',false);
      keyboard(' ',false);waitFor(()=>training.step===3,'同一趟回程穿过两台不同靶机');
      equal([owned,m.back],[[6],2],'回程真实命中，临时装备截频');
      waitFor(()=>es[0].charge,'炮台亮起金环');
      keyboard(' ',true);waitFor(()=>training.completedAt!==null,'首击打断蓄力');
      equal([m.breaks,meta.echoes,readVoyage().state],[1,0,'empty'],'训练无奖励，不占用航次槽');
      keyboard(' ',false);waitFor(()=>!training,'训练结束后进入中转舱');
      equal([phase,seed,route,owned,health,crystals,runEchoes,readVoyage().data.stage],
        ['hub',runSeed,[],[],6,0,0,'hub'],'新航次从原种子开始，临时模块与战斗状态清空');
    });

    for(const rotated of [false,true])check((rotated?'竖持横屏':'原生横屏')+'双指训练、摇杆四向与截频时机',()=>{
      const stick=document.getElementById('stick'),cast=instruments.cast;
      // The hidden fixture has no layout or hardware pointers. Exercise the real pointer handlers.
      const point=(element,type,id,x=50,y=50)=>element.dispatchEvent(new PointerEvent(type,{
        pointerType:'touch',pointerId:id,clientX:x,clientY:y,bubbles:true,cancelable:true
      }));
      stick.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
      stick.setPointerCapture=cast.setPointerCapture=()=>{};
      try{
        firstTraining();
        stick.style.setProperty('--screen-rotated',rotated?'1':'0');
        const directions=rotated?[[50,82,'d'],[50,18,'a'],[82,50,'w'],[18,50,'s']]:
          [[82,50,'d'],[18,50,'a'],[50,18,'w'],[50,82,'s']];
        for(const [x,y,key] of directions){
          point(stick,'pointerdown',4,x,y);
          equal([...keys],[key],'摇杆方向 '+key);
          point(stick,'pointerup',4);
        }
        point(cast,'pointerdown',1);waitFor(()=>training.step===1,'按住触屏键三连跳');
        point(cast,'pointercancel',1);seconds(.25);
        equal([training.step,a.state,keys.has(' ')],[1,'wait',false],'系统取消触摸不会代替玩家召回');
        point(cast,'pointerdown',2);point(cast,'pointerup',2);waitFor(()=>training.step===2,'再次轻按并松开召回');
        point(cast,'pointerdown',3);waitFor(()=>training.targets.length===2,'等待引导蜂悬停');
        point(stick,'pointerdown',4);point(stick,'pointermove',4,rotated?50:82,rotated?82:50);
        waitFor(()=>p.x>=10.95,'向横屏画面右侧推动摇杆走到接箭圈');
        point(stick,'pointerup',4);
        equal([a.state,keys.has(' ')],['wait',true],'松开摇杆时另一根手指仍按住发箭键');
        point(cast,'pointerup',3);waitFor(()=>training.step===3,'松开发箭键完成双穿');
        point(cast,'pointerdown',5);waitFor(()=>a.state==='wait','提前发射只会普通命中');
        equal([m.breaks,training.completedAt],[0,null],'炮台没有蓄力时不能过关');
        point(cast,'pointerup',5);waitFor(()=>a.state==='hand' && es[0].charge,'召回后等待金环');
        point(cast,'pointerdown',6);waitFor(()=>training.completedAt!==null,'触控首击打断');
        point(cast,'pointerup',6);waitFor(()=>!training,'触控完成训练并出航');
        equal([phase,owned,meta.echoes],['hub',[],0],'训练模块和奖励不会带入航次');
      }finally{
        delete stick.getBoundingClientRect;delete stick.setPointerCapture;delete cast.setPointerCapture;
        stick.style.removeProperty('--screen-rotated');
      }
    });

    check('训练失误重试、失焦暂停和分次穿靶',()=>{
      firstTraining();
      keyboard(' ',true);waitFor(()=>a.hops===1,'只命中第一只蜂');keyboard(' ',false);
      waitFor(()=>training.missed===0,'提前收箭重置连跳练习');
      equal(es.filter(enemy=>enemy.hp>0).length,3,'三只训练蜂已复位');
      keyboard(' ',true);waitFor(()=>training.step===1,'完成连跳');
      window.onblur();const at=t;seconds(.5);
      equal([phase,training.step,a.state,t],['paused',1,'wait',at],'失焦不能代替悬停收箭');
      instruments.pause.click();syncClock();keyboard(' ',true);keyboard(' ',false);
      waitFor(()=>training.step===2,'主动召回完成第二步');
      for(let attempt=0;attempt<2;attempt++){
        keyboard(' ',true);waitFor(()=>training.targets.length===2,'两台靶机到位');
        p.x=10.25;p.y=8.6; // This return intersects just one of the two dummies.
        keyboard(' ',false);
        waitFor(()=>a.state==='hand' && !training.targets.length,'错过一台后恢复靶阵');
        equal([training.step,training.missed],[2,1],'两趟各中一台不能累计过关');
      }
      trainingSkip.click();
      equal([phase,owned,readVoyage().state],['hub',[],'ready'],'未通过也可随时跳过');
    });

    check('训练舱每步可跳过，记住选择后直接出航',()=>{
      for(let step=0;step<4;step++){
        firstTraining();setTrainingStep(step);
        trainingSkip.click();
        equal([training,phase,localStorage.getItem(trainingKey),owned,health],[null,'hub','1',[],6],'第 '+(step+1)+' 步跳过');
      }
      trainingSeen=false;localStorage.removeItem(voyageKey);
      showMainMenu();requestNewVoyage(runSeed);
      equal([training,phase],[null,'hub'],'重新打开游戏仍记得跳过');
    });

    check('主菜单重练保留旧存档，读取后直接继续战斗',()=>{
      room(0);seconds(1);input(' ',true);seconds(.2);
      writeVoyage();
      const before=readVoyage(),point=[p.x,p.y,a.x,a.y],clock=t;
      localStorage.removeItem(trainingKey);trainingSeen=false;
      showMainMenu();document.getElementById('menu-training').click();syncClock();
      // Run past the ordinary eight-second autosave, then pause and unload.
      seconds(8.25);window.onblur();
      window.dispatchEvent(new Event('pagehide'));
      equal([phase,localStorage.getItem(voyageKey)],['paused',before.raw],'练习中的自动保存、暂停和关闭不会覆盖旧档');
      panelButtons().at(-1).click();
      equal([phase,training,localStorage.getItem(voyageKey)],['menu',null,before.raw],'重练返回菜单，旧航次原样保留');
      localStorage.removeItem(trainingKey);trainingSeen=false;
      document.getElementById('menu-load').click();document.getElementById('slot-accept').click();
      equal([phase,training,t,a.state,[p.x,p.y,a.x,a.y],seed,route],
        ['play',null,clock,'out',point,runSeed,before.data.route],'无训练记录的 v2 存档直接恢复原箭、位置和路线');
    });

    check('训练中其他页面新建的航次仍需确认覆盖',()=>{
      newRun(77);const other=readVoyage();
      firstTraining();localStorage.setItem(voyageKey,other.raw);trainingSkip.click();
      equal([phase,slotAction,training,readVoyage().raw],['menu','replace',null,other.raw],'结束训练时重新检查航次槽');
      document.getElementById('slot-back').click();
      document.getElementById('menu-load').click();document.getElementById('slot-accept').click();
      equal([phase,seed,doorway.kind],['hub',77,'base'],'取消覆盖后仍能继续另一页的航次');
    });

    check('按穿入顺序结算余震', () => {
      for (const reverse of [false, true]) {
        returnRoom([3, 4, 5, 10]);
        const near = spawn(2, 7.9, 5, 0), far = spawn(2, 8.1, 5.04, 0);
        const bystander = spawn(2, 9.6, 5, 0);
        if (reverse) es.reverse();
        near.hp = 4; far.hp = 2; near.knot = far.knot = t + 5;
        releaseFrom(8, 3.6, near);
        seconds(0.2);
        equal([near.hp, far.hp, bystander.hp], [0, 0, 4], '旁侧炮台只受一次余震');
        equal([m.back, m.returnActive, a.knots, a.hit.has(far)], [1, 1, 1, false], '战报与直接命中');
      }
    });

    check('重叠退出、重新穿入与每趟去重', () => {
      returnRoom([]);
      const overlapping = spawn(2, 8, 5, 0), crossedTwice = spawn(2, 10, 5, 0);
      p.x = 14; p.y = 5;
      releaseFrom(8, 5, crossedTwice);
      seconds(0.25);
      equal([overlapping.hp, crossedTwice.hp], [6, 4], '松手时重叠免伤');
      p.x = 3;
      seconds(0.5);
      equal([overlapping.hp, crossedTwice.hp, m.back], [4, 4, 2], '折返时各命中一次');
    });

    check('存活标记连锁与预警敌人', () => {
      returnRoom([3, 10]);
      const second = spawn(2, 8, 5.1, 0), first = spawn(2, 8, 4.8, 0);
      const pending = spawn(2, 8, 6, 2);
      first.knot = second.knot = t + 5;
      releaseFrom(8, 3.6, first);
      seconds(0.5);
      equal([first.hp, second.hp, pending.hp, a.knots, m.returnActive], [2, 0, 6, 2, 2], '第二次引爆加伤');
    });

    check('高速回程擦过目标边缘', () => {
      returnRoom([6, 8, 14, 14]);
      p.x = 12; p.y = 5; fast = t + 1;
      const edge = spawn(2, 5.075, 5.599, 0);
      releaseFrom(5, 5, edge);
      seconds(0.2);
      equal([a.quick, edge.hp, m.back], [true, 4, 1], '两次采样之间穿入命中圈');
    });

    check('频能逐跳积累、第五跳衰减、回程结算与接箭清零',()=>{
      const [near,far]=practiceTargets();
      input(' ',true);
      const hits=[];
      for(let hop=1;hop<=10;hop++){
        const enemy=a.goal,before=enemy.hp;
        a.x=enemy.x;a.y=enemy.y;hit();
        hits.push([before-enemy.hp,a.energy]);
      }
      equal(hits,[[2,1],[2,2],[2,3],[2,4],[1,5],[1,6],[1,7],[1,8],[1,8],[1,8]],'去程伤害和每次命中的频能');
      draw();
      equal([a.hops,document.getElementById('frequency').textContent,instruments['cast-tip'].textContent],
        [10,'频能 8/8','高频 · 松开召回'],'长连锁在封顶后继续计数');
      const healthBefore=[near.hp,far.hp];
      input(' ',false);seconds(.75);
      equal([near.hp,far.hp,m.back,a.state,a.energy,a.hops],[healthBefore[0]-6,healthBefore[1],1,'hand',0,0],'满频回程伤害为六，回手清零');
    });

    check('频能与强化跳、穿透、返刃及失真模块叠加',()=>{
      const [first,other]=practiceTargets([0,12]);
      input(' ',true);a.hops=4;a.energy=4;a.power=true;
      a.x=first.x;a.y=first.y;hit();
      equal([first.hp,a.hops,a.energy,hitstopRemaining],[45,5,5,.05],'第五跳先算双伤，再扣一点并顿帧');
      writeVoyage();
      const frozen=readVoyage();
      equal([frozen.state,frozen.data.battle.hitstopRemaining],['ready',.05],'顿帧中可保存剩余时间');
      a.pierce=true;
      const pierced=spawn(2,a.x+.15,a.y,0);
      const frozenAt=t;
      for(let step=0;step<12;step++)tick(simulationStep);
      equal(t,frozenAt,'强化跳冻结五十毫秒');
      tick(simulationStep);
      equal([pierced.hp,a.hops,a.energy,other.hp],[4,5,6,50],'余锋穿透攒频，跳数只在抵达主目标时增加');
      restoreVoyage(frozen);
      equal([a.energy,a.hops,hitstopRemaining],[5,5,.05],'读档回到同一命中与顿帧');
      for(const [modules,expected] of [[[15,20],10],[[18],0]]){
        const [crossed,anchor]=practiceTargets(modules);
        releaseFrom(anchor.x,anchor.y,crossed);a.energy=5;
        seconds(.75);
        equal([50-crossed.hp,a.energy],[expected,0],'奇数频能向下取整，保留失真回程规则');
      }
    });

    check('150 毫秒接箭边界、共鸣弹速与首击、长按普通连发',()=>{
      for(const [offset,perfect,freeze] of [[-.001,true,0],[0,true,0],[.001,false,0],[.001,false,.04]]){
        const [first,second]=practiceTargets();
        releaseFrom(p.x+.02,p.y,first);frames();
        // Place the real input between display frames, at the same offset on every refresh rate.
        hitstopRemaining=freeze;
        const pressAt=prev+(a.catchRemaining+offset-frameRemainder)*1000;
        input(' ',true,pressAt);
        equal([a.state,a.resonant,catchStreak],['out',perfect,perfect?1:0],'按键相对窗口截止 '+offset);
        tick(simulationStep);
        equal(Math.abs(dist(p,a)/simulationStep-(perfect?13:10))<1e-7,true,'去程速度');
        for(let step=0;step<360 && a.hops<2;step++)tick(simulationStep);
        equal([first.hp,second.hp],[perfect?46:48,48],'共鸣加伤仅作用于首击');
      }
      const [target]=practiceTargets();
      releaseFrom(p.x+.02,p.y,target);input(' ',true);
      for(let step=0;step<3;step++)tick(simulationStep);
      equal([a.state,a.resonant,catchStreak],['out',false,0],'回手前按住，只会普通再发');
    });

    check('共鸣连段、共振三秒、暂停和跨版本战斗存档',()=>{
      const [target]=practiceTargets();
      input(' ',true);
      for(let i=0;i<2;i++){recallPracticeShot();input(' ',true);}
      recallPracticeShot();
      const remaining=a.catchRemaining,clock=t;
      instruments.pause.click();seconds(1);
      equal([t,a.catchRemaining,catchStreak],[clock,remaining,2],'暂停不消耗接箭窗口');
      const slot=readVoyage();equal(slot.state,'ready','可保存接箭窗口');
      restoreVoyage(slot);syncClock();input(' ',true);
      equal([a.resonant,catchStreak,jumpReach(false),resonanceUntil-t],[true,0,5,3],'读档后第三次完美接箭激活共振');
      const extended=spawn(2,10.7,5,0);
      es=[es[0],extended];a.x=target.x;a.y=target.y;a.last=es[0];
      equal(next()===extended,true,'共振可连接 4.7 格外的敌人');
      a.energy=7;a.hops=9;writeVoyage();
      const flight=readVoyage();restoreVoyage(flight);
      equal([a.energy,a.hops,a.resonant,jumpReach(false)],[7,9,true,5],'飞行中读档保留频能、连跳和共振');
      t=resonanceUntil;
      equal([jumpReach(false),next()],[4,undefined],'三秒结束恢复基础半径');
      const legacy=JSON.parse(flight.raw),arrow=legacy.battle.arrow;
      for(const key of ['hops','energy','resonant','catchRemaining'])delete arrow[key];
      for(const key of ['hitstopRemaining','catchStreak','resonanceUntil'])delete legacy.battle[key];
      localStorage.setItem(voyageKey,JSON.stringify(legacy));
      restoreVoyage(readVoyage());
      equal([a.energy,a.hops,catchStreak,jumpReach(false)],[0,0,0,4],'旧 v2 战斗从零频能继续');
      arrow.energy=9;localStorage.setItem(voyageKey,JSON.stringify(legacy));
      equal(readVoyage().state,'invalid','拒绝越界的频能');
    });

    check('断拍重置连段，待援期间按下保留下一发共鸣',()=>{
      const targets=practiceTargets();input(' ',true);
      recallPracticeShot();input(' ',true);
      recallPracticeShot();seconds(.25);input(' ',true);
      equal([catchStreak,a.resonant],[0,false],'错过一次窗口后重新计数');
      recallPracticeShot();
      for(const enemy of targets)enemy.spawn=t+.3;
      input(' ',true);input(' ',false);input(' ',true);
      equal([a.state,a.resonant,catchStreak],['hand',true,1],'同一次接箭只能计一次共鸣');
      seconds(.4);
      equal([a.state,a.resonant,catchStreak],['out',true,1],'待援登场后发出已获得的共鸣箭');
    });

    check('命中、截频、引爆和清场慢镜头的反馈',()=>{
      const [enemy]=practiceTargets([6,3]);
      const walker=spawn(1,12,5,0),beforeX=walker.x;
      damage(walker,1,walker.x-1,walker.y);
      equal(Math.abs(walker.x-beforeX-.1)<1e-9,true,'普通命中将移动敌人击退 0.1 格');
      enemy.charge=enemy.interruptible=true;
      input(' ',true);a.x=enemy.x;a.y=enemy.y;hit();
      equal([hitstopRemaining,enemy.flashUntil>t,enemy.staggerUntil>t],[.06,true,true],'打断顿帧、闪白和僵直');
      hitstopRemaining=0;
      releaseFrom(enemy.x+1,enemy.y,enemy);tick(.1);
      equal([hitstopRemaining,arrowBursts.some(b=>b.kind==='detonate')],[.04,true],'回程引爆青环和四十毫秒顿帧');
      const [last,other]=practiceTargets();
      last.hp=2;other.hp=0;
      input(' ',true);
      for(let i=0;i<fps && phase==='play';i++)frames();
      equal([phase,document.body.dataset.phase,arrowBursts.some(b=>b.kind==='shatter'),panelButtons().length],
        ['end','clear',true,0],'最后一击先展示碎片并锁定奖励');
      const reward=readVoyage();
      equal([reward.state,reward.data.stage],['ready','reward'],'演出期间已保存未领奖励');
      seconds(.2);
      equal(clearTimeLeft>0&&endEffectTime<.08,true,'清场演出四分之一速');
      seconds(.3);
      equal([clearTimeLeft,panelButtons().length,crystals],[0,3,2],'只结算一次并显示选择');
      restoreVoyage(reward);
      equal([document.body.dataset.phase,panelButtons().length,crystals],['end',3,2],'中断演出也可直接领奖');
    });

    check('首领补位、避让与预警占位', () => {
      room(9);
      inv = Infinity; p.x = 8; p.y = 2.9;
      equal(living(9).length, 2, '初始中继器');
      for (const relay of living(9)) relay.hp = 0;
      seconds(2.5);
      const pair = living(9);
      equal(pair.map(e=>e.x).sort((x,y)=>x-y), [2,14], '玩家占住刷新点时避让');
      equal(pair.every(e=>e.spawn > t), true, '两座均在预警');
      seconds(8.5);
      equal(living(9).length, 2, '第二次自然重炮后仍只有两座');
      equal(pair.every(e=>living(9).includes(e)), true, '保留两座原有中继器');
      pair[0].hp = 0;
      seconds(6.9);
      const replacement = living(9).find(e=>e !== pair[1]);
      equal([living(9).length, living(9).includes(pair[1]), replacement?.spawn > t],
            [2, true, true], '仅补缺位的一座');
      boss.charge = false; boss.turn = 0; boss.next = t;
      frames();
      equal(living(9).length, 2, '预警期间重复请求仍只占一个槽位');
      inv=0;
      for(let cycle=0;cycle<70;cycle++){
        for(const relay of living(9))relay.hp=0;
        reinforceCore(boss);
      }
      writeVoyage();
      const longFight=readVoyage();
      equal(longFight.state,'ready','长时间核心战保留历次中继器的存档可读取');
      restoreVoyage(longFight);
      equal([es.includes(boss),living(9).length],[true,2],'读档后首领与两个中继器仍在同一波');
    });

    check('半血后按存活数补蜂', () => {
      room(9);
      inv = Infinity; boss.hp = 30;
      for (const relay of living(9)) relay.hp = 0;
      seconds(2.5);
      const bees = living(0);
      equal([boss.second, bees.length, living(9).length], [true, 2, 0], '半血重炮补蜂');
      bees[0].hp = 0;
      seconds(12);
      equal([living(0).length, living(0).includes(bees[1]), living(9).length], [2, true, 0], '只补一只蜂');
    });

    check('第 2 舱提前增援', () => {
      room(1);
      es[0].hp = 0; frames();
      equal(wave, 1, '两敌在场时等待');
      es[1].hp = 0; frames();
      equal([wave, es.length, es[2].hp > 0], [2, 5, true], '剩一敌时出两蜂');
    });

    check('天线井两波均有续跳蜂和侧翼追兵',()=>{
      room(2);
      for(const [i,expected] of [[[10.5,5],[1.5,2.1]],[[11,4.5],[14.5,1.5]]].entries()){
        const group=es.slice(-5),[bridge,flank]=group.slice(3);
        equal([wave,group.length,bridge.type,flank.type],[i+1,5,0,0],'每波三名原敌加两只侦察蜂');
        equal([[bridge.x,bridge.y],[flank.x,flank.y]],expected,'桥接点与交替侧翼的出生点');
        equal(group.slice(0,3).filter(e=>dist(e,bridge)<=4).length>=2,true,'桥接蜂位于两个原目标的续跳范围内');
        for(const enemy of group)enemy.hp=0;
        frames();
      }
      equal([phase,logs.length],['end',1],'第二波清场结算');
    });

    check('按航程密度生成编队',()=>{
      for(const cleared of [0,1,2,5,6,7,8])for(const [roomId,groups] of waves.entries()){
        for(const [i,group] of groups.entries()){
          const mirrored=runSeed===1, base=mirrored&&group.mirroredOpening?group.mirroredOpening:group.opening;
          const {opening,reserve}=planWave(roomId,i,cleared,mirrored), total=opening.length+reserve.length;
          equal(opening.slice(0,base.length),base,'保留原阵容及镜像变体');
          if(!group.support||cleared<2)equal([opening,reserve],[base,[]],'早期开场和首领战的原编成');
          else if(cleared<6)equal([total>=5&&total<=6,reserve.length],[true,0],'中段每波五至六架');
          else equal([total>=6&&total<=8,opening.length>=4&&opening.length<=5,reserve.length>0],[true,true,true],'后段分两批');
        }
      }
      room(4,2);equal([wave,es.length,waveReserve.length,rng],[1,5,0,runSeed],'中段密度，编队不消耗奖励随机数');
      room(0,8);equal([wave,es.length,waveReserve.length],[1,4,3],'登舰舱在高密度下分批增援');
    });

    check('剩两敌补入同波后备，读档不会漏发或重发',()=>{
      room(4,6);
      const meter=instruments['target-meter'],badge=instruments['wave-reserve'];
      equal([es.length,waveReserve.length,badge.textContent,badge.hidden,meter.getAttribute('aria-valuemax')],[4,2,'待援 2',false,'6'],'顶部提前显示预备队');
      es[0].hp=0;frames();
      equal([wave,waveReserve.length,es.length],[1,2,4],'还有三敌时等待');
      const [,x,y]=waveReserve[0];p.x=mirror?16-x:x;p.y=y;
      instruments.pause.click();
      const before=readVoyage();
      seconds(.3);equal([phase,es.length],['paused',4],'暂停不发增援');
      function deploy(){
        es[1].hp=0;frames();
        const arrivals=es.slice(4);
        equal([wave,waveReserve.length,arrivals.length,badge.hidden,meter.getAttribute('aria-valuenow')],[1,0,2,true,'4'],'两敌时只补本波，仪表连续');
        equal([dist(arrivals[0],p)>=2,arrivals.every(e=>e.spawn>t&&!live().includes(e))],[true,true],'入场避开玩家，预警期不可攻击');
        return arrivals.map(e=>[e.type,e.x,e.y,e.spawn]);
      }
      instruments.pause.click();syncClock();const expected=deploy();
      restoreVoyage(before);syncClock();equal(deploy(),expected,'补兵前读档后重现同批位置与预警时钟');
      writeVoyage();const after=readVoyage();restoreVoyage(after);syncClock();
      for(const enemy of es.slice(0,-1))enemy.hp=0;
      frames();equal([wave,es.length,waveReserve.length],[1,6,0],'预警期间读档不会重发');
      es.at(-1).hp=0;frames();equal([wave,es.length,waveReserve.length],[2,10,3],'第二波建立自己的后备');
      for(const enemy of es)enemy.hp=0;
      frames();equal([phase,wave,es.length,waveReserve.length],['play',2,13,0],'同帧清光首批仍要补兵');
      for(const enemy of es)enemy.hp=0;
      frames();equal([phase,logs.length,pendingReward?.kind],['end',1,'module'],'最后一批清完仅结算一次');
    });

    check('气闸廊待援优先于提前换波，战败优先于补兵',()=>{
      room(1,8);
      for(const e of es.slice(0,-1))e.hp=0;
      frames();equal([wave,es.length,waveReserve.length],[1,7,0],'剩一敌也先派本波后备');
      for(const e of es.slice(0,-1))e.hp=0;
      frames();equal([wave,es.length,es.filter(e=>e.hp>0).length,waveReserve.length],[2,11,5,4],'携带一名敌人进入第二波');
      for(const e of es.slice(0,-3))e.hp=0;
      frames();equal(waveReserve.length,4,'按全场剩余数判断增援');
      p.hp=0;es.at(-3).hp=0;frames();
      equal([phase,es.length,waveReserve.length,readVoyage().state],['end',11,0,'empty'],'战败当步不再派兵');
    });

    check('悬停时可等增援续跳，也可在预警中收箭',()=>{
      room(4,6);
      const [,x,y]=waveReserve[0],oldTarget=es[0];
      a={x:(mirror?16-x:x)+.55,y,state:'wait',last:oldTarget,heading:0,first:false,
        visited:new Set([oldTarget]),chain:new Set(),power:false};
      keys.add(' ');
      for(const e of es)e.hp=0;
      frames();
      const arriving=es.at(-2);
      seconds(.4);
      equal([a.state,a.visited.size,live().length],['wait',1,0],'预警中的增援不能充当跳板');
      writeVoyage();const warning=readVoyage();
      seconds(.65);
      equal([a.visited.has(arriving),a.visited.has(oldTarget),m.active+m.passive],[true,true,0],'同一次出手等到敌机实装后继续命中');
      restoreVoyage(warning);syncClock();input(' ',false);seconds(.75);
      equal([a.state,m.passive,es.at(-2).hp],['hand',1,hpTable[arriving.type]],'提前松手可放弃等待，正常回到手中');
    });

    check('旧版在战存档从下一波使用新密度',()=>{
      room(4,6);
      const legacy=JSON.parse(localStorage.getItem(voyageKey));
      delete legacy.battle.reserve;
      legacy.battle.enemies=legacy.battle.enemies.slice(0,3);
      localStorage.setItem(voyageKey,JSON.stringify(legacy));
      const slot=readVoyage();equal(slot.state,'ready','兼容没有后备字段的存档');
      restoreVoyage(slot);syncClock();equal([es.length,waveReserve.length],[3,0],'保留已开战的旧波次');
      for(const enemy of es)enemy.hp=0;
      frames();equal([wave,es.length,waveReserve.length],[2,7,3],'下一波按已清六舱的密度生成');
      writeVoyage();const damaged=JSON.parse(localStorage.getItem(voyageKey));
      damaged.battle.reserve=[[8,8,5]];
      localStorage.setItem(voyageKey,JSON.stringify(damaged));
      equal(readVoyage().state,'invalid','拒绝非法后备单位');
      localStorage.setItem(voyageKey,JSON.stringify({...damaged,version:1}));
      equal(readVoyage().state,'legacy','识别旧版十舱存档');
    });

    check('首舱真实输入与战斗时钟', () => {
      room(0);
      seconds(1);
      window.dispatchEvent(new KeyboardEvent('keydown', {key:' '}));
      seconds(2);
      equal([a.state, live().map(e=>e.type)], ['wait', [2]], '长按击破三蜂后悬停');
      window.dispatchEvent(new KeyboardEvent('keyup', {key:' '}));
      seconds(1);
      equal([a.state, m.passive, Math.round(t*1000)], ['hand', 1, 4000], '收箭与四秒战斗时间');
    });

    check('顶部目标血条、体力灯与发箭提示', () => {
      room(3);
      const meter=document.getElementById('target-meter');
      const read=id=>document.getElementById(id).textContent;
      equal([read('target-name'),meter.getAttribute('aria-valuemax')],['裂刃守卫','24'],'精英仪表');
      const guard=living(6)[0];
      guard.hp=17; p.hp=5; seconds(1);
      equal([meter.getAttribute('aria-valuenow'),read('life-value'),document.querySelectorAll('#life-pips .full').length],
        ['17','5/6',5],'受击后的血条与体力灯');
      input(' ',true);frames();equal(read('cast-tip'),'松开召回','去程提示');
      input(' ',false);draw();equal(read('cast-tip'),'哨箭返航','返航提示');
      room(8);
      equal([read('target-name'),document.getElementById('encounter').dataset.elite],['波次 1/3','false'],'普通舱切回波次');
    });

    check('横屏键盘四向移动', () => {
      room(0); p.x=8; p.y=5;
      for (const [letter,arrow,dx,dy] of [['w','ArrowUp',0,-1],['a','ArrowLeft',-1,0],['s','ArrowDown',0,1],['d','ArrowRight',1,0]]) {
        for(const key of [letter,arrow]){
          const {x,y}=p;
          keyboard(key,true); frames(); keyboard(key,false);
          equal([Math.sign(p.x-x),Math.sign(p.y-y)], [dx,dy], '横屏移动方向 '+key);
        }
      }
    });

    check('出航、开门与不能回头', () => {
      launchVoyage();
      for(const e of es)e.hp=0;
      frames();
      equal([phase,pendingReward.kind,pendingReward.options,crystals],['end','module',[0,3,6],2],'L1 清场：三个频段根模块，频晶 +2');
      panelButtons()[0].click();
      const start=chart.nodes[chart.start];
      equal([phase,doorway.kind,hallDoors.map(d=>d.key),hallDoors.map(d=>d.x)],['hub','exits',start.exits,[5,11]],'清场后顶部开出两扇门');
      equal(hallDoors.map(d=>d.kind),start.exits.map(id=>chart.nodes[id].type),'门牌标记与航图一致');
      equal(hallDoors.some(d=>d.key===chart.start),false,'不能回到已清的舱室');
      const right=hallDoors[1];
      right.button.click();arrive();
      equal([nodeId,route],[right.key,[chart.start,right.key]],'进入所选的门');
    });

    check('步行穿门、手动接管与暂停', () => {
      newRun(runSeed);syncClock();
      const door=hallDoors[0];
      p.x=door.x-.55;p.y=door.y+.15;
      input('d',true);seconds(.12);input('d',false);
      equal([phase,hall.entering],['hub',null],'从门前横穿不会误入');
      p.x=8;p.y=7.6;
      door.button.click();seconds(.15);
      input('d',true);frames();input('d',false);
      equal([phase,hall.target],['hub',null],'手动移动取消自动前往');
      door.button.click();seconds(.1);
      const position=[p.x,p.y,t];instruments.pause.click();seconds(.4);
      equal([phase,p.x,p.y,t],['paused',...position],'暂停冻结角色和舱门');
      instruments.pause.click();
      p.x=door.x;p.y=door.y+1.2;
      input('w',true);arrive();input('w',false);
      equal([phase,n,elapsed,logs.length],['play',0,0,0],'向上走进出航门，中转移动与战斗独立');
    });

    check('战败揭示航图并结算一半残响', () => {
      launchVoyage();
      const before=meta.echoes;runEchoes=11;
      p.hp=0;frames();
      equal([phase,revealed,readVoyage().state,meta.echoes-before,logs.length],['end',true,'empty',5,1],'战败：揭图、清档、残响减半');
      equal(panelButtons().map(b=>b.textContent),['查看航迹图','相同种子重开','新航次'],'结算操作');
      panelButtons()[0].click();
      equal([instruments.logbook.hidden,document.querySelectorAll('#route-map g').length],[false,chart.nodes.length],'航迹图揭示全部舱室');
      setBookOpen(false);
      panelButtons()[1].click();syncClock();seconds(.4);
      equal([phase,doorway.kind,route.length,health,logs.length,crystals],['hub','base',0,6,0,0],'同种子重开回到中转舱');
    });

    check('自动保存出口门与未领奖励',()=>{
      launchVoyage();
      for(const e of es)e.hp=0;frames();
      const reward=readVoyage(),oldButton=instruments.panel.querySelector('button');
      equal([reward.state,reward.data.stage,reward.data.reward.options,reward.data.crystals],['ready','reward',[0,3,6],2],'奖励与频晶已落盘');
      const randomState=rng;restoreVoyage(reward);oldButton.click();
      equal([phase,owned,rng,logs.length],['end',[],randomState,1],'读档不重抽奖励，旧按钮失效');
      panelButtons()[1].click();
      equal([phase,owned,crystals],['hub',[3],2],'领奖后开门');
      const target=hallDoors[0];
      target.button.click();syncClock();seconds(.2);
      window.onblur();
      const exits=readVoyage(),where=[p.x,p.y,t];
      equal([exits.state,exits.data.stage,exits.data.hall.target],['ready','hub',target.key],'暂停时保存出口与行走目标');
      restoreVoyage(exits);
      equal([phase,p.x,p.y,t,hall.target?.key],['hub',...where,target.key],'恢复行走位置与场景时钟');
      arrive();
      equal(route,[chart.start,target.key],'读档后照常穿门');
    });

    check('战斗读档复现飞行、回程去重和输入',()=>{
      room(0);seconds(1);input(' ',true);seconds(.35);
      keys.clear();writeVoyage();
      const flight=readVoyage();
      equal([flight.state,flight.data.stage],['ready','battle'],'自动存档可解码');
      const target=es.indexOf(a.goal),position=[p.x,p.y,a.x,a.y,t];
      function releaseAndFight(){
        input(' ',false);input('a',true);seconds(.2);input('a',false);
        return [a.state,a.x,a.y,p.x,p.y,t,m.back,es.map(e=>e.hp)];
      }
      const expected=releaseAndFight();
      restoreVoyage(flight);syncClock();
      equal([es.indexOf(a.goal),p.x,p.y,a.x,a.y,t],[target,...position],'哨箭和目标保持相同位置');
      equal(releaseAndFight(),expected,'恢复后的回程与原模拟一致');
      const surviving=es.find(e=>e.hp>0);
      a={x:4,y:4,state:'out',goal:surviving,last:surviving,visited:new Set([surviving]),chain:new Set([surviving]),heading:0};
      recall();a.hit.add(surviving);a.block.add(surviving);writeVoyage();
      const returning=readVoyage();restoreVoyage(returning);
      equal([a.state,a.hit.has(a.last),a.block.has(a.goal),a.visited.has(a.last),a.chain.has(a.goal)],['back',true,true,true,true],'复原同一敌人与各命中集合的引用');
    });

    check('损坏存档和其他页面的新存档',()=>{
      newRun(runSeed);
      const original=localStorage.getItem(voyageKey);
      localStorage.setItem(voyageKey,'{');
      equal([readVoyage().state,writeVoyage(),localStorage.getItem(voyageKey)],['invalid',false,'{'],'格式损坏可识别，旧页面不会覆盖');
      const damaged=JSON.parse(original);damaged.pilot=null;
      localStorage.setItem(voyageKey,JSON.stringify(damaged));
      equal(readVoyage().state,'invalid','无效场景不提供读取');
      localStorage.setItem(voyageKey,original);
    });

    check('盲航航图满足生成约束', () => {
      const total=fps===rates[0]?300:30;
      let fallback=0;
      for(let s=runSeed*5000;s<runSeed*5000+total;s++){
        const sample=generateChart(s,0);
        equal(chartProblems(sample),[],'种子 '+s+' 的航图约束');
        if(sample.attempt<0)fallback++;
        equal(JSON.stringify(generateChart(s,0)),JSON.stringify(sample),'同种子同航图');
        equal([sample.nodes[sample.start].type,sample.nodes[sample.prep].type,sample.nodes[sample.boss].type,sample.steps],['battle','prep','boss',7],'固定节点');
        equal(sample.nodes.every(node=>node.exits.length<=2&&(node.type==='boss'||node.exits.length>=1)),true,'每舱一到两扇门');
      }
      equal(fallback,0,'不需要退回示例航图');
      equal(chartProblems(exampleChart(0)),[],'策划案示例航图满足约束');
    });

    check('商店：购买、读档与离开', () => withExampleChart(() => {
      newRun(runSeed);
      route=[chart.start,2];nodeId=2;crystals=13;
      enterNode(5);
      equal([phase,pendingReward.kind,pendingReward.stock.length],['end','shop',3],'商店进三件模块');
      equal(pendingReward.stock.every(item=>item.price>=4),true,'第三层按常规价格进货');
      const item=pendingReward.stock[0];
      panelButtons()[0].click();
      equal([crystals,owned.includes(item.id),pendingReward.stock[0].sold,panelButtons()[0].disabled],[13-item.price,true,true,true],'购买扣频晶，已售出不可再买');
      writeVoyage();const saved=readVoyage();
      equal(saved.state,'ready','商店中途可存档');
      restoreVoyage(saved);
      equal([pendingReward.kind,pendingReward.stock[0].sold,crystals,owned.includes(item.id)],['shop',true,13-item.price,true],'读档后保留已售与余额');
      panelButtons().at(-1).click();
      equal([phase,hallDoors.map(d=>d.key),route],['hub',[8],[chart.start,2,5]],'离开商店后只开一扇门');
    }));

    check('第二层商店的两频晶特价、旧货架、购买与补货',()=>{
      newRun(0);syncClock(); // Seed zero offers a shop at the first fork.
      hallDoors[0].button.click();arrive();
      for(const enemy of es)enemy.hp=0;frames();panelButtons()[0].click();
      hallDoors.find(door=>door.kind==='shop').button.click();arrive();
      equal([currentNode().layer,crystals],[2,2],'只携带首舱收入进店');
      const stock=pendingReward.stock,index=stock.findIndex(item=>item.price===2);
      equal([stock.filter(item=>item.price===2).length,cardKind(stock[index].id),panelButtons()[index].disabled],[1,'basic',false],'满血也能买一件基础模块');
      const old=JSON.parse(readVoyage().raw);
      old.reward.stock[index].price=4;
      localStorage.setItem(voyageKey,JSON.stringify(old));
      restoreVoyage(readVoyage());
      equal([pendingReward.stock[index].price,panelButtons()[index].textContent.includes('2 频晶')],[2,true],'旧档在原货位按折后价展示');
      const item=pendingReward.stock[index];panelButtons()[index].click();
      restoreVoyage(readVoyage());
      equal([crystals,owned.includes(item.id),pendingReward.stock[index].sold,panelButtons()[index].disabled],[0,true,true,true],'实扣两频晶，读档保留售出状态');
      equal(pendingReward.stock.some(entry=>!entry.sold && entry.price===2),false,'已售的折扣不会转移到第二件商品');
      crystals=4;showReward();panelButtons().at(-2).click();
      equal([crystals,pendingReward.stock.filter(entry=>entry.price===2 && !entry.sold).length],[2,1],'重新进货也保留一个两频晶货位');
    });

    check('事件：失真回波、航标与回声探路', () => withExampleChart(() => {
      newRun(runSeed);
      route=[chart.start];nodeId=chart.start;
      enterNode(2);
      equal([phase,pendingReward.kind,pendingReward.story],['end','story',0],'事件门后是失真回波');
      panelButtons()[0].click();
      equal([health,owned.filter(id=>cardKind(id)==='distortion').length,pendingReward.kind],[4,1,'notice'],'吸收回波：失去 2 体力，获得一个失真模块');
      echoCharges=1;
      panelButtons()[0].click();
      equal([phase,hallDoors.map(d=>d.key),echoCharges,exitsEcho],['hub',[4,5],0,true],'截获的航标用在下一次开门');
      equal(hallDoors.map(d=>d.status.textContent.includes('门后')),[true,true],'门牌多显示一层');
      writeVoyage();restoreVoyage(readVoyage());
      equal([hallDoors.map(d=>d.status.textContent.includes('门后')),echoCharges],[[true,true],0],'读档后探路结果不变，也不重复消耗');
    }));

    check('修理与整备：回复与强化', () => withExampleChart(() => {
      newRun(runSeed);
      route=[chart.start,1,3];nodeId=3;setHealth(3);
      enterNode(6);
      equal(pendingReward.kind,'repair','维修站');
      panelButtons()[0].click();
      equal([health,phase,hallDoors.map(d=>d.key)],[6,'hub',[9]],'回复 3 体力后开门');
      route.push(9);nodeId=9;owned=[12,12];
      enterNode(12);
      equal([pendingReward.kind,panelButtons()[0].disabled],['prep',true],'整备舱：满血时不能回复');
      panelButtons()[2].click();
      equal(pendingReward.kind,'upgrade','进入强化');
      panelButtons()[0].click();
      equal([level(12),phase,hallDoors.map(d=>[d.key,d.kind])],[3,'hub',[[13,'boss']]],'穿甲尖强化到 3 级，门后是首领');
    }));

    check('精英词缀：加固、迅捷、召集', () => {
      room(10,0,'elite',{affix:'加固'});
      const armored=es.find(e=>e.elite);
      equal([armored.type,armored.elite,armored.maxHp,armored.hp,armored.ward],[4,'加固',24,24,1],'精英盾甲机：三倍体力并带护盾');
      equal(document.getElementById('target-name').textContent,'加固盾甲机','顶部仪表显示精英词缀');
      damage(armored,5,armored.x-1,armored.y);
      equal([armored.hp,armored.ward],[24,0],'加固挡下第一次伤害');
      damage(armored,5,armored.x-1,armored.y);
      equal(armored.hp,19,'护盾破碎后正常受伤');
      room(12,0,'elite',{affix:'迅捷'});inv=Infinity;
      const swift=es.find(e=>e.elite);
      seconds(1.4);
      const from={x:swift.x,y:swift.y},since=t;
      seconds(.5);
      equal(Math.abs(dist(from,swift)-1.15*1.4*(t-since))<.02,true,'迅捷：移速 +40%');
      room(12,0,'elite',{affix:'召集'});inv=Infinity;
      const bees=()=>es.filter(e=>e.type===0).length,before=bees();
      seconds(5.5);
      equal(bees(),before+2,'召集：四秒后带来两只侦察蜂');
    });

    check('首领：二阶段、清弹与破绽', () => {
      room(3,0,'boss');inv=Infinity;
      equal([boss.type,boss.boss,boss.maxHp,boss.phase,document.getElementById('encounter').dataset.phases],[6,true,60,1,'2'],'裂刃守卫首领版');
      seconds(1.5);
      shots.push({x:8,y:7,angle:0,speed:1});
      boss.hp=30;frames();
      equal([boss.phase,boss.shieldUntil>t,shots.length],[2,true,0],'半血进入二阶段并清掉子弹');
      const hp=boss.hp;damage(boss,5,boss.x,boss.y);
      equal(boss.hp,hp,'换阶段演出期间无敌');
      seconds(1.6);
      owned=[6];boss.charge=true;boss.interruptible=true;boss.immune=0;
      a={x:boss.x,y:boss.y+1,state:'out',goal:boss,first:true,visited:new Set(),chain:new Set(),power:false,heading:0};
      hit();
      equal([boss.breach>t,boss.charge],[true,false],'截频打断后出现破绽');
      const mark=boss.hp;damage(boss,2,boss.x,boss.y);
      equal(boss.hp,mark-3,'破绽期间伤害 +1');
    });

    check('首领待领奖励读档后恰好入账四十残响',()=>{
      newRun(runSeed);
      route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);
      runEchoes=13;
      const balance=meta.echoes;
      enterNode(chart.boss);syncClock();boss.hp=0;frames();
      const reward=readVoyage();
      equal([reward.state,reward.data.reward.final,runEchoes,meta.echoes],['ready',true,48,balance],'首领奖励先进入本次航次，保留待领奖状态');
      restoreVoyage(reward);
      const claim=panelButtons()[0];claim.click();claim.click();
      equal([meta.echoes-balance,runEchoes,crystals,readVoyage().state],[13+40,13+40,5,'empty'],'35 首领奖励与 5 清舱奖励各发一次');
    });

    check('挑战：达成与失败', () => {
      room(0,0,'challenge',{rule:'无伤'});
      for(const e of es)e.hp=0;frames();
      equal([pendingReward.kind,crystals,pendingReward.options.length,pendingReward.options.every(id=>cardKind(id)!=='basic')],['module',3,3,true],'无伤达成：稀有模块与频晶');
      room(0,0,'challenge',{rule:'无伤'});
      m.hurt=1;for(const e of es)e.hp=0;frames();
      equal([pendingReward.kind,crystals],['notice',0],'受伤后挑战失败，没有奖励');
      panelButtons()[0].click();
      equal(phase,'hub','失败后照常继续');
      room(0,0,'challenge',{rule:'限时'});
      t=challengeTime+.5;for(const e of es)e.hp=0;frames();
      equal(pendingReward.kind,'notice','超时挑战失败');
    });

    check('盲航全程、首领与同种子重开', () => {
      function pickChoice() {
        const buttons=panelButtons(), kind=pendingReward.kind;
        if(kind==='shop')return buttons.slice(0,3).find(b=>!b.disabled)||buttons.at(-1);
        if(kind==='prep')return buttons[2].disabled?buttons.at(-1):buttons[2];
        return buttons.find(b=>!b.disabled);
      }
      function clearRun() {
        const snapshot=[];
        hallDoors[0].button.click();arrive();
        for(let guard=0;guard<150 && !(phase==='end'&&!pendingReward);guard++){
          if(phase==='play'){
            for(const e of es)e.hp=0;
            frames();
          }else if(phase==='end'){
            const pick=pickChoice();
            snapshot.push([nodeId,pendingReward.kind,panelButtons().map(b=>b.textContent+(b.disabled?'×':'')),pick.textContent]);
            pick.click();
          }else{
            snapshot.push([nodeId,hallDoors.map(d=>[d.key,d.kind,d.status.textContent])]);
            hallDoors.at(-1).button.click();arrive();
          }
        }
        equal([phase,pendingReward,revealed],['end',null,true],'航次结束');
        return snapshot;
      }
      newRun(runSeed);syncClock();
      const first=clearRun();
      equal([route.length,chart.nodes[route.at(-1)].type,readVoyage().state],[chart.steps,'boss','empty'],'每层只经过一个舱室，最后击败首领');
      equal(document.querySelector('#panel').textContent.includes('外环航道已打通'),true,'首领胜利');
      panelButtons()[1].click();syncClock();
      equal([seed,phase,doorway.kind,route.length,owned.length,crystals],[runSeed,'hub','base',0,0,0],'同种子重开');
      equal(clearRun(),first,'同种子重开后的航线、门牌与奖励一致');
      if (referenceRuns.has(runSeed)) equal(first, referenceRuns.get(runSeed), '跨帧率的航线与奖励一致');
      else referenceRuns.set(runSeed, first);
    });
  }
  return report;
}

function runCombatRegressions() {
  // Authored two-wave rooms, seven-layer maps and fixed shop seeds predate the relay.
  const legacyRun=key=>newRun(key,undefined,0,true,24);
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
      localStorage.removeItem(voyageKey);localStorage.removeItem(trainingKey);localStorage.removeItem(metaKey);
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
    function launchVoyage(rules=currentBossRules) {
      newRun(runSeed,undefined,0,true,rules);syncClock();
      equal([phase,doorway.kind,hallDoors.map(d=>d.key)],['hub','base',['launch']],'中转舱只有出航门');
      hallDoors[0].button.click();arrive();
      equal([phase,n,t,route],['play',sectorPlans[0].openingRoom,0,[chart.start]],'仅在穿过出航门后进入 L1 战斗');
    }
    // Start one of the room layouts directly, outside the route, at a given density.
    function room(index,density=0,type='battle',extra={}) {
      legacyRun(runSeed);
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
    const restockButton=()=>panelButtons().find(button=>button.textContent.startsWith('重新进货'));
    const smithButton=type=>panelButtons().find(button=>button.textContent.startsWith(type+'箭'));
    function returnRoom(modules) {
      room(5);
      es = [];
      wave = waves[n].length;
      owned = modules;
    }
    function releaseFrom(x, y, goal, hops=0) {
      a = {x, y, state:'out', goal, hops, visited:new Set(), heading:0};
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

    function dodgeThreeShots(start,stop){
      for(let count=1;count<=3;count++){
        waitFor(()=>es[0].charge,'红色虚线锁定第 '+count+' 发');
        const from=p.x,angle=es[0].angle;
        start(count%2?1:-1);waitFor(()=>Math.abs(p.x-from)>1.6,'侧移出线');stop();
        equal(es[0].angle,angle,'瞄准后不再追踪');
        waitFor(()=>training.dodged===count,'弹体离场才计入躲避');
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
      equal([owned,m.back],[[],2],'回程真实命中，躲弹不需要模块');
      waitFor(()=>training.missed===1,'站定会中弹');
      equal([training.dodged,p.hp,m.hurt],[0,6,0],'未躲开不扣血也不记成功');
      dodgeThreeShots(dir=>keyboard(dir===1?'d':'a',true),()=>{keyboard('a',false);keyboard('d',false);});
      equal(localStorage.getItem(trainingKey),'completed','完成第四步即记为完成');
      if(trialMode==='random')equal(sampleValue('training.'+training.sample.id).result,'completed','训练结果可在结算前导出');
      equal([training.dodged,meta.echoes,readVoyage().state],[3,0,'empty'],'训练无奖励，不占用航次槽');
      keyboard(' ',false);waitFor(()=>!training,'训练结束后进入中转舱');
      equal([phase,seed,route,owned,health,crystals,runEchoes,readVoyage().data.stage],
        ['hub',runSeed,[],[],6,0,0,'hub'],'新航次从原种子开始，临时模块与战斗状态清空');
    });

    for(const rotated of [false,true])check((rotated?'竖持横屏':'原生横屏')+'双指训练、摇杆四向与侧移躲弹',()=>{
      const stick=document.getElementById('stick');
      // The hidden fixture has no layout or hardware pointers. Exercise the real pointer handlers.
      const point=(element,type,id,x=50,y=50)=>element.dispatchEvent(new PointerEvent(type,{
        pointerType:'touch',pointerId:id,clientX:x,clientY:y,bubbles:true,cancelable:true
      }));
      stick.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
      stick.setPointerCapture=playCanvas.setPointerCapture=()=>{};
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
        point(playCanvas,'pointerdown',1);
        equal([a.state,keys.has(' ')],['out',true],'触碰战场即发射');
        point(playCanvas,'pointerdown',9);point(playCanvas,'pointerup',9);
        equal(keys.has(' '),true,'额外的触点不会召回第一根手指发出的箭');
        waitFor(()=>training.step===1,'按住战场三连跳');
        point(playCanvas,'pointercancel',1);seconds(.25);
        equal([training.step,a.state,keys.has(' ')],[1,'wait',false],'系统取消触摸不会代替玩家召回');
        point(playCanvas,'pointerdown',2);point(playCanvas,'pointerup',2);waitFor(()=>training.step===2,'再次轻按并松开召回');
        point(playCanvas,'pointerdown',3);waitFor(()=>training.targets.length===2,'等待引导蜂悬停');
        point(stick,'pointerdown',4);point(stick,'pointermove',4,rotated?50:82,rotated?82:50);
        waitFor(()=>p.x>=10.95,'向横屏画面右侧推动摇杆走到接箭圈');
        point(stick,'pointerup',4);
        equal([a.state,keys.has(' ')],['wait',true],'松开摇杆时另一根手指仍按住战场');
        point(playCanvas,'pointerup',3);waitFor(()=>training.step===3,'抬手召回完成双穿');
        point(playCanvas,'pointerdown',5);seconds(.2);point(playCanvas,'pointerup',5);
        equal([a.state,training.completedAt],['hand',null],'躲弹时不能用发箭跳过训练');
        dodgeThreeShots(dir=>point(stick,'pointerdown',4,rotated?50:50+32*dir,rotated?50+32*dir:50),()=>point(stick,'pointerup',4));
        waitFor(()=>!training,'触控完成训练并出航');
        equal([phase,owned,meta.echoes],['hub',[],0],'训练模块和奖励不会带入航次');
        hall.near=hallDoors[0];
        point(playCanvas,'pointerdown',7);point(playCanvas,'pointerup',7);
        equal([hall.target,keys.has(' ')],[null,false],'在门边点空地不会进舱或发箭');
      }finally{
        delete stick.getBoundingClientRect;delete stick.setPointerCapture;delete playCanvas.setPointerCapture;
        stick.style.removeProperty('--screen-rotated');
      }
    });

    check('键鼠与触屏切换时，以最后一个仍按住的输入为准',()=>{
      firstTraining();
      const point=(type,device='mouse',button=0)=>playCanvas.dispatchEvent(new PointerEvent(type,{
        pointerType:device,pointerId:device==='mouse'?8:9,button,bubbles:true,cancelable:true
      }));
      playCanvas.setPointerCapture=()=>{};
      try{
        for(const button of [1,2]){point('pointerdown','mouse',button);point('pointerup','mouse',button);}
        equal([a.state,keys.has(' ')],['hand',false],'鼠标中键和右键不发箭');
        point('pointerdown');
        equal([usingTouchInput(),a.state,keys.has(' ')],[false,'out',true],'普通桌面左键直接发箭');
        point('pointerdown','touch');
        equal([usingTouchInput(),trainingPrompt.textContent.includes('战场')],[true,true],'手指切换摇杆和训练提示');
        point('pointerup');keyboard(' ',true);
        equal([usingTouchInput(),trainingPrompt.textContent.includes('空格'),playCanvas.getAttribute('aria-label').includes('WASD')],[false,true,true],'键盘即时切回键鼠提示');
        point('pointercancel','touch');point('lostpointercapture','touch');
        waitFor(()=>a.state==='wait','另一来源取消时仍可按住空格完成连跳');
        equal([keys.has(' '),m.system,m.passive],[true,0,0],'仍按住时不重复召回');
        keyboard(' ',false);
        equal([a.state,keys.has(' '),m.passive],['back',false,1],'最后一个输入松开只召回一次');
      }finally{delete playCanvas.setPointerCapture;}
    });

    check('训练失误重试、失焦暂停和单靶通关',()=>{
      firstTraining();
      keyboard(' ',true);waitFor(()=>a.hops===1,'只命中第一只蜂');keyboard(' ',false);
      waitFor(()=>training.missed===0,'提前收箭重置连跳练习');
      equal(es.filter(enemy=>enemy.hp>0).length,3,'三只训练蜂已复位');
      keyboard(' ',true);waitFor(()=>training.step===1,'完成连跳');
      window.onblur();const at=t;seconds(.5);
      equal([phase,training.step,a.state,t],['paused',1,'wait',at],'失焦不能代替悬停收箭');
      instruments.pause.click();syncClock();keyboard(' ',true);keyboard(' ',false);
      waitFor(()=>training.step===2,'主动召回完成第二步');
      keyboard(' ',true);waitFor(()=>training.targets.length===2,'两台靶机到位');
      keyboard(' ',false);
      waitFor(()=>a.state==='hand' && !training.targets.length,'回程完全错过后恢复靶阵');
      equal([training.step,training.missed],[2,0],'未命中仍可重试');
      keyboard(' ',true);waitFor(()=>training.targets.length===2,'再次生成靶机');
      p.x=10.25;p.y=8.6; // This return intersects just one of the two dummies.
      keyboard(' ',false);
      waitFor(()=>training.step===3,'单靶即可通过');
      equal(m.back,1,'确实只穿过一台');
      trainingSkip.click();
      equal([phase,owned,readVoyage().state],['hub',[],'ready'],'未通过也可随时跳过');
    });

    check('新航次普通舱的弹速与双穿收益，旧规则和其他难度隔离',()=>{
      const targets=practiceTargets();
      const baseRules=bossRulesVersion;
      const speed=(rules,layer,level)=>{
        bossRulesVersion=rules;encounter.layer=layer;silenceLevel=level;
        volley({...targets[0],angle:0},1,0,5);
        return shots.pop().speed;
      };
      equal([speed(4,3,0),speed(5,3,0),speed(5,4,0),speed(5,3,1)],[5,4.5,5,5],'只减速外环常规前三层');
      silenceLevel=0;bossRulesVersion=5;
      const third=spawn(2,4,5,0);third.hp=third.maxHp=50;
      releaseFrom(12,5,targets[0],1);
      const hit=(from,to)=>{a.x=to;hitReturningEnemies(from,5);};
      hit(12,8);equal([a.sweepFirst===targets[1],a.sweepPaid],[true,undefined],'记录首个受伤的目标');
      a=unpackArrow(packArrow(),es);hit(8,2);
      equal([targets[1].hp,targets[0].hp,third.hp,a.sweepPaid],[48,47,48,true],'只有第二名目标额外受伤');
      equal(archiveFacts.has('achievement/sweep'),archiveEnabled,'双穿成就与固定试玩隔离');
      bossRulesVersion=4;releaseFrom(12,5,targets[0],1);hit(12,2);
      equal([targets[1].hp,targets[0].hp,third.hp],[46,45,46],'旧普通舱不追加伤害');
      bossRulesVersion=baseRules;
    });
    check('训练舱每步可跳过，记住选择后直接出航',()=>{
      for(let step=0;step<4;step++){
        firstTraining();setTrainingStep(step);
        const attempt=training.sample;
        trainingSkip.click();
        equal([training,phase,localStorage.getItem(trainingKey),owned,health],[null,'hub','skipped',[],6],'第 '+(step+1)+' 步跳过');
        if(attempt)equal(sampleValue('training.'+attempt.id).result,'skipped','跳过与成功完成分开');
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
      panelButtons().find(b=>b.textContent==='查看战报').click();
      equal([document.getElementById('log-title').textContent,document.getElementById('voyage-report').hidden,
        document.getElementById('training-report').textContent.includes(trainingTitles[training.step]),instruments.logbook.hidden],
        ['训练战报',true,true,false],'重练暂停可查看本次训练，旧航次的记录收起');
      instruments['log-close'].click();
      equal([phase,instruments.panel.hidden,localStorage.getItem(voyageKey)],['paused',false,before.raw],'查看训练战报后回到暂停菜单，保留原存档');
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

    check('主菜单优先继续有效航次并保留存档详情与新开入口',()=>{
      launchVoyage();const saved=readVoyage();showMainMenu();
      equal([$('#menu-continue').hidden,$('#menu-start').classList.contains('primary'),$('#menu-load').hidden],
        [false,false,false],'可读存档突出继续航次');
      $('#menu-continue').click();
      equal([phase,seed,route,t],['play',saved.data.seed,saved.data.route,saved.data.time],'直接恢复原战斗');
      showMainMenu();$('#menu-start').click();
      equal([slotAction,readVoyage().raw],['replace',saved.raw],'新航次仍有覆盖确认');
      localStorage.removeItem(voyageKey);showMainMenu();
      equal([$('#menu-continue').hidden,$('#menu-start').classList.contains('primary')],[true,true],'空槽恢复开始游戏');
    });

    check('飞行中松手计主动，暂停、失焦和触控取消只计系统一次',()=>{
      for(const cause of ['松手','暂停','失焦','取消']){
        launchVoyage();tickUntil(()=>firstTarget(),'首舱敌人就位');
        keyboard(' ',true);equal(a.state,'out','同一去程时刻');
        if(cause==='松手')keyboard(' ',false);
        if(cause==='暂停')instruments.pause.click();
        if(cause==='失焦')window.dispatchEvent(new Event('blur'));
        if(cause==='取消'){input(' ',false,undefined,false);window.onblur();}
        const manual=cause==='松手';
        equal([a.state,m.active,m.passive,m.system,a.deliberate],['back',+manual,0,+!manual,manual],cause);
        writeVoyage();const slot=readVoyage();
        equal(slot.state,'ready','回程中可保存');restoreVoyage(slot);
        equal([m.active,m.passive,m.system],[+manual,0,+!manual],'续航不重复计算');
      }
    });

    check('随机试玩按浏览器与航次导出训练、真实时间及收箭，续玩和重复导出可去重',()=>{
      if(trialMode!=='random'){equal(sampleExport.hidden,true,'其他入口不采集随机样本');return;}
      firstTraining();const intro=training.sample.id;trainingSkip.click();
      hallDoors[0].button.click();arrive();tickUntil(()=>firstTarget(),'进首舱');
      const id=voyageId,started=trialDraft.startedAt;
      input(' ',true);instruments.pause.click();const slot=readVoyage();restoreVoyage(slot);
      equal([voyageId,trialDraft.startedAt,sampleValue('run.'+id).recalls.system],[id,started,1],'暂停快照属于原航次');
      p.hp=0;tick(simulationStep);
      const ended=sampleValue('run.'+id);
      equal([ended.won,ended.endedAt>=started,ended.recalls],[false,true,{active:0,passive:0,system:1}],'战败结算不重加本舱');
      newRun(runSeed);const nextId=voyageId;
      showMainMenu();showJournal();
      const answer=document.getElementById('door-reason');
      answer.value='体力低，先修理';answer.dispatchEvent(new Event('input'));
      const exports=[],download=downloadReportText;
      try{
        downloadReportText=(_,contents)=>exports.push(JSON.parse(contents));sampleExport.click();sampleExport.click();
      }finally{downloadReportText=download;}
      const sample=exports[0],attempt=sample.training.find(row=>row.id===intro),again=sample.runs.find(row=>row.id===nextId);
      equal([sample.playerId===exports[1].playerId,sample.runs.filter(row=>row.id===id).length,attempt.practice,attempt.result],
        [true,1,false,'skipped'],'稳定试玩编号、唯一航次和首次引导结果');
      equal([sample.format,sample.build,attempt.build,again.build,sample.doorAnswers.find(v=>v.build===trialBuild)?.text],
        ['whistle-arrow-random-v2',trialBuild,trialBuild,trialBuild,'体力低，先修理'],'开局版本、训练和可选回答随正式入口导出');
      equal([again.startedAt>=ended.endedAt,again.endedAt,sample.visits.some(v=>v.build===trialBuild && v.day===sampleDay(started))],
        [true,null,true],'未结算的新航次及访问日也能导出');
      equal(ended.doors.map(d=>[d.sector,d.options.length,d.chosen,d.battle.won,d.after.hp]),[['外环',1,0,false,0]],'真实单门、受击和战败结算在同一行');
      equal(again.doors.map(d=>[d.options.length,d.chosen,d.battle,d.after]),[[1,null,null,null]],'新航次待选门保留空结果');
      const old=JSON.parse(slot.raw);delete old.trialDraft.startedAt;
      equal(restoreVoyage(savedSlot(JSON.stringify(old))),true,'升级前的战斗快照可以续玩');
      equal(trialDraft.startedAt,undefined,'早期存档不补造开局时间');
    });

    check('收箭机会按发射去重，松手即时复核，直接命中跨存档结算',()=>{
      if(trialMode!=='random')return;
      launchVoyage();t=1;es=[];p.x=8;p.y=9;
      spawn(0,8,7.8,0,true);spawn(2,8,5.4,0,true);
      const goal=spawn(2,11,3,0,true);
      input(' ',true);Object.assign(a,{x:8,y:3,first:false,hops:1,energy:1,goal});
      sampleFlightWindows();observeRecallWindow([a]);
      const both={any:1,near:1,multi:1},zero={any:0,near:0,multi:0};
      writeVoyage();const outgoing=readVoyage(),id=voyageId;
      const progress=()=>randomTrialSample().runs.find(r=>r.id===id).doors[0];
      equal([progress().battle,progress().recallWindows.casts,progress().recallWindows.offered],[null,1,both],'途中 JSON 含本舱，窗口去重');
      input(' ',false,undefined,false);equal(m.recallWindows.taken,zero,'系统召回排除');
      restoreVoyage(savedSlot(outgoing.raw));es[0].x=13;es[1].x=13;input(' ',false);
      equal(m.recallWindows.taken,zero,'错过窗口再松手单列为未使用');
      restoreVoyage(savedSlot(outgoing.raw));input(' ',false);
      equal(m.recallWindows.taken,both,'一个时机可同时解围和双穿');
      tickUntil(()=>a.firstWindowHit,'回程先扫到炮台');writeVoyage();const returning=readVoyage();
      equal(m.recallWindows.hit,zero,'只命中远处一台还没有兑现');
      es[0].x=13;tickUntil(arrowsHome,'追兵离开回程线');equal(m.recallWindows.hit,zero,'预览命中和实际伤害分开');
      equal(restoreVoyage(savedSlot(returning.raw)),true,'回程可以中途续玩');
      tickUntil(arrowsHome,'续玩后扫到追兵');equal(m.recallWindows.hit,both,'同一发命中两类窗口各一次');
      for(const e of es)e.hp=0;tick(simulationStep);
      equal([progress().battle.won,progress().recallWindows.hit],[true,both],'结算将同一舱的采样写回原行');
      launchVoyage();t=1;es=[];p.x=8;p.y=9;voyageArrow='双生';twinArrow={...p,state:'hand'};
      spawn(1,8,7.8,0,true);const far=spawn(2,12,3,0,true);
      input(' ',true);
      for(const shaft of [a,twinArrow])Object.assign(shaft,{x:8,y:3,first:false,hops:1,energy:1,goal:far});
      input(' ',false);tickUntil(arrowsHome,'两支箭先后扫过同一追兵');
      const nearOnly={any:1,near:1,multi:0};
      equal([m.recallWindows.casts,m.recallWindows.offered,m.recallWindows.taken,m.recallWindows.hit],
        [1,nearOnly,nearOnly,nearOnly],'双生合算一次，同一目标受击两次不能算双穿');
      equal([m.active,m.effectiveRecalls],[1,1],'双生两箭命中仍为一发有效收箭');
    });

    check('随机试玩随存档更新 JSON，结算一次下载一份，可以关闭',()=>{
      if(trialMode!=='random'){equal(sampleJsonOption.parentElement.hidden,true,'其他入口隐藏试玩开关');return;}
      const download=downloadReportText,files=[];
      try{
        downloadReportText=(name,text)=>files.push({name,sample:JSON.parse(text)});
        localStorage.removeItem(samplePrefix+autoJsonKey);openOptions();
        equal([sampleJsonOption.parentElement.hidden,sampleJsonOption.checked],[false,true],'默认开启');
        document.getElementById('options-back').click();
        launchVoyage();const first=voyageId,findFirst=()=>JSON.parse(testTrialJson).runs.find(run=>run.id===first);
        equal([findFirst().endedAt,files.length],[null,0],'开局已有本机 JSON，无下载');
        tickUntil(()=>firstTarget(),'首舱出靶');input(' ',true);instruments.pause.click();
        equal([findFirst().recalls.system,files.length],[1,0],'暂停存档刷新同一份样本');
        const before=testTrialJson,slot=readVoyage();
        localStorage.setItem(voyageKey,'other tab');
        equal([writeVoyage(),testTrialJson===before],[false,true],'失去航次槽不能覆盖 JSON');
        localStorage.setItem(voyageKey,slot.raw);
        openOptions(true);sampleJsonOption.click();document.getElementById('options-back').click();instruments.pause.click();
        p.hp=0;tick(simulationStep);equal([testTrialJson===before,files.length],[true,0],'关闭后结算保留旧副本且无下载');
        sampleExport.click();equal(files.pop().sample.runs.find(run=>run.id===first).won,false,'关闭后仍能手动导出新结果');
        showMainMenu();openOptions();equal(sampleJsonOption.checked,false,'重新打开设置保留选择');
        sampleJsonOption.click();document.getElementById('options-back').click();
        for(const won of [false,true]){
          launchVoyage();const id=voyageId;
          endVoyage(won);showVoyageResult(won);
          const rows=files[0].sample.runs.filter(run=>run.id===id);
          equal([files.length,files[0].name.endsWith(id+'.json'),rows.length,rows[0].won,rows[0].endedAt!==null],
            [1,true,1,won,true],'胜败结算重试也只下载一次，文件已有最终结果');
          equal(JSON.parse(testTrialJson).runs.find(run=>run.id===id),rows[0],'本机 JSON 同步结算');
          files.length=0;
        }
      }finally{storeSample(autoJsonKey,false);downloadReportText=download;}
    });

    check('在线随机试玩把同一份累计记录提交给组织者，结算补交，可以关闭',()=>{
      if(trialMode!=='random'){equal([trialUploadActive(),uploadOption.parentElement.hidden],[false,true],'其他入口不提交');return;}
      const send=sendTrialUpload,sent=[];
      try{
        sendTrialUpload=(text,closing)=>{sent.push({sample:JSON.parse(text),closing});return Promise.resolve(true);};
        localStorage.removeItem(samplePrefix+uploadKey);uploadOption.checked=true;
        launchVoyage();const id=voyageId;flushTrialUpload();
        const first=sent.pop();
        equal([sent.length,first.closing,first.sample.format,first.sample.runs.find(run=>run.id===id)?.endedAt],
          [0,false,'whistle-arrow-random-v2',null],'开局存档后提交含本航次的累计记录');
        flushTrialUpload();equal(sent.length,0,'没有新记录时不重复提交');
        tickUntil(()=>firstTarget(),'首舱出靶');p.hp=0;tick(simulationStep);flushTrialUpload(true);
        const ended=sent.pop();
        equal([ended.closing,ended.sample.playerId,ended.sample.runs.find(run=>run.id===id).won],[true,first.sample.playerId,false],
          '战败结算后补交最终结果，试玩编号不变');
        uploadOption.click();launchVoyage();flushTrialUpload();
        equal([uploadOption.checked,trialUploadActive(),sent.length],[false,false,0],'关闭后不再提交');
        uploadOption.click();flushTrialUpload();
        equal([sent.length,sent[0]?.sample.runs.some(run=>run.id===voyageId)],[1,true],'重新打开后补交最新记录');
      }finally{sendTrialUpload=send;localStorage.removeItem(samplePrefix+uploadKey);uploadOption.checked=true;}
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
        [10,usingTouchInput()?'频能 8/8 · 高频 · 松开召回':'频能 8/8','高频 · 松开召回'],'长连锁在封顶后继续计数');
      const healthBefore=[near.hp,far.hp];
      input(' ',false);seconds(.75);
      equal([near.hp,far.hp,m.back,a.state,a.energy,a.hops],[healthBefore[0]-6,healthBefore[1],1,'hand',0,0],'满频回程伤害为六，回手清零');
    });

    check('穿甲尖按箭型与形态的基础去程伤害逐级相加',()=>{
      const [target]=practiceTargets();
      for(const [type,form,rank,hp] of [
        ['标准',0,0,48],['标准',0,1,47.6],['标准',0,2,47.2],['标准',0,3,46.8],
        ['双生',0,1,48.8],['双生',2,1,47.6],['静默',1,1,46.4]
      ]){
        voyageArrow=type;voyageForm=form;owned=Array(rank).fill(12);target.hp=50;
        strikeOutbound(target,true,p,{first:true});
        equal(target.hp,hp,type+'形态 '+form+'、穿甲尖 '+rank+' 级实际扣血');
      }
      const [first]=practiceTargets([12,19]);
      input(' ',true);a.resonant=true;landMainHit(a,first);
      equal(first.hp,43.6,'尖啸和共鸣首击各自追加固定 2 点');
      const [fifth]=practiceTargets([12]);
      input(' ',true);a.hops=4;landMainHit(a,fifth);
      equal(fifth.hp,48.6,'第五次普通主命中造成 1.4');
    });

    check('双生穿甲尖的五次命中恰好击破 6 血，护盾和易伤保留小数',()=>{
      const [target,shielded]=practiceTargets([12]);
      voyageArrow='双生';twinArrow={...a};input(' ',true);
      target.hp=6;
      for(const arrow of [a,twinArrow,a,twinArrow,a])landMainHit(arrow,target);
      equal([target.hp,target.defeatedAt,m.damage5],[0,t,6],'两支箭各按 1.2 扣血，第五击击破');
      shielded.resonanceShield=2;shielded.tunedUntil=t+2;
      strikeOutbound(shielded,true,p,{first:true});
      equal([shielded.resonanceShield,shielded.hp,m.damage5],[.2,50,6],'易伤后 1.8 点被盾吸收');
      strikeOutbound(shielded,true,p,{first:true});
      equal([shielded.resonanceShield,shielded.hp,m.damage5],[0,48.4,7.6],'第二击穿盾扣 1.6，前五秒伤害只计血量');
    });

    if(trialMode==='random')check('旧版随机试玩续档沿用开局时的穿甲尖数值',()=>{
      practiceTargets([12]);trialDraft.build='2026-12-09.3';writeVoyage();
      const old=readVoyage();newRun(runSeed);restoreVoyage(old);
      input(' ',true);landMainHit(a,es[0]);
      equal([trialDraft.build,es[0].hp,moduleDescription(moduleCatalog[12]),rewardMagnitude(moduleCatalog[12])],
        ['2026-12-09.3',47,'每级去程伤害 +1。','基础去程伤害 3 → 4'],'旧航次扣血、牌面和升级预览一致');
      const [fresh]=practiceTargets([12]);input(' ',true);landMainHit(a,fresh);
      equal([trialDraft.build,fresh.hp],[trialBuild,47.6],'新航次使用当前版本及每级 20%');
    });

    check('频能与强化跳、穿透、返刃及失真模块叠加',()=>{
      const [first,other]=practiceTargets([0,12]);
      input(' ',true);a.hops=4;a.energy=4;a.power=true;
      a.x=first.x;a.y=first.y;hit();
      equal([first.hp,a.hops,a.energy,hitstopRemaining],[46.2,5,5,.05],'第五跳先算双伤，再扣一点并顿帧');
      writeVoyage();
      const frozen=readVoyage();
      equal([frozen.state,frozen.data.battle.hitstopRemaining],['ready',.05],'顿帧中可保存剩余时间');
      a.pierce=true;
      const pierced=spawn(2,a.x+.15,a.y,0);
      const frozenAt=t;
      for(let step=0;step<12;step++)tick(simulationStep);
      equal(t,frozenAt,'强化跳冻结五十毫秒');
      tick(simulationStep);
      equal([pierced.hp,a.hops,a.energy,other.hp],[4.6,5,6,50],'余锋穿透攒频，跳数只在抵达主目标时增加');
      restoreVoyage(frozen);
      equal([es[0].hp,level(12),a.energy,a.hops,hitstopRemaining],[46.2,1,5,5,.05],'读档保留小数血量、模块等级与顿帧');
      for(const [modules,expected] of [[[12,15,20],10],[[12,18],0]]){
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

    check('共鸣连段、三连共鸣三秒、暂停和跨版本战斗存档',()=>{
      const [target]=practiceTargets();
      input(' ',true);
      for(let i=0;i<2;i++){recallPracticeShot();input(' ',true);}
      recallPracticeShot();
      const remaining=a.catchRemaining,clock=t;
      instruments.pause.click();seconds(1);
      equal([t,a.catchRemaining,catchStreak],[clock,remaining,2],'暂停不消耗接箭窗口');
      const slot=readVoyage();equal(slot.state,'ready','可保存接箭窗口');
      restoreVoyage(slot);syncClock();input(' ',true);
      equal([a.resonant,catchStreak,jumpReach(false),resonanceUntil-t],[true,0,5,3],'读档后第三次完美接箭激活三连共鸣');
      const extended=spawn(2,10.7,5,0);
      es=[es[0],extended];a.x=target.x;a.y=target.y;a.last=es[0];
      equal(next()===extended,true,'三连共鸣可连接 4.7 格外的敌人');
      a.energy=7;a.hops=9;writeVoyage();
      const flight=readVoyage();restoreVoyage(flight);
      equal([a.energy,a.hops,a.resonant,jumpReach(false)],[7,9,true,5],'飞行中读档保留频能、连跳和三连共鸣');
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
      equal([phase,pendingReward.kind,pendingReward.options,crystals],['end','module',[0,3,6],2],'L1 清场：三个基础频段模块，晶币 +2');
      panelButtons()[0].click();
      const start=chart.nodes[chart.start];
      const positions=start.exits.length===3?[3,8,13]:[5,11];
      equal([phase,doorway.kind,hallDoors.map(d=>d.key),hallDoors.map(d=>d.x)],['hub','exits',start.exits,positions],'清场后顶部各门与航图一致');
      equal(hallDoors.map(d=>d.kind),start.exits.map(id=>chart.nodes[id].type),'门牌标记与航图一致');
      equal(hallDoors.some(d=>d.key===chart.start),false,'不能回到已清的舱室');
      const right=hallDoors.at(-1);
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
      const reportButton=panelButtons().find(b=>b.textContent==='查看战报');
      reportButton.click();seconds(.4);
      equal([phase,p.x,p.y,t,instruments.logbook.hidden,instruments.panel.hidden,document.getElementById('voyage-report').hidden],
        ['paused',...position,false,true,false],'中转舱暂停期间可查看航次战报，角色和时钟保持暂停');
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      equal([phase,instruments.logbook.hidden,instruments.panel.hidden,reportButton.getAttribute('aria-expanded')],
        ['paused',true,false,'false'],'一次 Esc 只收起战报');
      instruments.pause.click();
      p.x=door.x;p.y=door.y+1.2;
      input('w',true);arrive();input('w',false);
      equal([phase,n,elapsed,logs.length],['play',0,0,0],'向上走进出航门，中转移动与战斗独立');
    });

    check('战败揭示航图并结算一半残响', () => {
      launchVoyage();
      const before=meta.echoes;runEchoes=11;
      const fixture=document.querySelector('#results + div');
      fixture.hidden=false;
      let focusedRetry;
      try{
        p.hp=0;frames();
        focusedRetry=document.activeElement===panelButtons()[0];
      }finally{fixture.hidden=true;}
      equal([phase,revealed,readVoyage().state,meta.echoes-before,logs.length],['end',true,'empty',5,1],'战败：揭图、清档、残响减半');
      equal(panelButtons().map(b=>b.textContent),['相同种子重开','查看航迹图','新航次'],'结算操作');
      equal(focusedRetry,true,'战败后聚焦同种重开');
      panelButtons()[1].click();
      equal([instruments.logbook.hidden,document.querySelectorAll('#route-map g').length],[false,chart.nodes.length],'航迹图揭示全部舱室');
      setBookOpen(false);
      panelButtons()[0].click();syncClock();seconds(.4);
      equal([phase,doorway.kind,route.length,health,logs.length,crystals],['hub','base',0,6,0,0],'同种子重开回到中转舱');
    });

    check('商店和维修门显示当前收益，预览不推进抽货随机数',()=>{
      const fixed=trialMode==='recall';
      newRun(runSeed,undefined,0,true,21);const before=rng,target={id:1,layer:2,type:'shop',exits:[]};
      equal(bossRulesVersion,fixed?0:21,'固定试玩沿用原航线，旧版航次使用规则 21');
      crystals=7;
      equal(exitSpec(target,false).status,'持有 7 晶币 · 特价 2','二层特价');
      silenceLevel=5;target.layer=4;
      const special=!fixed && runSeed===0?' · 首件特卖 −2':'';
      equal(exitSpec(target,false).status,'持有 7 晶币 · 普通模块 5'+special,'静默价位与首件特卖预告');
      target.type='repair';setHealth(capacity());
      equal(exitSpec(target,false).status,'满血 · 可强化模块','满血可进门强化');
      setHealth(capacity()-1);
      equal(exitSpec(target,false).status,'回复 1 体力 / 强化','回复量按实际缺血量');
      equal(rng,before,'预览不会改变货架');
      newRun(runSeed);crystals=7;target.type='shop';target.layer=2;
      equal([roomVersion,bossRulesVersion],fixed?[0,0]:[1,currentBossRules],'按入口选择开局规则');
      equal(exitSpec(target,false).status,fixed?'持有 7 晶币 · 特价 2':'特价 2 起 · 可购买','二层商店门牌');
      silenceLevel=5;target.layer=4;crystals=1;
      const price=!fixed && runSeed===0?3:5;
      equal(exitSpec(target,false).status,fixed?'持有 1 晶币 · 普通模块 5':
        (runSeed===0?'特卖':'模块')+' '+price+' 起 · 差 '+(price-1)+' 晶币','静默价位与新版首件特卖差额');
      target.type='repair';setHealth(capacity());
      equal(exitSpec(target,false).status,fixed?'满血 · 可强化模块':'维修 / 领取遗物','满血时的维修门提示');
      equal(rng,before,'查看商店和维修门后随机状态不变');
      target.type='shop';
      equal(Math.min(...shopArrival(target).stock.map(i=>shopPrice(i.price))),price,'进店首批货架与预告一致');
    });

    check('致命弹幕在旧档和新档中均可正确结算',()=>{
      for(const legacy of [false,true]){
        launchVoyage();setHealth(1);if(m.sortie)m.sortie.plate=0;
        volley({type:2,x:p.x,y:p.y,angle:0,charge:true,action:'点射'},1,0,5);
        if(legacy){delete shots[0].sourceType;delete shots[0].attack;}
        writeVoyage();const slot=readVoyage();equal(slot.state,'ready','带飞行中子弹的航次能保存');
        restoreVoyage(slot);tick(simulationStep);
        equal(phase,'end','子弹命中结算');
        const cause=legacy?'弹幕':'脉冲炮台 · 点射';
        equal(m.fatalHit,cause,'致命攻击按可用来源显示');
        equal(instruments.panel.textContent.includes('致命一击：'+cause),true,'结算有死因');
      }
    });

    check('自动保存出口门与未领奖励',()=>{
      launchVoyage();
      for(const e of es)e.hp=0;frames();
      const reward=readVoyage(),oldButton=instruments.panel.querySelector('button');
      equal([reward.state,reward.data.stage,reward.data.reward.options,reward.data.crystals],['ready','reward',[0,3,6],2],'奖励与晶币已落盘');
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
      equal([crystals,owned.includes(item.id),pendingReward.stock[0].sold,panelButtons()[0].disabled],[13-item.price,true,true,true],'购买扣晶币，已售出不可再买');
      writeVoyage();const saved=readVoyage();
      equal(saved.state,'ready','商店中途可存档');
      restoreVoyage(saved);
      equal([pendingReward.kind,pendingReward.stock[0].sold,crystals,owned.includes(item.id)],['shop',true,13-item.price,true],'读档后保留已售与余额');
      panelButtons().at(-1).click();
      equal([phase,hallDoors.map(d=>d.key),route],['hub',[8],[chart.start,2,5]],'离开商店后只开一扇门');
    }));

    check('第二层商店的两晶币特价、旧货架、购买与补货',()=>{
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
      equal([pendingReward.stock[index].price,panelButtons()[index].textContent.includes('2 晶币')],[2,true],'旧档在原货位按折后价展示');
      const item=pendingReward.stock[index];panelButtons()[index].click();
      restoreVoyage(readVoyage());
      equal([crystals,owned.includes(item.id),pendingReward.stock[index].sold,panelButtons()[index].disabled],[0,true,true,true],'实扣两晶币，读档保留售出状态');
      equal(pendingReward.stock.some(entry=>!entry.sold && entry.price===2),false,'已售的折扣不会转移到第二件商品');
      crystals=4;showReward();restockButton().click();
      equal([crystals,pendingReward.stock.filter(entry=>entry.price===2 && !entry.sold).length],[2,1],'重新进货也保留一个两晶币货位');
    });

    check('试玩选牌记录随航次恢复，购买、重绘和同牌补货分别计数',()=>withExampleChart(()=>{
      newRun(runSeed,undefined,0,true,27);
      owned=[0,3];crystals=12;route=[chart.start,2];nodeId=2;
      const originalRoll=rollStock;
      try{
        rollStock=()=>[22,12,13].map(id=>({id,price:id===22?6:4,sold:false}));
        enterNode(5);
        const first=readVoyage();
        equal(first.state,'ready','首次呈现已随航次保存');
        restoreVoyage(first);setBookOpen(true);
        equal(document.getElementById('trial-report').hidden,!trialMode,'试玩入口显示观察记录');
        setBookOpen(false);
        panelButtons()[0].click();panelButtons()[1].click();restoreVoyage(readVoyage());
        restockButton().click();restoreVoyage(readVoyage());
        equal([crystals,pendingReward.stock.map(item=>item.id)],[0,[22,12,13]],'同一批商品重新上架');
        panelButtons().at(-1).click();
        if(!trialMode){
          equal([trialDraft,'trialDraft' in readVoyage().data],[null,false],'正式航次无试玩字段');
          return;
        }
        equal(trialDraft.offers.map(row=>[row.offered,row.available,row.picked,row.closed]),[
          [[22,12,13],[22,12,13],[22,12],true],[[22,12,13],[],[],true]
        ],'购买两件、存取档和重绘只计一屏，补货单独记录当时买得起的模块');
        equal(trialDraftText().includes('出现双频 2 屏，可选 1 屏，实际选取 1 屏'),true,'选取率可排除买不起的货架');
        for(const prior of [undefined,{partial:false,offers:[{source:'商店',offered:[999]}]}]){
          const legacy=JSON.parse(first.raw);legacy.trialDraft=prior;
          localStorage.setItem(voyageKey,JSON.stringify(legacy));
          restoreVoyage(readVoyage());
          equal([pendingReward.kind,trialDraft.partial,trialDraft.offers.length,trialDraft.offers[0].picked],
            ['shop',true,1,[]],'缺少有效记录的旧试玩档从当前牌面接续');
        }
        newRun(runSeed);
        equal([trialDraft.partial,trialDraft.offers],[false,[]],'相同种子重开独立计数');
      }finally{rollStock=originalRoll;}
    }));

    check('试玩门牌快照、改选、穿门读档、限时结算和旧档接续',()=>{
      legacyRun(6);threatVersion=1;owned=[0];route=[chart.start,1];nodeId=1;setHealth(4);crystals=7;openExits();
      if(!trialMode){equal('trialDraft' in readVoyage().data,false,'正式航次不写试玩门牌');return;}
      const last=()=>trialDraft.doors.at(-1);
      equal([last().chosen,last().hp,last().crystals,last().options.map(o=>o.threat)],[null,4,7,['限时',null]],'门打开时记录两个实际门牌和资源');
      equal(last().options.map(o=>o.kind),['battle','event'],'保留候选门型以便按类型汇总');
      equal(trialDoorText().includes('结果未知'),true,'保留未知事件的公开线索');
      const lastCount=trialDraft.doors.length;
      hallDoors[1].button.click();writeVoyage();const openSlot=readVoyage();restoreVoyage(openSlot);
      equal([trialDraft.doors.length,last().chosen],[lastCount,null],'尚在自动走门时可读回或改选');
      hallDoors[0].button.click();arrive();restoreVoyage(readVoyage());
      equal([last().chosen,last().battle,trialDoorText().includes('主动进入威胁 1 次')],[3,null,true],'只记实际进入的门');
      t=61;hurt();finish();const settled=readVoyage();equal(settled.state,'ready','待领奖的战报可读');
      restoreVoyage(settled);const decision=last();
      equal([decision.battle.seconds,decision.battle.hurt,decision.battle.won,decision.battle.reward.includes('普通舱奖励')],[61,1,true,true],'选中的门带回超时奖励、用时和有效受击');
      panelButtons()[0].click();equal([decision.after.hp,decision.after.crystals,decision.after.echoes-decision.echoes],[3,9,5],'领奖后记录离舱资源');
      equal(trialDoorText().includes('取得 '+moduleCatalog[owned.at(-1)].name),true,'门记录关联实领模块');
      const old=JSON.parse(openSlot.raw);delete old.trialDraft.doors;delete old.trialDraft.doorsPartial;old.trialDraft.note='原说明';
      restoreVoyage(savedSlot(JSON.stringify(old)));
      equal([trialDraft.partial,trialDraft.doorsPartial,trialDraft.note,trialDraft.doors.length],[false,true,'原说明',1],'旧档保留选牌数据，从当前可见门牌开始记录');
      hallDoors[1].button.click();arrive();
      equal(trialDoorText().includes('威胁可避开 1 次，主动进入威胁 0 次'),true,'避开威胁也进入分母');
    });
    check('事件：失真回波、航标与回声探路', () => withExampleChart(() => {
      newRun(runSeed);
      route=[chart.start];nodeId=chart.start;
      enterNode(2);
      equal([phase,pendingReward.kind,pendingReward.story],['end','story',0],'事件门后是失真回波');
      const choices=[...pendingReward.options];
      equal(new Set(choices).size,2,'展示两张不同失真和各自代价');
      restoreVoyage(readVoyage());
      equal(pendingReward.options,choices,'读档保留相同两张');
      panelButtons()[0].click();
      equal([health,owned.filter(id=>cardKind(id)==='distortion').length,pendingReward.kind],[4,1,'notice'],'吸收回波：失去 2 体力，获得一个失真模块');
      if(trialMode)equal(trialDraft.offers.map(row=>[row.source,row.offered,row.picked,row.closed]),
        [['失真回波',choices,[choices[0]],true]],'事件的选项与实际取得一起保存');
      echoCharges=1;
      panelButtons()[0].click();
      equal([phase,hallDoors.map(d=>d.key),echoCharges,exitsEcho],['hub',[4,5],0,true],'截获的航标用在下一次开门');
      equal(hallDoors.map(d=>d.status.textContent.includes('门后')),[true,true],'门牌多显示一层');
      writeVoyage();restoreVoyage(readVoyage());
      equal([hallDoors.map(d=>d.status.textContent.includes('门后')),echoCharges],[[true,true],0],'读档后探路结果不变，也不重复消耗');
    }));

    check('修理与整备：回复与强化', () => withExampleChart(() => {
      newRun(runSeed,undefined,0,true,27);
      route=[chart.start,1,3];nodeId=3;setHealth(3);
      enterNode(6);
      equal(pendingReward.kind,'repair','维修站');
      panelButtons()[0].click();
      equal([health,phase,hallDoors.map(d=>d.key)],[6,'hub',[9]],'回复 3 体力后开门');
      route.push(9);nodeId=9;owned=[12,12];
      enterNode(12);
      equal([pendingReward.kind,pendingReward.next],['module','prep'],'先选模块再使用整备服务');
      const offered=[...pendingReward.options];
      restoreVoyage(readVoyage());
      equal(pendingReward.options,offered,'重开仍见同一屏整备奖励');
      panelButtons()[0].click();
      equal([pendingReward.kind,panelButtons()[0].disabled],['prep',true],'整备舱：满血时不能回复');
      panelButtons()[2].click();
      equal(pendingReward.kind,'upgrade','进入强化');
      equal(panelButtons()[0].textContent.includes('基础去程伤害 2.8 → 3.2'),true,'强化三级前预览本箭型实际伤害');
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
      equal(bees(),before+(roomVersion?0:2),'首轮召集依航次版本计时');
      if(roomVersion){seconds(4);equal(bees(),before+2,'召集进场八秒后带来两只侦察蜂');}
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

    check('旧 v2 首领奖励只领取一次，四十残响随航次跃迁',()=>{
      legacyRun(runSeed);
      rewardHistory=newRewardHistory();
      route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);
      runEchoes=13;
      const balance=meta.echoes;
      enterNode(chart.boss);syncClock();boss.hp=0;frames();
      const reward=readVoyage();
      equal([reward.state,reward.data.reward.kind,runEchoes,meta.echoes],['ready','module',48,balance],'未经整备领卡的航次仍有末舱选项');
      const legacy=JSON.parse(reward.raw);delete legacy.rewardHistory;delete legacy.completedRoutes;delete legacy.voyageId;
      legacy.reward.final=true;
      localStorage.setItem(voyageKey,JSON.stringify(legacy));
      equal(readVoyage().state,'ready','旧 v2 末舱没有翻牌记录也可续玩');
      restoreVoyage(readVoyage());
      const claim=panelButtons()[0];claim.click();claim.click();
      equal([owned.length,meta.echoes-balance,runEchoes,crystals,readVoyage().state,doorway.kind],[1,0,13+40,5,'ready','warp'],'卡、35 首领奖励和 5 清舱奖励各发一次');
      restoreVoyage(readVoyage());hallDoors[0].button.click();arrive();
      equal([sector,nodeId,owned.length,runEchoes,meta.echoes],[1,chart.start,1,53,balance],'旧存档的奖励带入船坞');
    });

    check('挑战：达成与失败', () => {
      room(0,0,'challenge',{rule:'无伤'});
      for(const e of es)e.hp=0;frames();
      equal([pendingReward.kind,crystals,pendingReward.options.length,pendingReward.options.some(id=>moduleCatalog[id].quality!=='common')],['module',3,3,true],'无伤达成：至少一张稀有或传说与三枚晶币');
      room(0,0,'challenge',{rule:'无伤'});
      m.hurt=1;for(const e of es)e.hp=0;frames();
      equal([pendingReward.kind,crystals],['notice',0],'受伤后挑战失败，没有奖励');
      panelButtons()[0].click();
      equal(phase,'hub','失败后照常继续');
      room(0,0,'challenge',{rule:'限时'});
      t=challengeTime+.5;for(const e of es)e.hp=0;frames();
      equal(pendingReward.kind,'notice','超时挑战失败');
    });

    check('模块图鉴、品质上限、箭型与失真门槛',()=>{
      const tally=(pool,field,values)=>values.map(value=>pool.filter(c=>c[field]===value).length);
      equal(tally(moduleCatalog,'quality',['common','rare','legendary']),[25,29,10],'完整品质预算');
      equal(moduleRoots.map(root=>moduleCatalog.filter(c=>c.roots.length===1 && c.roots[0]===root).length),[12,12,12],'三个单频各十二张');
      equal([cards.length,...tally(moduleCatalog,'kind',['dual','basic','utility','distortion','exclusive'])],[64,9,6,2,3,8],'实装与完整名额');
      equal(moduleCatalog.every((card,id)=>card.id===id) && cards.every(card=>moduleCatalog[card.id]===card),true,'扩池后仍使用永久编号');
      equal(tally(sectorCards(1),'quality',['common','rare','legendary']),[19,18,9],'初始船坞品质名额');
      equal(tally(cards,'quality',['common','rare','legendary']),[25,29,10],'全解锁品质名额');
      equal(['标准','重鸣','双生'].flatMap(type=>[[],tuningIds].flatMap(tunings=>[0,1].map(s=>sectorCards(s,tunings,type).length))),
        [40,46,45,51,40,46,45,51,40,46,45,51],'三种箭在外环与船坞的初始及全解锁牌池');
      equal(tally(sectorCards(0),'quality',['common','rare','legendary']),[17,17,6],'标准箭初始外环品质名额');
      equal(moduleRoots.map(root=>cards.filter(c=>c.roots.length===1 && c.roots[0]===root).length),[12,12,12],'全解锁每系十二张');
      equal([canTakeModule(moduleCatalog[31],[0,20]),canTakeModule(moduleCatalog[20],[0,31])],[false,false],'悬停强化与立即召回双向互斥');
      equal([canTakeModule(moduleCatalog[22],[0]),canTakeModule(moduleCatalog[22],[0,3]),canTakeModule(moduleCatalog[22],[0,3,22])],[false,true,false],'双根解锁且不重复');
      equal([canTakeModule(moduleCatalog[26],[3,18]),canTakeModule(moduleCatalog[26],[3,0,22,18]),canTakeModule(moduleCatalog[18],[3,26])],[false,true,false],'失真与雪崩的入池条件双向成立');
      equal([canTakeModule(moduleCatalog[54],[],'标准'),canTakeModule(moduleCatalog[54],[],'双生')],[false,true],'箭型专属隔离');
      const history={screens:0,seenLegendary:false};
      for(const [roll,quality] of [[.08,'legendary'],[.30,'rare'],[.80,'common']]){
        const ids=drawModules(cards,[0],'normal',()=>roll,history,0);
        equal([new Set(ids).size,moduleCatalog[ids[0]].quality,ids.some(id=>id===3||id===6)],[3,quality,true],'固定单屏品质且留有第二个根');
        equal(ids.filter(id=>moduleCatalog[id].quality==='legendary').length<=1,true,'每屏最多一张传说');
      }
      const prep=missed=>drawModules(cards,[0],'prep',()=>.31,{screens:2,seenLegendary:!missed});
      equal([moduleCatalog[prep(true)[0]].quality,moduleCatalog[prep(false)[0]].quality],['legendary','rare'],'整备补偿仅在此前未见传说时触发');
    });

    check('三套联动从外环选牌，经两条船坞分岔实战击破蜂群母舰',()=>{
      function clearWithArrow(strafe=false){
        for(let step=0;step<240*60 && phase==='play';step++){
          if(strafe && step%720===360){
            const right=step%1440===1080;
            input('d',right);input('a',!right);
          }
          if(a.state==='hand')input(' ',true);
          if(a.state==='wait' || (a.state==='out' && a.hops>=4))input(' ',false);
          tick(simulationStep);
        }
        equal([phase,p.hp>0],['end',true],'用发箭、收箭和走位清场 '+names[n]);
      }
      const fixtures=[
        {seed:38,path:[0,2,4,8,10,11,12],picks:[0,'repair',3,26,16,22],pair:[22,26]},
        {seed:9,path:[0,1,3,7,9,11,12],picks:[0,'repair',6,'shop',25,23],pair:[23,25]},
        {seed:9,path:[0,2,4,8,10,11,12],picks:[3,'shop',6,14,27,24],pair:[24,27]}
      ];
      for(const fixture of fixtures){
        newRun(fixture.seed);
        roomVersion=0;bossRoster=null;bossRulesVersion=0;chart=voyageChart(0);rewardHistory=newRewardHistory();
        hallDoors[0].button.click();arrive();
        voyagePoolVersion=2;threatVersion=0; // Published 53-card routes and their original reward odds.
        for(const [step,pick] of fixture.picks.entries()){
          equal(nodeId,fixture.path[step],'已穿过本层正确的门');
          if(phase==='play'){
            clearWithArrow(true);
            restoreVoyage(readVoyage());
          }
          if(typeof pick==='number'){
            equal(pendingReward.kind,'module','清舱或整备后亮牌');
            const wanted=panelButtons().find(b=>b.dataset.module===String(pick));
            equal(wanted?.dataset.quality,moduleCatalog[pick].quality,'固定种子上可通过牌面选取 '+moduleCatalog[pick].name);
            if(fixture.pair.includes(pick) && fixture.pair.some(id=>has(id))){
              equal(!!wanted.querySelector('.combo'),true,'第二张会说明当前持有的配合');
            }
            wanted.click();
            if(pendingReward?.kind==='prep')panelButtons().at(-1).click();
          }else{
            equal(pendingReward.kind,pick,'沿途服务舱类型');
            panelButtons().at(-1).click();
          }
          const door=hallDoors.find(d=>d.key===fixture.path[step+1]);
          equal(Boolean(door),true,'前往下一舱的门已开启');
          door.button.click();arrive();
        }
        equal([encounter.type,...fixture.pair.map(id=>has(id)),rewardHistory.prepClaimed],['boss',true,true,true],'带两张卡进入首领');
        equal(logs.filter(line=>line.includes('构筑成形')).length,1,'战报记录联动首次成形舱位');
        const balance=meta.echoes,before=runEchoes;
        const legend=fixture.pair[1];
        if(legend===27){
          // Hit the guard just before its windup; recall from the escort behind it.
          tickUntil(()=>t>=boss.next-.62,'等待首领即将进入蓄力');
        }else if(legend===25)tickUntil(()=>boss.charge,'等待可打断的呼援');
        else tickUntil(()=>live().includes(boss),'首领和两只护卫登场');
        input(' ',true);
        if(legend===27){
          tickUntil(()=>a.hops>=2 && boss.charge,'去程挂标后越过首领');
          input(' ',false);
          tickUntil(()=>m.breaks===1,'从后方召回触发标截');
          equal(boss.tunedUntil>t+1.9,true,'这次回程打断重新开启定频');
        }else if(legend===25){
          tickUntil(()=>m.breaks===1,'首击截断呼援');
          equal([m.boosts,arrowBursts.filter(b=>b.kind==='splitRay').length],[1,2],'截跃在本次出箭启动超频');
        }else{
          tickUntil(()=>a.hops===4,'借两架护卫连跳后折回首领');
          equal([m.boosts,a.avalancheUsed],[1,true],'跃标在去程启动雪崩');
        }
        equal(rewardHistory.activated.includes(legend),true,'选来的传说已经实战触发');
        clearWithArrow();
        equal(boss.hp<=0,true,'通过真实出箭、接箭和召回击破首领');
        equal(pendingReward.kind,'notice','从整备带卡打首领只领取已有奖励');
        restoreVoyage(readVoyage());
        const button=panelButtons()[0];button.click();button.click();
        equal([meta.echoes,runEchoes,doorway.kind,hallDoors.map(d=>d.key)],[balance,before+40,'warp',['warp']],'残响随航次，门只开一次');
        const carried=[owned.slice(),health,crystals,runEchoes,rng],trail=route.slice();
        hallDoors[0].button.click();syncClock();waitFor(()=>hall.entering?.key==='warp','走进跃迁门');
        writeVoyage();const gate=readVoyage();equal(gate.state,'ready','正在穿门可存档');
        restoreVoyage(gate);arrive();
        equal([sector,n,route,completedRoutes],[1,13,[0],[trail]],'穿门读档只进入一次船坞');
        equal([owned,health,crystals,runEchoes,rng],carried,'模块体力晶币残响和抽卡序列完整继承');
        equal([a.state,m.breaks,m.damage5,Object.keys(m.firstUse).length],['hand',0,0,0],'新战斗的时钟和飞箭已复位');
        tickUntil(()=>live().length>0,'蜂群已入场');input(' ',true);tickUntil(()=>a.hops>=2,'打穿蜂群');
        writeVoyage();const battle=readVoyage();
        equal(battle.state,'ready','船坞交战档可读');
        const broken=JSON.parse(battle.raw);broken.completedRoutes[0].pop();
        equal(validVoyage(broken),false,'缺少外环首领的跨区档无效');
        const at=t,damageAtSave=m.damage5;
        restoreVoyage(battle);
        equal([t,m.damage5,a.state],[at,damageAtSave,'out'],'中途续档保留伤害、时钟与箭');
        clearWithArrow();restoreVoyage(readVoyage());
        equal([pendingReward.kind,nodeId],['module',0],'船坞第一战照常三选一');
        panelButtons()[0].click();
        equal(hallDoors.map(d=>d.kind).sort(),['battle','elite'],'岔路开放两个泊位');
        const elite=legend===25;
        hallDoors.find(d=>d.kind===(elite?'elite':'battle')).button.click();arrive();
        const machine=es.find(e=>e.type===7);
        if(legend===25){
          tickUntil(()=>machine.charge,'装配台开始蓄力');input(' ',true);
          tickUntil(()=>m.breaks>0,'截跃打断装配');
          equal(m.firstUse[25],m.firstUse[23],'打断同时触发超频');
        }else if(legend===27){
          tickUntil(()=>t>=machine.next-.62,'装配台将开始蓄力');input(' ',true);
          tickUntil(()=>a.hops>=2 && machine.charge,'越过已挂标的装配台');input(' ',false);
          tickUntil(()=>m.firstUse[24]!==undefined,'回程标截打断装配');
          equal(machine.tunedUntil>t+1.9,true,'回程刷新定频易伤');
        }else{
          tickUntil(()=>live().includes(machine),'装配台和护卫入场');input(' ',true);
          tickUntil(()=>m.firstUse[26]!==undefined,'去程跃标在装配线引发雪崩');
        }
        clearWithArrow();restoreVoyage(readVoyage());
        equal(pendingReward.kind,'module','两个泊位均可抽卡带去打母舰');
        const berthChoice=pendingReward.options[0],num=owned.length;
        panelButtons()[0].click();
        equal([owned[num],doorway.kind],[berthChoice,'exits'],'泊位奖励到账后进入船坞中段');
        let dockEchoes=10+(elite?10:0);
        for(let layer=3;layer<=7;layer++){
          const door=hallDoors.find(d=>d.kind==='repair')??hallDoors[0];
          door.button.click();arrive();
          equal([currentNode().layer,readVoyage().state],[layer,'ready'],'进入中段舱室后可原位续玩');
          restoreVoyage(readVoyage());
          if(layer===7)equal(pendingReward?.kind,'prep','母舰前直接整备');
          if(pendingReward?.kind==='ambush')panelButtons()[0].click();
          if(phase==='play'){
            clearWithArrow(true);
            equal(readVoyage().state,'ready','中段清场奖励可读档');
            restoreVoyage(readVoyage());
          }
          if(currentNode().type==='elite')dockEchoes+=10;
          dockEchoes+=5;
          if(pendingReward.kind==='module'){
            const basic=panelButtons().find(b=>cardKind(Number(b.dataset.module))==='basic');
            (basic??panelButtons()[0]).click();
          }else if(pendingReward.kind==='notice')panelButtons()[0].click();
          else if(['prep','repair'].includes(pendingReward.kind) && health<capacity())panelButtons()[0].click();
          else if(pendingReward.kind==='crate')panelButtons()[0].click();
          else panelButtons().at(-1).click();
          equal([doorway.kind,readVoyage().state],['exits','ready'],'中段门厅可续玩');
        }
        equal(hallDoors.map(d=>[d.kind,d.status.textContent]),[['boss','蜂群母舰']],'整备后只开母舰门');
        hallDoors[0].button.click();arrive();
        equal([n,boss.type,boss.phase,boss.hp],[carrierRoom,carrierType,1,carrierHealth],'两条航线进入同一母舰');
        tickUntil(()=>live().some(e=>e.bay),'装配蜂释放');input(' ',true);
        tickUntil(()=>a.goal===boss,'箭沿装配蜂飞向本体');
        writeVoyage();const inbound=readVoyage();equal(inbound.state,'ready','飞向母舰时的存档');
        restoreVoyage(inbound);equal(a.goal===boss,true,'读档保留母舰作为当前跳的目标');
        flyDockBattle();
        equal([phase,boss.phase,boss.hp<=0,p.hp>0],['end',2,true,true],'用本航次积累的构筑击破双阶段母舰');
        restoreVoyage(readVoyage());equal(pendingReward.kind,'notice','母舰击破后可以返航结算');
        const terminal=readVoyage();
        const finishButton=panelButtons()[0];finishButton.click();finishButton.click();
        equal([meta.echoes-balance,readVoyage().state],[before+40+dockEchoes+40,'empty'],'两场首领与沿路奖励只入账一次');
        equal(document.querySelectorAll('#route-map svg').length,2,'战报可回看两个星区');
        const paid=meta.echoes;
        // A stale tab, then a reload after the balance was written but before
        // the completed checkpoint could be removed.
        restoreVoyage(terminal);panelButtons()[0].click();
        equal([meta.echoes,readVoyage().state],[paid,'empty'],'旧页面不能重复入账');
        localStorage.setItem(voyageKey,terminal.raw);restoreVoyage(readVoyage());panelButtons()[0].click();
        equal([meta.echoes,readVoyage().state],[paid,'empty'],'已入账的末舱恢复后仅清理存档');
      }
    });

    check('船坞分岔按种子复现，战败返航只保留一半累计残响',()=>{
      const sides=new Set(),affixes=new Set();
      for(let s=0;s<64;s++){
        const dock=generateChart(Math.imul(s,0x9e3779b1)>>>0,1);
        equal(chartProblems(dock),[],'船坞的两个分支都可达');
        const elite=dock.nodes.find(node=>node.type==='elite');
        sides.add(elite.col);affixes.add(elite.affix);
      }
      equal([sides.size,affixes.size],[2,3],'精英门两侧及三个词缀均能出现');
      newRun(runSeed);route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);
      runEchoes=13;rewardHistory.prepClaimed=true;
      enterNode(chart.boss);syncClock();boss.hp=0;frames();
      if(relicKit())instruments.panel.querySelector('[data-relic="blade"]').click();
      panelButtons()[0].click();hallDoors[0].button.click();arrive();
      const balance=meta.echoes;setHealth(1);inv=0;if(m.sortie)m.sortie.plate=0;hurt();tick(simulationStep);
      equal([sector,meta.echoes-balance,runEchoes,readVoyage().state],[1,26,53,'empty'],'船坞落败按全程已赚 53 残响折半');
      equal(document.querySelectorAll('#route-map svg').length,2,'战败也保留外环和船坞航迹');
    });

    check('母舰只能借蜂首跳接近，基础哨箭能过两阶段',()=>{
      enterCarrierTrial(runSeed,[]);
      for(const bee of es.filter(e=>e.bay))bee.hp=0;
      input(' ',true);tickUntil(()=>t>1,'空场仍能推进战斗');
      equal([a.state,firstTarget(),boss.hp],['hand',null,carrierHealth],'没有蜂不能直接锁定母舰');
      tickUntil(()=>a.goal?.bay==='outer','下一批进场后长按可接上外侧蜂');
      tickUntil(()=>a.goal===boss,'越过装配蜂后锁定本体');
      equal(a.last.bay,'inner','落点是内侧装配蜂');
      tickUntil(()=>boss.hp<carrierHealth,'借蜂命中本体');
      equal(carrierHealth-boss.hp,4,'基础箭的两点伤害加两点借蜂伤害');
      enterCarrierTrial(runSeed,[]);flyDockBattle();
      equal([phase,p.hp>0,boss.phase,boss.hp<=0,pendingReward?.kind],['end',true,2,true,'notice'],'裸箭通过真实发射、收箭和走位获胜');
    });

    check('母舰装配可经蜂打断，缺蜂、装配读档和换阶段均可恢复',()=>{
      enterCarrierTrial(runSeed,[6]);
      tickUntil(()=>boss.charge && boss.action==='装配','母舰开始第一轮装配');
      const interruptedAt=boss.until;
      es.find(e=>e.bay==='inner').hp=0;
      input(' ',true);tickUntil(()=>m.breaks===1,'截频经外侧蜂打断装配');
      input(' ',false);tickUntil(()=>t>interruptedAt+.05,'原装配时间已到');
      equal([boss.charge,es.some(e=>e.bay==='inner' && e.hp>0),m.fire],[false,false,0],'这批补蜂和伴随火力一起取消');
      for(const bee of es.filter(e=>e.bay))bee.hp=0;
      tickUntil(()=>boss.charge && boss.action==='装配','蜂已清光后再次装配');
      writeVoyage();const charging=readVoyage();
      equal(charging.state,'ready','缺蜂装配存档可读');
      function finishAssembly(){
        for(let i=0;i<600;i++)tick(simulationStep);
        return [boss.turn,boss.next,boss.charge,es.filter(e=>e.bay && e.hp>0).map(e=>[e.bay,e.hp,e.spawn]),shots.map(s=>[s.x,s.y])];
      }
      const first=finishAssembly();
      restoreVoyage(charging);equal(finishAssembly(),first,'读档后补蜂的个数、位置时钟和弹道一致');
      equal(es.filter(e=>e.bay && e.hp>0).length,2,'两个泊位各补一只');
      damage(boss,carrierHealth*2,p.x,p.y);loseEnemyHealth(boss,7);
      equal([boss.hp,boss.phase,shots.length],[carrierHealth/2,2,0],'同帧高爆发仍在半血换阶段，护盾挡住后续扩散');
      writeVoyage();const changing=readVoyage();
      const until=boss.shieldUntil;restoreVoyage(changing);damage(boss,8,p.x,p.y);
      equal([boss.hp,boss.phase,boss.shieldUntil],[carrierHealth/2,2,until],'换阶段护盾读档后继续原计时');
      const bad=JSON.parse(changing.raw),bee=bad.battle.enemies.find(e=>e.bay && e.hp>0);
      bad.battle.enemies.push({...bee});equal(validVoyage(bad),false,'拒绝同一蜂位有两个存活单位的存档');
      tickUntil(()=>t>until,'护盾按原时间结束');
    });

    check('三套双频联动可用真实出箭打中母舰本体或打断装配',()=>{
      enterCarrierTrial(runSeed,[0,3,22,26]);
      tickUntil(()=>firstTarget(),'装配蜂入场');input(' ',true);
      tickUntil(()=>m.firstUse[26]!==undefined,'第四跳的跃标引发雪崩');
      equal([m.firstUse[22]===m.firstUse[26],boss.avalancheAt>t],[true,true],'母舰处于雪崩的延迟爆发范围内');
      const hp=boss.hp;tickUntil(()=>boss.avalancheAt===undefined,'延迟爆发落到本体');
      equal(boss.hp<=hp-7,true,'母舰承受雪崩扩散伤害');

      enterCarrierTrial(runSeed,[0,6,23,25]);
      es.find(e=>e.bay==='outer').hp=0;
      tickUntil(()=>boss.charge,'母舰开始装配');input(' ',true);
      tickUntil(()=>m.firstUse[23]!==undefined,'截跃借内侧蜂打断母舰装配');
      equal([m.firstUse[23]===m.firstUse[25],boss.charge,boss.hp<carrierHealth],[true,false,true],'同一击启动超频，副箭命中母舰');

      enterCarrierTrial(runSeed,[3,6,24,27]);
      tickUntil(()=>t>=boss.next-.85,'装配开始前发箭');input(' ',true);
      tickUntil(()=>a.hops>=3 && boss.charge,'主箭已经经蜂跃至母舰');input(' ',false);
      tickUntil(()=>m.firstUse[24]!==undefined,'回程穿过带标的装配蜂');
      equal([boss.charge,boss.tunedUntil>t+1.9,m.breaks],[false,true,1],'标截借蜂打断，定频重新在母舰本体开启');
    });

    check('旧泊位待返航存档续接模块，已入账的旧航次只结束一次',()=>{
      for(const settled of [false,true]){
        legacyRun(runSeed);completedRoutes=[chartRoutes(chart)[0]];sector=1;dockLayout=1;chart=generateChart(seed,sector,dockLayout);
        route=[chart.start];enterNode(chart.nodes.find(node=>node.layer===2 && node.type===(settled?'battle':'elite')).id);
        const data=captureVoyage();data.stage='reward';delete data.battle;
        delete data.dockLayout;data.crystals=19;data.runEchoes=85;data.reward={kind:'notice',text:settled?'护航装配线已清':'重装泊位已清'};
        localStorage.setItem(voyageKey,JSON.stringify(data));
        const old=readVoyage(),balance=meta.echoes;
        if(settled)localStorage.setItem(metaKey,JSON.stringify({echoes:balance,lastPaid:data.voyageId}));
        equal(old.state,'ready','旧版泊位奖励可读取');restoreVoyage(old);
        if(settled){
          equal([readVoyage().state,meta.echoes,phase,pendingReward],['empty',balance,'end',null],'已付款的旧泊位不能再进入新战斗或重复结算');
        }else{
          equal([pendingReward.kind,crystals,runEchoes],['module',19,85],'只补抽卡，晶币与精英残响各保留原数');
          const drawn=[...pendingReward.options],state=rng;
          restoreVoyage(readVoyage());equal([pendingReward.options,rng],[drawn,state],'新牌面已写入，重复读取不重抽');
          panelButtons()[0].click();
          equal([owned.at(-1),hallDoors[0].kind,runEchoes,meta.echoes],[drawn[0],'boss',90,balance],'领取后可带模块前往母舰，尚未结算');
        }
      }
    });

    function shotFixture(modules){
      returnRoom(modules);p.x=2;p.y=5;
      const turret=x=>{const e=spawn(2,x,5,0);e.hp=e.maxHp=50;e.next=99;return e;};
      return turret;
    }
    function tickUntil(condition,label){
      for(let i=0;i<1200 && !condition();i++)tick(simulationStep);
      equal(Boolean(condition()),true,label);
    }
    function chargeTarget(e){e.charge=true;e.interruptible=true;e.immune=0;e.until=99;}

    function landMainHit(arrow,enemy){
      const from={x:arrow.x,y:arrow.y};
      arrow.goal=enemy;arrow.x=enemy.x;arrow.y=enemy.y;hit(from,arrow);
    }
    check('镜舱扣款一次、出航快照与训练隔离，衣柜可还原',()=>{
      const wallet=localStorage.getItem(metaKey),memory={...meta},clothes=localStorage.getItem(outfitKey),appearance={...outfit};
      try{
        localStorage.setItem(metaKey,JSON.stringify({echoes:70,unlocked:[]}));newRun(runSeed);
        instruments['mirror-open'].click();const hull=panelButtons()[0];hull.click();hull.click();
        equal([readMeta().echoes,readMeta().mirror,panelButtons()[0].disabled],[30,['hull'],true],'加固只扣一次');
        panelButtons()[1].click();panelButtons().at(-1).click();instruments['wardrobe-open'].click();
        for(const button of [0,1,2])panelButtons()[button].click();
        equal(Object.keys(appearance).every(key=>outfit[key]!==appearance[key] && readOutfit()[key]===outfit[key]),true,'三种外观可分别保存');
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));equal([phase,health,crystals],['hub',6,0],'中转舱尚未领取加成');
        hallDoors[0].button.click();arrive();equal([health,capacity(),crystals],[7,7,1],'出航领取各一项');
        writeVoyage();const slot=readVoyage();restoreVoyage(slot);equal([health,capacity(),crystals],[7,7,1],'续档不重复领取');
        startTraining();equal([capacity(),p.hp,readVoyage().raw],[6,6,slot.raw],'训练不带永久强度');leaveTraining();
        const old=JSON.parse(slot.raw);delete old.voyageMirror;old.health=old.pilot.hp=6;
        restoreVoyage(savedSlot(JSON.stringify(old)));equal([capacity(),crystals],[6,1],'老航次不追发镜舱升级');
      }finally{
        if(wallet===null)localStorage.removeItem(metaKey);else localStorage.setItem(metaKey,wallet);
        if(clothes===null)localStorage.removeItem(outfitKey);else localStorage.setItem(outfitKey,clothes);
        Object.assign(meta,memory);Object.assign(outfit,appearance);
      }
    });
    check('四种威胁从门牌进入实战，存档、升档与限时失败',()=>{
      for(const [s,id,kind] of [[0,3,'增援加倍'],[1,8,'精英随行'],[6,3,'限时'],[13,3,'静默场']]){
        legacyRun(s);threatVersion=1;
        const path=chartRoutes(chart).find(trail=>trail.includes(id));route=path.slice(0,path.indexOf(id));nodeId=route.at(-1);
        owned=[0];openExits();const door=hallDoors.find(d=>d.key===id);
        equal([door.threat,door.button.getAttribute('aria-label').includes(threatLabel(kind)),threatFor(chart.nodes[id],s,0,0)],[kind,true,null],'门牌可见，旧规则无词缀');
        door.button.click();arrive();equal(encounter.threat,kind,'正常入舱');
        writeVoyage();const slot=readVoyage();equal(slot.state,'ready','词缀战斗可存');restoreVoyage(slot);
        const invalid=JSON.parse(slot.raw);invalid.encounter.threat='坏词缀';equal(validVoyage(invalid),false,'非法词缀拒绝');
        if(kind==='静默场')equal([inSilenceField({x:11,y:5}),inSilenceField({x:11.1,y:5})],[true,false],'静默范围三格');
        if(kind==='精英随行')equal(es.filter(e=>e.elite==='加固' && e.ward===1).length,1,'额外精英有护盾');
        if(kind==='增援加倍'){
          const base=planWave(n,0,encounter.density,mirror,false,encounter.formation).reserve;
          equal(waveReserve.length,2*Math.max(1,base.length),'候场数量加倍');
          const count=es.length,total=waveReserve.length;deployWaveReserve();equal(es.length,count+total,'后援实际进场');
        }
        t=60;const reward=encounterReward();
        if(expandedGrowth())equal(archiveFacts.has('achievement/threat'+kind),true,'达成该类威胁成就');
        equal([reward.note.includes('升一档'),moduleCatalog[reward.options[0]].quality!=='common'],[true,true],'达到威胁条件按升档奖池结算');
        if(kind==='限时'){t=60.01;equal(encounterReward().note.includes('普通舱奖励'),true,'超过期限只失去升档');}
      }
    });
    check('全卡表版本、长链五跳和并印的单层引爆',()=>{
      equal([1,2,3,4,5,6,7].map(version=>cards.filter(c=>inPoolVersion(c.id,version)).length),[51,53,56,58,60,63,64],'历史扩池各自固定');
      const spawnGun=shotFixture([0,32]);voyagePoolVersion=5;const gun=spawnGun(6);
      input(' ',true);a.hops=4;strikeOutbound(gun,true,p);strikeOutbound(gun,true,p);
      equal([50-gun.hp,a.hops,m.firstUse[32]],[6,6,t],'第五主命中四伤，第六主命中两伤');
      strikeOutbound(gun,false,p);equal([50-gun.hp,a.hops],[7,6],'派生命中不享长链');
      const add=shotFixture([3,38]);voyagePoolVersion=5;const [origin,near,far]=[5,6,6.8].map(add);
      for(const e of es)markEnemy(e);detonateMark(origin,true);
      equal([near.hp,far.hp,near.knot,far.knot>t,a.pairedUsed],[48,50,0,true,true],'仅消耗最近一枚已有标记');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','首爆状态可存');restoreVoyage(slot);
      markEnemy(es[0]);detonateMark(es[0],true);equal(es[2].knot>t,true,'续档不会第二次带爆');
    });
    check('延拍监听、追频两段、夺拍跨出箭的储备',()=>{
      const add=shotFixture([0,6,44,48,49]);voyagePoolVersion=5;
      const [gun,second,third]=[5,10.3,15.55].map(add);
      input(' ',true);landMainHit(a,gun);equal(gun.listenUntil,t+2,'首击留下监听');
      gun.next=t+.05;writeVoyage();const slot=readVoyage();equal(slot.state,'ready','监听途中存档');restoreVoyage(slot);
      tickUntil(()=>m.breaks===1,'监听打断新开始的蓄力');
      equal([m.stealCharges,es[0].listenUntil,es[0].charge],[3,undefined,false],'打断装填三个强化');
      equal([a.goal===es[1],a.chasing,m.chaseLinks],[true,true,1],'悬停的箭当步发出第一段追频，跨越五格');
      landMainHit(a,es[1]);equal([a.goal===es[2],a.chasing,m.chaseLinks,m.stealCharges],[true,true,0,2],'第二段续跳仍有加速');
      landMainHit(a,es[2]);equal([m.stealCharges,m.boosts,a.chasing],[1,2,undefined],'成功主命中逐次消耗');
      input(' ',false);writeVoyage();equal(readVoyage().state,'ready','回程保留一发');
      const no=shotFixture([6,44])(6);voyagePoolVersion=5;input(' ',true);landMainHit(a,no);no.immune=20;no.next=.1;
      tickUntil(()=>no.charge,'免疫时进入蓄力');equal(m.breaks,0,'不打断免疫目标');
      tickUntil(()=>t>2.1,'等待监听过期');equal(no.listenUntil,undefined,'监听到期清除');
    });
    check('两种新箭的专属、直线穿透、传标距离与回程存档',()=>{
      const add=shotFixture([58]);voyagePoolVersion=5;voyageArrow='共振';
      const [first,near,beyond,far]=[5,7.2,8.4,10.4].map(add);
      a.resonant=true;input(' ',true);landMainHit(a,first);
      equal([jumpReach(false),first.knot,near.knot,beyond.knot,far.knot],[3,5,5,5,0],'和音首击把标记带到第二目标，传播仅一层');
      const line=shotFixture([59]);voyagePoolVersion=5;voyageArrow='静默';
      const [one,two,side]=[5,8,6.5].map(line);side.y=6.1;
      input(' ',true);tickUntil(()=>a.piercedCount===1,'穿过首靶');
      writeVoyage();const halfway=readVoyage();equal(halfway.state,'ready','直线去程中保存');
      restoreVoyage(halfway);tickUntil(()=>a.state==='wait','舱壁处停箭');
      equal([a.hops,a.piercedCount,...es.map(e=>e.hp)],[1,2,48,48,50],'不续跳和转弯，直线两靶各一次');
      input(' ',false);writeVoyage();restoreVoyage(readVoyage());tickUntil(()=>a.state==='hand','同趟召回');
      equal([es[0].hp,es[1].hp,es[2].hp,Number.isFinite(m.firstUse[59])],[42,42,50,true],'两段独立续档保留 +3 回程和频能');
      equal([sectorCards(0,[],'共振').some(c=>c.id===58),sectorCards(0,[],'静默').some(c=>c.id===59),sectorCards(0).some(c=>[58,59].includes(c.id))],[true,true,false],'专属按装备的箭型入池');
      equal(sectorCards(1,tuningIds,'静默').some(c=>needsJumpTarget.has(c.id)),false,'直线箭的奖励与货架排除纯续跳卡');
      const bank=shotFixture([0]);voyagePoolVersion=5;voyageArrow='静默';
      [4,6,8,10].forEach(bank);input(' ',true);tickUntil(()=>a.piercedCount===4,'同一直线四靶');
      equal([a.hops,m.boosts,es[3].hp],[1,1,46],'连续穿过三个不同敌人后第四个直击强化，轨迹仍不拐弯');
    });
    check('完美接箭累计去重，通关解锁、旧回执补记和固定试玩箭匠',()=>{
      const old=localStorage.getItem(catchKey),core=localStorage.getItem(silentArrowKey),known=coreVictory;
      try{
        localStorage.setItem(catchKey,JSON.stringify({total:98,runs:{}}));
        const add=shotFixture([]);add(6);a.catchRemaining=perfectCatchWindow;writeVoyage();const before=readVoyage();
        input(' ',true);equal(catchProgress().total,99,'实战共鸣计入跨航次进度');
        restoreVoyage(before);input(' ',true);equal(catchProgress().total,99,'重读同一接箭窗口不重复计数');
        const nextGun=shotFixture([]);nextGun(6);a.catchRemaining=perfectCatchWindow;input(' ',true);
        equal(catchProgress().total,100,'另一航次第 100 次接箭解锁');
        coreVictory=false;localStorage.removeItem(silentArrowKey);
        enterFinaleBattle(runSeed,[3,17]);boss.hp=0;tick(simulationStep);
        equal(knowsSilentArrow(),true,'终局战胜利解锁静默箭');
        const receipt=readVoyage();coreVictory=false;localStorage.removeItem(silentArrowKey);restoreVoyage(receipt);
        equal(knowsSilentArrow(),true,'已胜利的待结算存档补记永久解锁');
        newRun(runSeed);instruments['smith-open'].click();
        equal([smithButton('共振').disabled,smithButton('静默').disabled],[trialMode==='recall',trialMode==='recall'],'箭匠按入口规则开放');
        if(trialMode!=='recall'){
          smithButton('共振').click();hallDoors[0].button.click();arrive();equal([voyageArrow,readVoyage().state],['共振','ready'],'从箭匠穿门并保存');
        }else closeBaseFacility();
      }finally{
        if(old===null)localStorage.removeItem(catchKey);else localStorage.setItem(catchKey,old);
        if(core===null)localStorage.removeItem(silentArrowKey);else localStorage.setItem(silentArrowKey,core);
        coreVictory=known;
      }
    });
    check('暂停战报采集当前连锁、有效受击与完美接箭，旧档保留统计边界',()=>{
      launchVoyage();if(m.sortie)m.sortie.plate=0;tickUntil(()=>live().length>=2,'首波登场');
      input(' ',true);tickUntil(()=>a.hops>=2,'主箭连锁');input(' ',false);tickUntil(()=>arrowsHome(),'回手');
      voyagePerfect=100;voyageStats.perfect=100;
      input(' ',true);equal(voyageStats.perfect,101,'解锁后的第 101 次仍计入本局战报');
      inv=t;const before=voyageStats.hurt;hurt();hurt();
      equal(voyageStats.hurt,before+1,'无敌帧内重复接触只记一次');
      instruments.pause.click();panelButtons().find(b=>b.textContent==='查看战报').click();
      const stats={...voyageStats},text=document.getElementById('voyage-stats').textContent;
      equal([text.includes('战斗 '+Math.round(t)+' 秒'),text.includes('最长连跳 '+stats.longest+' 跳'),text.includes('完美接箭 101 次'),text.includes('评级')],[true,true,true,false],'正在交战的统计可见');
      instruments['log-close'].click();
      const slot=readVoyage();equal(slot.state,'ready','战斗统计随暂停保存');restoreVoyage(slot);
      equal(voyageStats,stats,'载入后继续同一组计数');
      const old=JSON.parse(slot.raw);old.voyageStats.longest=-1;equal(validVoyage(old),false,'拒绝负数计数');
      delete old.voyageStats;restoreVoyage(savedSlot(JSON.stringify(old)));
      equal([voyageStats,voyageGrade(voyageStats,true)],[newVoyageStats(true),null],'早期在航存档仅统计续航后的操作');
      const base=newVoyageStats();base.fights=3;
      equal([0,3,4].map(hurt=>voyageGrade({...base,hurt},true)),['S','A','B'],'按有效受击与实战场数评级');
      equal(voyageGrade(base,false),'C','战败评级');
    });
    check('结算历史、路线揭示、同种子两趟与主菜单回看',()=>{
      const wallet=localStorage.getItem(metaKey),memory={...meta};
      try{
        localStorage.removeItem(metaKey);Object.assign(meta,{echoes:0,lastPaid:null,journal:[],mirror:[],unlocked:[]});
        showMainMenu();showJournal();
        equal($('#journal-download').hidden,true,'空日志不提供下载');
        for(let i=0;i<2;i++){
          launchVoyage();const id=voyageId;p.hp=0;tick(simulationStep);
          equal([readMeta().journal[0].id,readMeta().journal.length,readMeta().journal[0].won],[id,i+1,false],'战败结算后自动归档');
          equal([readMeta().journal[0].stats.fights,readMeta().journal[0].grade],[1,'C'],'已结束的战斗只结算一次，并保存当次评级');
          if(trialDraft){
            equal(['选门明细','单门','出航','战败'].every(s=>readMeta().journal[0].trialText.includes(s)),true,'已结算战报保留实际穿门和战败结果');
            trialNote.value='两靶对齐';trialNote.dispatchEvent(new Event('input'));trialNote.dispatchEvent(new Event('change'));
            equal(readMeta().journal[0].trialNote,'两靶对齐','结算页追加的试玩说明进入本趟历史');
          }
        }
        newRun(runSeed);const checkpoint=readVoyage().raw;showMainMenu();document.getElementById('menu-journal').click();
        equal([journalSelect.options.length,document.querySelectorAll('#journal-map svg').length,document.getElementById('journal-records').textContent.includes('登舰舱')],[2,1,true],'主菜单有两趟独立战报');
        equal(document.getElementById('journal-trial').hidden,!trialMode,'试玩时可从历史再次导出原记录');
        equal(document.getElementById('journal-summary').textContent.includes('评级 C'),true,'历史展示实际结算评级');
        const oldJournal=readMeta(),[recent,early]=oldJournal.journal;
        for(const field of ['stats','grade','relics','form','roomVersion','silenceLevel','bossRoster','bossRulesVersion'])delete early[field];
        early.logs.push('旧战报 · 主动收箭 3 · 回程命中 2');
        if(!trialMode){recent.owned=[0];recent.relics=[relicKeys[0]];}
        localStorage.setItem(metaKey,JSON.stringify(oldJournal));showMainMenu();document.getElementById('menu-journal').click();
        journalSelect.selectedIndex=1;journalSelect.onchange();
        equal(document.getElementById('journal-summary').textContent.includes('早期战报'),true,'早期历史仍可选择，未记录的统计有明确提示');
        equal($('#journal-download').hidden,!!trialMode,'普通模式单独提供航海日志导出');
        if(!trialMode){
          const download=downloadReportText,files=[],before=localStorage.getItem(metaKey);
          const save=$('#journal-save'),format=$('#journal-file');
          try{
            downloadReportText=(name,text)=>files.push({name,text});
            save.click();
            const file=JSON.parse(files[0].text),[first,last]=file.entries;
            equal([files[0].name.endsWith('.json'),file.format,file.entries.map(e=>e.id)],[true,'whistle-arrow-journal-v1',[recent.id,early.id]],'默认一次导出同种子的两趟航次，最新在前');
            equal([first.stats,first.grade,first.trails,first.moduleNames,first.relicNames],[recent.stats,recent.grade,recent.trails,[moduleCatalog[0].name],[relicCatalog[relicKeys[0]][0]]],'保留统计、路线、模块与遗物');
            equal([last.logs,'stats' in last,'grade' in last,'relics' in last,'echoes' in file,'playerId' in file],[early.logs,false,false,false,false,false],'旧日志保留原文，不补写未知项，不导出余额和试玩编号');
            format.value='one-json';save.click();
            equal(JSON.parse(files[1].text).entries,[last],'只导出当前选中的旧航次');
            format.value='one-txt';save.click();
            equal([files[2].name.endsWith('.txt'),files[2].text.includes(early.logs.at(-1)),files[2].text.includes('早期战报'),files[2].text.includes('undefined')],[true,true,true,false],'旧航次的文本保留逐舱原文与缺失统计提示');
            format.value='all-txt';save.click();
            equal([files[3].text.includes('评级 C'),files[3].text.includes(early.logs.at(-1))],[true,true],'文本可同时导出两代战报');
            downloadReportText=()=>{throw Error('下载受限');};save.click();
            equal($('#journal-file-status').textContent.includes('未能导出'),true,'下载失败时有明确提示');
            format.value='all-json';
            equal([localStorage.getItem(metaKey)===before,journalSelect.value===early.id],[true,true],'导出不改写本机记录和当前选择');
          }finally{downloadReportText=download;}
        }
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
        equal([journalView.hidden,readVoyage().raw===checkpoint],[true,true],'回看不覆盖正在进行的航次');
      }finally{
        if(wallet===null)localStorage.removeItem(metaKey);else localStorage.setItem(metaKey,wallet);Object.assign(meta,memory);
      }
    });
    check('跃标试玩种子经正常舱门取得两张牌，进首领战首次触发',()=>{
      authoredBossRun(29);hallDoors[0].button.click();arrive();
      if(trialMode!=='recall'){voyagePoolVersion=2;threatVersion=0;}
      equal([voyagePoolVersion,threatVersion],[2,0],'固定试玩沿用已发布的出牌与战斗规则');
      const path=[0,1,3,6,8,10,11],picks=[0,'shop',3,46,'shop',47];
      for(const [step,pick] of picks.entries()){
        equal(nodeId,path[step],'已抵达对应奖励节点');
        while(phase==='play'){for(const e of es)e.hp=0;tick(simulationStep);}
        if(typeof pick==='number'){
          const saved=readVoyage();equal(saved.state,'ready','待领取牌面可读');restoreVoyage(saved);
          const card=panelButtons().find(b=>b.dataset.module===String(pick));
          equal(card?.dataset.quality,moduleCatalog[pick].quality,'本层正常翻出 '+moduleCatalog[pick].name);
          if(pick===47)equal(!!card.querySelector('.combo'),true,'金卡显示已有宽轨的回程效果');
          card.click();
          if(pendingReward?.kind==='prep')panelButtons().at(-1).click();
        }else{equal(pendingReward.kind,pick,'沿途商店');panelButtons().at(-1).click();}
        hallDoors.find(d=>d.key===path[step+1]).button.click();arrive();
      }
      equal([owned,encounter.type],[[0,3,46,47],'boss'],'两根和两张双频牌都由航线取得');
      tickUntil(()=>live().includes(boss),'裂刃守卫登场');input(' ',true);
      tickUntil(()=>a.hops>=2,'两次主命中');input(' ',false);
      equal([rewardHistory.activated.includes(47),logs.some(s=>s.includes('L7 · 首次触发 群星归线'))],[true,true],'战报记下真实舱位、召回时间与标记数');
      if(trialMode){
        equal(trialDraft.offers.map(row=>[row.layer,row.source,row.picked,row.closed]),[
          [1,'舱室奖励',[0],true],[2,'商店',[],true],[3,'舱室奖励',[3],true],
          [4,'舱室奖励',[46],true],[5,'商店',[],true],[6,'舱室奖励',[47],true]
        ],'实际选牌、未购买和中途读档对应六次决定');
        instruments.pause.click();panelButtons().find(b=>b.textContent==='查看战报').click();
        const report=document.getElementById('trial-offers').textContent;
        equal(['已抵达外环首领　是','外环整备前见传说　未见','外环首领前见传说　已见（外环 L6）',
          '持有且尚未触发的传说　无'].map(s=>report.includes(s)),[true,true,true,true],'整备边界、首领样本和首次生效分开记录');
        trialNote.value='两台敌机排成了一线';trialNote.dispatchEvent(new Event('input'));trialNote.dispatchEvent(new Event('change'));
        restoreVoyage(readVoyage());setBookOpen(true);
        equal(trialNote.value,'两台敌机排成了一线','玩家对收箭时机的说明可随档恢复');
        setBookOpen(false);
      }
    });

    check('已出航的 51 张版保留原货架和抽卡序列，新牌需要两个根',()=>{
      legacyRun(runSeed);owned=[0,3];route=[chart.start];
      voyagePoolVersion=1;
      enterNode(chart.nodes.find(node=>node.type==='shop').id);
      const old=JSON.parse(readVoyage().raw);delete old.voyagePoolVersion;
      const offers=()=>Array.from({length:60},()=>[...offerModules('elite',0),...rollStock().map(item=>item.id)]);
      const expected=offers();restoreVoyage(savedSlot(JSON.stringify(old)));
      equal([voyagePoolVersion,pendingReward.stock,rng,offers()],[1,old.reward.stock,old.rng,expected],'旧货架、随后六十屏奖励与货架顺序一致');
      equal(expected.flat().some(id=>id===46||id===47),false,'历史序列没有新模块');
      old.owned.push(47);equal(validVoyage(old),false,'51 张航次不能夹带新传说');
      legacyRun(runSeed);const berth=readVoyage().data;delete berth.voyagePoolVersion;
      restoreVoyage(savedSlot(JSON.stringify(berth)));hallDoors[0].button.click();arrive();
      equal(voyagePoolVersion,launchPoolVersion(),'停在中转舱的旧档从本次出航使用本入口的牌池');
      for(const roots of [[0],[3],[0,3]]){
        owned=roots;const rows=offers(),free=rows.flatMap(row=>row.slice(0,3)),shelf=rows.flatMap(row=>row.slice(3));
        equal([free.includes(46),free.includes(47),shelf.includes(46),shelf.includes(47)],
          [roots.length===2,roots.length===2,roots.length===2,false],'双根后可抽两张，货架只售稀有');
      }
    });
    check('宽轨按不同去程主目标加宽，预览、回程扫掠和中途续档使用同一半径',()=>{
      for(const type of ['标准','重鸣','双生']){
        const turret=shotFixture([0,3,5,46]);voyageArrow=type;
        if(type==='双生')twinArrow={...p,state:'hand'};
        const targets=[4,6,8,10].map(turret),outside=turret(7);
        const base=recallRadius(owned,type,0);outside.y+=base+.6;
        input(' ',true);landMainHit(a,targets[0]);landMainHit(a,targets[0]);
        strikeOutbound(outside,false,p,a);
        equal(recallRadius(),base+.25,'重复命中与去程穿透不增加第二格计数');
        landMainHit(twinArrow??a,targets[1]);landMainHit(a,targets[2]);landMainHit(a,targets[3]);
        const healthBefore=outside.hp;
        equal([recallRadius(),mirrorGuideHits(outside,[a,p],recallRadius()),mirrorGuideHits(outside,[a,p],base)],
          [base+.75,true,false],'四个不同目标封顶，辅助线标出新扫到的侧翼');
        input(' ',false);writeVoyage();const saved=readVoyage();
        equal([saved.state,a.returnRadius,twinArrow?.returnRadius??a.returnRadius],['ready',base+.75,base+.75],'释放后保存实际扫宽');
        restoreVoyage(saved);
        const tampered=JSON.parse(saved.raw);tampered.battle.arrow.returnRadius+=.25;
        equal(validVoyage(tampered),false,'半径超过上限的存档无效');
        tickUntil(arrowsHome,'两种宽度修正叠加后照常回手');
        equal(es[4].hp<healthBefore,true,'实际路径扫到侧翼敌人');
      }
    });

    check('群星归线跨双箭依次选取四个有效标记，读档和重复松手不重爆',()=>{
      const turret=shotFixture([0,3,46,47]);voyageArrow='双生';twinArrow={...p,state:'hand'};
      const targets=[4,5,6,7,8,9,10,11].map(turret);
      input(' ',true);
      for(const i of [3,1,0,4,2,5,6])landMainHit(i%2?a:twinArrow,targets[i]);
      landMainHit(twinArrow,targets[3]);targets[1].knot=t;targets[4].shieldUntil=t+1;markEnemy(targets[7]);
      writeVoyage();const before=readVoyage();
      equal([before.state,before.data.battle.arrow.recallTargets],['ready',[3,1,0,4,2,5,6]],'记录两箭按时间交错的首次主命中');
      const invalid=JSON.parse(before.raw);invalid.battle.arrow.recallTargets.push(0);
      equal(validVoyage(invalid),false,'重复索引会被拒绝');
      restoreVoyage(before);const hp=es.map(e=>e.hp);
      input(' ',false);input(' ',false);
      equal([es.map((e,i)=>hp[i]-e.hp),m.starBursts,m.back,a.knots,a.state,twinArrow.state],
        [[4,0,4,4,0,4,0,0],[0,0,0,1],0,0,'back','back'],'只消耗前四个仍有效的已命中标记，独立于回程直击');
      equal(arrowBursts.filter(b=>b.kind==='starRay').map(b=>b.x),[7,4,6,9],'金线沿真实命中次序连接目标');
      writeVoyage();restoreVoyage(readVoyage());input(' ',false);
      equal([m.starBursts,es[6].knot>t,es[7].knot>t,logs.filter(s=>s.includes('首次触发 群星归线')).length],
        [[0,0,0,1],true,true,1],'第五枚与仅旁挂的标记保留，续档不重复记首次触发');
    });

    check('群星归线的孤标奖励、单层引爆与自动召回边界',()=>{
      for(const manual of [false,true]){
        const turret=shotFixture([0,3,4,37,39,47]);const enemy=turret(5),neighbor=turret(6);
        input(' ',true);landMainHit(a,enemy);a.state='wait';a.goal=null;a.waitSince=t;
        enemy.etch=2;const hp=enemy.hp,otherHp=neighbor.hp;
        input(' ',false,undefined,manual);
        equal([a.state,hp-enemy.hp,otherHp-neighbor.hp,enemy.knot>t,m.starBursts??null,!!a.rewriteUsed,!!a.aftermarkUsed],
          ['back',manual?9:0,0,!manual,manual?[1,0,0,0]:null,false,false],'孤标加五并结算刻痕，派生引爆不再派生');
      }
      const turret=shotFixture([0,3,20,47]);turret(5);
      input(' ',true);tickUntil(()=>a.state==='back','找不到续跳目标会自动收回');
      equal([m.starBursts??null,es[0].knot>t],[null,true],'失真静默自动收回不引爆孤标');
      equal([canTakeModule(moduleCatalog[18],[0,3,47]),canTakeModule(moduleCatalog[47],[0,3,18,22])],[false,false],'长线与群星归线双向互斥');
      enterFinaleBattle(runSeed,[0,3,47]);boss.hp=50;enterBossPhase(boss);t=boss.shieldUntil+.1;
      boss.hp=35;const relay=live().find(e=>e.relaySlot);relay.hp=relay.maxHp=10;
      input(' ',true);landMainHit(a,boss);landMainHit(a,relay);input(' ',false);
      equal([boss.phase,boss.hp,relay.hp,m.starBursts,arrowBursts.filter(b=>b.kind==='starRay').length],
        [3,30,0,[1,0,0,0],1],'第一枚引爆触发核心换相后，已清除的护卫不算作实际引爆');
      const last=shotFixture([0,3,47])(5);last.hp=8;
      input(' ',true);landMainHit(a,last);input(' ',false);
      tickUntil(()=>phase==='end','手动松手击破最后一敌');
      equal([clearTimeLeft,document.body.dataset.phase],[clearSlowMotion,'clear'],'奖励出现前留出金线与击破演出');
    });

    check('双生错时召回冻结各自扫宽，后一次主动松手可引爆同趟标记',()=>{
      const [first,second]=twinTargets([0,3,46,47],[5,8]);
      input(' ',true);landMainHit(a,first);recall(false,a);
      landMainHit(twinArrow,second);
      writeVoyage();const checkpoint=readVoyage();restoreVoyage(checkpoint);
      equal([checkpoint.state,a.returnRadius,recallRadius(),m.starBursts??null],['ready',.85,1.1,null],'一箭提前返回后仍能恢复不同宽度');
      input(' ',false);
      equal([a.returnRadius,twinArrow.returnRadius,m.starBursts],[.85,1.1,[0,1,0,0]],'另一箭松手后共用一次双标引爆');
    });

    check('船坞八层分岔、双泊位和补给兼容旧种子',()=>{
      const rooms=new Set();
      for(let i=0;i<64;i++){
        const s=Math.imul(i,0x9e3779b1)>>>0,map=generateChart(s,1),old=generateChart(s,1,1);
        equal([map.steps,map.nodes[map.prep].layer,map.nodes[map.boss].layer],[8,7,8],'整备与母舰深度');
        equal(chartProblems(exampleChart(1,s)),[],'备用航图也满足路线约束');
        for(const id of [1,2]){
          const traits=n=>[n.id,n.col,n.room,n.type,n.affix,n.band];
          equal(traits(map.nodes[id]),traits(old.nodes[id]),'种子的泊位朝向、词缀、频段保持一致');
        }
        for(const n of map.nodes)if(n.type==='battle' && n.layer>=3 && n.layer<=6)rooms.add(n.room);
      }
      equal([rooms.has(17),rooms.has(18)],[true,true],'两种新遭遇可从正常战斗门进入');
    });

    check('旧航次穿门与母舰战斗原位续玩，新航次采用八层船坞',()=>{
      legacyRun(runSeed);
      function loadOldSlot(){
        const data=captureVoyage();delete data.dockLayout;delete data.bossRoster;
        localStorage.setItem(voyageKey,JSON.stringify(data));
        const old=readVoyage();equal(old.state,'ready','无航图版本号的旧档可读');
        restoreVoyage(old);return old;
      }
      loadOldSlot();
      equal(dockLayout,2,'还在外环的旧航次将进入新船坞');
      completedRoutes=[chartRoutes(chart)[0]];sector=1;dockLayout=1;chart=generateChart(seed,sector,1);
      route=[chart.start];enterNode(1);
      for(const e of es)e.hp=0;
      tick(simulationStep);restoreVoyage(readVoyage());panelButtons()[0].click();
      hallDoors[0].button.click();syncClock();waitFor(()=>hall.entering?.key===3,'走入旧母舰门');
      const gate=loadOldSlot();
      equal([chart.steps,savedPlace(gate.data).chart.steps,hall.entering.key],[3,3,3],'旧门进度及菜单航程保持原位');
      arrive();tickUntil(()=>boss.charge,'旧母舰进入装配');
      const time=t,oldBattle=loadOldSlot();
      equal([t,chart.boss,n,boss.charge,route],[time,3,16,true,[0,1,3]],'旧战斗恢复在原首领');
      equal(savedPlace(oldBattle.data).title,names[16],'菜单显示旧母舰位置');
      writeVoyage();equal(readVoyage().data.dockLayout,1,'再次保存后仍走三层旧图');
      newRun(runSeed);equal(generateChart(seed,1,dockLayout).steps,8,'同种子新开航次使用八层');
    });

    check('双炉错时蓄力、独立打断与读档后的增援',()=>{
      legacyRun(runSeed);completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);
      const node=chart.nodes.find(n=>n.room===18 && n.type==='battle');
      const trail=chartRoutes(chart).find(trail=>trail.includes(node.id));route=trail.slice(0,trail.indexOf(node.id));
      owned=[6];enterNode(node.id);
      const stations=()=>es.filter(e=>e.type===7);
      let [lead,lag]=stations();
      equal(Math.round((lag.next-lead.next)*100),190,'两个装配警示相隔 1.9 秒');
      p.x=lead.x;p.y=lead.y+1.2;
      tickUntil(()=>lead.charge,'第一座蓄力');input(' ',true);
      tickUntil(()=>m.breaks===1,'首击抢断第一炉');input(' ',false);
      tickUntil(()=>lag.charge,'第二座照常蓄力');
      writeVoyage();restoreVoyage(readVoyage());[lead,lag]=stations();
      equal([lead.charge,lead.adds,lag.charge,lag.action],[false,0,true,'装配'],'读档保留独立计时');
      updateBattleHud();equal(instruments['target-name'].dataset.value,(lag.x<8?'左炉':'右炉')+' · 装配','顶栏标明当前蓄力的炉位');
      tickUntil(()=>lag.adds===2,'第二座完成装配');
      equal(lead.adds,0,'被打断的第一座没有增援');
    });

    check('追击按主箭跳距加伤，蓄鸣可跨存档储存一次强化',()=>{
      const turret=shotFixture([0,29]),one=turret(5),two=turret(8),three=turret(10);
      input(' ',true);tickUntil(()=>a.hops===3,'连续命中三座炮台');
      equal([one,two,three].map(e=>50-e.hp),[2,3,2],'首击与短跳正常，三格长跳加一点');
      for(const [wait,manual,want] of [[.35,true,false],[.42,false,false],[.42,true,true]]){
        shotFixture([0,31])(5);input(' ',true);tickUntil(()=>a.state==='wait','孤立炮台后的悬停');
        tickUntil(()=>t-a.waitSince>=wait,'等待蓄鸣');
        writeVoyage();const slot=readVoyage();equal(slot.state,'ready','悬停计时存档');restoreVoyage(slot);
        if(manual)input(' ',false);else recall(false);
        tickUntil(()=>a.state==='hand','回手');
        equal(Boolean(a.storedCutBoost),want,'只在达到门槛且主动收箭时储存');
        writeVoyage();restoreVoyage(readVoyage());
        input(' ',true);tickUntil(()=>a.hops===1,'再次首击');
        equal([m.boosts,Boolean(a.storedCutBoost)],[Number(want),false],'强化下一次主击并消耗储备');
      }
      const damageByBuild=[[],[31],[25],[31,25]].map(extra=>{
        const target=shotFixture([0,...extra])(5);
        input(' ',true);tickUntil(()=>a.state==='wait' && t-a.waitSince>=.41,'等待孤敌悬停');
        input(' ',false);tickUntil(()=>a.state==='hand' && a.catchRemaining===undefined && a.echoRemaining===undefined,'错开共鸣与余音窗口');
        const before=target.hp;input(' ',true);tickUntil(()=>a.hops===1,'下一发普通节奏的首击');
        return before-target.hp;
      });
      equal(damageByBuild,[2,4,2,14],'蓄鸣与超频在普通接箭节奏下联动');
    });

    check('旁注首击只挂最近邻，复写仅补首枚主箭引爆',()=>{
      const turret=shotFixture([3,36,37]),one=turret(5),two=turret(6),three=turret(6.8);
      input(' ',true);tickUntil(()=>a.hops===1,'主箭首击挂标');
      equal([one,two,three].map(e=>e.knot>t),[true,true,false],'旁注只影响最近一名邻敌');
      tickUntil(()=>a.hops===2,'经过带标的邻敌');input(' ',false);
      tickUntil(()=>a.rewriteUsed,'回程引爆首个目标');
      equal(one.knot>t,true,'首枚引爆后目标存活，补标成功');
      writeVoyage();restoreVoyage(readVoyage());
      detonateMark(es[0],true);
      equal([a.rewriteUsed,es[0].knot>t],[true,false],'同一趟在读档后不会第二次补标');
    });

    check('泄压按成功打断充能，消音只清最近四发且受半径约束',()=>{
      const turret=shotFixture([6,41,42])(6);chargeTarget(turret);
      shots=[1.7,.3,2.51,1.4,.5,.8].map(d=>({x:6+d,y:5,angle:0,speed:0}));
      input(' ',true);tickUntil(()=>m.breaks===1,'首击打断炮台');
      equal([a.energy,shots.map(s=>Math.round((s.x-6)*100))],[3,[170,251]],'主击加打断频能，圈外及第五枚保留');
      writeVoyage();const slot=readVoyage();
      equal(slot.state,'ready','41、42 号模块和剩余子弹能存档');
      const unshipped=JSON.parse(slot.raw);unshipped.owned.push(43);
      equal(validVoyage(unshipped),false,'未实装的编号仍不可入档');
      restoreVoyage(slot);a.energy=7;
      interruptCharge(es[0],false);
      equal([a.energy,shots.length],[8,1],'频能到顶，只清范围内剩余的一枚');
    });

    check('单拿传说：回程雪崩的群伤，以及定频的首击、定身和首领抗性',()=>{
      function returnBurst(card){
        const turret=shotFixture([3,card]);
        turret(6);turret(9);
        input(' ',true);tickUntil(()=>a.hops===2,'已掠过两座炮台');
        const neighbors=[turret(6),turret(6)];
        neighbors[0].y=6.25;neighbors[1].y=3.75;
        input(' ',false);tickUntil(()=>a.state==='hand','回程引爆第一座炮台');
        return neighbors.map(enemy=>50-enemy.hp);
      }
      equal(returnBurst(4),[2,2],'同一队形，稀有余震的邻敌伤害');
      equal(returnBurst(26),[7,7],'雪崩仅配标频，邻敌各受七点');
      shotFixture([6,27]);
      const guard=spawn(1,5,5,0);guard.hp=guard.maxHp=50;t=1;
      input(' ',true);tickUntil(()=>a.hops===1,'本舱首次主命中');
      equal([50-guard.hp,guard.tunedUntil>t,guard.charge],[3,true,false],'无蓄力目标也能从首击开始增伤');
      const x=guard.x;tickUntil(()=>t>1.6,'等待目标追击');
      equal(guard.x,x,'易伤窗口内铁卫停步');
      const core=spawn(8,10,5,0);core.spawn=0;core.next=99;core.dash=t+1;
      tuneEnemy(core);const hp=core.hp;damage(core,2,p.x,p.y);
      equal(hp-core.hp,6,'免予定身的首领承受三倍箭伤');
      const was=core.x;enemyStep(core,.1);
      equal(core.x>was,true,'首领受易伤时仍可冲刺');
    });

    check('跃标配雪崩：同一强化跳提前引爆，延迟扩散可续档',()=>{
      function volley(dual,snow,legacyBlast=false){
        const turret=shotFixture([0,3,...(dual?[22]:[]),...(snow?[26]:[])]);
        for(const x of [4,6,8])spawn(0,x,5,0);
        const main=turret(10),left=turret(11.3),right=turret(11.8);
        input(' ',true);tickUntil(()=>a.hops===4,'第四跳成为强化跳');
        input(' ',false);
        const delayed=es.filter(enemy=>enemy.avalancheAt>t).length;
        writeVoyage();const slot=readVoyage();
        equal(slot.state,'ready','飞行中可保存');
        const ids=[main,left,right].map(e=>es.indexOf(e));
        if(legacyBlast)for(const enemy of slot.data.battle.enemies)delete enemy.avalancheDamage;
        restoreVoyage(slot);
        tickUntil(()=>a.state==='hand','扩散与回程均完成');
        return [delayed,...ids.map(id=>50-es[id].hp)];
      }
      equal(volley(false,false),[0,4,0,0],'仅前置根');
      equal(volley(true,false),[0,6,0,0],'仅跃标');
      equal(volley(false,true),[0,4,0,0],'仅雪崩');
      equal(volley(true,true),[2,10,7,7],'两卡同持，原目标追加四点，邻敌在读档后各受一次七点扩散');
      equal(volley(true,true,true),[2,10,4,4],'旧 v2 飞行中待触发的扩散保留原四点伤害');
    });

    check('截跃配超频：普通首击打断即可集中两枚副箭',()=>{
      function volley(dual,legend,resonant=false){
        const turret=shotFixture([0,6,...(dual?[23]:[]),...(legend?[25]:[])])(5);
        chargeTarget(turret);
        if(resonant)a.catchRemaining=.15;
        input(' ',true);tickUntil(()=>a.hops===1,'主箭首击命中');
        return [50-turret.hp,arrowBursts.filter(b=>b.kind==='splitRay').length,a.hops,a.energy,m.breaks];
      }
      equal(volley(false,false),[2,0,1,1,1],'仅前置根');
      equal(volley(true,false),[4,0,1,1,1],'仅截跃');
      equal(volley(false,true),[2,0,1,1,1],'仅超频');
      equal(volley(false,true,true),[14,2,1,1,1],'超频独立接受基础完美接箭的共鸣首击');
      equal(volley(true,true),[14,2,1,1,1],'主击四点加两枚五点回击，副箭不攒频');
      equal(volley(true,true,true),[16,2,1,1,1],'同一主击兼有共鸣仍只分裂一次');
    });

    check('标截配定频：回程打断开启新易伤，储存强化能带到下一箭',()=>{
      function volley(dual,legend,store=false){
        const turret=shotFixture([3,6,...(dual?[24]:[]),...(legend?[27]:[]),...(store?[0,23]:[])]);
        spawn(0,4,5,0);
        const marked=turret(6);turret(8.5);chargeTarget(marked);
        input(' ',true);tickUntil(()=>a.hops===3,'主箭从蜂跳到两座炮台');
        input(' ',false);tickUntil(()=>a.state==='hand','回程穿过已挂标的炮台');
        const hp=marked.hp;damage(marked,2,p.x,p.y);
        const result=[m.breaks,hp-marked.hp,marked.tunedUntil>t];
        if(store){
          equal([a.storedCutBoost,marked.immune>t],[true,true],'回程打断后保留强化与三秒免疫');
          writeVoyage();restoreVoyage(readVoyage());
          input(' ',true);tickUntil(()=>a.hops===1,'储存强化在下一发主击兑现');
          equal([m.boosts,a.storedCutBoost,m.breaks],[1,false,1],'储存只用一次，免疫期内不能重复打断');
        }
        return result;
      }
      equal(volley(false,false),[0,2,false],'仅前置根');
      equal(volley(true,false),[1,2,false],'仅标截');
      equal(volley(false,true),[0,2,false],'定频的首击窗口已用在另一名敌人');
      equal(volley(true,true),[1,3,true],'标截另开两秒易伤，下一次两点命中实扣三点');
      equal(volley(true,true,true),[1,3,true],'另有截跃时能将回程打断储存至下一箭');
    });

    function secondGalleryWave(arrow='标准'){
      enterMirrorTrial(runSeed,[],galleryRoom,arrow);
      es.forEach(e=>e.hp=0);tick(simulationStep);
      const machine=es.find(e=>e.type===mirrorMachineType);
      for(const e of es)if(e!==machine)e.hp=0;
      tickUntil(()=>t>machine.spawn+.5,'第二波镜像机已入场');
      p.x=4;p.y=4.6;
      return machine;
    }
    check('镜像机预告真实绕墙回程，轨迹、预告与弹头进度可续档',()=>{
      const roster=waves.flatMap((groups,room)=>groups.flatMap((g,i)=>g.opening.some(([id])=>id===mirrorMachineType)?[[room,i]]:[]));
      equal(roster,[[galleryRoom,1]],'只用于镜轨回廊第二波');
      let machine=secondGalleryWave();
      writeVoyage();
      const old=JSON.parse(readVoyage().raw);old.battle.enemies.find(e=>e.type===mirrorMachineType).type=2;
      equal(validVoyage(old),true,'旧版第二波的炮台仍可读');
      launch();a.x=12;a.y=4.6;recall();
      input('s',true);
      tickUntil(()=>a.x<9.4,'回程已经开始');
      input('s',false);writeVoyage();
      const flight=readVoyage();equal(flight.state,'ready','记录轨迹时可以保存');
      const warningPath=()=>{
        tickUntil(()=>es.some(e=>e.replay),'进入预告');
        return es.find(e=>e.replay).replay.path;
      };
      const expected=warningPath();
      restoreVoyage(savedSlot(flight.raw));equal(warningPath(),expected,'续档逐点复现经过的回程');
      machine=es.find(e=>e.replay);
      const path=machine.replay.path,wall=mirrorWallAt(t,wallArrowMargin);
      equal([path[0],path.at(-1),p.y>4.6,path.length>2,path.slice(1).every((v,i)=>wallEntry(path[i],v,wall)===null)],
        [{x:12,y:4.6},{x:p.x,y:p.y},true,true,true],'预告含移动后的接箭点和实际绕墙转角');
      writeVoyage();const warning=readVoyage();equal(warning.state,'ready','预告可续档');
      const hp=p.hp;
      tickUntil(()=>machine.replay.index>1 || machine.replay.x!==path[0].x,'弹头开始移动');
      equal([p.hp,t>=machine.replay.start],[hp,true],'整段预告没有伤害');
      writeVoyage();const moving=readVoyage();equal(moving.state,'ready','重放中可续档');
      tickUntil(()=>!machine.replay,'留在接箭点重放结束');
      equal(p.hp,hp-1,'一条轨迹在接箭点只造成一次伤害');
      restoreVoyage(savedSlot(moving.raw));machine=es.find(e=>e.replay);
      tickUntil(()=>!machine.replay,'从原弹头位置重放到终点');equal(p.hp,hp-1,'续档后伤害一致');
      restoreVoyage(savedSlot(moving.raw));machine=es.find(e=>e.replay);
      owned.push(moduleEffects.bell);ringBell(machine.replay);
      equal([m.fire,m.bellClears,machine.replay],[1,1,undefined],'已经发射的回放弹可以被钟波清除并计入消弹');
      restoreVoyage(savedSlot(warning.raw));machine=es.find(e=>e.replay);
      equal(clearNearbyShots(machine.replay,2.5,4).length,0,'预告阶段仍没有敌弹');
      input('s',true);tickUntil(()=>!machine.replay,'看见预告后移开');input('s',false);
      equal(p.hp,hp,'及时离开轨迹可以无伤');
    });
    check('双生箭只重放最后接住的那一支，新回程不能改写正在预告的路径',()=>{
      for(const lastMain of [false,true]){
        let machine=secondGalleryWave('双生');
        launch();const last=lastMain?a:twinArrow,first=lastMain?twinArrow:a;
        Object.assign(last,{x:12,y:4.6});Object.assign(first,{x:4.3,y:4.6});recall();
        tickUntil(()=>first.state==='hand','先接住近箭');
        equal([last.state,Boolean(machine.nextPath || machine.replay)],['back',false],'单支归手时没有第二条反击');
        writeVoyage();const flight=readVoyage();equal(flight.state,'ready','一支归手另一支回程可保存');
        restoreVoyage(savedSlot(flight.raw));machine=es.find(e=>e.type===mirrorMachineType);
        tickUntil(()=>machine.replay,'取最后接住的轨迹');
        const locked=JSON.stringify(machine.replay.path);
        equal(machine.replay.path[0],{x:12,y:4.6},'主副箭都可能成为最后一支');
        launch();a.x=5;twinArrow.x=5.6;recall();
        tickUntil(()=>machine.nextPath,'下一趟收箭仅更新待重放路径');
        equal([JSON.stringify(machine.replay.path),machine.nextPath[0].x],[locked,5.6],'当前预告保持锁定');
        machine.hp=0;tick(simulationStep);equal([p.hp,phase],[6,'end'],'击破镜像机即可清舱');
      }
    });
    check('镜轨回廊的挡墙同时拦住领航员、去程箭和炮火',()=>{
      enterMirrorTrial(runSeed,[],galleryRoom);
      es=[];wave=waves[n].length;
      const turret=spawn(2,11,4.65,0);turret.next=99;
      p.x=5;p.y=4.65;
      const before=turret.hp,wall=mirrorWallAt(t,wallArrowMargin);
      input(' ',true);tickUntil(()=>a.state==='wait','去程被挡在镜面外');
      equal([a.x,a.y,turret.hp],[wall.left,4.65,before],'箭停在近侧墙面，隔墙敌人无伤');
      const bolt={x:11,y:4.65,angle:Math.PI,speed:7};shots.push(bolt);
      tickUntil(()=>!shots.includes(bolt),'对面来弹被墙拦住');
      equal(p.hp,6,'墙后的领航员未受弹伤');
      input(' ',false);tickUntil(()=>a.state==='hand','墙前悬停可以收回');
      input('d',true);
      const edge=mirrorWallAt(t,wallPilotMargin);
      tickUntil(()=>p.x>=edge.left,'领航员抵达墙边');
      for(let i=0;i<30;i++)tick(simulationStep);
      equal(p.x,edge.left,'持续横移仍贴在墙边');
      input('w',true);tickUntil(()=>p.y<edge.top,'斜向输入可沿墙滑出');
      input('w',false);tickUntil(()=>p.x>edge.right+.2,'绕过端点可以穿到对侧');input('d',false);
      p.y=turret.y;turret.x=edge.left-.15;owned=[6,7];
      chargeTarget(turret);interruptCharge(turret,false);
      equal(turret.x,mirrorWallAt(t,wallEnemyMargin).left,'牵引炮台同样止于墙面');
    });

    function boardShipyard(s,arrow='标准',build=[],legacy=false){
      legacyRun(s);voyageArrow=arrow;
      // Match restoreVoyage: an unversioned roster cannot emit new battle metrics.
      if(legacy){roomVersion=0;bossRoster=null;bossRulesVersion=0;chart=voyageChart(0);}
      if(arrow==='静默' || arrow==='共振')voyagePoolVersion=6;
      completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);
      owned=[...build];route=[chart.start];nodeId=chart.start;
    }
    function enterTetherBerth(arrow='标准',build=[]){
      boardShipyard(runSeed?3:0,arrow,build);
      openExits();hallDoors.find(door=>door.kind==='battle').button.click();arrive();
      const pair=es.filter(e=>e.type===tetherType);
      equal([n,encounter.type,encounter.layer,pair.length],[escortRoom,'battle',2,2],'从 L2 普通门进入双子编队');
      tickUntil(()=>t>=pair[0].spawn,'两名双子进场');
      return pair;
    }
    function enterReflectorBerth(arrow,build){
      boardShipyard(runSeed?3:0,arrow,build);openExits();
      hallDoors.find(door=>door.kind==='elite').button.click();arrive();
      const guard=es.find(e=>e.type===reflectorType);
      equal([n,guard?.maxHp,es.some(e=>e.elite)],[reflectorRoom,7,true],'由精英泊位实入反射盾阵');
      tickUntil(()=>guard.spawn<=t,'盾卫入场');
      return guard;
    }
    check('五种箭的去程遇盾偏转，普通回扫可击伤，旧泊位按原阵容续航',()=>{
      for(const type of Object.keys(arrowTypes)){
        let guard=enterReflectorBerth(type,[]);
        for(const e of es)if(e!==guard)e.hp=0;
        p.x=guard.x;p.y=guard.y+3.5;
        input(' ',true);tickUntil(()=>a.deflectTo,'触盾进入偏转段');
        const hp=guard.hp,point={...a.deflectTo};
        damage(guard,20,p.x,p.y,'split');loseEnemyHealth(guard,20);
        writeVoyage();const slot=readVoyage();equal(slot.state,'ready','弹开途中可存');
        restoreVoyage(slot);guard=a.last;
        equal([guard.hp,a.deflectTo,a.energy],[hp,point,0],'实体、落点和零去程伤害恢复');
        tickUntil(()=>a.state==='wait' && (!twinArrow || twinArrow.state==='wait'),'弹开后停在回程圈外');
        input(' ',false);tickUntil(()=>guard.hp<hp,'回扫实体造成伤害');
      }
      enterReflectorBerth('标准',[]);writeVoyage();const old=readVoyage().data;
      old.battle.enemies.find(e=>e.type===reflectorType).type=1;
      restoreVoyage(savedSlot(JSON.stringify(old)));
      equal(es.some(e=>e.type===reflectorType),false,'旧版已入舱的铁卫仍在原位');
    });
    check('只带失真长线实战清重装泊位，回扫卸盾时零伤害，读档后可继续直击',()=>{
      let guard=enterReflectorBerth('标准',[18]);
      let opened=false,atOpen;
      for(let step=0;phase==='play' && step<240*100;step++){
        const targetX=mirror?16-10.5:10.5;
        const x=opened?(Math.floor(step/600)%2?3.4:12.6):targetX;
        const y=opened?8.1:6.5;
        input('d',p.x<x-.08);input('a',p.x>x+.08);input('w',p.y>y+.08);input('s',p.y<y-.08);
        if(arrowsHome())input(' ',true);
        if(a.state==='wait' || (a.state==='out' && !a.deflectTo && a.hops>=4))input(' ',false);
        tick(simulationStep);
        if(guard.shieldDown && !opened){
          opened=true;atOpen=guard.hp;writeVoyage();const slot=readVoyage();
          equal(slot.state,'ready','卸盾后存档有效');restoreVoyage(slot);guard=es.find(e=>e.type===reflectorType);
          equal([guard.shieldDown,guard.hp,m.back],[true,guard.maxHp,0],'卸盾本身无伤害，状态可续');
        }
      }
      equal([opened,atOpen,guard.hp<=0,phase,p.hp>0,pendingReward?.kind,m.back,owned],
        [true,7,true,'end',true,'module',0,[18]],'只用走位与发收箭清完整精英泊位并领取原奖励');
    });
    function standBeside(member,other){
      p.x=member.x+Math.sign(member.x-other.x)*1.6;p.y=member.y;
    }

    check('系链双子只占船坞 L2 普通泊位的两个护卫位，兼容原舱存档',()=>{
      const pair=enterTetherBerth();
      equal([mirror,...pair.map(e=>[e.x,e.y,e.hp]),hpTable[tetherType],es.map(e=>e.type)],
        [Boolean(runSeed),[mirror?8.65:7.35,3.1,6],[mirror?7.35:8.65,3.1,6],5,[7,tetherType,tetherType,1]],'左右编队，五点基础体力经船坞修正为六点');
      equal(navigationHint.textContent.includes('系链双子'),true,'泊位战术提示');
      writeVoyage();const legacy=readVoyage().data;
      for(const e of legacy.battle.enemies.filter(e=>e.type===tetherType))Object.assign(e,{type:0,hp:2,maxHp:2});
      const old=savedSlot(JSON.stringify(legacy));equal(old.state,'ready','旧版已入泊位的战斗可读');restoreVoyage(old);
      equal(es.map(e=>e.type),[7,0,0,1],'旧档保持当时的两只侦察蜂');
      for(const [s,id,kind] of [[0,7,'battle'],[4,13,'challenge'],[7,3,'ambush'],[13,13,'distress']]){
        boardShipyard(s,'标准',[],true);
        const path=chartRoutes(chart).find(trail=>trail.includes(id));route=path.slice(0,path.indexOf(id));
        enterNode(id);if(currentNode().type==='event')fightHere(kind);
        equal([n,encounter.type,encounter.layer>2,es.filter(e=>e.type===0).length,es.some(e=>e.type===tetherType)],
          [escortRoom,kind,true,2,false],'后段复用的 '+kind+' 保持原编队');
        const wrong=readVoyage().data;
        for(const e of wrong.battle.enemies.filter(e=>e.type===0))e.type=tetherType;
        equal(validVoyage(wrong),false,'其他节点拒绝错放的双子');
      }
      boardShipyard(runSeed);openExits();hallDoors.find(door=>door.kind==='elite').button.click();arrive();
      equal([n,es.some(e=>e.type===tetherType)],[15,false],'同层的精英门仍为重装泊位');
    });

    check('单边命中不能叠伤，提前收箭清掉记录，回程与派生伤害不能代为破链',()=>{
      const [first,second]=enterTetherBerth();standBeside(first,second);
      input(' ',true);tickUntil(()=>a.tetherFirst===first,'去程接触第一只');
      equal([first.hp,second.hp,a.tetherStrike.amount,a.goal===second],[6,6,2,true],'先记住一击，两只均不扣血');
      damage(first,7,p.x,p.y,'hit',a);damage(second,3,p.x,p.y,'split');loseEnemyHealth(second,4);
      equal([first.hp,second.hp,a.tetherFirst===first,a.tetherStrike.amount],[6,6,true,2],'重击同一只、分裂或范围伤害均不能凑数');
      standBeside(second,first);input(' ',false);
      equal([a.state,a.tetherFirst,a.tetherStrike],['back',undefined,undefined],'松手立即清空未配对的一击');
      equal(fx.some(f=>f.kind==='tether'),false,'收箭同步清掉半链提示');
      tickUntil(()=>arrowsHome(),'从第二只身上收回');
      equal([a.hit.has(second),first.hp,second.hp],[true,6,6],'回程扫过另一只也没有结算前一击');
      tickUntil(()=>a.catchRemaining===undefined,'过接箭窗口后再发');
      input(' ',true);tickUntil(()=>a.tetherFirst===second,'反向发箭重新记第一只');
      equal([first.hp,second.hp],[6,6],'不同发箭各中一只无法配成一对');
      tickUntil(()=>a.tetherOpen,'同一发去程再中第一只');
      equal([first.hp,second.hp],[4,4],'各结算自己的两点直击');
      equal(fx.filter(f=>f.kind==='tether').map(f=>f.msg),['破链'],'破链立即替换半链提示');
    });

    check('触控取消和暂停保存半条系链，从主菜单读档能接上第二只',()=>{
      let [first,second]=enterTetherBerth();standBeside(first,second);
      a.catchRemaining=.1;input(' ',true);tickUntil(()=>a.tetherFirst===first,'共鸣首击被系链暂存');
      const firstId=es.indexOf(first),secondId=es.indexOf(second);
      input(' ',false,undefined,false);instruments.pause.click();
      const slot=readVoyage();equal([phase,slot.state,slot.data.battle.arrow.tetherFirst,slot.data.battle.arrow.tetherStrike.amount],
        ['paused','ready',firstId,4],'系统取消和暂停保留四点首击及其绑定');
      const invalid=JSON.parse(slot.raw);invalid.battle.arrow.tetherFirst=0;
      equal(validVoyage(invalid),false,'装配台不能代替第一只双子');
      const empty=JSON.parse(slot.raw);delete empty.battle.arrow.tetherStrike;
      equal(validVoyage(empty),false,'拒绝缺少待结算伤害的记录');
      panelButtons().at(-1).click();$('#menu-load').click();$('#slot-accept').click();syncClock();
      [first,second]=[es[firstId],es[secondId]];keyboard(' ',false);
      equal([phase,a.tetherFirst===first,a.goal===second,first.hp,second.hp],['play',true,true,6,6],'读档恢复原飞行，旧松键不撤销配对');
      tickUntil(()=>a.tetherOpen,'第二只命中完成配对');
      equal([first.hp,second.hp,a.tetherFirst,a.tetherStrike],[2,4,undefined,undefined],'首击四点、第二击两点，只结算一次');
      writeVoyage();const unlocked=readVoyage();equal(unlocked.state,'ready','已破链的同一趟也能保存');restoreVoyage(unlocked);
      equal([a.tetherOpen,es[firstId].hp,es[secondId].hp],[true,2,4],'读档不重扣伤害');
      input(' ',false);tickUntil(()=>arrowsHome(),'破链后正常回手');
      equal(a.tetherOpen,undefined,'下一次发箭重新上锁');
    });

    check('双生箭主副分头各中一只，共用一趟配对',()=>{
      const [left,right]=enterTetherBerth('双生');
      p.x=left.x+(right.x-left.x)*.40;p.y=left.y-1.3;
      input(' ',true);equal([a.goal===left,twinArrow.goal===right],[true,true],'两支箭选中不同双子');
      tickUntil(()=>a.tetherFirst===left,'主箭先抵达');
      equal([left.hp,right.hp,twinArrow.hops],[6,6,0],'另一箭抵达前双方保持满血');
      tickUntil(()=>a.tetherOpen,'副箭抵达另一只');
      equal([a.hops,twinArrow.hops,left.hp,right.hp,a.visited.has(left),twinArrow.visited.has(right)],
        [1,1,5,5,true,true],'两支各一次直击就共同解链，结算双生各一点伤害');
      const pair=enterTetherBerth('双生');p.x=8;p.y=4.45;
      input(' ',true);equal([a.goal.type,twinArrow.goal.type],[7,tetherType],'主箭先去装配台，副箭直达双子');
      tickUntil(()=>a.tetherFirst,'副箭先接触系链');
      equal([a.tetherStrike.secondary,...pair.map(e=>e.hp)],[true,6,6],'副箭的首击也暂存');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','副箭先点亮的记录可读');restoreVoyage(slot);
      tickUntil(()=>a.tetherOpen,'读档后主箭接通副箭留下的一击');
      equal(es.filter(e=>e.type===tetherType).map(e=>e.hp),[5,5],'两种抵达顺序结算相同');
      const simultaneous=enterTetherBerth('双生');p.x=8;p.y=1.8;
      input(' ',true);tickUntil(()=>a.hops>0 || twinArrow.hops>0,'同距双箭首击');
      equal([a.hops,twinArrow.hops,a.tetherOpen,...simultaneous.map(e=>e.hp)],[1,1,true,5,5],'同一个模拟步内分头抵达也只结算一次');
    });

    check('一支双生箭自动回手，另一支仍能在同一发内补齐',()=>{
      const [one,two]=enterTetherBerth('双生',[20]);
      for(const e of es)if(e.type!==tetherType)e.hp=0;
      one.x=6;two.x=10;one.y=two.y=p.y=5;p.x=6.5;
      input(' ',true);tickUntil(()=>a.state==='hand' && twinArrow.state==='out','主箭命中后失真静默独自收回');
      equal([a.tetherFirst===one,one.hp,two.hp],[true,6,6],'另一支还在去程，整趟仍有效');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','一支已回手的半链可存');restoreVoyage(slot);
      tickUntil(()=>a.tetherOpen,'副箭在自动返航前完成配对');
      equal(es.filter(e=>e.type===tetherType).map(e=>e.hp),[5,5],'两箭先后完成的一趟只结算一次');
    });

    check('静默箭单线擦过一只会重置，沿两只贯穿可破链',()=>{
      const [one,two]=enterTetherBerth('静默');p.x=one.x;p.y=1.5;
      input(' ',true);tickUntil(()=>a.state==='wait','第一发从一只双子前方直射到舱壁');
      equal([a.visited.has(one),a.visited.has(two),one.hp,two.hp],[true,false,6,6],'孤立直击没有伤害');
      input(' ',false);tickUntil(()=>arrowsHome(),'第一发回手');tickUntil(()=>a.catchRemaining===undefined,'接箭窗口结束');
      standBeside(one,two);input(' ',true);const end={...a.silentEnd};
      tickUntil(()=>a.tetherFirst===one,'横向射线触及第一只');
      equal([one.hp,two.hp,a.piercedCount],[6,6,1],'穿过一只仅取得半链');
      tickUntil(()=>a.tetherOpen,'同一直线贯穿第二只');
      equal([one.hp,two.hp,a.piercedCount],[4,4,2],'沿原射线穿过两只正常结算');
      tickUntil(()=>a.state==='wait','破链后继续贯穿至舱壁');
      equal([a.x,a.y],[end.x,end.y],'贯穿终点与原直线相同');
    });

    check('一只死亡后余下双子独立受伤，可以读档并正常清舱',()=>{
      const [one,two]=enterTetherBerth();
      for(const e of es)if(e.type!==tetherType)damage(e,99,p.x,p.y);
      one.hp=1;standBeside(one,two);input(' ',true);tickUntil(()=>a.tetherFirst===one,'低血双子承受致命首击');
      equal(one.hp,1,'配对前致命伤也暂缓');
      tickUntil(()=>one.hp<=0,'第二只接通后第一只阵亡');
      equal([two.hp,phase],[4,'play'],'另一个成员保有自己的体力');
      input(' ',false);tickUntil(()=>arrowsHome(),'保持另一只存活后回手');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','仅剩一名活双子的战斗可续');restoreVoyage(slot);
      const survivor=es.find(e=>e.type===tetherType && e.hp>0);
      tickUntil(()=>a.catchRemaining===undefined,'重新普通发箭');input(' ',true);
      tickUntil(()=>survivor.hp<4,'独自命中幸存者立即受伤');
      equal([survivor.hp,a.tetherFirst,a.tetherOpen],[2,undefined,undefined],'落单成员无需补第二击');
      input(' ',false);tickUntil(()=>arrowsHome(),'准备最后一击');input(' ',true);
      tickUntil(()=>phase==='end','消灭最后一只正常结算');
      equal([survivor.hp<=0,pendingReward.kind],[true,'module'],'普通泊位奖励只结算一次');
    });

    function enterFreight(arrow='标准'){
      // Both seeds produce a regular freight battle, on opposite sides of the deck.
      boardShipyard(runSeed?3:0,arrow,[],true);
      const node=chart.nodes.find(v=>v.type==='battle' && v.room===freightRoom && !threatFor(v,seed,sector,threatVersion));
      const path=chartRoutes(chart).find(trail=>trail.includes(node.id));
      route=path.slice(0,path.indexOf(node.id));enterNode(node.id);syncClock();
    }
    function freightFixture(arrow='标准'){
      enterFreight(arrow);es=[];wave=waves[n].length;p.x=2;p.y=5;
    }
    function freightGun(x,y=5){
      const gun=spawn(2,x,y,0,true);gun.next=99;return gun;
    }
    function guideSegments(target,arrow=a){
      const original=line,segments=[];
      try{
        line=(x,y,X,Y)=>segments.push([x,y,X,Y]);
        drawChainGuides(target,arrow);
      }finally{line=original;}
      return segments;
    }

    check('干扰器仅在折线货栈第一波，实装、预告、镜像和旧档',()=>{
      const placements=waves.flatMap((groups,id)=>groups.flatMap((group,i)=>
        [group.opening,group.mirroredOpening,group.support].some(list=>list?.some(member=>member[0]===jammerType))?[[id,i]]:[]));
      equal(placements,[[freightRoom,0]],'干扰器只有一个首波编队位置');
      enterFreight();
      const jammer=es.find(e=>e.type===jammerType),legacy=readVoyage().data;
      equal([mirror,jammer.x,jammer.y,hpTable[jammerType],jammer.hp,es.length,jumpReach(false,jammer)],
        [!runSeed,mirror?11.75:4.25,3.55,4,5,5,4],'两种朝向下均有五名敌人，预告中的装置不缩距');
      waitFor(()=>activeJammer(jammer),'干扰器进场');
      equal([jumpReach(false,jammer),instruments['target-meter'].getAttribute('aria-valuetext')],[2,'干扰器 5/5'],'战斗开始后显示装置体力并启用干扰');
      writeVoyage();const active=readVoyage();equal(active.state,'ready','存活装置可保存');restoreVoyage(active);
      equal(jumpReach(false,es.find(activeJammer)),2,'读档首步保留作用范围');
      for(const e of live())damage(e,50,p.x,p.y);
      tick(simulationStep);
      equal([wave,es.filter(e=>e.hp>0).map(e=>e.type)],[2,[0,1,0,0,2,2]],'第二波换侧，仍是原来的六名守军');
      const bee=legacy.battle.enemies.find(e=>e.type===jammerType);
      Object.assign(bee,{type:0,hp:2,maxHp:2,x:mirror?16-3.85:3.85,y:2.65});
      const old=savedSlot(JSON.stringify(legacy));equal(old.state,'ready','旧版首波可读');restoreVoyage(old);
      equal([es.some(e=>e.type===jammerType),es[3].type],[false,0],'已入舱的旧档保留原侦察蜂');
    });

    check('干扰从起跳点量三格，跨圈、边界与已有射程加成',()=>{
      freightFixture();
      const jammer=spawn(jammerType,6,5,0,true),edge=freightGun(9),other=freightGun(11);
      const seeker=launchedArrow(edge,false,false);
      Object.assign(seeker,{x:9,y:5,first:false,last:edge});
      equal([jumpReach(false,jammer),jumpReach(false,edge),next(seeker)===other],[2,2,true],'圆心与三格边界均减二，圈内可向圈外跳满两格');
      other.x=11.001;equal(next(seeker),undefined,'超出两格就停');
      seeker.x=9.001;other.x=6.5;
      equal([jumpReach(false,seeker),next(seeker)===other],[4,true],'圈外正常续跳，即使落点在圈内');
      owned=[1,18];resonanceUntil=t+3;
      equal([jumpReach(true,edge,2),jumpReach(true,seeker,2)],[11,13],'强化、长线、三连共鸣和临时延距叠加后，圈内仍只扣二');
      owned=[];resonanceUntil=0;voyageArrow='双生';
      equal([jumpReach(false,edge),jumpReach(false,seeker)],[1,3],'双生箭基础三格，圈内一格');
      voyageArrow='共振';equal(jumpReach(false,edge),1,'共振箭同样按三格基础结算');
      voyageArrow='重鸣';equal(jumpReach(false,edge),2,'重鸣箭按四格基础结算');
    });

    check('干扰器残血截断续跳，击破当步接向远炮并可中途续档',()=>{
      freightFixture();
      const jammer=spawn(jammerType,4.5,5,0,true),gun=freightGun(8);
      jammer.hp=3;input(' ',true);tickUntil(()=>a.visited?.has(jammer),'从圈内首发命中 2.5 格外的干扰器');
      equal([jammer.hp,a.state,gun.hp],[1,'wait',gun.maxHp],'装置残血仍阻止 3.5 格续跳');
      input(' ',false);tickUntil(()=>arrowsHome(),'主动召回');
      input(' ',true);tickUntil(()=>jammer.hp<=0,'再次发射击破装置');
      equal([a.hops,a.state,a.goal===gun,a.x],[1,'out',true,jammer.x],'击破的同一步已经选中 3.5 格外的后排');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','可保存刚恢复的远跳');restoreVoyage(slot);
      equal([bossRulesVersion,m.catches,m.returnDamage],[0,undefined,undefined],'旧船坞不包含新规则的箭术和直伤统计');
      equal([es[0].hp<=0,a.goal===es[1],jumpReach(false,a)],[true,true,4],'读档沿原远跳继续');
      tickUntil(()=>a.visited.has(es[1]),'恢复的续跳确实命中后排');
    });

    check('两层辅助线逐个起点算距离，装置击破立即更新',()=>{
      freightFixture();
      const jammer=spawn(jammerType,5,5,0,true),start=freightGun(10.5),edge=freightGun(8);
      const near=freightGun(6.25),far=freightGun(6,7);
      const prior=preferences.hints;
      try{
        preferences.hints=true;
        const fromEdge=(segments,target)=>segments.some(([x,y,X,Y])=>x===edge.x && y===edge.y && X===target.x && Y===target.y);
        const lines=guideSegments(start);
        equal([lines.some(([x,y,X,Y])=>x===start.x && y===start.y && X===edge.x && Y===edge.y),fromEdge(lines,near),fromEdge(lines,far)],
          [true,true,false],'第一层从圈外跨 2.5 格，第二层从圈沿只画两格以内的线');
        equal(fromEdge(guideSegments(edge),start),false,'同一条线从圈沿反向起跳够不到');
        damage(jammer,10,p.x,p.y);
        equal([fromEdge(guideSegments(edge),start),fromEdge(guideSegments(start),far)],[true,true],'击破后两个方向的辅助线当即按四格绘制');
        preferences.hints=false;equal(guideSegments(start),[],'关闭辅助线仍然生效');
      }finally{preferences.hints=prior;}
    });

    check('双生主副箭各从自己的落点续跳，两种分工与辅助线相符',()=>{
      const prior=preferences.hints;
      try{
        preferences.hints=true;
        for(const primaryInside of [true,false]){
          freightFixture('双生');p.x=primaryInside?6.8:7.2;
          spawn(jammerType,3,5,0,true);
          const inside=freightGun(5),outside=freightGun(9),tail=freightGun(11.6);
          const leftGuide=guideSegments(inside,primaryInside?a:twinArrow);
          const rightGuide=guideSegments(outside,primaryInside?twinArrow:a);
          equal([leftGuide,rightGuide],[[],[[9,5,11.6,5]]],'两支箭的各自辅助线');
          input(' ',true);
          const short=primaryInside?a:twinArrow,long=primaryInside?twinArrow:a;
          equal([short.goal===inside,long.goal===outside],[true,true],'首击分头锁定');
          tickUntil(()=>short.visited.has(inside) && long.visited.has(outside),'两支箭均命中首个目标');
          equal([short.state,long.state,long.goal===tail],['wait','out',true],'圈内箭悬停，圈外箭接向 2.6 格外的目标');
          tickUntil(()=>long.visited.has(tail),'圈外箭独自完成远跳');
        }
        freightFixture('双生');p.x=5.5;p.y=7;
        const jammer=spawn(jammerType,4,5,0,true),inner=freightGun(6.4),far=freightGun(8.8);
        jammer.hp=1;input(' ',true);tickUntil(()=>a.visited.has(inner),'主箭先抵达圈内炮位');
        equal([a.state,jammer.hp],['wait',1],'副箭击破前主箭只能悬停');
        tickUntil(()=>jammer.hp<=0,'副箭击破装置');
        equal(twinArrow.goal===inner,true,'副箭击破同一步就恢复 2.4 格续跳');
        tick(simulationStep);equal(a.goal===far,true,'主箭在下次索敌时也接回远炮');
      }finally{preferences.hints=prior;}
    });

    check('静默箭直射穿过干扰圈，召回照常扫过沿途目标',()=>{
      freightFixture('静默');
      const near=freightGun(3.5),jammer=spawn(jammerType,4.6,5,0,true),rear=freightGun(9.8),flank=freightGun(6.4,6.1);
      input(' ',true);tickUntil(()=>a.state==='wait','直射穿过装置并抵达舱壁');
      equal([a.x,a.visited.has(near),a.visited.has(jammer),a.visited.has(rear),a.visited.has(flank),jammer.hp],
        [a.silentEnd.x,true,true,true,false,jammer.maxHp-2],'存活干扰器不改变直射的方向、宽度或终点');
      const before=rear.hp;input(' ',false);tickUntil(()=>arrowsHome(),'从舱壁召回');
      equal([rear.hp<before,jammer.hp<=0,flank.hp===flank.maxHp,m.back],[true,true,true,3],'沿同一直线回扫，击破装置并命中两座炮台');
    });

    function gripFixture(type='标准',build=[]){
      enterMirrorTrial(runSeed,build,galleryRoom,type);
      es=[];wave=waves[n].length;p.x=2;p.y=7.5;
      const catcher=spawn(catcherType,5,7.5,0,true),gun=spawn(2,7.2,7.5,0,true);
      gun.next=99;syncClock();
      return {catcher,gun};
    }
    function castIntoGrip(){
      input(' ',true);tickUntil(()=>volleyState()==='held','去程哨箭被扣住');
    }

    check('镜轨回廊第一波实战扣箭，松手只结算一次拽出伤害',()=>{
      const rooms=waves.flatMap((groups,id)=>groups.flatMap((group,i)=>
        [group.opening,group.support,group.mirroredOpening].some(list=>list?.some(member=>member[0]===catcherType))?[[id,i]]:[]));
      equal(rooms,[[galleryRoom,0]],'抓箭者只占一个舱型的首波');
      enterMirrorTrial(runSeed,[],galleryRoom);syncClock();
      const catcher=es.find(e=>e.type===catcherType);
      equal([hpTable[catcherType],catcher.maxHp,firstTarget()?.type],[10,12,undefined],'内核按层数将基础 10 体力提高到 12，入场时还在预告');
      keyboard(' ',true);waitFor(()=>a.state==='held','从入口按住发箭就能遇到抓箭者');
      const hp=catcher.hp;
      equal([a.last===catcher,hp,m.grabs,instruments['cast-tip'].dataset.value],
        [true,10,1,'松手硬拽'],'普通首击和硬拽提示');
      if(usingTouchInput())equal(instruments.frequency.textContent.endsWith('松手硬拽'),true,'触屏频能条提示松手硬拽');
      keyboard(' ',false);input(' ',false);
      equal([a.state,catcher.hp,m.pullouts,m.active,m.passive,a.hit.has(catcher)],['back',hp-4,1,1,0,true],'主动硬拽造成四伤并开始回程');
      waitFor(()=>arrowsHome(),'回到手中可再次发射');
      equal([catcher.hp,m.grabs,m.pullouts],[hp-4,1,1],'回程经过钳口和重复松键都不会再扣血');
    });

    check('扣满 1.5 秒恢复续跳，自动召回和抓箭者死亡都能解扣',()=>{
      const {catcher,gun}=gripFixture('标准',[moduleEffects.swap,moduleEffects.hoverBoost]);
      castIntoGrip();const deadline=a.heldUntil,hp=catcher.hp,start=[a.x,a.y,a.energy];
      equal(Math.abs(deadline-t-gripDuration)<1e-8,true,'扣箭计时从实际接触开始');
      while(t+simulationStep<deadline-1e-9)tick(simulationStep);
      equal([a.state,[a.x,a.y,a.energy],gun.hp,hoverBoostReady(),swapTargetVisible()],['held',start,gun.maxHp,false,false],'最后一帧仍扣紧，蓄鸣和换位不能把扣箭当作悬停');
      tick(simulationStep);
      equal([Math.abs(t-deadline)<1e-8,a.state,a.goal===gun,catcher.hp,m.pullouts??0],[true,'out',true,hp,0],'整整 1.5 秒松钳，自动接回剩余连跳');
      const lone=gripFixture('标准',[20]);lone.gun.hp=0;castIntoGrip();
      tickUntil(()=>a.state==='back','自然释放后没有目标，失真静默自动返航');
      equal([lone.catcher.hp,m.active,m.pullouts??0],[lone.catcher.maxHp-2,0,0],'自动返航没有硬拽伤害');
      const dying=gripFixture();castIntoGrip();
      dying.catcher.hp=1;dying.catcher.aftermarks=[t+simulationStep];tick(simulationStep);
      equal([dying.catcher.hp<=0,a.state,a.goal===dying.gun,a.heldUntil,m.pullouts??0],[true,'out',true,undefined,0],'延迟伤害击破抓箭者后主箭立刻恢复');
      const lethal=gripFixture();lethal.catcher.hp=2;input(' ',true);
      tickUntil(()=>lethal.catcher.hp<=0,'去程一击击破抓箭者');
      equal([a.state,m.grabs??0],['out',0],'被击破的敌人不能扣箭');
    });

    check('扣箭期间触控取消、暂停和读档保留剩余时间',()=>{
      const {catcher}=gripFixture();
      const touch=(name,id)=>playCanvas.dispatchEvent(new PointerEvent(name,{pointerId:id,pointerType:'touch',bubbles:true,cancelable:true}));
      playCanvas.setPointerCapture=()=>{};
      try{
        touch('pointerdown',1);waitFor(()=>a.state==='held','触屏按住发箭');
        const hp=catcher.hp,deadline=a.heldUntil;
        seconds(.4);touch('pointercancel',1);window.onblur();
        const pausedAt=t,slot=readVoyage();seconds(.8);
        equal([phase,t,a.state,a.heldUntil,catcher.hp,m.pullouts??0,slot.state],['paused',pausedAt,'held',deadline,hp,0,'ready'],'系统取消和暂停不会硬拽或走时');
        const invalid=JSON.parse(slot.raw);invalid.battle.arrow.heldUntil+=gripDuration;
        equal(validVoyage(invalid),false,'拦住超长扣箭存档');
        const wrong=JSON.parse(slot.raw);wrong.battle.arrow.last=1;
        equal(validVoyage(wrong),false,'箭不能扣在炮台上');
        restoreVoyage(slot);syncClock();keyboard(' ',false);
        equal([a.state,a.last===es[0],a.heldUntil-t,es[0].hp,m.pullouts??0],['held',true,deadline-pausedAt,hp,0],'读档恢复绑定和余时，无对应按下的松键不算操作');
        touch('pointerdown',2);touch('pointerup',2);touch('lostpointercapture',2);
        equal([a.state,es[0].hp,m.pullouts],['back',hp-4,1],'恢复后真正的触屏松手只硬拽一次');
        writeVoyage();restoreVoyage(readVoyage());
        tickUntil(()=>arrowsHome(),'硬拽后保存的回程能回手');
        equal([es[0].hp,m.pullouts],[hp-4,1],'续读回程不重复结算');
      }finally{delete playCanvas.setPointerCapture;}
      enterMirrorTrial(runSeed,[],galleryRoom);
      const old=readVoyage().data;old.battle.enemies[0].type=2;old.battle.enemies[0].hp=old.battle.enemies[0].maxHp=7;
      localStorage.setItem(voyageKey,JSON.stringify(old));const legacy=readVoyage();restoreVoyage(legacy);
      equal([legacy.state,es.some(e=>e.type===catcherType),es[0].type],['ready',false,2],'原版回廊的进行中存档保留当时的炮位');
    });

    check('双生一钳只扣一箭，副箭也可独立存读和硬拽',()=>{
      const {catcher}=gripFixture('双生');castIntoGrip();
      tickUntil(()=>twinArrow.visited.has(catcher),'青箭击中已扣住红箭的同一敌人');
      const hp=catcher.hp;
      equal([a.state,twinArrow.state,m.grabs],['held','out',1],'第二支箭仍可续跳');
      input(' ',false);
      equal([a.state,twinArrow.state,catcher.hp,m.pullouts],['back','back',hp-4,1],'一对箭只从一个钳口拽出一次');
      const other=gripFixture('双生');other.gun.x=1;other.gun.y=5.5;castIntoGrip();
      writeVoyage();const slot=readVoyage();
      equal([slot.state,a.state,twinArrow.state,volleyState()],['ready','wait','held','held'],'红箭悬停，青箭被扣时提示硬拽');
      const both=JSON.parse(slot.raw);both.battle.arrow={...both.battle.twinArrow};
      equal(validVoyage(both),false,'同一钳口不能同时持有两支箭');
      restoreVoyage(slot);const before=twinArrow.last.hp;input(' ',true);input(' ',false);
      equal([twinArrow.state,twinArrow.last.hp,m.pullouts],['back',before-4,1],'副箭恢复后硬拽仍命中原抓箭者');
      const auto=gripFixture('双生',[20]);auto.gun.x=1;auto.gun.y=5.5;castIntoGrip();
      equal([m.active,m.passive,m.system],[0,0,1],'一支箭已自动返航');
      input(' ',false);
      equal([m.active,m.passive,m.system,m.pullouts],[1,0,0,1],'另一支主动拽出，整趟双生箭只记一次主动召回');
    });

    check('静默箭在交点被扣，松钳后沿原射线命中后排',()=>{
      const {catcher,gun}=gripFixture('静默');catcher.y+=.23;
      const lure=spawn(2,3.4,p.y,0,true);lure.next=99;
      castIntoGrip();const end={...a.silentEnd};
      equal([a.x<catcher.x,Math.abs(a.y-p.y)<1e-9,a.visited.has(lure),a.visited.has(gun),a.piercedCount],[true,true,true,false,2],'在钳口近缘停住，未穿透后排');
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','保存偏心扣住的静默箭');
      const oldPool=JSON.parse(slot.raw);oldPool.voyagePoolVersion=2;
      equal(validVoyage(oldPool),false,'锁定 53 张的旧牌池不能装上静默箭');
      tickUntil(()=>a.state==='wait','松钳后贯穿后排抵达舱壁');
      equal([a.x,a.y,a.piercedCount,gun.hp,m.grabs,m.pullouts??0],[end.x,end.y,3,gun.maxHp-2,1,0],'自然松钳不会二次命中抓箭者');
      restoreVoyage(slot);input(' ',true);input(' ',false);
      equal([a.state,a.last.hp,es[1].hp,m.pullouts],['back',catcher.maxHp-6,gun.maxHp,1],'提前硬拽直接返航，后排保持满血');
    });

    check('拽出伤害遵守长线，余锋实体穿过钳口也会被扣',()=>{
      for(const [type,build,amount] of [['重鸣',[],4],['共振',[3],4],['标准',[6,27],6],['标准',[18],0]]){
        const {catcher}=gripFixture(type,build);castIntoGrip();const hp=catcher.hp;
        input(' ',false);
        equal([a.state,catcher.hp,m.pullouts,m.active],['back',hp-amount,1,1],type+'箭遵守本次召回的伤害规则');
      }
      const {catcher,gun}=gripFixture('标准',[9]);input(' ',true);
      a.goal=gun;a.first=false;a.pierce=true;
      tickUntil(()=>a.state==='held','余锋去程掠过位于炮台前的抓箭者');
      equal([a.last===catcher,gun.hp,a.visited.has(catcher)],[true,gun.maxHp,true],'穿透接触被钳住，原目标尚未受伤');
    });

    function parkAtRegentPrism(build){
      enterMirrorTrial(runSeed,build,regentRoom);
      es.find(e=>e.type===2).hp=0;
      input(' ',true);tickUntil(()=>a.state==='wait' && a.last?.prism,'主箭经正面护盾停在背侧棱镜');
    }
    check('镜面执政官正面格挡，回程和长线分别从背核击穿',()=>{
      for(const build of [[3,6,24,27],[18]]){
        parkAtRegentPrism(build);
        equal([boss.hp,boss.knot,boss.tunedUntil,m.mainHit],[regentHealth,0,undefined,undefined],'正面命中不扣血、不挂标、不消耗首击定频');
        damage(boss,5,p.x,p.y,'split');
        equal(boss.hp,regentHealth,'来自正面的副箭同样被挡');
        const prism=es.find(e=>e.prism);
        equal([prism.hp,prism.knot],[1,0],'中继棱镜不受伤不挂标');
        input(' ',false);tickUntil(()=>a.state==='hand','从后向前收回');
        if(has(18)){
          equal([boss.hp,m.coreReturns??0],[regentHealth,0],'长线维持零回程伤害');
          p.x=boss.x;p.y=3.4;input(' ',true);tickUntil(()=>m.coreShots===1,'绕后去程击中背核');
          equal(boss.hp<regentHealth,true,'背核真正扣血');
        }else equal([boss.hp<regentHealth,m.coreReturns,m.coreShots??0],[true,1,0],'从棱镜召回只命中背核一次');
      }
      parkAtRegentPrism([3,37]);
      boss.hp=regentHealth/2+10;boss.knot=t+5;
      input(' ',false);tickUntil(()=>boss.phase===2,'回程主击后的引爆将首领打至半血');
      equal([boss.phase,boss.knot,m.firstUse[37]],[2,0,undefined],'标记引爆触发换相时，复写也受阶段护盾阻挡');
    });

    check('移墙中途召回，预览、实际轨迹和读档后命中完全一致',()=>{
      parkAtRegentPrism([]);
      damage(boss,regentHealth,boss.x,boss.y-2);
      equal([boss.phase,boss.hp],[2,regentHealth/2],'越过半血的一击止于换相');
      const initialTop=mirrorWallAt(t).top;
      equal(mirrorGuideHits(boss,mirrorRecallPreview(),.6),false,'整趟处于护盾时间时不显示命中');
      p.x=mirror?10:6;p.y=9.35;
      tickUntil(()=>boss.shieldUntil-t<.055,'墙将到达轨道另一端');
      const path=mirrorRecallPreview(),raw=wallEntry(a,p,mirrorWallAt(t,wallArrowMargin));
      equal([raw!==null,path.length>2,mirrorGuideHits(boss,path,.6),mirrorWallAt(t).top>initialTop],[true,true,true,true],'直线被墙挡住，折线在护盾结束后命中背核');
      input(' ',false);for(let i=0;i<4;i++)tick(simulationStep);
      writeVoyage();const slot=readVoyage();
      equal([slot.state,a.state,boss.shieldUntil>t,placeName(slot.data)],['ready','back',true,'镜面议厅 · 执政官第 2 阶段'],'保存换相中的真实回程');
      function flight(){
        const samples=[];
        for(let i=0;i<360 && a.state==='back';i++){
          tick(simulationStep);
          const distance=Math.min(...path.slice(1).map((to,j)=>segmentDistance(a,path[j],to)));
          if(distance>1e-7)throw new Error('箭偏离释放前的预览 '+distance);
          samples.push([t,a.x,a.y,boss.hp,m.coreReturns??0,mirrorWallAt(t).top]);
        }
        equal([a.state,m.coreReturns,boss.hp<regentHealth/2],['hand',1,true],'绕墙回手且背核扣血一次');
        return samples;
      }
      const trace=flight();restoreVoyage(slot);equal(flight(),trace,'续玩逐步位置、墙位和扣血时刻一致');
      const invalid=JSON.parse(slot.raw);
      invalid.battle.enemies.find(e=>e.boss).shieldUntil+=20;
      equal(validVoyage(invalid),false,'拒绝无终点的移墙计时');
      const missingPrism=JSON.parse(slot.raw);
      missingPrism.battle.enemies=missingPrism.battle.enemies.filter(e=>!e.prism);
      equal(validVoyage(missingPrism),false,'拒绝缺少驻箭棱镜的编队');
    });

    check('执政官的侧炮串出强化跳，背侧的点射可供两种打断联动',()=>{
      enterMirrorTrial(runSeed,[0,3,22,26],regentRoom);
      input(' ',true);tickUntil(()=>Number.isFinite(m.firstUse[22]) && Number.isFinite(m.firstUse[26]),'经背后棱镜与侧炮引爆跃标雪崩');
      equal([boss.hp<regentHealth,a.visited.has(es.find(e=>e.prism)),m.coreShots>0],[true,true,true],'强化跳从后方伤到本体');

      enterMirrorTrial(runSeed,[6,0,23,25],regentRoom);
      p.x=8;p.y=3.55;
      tickUntil(()=>boss.charge,'等候首领点射');input(' ',true);
      tickUntil(()=>m.breaks===1,'背侧首击打断');
      equal([boss.charge,Number.isFinite(m.firstUse[23]),Number.isFinite(m.firstUse[25])],[false,true,true],'截跃与超频同时触发');

      enterMirrorTrial(runSeed,[3,6,24,27],regentRoom);
      es.find(e=>e.type===2).hp=0;p.x=8;p.y=3.55;
      input(' ',true);tickUntil(()=>a.hops===1,'后方首击挂标并定频');
      const firstTune=boss.tunedUntil;
      input('s',true);tickUntil(()=>p.y>6.5,'趁箭在后方时走回正面');input('s',false);
      tickUntil(()=>boss.charge && a.state==='wait','等候首领点射');
      writeVoyage();const marked=readVoyage();
      input(' ',false);tickUntil(()=>a.state==='hand','第一个易伤窗口内召回');
      equal([boss.phase,boss.hp,boss.knot,m.breaks],[2,regentHealth/2,0,0],'大额回程先触发半血换相，移墙清除标记与蓄力');
      restoreVoyage(marked);
      tickUntil(()=>t>=firstTune,'等首次定频结束，点射仍在蓄力');
      input(' ',false);tickUntil(()=>m.breaks===1,'回程引爆标记打断点射');
      equal([boss.charge,Number.isFinite(m.firstUse[24]),boss.tunedUntil>firstTune],[false,true,true],'标截让定频重新打开易伤窗口');
    });

    check('八层内核航图和分星区奖池',()=>{
      const rooms=new Set();
      for(let i=0;i<32;i++){
        const s=Math.imul(i,0x9e3779b1)>>>0,map=generateChart(s,2);
        equal([chartProblems(map),map.steps,map.nodes[map.start].room,map.nodes[map.prep].layer,map.nodes[map.boss].room],
          [[],8,galleryRoom,7,regentRoom],'种子内核有完整分岔、补给、整备与首领');
        equal(chartProblems(exampleChart(2,s)),[],'备用内核符合相同约束');
        map.nodes.forEach(node=>rooms.add(node.room));
      }
      equal([hatcheryRoom,beaconRoom,lockdownRoom].every(id=>rooms.has(id)),true,'三种遭遇可生成');
      newRun(runSeed);owned=[0,3,6];
      for(sector=0;sector<3;sector++){
        const offers=new Set(),shelf=new Set();
        for(let i=0;i<200;i++){
          for(const tier of ['normal','rescue','elite','prep'])for(const id of offerModules(tier,i%3))if(dockUnlocks.has(id))offers.add(id);
          for(const item of rollStock())if(dockUnlocks.has(item.id))shelf.add(item.id);
        }
        equal([...offers].sort(),sector?[30,33,35,39,40,45]:[],'普通、救援、精英和整备选卡遵守星区门槛');
        equal([...shelf].sort(),sector?[30,35,40]:[],'含重新进货的商店沿用相同门槛，只售普通和稀有');
      }
      authoredBossRun(runSeed);sector=2;
      const mirrorPool=voyagePool();
      for(const [root,mate,legend] of [[0,30,33],[3,37,39],[6,40,45]]){
        const build=[root,mate];
        let match;
        for(let sample=1;sample<=128 && match===undefined;sample++){
          const candidate=Math.imul(sample+runSeed,0x9e3779b1)>>>0;rng=candidate;
          if(drawModules(mirrorPool,build,'normal',random,newRewardHistory(),1).includes(legend))match=candidate;
        }
        equal(match!==undefined,true,'存在能正常翻出这张传说的种子');
        enterMirrorTrial(match,build,galleryRoom);flyMirrorBattle();restoreVoyage(readVoyage());
        const card=panelButtons().find(button=>Number(button.dataset.module)===legend);
        equal([card?.dataset.quality,Boolean(card?.querySelector('.combo'))],['legendary',true],'真实清舱选卡显示传说与持有卡的配合');
        card.click();restoreVoyage(readVoyage());
        equal([has(legend),logs.some(line=>line.includes('构筑成形') && line.includes(moduleCatalog[legend].name))],
          [true,true],'领取后重载仍持卡并保留成形舱位');
      }
    });

    check('分裂蜂巢与断链信标的命中、续跳和读档',()=>{
      const seedWith=room=>{let s=runSeed;while(!generateChart(s,2).nodes.some(node=>node.room===room))s++;return s;};
      enterMirrorTrial(seedWith(hatcheryRoom),[0,30],hatcheryRoom);
      let hive=es.find(e=>e.type===hiveType);t=1;
      p.x=hive.x;p.y=hive.y+.85;hive.hp=2;
      const before=es.length;
      input(' ',true);tickUntil(()=>hive.hp<=0,'首箭击破蜂巢');
      const brood=es.slice(before);
      equal([brood.length,brood.every(e=>e.type===0 && e.spawn<=t && dist(hive,e)<1),brood.includes(a.goal)],[3,true,true],'三只新蜂可立即承接续跳');
      loseEnemyHealth(hive,5);equal(es.length,before+3,'二次伤害不会重复孵化');
      writeVoyage();const split=readVoyage();equal(split.state,'ready','孵化和续跳可以存档');restoreVoyage(split);
      equal([es.length,es.includes(a.goal),a.goal.hp>0],[before+3,true,true],'重载保留新生蜂与箭的目标');

      enterMirrorTrial(seedWith(beaconRoom),[0,30],beaconRoom);
      let beacon=es.find(e=>e.type===beaconType),protectedGun=es.find(e=>e.type===2 && dist(e,beacon)<beaconRadius);
      t=1;p.x=protectedGun.x;p.y=protectedGun.y+.6;
      equal([inSilenceField(protectedGun),firstTarget()===protectedGun],[true,true],'信标圈内仍能直击');
      input(' ',true);tickUntil(()=>a.state==='wait','圈内停箭');
      equal([a.hops,a.last===protectedGun,Boolean(a.reboundUsed)],[1,true,false],'圈内阻止普通续跳和回旋');
      writeVoyage();equal(readVoyage().state,'ready','断链场内悬停存档');restoreVoyage(readVoyage());
      input(' ',false);tickUntil(()=>a.state==='hand','圈内可主动召回');
      beacon=es.find(e=>e.type===beaconType);beacon.hp=2;p.x=beacon.x;p.y=beacon.y+.5;
      input(' ',true);tickUntil(()=>beacon.hp<=0,'直接击破信标');
      equal([inSilenceField(beacon),Boolean(a.goal)],[false,true],'摧毁信标的同一击即恢复续跳');
    });

    check('回旋每趟一次，永鸣跨趟保留第三击与频能',()=>{
      shotFixture([0,30,33])(6);
      input(' ',true);tickUntil(()=>a.reboundUsed,'孤敌触发折回');
      equal([a.hops,Boolean(a.bend),m.ringBeat],[1,true,1],'回旋使用一段新弧线');
      writeVoyage();equal(readVoyage().state,'ready','折回中的曲线可读档');restoreVoyage(readVoyage());
      tickUntil(()=>a.state==='wait','第二击后停箭');
      equal([a.hops,a.energy,m.ringBeat,50-es[0].hp],[2,2,2,4],'第一次发箭只有两次普通命中');
      input(' ',false);tickUntil(()=>a.state==='hand' && a.catchRemaining===undefined && a.echoRemaining===undefined,'等待普通节奏的下一发');
      writeVoyage();restoreVoyage(readVoyage());input(' ',true);
      equal(outboundPowered(),true,'不同出手的第三次命中已加速');
      tickUntil(()=>a.hops===1,'命中第三拍');
      equal([50-es[0].hp,a.energy,m.ringBeat,m.boosts,Number.isFinite(m.firstUse[33])],[8,3,0,1,true],'第三击基础伤害翻倍，额外两频能');
      const bad=JSON.parse(JSON.stringify(captureVoyage()));bad.battle.metrics.ringBeat=3;
      equal(validVoyage(bad),false,'计数不能越过第三击');
      const turret=shotFixture([0,2,33]),targets=[5,7,9,11].map(turret);
      input(' ',true);tickUntil(()=>a.hops===4,'命中四个不同炮台');
      equal(targets.map(e=>50-e.hp),[2,2,4,4],'第三击永鸣，第四击仍有跃基础频段强化');
    });

    check('刻痕叠层与终刻、复写延迟引爆',()=>{
      const make=shotFixture([3,35]),marked=make(6);
      make(8.5);input(' ',true);tickUntil(()=>a.hops>=7,'主箭多次经过两台炮');
      equal(marked.etch,2,'再次命中挂刻痕，上限两层');
      const hp=marked.hp;detonateMark(marked,false);
      equal([hp-marked.hp,marked.etch??0,marked.knot],[4,0,0],'本次引爆消耗两层');
      markEnemy(marked,true);markEnemy(marked,true);marked.knot=t-.01;markEnemy(marked,true);
      equal(marked.etch??0,0,'过期后重新挂标从零层开始');
      const damage=[];
      for(const extra of [[],[37],[39],[37,39]]){
        const turret=shotFixture([3,...extra]);turret(6);turret(8.5);
        input(' ',true);tickUntil(()=>a.hops===2,'经过两个目标');
        input(' ',false);tickUntil(()=>m.back===1,'回程真实引爆');
        const start=es[0].hp+2,when=t;
        if(extra.includes(39)){
          equal([es[0].aftermarks.length,es[0].knot>t],[1,extra.includes(37)],'首次引爆留下延时刻印');
          writeVoyage();const slot=readVoyage();equal(slot.state,'ready','待引爆的刻印可保存');restoreVoyage(slot);
          tickUntil(()=>t>when+.37,'接近触发时间');equal(es[0].hp,start-2,'尚未到 0.4 秒');
        }
        tickUntil(()=>t>when+.41,'延时到期');damage.push(start-es[0].hp);
        equal(es[0].aftermarks??[],[],'刻印只结算一次');
      }
      equal(damage,[2,2,7,10],'相同回程下单卡、组合的引爆伤害');
    });

    check('不同出手的终刻各按原时刻结算，首领换阶段清除剩余刻印',()=>{
      const target=shotFixture([3,39])(6);
      markEnemy(target);detonateMark(target,false);
      tickUntil(()=>t>=.12,'第二次出手');
      input(' ',true);markEnemy(target);detonateMark(target,false);
      input(' ',false);
      const times=[...target.aftermarks];
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','同一敌人上的两个延迟可存档');
      restoreVoyage(slot);const before=es[0].hp;
      tickUntil(()=>t>times[0],'第一个刻印到期');
      equal([es[0].hp,es[0].aftermarks],[before-5,[times[1]]],'第二个刻印继续计时');
      tickUntil(()=>t>times[1],'第二个刻印到期');equal([es[0].hp,es[0].aftermarks],[before-10,undefined],'第二次独立结算');

      enterMirrorTrial(runSeed,[3,39],regentRoom);t=1;
      markEnemy(boss);detonateMark(boss,false);loseEnemyHealth(boss,boss.hp);
      equal([boss.phase,boss.aftermarks,boss.knot],[2,undefined,0],'首领半血清刻印与标记');
      const hp=boss.hp;tickUntil(()=>t>1.45,'越过原刻印期限');equal(boss.hp,hp,'换阶段不重复扣血');
    });

    check('抢拍缩短可截首击，寂静钟共用冷却并持久化六个传说',()=>{
      function arrival(build,charged){
        const gun=shotFixture(build)(7.6);if(charged)chargeTarget(gun);
        input(' ',true);tickUntil(()=>a.hops===1,'首次命中');
        return t;
      }
      const ordinary=arrival([6],true),quick=arrival([6,40],true);
      equal(Math.abs(ordinary/quick-1.4)<.02,true,'同一路径的蓄力首击快四成');
      equal(arrival([6,40],false),arrival([6],false),'无蓄力目标按普通速度命中');
      const turret=shotFixture([6,45]);let gun=turret(6);turret(8.8);turret(10);
      chargeTarget(gun);a.resonant=true;
      shots=[1,2,2.99,3.01].map(dx=>({x:6+dx,y:5,speed:0,angle:0}));
      input(' ',true);tickUntil(()=>m.breaks===1,'共鸣首击打断');
      equal([es.map(e=>50-e.hp),m.bellClears,shots.length,arrowBursts.filter(b=>b.kind==='bell').length],
        [[8,4,0],3,1,1],'同一击满足两种触发也只敲一次，圈外敌弹和敌人保留');
      const start=t;input(' ',false);
      writeVoyage();const slot=readVoyage();equal(slot.state,'ready','钟波冷却存档');restoreVoyage(slot);
      tickUntil(()=>t>=start+2.98,'冷却将满');ringBell(es[0]);equal(m.bellReady,start+3,'冷却期无法重复敲钟');
      tickUntil(()=>t>=start+3,'冷却完成');ringBell(es[0]);equal(m.bellReady>start+5.99,true,'再次触发');
      owned=[0,3,6,25,26,27,33,39,45];
      for(const id of [25,26,27,33,39,45])playLegend(id,es[0]);
      writeVoyage();const all=readVoyage();equal(all.state,'ready','激活超过三种传说的旧版式 v2 存档可读');restoreVoyage(all);
      playLegend(45,es[0]);equal([...rewardHistory.activated].sort(),[25,26,27,33,39,45],'六种首次触发各记一次');
    });

    check('新航次从母舰实际穿门至第 23 舱，一次兑付后揭示三段航图',()=>{
      enterCarrierTrial(runSeed,[0,3,22,26,12,13,15,17]);setHealth(capacity());
      flyDockBattle();restoreVoyage(readVoyage());
      equal(panelButtons()[1].textContent.includes('8 舱'),true,'母舰结算明示续航长度');
      const bank=meta.echoes;panelButtons()[1].click();hallDoors[0].button.click();arrive();
      const path=chartRoutes(chart).find(trail=>trail.every(id=>chart.nodes[id].type!=='event'))??chartRoutes(chart)[0];
      for(let i=0;i<path.length;i++){
        equal([sector,currentNode().id,currentNode().layer],[2,path[i],i+1],'实际舱门通向选定的下一层');
        if(phase==='play'){
          if(n===galleryRoom || n===regentRoom)flyMirrorBattle();else flyDockBattle();
          equal(phase==='end' && p.hp>0,true,'实战清舱 '+names[n]+' L'+(i+1));
        }
        const saved=readVoyage();equal(saved.state,'ready','保存本舱战斗或服务结算');restoreVoyage(saved);
        while(phase==='end' && pendingReward){
          const choices=panelButtons(),kind=pendingReward.kind;
          if(kind==='shop'){
            const repair=choices.find(b=>b.textContent.includes('修理包') && !b.disabled);
            (repair??choices.at(-1)).click();
          }else if(kind==='story')choices.at(-1).click();
          else if(kind==='prep' || kind==='repair')(choices[0].disabled?choices.at(-1):choices[0]).click();
          else choices[0].click();
          if(phase==='play'){flyDockBattle();restoreVoyage(readVoyage());}
        }
        if(i<path.length-1){hallDoors.find(d=>d.key===path[i+1]).button.click();arrive();}
      }
      equal([completedRoutes.map(r=>r.length),route.length,revealed,readVoyage().state,meta.echoes-bank],
        [[7,8],8,true,'empty',runEchoes],'第 23 舱全额结算');
      panelButtons()[0].click();equal(document.querySelectorAll('#route-map svg').length,3,'三张航图');
    });

    check('箭匠在母舰击破时永久开放，旧胜利回执与途中旧档分别恢复',()=>{
      const saved=localStorage.getItem(heavyArrowKey),remembered=carrierVictory;
      function clearVictory(){localStorage.removeItem(heavyArrowKey);carrierVictory=false;}
      function loadOld(slot){
        const data=JSON.parse(slot.raw);delete data.voyageArrow;
        localStorage.setItem(voyageKey,JSON.stringify(data));
        equal(restoreVoyage(readVoyage()),true,'老版 v2 可以续玩');
      }
      try{
        clearVictory();newRun(runSeed);instruments['smith-open'].click();
        equal([phase,smithButton('重鸣').disabled,smithButton('重鸣').textContent.includes('击破船坞首领')],['smith',true,true],'第一次出航能看到解锁条件');panelButtons().at(-1).click();
        enterCarrierTrial(runSeed,[0,3,22,26]);loadOld(readVoyage());
        equal([voyageArrow,knowsHeavyArrow()],['标准',false],'战斗中的旧母舰未达成解锁');
        const wallet=meta.echoes;flyDockBattle();const receipt=readVoyage();
        equal([p.hp>0,localStorage.getItem(heavyArrowKey),meta.echoes,pendingReward.text.includes('重鸣箭')],[true,'1',wallet,true],'实际击破即解锁，无需先结算');
        clearVictory();const oldReceipt=JSON.parse(receipt.raw);delete oldReceipt.voyageArrow;
        localStorage.setItem(voyageKey,JSON.stringify(oldReceipt));showMainMenu();
        equal(knowsHeavyArrow(),true,'主菜单先补记旧胜利，直接开新局也能保留解锁');
        clearVictory();loadOld(receipt);
        equal([voyageArrow,knowsHeavyArrow()],['标准',true],'旧胜利回执补记击破');
        panelButtons()[1].click();hallDoors[0].button.click();arrive();
        clearVictory();loadOld(readVoyage());
        equal([sector,knowsHeavyArrow()],[2,true],'旧内核航次的已完成星区也可补记');
        p.hp=0;tick(simulationStep);carrierVictory=false;
        equal([readVoyage().state,knowsHeavyArrow()],['empty',true],'续航战败后仍永久可用');
        newRun(runSeed);instruments['smith-open'].click();smithButton('重鸣').click();
        equal([phase,voyageArrow,owned,readVoyage().data.voyageArrow],['hub','重鸣',[],'重鸣'],'中转舱切换并保存，背包为空');
        const selected=readVoyage();showMainMenu();document.getElementById('menu-load').click();
        equal(document.getElementById('save-summary').textContent.includes('重鸣箭'),true,'选槽摘要显示当前箭型');
        document.getElementById('slot-accept').click();hallDoors[0].button.click();arrive();instruments['smith-open'].click();
        equal([phase,voyageArrow,instruments['smith-open'].hidden],['play','重鸣',true],'出航后不能再开箭匠');
        const battle=readVoyage();showMainMenu();document.getElementById('menu-training').click();
        equal([voyageArrow,readVoyage().raw],['标准',battle.raw],'重练沿用标准箭，保留航次原档');
        trainingSkip.click();restoreVoyage(readVoyage());
        equal(voyageArrow,'重鸣','重练后继续本次的重鸣箭');
        localStorage.setItem(voyageKey,selected.raw);restoreVoyage(readVoyage());
        instruments['smith-open'].click();panelButtons()[0].click();
        equal([voyageArrow,phase,readVoyage().data.voyageArrow],['标准','hub','标准'],'出航前可以改回标准箭并保存');
        newRun(runSeed);equal([voyageArrow,knowsHeavyArrow()],['标准',true],'新航次默认标准箭，可以再次选重鸣');
      }finally{if(saved===null)localStorage.removeItem(heavyArrowKey);else localStorage.setItem(heavyArrowKey,saved);carrierVictory=remembered;}
    });

    check('重鸣去回程速度、基础宽度，压舱区分主动、悬停与系统召回',()=>{
      const rounded=n=>Number(n.toFixed(3));
      for(const [type,expected] of [['标准',[2,12,.6,1.1]],['重鸣',[1.4,8.4,1.2,1.7]]]){
        practiceTargets();voyageArrow=type;input(' ',true);
        for(let i=0;i<48;i++)tick(simulationStep);
        input(' ',false);
        equal([rounded(a.x-p.x),rounded(recallSpeed()),a.returnRadius,recallRadius([5])],expected,'同一路径发射 0.2 秒后召回 '+type);
      }
      const turret=shotFixture([56]);voyageArrow='重鸣';turret(7);
      input(' ',true);tickUntil(()=>a.state==='wait','单靶命中后悬停');
      equal(rounded(recallSpeed()),10.5,'悬停预览按主动召回预测');
      input(' ',false);tick(simulationStep);writeVoyage();const slot=readVoyage();
      equal([a.deliberate,!!a.ballast,Number.isFinite(m.firstUse[56]),slot.state],[false,true,true,'ready'],'悬停手动召回也触发压舱');
      restoreVoyage(slot);equal([a.state,rounded(recallSpeed())],['back',10.5],'回程中续档保留主动加速');
      tickUntil(()=>a.state==='hand','加速箭回手');input(' ',true);
      equal(a.ballast,undefined,'下一次发箭重新判定');
      window.onblur();
      equal([phase,a.state,rounded(recallSpeed()),!!a.ballast],['paused','back',8.4,false],'失焦召回没有压舱加速');
      const auto=shotFixture([20,56]);voyageArrow='重鸣';auto(7);input(' ',true);
      tickUntil(()=>a.state==='back','静默自动召回');
      equal([rounded(recallSpeed()),m.firstUse[56]],[8.4,undefined],'自动召回也维持基础速度');
      practiceTargets([56]);voyageArrow='重鸣';input(' ',true);tick(simulationStep);input(' ',false,undefined,false);
      equal([a.state,rounded(recallSpeed()),m.firstUse[56]],['back',8.4,undefined],'触点被系统取消时不触发压舱');
    });

    check('重鸣实扫宽度与重碾逐敌伤害，穿过第一名后原位续玩',()=>{
      function lineUp(type,build){
        const add=shotFixture(build);voyageArrow=type;
        for(const x of [9,7,5])add(x).y=5.8;
        releaseFrom(11.5,5,es[0]);
      }
      const damageTaken=()=>es.map(e=>50-e.hp);
      lineUp('标准',[]);tickUntil(()=>a.state==='hand','标准回手');
      equal(damageTaken(),[0,0,0],'距线 0.8 格时标准箭无法命中');
      lineUp('重鸣',[56,57]);
      tickUntil(()=>a.crushHits===1,'击中第一个目标');writeVoyage();
      const slot=readVoyage();equal(slot.state,'ready','同趟首次命中后可保存');
      const bad=JSON.parse(slot.raw);bad.battle.arrow.crushHits=2;equal(validVoyage(bad),false,'命中序号不可超过已接触目标数');
      restoreVoyage(slot);tickUntil(()=>a.state==='hand','重鸣读档后继续穿过两敌');
      equal([damageTaken(),m.back,Number.isFinite(m.firstUse[57])],[[4,6,6],3,true],'第一名只受基础伤害，第二名及以后各多受两点');
      releaseFrom(11.5,5,es[0]);tickUntil(()=>a.state==='hand','下一趟重新计数');
      equal(damageTaken(),[8,12,12],'同一敌人每趟只受一次回程直接伤害');
      lineUp('重鸣',[57]);es[0].ward=1;tickUntil(()=>a.state==='hand','穿过有盾靶列');
      equal([damageTaken(),m.back],[[0,4,6],2],'护盾吸收的伤害不计入有效命中或提前开启重碾');
      lineUp('重鸣',[20,57]);tickUntil(()=>a.state==='hand','静默倍率');
      equal(damageTaken(),[8,12,12],'重鸣与重碾进入回程直接伤害后再翻倍');
    });

    check('重鸣专属只通过装备箭型的战利品和货架出现，用原种子恢复',()=>{
      for(const type of ['标准','重鸣']){
        newRun(runSeed);voyageArrow=type;hallDoors[0].button.click();arrive();
        equal(offerModules('roots'),moduleRoots,'开局首抽保留三基础频段');
        owned=[3];writeVoyage();const start=readVoyage();
        const draws=()=>Array.from({length:100},()=>[...offerModules('normal'),...rollStock().map(item=>item.id)]);
        const first=draws();restoreVoyage(start);equal(draws(),first,'续档后的选牌与货架顺序一致');
        for(const offset of [0,3]){
          const ids=first.flatMap(row=>row.slice(offset,offset+3));
          equal([ids.includes(56),ids.includes(57)],[type==='重鸣',type==='重鸣'],'正常奖励和商店都遵守专属门槛');
        }
        const bad=JSON.parse(start.raw);delete bad.voyageArrow;bad.owned.push(56);
        equal(validVoyage(bad),false,'旧标准箭航次不能混入重鸣卡');
      }
      equal([canTakeModule(moduleCatalog[57],[18],'重鸣'),canTakeModule(moduleCatalog[18],[57],'重鸣')],[false,false],'失真长线和完全依赖回程伤害的重碾双向互斥');
      legacyRun(launchPoolVersion()===2?0:3);voyageArrow='重鸣';owned=[3];crystals=6;route=[chart.start];
      enterNode(chart.nodes.find(node=>node.type==='shop').id);
      const index=pendingReward.stock.findIndex(item=>item.id===57),button=panelButtons()[index];
      equal([button?.disabled,button?.textContent.includes('重鸣箭专属'),pendingReward.stock[index]?.price],[false,true,6],'实装商店出售稀有重碾');
      const oldShelf=readVoyage().data;delete oldShelf.voyageArrow;
      equal(validVoyage(oldShelf),false,'标准箭的旧货架不可含重鸣专属');
      button.click();button.click();restoreVoyage(readVoyage());
      equal([owned,crystals,pendingReward.stock[index].sold,panelButtons()[index].disabled],[[3,57],0,true,true],'买入只扣一次，续档保留专属与已售货位');
    });

    check('借势只给去程击破后的下一跳加两格，跨距计入追击',()=>{
      for(const active of [false,true]){
        const gun=shotFixture(active?[0,29,52]:[0,29]);
        const first=gun(5),second=gun(10.5),third=gun(15.5);first.hp=2;
        input(' ',true);tickUntil(()=>first.hp<=0,'首击击破');
        if(active){
          equal([a.goal===second,a.momentum,m.momentumLinks],[true,undefined,1],'跨越五点五格并消耗借势');
          tickUntil(()=>a.state==='wait','跨距命中后停箭');
          equal([second.hp,third.hp,a.energy,m.firstUse[29]!==undefined],[47,50,2,true],'远跳享受追击，下一段恢复四格');
        }else equal([a.state,second.hp,m.momentumLinks],['wait',50,undefined],'无借势无法越过间隔');
      }
      const gun=shotFixture([52]),one=gun(5),two=gun(8),three=gun(13);one.hp=2;
      input(' ',true);tickUntil(()=>a.state==='wait','短距离也消耗一次借势');
      equal([two.hp,three.hp,m.momentumLinks,a.momentum],[48,50,undefined,undefined],'正常半径内的接力不会额外续送一次');
      const walled=shotFixture([52]);n=galleryRoom;const near=walled(5),far=walled(10.5);near.hp=2;
      input(' ',true);tickUntil(()=>a.state==='wait','镜墙遮挡远方炮台');
      equal([a.goal?.type,far.hp,a.momentum,m.momentumLinks],[undefined,50,true,undefined],'借势沿用遮挡判定');
    });

    check('借势等待增援时可以读档，召回、副箭与引爆不能留下额外跳距',()=>{
      const gun=shotFixture([52]),one=gun(5),late=gun(11);one.hp=2;late.spawn=2;
      input(' ',true);tickUntil(()=>a.state==='wait','击破后等待尚未登场的远靶');
      writeVoyage();const parked=readVoyage();
      equal([parked.state,parked.data.battle.arrow.momentum],['ready',true],'悬停保存尚未用掉的借势');
      const bad=JSON.parse(parked.raw);bad.owned=[];equal(validVoyage(bad),false,'借势状态需要该卡');
      restoreVoyage(parked);input(' ',false);equal(a.momentum,undefined,'召回清除本次击破加成');
      restoreVoyage(savedSlot(parked.raw));tickUntil(()=>m.momentumLinks===1,'旧位置接通六格边界的增援');
      equal([a.goal===es[1],a.momentum],[true,undefined],'重载后只用一次');
      const make=shotFixture([52]),victim=make(5);victim.ward=1;victim.hp=2;
      input(' ',true);tickUntil(()=>a.state==='wait','主箭击碎护盾');
      equal([victim.hp,a.momentum],[2,undefined],'破盾不计击破');
      splitArrow(victim);equal([victim.hp<=0,a.momentum],[true,undefined],'副箭击破不借势');
      const target=shotFixture([3,52])(5);target.knot=t+5;target.hp=2;detonateMark(target,false);
      equal([target.hp<=0,a.momentum],[true,undefined],'标记伤害不借势');
    });

    check('悬停箭靠近摇杆时，换位按钮避让并保留实际落点',()=>{
      shotFixture([53])(6);input(' ',true);tickUntil(()=>a.state==='wait','准备换位');
      const stick=instruments.stick,button=instruments['swap-arrow'];
      const layout=[[playCanvas,'clientWidth',576],[playCanvas,'clientHeight',360],[button,'offsetWidth',44],
        [stick,'offsetWidth',100],[stick,'offsetLeft',20],[stick,'offsetTop',220]];
      try{
        for(const [node,key,value] of layout)Object.defineProperty(node,key,{configurable:true,value});
        a.x=130/pixelsPerUnit;a.y=270/pixelsPerUnit;updateSwapTarget();
        equal(button.classList.contains('beside-stick'),true,'按钮边缘碰到摇杆也会避让');
        a.x=8;a.y=5;updateSwapTarget();
        equal([button.classList.contains('beside-stick'),button.style.left,button.style.top],[false,'50%','50%'],'离开摇杆后继续跟随悬停箭');
        a.x=2;a.y=8;updateSwapTarget();
        equal([parseFloat(button.style.left)-22>120,button.style.top,button.disabled],[true,'270px',false],'整个可点区域都在摇杆右侧');
        Object.defineProperty(stick,'offsetLeft',{configurable:true,value:456});
        a.x=14;updateSwapTarget();
        equal([button.classList.contains('beside-stick'),parseFloat(button.style.left)+22<456],[true,true],'右侧摇杆向左避让');
        a.x=2;updateSwapTarget();
        button.click();
        equal([p.x,p.y,m.swaps],[2,8,1],'点摇杆旁的按钮仍传到悬停箭的位置');
      }finally{for(const [node,key] of layout)delete node[key];}
    });

    check('键盘换位只交换位置，冷却与保护可原样续档',()=>{
      const target=shotFixture([53])(6);input(' ',true);
      keyboard('e',true);equal(m.swaps,undefined,'去程按 E 不会换位');
      tickUntil(()=>a.state==='wait','孤立炮台留下悬停箭');
      const old=[p.x,p.y,a.x,a.y],energy=a.energy,hp=target.hp;
      keyboard('E',true);keyboard('E',false);
      equal([p.x,p.y,a.x,a.y,a.energy,target.hp,m.back,m.swaps,a.state],[old[2],old[3],old[0],old[1],energy,hp,0,1,'wait'],'按 E 交换端点且不造成途中伤害');
      equal([keys.has(' '),inCatchWindow(),m.swapReady===t+4,inv===t+.2],[true,false,true,true],'保留按住状态，记录一次保护与冷却');
      const slot=readVoyage(),at=t,due=m.swapReady;
      equal(slot.state,'ready','换位落地即可续档');
      const invalid=JSON.parse(slot.raw);invalid.battle.metrics.swapReady+=.3;equal(validVoyage(invalid),false,'超长冷却档无效');
      restoreVoyage(slot);updateBattleHud();equal([m.swapReady,inv,instruments['swap-arrow'].disabled],[due,at+.2,true],'冷却按钮及保护经过读档仍然有效');
      t=at+.199;hurt();equal(m.hurt,0,'在 0.2 秒内受保护');
      t=at+.2;hurt();equal(m.hurt,1,'保护到期后重新受击');
      t=due-.001;swapWithArrow();equal(m.swaps,1,'四秒前不能重用');
      const protectedUntil=due+.7;t=due;inv=protectedUntil;updateBattleHud();instruments['swap-arrow'].click();
      equal([p.x,p.y,a.x,a.y,m.swaps,inv],[...old,2,protectedUntil],'四秒整重新可用，更长的受击无敌保留');
      input(' ',false);equal([a.state,inCatchWindow()],['back',false],'松手仍按常规召回');
      swapWithArrow();equal(m.swaps,2,'回程不能换位');
    });

    check('换位遵守有效落点，交换后从玩家原位续跳',()=>{
      const gun=shotFixture([53]),parked=gun(7);
      input(' ',true);tickUntil(()=>a.state==='wait','准备换位');const home={x:p.x,y:p.y};
      for(const [roomId,x,y] of [[4,8,2],[carrierRoom,8,carrierDeckEdge-.1],[0,.2,5],[galleryRoom,8,4.5]]){
        n=roomId;a.x=x;a.y=y;updateBattleHud();swapWithArrow();
        equal([p.x,p.y,m.swaps,m.swapReady,instruments['swap-arrow'].disabled],[home.x,home.y,undefined,undefined,true],'不可站立的落点不消耗换位');
      }
      n=4;p.x=5;p.y=3;a.x=11;a.y=3;
      const nearby=gun(5);nearby.y=4.5;
      swapWithArrow();
      equal([p.x,p.y,a.x,a.y,a.goal===nearby,a.fromX,a.fromY,parked.hp,m.back],[11,3,5,3,true,5,3,48,0],'隔板两边落点合法，交换不沿线碰撞，箭从新起点续跳');
      const empty=shotFixture([])(6);input(' ',true);tickUntil(()=>a.state==='wait','普通悬停');
      updateBattleHud();keyboard('e',true);
      equal([instruments['swap-arrow'].hidden,m.swaps,empty.hp],[true,undefined,48],'未取得模块时隐藏换位并保留单键操作');
    });

    check('标准箭专属入池，旧 v2 航次保留原奖励与商店序列',()=>{
      const pulls=()=>Array.from({length:50},()=>[...offerModules('normal'),...rollStock().map(r=>r.id)]);
      for(const type of ['标准','双生','重鸣']){
        newRun(runSeed);voyageArrow=type;owned=[3];
        const drawn=pulls();
        for(const start of [0,3]){
          const ids=drawn.flatMap(row=>row.slice(start,start+3));
          equal([ids.includes(52),ids.includes(53)],[type==='标准',type==='标准'],'奖励与货架分别遵守标准箭专属前置');
        }
      }
      legacyRun(launchPoolVersion()===2?0:3);owned=[3];crystals=6;route=[chart.start];enterNode(chart.nodes.find(node=>node.type==='shop').id);
      const index=pendingReward.stock.findIndex(item=>item.id===53),shelf=readVoyage();
      equal([shelf.state,index>=0,panelButtons()[index]?.textContent.includes('标准箭专属')],['ready',true,true],'真实商人提供稀有换位');
      panelButtons()[index].click();restoreVoyage(readVoyage());
      equal([has(53),crystals,pendingReward.stock[index].sold],[true,0,true],'购入后续档保留价格和已售标记');
      equal([canTakeModule(moduleCatalog[20],[53]),canTakeModule(moduleCatalog[53],[20])],[false,false],'失真静默与换位双向互斥');

      launchVoyage(24);owned=[3];standardExclusives=false;rewardHistory=newRewardHistory();
      pendingReward=moduleReward('normal','舱室已清');phase='end';showReward();writeVoyage();
      const old=JSON.parse(readVoyage().raw);delete old.standardExclusives;
      const expected=pulls();const slot=savedSlot(JSON.stringify(old));equal(slot.state,'ready','旧版待选牌面可读');restoreVoyage(slot);
      equal([pendingReward.options,rng,pulls()],[old.reward.options,old.rng,expected],'旧档牌面与后续奖励、商店随机序列保留');
      equal(voyagePool().some(card=>card.arrow==='标准'),false,'旧航次继续使用原池');
      newRun(runSeed);const base=JSON.parse(readVoyage().raw);delete base.standardExclusives;
      restoreVoyage(savedSlot(JSON.stringify(base)));hallDoors[0].button.click();arrive();
      equal([standardExclusives,voyagePool().some(card=>card.id===53)],[true,true],'旧档在中转舱尚未出航时使用新牌池');
    });

    function savedSlot(raw){
      localStorage.setItem(voyageKey,raw);return readVoyage();
    }
    function twinTargets(modules,positions){
      const turret=shotFixture(modules);voyageArrow='双生';twinArrow={...p,state:'hand'};
      return positions.map(x=>turret(x));
    }

    check('裂刃守卫击破解锁双生，旧通关回执与船坞存档可以补记',()=>{
      const old=[localStorage.getItem(twinArrowKey),localStorage.getItem(heavyArrowKey),outerVictory,carrierVictory];
      function clear(){outerVictory=carrierVictory=false;localStorage.removeItem(twinArrowKey);localStorage.removeItem(heavyArrowKey);}
      try{
        clear();newRun(runSeed);instruments['smith-open'].click();
        equal([smithButton('双生').disabled,smithButton('双生').textContent.includes('击破外环首领')],[true,true],'出航前显示外环解锁条件');
        panelButtons().at(-1).click();route=chartRoutes(chart)[0].slice(0,-1);enterNode(chart.boss);
        restoreVoyage(readVoyage());equal(knowsTwinArrow(),false,'守卫战斗中不能补记');
        flyDockBattle();
        const receipt=readVoyage();
        equal([phase,p.hp>0,knowsTwinArrow(),pendingReward.note?.includes('双生箭')||pendingReward.text?.includes('双生箭')],['end',true,true,true],'用战斗操作击破即可解锁');
        clear();const legacy=JSON.parse(receipt.raw);delete legacy.voyageArrow;
        localStorage.setItem(voyageKey,JSON.stringify(legacy));showMainMenu();
        equal([knowsTwinArrow(),knowsHeavyArrow(),readVoyage().state],[true,false,'ready'],'主菜单保留旧外环的胜利，两个里程碑独立');
        document.getElementById('menu-load').click();document.getElementById('slot-accept').click();
        panelButtons()[0].click();hallDoors[0].button.click();arrive();clear();restoreVoyage(readVoyage());
        equal([sector,knowsTwinArrow(),voyageArrow],[1,true,'标准'],'旧船坞进度也可证明已通关外环');
        p.hp=0;tick(simulationStep);outerVictory=false;
        newRun(runSeed);instruments['smith-open'].click();smithButton('双生').click();
        equal([knowsTwinArrow(),voyageArrow,readVoyage().data.voyageArrow],[true,'双生','双生'],'续航失败仍可在新航次装备');
        restoreVoyage(readVoyage());hallDoors[0].button.click();arrive();const slot=readVoyage();
        equal([slot.state,twinArrow.state],['ready','hand'],'从中转舱实际进入双箭战斗');
        showMainMenu();document.getElementById('menu-training').click();
        equal([voyageArrow,twinArrow,readVoyage().raw],['标准',null,slot.raw],'训练使用标准箭且保留双生存档');
        trainingSkip.click();restoreVoyage(readVoyage());
        equal([voyageArrow,twinArrow.state],['双生','hand'],'从练习返回仍能继续双生航次');
      }finally{
        [twinArrowKey,heavyArrowKey].forEach((key,i)=>old[i]===null?localStorage.removeItem(key):localStorage.setItem(key,old[i]));
        outerVictory=old[2];carrierVictory=old[3];
      }
    });

    check('双箭分头出发，错时回手读档，最后一支只开一次完美接箭',()=>{
      const [near,far]=twinTargets([],[5,10]);
      input(' ',true);
      equal([a.goal===near,twinArrow.goal===far,jumpReach(false),m.dividedCasts],[true,true,3,1],'两支独立锁敌且半径三格');
      tickUntil(()=>a.state==='wait' && twinArrow.state==='out','一支悬停另一支仍在飞行');
      tickUntil(()=>twinArrow.state==='wait','两支命中不同目标');
      equal([near.hp,far.hp,a.energy,twinArrow.energy],[49,49,1,1],'各自基础去程伤害和频能');
      input(' ',false);tickUntil(()=>a.state==='hand' && twinArrow.state==='back','近箭先到');
      equal([volleyState(),inCatchWindow(),m.active+m.passive],['back',false,1],'整次召回只记一次，先到的箭没有接箭窗口');
      input(' ',true);equal(m.twinCasts,1,'提前按键不会单独发出近箭');input(' ',false);
      writeVoyage();const slot=readVoyage(),positions=[a.x,twinArrow.x,p.x,t];
      equal(slot.state,'ready','错时回手可保存');
      const invalid=JSON.parse(slot.raw);invalid.battle.arrow.catchRemaining=.15;
      equal(validVoyage(invalid),false,'远箭在途时不能伪造接箭窗口');
      restoreVoyage(slot);equal([a.x,twinArrow.x,p.x,t],positions,'两支箭均原位恢复');
      tickUntil(arrowsHome,'最后一箭回手');
      equal([inCatchWindow(),a.catchRemaining,twinArrow.catchRemaining],[true,.15,undefined],'唯一窗口从最后回手时开始');
      input(' ',true);equal([catchStreak,m.twinCasts,a.resonant,twinArrow.resonant],[1,2,true,true],'双发享受一次共鸣');
      tickUntil(()=>a.hops===1 && twinArrow.hops===1,'双箭完成共鸣首击');
      equal([es[0].hp,es[1].hp],[45,48],'远箭返程曾扫过近靶，共鸣的首击额外伤害仅给最先抵达的一箭');
      input(' ',false);input(' ',true);tickUntil(()=>m.twinCasts===3,'提前按住等两支回手后自动再发');
      equal([catchStreak,a.resonant,twinArrow.resonant],[0,false,false],'提前长按没有额外共鸣');
    });

    check('交错与合流按同趟有效直击配对，回程中途续档不会重算',()=>{
      for(const [build,loss] of [[[],2],[[54],3],[[55],5],[[54,55],6]]){
        const [target]=twinTargets(build,[7]);input(' ',true);
        equal([a.goal===target,twinArrow.goal===target],[true,true],'单个目标时两箭都可攻击');
        a.x=11;twinArrow.x=8.4;input(' ',false);
        tickUntil(()=>target.hp<50,'第一条回程单独命中');
        equal([target.hp,m.mergeHits??0,m.crossHits??0],[49,0,0],'第一支没有独立取得配对加成');
        writeVoyage();const slot=readVoyage();equal(slot.state,'ready','两击之间可存档');
        restoreVoyage(slot);tickUntil(arrowsHome,'第二箭穿过后收齐');
        equal([50-es[0].hp,m.back,m.crossHits??0,m.mergeHits??0],[loss,2,Number(build.includes(54)),Number(build.includes(55))],'同一敌人同趟各触发一次');
        input(' ',true);equal([a.crossPending,twinArrow.returnDamaged],[undefined,undefined],'下一趟重新匹配');
      }
      const [guard]=twinTargets([54,55],[7]);guard.ward=1;
      input(' ',true);a.x=11;twinArrow.x=8.4;input(' ',false);tickUntil(arrowsHome,'穿过护盾');
      equal([guard.hp,m.back,m.crossHits??0,m.mergeHits??0],[49,1,0,0],'被护盾吸收的命中不能给另一箭配对');
      const [solo]=twinTargets([54],[7]);input(' ',true);
      tickUntil(()=>volleyState()==='wait','单目标去程合击');equal([solo.hp,m.crossHits],[47,1],'两支基础去程各一点，交错额外一点');
      damage(solo,2,0,0,'split');equal(m.crossHits,1,'传说的副箭不会参与交错');
    });

    check('双生的每趟模块次数、自动召回与充能柱',()=>{
      const [left,right]=twinTargets([3,26,37,51],[5,10]);
      left.knot=right.knot=t+5;input(' ',true);input(' ',false);
      detonateMark(left,true,a);detonateMark(right,true,twinArrow);
      equal([left.rests?.length,right.rests,a.avalancheUsed,twinArrow.avalancheUsed,a.rewriteUsed,twinArrow.rewriteUsed],[1,undefined,true,undefined,true,undefined],'休止符、雪崩与复写每次双发共享一次');
      const [near,far]=twinTargets([0,6,23],[5,10]);
      a.storedCutBoost=true;input(' ',true);a.goal=far;twinArrow.goal=near;
      tickUntil(()=>a.state==='wait' && twinArrow.state==='wait','两支箭分别完成首击');
      equal([near.hp,far.hp,m.boosts],[48,49,1],'先抵达的青箭取得储存强化，红箭不重复消费');
      twinTargets([20],[5,10]);input(' ',true);
      tickUntil(()=>a.state==='back' && twinArrow.state==='out','静默允许一支自动返回，另一支继续飞行');
      window.onblur();const before=readVoyage();
      equal([phase,before.state,before.data.battle.twinArrow.state],['paused','ready','back'],'失焦让两支都回程并保存');
      restoreVoyage(before);tickUntil(arrowsHome,'自动召回途中读档');
      enterFinaleBattle(runSeed,[],'双生');boss.hp=30;enterBossPhase(boss);enterBossPhase(boss);
      const pillar=es.find(e=>e.pillar===1),from={x:pillar.x-.8,y:pillar.y},to={x:pillar.x+.8,y:pillar.y};
      chargeFromPillars(from,to,a);chargeFromPillars(from,to,twinArrow);
      equal([m.pillarCrossings,a.energy,twinArrow.energy??0],[1,2,0],'两箭穿同柱每趟只充能一次');
    });

    check('双生限定卡来自正常奖励与商人，货架、牌面和随机序列可直接续玩',()=>{
      legacyRun(launchPoolVersion()===2?0:3);voyageArrow='双生';owned=[3];crystals=6;route=[chart.start];
      enterNode(chart.nodes.find(node=>node.type==='shop').id);
      const index=pendingReward.stock.findIndex(item=>item.id===55);
      equal([index>=0,panelButtons()[index]?.textContent.includes('双生箭专属')],[true,true],'稀有合流在真实货架');
      panelButtons()[index].click();restoreVoyage(readVoyage());
      equal([owned,crystals,pendingReward.stock[index].sold],[[3,55],0,true],'商店购入后续档');
      for(const type of ['标准','重鸣','双生']){
        newRun(runSeed);voyageArrow=type;hallDoors[0].button.click();arrive();owned=[3];writeVoyage();
        const start=readVoyage(),draws=()=>Array.from({length:80},()=>offerModules('normal')),first=draws();
        restoreVoyage(start);equal(draws(),first,'同箭型同种子恢复原奖励序列');
        const found=first.flat();equal([found.includes(54),found.includes(55)],[type==='双生',type==='双生'],'只有双生能抽交错与合流');
        if(type==='双生'){
          const bad=JSON.parse(start.raw);delete bad.battle.twinArrow;equal(validVoyage(bad),false,'双生不得丢失另一箭');
          const old=JSON.parse(start.raw);old.voyageArrow='标准';equal(validVoyage(old),false,'旧标准箭槽拒绝混入第二支箭');
        }
      }
      equal([canTakeModule(moduleCatalog[55],[18],'双生'),canTakeModule(moduleCatalog[18],[55],'双生'),canTakeModule(moduleCatalog[54],[18],'双生')],[false,false,true],'长线与合流互斥，交错仍可在去程触发');
    });

    check('旧余额和返航回执接入调音台，消费、防重、出航和续档',()=>{
      const oldWallet=localStorage.getItem(metaKey),memory={...meta};
      try{
        localStorage.setItem(metaKey,JSON.stringify({echoes:120,lastPaid:'old'}));
        enterCarrierTrial(runSeed,[0,3,22,26]);flyDockBattle();
        const legacy=readVoyage().data;delete legacy.voyageTunings;
        localStorage.setItem(voyageKey,JSON.stringify(legacy));restoreVoyage(readVoyage());
        const earned=runEchoes+5;
        panelButtons()[0].click();
        equal([meta.echoes,meta.unlocked,readVoyage().state],[120+earned,[],'empty'],'旧余额和返航收入都可使用');
        requestNewVoyage(runSeed);instruments['tuning-open'].click();
        equal([phase,panelButtons().length,owned,route],['tuning',expandedGrowth() && voyagePoolVersion===6?9:6,[],[]],'自愿进入调音台，仅新规则开放进阶模块');
        const restButton=()=>instruments.panel.querySelector('[data-module="51"]');
        const stale=restButton(),before=readMeta(),save=localStorage.setItem;
        localStorage.setItem=(key,value)=>{if(key===metaKey)throw Error('quota');save(key,value);};
        try{stale.click();}finally{localStorage.setItem=save;}
        equal([readMeta(),restButton().disabled],[before,false],'保存失败没有扣款，可重试');
        restButton().click();stale.click();restButton().click();
        equal([readMeta().unlocked,readMeta().echoes,owned,restButton().disabled],[[51],earned,[],true],'重复点击只扣 120，背包仍空');
        equal(instruments.panel.querySelector('[data-module="50"]').disabled,earned<60,'余额不足无法购买');
        writeVoyage();restoreVoyage(readVoyage());equal(phase,'hub','调音台内的存档可直接回中转舱');
        hallDoors[0].button.click();arrive();equal(voyageTunings,[51],'进入第一舱时固定本航次奖池');
        const slot=readVoyage(),wallet=readMeta();
        localStorage.setItem(metaKey,JSON.stringify({...wallet,unlocked:[28,51]}));
        restoreVoyage(slot);
        equal([voyageTunings,sectorCards(1,voyageTunings).some(c=>c.id===28),eligible(51)],[[51],false,false],'途中外部解锁不改奖池，休止符需要双根');
        const without=offerModules('roots'),available=new Set();owned=[3,6];
        for(let i=0;i<160;i++)for(const id of offerModules('elite'))available.add(id);
        equal([without.includes(51),available.has(51),tuningIds.filter(id=>id!==51 && available.has(id))],[false,true,[]],'正常抽卡只出现已经解锁且满足前置的卡');
        const oldBattle=JSON.parse(slot.raw);delete oldBattle.voyageTunings;
        localStorage.setItem(voyageKey,JSON.stringify(oldBattle));restoreVoyage(readVoyage());
        equal(voyageTunings,[],'已出航的旧档保持原四十张规则');
        localStorage.setItem(voyageKey,JSON.stringify(legacy));restoreVoyage(readVoyage());panelButtons()[0].click();
        equal([meta.echoes,meta.unlocked],[earned,[28,51]],'买卡后恢复旧回执不补钱、不清解锁');
      }finally{
        if(oldWallet===null)localStorage.removeItem(metaKey);else localStorage.setItem(metaKey,oldWallet);
        Object.assign(meta,memory);
      }
    });

    check('起拍与长印在真实首击生效，续跳和读档保持频能与标记',()=>{
      practiceTargets([0,3,28,34]);voyageTunings=[28,34];
      input(' ',true);tickUntil(()=>a.hops===1,'主箭首次命中');
      equal([a.energy,Math.round(es[0].knot-t),Math.round(m.firstUse[28]*1000),m.firstUse[28]===m.firstUse[34]],
        [2,8,Math.round(t*1000),true],'首击二点频能与八秒标记同帧生效');
      writeVoyage();const saved=readVoyage(),mark=es[0].knot;
      equal(saved.state,'ready','新卡快照和首击可保存');restoreVoyage(saved);
      tickUntil(()=>a.hops===2,'第二跳命中');equal([a.energy,es[0].knot],[3,mark],'读档不重复计算起拍');
    });

    check('返截沿回程取首个可打断目标，封签选择两名近邻',()=>{
      for(const longLine of [false,true]){
        const [far,near]=practiceTargets([3,6,43,50,...(longLine?[18]:[])]);voyageTunings=[43,50];
        const neighbors=[.5,1.1,1.7].map(d=>spawn(2,near.x,near.y+d,0));
        for(const e of [far,near])chargeTarget(e);
        releaseFrom(11,5,near);tickUntil(()=>m.breaks===1,'回程穿过前摇的炮台');
        equal([near.charge,far.charge,near.knot>t,neighbors.map(e=>e.knot>t),a.returnCutUsed],[false,true,true,[true,true,false],true],'每趟仅截一次，封签最多挂两名邻敌');
        writeVoyage();const saved=readVoyage();equal(saved.state,'ready','回程截击可存');restoreVoyage(saved);
        tickUntil(()=>a.state==='hand','读档飞回');equal([m.breaks,es[0].charge,es[1].hp],[1,true,longLine?50:48],'长线保留打断，回程直接伤害按失真结算');
      }
    });

    check('休止符单卡到期、标截同击兑现、过期与换相清理',()=>{
      for(const addition of [[],[24],[51],[24,51]]){
        const [other,target]=practiceTargets([3,6,...addition]);voyageTunings=[51];
        markEnemy(target);markEnemy(other);chargeTarget(target);releaseFrom(11,5,target);
        tickUntil(()=>a.hit.has(target),'实际回程引爆');
        const early=addition.length===2,armed=addition.includes(51)&&!early;
        equal([50-target.hp,target.charge,Boolean(target.rests?.length),m.restBreaks??0],
          [early?12:4,!addition.includes(24),armed,Number(early)],'同一击先挂符再结算打断');
        const until=target.rests?.[0]??t+2;writeVoyage();const saved=readVoyage();
        equal(saved.state,'ready','有符或已兑现的回程均可保存');restoreVoyage(saved);
        tickUntil(()=>t>until,'跨过到期时刻');
        equal([50-es[1].hp,es[1].rests,m.restExpired??0,es[0].rests],[early?12:armed?8:4,undefined,Number(armed),undefined],'每趟只挂一枚，读档无重复伤害');
      }
      enterFinaleBattle(runSeed,[3,6,51]);voyageTunings=[51];t=1;markEnemy(boss);detonateMark(boss,false);
      loseEnemyHealth(boss,999);tickUntil(()=>t>3.1,'越过换相前符的到期时间');
      equal([boss.hp,boss.rests,m.restExpired??0],[50,undefined,0],'首领换相清除待兑现的符');
    });

    check('第 24 舱领取执政官战利品并整备，第 25 舱实战通关与回执防重',()=>{
      enterMirrorTrial(runSeed,[0,3,22,26,12,15,17],regentRoom);setHealth(capacity());
      flyMirrorBattle();const receipt=readVoyage();equal(receipt.state,'ready','执政官胜利已保存');
      restoreVoyage(receipt);const bank=meta.echoes,cashOut=runEchoes+5,oldBuild=[...owned],wallet=crystals;
      equal(panelButtons().map(b=>b.textContent.includes('终局')?'终局':'返航'),['返航','终局'],'第 23 舱仍有兑现和深入两条路');
      panelButtons()[1].click();hallDoors[0].button.click();syncClock();waitFor(()=>hall.entering?.key==='warp','走入终局门');
      writeVoyage();restoreVoyage(readVoyage());arrive();
      const loot=readVoyage();
      equal([loot.state,sector,chartProblems(chart),completedRoutes.map(trail=>trail.length),instruments['room-number'].dataset.value,pendingReward.next],
        ['ready',finaleSector,[],[7,8,8],'24/25','prep'],'穿门后是完整航程的第 24 舱');
      const ids=[...pendingReward.options],randomState=rng;
      equal(ids.some(id=>moduleCatalog[id].quality!=='common'),true,'执政官奖励包含稀有或传说');
      restoreVoyage(loot);equal([pendingReward.options,owned,crystals,runEchoes,meta.echoes,rng],[ids,oldBuild,wallet,cashOut,bank,randomState],'重载保持牌面、经济与随机状态');
      panelButtons()[0].click();restoreVoyage(readVoyage());
      equal([pendingReward.kind,owned,runEchoes],['prep',[...oldBuild,ids[0]],cashOut],'领卡后仍可整备一次');
      (panelButtons()[0].disabled?panelButtons().at(-1):panelButtons()[0]).click();restoreVoyage(readVoyage());
      equal([hallDoors.length,hallDoors[0].kind,runEchoes],[1,'boss',cashOut+5],'整备完成仅开静默核心门');
      hallDoors[0].button.click();arrive();equal([instruments['room-number'].dataset.value,boss.phase,boss.maxHp],['25/25',1,finalCoreHealth],'战斗常规入口');
      flyDockBattle();const last=readVoyage();restoreVoyage(last);
      equal([last.state,pendingReward.kind,panelButtons().length],['ready','notice',1],'击破后只结算');
      updateBattleHud();equal(instruments['target-meter'].getAttribute('aria-valuetext'),'核心 3/3 0/100','待结算读档仍显示核心已击破');
      panelButtons()[0].click();
      equal([meta.echoes-bank,readVoyage().state,completedRoutes.map(trail=>trail.length),route.length],[cashOut+45,'empty',[7,8,8],2],'整备五点、核心四十点全额入账');
      panelButtons().find(button=>button.textContent==='查看航迹图').click();equal(document.querySelectorAll('#route-map svg').length,4,'四段航迹含终局两舱');
      if(archiveEnabled){
        setBookOpen(false);
        panelButtons().find(button=>button.textContent==='挑战静默 1').click();
        equal([phase,silenceLevel,readVoyage().data.silenceLevel],['hub',1,1],'一键挑战静默');
        localStorage.setItem(voyageKey,last.raw);restoreVoyage(readVoyage());panelButtons()[0].click();
        panelButtons().find(button=>button.textContent==='试用静默箭').click();
        equal([phase,voyageArrow,readVoyage().data.voyageArrow],['hub','静默','静默'],'一键试用解锁箭型');
      }
      for(const old of [last,receipt]){
        localStorage.setItem(voyageKey,old.raw);restoreVoyage(readVoyage());equal(panelButtons().length,1,'已兑付回执只允许结算');
        panelButtons()[0].click();equal(meta.echoes-bank,cashOut+45,'不能重复兑付或重开终局');
      }
    });

    check('静默核心重炮、双阈值换相、场内边界与中途读档',()=>{
      enterFinaleBattle(runSeed,[6,40]);
      tickUntil(()=>canInterrupt(boss),'首次重炮前摇');
      equal([boss.phase,boss.action,live().filter(e=>e.relaySlot).length],[1,'重炮',2],'初相使用两座中继与可截重炮');
      input(' ',true);tickUntil(()=>m.breaks===1,'首击打断真实重炮');input(' ',false);tickUntil(()=>a.state==='hand','回手');
      shots.push({x:1,y:1,angle:0,speed:3});markEnemy(boss);loseEnemyHealth(boss,999);
      const cutoff=boss.shieldUntil;
      equal([boss.hp,boss.phase,shots.length,boss.x,boss.knot,Math.round((cutoff-t)*100)],
        [50,2,0,coreStationX(mirror),0,150],'大伤害止于半血并清弹、清标、换位');
      loseEnemyHealth(boss,999);equal(boss.hp,50,'演出内免伤');
      equal([inSilenceField({x:boss.x+3,y:boss.y}),inSilenceField({x:boss.x+3.01,y:boss.y})],[true,false],'三格局部断链场准确');
      writeVoyage();const saved=readVoyage();equal(saved.state,'ready','半血演出可存');
      restoreVoyage(saved);equal([boss.phase,boss.shieldUntil,placeName(saved.data).includes('第 2 阶段')],[2,cutoff,true],'读档保留阶段、场与护盾');
      tickUntil(()=>t>=cutoff,'等到护盾消退');loseEnemyHealth(boss,999);
      equal([boss.hp,boss.phase,es.filter(e=>e.pillar).length,live().length,inSilenceField({x:.1,y:.1})],
        [30,3,2,1,true],'三成血全场断链，仅留下本体与两座柱');
      writeVoyage();const third=readVoyage();restoreVoyage(third);
      updateBattleHud();equal([third.state,instruments.encounter.dataset.phases,placeName(third.data).includes('第 3 阶段')],['ready','3',true],'三阶段血条和存档预览');
      const forged=JSON.parse(third.raw);forged.battle.enemies.find(e=>e.pillar).x+=1;
      equal(validVoyage(forged),false,'损坏的充能柱坐标不可恢复');
      runEchoes=113;const bank=meta.echoes;p.hp=0;tick(simulationStep);
      equal([meta.echoes-bank,readVoyage().state,document.querySelector('#panel').textContent.includes('第 3 阶段')],[56,'empty',true],'终局战败记录阶段并按整趟残响结算一半');
    });

    check('全场断链时充能柱导向核心，去回程每柱每箭仅充能一次',()=>{
      enterFinaleBattle(runSeed,[0,30,18]);t=1;
      loseEnemyHealth(boss,999);tickUntil(()=>t>=boss.shieldUntil,'半血演出结束');
      loseEnemyHealth(boss,999);tickUntil(()=>t>=boss.shieldUntil,'三成血演出结束');
      const [one,two]=es.filter(e=>e.pillar);p.x=one.x;p.y=one.y+1.4;
      equal(firstTarget()===one,true,'近柱可直接瞄准');
      input(' ',true);tickUntil(()=>m.pillarCrossings===1,'去程穿过第一根柱');
      equal([a.energy,a.hops,a.pillarMask],[2,0,1],'地形充能保留真正首击');
      writeVoyage();const saved=readVoyage();restoreVoyage(saved);
      tickUntil(()=>a.last?.pillar===1 && a.goal===boss,'唯一的柱到核心续跳');
      tickUntil(()=>a.state==='wait','命中核心后全场断链停箭');
      equal([a.energy,a.hops,boss.hp,Boolean(a.reboundUsed),m.pillarCrossings],[3,1,28,false,1],'有长线和回旋也只允许柱导向核心');
      p.x=two.x+(two.x-boss.x)*.65;p.y=two.y+(two.y-boss.y)*.65;
      input(' ',false);tickUntil(()=>m.pillarCrossings===2,'回程穿过另一根柱');
      equal([a.energy,a.pillarMask,a.state],[5,3,'back'],'回程地形充能可供长线取用');
      writeVoyage();restoreVoyage(readVoyage());tickUntil(()=>a.state==='hand','继续同一趟回程');
      equal([a.energy,m.pillarCrossings],[0,2],'穿越同一柱多帧不叠加');
      input(' ',true);tickUntil(()=>m.pillarCrossings===3,'新一趟可重新充能');
      equal(a.pillarMask,2,'新箭使用独立的穿柱记录');
    });

    check('旧两舱试航兼容，母舰返航、三段航迹和重复结算',()=>{
      enterCarrierTrial(runSeed,[0,3,22,26]);
      boss.hp=0;tick(simulationStep);
      const receipt=readVoyage(),bank=meta.echoes;restoreVoyage(receipt);
      equal(panelButtons().map(b=>b.textContent.includes('返航')?'返航':'试航'),['返航','试航'],'母舰结算的两个入口');
      const echoes=runEchoes,history=JSON.stringify(rewardHistory),wallet=crystals,build=[...owned],randomState=rng;
      equal(panelButtons()[0].textContent.includes((echoes+5)+' 残响'),true,'返航前显示整趟可入账数额');
      panelButtons()[1].click();equal([doorway.kind,runEchoes,meta.echoes],['warp',echoes+5,bank],'母舰残响记一次，继续时尚未入账');
      hallDoors[0].button.click();syncClock();waitFor(()=>hall.entering?.key==='warp','进入跃迁门');
      writeVoyage();
      const oldWarp=readVoyage().data;delete oldWarp.coreLayout;
      localStorage.setItem(voyageKey,JSON.stringify(oldWarp));restoreVoyage(readVoyage());arrive();
      equal([sector,n,completedRoutes.map(trail=>trail.length),health,owned,crystals,rng,JSON.stringify(rewardHistory)],
        [2,galleryRoom,[7,8],6,build,wallet,randomState,history],'穿门续档保留构筑、经济与选卡历史');
      flyMirrorBattle();restoreVoyage(readVoyage());
      equal(pendingReward.kind,'module','回廊清舱按原奖池选卡');
      panelButtons()[0].click();hallDoors[0].button.click();arrive();
      equal([n,chart.steps,currentNode().type],[regentRoom,2,'boss'],'从物理舱门进入首领战');
      writeVoyage();const oldBoss=readVoyage().data;delete oldBoss.coreLayout;
      localStorage.setItem(voyageKey,JSON.stringify(oldBoss));restoreVoyage(readVoyage());
      flyMirrorBattle();const end=readVoyage();restoreVoyage(end);
      const earned=runEchoes+5;
      panelButtons()[0].click();
      equal([readVoyage().state,meta.echoes-bank,completedRoutes.map(r=>r.length),route.length],['empty',earned,[7,8],2],'十七舱结算一次');
      panelButtons()[0].click();equal(document.querySelectorAll('#route-map svg').length,3,'航迹显示三个星区');
      localStorage.setItem(voyageKey,receipt.raw);restoreVoyage(readVoyage());
      equal(panelButtons().length,1,'已兑付的旧母舰回执只显示返航');
      panelButtons()[0].click();equal(meta.echoes-bank,earned,'旧回执不能重复领取或重开试航');
      enterCarrierTrial(runSeed,[]);runEchoes=51;boss.hp=0;tick(simulationStep);
      restoreVoyage(readVoyage());panelButtons()[1].click();hallDoors[0].button.click();arrive();
      const atRisk=runEchoes,beforeLoss=meta.echoes;p.hp=0;tick(simulationStep);
      equal([meta.echoes-beforeLoss,atRisk,readVoyage().state],[Math.floor(atRisk/2),91,'empty'],'继续试航后战败，含母舰在内的已获残响按半结算');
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
      legacyRun(runSeed);syncClock();
      const first=clearRun();
      equal([sector,completedRoutes[0].length,route.length,readVoyage().state],[1,7,8,'empty'],'经过七个外环节点和八个船坞节点');
      equal(document.querySelector('#panel').textContent.includes(bossTitle(chart.nodes[chart.boss].room)+'已击破'),true,'母舰锚地返航');
      panelButtons()[1].click();syncClock();
      equal([seed,phase,doorway.kind,route.length,owned.length,crystals],[runSeed,'hub','base',0,0,0],'同种子重开');
      equal(clearRun(),first,'同种子重开后的航线、门牌与奖励一致');
      if (referenceRuns.has(runSeed)) equal(first, referenceRuns.get(runSeed), '跨帧率的航线与奖励一致');
      else referenceRuns.set(runSeed, first);
    });
  }
  return report;
}

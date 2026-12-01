function runCombatRegressions() {
  const rates = [15, 20, 30, 60, 120, 144];
  const referenceRuns = new Map();
  const report = {passed:0, failures:[], rows:[]};
  const firstButton = () => document.querySelector('#panel button').click();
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
    function arrive(index) {
      syncClock();
      for(let i=0;i<fps*4 && phase==='hub';i++)frames();
      equal([phase,n,t],['play',index,0],'仅在穿过所选舱门后启动房间时钟');
      syncClock();
    }
    function choose(index) {
      equal([phase,roomDoors[index].button.disabled],['hub',false],'可以选这扇门');
      roomDoors[index].button.click();arrive(index);
    }
    function room(index,priorClears=index===coreRoom?coreRoom:0) {
      newRun(runSeed);
      if(priorClears){
        for(let i=0;i<coreRoom && clearedRooms.size<priorClears;i++)if(i!==index)clearedRooms.add(i);
        enterHub();
      }
      choose(index);
    }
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

    check('任意选房时按清舱数决定密度',()=>{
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
      room(4,2);equal([wave,es.length,waveReserve.length,rng],[1,5,0,runSeed],'第三次选舱进入中段，编队不消耗奖励随机数');
      room(0,8);equal([wave,es.length,waveReserve.length],[1,4,3],'登舰舱留到最后也提升密度');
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
      frames();equal([phase,logs.length,clearedRooms.has(4)],['end',1,true],'最后一批清完仅结算一次');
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

    check('横竖屏四向移动', () => {
      const original=arcadeView.turned;
      try {
        for (const turned of [false,true]) {
          arcadeView.turned=turned;
          room(0); p.x=8; p.y=5;
          for (const [key,dx,dy] of [['w',0,-1],['a',-1,0],['s',0,1],['d',1,0]]) {
            const start=fieldPoint(p.x,p.y);
            input(key,true); frames(); input(key,false);
            const end=fieldPoint(p.x,p.y);
            equal([Math.sign(end.x-start.x),Math.sign(end.y-start.y)], [dx,dy], '屏幕移动方向 '+key);
          }
        }
      } finally { arcadeView.turned=original; }
    });

    check('开局选门、核心封锁和步行穿门', () => {
      newRun(runSeed);syncClock();
      equal(roomDoors.filter(d=>!d.button.disabled).map(d=>d.index),[0,1,2,3,4,5,6,7,8],'初始开放九舱');
      const core=roomDoors[coreRoom];
      core.button.click();p.x=core.x;p.y=core.y-.46;
      input(arcadeView.turned?'a':'s',true);seconds(.5);input(arcadeView.turned?'a':'s',false);
      equal([phase,hall.target,clearedRooms.size],['hub',null,0],'封锁门既不能点开也不能穿入');
      p.x=roomDoors[2].x-.55;p.y=roomDoors[2].y+.15;
      const along=arcadeView.turned?'s':'d';
      input(along,true);seconds(.12);input(along,false);
      equal([phase,hall.entering],['hub',null],'从门前横穿不会误入');
      const towards=arcadeView.turned?'d':'w';
      input(towards,true);arrive(2);input(towards,false);
      equal([a.state,elapsed,logs.length],['hand',0,0],'中转移动与战斗独立');
    });

    check('途中改选、手动接管与暂停', () => {
      newRun(runSeed);syncClock();
      roomDoors[0].button.click();seconds(.15);
      input('d',true);frames();input('d',false);
      equal([phase,hall.target],['hub',null],'手动移动取消自动前往');
      roomDoors[0].button.click();roomDoors[7].button.click();seconds(.1);
      const position=[p.x,p.y,t];instruments.pause.click();seconds(.4);
      equal([phase,p.x,p.y,t],['paused',...position],'暂停冻结角色和舱门');
      roomDoors[4].button.click();
      equal(hall.target.index,7,'暂停时不能改门');
      instruments.pause.click();arrive(7);
    });

    check('战败不会清舱，重置会取消行走', () => {
      room(3);p.hp=0;frames();
      equal([phase,clearedRooms.size,logs.length],['end',0,1],'战败结算');
      equal(readVoyage().state,'empty','战败清除进行中的航次');
      firstButton();roomDoors[7].button.click();
      newRun(runSeed);syncClock();seconds(.4);
      equal([phase,n,hall.target,p.x,p.y,health,logs.length],['hub',-1,null,8,5,6,0],'新航次从大厅中央重新选择');
    });

    check('自动保存中转舱、未领模块和已清的门',()=>{
      newRun(runSeed);syncClock();
      roomDoors[3].button.click();seconds(.2);
      window.onblur();
      const hub=readVoyage(),where=[p.x,p.y,t];
      equal([hub.state,hub.data.hall.target],['ready',3],'中转舱暂停时保存路线');
      restoreVoyage(hub);equal([p.x,p.y,t],where,'恢复行走位置与场景时钟');
      arrive(3);p.hp=3;es.forEach(e=>{e.hp=0;});frames();
      const reward=readVoyage(),oldButton=instruments.panel.querySelector('button');
      equal([reward.state,reward.data.stage,reward.data.pilot.hp,reward.data.reward.options],['ready','reward',5,[0,3,6]],'精英结算和模块选项已落盘');
      const randomState=rng;restoreVoyage(reward);oldButton.click();
      equal([phase,owned,rng,logs.length],['end',[],randomState,1],'读档不重抽奖励，旧按钮失效');
      instruments.panel.querySelectorAll('button')[1].click();
      const cleared=readVoyage();restoreVoyage(cleared);
      equal([phase,health,owned,[...clearedRooms],logs.length,roomDoors[3].button.disabled],['hub',5,[3],[3],1,true],'领奖归舱后可从原航次继续');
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

    check('自由路线的十舱编成、奖励与同种子重开', () => {
      const counts = [1,2,2,1,2,2,2,1,3,1];
      const room7 = [
        [[0,3,6],[0,5,5],[0,7,4],[2,13,4],[4,13,2]],
        [[2,3,3],[4,4,4],[0,10,3],[0,12,5],[0,14,6]]
      ];
      const room9 = [
        [[1,3,5],[3,13,4],[0,4,2]],
        runSeed === 1 ? [[5,3,3],[2,13,2],[3,8,3]] : [[2,3,2],[2,12,2],[4,9,4]],
        [[5,12,3],[3,13,6],[1,9,4],[2,3,2]]
      ];
      function clearRun() {
        const snapshot = [];
        const route=[8,0,2,6,1,4,5,7,3,9];
        for (const [visit,index] of route.entries()) {
          equal([n,phase,clearedRooms.size],[-1,'hub',visit],'清舱后回中转舱');
          equal(roomDoors[coreRoom].button.disabled,visit<coreRoom,'核心开启时机');
          choose(index);
          const encounter = [];
          let firstNew = 0;
          for (let number = 1; number <= counts[index]; number++) {
            equal(wave, number, '波次编号');
            encounter.push(es.slice(firstNew).map(e=>[e.type,e.x,e.y]));
            firstNew = es.length;
            if(waveReserve.length){
              for(const e of es.filter(enemy=>enemy.hp>0).slice(0,-2))e.hp=0;
              frames();
              equal([wave,waveReserve.length],[number,0],'本波剩两敌时派完后备');
              encounter.at(-1).push(...es.slice(firstNew).map(e=>[e.type,e.x,e.y]));
              firstNew=es.length;
            }
            if (number < counts[index] && index !== 1) {
              for (const enemy of es.slice(0,-1)) enemy.hp = 0;
              frames();
              equal(wave, number, '常规波次等最后一敌清除');
            }
            if(visit===8 && number===counts[index])p.hp=2;
            for (const enemy of es) enemy.hp = 0;
            frames();
          }
          equal([phase,logs.length,clearedRooms.has(index)],['end',visit+1,true],'每舱只结算一次');
          if (index === 6 || index === 8) {
            const expected = (index === 6 ? room7 : room9).map(group =>
              group.map(([type,x,y]) => [type, runSeed === 1 ? 16-x : x, y])
            );
            equal(encounter, expected, '第 ' + (index+1) + ' 舱实装编成与出生位置');
          }
          const options = [...document.querySelectorAll('#panel button')].map(b=>b.textContent);
          snapshot.push([encounter, options]);
          if(visit===0)equal(options.map(s=>s.split('　')[0]),['跃频','标频','截频'],'首清任意舱都领取起始模块');
          if(visit===8){
            equal([options[0],health],['休整 · 回复 2 体力',4],'第九次清舱休整并结算精英回血');
            const rest=readVoyage();
            equal([rest.state,rest.data.reward.kind],['ready','rest'],'休整选择已存档');
            restoreVoyage(rest);
            equal([...document.querySelectorAll('#panel button')].map(b=>b.textContent),options,'恢复后提供相同休整和重调');
          }
          if(index<coreRoom){
            let reward=document.querySelector('#panel button');
            if(visit===8 && runSeed===1){
              const before=[...owned],retune=document.querySelectorAll('#panel button')[1];
              const oldId=cards.findIndex(card=>'重调 '+card[0]===retune.textContent);
              retune.click();reward=document.querySelector('#panel button');
              const newId=cards.findIndex(card=>reward.textContent===card[0]+' · '+card[2]);
              reward.click();before.splice(before.indexOf(oldId),1);before.push(newId);
              equal([owned,phase],[before,'hub'],'重调后从大厅走进核心');
            }else{
              reward.click();
              if(visit===8)equal(p.hp,6,'休整回血带回大厅');
            }
            const build=[...owned];reward.click();roomDoors[index].button.click();
            equal([owned,hall.target,roomDoors[index].button.disabled],[build,null,true],'已清舱和旧奖励均不可重复领取');
          }
        }
        equal(document.querySelector('#panel').textContent.includes('航道解锁'), true, '首领胜利');
        equal(readVoyage().state,'empty','结局清除进行中的航次');
        firstButton();
        equal([seed,n,phase,clearedRooms.size,logs.length,owned.length],[runSeed,-1,'hub',0,0,0],'同种子重开');
        return snapshot;
      }
      newRun(runSeed);
      const first = clearRun();
      equal(clearRun(), first, '同种子重开后的波次与奖励');
      if (referenceRuns.has(runSeed)) equal(first, referenceRuns.get(runSeed), '跨帧率的波次与奖励');
      else referenceRuns.set(runSeed, first);
    });
  }
  return report;
}

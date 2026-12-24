function runMasteryChecks(){
  let checks=0;
  const verify=(ok,name)=>{
    if(!ok)throw Error(name+' · '+[seed,sector,n,phase,t].join('/'));
    checks++;
  };
  const save=()=>{
    draw();verify(writeVoyage(),'保存');
    const slot=readVoyage();
    verify(slot.state==='ready' && restoreVoyage(slot),'读档 '+slot.state);
    return JSON.parse(slot.raw);
  };
  for(const [stage,pool] of evolutionPools.entries()){
    const names=evolutionNames[stage];
    verify(pool.length===names.length && pool.every(k=>names.includes(evolvedSkills[k][0])),'采集与进化名称同步');
  }
  const samples=new Map();
  for(let i=0;i<256;i++)for(const zone of [0,1,relaySector,2]){
    const key=i?Math.imul(i,0x9e3779b1)>>>0:961518245;
    const map=generateChart(key,zone,2,2,1,i%3===1?20:0,drawBossRoster(key),27);
    verify(!chartProblems(map).length,'航图完整 '+zone+'/'+key);
    for(const node of map.nodes){
      const fight=chamberFight(node);
      const keys=node.exits.map(id=>chamberFight(map.nodes[id])).filter(Boolean).map(chamberKey);
      verify((!fight || !keys.includes(chamberKey(fight))) && keys.length===new Set(keys).size,'相邻舱与出口去重');
      if(zone===relaySector && node.type==='battle' && node.room>relayBossRoom && i%3!==1)
        samples.set(node.room,{key,id:node.id});
    }
  }
  verify(samples.size===3,'三种新舱');
  for(const [room,{key,id}] of samples){
    boardTimingTrial(key,id,[],27,relaySector);
    verify(room===n && !!roomAdvice(),'舱室说明');save();
    if(n===dualRailRoom){
      t=3;
      for(const {lane,dir} of relayLanes()){
        p.x=8;p.y=lane;driftRelay(.1);verify((p.x-8)*dir>0,'双向移动');
      }
    }else if(n===splitPowerRoom){
      t=2.2;
      const towers=es.filter(e=>e.type===feeder);
      for(const e of towers)stepRelay(e,.01);
      verify(towers.length===2 && towers.every(e=>es.some(o=>es[o.power]===e)),'双路独立供电');
      loseEnemyHealth(towers[0],10000);
      verify(!es.some(e=>es[e.power]===towers[0]) && es.some(e=>es[e.power]===towers[1]),'拆掉一侧不影响另一侧');save();
    }else{
      const source=es[m.sortie.transport.source],total=es.length;
      t=5;stepRelay(source,.01);save();
      verify(m.sortie.transport.sent===1 && es.length===total+2,'增援计数续档');
      loseEnemyHealth(es[m.sortie.transport.source],10000);
      t=10;tick(simulationStep);verify(m.sortie.transport.sent===1,'拆掉设备停止增援');
    }
  }
  const fits={fork:[0,1,2,9,29],relay:[3,4,5,10,35],trace:[3,5,14,15,46],
    counter:[6,7,8,11,13],twins:[3,5,13,14,15],rhythm:[13,14,25,31,0]};
  const board=(id,area=relaySector,build=fits[id])=>boardTimingTrial(3,0,build,27,area,id==='twins'?'双生':'标准',id);
  board('fork',1);verify(refitRank('fork')===2 && growthLabel('fork').includes('准备'),'船坞不提前觉醒');
  const bad=save();bad.rewardHistory.awakenedBy='prep';verify(!validVoyage(bad),'拒绝船坞伪造觉醒');
  board('fork',relaySector,[0,1,2,9]);practiceRefit('fork');
  verify(!rewardHistory.awakeningSteps,'不足四件不计进度');
  grant(29);practiceRefit('fork');save();
  verify(rewardHistory.awakeningSteps===1 && refitRank('fork')===2,'任务进度续档');
  verify(encounterHint().includes('五跳 1/3'),'入舱显示觉醒进度');
  route=chartRoutes(chart)[0].slice(0,-2);nodeId=route.at(-1);openExits();passDoor(findDoor(chart.prep));
  verify(refitRank('fork')===3 && rewardHistory.awakenedBy==='prep','整备保底');save();
  board('fork',2,[0,1,2,9]);grant(29);
  verify(refitRank('fork')===3 && rewardHistory.awakenedBy==='late','内核补齐');save();
  // Go through combat events as well as the progression counter. Multiple contacts
  // on one return, or both arrows crossing a second time, still count only once.
  board('fork');a.hops=4;strikeOutbound(es[0],true,p);
  verify(rewardHistory.awakeningSteps===1,'实战第 5 跳');
  board('relay');countReturnMarks(1);countReturnMarks(2);countReturnMarks(1);
  verify(rewardHistory.awakeningSteps===1,'同发多印只计一次');
  board('trace');a.deliberate=true;
  returnContactFeedback(a,es[0]);returnContactFeedback(a,es[1]);returnContactFeedback(a,es[2]);
  verify(rewardHistory.awakeningSteps===1,'主动回程双穿');
  board('counter');const caster=es[0];caster.charge=true;caster.fireAt=t+.2;
  interruptCharge(caster,false);verify(rewardHistory.awakeningSteps===1,'截频打断');
  board('twins');twinArrow.visited=new Set([es[0],es[1]]);
  twinCross(es[0],a,false);twinCross(es[1],a,false);
  verify(rewardHistory.awakeningSteps===1,'双箭同发只计首次交汇');
  board('rhythm');a.catchRemaining=perfectCatchWindow;pressCast();
  verify(rewardHistory.awakeningSteps===1,'完美接箭');
  for(const id of Object.keys(fits)){
    board(id);
    const spec=awakeningTasks[id];
    for(let i=0;i<spec.goal-1;i++)practiceRefit(id);
    verify(refitRank(id)===2,'任务未完成 '+id);
    const corrupt=save();corrupt.rewardHistory.awakeningSteps=spec.goal+1;
    verify(!validVoyage(corrupt),'无效进度 '+id);
    practiceRefit(id);practiceRefit(id);save();
    verify(awakened(id) && rewardHistory.awakeningSteps===spec.goal,'完成并保留 '+id);
    const row=openFinale(id,p);
    if(id==='rhythm')row.charges=4;
    row.damage=2;t+=spec.cooldown-.01;
    verify(!finaleReady(id),'冷却中 '+id);save();t+=.02;
    verify(finaleReady(id),'冷却结束 '+id);
    const second=openFinale(id,p);
    verify(second.damage===2 && second.triggers===2,'重复触发保留伤害 '+id);save();
  }
  // Build and preview choices without consuming combat RNG. Both the long-line
  // distortion and the silent arrow must leave three usable options.
  for(const type of Object.keys(arrowTypes))for(const build of [[0],[3],[6],[3,18],[0,3,6],[6,18]]){
    if(type==='静默' && build.includes(0))continue;
    boardTimingTrial(3,null,build,27,1,type);
    const state=rng;
    for(const area of evolutionStops){
      sector=area;
      const options=evolutionOptions();
      verify(options.length===3 && new Set(options).size===3 && options.every(id=>evolvedSkills[id] &&
        fitsEvolution(id,owned,voyageArrow,rewardHistory.evolutions)),'候选可用 '+type+build+' '+options);
      verify(options.join()===evolutionOptions().join() && rng===state,'候选稳定');
      (rewardHistory.evolutions??=[]).push(options[0]);
    }
  }
  for(const area of evolutionStops){
    boardTimingTrial(3,null,[0,3,6],27,area,'标准','fork');boss.hp=0;finish();save();
    const ids=evolutionOptions(),buttons=instruments.panel.querySelectorAll('[data-evolution]');
    verify(ids.length===3 && buttons.length===3 && buttons[0].querySelector('canvas'),'进化动画');
    const before=rewardHistory.evolutions.length;
    buttons[0].click();buttons[0].click();save();
    verify(rewardHistory.evolutions.length===before+1 && rewardHistory.evolutions.at(-1)===ids[0],'每站仅领一次');
  }
  board('fork');rewardHistory.evolutions=['jump'];
  const enemy=es[0];
  evolutionOutbound(a,enemy,4,true);
  a.deliberate=true;evolutionRecall(a);
  verify(evolutionBonus(enemy,a,'return')===4 && !evolutionBonus(enemy,a,'return'),'强化回击仅一次');
  board('fork');rewardHistory.evolutions=['sweep'];
  const from={x:4,y:3},to={x:8,y:3};
  evolutionPierce({...from,passes:1,deliberate:true},es[0]);
  const flight={...to,passes:2,deliberate:true,echoFrom:from};
  evolutionPierce(flight,es[1]);save();
  verify(m.sortie.echoes.length===1,'回响飞行中续档');
  t+=.36;tickEvolutions();verify(!m.sortie.echoes.length,'回响定时结算');
  board('relay');rewardHistory.evolutions=['focus'];
  es=[];t=1;
  const marks=[spawn(1,6,2,0,true),spawn(1,6,4,0,true)];
  for(const e of marks)e.knot=t+2;
  evolutionSweep(from,{...to,deliberate:true});
  verify(marks.every(e=>!e.knot) && m.sortie.procs.focus===1,'切线双爆');
  board('counter');rewardHistory.evolutions=['cut'];evolutionCut();
  a.deliberate=true;evolutionRecall(a);
  verify(a.cancelShots===2 && evolutionBonus(es[0],a,'return')===3,'打断回击');
  board('rhythm');rewardHistory.evolutions=['tempo'];catchStreak=2;evolutionCatch();
  verify(m.sortie.charged,'连接蓄能');a.deliberate=true;evolutionRecall(a);
  verify(!m.sortie.charged && m.sortie.procs.tempo===1,'主动收箭消耗蓄能');
  board('fork',2,[0,3,1,2,9,29]);rewardHistory.evolutions=['jump','spark'];
  const target=es[0];target.knot=t+3;
  evolutionOutbound(a,target,4,true);
  verify(recallCharged(),'强化收箭提示');
  const badState=save();
  badState.battle.metrics.sortie.procs={guard:2};
  verify(!validVoyage(badState),'拒绝未安装的触发记录');
  rewardHistory.evolutions.push('core');
  a.deliberate=true;evolutionRecall(a);
  const exposed={...es[0],elite:true,breach:t+2};
  verify(evolutionBonus(exposed,a,'return')===13 && !m.sortie.spark && !evolutionBonus(exposed,a,'return'),
    '跃迁、跃标与星核贯穿同发联动，仅结算一次');
  verify(['jump','spark','core'].every(k=>m.sortie.procs[k]===1),'分别记录每项进化触发');
  boardTimingTrial(3,null,[0,3,1,2,9,29],27,finaleSector,'标准','fork');
  rewardHistory.evolutions=['jump','spark','core'];
  m.sortie.warning={at:t,x:0,y:0};sortieWarning(boss,m.sortie,true);
  releaseCore();
  verify(!m.sortie.procs && m.sortie.coreUntil===t+1,'躲开锁定后需要先命中');
  evolutionOutbound(a,boss,1,false);
  const before=boss.hp;releaseCore();releaseCore();
  verify(boss.hp<before && m.sortie.procs.core===1 && !m.sortie.coreUntil,'单首领锁定反击每个窗口一次');
  a.deliberate=true;a.empowered='jump';
  verify(evolutionBonus(boss,a,'return')===4 && m.sortie.procs.core===1,'两种贯穿条件同发去重');
  board('fork',2);rewardHistory.evolutions=['jump','leap'];
  evolutionOutbound(a,es[0],5,true);evolutionOutbound(a,es[0],5,true);
  verify(m.sortie.procs.leap===1,'长链脉冲每发一次');
  board('counter',2);rewardHistory.evolutions=['cut','riposte'];
  evolutionCut();t+=1.01;a.deliberate=true;evolutionRecall(a);
  verify(!evolutionBonus(es[0],a,'return') && evolutionBonus(es[0],a,'hit')===3 &&
    !evolutionBonus(es[0],a,'hit'),'收箭窗口过期，截频接力只强化一次去程');
  verify(!m.sortie.skillDamage && !voyageStats.evolutionStats,'旧航次不补算进化伤害');
  boardTimingTrial(3,0,[0],29,relaySector);
  rewardHistory.evolutions=['sweep'];
  evolutionPierce(flight,es[1]);
  verify(battleEvolutionStats().穿云回响.triggers===1 && battleEvolutionStats().穿云回响.damage===0,'回响触发时还没有伤害');
  save();t+=.36;es=[];
  const line=Array.from({length:5},(_,i)=>spawn(1,4+i,3,0,true));
  for(const e of line)e.hp=4;
  line[0].hp=.5;line[1].resonanceShield=3;line[2].resonanceShield=1;
  tickEvolutions();tickEvolutions();
  verify(m.sortie.procs.sweep===1 && m.sortie.skillDamage.sweep===3.5 && line[4].hp===4,
    '回响续档后仅结算一次，计入四个目标的实际扣血，排除溢出与护盾');
  delete a.piercedTwice;evolutionPierce(flight,line[1]);t+=.36;es=[];tickEvolutions();
  verify(m.sortie.procs.sweep===2 && m.sortie.skillDamage.sweep===3.5,'回响扫空只计次数');
  boardTimingTrial(3,0,[3],29,relaySector);
  rewardHistory.evolutions=['focus'];es=[];
  const pair=[spawn(1,6,2,0,true),spawn(1,6,4,0,true)];
  for(const e of pair){e.hp=6;e.knot=t+2;}
  pair[0].etch=1;
  evolutionSweep(from,{...to,deliberate:true});
  verify(m.sortie.procs.focus===1 && m.sortie.skillDamage.focus===5,'印记共振双端合计一次，含引爆伤害');
  boardTimingTrial(3,0,[0,3],29,2);
  rewardHistory.evolutions=['jump','spark','core'];
  const stacked=spawn(1,6,3,0,true);
  stacked.hp=10.4;stacked.elite=true;stacked.breach=t+1;
  a.deliberate=true;a.empowered='jump';a.spark=true;
  damage(stacked,2,4,3,'return',a,1);
  const share=m.sortie.skillDamage;
  verify(share.jump===2 && share.spark===1.5 && share.core===3 && stacked.hp<=0,
    '同发三项按比例分摊 6.5 实际加伤，排除基础伤害、破绽和近距加伤');
  boardTimingTrial(3,0,[0],29,relaySector);
  rewardHistory.evolutions=['jump'];a.empowered='jump';a.deliberate=true;
  const blocked=spawn(1,6,3,0,true);blocked.resonanceShield=99;
  damage(blocked,1,4,3,'return',a);
  verify(m.sortie.procs.jump===1 && !m.sortie.skillDamage,'加伤全被护盾吸收');
  boardTimingTrial(3,null,[0,3,1,2,9,29],29,finaleSector,'标准','fork');
  rewardHistory.evolutions=['jump','spark','core'];
  m.sortie.warning={at:t,x:0,y:0};sortieWarning(boss,m.sortie,true);
  evolutionOutbound(a,boss,1,false);
  const life=boss.hp;releaseCore();releaseCore();
  const corrupted=save();
  verify(m.sortie.procs.core===1 && m.sortie.skillDamage.core===roundDamage(life-boss.hp),'单体贯穿记录真实扣血，读档不重复');
  corrupted.battle.metrics.sortie.skillDamage.jump=3;
  verify(!validVoyage(corrupted),'未触发的进化不能有伤害');
  p.hp=0;finish();finish();
  const summary=voyageStats.evolutionStats;
  verify(summary.星核贯穿.triggers===1 && summary.星核贯穿.damage===roundDamage(life-boss.hp) &&
    summary.跃迁增幅.triggers===0 && summary.跃标共振.damage===0,'战败汇总一次并保留选中未触发的进化');
  verify(readableReport(logs).includes('星核贯穿 1 次') && !validVoyageStats({...voyageStats,evolutionStats:{
    穿云回响:{triggers:0,damage:1}}}),'战报显示进化，拒绝零触发非零伤害');
  boardTimingTrial(3,null,[0,3,1,2,9,29],29,finaleSector,'标准','fork');
  rewardHistory.evolutions=['jump','spark','core'];
  const half=boss.maxHp/2;
  boss.hp=half+.25;boss.breach=t+1;m.sortie.coreUntil=t+1;a.coreContact=true;
  releaseCore();
  verify(boss.hp===half && m.sortie.skillDamage.core===.25,'进化直接命中只计到首领阶段血线');
  boardTimingTrial(3,0,[0],29,2);rewardHistory.evolutions=['armor','dash'];
  a.deliberate=true;evolutionRecall(a);evolutionRecall(a);
  const support=battleEvolutionStats();
  verify(support.回航加速.triggers===1 && support.回航加速.damage===0 && !evolutionStatsText(support).includes('伤害'),
    '辅助进化按实际触发显示，冷却不重复统计');
  return checks+' 项通过 · 航图去重、三种新舱、六条觉醒任务、冷却续档、三段进化、实伤统计与五箭候选';
}

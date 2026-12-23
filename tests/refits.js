function runRefitChecks(){
  let checks=0;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};
  const byName=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
  const reload=()=>check(writeVoyage() && restoreVoyage(readVoyage()),'改装和商店读档');
  const map=(value,s)=>generateChart(value,s,2,2,1,0,null,7);
  const shops=(value,s)=>map(value,s).nodes.filter(n=>n.type==='shop');
  const candidates=Array.from({length:128},(_,i)=>i);
  const seedWithStores=candidates.find(key=>shops(key,0).length && shops(key,1).some(n=>n.layer>2));
  function visit(s,id){
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    const path=chartRoutes(chart).find(row=>row.includes(id));route=path.slice(0,path.indexOf(id));
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();passDoor(findDoor(id));
  }
  function begin(value=seedWithStores,rules=7,id){
    newRun(value,undefined,0,true,rules);
    if(id){rewardHistory.refit=id;owned=[0,3,6];}
    passDoor(hallDoors[0]);crystals=24;owned=[0,3,6];
  }
  const first=shops(seedWithStores,0)[0].id;
  begin(seedWithStores,6);visit(0,first);
  check(!byName('航程改装') && !byName('跨店留货'),'旧版商店隔离');
  begin();visit(0,first);
  byName('跨店留货').click();
  const item=pendingReward.stock[0].id;
  byName(moduleCatalog[item].name).click();reload();
  check(crystals===24 && rewardHistory.reserved===item,'留货免费且可读取');
  byName('重新进货').click();reload();
  check(rewardHistory.reserved===item && crystals===22,'本店刷新不碰留货');
  byName('离开').click();visit(1,shops(seedWithStores,1).find(n=>n.layer>2).id);reload();
  const goods=pendingReward.stock;
  check(goods.some(g=>g.id===item && g.held) && new Set(goods.map(g=>g.id)).size===goods.length &&
    !Object.hasOwn(rewardHistory,'reserved'),'跨星区履约、去重并清除留货');
  const sold=goods.findIndex(g=>g.held),cost=shopPrice(goods[sold].price);
  instruments.panel.querySelectorAll('.shelf-item')[sold].click();reload();
  check(owned.includes(item) && crystals===22-cost,'按到店价购买');
  let found=false;
  for(const key of candidates){
    begin(key);const sales=shops(key,2).filter(n=>saleAt(n,2));
    if(!sales.length)continue;
    visit(2,sales[0].id);reload();
    const deal=pendingReward.stock[0],price=marketPrice(regularShopPrice(moduleCatalog[deal.id]));
    check(deal.sale && deal.price===price-2 && instruments.panel.textContent.includes('特卖'),'首批特卖可保存');
    instruments.panel.querySelector('.shelf-item').click();check(crystals===24-deal.price,'特卖实扣');
    byName('重新进货').click();check(!pendingReward.stock.some(item=>item.sale),'重复刷新不重复特卖');
    found=true;break;
  }
  check(found,'存在特卖');
  begin(0);visit(2,shops(0,2).at(-1).id);
  check(byName('留货')?.disabled && instruments.panel.textContent.includes('后续没有流动商店'),'最后一家禁止留货');
  check(!supportsRefit('fork','静默',[0]) && !supportsRefit('trace','标准',[18]) && !supportsRefit('twins','标准',[]),'排除不兼容路线');
  for(const [id,root] of [['fork',0],['relay',3],['counter',6]]){
    begin();owned=[root];
    check(retuneSources().includes(root),'没有改装时可以换出频段 '+id);
    rewardHistory.refit=id;
    check(!retuneSources().includes(root) && !retuneTargets(root).length,'保留改装所需频段 '+id);
    reload();
  }
  for(const [key,[name]] of Object.entries(refits)){
    begin();if(key==='twins')voyageArrow='双生';
    visit(0,first);byName('航程改装').click();
    const buy=byName(name);check(!!buy && !buy.disabled,'可选 '+name);
    buy.click();buy.onclick();reload();
    check(crystals===20 && rewardHistory.refit===key && byName('已改装').disabled,'每趟只购买一次 '+name);
    if(trialMode==='random'){
      const paid=randomTrialSample().runs.find(r=>r.id===voyageId).doors.at(-1).purchases;
      check(paid.length===1 && paid[0].amount===4 && paid[0].kind==='改装·'+name,'改装消费归档 '+name);
    }
  }
  function battle(id){
    begin();rewardHistory.refit=id;
    es=[];t=1;
    const x=spawn(1,7,5,0,true),y=spawn(1,9,5,0,true);
    x.hp=y.hp=40;return [x,y];
  }
  function run(id){
    const [x,y]=battle(id);
    switch(id){
      case 'fork':
        a={...a,first:false,hops:2,fromX:2,fromY:4,state:'out',energy:2};
        strikeOutbound(x,true,p);check(y.hp===37,'第三跳分裂');break;
      case 'relay':
        x.knot=y.knot=t+4;a.knots=0;detonateMark(x,true);check(y.hp===37 && y.knot>t,'邻近带标目标连爆且保留标记');break;
      case 'counter':
        x.charge=true;x.until=t+1;interruptCharge(x,false);check(x.hp===38,'打断反击');break;
      case 'twins':
        voyageArrow='双生';twinArrow={...a,hit:new Set([x])};returnRefit(x,a);
        check(x.hp===37,'双箭交汇');break;
      case 'rhythm':
        catchStreak=2;a.catchRemaining=.1;pressCast();check(inv===t+.8 && resonanceUntil===t+3,'三连接箭保留共鸣并附加保护');break;
      case 'trace':
        begin();rewardHistory.refit=id;
        returnRefit(es[0],{deliberate:true});reload();
        const shot={x:m.trace.x,y:m.trace.y};
        check(refitAbsorbs(shot,shot) && !refitAbsorbs(shot,shot),'留痕跨档且只消一枚');break;
    }
    check(m.refitUsed && !triggerRefit(id,p),'每舱只触发一次 '+id);
    resetSceneState();check(refitReady(id),'新舱恢复改装 '+id);
  }
  for(const key of Object.keys(refits))run(key);
  // Hold the enemies still and use the actual damage, charge, and reward paths.
  function scene(id,build,rules=13){
    begin(0,rules,id);owned=build.slice();es=[];t=1;
    const group=[6,7,8,9].map(x=>spawn(1,x,4,0,true));
    for(const e of group)e.hp=e.maxHp=40;
    return group;
  }
  for(const rules of [12,13]){
    const [left,right]=scene('relay',[3,38],rules);
    left.knot=right.knot=t+4;a.knots=0;detonateMark(left,true);
    check(80-left.hp-right.hp===(rules===13?9:6) && !right.knot &&
      (m.refitDamage??0)===(rules===13?3:0),'并印与连爆按各自航次规则结算 '+rules);
  }
  {
    const [source,target,third]=scene('relay',[3]);
    source.knot=t+5;a.knots=0;detonateMark(source,true);
    check(target.hp===39 && target.knot===t+3 && !m.finals && !third.knot && m.refitMarks===1,'单标传印一次，不能原地连锁');
    detonateMark(target,true);
    check(m.refitPulses===1 && !third.knot,'冷却内不能再传');
    t+=2;source.knot=t+5;detonateMark(source,true);
    check(m.refitMarks===2 && refitCount(m)===2,'传印冷却后可再次触发');
    const enemies=scene('relay',[3,34,35,36]);
    enemies.forEach(e=>e.knot=t+5);a.knots=0;detonateMark(enemies[0],true);
    check(m.finals.relay.damage===6 && m.refitDamage===3,'觉醒连锁三跳，终极单独计伤');
    const [killed,near]=scene('relay',[3]);
    loseEnemyHealth(killed,41,'hit');passFallenSeal(killed);
    check(near.knot===t+3 && near.hp===38 && m.refitPulses===1 && !m.relayReady,'去程击破保留原溅射，额外传印不抢引爆冷却');
    const [fallen,jump,carrier]=scene('relay',[3]);
    jump.hp=2;loseEnemyHealth(fallen,41,'hit');
    check(jump.hp===1 && !jump.knot && carrier.hp===39 && carrier.knot===t+3,'传印优先选择能存活的邻敌，保留残血续跳目标');
    const [last,only]=scene('relay',[3]);
    es=[last,only];only.hp=2;loseEnemyHealth(last,41,'hit');
    check(only.hp===0 && m.refitDamage===1,'仅剩残血邻敌时仍可击破');
  }
  {
    const [source,target,next]=scene('fork',[0,1,2,29]);
    forkVolley(source,2);forkVolley(source,2);
    check(target.hp===38 && m.refitPulses===1,'第 2 跳强化，同趟不重复');
    forkVolley(source,4);forkVolley(source,4);forkFinale(source);
    check(m.refitDamage===4 && m.refitPulses===2 && m.finals.fork.damage===6 && next.hp===37,'第 4 跳双箭，觉醒终极多一枚');
    if(trialMode==='random')check(m.impact.paid.join()==='1,2' && m.impact.total===10 && m.impact.finalHits.fork===1,
      '多目标分箭按触发去重，终极伤害只计一次');
    const [solo]=scene('fork',[0]);es=[solo];solo.boss=true;
    forkVolley(solo,1);forkVolley(solo,1);
    check(m.refitPulses===1 && solo.hp===39,'单独首领只追加一次');
  }
  {
    begin(0,13);rewardHistory.refit='trace';owned=[0,14,14];
    check(refitRank('trace')===1 && !growthTip(moduleCatalog[14]) && growthTip(moduleCatalog[15]).includes('强化'),'精炼不重复计数');
    grant(15);
    check(refitRank('trace')===2 && $('#link-earned').textContent.includes('改装强化'),'第二件强化提示');
    for(let i=0;i<270;i++)arrowWake.push({x:p.x,y:p.y,at:t});
    leaveRecallTrace({x:p.x,y:p.y-4});reload();
    if(trialMode==='random')check(!m.impact.paid.length && m.impact.first===null,'留痕未挡弹不计收益');
    check(arrowWake.length<=256,'绘制清理前存档只保留近期箭迹');
    const spot={x:p.x,y:p.y-1.1};
    check(m.trace.to && Math.abs(dist(m.trace,m.trace.to)-3)<.001 && refitAbsorbs(spot,spot) && !refitAbsorbs(spot,spot),'三格留痕读档后只挡一枚');
    leaveRecallTrace(spot);check(!m.trace,'留痕冷却');t+=3.1;
    leaveRecallTrace(spot);check(refitAbsorbs(spot,spot) && m.refitBlocks===2,'留痕冷却后再次消弹');
    if(trialMode==='random'){
      check(m.impact.paid.join()==='1,2' && m.impact.first===0,'首次消弹时点可为零');
      const saved=captureVoyage();saved.battle.metrics.impact.paid.push(2);
      check(!validVoyage(saved),'拒绝存档中重复的有效触发');
    }
    grant(5);
    check(refitRank('trace')===3 && $('#link-earned').textContent.includes('流派觉醒'),'第三件觉醒提示');
    owned.pop();check(refitRank('trace')===2,'拆卸后按在装模块回退');
    const [source]=scene('trace',[3,5,14,15]);
    returnRefit(source,{deliberate:true});traceFinale(source);t+=.5;tickTraceFinale();tickResidue();t+=.5;tickResidue();
    check(m.finals.trace.damage===6 && !m.residue && m.advancedUses===2,'觉醒回声与两次震荡互不干扰');
    if(trialMode==='random')check(m.impact.paid.length===1 && m.impact.first===1.5,'延时余波按首次真实扣血计时');
  }
  {
    const [source]=scene('counter',[6,7,8,11]);source.next=t+.6;
    counterWave(source,false);counterWave(source,false);
    check(m.refitPulses===1 && source.hp===39,'预击反击受冷却限制');
    shots=[{x:6,y:4,reflected:true},{x:7,y:4},{x:8,y:4}];
    counterWave(source,true);
    check(m.refitBlocks===2 && shots.length===1 && shots[0].reflected,'反击波只清敌弹并计入贡献');
    t+=3;counterWave(source,true);
    check(m.refitPulses===3 && m.finals.counter.damage===9,'预击不抢打断，觉醒震荡最多三人');
  }
  {
    const [source]=scene('rhythm',[0,13,14,28]);
    rhythmBeat(false);rhythmBeat(false);rhythmBeat(false);
    check(m.rhythmUntil===t+5 && !m.finals && !m.beats,'余音也能攒拍，无法代替三连完美');
    rhythmHit(source);rhythmHit(source);rhythmHit(source);check(source.hp===38,'满拍只加成两击');
    if(trialMode==='random')check(m.impact.spent===2 && m.impact.paid.length===1,'两次强化命中合为一次有效满拍');
    rhythmBeat(true);check(m.finals.rhythm.charges===4 && inv===t+.8 && !m.advancedUses,'完美三连开启觉醒并刷新满拍');
    rhythmFinale(source);rhythmBeat(true);check(m.finals.rhythm.charges===3,'每舱终极不重复补充');
  }
  {
    scene('rhythm',[0,13,14,28],19);
    rhythmBeat(true);
    check(m.finals.rhythm.charges===3,'规则 19 三件仍是三层蓄能');
    const fits=(rules,build)=>validFinaleBattle({bossRulesVersion:rules,owned:build},
      {metrics:{finals:{rhythm:{damage:0,charges:4}}}},'标准','rhythm');
    check(fits(18,owned) && !fits(19,owned) && !fits(19,[...owned,15]) && fits(19,[...owned,31]),
      '按存档规则校验觉醒蓄能上限，返刃不计入连贯接箭');
    scene('rhythm',[0,13,14,28,31],19);
    rhythmBeat(true);
    check(m.finals.rhythm.charges===4,'规则 19 第四件追加一层蓄能');
  }
  {
    const [source,target]=scene('twins',[13,14,15]);voyageArrow='双生';
    a={...a,x:5,y:4,state:'wait',hops:1,visited:new Set([source])};
    twinArrow={...a,x:10,visited:new Set([target])};
    twinThread();twinThread();check(m.refitDamage===2,'双箭连线同趟只伤一次');
    twinCross(target,a,false);twinCross(target,a,false);
    check(m.crossed && m.refitPulses===2,'同趟去程交汇只共振一次');
    recall(true);
    check(m.finals.twins.damage===8,'两箭同步回收，觉醒扫过四名目标');
  }
  {
    begin(0,13);owned=[3];sector=1;rewardHistory.refit='relay';
    const options=[0,12,16],state=rng;
    guideRefitOffer(options,voyagePool());
    check(options[0]===0 && options[1]===12 && growthTip(moduleCatalog[options[2]]) && rng===state &&
      moduleCatalog[options[2]].quality==='common','引导保留根频段、品质和随机序列');
    const next=[0,12,16];guideRefitOffer(next,voyagePool());
    check(next.join()==='0,12,16','出现一次适配模块后停止引导');
    delete rewardHistory.refitDrafts;
    const locked=[0,6,26];guideRefitOffer(locked,voyagePool());
    check(locked.join()==='0,6,26','根频段、传说不被替换');
  }
  // Keep the previous voyage's damage and targeting thresholds reproducible.
  for(const rules of [17,18]){
    const [source,target]=scene('fork',[0],rules);
    a=launchedArrow(source,false,false);a.hops=2;a.first=false;
    strikeOutbound(source,true,p);
    check(source.hp===(rules===18?37:38),'第三跳强化按开局规则生效 '+rules);
    check(rules===18?m.refitBonus.hits===1 && m.refitBonus.damage===1 && m.refitBonus.first===1 &&
      !refitCount(m) && !m.refitDamage:!m.refitBonus,'第三跳加伤与独立分箭分账 '+rules);
    a.hops=6;
    const normal=jumpReach(false,a);
    a.hops=7;
    check(jumpReach(false,a)===normal+(rules===18?3:0),'第七跳后远索 '+rules);
    a.hops=8;
    check(jumpReach(false,a)===normal,'远索只持续一跳 '+rules);
    forkVolley(source,10);forkVolley(source,10);
    check(target.hp===(rules===18?37:40) && (m.refitDamage??0)===(rules===18?9:0),'第十跳范围爆发同趟仅一次 '+rules);
    if(trialMode==='random' && rules===18)check(m.impact.total===12 && m.impact.paid.length===1,
      '第三跳计入一次总伤，不重复计算分箭收益');
  }
  for(const [hp,shield,tuned,loss,extra] of [[40,3,false,0,0],[40,2.5,false,.5,.5],
    [2,0,false,2,0],[2.25,0,false,2.25,.25],[40,0,true,4.5,1.5]]){
    const [e]=scene('fork',[0],18);es=[e];e.hp=hp;e.resonanceShield=shield;
    if(tuned)e.tunedUntil=t+1;
    a=launchedArrow(e,false,false);a.hops=2;a.first=false;
    strikeOutbound(e,true,p);
    check(hp-Math.max(0,e.hp)===loss && m.refitBonus.hits===1 && m.refitBonus.damage===extra &&
      m.refitBonus.first===(extra?1:null) && (!m.impact || m.impact.total===loss),
      '第三跳只计护盾、调谐和剩余生命结算后的差值 '+[hp,shield,tuned]);
  }
  for(const stars of [false,true]){
    const [e]=scene('relay',stars?[0,3,47]:[3],18);es=[e];e.boss=true;
    for(const x of [8,10,12]){p.x=x;markEnemy(e,true);}
    a.knots=0;
    if(stars){a.recallTargets=new Set([e]);recallStars(p);}
    else detonateMark(e,true);
    check(40-e.hp===(stars?9:4) && m.refitBonus.hits===1 && m.refitBonus.damage===2 &&
      !m.refitDamage && !refitCount(m) && (!m.impact || m.impact.total===40-e.hp),
      '三层引爆分离两点额外扣血 '+stars);
    if(!stars){
      e.boss=false;finish();
      check(voyageStats.refitBonus.damage===2 && refitContribution(voyageStats).includes('额外扣血 2'),'战报单列叠印加伤');
      if(trialMode==='random'){
        storeTrialRun();
        const battle=sampleValue('run.'+voyageId).doors.at(-1).battle;
        check(battle.refitStats.bonus.damage===2 && battle.refitStats.impact.total===4 &&
          !battle.refitUses && !battle.refitStats.impact.effective && validTrialDoor(trialArrival()),'仅加伤也保留实收明细');
      }
    }
  }
  for(const id of ['fork','relay']){
    const [e]=scene(id,id==='fork'?[0]:[3],18);es=[e];e.boss=true;
    e.fireLock={at:t+1};
    if(id==='fork'){
      a=launchedArrow(e,false,false);a.hops=2;a.first=false;strikeOutbound(e,true,p);
    }else{
      e.knot=t+1;e.relaySeal={...pilotPoint(),layers:3};a.knots=0;detonateMark(e,true);
    }
    check(e.hp===38 && !m.refitBonus.hits && !m.refitBonus.damage,'定点锁定时不计加伤 '+id);
  }
  {
    const [e]=scene('fork',[0],18);es=[e];
    loseEnemyHealth(e,3,'hit',a,1);reload();
    check(m.refitBonus.hits===1 && m.refitBonus.damage===1 && m.refitBonus.first===1,'加伤计数续档');
    const bad=captureVoyage();bad.battle.metrics.refitBonus.hits=0;
    check(!validVoyage(bad),'拒绝未命中却增加扣血的存档');
  }
  for(const size of [2,3,4]){
    const group=scene('relay',[3],18).slice(0,size);
    es=group;
    for(const enemy of group)markEnemy(enemy,true);
    p.x=6;p.y=9;a=launchedArrow(group[0],false,false);a.x=6;a.y=1;a.knots=0;
    const before=JSON.stringify([es,m,a,rng]);
    const cue=relayPreview([a]);drawRefitSignals(t);
    check(cue.aligned && cue.group.length===size && cue.group[0]===group[0] && before===JSON.stringify([es,m,a,rng]),
      '连爆预览跟随回程线且不改战斗状态 '+size);
    detonateMark(group[0],true);
    check(m.refitDamage===[0,0,3,4,7][size] && !relayPreview([a]),'紫线档位与伤害一致，冷却时收起 '+size);
    check(group.slice(1).every(e=>e.knot>t),'扩散不提前消耗邻印');
    if(size===4)reload();
  }
  {
    const far=scene('relay',[3],18);
    for(const e of far)e.y=7;
    const near=[6,7].map(x=>spawn(1,x,2.5,0,true));
    for(const enemy of [...far,...near]){enemy.hp=enemy.maxHp=40;markEnemy(enemy,true);}
    p.x=6;p.y=9;
    input(' ',true);Object.assign(a,{x:6,y:.5,first:false,hops:2});
    const cue=relayPreview([a]);
    check(cue.aligned && cue.group.length===2 && cue.group[0]===near[0],'优先提示先命中的双标，不抢报后方四标');
    near[0].knot=t+.01;
    check(relayPreview([a]).group[0]===far[0],'不提示回程命中前已过期的标记');
    near[0].knot=t+5;input(' ',false);a.y=9;hitReturningEnemies(6,.5);
    check(m.refitDamage===3 && m.refitPulses===1,'实飞先连爆双标，后方四标受冷却限制');
  }
  {
    const group=scene('relay',[0,3,47],18);
    for(const enemy of group)markEnemy(enemy,true);
    a.recallTargets=new Set(group);
    check(relayPreview([a]).group[0]===group[0],'群星归线按收箭引爆顺序提示');
    recallStars(p);
    check(m.refitPulses===1 && m.refitDamage===7 && group.every(e=>!e.knot),'群星归线在消耗标记前确定连爆，仅结算一组');
  }
  {
    const [source]=scene('relay',[3],18);es=[source];source.boss=true;
    for(let i=0;i<5;i++)markEnemy(source,true);
    check(source.relaySeal.layers===1,'原地多次命中不额外叠印');
    for(const x of [10,12,14]){p.x=x;markEnemy(source,true);}
    check(source.relaySeal.layers===3 && consumeMark(source,true)===2 && !source.relaySeal,'首领封顶三层，回程结算后清空');
    source.breach=t+1;markEnemy(source,true);markEnemy(source,true);
    check(source.relaySeal.layers===2,'破绽期间可原地叠印');
    delete source.breach;source.fireLock={at:t+1};
    check(consumeMark(source,true)===0,'定点锁定不享受叠印加成');
    markEnemy(source,true);markEnemy(source,true);t+=6;markEnemy(source,true);
    check(source.relaySeal.layers===1,'过期标记重新从一层开始');
  }
  {
    const [first,second,walker]=scene('trace',[],18);
    p.x=8;p.y=9;
    Object.assign(first,{x:8,y:3});Object.assign(second,{x:8,y:5});
    Object.assign(walker,{x:6,y:4});
    input(' ',true);Object.assign(a,{x:8,y:1,first:false,hops:2});
    const end=traceEnd(a);input(' ',false);
    check(end.y===6 && !dist(m.trace.to,end) && m.trace.until===t+1.5,'留痕按松手时的五格预览固定');
    const shot={x:8,y:5.7};
    check(!refitAbsorbs({...shot,reflected:true},shot) && refitAbsorbs(shot,shot) && m.trace.spent,'挡一枚敌弹，保留伤敌轨迹');
    returnContactFeedback({passes:1},walker);
    check(!m.trace.extended,'另一支箭双穿不能延长留痕');
    a.y=6;hitReturningEnemies(8,1);
    check(m.trace.extended && m.trace.until===t+2.5,'实飞双穿延长留痕一秒');
    walker.x=7.5;crossTrace(walker,{x:6,y:4});
    check(walker.hp===38 && walker.traceHit,'穿入留痕扣两点');
    reload();
    crossTrace(es[2],{x:6,y:4});
    check(es[2].hp===38 && !refitAbsorbs(shot,shot) && m.trace.until===t+2.5,'读档不重复消弹、伤敌或延时');
    const broken=JSON.parse(readVoyage().raw);broken.battle.metrics.trace.until+=.1;
    check(!validVoyage(broken),'拒绝超时留痕');
    owned=[14,15];check(traceEnd({x:8,y:1}).y===8,'两件适配后留痕长七格');
    t=m.trace.until;tick(simulationStep);
    check(!m.trace && es.every(e=>!e.traceHit),'到期清除留痕和穿越记录');
  }
  function outerPrize(rules,arrow,build,paid){
    begin(0,rules);voyageArrow=arrow;owned=build.slice();
    rewardHistory.prepClaimed=true;
    if(paid)rewardHistory.refit=paid;
    visit(0,chart.boss);
    for(const e of es)e.hp=0;
    tick(simulationStep);
    check(pendingReward?.kind==='notice','外环首领奖励');
    if(relicKit())instruments.panel.querySelector('[data-relic="blade"]').click();
  }
  const picks=()=>[...instruments.panel.querySelectorAll('[data-refit]')];
  {
    outerPrize(18,'标准',[0,3,6,5,14,15]);
    check(picks()[0].textContent.includes('觉醒 3/3'),'规则 18 继续三件觉醒');
    outerPrize(19,'标准',[0,3,6,5,14,15]);
    check(picks()[0].dataset.refit==='trace' && picks()[0].textContent.includes('强化 3/4') &&
      instruments.panel.textContent.includes('4 件觉醒'),'新规则按实际适配数排序，三件尚未觉醒');
    picks()[0].click();reload();
    check(refitRank('trace')===2 && growthTip(moduleCatalog[8]).includes('3 → 4/4 · 觉醒'),'续档保留第三件进度');
    check(growthLabel('trace',[3,5,14,14,15])==='强化 3/4','重复精炼不补第四件');
    grant(8);
    check(refitRank('trace')===3 && $('#link-earned').textContent.includes('觉醒 4/4'),'第四件激活觉醒');
    owned.pop();
    check(refitRank('trace')===2 && growthLabel('trace')==='强化 3/4','拆除第四件恢复强化');
    owned.pop();
    check(growthTip(moduleCatalog[15]).includes('距觉醒还差 1 件'),'第三件只预告进度');
  }
  for(const rules of [12,13]){
    outerPrize(rules,'标准',[0,3,6,5,14,15]);
    const modern=rules===13;
    check(picks()[0].dataset.refit===(modern?'trace':'fork') &&
      !!picks()[0].querySelector('.refit-demo')===modern,'新航次优先展示已觉醒流派，旧档顺序不变');
    if(modern){
      const state=rng;reload();
      check(picks()[0].textContent.includes('觉醒 3/3') && state===rng,'已装备的适配模块直接计入改装且预览不消耗随机数');
      const guide=instruments.panel.querySelector('.refit-guide'),toggle=guide.querySelector('summary');
      toggle.click();
      check(guide.open && picks().every(b=>guide.textContent.includes(refitPaths[b.dataset.refit].awake)) &&
        !rewardHistory.refit && rng===state,'触屏展开说明不安装也不重抽');
      toggle.click();check(!guide.open,'可收起改装说明');
      picks()[0].click();
      check($('#link-earned').textContent.includes('觉醒 3/3'),'安装即可觉醒');
      if(trialMode==='random')check(randomTrialSample().runs.find(r=>r.id===voyageId).doors.find(d=>d.freeRefit)
        .refitStages.join()==='install,boost,awake','免费安装时同时记录强化与觉醒');
    }
  }
  for(const [arrow,build,expected] of [
    ['标准',[0],'fork'],['共振',[3],'relay'],['重鸣',[6],'counter'],
    ['双生',[0,3,6],'twins'],['静默',[0],'trace'],['标准',[3,18],'rhythm']
  ]){
    outerPrize(currentBossRules,arrow,build);
    const keys=()=>picks().map(b=>b.dataset.refit).join(',');
    const before=keys(),balance=crystals,state=rng;
    check(picks().every(b=>b.querySelector('canvas.refit-demo') && !refitEffect(b.dataset.refit).includes('undefined')),
      '动态改装图和完整说明 '+arrow);
    check(picks().length===3 && picks()[0].dataset.refit===expected && new Set(keys().split(',')).size===3,'三个适配选项 '+arrow);
    reload();
    check(keys()===before && state===rng,'续档保留选项和抽卡序列');
    if(trialMode==='random'){
      const shown=trialArrival().freeRefit;
      check(shown?.choice===null && shown.offered.join()===keys().split(',').map(id=>refits[id][0]).join(),'续档保留每项展示');
    }
    const pick=picks()[arrow==='静默'||build.includes(18)?2:0],key=pick.dataset.refit;
    pick.click();pick.onclick();
    check(rewardHistory.refit===key && crystals===balance && supportsRefit(key,arrow,owned),'免费安装且只领一次 '+key);
    check(phase==='hub' && doorway.kind==='warp' && !picks().length,'改装后前往船坞');
    reload();
    check(rewardHistory.refit===key && crystals===balance && !pendingReward,'安装后续档');
    if(trialMode==='random'){
      const prize=randomTrialSample().runs.find(r=>r.id===voyageId).doors.find(d=>d.room===bossTitle(chart.nodes[chart.boss].room));
      check(prize?.purchases?.length===0 && prize.formed?.join()===key,'免费改装不计消费，终极记录在首领舱 '+key);
      check(prize.freeRefit?.choice===refits[key][0],'免费选择与安装一致 '+key);
    }
  }
  outerPrize(currentBossRules,'标准',[0]);
  byName('跳过改装').click();reload();
  check(!rewardHistory.refit && doorway.kind==='warp','跳过后仍可进店');
  const nextShop=voyageChart(1).nodes.find(node=>node.type==='shop');
  visit(1,nextShop.id);
  const priceBefore=crystals;
  byName('航程改装').click();
  const guide=instruments.panel.querySelector('.refit-guide');
  guide.querySelector('summary').click();
  check(guide.open && guide.textContent.includes(refitPaths.fork.core) && crystals===priceBefore && !rewardHistory.refit,
    '商店可在扣款前展开强化说明');
  byName('取消').click();reload();
  byName('航程改装').click();byName('连跳分裂').click();reload();
  check(rewardHistory.refit==='fork' && crystals===priceBefore-refitCost,'跳过后正常付费改装');
  if(trialMode==='random'){
    const doors=randomTrialSample().runs.find(r=>r.id===voyageId).doors;
    check(doors.filter(d=>d.refitShelf?.opened).length===1 && doors.at(-1).refitStages?.join()==='install',
      '商店取消、续档、重开和购买按一个店次计');
    check(doors.filter(d=>d.freeRefit).length===1 && doors.find(d=>d.freeRefit).freeRefit.choice==='跳过' &&
      doors.at(-1).purchases[0].amount===refitCost,'跳过和之后的购买分别记录');
  }
  outerPrize(currentBossRules,'标准',[3,18]);
  rewardHistory.seen.push(0);rewardHistory.banished.push(0);showReward();
  check(!picks().some(button=>button.dataset.refit==='fork'),'不赠送封禁的频段');
  outerPrize(11,'标准',[0]);
  check(!picks().length && byName('开启跃迁门'),'旧航次沿用原通关奖励');
  outerPrize(currentBossRules,'标准',[0],'fork');
  check(!picks().length && byName('开启跃迁门') && rewardHistory.refit==='fork','已提前购买的改装保留且不叠加');
  for(const region of [2,finaleSector])for(const rules of [22,23]){
    begin(seedWithStores,rules);
    const final=region===finaleSector,name=final?'兑换残响':'修理包',cost=final?10:4;
    completedRoutes=Array.from({length:region},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=region;chart=voyageChart(region);
    route=chartRoutes(chart)[0].slice(0,-2);
    setHealth(3);
    enterNode(chart.prep);
    if(final)instruments.panel.querySelector('button[data-module],.panel-actions button').click();
    check(pendingReward.kind==='prep','完成领卡再整备');
    if(rules===22){check(!byName(name),'旧整备没有新服务');continue;}
    crystals=cost-1;showReward();
    check(byName(name).disabled,'余额不足不可加购');
    if(!final){setHealth(capacity());crystals=24;showReward();check(byName(name).disabled,'满血不能购买修理包');}
    setHealth(3);crystals=24;showReward();
    const balance=runEchoes,button=byName(name);
    button.click();button.click();
    check(crystals===24-cost && runEchoes===balance+(final?15:0) && health===(final?3:5),'限购一次并按服务结算');
    byName('强化模块').click();reload();byName('返回').click();reload();
    check(byName(name).disabled && !byName('精炼').disabled && !byName('强化模块').disabled,'加购和免费整备分开计次，跨菜单读档不重置');
    byName('回复').click();
    check(phase==='hub' && health===(final?5:6),'仍可免费回复后离舱');
  }
  return checks+' 项通过 · 外环免费改装、六种成长与觉醒、特卖、留货、交易与存档';
}

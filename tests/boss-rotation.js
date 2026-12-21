// Drive the seeded boss doors with the same movement and cast input as the game.
function runBossRotationRegressions(){
  let checks=0;
  const check=(ok,label)=>{if(!ok)throw Error(label);checks++;};
  function boardBoss(room,arrow='标准',modules=[],sample,rules=currentBossRules){
    const s=Math.floor((room-firstRotationRoom)/2);
    let runSeed=sample??0;
    while(drawBossRoster(runSeed)[s]!==room)runSeed++;
    newRun(runSeed,undefined,0,true,rules);voyageArrow=arrow;owned=[...modules];voyagePoolVersion=currentPoolVersion;
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);n=currentNode().room??-1;
    openExits();findDoor(chart.boss).button.click();
    for(let i=0;i<360 && phase==='hub';i++)tickHall(1/60);
    if(phase!=='play' || n!==room || bossTitle(room)!==activeRoomTitle())throw Error('首领舱门 '+room);
  }
  function steer(x,y){
    input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
  }
  function checkpoint(){
    draw(); // The renderer retires expired arrow trails before a player saves.
    check(writeVoyage(),'写入 '+names[n]);
    const slot=readVoyage(),clock=t,rig=JSON.stringify(boss.rig);
    check(slot.state==='ready' && restoreVoyage(slot) && t===clock && JSON.stringify(boss.rig)===rig,'机关原位续档 '+names[n]+' '+clock.toFixed(2));
    return slot;
  }
  const pools=sectorPlans.map(()=>new Map());
  for(let roll=0;roll<600;roll++){
    const s=Math.imul(roll,0x9e3779b1)>>>0,roster=drawBossRoster(s);
    check(validBossRoster(roster,s),'种子一致');
    roster.forEach((room,sec)=>{
      const map=generateChart(s,sec,2,2,1,0,roster),fixed=generateChart(s,sec,2,2,1);
      check(!chartProblems(map).length && map.nodes[map.boss].room===room && JSON.stringify(chartRoutes(map))===JSON.stringify(chartRoutes(fixed)),'只轮换关底 '+sec);
      pools[sec].set(room,(pools[sec].get(room)??0)+1);
    });
  }
  for(const [s,pool] of pools.entries()){
    const expected=[sectorPlans[s].bossRoom,firstRotationRoom+2*s,firstRotationRoom+2*s+1];
    check(pool.size===3 && expected.every(room=>pool.get(room)>135 && pool.get(room)<265),'三位候选均可遇见 '+s);
  }

  for(const arrow of Object.keys(arrowTypes))for(let room=firstRotationRoom;room<firstRotationRoom+rotationBosses.length;room++){
    // These unmodified arrows reproduce the pre-armor voyage. New loadouts use the pacing replays.
    boardBoss(room,arrow,[],undefined,2);const seen=new Set(),spec=rotationRoom(room);
    for(let step=0;step<240*90 && phase==='play';step++){
      let x=rigX(Math.floor(step/650)%2?3.3:12.7),y=8.1;
      if([craneBoss,tugBoss,tideBoss,conductorBoss].includes(boss.type)){x=boss.x+Math.sin(step/310)*1.3;y=boss.y+1.2;}
      steer(x,y);
      const state=volleyState(),release=state==='held' || state==='wait' || (state==='out' && (a.hops??0)>=(arrow==='静默'?1:3));
      if(arrowsHome())input(' ',true);
      if(release)input(' ',false);
      tick(simulationStep);
      if(phase==='play' && !seen.has(boss.phase) && t>.9){
        seen.add(boss.phase);const slot=checkpoint();draw();
        const corrupt=JSON.parse(slot.raw);corrupt.bossRoster[sector]=sectorPlans[sector].bossRoom;
        check(!validVoyage(corrupt),'拒绝与种子不符的首领');
        if(spec.parts.length){const broken=JSON.parse(slot.raw);broken.battle.enemies.find(e=>e.part).part='unknown';check(!validVoyage(broken),'拒绝缺件的首领战');}
      }
    }
    check(phase==='end' && p.hp>0 && seen.size===spec.notes.length && logs.some(l=>l.includes(spec.name) && l.includes(spec.metric)),arrow+'箭实战全阶段 '+spec.name);
    check(!!pendingReward && (sector!==0 || knowsTwinArrow()) && (sector!==1 || knowsHeavyArrow()) && (sector!==3 || knowsSilentArrow()),'星区结算 '+spec.name);
    if(archiveEnabled)check([...seen].every(stage=>archiveFacts.has('boss-phase/'+boss.type+'/'+stage)) && archiveFacts.has('sector/'+sector),'实际阶段图鉴 '+spec.name);
    const saved=readVoyage();
    check(saved.state==='ready' && restoreVoyage(saved),'战后奖励可续档 '+spec.name);
    check(instruments['target-meter'].getAttribute('aria-valuetext')===spec.name+' '+spec.notes.length+'/'+spec.notes.length+' 0/'+spec.hp,'结算血条 '+spec.name);
    if(trialMode==='random'){
      storeTrialRun();const sample=sampleValue('run.'+voyageId),battle=sample.doors.at(-1).battle;
      check(battle.bossMechanic.name===spec.name && Number.isInteger(battle.bossMechanic.count),'试玩 JSON 记录机关 '+spec.name);
      check(battle.bossMechanic.locks===undefined,'旧航次不补定点反击数据');
    }
  }

  // Exercise the return line, the actual replay path and the locked charge without moving actors by hand.
  for(const [room,arrow,build] of [[27,'标准',[18]],[28,'标准',[]],[29,'标准',[18]],[31,'双生',[]],[34,'重鸣',[]]]){
    boardBoss(room,arrow,build,undefined,13);let resumed=false;
    for(let step=0;step<240*15 && phase==='play' && !m.bossMoves;step++){
      const s=boss.rig,u=t-s.start;
      if(room===27){
        steer(rigX(12),8.9);
        if(u>=1.2 && arrowsHome())input(' ',true);
        if(['out','wait'].includes(a.state) && ['farClaw','nearClaw'].every(key=>mirrorGuideHits(rigPart(key),[a,p],recallRadius(),a)))input(' ',false);
      }else if(room===28){
        const buffer=fixedPoint(3,8.35),origin=s.origin;
        steer(u<1?origin.x+.55*(buffer.x-origin.x):rigX(8.1),u<1?origin.y+.55*(buffer.y-origin.y):8.35);
      }else if(room===29){
        steer(rigX(9),1.25);
        if(!s.drop && u>=3.3 && u<4.15 && arrowsHome())input(' ',true);
        if(!s.drop && Math.abs(rigPart('hook').x-boss.x)<.73 && ['out','wait'].includes(a.state) && mirrorGuideHits(rigPart('hook'),[a,p],recallRadius(),a))input(' ',false);
      }else if(room===31){
        const head=readerStand(boss),recorded=boss.nextPath || boss.replay;
        steer(rigX(recorded?14.7:13.9),recorded?5.9:8.2);
        if(!recorded && u>=1.1 && u<3 && arrowsHome())input(' ',true);
        if(!recorded && [a,twinArrow].some(f=>['out','wait'].includes(f.state) && segmentDistance(head,f,p)<.3 && dist(f,head)>.65 && dist(head,p)>.75))input(' ',false);
      }else{
        const horn=rigPart(singingHorn(boss,u));steer(horn.x,horn.y+1.3);
        if(u>0 && arrowsHome())input(' ',true);
        if(u>=2.18 && u<3 && a.hornBeat===s.start)input(' ',false);
      }
      if(!resumed && (room===27 && a.state==='back' || room===28 && u>1.1 || room===29 && s.drop || room===31 && boss.replay || room===34 && a.hornBeat!==undefined)){
        checkpoint();resumed=true;
      }
      tick(simulationStep);
    }
    check(resumed && m.bossMoves===1,names[room]+'可用正常操作触发并续档');
    if(room===28){
      check(boss.hp===boss.maxHp-4 && boss.breach>t,'诱撞实际扣血并开放追击窗口');
      checkpoint();
      for(let i=0;i<120;i++)tick(simulationStep);
      check(boss.hp===boss.maxHp-4 && m.bossMoves===1,'撞墩后续档不重复扣血');
    }
    if(build.includes(18))check(m.back===0,'长线机关保留零回程箭伤');
  }


  function until(label,done,act=()=>{},limit=12){
    for(let i=0;i<240*limit && phase==='play' && !done();i++){act();tick(simulationStep);}
    check(done(),label);
  }
  const outer=timingCards('跃频、快回声、标频、连锁回响、追击、蓄鸣');
  const dock=timingCards('跃频、标频、择新、扩幅、穿甲尖、加速箭、返刃');
  // Replay the same stationary inputs on both sides of the rules change.
  // A zero hold recalls at the first hit, with at least ten frames between casts.
  for(const [room,y,hold,refit] of [[27,5.12,12],[27,5.12,15,'relay'],[29,5.12,0],[29,4.6,12],[30,5.12,0],[31,5.12,15],[34,5.6,15]]){
    for(const rules of [16,currentBossRules]){
      boardBoss(room,'标准',room===27?outer:room<=30?dock:mixedTimingBuild,undefined,rules);
      if(refit)rewardHistory.refit=refit;
      let last=0;
      for(let step=0;phase==='play' && step<240*32;step++){
        if(step%4===0){
          steer(8,y);
          if(hold){
            const down=step/4%(2*hold)<hold;
            if(keys.has(' ')!==down)input(' ',down);
          }else{
            if(arrowsHome() && t-last>=1/6-1e-9){input(' ',true);last=t;}
            if(volleyState()==='wait' || a.hops>=1)input(' ',false);
          }
        }
        tick(simulationStep);
      }
      check(rules===16?boss.hp<=0 && p.hp>0:p.hp<=0 && boss.hp>0,names[room]+'固定站位连发对照 '+rules+' '+(refit??''));
    }
  }

  boardBoss(29,'标准',[3]);rewardHistory.refit='relay';
  until('首领挂标',()=>t>=boss.spawn);
  markEnemy(boss,true);
  until('移出第一枚标记位置',()=>canAddSeal(boss),()=>steer(11,9));
  markEnemy(boss,true);
  const marked=checkpoint();
  check(boss.relaySeal.layers===2 && !canAddSeal(boss),'续档保留上次叠印位置');
  const invalidSeal=JSON.parse(marked.raw);
  invalidSeal.battle.enemies.find(e=>e.boss).relaySeal.layers=4;
  check(!validVoyage(invalidSeal),'拒绝超过三层的首领标记');
  loseEnemyHealth(boss,100,'mechanism');
  check(!boss.relaySeal && boss.shieldUntil>t,'换相清除额外标记');

  boardBoss(29,'双生');
  until('吊机入场后原地等待',()=>t>=1.1);
  check(!boss.fireLock,'站定不发箭不会被锁定');
  function castAndRecall(){
    input(' ',true);
    for(let step=0;step<24;step++)tick(simulationStep);
    input(' ',false);
    until('哨箭回手',arrowsHome);
  }
  castAndRecall();castAndRecall();
  check(boss.fireLock.shots===2 && !boss.fireLock.at,'双生两次出手只计两次');
  checkpoint();
  const launchPoint=pilotPoint();
  input(' ',true);
  const impact=boss.fireLock.at;
  check(Math.abs(impact-t-1)<1e-8,'第三次出手给足一秒预警');
  input(' ',false);
  until('预警进行中',()=>t>=impact-.65,()=>steer(8.5,9));
  const savedLock=checkpoint();
  check(boss.fireLock.at===impact && !dist(boss.fireLock,launchPoint) && dist(p,launchPoint)>.3,'小幅走动与续档不移动锁定圈或重置计时');
  const invalidLock=JSON.parse(savedLock.raw);
  invalidLock.battle.enemies.find(e=>e.boss).fireLock.at+=5;
  check(!validVoyage(invalidLock),'拒绝异常锁定时间');
  until('横移出圈',()=>!boss.fireLock,()=>steer(11,9));
  check(t<impact && dist(p,launchPoint)>=fireLockRadius,'离圈立即解除锁定');
  check(m.fireLocks.total===1 && m.fireLocks.escaped===1 && !m.fireLocks.pending,'双生三发只锁一次，读档后出圈只结算一次');
  clearControlInputs();
  until('越过原反击时间',()=>t>=impact+.02);
  check(!m.hurt,'原位置锁定取消后安全');
  castAndRecall();
  until('停火清空累计',()=>!boss.fireLock);
  check(!m.hurt,'单次出手没有反击');

  boardBoss(29);
  until('吊机本体可选',()=>t>=boss.spawn);
  castAndRecall();castAndRecall();castAndRecall();
  const strike=boss.fireLock.at;
  until('反击前一刻',()=>t+simulationStep>=strike);
  check(!m.hurt,'预警结束前不扣血');
  checkpoint();tick(simulationStep);
  check(m.hurt===1 && p.hp===5 && boss.fireLock.at>t,'原地吃到一次反击');
  checkpoint();tick(simulationStep);
  check(m.hurt===1,'反击后读档不重复扣血');
  loseEnemyHealth(boss,100,'mechanism');
  check(!boss.fireLock && boss.shieldUntil>t,'换相清除反击');
  check(m.fireLocks.hit===1 && m.fireLocks.damage===1 && !m.fireLocks.phase && !m.fireLocks.repeats,
    '首次扣血已结算，续档再换相不重记');

  function lockNow(){
    for(let i=0;i<3;i++)updateFireLock(boss,true);
    check(!!m.fireLocks.pending,'第三发产生待结算锁定');
  }
  boardBoss(29);t=boss.spawn;
  lockNow();boss.breach=t+1;rewardBossMove(boss,'破绽');
  t+=1;lockNow();loseEnemyHealth(boss,100,'mechanism');
  check(m.fireLocks.total===2 && m.fireLocks.breach===1 && m.fireLocks.phase===1,'未反击前破绽和换相各计一次');
  t=boss.shieldUntil;lockNow();
  t=boss.fireLock.at;inv=t+.4;updateFireLock(boss,true);
  check(m.fireLocks.blocked===1 && !m.fireLocks.damage,'无敌抵消也结算首次结果');
  t=boss.fireLock.at;updateFireLock(boss,true);
  check(m.fireLocks.total===3 && m.fireLocks.repeats===1 && m.fireLocks.repeatHits===1 && m.fireLocks.damage===1,
    '持续反击只加后续次数和实际扣血');
  p.x+=2;updateFireLock(boss);lockNow();
  p.hp=0;finish();
  check(m.fireLocks.ended===1 && !m.fireLocks.escaped && validLockCounts(m.fireLocks,m.hurt),'其他原因结束战斗时未到时的预警单列');
  if(trialMode==='random'){
    const sample=sampleValue('run.'+voyageId).doors.at(-1);
    check(sample.battle.bossMechanic.locks.total===4 && sample.battle.bossMechanic.locks.ended===1,
      '试玩 JSON 保留定点反击各类结果');
  }
  boardBoss(27,'标准',[0]);t=boss.spawn;
  rewardHistory.refit='fork';m.refitBonus={hits:0,damage:0,first:null};
  boss.breach=t+1;boss.rig.cellReady=true;boss.hp=boss.maxHp/2+2.25;
  loseEnemyHealth(boss,3,'hit',a,1);
  check(boss.phase===2 && m.refitBonus.damage===.25 && !a.hullStress && (!m.impact || m.impact.total===2.25),
    '预估不消耗露核，换相截断后只剩四分之一点加伤');
  boardBoss(29,'标准',[0]);t=boss.spawn;
  rewardHistory.refit='fork';m.refitBonus={hits:0,damage:0,first:null};
  a.hops=2;loseEnemyHealth(boss,3,'hit',a,1);
  check(a.hullStress===3 && m.refitBonus.damage===.31 && boss.hp===boss.maxHp-.93,'装甲只积压一次，按穿甲后的实扣差计加伤');
  lockNow();
  const badLock=JSON.parse(checkpoint().raw);badLock.battle.metrics.fireLocks.hit++;
  check(!validVoyage(badLock),'拒绝重复结算的锁定');
  boardBoss(29,'标准',[19]);t=boss.spawn;
  lockNow();t=boss.fireLock.at;p.hp=1;updateFireLock(boss);
  check(m.fireLocks.hit===1 && m.fireLocks.damage===1 && m.fatalHit.endsWith('定点反击'),'致命反击不计超出剩余体力的伤害');

  // Follow the hull at 60 Hz, recall at the first hit and recast up to six times a second.
  for(const room of [27,29,30,31,32,34]){
    boardBoss(room,'标准',room===27?outer:room<=30?dock:mixedTimingBuild);
    let last=-Infinity,casts=0,closest=Infinity;
    for(let step=0;phase==='play' && step<240*15;step++){
      if(step%4===0){
        steer(boss.x,boss.y);
        if(arrowsHome() && t-last>=1/6-1e-9){
          input(' ',true);
          if(!arrowsHome()){last=t;casts++;}
        }
        if(volleyState()==='wait' || (volleyState()==='out' && a.hops>=1))input(' ',false);
      }
      tick(simulationStep);
      if(t>=boss.spawn+.5 && !(boss.shieldUntil>t))closest=Math.min(closest,dist(p,boss));
    }
    check(Math.abs(closest-rotationHullRadius)<1e-8,names[room]+'贴身连发无法穿入机身');
    check(casts>=10 && p.hp<=0 && boss.hp>0 && m.hurt===6,names[room]+'持续顶住本体连发会先耗尽体力');
  }

  boardBoss(29,'标准',[],undefined,14);
  p.x=boss.x;p.y=boss.y;
  until('旧吊机与玩家重叠',()=>t>1.4);
  checkpoint();tick(simulationStep);
  check(bossRulesVersion===14 && dist(p,boss)===0 && !m.hurt,'旧航次读档保持原接触规则');
  boardBoss(29);
  p.x=boss.x;p.y=boss.y;
  until('吊机入场缓冲',()=>t>boss.spawn+.45);
  check(!m.hurt && dist(p,boss)===0,'入场缓冲内不碰撞');
  until('吊机机身开始碰撞',()=>t>=boss.spawn+.5);
  check(m.hurt===1 && voyageStats.hurt===1 && p.hp===5 && !sectorClean &&
    Math.abs(dist(p,boss)-rotationHullRadius)<1e-8,'完全重合时沿确定方向分离并结算一次受击');
  const protectedUntil=inv;
  checkpoint();
  until('碰撞保护即将结束',()=>t>=protectedUntil-.02,()=>steer(boss.x,boss.y));
  check(inv===protectedUntil && m.hurt===1 && dist(p,boss)>=rotationHullRadius-1e-8,'续档保留无敌时间且无法继续挤入');
  until('持续碰撞再次扣血',()=>t>=protectedUntil);
  check(m.hurt===2 && p.hp===4,'机身碰撞沿用受击间隔');
  loseEnemyHealth(boss,100,'mechanism');
  until('换相保护内可穿过机身',()=>t>=boss.shieldUntil-.1,()=>steer(boss.x,boss.y));
  check(dist(p,boss)<.1 && m.hurt===2,'换相护盾内无机身伤害');
  clearControlInputs();p.y=boss.y+rotationHullRadius+.02;
  until('换相后站在圈外',()=>t>boss.shieldUntil+.1);
  check(m.hurt===2,'圈外安全');
  p.hp=1;
  until('贴身撞击致命',()=>phase==='end',()=>steer(boss.x,boss.y));
  check(m.fatalHit==='落锤吊机 · 机身碰撞' && m.dodgeTip.includes('红圈'),'复盘标明碰撞来源和躲避方法');

  // Keep the authored (rule 13) replays above. These scenarios drive the
  // new attack patterns using ordinary movement and press/release controls.
  const playCounter=()=>{
    const plan=bossTrialInput();followBossTrial(plan);
    if(arrowsHome() && plan.fire!==false)input(' ',true);
    if(plan.release || (!plan.hold && (volleyState()==='wait' || a.hops>=4)))input(' ',false);
  };
  boardBoss(27,'标准',[18]);
  until('远钳先锁',()=>t-boss.rig.start>1,playCounter);
  const first={...boss.rig.first};checkpoint();
  until('第二钳另锁',()=>t-boss.rig.start>1.65,playCounter);
  check(!dist(first,boss.rig.first) && dist(first,boss.rig.second)>1,'远钳固定，近钳追踪');
  until('实飞单箭卸双轴',()=>boss.rig.unlatched,playCounter);
  check(m.bossMoves===1 && a.clawMask===3 && !m.back && Math.abs(boss.breach-t-3)<1e-6,'长线只卸钳，给足三秒');
  checkpoint();loseEnemyHealth(boss,80,'mechanism');
  check(boss.phase===2 && boss.breach>=boss.shieldUntil+3-1e-6,'换相不吞掉卸钳奖励');
  checkpoint();
  boardBoss(27,'双生');
  until('两钳就位',()=>t-boss.rig.start>=1.7);
  check(Math.abs(rigPart('nearClaw').x-rigPart('farClaw').x)>2,'原地引钳时两轴错开');
  bossReturnContact(rigPart('farClaw'),a);bossReturnContact(rigPart('nearClaw'),twinArrow);
  check(!boss.rig.unlatched && boss.rig.stopped===3 && !m.bossMoves,'双生各拆一根不可拼成一次双穿');
  boardBoss(27,'标准',[],undefined,15);
  until('合钳盯住出生点',()=>t-boss.rig.start>=3.1);
  check(m.hurt===1,'两个重叠钳口同轮只扣一次');

  boardBoss(27);
  const age=()=>t-boss.rig.start;
  until('第一钳即将落地',()=>age()>=1.44);
  check(!m.hurt,'跟踪和下落期间不扣血');
  const pendingClaw=JSON.parse(checkpoint().raw);
  delete pendingClaw.battle.enemies.find(e=>e.boss).rig.first;
  check(!validVoyage(pendingClaw),'锁定后不可丢失落点');
  until('第一钳落地',()=>age()>=1.45);
  check(m.hurt===1 && p.hp===5,'第一钳只在落地时命中');
  checkpoint();
  until('第二钳即将落地',()=>age()>=2.54);
  check(m.hurt===1,'续档后留在第一钳下不会重复受伤');
  checkpoint();
  until('第二钳落地',()=>age()>=2.55);
  check(m.hurt===2 && p.hp===4,'留在同一落点会再吃第二钳');
  until('两钳收回',()=>age()>=3.85);
  check(m.hurt===2,'收钳没有持续伤害');
  boardBoss(27);
  until('第一钳开始跟随',()=>age()>=.4);
  const initial={...boss.rig.first};
  until('向右引第一钳',()=>age()>=clawFirst,()=>steer(12,9));
  const right={...boss.rig.first};
  check(dist(initial,right)>1 && dist(right,p)<.04,'第一钳跟随玩家到锁定时刻');
  until('向左引第二钳',()=>age()>=clawSecond,()=>steer(4,9));
  const left={...boss.rig.second};
  check(!dist(right,boss.rig.first) && dist(left,right)>3 && dist(left,p)<.04,'第二钳独立追踪，第一钳落在原地');
  until('站在两落点中间',()=>age()>=2.75,()=>steer((left.x+right.x)/2,9));
  check(!m.hurt && !dist(left,boss.rig.second),'落点之间没有横扫伤害');
  until('落地后走回原位',()=>age()>=3.5,()=>steer(left.x,left.y));
  check(!m.hurt && dist(p,left)<.1,'落地后走回钳口安全');
  boardBoss(27);
  until('单穿远轴',()=>age()>=1);
  bossReturnContact(rigPart('farClaw'),a);checkpoint();
  until('停住第一钳',()=>age()>=2);
  check(!m.hurt && boss.rig.stopped===1,'回程停钳取消对应的落地伤害');
  p.hp=1;
  until('第二钳仍可命中',()=>phase==='end');
  check(m.fatalHit==='双钳门卫 · 落钳' && m.dodgeTip.includes('移出落点'),'复盘明确落钳的躲避方式');

  boardBoss(28,'标准',[],undefined,15);
  until('旧版哨车入场',()=>!boss.rig.transit);
  const oldLaunch=age();
  checkpoint();
  check(Math.abs(oldLaunch-1.62)<=simulationStep && bossRulesVersion===15,'旧版预警保持 1.62 秒');
  boardBoss(28);
  until('屏外首次锁定',()=>t-boss.rig.start>=ramLockTime);
  check(boss.rig.transit && !firstTarget() && !live().includes(boss),'屏外不索敌');
  const entry=checkpoint(),edge=boss.rig.edge;
  const bad=JSON.parse(entry.raw);bad.battle.enemies.find(e=>e.boss).rig.exit.x=100;
  check(!validVoyage(bad),'不接受越界终点');
  const lane={...boss.rig.aim};
  until('额外一秒预警内横移',()=>age()>=2.5,()=>steer(8,5));
  check(boss.rig.transit && !firstTarget() && !dist(lane,boss.rig.aim) && dist(lane,p)>2,'额外预警不再改线，不开放屏外目标');
  checkpoint();
  input(' ',true);
  until('屏内才发出预按的箭',()=>!arrowsHome(),()=>steer(8,5));
  check(!boss.rig.transit && Math.abs(age()-oldLaunch-1)<=simulationStep+1e-8,'预警延长一秒，入场后箭可追击');
  input(' ',false);
  until('未撞墩则从另一边离场',()=>boss.rig.round===1,()=>steer(8,5));
  check(!m.hurt && !m.bossMoves && boss.rig.edge!==edge && boss.rig.transit,'躲避后换边');
  checkpoint();

  // Sidestep two tiles, react 300 ms after entry, recall on the first hit.
  for(const arrow of Object.keys(arrowTypes)){
    boardBoss(28,arrow);
    for(const vertical of [false,true]){
      const s=boss.rig;
      let entered=null,step=0,hits=0,remaining=boss.hp;
      until('无墩横纵穿场',()=>boss.rig!==s,()=>{
        if(!s.transit)entered??=t;
        if(boss.hp<remaining){hits++;remaining=boss.hp;}
        if(step++%4)return;
        const dodge=age()>=ramLockTime;
        steer(vertical && dodge?10:8,!vertical && dodge?7:5);
        if(entered!==null && t-entered>=.3 && arrowsHome()){
          const preview=arrow==='静默' && silentAim(boss);
          input(' ',true);
          if(preview)check(a.heading===Math.atan2(preview.y-p.y,preview.x-p.x),'静默箭预判线与发箭方向一致');
        }
        if(volleyState()==='wait' || a.hops>=1)input(' ',false);
      });
      check(s.buffer===null && !m.hurt && !m.bossMoves && hits>=2,arrow+'箭可在哨车不撞墩时多次命中 '+s.edge);
      check(Math.abs(t-entered-(vertical?10:16)/4.5)<=simulationStep+1e-8,'普通冲锋每秒 4.5 格');
    }
  }
  boardBoss(28);
  until('哨车进入场内可受伤',()=>!boss.rig.transit);
  loseEnemyHealth(boss,boss.maxHp);
  until('未撞墩后换向连冲',()=>boss.rig.followUp && !boss.rig.transit,()=>steer(age()<ramLockTime?8:10,5.45));
  const car={x:boss.x,y:boss.y};
  tick(simulationStep);
  check(Math.abs(dist(car,boss)/simulationStep-5.5)<1e-8 && Math.abs(age()-2.62)<2*simulationStep,'连冲同样延长预警，每秒 5.5 格');

  boardBoss(29);
  until('锁死圆影',()=>t-boss.rig.start>craneLock);
  const landing={...boss.rig.aim};checkpoint();
  until('未切扣砸向原站位',()=>boss.rig.landed,()=>steer(3,8));
  check(!dist(landing,boss.rig.drop) && !boss.rig.drop.cut && !boss.rig.suppressed,'走位后落点不再追踪');
  boardBoss(29,'标准',[18]);
  until('提前切断吊扣',()=>boss.rig.drop?.cut,playCounter,16);
  const life=boss.hp;checkpoint();
  until('延迟落锤砸座',()=>boss.rig.landed);
  check(boss.rig.suppressed && life-boss.hp===6 && m.bossMoves===1,'配重扣六血并取消扇射');
  until('砸座后回手',arrowsHome);
  castAndRecall();castAndRecall();castAndRecall();
  check(boss.rig.suppressed && !boss.fireLock,'砸中支座后的追击不触发反击');

  boardBoss(30);
  const bait=()=>steer(rigX(t-boss.rig.start<tugLock?11:3),8.55);
  until('带缆蜂进入炮线',()=>boss.rig.shell,bait);checkpoint();
  until('重弹误击蜂巢',()=>boss.rig.backfire,bait);
  check(rigPart('gun').hp===6 && rigPart('hive').hp<=0 && boss.breach>t && m.bossMoves===1,'保留炮台炸蜂巢');
  checkpoint();

  boardBoss(34);
  until('号角触碰后可读档',()=>a.hornBeat!==undefined,playCounter);
  checkpoint();until('看灯回送',()=>boss.rig.answered,playCounter);
  check(m.bossMoves===1 && boss.breach>t,'回送取消音浪');
  loseEnemyHealth(boss,100,'mechanism');
  const short=conductorScore(boss,0);
  until('下一轮长拍',()=>boss.rig.round===1,playCounter);
  check(conductorScore(boss,0).open>short.open && conductorScore(boss,0).horn!==short.horn,'交替领拍与长短拍');
  loseEnemyHealth(boss,100,'mechanism');
  until('末相第一拍',()=>boss.rig.answered,playCounter);
  const moves=m.bossMoves;checkpoint();
  until('返场再接一拍',()=>boss.rig.encore,playCounter);
  check(m.bossMoves===moves && boss.breach>=t+1-simulationStep-1e-8,'返场只延长破绽不重复扣血');
  check(m.tactics.answers===moves && m.tactics.windows>=moves,'返场不额外累计有效回送次数');
  checkpoint();

  const lureRam=()=>{
    if(bossRulesVersion>=14)return followBossTrial(bossTrialInput());
    const buffer=fixedPoint(3,8.35),origin=boss.rig.origin;
    if(t-boss.rig.start<ramLockTime)steer(origin.x+.55*(buffer.x-origin.x),origin.y+.55*(buffer.y-origin.y));
    else steer(rigX(8.1),8.35);
  };
  boardBoss(28,'标准',[],3975435671,11);
  until('旧规则诱撞只开放破绽',()=>m.bossMoves===1,lureRam);
  check(boss.hp===boss.maxHp && boss.breach>t,'旧存档不改变撞击收益');
  boardBoss(28,'标准',[],3975435671);
  boss.hp=boss.maxHp/2+2;
  until('撞击伤害直接触发换相',()=>boss.phase===2,lureRam);
  check(boss.hp===boss.maxHp/2 && m.bossMoves===1 && boss.breach>=boss.shieldUntil+2-1e-8,'半血门槛不溢出且保留破绽');
  checkpoint();
  until('撞墩眩晕期间',()=>t>boss.shieldUntil+.1);
  check(!solidRotationHull(boss) && boss.rig.stall>t,'哨车眩晕时没有附加机身碰撞');
  boardBoss(28,'标准',[],3975435671);
  until('哨车锁定第一条线路',()=>t-boss.rig.start>=ramLockTime,lureRam);
  checkpoint();
  until('锁线后冲入场内',()=>!boss.rig.transit,lureRam);
  loseEnemyHealth(boss,boss.maxHp);
  check(boss.phase===1 && boss.hp===boss.maxHp/2,'已锁线的首冲打到半血仍可完成');
  const pendingRam=checkpoint();
  const early=JSON.parse(pendingRam.raw);early.battle.enemies.find(e=>e.boss).rig.start=early.time;
  check(!validVoyage(early),'锁线前不可保存待换相状态');
  until('减速后仍在冲向远端条纹墩',()=>age()>=ramLaunchTime()+2,lureRam);
  check(boss.phase===1 && !boss.rig.stall && !boss.rig.transit,'慢速冲锋完成前暂缓换相');
  checkpoint();
  until('撞墩后换相',()=>boss.phase===2,lureRam);
  check(m.bossMoves===1 && boss.breach>=boss.shieldUntil+2-1e-8,'续档后撞墩计数一次并保留两秒破绽');
  checkpoint();
  // Build an actual pre-versioned save. Removing only the rules field from
  // a modern random trial would leave incompatible impact metrics behind.
  boardBoss(28,'标准',[],3975435671,0);
  until('旧航次场内锁线',()=>t-boss.rig.start>=ramLockTime,lureRam);
  const legacyRam=JSON.parse(checkpoint().raw);
  check(!Object.hasOwn(legacyRam,'bossRulesVersion'),'旧航次不写入规则号');
  localStorage.setItem(voyageKey,JSON.stringify(legacyRam));check(restoreVoyage(readVoyage()),'旧版轮换航次可读');
  loseEnemyHealth(boss,boss.maxHp);
  check(boss.phase===2 && !m.bossMoves,'旧航次仍于半血立即换相');

  boardBoss(30);
  until('左炮可单独拆掉',()=>rigPart('gun').hp<=0,()=>{
    const gun=rigPart('gun');steer(gun.x,gun.y+1.05);
    if(t>.9 && dist(p,gun)<1.35 && arrowsHome())input(' ',true);
    if(a.state==='wait' || a.hops>=1)input(' ',false);
  });
  check(boss.hp===boss.maxHp && rigPart('hive').hp===6,'拆炮只扣该舷耐久');
  loseEnemyHealth(boss,64);
  check(rigPart('gun').hp===6 && rigPart('hive').hp===6,'换相两舷抢修');
  until('靠拢时两舷可接三格箭',()=>t>boss.rig.start && dist(rigPart('gun'),rigPart('hive'))<3);
  until('分开后跨舷箭路中断',()=>dist(rigPart('gun'),rigPart('hive'))>6);

  // The old guide lit in all four positions. Only two returns reach the moving lens and core in time.
  for(const [arrow,x,castAt,releaseAt,expected] of [
    ['标准',8.8,3.15,3.7,true],['标准',8.8,4,4.62,false],
    ['静默',8.5,2.6,3.7,false],['静默',9.3,2.6,3.7,true]
  ]){
    boardBoss(32,arrow,arrow==='标准'?[0]:[],3975435671);
    let poll=0,cast=false;
    for(let step=0;step<240*8;step++){
      if(step*simulationStep+1e-9>=poll){
        poll+=.035;const age=t-boss.rig.start;
        steer(rigX(x),8.25);
        if(!cast && age>=castAt){input(' ',true);cast=true;}
        if(age>=releaseAt)break;
      }
      tick(simulationStep);
    }
    for(const key of ['a','d','w','s'])input(key,false);
    check([rigPart('lens'),boss].every(e=>mirrorGuideHits(e,[a,p],recallRadius(),a)),'两目标此刻均在直线上');
    check(tideRecallAligned(a,recallRadius())===expected,arrow+'箭预测 '+releaseAt+' 秒松手');
    draw();draw();input(' ',false);checkpoint();
    until('该箭实际返回手中',arrowsHome);
    check(!!boss.rig.reversed===expected && (m.bossMoves??0)===Number(expected),'实飞、过镜与退潮一致');
    if(trialMode==='random'){
      const count=Number(expected),windows=m.recallWindows,metrics=windows.tide;
      check(metrics.offered===count && metrics.taken===count && metrics.hit===count,'重绘与回程中读档均不重记金线');
      if(arrow==='静默')check(m.passive===1 && m.active===0,'悬停后反潮保留原主动率口径');
      storeTrialRun();
      const sample=()=>sampleValue('run.'+voyageId).doors.at(-1);
      check(sample().recallWindows.tide.hit===count,'进行中的 JSON 含反潮结果');
      p.hp=0;tick(simulationStep);
      check(sample().battle.bossMechanic.count===count && sample().recallWindows.tide.hit===count,'结算后的 JSON 同时保留机制总数与金线结果');
    }
  }
  if(trialMode==='random'){
    boardBoss(32,'静默',[],3975435671);
    until('金线出现',()=>tideRecallAligned(a,recallRadius()),()=>{
      steer(rigX(8.8),8.25);
      if(t-boss.rig.start>.22 && arrowsHome())input(' ',true);
    });
    until('最后一帧金线结束',()=>!tideRecallAligned(a,recallRadius()),draw);
    input(' ',false);until('最后一帧松手后箭回手',arrowsHome);
    check(m.recallWindows.tide.taken===1 && m.recallWindows.tide.hit===0,'两帧之间按已显示的提示松手，采用和实际反潮分别计数');
    boardBoss(32,'双生',[],3975435671);
    until('两箭出手',()=>!arrowsHome(),()=>input(' ',true));
    recordTideCue(a,'offered');recordTideCue(twinArrow,'offered');
    recordTideCue(a,'taken');recordTideCue(twinArrow,'hit');
    check(m.recallWindows.tide.hit===0,'另一支未按提示松手的箭单独反潮不计成功');
    recordTideCue(twinArrow,'taken');recordTideCue(twinArrow,'hit');recordTideCue(a,'hit');
    check(Object.values(m.recallWindows.tide).every(count=>count===1),'两支箭各阶段按同一次出箭计数');
  }

  boardBoss(32,'静默');
  until('静默箭先穿镜再过球心可以反潮',()=>boss.rig.reversed,()=>{
    steer(rigX(8.8),8.25);
    if(t-boss.rig.start>.22 && arrowsHome())input(' ',true);
    const lens=rigPart('lens');
    if(['out','wait'].includes(a.state) && tideFlow(boss) && dist(a,lens)<dist(a,boss) &&
      [lens,boss].every(e=>mirrorGuideHits(e,[a,p],recallRadius(),a)))input(' ',false);
  });
  check(m.back>0 && shots.length>0 && shots.every(shot=>shot.speed===7 && shot.reflected),'静默箭回扫球心并卷回慢弹');
  const reversed=checkpoint();
  const badHull=JSON.parse(reversed.raw);
  check(badHull.battle.arrow.hullStress>0 && a.hullStress===badHull.battle.arrow.hullStress,'反潮续档保留当前这发箭的穿甲进度');
  badHull.battle.arrow.hullStress=hullArmor[tideBoss].strength+1;
  check(!validVoyage(badHull),'拒绝超出该首领装甲强度的进度');
  // Add just the reflected shots to a real version 1 save. Newer trial
  // metrics and arrow fields would independently invalidate an old save.
  boardBoss(32,'静默',[],undefined,1);
  until('规则一星仪入场',()=>t>1);
  const oldRules=JSON.parse(checkpoint().raw);
  oldRules.battle.shots=JSON.parse(reversed.raw).battle.shots;
  for(const shot of oldRules.battle.shots)delete shot.graze;
  check(!validVoyage(oldRules),'旧规则不能意外载入反潮回送弹');
  for(const shot of oldRules.battle.shots)delete shot.reflected;
  check(validVoyage(oldRules),'上一版星仪存档仍然可读');
  oldRules.battle.metrics.lineHits=2;
  check(!validVoyage(oldRules),'旧版不能夹带规则九的贯穿计数');
  boardBoss(32,'静默',[],undefined,7);
  until('规则七星仪入场',()=>t>1);
  checkpoint();

  for(const rules of [18,19]){
    boardBoss(33,'标准',[],undefined,rules);
    until('破甲对照入场',()=>t>.9);
    check(hullWearStart(boss)===(rules===19?58:68),'列车仅在新版长战中提前磨损');
    const strikes=(breach,arrow='标准')=>{
      voyageArrow=arrow;
      boss.breach=breach?t+2:0;
      delete a.hullStress;delete a.hullHitAt;
      damageThroughHull(boss,6,'boost',a);
      const preview=damageThroughHull(boss,5,'split',a,true);
      check(a.hullStress===6,'追加伤害预览不产生破甲');
      const split=damageThroughHull(boss,5,'split',a);
      check(preview===split,'追加伤害预览与实扣一致');
      const stress=a.hullStress;
      a.hullStress=25;
      const proc=roundDamage(damageThroughHull(boss,5,'split',a,true));
      check(roundDamage(damageThroughHull(boss,5,'return',a,true))===13,'回程仍享受完整穿甲');
      return [stress,proc].join();
    };
    check(strikes(false)===(rules===19?'11,5':'25,13'),'只有新航次限制非破绽期追加伤害');
    check(strikes(true)==='25,13' && strikes(false,'静默')==='25,13','反制窗口与静默直射保留原穿甲');
    boardBoss(33,'标准',[],undefined,rules);
    until('首轮射击时间对照',()=>t-boss.rig.start>2.9);
    check(shots.length===(rules===19?3:0),'规则 19 提前列车首轮扇射');
    check(trainVolleyAt({round:1})===5.1 && trainVolleyAt({round:0,divert:'engine'})===5.1,'后续循环和截停机车不提前射击');
  }
  boardBoss(33);
  until('机车入场',()=>t>.9);
  loseEnemyHealth(boss,100);
  until('第二辆供电车停进支线',()=>boss.rig.divert==='wagon' && t-boss.rig.start>4.5,()=>{
    const late=t-boss.rig.start>=2.4;
    steer(late?railPlate.x:rigX(5.7),late?railPlate.y:7.6);
  });
  check(rigPart('wagon').y>5.5 && boss.y===4 && m.bossMoves===1,'只分流一辆车');
  loseEnemyHealth(boss,100);
  until('并线时召回扫过接头',()=>boss.rig.powerCut!==undefined,()=>{
    const u=t-boss.rig.start;
    steer(rigX(11.8),7.45);
    if(u>=4.65 && arrowsHome())input(' ',true);
    if(u>=5.5 && rigPart('coupler').hp && ['out','wait'].includes(a.state) && mirrorGuideHits(rigPart('coupler'),[a,p],recallRadius(),a))input(' ',false);
  });
  const cut=t,engineX=boss.x,wagonX=rigPart('wagon').x;
  checkpoint();until('断电停车一秒',()=>t>cut+1);
  check(Math.abs(boss.x-engineX)<1e-6 && Math.abs(rigPart('wagon').x-wagonX)<1e-6,'断电后两车原地停留');
  check(!solidRotationHull(boss),'断电列车没有附加机身碰撞');
  until('两秒后恢复运行',()=>t>cut+2.45 && Math.abs(boss.x-engineX)>.25);

  check(m.tactics.wagons===1 && m.tactics.couplers===1 && !m.tactics.engines,'供电车和接头不计入机车奖励');
  for(const rules of [21,22]){
    boardBoss(34,'标准',[],undefined,rules);
    for(let i=1;i<=5;i++){
      if(i>1)newBossCycle(boss,t+2);
      const s=boss.rig,prior=boss.hp;
      t=s.start+conductorScore(boss,0).open+.1;
      const stamp={hornBeat:s.start};
      answerPhrase(boss,[stamp]);answerPhrase(boss,[stamp]);
      check(prior-boss.hp===(rules===22 && i>=5?10:5),'每轮首次回送奖励 '+rules+' / '+i);
      if(i===4)checkpoint();
    }
    if(rules===22)check(m.tactics.answers===5 && m.tactics.windows===5 && m.tactics.breach===30,'有效回送与实际破绽伤害跨档累计');
    boardBoss(33,'标准',[],undefined,rules);
    for(let i=1;i<=4;i++){
      if(i>1)newBossCycle(boss,t+2);
      const s=boss.rig,prior=boss.hp;
      s.onPlate=false;Object.assign(p,railPlate);t=s.start+1;
      stepSwitchTrain(boss,s,1,simulationStep);t=s.start+2.05;stepSwitchTrain(boss,s,2.05,simulationStep);
      check(prior-boss.hp===(rules===22 && i>=4?5:0),'截停机车奖励 '+rules+' / '+i);
      if(i===3)checkpoint();
    }
    if(rules===22)check(m.tactics.engines===4 && m.tactics.windows===4 && m.tactics.breach===5,'第四次机车追加直伤');
  }
  for(const rules of [22,23]){
    boardBoss(32,'标准',[],2696513289,rules);
    t=1;a.hullStress=20;
    const hit=kind=>damageThroughHull(boss,4,kind,a,true);
    check(hit('hit')===(rules===23?12:26) && hit('split')===4,'星仪闭甲主箭与追加伤害分开结算 '+rules);
    boss.breach=t+1.6;
    check(hit('hit')===26 && hit('split')===26,'反潮期间允许完整爆发 '+rules);
    t=boss.breach;
    check(hit('boost')===(rules===23?12:26),'破绽结束当帧恢复装甲 '+rules);
    boardBoss(29,'标准',[],2696513289,rules);
    t=1;a.hullHitAt=t-.1;
    damageThroughHull(boss,4,'split',a);
    check(a.hullStress===(rules===23?4:16),'未压制吊机的快速副箭积累 '+rules);
    a.hullStress=28;
    check(hit('split')===(rules===23?4:8.8) && hit('return')===8.8,'吊机仅限制副箭穿甲 '+rules);
    boss.rig.suppressed=true;a.hullStress=0;
    damageThroughHull(boss,4,'split',a);
    check(a.hullStress===16,'砸中支座后副箭积累恢复');
    a.hullStress=28;
    check(hit('split')===8.8,'砸中支座后副箭倍率恢复');
  }
  newRun(0,undefined,0,false);
  const old=readVoyage();
  check(!Object.hasOwn(old.data,'bossRoster') && !Object.hasOwn(old.data,'bossRulesVersion'),'原始航次无名单和轮换规则号');
  check(restoreVoyage(old) && sectorPlans.every((plan,s)=>voyageChart(s).nodes[voyageChart(s).boss].room===plan.bossRoom),'无名单的旧航次保持四位原首领');
  endVoyage(false);[...instruments.panel.querySelectorAll('button')].find(button=>button.textContent==='相同种子重开').click();
  check(seed===0 && bossRoster===null,'旧规则重试仍用原首领');
  return checks+' 项检查通过 · 四区十二位候选、旧航次五种箭型四十场实战、新版机关与续档';
}

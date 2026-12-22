// Follow the same reachable loop on both versions. It leaves enough room to dodge guards and board the carrier.
const perimeterStops=[[13.4,8.65],[13.4,5.35],[2.6,5.35],[2.6,8.65]];
function flyPerimeterTrial(){
  let next=0;
  for(let step=0;phase==='play' && step*simulationStep<100;step++){
    const [side,y]=perimeterStops[next],x=rigX(side);
    input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
    if(Math.hypot(p.x-x,p.y-y)<.13)next=(next+1)%perimeterStops.length;
    if(arrowsHome())input(' ',true);
    if(volleyState()==='wait' || (volleyState()==='out' && (a.hops??0)>=4))input(' ',false);
    tick(simulationStep);
  }
}

// Aim using the visible marks, then leave the warning strip. Used for the
// rule-14 low-cadence and rush replays, without moving any actors directly.
function bossTrialInput(){
  const s=boss.rig,u=t-s.start;
  if(boss.type===ramBoss){
    if(s.stall)return {x:8,y:5};
    const vertical=s.edge%2===1,dir=s.edge>=2?-1:1;
    const i=s.cooling===null?(s.edge<2?1:0):1-s.cooling;
    const [bx,by]=crossingBuffers[i],slope=boss.phase===2?(s.round%4<2?.30:-.30):0;
    if(u<ramLockTime){
      const offset=1.75*dir;
      return vertical?fixedPoint(bx-slope*offset,by-offset):fixedPoint(bx-offset,by-slope*offset);
    }
    const offset=vertical?(s.aim.x<8?3:-3):(s.aim.y<5?3:-3);
    return vertical?{x:s.aim.x+offset,y:s.aim.y}:{x:s.aim.x,y:s.aim.y+offset};
  }
  if(boss.type===crabBoss){
    const side=clawSide(boss,s);
    const x=8+side*(u<clawFirst?-1:u<clawSecond?1:2.1);
    return {x,y:8.9,hold:u>=1.25 && u<2.57 && !s.stopped && !s.unlatched,fire:u>=1.14 || !!s.unlatched || voyageArrow==='重鸣',release:u>=clawSecond && !s.stopped &&
      [a,twinArrow].some(f=>f && clawsAligned(f,recallRadius()))};
  }
  if(boss.type===craneBoss){
    const seat=craneSeat(boss,s);
    const cut=!s.drop && u>=1.25 && u<craneRelease && Math.abs(rigPart('hook').x-seat)<.93;
    const release=cut && [a,twinArrow].some(f=>f && ['out','wait'].includes(f.state) &&
      dist(f,rigPart('hook'))>recallRadius() && mirrorGuideHits(rigPart('hook'),[f,p],recallRadius(),f));
    const leave=u>=craneLock && !s.drop || u>=4.65 && u<5.8;
    return {x:leave?seat+(seat>8?-3:3):seat,y:8.35,hold:cut && u<craneLock,release};
  }
  if(boss.type===tugBoss){
    return {x:rigX(u<tugLock || u>4.4 && u<5.1?5:11),y:8.4};
  }
  if(boss.type===conductorBoss){
    const beat=conductorScore(boss,u),horn=rigPart(beat.horn);
    const marked=[a,twinArrow].some(f=>f && f.hornBeat===s.start+beat.offset && ['wait','out'].includes(f.state));
    return {x:beat.age<1.1?horn.x:16-horn.x,y:8.3,hold:marked && beat.age<beat.open,release:marked && beat.age>=beat.open};
  }
}
function followBossTrial(plan){
  input('a',p.x>plan.x+.05);input('d',p.x<plan.x-.05);input('w',p.y>plan.y+.05);input('s',p.y<plan.y-.05);
}
function flyInteractiveTrial(){
  for(let step=0;step<240*110 && phase==='play';step++){
    const plan=bossTrialInput();followBossTrial(plan);
    if(arrowsHome() && plan.fire!==false)input(' ',true);
    if(plan.release || (!plan.hold && (volleyState()==='wait' || a.hops>=4)))input(' ',false);
    tick(simulationStep);
  }
}

// A completed voyage loadout, including repeated upgrades. Vary movement,
// hover and recast timing independently. Each ruleset gets the same 27 inputs.
function trainBuildPacing(rules){
  const build=timingCards('标频、返刃、跃频、远渡、旁注、超频、穿甲尖、宽轨、永鸣、扩幅、刻痕、雪崩、终刻、并印、穿甲尖、穿甲尖、择新、余震、连锁回响、群星归线、加速箭、跃标、余锋、加速箭、蓄鸣、加速箭');
  const times=[];
  let fired=0;
  for(const waits of [[.05,.45,.45],[.5,.1],[.6,.5,.15,.1]]){
    for(const offset of [0,240,480])for(const recast of [.08,.27,.5]){
      boardTimingTrial(3690823002,null,build,rules,finaleSector,'标准','fork');
      if(boss.type!==trainBoss)throw Error('终局实装对照的列车种子失配');
      setHealth(5);
      let home,park,casts=0,volleySeen=false;
      for(let step=0;step<240*90 && phase==='play';step++){
        const stride=(step+offset)%720;
        if(stride===180 || stride===540){
          input('a',stride===180);input('d',stride===540);
        }
        const ready=arrowsHome();
        if(ready){
          home??=t;
          if(!casts || t-home>=recast)input(' ',true);
        }else home=undefined;
        if(volleyState()==='wait'){
          park??=t;
          if(t-park>=waits[(casts-1)%waits.length])input(' ',false);
        }else park=undefined;
        tick(simulationStep);
        if(ready && !arrowsHome())casts++;
        if(shots.length)volleySeen=true;
      }
      if(phase!=='end' || p.hp<=0 || boss.hp>0)throw Error('实装列车对照未击破 · '+[rules,offset,recast,waits]);
      if(volleySeen)fired++;
      times.push(t);
    }
  }
  times.sort((a,b)=>a-b);
  return {median:times[13],quick:times.filter(seconds=>seconds<=15).length,fired};
}

// Fixed timing windows in this benchmark describe the original 25-room voyage.
// The 34-room voyage has a separate thirteen-boss regression and duration comparison.
const shortPacingRules=24;
function runBossPacing(){
  const mixed=mixedTimingBuild,report=strongTimingBuild;
  const dock=timingCards('跃频、超频、永鸣、回旋、长链、穿甲尖、加速箭');
  const withoutSplit=build=>build.map(id=>id===moduleEffects.split?3:id);
  const outerBuilds=[[0,12],[0,30],[0,25]];
  const dockBuilds=[timingCards('跃频、标频、择新、扩幅、穿甲尖、加速箭、返刃'),withoutSplit(dock),dock];
  const coreBuilds=[mixed,withoutSplit(report),report];
  const ranges=[[40,50],[45,55],[50,60],[65,80]],builds=[outerBuilds,dockBuilds,coreBuilds,coreBuilds];
  const rows=['静默 0 · 八种子中位数（秒） · 新五场另测主动反制，保留规则 13 固定走位基线',
    '首领 / 常规 / 近成型 / 成型 / 原成型 / 常规目标'];
  const failures=[];
  for(const [area,plan] of sectorPlans.entries()){
    const first=firstRotationRoom+area*2;
    for(const room of [plan.bossRoom,first,first+1]){
      const seeds=[];
      for(let s=0;seeds.length<8;s++)if(drawBossRoster(s)[area]===room)seeds.push(s);
      const times=[];
      const changed=!!interactionHint(room),lateHull=area>=2 && !changed;
      const cases=[[2,builds[area][2]],...builds[area].map(b=>[changed?13:shortPacingRules,b])];
      // Retain the historical speed check on an actual pre-rebalance voyage.
      if(area===0)cases.push([10,outerBuilds[2]]);
      if(lateHull)cases.push([18,coreBuilds[2]]);
      if(room===3 || room===28)cases.push([room===3?10:11,outerBuilds[0]]);
      if(changed)for(const build of builds[area])cases.push([shortPacingRules,build]);
      for(const [rules,build] of cases){
        const samples=[];
        for(const seed of seeds){
          boardTimingTrial(seed,null,build,rules,area);
          if(n!==room)throw Error('首领舱门失配 '+seed);
          if(changed && rules>=14)flyInteractiveTrial();
          else if(boss.type===tideBoss)flyTideTrial('遇线');
          else if(n===regentRoom)flyMirrorBattle();
          else if(n===3 || n===carrierRoom)flyPerimeterTrial();
          else flyDockBattle();
          if(phase!=='end' || p.hp<=0 || boss.hp>0)failures.push(bossTitle(room)+' 种子 '+seed+' 未击破，规则 '+rules+'，模块 '+build.join(','));
          else samples.push(t);
        }
        samples.sort((a,b)=>a-b);
        times.push(samples.length===seeds.length?(samples[3]+samples[4])/2:NaN);
      }
      const [previous,regular,near,strong,legacyStrong,legacyRegular]=changed?times.slice(0,-3):times;
      const [lo,hi]=room===3 || room===28?[30,45]:ranges[area];
      if(!(regular>=lo && regular<=hi))failures.push(bossTitle(room)+' 常规时长超出目标');
      if(Math.abs((legacyStrong??strong)-previous)>1)failures.push(bossTitle(room)+' 成型用时偏离原成绩超过 1 秒');
      if(lateHull){
        const [low,high]=area===2?[8,24]:[15,35];
        if(!(strong>=low && strong<=high && strong>=legacyStrong))
          failures.push(bossTitle(room)+' 新版成型用时应在 '+low+'–'+high+' 秒且不短于规则 18');
      }
      if(room===3 && !(legacyRegular>=40 && legacyRegular<=50 && regular<legacyRegular))
        failures.push('躲过冲刺应缩短常规战斗，旧版守卫时长不变');
      if(room===28 && !(legacyRegular>=40 && legacyRegular<=50 && regular<legacyRegular))
        failures.push('诱撞应缩短常规战斗，旧版哨车时长不变');
      if(area===0 && !(strong>=6 && strong<=15 && strong>=legacyStrong-1 && strong<regular*.5))
        failures.push(bossTitle(room)+' 外环成型仍应明显快于常规，同时保留首轮交锋');
      if(!(strong<near && near<regular))failures.push(bossTitle(room)+' 的近成型用时没有落在两档之间');
        rows.push([bossTitle(room)+(changed?' · 规则 13':''),regular.toFixed(2),near.toFixed(2),strong.toFixed(2),previous.toFixed(2),lo+'–'+hi].join(' / '));
        if(changed){
          const [counter,mid,full]=times.slice(-3);
          // Deliberate disarms and weight drops can skip several complete salvos.
          // Five successful answers now start earning double damage. Keep the
          // pre-bonus target for rule 21 and compare new voyages with rule 22.
          const conductor=room===firstRotationRoom+conductorBoss-firstRotationType;
          const minimum=room===27?30:room===29?20:conductor?60:lo;
          if(conductor){
            for(const rules of [21,22]){
              boardTimingTrial(seeds[0],null,builds[area][0],rules,area);
              flyInteractiveTrial();
              if(boss.hp>0 || p.hp<=0 || m.bossMoves<5 ||
                (rules===21 ? t<lo || t>hi || t<=counter : Math.abs(t-counter)>1))
                failures.push('指挥机的连续回送与旧版时长失配 '+rules);
            }
          }
          if(!(counter>=minimum && counter<=hi && full>=6 && full<=15 && full<mid && mid<counter))
            failures.push(bossTitle(room)+' 反制路线需保留交锋和三档构筑差距');
          rows.push([bossTitle(room)+' · 主动反制',counter.toFixed(2),mid.toFixed(2),full.toFixed(2),strong.toFixed(2),minimum+'–'+hi].join(' / '));
        }
    }
  }

  // A fixed jump build that could clear both phases before the first volley.
  const jumps=timingCards('跃频、加速箭、穿甲尖、余锋、超频、穿甲尖、远渡、永鸣、回旋、长链、返刃、标频、穿甲尖、雪崩、加速箭、返刃、轻步、追击、截频、消音、复写、轻步');
  for(const rules of [22,shortPacingRules]){
    const board=()=>{boardTimingTrial(2696513289,null,jumps,rules,2,'标准','fork');setHealth(5);};
    board();
    let home,park,casts=0;
    for(let step=0;phase==='play' && t<20;step++){
      const stride=(step+240)%720,ready=arrowsHome();
      if(stride===180 || stride===540){input('a',stride===180);input('d',stride===540);}
      if(ready){
        home??=t;
        if(!casts || t-home>=.08)input(' ',true);
      }else home=undefined;
      if(volleyState()==='wait'){
        park??=t;
        if(t-park>=.69)input(' ',false);
      }else park=undefined;
      tick(simulationStep);
      if(ready&&!arrowsHome())casts++;
    }
    if(boss.hp>0 || p.hp<=0 || m.bossMoves || (rules===22 ? casts!==2 || Math.abs(t-3.55)>.05 : !m.tactics.attacks || t<7 || t>15))
      failures.push('星仪两发速杀对照异常 '+rules);
    const times=[];
    for(const mode of ['悬停','遇线']){
      board();
      if(!flyTideTrial(mode) || Boolean(m.bossMoves)!==(mode==='遇线'))failures.push('星仪反潮对照失配 '+rules);
      times.push(t);
    }
    if((times[0]>times[1])!==(rules>=23))failures.push('规则 23 应奖励反潮 '+rules);
    rows.push('星仪连跳 · 规则 '+rules+' · 悬停 / 遇线 '+times.map(s=>s.toFixed(2)).join(' / '));
  }
  const prior=trainBuildPacing(18),now=trainBuildPacing(shortPacingRules);
  for(const [version,r] of [[18,prior],[shortPacingRules,now]]){
    rows.push('列车实装 · 规则 '+version+' · 中位 '+r.median.toFixed(2)+' 秒 · 15 秒内 '+r.quick+'/27 · 发出扇射 '+r.fired+'/27');
  }
  if(!(prior.quick===27 && prior.fired<=5 && now.median>=15 && now.median<=35 && now.quick<=13 && now.fired>=21))
    failures.push('列车需保留旧航次速杀，新航次应有扇射和反制机会');
  boardTimingTrial(3975435671,null,report,18,2);
  if(!flyTideTrial('遇线') || Math.abs(t-6.98)>1 || !m.bossMoves)failures.push('原评测种子未复现约七秒的反潮速杀');
  rows.push('规则 18 星仪 / '+t.toFixed(2)+' 秒 / 反潮 '+m.bossMoves+' 次');
  boardTimingTrial(3975435671,null,report,shortPacingRules,2);
  if(!flyTideTrial('遇线') || t<8 || t>15 || !m.bossMoves)failures.push('新版星仪反潮成型节奏异常');
  rows.push('规则 24 星仪 / '+t.toFixed(2)+' 秒 / 反潮 '+m.bossMoves+' 次');
  const tideSeeds=[3975435671,1,3,6,7,14,16,17];
  const tideWins=[0,0,0,0];
  for(const runSeed of tideSeeds){
    for(const [i,[build,policy]] of [[mixed,'悬停'],[mixed,'遇线'],[report,'悬停'],[report,'遇线']].entries()){
      boardTimingTrial(runSeed,null,build,shortPacingRules,2);
      if(boss.type!==tideBoss)throw Error('规则 24 星仪对照的种子失配');
      if(flyTideTrial(policy))tideWins[i]++;
      if(policy==='遇线' && !m.bossMoves)failures.push('抓住金线未触发反潮 '+runSeed);
    }
  }
  if(tideWins[0]>=tideWins[1] || tideWins.slice(1).some(wins=>wins!==tideSeeds.length))failures.push('星仪两种配装的收箭对照失效');
  rows.push('规则 24 星仪 · 常规悬停 / 常规遇线 / 成型悬停 / 成型遇线（通关） '+tideWins.map(wins=>wins+'/8').join(' · '));
  for(const arrow of ['标准','静默']){
    boardTimingTrial(3975435671,null,arrow==='标准'?[0]:[],shortPacingRules,2,arrow);
    if(!flyTideTrial('遇线') || !m.bossMoves)failures.push(arrow+'箭基础反潮路线未通关');
  }
  const shared=timingCards('跃频、超频、长链、回声探路、永鸣、回旋、余锋、蓄鸣、穿甲尖、远渡、加速箭、返刃');
  for(const [area,room] of [[2,firstRotationRoom+tideBoss-firstRotationType],[2,regentRoom],[finaleSector,sectorPlans[finaleSector].bossRoom]]){
    let seed=0;
    while(drawBossRoster(seed)[area]!==room)seed++;
    for(const arrow of Object.keys(arrowTypes)){
      boardTimingTrial(seed,null,shared,shortPacingRules,area,arrow);
      if(boss.type===tideBoss)flyTideTrial('遇线');
      else if(room===regentRoom)flyMirrorBattle();
      else flyDockBattle();
      if(phase!=='end' || p.hp<=0 || boss.hp>0)failures.push(arrow+'箭未能通过 '+bossTitle(room));
    }
  }
  let finalSeed=0;
  while(drawBossRoster(finalSeed)[finaleSector]!==sectorPlans[finaleSector].bossRoom)finalSeed++;
  boardTimingTrial(finalSeed,null,mixed,shortPacingRules,finaleSector);
  while(t<1)tick(simulationStep);
  const relay=es.find(e=>e.relaySlot);
  loseEnemyHealth(relay,relay.hp);
  if(!boss.sweepOffline || !writeVoyage() || !restoreVoyage(readVoyage()) || !boss.sweepOffline)failures.push('核心中线断电没有随战斗续档');
  boss.action='扫射';boss.charge=true;attack(boss);
  if(shots.length!==4 || shots.some(s=>Math.abs(s.angle-boss.angle)<.44) || boss.sweepOffline)failures.push('续档后的断电扫射没有保留中央通道');
  if(failures.length)throw Error([...failures,...rows].join('\n'));
  return rows.join('\n');
}

// Same low casting cadence and non-legendary loadouts in each comparison.
// The stationary control ignores all boss cues and never steers.
function flySteadyBoss(stationary=false){
  let last=-Infinity,home,park,next=0,casts=0;
  for(let step=0;phase==='play' && t<300 && step<240*340;step++){
    const state=volleyState();
    let x,y,fire=true,release=state==='held'||(state==='out' && a.hops>=4);
    if(state==='wait')park??=t;else park=undefined;
    release ||= park!==undefined && t-park>=(has(moduleEffects.hoverBoost) ? .40 : .08);
    if(stationary){
      x=p.x;y=p.y;
    }else if(bossRulesVersion>=14 && interactivePatterns[boss.type]){
      const plan=bossTrialInput();
      x=plan.x;y=plan.y;fire=plan.fire!==false;
      release=plan.release || (!plan.hold && release);
    }else if(boss.type===ramBoss){
      const s=boss.rig,u=t-s.start,b=fixedPoint(s.round%2?13:3,8.35),o=s.origin;
      x=u<ramLockTime?o.x+.55*(b.x-o.x):rigX(8);
      y=u<ramLockTime?o.y+.55*(b.y-o.y):4;
    }else if(n===3 || n===carrierRoom){
      x=rigX(perimeterStops[next][0]);y=perimeterStops[next][1];
      if(Math.hypot(p.x-x,p.y-y)<.13)next=(next+1)%perimeterStops.length;
    }else if(isFinalCore(boss)){
      x=rigX(Math.floor(step/620)%2?3.4:12.6);y=8.7;
    }else if(n===regentRoom){
      x=boss.phase===1?rigX(5.35):8+Math.sin(t*1.5)*1.4;y=boss.phase===1?7.25:8.7;
    }else if(boss.type===tideBoss){
      x=rigX(8.8);y=8.25;fire=t-boss.rig.start>.22;
      release ||= tideRecallAligned(a,recallRadius());
    }else{
      const stride=step%720;
      if(stride===180 || stride===540){input('d',stride===540);input('a',stride===180);}
    }
    if(x!==undefined){
      input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
    }
    if(arrowsHome()){
      home??=t;
      if(fire && t-last>=1 && (!casts || t-home>=.20)){input(' ',true);last=t;casts++;}
    }else home=undefined;
    if(release)input(' ',false);
    tick(simulationStep);
  }
  return {won:phase==='end' && p.hp>0 && boss.hp<=0,seconds:t,casts,hurt:m.hurt,moves:m.bossMoves??0};
}

function runSteadyBossPacing(){
  const outer=timingCards('跃频、快回声、标频、连锁回响、追击、蓄鸣');
  const dock=timingCards('跃频、标频、择新、扩幅、穿甲尖、加速箭、返刃');
  const decks=[outer,dock,mixedTimingBuild,mixedTimingBuild];
  const rows=['静默 0 · 标准箭 · 两次发箭至少间隔 1 秒，回手后等 200 毫秒，蓄鸣等 400 毫秒',
    '首领 / 种子 / 规则 11 → 24（结果，秒，发箭，受击，机关）'];
  const errors=[];
  for(const [area,plan] of sectorPlans.entries()){
    const first=firstRotationRoom+area*2;
    for(const room of [plan.bossRoom,first,first+1]){
      const keys=room===28?[2120259538]:[];
      for(let key=0;keys.length<4;key++)if(drawBossRoster(key)[area]===room)keys.push(key);
      const replay=(key,rules,stationary=false)=>{
        boardTimingTrial(key,null,decks[area],rules,area);
        if(n!==room)throw Error('低频对照首领失配 '+key);
        return flySteadyBoss(stationary);
      };
      const describe=r=>[r.won?'击破':r.seconds>=300?'超时':'战败',r.seconds.toFixed(2),r.casts,r.hurt,r.moves].join('，');
      const old=replay(keys[0],11);
      const current=keys.map(key=>replay(key,shortPacingRules));
      rows.push(bossTitle(room)+' / '+keys[0]+' / '+describe(old)+' → '+describe(current[0]));
      rows.push('  其余种子 · '+keys.slice(1).map((key,j)=>key+' '+describe(current[j+1])).join(' / '));
      if(interactionHint(room)){
        const idle=keys.map(key=>replay(key,shortPacingRules,true));
        const wins=list=>list.filter(r=>r.won).length;
        rows.push('  出生点固定收箭 '+wins(idle)+'/4 · 主动应对 '+wins(current)+'/4');
        if(wins(idle)===keys.length || current.some(r=>!r.moves))
          errors.push(bossTitle(room)+' 固定站位仍可稳定通关，或主动打法未能触发机关');
      }
      for(const [j,now] of current.entries()){
        if(!now.won || now.seconds>[65,85,90,110][area] || now.casts>Math.ceil(now.seconds))
          errors.push(bossTitle(room)+' 低频配装未能按时通关 · '+keys[j]);
      }
      if(room===28){
        const live=replay(keys[0],10);
        rows.push('  12 月 14 日线上规则 10 · 同种子、同配装的脚本对照 · '+describe(live));
        if(!current[0].moves || current[0].seconds>=Math.min(live.seconds,old.seconds)/2)errors.push('哨车诱撞收益不足');
      }
    }
  }
  if(errors.length)throw Error([...errors,...rows].join('\n'));
  return rows.join('\n');
}

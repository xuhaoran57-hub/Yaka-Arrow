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

function runBossPacing(){
  const mixed=mixedTimingBuild,report=strongTimingBuild;
  const dock=timingCards('跃频、超频、永鸣、回旋、长链、穿甲尖、加速箭');
  const withoutSplit=build=>build.map(id=>id===moduleEffects.split?3:id);
  const outerBuilds=[[0,12],[0,30],[0,25]];
  const dockBuilds=[timingCards('跃频、标频、择新、扩幅、穿甲尖、加速箭、返刃'),withoutSplit(dock),dock];
  const coreBuilds=[mixed,withoutSplit(report),report];
  const ranges=[[40,50],[45,55],[50,60],[65,80]],builds=[outerBuilds,dockBuilds,coreBuilds,coreBuilds];
  const rows=['静默 0 · 八种子中位数（秒） · 同一首领的新旧规则使用同一组牌和操作',
    '首领 / 常规 / 近成型 / 成型 / 原成型 / 常规目标'];
  const failures=[];
  for(const [area,plan] of sectorPlans.entries()){
    const first=firstRotationRoom+area*2;
    for(const room of [plan.bossRoom,first,first+1]){
      const seeds=[];
      for(let s=0;seeds.length<8;s++)if(drawBossRoster(s)[area]===room)seeds.push(s);
      const times=[];
      const cases=[[2,builds[area][2]],...builds[area].map(b=>[currentBossRules,b])];
      // Retain the historical speed check on an actual pre-rebalance voyage.
      if(area===0)cases.push([10,outerBuilds[2]]);
      if(room===3 || room===28)cases.push([room===3?10:11,outerBuilds[0]]);
      for(const [rules,build] of cases){
        const samples=[];
        for(const seed of seeds){
          boardTimingTrial(seed,null,build,rules,area);
          if(n!==room)throw Error('首领舱门失配 '+seed);
          if(boss.type===tideBoss)flyTideTrial('遇线');
          else if(n===regentRoom)flyMirrorBattle();
          else if(n===3 || n===carrierRoom)flyPerimeterTrial();
          else flyDockBattle();
          if(phase!=='end' || p.hp<=0 || boss.hp>0)failures.push(bossTitle(room)+' 种子 '+seed+' 未击破，规则 '+rules+'，模块 '+build.join(','));
          else samples.push(t);
        }
        samples.sort((a,b)=>a-b);
        times.push(samples.length===seeds.length?(samples[3]+samples[4])/2:NaN);
      }
      const [previous,regular,near,strong,legacyStrong,legacyRegular]=times;
      const [lo,hi]=room===3 || room===28?[30,45]:ranges[area];
      if(!(regular>=lo && regular<=hi))failures.push(bossTitle(room)+' 常规时长超出目标');
      if(Math.abs((legacyStrong??strong)-previous)>1)failures.push(bossTitle(room)+' 成型用时偏离原成绩超过 1 秒');
      if(room===3 && !(legacyRegular>=40 && legacyRegular<=50 && regular<legacyRegular))
        failures.push('躲过冲刺应缩短常规战斗，旧版守卫时长不变');
      if(room===28 && !(legacyRegular>=40 && legacyRegular<=50 && regular<legacyRegular))
        failures.push('诱撞应缩短常规战斗，旧版哨车时长不变');
      if(area===0 && !(strong>=6 && strong<=15 && strong>=legacyStrong-1 && strong<regular*.5))
        failures.push(bossTitle(room)+' 外环成型仍应明显快于常规，同时保留首轮交锋');
      if(!(strong<near && near<regular))failures.push(bossTitle(room)+' 的近成型用时没有落在两档之间');
      rows.push([bossTitle(room),regular.toFixed(2),near.toFixed(2),strong.toFixed(2),previous.toFixed(2),lo+'–'+hi].join(' / '));
    }
  }

  boardTimingTrial(3975435671,null,report,currentBossRules,2);
  if(!flyTideTrial('遇线') || Math.abs(t-6.98)>1 || !m.bossMoves)failures.push('原评测种子未复现约七秒的反潮速杀');
  rows.push('原评测星仪 / '+t.toFixed(2)+' 秒 / 反潮 '+m.bossMoves+' 次');
  const tideSeeds=[3975435671,1,3,6,7,14,16,17];
  const tideWins=[0,0,0,0];
  for(const runSeed of tideSeeds){
    for(const [i,[build,policy]] of [[mixed,'悬停'],[mixed,'遇线'],[report,'悬停'],[report,'遇线']].entries()){
      boardTimingTrial(runSeed,null,build,currentBossRules,2);
      if(boss.type!==tideBoss)throw Error('当前星仪对照的种子失配');
      if(flyTideTrial(policy))tideWins[i]++;
      if(policy==='遇线' && !m.bossMoves)failures.push('抓住金线未触发反潮 '+runSeed);
    }
  }
  if(tideWins[0]>=tideWins[1] || tideWins.slice(1).some(wins=>wins!==tideSeeds.length))failures.push('星仪两种配装的收箭对照失效');
  rows.push('当前星仪 · 常规悬停 / 常规遇线 / 成型悬停 / 成型遇线（通关） '+tideWins.map(wins=>wins+'/8').join(' · '));
  for(const arrow of ['标准','静默']){
    boardTimingTrial(3975435671,null,arrow==='标准'?[0]:[],currentBossRules,2,arrow);
    if(!flyTideTrial('遇线') || !m.bossMoves)failures.push(arrow+'箭基础反潮路线未通关');
  }
  const shared=timingCards('跃频、超频、长链、回声探路、永鸣、回旋、余锋、蓄鸣、穿甲尖、远渡、加速箭、返刃');
  for(const [area,room] of [[2,firstRotationRoom+tideBoss-firstRotationType],[2,regentRoom],[finaleSector,sectorPlans[finaleSector].bossRoom]]){
    let seed=0;
    while(drawBossRoster(seed)[area]!==room)seed++;
    for(const arrow of Object.keys(arrowTypes)){
      boardTimingTrial(seed,null,shared,currentBossRules,area,arrow);
      if(boss.type===tideBoss)flyTideTrial('遇线');
      else if(room===regentRoom)flyMirrorBattle();
      else flyDockBattle();
      if(phase!=='end' || p.hp<=0 || boss.hp>0)failures.push(arrow+'箭未能通过 '+bossTitle(room));
    }
  }
  let finalSeed=0;
  while(drawBossRoster(finalSeed)[finaleSector]!==sectorPlans[finaleSector].bossRoom)finalSeed++;
  boardTimingTrial(finalSeed,null,mixed,currentBossRules,finaleSector);
  while(t<1)tick(simulationStep);
  const relay=es.find(e=>e.relaySlot);
  loseEnemyHealth(relay,relay.hp);
  if(!boss.sweepOffline || !writeVoyage() || !restoreVoyage(readVoyage()) || !boss.sweepOffline)failures.push('核心中线断电没有随战斗续档');
  boss.action='扫射';boss.charge=true;attack(boss);
  if(shots.length!==4 || shots.some(s=>Math.abs(s.angle-boss.angle)<.44) || boss.sweepOffline)failures.push('续档后的断电扫射没有保留中央通道');
  if(failures.length)throw Error([...failures,...rows].join('\n'));
  return rows.join('\n');
}

// Lower cadence than the immediate recast benchmark. Same input policy and
// ordinary, non-legendary loadouts on both rulesets, including the Dec 14 ram case.
function flySteadyBoss(){
  let last=-Infinity,home,park,next=0,casts=0;
  for(let step=0;phase==='play' && t<300 && step<240*340;step++){
    const state=volleyState();
    let x,y,fire=true,release=state==='held'||(state==='out' && a.hops>=4);
    if(state==='wait')park??=t;else park=undefined;
    release ||= park!==undefined && t-park>=(has(moduleEffects.hoverBoost) ? .40 : .08);
    if(boss.type===ramBoss){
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
    '首领 / 种子 / 规则 11 → 当前（结果，秒，发箭，受击，机关）'];
  const errors=[];
  for(const [area,plan] of sectorPlans.entries()){
    const first=firstRotationRoom+area*2;
    for(const room of [plan.bossRoom,first,first+1]){
      const keys=room===28?[2120259538]:[];
      for(let key=0;keys.length<4;key++)if(drawBossRoster(key)[area]===room)keys.push(key);
      const replay=(key,rules)=>{
        boardTimingTrial(key,null,decks[area],rules,area);
        if(n!==room)throw Error('低频对照首领失配 '+key);
        return flySteadyBoss();
      };
      const describe=r=>[r.won?'击破':r.seconds>=300?'超时':'战败',r.seconds.toFixed(2),r.casts,r.hurt,r.moves].join('，');
      const old=replay(keys[0],11);
      const current=keys.map(key=>replay(key,currentBossRules));
      rows.push(bossTitle(room)+' / '+keys[0]+' / '+describe(old)+' → '+describe(current[0]));
      rows.push('  其余种子 · '+keys.slice(1).map((key,j)=>key+' '+describe(current[j+1])).join(' / '));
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

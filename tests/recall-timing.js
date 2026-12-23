// Replay both policies on the same door, loadout, movement and 35 ms input clock.
const timingCards=names=>names.split('、').map(name=>moduleCatalog.find(card=>card.name===name).id);
const mixedTimingBuild=timingCards('跃频、标频、择新、长链、扩幅、返刃、余锋、快回声、蓄鸣、穿甲尖、远渡、回声探路、加速箭');
const strongTimingBuild=timingCards('跃频、超频、长链、回声探路、永鸣、回旋、余锋、换位、蓄鸣、穿甲尖、远渡、借势、加速箭');
function boardTimingTrial(runSeed,door,modules,rules=currentBossRules,region=0,arrow='标准',refit=null){
  newRun(runSeed,undefined,0,true,rules);
  voyageArrow=arrow;
  if(refit)rewardHistory.refit=refit;
  completedRoutes=voyageOrder(rules).slice(0,voyageOrder(rules).indexOf(region)).map(i=>chartRoutes(voyageChart(i))[0]);
  if(rules>=25)rewardHistory.evolutions=(rules>=27?['armor','beat','hunt']:['armor','tempo','cut']).slice(0,Math.max(0,completedRoutes.length-1));
  sector=region;chart=voyageChart(region);
  const id=door??chart.boss,trail=chartRoutes(chart).find(path=>path.includes(id));
  if(!trail)throw Error('种子 '+runSeed+' 缺少对照舱门');
  owned=[...modules];route=trail.slice(0,trail.indexOf(id));enterNode(id);
}
function replayTimingTrial(decide,observe){
  let nextPoll=0;
  for(let step=0;step*simulationStep<90 && phase==='play';step++){
    const clock=step*simulationStep;
    if(clock+1e-9>=nextPoll){nextPoll+=.035;decide(clock,step);}
    tick(simulationStep);
    if(observe)observe();
  }
  if(phase==='play')throw Error('战斗回放超过 90 秒');
  return p.hp>0;
}
function flyTideTrial(policy){
  let parked=null;
  return replayTimingTrial(()=>{
    const x=rigX(8.8),y=8.25,age=t-boss.rig.start;
    input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
    if(a.state==='wait')parked??=t;else parked=null;
    if(age>.22 && arrowsHome())input(' ',true);
    const aligned=tideRecallAligned(a,recallRadius());
    let release=a.state==='wait';
    if(policy==='等线')release=aligned || (parked!==null && (age>=4.7 || t-parked>=1.6));
    if(policy==='遇线' && !boss.rig.reversed && aligned)release=true;
    if(release)input(' ',false);
  });
}
function compareBeaconColumn(){
  const rows=['信标纵深 · 同一常规牌组沿炮位侧移动 · 双圈连续可见 175 毫秒后松手',
    '种子 / 规则 / 策略 / 秒数 / 受击 / 实际双穿'];
  let oldHits=0,newHits=0,benefited=0;
  for(const runSeed of [0,147926525,2802362286,2175734977,2084311110,3872769170]){
    const door=generateChart(runSeed,2,2,2,1).nodes.find(q=>q.type==='battle' && q.formation===0 && !threatFor(q,runSeed,2,1));
    for(const rules of [3,24]){
      let passive;
      for(const early of [false,true]){
        boardTimingTrial(runSeed,door.id,mixedTimingBuild,rules,2);
        const stats=m.recallWindows=newRecallWindows(activeRoomTitle(),encounter.layer);
        const guard=es.find(e=>e.type===1),gun=es.find(e=>e.type===2);
        let cueSince=null,sweptFront=false;
        const won=replayTimingTrial(clock=>{
          const x=rigX(12.4),y=8.1;
          input('d',p.x<x-.08);input('a',p.x>x+.08);input('s',p.y<y-.08);input('w',p.y>y+.08);
          if(arrowsHome())input(' ',true);
          const both=a.state==='out' && a.goal && (observeRecallWindow([a]) & multiRecallWindow);
          if(both)cueSince??=clock;else cueSince=null;
          if(a.state==='wait' || (early && cueSince!==null && clock-cueSince>=.175-1e-8))input(' ',false);
        },()=>{
          if(a.deliberate && a.windowTargets?.has(guard) && a.windowTargets.has(gun) && a.hit?.has(guard) && a.hit.has(gun))sweptFront=true;
        });
        if(!won)throw Error('信标纵深对照未能清场 '+runSeed);
        if(!early)passive={time:t,hurt:m.hurt};
        else if(rules===3)oldHits+=Number(stats.hit.multi>0);
        else{
          if(!sweptFront)throw Error('提示的前排炮台和铁卫未被同趟回程命中 '+runSeed);
          newHits+=Number(stats.hit.multi>0);
          if(m.hurt<passive.hurt || t<passive.time-.1)benefited++;
        }
        rows.push([runSeed,rules===3?'.4':'规则24',early?'双圈时收':'等悬停',t.toFixed(2),m.hurt,stats.hit.multi].join(' / '));
      }
    }
  }
  if(newHits<5 || newHits<=oldHits || benefited<3)throw Error('信标纵深双穿覆盖或收益不足 '+[oldHits,newHits,benefited]);
  rows.push('实际双穿种子 '+oldHits+'/6 → '+newHits+'/6，受击减少或清场加快 '+benefited+'/6');
  return rows;
}
function runTimingComparisons(){
  const board=boardTimingTrial,replay=replayTimingTrial;
  const rows=['交叉火力 · 标准箭＋跃频 · 同一舱门及横移路线',
    '种子 / 松手策略 / 结果 / 战斗秒数 / 受击 / 回程命中 / 双穿机会、采用、实际双穿'];
  // First six seeds with this ordinary encounter in the map regression's deterministic sequence.
  const doors=[[2654435761,5],[1013904226,7],[1161830751,4],[4203543429,4],[1697034193,8],[3724842645,6]];
  const strategies=[{label:'等悬停',early:false,wins:0},{label:'双穿时收',early:true,wins:0}];
  let actualSweeps=0;
  for(const [runSeed,door] of doors){
    for(const strategy of strategies){
      board(runSeed,door,[0],24);
      if(pendingOuterOpening()!==crossfireWave)throw Error('对照门应进入交叉火力 '+runSeed);
      const windows=m.recallWindows=newRecallWindows(activeRoomTitle(),encounter.layer);
      const goalX=mirror?2.45:13.55;
      const won=replay(()=>{
        input('d',p.x<goalX-.1);input('a',p.x>goalX+.1);
        if(arrowsHome())input(' ',true);
        const windowMask=observeRecallWindow([a]);
        if(a.state==='wait' || (strategy.early && a.goal && (windowMask & multiRecallWindow)))input(' ',false);
      });
      if(won)strategy.wins++;
      if(!windows.offered.multi || (strategy.early && !windows.taken.multi))throw Error('双穿对照缺少有效窗口 '+runSeed);
      if(!strategy.early && m.active)throw Error('悬停对照出现提前收箭');
      if(strategy.early)actualSweeps+=windows.hit.multi;
      rows.push([runSeed,strategy.label,won?'清场':'战败',t.toFixed(2),m.hurt,m.back,
        [windows.offered.multi,windows.taken.multi,windows.hit.multi].join('、')].join(' / '));
    }
  }
  if(!actualSweeps)throw Error('窗口策略未实际穿过两个目标');
  rows.push(...strategies.map(s=>s.label+'清场 '+s.wins+'/'+doors.length));
  rows.push('',...compareBeaconColumn());

  rows.push('','撞轨哨车 · 种子 3975435671 · 只在悬停时松手',
    '规则 / 构筑 / 再发延迟 / 首锁 / 首冲 / 首冲收尾 / 半血 / 换相 / 击破（秒） / 撞墩');
  for(const [rules,build,delay] of [[0,[0,25],0],[2,[0],0],[2,[0,25],0],[2,[0,25],.35],[24,[0,25],0]]){
    board(3975435671,null,build,rules);
    if(boss.type!==ramBoss)throw Error('固定种子应遇见撞轨哨车');
    const first=boss.rig;
    let homeAt=0,started=false,lockAt,dashAt,stopAt,halfAt,phaseAt;
    const won=replay((clock,step)=>{
      const x=rigX(Math.floor(step/650)%2?3.3:12.7),y=8.1;
      input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
      if(arrowsHome()){
        homeAt??=clock;
        if(!started || clock-homeAt+1e-9>=delay)input(' ',true);
      }else{
        started=true;homeAt=null;
        if(a.state==='wait')input(' ',false);
      }
    },()=>{
      if(boss.rig===first && t-first.start>=ramLockTime)lockAt??=t;
      if(boss.rig===first && t-first.start>=ramLaunchTime(rules))dashAt??=t;
      if(first.stall!==undefined)stopAt??=t;
      if(boss.hp<=boss.maxHp/2)halfAt??=t;
      if(boss.phase>1)phaseAt??=t;
    });
    if(!won || dashAt===undefined || phaseAt===undefined)throw Error('哨车对照未完成首冲、换相或击破');
    if(rules && (stopAt===undefined || phaseAt<stopAt))throw Error('换相截断了首冲');
    const times=[lockAt,dashAt,stopAt,halfAt,phaseAt,t].map(value=>value?.toFixed(3)??'—');
    rows.push([rules===0?'原规则':rules===2?'2026-12-11.3':'规则24',build.length===1?'跃频':'跃频＋超频',(delay*1000)+' ms',...times,m.bossMoves??0].join(' / '));
  }
  const reportBuild=strongTimingBuild;
  rows.push('','引潮星仪 · 原金线与 2026-12-11.3 金线 · 35 ms 同路线 · 秒数 / 受击 / 反潮');
  for(const runSeed of [3975435671,1,3]){
    for(const [arrow,build] of [['标准',[0]],['标准',reportBuild],['静默',[]]]){
      const results=[];
      // Keep the original gold-cue A/B reproducible. Current armor has its own three-loadout comparison.
      for(const rules of [1,2])for(const policy of ['悬停','等线','遇线']){
        board(runSeed,null,build,rules,2,arrow);
        if(boss.type!==tideBoss)throw Error('引潮星仪种子失配');
        const won=flyTideTrial(policy);
        if(!won || (policy!=='悬停' && !m.bossMoves))throw Error('星仪回放未完成 '+runSeed+' '+arrow);
        results.push({seconds:t,hurt:m.hurt,moves:m.bossMoves??0});
      }
      const [,,oldOpportunity,newHover,newWait,newOpportunity]=results;
      if(newWait.seconds>=results[1].seconds || newWait.hurt>results[1].hurt ||
        newOpportunity.seconds>=newHover.seconds || newOpportunity.hurt>oldOpportunity.hurt)throw Error('反潮收益回归 '+runSeed+' '+arrow);
      rows.push(runSeed+' '+arrow+'（'+build.length+' 卡）悬停、专等金线、遇金线即收',
        '旧　'+results.slice(0,3).map(r=>r.seconds.toFixed(2)+' / '+r.hurt+' / '+r.moves).join('　'),
        '新　'+results.slice(3).map(r=>r.seconds.toFixed(2)+' / '+r.hurt+' / '+r.moves).join('　'));
    }
  }
  rows.push('','普通舱侧翼 · 原规则与提前一名守卫出场 · 首批增援秒数 / 清场秒数 / 受击');
  for(const [runSeed,region,door] of [[2027808452,1,8],[1401181143,1,10],[0,2,15],[1013904226,2,10]]){
    const results=[];
    for(const rules of [1,24]){
      board(runSeed,door,reportBuild,rules,region);
      let arrival=null;
      const won=replay((clock,step)=>{
        const x=rigX(Math.floor(step/650)%2?3.3:12.7);
        input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>8.15);input('s',p.y<8.05);
        if(arrowsHome())input(' ',true);else if(a.state==='wait')input(' ',false);
      },()=>{if(wave===1 && !waveReserve.length)arrival??=t;});
      if(!won || arrival===null)throw Error('增援回放未完成 '+runSeed);
      results.push([arrival,t,m.hurt]);
    }
    if(results[1][0]>=results[0][0])throw Error('侧翼未提前出场 '+runSeed);
    rows.push(activeRoomTitle()+' '+runSeed+'　'+results.map(v=>v[0].toFixed(2)+' / '+v[1].toFixed(2)+' / '+v[2]).join('　'));
  }
  return rows.join('\n');
}

// Replays use the real combat clock, formations, collision and input handlers.
// All builds in a comparison apply the same release and re-cast rules to the
// arrow's visible state. Changes in flight time therefore don't eat a later press.
// These benchmarks compare the same authored enemies and builds across versions.
function authoredBossRun(battleSeed){
  newRun(battleSeed);bossRoster=null;chart=voyageChart(0);writeVoyage();
}
function enterCarrierTrial(battleSeed,modules){
  authoredBossRun(battleSeed);
  completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);
  route=chartRoutes(chart)[0].slice(0,-1);
  owned=[...modules];enterNode(chart.boss);
}

function flyDockBattle(useSwap=false,recallAfter=4){
  for(let step=0;step<240*90 && phase==='play';step++){
    const stride=step%720;
    if(stride===180 || stride===540){
      input('d',stride===540);input('a',stride===180);
    }
    if(arrowsHome())input(' ',true);
    if(useSwap && a.state==='wait' && dist(p,a)>2)input('e',true);
    if(volleyState()==='wait' || (volleyState()==='out' && Math.max(a.hops??0,twinArrow?.hops??0)>=recallAfter))input(' ',false);
    tick(simulationStep);
  }
}

function enterMirrorTrial(battleSeed,build,room,arrow='标准'){
  authoredBossRun(battleSeed);
  voyageArrow=arrow;
  if(arrow==='共振' || arrow==='静默')voyagePoolVersion=currentPoolVersion;
  completedRoutes=[chartRoutes(chart)[0],chartRoutes(voyageChart(1))[0]];
  sector=2;chart=voyageChart(sector);owned=[...build];
  const node=room===regentRoom?chart.nodes[chart.boss]:chart.nodes.find(item=>item.room===room);
  const path=chartRoutes(chart).find(trail=>trail.includes(node.id));
  route=path.slice(0,path.indexOf(node.id));enterNode(node.id);
}
function enterFinaleBattle(battleSeed,build,arrow='标准'){
  authoredBossRun(battleSeed);
  voyageArrow=arrow;
  completedRoutes=[chartRoutes(chart)[0],chartRoutes(voyageChart(1))[0],chartRoutes(voyageChart(2))[0]];
  sector=finaleSector;chart=voyageChart(sector);route=[chart.start];owned=[...build];setHealth(capacity());enterNode(chart.boss);
}
function flyMirrorBattle(){
  const longLine=has(18),side=x=>mirror?16-x:x;
  const guard=n===regentRoom && es.find(e=>e.type===2);
  for(let step=0;step<240*90 && phase==='play';step++){
    const state=volleyState();
    let x,y,cast=true,release=state==='held' || state==='wait' || (state==='out' && Math.max(a.hops??0,twinArrow?.hops??0)>=4);
    if(n===galleryRoom){x=step%840<420?3.15:12.85;y=8.55;}
    else if(longLine || voyageArrow==='静默'){
      // Straight shots and Long Line can both attack the exposed core from behind.
      x=side(10.15);y=Math.abs(p.x-x)>.2?8.9:3.05;
      cast=p.y<4.2;release=a.state==='wait' || (a.state==='out' && a.hops>=1);
    }else if(has(24) && guard.hp>0 && m.firstUse[24]===undefined){
      // Mark the flank gun, let the arrow park on the prism, then recall through its windup.
      x=side(12.75);y=4.95;cast=dist(p,{x,y})<.12 && !guard.charge;
      release=a.state==='wait' && guard.charge;
    }else if(has(23) && boss.phase===1 && m.firstUse[23]===undefined){
      x=8;y=3.55;cast=p.y<4 && canInterrupt(boss);
    }else{
      x=boss.phase===1?side(5.35):8;y=boss.phase===1?7.25:8.7;
      release ||= a.state==='out' && a.last?.prism && !has(0);
    }
    input('a',p.x>x+.035);input('d',p.x<x-.035);
    input('w',p.y>y+.035);input('s',p.y<y-.035);
    if(arrowsHome() && cast)input(' ',true);
    if(release)input(' ',false);
    tick(simulationStep);
  }
}

// Alternate sides of the formation; recall after the chosen hop or when two targets
// are inside the visible return path. The convergence policy waits for overlapping guides.
function flySweepBattle(hops=1,observe=null,aimTogether=false){
  let far=true,castAt=0;
  for(let step=0;step<240*90 && phase==='play';step++){
    const side=far?12.4:3.6,x=mirror?16-side:side,y=far?3.5:8.4;
    input('a',p.x>x+.08);input('d',p.x<x-.08);
    input('w',p.y>y+.08);input('s',p.y<y-.08);
    if(Math.hypot(p.x-x,p.y-y)<.16)far=!far;
    if(arrowsHome()){input(' ',true);castAt=t;}
    const state=volleyState();
    const flights=twinArrow?[a,twinArrow]:[a];
    if(aimTogether && (state==='wait' || state==='out')){
      const shared=live().some(e=>flights.every(f=>(f.state==='out' || f.state==='wait') && mirrorGuideHits(e,[f,p],recallRadius(),f)));
      const parked=flights.every(f=>f.state==='wait') && t-castAt>1.25;
      if(shared || parked || t-castAt>3 || flights.every(f=>(f.hops??0)>=hops))input(' ',false);
    }else{
      const linedUp=state==='out' && t-castAt>.45 && flights.some(f=>f.state==='out' &&
        live().filter(e=>mirrorGuideHits(e,[f,p],recallRadius(),f)).length>=2);
      if(state==='wait' || (state==='out' && flights.some(f=>(f.hops??0)>=hops)) || linedUp)input(' ',false);
    }
    if(observe)observe();
    tick(simulationStep);
  }
}

// Same two-hit recall timing for the rare and the legendary in each pair.
function flyTwoHitBattle(firstStep){
  for(let step=0;step<240*75 && phase==='play';step++){
    if(step>=firstStep){
      if(a.state==='hand')input(' ',true);
      if(a.state==='wait' || (a.state==='out' && a.hops>=2))input(' ',false);
    }
    tick(simulationStep);
  }
}
function primeBellBarrage(){
  // Start both builds at the same interruptible windup with a standard nine-bolt sweep in flight.
  p.x=8;p.y=8.2;
  const gun=es.find(e=>e.type===2);
  Object.assign(gun,{x:8,y:5.2,spawn:0,charge:true,interruptible:true,action:'点射',until:1.1,next:3.8});
  const source={x:8+(mirror?-.42:.42),y:4.48};
  source.angle=Math.atan2(p.y-source.y,p.x-source.x);volley(source,9,.15,3.8);
}
function coreSeeds(room,count){
  const found=[];
  for(let s=0;found.length<count;s++)if(generateChart(s,2,2,2,roomVersion).nodes.some(node=>node.room===room))found.push(s);
  return found;
}
function runDockBalance(){
  const output=['场景 / 前置根 / 配置 / 通关 / 双频首触发 / 传说首触发 / 前 5 秒有效伤害 / 清舱秒数'];
  const failures=[];
  const seeds=[0,1,2,3,4,5,6,7];
  const median=values=>{
    if(!values.length)return null;
    values.sort((a,b)=>a-b);
    const mid=Math.floor(values.length/2);
    return values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
  };
  const display=value=>value===null?'—':value.toFixed(2);
  const comparisons=[13,14,3].flatMap(room=>dualLegendCombos.map(([rare,legend])=>({room,rare,legend,paired:true})));
  comparisons.push({room:13,rare:4,legend:26},{room:3,rare:9,legend:25},{room:3,rare:11,legend:27});
  for(const {room,rare,legend,paired} of comparisons){
    let rareBaseline;
    for(const addition of paired?[[rare],[legend],[rare,legend]]:[[rare],[legend]]){
      const fights=[];
      for(const battleSeed of seeds){
        authoredBossRun(battleSeed);
        const outer=chartRoutes(chart)[0];
        owned=[...moduleCatalog[rare].roots,...addition];
        if(room===3){
          route=outer.slice(0,-1);enterNode(chart.boss);
        }else{
          completedRoutes=[outer];sector=1;chart=voyageChart(sector);
          const node=chart.nodes.find(item=>item.room===room);
          route=node.layer===1?[]:[chart.start];enterNode(node.id);
        }
        // Open on the first windup in the assembly and guard rooms. The marking
        // build sends its arrow past the target and recalls through that windup.
        const start=room===13?192:rare===24?403:552;
        let firstShot=true;
        for(let step=0;step<240*60 && phase==='play';step++){
          if(step>=start){
            if(a.state==='hand')input(' ',true);
            const hops=firstShot && room!==13 && rare===24?2:4;
            if(a.state==='wait' || (a.state==='out' && a.hops>=hops)){
              input(' ',false);firstShot=false;
            }
          }
          if(step>=840){
            const stride=(step-840)%720;
            if(stride===0 || stride===540)input('d',true);
            if(stride===180){input('d',false);input('a',true);}
            if(stride===540)input('a',false);
          }
          tick(simulationStep);
        }
        fights.push({won:phase==='end' && p.hp>0,time:t,damage:m.damage5,first:m.firstUse});
      }
      const wins=fights.filter(fight=>fight.won);
      const first=id=>{
        const times=fights.map(f=>f.first[id]).filter(Number.isFinite);
        return times.length?display(median(times))+' ('+times.length+'/'+seeds.length+')':'—';
      };
      const place=room===3?'裂刃守卫':names[room],build=addition.map(id=>moduleCatalog[id].name).join('＋');
      const damage=median(fights.map(f=>f.damage)),time=median(wins.map(f=>f.time));
      output.push([place,moduleCatalog[rare].roots.map(id=>moduleCatalog[id].name).join('＋'),build,wins.length+'/'+seeds.length,
        paired?first(rare):'—',first(legend),display(damage),display(time)].join(' / '));
      if(wins.length!==seeds.length)failures.push(place+' · '+build+' 有未通关的回放');
      if(!paired){
        if(addition[0]===rare)rareBaseline={damage,time};
        else if(room===13 && damage<rareBaseline.damage*1.3)failures.push(build+' 的蜂群前五秒有效伤害增幅不足 30%');
        else if(room===3 && (time===null || rareBaseline.time===null || time>rareBaseline.time*.8))failures.push(build+' 的首领用时降幅不足 20%');
      }
    }
  }
  output.push('','蜂群母舰 / 构筑 / 通关 / 受伤次数 / 击破秒数（中位）');
  for(const pair of [[],...dualLegendCombos.map(([rare,legend])=>[rare,legend])]){
    const build=pair.length?[...moduleCatalog[pair[0]].roots,...pair]:[];
    const label=pair.length?pair.map(id=>moduleCatalog[id].name).join('＋'):'基础哨箭';
    const times=[],hits=[];
    for(const battleSeed of seeds){
      enterCarrierTrial(battleSeed,build);flyDockBattle();
      if(phase==='end' && p.hp>0 && boss.hp<=0 && boss.phase===2){times.push(t);hits.push(m.hurt);}
    }
    output.push(['蜂群母舰',label,times.length+'/'+seeds.length,display(median(hits)),display(median(times))].join(' / '));
    if(times.length!==seeds.length)failures.push(label+' 有未击破母舰的回放');
  }
  const standardRows=['','标准箭专属 / 舱室 / 配置 / 通关 / 清舱秒数 / 受伤 / 借势跨距 / 换位（中位）'];
  output.push('','船坞中段 / 构筑 / 通关 / 受伤次数 / 清舱秒数（中位）');
  for(const [room,builds] of [[17,[[],[0,29,31],[3,36,37],[0,3,22,26]]],[18,[[],[6,41,42],[6,0,23,25]]]]){
    const trials=[];
    for(let s=0;trials.length<seeds.length;s++){
      const map=generateChart(s,1,2,2,roomVersion),node=map.nodes.find(n=>n.room===room && n.type==='battle');
      if(node)trials.push({s,id:node.id,path:chartRoutes(map).find(trail=>trail.includes(node.id))});
    }
    function startTrial({s,id,path},build){
      authoredBossRun(s);completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);
      owned=[...build];setHealth(capacity());route=path.slice(0,path.indexOf(id));enterNode(id);
    }
    for(const build of builds){
      const times=[],hits=[];
      for(const trial of trials){
        startTrial(trial,build);flyDockBattle();
        if(phase==='end' && p.hp>0){times.push(t);hits.push(m.hurt);}
      }
      const label=build.length?build.map(id=>moduleCatalog[id].name).join('＋'):'基础哨箭';
      output.push([names[room],label,times.length+'/'+trials.length,display(median(hits)),display(median(times))].join(' / '));
      if(times.length!==trials.length)failures.push(names[room]+' · '+label+' 有未通关的回放');
    }
    for(const extra of [[],[52],[53],[52,53]]){
      const times=[],hurt=[],links=[],swaps=[];
      for(const trial of trials){
        startTrial(trial,[0,29,17,...extra]);flyDockBattle(true);
        if(phase==='end' && p.hp>0)times.push(t);
        hurt.push(m.hurt);links.push(m.momentumLinks??0);swaps.push(m.swaps??0);
      }
      const label=extra.map(id=>moduleCatalog[id].name).join('＋')||'无专属';
      standardRows.push(['标准箭专属',names[room],label,times.length+'/'+trials.length,
        ...[times,hurt,links,swaps].map(values=>display(median(values)))].join(' / '));
      if(times.length!==trials.length || (extra.includes(52) && !links.some(Boolean)) || (extra.includes(53) && !swaps.some(Boolean))){
        failures.push(names[room]+' · '+label+' 未全部通关或未触发对应专属');
      }
    }
  }
  output.push(...standardRows);
  output.push('','镜轨回廊与镜面议厅 / 构筑 / 通关 / 清舱秒数 / 背核去程 / 背核回程（中位）/ 双频与传说均触发');
  for(const room of [galleryRoom,regentRoom]){
    for(const build of [[],[18],...dualLegendCombos.map(([rare,legend])=>[...moduleCatalog[rare].roots,rare,legend])]){
      const times=[],out=[],back=[];
      const pair=dualLegendCombos.find(([rare,legend])=>build.includes(rare) && build.includes(legend));
      let paired=0;
      for(const s of seeds){
        enterMirrorTrial(s,build,room);flyMirrorBattle();
        if(phase==='end' && p.hp>0){times.push(t);out.push(m.coreShots??0);back.push(m.coreReturns??0);}
        if(pair && Number.isFinite(m.firstUse[pair[0]]) && Number.isFinite(m.firstUse[pair[1]]))paired++;
      }
      const label=build.length?build.map(id=>moduleCatalog[id].name).join('＋'):'基础哨箭';
      output.push([names[room],label,times.length+'/'+seeds.length,display(median(times)),display(median(out)),display(median(back)),pair?paired+'/'+seeds.length:'—'].join(' / '));
      if(times.length!==seeds.length || (room===regentRoom && build.includes(18) && (Math.min(...out)<=0 || Math.max(...back)>0)) ||
        (room===regentRoom && !build.length && Math.min(...back)<=0) || (room===regentRoom && pair && paired!==seeds.length))failures.push(names[room]+' · '+label+' 未达成击破或联动条件');
    }
  }
  output.push('','内核中段 / 构筑 / 通关 / 受伤次数 / 清舱秒数（中位）');
  for(const [room,bandBuild] of [[hatcheryRoom,[0,30,33]],[beaconRoom,[6,40,45]],[lockdownRoom,[3,35,37,39]]]){
    const trials=coreSeeds(room,seeds.length);
    for(const build of [[],[18],bandBuild]){
      const times=[],hurt=[];
      for(const s of trials){
        enterMirrorTrial(s,build,room);flyDockBattle();
        if(phase==='end' && p.hp>0){times.push(t);hurt.push(m.hurt);}
      }
      const label=build.length?build.map(id=>moduleCatalog[id].name).join('＋'):'基础哨箭';
      output.push([names[room],label,times.length+'/'+trials.length,display(median(hurt)),display(median(times))].join(' / '));
      if(times.length!==trials.length)failures.push(names[room]+' · '+label+' 有未通关的回放');
    }
  }
  output.push('','新传说单卡 / 同根稀有或传说 / 通关 / 实际触发 / 平均受伤 / 清舱秒数（中位）');
  for(const [rare,legend] of [[30,33],[37,39],[42,45]]){
    const barrage=legend===45,trials=barrage?coreSeeds(beaconRoom,seeds.length):seeds;
    const place=barrage?'静默阵列 · 固定九发扫射':'60 体力裂刃守卫';
    let baseline;
    for(const id of [rare,legend]){
      const build=[...moduleCatalog[id].roots,id],times=[];
      let triggered=0,hurt=0;
      for(const s of trials){
        if(barrage){enterMirrorTrial(s,build,beaconRoom);primeBellBarrage();}
        else{authoredBossRun(s);owned=build;route=chartRoutes(chart)[0].slice(0,-1);enterNode(chart.boss);}
        flyTwoHitBattle(barrage?0:288);
        if(phase==='end' && p.hp>0)times.push(t);
        if(Number.isFinite(m.firstUse[id]))triggered++;
        hurt+=m.hurt;
      }
      const time=median(times),hits=hurt/trials.length,label=moduleCatalog[id].name;
      output.push([place,label,times.length+'/'+trials.length,triggered+'/'+trials.length,display(hits),display(time)].join(' / '));
      if(times.length!==trials.length || triggered!==trials.length)failures.push(label+' 未全数通关或触发');
      if(id===rare)baseline={time,hits};
      else if(barrage?(hits>baseline.hits*.7 || time>=baseline.time*1.1):time>baseline.time*.8)failures.push(label+' 未达到主打场景的强度目标');
    }
  }
  output.push('','静默核心 / 构筑 / 通关 / 清舱秒数 / 受伤 / 穿柱充能（中位）');
  const originalPairs=dualLegendCombos.map(([rare,legend])=>[...moduleCatalog[rare].roots,rare,legend]);
  for(const build of [[],[18],...originalPairs,[0,30,33],[3,35,37,39],[6,40,45]]){
    const times=[],hurt=[],crossings=[];
    for(const s of seeds){
      enterFinaleBattle(s,build);flyDockBattle();
      if(phase==='end' && p.hp>0 && boss.hp<=0 && boss.phase===3 && m.pillarCrossings>0){
        times.push(t);hurt.push(m.hurt);crossings.push(m.pillarCrossings);
      }
    }
    const label=build.length?build.map(id=>moduleCatalog[id].name).join('＋'):'基础哨箭';
    output.push(['静默核心',label,times.length+'/'+seeds.length,display(median(times)),display(median(hurt)),display(median(crossings))].join(' / '));
    if(times.length!==seeds.length)failures.push(label+' 有未穿柱或未击破三阶段核心的回放');
  }
  output.push('','裂刃守卫 / 标截与休止符 / 通关 / 前 5 秒伤害 / 清舱秒数 / 打断兑现 / 自然到期（中位）');
  let markCutTime;
  for(const extra of [[],[24],[51],[24,51]]){
    const times=[],early=[],expired=[],opening=[];
    for(const s of seeds){
      authoredBossRun(s);voyageTunings=[51];owned=[3,6,...extra];
      route=chartRoutes(chart)[0].slice(0,-1);enterNode(chart.boss);flyTwoHitBattle(403);
      if(phase==='end' && p.hp>0)times.push(t);
      if(extra.includes(51) && !(m.restBreaks || m.restExpired))failures.push('种子 '+s+' 的休止符未兑现');
      early.push(m.restBreaks??0);expired.push(m.restExpired??0);opening.push(m.damage5);
    }
    const label=extra.map(id=>moduleCatalog[id].name).join('＋')||'前置根';
    const time=median(times);
    output.push(['裂刃守卫',label,times.length+'/'+seeds.length,display(median(opening)),display(time),display(median(early)),display(median(expired))].join(' / '));
    if(times.length!==seeds.length)failures.push(label+' 有未通关的回放');
    if(extra.length===1 && extra[0]===24)markCutTime=time;
    if(extra.length===1 && extra[0]===51 && time>markCutTime*.8)failures.push('休止符未达到单卡首领用时目标');
  }
  output.push('','箭型对照 / 舱室 / 箭型与模块 / 通关 / 回程命中 / 清舱秒数 / 受伤 / 重碾触发场数');
  for(const room of [13,regentRoom,sectorPlans[finaleSector].bossRoom]){
    for(const [arrow,extra] of [['标准',[]],['重鸣',[]],['重鸣',[56,57]]]){
      const build=[3,5,17,...extra],times=[],hits=[],hurt=[];
      let triggered=0;
      for(const s of seeds){
        if(room===13){
          authoredBossRun(s);voyageArrow=arrow;owned=[...build];
          completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);enterNode(chart.start);
        }else if(room===regentRoom)enterMirrorTrial(s,build,room,arrow);
        else enterFinaleBattle(s,build,arrow);
        setHealth(capacity());
        if(room===regentRoom)flyMirrorBattle();else flySweepBattle();
        if(phase==='end' && p.hp>0)times.push(t);
        hits.push(m.back);hurt.push(m.hurt);
        if(Number.isFinite(m.firstUse[57]))triggered++;
      }
      const buildName=arrow+'箭'+(extra.length?'＋压舱＋重碾':'');
      output.push(['箭型对照',names[room],buildName,times.length+'/'+seeds.length,display(median(hits)),display(median(times)),display(median(hurt)),extra.length?triggered+'/'+seeds.length:'—'].join(' / '));
      if(times.length!==seeds.length)failures.push(names[room]+' · '+buildName+' 有未通关的回放');
      if(room===13 && extra.length && !triggered)failures.push('蜂群卸载桥未触发重碾');
    }
  }
  output.push('','双生对照 / 场景 / 构筑 / 通关 / 秒 / 受伤 / 有效回程命中 / 分头首发 / 交错 / 合流（中位）');
  for(const [room,aimTogether] of [[13,false],[9,false],[13,true]]){
    const hive=room===13,place=hive?'蜂群卸载桥':'静默核心·单体第三阶段';
    for(const [type,extra] of [['标准',[]],['双生',[]],['双生',[54]],['双生',[55]],['双生',[54,55]]]){
      const fights=[];
      for(const s of seeds){
        const build=[3,5,17,...extra];
        if(hive){
          authoredBossRun(s);voyageArrow=type;owned=build;setHealth(capacity());
          completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);enterNode(chart.start);
        }else enterFinaleBattle(s,build,type);
        const readings=()=>[t,m.hurt,m.back,m.dividedCasts??0,m.crossHits??0,m.mergeHits??0];
        let start=hive?readings():null;
        flySweepBattle(aimTogether?3:1,()=>{if(!start && boss.phase===3)start=readings();},aimTogether);
        if(start && phase==='end' && p.hp>0)fights.push(readings().map((v,i)=>v-start[i]));
      }
      const buildName=[type+'箭',...extra.map(id=>moduleCatalog[id].name)].join('＋');
      output.push(['双生对照',place+(aimTogether?'·对齐回程':'·首跳收箭'),buildName,fights.length+'/'+seeds.length,
        ...Array.from({length:6},(_,i)=>display(median(fights.map(f=>f[i]))))].join(' / '));
      if(fights.length!==seeds.length)failures.push(place+' · '+buildName+' 有未通关的回放');
      if(hive && type==='双生' && !fights.some(f=>f[3]>0))failures.push('蜂群没有分头索敌');
      if(!hive && extra.includes(54) && !fights.some(f=>f[4]>0))failures.push('单体阶段没有触发交错');
      if(aimTogether && extra.includes(55) && fights.some(f=>!f[5]))failures.push('对齐回程后仍有蜂群回放没有触发合流');
    }
  }
  output.push('','蜂群卸载桥 · 跃标 / 召回跳数 / 构筑 / 通关 / 前 5 秒伤害 / 清舱秒数 / 单标召回 / 多标召回（中位）');
  const starGains=[];
  for(const hops of [2,4]){
    let rareDamage;
    for(const extra of [[],[46],[47],[46,47]]){
      const opening=[],times=[],singles=[],multiples=[];
      for(const s of seeds){
        authoredBossRun(s);owned=[0,3,...extra];completedRoutes=[chartRoutes(chart)[0]];
        sector=1;chart=voyageChart(sector);enterNode(chart.start);flyDockBattle(false,hops);
        if(phase==='end' && p.hp>0)times.push(t);
        opening.push(m.damage5);
        const bursts=m.starBursts??[0,0,0,0];
        singles.push(bursts[0]);multiples.push(bursts[1]+bursts[2]+bursts[3]);
        if(extra.some(id=>m.firstUse[id]===undefined))failures.push('跃标新卡未触发 · 种子 '+s+' / '+hops+' 跳 / '+extra);
      }
      const damage=median(opening),label=extra.map(id=>moduleCatalog[id].name).join('＋')||'前置根';
      output.push(['跃标对照',hops,label,times.length+'/'+seeds.length,display(damage),display(median(times)),display(median(singles)),display(median(multiples))].join(' / '));
      if(times.length!==seeds.length)failures.push(label+' 有未通过蜂群卸载桥的回放');
      if(extra.length===1 && extra[0]===46)rareDamage=damage;
      if(extra.length===1 && extra[0]===47)starGains.push(damage/rareDamage);
    }
  }
  if(Math.max(...starGains)<1.3)failures.push('群星归线在两种召回节奏下均未达到比宽轨高 30% 的密集舱前五秒伤害目标');
  output.push('','新增模块与箭型 / 场景 / 构筑 / 通关 / 前 5 秒伤害 / 清舱秒数 / 新卡实际触发场数');
  const groups=[
    ...[null,32,38,44,48,49].map(id=>[13,'标准',id]),
    ...[13,regentRoom,9].flatMap(room=>[['共振',58],['静默',59]].flatMap(([type,id])=>[[room,type,null],[room,type,id]]))
  ];
  for(const [room,type,id] of groups){
    const times=[],opening=[];let uses=0;
    for(const s of seeds){
      const build=type==='标准'?[0,3,6,17]:[3,5,17];
      if(id!==null)build.push(id);
      if(room===13){
        authoredBossRun(s);voyageArrow=type;owned=build;completedRoutes=[chartRoutes(chart)[0]];
        sector=1;chart=voyageChart(sector);enterNode(chart.start);
      }else if(room===regentRoom)enterMirrorTrial(s,build,room,type);
      else enterFinaleBattle(s,build,type);
      setHealth(capacity());
      if(room===regentRoom)flyMirrorBattle();
      else if(type==='标准')flyDockBattle(false,6);
      else flySweepBattle(type==='静默'?2:3);
      if(phase==='end' && p.hp>0)times.push(t);
      if(Number.isFinite(m.firstUse[id]))uses++;
      opening.push(m.damage5);
    }
    const buildName=type+'箭'+(id===null?'':'＋'+moduleCatalog[id].name);
    output.push(['新卡对照',names[room],buildName,times.length+'/'+seeds.length,display(median(opening)),display(median(times)),id===null?'—':uses+'/'+seeds.length].join(' / '));
    if(times.length!==seeds.length)failures.push(names[room]+' · '+buildName+' 有未通关的回放');
  }
  return {text:[...output,...failures].join('\n'),failures};
}

function runArrowComparisonRegressions(){
  function expect(ok,message){if(!ok)throw Error(message);}
  const otherKeys=['whistle-arrow.voyage.1','whistle-arrow.meta.1','whistle-arrow.random-trial.voyage.1','whistle-arrow.recall-trial.meta.1'];
  for(const key of otherKeys)localStorage.setItem(key,'保留原数据');
  expect(!$('#comparison-view').hidden && $('#compare-resume').hidden,'独立入口应直接显示配置');
  let fights=0,hiveUses=0,mirrorUses=0;
  for(const room of [13,regentRoom])for(const arrow of ['共振','静默'])for(const card of ['off','on'])for(const s of [0,1,2,3,4,5,6,7]){
    $('#compare-room').value=String(room);$('#compare-arrow').value=arrow;$('#compare-arrow').onchange();
    $('#compare-card').value=card;$('#compare-seed').value=String(s);$('#compare-start').click();
    expect(phase==='play' && n===room && voyageArrow===arrow && seed===s && health===8 && p.hp===8,'开场未按配置准备');
    expect(JSON.stringify(owned)===JSON.stringify(card==='on'?[3,5,17,comparisonCards[arrow]]:[3,5,17]),'对照底牌不同');
    expect(readVoyage().state==='ready' && trialDraft===null,'独立单场存档应可读取');
    if(s===0){
      for(let step=0;step<240;step++)tick(simulationStep);
      instruments.pause.click();instruments.panel.querySelector('[aria-controls="logbook"]').click();
      expect($('#log-title').textContent==='箭型对照战报' && !$('#route-map').textContent,'暂停应显示本场统计');
      instruments['log-close'].click();instruments.panel.querySelector('button:last-child').click();
      const saved=readVoyage(),id=voyageId;expect(!$('#compare-resume').hidden,'可继续未结束的对照');
      $('#compare-resume').click();expect(phase==='play' && t===saved.data.time && id===voyageId,'续场更换了时钟或场次');
    }
    if(room===13)flySweepBattle(arrow==='静默'?2:3);else flyMirrorBattle();
    expect(phase==='end' && p.hp>0,'对照未通关 '+[room,arrow,card,s].join('/'));
    const entry=readMeta().journal[0],r=entry.comparison;
    expect(entry.id===voyageId && entry.earned===0 && !entry.trails.length && !pendingReward && readVoyage().state==='empty','单场结算或归档异常');
    expect(validComparisonResult(r) && r.room===room && r.seconds===t && r.damage5===m.damage5,'对照统计与实战不同');
    if(card==='off')expect(r.uses===0 && r.first===null,'未配专属不能计作触发');
    if(card==='on' && room===13)expect(r.uses>0 && r.first!==null,'蜂群未观察到专属的实际触发');
    if(r.uses>0){if(room===13)hiveUses++;else mirrorUses++;}
    fights++;instruments.panel.querySelector('button:nth-child(2)').click();
  }
  expect($('#compare-rows').children.length===12,'回看应保留最近十二场');
  let exported='';const originalDownload=downloadReportText;
  try{downloadReportText=(file,text)=>{exported=file+'\n'+text;};$('#compare-export').click();}
  finally{downloadReportText=originalDownload;}
  expect(exported.includes('哨箭-箭型对照-') && exported.includes('无声折线触发') && exported.includes('前 5 秒伤害'),'导出缺少对照数据');
  $('#compare-start').click();const firstId=voyageId,firstSeed=seed,firstBuild=JSON.stringify(owned);
  p.hp=0;tick(simulationStep);expect(!readMeta().journal[0].won,'战败也应保存');
  instruments.panel.querySelector('button').click();
  expect(phase==='play' && voyageId!==firstId && seed===firstSeed && firstBuild===JSON.stringify(owned) && m.hurt===0 && t===0,'同配置重试未重置战场');
  expect(otherKeys.every(key=>localStorage.getItem(key)==='保留原数据'),'单场试玩污染了其他入口');
  const get=localStorage.getItem;
  try{
    localStorage.getItem=()=>{throw Error('storage unavailable');};
    const last=voyageId;p.hp=0;tick(simulationStep);instruments.panel.querySelector('button:nth-child(2)').click();
    expect(meta.journal[0].id===last && !$('#compare-export').disabled && saveIssue.includes('暂存'),'本地存储不可用时本页可回看与导出');
  }finally{localStorage.getItem=get;}
  newRun(0,{room:regentRoom,arrow:'共振',exclusive:true});
  expect(comparisonResult().rearReachedAt===null,'新场次应从未绕后开始');
  p.x=boss.x;p.y=boss.y-1.8;
  for(let i=0;i<240;i++)tick(simulationStep);
  a.catchRemaining=.1;input(' ',true);
  for(let i=0;i<600 && !m.comparisonUses;i++)tick(simulationStep);
  const rear=comparisonResult();
  expect(rear.rearReachedAt>0 && rear.firstUseBehind===true && rear.uses>0,'绕后共鸣首击应记录首次触发站位');
  writeVoyage();expect(restoreVoyage(readVoyage()),'带站位的镜面议厅存档应可读');
  expect(comparisonResult().rearReachedAt===rear.rearReachedAt && comparisonReadout(comparisonResult(),voyageArrow,owned).includes('领航员在背核侧'),'继续对照应保留首次绕后和触发站位');
  return fights+' 场通过 · 两箭型 × 两场景 × 两配装 × 八种子\n装备专属并实际触发 · 蜂群 '+hiveUses+'/16，镜面议厅 '+mirrorUses+'/16。已检查暂停续玩、胜败归档、同配置重试和导出。';
}

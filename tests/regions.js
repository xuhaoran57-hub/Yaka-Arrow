function runRegionalChecks(){
  let checks=0,where='',elites=0,specials=0;
  const check=(ok,message)=>{if(!ok)throw Error(where+' · '+message);checks++;};
  const formations=new Map(),affixes=new Map();
  const board=({key,id,zone},arrow='标准')=>boardTimingTrial(key,id,[],24,zone,arrow);
  const enemy=type=>es.find(e=>e.type===type && e.hp>0);
  const reload=()=>{
    draw();
    const snapshot=()=>JSON.stringify([t,wave,waveReserve,es.map(e=>[e.hp,e.region,e.guide,e.supply,e.echoNext]),shots]);
    const state=snapshot();
    check(writeVoyage(),'写入存档');
    const slot=readVoyage();
    check(slot.state==='ready' && restoreVoyage(slot),'恢复 '+slot.state+' '+phase+' 第 '+wave+' 波 '+t);
    check(snapshot()===state,'技能、增援及预警读档不漂移');
    return JSON.parse(slot.raw);
  };
  for(let i=0;i<384;i++)for(let zone=0;zone<3;zone++){
    const key=Math.imul(i,0x9e3779b1)>>>0,roster=drawBossRoster(key);
    const map=rules=>generateChart(key,zone,2,2,1,i%4===1?16:0,roster,rules);
    const current=map(24),old=map(23);
    where=[key,zone].join(' / ');
    check(!chartProblems(current).length && current.boss===old.boss,'星区航线');
    const groups=[];
    for(const d of current.nodes){
      const before=old.nodes[d.id],sample={key,zone,id:d.id};
      check(String(before.exits)===String(d.exits) && before.type===d.type && before.band===d.band &&
        before.overload===d.overload && !regionalGroupAt(zone,before.formation) && !regionalAffixTips[before.affix],'保留门、频段、超载和旧版');
      if(d.type==='elite' && !d.overload)elites++;
      if(regionalAffixTips[d.affix]){
        check(!d.overload && d.type==='elite' && regionalAffixes[zone].includes(d.affix),'区域词缀互斥');
        specials++;
        if(i%4!==1 && !affixes.has(d.affix))affixes.set(d.affix,sample);
      }
      const group=regionalGroupAt(zone,d.formation);
      if(!group)continue;
      check(regionalNames[zone][d.formation-regionalStart]===group.name && !d.scrambled && !threatFor(d,key,zone,1),'编队牌名与威胁互斥');
      if(d.type==='battle'){
        check(d.layer>=3 && !groups.includes(d.layer),'教学和同层门');
        groups.push(d.layer);
        if(i%4!==1 && !formations.has(group.name))formations.set(group.name,sample);
      }else check(d.type==='elite' && zone===1 && group.name==='反射防线','只在船坞精英编入盾卫');
      if(i%4===1)check(group.name!=='系链护航','高静默不再额外投放系链');
    }
    check(groups.length<=2,'每区至多两场特色普通战');
  }
  check(formations.size===15 && affixes.size===6 && specials/elites>.35 && specials/elites<.45,'全编队、词缀及权重 '+specials+'/'+elites);
  for(const [name,sample] of formations){
    where=name;board(sample);
    const group=regionalGroupAt(sector,encounter.formation);
    check(activeRoomTitle()===name && encounterHint().includes(group.tip) && exitSpec(currentNode(),false).hint.includes(group.tip),'门牌、抬头与解法');
    reload();
    for(let i=1;i<=2;i++){
      check(wave===i && phase==='play','波次');
      for(let step=0;step<380;step++)tick(simulationStep);
      const bad=reload();
      const actor=bad.battle.enemies.find(e=>regionalUnit(e.type));
      if(actor){actor.region.ready+=100;check(!validVoyage(bad),'拒绝伪造冷却');}
      const clear=()=>{
        for(const e of es)if(e.hp>0 && !e.relayPost){e.hp=0;regionalDamage(e);breakCoreLink(e);}
        tick(simulationStep);
        for(let j=0;j<260 && phase==='play' && es.some(e=>e.region?.blast!==undefined);j++)tick(simulationStep);
      };
      if(waveReserve.length){
        for(const e of es.filter(e=>e.hp>0 && !e.relayPost).slice(2))loseEnemyHealth(e,999,'return');
        tick(simulationStep);
      }
      for(let attempts=0;phase==='play' && wave===i && attempts<4;attempts++)clear();
      check(wave>i || phase==='end','增援过后可清场');
      if(i===1)reload();
    }
    check(phase==='end' && health>0,'可正常结算');
  }
  for(const [name,sample] of affixes){
    where=name;board(sample);
    const leader=es.find(e=>e.elite===name);
    check(leader?.region && encounterHint().includes(regionalAffixTips[name]),'词缀与提示');
    t=1.4;
    if(name==='蜂拥'){
      const bee=enemy(0),origin=regionalPoint(bee);
      enemyStep(bee,.02);
      check(dist(bee,origin)>1.45*.02,'入场加速蜂群');
    }else if(name==='回声'){
      leader.nextPath=[{x:4,y:5},{x:7,y:5}];
      t=leader.echoNext;enemyStep(leader,simulationStep);
      check(leader.replay?.start===t+mirrorWarningTime && !leader.nextPath,'精英回声先预告再回放');
    }else if(name==='分裂'){
      const before=es.length;loseEnemyHealth(leader,999,'return');check(es.length===before+2,'分裂两只');
    }else if(name==='修复'){
      loseEnemyHealth(leader,Math.ceil(leader.hp/2),'return');enemyStep(leader,simulationStep);
      check(leader.region.cast==='修复','半血修复');
    }else if(name==='相位'){
      for(let hit=0;hit<3;hit++)loseEnemyHealth(leader,1,'return');
      for(let step=0;step<1000 && !leader.region.shift;step++)tick(simulationStep);
      check(leader.region.shift,'三击且当前攻击结束后预告落点');
    }else if(name==='供能'){
      enemyStep(leader,simulationStep);check(es.some(e=>e.supply),'精英供盾');
    }
    reload();
  }
  let cleared=0,played=0;
  for(const arrow of Object.keys(arrowTypes))for(const [name,sample] of formations){
    where=arrow+'箭 · '+name;
    const modules=mixedTimingBuild.filter(id=>arrow!=='静默' || !needsJumpTarget.has(id));
    boardTimingTrial(sample.key,sample.id,modules,24,sample.zone,arrow);
    let snapshot=false;
    const won=replayTimingTrial((clock,step)=>{
      const x=rigX(Math.floor(step/650)%2?3.3:12.7);
      input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>8.18);input('s',p.y<8.02);
      if(arrowsHome())input(' ',true);
      else if(['held','wait'].includes(volleyState()) || a.hops>=4)input(' ',false);
      if(!snapshot && t>=2){
        draw();snapshot=true;
        check(validVoyage(JSON.parse(JSON.stringify(captureVoyage()))),'飞行中可保存');
      }
    });
    check(phase==='end','90 秒内可结算');played++;
    if(won)cleared++;
  }
  check(played===75,'五种箭均可进入所有编队');
  function visit(name,type){
    where=name;board(formations.get(name));t=1.4;
    return enemy(type);
  }
  let unit=visit('爆破走廊',blastBee);
  loseEnemyHealth(unit,99,'return');check(unit.region.blast===t+1,'延迟爆炸');
  reload();t+=1;stepRegionalHazards();check(!es.some(e=>e.region?.blast===t),'只爆炸一次');
  unit=visit('维修车间',medicDrone);
  const target=es.find(e=>e.type===4);
  loseEnemyHealth(target,4,'return');t=unit.region.ready;enemyStep(unit,simulationStep);
  check(unit.region.cast==='维修' && unit.until===t+1.5,'绿线维修');
  reload();unit=enemy(medicDrone);t=unit.until;enemyStep(unit,simulationStep);
  check(enemy(4).hp===enemy(4).maxHp-1,'维修加三');
  t=unit.region.ready;enemyStep(unit,simulationStep);interruptCharge(unit,false);
  t=unit.region.ready;enemyStep(unit,simulationStep);check(!unit.charge && unit.region.repairs===2,'打断仍计入两次上限');
  unit=visit('能源供应线',shieldUnit);enemyStep(unit,simulationStep);
  const protectedUnit=es.find(e=>e.supply);
  check(protectedUnit?.type===7 && protectedUnit.supply.hp===3,'装配台优先');
  loseEnemyHealth(protectedUnit,2,'return');check(protectedUnit.supply.hp===1 && protectedUnit.hp===protectedUnit.maxHp,'先扣供盾');
  reload();loseEnemyHealth(enemy(shieldUnit),99,'return');check(!enemy(7).supply,'击破电源立即撤盾');
  unit=visit('磁轨封锁',railGun);enemyStep(unit,simulationStep);
  check(unit.region.cast==='磁轨' && unit.until-t>=.8,'磁轨预警');reload();
  unit=enemy(railGun);interruptCharge(unit,false);check(!unit.charge && !shots.length,'截频取消发射');
  unit=visit('过载反应堆',absorber);
  check(!m.coreLink,'过载不叠开场双发');
  for(let i=0;i<4;i++)loseEnemyHealth(unit,1,'return');
  ventAbsorber();check(unit.region.hits===2,'主动收箭泄能');
  for(let i=0;i<4;i++)loseEnemyHealth(unit,1,'return');
  check(unit.region.cast==='过载' && unit.region.hits===6 && unit.until-t>=1.19,'六次命中后预警');
  reload();unit=enemy(absorber);
  const partner=es.find(e=>e!==unit && dist(e,unit)<=3.5),hp=partner.hp;
  interruptCharge(unit,false);
  check(partner.hp===hp-4 && !unit.charge && unit.region.ready===t+5,'过载截频反伤与冷却');
  unit=visit('过载反应堆',absorber);
  for(let i=0;i<6;i++)loseEnemyHealth(unit,1,'return');
  t=unit.until;enemyStep(unit,simulationStep);
  check(shots.length===8 && !unit.region.hits,'八发环形弹');reload();
  unit=visit('相位追猎',phaseUnit);enemyStep(unit,simulationStep);
  const goal=unit.region.shift;check(goal && goal.at>t,'落点预警');reload();
  unit=enemy(phaseUnit);t=goal.at;enemyStep(unit,simulationStep);
  check(!unit.region.shift && dist(unit,goal)<.01,'短距转移');
  unit=visit('共振网络',pulseNode);enemyStep(unit,simulationStep);
  check(unit.region.cast==='共振','共振连线');loseEnemyHealth(es[unit.region.link],99,'return');
  check(!unit.charge && !unit.region.cast,'拆掉一端取消脉冲');
  unit=visit('回声炮阵',echoGun);launch();
  check(unit.region.cast==='回声炮' && dist(p,unit.region.aim)===0,'发箭位置锁定');reload();
  function finale(key,rules=24){
    if(rules>=25)boardTimingTrial(key,0,[],rules,finaleSector);
    else{
      newRun(key,undefined,0,true,rules);passDoor(hallDoors[0]);
      completedRoutes=Array.from({length:3},(_,i)=>chartRoutes(voyageChart(i))[0]);
      sector=finaleSector;chart=voyageChart(sector);route=[];setHealth(4);enterNode(chart.start);
    }
    afterReward();
    check(!chartProblems(chart).length && hallDoors.length===2 && !forecastKind(chart,currentNode()),'可选守卫不收费探路');
    check(exitSpec(chart.nodes[2],false).status.includes('15') && !exitSpec(chart.nodes[2],false).status.includes('稀有'),'守卫门牌');
    check(exitSpec(chart.nodes[2],false).status.includes('回复 '+(rules>=29?3:1)),'门牌回复量随开局规则变化');
  }
  where='终局';
  const old=generateChart(1,3,2,2,1,0,drawBossRoster(1),23);
  check(!chartProblems(old).length && chartRoutes(old).length===1 && old.nodes.length===2,'旧版直达');
  finale(1);passDoor(findDoor(1));reload();
  check(!!boss && chartProgress(chart,currentNode()).total===25,'直达终局');
  finale(1);const before=runEchoes,life=health;
  passDoor(findDoor(2));reload();
  check(es.length===3 && !boss && n===sentinelRoom && chartProgress(chart,currentNode()).total===26,'终局三人组');
  t=2.2;unit=enemy(sentinel);enemyStep(unit,simulationStep);
  check(unit.region.cast==='突进','先冲刺');t=unit.until;enemyStep(unit,simulationStep);
  check(unit.dash>t,'开始冲刺');
  t=unit.region.ready;enemyStep(unit,simulationStep);enemyStep(enemy(executor),simulationStep);
  check(unit.region.cast==='棱射' && enemy(executor).region.cast==='执行','执行与折射预警');reload();
  unit=enemy(sentinel);t=unit.until;enemyStep(unit,simulationStep);
  check(shots.length===5 && shots.filter(s=>s.prismTurn).length===1,'扇射只有中央弹折射');reload();
  loseEnemyHealth(enemy(energyPrism),99,'return');
  check(!shots.some(s=>s.prismTurn),'击破棱镜取消尚未发生的转向');
  for(const e of es)e.hp=0;
  tick(simulationStep);
  check(pendingReward?.kind==='notice' && health===life+1 && runEchoes===before+15,'守卫即时奖励');
  check(writeVoyage() && restoreVoyage(readVoyage()),'守卫结算续档');afterReward();
  check(hallDoors.length===1 && findDoor(1) && runEchoes===before+15 && health===life+1,'支线仅结算一次');
  passDoor(findDoor(1));reload();
  check(boss && route.join()==='0,2,1' && chartProgress(chart,currentNode()).step===26,'守卫后进入首领');
  finale(2);passDoor(findDoor(2));
  p.hp=0;tick(simulationStep);
  check(!pendingReward && !readVoyage().data && route.join()==='0,2','守卫战败结束航次，不进入首领');
  for(const [rules,missing,gain] of [[28,3,1],[29,3,3],[29,1,1],[29,0,0]]){
    finale(3,rules);
    const start=capacity()-missing,echoes=runEchoes;
    setHealth(start);passDoor(findDoor(2));reload();
    finish();
    check(health===start+gain && runEchoes===echoes+15 &&
      pendingReward.text.includes(gain?'回复 '+gain+' 体力':'体力已满'),'守卫按缺血量结算 '+rules+'/'+missing);
    check(writeVoyage() && restoreVoyage(readVoyage()),'守卫奖励可续档');
    afterReward();passDoor(findDoor(1));
    check(boss && p.hp===start+gain && runEchoes===echoes+15,'进入最终战只发一次奖励');
  }
  finale(3,29);setHealth(2);
  const directEchoes=runEchoes;passDoor(findDoor(1));
  check(boss && p.hp===2 && runEchoes===directEchoes,'直达不发守卫奖励');
  finale(3,29);
  const failureEchoes=runEchoes;passDoor(findDoor(2));p.hp=0;finish();
  check(health===0 && runEchoes===failureEchoes && !pendingReward && !readVoyage().data,'守卫失败不发奖励');
  return checks+' 项通过 · 384 个种子、15 种区域编队、6 个词缀（'+specials+'/'+elites+'）、五箭实战通关 '+cleared+'/'+played+'、技能与反制、战斗续档和两条终局路线';
}

// Compare the same doors, both travel directions and the same starting HP.
// Fixed test decks keep this independent of the private playtest archive.
function runRegionalBalanceChecks(){
  const decks=[
    ['成型',timingCards('跃频、加速箭、穿甲尖、余锋、超频、穿甲尖、远渡、永鸣、回旋、长链、返刃、标频、穿甲尖、雪崩、加速箭、返刃、轻步'),'fork'],
    ['混合',mixedTimingBuild,null]
  ];
  const samples=[];
  for(let i=0;i<512 && samples.length<96;i++){
    const key=i===0?2696513289:Math.imul(i,0x9e3779b1)>>>0;
    const grid=rules=>generateChart(key,2,2,2,1,0,drawBossRoster(key),rules);
    const before=grid(23),after=grid(24);
    for(const d of before.nodes){
      if(d.type!=='battle' || d.layer<2 || ![1,3,4,5,6,7,8,9].includes(d.formation) || threatFor(d,key,2,1))continue;
      samples.push({key,id:d.id,group:regionalGroupAt(2,after.nodes[d.id].formation)?.name});
      if(samples.length===96)break;
    }
  }
  if(samples.length!==96)throw Error('未找到足够的内核对照舱');
  const rows=['内核普通战斗 · 同种子同舱位 · 每种配装每版 96 舱 × 两个方向'];
  for(const [name,cards,refit] of decks)for(const rules of [23,24]){
    const results=[];
    for(const {key,id,group} of samples)for(const direction of [0,1]){
      boardTimingTrial(key,id,cards,rules,2,'标准',refit);setHealth(6);
      if(!m.core || encounter.threat || encounter.type!=='battle')throw Error('内核战斗样本失配 '+[key,id]);
      let home,park,last=-Infinity;
      for(let step=0;phase==='play' && step*simulationStep<100;step++){
        const x=rigX((direction+Math.floor(step/650))%2?3.3:12.7);
        input('a',p.x>x+.08);input('d',p.x<x-.08);
        input('w',p.y>8.1+.08);input('s',p.y<8.1-.08);
        const state=volleyState();
        if(state==='wait')park??=t;else park=null;
        if(arrowsHome()){
          home??=t;
          if(t-last>=1 && (last===-Infinity || t-home>=.2)){input(' ',true);last=t;}
        }else home=null;
        if(state==='held' || (state==='out' && a.hops>=4) ||
          (state==='wait' && t-park>=(has(moduleEffects.hoverBoost)?.4:.08)))input(' ',false);
        tick(simulationStep);
      }
      if(phase!=='end')throw Error('战斗超时 '+[key,id,name,rules,direction]);
      results.push({group,won:p.hp>0,clean:p.hp>0 && m.hurt===0});
    }
    const changed=results.filter(r=>r.group);
    const clean=list=>list.filter(r=>r.clean).length+'/'+list.length;
    rows.push(name+' · 规则 '+rules+' · 通关 '+results.filter(r=>r.won).length+'/'+results.length+
      ' · 无伤 '+clean(results)+' · 替换位置无伤 '+clean(changed));
    if(rules===24)for(const group of regionalNames[2]){
      rows.push('　'+group+' · 无伤 '+clean(changed.filter(r=>r.group===group)));
    }
  }
  return rows.join('\n');
}

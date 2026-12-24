// Rule 27. Tasks belong to a voyage. Combat timers and pending hits belong to a battle.
const awakeningTasks={
  fork:{goal:3,task:'单次去程达到五跳',cooldown:7,effect:'每逢第 5 跳的倍数，分裂至多 3 枚星箭，每枚 1.5 点'},
  relay:{goal:3,task:'同趟回程引爆两枚标记',cooldown:7,effect:'同趟回程引爆第三枚标记时，向附近至多 3 敌扩散 1.5 点'},
  trace:{goal:3,task:'主动收箭穿伤两敌',cooldown:8,effect:'双穿后生成第二条回声轨迹，0.3 秒后沿线穿击至多 3 敌，各 1.5 点'},
  counter:{goal:3,task:'打断蓄力',cooldown:6,effect:'每两次打断在目标周围震荡，至多 3 敌各受 1.5 点'},
  twins:{goal:3,task:'双箭交汇命中同一目标',cooldown:7,effect:'双箭交汇时沿连线切割至多 4 敌，各 1.5 点'},
  rhythm:{goal:8,task:'完美接箭',cooldown:8,effect:'三连完美接箭储存 4 层，每层追加 1.5 点，首次三连获得无敌'}
};
function awakeningOpen(area,layer,history){
  return area===2 || area===finaleSector || area===relaySector && (layer>=7 || history.awakenedBy==='task');
}
function canAwaken(){
  return bossRulesVersion<27 || awakeningOpen(sector,currentNode()?.layer??0,rewardHistory);
}
function taskProgress(id){
  const spec=awakeningTasks[id];
  const steps=rewardHistory.refit===id?rewardHistory.awakeningSteps??0:0;
  return spec.task+' '+steps+'/'+spec.goal;
}
function taskText(id){
  if(sector===2 || sector===finaleSector)return '装满 4 件不同的适配模块即可觉醒。';
  return '中继站 · '+taskProgress(id)+'。满 4 件后累计，整备舱保底。';
}
function taskHint(){
  const id=rewardHistory.refit;
  if(!preferences.hints || sector!==relaySector || !id || canAwaken() || growthCards(id).length<4)return '';
  return '觉醒 · '+taskProgress(id)+'。';
}
function checkAwakening(){
  const id=rewardHistory.refit;
  if(bossRulesVersion<27 || !id || rewardHistory.awakenedBy || refitRank(id)!==3)return;
  rewardHistory.awakenedBy=sector===relaySector?'prep':'late';
  recordTrialGrowth();
  announceRefit(id,true);
  sound.effect('forgeAwake');
}
function practiceRefit(id){
  if(bossRulesVersion<27 || sector!==relaySector || !m.sortie || !activeRefit(id) ||
     canAwaken() || growthCards(id).length<4)return;
  const task=awakeningTasks[id],steps=(rewardHistory.awakeningSteps??0)+1;
  rewardHistory.awakeningSteps=steps;
  if(steps<task.goal){
    if(t<4.2 && !m.lessonUntil)navigationHint.textContent=encounterHint();
    fx.push({...regionalPoint(p),msg:'觉醒 '+steps+'/'+task.goal,end:t+.65});return;
  }
  rewardHistory.awakenedBy='task';
  m.sortie.awakeAt=t;
  if(t<4.2 && !m.lessonUntil)navigationHint.textContent=encounterHint();
  recordTrialGrowth();
  logs.push('中继站 L'+currentNode().layer+' · '+refitStyle(id)+'觉醒 · '+task.task);
  $('#records').textContent=logs.join('\n');
  announceRefit(id,true);awakeningFlash(id);
}
function awakened(id){
  return bossRulesVersion>=27 && activeRefit(id) && refitRank(id)===3;
}
function validAwakening(data){
  const h=data.rewardHistory,steps=h?.awakeningSteps,by=h?.awakenedBy;
  if(steps===undefined && by===undefined)return true;
  if(!(data.bossRulesVersion>=27) || !Object.hasOwn(awakeningTasks,h.refit) ||
     ![relaySector,2,finaleSector].includes(data.sector))return false;
  const goal=awakeningTasks[h.refit].goal;
  if(steps!==undefined && (!Number.isInteger(steps) || steps<1 || steps>goal))return false;
  if(by==='task')return steps===goal;
  if(steps===goal)return false;
  return by===undefined || by==='prep' && (data.sector!==relaySector || data.route?.length>=7) ||
    by==='late' && data.sector!==relaySector;
}
function drawAwakening(){
  const state=awakeningStatus();
  if(state?.tier===3){
    drawAwakeCore(state);
    drawFinaleEffects(state);
  }
  return state;
}

// Each pick equips a different action. The same eligibility check guards retunes,
// the long-line trade and loading a saved build.
const evolutionStages=['操作进化','流派联动','终局进化'];
const evolvedSkills={
  sweep:['穿云回响','主动回程双穿后，0.35 秒后沿原线再扫一次，至多 4 敌各受 2 点。','trace'],
  jump:['跃迁增幅','第 4 跳亮环，0.55 秒内主动收箭，回程首个命中 +4。','fork'],
  focus:['印记共振','主动回程切过紫色连线可同时引爆两端的印记，每发一对。','relay'],
  cut:['趁隙追击','打断后 1 秒内主动收箭，沿途最多消 2 弹，回程首击 +3。','counter'],
  armor:['保险回路','每战首次扣血清除周身 3 格敌弹，移速提高 30%，持续 1.6 秒。','armor'],
  tempo:['精准回路','连续两次完美接箭蓄能，下次主动收箭清除周身 3 格内最多 4 弹。','rhythm'],
  straight:['直线穿击','去程同发第二次主命中追加 2 点。','fork'],
  spark:['跃标共振','强化跳击中带标目标储存能量，主动收箭首击 +3。','relay'],
  leap:['长链脉冲','去程第 5 跳发出脉冲，消除目标附近 2 格内最多 3 弹。','fork'],
  seal:['余印追袭','完美接箭后的主动回程首次命中带标目标，追加 3 点。','relay'],
  riposte:['截频接力','打断蓄力后，下一次去程主命中追加 3 点。','counter'],
  echo:['交错回响','主动双穿后在第二个目标附近 3 格内清除最多 3 弹。','trace'],
  duet:['并弦','双箭去程击中同一目标时，第二箭追加 3 点。','twins'],
  beat:['共鸣追击','完美接箭后，去程首次主命中追加 2 点。','rhythm'],
  dash:['回航加速','主动收箭获得 1 秒加速，移速提高 25%，冷却 4 秒。','trace'],
  shelter:['共鸣掩护','完美接箭时震散周围 2 格内最多 2 弹，冷却 3 秒。','armor'],
  core:['星核贯穿','强化收箭击中首领或精英的破绽 +6。躲开锁定后 1 秒内，本发已命中它时松手也可触发一次。','fork'],
  breach:['破绽回斩','主动回程命中处于破绽的首领或精英，伤害 +4。','trace'],
  hunt:['破阵追击','完美接箭后，首次去程主命中首领或精英追加 3 点。','rhythm'],
  pierce:['穿甲锁定','去程命中首领或精英的破绽，伤害 +4。','counter'],
  guard:['终曲屏障','与首领或精英交战时，主动收箭清除周身 3 格内最多 3 弹，冷却 5 秒。','armor']
};
const evolutionPools=[
  ['sweep','jump','focus','cut','tempo','armor','straight'],
  ['spark','leap','seal','riposte','echo','duet','beat','dash','shelter'],
  ['core','breach','hunt','pierce','guard']
];
function evolutionInfo(id){
  return bossRulesVersion>=27?evolvedSkills[id]:evolutions[id];
}
function fitsEvolution(id,build,arrow,chosen){
  const chain=arrow!=='静默' && build.includes(0),long=build.includes(18);
  if(['jump','leap','spark'].includes(id) && !chain)return false;
  if(['focus','spark','seal'].includes(id) && !build.includes(3))return false;
  if(['cut','riposte'].includes(id) && !build.includes(6))return false;
  if(long && ['jump','cut','sweep','focus','spark','seal','echo','core','breach'].includes(id))return false;
  if(id==='straight')return long;
  if(id==='duet')return arrow==='双生';
  if(id==='core')return chosen.some(k=>['jump','cut','spark'].includes(k));
  return true;
}
function stagedOptions(){
  const stage=evolutionStops.indexOf(sector),chosen=rewardHistory.evolutions??[];
  if(stage<0 || chosen.length!==stage)return [];
  const available=evolutionPools[stage].filter(k=>fitsEvolution(k,owned,voyageArrow,chosen));
  const order=shuffledBy(chartRandom(seed^0x458b024a,sector,stage),available);
  const preferred={fork:'jump',trace:'sweep',relay:'focus',twins:'sweep',counter:'cut',rhythm:'tempo'};
  const main=stage===0?[preferred[rewardHistory.refit],'jump','focus','cut','sweep','straight','tempo']:
    stage===1?['spark',...order.filter(k=>evolvedSkills[k][2]===rewardHistory.refit),'leap','seal','riposte','echo','beat']:
    ['core',...order.filter(k=>evolvedSkills[k][2]===rewardHistory.refit),'breach','hunt','pierce'];
  const support=['armor','tempo','shelter','dash','guard'];
  const first=main.find(k=>available.includes(k));
  const third=order.find(k=>support.includes(k) && k!==first);
  const rest=order.filter(k=>k!==first && k!==third);
  const second=rest.find(k=>!support.includes(k))??rest[0];
  return [first,second,third];
}
const evolved=id=>bossRulesVersion>=27 && m.sortie && rewardHistory.evolutions?.includes(id);
function perkCue(id,at){
  cueBurst('minor',at,.38,{ink:'#cba4ff'});
  const stats=m.sortie.procs??={};
  stats[id]=(stats[id]??0)+1;
  fx.push({...regionalPoint(at),msg:evolvedSkills[id][0],end:t+.55});
}
// Count activations when the effect fires, and only book HP actually lost when it lands.
function recordEvolutionDamage(id,lost){
  if(bossRulesVersion<29 || !(lost>0))return;
  const damage=m.sortie.skillDamage??={};
  damage[id]=roundDamage((damage[id]??0)+lost);
}
function splitEvolutionDamage(parts,lost){
  if(!(lost>0))return;
  // Stacked bonuses share the incremental loss. Round cumulative shares so no cent is counted twice.
  const total=parts.reduce((sum,[,points])=>sum+points,0);
  let weight=0,credited=0;
  for(const [id,points] of parts){
    weight+=points;
    const share=roundDamage(lost*weight/total);
    recordEvolutionDamage(id,roundDamage(share-credited));
    credited=share;
  }
}
function battleEvolutionStats(){
  return Object.fromEntries((rewardHistory.evolutions??[]).map(id=>[evolvedSkills[id][0],{
    triggers:m.sortie.procs?.[id]??0,damage:m.sortie.skillDamage?.[id]??0
  }]));
}
function evolutionTotal(name){
  const totals=voyageStats.evolutionStats??={};
  return totals[name]??={triggers:0,damage:0};
}
function collectEvolutionStats(){
  const battle=battleEvolutionStats();
  for(const [name,row] of Object.entries(battle)){
    const total=evolutionTotal(name);
    total.triggers+=row.triggers;
    total.damage=roundDamage(total.damage+row.damage);
  }
  return battle;
}
function evolutionStatsText(stats){
  return '进化贡献 · '+Object.entries(stats).map(([name,row])=>
    name+' '+row.triggers+' 次'+(supportEvolutionNames.includes(name)?'':'（伤害 '+row.damage+'）')).join(' / ');
}
function perkPulse(at,radius,count){
  const cleared=clearNearbyShots(at,radius,count,true);
  for(const shot of cleared)arrowImpact(shot,'echo');
  frequencyPulse(at,1.8,'#79ffdd');
}
function evolutionCatch(){
  const s=m.sortie;
  if(evolved('tempo') && catchStreak===2 && !s.charged){
    s.charged=true;fx.push({...regionalPoint(p),msg:'精准回路 · 已蓄能',end:t+.6});
  }
  if(evolved('shelter') && !(s.shelter>t)){
    s.shelter=t+3;perkPulse(p,2,2);perkCue('shelter',p);
  }
}
function evolutionCut(){
  if(evolved('cut'))m.sortie.cutUntil=t+1;
  if(evolved('riposte'))m.sortie.riposte=true;
}
function evolutionOutbound(arrow,e,hop,boost){
  if(evolved('core') && (e===boss || es[m.sortie.leader]===e))a.coreContact=true;
  if(hop===4 && evolved('jump') && !a.jumpUntil){
    a.jumpUntil=t+.55;fx.push({...regionalPoint(e),msg:'跃迁 · 收箭',end:a.jumpUntil});
  }
  if(hop===5 && evolved('leap') && !a.leap){
    a.leap=true;perkPulse(e,2,3);perkCue('leap',e);
  }
  if(boost && evolved('spark') && e.knot>t)m.sortie.spark=true;
}
function evolutionRecall(arrow){
  if(!arrow.deliberate || a.perkRecall)return;
  a.perkRecall=true;
  const s=m.sortie;
  if(evolved('jump') && a.jumpUntil>=t)a.empowered='jump';
  if(s.spark && evolved('spark'))a.spark=true;
  if(evolved('cut') && s.cutUntil>=t){a.empowered='cut';a.cancelShots=2;delete s.cutUntil;}
  if(s.charged && evolved('tempo')){delete s.charged;perkPulse(p,3,4);perkCue('tempo',p);}
  if(evolved('dash') && !(s.dashReady>t)){s.dashReady=t+4;perkCue('dash',p);}
  if(evolved('guard') && !(s.guardReady>t) && es.some(e=>e.hp>0 && (e.boss || e.elite))){
    s.guardReady=t+5;perkPulse(p,3,3);perkCue('guard',p);
  }
}
// A solo boss may offer no bounce target. A clean dodge opens one timed release,
// including when the arrow is hovering. Both ways to pierce share the same hit.
function releaseCore(){
  const s=m.sortie;
  if(!(s.coreUntil>t) || !a.coreContact || a.paidSkills?.includes('core'))return;
  const e=boss??es[s.leader];
  if(!(e?.breach>t) || e.hp<=0 || e.ward || e.shieldUntil>t)return;
  const before=e.hp;
  recordEvolutionDamage('core',loseEnemyHealth(e,6,'core'));
  if(e.hp>=before)return;
  delete s.coreUntil;
  (a.paidSkills??=[]).push('core');
  recordArrowRay(a.x,a.y,e,'starRay');perkCue('core',e);
}
function evolutionBonus(e,arrow,kind,parts){
  const strong=e.boss || e.elite;
  let total=0;
  const add=(id,n)=>{
    if(!evolved(id) || a.paidSkills?.includes(id))return;
    if(id==='core')delete m.sortie.coreUntil;
    (a.paidSkills??=[]).push(id);total+=n;parts?.push([id,n]);perkCue(id,e);
  };
  if(kind==='return'){
    if(!arrow.deliberate)return 0;
    if(a.empowered)add(a.empowered,a.empowered==='jump'?4:3);
    if(a.spark){add('spark',3);delete m.sortie.spark;}
    if(arrow.resonant && e.knot>t)add('seal',3);
    if(strong && e.breach>t){
      add('breach',4);
      if(a.empowered || a.spark)add('core',6);
    }
  }else{
    if(evolved('straight')){
      a.straightHits=(a.straightHits??0)+1;
      if(a.straightHits===2)add('straight',2);
    }
    if(m.sortie.riposte && !a.paidSkills?.includes('riposte')){
      delete m.sortie.riposte;add('riposte',3);
    }
    if(arrow.resonant){add('beat',2);if(strong)add('hunt',3);}
    if(strong && e.breach>t)add('pierce',4);
    if(twinArrow && (arrow===a?twinArrow:a).visited?.has(e))add('duet',3);
  }
  return total;
}
function linkedMarks(){
  const marked=live().filter(e=>e.knot>t && !(e.shieldUntil>t) && !e.prism && !e.part && !e.pillar && !reflectsArrow(e));
  let pair,range=5;
  for(let i=0;i<marked.length;i++)for(let j=i+1;j<marked.length;j++){
    const gap=dist(marked[i],marked[j]);
    if(gap<=range){range=gap;pair=[marked[i],marked[j]];}
  }
  return pair;
}
function crossesSeal(from,to,u,v){
  const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  return side(u,v,from)*side(u,v,to)<=0 && side(from,to,u)*side(from,to,v)<=0 &&
    Math.max(Math.min(from.x,to.x),Math.min(u.x,v.x))<=Math.min(Math.max(from.x,to.x),Math.max(u.x,v.x)) &&
    Math.max(Math.min(from.y,to.y),Math.min(u.y,v.y))<=Math.min(Math.max(from.y,to.y),Math.max(u.y,v.y));
}
function evolutionSweep(from,arrow){
  if(!arrow.deliberate)return;
  if(a.cancelShots>0)shots=shots.filter(b=>{
    if(!a.cancelShots || b.reflected || segmentDistance(b,from,arrow)>.75)return true;
    a.cancelShots--;arrowImpact(b,'echo');return false;
  });
  if(!evolved('focus') || a.sealCut)return;
  const pair=linkedMarks();
  if(!pair || !crossesSeal(from,arrow,...pair))return;
  a.sealCut=true;
  const hits=pair.map(e=>2+consumeMark(e,true));
  for(const [i,e] of pair.entries()){
    recordEvolutionDamage('focus',loseEnemyHealth(e,hits[i]));arrowImpact(e,'detonate');
  }
  countReturnMarks(2,pair[0]);perkCue('focus',arrow);
}
function evolutionPierce(arrow,enemy){
  if(!arrow.deliberate)return;
  if(arrow.passes===1 && evolved('sweep'))arrow.echoFrom=regionalPoint(arrow);
  if(arrow.passes!==2 || a.piercedTwice)return;
  a.piercedTwice=true;
  if(evolved('sweep') && arrow.echoFrom){
    (m.sortie.echoes??=[]).push({from:arrow.echoFrom,to:regionalPoint(arrow),at:t+.35});
    perkCue('sweep',enemy);
  }
  if(evolved('echo')){perkPulse(enemy,3,3);perkCue('echo',enemy);}
}
function tickEvolutions(){
  const s=m.sortie;
  while(s.echoes?.length && s.echoes[0].at<=t){
    const {from,to}=s.echoes.shift();
    recordArrowRay(from.x,from.y,to,'starRay');
    const hits=live().filter(e=>refitTarget(e) && segmentDistance(e,from,to)<.85);
    for(const e of hits.slice(0,4)){recordEvolutionDamage('sweep',loseEnemyHealth(e,2));arrowImpact(e,'echo');}
  }
}
function evolutionSpeed(){
  const s=m.sortie;
  if(s.armorUntil>t)return 1.3;
  return s.dashReady>t+3?1.25:1;
}
function recallCharged(){
  return a.jumpUntil>t || m.sortie.cutUntil>t || m.sortie.charged || m.sortie.spark || (a.coreContact && m.sortie.coreUntil>t);
}
function drawEvolutions(){
  if(!preferences.hints)return;
  if(evolved('focus') && !a.sealCut){
    const pair=linkedMarks();
    if(pair)line(pair[0].x,pair[0].y,pair[1].x,pair[1].y,'#eda1ff',.06);
  }
  if(recallCharged())dial(p.x,p.y,.77,'#ffdb70');
  for(const e of m.sortie.echoes??[])line(e.from.x,e.from.y,e.to.x,e.to.y,'#75dacf',.055);
}

function validSkillState(data){
  const b=data.battle,s=b.metrics.sortie,perks=data.rewardHistory.evolutions??[];
  const hasSkill=k=>perks.includes(k);
  const time=(v,limit)=>Number.isFinite(v) && v>=0 && v<=data.time+limit+1e-6;
  const point=q=>q && Number.isFinite(q.x) && Number.isFinite(q.y) && Math.abs(q.x)<=20 && Math.abs(q.y)<=14;
  for(const [key,id,limit] of [['dashReady','dash',4],['guardReady','guard',5],['shelter','shelter',3],
    ['armorUntil','armor',1.6],['cutUntil','cut',1],['coreUntil','core',1]]){
    if(s[key]!==undefined && (!hasSkill(id) || !time(s[key],limit)))return false;
  }
  for(const [key,id] of [['riposte','riposte'],['charged','tempo'],['spark','spark']]){
    if(s[key]!==undefined && (!hasSkill(id) || s[key]!==true))return false;
  }
  if(s.procs!==undefined && (!s.procs || typeof s.procs!=='object' || Array.isArray(s.procs) ||
     !Object.entries(s.procs).every(([k,v])=>hasSkill(k) && Number.isSafeInteger(v) && v>0 && v<=1e6)))return false;
  if(s.skillDamage!==undefined && (data.bossRulesVersion<29 || !s.skillDamage || typeof s.skillDamage!=='object' ||
    Array.isArray(s.skillDamage) || !Object.entries(s.skillDamage).every(([id,value])=>hasSkill(id) && s.procs?.[id]>0 &&
      value>0 && validEvolutionDamage(evolvedSkills[id][0],value))))return false;
  if(s.echoes!==undefined && (!hasSkill('sweep') || !Array.isArray(s.echoes) || s.echoes.length>32 ||
    !s.echoes.every(e=>point(e?.from) && point(e.to) && time(e.at,.35) && e.at>=data.time)))return false;
  for(const f of [b.arrow,b.twinArrow].filter(Boolean)){
    if(f.echoFrom!==undefined && (!hasSkill('sweep') || !point(f.echoFrom)))return false;
  }
  const flight=b.arrow;
  if(!flight || (flight.jumpUntil!==undefined && (!hasSkill('jump') || !time(flight.jumpUntil,.55))) ||
    (flight.cancelShots!==undefined && (!hasSkill('cut') || ![0,1,2].includes(flight.cancelShots))) ||
    (flight.empowered!==undefined && (!['jump','cut'].includes(flight.empowered) || !hasSkill(flight.empowered))) ||
    (flight.paidSkills!==undefined && (!Array.isArray(flight.paidSkills) || !flight.paidSkills.every(hasSkill) ||
      new Set(flight.paidSkills).size!==flight.paidSkills.length)))return false;
  for(const [key,id] of [['leap','leap'],['spark','spark'],['sealCut','focus'],['coreContact','core'],['crossed'],['traced'],['piercedTwice'],['perkRecall']]){
    if(flight[key]!==undefined && (flight[key]!==true || id && !hasSkill(id)))return false;
  }
  return ['straightHits','relayMarks'].every(k=>flight[k]===undefined ||
    Number.isSafeInteger(flight[k]) && flight[k]>=0 && flight[k]<=1e6);
}

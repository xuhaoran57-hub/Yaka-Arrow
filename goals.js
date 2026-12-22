// Keep the same UTC+8 calendar as the daily challenge. A period only keeps
// the first three distinct clears or voyages, even when a checkpoint is replayed.
function dutyPeriods(now=Date.now()){
  const day=dailyDate(todayDailySeed(now));
  const monday=new Date(day+'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
  return {day,week:monday.toISOString().slice(0,10)};
}
const dutyStyles={
  day:['星雨','#91f7ff'],week:['月轮','#f9cbff'],
  path:['曙光','#ffdc7b'],atlas:['极昼','#b3ffab'],technique:['五色弧','#ffd6fb']
};
const arrowTasks={
  标准:['在普通舱完成一次主动双穿',row=>row.sweeps>=1],
  双生:['同舱两次分头首发',row=>row.dividedCasts>=2],
  重鸣:['同舱主动回程击破两名敌人',row=>row.returnKills>=2],
  共振:['同舱完成两次完美接箭',row=>row.catches>=2],
  静默:['同一发去程贯穿两名敌人',row=>row.lineHits>=2]
};
function arrowTaskCount(){
  return Object.keys(arrowTasks).filter(key=>archiveFacts.has('technique/'+key)).length;
}
function atlasProgress(){
  const collected=sectorPlans.filter((_,zone)=>!missingSteps(zone).length);
  return '星区收藏 '+collected.length+'/4 · '+(collected.length===4?'极昼已入衣柜':
    '待收集 '+sectorPlans.filter(plan=>!collected.includes(plan)).map(plan=>plan.name).join('、'));
}
// Only completed full-length voyages can enter the lifetime table. Keep it with
// the settlement receipt, independent of the twelve recent journal entries.
function recordCandidate(entry){
  if(!entry?.won || !entry.stats || entry.stats.partial || !['S','A','B'].includes(entry.grade) ||
    entry.grade!==voyageGrade(entry.stats,true) || entry.trails.length!==voyageOrder(entry.bossRulesVersion).length || entry.dockLayout!==2 ||
    entry.coreLayout!==2 || entry.roomVersion!==1)return null;
  if(!entry.trails.every((trail,i)=>{
    const map=generateChart(entry.seed,voyageOrder(entry.bossRulesVersion)[i],2,2,1,entry.silenceLevel??0,entry.bossRoster,entry.bossRulesVersion);
    return validChartTrail(map,trail) && trail.at(-1)===map.boss;
  }))return null;
  return {id:entry.id,grade:entry.grade,seconds:entry.elapsed,arrow:entry.arrow,seed:entry.seed};
}
function bestTable(saved,journal){
  const table={};
  if(!archiveEnabled)return table;
  if(!saved){
    for(const entry of journal)updateBest(table,entry);
    return table;
  }
  for(const [key,score] of Object.entries(saved)){
    if(String(Number(key))===key && validSilence(Number(key)) && typeof score?.id==='string' &&
      ['S','A','B'].includes(score.grade) && Object.hasOwn(arrowTypes,score.arrow) &&
      Number.isSafeInteger(score.seconds) && score.seconds>=0 && Number.isInteger(score.seed) && score.seed>=0 && score.seed<=0xffffffff)table[key]=score;
  }
  return table;
}
function updateBest(table,entry){
  const score=recordCandidate(entry),level=entry.silenceLevel??0,old=table[level];
  if(!score || (old && ('SAB'.indexOf(old.grade)<'SAB'.indexOf(score.grade) ||
    (old.grade===score.grade && old.seconds<=score.seconds))))return false;
  table[level]=score;
  return true;
}
function bestLabel(score){return score.grade+' · '+score.seconds+' 秒 · '+score.arrow+'箭';}
function bestComparison(entry,table){
  const score=table?.[entry.silenceLevel??0];
  if(!score || !recordCandidate(entry))return '';
  const delta=entry.elapsed-score.seconds;
  return (entry.id===score.id?'个人最佳':'同难度最佳')+' · '+bestLabel(score)+
    (entry.id===score.id?'':entry.grade!==score.grade?' · 本次 '+entry.grade:' · 本次'+(delta?'慢 '+delta+' 秒':'持平'));
}
function bestIndex(host,table){
  const box=document.createElement('details');box.id='best-voyages';
  box.append(reportNode('summary','','个人最佳 · 完整通关 '+Object.keys(table).length+' 个难度'));
  box.append(reportNode('p','','两条终局路线通关后均按难度记录，优先评级，同级取较短战斗时间。'));
  for(const [level,score] of Object.entries(table)){
    archiveRow(box,level==='0'?'常规航次':'静默 '+level,bestLabel(score)+' · 种子 '+score.seed);
  }
  const previous=host.querySelector('#best-voyages');
  if(previous)previous.replaceWith(box);else host.prepend(box);
}
const pathSteps=['battle','elite','boss'];
const pathLabels=['普通舱','精英舱','首领舱'];
function dutyCount(period){
  const prefix='watch/'+period+'/';
  let count=0;
  for(const key of archiveFacts)if(key.startsWith(prefix))count++;
  return Math.min(count,3);
}
function pathRank(arrow){
  return pathSteps.filter(type=>archiveFacts.has('path/'+arrow+'/'+type)).length;
}
function atlasSteps(zone){
  return zone===finaleSector?['boss']:pathSteps;
}
function missingSteps(zone){
  return atlasSteps(zone).filter(type=>!archiveFacts.has('atlas/'+zone+'/'+type));
}
function collectStyle(id){
  if(discover('watch-style/'+id))noteUnlock('衣柜 · '+dutyStyles[id][0]+'拖尾与击破特效');
}
const dutyPayouts={day:5,week:15,shift:3,route:8};
const dutyPrizePattern=/^bounty\/(day|week|shift|route)\/(\d{4}-\d{2}-\d{2})$/;
function dutyPrize(id){
  const match=typeof id==='string' && dutyPrizePattern.exec(id);
  return match && dailyDate(Number(match[2].replaceAll('-','')))?dutyPayouts[match[1]]:0;
}
const shiftGoals=[
  ['主动回程命中后清场',()=>m.returnActive>0],
  ['无伤清场',()=>m.hurt===0],
  ['30 秒内清场',()=>t<=30]
];
const routeGoals=[
  ['击破任意首领',()=>encounter.type==='boss'],
  ['清理精英舱',()=>encounter.type==='elite'],
  ['抵达船坞并完成战斗',()=>sector>=1]
];
function rotatingGoals(periods){
  return [['shift',periods.day,shiftGoals,1],['route',periods.week,routeGoals,7]].map(([id,date,goals,span])=>{
    const index=Math.floor(Date.parse(date+'T00:00:00Z')/(span*86400000));
    const [task,passed]=goals[((index%goals.length)+goals.length)%goals.length];
    return {id,date,task,passed};
  });
}
function earnDutyPrize(id,date){
  if(discover('bounty/'+id+'/'+date))noteUnlock('巡航奖励 · 镜舱可领 '+dutyPayouts[id]+' 残响');
}
function recordDutyClear(now=Date.now()){
  if(!archiveEnabled || training || sparring || bossRulesVersion<8 || !voyageId || nodeId===null)return;
  const periods=dutyPeriods(now);
  recordExpertClear();
  if(bossRulesVersion>=10 && p.hp>0)recordStyleBadges(m.finals,true);
  for(const [kind,date] of Object.entries(periods)){
    const key=kind+'/'+date,prior=dutyCount(key);
    if(prior===3)continue;
    const stamp=kind==='day'?voyageId+'/'+sector+'/'+nodeId:voyageId;
    if(discover('watch/'+key+'/'+stamp) && prior===2){
      noteUnlock(kind==='day'?'今日巡航完成':'本周巡航完成');
      collectStyle(kind);
      if(bossRulesVersion>=9)earnDutyPrize(kind,date);
    }
  }
  if(bossRulesVersion>=9){
    for(const goal of rotatingGoals(periods))if(goal.passed())earnDutyPrize(goal.id,goal.date);
    if(arrowTasks[voyageArrow][1](m) && discover('technique/'+voyageArrow)){
      noteUnlock('箭术 · '+voyageArrow+'　'+arrowTaskCount()+'/5');
      if(arrowTaskCount()===5)collectStyle('technique');
    }
  }
  const type=encounter.type,rank=pathRank(voyageArrow);
  if(rank<3 && pathSteps[rank]===type && discover('path/'+voyageArrow+'/'+type)){
    noteUnlock(voyageArrow+'箭挑战 · '+pathLabels[rank]+' '+(rank+1)+'/3');
    if(rank===2)collectStyle('path');
  }
  if(atlasSteps(sector).includes(type) && discover('atlas/'+sector+'/'+type) &&
    sectorPlans.every((_,i)=>!missingSteps(i).length))collectStyle('atlas');
}
function dutySummary(){
  const {day,week}=dutyPeriods();
  return '今日清场 '+dutyCount('day/'+day)+'/3 · 本周航次 '+dutyCount('week/'+week)+'/3';
}
function addDutyGoals(add){
  const {day,week}=dutyPeriods();
  const prize=key=>(archiveFacts.has('watch-style/'+key)?'已入衣柜 · ':'首次完成解锁 ')+dutyStyles[key][0]+'拖尾与击破';
  const reward=(id,date)=>meta.claimed.includes('bounty/'+id+'/'+date)?'已领 '+dutyPayouts[id]+' 残响':'奖励 '+dutyPayouts[id]+' 残响';
  add('今日巡航','清理 3 个战斗舱 · 北京时间零点更新',dutyCount('day/'+day),3,prize('day')+(bossRulesVersion>=9?' · '+reward('day',day):''));
  add('本周巡航','3 趟航次各清一舱 · 周一 '+week.slice(5)+' 起',dutyCount('week/'+week),3,prize('week')+(bossRulesVersion>=9?' · '+reward('week',week):''));
  if(bossRulesVersion>=9)for(const {id,task,date} of rotatingGoals({day,week})){
    add(id==='shift'?'每日轮换':'每周轮换',task,Number(archiveFacts.has('bounty/'+id+'/'+date)),1,reward(id,date)+' · 完成后可跨期领取');
  }
  for(const arrow of Object.keys(masteryAwards)){
    const rank=pathRank(arrow);
    add(arrow+'箭挑战',pathLabels.map((label,i)=>(i<rank?'✓ ':i===rank?'下一步 ':'')+label).join(' → '),rank,3,prize('path')+' · 任一箭型');
    if(bossRulesVersion>=9)add(arrow+'箭术',arrowTasks[arrow][0]+'并清场',Number(archiveFacts.has('technique/'+arrow)),1,
      '五箭 '+arrowTaskCount()+'/5 · '+prize('technique'));
  }
  for(const zone of voyageOrder(bossRulesVersion)){
    const plan=planFor(zone),steps=atlasSteps(zone),left=missingSteps(zone);
    add(plan.name+'探索',steps.map(s=>(left.includes(s)?'待清理 ':'✓ ')+pathLabels[pathSteps.indexOf(s)]).join(' · '),
      steps.length-left.length,steps.length,zone===relaySector?'额外探索 · 击破环流调度官可获勋章':prize('atlas')+' · 原四区');
  }
}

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
  path:['曙光','#ffdc7b'],atlas:['极昼','#b3ffab']
};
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
function recordDutyClear(now=Date.now()){
  if(!archiveEnabled || training || sparring || bossRulesVersion<8 || !voyageId || nodeId===null)return;
  for(const [kind,date] of Object.entries(dutyPeriods(now))){
    const key=kind+'/'+date,prior=dutyCount(key);
    if(prior===3)continue;
    const stamp=kind==='day'?voyageId+'/'+sector+'/'+nodeId:voyageId;
    if(discover('watch/'+key+'/'+stamp) && prior===2){
      noteUnlock(kind==='day'?'今日巡航完成':'本周巡航完成');
      collectStyle(kind);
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
  add('今日巡航','清理 3 个战斗舱 · 北京时间零点更新',dutyCount('day/'+day),3,prize('day'));
  add('本周巡航','3 趟航次各清一舱 · 周一 '+week.slice(5)+' 起',dutyCount('week/'+week),3,prize('week'));
  for(const arrow of Object.keys(masteryAwards)){
    const rank=pathRank(arrow);
    add(arrow+'箭挑战',pathLabels.map((label,i)=>(i<rank?'✓ ':i===rank?'下一步 ':'')+label).join(' → '),rank,3,prize('path')+' · 任一箭型');
  }
  for(const [zone,plan] of sectorPlans.entries()){
    const steps=atlasSteps(zone),left=missingSteps(zone);
    add(plan.name+'探索',steps.map(s=>(left.includes(s)?'待清理 ':'✓ ')+pathLabels[pathSteps.indexOf(s)]).join(' · '),
      steps.length-left.length,steps.length,prize('atlas')+' · 全四区');
  }
}

// The base finale triggers once. Rule 27 awakenings recharge on the combat clock.
const finaleCards={
  twins:['双弦扫荡','两箭各命中一次后同时手动召回，沿连线与回程扫荡至多 3 名普通敌人，各造成 2 点。'],
  silent:['静海贯星','持箭 0.75 秒蓄满，直线穿过一敌后对后续首个存活的非首领追加 3 点。'],
  relay:['星印连锁','引爆时传向 3 格内其他带标小怪，每跳追加 2 点，最多两跳，保留标记。'],
  counter:['截频震荡','4 秒内再次打断，对 3 格内最多三名其他小怪各追加 2 点。'],
  rhythm:['重奏蓄能','三连完美接箭后储存 3 层，每层为一次去程主命中追加 2 点，限非首领。'],
  trace:['回声复奏','主动回程穿伤第二个目标，0.3 秒后在原位对 3 格内两名小怪各追加 2 点。'],
  fork:['星群分裂','第 5 跳向 4 格内两名其他小怪各分裂 2 点。']
};
function finaleReady(id){
  if(!(bossRulesVersion>=10) || (id==='twins' && bossRulesVersion<13) || training || sparring)return false;
  if(id==='silent')return voyageArrow==='静默' && has(moduleEffects.silentLine) && !m.finals?.silent;
  if(rewardHistory.refit!==id)return false;
  const last=m.finals?.[id];
  return !last || (bossRulesVersion>=27 && awakened(id) && t>=last.at+awakeningTasks[id].cooldown);
}
function openFinale(id,at,origin=at){
  const row=(m.finals??={})[id]??={damage:0};
  if(bossRulesVersion>=27 && id!=='silent'){
    row.at=t;row.triggers=(row.triggers??0)+1;
  }
  if(id!=='silent' && m.sortie?.relic)relicFinale(at);
  const message='✦ '+finaleCards[id][0];
  const simultaneous=bossRulesVersion>=13 && fx.find(f=>f.refit===id && f.end===t+.64);
  if(simultaneous)simultaneous.msg=message;
  else fx.push({x:at.x,y:Math.max(1,at.y-1.15),msg:message,end:t+.85});
  if(bossRulesVersion>=27 && id!=='silent' && awakened(id))presentFinale(id,origin);
  else sound.play('link');
  return row;
}
function finaleTargets(center,radius){
  return live().filter(e=>e!==center && !e.boss && !e.part && !e.elite && !e.ward && !e.pillar &&
    !e.prism && !e.relayPost && !tetherProtected(e) && !(e.shieldUntil>t) && !reflectsArrow(e) &&
    dist(center,e)<=radius).sort((x,y)=>dist(center,x)-dist(center,y));
}
function finaleStrike(row,from,target,amount){
  if(target.hp<=0)return;
  const hp=target.hp;
  loseEnemyHealth(target,bossRulesVersion>=27 && row.at!==undefined && awakened(rewardHistory.refit)?1.5:amount);
  if(target.hp>=hp)return;
  if(bossRulesVersion>=27)presentFinaleHit(row,target);
  row.damage=roundDamage(row.damage+hp-Math.max(0,target.hp));
  if(m.impact && row.damage>0){
    const id=Object.keys(m.finals).find(key=>m.finals[key]===row);
    if(id)m.impact.finalHits[id]??=Number(t.toFixed(2));
  }
  if(from!==target)recordArrowRay(from.x,from.y,target,'splitRay');
  arrowImpact(target,'echo');
}
function twinFinale(crossing=p){
  if(!twinArrow || !finaleReady('twins'))return;
  const crossed=bossRulesVersion>=27 && awakened('twins');
  const targets=finaleTargets(p,20).filter(e=>crossed?segmentDistance(e,a,twinArrow)<=1.5:
    Math.min(segmentDistance(e,a,twinArrow),segmentDistance(e,a,p),segmentDistance(e,twinArrow,p))<=1)
    .slice(0,crossed?4:refitRank('twins')===3?5:3);
  if(!targets.length)return;
  if(!m.refitUsed)flowProc('twins',p);
  const row=openFinale('twins',p,crossing);
  for(const target of targets)finaleStrike(row,dist(target,a)<dist(target,twinArrow)?a:twinArrow,target,2);
}
function forkFinale(source){
  if(!finaleReady('fork'))return;
  const others=finaleTargets(source,4).slice(0,bossRulesVersion>=13 && refitRank('fork')===3?3:2);
  if(!others.length)return;
  const row=openFinale('fork',source);
  for(const target of others)finaleStrike(row,source,target,2);
}
function traceFinale(source){
  if(!finaleReady('trace'))return;
  const echo={x:source.x,y:source.y,at:t+.3};
  if(bossRulesVersion>=27 && awakened('trace'))echo.to=regionalPoint(p);
  openFinale('trace',source).echo=echo;
}
function tickTraceFinale(){
  const row=m.finals?.trace,echo=row?.echo;
  if(!echo || t<echo.at)return;
  delete row.echo;
  arrowImpact(echo,'detonate');
  const power=bossRulesVersion>=13 && refitRank('trace')===3?3:2;
  if(echo.to){
    presentEcho(echo);
    recordArrowRay(echo.x,echo.y,echo.to,'starRay');
    const targets=finaleTargets(echo,20).filter(e=>segmentDistance(e,echo,echo.to)<.85);
    for(const target of targets.slice(0,3))finaleStrike(row,echo,target,power);
  }else for(const target of finaleTargets(echo,3).slice(0,2))finaleStrike(row,echo,target,power);
}
function rhythmFinale(enemy){
  const row=m.finals?.rhythm;
  if(!row?.charges || enemy.hp<=0 || enemy.boss || enemy.part || enemy.ward || enemy.shieldUntil>t)return;
  const before=row.damage;
  finaleStrike(row,enemy,enemy,2);
  if(row.damage>before){
    row.charges--;
    if(bossRulesVersion>=27 && awakened('rhythm'))presentSpentCharge(enemy,row.charges);
  }
}
function counterFinale(source){
  if(!finaleReady('counter'))return;
  const targets=finaleTargets(source,3).slice(0,3);
  if(!targets.length)return;
  const row=openFinale('counter',source);
  arrowImpact(source,'detonate');
  const power=bossRulesVersion>=13 && refitRank('counter')===3?3:2;
  for(const target of targets)finaleStrike(row,source,target,power);
}
// Capture the links before paired-mark and spread can remove or create seals.
function relayPath(source){
  if(!finaleReady('relay') || bossRulesVersion>=27 && awakened('relay'))return;
  const path=[source];
  const steps=bossRulesVersion>=13 && refitRank('relay')===3?3:2;
  while(path.length<=steps){
    const next=finaleTargets(path.at(-1),3).find(e=>e.knot>t && !path.includes(e));
    if(!next)break;
    path.push(next);
  }
  return path.length>1?path:null;
}
function relayFinale(path){
  if(!finaleReady('relay') || !path.slice(1).some(e=>e.hp>0))return;
  const row=openFinale('relay',path[0]);
  for(let i=1;i<path.length;i++)finaleStrike(row,path[i-1],path[i],2);
}
function silentCharged(){
  return finaleReady('silent') && t-(m.silentRest??0)>=.75;
}
function silentFinale(arrow,enemy){
  if(!arrow.chargedLine || !arrow.piercedCount || !finaleReady('silent') || enemy.hp<=0 ||
     enemy.boss || enemy.part || enemy.ward || enemy.shieldUntil>t || tetherProtected(enemy))return;
  finaleStrike(openFinale('silent',enemy),enemy,enemy,3);
  delete arrow.chargedLine;
}
function finaleHint(id){
  const card=finaleCards[id];
  if(!(bossRulesVersion>=10) || (id==='twins' && bossRulesVersion<13) || !card || training || sparring)return '';
  return ' 终极 · '+card[0]+(bossRulesVersion>=27 && id!=='silent'?'（觉醒前每战一次）':'（每舱一次）')+card[1];
}
function drawFinaleMeter(){
  if(!preferences.hints || !(bossRulesVersion>=10) || training || sparring)return;
  const charges=m.finals?.rhythm?.charges??0;
  const ready=voyageArrow==='静默' && finaleReady('silent') && a.state==='hand';
  if(!ready && !charges)return;
  const x=Math.max(.52,Math.min(15.48,p.x)),y=p.y>1.1?p.y-.78:p.y+.78;
  const filled=ready?Math.min(3,Math.floor((t-(m.silentRest??0))*4)):charges;
  const size=Math.max(3,filled);
  for(let i=0;i<size;i++)mirrorGem(x+(i-(size-1)/2)*.23,y,.085,i<filled?(ready?'#86fdec':'#ffe08d'):'#435776');
}
function collectFinales(){
  for(const [id,row] of Object.entries(m.finals??{})){
    const total=(voyageStats.finals??={})[id]??={count:0,damage:0};
    if(row.triggers)total.triggers=(total.triggers??0)+row.triggers;
    total.count++;total.damage=roundDamage(total.damage+row.damage);
  }
}
function finaleReport(rows){
  return Object.entries(rows??{}).map(([id,row])=>finaleCards[id][0]+' ×'+(row.triggers??row.count??1)+' · 直伤 '+row.damage+
    (row.charges?' · 剩余 '+row.charges+' 层':'')).join('　');
}
function validFinales(rows,stats){
  return rows===undefined || !!(rows && typeof rows==='object' && !Array.isArray(rows) &&
    Object.entries(rows).every(([id,row])=>Object.hasOwn(finaleCards,id) && row &&
      Number.isFinite(row.damage) && row.damage>=0 && row.damage<=1e9 &&
      (row.triggers===undefined || Number.isSafeInteger(row.triggers) && row.triggers>0 && row.triggers<=1e7) &&
      (stats?Number.isInteger(row.count) && row.count>0 && row.count<=stats.fights:row.count===undefined)));
}
function validFinaleBattle(data,battle,type,refit){
  const {finals,silentRest}=battle.metrics;
  const charged=battle.arrow?.chargedLine;
  if(finals===undefined && silentRest===undefined && charged===undefined)return true;
  if(!(data.bossRulesVersion>=10) || !validFinales(finals))return false;
  const silent=type==='静默' && data.owned.includes(moduleEffects.silentLine);
  if(charged!==undefined && (charged!==true || !silent || finals?.silent || battle.arrow.state==='hand'))return false;
  if(silentRest!==undefined && (!silent || finals?.silent || battle.arrow?.state!=='hand' ||
      !Number.isFinite(silentRest) || silentRest<0 || silentRest>data.time))return false;
  return Object.entries(finals??{}).every(([id,row])=>{
    if(id==='silent'?!silent:id!==refit)return false;
    if(id==='twins' && (data.bossRulesVersion<13 || type!=='双生'))return false;
    const repeat=data.bossRulesVersion>=27 && id!=='silent';
    if(repeat){
      if(!Number.isFinite(row.at) || row.at<0 || row.at>data.time || !row.triggers ||
         (row.triggers-1)*awakeningTasks[id].cooldown>row.at+1e-7)return false;
      if(row.triggers>1 && !(growthCards(id,data.owned).length>=4 &&
         awakeningOpen(data.sector,data.route.length,data.rewardHistory)))return false;
    }else if(row.at!==undefined || row.triggers!==undefined)return false;
    const q=row.echo;
    if(q?.to!==undefined && (!repeat || !(q.to?.x>=0 && q.to.x<=16 && q.to.y>=0 && q.to.y<=10)))return false;
    if(q!==undefined && (id!=='trace' || !q || ![q.x,q.y,q.at].every(Number.isFinite) ||
        Math.abs(q.x)>20 || Math.abs(q.y)>14 || q.at<data.time-1e-8 || q.at>data.time+.3+1e-8))return false;
    const max=id==='rhythm' && data.bossRulesVersion>=13 &&
      growthCards(id,data.owned).length>=awakeningCost(data.bossRulesVersion) &&
      (!repeat || awakeningOpen(data.sector,data.route.length,data.rewardHistory))?4:3;
    return id==='rhythm'?Number.isInteger(row.charges) && row.charges>=0 && row.charges<=max:row.charges===undefined;
  });
}

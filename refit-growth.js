// Voyage rule 13. Derive the build from the equipped modules on every change.
// Root cards unlock a refit. Only distinct, compatible upgrades advance it.
const refitPaths={
  fork:{bands:[0],extra:[52],base:'第 2 跳分裂一箭，第 4 跳再分裂两箭。',
    detail:'第 2 跳的副箭伤害为 1，第 4 跳每箭 1 点。范围内仅剩首领时，命中可追加 1 点，冷却 2 秒。',
    core:'第 2 跳的副箭伤害 1 → 2',awake:'星群分裂多命中一名邻敌',guide:'连跳到第 5 跳，向周围分裂'},
  relay:{bands:[3],extra:[15,58,59],base:'引爆传印，邻敌已有标记则追加 3 点。去程击破也能传印。',
    detail:'引爆优先找 3 格内带标目标，否则传印 3 秒并造成 1 点，冷却 2 秒。每舱首次去程击破可额外传印一次。',
    core:'传印距离 3 → 4 格',awake:'星印连锁多传一跳',guide:'让多名敌人带标，再收箭连爆'},
  trace:{bands:[],extra:[5,8,14,15,20,43,46,47,55,56,57,59,61],base:'手动收箭留痕消弹，主动穿伤再震荡两次。',
    detail:'留痕 1.5 秒，可挡一枚敌弹，冷却 3 秒。每舱首次主动回程穿伤触发余波。',
    core:'留痕长度 2 → 3 格',awake:'回声复奏每名目标多受 1 点',guide:'提前收箭，沿回程穿过第二名敌人'},
  counter:{bands:[6],extra:[13,58],base:'命中即将攻击的敌人会反击。打断时追加伤害并清弹。',
    detail:'预击冷却 3 秒。打断追加 2 点，4 秒内再次打断追加 3 点，每次最多清两枚弹。',
    core:'反击波半径 2 → 3 格',awake:'截频震荡每名目标多受 1 点',guide:'4 秒内连续打断两次'},
  twins:{bands:[],extra:[2,5,13,14,15,20,30,46,47,54,55],base:'双箭连线伤敌，交汇爆发。同步收箭扫荡。',
    detail:'连线命中冷却 2 秒。每舱首次同趟去程或回程交汇追加 3 点，并震荡周围。',
    core:'连线伤害 1 → 2',awake:'双弦扫荡可多命中两名敌人',guide:'两箭各命中一次后，一起手动收回'},
  rhythm:{bands:[],extra:[8,13,14,25,28,31,33,40,41,45,49,56,58,60],base:'完美与余音接箭都攒拍，满 3 拍强化后两击。',
    detail:'满拍后 3 秒内两次去程主命中各加 1 点。首次连续三次完美接箭另获 0.8 秒无敌。',
    core:'满拍强化时间 3 → 5 秒',awake:'重奏蓄能增加一层',guide:'连续三次完美接箭，触发重奏'}
};
function validRefitProgress(data,stats,id,point){
  const active=data.bossRulesVersion>=13 && !!id;
  if(active && stats.refitUsed && stats.refitPulses===undefined)return false;
  if(stats.refitPulses!==undefined && (!active || !stats.refitUsed || !Number.isSafeInteger(stats.refitPulses) ||
    stats.refitPulses<1 || stats.refitPulses>1e6))return false;
  if(stats.beats!==undefined && (!active || id!=='rhythm' || ![0,1,2].includes(stats.beats)))return false;
  if(stats.crossed!==undefined && (!active || id!=='twins' || !stats.refitUsed || stats.crossed!==true))return false;
  if(stats.fallenSeal!==undefined && (!active || id!=='relay' || !stats.refitMarks || stats.fallenSeal!==true))return false;
  for(const [name,delay] of [['fork',2],['relay',2],['counter',3],['trace',3],['thread',2]]){
    const ready=stats[name+'Ready'];
    if(ready!==undefined && (!active || id!==(name==='thread'?'twins':name) || !stats.refitUsed ||
      !Number.isFinite(ready) || ready<0 || ready>data.time+delay+1e-8))return false;
  }
  const trace=stats.trace;
  if(active && trace && !trace.to)return false;
  if(trace?.to!==undefined && (!active || id!=='trace' || !point(trace.to) ||
    dist(trace,trace.to)>(growthCards('trace',data.owned).length>=2?3:2)+1e-8))return false;
  if(stats.impact!==undefined){
    const v=stats.impact;
    const at=value=>Number.isFinite(value) && value>=0 && value<=data.time+.00500001;
    const pulse=n=>Number.isSafeInteger(n) && n>=1 && n<=(stats.refitPulses??0);
    if(!(data.bossRulesVersion>=13) || !v || !Array.isArray(v.paid) || !v.paid.every(pulse) ||
      new Set(v.paid).size!==v.paid.length || !Number.isFinite(v.total) || v.total<(stats.refitDamage??0) || v.total>1e9 ||
      !Number.isSafeInteger(v.spent) || v.spent<0 || v.spent>2*v.paid.length || (v.spent && id!=='rhythm') ||
      (v.paid.length?(!at(v.first) || !(v.first>=stats.refitAt) || !(stats.refitDamage || stats.refitBlocks)):
        (v.first!==null || stats.refitDamage || stats.refitBlocks)) ||
      !v.finalHits || typeof v.finalHits!=='object' || Array.isArray(v.finalHits) ||
      !Object.entries(v.finalHits).every(([key,time])=>Object.hasOwn(finaleCards,key) && stats.finals?.[key]?.damage>0 && at(time)) ||
      (stats.residue && !pulse(stats.residue.pulse)))return false;
  }
  return true;
}
function activeRefit(id){
  return bossRulesVersion>=13 && !training && !sparring && rewardHistory.refit===id;
}
function supportsGrowth(id,card){
  const path=refitPaths[id];
  return !!path && card.kind!=='root' && (card.roots.some(root=>path.bands.includes(root)) || path.extra.includes(card.id));
}
function growthCards(id,build=owned){
  return [...new Set(build)].filter(key=>supportsGrowth(id,moduleCatalog[key]));
}
function refitRank(id,build=owned){
  return bossRulesVersion>=13 && id?Math.min(3,growthCards(id,build).length):0;
}
function growthLabel(id,build=owned){
  const rank=refitRank(id,build);
  return ['基础','适配','强化','觉醒'][rank]+' '+rank+'/3';
}
function growthTip(card){
  const id=rewardHistory.refit;
  if(!id || bossRulesVersion<13 || has(card.id) || !supportsGrowth(id,card))return '';
  const rank=refitRank(id);
  if(rank>=3)return '';
  return refits[id][0]+' '+rank+' → '+(rank+1)+'/3 · '+['适配','强化','觉醒'][rank];
}
// A native disclosure keeps the explanation separate from the purchase target.
function refitGuide(ids,title){
  const guide=document.createElement('details'),summary=document.createElement('summary');
  guide.className='refit-guide';
  summary.append(reportNode('b','',title),reportNode('span','','2 件强化 · 3 件觉醒 · 详情'));
  guide.append(summary,reportNode('p','','同一模块只算一件，基础频段不计。选定后本航次不可更换。'));
  for(const id of ids){
    const path=refitPaths[id],row=document.createElement('section');
    row.style.setProperty('--refit-color',refitArt[id][0]);
    row.append(reportNode('b','',refits[id][0]+' · '+growthLabel(id)),reportNode('p','',path.detail),
      reportNode('p','','强化 · '+path.core),reportNode('p','','觉醒 · '+path.awake),
      reportNode('p','','终极 · '+finaleCards[id][0]+' · '+path.guide));
    guide.append(row);
  }
  return guide;
}
function guideRefitOffer(options,pool){
  const id=rewardHistory.refit;
  if(!id || sector!==1 || bossRulesVersion<13 || (rewardHistory.refitDrafts??0)>=2 || refitRank(id)===3)return;
  const fits=card=>supportsGrowth(id,card) && !has(card.id);
  const done=()=>{rewardHistory.refitDrafts=2;};
  if(options.some(key=>fits(moduleCatalog[key])))return done();
  rewardHistory.refitDrafts=(rewardHistory.refitDrafts??0)+1;
  // Keep the roll, quality cap and RNG sequence. Never replace a guaranteed
  // legend or a root, or reintroduce a forbidden card. Leave rerolls alone.
  const eligibleCards=moduleOptions(pool,owned,voyageArrow).filter(fits);
  for(let i=options.length-1;i>=0;i--){
    const old=moduleCatalog[options[i]];
    if(old.quality==='legendary' || old.kind==='root')continue;
    const others=options.filter(k=>k!==old.id).map(k=>moduleCatalog[k]);
    const candidates=eligibleCards.filter(card=>card.quality===old.quality && fitsOffer(card,others,owned));
    if(!candidates.length)continue;
    const linked=candidates.filter(card=>combosWith(card.id,owned).length);
    const picks=linked.length?linked:candidates;
    options[i]=picks[(rng>>>0)%picks.length].id;done();return;
  }
}
// One proc can hit many targets, clear shots and produce delayed waves.
// Attribute the reward to the original proc once, including after a reload.
function creditRefit(pulse=m.refitPulses){
  if(!pulse || m.impact.paid.includes(pulse))return;
  m.impact.paid.push(pulse);
  m.impact.first??=Number(t.toFixed(2));
}
function flowProc(id,at){
  if(!activeRefit(id))return;
  const first=triggerRefit(id,at);
  m.refitPulses=(m.refitPulses??0)+1;
  if(first && id!=='rhythm'){
    sound.play(({fork:'sweep',relay:'link',trace:'align',counter:'chord',twins:'chord2'})[id]);
  }
}
function flowTargets(from,radius){
  return live().filter(e=>e!==from && !e.boss && !e.part && !e.prism && !e.pillar && !e.ward && !e.relayPost &&
    !tetherProtected(e) && !reflectsArrow(e) && !(e.shieldUntil>t) && dist(from,e)<=radius)
    .sort((x,y)=>dist(from,x)-dist(from,y));
}
function forkVolley(source,hop){
  if(!activeRefit('fork') || (hop!==2 && hop!==4 && !(hop===1 && source.boss)))return;
  const flag=hop===2?'splitPair':'splitFour';
  if(a[flag])return;
  const wall=mirrorWallAt(t,wallArrowMargin);
  const targets=flowTargets(source,4).filter(e=>!wall || wallEntry(source,e,wall)===null).slice(0,hop===2?1:2);
  const solo=!targets.length && source.hp>0 && source.boss && !(source.shieldUntil>t) && !(m.forkReady>t);
  if(hop===1 && !solo)return;
  if(solo){targets.push(source);m.forkReady=t+2;}
  if(!targets.length)return;
  if(hop!==1)a[flag]=true;
  flowProc('fork',source);
  for(const target of targets){
    recordArrowRay(source.x,source.y,target,'splitRay');
    dealRefitDamage(target,solo?1:hop===2 && refitRank('fork')>=2?2:1,'split');
    arrowImpact(target,'echo');
  }
}
// Snapshot before paired-mark consumes the other seal. A fresh seal cannot
// recurse or become a link in the detonation that created it.
function prepareRelay(source){
  if(!activeRefit('relay') || m.relayReady>t)return;
  const nearby=flowTargets(source,refitRank('relay')>=2?4:3);
  const marked=nearby.find(e=>e.knot>t);
  const target=marked??nearby[0];
  if(target)return {target,marked:!!marked};
}
function passFallenSeal(source){
  if(!activeRefit('relay') || m.fallenSeal)return;
  // Keep a low-health jump target alive when a neighbour can carry the mark.
  const unmarked=flowTargets(source,refitRank('relay')>=2?4:3).filter(e=>!(e.knot>t));
  const target=unmarked.find(e=>e.hp>(e.tunedUntil>t?1.5:1))??unmarked[0];
  if(!target)return;
  m.fallenSeal=true;
  resolveRelay(source,{target,fallen:true});
}
function resolveRelay(source,link){
  if(!link || link.target.hp<=0)return;
  const {target,marked}=link;
  flowProc('relay',target);
  if(!link.fallen)m.relayReady=t+2;
  recordArrowRay(source.x,source.y,target,'starRay');
  if(marked)dealRefitDamage(target,3);
  else{
    writeMark(target,false,3);m.refitMarks=(m.refitMarks??0)+1;
    dealRefitDamage(target,1);
  }
  arrowImpact(target,marked?'detonate':'echo');
}
function leaveRecallTrace(arrow){
  if(!activeRefit('trace') || m.traceReady>t)return;
  const f=Math.min(1,(refitRank('trace')>=2?3:2)/Math.max(.01,dist(arrow,p)));
  const end={x:arrow.x+(p.x-arrow.x)*f,y:arrow.y+(p.y-arrow.y)*f};
  m.trace={x:arrow.x,y:arrow.y,to:end,until:t+1.5};m.traceReady=t+3;
  flowProc('trace',arrow);
}
function pulseOnReturn(enemy){
  if(m.residue || m.advancedUses)return;
  if(!m.refitUsed)flowProc('trace',enemy);
  m.residue={x:enemy.x,y:enemy.y,next:t+.5};
  if(m.impact)m.residue.pulse=m.refitPulses;
  if(!fx.some(f=>f.refit==='trace' && f.end>t))refitSignal('trace',enemy,'余波');
}
function counterWave(enemy,cut){
  if(!activeRefit('counter'))return;
  if(!cut && (m.counterReady>t || enemy.boss || enemy.part || !(enemy.charge || enemy.next>=t && enemy.next-t<=.75)))return;
  const radius=refitRank('counter')>=2?3:2;
  if(!cut){
    if(enemy.hp<=0 || enemy.prism || enemy.ward || enemy.shieldUntil>t)return;
    flowProc('counter',enemy);m.counterReady=t+3;
    dealRefitDamage(enemy,1);
  }else{
    const chained=m.counterUntil>=t;
    m.counterUntil=t+4;m.counterReady=t+3;
    flowProc('counter',enemy);
    if(enemy.hp>0)dealRefitDamage(enemy,chained?3:2);
    const cleared=clearNearbyShots(enemy,radius,2,true);
    if(cleared.length){
      m.refitBlocks=(m.refitBlocks??0)+cleared.length;
      if(m.impact)creditRefit();
    }
    for(const shot of cleared)arrowImpact(shot,'echo');
    if(chained)counterFinale(enemy);
  }
  for(const target of flowTargets(enemy,radius).slice(0,2))dealRefitDamage(target,1);
  arrowImpact(enemy,'bell');
}
function rhythmBeat(perfectTriple){
  if(!activeRefit('rhythm'))return;
  m.beats=((m.beats??0)+1)%3;
  if(perfectTriple || !m.beats){
    flowProc('rhythm',p);
    m.beats=0;m.rhythmUntil=t+(refitRank('rhythm')>=2?5:3);
    delete m.advancedUses;
    if(!perfectTriple)sound.play('chord3');
    if(perfectTriple && finaleReady('rhythm')){
      inv=Math.max(inv,t+.8);
      openFinale('rhythm',p).charges=refitRank('rhythm')===3?4:3;
    }
  }else if(!inCatchWindow())sound.play(m.beats===2?'chord2':'chord');
}
function twinSpan(){
  return twinArrow && a.state!=='hand' && twinArrow.state!=='hand' && dist(a,twinArrow)>.65;
}
function twinThread(){
  if(!activeRefit('twins') || !twinSpan() || a.threaded || m.threadReady>t)return;
  const target=live().find(e=>!e.boss && !e.part && !e.prism && !e.pillar && !e.ward && !e.relayPost &&
    !tetherProtected(e) && !reflectsArrow(e) && !(e.shieldUntil>t) && dist(a,e)>.35 && dist(twinArrow,e)>.35 &&
    segmentDistance(e,a,twinArrow)<.4);
  if(!target)return;
  a.threaded=true;m.threadReady=t+2;flowProc('twins',target);
  dealRefitDamage(target,refitRank('twins')>=2?2:1);
  arrowImpact(target,'echo');
}
function twinCross(enemy,arrow,returning){
  if(!activeRefit('twins') || !twinArrow || enemy.hp<=0 || m.crossed)return;
  const other=arrow===a?twinArrow:a;
  if(!(returning?other.hit:other.visited)?.has(enemy))return;
  m.crossed=true;flowProc('twins',enemy);
  dealRefitDamage(enemy,3,returning?'return':'hit',arrow);
  refitPulse(enemy,2.5,2);arrowImpact(enemy,'echo');
}

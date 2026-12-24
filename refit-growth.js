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
// Use the voyage's rules for descriptions as well as combat, including same-seed retries.
const refitTechniques={
  fork:{...refitPaths.fork,base:'按住连跳。第 3 跳加伤，第 7 跳后搜得更远，第 10 跳爆发。',
    detail:'第 2、4 跳分箭，第 3 跳伤害 +1。第 7 跳后多搜 3 格，第 10 跳对 4 格内最多四名邻敌各造成 3 点伤害。第 3 跳起命中首领更易破甲。'},
  relay:{...refitPaths.relay,base:'看紫线收箭。双标连爆，三标扩散，四标强爆。',
    detail:'回程引爆紫线首端，邻印受 3 点伤害。三标扩散 1 点，四标扩散 2 点。无邻印时传印，冷却 2 秒。走开 1.05 格再击中首领可叠印，破绽时可原地叠。最多三层，回程每多一层加 1 点。'},
  trace:{...refitPaths.trace,base:'横移调整绿线，松手留痕。挡弹、伤敌，双穿延时。',
    detail:'绿线从箭尖延伸 5 格，持续 1.5 秒，挡一枚敌弹。穿入的非首领敌人各受 2 点伤害一次。同一支回箭穿伤两敌再延长 1 秒，冷却 3 秒。',
    core:'留痕长度 5 → 7 格'}
};
function refitPath(id){
  const base=bossRulesVersion>=18 && refitTechniques[id] || refitPaths[id];
  if(bossRulesVersion<27)return base;
  const task=awakeningTasks[id];
  return {...base,awake:task.effect+'，冷却 '+task.cooldown+' 秒',guide:taskText(id)};
}
function validRefitProgress(data,stats,id,point){
  const active=data.bossRulesVersion>=13 && !!id;
  if(stats.refitBonus!==undefined && (!(data.bossRulesVersion>=18) || !['fork','relay'].includes(id) ||
    !validRefitBonus(stats.refitBonus,data.time+.00500001,(stats.impact?.total??1e9)-(stats.refitDamage??0))))return false;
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
  if(trace?.to!==undefined){
    if(!active || id!=='trace' || !point(trace.to) ||
      dist(trace,trace.to)>traceLength(data.bossRulesVersion,growthCards('trace',data.owned).length)+1e-8)return false;
    if(data.bossRulesVersion>=18){
      if(!Number.isFinite(stats.traceReady) || !(trace.until>data.time) ||
        Math.abs(trace.until-(stats.traceReady-1.5+(trace.extended?1:0)))>1e-8 ||
        (trace.spent!==undefined && (trace.spent!==true || !stats.refitBlocks)) ||
        (trace.extended!==undefined && trace.extended!==true))return false;
    }else if(trace.spent!==undefined || trace.extended!==undefined)return false;
  }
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
  if(bossRulesVersion>=28 && ((id==='counter' && [14,15].includes(card.id)) || (id==='relay' && card.id===14)))return true;
  return !!path && card.kind!=='root' && (card.roots.some(root=>path.bands.includes(root)) || path.extra.includes(card.id));
}
function growthCards(id,build=owned){
  return [...new Set(build)].filter(key=>supportsGrowth(id,moduleCatalog[key]));
}
// Rank is the saved telemetry tier (0–3). A third fit can be progress within tier 2.
function awakeningCost(rules=bossRulesVersion){return rules>=19?4:3;}
function growthRank(count,rules=bossRulesVersion){
  if(!(rules>=13))return 0;
  return count>=awakeningCost(rules)?3:Math.min(2,count);
}
function refitRank(id,build=owned){
  if(!id)return 0;
  const rank=growthRank(growthCards(id,build).length);
  return rank===3 && bossRulesVersion>=27 && !canAwaken()?2:rank;
}
function growthLabel(id,build=owned){
  const goal=awakeningCost(),count=Math.min(goal,growthCards(id,build).length);
  if(bossRulesVersion>=27 && count===goal && !canAwaken())return '觉醒准备 4/4';
  return ['基础','适配','强化','觉醒'][growthRank(count)]+' '+count+'/'+goal;
}
function growthTip(card){
  const id=rewardHistory.refit;
  if(!id || bossRulesVersion<13 || has(card.id) || !supportsGrowth(id,card))return '';
  const count=growthCards(id).length,goal=awakeningCost();
  if(count>=goal)return '';
  const next=count+1,step=next===goal?(bossRulesVersion>=27 && !canAwaken()?'觉醒准备':'觉醒'):next===3?(bossRulesVersion>=27?'距准备还差 1 件':'距觉醒还差 1 件'):next===2?'强化':'适配';
  return refits[id][0]+' '+count+' → '+next+'/'+goal+' · '+step;
}
// A native disclosure keeps the explanation separate from the purchase target.
function refitGuide(ids,title){
  const guide=document.createElement('details'),summary=document.createElement('summary');
  guide.className='refit-guide';
  summary.append(reportNode('b','',title),reportNode('span','',bossRulesVersion>=27?'2 件强化 · 4 件后在中继站觉醒 · 详情':'2 件强化 · '+awakeningCost()+' 件觉醒 · 详情'));
  guide.append(summary,reportNode('p','','同一模块只算一件，基础频段不计。选定后本航次不可更换。'));
  for(const id of ids){
    const path=refitPath(id),row=document.createElement('section');
    row.style.setProperty('--refit-color',refitArt[id][0]);
    row.append(reportNode('b','',refits[id][0]+' · '+growthLabel(id)),reportNode('p','',path.detail),
      reportNode('p','','强化 · '+path.core),reportNode('p','','觉醒 · '+path.awake),
      reportNode('p','',bossRulesVersion>=27?'觉醒条件 · '+path.guide:'终极 · '+finaleCards[id][0]+' · '+path.guide));
    if(bossRulesVersion>=27)row.append(reportNode('p','',finaleHint(id)));
    guide.append(row);
  }
  return guide;
}
function guideRefitOffer(options,pool){
  const id=rewardHistory.refit;
  if(!id || sector!==1 || bossRulesVersion<13 || (rewardHistory.refitDrafts??0)>=2 || growthCards(id).length>=awakeningCost())return;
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
function refitTarget(e){
  return !e.boss && !e.part && !e.prism && !e.pillar && !e.ward && !e.relayPost &&
    !tetherProtected(e) && !reflectsArrow(e) && !(e.shieldUntil>t);
}
function flowTargets(from,radius){
  return live().filter(e=>e!==from && refitTarget(e) && dist(from,e)<=radius)
    .sort((x,y)=>dist(from,x)-dist(from,y));
}
function forkVolley(source,hop){
  if(!activeRefit('fork'))return;
  const burst=bossRulesVersion>=18 && hop===10;
  if(!burst && hop!==2 && hop!==4 && !(hop===1 && source.boss))return;
  const flag=burst?'splitTen':hop===2?'splitPair':'splitFour';
  if(a[flag])return;
  const wall=mirrorWallAt(t,wallArrowMargin);
  const targets=flowTargets(source,4).filter(e=>!wall || wallEntry(source,e,wall)===null).slice(0,burst?4:hop===2?1:2);
  const solo=!targets.length && source.hp>0 && source.boss && !(source.shieldUntil>t) && !(m.forkReady>t);
  if(hop===1 && !solo)return;
  if(solo){targets.push(source);m.forkReady=t+2;}
  if(!targets.length)return;
  if(hop!==1)a[flag]=true;
  flowProc('fork',source);
  if(burst)frequencyPulse(source,4,'#ffe584');
  for(const target of targets){
    recordArrowRay(source.x,source.y,target,'splitRay');
    dealRefitDamage(target,solo?1:burst?3:hop===2 && refitRank('fork')>=2?2:1,'split');
    arrowImpact(target,'echo');
  }
}
function relayRange(){return refitRank('relay')>=2?4:3;}
function canAddSeal(e){
  return e.relaySeal && e.relaySeal.layers<3 && !e.fireLock?.at &&
    (e.breach>t || e.rig?.suppressed || dist(p,e.relaySeal)>=fireLockRadius);
}
function stackBossSeal(e,main){
  if(e.hp<=0 || e.shieldUntil>t)return;
  if(!e.relaySeal || !(e.knot>t))e.relaySeal={...pilotPoint(),layers:1};
  else if(main && canAddSeal(e))e.relaySeal={...pilotPoint(),layers:e.relaySeal.layers+1};
}
// Preview and detonation follow the same nearest unused seal at each step.
function relayGroup(source,marked){
  const group=[source],range=relayRange();
  while(group.length<4){
    const from=group.at(-1);
    const target=nearest(from,marked.filter(e=>!group.includes(e) && dist(from,e)<=range));
    if(!target)break;
    group.push(target);
  }
  return group;
}
function relaySeals(){return live().filter(e=>e.knot>t && refitTarget(e));}
// Snapshot before paired-mark consumes the other seal. A fresh seal cannot
// recurse or become a link in the detonation that created it.
function prepareRelay(source,returning=false){
  if(!activeRefit('relay') || m.relayReady>t)return;
  if(bossRulesVersion>=18 && returning){
    const group=relayGroup(source,relaySeals());
    if(group.length>1)return {target:group[1],marked:true,size:group.length};
  }
  const nearby=flowTargets(source,relayRange());
  const marked=nearby.find(e=>e.knot>t);
  const target=marked??nearby[0];
  if(target)return {target,marked:!!marked};
}
function passFallenSeal(source){
  if(!activeRefit('relay') || m.fallenSeal)return;
  // Keep a low-health jump target alive when a neighbour can carry the mark.
  const unmarked=flowTargets(source,relayRange()).filter(e=>!(e.knot>t));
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
  if(link.size>=3){
    const full=link.size===4,radius=full?3.5:2.5;
    frequencyPulse(target,radius,'#cd9bff');
    refitSignal('relay',target,full?'四印强爆':'三印扩散');
    for(const other of flowTargets(target,radius).filter(e=>e!==source).slice(0,4)){
      dealRefitDamage(other,full?2:1);
      arrowImpact(other,'echo');
    }
  }
}
const traceRadius=.65;
function traceLength(rules,rank){
  if(rules>=18)return rank>=2?7:5;
  return rank>=2?3:2;
}
// Commit the preview at release. Later pilot movement bends the arrow, not the barrier.
function traceEnd(arrow){
  const modern=bossRulesVersion>=18;
  const length=traceLength(bossRulesVersion,refitRank('trace'));
  const aim=modern && mirrorWallAt(t,wallArrowMargin)?mirrorRecallPreview(arrow)[1]??arrow:p;
  const f=Math.min(1,length/Math.max(.01,dist(arrow,aim)));
  return {x:arrow.x+(aim.x-arrow.x)*f,y:arrow.y+(aim.y-arrow.y)*f};
}
function leaveRecallTrace(arrow){
  if(!activeRefit('trace') || m.traceReady>t)return;
  m.trace={x:arrow.x,y:arrow.y,to:traceEnd(arrow),until:t+1.5};m.traceReady=t+3;
  if(bossRulesVersion>=18)arrow.laidTrace=true;
  flowProc('trace',arrow);
}
function crossTrace(e,from){
  const trail=m.trace;
  if(e.traceHit || e.hp<=0 || !refitTarget(e) || segmentDistance(e,trail,trail.to)>traceRadius ||
    segmentDistance(from,trail,trail.to)<=traceRadius)return;
  e.traceHit=true;
  dealRefitDamage(e,2);
  arrowImpact(e,'echo');
}
function extendTrace(){
  const trail=m.trace;
  if(!trail || trail.extended || trail.until<=t)return;
  trail.extended=true;trail.until+=1;
  refitSignal('trace',trail,'双穿 · 留痕 +1 秒');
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
    if(bossRulesVersion>=27 && awakened('counter')){
      if(m.breaks%2===0)counterFinale(enemy);
    }else if(chained)counterFinale(enemy);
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
      if(!m.finals?.rhythm)inv=Math.max(inv,t+.8);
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
  if(!activeRefit('twins') || !twinArrow || enemy.hp<=0 || (bossRulesVersion>=27?a.crossed:m.crossed))return;
  const other=arrow===a?twinArrow:a;
  if(!(returning?other.hit:other.visited)?.has(enemy))return;
  if(bossRulesVersion>=27){
    a.crossed=true;practiceRefit('twins');
    if(awakened('twins'))twinFinale(enemy);
  }
  if(m.crossed)return;
  m.crossed=true;flowProc('twins',enemy);
  dealRefitDamage(enemy,3,returning?'return':'hit',arrow);
  refitPulse(enemy,2.5,2);arrowImpact(enemy,'echo');
}

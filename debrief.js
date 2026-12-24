// Banners use simulation time. Pausing, leaving the page and restoring a reward
// must never advance the encounter or grant a second reward.
const bossClearTime=.8;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let bossTransitionAt=null;
function cueBossPhase(){
  // HP thresholds and sortie stages can describe the same transition.
  if(bossTransitionAt!==null && t-bossTransitionAt<=.15)return;
  bossTransitionAt=t;
  sound.stopEffects('charge');
  sound.effect('phase');
}

// Split the actual assembled hull at the final pose. Scene time is frozen
// here, so each half can fall independently without changing any combat state.
function positionHullPiece({x,y},piece){
  const {side,vertical,u}=piece;
  const dist=1-(1-u)**2;
  ctx.globalAlpha*=1-u*u;
  ctx.translate(x+side*dist*(vertical>0?.78:1.12),y+vertical*dist*.59+u*u*1.35);
  ctx.rotate(side*vertical*u*.58);
  ctx.beginPath();
  ctx.moveTo(0,0);ctx.lineTo(side*4,0);ctx.lineTo(side*4,vertical*4);ctx.lineTo(0,vertical*4);
  ctx.closePath();ctx.clip();ctx.translate(-x,-y);
}
function drawHullBreakup(enemy,progress){
  drawFinalStrike(enemy,progress);
  const hull={...enemy,hp:1,charge:false,flashUntil:0,breach:0};
  if(progress<.78)for(const side of [-1,1])for(const vertical of [-1,1]){
    const u=clampUnit((progress-(vertical<0?.1:.19))/.58);
    drawEnemy(hull,t,{side,vertical,u});
  }
  if(progress<.23){
    const r=enemySize(enemy)*.29*clampUnit(progress/.1);
    for(const sign of [-1,1]){
      pixelLine(enemy.x,enemy.y,enemy.x+sign*r,enemy.y,'#ffcd81',3);
      pixelLine(enemy.x,enemy.y,enemy.x,enemy.y+sign*r*.8,'#fff7b8',2);
    }
  }else if(progress<.75){
    const u=(progress-.23)/.52;
    dial(enemy.x,enemy.y,.35+u*1.2,u<.45?'#ffe69c':'#ffad71');
    mirrorGem(enemy.x,enemy.y,Math.max(.04,.43*(1-u)),'#a1ffe1');
  }
}
function skipOpening(){return preferences.skipSeen && encounter?.openingSeen===true && archiveEnabled;}
function drawBossBanner(){
  const cleared=phase==='end' && clearTimeLeft>0 && p.hp>0;
  if(!cleared && phase!=='play')return;
  const change=bossTransitionAt!==null;
  if(!cleared && !change && (openingPresented || skipOpening()))return;
  const duration=cleared?bossClearTime:change ? .95 : 1.2;
  const age=cleared?duration-clearTimeLeft:t-(bossTransitionAt??0);
  if(age<0 || age>=duration || (!cleared && !change && boss.phase>1))return;
  const progress=age/duration;
  const ink=cleared?'#87ffdb':change?'#ffce83':'#ff9ba2';
  const title=cleared?'击 破':change && m.sortie?'第 '+m.sortie.stage+' 阶段':change?(boss.phase===3?(isFinalCore(boss)?'第三阶段 · 全场断链':'第三阶段'):'第二阶段'):bossTitle(n);
  const tag=cleared?bossTitle(n):change?bossTitle(n)+'   /   0'+(m.sortie?.stage??boss.phase):
    planFor(sector).name+'   /   '+(rotationRoom(n)?.metric??['冲刺横扫','蜂群装配','背核重炮','中继扫射','环流供电'][sector]);
  const y=cleared?(Math.abs(boss.y-5.2)<1.7?7.9:5.2):1.32;
  ctx.save();
  const motion=!reducedMotion.matches && preferences.effects>0;
  if(motion){
    if(!change || cleared)drawBossSigil(boss,progress,cleared);
    if(preferences.effects===2 && change && !cleared && age<.16){
      ctx.fillStyle='rgba(255,240,210,'+(.2*(1-age/.16))+')';ctx.fillRect(0,0,16,10);
    }
    ctx.globalAlpha=Math.min(1,progress*10,(1-progress)*6);
    if(cleared){
      for(let i=0;i<(preferences.effects===2?22:6);i++){
        const angle=i*2.39996,r=(1-(1-progress)**3)*(1+i%7*.46);
        const size=(1-progress)*(.07+.04*(i%3));
        ctx.fillStyle=['#ffb375','#8cffe8','#fff8ce'][i%3];
        ctx.fillRect(boss.x+Math.cos(angle)*r,boss.y+Math.sin(angle)*r+progress*progress,size*2,size);
      }
    }
  }
  const width=motion?Math.min(4.6,.4+progress*32):4.6;
  ctx.fillStyle='#161329eb';ctx.fillRect(8-width,y-.7,width*2,1.4);
  ctx.fillStyle=ink;
  for(const side of [-1,1]){
    ctx.fillRect(8+width*side-.04,y-.7,.08,1.4);
    for(let i=0;i<3;i++)ctx.fillRect(8+side*(width+.22+i*.18)-.045,y-.24,.09,.48);
  }
  if(width>3){
    caption(title,8,y-.2,.52,ink,18);
    caption(tag,8,y+.35,.28,'#fff1cc',12);
  }
  ctx.restore();
}

function noteUnlock(label){
  const list=voyageStats.unlocks??=[];
  label=label.slice(0,64);
  if(!list.includes(label) && list.length<64)list.push(label);
}
function reportNode(tag,style,text){
  const el=document.createElement(tag);el.className=style;
  if(text!==undefined)el.textContent=text;
  return el;
}
function addUnlocks(host,labels){
  if(!labels.length)return;
  const stack=reportNode('div','signal-list');
  for(const [i,label] of labels.entries()){
    const item=reportNode('span','signal-item',label);
    item.style.setProperty('--delay',Math.min(5,i)*70+'ms');stack.append(item);
  }
  host.append(stack);
}
function showBossPrize(text,warning){
  const host=instruments.panel,copy=host.querySelector('.panel-copy');
  host.classList.add('boss-prize');
  const ribbon=reportNode('div','prize-banner');
  ribbon.append(encounterPortrait());
  ribbon.append(reportNode('small','report-label',planFor(sector).name+'  /  首领击破'),
    reportNode('h2','',bossTitle(n)));
  copy.before(ribbon);
  const [reward,...discoveries]=text.split('。');
  copy.textContent=reward.replace(bossTitle(n)+'已击破 · ','');
  const detail=reportNode('div','prize-detail');
  addUnlocks(detail,discoveries.map(s=>s.trim()).filter(Boolean));
  if(warning)detail.append(reportNode('p','prize-warning',warning));
  copy.after(detail);
  host.scrollTop=0;
}

function encounterPortrait(type){
  const image=reportNode('canvas','report-portrait');
  image.width=80;image.height=44;image.setAttribute('aria-hidden','true');
  const g=image.getContext('2d');g.imageSmoothingEnabled=false;
  if(type===undefined || (currentNode()?.type==='boss' && type===boss?.type)){
    paintBossPortrait(g,n,sector);
  }else paintEnemyPortrait(g,type);
  return image;
}

// Plot the actual route in four compact strips. Keep the full network and all
// node names in the existing logbook, including for partially explored runs.
function reportRoute(){
  const routeRow=reportNode('div','flight-strip');
  const paths=[...completedRoutes,route];
  for(const [index,i] of voyageOrder(bossRulesVersion).entries()){
    const plan=planFor(i),trail=paths[index],block=reportNode('div','flight-leg');
    block.append(reportNode('strong','',plan.name));
    if(!trail?.length){
      block.classList.add('unvisited');block.append(reportNode('small','','未抵达'));
    }else{
      const map=i===sector?chart:voyageChart(i);
      const nodes=trail.map(id=>map.nodes[id]);
      const strip=reportNode('span','route-track');
      strip.setAttribute('aria-label',nodes.map(q=>nodeKinds[q.type].label).join(' → '));
      const steps=map.guardian!==undefined && !trail.includes(map.guardian)?2:map.steps;
      for(let layer=0;layer<steps;layer++){
        const node=nodes[layer],dot=reportNode('i','');
        if(node){
          dot.style.setProperty('--signal',nodeKinds[node.type].signal);
          dot.title='L'+node.layer+' · '+nodeKinds[node.type].label;
          dot.dataset.kind=node.type;
        }
        strip.append(dot);
      }
      block.append(strip,reportNode('small','',trail.length+' / '+steps+' 舱'));
    }
    routeRow.append(block);
  }
  return routeRow;
}
function voyageTimeline(){
  const timeline=reportNode('details','voyage-timeline');
  const paths=[...completedRoutes,route];
  timeline.append(reportNode('summary','','回顾航程 · 实际经过 '+paths.flat().length+' 舱'));
  for(const [index,path] of paths.entries()){
    const i=voyageOrder(bossRulesVersion)[index];
    const map=i===sector?chart:voyageChart(i),row=reportNode('section','');
    row.style.setProperty('--sector-ink',sectorInks[i]);
    row.style.setProperty('--delay',i*.15+'s');
    const names=path.map(id=>{
      const node=map.nodes[id];
      return node.type==='boss'?bossTitle(node.room):node.title || nodeTitle(node);
    });
    row.append(reportNode('b','',planFor(i).name),reportNode('span','',names.join(' → ')));
    timeline.append(row);
  }
  return timeline;
}
function moduleHighlights(stats){
  return Object.entries(stats.uses??{}).sort((a,b)=>b[1]-a[1] || Number(a[0])-Number(b[0])).slice(0,3)
    .map(([id,count])=>moduleCatalog[id].name+' ×'+count);
}
function reportBuild(){
  const build=reportNode('div','flight-build');
  build.append(reportNode('b','',voyageArrow+'箭 · '+(arrowForms[voyageArrow][voyageForm].name)));
  for(const id of new Set(owned)){
    const card=moduleCatalog[id],item=reportNode('span','loadout-item');
    item.dataset.quality=card.quality;item.title=moduleDescription(card);
    item.append(moduleIcon(card),card.name+(level(id)>1?' ×'+level(id):''));
    build.append(item);
  }
  for(const id of relicKit()?.slots??[]){
    const item=reportNode('span','loadout-item');
    item.title=relicCatalog[id][2];item.append(relicIcon(id),relicCatalog[id][0]);build.append(item);
  }
  for(const id of rewardHistory.evolutions??[])build.append(reportNode('span','loadout-item','进化 · '+evolutionInfo(id)[0]));
  if(rewardHistory.fusion)build.append(reportNode('span','loadout-item','融合 · '+fusionNames[rewardHistory.fusion]));
  return build;
}
function showDebrief(won,kept){
  const host=instruments.panel,copy=host.querySelector('.panel-copy');
  const full=won && sector===finaleSector,grade=voyageGrade(voyageStats,won);
  const title=full?'航程完成':won?'安全返航':'航次中断';
  host.classList.add('voyage-result');host.dataset.outcome=full?'clear':won?'return':'loss';
  host.setAttribute('aria-label',title+' · 航次结算');
  const body=reportNode('div','report-body');
  const hero=reportNode('header','flight-hero');
  const medal=reportNode('div','grade-seal',grade??'—');
  medal.setAttribute('aria-label',grade?'评级 '+grade:'旧航次不评级');
  const detail=reportNode('div','flight-outcome');
  if(!won && Number.isInteger(m?.fatalType) && m.fatalType>=0 && m.fatalType!==rigPartType && m.fatalType<labels.length)detail.append(encounterPortrait(m.fatalType));
  const rooms=completedRoutes.reduce((s,row)=>s+row.length,route.length);
  detail.append(reportNode('div','report-label',(silenceLevel?'静默 '+silenceLevel:'常规航次')+'   /   '+rooms+' 舱   /   种子 '+seed),
    reportNode('h2','',title),copy);
  const wallet=reportNode('div','report-wallet');
  wallet.append(reportNode('small','',won?'残响入账':'保留一半残响'),reportNode('b','','+'+kept),reportNode('small','','余额 '+meta.echoes));
  hero.append(medal,detail,wallet);body.append(hero);
  if(voyageStats.activeSeconds){
    const total=Math.round(voyageStats.activeSeconds);
    detail.append(reportNode('small','','本局用时 '+Math.floor(total/60)+' 分 '+total%60+' 秒 · 含选门和整备'));
  }
  if(saveIssue)body.append(reportNode('p','prize-warning',saveIssue));
  const stats=reportNode('div','flight-numbers');
  const seconds=Math.round(elapsed);
  for(const [label,value] of [['战斗用时',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')],
    ['受击',voyageStats.hurt],['回程命中',voyageStats.returns??'—'],['最长连跳',voyageStats.longest],['完美接箭',voyageStats.perfect]]){
    const stat=reportNode('div','');stat.append(reportNode('small','',label),reportNode('b','',value));stats.append(stat);
  }
  if(voyageStats.partial)body.append(reportNode('small','','以下仅统计续航后的操作'));
  body.append(stats);
  const bestRoom=voyageStats.moment;
  if(bestRoom){
    const moment=reportNode('section','voyage-moment');
    moment.style.setProperty('--sector-ink',sectorInks[bestRoom.zone]);
    moment.append(reportNode('b','',bestRoom.won?'代表战斗':'本次交战'),
      reportNode('strong','',momentTitle(bestRoom)),reportNode('span','',momentFacts(bestRoom,voyageStats.battleResults)));
    body.append(moment);
  }
  const entry=full && meta.journal.find(e=>e.id===voyageId);
  const best=entry && bestComparison(entry,meta.bestRuns);
  if(best)body.append(reportNode('p','report-next',best));
  if(voyageStats.returnDamage!==undefined)body.append(reportNode('p','report-next',returnReport(voyageStats)));
  if(voyageStats.evolutionStats)body.append(reportNode('p','report-next',evolutionStatsText(voyageStats.evolutionStats)));
  if(!won && bossPhase && encounter?.type==='boss' && bossRulesVersion>=9 && preferences.hints){
    // The defeat header already names the attack and gives its dodge tip.
    const focus=bossRulesVersion<11?practiceFocus(n,bossPhase,m):n===3?
      '横移躲过冲刺，趁守卫露出破绽追击。':bossPhase===1?bossOpening(n):bossHint(n,bossPhase).split('。')[0]+'。';
    body.append(reportNode('p','report-next','练习目标 · '+focus));
  }
  if(!won)appendReplay(body);
  if(!won && boss?.type===tideBoss && !m.bossMoves && bossRulesVersion<9 && preferences.hints)body.append(reportNode('p','report-next','反潮练习 · 先让箭越过透镜，横移对准球心，金线出现就松手。'));
  body.append(reportRoute());
  if(route.length || completedRoutes.length)body.append(voyageTimeline());
  body.append(reportBuild());
  if(rewardHistory.refit && bossRulesVersion>=9){
    const id=rewardHistory.refit;
    const growth=bossRulesVersion>=13?' · '+growthLabel(id):'';
    body.append(reportNode('p','report-next',refitStyle(id)+growth+' · '+refitContribution(voyageStats)));
    if(bossRulesVersion>=13){
      const fitted=growthCards(id).slice(0,awakeningCost()).map(key=>moduleCatalog[key].name);
      const tip=!voyageStats.finals?.[id]?'触发终极 · '+refitPaths[id].guide:'';
      const row=[fitted.length?'适配 · '+fitted.join('、'):'',tip].filter(Boolean);
      if(row.length)body.append(reportNode('p','report-next',row.join('　')));
    }
  }
  const highlights=moduleHighlights(voyageStats);
  if(voyageStats.finals)body.append(reportNode('p','report-next','终极 · '+finaleReport(voyageStats.finals)));
  if(highlights.length)body.append(reportNode('p','report-next','模块触发次数 · '+highlights.join('　')));
  addUnlocks(body,voyageStats.unlocks??[]);
  if(archiveEnabled && roomVersion){
    const progress=bossRulesVersion>=11?reportNode('details','voyage-progress'):body;
    const pending=unclaimedAchievements(meta);
    const milestones=pendingCareer(meta);
    const duties=stationMarket()?pendingCommissions(meta):[];
    if(progress!==body){
      const count=pending.length+milestones.length+duties.length;
      progress.append(reportNode('summary','','箭术、委托与奖励'+(count?' · '+count+' 项可领取':'')));
      body.append(progress);
    }
    progress.append(reportNode('p','report-next',voyageArrow+'箭 · '+masteryLabel(voyageArrow)));
    if(bossRulesVersion>=8)progress.append(reportNode('p','report-next','镜舱 · 领航委托　'+dutySummary()));
    if(bossRulesVersion>=7 && meta.rival)progress.append(reportNode('p','report-next',
      '复仇目标 · '+bossTitle(meta.rival.room)+' 第 '+meta.rival.phase+' 阶段。再次遇见并击破，航次残响 +5。'));
    if(milestones.length)progress.append(reportNode('p','report-next','航海日志 · 长期任务有 '+careerAmount(milestones)+' 残响可领取。'));
    if(duties.length)progress.append(reportNode('p','report-next','镜舱 · 领航委托有 '+commissionValue(duties)+' 残响可领取。'));
    if(pending.length)progress.append(reportNode('p','report-next','航海日志 · '+pending.length+' 项成就可领取，共 '+achievementPayout(pending)+' 残响。'));
    const goal=nextStyleGoal();
    if(goal)(won?body:progress).append(reportNode('p','report-next',goal));
    if(full){
      const chapter=silenceLetters[silenceLevel]??(silenceLevel>=10?trueEnding:sectorStories[finaleSector]);
      body.append(reportNode('p','report-ending','《'+chapter[0]+'》'+chapter[1]));
    }
  }
  host.prepend(body);body.scrollTop=0;host.scrollTop=0;
}

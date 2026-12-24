// Permanent stats at zero energy, before temporary buffs and enemy mitigation.
// These values also drive the before/after comparison on the shop shelf.
function buildValues(build){
  const profile=arrowProfile(),hasId=id=>build.includes(id);
  return {
    '去程伤害':roundDamage(baseOutboundDamage(level(12,build))+(hasId(19)?2:0)),
    '回程伤害':hasId(18)?0:(profile.recallDamage+level(15,build))*(hasId(20)?2:1),
    '回程宽度':roundDamage(2*recallRadius(build,voyageArrow,0)),
    '续跳半径':profile.jumpRadius+(hasId(18)?2:0),
    '去程速度':roundDamage(10*profile.speedScale*(1+.2*level(13,build))),
    '回程速度':roundDamage(12*profile.speedScale*(profile.returnScale??1)*(1+.25*level(14,build))*(hasId(moduleEffects.ballast)?1.25:1)),
    '移动速度':roundDamage(4*(1+.12*level(16,build))),
    '体力上限':capacity(build)
  };
}
function buildDelta(id){
  const old=buildValues(owned),next=buildValues([...owned,id]);
  return Object.keys(old).filter(name=>next[name]!==old[name])
    .map(name=>name+' '+old[name]+' → '+next[name]).join(' · ');
}
function pairName([left,right]){
  return moduleCatalog[left].name+' ＋ '+moduleCatalog[right].name;
}
function buildLinks(){
  const ready=[],near=[],pool=voyagePool();
  for(const pair of cardCombos){
    const [left,right]=pair;
    if(has(left) && has(right))ready.push(pair);
    else if(has(left) || has(right)){
      const missing=has(left)?right:left;
      if(pool.includes(moduleCatalog[missing]) && eligible(missing))near.push({pair,missing});
    }
  }
  return {ready,near};
}
// Diagnostics stay in memory only. Measure consecutive active frames and
// the first action in a frame through completion of the canvas draw call.
const runTiming={frames:[],actions:[],last:null,pending:null};
function sampleFlightFrame(now,active,drawnAt){
  const stats=runTiming;
  if(active && stats.last!==null && now>stats.last){
    stats.frames.push(now-stats.last);
    if(stats.frames.length>120)stats.frames.shift();
  }
  if(active && stats.pending!==null && drawnAt>=stats.pending){
    stats.actions.push(drawnAt-stats.pending);
    if(stats.actions.length>24)stats.actions.shift();
  }
  stats.last=active?now:null;
  stats.pending=null;
}
function flightDiagnostics(){
  const {frames,actions}=runTiming,heap=performance.memory?.usedJSHeapSize;
  const report=reportNode('details','loadout-note performance-log');
  const fps=frames.length?(frames.length*1000/frames.reduce((x,y)=>x+y,0)).toFixed(1)+' FPS':'等待采样';
  const sorted=[...actions].sort((x,y)=>x-y);
  const response=sorted.length?sorted[Math.ceil(.95*sorted.length)-1].toFixed(1)+' 毫秒':'等待操作';
  const mib=bytes=>(bytes/1048576).toFixed(1)+' MiB';
  const replaySize=replayFrames.reduce((sum,f)=>sum+f.image.width*f.image.height*4,0);
  report.append(reportNode('summary','','本机性能 · '+fps),
    reportNode('p','','最近 '+frames.length+' 帧 · 超过 33 毫秒 '+frames.filter(ms=>ms>33).length+' 帧。'),
    reportNode('p','','最近 '+actions.length+' 次操作到绘制完成的 P95 估算 '+response+'，不含屏幕显示延迟。'),
    reportNode('p','','JS 堆 '+(Number.isFinite(heap)?mib(heap):'浏览器未提供')+' · 复盘像素约 '+mib(replaySize)+'。仅本页采样。'));
  report.append(reportNode('p','',sound.musicDiagnostics()));
  return report;
}
function showLoadout(){
  const {ready,near}=buildLinks(),host=instruments.panel;
  panel(equippedArrowName()+'　·　'+owned.length+' 件模块　·　'+ready.length+' 组联动',[
    ['返回暂停菜单',()=>{showPause();host.querySelector('[aria-controls="loadout"]')?.focus();}],
    ['继续游戏',()=>{activateScene();draw();}]
  ]);
  host.classList.add('loadout');host.setAttribute('aria-label','本局配装');
  const area=reportNode('section','loadout-body');area.id='loadout';
  const stats=reportNode('div','loadout-values');
  for(const [key,value] of Object.entries(buildValues(owned))){
    const row=reportNode('div','');
    row.append(reportNode('small','',key),reportNode('strong','',String(value)));stats.append(row);
  }
  area.append(stats,reportNode('p','loadout-note','单箭 · 零频能 · 主动回程。距离按格，速度按格/秒，未计临时增益和敌方防御。'));
  for(const id of rewardHistory.evolutions??[])area.append(reportNode('p','loadout-note','进化 · '+evolutionInfo(id).slice(0,2).join('　')));
  const fusion=rewardHistory.fusion;
  if(fusion)area.append(reportNode('p','loadout-note','融合 · '+fusionNames[fusion]+'　'+fusionEffects[fusion]));
  if(rewardHistory.refit){
    const id=rewardHistory.refit,extra=bossRulesVersion>=8 && bossRulesVersion<13 && advancedRefits[id] && !!encounter;
    const until=m?.counterUntil??m?.rhythmUntil;
    let progress=extra?' 本舱追加 '+(m.advancedUses??0)+'/2。':'';
    if(bossRulesVersion>=9 && encounter){
      progress+=' 本舱'+refitContribution(m);
      if(until>t && (m.advancedUses??0)<2)progress+=' · 余 '+(until-t).toFixed(1)+' 秒';
    }
    area.append(reportNode('p','loadout-note','航程改装 · '+refits[id][0]+(bossRulesVersion>=9?' · '+refitStyle(id):'')+'　'+refitEffect(id)+progress));
    if(bossRulesVersion>=13){
      const equipped=growthCards(id),rank=refitRank(id),path=refitPath(id);
      const next=moduleOptions(voyagePool(),owned,voyageArrow).filter(card=>growthTip(card)).slice(0,3);
      const remaining=(rank===2?awakeningCost():2)-equipped.length;
      const hint=bossRulesVersion>=27 && rank===2?
        (equipped.length>=4?taskText(id):'再装 '+remaining+' 件进入觉醒准备。'+taskText(id)):
        rank===3?(bossRulesVersion>=27?path.awake:path.guide):('再装 '+remaining+' 件不同的适配模块，'+(rank===2?path.awake:path.core));
      const summary=growthLabel(id)+(equipped.length?' · '+equipped.map(key=>moduleCatalog[key].name).join('、'):'');
      area.append(reportNode('p','loadout-note',summary+'。'+hint+(hint.endsWith('。')?'':'。')+(next.length?'本区可找 '+next.map(card=>card.name).join('、')+'。':'')));
    }
  }
  if(voyageArrow==='静默' && has(moduleEffects.silentLine) && finaleHint('silent'))
    area.append(reportNode('p','loadout-note',finaleHint('silent')+' 三格亮满后发箭。'));
  if(encounter && m?.finals)area.append(reportNode('p','loadout-note','本舱终极 · '+finaleReport(m.finals)));
  if(rewardHistory.reserved!==undefined)area.append(reportNode('p','loadout-note','下家流动商店留货 · '+moduleCatalog[rewardHistory.reserved].name));
  appendRelicRack(area);
  const rack=reportNode('div','loadout-rack');
  for(const id of new Set(owned)){
    const card=moduleCatalog[id],item=reportNode('details',''),label=reportNode('summary','');
    label.append(moduleIcon(card),card.name+(level(id)>1?' ×'+level(id):''));
    item.append(label,reportNode('p','',moduleDescription(card)));rack.append(item);
  }
  if(owned.length)area.append(reportNode('h3','','已装配 · 点击查看效果'),rack);
  else area.append(reportNode('p','loadout-note','尚未装配模块。清场后挑选第一件。'));
  const addPair=(pair,missing)=>{
    const row=reportNode('div','loadout-pair');
    if(missing!==undefined)row.append(reportNode('small','','还差「'+moduleCatalog[missing].name+'」'));
    row.append(reportNode('b','',pairName(pair)),reportNode('p','',pair[2]));area.append(row);
  };
  if(ready.length)area.append(reportNode('h3','','已成型'));
  for(const pair of ready)addPair(pair);
  if(near.length)area.append(reportNode('h3','','本区可补齐'));
  for(const {pair,missing} of near)addPair(pair,missing);
  area.append(reportNode('p','loadout-note','回程夹角　金色表示当前直伤预计可击破，红色表示首领破绽。移动会改变命中结果。'));
  area.append(flightDiagnostics());
  host.append(area);host.scrollTop=0;
  host.querySelector('button').focus({preventScroll:true});
}
let linkTimer;
function clearLinkNotice(){
  clearTimeout(linkTimer);document.getElementById('link-earned')?.remove();
}
function announceRefit(id,upgrade=false,pairs=[]){
  clearLinkNotice();
  const box=reportNode('aside','link-earned legend-earned'),icon=document.createElement('canvas');
  icon.width=icon.height=32;icon.getContext('2d').drawImage(refitTile(id),0,0);
  box.id='link-earned';box.setAttribute('role','status');box.style.borderColor=refitArt[id][0];
  const modern=bossRulesVersion>=13,rank=modern?refitRank(id):0;
  const ready=bossRulesVersion>=27 && rank===2 && growthCards(id).length>=4;
  const title=ready?'觉醒准备':upgrade?(rank===3?'流派觉醒':'改装强化'):'改装成型';
  const name=refitStyle(id)+(modern?' · '+growthLabel(id):'');
  const path=modern && refitPath(id);
  const detail=ready?taskText(id):modern?(rank===3?path.awake:rank===2?path.core:path.base):refits[id][0]+' · 每舱重置';
  if(bossRulesVersion>=27 && upgrade && rank===3 && motionLevel()){
    if(phase==='play' && m.sortie?.awakeAt===t){
      // Combat uses a small canvas banner below the bullet layer.
      box.classList.add('awakening-status');
    }else{
      const crest=reportNode('div','awakening-crest');
      const offsets=[[-88,-22],[88,-22],[-88,22],[88,22]];
      for(const [i,key] of growthCards(id).slice(0,4).entries()){
        const tile=moduleIcon(moduleCatalog[key]);
        tile.style.setProperty('--dx',offsets[i][0]+'px');tile.style.setProperty('--dy',offsets[i][1]+'px');
        crest.append(tile);
      }
      const center=icon.cloneNode();center.getContext('2d').drawImage(icon,0,0);
      crest.append(center);box.append(crest);
    }
  }
  box.append(icon,reportNode('small','',title),reportNode('b','',name),reportNode('span','',detail));
  if(pairs.length)box.append(reportNode('span','','联动 · '+pairs.map(pairName).join('、')));
  instruments.panel.parentNode.append(box);
  linkTimer=setTimeout(clearLinkNotice,upgrade?3200:2400);
}
function announceLinks(pairs,id){
  clearLinkNotice();
  const box=reportNode('aside','link-earned');
  box.id='link-earned';box.setAttribute('role','status');
  const card=moduleCatalog[id],legend=card.quality==='legendary';
  if(legend){
    box.classList.add('legend-earned');
    box.append(moduleIcon(card),reportNode('small','','传说入舱'),reportNode('b','',card.name));
    if(!pairs.length)box.append(reportNode('span','',moduleDescription(card)));
    else box.append(document.createElement('br'));
  }
  if(pairs.length)box.append(reportNode('small','','构筑成型'));
  for(const pair of pairs)box.append(reportNode('b','',pairName(pair)),reportNode('span','',pair[2]));
  instruments.panel.parentNode.append(box);
  sound.play(legend?'award':'link');
  linkTimer=setTimeout(clearLinkNotice,3200);
}
// The next action dismisses a toast without eating the click or key.
document.addEventListener('pointerdown',clearLinkNotice,true);
document.addEventListener('keydown',event=>{if(!event.repeat)clearLinkNotice();},true);
function shelfSuggestion(item){
  if(item.sold || !eligible(item.id) || shopPrice(item.price)>crystals)return null;
  const card=moduleCatalog[item.id],links=combosWith(item.id,owned);
  if(links.length)return {score:10+links.length,reason:'补齐 '+links.map(pairName).join('、')};
  if(item.id===17 && voyagePoolVersion<8 && health<=2)return {score:8,reason:'体力偏低，立即回复 2 点'};
  const tip=growthTip(card);
  if(tip)return {score:refitRank(rewardHistory.refit)>0?9:7,reason:tip};
  if(card.arrow===voyageArrow)return {score:6,reason:voyageArrow+'箭专属'};
  if(card.kind==='dual')return {score:5,reason:'同时利用两种已装频段'};
  if(card.kind==='basic' && has(item.id) && buildDelta(item.id))return {score:4,reason:'强化已有的'+card.name};
  if(card.kind==='branch' && card.roots.every(has))return {score:3,reason:'配合已装的'+moduleCatalog[card.roots[0]].name};
  return null;
}
function recommendShelf(shelf){
  let best;
  for(const item of shelf){
    const suggestion=shelfSuggestion(item);
    if(suggestion && (!best || suggestion.score>best.score))best={item,...suggestion};
  }
  return best;
}

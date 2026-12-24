const instruments = Object.fromEntries([
  'room','room-number','target-name','target-meter','wave-reserve','encounter','life-caption','life-value',
  'battle-goal','goal-action','goal-progress',
  'life-pips','threat','cast-tip','pause','build','panel','logbook','log-toggle','log-close','crystals','frequency','swap-arrow','stick','tuning-open','smith-open','mirror-open','wardrobe-open'
].map(id => [id,document.getElementById(id)]));

// Rasterize the short HUD legends at their original pixel size. The same words remain
// available to screen readers and browsers without the preferred local Chinese font.
function pixelLabel(id,text) {
  const node=instruments[id];
  if (node.dataset.value===text) return;
  const bitmap=document.createElement('canvas');
  const g=bitmap.getContext('2d');
  const font=/^[\d/]+$/.test(text)?'bold 20px "Courier New",monospace':'bold 20px SimSun, "Songti SC", "Noto Serif CJK SC", serif';
  g.font=font;
  bitmap.width=Math.ceil(g.measureText(text).width)+2; bitmap.height=23;
  g.font=font; g.textBaseline='alphabetic'; g.fillStyle='#fff0cf'; g.fillText(text,1,19);
  const pixels=g.getImageData(0,0,bitmap.width,bitmap.height);
  for (let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]>=126?255:0;
  g.putImageData(pixels,0,0);
  bitmap.textContent=text; bitmap.setAttribute('aria-hidden','true');
  node.dataset.value=text; node.setAttribute('aria-label',text); node.replaceChildren(bitmap);
}
function hudText(id,text) {
  if (instruments[id].textContent!==text) instruments[id].textContent=text;
}
function setBookOpen(open) {
  instruments.logbook.hidden=!open;
  instruments.panel.hidden=open;
  instruments.pause.inert=open;
  trainingGuide.inert=open;
  instruments['log-toggle'].setAttribute('aria-expanded',String(open));
  instruments.panel.querySelector('[aria-controls="logbook"]')?.setAttribute('aria-expanded',String(open));
  if (open) {
    const lesson=document.getElementById('training-report'),close=instruments['log-close'];
    lesson.hidden=!training;
    document.getElementById('voyage-report').hidden=Boolean(training);
    const stats=document.getElementById('voyage-stats');
    stats.hidden=Boolean(training);
    if(!training)stats.textContent=comparisonMode?comparisonReadout(comparisonResult(),voyageArrow,owned):currentReportSummary();
    document.getElementById('log-title').textContent=training?'训练战报':comparisonMode?'箭型对照战报':'航次战报';
    if(training){
      lesson.textContent='训练舱 · 第 '+(training.step+1)+'/'+trainingTitles.length+' 步 · '+trainingTitles[training.step]+
        '\n回程命中 '+m.back+' 次 · 躲弹 '+(training.dodged??0)+'/3';
    }else{
      document.getElementById('room-summary').textContent=readableReport(logs);
      const details=document.getElementById('records').closest('details');
      if(details)details.hidden=!trialMode && !new URLSearchParams(location.search).has('dev');
      renderRouteMap();
    }
    renderTrialDraft();
    close.textContent=phase==='paused'?'返回暂停菜单':'收起';
    close.setAttribute('aria-label',phase==='paused'?'返回暂停菜单':'收起战报');
    instruments.logbook.scrollTop=0;
    close.focus({preventScroll:true});
  }
}
instruments['log-toggle'].onclick=()=>setBookOpen(instruments.logbook.hidden);
instruments['log-close'].onclick=()=>{
  setBookOpen(false);
  const trigger=instruments.panel.querySelector('[aria-controls="logbook"]')??instruments['log-toggle'];
  trigger.focus({preventScroll:true});
};
document.addEventListener('keydown',event=>{
  if (event.key!=='Escape' || event.repeat) return;
  if (!instruments.logbook.hidden) instruments['log-close'].click();
  else if (Object.hasOwn(baseFacilities,phase))closeBaseFacility();
  else if (phase==='hub' || phase==='play' || phase==='paused') instruments.pause.click();
});

// Seven rows, high bit at the left. Index is the permanent module ID.
// Hue denotes the band, a split hue denotes a dual, corner dots denote quality.
const moduleGlyphs=[
  [28,6,12,24,60,12,24],[1,7,13,24,48,96,64],[7,3,21,8,20,32,96], // 跃频
  [28,54,99,73,99,54,28],[8,42,85,93,85,42,8],[65,99,85,73,85,99,65], // 标频
  [99,65,93,28,93,65,99],[8,28,42,73,8,28,62],[4,36,72,125,72,36,4], // 截频
  [1,7,15,28,40,80,32],[2,7,2,20,42,42,20],[65,34,8,54,8,34,65],
  [8,28,62,107,8,8,8],[0,36,18,9,18,36,0],[0,18,36,72,36,18,0],
  [16,32,127,33,17,2,28],[12,12,8,24,56,124,2],[28,20,119,65,119,20,28],
  [1,3,6,12,24,48,96],[8,42,42,127,42,42,8],[63,65,5,9,17,33,31],[8,28,42,73,85,34,8],
  [14,3,38,76,30,70,36],[99,65,14,24,60,65,99],[99,93,34,42,34,93,99],
  [7,3,13,120,13,3,7],[73,42,28,85,28,42,73],[65,93,50,42,38,93,65],
  [8,28,62,8,8,42,73],[0,72,36,18,9,18,36],[28,34,65,65,5,6,7],
  [0,54,54,54,0,28,62],[3,5,10,20,40,80,96],[28,14,83,33,83,14,28],
  [28,42,73,79,65,34,28],[9,18,63,36,126,72,16],[56,68,84,68,58,7,2],
  [31,17,125,85,95,68,124],[34,85,85,34,85,85,34],[127,34,20,8,28,54,127],
  [65,74,20,46,20,74,65],[8,20,34,0,8,20,34],[1,19,54,108,54,19,1],
  [99,65,16,63,16,65,99],[28,8,42,44,32,34,28],[8,28,54,34,99,127,8],
  [65,34,20,127,20,34,65],[2,7,34,112,34,23,10],[99,65,36,18,36,65,99],
  [8,42,42,42,127,62,8],[127,65,93,85,93,73,93],[24,12,24,48,28,6,12],
  [1,3,39,12,24,48,0],[2,127,2,0,32,127,32],[99,54,28,8,28,54,99],
  [65,34,20,8,8,28,8],[8,28,8,73,73,42,28],[62,65,93,93,93,65,62],
  [7,5,5,5,29,59,16],[1,3,4,127,16,96,64],
  [1,3,16,56,16,96,64],[8,28,8,85,42,85,42],[8,62,65,73,65,34,28],
  [8,62,99,73,65,34,28] // 回充护盾
];
const serviceGlyphs={
  contract:[126,66,90,66,90,66,126],crystal:[28,54,107,107,54,28,8],heal:[28,28,127,127,127,28,28],
  reroll:[29,35,71,0,113,98,92],lock:[28,34,34,127,119,119,127],
  unlock:[28,34,32,127,119,119,127],banish:[28,34,69,73,81,34,28],
  forged:[8,28,62,8,28,62,8],scrapped:[32,112,57,20,14,31,4],
  refit:[34,34,62,28,8,8,28],hold:[127,65,65,65,73,85,99]
};
function pixelBadge(rows,inks,quality){
  const icon=document.createElement('canvas');
  icon.width=icon.height=11;icon.className='pixel-badge';icon.setAttribute('aria-hidden','true');
  const g=icon.getContext('2d');
  g.fillStyle='#18182e';g.fillRect(1,0,9,11);g.fillRect(0,1,11,9);
  for(let y=0;y<7;y++)for(let x=0;x<7;x++){
    if(!(rows[y] & (64>>x)))continue;
    g.fillStyle=inks.length===2 && x+y>6?inks[1]:inks[0];g.fillRect(x+2,y+2,1,1);
  }
  const grade=quality==='legendary'?3:quality==='rare'?2:1;
  g.fillStyle=['','#acd6d7','#cfaaff','#ffd480'][grade];
  for(let i=0;i<grade;i++){g.fillRect(1+2*i,0,1,1);g.fillRect(9-2*i,10,1,1);}
  return icon;
}
function moduleIcon(card){
  const inks=card.roots.map(root=>bands.find(b=>b.root===root).color);
  if(!inks.length)inks.push(card.arrow?'#ffe1a3':card.kind==='distortion'?'#ff98ab':'#a8e9ec');
  const icon=pixelBadge(moduleGlyphs[card.id],inks,card.quality);
  icon.dataset.glyph=card.id;
  return icon;
}
function serviceIcon(id){
  return pixelBadge(serviceGlyphs[id],[({heal:'#94f7c8',banish:'#ff9eac',crystal:'#ffdf84',forged:'#ffdf84',refit:'#caa5ff'})[id]??'#99dff8']);
}
function renderModuleCard(button,card,options){
  const label=document.createElement('small'),icon=moduleIcon(card);
  const bandNames=card.roots.map(id=>moduleCatalog[id].name);
  label.textContent=qualityNames[card.quality]+' · '+(card.arrow?card.arrow+'箭专属':bandNames.join('＋')||(card.kind==='distortion'?'失真':'通用'));
  const title=document.createElement('strong'),description=document.createElement('span');
  title.textContent=card.name+(card.kind==='basic' && has(card.id)?' · '+(level(card.id)+1)+' 级':'');
  description.textContent=moduleDescription(card);
  button.dataset.module=card.id;button.dataset.quality=card.quality;
  button.classList.add('module-card');button.append(label,icon,title,description);
  const [pair]=combosWith(card.id,owned);
  let comboText=pair?.[2];
  if(rewardHistory.version===1 && phase==='end'){
    if(card.kind==='basic' && has(card.id))title.textContent=card.name+' · '+level(card.id)+' → '+(level(card.id)+1)+' 级';
    if(card.kind==='root' && !has(card.id)){
      const open=voyagePool().filter(c=>c.kind==='dual' && c.roots.includes(card.id) && canTakeModule(c,[...owned,card.id],poolArrow()));
      if(open.length)comboText='可解锁双频模块「'+open.map(c=>c.name).join('」「')+'」。';
    }
    const tags=[options.fresh?'新':'',card.kind==='dual' || comboText?'联动':'',options.locked?'已锁定':''].filter(Boolean);
    if(tags.length){
      const flags=document.createElement('small');flags.className='card-flags';flags.textContent=tags.join(' · ');label.append(' ',flags);
    }
    if(options.locked)button.dataset.locked='true';
    const band=bands.find(b=>b.root===card.roots[0]);
    button.style.setProperty('--card-band',band?.color??'#9bbac5');
    const stat=document.createElement('small');stat.className='card-stat';stat.textContent=rewardMagnitude(card);button.append(stat);
    if(bossRulesVersion>=13 && rewardHistory.refit){
      const tip=growthTip(card);
      if(tip){
        const id=rewardHistory.refit,rank=refitRank(id);
        const path=refitPath(id);
        const awakens=rank===2 && growthCards(id).length+1===awakeningCost();
        const upgrade=awakens?(bossRulesVersion>=27 && !canAwaken()?taskText(id):path.awake):rank===1?path.core:'';
        button.title=upgrade||path.guide;
        button.append(reportNode('small','growth-stat',tip+(upgrade?' · '+upgrade:'')));
        if(!upgrade)button.setAttribute('aria-description',button.title);
      }
    }
    attachCardDemo(button,icon,card);
  }
  if(comboText){
    const combo=document.createElement('small');combo.className='combo';combo.textContent=comboText;button.append(combo);
  }
}
// Historical journals store human-readable rows, including the older debug
// suffix. Keep the original for export and derive the short view on display.
function readableReport(rows){
  return rows.map(row=>{
    const [headline,metrics]=row.split(' · 主动收箭 ');
    if(!metrics)return row.replaceAll('频晶','晶币');
    const first=metrics.split(' · 首次触发 ')[1]?.split(' · ')[0];
    const names=first?.split(' / ').filter(s=>s.endsWith(' 秒')).map(s=>s.replace(/ [\d.]+ 秒$/,''));
    const fatal=metrics.split(' · 致命一击：')[1];
    const skills=metrics.split(' · 进化贡献 · ')[1]?.split(' · ')[0];
    return headline.replace(" · 受伤 "," · 受击 ")+(names?.length?' · 触发 '+names.join('、'):'')+
      (skills?'\n  进化贡献 · '+skills:'')+(fatal?'\n  致命一击 · '+fatal:'');
  }).join('\n');
}
function panel(message,actions=[]) {
  stopCardDemo?.();
  instruments.panel.classList.remove('relic-choice','relic-swap','voyage-result','boss-prize','refit-prize','station-shop','station-scene','commission-board','station-service','station-prep','loadout');
  if(['menu','paused','play'].includes(phase))clearLinkNotice();
  instruments.panel.removeAttribute('data-outcome');
  instruments.panel.setAttribute('aria-label','舱段操作');
  document.body.dataset.phase=phase;
  doorLayer.inert=phase!=='hub';
  const pause=instruments.pause;
  pause.disabled=phase!=='hub' && phase!=='play' && phase!=='paused';
  pause.title=phase==='paused'?'继续':'暂停'; pause.setAttribute('aria-label',pause.title);
  const copy=document.createElement('p');
  copy.className='panel-copy'; copy.textContent=message; instruments.panel.replaceChildren(copy);
  instruments.panel.classList.toggle('module-choice',actions.some(([, ,options])=>options?.card));
  if (!actions.length) {setBookOpen(false);return;}
  const group=document.createElement('div'); group.className='panel-actions';
  for (const [label,action,options={}] of actions) {
    const button=document.createElement('button'); button.className='action'; button.type='button';
    const split=label.indexOf('　');
    if(options.card)renderModuleCard(button,options.card,options);
    else if (split<0) button.textContent=label;
    else {
      const description=document.createElement('span'); description.textContent=label.slice(split+1);
      button.append(label.slice(0,split)+'　',description);
    }
    if(options.relic){
      button.dataset.relic=options.relic;
      button.style.setProperty('--relic',relicTints[relicCatalog[options.relic][1]]);
      button.prepend(relicIcon(options.relic));
    }
    if(options.badge)button.prepend(serviceIcon(options.badge));
    if(options.glyph!==undefined)button.prepend(moduleIcon(moduleCatalog[options.glyph]));
    if(options.detail){
      const detail=document.createElement('small');detail.className='tuning-price';detail.textContent=options.detail;button.append(detail);
    }
    if(options.controls)button.setAttribute('aria-controls',options.controls);
    if(options.tip){button.title=options.tip;button.setAttribute('aria-description',options.tip);}
    button.disabled=Boolean(options.disabled);
    button.onclick=()=>{if(instruments.panel.contains(button))action();}; group.append(button);
  }
  instruments.panel.append(group);
  if(phase==='end' && sector===finaleSector && pendingReward)updateSectorIntel();
}
function stickLabel(){return preferences.stickRight?'右摇杆':'左摇杆';}
function updateControlLabel(){
  const movement=usingTouchInput()?'用'+stickLabel():'用 WASD 或方向键';
  const action=usingTouchInput()?'按住战场':'按住空格或鼠标左键';
  playCanvas.setAttribute('aria-label',doorway?movement+'走进舱门，也可以选中舱门前往':
    training?.step===3?movement+'横移，躲开三发点射':movement+'移动，'+action+'发箭，松开召回');
}
function updateRoomHud() {
  setBookOpen(false);
  const inHall=Boolean(doorway), node=training?null:currentNode();
  document.body.dataset.scene=inHall?'hub':'battle';
  doorLayer.hidden=!inHall;
  updateControlLabel();
  if(arenaElement)arenaElement.setAttribute('aria-label',inHall?(doorway.kind==='base'?'中转舱':'舱室出口'):'战场');
  const title=activeRoomTitle();
  pixelLabel('room',training?'训练舱':sector===relaySector?'中继站·'+title:sector===2?'内核·'+title:sector===1?'船坞·'+title:sector===finaleSector && n>=0?'终局·'+title:title);
  const progress=node && chartProgress(chart,node);
  pixelLabel('room-number',training?(training.step+1)+'/'+trainingTitles.length:sparring?.rush?(sparring.zone+1)+'/4':sparring?'练习':comparisonMode?'对照':progress?progress.step+'/'+progress.total:'');
  pixelLabel('life-caption','体力');
  const modules=[...new Set(owned)].map(i=>qualityNames[moduleCatalog[i].quality]+'·'+moduleCatalog[i].name+(level(i)>1?' ×'+level(i):''));
  for(const id of rewardHistory.evolutions??[])modules.push('进化·'+evolutionInfo(id)[0]);
  if(rewardHistory.fusion)modules.push('融合·'+fusionNames[rewardHistory.fusion]);
  hudText('build',equippedArrowName()+' · 调音模块　'+(modules.join(' / ')||'无'));
}
const arrowCues={hand:'按住发箭',out:'松开召回',wait:'悬停收箭',held:'松手硬拽',back:'哨箭返航'};
const sectorIntel=document.getElementById('sector-intel'),intelHome=sectorIntel.parentNode;
const threatChip=document.getElementById('threat-chip');
const terrainChip=document.createElement('small');
terrainChip.className='crystal-chip terrain-chip';terrainChip.hidden=true;
terrainChip.textContent='▧';threatChip.after(terrainChip);
const bossSilhouettes=[
  [[7,16,-1,48]],[[8,0,10,31],[8,49,10,31],[9,18,0,44]],
  [[5,9,12,27],[5,44,12,27],[9,23,2,34]],[[9,17,0,46]]
];
function bossPortraitReady(room){
  if(room===relayBossRoom)return relayArt.complete;
  if(rotationRoom(room))return !!hullArt.naturalWidth;
  return !!guardianArt.naturalWidth || (guardianArt.complete && !!actors.naturalWidth);
}
function paintBossPortrait(g,room,s){
  if(room===relayBossRoom)return paintRegionalPortrait(g,dispatcher);
  if(rotationRoom(room))return paintBossGlyph(g,room-firstRotationRoom,40,22,3);
  if(paintGuardianPortrait(g,s))return;
  if(!guardianArt.complete){
    guardianArt.addEventListener('load',()=>paintGuardianPortrait(g,s),{once:true});
    return;
  }
  const cell=actors.naturalWidth/4;
  if(cell)for(const [tile,x,y,size] of bossSilhouettes[s])g.drawImage(actors,tile%4*cell,Math.floor(tile/4)*cell,cell,cell,x,y,size,size);
}
function updateSectorIntel(){
  const arrival=!training && !comparisonMode && nodeId===chart?.start && !doorway;
  const prep=arrival && sector===finaleSector && phase==='end' && !!pendingReward;
  const visible=prep || (arrival && phase==='play' && t<4.2);
  const parent=prep?instruments.panel:intelHome;
  if(sectorIntel.parentNode!==parent)parent.prepend(sectorIntel);
  sectorIntel.hidden=!visible;
  if(!visible)return;
  const room=chart.nodes[chart.boss].room;
  const name=planFor(sector).name+'首领 · '+bossTitle(room)+'　'+bossHint(room);
  if(sectorIntel.lastElementChild.textContent!==name)sectorIntel.lastElementChild.textContent=name;
  if(sectorIntel.dataset.room===String(room))return;
  sectorIntel.dataset.zone='0'+(voyageOrder(bossRulesVersion).indexOf(sector)+1);
  sectorIntel.style.setProperty('--zone-ink',sectorInks[sector]);
  if(!bossPortraitReady(room))return;
  const canvas=sectorIntel.firstElementChild,g=canvas.getContext('2d');
  g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;
  paintBossPortrait(g,room,sector);
  g.globalCompositeOperation='source-in';g.fillStyle=sectorInks[sector];g.fillRect(0,0,80,44);g.globalCompositeOperation='source-over';
  sectorIntel.dataset.room=String(room);
}
function positionSwapTarget(button){
  const x=(arcadeView.left+a.x*pixelsPerUnit)/playCanvas.width;
  const y=(arcadeView.top+a.y*pixelsPerUnit)/playCanvas.height;
  let left=x*100+'%',top=y*100+'%',besideStick=false;
  const stick=instruments.stick,radius=stick.offsetWidth/2;
  if(radius){
    // The full-screen arena and the stick share landscape layout coordinates, even after rotation.
    const centerX=stick.offsetLeft+radius,centerY=stick.offsetTop+radius;
    const half=button.offsetWidth/2,gap=8;
    const dx=Math.max(0,Math.abs(x*playCanvas.clientWidth-centerX)-half);
    const dy=Math.max(0,Math.abs(y*playCanvas.clientHeight-centerY)-half);
    besideStick=Math.hypot(dx,dy)<radius+gap;
    if(besideStick){
      left=centerX+(centerX>playCanvas.clientWidth/2?-1:1)*(radius+gap+half)+'px';
      top=centerY+'px';
    }
  }
  button.classList.toggle('beside-stick',besideStick);
  button.style.left=left;button.style.top=top;
}
function updateSwapTarget(){
  const button=instruments['swap-arrow'];
  button.hidden=!swapTargetVisible();
  if(button.hidden)return;
  positionSwapTarget(button);
  const remaining=(m.swapReady??0)-t,clear=swapLandingClear();
  button.disabled=remaining>1e-9 || !clear;
  const label=remaining>1e-9?Math.ceil(remaining)+' 秒':clear?'换位':'落点受阻';
  if(button.firstElementChild.textContent!==label)button.firstElementChild.textContent=label;
}
// The goal keeps its own row even when an elite or a charging enemy takes over the meter.
function updateBattleGoal(){
  const goal=instruments['battle-goal'];
  if(interlude?.mode==='clear'){
    const {title,remaining,expired}=interlude.result;
    goal.hidden=false;goal.dataset.highlight='true';
    hudText('goal-action',title);
    hudText('goal-progress',remaining?'撤离 '+remaining:expired?'悬赏超时':'已完成');
    return;
  }
  const visible=phase==='play' && !doorway && !training && !sparring && n>=0 && !!encounter;
  if(goal.hidden===visible)goal.hidden=!visible;
  if(!visible)return;
  const s=m.sortie;
  const mission=activeMission();
  const final=!!s && wave===sortieWaves(n,encounter.formation,currentNode());
  const percent=e=>Math.ceil(Math.max(0,e.hp)*100/e.maxHp)+'%';
  const count=remainingEnemies()+waveReserve.length;
  let action='消灭全部敌人',progress=(s && !final?'本波余 ':'剩 ')+count;
  switch(mission){
    case '首领战':
      action='击破首领';progress=percent(boss);break;
    case '精英战':
      action='消灭精英与护卫';break;
    case '突破战':case '追猎战':
      action=(final?'':'末波')+(mission==='突破战'?'击破金环堡垒':'击破金环目标');
      if(final)progress=percent(es[s.targets[0]]);
      break;
    case '拆解战':
      action=final?'拆除供能塔':'末波拆除双塔';
      if(final)progress=s.targets.filter(i=>es[i].hp<=0).length+'/2';
      break;
    case '防守战':case '生存战':
      action=(final?'':'末波')+(mission==='防守战'?'守住闸门':'生存');
      if(final)progress='剩 '+Math.max(0,Math.ceil(s.deadline-t))+' 秒';
      else action+=' '+missionSeconds[mission]+' 秒';
      break;
    case '悬赏战':
      action=!final?'清场 · 末波悬赏':s.bonus?'清场 · 悬赏已得':
        t>s.deadline?'清场 · 悬赏结束':'清场 · 悬赏 '+Math.ceil(s.deadline-t)+' 秒';
      break;
  }
  const highlight=t<4.2 || (final && t-s.started<2.2);
  if(goal.dataset.highlight!==String(highlight))goal.dataset.highlight=String(highlight);
  hudText('goal-action',action);
  hudText('goal-progress',progress);
}
function updateBattleHud() {
  updateBattleGoal();
  updateRelicStrip();
  updateSwapTarget();
  updateSectorIntel();
  const threat=!training && !doorway && n>=0 && encounter?.threat;
  const terrain=phase==='play' && !training && !doorway && encounter?.terrain!==undefined?
    sectorTerrains[sector][encounter.terrain]:null;
  const cover=phase==='play' && !training && !doorway && deckPlan;
  terrainChip.hidden=!terrain && !cover;
  const name=(terrain?.[0]??'')+(cover?.name??'');
  if(!terrainChip.hidden && terrainChip.dataset.name!==name){
    terrainChip.dataset.name=name;
    terrainChip.title=(terrain?terrain[0]+' · '+terrain[1]:'')+(cover?cover.name+' · '+cover.hint:'');
    terrainChip.setAttribute('aria-label',terrainChip.title);
  }
  const challenge=!training && !doorway && encounter?.type==='challenge';
  threatChip.hidden=!(threat || challenge || sparring?.rush) || phase!=='play';
  if(!threatChip.hidden){
    const label=sparring?.rush?rushHud():battleObjective();
    const seconds=challenge && encounter.rule==='限时'?fightLimit()-t:threat==='限时'?fightLimit(false)-t:Infinity;
    const urgency=seconds<0 || (challenge && encounter.rule==='无伤' && m.hurt)?'lost':seconds<=5?'last':seconds<=10?'soon':'';
    if(threatChip.dataset.urgency!==urgency)threatChip.dataset.urgency=urgency;
    if(threatChip.textContent!==label)threatChip.textContent=label;
  }
  const max=capacity(), hp=Math.max(0,p.hp), pips=instruments['life-pips'];
  const sortie=phase==='play' && m.sortie;
  if(!sortie || !boss)delete instruments.encounter.dataset.cuts;
  const waiting=waveReserve.length;
  instruments['wave-reserve'].hidden=waiting===0;
  if(waiting)hudText('wave-reserve','待援 '+waiting);
  const life=hp+'/'+max;
  if (instruments['life-value'].dataset.value!==life) {
    pixelLabel('life-value',life);
    pips.replaceChildren(...Array.from({length:max},(_,i)=>{
      const pip=document.createElement('i'); if(i<hp)pip.className='full'; return pip;
    }));
  }
  const atBase=doorway?.kind==='base';
  hudText('crystals',sortie && plateEnabled()?(sortie.plate?'护盾 ×'+sortie.plate:'充能 '+sortie.charge+'/'+plateHits(sector)):atBase?'残响 '+meta.echoes:'晶币 '+crystals);
  const showBase=atBase && phase==='hub' && !dailyMode;
  facilityToggle.hidden=!showBase || facilityToggle.getAttribute('aria-expanded')==='true';
  for(const facility of Object.keys(baseFacilities)){
    const button=instruments[facility+'-open'];
    button.hidden=!showBase || !facilityToggle.hidden;
    if(showBase){
      const relevant=facility==='smith'?archiveFacts.has('sector/0'):facility==='wardrobe'?archiveFacts.has('arrival/core'):meta.echoes>=30;
      button.classList.toggle('facility-new',expandedGrowth() && relevant && !archiveFacts.has('facility/'+facility));
    }
  }
  document.getElementById('archive-open').hidden=!archiveEnabled || !atBase || phase!=='hub';
  if(atBase)hudText('mirror-open',silenceLevel?'镜舱 · 静默 '+silenceLevel:stationMarket()?'镜舱 · 委托':'镜舱');
  if(atBase)hudText('smith-open',voyageArrow==='标准'?'箭匠':'箭匠 · '+voyageArrow+'箭');
  instruments.crystals.hidden=!!training || Object.hasOwn(baseFacilities,phase) ||
    (phase==='end' && pendingReward?.kind==='shop');
  instruments.frequency.hidden=!!doorway || n<0 || phase==='end';
  if(doorway || n<0){
    instruments.encounter.dataset.phases='';
    const node=currentNode(),{step,total}=chart?chartProgress(chart,node):{step:0,total:1};
    updateTargetMeter(node?'航程 '+step+'/'+total:'外环 · 待出航',step,total,false,'航程');
    return;
  }
  const energy=a.energy??0,second=twinArrow?.energy??0,high=Math.max(energy,second)>=6,state=volleyState();
  instruments.frequency.dataset.high=String(high);
  const energyText=twinArrow?'红'+energy+' / 青'+second:energy+'/'+maxEnergy;
  const enhanced=bossRulesVersion>=27 && m.sortie && (state==='out' || state==='wait') && recallCharged();
  const cue=training?.step===3?'横移躲弹':enhanced?'松手强化收箭':inCatchWindow()?'再按共鸣':inEchoWindow()?'再按余音':high && (state==='out' || state==='wait')?'高频 · 松开召回':arrowCues[state];
  const touchCue=usingTouchInput()?' · '+(cue===arrowCues.hand?'按住发箭，松手召回':cue):'';
  hudText('frequency',(voyageArrow==='标准'?'':voyageArrow+' · ')+'频能 '+energyText+(resonanceUntil>t?' · 三连共鸣':'')+touchCue);
  pixelLabel('cast-tip',cue);
  if(training){updateTrainingHud();return;}
  if(m.sortie && boss){
    const stages=stageCuts[sector].length+1;
    instruments.encounter.dataset.phases=String(stages);
    instruments.encounter.dataset.cuts=stageCuts[sector].map(v=>Math.round(v*100)).join('-');
    updateTargetMeter(bossTitle(n)+' '+m.sortie.stage+'/'+stages,Math.max(0,boss.hp),boss.maxHp,true,bossTitle(n)+'体力');return;
  }
  if(rotationRoom(n) && encounter?.type==='boss'){
    const phases=rotationRoom(n).notes.length,stage=boss?.phase??(phase==='end'?phases:1);
    instruments.encounter.dataset.phases=String(phases);
    updateTargetMeter(bossTitle(n)+' '+stage+'/'+phases,Math.max(0,boss?.hp??0),rotationRoom(n).hp,true,bossTitle(n)+'体力');return;
  }
  if(sector===finaleSector && n===sectorPlans[sector].bossRoom && encounter?.type==='boss'){
    const stage=boss?.phase??3;
    instruments.encounter.dataset.phases='3';
    updateTargetMeter('核心 '+stage+'/3',Math.max(0,boss?.hp??0),finalCoreHealth,true,'静默核心体力');
    return;
  }
  // Bosses, elites and elite variants take over the meter while they stand.
  const chargingFurnace=n===18 && es.find(e=>e.type===7 && e.hp>0 && e.charge);
  // The two timed furnaces announce a live cast here. The escort keeps its own chip.
  const lead=chargingFurnace || es.find(e=>e.hp>0 && (e.boss || e.elite)) || es.find(e=>e.hp>0 && e.type>=6 && e.type<=8) ||
    es.find(e=>e.hp>0 && e.spawn<=t && (e.type===beaconType || e.type===hiveType || e.type===catcherType || e.type===jammerType || e.type===tetherType || e.type===reflectorType || e.type===mirrorMachineType || regionalUnit(e.type)));
  let label=lead?(lead.elite?affixTitle(lead.elite,lead.extraAffix)+labels[lead.type]:labels[lead.type]):'波次 '+wave+'/'+battleWaveCount(n,encounter?.formation,currentNode());
  if(lead?.elite==='静默'){
    const state=chainFieldState(lead);
    if(state==='warning' || state==='incoming')label=labels[lead.type]+' · 即将断链';
    if(state==='open')label=labels[lead.type]+' · 断链暂停';
  }
  if(n===18 && lead?.type===7 && !lead.elite)label=(lead.x<8?'左炉':'右炉')+(lead.charge?' · '+lead.action:'装配台');
  if(lead?.type===mirrorMachineType && lead.replay)label+=t<lead.replay.start?' · 即将重放':' · 重放中';
  if(sortie){
    const progress=wave+'/'+sortieWaves(n,encounter.formation,currentNode());
    label=lead?progress+' '+label:progress+' '+sortie.mission;
  }
  const value=lead?Math.max(0,lead.hp):es.reduce((count,e)=>count+Number(e.hp>0 && !e.relayPost),waiting);
  const total=lead?lead.maxHp:es.reduce((count,e)=>count+Number(!e.relayPost),waiting);
  instruments.encounter.dataset.phases=lead?.boss?'2':'';
  updateTargetMeter(label,value,total,Boolean(lead),lead?label+'体力':'本舱敌机存量（含待援）');
}
function updateTargetMeter(label,value,total,elite,description) {
  updateHullMeter();
  pixelLabel('target-name',label);
  const meter=instruments['target-meter'], mode=String(Boolean(elite));
  const state=label+' '+value+'/'+total;
  if (meter.getAttribute('aria-valuetext')!==state) {
    instruments.encounter.dataset.elite=mode; meter.setAttribute('aria-label',description);
    meter.setAttribute('aria-valuemin','0'); meter.setAttribute('aria-valuemax',String(total||1));
    meter.setAttribute('aria-valuenow',String(value)); meter.setAttribute('aria-valuetext',state);
    meter.firstElementChild.style.transform='scaleX('+(value/Math.max(1,total))+')'; hudText('threat',state);
  }
}

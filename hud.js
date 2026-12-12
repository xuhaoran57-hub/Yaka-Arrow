const instruments = Object.fromEntries([
  'room','room-number','target-name','target-meter','wave-reserve','encounter','life-caption','life-value',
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

const moduleGlyphs={
  0:['0011100','0000110','0001100','0011000','0111100','0001100','0011000'],
  3:['0011100','0110110','1100011','1001001','1100011','0110110','0011100'],
  6:['1100011','1000001','1011101','0011100','1011101','1000001','1100011'],
  other:['0011100','0111110','1100011','1001001','1100011','0111110','0011100']
};
const legendGlyphs={
  25:['0000111','0000011','0001101','1111000','0001101','0000011','0000111'],
  26:['1001001','0100010','0011100','1010101','0011100','0100010','1001001'],
  27:['1000001','1011101','0110010','0101010','0100110','1011101','1000001'],
  33:['0011100','0001110','1010011','0100001','1010011','0001110','0011100'],
  39:['1111111','0100010','0010100','0001000','0011100','0111110','1111111'],
  45:['0001000','0011100','0110110','0100010','1100011','1111111','0001000'],
  47:['0000010','0000111','0101010','1110000','0100010','0010111','0001010'],
  51:['0011000','0001100','0011000','0110000','0011100','0000110','0001100']
};
function moduleIcon(card){
  const icon=document.createElement('canvas');
  const symbols=legendGlyphs[card.id]?[card.roots[0]]:card.roots.length?card.roots:['other'];
  icon.width=symbols.length*9-2;icon.height=7;icon.setAttribute('aria-hidden','true');
  const g=icon.getContext('2d');
  symbols.forEach((root,index)=>{
    g.fillStyle=bands.find(b=>b.root===root)?.color||'#b9d9da';
    (legendGlyphs[card.id]||moduleGlyphs[root]).forEach((row,y)=>{
      for(let x=0;x<row.length;x++)if(row[x]==='1')g.fillRect(index*9+x,y,1,1);
    });
  });
  return icon;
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
    return headline.replace(" · 受伤 "," · 受击 ")+(names?.length?' · 触发 '+names.join('、'):'')+(fatal?'\n  致命一击 · '+fatal:'');
  }).join('\n');
}
function panel(message,actions=[]) {
  stopCardDemo?.();
  instruments.panel.classList.remove('voyage-result','boss-prize','station-shop','station-scene','commission-board','station-service','station-prep','loadout');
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
  pixelLabel('room',training?'训练舱':sector===2?'内核·'+title:sector===1?'船坞·'+title:sector===finaleSector && n>=0?'终局·'+title:title);
  const progress=node && chartProgress(chart,node);
  pixelLabel('room-number',training?(training.step+1)+'/'+trainingTitles.length:sparring?'练习':comparisonMode?'对照':progress?progress.step+'/'+progress.total:'');
  pixelLabel('life-caption','体力');
  const modules=[...new Set(owned)].map(i=>qualityNames[moduleCatalog[i].quality]+'·'+moduleCatalog[i].name+(level(i)>1?' ×'+level(i):''));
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
function paintBossPortrait(g,room,s){
  const cell=actors.naturalWidth/4;
  if(rotationRoom(room))paintBossGlyph(g,room-firstRotationRoom,40,22,3);
  else for(const [tile,x,y,size] of bossSilhouettes[s])g.drawImage(actors,tile%4*cell,Math.floor(tile/4)*cell,cell,cell,x,y,size,size);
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
  const name=sectorPlans[sector].name+'首领 · '+bossTitle(room)+'　'+bossHint(room);
  if(sectorIntel.lastElementChild.textContent!==name)sectorIntel.lastElementChild.textContent=name;
  if(sectorIntel.dataset.room===String(room))return;
  if(!(rotationRoom(room)?hullArt:actors).naturalWidth)return;
  const canvas=sectorIntel.firstElementChild,g=canvas.getContext('2d');
  g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;
  paintBossPortrait(g,room,sector);
  g.globalCompositeOperation='source-in';g.fillStyle='#a3a1b7';g.fillRect(0,0,80,44);g.globalCompositeOperation='source-over';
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
function updateBattleHud() {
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
  threatChip.hidden=!threat || phase!=='play';
  if(!threatChip.hidden){
    const label=threat==='限时'?'限时 · '+(t>threatTime?'已超时':Math.ceil(threatTime-t)+' 秒'):threatLabel(threat);
    if(threatChip.textContent!==label)threatChip.textContent=label;
  }
  const max=capacity(), hp=Math.max(0,p.hp), pips=instruments['life-pips'];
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
  hudText('crystals',atBase?'残响 '+meta.echoes:'晶币 '+crystals);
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
  const cue=training?.step===3?'横移躲弹':inCatchWindow()?'再按共鸣':high && (state==='out' || state==='wait')?'高频 · 松开召回':arrowCues[state];
  const touchCue=usingTouchInput()?' · '+(cue===arrowCues.hand?'点按战场发箭':cue):'';
  hudText('frequency',(voyageArrow==='标准'?'':voyageArrow+' · ')+'频能 '+energyText+(resonanceUntil>t?' · 三连共鸣':'')+touchCue);
  pixelLabel('cast-tip',cue);
  if(training){updateTrainingHud();return;}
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
  const lead=chargingFurnace || es.find(e=>e.hp>0 && (e.boss || e.elite || (e.type>=6 && e.type<=8))) ||
    es.find(e=>e.hp>0 && e.spawn<=t && (e.type===beaconType || e.type===hiveType || e.type===catcherType || e.type===jammerType || e.type===tetherType || e.type===reflectorType || e.type===mirrorMachineType));
  let label=lead?(lead.elite?displayAffix(lead.elite)+labels[lead.type]:labels[lead.type]):'波次 '+wave+'/'+roomWaves(n,encounter?.formation).length;
  if(n===18 && lead?.type===7)label=(lead.x<8?'左炉':'右炉')+(lead.charge?' · '+lead.action:'装配台');
  if(lead?.type===mirrorMachineType && lead.replay)label+=t<lead.replay.start?' · 即将重放':' · 重放中';
  const value=lead?Math.max(0,lead.hp):es.reduce((count,e)=>count+Number(e.hp>0 && !e.relayPost),waiting);
  const total=lead?lead.maxHp:es.reduce((count,e)=>count+Number(!e.relayPost),waiting);
  instruments.encounter.dataset.phases=lead?.boss?'2':'';
  updateTargetMeter(label,value,total,Boolean(lead),lead?label+'体力':'本舱敌机存量（含待援）');
}
function updateTargetMeter(label,value,total,elite,description) {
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

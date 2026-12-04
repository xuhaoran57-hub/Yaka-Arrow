const instruments = Object.fromEntries([
  'room','room-number','target-name','target-meter','wave-reserve','encounter','life-caption','life-value',
  'life-pips','threat','cast-tip','cast','pause','build','panel','logbook','log-toggle','log-close','crystals','frequency','swap-arrow','tuning-open','smith-open'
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
  instruments['log-toggle'].setAttribute('aria-expanded',String(open));
  if (open) {
    if (typeof renderRouteMap==='function') renderRouteMap();
    instruments['log-close'].focus();
  }
}
instruments['log-toggle'].onclick=()=>setBookOpen(instruments.logbook.hidden);
instruments['log-close'].onclick=()=>{setBookOpen(false);instruments['log-toggle'].focus();};
document.addEventListener('keydown',event=>{
  if (event.key!=='Escape' || event.repeat) return;
  if (!instruments.logbook.hidden) instruments['log-close'].click();
  else if (phase==='tuning' || phase==='smith')closeBaseFacility();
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
function renderModuleCard(button,card){
  const label=document.createElement('small');
  const bandNames=card.roots.map(id=>moduleCatalog[id].name);
  label.textContent=qualityNames[card.quality]+' · '+(card.arrow?card.arrow+'箭专属':bandNames.join('＋')||(card.kind==='distortion'?'失真':'通用'));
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
  const title=document.createElement('strong'),description=document.createElement('span');
  title.textContent=card.name+(card.kind==='basic' && has(card.id)?' · '+(level(card.id)+1)+' 级':'');
  description.textContent=card.description;
  button.dataset.module=card.id;button.dataset.quality=card.quality;
  button.classList.add('module-card');button.append(label,icon,title,description);
  const [pair]=combosWith(card.id,owned);
  if(pair){
    const combo=document.createElement('small');combo.className='combo';combo.textContent=pair[2];button.append(combo);
  }
}
function panel(message,actions=[]) {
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
    if(options.card)renderModuleCard(button,options.card);
    else if (split<0) button.textContent=label;
    else {
      const description=document.createElement('span'); description.textContent=label.slice(split+1);
      button.append(label.slice(0,split)+'　',description);
    }
    if(options.detail){
      const detail=document.createElement('small');detail.className='tuning-price';detail.textContent=options.detail;button.append(detail);
    }
    button.disabled=Boolean(options.disabled);
    button.onclick=()=>{if(instruments.panel.contains(button))action();}; group.append(button);
  }
  instruments.panel.append(group);
}
function updateRoomHud() {
  setBookOpen(false);
  const inHall=Boolean(doorway), node=training?null:currentNode();
  document.body.dataset.scene=inHall?'hub':'battle';
  doorLayer.hidden=!inHall;
  playCanvas.setAttribute('aria-label',inHall?'舱门已开启，使用方向键或摇杆走进舱门，也可以选中舱门前往':'使用 WASD 或方向键移动，按住空格发箭，松开召回');
  if(arenaElement)arenaElement.setAttribute('aria-label',inHall?(doorway.kind==='base'?'中转舱':'舱室出口'):'战场');
  const title=n>=0?names[n]:node?nodeTitle(node):'中转舱';
  pixelLabel('room',training?'训练舱':sector===2?'内核·'+title:sector===1?'船坞·'+title:sector===finaleSector && n>=0?'终局·'+title:title);
  const progress=node && chartProgress(chart,node);
  pixelLabel('room-number',training?(training.step+1)+'/'+trainingTitles.length:progress?progress.step+'/'+progress.total:'');
  instruments.cast.setAttribute('aria-label',inHall?'进入附近舱门':'按住发箭，松开召回');
  pixelLabel('life-caption','体力');
  const modules=[...new Set(owned)].map(i=>qualityNames[moduleCatalog[i].quality]+'·'+moduleCatalog[i].name+(level(i)>1?' ×'+level(i):''));
  hudText('build',(training?'标准':voyageArrow)+'箭 · 调音模块　'+(modules.join(' / ')||'无'));
}
const arrowCues={hand:'按住发箭',out:'松开召回',wait:'悬停收箭',back:'哨箭返航'};
function updateSwapTarget(){
  const button=instruments['swap-arrow'];
  button.hidden=!swapTargetVisible();
  if(button.hidden)return;
  button.style.left=100*(arcadeView.left+a.x*pixelsPerUnit)/playCanvas.width+'%';
  button.style.top=100*(arcadeView.top+a.y*pixelsPerUnit)/playCanvas.height+'%';
  const remaining=(m.swapReady??0)-t,clear=swapLandingClear();
  button.disabled=remaining>1e-9 || !clear;
  const label=remaining>1e-9?Math.ceil(remaining)+' 秒':clear?'换位':'落点受阻';
  if(button.firstElementChild.textContent!==label)button.firstElementChild.textContent=label;
}
function updateBattleHud() {
  updateSwapTarget();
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
  hudText('crystals',atBase?'残响 '+meta.echoes:'频晶 '+crystals);
  instruments['tuning-open'].hidden=!atBase || phase!=='hub';
  instruments['smith-open'].hidden=instruments['tuning-open'].hidden;
  if(atBase)hudText('smith-open',voyageArrow==='标准'?'箭匠':'箭匠 · '+voyageArrow+'箭');
  instruments.crystals.hidden=!!training || phase==='tuning' || phase==='smith';
  instruments.frequency.hidden=!!doorway || n<0 || phase==='end';
  if(doorway || n<0){
    hudText('cast','进舱');
    if(phase!=='hub')instruments.cast.disabled=true;
    instruments.encounter.dataset.phases='';
    const node=currentNode(),{step,total}=chart?chartProgress(chart,node):{step:0,total:1};
    updateTargetMeter(node?'航程 '+step+'/'+total:'外环 · 待出航',step,total,false,'航程');
    return;
  }
  instruments.cast.disabled=phase!=='play';
  const energy=a.energy??0,second=twinArrow?.energy??0,high=Math.max(energy,second)>=6,state=volleyState();
  instruments.frequency.dataset.high=String(high);
  const energyText=twinArrow?'红'+energy+' / 青'+second:energy+'/'+maxEnergy;
  hudText('frequency',(voyageArrow==='标准'?'':voyageArrow+' · ')+'频能 '+energyText+(resonanceUntil>t?' · 共振':''));
  const cue=inCatchWindow()?'再按共鸣':high && state!=='back'?'高频 · 松开召回':arrowCues[state];
  pixelLabel('cast-tip',cue);
  hudText('cast',inCatchWindow()?'共鸣':state==='back'?'返航':state==='hand'?'发箭':'松手');
  if(training){updateTrainingHud();return;}
  if(sector===finaleSector && n===sectorPlans[sector].bossRoom && encounter?.type==='boss'){
    const stage=boss?.phase??3;
    instruments.encounter.dataset.phases='3';
    updateTargetMeter('核心 '+stage+'/3',Math.max(0,boss?.hp??0),finalCoreHealth,true,'静默核心体力');
    return;
  }
  // Bosses, elites and elite variants take over the meter while they stand.
  const chargingFurnace=n===18 && es.find(e=>e.type===7 && e.hp>0 && e.charge);
  const lead=chargingFurnace || es.find(e=>e.hp>0 && (e.boss || e.elite || (e.type>=6 && e.type<=8))) ||
    es.find(e=>e.hp>0 && e.spawn<=t && (e.type===beaconType || e.type===hiveType));
  let label=lead?(lead.elite?lead.elite+labels[lead.type]:labels[lead.type]):'波次 '+wave+'/'+waves[n].length;
  if(n===18 && lead?.type===7)label=(lead.x<8?'左炉':'右炉')+(lead.charge?' · '+lead.action:'装配台');
  const value=lead?Math.max(0,lead.hp):es.reduce((count,e)=>count+Number(e.hp>0),waiting);
  const total=lead?lead.maxHp:es.length+waiting;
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

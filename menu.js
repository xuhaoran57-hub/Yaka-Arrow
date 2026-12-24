const homeView=$('#menu-home'), slotView=$('#menu-slot'), optionsView=$('#menu-options');
const journalView=$('#journal-view'),journalSelect=$('#journal-select');
let fromPause=false,journalAtBase=false,slotAction='load',displayedSlot=null,replacementSeed,replacementLaunch=[];
const focusButton=button=>button?.focus({preventScroll:true});

function displayMenu(view){
  musicPreview='';musicPreviewPaused=false;
  sound.stopEffects();
  resetInterlude();
  phase='menu';document.body.dataset.phase='menu';
  clearControlInputs();setBookOpen(false);
  for(const page of [homeView,slotView,optionsView,journalView,$('#comparison-view'),$('#daily-view'),$('#practice-view')])page.hidden=page!==view;
}
function savedPlace(data){
  const chart=generateChart(data.seed,data.sector,savedDockLayout(data),savedCoreLayout(data),data.roomVersion??0,data.silenceLevel??0,data.bossRoster,data.bossRulesVersion),node=data.node===null?null:chart.nodes[data.node];
  return {chart,node,title:roomTitle(data.room,node)};
}
function placeName(data){
  const {node,title}=savedPlace(data);
  if(data.stage==='hub')return node?title+(node.type==='boss'?' · 跃迁门已开':' · 出口已开'):'中转舱 · 待出航';
  if(data.stage==='reward')return title+' · 待选择';
  if(data.battle.metrics.sortie && data.encounter?.type==='boss')return title+' · 第 '+data.battle.metrics.sortie.stage+' 阶段';
  if(data.room===carrierRoom)return title+' · 母舰第 '+data.battle.enemies.find(e=>e.type===carrierType).phase+' 阶段';
  if(data.room===regentRoom)return title+' · 执政官第 '+data.battle.enemies.find(e=>e.type===regentType).phase+' 阶段';
  if(rotationRoom(data.room) || data.room===9)return title+' · 第 '+data.battle.enemies.find(e=>e.boss).phase+' 阶段';
  return title+' · 第 '+data.battle.wave+' 波';
}
function voyageProgress(data){
  const {chart,node}=savedPlace(data);
  const {step,total}=chartProgress(chart,node,data.route);
  return planFor(data.sector).name+' · 航程 '+step+'/'+total;
}
const slotMessages={
  empty:'本机暂无存档，开始航次后会自动保存。',
  invalid:'本机存档无法读取，可以重新开始航次。',
  legacy:'本机存档来自 v1 固定航线。当前盲航使用 v2 存档。',
  unavailable:'浏览器未开放本地存储。当前仍可游玩。'
};
function refreshHome(){
  const slot=readVoyage(),ready=slot.state==='ready';
  if(ready)recoverArrowUnlocks(slot.data);
  Object.assign(meta,readMeta()??meta);
  const resume=$('#menu-continue'),lostFocus=!ready && document.activeElement===resume;
  resume.hidden=!ready;
  $('#menu-start').classList.toggle('primary',!ready);
  $('#menu-start-label').textContent=ready?'开始新航次':'开始游戏';
  $('#menu-load').hidden=$('#menu-load').disabled=!ready;
  $('#menu-practice').hidden=!archiveEnabled || !medalRooms.some(canPractice);
  if(lostFocus)focusButton($('#menu-start'));
  const echoes=meta.echoes || meta.unlocked.length?' · 可用残响 '+meta.echoes:'';
  const trial=trialMode==='recall'?'跃标试玩 · 种子 29 · ':trialMode==='random'?'自由试玩 · 随机种子 · '+trialUploadStatus()+' ':'';
  $('#slot-status').textContent=trial+(ready?'本机存档 · '+placeName(slot.data)+' · '+voyageProgress(slot.data):slotMessages[slot.state])+echoes;
}
function showMainMenu(focusId){
  journalAtBase=false;
  if(dailyMode){showDailySetup();return;}
  if(comparisonMode){showComparisonSetup();return;}
  fromPause=false;displayMenu(homeView);refreshHome();
  const primary=$('#menu-continue').hidden?$('#menu-start'):$('#menu-continue');
  const target=focusId?document.getElementById(focusId):primary;
  focusButton(target.hidden || target.disabled?primary:target);
}
function journalChart(entry,i){
  return generateChart(entry.seed,voyageOrder(entry.bossRulesVersion)[i],entry.dockLayout,entry.coreLayout,entry.roomVersion??0,entry.silenceLevel??0,entry.bossRoster,entry.bossRulesVersion);
}
function journalLabel(entry,fullDate=false){
  const date=new Date(entry.at).toLocaleString('zh-CN',fullDate?{hour12:false}:{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  return date+' · '+(entry.won?'返航':'战败')+' · '+entry.place+' · '+equippedArrowName(entry.arrow,entry.form??0)+(entry.silenceLevel?' · 静默 '+entry.silenceLevel:'');
}
function journalSummary(entry){
  const rooms=entry.trails.reduce((n,trail)=>n+trail.length,0);
  const stats=entry.stats?voyageStatsText(entry.stats,entry.grade):'早期战报未记录整趟战斗统计';
  const total=Math.round(entry.stats?.activeSeconds??0);
  const duration=total?'用时 '+Math.floor(total/60)+' 分 '+total%60+' 秒 · ':'';
  const room=entry.stats?.moment;
  return '第 '+rooms+' 舱 · '+duration+'战斗 '+entry.elapsed+' 秒 · 残响 +'+entry.earned+' · 种子 '+entry.seed+'\n'+stats+
    (entry.stats?.evolutionStats?'\n'+evolutionStatsText(entry.stats.evolutionStats):'')+
    (room?'\n'+momentTitle(room)+'　'+momentFacts(room,entry.stats.battleResults):'');
}
function journalBuild(entry){
  return '构筑 · '+(entry.owned.map(id=>moduleCatalog[id].name).join(' / ')||'无模块')+
    (entry.relics?.length?'　遗物 · '+entry.relics.map(k=>relicCatalog[k][0]).join(' / '):'');
}
function journalExportEntry(entry){
  // Keep the original logs and optional fields. Older entries may predate stats or relics.
  const {id,at,seed,won,place,arrow,form,silenceLevel,elapsed,earned,grade,stats,owned,relics,logs,
    trails,dockLayout,coreLayout,roomVersion,bossRoster,bossRulesVersion}=entry;
  const route=trails.map((trail,i)=>{
    const map=journalChart(entry,i);
    return {sector:planFor(map.sector).name,rooms:trail.map(key=>nodeTitle(map.nodes[key]))};
  });
  return {id,at,seed,won,place,arrow,form,silenceLevel,elapsed,earned,grade,stats,owned,relics,logs,
    trails,dockLayout,coreLayout,roomVersion,bossRoster,bossRulesVersion,route,
    arrowName:equippedArrowName(arrow,form??0),moduleNames:owned.map(key=>moduleCatalog[key].name),
    relicNames:relics?.map(key=>relicCatalog[key][0])};
}
function journalText(entry){
  const route=entry.route.map(row=>row.sector+' · '+(row.rooms.join(' → ')||'未出航'));
  return [journalLabel(entry,true),journalSummary(entry),journalBuild(entry),...route,
    '逐舱战报',entry.logs.join('\n')||'未留下战斗记录。'].join('\n');
}
function setupJournalDownload(entries){
  const panel=$('#journal-download'),file=$('#journal-file'),save=$('#journal-save'),status=$('#journal-file-status');
  panel.hidden=!archiveEnabled || !!trialMode || !entries.length;
  save.onclick=null;
  if(panel.hidden)return;
  const previous=file.value;
  file.replaceChildren();
  for(const type of ['json','txt']){
    file.add(new Option('全部 '+entries.length+' 趟 · '+type.toUpperCase(),'all-'+type));
    if(entries.length>1)file.add(new Option('仅选中航次 · '+type.toUpperCase(),'one-'+type));
  }
  if(previous)file.value=entries.length===1?previous.replace('one-','all-'):previous;
  file.onchange=()=>{status.textContent='';};
  save.onclick=()=>{
    const [scope,type]=file.value.split('-');
    const rows=scope==='one'?[entries[journalSelect.selectedIndex]]:entries;
    try{
      const exportedAt=Date.now(),records=rows.map(journalExportEntry);
      const text=type==='json'?JSON.stringify({format:'whistle-arrow-journal-v1',exportedAt,
        utcOffsetMinutes:-new Date(exportedAt).getTimezoneOffset(),entries:records},null,2):
        '哨箭 · 航海日志 · '+records.length+' 趟\n\n'+records.map(journalText).join('\n\n');
      const time=new Date(exportedAt).toTimeString().slice(0,8).replaceAll(':','');
      downloadReportText('哨箭-航海日志-'+sampleDay(exportedAt)+'-'+time+'-'+records.length+'趟.'+type,text);
      status.textContent='已请求下载 '+records.length+' 趟航次的 '+type.toUpperCase()+' 文件，请查看浏览器下载列表。';
    }catch{
      status.textContent='未能导出航海日志，请检查浏览器下载权限后重试。';
    }
  };
}
function showJournal(){
  displayMenu(journalView);
  if(trialMode==='random')refreshSavedSample();
  $('#journal-back').textContent=journalAtBase?'返回中转舱':'返回主菜单';
  $('#archive-status').textContent='';
  const selected=journalSelect.value,entries=((readMeta()??meta).journal??[]).filter(entry=>
    entry.trails.every((trail,i)=>validChartTrail(journalChart(entry,i),trail)));
  journalSelect.replaceChildren(...entries.map(entry=>new Option(journalLabel(entry),entry.id)));
  if(entries.some(e=>e.id===selected))journalSelect.value=selected;
  journalSelect.disabled=!entries.length;
  setupJournalDownload(entries);
  journalSelect.onchange=()=>{
    const entry=entries[journalSelect.selectedIndex],host=$('#journal-map');
    $('#journal-file-status').textContent='';
    $('#journal-details').open=false;$('#journal-details').hidden=!entry;
    $('#journal-build').textContent=entry?journalBuild(entry):'';
    $('#journal-records').textContent=entry?readableReport(entry.logs)||'未留下战斗记录。':'';
    const trial=$('#journal-trial');trial.hidden=!entry?.trialText;trial.open=false;
    $('#journal-trial-text').textContent=entry?.trialText?trialSummary(entry.trialText,entry.trialNote):'';
    $('#journal-export').onclick=entry?.trialText?()=>downloadTrialReport(entry.seed,entry.id,entry.trialText,entry.trialNote,entry.logs):null;
    if(!entry){host.replaceChildren();$('#journal-summary').textContent='完成或战败结算后，这里会保留最近 12 趟航次的战报。';return;}
    const best=bestComparison(entry,(readMeta()??meta).bestRuns);
    $('#journal-summary').textContent=journalSummary(entry)+(best?'\n'+best:'');
    host.innerHTML=entry.trails.map((trail,i)=>sectorDiagram(journalChart(entry,i),trail,true,trail.at(-1))).join('');
  };
  journalSelect.onchange();renderArchive(entries);
  focusButton(entries.length?journalSelect:$('#journal-back'));
}
$('#menu-journal').onclick=showJournal;
$('#archive-open').onclick=()=>{
  if(!archiveEnabled || phase!=='hub' || doorway?.kind!=='base' || hall.entering)return;
  resetHallDoors();writeVoyage();journalAtBase=true;showJournal();
};
$('#journal-back').onclick=()=>{
  if(!journalAtBase){showMainMenu('menu-journal');return;}
  journalAtBase=false;activateScene();updateRoomHud();draw();focusButton($('#archive-open'));
};
function showSlot(action,slot,runSeed,...launch){
  slotAction=action;displayedSlot=slot.raw;replacementSeed=runSeed;replacementLaunch=launch;
  displayMenu(slotView);
  const replace=action==='replace',ready=slot.state==='ready';
  $('#slot-title').textContent=replace?(dailyMode?challengeStart:'开始新航次'):'读取存档';
  const accept=$('#slot-accept');
  accept.textContent=replace?(dailyMode?'替换'+challengeName+'存档并出航':'覆盖存档并开始'):'继续航次';
  accept.disabled=!replace&&!ready;
  $('#slot-message').textContent=replace?'开始后，新的航次会覆盖本机存档。':ready?'':slotMessages[slot.state];
  if(dailyMode && replace)$('#slot-message').textContent='开始 '+dailyDate(runSeed)+' 的'+challengeName+'，将替换未完成的挑战存档。';
  const summary=$('#save-summary');summary.replaceChildren();
  if(ready){
    const d=slot.data;
    const rows=[['保存位置',placeName(d)],['航次进度',voyageProgress(d)+' · 体力 '+d.pilot.hp+'/'+capacity(d.owned,d.voyageMirror??[])+' · 晶币 '+d.crystals],
      ['箭型',equippedArrowName(d.voyageArrow??'标准',d.voyageForm??0)],['调音模块',d.owned.length?d.owned.length+' 件':'无'],['保存时间',new Date(d.savedAt).toLocaleString('zh-CN',{hour12:false})]];
    if(d.rewardHistory?.relics)rows.push(['被动遗物',d.rewardHistory.relics.slots.map(id=>relicCatalog[id][0]).join(' / ')||'无']);
    if(d.silenceLevel)rows.push(['静默等级',d.silenceLevel]);
    for(const [label,value] of rows){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;summary.append(dt,dd);
    }
  }
  focusButton(replace||accept.disabled?$('#slot-back'):accept);
}
$('#menu-start').onclick=()=>requestNewVoyage();
$('#menu-continue').onclick=()=>{
  const slot=readVoyage();
  if(!restoreVoyage(slot))showSlot('load',slot);
};
$('#menu-training').onclick=()=>startTraining();
$('#menu-load').onclick=()=>showSlot('load',readVoyage());
$('#slot-accept').onclick=()=>{
  const slot=readVoyage();
  if(dailyMode && slotAction==='replace' && replacementSeed!==todayDailySeed()){showDailySetup();return;}
  if(slot.raw!==displayedSlot){showSlot(slotAction,slot,replacementSeed,...replacementLaunch);return;}
  if(slotAction==='replace'){
    newRun(replacementSeed,undefined,...replacementLaunch);
    markTrialReplaced(slot);
  }
  else if(!restoreVoyage(slot))showSlot('load',slot);
};
$('#slot-back').onclick=()=>showMainMenu(slotAction==='replace'?'menu-start':'menu-load');

function refreshOptions(){
  $('#option-sound').checked=!preferences.muted;
  $('#option-volume').value=preferences.volume;
  $('#volume-value').textContent=preferences.volume+'%';
  $('#option-music').value=preferences.musicVolume;
  $('#music-value').textContent=preferences.musicVolume+'%';
  $('#track-row').hidden=fromPause;
  $('#option-track').value=musicPreview;
  $('#option-track').disabled=preferences.muted || !preferences.volume || !preferences.musicVolume;
  soundtrack.refresh(fromPause);
  $('#option-hints').checked=preferences.hints;
  $('#option-skipSeen').checked=preferences.skipSeen;
  $('#option-quickDoors').checked=preferences.quickDoors;
  $('#option-replay').checked=preferences.replay;
  $('#option-replay').closest('label').hidden=!archiveEnabled;
  $('#option-stickRight').checked=preferences.stickRight;
  $('#stick-summary').textContent=(preferences.stickRight?'右侧':'左侧')+' · '+preferences.stickSize+'%';
  for(const key of ['stickSize','stickOpacity']){
    const slider=$('#option-'+key),text=preferences[key]+'%';
    slider.value=preferences[key];slider.setAttribute('aria-valuetext',text);
    $('#'+key+'-value').textContent=text;
  }
  for(const key of ['shake','effects']){
    const slider=$('#option-'+key),amount=preferences[key];
    const label=(key==='shake'?['关闭','轻微','标准']:['极简','精简','完整'])[amount];
    slider.value=amount;slider.setAttribute('aria-valuetext',label);
    $('#'+key+'-value').textContent=label;
  }
  $('#motion-note').hidden=!reducedMotion.matches;
  if(trialMode==='random')sampleJsonOption.checked=sampleValue(autoJsonKey)!==false;
}
function openOptions(paused=false){
  fromPause=paused;displayMenu(optionsView);refreshOptions();
  voyageBackup.reset();
  $('#options-status').textContent='';
  $('#options-back').textContent=paused?'返回暂停菜单':'返回主菜单';
  focusButton($('#option-sound'));
}
function applyOption(values){
  const persisted=changePreferences(values);refreshOptions();
  $('#options-status').textContent=persisted?'':'设置已应用，本机未能保存。';
}
$('#menu-settings').onclick=()=>openOptions();
$('#option-sound').onchange=event=>{applyOption({muted:!event.target.checked});sound.preview();};
$('#option-volume').oninput=event=>applyOption({volume:Number(event.target.value)});
$('#option-volume').onchange=()=>sound.preview();
$('#option-music').oninput=event=>applyOption({musicVolume:Number(event.target.value)});
$('#option-track').onchange=event=>soundtrack.select(event.target.value);
$('#option-hints').onchange=event=>applyOption({hints:event.target.checked});
$('#option-skipSeen').onchange=event=>applyOption({skipSeen:event.target.checked});
$('#option-quickDoors').onchange=event=>applyOption({quickDoors:event.target.checked});
$('#option-replay').onchange=event=>{
  applyOption({replay:event.target.checked});
  if(!preferences.replay)clearReplay();
};
for(const key of ['shake','effects','stickSize','stickOpacity'])$('#option-'+key).oninput=event=>applyOption({[key]:Number(event.target.value)});
$('#option-stickRight').onchange=event=>{applyOption({stickRight:event.target.checked});updateControlLabel();};
$('#stick-reset').onclick=()=>{applyOption({stickRight:false,stickSize:100,stickOpacity:100});updateControlLabel();};
reducedMotion.addEventListener?.('change',()=>{if(!optionsView.hidden)refreshOptions();});
$('#options-back').onclick=()=>{
  if(fromPause){
    fromPause=false;showPause();focusButton(instruments.panel.querySelector('[aria-controls="menu-options"]'));
  }else showMainMenu('menu-settings');
};
function leaveVoyage(){
  if(tourMode){tourResult('已结束体验');return;}
  if(sparring){showPractice();return;}
  if((phase==='end'&&!pendingReward) || writeVoyage(false,true)){showMainMenu();return;}
  panel(saveIssue,[
    ['留在游戏',()=>{if(phase==='end')showReward();else showPause();}],
    ['放弃未保存的进度，返回主菜单',()=>showMainMenu()]
  ]);
  focusButton(instruments.panel.querySelector('button'));
}
$('#to-menu').onclick=leaveVoyage;
document.addEventListener('keydown',event=>{
  if(phase!=='menu')return;
  if(event.key==='Escape'){
    if(event.repeat)return;
    if(!optionsView.hidden)$('#options-back').click();
    else if(!slotView.hidden)$('#slot-back').click();
    else if(!journalView.hidden)$('#journal-back').click();
    else if(!$('#practice-view').hidden)$('#practice-back').click();
    event.preventDefault();event.stopPropagation();return;
  }
  if(homeView.hidden || !['ArrowUp','ArrowDown'].includes(event.key))return;
  const choices=[...homeView.querySelectorAll('button:enabled:not([hidden]),a[href]:not([hidden])')];
  const direction=event.key==='ArrowDown'?1:-1;
  const current=choices.indexOf(document.activeElement);
  const next=current<0?(direction>0?0:choices.length-1):(current+direction+choices.length)%choices.length;
  focusButton(choices[next]);
  event.preventDefault();
},true);
window.addEventListener('storage',event=>{
  if(event.key===null){archiveFacts.clear();unsavedDiscoveries.clear();}
  else if(event.key.startsWith(archivePrefix)){
    const key=event.key.slice(archivePrefix.length);
    if(event.newValue==='1')archiveFacts.add(key);else archiveFacts.delete(key);
    if(phase==='menu' && !journalView.hidden)showJournal();
  }
  if(event.key===heavyArrowKey || event.key===null){
    carrierVictory=event.key===heavyArrowKey && event.newValue==='1';
  }
  if(event.key===twinArrowKey || event.key===null)outerVictory=event.key===twinArrowKey && event.newValue==='1';
  if(event.key===silentArrowKey || event.key===null)coreVictory=event.key===silentArrowKey && event.newValue==='1';
  if(phase==='smith' && [heavyArrowKey,twinArrowKey,silentArrowKey,catchKey,null].includes(event.key))showSmith();
  if(event.key===metaKey || event.key===null){
    Object.assign(meta,readMeta()??{echoes:0,lastPaid:null,unlocked:[],mirror:[],styles:[],journal:[],claimed:[],rival:null,bestRuns:{},career:emptyCareer()});
    if(phase==='tuning'){showTuning();draw();}
    if(phase==='mirror'){showMirror();draw();}
  }
  if(event.key===outfitKey || event.key===metaKey || event.key===null){
    Object.assign(outfit,readOutfit());
  }
  const liveryChanged=event.key===null || event.key===liveryKey || event.key===metaKey || event.key?.startsWith(archivePrefix);
  if(liveryChanged)applyLivery(readLivery());
  if(phase==='wardrobe' && (liveryChanged || event.key===outfitKey))showWardrobe();
  if(phase!=='menu'||(event.key!==voyageKey&&event.key!==metaKey&&event.key!==null))return;
  if(dailyMode && !$('#daily-view').hidden)showDailySetup();
  else if(comparisonMode && !$('#comparison-view').hidden)showComparisonSetup(false);
  else if(!homeView.hidden)refreshHome();
  else if(!slotView.hidden)showSlot(slotAction,readVoyage(),replacementSeed,...replacementLaunch);
  else if(!journalView.hidden)showJournal();
});
$('#menu-weekly').hidden=$('#menu-daily').hidden=!!trialMode || comparisonMode;
$('#menu-compare').hidden=!trialMode && !new URLSearchParams(location.search).has('dev');
if(dailyMode)window.addEventListener('focus',refreshDailyDate);
if(tourMode)startEventTour();else showMainMenu();

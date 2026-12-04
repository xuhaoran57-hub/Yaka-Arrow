const homeView=$('#menu-home'), slotView=$('#menu-slot'), optionsView=$('#menu-options');
let fromPause=false, slotAction='load', displayedSlot=null, replacementSeed;
const focusButton=button=>button?.focus({preventScroll:true});

function displayMenu(view){
  phase='menu';document.body.dataset.phase='menu';
  keys.clear();setBookOpen(false);
  for(const page of [homeView,slotView,optionsView])page.hidden=page!==view;
}
function savedPlace(data){
  const chart=generateChart(data.seed,data.sector,savedDockLayout(data),savedCoreLayout(data)),node=data.node===null?null:chart.nodes[data.node];
  return {chart,node,title:data.room>=0?names[data.room]:node?nodeTitle(node):'中转舱'};
}
function placeName(data){
  const {node,title}=savedPlace(data);
  if(data.stage==='hub')return node?title+(node.type==='boss'?' · 跃迁门已开':' · 出口已开'):'中转舱 · 待出航';
  if(data.stage==='reward')return title+' · 待选择';
  if(data.room===carrierRoom)return title+' · 母舰第 '+data.battle.enemies.find(e=>e.type===carrierType).phase+' 阶段';
  if(data.room===regentRoom)return title+' · 执政官第 '+data.battle.enemies.find(e=>e.type===regentType).phase+' 阶段';
  if(data.sector===finaleSector)return title+' · 第 '+data.battle.enemies.find(e=>e.boss).phase+' 阶段';
  return title+' · 第 '+data.battle.wave+' 波';
}
function voyageProgress(data){
  const {chart,node}=savedPlace(data);
  const {step,total}=chartProgress(chart,node);
  return sectorPlans[data.sector].name+' · 航程 '+step+'/'+total;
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
  $('#menu-load').disabled=!ready;
  const echoes=meta.echoes || meta.unlocked.length?' · 可用残响 '+meta.echoes:'';
  const trial=recallPlaytest?'跃标试玩 · 种子 29 · ':'';
  $('#slot-status').textContent=trial+(ready?'本机存档 · '+placeName(slot.data)+' · '+voyageProgress(slot.data):slotMessages[slot.state])+echoes;
}
function showMainMenu(focusId='menu-start'){
  fromPause=false;displayMenu(homeView);refreshHome();
  const target=document.getElementById(focusId);
  focusButton(target.disabled?$('#menu-start'):target);
}
function showSlot(action,slot,runSeed){
  slotAction=action;displayedSlot=slot.raw;replacementSeed=runSeed;
  displayMenu(slotView);
  const replace=action==='replace',ready=slot.state==='ready';
  $('#slot-title').textContent=replace?'开始新航次':'读取存档';
  const accept=$('#slot-accept');
  accept.textContent=replace?'覆盖存档并开始':'继续航次';
  accept.disabled=!replace&&!ready;
  $('#slot-message').textContent=replace?'开始后，新的航次会覆盖本机存档。':ready?'':slotMessages[slot.state];
  const summary=$('#save-summary');summary.replaceChildren();
  if(ready){
    const d=slot.data;
    const rows=[['保存位置',placeName(d)],['航次进度',voyageProgress(d)+' · 体力 '+d.pilot.hp+'/'+capacity(d.owned)+' · 频晶 '+d.crystals],
      ['箭型',(d.voyageArrow??'标准')+'箭'],['调音模块',d.owned.length?d.owned.length+' 件':'无'],['保存时间',new Date(d.savedAt).toLocaleString('zh-CN',{hour12:false})]];
    for(const [label,value] of rows){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;summary.append(dt,dd);
    }
  }
  focusButton(replace||accept.disabled?$('#slot-back'):accept);
}
$('#menu-start').onclick=()=>requestNewVoyage();
$('#menu-training').onclick=()=>startTraining();
$('#menu-load').onclick=()=>showSlot('load',readVoyage());
$('#slot-accept').onclick=()=>{
  const slot=readVoyage();
  if(slot.raw!==displayedSlot){showSlot(slotAction,slot,replacementSeed);return;}
  if(slotAction==='replace')newRun(replacementSeed);
  else if(!restoreVoyage(slot))showSlot('load',slot);
};
$('#slot-back').onclick=()=>showMainMenu(slotAction==='replace'?'menu-start':'menu-load');

function refreshOptions(){
  $('#option-sound').checked=!preferences.muted;
  $('#option-volume').value=preferences.volume;
  $('#volume-value').textContent=preferences.volume+'%';
  $('#option-hints').checked=preferences.hints;
  $('#option-shake').checked=preferences.shake;
}
function openOptions(paused=false){
  fromPause=paused;displayMenu(optionsView);refreshOptions();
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
$('#option-hints').onchange=event=>applyOption({hints:event.target.checked});
$('#option-shake').onchange=event=>applyOption({shake:event.target.checked});
$('#options-back').onclick=()=>{
  if(fromPause){
    fromPause=false;showPause();focusButton(instruments.panel.querySelectorAll('button')[1]);
  }else showMainMenu('menu-settings');
};
function leaveVoyage(){
  if((phase==='end'&&!pendingReward) || writeVoyage()){showMainMenu('menu-load');return;}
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
    event.preventDefault();event.stopPropagation();return;
  }
  if(homeView.hidden || !['ArrowUp','ArrowDown'].includes(event.key))return;
  const choices=[...homeView.querySelectorAll('button:enabled')];
  const direction=event.key==='ArrowDown'?1:-1;
  const current=choices.indexOf(document.activeElement);
  const next=current<0?(direction>0?0:choices.length-1):(current+direction+choices.length)%choices.length;
  focusButton(choices[next]);
  event.preventDefault();
},true);
window.addEventListener('storage',event=>{
  if(event.key===heavyArrowKey || event.key===null){
    carrierVictory=event.key===heavyArrowKey && event.newValue==='1';
  }
  if(event.key===twinArrowKey || event.key===null)outerVictory=event.key===twinArrowKey && event.newValue==='1';
  if(phase==='smith' && (event.key===heavyArrowKey || event.key===twinArrowKey || event.key===null))showSmith();
  if(event.key===metaKey || event.key===null){
    Object.assign(meta,readMeta()??{echoes:0,lastPaid:null,unlocked:[]});
    if(phase==='tuning'){showTuning();draw();}
  }
  if(phase!=='menu'||(event.key!==voyageKey&&event.key!==metaKey&&event.key!==null))return;
  if(!homeView.hidden)refreshHome();
  else if(!slotView.hidden)showSlot(slotAction,readVoyage(),replacementSeed);
});
showMainMenu();

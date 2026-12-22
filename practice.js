// The practice session has no checkpoint or trial draft. Only challenge
// medals and personal bests live across attempts, under their own keys in the current profile.
const practiceBoss=$('#practice-boss'),practiceArrow=$('#practice-arrow');
const practiceMode=$('#practice-mode'),rushRoute=$('#rush-route'),practiceStart=$('#practice-start');
const practiceLimits=[45,60,75,90];
const rushModes={
  standard:{name:'标准',timed:false,clean:false},
  timed:{name:'限时',timed:true,clean:false},
  flawless:{name:'无伤',timed:false,clean:true},
  extreme:{name:'极限',timed:true,clean:true}
};
practiceMode.add(new Option('单场练习','single'));
for(const [id,mode] of Object.entries(rushModes))practiceMode.add(new Option('连战 · '+mode.name,id));
const canPractice=room=>archiveEnabled && medalRooms.includes(room) &&
  (archiveFacts.has('achievement/boss'+room) || archiveFacts.has('practice/'+room) || meta.rival?.room===room);
const practicePrefix=progressPrefix+'practice.1.';
const practiceMedals=new Set();
const practiceBest=new Map();
function bestChallenge(room,arrow,score){
  const key=practicePrefix+'best.'+room+'.'+arrow;
  let best=practiceBest.get(key),warning='';
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved && ['S','A','B'].includes(saved.grade) && Number.isFinite(saved.time) && saved.time>=0)best=saved;
  }catch{}
  if(score){
    const goals=practiceGoals(room);
    const passed=Number(goals[0][2](score))+Number(goals[1][2](score));
    const grade=['B','A','S'][passed];
    if(!best || 'BAS'.indexOf(grade)>'BAS'.indexOf(best.grade) || (grade===best.grade && score.time<best.time)){
      best={grade,time:score.time};
      practiceBest.set(key,best);
      try{localStorage.setItem(key,JSON.stringify(best));}catch{warning='（仅本页）';}
    }
    return '本次 '+grade+' · 最佳 '+best.grade+' / '+best.time.toFixed(1)+' 秒'+warning;
  }
  return arrow+'箭 · '+(best?'最佳 '+best.grade+' / '+best.time.toFixed(1)+' 秒':'尚无成绩')+' · 无伤且限时为 S';
}
function practiceGoals(room){
  const index=medalRooms.indexOf(room),zone=Math.floor(index/3);
  const required=Object.keys(arrowTypes)[index%Object.keys(arrowTypes).length],limit=practiceLimits[zone];
  return [
    ['clean','无伤击破',m=>m.hurt===0],
    ['speed',limit+' 秒内击破',m=>m.time<=limit+1e-8],
    ['arrow','用'+required+'箭击破',m=>m.arrow===required]
  ];
}
function practiceRecord(room){
  return practiceGoals(room).map(([id,name])=>{
    const key=practicePrefix+room+'.'+id;
    let done=practiceMedals.has(key);
    try{done ||= localStorage.getItem(key)==='1';}catch{}
    return (done?'✓ ':'○ ')+name;
  }).join('\n');
}
function showPractice(){
  const room=sparring?.room??Number(practiceBoss.value),arrow=sparring?.arrow??practiceArrow.value;
  const last=sparring?.rush;
  sound.stopMusic();clearControlInputs();clearReplay();clearLinkNotice();
  displayMenu($('#practice-view'));
  sparring=null;pendingReward=null;fromPause=false;
  const rooms=medalRooms.filter(canPractice);
  if(!rooms.length){showMainMenu();return;}
  practiceBoss.replaceChildren(...rooms.map(id=>new Option(bossTitle(id),String(id))));
  practiceArrow.replaceChildren(...Object.keys(arrowTypes).map(name=>new Option(name+'箭',name)));
  if(rooms.includes(room))practiceBoss.value=room;
  if(Object.hasOwn(arrowTypes,arrow))practiceArrow.value=arrow;
  practiceMode.value=last?.id??'single';
  rushRoute.replaceChildren();
  sectorPlans.forEach(({name},zone)=>{
    const label=document.createElement('label'),select=document.createElement('select');
    const options=rooms.filter(r=>rushZone(r)===zone);
    for(const id of options)select.add(new Option(bossTitle(id),String(id)));
    if(!options.length){select.add(new Option('尚未遭遇',''));select.disabled=true;}
    if(options.includes(last?.rooms[zone]))select.value=last.rooms[zone];
    select.onchange=updatePractice;
    label.append((zone+1)+' · '+name,select);rushRoute.append(label);
  });
  updatePractice();focusButton(practiceMode);
}
function beginPractice(room,arrow,focus='',rush=null){
  if(!canPractice(room) || !Object.hasOwn(arrowTypes,arrow) || (phase!=='menu' && !(sparring && phase==='end')))return;
  const zone=Math.floor(medalRooms.indexOf(room)/3);
  // Pick one repeatable formation per boss without touching the player's saved seed.
  let value=0;
  while(value<256 && drawBossRoster(value)[zone]!==room)value++;
  if(value===256)return;
  sparring={room,arrow,zone,rush};seed=rng=value;health=rush?.hp??6;elapsed=0;logs=[];
  owned=rush?rushLoadout(zone,arrow):[3,5,6,12,15];
  sparring.focus=focus;
  if(!rush)recordDrill(sparring);
  $('#records').textContent='';startVoyage(undefined,0,true,24);
}
function enterPracticeRoom(){
  sector=sparring.zone;voyageArrow=sparring.arrow;
  chart=voyageChart(sector);nodeId=chart.boss;route=[nodeId];
  startEncounter(sparring.room,chart.nodes[nodeId]);
}
function finishPractice(won){
  if(sparring.rush){finishRush(won);return;}
  recordDrill(sparring,won);
  const {room,arrow}=sparring;
  const score={arrow,time:t,hurt:m.hurt};
  let warning='';
  if(won)for(const [id,,passed] of practiceGoals(room)){
    if(!passed(score))continue;
    const key=practicePrefix+room+'.'+id;practiceMedals.add(key);
    try{localStorage.setItem(key,'1');}catch{warning='本次勋章仅在此页有效。';}
  }
  const outcome=won?'击破成功 · '+bestChallenge(room,arrow,score):m.dodgeTip || bossHint(room,boss?.phase??1);
  panel('练习 · '+bossTitle(room)+' · '+arrow+'箭 · '+t.toFixed(1)+' 秒 · 受击 '+m.hurt+' 次。'+outcome+
    '\n'+practiceRecord(room).replaceAll('\n','　')+' '+warning,[
    ['再次挑战',()=>beginPractice(room,arrow,sparring.focus)],['选择首领',showPractice],
    ['返回主菜单',()=>{showPractice();showMainMenu('menu-practice');}]
  ]);
  focusButton(instruments.panel.querySelector('button'));
}
$('#menu-practice').onclick=showPractice;
$('#practice-back').onclick=()=>showMainMenu('menu-practice');
function rushZone(room){return Math.floor(medalRooms.indexOf(room)/3);}
function rushLoadout(zone,arrow){
  const build=[3,5,6,12,12,14,15,15,11];
  if(zone>=1){
    build.push(moduleEffects.returnCut,moduleEffects.homeTide,moduleEffects.aftermark);
    if(arrow==='静默')build.push(13,13,moduleEffects.silentLine);
    else build.push(0,moduleEffects.everring);
  }
  if(zone>=2)build.push(moduleEffects.bell);
  return build;
}
function selectedRush(){return [...rushRoute.querySelectorAll('select')].map(s=>s.value===''?-1:Number(s.value));}
function validRush(rooms){return rooms.length===4 && rooms.every((room,i)=>canPractice(room) && rushZone(room)===i);}
function rushRecord(id,arrow,rooms,score){
  const key=practicePrefix+'rush.'+id+'.'+arrow+'.'+rooms.join('-');
  let best=practiceBest.get(key),suffix='';
  try{
    const row=JSON.parse(localStorage.getItem(key));
    if(Number.isSafeInteger(row?.ms) && row.ms>0 && Number.isSafeInteger(row.hits) && row.hits>=0)best=row;
  }catch{}
  if(score && (!best || score.ms<best.ms || score.ms===best.ms && score.hits<best.hits)){
    best=score;practiceBest.set(key,best);suffix=' · 新纪录';
    try{localStorage.setItem(key,JSON.stringify(best));}catch{suffix+='（仅本页）';}
  }
  return best?'本路线最佳 '+(best.ms/1000).toFixed(2)+' 秒 · 受击 '+best.hits+suffix:'本路线尚无通关成绩';
}
function updatePractice(){
  const id=practiceMode.value,mode=rushModes[id],arrow=practiceArrow.value,goals=$('#practice-goals');
  rushRoute.hidden=!mode;$('#practice-single').hidden=!!mode;
  practiceStart.textContent=mode?'开始四区连战':'开始挑战';
  practiceStart.disabled=false;
  if(!mode){
    const room=Number(practiceBoss.value);
    goals.textContent=practiceRecord(room)+'\n'+bestChallenge(room,arrow);return;
  }
  const rooms=selectedRush();
  practiceStart.disabled=!validRush(rooms);
  const rule=(mode.clean?'受击即失败':'初始 6 体力，战后回复 2 点，上限 6')+
    (mode.timed?' · 各战限时 '+practiceLimits.join(' / ')+' 秒':' · 不限时');
  goals.textContent=rule+'\n'+(practiceStart.disabled?'每个星区至少遭遇一位首领后开放连战。':rushRecord(id,arrow,rooms));
}
function startRush(id,arrow,rooms){
  if(!Object.hasOwn(rushModes,id) || !validRush(rooms))return;
  enterRush({id,rooms,arrow,hp:6,results:[]});
}
function enterRush(rush){
  const zone=rush.results.length,mode=rushModes[rush.id];
  let focus=mode.name+'连战 '+(zone+1)+'/4'+(mode.timed?' · '+practiceLimits[zone]+' 秒':'')+(mode.clean?' · 禁止受击':'');
  if(rush.arrow==='静默' && (zone===0 || zone===3) && rotationRoom(rush.rooms[zone])){
    focus+=' · 靠近侧移，首击即收';
  }
  beginPractice(rush.rooms[zone],rush.arrow,focus,rush);
}
function rushFailure(){
  const {zone,rush}=sparring,mode=rushModes[rush.id];
  if(mode.clean && m.hurt>0)return '受到伤害';
  if(mode.timed && t>practiceLimits[zone]+1e-8)return '本战超时';
  return '';
}
function rushHud(){
  const {zone,rush}=sparring,mode=rushModes[rush.id];
  return (mode.timed?Math.max(0,Math.ceil(practiceLimits[zone]-t))+' 秒':mode.name)+(mode.timed && mode.clean?' · 无伤':'');
}
function finishRush(won){
  const {rush,room,zone}=sparring,{id,arrow,rooms,results}=rush,reason=rushFailure();
  const ms=Math.max(1,Math.round(t*1000)),passed=won && !reason;
  if(passed)results.push({ms,hits:m.hurt});
  const total=results.reduce((a,b)=>({ms:a.ms+b.ms,hits:a.hits+b.hits}),passed?{ms:0,hits:0}:{ms,hits:m.hurt});
  const complete=passed && results.length===4,next=passed && !complete;
  rush.hp=Math.min(6,health+2);
  const outcome=complete?'四区通关':passed?'击破成功':'连战中止 · '+(reason||'体力耗尽');
  const line=rushModes[id].name+'连战 '+(zone+1)+'/4 · '+bossTitle(room)+' · '+(ms/1000).toFixed(2)+' 秒 · '+outcome;
  const detail=complete?rushRecord(id,arrow,rooms,total):next?'下一战 · '+bossTitle(rooms[zone+1])+' · 体力 '+rush.hp+'/6':bossHint(room,boss?.phase??1);
  panel(line+'\n已击破 '+results.length+'/4 · 累计用时 '+(total.ms/1000).toFixed(2)+' 秒 · 受击 '+total.hits+'\n'+detail,[
    next?['下一战',()=>enterRush(rush)]:['重新连战',()=>startRush(id,arrow,rooms)],
    ['选择挑战',showPractice],['返回主菜单',()=>{showPractice();showMainMenu('menu-practice');}]
  ]);
  focusButton(instruments.panel.querySelector('button'));
}
practiceMode.onchange=practiceArrow.onchange=practiceBoss.onchange=updatePractice;
practiceStart.onclick=()=>practiceMode.value==='single'?beginPractice(Number(practiceBoss.value),practiceArrow.value):
  startRush(practiceMode.value,practiceArrow.value,selectedRush());

// The practice session has no checkpoint or trial draft. Only challenge
// medals live across attempts, under their own keys in the current profile.
const practiceBoss=$('#practice-boss'),practiceArrow=$('#practice-arrow');
const canPractice=room=>archiveEnabled && medalRooms.includes(room) && archiveFacts.has('achievement/boss'+room);
const practicePrefix=progressPrefix+'practice.1.';
const practiceMedals=new Set();
function practiceGoals(room){
  const index=medalRooms.indexOf(room),zone=Math.floor(index/3);
  const required=Object.keys(arrowTypes)[index%Object.keys(arrowTypes).length],limit=[45,60,75,90][zone];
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
  sound.stopMusic();clearControlInputs();clearReplay();clearLinkNotice();
  displayMenu($('#practice-view'));
  sparring=null;pendingReward=null;fromPause=false;
  const rooms=medalRooms.filter(canPractice);
  if(!rooms.length){showMainMenu();return;}
  practiceBoss.replaceChildren(...rooms.map(id=>new Option(bossTitle(id),String(id))));
  practiceArrow.replaceChildren(...Object.keys(arrowTypes).map(name=>new Option(name+'箭',name)));
  if(rooms.includes(room))practiceBoss.value=room;
  if(Object.hasOwn(arrowTypes,arrow))practiceArrow.value=arrow;
  practiceBoss.onchange();focusButton(practiceBoss);
}
function beginPractice(room,arrow){
  if(!canPractice(room) || !Object.hasOwn(arrowTypes,arrow) || (phase!=='menu' && !(sparring && phase==='end')))return;
  const zone=Math.floor(medalRooms.indexOf(room)/3);
  // Pick one repeatable formation per boss without touching the player's saved seed.
  let value=0;
  while(value<256 && drawBossRoster(value)[zone]!==room)value++;
  if(value===256)return;
  sparring={room,arrow,zone};seed=rng=value;health=6;elapsed=0;logs=[];owned=[3,5,6,12,15];
  $('#records').textContent='';startVoyage();
}
function enterPracticeRoom(){
  sector=sparring.zone;voyageArrow=sparring.arrow;
  chart=voyageChart(sector);nodeId=chart.boss;route=[nodeId];
  startEncounter(sparring.room,chart.nodes[nodeId]);
}
function finishPractice(won){
  const {room,arrow}=sparring;
  const score={arrow,time:t,hurt:m.hurt};
  let warning='';
  if(won)for(const [id,,passed] of practiceGoals(room)){
    if(!passed(score))continue;
    const key=practicePrefix+room+'.'+id;practiceMedals.add(key);
    try{localStorage.setItem(key,'1');}catch{warning='本次勋章仅在此页有效。';}
  }
  const outcome=won?'击破成功':m.dodgeTip || bossHint(room,boss?.phase??1);
  panel('练习 · '+bossTitle(room)+' · '+arrow+'箭 · '+t.toFixed(1)+' 秒 · 受击 '+m.hurt+' 次。'+outcome+
    '\n'+practiceRecord(room).replaceAll('\n','　')+' '+warning,[
    ['再次挑战',()=>beginPractice(room,arrow)],['选择首领',showPractice],
    ['返回主菜单',()=>{showPractice();showMainMenu('menu-practice');}]
  ]);
  focusButton(instruments.panel.querySelector('button'));
}
$('#menu-practice').onclick=showPractice;
$('#practice-back').onclick=()=>showMainMenu('menu-practice');
practiceBoss.onchange=()=>{$('#practice-goals').textContent=practiceRecord(Number(practiceBoss.value));};
$('#practice-start').onclick=()=>beginPractice(Number(practiceBoss.value),practiceArrow.value);

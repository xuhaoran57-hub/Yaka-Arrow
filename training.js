const trainingKey=progressPrefix+'training.1';
const trainingTitles=['连跳','召回','回程穿靶','侧移躲弹'];
const catchPosition={x:11,y:8.6};
const trainingGuide=document.getElementById('training-guide');
const trainingPrompt=document.getElementById('training-prompt');
const trainingSkip=document.getElementById('training-skip');
let training=null, trainingSeen=false;

function knowsTraining(){
  if(trainingSeen)return true;
  try{return ['1','completed','skipped'].includes(localStorage.getItem(trainingKey));}catch{return false;}
}
function rememberTraining(outcome){
  if(trainingSeen && !outcome)return;
  trainingSeen=true;
  try{
    const previous=localStorage.getItem(trainingKey);
    if(!previous || (outcome && previous!=='completed'))localStorage.setItem(trainingKey,outcome??'1');
  }catch{}
}

// A seed means the lesson precedes a new voyage. Menu practice always returns to the menu.
function startTraining(voyageSeed=null,...launch){
  silenceLevel=0;
  training={voyageSeed,launch,step:0,targets:[],missed:null,completedAt:null,sample:startTrainingSample(voyageSeed===null)};
  n=0;doorway=null;setDoorway([]);resetSceneState();
  encounter=null;owned=[];voyageMirror=[];health=6;voyageArrow='标准';voyageForm=0;
  trainingGuide.hidden=false;
  document.body.setAttribute('data-training','');
  instruments.encounter.dataset.phases='';
  trainingSkip.textContent=voyageSeed===null?'返回主菜单':'跳过训练';
  setTrainingStep(0);
  prepareRoomDeck(0);activateScene();resizeArcadeSurface();draw();
  playCanvas.focus({preventScroll:true});
}
function leaveTraining(){
  if(!training)return;
  const {voyageSeed,launch}=training;
  const result=training.completedAt===null?'skipped':'completed';
  rememberTraining(result);finishTrainingSample(training.sample,result);
  training=null;owned=[];clearControlInputs();
  trainingGuide.hidden=true;
  document.body.removeAttribute('data-training');
  if(voyageSeed===null)showMainMenu('menu-training');
  else requestNewVoyage(voyageSeed,...launch); // Recheck the slot if another tab started a voyage.
}
trainingSkip.onclick=leaveTraining;

function setTrainingStep(step,missed=null){
  recordTrainingStep(step,missed!==null);
  training.step=step;training.targets=[];training.missed=missed;
  // The second instruction starts with the very same arrow hovering over the third bee.
  if(step!==1){
    p={x:5,y:8.6,hp:6};a={...p,state:'hand'};
    es=[];shots=[];fx=[];resetArrowEffects();
    catchStreak=resonanceUntil=hitstopRemaining=0;
    if(step===0){
      spawn(0,5,5.6,0);spawn(0,7.7,4.3,0);spawn(0,10.4,3.3,0);
    }else if(step===2){
      spawn(0,catchPosition.x,2,0);
    }else{
      // Isolate movement. This turret uses the same aim line, bolt and collision as a real fight.
      owned=[];p.x=a.x=8;
      const turret=spawn(2,8,1.65,0);
      turret.action='点射';turret.next=t+.55;
      training.dodged=0;training.inFlight=false;
    }
  }
  updateRoomHud();
}

function tickDodgeLesson(){
  const gun=es[0];
  if(training.inFlight){
    if(shots.length)return;
    training.inFlight=false;
    gun.next=t+.55;
    if(training.wasHit){
      recordTrainingStep(3,true);
      training.missed=1;
      sound.play('hurt');
      return;
    }
    training.dodged++;
    training.missed=null;
    if(training.dodged===3){
      training.completedAt=t;rememberTraining('completed');
      finishTrainingSample(training.sample,'completed');sound.play('clear');
    }else sound.play('catch');
  }else if(gun.charge){
    if(t<gun.until)return;
    volley(gun,1,0,8);
    gun.charge=false;training.inFlight=true;
  }else if(t>=gun.next){
    // Lock the lane once. A late sidestep is still valid until the bolt reaches the pilot.
    gun.angle=Math.atan2(p.y-gun.y,p.x-gun.x);
    gun.charge=true;gun.interruptible=false;gun.until=t+.95;
    training.wasHit=false;sound.play('warn');
  }
}

function tickTraining(){
  const {step,targets,completedAt}=training;
  if(completedAt!==null){
    if(t-completedAt>=1)leaveTraining();
    return;
  }
  if(step===0){
    if(a.state==='wait' && a.hops>=3 && es.every(enemy=>enemy.hp<=0))setTrainingStep(1);
    else if(a.state==='hand' && a.hit)setTrainingStep(0,0);
  }else if(step===1){
    if(a.state==='hand')setTrainingStep(2);
  }else if(step===2){
    if(!targets.length && a.state==='wait' && es[0].hp<=0){
      // Outside the four-unit jump radius. Both dummies can only be swept on recall.
      targets.push(spawn(2,catchPosition.x,6.5,0),spawn(2,catchPosition.x,7.6,0));
    }
    if(a.state==='hand' && a.hit){
      const crossed=targets.filter(enemy=>a.hit.has(enemy)).length;
      if(crossed===2)setTrainingStep(3);
      else setTrainingStep(2,crossed);
    }
  }else tickDodgeLesson();
}

function updateTrainingHud(){
  const {step,targets,missed,completedAt}=training;
  const cast=usingTouchInput()?'战场':'空格';
  let prompt,done=0,total=1;
  if(step===0){
    total=3;done=es.filter(enemy=>enemy.hp<=0).length;
    prompt=(missed===null?'':'再试一次。')+'按住'+cast+'，让哨箭连续击破三只蜂。';
  }else if(step===1){
    if(a.state==='back')prompt='哨箭正在回手。';
    else {
      const action=keys.has(' ')?'松手':usingTouchInput()?'轻点一下战场':'轻按再松开空格';
      prompt=action+'，把悬停的哨箭召回。';
    }
  }else if(step===2){
    total=2;done=targets.filter(enemy=>a.hit?.has(enemy)).length;
    if(!targets.length){
      prompt=(missed===null?'':'上次穿过 '+missed+'/2 台。')+'按住'+cast+'击破引导蜂，继续按住。';
    }else if(a.state==='back')prompt='留意回程线上被击中的两台靶机。';
    else prompt='保持按住，用'+(usingTouchInput()?stickLabel():'方向键或 WASD')+'走进绿圈，再松手穿过两台靶机。';
  }else{
    total=3;done=training.dodged;
    const move=usingTouchInput()?'推'+stickLabel():'按 A / D 或左右键';
    prompt=completedAt!==null?'躲过三发！训练完成，即将进入'+(training.voyageSeed===null?'主菜单。':'中转舱。'):
      (missed?'这发擦中了，进度保留。':'')+'看到红虚线，'+move+'横移躲弹。无需发箭。';
  }
  if(trainingPrompt.textContent!==prompt)trainingPrompt.textContent=prompt;
  updateTargetMeter(trainingTitles[step],done,total,false,'当前训练目标');
}

function drawTrainingPosition(){
  if(training.step===3){
    if(training.completedAt!==null)return;
    const gun=es[0],locked=gun.charge || training.inFlight;
    if(locked){
      const x=gun.x+(p.y-gun.y)/Math.tan(gun.angle);
      const side=x>8?-1:1;
      const dest=x+side*1.85;
      dial(dest,p.y,.46,'#86ffcc');
      for(const d of [-1,1])pixelLine(dest-.16*side,p.y+.17*d,dest+.12*side,p.y,'#86ffcc',2);
    }
    caption('躲弹  '+training.dodged+' / 3',8,3.2,.36,'#fff1b8',15);
    return;
  }
  if(training.step!==2 || !training.targets.length)return;
  const {x,y}=catchPosition;
  dial(x,y,.50,'#86ffcc');
  pixelLine(x-.19,y,x+.19,y,'#86ffcc',2);
  pixelLine(x,y-.19,x,y+.19,'#86ffcc',2);
  caption('接箭位',x,y+.66,.27,'#aaffdb');
}

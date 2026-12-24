// This gallery uses regression.html's in-memory profile and disabled uploader.
// Stage the events, then call the game's painters at the selected simulation time.
function openFxPreview(){
  const scenes=[
    ['登场','轨道通电，吊机沿钢索就位。',2.5],
    ['落锤与扇射','圆影锁定后横移。未压住支座，五个炮口依次亮起。',3.8],
    ['切扣成功','回程切断钢索，配重砸中支座。绿色对勾表示本轮扇射取消。',2.35],
    ['转阶段','装甲脱落，机体两侧的高温散热片保持展开。',1.52],
    ['模块连锁','跃标破印，超频分裂，雪崩传导后引爆邻近的标记。',1.6],
    ['爆裂蜂','红色斜纹覆盖真实危险范围。倒计时结束后爆炸。',1.86],
    ['不灭余响','金色碎片向内重组，致命伤后回复至 2 点体力。',1.52],
    ['航行中断','致命弹道保留片刻，哨箭坠落，核心熄灭。',1.72],
    ['首领击破','机关反制击破首领，护卫撤离，多处爆破后核心熄灭。',1.68],
    ...styleExamples.map(id=>[refitStyles[id],awakeningTasks[id].effect+'。冷却 '+awakeningTasks[id].cooldown+' 秒。',3.6]),
    ...closingExamples
  ];
  document.title='哨箭 · 战斗演出预览';
  const viewer=document.createElement('main');
  viewer.id='fx-preview';
  viewer.innerHTML=`
    <style>
      body{margin:0;background:#100f21;color:#f8edcf;font:15px/1.45 "Microsoft YaHei",sans-serif}
      body>:not(#fx-preview){display:none!important}
      #fx-preview{width:min(1000px,95%);margin:clamp(10px,3vh,28px) auto}
      #fx-preview header,#fx-preview footer,#fx-preview nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      #fx-preview h1{font-size:22px;margin:0 auto 0 0;letter-spacing:.09em}
      #fx-preview a,#fx-preview small{color:#9fdfe6}
      #fx-preview nav,#fx-preview .groups{margin:10px 0;display:flex;gap:6px;flex-wrap:wrap}
      #fx-preview .groups{border-bottom:1px solid #45405c;padding-bottom:10px}
      #fx-preview .groups button[aria-pressed=true]{background:#84ebd2;border-color:#ccfff2;box-shadow:inset 0 -3px #449483}
      #fx-preview .jump{display:flex;gap:6px;flex-wrap:wrap}
      #fx-preview [hidden]{display:none!important}
      #fx-preview button{cursor:pointer;background:#241e38;color:#f0decc;font:inherit;font-weight:bold;padding:7px 13px;border:1px solid #75658f;box-shadow:inset 0 -3px #19162e}
      #fx-preview [aria-pressed=true]{background:#ffd184;color:#271924;border-color:#ffecb6;box-shadow:inset 0 -3px #a8673b}
      #fx-preview canvas{display:block;width:min(100%,98vh);margin:auto;background-size:100% 100%;image-rendering:pixelated}
      #fx-preview section{background:#0a0913;border:1px solid #554b73}
      #fx-preview footer{margin-top:12px}
      #fx-preview input{flex:1;accent-color:#ffcd73;min-width:80px}
      #fx-preview output{font:14px monospace;color:#b5e8ff}
      #fx-preview p{font-weight:bold;margin:12px 0 4px}
      @media(max-height:480px){#fx-preview h1{font-size:17px}#fx-preview button{font-size:13px;padding:4px 8px}#fx-preview canvas{width:86vh}#fx-preview nav{margin:6px 0}}
      @media(max-height:520px) and (orientation:landscape){
        #fx-preview{width:calc(100% - 16px);margin:6px auto;display:grid;gap:6px 10px;grid-template-columns:minmax(0,1fr) clamp(190px,32vw,264px);
          grid-template-rows:auto auto 1fr auto auto;grid-template-areas:"stage heading" "stage groups" "stage menu" "controls jump" "note note"}
        #fx-preview header{grid-area:heading;justify-content:space-between;font-size:12px}
        #fx-preview h1{font-size:15px}
        #fx-preview section{grid-area:stage;display:flex;align-items:center}
        #fx-preview canvas{width:min(100%,calc((100vh - 80px)*1.6))}
        #fx-preview .groups{grid-area:groups;margin:0;gap:3px;padding-bottom:5px}
        #fx-preview .groups button{flex:1;padding-inline:1px}
        #fx-preview button{font-size:12px;padding:5px 6px}
        #fx-preview nav{grid-area:menu;display:grid;grid-template-columns:1fr 1fr;align-content:start;gap:4px;margin:0}
        #fx-preview footer{grid-area:controls;margin:0;gap:4px}
        #fx-preview output{font-size:11px}
        #fx-preview .jump{grid-area:jump;display:grid;grid-template-columns:1fr 1fr;gap:4px}
        #fx-preview p{grid-area:note;font-size:12px;margin:0}
        #fx-preview small{display:none}
      }
    </style>
    <header><h1>哨箭 · 战斗演出</h1><a href="../index.html">返回游戏</a></header>
    <div class="groups" role="group" aria-label="演出分类">
      <button>战斗反馈</button><button>流派觉醒</button><button>胜利演出</button>
    </div>
    <nav aria-label="选择演出"></nav>
    <section></section>
    <footer><button id="toggle-fx"></button><button id="slow-fx">半速</button>
      <button id="listen-fx" aria-pressed="false">开启音效</button>
      <input aria-label="演出进度" type="range" min="0" max="1000" step="1"><output></output>
    </footer>
    <p></p><div class="jump" hidden><button>觉醒前</button><button>觉醒瞬间</button><button>终极就绪</button><button>终极触发</button></div>
    <small>预设战况 · 使用游戏内的实际绘制和触发逻辑 · 不写入个人存档</small>`;
  document.body.append(viewer);
  viewer.querySelector('section').append(playCanvas);
  const slider=viewer.querySelector('input'),clock=viewer.querySelector('output');
  const toggle=$('#toggle-fx'),slow=$('#slow-fx'),listen=$('#listen-fx');
  window.onblur=window.onkeydown=window.onkeyup=null;
  preferences.muted=true;preferences.replay=false;preferences.effects=2;preferences.skipSeen=false;preferences.hints=true;
  let index=0,pos=0,last=0,rate=1,playing=!reducedMotion.matches,base=0,fired=false;
  let key=0;
  const groups=Array.from(viewer.querySelectorAll('.groups button')),jump=viewer.querySelector('.jump');
  const galleryGroup=i=>i<8?0:i>=9 && i<15?1:2;
  groups.forEach((b,i)=>b.onclick=()=>select([0,9,15][i]));
  jump.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
    const mark=[.36,.86,1.79,index===11?2.47:2.23][i];
    slider.value=Math.round(1000*mark/scenes[index][2]);slider.oninput();
  });
  while(drawBossRoster(key)[1]!==29)key++;
  const buttons=scenes.map(([label],i)=>{
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>select(i);
    viewer.querySelector('nav').append(b);
    return b;
  });
  // Building a board and seeking may simulate several seconds in one frame.
  // Silence those steps, including the original launch and reward sounds.
  function silently(run){
    const muted=preferences.muted;
    preferences.muted=true;
    try{run();}finally{preferences.muted=muted;}
  }
  let firstCue;
  function prepare(){
    fired=false;
    firstCue=({3:'phase',5:'armed',8:'wreck'})[index];
    if(index>=15)prepareClosingExample(index);
    else if(index>=9)prepareStyleExample(styleExamples[index-9]);
    else if(index>=4 && index<=6){
      newRun(3,undefined,0,true,29);
      if(index===4)owned=[0,3,22,25,26];
      if(index===6)equipRelic('ember');
      enterNode(chart.start);
      t=5;es=[];p.y=7.6;
      if(index===4){
        for(const [x,y] of [[8,4.7],[5.56,4.12],[9.9,3.08],[8.7,6.85]]){
          const foe=spawn(1,x,y,0,true);foe.hp=foe.maxHp=40;
        }
        markEnemy(es[0],true);
      }else if(index===5){
        const bee=spawn(blastBee,8,4.6,0,true);
        prepareRegionalWave([bee]);loseEnemyHealth(bee,100,'return');
      }else p.y=5.3;
    }else{
      boardTimingTrial(key,null,[],29,1);
      if(index!==0 && interlude)skipInterlude();
      if(index===1 || index===2){
        p.x=index===2?boss.x:5.5;p.y=7.16;
        while(t<boss.rig.start+(index===1?2.15:1.28))tick(simulationStep);
      }
      if(index===3){t=5;enterBossPhase(boss);startBossStage(2);boss.hp=boss.maxHp/2;}
      if(index===7){
        t=4;p.x=8.12;p.y=7.57;p.hp=1;inv=0;
        hurt(null,'弹幕',craneBoss,false,{angle:1.78});
        phase='end';startInterlude('loss',1.72);
      }
      if(index===8){
        t=4;phase='end';boss.hp=0;boss.defeatedAt=t;battleVfx.counterKill=true;
        previewEnemy(4.4,4.9);previewEnemy(11.6,5.65);
        startMissionVictory(battleOutcome(true),false,p.hp);
      }
    }
    base=t;
    const deck=loadDeck(deckForRoom(n)[0]);
    playCanvas.style.backgroundImage='url("'+deck.src+'")';
  }
  function paint(){
    const duration=scenes[index][2],s=Math.min(pos,duration);
    if(firstCue && s>=.025){sound.effect(firstCue);firstCue=null;}
    if(index===0 && interlude)setInterludeAge(interlude.duration*(s/duration));
    else if(index===1 || index===2){
      while(t<base+s){
        if(index===2 && !fired && t>base+.48){
          cutCrane(boss,boss.rig,rigPart('hook'),t-boss.rig.start);fired=true;
        }
        if(index===1 && t>base+.75)p.x=Math.min(9.66,p.x+simulationStep*4);
        tick(simulationStep);
      }
    }else if(index===7 || index===8 || index>=15)setInterludeAge(s);
    else if(index>=9)stepStyleExample(styleExamples[index-9],base,s);
    else{
      if(!fired && s>=.38){
        t=base+.38;fired=true;
        if(index===4){detonateMark(es[0],false);splitArrow(es[0]);}
        if(index===6){p.hp=1;inv=0;hurt(null,'弹幕',craneBoss);}
      }
      if(index===4 && fired){
        while(t<base+s)tick(simulationStep);
      }else{
        if(index===5 && s>=1){t=base+1;stepRegionalHazards();}
        t=base+s;
      }
    }
    draw();
    slider.value=Math.round(1000*s/duration);
    clock.textContent=s.toFixed(2)+' / '+duration.toFixed(2)+' s';
    toggle.textContent=playing?'暂停':'播放';
    slow.setAttribute('aria-pressed',rate===.5);
    document.documentElement.dataset.preview=String(index);
  }
  function select(i){
    sound.stopEffects();
    index=i;pos=0;last=0;
    const group=galleryGroup(i);
    groups.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===group)));
    buttons.forEach((b,j)=>{
      b.hidden=galleryGroup(j)!==group;
      b.setAttribute('aria-pressed',j===i);
    });
    jump.hidden=group!==1;
    viewer.querySelector('p').textContent=scenes[i][1];
    silently(prepare);paint();
  }
  listen.onclick=()=>{
    preferences.muted=!preferences.muted;
    listen.textContent=preferences.muted?'开启音效':'关闭音效';
    listen.setAttribute('aria-pressed',String(!preferences.muted));
    sound.applyPreferences();
    if(!preferences.muted){sound.unlock();playing=true;select(index);}
  };
  toggle.onclick=()=>{playing=!playing;if(!playing)sound.stopEffects();paint();};
  slow.onclick=()=>{rate=rate===1?.5:1;paint();};
  slider.oninput=()=>{
    playing=false;sound.stopEffects();
    const target=Number(slider.value)/1000*scenes[index][2];
    silently(()=>{
      if(target<pos)prepare();
      pos=target;paint();
    });
  };
  function animate(now){
    if(playing && last && !document.hidden){
      pos+=Math.min(.08,(now-last)/1000)*rate;
      if(pos>scenes[index][2]+.48)select(index);
      else paint();
    }
    last=now;previewFrame(animate);
  }
  const query=new URLSearchParams(location.search);
  const start=Number(query.get('scene'));
  select(scenes[start]?start:0);
  if(query.has('at')){
    playing=false;pos=bounded(Number(query.get('at'))||0,0,scenes[index][2]);paint();
  }
  window.addEventListener('load',()=>{paint();previewFrame(animate);});
}

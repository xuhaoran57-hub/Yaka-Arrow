// Independent browser profile provided by regression.html.
async function runControlLayoutChecks(){
  let checks=0;
  const check=(valid,label)=>{if(!valid)throw Error(label);checks++;};
  const rect=el=>el.getBoundingClientRect();
  const apart=(a,b)=>a.bottom<=b.top || a.top>=b.bottom || a.left>=b.right || a.right<=b.left;
  const frame=document.createElement('iframe');
  frame.style.cssText='position:fixed;left:-3000px;top:0;border:0';
  document.body.append(frame);
  try{
    const doc=frame.contentDocument,body=doc.body;
    // Populate the isolated frame in place. Wait for the actual stylesheets
    // before measuring rather than navigating the frame to another document.
    const fragment=doc.importNode($('#controls-layout').content,true);
    const sheets=[...fragment.querySelectorAll('link')].map(link=>new Promise((resolve,reject)=>{
      link.onload=resolve;link.onerror=()=>reject(Error('无法载入 '+link.href));
    }));
    body.append(fragment);await Promise.all(sheets);
    Object.assign(body.dataset,{input:'touch',phase:'hub',scene:'hub'});
    newRun(guidedFallback(0));passDoor(hallDoors[0]);nodeId=chart.threeWay;openExits();
    const stick=instruments.stick.cloneNode(true),doors=doorLayer.cloneNode(true);
    doc.querySelector('.console').append(stick);doc.querySelector('.arena').append(doors);
    const pause=doc.querySelector('#pause'),hint=doc.querySelector('#navigation-hint');
    for(const [width,height] of [[568,320],[812,375],[375,812],[1024,768]]){
      frame.width=width;frame.height=height;
      void frame.offsetWidth;
      for(const right of [false,true]){
        const toggle=$('#option-stickRight');
        if(toggle.checked!==right)toggle.click();
        check(stickLabel()===(right?'右摇杆':'左摇杆'),'训练用语');
        let previous=0;
        for(const size of [80,100,125]){
          const row=[width,height,right,size].join('/');
          for(const [key,value] of [['stickSize',size],['stickOpacity',size===80?35:100]]){
            const slider=$('#option-'+key);slider.value=value;slider.dispatchEvent(new Event('input'));
            check(JSON.parse(testStorage.get(preferencesKey))[key]===value,'存档 '+row);
          }
          applyInterfaceSettings(body);
          const box=rect(stick),layout=frame.contentWindow.getComputedStyle(stick);
          check(box.width>previous && box.width>=67 && box.top>=0 && box.left>=0 &&
            box.right<=width && box.bottom<=height,'尺寸越界 '+row+' '+JSON.stringify(box));
          previous=box.width;
          check((stick.offsetLeft>stick.parentNode.offsetWidth/2)===right,'左右位置 '+row);
          check(Number(layout.opacity)===preferences.stickOpacity/100,'透明度 '+row);
          check(apart(box,rect(pause)) && apart(box,rect(hint)),'操作遮挡 '+row);
          const plaques=[...doors.querySelectorAll('.door-plaque')],statuses=[...doors.querySelectorAll('.door-status')];
          check(plaques.length===3 && plaques.every((plaque,i)=>rect(plaque).width>0 && apart(rect(plaque),rect(statuses[i])) &&
            (!i || (apart(rect(plaque),rect(plaques[i-1])) && apart(rect(statuses[i]),rect(statuses[i-1])))) &&
            apart(box,rect(statuses[i])) && apart(box,rect(doors.children[i]))),'门牌与操作区域 '+row);
        }
      }
    }
    $('#stick-reset').click();
    check(!preferences.stickRight && preferences.stickOpacity===100 && preferences.stickSize===100,'恢复默认设置');
    body.dataset.phase='mirror';
    showCommissions();
    const panel=instruments.panel.cloneNode(true);
    panel.className='dialog metal commission-board';
    doc.querySelector('.console').append(panel);
    for(const [width,height,input] of [[568,320,'touch'],[844,390,'touch'],[375,812,'touch'],[390,844,'keyboard']]){
      body.dataset.input=input;frame.width=width;frame.height=height;
      void frame.offsetWidth;
      const list=panel.querySelector('.commission-list'),buttons=panel.querySelector('.panel-actions');
      const visible=el=>el.offsetTop+el.offsetHeight<=panel.offsetTop+panel.offsetHeight+1;
      check(list.clientHeight>=64 && list.scrollWidth<=list.clientWidth+1 && visible(buttons) &&
        apart(rect(list),rect(buttons)),'委托阅读与操作区域 '+width+'×'+height+' '+list.clientHeight);
    }
    if(archiveEnabled){
      for(const room of medalRooms)discover('practice/'+room);
      showPractice();body.dataset.phase='menu';body.dataset.input='touch';
      const front=doc.createElement('main'),content=doc.createElement('div');
      front.id='front';content.className='front-content';front.append(content);doc.querySelector('#game-screen').append(front);
      for(const id of Object.keys(rushModes)){
        practiceMode.value=id;updatePractice();
        content.replaceChildren($('#practice-view').cloneNode(true));
        const start=doc.querySelector('#practice-start');
        for(const [width,height] of [[568,320],[640,320],[812,375],[1024,768]]){
          frame.width=width;frame.height=height;void frame.offsetWidth;
          const button=rect(start);
          check(!start.disabled && button.height>=36 && button.bottom<=height && button.right<=width &&
            front.scrollWidth<=front.clientWidth+1,'连战开始按钮可见 '+id+' '+width+'×'+height+' '+JSON.stringify(button));
        }
      }
    }
    // Render the real reward DOM, including the long first-clear unlock list.
    panel.remove();body.dataset.phase='end';body.dataset.scene='battle';body.dataset.input='touch';
    newRun(0,undefined,0,true,currentBossRules);passDoor(hallDoors[0]);
    owned=[3,18];rewardHistory.prepClaimed=true;
    route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;
    openExits();passDoor(findDoor(chart.boss));
    for(const e of es)e.hp=0;
    tick(simulationStep);
    if(relicKit()){
      const relic=instruments.panel.querySelector('[data-relic="blade"]');
      check(!!relic,'外环首领遗物');relic.click();
    }
    const prize=instruments.panel.cloneNode(true);
    prize.classList.add('dialog','metal');doc.querySelector('.console').append(prize);
    for(const [width,height] of [[568,320],[640,320],[812,375],[1024,768]]){
      frame.width=width;frame.height=height;void frame.offsetWidth;
      const buttons=[...prize.querySelectorAll('button')],bounds=rect(prize);
      check(buttons.length===4 && buttons.slice(0,3).every(b=>b.dataset.refit && rect(b).top===rect(buttons[0]).top),
        '横屏三项改装并排 '+width);
      check(bounds.left>=0 && bounds.right<=width+1 && bounds.top>=0 && bounds.bottom<=height-44 &&
        prize.scrollWidth<=prize.clientWidth+1,'改装面板与底部操作区分离 '+width);
      check(buttons.every((b,i)=>rect(b).height>=36 && rect(b).bottom<=bounds.bottom &&
        b.scrollWidth<=b.clientWidth+1 && buttons.slice(0,i).every(other=>apart(rect(b),rect(other)))),
        '改装与跳过按钮可见且不重叠 '+width);
      const guide=prize.querySelector('.refit-guide'),toggle=guide.querySelector('summary');
      check(rect(toggle).height>=36 && apart(rect(toggle),rect(buttons[0])),'改装详情可单独触摸 '+width);
      toggle.click();
      prize.scrollTop=prize.scrollHeight;
      check(guide.open && prize.scrollWidth<=prize.clientWidth+1 && rect(buttons.at(-1)).top>=rect(prize).top &&
        rect(buttons.at(-1)).bottom<=rect(prize).bottom+1,'展开后可滑到跳过且无横向溢出 '+width);
      toggle.click();prize.scrollTop=0;
    }
    prize.remove();
    if(archiveEnabled){
      newRun(3,undefined,0,true,currentBossRules);
      completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(1);
      const node=chart.nodes.find(n=>n.type==='shop' && n.layer>2);
      const path=chartRoutes(chart).find(ids=>ids.includes(node.id));
      route=path.slice(0,path.indexOf(node.id));owned=[0,3,6,15,5,13,2];rewardHistory.refit='fork';
      crystals=18;setHealth(4);enterNode(node.id);
      function measureMarket(kind,stock){
        const shop=instruments.panel.cloneNode(true);
        shop.classList.add('dialog','metal');doc.querySelector('.console').append(shop);
        const head=shop.querySelector('.shop-head'),exit=shop.querySelector('.shop-exit');
        const tabs=shop.querySelector('.shop-tabs'),items=shop.querySelector('.panel-actions');
        for(const [width,height] of [[568,320],[667,375],[844,390],[1024,768],[1280,720]]){
          frame.width=width;frame.height=height;body.dataset.input=width<=844?'touch':'keyboard';void frame.offsetWidth;
          const mobile=width<=844;
          const label=kind+width+'×'+height,top=rect(head).top;
          check((rect(tabs).height>0)===mobile && rect(shop).bottom<=height-36 &&
            rect(shop).top>=0 && rect(exit).height>=36 && apart(rect(exit),rect(head.querySelector('.shop-wallet'))),'商店导航尺寸 '+label);
          for(const radio of tabs.querySelectorAll('input')){
            if(mobile)radio.click();
            const group=shop.querySelector('#'+radio.getAttribute('aria-controls'));
            check(rect(group).width>0 && items.scrollWidth<=items.clientWidth+1 && rect(head).top===top &&
              rect(exit).bottom<=rect(items).top+1,'分区与离店入口不重叠 '+label+' '+radio.value);
            const goods=[...group.querySelectorAll('.shop-option')];
            check(goods.every(b=>b.scrollWidth<=b.clientWidth+1 && rect(b).height>=36),'商品无横向溢出 '+label+' '+radio.value);
            if(radio.value==='modules'){
              check(goods.length===stock && goods.every(b=>rect(b).bottom<=rect(items).bottom+1),
                '全部货位直接可见 '+label+' '+[items.clientHeight,items.scrollHeight]);
              const receipt=group.querySelector('.shop-receipt'),reroll=group.querySelector('.shop-service');
              receipt.textContent='已购入「群星归线」　−12 晶币';
              check(receipt.scrollWidth<=receipt.clientWidth+1 && apart(rect(receipt),rect(reroll)) &&
                apart(rect(receipt),rect(head.querySelector('.shop-wallet'))) && apart(rect(receipt),rect(head.querySelector('.shop-title'))) &&
                (!mobile || !rect(group.querySelector('.shop-info')).width),'购买回执不遮挡操作 '+label);
              receipt.textContent='';
            }
            if(radio.value==='services' && mobile){
              const serviceButtons=[...group.querySelectorAll('button')];
              check(serviceButtons.every(b=>rect(b).bottom<=rect(items).bottom+1 && rect(b).height>=36 &&
                b.scrollWidth<=b.clientWidth+1),'服务和签约操作全部可见 '+label+' '+[items.clientHeight,items.scrollHeight]);
            }
            items.scrollTop=items.scrollHeight;
            check(rect(exit).top>=top && rect(exit).bottom<=rect(items).top,'滚动后离开仍可用 '+label);
            items.scrollTop=0;
          }
        }
        shop.remove();
      }
      measureMarket('普通商店',4);
      crystals=4;showReward();measureMarket('晶币不足',4);
      // The merchant can offer two relics, plus both contracts on a hidden route.
      crystals=18;node.title='隐藏航线';pendingReward.merchant=true;showReward();
      check(instruments.panel.querySelector('.station-window').dataset.scene==='trader' &&
        instruments.panel.querySelectorAll('.shop-deal').length===2 &&
        instruments.panel.querySelectorAll('.shop-relics button').length===2,'隐藏商人与合约');
      measureMarket('隐藏商人',4);
      delete pendingReward.merchant;node.title='流动商店';pendingReward.showcase=null;
      showReward();measureMarket('三件货架',3);
    }
    return checks+' 项通过 · 小屏、旋转、平板、换边、摇杆大小、透明度、三门避让、委托、连战、商店与外环改装';
  }finally{frame.remove();}
}

function runExperienceChecks(){
  let checks=0;
  function check(ok,label){if(!ok)throw Error(label);checks++;}
  function equal(value,expected,label){
    check(JSON.stringify(value)===JSON.stringify(expected),label+' · 实际 '+JSON.stringify(value));
  }
  const start=()=>{newRun(0);passDoor(hallDoors[0]);};
  start();
  const plate=spawn(1,8,4,0,true);
  plate.resonanceShield=2;
  loseEnemyHealth(plate,1);
  check(!arrowBursts.some(b=>b.kind==='shield'),'盾尚未破裂');
  loseEnemyHealth(plate,1);
  check(arrowBursts.at(-1).kind==='shield' && plate.hp===plate.maxHp,'护盾单独反馈');
  plate.ward=1;breakWard(plate);check(arrowBursts.filter(b=>b.kind==='shield').length===2,'加固装甲破盾');
  arrowImpact(plate,'detonate');arrowImpact(plate,'shatter');
  for(const effects of [0,1,2]){
    preferences.effects=effects;drawArrowImpacts(t+.04);drawArrowImpacts(t+.21);
    check(arrowBursts.length===4,'绘制不消耗战斗事件 '+effects);
  }
  start();
  const target={type:0,x:6,y:5,hp:2,spawn:0},flight={state:'out',energy:0,x:2,y:5};
  check(mirrorGuideHits(target,[flight,{x:9,y:5}],.6,flight),'回程穿过目标');
  check(!mirrorGuideHits(target,[flight,{x:2,y:7}],.6,flight),'错开的目标不亮');
  check(!mirrorGuideHits(target,[flight,{x:9,y:5}],5,flight),'起点覆盖的敌人不亮');
  equal(returnCue(target,flight),'finish','等伤可击破');
  for(const patch of [{hp:3},{type:4},{ward:1},{resonanceShield:2},{shieldUntil:t+1},{pillar:1},{part:'gun'},{boss:true}]){
    equal(returnCue({...target,...patch},flight),'','不高估击破 '+Object.keys(patch)[0]);
  }
  equal(returnCue({...target,boss:true,breach:1},flight),'breach','破绽提示独立于击破');
  preferences.hints=false;equal(returnCue(target,flight),'','提示开关');preferences.hints=true;
  owned=[18];equal(returnCue(target,flight),'','长线禁用回程伤害');
  owned=[15,15,20];equal(returnPower({...flight,energy:5}),12,'速返、返刃、频能');
  owned=[];es=[];p.x=12;p.y=5;
  const enemies=[4,7,10].map(x=>spawn(0,x,5,0));
  for(const e of enemies)e.hp=2;
  a={...launchedArrow(enemies[0],false,false),x:2,y:5,hops:1};recall();
  a.x=5;hitReturningEnemies(2,5);
  equal([a.passes,a.finishes],[1,1],'首次回扫');
  const save=JSON.parse(JSON.stringify(captureVoyage()));
  check(validVoyage(save),'回程命中后可保存');
  save.battle.arrow.finishes=2;check(!validVoyage(save),'拒绝超出命中数的连杀');save.battle.arrow.finishes=1;
  a=unpackArrow(save.battle.arrow,es);
  a.x=11;hitReturningEnemies(5,5);hitReturningEnemies(5,5);
  equal([a.passes,a.finishes,fx.filter(f=>f.kind==='returnFinish').length,wakeAccent(a)],[3,3,1,4],'跨档连杀只显示一次');
  equal(hitstopRemaining,bossRulesVersion>=7?.025:0,'新规则的连杀停顿');
  const twin={...flight,state:'back'};returnContactFeedback(twin,{hp:0});
  equal([a.finishes,twin.finishes],[3,1],'不同箭独立计数');
  start();check(!a.finishes,'新航次清除计数');
  const charge={until:t+.15};
  const returning={state:'back',deliberate:true,energy:4};
  for(const [patch,byReturn] of [[{energy:8},true],[{deliberate:false},true],[{state:'out'},true],[{},false]]){
    check(!perfectReturnCut(charge,{...returning,...patch},byReturn),'满能、系统和去程排除');
  }
  check(!perfectReturnCut({until:t+.151},returning,true) && !perfectReturnCut({until:t},returning,true),'极限窗口范围');
  const rules=bossRulesVersion;bossRulesVersion=6;
  check(!perfectReturnCut(charge,returning,true),'旧规则不加频能');bossRulesVersion=rules;
  if(rules>=7){
    check(perfectReturnCut(charge,returning,true) && returning.energy===5,'150 毫秒边界');
    check(!perfectReturnCut(charge,{...returning},true),'双箭共享一次频能奖励');
  }
  start();
  for(const i of [1,2,3]){
    a.state='hand';a.catchRemaining=.1;pressCast();
    equal(wakeAccent(a),i,'共鸣轨迹 '+i);
  }
  a.state='hand';a.catchRemaining=.001;tick(simulationStep);
  equal(catchStreak,0,'过期重置');
  refreshOptions();
  for(const key of ['effects','shake'])for(const value of [0,1,2]){
    const slider=$('#option-'+key);slider.value=value;slider.dispatchEvent(new Event('input'));
    equal(JSON.parse(testStorage.get(preferencesKey))[key],value,'保存舒适度选项');
    check(slider.getAttribute('aria-valuetext')===$('#'+key+'-value').textContent,'无障碍选项值');
    draw();
  }
  start();owned=[0,3,5,15];voyageArrow='双生';
  equal(buildDelta(15),'回程伤害 2 → 3','双生单支回程伤害');
  equal(buildDelta(17),'体力上限 6 → 8','加压服');
  equal(buildValues(owned)['回程宽度'],2.2,'扩幅');
  if(archiveEnabled){
    start();refreshOptions();
    for(let i=0;i<80;i++){
      t=i/10;draw();captureReplayFrame();captureReplayFrame();
    }
    equal([replayFrames.length,replayFrames[0].time],[31,4.9],'复盘时长和帧数上限');
    check(replayFrames.every(f=>f.image.width===288 && f.image.height===180),'限定复盘画布大小');
    check(writeVoyage() && !readVoyage().raw.includes('replayFrames'),'不写入存档');
    $('#option-replay').click();captureReplayFrame();
    check(!replayFrames.length,'关闭复盘立即释放画面');
    $('#option-replay').click();
    start();refreshOptions();
    for(let i=0;i<12;i++){t=i/10;draw();captureReplayFrame();}
    const originalFrame=window.requestAnimationFrame,originalCancel=window.cancelAnimationFrame;
    try{
      let pending;
      window.requestAnimationFrame=cb=>{pending=cb;return 1;};
      window.cancelAnimationFrame=()=>{pending=null;};
      t=1.2;p.hp=0;finish();
      const final=JSON.stringify([...testStorage]),view=$('.loss-replay');
      check(view && !view.open && replayFrames.at(-1).hp===0,'复盘保留战败帧且默认收起');
      view.open=true;view.ontoggle();
      const toggle=view.querySelector('button'),slider=view.querySelector('input');
      check(view.querySelector('output').textContent.includes('体力 0'),'末帧体力');
      toggle.click();check(toggle.textContent==='暂停' && slider.value==='0','半速从头播放');
      pending(performance.now()+1100);
      check(Number(slider.value)>=5 && Number(slider.value)<10,'播放根据采样时刻推进');
      slider.value='2';slider.dispatchEvent(new Event('input'));
      check(!pending && toggle.textContent==='半速播放' && view.querySelector('output').textContent.includes('1.0 秒前'),'拖动暂停和定位');
      toggle.click();pending(performance.now()+3000);
      check(!pending && slider.value===slider.max,'回放结束');
      equal([phase,t,p.hp,JSON.stringify([...testStorage])===final],['end',1.2,0,true],'回放不重跑结算和写档');
    }finally{window.requestAnimationFrame=originalFrame;window.cancelAnimationFrame=originalCancel;}
    start();check(!replayFrames.length,'新航次不携带旧画面');
    owned=[0,3,5,15];voyageArrow='双生';
    check(buildLinks().near.some(r=>r.missing===55),'双生可补合流');
    rewardHistory.banished=[55];check(!buildLinks().near.some(r=>r.missing===55),'本局放逐不再推荐');
    rewardHistory.banished=[];
    voyageArrow='标准';check(!buildLinks().near.some(r=>r.missing===55),'当前箭型过滤');
    voyageArrow='双生';voyageMirror=['discount'];
    crystals=10;
    const stock=[{id:15,price:4},{id:55,price:6},{id:17,price:4}];
    const before=rng;
    equal(recommendShelf(stock).item.id,55,'推荐能立即成型的模块');
    crystals=3;equal(recommendShelf(stock).item.id,15,'忽略买不起的选项');
    crystals=2;check(!recommendShelf(stock),'无可负担项时不推荐');
    equal(rng,before,'推荐不干扰种子');
    crystals=10;phase='end';pendingReward={kind:'shop',stock,healed:false};showReward();
    const shelf=()=>[...instruments.panel.querySelectorAll('.shelf-item')];
    check(shelf()[1].textContent.includes('推荐 · 补齐 扩幅 ＋ 合流'),'展示推荐理由');
    check(shelf()[1].textContent.includes('购后余 5 晶币'),'首购优惠');
    shelf()[1].click();
    equal([crystals,level(55),buildLinks().ready.length],[5,1,1],'实际成交且联动成型');
    check(shelf()[0].querySelector('.shelf-price').textContent.includes('4 晶币'),'首购后按原价刷新');
    if(relicKit()){
      check(shelf().every(b=>b.disabled && !b.querySelector('.shelf-match') && !b.textContent.includes('购后余')) &&
        shelf()[0].textContent.includes('已达限购'),'本店限购后停用推荐和购后余额');
      check(instruments.panel.querySelector('.shop-receipt').textContent.includes('合流') &&
        instruments.panel.querySelector('.shop-wallet strong').textContent==='5','购买回执和余额同步');
    }else check(shelf()[0].textContent.includes('购后余 1 晶币'),'旧版商店仍可继续购买');
    check(!shelf()[1].querySelector('.shelf-match') && shelf()[1].disabled,'已售出不推荐');
    if(relicKit()){
      const original=pendingReward,state=rng,funds=crystals,stockSnapshot=JSON.stringify(original);
      for(const key of ['services','relics','modules','services']){
        instruments.panel.querySelector('.shop-tabs [value="'+key+'"]').click();
      }
      showReward();
      check(instruments.panel.querySelector('.shop-tabs :checked').value==='services' && !instruments.panel.querySelector('.shop-receipt').textContent,
        '重绘保留当前商店分区，回执不重播');
      equal([pendingReward===original,JSON.stringify(original),rng,crystals],[true,stockSnapshot,state,funds],'切换商店分区不重抽、不消费、不写入存档');
    }
    const toast=$('#link-earned');check(toast?.textContent.includes('扩幅 ＋ 合流'),'成型即时反馈');
    showReward();check(toast===$('#link-earned'),'刷新不重新弹出');
    clearLinkNotice();grant(15);check(!$('#link-earned'),'重复升级不弹出');
    check(!shelfSuggestion(stock[0]),'满级不推荐');
    start();owned=[0,3,22,26];showPause();
    instruments.panel.querySelector('[aria-controls="loadout"]').click();
    check(phase==='paused' && $('#loadout').textContent.includes('跃标 ＋ 雪崩'),'暂停查看成型联动');
    equal(document.querySelectorAll('.loadout-values strong').length,8,'配装属性完整');
    instruments.panel.querySelector('button').click();check(!$('#loadout') && phase==='paused','返回暂停菜单');
    instruments.panel.querySelector('button').click();check(phase==='play','继续战斗');
    recordModuleUse(22);recordModuleUse(26);recordModuleUse(26);
    equal(moduleHighlights(voyageStats),['雪崩 ×2','跃标 ×1'],'结算按触发排序');
    check(!validVoyageStats({...voyageStats,uses:{22:-1}}),'触发次数保护');
    equal(moduleHighlights({}),[],'旧战报无虚构触发');
    const prev=JSON.parse(JSON.stringify(voyageStats));
    check(writeVoyage() && restoreVoyage(readVoyage()),'带触发计数读档');
    equal(voyageStats.uses,prev.uses,'触发次数持久化');
    start();equal(moduleHighlights(voyageStats),[],'新航次清空触发次数');
    rememberModules([0,3,5,22,55]);renderArchive([]);
    const choose=(id,val)=>{const input=$('#codex-'+id);input.value=val;input.onchange();};
    choose('kind','module');choose('quality','rare');choose('band','0');choose('state','seen');
    check($('#archive-codex').textContent.includes('跃标') && !$('#archive-codex').textContent.includes('扩幅'),'频段、收录与品质组合筛选');
    choose('arrow','双生');
    check($('#archive-codex').textContent.includes('没有符合'),'空筛选提示');
    $('#codex-filters button').click();
    check($('#archive-codex').textContent.includes('合流'),'清除筛选');
    choose('state','unknown');check($('#archive-codex').children.length===1 && !$('#archive-codex').textContent.includes('合流'),'未遇见的模块合并为提示');
    choose('state','locked');check(!$('#archive-codex').textContent.includes('跃标'),'解锁状态过滤');
    choose('kind','relic');
    check($('#archive-codex').children.length===24 && $('#archive-codex').textContent.includes('中继站首领奖励'),'遗物图鉴展示获取渠道和效果');
    choose('kind','phase');check($('#codex-filters').hidden,'离开模块时隐藏筛选');
    for(const [key,title,kind,hp] of [[0,'隐藏航线','shop'],[1,'藏宝舱','crate'],[6,'传说试炼','challenge'],
      [18,'失真交易','story'],[18,'失真交易','crate',2]]){
      newRun(key,undefined,0,true,24);passDoor(hallDoors[0]);
      nodeId=chart.threeWay;
      const from=currentNode(),trail=chartRoutes(chart).find(path=>path.includes(nodeId));
      route=trail.slice(0,from.layer);n=from.room??-1;encounter=null;
      if(hp)setHealth(hp);
      openExits();
      equal(hallDoors.map(d=>d.x),[3,8,13],'三门排布');
      equal(hallDoors[1].title,title,'中门预告');
      if(hp)check(hallDoors[1].status.textContent.includes('改领补给'),'交易条件预告');
      check(doorLayer.classList.contains('three-way') && hallDoors[1].button.getAttribute('aria-label').includes(title),'门牌无障碍');
      // This fixture lives in a hidden container. Dispatch the focus event explicitly.
      const middle=hallDoors[1].button;
      middle.dispatchEvent(new FocusEvent('focus'));check(hall.preview===hallDoors[1],'键盘聚焦预览');
      middle.dispatchEvent(new FocusEvent('blur'));check(hall.preview===null,'失焦结束预览');
      middle.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}));
      middle.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch'}));
      hallDoors[1].button.click();tickHall(1/60);
      check(writeVoyage() && restoreVoyage(readVoyage()) && hall.target===hallDoors[1],'向中门移动时续玩');
      for(let i=0;i<600 && phase==='hub';i++)tickHall(1/60);
      equal([currentNode().title,pendingReward?.kind??encounter?.type],[title,kind],'进入中门 '+title);
      check(writeVoyage() && restoreVoyage(readVoyage()),'中门内续玩 '+title);
      if(trialMode==='random'){
        check(trialDoorText().includes('进入中门'),'战报记录中门');
        const last=randomTrialSample().runs.find(r=>r.id===voyageId).doors.at(-1);
        equal([last.options.length,last.chosen],[3,1],'三门导出');
      }
      if(kind==='shop'){
        echoCharges=1;
        [...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith('离开')).click();
        check(writeVoyage() && restoreVoyage(readVoyage()),'隐藏航线出口续玩');
        check(exitsEcho && echoCharges===1 && hallDoors.some(d=>d.status.textContent.includes('门后')),'免费探路不扣航标');
      }
      if(kind==='story'){
        const pick=instruments.panel.querySelector('button'),before=health;
        pick.click();pick.onclick();
        equal(health,before-2,'重复交易只扣一次');
      }
      if(kind==='crate'){
        const before=crystals;instruments.panel.querySelector('button').click();
        equal(crystals,before+3,'补给箱取币');
      }
    }
    const rematch=()=>{
      newRun(22,undefined,0,true,24);passDoor(hallDoors[0]);
      completedRoutes=[chartRoutes(chart)[0]];sector=1;chart=voyageChart(sector);
      route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);n=-1;encounter=null;
      openExits();
    };
    check(medalRooms.every(room=>validRival({room,phase:1})) && !validRival({room:3,phase:3}) &&
      !validRival({room:0,phase:1}) && !validVoyageStats({...voyageStats,avenged:0}),'复仇目标和阶段校验');
    rematch();passDoor(hallDoors[0]);boss.phase=2;p.hp=0;finish();
    equal(readMeta().rival,{room:16,phase:2},'结算保存败北首领与阶段');
    check(instruments.panel.textContent.includes('复仇目标'),'结算指明下次目标');
    start();p.hp=0;finish();equal(readMeta().rival,{room:16,phase:2},'普通舱失败不覆盖目标');
    rematch();check(hallDoors[0].status.textContent.includes('复仇目标'),'再遇门牌');
    passDoor(hallDoors[0]);
    check(navigationHint.textContent.includes('第 2 阶段') && navigationHint.textContent.includes(phaseNotes[1][1]),'再战指引');
    const echoesBefore=runEchoes;
    for(let i=0;i<1500 && phase==='play';i++){for(const enemy of es)enemy.hp=0;tick(simulationStep);}
    equal([runEchoes-echoesBefore,voyageStats.avenged],[40,16],'首领与复仇奖励');
    check(writeVoyage() && restoreVoyage(readVoyage()),'复仇成功后续玩');
    equal([avengeBoss(),runEchoes-echoesBefore],['',40],'恢复不重复领取');
    const leave=instruments.panel.querySelector('button'),wallet=readMeta().echoes;
    leave.click();leave.onclick();
    equal([readMeta().rival,readMeta().echoes-wallet],[null,runEchoes],'一次结算并清除复仇目标');
    rematch();check(!hallDoors[0].status.textContent.includes('复仇目标'),'复仇已结算');
    $('#option-skipSeen').click();
    check(JSON.parse(testStorage.get(preferencesKey)).skipSeen,'精简已见演出设置');
    passDoor(hallDoors[0]);
    check(!skipOpening(),'首次登场保留');
    discoverEnemy(boss);
    check(!skipOpening(),'本次遇见不会截断登场');
    rematch();passDoor(hallDoors[0]);
    check(skipOpening() && writeVoyage() && restoreVoyage(readVoyage()) && skipOpening(),'再遇和读档可精简登场');
    start();grant(3);grant(26);
    check($('#link-earned.legend-earned')?.textContent.includes('雪崩'),'传说入舱');
    document.dispatchEvent(new PointerEvent('pointerdown'));
    check(!$('#link-earned'),'下一次操作收起演出');
    for(const s of [1,2]){
      const value=Array.from({length:128},(_,i)=>i).find(i=>
        generateChart(i,s,2,2,1,0,null,7).nodes.some(node=>node.title==='失真交易'));
      newRun(value,undefined,0,true,24);passDoor(hallDoors[0]);sector=s;
      completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);chart=voyageChart(s);
      const target=chart.nodes.find(node=>node.title==='失真交易');
      route=chartRoutes(chart).find(path=>path.includes(target.id)).slice(0,target.layer-1);
      nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;setHealth(2);
      openExits();passDoor(hallDoors[1]);
      check(pendingReward.kind==='crate' && instruments.panel.querySelector('.event-arrival'),'体力不足改领补给 '+s);
      check(writeVoyage() && restoreVoyage(readVoyage()) && pendingReward.kind==='crate','补给存档 '+s);
      check(!instruments.panel.querySelector('.event-arrival'),'读档不重播事件 '+s);
    }
    for(const repeat of [false,true]){
      newRun(1);passDoor(hallDoors[0]);sector=2;chart=voyageChart(2);
      completedRoutes=[0,1].map(i=>chartRoutes(voyageChart(i))[0]);crystals=5;
      const passenger=chart.nodes.find(node=>node.event?.story===2);
      route=chartRoutes(chart).find(path=>path.includes(passenger.id)).slice(0,passenger.layer-1);
      nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;
      if(repeat)loreLines.forEach((_,i)=>discover('passenger/'+i));
      openExits();passDoor(findDoor(passenger.id));
      const buy=instruments.panel.querySelector('button');
      check(buy.textContent.includes('支付 3') && crystals===5,'保留付费选择');
      buy.click();buy.onclick();
      equal([phase,crystals,runEchoes],[repeat?'hub':'end',2,repeat?25:20],'仅已读时略过结果 '+repeat);
      check(logs.some(line=>loreLines.includes(line)),'日志仍可查阅');
    }
    $('#option-skipSeen').click();
    const oldWallet=readMeta().echoes;
    for(const arrow of Object.keys(arrowTypes)){
      check(masteryAwards[arrow] && outfitWakes[masteryAwards[arrow].trail],'每种箭有独立拖尾 '+arrow);
    }
    const archiveArrow='重鸣',baseline=arrowMastery('标准').count;
    recoverArchive(archiveArrow,[],3,[],0,[3,16,20,9]);
    recoverArchive(archiveArrow,[],3,[],0,[3,16,20,9]);
    const rank=arrowMastery(archiveArrow);
    equal([rank.count,rank.rank,arrowMastery('标准').count],[3,2,baseline],'旧战报补领、去重和箭型隔离');
    check(availableOutfits('trail',[]).includes(rank.award.trail),'补领仅外观，无需二次消费');
    start();voyageArrow=archiveArrow;
    for(const room of medalRooms)markMastery(archiveArrow,room);
    equal([arrowMastery(archiveArrow).count,markMastery(archiveArrow,3),readMeta().echoes],[12,'',oldWallet],'十二位首领封顶且不发重复奖励');
    arrowImpact(es[0],'shatter');
    equal(arrowBursts.at(-1).star,rank.award.ink,'熟练箭型专属击破');
    check(masteryLabel(archiveArrow,true).includes('全首领勋章'),'满级目标切换为完成文案');
    start();check(writeVoyage(),'练习前保存航次');const checkpoint=readVoyage();
    showMainMenu();
    const locked=medalRooms.find(room=>!canPractice(room));
    check(locked!==undefined,'未击破的轮换首领保持锁定');
    beginPractice(locked,'标准');check(!sparring && phase==='menu','未击破不可练习');
    for(const room of medalRooms)discover('achievement/boss'+room);
    refreshHome();$('#menu-practice').click();
    equal([practiceBoss.options.length,practiceArrow.options.length],[12,5],'独立首领挑战菜单');
    const outside=()=>JSON.stringify([...testStorage].filter(([key])=>!key.startsWith(practicePrefix)));
    const protectedData=outside();
    for(const [index,room] of medalRooms.entries()){
      practiceBoss.value=room;practiceBoss.onchange();
      practiceArrow.value=Object.keys(arrowTypes)[index%5];
      $('#practice-start').click();
      check(phase==='play' && boss?.boss && currentNode().room===room && n===room && !trialDraft,'独立练习 '+room);
      registerPerfectCatch();discoverEnemy(boss);check(!writeVoyage(),'练习不写入航次');
      if(!index){
        p.hp=0;finish();check(!practiceRecord(room).includes('✓'),'练习战败不获勋章');
        instruments.panel.querySelector('button').click();check(phase==='play' && n===room,'同场重试');
      }
      for(let i=0;i<1500 && phase==='play';i++){for(const enemy of es)enemy.hp=0;tick(simulationStep);}
      check(phase==='end' && !pendingReward && practiceRecord(room).split('✓').length===4,'三种挑战勋章 '+room);
      leaveVoyage();
      check(!sparring && phase==='menu' && outside()===protectedData,'经济、成长、存档、试玩数据隔离 '+room);
    }
    $('#practice-start').click();showPause();instruments.panel.querySelector('button:last-child').click();
    check(phase==='menu' && !sparring && readVoyage().raw===checkpoint.raw,'暂停退出后原档保留');
    $('#practice-back').click();check(restoreVoyage(readVoyage()) && voyageId===checkpoint.data.voyageId,'恢复练习前在途航次');
    for(const s of [0,1,2])for(const level of [0,20])for(let key=0;key<32;key++){
      const next=generateChart(key,s,2,2,1,level,null,7),old=generateChart(key,s,2,2,1,level,null,6);
      check(!chartProblems(next).length && next.nodes.filter(n=>n.exits.length>2).length<=1 &&
        old.nodes.every(n=>n.exits.every(id=>next.nodes[n.id].exits.includes(id))),'保留原路线 '+[s,level,key]);
    }
  }
  return checks+' 项通过 · 回程、连杀、共鸣、截频、特效'+(archiveEnabled?'、配装、商店、触发、图鉴、三门和复仇':'');
}

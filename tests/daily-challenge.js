function runWeeklyChecks(){
  let checks=0;
  const check=(ok,label)=>{if(!ok)throw Error(label);checks++;};
  const monday=Date.parse('2026-12-13T16:00:00Z');
  check(todayDailySeed(monday-1)===20261207 && todayDailySeed(monday)===20261214,'周一北京时间轮换');
  const arrows=new Set();
  for(let i=0;i<15;i++){
    const key=todayDailySeed(monday+604800000*i),profile=weeklyProfile(key);
    arrows.add(profile.arrow);
    newRun(key);
    check(owned[0]===profile.module && voyageArrow===profile.arrow && !retuneTargets(owned[0]).length,'锁定周配装');
    check(writeVoyage() && restoreVoyage(readVoyage()),'出发前存读 '+profile.arrow);
    passDoor(hallDoors[0]);check(writeVoyage() && restoreVoyage(readVoyage()),'战中重载 '+profile.arrow);
    const slot=readVoyage();
    check(!validVoyage({...slot.data,owned:[]}) && !validVoyage({...slot.data,weeklyVersion:undefined}),'拒绝缺失变异与混档');
    const code=dailyTrailCode({seed,bossRoster,trails:[route]});
    check(readDailyTrail(code,seed,dailyCharts(seed))[0][0]===chart.start,'周航迹互通');
    let rejected=false;try{readDailyTrail(code.replace('WEEK1','YAKA2'),seed,dailyCharts(seed));}catch{rejected=true;}
    check(rejected,'不接受每日码');
    finish();check(pendingReward.options?.length===3,'周挑战首舱三根频段');
  }
  check(arrows.size===5 && !archiveEnabled && [...testStorage.keys()].every(k=>k.startsWith('whistle-arrow.weekly.')),'挑战隔离');
  return checks+' 项通过 · 15 周变异、五箭与独立航迹';
}
function runDailyRegressions(){
  const originalNow=Date.now,day=20261207,midnight=Date.parse('2026-12-07T16:00:00Z');
  let now=midnight-60000,checks=0;
  Date.now=()=>now;
  function check(ok,label){if(!ok)throw Error(label);checks++;}
  function equal(a,b,label){check(JSON.stringify(a)===JSON.stringify(b),label);}
  const buttons=()=>[...instruments.panel.querySelectorAll('button:enabled')];
  function door(key){
    const entry=hallDoors.find(d=>d.key===key);
    if(!entry)throw Error('没有这扇门 '+key);
    entry.button.click();for(let i=0;i<700 && phase==='hub';i++)tickHall(simulationStep);
    check(phase!=='hub','实际穿入舱门 '+key);
  }
  function choose(){
    const options=buttons(),kind=pendingReward.kind;
    if(kind==='module')options.find(b=>b.hasAttribute('data-module')).click();
    else if(kind==='notice')(options.find(b=>/前往内核|前往终局/.test(b.textContent))??options[0]).click();
    else if(kind==='crate' || kind==='ambush')options[0].click();
    else options.at(-1).click();
  }
  function resume(){
    instruments.pause.click();buttons().at(-1).click();
    check(!$('#daily-resume').hidden,'每日独立存档可续玩');
    $('#daily-resume').click();equal(phase,'play','从每日面板回到战斗');
  }
  function settleRemaining(rewards){
    for(let i=0;i<180 && !revealed;i++){
      if(phase==='hub')door(hallDoors[0].key);
      else if(phase==='play')finish();
      else if(phase==='end' && pendingReward){
        const {kind,options,stock}=pendingReward;
        rewards.push([sector,nodeId,kind,options??stock?.map(item=>[item.id,item.price])??null]);
        choose();
      }else throw Error('每日航次停止于 '+phase);
    }
    check(revealed && sector===finaleSector,'抵达核心并结算');
  }
  function profile(upgraded){
    testStorage.clear();Object.assign(meta,{echoes:0,lastPaid:null,unlocked:[],mirror:[],journal:[],claimed:[]});
    const wallet={...meta,echoes:upgraded?900:0,unlocked:upgraded?tuningIds:[],mirror:upgraded?['hull','crystal']:[]};
    testStorage.set('whistle-arrow.meta.1',JSON.stringify(wallet));
    testStorage.set('whistle-arrow.voyage.1','ordinary slot');testStorage.set('whistle-arrow.random-trial.voyage.1','trial slot');
    if(upgraded){
      testStorage.set('whistle-arrow.archive.1.clear/19','1');
      testStorage.set(metaKey,JSON.stringify(wallet)); // Even an old local wallet cannot affect daily launch.
    }
    showMainMenu();
    check($('#daily-history').hidden,'第一次出航前不展示航图');
    $('#daily-start').click();equal([phase,seed],['hub',day],'同一天从菜单打开同一种子');
    check(['smith','tuning','mirror','wardrobe'].every(k=>instruments[k+'-open'].hidden),'出航配置固定');
    door('launch');
    equal([voyageArrow,voyageForm,health,crystals,silenceLevel,owned,voyageMirror,voyageTunings],['标准',0,6,0,0,[],[],[]],'账户解锁不改变出航状态');
    return [JSON.stringify(wallet),sectorPlans.map((_,i)=>voyageChart(i))];
  }
  function verifyIsolation(wallet){
    equal([testStorage.get('whistle-arrow.meta.1'),testStorage.get('whistle-arrow.voyage.1'),testStorage.get('whistle-arrow.random-trial.voyage.1')],
      [wallet,'ordinary slot','trial slot'],'正式余额、正式存档和随机试玩存档保持原值');
  }
  function flight(upgraded){
    const [wallet,maps]=profile(upgraded),rewards=[];
    finish();rewards.push([...pendingReward.options]);choose();
    door(1);check(pendingReward.kind==='shop','进入外环 L2 商店');
    rewards.push(pendingReward.stock.map(item=>[item.id,item.price]));
    if(upgraded)buttons().find(b=>b.textContent.startsWith('重新进货')).click();
    buttons().at(-1).click();door(4);
    if(upgraded){
      now=midnight+1000;resume();equal(seed,day,'跨日继续原种子');
      equal(readVoyage().data.dailyVersion,1,'存档带每日规则版本');
    }
    finish();rewards.push([...pendingReward.options]);
    const checkpoint=readVoyage();
    check(checkpoint.state==='ready','奖励牌面可续档');
    const reroll=()=>instruments.panel.querySelector('[data-reward-action="reroll"]').click();
    reroll();const rolled=[...pendingReward.options],postRng=rng;
    localStorage.setItem(voyageKey,checkpoint.raw);
    check(restoreVoyage(checkpoint),'恢复重抽前牌面');reroll();
    equal([[...pendingReward.options],rng],[rolled,postRng],'读档后重抽结果相同');
    rewards.push(rolled);choose();settleRemaining(rewards);
    const entry=readMeta().journal[0];
    equal(entry.trails.flat().length,25,'记录全部 25 个实际节点');
    equal($('#route-map').querySelectorAll('svg').length,4,'结算揭示四个星区');
    buttons().find(b=>b.textContent==='对照每日航迹').click();
    check($('#daily-history').open && $('#daily-map').querySelectorAll('svg').length===4,'结算直达四区航迹');
    const code=$('#daily-code').value;
    equal(readDailyTrail(code,day,maps),entry.trails,'跨存档航迹码往返');
    verifyIsolation(wallet);
    return {maps,rewards,code,trails:entry.trails};
  }
  function compare(code,text){
    $('#daily-peer').value=code;$('#daily-compare').click();
    check($('#daily-status').textContent.includes(text),'对照结果 '+text);
  }
  try{
    equal([todayDailySeed(midnight-1),todayDailySeed(midnight)],[day,20261208],'北京时间零点换日');
    equal([dailyDate(20240229),dailyDate(20260229),dailyDate(20261301)],['2024-02-29',null,null],'校验闰日和无效日期');
    const first=flight(false);now=midnight-1000;
    const second=flight(true);
    equal(first.maps,second.maps,'两个独立档的全部航图一致');
    equal(first.rewards,second.rewards,'跨档、跨日续玩和提前进货后同路线牌面与货架可复现');
    equal(first.code,second.code,'同路线导出相同航迹码');
    compare(first.code,'完全一致');
    const previous={...readMeta().journal[0]};delete previous.bossRoster;
    check(validJournalEntry(previous),'旧每日战报可读');
    const legacyCode=dailyTrailCode(previous);
    equal(readDailyTrail(legacyCode,day,dailyCharts(day,null)),first.trails,'旧每日航迹码按原首领航图重放');
    now=midnight-1000;
    showDailySetup();$('#daily-start').click();door('launch');finish();choose();door(2);
    check($('#route-map').querySelectorAll('svg').length===1 && !$('#route-map').innerHTML.includes('opacity="0.4"'),'航行中只显示走过的舱室');
    setHealth(0);finish();buttons().find(b=>b.textContent==='对照每日航迹').click();
    equal($('#daily-map').querySelectorAll('svg').length,4,'早期战败也揭示完整航图');
    compare(first.code,'首处分歧在外环 L2');
    check(!!$('#daily-map').querySelector('[stroke-dasharray]'),'另一条航迹有独立线型');
    compare(first.code.replace(String(day),'20261208'),'日期不同');
    compare('YAKA1/'+day+'/0.99','没有沿');
    compare('YAKA1/'+day+'/0/0','没有沿');
    compare('YAKA1/'+day+'/0','规则版本不同');
    compare('YAKA3/'+day+'/0','完整');
    check(!$('#daily-map').querySelector('[stroke-dasharray]'),'无效对照不保留旧叠线');
    $('#daily-start').click();door('launch');instruments.pause.click();buttons().at(-1).click();
    now=midnight+2000;showDailySetup();
    check($('#daily-resume').textContent.includes('2026-12-07'),'昨天的未结挑战保留日期');
    $('#daily-start').click();check(!$('#menu-slot').hidden,'新日开局覆盖前可以返回');
    $('#slot-back').click();equal(readVoyage().data.seed,day,'取消替换保留旧档');
    $('#daily-start').click();$('#slot-accept').click();
    equal([seed,phase],[20261208,'hub'],'确认后开启新日挑战');
    check(JSON.stringify(first.maps)!==JSON.stringify(dailyCharts(seed)),'不同日期产生新航图');
    const data=readVoyage().data;
    check(!validVoyage({...data,dailyVersion:2}) && !validVoyage({...data,seed:20261350}) &&
      !validVoyage({...data,voyageMirror:['hull']}),'拒绝版本、日期或出航配置错误的每日存档');
    return checks+' 项检查通过 · 双存档 25 舱、同路线奖励与商店、跨日续航、独立存档和跨档航迹对照';
  }finally{Date.now=originalNow;}
}

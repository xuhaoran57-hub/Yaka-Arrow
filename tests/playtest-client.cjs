// Run the game's actual counters, serialization and transfer without a browser profile.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),os=require('node:os'),path=require('node:path');
const {createCollector}=require('../tools/playtest-collector.cjs');
const {parseSample}=require('../tools/summarize-playtests.cjs');
const source=file=>fs.readFileSync(require.resolve('../'+file+'.js'),'utf8');
function part(file,from,to){
  const text=source(file),i=text.indexOf(from),j=text.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);return text.slice(i,j);
}
function client({hints=true,twins=false,type='battle',build,url,rules=10}={}){
  const db=new Map(),elements={},events={},noop=()=>{};
  const document={getElementById:id=>elements[id]??={parentElement:{},dataset:{collector:url}},addEventListener:noop};
  const e=vm.createContext({trialMode:'random',progressPrefix:'test.',document,window:{addEventListener:(name,fn)=>events[name]=fn},
    location:{protocol:'http:'},events,fetch,Blob,AbortController,setTimeout,clearTimeout,
    localStorage:{get length(){return db.size;},key:i=>[...db.keys()][i],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)},
    newLocalId:()=>'12-34-56-78',voyageId:'first',seed:0,sector:0,finaleSector:3,sectorPlans:[{name:'外环'}],planFor:()=>({name:'外环'}),voyageOrder:()=>[0,1,2,3],nodeId:1,
    chart:{start:1,steps:7},currentNode:()=>({layer:1}),nodeKinds:{battle:{label:'战斗'}},moduleRoots:[],
    voyageStats:{uses:{}},voyageForm:0,voyageArrow:twins?'双生':'标准',owned:[],rewardHistory:{},moduleEffects:{},
    bossRulesVersion:rules,phase:'play',training:null,sparring:null,twinArrow:null,keys:new Set([' ']),preferences:{hints},
    t:1,fast:0,health:6,comparisonMode:false,archiveFacts:new Set(),archiveEnabled:false,completedRoutes:[],roomTerrain:[],navigationHint:{},
    moduleCatalog:[],setDoorway:noop,prepareBattleTerrain:noop,roomMirrored:()=>false,activeRoomTitle:()=>'首战',
    prepareRoomDeck:noop,updateRoomHud:noop,activateScene:noop,resizeArcadeSurface:noop,sendWave:noop,beginBossOpening:noop,
    encounterHint:noop,draw:noop,writeVoyage:noop,resetSceneState(){e.m={active:0,passive:0,system:0,hurt:0,back:0,returnActive:0};},
    galleryRoom:65,regentRoom:66,regentType:68,carrierType:69,scribeBoss:72,tideBoss:73,boss:null,silenceLevel:0,
    mirrorWallAt:()=>null,wallArrowMargin:0,inertRigPart:()=>false,tetherProtected:()=>false,rotationRoom:()=>null,
    releaseReplayCue:noop,answerBossBeat:noop,sound:{play:noop,effect:noop,stopEffects:noop},recordReplayCue:noop,dial:noop,enemySize:()=>1,caption:noop,
    damage:(enemy,n)=>{enemy.hp-=n;},roundDamage:n=>n,detonateMark:noop,
    earnAchievement:noop,discover:()=>false,fx:[],build});
  for(const file of ['tools/playtest-counts','playtest','trial-transfer','playtest-metrics','arrow-flight','mirror-wall','flight-feedback','ultimates','refits','refit-growth','inner-combat']){
    vm.runInContext(source(file),e,{filename:file+'.js'});
  }
  vm.runInContext([
    part('game','const has=i=>','function move('),part('game','const level=','const capacity='),
    part('game','function startEncounter(','function encounterHint('),part('game','function launchedArrow(','function launch('),
    part('game','function hoverBoostReady(','function arrowHeldBy('),part('game','function recall(','function recallStars('),
    part('game','function returnEntryTime(','function recordModuleUse('),
    part('atelier','const signalledVolleys','function drawChainGuides('),
    part('storage','const arrowTargets','function captureVoyage('),
    `trialDraft={...loadTrialDraft(),startedAt:1,launchedAt:2,build:build??trialBuild};
     trialDraft.doors.push({sector:0,layer:0,hp:6,crystals:0,echoes:0,build:[],chosen:'launch',
       options:[{key:'launch',kind:'battle',threat:null}],battle:null,after:null,purchases:[]});
     latestTrialJson=async()=>JSON.stringify(randomTrialSample());
     const downloads=[];downloadReportText=(name,text)=>downloads.push(name);
     startEncounter(0,{type:'${type}'});`
  ].join('\n'),e);
  e.returnContactFeedback=noop;
  e.es=[7.8,5.4].map(y=>({x:8,y,type:2,hp:2,spawn:0}));
  e.a=e.launchedArrow({x:11,y:3},false,false);
  Object.assign(e.a,{x:8,y:3,hops:1,observedWindows:0});
  if(twins)e.twinArrow={...e.a,observedWindows:undefined};
  if(e.m.recallWindows)e.m.recallWindows.casts=1;
  e.sweep=arrow=>{arrow.y=9;e.hitReturningEnemies(8,3,arrow);};
  return e;
}

test('规则 23 近身主动收箭只奖励第一个有效目标，双生共享，保留双穿',()=>{
  function run(rules,{hints=true,twins=false,type='battle',manual=true,range=1}={}){
    const e=client({rules,hints,twins,type});
    const foe=e.es[0];e.es=[foe];
    Object.assign(foe,{type:1,hp:15,y:e.p.y-range});
    const cues=[];e.caption=msg=>cues.push(msg);
    e.sampleFlightWindows();e.drawCombatCoaching();e.recall(manual);e.sweep(e.a);
    if(twins)e.sweep(e.twinArrow);
    return [15-foe.hp,cues.some(x=>x.includes('近身')),e.m.sweeps??0];
  }
  const e=client({rules:23});
  Object.assign(e.es[1],{type:1,hp:10,y:e.p.y-1.5});
  e.recall();e.sweep(e.a);
  assert.equal(e.measureTrialCombat().closeReturns,1);
  assert.equal(e.m.sweeps,1);
  const damage=run(22)[0];
  assert.deepEqual(run(23),[damage+1,true,0]);
  assert.deepEqual(run(23,{hints:false}),[damage+1,false,0]);
  assert.deepEqual(run(23,{twins:true}),[run(22,{twins:true})[0]+1,true,0]);
  for(const option of [{range:2.2},{type:'elite'},{manual:false}])
    assert.equal(run(23,option)[0],run(22,option)[0]);
});
test('双穿提示按实际绘制和松手计数，双生命中、跨存档与关闭提示不重复',()=>{
  const e=client();
  e.sampleFlightWindows();e.drawCombatCoaching();e.drawCombatCoaching();e.recall();
  e.a.y=6;e.hitReturningEnemies(8,3);
  e.a=e.unpackArrow(JSON.parse(JSON.stringify(e.packArrow())),e.es);
  e.a.y=9;e.hitReturningEnemies(8,6);
  assert.deepEqual({...e.m.recallWindows.cue},{shown:1,released:1,hit:1});
  assert.deepEqual(structuredClone(e.measureTrialCombat()),{active:1,effective:1,damage:4,kills:2,sweeps:1,finals:{}});
  const other=client({hints:false,twins:true});
  for(const enemy of other.es)enemy.hp=12;
  other.sampleFlightWindows();other.drawCombatCoaching();other.recall();other.sweep(other.a);other.sweep(other.twinArrow);
  assert.equal(other.m.recallWindows.offered.multi,1);
  assert.equal(other.m.recallWindows.cue.shown,0);
  assert.deepEqual([other.m.effectiveRecalls,other.m.active,other.m.returnActive],[1,1,4]);
  const auto=client();auto.drawCombatCoaching();auto.recall(false);auto.sweep(auto.a);
  assert.deepEqual([auto.m.effectiveRecalls,auto.m.recallWindows.cue.released],[0,0]);
  const miss=client();miss.recall();miss.es=[];miss.sweep(miss.a);
  assert.deepEqual([miss.m.active,miss.m.effectiveRecalls],[1,0]);
  const late=client();late.drawCombatCoaching();late.es[0].x=13;late.drawCombatCoaching();late.recall();
  assert.equal(late.m.recallWindows.cue.released,0);
  assert.equal(client({type:'boss'}).m.recallWindows.cue,undefined);
  assert.equal(client({build:'2026-12-13.6'}).measureTrialCombat(),undefined);
});

test('改装首触发时间按战斗时钟记录，追加触发不覆盖，贡献只在结算后写入',()=>{
  const e=client();
  e.bossRulesVersion=12;e.rewardHistory.refit='trace';e.t=1.234;
  assert.equal(e.triggerRefit('trace',e.p),true);
  e.t=3.4;assert.equal(e.triggerRefit('trace',e.p),false);
  e.m.advancedUses=1;e.m.refitBlocks=1;e.m.refitDamage=2.75;
  e.storeTrialRun();
  assert.equal(e.randomTrialSample().runs[0].doors[0].battle,null);
  e.recordTrialBattle(true,null);e.storeTrialRun(true);
  const b=parseSample(structuredClone(e.randomTrialSample()))[0].runs[0].doors[0].battle;
  assert.equal(b.refitUses,2);
  assert.deepEqual(b.refitStats,{first:1.23,blocks:1,damage:2.75,marks:0});
});

test('规则 13 按不同模块计成长，保留多次消弹，拒绝伪造的进度与触发次数',()=>{
  const e=client();
  e.bossRulesVersion=13;e.rewardHistory.refit='trace';e.t=1;
  e.owned=[14,14,15];e.moduleCatalog[14]={id:14,roots:[],name:'快回声'};
  e.moduleCatalog[15]={id:15,roots:[],name:'返刃'};
  e.m.refitUsed=true;e.m.refitAt=.5;e.m.refitPulses=3;e.m.refitBlocks=3;
  e.recordTrialBattle(true,null);e.storeTrialRun(true);
  const sample=structuredClone(e.randomTrialSample());
  const battle=parseSample(sample)[0].runs[0].doors[0].battle;
  assert.equal(battle.refitUses,3);
  assert.deepEqual(battle.refitStats,{first:.5,blocks:3,damage:0,marks:0,rank:2});
  const counter=structuredClone(sample);counter.runs[0].refit='打断反击';
  counter.runs[0].doors[0].battle.refitStats.blocks=6;
  assert.equal(parseSample(counter)[0].runs[0].doors[0].battle.refitStats.blocks,6);
  for(const patch of [{rank:4},{blocks:4},{marks:-1}]){
    const bad=structuredClone(sample);
    Object.assign(bad.runs[0].doors[0].battle.refitStats,patch);
    assert.throws(()=>parseSample(bad),/格式/);
  }
});

test('新开局导出纯加伤，旧规则与原版本重开保留未知',()=>{
  for(const [build,rules,tracked] of [['2026-12-16.4',18,false],['2026-12-16.5',17,false],['2026-12-16.5',18,true]]){
    const e=client({build});
    e.bossRulesVersion=rules;e.rewardHistory.refit='relay';
    e.startEncounter(0,{type:'battle'});e.t=4;
    assert.equal(!!e.m.refitBonus,tracked);
    if(tracked)Object.assign(e.m.refitBonus,{hits:1,damage:2,first:3});
    e.m.impact.total=4;
    e.recordTrialBattle(true,null);e.storeTrialRun(true);
    const group=parseSample(structuredClone(e.randomTrialSample())).find(g=>g.build===build);
    const stats=group.runs[0].doors[0].battle.refitStats;
    assert.deepEqual(stats.bonus,tracked?{hits:1,damage:2,first:3}:undefined);
    assert.equal(stats.impact.total,4);assert.equal(stats.impact.effective,0);
  }
});

test('旧版收集器只探测不上传，结算保留本机下载',async()=>{
  const e=client({url:'/api/playtest'}),requests=[];
  e.fetch=async(url,options)=>{
    requests.push(options.method);
    return new Response(null,{status:204,headers:{'X-Playtest-Collector':'1','X-Playtest-Schema':'2026-12-15.3'}});
  };
  await e.connectTrialCollector();
  assert.equal(e.trialUploadActive(),false);
  assert.match(e.trialUploadStatus(),/版本较旧/);
  e.storeTrialRun(false);await e.flushTrialUpload();
  assert.deepEqual(requests,['HEAD']);
  assert.equal(vm.runInContext('downloads.length',e),1);
});

test('客户端经本机 HTTP 发现收集器、提交快照、断网补交结算并关闭提交',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-client-')),server=createCollector({dir});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();server.closeAllConnections();fs.rmSync(dir,{recursive:true,force:true});});
  const e=client({rules:22,url:'http://127.0.0.1:'+server.address().port+'/api/playtest'});
  const saved=()=>JSON.parse(fs.readFileSync(path.join(dir,'12-34-56-78.json'),'utf8'));
  await e.connectTrialCollector();
  e.drawCombatCoaching();e.recall();e.sweep(e.a);e.storeTrialRun();
  await e.flushTrialUpload();
  assert.equal(saved().runs[0].doors[0].battle,null);
  assert.equal(saved().runs[0].activity.stage,'battle');
  e.m.tactics.blocked[0]=2;e.m.tactics.continued[0]=1;
  e.m.finals={trace:{damage:4,echo:{x:1,y:1,at:2}}};
  e.recordTrialStyle('trace');e.recordTrialStyle('trace');
  e.recordTrialBattle(true,null);e.storeTrialRun(true);
  assert.equal(vm.runInContext('downloads.length',e),0);
  e.fetch=async()=>{throw Error('offline');};
  await e.flushTrialUpload(true);
  assert.match(e.trialUploadStatus(),/将重试/);
  e.fetch=fetch;e.events.online();await e.flushTrialUpload();
  const data=saved(),door=parseSample(data)[0].runs[0].doors[0];
  assert.equal(data.runs[0].activity.state,'settled');
  assert.deepEqual(door.battle.tactics.blocked,[2,0,0,0]);
  assert.deepEqual(door.battle.tactics.continued,[1,0]);
  assert.deepEqual(door.combat.finals,{trace:4});assert.deepEqual(door.formed,['trace']);
  assert.equal(door.recallWindows.cue.hit,1);assert.equal(door.combat.effective,1);
  assert.match(e.trialUploadStatus(),/最近成功提交/);
  const option=e.document.getElementById('option-trial-upload');option.checked=false;option.onchange();
  e.queueTrialUpload(true);await e.flushTrialUpload();
  assert.equal(e.trialUploadActive(),false);assert.deepEqual(saved(),data);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {parseSample}=require('../tools/summarize-playtests.cjs');

function sampleReport(t,samples){
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-metrics-'));
  const files=samples.map((data,i)=>{
    const file=path.join(folder,i+'.json');fs.writeFileSync(file,JSON.stringify(data));return file;
  });
  t.after(()=>{files.forEach(f=>fs.unlinkSync(f));fs.rmdirSync(folder);});
  return (...args)=>execFileSync(process.execPath,[path.join(__dirname,'../tools/summarize-playtests.cjs'),folder,...args],{encoding:'utf8',stdio:'pipe'});
}
const instant=Date.parse('2020-12-10T23:59:50+08:00');
const example={format:'whistle-arrow-random-v2',playerId:'A',build:'2026-12-12.4',exportedAt:instant,
  exportDay:'2020-12-10',visits:[{build:'2026-12-11.5',day:'2020-12-10'}],training:[],doorAnswers:[],
  runs:[{id:'a',build:'2026-12-11.5',bossRulesVersion:4,startedAt:instant-1000,endedAt:instant,won:false,
    recalls:{active:1,passive:1,system:0}}]};

test('遗物按通关航次统计，拒绝重复、越界和虚报复活',t=>{
  const run={...example.runs[0],won:true,completed:true,launchedAt:instant-900,bossRulesVersion:28,
    finalBuild:['跃频','穿甲尖','穿甲尖'],relics:{equipped:['不灭余响','黑市会员卡'],found:2,spent:true,uses:[{name:'不灭余响',count:1}]}};
  const data={...example,build:run.build,runs:[run]};
  assert.match(sampleReport(t,[data])(),/模块总等级 3 · 模块种类 2 · 遗物装配 2 · 累计获取 2/);
  for(const diff of [{equipped:['不灭余响','不灭余响']},{equipped:['不灭余响','未知遗物']},{spent:false},{found:0},
    {found:6,equipped:['不灭余响','黑市会员卡','应急推进器','启动电容']},{uses:[null]},
    {uses:[...run.relics.uses,{name:'未知',count:1}]},{equipped:['a','b','c','d','e','f'],found:6}]){
    assert.throws(()=>parseSample({...data,runs:[{...run,relics:{...run.relics,...diff}}]}),/格式/);
  }
});

test('遗物决策按到店、查看、可选和决定分层，拒绝伪造来源、价格和换装',t=>{
  const build='2026-12-23.4',slots=['黑市会员卡','记忆晶体','监听装置','回收装置','裂刃残片'];
  const shelf={source:'商店',offered:['备用零件'],available:['备用零件'],slots,seen:true,choice:'备用零件',replaced:'记忆晶体'};
  const order={source:'商店',kind:'购买遗物',amount:6,balance:12};
  const door={sector:'船坞',layer:2,hp:4,options:[{kind:'商店',threat:null},{kind:'修理',threat:null}],chosen:0,
    forecast:'compass',detail:'route',purchases:[order],relicOffer:shelf,battle:null,after:null};
  const run={...example.runs[0],build,bossRulesVersion:28,launchedAt:instant-500,doorsPartial:false,relicTracked:true};
  const sample=(doors,change={})=>({...example,build,runs:[{...run,doors,...change}]});
  const boss={...door,options:[{kind:'首领',threat:null}],forecast:undefined,detail:undefined,purchases:[],
    relicOffer:{...shelf,source:'首领',offered:['蜂群核心','断链破解器'],available:['蜂群核心','断链破解器'],choice:'蜂群核心'}};
  const skip=(seen,available,choice)=>({...door,forecast:'module',purchases:[],relicOffer:{...shelf,seen,available,choice,replaced:null}});
  const data=sample([door,boss,skip(false,shelf.available,'放弃'),skip(true,[],'放弃'),skip(true,shelf.available,null)]);
  const report=sampleReport(t,[data,data])();
  assert.match(report,/星图罗盘 1 次 · 旧版未区分 3 次/);
  assert.match(report,/遗物选择 · 商店 · 提供 4 次 · 已查看 3 次 · 可选 2 次 · 待选 1 次 · 放弃 0 次 · 领取 1\/1.*满槽替换 1\/1/);
  assert.match(report,/遗物选择 · 首领 .*专属选择 1\/1/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/<p>遗物选择 · 商店/);
  const parse=(change,meta)=>parseSample(sample([{...door,...change}],meta));
  parse({relicOffer:undefined},{relicTracked:undefined});
  assert.throws(()=>parse({relicOffer:undefined}),/格式/);
  const single={...boss,relicOffer:{...boss.relicOffer,slots:[],replaced:null}};
  const kit={equipped:['蜂群核心'],found:1,spent:false,uses:[]};
  parseSample(sample([single],{relics:kit}));
  assert.throws(()=>parseSample(sample([single],{relics:{...kit,equipped:['星图罗盘']}})),/格式/);
  parse({relicOffer:undefined,forecast:'module',purchases:[]},{bossRulesVersion:27,relicTracked:undefined});
  const med={source:'商店',kind:'修理包',amount:3,balance:13};
  parse({purchases:[med,{...order,amount:7}]});
  for(const diff of [{purchases:[order,order]},{purchases:[]},{purchases:[med,order]},
    ...[{amount:1},{amount:7},{source:'舱室奖励'},{source:'隐藏商人'},{module:'返刃'}].map(v=>({purchases:[{...order,...v}]})),
    ...[{offered:['未知']},{seen:false},{choice:'星图罗盘'},{replaced:null},{available:[]},{slots:[]}].map(v=>({relicOffer:{...shelf,...v}}))]){
    assert.throws(()=>parse(diff),/格式/);
  }
  assert.throws(()=>parse({relicOffer:undefined,purchases:[{...order,source:'舱室奖励',amount:1}]}),/格式/);
  assert.throws(()=>parse({relicOffer:undefined,purchases:[order,order]}),/格式/);
  assert.throws(()=>parse({relicOffer:undefined,forecast:'module'},{bossRulesVersion:27,relicTracked:undefined}),/格式/);
  assert.throws(()=>parse({relicOffer:undefined,purchases:[]},{bossRulesVersion:27,relicTracked:undefined}),/格式/);
  for(const [kind,room,source,amount] of [['事件','隐藏商人','隐藏商人',10],['杂波','隐藏航线','隐藏商人',10],['跃迁','终局整备','整备',12]]){
    const offered=source==='整备'?['引力核心']:['引力核心','时间沙漏'];
    const change={sector:'内核',room,options:[{kind,threat:null}],forecast:undefined,detail:undefined,
      purchases:[{...order,source,amount}],relicOffer:{...shelf,choice:'引力核心',offered,available:offered,source:source==='整备'?room:source}};
    parse(change);
    assert.throws(()=>parse({...change,purchases:[{...order,source,amount:source==='整备'?10:12}]}),/格式/);
  }
});

test('外环免费改装按航次去重，分开记录提前购买、跳过再买、未选择和不完整观察',t=>{
  const build='2026-12-15.1',name='标记连爆';
  const base={sector:'外环',layer:6,hp:4,chosen:0,purchases:[],after:null};
  const boss={...base,options:[{kind:'首领',threat:null}],battle:{won:true,hurt:0,seconds:40,reward:''}};
  const panel=choice=>({...boss,freeRefit:{offered:[name,'连贯接箭'],choice}});
  const shop={...base,options:[{kind:'商店',threat:null}],battle:null,
    purchases:[{source:'商店',kind:'改装·连跳分裂',amount:4,balance:2}]};
  const fight=first=>({...base,sector:'船坞',options:[{kind:'战斗',threat:null}],battle:{
    won:true,hurt:0,seconds:8.5,reward:'',refitUses:first===null?0:2,
    refitStats:{first,damage:first===null?0:3,blocks:0,marks:first===null?0:1}}});
  const run=(id,doors,refit)=>({...example.runs[0],id,build,bossRulesVersion:12,doors,refit,doorsPartial:false,
    launchedAt:instant-500,endedAt:null,won:null});
  const data={...example,build,visits:[{build,day:example.exportDay}],runs:[
    run('free',[panel(name),fight(null),fight(2.25)],name),run('incomplete',[panel(name),fight(null)],name),
    run('early',[shop,boss],'连跳分裂'),run('later',[panel('跳过'),shop],'连跳分裂'),
    run('pending',[panel(null)]),run('animation',[boss]),run('unused',[panel(name),fight(null),fight(null)],name)
  ]};
  const report=sampleReport(t,[data,data])();
  for(const text of ['免费改装展示 5/6','提前购买 1 趟','免费改装领取 3/5','跳过 1 趟 · 未选择 1 趟',
    '免费改装首战触发 0/3','免费改装前两战触发 1/2','战斗用时中位 10.75 秒','标记连爆 · 展示后被选 3/5',
    '标记连爆 购入 0 趟 · 已结算 5 战 · 触发 2 次 · 免费 3 趟','直伤 3 · 消弹 0 · 传印 1','连跳分裂 购入 2 趟'])
    assert.ok(report.includes(text),text+'\n'+report);
  const html=require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]);
  assert.match(html,/<span>免费改装领取<\/span><b>60.0%/);
  assert.match(html,/航程改装明细/);
  const reject=(doors,refit=name)=>assert.throws(()=>parseSample({...data,runs:[run('bad',doors,refit)]}),/格式/);
  reject([panel('回程留痕')]);reject([panel(name),panel(name)]);reject([shop,panel(name)]);
  reject([panel(name)],'连贯接箭');reject([panel(name),fight(9)]);
  reject([{...boss,freeRefit:{offered:[name,name],choice:name}}]);
  for(const patch of [{damage:-1},{marks:3},{blocks:2},{first:null},{first:-1}]){
    const f=fight(1);Object.assign(f.battle.refitStats,patch);reject([panel(name),f]);
  }
  const core=(id,rank,partial=false)=>{
    const d={...fight(1.25),sector:'内核'};
    d.battle.refitStats.rank=rank;
    const last=structuredClone(d);last.battle.refitStats.rank=3;
    return {...run(id,[panel(name),d,last],name),bossRulesVersion:13,build:'2026-12-15.2',doorsPartial:partial};
  };
  const current={...data,build:'2026-12-15.2',runs:[core('a',1),core('b',2),core('c',3),core('d',3,true)]};
  const output=sampleReport(t,[current])();
  assert.match(output,/内核首战已强化 2\/3/);assert.match(output,/内核首战已觉醒 1\/3/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build:current.build,report:output}]),/内核首战已觉醒/);
});

test('改装实际收益、商店转化与成长时点分开统计，排除旧战和不完整航线',t=>{
  const build='2026-12-15.3',refit='连贯接箭';
  const base={sector:'外环',layer:1,hp:4,chosen:0,purchases:[],after:null};
  const shop={...base,options:[{kind:'商店',threat:null}],battle:null,formed:['rhythm'],
    refitShelf:{opened:true,affordable:true},refitStages:['install','boost'],
    purchases:[{source:'商店',kind:'改装·'+refit,amount:4,balance:0}]};
  const blank={...base,options:[{kind:'战斗',threat:null}],refitStages:['awake'],
    combat:{active:0,effective:0,sweeps:0,kills:0,damage:0,finals:{rhythm:0}},
    battle:{won:true,seconds:6,hurt:0,reward:'',refitUses:1,refitStats:{rank:2,first:1,damage:0,blocks:0,marks:0,
      impact:{effective:0,first:null,total:10,spent:0}}}};
  const hit={...blank,refitStages:undefined,combat:{...blank.combat,finals:{rhythm:3}},
    battle:{...blank.battle,refitUses:2,finalHits:{rhythm:3},refitStats:{rank:3,first:1,damage:2,blocks:0,marks:0,
      impact:{effective:1,first:2,total:15,spent:2}}}};
  const run={...example.runs[0],build,bossRulesVersion:13,refit,launchedAt:instant-500,doorsPartial:false,doors:[shop,blank,hit]};
  const old={...blank,refitStages:undefined,battle:{...blank.battle,refitStats:{...blank.battle.refitStats,impact:undefined}}};
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:[run,
    {...run,id:'b',doorsPartial:true,doors:[old]},{...run,id:'c',doors:[old]}]};
  const result=sampleReport(t,[sample,sample])();
  for(const label of ['商店改装打开 1/1','商店打开后购买 1/1','改装有效触发 1/3','安装首战产生收益 0/1',
    '安装后战斗用时中位 8 秒','首次有效终极战斗用时中位 9 秒','首次觉醒 · 1 趟 · 中位舱位 2',
    '航程中曾强化 1/1','航程中曾觉醒 1/1','改装直伤 2 / 25（8.0%）','满拍强化命中 2/6'])
    assert.ok(result.includes(label),label+'\n'+result);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report:result}]),/安装首战产生收益/);
  for(const mutate of [d=>d.battle.refitStats.impact.effective=3,d=>d.battle.refitStats.impact.total=1,
    d=>d.battle.refitStats.impact.spent=3,d=>d.battle.finalHits.rhythm=7,d=>d.refitStages=['awake']]){
    const copy=structuredClone(sample);mutate(copy.runs[0].doors[2]);
    assert.throws(()=>parseSample(copy),/格式/);
  }
});

test('首战按来源取同一分母，分离纯加伤、空触发、旧明细与未结算，不用后战填补',t=>{
  const build='2026-12-16.5',refit='连跳分裂';
  const door=kind=>({sector:'外环',layer:3,hp:4,chosen:0,options:[{kind,threat:null}],purchases:[],battle:null,after:null});
  const battle={won:true,seconds:8,hurt:0,reward:''};
  const gift={...door('首领'),battle,freeRefit:{offered:[refit],choice:refit},refitStages:['install']};
  const shop={...door('商店'),refitStages:['install'],purchases:[{source:'商店',kind:'改装·'+refit,amount:4,balance:1}]};
  const skip={...gift,freeRefit:{offered:[refit],choice:'跳过'},refitStages:undefined};
  const fight=(hits,damage,uses=0)=>({...door('战斗'),battle:{...battle,refitUses:uses,
    refitStats:{rank:1,first:uses?1:null,damage:0,blocks:0,marks:0,
      bonus:{hits,damage,first:damage?3:null},impact:{total:5,effective:0,first:null,spent:0}}}});
  const idle=fight(0,0),empty=fight(0,0,1),hit=fight(1,.5),old=fight(0,0);
  delete old.battle.refitStats.bonus;
  const run=(id,doors)=>({...example.runs[0],id,build,refit,bossRulesVersion:18,doors,doorsPartial:false,launchedAt:instant-500});
  const rows=[run('idle',[gift,idle,hit]),run('empty',[gift,empty]),run('hit',[gift,hit]),
    run('old',[gift,old,hit]),run('early',[shop,hit]),run('later',[skip,shop,fight(1,0)]),
    run('open',[shop,door('战斗')]),run('unknown',[old]),{...run('partial',[shop,idle]),doorsPartial:true}];
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:rows};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/首战对照 · 连跳分裂 · 免费 · 完整 3 趟 · 未触发 1 · 触发未计收益 1 · 已计收益 1\/3.*明细不足 1/);
  assert.match(report,/首战对照 · 连跳分裂 · 付费 · 完整 2 趟 · 未触发 0 · 触发未计收益 1 · 已计收益 1\/2.*首战未结算 1 · 明细不足 1/);
  assert.match(report,/首战对照 · 连跳分裂 · 来源未明 · 完整 0 趟.*明细不足 1/);
  assert.match(report,/改装加伤 · 连跳分裂 · 有明细 8 战 · 未知 2 战 · 加伤命中 5 次 · 额外扣血 2 \/ 40/);
  assert.match(report,/旧版首战 · 连跳分裂 · 免费 · 加伤未知，仅看独立触发 1 趟 · 未触发 1/);
  assert.match(report,/首次额外扣血中位 3 秒（4 战）/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/<h3>安装后首战对照<\/h3>/);
  for(const patch of [{hits:-1},{hits:0},{hits:1.5},{damage:6},{damage:-1},{first:null},{first:9}]){
    const bad=structuredClone(hit);Object.assign(bad.battle.refitStats.bonus,patch);
    assert.throws(()=>parseSample({...sample,runs:[run('bad',[gift,bad])]}),/格式/);
  }
  const overlap=structuredClone(hit);
  Object.assign(overlap.battle,{refitUses:1});
  Object.assign(overlap.battle.refitStats,{first:1,damage:5,impact:{effective:1,total:5,first:1,spent:0}});
  assert.throws(()=>parseSample({...sample,runs:[run('overlap',[gift,overlap])]}),/格式/);
});

test('内核按战斗统计出招与侧翼，不把无明细的旧舱计为无出招',t=>{
  const build='2026-12-17.3';
  const core={plan:'追猎',affix:'静默',extra:'召集',casts:3,fired:2,cuts:1,sideFired:1,
    first:2,links:0,broken:0,specials:1};
  const door={sector:'内核',layer:1,hp:6,chosen:1,options:[{kind:'战斗',threat:null},{kind:'精英',overload:true,threat:null}],
    after:null,battle:{won:true,hurt:0,seconds:6,reward:'',core}};
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:[
    {...example.runs[0],build,bossRulesVersion:21,launchedAt:instant-500,doorsPartial:false,doors:[door,
      {...door,chosen:0,battle:{...door.battle,core:undefined}}]}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/内核超载精英 · 有选择时进入 1\/2/);
  assert.match(report,/内核 · 超载精英 · 追猎 · 1 战.*援军出招 1\/1.*蓄力 3 次 · 出招 2 次 · 特殊出招 1 次 · 打断 1 次.*首次出招平均 2.00 秒/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/内核交锋与超载精英/);
  for(const patch of [{cuts:2},{sideFired:3},{first:7},{extra:'静默'},{first:null},{broken:1},{specials:3}]){
    const bad=structuredClone(sample);
    Object.assign(bad.runs[0].doors[0].battle.core,patch);
    assert.throws(()=>parseSample(bad),/格式/);
  }
});

test('规则 22 按玩家与首领区分首遇、再战和未选分岔，实际行动只累计一次',t=>{
  const build='2026-12-21.1';
  const {newTactics}=require('../tools/playtest-counts.js');
  const boss={sector:'终局',layer:1,hp:4,chosen:0,options:[{kind:'首领',threat:null}],room:'终曲指挥机',after:null,
    battle:{won:true,hurt:0,seconds:56,reward:'',bossMechanic:{name:'终曲指挥机',action:'回送',count:5},
      tactics:{...newTactics(),answers:5,windows:7,attacks:2,breach:35.25,closed:54.75}}};
  const elite={sector:'内核',layer:3,hp:5,chosen:1,options:[{kind:'战斗',threat:null},{kind:'精英',threat:null,affix:'静默',overload:true}],
    wait:3.5,forecast:'spent',detail:'band',after:null,battle:{won:true,hurt:1,seconds:20,reward:'',
      core:{plan:'常规',affix:'静默',extra:'召集',casts:3,fired:2,cuts:1,first:2,links:0,broken:0,specials:0,sideFired:1},
      tactics:{...newTactics(),calls:2,blocked:[3,2,1,0],continued:[2,1]}}};
  const base={...example.runs[0],build,bossRulesVersion:22,launchedAt:instant-500,doorsPartial:false,
    activity:{stage:'settled',state:'settled',leaves:0,resumes:0},won:true};
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:[
    {...base,id:'a',doors:[elite,boss]},{...base,id:'b',doors:[boss]},
    {...base,id:'c',won:null,endedAt:null,activity:{stage:'door',state:'saved',leaves:1,resumes:2},
      doors:[{...elite,chosen:null,battle:null,forecast:'merge',detail:undefined,wait:4.5}]}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/抵达人数 · 内核 1\/1.*终局 1\/1/);
  assert.match(report,/航次去向 · 3 趟 · 已结算 2 · 保存返回 1.*读档 2 次/);
  assert.match(report,/探路 · 航标消耗 1 次.*汇合 1 处.*0\/1\/0.*未选 1 处.*4.5 秒/);
  assert.match(report,/断链 · 3 战.*3\/2\/1\/0.*2\/1/);
  assert.match(report,/超载协同 · 召集＋断链 · 1 战.*召集 2 批/);
  for(const group of ['首遇','再战'])assert.match(report,new RegExp('终曲指挥机 · '+group+' · 胜场 1/1.*35.25 / 54.75.*有效回送 5 次'));
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/航次进度与战斗反制/);
  for(const patch of [r=>r.activity.resumes=-1,r=>r.activity.state='active',r=>r.doors[0].wait=-1,
    r=>r.doors[0].forecast='other',r=>r.doors[0].battle.tactics.blocked=[1,2],
    r=>r.doors[1].battle.tactics.answers=6,r=>r.doors[1].battle.tactics.windows=4,r=>r.bossRulesVersion=21]){
    const bad=structuredClone(sample);patch(bad.runs[0]);assert.throws(()=>parseSample(bad),/格式/);
  }
});

test('新明细按同一批已结算样本计收益、整备和双发直接伤害，旧记录保持未知',t=>{
  const build='2026-12-21.3';
  const core={plan:'双发齐射',affix:null,extra:null,casts:1,fired:1,cuts:0,first:2,
    links:1,broken:0,specials:1,sideFired:0};
  const fight={sector:'内核',layer:2,hp:2,chosen:0,options:[{kind:'战斗',threat:null}],after:null,
    battle:{won:false,hurt:2,seconds:3,reward:'',core:{...core,salvo:{hits:1,damage:1,fatal:true}}},
    combat:{active:3,effective:3,damage:8,kills:1,sweeps:1,closeReturns:2,closeBonus:{hits:1,damage:0.6,kills:1},finals:{}}};
  const old={...fight,battle:{...fight.battle,won:true,hurt:1,core},combat:{...fight.combat,closeBonus:undefined}};
  const broken={...old,combat:undefined,battle:{...old.battle,hurt:0,core:{...core,broken:1,specials:0}}};
  const halted={...broken,battle:{...broken.battle,won:false,hurt:1,
    core:{...core,fired:0,first:null,specials:0}}};
  const prep={sector:'内核',layer:6,hp:4,chosen:0,options:[{kind:'整备',threat:null}],battle:null,
    prepOffer:{balance:16,missing:2},after:{hp:6,crystals:-16,echoes:5,gained:[]},purchases:[
      {kind:'精炼',source:'整备',amount:12,balance:4},{kind:'修理包',source:'整备',amount:4,balance:0}]};
  const empty={...prep,purchases:[],after:{...prep.after,crystals:0}};
  const warp={...prep,room:'终局整备',options:[{kind:'跃迁',threat:null}],prepOffer:{balance:10,missing:0},
    purchases:[{kind:'兑换残响',source:'整备',amount:10,balance:0}],after:{...prep.after,crystals:-10,echoes:20}};
  const run={...example.runs[0],build,bossRulesVersion:23,launchedAt:instant-500,doorsPartial:false};
  const sample={...example,build,runs:[{...run,doors:[fight,old,broken,halted,prep,warp,
    {...empty,prepOffer:{balance:8,missing:0}},{...empty,prepOffer:{balance:3,missing:1}},
    {...empty,prepOffer:undefined},{...empty,after:null}]},
    {...run,id:'b',endedAt:null,won:null,doors:[{...fight,options:[{kind:'杂波',threat:null}],battle:null,pendingSalvo:true}]}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/近身收箭 · 2 场普通战.*4\/6/);
  assert.match(report,/近身收益 · 明细 1 战 · 缺明细 1 战.*1\/2.*实际多扣血 0.6.*当次击破 1/);
  assert.match(report,/内核修理包 · 到达 5 .*账本完整 4.*缺首次展示 1.*满血 1.*余额不足 1.*首次可买 1\/1.*精炼后余额中位 4.*仍可买 1\/1/);
  assert.match(report,/终局兑换残响 · 到达 1 .*首次可买 1\/1/);
  assert.match(report,/双发齐射 · 已齐射 · 整场受击 2\/2.*战败 1\/2.*缺弹丸明细 1 战.*直接扣血战 1\/1.*实扣 1 · 致命 1/);
  assert.match(report,/双发齐射 · 提前解除 · 整场受击 0\/1/);
  assert.match(report,/双发齐射 · 未解除且未开火 .*战败 1\/1/);
  assert.match(report,/双发齐射 · 未结算记录 1 战/);
  const page=require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]);
  for(const label of ['近身收益','整备明细','直接扣血战'])assert.ok(page.includes(label));
  for(const corrupt of [
    d=>d[0].combat.closeBonus.hits=3,d=>d[0].combat.closeBonus.damage=2,d=>d[0].combat.closeBonus.kills=2,
    d=>d[0].combat.closeReturns=undefined,d=>d[0].battle.core.salvo.hits=3,d=>d[0].battle.core.salvo.damage=3,
    d=>d[0].battle.won=true,d=>d[0].pendingSalvo=true,d=>d[4].prepOffer.missing=0,
    d=>d[4].purchases[0].balance=5,d=>d[4].purchases[1].amount=3,d=>d[5].prepOffer.balance=9
  ]){
    const bad=structuredClone(sample);corrupt(bad.runs[0].doors);assert.throws(()=>parseSample(bad),/格式/);
  }
});
test('指挥机按进场频段及有效回送分组，星仪与吊机首遇、再战分开看未反制速杀',t=>{
  const build='2026-12-21.3';
  const {newTactics}=require('../tools/playtest-counts.js');
  const door=(name,count,seconds,bossBuild=[],won=true)=>({
    sector:'终局',layer:1,hp:3,chosen:0,options:[{kind:'首领',threat:null}],room:name,bossBuild,after:null,
    battle:{won,hurt:1,seconds,reward:'',bossMechanic:{name,action:'主反制',count},
      tactics:{...newTactics(),answers:name==='终曲指挥机'?count:0,windows:6}}});
  const run={...example.runs[0],build,bossRulesVersion:23,launchedAt:instant-500,doorsPartial:false};
  const sample={...example,build,runs:[{...run,doors:[door('引潮星仪',0,9.99),door('落锤吊机',0,10),
    door('终曲指挥机',4,60,['截频','标频','返刃'])]},
    {...run,id:'b',doors:[door('引潮星仪',1,8),door('落锤吊机',0,5,[],false),door('终曲指挥机',5,59.99,['标频','跃频'])]}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/终曲指挥机 · 首遇 · 标频＋截频 · 有效回送 1–4 次.*至少 60 秒 1\/1/);
  assert.match(report,/终曲指挥机 · 再战 · 跃频＋标频 · 有效回送 至少 5 次.*至少 60 秒 0\/1/);
  assert.match(report,/引潮星仪 · 首遇 · 未反制 .*低于 10 秒 1\/1/);
  assert.match(report,/引潮星仪 · 再战 · 已反制 .*低于 10 秒 1\/1/);
  assert.match(report,/落锤吊机 · 首遇 · 未反制 .*低于 10 秒 0\/1/);
  assert.match(report,/落锤吊机 · 再战 · 未反制 .*胜场 0\/1.*低于 10 秒 0\/0/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/首领反制 · 引潮星仪/);
});
test('中继站航标与融合、精炼、修理逐笔核算，航标不能跨区或重复购买',()=>{
  const build='2026-12-22.2';
  const prep={sector:'中继站',layer:6,hp:3,chosen:0,options:[{kind:'整备',threat:null}],battle:null,after:null,
    prepOffer:{balance:26,missing:1},purchases:[]};
  const run={...example.runs[0],build,bossRulesVersion:25,doorsPartial:false,doors:[prep]};
  const sample={...example,build,runs:[run]};
  const items=[['预购航标',4],['精炼',12],['模块融合',6],['修理包',4]];
  for(let i=0;i<items.length;i++){
    let balance=26;
    prep.purchases=items.map(([kind,amount])=>({kind,source:'整备',amount,balance:balance-=amount}));
    assert.doesNotThrow(()=>parseSample(sample));
    items.push(items.shift());
  }
  const order=prep.purchases.find(p=>p.kind==='预购航标');
  prep.prepOffer.balance=8;
  prep.purchases=[{...order,balance:4}];
  for(const change of [
    d=>d.sector='内核',d=>d.sector='终局',d=>d.options[0].kind='战斗',d=>d.purchases[0].amount=3,
    d=>d.purchases[0].balance=5,d=>d.purchases[0].module='截频',d=>d.purchases[0].source='商店',
    d=>d.purchases.push({...order,balance:0}),d=>{delete d.prepOffer;d.sector='内核';}
  ]){
    const bad=structuredClone(sample);change(bad.runs[0].doors[0]);assert.throws(()=>parseSample(bad),/格式/);
  }
  run.bossRulesVersion=24;
  assert.throws(()=>parseSample(sample),/格式/);
});
test('跃迁按开局航线计目的地，抵达时即计人，内核首战只在结算后计入改装阶段',t=>{
  const build='2026-12-22.3';
  const warp=(sector,chosen=0,battle=null)=>({sector,layer:8,hp:6,chosen,battle,after:null,entryCrystals:9,
    options:[{kind:'跃迁',threat:null}]});
  const fight=(rank,won)=>({won,hurt:won?0:1,seconds:40,reward:'',refitUses:0,refitStats:{rank,first:null,blocks:0,marks:0,damage:0}});
  const player=(playerId,doors,rules=25,lost=false)=>({...example,playerId,build,visits:[{build,day:example.exportDay}],
    runs:[{...example.runs[0],build,bossRulesVersion:rules,launchedAt:instant-500,refit:'标记连爆',doorsPartial:false,
      doors,won:lost?false:null,endedAt:lost?instant:null}]});
  const entering=player('first',[warp('船坞'),warp('中继站')]);
  const saved=sampleReport(t,[entering,entering])();
  assert.match(saved,/抵达人数 · 内核 1\/1.*终局 0\/1.*中继站 1\/1/);
  assert.doesNotMatch(saved,/内核首战已强化/);
  const pending=player('pending',[warp('船坞',null)]);
  const lost=player('lost',[warp('船坞'),warp('中继站',0,fight(3,false))],25,true);
  const first=player('win',[warp('船坞',0,fight(1,true)),warp('中继站',0,fight(2,true)),
    {...warp('内核',0,fight(3,true)),options:[{kind:'战斗',threat:null}]},warp('内核')]);
  const report=sampleReport(t,[pending,lost,first,first])();
  assert.match(report,/抵达人数 · 内核 2\/3.*终局 1\/3.*中继站 2\/3/);
  assert.match(report,/内核首战已强化 2\/2/);assert.match(report,/内核首战已觉醒 1\/2/);
  const old=sampleReport(t,[player('old',[warp('船坞',0,fight(3,false))],24,true)])();
  assert.match(old,/抵达人数 · 内核 1\/1.*终局 0\/1/);assert.match(old,/内核首战已觉醒 1\/1/);
});
test('中继站修理与航标分列，已离舱且有首次可购状态才计购买率',t=>{
  const build='2026-12-22.3';
  const prep={sector:'中继站',layer:6,hp:4,chosen:0,options:[{kind:'整备',threat:null}],battle:null,
    prepOffer:{balance:8,missing:2,beacon:true},after:{hp:6,crystals:-8,echoes:5,gained:[]},
    purchases:[{kind:'预购航标',source:'整备',amount:4,balance:4},{kind:'修理包',source:'整备',amount:4,balance:0}]};
  const runs=[prep,{...prep,after:null},{...prep,prepOffer:{balance:8,missing:2}}].map((d,i)=>({
    ...example.runs[0],id:'p'+i,build,bossRulesVersion:25,launchedAt:instant-500,doorsPartial:false,doors:[d]}));
  const sample={...example,build,runs},out=sampleReport(t,[sample,sample])();
  assert.match(out,/中继站预购航标 · 已购 2 次 · 首次可购状态缺失 1 · 实买 \/ 首次可买 1\/1/);
  assert.match(out,/中继站修理包 · 到达 3 .*账本完整 2.*首次可买 2\/2/);
  assert.doesNotMatch(out,/整备明细 · 内核修理包/);
  prep.prepOffer.beacon=false;assert.throws(()=>parseSample(sample),/格式/);
});
test('规则 25 分开统计直达、守卫和战败，拒绝越界阶段、旧规则和伪造加购',t=>{
  const build='2026-12-22.2';
  const prep={sector:'中继站',layer:7,hp:4,chosen:0,options:[{kind:'整备',threat:null}],battle:null,after:null,
    prepOffer:{balance:12,missing:2},purchases:[{kind:'模块融合',source:'整备',amount:6,balance:6},
      {kind:'修理包',source:'整备',amount:4,balance:2}]};
  const battle={won:true,hurt:0,seconds:40,reward:'',sortie:{mission:'追猎战',waves:4,blocks:5,bonus:0}};
  const door={sector:'中继站',layer:2,hp:4,chosen:0,options:[{kind:'战斗',threat:null}],battle,after:null};
  const last={...door,sector:'终局',options:[{kind:'首领',threat:null}],battle:{...battle,phase:4,
    sortie:{mission:'首领战',waves:1,blocks:0,bonus:0}}};
  const runs=[34,35,18].map((n,i)=>({...example.runs[0],id:'test-'+i,build,bossRulesVersion:25,activeSeconds:[1812,1900,905][i],
    launchedAt:instant-500+i,doorsPartial:false,completed:n>=34,won:n>=34,finalBuild:[],fusion:'熔芯',
    evolutions:['穿云回响','精准回路'],doors:[prep,...Array(n-2).fill(door),n>=34?last:door]}));
  const sample={...example,build,runs};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/航次用时 · 直达 1 趟 · 前台中位 1812 秒/);
  assert.match(report,/航次用时 · 守卫 1 趟 · 前台中位 1900 秒/);
  assert.match(report,/航次用时 · 战败 1 趟 · 前台中位 905 秒/);
  assert.match(report,/任务用时 · 直达 · 追猎战 32 战 · 中位 40 秒/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/航程时长/);
  for(const patch of [r=>r.bossRulesVersion=24,r=>r.activeSeconds=-1,r=>r.doors[0].purchases[0].amount=3,
    r=>r.doors[1].battle.sortie.waves=5,r=>r.doors[1].battle.sortie.bonus=2,r=>r.doors.at(-1).battle.phase=5,
    r=>r.evolutions.push('精准回路'),r=>r.doors.push(door,door)]){
    const bad=structuredClone(sample);patch(bad.runs[0]);assert.throws(()=>parseSample(bad),/格式/);
  }
});
test('帧外模拟分组，计时矛盾隔离，逐局求前台与战斗差值，保留其他明细',t=>{
  const build='2026-12-22.3',day=example.exportDay;
  const door={sector:'中继站',layer:2,hp:4,chosen:0,options:[{kind:'战斗',threat:null}],after:null,
    battle:{won:true,hurt:0,seconds:36.94,reward:''}};
  const run={...example.runs[0],build,bossRulesVersion:25,launchedAt:instant-500,doorsPartial:false,won:true,
    completed:true,finalBuild:[],doors:Array(34).fill(door)};
  const sample={...example,build,visits:[{build,day}],runs:[1255,10,undefined].map((activeSeconds,i)=>({...run,id:'v'+i,activeSeconds}))};
  const simulation={...sample,simulated:true,runs:[{...run,id:'v0',activeSeconds:1700}]};
  const [report,artificial]=sampleReport(t,[simulation,sample])().split('试玩版本 '+build+' · 模拟');
  assert.match(report,/航次用时 · 直达 1 趟 · 前台中位 1255 秒/);
  assert.match(report,/待核验 2 趟 · 缺有效前台用时 1 · 前台短于战斗 1/);
  assert.match(report,/战斗用时 · 直达 .*1255.96 秒 · 前台减战斗中位 0 秒/);
  assert.match(artificial,/模拟 1 趟，前台时长不参与统计/);
  assert.doesNotMatch(artificial,/前台中位/);
  assert.throws(()=>parseSample({...sample,simulated:1}),/格式/);
});
test('规则 27 区分觉醒来源、战斗内时点和各阶段进化，报告与看板同步展示',t=>{
  const {validSortieReport}=require('../tools/playtest-counts.js');
  const mastery={fits:4,steps:3,source:'task',at:21.5,triggers:2,skills:{跃迁增幅:4}};
  const sortie={mission:'精英战',waves:3,blocks:0,bonus:0,mastery};
  assert.equal(validSortieReport(sortie,0,27,92),true);
  assert.equal(validSortieReport(sortie,0,26,92),false);
  for(const change of [{source:'prep'},{steps:2},{at:93},{triggers:-1},{skills:{虚构:1}},
    {skills:{跃迁增幅:1,穿云回响:1}},{skills:{星核贯穿:0}}]){
    assert.equal(validSortieReport({...sortie,mastery:{...mastery,...change}},0,27,92),false);
  }
  const pressure=[{hp:6,contacts:0,damage:0,blocks:0,restored:0}];
  const core={...sortie,waves:1,pressure,evolutions:['跃迁增幅','跃标共振'],fusion:null};
  assert.equal(validSortieReport(core,0,27,92),true);
  for(const evolutions of [['跃标共振','跃迁增幅'],['穿云回响','跃标共振'],['跃迁增幅','星核贯穿']]){
    assert.equal(validSortieReport({...core,evolutions},0,27,92),false);
  }
  const build='2026-12-23.2';
  const door={sector:'中继站',layer:2,room:'分流变电所',hp:6,chosen:0,options:[{kind:'精英',threat:null}],after:null,
    battle:{won:true,hurt:0,seconds:92,reward:'',sortie}};
  const run={...example.runs[0],build,bossRulesVersion:27,launchedAt:instant-500,doorsPartial:false,doors:[door]};
  const report=sampleReport(t,[{...example,build,runs:[run]}])();
  assert.match(report,/觉醒记录 · 任务 1 趟/);
  assert.match(report,/中继站首领入战 · 已觉醒 0\/0/);
  const arrival=relayAwakening=>({...door,options:[{kind:'首领',threat:null}],room:'环流调度官',battle:null,relayAwakening});
  const rows=['task','prep','none',undefined].map((by,i)=>({...run,id:'a'+i,doors:[arrival(by)],endedAt:null,won:null}));
  const ongoing=sampleReport(t,[{...example,build,runs:[run,...rows]}])();
  assert.match(ongoing,/中继站首领入战 · 已觉醒 2\/3.*任务 1 趟 · 整备 1 趟 · 入战未觉醒 1 趟 · 缺记录 1 趟/);
  assert.match(ongoing,/入战未觉醒去向 .*尚未结算 1 趟/);
  assert.throws(()=>parseSample({...example,build,runs:[{...run,doors:[arrival('late')]}]}),/格式/);
  assert.match(report,/精英胜场超 90 秒 1\/1/);
  assert.match(report,/分区战斗 · 中继站精英战胜场 1 · 中位 92 秒 · P90 92 秒.*超 90 秒 1\/1/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/<p>进化触发 · 跃迁增幅 4 次<\/p>/);
});
test('逐舱结算接受留敌过关和旧记录，拒绝与任务或胜负不符的结果',()=>{
  const build='2026-12-24.2';
  const sortie={mission:'追猎战',waves:4,blocks:0,bonus:0};
  const battle={won:true,hurt:0,seconds:35,reward:'',sortie};
  const door={sector:'中继站',layer:2,room:'分流变电所',hp:6,chosen:0,options:[{kind:'战斗',threat:null}],after:null,battle};
  const run={...example.runs[0],build,bossRulesVersion:29,launchedAt:instant-500,doorsPartial:false,doors:[door]};
  const load=()=>parseSample({...example,build,runs:[run]});
  assert.doesNotThrow(load);
  const good={mission:'追猎战',reason:'目标击破',remaining:3};
  battle.outcome=good;
  assert.doesNotThrow(load);
  for(const change of [{reason:'生存成功'},{reason:'敌军全灭'},{mission:'突破战'},{remaining:-1},{remaining:.5},{reason:'战败'}]){
    battle.outcome={...good,...change};
    assert.throws(load,/格式/);
  }
  battle.won=false;
  assert.doesNotThrow(load);
  battle.outcome=good;
  assert.throws(load,/格式/);
});
test('规则 29 汇总进化实伤和零触发，不把旧记录或护盾吸收当成伤害',t=>{
  const build='2026-12-24.1';
  const mastery={fits:4,steps:0,source:null,triggers:0,skills:{穿云回响:2},skillDamage:{穿云回响:3.25}};
  const sortie={mission:'精英战',waves:3,blocks:0,bonus:0,mastery};
  const door={sector:'中继站',layer:2,room:'分流变电所',hp:6,chosen:0,options:[{kind:'精英',threat:null}],after:null,
    battle:{won:true,hurt:0,seconds:92,reward:'',sortie}};
  const evolutionStats={穿云回响:{triggers:2,damage:3.25},回航加速:{triggers:0,damage:0}};
  const run={...example.runs[0],build,bossRulesVersion:29,launchedAt:instant-500,doorsPartial:false,doors:[door],
    evolutions:Object.keys(evolutionStats),evolutionStats};
  const data={...example,build,runs:[run]};
  const report=sampleReport(t,[data])();
  assert.match(report,/进化贡献 · 穿云回响 · 选取 1 趟 · 触发 2 次 · 实际伤害 3.25/);
  assert.match(report,/进化贡献 · 回航加速 · 选取 1 趟 · 触发 0 次/);
  assert.doesNotMatch(report,/进化触发 · 穿云回响/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/<p>进化贡献 · 穿云回响 .*实际伤害 3.25<\/p>/);
  for(const row of [null,{triggers:-1,damage:0},{triggers:1,damage:-1},{triggers:1,damage:1.001},{triggers:0,damage:1},
    {triggers:2,damage:3.26},{triggers:3,damage:3.25}]){
    assert.throws(()=>parseSample({...data,runs:[{...run,evolutionStats:{...evolutionStats,穿云回响:row}}]}),/格式/);
  }
  for(const stats of [undefined,{},[],{穿云回响:evolutionStats.穿云回响},{...evolutionStats,回航加速:{triggers:1,damage:2}}]){
    assert.throws(()=>parseSample({...data,runs:[{...run,evolutionStats:stats}]}),/格式/);
  }
  for(const damage of [undefined,null,{},[],{穿云回响:-1},{跃迁增幅:4}]){
    mastery.skillDamage=damage;
    assert.throws(()=>parseSample(data),/格式/);
  }
});
test('规则 26 单层护盾可以跨波恢复，仍检查可抵挡的累计次数',()=>{
  const {validSortieReport}=require('../tools/playtest-counts.js');
  const row=(blocks,restored)=>({hp:6,contacts:0,damage:0,blocks,restored});
  const report={mission:'精英战',waves:2,blocks:1,bonus:0,pressure:[row(1,0),row(0,1)],evolutions:[],fusion:null};
  assert.equal(validSortieReport(report,0,26),true);
  assert.equal(validSortieReport(report,0,25),false);
  assert.equal(validSortieReport({...report,blocks:2,pressure:[row(1,0),row(1,0)]},0,26),false);
  assert.equal(validSortieReport({...report,pressure:[row(0,1),row(1,0)]},0,26),false);
});
test('内核按实际波次、入战血量、进化和融合统计，未结算、旧记录及首领不补值',t=>{
  const build='2026-12-22.3',pressure=[
    {hp:5,contacts:1,damage:2,blocks:2,restored:1},{hp:3,contacts:2,damage:3,blocks:2,restored:0}];
  const sortie={mission:'精英战',waves:2,blocks:4,bonus:0,pressure,evolutions:['保险回路','穿云回响'],fusion:'回流'};
  const d={sector:'中继站',room:'封锁枢纽',layer:8,hp:5,chosen:0,options:[{kind:'跃迁',threat:null}],after:null,
    battle:{won:false,hurt:3,seconds:65,reward:'',fatal:'盾甲机 · 接触',sortie}};
  const run={...example.runs[0],build,bossRulesVersion:25,launchedAt:instant-500,doorsPartial:false,doors:[d]};
  const sample={...example,build,runs:[run,{...run,id:'old',doors:[{...d,battle:{...d.battle,sortie:undefined}}]},
    {...run,id:'unfinished',endedAt:null,won:null,doors:[{...d,battle:null}]}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/非首领战明细 1\/2/);
  assert.match(report,/入战体力 4–6 · 战败 1\/1.*接触扣血 5 点 \/ 3 次.*抵挡 4 次.*回盾 1 层/);
  assert.match(report,/第 1 波 · 战败 0\/1.*接触致命 0/);
  assert.match(report,/第 2 波 · 战败 1\/1.*接触致命 1/);
  assert.match(report,/保险回路＋穿云回响 · 融合 回流/);
  assert.match(report,/封锁枢纽 · 第 2 波 · 盾甲机 · 接触/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/内核近身/);
  for(const change of [s=>s.blocks++,s=>s.pressure.pop(),s=>s.pressure[1].damage=5,s=>s.pressure[1].contacts++,
    s=>s.pressure[1].restored=-1,s=>s.fusion='伪造',s=>s.evolutions[0]='穿云回响',s=>s.mission='首领战']){
    const bad=structuredClone(sample);change(bad.runs[0].doors[0].battle.sortie);
    assert.throws(()=>parseSample(bad),/格式/);
  }
  d.sector='船坞';assert.throws(()=>parseSample(sample),/格式/);
});
test('规则 24 区分区域编队、词缀、守卫跳过和未结算，旧版及跨区组合拒收',t=>{
  const build='2026-12-22.1',guard={sector:'终局',layer:1,hp:4,chosen:0,after:null,battle:null,
    options:[{kind:'首领',threat:null},{kind:'精英',threat:null,special:'终局守卫'}]};
  const battle={won:true,hurt:0,seconds:12,reward:''};
  const room={sector:'船坞',layer:3,hp:6,chosen:0,options:[{kind:'精英',affix:'供能',formation:'反射防线',threat:null}],battle,after:null};
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:[null,0,1,1].map((chosen,i)=>({
    ...example.runs[0],id:'r'+i,build,bossRulesVersion:24,launchedAt:instant-500+i,doorsPartial:false,
    doors:[room,{...guard,chosen,battle:i===3?battle:null}]}))};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/区域编队 · 船坞 · 反射防线 .*无伤通关 4\/4/);
  assert.match(report,/区域词缀 · 船坞 · 供能 .*进入 4\/4/);
  assert.match(report,/终局守卫 · 可选战斗 .*待选 1 · 跳过 1 · 进入 2\/3.*未结算 1 战 · 胜场 1\/1/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/区域编队 · 船坞/);
  for(const patch of [r=>r.bossRulesVersion=23,r=>r.doors[0].options[0].affix='蜂拥',
    r=>r.doors[0].options[0].formation='回声炮阵',r=>r.doors[1].sector='内核']){
    const bad=structuredClone(sample);patch(bad.runs[0]);assert.throws(()=>parseSample(bad),/格式/);
  }
});
test('规则 23 普通舱、近身收箭和两种整备加购可汇总及校验',t=>{
  const build='2026-12-21.2';
  const prep=(sector,kind,amount)=>({sector,layer:1,hp:4,chosen:0,options:[{kind:'整备',threat:null}],battle:null,
    purchases:[{kind,amount,balance:4,source:'整备'}],after:{hp:6,crystals:-amount,echoes:5,gained:[]}});
  const fight={sector:'内核',layer:2,hp:4,chosen:0,options:[{kind:'战斗',threat:null}],after:null,
    combat:{active:2,effective:1,damage:4,kills:0,sweeps:0,closeReturns:1,finals:{}},
    battle:{won:true,hurt:0,seconds:9,reward:'',core:{plan:'双发齐射',affix:null,extra:null,
      casts:1,fired:0,cuts:1,first:null,links:1,broken:1,specials:0,sideFired:0}}};
  const sample={...example,build,visits:[{build,day:example.exportDay}],runs:[{...example.runs[0],
    build,bossRulesVersion:23,launchedAt:instant-500,doorsPartial:false,
    doors:[fight,prep('内核','修理包',4),{...prep('内核','兑换残响',10),room:'终局整备',options:[{kind:'跃迁',threat:null}]}]}]};
  const text=sampleReport(t,[sample])();
  assert.match(text,/近身收箭 · 1 场普通战.*1\/2/);
  assert.match(text,/后期整备 · 已离舱 2 次.*修理包 1 次.*兑换残响 1 次/);
  assert.match(text,/普通 · 双发齐射.*解除连线 1\/1/);
  for(const patch of [r=>r.doors[0].combat.closeReturns=2,r=>r.doors[2].purchases[0].amount=1,
    r=>r.doors[0].battle.core.links=2,r=>r.bossRulesVersion=22]){
    const bad=structuredClone(sample);patch(bad.runs[0]);assert.throws(()=>parseSample(bad),/格式/);
  }
});

test('定点反击分首领汇总，零锁定和未知分开，每次锁定只有一个首次结果',t=>{
  const build='2026-12-16.5',name='落锤吊机';
  const zero=require('../tools/playtest-counts.js').newLockCounts();
  const counts={...zero,total:6,escaped:1,phase:1,breach:1,hit:1,blocked:1,ended:1,repeats:3,repeatHits:2,damage:4};
  const fight=(id,locks,who=name)=>({...example.runs[0],id,build,bossRulesVersion:18,launchedAt:instant-500,doorsPartial:false,
    doors:[{sector:'船坞',layer:6,hp:6,chosen:0,options:[{kind:'首领',threat:null}],room:who,after:null,
      battle:{won:false,hurt:3,seconds:50,reward:'',bossMechanic:{name:who,action:'配重命中',count:1,locks}}}]});
  const sample={...example,build,visits:[{build,day:example.exportDay}],
    runs:[fight('one',counts),fight('zero',zero),fight('unknown'),fight('old',undefined,'并舷拖舰')]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/定点反击 · 落锤吊机 · 有明细 2 战 · 未知 1 战 · 锁定 6 次.*出圈 1，破绽 1，换相 1.*后续反击扣血 2\/3.*累计反击扣血 4/);
  assert.match(report,/定点反击 · 并舷拖舰 · 有明细 0 战 · 未知 1 战\n/);
  assert.match(require('../tools/playtest-dashboard.cjs').dashboard([{build,report}]),/<h3>首领定点反击<\/h3>/);
  for(const patch of [{hit:2},{escaped:-1},{damage:7},{damage:2},{total:7},{repeats:1},{pending:true},{breach:.5}]){
    assert.throws(()=>parseSample({...sample,runs:[fight('bad',{...counts,...patch})]}),/格式/);
  }
  for(const invalid of [fight('other',counts,'撞轨哨车'),{...fight('early',zero),bossRulesVersion:16}])
    assert.throws(()=>parseSample({...sample,runs:[invalid]}),/格式/);
});

test('按已出航人数和已结束战斗统计，区分提示、实际双穿、流派成型和空触发',t=>{
  const build='2026-12-14.1',counts={any:2,near:0,multi:2};
  const door={sector:'外环',layer:1,hp:6,options:[{kind:'战斗',threat:null}],chosen:0,after:null,
    recallWindows:{sector:'外环',room:'首战',layer:1,casts:5,offered:counts,taken:counts,hit:counts,
      cue:{shown:3,released:2,hit:1}},
    combat:{active:4,effective:2,sweeps:1,kills:2,damage:5.5,finals:{trace:4,silent:0}},
    battle:{won:true,seconds:3,hurt:0,reward:''}};
  const shop={sector:'外环',layer:0,hp:6,options:[{kind:'商店',threat:null}],chosen:0,after:null,battle:null,formed:['trace','silent']};
  const run=(id,doors)=>({...example.runs[0],build,id:String(id),launchedAt:instant-500+id,doors,doorsPartial:false,
    recalls:{active:4,passive:1,system:0}});
  const old={...door,combat:undefined,recallWindows:undefined};
  const start={...shop,formed:undefined,options:[{kind:'出航',threat:null}]};
  const open={...run(3,[start,shop,{...door,battle:null}]),won:null,endedAt:null};
  const one={...example,build,visits:[{build,day:example.exportDay}],runs:[run(1,[old]),run(2,[old]),run(3,[start,shop,door])]};
  const early={...one,exportedAt:instant-1,runs:[...one.runs.slice(0,2),open]};
  const other={...one,playerId:'B',runs:[{...open,launchedAt:null},run(1,[old]),{...open,id:'2'}]};
  const result=sampleReport(t,[one,early,one,other,{...other,playerId:'C',runs:[]}])();
  for(const text of ['实际出航人数 2/3','到达第 3 局 1/2','有手动收箭 1 人','个人主动收箭率中位 80%',
    '未结算 1 趟','操作明细覆盖 1/4','主动收箭有效命中 2/4','第 3 局起有效命中 2/4',
    '直伤 5.5 · 击破 2 · 双穿加伤 1 次','双穿几何机会 2/5','双穿提示展示 3/5','双穿提示时松手 2/3','提示松手后双穿 1/2',
    '回声复奏 · 已解锁 2 趟 · 中位舱位 2 · 解锁后触发 1/1','累计触发 1 次 · 直伤 4'])assert.ok(result.includes(text),text);
  assert.match(result,/静海贯星 .*造成伤害 0\/1.*累计触发 1 次 · 直伤 0/);
  const incomplete=sampleReport(t,[{...one,runs:[run(1,[start,shop,old]),run(2,[start,shop,door])]}])();
  assert.match(incomplete,/回声复奏 · 已解锁 2 趟 · 中位舱位 2 · 解锁后触发 1\/1/);
  const html=require('../tools/playtest-dashboard.cjs').dashboard([{build,report:result}]);
  for(const title of ['主动收箭有效命中','双穿提示时松手','终极流派','已解锁 2 趟','操作明细覆盖'])assert.ok(html.includes(title));
  const reject=d=>assert.throws(()=>parseSample({...one,runs:[run(3,[d])]}),/格式/);
  for(const invalid of [{effective:5},{sweeps:3},{damage:-1},{kills:1.5},{finals:{missing:1}},{finals:{fork:-2}}])
    reject({...door,combat:{...door.combat,...invalid}});
  for(const invalid of [{shown:6},{released:4},{hit:2},{hit:1.5}])
    reject({...door,recallWindows:{...door.recallWindows,cue:{...door.recallWindows.cue,...invalid}}});
  reject({...shop,formed:['trace','trace']});reject({...shop,formed:['twins']});
});

test('首训分步计时，重试、跳过、未结束与旧样本分开',t=>{
  const vm=require('node:vm'),js=fs.readFileSync(require.resolve('../playtest-metrics.js'),'utf8');
  const first={id:'lesson',practice:false,build:example.build,startedAt:instant-23000,endedAt:null,result:null};
  const ctx={training:{sample:first,step:2},t:0,storeSample(){},queueTrialUpload(){},autoSaveTrialJson(){}};
  const [step,end]=vm.runInNewContext(js.slice(js.indexOf('function recordTrainingStep'),js.indexOf('function storeTrialRun'))+
    '\n[recordTrainingStep,finishTrainingSample]',ctx);
  step(0);ctx.t=2;step(0,true);ctx.t=5;step(1);ctx.t=6;step(2);ctx.t=9;step(2,true);
  const open=structuredClone(first);
  ctx.t=12;end(first,'skipped');
  assert.deepEqual(Array.from(first.steps,r=>r.ms),[5000,1000,6000]);
  const samples=[first,open,{...first,steps:undefined}].map((a,i)=>({...example,playerId:'p'+i,training:[a],runs:[]}));
  const text=sampleReport(t,[...samples,samples[0]])();
  assert.match(text,/首训步骤 · 连跳 2\/2.*重试 2.*5.0 秒/);
  assert.match(text,/首训步骤 · 回程穿靶 0\/2.*重试 2 · 跳过 1 · 未结束 1/);
  first.steps[0].ms=-5;assert.throws(()=>parseSample(samples[0]));
  const skipped={...first,steps:undefined,endedAt:null,result:null};
  ctx.training={sample:skipped,step:3};step(0);step(3);end(skipped,'skipped');
  assert.equal(skipped.steps,undefined);assert.equal(skipped.result,'skipped');
  assert.doesNotThrow(()=>parseSample({...example,training:[skipped]}));
});

test('可选问卷、混合主频段与独立练习在多次导出时按人去重',t=>{
  const build='2026-12-13.2',room='裂刃守卫';
  const door={sector:'外环',layer:6,hp:4,options:[{kind:'首领',threat:null}],chosen:0,room,after:null,
    battle:{won:true,hurt:0,seconds:12,reward:''}};
  const one={...example,build,visits:[{build,day:example.exportDay}],doorAnswers:[{build,text:'地图',agreement:5}],
    drills:[{build,id:'p',room,startedAt:10,endedAt:20,won:true},{build,id:'u',room,startedAt:21,endedAt:null,won:null}],
    runs:[{...example.runs[0],build,launchedAt:instant-900,doors:[door],doorsPartial:false,won:true,completed:true,
      finalBuild:['跃频','标频'],bands:['跃频','标频']}]};
  const two={...one,playerId:'B',drills:[],doorAnswers:[{build,text:'随便'}],runs:[{...one.runs[0],bands:undefined}]};
  const get=sampleReport(t,[one,one,two]);
  const result=get();
  assert.match(result,/选门有依据同意率 1\/1/);
  assert.match(result,/跃频 50.0% · 标频 50.0% · 截频 0.0% · 已分类 1 趟 · 并列平分 1 趟 · 未知 1 趟/);
  assert.match(result,/练习击破 1\/1.*进入 2 次 · 未结算 1 次/);
  assert.match(result,/练习后同首领首次正式击破 1\/1/);
  assert.throws(()=>parseSample({...one,doorAnswers:[{build,text:'',agreement:0}]}));
  assert.throws(()=>parseSample({...one,drills:[{...one.drills[0],endedAt:0}]}));
  assert.throws(()=>parseSample({...one,runs:[{...one.runs[0],bands:['跃频','跃频']}]}));
  const guided={...one,runs:[{...one.runs[0],guided:true,doors:[{...door,battle:null,
    options:[{kind:'事件',threat:null,special:'藏宝舱'},{kind:'商店',threat:null}]}]}]};
  assert.match(sampleReport(t,[guided])(),/藏宝舱（保底航次外环） 出现 1 次 · 已选分岔中进入 1\/1/);
});

test('三门按实际选择计一次，待选不计，拒绝非法第四扇门',t=>{
  const door={sector:'船坞',layer:3,hp:4,options:['战斗','事件','商店'].map(kind=>({kind,threat:null})),chosen:1,battle:null,after:null};
  const sample={...example,runs:[{...example.runs[0],doors:[door,{...door,chosen:null}],doorsPartial:false}]};
  const result=sampleReport(t,[sample])();
  assert.match(result,/已选择三门 1 次/);
  assert.match(result,/事件 1\/1/);assert.match(result,/商店 0\/1/);
  for(const name of ['连跳分裂','标记连爆','回程留痕','打断反击','双生交汇','连贯接箭']){
    door.purchases=[{source:'商店',kind:'改装·'+name,amount:4,balance:0}];
    assert.doesNotThrow(()=>parseSample(sample));
  }
  door.options.push({kind:'挑战',threat:null});
  assert.throws(()=>parseSample(sample),/文件格式/);
});

test('旧规则重开只进旧版本，晶币逐笔去重，区分毛消费、净变化与缺失记录',t=>{
  const door={sector:'船坞',layer:5,hp:4,options:[{kind:'商店',threat:null}],chosen:0,entryCrystals:30,shopAffordable:true,
    battle:null,after:{hp:4,crystals:0,echoes:5,gained:[]}};
  const forge={source:'商店',kind:'精炼',module:'穿甲尖',amount:9,balance:21};
  const shop={...door,purchases:[forge,{...forge,kind:'拆卸',module:'速返',amount:5,balance:16}]};
  const prep={...door,shopAffordable:undefined,options:[{kind:'整备',threat:null}],after:null,purchasesPartial:true,
    purchases:[{source:'整备',kind:'预购航标',amount:4,balance:12}]};
  const sample={...example,runs:[{...example.runs[0],doors:[shop,prep,door],doorsPartial:false}]};
  const report=sampleReport(t,[sample,sample])();
  assert.match(report,/试玩版本 2026-12-11.5\n试玩者 1 人 · 航次 1 趟/);
  assert.doesNotMatch(report,/试玩版本 2026-12-12.4/);
  assert.match(report,/零消费 1\/2/);
  assert.match(report,/已记录 3 笔，合计 18 晶币 · 完整 1 舱，仅续玩后 1 舱，缺明细 1 舱/);
  for(const value of ['商店 · 精炼 1 笔 · 9 晶币','商店 · 拆卸 1 笔 · 5 晶币','整备 · 预购航标 1 笔 · 4 晶币'])assert.ok(report.includes(value));
  for(const bad of [{amount:0},{amount:-1},{balance:-1},{kind:'未知'},{module:3},{source:'错误'}]){
    shop.purchases=[{...forge,...bad}];assert.throws(()=>parseSample(sample),/文件格式/);
  }
});

test('建档不计有效航次，新旧记录按实际穿门与快照去重',t=>{
  const base={...example.runs[0],id:'base',startedAt:instant+500,endedAt:null,won:null,launchedAt:null};
  const old={...base,id:'old',launchedAt:undefined,doorsPartial:false,
    doors:[{sector:'外环',layer:0,hp:6,options:[{kind:'出航',threat:null}],chosen:null,battle:null,after:null}]};
  const run={...base,id:'second',startedAt:instant+1000,launchedAt:instant+30001};
  const data={...example,exportedAt:instant+32000,runs:[...example.runs,base,old,run]};
  const result=sampleReport(t,[data,data])();
  assert.match(result,/航次 2 趟.*\n仅到中转舱 2 趟/);
  assert.match(result,/第 3 局起主动收箭 0\/0/);
  assert.match(result,/重开 0\/1/);
  const early={...data,exportedAt:instant+800,runs:[...example.runs,base]};
  const late={...data,runs:[...example.runs,{...base,launchedAt:instant+30000}]};
  assert.match(sampleReport(t,[late,early])(),/重开 1\/1/);
  assert.throws(()=>parseSample({...data,runs:[{...base,launchedAt:instant-1}]}));
});

test('逐屏、首领首遇、触发、留货、提前返航和本地 HTML 看板',t=>{
  const source=example.runs[0];
  const door={sector:'外环',layer:6,hp:4,options:[{kind:'首领',threat:null}],chosen:0,room:'裂刃守卫',after:null,
    battle:{won:false,phase:2,fatal:'横扫',refitUses:2,hurt:4,seconds:50,reward:''}};
  const offer={sector:0,layer:2,source:'商店',closed:true,offered:['余震','远渡'],available:['余震'],picked:['余震']};
  const fork={...door,options:[{kind:'战斗',threat:null},{kind:'事件',special:'藏宝舱',threat:null},{kind:'修理',threat:null}],chosen:1,battle:null,reserved:true};
  const loss={...source,doors:[fork,{...door,hold:'兑现'}],doorsPartial:false,completed:false,finalBuild:['余震'],
    offers:[offer,{...offer,closed:false}],offersPartial:false,uses:[{name:'余震',count:2}],refit:'标记连爆'};
  const clear={...source,id:'b',won:true,completed:true,startedAt:instant-500,finalBuild:['余震'],doorsPartial:false,doors:[{...door,battle:{won:true,hurt:0,seconds:2,reward:''}}]};
  const home={...clear,id:'c',silenceLevel:1,startedAt:instant-100,completed:false};
  const data={...example,runs:[loss,clear,home],doorAnswers:[{build:source.build,text:'<script>x()</script>'}]};
  const html=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'yaka-board-')),'report.html');
  t.after(()=>{fs.rmSync(path.dirname(html),{recursive:true,force:true});});
  const output=sampleReport(t,[data,data])('--html',html);
  for(const text of ['外环首领首次交手击破 0/1','第 2 阶段 · 横扫','完整通关 1/3','提前返航 1 趟','启用静默 1/1',
    '特殊门 · 藏宝舱 出现 1 次','到店兑现 1 次','标记连爆 购入 1 趟 · 已结算 1 战 · 触发 2 次',
    '余震 展示 1 屏 · 可选时选取 1/1（100.0%） · 触发 2 次 · 携带完整通关 1/3'])assert.ok(output.includes(text),text);
  const markup=fs.readFileSync(html,'utf8');
  assert.match(markup,/&lt;script&gt;/);assert.doesNotMatch(markup,/<script>/);assert.match(markup,/<article>/);
  assert.throws(()=>parseSample({...data,runs:[{...loss,offers:[{...offer,picked:['远渡']}]}]}));
  const waiting=sampleReport(t,[{...example,runs:[{...loss,doors:[{...door,battle:null}]},clear]}])();
  assert.match(waiting,/首次交手击破 0\/0.*未结算 1 人/);
});

test('更新版本后回访和重开仍计入原玩家，局内统计只归开局版本',t=>{
  const second={...example.runs[0],id:'retry',build:example.build,startedAt:instant+30000,endedAt:null,won:null};
  const newer={...example,exportedAt:instant+31000,exportDay:'2020-12-11',
    runs:[...example.runs,second],visits:[...example.visits,{build:example.build,day:'2020-12-11'}]};
  const result=sampleReport(t,[example,newer,newer])('--as-of','2020-12-12T01:00:00+08:00');
  const [old,current]=result.split('\n\n');
  assert.match(old,/航次 1 趟/);assert.match(current,/航次 1 趟/);
  assert.match(old,/重开 1\/1/);assert.match(old,/次日回访 1\/1/);
  assert.match(current,/重开 0\/0/);assert.match(current,/次日回访 0\/0/);
});

test('静默离开的在线玩家按收集截止补足观察，手工快照默认保留未知，支持指定历史截止',t=>{
  const report=sampleReport(t,[{...example,collectedAt:instant,utcOffsetMinutes:480},{...example,playerId:'B'}]);
  const live=report();
  assert.match(live,/重开 0\/1.*未满 30 秒 1 趟/);
  assert.match(live,/次日回访 0\/1.*未满次日 1 人/);
  assert.match(report('--as-of','2020-12-11T00:00:19+08:00'),/重开 0\/0.*未满 30 秒 2 趟/);
  assert.match(report('--as-of','2020-12-11T00:00:20+08:00'),/重开 0\/2.*未满 30 秒 0 趟/);
  assert.match(report('--as-of','2020-12-11T23:59:59+08:00'),/次日回访 0\/0.*未满次日 2 人/);
  assert.match(report('--as-of','2020-12-12T00:00:00+08:00'),/次日回访 0\/2.*未满次日 0 人/);
  assert.throws(()=>report('--as-of','2020-12-10T00:00:00+08:00'),/早于样本/);
  assert.throws(()=>report('--as-of','oops'),/带时区/);
});

test('随机试玩导出按人次、航次去重，保留 30 秒边界和完整的次日观察窗口',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-cohort-'));
  const start=Date.UTC(2026,5,1,8);
  const run=(id,offset,ended,won,active=0,passive=0,system=0)=>({
    id,seed:3,startedAt:start+offset,endedAt:ended===null?null:start+ended,won,recalls:{active,passive,system}
  });
  const snapshot=(playerId,exportedAt,days,runs,training=[])=>({
    format:'whistle-arrow-random-v1',playerId,exportedAt:start+exportedAt,
    exportDay:new Date(start+exportedAt).toISOString().slice(0,10),days,runs,training
  });
  const intro={id:'intro',startedAt:start-1000,endedAt:start,practice:false,result:'skipped'};
  const practice={...intro,id:'practice',practice:true,result:'completed'};
  const first=run('one',0,1000,false),second=run('two',31000,35000,true),third=run('three',50000,null,null,3,1,2);
  third.choices={legendBeforeBoss:true,dualPicked:1,dualAvailable:2,threatTaken:2,threatOffered:3};
  const day='2026-06-01',tomorrow='2026-06-02';
  const files=[
    snapshot('A',50500,[day],[first,second,run('three',50000,null,null)],[intro]),
    snapshot('A',86400000,[day,tomorrow],[first,second,third],[intro,practice]),
    snapshot('B',20000,[day],[run('loss',0,15000,false)],[{...intro,result:'completed'}]),
    snapshot('C',172800000,[day,'2026-06-03'],[run('lost',0,1000,false),run('late',31001,null,null)])
  ].map((sample,i)=>{
    const file=path.join(dir,i+'.json');fs.writeFileSync(file,'\uFEFF'+JSON.stringify(sample));return file;
  });
  try{
    const report=execFileSync(process.execPath,[path.join(__dirname,'../tools/summarize-playtests.cjs'),dir,files[1]],{encoding:'utf8'});
    assert.match(report,/试玩者 3 人 · 航次 6 趟/);
    assert.match(report,/训练完成 1\/2（50.0%）/);
    assert.match(report,/主动收箭 3\/4（75.0%） · 另有系统收箭 2 次/);
    assert.match(report,/重开 1\/2（50.0%） · 观察未满 30 秒 1 趟/);
    assert.match(report,/次日回访 1\/2（50.0%） · 观察未满次日 1 人/);
    assert.match(report,/见过传说 1\/1（100.0%）/);
    assert.match(report,/双频可选时选取 1\/2（50.0%） · 威胁可避开时进入 2\/3（66.7%）/);
  }finally{
    for(const file of files)fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
});

test('新版按实际试玩版本和已选择的双门汇总，受击、收益使用各自的结算样本',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-doors-'));
  const start=Date.UTC(2026,11,7,2),day='2026-12-07',build='2026-12-07.1';
  const option=(kind,threat=null)=>({kind,threat});
  const battle=option('战斗','限时'),repair=option('修理'),event=option('事件'),elite=option('精英');
  const door=(options,chosen)=>({sector:'内核',layer:3,hp:3,options,chosen,battle:null,after:null});
  const risk={...door([battle,repair],0),battle:{won:true,hurt:2,seconds:8,reward:'升档'},
    recallWindows:{sector:'外环',room:'弧翼包抄',layer:4,casts:6,offered:{any:3,near:2,multi:2},
      taken:{any:2,near:1,multi:1},hit:{any:1,near:0,multi:1}},
    after:{hp:1,crystals:4,echoes:2,gained:['宽轨']}};
  const safe={...door([battle,repair],1),after:{hp:5,crystals:-3,echoes:0,gained:[]}};
  const bossDoor={...door([option('首领')],0),room:'双钳门卫',bossBuild:['标频','返刃','返刃'],entryCrystals:17,
    battle:{won:true,hurt:0,seconds:18,reward:'通关',bossMechanic:{name:'双钳门卫',action:'双轴卸钳',count:2}}};
  const tideDoor={...door([option('首领')],0),recallWindows:{...risk.recallWindows,sector:'内核',room:'引潮星仪',tide:{offered:3,taken:2,hit:1}}};
  const warp={...door([option('跃迁')],0),sector:'船坞',room:'内核前哨',entryCrystals:11};
  const shop={...door([option('商店')],0),room:'流动商人',entryCrystals:10,shopAffordable:true,after:{hp:3,crystals:-6,echoes:0,gained:['返刃']}};
  const empty={...shop,entryCrystals:14,after:{hp:3,crystals:0,echoes:0,gained:[]}};
  const doors=[bossDoor,tideDoor,risk,safe,door([elite,event],null),door([event],0),door([event,event],1),door([battle,repair],0),warp,shop,empty];
  const run={id:'a',seed:3,arrow:'标准',build,startedAt:start,endedAt:start+500,won:true,
    recalls:{active:2,passive:1,system:0},doors,doorsPartial:false};
  const legacy={playerId:'P',format:'whistle-arrow-random-v1',exportedAt:start,exportDay:day,days:[day],
    training:[],runs:[{id:'old',seed:3,startedAt:start-10,endedAt:start,won:false,recalls:run.recalls}]};
  const current={playerId:'P',format:'whistle-arrow-random-v2',exportedAt:start+1000,exportDay:day,build,
    visits:[{build:null,day},{build,day}],training:[],runs:[...legacy.runs,run],
    doorAnswers:[{build,text:'体力低，选修理。'}]};
  const first={...current,exportedAt:start+100,runs:[{...run,endedAt:null,won:null,doors:[door([battle,repair],null)]}],
    doorAnswers:[{build,text:'先看门牌'}]};
  const files=[legacy,first,current,current].map((data,i)=>{
    const file=path.join(dir,i+'.json');fs.writeFileSync(file,JSON.stringify(data));return file;
  });
  t.after(()=>{files.forEach(f=>fs.unlinkSync(f));fs.rmdirSync(dir);});
  const cli=path.join(__dirname,'../tools/summarize-playtests.cjs');
  const result=execFileSync(process.execPath,[cli,dir],{encoding:'utf8'});
  const old=result.split('试玩版本 未标版本\n')[1].split('\n\n')[0];
  const recent=result.split('试玩版本 '+build+'\n')[1].split('\n\n')[0];
  assert.match(old,/航次 1 趟/);assert.match(old,/逐舱选门记录 0 趟/);
  assert.doesNotMatch(old,/引潮星仪金线/);
  assert.match(recent,/引潮星仪金线 · 1 舱 · 出现金线 \/ 发箭 3\/6.*提示时松手 \/ 出现金线 2\/3.*成功反潮 \/ 提示时松手 1\/2/);
  assert.match(recent,/航次 1 趟/);assert.match(recent,/逐舱选门记录 1 趟/);
  assert.match(recent,/战斗 2\/3/);assert.match(recent,/修理 1\/3/);
  assert.match(recent,/精英 0\/0/);assert.match(recent,/事件 1\/1/);
  assert.match(recent,/进入威胁 2 次 · 战斗清场 1\/1.*场均受击 2.0 次，耗时 8.0 秒 · 已结算 1 舱，舱均净晶币 4.0、残响 2.0、取得模块 1.0 张/);
  assert.match(recent,/避开威胁 1 次 · 战斗清场 0\/0.*已结算 1 舱，舱均净晶币 -3.0/);
  assert.match(recent,/上一次选门的依据 · 1 人填写\n  体力低，选修理。/);
  assert.match(recent,/外环 · 弧翼包抄 · 1 舱\n    任一 3\/6（50.0%）、2\/3（66.7%）、1\/2（50.0%）/);
  assert.match(recent,/近身 2\/6（33.3%）、1\/2（50.0%）、0\/1（0.0%）/);
  assert.match(recent,/双钳门卫 · 双轴卸钳 · 触发 1\/1（100.0%） 场，同场至少两次 1 场，共 2 次/);
  assert.match(recent,/双钳门卫 · 标准箭 · 标频、返刃、返刃 · 击破 1\/1.*击破用时中位 18 秒/);
  assert.match(recent,/入区余额中位 11 · 已离店 2 次，买得起模块却零消费 1\/2.*离店至结算净增中位 10/);
  assert.doesNotMatch(old,/逐舱收箭机会/);
  fs.writeFileSync(files[0],JSON.stringify({...current,runs:[{...run,doors:[door([battle,repair],3)]}]}));
  assert.throws(()=>execFileSync(process.execPath,[cli,files[0]],{stdio:'pipe'}),/文件格式不符合/);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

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
  assert.match(recent,/进入威胁 2 次 · 战斗清场 1\/1.*场均受击 2.0 次，耗时 8.0 秒 · 已结算 1 舱，舱均净频晶 4.0、残响 2.0、取得模块 1.0 张/);
  assert.match(recent,/避开威胁 1 次 · 战斗清场 0\/0.*已结算 1 舱，舱均净频晶 -3.0/);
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

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createCollector}=require('../tools/playtest-collector.cjs');
const sendChunks=require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../trial-transfer.js'),'utf8')+
  '\nsendTrialChunks',{Blob,newLocalId:()=>'22-33-44-55'});

test('大样本跨 UTF-8 分片，断传或乱序不覆盖旧数据，重新上传后只写完整记录',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-chunks-')),server=createCollector({dir});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();server.closeAllConnections();fs.rmSync(dir,{recursive:true,force:true});});
  const url='http://127.0.0.1:'+server.address().port+'/api/playtest';
  const post=options=>fetch(url,{method:'POST',...options});
  const build='2026-12-13.2',playerId='1-2-3-4',day='2026-12-13';
  const old={format:'whistle-arrow-random-v2',build,playerId,exportedAt:1,exportDay:day,visits:[{build,day}],training:[],runs:[],doorAnswers:[]};
  const saved=()=>JSON.parse(fs.readFileSync(path.join(dir,playerId+'.json'),'utf8'));
  await sendChunks(JSON.stringify(old),true,post);
  const big=JSON.stringify({...old,exportedAt:2,runs:Array.from({length:8000},(_,i)=>({id:'航程-'+i,build,startedAt:1,endedAt:2,
    won:false,recalls:{active:1,passive:0,system:0},finalBuild:['跃频','标频','截频']}))});
  assert.ok(Buffer.byteLength(big)>1048576);
  await assert.rejects(sendChunks(big,false,options=>{
    if(options.headers['X-Playtest-Part']==='1')options.headers['X-Playtest-Part']='2';
    return post(options);
  }),e=>e.status===409);
  assert.equal(saved().exportedAt,1);
  assert.equal(await sendChunks(big,false,post),true);
  assert.deepEqual(saved().runs,JSON.parse(big).runs);
  await assert.rejects(sendChunks('x'.repeat(8388609),false,post),e=>e.status===413);
});

test('在线收集只保存汇总工具认可的随机试玩 JSON，每人保留最新一份',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yaka-collect-'));
  const server=createCollector({dir,maxBytes:4096,maxPlayers:2});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();server.closeAllConnections();fs.rmSync(dir,{recursive:true,force:true});});
  const url='http://127.0.0.1:'+server.address().port+'/api/playtest';
  const post=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
    body:typeof body==='string'?body:JSON.stringify(body)}).then(response=>response.status);
  const build='2026-12-07.4',day='2026-12-08';
  const sample=(playerId,exportedAt,runs=[])=>({format:'whistle-arrow-random-v2',build,playerId,exportedAt,exportDay:day,
    visits:[{build,day}],training:[],runs,doorAnswers:[]});
  const run={id:'r1',build,startedAt:1,endedAt:2,won:false,recalls:{active:1,passive:0,system:0}};
  const saved=id=>JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8'));

  const discovery=await fetch(url,{method:'HEAD'});
  assert.equal(discovery.status,204);
  assert.equal(discovery.headers.get('X-Playtest-Collector'),'1');
  assert.equal(discovery.headers.get('X-Playtest-Schema'),'2026-12-24.2');
  assert.deepEqual(fs.readdirSync(dir),[],'确认收集服务不产生试玩记录');
  assert.equal(await post(sample('1-2-3-4',10)),204);
  const before=Date.now();
  assert.equal(await post({...sample('1-2-3-4',30,[run]),collectedAt:1}),204);
  const received=saved('1-2-3-4').collectedAt;
  assert.ok(received>=before && received<=Date.now(),'收集时间由服务端生成');
  assert.equal(await post(sample('1-2-3-4',30,[run])),204);
  assert.equal(saved('1-2-3-4').collectedAt,received,'同一导出重复提交也保留首次接收时间');
  assert.equal(await post(sample('1-2-3-4',20)),200,'迟到的旧副本不覆盖较新的累计记录');
  assert.equal(saved('1-2-3-4').collectedAt,received,'迟到的导出不会重新计算等待期');
  assert.deepEqual([saved('1-2-3-4').exportedAt,saved('1-2-3-4').runs],[30,[run]]);
  assert.equal(await post(sample('../1-2-3',10)),400,'试玩编号不能指向其他路径');
  assert.equal(await post({...sample('5-6-7-8',10),runs:[{id:'bad'}]}),400,'汇总工具不认的记录拒收');
  assert.equal(await post({...sample('5-6-7-8',10),format:'whistle-arrow-random-v1',days:[day]}),400,'只收当前导出格式');
  assert.equal(await post('{'),400);
  assert.equal(await post('x'.repeat(5000)),413);
  const fresh={...run,launchedAt:1,completed:false,finalBuild:['标频'],refit:'标记连爆',
    uses:[{name:'余震',count:1}],offers:[],offersPartial:false,doorsPartial:false,
    doors:[{sector:'外环',layer:3,hp:4,chosen:1,options:['战斗','事件','商店'].map(kind=>({kind,threat:null})),
      purchases:[{source:'商店',kind:'改装·标记连爆',amount:4,balance:0}],after:null,battle:null}]};
  assert.equal(await post(sample('5-6-7-8',10,[fresh])),204);
  const fake={source:'舱室奖励',kind:'购买遗物',amount:1,balance:0};
  assert.equal(await post(sample('5-6-7-8',11,[{...fresh,bossRulesVersion:28,
    doors:[{...fresh.doors[0],purchases:[fake]}]}])),400,'拒收非法遗物账本，保留上次有效记录');
  assert.deepEqual(saved('5-6-7-8').runs,[fresh]);
  const buildNow='2026-12-14.1',combat={active:1,effective:1,kills:1,damage:2.5,sweeps:0,finals:{trace:4}};
  const updated={...fresh,build:buildNow,doors:[{...fresh.doors[0],formed:['trace'],combat,
    battle:{won:false,hurt:1,reward:'',seconds:12}}]};
  const batch={...sample('5-6-7-8',11,[fresh,updated]),build:buildNow};
  assert.equal(await post(batch),204);
  assert.deepEqual(saved('5-6-7-8').runs[1].doors[0].combat,combat);
  combat.effective=2;batch.exportedAt=12;
  assert.equal(await post(batch),400);
  assert.equal(saved('5-6-7-8').exportedAt,11,'无效统计不覆盖上次成功的累计样本');
  const buildStats='2026-12-16.5';
  const locks={...require('../tools/playtest-counts.js').newLockCounts(),total:1,hit:1,damage:1};
  const boss={sector:'船坞',layer:6,hp:2,chosen:0,options:[{kind:'首领',threat:null}],after:null,
    battle:{won:false,hurt:1,seconds:30,reward:'',bossMechanic:{name:'落锤吊机',action:'配重命中',count:1,locks},
      refitUses:0,refitStats:{rank:1,first:null,damage:0,blocks:0,marks:0,bonus:{hits:1,damage:2,first:4},
        impact:{effective:0,first:null,total:4,spent:0}}}};
  const stats={...sample('5-6-7-8',13,[{...fresh,build:buildStats,bossRulesVersion:18,doors:[fresh.doors[0],boss]}]),build:buildStats};
  assert.equal(await post(stats),204);
  assert.deepEqual(saved('5-6-7-8').runs[0].doors[1],boss);
  stats.exportedAt++;locks.escaped=1;
  assert.equal(await post(stats),400,'同一次锁定不能既出圈又首次扣血');
  locks.escaped=0;boss.battle.refitStats.bonus.damage=5;
  assert.equal(await post(stats),400,'加伤不能超过实际总扣血');
  assert.equal(saved('5-6-7-8').exportedAt,13);
  const build23='2026-12-21.2';
  const warp={sector:'内核',layer:8,hp:6,chosen:0,options:[{kind:'跃迁',threat:null}],room:'终局整备',
    after:{hp:6,crystals:-10,echoes:20,gained:[]},battle:null,
    purchases:[{kind:'兑换残响',source:'整备',amount:10,balance:18}]};
  const current={...sample('5-6-7-8',15,[{...fresh,build:build23,bossRulesVersion:23,doors:[warp]}]),build:build23};
  assert.equal(await post(current),204,'从内核跃迁到终局整备的消费可上传');
  assert.deepEqual(saved('5-6-7-8').runs[0].doors[0],warp);
  warp.purchases.push({...warp.purchases[0]});
  assert.equal(await post(current),400,'同一航次的终局加购只结算一次');
  const buildDetail='2026-12-21.3';
  const battle={sector:'内核',layer:3,hp:4,chosen:0,options:[{kind:'战斗',threat:null}],after:null,
    combat:{active:1,effective:1,damage:2,kills:1,sweeps:0,closeReturns:1,closeBonus:{hits:1,damage:1,kills:1},finals:{}},
    battle:{won:true,hurt:1,reward:'',seconds:10,core:{plan:'双发齐射',affix:null,extra:null,links:1,broken:0,
      casts:1,fired:1,specials:1,first:2,sideFired:0,cuts:0,salvo:{hits:1,damage:1,fatal:false}}}};
  const prep={...warp,prepOffer:{balance:28,missing:0},purchases:warp.purchases.slice(0,1)};
  const detail={...sample('5-6-7-8',16,[{...fresh,build:buildDetail,bossRulesVersion:23,doors:[battle,prep]}]),build:buildDetail};
  assert.equal(await post(detail),204,'近身、齐射和首次整备明细可同时上传');
  assert.equal(await post(detail),204,'幂等重传不重复计数');
  detail.exportedAt++;
  battle.battle.core.salvo.fatal=true;
  assert.equal(await post(detail),400,'胜场不能被齐射击败');
  battle.battle.core.salvo.fatal=false;prep.prepOffer.balance=9;
  assert.equal(await post(detail),400,'首次余额不足却兑换成功');
  prep.prepOffer.balance=28;battle.combat.closeBonus.kills=2;
  assert.equal(await post(detail),400,'近身击破不能多于有效加伤');
  assert.equal(saved('5-6-7-8').exportedAt,16);
  const relay={sector:'中继站',layer:6,hp:10,chosen:0,options:[{kind:'整备',threat:null}],battle:null,
    entryCrystals:4,prepOffer:{balance:4,missing:0},after:{hp:10,crystals:-4,echoes:5,gained:[]},
    purchases:[{source:'整备',kind:'预购航标',amount:4,balance:0}]};
  const beacon=sample('5-6-7-8',17,[{...run,build:'2026-12-22.2',bossRulesVersion:25,doorsPartial:false,doors:[relay]}]);
  assert.equal(await post(beacon),204,'规则 25 中继站预购航标可提交');
  assert.deepEqual(saved(beacon.playerId).runs[0].doors,[relay]);
  beacon.exportedAt++;
  relay.purchases[0].balance=1;
  assert.equal(await post(beacon),400,'不接受预购后的余额断档');
  assert.equal(saved(beacon.playerId).exportedAt,17);
  assert.equal(await post(sample('9-9-9-9',10)),507,'达到人数上限后不再新建');
  assert.equal(await fetch(url).then(response=>response.status),405);
  assert.equal(await fetch(url.replace('playtest','other'),{method:'POST',body:'{}'}).then(response=>response.status),404);
  assert.deepEqual(fs.readdirSync(dir).sort(),['1-2-3-4.json','5-6-7-8.json']);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createCollector}=require('../tools/playtest-collector.cjs');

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
  assert.equal(await post(sample('5-6-7-8',10)),204);
  assert.equal(await post(sample('9-9-9-9',10)),507,'达到人数上限后不再新建');
  assert.equal(await fetch(url).then(response=>response.status),405);
  assert.equal(await fetch(url.replace('playtest','other'),{method:'POST',body:'{}'}).then(response=>response.status),404);
  assert.deepEqual(fs.readdirSync(dir).sort(),['1-2-3-4.json','5-6-7-8.json']);
});

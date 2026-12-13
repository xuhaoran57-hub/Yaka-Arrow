const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function stage(refit){
  const es=[0,1,2,3,4,5].map(x=>({x,y:4,hp:8}));
  const e={es,t:5,m:{},p:{x:0,y:2},fx:[],a:{},training:null,sparring:null,bossRulesVersion:10,
    rewardHistory:{refit},voyageArrow:'标准',moduleEffects:{silentLine:59},has:()=>true,
    live:()=>es.filter(x=>x.hp>0),tetherProtected:x=>x.tether,reflectsArrow:x=>x.mirror,
    dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),roundDamage:x=>Math.round(x*100)/100,
    loseEnemyHealth:(x,n)=>{x.hp-=n;},recordArrowRay(){},arrowImpact(){},sound:{play(){}}};
  for(const file of ['refits','ultimates'])vm.runInNewContext(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8'),e);
  return e;
}
test('分裂排除首领和系链，双箭共享一次，按有效生命结算',()=>{
  const e=stage('fork'),[source,boss,pair,one,two,far]=e.es;
  boss.boss=pair.tether=true;one.hp=1;
  e.forkFinale(source);e.forkFinale(source);
  assert.deepEqual([source.hp,boss.hp,pair.hp,one.hp,two.hp,far.hp],[8,8,8,-1,6,8]);
  assert.equal(e.m.finals.fork.damage,3);
});
test('回响锁定穿击位置，按模拟时间触发一次，目标移动后重查',()=>{
  const e=stage('trace'),[source,x,y]=e.es;
  e.traceFinale(source);source.x=10;e.t+=.29;e.tickTraceFinale();
  assert.equal(x.hp,8);e.t+=.02;e.tickTraceFinale();e.traceFinale(y);e.t++;e.tickTraceFinale();
  assert.deepEqual([x.hp,y.hp,e.m.finals.trace.damage],[6,6,4]);
});
test('三连完美接箭后共用三层，不对首领或已经击破的目标扣层',()=>{
  const e=stage('rhythm'),[boss,gone,target]=e.es;
  e.inv=0;boss.boss=true;gone.hp=0;e.rhythmRefit();e.rhythmFinale(boss);e.rhythmFinale(gone);
  assert.equal(e.m.finals.rhythm.charges,3);
  for(let i=0;i<4;i++)e.rhythmFinale(target);
  e.rhythmRefit();assert.deepEqual([target.hp,e.m.finals.rhythm.charges],[2,0]);
});
test('反击保留 4 秒窗口，震荡不重复，不穿保护',()=>{
  for(const dt of [4,4.01]){
    const e=stage('counter'),[source,x,y,z]=e.es;
    y.ward=true;e.counterRefit(source);e.t+=dt;e.counterRefit(source);e.counterRefit(source);
    assert.deepEqual([x.hp,y.hp,z.hp],dt===4?[6,8,6]:[8,8,8]);
  }
});
test('连锁按逐跳距离找标记，不往回跳、不递归、不消费邻印',()=>{
  const e=stage('relay'),[source,x,y,z,u,v]=e.es;
  for(const target of [source,z,v])target.knot=8;
  const links=e.relayPath(source);x.knot=9;e.relayFinale(links);
  assert.deepEqual([source.hp,x.hp,y.hp,z.hp,v.hp,z.knot,v.knot],[8,8,8,6,6,8,8]);
  assert.equal(e.relayPath(source),undefined);
});
test('静默箭要求模块、持箭时间和第二个直线目标，首领不消耗',()=>{
  const e=stage(),[first,boss,second]=e.es;
  assert.equal(e.silentCharged(),false);e.voyageArrow='静默';e.m.silentRest=4.26;
  assert.equal(e.silentCharged(),false);e.t+=.02;e.has=()=>false;
  assert.equal(e.silentCharged(),false);e.has=()=>true;e.a.chargedLine=e.silentCharged();
  e.silentFinale(e.a,first);e.a.piercedCount=1;boss.boss=true;e.silentFinale(e.a,boss);
  e.silentFinale(e.a,second);e.silentFinale(e.a,first);
  assert.deepEqual([first.hp,boss.hp,second.hp,e.silentCharged()],[8,8,5,false]);
});
test('旧航次、固定规则、练习与训练不触发；存档拦截错配、超额、非法延时',()=>{
  const e=stage('trace');
  for(const [key,value] of [['training',{}],['sparring',{}],['bossRulesVersion',9],['bossRulesVersion',0]]){
    const old=e[key];e[key]=value;e.traceFinale(e.es[0]);assert.equal(e.m.finals,undefined);e[key]=old;
  }
  e.traceFinale(e.es[0]);
  const valid=(id='trace')=>e.validFinaleBattle({bossRulesVersion:10,time:e.t,owned:[]},{metrics:e.m},'标准',id);
  assert.ok(valid());assert.ok(!valid('rhythm'));e.m.finals.trace.echo.at++;assert.ok(!valid());
  e.m.finals={rhythm:{damage:0,charges:4}};assert.ok(!valid('rhythm'));
  e.m.finals.rhythm.charges=3;assert.ok(valid('rhythm'));
  e.voyageStats={fights:1};e.collectFinales();
  assert.ok(e.validFinales(e.voyageStats.finals,e.voyageStats));
  e.voyageStats.finals.rhythm.count++;assert.ok(!e.validFinales(e.voyageStats.finals,e.voyageStats));
});

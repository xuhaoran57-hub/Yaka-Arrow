const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function stage(){
  const calls=[],ctx={save(){},restore(){},fillRect(){}};
  const log=(...args)=>calls.push(args);
  const env={calls,ctx,t:5,fx:[],m:{},training:null,bossRulesVersion:10,p:{hp:6},a:{},twinArrow:{},sectorInks:['blue','gold','green','purple'],
    sound:{play:log},preferences:{effects:2},reducedMotion:{matches:false},clampUnit:x=>Math.max(0,Math.min(1,x)),
    pixelLine:log,mirrorGem:log,caption:log,dial:log};
  vm.runInNewContext(fs.readFileSync(require.resolve('../combat-art.js'),'utf8'),env);
  return env;
}
test('四档连跳分两侧，关闭演出保留文字',()=>{
  const e=stage();
  for(const hops of [4,5,9,10,15,20,21]){
    e.a.hops=hops;e.chainMilestone(e.a,{x:2,y:4});
  }
  assert.equal(e.calls.length,4);assert.equal(e.fx.length,1);assert.equal(e.fx[0].tier,4);
  e.twinArrow.hops=5;e.chainMilestone(e.twinArrow,{x:5,y:4});
  assert.equal(e.fx.length,2);assert.equal(e.fx[1].side,-1);
  e.calls.length=0;e.drawChainTier(e.fx[0],5.2);assert.equal(e.calls.length,17);
  e.calls.length=0;e.reducedMotion.matches=true;e.drawChainTier(e.fx[0],5.2);
  assert.equal(e.calls.length,5);assert.match(e.calls[0][0],/20/);
});
test('主动双穿击破触发 80ms 半速，同发仅一次，旧规则保留',()=>{
  const e=stage(),arrow={deliberate:true,passes:2},at={hp:0,x:6,y:3};
  e.bossRulesVersion=9;e.precisionBreak(at,arrow);assert.equal(e.fx.length,0);
  e.bossRulesVersion=10;e.precisionBreak({...at,hp:2},arrow);assert.equal(e.fx.length,0);
  e.precisionBreak(at,arrow);e.a.precise=true;e.precisionBreak(at,arrow);assert.equal(e.fx.length,1);
  e.drawCutArc(e.fx[0],5.08);assert.equal(e.calls.length,6);
  assert.equal(e.precisionTime(.06),.03);assert.ok(Math.abs(e.precisionTime(.08)-.07)<1e-7);
  assert.equal(e.precisionTime(.1),.1);assert.equal(e.m.precisionSlow,undefined);
});
test('连杀限时，受击中断，无伤每五次提示并保存个人峰值',()=>{
  const e=stage();
  for(let i=0;i<5;i++){e.t+=1;e.recordDefeatRun({});}
  assert.equal(e.fx.length,1);assert.match(e.fx[0].msg,/连破 5 · 无伤 5/);
  e.t+=2;e.recordDefeatRun({});assert.equal(e.m.series.fast,1);assert.equal(e.m.series.clean,6);
  e.breakDefeatRun();e.recordDefeatRun({part:'gun'});assert.equal(e.m.series.clean,0);
  assert.equal(e.m.series.longest,6);assert.ok(e.validSeries(e.m.series,e.t));
  assert.ok(!e.validSeries({...e.m.series,last:e.t+1},e.t));
});
test('五种精英轮廓、破碎与减弱动态',()=>{
  const e=stage();e.arcadeView={cssUnit:40};
  for(const elite of ['加固','迅捷','召集','共鸣','静默']){
    const foe={elite,hp:4,x:5,y:4};
    e.calls.length=0;e.drawEliteCrest(foe,.48);assert.equal(e.calls.length,8);
    foe.hp=0;e.drawEliteCrest(foe,.48,.2);assert.equal(e.calls.length,20);
    e.drawEliteCrest(foe,.48,.5);assert.equal(e.calls.length,20);
    e.reducedMotion.matches=true;e.drawEliteCrest(foe,.48,.1);assert.equal(e.calls.length,28);
    e.reducedMotion.matches=false;
  }
});
test('十二首领终击方向、分区色与减弱动态',()=>{
  const e=stage();
  [6,19,20,10,21,22,11,23,24,8,25,26].forEach((type,i)=>{
    e.sector=Math.floor(i/3);e.calls.length=0;
    const foe={x:7,y:3,type,finalHeading:0};
    e.drawFinalStrike(foe,.3);
    assert.equal(e.calls[0][1],e.calls[0][3]);assert.equal(e.calls.length,2+2*(4+type%5));
    e.calls.length=0;e.drawFinalStrike(foe,1);assert.equal(e.calls.length,0);
    e.reducedMotion.matches=true;e.drawFinalStrike(foe,.22);assert.equal(e.calls.length,0);e.reducedMotion.matches=false;
  });
});
test('五箭命中有独立图案，极简关闭',()=>{
  const e=stage(),burst={x:2,y:3,heading:.6};
  for(const [type,count] of Object.entries({标准:1,双生:2,重鸣:2,共振:6,静默:2})){
    e.calls.length=0;e.voyageArrow=type;e.drawArrowSignature(burst,.23,2);e.drawArrowSignature(burst,.23,0);
    assert.equal(e.calls.length,count);
  }
});
test('入口和回归页的经典脚本没有重复的全局声明',()=>{
  const path=require('node:path');
  for(const page of ['../index.html','regression.html']){
    const html=fs.readFileSync(path.resolve(__dirname,page),'utf8');
    const scripts=Array.from(html.matchAll(/<script src="([^"]+\.js)"/g),([,src])=>
      fs.readFileSync(path.resolve(__dirname,path.dirname(page),src),'utf8'));
    assert.ok(scripts.length>10);
    new vm.Script(scripts.join('\n;\n'),{filename:page});
  }
});
test('四区跃迁按出入场进度绘制，减少动态只留区标且画面随进度淡出',()=>{
  const e=stage();
  const source=fs.readFileSync(require.resolve('../scenery.js'),'utf8');
  vm.runInNewContext(source.slice(source.indexOf('function drawSectorTransit(')),e);
  for(let zone=0;zone<4;zone++){
    const draw=()=>{e.calls.length=0;e.drawSectorTransit(zone,{x:8,y:5},.5,true);return e.calls.length;};
    e.preferences.effects=2;e.reducedMotion.matches=false;
    assert.equal(draw(),12+zone*4+4*(zone+1));
    e.reducedMotion.matches=true;assert.equal(draw(),4*(zone+1));
    e.preferences.effects=0;assert.equal(draw(),0);
  }
});
test('十二首领在开场与清场分别绘制，时间区间外无干扰，关闭特效不绘制',()=>{
  const e=stage();
  e.medalRooms=Array.from({length:12},(_,i)=>i);
  e.bossStamp=(room,zone)=>({room,zone});e.snap=x=>x;
  Object.assign(e.ctx,{beginPath(){},ellipse(){},fill(){},drawImage(img){e.calls.push(img);}});
  const source=fs.readFileSync(require.resolve('../scenery.js'),'utf8');
  vm.runInNewContext(source.slice(source.indexOf('function drawBossBackdrop(')),e);
  for(const room of e.medalRooms){
    const zone=Math.floor(room/3);
    for(const enabled of [false,true]){
      e.preferences.effects=enabled?2:0;e.calls.length=0;
      e.drawBossBackdrop(room,zone,1.2);e.drawBossWreck({x:6,y:3},zone,room,.42);
      assert.equal(e.calls.length,0);
      e.drawBossBackdrop(room,zone,.5);assert.equal(e.calls[0]?.room,enabled?room:undefined);
      e.calls.length=0;e.drawBossWreck({x:6,y:3},zone,room,1);
      assert.equal(e.calls.length,enabled?2:0);
    }
  }
});

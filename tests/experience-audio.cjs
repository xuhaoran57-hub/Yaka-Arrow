// Exercise the real mixer without producing audio or changing system volume.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
function mixer(load,voyageArrow,combat=false){
  const gains=[],notes=[],buffers=[],filters=[],events={},preferences={volume:100,muted:false};
  const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(value){this.start=this.value=value;},
    setTargetAtTime(value){this.value=value;},exponentialRampToValueAtTime(value){this.value=value;}});
  const node=()=>({connect(to){this.target=to;},disconnect(){}});
  const ctx={currentTime:1,state:'running',
    createGain(){const g={...node(),gain:param()};gains.push(g);return g;},
    createBiquadFilter(){const f={...node(),frequency:param()};filters.push(f);return f;},
    createDynamicsCompressor(){return {...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}};},
    createOscillator(){
      const o={...node(),frequency:param(),start(at){this.at=at;},stop(when){this.until=when;}};
      notes.push(o);return o;
    }};
  const document={hidden:false,querySelector:()=>({setAttribute(){}}),addEventListener:(k,f)=>events[k]=f};
  const clips=[];
  if(combat)ctx.createBuffer=(channels,length,rate)=>{
    const data=new Float32Array(length),clip={channels,rate,data,getChannelData:()=>data};
    clips.push(clip);return clip;
  };
  if(load || combat)ctx.createBufferSource=()=>{
    const src={...node(),playbackRate:param(),start(at,offset){this.at=at;this.offset=offset;},stop(when){this.until=when;}};
    buffers.push(src);return src;
  };
  document.currentScript={src:'file:///release/music.js'};
  const player=load?readFileSync(require.resolve('../music.js'),'utf8')+
    '\nconst make=gameMusic.create;gameMusic.create=(ctx,levels)=>make(ctx,levels,load);\n':'';
  const source=readFileSync(require.resolve('../sound.js'),'utf8');
  const bank=combat?['art/arcade/combat-sfx','combat-sound'].map(name=>readFileSync(require.resolve('../'+name+'.js'),'utf8')).join('\n'):'';
  const sound=vm.runInNewContext(player+bank+source+'\nsound',{atob,document,preferences,load,URL,voyageArrow,AudioContext:function(){return ctx;}});
  events.keydown();
  return {sound,document,preferences,events,ctx,notes,filters,gains,buffers,clips};
}

test('战斗音效离线解包一次，首尾归零，每段都有余量，走同一个总音量',()=>{
  const {sound,clips,gains,buffers,preferences,events,document,ctx}=mixer(null,null,true);
  events.pointerdown();events.pointerup();
  assert.equal(clips.length,31);
  for(const {channels,rate,data} of clips){
    assert.equal(channels,1);assert.equal(rate,24000);
    assert.equal(data[0],0);assert.equal(data.at(-1),0);
    const peak=data.reduce((n,v)=>Math.max(n,Math.abs(v)),0);
    assert.ok(peak>.3 && peak<.9);
  }
  preferences.volume=50;sound.applyPreferences();sound.effect('blast');
  assert.equal(gains[0].gain.value,.13);assert.equal(buffers[0].target.target,gains[0]);
  preferences.muted=true;sound.applyPreferences();sound.effect('snow');
  assert.ok(buffers[0].until<=ctx.currentTime+.03);assert.equal(buffers.length,1);
  preferences.muted=false;sound.applyPreferences();sound.effect('blast');
  assert.equal(buffers[1].buffer,buffers[0].buffer);
  document.hidden=true;events.visibilitychange();sound.effect('scrap');
  assert.ok(buffers[1].until);assert.equal(buffers.length,2);
});

test('同帧连锁限流，优先留住复活与预警，跳过演出只停该段',()=>{
  const {sound,buffers,ctx}=mixer(null,null,true);
  const active=()=>buffers.filter(b=>!b.until);
  for(let i=0;i<300;i++)sound.effect('scrap');
  assert.equal(buffers.length,1);
  for(const k of ['split','beat','duet','turn','minor'])sound.effect(k);
  assert.equal(active().length,4);
  sound.effect('relic',{id:'ember'});const rescue=buffers.at(-1);
  for(const k of ['plate','shield','elite','blast','armed','charge','cut','jet','rail'])sound.effect(k);
  assert.equal(active().length,8);assert.ok(active().includes(rescue));
  const rail=buffers.at(-1);sound.stopEffects('scene');
  assert.ok(rail.until);assert.ok(active().includes(rescue));
  sound.stopEffects();assert.equal(active().length,0);
  ctx.currentTime+=.25;
  sound.effect('slam',{success:true});
  assert.equal(active().length,2);
  const finished=active();
  for(const source of finished)source.onended();
  sound.stopEffects();assert.ok(finished.every(source=>!source.until));
});

test('开门时保留刚刚生效的奖励提示，清理预警和冲锋，暂停则全部停掉',()=>{
  const {sound,buffers}=mixer(null,null,true);
  sound.effect('relic',{id:'compass'});
  sound.effect('rush');sound.effect('armed');sound.stopEffects('battle');
  assert.deepEqual(buffers.map(b=>!!b.until),[false,true,true]);
  sound.stopEffects();assert.ok(buffers.every(b=>b.until));
  sound.effect('charge');sound.stopEffects('charge');
  assert.ok(buffers.at(-1).until);
});

test('换相引入新声部，濒危时压低配乐，终局、暂停与切场独立',()=>{
  const {sound,document,events,ctx,notes,gains,filters}=mixer();
  const phase=(second=false,danger=false,finale=false)=>sound.updateMusic(true,true,false,false,finale,0,true,second,danger);
  phase();
  const levels=()=>gains.slice(1,6).map(g=>g.gain.value);
  assert.deepEqual(levels(),[1,1,1,0,0]);
  ctx.currentTime+=.23;phase(true);
  assert.deepEqual(levels(),[1,1,1,0,1]);
  assert.ok(notes.some(o=>o.target.target===gains[5]));
  phase(true,true);assert.deepEqual(levels(),[.36,1,1,0,0]);
  phase(true,true,true);assert.deepEqual(levels(),[.025,1,1,0,0]);
  sound.updateMusic(true,false,false,true,false,2);
  assert.equal(filters[0].frequency.value,450);assert.deepEqual(levels(),[1,1,0,0,0]);
  document.hidden=true;events.visibilitychange();
  assert.equal(gains[1].gain.value,0);assert.ok(notes.every(o=>o.until<=ctx.currentTime+.04));
  document.hidden=false;phase();assert.equal(filters[0].frequency.value,4200);
  sound.updateMusic(false);assert.equal(gains[1].gain.value,0);
});

test('连穿升调、三连接箭、音量与静音',()=>{
  const {sound,notes,gains,preferences}=mixer();
  sound.pierce(2,false);sound.pierce(3,true);
  assert.equal(notes.length,3);
  assert.ok(notes[0].at<notes[1].at && notes[0].frequency.start<notes[1].frequency.start);
  const pitches=['chord','chord2','chord3'].map(id=>{sound.play(id);return notes.at(-1).frequency.value;});
  assert.ok(pitches[0]<pitches[1] && pitches[1]<pitches[2]);
  for(const [cue,size] of [['precision1',1],['precision2',2],['precision3',3],['graze',1]]){
    const before=notes.length;sound.play(cue);assert.equal(notes.length-before,size);
  }
  for(const cue of ['award','event','eventAlarm','shield']){
    const before=notes.length;sound.play(cue);assert.ok(notes.length>=before+2);
  }
  preferences.volume=50;sound.applyPreferences();assert.equal(gains[0].gain.value,.13);
  preferences.muted=true;sound.applyPreferences();assert.equal(gains[0].gain.value,0);
  const count=notes.length;sound.pierce(4,true);sound.play('chord');sound.updateMusic(true,true);
  assert.equal(notes.length,count);
});

function fixture(id){
  const loop=!['victory','loss'].includes(id);
  const size=id==='boss'?4:!loop || id==='menu'?1:3;
  return {duration:loop?40:8,loop,parts:Array.from({length:size},()=>({offset:loop?.18:0,buffer:id}))};
}

test('同轨切层不停拍，暂停按原位置续播，配乐音量独立于提示音',async()=>{
  const {sound,ctx,gains,buffers,preferences,filters,notes}=mixer(async id=>fixture(id));
  const update=(chain=false,muffled=false,finale=false,danger=false)=>
    sound.updateMusic(true,true,chain,muffled,finale,3,true,true,danger);
  update();await Promise.resolve();update();
  assert.equal(buffers.length,4);
  assert.ok(buffers.every(b=>b.buffer==='boss' && b.at===1.018 && b.loop && b.loopStart===.18 && b.loopEnd===40.18));
  const levels=()=>gains.slice(1,6).map(g=>g.gain.value);
  assert.deepEqual(levels(),[1,1,1,0,1]);
  ctx.currentTime=44.018;
  update(true,true);
  assert.equal(filters[0].frequency.value,450);
  assert.deepEqual(levels(),[1,1,1,1,1]);
  update(true,false,false,true);assert.deepEqual(levels(),[.36,1,1,1,0]);
  update(false,true,true);assert.deepEqual(levels(),[.025,1,1,0,0]);
  assert.equal(buffers.length,4);
  sound.stopMusic();
  assert.ok(buffers.every(b=>b.until<=ctx.currentTime+.04));
  ctx.currentTime+=12;preferences.musicVolume=65;update();
  assert.deepEqual(levels(),[.65,1,1,0,1]);
  assert.ok(buffers.length===8 && buffers.slice(4).every(b=>Math.abs(b.offset-3.18)<1e-6));
  assert.equal(notes.length,0);
  preferences.musicVolume=0;update();sound.play('catch');
  assert.equal(gains[1].gain.value,0);assert.equal(notes.length,1);
});

test('切场取消过期加载，退到后台期间不启动，结算播完不重复',async()=>{
  const pending={};
  const {sound,document,events,buffers}=mixer(id=>new Promise(resolve=>{pending[id]=resolve;}));
  const scene=id=>sound.updateMusic(true,false,false,false,false,0,false,false,false,id);
  scene('menu');scene('inner');document.hidden=true;events.visibilitychange();
  pending.inner(fixture('inner'));pending.menu(fixture('menu'));await Promise.resolve();
  scene('inner');assert.equal(buffers.length,0);document.hidden=false;scene('inner');
  assert.deepEqual(buffers.map(b=>b.buffer),['inner','inner','inner']);
  for(const id of ['victory','loss']){
    scene(id);pending[id](fixture(id));await Promise.resolve();scene(id);
    const last=buffers.at(-1);
    assert.equal(last.buffer,id);assert.equal(last.loop,false);
    last.onended();assert.equal(scene(id),'ended');assert.equal(buffers.at(-1),last);
    sound.stopMusic();scene(id);assert.equal(buffers.at(-1),last);
  }
});

test('资源失败保留合成器，后续星区重新使用分轨',async()=>{
  const {sound,notes,buffers}=mixer(async id=>id==='outer'?null:fixture(id));
  const zone=i=>sound.updateMusic(true,true,false,false,false,i);
  zone(0);await Promise.resolve();zone(0);
  assert.ok(notes.length>0);assert.equal(buffers.length,0);
  zone(1);await Promise.resolve();zone(1);
  assert.ok(notes.every(n=>n.until<=1.04));
  assert.deepEqual(buffers.map(b=>b.buffer),['dock','dock','dock']);
});

test('缺少结算资源时短提示只播放一次并跟随配乐音量',async()=>{
  const {sound,notes,gains,preferences}=mixer(async()=>null);
  const loss=()=>sound.updateMusic(true,false,false,false,false,0,false,false,false,'loss');
  loss();await Promise.resolve();loss();assert.equal(notes.length,2);
  preferences.musicVolume=45;loss();assert.equal(gains[1].gain.value,.45);
  sound.stopMusic();loss();assert.equal(notes.length,2);
});

test('弱网待切曲保留旧轨，真正就绪再交叉淡化，取消时不重启',async()=>{
  let complete;
  const {sound,ctx,buffers,notes}=mixer(id=>id==='outer'?new Promise(r=>complete=r):Promise.resolve(fixture(id)));
  const scene=id=>sound.updateMusic(true,false,false,false,false,0,false,false,false,id);
  scene('menu');await Promise.resolve();scene('menu');
  ctx.currentTime=3;scene('outer');ctx.currentTime=4;scene('menu');
  assert.equal(buffers.length,1);
  scene('outer');ctx.currentTime=6;scene('outer');
  assert.equal(buffers[0].until,undefined);
  complete(fixture('outer'));await Promise.resolve();scene('outer');
  assert.equal(buffers.length,4);assert.ok(buffers[0].until>buffers[1].at);
  assert.equal(notes.length,0);
});

test('冷启动慢加载时先用合成器，超时结算不补播',async()=>{
  const pending={},load=id=>new Promise(r=>pending[id]=r);
  const {sound,ctx,notes,buffers}=mixer(load);
  const scene=id=>sound.updateMusic(true,false,false,false,false,0,false,false,false,id);
  scene('outer');ctx.currentTime+=1;scene('outer');assert.ok(notes.length);
  pending.outer(fixture('outer'));await Promise.resolve();scene('outer');
  assert.ok(notes.every(o=>o.until<=2.04));
  scene('loss');ctx.currentTime+=.5;scene('loss');pending.loss(fixture('loss'));
  await Promise.resolve();scene('loss');assert.equal(buffers.length,3);
});

test('终局返回训练只切配乐，不污染星区',()=>{
  const js=readFileSync(require.resolve('../game.js'),'utf8');
  const routes=[];
  const ctx={phase:'play',training:{step:0},sector:3,a:{hops:0},twinArrow:null,p:{hp:6},encounter:null,boss:null,
    inSilenceField:()=>false,isFinalCore:()=>false,sound:{updateMusic(...args){routes.push(args[5]);}}};
  const tick=vm.runInNewContext(js.slice(js.indexOf('function updateSceneMusic()'),js.indexOf('function frame(now)'))+'\nupdateSceneMusic',ctx);
  tick();ctx.training=null;tick();assert.deepEqual(routes,[0,3]);
});

test('配乐诊断按声道与采样数统计，暂停不重复计入',async()=>{
  const {sound,preferences}=mixer(async id=>id==='menu'?{duration:16,loop:true,parts:[
    {offset:0,buffer:{length:524288,numberOfChannels:2}}]}:null);
  preferences.musicVolume=75;
  const scene=id=>sound.updateMusic(true,false,false,false,false,0,false,false,false,id);
  scene('menu');await Promise.resolve();scene('menu');sound.stopMusic();
  assert.match(sound.musicDiagnostics(),/星港微光 · 已载入 \d+ 毫秒 · 已解码音频约 4.0 MiB/);
  scene('boss');await Promise.resolve();scene('boss');assert.match(sound.musicDiagnostics(),/回退/);
});
test('五箭起音不同，静音不发声',()=>{
  const tones=new Set();
  for(const type of ['标准','双生','重鸣','共振','静默']){
    const {sound,preferences,notes}=mixer(null,type);
    sound.play('launch');tones.add(notes[0].frequency.start);
    const count=notes.length;preferences.muted=true;sound.play('launch');assert.equal(notes.length,count);
  }
  assert.equal(tones.size,5);
});
test('播放器进度来自音频时钟，跨循环、暂停、继续与慢速结算试听',async()=>{
  const pending={};
  const {sound,ctx}=mixer(id=>new Promise(resolve=>{pending[id]=resolve;}));
  const scene=id=>sound.updateMusic(true,false,false,false,false,0,false,false,false,id,true);
  scene('menu');pending.menu(fixture('menu'));await Promise.resolve();scene('menu');
  ctx.currentTime=44.018;assert.ok(Math.abs(sound.musicPosition().elapsed-3)<1e-6);
  sound.stopMusic();ctx.currentTime+=7;assert.ok(Math.abs(sound.musicPosition().elapsed-3)<1e-6);
  scene('menu');ctx.currentTime+=1.018;assert.ok(Math.abs(sound.musicPosition().elapsed-4)<1e-6);
  scene('victory');ctx.currentTime+=1;scene('victory');pending.victory(fixture('victory'));
  await Promise.resolve();assert.equal(scene('victory'),'ready');
  assert.equal(sound.musicPosition().duration,8);assert.equal(sound.musicPosition().elapsed,0);
});

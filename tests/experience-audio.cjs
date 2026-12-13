// Exercise the real mixer without producing audio or changing system volume.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
function mixer(){
  const gains=[],notes=[],filters=[],events={},preferences={volume:100,muted:false};
  const param=()=>({value:0,setValueAtTime(value){this.start=this.value=value;},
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
  const source=readFileSync(require.resolve('../sound.js'),'utf8');
  const sound=vm.runInNewContext(source+'\nsound',{document,preferences,AudioContext:function(){return ctx;}});
  events.keydown();
  return {sound,document,preferences,events,ctx,notes,filters,gains};
}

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

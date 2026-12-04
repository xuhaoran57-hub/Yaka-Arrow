// Whistle phrases guide the arrow; short metallic transients mark physical contact.
const sound = (() => {
 let context,master,lastStrike=-1,strikeIndex=0,metalClick;
 const button=document.querySelector('#sound');
 function gain(){return preferences.muted?0:.26*preferences.volume/100;}
 function applyPreferences(){
  button.textContent=preferences.muted?'声音 · 关':'声音 · 开';
  button.setAttribute('aria-pressed',String(!preferences.muted));
  if(master)master.gain.setTargetAtTime(gain(),context.currentTime,.012);
 }
 function unlock(){
  if(!gain())return;
  try{
   if(!context){context=new AudioContext();master=context.createGain();master.gain.value=gain();master.connect(context.destination)}
   if(context.state==='suspended')context.resume().catch(()=>{})
  }catch{}
 }
 for(const event of ['pointerdown','keydown'])document.addEventListener(event,unlock,{capture:true});
 function preview(){unlock();play('catch');}
 button.onclick=()=>{changePreferences({muted:!preferences.muted});preview();};
 applyPreferences();
 const cues={
  hatch:[[285,385,.11],[490,650,.13,.10]],
  launch:[[860,1250,.16],[1190,1330,.10,.12]],recall:[[1190,615,.21]],catch:[[440,440,.095]],
  chord:[[523.25,523.25,.18],[659.25,659.25,.2],[783.99,783.99,.24]],
  swap:[[510,950,.08],[950,510,.10,.055]],
  pillar:[[659,784,.1],[988,1046,.16,.055]],
  legend:[[523.25,659.25,.09],[783.99,783.99,.12,.085],[1046.5,1318.5,.28,.18]],
  knot:[[830,460,.09],[620,310,.13,.065]],cut:[[900,330,.09],[1260,620,.12,.035]],
  hurt:[[130,62,.24]],warn:[[310,310,.13],[465,465,.15,.14]],
  wave:[[165,250,.17]],clear:[[330,330,.17],[440,440,.22,.12],[550,550,.32,.24]],
  loss:[[220,180,.27],[147,98,.4,.21]],victory:[[330,440,.3],[550,660,.32,.16],[880,880,.55,.35]],
  open:[[520,780,.12],[780,1040,.14,.08]],coin:[[1320,1760,.07],[1760,2093,.09,.05]]
 };
 function tone(start,lo,hi,len,volume,type){
  const osc=context.createOscillator(),env=context.createGain();
  osc.type=type;osc.frequency.setValueAtTime(lo,start);
  osc.frequency.exponentialRampToValueAtTime(hi,start+len);
  env.gain.setValueAtTime(.0001,start);
  env.gain.exponentialRampToValueAtTime(volume,start+Math.min(.005,len/4));
  env.gain.exponentialRampToValueAtTime(.0001,start+len);
  osc.connect(env);env.connect(master);osc.start(start);osc.stop(start+len+.005);
  osc.onended=()=>{osc.disconnect();env.disconnect()}
 }
 function play(id){
  if(!gain()||!context||context.state!=='running')return;
  const at=context.currentTime,type=['hurt','wave','recall','launch'].includes(id)?'sine':'triangle';
  for(const [lo,hi,len,delay=0] of cues[id])tone(at+delay,lo,hi,len,.32,type)
 }
 const pentatonic=[0,2,4,7,9];
 function hop(count,energy){
  if(!gain()||!context||context.state!=='running')return;
  const step=Math.min(count-1,14);
  const semitone=pentatonic[step%5]+12*Math.floor(step/5);
  const pitch=330*2**(semitone/12), at=context.currentTime;
  tone(at,pitch*.97,pitch,.10,.30,'sine');
  if(energy>=6)tone(at,pitch*2,pitch*2,.075,.10,'triangle');
 }
 function strike(kind){
  if(!gain()||!context||context.state!=='running')return;
  const at=context.currentTime;
  // One transient for a cluster of simultaneous contacts. Effects still render on each target.
  if(at-lastStrike<.03)return;
  lastStrike=at;
  const boosted=kind==='boost', pitch=(kind==='return'?.84:boosted?1.19:1)*[1,1.045,.965,1.075][strikeIndex++%4];
  if(!metalClick){
   const count=Math.ceil(context.sampleRate*.028);
   metalClick=context.createBuffer(1,count,context.sampleRate);
   const samples=metalClick.getChannelData(0);
   let previous=0;
   for(let i=0;i<count;i++){
    const noise=Math.random()*2-1;
    samples[i]=(noise-previous)*.37*Math.exp(-5*i/count);
    previous=noise
   }
  }
  const click=context.createBufferSource();click.buffer=metalClick;
  click.playbackRate.value=pitch;click.connect(master);click.start(at);
  click.onended=()=>click.disconnect();
  tone(at,640*pitch,210*pitch,.052,.32,'triangle');
  tone(at+.003,1730*pitch,1120*pitch,boosted?.14:.086,.36,'sine');
  if(boosted)tone(at+.025,2240,2680,.105,.17,'sine')
 }
 return {play,hop,strike,applyPreferences,preview}
})();

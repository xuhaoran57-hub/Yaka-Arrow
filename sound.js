// Whistle phrases guide the arrow; short metallic transients mark physical contact.
const sound = (() => {
 let context,master,lastStrike=-1,strikeIndex=0,metalClick;
 let musicBus,musicFilter,layers,musicMode='',nextBeat=0,beat=0,noiseBuffer;
 const musicNotes=new Set();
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
  coin:[[1320,1760,.07],[1760,2093,.09,.05]]
 };
 function tone(start,lo,hi,len,volume,type,dest=master,attack=.005){
  const osc=context.createOscillator(),env=context.createGain();
  osc.type=type;osc.frequency.setValueAtTime(lo,start);
  osc.frequency.exponentialRampToValueAtTime(hi,start+len);
  env.gain.setValueAtTime(.0001,start);
  env.gain.exponentialRampToValueAtTime(volume,start+Math.min(attack,len/3));
  env.gain.exponentialRampToValueAtTime(.0001,start+len);
  osc.connect(env);env.connect(dest);osc.start(start);osc.stop(start+len+.005);
  if(dest!==master)musicNotes.add(osc);
  osc.onended=()=>{musicNotes.delete(osc);osc.disconnect();env.disconnect()}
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
  const flute=outfit.voice==='木笛';
  tone(at,pitch*.97,pitch,flute?.14:.10,.30,flute?'triangle':'sine');
  if(outfit.voice==='晶铃')tone(at,pitch*2.5,pitch*2.5,.18,.075,'sine');
  if(outfit.voice==='归航和声')tone(at+.035,pitch*1.5,pitch*1.5,.16,.10,'triangle');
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
 const doorPhrases={
  launch:[[330,495,.16,0],[660,880,.19,.09]],
  battle:[[520,780,.12,0],[780,1040,.14,.08]],
  elite:[[122,66,.24,0],[365,152,.13,.015]],
  boss:[[79,44,.16,0],[93,45,.23,.17]],
  event:[[410,385,.08,0],[610,423,.11,.13]],
  shop:[[988,988,.22,0],[1480,1480,.26,.095]],
  repair:[[206,103,.14,0]],challenge:[[1600,720,.025,0],[1340,650,.025,.19]],
  prep:[[329.6,329.6,.28,0],[493.9,493.9,.24,.1]],warp:[[294,587,.20,0],[740,1480,.27,.12]]
 };
 function air(at,length,frequency){
  if(!noiseBuffer){
   noiseBuffer=context.createBuffer(1,Math.ceil(context.sampleRate*.35),context.sampleRate);
   const data=noiseBuffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),env=context.createGain();
  source.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.9;
  env.gain.setValueAtTime(.25,at);env.gain.exponentialRampToValueAtTime(.001,at+length);
  source.connect(filter);filter.connect(env);env.connect(master);source.start(at);source.stop(at+length);
  source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect();};
 }
 function doors(kinds){
  if(!gain() || context?.state!=='running')return;
  [...new Set(kinds)].forEach((kind,i)=>{
   const at=context.currentTime+i*.38,phrase=doorPhrases[kind]??doorPhrases.battle;
   if(kind==='noise'){air(at,.23,1900);return;}
   for(const [lo,hi,len,delay] of phrase)tone(at+delay,lo,hi,len,.28,kind==='elite'?'triangle':'sine');
   if(kind==='event' || kind==='repair')air(at,kind==='repair'?.3:.16,kind==='repair'?1350:3100);
  });
 }
 function stopMusic(){
  if(!musicMode)return;
  musicMode='';const now=context.currentTime;
  musicBus.gain.setTargetAtTime(0,now,.015);
  for(const note of musicNotes)try{note.stop(now+.04);}catch{}
  nextBeat=0;beat=0;
 }
 function updateMusic(active,fight,chain,muffled,finale){
  if(!active || document.hidden || !gain() || context?.state!=='running'){stopMusic();return;}
  if(!layers){
   musicBus=context.createGain();musicFilter=context.createBiquadFilter();musicFilter.type='lowpass';
   musicFilter.connect(musicBus);musicBus.connect(master);
   layers=Array.from({length:3},()=>{const layer=context.createGain();layer.gain.value=0;layer.connect(musicFilter);return layer;});
  }
  const now=context.currentTime,mode=[fight,chain,muffled,finale].join('/');
  if(mode!==musicMode){
   musicMode=mode;
   musicBus.gain.setTargetAtTime(finale?.025:1,now,.10);
   musicFilter.frequency.setTargetAtTime(muffled?450:4200,now,.10);
   [1,Number(fight),Number(chain)].forEach((level,i)=>layers[i].gain.setTargetAtTime(level,now,.12));
  }
  if(nextBeat<now-.15)nextBeat=now;
  const sequence=[0,3,1,2],roots=[130.81,146.83,164.81,110];
  while(nextBeat<=now+.09){
   const base=roots[sequence[Math.floor(beat/8)%4]],at=Math.max(now,nextBeat);
   if(beat%8===0){
    tone(at,base,base,2.2,.13,'sine',layers[0],.32);
    tone(at,base*1.5,base*1.5,1.9,.075,'sine',layers[0],.3);
   }
   if(fight && beat%2===0)tone(at,beat%4?220:105,beat%4?90:46,.12,.16,'triangle',layers[1]);
   if(chain)tone(at,base*[2,2.5,3,3.33,2.5,3,4,3][beat%8],base*2,.18,.13,'sine',layers[2],.018);
   nextBeat=at+.3;beat=(beat+1)%32;
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();});
 return {play,hop,strike,doors,updateMusic,stopMusic,applyPreferences,preview}
})();

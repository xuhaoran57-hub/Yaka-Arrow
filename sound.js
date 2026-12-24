// Whistle phrases guide the arrow; short metallic transients mark physical contact.
const sound = (() => {
 let context,master,lastStrike=-1,strikeIndex=0,metalClick,effects;
 let musicBus,musicFilter,layers,player,musicMode='',fallbackEnding='',nextBeat=0,beat=0,noiseBuffer;
 const musicNotes=new Set();
 const button=document.querySelector('#sound');
 function gain(){return preferences.muted?0:.26*preferences.volume/100;}
 function applyPreferences(){
  button.textContent=preferences.muted?'声音 · 关':'声音 · 开';
  button.setAttribute('aria-pressed',String(!preferences.muted));
  if(master)master.gain.setTargetAtTime(gain(),context.currentTime,.012);
  if(!gain())stopEffects();
 }
 function unlock(){
  if(!gain())return;
  try{
   if(!context){
    context=new AudioContext();master=context.createGain();master.gain.value=gain();
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-9;limiter.knee.value=5;limiter.ratio.value=12;
    limiter.attack.value=.003;limiter.release.value=.12;
    master.connect(limiter);limiter.connect(context.destination);
    if(typeof createCombatSounds==='function' && typeof combatSoundBank!=='undefined'){
      try{effects=createCombatSounds(context,master,combatSoundBank);}catch{/* Keep legacy audio available. */}
    }
   }
   if(context.state==='suspended')context.resume().catch(()=>{})
  }catch{}
 }
 for(const event of ['pointerdown','pointerup','keydown'])document.addEventListener(event,unlock,{capture:true});
 const legacyEffects={knot:'knot',cut:'cut',block:'armor',phase:'warn',charge:'warn',drop:'warn',cable:'warn'};
 function effect(id,detail){
  if(!gain() || document.hidden || context?.state!=='running')return false;
  if(!effects){if(legacyEffects[id])play(legacyEffects[id]);return false;}
  return effects.play(id,detail);
 }
 function stopEffects(group){effects?.stop(group);}
 function preview(){unlock();play('catch');}
 button.onclick=()=>{changePreferences({muted:!preferences.muted});preview();};
 applyPreferences();
 const cues={
  chainTier1:[[659,988,.09]],chainTier2:[[659,988,.09],[988,1319,.1,.052]],
  chainTier3:[[784,1175,.12],[1175,1568,.1,.055],[1568,1976,.13,.115]],
  chainTier4:[[988,1480,.14],[1480,1976,.1,.055],[1976,2349,.12,.11],[2349,2637,.15,.17]],
  precision1:[[523,784,.10]],precision2:[[659,988,.10],[988,1175,.08,.065]],
  precision3:[[784,1175,.1],[1046,1318,.09,.06],[1318,1568,.12,.12]],
  graze:[[590,1320,.09]],
  hatch:[[285,385,.11],[490,650,.13,.10]],
  launch:[[860,1250,.16],[1190,1330,.10,.12]],recall:[[1190,615,.21]],catch:[[440,440,.095]],
  chord:[[523.25,523.25,.18],[659.25,659.25,.2],[783.99,783.99,.24]],
  chord2:[[659,659,.16],[784,784,.2],[1046,1046,.22,.025]],
  chord3:[[784,784,.21],[1046,1046,.25,.035],[1318,1568,.26,.075]],
  lastBeat:[[1175,988,.065],[1568,1760,.13,.05]],
  armor:[[180,77,.13],[1120,465,.10,.02]],
  shield:[[1046,523,.075],[1568,392,.14,.025]],
  link:[[659,659,.10],[988,988,.12,.075],[1318,1318,.22,.145]],
  award:[[392,392,.12],[587,587,.17,.05],[784,784,.24,.10],[1175,1568,.25,.16]],
  event:[[392,523,.095],[784,659,.13,.105]],
  eventAlarm:[[294,220,.12],[349,247,.14,.11]],
  swap:[[510,950,.08],[950,510,.10,.055]],
  align:[[659,784,.075],[988,988,.09,.055]],sweep:[[784,1046,.12],[1175,1568,.14,.067]],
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
 const launches={
  标准:cues.launch,
  双生:[[720,1050,.12],[930,1420,.125,.027],[1340,1650,.08,.08]],
  重鸣:[[245,490,.21],[368,736,.15,.046]],
  共振:[[554,831,.14],[831,1246,.16,.043],[1108,1662,.12,.084]],
  静默:[[1640,680,.105]]
 };
 function play(id){
  if(!gain()||!context||context.state!=='running')return;
  const at=context.currentTime,type=['hurt','wave','recall','launch'].includes(id)?'sine':'triangle';
  const arrow=id==='launch' && typeof voyageArrow!=='undefined'?voyageArrow:null;
  const phrase=launches[arrow]??cues[id];
  const volume=arrow==='静默' ? .14 : arrow && phrase.length>2 ? .23 : .32;
  for(const [lo,hi,len,delay=0] of phrase)tone(at+delay,lo,hi,len,volume,arrow==='重鸣'?'triangle':type);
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
 let lastPierce=-1;
 function pierce(count,finish){
  if(!gain() || context?.state!=='running')return;
  const now=context.currentTime;
  if(lastPierce>now+.08)return;
  const at=lastPierce=Math.max(now,lastPierce+.033);
  const pitch=494*2**([0,3,5,7,10,12][Math.min(5,count-2)]/12);
  tone(at,pitch,pitch*1.03,.105,.18,'triangle');
  if(finish)tone(at+.025,pitch*1.5,pitch*2,.15,.13,'sine');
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
 function stopNotes(){
  for(const note of musicNotes)try{note.stop(context.currentTime+.04);}catch{}
  nextBeat=0;beat=0;
 }
 function stopMusic(){
  if(!musicMode)return;
  musicMode='';
  musicBus.gain.setTargetAtTime(0,context.currentTime,.015);
  player?.stop();
  stopNotes();
 }
 const scores=[
  {pulse:.3,roots:[130.81,110,146.83,164.81],notes:[2,0,3,0,2.5,0,3,4]},
  {pulse:.27,roots:[110,146.83,130.81,98],notes:[2,0,1.5,2,0,3,0,1.5]},
  {pulse:.32,roots:[146.83,174.61,130.81,110],notes:[3,0,0,2.4,2,3,0,0]},
  {pulse:.34,roots:[110,130.81,98,82.41],notes:[4,0,3,0,0,2,0,0]},
  {pulse:.235,roots:[98,98,116.54,110],notes:[2,3,0,2,2.4,0,3,1.5]}
 ];
 function updateMusic(active,fight,chain,muffled,finale,zone=0,bossFight=false,secondPhase=false,danger=false,override='',audition=false){
  const volume=(preferences.musicVolume??100)/100;
  if(!active || document.hidden || !gain() || !volume || context?.state!=='running'){stopMusic();return;}
  if(!layers){
   musicBus=context.createGain();musicFilter=context.createBiquadFilter();musicFilter.type='lowpass';
   musicFilter.connect(musicBus);musicBus.connect(master);
   layers=Array.from({length:4},()=>{const layer=context.createGain();layer.gain.value=0;layer.connect(musicFilter);return layer;});
   if(typeof gameMusic!=='undefined' && context.createBufferSource)player=gameMusic.create(context,layers);
  }
  const id=override || (bossFight?'boss':player?gameMusic.zones[zone]??'outer':'outer');
  const status=player?.update(id,audition)??'failed',sampled=status!=='failed' && status!=='waiting';
  const ending=id==='loss' || id==='victory';
  const accent=bossFight && secondPhase && !danger && !finale;
  const now=context.currentTime,mode=[id,sampled,volume,audition,fight,chain,muffled,finale,zone,bossFight,accent,danger].join('/');
  if(mode!==musicMode){
   musicMode=mode;
   musicBus.gain.setTargetAtTime(volume*(finale?.025:danger?.36:1),now,.10);
   musicFilter.frequency.setTargetAtTime(muffled?450:sampled?13500:4200,now,.10);
   [1,Number(fight),Number(chain),Number(accent)].forEach((level,i)=>layers[i].gain.setTargetAtTime(audition?1:level,now,.12));
   if((sampled || ending) && nextBeat)stopNotes();
   if(fallbackEnding && fallbackEnding!==id){stopNotes();fallbackEnding='';}
   if(!sampled && ending && !audition && fallbackEnding!==id){
    fallbackEnding=id;
    for(const [lo,hi,len,delay=0] of cues[id])tone(now+delay,lo,hi,len,.32,'triangle',layers[0]);
   }
  }
  if(sampled || audition || ending)return status;
  // The original synthesizer remains playable when assets or the MP3 decoder are unavailable.
  if(nextBeat<now-.15)nextBeat=now;
  const score=scores[bossFight?4:zone]??scores[0];
  while(nextBeat<=now+.09){
   const base=score.roots[Math.floor(beat/8)%4],at=Math.max(now,nextBeat);
   const note=base*score.notes[beat%8];
   if(note && !chain)tone(at,note,note,.28,fight?.048:.032,zone===1 || bossFight?'triangle':'sine',layers[0],.018);
   if(beat%8===0){
    tone(at,base,base,2.2,.13,'sine',layers[0],.32);
    tone(at,base*1.5,base*1.5,1.9,.075,'sine',layers[0],.3);
   }
   if(fight && beat%2===0)tone(at,beat%4?220:105,beat%4?90:46,.12,.16,'triangle',layers[1]);
   if(chain)tone(at,base*[2,2.5,3,3.33,2.5,3,4,3][beat%8],base*2,.18,.13,'sine',layers[2],.018);
   if(accent && beat%2)tone(at,base*[2,3,2.5,4][(beat>>1)%4],base*1.5,.17,.09,'triangle',layers[3]);
   nextBeat=at+score.pulse;beat=(beat+1)%32;
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopEffects();stopMusic();}});
 function musicDiagnostics(){
  if(!gain() || !preferences.musicVolume)return '配乐已关闭';
  const info=player?.diagnostics();
  if(!info)return context?'配乐 · 合成器或等待载入':'配乐尚未启用';
  const state=({ready:'已载入',loading:'载入中',failed:'合成器回退',ended:'已播完'})[info.status];
  return '配乐 · '+info.title+' · '+state+(info.ms==null?'':' '+info.ms+' 毫秒')+
    ' · 已解码音频约 '+(info.bytes/1048576).toFixed(1)+' MiB';
 }
 return {play,effect,stopEffects,unlock,hop,pierce,strike,doors,updateMusic,stopMusic,applyPreferences,preview,musicDiagnostics,
   musicPosition:()=>player?.position()}
})();

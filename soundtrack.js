// Collect at the encounter boundary, even when the mixer is muted. Browsing
// this player never awards a track or changes the active voyage.
const soundtrack=(()=>{
  const tracks=Object.keys(gameMusic.titles),chooser=$('#option-track');
  const conditions=['进入主菜单','进入外环','进入船坞','进入内核','进入终局','初遇首领','击破首领或返航','战败结算'];
  const labels=new Map(Array.from(chooser.options,o=>[o.value,o.textContent]));
  const box=reportNode('section','soundtrack');
  box.setAttribute('aria-label','原声播放器');$('#track-row').after(box);
  const heading=reportNode('div','soundtrack-heading'),total=reportNode('strong',''),caption=reportNode('span','');
  const bar=reportNode('progress',''),clock=reportNode('span','track-time');
  bar.setAttribute('aria-label','播放进度');bar.max=1;bar.value=0;
  const controls=reportNode('div','track-controls');
  const button=(label,fn)=>{
    const b=reportNode('button','',label);
    b.type='button';b.onclick=fn;controls.append(b);return b;
  };
  const prev=button('上一首',()=>step(-1));
  const toggle=button('播放',()=>{
    if(!musicPreview){select('menu');return;}
    musicPreviewPaused=!musicPreviewPaused;
    if(musicPreviewPaused)sound.stopMusic();
    tick(true);
  });
  const next=button('下一首',()=>step(1));
  const follow=button('跟随场景',()=>select(''));
  heading.append(total,caption);controls.append(clock);box.append(heading,bar,controls);
  function collected(){
    const found=new Set(['menu']);
    if(!archiveEnabled)return found;
    for(const id of tracks)if(archiveFacts.has('soundtrack/'+id))found.add(id);
    // Recover unlocks with independent evidence from saves predating the player.
    for(const entry of meta.journal??[]){
      if(entry.comparison!==undefined)continue;
      entry.trails.forEach((trail,i)=>{if(trail.length)found.add(gameMusic.zones[voyageOrder(entry.bossRulesVersion)[i]]);});
      found.add(entry.won?'victory':'loss');
    }
    gameMusic.zones.forEach((id,i)=>{
      if(archiveFacts.has('sector/'+i)){found.add(id);found.add('victory');found.add('boss');}
    });
    if([...archiveFacts].some(key=>/^(boss-phase|phase)\//.test(key)))found.add('boss');
    return found;
  }
  let found=new Set(),last=-1;
  function refresh(hidden){
    box.hidden=hidden;
    if(hidden)return;
    found=collected();
    total.textContent=archiveEnabled?'已解锁 '+found.size+' / '+tracks.length:'全曲试听';
    for(const option of chooser.options){
      if(!option.value)continue;
      option.textContent=labels.get(option.value)+(archiveEnabled && !found.has(option.value)?' · 试听':'');
    }
    prev.disabled=toggle.disabled=next.disabled=chooser.disabled;
    tick(true);
  }
  function step(by){
    const index=tracks.indexOf(musicPreview || 'menu');
    select(tracks[(index+by+tracks.length)%tracks.length]);
  }
  function select(id){
    musicPreview=chooser.value=tracks.includes(id)?id:'';
    musicPreviewPaused=false;tick(true);
  }
  const format=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  function tick(force=false){
    const now=performance.now();
    if(!force && now-last<200)return;
    last=now;
    const id=musicPreview,position=sound.musicPosition();
    const ready=!!id && position?.id===id;
    bar.max=ready?position.duration:1;bar.value=ready?position.elapsed:0;
    clock.textContent=ready?format(position.elapsed)+' / '+format(position.duration):id && !chooser.disabled?'载入中':'— / —';
    if(!force)return;
    toggle.textContent=id?(musicPreviewPaused?'继续':'暂停'):'播放';
    follow.disabled=!id;
    caption.textContent=chooser.disabled?'开启声音和配乐后可试听':
      !id?'全曲均可试听':!archiveEnabled?gameMusic.titles[id]:
      found.has(id)?'已解锁 · '+gameMusic.titles[id]:'解锁条件 · '+conditions[tracks.indexOf(id)];
  }
  return {refresh,tick,select,collected};
})();

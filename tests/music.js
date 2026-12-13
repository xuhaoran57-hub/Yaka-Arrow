// Decode the same lazy assets as the player, including from the offline release.
async function runMusicChecks(){
  const check=(ok,text)=>{if(!ok)throw Error(text);};
  let last;
  const real=sound.updateMusic;
  try{
    sound.updateMusic=(...args)=>{last=args;};
    showMainMenu();updateSceneMusic();
    check(last[0] && last[9]==='menu','主菜单');
    openOptions();$('#option-music').value=40;$('#option-music').oninput({target:$('#option-music')});
    check(JSON.parse(testStorage.get(preferencesKey)).musicVolume===40 && preferences.volume===100,'音量存储');
    $('#option-track').value='boss';$('#option-track').onchange({target:$('#option-track')});updateSceneMusic();
    check(last[9]==='boss' && last[10],'完整试听');
    $('#options-back').click();updateSceneMusic();check(!last[10] && last[9]==='menu','退出试听');
    openOptions(true);updateSceneMusic();check(!last[0] && $('#track-row').hidden,'暂停设置');
    showMainMenu();
    for(sector=0;sector<4;sector++){
      phase=sector===3?'end':'hub';updateSceneMusic();
      check(last[0] && !last[1] && last[5]===sector && !last[9],'星区 '+sector);
    }
    for(const cue of ['victory','loss']){
      resultMusic=cue;phase='end';updateSceneMusic();check(last[9]===cue,'结算 '+cue);
    }
    resetSceneState();check(!resultMusic,'离开结算');
  }finally{sound.updateMusic=real;}
  const lines=['菜单、暂停、音量存储、试听、四区和结算路由通过'];
  const load=gameMusic.library(),rate=32000;
  const lengths={menu:48,outer:64,dock:45,inner:60,final:48,boss:40,victory:8,loss:9};
  let count=0;
  for(const [id,seconds] of Object.entries(lengths)){
    const score=await load(id);
    check(score && score.duration===seconds && score.loop===!gameMusic.ending(id),'加载或长度异常 '+id);
    const {parts,loop}=score;
    const out=new OfflineAudioContext(2,rate,rate);
    for(const {buffer,offset} of parts){
      check(offset===parts[0].offset && buffer.sampleRate===rate,'分轨不同步 '+id);
      const x=buffer.getChannelData(0);
      let energy=0;
      for(let i=0;i<x.length;i+=23)energy+=x[i]**2;
      check(energy*23/x.length>.00001,'空声部 '+id);
      const src=out.createBufferSource();
      src.buffer=buffer;src.loop=loop;src.connect(out.destination);
      if(loop){src.loopStart=offset;src.loopEnd=offset+seconds;}
      src.start(0,offset+(loop?seconds-.5:0));
      count++;
    }
    // One second straddling the real loop point, rendered without touching the audio device.
    const mix=await out.startRendering();
    let peak=0,jump=0;
    for(let c=0;c<2;c++){
      const x=mix.getChannelData(c);
      for(const sample of x)peak=Math.max(peak,Math.abs(sample));
      jump=Math.max(jump,Math.abs(x[rate/2]-x[rate/2-1]));
    }
    check(peak>.01 && peak<1 && (!loop || jump<.08),'削波、静音或接缝异常 '+id+' '+peak+' '+jump);
    lines.push(id+' · '+seconds+' 秒 · '+parts.length+' 轨 · '+(loop?'接缝差 '+jump.toFixed(4):'单次播放'));
    $('#results').textContent=lines.join('\n');
  }
  check(count===19,'分轨数量');
  return lines.join('\n')+'\n8 首，19 条音轨通过。';
}

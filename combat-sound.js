// Short recordings share the existing master gain and limiter. All clocks here
// use audio seconds so dense hit chains and fast-forward cannot flood the mix.
function createCombatSounds(context,master,bank){
  const bytes=atob(bank.pcm),buffers=new Map();
  for(const [name,[start,length]] of Object.entries(bank.clips)){
    if(start<0 || length<=0 || (start+length)*2>bytes.length)throw Error('Invalid combat clip '+name);
    const buffer=context.createBuffer(1,length,bank.rate),samples=buffer.getChannelData(0);
    for(let i=0,j=start*2;i<length;i++,j+=2){
      const word=bytes.charCodeAt(j) | bytes.charCodeAt(j+1)<<8;
      samples[i]=(word<<16>>16)/32768;
    }
    buffers.set(name,buffer);
  }

  // Clip, gain, speed, minimum interval, priority, optional cancellation group.
  const cues={
    rail:['gantry',.64,1,.5,4,'scene'], arrive:['land',.92,1,.45,4,'scene'],
    shortRail:['gantry',.53,1.65,.4,4,'scene'], shortArrive:['thud',.9,1,.3,4,'scene'],
    loss:['drain',.82,1,.5,4,'scene'], offline:['relay',.85,.81,.4,4,'scene'],
    return:['dash',.52,.76,.4,4,'scene'], dock:['latch',.68,1.09,.4,4,'scene'],
    evacuate:['vent',.55,1.57,.26,3,'scene'], passage:['confirm',.44,1.43,.3,4,'scene'],
    barrier:['shield',.56,.93,.32,3,'scene'], payout:['clasp',.65,1,.3,4,'scene'],
    disabled:['relay',.82,.94,.32,3,'scene'], finishLine:['spark',.53,.91,.3,4,'scene'],
    awakening:['ascend',.63,1.33,.6,4], forgeAwake:['ascend',.72,1,.8,4,'reward'],
    starburst:['spark',.72,.84,.25,3], cascade:['arc',.62,1.16,.25,3],
    afterimage:['suction',.53,1.59,.22,2], shear:['slash',.69,1.13,.21,3],
    overload:['pulse',.78,1.17,.35,3], crossing:['slash',.72,.82,.3,3],
    storing:['clasp',.66,.92,.4,3], spend:['spark',.47,1.46,.13,2],
    phase:['unfold',.94,.92,.46,4], wreck:['wreck',1.04,.95,.5,4,'scene'],
    charge:['charge',.56,1,.3,3,'charge'], cable:['snap',.88,.95,.25,3],
    drop:['dash',.56,.91,.25,3], slam:['land',.89,1.22,.12,3],
    seat:['latch',1.1,.75,.24,3], jet:['fire',.7,1,.13,3], melee:['thud',.72,1,.18,2],
    rush:['gantry',.64,1.48,.28,3,'rush'], crash:['plate',.92,.79,.26,3],
    rewind:['dash',.5,.78,.29,3], brake:['unfold',.7,1.4,.28,3],
    armed:['armed',.35,1,.38,3], blast:['detonate',.86,.95,.16,3],
    counter:['detonate',.64,1.22,.16,2], elite:['wreck',.7,1.34,.26,2],
    plate:['plate',.52,1,.16,1,'debris'], collapse:['ice',.47,.91,.2,1,'debris'],
    scrap:['scrap',.39,1.05,.14,0,'debris'], swarm:['scrap',.3,1.5,.12,0,'debris'],
    boost:['dash',.31,1.4,.28,1,'module'], split:['shard',.54,1.06,.23,1,'module'],
    beat:['relay',.53,1.33,.32,1,'module'], turn:['dash',.39,1.16,.27,1,'module'],
    duet:['shield',.43,1.56,.18,1,'module'], seal:['relay',.54,1.06,.24,1,'module'],
    chain:['shard',.46,.75,.32,1,'module'], minor:['relay',.35,1.17,.38,0,'module'],
    legend:['activate',.37,.89,.42,1,'module'], snow:['ice',.72,1.03,.24,2],
    cut:['snap',.79,1.38,.14,3], knot:['zap',.85,.85,.14,2],
    shield:['shield',.5,1,.3,2], block:['plate',.68,1.17,.15,3],
    relic:['activate',.32,1.06,.31,1,'module'], ember:['revive',1.05,1,.65,5],
    repair:['shield',.55,1.29,.42,2,'reward'], sand:['charge',.49,.74,.5,2],
    gravity:['thud',.52,.83,.5,2], blade:['snap',.48,1.18,.26,2],
    prism:['shard',.51,.88,.25,2], mirror:['shield',.5,1.15,.27,2],
    jets:['dash',.44,1.1,.38,1,'module'], echo:['shield',.36,.82,.36,1,'module'],
    memory:['relay',.29,1.55,.45,0,'module'], mute:['latch',.34,1.37,.37,1,'module'],
    hive:['latch',.36,1.28,.35,1,'module'], track:['dash',.31,.89,.34,1,'module'],
    wheel:['shard',.43,.9,.29,1,'module'], salvage:['relay',.53,.9,.35,1,'module'],
    compass:['activate',.31,1.22,.25,1,'reward'], dice:['scrap',.32,1.6,.25,1,'reward'],
    club:['relay',.57,1.08,.25,1,'reward'], parts:['shield',.45,1.28,.25,1,'reward'],
    gear:['latch',.53,1.05,.25,1,'reward']
  };
  const active=new Set(),ready=new Map();
  const limits={debris:2,module:3};
  function release(voice){
    if(!active.delete(voice))return;
    const now=context.currentTime;
    voice.node.gain.setTargetAtTime(0,now,.005);
    voice.source.stop(now+.025);
  }
  function stop(group){
    // A purchase or recovery often opens the next doorway in the same tick.
    const matches=key=>group==='battle'?key!=='reward':!group || key===group;
    for(const voice of active)if(matches(voice.group))release(voice);
    for(const id of ready.keys())if(matches(cues[id][5]))ready.delete(id);
  }
  function play(id,detail){
    if(id==='relic')id=Object.hasOwn(cues,detail?.id)?detail.id:'relic';
    if(!Object.hasOwn(cues,id))return false;
    const [name,gain,rate,gap,priority,group]=cues[id],buffer=buffers.get(name);
    if(!buffer)return false;
    const now=context.currentTime;
    if(ready.get(id)>now)return true;
    ready.set(id,now+gap);
    // Steal the oldest low priority sound first. Never evict a danger
    // signal to play another shard or a small enemy's destruction.
    let pool=active;
    if(limits[group]){
      const matching=Array.from(active).filter(v=>v.group===group);
      if(matching.length>=limits[group])pool=matching;
    }
    if(pool!==active || active.size>=8){
      let victim;
      for(const voice of pool)if(!victim || voice.priority<victim.priority)victim=voice;
      if(victim.priority>priority)return true;
      release(victim);
    }
    const source=context.createBufferSource(),node=context.createGain();
    const voice={source,node,group,priority};
    source.buffer=buffer;source.playbackRate.value=rate;
    node.gain.value=gain;source.connect(node);node.connect(master);
    source.onended=()=>{active.delete(voice);source.disconnect();node.disconnect();};
    source.start(now);active.add(voice);
    if(id==='slam' && detail?.success)play('seat');
    return true;
  }
  return {play,stop};
}

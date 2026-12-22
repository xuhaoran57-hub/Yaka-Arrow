// Load only the selected cue. A classic script works from the unzipped file:// build too.
const gameMusic=(()=>{
  const base=new URL('art/music/',document.currentScript.src);
  const zones=['outer','dock','inner','final','inner'];
  const titles={menu:'星港微光',outer:'回声入轨',dock:'双炉脉冲',inner:'镜轨潮汐',final:'静默临界',boss:'越过红线',victory:'归航信号',loss:'余音未尽'};
  const ending=id=>id==='victory' || id==='loss';
  const rate=32000;
  function read(id){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const finish=(err,value)=>{
        clearTimeout(timer);script.onload=script.onerror=script.receiveScore=null;
        script.remove();
        if(err)reject(Error('Music unavailable: '+id));else resolve(value);
      };
      const timer=setTimeout(()=>finish(true),12000);
      script.receiveScore=value=>finish(false,value);
      script.onload=script.onerror=()=>finish(true);
      script.src=new URL(id+'.js',base).href;
      document.head.append(script);
    });
  }
  async function decode(decoder,string,duration,guard){
    const binary=atob(string),bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    const buffer=await decoder.decodeAudioData(bytes.buffer);
    const extra=buffer.duration-duration-guard*2;
    if(extra<-.002 || extra>.09)throw Error('Invalid stem duration');
    // Decoders that ignore the gapless tag leave LAME delay and frame padding.
    const offset=guard+(extra>.025?1105/rate:0);
    if(guard){
      // Blend the final few ms into the identical signal preceding the loop start.
      const start=Math.round(buffer.sampleRate*offset),length=Math.round(buffer.sampleRate*duration);
      const span=Math.round(.018*buffer.sampleRate);
      for(let channel=0;channel<buffer.numberOfChannels;channel++){
        const data=buffer.getChannelData(channel);
        for(let j=1;j<=span;j++){
          const k=start+length-j;
          data[k]+=(data[start-j]-data[k])*(1-j/span);
        }
      }
    }
    return {buffer,offset};
  }
  function library(context){
    // Keep the original 32 kHz sample grid even when the device runs at 48/96 kHz.
    let decoder=context;
    try{decoder=new OfflineAudioContext(2,1,rate);}catch{}
    const loading=new Map(),cached=new Map();
    let latest,queue=Promise.resolve();
    async function load(id){
      const {duration,guard,stems}=await read(id);
      const expected=zones.includes(id)?3:id==='boss'?4:1;
      if(!(duration>0) || Boolean(guard)===ending(id) || stems.length!==expected)throw Error('Invalid score '+id);
      const render=async()=>{
        const parts=[];
        for(const s of stems){
          if(!ending(id) && latest!==id)return null;
          parts.push(await decode(decoder,s,duration,guard));
        }
        return {duration,loop:guard>0,parts};
      };
      if(ending(id))return render();
      const next=queue.then(render);
      queue=next.then(()=>{},()=>{});
      return next;
    }
    function request(id){
      if(!ending(id))latest=id;
      // Cache only the two short stingers. Long scores belong to the transport.
      if(!loading.has(id)){
        const job=load(id).catch(()=>null);
        loading.set(id,job);
        job.then(data=>{
          if(ending(id) && data)cached.set(id,data);
          else loading.delete(id);
        });
      }
      return loading.get(id);
    }
    request.cached=cached;
    return request;
  }
  function create(context,layers,load=library(context)){
    let current=null,playing=null;
    function stop(fade=.04){
      if(!playing?.sources)return;
      const cue=playing;playing=null;
      const now=context.currentTime;
      cue.offset+=Math.max(0,now-cue.start);
      if(cue.score.loop)cue.offset%=cue.score.duration;
      for(const {source,env} of cue.sources){
        source.onended=()=>{source.disconnect();env.disconnect();};
        env.gain.cancelScheduledValues(now);
        env.gain.setTargetAtTime(0,now,fade/5);
        source.stop(now+fade);
      }
      cue.sources=null;
    }
    function start(cue){
      const {parts,loop,duration}=cue.score;
      if(cue.offset>=duration){cue.status='ended';return;}
      // Every stem runs continuously, including layers currently mixed down to zero.
      const sources=parts.map(({buffer,offset},i)=>{
        const source=context.createBufferSource(),env=context.createGain();
        source.buffer=buffer;source.loop=loop;
        if(loop){source.loopStart=offset;source.loopEnd=offset+duration;}
        env.gain.value=0;source.connect(env);env.connect(layers[i]);
        return {source,env,offset};
      });
      cue.sources=sources;playing=cue;
      cue.start=context.currentTime+.018;
      for(const {source,env,offset} of sources){
        source.onended=()=>{
          source.disconnect();env.disconnect();
          if(!loop && cue.sources===sources){cue.status='ended';cue.sources=null;if(playing===cue)playing=null;}
        };
        env.gain.setTargetAtTime(1,cue.start,loop?.062:.003);
        source.start(cue.start,offset+cue.offset);
      }
    }
    function update(id,audition=false){
      if(current?.id!==id){
        if(playing?.id===id){current=playing;return current.status;}
        if(playing && !playing.score.loop)stop(.14);
        const cue=current={id,status:'loading',offset:0,sources:null,requested:context.currentTime,since:Date.now()};
        load(id).then(score=>{
          if(cue!==current || cue.status!=='loading')return;
          cue.elapsed=Math.max(0,Date.now()-cue.since);
          cue.score=score;cue.status=score?'ready':'failed';
        });
        if(zones.includes(id) || id==='boss'){
          load('loss');
          if(id==='boss')load('victory');
        }
      }
      // Start on a live update, never from an asynchronous callback after a pause.
      if(current.status==='loading' && context.currentTime-current.requested>.38){
        if(ending(id) && !audition)current.status='failed';
        else if(!playing)return 'waiting';
      }
      if(current.status==='failed')stop(.16);
      if(current.status==='ready' && !current.sources){
        stop(ending(id)?.14:.32);
        start(current);
      }
      return current.status;
    }
    function diagnostics(){
      if(!current)return null;
      const scores=new Set([current.score,playing?.score,...(load.cached?.values()??[])]);
      let bytes=0;
      for(const score of scores)for(const {buffer} of score?.parts??[]){
        bytes+=4*buffer.length*buffer.numberOfChannels;
      }
      return {title:titles[current.id],status:current.status,ms:current.elapsed,bytes};
    }
    function position(){
      if(!current?.score)return null;
      const {duration,loop}=current.score;
      const time=current.offset+(current.sources?Math.max(0,context.currentTime-current.start):0);
      const elapsed=current.status==='ended'?duration:loop?time%duration:Math.min(duration,time);
      return {id:current.id,duration,elapsed};
    }
    return {update,stop,diagnostics,position};
  }
  return {create,library,zones,ending,titles};
})();

// Cache only the last three seconds of the rendered playfield. No input
// history, game-state snapshots, audio capture or writes to the save slot.
const replayFrames=[];
const replaySeconds=3,replayRate=10,replayLimit=replayRate*replaySeconds+1;
let replayUnavailable=false;
function clearReplay(){
  replayFrames.length=0;
}
function captureReplayFrame(final=false){
  if(!archiveEnabled || bossRulesVersion<7 || training || sparring || doorway || replayUnavailable ||
    (!final && phase!=='play') || !preferences.replay)return;
  const last=replayFrames.at(-1);
  if(!final && last && t-last.time<1/replayRate-1e-6)return;
  try{
    const slot=last && t===last.time?replayFrames.pop():replayFrames.length===replayLimit?replayFrames.shift():null;
    const frame=slot??{image:document.createElement('canvas')};
    if(!slot){frame.image.width=288;frame.image.height=180;}
    frame.time=t;frame.hp=Math.max(0,p.hp);
    frame.image.getContext('2d',{alpha:false}).drawImage(playCanvas,arcadeView.left,arcadeView.top,
      16*pixelsPerUnit,10*pixelsPerUnit,0,0,288,180);
    replayFrames.push(frame);
    while(replayFrames[0].time<t-replaySeconds-1e-6)replayFrames.shift();
  }catch{
    // A device with no free canvas context should still be able to finish its run.
    clearReplay();replayUnavailable=true;
  }
}
function appendReplay(body){
  if(replayFrames.length<2 || replayFrames.at(-1).hp!==0)return;
  const end=replayFrames.at(-1).time,start=replayFrames[0].time;
  const view=reportNode('details','loss-replay'),title=reportNode('summary','','战败复盘 · 最后 '+(end-start).toFixed(1)+' 秒');
  const canvas=reportNode('canvas',''),bar=reportNode('div','replay-controls');
  canvas.width=288;canvas.height=180;canvas.setAttribute('aria-label','战败前的战场画面');
  const toggle=reportNode('button','','半速播放'),slider=reportNode('input',''),status=reportNode('output','');
  toggle.type='button';slider.type='range';slider.min=0;slider.max=replayFrames.length-1;slider.step=1;
  slider.setAttribute('aria-label','回放进度');
  bar.append(toggle,slider,status);view.append(title,canvas,bar);body.append(view);
  let running=false,request=0;
  function render(index){
    const frame=replayFrames[index];
    if(!frame)return;
    slider.value=index;
    canvas.getContext('2d').drawImage(frame.image,0,0);
    status.textContent=(end-frame.time).toFixed(1)+' 秒前 · 体力 '+frame.hp;
    slider.setAttribute('aria-valuetext',status.textContent);
  }
  function pause(){
    running=false;cancelAnimationFrame(request);toggle.textContent='半速播放';
  }
  slider.oninput=()=>{pause();render(Number(slider.value));};
  toggle.onclick=()=>{
    if(running){pause();return;}
    if(!view.isConnected || !view.open || !replayFrames.length)return;
    let index=Number(slider.value);
    if(index===replayFrames.length-1)index=0;
    running=true;toggle.textContent='暂停';render(index);
    const from=replayFrames[index].time,zero=performance.now();
    function advance(now){
      if(!running || !view.isConnected || !view.open || phase!=='end' || document.hidden || !replayFrames.length){pause();return;}
      const time=from+(now-zero)/2000;
      while(index+1<replayFrames.length && replayFrames[index+1].time<=time)render(++index);
      if(index===replayFrames.length-1)pause();
      else request=requestAnimationFrame(advance);
    }
    request=requestAnimationFrame(advance);
  };
  view.ontoggle=()=>{if(view.open)render(Number(slider.value));else pause();};
  slider.value=slider.max;
}

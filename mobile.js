(() => {
 const stick=instruments.stick,knob=document.querySelector('#knob');
 let moveId=null,active=new Set(),rotated=false;
 const casts=new Map();
 document.body.dataset.input=matchMedia('(pointer: coarse)').matches?'touch':'keyboard';
 function setInputMode(mode){
  if(document.body.dataset.input===mode)return;
  document.body.dataset.input=mode;
  if(mode==='keyboard')stopMove();
  updateControlLabel();
  if(phase==='play' || phase==='hub')draw();
 }
 window.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch' || e.pointerType==='pen')setInputMode('touch');
  else if(e.pointerType==='mouse' && e.button===0)setInputMode('keyboard');
 },true);
 window.addEventListener('keydown',e=>{
  if(!e.ctrlKey && !e.metaKey && !e.altKey && [' ','w','a','s','d','e','arrowup','arrowdown','arrowleft','arrowright','enter','tab','escape'].includes(e.key.toLowerCase()))setInputMode('keyboard');
 },true);
 function steer(e){
  const b=stick.getBoundingClientRect();
  const screenX=e.clientX-b.left-b.width/2,screenY=e.clientY-b.top-b.height/2;
  // Undo the screen's clockwise turn before moving the knob or sending game directions.
  const dx=rotated?screenY:screenX,dy=rotated?-screenX:screenY;
  const length=Math.hypot(dx,dy),scale=Math.min(1,b.width*.32/(length||1));
  knob.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
  let desired=new Set();
  if(length>b.width*.1){
   if(Math.abs(dx)>length*.38)desired.add(dx>0?'d':'a');
   if(Math.abs(dy)>length*.38)desired.add(dy>0?'s':'w')
  }
  for(const k of active)if(!desired.has(k))controlInput(k,false,moveId);
  for(const k of desired)if(!active.has(k))controlInput(k,true,moveId);
  active=desired
 }
 function stopMove(){for(const k of active)controlInput(k,false,moveId);active.clear();moveId=null;knob.style.transform=''}
 function stopCast(id,eventTime,manual){
  if(casts.delete(id))controlInput(' ',false,id,eventTime,manual);
 }
 stick.onpointerdown=e=>{
  if((phase!=='play' && phase!=='hub')||moveId!==null||!usingTouchInput())return;
  e.preventDefault();moveId=e.pointerId;stick.setPointerCapture(moveId);
  rotated=getComputedStyle(stick).getPropertyValue('--screen-rotated').trim()==='1';
  steer(e);
 };
 stick.onpointermove=e=>{if(e.pointerId===moveId)steer(e)};
 playCanvas.onpointerdown=e=>{
  if(phase!=='play' || e.button!==0 || !['mouse','touch','pen'].includes(e.pointerType))return;
  const device=e.pointerType==='mouse'?'mouse':'touch';
  if([...casts.values()].includes(device))return;
  e.preventDefault();casts.set(e.pointerId,device);playCanvas.setPointerCapture(e.pointerId);
  controlInput(' ',true,e.pointerId,e.timeStamp);
 };
 playCanvas.addEventListener('contextmenu',e=>{if(casts.size)e.preventDefault();});
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stick.addEventListener(type,e=>{if(e.pointerId===moveId)stopMove()});
  playCanvas.addEventListener(type,e=>stopCast(e.pointerId,e.timeStamp,type==='pointerup'));
 }
 // A second finger can tap the hovering arrow while the first holds the battlefield.
 const swap=document.querySelector('#swap-arrow');
 swap.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();swap.setPointerCapture(e.pointerId);
 };
 swap.onpointerup=e=>{
  if(swap.hasPointerCapture(e.pointerId) && swap.contains(document.elementFromPoint(e.clientX,e.clientY)))input('e',true,e.timeStamp);
 };
 swap.onclick=e=>{if(e.detail===0)input('e',true,e.timeStamp);};
 // Menu actions run before this bubbling click, while its fullscreen activation is still valid.
 document.getElementById('front')?.addEventListener('click',e=>{
  const touch=e.pointerType==='touch' || e.pointerType==='pen' || (!e.pointerType && e.detail>0 && usingTouchInput());
  if(phase!=='menu' && touch && document.fullscreenEnabled && !document.fullscreenElement){
   document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
  }
 });
 function release(){stopMove();for(const id of casts.keys())stopCast(id,undefined,false);}
 matchMedia('(orientation: portrait)').addEventListener('change',release);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(phase==='play' || phase==='hub')window.onblur()}});
 new MutationObserver(release).observe(document.body,{attributes:true,attributeFilter:['data-phase']})
})();

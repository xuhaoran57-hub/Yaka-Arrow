(() => {
 const stick=instruments.stick,knob=document.querySelector('#knob');
 let moveId=null,castId=null,active=new Set(),rotated=false;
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
  for(const k of active)if(!desired.has(k))input(k,false);
  for(const k of desired)if(!active.has(k))input(k,true);
  active=desired
 }
 function stopMove(){for(const k of active)input(k,false);active.clear();moveId=null;knob.style.transform=''}
 function stopCast(eventTime,cancelled){
  if(castId!==null)input(' ',false,eventTime,!cancelled);
  castId=null;
 }
 stick.onpointerdown=e=>{
  if((phase!=='play' && phase!=='hub')||moveId!==null)return;
  e.preventDefault();moveId=e.pointerId;stick.setPointerCapture(moveId);
  rotated=getComputedStyle(stick).getPropertyValue('--screen-rotated').trim()==='1';
  steer(e);
 };
 stick.onpointermove=e=>{if(e.pointerId===moveId)steer(e)};
 playCanvas.onpointerdown=e=>{
  if(phase!=='play' || castId!==null || e.button!==0)return;
  const mouseCast=e.pointerType==='mouse' && touchControls.matches;
  if(e.pointerType!=='touch' && e.pointerType!=='pen' && !mouseCast)return;
  e.preventDefault();castId=e.pointerId;playCanvas.setPointerCapture(castId);input(' ',true,e.timeStamp);
 };
 playCanvas.addEventListener('contextmenu',e=>{if(castId!==null)e.preventDefault();});
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stick.addEventListener(type,e=>{if(e.pointerId===moveId)stopMove()});
  playCanvas.addEventListener(type,e=>{if(e.pointerId===castId)stopCast(e.timeStamp,type!=='pointerup')})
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
  const touch=e.pointerType==='touch' || e.pointerType==='pen' || matchMedia('(pointer: coarse)').matches;
  if(phase!=='menu' && touch && document.fullscreenEnabled && !document.fullscreenElement){
   document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
  }
 });
 function release(){stopMove();stopCast(undefined,true)}
 matchMedia('(orientation: portrait)').addEventListener('change',release);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(phase==='play' || phase==='hub')window.onblur()}});
 new MutationObserver(release).observe(document.body,{attributes:true,attributeFilter:['data-phase']})
})();

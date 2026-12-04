(() => {
 const stick=document.querySelector('#stick'),knob=document.querySelector('#knob'),cast=document.querySelector('#cast');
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
  castId=null;cast.classList.remove('pressed');
 }
 stick.onpointerdown=e=>{
  if((phase!=='play' && phase!=='hub')||moveId!==null)return;
  e.preventDefault();moveId=e.pointerId;stick.setPointerCapture(moveId);
  rotated=getComputedStyle(stick).getPropertyValue('--screen-rotated').trim()==='1';
  steer(e);
 };
 stick.onpointermove=e=>{if(e.pointerId===moveId)steer(e)};
 cast.onpointerdown=e=>{
  if(phase==='hub'){e.preventDefault();useNearbyDoor();return;}
  if(phase!=='play'||castId!==null)return;
  e.preventDefault();castId=e.pointerId;cast.setPointerCapture(castId);cast.classList.add('pressed');input(' ',true,e.timeStamp)
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stick.addEventListener(type,e=>{if(e.pointerId===moveId)stopMove()});
  cast.addEventListener(type,e=>{if(e.pointerId===castId)stopCast(e.timeStamp,type!=='pointerup')})
 }
 // A secondary touch can swap while the first finger still holds the cast button.
 const swap=document.querySelector('#swap-arrow');
 swap.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();swap.setPointerCapture(e.pointerId);
 };
 swap.onpointerup=e=>{
  if(swap.hasPointerCapture(e.pointerId) && swap.contains(document.elementFromPoint(e.clientX,e.clientY)))input('e',true,e.timeStamp);
 };
 swap.onclick=e=>{if(e.detail===0)input('e',true,e.timeStamp);};
 function release(){stopMove();stopCast(undefined,true)}
 matchMedia('(orientation: portrait)').addEventListener('change',release);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(phase==='play' || phase==='hub')window.onblur()}});
 new MutationObserver(release).observe(document.body,{attributes:true,attributeFilter:['data-phase']})
})();

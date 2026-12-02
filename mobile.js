(() => {
 const stick=document.querySelector('#stick'),knob=document.querySelector('#knob'),cast=document.querySelector('#cast');
 let moveId=null,castId=null,active=new Set();
 function steer(e){
  const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2;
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
  if(castId!==null){
   if(training && cancelled)keys.delete(' ');
   else input(' ',false,eventTime);
  }
  castId=null;cast.classList.remove('pressed');
 }
 stick.onpointerdown=e=>{if((phase!=='play' && phase!=='hub')||moveId!==null)return;e.preventDefault();moveId=e.pointerId;stick.setPointerCapture(moveId);steer(e)};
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
 function release(){stopMove();stopCast(undefined,true)}
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(phase==='play' || phase==='hub')window.onblur()}});
 new MutationObserver(release).observe(document.body,{attributes:true,attributeFilter:['data-phase']})
})();

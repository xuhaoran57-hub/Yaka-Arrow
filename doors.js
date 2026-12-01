const doorLayer=document.getElementById('room-doors');
const navigationHint=document.getElementById('navigation-hint');
const touchDoorGuide=window.matchMedia('(pointer:coarse), (max-width:700px)');
const doorArt=new Image();
doorArt.src=new URL('doors.png',arcadeRoot).href;

const doorWidth=2.42, doorHeight=1.82, entryDuration=.32;
const upperDoorY=1.64,lowerDoorY=7.72;
const hall={target:null, entering:null, entryTime:0, near:null, preview:null, marked:null, walking:false};

function isEliteRoom(index) {return index===3 || index===7;}
function canEnterRoom(index) {
  return Number.isInteger(index) && index>=0 && index<=coreRoom && !clearedRooms.has(index)
    && (index!==coreRoom || clearedRooms.size===coreRoom);
}
function createRoomDoors(roomNames) {
  return roomNames.map((name,index)=>{
    const button=document.createElement('button');
    button.type='button'; button.className='room-door'; button.dataset.room=String(index);
    const plaque=document.createElement('span'); plaque.className='door-plaque';
    const number=document.createElement('b'); number.textContent=String(index+1).padStart(2,'0');
    const status=document.createElement('small'); status.className='door-status';
    plaque.append(number,name); button.append(plaque,status); doorLayer.append(button);
    const door={index,name,button,status,x:1.84+(index%5)*3.08,y:index<5?upperDoorY:lowerDoorY,
      style:index===roomNames.length-1?2:isEliteRoom(index)?1:0};
    button.dataset.kind=['normal','elite','core'][door.style];
    button.onclick=()=>walkToDoor(door);
    function preview(){if(phase==='hub')hall.preview=door;}
    function unpreview(){if(hall.preview===door)hall.preview=null;}
    button.onpointerenter=button.onfocus=preview;
    button.onpointerleave=button.onblur=unpreview;
    return door;
  });
}
function positionRoomDoors() {
  for(const door of roomDoors){
    const at=fieldPoint(door.x,door.y);
    const percentX=100/playCanvas.width,percentY=100/playCanvas.height;
    door.button.style.left=(arcadeView.left+at.x*pixelsPerUnit)*percentX+'%';
    door.button.style.top=(arcadeView.top+(at.y-doorHeight/2)*pixelsPerUnit)*percentY+'%';
    door.button.style.width=doorWidth*pixelsPerUnit*percentX+'%';
    door.button.style.height=doorHeight*pixelsPerUnit*percentY+'%';
  }
}
function resetHallDoors() {
  hall.target=hall.entering=hall.near=hall.preview=hall.marked=null;
  hall.entryTime=0; hall.walking=false;
  for(const door of roomDoors){
    const {index,button}=door,cleared=clearedRooms.has(index),available=canEnterRoom(index);
    const state=cleared?'已清':!available?'还需清 '+(coreRoom-clearedRooms.size)+' 舱'
      :index===coreRoom?'核心已开启':(isEliteRoom(index)?'精英 · ':'')+waves[index].length+' 波';
    door.hint=hints[index];
    if(available && index<coreRoom && !isEliteRoom(index)){
      const groups=waves[index].map((_,i)=>planWave(index,i,clearedRooms.size));
      const sizes=groups.map(g=>g.opening.length+g.reserve.length);
      const low=Math.min(...sizes),high=Math.max(...sizes);
      const count=low===high?String(low):low+'–'+high;
      door.hint='每波 '+count+' 架'+(groups.some(g=>g.reserve.length)?'，分批增援':'')+'。'+door.hint;
    }
    button.disabled=!available; button.classList.remove('chosen');
    button.dataset.state=cleared?'cleared':available?'open':'locked'; door.status.textContent=state;
    button.setAttribute('aria-label',(available?'前往':'')+String(index+1).padStart(2,'0')+' '+door.name+'，'+state);
    if(available)button.setAttribute('aria-description',door.hint);else button.removeAttribute('aria-description');
  }
  positionRoomDoors();
}
function walkToDoor(door) {
  if(phase!=='hub' || hall.entering || !canEnterRoom(door.index))return;
  hall.target=door;
}
function useNearbyDoor() {
  if(phase==='hub' && hall.near)walkToDoor(hall.near);
}
function tickHall(dt) {
  t+=dt;
  if(hall.entering){
    hall.entryTime+=dt;
    move(p,hall.entering,3*dt);
    if(hall.entryTime>=entryDuration)enterRoom(hall.entering.index);
    return;
  }
  const oldY=p.y;
  const manual=movePilot(dt,5.4);
  const manualY=p.y-oldY;
  if(manual){hall.target=null;hall.preview=null;}
  if(hall.target){
    const from=fieldPoint(p.x,p.y),to=fieldPoint(hall.target.x,hall.target.y);
    if(Math.abs(to.x-from.x)>.08)pilotFacingLeft=to.x<from.x;
    move(p,hall.target,6.6*dt);
  }
  hall.walking=manual || Boolean(hall.target);
  p.y=Math.max(upperDoorY-.1,Math.min(lowerDoorY+.1,p.y));
  const closest=nearest(p,roomDoors);
  if(!canEnterRoom(closest.index) && Math.abs(p.x-closest.x)<.88){
    p.y=closest.y<5?Math.max(p.y,closest.y+.71):Math.min(p.y,closest.y-.71);
  }
  hall.near=dist(p,closest)<=1.65?closest:null;
  const door=hall.target || closest;
  const towardsDoor=hall.target || (door.y<5?manualY<0:manualY>0);
  if(towardsDoor && canEnterRoom(door.index) && Math.abs(p.x-door.x)<.52 && Math.abs(p.y-door.y)<.40){
    hall.entering=door;hall.target=null;hall.entryTime=0;keys.clear();
    sound.play('hatch');
  }
}
function updateHallGuide() {
  const route=hall.entering || hall.target, pointed=hall.near || hall.preview;
  const active=route || hall.near;
  if(hall.marked!==active){
    hall.marked?.button.classList.remove('chosen');active?.button.classList.add('chosen');hall.marked=active;
  }
  let text=touchDoorGuide.matches?'用摇杆走进舱门，或点门自动前往。':'用 WASD 或方向键走进舱门，也可点击舱门自动前往。';
  if(route)text=(hall.entering?'正在进入':'前往')+' · '+route.name;
  else if(pointed)text=pointed.name+'　'+(canEnterRoom(pointed.index)?pointed.hint:pointed.status.textContent);
  if(navigationHint.textContent!==text)navigationHint.textContent=text;
  instruments.cast.disabled=Boolean(hall.entering || !hall.near || !canEnterRoom(hall.near.index));
}

function markTransferHall(g) {
  // The rails and their branches connect the two platforms to each physical threshold.
  g.lineWidth=1/pixelsPerUnit;
  for(const y of [3.35,6.55]){
    g.strokeStyle='#9aa0be54';g.beginPath();g.moveTo(1.10,y);g.lineTo(14.9,y);g.stroke();
    g.strokeStyle='#272444';g.beginPath();g.moveTo(1.10,y+.09);g.lineTo(14.9,y+.09);g.stroke();
  }
  for(const door of roomDoors){
    const top=door.y<5,rail=top?3.35:6.55,near=top?door.y+.68:door.y-.55;
    g.strokeStyle='#91c7c15c';g.beginPath();g.moveTo(door.x,rail);g.lineTo(door.x,near);g.stroke();
    g.fillStyle='#b2c8be8c';g.fillRect(door.x-.07,rail-.05,.14,.11);
  }
  g.strokeStyle='#b1a0b35c';g.setLineDash([.26,.13]);g.beginPath();
  g.ellipse(8,5,.95,.55,0,0,Math.PI*2);g.stroke();g.setLineDash([]);
}
function paintDoor(door) {
  const at=fieldPoint(door.x,door.y),x=snap(at.x-doorWidth/2),y=snap(at.y-doorHeight/2);
  const available=canEnterRoom(door.index);
  const approach=Math.max(0,Math.min(1,(2.4-dist(p,door))/1.50));
  const reveal=available?(door===hall.entering?1:.53+.47*approach):0;
  ctx.save();screenAxes();
  if(clearedRooms.has(door.index))ctx.globalAlpha=.55;
  if(doorArt.complete && doorArt.naturalWidth){
    const w=doorArt.naturalWidth/3,h=doorArt.naturalHeight/2,src=door.style*w;
    if(reveal<1)ctx.drawImage(doorArt,src,0,w,h,x,y,doorWidth,doorHeight);
    if(reveal>0){
      const crop=Math.round(w*(1-reveal)/2),shown=w-2*crop;
      ctx.drawImage(doorArt,src+crop,h,shown,h,x+crop/w*doorWidth,y,doorWidth*shown/w,doorHeight);
    }
  } else {
    ctx.fillStyle='#a49bc9';ctx.fillRect(x,y,doorWidth,doorHeight);
    ctx.fillStyle=available?'#11172b':'#423650';ctx.fillRect(x+.16,y+.16,doorWidth-.32,doorHeight-.28);
    ctx.fillStyle=['#81e9cd','#efb65c','#f07da9'][door.style];ctx.fillRect(x+.25,y+.10,doorWidth-.5,.09);
  }
  ctx.restore();
}
function paintTransferHall() {
  beginArcadeFrame();
  if(hall.target){
    ctx.save();ctx.strokeStyle='#82e2c5';ctx.lineWidth=1/pixelsPerUnit;
    ctx.setLineDash([.14,.18]);ctx.lineDashOffset=-t*1.4;ctx.beginPath();
    ctx.moveTo(p.x,p.y);ctx.lineTo(hall.target.x,hall.target.y);ctx.stroke();ctx.restore();
  }
  for(const door of roomDoors)paintDoor(door);
  ctx.save();
  if(hall.entering)ctx.globalAlpha=Math.max(.10,1-hall.entryTime/entryDuration);
  drawPilot(hall.walking);ctx.restore();
}

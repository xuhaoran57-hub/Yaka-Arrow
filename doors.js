const doorLayer=document.getElementById('room-doors');
const navigationHint=document.getElementById('navigation-hint');
const usingTouchInput=()=>document.body.dataset.input==='touch';
const doorArt=new Image();
// The sheet paints plain, elite and core doors. Other kinds reuse the plain door with a tint.
const doorTints=[null,null,null,'#9b6cff','#ffc23d','#3fe0d4','#f2f4ff','#58b4ff','#87c6ff'];
const doorSheets=[];
doorArt.onload=()=>{
  const w=doorArt.naturalWidth/3,h=doorArt.naturalHeight/2;
  doorTints.forEach((tint,style)=>{
    if(!tint){doorSheets[style]={image:doorArt,x:style*w,w,h};return;}
    const sheet=document.createElement('canvas');
    sheet.width=w;sheet.height=h*2;
    const g=sheet.getContext('2d');
    g.drawImage(doorArt,0,0,w,h*2,0,0,w,h*2);
    g.globalCompositeOperation='source-atop';g.globalAlpha=.42;g.fillStyle=tint;g.fillRect(0,0,w,h*2);
    doorSheets[style]={image:sheet,x:0,w,h};
  });
  if(typeof draw==='function' && typeof phase!=='undefined' && phase==='hub')draw();
};
doorArt.src=new URL('doors.png',arcadeRoot).href;

const doorWidth=2.42, doorHeight=1.82, entryDuration=.32;
const upperDoorY=1.64;
const hall={target:null, entering:null, entryTime:0, near:null, preview:null, marked:null, walking:false};
// The walkable scene: the base before launch, or a finished chamber with its exits open.
let doorway=null, hallDoors=[];

function createDoor(spec,index,count) {
  const button=document.createElement('button');
  button.type='button'; button.className='room-door'; button.dataset.kind=spec.kind;
  const plaque=document.createElement('span'); plaque.className='door-plaque';
  const badge=document.createElement('b'); badge.textContent=spec.badge;
  const status=document.createElement('small'); status.className='door-status'; status.textContent=spec.status;
  // Give the forecast its own line so the price and reward stay together.
  if(spec.status?.includes(' · 门后 ')){
    const [current,next]=spec.status.split(' · 门后 ');
    const forecast=document.createElement('span');
    forecast.className='door-forecast';forecast.textContent='门后 '+next;
    status.replaceChildren(current,forecast);
  }
  plaque.append(badge,spec.title); button.append(plaque,status);
  if(spec.threat){
    const icon=document.createElement('b');icon.className='door-threat';icon.textContent=doorThreats[spec.threat].icon;
    icon.setAttribute('aria-hidden','true');button.append(icon);
  }
  const x=count===3?3+index*5:count===1?8:index===0?5:11;
  const door={...spec,x,y:upperDoorY,style:nodeKinds[spec.kind].door,button,status};
  button.setAttribute('aria-label','前往'+spec.badge+' '+spec.title+(spec.status?'，'+spec.status:''));
  if(spec.hint)button.setAttribute('aria-description',spec.hint);
  let held=false,timer;
  button.onclick=event=>{
    if(held && event.detail){held=false;return;}
    walkToDoor(door);
  };
  function preview(){if(phase==='hub')hall.preview=door;}
  function unpreview(){clearTimeout(timer);if(hall.preview===door)hall.preview=null;}
  button.onpointerdown=event=>{
    held=false;clearTimeout(timer);
    if(event.pointerType!=='touch' || !spec.hint)return;
    timer=setTimeout(()=>{
      if(!button.isConnected || phase!=='hub')return;
      held=true;preview();updateHallGuide();
    },350);
  };
  button.onpointerup=()=>clearTimeout(timer);
  button.onpointercancel=unpreview;
  button.oncontextmenu=event=>event.preventDefault();
  button.onpointerenter=button.onfocus=preview;
  button.onblur=unpreview;
  button.onpointerleave=event=>{if(event.pointerType!=='touch' || !held)unpreview();};
  return door;
}
function setDoorway(specs) {
  doorLayer.classList.toggle('three-way',specs.length===3);
  hallDoors=specs.map((spec,index)=>createDoor(spec,index,specs.length));
  doorLayer.replaceChildren(...hallDoors.map(door=>door.button));
  resetHallDoors();
}
function findDoor(key) {return hallDoors.find(door=>door.key===key)??null;}
function positionRoomDoors() {
  for(const door of hallDoors){
    const percentX=100/playCanvas.width,percentY=100/playCanvas.height;
    door.button.style.left=(arcadeView.left+door.x*pixelsPerUnit)*percentX+'%';
    door.button.style.top=(arcadeView.top+(door.y-doorHeight/2)*pixelsPerUnit)*percentY+'%';
    door.button.style.width=doorWidth*pixelsPerUnit*percentX+'%';
    door.button.style.height=doorHeight*pixelsPerUnit*percentY+'%';
  }
}
function resetHallDoors() {
  hall.target=hall.entering=hall.near=hall.preview=hall.marked=null;
  hall.entryTime=0; hall.walking=false;
  for(const door of hallDoors)door.button.classList.remove('chosen');
  positionRoomDoors();
}
function walkToDoor(door) {
  if(phase!=='hub' || hall.entering || !hallDoors.includes(door))return;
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
    if(hall.entryTime>=entryDuration)passDoor(hall.entering);
    return;
  }
  const oldY=p.y;
  const manual=movePilot(dt,5.4);
  const manualY=p.y-oldY;
  if(manual){hall.target=null;hall.preview=null;}
  if(hall.target){
    if(Math.abs(hall.target.x-p.x)>.08)pilotFacingLeft=hall.target.x<p.x;
    // A deliberate click or space still commits the walk. Free movement never auto-selects a door.
    const quick=hallDoors.length===1 && preferences.quickDoors;
    move(p,hall.target,(quick?22:6.6)*dt);
  }
  hall.walking=manual || Boolean(hall.target);
  p.y=Math.max(upperDoorY-.1,p.y);
  if(!hallDoors.length){hall.near=null;return;}
  const closest=nearest(p,hallDoors);
  hall.near=dist(p,closest)<=1.65?closest:null;
  const door=hall.target || closest;
  // Doors sit in the top wall: walk up into one, or let the guide take you there.
  const towardsDoor=hall.target || manualY<0;
  if(towardsDoor && Math.abs(p.x-door.x)<.52 && Math.abs(p.y-door.y)<.40){
    hall.entering=door;hall.target=null;hall.entryTime=0;clearControlInputs();
    if(door.kind==='launch')sound.doors(['launch']);else sound.play('hatch');
  }
}
function updateHallGuide() {
  const route=hall.entering || hall.target, pointed=hall.preview || hall.near;
  const active=route || pointed;
  if(hall.marked!==active){
    hall.marked?.button.classList.remove('chosen');active?.button.classList.add('chosen');hall.marked=active;
  }
  let text=doorway?.prompt || (usingTouchInput()?'用摇杆走进舱门，或点门自动前往。':'用 WASD 或方向键走进舱门，也可点击舱门自动前往。');
  if(route)text=(hall.entering?'正在进入':'前往')+' · '+route.badge+' '+route.title;
  else if(pointed)text=pointed.badge+' · '+pointed.title+'　'+pointed.hint;
  else if(doorway?.kind==='exits')text+=usingTouchInput()?' 长按门牌看详情，轻点前往。':' 悬停或用 Tab 查看门后详情。';
  if(navigationHint.textContent!==text)navigationHint.textContent=text;
}

function markTransferHall(g) {
  // The rails connect the launch platform to each threshold in the top wall.
  g.lineWidth=1/pixelsPerUnit;
  for(const y of [3.35,6.55]){
    g.strokeStyle='#9aa0be54';g.beginPath();g.moveTo(1.10,y);g.lineTo(14.9,y);g.stroke();
    g.strokeStyle='#272444';g.beginPath();g.moveTo(1.10,y+.09);g.lineTo(14.9,y+.09);g.stroke();
  }
  for(const door of hallDoors){
    g.strokeStyle='#91c7c15c';g.beginPath();g.moveTo(door.x,3.35);g.lineTo(door.x,door.y+.68);g.stroke();
    g.fillStyle='#b2c8be8c';g.fillRect(door.x-.07,3.3,.14,.11);
  }
  g.strokeStyle='#b1a0b35c';g.setLineDash([.26,.13]);g.beginPath();
  g.ellipse(8,5,.95,.55,0,0,Math.PI*2);g.stroke();g.setLineDash([]);
}
function paintDoorIcon(door) {
  const top=door.y-doorHeight/2-.62, unit=1/12;
  if(door.kind==='battle'){
    // Plain battle doors carry a lamp in the colour of the band their reward leans towards.
    ctx.fillStyle='#120f22';ctx.fillRect(snap(door.x-.25),snap(top+.12),snap(.5),snap(.34));
    ctx.fillStyle=bands[door.band]?.color||nodeKinds.battle.signal;
    ctx.fillRect(snap(door.x-.17),snap(top+.2),snap(.34),snap(.18));
    return;
  }
  const icon=doorIcons[door.kind];
  if(!icon)return;
  const x0=snap(door.x-3.5*unit),y0=snap(top);
  ctx.fillStyle='#120f22';ctx.fillRect(x0-unit,y0-unit,9*unit,9*unit);
  ctx.fillStyle=nodeKinds[door.kind].signal;
  icon.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(row[i]==='X')ctx.fillRect(x0+i*unit,y0+j*unit,unit,unit);});
}
function paintDoor(door) {
  const x=snap(door.x-doorWidth/2),y=snap(door.y-doorHeight/2);
  const approach=Math.max(0,Math.min(1,(2.4-dist(p,door))/1.50));
  const reveal=door===hall.entering?1:.53+.47*approach;
  ctx.save();screenAxes();
  const sheet=doorSheets[door.style];
  if(sheet){
    const {image,x:sx,w,h}=sheet;
    if(reveal<1)ctx.drawImage(image,sx,0,w,h,x,y,doorWidth,doorHeight);
    const crop=Math.round(w*(1-reveal)/2),shown=w-2*crop;
    ctx.drawImage(image,sx+crop,h,shown,h,x+crop/w*doorWidth,y,doorWidth*shown/w,doorHeight);
  } else {
    ctx.fillStyle='#a49bc9';ctx.fillRect(x,y,doorWidth,doorHeight);
    ctx.fillStyle='#11172b';ctx.fillRect(x+.16,y+.16,doorWidth-.32,doorHeight-.28);
    ctx.fillStyle=nodeKinds[door.kind].signal;ctx.fillRect(x+.25,y+.10,doorWidth-.5,.09);
  }
  paintDoorIcon(door);
  ctx.restore();
}
function paintDoorway() {
  beginArcadeFrame();
  drawSectorLights(sector,t);
  if(hall.entering && ['launch','warp'].includes(hall.entering.kind))
    drawSectorTransit(hall.entering.kind==='warp'?nextSector():sector,hall.entering,hall.entryTime/entryDuration,true);
  if(hall.target){
    ctx.save();ctx.strokeStyle='#82e2c5';ctx.lineWidth=1/pixelsPerUnit;
    ctx.setLineDash([.14,.18]);ctx.lineDashOffset=-t*1.4;ctx.beginPath();
    ctx.moveTo(p.x,p.y);ctx.lineTo(hall.target.x,hall.target.y);ctx.stroke();ctx.restore();
  }
  for(const door of hallDoors)paintDoor(door);
  ctx.save();
  if(hall.entering)ctx.globalAlpha=Math.max(.10,1-hall.entryTime/entryDuration);
  drawPilot(hall.walking);ctx.restore();
}

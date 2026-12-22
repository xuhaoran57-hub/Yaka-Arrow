const arcadeRoot = new URL('art/arcade/',document.currentScript.src);
const playCanvas = document.getElementById('battlefield');
const arenaElement = playCanvas.closest('.arena');
const battleHudElement = document.querySelector('.battle-hud');
const pixelsPerUnit = 36;
const arcadeView = {cssUnit:36, left:0, top:0};
const roomDecks = [
  ['observation',1], ['drydock',-1], ['gantry',1], ['observation',1], ['drydock',1],
  ['reactor',-1], ['gantry',-1], ['hive',1], ['reactor',1], ['reactor',1],
  ['drydock',1], ['hive',-1], ['observation',-1],
  ['drydock',-1], ['hive',1], ['hive',-1], ['hive',1], ['drydock',1], ['reactor',-1],
  ['gantry',-1], ['observation',1], ['hive',-1], ['observation',-1], ['reactor',1],
  ['observation',1], ['drydock',1], ['reactor',1]
];
const actors = new Image();
const scarfSprites=new Image();
scarfSprites.src=new URL('scarves.png',arcadeRoot).href;
const spriteShadow=document.createElement('canvas');
const spriteFlash=document.createElement('canvas');
actors.onload = () => {
  for(const [sheet,color] of [[spriteShadow,'#211a3b'],[spriteFlash,'#fff6dc']]){
    sheet.width=actors.naturalWidth;sheet.height=actors.naturalHeight;
    const g=sheet.getContext('2d');
    g.drawImage(actors,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;
    g.fillRect(0,0,sheet.width,sheet.height);
  }
  if(typeof draw==='function' && typeof phase!=='undefined' && phase!=='play')draw();
};
actors.src = new URL('actors.png',arcadeRoot).href;

function resizeArcadeSurface() {
  if (!arenaElement) return false;
  // Layout dimensions stay in landscape coordinates even when the whole screen is rotated.
  const boxWidth=playCanvas.clientWidth, boxHeight=playCanvas.clientHeight;
  if (!boxWidth || !boxHeight) return false;
  // The touch HUD overlays the canvas. Keep actors and door targets below its bottom edge.
  const coveredTop=Math.max(0,battleHudElement.offsetTop+battleHudElement.offsetHeight-arenaElement.offsetTop);
  const fieldHeight=boxHeight-coveredTop;
  if (fieldHeight<=0) return false;
  const cssUnit=Math.min(boxWidth*.93/16,fieldHeight*.87/10);
  const width=Math.round(boxWidth*pixelsPerUnit/cssUnit), height=Math.round(boxHeight*pixelsPerUnit/cssUnit);
  const coveredPixels=height*coveredTop/boxHeight, fieldPixels=height-coveredPixels;
  const top=Math.round(coveredPixels+(fieldPixels-10*pixelsPerUnit)/2+fieldPixels*.012);
  const changed=playCanvas.width!==width || playCanvas.height!==height || arcadeView.top!==top || Math.abs(arcadeView.cssUnit-cssUnit)>.01;
  if (playCanvas.width!==width) playCanvas.width=width;
  if (playCanvas.height!==height) playCanvas.height=height;
  arcadeView.cssUnit=cssUnit;
  arcadeView.left=Math.round((width-16*pixelsPerUnit)/2);
  arcadeView.top=top;
  return changed;
}
function screenAxes() { ctx.setTransform(pixelsPerUnit,0,0,pixelsPerUnit,arcadeView.left,arcadeView.top); }
function snap(value) { return Math.round(value*pixelsPerUnit)/pixelsPerUnit; }

const floorMarks=document.createElement('canvas');
floorMarks.width=16*pixelsPerUnit; floorMarks.height=10*pixelsPerUnit;
const deckPreviewKeys=['gantry','observation','drydock','hive','reactor'];
const deckImages=new Map();
function deckForRoom(room){
  return room<0?['gantry',1]:room>=relayRoom?roomDecks[17]:room===sentinelRoom?roomDecks[9]:roomDecks[room]??roomDecks[sectorPlans[Math.floor((room-firstRotationRoom)/2)].bossRoom];
}
function loadDeck(key){
  if(!deckImages.has(key)){
    const img=new Image();
    img.src=new URL(key+'.png',arcadeRoot).href;
    deckImages.set(key,img);
    img.onerror=()=>deckImages.delete(key);
  }
  return deckImages.get(key);
}
// Rooms below zero: -1 is the base deck with its rails; -2 is a quiet chamber given an explicit deck.
function prepareRoomDeck(room,deck) {
  const [key,flip]=deck??deckForRoom(room);
  if (arenaElement) {
    const img=loadDeck(key);
    arenaElement.style.translate='';
    arenaElement.style.setProperty('--deck-x',flip);
    arenaElement.style.setProperty('--deck-preview-x',deckPreviewKeys.indexOf(key)*25+'%');
    if(arenaElement.dataset.deck!==key){
      arenaElement.dataset.deck=key;
      arenaElement.style.setProperty('--deck-image','none');
    }
    const show=()=>{if(arenaElement.dataset.deck===key)arenaElement.style.setProperty('--deck-image','url("'+img.src+'")');};
    if(img.complete && img.naturalWidth)show();
    else img.addEventListener('load',show,{once:true});
  }
  const g=floorMarks.getContext('2d');
  g.setTransform(pixelsPerUnit,0,0,pixelsPerUnit,0,0); g.clearRect(0,0,16,10);
  g.strokeStyle='#9e9cce50'; g.fillStyle='#aa91ae65'; g.lineWidth=1/pixelsPerUnit;
  function trace(points) {
    g.beginPath(); points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.stroke();
  }
  function arc(x,y,r,start,end) {g.beginPath();g.arc(x,y,r,start,end);g.stroke();}
  function chevrons(x,y,count) {
    for (let i=0;i<count;i++) {
      const left=x+i*.18;
      g.beginPath(); g.moveTo(left,y);g.lineTo(left+.10,y);g.lineTo(left+.23,y-.19);g.lineTo(left+.13,y-.19);g.fill();
    }
  }
  switch (room) {
    case -1:
      markTransferHall(g);
      break;
    case 0:
      for (const x of [2.4,11.9]) {trace([[x,8.2],[x,8.55],[x+1.35,8.55]]);chevrons(x+.08,8.42,5);}
      break;
    case 1:
      for (const x of [1.45,14.55]) {g.strokeRect(x-.2,2.4,.4,5.2); for(let y=2.6;y<7.5;y+=.5)trace([[x-.18,y],[x+.01,y]]);}
      break;
    case 2:
      for (const r of [.9,1.25,1.64]) arc(2.8,1.35,r,.12,1.52);
      trace([[1.8,1.35],[2.8,1.35],[3.9,2.45]]);break;
    case 4:
      for (const y of [0,6]) {
        g.fillStyle='#1b1833';g.fillRect(7.78,y,.44,4);
        g.fillStyle='#887eb0';g.fillRect(7.80,y,.06,4);
        g.fillStyle='#554968';g.fillRect(7.91,y,.22,4);
        g.fillStyle='#f6bf69';for(let k=.15;k<4;k+=.45)g.fillRect(7.93,y+k,.16,.08);
      } break;
    case 5:
      for (const r of [1,1.16,1.9]) arc(8,4,r,.3,5.75);break;
    case 6:
      for (const y of [1.05,8.85]) {trace([[1.4,y],[3.6,y],[4,y+.32],[5.1,y+.32]]);chevrons(11,y,6);}break;
    case 7:
      for(let j=0;j<2;j++)for(let i=0;i<4;i++) {
        const x=11.6+i*.49+j*.25,y=2.1+j*.43;
        trace(Array.from({length:7},(_,k)=>[x+.28*Math.cos((k+.5)*Math.PI/3),y+.28*Math.sin((k+.5)*Math.PI/3)]));
      } break;
    case 8:
      for(let j=0;j<3;j++){const d=j*.14;trace([[1,7+d],[3.1,7+d],[4.1,6+d],[5.9,6+d]]);trace([[15,3-d],[12.9,3-d],[11.9,4-d],[10.1,4-d]]);}break;
    case 13:
      for(const y of [3.2,6.2]){
        trace([[1,y],[5,y],[7,y-.65],[12,y-.65],[15,y]]);
        for(const x of [2,7.5,12])chevrons(x,y-.2,4);
      }break;
    case 14:case 15:
      for(const r of [1.5,1.65])arc(8,5,r,.15,5.9);
      for(const x of [4.8,10.8]){trace([[x,2.1],[x,3.2],[x+.65,3.6]]);chevrons(x,2.4,3);}break;
    case 17:
      for(const sign of [-1,1]){
        const x=d=>8+sign*d;
        trace([[x(0),7],[x(3),5.3],[x(4.8),3.1],[x(6),2.2]]);
        for(const d of [4.4,5.5])g.strokeRect(x(d)-.44,2,.88,.88);
      }break;
    case 18:
      for(const x of [5,11]){
        for(const r of [1.12,1.32])arc(x,3.65,r,.12,6.15);
        trace([[x,5],[x,5.6],[8,6.3]]);chevrons(x-.45,3.9,4);
      }break;
    case hatcheryRoom:
      for(const [x,y] of [[4,3],[10.8,4.8],[6.7,7]])for(const r of [.55,.69]){
        trace(Array.from({length:7},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3)]));
      }break;
    case beaconRoom:case lockdownRoom:
      for(const x of [3,13]){
        trace([[x,1.4],[x,3.5],[8,5],[16-x,6.5],[16-x,8.6]]);
        for(const r of [.25,.44])arc(x,3.5,r,0,2*Math.PI);
      }break;
    case galleryRoom:case regentRoom:{
      const x=room===galleryRoom?8:mirror?9.1:6.9;
      const top=room===galleryRoom?2.8:2.4,bottom=room===galleryRoom?6.5:8.3;
      for(const offset of [-.33,.33])trace([[x+offset,top],[x+offset,bottom]]);
      for(let y=top;y<bottom;y+=.45)g.fillRect(x-.39,y,.11,.06);
      if(room===regentRoom){
        for(const r of [1.32,1.48])arc(8,5.05,r,.12,6.16);
      }
      break;
    }
    case carrierRoom:{
      const lip=carrierDeckEdge-.24;
      g.fillStyle='#15162e70';g.fillRect(0,0,16,lip);
      g.fillStyle='#25223c';g.fillRect(0,lip-.09,16,.19);
      g.fillStyle='#ac7955';for(let x=.25;x<16;x+=.65)g.fillRect(x,lip,.30,.06);
      g.strokeStyle='#92cdb85c';
      for(const x of [5.5,10.5])trace([[x,lip],[x,3.65],[8+(x-8)*.6,2.65]]);
      break;
    }
    case 9:
      for(const r of [2.32,2.5,2.86])arc(8,5,r,0,Math.PI*2);
      for(let i=0;i<20;i++){const u=i*Math.PI/10,x=Math.cos(u),y=Math.sin(u);trace([[8+2.87*x,5+2.87*y],[8+3*x,5+3*y]]);}break;
  }
}
function beginArcadeFrame() {
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,playCanvas.width,playCanvas.height);
  ctx.imageSmoothingEnabled=false; screenAxes();
  ctx.drawImage(floorMarks,0,0,16,10);
}
function sprite(id,x,y,size,angle=0,flip=false,image=actors) {
  ctx.save();ctx.translate(snap(x),snap(y));ctx.rotate(angle);if(flip)ctx.scale(-1,1);
  if (actors.complete && actors.naturalWidth) {
    const cell=actors.naturalWidth/4, span=snap(size), offset=snap(-span/2);
    ctx.drawImage(image,(id%4)*cell,Math.floor(id/4)*cell,cell,cell,offset,offset,span,span);
  } else {
    ctx.fillStyle=id===11?'#ffd756':'#ada0c6'; ctx.fillRect(snap(-size*.28),snap(-size*.23),snap(size*.55),snap(size*.45));
    ctx.fillStyle='#303047';ctx.fillRect(snap(-size*.12),snap(-size*.16),snap(size*.25),snap(size*.15));
  }
  ctx.restore();
}
// Integer rasterization keeps diagonal trails, charge lines and sparks on the same pixel grid as the sprites.
function pixelLine(x,y,endX,endY,color,width=1) {
  if(!Number.isFinite(x+y+endX+endY))return;
  let ax=Math.round(x*pixelsPerUnit), ay=Math.round(y*pixelsPerUnit);
  const bx=Math.round(endX*pixelsPerUnit), by=Math.round(endY*pixelsPerUnit);
  const dx=Math.abs(bx-ax), dy=-Math.abs(by-ay), sx=ax<bx?1:-1, sy=ay<by?1:-1, half=Math.floor(width/2);
  let error=dx+dy; ctx.fillStyle=color;
  for (;;) {
    ctx.fillRect((ax-half)/pixelsPerUnit,(ay-half)/pixelsPerUnit,width/pixelsPerUnit,width/pixelsPerUnit);
    if(ax===bx && ay===by) break;
    const double=2*error;
    if(double>=dy){error+=dy;ax+=sx;}
    if(double<=dx){error+=dx;ay+=sy;}
  }
}

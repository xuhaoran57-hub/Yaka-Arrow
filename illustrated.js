const arcadeRoot = new URL('art/arcade/',document.currentScript.src);
const playCanvas = document.getElementById('battlefield');
const arenaElement = playCanvas.closest('.arena');
const pixelsPerUnit = 36;
const arcadeView = {cssUnit:36, left:0, top:0, turned:false, columns:16, rows:10};
const roomDecks = [
  ['observation',1], ['drydock',-1], ['gantry',1], ['observation',1], ['drydock',1],
  ['reactor',-1], ['gantry',-1], ['hive',1], ['reactor',1], ['reactor',1],
  ['drydock',1], ['hive',-1], ['observation',-1]
];
const actors = new Image();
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
  const box=playCanvas.getBoundingClientRect();
  if (!box.width || !box.height) return false;
  const turned=getComputedStyle(arenaElement).getPropertyValue('--turn-field').trim()==='1';
  const columns=turned?10:16, rows=turned?16:10;
  // Keep the full simulation inside the walkable deck, including at a phone's aspect ratio.
  // Portrait door plaques have two lines of screen-sized type below the last pair of doors.
  const captionBand=turned && document.body.dataset.scene==='hub'?Math.max(0,36-box.height*.035):0;
  const cssUnit=Math.min(box.width*(turned?.87:.93)/columns,(box.height-captionBand)*(turned?.93:.87)/rows);
  const width=Math.round(box.width*pixelsPerUnit/cssUnit), height=Math.round(box.height*pixelsPerUnit/cssUnit);
  const changed=playCanvas.width!==width || playCanvas.height!==height || turned!==arcadeView.turned || Math.abs(arcadeView.cssUnit-cssUnit)>.01;
  if (playCanvas.width!==width) playCanvas.width=width;
  if (playCanvas.height!==height) playCanvas.height=height;
  arcadeView.turned=turned; arcadeView.columns=columns; arcadeView.rows=rows; arcadeView.cssUnit=cssUnit;
  arcadeView.left=Math.round((width-columns*pixelsPerUnit)/2-(turned?width*.012:0));
  arcadeView.top=Math.round((height-rows*pixelsPerUnit)/2+(turned?-captionBand*height/(2*box.height):height*.012));
  arenaElement.style.setProperty('--deck-width',(turned?box.height:box.width)+'px');
  arenaElement.style.setProperty('--deck-height',(turned?box.width:box.height)+'px');
  arenaElement.style.setProperty('--deck-rotation',turned?'90deg':'0deg');
  return changed;
}
function fieldPoint(x,y) { return arcadeView.turned?{x:10-y,y:x}:{x,y}; }
function screenAxes() { ctx.setTransform(pixelsPerUnit,0,0,pixelsPerUnit,arcadeView.left,arcadeView.top); }
function snap(value) { return Math.round(value*pixelsPerUnit)/pixelsPerUnit; }

const floorMarks=document.createElement('canvas');
floorMarks.width=16*pixelsPerUnit; floorMarks.height=10*pixelsPerUnit;
// Rooms below zero: -1 is the base deck with its rails; -2 is a quiet chamber given an explicit deck.
function prepareRoomDeck(room,deck) {
  const [key,flip]=deck||(room<0?['gantry',1]:roomDecks[room]);
  if (arenaElement) {
    arenaElement.style.translate='';
    arenaElement.style.setProperty('--deck-image','url("'+new URL(key+'.png',arcadeRoot).href+'")');
    arenaElement.style.setProperty('--deck-x',flip);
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
    case 9:
      for(const r of [2.32,2.5,2.86])arc(8,5,r,0,Math.PI*2);
      for(let i=0;i<20;i++){const u=i*Math.PI/10,x=Math.cos(u),y=Math.sin(u);trace([[8+2.87*x,5+2.87*y],[8+3*x,5+3*y]]);}break;
  }
}
function beginArcadeFrame() {
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,playCanvas.width,playCanvas.height);
  ctx.imageSmoothingEnabled=false; screenAxes();
  if (arcadeView.turned) {ctx.translate(10,0);ctx.rotate(Math.PI/2);}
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

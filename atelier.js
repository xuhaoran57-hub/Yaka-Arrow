const enemySpriteSizes=[1.40,1.48,1.47,1.30,1.60,1.43,4.37,3.50,3.86,1.33];
const shadowOffsets=[.30,.41,.34,.19,.40,.27,.18,.32,.31,.43];
const pilotStride=[0,13,14,13];
let pilotFacingLeft=false;
const enemySize=e=>enemySpriteSizes[e.type]*(e.elite?1.3:1);

function groundShadow(x,y,radius,height) {
  // Three stepped spans form a hard pixel shadow directly under the feet.
  const x0=snap(x-radius), x1=snap(x+radius), top=snap(y-height);
  const inset=snap(radius*.23), row=Math.max(1/pixelsPerUnit,snap(height*.65));
  ctx.fillStyle='#241d43';ctx.fillRect(x0+inset,top,x1-x0-2*inset,row);
  ctx.fillStyle='#1c1838';ctx.fillRect(x0,top+row,x1-x0,row);
  ctx.fillRect(x0+inset,top+row*2,x1-x0-2*inset,row);
}
function drawEnemy(e) {
  const down=e.type===0 && Math.sin((t-e.spawn)*29+e.x*.55)>0;
  const flash=e.flashUntil>t, stagger=e.staggerUntil>t;
  const recoil=flash && Number.isFinite(e.recoilAngle)?Math.min(.1,(e.flashUntil-t)*3):0;
  const at=fieldPoint(e.x+(recoil?Math.cos(e.recoilAngle)*recoil:0),e.y+(recoil?Math.sin(e.recoilAngle)*recoil:0)), size=enemySize(e);
  const hover=e.type===0 || e.type===5, lift=hover?-.058+.044*Math.sin(t*6+e.spawn):0;
  const heading=e.angle+(arcadeView.turned?Math.PI/2:0);
  const facing=[0,1,2,4].includes(e.type) && Math.cos(heading)<0;
  ctx.save();screenAxes();
  const floorY=at.y+size*shadowOffsets[e.type];
  if(e.type>=6 && e.type<=8 && spriteShadow.width===actors.naturalWidth){
    ctx.save();ctx.translate(snap(at.x),snap(floorY));ctx.scale(.96,.17);
    sprite(e.type+1,0,0,size,0,false,spriteShadow);ctx.restore();
  }else groundShadow(at.x,floorY,size*(hover?.23:.35),size*.038);
  const tilt=stagger?.09*Math.sin((e.staggerUntil-t)*55):0;
  const angle=(e.type===3?Math.round(heading*8/Math.PI)*Math.PI/8:0)+tilt;
  sprite(down?15:e.type+1,at.x,at.y+lift,size,angle,facing,flash?spriteFlash:actors);
  ctx.restore();
}
function drawPilot(moving=keys.size>Number(keys.has(' '))) {
  const left=keys.has('a')||keys.has('arrowleft'), right=keys.has('d')||keys.has('arrowright');
  if(left!==right)pilotFacingLeft=left;
  const frame=moving?pilotStride[Math.floor(t*9)%pilotStride.length]:12;
  const at=fieldPoint(p.x,p.y);
  ctx.save();screenAxes();groundShadow(at.x,at.y+.60,.34,.066);
  if(inv>t)ctx.globalAlpha=Math.floor(t*12)%2?.58:.92;
  sprite(frame,at.x,at.y,1.53,0,pilotFacingLeft);ctx.restore();
}
function drawWhistleArrow() {
  if(a.state==='hand'){
    if(inCatchWindow())dial(p.x,p.y,.43+.18*a.catchRemaining/perfectCatchWindow,'#ffe5a2');
    const at=fieldPoint(p.x,p.y);ctx.save();screenAxes();
    sprite(11,at.x+(pilotFacingLeft?-.29:.29),at.y+.15,.34,pilotFacingLeft?-2.56:-.58);
    ctx.restore();return;
  }
  const angle=Math.round(a.heading*16/Math.PI)*Math.PI/16, powered=a.state==='out'&&a.power;
  sprite(11,a.x,a.y,powered?.61:.48,angle);
  if(a.hops>=3){
    const at=fieldPoint(a.x,a.y);
    caption('×'+a.hops,at.x,at.y-.39,.25,a.energy>=6?'#ffe79a':'#ffc4a0');
  }
}
function enemyBolt(b) {
  const dx=Math.cos(b.angle),dy=Math.sin(b.angle);
  pixelLine(b.x-.21*dx,b.y-.21*dy,b.x+.17*dx,b.y+.17*dy,'#242341',3);
  pixelLine(b.x-.12*dx,b.y-.12*dy,b.x+.17*dx,b.y+.17*dy,'#61dcd2',2);
  pixelLine(b.x+.04*dx,b.y+.04*dy,b.x+.16*dx,b.y+.16*dy,'#e0ffe4');
}
function dial(x,y,r,color) {
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1/pixelsPerUnit;
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/2,dx=Math.cos(angle),dy=Math.sin(angle);
    ctx.beginPath();ctx.arc(x,y,r,angle+.075,angle+Math.PI/2-.075);ctx.stroke();
    pixelLine(x+(r-.09)*dx,y+(r-.09)*dy,x+(r+.09)*dx,y+(r+.09)*dy,color);
  }
  ctx.restore();
}
function caption(text,x,y,height,fill) {
  const px=pixelsPerUnit, font=Math.max(8,Math.round(height*px));
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font='bold '+font+'px SimSun,"Microsoft YaHei",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const w=Math.ceil(ctx.measureText(text).width)+6, h=font+5;
  const cx=Math.max(w/2,Math.min(playCanvas.width-w/2,Math.round(arcadeView.left+x*px)));
  const cy=Math.max(h/2,Math.min(playCanvas.height-h/2,Math.round(arcadeView.top+y*px)));
  ctx.fillStyle='#151224';ctx.fillRect(Math.round(cx-w/2),Math.round(cy-h/2),w,h);
  ctx.fillStyle=fill;ctx.fillText(text,cx,cy+1);ctx.restore();
}
function drawWarnings(e,r) {
  const color=e.interruptible?'#f3c471':'#ff7582';
  if(e.action==='横扫' || e.action==='引力场')dial(e.x,e.y,e.action==='横扫'?2.3:5,color);
  else if(e.action!=='呼援' && e.action!=='装配'){
    const spread=e.action==='扫射'?.6:e.action==='扇射'?.38:e.action==='重炮'?.09:0;
    ctx.save();ctx.setLineDash([.14,.14]);
    for(const direction of spread?[e.angle-spread,e.angle+spread]:[e.angle]){
      line(e.x,e.y,e.x+20*Math.cos(direction),e.y+20*Math.sin(direction),color,1/pixelsPerUnit);
    }
    ctx.restore();
  }
  if(e.interruptible)dial(e.x,e.y,r+.11,color);
}
function drawEnemyStatus(e,elite,r) {
  const at=fieldPoint(e.x,e.y),size=enemySize(e);
  if(!elite && e.hp<e.maxHp){
    ctx.save();screenAxes();
    const x=snap(at.x-.32),y=snap(at.y-size*.49-.07);
    ctx.fillStyle='#141126';ctx.fillRect(x-1/pixelsPerUnit,y-1/pixelsPerUnit,.7,4/pixelsPerUnit);
    ctx.fillStyle='#fe6979';ctx.fillRect(x,y,snap(.64*e.hp/e.maxHp),2/pixelsPerUnit);ctx.restore();
  }
  if(e.charge)caption(e.action+(e.interruptible?' · 可断':''),at.x,at.y+r+.25,Math.max(.27,12/arcadeView.cssUnit),'#ffdc94');
}
// Faint guides make the hidden rules readable: links the chain can take from the first target,
// the line a recall would sweep, and a pulse while the arrow hovers. Off with the hint setting.
function segmentDistance(point,from,to) {
  const dx=to.x-from.x,dy=to.y-from.y,length=dx*dx+dy*dy;
  const u=length?Math.max(0,Math.min(1,((point.x-from.x)*dx+(point.y-from.y)*dy)/length)):0;
  return Math.hypot(point.x-from.x-u*dx,point.y-from.y-u*dy);
}
function drawChainGuides(target) {
  if(!preferences.hints)return;
  const reach=jumpReach(false),standing=live();
  ctx.save();ctx.setLineDash([.12,.16]);ctx.lineWidth=1/pixelsPerUnit;
  if(target){
    let frontier=[target];
    const seen=new Set(frontier);
    for(let hop=0;hop<2&&frontier.length;hop++){
      const reached=[];
      for(const from of frontier)for(const to of standing){
        if(seen.has(to)||dist(from,to)>reach)continue;
        seen.add(to);reached.push(to);
        ctx.strokeStyle=hop?'#deb56d38':'#deb56d70';
        ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
      }
      frontier=reached;
    }
  }else if(a.state==='out'||a.state==='wait'){
    ctx.strokeStyle='#ffa59270';
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    const sweep=has(5)?1.1:.6;
    for(const e of standing)if(segmentDistance(e,a,p)<=sweep)dial(e.x,e.y,enemySize(e)*.48+.14,'#ffa592');
  }
  ctx.restore();
  if(a.state==='wait')dial(a.x,a.y,.3+.12*Math.sin(t*9),'#ffd366');
}
function paintCombat(effectTime) {
  beginArcadeFrame();
  if(training)drawTrainingPosition();
  const target=a.state==='hand'?nearest(p,live()):null;
  drawChainGuides(target);
  for(const e of es){
    if(e.hp<=0)continue;
    const elite=e.boss || e.elite || (e.type>=6&&e.type<=8), r=enemySize(e)*(e.type===6?.37:elite?.41:.48);
    if(e.spawn>t){
      ctx.save();ctx.globalAlpha=.36;drawEnemy(e);ctx.restore();
      dial(e.x,e.y,r+.08,'#8aa6b4');continue;
    }
    if(elite)dial(e.x,e.y,r,e.elite?'#d9a85c':'#6a9eac');
    if(e.shieldUntil>t)dial(e.x,e.y,r+.2,Math.floor(t*10)%2?'#fff2d6':'#8fd3ff');
    if(e.breach>t)dial(e.x,e.y,r+.16,'#ff7582');
    if(e===target)dial(e.x,e.y,r+.11,'#deb56d');
    if(e.knot>t)dial(e.x,e.y,r+.04,'#92ffe3');
    if(e.charge)drawWarnings(e,r);
    drawEnemy(e);
    if(e.type===4){
      ctx.beginPath();ctx.arc(e.x,e.y,r+.04,e.angle-1.1,e.angle+1.1);ctx.strokeStyle='#a0eee4';ctx.lineWidth=.064;ctx.stroke();
    }
    drawEnemyStatus(e,elite,r);
  }
  drawPilot();drawArrowWake(effectTime);drawWhistleArrow();drawArrowImpacts(effectTime);
  for(const b of shots)enemyBolt(b);
  for(const f of fx){
    const at=fieldPoint(f.x,f.y);
    caption(f.msg,at.x,at.y-.62,Math.max(.27,12/arcadeView.cssUnit),'#ffdb8a');
  }
  drawCombatEdges(effectTime);
}

function drawCombatEdges(now){
  const hurtAge=now-(p.hurtAt??-1), hurt=hurtAge>=0 && hurtAge<.18;
  if(arenaElement){
    const shake=hurt && preferences.shake && phase==='play';
    const offset=shake?Math.round(3*(1-hurtAge/.18)*Math.cos(hurtAge*110)):0;
    const translation=offset?offset+'px '+Math.round(-offset/2)+'px':'';
    if(arenaElement.style.translate!==translation)arenaElement.style.translate=translation;
  }
  if(!hurt && resonanceUntil<=now)return;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.strokeStyle=hurt?'#ff566e':'#ffd574';
  const intensity=hurt?1-hurtAge/.18:.65+.22*Math.cos(now*8);
  for(const width of [15,6,2]){
    ctx.globalAlpha=intensity*(width===15?.18:width===6?.4:.9);
    ctx.lineWidth=width*2;ctx.strokeRect(0,0,playCanvas.width,playCanvas.height);
  }
  ctx.restore();
}

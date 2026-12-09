const enemySpriteSizes=[1.40,1.48,1.47,1.30,1.60,1.43,4.37,3.50,3.86,1.33,4.6,2.8,1.65,1.7,1.62,1.5,1.28,1.56,1.52];
const shadowOffsets=[.30,.41,.34,.19,.40,.27,.18,.32,.31,.43];
const pilotStride=[0,13,14,13];
let pilotFacingLeft=false;
const enemySize=e=>(e.type===rigPartType?.95:rotationActor(e)?2.55:enemySpriteSizes[e.type])*(e.elite?1.3:1);

function groundShadow(x,y,radius,height) {
  // Three stepped spans form a hard pixel shadow directly under the feet.
  const x0=snap(x-radius), x1=snap(x+radius), top=snap(y-height);
  const inset=snap(radius*.23), row=Math.max(1/pixelsPerUnit,snap(height*.65));
  ctx.fillStyle='#241d43';ctx.fillRect(x0+inset,top,x1-x0-2*inset,row);
  ctx.fillStyle='#1c1838';ctx.fillRect(x0,top+row,x1-x0,row);
  ctx.fillRect(x0+inset,top+row*2,x1-x0-2*inset,row);
}
function mirrorGem(x,y,r,light){
  ctx.fillStyle='#201e42';ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.74,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.74,y);ctx.closePath();ctx.fill();
  ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(x,y-r*.8);ctx.lineTo(x+r*.52,y);ctx.lineTo(x,y+r*.67);ctx.closePath();ctx.fill();
  pixelLine(x-r*.52,y,x,y-r*.76,'#ebfff2',2);pixelLine(x-r*.48,y,x,y+r*.65,'#4d969f');
}
function drawMirrorWall(wall){
  const x=wall.left,y=wall.top,w=wall.right-x,h=wall.bottom-y,pixel=1/pixelsPerUnit;
  ctx.save();
  ctx.fillStyle='#1a1836bf';ctx.fillRect(x+.11,y+.13,w,h);
  ctx.fillStyle='#262241';ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#9579bc';ctx.fillRect(x+pixel,y+pixel,w-2*pixel,h-2*pixel);
  ctx.fillStyle='#3d547b';ctx.fillRect(x+.09,y+.1,w-.18,h-.2);
  for(let i=0;i<4;i++){
    const top=y+.16+i*.73;
    ctx.fillStyle=i%2?'#43768d':'#526e94';ctx.fillRect(x+.11,top,w-.22,.65);
    pixelLine(x+.11,top+.50,x+w-.12,top+.22,'#b3f4df',2);
    pixelLine(x+.12,top+.60,x+w-.13,top+.33,'#779fc5');
  }
  for(const ey of [y,y+h-.11]){
    ctx.fillStyle='#241e3b';ctx.fillRect(x-.06,ey,w+.12,.12);
    pixelLine(x+.06,ey+.04,x+w-.06,ey+.04,'#f1cc90',2);
  }
  ctx.restore();
}
function drawEnemy(e,now=t) {
  if(e.type===rigPartType || rotationActor(e)){drawRigActor(e);return;}
  // Use stepped poses so windup, discharge, impact and destruction read at sprite resolution.
  function poseAxes(){
    screenAxes();
    const dead=e.hp<=0 && Number.isFinite(e.defeatedAt),age=now-e.defeatedAt;
    const falling=dead?Math.min(3,Math.floor(age/.055)):0;
    const wind=e.charge && e.until>t?Math.max(0,3-Math.floor((e.until-t)/.16)):0;
    const fired=t-(e.firedAt??-1)<.13;
    if(!dead && !wind && !fired && !(e.flashUntil>t))return;
    ctx.translate(e.x,e.y);
    if(dead){
      ctx.globalAlpha*=1-falling*.24;ctx.translate(0,falling*.06);ctx.scale(1+falling*.11,1-falling*.21);
    }else{
      const kick=fired?-.10:e.flashUntil>t?-.05:wind*.025;
      ctx.translate(Math.cos(e.angle)*kick,Math.sin(e.angle)*kick);ctx.scale(1+wind*.025,1-wind*.024);
    }
    ctx.translate(-e.x,-e.y);
  }
  if(e.pillar){
    const {x,y}=e,age=t-(e.rangAt??-1),ring=age>=0 && age<.4;
    ctx.save();screenAxes();groundShadow(x,y+.48,.44,.05);
    for(const side of [-1,1]){
      pixelLine(x+side*.34,y+.42,x+side*.29,y-.32,'#443955',5);
      pixelLine(x+side*.30,y+.34,x+side*.30,y-.36,'#e0b778',2);
      pixelLine(x+side*.30,y-.36,x+side*.18,y-.54,'#ffe4a2',2);
    }
    mirrorGem(x,y,.30,ring?'#fffbd0':'#6effdf');
    if(ring)dial(x,y,.4+age*2.1,'#f8e298');
    ctx.restore();return;
  }
  if(e.prism){
    ctx.save();screenAxes();groundShadow(e.x,e.y+.22,.3,.05);
    if(e.relayPost){
      pixelLine(e.x,e.y+.34,e.x,e.y,'#62cbbc',4);
      dial(e.x,e.y,.36,'#91f4d9');
    }
    mirrorGem(e.x,e.y,e.relayPost?.21:.35+.025*Math.sin(t*4),e.relayPost?'#abffe3':'#c7a9ff');ctx.restore();return;
  }
  if(e.type===mirrorMachineType){
    const {x,y}=e,light=e.flashUntil>t?'#fff7de':e.replay?'#ff98c8':'#bda1ff';
    ctx.save();poseAxes();groundShadow(x,y+.43,.48,.07);
    for(const side of [-1,1]){
      pixelLine(x+side*.13,y+.33,x+side*.45,y+.13,'#70668d',5);
      pixelLine(x+side*.45,y+.13,x+side*.36,y-.31,'#d0b2de',3);
      mirrorGem(x+side*.36,y-.28,.14,light);
    }
    mirrorGem(x,y-.05,.41,light);ctx.restore();return;
  }
  if(e.type===reflectorType){
    const {x,y}=e;
    ctx.save();poseAxes();groundShadow(x,y+.43,.53,.06);
    sprite(2,x,y,1.5,0,false,e.flashUntil>t?spriteFlash:actors);
    if(reflectsArrow(e)){
      for(const side of [-1,1]){
        pixelLine(x+side*.49,y-.29,x+side*.41,y+.23,'#91e6ed',5);
        pixelLine(x+side*.41,y+.23,x,y+.45,'#dbffff',4);
      }
      mirrorGem(x,y+.04,.23,'#bdf9ff');
    }else mirrorGem(x,y+.04,.19,'#ffa96b');
    ctx.restore();return;
  }
  if(e.type===tetherType){
    const {x,y}=e,flash=e.flashUntil>t,lit=a.tetherFirst===e;
    ctx.save();poseAxes();groundShadow(x,y+.40,.46,.05);
    sprite(5,x,y+.04,1.18,0,false,flash?spriteFlash:actors);
    for(const side of [-1,1]){
      pixelLine(x+side*.25,y-.08,x+side*.40,y-.31,'#55436f',4);
      pixelLine(x+side*.40,y-.31,x+side*.28,y-.37,'#b99ade',2);
    }
    mirrorGem(x,y-.21,lit ? .24 : .17,flash?'#fff9dc':lit?'#ffcf78':'#adf9e2');
    ctx.restore();return;
  }
  if(e.type===jammerType){
    const {x,y}=e,light=e.flashUntil>t?'#fff6d5':'#ffbd62';
    ctx.save();poseAxes();groundShadow(x,y+.47,.5,.06);
    for(const side of [-1,1]){
      pixelLine(x+side*.20,y+.21,x+side*.46,y+.44,'#8490aa',5);
      pixelLine(x+side*.25,y+.08,x+side*.25,y-.48,'#65516a',5);
      pixelLine(x+side*.37,y-.42,x+side*.13,y-.42,light,3);
      pixelLine(x+side*.33,y-.27,x+side*.17,y-.27,'#da8552',2);
    }
    pixelLine(x-.35,y+.11,x+.35,y+.11,'#34344e',8);
    pixelLine(x-.23,y+.08,x+.23,y+.08,light,3);
    ctx.restore();return;
  }
  if(e.type===catcherType){
    const {x,y}=e,held=arrowHeldBy(e),gap=held ? .10 : .45;
    ctx.save();poseAxes();groundShadow(x,y+.47,.55,.06);
    sprite(5,x,y+.16,1.12,0,false,e.flashUntil>t?spriteFlash:actors);
    for(const side of [-1,1]){
      const elbow=x+side*.52,jaw=x+side*gap;
      pixelLine(x+side*.24,y+.29,elbow,y+.04,'#644763',6);
      pixelLine(elbow,y+.04,elbow,y-.22,'#e5a55c',5);
      pixelLine(elbow,y-.22,jaw,y-.34,'#ffcc79',4);
      pixelLine(jaw,y-.34,jaw,y-.12,held?'#fff7bc':'#b9dade',3);
    }
    if(held){
      const remaining=(held.heldUntil-t)/gripDuration;
      pixelLine(x-.48,y+.68,x+.48,y+.68,'#45344c',4);
      pixelLine(x-.48,y+.68,x-.48+.96*remaining,y+.68,'#ffd170',3);
    }
    ctx.restore();return;
  }
  if(e.type===hiveType || e.type===beaconType){
    const {x,y}=e,flash=e.flashUntil>t;
    ctx.save();poseAxes();groundShadow(x,y+.53,.47,.06);
    if(e.type===hiveType){
      sprite(5,x,y,1.52,0,false,flash?spriteFlash:actors);
      for(const [dx,dy] of [[-.27,.08],[.27,.08],[0,-.22]]){
        mirrorGem(x+dx,y+dy,.21,flash?'#fff4d5':'#ffba69');
        pixelLine(x+dx-.16,y+dy+.17,x+dx+.16,y+dy+.17,'#ad754f',2);
      }
    }else{
      for(const sign of [-1,1]){
        pixelLine(x,y+.37,x+sign*.38,y+.52,'#8895b8',4);
        pixelLine(x+sign*.34,y-.44,x+sign*.34,y-.10,'#bc9ff2',3);
        pixelLine(x+sign*.34,y-.10,x,y+.12,'#dec9ff',2);
      }
      pixelLine(x,y+.4,x,y-.43,'#757490',5);
      mirrorGem(x,y-.39,.26,flash?'#fff4d5':'#a5f7e0');
    }
    ctx.restore();return;
  }
  if(e.type===regentType){
    ctx.save();poseAxes();groundShadow(e.x,e.y+.59,.95,.1);
    const sheet=e.flashUntil>t?spriteFlash:actors,shield=e.shieldFlash>t?'#fff3cd':e.phase===2?'#ffb489':'#94e4eb';
    for(const side of [-1,1])sprite(5,e.x+side*.69,e.y+.05,1.52,0,side<0,sheet);
    sprite(9,e.x,e.y,2,0,false,sheet);
    const core=regentCore(e);
    mirrorGem(core.x,core.y,.30+.025*Math.sin(t*5),e.flashUntil>t?'#fff4c1':'#76ffe1');
    const rim=[[-1,.08],[-.85,.44],[-.48,.64],[0,.72],[.48,.64],[.85,.44],[1,.08]];
    for(let i=1;i<rim.length;i++){
      const [x,y]=rim[i-1],[X,Y]=rim[i];
      pixelLine(e.x+x,e.y+y,e.x+X,e.y+Y,'#25283f',6);
      pixelLine(e.x+x,e.y+y,e.x+X,e.y+Y,shield,3);
    }
    ctx.restore();return;
  }
  if(e.type===carrierType){
    const sheet=e.flashUntil>t?spriteFlash:actors,beam=e.phase===2?'#ffa564':'#85edcd';
    ctx.save();poseAxes();groundShadow(e.x,e.y+.92,1.85,.13);
    for(const side of [-1,1]){
      const x=e.x+side*1.35;
      sprite(8,x,e.y+.13,2.25,0,side<0,sheet);
      pixelLine(x-.23,e.y+.56,x+.23,e.y+.56,beam,2);
    }
    sprite(9,e.x,e.y-.05,3.15,0,false,sheet);
    ctx.restore();return;
  }
  const down=e.type===0 && Math.sin((t-e.spawn)*29+e.x*.55)>0;
  const flash=e.flashUntil>t, stagger=e.staggerUntil>t;
  const recoil=flash && Number.isFinite(e.recoilAngle)?Math.min(.1,(e.flashUntil-t)*3):0;
  const x=e.x+(recoil?Math.cos(e.recoilAngle)*recoil:0), y=e.y+(recoil?Math.sin(e.recoilAngle)*recoil:0), size=enemySize(e);
  const hover=e.type===0 || e.type===5, lift=hover?-.058+.044*Math.sin(t*6+e.spawn):0;
  const facing=[0,1,2,4].includes(e.type) && Math.cos(e.angle)<0;
  ctx.save();poseAxes();
  const floorY=y+size*shadowOffsets[e.type];
  if(e.type>=6 && e.type<=8 && spriteShadow.width===actors.naturalWidth){
    ctx.save();ctx.translate(snap(x),snap(floorY));ctx.scale(.96,.17);
    sprite(e.type+1,0,0,size,0,false,spriteShadow);ctx.restore();
  }else groundShadow(x,floorY,size*(hover?.23:.35),size*.038);
  const tilt=stagger?.09*Math.sin((e.staggerUntil-t)*55):0;
  const angle=(e.type===3?Math.round(e.angle*8/Math.PI)*Math.PI/8:0)+tilt;
  sprite(down?15:e.type+1,x,y+lift,size,angle,facing,flash?spriteFlash:actors);
  ctx.restore();
}
function drawPilot(moving=keys.size>Number(keys.has(' '))) {
  const left=keys.has('a')||keys.has('arrowleft'), right=keys.has('d')||keys.has('arrowright');
  if(left!==right)pilotFacingLeft=left;
  const frame=moving?pilotStride[Math.floor(t*9)%pilotStride.length]:12;
  ctx.save();screenAxes();groundShadow(p.x,p.y+.60,.34,.066);
  if(inv>t)ctx.globalAlpha=Math.floor(t*12)%2?.58:.92;
  sprite(frame,p.x,p.y,1.53,0,pilotFacingLeft);
  const scarf=outfitOptions.scarf.indexOf(outfit.scarf);
  if(scarf>0 && scarfSprites.naturalWidth){
    ctx.translate(snap(p.x),snap(p.y));if(pilotFacingLeft)ctx.scale(-1,1);
    const span=snap(1.53),offset=snap(-span/2);
    ctx.drawImage(scarfSprites,[0,12,13,14].indexOf(frame)*128,(scarf-1)*128,128,128,offset,offset,span,span);
  }
  ctx.restore();
}
function drawWhistleArrow(arrow=a) {
  const heavy=voyageArrow==='重鸣';
  if(has(moduleEffects.everring)){
    const hand=arrow.state==='hand',x=hand?p.x:arrow.x,y=hand?p.y+.55:arrow.y;
    const heading=hand?-Math.PI/2:arrow.heading,dx=Math.cos(heading),dy=Math.sin(heading);
    const beat=m.ringBeat??0,flashed=t-(m.lastRing??-1)<.23;
    for(let i=0;i<3;i++){
      const tail=hand?0:.27+i*.11,across=hand?(i-1)*.14:0;
      const lx=x-tail*dx-across*dy,ly=y-tail*dy+across*dx;
      ctx.fillStyle=flashed || i<beat?'#ffe091':'#63556d';
      ctx.fillRect(snap(lx-.045),snap(ly-.045),.09,.09);
    }
  }
  if(arrow.state==='hand'){
    if(arrow===a && inCatchWindow())dial(p.x,p.y,.43+.18*arrow.catchRemaining/perfectCatchWindow,'#ffe5a2');
    ctx.save();screenAxes();
    sprite(11,p.x+(pilotFacingLeft?-.29:.29)*(arrow===twinArrow?-1:1),p.y+.15,heavy?.45:.34,pilotFacingLeft?-2.56:-.58);
    ctx.restore();return;
  }
  const angle=Math.round(arrow.heading*16/Math.PI)*Math.PI/16, powered=arrow.state==='out'&&outboundPowered(arrow);
  sprite(11,arrow.x,arrow.y,(powered?.61:.48)*(heavy?1.3:1),angle);
  if(arrow===twinArrow){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    pixelLine(arrow.x-.28*dx,arrow.y-.28*dy,arrow.x,arrow.y,'#9bffeb',2);
  }
  if(heavy){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    pixelLine(arrow.x-.13*dx+.1*dy,arrow.y-.13*dy-.1*dx,arrow.x-.13*dx-.1*dy,arrow.y-.13*dy+.1*dx,'#ffe19b',2);
  }
  if(arrow.hops>=3){
    caption('×'+arrow.hops,arrow.x,arrow.y-.39,.25,arrow.energy>=6?'#ffe79a':'#ffc4a0');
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
  else if(e.action!=='呼援' && (e.action!=='装配' || e.type===carrierType)){
    const spread=e.action==='扫射'?.6:e.action==='扇射'?(e.type===carrierType && e.phase===2?.57:.38)
      :e.action==='重炮'?.09:e.action==='装配' && e.phase===2?.18:0;
    ctx.save();ctx.setLineDash([.14,.14]);
    const offsets=e.action==='回声齐射'?[-.6,-.3,0,.3,.6]:spread?[-spread,spread]:[0];
    for(const offset of offsets){
      const direction=e.angle+offset;
      line(e.x,e.y,e.x+20*Math.cos(direction),e.y+20*Math.sin(direction),color,1/pixelsPerUnit);
    }
    ctx.restore();
  }
  if(e.interruptible)dial(e.x,e.y,r+.11,color);
}
function drawEnemyStatus(e,elite,r) {
  const size=enemySize(e);
  if(e.resonanceShield>0){dial(e.x,e.y,r+.19,'#8ee7ff');caption('盾 '+Math.ceil(e.resonanceShield),e.x,e.y-r-.34,.27,'#c2f1ff');}
  if(e.elite==='共鸣')mirrorGem(e.x+r*.8,e.y-r*.8,.14,'#8ee7ff');
  if(e.listenUntil>t)dial(e.x,e.y,r+.11,'#ffd78b');
  if(preferences.hints && e.knot>t){
    const y=Math.max(.36,e.y-size*.5-.27);
    caption('◇ '+Math.ceil(e.knot-t)+'s',Math.max(.7,Math.min(15.3,e.x)),y,Math.max(.27,12/arcadeView.cssUnit),'#baffdf');
  }
  if(e.knot>t && e.etch){
    for(let i=0;i<e.etch;i++)pixelLine(e.x-.16+i*.19,e.y-r-.20,e.x-.08+i*.19,e.y-r-.32,'#baffdf',2);
  }
  if(e.aftermarks?.length)dial(e.x,e.y,.24+Math.max(0,e.aftermarks[0]-t)*.86,'#fff2ad');
  if(e.rests?.length){
    const x=e.x+.55,y=e.y-.64;
    line(x-.09,y-.18,x+.07,y-.05,'#ffdf8d',.075);
    line(x+.07,y-.05,x-.07,y+.08,'#ffdf8d',.075);
    line(x-.07,y+.08,x+.08,y+.18,'#ffdf8d',.075);
  }
  if(!elite && e.hp<e.maxHp){
    ctx.save();screenAxes();
    const x=snap(e.x-.32),y=snap(e.y-size*.49-.07);
    ctx.fillStyle='#141126';ctx.fillRect(x-1/pixelsPerUnit,y-1/pixelsPerUnit,.7,4/pixelsPerUnit);
    ctx.fillStyle='#fe6979';ctx.fillRect(x,y,snap(.64*e.hp/e.maxHp),2/pixelsPerUnit);ctx.restore();
  }
  if(e.charge){
    const carrier=e.type===carrierType;
    const cut=e.interruptible && (!carrier || (canInterrupt(e) && live().some(drone=>drone.bay)));
    caption(e.action+(cut?' · 可断':''),carrier?e.x+2.65:e.x,carrier?e.y+1.18:e.y+r+.25,Math.max(.27,12/arcadeView.cssUnit),'#ffdc94');
  }
}
// Faint guides make the hidden rules readable: links the chain can take from the first target,
// the line a recall would sweep, and a pulse while the arrow hovers. Off with the hint setting.
function segmentDistance(point,from,to) {
  const dx=to.x-from.x,dy=to.y-from.y,length=dx*dx+dy*dy;
  const u=length?Math.max(0,Math.min(1,((point.x-from.x)*dx+(point.y-from.y)*dy)/length)):0;
  return Math.hypot(point.x-from.x-u*dx,point.y-from.y-u*dy);
}
function drawChainGuides(target,arrow=a) {
  if(!preferences.hints)return;
  const standing=live(true),wall=mirrorWallAt(t,wallArrowMargin);
  ctx.save();ctx.setLineDash([.12,.16]);ctx.lineWidth=1/pixelsPerUnit;
  if(target && voyageArrow==='静默'){
    const aim=outboundAim(target,p),end=silentEndpoint(p,Math.atan2(aim.y-p.y,aim.x-p.x));
    const stop=wall?wallEntry(p,end,wall)??1:1;
    const tip={x:p.x+(end.x-p.x)*stop,y:p.y+(end.y-p.y)*stop},plate=plateContact(p,tip);
    line(p.x,p.y,plate?.x??tip.x,plate?.y??tip.y,'#deb56d70',1/pixelsPerUnit);
    if(plate)line(plate.x,plate.y,plate.end.x,plate.end.y,'#f8c77799',1/pixelsPerUnit);
  }else if(target){
    let frontier=[target];
    const seen=new Set(frontier);
    for(let hop=0;hop<2&&frontier.length;hop++){
      const reached=[];
      const color=arrow===twinArrow?(hop?'#91efdf38':'#91efdf70'):(hop?'#deb56d38':'#deb56d70');
      for(const from of frontier){
        if(reflectsArrow(from))continue;
        const reach=jumpReach(false,from,m.chaseLinks>hop && m.chaseUntil>t?2:0);
        for(const to of standing){
          if(inSilenceField(from) && !(from.pillar && to===boss))continue;
          if((from.prism && !from.relayPost && to.boss) || seen.has(to)||dist(from,to)>reach || (wall && wallEntry(from,outboundAim(to,from),wall)!==null))continue;
          seen.add(to);reached.push(to);
          line(from.x,from.y,to.x,to.y,color,1/pixelsPerUnit);
        }
      }
      frontier=reached;
    }
  }else if(arrow.state==='out'||arrow.state==='wait'||arrow.state==='held'||((wall || voyageArrow!=='标准' || has(moduleEffects.wideTrack)) && arrow.state==='back')){
    const points=wall?mirrorRecallPreview(arrow):[arrow,p];
    const sweep=arrow.state==='back'?arrow.returnRadius:recallRadius();
    ctx.beginPath();ctx.moveTo(arrow.x,arrow.y);for(const point of points.slice(1))ctx.lineTo(point.x,point.y);
    if((voyageArrow==='重鸣' || has(moduleEffects.wideTrack)) && !has(18)){
      ctx.save();ctx.setLineDash([]);ctx.lineJoin='round';ctx.lineWidth=2*sweep;ctx.strokeStyle='#ffcf7c16';ctx.stroke();ctx.restore();
    }
    ctx.strokeStyle=arrow===twinArrow?'#91efdfad':'#ffa59288';ctx.stroke();
    for(const e of standing){
      if(e.pillar || (has(18) && !reflectsArrow(e) && !e.part && !(boss?.type===tideBoss && e===boss)) || (e.type===carrierType && !arrow.visited?.has(e)) || !mirrorGuideHits(e,points,sweep,arrow))continue;
      const spot=e.type===regentType?regentCore(e):e;
      dial(spot.x,spot.y,e.type===regentType?.41:enemySize(e)*.48+(arrow===twinArrow?.21:.14),arrow===twinArrow?'#91efdf':'#ffa592');
    }
  }
  ctx.restore();
  if(arrow.state==='wait'){
    dial(arrow.x,arrow.y,.3+.12*Math.sin(t*9),'#ffd366');
    if(hoverBoostReady(arrow))dial(arrow.x,arrow.y,.5,'#fff3bf');
  }
}
function drawTetherLink(){
  const pair=es.filter(e=>e.type===tetherType && e.hp>0 && e.spawn<=t);
  if(pair.length!==2)return;
  const [one,two]=pair,x=(one.x+two.x)/2,y=(one.y+two.y)/2-.73;
  ctx.save();
  for(const member of pair){
    const anchorY=member.y-.23,span=a.tetherOpen ? .52 : 1;
    const endX=member.x+(x-member.x)*span,endY=anchorY+(y-anchorY)*span;
    pixelLine(member.x,anchorY,endX,endY,'#392b50',4);
    pixelLine(member.x,anchorY,endX,endY,a.tetherOpen?'#9888ad':member===a.tetherFirst?'#ffd781':'#a4ebda',2);
  }
  if(!a.tetherOpen)mirrorGem(x,y,.14,a.tetherFirst?'#ffcf78':'#b3f5ec');
  ctx.restore();
}
function drawMirrorReplay(echo){
  const warning=t<echo.start;
  ctx.save();
  ctx.beginPath();ctx.moveTo(echo.x,echo.y);
  for(let i=echo.index;i<echo.path.length;i++)ctx.lineTo(echo.path[i].x,echo.path[i].y);
  ctx.lineWidth=.12;ctx.strokeStyle='#33213e';ctx.stroke();
  ctx.lineWidth=.065;ctx.strokeStyle=warning?'#ffa7dc':'#d88dcb';
  ctx.setLineDash([.20,.12]);ctx.lineDashOffset=-t*1.4;ctx.stroke();ctx.setLineDash([]);
  if(warning){
    const end=echo.path.at(-1);
    dial(end.x,end.y,.38+.08*Math.sin(t*10),'#ffa7dc');
  }
  mirrorGem(echo.x,echo.y,warning ? .18 : .30,warning?'#cb96d6':'#fff1fb');
  ctx.restore();
}
function paintCombat(effectTime) {
  beginArcadeFrame();
  if(roomTerrain.length)drawRoomTerrain();
  if(rotationActor(boss))drawBossArena(boss);
  const wall=mirrorWallAt(t);
  if(wall)drawMirrorWall(wall);
  if(isFinalCore(boss) && boss.phase===3){
    ctx.save();ctx.fillStyle='#7662a72b';ctx.fillRect(0,0,16,10);
    ctx.strokeStyle='#d6aaf0a8';ctx.lineWidth=1/pixelsPerUnit;
    ctx.setLineDash([.32,.16]);ctx.strokeRect(.12,.12,15.76,9.76);
    for(const pillar of es)if(pillar.pillar){
      line(pillar.x,pillar.y,boss.x,boss.y,'#a6f3cf80',1/pixelsPerUnit);
    }
    ctx.restore();
  }
  function drawSilenceField(x,y,radius=beaconRadius){
    ctx.save();ctx.fillStyle='#aa93df15';ctx.strokeStyle='#d9b4ff9c';
    ctx.lineWidth=1/pixelsPerUnit;ctx.setLineDash([.20,.14]);ctx.lineDashOffset=-t*.24;
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  if(wave===1 && encounter?.formation===8 && outerOpeningWave(n,encounter,silenceLevel)===outerFlankWave){
    const from=waveReserve.length?{x:mirror?16-outerFlankBee[1]:outerFlankBee[1],y:outerFlankBee[2]}:
      es.find(e=>e.flanking && e.hp>0);
    if(from){
      const exit=outerFlankExit(mirror),signal='#ffb579';
      ctx.save();ctx.setLineDash([.20,.13]);ctx.lineDashOffset=-t;
      line(from.x,from.y,exit.x,exit.y,signal,1.5/pixelsPerUnit);
      ctx.setLineDash([]);ctx.translate(exit.x,exit.y);ctx.rotate(Math.atan2(exit.y-from.y,exit.x-from.x));
      line(-.34,-.17,0,0,signal,2/pixelsPerUnit);line(-.34,.17,0,0,signal,2/pixelsPerUnit);ctx.restore();
      dial(from.x,from.y,.55+.08*Math.sin(t*7),signal);
    }
  }
  const central=centralSilence();
  if(central)drawSilenceField(central.x,central.y);
  for(const e of es)if(e.elite==='静默' && e.hp>0 && e.spawn<=t)drawSilenceField(e.x,e.y,1.5);
  for(const e of es)if((e.type===beaconType || (isFinalCore(e) && e.phase===2)) && e.hp>0 && e.spawn<=t)drawSilenceField(e.x,e.y);
  if(n===freightRoom)for(const e of es)if(activeJammer(e)){
    ctx.save();ctx.fillStyle='#e19a4216';ctx.strokeStyle='#ffc16eaa';
    ctx.lineWidth=1/pixelsPerUnit;ctx.setLineDash([.32,.09,.06,.09]);
    ctx.beginPath();ctx.arc(e.x,e.y,jammerRadius,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  if(training)drawTrainingPosition();
  const target=arrowsHome()?firstTarget():null;
  const twinTarget=twinArrow && target?firstTarget(target):null;
  drawChainGuides(target);
  if(twinArrow)drawChainGuides(twinTarget,twinArrow);
  if(n===escortRoom)drawTetherLink();
  if(n===galleryRoom)for(const e of es)if(e.hp>0 && e.replay)drawMirrorReplay(e.replay);
  if(boss?.type===carrierType && boss.charge && boss.action==='装配'){
    const color=canInterrupt(boss)?'#eabc72':'#789699';
    for(const bee of live().filter(e=>e.bay)){
      ctx.save();ctx.setLineDash([.14,.13]);ctx.lineDashOffset=-t*1.5;
      line(boss.x,boss.y+.45,bee.x,bee.y,color,1/pixelsPerUnit);ctx.restore();
      dial(bee.x,bee.y,.49,color);
    }
  }
  for(const e of es){
    if(e.hp<=0){
      if(Number.isFinite(e.defeatedAt) && effectTime-e.defeatedAt<.22)drawEnemy(e,effectTime);
      continue;
    }
    const elite=e.boss || e.elite || (e.type>=6&&e.type<=8), r=enemySize(e)*(e.type===6?.37:elite?.41:.48);
    if(e.spawn>t){
      ctx.save();ctx.globalAlpha=.36;drawEnemy(e);ctx.restore();
      dial(e.x,e.y,r+.08,'#8aa6b4');continue;
    }
    if(elite)dial(e.x,e.y,r,e.elite?'#d9a85c':'#6a9eac');
    if(e.shieldUntil>t)dial(e.x,e.y,r+.2,Math.floor(t*10)%2?'#fff2d6':'#8fd3ff');
    if(e.breach>t)dial(e.x,e.y,r+.16,'#ff7582');
    if(e===twinTarget)dial(e.x,e.y,r+.19,'#91efdf');
    if(e===target)dial(e.x,e.y,r+.11,'#deb56d');
    if(e.knot>t)dial(e.x,e.y,r+.04,'#92ffe3');
    if(e.tunedUntil>t){
      const size=r+.22;
      for(const sign of [-1,1]){
        const x=e.x+size*sign;
        pixelLine(x,e.y-size,x,e.y+size,'#ffd479',2);
        pixelLine(x,e.y-size,x-sign*.16,e.y-size,'#fff2c3',2);
      }
    }
    if(e.charge)drawWarnings(e,r);
    drawEnemy(e);
    if(e.type===4){
      ctx.beginPath();ctx.arc(e.x,e.y,r+.04,e.angle-1.1,e.angle+1.1);ctx.strokeStyle='#a0eee4';ctx.lineWidth=.064;ctx.stroke();
    }
    drawEnemyStatus(e,elite,r);
  }
  drawPilot();drawArrowWake(effectTime);
  if(twinArrow)drawArrowWake(effectTime,twinWake);
  drawWhistleArrow();if(twinArrow)drawWhistleArrow(twinArrow);
  drawArrowImpacts(effectTime);
  for(const b of shots)enemyBolt(b);
  for(const f of fx){
    caption(f.msg,f.x,f.y-.62,Math.max(.27,12/arcadeView.cssUnit),'#ffdb8a');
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

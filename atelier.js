const enemySpriteSizes=[1.40,1.48,1.47,1.30,1.60,1.43,4.37,3.50,3.86,1.33,4.6,2.8,1.65,1.7,1.62,1.5,1.28,1.56,1.52];
const shadowOffsets=[.30,.41,.34,.19,.40,.27,.18,.32,.31,.43];
const pilotStride=[0,13,14,13];
let pilotFacingLeft=false;
const enemySize=e=>(e.type===rigPartType?.95:rotationActor(e)?2.55:e.type>=28?(e.type===dispatcher?2.7:e.type===sentinel?2:1.48):enemySpriteSizes[e.type])*(e.elite?1.3:1);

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
const deviceFeet=[[.92,1.85],[.59,.95],[.53,.47],[.53,.47],[.47,.55],[.47,.5],[.40,.46],[.43,.53],[.43,.48]];
function drawGripMeter(e,held,now){
  const {x,y}=e;
  pixelLine(x-.48,y+.68,x+.48,y+.68,'#45344c',4);
  pixelLine(x-.48,y+.68,x-.48+.96*clampUnit((held.heldUntil-now)/gripDuration),y+.68,'#ffd170',3);
}
function drawEnemy(e,now=t,piece=null,original=false) {
  const pose=enemyPose(e,now),{x,y}=e,flash=e.flashUntil>now,sheet=flash?spriteFlash:actors;
  if(e.type===rigPartType || rotationActor(e)){drawRigActor(e,pose,now,piece);return;}
  ctx.save();screenAxes();
  if(piece)positionHullPiece(e,piece);
  const size=enemySize(e),hover=e.type===0 || e.type===5;
  const frame=e.type>=6 && !original?encounterFrame(e):-1;
  const regional=e.type>=guideBee;
  const body=frame<0?null:encounterSheet(frame,flash,regional && !!e.elite);
  if(regional)groundShadow(x,y+size*.35,size*.31,.07);
  else if(body && e.type===6)groundShadow(x,y+.92,1.48,.1);
  else if(body && e.type===7)groundShadow(x,y+.98,1.33,.11);
  else if(body && e.type===8)groundShadow(x,y+1.15,1.47,.12);
  else if(e.pillar)groundShadow(x,y+.48,.44,.05);
  else if(e.prism)groundShadow(x,y+.22,.3,.05);
  else if(e.type>=carrierType){
    const [offset,radius]=deviceFeet[e.type-carrierType];groundShadow(x,y+offset,radius,.07);
  }else if(e.type>=6 && e.type<=8 && actors.naturalWidth && spriteShadow.width===actors.naturalWidth){
    ctx.save();ctx.translate(snap(x),snap(y+size*shadowOffsets[e.type]));ctx.scale(.96,.17);
    sprite(e.type+1,0,0,size,0,false,spriteShadow);ctx.restore();
  }else groundShadow(x,y+size*shadowOffsets[e.type],size*(hover?.23:.35),size*.038);
  paintBodyResponse(e,pose,now);
  if(e.elite)drawEliteMount(e,pose,size);
  if(e.type<6)drawDrive(e,pose,size);
  if(body){
    drawEncounterBody(e,pose,now,frame,body);
  }else if(regional){
    drawRegionalFallback(e,now,flash);
  }else if(e.pillar){
    const age=now-(e.rangAt??-Infinity),ring=motionPulse(age,.4);
    for(const side of [-1,1]){
      const tip=x+side*(.30+.15*ring);
      pixelLine(x+side*.34,y+.42,x+side*.29,y-.32,'#443955',5);
      pixelLine(x+side*.30,y+.34,tip,y-.36,'#e0b778',2);
      pixelLine(tip,y-.36,x+side*(.18+.14*ring),y-.54,'#ffe4a2',2);
    }
    mirrorGem(x,y-.10*ring,.30,ring?'#fffbd0':'#6effdf');
    if(ring)dial(x,y,.4+age*2.1,'#f8e298');
  }else if(e.prism){
    if(e.relayPost){pixelLine(x,y+.34,x,y,'#62cbbc',4);dial(x,y,.36,'#91f4d9');}
    mirrorGem(x,y+.045*pose.idle,e.relayPost?.21:.35+.025*pose.idle,e.relayPost?'#abffe3':'#c7a9ff');
  }else if(e.type===mirrorMachineType){
    const light=flash?'#fff7de':e.replay?'#ff98c8':'#bda1ff';
    const focus=e.replay?clampUnit(1-(e.replay.start-now)/mirrorWarningTime):0;
    const spread=.36-.19*focus+.24*pose.kick;
    for(const side of [-1,1]){
      pixelLine(x+side*.13,y+.33,x+side*.45,y+.13,'#70668d',5);
      pixelLine(x+side*.45,y+.13,x+side*spread,y-.31-.12*focus,'#d0b2de',3);
      mirrorGem(x+side*spread,y-.28-.12*focus,.14,light);
    }
    mirrorGem(x,y-.05+.045*pose.idle,.38+.06*focus,light);
  }else if(e.type===reflectorType){
    const brace=motionPulse(now-(e.shieldFlash-.23),.23),push=.22*brace;
    sprite(2,x,y,1.5,0,false,sheet);
    if(reflectsArrow(e)){
      for(const side of [-1,1]){
        pixelLine(x+side*(.49+.13*brace),y-.29+push,x+side*.41,y+.23+push,'#91e6ed',5);
        pixelLine(x+side*.41,y+.23+push,x,y+.45+push,'#dbffff',4);
      }
      mirrorGem(x,y+.04+push,.23,brace?'#fff7cf':'#bdf9ff');
    }else mirrorGem(x,y+.04,.19,'#ffa96b');
  }else if(e.type===tetherType){
    const lit=a.tetherFirst===e,open=a.tetherOpen?.18:lit?-.12:.03*pose.idle;
    sprite(5,x,y+.04,1.18,0,false,sheet);
    for(const side of [-1,1]){
      pixelLine(x+side*.25,y-.08,x+side*(.40+open),y-.31,'#55436f',4);
      pixelLine(x+side*(.40+open),y-.31,x+side*(.28+open),y-.37,'#b99ade',2);
    }
    mirrorGem(x,y-.21-.05*pose.idle,lit?.24:.17,flash?'#fff9dc':lit?'#ffcf78':'#adf9e2');
  }else if(e.type===jammerType){
    const light=flash?'#fff6d5':'#ffbd62';
    for(const side of [-1,1]){
      const rise=side*.12*pose.idle,tip=x+side*(.27+.07*pose.idle);
      pixelLine(x+side*.20,y+.21,x+side*.46,y+.44,'#8490aa',5);
      pixelLine(x+side*.25,y+.08,tip,y-.48+rise,'#65516a',5);
      pixelLine(tip-.13,y-.42+rise,tip+.13,y-.42+rise,light,3);
      pixelLine(tip-.08,y-.27+rise,tip+.08,y-.27+rise,'#da8552',2);
    }
    pixelLine(x-.35,y+.11,x+.35,y+.11,'#34344e',8);
    pixelLine(x-.23,y+.08,x+.23,y+.08,light,3);
  }else if(e.type===catcherType){
    const held=arrowHeldBy(e),incoming=[a,twinArrow].some(f=>f?.state==='out' && f.goal===e && dist(f,e)<2);
    const grip=held?clampUnit((now-held.heldUntil+gripDuration)/.12):0;
    const gap=.42-.32*grip+(incoming?.16:0)+.14*pose.kick,reach=.13*grip-.06*pose.kick;
    sprite(5,x,y+.16,1.12,0,false,sheet);
    for(const side of [-1,1]){
      const elbow=x+side*.52,jaw=x+side*gap;
      pixelLine(x+side*.24,y+.29,elbow,y+.04,'#644763',6);
      pixelLine(elbow,y+.04,elbow,y-.22-reach,'#e5a55c',5);
      pixelLine(elbow,y-.22-reach,jaw,y-.34-reach,'#ffcc79',4);
      pixelLine(jaw,y-.34-reach,jaw,y-.12-reach,held?'#fff7bc':'#b9dade',3);
    }
    if(held)drawGripMeter(e,held,now);
  }else if(e.type===hiveType){
    sprite(5,x,y,1.52,0,false,sheet);
    const open=1+.12*pose.idle+.16*(1-clampUnit(e.hp/e.maxHp))+1.5*pose.death;
    for(const [dx,dy] of [[-.27,.08],[.27,.08],[0,-.22]]){
      const sx=x+dx*open,sy=y+dy*open;
      mirrorGem(sx,sy,.21,flash?'#fff4d5':'#ffba69');pixelLine(sx-.16,sy+.17,sx+.16,sy+.17,'#ad754f',2);
    }
  }else if(e.type===beaconType){
    const spread=.32+.095*pose.idle;
    for(const sign of [-1,1]){
      pixelLine(x,y+.37,x+sign*.38,y+.52,'#8895b8',4);
      pixelLine(x+sign*spread,y-.44,x+sign*.34,y-.10,'#bc9ff2',3);
      pixelLine(x+sign*.34,y-.10,x,y+.12,'#dec9ff',2);
    }
    pixelLine(x,y+.4,x,y-.43,'#757490',5);
    mirrorGem(x,y-.39-.07*pose.idle,.26,flash?'#fff4d5':'#a5f7e0');
  }else if(e.type===regentType){
    const block=motionPulse(now-(e.shieldFlash-.23),.23),shield=block?'#fff3cd':e.phase===2?'#ffb489':'#94e4eb';
    const fan=e.action==='扇射' || e.action==='回声齐射',gap=.69+(fan?.25:.10)*pose.load;
    for(const side of [-1,1])sprite(5,x+side*gap,y+.05+.15*pose.kick,1.52,side*(.22*pose.load-.21*pose.kick),side<0,sheet);
    sprite(9,x,y,2,0,false,sheet);
    const core=regentCore(e);
    mirrorGem(core.x,core.y,.30+.04*pose.idle+.08*pose.wind,flash?'#fff4c1':'#76ffe1');
    const rim=[[-1,.08],[-.85,.44],[-.48,.64],[0,.72],[.48,.64],[.85,.44],[1,.08]];
    for(let i=1;i<rim.length;i++){
      const [ax,ay]=rim[i-1],[bx,by]=rim[i],shift=.12*block;
      pixelLine(x+ax,y+ay+shift,x+bx,y+by+shift,'#25283f',6);
      pixelLine(x+ax,y+ay+shift,x+bx,y+by+shift,shield,3);
    }
  }else if(e.type===carrierType){
    const beam=e.phase===2?'#ffa564':'#85edcd',bay=e.action==='装配';
    for(const side of [-1,1]){
      const sx=x+side*(1.35+(bay?.34:.16)*pose.load),sy=y+.13+.18*pose.kick;
      sprite(8,sx,sy,2.25,side*((bay?.19:.33)*pose.load-.18*pose.kick),side<0,sheet);
      pixelLine(sx-.23,sy+.43,sx+.23,sy+.43,beam,2);
    }
    sprite(9,x,y-.05,3.15,0,false,sheet);
  }else if(e.type===0){
    const beat=now-e.spawn,down=pose.contact>.45 || Math.sin(beat*29+x*.55)>0;
    const lean=.11*pose.contact-.045*pose.brace;
    sprite(down?15:1,x+Math.cos(e.angle)*lean,y-.07+.06*pose.idle+Math.sin(e.angle)*lean,size,
      .13*pose.step+Math.cos(e.angle)*(.22*pose.brace-.35*pose.contact),Math.cos(e.angle)<0,sheet);
  }else if(e.type===9){
    sprite(10,x,y-.055*pose.idle,size,0,false,sheet);
  }else{
    const facing=(e.type===1 || e.type===4 || e.type===6) && Math.cos(e.angle)<0;
    const angle=e.type===3?Math.round(e.angle*16/Math.PI)*Math.PI/16:0;
    drawJointedEnemy(e,pose,x,y+(hover?-.065+.055*pose.idle:0),size,angle,facing,now);
  }
  if(e.type<6)drawUnitFittings(e,pose,size,now);
  if(e.type<6 || e.elite)drawHullWear(e,pose,size,now);
  drawFiringPorts(e,pose,now);
  if(e.elite)drawEliteMotion(e,pose,now);
  ctx.restore();
}
function drawPilot(moving=keys.size>Number(keys.has(' '))) {
  const left=keys.has('a')||keys.has('arrowleft'), right=keys.has('d')||keys.has('arrowright');
  if(left!==right)pilotFacingLeft=left;
  const frame=moving?pilotStride[Math.floor(t*9)%pilotStride.length]:12;
  ctx.save();screenAxes();groundShadow(p.x,p.y+.60,.34,.066);
  if(inv>t)ctx.globalAlpha*=Math.floor(t*12)%2?.58:.92;
  sprite(frame,p.x,p.y,1.53,0,pilotFacingLeft,pilotSheet());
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
    else if(arrow===a && inEchoWindow())dial(p.x,p.y,.4,'#82dfd7');
    ctx.save();screenAxes();
    sprite(11,p.x+(pilotFacingLeft?-.29:.29)*(arrow===twinArrow?-1:1),p.y+.15,heavy?.45:.34,pilotFacingLeft?-2.56:-.58);
    ctx.restore();return;
  }
  const angle=Math.round(arrow.heading*16/Math.PI)*Math.PI/16, powered=arrow.state==='out'&&outboundPowered(arrow);
  sprite(11,arrow.x,arrow.y,(powered?.61:.48)*(heavy?1.3:1),angle);
  drawArrowFins(arrow,angle);
  if(arrow===twinArrow){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    pixelLine(arrow.x-.28*dx,arrow.y-.28*dy,arrow.x,arrow.y,'#9bffeb',2);
  }
  if(heavy){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    pixelLine(arrow.x-.13*dx+.1*dy,arrow.y-.13*dy-.1*dx,arrow.x-.13*dx-.1*dy,arrow.y-.13*dy+.1*dx,'#ffe19b',2);
  }
  if(bossRulesVersion>=18 && preferences.hints && activeRefit('fork') && arrow.state==='out' && arrow.hops>0 && arrow.hops<10){
    const hops=arrow.hops;
    const goal=hops<2?'2 分裂':hops<3?'3 加伤':hops<4?'4 分裂':hops<5 && finaleReady('fork')?'5 星群':hops<7?'7 远跳':'10 爆发';
    caption('×'+hops+' → '+goal,arrow.x,arrow.y-.53,.24,'#ffe584',12);
  }else if(arrow.hops>=3){
    caption('×'+arrow.hops,arrow.x,arrow.y-.39,.25,arrow.energy>=6?'#ffe79a':'#ffc4a0');
  }
}
function enemyBolt(b) {
  const dx=Math.cos(b.angle),dy=Math.sin(b.angle);
  pixelLine(b.x-.21*dx,b.y-.21*dy,b.x+.17*dx,b.y+.17*dy,'#242341',3);
  pixelLine(b.x-.12*dx,b.y-.12*dy,b.x+.17*dx,b.y+.17*dy,b.reflected?'#ffc962':'#61dcd2',2);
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
function caption(text,x,y,height,fill,minCssPx=0) {
  const px=pixelsPerUnit, font=Math.max(8,Math.round(height*px),Math.ceil(minCssPx*px/arcadeView.cssUnit));
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font='bold '+font+'px SimSun,"Microsoft YaHei",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const w=Math.ceil(ctx.measureText(text).width)+6, h=font+5;
  const cx=Math.max(w/2,Math.min(playCanvas.width-w/2,Math.round(arcadeView.left+x*px)));
  const cy=Math.max(h/2,Math.min(playCanvas.height-h/2,Math.round(arcadeView.top+y*px)));
  if(typeof signalBoxes!=='undefined' && signalBoxes.length<80)
    signalBoxes.push({x:(cx-arcadeView.left)/px,y:(cy-arcadeView.top)/px,w:w/px,h:h/px});
  ctx.fillStyle='#151224';ctx.fillRect(Math.round(cx-w/2),Math.round(cy-h/2),w,h);
  ctx.fillStyle=fill;ctx.fillText(text,cx,cy+1);ctx.restore();
}
function showInterruptCue(e){
  if(!canInterrupt(e) || (e.type===carrierType && !live().some(drone=>drone.bay)))return false;
  return has(6) || has(moduleEffects.returnCut) || has(moduleEffects.lateBeat) || (has(moduleEffects.markCut) && e.knot>t);
}
function drawWarnings(e,r) {
  const color='#ff7582';
  if(e.action==='横扫' || e.action==='引力场')dial(e.x,e.y,e.action==='横扫'?2.3:5,color);
  else if(e.action!=='呼援' && (e.action!=='装配' || e.type===carrierType)){
    const spread=e.action==='扫射'?.6:e.action==='扇射'?(e.type===carrierType && e.phase===2?.57:.38)
      :e.action==='重炮'?.09:e.action==='装配' && e.phase===2?.18:0;
    ctx.save();ctx.setLineDash([.14,.14]);
    const offsets=innerShotOffsets(e)??(e.action==='回声齐射'?[-.6,-.3,0,.3,.6]:spread?[-spread,spread]:[0]);
    const aim=rotationActor(e)?Math.atan2(p.y-e.y,p.x-e.x):e.angle;
    for(const offset of offsets){
      const direction=aim+offset;
      if(m.tactics && e.type===6 && e.action==='冲刺')continue; // Full path and collision width are drawn together.
      const reach=e.huntPoint?dashReach(e):20;
      line(e.x,e.y,e.x+reach*Math.cos(direction),e.y+reach*Math.sin(direction),color,(training?.step===3?3:2)/pixelsPerUnit);
    }
    ctx.restore();
  }
  if(showInterruptCue(e))dial(e.x,e.y,r+.16,'#f3c471');
}
function drawEnemyStatus(e,elite,r) {
  const size=enemySize(e);
  if(e.resonanceShield>0){dial(e.x,e.y,r+.19,'#8ee7ff');caption('盾 '+Math.ceil(e.resonanceShield),e.x,e.y-r-.34,.27,'#c2f1ff');}
  if(hasAffix(e,'共鸣'))mirrorGem(e.x+r*.8,e.y-r*.8,.14,'#8ee7ff');
  if(e.listenUntil>t)dial(e.x,e.y,r+.11,'#ffd78b');
  if(preferences.hints && e.knot>t){
    const y=Math.max(.36,e.y-size*.5-.27);
    const mark=e.relaySeal?'◆×'+e.relaySeal.layers+(canAddSeal(e)?' ↑ ':' '):'◇ ';
    caption(mark+Math.ceil(e.knot-t)+'s',Math.max(.7,Math.min(15.3,e.x)),y,.27,e.relaySeal?'#e0b4ff':'#baffdf',14);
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
  if(e.charge && !e.region?.cast){
    const carrier=e.type===carrierType;
    const cut=showInterruptCue(e);
    const tip=cut?' · ⚡可断':n===0 && !training && preferences.hints && e.action==='点射'?' · 横移':'';
    const attackName=innerShotOffsets(e)?.length===3?'强化扇射':e.action;
    caption(attackName+tip,carrier?e.x+2.65:e.x,carrier?e.y+1.18:e.y+r+.25,.27,cut?'#ffdc94':'#ffadb3',14);
  }
}
// Faint guides make the hidden rules readable: links the chain can take from the first target,
// the line a recall would sweep, and a pulse while the arrow hovers. Off with the hint setting.
function segmentDistance(point,from,to) {
  const dx=to.x-from.x,dy=to.y-from.y,length=dx*dx+dy*dy;
  const u=length?Math.max(0,Math.min(1,((point.x-from.x)*dx+(point.y-from.y)*dy)/length)):0;
  return Math.hypot(point.x-from.x-u*dx,point.y-from.y-u*dy);
}
const signalledVolleys=new WeakSet(),explainedVolleys=new WeakSet();
let cutLesson=null,sweepTipVoyage=null;
function drawCombatCoaching(target){
  visibleSweepArrow=null;
  if(!preferences.hints || training || phase!=='play' || bossRulesVersion<5)return;
  if(cutLesson && (!canInterrupt(cutLesson) || cutLesson.hp<=0 || !es.includes(cutLesson)))cutLesson=null;
  const cut=target && has(6) && target.type!==regentType && interruptTarget(target);
  if(cut && !archiveFacts.has('guide/cut')){
    cutLesson=cut;
    discover('guide/cut');
  }
  if(cutLesson && cut===cutLesson){
    caption('截频已就绪 · 现在发箭打断',8,1.35,.36,'#ffe28b',15);
  }
  if(!sweepBonusEnabled() || !keys.has(' '))return;
  const flights=[a,twinArrow].filter(f=>f?.state==='out' && f.hops>0 && (f.goal || f.silentEnd || f.plateEnd));
  const option=flights.length && recallOpportunity(flights);
  if(!option)return;
  if(option.targets.size<2){
    if(bossRulesVersion>=23 && option.near.size && !a.sweepFirst){
      const target=option.near.values().next().value;
      dial(target.x,target.y,enemySize(target)*.48+.24,'#83ffdc');
      caption('近身松手 +1',Math.min(13.8,Math.max(2.2,p.x)),p.y>2?p.y-1.1:p.y+1.1,.34,'#99ffde',14);
    }
    return;
  }
  recordReplayCue('双穿');
  if(!signalledVolleys.has(a)){
    signalledVolleys.add(a);
    if(bossRulesVersion<11 || (sweepTipVoyage!==voyageId && !archiveFacts.has('lesson/sweep') && !voyageStats.sweeps)){
      if(bossRulesVersion>=11)sweepTipVoyage=voyageId;
      explainedVolleys.add(a);sound.play('align');
    }
  }
  for(const enemy of option.targets)dial(enemy.x,enemy.y,enemySize(enemy)*.48+.24,'#83ffdc');
  if(explainedVolleys.has(a))
    caption(bossRulesVersion>=11?'回程双穿  +1':'松手双穿  +1',Math.min(13.8,Math.max(2.2,p.x)),p.y>2?p.y-1.1:p.y+1.1,.34,'#99ffde',14);
  showTrialSweep();
}
function drawChainGuides(target,arrow=a) {
  if(m.recallWindows?.tide)visibleTideCues.delete(arrow);
  if(!preferences.hints)return;
  const standing=live(true),wall=mirrorWallAt(t,wallArrowMargin);
  ctx.save();ctx.setLineDash([.12,.16]);ctx.lineWidth=1/pixelsPerUnit;
  if(target && voyageArrow==='静默'){
    const aim=silentAim(target),end=silentEndpoint(p,Math.atan2(aim.y-p.y,aim.x-p.x));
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
    const counterflow=bossRulesVersion>=2 && tideRecallAligned(arrow,sweep);
    const unload=bossRulesVersion>=14 && boss?.type===crabBoss && clawsAligned(arrow,sweep);
    ctx.beginPath();ctx.moveTo(arrow.x,arrow.y);for(const point of points.slice(1))ctx.lineTo(point.x,point.y);
    if((voyageArrow==='重鸣' || has(moduleEffects.wideTrack)) && !has(18)){
      ctx.save();ctx.setLineDash([]);ctx.lineJoin='round';ctx.lineWidth=2*sweep;ctx.strokeStyle='#ffcf7c16';ctx.stroke();ctx.restore();
    }
    if(counterflow || unload){ctx.setLineDash([]);ctx.lineWidth=3/pixelsPerUnit;}
    ctx.strokeStyle=counterflow || unload?'#ffe385':arrow===twinArrow?'#91efdfad':'#ffa59288';ctx.stroke();
    if(unload)caption('松手卸钳',boss.x,boss.y-.98,.26,'#fff0ad',14);
    if(counterflow){
      caption('松手反潮',rigPart('lens').x,2.95,.26,'#fff0ad',14);
      recordReplayCue('反潮');
      if(phase==='play' && m.recallWindows?.tide){
        visibleTideCues.add(arrow);recordTideCue(arrow,'offered');
      }
    }
    for(const e of standing){
      if(e.pillar || (has(18) && !reflectsArrow(e) && !e.part && !(boss?.type===tideBoss && e===boss)) || (e.type===carrierType && !arrow.visited?.has(e)) || !mirrorGuideHits(e,points,sweep,arrow))continue;
      const spot=e.type===regentType?regentCore(e):e;
      const radius=e.type===regentType?.41:enemySize(e)*.48+(arrow===twinArrow?.21:.14);
      dial(spot.x,spot.y,radius,arrow===twinArrow?'#91efdf':'#ffa592');
      drawReturnCue(spot,radius,returnCue(e,arrow));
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
  signalBoxes.length=0;
  drawSectorLights(sector,effectTime);
  if(interlude?.mode==='opening' && phase==='play'){drawBossOpening(interlude.age);return;}
  if(!training && !comparisonMode && nodeId===chart?.start && t<.85)
    drawSectorTransit(sector,{x:8,y:5},t/.85,false);
  if(deckPlan)drawDeckCover();
  if(roomTerrain.length)drawRoomTerrain();
  drawDeckScars(effectTime);
  // The reward panel can repaint on resize. Do not bring a withdrawn wave back.
  if(phase==='end' && battleVfx.cleared){drawPilot(false);return;}
  if(encounter?.type==='boss' && boss && bossRulesVersion>=5){
    if(!openingPresented && phase==='play' && boss.phase===1 && t<1.2 && !skipOpening())drawBossBackdrop(n,sector,t);
    if(phase==='end' && p.hp>0 && boss.hp<=0)drawBossWreck(boss,sector,n,1-clearTimeLeft/bossClearTime);
  }
  if(m.trace?.until>t){
    const {x,y,to}=m.trace;
    if(bossRulesVersion>=18)drawTraceLine(m.trace,to,false,m.trace.spent);
    else if(to){
      ctx.save();
      ctx.lineCap='round';
      line(x,y,to.x,to.y,'#8aeccc1c',1.3);
      pixelLine(x,y,to.x,to.y,'#8aeccc',2);
      dial(x,y,.65,'#8aeccc');dial(to.x,to.y,.65,'#8aeccc');
      ctx.restore();
    }else dial(x,y,.85,'#8aeccc');
  }
  drawRefitSignals(effectTime);
  if(m.sortie?.relic)drawRelicEffects();
  drawBattleBursts(effectTime);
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
  drawChainFields();
  if(phase==='play')drawModuleNames(effectTime);
  const style=phase==='play' && bossRulesVersion>=27?drawAwakening():null;
  if(bossRulesVersion>=24)drawRegionalWarnings();
  for(const e of es)if(activeJammer(e)){
    ctx.save();ctx.fillStyle='#e19a4216';ctx.strokeStyle='#ffc16eaa';
    ctx.lineWidth=1/pixelsPerUnit;ctx.setLineDash([.32,.09,.06,.09]);
    ctx.beginPath();ctx.arc(e.x,e.y,jammerRadius,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  if(training)drawTrainingPosition();
  const target=arrowsHome() && training?.step!==3?firstTarget():null;
  const twinTarget=twinArrow && target?firstTarget(target):null;
  if(!training)drawTacticalGuides(target,twinTarget);
  drawChainGuides(target);
  if(twinArrow)drawChainGuides(twinTarget,twinArrow);
  if(n===escortRoom || bossRulesVersion>=24)drawTetherLink();
  if(n===galleryRoom || bossRulesVersion>=24)for(const e of es)if(e.hp>0 && e.replay && echoCarrier(e))drawMirrorReplay(e.replay);
  if(boss?.type===carrierType && boss.charge && boss.action==='装配'){
    const color=canInterrupt(boss)?'#eabc72':'#789699';
    for(const bee of live().filter(e=>e.bay)){
      ctx.save();ctx.setLineDash([.14,.13]);ctx.lineDashOffset=-t*1.5;
      line(boss.x,boss.y+.45,bee.x,bee.y,color,1/pixelsPerUnit);ctx.restore();
      dial(bee.x,bee.y,.49,color);
    }
  }
  for(const e of es){
    if(e.rig?.transit)continue;
    if(e.hp<=0){
      if(e.elite && Number.isFinite(e.defeatedAt))drawEliteCrest(e,enemySize(e)*.41,effectTime-e.defeatedAt);
      if(e===boss && phase==='end' && p.hp>0 && bossRulesVersion>=7 && preferences.effects===2 && !reducedMotion.matches){
        if(clearTimeLeft>0)drawHullBreakup(e,1-clearTimeLeft/bossClearTime);
      }
      else if(e===boss && clearTimeLeft>0 && bossRulesVersion>=7 && p.hp>0 && preferences.effects===1){
        drawFinalStrike(e,1-clearTimeLeft/bossClearTime);
      }
      else if(Number.isFinite(e.defeatedAt) && effectTime-e.defeatedAt<.22)drawEnemy(e,effectTime);
      continue;
    }
    const elite=e.boss || e.elite || (e.type>=6&&e.type<=8), r=enemySize(e)*(e.type===6?.37:elite?.41:.48);
    if(e.spawn>t){
      ctx.save();ctx.globalAlpha=.36;drawEnemy(e);ctx.restore();
      dial(e.x,e.y,r+.08,'#8aa6b4');continue;
    }
    const warnHull=e===boss && solidRotationHull(e) && dist(e,p)<rotationHullRadius+1.4;
    if(elite && !warnHull)dial(e.x,e.y,r,e.elite?'#d9a85c':'#6a9eac');
    if(e.shieldUntil>t)dial(e.x,e.y,r+.2,Math.floor(t*10)%2?'#fff2d6':'#8fd3ff');
    if(e.breach>t && !(e.shieldUntil>t))dial(e.x,e.y,r+.16,'#78f2ae');
    if(e===twinTarget)dial(e.x,e.y,r+.19,'#91efdf');
    if(e===target)dial(e.x,e.y,r+.11,'#deb56d');
    if(e.knot>t)dial(e.x,e.y,r+.04,'#d787ff');
    if(e.tunedUntil>t){
      const size=r+.22;
      for(const sign of [-1,1]){
        const x=e.x+size*sign;
        pixelLine(x,e.y-size,x,e.y+size,'#ffd479',2);
        pixelLine(x,e.y-size,x-sign*.16,e.y-size,'#fff2c3',2);
      }
    }
    if(e.charge && !e.region?.cast)drawWarnings(e,r);
    drawEnemy(e);
    if(e===boss && e.boss)drawBossPower(e,r);
    if(e.knot>t)drawSeal(e,r);
    if(warnHull)drawHullWarning(e);
    if(warnBodyContact(e))drawBodyContact(e);
    if(e.type===4){
      const face=Math.acos(.25);
      signalArc(e.x,e.y,r+.055,e.angle-face,e.angle+face,'#a0eee4',3);
      signalArc(e.x,e.y,r+.055,e.angle+Math.PI-.42,e.angle+Math.PI+.42,'#ffbc77',2);
    }
    drawEnemyStatus(e,elite,r);
    if(e.elite)drawEliteCrest(e,r);
  }
  drawBattleBursts(effectTime,true);
  if(boss?.type===craneBoss)drawCraneDrop(boss);
  if(boss?.fireLock?.at && boss.hp>0)drawFireLock(boss.fireLock);
  const banner=encounter?.type==='boss' && boss && bossRulesVersion>=5;
  if(banner && phase==='play')drawBossBanner();
  drawPilot();drawArrowWake(effectTime);
  if(twinArrow)drawArrowWake(effectTime,twinWake);
  drawArrowCharge(a);if(twinArrow)drawArrowCharge(twinArrow);
  drawWhistleArrow();if(twinArrow)drawWhistleArrow(twinArrow);
  if(style){
    drawAwakeArrow(a,style);if(twinArrow)drawAwakeArrow(twinArrow,style);
    drawRefitMeter(style);
  }
  drawArrowImpacts(effectTime);
  if(m.sortie?.relic)drawRelicForeground(effectTime);
  if(style?.id!=='rhythm' || style.tier!==3)drawFinaleMeter();
  if(clearTimeLeft>0)drawVictoryField();
  else if(phase!=='end' || p.hp<=0)for(const b of shots)enemyBolt(b);
  drawCombatCoaching(target);
  for(const f of fx){
    if(f.kind==='chainStop'){caption(f.msg,f.x,f.y-.55,.3,'#e6c4ff',13);continue;}
    if(f.kind==='legacyShield'){drawShieldTransfer(f);continue;}
    if(f.kind==='pulse'){drawFrequencyPulse(f,effectTime);continue;}
    if(f.kind==='chainTier'){drawChainTier(f,effectTime);continue;}
    if(f.kind==='oneCast'){caption(f.msg,8,4.8,.52,'#ffedb2',18);continue;}
    if(f.kind==='cutArc'){drawCutArc(f,effectTime);caption(f.msg,f.x,Math.max(.65,f.y-.62),.29,'#abffea',12);continue;}
    if(f.kind==='series'){caption(f.msg,8,9.42,.32,'#9bffe5',13);continue;}
    caption(f.msg,f.x,f.y-.62,Math.max(.27,12/arcadeView.cssUnit),'#ffdb8a');
  }
  if(!training && (phase==='play' || phase==='paused'))drawBattleReadouts();
  drawCombatEdges(effectTime);
  if(banner && phase==='end')drawBossBanner();
}

function drawCombatEdges(now){
  const hurtAge=now-(p.hurtAt??-1), hurt=hurtAge>=0 && hurtAge<.18;
  if(arenaElement){
    const impactAge=now-battleVfx.shakeAt;
    const age=hurt?hurtAge:impactAge;
    const shake=(hurt || impactAge>=0 && impactAge<.18 && motionLevel()) && preferences.shake && phase==='play' && !reducedMotion.matches;
    const offset=shake?Math.round((preferences.shake===1?1:3)*(1-age/.18)*Math.cos(age*110)):0;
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

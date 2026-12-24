// Interludes run on presentation time. No delay in paying out or writing a lost voyage.
let interlude=null,openingPresented=false;
const interludeSkip=document.getElementById('interlude-skip');
function resetInterlude(){
  if(interlude)sound.stopEffects('scene');
  interlude=null;openingPresented=false;
  delete document.body.dataset.interlude;
  document.body.style.removeProperty('--arrival');
  if(interludeSkip)interludeSkip.hidden=true;
}
function startInterlude(mode,duration){
  interlude={mode,age:0,duration};
  document.body.dataset.interlude=mode;
  interludeSkip.hidden=false;
}
function beginBossOpening(){
  if(!interludeSkip || !motionLevel() || !boss || encounter?.type!=='boss' ||
    skipOpening() || bossRulesVersion<5 || boss.phase>1)return;
  openingPresented=true;
  startInterlude('opening',encounter.openingSeen?1.25:2.5);
}
function beginVoyageEnding(won){
  if(!p || !a || training || !m)return;
  if(!interludeSkip || !motionLevel()){sound.effect(won?'dock':'loss');return;}
  const mode=won?(sector===finaleSector?'victory':'return'):'loss';
  startInterlude(mode,mode==='victory'?3.1:won?1.48:1.72);
  interludeSkip.focus({preventScroll:true});
}
function skipInterlude(){
  if(!interlude || phase==='paused')return;
  sound.stopEffects('scene');
  const {mode}=interlude;
  interlude=null;
  delete document.body.dataset.interlude;
  interludeSkip.hidden=true;
  if(mode==='opening'){
    document.body.style.removeProperty('--arrival');
    playCanvas.focus({preventScroll:true});
    resetForegroundClock();
  }else{
    if(mode==='clear'){
      clearTimeLeft=0;
      endEffectTime=wakeLifetime;
      showReward();
    }
    draw(t+endEffectTime);
    instruments.panel.querySelector('button')?.focus({preventScroll:true});
  }
}
if(interludeSkip)interludeSkip.onclick=skipInterlude;
// Cross markers on the presentation clock. Repaints and paused frames stay silent.
function setInterludeAge(age){
  const {age:before,duration,mode}=interlude;
  interlude.age=age;
  function cue(fraction,id){
    if(before<duration*fraction && age>=duration*fraction)sound.effect(id);
  }
  if(mode==='clear'){
    const result=interlude.result;
    if(result.remaining)cue(.14,'evacuate');
    if(result.effect)cue(.23,result.effect);
    if(!result.leader)cue(.55,'passage');
  }else if(mode==='opening'){
    cue(.035,duration<2?'shortRail':'rail');
    cue(.56,duration<2?'shortArrive':'arrive');
  }else if(mode==='loss'){
    cue(.15,'loss');cue(.68,'offline');
  }else{
    cue(.025,'return');cue(.63,'dock');
  }
}
function advanceInterlude(dt){
  if(!motionLevel() || interlude.age+dt>=interlude.duration){skipInterlude();return;}
  setInterludeAge(interlude.age+dt);
}
function deckShade(opacity){
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='rgba(9,8,25,'+opacity+')';ctx.fillRect(0,0,playCanvas.width,playCanvas.height);ctx.restore();
}
function sceneTitle(title,detail,ink,progress,y=6.92){
  if(progress<=0)return;
  const k=clampUnit(progress);
  ctx.save();ctx.globalAlpha=clampUnit(k*2.2);
  const half=1.4+3.12*(1-(1-k)**3);
  ctx.fillStyle='#100f25e8';ctx.fillRect(8-half,y-.47,2*half,1.5);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=8+s*(half-.34-i*.16);
      pixelLine(x,y-.34,x+s*.15,y-.53,ink,2);
      pixelLine(x,y+.87,x+s*.15,y+1.06,ink,2);
    }
    line(8,y-.49,8+s*(half-.71),y-.49,ink,.044);
    line(8,y+1.02,8+s*(half-.71),y+1.02,ink,.044);
  }
  if(k>.18){
    caption(title,8,y+.02,.57,ink,17);
    caption(detail,8,y+.63,.3,'#e3e4ed',11);
  }
  ctx.restore();
}
function entryShadow(x,y,k){
  ctx.save();ctx.globalAlpha=k*.75;
  ctx.fillStyle='#0a071aca';
  for(let i=-3;i<=3;i++){
    const w=1.63-.088*i*i;
    ctx.fillRect(x-w,y+i*.097,w*2,.11);
  }
  ctx.restore();
}
function drawBossOpening(age){
  const u=age/interlude.duration,e=boss;
  document.body.style.setProperty('--arrival',ramp(u,.45,.83));
  const align=ramp(u,.13,.63),arrive=1-(1-align)**3;
  const settle=ramp(u,.56,.91),out=1-ramp(u,.87,1);
  const x=8+(e.x-8)*settle,y=3.93+(e.y-3.93)*settle,ink=sectorInks[sector]??'#ffc675';
  deckShade(.7*Math.min(1,u*7)*out);
  drawBossBackdrop(n,sector,u*1.2);
  ctx.save();
  ctx.globalAlpha=out;
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const px=8+side*(7.65-.45*i),lit=i<Math.min(u*32,8);
      pixelLine(px,1.23,px-side*.21,1.43,lit?'#ff9666':'#443040',4);
    }
  }
  entryShadow(x,y+.94,ramp(u,0,.44));
  ctx.restore();
  let dx=0,dy=-5*(1-arrive);
  const k=(1-arrive)*out;
  const parts=es.filter(part=>part.part);
  ctx.save();ctx.globalAlpha=out;
  switch(e.type){
    case craneBoss:{
      const rail=.95,head=x+3.7*k;
      for(const offset of [-.07,.07])line(.54,rail+offset,15.46,rail+offset,'#bc904d',.068);
      for(let i=0;i<24;i++)pixelLine(.79+i*.61,rail-.11,.95+i*.61,rail+.11,'#ffcd74',2);
      const fall=ramp(u,.27,.57);
      dx=3.7*k;dy=-4*(1-fall*fall);
      for(const s of [-1,1]){
        const a=head+s*.72;
        line(a,rail,a,Math.max(rail,y+dy-.28),'#ffbf6b',.076);
        pixelLine(a-.14,rail,a+.14,rail,'#ffe1a0',7);
      }
      break;
    }
    case crabBoss:case tugBoss:{
      const crab=e.type===crabBoss;
      for(const s of [-1,1]){
        const px=x+s*(1.67+6.5*(1-ramp(u,.03,.43))**2);
        const key=crab?(s<0?'farClaw':'nearClaw'):(s<0?'gun':'hive');
        const part=parts.find(f=>f.part===key);
        const py=y+.34*s;
        pixelLine(x+s*.81,y,px,py,'#725a73',7);
        pixelLine(x+s*.81,y,px,py,'#f8c078',2);
        if(crab && bossPartSheet()){
          ctx.save();ctx.translate(px,py);ctx.scale(-s/pixelsPerUnit,1/pixelsPerUnit);
          paintPincer(bossPartSheet(),1-ramp(u,.27,.45),.7);ctx.restore();
        }else if(part)drawEnemy({...part,x:px,y:py});
      }
      dy=-4.9*(1-ramp(u,.24,.57))**2;break;
    }
    case trainBoss:case ramBoss:{
      const side=mirror?-1:1;
      dx=side*(11*(1-ramp(u,.08,.49))**2-.26*Math.sin(Math.PI*ramp(u,.46,.59)));dy=0;
      for(const s of [-1,1]){
        line(.32,y+s*.76,15.68,y+s*.76,'#a4bdc3',.068);
        line(x+dx,y+s*.76,x+dx+side*3,y+s*.76,'#ffa04c',.09);
        vfxChips(x+dx+.38*side,y+s*.67,ramp(u,.33,.65),1.12,'#ffbf5c',11);
      }
      break;
    }
    case scribeBoss:
      dy=0;
      for(const s of [-1,1])for(let i=1;i<=3;i++){
        ctx.save();ctx.globalAlpha=.21*k;
        drawEnemy({...e,x:x+s*i*2.42*k,y:y+Math.sin(i+u*12)*k});ctx.restore();
      }
      break;
    case tideBoss:case conductorBoss:case dispatcher:
      for(let j=0;j<3;j++)vfxRing(x,y,1.34+j*.39+k,ink,e.type===conductorBoss?8:12,(j%2?-1:1)*u*3,.2,.065);
      break;
    case carrierType:
      for(let i=0;i<6;i++){
        const q=i*Math.PI/3+u*4;
        sprite(1,x+Math.cos(q)*(1.38+3*k),y+Math.sin(q)*(1.1+3*k),.9,q);
      }
      break;
    case regentType:
      for(const s of [-1,1]){
        const px=x+s*(1.4+4*k);
        pixelLine(px,1.4,px,5.76,'#94fff3',3);
        mirrorGem(px,y,.39,'#adf3ff');
      }
      break;
    default:
      for(const s of [-1,1])for(let i=0;i<4;i++){
        const px=x+s*(.45+i*.34);
        pixelLine(px,y+dy,px,y+dy-2.1,'#ffc377',2);
      }
  }
  ctx.restore();
  ctx.save();ctx.globalAlpha=ramp(u,.08,.4);
  drawEnemy({...e,x:x+dx,y:y+dy});
  ctx.restore();
  if(u>=.56 && u<.89){
    const q=(u-.56)/.33;
    ctx.save();ctx.globalAlpha=1-q;vfxChips(x,y+.84,q,2.37,'#ffbc6d',18);
    vfxGlow(x,y,2.7,ink,.61*(1-q));ctx.restore();
  }
  ctx.save();ctx.globalAlpha=out;
  sceneTitle(bossTitle(n),planFor(sector).name+'  /  '+(rotationRoom(n)?.metric??['冲刺横扫','蜂群装配','背核重炮','中继扫射','环流供电'][sector]),ink,ramp(u,.47,.67));
  ctx.restore();
  drawPilot(false);
}

function drawVoyageEnding(){
  if(!interlude || interlude.mode==='opening')return;
  if(interlude.mode==='clear'){drawMissionVictory(interlude);return;}
  const {age,duration,mode}=interlude,u=age/duration,lost=mode==='loss';
  beginArcadeFrame();signalBoxes.length=0;
  drawSectorLights(sector,t+age*.12);
  if(deckPlan)drawDeckCover();
  if(roomTerrain.length)drawRoomTerrain();
  if(lost){
    // Freeze the real board and trace the shot that actually removed the last HP.
    for(const e of es)if(e.hp>0 && e.spawn<=t && !e.rig?.transit)drawEnemy(e,t);
    for(const b of shots)enemyBolt(b);
    deckShade(.19+.73*ramp(u,0,.72));
    const fatal=battleVfx.fatal;
    if(fatal && u<.52){
      const b=Number.isFinite(fatal.angle)?{x:p.x-3.3*Math.cos(fatal.angle),y:p.y-3.3*Math.sin(fatal.angle)}:fatal;
      ctx.save();ctx.globalAlpha=1-ramp(u,.22,.52);
      if(fatal.radius){
        dial(b.x,b.y,fatal.radius,'#ff6952');
        vfxRing(b.x,b.y,fatal.radius*.94,'#ffb77f',12);
        vfxGlow(b.x,b.y,fatal.radius,'#ff784e',.57);
      }else{
        line(b.x,b.y,p.x,p.y,'#ff654880',.16);
        pixelLine(b.x,b.y,p.x,p.y,'#ffb69a',2);
      }
      ctx.restore();
    }
    const q=ramp(u,.17,.66);
    ctx.save();ctx.globalAlpha=1-q;
    drawPilot(false);
    for(const arrow of [a,twinArrow])if(arrow){
      sprite(11,arrow.x,arrow.y+q*q*.8,.5,(arrow.heading??-.58)+q*2.4);
    }
    ctx.restore();
    if(u<.23)vfxStar(p.x,p.y,.86*(1-u/.23),'#ff815c',-.3);
    if(q>0 && q<1){
      ctx.save();ctx.globalAlpha=1-q;
      vfxChips(p.x,p.y,q,1.76,'#ff885e',20);
      vfxRing(p.x,p.y,.23+1.16*q,'#ff996f',7,.2*q,.17);ctx.restore();
    }
    sceneTitle('航 行 中 断',m.fatalHit||'领航员失联','#ff9b82',ramp(u,.42,.64),4.36);
  }else{
    const q=ramp(u,.02,.73),d=(1-q)**2,x=p.x+(8-p.x)*d+3*Math.sin(Math.PI*q),y=p.y+(1-p.y)*d;
    deckShade(.52*(1-u));drawPilot(false);
    vfxGlow(p.x,p.y,3,'#8dffe5',q*.58);
    if(q<1)pixelLine(x,y,x-.44*Math.cos(q*3),y-.68,'#8cffdf',3);
    sprite(11,x,y,.54,1.38+q*4);
    if(q>.84)vfxChips(p.x,p.y,ramp(u,.61,1),1.54,'#9cffda',14);
    sceneTitle(mode==='victory'?'航 行 完 成':'返 航',mode==='victory'?'全 舱 通 行':'哨箭已回收','#8cffe0',ramp(u,.26,.56),4.25);
  }
}

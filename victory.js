// Presentation consumes the settled outcome. Survivors never re-enter the damage loop.
const victoryStyles={
  歼灭战:['全舰肃清','#8bffe3',.52,'finishLine'],
  突破战:['突破成功','#74eaff',.78,'disabled'],
  追猎战:['目标击破','#ffc580',.74,'disabled'],
  拆解战:['拆解完成','#98d7ff',.84,'disabled'],
  防守战:['防线稳固','#82ffcf',.84,'barrier'],
  生存战:['生存成功','#9bdeff',.86,'barrier'],
  悬赏战:['悬赏完成','#ffce69',.83,'payout'],
  精英战:['精英击破','#ffbc79',1.12,'finishLine'],
  首领战:['首领击破','#87ffdb',1.68,null]
};
function useMissionVictory(outcome){
  return !!(outcome && interludeSkip && motionLevel() && victoryStyles[outcome.mission]);
}
function victoryResult(outcome,cleanSweep,hp){
  const {mission,remaining,reason}=outcome;
  const [title,ink,duration,effect]=victoryStyles[mission];
  const leader=mission==='首领战',bounty=mission==='悬赏战';
  const paid=bounty && m.sortie?.bonus===2,expired=bounty && !paid;
  const medals=[];
  if(leader && battleVfx.counterKill)medals.push('反制击破');
  if(cleanSweep)medals.push('一箭清舱');
  if(hp===1 && m.hurt)medals.push('绝境反击');
  if(m.series?.fast>=5 && t-m.series.last<=1.6)medals.push(m.series.fast+' 连破');
  if(!m.hurt)medals.push('无伤完成');
  const targets=(m.sortie?.targets??[]).map(i=>es[i]).filter(Boolean);
  const last=es.filter(e=>e.hp<=0 && Number.isFinite(e.defeatedAt) && countsAsEnemy(e))
    .sort((a,b)=>b.defeatedAt-a.defeatedAt)[0];
  const focus=leader?boss:mission==='精英战'?es.find(e=>e.elite && e.hp<=0)??last:last;
  const detail=bounty?(paid?'限时悬赏 · 晶币 +2':'悬赏超时 · 无额外晶币'):
    remaining?'敌军撤离 '+remaining+' 名':reason==='防守提前完成'?reason:
    leader?bossTitle(n):t.toFixed(1)+' 秒 · 受击 '+m.hurt+' 次';
  return {mission,remaining,leader,paid,expired,medals,detail,targets,focus,cleanSweep,
    title:expired?'清场完成':title,ink:expired?'#cad4df':ink,
    duration:medals.length && duration<.7?.64:duration,effect:expired?'disabled':effect};
}
function startMissionVictory(outcome,cleanSweep,hp){
  const result=victoryResult(outcome,cleanSweep,hp);
  battleVfx.cleared=true;
  startInterlude('clear',result.duration);
  interlude.result=result;
  clearTimeLeft=result.duration;
  updateBattleHud();
  interludeSkip.focus({preventScroll:true});
}
function drawWithdrawal(u){
  const go=ramp(u,.12,.76),fade=1-ramp(u,.49,.8);
  if(!fade)return;
  for(const e of es){
    if(e.hp<=0 || !countsAsEnemy(e) || e.rig?.transit || e.spawn>t)continue;
    const side=e.x<8?-1:1,shift=go*go*(go*2+1);
    const x=e.x+side*shift,y=e.y-shift*1.3;
    ctx.save();ctx.globalAlpha=fade;
    if(go>0){
      for(const offset of [-.11,.11])pixelLine(x+offset,y+.15,x+offset-side*go*.56,y+.15+go*.77,'#94dffc',2);
    }
    drawEnemy({...e,x,y,charge:false,dash:0,flashUntil:0});
    ctx.restore();
  }
}
function victoryLane(u,ink){
  const k=ramp(u,.18,.65);
  if(k<=0)return;
  ctx.save();ctx.globalAlpha=k*.83;
  for(const side of [-1,1]){
    const x=8+side*1.72;
    pixelLine(x,9.7,x,9.7-k*9.36,ink,2);
    for(let i=0;i<10*k;i++){
      const y=9.65-i*.93;
      pixelLine(x,y,x+side*.25,y+.23,ink,3);
    }
    for(let i=0;i<3;i++){
      const y=2.6+i*.43-u*1.69;
      pixelLine(8,y,8+side*.65,y+.29,ink,4);
    }
  }
  ctx.restore();
}
function drawVictoryAction(r,u){
  const {mission,focus,ink,targets}=r;
  const q=ramp(u,.04,.62);
  if(mission==='防守战' || mission==='生存战'){
    const defense=mission==='防守战';
    if(!defense)victoryLane(u,ink);
    const x=defense?8:p.x,y=defense?10:p.y;
    ctx.save();ctx.globalAlpha=1-.72*q;
    for(const d of [0,.27])vfxRing(x,y,.64+(defense?12:8)*q+d,ink,18,0,.045,.09);
    if(defense)for(let i=0;i<16;i++){
      const h=ramp(u,.03+Math.abs(8-i)*.016,.47);
      pixelLine(i+.1,9.82,i+.86,9.82-h*.38,ink,6);
      pixelLine(i+.1,9.65,i+.86,9.65-h*.38,'#ffffff',2);
    }
    ctx.restore();return;
  }
  if(mission==='拆解战'){
    for(const [i,at] of targets.entries()){
      const k=ramp(u,i*.15,.48+i*.15),other=targets[1-i];
      if(other){
        const f=(1-k)*.5;
        pixelLine(at.x,at.y,at.x+(other.x-at.x)*f,at.y+(other.y-at.y)*f,ink,3);
      }
      ctx.save();ctx.globalAlpha=1-k;
      vfxRing(at.x,at.y,.54+k*.31,ink,4,k,.16,.12);
      vfxChips(at.x,at.y,k,1.7,ink,12);ctx.restore();
    }
    return;
  }
  if(mission==='突破战')victoryLane(u,ink);
  if(mission==='悬赏战'){
    const k=ramp(u,.06,.31),w=1.28+(1-k)**2*1.1;
    ctx.save();ctx.translate(8,3.8);ctx.rotate(-.14);ctx.globalAlpha=k;
    vfxRing(0,0,w,ink,8,0,.035,.13);
    vfxRing(0,0,w-.21,ink,8,0,.015,.04);
    caption(r.paid?'兑现':'超时',8,3.8,.52,ink,15);ctx.restore();
    if(r.paid)for(const sign of [-1,1]){
      const f=ramp(u,.34,.92);
      mirrorGem(8+sign*(1.24+.65*f),3.8-1.44*f,.22*(1-f),ink);
    }
    return;
  }
  if(!focus)return;
  const {x,y}=focus;
  if(mission==='追猎战'){
    ctx.save();ctx.globalAlpha=1-q;
    for(const side of [-1,1])for(const d of [-1,1]){
      const xx=x+side*(.68+q*1.27),yy=y+d*(.68+q*1.27);
      pixelLine(xx,yy,xx-side*.4,yy,ink,4);pixelLine(xx,yy,xx,yy-d*.4,ink,4);
    }
    ctx.restore();
  }
  if(mission==='精英战'){
    if(motionLevel()===2)drawHullBreakup(focus,q);
    const k=ramp(u,.27,.86);
    if(k>0 && k<1)for(let i=-1;i<=1;i++){
      const z=x+(p.x-x)*k+Math.sin(k*Math.PI)*i*1.12;
      mirrorGem(z,y+(p.y-y)*k-1.6*Math.sin(k*Math.PI),.17*(1-k*.65),ink);
    }
  }
  if(q<1){
    drawBlastCore(x,y,mission==='精英战'?2.15:1.42,q,ink);
    ctx.save();ctx.globalAlpha=1-q;
    vfxRing(x,y,.25+q*4.2,ink,16,q*.17,.045,.084);ctx.restore();
  }
}
function drawVictoryMedal(r,u){
  const best=r.medals[0];
  if(!best)return;
  const k=ramp(u,.05,.53),gold='#ffee94';
  ctx.save();ctx.globalAlpha=1-ramp(u,.48,.9);
  if(best==='一箭清舱'){
    for(const trail of [arrowWake,twinWake]){
      const from=Math.max(1,trail.length-54);
      for(let i=from;i<trail.length && i<from+(trail.length-from)*k;i++){
        const b=trail[i],a=trail[i-1];
        if(!b.start)pixelLine(a.x,a.y,b.x,b.y,gold,5);
      }
    }
  }else if(best==='无伤完成'){
    vfxRing(p.x,p.y,.48+.98*k,'#93ffdd',8,k*.6,.12,.079);
  }else if(best==='绝境反击'){
    ctx.fillStyle='rgba(100,4,18,'+(.36*(1-k))+')';ctx.fillRect(0,0,16,10);
    vfxStar(p.x,p.y,.32+.7*k,gold,k*.7);
  }else if(r.focus){
    const {x,y}=r.focus;
    vfxRing(x,y,.65+1.1*k,gold,8,-k,.1,.09);
    vfxChips(x,y,k,2.52,gold,16);
  }
  ctx.restore();
}
function drawMissionVictory(scene){
  const r=scene.result,u=clampUnit(scene.age/scene.duration);
  beginArcadeFrame();signalBoxes.length=0;
  drawSectorLights(sector,t+scene.age*.25);
  if(deckPlan)drawDeckCover();
  if(roomTerrain.length)drawRoomTerrain();
  drawDeckScars(t+scene.age*.25);
  if(r.remaining)drawWithdrawal(u);
  const q=ramp(u,0,r.leader?.78:.56);
  if(r.leader && boss){
    drawBossWreck(boss,sector,n,q);
    if(q<1){
      if(motionLevel()===2)drawHullBreakup(boss,q);
      else drawFinalStrike(boss,q);
    }
  }else drawVictoryAction(r,u);
  drawVictoryField(q);
  drawBattleBursts(t+scene.age*.78,true);
  drawArrowImpacts(t+scene.age*.72);
  drawPilot(false);
  drawVictoryMedal(r,u);
  const fade=ramp(u,r.leader?.39:.12,r.leader?.62:.34);
  deckShade(.23*fade);
  const bottom=r.focus?.y<5.7 || !r.focus;
  const y=bottom?6.86:2.18;
  sceneTitle(r.title,r.detail,r.ink,fade,y);
  if(r.medals.length && fade>.3){
    const count=r.medals.length;
    for(let i=0;i<count;i++){
      const x=8+(i-(count-1)*.5)*2.42,yy=y+1.43;
      ctx.fillStyle='#21172aec';ctx.fillRect(x-1.17,yy-.28,2.34,.56);
      caption(r.medals[i],x,yy,.32,i?'#bcdce4':'#ffda82',10);
    }
  }
}

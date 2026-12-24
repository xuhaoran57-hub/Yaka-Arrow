// Only short-lived drawing coordinates go here. Combat and the save own cooldowns,
// echo geometry, charge counts and hit selection.
const awakeningFx={flash:null,cast:null,spends:[]};
const finaleSounds={fork:'starburst',relay:'cascade',trace:'afterimage',counter:'overload',twins:'crossing',rhythm:'storing'};
function resetAwakeningFx(){
  awakeningFx.flash=awakeningFx.cast=null;
  awakeningFx.spends.length=0;
}
function awakeningFlash(id){
  sound.effect('awakening');
  if(!motionLevel())return;
  awakeningFx.flash={at:t,id,icons:growthCards(id).slice(0,4).map(key=>moduleIcon(moduleCatalog[key]))};
}
function presentFinale(id,source){
  sound.effect(finaleSounds[id]);
  const cast={id,at:t,origin:regionalPoint(source),hits:[]};
  if(id==='twins' && twinArrow)cast.span=[regionalPoint(a),regionalPoint(twinArrow)];
  awakeningFx.cast=cast;
}
function presentEcho(echo){
  const cast={id:'trace',at:t,origin:regionalPoint(echo),to:regionalPoint(echo.to),hits:[]};
  awakeningFx.cast=cast;sound.effect('shear');
}
function presentFinaleHit(row,target){
  const cast=awakeningFx.cast;
  if(cast && row===m.finals?.[cast.id] && cast.id!=='rhythm' && cast.hits.length<4)
    cast.hits.push(regionalPoint(target));
}
function presentSpentCharge(enemy,remaining){
  sound.effect('spend');
  const events=awakeningFx.spends;
  if(events.length===4)events.shift();
  events.push({at:t,from:rhythmShard(remaining,t),to:regionalPoint(enemy)});
}
function rhythmShard(index,clock){
  const angle=index*Math.PI/2+(motionLevel()?clock*1.9:0);
  return {x:p.x+Math.cos(angle)*.73,y:p.y+Math.sin(angle)*.57};
}
function awakeningStatus(){
  const id=rewardHistory.refit;
  if(!id || !m.sortie || bossRulesVersion<27 || !activeRefit(id))return;
  const count=growthCards(id).length,ready=count>=4,awake=ready && canAwaken();
  const tier=awake?3:count>=2?2:1;
  const spec=awakeningTasks[id],last=m.finals?.[id];
  const seconds=awake && last?Math.max(0,last.at+spec.cooldown-t):0;
  const flights=twinArrow?[a,twinArrow]:[a];
  let near=false;
  if(awake && !seconds)switch(id){
    case 'fork':near=flights.some(f=>f.state==='out' && f.hops%5===4);break;
    case 'relay':near=a.relayMarks===2 && flights.some(f=>f.state==='back');break;
    case 'trace':near=flights.some(f=>f.state==='back' && f.deliberate && f.passes===1);break;
    case 'counter':near=m.breaks%2===1;break;
    case 'twins':near=!a.crossed && twinSpan() && flights.some(f=>f.visited?.size || f.hit?.size);break;
    case 'rhythm':near=catchStreak===2;break;
  }
  const pending=ready && !awake;
  const label=awake?(seconds?Math.ceil(seconds)+'s':near?'蓄势':'就绪'):
    pending?(sector===relaySector?'觉醒 '+(rewardHistory.awakeningSteps??0)+'/'+spec.goal:'准备 4/4'):
    (count>=2?'强化 ':'适配 ')+count+'/4';
  return {id,ink:refitArt[id][0],tier,pending,seconds,near,label,fraction:awake?1-seconds/spec.cooldown:Math.min(count,4)/4};
}
function drawRefitMeter(state){
  if(!state || !preferences.hints || phase!=='play')return;
  const {id,seconds,near,label,fraction}=state;
  const x=.71,y=.74,age=t-(awakeningFx.cast?.at??-2);
  const ink=seconds?'#b5bed0':near?'#ffe085':state.ink;
  const flash=motionLevel() && age>=0 && age<.32?1-age/.32:0;
  const pulse=motionLevel() && !seconds && (near || state.pending)?Math.sin(t*9):0;
  ctx.save();
  // Keep the emblem subordinate to any nearby hazard. Projectiles are drawn later.
  if(dist(p,{x,y})<2 || es.some(e=>e.hp>0 && e.x<3 && e.y<1.6))ctx.globalAlpha=.4;
  ctx.fillStyle='#121027db';ctx.fillRect(.13,.16,1.16,1.16);
  ctx.lineWidth=.065;ctx.strokeStyle='#4b415c';ctx.beginPath();ctx.arc(x,y,.47,0,turnCircle);ctx.stroke();
  signalArc(x,y,.47,-Math.PI/2,-Math.PI/2+turnCircle*fraction,state.ink,3);
  if(near || flash)vfxRing(x,y,.58+.045*pulse+.27*flash,ink,6,t*.35*Number(!!motionLevel()),.18,.056);
  const size=.72+.18*flash;
  ctx.save();if(seconds && !flash)ctx.globalAlpha*=.53;
  ctx.drawImage(refitTile(id),x-size/2,y-size/2,size,size);ctx.restore();
  caption(label,1.4+Math.max(.48,label.length*.145),y,.29,ink,10);
  ctx.restore();
}
function drawAwakeArrow(f,s){
  const hand=f.state==='hand',x=hand?p.x+(pilotFacingLeft?-.29:.29)*(f===twinArrow?-1:1):f.x;
  const y=hand?p.y+.15:f.y,angle=hand?(pilotFacingLeft?-2.56:-.58):f.heading??0;
  const ink=f===twinArrow?'#87fff3':s.ink;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  if(!hand && s.tier>=2 && motionLevel()){
    const span=s.id==='fork'?.38+Math.min(10,f.hops??0)*.068:.66;
    const stripes=s.tier===3?[-1,1]:[0];
    for(const k of stripes)pixelLine(-.16,k*.055,-span,k*.14,ink,2);
  }
  if(s.tier===3){
    for(const sign of [-1,1]){
      pixelLine(.12,0,-.12,sign*.15,ink,3);
      pixelLine(-.12,sign*.15,-.29,sign*.13,'#fff7d0',1);
    }
    if(s.id==='fork')vfxStar(.19,0,.12,'#fffac4',.5);
    if(s.id==='relay')mirrorGem(-.22,0,.12,ink);
    if(s.id==='counter')pixelLine(0,-.18,0,.18,ink,2);
    if(s.id==='rhythm')mirrorGem(-.24,0,.1,'#ffcf58');
  }else if(s.pending){
    const radius=.19+(motionLevel()?.035*Math.sin(t*7):0);
    vfxRing(0,0,radius,ink,4,0,.16,.04);
  }
  pixelLine(-.13,0,.13,0,ink,3);
  ctx.restore();
}
function drawAwakeCore(s){
  const {id,ink}=s,flash=awakeningFx.flash;
  const age=t-(flash?.at??-2);
  if(flash && flash.id===id && age>=0 && age<.82 && motionLevel()){
    const u=age/.82,k=ramp(u,.04,.57),spread=ramp(u,.43,1);
    ctx.save();ctx.globalAlpha=1-spread;
    vfxGlow(p.x,p.y,1.34+spread,ink,.44);
    vfxRing(p.x,p.y,1.05+.94*spread,ink,8,k,.14,.076);
    ctx.drawImage(refitTile(id),p.x-.62,p.y-.62,1.24,1.24);
    if(k<1)for(const [i,tile] of flash.icons.entries()){
      const q=i*Math.PI/2+k*1.6,r=1.79*(1-k*k),w=.56*(1-k*.5);
      ctx.drawImage(tile,p.x+r*Math.cos(q)-w/2,p.y+r*Math.sin(q)-w/2,w,w);
    }
    if(spread>0)vfxChips(p.x,p.y,spread,2.14,ink,14);
    ctx.restore();
    caption(refitStyle(id)+' · 觉醒',8,1.29,.39,ink,12);
    caption(finaleCards[id][0]+' · 冷却 '+awakeningTasks[id].cooldown+' 秒',8,1.82,.29,'#fff4d6',10);
  }
  if(id==='rhythm'){
    for(let i=0;i<catchStreak;i++)signalArc(p.x,p.y,.64,-2.56+i*.74,-1.98+i*.74,ink,3);
    for(let i=0;i<(m.finals?.rhythm?.charges??0);i++){
      const at=rhythmShard(i,t);mirrorGem(at.x,at.y,.119,'#ffdb7c');
    }
    if(inv>t && m.finals?.rhythm && t-m.finals.rhythm.at<.8 && m.finals.rhythm.triggers===1)
      vfxRing(p.x,p.y,.86,'#ffe697',8,.2,.052,.07);
  }
  if(id==='twins' && twinSpan())pixelLine(a.x,a.y,twinArrow.x,twinArrow.y,'#bb9ff0',1);
  if(id==='relay')for(const e of es)if(e.hp>0 && e.knot>t && e.spawn<=t)
    vfxRing(e.x,e.y,.45,ink,4,motionLevel()?t*2:0,.23,.055);
  if(id==='counter' && s.near)for(const e of es)if(e.hp>0 && e.charge && showInterruptCue(e)){
    const r=enemySize(e)*.52;
    for(const k of [-1,1])pixelLine(e.x+k*r,e.y-.12,e.x+k*(r+.18),e.y+.12,ink,3);
  }
}
function drawCutRibbon(from,to,ink,strength){
  const q=Math.atan2(to.y-from.y,to.x-from.x),dx=-Math.sin(q)*strength,dy=Math.cos(q)*strength;
  for(const side of [-1,1])pixelLine(from.x+side*dx,from.y+side*dy,to.x+side*dx,to.y+side*dy,ink,2);
  pixelLine(from.x,from.y,to.x,to.y,'#fff9d7',3);
}
function drawFinaleEffects(s){
  const {id,ink}=s,cast=awakeningFx.cast;
  const echo=m.finals?.trace?.echo;
  if(id==='trace' && echo?.to)drawCutRibbon(echo,echo.to,ink,.04+.46*clampUnit((echo.at-t)/.3));
  if(!motionLevel())return;
  for(const item of awakeningFx.spends){
    const k=clampUnit((t-item.at)/.25);
    if(k>=1)continue;
    const x=item.from.x+(item.to.x-item.from.x)*k,y=item.from.y+(item.to.y-item.from.y)*k;
    mirrorGem(x,y,.14,'#ffe782');vfxStar(item.to.x,item.to.y,.49*(1-k),ink,k);
  }
  if(!cast || cast.id!==id || t<cast.at || t-cast.at>.6)return;
  const u=(t-cast.at)/.6,origin=cast.origin;
  ctx.save();ctx.globalAlpha=1-u*u;
  if(id==='counter' || id==='rhythm' || id==='relay'){
    vfxRing(origin.x,origin.y,.26+(id==='counter'?3:1.52)*(1-(1-u)**3),ink,id==='relay'?4:12,u,.09,.092);
    vfxChips(origin.x,origin.y,u,1.54,ink,16);
  }
  if(id==='twins' && cast.span){
    drawCutRibbon(...cast.span,ink,.34*(1-u));
    vfxStar(origin.x,origin.y,.84*(1-u),ink,Math.PI/4);
  }
  if(cast.to)drawCutRibbon(origin,cast.to,ink,.49*(1-u)**2);
  for(const [i,target] of cast.hits.entries()){
    const k=clampUnit((u-(id==='relay'?i*.075:0))/.46);
    if(k<=0)continue;
    if(id==='fork' || id==='relay'){
      const x=origin.x+(target.x-origin.x)*k,y=origin.y+(target.y-origin.y)*k;
      pixelLine(origin.x,origin.y,x,y,ink,3);
      if(id==='fork')vfxStar(x,y,.26, '#fff7be',k);
      else mirrorGem(x,y,.17,ink);
    }
    if(id==='twins')pixelLine(target.x-.47,target.y+.53,target.x+.47,target.y-.53,'#a5ffe3',4);
    if(k>.65){
      vfxStar(target.x,target.y,.46*(1-u),ink,u);
      vfxChips(target.x,target.y,u,.77,ink,6);
    }
  }
  ctx.restore();
}

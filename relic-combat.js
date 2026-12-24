// Transient relic state lives with the sortie. Wave changes and phase breaks keep it.
function startRelicBattle(){
  if(!relicKit()?.slots.length)return;
  const r=m.sortie.relic={flash:{},perfect:0};
  if(hasRelic('cell')){r.charged=true;relicTrigger('cell');}
  if(hasRelic('hive')){r.nextShot=1;relicTrigger('hive');}
  if(hasRelic('bypass'))r.period=6.5;
}
function relicTrigger(id,at=p){
  relicPulse(id);
  m.sortie.relic.flash[id]=t;
  const duration=id==='ember'?.82:id==='blade' || id==='prism'?.32:.52;
  cueBurst('relic',at,duration,{id},id==='ember'?3:id==='memory'?0:2);
}
function relicClear(){
  const kit=relicKit();
  if(hasRelic('repair') && ++kit.repair===4){
    kit.repair=0;heal(1);relicPulse('repair');
  }
}
function relicHurt(){
  const r=m.sortie.relic,kit=relicKit();
  if(p.hp<=0 && hasRelic('ember') && !kit.spent){
    kit.spent=true;p.hp=2;relicTrigger('ember');
    fx.push({...regionalPoint(p),msg:'不灭余响 · 体力 2',end:t+.85});
  }
  if(p.hp<=0)return;
  if(hasRelic('jets')){r.jets=t+3;relicTrigger('jets');}
  if(hasRelic('sand') && !r.sand && p.hp<=capacity()*.30){r.sand=t+4;relicTrigger('sand');}
}
function looseUnit(e){
  return !e.boss && !e.elite && !e.part && !e.pillar && !e.prism && !e.relayPost && !e.rig &&
    (e.type<6 || [catcherType,reflectorType,mirrorMachineType,guideBee,blastBee,medicDrone,phaseUnit,warper,rebuilder].includes(e.type));
}
function relicDefeat(e){
  const r=m.sortie.relic;
  if(e.elite && hasRelic('purse')){gainCrystals(2);relicTrigger('purse',e);}
  if(!r.salvage && hasRelic('salvage') && (e.elite || e.part || (!e.boss && !looseUnit(e) && !e.rig && !e.relayPost))){
    const before=p.hp;
    r.salvage=true;if(p.hp>0)p.hp=Math.min(capacity(),p.hp+1);
    relicTrigger('salvage');
    if(p.hp>before){
      sound.effect('repair');
      cueBurst('relic',p,.62,{id:'repair'},1);
    }
  }
  if(!r.gravity && hasRelic('gravity')){
    r.gravity=true;relicTrigger('gravity',e);
    for(const other of live())if(looseUnit(other) && dist(e,other)<4)pullEnemy(other,e,Math.min(1.8,dist(e,other)*.8));
  }
}
function relicPerfect(){
  const r=m.sortie.relic;
  r.perfect++;
  if(catchStreak===3 && hasRelic('wheel')){r.wheel=true;relicTrigger('wheel');}
  if(r.perfect%5===0 && hasRelic('blade')){
    r.blade={...regionalPoint(p),until:t+.32};relicTrigger('blade');
    for(const e of live())if(dist(p,e)<=3)relicStrike(e,2,p);
  }
}
function relicLaunch(){
  const r=m.sortie.relic;
  if(r.charged){a.energy=Math.min(maxEnergy,a.energy+3);delete r.charged;}
  if(r.wheel){a.wideRelic=true;delete r.wheel;}
}
function relicRecall(flights){
  const r=m.sortie.relic;
  // Count the volley once. Twin returns share the four-bullet budget.
  r.mute=0;
  if(m.active%3===0){
    if(hasRelic('mute')){r.mute=4;relicTrigger('mute');}
    if(hasRelic('track')){
      r.track={from:regionalPoint(flights[0]),to:regionalPoint(p),until:t+3};
      relicTrigger('track',flights[0]);
    }
  }
  if(m.active%5===0 && hasRelic('echo') && !has(18)){
    for(const arrow of flights)arrow.relicEcho=true;
    relicTrigger('echo',flights[0]);
  }
}
function relicSweep(from,arrow){
  const r=m.sortie.relic;
  if(arrow.relicEcho){
    if(!r.trail || r.trail.until<t)r.trail={from,until:t+.22};
    r.trail.to=regionalPoint(arrow);r.trail.until=t+.22;
  }
  if(arrow.deliberate && r.mute && a.recallKind==='active'){
    shots=shots.filter(b=>{
      if(!r.mute || b.reflected || segmentDistance(b,from,arrow)>.62)return true;
      r.mute--;arrowImpact(b,'echo');return false;
    });
  }
}
function relicReturn(e,arrow,amount,second){
  const r=m.sortie.relic;
  if(second && !r.prism && hasRelic('prism')){
    r.prism=true;relicTrigger('prism',e);
    clearNearbyShots(e,2.5,undefined,true);
    r.pulse={...regionalPoint(e),until:t+.32};
  }
  if(arrow.relicEcho && e.hp>0)relicStrike(e,amount*.35,arrow);
}
function relicStrike(e,amount,from){
  if(e.hp<=0 || e.rig?.transit || e.shieldUntil>t || e.prism || e.pillar || e.relayPost ||
     e.type===regentType && !behindRegent(e,from))return;
  // Apply hull, ward and boss-stage checks, without chaining another arrow or mark.
  const before=e.hp;
  loseEnemyHealth(e,amount,'relic',{x:from.x,y:from.y});
  if(e.hp<before){
    recordArrowRay(from.x,from.y,e,'splitRay');arrowImpact(e,'echo');
  }
}
function relicFinale(at){
  const r=m.sortie.relic;
  if(!hasRelic('mirror') || r.mirror)return;
  r.mirror=true;relicTrigger('mirror',at);
  r.reflection={...regionalPoint(at),at:t+.25};
}
function relicDrone(){
  const x=bounded(p.x+.84*Math.cos(t*3),.3,15.7),y=bounded(p.y-.68+.23*Math.sin(t*3),.3,9.7);
  return {x,y};
}
function tickRelics(){
  const r=m.sortie.relic;
  if(r.period && r.flash.bypass===undefined && ((centralSilence() && silenceLevel<16) ||
      es.some(e=>e.elite==='静默' && e.hp>0 && t>=e.spawn)))relicTrigger('bypass');
  if(hasRelic('listen') && !r.listen){
    const target=live().find(canInterrupt);
    if(target){r.listen=true;relicTrigger('listen',target);interruptCharge(target,false);}
  }
  if(r.nextShot && t>=r.nextShot){
    const drone=relicDrone(),target=nearest(drone,live().filter(e=>!e.prism && !e.pillar && !e.relayPost && !e.rig?.transit));
    if(target)relicStrike(target,1,drone);
    if(++r.nextShot>8)delete r.nextShot;
  }
  if(r.reflection && t>=r.reflection.at){
    const at=r.reflection;delete r.reflection;
    const targets=live().filter(e=>!e.prism && !e.pillar && !e.relayPost && !e.rig?.transit)
      .sort((x,y)=>dist(x,at)-dist(y,at)).slice(0,3);
    for(const e of targets)relicStrike(e,1.5,at);
  }
}
function relicSpeed(){
  const r=m.sortie?.relic;
  if(!r)return 1;
  return (r.jets>t?1.4:1)*(r.track?.until>t && segmentDistance(p,r.track.from,r.track.to)<.6?1.3:1);
}
function drawRelicBurst(b,u){
  const {x,y,id}=b,d=1-(1-u)**2,ink=relicTints[relicCatalog[id][1]];
  if(id==='gravity'){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+u*3.8,r=2.54*(1-u)+.25;
      signalArc(x,y,r,a,a+.48,'#ca94ff',2);
      mirrorGem(x+r*Math.cos(a),y+r*Math.sin(a),.137,'#e1c9ff');
    }
    vfxGlow(x,y,1.7,'#995cfd',.41);return;
  }
  if(id==='blade'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+u*1.34,r=3*u,bx=x+r*Math.cos(a),by=y+r*Math.sin(a);
      pixelLine(bx,by,bx-.46*Math.cos(a-.42),by-.46*Math.sin(a-.42),'#ffbe77',3);
      pixelLine(bx,by,bx-.29*Math.cos(a+.24),by-.29*Math.sin(a+.24),'#fff4ce',2);
    }
    return;
  }
  if(id==='prism' || id==='mirror'){
    const r=id==='prism'?2.5*d:.84;
    vfxRing(x,y,r,'#97ffe4',6,u,.08,.065);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+u;
      mirrorGem(x+r*Math.cos(a),y+r*Math.sin(a),.16,i%2?'#ada4ff':'#a9ffdf');
    }
    return;
  }
  if(id==='purse'){
    for(let i=0;i<3;i++)mirrorGem(x+(p.x-x)*d+(i-1)*.4*(1-u),y+(p.y-y)*d-.3-i*.17,.148,'#92edff');
    return;
  }
  if(id==='repair'){
    for(let i=-1;i<2;i++){
      const a=p.x+i*.53,c=p.y+.42-u*1.39+i*.14;
      pixelLine(a-.13,c,a+.13,c,'#95ffbe',3);
      pixelLine(a,c-.13,a,c+.13,'#95ffbe',3);
    }
    return;
  }
  if(id==='ember' || id==='sand'){
    const revive=id==='ember',r=revive?.55+1.16*(1-d):.65+d*.76;
    vfxGlow(p.x,p.y,1.9,'#ffb541',.58);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+u*(revive?1.3:-.54),dx=Math.cos(a),dy=Math.sin(a);
      if(revive)mirrorGem(p.x+r*dx,p.y+r*dy,.13,'#ffdc71');
      else pixelLine(p.x+r*dx,p.y+r*dy,p.x+(r-.2)*dx,p.y+(r-.2)*dy,'#ffe299',i%3?2:4);
    }
    if(revive && u>.36)vfxChips(p.x,p.y,(u-.36)/.64,1.82,'#ffce5d',16);
    return;
  }
  if(id==='memory'){vfxRing(x,y,.44*(1-u)+.25,'#d9aeff',4,0);return;}
  if(id==='hive'){
    const drone=relicDrone();
    for(const s of [-1,1])pixelLine(drone.x+s*.17,drone.y,drone.x+s*(.2+.24*d),drone.y-.14,'#ffe278',3);
  }
  // Keep the same 7 × 7 pictogram as the inventory for utility activations.
  const rows=relicGlyphs[id];
  ctx.fillStyle=ink;
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)if(rows[j]&(64>>i))
    ctx.fillRect(snap(x+(i-3)*.071),snap(y-.81+(j-3)*.071-.31*d),.071,.071);
}
function drawRelicForeground(now){
  const r=m.sortie.relic;
  if(r.sand>now){
    const v=(r.sand-now)/4;
    for(let i=0;i<12;i++)pixelLine(.42+i*.18,1.72,.42+i*.18,1.72-(i%3?.12:.21),i/12<v?'#ffda8a':'#6f5c64',2);
    if(motionLevel())for(const b of shots)if(!b.reflected && Number.isFinite(b.angle)){
      line(b.x,b.y,b.x-.45*Math.cos(b.angle),b.y-.45*Math.sin(b.angle),'#ffbd5b91',.067);
    }
  }
  if(r.jets>now && motionLevel())for(const s of [-1,1]){
    const x=p.x+s*.21;pixelLine(x,p.y+.39,x+s*.14,p.y+.68+.12*Math.sin(now*25),'#9efce8',2);
  }
  if(r.trail?.until>now && motionLevel()){
    const {from,to}=r.trail,angle=Math.atan2(to.y-from.y,to.x-from.x);
    ctx.save();ctx.globalAlpha=.68;
    for(const q of [.36,.76])sprite(11,from.x+(to.x-from.x)*q,from.y+(to.y-from.y)*q,.45,angle);
    ctx.restore();
  }
}
function drawRelicEffects(){
  const r=m.sortie?.relic;
  if(!r)return;
  if(r.track?.until>t){
    const {from,to}=r.track;
    line(from.x,from.y,to.x,to.y,'#60ffcb36',1.2);
    pixelLine(from.x,from.y,to.x,to.y,'#8bfade',2);
  }
  if(r.trail?.until>t && motionLevel()){
    const {from,to}=r.trail;
    line(from.x,from.y,to.x,to.y,'#d5a7ff80',.12);
  }
  if(r.nextShot){
    const q=relicDrone();
    pixelLine(q.x-.22,q.y,q.x+.22,q.y,'#372843',8);
    pixelLine(q.x-.18,q.y-.04,q.x+.18,q.y-.04,'#ffc460',4);
    dial(q.x,q.y,.11,'#8dffdc');
  }
  if(motionLevel()){
    for(const [circle,size,ink] of [[r.blade,3,'#ffc375'],[r.pulse,2.5,'#99ffde']]){
      if(circle?.until>t)dial(circle.x,circle.y,size*Math.max(0,1-(circle.until-t)/.32),ink);
    }
  }
}

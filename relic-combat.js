// Transient relic state lives with the sortie. Wave changes and phase breaks keep it.
function startRelicBattle(){
  if(!relicKit()?.slots.length)return;
  const r=m.sortie.relic={flash:{},perfect:0};
  if(hasRelic('cell')){r.charged=true;relicTrigger('cell');}
  if(hasRelic('hive')){r.nextShot=1;relicTrigger('hive');}
  if(hasRelic('bypass'))r.period=6.5;
}
function relicTrigger(id){
  relicPulse(id);
  m.sortie.relic.flash[id]=t;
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
  if(e.elite && hasRelic('purse')){gainCrystals(2);relicTrigger('purse');}
  if(!r.salvage && hasRelic('salvage') && (e.elite || e.part || (!e.boss && !looseUnit(e) && !e.rig && !e.relayPost))){
    r.salvage=true;if(p.hp>0)p.hp=Math.min(capacity(),p.hp+1);
    relicTrigger('salvage');
  }
  if(!r.gravity && hasRelic('gravity')){
    r.gravity=true;relicTrigger('gravity');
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
      relicTrigger('track');
    }
  }
  if(m.active%5===0 && hasRelic('echo') && !has(18)){
    for(const arrow of flights)arrow.relicEcho=true;
    relicTrigger('echo');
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
    r.prism=true;relicTrigger('prism');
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
  r.mirror=true;relicTrigger('mirror');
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
    if(target){r.listen=true;relicTrigger('listen');interruptCharge(target,false);}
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
function drawRelicEffects(){
  const r=m.sortie?.relic;
  if(!r)return;
  if(r.track?.until>t){
    const {from,to}=r.track;
    line(from.x,from.y,to.x,to.y,'#60ffcb36',1.2);
    pixelLine(from.x,from.y,to.x,to.y,'#8bfade',2);
  }
  if(r.trail?.until>t && preferences.effects){
    const {from,to}=r.trail;
    line(from.x,from.y,to.x,to.y,'#d5a7ff80',.12);
  }
  if(r.nextShot){
    const q=relicDrone();
    pixelLine(q.x-.22,q.y,q.x+.22,q.y,'#372843',8);
    pixelLine(q.x-.18,q.y-.04,q.x+.18,q.y-.04,'#ffc460',4);
    dial(q.x,q.y,.11,'#8dffdc');
  }
  if(preferences.effects){
    for(const [circle,size,ink] of [[r.blade,3,'#ffc375'],[r.pulse,2.5,'#99ffde']]){
      if(circle?.until>t)dial(circle.x,circle.y,size*Math.max(0,1-(circle.until-t)/.32),ink);
    }
  }
}

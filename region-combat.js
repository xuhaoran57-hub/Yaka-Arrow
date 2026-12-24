// Simulation only. Timers use combat seconds and targets use stable indices in es.
const regionalCastTimes={轨道:1.3,电弧:1.45,牵引:1.6,重构:1.6,维修:1.5,修复:1.5,磁轨:1.2,过载:1.2,回声炮:1.15,共振:1.3,突进:1.2,棱射:1.35,执行:1.4};
const regionalPoint=e=>({x:e.x,y:e.y});
const echoCarrier=e=>e.type===mirrorMachineType || e.elite==='回声';
const regionalAlly=(e,other)=>other!==e && other.hp>0 && other.spawn<=t && !other.prism && !other.pillar && !other.part;
function prepareRegionalWave(arrivals){
  const leader=arrivals.find(e=>e.type===guideBee);
  const orbit=leader && regionalGroupAt(sector,encounter.formation)?.name==='环形护卫';
  const anchor=orbit?es.indexOf(arrivals.find(e=>e.type===2)):-1;
  let rank=0;
  for(const e of arrivals){
    if(!regionalUnit(e.type) && !regionalAffixTips[e.elite])continue;
    const r=e.region={ready:e.spawn+1.25};
    if(e.type===guideBee)Object.assign(r,{anchor,origin:regionalPoint(e)});
    if([railGun,phaseUnit,pulseNode,echoGun].includes(e.type))r.ready=e.spawn;
    if(e.type===medicDrone)r.ready=e.spawn+6;
    if(e.type===absorber){r.ready=e.spawn;r.hits=0;}
    if(e.type===shieldUnit || e.elite==='供能')r.ready=e.spawn+.4;
    if(e.type===executor)r.ready=e.spawn+3.3;
    if(e.elite==='回声')e.echoNext=e.spawn+1;
  }
  if(leader)for(const bee of arrivals.slice(0,4).filter(x=>x.type===0))bee.guide={leader:es.indexOf(leader),rank:++rank};
}
function guideFormation(e,dt){
  const leader=e.guide?es[e.guide.leader]:e;
  if(!leader?.hp || leader.hp<=0)return false;
  const r=leader.region,age=t-leader.spawn,rank=e.guide?.rank??0;
  const anchor=es[r.anchor];
  if(r.anchor>=0 && !(anchor?.hp>0))return false;
  if(!anchor && age%5>=3.6 && rank)return false;
  const side=mirror?-1:1,angle=age*1.1+rank*2.09;
  const aim=anchor?{x:anchor.x+1.9*Math.cos(angle),y:anchor.y+1.9*Math.sin(angle)}:
    {x:r.origin.x+side*(3.4*Math.sin(age*1.25)-1.5*rank),y:r.origin.y+.8*Math.cos(age*1.25)+.6*rank};
  aim.x=bounded(aim.x,.9,15.1);aim.y=bounded(aim.y,1,8.8);
  e.angle=Math.atan2(aim.y-e.y,aim.x-e.x);
  move(e,aim,3.8*dt);
  if(dist(e,p)<.62)hurt(e);
  return true;
}
function regionalCast(e,action,at=p){
  const r=e.region;
  r.cast=action;r.aim=regionalPoint(at);
  e.charge=true;e.interruptible=action!=='突进';e.action=action;
  e.until=t+regionalCastTimes[action];
  e.angle=Math.atan2(at.y-e.y,at.x-e.x);
  if(m.core)m.core.casts++;
  if(e.listenUntil>t && canInterrupt(e)){
    delete e.listenUntil;interruptCharge(e,false);
  }else if(e.boss)sound.effect('charge');
  else sound.play('warn');
}
const blastBeeRadius=2.35;
function areaBurst(e,radius,damage,hostile){
  cueImpact(e,hostile?'blast':'counter',{radius});
  fx.push({x:e.x,y:e.y,msg:hostile?'爆裂':'过载反击',end:t+.45,regionBlast:radius});
  if(hostile && dist(e,p)<=radius)hurtAt(e,'爆裂',e,radius);
  for(const other of live())if(regionalAlly(e,other) && dist(e,other)<=radius){
    loseEnemyHealth(other,damage,'burst');arrowImpact(other,'echo');
  }
}
function stopRegionalCast(e,cut=false){
  const r=e.region,action=r.cast;
  delete r.cast;delete r.aim;delete r.link;delete r.bend;
  e.charge=false;e.interruptible=false;delete e.action;
  if(action==='过载'){
    r.ready=t+5;r.hits=0;
    if(cut)areaBurst(e,3.5,4,false);
  }
}
function supplyShield(e){
  const r=e.region;
  if(bossRulesVersion>=27 && sector===1 && es.some(o=>o.supply || o.region?.cast==='维修')){
    r.ready=t+.5;return;
  }
  const target=es.find(o=>regionalAlly(e,o) && !o.supply && o.type===7) ??
    es.find(o=>regionalAlly(e,o) && !o.supply);
  if(!target)return;
  target.supply={source:es.indexOf(e),hp:3};r.ready=t+6;
}
function shiftWarning(e){
  const r=e.region,dir=e.x<8?1:-1;
  r.shift={x:e.x+dir*3,y:bounded(e.y+(e.y<5?1.4:-1.4),1,8.4),at:t+1};
  if(dist(p,r.shift)<2)r.shift.y=p.y<5?7.5:2.5;
  r.hits=0;
}
function regionalDamage(e){
  const r=e.region;
  if(e.hp<=0){
    if(e.type===blastBee){r.blast=t+1;sound.effect('armed');}
    if(e.type===energyPrism)for(const shot of shots)delete shot.prismTurn;
    if(e.elite==='分裂')adds(e,2);
    if(r?.cast)stopRegionalCast(e);
    if(r)delete r.shift;
    for(const ally of es){
      if(ally.supply && es[ally.supply.source]===e)delete ally.supply;
      if(ally.power!==undefined && es[ally.power]===e)delete ally.power;
      if(ally.region?.link!==undefined && es[ally.region.link]===e)stopRegionalCast(ally);
    }
    delete e.supply;
  }else if(e.elite==='相位' && !r.shift){
    r.hits=(r.hits??0)+1;
  }
  const source=es.find(other=>other.type===absorber && other.hp>0 && other.spawn<=t);
  if(!source || source.region.cast || source.region.ready>t || dist(e,source)>3.5)return;
  const meter=source.region;
  if(t-(meter.last??t)>2)meter.hits=0;
  meter.last=t;
  if(++meter.hits===6)regionalCast(source,'过载');
}
function ventAbsorber(){
  for(const e of es)if(e.type===absorber && e.hp>0 && !e.region.cast && e.region.hits>0){
    const r=e.region,loss=Math.min(2,r.hits);
    r.hits-=loss;fx.push({x:e.x,y:e.y,msg:'泄能 −'+loss,end:t+.4});
  }
}
function regionalLaunch(){
  for(const e of es)if(e.type===echoGun && e.hp>0 && e.spawn<=t && !e.charge && e.region.ready<=t){
    e.region.ready=t+4;regionalCast(e,'回声炮');
  }
}
function stepRegionalHazards(){
  for(const e of es)if(e.region?.blast<=t){
    delete e.region.blast;areaBurst(e,blastBeeRadius,5,true);
  }
}
function fireRegional(e){
  const r=e.region,action=r.cast,partner=es[r.link];
  e.firedAt=t;
  if(m.core){m.core.fired++;m.core.first??=Number(t.toFixed(2));}
  switch(action){
    case '电弧':case '牵引':case '重构':case '轨道':resolveRelayCast(e,r,partner);break;
    case '维修':case '修复':{
      const target=action==='修复'?e:partner;
      if(target?.hp>0){
        const gain=Math.min(target.maxHp-target.hp,action==='修复'?4:3);
        target.hp=roundDamage(target.hp+gain);
        if(gain>0)fx.push({x:target.x,y:target.y,msg:'维修 +'+roundDamage(gain),end:t+.55});
      }
      break;
    }
    case '过载':
      for(let i=0;i<8;i++){e.angle=i*Math.PI/4;volley(e,1,0,3.2);}
      break;
    case '磁轨':case '回声炮':
      e.angle=Math.atan2(r.aim.y-e.y,r.aim.x-e.x);
      volley(e,1,0,action==='磁轨'?10:6);
      break;
    case '共振':
      if(partner?.hp>0 && segmentDistance(p,e,partner)<.62)hurt(e,'共振');
      break;
    case '执行':
      cueImpact(r.aim,'slam',{radius:1.45});
      if(dist(p,r.aim)<=1.45)hurtAt(e,'执行',r.aim,1.45);
      fx.push({...r.aim,msg:'执行',regionBlast:1.45,end:t+.32});
      break;
    case '突进':e.dash=t+.5;break;
    case '棱射':{
      const prism=es[r.bend];
      e.angle=Math.atan2(r.aim.y-e.y,r.aim.x-e.x);
      volley(e,5,.23,4.5);
      if(prism?.hp>0 && dist(e,prism)>.1){
        const shot=shots[shots.length-3];
        shot.angle=Math.atan2(prism.y-e.y,prism.x-e.x);
        shot.prismTurn={...regionalPoint(prism),angle:Math.atan2(r.aim.y-prism.y,r.aim.x-prism.x)};
      }
      break;
    }
  }
  stopRegionalCast(e);
}
function stepRegional(e,dt){
  if(e.guide && guideFormation(e,dt))return true;
  const r=e.region;
  if(!r)return false;
  if(e.elite==='回声')stepMirrorMachine(e,dt);
  if(r.shift && t>=r.shift.at){
    e.x=r.shift.x;e.y=r.shift.y;delete r.shift;r.ready=t+4.5;
  }
  if(r.cast){
    if(t>=e.until)fireRegional(e);
    return true;
  }
  if(e.elite==='修复' && !r.repaired && !e.charge && e.hp<=e.maxHp*.5 && !(e.dash>t)){
    r.repaired=true;regionalCast(e,'修复',e);return true;
  }
  if(e.elite==='相位' && !r.shift && r.hits>=3 && !e.charge && !(e.dash>t))shiftWarning(e);
  if(e.elite==='相位' && r.shift)return true;
  if((e.elite==='供能' || e.type===shieldUnit) && t>=r.ready &&
     !es.some(o=>o.supply && es[o.supply.source]===e)){
    r.ready=t+.5;supplyShield(e);
  }
  if(e.type>=feeder){stepRelay(e,dt);return true;}
  if(e.type===guideBee){
    if(!guideFormation(e,dt)){
      move(e,p,1.5*dt);if(dist(e,p)<.62)hurt(e);
    }
  }else if(e.type===phaseUnit){
    if(!r.shift && t>=r.ready)shiftWarning(e);
    if(!r.shift)move(e,p,dt);
    if(dist(e,p)<.62)hurt(e);
  }else if(e.type===absorber){
    if(t-r.last>2)r.hits=0;
  }else if(e.type===sentinel && e.dash>t){
    e.x=bounded(e.x+9*dt*Math.cos(e.angle),.8,15.2);
    e.y=bounded(e.y+9*dt*Math.sin(e.angle),.8,9.2);
    if(dist(e,p)<.82)hurt(e,'冲刺');
  }else if(t>=r.ready){
    switch(e.type){
      case medicDrone:{
        if(r.repairs>=2)break;
        if(bossRulesVersion>=27 && sector===1 && es.some(o=>o.supply || o.region?.cast==='维修')){
          r.ready=t+.5;break;
        }
        const i=es.findIndex(other=>regionalAlly(e,other) && other.hp<other.maxHp);
        r.ready=t+.4;
        if(i>=0){r.repairs=(r.repairs??0)+1;r.ready=t+6;r.link=i;regionalCast(e,'维修',es[i]);}
        break;
      }
      case railGun:r.ready=t+4.8;regionalCast(e,'磁轨');break;
      case pulseNode:{
        const i=es.findIndex(other=>regionalAlly(e,other));
        r.ready=t+.5;
        if(i>=0){r.link=i;r.ready=t+4.5;regionalCast(e,'共振',es[i]);}
        break;
      }
      case sentinel:{
        const action=e.turn++%2?'棱射':'突进';
        if(action==='棱射'){
          const i=es.findIndex(o=>o.type===energyPrism && o.hp>0);
          if(i>=0)r.bend=i;
        }
        r.ready=t+3.9;regionalCast(e,action);break;
      }
      case executor:r.ready=t+5.5;regionalCast(e,'执行');break;
    }
  }
  return !!regionalUnit(e.type);
}

// A regional save must still describe the formation selected by the saved map.
// Count only fixed opening slots. Supports and summons have no specialist IDs.
function validRegionalBattle(data,node){
  const {enemies,shots,wave}=data.battle,now=data.time;
  const enabled=data.bossRulesVersion>=24;
  const deck=enabled && regionalGroupAt(data.sector,node?.formation);
  const long=data.bossRulesVersion>=25;
  const groups=long?Array.from({length:wave},(_,i)=>sortieGroup(data.seed,data.sector,node,data.room,data.encounter.formation,i+1)):
    deck?.waves??(data.room===sentinelRoom?sentinelWave:[]);
  const expected=groups.slice(0,wave).flatMap(row=>row.opening.map(slot=>slot[0]));
  const number=x=>Number.isFinite(x) && x>=0;
  const place=x=>number(x?.x) && x.x<=16 && number(x.y) && x.y<=10;
  const unit=i=>Number.isInteger(i) && enemies[i];
  const bounds=(x,max)=>Number.isInteger(x) && x>=0 && x<=max;
  const supported=id=>!!regionalUnit(id) || [jammerType,tetherType,reflectorType,mirrorMachineType,catcherType].includes(id);
  if(long || deck || data.room===sentinelRoom){
    const ids=a=>a.filter(id=>long?!!regionalUnit(id):supported(id)).sort((a,b)=>a-b).join(',');
    if(ids(expected)!==ids(enemies.filter(e=>!long || (!e.escort && e.type!==capacitor)).map(e=>e.type)))return false;
  }else if(enemies.some(e=>regionalUnit(e.type)))return false;
  for(const shot of shots)if(shot.prismTurn!==undefined &&
    (data.room!==sentinelRoom || shot.sourceType!==sentinel || !place(shot.prismTurn) || !Number.isFinite(shot.prismTurn.angle)))return false;
  for(const e of enemies){
    const r=e.region,affix=regionalAffixTips[e.elite];
    if(affix && (!enabled || node?.affix!==e.elite || node.overload))return false;
    if((regionalUnit(e.type) || affix)?!r:r!==undefined)return false;
    if(e.guide!==undefined && (!enabled || e.type!==0 || !e.guide || unit(e.guide.leader)?.type!==guideBee ||
      !bounds(e.guide.rank,3) || !e.guide.rank))return false;
    if(e.supply!==undefined){
      const source=unit(e.supply?.source);
      if(!enabled || !source || source===e || source.hp<=0 || (source.type!==shieldUnit && source.elite!=='供能') ||
        !number(e.supply.hp) || e.supply.hp<=0 || e.supply.hp>3)return false;
    }
    if(e.echoNext!==undefined && (e.elite!=='回声' || !number(e.echoNext) || e.echoNext>now+4))return false;
    if(!r)continue;
    if(!number(r.ready) || r.ready>now+7 || (r.hits!==undefined && !bounds(r.hits,e.type===absorber?6:1e6)) ||
       (e.type===absorber && !bounds(r.hits,6)) || (r.last!==undefined && (!number(r.last) || r.last>now)) ||
       (r.repairs!==undefined && (e.type!==medicDrone || !bounds(r.repairs,2))) ||
       (r.repaired!==undefined && (e.elite!=='修复' || r.repaired!==true)))return false;
    if(e.type===guideBee && (!place(r.origin) || !(r.anchor===-1 || unit(r.anchor)?.type===2)))return false;
    if(r.shift!==undefined && (!(e.type===phaseUnit || e.type===warper || e.elite==='相位') || !place(r.shift) ||
      !number(r.shift.at) || r.shift.at<now || r.shift.at>now+(e.type===warper?1.10001:1.00001)))return false;
    if(r.blast!==undefined && (e.type!==blastBee || e.hp>0 || !number(r.blast) || r.blast<now || r.blast>now+1.00001))return false;
    if(r.cast!==undefined){
      const valid={维修:medicDrone,磁轨:railGun,过载:absorber,回声炮:echoGun,共振:pulseNode,突进:sentinel,棱射:sentinel,执行:executor};
      const relayCast=long && ({轨道:[dispatcher,tramGun,capacitor],牵引:[anchorUnit,dispatcher,capacitor],重构:[rebuilder],电弧:[arcGuard,dispatcher]})[r.cast]?.includes(e.type);
      if(!(r.cast==='修复'?e.elite==='修复':relayCast || valid[r.cast]===e.type) || !e.charge || e.hp<=0 ||
        e.interruptible!==(r.cast!=='突进') || e.action!==r.cast || !place(r.aim) || !number(e.until) ||
        e.until>now+regionalCastTimes[r.cast]+1e-6 || e.until<now-1e-6)return false;
      if((r.cast==='维修' || r.cast==='共振' || r.cast==='电弧')?!(unit(r.link)?.hp>0 && enemies[r.link]!==e):r.link!==undefined)return false;
      if(r.bend!==undefined && (r.cast!=='棱射' || unit(r.bend)?.type!==energyPrism))return false;
    }else if(r.link!==undefined || r.aim!==undefined || r.bend!==undefined || (e.charge && regionalUnit(e.type)))return false;
  }
  return true;
}

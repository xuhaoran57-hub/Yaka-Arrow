// All timings are simulation seconds. Room tactics never consume voyage RNG.
function hasAffix(enemy,id){return enemy.elite===id || enemy.extraAffix===id;}
function innerBattle(rules,area,spec){
  return rules>=21 && area===2 && spec?.layer>1 && !spec.threat &&
    (spec.type==='elite' || spec.type==='battle');
}
const batteryWindup=1.2;
// Keep the staggered side gun in the beacon column. Only use opening slots.
function openingBattery(room,spec,rules){
  if(!(rules>=23) || room!==templateRoomStart+2 || spec.type!=='battle' || spec.formation===undefined || spec.formation===0 ||
    spec.layer<=1 || spec.threat)return null;
  const slots=roomWaves(room,spec.formation)[0].opening;
  if(spec.formation>=12 && !slots.some(([type])=>type===catcherType))return null;
  return slots.some(([type])=>type===2)?2:slots.some(([type])=>type===5)?5:null;
}
function innerPlan(room,spec,rules=bossRulesVersion){
  if(room===hatcheryRoom)return '火力协同';
  if(room===beaconRoom)return '蓄能护卫';
  if(room===lockdownRoom)return '追猎';
  if(openingBattery(room,spec,rules))return '双发齐射';
  if(spec.type!=='elite' || spec.formation===undefined)return '常规';
  const group=roomWaves(room,spec.formation)[0].opening;
  if(group.filter(([type])=>type===2).length>=2)return '火力协同';
  return group.some(([type])=>type===3)?'追猎':'蓄能护卫';
}
const innerAdvice={
  火力协同:'双炮连线时首轮交叉射击。击破或截频打断任一炮台，可解除交叉火力。',
  蓄能护卫:'连线为目标强化一次扇射。击破供能者或打断蓄力可解除强化。',
  追猎:'突袭机会锁定蓄力开始时的位置。看到准星后横移，离开冲刺线。'
};
function innerHint(room,plan){
  if(plan==='双发齐射')return '开场金线供能，'+batteryWindup+' 秒后沿两条预警线射击。击破供能者或截频打断蓄能即可取消。';
  const opening=room===lockdownRoom?'精英入场即瞄准，横移或截频打断。':
    room===hatcheryRoom?'蜂巢破裂后，侦察蜂从侧翼包抄。':
    room===beaconRoom?'先拆断链信标，解除炮台强化。':'';
  return opening+(innerAdvice[plan]??'');
}
function innerCue(room,plan){
  if(plan==='双发齐射')return '击破金线供能者，或截频打断双发。';
  if(room===lockdownRoom)return silenceLevel>=8?'开场三发扇射，横移或截频打断。':'开场点射，横移或截频打断。';
  if(room===beaconRoom)return '先拆信标，解除炮台强化。';
  return ({火力协同:'拆掉或打断一座炮台，解除交叉火力。',追猎:'准星锁定后，横移离开冲刺线。',蓄能护卫:'击破供能者或截频，解除扇射。'})[plan];
}
function innerHealth(type,base){
  if(!m.core)return base;
  const gain=type===1 || type===4?1.1:type===2 || type===3?1.15:1;
  return Math.round(base*gain);
}
function prepareInnerBattle(){
  if(!innerBattle(bossRulesVersion,sector,encounter))return;
  const node=currentNode();
  m.core={plan:innerPlan(n,encounter),affix:encounter.affix,extra:node?.overload??null,
    casts:0,fired:0,cuts:0,sideFired:0,first:null,links:0,broken:0,specials:0};
  if(m.core.plan==='双发齐射' && measureBattleDetails())m.core.salvo={hits:0,damage:0,fatal:false};
}
function overloadHint(primary,extra,rules=bossRulesVersion){
  if(rules<22 || !extra)return '';
  const pair=[primary,extra];
  if(pair.includes('静默'))return '精英入场 1.5 秒后两翼召蜂，随后每 8 秒一次。断链圈每 5 秒暂停 1.4 秒。';
  if(pair.includes('加固'))return '首击破甲，3 格内的其他敌人立刻获得 2 点盾。先清护卫可阻止传盾。';
  if(!pair.includes('迅捷'))return '';
  return pair.includes('召集')?'开场连线协射。截频打断精英或击破支援者可取消支援弹。':
    '开场至多两名护卫加速 3 秒。没有追兵时，炮台提前半秒瞄准。击破精英可解除加速。';
}
function flankCaller(e){
  return bossRulesVersion>=22 && e.elite==='静默' && e.extraAffix==='召集';
}
function armorTransfer(e){
  return bossRulesVersion>=22 && hasAffix(e,'加固') && hasAffix(e,'共鸣');
}
function grantLegacyShield(enemy){
  for(const ally of live())if(ally!==enemy && !ally.prism && dist(enemy,ally)<=3){
    ally.resonanceShield=roundDamage((ally.resonanceShield??0)+2);
    if(m.tactics)m.tactics.shields++;
    fx.push({kind:'legacyShield',fromX:enemy.x,fromY:enemy.y,x:ally.x,y:ally.y,msg:'护盾 +2',end:t+.65});
  }
}
function escortRush(e){
  return e.rushUntil>t && es.some(other=>other.elite && other.hp>0);
}
// One extra projectile from a visible partner. Both endpoints use the stable
// actor indices already used for arrow targets. The aim locks with the leader.
function prepareOverload(leader,arrivals){
  if(!leader?.extraAffix || !m.tactics || !hasAffix(leader,'迅捷'))return;
  const allies=arrivals.filter(e=>e!==leader && !e.prism);
  if(hasAffix(leader,'共鸣')){
    const runners=allies.filter(e=>[0,1,4].includes(e.type)).slice(0,2);
    if(!runners.length)runners.push(...allies.filter(e=>e.type===2).slice(0,2));
    for(const e of runners)e.rushUntil=e.spawn+3;
    m.tactics.escorts+=runners.length;
  }else if(hasAffix(leader,'召集') && allies.length){
    if(!leader.charge)startInnerCast(leader,'协射',1.5);
    const ally=allies.reduce((best,e)=>dist(e,leader)>dist(best,leader)?e:best);
    m.coverFire={lead:es.indexOf(leader),gun:es.indexOf(ally),angle:Math.atan2(p.y-ally.y,p.x-ally.x)};
  }
}
function supportStep(e,fire=false){
  const row=m.coverFire;
  if(!row || es[row.lead]!==e)return;
  const gun=es[row.gun];
  if(!e.charge || gun.hp<=0){delete m.coverFire;return;}
  if(t<e.until-.35)row.angle=Math.atan2(p.y-gun.y,p.x-gun.x);
  if(fire){
    volley({x:gun.x,y:gun.y,type:gun.type,angle:row.angle},1,0,5);
    m.tactics.support++;
    delete m.coverFire;
  }
}
function validInnerBattle(data,node){
  const {metrics,enemies}=data.battle,stats=metrics.core,link=metrics.coreLink;
  const cover=metrics.coverFire;
  const duo=(a,b)=>data.bossRulesVersion>=22 && node.overload && [node.affix,node.overload].includes(a) && [node.affix,node.overload].includes(b);
  if(cover!==undefined){
    const leader=enemies[cover?.lead],gun=enemies[cover?.gun];
    if(!duo('迅捷','召集') || !Number.isInteger(cover?.lead) || !Number.isInteger(cover?.gun) ||
      !leader?.elite || !leader.charge || !(leader.hp>0) || !(gun?.hp>0) || gun===leader ||
      !Number.isFinite(cover.angle) || Math.abs(cover.angle)>Math.PI)return false;
  }
  const rush=enemies.filter(e=>e.rushUntil!==undefined);
  if(rush.length && (!duo('迅捷','共鸣') || rush.length>2 || rush.some(e=>e.elite ||
    ![0,1,2,4].includes(e.type) || e.rushUntil!==e.spawn+3)))return false;
  if(!innerBattle(data.bossRulesVersion,data.sector,data.encounter)){
    return stats===undefined && link===undefined &&
      enemies.every(e=>e.extraAffix===undefined && e.sideWing===undefined && e.huntPoint===undefined);
  }
  const battery=openingBattery(data.room,data.encounter,data.bossRulesVersion);
  if(!validCoreCounts(stats,data.time,metrics.hurt) || stats.plan!==innerPlan(data.room,data.encounter,data.bossRulesVersion) ||
    stats.affix!==data.encounter.affix || stats.extra!==(node.overload??null))return false;
  if(battery){
    const marked=data.battle.shots.filter(s=>s.salvo);
    if(marked.length && (!stats.salvo || !stats.specials || marked.length+stats.salvo.hits>2 ||
      marked.some(s=>s.sourceType!==battery)))return false;
  }
  if(link!==undefined){
    if(!Array.isArray(link) || link.length!==2 || link[0]===link[1] || stats.links<=stats.broken ||
      !link.every(i=>Number.isInteger(i) && enemies[i]?.hp>0 && !enemies[i].relayPost))return false;
    if(stats.plan==='火力协同'){
      if(link.some(i=>enemies[i].type!==2))return false;
    }else if(battery){
      const caster=enemies[link[0]];
      if(data.battle.wave!==1 || caster.type!==battery || caster.action!=='蓄能' || !caster.charge ||
        caster.windup!==batteryWindup || !caster.interruptible || caster.spawn!==enemies[link[1]].spawn)return false;
    }else if(stats.plan!=='蓄能护卫' || (data.room===beaconRoom?
      enemies[link[0]].type!==2 || enemies[link[1]].type!==beaconType:!enemies[link[0]].elite))return false;
  }
  if(node.overload && enemies.filter(e=>e.elite).length!==1)return false;
  return enemies.every(e=>{
    if(e.extraAffix!==(e.elite?node.overload:undefined) || (e.elite && e.elite!==node.affix))return false;
    if(e.sideWing!==undefined && e.sideWing!==true)return false;
    if(e.huntPoint!==undefined && (stats.plan!=='追猎' || !e.charge || e.type!==3 ||
      e.action!=='冲刺' || !Number.isFinite(e.huntPoint?.x) || !Number.isFinite(e.huntPoint?.y) ||
      e.huntPoint.x<0 || e.huntPoint.x>16 || e.huntPoint.y<0 || e.huntPoint.y>10))return false;
    if(e.charge && e.action==='蓄能' && ((!battery && stats.plan!=='蓄能护卫') || !link || enemies[link[0]]!==e))return false;
    if(e.windup!==undefined && (!e.charge || !Number.isFinite(e.until) || Math.abs(e.until-e.spawn-e.windup)>1e-8 ||
      !(e.windup===1.2 && e.type===2 && e.elite && data.room===lockdownRoom || e.windup===(battery?batteryWindup:2) && e.action==='蓄能' ||
        e.windup===1.5 && e.action==='协射' && e.elite && duo('迅捷','召集'))))return false;
    return true;
  });
}
// Use stable enemy indices, like arrow targets, so restoring a charge never restarts it.
function prepareInnerWave(arrivals){
  const stats=m.core;
  if(!stats)return;
  delete m.coreLink;delete m.coverFire;
  if(wave>1 && (n!==beaconRoom || wave>2))return;
  const leader=arrivals.find(e=>e.elite);
  if(n===lockdownRoom && leader?.type===2){
    // Bring forward just the opening shot. Keep the next cast on the old cadence.
    leader.next+=3.8*(stationMarket()?.85:1)/(hasAffix(leader,'迅捷')?1.4:1);
    startInnerCast(leader,'点射',1.2);leader.turn=1;
  }
  const guns=arrivals.filter(e=>e.type===2);
  const battery=openingBattery(n,encounter,bossRulesVersion);
  let pair;
  if(stats.plan==='火力协同' && guns.length>=2)pair=guns.slice(0,2);
  if(battery || stats.plan==='蓄能护卫'){
    const caster=battery?arrivals.find(e=>e.type===battery):n===beaconRoom?guns[0]:leader;
    const ally=arrivals.find(e=>e!==caster && e.type===beaconType) ||
      arrivals.find(e=>e!==caster && (e.type===1 || e.type===4)) || arrivals.find(e=>e!==caster);
    if(caster && ally)pair=[caster,ally];
  }
  if(!pair){prepareOverload(leader,arrivals);return;}
  m.coreLink=pair.map(e=>es.indexOf(e));
  stats.links++;
  // A linked opening can be interrupted from either end.
  if(battery){
    // Replace the gun's first shot. A gravity unit keeps its ordinary field timing.
    if(battery===2){pair[0].next+=3.8;pair[0].turn=1;}
    startInnerCast(pair[0],'蓄能',batteryWindup);
  }else if(pair[0].type!==2)startInnerCast(pair[0],'蓄能',2);
  prepareOverload(leader,arrivals);
}
function startInnerCast(e,action,duration){
  Object.assign(e,{charge:true,interruptible:true,action,angle:Math.atan2(p.y-e.y,p.x-e.x),
    until:e.spawn+duration,windup:duration});
  m.core.casts++;
}
function inCoreLink(e){
  return m.coreLink && (es[m.coreLink[0]]===e || es[m.coreLink[1]]===e);
}
function breakCoreLink(e){
  if(m.coverFire && (es[m.coverFire.lead]===e || es[m.coverFire.gun]===e))delete m.coverFire;
  if(!inCoreLink(e))return;
  const caster=es[m.coreLink[0]];
  if(caster.action==='蓄能'){caster.charge=false;delete caster.windup;delete m.coverFire;}
  delete m.coreLink;
  m.core.broken++;
  fx.push({x:e.x,y:e.y,msg:'连线解除',end:t+.55});
}
function innerCut(e){
  if(!m.core)return;
  m.core.cuts++;delete e.windup;
  breakCoreLink(e);
}
function innerWindup(e){
  if(!m.core)return;
  m.core.casts++;
  if(m.core.plan==='追猎' && e.action==='冲刺'){
    e.huntPoint={x:p.x,y:p.y};
  }
}
function innerShotOffsets(e){
  if(m.core && e.action==='协射')return [0];
  if(!m.core || (e.action!=='点射' && e.action!=='蓄能'))return null;
  if(n===lockdownRoom && e.elite && e.turn===1 && silenceLevel>=8)return [-.38,0,.38];
  if(!inCoreLink(e))return null;
  if(m.core.plan==='双发齐射')return es[m.coreLink[0]]===e?[-.26,.26]:null;
  if(m.core.plan==='火力协同' && e.turn===1){
    const other=es[m.coreLink[es[m.coreLink[0]]===e?1:0]];
    return [0,e.x<other.x?-.34:.34];
  }
  return es[m.coreLink[0]]===e?[-.38,0,.38]:null;
}
function innerAttack(e){
  if(!m.core)return false;
  supportStep(e,true);
  const stats=m.core,offsets=innerShotOffsets(e);
  stats.fired++;stats.first??=Number(t.toFixed(2));
  if(e.sideWing)stats.sideFired++;
  delete e.windup;
  if(e.huntPoint){stats.specials++;delete e.huntPoint;}
  if(!offsets)return false;
  const center=e.angle;
  for(const offset of offsets){
    e.angle=center+offset;volley(e,1,0,5);
    if(stats.salvo)shots.at(-1).salvo=true;
  }
  e.angle=center;e.charge=false;
  stats.specials++;
  if(m.coreLink && (stats.plan!=='火力协同' || m.coreLink.every(i=>es[i].firedAt!==undefined)))delete m.coreLink;
  return true;
}
// Shared by the hatch preview and real spawns. Keep a reaction window even on a one-shot kill.
function hatchPositions(hive){
  const flank=m.core && n===hatcheryRoom;
  const offsets=flank?[[-2.15,.65],[2.15,.65],[0,-1.35]]:hiveOffsets;
  return offsets.map(([dx,dy])=>({x:bounded(hive.x+dx,.5,15.5),y:bounded(hive.y+dy,.5,9.5),delay:flank?.55:0}));
}
function drawInnerSignals(){
  if(!m.core)return;
  if(m.coverFire){
    const {lead,gun,angle}=m.coverFire,ally=es[gun],leader=es[lead];
    ctx.save();ctx.setLineDash([.13,.12]);
    line(ally.x,ally.y,leader.x,leader.y,'#ffafe5',.044);
    line(ally.x,ally.y,ally.x+Math.cos(angle)*20,ally.y+Math.sin(angle)*20,'#ff8574',.055);
    ctx.restore();
  }
  if(m.coreLink){
    const [first,other]=m.coreLink.map(i=>es[i]);
    if(first.hp>0 && other.hp>0 && first.spawn<=t && other.spawn<=t){
      const dual=m.core.plan==='火力协同',ink=dual?'#ffae8a':'#ffdd85';
      ctx.save();
      ctx.setLineDash([.18,.09]);line(other.x,other.y,first.x,first.y,ink,.046);ctx.setLineDash([]);
      const u=animateSignals()?(t*1.25)%1:.5;
      for(const f of dual?[u,1-u]:[u]){
        mirrorGem(other.x+(first.x-other.x)*f,other.y+(first.y-other.y)*f,.11,ink);
      }
      ctx.restore();
    }
  }
  for(const e of es)if(e.hp>0 && e.charge && e.huntPoint){
    const {x,y}=e.huntPoint;
    dial(x,y,.38,'#ff8d79');
    for(const d of [-1,1]){
      pixelLine(x+d*.24,y,x+d*.52,y,'#ffae88',2);
      pixelLine(x,y+d*.24,x,y+d*.52,'#ffae88',2);
    }
  }
}
function innerReadouts(){
  if(!m.core)return;
  if(m.coverFire)signalLabel(es[m.coverFire.gun],'协射 · 打断精英','#ffafe5',.92,true);
  for(const e of es)if(e.hp>0 && escortRush(e) && e.spawn<=t)signalLabel(e,e.type===2?'提前瞄准':'加速护卫','#74f3dd',.82);
  if(m.coreLink){
    const [first,other]=m.coreLink.map(i=>es[i]);
    if(first.spawn>t || other.spawn>t)return;
    const dual=m.core.plan==='火力协同';
    signalLabel(other,dual?'交叉火力':'供能中',dual?'#ffae8a':'#ffe495',1,true);
  }
  for(const e of es)if(e.hp>0 && e.charge && e.huntPoint)
    signalLabel(e.huntPoint,'追猎 · 横移','#ffba94',.84,true);
}

// Combat readouts use simulation time. Cosmetic feedback never enters the save, RNG or damage pipeline.
const signalInks={蜂拥:'#61ffce',分裂:'#ff9172',修复:'#75f4a2',供能:'#71c7ff',相位:'#cf9aff',回声:'#ff90ea',加固:'#ffd278',迅捷:'#74f3dd',召集:'#ffaad8',共鸣:'#91dfff',静默:'#dab3ff'};
const fieldWords={incoming:'即将断链',active:'断链中',open:'暂停',warning:'即将断链'};
function eliteTouchHint(affix){
  if(affix==='静默')return bossRulesVersion>=20?'实线停跳，虚线合拢前可续跳。':'断链圈内停跳，松手收箭。';
  return ({
    加固:'先破一次装甲，再打重击。',
    迅捷:'迅捷精英行动更快，提前横移。',
    召集:'倒数结束前击破精英，阻止增援。',
    共鸣:'先清周围敌人，避免遗盾传给它们。'
  })[affix]??'';
}
function battleObjective(){
  const challenge=encounter.type==='challenge';
  if(challenge && encounter.rule==='无伤')return m.hurt?'无伤挑战失败':'无伤保持中';
  if(challenge || encounter.threat==='限时'){
    const left=fightLimit(challenge)-t;
    if(challenge?left<0:left< -1e-8)return challenge?'挑战超时':'升档超时';
    return (challenge?'限时挑战 ':'限时升档 ')+Math.max(0,Math.ceil(left))+' 秒';
  }
  if(encounter.threat==='精英随行')return es.some(e=>e.elite && e.hp>0)?'随行 · 加固铁卫':'随行已清';
  if(encounter.threat==='静默场'){
    const state=chainFieldState(centralSilence());
    if(state!=='active')return state==='open'?'中央场暂停':'即将断链';
  }
  return threatLabel(encounter.threat);
}
function armorState(){
  if(!boss || boss.hp<=0 || doorway || !boss.boss)return '';
  if(boss.shieldUntil>t)return '阶段切换';
  if(boss.breach>t)return '破绽';
  if(!bossRoster || bossRulesVersion<3 || !hullArmor[boss.type] || (isFinalCore(boss) && boss.phase===3))return '';
  if(boss.fireLock?.at!==undefined)return '装甲加固';
  if(a.hullPierced && !arrowsHome())return '已穿甲';
  return t>hullWearStart(boss)?'装甲松动':'装甲';
}
function updateHullMeter(){
  const meter=instruments['target-meter'],state=armorState();
  let strip=document.getElementById('hull-status');
  if(!state){
    if(strip){strip.remove();meter.removeAttribute('title');meter.removeAttribute('aria-description');}
    return;
  }
  if(!strip){
    strip=document.createElement('span');strip.id='hull-status';strip.setAttribute('aria-hidden','true');
    meter.append(strip);
  }
  const locked=state==='阶段切换',open=state==='破绽' || state==='已穿甲';
  const ratio=locked || open?1:arrowsHome() || boss.fireLock?.at!==undefined?0:
    clampUnit((a.hullStress??0)/(hullArmor[boss.type]?.strength??1));
  const hint=state+(locked?' · 暂时无敌':open?' · 趁机追击':' · 本发装甲压力 '+Math.round(ratio*100)+'%');
  if(meter.title===hint)return;
  meter.title=hint;meter.setAttribute('aria-description',hint);
  strip.style.setProperty('--armor',Math.round(ratio*100)+'%');
  strip.style.setProperty('--armor-ink',locked?'#bddbff':open?'#7affb6':'#ffdb82');
}
function chainDescription(source){
  const state=chainFieldState(source);
  if(state==='incoming')return '入场后开启断链';
  if(!(bossRulesVersion>=20) || (source.elite!=='静默' && silenceLevel>=16))return '持续生效';
  const offset=(t-(source.spawn??0)+1e-9)%chainCycle();
  return fieldWords[state]+' · '+(state==='active'?chainOn-offset:chainCycle()-offset).toFixed(1)+
    (state==='active'?' 秒后暂停':' 秒后开启');
}
function enemyReadout(e){
  const details=[];
  if(m.tactics && e.boss && e.type===trainBoss)details.push('截停机车 '+m.tactics.engines+' 次 · 第 4 次起追加 5');
  if(m.tactics && e.boss && e.type===conductorBoss)details.push('有效回送 '+m.tactics.answers+' 次 · 第 5 次起扣 10');
  if(e.spawn>t)details.push('即将入场');
  if(e.elite==='静默')details.push(chainDescription(e));
  if(hasAffix(e,'加固'))details.push(e.ward?'装甲 ×1':'装甲已碎');
  if(hasAffix(e,'召集'))details.push(canSummon(e)?'召集 '+Math.max(0,e.summonAt-t).toFixed(1)+' 秒':'召集已结束');
  if(e.charge)details.push((innerShotOffsets(e)?.length===3?'强化扇射':e.action)+(showInterruptCue(e)?' · 可断':''));
  if(e.supply)details.push('供能护盾 '+e.supply.hp);
  if(e.region?.cast)details.push('剩余 '+Math.max(0,e.until-t).toFixed(1)+' 秒');
  if(e.region?.shift)details.push('转移倒计时 '+Math.max(0,e.region.shift.at-t).toFixed(1)+' 秒');
  if(e.type===absorber)details.push(t<e.region.ready?'冷却中':'过载 '+e.region.hits+'/6');
  if(e.type===medicDrone)details.push('已尝试维修 '+(e.region.repairs??0)+'/2');
  if(e.resonanceShield>0)details.push('盾 '+e.resonanceShield);
  if(e.immune>t)details.push('免疫打断 '+(e.immune-t).toFixed(1)+' 秒');
  if(e.tunedUntil>t)details.push('易伤 '+(e.tunedUntil-t).toFixed(1)+' 秒');
  if(e.knot>t)details.push('标记 ×'+(e.relaySeal?.layers??1)+' · '+(e.knot-t).toFixed(1)+' 秒');
  if(e.boss && armorState())details.push(armorState()+(e.breach>t?' '+(e.breach-t).toFixed(1)+' 秒':''));
  if(e.boss && e.fireLock)details.push(e.fireLock.at===undefined?'锁定 '+e.fireLock.shots+'/3':'定点反击 · 立即横移');
  return details.join('　');
}
function enemyCounter(e){
  if(e.boss){
    const field=isFinalCore(e) && e.phase===2?'核心周围 3 格持续断链。':
      isFinalCore(e) && e.phase===3?'全场断链，借充能柱续跳至核心。':'';
    const armor=armorState()?'血条下方显示本发破甲进度。绿色时抓紧追击。':'';
    return field+(bossHint(n,e.phase) || roomTactics())+armor;
  }
  if(e.type===beaconType)return '持续断链，半径 3 格。击破信标后，其他实线圈外可以立即续跳。';
  if(e.type===catcherType)return '最多扣箭 1.5 秒，松手可提前拽回。';
  if(e.type===reflectorType)return e.shieldDown?'盾已卸下，可以直击。':
    has(18)?'等箭越过盾面，松手用长线卸盾。':'去程会被弹开，等箭越过盾面后收箭穿伤。';
  if(e.type===4)return '青色盾面减 1 点伤害。绕到橙色背弧，或用回程穿过背部。';
  if(e.type===hiveType)return '击破后分裂为三只侦察蜂，提前拉开距离。';
  return regionalUnit(e.type)?.[2]??enemyNotes[e.type]??'';
}
function showBattleGuide(){
  const host=instruments.panel;
  panel('战场情报　·　'+activeRoomTitle(),[
    ['返回暂停菜单',()=>{showPause();host.querySelector('[aria-controls="battle-guide"]')?.focus();}],
    ['继续游戏',()=>{activateScene();draw();}]
  ]);
  host.classList.add('loadout');host.setAttribute('aria-label','战场情报');
  const body=reportNode('section','loadout-body');body.id='battle-guide';
  function card(title,info,action,ink){
    const row=document.createElement('article');
    if(ink)row.style.setProperty('--signal',ink);
    row.append(reportNode('h3','',title));
    if(info)row.append(reportNode('small','',info));
    if(action)row.append(reportNode('p','',action));
    body.append(row);
  }
  if(m.sortie){
    const id=rewardHistory.refit;
    if(bossRulesVersion>=27 && id){
      const awake=awakened(id),last=m.finals?.[id];
      const remaining=last?Math.ceil(last.at+awakeningTasks[id].cooldown-t):0;
      const status=awake?(remaining>0?' · 终极冷却 '+remaining+' 秒':' · 终极就绪'):'';
      card(refitStyle(id),growthLabel(id)+status,awake?refitPath(id).awake:taskText(id));
    }
    const shield=plateEnabled();
    card(m.sortie.mission,'第 '+wave+' 波'+(shield?' · 护盾抵挡 '+m.sortie.blocks+' 次':''),missionTip(m.sortie.mission,sector));
    if(bossRulesVersion===25){
      card('回充护盾','剩余 '+m.sortie.plate+' 层','每舱两层。耗尽后有效命中 '+plateHits(sector)+' 次或进入下一波恢复一层，命中间隔至少 '+plateInterval()+' 秒。护盾抵挡不算受击。定点反击穿透护盾。'+(sector===2?'内核每波补至两层，击破蜂巢或信标也可补盾。':''));
    }else if(shield){
      const module=moduleCatalog[moduleEffects.shield];
      card(module.name,m.sortie.plate?'剩余 1 层':'充能 '+m.sortie.charge+'/'+shieldCharges,
        module.description+'本战充能间隔至少 '+plateInterval()+' 秒。换波和转阶段保留进度。');
    }
    const pressure=m.sortie.pressure?.[wave-1];
    if(pressure)card('内核近身预警','本波接触扣血 '+pressure.damage+(shield?' · 波内回盾 '+pressure.restored+' 层':''),
      '红圈标出碰撞范围。无盾时按近处追兵的位置提示绕行方向，留意弹幕，收箭穿过追兵。'+
      (n===galleryRoom?'从镜墙的上端或下端绕到炮台一侧。':''));
    if(sector===relaySector)card('移动轨道','','沿亮轨的箭头方向漂移，横穿轨道可提前离开锁线。');
  }
  const foes=es.filter(e=>e.hp>0 && !e.part && !e.prism && !e.pillar && !e.relayPost);
  const ordinary=new Map();
  for(const e of foes){
    if(e.elite || e.boss)continue;
    if(!ordinary.has(e.type))ordinary.set(e.type,[]);
    ordinary.get(e.type).push(e);
  }
  for(const e of foes.filter(e=>e.elite || e.boss)){
    const name=e.boss?bossTitle(n):affixTitle(e.elite,e.extraAffix)+' · '+labels[e.type];
    const tip=e.elite==='召集' && !roomVersion?'入场 4 秒后首次召集，随后每 8 秒召集两只蜂，最多 3 次。':eliteAdvice(e.elite,bossRulesVersion);
    const extra=overloadHint(e.elite,e.extraAffix);
    const advice=extra && (armorTransfer(e) || flankCaller(e))?extra:extra+tip+eliteAdvice(e.extraAffix,bossRulesVersion);
    card(name+'　'+Math.ceil(e.hp)+'/'+e.maxHp,enemyReadout(e),advice+enemyCounter(e),signalInks[e.elite]);
  }
  if(m.core && m.core.plan!=='常规'){
    const info=m.coreLink?m.coreLink.map(i=>labels[es[i].type]).join(' ↔ '):m.core.broken?'连线已解除':'';
    card(m.core.plan,info,innerHint(n,m.core.plan),'#ffcb87');
  }
  const field=centralSilence();
  if(field)card('中央断链场',chainDescription(field),'圈内不能续跳，可直接发射或收箭。其他实线圈仍会断链。',signalInks.静默);
  if(m.tactics && sector>=2 && has(3) && has(6))card('标频＋截频','已触发 '+m.tactics.seals+' 次',sealCutTip);
  if(encounter.threat || encounter.type==='challenge'){
    card(battleObjective(),'',encounter.threat?threatAdvice(encounter.threat):
      encounter.rule==='无伤'?'无伤过关才能获得挑战奖励。':fightLimit()+' 秒内过关才能获得挑战奖励。');
  }
  if(n===sentinelRoom)card('终局守卫','胜利获得 15 残响，最多回复 '+sentinelRecovery()+' 体力','清理守卫、执行者和棱镜，随后前往最终首领。');
  else if(encounter.type==='elite')card(m.core?.extra?'超载精英舱':'精英舱',m.core?.extra?'清场额外获得 '+overloadEchoes+' 残响':'',
    stationMarket()?'蓄力攻击间隔缩短 15%。精英被击破后仍要清理护卫。':'清理精英和护卫。');
  for(const [type,group] of [...ordinary].sort(([a],[b])=>b-a)){
    const status=[...new Set(group.map(enemyReadout).filter(Boolean))].join(' / ');
    card(labels[type]+(group.length>1?' ×'+group.length:''),status,enemyCounter(group[0]));
  }
  if(waveReserve.length)card('待援 ×'+waveReserve.length,'','留意出场投影，提前离开落点。');
  if(encounter.terrain!==undefined){
    const [name,hint]=sectorTerrains[sector][encounter.terrain];card(name,'',hint);
  }
  if(deckPlan)card(deckPlan.name,coverWait()>0?coverWait().toFixed(1)+' 秒后可用':insideCover(p)?'掩护中':'可用',deckPlan.hint);
  host.append(body);host.scrollTop=0;host.querySelector('button').focus({preventScroll:true});
}

const chainFlashes=new WeakMap(),guardFlashes=new WeakMap();
function signalChainStop(arrow,source){
  // Never serialize actors into fx. The field owner can be a stationary room marker.
  chainFlashes.set(source,{battle:m,end:t+.48});
  if(!fx.some(f=>f.kind==='chainStop' && dist(f,arrow)<.4))
    fx.push({kind:'chainStop',x:arrow.x,y:arrow.y,msg:'断链',end:t+.48});
}
function signalGuard(enemy){
  if(!preferences.hints || guardFlashes.get(enemy)>t)return;
  guardFlashes.set(enemy,t+.45);
  fx.push({x:enemy.x,y:enemy.y,msg:'格挡 −1',end:t+.45});
}
function animateSignals(){return !!preferences.effects && !reducedMotion.matches;}
function drawShieldTransfer(f){
  const u=clampUnit(1-(f.end-t)/.65),ink=signalInks.共鸣;
  if(animateSignals() && Number.isFinite(f.fromX) && Number.isFinite(f.fromY)){
    const k=clampUnit(u*1.7),x=f.fromX+(f.x-f.fromX)*k,y=f.fromY+(f.y-f.fromY)*k-.45*Math.sin(Math.PI*k);
    if(k<1){
      line(f.fromX,f.fromY,x,y,'#91dfff88',.04);
      mirrorGem(x,y,.15,ink);
    }else signalArc(f.x,f.y,.52+u*.24,0,Math.PI*2,ink);
  }
  caption(f.msg,f.x,f.y+.6,.31,ink,12);
}
function signalArc(x,y,r,start,end,ink,width=2){
  ctx.beginPath();ctx.arc(x,y,r,start,end);ctx.strokeStyle=ink;
  ctx.lineWidth=width/arcadeView.cssUnit;ctx.stroke();
}
function drawFieldRing(source,radius,permanent=false){
  const state=permanent?'active':chainFieldState(source),{x,y}=source;
  const active=state==='active',incoming=state==='incoming';
  const warning=incoming || state==='warning';
  const offset=(t-(source.spawn??0)+1e-9)%chainCycle();
  const progress=incoming?1-(source.spawn-t)/chainWarning:1-(chainCycle()-offset)/chainWarning;
  const flash=chainFlashes.get(source);
  const lit=flash?.battle===m && flash.end>t;
  const spin=animateSignals(),tau=Math.PI*2;
  ctx.save();
  if(active){
    ctx.fillStyle=lit?'#cd96ff38':'#bc80ff19';
    ctx.beginPath();ctx.arc(x,y,radius,0,tau);ctx.fill();
    signalArc(x,y,radius,0,tau,lit?'#fff0ff':'#d8abff',lit?3:1.7);
    if(spin){
      const pulse=(t*1.4)%1;
      ctx.globalAlpha=.5*(1-pulse);
      signalArc(x,y,radius*(.74+.26*pulse),0,tau,'#e8cfff',1.5);
    }
  }else{
    for(let i=0;i<4;i++)signalArc(x,y,radius,i*tau/4+.18,(i+1)*tau/4-.18,'#b4b5c580',1.4);
    if(warning){
      ctx.setLineDash([.15,.095]);
      const arc=spin?clampUnit(progress):1;
      signalArc(x,y,radius,-Math.PI/2,tau*arc-Math.PI/2,'#f0caff',2.8);
      ctx.setLineDash([]);
    }else if(spin && offset<chainOn+.32){
      const u=(offset-chainOn)/.32;
      ctx.globalAlpha=1-u;
      for(let i=0;i<8;i++)signalArc(x,y,radius+u*.38,i*tau/8+.04,(i+1)*tau/8-.04,'#e4c8ff');
    }
  }
  ctx.restore();
  // Two links close at the source, leaving the exact gameplay boundary unchanged.
  const gap=active?0:warning && spin?.14*(1-clampUnit(progress)):.14;
  const anchorY=y+(y>8?-1:1)*(radius-.08);
  const ink=lit?'#ffffff':active || warning?'#e8c6ff':'#a1a3b8';
  for(const side of [-1,1]){
    const xx=x+side*(.14+gap);
    signalArc(xx,anchorY,.119,0,tau,'#251736',4);
    signalArc(xx,anchorY,.119,0,tau,ink,2);
  }
  if(active)pixelLine(x-.14,anchorY,x+.14,anchorY,ink,2);
}
function drawChainFields(){
  const field=centralSilence();
  if(field){
    drawFieldRing(field,beaconRadius);
    for(const dx of [-.28,.28])mirrorGem(field.x+dx,field.y,.13,'#e4c8ff');
  }
  for(const e of es){
    if(e.hp<=0)continue;
    if(e.elite==='静默' && e.spawn-t<=chainWarning)drawFieldRing(e,eliteChainRadius);
    if(e.spawn<=t && (e.type===beaconType || (isFinalCore(e) && e.phase===2))){
      drawFieldRing(e,beaconRadius,true);
      if(e.type===beaconType){
        pixelLine(e.x-.49,e.y+.55,e.x+.49,e.y+.55,'#cf90ff',4);
        for(const dx of [-.38,.38])pixelLine(e.x+dx,e.y+.55,e.x+dx,e.y+.38,'#fff0ff',2);
      }
    }
  }
}

// Labels are placed in world space, with a minimum type size in CSS pixels.
// Existing damage numbers, marks and boss instructions have first claim on space.
const signalBoxes=[];
function signalLabel(e,text,ink,offset=.92,essential=false){
  if(!text || (!preferences.hints && !essential))return;
  const min=essential?14:12,em=essential?.35:.31;
  const font=Math.max(Math.round(em*pixelsPerUnit),Math.ceil(min*pixelsPerUnit/arcadeView.cssUnit));
  const height=(font+7)/pixelsPerUnit,width=([...text].reduce((w,c)=>w+(c.charCodeAt(0)>255?1:.59),0)*font+8)/pixelsPerUnit;
  const cx=bounded(e.x,width/2,16-width/2),dy=Math.max(offset,height*.9);
  const side=e.x>8?-1:1,dx=(dy*.86+width/2)*side;
  const places=[[cx,e.y-dy],[cx,e.y+dy],[cx,e.y-dy-height],[cx,e.y+dy+height]];
  if(essential){
    for(const step of [0,-height,height])places.push([e.x+dx,e.y+step],[e.x-dx,e.y+step]);
  }
  for(const [x,y] of places){
    if(x<width*.5 || x>16-width*.5 || y<height*.5 || y>10-height*.5 || signalBoxes.some(b=>
      Math.abs(x-b.x)<(width+b.w)/2 && Math.abs(y-b.y)<(height+b.h)/2))continue;
    if(Math.abs(x-e.x)>width/2)pixelLine(e.x+Math.sign(x-e.x)*.52,e.y,x,y,ink,1);
    caption(text,x,y,em,ink,min);
    return;
  }
}
function drawEliteSignal(e){
  const ink=signalInks[e.elite];
  let title=e.extraAffix?affixTitle(e.elite,e.extraAffix):t<e.spawn+1.6?displayAffix(e.elite)+' · '+labels[e.type]:displayAffix(e.elite);
  if(e.elite==='静默'){
    const state=chainFieldState(e);
    if(state==='open')title='断链暂停';
    if(state==='warning' || state==='incoming')title='即将断链';
    if((state==='open' || state==='warning') && silenceSource(e))title='信标仍生效';
  }else if(hasAffix(e,'加固')){
    if(!e.ward && !e.extraAffix)return;
    if(e.ward)title+=' ×1';
    else if(armorTransfer(e))return;
    else title=displayAffix(e.elite==='加固'?e.extraAffix:e.elite);
  }
  if(hasAffix(e,'召集') && canSummon(e) && e.summonAt-t<=2){
    const clock='召集 '+Math.max(0,e.summonAt-t).toFixed(1)+'s';
    if(e.elite==='静默')signalLabel(e,clock,signalInks.召集,.88,true);
    else title=clock;
  }
  signalLabel(e,title,ink,Math.max(1,enemySize(e)*.53+.35),true);
}
function drawEliteRange(e){
  if(hasAffix(e,'共鸣') && (armorTransfer(e)?e.ward:e.hp<=e.maxHp*.5)){
    const ink=signalInks.共鸣;
    ctx.save();ctx.setLineDash([.08,.16]);
    signalArc(e.x,e.y,3,0,Math.PI*2,ink,1.4);ctx.restore();
    for(const ally of live())if(ally!==e && !ally.prism && dist(e,ally)<=3){
      const x=ally.x+.39,y=ally.y-.41;
      pixelLine(x-.13,y-.11,x+.13,y-.11,ink,2);
      for(const side of [-1,1])pixelLine(x+side*.13,y-.11,x,y+.13,ink,2);
    }
  }
  if(hasAffix(e,'召集') && canSummon(e) && e.summonAt-t<=1 && e.summonAt>t){
    const ink=signalInks.召集;
    const radius=animateSignals()?.5+((t*2)%1)*.48:.9;
    for(const side of [0,Math.PI])signalArc(e.x,e.y,radius,side-.58,side+.58,ink,2);
    for(let i=0;i<2;i++){
      const at=reinforcementPoint(e,i);
      dial(at.x,at.y,.29,ink);mirrorGem(at.x,at.y,.095,ink);
    }
  }
  if((hasAffix(e,'迅捷') || escortRush(e)) && !(e.tunedUntil>t) && (e.dash>t || [0,1,4].includes(e.type))){
    const ink=signalInks.迅捷;
    ctx.save();
    for(const step of [.55,.79]){
      const x=e.x-Math.cos(e.angle)*step,y=e.y-Math.sin(e.angle)*step;
      ctx.globalAlpha=animateSignals()?.55+.4*Math.sin(t*10+step*7):.85;
      for(const side of [-1,1])pixelLine(x,y,x-.18*Math.cos(e.angle+side*.66),y-.18*Math.sin(e.angle+side*.66),ink,2);
    }
    ctx.restore();
  }
}

function bladeLanded(e){
  return m.tactics && e.type===6 && e.boss && e.action==='冲刺' && !e.charge && !(e.dash>t) &&
    !(e.shieldUntil>t) && t-e.firedAt<1.55;
}
function innerContactThreat(e){
  return sector===2 && m.sortie && !boss && e.hp>0 && e.spawn<=t && !e.bay && !(e.shieldUntil>t) &&
    [0,1,3,4].includes(e.type) && !(e.dash>t) &&
    !(m.sortie.mission==='防守战' && m.sortie.targets.includes(es.indexOf(e))) &&
    dist(e,p)<contactRadius(e)+1.9;
}
// Compare short routes against the visible collision circles. A blocked route
// must not get an arrow even if it looks clearer on the far side of a wall.
function innerEscapeDirection(near,dx){
  if(!near.length)return 0;
  const wall=mirrorWallAt(t,wallPilotMargin);
  function clearance(dy){
    const end={x:p.x+dx*(dy?1.35:1.9),y:p.y+dy*1.35};
    if(end.x<.45 || end.x>15.55 || end.y<.45 || end.y>9.55 || wall && wallEntry(p,end,wall)!==null)return -Infinity;
    return Math.min(...near.map(e=>segmentDistance(e,p,end)-contactRadius(e)));
  }
  const forward=clearance(0);
  if(dx && forward>.42)return 0;
  const up=clearance(-1),down=clearance(1);
  if(Math.max(up,down)<=Math.max(.12,dx?forward+.1:0))return 0;
  return up>=down?-1:1;
}
function innerContactHint(){
  if(!preferences.hints || sector!==2 || !m.sortie || boss || m.sortie.plate || inv>t)return '';
  const near=es.filter(innerContactThreat);
  if(!near.length)return '';
  const cross=near.some((a,i)=>near.slice(i+1).some(b=>(a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y)<0));
  const dx=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  const direction=innerEscapeDirection(near,dx);
  return (cross?'夹击':'无盾')+' · '+(direction<0?'向上绕':direction>0?'向下绕':'拉开距离');
}
function warnBodyContact(e){
  return innerContactThreat(e) || m.tactics && !(e.shieldUntil>t) && ((e.type===6 && e.boss && (bladeLanded(e) || e.dash>t || dist(e,p)<contactRadius(e)+.95)) ||
    (n===reflectorRoom && e.type===4 && dist(e,p)<contactRadius(e)+1.5));
}
function drawBodyContact(e){
  const r=contactRadius(e);
  signalArc(e.x,e.y,r,0,Math.PI*2,'#4d1424',4);
  signalArc(e.x,e.y,r,0,Math.PI*2,'#ff887c',2);
}
function drawBladePath(e){
  const end=dashEndpoint(e),r=contactRadius(e),locked=!e.charge || e.until-t<=.35;
  const ink=locked?'#ff8077':'#ffcd85';
  // Movement clamps the two axes separately, so a dash can slide along the wall.
  const vx=Math.cos(e.angle),vy=Math.sin(e.angle);
  const reach=Math.min(vx?Math.abs((end.x-e.x)/vx):Infinity,vy?Math.abs((end.y-e.y)/vy):Infinity);
  let start=e;
  ctx.save();
  if(!locked)ctx.setLineDash([.14,.13]);
  for(const stop of [{x:e.x+vx*reach,y:e.y+vy*reach},end]){
    const d=dist(start,stop);
    if(d>.001){
      const dx=(start.y-stop.y)*r/d,dy=(stop.x-start.x)*r/d;
      for(const side of [-1,1])line(start.x+dx*side,start.y+dy*side,stop.x+dx*side,stop.y+dy*side,ink,.04);
      line(start.x,start.y,stop.x,stop.y,ink,.03);
    }
    start=stop;
  }
  dial(end.x,end.y,r,ink);
  ctx.restore();
  pixelLine(end.x-.14,end.y-.14,end.x+.14,end.y+.14,ink,2);
  pixelLine(end.x-.14,end.y+.14,end.x+.14,end.y-.14,ink,2);
  if(locked && e.charge)signalLabel(end,'锁定 · 侧移',ink,1.06,true);
}
function drawTacticalGuides(target,twin){
  ctx.save();
  drawInnerSignals();
  for(const e of es){
    if(e.hp<=0 || e.rig?.transit)continue;
    if(e.spawn>t){
      if(e.elite || t>1)signalArc(e.x,e.y,.53,-Math.PI/2,-Math.PI/2+Math.PI*2*clampUnit(1-(e.spawn-t)/.8),'#ffd39a');
      continue;
    }
    if(e.elite)drawEliteRange(e);
    const contact=(e.type<=8 || e.type===carrierType || e.type===regentType) && !e.bay;
    const blade=m.tactics && e.type===6 && e.boss;
    if(contact && !(e.shieldUntil>t) && dist(e,p)<contactRadius(e)+.95 && !warnBodyContact(e))
      signalArc(e.x,e.y,contactRadius(e),0,Math.PI*2,'#ff887c');
    if(blade && (e.dash>t || (e.charge && e.action==='冲刺')))drawBladePath(e);
    else if(e.charge && e.action==='冲刺'){
      const {x,y}=dashEndpoint(e);
      dial(x,y,contactRadius(e),'#ff9386');
      pixelLine(x-.14,y-.14,x+.14,y+.14,'#ff9386',2);
      pixelLine(x-.14,y+.14,x+.14,y-.14,'#ff9386',2);
    }
    if(e.type===5 && e.charge && animateSignals()){
      for(let j=0;j<8;j++){
        const u=j*Math.PI/4,d=4.9-(t*3%3);
        pixelLine(e.x+Math.cos(u)*d,e.y+Math.sin(u)*d,e.x+Math.cos(u)*(d-.35),e.y+Math.sin(u)*(d-.35),'#ffbf92',2);
      }
    }
    if(e.type===7 && e.charge && e.action==='装配'){
      const u=clampUnit(1-(e.until-t)/enemyWindup(e));
      for(const side of [-1,1])mirrorGem(e.x+side*(.55-.36*u),e.y-.52,.09+.06*u,'#ffe59b');
    }
    if(e.type===hiveType && (e.hp<=e.maxHp*.5 || (m.core && n===hatcheryRoom && t<e.spawn+1.2))){
      for(const {x,y,delay} of hatchPositions(e)){
        if(delay)line(e.x,e.y,x,y,'#ffbc7766',.04);
        dial(x,y,.16,'#ffbd79');pixelLine(x-.16,y-.12,x+.16,y-.12,'#ffbd79',2);
      }
    }
    if(e.type===tetherType && a.tetherFirst && e!==a.tetherFirst)dial(e.x,e.y,.74,'#ffe384');
    if(e.bay && boss?.type===carrierType && dist(e,boss)<=jumpReach(false,e)){
      line(e.x,e.y,boss.x,boss.y,'#77ecc478',.038);
    }
    if(e.type===regentType){
      const core=regentCore(e);dial(core.x,core.y,.37,'#89ffce');
    }
    const aim=[target,twin,a.goal,twinArrow?.goal].includes(e);
    if(aim && reflectsArrow(e) && (preferences.hints || (m.tactics && (n===reflectorRoom || bossRulesVersion>=24)))){
      const end=reflectedEndpoint(e,twinArrow?.goal===e?twinArrow:a);
      ctx.setLineDash([.1,.1]);line(e.x,e.y,end.x,end.y,'#99e8ff',.045);ctx.setLineDash([]);
      dial(end.x,end.y,.23,'#99e8ff');
    }
    if(!preferences.hints)continue;
    if(aim && es.some(j=>activeJammer(j) && dist(e,j)<=jammerRadius) && !inSilenceField(e)){
      ctx.setLineDash([.18,.15]);dial(e.x,e.y,jumpReach(false,e),'#ffb075');ctx.setLineDash([]);
    }
    if(e.relayPost)dial(e.x,e.y,.38,'#97edff');
  }
  if(preferences.hints && target && roomTerrain.some(tile=>tile.kind==='plate') && voyageArrow!=='静默'){
    const bend=plateContact(p,outboundAim(target,p));
    if(bend){
      ctx.setLineDash([.12,.11]);line(bend.x,bend.y,bend.end.x,bend.end.y,'#f5c272ad',.046);ctx.setLineDash([]);
    }
  }
  ctx.restore();
}
function drawBossReadout(e){
  const s=e.rig,age=s?t-s.start:0,lock=e.fireLock,armor=armorState();
  if(e.shieldUntil>t){
    signalLabel(e,'阶段切换 · 无敌','#c4eaff',1.42,true);
    return;
  }
  if(e.breach>t)signalLabel(e,'破绽 '+(e.breach-t).toFixed(1)+'s','#83ffc1',1.43,true);
  else if(armor && (t<e.spawn+1.5 || lock?.at!==undefined || t-a.hullHitAt<.55))
    signalLabel(e,armor,armor==='已穿甲'?'#83ffc1':'#ffdb82',1.43);
  if(lock && !lock.at && lock.shots>0)signalLabel(p,'锁定 '+lock.shots+'/3','#ffc990',.92);
  if(e.type===trainBoss && age>=0 && !s.divert && age<4.25 && (age<=2.05 || e.phase>=2)){
    signalLabel(railPlate,age<=2.05?(m.tactics?.engines>=3?'截停 +5':'引机车'):'引供电车','#ffdb86',.74);
  }
  if(e.type===conductorBoss && m.tactics?.answers>=4 && !s.answered)signalLabel(e,'回送 10','#ffdb86',.91);
  if(e.type===tugBoss && s.aim && age<tugFire && towBee())signalLabel(towBee(),'引蜂挡弹','#9be8df',.73);
  if(e.type===ramBoss && s.buffer!=null && !s.stall && bossRulesVersion>=14)
    signalLabel(fixedPoint(...crossingBuffers[s.buffer]),'撞墩','#9affd5',.82);
  if(e.type===regentType)signalLabel(regentCore(e),'背核','#92ffd2',.75);
  if(e.type===scribeBoss)signalLabel(readerStand(e),e.replay?'引向读头':'读头','#facafa',.93);
  if(isFinalCore(e) && e.phase===3)signalLabel(e,'全场断链 · 借柱','#e5baff',1.3);
}
function drawBattleReadouts(){
  const alive=es.filter(e=>e.hp>0 && !e.rig?.transit);
  for(const at of [p,a,twinArrow,...alive])if(at){
    const d=at===p?.85:at===a || at===twinArrow?.44:.66;
    signalBoxes.push({x:at.x,y:at.y,w:d,h:d});
  }
  for(const e of alive)if(e.elite)drawEliteSignal(e);
  innerReadouts();
  if(bossRulesVersion>=24)regionalReadouts();
  const contactHint=innerContactHint();
  if(contactHint)signalLabel(p,contactHint,'#ffb38b',1.02);
  const field=centralSilence();
  if(field){
    const state=chainFieldState(field);
    const text=state==='warning'?'即将断链':state==='open'?'中央场暂停':'断链场';
    if(state!=='active' || t<2)signalLabel(field,text,signalInks.静默,.69,true);
  }
  if(boss?.hp>0 && boss.boss && !boss.rig?.transit)drawBossReadout(boss);
  if(deckPlan && insideCover(p)){
    const wait=coverWait(),closing=gateClosing();
    const word=wait?'掩护 '+Math.ceil(wait)+'s':closing?'闸门将关':deckPlan.zone===2?'弹反 ×1':'挡弹 ×1';
    signalLabel(p,word,wait?'#d0dfeb':closing?'#ffe599':deckPlan.color,.85,closing || wait>0);
  }
  for(const tile of roomTerrain)if(tile.kind==='vent'){
    const phase=ventPhase(tile);
    if(phase>=2.3 && phase<3.5)signalLabel({x:8+6*tile.dir,y:5},phase<3?'即将吸流':'收箭加速',phase<3?'#ffe599':'#f4baf8',.62);
  }
  for(const e of alive){
    if(e.spawn>t)continue;
    if(bladeLanded(e))signalLabel(e,'避开机身','#ff9386',1.34,true);
    if(e.type===4 && n===reflectorRoom && warnBodyContact(e))
      signalLabel(e,'退开 · 绕背','#ffb38b',e.elite?1.44:.84,true);
    if(e.type===beaconType)signalLabel(e,'信标 · 常驻断链','#dfbcff',.84,true);
    if(e.type===jammerType)signalLabel(e,'跳距 −2','#ffb276',.85,true);
    if(e.type===catcherType && arrowHeldBy(e)){
      signalLabel(e,'松手硬拽 '+Math.max(0,arrowHeldBy(e).heldUntil-t).toFixed(1)+'s','#ffdc85',.94,true);
    }
    if(e.type===tetherType && a.tetherFirst && e!==a.tetherFirst)signalLabel(e,'再中此机','#ffde85',.75);
    if(reflectsArrow(e) && (t<e.spawn+1.4 || a.goal===e || a.last===e))
      signalLabel(e,has(18)?'回扫卸盾':'反射 · 回扫','#a9ecff',.83,!!m.tactics && (n===reflectorRoom || bossRulesVersion>=24));
    if(e.type===mirrorMachineType || e.type===scribeBoss){
      if(e.replay)signalLabel(e,e.replay.start>t?'即将重放':'重放中','#ffadde');
      else if(e.nextPath || a.mirrorTrace)signalLabel(e,'记录回程','#e2c2ff');
    }
    if(e.tunedUntil>t)signalLabel(e,'易伤 '+(e.tunedUntil-t).toFixed(1)+'s','#ffde8b');
    if(e.immune>t)signalLabel(e,'免断 '+(e.immune-t).toFixed(1)+'s','#c2c7e2');
  }
}

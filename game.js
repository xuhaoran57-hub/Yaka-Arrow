const $=s=>document.querySelector(s),ctx=playCanvas.getContext('2d');
const names=['登舰舱','气闸廊','天线井','警戒中枢','双轨货道','引力机房','失压栈桥','蜂群船坞','能源汇流舱','静默核心','装甲哨站','突袭机库','巡逻枢纽'];
// Escort bees in these rooms hold their post for a moment before they start chasing.
const holdRooms=new Set([3,7,9,10,11,12]);
const hints=['先击破近处的侦察蜂，再收箭换攻远端炮台。','金环标出离你最近的首击目标。','让哨箭借蜂跃向后排，侧翼追兵靠拢时收箭穿回。','裂刃守卫先呼叫增援；侧移可让箭从后排穿回本体。','从中央缺口切换两条运输轨。','金环蓄力可被截频；引力碟会吸拢附近敌人。','远端射手与近侧蜂群之间隔着断层。','船坞后的侦察蜂成对出现；打断金环装配能阻止下一批。','连续三波，优先处理逼近的射手。','本体前置，双中继在后。半血换位召援；重炮蓄力可打断。','精英盾甲机正面减伤；绕到侧后，让回程从背后穿过它。','精英突袭机冲刺更频繁；侧移躲开冲刺再收箭。','精英铁卫压在中央；先借护卫蜂连锁，再收箭打本体。'];
const hpTable=[2,6,6,4,8,4,24,32,60,6];
const labels=['侦察蜂','巡逻铁卫','脉冲炮台','突袭机','盾甲机','引力碟','裂刃守卫','蜂群装配台','静默核心','中继器'];
const cards=[['跃频',-1,'三次不同命中后，下一跳双速、双伤。'],['远渡',0,'强化跳搜索半径由 4 增至 8。'],['择新',0,'优先续跳到此次出手尚未命中的敌人。'],['标频',-1,'去程标记 5 秒，回程引爆标记额外造成 2 伤害。'],['余震',3,'引爆标记对 2 身宽内其他敌人造成 2 伤害。'],['扩幅',3,'回程总命中宽度增加 1 身宽。'],['截频',-1,'首击打断蓄力，同敌免疫 3 秒。'],['牵引',6,'打断时把目标向你拉近最多 2 身宽。'],['急收',6,'打断后 1 秒内松手，回程速度翻倍。']];
let n=0,owned=[],keys=new Set(),phase,p,a,es,shots,t,m,logs=[],prev=0,inv,fast,fx,endEffectTime;
const simulationStep = 1 / 240;
const maxEnergy = 8, perfectCatchWindow = .15, clearSlowMotion = .4;
let frameRemainder = 0;
let catchStreak=0, resonanceUntil=0, hitstopRemaining=0, clearTimeLeft=0;
const has=i=>owned.includes(i),dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y),live=()=>es.filter(e=>e.hp>0&&t>=e.spawn),nearest=(u,ls)=>ls.slice().sort((l,r)=>dist(u,l)-dist(u,r))[0];
function move(u,v,d){let len=dist(u,v),f=len?Math.min(1,d/len):0;u.x+=(v.x-u.x)*f;u.y+=(v.y-u.y)*f;return len<=d}

cards.push(['余锋',0,'强化跳击破后，下一跳可穿过另一敌人造成去程伤害。'],['连锁回响',3,'同趟回程第二次起引爆标记再加 2 伤害。'],['破势',6,'截频后 2 秒内，下次直接伤害加 2。'],['穿甲尖',-2,'去程伤害 +1。'],['加速箭',-2,'去程弹速 +20%。'],['快回声',-2,'回程弹速 +25%。'],['返刃',-2,'回程伤害 +1。'],['轻步',-2,'移动速度 +12%。'],['加压服',-2,'体力上限 +2，并回复 2 点。'],
  ['失真 · 长线',-3,'跳跃半径 +2，回程不再造成伤害。'],['失真 · 尖啸',-3,'去程伤害 +2，受到伤害 +1。'],
  ['失真 · 静默',-3,'无法悬停：范围内没有目标时立即召回，回程伤害 ×2。'],['回声探路',-4,'开门时，门牌多显示一层：门后舱室的出口类型。']);
// Card kinds by requirement: -1 band root, -2 stackable basic, -3 distortion, -4 utility, >=0 branch of that root.
const cardKind=i=>({'-1':'root','-2':'basic','-3':'distortion','-4':'utility'})[cards[i][1]]??'branch';
function cardBand(i){
 const req=cards[i][1],root=req===-1?i:req>=0?req:null;
 return root===null?undefined:bands.findIndex(band=>band.root===root);
}
let seed,rng,health,wave,mirror,boss,elapsed,pendingReward=null;
let waveReserve=[];
const level=(i,modules=owned)=>modules.filter(x=>x===i).length,capacity=(modules=owned)=>6+2*level(17,modules);
function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
function shuffle(items){items=[...items];for(let i=items.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items}
function requestNewVoyage(runSeed=crypto.getRandomValues(new Uint32Array(1))[0]){
 const slot=readVoyage();
 if(slot.state==='ready'||slot.state==='invalid'||slot.state==='legacy')showSlot('replace',slot,runSeed);
 else if(!knowsTraining() && !meta.echoes)startTraining(runSeed);
 else newRun(runSeed);
}
function newRun(s){
 rememberTraining();
 claimVoyageSlot();
 seed=s;rng=s;health=6;elapsed=0;owned=[];logs=[];
 $('#records').textContent='';startVoyage();
}
function spawn(type,x,y,delay=.8){
 if(!training && dist(p,{x,y})<2){x=x<8?14:2;if(dist(p,{x,y})<2)y=y<5?8:2}
 const maxHp=Math.max(1,Math.round(hpTable[type]*(encounter?.hpScale??1)));
 let e={type,x,y,hp:maxHp,maxHp,spawn:t+delay,next:t+delay+1.5,charge:false,knot:0,immune:0,angle:0,turn:0,adds:0};
 if(type===6&&encounter?.type==='boss'){e.boss=true;e.phase=1;e.hp=e.maxHp=60}
 es.push(e);if(type===8||e.boss)boss=e;return e
}
function spawnRoomEnemy([type, x, y, slot]) {
 const enemy = spawn(type, mirror ? 16-x : x, y);
 if (slot === 'elite') makeElite(enemy);
 else if (slot !== undefined) enemy.relaySlot = slot;
 return enemy;
}
// Elite variants: triple health, a larger body and one affix from the door plaque.
function makeElite(enemy){
 enemy.elite=encounter?.affix||'加固';
 enemy.hp=enemy.maxHp=enemy.maxHp*3;
 if(enemy.elite==='加固')enemy.ward=1;
 if(enemy.elite==='召集')enemy.summonAt=enemy.spawn+4;
}
function sendWave() {
 const formation=planWave(n,wave,encounter.density,mirror);
 wave++;
 waveReserve=formation.reserve;
 if (phase === 'play') sound.play('wave');
 for (const member of formation.opening)spawnRoomEnemy(member);
}
function deployWaveReserve(){
 const arrivals=waveReserve.map(spawnRoomEnemy);
 waveReserve=[];
 const first=arrivals[0];
 fx.push({x:first.x,y:first.y,msg:'增援',end:first.spawn});
 sound.play('wave');
}
function activateScene() {
 if(phase!=='paused')frameRemainder=0;
 phase = doorway?'hub':'play';
 prev = performance.now();
 panel('');
}
function resetSceneState(){
 keys.clear();t=inv=fast=wave=0;waveReserve=[];boss=null;pendingReward=null;pilotFacingLeft=false;
 catchStreak=resonanceUntil=hitstopRemaining=clearTimeLeft=0;
 shots=[];resetArrowEffects();endEffectTime=0;fx=[];es=[];m={hurt:0,fire:0,active:0,back:0,passive:0,returnActive:0,boosts:0,breaks:0};
}
// Start a fight in one of the room layouts. The spec comes from the chart node (or an event).
function startEncounter(room,spec){
 n=room;resetSceneState();doorway=null;setDoorway([]);
 const layer=spec.layer||1;
 encounter={type:spec.type,layer,affix:spec.affix||null,rule:spec.rule||null,band:spec.band??null,
  density:spec.density??Math.max(0,layer-1),hpScale:spec.hpScale??Math.min(1.2,1+.05*(layer-1))};
 mirror=n>0&&n!==2&&((Math.imul(seed^(n*2654435761),1597334677)>>>0)%65536)<32768;
 p={x:n===6?(mirror?14:2):8,y:9,hp:health};a={...p,state:'hand'};
 prepareRoomDeck(n);updateRoomHud();activateScene();resizeArcadeSurface();sendWave();
 navigationHint.textContent=hints[n]+(encounter.type==='boss'?'首领半血后进入第二阶段；打断后有 2 秒破绽。'
  :encounter.type==='challenge'?'挑战：'+(encounter.rule==='限时'?challengeTime+' 秒内清场。':'不受伤清场。'):'');
 draw();writeVoyage();
}
function eligible(i,upgrade=false){
 const req=cards[i][1];
 if(req===-2)return level(i)<(i===17?1:2)+(upgrade?1:0);
 return !has(i)&&(req<0||has(req));
}
function setHealth(value){health=value;if(p)p.hp=value}
function grant(i){owned.push(i);if(i===17)setHealth(Math.min(capacity(),health+2))}
function finish(){
 if(phase!=='play')return;
 phase='end';
 waveReserve=[];
 health=Math.max(0,p.hp);
 elapsed+=t;
 keys.clear();
 const won=health>0;
 sound.play(!won?'loss':encounter.type==='boss'?'victory':'clear');
 logs.push(names[n]+' · '+t.toFixed(1)+' 秒 · 受伤 '+m.hurt+' · 主动收箭 '+m.active+'（命中 '+m.returnActive+'） · 悬停收箭 '+m.passive+' · 强化跳 '+m.boosts+' · 截频 '+m.breaks);
 $('#records').innerText=logs.join('\n');
 if(!won){bossPhase=boss?.boss?boss.phase:0;endVoyage(false);return;}
 pendingReward=encounterReward();
 if(arrowBursts.some(burst=>burst.kind==='shatter' && burst.at===t)){
  clearTimeLeft=clearSlowMotion;
  panel('');document.body.dataset.phase='clear';
 }else showReward();
 writeVoyage();
}
function launch(){
 const goal=nearest(p,live());
 if(phase!=='play'||a.state!=='hand'||!goal)return;
 sound.play('launch');
 a={x:p.x,y:p.y,state:'out',goal,first:true,visited:new Set(),chain:new Set(),power:false,
    energy:0,hops:0,resonant:!!a.resonant,
    heading:Math.atan2(goal.y-p.y,goal.x-p.x),bend:null,newTrace:true}
}
function catchArrow(){
 a.state='hand';a.energy=0;a.hops=0;a.resonant=false;
 sound.play('catch');
 if(keys.has(' ')){catchStreak=0;return;}
 a.catchRemaining=perfectCatchWindow;
}
function inCatchWindow(){
 return a.state==='hand' && a.catchRemaining!==undefined && frameRemainder<=a.catchRemaining+1e-9;
}
function pressCast(){
 if(inCatchWindow()){
  a.resonant=true;catchStreak++;
  const third=catchStreak===3;
  if(third){catchStreak=0;resonanceUntil=t+3;}
  fx=fx.filter(effect=>effect.kind!=='catch');
  fx.push({x:p.x,y:p.y,kind:'catch',msg:third?'共振':'共鸣',end:t+.45});
  sound.play('chord');
 }else if(a.catchRemaining!==undefined)catchStreak=0;
 delete a.catchRemaining;
 launch();
}
function seekNextTarget(){
 a.goal=next();
 a.bend=a.goal&&!a.first?makeArrowBend(a,a.goal):null;
 a.state=a.goal?'out':'wait'
}
function jumpReach(powered){
 return (powered&&has(1)?8:4)+(has(18)?2:0)+(resonanceUntil>t?1:0);
}
function next(){
 const reach=jumpReach(a.power);
 const targets=live().filter(e=>e!==a.last&&dist(a,e)<=reach);
 const fresh=targets.filter(e=>!a.visited.has(e));
 return nearest(a,has(2)&&fresh.length?fresh:targets);
}
function recall(){
 if(phase!=='play'||!['out','wait'].includes(a.state))return;
 sound.play('recall');a.deliberate=!!(a.goal||next());if(a.deliberate)m.active++;else m.passive++;
 a.knots=0;a.state='back';a.bend=null;a.quick=has(8)&&fast>t;a.hit=new Set();
 a.returnRadius=has(5)?1.1:.6;
 a.block=new Set(live().filter(enemy=>dist(enemy,a)<a.returnRadius));
}

// Fraction of this segment at which the arrow first enters the open hit circle.
function returnEntryTime(enemy, fromX, fromY, dx, dy, radius) {
 const offsetX = fromX - enemy.x, offsetY = fromY - enemy.y;
 const outside = offsetX*offsetX + offsetY*offsetY - radius*radius;
 if (outside < 0) return 0;
 const toward = -(offsetX*dx + offsetY*dy);
 if (toward <= 0) return null;
 const lengthSquared = dx*dx + dy*dy;
 const discriminant = toward*toward - lengthSquared*outside;
 if (discriminant <= 0) return null;
 const entry = outside / (toward + Math.sqrt(discriminant));
 return entry < 1 ? entry : null;
}
function hitReturningEnemies(fromX, fromY) {
 // 失真 · 长线: the longer reach costs the whole return trip.
 if (has(18)) return;
 const dx = a.x - fromX, dy = a.y - fromY, radius = a.returnRadius;
 const returnDamage=(2+level(15)+Math.floor((a.energy??0)/2))*(has(20)?2:1);
 const contacts = [];
 for (const enemy of live()) {
  if (a.hit.has(enemy)) continue;
  if (a.block.has(enemy)) {
   if (dist(enemy,a) >= radius) a.block.delete(enemy);
   continue;
  }
  const entry = returnEntryTime(enemy, fromX, fromY, dx, dy, radius);
  if (entry !== null) contacts.push({enemy, entry});
 }
 contacts.sort((left, right) => left.entry - right.entry);
 for (const {enemy} of contacts) {
  // An earlier mark on this segment may already have killed this target.
  if (enemy.hp <= 0) continue;
  a.hit.add(enemy);
  m.back++;
  if (a.deliberate) m.returnActive++;
  damage(enemy, returnDamage, fromX, fromY, 'return');
  if (enemy.knot <= t || enemy.shieldUntil > t) continue;
  enemy.knot = 0;
  a.knots++;
  sound.play('knot');
  hitstopRemaining=Math.max(hitstopRemaining,.04);
  arrowImpact(enemy,'detonate');
  if(enemy.hp>0)loseEnemyHealth(enemy,2+(has(10)&&a.knots>1?2:0));
  fx.push({...enemy, msg:'引爆标记', end:t+.55});
  if (has(4)) {
   for (const other of live()) {
    if (other === enemy || dist(other,enemy) > 2 || other.shieldUntil > t) continue;
    loseEnemyHealth(other,2);
    arrowImpact(other,'echo');
   }
  }
 }
}

function loseEnemyHealth(enemy,amount){
 enemy.hp-=amount;
 enemy.flashUntil=t+2/60;
 if(enemy.hp<=0)arrowImpact(enemy,'shatter');
}
function damage(e,d,x,y,kind='hit'){
 if(e.shieldUntil>t){arrowImpact(e,'echo');return}
 if(e.ward){e.ward=0;fx.push({x:e.x,y:e.y,msg:'护盾破碎',end:t+.6});arrowImpact(e,kind);return}
 if(e.type===4&&Math.cos(Math.atan2(y-e.y,x-e.x)-e.angle)>.25)d--;
 if(e.expose>t){d+=2;e.expose=0}
 if(e.breach>t)d+=1;
 arrowImpact(e,kind);
 loseEnemyHealth(e,Math.max(1,d));
 if(e.hp>0){
  const heading=Math.atan2(e.y-y,e.x-x);
  if([0,1,3,4].includes(e.type)){
   e.x=Math.max(.5,Math.min(15.5,e.x+.1*Math.cos(heading)));
   e.y=Math.max(.5,Math.min(9.5,e.y+.1*Math.sin(heading)));
  }else e.recoilAngle=heading;
 }
}
function strikeOutbound(enemy,primary){
 const hop=(a.hops??0)+1;
 const boost=primary && a.power;
 const base=2+level(12)+(has(19)?2:0);
 const firstBonus=primary && a.first && a.resonant?2:0;
 const amount=base*(boost?2:1)+firstBonus-(hop>=5?1:0);
 damage(enemy,Math.max(1,amount),a.fromX??p.x,a.fromY??p.y,boost?'boost':'hit');
 a.energy=Math.min(maxEnergy,(a.energy??0)+1);
 if(primary){
  a.hops=hop;
  sound.hop(hop,a.energy);
  if(boost)hitstopRemaining=Math.max(hitstopRemaining,.05);
 }
}
function hit(){
 let e=a.goal,boost=a.power;strikeOutbound(e,true);
 if(has(3))e.knot=t+5;
 if(a.first&&has(6)&&e.charge&&e.interruptible&&e.immune<=t){
  e.charge=false;e.immune=t+3;fast=t+1;m.breaks++;sound.play('cut');if(has(7)&&e.type!==8)move(e,p,e.type>=6?.6:2);
  hitstopRemaining=Math.max(hitstopRemaining,.06);e.staggerUntil=t+.14;
  if(has(11))e.expose=t+2;fx.push({...e,msg:'截频',end:t+.7});
  if(e.boss){e.breach=t+2;fx.push({x:e.x,y:e.y+.9,msg:'破绽',end:t+2})}
 }
 a.pierce=boost&&e.hp<=0&&has(9);a.fromX=e.x;a.fromY=e.y;a.visited.add(e);
 if(boost){a.chain.clear();m.boosts++}else if(has(0)){if(a.chain.has(e))a.chain.clear();a.chain.add(e)}
 a.power=!boost&&a.chain.size===3;a.first=false;a.last=e;seekNextTarget()
}
function hurt(){if(!training && t>=inv){m.hurt++;sound.play('hurt');p.hp-=has(19)?2:1;p.hurtAt=t;inv=t+.85}}

function volley(e,count,spread,speed){for(let j=0;j<count;j++)shots.push({x:e.x,y:e.y,angle:e.angle+(j-(count-1)/2)*spread,speed});m.fire+=count}
function adds(e,count){let side=e.turn%2?1:-1;
 for(let i=0;i<count;i++){
  let x=Math.max(1,Math.min(15,e.x+side*(i?1.6:.5)));
  spawn(0,x,Math.max(1,e.y-2.2),.8+i*.15)
 }}
function reinforceCore(core) {
 if (core.second) {
  const missing = 2 - es.filter(enemy=>enemy.type===0 && enemy.hp>0).length;
  if (missing > 0) adds(core,missing);
  return;
 }
 for (const member of coreRelays) {
  const slot = member[3];
  const occupied = es.some(enemy=>enemy.relaySlot===slot && enemy.hp>0);
  if (!occupied) spawnRoomEnemy(member);
 }
}
function attack(e){
 switch(e.action){
 case '点射':volley(e,1,0,5);break;
 case '冲刺':e.dash=t+.55;break;
 case '横扫':if(dist(e,p)<2.3)hurt();break;
 case '引力场':for(let other of live())if(other!==e&&other.type<6&&dist(e,other)<5)move(other,e,1.4);break;
 case '扇射':volley(e,5,.19,4);break;
 case '呼援':if(e.adds<2){adds(e,2);e.adds+=2}break;
 case '装配':if(e.adds<6){adds(e,2);e.adds+=2}break;
 case '扫射':volley(e,9,.15,3.8);break;
 case '重炮':volley(e,3,.09,6.5);break;
 }
 e.charge=false
}
function enemyStep(e,dt){
 if(t<e.spawn+.5)return;
 // The sector boss turns at half health: a short untouchable beat that clears the air.
 if(e.boss&&e.phase===1&&e.hp<=e.maxHp/2){
  e.phase=2;e.shieldUntil=t+1.5;e.charge=false;e.dash=0;e.next=t+1.5;e.adds=0;shots=[];
  fx.push({x:e.x,y:e.y,msg:'第二阶段',end:t+1.5});sound.play('warn');
 }
 if(e.shieldUntil>t)return;
 if(e.type===8&&e.hp<=30&&!e.second){e.second=true;e.x=e.x<9?12:4;e.y=3;e.charge=false;e.next=t+1;fx.push({...e,msg:'切换中继',end:t+1})}
 if(e.type===9)return;
 if(e.type===0&&holdRooms.has(n)&&t<e.spawn+2.2)return;
 const haste=e.elite==='迅捷'?1.4:1;
 if(e.elite==='召集'&&t>=e.summonAt&&e.adds<6){adds(e,2);e.adds+=2;e.summonAt=t+8}
 if(e.dash>t){e.x=Math.min(15.5,Math.max(.5,e.x+Math.cos(e.angle)*9*dt));e.y=Math.min(9.5,Math.max(.5,e.y+Math.sin(e.angle)*9*dt))}
 else if(e.type===0||e.type===1||e.type===4){
  if(n===2&&e.type===1&&e.x>8&&wave===1&&t<3.8){if(t>1.2)move(e,{x:7,y:6.5},2*dt)}
  else move(e,p,[1.45,1.15,0,0,.8][e.type]*haste*dt);
  e.angle=Math.atan2(p.y-e.y,p.x-e.x)
 }else if(e.charge){if(t<e.until-.35)e.angle=Math.atan2(p.y-e.y,p.x-e.x);if(t>=e.until)attack(e)}
 else if(t>=e.next){
  let seq={2:['点射'],3:['冲刺'],5:['引力场'],6:['呼援','冲刺','横扫'],7:['装配','扇射'],8:e.second?['重炮','扫射','扫射']:['重炮','扫射']}[e.type];
  e.action=seq[e.turn++%seq.length];e.angle=Math.atan2(p.y-e.y,p.x-e.x);e.charge=true;e.until=t+(e.windup??([6,7,8].includes(e.type)?1.35:1));
  e.next=t+(e.type===6?(e.phase===2?2.2:2.8):3.8)/haste;
  e.interruptible=['呼援','点射','引力场','装配','重炮'].includes(e.action);
  if(e.interruptible&&e.type>=6)sound.play('warn');
  if(e.type===8 && e.action==='重炮')reinforceCore(e);
 }
 if(dist(p,e)<(e.type>=6?.85:e.elite?.8:.62))hurt()
}
function movePilot(dt,speed){
 const horizontal=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
 const vertical=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
 // The joystick and keyboard always refer to screen directions, including portrait.
 const x=arcadeView.turned?vertical:horizontal, y=arcadeView.turned?-horizontal:vertical;
 const norm=Math.hypot(x,y)||1;
 p.x=Math.max(.45,Math.min(15.55,p.x+x/norm*speed*dt));
 p.y=Math.max(.45,Math.min(9.55,p.y+y/norm*speed*dt));
 if(n===4&&(p.y<4||p.y>6)&&Math.abs(p.x-8)<.55)p.x=x>0?7.44:x<0?8.56:(p.x<8?7.44:8.56);
 return x!==0 || y!==0;
}
function tick(dt){
 // Hitstop holds the battlefield still. The player's 150 ms input window keeps running.
 if(a.catchRemaining!==undefined){
  a.catchRemaining-=dt;
  if(a.catchRemaining < -1e-9){delete a.catchRemaining;catchStreak=0;}
  else a.catchRemaining=Math.max(0,a.catchRemaining);
 }
 if(hitstopRemaining>0){
  const stopped=Math.min(hitstopRemaining,dt);
  hitstopRemaining-=stopped;dt-=stopped;
  if(dt<1e-9)return;
 }
 t+=dt;
 movePilot(dt,4*(1+.12*level(16)));
if(!training || training.step===3)for(const e of live())enemyStep(e,dt);
shots=shots.filter(b=>{b.x+=Math.cos(b.angle)*b.speed*dt;b.y+=Math.sin(b.angle)*b.speed*dt;if(dist(b,p)<.42){hurt();return false}return b.x>0&&b.x<16&&b.y>0&&b.y<10});

if(a.state==='hand'){a.x=p.x;a.y=p.y;if(keys.has(' '))launch()}
else if(a.state==='back'){
 const oldX=a.x,oldY=a.y,home=flyArrow(p,(a.quick?24:12)*(1+.25*level(14))*dt,dt);
 hitReturningEnemies(oldX,oldY);
 if(home)catchArrow();
}else{
 if(!a.goal||a.goal.hp<=0)seekNextTarget();
 if(a.goal){let arrived=flyArrow(a.goal,(a.power?20:10)*(1+.2*level(13))*(a.resonant?1.3:1)*dt,dt);
  if(a.pierce){let victim=live().find(e=>e!==a.goal&&e!==a.last&&dist(a,e)<.5);if(victim){strikeOutbound(victim,false);a.pierce=false}}
  if(arrived)hit()
 }else a.state='wait'
 // 失真 · 静默: the arrow cannot hover, so an empty search sends it straight home.
 if(a.state==='wait'&&has(20))recall();
}
fx=fx.filter(f=>f.end>t);
if(training){tickTraining();return;}
let remaining=es.filter(e=>e.hp>0).length;
if(p.hp<=0||(boss&&boss.hp<=0))finish();
else if(waveReserve.length && remaining<=2)deployWaveReserve();
else if(wave<waves[n].length&&remaining<=(n===1?1:0))sendWave();
else if(!remaining)finish()
}
function line(x,y,X,Y,color,w=.035){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
function draw(effectTime=t) {
 if(!p || phase==='menu')return;
 if(doorway){
  paintDoorway();
  if(phase==='hub')updateHallGuide();
 }else paintCombat(effectTime);
 navigationHint.hidden=!!training || !(phase==='hub' || (phase==='play' && t<4.2));
 updateBattleHud();
}
function input(k,on,eventTime){
 // A press between two display frames belongs to its own simulation step.
 if(k===' ' && phase==='play' && eventTime>prev)advanceScene(eventTime);
 if(on){
  if(phase!=='play' && phase!=='hub')return;
  if(k===' ' && phase==='hub'){useNearbyDoor();return;}
  if(keys.has(k))return;
  keys.add(k);if(k===' ')pressCast();
 }else{keys.delete(k);if(k===' ')recall();}
}
onkeydown=e=>{
 const k=e.key.toLowerCase();
 if((phase!=='play' && phase!=='hub') || ![' ','w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
 if(k===' ' && e.target.closest?.('button:not([data-k])'))return;
 e.preventDefault();
 if(!e.repeat)input(k,true,e.timeStamp);
};
onkeyup=e=>input(e.key.toLowerCase(),false,e.timeStamp);
onblur=()=>{
 keys.clear();if(!training)recall();
 if(phase==='play' || phase==='hub'){
  phase='paused';writeVoyage();showPause();
 }
};
function showPause(){
 phase='paused';
 panel(training?'训练已暂停。':'任务已暂停。'+saveIssue,[
  [training?'继续训练':'继续游戏',()=>{activateScene();draw();}],
  ['设置',()=>openOptions(true)],
  training?[trainingSkip.textContent,leaveTraining]:['保存并返回主菜单',()=>leaveVoyage()]
 ]);
 draw();
 if(document.hasFocus())instruments.panel.querySelector('button').focus({preventScroll:true});
}
for(const b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(b.dataset.k,true,e.timeStamp);};
 b.onpointerup=e=>input(b.dataset.k,false,e.timeStamp);
 b.onpointercancel=e=>{if(training)keys.delete(b.dataset.k);else input(b.dataset.k,false,e.timeStamp);};
}
$('#pause').onclick=()=>{if(phase==='paused'){activateScene();draw();}else onblur();};
function advanceScene(now){
 const dt=Math.max(0, Math.min(.25,(now-prev)/1000));prev=Math.max(prev,now);
 if(phase==='play' || phase==='hub'){
  const scene=phase;
  frameRemainder+=dt;
  const steps=Math.floor(frameRemainder/simulationStep + 1e-9);
  frameRemainder=Math.max(0,frameRemainder-steps*simulationStep);
  for(let i=0;i<steps&&phase===scene;i++){
   if(scene==='hub')tickHall(simulationStep);else tick(simulationStep);
  }
  if(!training && phase===scene && t>=nextAutosave)writeVoyage();
 }
 return dt;
}
function frame(now){
 const scene=phase,dt=advanceScene(now);
 if(scene==='play' || scene==='hub')draw();
 else if(phase==='end' && endEffectTime<wakeLifetime){
  const slowed=Math.min(dt,clearTimeLeft);
  endEffectTime+=dt-.75*slowed;
  if(clearTimeLeft>0){
   clearTimeLeft-=slowed;
   if(clearTimeLeft<1e-9){clearTimeLeft=0;showReward();}
  }
  draw(t+endEffectTime);
 }
 requestAnimationFrame(frame)
}
phase='menu';requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{if(phase!=='menu')writeVoyage();});
if (arenaElement) new ResizeObserver(()=>{
 if (resizeArcadeSurface()) {
  if(doorway)positionRoomDoors();
  draw(phase==='end'?t+endEffectTime:t);
 }
}).observe(playCanvas);

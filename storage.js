const voyageKey='whistle-arrow.voyage.1', preferencesKey='whistle-arrow.preferences.1';
const preferences={muted:false,volume:100,hints:true,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches};
try {
  preferences.muted=localStorage.getItem('loom-muted')==='1';
  const saved=JSON.parse(localStorage.getItem(preferencesKey));
  if(saved && typeof saved.muted==='boolean')preferences.muted=saved.muted;
  if(saved && Number.isInteger(saved.volume) && saved.volume>=0 && saved.volume<=100)preferences.volume=saved.volume;
  if(saved && typeof saved.hints==='boolean')preferences.hints=saved.hints;
  if(saved && typeof saved.shake==='boolean')preferences.shake=saved.shake;
} catch {}
document.body.dataset.hints=preferences.hints?'on':'off';

function changePreferences(values) {
  Object.assign(preferences,values);
  document.body.dataset.hints=preferences.hints?'on':'off';
  sound.applyPreferences();
  try {localStorage.setItem(preferencesKey,JSON.stringify(preferences));return true;}
  catch {return false;}
}

// Enemies are shared by targeting, chaining and return-hit bookkeeping. Persist their
// indices so all these references point to the same restored enemy objects.
const arrowTargets=['goal','last'], arrowGroups=['visited','chain','hit','block'];
function packArrow() {
  const arrow={...a};
  const ids=new Map(es.map((enemy,i)=>[enemy,i]));
  for(const key of arrowTargets)if(a[key]!=null)arrow[key]=ids.get(a[key]);
  for(const key of arrowGroups)if(a[key])arrow[key]=Array.from(a[key],enemy=>ids.get(enemy));
  return arrow;
}
function unpackArrow(stored,enemies) {
  const arrow={energy:0,hops:0,...stored};
  for(const key of arrowTargets)if(stored[key]!=null)arrow[key]=enemies[stored[key]];
  for(const key of arrowGroups)if(stored[key])arrow[key]=new Set(stored[key].map(i=>enemies[i]));
  return arrow;
}
function captureVoyage() {
  const stage=doorway?'hub':pendingReward?'reward':'battle';
  const data={version:2,savedAt:Date.now(),stage,room:n,seed,rng,health,elapsed,owned,logs,
    sector,route,node:nodeId,crystals,echoCharges,exitsEcho,runEchoes,pilot:p,time:t,facingLeft:pilotFacingLeft};
  if(stage==='hub'){
    data.hall={target:hall.target?.key??null,entering:hall.entering?.key??null,entryTime:hall.entryTime};
  }else if(stage==='reward'){
    data.reward=pendingReward;
    if(encounter)data.encounter=encounter;
  }else{
    data.encounter=encounter;
    data.battle={wave,reserve:waveReserve,mirror,inv,fast,catchStreak,resonanceUntil,hitstopRemaining,enemies:es,shots,arrow:packArrow(),metrics:m,fx,
      wake:arrowWake,bursts:arrowBursts,remainder:frameRemainder,endEffectTime};
  }
  return data;
}
function validVoyage(data) {
  const uint=v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff;
  const between=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const index=(v,length)=>between(v,0,length-1);
  const positive=v=>Number.isFinite(v)&&v>=0;
  const point=v=>v && Number.isFinite(v.x)&&Number.isFinite(v.y);
  const list=(v,limit,valid)=>Array.isArray(v)&&v.length<=limit&&v.every(valid);
  if(!data || data.version!==2 || !positive(data.savedAt) || data.savedAt>8.64e15 ||
    !uint(data.seed) || !uint(data.rng) || !positive(data.time) || !positive(data.elapsed) ||
    !index(data.sector,sectorPlans.length) || !list(data.owned,60,id=>index(id,cards.length)) ||
    !list(data.logs,60,s=>typeof s==='string') || !uint(data.crystals) || !between(data.echoCharges,0,9) ||
    typeof data.exitsEcho!=='boolean' || !uint(data.runEchoes) || !between(data.room,-1,names.length-1) ||
    !point(data.pilot) || typeof data.facingLeft!=='boolean')return false;
  const maxHp=capacity(data.owned);
  if(!between(data.health,1,maxHp) || !between(data.pilot.hp,1,maxHp))return false;
  // The route has to follow the hidden chart, door by door, from the sector entrance.
  const chart=generateChart(data.seed,data.sector);
  if(!list(data.route,chart.nodes.length,(id,i)=>index(id,chart.nodes.length) &&
    (i===0?id===chart.start:chart.nodes[data.route[i-1]].exits.includes(id))))return false;
  const node=data.route.length?chart.nodes[data.route.at(-1)]:null;
  if(data.node!==(node?node.id:null))return false;
  const validEncounter=e=>e && ['battle','elite','challenge','boss','ambush','distress'].includes(e.type) &&
    between(e.layer,1,chart.steps) && (e.affix===null||eliteAffixes.includes(e.affix)) &&
    (e.rule===null||challengeRules.includes(e.rule)) && (e.band===null||index(e.band,bands.length)) &&
    between(e.density,0,12) && Number.isFinite(e.hpScale) && e.hpScale>0 && e.hpScale<=3;
  const validChoice=c=>{
    if(!c || typeof c!=='object')return false;
    switch(c.kind){
      case 'module':return list(c.options,3,id=>index(id,cards.length)) && (c.note===undefined||typeof c.note==='string') &&
        (c.final===undefined||(c.final===true&&node.type==='boss'));
      case 'notice':return typeof c.text==='string';
      case 'shop':return (node.type==='shop'||node.type==='event') && typeof c.healed==='boolean' && (c.merchant===undefined||c.merchant===true) &&
        list(c.stock,3,item=>item && index(item.id,cards.length) && between(item.price,1,20) && typeof item.sold==='boolean');
      case 'repair':case 'prep':return node.type===c.kind;
      case 'upgrade':return c.back===node.type && ['repair','prep'].includes(c.back);
      case 'retune':return c.back==='prep' && node.type==='prep' && (c.from===undefined||index(c.from,cards.length));
      case 'story':return node.type==='event' && index(c.story,eventStories.length);
      case 'ambush':case 'crate':return node.type==='event';
    }
    return false;
  };
  if(data.stage==='hub'){
    const h=data.hall,doors=node?node.exits:['launch'];
    return (node?node.type!=='boss':data.room===-1) && h && [h.target,h.entering].every(key=>key===null||doors.includes(key)) &&
      positive(h.entryTime);
  }
  if(!node)return false;
  if(data.stage==='reward')return validChoice(data.reward) && (data.encounter===undefined||validEncounter(data.encounter));
  if(data.stage!=='battle' || !validEncounter(data.encounter) || !index(data.room,names.length))return false;
  const b=data.battle;
  if(!b || !between(b.wave,1,waves[data.room].length) || typeof b.mirror!=='boolean' ||
    ![b.inv,b.fast,b.remainder,b.endEffectTime].every(positive) || !b.metrics ||
    !['hurt','fire','active','back','passive','returnActive','boosts','breaks'].every(k=>uint(b.metrics[k])) ||
    !Array.isArray(b.enemies) || !b.enemies.every(e=>point(e)&&index(e.type,hpTable.length)&&Number.isFinite(e.hp)&&positive(e.maxHp)&&positive(e.spawn)&&positive(e.next)&&Number.isFinite(e.angle)) ||
    !list(b.shots,256,e=>point(e)&&Number.isFinite(e.angle)&&positive(e.speed)) ||
    !list(b.fx,256,e=>point(e)&&typeof e.msg==='string'&&positive(e.end)) ||
    !list(b.wake,256,e=>point(e)&&Number.isFinite(e.at)&&(e.energy===undefined||between(e.energy,0,maxEnergy))) ||
    !list(b.bursts,24,e=>point(e)&&Number.isFinite(e.at)&&Number.isFinite(e.heading)))return false;
  if(b.reserve!==undefined){
    const member=v=>Array.isArray(v)&&v.length===3&&index(v[0],6)&&
      Number.isFinite(v[1])&&v[1]>=0&&v[1]<=16&&Number.isFinite(v[2])&&v[2]>=0&&v[2]<=10;
    if(!list(b.reserve,4,member))return false;
    if(b.reserve.length && (data.encounter.density<6||!waves[data.room][b.wave-1].support))return false;
  }
  const arrow=b.arrow, enemyId=id=>index(id,b.enemies.length);
  if(!point(arrow) || !['hand','out','wait','back'].includes(arrow.state) ||
    !arrowTargets.every(k=>arrow[k]==null||enemyId(arrow[k])) ||
    !arrowGroups.every(k=>arrow[k]==null||list(arrow[k],b.enemies.length,enemyId)))return false;
  if((arrow.energy!==undefined&&!between(arrow.energy,0,maxEnergy)) ||
    (arrow.hops!==undefined&&!uint(arrow.hops)) ||
    (arrow.resonant!==undefined&&typeof arrow.resonant!=='boolean') ||
    (arrow.catchRemaining!==undefined&&(arrow.state!=='hand'||!positive(arrow.catchRemaining)||arrow.catchRemaining>perfectCatchWindow+1e-9)) ||
    (b.catchStreak!==undefined&&!between(b.catchStreak,0,2)) ||
    (b.resonanceUntil!==undefined&&(!positive(b.resonanceUntil)||b.resonanceUntil>data.time+3+1e-9)) ||
    (b.hitstopRemaining!==undefined&&(!positive(b.hitstopRemaining)||b.hitstopRemaining>.06)))return false;
  if(['out','wait'].includes(arrow.state) && (!Array.isArray(arrow.visited)||!Array.isArray(arrow.chain)))return false;
  if(arrow.state==='back' && (!Array.isArray(arrow.hit)||!Array.isArray(arrow.block)||!positive(arrow.returnRadius)))return false;
  const bend=arrow.bend;
  return bend==null || ([bend.start,bend.near,bend.far,bend.end].every(point) && list(bend.lengths,21,positive) &&
    bend.lengths.length===21 && between(bend.segment,1,20) && positive(bend.traveled));
}

let slotBaseline, saveIssue='', nextAutosave=0;
function readVoyage() {
  let raw;
  try {raw=localStorage.getItem(voyageKey);} catch {return {state:'unavailable'};}
  if(raw===null)return {state:'empty',raw};
  try {
    const data=JSON.parse(raw);
    if(validVoyage(data))return {state:'ready',data,raw};
    if(data && data.version===1)return {state:'legacy',raw};
  } catch {}
  return {state:'invalid',raw};
}
function claimVoyageSlot() {
  try {slotBaseline=localStorage.getItem(voyageKey);} catch {slotBaseline=undefined;}
  saveIssue='';
}
function writeVoyage(remove=false) {
  if(training)return false;
  nextAutosave=t+8;
  if(!remove && (!p || !['hub','play','paused','end'].includes(phase) || (phase==='end'&&!pendingReward)))return false;
  try {
    const current=localStorage.getItem(voyageKey);
    if(current!==(slotBaseline??null)){
      saveIssue='另一页已更新航次，此页的进度无法写入。';return false;
    }
    const raw=remove?null:JSON.stringify(captureVoyage());
    if(remove)localStorage.removeItem(voyageKey);else localStorage.setItem(voyageKey,raw);
    slotBaseline=raw;saveIssue='';return true;
  }catch{
    saveIssue='本次进度未能保存，请检查浏览器的本地存储空间或权限。';return false;
  }
}
function restoreVoyage(slot) {
  if(slot.state!=='ready')return false;
  rememberTraining();
  const data=slot.data;
  slotBaseline=slot.raw;saveIssue='';
  seed=data.seed;rng=data.rng;elapsed=data.elapsed;health=data.health;owned=data.owned;logs=data.logs;
  sector=data.sector;chart=generateChart(seed,sector);route=data.route;nodeId=data.node;
  crystals=data.crystals;echoCharges=data.echoCharges;exitsEcho=data.exitsEcho;runEchoes=data.runEchoes;
  revealed=false;bossPhase=0;encounter=data.encounter??null;
  document.getElementById('records').textContent=logs.join('\n');
  const node=currentNode();
  if(data.stage==='hub'){
    if(!node)enterBase(data);
    else{n=data.room;prepareSceneDeck(node);openExits(data);}
  }else if(data.stage==='reward'){
    n=data.room;resetSceneState();doorway=null;setDoorway([]);
    t=data.time;p=data.pilot;a={...p,state:'hand'};pilotFacingLeft=data.facingLeft;
    prepareSceneDeck(node);updateRoomHud();resizeArcadeSurface();
    phase='end';pendingReward=data.reward;showReward();draw();
  }else{
    n=data.room;resetSceneState();doorway=null;setDoorway([]);
    const b=data.battle;
    t=data.time;p=data.pilot;pilotFacingLeft=data.facingLeft;
    wave=b.wave;waveReserve=b.reserve??[];mirror=b.mirror;inv=b.inv;fast=b.fast;es=b.enemies;shots=b.shots;
    catchStreak=b.catchStreak??0;resonanceUntil=b.resonanceUntil??0;hitstopRemaining=b.hitstopRemaining??0;
    a=unpackArrow(b.arrow,es);m=b.metrics;fx=b.fx;boss=es.find(e=>e.type===8||e.boss)??null;
    arrowWake.push(...b.wake);arrowBursts.push(...b.bursts);endEffectTime=b.endEffectTime;
    prepareRoomDeck(n);updateRoomHud();activateScene();resizeArcadeSurface();
    frameRemainder=b.remainder;
    navigationHint.textContent=hints[n];
    draw();
  }
  renderRouteMap();
  nextAutosave=t+8;
  return true;
}

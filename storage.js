const voyageKey='whistle-arrow.voyage.1', preferencesKey='whistle-arrow.preferences.1';
const preferences={muted:false,volume:100,hints:true};
try {
  preferences.muted=localStorage.getItem('loom-muted')==='1';
  const saved=JSON.parse(localStorage.getItem(preferencesKey));
  if(saved && typeof saved.muted==='boolean')preferences.muted=saved.muted;
  if(saved && Number.isInteger(saved.volume) && saved.volume>=0 && saved.volume<=100)preferences.volume=saved.volume;
  if(saved && typeof saved.hints==='boolean')preferences.hints=saved.hints;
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
  const arrow={...stored};
  for(const key of arrowTargets)if(stored[key]!=null)arrow[key]=enemies[stored[key]];
  for(const key of arrowGroups)if(stored[key])arrow[key]=new Set(stored[key].map(i=>enemies[i]));
  return arrow;
}
function captureVoyage() {
  const stage=n<0?'hub':pendingReward?'reward':'battle';
  const data={version:1,savedAt:Date.now(),stage,room:n,seed,rng,health,elapsed,
    cleared:[...clearedRooms],owned,logs,pilot:p,time:t,facingLeft:pilotFacingLeft};
  if(stage==='hub'){
    data.hall={target:hall.target?.index??null,entering:hall.entering?.index??null,entryTime:hall.entryTime};
  }else{
    data.battle={wave,reserve:waveReserve,mirror,inv,fast,enemies:es,shots,arrow:packArrow(),metrics:m,fx,
      wake:arrowWake,bursts:arrowBursts,remainder:frameRemainder,endEffectTime};
    if(pendingReward)data.reward=pendingReward;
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
  if(!data || data.version!==1 || !positive(data.savedAt) || data.savedAt>8.64e15 ||
    !uint(data.seed) || !uint(data.rng) || !positive(data.time) || !positive(data.elapsed) ||
    !list(data.owned,40,id=>index(id,cards.length)) || !list(data.cleared,coreRoom,id=>index(id,coreRoom)) ||
    new Set(data.cleared).size!==data.cleared.length || !list(data.logs,coreRoom,s=>typeof s==='string') ||
    !point(data.pilot) || typeof data.facingLeft!=='boolean')return false;
  const maxHp=capacity(data.owned);
  if(!between(data.health,1,maxHp) || !between(data.pilot.hp,1,maxHp))return false;
  const available=id=>index(id,names.length)&&!data.cleared.includes(id)&&(id!==coreRoom||data.cleared.length===coreRoom);
  if(data.stage==='hub'){
    const h=data.hall;
    return data.room===-1 && h && [h.target,h.entering].every(id=>id===null||available(id)) && positive(h.entryTime);
  }
  if(!index(data.room,names.length))return false;
  if(data.stage==='reward'){
    if(!data.cleared.includes(data.room) || !data.reward)return false;
    if(data.cleared.length===coreRoom){if(data.reward.kind!=='rest')return false;}
    else if(data.reward.kind!=='module' || !list(data.reward.options,3,id=>index(id,cards.length)) || !data.reward.options.length)return false;
  }else if(data.stage!=='battle' || !available(data.room))return false;
  const b=data.battle;
  if(!b || !between(b.wave,1,waves[data.room].length) || typeof b.mirror!=='boolean' ||
    ![b.inv,b.fast,b.remainder,b.endEffectTime].every(positive) || !b.metrics ||
    !['hurt','fire','active','back','passive','returnActive','boosts','breaks'].every(k=>uint(b.metrics[k])) ||
    !Array.isArray(b.enemies) || !b.enemies.every(e=>point(e)&&index(e.type,hpTable.length)&&Number.isFinite(e.hp)&&positive(e.spawn)&&positive(e.next)&&Number.isFinite(e.angle)) ||
    !list(b.shots,256,e=>point(e)&&Number.isFinite(e.angle)&&positive(e.speed)) ||
    !list(b.fx,256,e=>point(e)&&typeof e.msg==='string'&&positive(e.end)) ||
    !list(b.wake,256,e=>point(e)&&Number.isFinite(e.at)) ||
    !list(b.bursts,24,e=>point(e)&&Number.isFinite(e.at)&&Number.isFinite(e.heading)))return false;
  if(b.reserve!==undefined){
    const member=v=>Array.isArray(v)&&v.length===3&&index(v[0],6)&&
      Number.isFinite(v[1])&&v[1]>=0&&v[1]<=16&&Number.isFinite(v[2])&&v[2]>=0&&v[2]<=10;
    if(!list(b.reserve,4,member))return false;
    if(b.reserve.length && (data.stage!=='battle'||data.cleared.length<6||!waves[data.room][b.wave-1].support))return false;
  }
  const arrow=b.arrow, enemyId=id=>index(id,b.enemies.length);
  if(!point(arrow) || !['hand','out','wait','back'].includes(arrow.state) ||
    !arrowTargets.every(k=>arrow[k]==null||enemyId(arrow[k])) ||
    !arrowGroups.every(k=>arrow[k]==null||list(arrow[k],b.enemies.length,enemyId)))return false;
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
  } catch {}
  return {state:'invalid',raw};
}
function claimVoyageSlot() {
  try {slotBaseline=localStorage.getItem(voyageKey);} catch {slotBaseline=undefined;}
  saveIssue='';
}
function writeVoyage(remove=false) {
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
  const data=slot.data;
  slotBaseline=slot.raw;saveIssue='';
  seed=data.seed;rng=data.rng;elapsed=data.elapsed;health=data.health;owned=data.owned;logs=data.logs;
  clearedRooms.clear();for(const room of data.cleared)clearedRooms.add(room);
  document.getElementById('records').textContent=logs.join('\n');
  if(data.stage==='hub')enterHub(data);
  else{
    n=data.room;resetSceneState();
    const b=data.battle;
    t=data.time;p=data.pilot;pilotFacingLeft=data.facingLeft;
    wave=b.wave;waveReserve=b.reserve??[];mirror=b.mirror;inv=b.inv;fast=b.fast;es=b.enemies;shots=b.shots;
    a=unpackArrow(b.arrow,es);m=b.metrics;fx=b.fx;boss=es.find(e=>e.type===8);
    arrowWake.push(...b.wake);arrowBursts.push(...b.bursts);endEffectTime=b.endEffectTime;
    prepareRoomDeck(n);updateRoomHud();activateScene();resizeArcadeSurface();
    frameRemainder=b.remainder;
    navigationHint.textContent=hints[n];
    if(data.stage==='reward'){phase='end';pendingReward=data.reward;showReward();}
    draw(phase==='end'?t+endEffectTime:t);
  }
  nextAutosave=t+8;
  return true;
}

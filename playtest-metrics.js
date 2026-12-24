// The journal export and optional same-origin upload share the same local records.
// Independent records let two tabs save different runs or training attempts without overwriting each other.
const samplePrefix=progressPrefix+'sample.1.';
const trialBuild='2026-12-24.5';
const trialSchema='2026-12-24.2';
const trialDetailBuild='2026-12-21.3';
const trialBonusBuild='2026-12-16.5';
const trialImpactBuild='2026-12-15.3';
const trialRefitBuild='2026-12-15.1';
const trialActionBuild='2026-12-14.1';
const trialBuildOrder=new Intl.Collator('en',{numeric:true});
function trialBuildAtLeast(build,release){
  return typeof build==='string' && /^\d{4}-\d{2}-\d{2}\.\d+$/.test(build) && trialBuildOrder.compare(build,release)>=0;
}
function usesLegacyPiercingTip(){
  return trialMode==='random' && trialDraft!==null && !trialBuildAtLeast(trialDraft.build,'2026-12-10.1');
}
const unsavedSample=new Map();
let lastSampleDay;

// Count volleys, including twins as one cast. A volley can offer both kinds at different times.
const nearRecallWindow=1,multiRecallWindow=2;
const tideCueStages=['offered','taken','hit'];
// Input can advance the simulation between frames. Count the cue the player actually saw.
const visibleTideCues=new WeakSet();
// A prompt is counted once per volley. Only the last rendered frame tells us
// whether it was still on screen when the player released the arrow.
let visibleSweepArrow=null;
function showTrialSweep(){
  const cue=m.recallWindows?.cue;
  if(!cue)return;
  visibleSweepArrow=a;
  if(!a.sweepCue){a.sweepCue='shown';cue.shown++;}
}
function releaseTrialSweep(){
  if(visibleSweepArrow!==a || a.sweepCue!=='shown' || !preferences.hints)return;
  a.sweepCue='released';m.recallWindows.cue.released++;
}
function recordTrialReturn(second){
  if(m.effectiveRecalls===undefined || a.recallKind!=='active')return;
  if(!a.effectiveRecall){a.effectiveRecall=true;m.effectiveRecalls++;}
  if(second && a.sweepCue==='released'){
    a.sweepCue='hit';m.recallWindows.cue.hit++;
  }
}
function measureTrialCombat(){
  if(m.effectiveRecalls===undefined)return;
  return {active:m.active,effective:m.effectiveRecalls,damage:m.returnDamage??0,kills:m.returnKills??0,
    ...(bossRulesVersion>=23 && sweepBonusEnabled()?{closeReturns:m.closeReturns??0}:{}),
    ...(m.closeBonus?{closeBonus:{...m.closeBonus}}:{}),
    sweeps:m.sweeps??0,finals:Object.fromEntries(Object.entries(m.finals??{}).map(([id,row])=>[id,row.damage]))};
}
function validTrialCombat(row){
  const count=n=>Number.isSafeInteger(n) && n>=0;
  const damage=n=>Number.isFinite(n) && n>=0 && n<=1e9;
  return row && [row.active,row.effective,row.sweeps,row.kills].every(count) &&
    row.effective<=row.active && row.sweeps<=row.effective && damage(row.damage) &&
    (row.closeReturns===undefined || (count(row.closeReturns) && row.closeReturns<=row.effective)) &&
    validCloseBonus(row.closeBonus,row.closeReturns,row.damage,row.kills) &&
    row.finals && typeof row.finals==='object' && !Array.isArray(row.finals) &&
    Object.entries(row.finals).every(([id,n])=>Object.hasOwn(finaleCards,id) && damage(n));
}
function recordTideCue(arrow,stage){
  const counts=m.recallWindows?.tide;
  if(!counts)return;
  const step=tideCueStages.indexOf(stage);
  if(tideCueStages.indexOf(arrow.tideCue)!==step-1)return;
  // A twin volley can show two lines. Each stage counts once, and the guided arrow must hit.
  if(![a,twinArrow].some(f=>f && tideCueStages.indexOf(f.tideCue)>=step))counts[stage]++;
  arrow.tideCue=stage;
}
function newRecallWindows(room,layer){
  const counts=()=>({any:0,near:0,multi:0});
  return {sector:planFor(sector).name,room,layer,casts:0,offered:counts(),taken:counts(),hit:counts()};
}
function validRecallWindows(row){
  const count=n=>Number.isSafeInteger(n) && n>=0;
  if(!row || ![row.sector,row.room].every(name=>typeof name==='string' && name.length>0 && name.length<=64) ||
    !count(row.layer) || row.layer<1 || !count(row.casts))return false;
  let previous={any:row.casts,near:row.casts,multi:row.casts};
  for(const current of [row.offered,row.taken,row.hit]){
    if(!current || !['any','near','multi'].every(k=>count(current[k]) && current[k]<=previous[k]) ||
      Math.max(current.near,current.multi)>current.any || current.any>current.near+current.multi)return false;
    previous=current;
  }
  const cue=row.cue;
  if(cue!==undefined && (!cue || ![cue.shown,cue.released,cue.hit].every(count) ||
    cue.hit>cue.released || cue.released>cue.shown || cue.shown>row.casts))return false;
  const tide=row.tide;
  return tide===undefined || (tide && tideCueStages.every(k=>count(tide[k])) &&
    tide.hit<=tide.taken && tide.taken<=tide.offered && tide.offered<=row.casts);
}
function countRecallWindow(counts,previous,mask){
  if(mask && !previous)counts.any++;
  if((mask & nearRecallWindow) && !(previous & nearRecallWindow))counts.near++;
  if((mask & multiRecallWindow) && !(previous & multiRecallWindow))counts.multi++;
  return previous | mask;
}
// Rendering the hint must not increment simulation-based opportunity counts.
function recallOpportunity(flights){
  if(has(18) || !flights.some(f=>f.state==='out' && f.hops>0))return null;
  const targets=new Set(),near=new Set(),standing=live(),radius=recallRadius();
  const wall=mirrorWallAt(t,wallArrowMargin);
  for(const flight of flights){
    if(!['out','wait','held'].includes(flight.state))continue;
    const path=wall?mirrorRecallPreview(flight):[flight,p];
    for(const e of standing){
      if(e.prism || inertRigPart(e) || tetherProtected(e) || (e.type===carrierType && !flight.visited?.has(e)) ||
        (e.type!==regentType && e.shieldUntil>t) || !mirrorGuideHits(e,path,radius,flight))continue;
      targets.add(e);
      if(closeRecallTarget(e))near.add(e);
    }
  }
  const mask=(near.size?nearRecallWindow:0) | (targets.size>=2?multiRecallWindow:0);
  return mask?{mask,targets,near}:null;
}
function observeRecallWindow(flights,released=false){
  if(a.observedWindows===undefined)return 0;
  const opportunity=recallOpportunity(flights);
  if(!opportunity)return 0;
  const {mask,targets,near}=opportunity;
  const stats=m.recallWindows;
  a.observedWindows=countRecallWindow(stats.offered,a.observedWindows,mask);
  if(released && !a.windowTargets){
    countRecallWindow(stats.taken,0,mask);
    a.windowTargets=targets;a.windowThreats=near;
    for(const flight of flights)flight.sampledReturn=true;
  }
  return mask;
}
function sampleFlightWindows(){
  if(a.observedWindows===undefined || a.observedWindows===(nearRecallWindow|multiRecallWindow) ||
    (a.state!=='out' && twinArrow?.state!=='out') || t<(a.nextWindowSample??0))return;
  a.nextWindowSample=t+.05;
  observeRecallWindow(twinArrow?[a,twinArrow]:[a]);
}
function recordWindowHit(enemy,flight){
  if(!flight.sampledReturn || !a.windowTargets?.has(enemy))return;
  let mask=a.windowThreats.has(enemy)?nearRecallWindow:0;
  if(a.firstWindowHit && a.firstWindowHit!==enemy)mask|=multiRecallWindow;
  a.firstWindowHit??=enemy;
  a.hitWindows=countRecallWindow(m.recallWindows.hit,a.hitWindows??0,mask);
}

function sampleDay(at){
  const date=new Date(at);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function sampleValue(key){
  if(unsavedSample.has(key))return unsavedSample.get(key);
  try{return JSON.parse(localStorage.getItem(samplePrefix+key));}catch{return null;}
}
function storeSample(key,value){
  try{localStorage.setItem(samplePrefix+key,JSON.stringify(value));unsavedSample.delete(key);return true;}
  catch{unsavedSample.set(key,value);return false;}
}
function visitRandomTrial(){
  if(trialMode!=='random' || document.hidden)return;
  const day=sampleDay(Date.now());
  if(day!==lastSampleDay){lastSampleDay=day;storeSample('day.'+trialBuild+'.'+day,{build:trialBuild,day});queueTrialUpload(true);}
}
function startTrainingSample(practice){
  if(trialMode!=='random')return null;
  const attempt={id:newLocalId(),build:trialBuild,practice,startedAt:Date.now(),endedAt:null,result:null};
  storeSample('training.'+attempt.id,attempt);
  queueTrialUpload();
  return attempt;
}
function recordTrainingStep(step,retry=false,passed=false){
  const attempt=training?.sample;
  if(!attempt || attempt.endedAt!==null)return;
  const steps=attempt.steps??=[];
  // A direct jump has no observations for the intervening lessons. Keep the
  // attempt result without inventing completions or zero-duration passes.
  if(!Number.isInteger(step) || step<0 || step>3 || step>steps.length || step<steps.length-1){
    delete attempt.steps;return;
  }
  const entering=step===steps.length;
  if(entering){
    if(step)steps[step-1].passed=true;
    steps.push({ms:0,retries:0,passed:false});
  }
  // Simulation time excludes pauses and hidden tabs. Only persist on a milestone.
  const current=steps[step],total=Math.round(t*1000);
  const index=entering && step>0?step-1:step;
  const prior=steps.slice(0,index).reduce((sum,row)=>sum+row.ms,0);
  steps[index].ms=Math.max(0,total-prior);
  if(retry)current.retries++;
  if(passed){current.passed=true;return;} // finishTrainingSample commits the result with the final step.
  storeSample('training.'+attempt.id,attempt);
  queueTrialUpload();
}
function finishTrainingSample(attempt,result){
  if(!attempt || attempt.endedAt!==null)return;
  recordTrainingStep(training.step,false,result==='completed');
  attempt.endedAt=Date.now();attempt.result=result;
  storeSample('training.'+attempt.id,attempt);
  autoSaveTrialJson();
  queueTrialUpload(true);
}
function markTrialReplaced(slot){
  if(trialMode!=='random' || slot.state!=='ready' || slot.raw===slotBaseline || !slotBaseline)return;
  const key='run.'+slot.data.voyageId,run=sampleValue(key);
  if(!run?.activity || run.endedAt!==null)return;
  run.activity.state='replaced';
  storeSample(key,run);queueTrialUpload(true);
}
function storeTrialRun(won,leaving=false){
  if(trialMode!=='random' || !trialDraft?.startedAt)return;
  const key='run.'+voyageId;
  if(sampleValue(key)?.endedAt!=null)return;
  const recalls={active:0,passive:0,system:0};
  const rooms=trialDraft.doors.flatMap(door=>door.battle?.recalls?[door.battle.recalls]:[]);
  if(!doorway && (phase==='play' || phase==='paused') && !trialArrival()?.battle)rooms.push(m);
  for(const room of rooms)for(const kind of Object.keys(recalls))recalls[kind]+=room[kind]??0;
  const {optional,taken}=trialForkCounts(trialDraft.doors);
  const {legendBeforeBoss,available,picked}=trialOfferStats();
  const fighting=!doorway && (phase==='play' || phase==='paused')?trialArrival():null;
  const doors=trialDraft.doors.map(door=>{
    const {sector,layer,hp,options,chosen,battle,after,crystals,echoes}=door;
    const windows=battle?.recallWindows??(door===fighting?m.recallWindows:null);
    const combat=battle?.combat??(door===fighting && !battle?measureTrialCombat():null);
    const bossDoor=options.some(o=>o.key===chosen && o.kind==='boss');
    const room=(bossDoor && (door.room || battle?.bossMechanic?.name)) || windows?.room || door.room;
    return {sector:planFor(sector).name,layer,hp,entryCrystals:crystals,options:options.map(o=>({kind:nodeKinds[o.kind].label,threat:o.threat,
        ...(o.overload?{overload:true}:{}),
        ...(bossRulesVersion>=22 && o.affix?{affix:o.affix}:{}),
        ...(o.formation?{formation:o.formation}:{}),...(o.special?{special:o.special}:{})})),
      ...(door.forecast?{forecast:door.forecast,detail:door.detail}:{}),
      ...(door.wait!==undefined?{wait:door.wait}:bossRulesVersion>=22 && doorway?.kind==='exits' &&
        door===trialDraft.doors.at(-1) && door.chosen===null && options.length>1?{wait:Number(t.toFixed(2))}:{}),
      ...(door.reserved && after?{reserved:true}:{}),...(door.hold?{hold:door.hold}:{}),
      chosen:chosen===null?null:options.findIndex(o=>o.key===chosen),
      ...(room?{room}:{}),...(bossDoor?{bossBuild:door.build.map(id=>moduleCatalog[id].name)}:{}),
      ...(door.shopAffordable!==undefined?{shopAffordable:door.shopAffordable}:{}),
      ...(door.prepOffer?{prepOffer:{...door.prepOffer}}:{}),
      ...(door.relicOffer?{relicOffer:door.relicOffer}:{}),
      ...(door.relayAwakening?{relayAwakening:door.relayAwakening}:{}),
      ...(door.retune?{retune:{from:moduleCatalog[door.retune.from].name,to:moduleCatalog[door.retune.to].name}}:{}),
      ...(door===fighting && !battle && m.core?.salvo?{pendingSalvo:true}:{}),
      ...(door.purchases?{purchases:door.purchases.map(({module,...item})=>module===undefined?item:{...item,module:moduleCatalog[module].name})}:{}),
      ...(door.purchasesPartial?{purchasesPartial:true}:{}),
      ...(door.freeRefit?{freeRefit:door.freeRefit}:{}),
      ...(door.refitStages?{refitStages:door.refitStages}:{}),
      ...(door.refitShelf?{refitShelf:door.refitShelf}:{}),
      ...(door.formed?{formed:door.formed}:{}),...(combat?{combat}:{}),
      battle:battle && {won:battle.won,hurt:battle.hurt,seconds:battle.seconds,reward:battle.reward,
        ...(battle.outcome?{outcome:battle.outcome}:{}),
        phase:battle.phase,fatal:battle.fatal,refitUses:battle.refitUses,refitStats:battle.refitStats,
        ...(battle.finalHits?{finalHits:battle.finalHits}:{}),
        ...(battle.core?{core:battle.core}:{}),...(battle.sortie?{sortie:battle.sortie}:{}),
        ...(battle.tactics?{tactics:battle.tactics}:{}),
        ...(battle.bossMechanic?{bossMechanic:battle.bossMechanic}:{})},
      ...(windows?{recallWindows:windows}:{}),
      after:after && {hp:after.hp,crystals:after.crystals-crystals,echoes:after.echoes-echoes,
        gained:after.gained.map(id=>moduleCatalog[id].name),
        ...(bossRulesVersion>=28?{removed:after.removed.map(id=>moduleCatalog[id].name),
          upgrades:after.gained.filter((id,i,ids)=>door.build.includes(id) || ids.indexOf(id)<i).length}:{})}};
  });
  const names=ids=>ids.map(id=>moduleCatalog[id].name);
  const offers=trialDraft.offers.map(row=>({sector:row.sector,layer:row.layer,source:row.source,closed:row.closed,
    offered:names(row.offered),available:names(row.available),picked:names(row.picked)}));
  const uses=voyageStats.uses && Object.entries(voyageStats.uses).map(([id,count])=>({name:moduleCatalog[id].name,count}));
  const stage=typeof won==='boolean'?'settled':doorway?doorway.kind==='base'?'base':'door':fighting?'battle':'reward';
  const activity={stage,state:stage==='settled'?'settled':leaving?'saved':'active',
    resumes:trialDraft.resumes??0,leaves:trialDraft.leaves??0};
  storeSample(key,{id:voyageId,build:trialDraft.build??null,bossRulesVersion,seed,silenceLevel,arrow:voyageArrow,form:voyageForm,startedAt:trialDraft.startedAt,endedAt:typeof won==='boolean'?Date.now():null,
    offers,offersPartial:trialDraft.partial,uses,refit:refits[rewardHistory.refit]?.[0],
    ...(bossRulesVersion>=22?{activity}:{}),
    ...(bossRulesVersion>=28 && trialBuildAtLeast(trialDraft.build,'2026-12-23.4')?{relicTracked:true}:{}),
    ...(bossRulesVersion>=25?{activeSeconds:Math.round(voyageStats.activeSeconds??0),
      evolutions:(rewardHistory.evolutions??[]).map(id=>evolutionInfo(id)[0]),fusion:fusionNames[rewardHistory.fusion]??null}:{}),
    ...(voyageStats.evolutionStats?{evolutionStats:voyageStats.evolutionStats}:{}),
    ...(bossRulesVersion>=9?{guided:!!voyageStats.guided}:{}),
    ...(typeof won==='boolean'?{finalBuild:names(owned),...(rewardHistory.relics?{relics:relicProgress(rewardHistory.relics)}:{}),bands:leadingBands(owned),completed:won && sector===finaleSector && currentNode()?.type==='boss'}:{}),
    launchedAt:trialDraft.launchedAt,doors,doorsPartial:trialDraft.doorsPartial,
    won:won??null,recalls,choices:{legendBeforeBoss,dualAvailable:available,dualPicked:picked,threatOffered:optional,threatTaken:taken}});
  if(typeof won==='boolean')autoSaveTrialJson(voyageId);
  queueTrialUpload(leaving || typeof won==='boolean');
}
function leadingBands(ids){
  const distinct=[...new Set(ids)];
  const scores=moduleRoots.map(root=>distinct.filter(id=>moduleCatalog[id].roots.includes(root)).length);
  const peak=Math.max(...scores);
  return moduleRoots.filter((root,i)=>peak && scores[i]===peak).map(id=>moduleCatalog[id].name);
}
function recordDrill(session,won){
  if(trialMode!=='random' || sampleValue('record-drills')!==true)return;
  if(won===undefined){
    session.drill={id:newLocalId(),room:bossTitle(session.room),build:trialBuild,startedAt:Date.now(),endedAt:null,won:null};
  }else if(session.drill && session.drill.won===null){
    Object.assign(session.drill,{endedAt:Date.now(),won});
  }else return;
  storeSample('drill.'+session.drill.id,session.drill);
  queueTrialUpload(true);
}
function randomTrialSample(){
  let playerId=sampleValue('player');
  if(!playerId){playerId=newLocalId();storeSample('player',playerId);}
  const keys=new Set(unsavedSample.keys());
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(samplePrefix))keys.add(key.slice(samplePrefix.length));
    }
  }catch{}
  const records=prefix=>Array.from(keys).filter(key=>key.startsWith(prefix)).map(sampleValue).filter(Boolean);
  const byStart=(a,b)=>a.startedAt-b.startedAt || a.id.localeCompare(b.id);
  const exportedAt=Date.now();
  const visits=records('day.').map(v=>typeof v==='string'?{build:null,day:v}:v).sort((a,b)=>a.day.localeCompare(b.day));
  return {format:'whistle-arrow-random-v2',build:trialBuild,playerId,exportedAt,exportDay:sampleDay(exportedAt),
    utcOffsetMinutes:-new Date(exportedAt).getTimezoneOffset(),
    visits,training:records('training.').sort(byStart),drills:records('drill.').sort(byStart),
    runs:records('run.').sort(byStart),doorAnswers:records('answer.')};
}
const sampleExport=document.getElementById('journal-sample');
const savedSampleButton=document.getElementById('journal-saved-sample');
const sampleJsonStatus=document.getElementById('trial-json-status');
const sampleJsonOption=document.getElementById('option-trial-json');
const autoJsonKey='auto-json',pendingJsonKey='json-pending';
let sampleFileDatabase;

// The cumulative JSON uses a separate store so it cannot consume the voyage slot's localStorage quota.
function openSampleFiles(){
  if(!sampleFileDatabase){
    sampleFileDatabase=new Promise((resolve,reject)=>{
      const open=indexedDB.open(samplePrefix+'files',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('files');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result;
        db.onversionchange=()=>{sampleFileDatabase=null;db.close();};
        db.onclose=()=>{sampleFileDatabase=null;};
        resolve(db);
      };
    }).catch(error=>{sampleFileDatabase=null;throw error;});
  }
  return sampleFileDatabase;
}
async function latestTrialJson(update=false){
  const db=await openSampleFiles();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files',update?'readwrite':'readonly'),files=tx.objectStore('files');
    let text;
    if(update){
      // Read the live records after taking the write lock, even if another tab has just settled.
      files.getKey('latest.json').onsuccess=()=>{
        if(sampleValue(autoJsonKey)===false)return;
        text=JSON.stringify(randomTrialSample(),null,2);
        files.put(text,'latest.json');
      };
    }else{
      const read=files.get('latest.json');
      read.onsuccess=()=>{text=read.result;};
    }
    tx.oncomplete=()=>resolve(text);
    tx.onabort=()=>reject(tx.error);
  });
}
function downloadSampleJson(sample,text,suffix=''){
  downloadReportText('哨箭-随机试玩-'+sample.build+'-'+sample.playerId+suffix+'.json',text);
}
function autoSaveTrialJson(endedRunId){
  if(trialMode!=='random' || sampleValue(autoJsonKey)===false)return;
  // A closing tab can lose an IndexedDB transaction. Keep a receipt until this write commits.
  const pending=newLocalId();
  storeSample(pendingJsonKey,pending);
  sampleJsonStatus.textContent='';
  latestTrialJson(true).then(text=>{
    if(!text)return;
    savedSampleButton.hidden=false;
    if(sampleValue(pendingJsonKey)===pending)storeSample(pendingJsonKey,null);
  }).catch(()=>{sampleJsonStatus.textContent='浏览器未能保存这份 JSON，可用「导出本机随机试玩数据」下载当前记录。';});
  // Online players keep the local backup without a download prompt after every run.
  if(endedRunId && (!trialUploadActive() || uploadFailed || uploadProblem)){
    try{
      const sample=randomTrialSample();
      downloadSampleJson(sample,JSON.stringify(sample,null,2),'-'+endedRunId);
    }catch{sampleJsonStatus.textContent='未能下载结算 JSON，可用「导出本机随机试玩数据」重试。';}
  }
}
async function refreshSavedSample(){
  try{savedSampleButton.hidden=!(await latestTrialJson());}
  catch{savedSampleButton.hidden=true;}
}

// Static and offline copies keep the same export locally. A collector must identify itself first.
const uploadKey='auto-upload';
const uploadOption=document.getElementById('option-trial-upload');
const uploadNote=document.getElementById('trial-upload-note');
let sendTrialUpload=null;
let uploadDirty=false,uploadTimer=0,uploadedAt=0,uploadFailed=false,uploadReady=false;
let uploadAttempt=0,lastUploadResult=0,collectorOutdated=false,uploadProblem='';
let discoveryTimer=0,discovering=false;

async function requestTrialCollector(url,options){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{return await fetch(url,{mode:'same-origin',redirect:'error',...options,signal:controller.signal});}
  finally{clearTimeout(timer);}
}

async function connectTrialCollector(){
  const url=uploadOption.dataset.collector;
  if(!url || !/^https?:$/.test(location.protocol) || sendTrialUpload || discovering)return;
  clearTimeout(discoveryTimer);discovering=true;
  const identified=response=>response.ok && response.headers.get('X-Playtest-Collector')==='1';
  try{
    const response=await requestTrialCollector(url,{method:'HEAD',cache:'no-store'});
    if(response.status>=500 || response.status===429)throw Error('unavailable');
    if(!identified(response) || sendTrialUpload)return;
    if(!trialBuildAtLeast(response.headers.get('X-Playtest-Schema'),trialSchema)){
      collectorOutdated=true;showUploadNote();return;
    }
  }catch{
    discoveryTimer=setTimeout(connectTrialCollector,60000);
    return;
  }finally{discovering=false;}
  sendTrialUpload=(text,closing)=>sendTrialChunks(text,closing,options=>{
    if(!trialUploadActive())throw Error('disabled');
    return requestTrialCollector(url,{method:'POST',...options});
  });
  showUploadNote();
  queueTrialUpload(true);
}

function trialUploadActive(){
  return trialMode==='random' && Boolean(sendTrialUpload) && sampleValue(uploadKey)!==false;
}
function queueTrialUpload(urgent=false){
  if(!trialUploadActive())return;
  uploadDirty=true;
  if(!uploadReady || (uploadTimer && !urgent))return;
  clearTimeout(uploadTimer);
  // Autosaves arrive every few seconds. Ordinary progress goes out at most once a minute.
  uploadTimer=setTimeout(flushTrialUpload,urgent?0:Math.max(0,uploadedAt+60000-Date.now()));
}
function flushTrialUpload(closing=false){
  clearTimeout(uploadTimer);uploadTimer=0;
  if(!uploadDirty || !trialUploadActive())return;
  uploadDirty=false;
  let text;
  try{text=JSON.stringify(randomTrialSample());}catch{return;}
  const sentAt=Date.now(),attempt=++uploadAttempt;
  return sendTrialUpload(text,closing).then(ok=>{
    if(!ok)throw Error('rejected');
    uploadedAt=Math.max(uploadedAt,sentAt);
    if(attempt>=lastUploadResult){lastUploadResult=attempt;uploadFailed=false;uploadProblem='';}
  }).catch(error=>{
    if(attempt<lastUploadResult)return;
    lastUploadResult=attempt;
    uploadProblem=({400:'数据校验未通过',413:'记录超过提交上限',507:'收集空间已满'})[error.status]??'';
    if(uploadProblem)return;
    uploadFailed=true;uploadDirty=true;
    // A hidden tab can stay open after its closing request failed.
    if(!uploadTimer && trialUploadActive())uploadTimer=setTimeout(flushTrialUpload,120000);
  }).finally(showUploadNote);
}
function trialUploadStatus(){
  if(collectorOutdated && !sendTrialUpload)return '收集服务版本较旧，记录保存在本机。请从航海日志导出 JSON。';
  if(!sendTrialUpload)return '记录保存在本机，可从航海日志导出 JSON。';
  if(!trialUploadActive())return '自动提交已关闭，可从航海日志导出 JSON。';
  const last=uploadedAt?'最近成功提交于 '+new Date(uploadedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})+'。':'';
  if(uploadProblem)return uploadProblem+'，请从航海日志导出 JSON。'+last;
  if(uploadFailed)return '上次提交未成功，将重试。也可导出 JSON。'+last;
  return last || '已连接试玩收集服务，等待首次提交。';
}
function showUploadNote(){
  uploadNote.hidden=trialMode!=='random';
  if(uploadNote.hidden)return;
  uploadOption.parentElement.hidden=!sendTrialUpload;
  uploadNote.textContent=trialUploadStatus()+(trialUploadActive()?' 自动提交可在「设置」关闭。':'');
  if(uploadReady && phase==='menu' && !homeView.hidden)refreshHome();
}
if(trialMode==='random'){
  sampleExport.hidden=false;
  sampleJsonOption.parentElement.hidden=false;
  sampleJsonOption.onchange=()=>{
    const persisted=storeSample(autoJsonKey,sampleJsonOption.checked);
    if(!sampleJsonOption.checked)storeSample(pendingJsonKey,null);
    document.getElementById('options-status').textContent=persisted?'':'设置已应用，本机未能保存。';
  };
  window.addEventListener('storage',event=>{
    if(event.key===samplePrefix+autoJsonKey || event.key===null)sampleJsonOption.checked=sampleValue(autoJsonKey)!==false;
  });
  savedSampleButton.onclick=async()=>{
    try{
      const text=await latestTrialJson();
      if(text){downloadSampleJson(JSON.parse(text),text,'-上次存档');return;}
    }catch{}
    sampleJsonStatus.textContent='未能读取上次自动保存的 JSON，可导出当前记录。';
  };
  document.getElementById('journal-feedback').hidden=false;
  document.getElementById('trial-build').textContent=trialBuild;
  const drillOption=document.getElementById('option-drills');
  drillOption.parentElement.hidden=false;
  drillOption.checked=sampleValue('record-drills')===true;
  drillOption.onchange=()=>storeSample('record-drills',drillOption.checked);
  window.addEventListener('storage',e=>{
    if(!e.key || e.key===samplePrefix+'record-drills')drillOption.checked=sampleValue('record-drills')===true;
  });
  const answer=document.getElementById('door-reason'),rating=document.getElementById('door-rating');
  answer.value=sampleValue('answer.'+trialBuild)?.text??'';
  rating.value=sampleValue('answer.'+trialBuild)?.agreement??'';
  answer.oninput=rating.onchange=()=>{
    storeSample('answer.'+trialBuild,{build:trialBuild,text:answer.value.slice(0,answer.maxLength),
      ...(rating.value?{agreement:Number(rating.value)}:{})});
    queueTrialUpload();
  };
  sampleExport.onclick=()=>withEchoLock(()=>{
    const sample=randomTrialSample();
    downloadSampleJson(sample,JSON.stringify(sample,null,2));
    queueTrialUpload(true);
  });
  window.addEventListener('pageshow',visitRandomTrial);
  document.addEventListener('visibilitychange',visitRandomTrial);
  visitRandomTrial();
  if(sampleValue(pendingJsonKey))autoSaveTrialJson();
  uploadOption.checked=sampleValue(uploadKey)!==false;
  uploadOption.onchange=()=>{
    const persisted=storeSample(uploadKey,uploadOption.checked);
    document.getElementById('options-status').textContent=persisted?'':'设置已应用，本机未能保存。';
    queueTrialUpload(true);
    showUploadNote();
  };
  window.addEventListener('storage',event=>{
    if(event.key!==samplePrefix+uploadKey && event.key!==null)return;
    uploadOption.checked=sampleValue(uploadKey)!==false;
    showUploadNote();
  });
  showUploadNote();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushTrialUpload(true);});
  window.addEventListener('load',()=>{uploadReady=true;connectTrialCollector();});
  window.addEventListener('online',()=>{
    if(!sendTrialUpload)connectTrialCollector();
    else if(uploadDirty)queueTrialUpload(true);
  });
}

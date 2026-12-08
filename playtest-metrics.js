// Random-playtest measurements stay in this browser and can be exported from the journal.
// Independent records let two tabs save different runs or training attempts without overwriting each other.
const samplePrefix=progressPrefix+'sample.1.';
const trialBuild='2026-12-07.4';
const unsavedSample=new Map();
let lastSampleDay;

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
function finishTrainingSample(attempt,result){
  if(!attempt || attempt.endedAt!==null)return;
  attempt.endedAt=Date.now();attempt.result=result;
  storeSample('training.'+attempt.id,attempt);
  autoSaveTrialJson();
  queueTrialUpload(true);
}
function storeTrialRun(won){
  if(trialMode!=='random' || !trialDraft?.startedAt)return;
  const key='run.'+voyageId;
  if(sampleValue(key)?.endedAt!=null)return;
  const recalls={active:0,passive:0,system:0};
  const rooms=trialDraft.doors.flatMap(door=>door.battle?.recalls?[door.battle.recalls]:[]);
  if(!doorway && (phase==='play' || phase==='paused') && !trialArrival()?.battle)rooms.push(m);
  for(const room of rooms)for(const kind of Object.keys(recalls))recalls[kind]+=room[kind]??0;
  const {optional,taken}=trialForkCounts(trialDraft.doors);
  const {legendBeforeBoss,available,picked}=trialOfferStats();
  const doors=trialDraft.doors.map(({sector,layer,hp,options,chosen,battle,after,crystals,echoes})=>({
    sector:sectorPlans[sector].name,layer,hp,options:options.map(o=>({kind:nodeKinds[o.kind].label,threat:o.threat})),
    chosen:chosen===null?null:options.findIndex(o=>o.key===chosen),
    battle:battle && {won:battle.won,hurt:battle.hurt,seconds:battle.seconds,reward:battle.reward},
    after:after && {hp:after.hp,crystals:after.crystals-crystals,echoes:after.echoes-echoes,
      gained:after.gained.map(id=>moduleCatalog[id].name)}
  }));
  storeSample(key,{id:voyageId,build:trialDraft.build??null,seed,silenceLevel,arrow:voyageArrow,form:voyageForm,startedAt:trialDraft.startedAt,endedAt:typeof won==='boolean'?Date.now():null,
    doors,doorsPartial:trialDraft.doorsPartial,
    won:won??null,recalls,choices:{legendBeforeBoss,dualAvailable:available,dualPicked:picked,threatOffered:optional,threatTaken:taken}});
  if(typeof won==='boolean')autoSaveTrialJson(voyageId);
  queueTrialUpload(typeof won==='boolean');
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
    visits,training:records('training.').sort(byStart),runs:records('run.').sort(byStart),doorAnswers:records('answer.')};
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
  if(endedRunId){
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

// Online random trials also send the same cumulative export to the organizer's collector.
// The regression page replaces the sender. The first copy waits until every script has loaded.
const uploadKey='auto-upload';
const uploadOption=document.getElementById('option-trial-upload');
const uploadNote=document.getElementById('trial-upload-note');
let sendTrialUpload=/^https?:$/.test(location.protocol)?(text,closing)=>fetch('api/playtest',{method:'POST',
  headers:{'Content-Type':'application/json'},body:text,keepalive:closing && new Blob([text]).size<60000}).then(response=>response.ok):null;
let uploadDirty=false,uploadTimer=0,uploadedAt=0,uploadFailed=false,uploadReady=false;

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
  const sentAt=Date.now();
  sendTrialUpload(text,closing).then(ok=>{
    if(!ok)throw Error('rejected');
    uploadedAt=sentAt;uploadFailed=false;
  }).catch(()=>{
    uploadFailed=true;uploadDirty=true;
    if(!closing && !uploadTimer)uploadTimer=setTimeout(flushTrialUpload,120000);
  }).finally(showUploadNote);
}
function showUploadNote(){
  uploadNote.hidden=trialMode!=='random' || !sendTrialUpload;
  if(uploadNote.hidden)return;
  const time=uploadedAt?'最近一次提交于 '+new Date(uploadedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})+'。':'';
  uploadNote.textContent=sampleValue(uploadKey)===false?'已关闭自动提交。可在「设置」重新打开，或导出 JSON 交给组织者。':
    '在线试玩会把本机随机试玩记录自动提交给组织者，不含姓名和设备信息，可在「设置」关闭。'+(uploadFailed?'上次提交未成功，稍后会重试。':time);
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
  const answer=document.getElementById('door-reason');
  answer.value=sampleValue('answer.'+trialBuild)?.text??'';
  answer.oninput=()=>{
    storeSample('answer.'+trialBuild,{build:trialBuild,text:answer.value.slice(0,answer.maxLength)});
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
  uploadOption.parentElement.hidden=!sendTrialUpload;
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
  window.addEventListener('pagehide',()=>flushTrialUpload(true));
  window.addEventListener('load',()=>{uploadReady=true;queueTrialUpload(true);});
}

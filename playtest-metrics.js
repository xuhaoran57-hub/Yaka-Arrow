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
  try{localStorage.setItem(samplePrefix+key,JSON.stringify(value));unsavedSample.delete(key);}
  catch{unsavedSample.set(key,value);}
}
function visitRandomTrial(){
  if(trialMode!=='random' || document.hidden)return;
  const day=sampleDay(Date.now());
  if(day!==lastSampleDay){lastSampleDay=day;storeSample('day.'+trialBuild+'.'+day,{build:trialBuild,day});}
}
function startTrainingSample(practice){
  if(trialMode!=='random')return null;
  const attempt={id:newLocalId(),build:trialBuild,practice,startedAt:Date.now(),endedAt:null,result:null};
  storeSample('training.'+attempt.id,attempt);
  return attempt;
}
function finishTrainingSample(attempt,result){
  if(!attempt || attempt.endedAt!==null)return;
  attempt.endedAt=Date.now();attempt.result=result;
  storeSample('training.'+attempt.id,attempt);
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
if(trialMode==='random'){
  sampleExport.hidden=false;
  document.getElementById('journal-feedback').hidden=false;
  document.getElementById('trial-build').textContent=trialBuild;
  const answer=document.getElementById('door-reason');
  answer.value=sampleValue('answer.'+trialBuild)?.text??'';
  answer.oninput=()=>storeSample('answer.'+trialBuild,{build:trialBuild,text:answer.value.slice(0,answer.maxLength)});
  sampleExport.onclick=()=>withEchoLock(()=>{
    const sample=randomTrialSample();
    downloadReportText('哨箭-随机试玩-'+trialBuild+'-'+sample.playerId+'.json',JSON.stringify(sample,null,2));
  });
  window.addEventListener('pageshow',visitRandomTrial);
  document.addEventListener('visibilitychange',visitRandomTrial);
  visitRandomTrial();
}

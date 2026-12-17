// Shared by the game, offline importer and collector. Missing fields belong to older records.
const lockBossNames=['双钳门卫','落锤吊机','并舷拖舰','回声书记官','终曲指挥机'];
const lockOutcomes=['escaped','breach','phase','expired','hit','blocked','ended'];
function newLockCounts(){
  return {total:0,...Object.fromEntries(lockOutcomes.map(k=>[k,0])),repeats:0,repeatHits:0,damage:0};
}
function validLockCounts(row,hurt,inProgress=false){
  if(!row || ![...lockOutcomes,'total','repeats','repeatHits','damage'].every(k=>
    Number.isSafeInteger(row[k]) && row[k]>=0 && row[k]<=1e9))return false;
  // Only a live warning can have no first outcome. An invulnerable first strike
  // still resolves the warning, even if a later strike takes a life.
  if(row.pending!==undefined && (!inProgress || row.pending!==true))return false;
  const hits=row.hit+row.repeatHits;
  return row.total===lockOutcomes.reduce((n,k)=>n+row[k],Number(!!row.pending)) &&
    (!inProgress || !row.ended) && row.ended<=1 && row.repeatHits<=row.repeats &&
    (!row.repeats || row.hit+row.blocked>0) && hits<=hurt && row.damage>=hits && row.damage<=2*hits;
}
function validRefitBonus(row,seconds,available=1e9){
  return !!row && Number.isSafeInteger(row.hits) && row.hits>=0 && row.hits<=1e9 &&
    Number.isFinite(row.damage) && row.damage>=0 && row.damage<=available+1e-8 &&
    (row.damage===0 || row.hits>0) && (seconds===undefined?row.first===undefined:
      row.damage>0?Number.isFinite(row.first) && row.first>=0 && row.first<=seconds:row.first===null);
}
// Count executed attack actions, not individual pellets or hits.
function validCoreCounts(row,seconds){
  if(!row || !['常规','追猎','火力协同','蓄能护卫'].includes(row.plan))return false;
  const affixes=['加固','迅捷','召集','共鸣','静默'];
  if(row.affix!==null && !affixes.includes(row.affix))return false;
  if(row.extra!==null && (!row.affix || !affixes.includes(row.extra) || row.extra===row.affix))return false;
  if(!['casts','fired','cuts','sideFired','links','broken','specials'].every(k=>
    Number.isSafeInteger(row[k]) && row[k]>=0 && row[k]<=1e6))return false;
  return row.fired+row.cuts<=row.casts && row.sideFired<=row.fired && row.specials<=row.fired &&
    row.broken<=row.links && row.links<=2 &&
    (row.fired===0?row.first===null:Number.isFinite(row.first) && row.first>=0 && row.first<=seconds+.005001);
}
if(typeof module!=='undefined' && module.exports)module.exports={lockBossNames,newLockCounts,validLockCounts,validRefitBonus,validCoreCounts};

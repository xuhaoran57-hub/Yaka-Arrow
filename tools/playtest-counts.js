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
// A close return adds one base point, scaled by at most 1.5 on a tuned small enemy.
function validCloseBonus(row,triggers,damage,kills){
  if(row===undefined)return true;
  return !!row && Number.isSafeInteger(row.hits) && row.hits>=0 && row.hits<=triggers &&
    Number.isSafeInteger(row.kills) && row.kills>=0 && row.kills<=row.hits && row.kills<=kills &&
    Number.isFinite(row.damage) && row.damage>=0 && row.damage<=damage+1e-8 &&
    row.damage<=1.5*row.hits+1e-8 && (row.damage>0)===(row.hits>0);
}
// The wire format uses display names. The browser suite checks this table against the game catalog.
const relicCosts=new Map([
  [7,'星图罗盘 应急推进器 自动维修器 启动电容 记忆晶体 磁性钱包 幸运齿轮 备用零件'],
  [12,'消音线圈 引力核心 监听装置 断链破解器 折返飞轮 回收装置 黑市会员卡 棱镜碎片'],
  [20,'时间沙漏 不灭余响 无限回廊 命运骰子'],
  [0,'裂刃残片 蜂群核心 环流转子 镜面碎核']
].flatMap(([cost,names])=>names.split(' ').map(name=>[name,cost])));
const bossRelics={外环:'裂刃残片',船坞:'蜂群核心',中继站:'环流转子',内核:'镜面碎核'};
function validRelicDoor(door,rules,kind,area,final){
  const {purchases=[],relicOffer:o,relayAwakening}=door;
  if(relayAwakening!==undefined && !(rules>=27 && area==='中继站' && kind==='首领' &&
      ['task','prep','none'].includes(relayAwakening)))return false;
  const orders=purchases.filter(p=>p.kind==='购买遗物');
  if(o===undefined && !orders.length)return true;
  if(!(rules>=28) || !kind || orders.length>1 || o===null)return false;
  const [order]=orders,source=o?.source??(order?.source==='整备'?'终局整备':order?.source);
  const paid=['商店','隐藏商人','终局整备'].includes(source);
  const event=source==='隐藏商人' || source==='补给箱';
  const premium=['隐藏商人','终局整备','精英','首领'].includes(source);
  if(!paid && !['战斗','精英','首领','修理','补给箱'].includes(source))return false;
  if(source==='终局整备'?!final:kind!==(event?'事件':source) && !(kind==='杂波' && source!=='首领'))return false;
  if(event && door.room!==source && door.room!==(source==='隐藏商人'?'隐藏航线':'藏宝舱'))return false;
  if(o!==undefined){
    const list=(names,max)=>Array.isArray(names) && names.length<=max && new Set(names).size===names.length &&
      names.every(name=>relicCosts.has(name));
    const n=['战斗','精英','首领','隐藏商人'].includes(source)?2:1;
    if(!o || !list(o.slots,5) || !list(o.offered,n) || o.offered.length!==n || !list(o.available,n) ||
       o.available.some(name=>!o.offered.includes(name)) || typeof o.seen!=='boolean' ||
       (!paid && o.available.length!==n) || (!o.seen && !['商店','隐藏商人'].includes(source)) ||
       o.offered.some((name,i)=>o.slots.includes(name) || (source==='首领' && i===0?
         name!==bossRelics[area]:relicCosts.get(name)<(premium?12:7))))return false;
    const picked=o.choice!==null && o.choice!=='放弃';
    if((picked && (!o.seen || !o.available.includes(o.choice))) || (door.after && o.choice===null) ||
       (picked && o.slots.length===5?!o.slots.includes(o.replaced):o.replaced!==null) ||
       !!order!==(paid && picked))return false;
  }
  if(!order)return true;
  if(!paid || order.module!==undefined || order.source!==(final?'整备':source))return false;
  const first=!final && !purchases.slice(0,purchases.indexOf(order)).some(p=>
    ['购买模块','传说专柜','修理包'].includes(p.kind));
  if(o){
    const price=relicCosts.get(o.choice);
    return order.amount===(first && o.slots.includes('黑市会员卡')?Math.round(price*.8):price);
  }
  // Prior builds recorded the amount but omitted the offer and membership.
  return (premium?[12,20]:[7,12,20]).some(price=>order.amount===price || first && order.amount===Math.round(price*.8));
}
// A complete new-format voyage must explain each acquisition, including items
// already replaced by the time the report is exported.
function validRelicTrail(run){
  if(!run.relicTracked || run.doorsPartial || !run.doors)return true;
  const slots=[],found=[];
  for(const d of run.doors){
    const offer=d.relicOffer;
    if(!offer){
      if(d.purchases?.some(p=>p.kind==='购买遗物'))return false;
      continue;
    }
    if(!run.relics)continue;
    if(offer.slots.length!==slots.length || !slots.every((name,i)=>offer.slots[i]===name))return false;
    if(!offer.choice || offer.choice==='放弃')continue;
    found.push(offer.choice);
    if(offer.replaced)slots[slots.indexOf(offer.replaced)]=offer.choice;
    else slots.push(offer.choice);
  }
  const kit=run.relics;
  return !kit || (kit.found===found.length && kit.equipped.length===slots.length &&
    slots.every((name,i)=>kit.equipped[i]===name) && kit.uses.every(u=>found.includes(u.name)));
}
// Older outer/dock prep panels did not record an opening balance.
function validBeaconOrders(purchases,allowed){
  const orders=purchases.filter(p=>p.kind==='预购航标');
  return !orders.length || (allowed && orders.length===1 && orders[0].source==='整备' &&
    orders[0].amount===4 && orders[0].module===undefined);
}
// At the final stop the inner boss prize is chosen before the first prep panel.
function validPrepOffer(offer,purchases,final,relay=false){
  if(!offer || !Number.isSafeInteger(offer.balance) || offer.balance<0 ||
    !Number.isSafeInteger(offer.missing) || offer.missing<0 || !Array.isArray(purchases) ||
    (offer.beacon!==undefined && (!relay || typeof offer.beacon!=='boolean' || offer.beacon && offer.balance<4)) ||
    !validBeaconOrders(purchases,relay && !final && offer.beacon!==false))return false;
  let balance=offer.balance,extra=false,forged=false,fused=false;
  for(const p of purchases){
    if(p.source!=='整备')continue;
    if(p.kind==='购买遗物'){
      if(!final || ![12,20].includes(p.amount) || p.module!==undefined || purchases.filter(v=>v.kind==='购买遗物').length!==1)return false;
    }else if(p.kind==='模块融合'){
      if(fused || p.amount!==6 || p.module!==undefined)return false;
      fused=true;
    }else if(p.kind==='精炼'){
      if(forged || p.amount!==12)return false;
      forged=true;
    }else if(p.kind!=='预购航标'){
      if(extra || p.kind!==(final?'兑换残响':'修理包') || p.amount!==(final?10:4) ||
        p.module!==undefined || (!final && !offer.missing))return false;
      extra=true;
    }
    balance-=p.amount;
    if(balance<0 || balance!==p.balance)return false;
  }
  return true;
}
// Count executed attack actions, not individual pellets or hits.
const regionalNames=[['蜂群迁徙','爆破走廊','环形护卫'],['维修车间','能源供应线','磁轨封锁','反射防线','系链护航','干扰货线'],['回声矩阵','过载反应堆','相位追猎','共振网络','捕获阵列','回声炮阵']];
const regionalAffixes=[['蜂拥','分裂'],['修复','供能'],['相位','回声']];
function validCoreCounts(row,seconds,hurt,won){
  if(!row || !['常规','追猎','火力协同','蓄能护卫','双发齐射'].includes(row.plan))return false;
  if(row.plan==='双发齐射' && (row.affix!==null || row.links!==1 || row.casts<1 || row.specials+row.broken>1))return false;
  const s=row.salvo;
  if(s!==undefined && (row.plan!=='双发齐射' || !s || !Number.isSafeInteger(s.hits) || s.hits<0 ||
    s.hits>row.specials*2 || s.hits>hurt || !Number.isSafeInteger(s.damage) ||
    s.damage<s.hits || s.damage>2*s.hits || typeof s.fatal!=='boolean' ||
    (s.fatal && (!s.hits || won!==false))))return false;
  const affixes=['加固','迅捷','召集','共鸣','静默'];
  if(row.affix!==null && !affixes.includes(row.affix) && !(regionalAffixes[2].includes(row.affix) && row.extra===null))return false;
  if(row.extra!==null && (!row.affix || !affixes.includes(row.extra) || row.extra===row.affix))return false;
  if(!['casts','fired','cuts','sideFired','links','broken','specials'].every(k=>
    Number.isSafeInteger(row[k]) && row[k]>=0 && row[k]<=1e6))return false;
  return row.fired+row.cuts<=row.casts && row.sideFired<=row.fired && row.specials<=row.fired &&
    row.broken<=row.links && row.links<=2 &&
    (row.fired===0?row.first===null:Number.isFinite(row.first) && row.first>=0 && row.first<=seconds+.005001);
}
// One battle, shared by save validation, the client export and the collector.
// Sources in order: moving elite, deck field, beacon and final core.
function newTactics(){
  return {blocked:[0,0,0,0],continued:[0,0],calls:0,shields:0,escorts:0,support:0,
    seals:0,cuts:0,bossCuts:0,attacks:0,windows:0,answers:0,engines:0,wagons:0,couplers:0,breach:0,closed:0};
}
function validTactics(row){
  const count=v=>Number.isSafeInteger(v) && v>=0 && v<=1e6;
  return !!row && row.bossCuts<=row.cuts && row.answers+row.engines<=row.windows &&
    row.escorts<=2 && row.support<=1 && Object.keys(row).length===Object.keys(newTactics()).length &&
    Object.keys(newTactics()).every(k=>{
      if(k==='blocked'||k==='continued')return Array.isArray(row[k]) && row[k].length===(k==='blocked'?4:2) && row[k].every(count);
      if(k==='breach'||k==='closed')return Number.isFinite(row[k]) && row[k]>=0 && row[k]<=1e9;
      return count(row[k]);
    });
}
function validWavePressure(rows,waves,blocks,hurt,rules=25){
  const count=n=>Number.isSafeInteger(n) && n>=0 && n<=1e9;
  if(!Array.isArray(rows) || rows.length!==waves || waves<1 || waves>4)return false;
  let spent=0,total=0,contacts=0;
  for(const r of rows){
    if(!r || ![r.hp,r.contacts,r.damage,r.blocks,r.restored].every(count) ||
       !r.hp || r.damage<r.contacts || r.damage>2*r.contacts)return false;
    // Rule 26 carries the shield across waves. A later wave can recharge a prior block.
    if(rules>=26){
      spent+=r.blocks-r.restored;
      if(spent<0 || spent>1)return false;
    }else if(r.blocks<r.restored || r.blocks>r.restored+2)return false;
    total+=r.blocks;contacts+=r.contacts;
  }
  return total===blocks && contacts<=hurt;
}
const evolutionNames=[
  ['穿云回响','印记共振','跃迁增幅','趁隙追击','保险回路','精准回路','直线穿击'],
  ['跃标共振','长链脉冲','余印追袭','截频接力','交错回响','并弦','共鸣追击','回航加速','共鸣掩护'],
  ['星核贯穿','破绽回斩','破阵追击','穿甲锁定','终曲屏障']
];
const supportEvolutionNames=['保险回路','精准回路','长链脉冲','交错回响','回航加速','共鸣掩护','终曲屏障'];
function validEvolutionDamage(name,value){
  return Number.isFinite(value) && value>=0 && value<=1e9 && Math.round(value*100)/100===value &&
    (value===0 || !supportEvolutionNames.includes(name));
}
function validEvolutionStats(stats,selected){
  if(!stats || typeof stats!=='object' || Array.isArray(stats))return false;
  const names=Object.keys(stats);
  return names.length>0 && names.length<=evolutionNames.length &&
    (!selected || selected.length===names.length && selected.every(name=>Object.hasOwn(stats,name))) &&
    evolutionNames.slice(0,names.length).every(pool=>names.some(name=>pool.includes(name))) &&
    names.every(name=>{
      const row=stats[name];
      return Number.isSafeInteger(row?.triggers) && row.triggers>=0 && row.triggers<=1e9 &&
        validEvolutionDamage(name,row.damage) && (row.triggers>0 || row.damage===0);
    });
}
function validEvolutionTrail(run){
  if(!(run.bossRulesVersion>=29) || run.doorsPartial || !run.doors)return true;
  const stats=run.evolutionStats??{};
  const battles=run.doors.map(d=>d.battle?.sortie?.mastery).filter(Boolean);
  return battles.every(row=>Object.keys(row.skills).every(name=>Object.hasOwn(stats,name))) &&
    Object.entries(stats).every(([name,total])=>
      total.triggers===battles.reduce((n,row)=>n+(row.skills[name]??0),0) &&
      Math.round(total.damage*100)===battles.reduce((n,row)=>n+Math.round((row.skillDamage[name]??0)*100),0));
}
function validMastery(m,rules,seconds){
  if(m===undefined)return true;
  const count=n=>Number.isSafeInteger(n) && n>=0 && n<=1e6;
  const names=Object.keys(m?.skills??{});
  const stages=names.map(name=>evolutionNames.findIndex(list=>list.includes(name)));
  return rules>=27 && !!m && count(m.fits) && m.fits<=64 && count(m.steps) && m.steps<=8 &&
    [null,'task','prep','late'].includes(m.source) && (m.source==='task'?[3,8].includes(m.steps):m.steps<8) && count(m.triggers) &&
    (m.at===undefined || m.source==='task' && Number.isFinite(m.at) && m.at>=0 && m.at<=seconds) &&
    !!m.skills && typeof m.skills==='object' && !Array.isArray(m.skills) &&
    (rules>=29?!!m.skillDamage && typeof m.skillDamage==='object' && !Array.isArray(m.skillDamage) &&
      Object.keys(m.skillDamage).length===names.length && names.every(name=>validEvolutionDamage(name,m.skillDamage[name])):
      m.skillDamage===undefined) &&
    !stages.includes(-1) && new Set(stages).size===names.length && Object.values(m.skills).every(n=>count(n) && n>0);
}
const missionResults={
  歼灭战:'敌军全灭',突破战:'目标击破',追猎战:'目标击破',拆解战:'拆解完成',悬赏战:'敌军全灭',
  防守战:'防守成功',生存战:'生存成功',精英战:'敌军全灭',首领战:'首领击破'
};
function validBattleOutcome(row,won,mission){
  if(!row || typeof row.mission!=='string' || !Object.hasOwn(missionResults,row.mission) ||
     mission!==undefined && row.mission!==mission || !Number.isSafeInteger(row.remaining) || row.remaining<0 || row.remaining>1e6)return false;
  if(!won)return row.reason==='战败';
  if(row.reason==='敌军全灭')return row.remaining===0 && row.mission!=='首领战';
  if(row.reason==='防守提前完成')return row.remaining===0 && row.mission==='防守战';
  if(row.reason==='战斗结束')return row.remaining>0;
  return row.reason===missionResults[row.mission];
}
function validSortieReport(row,hurt=1e9,rules=25,seconds=1e9){
  return !!row && validMastery(row.mastery,rules,seconds) && typeof row.mission==='string' && Object.hasOwn(missionResults,row.mission) &&
    Number.isInteger(row.waves) && row.waves>=1 && row.waves<=4 &&
    (row.pressure===undefined ? row.evolutions===undefined && row.fusion===undefined :
      row.mission!=='首领战' && validWavePressure(row.pressure,row.waves,row.blocks,hurt,rules) &&
      Array.isArray(row.evolutions) && row.evolutions.length<=2 && new Set(row.evolutions).size===row.evolutions.length &&
      row.evolutions.every((name,i)=>rules>=27?evolutionNames[i].includes(name):
        ['穿云回响','印记共振','跃迁增幅','趁隙追击','保险回路','精准回路'].includes(name)) &&
      (!row.mastery || Object.keys(row.mastery.skills).every(name=>row.evolutions.includes(name))) &&
      [null,'熔芯','回流'].includes(row.fusion)) &&
    Number.isSafeInteger(row.blocks) && row.blocks>=0 && (row.bonus===0 || row.mission==='悬赏战' && row.bonus===2);
}
if(typeof module!=='undefined' && module.exports)module.exports={validSortieReport,validBattleOutcome,evolutionNames,validEvolutionStats,supportEvolutionNames,regionalNames,regionalAffixes,newTactics,validTactics,lockBossNames,newLockCounts,
  validLockCounts,validRefitBonus,validCloseBonus,validPrepOffer,validBeaconOrders,validCoreCounts,relicCosts,validRelicDoor,validRelicTrail,validEvolutionTrail};

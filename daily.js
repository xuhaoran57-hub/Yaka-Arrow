// Daily rules v1 use the calendar date as a readable seed and the original, unupgraded loadout.
const dailyPoolVersion=5;
function todayDailySeed(now=Date.now()){
  const date=new Date(now+8*3600000).toISOString().slice(0,10);
  return Number(date.replaceAll('-',''));
}
function dailyDate(value){
  if(!Number.isInteger(value) || !/^\d{8}$/.test(String(value)))return null;
  const digits=String(value),day=digits.slice(0,4)+'-'+digits.slice(4,6)+'-'+digits.slice(6);
  const stamp=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().startsWith(day+'T')?day:null;
}
function dailyCharts(runSeed,roster=drawBossRoster(runSeed)){
  return sectorPlans.map((_,i)=>generateChart(runSeed,i,2,2,1,0,roster));
}
function validDailyTrails(maps,trails){
  return Array.isArray(trails) && trails.length>0 && trails.length<=maps.length && trails.every((trail,i)=>
    validChartTrail(maps[i],trail) && trail.length>0 && (i===trails.length-1 || trail.at(-1)===maps[i].boss));
}
function dailyTrailCode(entry){
  return [entry.bossRoster?'YAKA2':'YAKA1',entry.seed,...entry.trails.map(trail=>trail.join('.'))].join('/');
}
function readDailyTrail(code,runSeed,maps){
  const parts=code.trim().split('/');
  const format=parts.shift();
  if(code.length>128 || !['YAKA1','YAKA2'].includes(format))throw Error('请粘贴完整的每日航迹码。');
  const date=parts.shift();
  if(!dailyDate(Number(date)) || date!==String(Number(date)))throw Error('航迹码的日期无效。');
  if(Number(date)!==runSeed)throw Error('两趟出航日期不同，请选择同一天的记录。');
  if(!parts.every(s=>/^(?:0|[1-9]\d?)(?:\.(?:0|[1-9]\d?)){0,7}$/.test(s)))throw Error('航迹码的舱室编号无效。');
  const trails=parts.map(s=>s.split('.').map(Number));
  if(!validDailyTrails(maps,trails))throw Error('这条航迹没有沿当日航图的舱门相连。');
  if((format==='YAKA2')!==(maps[0].rotationRoom!==undefined))throw Error('两条航迹的首领规则版本不同。');
  return trails;
}
function describeDailyTrails(maps,own,other){
  for(const [i,map] of maps.entries()){
    const left=own[i]??[],right=other[i]??[];
    for(let j=0;j<Math.max(left.length,right.length);j++){
      if(left[j]===right[j])continue;
      const place=id=>id===undefined?'已结束':nodeTitle(map.nodes[id])+'（第 '+(map.nodes[id].col+1)+' 列）';
      return '首处分歧在'+sectorPlans[i].name+' L'+(j+1)+'。本机'+place(left[j])+'，对照'+place(right[j])+'。';
    }
  }
  return '两趟航迹完全一致。';
}
function renderDailyHistory(selectedId){
  const history=$('#daily-history'),select=$('#daily-record');
  const selected=selectedId??select.value;
  const entries=new Map();
  for(const row of [...(readMeta()?.journal??[]),...meta.journal]){
    if(row.dailyVersion===1 && dailyDate(row.seed))entries.set(row.id,row);
  }
  const recent=[...entries.values()].sort((a,b)=>b.at-a.at).slice(0,12);
  history.hidden=!recent.length;
  if(!recent.length){history.open=false;return;}
  select.replaceChildren(...recent.map(row=>new Option(dailyDate(row.seed)+' · '+new Date(row.at).toLocaleTimeString('zh-CN',{hour12:false})+
    ' · '+(row.won?'返航':'战败')+' · '+row.trails.flat().length+' 舱 · '+row.elapsed+' 秒',row.id)));
  if(recent.some(row=>row.id===selected))select.value=selected;
  select.onchange=()=>{
    const entry=entries.get(select.value),maps=dailyCharts(entry.seed,entry.bossRoster??null),code=$('#daily-code'),peer=$('#daily-peer'),status=$('#daily-status');
    const mapView=other=>{
      $('#daily-map').innerHTML=maps.map((map,i)=>{
        const trail=entry.trails[i]??[];
        return sectorDiagram(map,trail,true,trail.at(-1),other?other[i]??[]:null);
      }).join('');
    };
    code.value=dailyTrailCode(entry);peer.value='';status.textContent='';mapView(null);
    $('#daily-copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(code.value);status.textContent='本机航迹码已复制。';}
      catch{code.focus();code.select();status.textContent='已选中航迹码，可使用系统复制。';}
    };
    $('#daily-compare').onclick=()=>{
      try{
        const other=readDailyTrail(peer.value,entry.seed,maps);
        mapView(other);status.textContent='金色实线是本机航迹，青色虚线是对照航迹。'+describeDailyTrails(maps,entry.trails,other);
      }catch(error){mapView(null);status.textContent=error.message;}
    };
  };
  select.onchange();
  if(selectedId)history.open=true;
}
let dailyDateTimer;
function refreshDailyDate(){
  clearTimeout(dailyDateTimer);
  if($('#daily-view').hidden)return;
  const now=Date.now(),dayLength=86400000;
  $('#daily-date').textContent=dailyDate(todayDailySeed(now))+' · 北京时间零点更新';
  dailyDateTimer=setTimeout(refreshDailyDate,dayLength-(now+8*3600000)%dayLength);
}
function showDailySetup(selectedId){
  fromPause=false;displayMenu($('#daily-view'));
  const slot=readVoyage(),start=$('#daily-start'),resume=$('#daily-resume');
  refreshDailyDate();
  start.textContent='开始今日挑战';resume.hidden=slot.state!=='ready';
  if(slot.state==='ready')resume.textContent='继续 '+dailyDate(slot.data.seed)+' · '+placeName(slot.data);
  start.onclick=()=>{
    if(readVoyage().raw!==slot.raw){showDailySetup();return;}
    const today=todayDailySeed();
    if(slot.raw!=null)showSlot('replace',slot,today);
    else newRun(today);
  };
  resume.onclick=()=>{
    const fresh=readVoyage();
    if(fresh.raw!==slot.raw || !restoreVoyage(fresh))showDailySetup();
  };
  renderDailyHistory(selectedId);
  focusButton(selectedId && !$('#daily-history').hidden?$('#daily-history summary'):resume.hidden?start:resume);
}

// Two repeatable encounters using the same loadouts as the combat balance replays.
const comparisonCards={共振:moduleEffects.harmony,静默:moduleEffects.silentLine};
const comparisonBase=[3,5,17];

function enterComparisonRoom({room,arrow,exclusive}){
  voyageArrow=arrow;owned=[...comparisonBase];
  if(exclusive)owned.push(comparisonCards[arrow]);
  setHealth(capacity());
  const targetSector=room===regentRoom?2:1;
  // Populate the real sector path so density, boss geometry and checkpoint validation
  // match a normal arrival. Only this room is played or counted in the comparison.
  while(sector<targetSector){
    completedRoutes.push(chartRoutes(chart)[0]);
    sector++;chart=generateChart(seed,sector);
  }
  route=room===regentRoom?chartRoutes(chart)[0].slice(0,-1):[];
  enterNode(room===regentRoom?chart.boss:chart.start);
  playCanvas.focus({preventScroll:true});
}
function comparisonResult(){
  return {room:n,seconds:t,hurt:m.hurt,damage5:m.damage5,active:m.active,passive:m.passive,system:m.system??0,back:m.back,
    rearReachedAt:m.rearReachedAt,firstUseBehind:m.firstUseBehind,
    perfect:voyageStats.perfect,uses:m.comparisonUses??0,first:m.firstUse?.[comparisonCards[voyageArrow]]??null};
}
function validComparisonResult(r){
  return r && [13,20].includes(r.room) && Number.isFinite(r.seconds) && r.seconds>=0 &&
    Number.isFinite(r.damage5) && r.damage5>=0 &&
    [r.hurt,r.active,r.passive,r.system??0,r.back,r.perfect,r.uses].every(n=>Number.isSafeInteger(n) && n>=0) &&
    (r.rearReachedAt===undefined || (r.room===regentRoom && (r.rearReachedAt===null ||
      (Number.isFinite(r.rearReachedAt) && r.rearReachedAt>=0 && r.rearReachedAt<=r.seconds+1e-8)))) &&
    (r.firstUseBehind===undefined || (r.room===regentRoom && r.first!==null && typeof r.firstUseBehind==='boolean')) &&
    (r.first===null || (Number.isFinite(r.first) && r.first>=0 && r.first<=r.seconds+1e-8));
}
function comparisonReadout(r,arrow,build){
  const card=comparisonCards[arrow];
  const position=r.firstUseBehind===undefined?'':r.firstUseBehind?'，领航员在背核侧':'，领航员在正面或侧翼';
  const effect=build.includes(card)?moduleCatalog[card].name+'触发 '+r.uses+' 次'+(r.first===null?'':'（首次 '+r.first.toFixed(2)+' 秒'+position+'）'):'未装备专属';
  const rear=r.rearReachedAt===undefined?'':r.rearReachedAt===null?'\n尚未绕到背核侧':'\n首次绕到背核侧 '+r.rearReachedAt.toFixed(2)+' 秒';
  return r.seconds.toFixed(2)+' 秒 · 受击 '+r.hurt+' 次 · 前 5 秒伤害 '+r.damage5+' · '+effect+
    '\n主动收箭 '+r.active+' 次 · 悬停收箭 '+r.passive+' 次 · '+(r.system===undefined?'旧记录未区分系统收箭':'系统收箭 '+r.system+' 次')+
    ' · 回程命中 '+r.back+' 次 · 完美接箭 '+r.perfect+' 次'+rear;
}
function finishComparison(won){
  const config={room:n,arrow:voyageArrow,exclusive:owned.includes(comparisonCards[voyageArrow])};
  const runSeed=seed;
  phase='settling';revealed=true;panel('正在保存对照结果…');
  withEchoLock(()=>{
    phase='end';settleVoyageEchoes(0,won);
    panel((won?'清场':'战败')+' · '+names[n]+' · '+voyageArrow+'箭 · 种子 '+seed+'\n'+
      comparisonReadout(comparisonResult(),voyageArrow,owned)+(saveIssue?'\n'+saveIssue:''),[
      ['同配置重试',()=>{if(readVoyage().state==='ready')showComparisonSetup();else newRun(runSeed,config);}],
      ['更换配置与回看记录',()=>showComparisonSetup()],
      ['查看战报',()=>setBookOpen(true),{controls:'logbook'}]
    ]);
    draw();instruments.panel.querySelector('button')?.focus({preventScroll:true});
  });
}
function comparisonEntryText(entry){
  return entry.place+' · '+entry.arrow+'箭 · 种子 '+entry.seed+' · '+(entry.won?'清场':'战败')+'\n'+
    comparisonReadout(entry.comparison,entry.arrow,entry.owned);
}
function recentComparisons(stored){
  // A full or unavailable browser store can leave the most recent result in this tab.
  const byId=new Map();
  for(const entry of [...stored,...meta.journal]){
    if(entry.comparison && Object.hasOwn(comparisonCards,entry.arrow))byId.set(entry.id,entry);
  }
  return [...byId.values()].sort((a,b)=>b.at-a.at).slice(0,12);
}
function showComparisonSetup(focus=true){
  fromPause=false;displayMenu($('#comparison-view'));
  const room=$('#compare-room'),arrow=$('#compare-arrow'),seedField=$('#compare-seed'),card=$('#compare-card');
  const start=$('#compare-start'),resume=$('#compare-resume'),slot=readVoyage();
  const live=slot.state==='ready' && slot.data.stage==='battle' && Object.hasOwn(comparisonCards,slot.data.voyageArrow) &&
    [13,regentRoom].includes(slot.data.room)?slot.data:null;
  const entries=recentComparisons(readMeta()?.journal??[]);
  if(!seedField.options.length){
    for(let i=0;i<8;i++)seedField.add(new Option(String(i),String(i)));
    const recent=entries[0];
    if(live || recent){
      const type=live?.voyageArrow??recent.arrow,build=live?.owned??recent.owned;
      room.value=String(live?.room??recent.comparison.room);arrow.value=type;
      seedField.value=String(live?.seed??recent.seed);card.value=build.includes(comparisonCards[type])?'on':'off';
    }
  }
  function describe(){
    const module=moduleCatalog[comparisonCards[arrow.value]];
    card.options[0].textContent='装备'+module.name;
    $('#compare-hint').textContent=card.value==='on'?module.description:
      (arrow.value==='共振'?'共振箭挂标时会向邻敌传播。':'静默箭沿直线贯穿，可以主动召回。');
  }
  describe();arrow.onchange=card.onchange=describe;
  start.textContent=live?'开始新场并替换未完成场次':'开始试玩';
  resume.hidden=!live;
  if(live)resume.textContent='继续 · '+names[live.room]+' · '+live.voyageArrow+'箭';
  resume.onclick=()=>{
    const fresh=readVoyage();
    if(fresh.raw!==slot.raw || !restoreVoyage(fresh))showComparisonSetup();
    else playCanvas.focus({preventScroll:true});
  };
  start.onclick=()=>{
    if(readVoyage().raw!==slot.raw){showComparisonSetup();return;}
    newRun(Number(seedField.value),{room:Number(room.value),arrow:arrow.value,exclusive:card.value==='on'});
  };
  $('#compare-history').hidden=!entries.length;
  $('#compare-history-title').textContent='最近的对照记录（'+entries.length+'）';
  $('#compare-rows').replaceChildren(...entries.map(entry=>{
    const li=document.createElement('li');li.textContent=comparisonEntryText(entry);return li;
  }));
  $('#compare-export').disabled=!entries.length;
  $('#compare-export').onclick=()=>downloadReportText('哨箭-箭型对照-'+entries[0].id+'.txt',
    '箭型对照试玩 · 标频、扩幅、加压服\n\n'+entries.map(e=>'场次 '+e.id+'\n'+comparisonEntryText(e)+'\n'+e.logs.join('\n')).join('\n\n'));
  if(focus)focusButton(live?resume:start);
}

// Full-voyage draft model. Run with Node; both rule files are also loaded directly by index.html.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function loadRules(){
  const env=vm.createContext({});
  for(const file of ['modules.js','voyage-map.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),env,{filename:file});
  }
  return vm.runInContext('({moduleCatalog,currentPoolVersion,sectorCards,tuningIds,dockUnlocks,moduleRoots,dualLegendCombos,voyageDraftTier,drawModules,drawStock,drawDistortions,generateChart,sectorPlans,threatFor})',env);
}
const {moduleCatalog:fullPool,currentPoolVersion,sectorCards,tuningIds,dockUnlocks,moduleRoots,dualLegendCombos,voyageDraftTier,drawModules,drawStock,drawDistortions,generateChart,threatFor}=loadRules();
const sectorPools=new Map(),poolVersions=new Map();
function voyageDeck(arrow,tunings,version){
  const pools=[0,1,2,3].map(sector=>sectorCards(sector,tunings,arrow,version));
  sectorPools.set(pools[1],pools);
  poolVersions.set(pools[1],version);
  return pools[1];
}
const livePool=sectorCards(0,[],null,1),expandedPool=voyageDeck(null,[],1),tunedPool=voyageDeck(null,tuningIds,1);
const arrowDecks=[];
for(const version of [1,2,3,4,currentPoolVersion]){
  const loadouts=version===3 || version===4?[['标准',tuningIds]]:[['重鸣',tuningIds],['双生',tuningIds],['标准',[]],['标准',tuningIds]];
  if(version===currentPoolVersion)loadouts.push(['共振',tuningIds],['静默',tuningIds]);
  for(const [arrow,tunings] of loadouts){
    arrowDecks.push({arrow,pool:voyageDeck(arrow,tunings,version)});
  }
}
const planned=loadRules(),sectorPlans=planned.sectorPlans,baselinePool=fullPool.slice(0,28);
const pairs=dualLegendCombos.map(([rare,legend])=>[rare,legend]);
const arrows=['标准','双生','重鸣','共振','静默'];
const policies=['均衡','单频专精','双频优先'];
const sectorNames=['外环','船坞','内核','终局'];
const offsets=[0,7,15,23];
const count=Number(process.argv[2]??512);
if(!Number.isSafeInteger(count)||count<=0)throw Error('种子数应为正整数');
// The full-voyage model includes the planned later shipyard layers.
for(const [i,weights] of [[45,15,15,10,8,7],[40,18,15,10,9,8]].entries()){
  const base=sectorPlans[0];
  sectorPlans[i+1]={...base,randomLayers:5,width:4,doubleChance:.60,minChoices:3,eliteFrom:2,
    weights:base.weights.map(([type],j)=>[type,weights[j]])};
}
function randomStream(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function routeFor(seed,full=false,dockLayout=2,coreLayout,toFinale=false){
  const rand=randomStream(seed^0x82b23ad9),route=[];
  for(let sector=0;sector<(toFinale?4:full || coreLayout?3:2);sector++){
    const map=full?planned.generateChart(seed,sector):generateChart(seed,sector,dockLayout,coreLayout);
    let node=map.nodes[map.start];
    while(node){
      route.push({node,sector,step:offsets[sector]+node.layer});
      node=node.exits.length?map.nodes[node.exits[Math.floor(rand()*node.exits.length)]]:null;
    }
  }
  if(full)route.push({node:{type:'finalPrep'},step:24},{node:{type:'finalBoss'},step:25});
  if(route.length!==(full || toFinale?25:coreLayout===2?23:coreLayout===1?17:dockLayout===1?10:15))throw Error('航线节点数异常');
  return route;
}
function runVoyage(route,seed,arrow,policy,finalPool,expanded=false){
  const draw=randomStream(seed),picks=randomStream(seed^0x173896b7);
  const build=[],history={screens:0,seenLegendary:false,version:expanded?1:0};
  const playable=finalPool!==fullPool, normal=playable?'normal':'fullNormal',elite=playable?'elite':'fullElite';
  const exclusive=Object.fromEntries(finalPool.filter(card=>card.arrow===arrow).map(card=>[card.id,{seen:0,taken:0,source:''}]));
  let firstStarOffer=0,firstStars=0,firstWide=0;
  function see(ids,step){
    if(!firstStarOffer && ids.includes(47))firstStarOffer=step;
    for(const id of ids)if(exclusive[id] && !exclusive[id].seen)exclusive[id].seen=step;
  }
  let pool=finalPool,firstDockGold=0,firstRest=0,restCombo=0;
  const firstPairs=pairs.map(()=>0);
  const root=moduleRoots[seed%3];
  let crystals=0,health=6,firstGold=0,firstDual=0,firstGoldTaken=0,freeDraws=0,purchases=0;
  function choose(ids){
    if(!ids.length)return;
    function score(card){
      const grade={common:0,rare:1,legendary:2}[card.quality];
      if(policy==='单频专精')return (card.roots.length===1 && card.roots.includes(root)?20:0)+grade;
      if(policy==='双频优先'){
        if(card.kind==='dual')return 30+grade;
        if(card.kind==='root' && moduleRoots.filter(id=>build.includes(id)).length<2)return 20;
      }
      return grade;
    }
    const best=Math.max(...ids.map(id=>score(fullPool[id])));
    const tied=ids.filter(id=>score(fullPool[id])===best);
    return tied[Math.floor(picks()*tied.length)];
  }
  function acquire(id,step,source='奖励'){
    if(id===undefined)return;
    build.push(id);
    if(exclusive[id]){exclusive[id].taken=step;exclusive[id].source=source;}
    if(id===17)health+=2;
    if(!firstDual && fullPool[id].kind==='dual')firstDual=step;
    if(!firstGoldTaken && fullPool[id].quality==='legendary')firstGoldTaken=step;
    if(!firstDockGold && dockUnlocks.has(id) && fullPool[id].quality==='legendary')firstDockGold=step;
    if(id===51)firstRest=step;
    if(id===46)firstWide=step;
    if(id===47)firstStars=step;
    if(!restCombo && build.includes(51) && build.includes(24))restCombo=step;
    pairs.forEach((pair,i)=>{if(!firstPairs[i] && pair.every(card=>build.includes(card)))firstPairs[i]=step;});
  }
  function deal(source,node,step){
    const tier=playable?voyageDraftTier(source,expanded):source;
    const options=drawModules(pool,build,tier,draw,history,node.band,arrow);
    see(options,step);freeDraws++;
    if(source!=='roots' && source!=='prep')history.screens++;
    if(options.some(id=>fullPool[id].quality==='legendary')){
      history.seenLegendary=true;
      if(!firstGold)firstGold=step;
    }
    acquire(choose(options),step);
  }
  function buy(node,step){
    const stock=drawStock(pool,build,draw,arrow,node.layer===2);
    see(stock.map(item=>item.id),step);
    const id=choose(stock.filter(item=>item.price<=crystals).map(item=>item.id));
    if(id===undefined)return;
    crystals-=stock.find(item=>item.id===id).price;
    purchases++;
    acquire(id,step,'商店');
  }
  for(const {node,sector,step} of route){
    pool=sectorPools.get(finalPool)?.[sector]??finalPool;
    switch(node.type){
      case 'battle': {
        const threat=poolVersions.get(finalPool)>=3 && threatFor(node,seed,sector,1);
        crystals+=2;deal(build.length?(threat?'threat':normal):'roots',node,step);break;
      }
      case 'elite': crystals+=node.layer<4?5:4;deal(elite,node,step);break;
      case 'challenge': crystals+=3;deal('challenge',node,step);break;
      case 'prep':
        if(playable && sector===0)deal('prep',node,step);
        if(playable && sector===3)deal('boss',node,step);
        break;
      case 'boss':
        crystals+=5;health=Math.min(build.includes(17)?8:6,health+2);
        if(!playable)deal('boss',node,step);
        break;
      case 'shop': buy(node,step);break;
      case 'event': {
        const e=node.event;
        if(e.kind==='ambush'){crystals+=2;deal(normal,node,step);}
        else if(e.kind==='merchant')buy(node,step);
        else if(e.kind==='crate')crystals+=3;
        else if(e.story===1){crystals+=2;deal('rescue',node,step);}
        else if(e.story===0){
          const options=drawDistortions(pool,build,draw);
          if(options.length && health>2){health-=2;acquire(choose(options),step);}
        }
        break;
      }
    }
  }
  const counts=moduleRoots.map(root=>pool.filter(card=>card.roots.length===1 && card.roots[0]===root));
  const maxBand=Math.max(...counts.map(band=>band.filter(card=>build.includes(card.id)).length));
  const completeBand=counts.some(band=>band.every(card=>build.includes(card.id)));
  const formed=firstPairs.some(Boolean)?Math.min(...firstPairs.filter(Boolean)):0;
  const battlesAfter=when=>when?route.filter(({step,node})=>step>when && (['battle','elite','challenge','boss','finalBoss'].includes(node.type) ||
    (node.type==='event' && (node.event.kind==='ambush' || node.event.story===1)))).length:0;
  return {exclusive,firstStarOffer,firstStars,firstWide,starPair:firstStars && firstWide?Math.max(firstStars,firstWide):0,
    firstGold,firstGoldTaken,firstDual,firstPair:formed,firstPairs,battlesLeft:battlesAfter(formed),
    dockGoldBattles:battlesAfter(firstDockGold),firstRest,restCombo,anyPair:formed && restCombo?Math.min(formed,restCombo):formed||restCombo,
    restBattles:battlesAfter(firstRest),ballast:build.includes(56),crush:build.includes(57),maxBand,completeBand,freeDraws,purchases,steps:route.length};
}
function percentile(nums,p){
  if(!nums.length)return null;
  return nums.slice().sort((a,b)=>a-b)[Math.ceil(p*nums.length)-1];
}
function results(samples){
  function first(key){
    const steps=samples.map(s=>s[key]).filter(Boolean);
    const byNode={};
    for(const n of steps){
      const sector=n<=7?0:n<=15?1:n<=23?2:3;
      const label=sectorNames[sector]+' L'+(n-offsets[sector]);
      byNode[label]=(byNode[label]??0)+1;
    }
    return {航次占比:percent(steps.length),已成形航次中位节点:percentile(steps,.5),首次节点计数:byNode};
  }
  function percent(n){return Number((100*n/samples.length).toFixed(2));}
  const mean=key=>Number((samples.reduce((sum,s)=>sum+s[key],0)/samples.length).toFixed(2));
  const restBattles=samples.filter(s=>s.firstRest).map(s=>s.restBattles);
  const pairsOffered=samples.map(s=>Object.values(s.exclusive)).filter(cards=>cards.length===2);
  const pairCompletions=pairsOffered.filter(cards=>cards.every(card=>card.taken)).map(cards=>Math.max(...cards.map(card=>card.taken)));
  const ids=[...new Set(samples.flatMap(s=>Object.keys(s.exclusive)))];
  const exclusives=Object.fromEntries(ids.map(id=>{
    const runs=samples.map(s=>s.exclusive[id]).filter(Boolean),seen=runs.filter(r=>r.seen),taken=runs.filter(r=>r.taken);
    const rate=n=>Number((100*n/runs.length).toFixed(2));
    return [fullPool[id].name,{适用航次:runs.length,见过:seen.length,见过百分比:rate(seen.length),首见中位舱:percentile(seen.map(r=>r.seen),.5),
      拿到:taken.length,取得百分比:rate(taken.length),首次取得中位舱:percentile(taken.map(r=>r.taken),.5),
      免费取得:taken.filter(r=>r.source==='奖励').length,商店取得:taken.filter(r=>r.source==='商店').length}];
  }));
  return {箭型专属:exclusives,两张专属均取得:{适用航次:pairsOffered.length,拿齐:pairCompletions.length,成形中位舱:percentile(pairCompletions,.5)},
    首次见群星归线:first('firstStarOffer'),首次取得群星归线:first('firstStars'),首次取得宽轨:first('firstWide'),宽轨群星同持:first('starPair'),
    航次数:samples.length,通关节点:samples[0].steps,平均免费选卡屏数:mean('freeDraws'),免费选卡屏数中位:percentile(samples.map(s=>s.freeDraws),.5),
    平均购卡张数:mean('purchases'),首次看到传说:first('firstGold'),首次拿到传说:first('firstGoldTaken'),
    首次取得双频模块:first('firstDual'),单系最多持有P90:percentile(samples.map(s=>s.maxBand),.9),
    首次凑齐稀有传说联动:first('firstPair'),成形后至少两场战斗百分比:percent(samples.filter(s=>s.battlesLeft>=2).length),
    取得船坞新传说后至少两场战斗百分比:percent(samples.filter(s=>s.dockGoldBattles>=2).length),
    首次拿到休止符:first('firstRest'),标截休止符成形:first('restCombo'),四组联动至少一组:first('anyPair'),
    取得休止符后剩余战斗中位:percentile(restBattles,.5),取得休止符航次数:restBattles.length,
    其中剩余至少两战航次数:restBattles.filter(n=>n>=2).length,
    各组合成形航次:pairs.map((pair,i)=>[pair.map(id=>fullPool[id].name).join('＋'),samples.filter(s=>s.firstPairs[i]).length]),
    取得压舱百分比:percent(samples.filter(s=>s.ballast).length),取得重碾百分比:percent(samples.filter(s=>s.crush).length),
    单系集齐航次数:samples.filter(s=>s.completeBand).length,单系集齐百分比:percent(samples.filter(s=>s.completeBand).length)};
}
const samples=Object.fromEntries(policies.map(key=>[key,[]]));
const playableSamples={},currentRewards={},outerSamples=[],outerDualPicks=[];
for(let sample=0;sample<count;sample++){
  // Spread nearby sample indices across 32-bit RNG states, including the first draw.
  const seed=Math.imul(sample,0x9e3779b1)>>>0;
  const route=routeFor(seed,true),current=routeFor(seed),short=routeFor(seed,false,1);
  for(const arrow of arrows)for(const policy of policies)samples[policy].push(runVoyage(route,seed,arrow,policy,fullPool));
  outerSamples.push(runVoyage(current.slice(0,7),seed,'标准','均衡',baselinePool));
  outerDualPicks.push(runVoyage(current.slice(0,7),seed,'标准','双频优先',baselinePool));
  const trial=routeFor(seed,false,2,1),complete=routeFor(seed,false,2,2,true),core=complete.slice(0,23);
  const comparisons=[[short,baselinePool],[current,baselinePool],[current,livePool],[current,expandedPool],[trial,livePool],[core,livePool],[core,expandedPool],[complete,expandedPool],[current,tunedPool],[core,tunedPool],[complete,tunedPool]];
  for(const {arrow,pool} of arrowDecks)for(const trail of [current,core,complete])comparisons.push([trail,pool,arrow]);
  for(const [trail,pool,arrow] of comparisons){
    for(const policy of policies){
      const version=poolVersions.get(pool);
      const key=trail.length+'舱'+pool.length+'张·'+(version>=3?'v'+version+'·':'')+(arrow && (arrow!=='重鸣' || version>=3)?arrow+'箭·':'')+policy;
      (playableSamples[key]??=[]).push(runVoyage(trail,seed,arrow??'标准',policy,pool));
      if(version===currentPoolVersion && trail===complete)(currentRewards[key]??=[]).push(runVoyage(trail,seed,arrow,policy,pool,true));
    }
  }
}
const report=Object.fromEntries(policies.map(key=>[key,results(samples[key])]));
// Retain the published seven-chamber, 28-card baseline for earlier comparisons.
const outerRate=(list,predicate)=>Number((100*list.filter(predicate).length/list.length).toFixed(2));
report.外环试玩={航次数:count,通关节点:7,平均免费选卡屏数:results(outerSamples).平均免费选卡屏数,
  整备前见过传说百分比:outerRate(outerSamples,s=>s.firstGold>0 && s.firstGold<6),首领前见过传说百分比:outerRate(outerSamples,s=>s.firstGold>0),
  首领前拿到双频百分比:outerRate(outerSamples,s=>s.firstDual>0),任一单系集齐五张百分比:outerRate(outerSamples,s=>s.completeBand),
  双频优先时首领前拿到双频百分比:outerRate(outerDualPicks,s=>s.firstDual>0)};
report.航线对照=Object.fromEntries(Object.entries(playableSamples).map(([key,list])=>[key,results(list)]));
report.新航次免费选卡=Object.fromEntries(Object.entries(currentRewards).map(([key,list])=>[key,results(list)]));
console.log(JSON.stringify(report,null,2));

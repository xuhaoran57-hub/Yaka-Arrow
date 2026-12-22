// Repeatable duration comparison. Only the combat clock and controls run in real game steps.
// Selecting doors, cards and repairs is modelled here so both rule sets use the same policy.
function simulateVoyages(rules,offset,count,policy='base'){
  if(![24,25].includes(rules) || trialMode!=='random' ||
     !(policy==='base' || rules===25 && ['reverse','avoid','switch','armor'].includes(policy)) ||
     !Number.isInteger(offset) || offset<0 || !Number.isInteger(count) || count<1 || count>48)throw Error('航程模拟参数不正确');
  const priority=[0,3,25,22,33,31,26,39,47,46,38,35,36,5,1,2];
  const original={tick,draw,finish,writeVoyage};
  let frames=0;
  tick=dt=>{frames++;original.tick(dt);};
  draw=writeVoyage=()=>{};
  finish=()=>{phase='end';health=Math.max(0,p.hp);clearControlInputs();};
  function flyWave(){
   let home=null,park=null,last=-Infinity,lane=8.1,changeAt=0;
   const reverse=sector===2 && policy==='reverse';
   for(let step=0;phase==='play'&&t<480&&step<520/simulationStep;step++){
     const x=rigX((Math.floor(step/650)+Number(reverse))%2?3.3:12.7);
     // Check visible contact rings at 8 Hz, leaving horizontal movement and casts unchanged.
     if(sector===2 && step%30===0 && t>=changeAt){
       if(policy==='switch' && es.some(innerContactThreat)){
         lane=lane===8.1?5.7:8.1;changeAt=t+.7;
       }else if(policy==='avoid'){
         const dx=Number(p.x<x-.08)-Number(p.x>x+.08);
         const dir=innerEscapeDirection(es.filter(innerContactThreat),dx);
         if(dir){lane=bounded(p.y+1.35*dir,5.7,9.4);changeAt=t+.375;}
       }
     }
     // Stay below the mirror when crossing lanes so both halves remain reachable.
     const wall=lane<8.1 && mirrorWallAt(t,wallPilotMargin);
     const y=wall?Math.max(lane,wall.bottom+.2):lane;
     input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>y+.08);input('s',p.y<y-.08);
     const state=volleyState();
     if(state==='wait')park??=t;else park=null;
     if(arrowsHome()){
       home??=t;
       if(t-last>=1 && (last===-Infinity||t-home>=.20)){input(' ',true);last=t}
     }else home=null;
     if(state==='held'||(state==='out'&&a.hops>=4)||(state==='wait'&&t-park>=(has(moduleEffects.hoverBoost)?.4:.08)))input(' ',false);
     tick(simulationStep);
   }
  }
  function fight(node){
    frames=0;
    const start=health;
    const spec=node.type==='event'?{...node.event,type:node.event.kind==='ambush'?'ambush':'distress',layer:node.layer}:
      {...node,threat:threatFor(node,seed,sector,1)};
    startEncounter(spec.room,spec);
    const name=boss?bossTitle(n):activeRoomTitle();
    if(boss && sector!==relaySector)flySteadyBoss();
    else flyWave();
    return {sector,kind:spec.type,name,room:n,start,layer:node.layer,wave,mission:m.sortie?.mission,blocks:m.sortie?.blocks,
      ...(sector===2?{pressure:m.sortie?.pressure,evolutions:[...(rewardHistory.evolutions??[])],fusion:rewardHistory.fusion??null}:{}),
      t:+t.toFixed(3),wall:+(frames*simulationStep).toFixed(3),hurt:m.hurt,fatal:m.fatalHit,
      timeout:phase!=='end',won:phase==='end' && p.hp>0 && (!boss || boss.hp<=0)};
  }
  function run(key,strat){
    const focus=strat==='target',roll=chartRandom(key,7,5327),choose=xs=>xs[Math.floor(roll()*xs.length)];
    const score=k=>focus && priority.includes(k)?100-priority.indexOf(k):({common:0,rare:1,legendary:2})[moduleCatalog[k].quality];
    const pick=ids=>{const best=Math.max(...ids.map(score));return choose(ids.filter(id=>score(id)===best));};
    function take(k,upgrade=false){
      if(!eligible(k,upgrade))throw Error('不能选取模块 '+k);
      owned.push(k);if(k===17)setHealth(health+2);
    }
    function reward(tier,band=null){
      const options=offerModules(tier,band);
      if(options.length)take(pick(options));
    }
    function shop(node,merchant){
      const stop=merchant?{kind:'shop',stock:rollStock(),merchant:true}:shopArrival(node);
      if(node.layer===2){
        const cheap=stop.stock.find(it=>cardKind(it.id)==='basic')??stop.stock[0];
        if(cheap)cheap.price=discountShopPrice;
      }
      const stock=marketShelf(stop);
      if(health<=2 && crystals>=4){heal(2);crystals-=4;}
      for(let i=0;i<stock.length;i++){
        const can=stock.filter(it=>!it.sold && shopPrice(it.price)<=crystals && eligible(it.id));
        if(!can.length)break;
        const k=pick(can.map(it=>it.id)),item=can.find(it=>it.id===k);
        item.sold=true;crystals-=shopPrice(item.price);take(k);
      }
    }
    function upgrade(repair){
      if(health<=capacity()-2){heal(repair?3:Math.ceil(capacity()*.3));return;}
      const ids=upgradeChoices();
      if(ids.length)take(focus?[12,13,15,14,16,17].find(id=>ids.includes(id)):choose(ids),true);
    }
    newRun(key,undefined,0,true,rules);
    if(bossRulesVersion!==rules || !trialDraft || silenceLevel!==0)throw Error('航次规则不匹配');
    const result={seed:key,strat,entered:0,fights:[],fail:null};
    for(const area of voyageOrder(rules)){
      sector=area;chart=voyageChart(area);nodeId=chart.start;route=[];
      while(nodeId!=null){
        const node=currentNode(),kind=node.type,e=node.event,threat=threatFor(node,key,area,1);
        result.entered++;route.push(nodeId);
        let battle;
        if(combatKinds.has(kind) || kind==='event' && (e.kind==='ambush' || e.story===1)){
          battle=fight(node);result.fights.push(battle);
          if(!battle.won){result.fail=nodeTitle(node);return result;}
        }
        switch(kind){
          case 'battle':{
            crystals+=2;
            if(!threat && node.resupply)heal(1);
            const bonus=threat && (threat!=='限时' || battle.t<=fightLimit(false)+1e-8);
            reward(!owned.length?'roots':bonus?'threat':'normal',node.band);break;
          }
          case 'elite':crystals+=node.layer<4?5:4;reward('elite');break;
          case 'challenge':
            if(node.rule==='限时'?battle.t<=fightLimit():!battle.hurt){crystals+=3;reward('challenge');}
            break;
          case 'prep':
            if(!area){reward('prep');rewardHistory.prepClaimed=true;}
            if(area===finaleSector)reward('boss');
            upgrade(false);break;
          case 'repair':upgrade(true);break;
          case 'shop':shop(node,false);break;
          case 'boss':
            crystals+=5;heal(2);
            if(rules>=25 && evolutionStops.includes(area)){
              const options=evolutionOptions();
              const defend=policy==='armor' && area!==2 && options.includes('armor');
              (rewardHistory.evolutions??=[]).push(defend?'armor':options[0]);
            }
            if(!area){
              const offer=outerRefitChoices();
              const ref=(focus && offer.find(it=>it.id==='fork')) || offer[0];
              if(ref.root!==undefined)take(ref.root);
              rewardHistory.refit=ref.id;
            }
            break;
          case 'event':
            if(e.kind==='ambush'){crystals+=2;reward('normal');}
            else if(e.kind==='merchant')shop(node,true);
            else if(e.kind==='story' && e.story===1){crystals+=2;reward('rescue');}
            else if(e.kind==='story' && e.story===0){
              if(tradeUnavailable(node))crystals+=3;
              else drawDistortions(voyagePool(),owned,random,voyageArrow);
            }else if(e.kind!=='story')crystals+=3;
            break;
          default:throw Error('未知舱室 '+kind);
        }
        if(battle && m.sortie?.bonus)crystals+=m.sortie.bonus;
        if(!node.exits.length)break;
        const exits=area===finaleSector?[chart.boss]:node.exits;
        nodeId=exits[Math.floor(chartRandom(key,area,node.id+27035)()*exits.length)];
      }
      completedRoutes.push(route.slice());
    }
    if(result.entered!==(rules===25?34:25) || route.at(-1)!==chart.boss)throw Error('航线不完整');
    return result;
  }
  const results={target:[],quality:[]};
  try{
    for(const [strategy,rows] of Object.entries(results))
      for(let i=offset;i<offset+count;i++)rows.push(run(Math.imul(i,0x9e3779b1)>>>0,strategy));
    return results;
  }finally{
    ({tick,draw,finish,writeVoyage}=original);
  }
}
function voyageDurationReport(params){
  const rules=Number(params.get('rules')??25),start=Number(params.get('start')??0),count=Number(params.get('count')??4);
  const policy=params.get('policy')??'base';
  const result=simulateVoyages(rules,start,count,policy),all=Object.values(result).flat();
  const stalled=all.filter(r=>r.fights.some(b=>b.timeout));
  if(stalled.length)throw Error(policy+' 有 '+stalled.length+' 场战斗超时 · '+
    stalled.map(r=>r.seed+' / '+r.strat+' / '+r.fights.at(-1).name+' 第 '+r.fights.at(-1).wave+' 波').join('，'));
  const median=xs=>{
    xs.sort((a,b)=>a-b);
    return xs.length?((xs[(xs.length-1)>>1]+xs[xs.length>>1])/2).toFixed(1):'—';
  };
  const won=all.filter(r=>!r.fail),fights=won.flatMap(r=>r.fights);
  const total=key=>median(won.map(r=>r.fights.reduce((s,b)=>s+b[key],0)));
  const lines=['规则 '+rules+' · 序号 '+start+' 至 '+(start+count-1)+' · 直达 '+won.length+'/'+all.length+
    ' · 目标选牌 '+result.target.filter(r=>!r.fail).length+'/'+count+' · 品质优先 '+result.quality.filter(r=>!r.fail).length+'/'+count,
    '超时 '+all.flatMap(r=>r.fights).filter(b=>b.timeout).length+' 战 · 通关战斗中位 '+total('t')+' 秒 · 含停帧的操控时间中位 '+total('wall')+' 秒'];
  for(const kind of ['battle','elite','challenge','boss']){
    const rows=fights.filter(b=>b.kind===kind);
    lines.push(kind+' · '+rows.length+' 战 · 中位 '+median(rows.map(r=>r.t))+' 秒');
  }
  for(const area of voyageOrder(rules)){
    const loss=all.filter(r=>r.fail && r.fights.at(-1).sector===area).length;
    lines.push(planFor(area).name+' · 止步 '+loss+' 趟 · 首领中位 '+median(fights.filter(f=>f.kind==='boss' && f.sector===area).map(f=>f.t))+' 秒');
  }
  if(rules===25){
    const kind={base:'固定横移',reverse:'反向起步',switch:'遇红圈换道',avoid:'比较碰撞范围后绕行',armor:'入内核前优先保险回路'}[policy];
    lines.push('内核对照 · '+kind+' · 不模拟付费融合');
    for(const [strategy,rows] of Object.entries(result)){
      const core=rows.map(r=>r.fights.filter(b=>b.sector===2)).filter(bs=>bs.length);
      const loss=core.map(bs=>bs.at(-1)).filter(b=>!b.won && !b.timeout);
      const armor=core.filter(bs=>bs[0].evolutions.includes('armor')).length;
      const waves=core.flat(1).flatMap(b=>b.pressure??[]);
      const sum=key=>waves.reduce((n,w)=>n+w[key],0);
      lines.push((strategy==='target'?'定向':'品质')+' · 抵达 '+core.length+' · 体力中位 '+median(core.map(bs=>bs[0].start))+
        ' · 持保险回路 '+armor+' · 止步 '+loss.length+' · 接触致命 '+loss.filter(b=>b.fatal?.endsWith(' · 接触')).length+
        ' · 第 1–4 波战败 '+[1,2,3,4].map(i=>loss.filter(b=>b.wave===i).length).join('/')+
        ' · 接触扣血 '+sum('damage')+' · 护盾抵挡 '+sum('blocks')+' · 波内回盾 '+sum('restored'));
    }
  }
  return lines.join('\n');
}

// A keyboard-only route for builds that can no longer absorb repeated collisions.
// Re-evaluate nearby bodies, visible shots and warnings at 10 Hz.
function steerTrial(x,y){
  const wall=mirrorWallAt(t,wallPilotMargin),speed=4*(1+.12*level(16));
  const bodies=es.filter(e=>e.hp>0 && e.spawn<=t && !e.part && !e.relayPost && !e.bay && dist(e,p)<5);
  const bullets=shots.filter(b=>!b.reflected && dist(b,p)<6);
  let best=Infinity,dx=0,dy=0;
  for(const u of [-1,0,1])for(const v of [-1,0,1]){
    const step=speed/(Math.hypot(u,v)||1);
    let cost=0;
    for(const dt of [.12,.25,.42]){
      const pos={x:bounded(p.x+step*u*dt,.45,15.55),y:bounded(p.y+step*v*dt,.45,9.55)};
      if(wall && wallEntry(p,pos,wall)!==null){cost+=200;continue;}
      cost+=.1*Math.hypot(pos.x-x,pos.y-y);
      for(const e of bodies){
        const dash=e.dash>t?Math.min(e.dash-t,dt)*9:0;
        const gap=dash?Math.hypot(pos.x-e.x-dash*Math.cos(e.angle),pos.y-e.y-dash*Math.sin(e.angle)):dist(e,pos);
        cost+=12*Math.max(0,contactRadius(e)+.87-gap);
      }
      for(const b of bullets){
        const gap=Math.hypot(pos.x-b.x-b.speed*dt*Math.cos(b.angle),pos.y-b.y-b.speed*dt*Math.sin(b.angle));
        cost+=18*Math.max(0,.79-gap);
      }
      const aim=m.sortie?.warning;
      if(aim)cost+=5*Math.max(0,1.8-dist(pos,aim));
      if(boss?.fireLock?.at)cost+=5*Math.max(0,1.3-dist(pos,boss.fireLock));
    }
    if(cost<best){best=cost;dx=u;dy=v;}
  }
  input('a',dx<0);input('d',dx>0);input('w',dy<0);input('s',dy>0);
}

// Repeatable duration comparison. Only the combat clock and controls run in real game steps.
// Selecting doors, cards and repairs is modelled here so both rule sets use the same policy.
function simulateVoyages(rules,offset,count,policy='base',controls={}){
  const {seeds='mixed',route:doors='random',shop:shopping='buy',cards='normal'}=controls;
  if(![24,25,26,27,28,29].includes(rules) || trialMode!=='random' ||
     !['raw','mixed'].includes(seeds) || !['random','supply'].includes(doors) ||
     !['buy','forge','skip'].includes(shopping) || !['normal','repeat'].includes(cards) ||
     !(policy==='base' || rules>=25 && ['reverse','avoid','switch','armor','dodge','practice'].includes(policy) ||
       rules>=27 && policy==='follow') ||
     !Number.isInteger(offset) || offset<0 || !Number.isInteger(count) || count<1 || count>48)throw Error('航程模拟参数不正确');
  const steer=['dodge','practice','follow'].includes(policy);
  const priority=[0,3,25,22,33,31,26,39,47,46,38,35,36,5,1,2];
  const original={tick,draw,finish,writeVoyage,loseEnemyHealth,deploySortie};
  let frames=0,stages,waves,recordedTriggers,recordedBlocks;
  const triggers=()=>m.finals?.[rewardHistory.refit]?.triggers??0;
  function stageAt(now){
    const stage=m.sortie?.stage??boss?.phase??1;
    if(stages.at(-1)?.stage!==stage)stages.push({stage,start:now,last:now,seconds:0,damage:0,hull:0,
      absorbed:0,quiet:0,longest:0,triggers:0,blocks:0});
    return stages.at(-1);
  }
  // Measure only time beyond two consecutive seconds without hull damage.
  function silence(row,end){
    const gap=end-row.last;
    row.longest=Math.max(row.longest,gap);
    row.quiet+=Math.max(0,gap-2);
  }
  const protection=e=>(e.supply?.hp??0)+(e.resonanceShield??0);
  loseEnemyHealth=(e,...args)=>{
    const row=stageAt(t),hp=Math.max(0,e.hp),shield=protection(e);
    const lost=original.loseEnemyHealth(e,...args);
    const dealt=Math.max(0,hp-Math.max(0,e.hp));
    row.absorbed+=Math.max(0,shield-protection(e));
    row.damage+=dealt;
    if(e.boss)row.hull+=dealt;
    if(dealt){silence(row,t);row.last=t;}
    return lost;
  };
  deploySortie=group=>{
    waves.push(group.map(e=>e.type).join('.'));
    original.deploySortie(group);
  };
  tick=dt=>{
    const row=stageAt(t),before=t;
    frames++;original.tick(dt);
    row.seconds+=t-before;
    // Input can activate an ultimate between ticks, before a simulation step starts.
    row.triggers+=triggers()-recordedTriggers;
    row.blocks+=(m.sortie?.blocks??0)-recordedBlocks;
    recordedTriggers=triggers();recordedBlocks=m.sortie?.blocks??0;
    if(stageAt(t)!==row)silence(row,t);
  };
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
     if(steer){
       if(step%24===0)steerTrial(x,y);
     }else{
       input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>y+.08);input('s',p.y<y-.08);
     }
     const state=volleyState();
     if(state==='wait')park??=t;else park=null;
      const practicing=policy==='practice' || policy==='follow';
      const task=practicing && (sector===relaySector && refitRank(rewardHistory.refit)===2 &&
        growthCards(rewardHistory.refit).length>=4 || policy==='follow' && refitRank(rewardHistory.refit)===3)?rewardHistory.refit:null;
     if(arrowsHome()){
       home??=t;
       if(task==='rhythm' || t-last>=1 && (last===-Infinity||t-home>=.20)){input(' ',true);last=t}
     }else home=null;
     if(state==='held'||(state==='out'&&a.hops>=(task==='fork'?5:4))||(state==='wait'&&t-park>=(has(moduleEffects.hoverBoost)?.4:.08)))input(' ',false);
     tick(simulationStep);
   }
  }
  function fight(node){
    frames=0;stages=[];waves=[];recordedTriggers=recordedBlocks=0;
    const start=health,rank=refitRank(rewardHistory.refit);
    const fits=rewardHistory.refit?growthCards(rewardHistory.refit).length:0;
    const method=rewardHistory.awakenedBy;
    const spec=node.type==='event'?{...node.event,type:node.event.kind==='ambush'?'ambush':'distress',layer:node.layer}:
      {...node,threat:threatFor(node,seed,sector,1)};
    startEncounter(spec.room,spec);
    const name=boss?bossTitle(n):activeRoomTitle();
    if(boss && sector!==relaySector && !steer)flySteadyBoss();
    else flyWave();
    silence(stages.at(-1),t);
    const phases=stages.map(({last,start,...row})=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(3)])));
    const total=key=>phases.reduce((n,row)=>n+row[key],0);
    if(Math.abs(total('seconds')-t)>.01 || total('blocks')!==(m.sortie?.blocks??0) || total('triggers')!==triggers() ||
        phases.some(s=>s.quiet>s.seconds+.01 || s.hull>s.damage+.01))throw Error('战斗阶段与总计不符 '+
          JSON.stringify({seed,sector,node:node.id,name,t,blocks:m.sortie?.blocks,triggers:triggers(),phases}));
    return {sector,kind:spec.type,name,room:n,start,rank,method:rewardHistory.awakenedBy,layer:node.layer,wave,shield:has(moduleEffects.shield),mission:m.sortie?.mission,blocks:m.sortie?.blocks,
      entry:method??null,fits,refit:rewardHistory.refit??null,node:node.id,waves,phases,
      damage:total('damage'),absorbed:total('absorbed'),quiet:total('quiet'),triggers:total('triggers'),
      ...(sector===2?{pressure:m.sortie?.pressure,evolutions:[...(rewardHistory.evolutions??[])],fusion:rewardHistory.fusion??null}:{}),
      t:+t.toFixed(3),wall:+(frames*simulationStep).toFixed(3),hurt:m.hurt,fatal:m.fatalHit,
      timeout:phase!=='end',won:phase==='end' && p.hp>0 && (!boss || boss.hp<=0)};
  }
  function run(key,strat){
    const focus=strat==='target',roll=chartRandom(key,7,5327),choose=xs=>xs[Math.floor(roll()*xs.length)];
    const score=k=>focus && priority.includes(k)?100-priority.indexOf(k):({common:0,rare:1,legendary:2})[moduleCatalog[k].quality];
    const pick=ids=>{const best=Math.max(...ids.map(score));return choose(ids.filter(id=>score(id)===best));};
    const modules={added:0,upgrades:0,removed:0,forged:0,bought:0};
    function take(k,upgrade=false){
      if(!eligible(k,upgrade))throw Error('不能选取模块 '+k);
      if(owned.includes(k))modules.upgrades++;else modules.added++;
      owned.push(k);if(k===17 && rules<28)setHealth(health+2);
    }
    function reward(tier,band=null){
      const options=offerModules(tier,band);
      const repeat=cards==='repeat'?options.filter(id=>owned.includes(id)):[];
      if(options.length)take(pick(repeat.length?repeat:options));
    }
    function relic(source){
      const kit=relicKit(),boss=source==='boss';
      if(kit.slots.length<relicLimit || boss)equipRelic(boss?zoneRelic[sector]:relicDraw(source)[0],kit.slots.length===relicLimit?kit.slots[0]:undefined);
      else crystals++;
    }
    function shop(node,merchant){
      const stop=merchant?{kind:'shop',stock:rollStock(),merchant:true}:shopArrival(node);
      if(node.layer===2){
        const cheap=stop.stock.find(it=>cardKind(it.id)==='basic')??stop.stock[0];
        if(cheap)cheap.price=discountShopPrice;
      }
      const stock=marketShelf(stop);
      const cost=relicDiscount(4,stop);
      if(health<=2 && crystals>=cost){heal(2);crystals-=cost;useRelicDiscount(stop);}
      if(shopping==='skip')return;
      if(shopping==='forge' && stationMarket()){
        const price=servicePrice(stop,'forged'),choices=serviceTargets(stop,'forged');
        if(choices.length && price<=crystals){
          take(pick(choices),true);crystals-=price;modules.forged++;return;
        }
      }
      for(let i=0;i<stock.length;i++){
        const can=stock.filter(it=>!it.sold && shopPrice(it.price,stop)<=crystals && eligible(it.id));
        if(!can.length)break;
        const k=pick(can.map(it=>it.id)),item=can.find(it=>it.id===k);
        item.sold=true;crystals-=shopPrice(item.price,stop);take(k);modules.bought++;
        if(relicKit()){useRelicDiscount(stop);break;}
      }
    }
    function upgrade(repair){
      if(health<=capacity()-2){heal(repair?3+Number(hasRelic('parts')):Math.ceil(capacity()*.3));return;}
      if(relicKit()){
        if(repair){if(relicKit().slots.length<relicLimit)relic('repair');else heal(3);return;}
        if(stopGrowthUsed({kind:'prep'}) || !freePrepUpgrade())return;
      }
      const ids=upgradeChoices();
      if(ids.length)take(focus?[12,13,15,14,16,17].find(id=>ids.includes(id)):choose(ids),true);
    }
    newRun(key,undefined,0,true,rules);
    if(bossRulesVersion!==rules || !trialDraft || silenceLevel!==0)throw Error('航次规则不匹配');
    const result={seed:key,strat,entered:0,fights:[],fail:null,modules,path:[]};
    for(const area of voyageOrder(rules)){
      sector=area;chart=voyageChart(area);nodeId=chart.start;route=[];
      while(nodeId!=null){
        const node=currentNode(),kind=node.type,e=node.event,threat=threatFor(node,key,area,1);
        result.entered++;route.push(nodeId);result.path.push(area+'.'+nodeId);
        if(rules>=27)checkAwakening();
        let battle;
        if(combatKinds.has(kind) || kind==='event' && (e.kind==='ambush' || e.story===1)){
          battle=fight(node);result.fights.push(battle);
          if(!battle.won){result.fail=nodeTitle(node);return result;}
          if(relicKit())relicClear();
        }
        switch(kind){
          case 'battle':{
            crystals+=2;
            if(!threat && node.resupply)heal(1);
            if(relicKit() && relicRoom(node)){relic('battle');break;}
            const bonus=threat && (threat!=='限时' || battle.t<=fightLimit(false)+1e-8);
            reward(!owned.length?'roots':bonus?'threat':'normal',node.band);break;
          }
          case 'elite':crystals+=node.layer<4?5:4;
            if(relicKit() && relicRoom(node))relic('elite');else reward('elite');break;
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
            if(relicKit() && zoneRelic[area])relic('boss');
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
        if(doors==='supply'){
          const priority={repair:health<capacity()?12:5,shop:crystals>=5?11:4,prep:9,event:6,battle:5,elite:3,challenge:4,boss:8,noise:4};
          const score=id=>priority[chart.nodes[id].scrambled?'noise':chart.nodes[id].type];
          nodeId=exits.slice().sort((a,b)=>score(b)-score(a))[0];
        }else nodeId=exits[Math.floor(chartRandom(key,area,node.id+27035)()*exits.length)];
      }
      completedRoutes.push(route.slice());
    }
    if(result.entered!==(rules>=25?34:25) || route.at(-1)!==chart.boss)throw Error('航线不完整');
    if(modules.added!==new Set(owned).size || modules.added+modules.upgrades!==owned.length)throw Error('模块增量不符 '+key);
    return {...result,levels:owned.length,unique:new Set(owned).size,slots:relicKit()?.slots.length};
  }
  const results={target:[],quality:[]};
  try{
    for(const [strategy,rows] of Object.entries(results))
      for(let i=offset;i<offset+count;i++)rows.push(run(seeds==='raw'?i:Math.imul(i,0x9e3779b1)>>>0,strategy));
    return results;
  }finally{
    ({tick,draw,finish,writeVoyage,loseEnemyHealth,deploySortie}=original);
  }
}
// Keep route and enemy composition fixed for version comparisons. Never pair a
// defeated voyage with a clear or treat unmatched seeds as zero length battles.
function durationPairs(current,previous){
  const prior=new Map(previous.map(r=>[r.seed,r]));
  const schedule=r=>JSON.stringify([r.path,r.fights.map(b=>[b.node,b.kind,b.room,b.mission,b.waves])]);
  const pairs=[];
  for(const r of current){
    const old=prior.get(r.seed);
    if(!old || old.strat!==r.strat || old.fail || r.fail || schedule(r)!==schedule(old))continue;
    pairs.push([old,r]);
  }
  return pairs;
}
function phaseBreakdown(rows){
  const groups=new Map();
  for(const run of rows)for(const b of run.fights){
    if(![relaySector,2].includes(b.sector) || !['battle','boss'].includes(b.kind))continue;
    for(const p of b.phases){
      const label=planFor(b.sector).name+(b.kind==='battle'?'普通战':'首领阶段 '+p.stage);
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(p);
    }
  }
  const summary=new Map();
  for(const [label,group] of groups){
    const sum=key=>group.reduce((n,p)=>n+p[key],0);
    const sec=sum('seconds');
    const mean=key=>(sum(key)/group.length).toFixed(2);
    summary.set(label,group.length+' 战 · 均时 '+mean('seconds')+' 秒 · 实扣/秒 '+(sec?(sum('damage')/sec).toFixed(2):'—')+
      ' · 场均首领扣血 / 敌盾吸收 / 己盾抵挡 / 终极 / 空档秒 '+['hull','absorbed','blocks','triggers','quiet'].map(mean).join('/'));
  }
  return summary;
}
function voyageDurationReport(params){
  const rules=Number(params.get('rules')??currentBossRules),start=Number(params.get('start')??0),count=Number(params.get('count')??4);
  const policy=params.get('policy')??'base';
  const controls=Object.fromEntries(['seeds','route','shop','cards'].filter(k=>params.has(k)).map(k=>[k,params.get(k)]));
  const result=simulateVoyages(rules,start,count,policy,controls),all=Object.values(result).flat();
  const stalled=all.filter(r=>r.fights.some(b=>b.timeout));
  if(stalled.length)throw Error(policy+' 有 '+stalled.length+' 场战斗超时 · '+
    stalled.map(r=>r.seed+' / '+r.strat+' / '+r.fights.at(-1).name+' 第 '+r.fights.at(-1).wave+' 波').join('，'));
  if(params.has('json'))return JSON.stringify(result);
  const median=xs=>{
    xs.sort((a,b)=>a-b);
    return xs.length?((xs[(xs.length-1)>>1]+xs[xs.length>>1])/2).toFixed(1):'—';
  };
  const won=all.filter(r=>!r.fail),fights=won.flatMap(r=>r.fights);
  const total=key=>median(won.map(r=>r.fights.reduce((s,b)=>s+b[key],0)));
  const lines=['规则 '+rules+' · 序号 '+start+' 至 '+(start+count-1)+' · 直达 '+won.length+'/'+all.length+
    ' · 目标选牌 '+result.target.filter(r=>!r.fail).length+'/'+count+' · 品质优先 '+result.quality.filter(r=>!r.fail).length+'/'+count,
    '超时 '+all.flatMap(r=>r.fights).filter(b=>b.timeout).length+' 战 · 通关战斗中位 '+total('t')+' 秒 · 含停帧的操控时间中位 '+total('wall')+' 秒'];
  if(rules>=28)lines.push('通关中位 · 模块总等级 '+median(won.map(r=>r.levels))+' · 种类 '+median(won.map(r=>r.unique))+' · 遗物 '+median(won.map(r=>r.slots)));
  if(rules>=27){
    const against=params.has('compare')?Number(params.get('compare')):null;
    const before=against===null?null:simulateVoyages(against,start,count,policy,controls);
    if(before && Object.values(before).flat().some(r=>r.fights.some(b=>b.timeout)))throw Error('对照组战斗超时');
    lines.push('选项 · '+JSON.stringify({policy,...controls})+' · 空档只累计连续 2 秒未造成实际扣血后的时间');
    for(const [strategy,rows] of Object.entries(result)){
      const wins=rows.filter(r=>!r.fail),label=strategy==='target'?'定向':'品质';
      const levels=r=>r.levels>=18 && r.levels<=21,types=r=>r.unique>=14 && r.unique<=17;
      lines.push(label+' · 通关 '+wins.length+'/'+rows.length+' · 总等级 / 种类 / 同时达标 '+
        [levels,types,r=>levels(r)&&types(r)].map(test=>wins.filter(test).length).join('/')+
        ' · 新增 / 重复升级 / 移除 / 购买 / 精炼中位 '+['added','upgrades','removed','bought','forged'].map(k=>median(wins.map(r=>r.modules[k]))).join('/'));
      const pairs=before?durationPairs(wins,before[strategy]):null;
      const sum=r=>r.fights.reduce((s,b)=>s+b.t,0);
      if(pairs)lines.push(label+' · 同种子同路线同敌群 '+pairs.length+' 对 · 战斗差中位 '+median(pairs.map(([a,b])=>sum(b)-sum(a)))+' 秒');
      const matched=pairs?pairs.map(p=>p[1]):wins;
      const previous=pairs?phaseBreakdown(pairs.map(p=>p[0])):null;
      for(const [name,value] of phaseBreakdown(matched)){
        if(previous)lines.push(label+' · '+name+' · 规则 '+against+' · '+(previous.get(name)??'无样本'));
        lines.push(label+' · '+name+' · 规则 '+rules+' · '+value);
      }
      const late=matched.flatMap(r=>r.fights).filter(b=>[relaySector,2].includes(b.sector) && ['battle','boss'].includes(b.kind));
      for(const kind of ['battle','boss']){
        const group=late.filter(b=>b.kind===kind),low=group.filter(b=>b.fits<4),high=group.filter(b=>b.fits>=4);
        lines.push(label+(kind==='battle'?'普通战':'首领战')+' · 适配不足 4 件 / 至少 4 件 '+low.length+'/'+high.length+
          ' 战 · 时长中位 '+[low,high].map(rs=>median(rs.map(b=>b.t))).join('/')+' 秒');
      }
    }
    const relay=all.filter(r=>r.fights.some(f=>f.sector===relaySector && f.kind==='boss'));
    const core=all.map(r=>r.fights.find(f=>f.sector===2)).filter(Boolean);
    const elite=all.flatMap(r=>r.fights).filter(b=>b.kind==='elite' && b.won && b.room!==sentinelRoom);
    const atRelay=condition=>relay.filter(r=>condition(r.fights.find(f=>f.sector===relaySector && f.kind==='boss'))).length;
    lines.push('中继站觉醒 · 任务 '+atRelay(b=>b.rank===3 && b.entry==='task')+' · 整备 '+atRelay(b=>b.rank===3 && b.entry==='prep')+
      ' · 已觉醒 '+atRelay(b=>b.rank===3)+'/'+relay.length+' · 入战未觉醒 '+atRelay(b=>b.rank!==3)+
      ' · 进入首领战 '+relay.length+' · 内核首战觉醒 '+core.filter(b=>b.rank===3).length+'/'+core.length+
      ' · 精英超过 90 秒 '+elite.filter(b=>b.t>90).length+'/'+elite.length);
    for(const area of voyageOrder(rules)){
      const group=elite.filter(b=>b.sector===area);
      if(group.length)lines.push(planFor(area).name+'精英 · '+group.map(b=>b.t).join(' '));
    }
    for(const [key,label] of [['t','战斗时长'],['wall','含停帧时长']]){
      lines.push(label+'样本 · '+won.map(r=>r.fights.reduce((s,b)=>s+b[key],0).toFixed(2)).join(' '));
    }
    const layers=relay.map(r=>r.fights.find(f=>f.method==='task')?.layer).filter(Boolean);
    lines.push('任务完成层数 · '+layers.join(' '));
    if(all.some(r=>r.fights.some(b=>b.sector<=1 && b.rank===3)))throw Error('觉醒提前');
  }
  if(rules>=26){
    const equipped=all.filter(r=>r.fights.some(f=>f.shield));
    if(all.some(r=>r.fights.some(f=>!f.shield && f.blocks)))throw Error('未装备护盾时有抵挡记录');
    lines.push('持盾参战 '+equipped.length+'/'+all.length+' 趟 · 其中通关 '+equipped.filter(r=>!r.fail).length+' 趟'+
      ' · 累计抵挡 '+equipped.flatMap(r=>r.fights).reduce((sum,f)=>sum+f.blocks,0)+' 次');
  }
  for(const kind of ['battle','elite','challenge','boss']){
    const rows=fights.filter(b=>b.kind===kind);
    lines.push(kind+' · '+rows.length+' 战 · 中位 '+median(rows.map(r=>r.t))+' 秒');
  }
  for(const area of voyageOrder(rules)){
    const loss=all.filter(r=>r.fail && r.fights.at(-1).sector===area).length;
    lines.push(planFor(area).name+' · 止步 '+loss+' 趟 · 首领中位 '+median(fights.filter(f=>f.kind==='boss' && f.sector===area).map(f=>f.t))+' 秒');
  }
  if(rules>=25){
    const kind={base:'固定横移',reverse:'反向起步',switch:'遇红圈换道',avoid:'比较碰撞范围后绕行',armor:'入内核前优先保险回路',dodge:'全程避开近敌和弹幕',practice:'中继站按觉醒目标调整连跳和接箭',follow:'觉醒后继续五跳或完美接箭'}[policy];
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

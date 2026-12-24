// Sector charts are layered routes in the spirit of Slay the Spire, but the player never
// sees them: only the immediate exits are shown on the combat deck.
const nodeKinds={
  noise:{label:'杂波',short:'？',door:6,signal:'#c2bcca'},
  warp:{label:'跃迁',short:'跃',door:8,signal:'#b3e1ff'},
  battle:{label:'战斗',short:'战',door:0,signal:'#8ff7d4'},
  elite:{label:'精英',short:'精',door:1,signal:'#ffca78'},
  boss:{label:'首领',short:'首',door:2,signal:'#f6a6ce'},
  event:{label:'事件',short:'事',door:3,signal:'#c9a9ff'},
  shop:{label:'商店',short:'商',door:4,signal:'#ffd86b'},
  repair:{label:'修理',short:'修',door:5,signal:'#7ff0e4'},
  challenge:{label:'挑战',short:'挑',door:6,signal:'#e9edf8'},
  prep:{label:'整备',short:'整',door:7,signal:'#8fd3ff'},
  launch:{label:'出航',short:'航',door:0,signal:'#8ff7d4'}
};
// 7×7 plaque glyphs drawn above each door. Battle doors show a band lamp instead.
const doorIcons={
  noise:['.X..XX.','XX...X.','...XX..','.X..X.X','X..X...','..X..XX','.XX.X..'],
  warp:['..XXX..','.X...X.','X..X..X','X.XXX.X','X..X..X','.X...X.','..XXX..'],
  elite:['X.....X','.X...X.','..X.X..','...X...','..X.X..','.X...X.','X.....X'],
  boss:['..XXX..','.X...X.','X..X..X','X.XXX.X','X..X..X','.X...X.','..XXX..'],
  event:['..XXX..','.X...X.','.....X.','....X..','...X...','.......','...X...'],
  shop:['...X...','..XXX..','.XX.XX.','XX...XX','.XX.XX.','..XXX..','...X...'],
  repair:['.X...X.','.XX.XX.','..XXX..','...X...','...X...','...X...','..XXX..'],
  challenge:['XXXXXXX','.X...X.','..X.X..','...X...','..X.X..','.X...X.','XXXXXXX'],
  prep:['.X.X.X.','XXXXXXX','.X.X.X.','.X.X.X.','.X.X.X.','XXXXXXX','.X.X.X.'],
  launch:['...X...','..XXX..','.X.X.X.','...X...','...X...','..X.X..','.X...X.']
};
const bands=[
  {name:'跃频',root:0,color:'#ffd35c'},
  {name:'标频',root:3,color:'#7ff9e0'},
  {name:'截频',root:6,color:'#ffb057'}
];
const finaleSector=3;
const sectorPlans=[{
  name:'外环',randomLayers:4,width:3,doubleChance:.65,minChoices:2,eliteFrom:3,
  weights:[['battle',55],['elite',10],['event',15],['shop',8],['repair',7],['challenge',5]],
  openingRoom:0,battleRooms:[1,2,4,5,6,8],eliteRooms:[7,10,11,12],bossRoom:3,bossName:'裂刃守卫'
},{name:'船坞',randomLayers:5,width:4,doubleChance:.60,minChoices:3,eliteFrom:2,fixedBerths:true,
  weights:[['battle',45],['elite',15],['event',15],['shop',10],['repair',8],['challenge',7]],
  openingRoom:13,battleRooms:[17,18,14,17,18,13],eliteRooms:[15,10,11,12],bossRoom:16,bossName:'蜂群母舰'
},{name:'内核',randomLayers:5,width:4,doubleChance:.60,minChoices:3,eliteFrom:2,
  weights:[['battle',40],['elite',18],['event',15],['shop',10],['repair',9],['challenge',8]],
  openingRoom:19,openingBand:1,battleRooms:[21,22,19],eliteRooms:[23],bossRoom:20,bossName:'镜面执政官'
},{name:'终局',width:1,bossRoom:9,bossName:'静默核心'}];
// Rule 25. Sector IDs are stable save keys. Trails use visit order.
const relaySector=4,relayRoom=36,relayBossRoom=42;
const shortRoute=[0,1,2,3],longRoute=[0,1,relaySector,2,3];
const voyageOrder=rules=>rules>=25?longRoute:shortRoute;
function nextSector(area=sector){
  const order=voyageOrder(bossRulesVersion);
  return order[order.indexOf(area)+1];
}
const relayPlan={
  name:'中继站',randomLayers:5,width:4,doubleChance:.64,minChoices:3,eliteFrom:2,
  weights:[['battle',49],['elite',14],['event',12],['shop',9],['repair',8],['challenge',8]],
  openingRoom:36,openingBand:2,battleRooms:[37,38,39,40,41],eliteRooms:[38,40,41],bossRoom:42,bossName:'环流调度官'
};
const planFor=zone=>zone===relaySector?relayPlan:sectorPlans[zone];
const originalAffixes=['加固','迅捷','召集'];
const eliteAffixes=[...originalAffixes,'共鸣','静默'];
// Stored encounter IDs also appear in old runs and exported samples.
const displayAffix=id=>({共鸣:'遗盾',静默:'断链'})[id]??id;
const affixTitle=(primary,extra)=>displayAffix(primary)+(extra?'＋'+displayAffix(extra):'');
const overloadEchoes=15;
// Only upgrade an existing optional door. Every approach must offer a visible,
// ordinary battle without a threat. Keep IDs, edges and all other rolls intact.
function offerOverload(map,key){
  const choices=map.nodes.filter(node=>node.type==='elite' && node.layer>=2 && !node.scrambled &&
    node.parents.length && node.parents.every(id=>map.nodes[id].exits.some(other=>{
      const door=map.nodes[other];
      return door.type==='battle' && !door.scrambled && !threatFor(door,key,map.sector,1);
    })));
  if(!choices.length)return;
  const roll=chartRandom(key^0x45e33be1,map.sector,0);
  const node=choices[Math.floor(roll()*choices.length)];
  // Only an active unit can benefit from haste. Template summoners can be hives or beacons.
  node.overload=({加固:'共鸣',共鸣:'加固',迅捷:roll()<.5?'共鸣':'召集',
    召集:node.room===lockdownRoom?'迅捷':'共鸣',静默:'召集'})[node.affix];
}
const threatLabel=id=>id==='静默场'?'断链场':id==='限时'?'限时升档':id;
const eliteTactics={
  加固:'装甲抵挡第一次伤害。先破甲，再打重击。',
  迅捷:'追击或冲刺更快，蓄力攻击间隔更短。提前横移。',
  召集:'入场后每 8 秒召来两只侦察蜂。倒数结束前击破它。',
  共鸣:'击破时，3 格内的其他敌人各获 2 点护盾。可先清理周围敌人。',
  静默:'精英周围 1.5 格内停止续跳，仍能发箭和收箭。'
};
function eliteAdvice(id,rules){
  return (eliteTactics[id]??regionalAffixTips[id]??'')+(id==='静默' && rules>=20?'每 5 秒暂停 1.4 秒，虚线闭合前可续跳。':'');
}
// The door and the fight select from the same ordered list without consuming voyage RNG.
function formationEliteIndex(types,key,area,node,affix,rules){
  const all=types.map((_,i)=>i).filter(i=>types[i]!==reflectorType);
  const valid=affix==='迅捷'?all.filter(i=>[0,1,3,4].includes(types[i])):all;
  const pool=valid.length?valid:all;
  const roll=chartRandom(key^0xcab7d103,area,node);
  const pick=pool[Math.floor(roll()*pool.length)];
  if(rules>=20 && affix==='静默' && types[pick]===beaconType){
    const other=pool.filter(i=>types[i]!==beaconType);
    if(other.length)return other[Math.floor(roll()*other.length)];
  }
  return pick;
}
function elitePreview(node,key,area,rules){
  if(!node.affix)return '';
  const cleared=completedRoutes.reduce((sum,trail)=>sum+trail.length,node.layer-1);
  const slots=planWave(node.room,0,cleared,roomMirrored(key,node.room),false,node.formation).opening;
  const i=area===relaySector?2:node.formation===undefined?slots.findIndex(s=>s[3]==='elite'):
    formationEliteIndex(slots.map(s=>s[0]),key,area,node.id,node.affix,rules);
  return i<0?'':affixTitle(node.affix,node.overload)+labels[slots[i][0]];
}
function threatAdvice(id){
  if(id==='限时' && bossRulesVersion>=25)return fightLimit(false)+' 秒内过关可升档，超时按普通舱结算。';
  return id==='静默场' && bossRulesVersion>=20 && silenceLevel<16?
    '中央 3 格断链，每 5 秒暂停 1.4 秒。虚线闭合前可续跳。':doorThreats[id].hint;
}
const eventStories=['失真回波','求救信号','沉默的乘客','截获航标'];
const challengeRules=['限时','无伤'];
const challengeTime=45,threatTime=60;
function fightLimit(challenge=true){
  return bossRulesVersion>=25?(challenge?90:100):(challenge?challengeTime:threatTime);
}
const doorThreats={
  '增援加倍':{icon:'＋',hint:'每波后援成对进场。'},
  '精英随行':{icon:'◆',hint:'首波多一名加固的精英铁卫。'},
  '限时':{icon:'◷',hint:'60 秒内过关可获得升档奖励，超时按普通舱结算。'},
  '静默场':{icon:'◎',hint:'中央三格内命中后停止续跳，可以召回。'}
};
// A separate seeded stream keeps existing layouts, first rewards and old saves reproducible.
function threatFor(node,seed,sector,version){
  if(version!==1 || node?.type!=='battle' || node.layer<3)return null;
  const roll=chartRandom(seed^0x93b71fc5,sector,node.id);
  if(roll()>=.28)return null;
  return Object.keys(doorThreats)[Math.floor(roll()*4)];
}
const supplyKinds=new Set(['shop','repair']);

function chartSeed(seed,sector,attempt){
  return (seed^Math.imul(sector+1,0x9e3779b1)^Math.imul(attempt+1,0x85ebca77))>>>0;
}
function chartRandom(seed,sector,attempt){
  let state=chartSeed(seed,sector,attempt);
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
}
function validChartTrail(map,trail){
  return Array.isArray(trail) && trail.length<=map.steps && trail.every((id,i)=>
    Number.isInteger(id) && !!map.nodes[id] && (i===0?id===map.start:map.nodes[trail[i-1]].exits.includes(id)));
}
function pickWeighted(rand,entries){
  const total=entries.reduce((sum,[,weight])=>sum+weight,0);
  let roll=rand()*total;
  for(const [value,weight] of entries)if((roll-=weight)<0)return value;
  return entries.at(-1)[0];
}
function shuffledBy(rand,items){
  items=[...items];
  for(let i=items.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
  return items;
}
function generateChart(seed,sector=0,dockLayout=2,coreLayout=2,version=0,silence=0,roster=null,rules=0){
  const long=version && rules>=25;
  const map=baseChart(seed,sector,dockLayout,coreLayout,silence,long);
  if(long)map.offset=longRoute.indexOf(sector)*8;
  if(roster && version && sector!==relaySector){map.rotationRoom=roster[sector];map.nodes[map.boss].room=roster[sector];}
  if(version && sector===finaleSector && rules>=24)optionalFinale(map);
  if(!version || sector===finaleSector || (sector===1 && dockLayout===1) || (sector===2 && coreLayout===1))return map;
  if(silence>=10){
    const candidates=map.nodes.filter(node=>node.layer>1 && node.layer<map.steps-1);
    const shuffled=shuffledBy(chartRandom(seed^0xabd3147,sector,0),candidates);
    for(const node of shuffled.slice(0,2))node.scrambled=true;
  }
  if(sector===relaySector){
    dressRelayChart(map,seed);
    return rules>=27?separateChambers(map,seed):map;
  }
  const authored=new Set();
  for(const node of map.nodes){
    const roll=chartRandom(seed^0x713ac40b,sector,node.id);
    const eventFight=node.type==='event' && (node.event.kind==='ambush' || (node.event.kind==='story' && node.event.story===1));
    if(!eventFight && !['elite','battle','challenge'].includes(node.type))continue;
    if(node.type==='elite')node.affix=eliteAffixes[Math.floor(roll()*eliteAffixes.length)];
    const signature=node.type+'-'+node.room;
    const fixed=node.layer===1 || (sector===1 && node.layer===2);
    const compose=!fixed && (eventFight || node.type==='challenge' || node.room===7 || authored.has(signature) ||
      (sector===0 && node.type==='battle' && roll()<.65));
    if(compose){
      const fight=eventFight?node.event:node;
      fight.room=templateRoomStart+sector;
      fight.formation=Math.floor(roll()*sectorFormations[sector].length);
      fight.terrain=Math.floor(roll()*sectorTerrains[sector].length);
    }else authored.add(signature);
  }
  if(rules>=6)expandJunctions(map);
  if(rules>=7)addThreeWayFork(map,seed);
  // Preserve every existing fork. Give the remaining maps a second roll.
  if(rules>=8 && map.threeWay==null)addThreeWayFork(map,seed^0xb0719);
  if(rules>=11 && sector===0 && !silence)addOpeningBattle(map,seed);
  if(rules>=21 && sector===2)offerOverload(map,seed);
  if(rules>=24)regionalChart(map,seed,silence);
  return rules>=27?separateChambers(map,seed):map;
}
// Append only after every seeded fork. Old node IDs and all existing paths stay intact.
function addOpeningBattle(map,seed){
  const {nodes}=map,start=nodes[map.start];
  const [left,right]=start.exits.map(id=>nodes[id]);
  if(left.type==='battle' || right.type==='battle')return;
  const exits=[...new Set([left.exits.at(-1),right.exits[0]])];
  const node={id:nodes.length,layer:2,col:(left.col+right.col)/2,parents:[start.id],
    type:'battle',room:1,band:(seed>>>0)%bands.length,resupply:true,exits};
  start.exits.splice(1,0,node.id);nodes.push(node);
  for(const id of exits)nodes[id].parents.push(node.id);
  // Never funnel the new branch into a mandatory elite or cross an existing line.
  if(!chartProblems(map).length)return;
  for(const id of exits)nodes[id].parents.pop();
  start.exits.splice(1,1);nodes.pop();
}
// Slip an optional room between two existing exits. Its connection must fit
// between the neighbouring paths, without rerolling a single existing room.
function addThreeWayFork(map,seed){
  const {nodes,sector}=map,rand=chartRandom(Math.imul(seed^0x5b2781,0x9e3779b1),sector,0);
  if(rand()>=.65)return;
  const forks=nodes.filter(n=>n.layer>1 && n.layer<map.steps-2 && n.exits.length===2);
  for(const from of shuffledBy(rand,forks)){
    const [left,right]=from.exits.map(id=>nodes[id]);
    if(left.type===right.type || left.scrambled || right.scrambled)continue;
    const col=(left.col+right.col)/2;
    if(nodes.some(node=>node.layer===left.layer && node.col===col))continue;
    const exits=[...new Set([left.exits.at(-1),right.exits[0]])];
    const special={id:nodes.length,col,layer:left.layer,parents:[from.id],exits};
    const kinds=shuffledBy(rand,['传说试炼','藏宝舱','失真交易','隐藏航线']);
    for(const title of kinds){
      const type=title==='传说试炼'?'challenge':'event';
      if(left.type===type || right.type===type)continue;
      if(title==='隐藏航线' && (left.layer>=map.steps-2 ||
        !exits.some(id=>!nodes[id].scrambled && nodes[id].exits.some(next=>!nodes[next].scrambled))))continue;
      const node={...special,type,title};
      if(type==='challenge'){
        node.rule=challengeRules[Math.floor(rand()*challengeRules.length)];
        node.room=templateRoomStart+sector;
        node.formation=Math.floor(rand()*sectorFormations[sector].length);
        node.terrain=Math.floor(rand()*sectorTerrains[sector].length);
      }else node.event=title==='失真交易'?{kind:'story',story:0}:{kind:title==='藏宝舱'?'crate':'merchant'};
      map.threeWay=from.id;nodes.push(node);from.exits.splice(1,0,node.id);
      for(const id of exits)nodes[id].parents.push(node.id);
      if(!chartProblems(map).length)return;
      for(const id of exits)nodes[id].parents.pop();
      from.exits.splice(1,1);nodes.pop();delete map.threeWay;
      // Every alternative has the same structural constraints.
      break;
    }
  }
}
// Preserve room identities, fixed encounters and every existing route. Test
// each new link against the same constraints used by the original generator.
function expandJunctions(map){
  const nodes=map.nodes;
  for(const from of nodes){
    if(from.exits.length!==1 || from.layer>=map.steps-2)continue;
    const first=nodes[from.exits[0]];
    if(map.singleElite && first.type==='elite')continue;
    const options=nodes.filter(to=>to.layer===from.layer+1 && to!==first && Math.abs(to.col-from.col)<=1);
    options.sort((a,b)=>Number(supplyKinds.has(b.type))-Number(supplyKinds.has(a.type)) || a.col-b.col);
    for(const to of options){
      from.exits.push(to.id);to.parents.push(from.id);
      if(!chartProblems(map).length){
        from.exits.sort((a,b)=>nodes[a].col-nodes[b].col);
        break;
      }
      from.exits.pop();to.parents.pop();
    }
  }
}
function baseChart(seed,sector,dockLayout,coreLayout,silence,long=false){
  const plan={...planFor(sector)};
  if(long && sector===0)plan.randomLayers=5;
  if(silence>=14)plan.singleElite=true;
  if(sector===finaleSector)return finaleChart();
  if(sector===2 && coreLayout===1)return coreTrialChart(sector);
  const berths=plan.fixedBerths?shipyardBerths(seed,sector):null;
  if(berths && dockLayout===1)return legacyDock(berths,sector);
  for(let attempt=0;attempt<200;attempt++){
    const chart=buildChart(plan,chartRandom(seed,sector,attempt),sector,berths);
    if(chart && long)chart.offset=longRoute.indexOf(sector)*8;
    if(chart && !chartProblems(chart).length){chart.attempt=attempt;return chart}
  }
  const fallback=exampleChart(sector,seed);
  if(long && sector===0){
    const prep=fallback.nodes[fallback.prep],parents=prep.parents;
    prep.parents=[];
    for(const parent of parents){
      const from=fallback.nodes[parent],id=fallback.nodes.length;
      from.exits=[id];prep.parents.push(id);
      fallback.nodes.push({id,layer:6,col:from.col,parents:[parent],type:'battle',room:8,band:1,exits:[prep.id]});
    }
    prep.layer++;fallback.nodes[fallback.boss].layer++;fallback.steps++;
  }
  fallback.attempt=-1;return fallback;
}
function shipyardBerths(seed,sector){
  const rand=chartRandom(seed,sector,0),eliteId=rand()<.5?1:2;
  const band=Math.floor(rand()*bands.length);
  const affix=originalAffixes[Math.floor(rand()*originalAffixes.length)];
  return [1,2].map(id=>id===eliteId?{type:'elite',room:15,affix}:{type:'battle',room:14,band});
}
// Old saves already in the dock keep their original doors all the way to settlement.
function legacyDock(berths,sector){
  const nodes=[{id:0,layer:1,col:1,type:'battle',room:13,exits:[1,2],parents:[]}];
  for(const id of [1,2]){
    nodes.push({id,layer:2,col:id===1?0:2,exits:[3],parents:[0],...berths[id-1]});
  }
  nodes.push({id:3,layer:3,col:1,type:'boss',room:sectorPlans[sector].bossRoom,exits:[],parents:[1,2]});
  return {sector,nodes,start:0,prep:null,boss:3,steps:3};
}
function coreTrialChart(sector){
  const plan=planFor(sector);
  return {sector,start:0,prep:null,boss:1,steps:2,nodes:[
    {id:0,layer:1,col:1,type:'battle',room:plan.openingRoom,band:1,parents:[],exits:[1]},
    {id:1,layer:2,col:1,type:'boss',room:plan.bossRoom,parents:[0],exits:[]}
  ]};
}
function warpFrom(map,node){
  return node?.type==='boss' && map.sector!==finaleSector && (map.sector===0 || map.prep!==null);
}
function finaleChart(){
  return {sector:finaleSector,start:0,prep:0,boss:1,steps:2,nodes:[
    {id:0,layer:1,col:0,type:'prep',title:'终局整备',parents:[],exits:[1]},
    {id:1,layer:2,col:0,type:'boss',room:sectorPlans[finaleSector].bossRoom,parents:[0],exits:[]}
  ]};
}
function chartProgress(map,node,trail=route){
  if(map.guardian!==undefined){
    const extra=trail.includes(map.guardian);
    const base=(map.offset??23)+2;
    return {step:node?.type==='boss'?base+Number(extra):node?.id===map.guardian?base:base-1,total:base+Number(extra)};
  }
  if(map.offset!==undefined)return {step:map.offset+(node?.layer??0),total:34};
  const offset=map.sector===finaleSector?23:0;
  return {step:offset+(node?.layer??0),total:offset+map.steps};
}
function finishChart(nodes,sector){
  const prep=nodes.find(node=>node.type==='prep'),boss=nodes.find(node=>node.type==='boss');
  return {sector,nodes,start:0,prep:prep.id,boss:boss.id,steps:boss.layer};
}
function buildChart(plan,rand,sector,berths){
  const nodes=[],byId=id=>nodes[id];
  const make=(layer,col)=>{const node={id:nodes.length,layer,col,type:null,exits:[],parents:[]};nodes.push(node);return node};
  const link=(from,to)=>{from.exits.push(to.id);to.parents.push(from.id)};
  const center=Math.floor((plan.width-1)/2),lastRandom=plan.randomLayers+1;
  const start=make(1,center);
  let layer=[start];
  for(let depth=2;depth<=lastRandom;depth++){
    const next=new Map();
    let floor=0;
    // Sources run left to right and never aim left of an earlier source: edges cannot cross.
    for(const from of layer){
      const want=from.layer===1?2:rand()<plan.doubleChance?2:1;
      const options=[from.col-1,from.col,from.col+1].filter(col=>col>=floor&&col>=0&&col<plan.width);
      let picks;
      if(berths && depth===2)picks=[0,2];
      else if(want===2&&options.length>=2){
        const i=Math.floor(rand()*options.length);
        let j=Math.floor(rand()*(options.length-1));if(j>=i)j++;
        picks=[options[i],options[j]].sort((l,r)=>l-r);
      }else picks=[options[Math.floor(rand()*options.length)]];
      floor=picks.at(-1);
      for(const col of picks){
        if(!next.has(col))next.set(col,make(depth,col));
        link(from,next.get(col));
      }
    }
    layer=[...next.values()].sort((l,r)=>l.col-r.col);
    if(layer.length<2)return null;
  }
  const prep=make(lastRandom+1,center),boss=make(lastRandom+2,center);
  for(const node of layer)link(node,prep);
  link(prep,boss);
  start.type='battle';start.room=plan.openingRoom;
  if(plan.openingBand!==undefined)start.band=plan.openingBand;
  prep.type='prep';boss.type='boss';boss.room=plan.bossRoom;
  for(let depth=2;depth<=lastRandom;depth++){
    for(const node of nodes.filter(item=>item.layer===depth)){
      if(berths && depth===2){Object.assign(node,berths[node.id-1]);continue;}
      let placed=false;
      for(let tries=0;tries<40&&!placed;tries++){
        const type=pickWeighted(rand,plan.weights);
        placed=fits(node,type,byId,plan)&&dressNode(node,type,rand,plan,byId);
      }
      if(!placed)return null;
    }
  }
  const chart=finishChart(nodes,sector);
  if(plan.singleElite)chart.singleElite=true;
  // Every route needs at least one supply stop; convert a plain chamber where that fits.
  for(let guard=0;guard<12;guard++){
    const dry=chartRoutes(chart).find(route=>!route.some(id=>supplyKinds.has(byId(id).type)));
    if(!dry)break;
    const candidates=dry.map(byId).filter(node=>node.layer>(berths?2:1)&&node.layer<=lastRandom&&(node.type==='battle'||node.type==='event'));
    let fixed=false;
    for(const node of shuffledBy(rand,candidates)){
      for(const type of shuffledBy(rand,['shop','repair'])){
        if(fits(node,type,byId,plan)&&dressNode(node,type,rand,plan,byId)){fixed=true;break}
      }
      if(fixed)break;
    }
    if(!fixed)return null;
  }
  return chart;
}
function fits(node,type,byId,plan){
  const parents=node.parents.map(byId),children=node.exits.map(byId);
  if((type==='elite'||type==='challenge')&&node.layer<plan.eliteFrom)return false;
  if(type==='elite'&&parents.some(parent=>(!plan.singleElite && parent.exits.length<2)||parent.type==='elite'))return false;
  if(type==='elite'&&children.some(child=>child.type==='elite'))return false;
  if(supplyKinds.has(type)&&[...parents,...children].some(other=>supplyKinds.has(other.type)))return false;
  if(type==='repair'&&node.layer===plan.randomLayers+1)return false;
  if(type!=='battle'){
    for(const parent of parents)for(const id of parent.exits){
      const sibling=byId(id);
      if(sibling!==node&&sibling.type===type)return false;
    }
  }
  return true;
}
function dressNode(node,type,rand,plan,byId){
  const parents=node.parents.map(byId);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const freshRoom=pool=>{
    const fresh=pool.filter(room=>!parents.some(parent=>parent.room===room));
    return pick(fresh.length?fresh:pool);
  };
  const traits={type};
  if(type==='battle'){
    // Two battle doors side by side always lean towards different bands.
    const taken=new Set();
    for(const parent of parents)for(const id of parent.exits){
      const sibling=byId(id);
      if(sibling!==node&&sibling.type==='battle')taken.add(sibling.band);
    }
    const free=[0,1,2].filter(band=>!taken.has(band));
    if(!free.length)return false;
    traits.band=pick(free);traits.room=freshRoom(plan.battleRooms);
  }else if(type==='elite'){
    traits.room=freshRoom(plan.eliteRooms);
    if(traits.room>=10)traits.affix=pick(originalAffixes);
  }else if(type==='challenge'){
    traits.room=freshRoom(plan.battleRooms);traits.rule=pick(challengeRules);
  }else if(type==='event'){
    const roll=rand();
    traits.event=roll<.6?{kind:'story',story:Math.floor(rand()*eventStories.length),room:freshRoom(plan.battleRooms)}
      :roll<.8?{kind:'ambush',room:freshRoom(plan.battleRooms)}
      :roll<.9?{kind:'merchant'}:{kind:'crate'};
  }
  for(const key of ['band','room','affix','rule','event'])delete node[key];
  Object.assign(node,traits);
  return true;
}
function chartRoutes(chart){
  const routes=[];
  const walk=(id,trail)=>{
    const node=chart.nodes[id];trail=[...trail,id];
    if(!node.exits.length)routes.push(trail);
    else for(const next of node.exits)walk(next,trail);
  };
  walk(chart.start,[]);
  return routes;
}
function chartProblems(chart){
  const plan=chart.sector===0 && chart.offset===0?{...sectorPlans[0],randomLayers:5}:planFor(chart.sector),nodes=chart.nodes,byId=id=>nodes[id],problems=[];
  const start=byId(chart.start),bossRoom=chart.rotationRoom??plan.bossRoom;
  if(chart.sector===finaleSector){
    const last=byId(chart.boss);
    if(chart.guardian!==undefined){
      const guard=byId(chart.guardian);
      return nodes.length===3 && chart.steps===3 && chart.prep===chart.start && start?.type==='prep' && start.layer===1 &&
        !start.parents.length && start.exits.join()===last?.id+','+guard?.id && guard?.type==='elite' &&
        guard.room===sentinelRoom && guard.layer===2 && guard.parents.join()===String(start.id) &&
        guard.exits.join()===String(last?.id) && last?.type==='boss' && last.layer===3 && last.room===bossRoom &&
        last.parents.join()===start.id+','+guard.id && !last.exits.length?[]:['终局分岔无效'];
    }
    return nodes.length===2 && chart.steps===2 && chart.prep===chart.start && start?.type==='prep' && start.layer===1 &&
      !start.parents.length && start.exits.length===1 && start.exits[0]===last?.id && last?.type==='boss' &&
      last.layer===2 && last.room===bossRoom && last.parents.length===1 && last.parents[0]===start.id && !last.exits.length?[]:['终局航线无效'];
  }
  if(chart.sector===2 && chart.steps===2){
    const boss=byId(chart.boss);
    return chart.steps===2 && nodes.length===2 && start.room===plan.openingRoom && start.exits.length===1 &&
      start.exits[0]===boss.id && boss.type==='boss' && boss.room===bossRoom && !boss.exits.length?[]:['内核试航路线无效'];
  }
  const openingFork=chart.sector===0 && start.exits.length===3 && byId(start.exits[1]).resupply;
  if(start.type!=='battle'||(!openingFork && start.exits.length!==2))problems.push('L1 舱门无效');
  if(plan.fixedBerths && chart.steps===3){
    const berths=start.exits.map(byId),boss=byId(chart.boss);
    if(chart.steps!==3 || nodes.length!==4 || start.room!==plan.openingRoom ||
       boss?.type!=='boss' || boss.room!==bossRoom || boss.layer!==3 || boss.exits.length ||
       !berths.every(node=>node && node.layer===2 && node.exits.length===1 && node.exits[0]===boss.id && boss.parents.includes(node.id) && node.parents.includes(start.id)) ||
       !berths.some(node=>node.type==='battle') || !berths.some(node=>node.type==='elite'))problems.push('船坞前哨分岔无效');
    return problems;
  }
  const lastRandom=plan.randomLayers+1;
  if(plan.fixedBerths){
    const berths=start.exits.map(byId);
    if(!berths.some(n=>n.type==='battle' && n.room===14) || !berths.some(n=>n.type==='elite' && n.room===15))problems.push('双泊位缺失');
  }
  if(chart.steps!==lastRandom+2 || byId(chart.prep)?.type!=='prep' || byId(chart.prep)?.exits[0]!==chart.boss ||
     byId(chart.boss)?.room!==bossRoom)problems.push('整备或首领位置无效');
  for(let depth=2;depth<=lastRandom;depth++){
    const width=nodes.filter(node=>node.layer===depth).length;
    const extra=chart.threeWay!==undefined && byId(chart.threeWay).layer+1===depth;
    if(width<2||width>plan.width+Number(extra))problems.push('L'+depth+' 宽度 '+width);
  }
  for(const node of nodes){
    const parents=node.parents.map(byId);
    if(node.id===chart.threeWay){
      if(node.exits.length!==3 || new Set(node.exits.map(id=>byId(id).type)).size!==3 ||
        node.layer===1 || node.exits.some(id=>byId(id).scrambled))problems.push('三门分岔无效 '+node.id);
    }else if(node===start && openingFork){
      if(byId(node.exits[1]).type!=='battle' || new Set(node.exits.map(id=>byId(id).type)).size!==3)problems.push('外环首舱分岔无效');
    }else if(node.exits.length>2)problems.push('节点 '+node.id+' 超过两扇门');
    if(node.layer<lastRandom&&node.exits.some(id=>Math.abs(byId(id).col-node.col)>1))problems.push('节点 '+node.id+' 跨列连线');
    if(node.layer===lastRandom&&(node.exits.length!==1||node.exits[0]!==chart.prep))problems.push('节点 '+node.id+' 应只通往整备');
    if((node.type==='elite'||node.type==='challenge')&&node.layer<plan.eliteFrom)problems.push('节点 '+node.id+' 过早');
    if(!chart.singleElite && node.type==='elite'&&parents.some(parent=>parent.exits.length<2))problems.push('单门通向精英 '+node.id);
    if(supplyKinds.has(node.type)&&parents.some(parent=>supplyKinds.has(parent.type)))problems.push('补给相邻 '+node.id);
    if(node.type==='repair'&&node.layer===lastRandom)problems.push('整备前修理 '+node.id);
    if(node.exits.length===2){
      const [left,right]=node.exits.map(byId);
      if(left.type===right.type&&(left.type!=='battle'||left.band===right.band))problems.push('双门相同 '+node.id);
    }
  }
  for(const left of nodes)for(const right of nodes){
    if(left.layer!==right.layer||left.col>=right.col||!left.exits.length||!right.exits.length)continue;
    const leftMost=Math.max(...left.exits.map(id=>byId(id).col)),rightLeast=Math.min(...right.exits.map(id=>byId(id).col));
    if(leftMost>rightLeast)problems.push('连线交叉 '+left.id+'/'+right.id);
  }
  for(const route of chartRoutes(chart)){
    const stops=route.map(byId);
    if(stops.filter(node=>node.type==='elite').length>2)problems.push('路线精英过多');
    if(stops.some((node,i)=>i&&node.type==='elite'&&stops[i-1].type==='elite'))problems.push('精英相邻');
    if(!stops.some(node=>supplyKinds.has(node.type) || node.resupply))problems.push('路线缺少补给 '+route.join('-'));
    if(stops.filter(node=>node.exits.length>=2).length<plan.minChoices)problems.push('路线选择过少 '+route.join('-'));
  }
  return problems;
}
// The sector 1 example from the design document; also the fallback if generation fails.
function exampleChart(sector=0,seed=0){
  const plan=planFor(sector);
  if(sector===finaleSector)return finaleChart();
  if(sector===2 || sector===relaySector){
    // The eight-layer fallback shares the dock's tested door topology.
    const map=exampleChart(1,seed),rooms=sector===relaySector?{13:36,14:37,15:38,16:42,17:40,18:41}:{13:19,14:21,15:23,16:20,17:21,18:22};
    map.sector=sector;
    for(const node of map.nodes){
      if(node.room!==undefined)node.room=rooms[node.room];
      if(node.event?.room!==undefined)node.event.room=rooms[node.event.room];
    }
    map.nodes[map.start].band=plan.openingBand;
    return map;
  }
  const berths=plan.fixedBerths?shipyardBerths(seed,sector):null;
  const rows=berths?[
    [1,1,'battle',[1,2],{room:13}],
    [2,0,berths[0].type,[3,4],berths[0]],[2,2,berths[1].type,[4,5],berths[1]],
    [3,0,'shop',[6,7],{}],[3,1,'repair',[7],{}],[3,2,'shop',[7,8],{}],
    [4,0,'battle',[9,10],{room:17,band:0}],[4,1,'battle',[10,11],{room:18,band:1}],[4,2,'event',[11,12],{event:{kind:'crate'}}],
    [5,0,'event',[13],{event:{kind:'ambush',room:18}}],[5,1,'battle',[13,14],{room:13,band:2}],
    [5,2,'battle',[14,15],{room:17,band:1}],[5,3,'challenge',[15],{room:18,rule:'限时'}],
    [6,0,'battle',[16],{room:17,band:0}],[6,1,'event',[16],{event:{kind:'crate'}}],[6,2,'battle',[16],{room:18,band:2}],
    [7,1,'prep',[17],{}],[8,1,'boss',[],{room:plan.bossRoom}]
  ]:[
    [1,1,'battle',[1,2],{room:plan.openingRoom}],
    [2,0,'battle',[3,4],{band:0,room:1}],[2,2,'event',[4,5],{event:{kind:'story',story:0,room:2}}],
    [3,0,'elite',[6],{room:10,affix:'加固'}],[3,1,'battle',[6,7],{band:1,room:4}],[3,2,'shop',[8],{}],
    [4,0,'repair',[9],{}],[4,1,'shop',[9,10],{}],[4,2,'battle',[10,11],{band:2,room:5}],
    [5,0,'battle',[12],{band:0,room:6}],[5,1,'elite',[12],{room:7}],[5,2,'event',[12],{event:{kind:'crate'}}],
    [6,1,'prep',[13],{}],[7,1,'boss',[],{room:plan.bossRoom}]
  ];
  const nodes=rows.map(([layer,col,type,exits,traits],id)=>({id,layer,col,type,exits,parents:[],...traits}));
  for(const node of nodes)for(const id of node.exits)nodes[id].parents.push(node.id);
  return finishChart(nodes,sector);
}
function nodeTitle(node){
  if(node.resupply)return '补给前哨';
  if(node.title)return node.title;
  if(node.formation!==undefined)return formationAt(node.room,node.formation).name;
  switch(node.type){
    case 'event':return '信号异常';
    case 'shop':return '流动商人';
    case 'repair':return '维修与改装';
    case 'prep':return node.title??'整备舱';
    default:return names[node.room];
  }
}
function roomTitle(room,node){
  if(node?.resupply)return nodeTitle(node);
  const fight=node?.type==='event'?node.event:node;
  if(fight?.formation!==undefined && fight.room===room)return formationAt(room,fight.formation).name;
  return room>=0?names[room]:node?nodeTitle(node):'中转舱';
}
function doorDetails(node){
  if(node.room===sentinelRoom)return '可选 · 残响 +15 · 回复 '+sentinelRecovery();
  if(node.title==='藏宝舱')return '3 晶币 / 回复 2 体力';
  if(node.title==='失真交易')return '付 2 体力换失真模块';
  if(node.title==='隐藏航线')return '隐藏商人 · 免费探路';
  switch(node.type){
    case 'battle':return bands[node.band].name+'倾向';
    case 'elite':return (node.affix?affixTitle(node.affix,node.overload)+' · ':'')+'稀有模块 + 晶币'+(node.overload?' · 额外残响 +'+overloadEchoes:'');
    case 'boss':return bossTitle(node.room);
    case 'event':return '结果未知';
    case 'shop':return '用晶币购买';
    case 'repair':return '回复或强化';
    case 'challenge':return (node.rule==='限时'?'限时挑战 '+fightLimit()+' 秒':'无伤通过')+(rewardHistory.version===1?' · 传说优先':' · 稀有奖励');
    case 'prep':return '首领前最后一站';
  }
  return '';
}
function doorHint(node){
  if(node.room===sentinelRoom)return regionalAdvice(node,finaleSector);
  if(node.title==='藏宝舱')return '可取 3 晶币或回复 2 体力，只能取一样。';
  if(node.title==='失真交易')return '可放弃交易。消耗 2 体力，取得一件同时带有效果与代价的模块。';
  if(node.title==='隐藏航线')return '会见隐藏商人，离店时免费显示门后出口，不扣航标。';
  if(node.title==='传说试炼')return doorDetails(node)+'，挑战失败没有奖励。';
  if(node.type==='boss' && rotationRoom(node.room))return bossHint(node.room);
  if(node.terrain!==undefined){
    const terrain=sectorTerrains[node.room-templateRoomStart][node.terrain];
    return doorDetails(node)+' · '+terrain[0]+'。'+(eliteTactics[node.affix]??terrain[1]);
  }
  if(eliteTactics[node.affix])return eliteTactics[node.affix];
  switch(node.type){
    case 'battle':return '普通舱室，奖励偏向'+bands[node.band].name+'。';
    case 'elite':return '精英'+(node.affix?'（'+displayAffix(node.affix)+'）':'')+'带护卫，击破后得稀有模块和晶币。';
    case 'boss':return '星区首领 · '+doorDetails(node)+'。';
    case 'event':return '信号来源不明，可能是机会，也可能是伏击。';
    case 'shop':return '可以用晶币购买模块或回复体力。';
    case 'repair':return '回复 3 体力，或强化一个基础属性。';
    case 'challenge':return node.rule==='限时'?fightLimit()+' 秒内过关才有奖励。':'不受伤过关才有奖励。';
    case 'prep':return '首领战前的整备：回复、重调或强化。';
  }
  return '';
}

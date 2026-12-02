// Sector charts are layered routes in the spirit of Slay the Spire, but the player never
// sees them: each finished chamber only opens the one or two doors that lead onwards.
const nodeKinds={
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
const sectorPlans=[{
  name:'外环',randomLayers:4,width:3,doubleChance:.65,minChoices:2,eliteFrom:3,
  weights:[['battle',55],['elite',10],['event',15],['shop',8],['repair',7],['challenge',5]],
  openingRoom:0,battleRooms:[1,2,4,5,6,8],eliteRooms:[7,10,11,12],bossRoom:3,bossName:'裂刃守卫'
}];
const eliteAffixes=['加固','迅捷','召集'];
const eventStories=['失真回波','求救信号','沉默的乘客','截获航标'];
const challengeRules=['限时','无伤'];
const challengeTime=45;
const supplyKinds=new Set(['shop','repair']);

function chartRandom(seed,sector,attempt){
  let state=(seed^Math.imul(sector+1,0x9e3779b1)^Math.imul(attempt+1,0x85ebca77))>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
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
function generateChart(seed,sector=0){
  const plan=sectorPlans[sector];
  for(let attempt=0;attempt<200;attempt++){
    const chart=buildChart(plan,chartRandom(seed,sector,attempt),sector);
    if(chart && !chartProblems(chart).length){chart.attempt=attempt;return chart}
  }
  const fallback=exampleChart(sector);fallback.attempt=-1;return fallback;
}
function finishChart(nodes,sector){
  const prep=nodes.find(node=>node.type==='prep'),boss=nodes.find(node=>node.type==='boss');
  return {sector,nodes,start:0,prep:prep.id,boss:boss.id,steps:boss.layer};
}
function buildChart(plan,rand,sector){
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
      if(want===2&&options.length>=2){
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
  prep.type='prep';boss.type='boss';boss.room=plan.bossRoom;
  for(let depth=2;depth<=lastRandom;depth++){
    for(const node of nodes.filter(item=>item.layer===depth)){
      let placed=false;
      for(let tries=0;tries<40&&!placed;tries++){
        const type=pickWeighted(rand,plan.weights);
        placed=fits(node,type,byId,plan)&&dressNode(node,type,rand,plan,byId);
      }
      if(!placed)return null;
    }
  }
  const chart=finishChart(nodes,sector);
  // Every route needs at least one supply stop; convert a plain chamber where that fits.
  for(let guard=0;guard<12;guard++){
    const dry=chartRoutes(chart).find(route=>!route.some(id=>supplyKinds.has(byId(id).type)));
    if(!dry)break;
    const candidates=dry.map(byId).filter(node=>node.layer>1&&node.layer<=lastRandom&&(node.type==='battle'||node.type==='event'));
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
  // An elite is never the only way forward, and two elites never follow each other.
  if(type==='elite'&&parents.some(parent=>parent.exits.length<2||parent.type==='elite'))return false;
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
    if(traits.room>=10)traits.affix=pick(eliteAffixes);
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
  const plan=sectorPlans[chart.sector],nodes=chart.nodes,byId=id=>nodes[id],problems=[];
  const lastRandom=plan.randomLayers+1,start=byId(chart.start);
  if(start.type!=='battle'||start.exits.length!==2)problems.push('L1 应为双门战斗');
  for(let depth=2;depth<=lastRandom;depth++){
    const width=nodes.filter(node=>node.layer===depth).length;
    if(width<2||width>plan.width)problems.push('L'+depth+' 宽度 '+width);
  }
  for(const node of nodes){
    const parents=node.parents.map(byId);
    if(node.exits.length>2)problems.push('节点 '+node.id+' 超过两扇门');
    if(node.layer<lastRandom&&node.exits.some(id=>Math.abs(byId(id).col-node.col)>1))problems.push('节点 '+node.id+' 跨列连线');
    if(node.layer===lastRandom&&(node.exits.length!==1||node.exits[0]!==chart.prep))problems.push('节点 '+node.id+' 应只通往整备');
    if((node.type==='elite'||node.type==='challenge')&&node.layer<plan.eliteFrom)problems.push('节点 '+node.id+' 过早');
    if(node.type==='elite'&&parents.some(parent=>parent.exits.length<2))problems.push('单门通向精英 '+node.id);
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
    if(!stops.some(node=>supplyKinds.has(node.type)))problems.push('路线缺少补给 '+route.join('-'));
    if(stops.filter(node=>node.exits.length===2).length<plan.minChoices)problems.push('路线选择过少 '+route.join('-'));
  }
  return problems;
}
// The sector 1 example from the design document; also the fallback if generation fails.
function exampleChart(sector=0){
  const plan=sectorPlans[sector];
  const rows=[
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
  switch(node.type){
    case 'event':return '信号异常';
    case 'shop':return '流动商人';
    case 'repair':return '维修站';
    case 'prep':return '整备舱';
    default:return names[node.room];
  }
}
function doorDetails(node){
  switch(node.type){
    case 'battle':return bands[node.band].name+'倾向';
    case 'elite':return (node.affix?node.affix+' · ':'')+'稀有模块 + 频晶';
    case 'boss':return sectorPlans[0].bossName;
    case 'event':return '结果未知';
    case 'shop':return '用频晶购买';
    case 'repair':return '回复或强化';
    case 'challenge':return (node.rule==='限时'?'限时 '+challengeTime+' 秒':'无伤通过')+' · 稀有奖励';
    case 'prep':return '首领前最后一站';
  }
  return '';
}
function doorHint(node){
  switch(node.type){
    case 'battle':return '普通舱室，奖励偏向'+bands[node.band].name+'。';
    case 'elite':return '精英'+(node.affix?'（'+node.affix+'）':'')+'带护卫，击破后得稀有模块和频晶。';
    case 'boss':return '星区首领：'+sectorPlans[0].bossName+'。';
    case 'event':return '信号来源不明，可能是机会，也可能是伏击。';
    case 'shop':return '可以用频晶购买模块或回复体力。';
    case 'repair':return '回复 3 体力，或强化一个基础属性。';
    case 'challenge':return node.rule==='限时'?challengeTime+' 秒内清场才有奖励。':'不受伤清场才有奖励。';
    case 'prep':return '首领战前的整备：回复、重调或强化。';
  }
  return '';
}

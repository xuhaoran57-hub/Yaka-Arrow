// Rule 24. Old IDs, boss slots and the 12 legacy formations per area stay fixed.
const [guideBee,blastBee,medicDrone,railGun,absorber,phaseUnit,shieldUnit,echoGun,pulseNode,
  sentinel,executor,energyPrism]=[28,29,30,31,32,33,34,35,36,37,38,39];
const regionalUnits=[
  ['引航蜂',4,'引航蜂会带蜂群列队。等两排接通再连跳。','#7affdf'],
  ['爆裂蜂',3,'击破后 1 秒引爆。退出红圈，让爆炸波及其他敌人。','#ff745c'],
  ['维修无人机',6,'绿线亮起后 1.5 秒维修。击破或截频打断，最多尝试两次。','#75f4a2'],
  ['磁轨炮',7,'轨道锁定后横移出红线，或用截频打断蓄力。','#ff7a7c'],
  ['过载吸收器',10,'圈内连续命中 6 次触发过载。提前收箭泄能，截频打断可反伤周围敌人。','#ff974c'],
  ['相位机',6,'紫色虚影标出转移落点。预留回程或提前击破。','#cf9aff'],
  ['护盾发生器',7,'蓝线向友军供盾。击破发生器解除护盾，也可直接破盾。','#71c7ff'],
  ['回声炮台',7,'炮台瞄准发箭时的位置。发箭后离开粉紫虚线。','#ff90ea'],
  ['共振节点',7,'脉冲沿金线传递。横移出线或击破任一端。','#ffda6b'],
  ['核心守卫',22,'交替冲刺和扇射。横移避开冲刺，抓住停顿输出。','#ffb465'],
  ['执行者',13,'标记位置后延时轰击。离开红圈或打断蓄力。','#ff697f'],
  ['能量棱镜',10,'棱镜会折射守卫的中央弹。青色折线预告弹道，击破棱镜可取消折射。','#73e4ff']
];
const regionalUnit=type=>regionalUnits[type-guideBee]??relayUnits[type-feeder];
const sentinelWave=[{opening:[[sentinel,8,3.4],[executor,3.5,2.6],[energyPrism,11.4,5.2]]}];
const regionalAffixTips={
  蜂拥:'精英入场后短时加速侦察蜂。先清追蜂或击破精英。',
  分裂:'击破后分裂成两只侦察蜂，留好连跳路线。',
  修复:'首次半血后蓄力自修，截频可打断。',
  供能:'周期性给一名护卫供盾。先击破蓝线源头。',
  相位:'每受击三次准备转移，紫影标出落点。',
  回声:'记录并重放回程。看到粉紫虚线立即换位。'
};
const regionalStart=12;
// Support slots stay basic. The specialist arrives in the opening where it can be read.
function regionalGroup(name,tip,shape,opening,second,secondShape=secondFormation[shape]){
  function batch(index,ids,right){
    const types=ids.concat([0,1,0,0]);
    const slots=formationShapes[index].map(([x,y],i)=>{
      const slot=types[i];
      return Array.isArray(slot)?slot:[slot,right?16-x:x,y];
    });
    return {opening:slots.slice(0,4),support:slots.slice(4)};
  }
  return {name,tip,waves:[batch(shape,opening,false),batch(secondShape,second,true)]};
}
const regionalFormations=[
  [
    regionalGroup('蜂群迁徙','两翼蜂群列队后，借中间的蜂连向远端。',1,[0,guideBee,0,0],[0,0,guideBee,2]),
    regionalGroup('爆破走廊','引爆红蜂后离开红圈，借爆炸清理守军。',2,[1,blastBee,blastBee,2],[0,blastBee,1,2]),
    regionalGroup('环形护卫','蜂群围绕炮台移动，借近侧飞蜂切入。',6,[0,guideBee,2,0],[0,2,guideBee,0])
  ],[
    regionalGroup('维修车间','绿线亮起后截频，阻止维修。',2,[1,4,medicDrone,2],[0,medicDrone,4,2]),
    regionalGroup('能源供应线','先拆蓝线源头，解除装配台护盾。',1,[1,7,shieldUnit,0],[0,shieldUnit,1,2]),
    regionalGroup('磁轨封锁','红线锁定后横移，同时留意突袭机。',5,[0,1,3,railGun],[0,3,railGun,1]),
    regionalGroup('反射防线','等箭越过反射盾卫，再回扫盾面。',2,[reflectorType,0,1,2],[1,0,4,2]),
    regionalGroup('系链护航','同一发去程依次击中两名双子破链。',0,[tetherType,tetherType,1,2],[0,4,1,2]),
    regionalGroup('干扰货线','干扰圈内少跳两格。先拆干扰器再跳向远端。',3,[0,1,jammerType,2],[1,0,4,2])
  ],[
    regionalGroup('回声矩阵','收箭后离开粉紫色回程轨迹。',3,[1,0,mirrorMachineType,2],[4,3,1,2]),
    regionalGroup('过载反应堆','连击点亮六格就会过载。提前收箭泄能，或截频反击。',5,[1,4,4,absorber],[0,1,4,2],6),
    regionalGroup('相位追猎','紫影预告转移落点。侧移避开突袭机。',5,
      [[0,8,6.4],[3,7,4.5],[phaseUnit,12.6,2.2],[2,4,2.5]],[1,3,phaseUnit,0]),
    regionalGroup('共振网络','金线亮起后离开连线，拆掉任一端可阻止脉冲。',1,[1,0,pulseNode,2],[4,1,pulseNode,2]),
    regionalGroup('捕获阵列','先拆金线阻止双发，抓箭者合钳时松手拽回。',0,[catcherType,1,0,2],[4,0,2,3]),
    regionalGroup('回声炮阵','炮台瞄准发箭位置，发箭后立刻横移。',8,
      [[1,7,6.2],[0,10,6],[echoGun,2.4,3],[3,12.8,3.3]],[0,4,echoGun,2])
  ]
];
function regionalGroupAt(area,id){return regionalFormations[area]?.[id-regionalStart];}
function formationAt(room,id){
  const area=room-templateRoomStart;
  return sectorFormations[area]?.[id]??regionalGroupAt(area,id);
}
function regionalChart(map,key,silence){
  const area=map.sector;
  const random=chartRandom(key^0x2911d00d,area,0);
  for(const node of map.nodes){
    if(node.type!=='elite' || node.overload)continue;
    const roll=chartRandom(key^0x72ec5b19,area,node.id);
    if(roll()<.4)node.affix=regionalAffixes[area][Math.floor(roll()*2)];
  }
  // Reuse existing doors. Avoid threats, the starter lesson and single-use supplies.
  // Preserve the flank, crossfire, delayed guns and staged reinforcements.
  const scripted=[[8,9],[0,9],[0,10]][area];
  const doors=map.nodes.filter(d=>d.type==='battle' && !d.scrambled && !d.resupply &&
    d.layer>=3 && !(scripted.includes(d.formation) && (area!==0 || d.layer<=5)) && !threatFor(d,key,area,1));
  const candidates=shuffledBy(random,doors).sort((a,b)=>Number(a.formation===undefined)-Number(b.formation===undefined));
  const pool=shuffledBy(random,regionalFormations[area].map((_,i)=>i)).filter(i=>!(
    silence>=16 && regionalFormations[area][i].waves.some(w=>w.opening.some(([type])=>type===tetherType))));
  const replace=(d,index)=>{
    d.room=templateRoomStart+area;d.formation=regionalStart+index;
    // Echo paths, rail lines and paired targets need an unobstructed path.
    d.terrain=area===2?2:0;
  };
  if(candidates.length)replace(candidates[0],pool.pop());
  const next=candidates.slice(1).find(d=>d.layer!==candidates[0].layer && d.formation!==undefined);
  if(next)replace(next,pool.pop());
  if(area===1){
    const escort=map.nodes.find(d=>d.type==='elite' && d.formation!==undefined && !d.scrambled);
    if(escort && random()<.5)replace(escort,3);
  }
}
// Resolve all incoming paths after the last shortcut. Room choices have their own
// seed stream, so combat, rewards and the routes themselves keep their original RNG.
function chamberFight(node){
  if(node.type==='event')return node.event.kind==='ambush' || node.event.story===1?node.event:null;
  return ['battle','challenge','elite'].includes(node.type)?node:null;
}
function chamberKey(fight){
  return fight.formation===undefined?fight.room:formationAt(fight.room,fight.formation).name;
}
function separateChambers(map,key){
  const {nodes,sector:area}=map,prior=[],assigned=new Map();
  const relay=area===relaySector;
  for(const node of [...nodes].sort((a,b)=>a.layer-b.layer || a.id-b.id)){
    const previous=new Map();
    for(const id of node.parents)for(const [name,distance] of prior[id]){
      previous.set(name,Math.min(distance,previous.get(name)??2));
    }
    const fight=chamberFight(node);
    if(!fight){prior[node.id]=previous;continue;}
    const siblings=node.parents.flatMap(id=>nodes[id].exits).map(id=>assigned.get(id));
    const blocked=name=>siblings.includes(name) || previous.get(name)===1;
    const random=chartRandom(key^0x216fb901,area,node.id);
    const original=chamberKey(fight);
    if(node.layer>1 && !(area===1 && node.layer===2) &&
       (relay || blocked(original) || (previous.has(original) && random()<.8))){
      const pool=relay
        ?[37,38,39,40,41,dualRailRoom,splitPowerRoom,transportRoom].map(room=>({room}))
        :sectorFormations[area].map((_,formation)=>({room:templateRoomStart+area,formation,terrain:0}));
      const choices=shuffledBy(random,pool).filter(f=>!blocked(chamberKey(f)));
      const fresh=choices.filter(f=>!previous.has(chamberKey(f)));
      Object.assign(fight,(fresh.length?fresh:choices)[0]);
    }
    const name=chamberKey(fight);
    assigned.set(node.id,name);
    const history=new Map([...previous].filter(([,d])=>d===1).map(([k])=>[k,2]));
    history.set(name,1);prior[node.id]=history;
  }
  return map;
}
function optionalFinale(map){
  map.steps=3;map.guardian=2;
  map.nodes[0].exits.push(2);
  map.nodes[1].parents.push(2);map.nodes[1].layer=3;
  map.nodes.push({id:2,layer:2,col:1,type:'elite',room:sentinelRoom,title:'终局守卫',parents:[0],exits:[1]});
}
function regionalAdvice(node,area){
  if(area===relaySector && node?.room>=dualRailRoom)return relayRoomTips[node.room-dualRailRoom];
  if(area===relaySector && node?.room>=relayRoom && node.room<relayBossRoom)
    return relayUnits[node.room-relayRoom][2];
  if(node?.room===sentinelRoom)return '可跳过。战败结束航次。横移躲冲刺，离开执行者红圈，留意棱镜折线。';
  return regionalGroupAt(area,node?.formation)?.tip;
}

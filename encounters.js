// Coordinates are authored before mirroring. Relay slots stay attached to their
// formation members even when the pilot is standing on a spawn point.
const coreRelays=[[9,7.25,2.9,'left'],[9,8.75,2.9,'right']];
const finalCoreHealth=100,pillarRadius=.48;
const isFinalCore=enemy=>enemy?.type===8 && enemy.boss===true;
const coreStationX=mirrored=>mirrored?4:12;
const pillarPosition=(id,mirrored)=>({x:coreStationX(mirrored)+(id===1?-1.8:1.8),y:5.65});
const carrierRoom=16,carrierType=10,carrierHealth=64,carrierDeckEdge=4.85;
const hatcheryRoom=21,beaconRoom=22,lockdownRoom=23,hiveType=12,beaconType=13,beaconRadius=3;
const catcherType=14,gripDuration=1.5,gripDamage=4;
const hiveOffsets=[[-.72,.24],[.72,.24],[0,-.7]];
const freightRoom=17,jammerType=15,jammerRadius=3,jammerPenalty=2;
const escortRoom=14,tetherType=16;
const reflectorRoom=15,reflectorType=17;
const sentinelRoom=35;
const mirrorMachineType=18;
function isEscortBerth(sector,room,node){
  return sector===1 && room===escortRoom && node?.type==='battle' && node.layer===2 && node.room===escortRoom;
}
function escortFormation(guard){
  return [[7,8,5],[guard,7.35,3.1],[guard,8.65,3.1],[1,10.5,4]];
}
const carrierBees=[[0,8.85,6.6,'outer'],[0,8,4.1,'inner']];
const waves=[
  [ // 登舰舱
    {opening:[[0,7,6],[0,5,5],[0,3,5],[2,13,3]],
     support:[[0,10,4.5],[1,14.4,6.5],[0,1.7,2.5]]}
  ],
  [ // 气闸廊
    {opening:[[1,7,5],[1,9,4],[2,12,3]],
     support:[[0,5,4.8],[1,1.7,6.8],[0,13.6,6.7],[0,9.8,2]]},
    {opening:[[0,2,5],[0,3,6]],
     support:[[0,6,5],[1,14.4,5.8],[0,9.2,5.2],[3,11.5,2.2],[0,1.8,2.5],[0,13.4,7.6]]}
  ],
  [ // 天线井：两波都用一只蜂连接中间的敌人，另一只蜂从相反的侧翼切入。
    {opening:[[2,8,4],[1,5,3],[1,13,6],[0,10.5,5],[0,1.5,2.1]],
     support:[[0,7.1,5.8],[1,14.4,6.8]]},
    {opening:[[2,5,4],[1,9,3],[1,13,6],[0,11,4.5],[0,14.5,1.5]],
     support:[[0,7,4.4],[3,1.6,5.2],[0,12.4,7.2]]}
  ],
  [ // 警戒中枢
    {opening:[[6,8,5],[0,7.35,3.1],[0,8.65,3.1]]}
  ],
  [ // 双轨货道
    {opening:[[4,4,3],[0,3,5],[0,13,3]],
     support:[[0,6.7,4.8],[1,14.4,6.6],[0,10,4.7],[3,2,2.1]]},
    {opening:[[3,3,2],[2,12,3],[1,12,6]],
     support:[[0,9.3,4.9],[1,1.7,6.6],[0,6.4,4.8],[0,13.8,7.3],[1,4.4,2.6]]}
  ],
  [ // 引力机房
    {opening:[[5,8,3],[1,3,3],[1,13,4]],
     support:[[0,5.6,3.8],[0,14.5,6.8],[1,10.6,4.6],[0,1.8,5.8]]},
    {opening:[[2,4,2],[0,6,3],[5,11,3],[0,13,5]],
     support:[[0,8.6,3.7],[1,1.6,6.8],[0,12.4,7.5],[1,4,5.4]]}
  ],
  [ // 失压栈桥
    {opening:[[0,3,6],[0,5,5],[0,7,4],[2,13,4],[4,13,2]],
     support:[[0,10.1,4.3],[1,1.6,2.4]]},
    {opening:[[2,3,3],[4,4,4],[0,10,3],[0,12,5],[0,14,6]],
     support:[[0,7,3.8],[1,14.4,2.2],[0,2,6.6]]}
  ],
  [ // 蜂群船坞
    {opening:[[7,8,5],[0,7.35,3.1],[0,8.65,3.1]]}
  ],
  [ // 能源汇流舱
    {opening:[[1,3,5],[3,13,4],[0,4,2]],
     support:[[0,6.6,4.4],[1,14.5,6.8],[0,9.8,4.7],[0,2,7.1]]},
    {opening:[[2,3,2],[2,12,2],[4,9,4]],mirroredOpening:[[5,3,3],[2,13,2],[3,8,3]],
     support:[[0,6.2,3.3],[1,14.3,6.7],[0,10.7,4.2],[0,1.7,5.8],[1,5.2,6.6]]},
    {opening:[[5,12,3],[3,13,6],[1,9,4],[2,3,2]],
     support:[[0,6.2,3.1],[1,1.7,6.7],[0,10.8,5.9],[0,14.2,2.1]]}
  ],
  [ // 静默核心
    {opening:[[8,8,5],...coreRelays]}
  ],
  // Elite variants: the member tagged 'elite' takes the affix shown on the door plaque.
  [ // 装甲哨站：精英盾甲机、两只侦察蜂与一名巡逻铁卫
    {opening:[[4,8,3.6,'elite'],[0,6.4,4.8],[0,9.6,4.8],[1,3,3]]}
  ],
  [ // 突袭机库：精英突袭机、两只侦察蜂与一座炮台
    {opening:[[3,8,3,'elite'],[0,5,5],[0,11,5],[2,13,2.5]]}
  ],
  [ // 巡逻枢纽：精英铁卫压阵，三只侦察蜂护卫
    {opening:[[1,8,3.4,'elite'],[0,6,5.2],[0,10,5.2],[0,8,6.4]]}
  ],
  [ // 蜂群卸载桥：两批蜂围住铁卫，沿卸货线换侧进场。
    {opening:[[2,8,6.4],[0,8,5.3],[0,8,4.45],[1,8,3.55],[0,6.8,5],[2,9.2,5]]},
    {opening:[[0,6,6.3],[0,5.9,5],[0,6.2,3.9],[1,6.4,2.65],[1,5,2.55],[2,7.7,2.55]]}
  ],
  [ // 护航装配线：护卫在装配台侧后方。
    {opening:escortFormation(0),berthOpening:escortFormation(tetherType)}
  ],
  [ // 重装泊位：反射盾卫与带门牌词缀的盾甲机分守装配台两侧。
    {opening:[[7,8,5],[0,7.35,3.1],[0,8.65,3.1],[reflectorType,10.5,4],[4,5.3,4.6,'elite']]}
  ],
  [ // 母舰锚地：两架装配蜂连接甲板边沿和停靠在外的母舰。
    {opening:[[carrierType,8,2.05],...carrierBees]}
  ],
  [ // 折线货栈：中间铁卫可短跳到干扰器，拆掉后接通后排；第二波换侧。
    {opening:[[0,8,6.55],[1,5.05,5.05],[0,3.05,2.95],[jammerType,4.25,3.55],[2,2.85,1.95]]},
    {opening:[[0,7.7,6.5],[1,10.55,5],[0,12.6,2.95],[0,13.45,2.65],[2,13.05,1.95],[2,11.7,2.1]]}
  ],
  [ // 双炉装配间：两个装配位交替预热，各自维持独立的打断和增援次数。
    {opening:[[7,5,3.65,'lead'],[7,11,3.65,'lag'],[0,6.55,5.55],[0,9.45,5.55]]}
  ],
  [ // 镜轨回廊：近侧的抓箭者先教硬拽，侧移到墙端可接通另一侧的炮位。
    {opening:[[catcherType,5.8,6.2],[0,5.5,3.7],[2,10.35,3.3]]},
    {opening:[[4,10.1,5.05],[mirrorMachineType,10.35,2.45],[0,6.55,7.55],[2,5.7,4.65]]}
  ],
  [ // 镜面议厅：背后的驻箭棱镜承接续跳，给主箭留下回切核心的路径。
    {opening:[[regentType,8,5.05],[9,8.55,2.72,'prism'],[2,11.15,4.1,'flank']]}
  ],
  [ // 裂巢孵化舱：前巢碎开后，新生蜂接通后排炮位。
    {opening:[[hiveType,7.5,6.15],[2,5.15,3.35],[2,10.55,3.4],[0,9.25,5.45]]},
    {opening:[[hiveType,5.1,4.55],[hiveType,10.85,4.25],[2,7.9,2.65],[0,8,6.3]]}
  ],
  [ // 断链阵列：圈内命中后无法续跳，仍可直接发箭、召回或拆掉信标。
    {opening:[[beaconType,6.2,4.7],[2,8.2,5.95],[2,11.9,4.4],[0,9.35,7]]},
    {opening:[[beaconType,10.1,4.15],[2,9.45,5.65],[2,5.1,4],[1,6.2,6.4]]}
  ],
  [ // 封锁枢纽：带门牌词缀的炮台受断链场保护，蜂巢可从另一翼切入。
    {opening:[[2,8.3,4.2,'elite'],[beaconType,10.25,3.65],[hiveType,5.1,5.25],[0,7.3,6.5]]}
  ]
];

const rotationWaves=[{opening:[]}];
function roomWaves(room,formation){
  if(rotationRoom(room))return rotationWaves;
  if(room===sentinelRoom)return sentinelWave;
  if(room>=relayRoom)return relayGroups[room-relayRoom];
  return room<templateRoomStart?waves[room]:formationAt(room,formation).waves;
}
function battleWaveCount(room,formation,node,rules=bossRulesVersion){
  if(rules>=25 && node)return sortieWaves(room,formation,node,rules);
  return node?.resupply?1:roomWaves(room,formation).length;
}
function roomMirrored(seed,room){
  return room>0 && room!==2 && ((Math.imul(seed^(room*2654435761),1597334677)>>>0)%65536)<32768;
}
// One opening scout enters from the marked side hatch after the first defeat.
const outerFlankBee=[0,12.6,5.6];
const outerFlankWave={reserve:[outerFlankBee]};
// The beacon covers the approach through the scout. The left side stays outside its field.
const oldBeaconColumn={opening:[[0,8,6.6],[1,7.1,4.6],[beaconType,8.2,5.1],[2,12.4,3.5,'flankGun']]};
// The guard and gun are outside the field. The jump to the rear scout leaves both on the return path.
const beaconColumnWave={opening:[[0,12.15,2.55],[1,12.6,6.8],[beaconType,12.15,1.5],[2,12.65,5.5,'flankGun']]};
const dockCrossGuns={opening:[[4,4.7,5.9],[1,7,4.6],[2,4.1,3.8],[2,12.4,4.6,'flankGun']]};
// Only the first normal combat exit demonstrates the starting band. Other routes
// and waves retain their generated formations. The loadout is saved with the fight.
const bandOpenings={
  0:{name:'蜂群接力',hint:'按住不放，借三只蜂把强化跳送到后排。',opening:[
    [0,7,6.35],[0,5,5],[0,4.5,2.7],[1,7.2,2.1],[0,10,2.6],[0,12,4.3],[0,12,6.6,'scout']]},
  3:{name:'密集编队',hint:'让箭飞过铁卫，再松手引爆标记。蜂群被击破时也会波及邻敌。',opening:[
    [1,7.1,6.15],[0,7.25,4.45],[0,8.8,4.2],[2,8,2.45]]},
  6:{name:'炮台点射',hint:'金圈亮起就发箭，首击打断蓄力，震散炮台附近的敌弹。',opening:[
    [2,8,5.8,'signal'],[0,4.3,2.8],[0,12,2.8],[2,8,1.6,'flankGun']]}
};
function bandOpening(node){
  if(bossRulesVersion<11 || sector!==0 || silenceLevel || node?.layer!==2 || node.type!=='battle' ||
    node.id!==chart.nodes[chart.start].exits.find(id=>chart.nodes[id].type==='battle'))return null;
  return bandOpenings[owned.find(id=>Object.hasOwn(bandOpenings,id))]??null;
}
function openingWaveFor(room,spec,silence){
  if(spec.type==='battle' && spec.layer===2 && !silence){
    const lesson=bandOpening(currentNode());
    if(lesson)return lesson;
  }
  if(bossRulesVersion>=3 && spec.type==='battle' && !spec.threat){
    if(room===templateRoomStart+2 && spec.formation===0)return bossRulesVersion>=4?beaconColumnWave:oldBeaconColumn;
    if(room===templateRoomStart+1 && spec.formation===9)return dockCrossGuns;
  }
  return outerOpeningWave(room,spec,silence);
}
function outerFlankExit(mirrored){return {x:mirrored?1.6:14.4,y:8.2};}
// Crossfire keeps its guard and two guns. The original two scouts cross midfield abreast.
const crossfireWave={
  opening:[[1,7.2,4.9],[2,9.8,2.4],[2,12.1,2.9]],
  reserve:[[0,11.8,5.35],[0,12.35,6.05]]
};
function crossfireExit(lane,mirrored){
  const [,start,y]=crossfireWave.reserve[lane],x=start-5.8;
  return {x:mirrored?16-x:x,y};
}
function outerOpeningWave(room,spec,silence,build=trialDraft?.build){
  if(room!==templateRoomStart || spec?.type!=='battle' || spec.layer<3 || spec.layer>5 || spec.threat || silence || dailyMode)return null;
  if(spec.formation===8)return outerFlankWave;
  if(spec.formation===9 && (trialMode!=='random' || trialBuildAtLeast(build,'2026-12-09.2')))return crossfireWave;
  return null;
}
// Non-template inner rooms have no support slots. Their last wave calls a
// flanking group from the side opposite the opening, before mirroring.
const coreWings={
  [hatcheryRoom]:[[4,3.1,5.6],[2,13,3.6],[3,11.8,5.7]],
  [beaconRoom]:[[4,12.7,5.4],[2,3.2,3.3],[3,4.2,5.6]],
  [lockdownRoom]:[[4,4,5.3],[2,12.5,3.1],[3,3,2.7],[1,11,5.6]]
};
function coreReserve(rules,area,room,spec,round,reserve){
  if(!(rules>=19) || area!==2 || spec.layer<=1 || spec.threat ||
    (spec.type!=='battle' && spec.type!=='elite'))return reserve;
  if(coreWings[room] && round===waves[room].length)return coreWings[room];
  if(room!==templateRoomStart+2 || !reserve)return reserve;
  // Keep the original count and positions in a full formation.
  const side=reserve.findLastIndex(([type])=>type===0);
  return reserve.map((member,i)=>i===side?[round===1?4:2,...member.slice(1)]:member);
}
function planWave(room,index,cleared,mirrored=false,escortBerth=false,formation,openingWave=null,group=roomWaves(room,formation)[index]){
  const base=(index===0 && openingWave!==crossfireWave && openingWave?.opening) ||
    (escortBerth && group.berthOpening) || (mirrored && group.mirroredOpening) || group.opening;
  if(!group.support || cleared<2)return {opening:base,reserve:[]};

  const roster=base.concat(group.support);
  if(cleared<6){
    const count=index===0 || base.length===5 ? 5 : 6;
    if(openingWave?.reserve && index===0){
      if(openingWave===crossfireWave)return crossfireWave;
      return {opening:roster.slice(0,count-1),reserve:outerFlankWave.reserve};
    }
    return {opening:roster.slice(0,count),reserve:[]};
  }
  const firstBatch=Math.max(4,base.length);
  const total=(index===0?6:7)+(cleared>=8?1:0);
  return {opening:roster.slice(0,firstBatch),reserve:roster.slice(firstBatch,total)};
}

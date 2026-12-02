// Coordinates are authored before mirroring. Relay slots stay attached to their
// formation members even when the pilot is standing on a spawn point.
const coreRelays=[[9,7.25,2.9,'left'],[9,8.75,2.9,'right']];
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
  ]
];

function planWave(room,index,cleared,mirrored=false){
  const group=waves[room][index];
  const base=mirrored && group.mirroredOpening ? group.mirroredOpening : group.opening;
  if(!group.support || cleared<2)return {opening:base,reserve:[]};

  const roster=base.concat(group.support);
  if(cleared<6){
    const count=index===0 || base.length===5 ? 5 : 6;
    return {opening:roster.slice(0,count),reserve:[]};
  }
  const firstBatch=Math.max(4,base.length);
  const total=(index===0?6:7)+(cleared>=8?1:0);
  return {opening:roster.slice(0,firstBatch),reserve:roster.slice(firstBatch,total)};
}

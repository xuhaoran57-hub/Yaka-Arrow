// Run from regression.html?opening with the isolated profile and the live simulation.
function runOpeningChecks(){
  let checks=0,added=0,eligible=0;
  function check(ok,label){if(!ok)throw Error(label);checks++;}
  function advance(steps){for(let i=0;i<steps;i++)tick(simulationStep);}
  function waitFor(condition,label){
    for(let i=0;i<1200 && phase==='play' && !condition();i++)tick(simulationStep);
    check(condition(),label);
  }
  function checkpoint(){
    draw();check(writeVoyage(),'写入战斗');
    const slot=readVoyage();
    check(slot.state==='ready' && restoreVoyage(slot),'从战斗中继续');
    return JSON.parse(slot.raw);
  }
  function outer(key,rules,level=0){
    return generateChart(key,0,2,2,1,level,drawBossRoster(key),rules);
  }
  for(let i=0;i<256;i++){
    const key=Math.imul(i,2654435761)>>>0,before=outer(key,10),after=outer(key,11);
    check(chartProblems(after).length===0,'外环航图 '+key);
    check(chartRoutes(before).every(path=>validChartTrail(after,path)),'原路线全部可走 '+key);
    check(before.nodes.every((old,id)=>{
      const updated=after.nodes[id];
      return JSON.stringify({...updated,parents:old.parents,exits:old.exits})===JSON.stringify(old);
    }),'原站点身份不变 '+key);
    const initial=after.nodes[after.start].exits.map(id=>after.nodes[id]);
    if(initial.some(node=>node.type==='battle'))eligible++;
    if(initial.length===3){
      added++;
      check(initial[1].resupply && initial[1].type==='battle' && initial[0].type!=='battle' &&
        initial[2].type!=='battle','保留两侧原门，只补一扇战斗门');
    }
  }
  check(added>0 && eligible>=230,'多数种子可立即试用起始模块');
  check(JSON.stringify(outer(0,10,1))===JSON.stringify(outer(0,11,1)),'静默航图沿用原布局');
  const door=outer(0,11).nodes.find(node=>node.resupply).id;
  for(const root of [0,3,6]){
    boardTimingTrial(0,door,[root],11);
    check(phase==='play' && bandOpening(currentNode())===bandOpenings[root],'首波匹配起始频段 '+root);
    if(root===6){
      const gun=es.find(e=>e.charge);
      shots=[.2,.8,1.2,1.9].map(dx=>({x:gun.x+dx,y:gun.y,angle:0,speed:0}));
    }
    input(' ',true);
    waitFor(()=>root===0?m.boosts>0:fx.some(f=>f.kind==='pulse'),'首轮触发 '+root);
    if(root===0)check(a.hops===4 && wakeAccent(a)>0,'第四击强化及拖尾');
    if(root===3)check(es.filter(e=>e.hp<e.maxHp).length>=3,'标频波及相邻单位');
    if(root===6)check(m.breaks===1 && shots.length===2,'截频打断且只清最近两枚');
    const snapshot=checkpoint();
    check(m.casts===1,'读档不多算一次发箭');
    if(root!==0){
      snapshot.battle.fx.find(f=>f.kind==='pulse').radius=99;
      check(!validVoyage(snapshot),'拒绝非法光圈半径');
    }
  }
  boardTimingTrial(0,door,[0],11);
  setHealth(4);input(' ',true);
  waitFor(()=>phase==='end','一次发射清空蜂群补给舱');
  check(pendingReward.note.includes('一箭清舱') && health===5 && m.casts===1,'清舱演出及补给');
  checkpoint();check(health===5,'结算续档不重复补给');
  // Measure from the exact simulation step on which the arrow returned.
  for(const [rules,steps,expected] of [[10,48,'普通'],[11,36,'共鸣'],[11,37,'余音'],[11,48,'余音'],[11,60,'余音'],[11,61,'普通']]){
    boardTimingTrial(3,null,[0,25],rules);
    advance(240);input(' ',true);advance(8);input(' ',false);
    waitFor(arrowsHome,'首发回手');advance(steps);
    if(steps===48){
      const copy=checkpoint();
      copy.battle.arrow.echoRemaining=.26;
      check(!validVoyage(copy),'旧规则或超长余音窗口无效');
    }
    input(' ',true);
    const actual=a.resonant?'共鸣':a.echo?'余音':'普通';
    check(actual===expected && (!a.echo || a.energy===1),'接箭分档 '+rules+' / '+steps+' 得到 '+actual);
    check((m.catches??0)===Number(expected==='共鸣'),'仅共鸣计完美接箭');
    if(a.echo){checkpoint();check(a.echo && !a.resonant,'余音在途续档');}
  }
  const quick=preferences.quickDoors;
  function travel(fast){
    preferences.quickDoors=fast;newRun(0);
    for(let i=0;i<30;i++)tickHall(1/60);
    check(phase==='hub' && !hall.target,'单门不会自动出航');
    hallDoors[0].button.click();
    let steps=0;while(phase==='hub' && steps<240){tickHall(1/60);steps++;}
    check(phase==='play' && nodeId===chart.start,'进入首舱');
    return steps;
  }
  try{check(travel(true)<travel(false),'单门快进可关闭');}finally{preferences.quickDoors=quick;}
  return checks+' 项通过 · 256 个种子中 '+eligible+' 个第二层可战斗，新增入口 '+added+' 个。';
}

function runDeckChecks(){
  let checks=0,where='';
  function check(ok,label){if(!ok)throw Error(where+' · '+label);checks++;}
  function reload(){
    const state=JSON.stringify([rng,roomTerrain,deckPlan,t,m.coverReady,shots]);
    check(writeVoyage() && restoreVoyage(readVoyage()),'战斗读档');
    check(JSON.stringify([rng,roomTerrain,deckPlan,t,m.coverReady,shots])===state,'重建甲板和充能状态');
  }
  function visit(key,zone,id){
    where='种子 '+key+' 星区 '+zone+' 舱室 '+id;
    newRun(key,undefined,0,true,24);passDoor(hallDoors[0]);
    completedRoutes=Array.from({length:zone},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=zone;chart=voyageChart(zone);
    const node=chart.nodes[id];
    const path=chartRoutes(chart).find(row=>row.includes(id));
    route=path.slice(0,path.indexOf(id));
    nodeId=route.at(-1);n=currentNode().room??-1;encounter=null;openExits();
    const door=findDoor(id);
    const plan=deckForNode(key,zone,node,7);
    check(node.scrambled?!door.hint.includes(plan.name):door.hint.includes(plan.name),'门牌预告和遮蔽');
    door.button.click();
    for(let i=0;i<600 && phase==='hub';i++)tickHall(1/60);
    check(phase==='play' && nodeId===id && deckPlan?.name===plan.name,'穿门进入对应甲板');
    check(navigationHint.textContent.includes(plan.hint),'机关指引');
    check(!deckForNode(key,zone,node,6),'旧航程不追加机关');
  }
  const sets=new Map();
  for(let zone=0;zone<3;zone++){
    const seen=new Set();
    for(let key=0;key<512 && seen.size<8;key++){
      const map=generateChart(key,zone,2,2,1,0,drawBossRoster(key),24);
      for(const node of map.nodes){
        if(node.formation===undefined)continue;
        const plan=deckForNode(key,zone,node,7);
        if(!plan)continue;
        const label=zone+'-'+plan.shape+'-'+roomMirrored(key,node.room);
        if(!seen.has(label)){seen.add(label);sets.set(label,[key,zone,node.id]);}
      }
    }
    check(seen.size===8,'星区 '+zone+' 四形两向均能遇到');
  }
  function bolt(){
    shots=[{x:p.x,y:p.y-.41,speed:4,angle:Math.PI/2}];
    tick(simulationStep);draw();
  }
  function guard(point){
    const life=p.hp;
    Object.assign(p,point);
    check(insideCover(p) && coverWait()===0,'机关就绪');
    inv=t+1;bolt();check(m.coverReady===undefined,'无敌期不消耗');
    inv=0;bolt();
    check(m.coverReady===t+4 && p.hp===life && m.hurt===0,'格挡首枚敌弹');
    if(sector===2){
      check(shots.length===1 && shots[0].reflected && Math.sin(shots[0].angle)<0,'镜墙反向偏转');
    }else check(shots.length===0,'清除敌弹');
    reload();
    const invalid=structuredClone(captureVoyage());
    invalid.battle.metrics.coverReady+=1;
    check(!validVoyage(invalid),'拒绝异常冷却');
    bolt();check(p.hp===life-1 && m.hurt===1,'冷却中不重复格挡');
    t=5;check(coverWait()===0,'恢复充能');
  }
  for(const args of sets.values()){
    visit(...args);reload();
    const valid=point=>point.x>=.45 && point.x<=15.55 && point.y>=.45 && point.y<=9.55;
    check(valid(p) && es.every(valid) && !insideCover(p),'出生点在场地内、玩家可自由起步');
    for(const {x,y,w,h} of deckPlan.panels){
      const pilot={x:x-.2,y:y+h/2};
      keys.add('d');movePilot((w+.4)/4,4,pilot);keys.delete('d');
      check(!insideCover(pilot) && Math.abs(pilot.x-x-w-.2)<1e-6,'横穿掩体');
      const from={x:x+w/2,y:y-.5,state:'wait'},to={x:from.x,y:y+h+.5};
      const target={type:0,x:from.x,y:pilot.y};
      check(mirrorGuideHits(target,[from,to],.4,from) && recallContact(target,from,to,.4)!==null,'预览与回程穿越');
    }
    const {x,y,w,h}=deckPlan.panels[0],center={x:x+w/2,y:y+h/2};
    if(sector===1){
      check(roomTerrain.some(tile=>tile.kind==='belt'),'船坞有传送带');
      t=3.2;check(coverWait()>1.79 && coverWait()<1.81,'闸门熄灭');t=0;
    }
    if(sector===2){
      shots=[{...center,speed:4,angle:Math.PI/2},{x:1,y:1,speed:4,angle:Math.PI/2}];tick(simulationStep);
      check(Math.abs(shots[0].y-center.y-2.6*simulationStep)<1e-8 &&
        Math.abs(shots[1].y-1-4*simulationStep)<1e-8,'只减慢引力带内的敌弹');
    }
    const life=p.hp;bolt();check(p.hp===life-1 && m.coverReady===undefined,'掩体外不格挡');
    setHealth(life);m.hurt=0;guard(center);
    openExits();check(!deckPlan && hallDoors.length===currentNode().exits.length,'出门清场');
    const door=hallDoors[0];door.button.click();
    for(let i=0;i<600 && phase==='hub';i++)tickHall(1/60);
    check(nodeId===door.key,'可穿门离开');
  }
  const finals=new Set();
  for(let key=0;key<128 && finals.size<3;key++){
    const room=drawBossRoster(key)[3];
    if(finals.has(room))continue;
    finals.add(room);visit(key,3,1);
    check(dist(coverCenter(0),coverCenter(2))>2*coverRadius,'护圈移动');
    guard(coverCenter(t));draw();
  }
  check(finals.size===3,'三位终局首领');
  return checks+' 项通过 · 3 个星区 × 4 种布局 × 2 个方向，另含 3 位终局首领。';
}

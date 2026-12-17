function runRoomTemplateRegressions(){
  function check(value,message){if(!value)throw Error(message);}
  function near(actual,expected,message){check(Math.abs(actual-expected)<1e-6,message+' ('+actual+' / '+expected+')');}
  const samples=[new Map(),new Map(),new Map()],elites=new Map(),events=new Map(),plates=new Map(),flanks=new Map(),crossfires=new Map();
  const staged=new Map();
  const coreRooms=new Map();
  for(let i=0;i<400;i++){
    const sampleSeed=Math.imul(i,0x9e3779b1)>>>0;
    for(let s=0;s<3;s++){
      const map=generateChart(sampleSeed,s,2,2,1),original=generateChart(sampleSeed,s);
      check(!chartProblems(map).length,'航图约束');
      for(const node of map.nodes){
        const old=original.nodes[node.id],sample={seed:sampleSeed,sector:s,id:node.id};
        check(node.type===old.type && String(node.exits)===String(old.exits) && node.band===old.band,'房型改动改变了门或频段');
        if(node.event?.formation!==undefined)events.set(node.event.kind,sample);
        if(s===2 && node.layer>1 && coreWings[node.room] && ['battle','elite'].includes(node.type) &&
          !threatFor(node,sampleSeed,s,1))coreRooms.set(node.room,sample);
        if(node.formation===undefined)continue;
        samples[s].set(node.formation+','+node.terrain,sample);
        if(node.type==='battle' && !threatFor(node,sampleSeed,s,1) &&
          ((s===1 && node.formation===9) || (s===2 && node.formation===0))){
          const side=s+','+roomMirrored(sampleSeed,node.room);
          if(!staged.has(side))staged.set(side,sample);
        }
        const opening=outerOpeningWave(node.room,{...node,threat:threatFor(node,sampleSeed,s,1)},0,trialBuild);
        if(opening===outerFlankWave)flanks.set(roomMirrored(sampleSeed,node.room),sample);
        if(opening===crossfireWave)crossfires.set(roomMirrored(sampleSeed,node.room)+','+node.terrain,sample);
        if(node.type==='elite')elites.set(node.affix,sample);
        if(s===0 && node.terrain===1 && node.type==='battle' && !threatFor(node,sampleSeed,s,1)){
          const mirrored=roomMirrored(sampleSeed,node.room);
          plates.set(mirrored,sample);
        }
      }
    }
  }
  function board(sample,build,rules=currentBossRules){
    newRun(sample.seed,undefined,0,true,rules);
    if(build && trialMode==='random')trialDraft.build=build;
    completedRoutes=Array.from({length:sample.sector},(_,s)=>chartRoutes(voyageChart(s))[0]);
    sector=sample.sector;chart=voyageChart(sector);
    const node=chart.nodes[sample.id],path=chartRoutes(chart).find(trail=>trail.includes(node.id));
    route=path.slice(0,path.indexOf(node.id));nodeId=route.at(-1);n=currentNode().room??-1;
    openExits();findDoor(node.id).button.click();
    for(let i=0;i<240 && phase==='hub';i++)tickHall(1/60);
    if(node.type==='event')document.querySelector('#panel button').click();
    check(phase==='play' && currentNode()===node,'穿过实装舱门');
    return node;
  }
  function checkpoint(){
    writeVoyage();const slot=readVoyage();
    check(slot.state==='ready',activeRoomTitle()+' 战斗存档 '+slot.state);
    check(restoreVoyage(slot),'恢复实装战斗');return slot;
  }
  check(coreRooms.size===3,'找到三种内核侧翼舱');
  for(const [room,sample] of coreRooms){
    for(const rules of [18,19]){
      board(sample,undefined,rules);
      if(room!==lockdownRoom){
        check(!waveReserve.length,'第一波不加人');
        for(const e of es)e.hp=0;
        tick(simulationStep);
      }
      check(wave===waves[room].length,'进入末波');
      const slot=checkpoint();
      if(rules===18){
        check(!waveReserve.length,'旧档保留原编队');
        continue;
      }
      check(JSON.stringify(waveReserve)===JSON.stringify(coreWings[room]),'增援编队原样续档');
      const bad=JSON.parse(slot.raw);bad.battle.reserve.reverse();
      check(!validVoyage(bad),'拒绝错序的侧翼增援');
      const start=es.length;
      for(const e of es)e.hp=0;
      tick(simulationStep);
      const wing=es.slice(start),rush=wing.find(e=>e.type===3);
      check(phase==='play' && !waveReserve.length && wing.length===coreWings[room].length,'快速清场仍须迎战增援');
      near(rush.spawn-wing[0].spawn,.85,'突袭机错峰入场');
      checkpoint();
      for(const e of es)e.hp=0;
      tick(simulationStep);
      check(phase==='end','增援不重复');
    }
  }
  for(const [s,cases] of samples.entries()){
    check(cases.size===72,'星区 '+s+' 的 72 种组合');
    const signatures=sectorFormations[s].map(f=>JSON.stringify(f.waves));
    check(new Set(signatures).size===12 && new Set(sectorTerrains[s].map(row=>JSON.stringify(row.slice(2)))).size===6,'各模板实际配置不同');
    for(const sample of cases.values()){
      const node=board(sample),title=nodeTitle(node);
      const [terrainName,tacticalTip]=sectorTerrains[s][node.terrain];
      check(n===templateRoomStart+s && title===activeRoomTitle() && encounterHint().includes(tacticalTip) &&
        !encounterHint().startsWith(terrainName+' · ') && doorHint(node).includes(terrainName),'编队名在抬头，地形名在门牌，实战显示战术提示');
      const spawnPlan=planWave(n,0,encounter.density,mirror,false,node.formation,openingWaveFor(n,encounter,silenceLevel));
      const fighters=es.filter(e=>!e.relayPost),posts=es.filter(e=>e.relayPost);
      check(spawnPlan.opening.every(([type,x,y],i)=>fighters[i].type===type && fighters[i].x===(mirror?16-x:x) && fighters[i].y===y),'首波站位与门后编队一致');
      check(posts.length===roomTerrain.filter(e=>e.kind==='relay').length,'中继桩数量');
      const saved=checkpoint(),bad=JSON.parse(saved.raw);
      bad.encounter.terrain=(bad.encounter.terrain+1)%6;check(!validVoyage(bad),'拒绝错配的地形');
      for(let i=0;i<8 && phase==='play';i++){
        for(const e of es)if(!e.relayPost)e.hp=0;
        tick(simulationStep);
        if(wave===2 && !i)check(es.some(e=>!e.relayPost && e.hp>0),'次波实际入场');
      }
      check(wave===2 && phase==='end' && pendingReward,'中继桩不挡增援、次波或结算');
    }
  }
  check(elites.size===5 && events.size===2 && plates.size===2,'五词缀、伏击、救援、双向弹射均可生成');
  check(flanks.size===2,'左右侧舷均可经普通舱门进入');
  check(staged.size===4,'夹道炮组与信标纵深都有左右镜像');
  for(const sample of staged.values()){
    board(sample,undefined,2);
    const oldCount=es.filter(e=>!e.relayPost).length+waveReserve.length;
    const oldGun=es.filter(e=>e.type===2).at(-1).next;
    board(sample);const guns=es.filter(e=>e.type===2);
    check(es.filter(e=>!e.relayPost).length+waveReserve.length===oldCount,'错峰沿用原有编制');
    near(guns.at(-1).next-oldGun,.9,'侧炮晚 0.9 秒开始锁线');
    if(sample.sector===1){
      check((guns[0].x-8)*(guns[1].x-8)<0,'两侧炮位分开');
      while(!guns[0].charge)tick(simulationStep);
      check(!guns[1].charge,'第一门已预警，第二门尚未锁线');
    }else{
      while(t<1)tick(simulationStep);
      const guard=es.find(e=>e.type===0),side=rigX(4);
      check(inSilenceField(guard) && [7,6,5,4].every(y=>!inSilenceField({x:side,y})),'信标护住侦察蜂，另一翼可绕行');
      check(!inSilenceField(guns[0]) && !inSilenceField(es.find(e=>e.type===1)),'铁卫与炮台留在断链圈外供回扫');
      board(sample,undefined,3);checkpoint();
      check(openingWaveFor(n,encounter,0)===oldBeaconColumn && es.find(e=>e.type===beaconType).x===rigX(8.2),'旧航次读档保留原信标阵位');
    }
    checkpoint();
    for(const build of [[0,3,12,13,15],[0,25,30,33,12,13]]){
      board(sample);owned=[...build];flySweepBattle(2);
      check(phase==='end' && p.hp>0,'两档构筑能从新编队清场 '+sample.seed);
    }
  }
  for(const sample of flanks.values()){
    board(sample);
    check(pendingOuterOpening()===outerFlankWave && es.filter(e=>!e.relayPost).length===4,'一只开场蜂延后');
    checkpoint();
    const x=mirror?16-outerFlankBee[1]:outerFlankBee[1],y=outerFlankBee[2];
    t=1;p.x=x;p.y=y;loseEnemyHealth(live().find(e=>!e.relayPost),99);tick(simulationStep);
    const id=es.findIndex(e=>e.flanking),bee=es[id];
    check(!waveReserve.length && bee.x===x && bee.y===y && bee.spawn>t+.79,'首个击破后，已标出的舷门原地预警');
    checkpoint();
    for(let i=0;i<120;i++)tick(simulationStep);
    near(es[id].x,x,'预警期间可以先走开');p.x=8;p.y=9;
    for(let i=0;i<250;i++)tick(simulationStep);
    const crossing=checkpoint(),exit=outerFlankExit(mirror);
    check(es[id].flanking && dist(es[id],exit)<dist({x,y},exit),'侦察蜂沿预告路线横切');
    for(let i=0;i<48;i++)tick(simulationStep);
    const expected={x:es[id].x,y:es[id].y};localStorage.setItem(voyageKey,crossing.raw);restoreVoyage(readVoyage());
    for(let i=0;i<48;i++)tick(simulationStep);
    near(es[id].x,expected.x,'横切续档 X');near(es[id].y,expected.y,'横切续档 Y');
    for(let i=0;i<250;i++)tick(simulationStep);
    check(!es[id].flanking && es.filter(e=>!e.relayPost).length===5,'横切结束转入普通追击，整波不增员');
  }
  for(const sample of events.values()){board(sample);checkpoint();}
  check(crossfires.size===12,'交叉火力覆盖六种地形及左右镜像');
  for(const sample of crossfires.values()){
    board(sample);const guns=es.filter(e=>e.type===2),opening=checkpoint();
    check(pendingOuterOpening()===crossfireWave && guns.length===2 && es.filter(e=>!e.relayPost).length===3,'双炮和铁卫先入场');
    const bad=JSON.parse(opening.raw);bad.battle.reserve.reverse();check(!validVoyage(bad),'拒绝错位的双蜂队列');
    t=1;loseEnemyHealth(es.find(e=>e.type===1),99);tick(simulationStep);
    check(pendingOuterOpening()===crossfireWave,'只击破前卫不会提前放出双蜂');
    loseEnemyHealth(es.find(e=>e.type===2),1);tick(simulationStep);
    const ids=es.map((e,i)=>e.crossfireLane===undefined?-1:i).filter(i=>i>=0);
    check(ids.length===2 && !waveReserve.length && es.filter(e=>!e.relayPost).length===5,'炮台中弹即调入原有的两只蜂');
    for(const [lane,id] of ids.entries()){
      const e=es[id],[,x,y]=crossfireWave.reserve[lane];
      check(e.type===0 && e.hp===2 && e.spawn>t && e.x===(mirror?16-x:x) && e.y===y,'镜像入场点和基础血量');
    }
    const staging=checkpoint(),invalid=JSON.parse(staging.raw);invalid.battle.enemies[ids[0]].crossfireLane=2;
    check(!validVoyage(invalid),'拒绝不存在的横穿路线');
    while(t<es[ids[0]].spawn+1.25)tick(simulationStep);
    const departure=ids.map(id=>({x:es[id].x,y:es[id].y}));
    for(let i=0;i<120;i++)tick(simulationStep);
    const crossing=checkpoint();
    for(const [lane,id] of ids.entries()){
      const e=es[id],to=crossfireExit(lane,mirror);
      check(e.crossfireLane===lane && dist(e,to)<dist(departure[lane],to)-.1,'两蜂沿对应路线向中线飞行');
    }
    for(let i=0;i<48;i++)tick(simulationStep);
    const expected=ids.map(id=>({x:es[id].x,y:es[id].y}));
    localStorage.setItem(voyageKey,crossing.raw);restoreVoyage(readVoyage());
    for(let i=0;i<48;i++)tick(simulationStep);
    ids.forEach((id,lane)=>near(dist(es[id],expected[lane]),0,'两条路线均可从战斗中途重放'));
    for(let i=0;i<1920 && ids.some(id=>es[id].crossfireLane!==undefined);i++)tick(simulationStep);
    check(ids.every(id=>es[id].crossfireLane===undefined),'双蜂能越过地形，恢复普通追击');
    for(const e of es)if(!e.relayPost)e.hp=0;
    tick(simulationStep);
    check(wave===2 && !waveReserve.length && !es.some(e=>e.hp>0 && e.crossfireLane!==undefined),'双蜂只在首波出现一次');
  }
  for(const sample of [crossfires.get('false,0'),crossfires.get('true,0')]){
    board(sample);grant(0);
    const sideKey=mirror?'a':'d',goalX=mirror?2.45:13.55;
    let bees,flight,visibleAt=null;
    for(let step=0;step<1440 && !flight;step++){
      if(step%6===0){
        input(sideKey,Math.abs(goalX-p.x)>.12);
        if(arrowsHome() && live().some(e=>!e.prism))input(' ',true);
        bees=es.filter(e=>e.crossfireLane!==undefined);
        const safe=live().every(e=>![0,1,3,4].includes(e.type) || dist(e,p)>2);
        const both=bees.length===2 && bees.every(e=>e.hp>0 && t>=e.spawn && mirrorGuideHits(e,[a,p],recallRadius(),a));
        if(a.state==='out' && a.hops>0 && a.goal && safe && both)visibleAt??=t;
        else visibleAt=null;
        if(visibleAt!==null && t-visibleAt>=.17){flight=a;input(' ',false);}
      }
      tick(simulationStep);
    }
    check(flight?.deliberate,'横移至炮台一侧即可在安全距离看见双圈，连跳中松手');
    for(let i=0;i<240 && a.state==='back';i++)tick(simulationStep);
    check(!m.hurt && bees.every(e=>e.hp<=0 && flight.hit.has(e)),'同一支回程箭实际击破两只侦察蜂');
    if(trialMode==='random')check(m.recallWindows.hit.multi===1 && !m.recallWindows.taken.near,'纯进攻松手计入双穿');
  }
  if(trialMode==='random'){
    board(crossfires.values().next().value,'2026-12-09.1');checkpoint();
    check(!waveReserve.length && es.filter(e=>!e.relayPost).length===5 && !!m.recallWindows,'上一批航次保留原编队及逐舱采样');
  }
  for(const [affix,sample] of elites){
    board(sample);t=1;
    const source=es.find(e=>e.elite===affix);check(source,'精英和门牌一致');
    source.x=8;source.y=4;
    if(affix==='加固'){
      const hp=source.hp;loseEnemyHealth(source,3);
      check(source.hp===hp && !source.ward,'加固也抵挡首次间接伤害');
      loseEnemyHealth(source,3);near(source.hp,hp-3,'破盾后正常受伤');
    }
    if(affix==='召集'){
      source.next=100;
      for(let i=1;i<=4;i++){
        const count=es.length;t=source.spawn+8*i;
        enemyStep(source,simulationStep);check(es.length===count+2,'每八秒一对援蜂，第 '+i+' 轮');
      }
      const id=es.indexOf(source),nextCall=source.summonAt;
      checkpoint();near(es[id].summonAt,nextCall,'保存下一轮召集时间');
    }
    if(affix==='共鸣'){
      const ally=spawn(2,11,4,0,true),far=spawn(2,11.01,4,0,true),pending=spawn(2,8,4,2,true);
      const originalHp=ally.hp;loseEnemyHealth(source,1000);loseEnemyHealth(source,1000);
      check(ally.resonanceShield===2 && !far.resonanceShield && !pending.resonanceShield && !es.some(e=>e.relayPost && e.resonanceShield),'死亡只广播一次且只覆盖已进场的三格邻敌');
      damage(ally,1,8,4);check(ally.hp===originalHp && ally.resonanceShield===1,'护盾吸收直接伤害');
      const id=es.indexOf(ally);checkpoint();loseEnemyHealth(es[id],3);
      check(es[id].hp===originalHp-2 && !es[id].resonanceShield,'读档后间接伤害溢出进体力');
    }
    if(affix==='静默'){
      es=es.filter(e=>e===source || e.relayPost);source.type=1;
      p.x=8;p.y=5;const target=spawn(2,10,4,0,true);target.next=99;
      check(inSilenceField({x:9.5,y:4}) && !inSilenceField({x:9.51,y:4}),'移动圈半径 1.5 格');
      input(' ',true);check(a.goal===source,'圈内可以首发');
      Object.assign(a,{x:8,y:4,last:source});check(!next(a),'圈内停跳');
      const prior=source.x;p.x=3;p.y=4;t=4;enemyStep(source,.2);
      check(source.x<prior && !inSilenceField({x:9.5,y:4}),'断链圈跟随实体移动');
      input(' ',false);check(a.state==='back','圈内可以主动收箭');
      loseEnemyHealth(source,1000);check(!inSilenceField(source),'死亡后立即解除静默');
    }
  }
  function terrainCase(index){return samples[0].get('0,'+index);}
  function fixture(sample,type='标准'){
    board(sample);es=es.filter(e=>e.relayPost);wave=2;waveReserve=[];t=1;
    voyageArrow=type;voyagePoolVersion=currentPoolVersion;twinArrow=type==='双生'?{...p,state:'hand'}:null;
  }
  function gun(x,y){const e=spawn(2,x,y,0,true);e.hp=e.maxHp=60;e.next=99;return e;}
  function until(test,msg){for(let i=0;i<1000 && !test();i++)tick(simulationStep);check(test(),msg);}
  fixture(terrainCase(0));
  const post=es[0],left=gun(post.x-2.6,post.y),right=gun(post.x+2.6,post.y);
  p.x=left.x;p.y=left.y+1;input(' ',true);
  until(()=>a.last===post,'首个敌人借桩');check(a.goal===right && !a.chain.has(post),'中继优先接向新目标');
  until(()=>a.last===right,'抵达远敌');until(()=>a.last===post,'同一中继可再次命中');
  const postIndex=es.indexOf(post);checkpoint();check(a.last===es[postIndex] && a.visited.has(a.last),'重复续跳保留中继引用');
  for(const e of es)if(!e.relayPost)e.hp=0;tick(simulationStep);check(phase==='end','中立桩不参与清场');

  for(const sample of plates.values())for(const type of Object.keys(arrowTypes)){
    fixture(sample,type);const tile=roomTerrain.find(e=>e.kind==='plate');
    p.x=tile.x-2;p.y=tile.y;
    const original=gun(tile.x+1.8,tile.y);input(' ',true);
    let tagged=false;
    for(let i=0;i<200 && !tagged;i++){
      const from={x:a.x,y:a.y};tick(simulationStep);
      tagged=!!a.plateEnd || (type==='静默' && Math.abs(a.heading)>1);
      if(tagged){
        const heading=Math.atan2(a.y-from.y,a.x-from.x);
        near(Math.sin(a.heading-heading),tile.turn,'镜像导板按实际入射切线折射 90°');
      }
    }
    check(tagged && original.hp===original.maxHp,'原目标未隔板受伤');
    const victim=gun(a.x+Math.cos(a.heading)*1.5,a.y+Math.sin(a.heading)*1.5),id=es.indexOf(victim);
    const slot=checkpoint();
    until(()=>es[id].hp<es[id].maxHp,'折射段实际命中 '+type);
    const hp=es[id].hp;restoreVoyage(slot);until(()=>es[id].hp<es[id].maxHp,'恢复折射段');
    near(es[id].hp,hp,'重放结算一致');input(' ',false);check(a.state==='back' && !a.plateEnd,'折射后可主动召回');
  }
  for(const terrain of [2,3]){
    fixture(terrainCase(terrain),'静默');
    const tile=roomTerrain[0],x=8,y=terrain===2?tile.y:6;
    Object.assign(p,{x,y});const enemy=gun(x+2,y);
    a={...launchedArrow(enemy,false,false),x:x-2,y,state:'wait',goal:null,silentEnd:{x:x-2,y},waitSince:t};
    shots=[{x:2,y:1,angle:0,speed:0}];
    const still={x:a.x,y:a.y};
    if(terrain===3){
      tick(.1);near(a.x,still.x,'吸力间歇');near(p.x,x,'间歇不推动玩家');near(recallSpeed(a),12,'常规回程速度');t=3;
    }
    const speed=(terrain===2?1.45:1.8)*tile.dir;
    tick(.1);near(p.x,x+speed*.1,'地形推动玩家');near(enemy.x,x+2+speed*.1,'地形推动敌机');
    near(a.x,still.x+(terrain===3?speed*.1:0),'地形对悬停箭的影响');
    near(shots[0].x,2+(terrain===3?speed*.1:0),'地形对敌弹的影响');
    if(terrain===3){
      checkpoint();near(ventVelocity(),speed,'失压周期续档');input(' ',false);near(recallSpeed(a),18,'吸流内回程加速');
      const gap=dist(a,p);tick(.01);near(gap-dist(a,p),.18,'实际回程按加速推进');
      t=5;near(recallSpeed(a),12,'间歇恢复基础回速');
    }
  }
  const sample=samples[0].get('0,0');
  newRun(sample.seed);roomVersion=0;bossRoster=null;bossRulesVersion=0;chart=voyageChart(0);
  const path=chartRoutes(chart).find(trail=>trail.includes(sample.id)),oldRoom=chart.nodes[sample.id].room;
  route=path.slice(0,path.indexOf(sample.id));enterNode(sample.id);
  const legacy=JSON.parse(readVoyage().raw);delete legacy.roomVersion;
  localStorage.setItem(voyageKey,JSON.stringify(legacy));roomVersion=1;
  const slot=readVoyage();check(slot.state==='ready' && restoreVoyage(slot),'读取没有布局版本的旧存档');
  check(roomVersion===0 && n===oldRoom && n<templateRoomStart && !roomTerrain.length && !voyageChart(1).nodes.some(node=>node.formation!==undefined),'旧舱与后续星区继续沿用原布局');
  return '216 种编队与地形组合全部经舱门入场、续档和结算。五个精英词缀、救援与伏击、两种镜像下五种箭的弹射，以及中继、传送带与失压口的机制检查通过。';
}

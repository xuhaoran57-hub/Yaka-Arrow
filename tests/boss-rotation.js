// Drive the seeded boss doors with the same movement and cast input as the game.
function runBossRotationRegressions(){
  let checks=0;
  const check=(ok,label)=>{if(!ok)throw Error(label);checks++;};
  function boardBoss(room,arrow='标准',modules=[],sample){
    const s=Math.floor((room-firstRotationRoom)/2);
    let runSeed=sample??0;
    while(drawBossRoster(runSeed)[s]!==room)runSeed++;
    newRun(runSeed);voyageArrow=arrow;owned=[...modules];voyagePoolVersion=currentPoolVersion;
    completedRoutes=Array.from({length:s},(_,i)=>chartRoutes(voyageChart(i))[0]);
    sector=s;chart=voyageChart(s);
    route=chartRoutes(chart)[0].slice(0,-1);nodeId=route.at(-1);n=currentNode().room??-1;
    openExits();findDoor(chart.boss).button.click();
    for(let i=0;i<360 && phase==='hub';i++)tickHall(1/60);
    if(phase!=='play' || n!==room || bossTitle(room)!==activeRoomTitle())throw Error('首领舱门 '+room);
  }
  function steer(x,y){
    input('a',p.x>x+.05);input('d',p.x<x-.05);input('w',p.y>y+.05);input('s',p.y<y-.05);
  }
  function checkpoint(){
    draw(); // The renderer retires expired arrow trails before a player saves.
    check(writeVoyage(),'写入 '+names[n]);
    const slot=readVoyage(),clock=t,rig=JSON.stringify(boss.rig);
    check(slot.state==='ready' && restoreVoyage(slot) && t===clock && JSON.stringify(boss.rig)===rig,'机关原位续档 '+names[n]+' '+clock.toFixed(2));
    return slot;
  }
  const pools=sectorPlans.map(()=>new Map());
  for(let roll=0;roll<600;roll++){
    const s=Math.imul(roll,0x9e3779b1)>>>0,roster=drawBossRoster(s);
    check(validBossRoster(roster,s),'种子一致');
    roster.forEach((room,sec)=>{
      const map=generateChart(s,sec,2,2,1,0,roster),fixed=generateChart(s,sec,2,2,1);
      check(!chartProblems(map).length && map.nodes[map.boss].room===room && JSON.stringify(chartRoutes(map))===JSON.stringify(chartRoutes(fixed)),'只轮换关底 '+sec);
      pools[sec].set(room,(pools[sec].get(room)??0)+1);
    });
  }
  for(const [s,pool] of pools.entries()){
    const expected=[sectorPlans[s].bossRoom,firstRotationRoom+2*s,firstRotationRoom+2*s+1];
    check(pool.size===3 && expected.every(room=>pool.get(room)>135 && pool.get(room)<265),'三位候选均可遇见 '+s);
  }

  for(const arrow of Object.keys(arrowTypes))for(let room=firstRotationRoom;room<firstRotationRoom+rotationBosses.length;room++){
    boardBoss(room,arrow);const seen=new Set(),spec=rotationRoom(room);
    for(let step=0;step<240*90 && phase==='play';step++){
      let x=rigX(Math.floor(step/650)%2?3.3:12.7),y=8.1;
      if([craneBoss,tugBoss,tideBoss,conductorBoss].includes(boss.type)){x=boss.x+Math.sin(step/310)*1.3;y=boss.y+1.2;}
      steer(x,y);
      const state=volleyState(),release=state==='held' || state==='wait' || (state==='out' && (a.hops??0)>=(arrow==='静默'?1:3));
      if(arrowsHome())input(' ',true);
      if(release)input(' ',false);
      tick(simulationStep);
      if(phase==='play' && !seen.has(boss.phase) && t>.9){
        seen.add(boss.phase);const slot=checkpoint();draw();
        const corrupt=JSON.parse(slot.raw);corrupt.bossRoster[sector]=sectorPlans[sector].bossRoom;
        check(!validVoyage(corrupt),'拒绝与种子不符的首领');
        if(spec.parts.length){const broken=JSON.parse(slot.raw);broken.battle.enemies.find(e=>e.part).part='unknown';check(!validVoyage(broken),'拒绝缺件的首领战');}
      }
    }
    check(phase==='end' && p.hp>0 && seen.size===spec.notes.length && logs.some(l=>l.includes(spec.name) && l.includes(spec.metric)),arrow+'箭实战全阶段 '+spec.name);
    check(!!pendingReward && (sector!==0 || knowsTwinArrow()) && (sector!==1 || knowsHeavyArrow()) && (sector!==3 || knowsSilentArrow()),'星区结算 '+spec.name);
    if(archiveEnabled)check([...seen].every(stage=>archiveFacts.has('boss-phase/'+boss.type+'/'+stage)) && archiveFacts.has('sector/'+sector),'实际阶段图鉴 '+spec.name);
    const saved=readVoyage();
    check(saved.state==='ready' && restoreVoyage(saved),'战后奖励可续档 '+spec.name);
    check(instruments['target-meter'].getAttribute('aria-valuetext')===spec.name+' '+spec.notes.length+'/'+spec.notes.length+' 0/'+spec.hp,'结算血条 '+spec.name);
    if(trialMode==='random'){
      storeTrialRun();const sample=sampleValue('run.'+voyageId),battle=sample.doors.at(-1).battle;
      check(battle.bossMechanic.name===spec.name && Number.isInteger(battle.bossMechanic.count),'试玩 JSON 记录机关 '+spec.name);
    }
  }

  // Exercise the return line, the actual replay path and the locked charge without moving actors by hand.
  for(const [room,arrow,build] of [[27,'标准',[18]],[28,'标准',[]],[29,'标准',[18]],[31,'双生',[]],[34,'重鸣',[]]]){
    boardBoss(room,arrow,build);let resumed=false;
    for(let step=0;step<240*15 && phase==='play' && !m.bossMoves;step++){
      const s=boss.rig,u=t-s.start;
      if(room===27){
        steer(rigX(12),8.9);
        if(u>=1.2 && arrowsHome())input(' ',true);
        if(['out','wait'].includes(a.state) && ['farClaw','nearClaw'].every(key=>mirrorGuideHits(rigPart(key),[a,p],recallRadius(),a)))input(' ',false);
      }else if(room===28){
        const buffer=fixedPoint(3,8.35),origin=s.origin;
        steer(u<1?origin.x+.55*(buffer.x-origin.x):rigX(8.1),u<1?origin.y+.55*(buffer.y-origin.y):8.35);
      }else if(room===29){
        steer(rigX(9),1.25);
        if(!s.drop && u>=3.3 && u<4.15 && arrowsHome())input(' ',true);
        if(!s.drop && Math.abs(rigPart('hook').x-boss.x)<.73 && ['out','wait'].includes(a.state) && mirrorGuideHits(rigPart('hook'),[a,p],recallRadius(),a))input(' ',false);
      }else if(room===31){
        const head=readerStand(boss),recorded=boss.nextPath || boss.replay;
        steer(rigX(recorded?14.7:13.9),recorded?5.9:8.2);
        if(!recorded && u>=1.1 && u<3 && arrowsHome())input(' ',true);
        if(!recorded && [a,twinArrow].some(f=>['out','wait'].includes(f.state) && segmentDistance(head,f,p)<.3 && dist(f,head)>.65 && dist(head,p)>.75))input(' ',false);
      }else{
        const horn=rigPart(singingHorn(boss,u));steer(horn.x,horn.y+1.3);
        if(u>0 && arrowsHome())input(' ',true);
        if(u>=2.18 && u<3 && a.hornBeat===s.start)input(' ',false);
      }
      if(!resumed && (room===27 && a.state==='back' || room===28 && u>1.1 || room===29 && s.drop || room===31 && boss.replay || room===34 && a.hornBeat!==undefined)){
        checkpoint();resumed=true;
      }
      tick(simulationStep);
    }
    check(resumed && m.bossMoves===1,names[room]+'可用正常操作触发并续档');
    if(build.includes(18))check(m.back===0,'长线机关保留零回程箭伤');
  }


  function until(label,done,act=()=>{},limit=12){
    for(let i=0;i<240*limit && phase==='play' && !done();i++){act();tick(simulationStep);}
    check(done(),label);
  }
  boardBoss(30);
  until('左炮可单独拆掉',()=>rigPart('gun').hp<=0,()=>{
    const gun=rigPart('gun');steer(gun.x,gun.y+1.05);
    if(t>.9 && dist(p,gun)<1.35 && arrowsHome())input(' ',true);
    if(a.state==='wait' || a.hops>=1)input(' ',false);
  });
  check(boss.hp===boss.maxHp && rigPart('hive').hp===6,'拆炮只扣该舷耐久');
  loseEnemyHealth(boss,64);
  check(rigPart('gun').hp===6 && rigPart('hive').hp===6,'换相两舷抢修');
  until('靠拢时两舷可接三格箭',()=>t>boss.rig.start && dist(rigPart('gun'),rigPart('hive'))<3);
  until('分开后跨舷箭路中断',()=>dist(rigPart('gun'),rigPart('hive'))>6);

  boardBoss(32,'静默');
  until('静默箭先穿镜再过球心可以反潮',()=>boss.rig.reversed,()=>{
    steer(rigX(8.8),8.25);
    if(t-boss.rig.start>.22 && arrowsHome())input(' ',true);
    const lens=rigPart('lens');
    if(['out','wait'].includes(a.state) && tideFlow(boss) && dist(a,lens)<dist(a,boss) &&
      [lens,boss].every(e=>mirrorGuideHits(e,[a,p],recallRadius(),a)))input(' ',false);
  });
  check(m.back>0 && shots.length>0 && shots.every(shot=>shot.speed===7),'静默箭回扫球心并卷回慢弹');
  checkpoint();

  boardBoss(33);
  until('机车入场',()=>t>.9);
  loseEnemyHealth(boss,100);
  until('第二辆供电车停进支线',()=>boss.rig.divert==='wagon' && t-boss.rig.start>4.5,()=>{
    const late=t-boss.rig.start>=2.4;
    steer(late?railPlate.x:rigX(5.7),late?railPlate.y:7.6);
  });
  check(rigPart('wagon').y>5.5 && boss.y===4 && m.bossMoves===1,'只分流一辆车');
  loseEnemyHealth(boss,100);
  until('并线时召回扫过接头',()=>boss.rig.powerCut!==undefined,()=>{
    const u=t-boss.rig.start;
    steer(rigX(11.8),7.45);
    if(u>=4.65 && arrowsHome())input(' ',true);
    if(u>=5.5 && rigPart('coupler').hp && ['out','wait'].includes(a.state) && mirrorGuideHits(rigPart('coupler'),[a,p],recallRadius(),a))input(' ',false);
  });
  const cut=t,engineX=boss.x,wagonX=rigPart('wagon').x;
  checkpoint();until('断电停车一秒',()=>t>cut+1);
  check(Math.abs(boss.x-engineX)<1e-6 && Math.abs(rigPart('wagon').x-wagonX)<1e-6,'断电后两车原地停留');
  until('两秒后恢复运行',()=>t>cut+2.45 && Math.abs(boss.x-engineX)>.25);

  newRun(0);const data=JSON.parse(readVoyage().raw);delete data.bossRoster;
  localStorage.setItem(voyageKey,JSON.stringify(data));const old=readVoyage();
  check(restoreVoyage(old) && sectorPlans.every((plan,s)=>voyageChart(s).nodes[voyageChart(s).boss].room===plan.bossRoom),'无名单的旧航次保持四位原首领');
  endVoyage(false);[...instruments.panel.querySelectorAll('button')].find(button=>button.textContent==='相同种子重开').click();
  check(seed===0 && bossRoster===null,'旧规则重试仍用原首领');
  return checks+' 项检查通过 · 四区十二位候选、五种箭型四十场实战、十八个新阶段与机关续档';
}

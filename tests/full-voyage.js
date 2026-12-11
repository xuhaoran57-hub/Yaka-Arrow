// From the first menu to the archived report, using player input for every fight and reward.
function runFullVoyage(difficulty=0,doorPolicy=null,runSeed=3){
  const trail=[],rank=[17,15,26,27,12,24,22,5,3,6,0,33,39,51,47,38,35,41,45,37,14,16];
  const shops=[];
  let coreCrystals=null;
  let resumes=0;
  function cardScore(id){
    if(rank.includes(id))return 100-rank.indexOf(id);
    return {legendary:50,rare:25,common:5}[moduleCatalog[id].quality];
  }
  function chooseReward(){
    const kind=pendingReward.kind,options=[...instruments.panel.querySelectorAll('button:enabled')];
    const byName=name=>options.find(b=>b.textContent.includes(name));
    let choice,visit;
    if(kind==='module')choice=options.filter(b=>b.hasAttribute('data-module')).sort((a,b)=>cardScore(Number(b.dataset.module))-cardScore(Number(a.dataset.module)))[0]??options[0];
    if(kind==='shop'){
      const shelf=pendingReward.stock.map((item,i)=>({...item,i})).filter(item=>!item.sold && crystals>=item.price && eligible(item.id));
      if(doorPolicy){
        visit=shops.at(-1);
        if(!visit || visit.sector!==sector || visit.layer!==currentNode().layer){
          visit={sector,layer:currentNode().layer,entry:crystals,affordable:shelf.length>0,spent:0,
            canUpgrade:sector>0 && crystals>=8 && upgradeChoices().some(id=>owned.includes(id))};
          shops.push(visit);
        }
      }
      const best=shelf.sort((a,b)=>cardScore(b.id)-cardScore(a.id))[0];
      if(health<=capacity()-2 && crystals>=4 && !pendingReward.healed)choice=byName('修理包');
      else if(best && cardScore(best.id)>20)choice=instruments.panel.querySelectorAll('button')[best.i];
    }
    if(kind==='notice')choice=byName('前往')??byName('开启内核')??options[0];
    if(kind==='repair' || kind==='prep')choice=byName(health<capacity()?'回复':'强化');
    if(kind==='upgrade')choice=byName('加压服')??byName('返刃')??options[0];
    if(kind==='crate' && health===capacity())choice=options[0];
    (choice??options.at(-1)).click();
    if(visit)visit.spent=visit.entry-crystals;
  }
  function fight(){
    const side=x=>mirror?16-x:x;
    let nextStop=0;
    for(let step=0;step<240*120 && phase==='play';step++){
      let x=side(Math.floor(step/650)%2?3.3:12.7),y=8.1;
      const state=volleyState();
      let release=state==='held' || state==='wait' || (state==='out' && (a.hops??0)>=3);
      if(difficulty && bossRulesVersion>=3 && n===3){
        // Circle the guard and recall over its body when a mark can actually be detonated.
        const [sx,sy]=perimeterStops[nextStop];x=side(sx);y=sy;
        if(Math.hypot(p.x-x,p.y-y)<.14)nextStop=(nextStop+1)%perimeterStops.length;
        release=state==='held' || state==='wait' || (state==='out' && a.hops>=2 && a.goal && mirrorGuideHits(boss,[a,p],recallRadius()));
      }
      if(n===regentRoom){
        x=boss.phase===1?side(5.35):8;y=boss.phase===1?7.25:8.7;
        release ||= a.state==='out' && a.last?.prism && !has(0);
      }
      if(isFinalCore(boss)){
        const far=step%1250<625;x=side(far?12.4:3.6);y=far?3.5:8.4;
        if(difficulty && bossRulesVersion>=3 && far && boss.phase>=2)y=5.65; // Approach the pillar below the relocated core.
        release=volleyState()==='wait' || (a.hops??0)>=1;
      }
      input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>y+.08);input('s',p.y<y-.08);
      if(arrowsHome())input(' ',true);
      if(release)input(' ',false);
      tick(simulationStep);
      if(!doorPolicy && step===480 && phase==='play' && (currentNode().layer===1 || encounter.type==='boss')){
        instruments.pause.click();instruments.panel.querySelector('[aria-controls="logbook"]').click();
        instruments['log-close'].click();instruments.panel.querySelector('button:last-child').click();
        document.getElementById('menu-load').click();document.getElementById('slot-accept').click();
        if(phase!=='play')throw Error('无法续玩 '+names[n]);
        resumes++;
      }
    }
    if(phase==='play')throw Error('战斗超时 '+names[n]);
  }
  if(doorPolicy)newRun(runSeed);
  else{requestNewVoyage(runSeed);if(training)trainingSkip.click();}
  if(difficulty){
    if(!archiveEnabled || !validSilence(difficulty))throw Error('该入口无法出航这一静默等级');
    discover(difficulty===1?'sector/3':'clear/'+(difficulty-1));
    instruments['mirror-open'].click();
    const action=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name)).click();
    action('静默等级');const select=document.getElementById('silence-level');
    select.value=String(difficulty);select.onchange();action('应用到本次出航');action('返回中转舱');
  }
  for(let turn=0;turn<200 && !revealed;turn++){
    if(phase==='hub'){
      const priority={launch:10,warp:10,repair:health<capacity()?12:5,shop:crystals>=5?11:4,prep:9,event:6,battle:5,elite:3,challenge:4,boss:8,noise:4};
      if(doorPolicy==='shop')priority.shop=14;
      if(doorPolicy==='elite'){priority.elite=14;priority.shop=5;}
      hallDoors.slice().sort((a,b)=>priority[b.kind]-priority[a.kind])[0].button.click();
      for(let i=0;i<1200 && phase==='hub';i++)tickHall(simulationStep);
      if(doorway)throw Error('无法穿门');
      trail.push(sectorPlans[sector].name+' L'+currentNode().layer+' · '+nodeTitle(currentNode()));
      if(sector===2 && coreCrystals===null)coreCrystals=crystals;
    }else if(phase==='play')fight();
    else if(phase==='end' && pendingReward){
      for(let i=0;i<60 && clearTimeLeft>0;i++)frame(prev+1000/60);
      chooseReward();
    }else throw Error('航次停在 '+phase);
  }
  const entry=readMeta()?.journal.find(row=>row.id===voyageId);
  if(doorPolicy){
    if(!entry || !revealed)throw Error('路线未结算 '+runSeed+' '+doorPolicy+' '+trail.at(-1));
    const last=shops.filter(s=>s.spent>0).at(-1);
    return {seed:runSeed,won:entry.won,rooms:trail.length,coreCrystals,shops,balance:crystals,
      sinceShop:last?crystals-(last.entry-last.spent):null};
  }
  if(!entry?.won || trail.length!==25 || resumes<4)throw Error('未完成全航次 · '+trail.at(-1));
  if(entry.silenceLevel!==difficulty || (difficulty>=10 && !archiveFacts.has('ending')))throw Error('战报难度或结局有误');
  if(!entry.logs.some(log=>log.startsWith(names[galleryRoom]) && /主动拽出 [1-9]/.test(log)))throw Error('镜轨回廊缺少主动拽箭的清舱记录');
  if(entry.stats?.partial || !entry.stats?.longest || !entry.stats.fights || !['S','A','B'].includes(entry.grade))throw Error('完整航次缺少连锁统计或评级');
  if(trialDraft){
    const doors=trialDraft.doors;
    if(doors.length!==trail.length || doors.filter(d=>d.chosen==='warp').length!==3 ||
       doors.some(d=>d.chosen===null || !d.after) || trialDraft.doorsPartial)throw Error('选门记录缺少已通过的舱室或跃迁');
    if(doors.reduce((sum,d)=>sum+d.after.echoes-d.echoes,0)!==entry.earned)throw Error('逐舱残响和整趟结算不符');
    if(!entry.trialText.includes(trialDoorText()))throw Error('归档缺少实际选门与结算结果');
    if(trialMode==='random'){
      const sample=randomTrialSample().runs.find(run=>run.id===voyageId);
      if(!sample?.won || sample.build!==trialBuild || sample.doorsPartial || sample.doors.length!==doors.length ||
        sample.doors.some((d,i)=>d.options[d.chosen]?.kind!==nodeKinds[doors[i].options.find(o=>o.key===doors[i].chosen).kind].label) ||
        sample.doors.reduce((sum,d)=>sum+d.after.echoes,0)!==entry.earned)throw Error('试玩 JSON 的实选门与整趟结算不符');
      const leaders=sample.doors.filter(d=>d.options[d.chosen].kind==='首领');
      if(leaders.length!==4 || leaders.some((d,i)=>d.room!==bossTitle(bossRoster[i])) ||
        sample.doors.some((d,i)=>!d.room || d.entryCrystals!==doors[i].crystals ||
          (d.options[d.chosen].kind==='首领'?JSON.stringify(d.bossBuild)!==JSON.stringify(doors[i].build.map(id=>moduleCatalog[id].name)):d.bossBuild!==undefined) ||
          (d.options[d.chosen].kind==='商店' && typeof d.shopAffordable!=='boolean')))
        throw Error('试玩 JSON 缺少实际舱室、首领进场构筑或选门余额');
      if(sample.doors.some((d,i)=>d.battle && (!validRecallWindows(d.recallWindows) ||
        d.recallWindows.sector!==sectorPlans[doors[i].sector+Number(doors[i].chosen==='warp')].name))){
        throw Error('逐舱收箭机会或跃迁后的实际战斗星区不符');
      }
    }
  }
  showMainMenu();document.getElementById('menu-journal').click();
  if(document.querySelectorAll('#journal-map svg').length!==4)throw Error('结算战报缺少星区航图');
  const totals=voyageStatsText(entry.stats,entry.grade);
  if(!document.getElementById('journal-summary').textContent.includes(totals))throw Error('结算统计与主菜单回看不同');
  return ['25 舱全部通关 · 种子 3'+(difficulty?' · 静默 '+difficulty:'')+' · 中途读档 '+resumes+' 次 · 战斗 '+entry.elapsed+' 秒 · 航迹 4 张',totals,...trail].join('\n');
}

function runShopComparison(){
  const lines=['静默 0 · 种子 0–11 · 相同初始装备、走位与购买策略',
    '种子 / 路线 / 结果 / 进内核频晶 / 进店 / 买得起模块却零消费 / 最后一次消费离店后净增 / 结算频晶'];
  const median=values=>{
    values=values.filter(v=>v!==null).sort((a,b)=>a-b);
    return values.length?(values[(values.length-1)>>1]+values[values.length>>1])/2:'—';
  };
  for(const [policy,label] of [['shop','优先进店'],['elite','优先精英']]){
    const runs=Array.from({length:12},(_,s)=>runFullVoyage(0,policy,s));
    for(const r of runs)lines.push([r.seed,label,r.won?'通关':'战败 · '+r.rooms+' 舱',r.coreCrystals??'—',r.shops.length,
      r.shops.filter(s=>s.affordable && !s.spent).length,r.sinceShop??'—',r.balance].join(' / '));
    const shops=runs.flatMap(r=>r.shops),affordable=shops.filter(s=>s.affordable);
    lines.push(label+'合计 · 通关 '+runs.filter(r=>r.won).length+'/12 · 进店 '+shops.length+' 次 · 买得起模块却零消费 '+
      affordable.filter(s=>!s.spent).length+'/'+affordable.length+' 次 · 船坞起有 8 频晶和可强化模块却零消费 '+
      shops.filter(s=>!s.spent && s.canUpgrade).length+' 次 · 抵达内核 '+runs.filter(r=>r.coreCrystals!==null).length+
      ' 趟，入区频晶中位 '+median(runs.map(r=>r.coreCrystals))+' · 末次消费后净增中位 '+median(runs.map(r=>r.sinceShop)));
  }
  return lines.join('\n');
}

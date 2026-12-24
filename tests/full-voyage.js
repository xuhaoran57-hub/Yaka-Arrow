// A relic description can mention another product, e.g. the club card mentions repair kits.
function shopTestAction(action){
  return instruments.panel.querySelector('button[data-shop-action="'+action+'"]:enabled');
}
function tryShopHeal(){
  const shop=pendingReward,kit=relicKit(),hp=health,balance=crystals;
  if(shop.kind!=='shop' || shop.healed || capacity()-hp<2)return false;
  const member=hasRelic('club') && !shop.memberUsed,price=member?3:4;
  const heal=shopTestAction('heal');
  if(!!heal!==(balance>=price))throw Error('商店修理包可购状态 · '+[seed,sector,balance,price]);
  if(!heal)return false;
  const slots=kit?.slots.join(),uses=kit?.uses.club??0,ledger=trialArrival()?.purchases;
  const count=ledger?.length;
  heal.click();
  const receipt=ledger?.at(-1);
  if(pendingReward!==shop || !shop.healed || shopTestAction('heal') || crystals!==balance-price ||
     health!==hp+(silenceLevel>=11?1:2) || slots!==kit?.slots.join() ||
     (kit?.uses.club??0)!==uses+Number(member) || (member && !shop.memberUsed) ||
     (ledger && (ledger.length!==count+1 || receipt.kind!=='修理包' || receipt.amount!==price || receipt.balance!==crystals)))
    throw Error('商店修理包结算 · '+[seed,sector,hp,health,balance,crystals,price]);
  return true;
}
// From the first menu to the archived report, using player input for every fight and reward.
function runFullVoyage(difficulty=0,doorPolicy=null,runSeed=3,rules=currentBossRules,refitPolicy='free',prepFirst=false){
  const trail=[],rank=[17,15,26,27,12,24,22,5,3,6,0,33,39,51,47,38,35,41,45,37,14,16];
  const shops=[],preps=[];
  const useCharge=rules>=27 && new URLSearchParams(location.search).has('charged');
  const viaGuard=!doorPolicy && new URLSearchParams(location.search).has('guard');
  let stop;
  function checkPrep(ok,message){
    if(!ok)throw Error('整备 · '+message+' · 种子 '+runSeed+' / '+doorPolicy+' / '+refitPolicy+' / '+(prepFirst?'加购优先':'原策略'));
  }
  function visitPrep(){
    const final=sector===finaleSector,name=final?'兑换残响':'修理包',cost=final?10:4;
    const missing=capacity()-health,eligible=crystals>=cost && (final || missing>0);
    const button=[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name));
    checkPrep(button && button.disabled===!eligible,'首次显示的可购状态');
    stop={sector,name,cost,missing,eligible,balance:crystals,echoes:runEchoes,paid:false,forged:false,beacon:false,
      index:trialDraft?trialDraft.doors.length-1:null};
    preps.push(stop);
    if(!prepFirst || !eligible)return false;
    const hp=health;
    button.click();
    checkPrep(pendingReward?.kind==='prep' && pendingReward.prepExtra && crystals===stop.balance-cost &&
      runEchoes===stop.echoes+(final?15:0) && health===hp+(final?0:Math.min(missing,silenceLevel>=11?1:2)),'购买与扣款');
    stop.paid=true;
    return true;
  }
  function resumeBeacon(){
    if(trialMode!=='random')return;
    const before=JSON.stringify(trialDraft.doors),balance=crystals;
    checkPrep(writeVoyage() && restoreVoyage(readVoyage()) && echoCharges===2 && crystals===balance &&
      !trialDraft.doorsPartial && JSON.stringify(trialDraft.doors)===before,'航标与完整选门记录续档');
  }
  function checkDeparture(){
    const expected=stop.balance-(stop.paid?stop.cost:0)-(stop.forged?12:0)-(stop.beacon?4:0);
    checkPrep(crystals===expected && runEchoes===stop.echoes+5+(stop.paid && sector===finaleSector?15:0),'离舱余额或残响');
    if(stop.beacon)resumeBeacon();
    if(trialMode==='random'){
      const door=trialDraft.doors[stop.index],ledger=door.purchases.filter(p=>p.source==='整备');
      checkPrep(door.prepOffer?.balance===stop.balance && door.prepOffer.missing===stop.missing &&
        validPrepOffer(door.prepOffer,door.purchases,sector===finaleSector,sector===relaySector) &&
        ledger.map(p=>p.kind).join() === [stop.paid && stop.name,stop.forged && '精炼',stop.beacon && '预购航标'].filter(Boolean).join() &&
        door.after?.crystals===crystals && door.after.echoes===runEchoes,'首次展示、加购与精炼顺序或离舱账本');
    }
    stop=null;
  }
  let coreCrystals=null,forges=0,legends=0,beacons=0;
  let installed,skipped=false,refitSpent=0;
  let resumes=0;
  function checkRefit(ok,message){
    if(!ok)throw Error('改装 · '+message+' · 种子 '+runSeed+' / '+doorPolicy+' / '+refitPolicy);
  }
  function buyRefit(open){
    checkRefit(open && !installed && !rewardHistory.refit,'商店入口缺失或重复购买');
    const before=crystals;
    open.click();
    checkRefit(crystals===before && !rewardHistory.refit,'打开改装页时已扣费或安装');
    const pick=instruments.panel.querySelector('.panel-actions button:enabled');
    const id=Object.keys(refits).find(key=>pick?.textContent.startsWith(refits[key][0]));
    checkRefit(id,'商店没有可购买的改装');
    pick.click();
    checkRefit(rewardHistory.refit===id && before-crystals===refitCost,'安装结果或扣款不符');
    installed=id;refitSpent=before-crystals;
  }
  function cardScore(id){
    if(rank.includes(id))return 100-rank.indexOf(id);
    return {legendary:50,rare:25,common:5}[moduleCatalog[id].quality];
  }
  function chooseReward(){
    const kind=pendingReward.kind,options=[...instruments.panel.querySelectorAll('button:enabled')];
    const byName=name=>options.find(b=>b.textContent.includes(name));
    let choice,visit;
    if(doorPolicy && rules>=23 && kind==='prep' && sector>=2 && !stop && visitPrep())return;
    // The free prize is a notice too. Taking its first button would consume the only refit slot.
    if(kind==='notice' && instruments.panel.classList.contains('refit-prize')){
      checkRefit(!installed && !skipped && !rewardHistory.refit,'重复提供免费奖励');
      const before=crystals,free=refitPolicy==='free';
      const pick=free?options.find(b=>b.dataset.refit):byName('跳过改装');
      checkRefit(pick,'缺少领取或跳过按钮');
      pick.click();
      checkRefit(crystals===before && rewardHistory.refit===(free?pick.dataset.refit:undefined),'免费领取或跳过结果不符');
      installed=rewardHistory.refit;skipped=!free;
      return;
    }
    if(kind==='relic')choice=relicKit().slots.length<relicLimit?options[0]:options.at(-1);
    if(kind==='module')choice=options.filter(b=>b.hasAttribute('data-module')).sort((a,b)=>cardScore(Number(b.dataset.module))-cardScore(Number(a.dataset.module)))[0]??options[0];
    if(kind==='shop'){
      const shelf=marketShelf(pendingReward).map((item,i)=>({...item,i})).filter(item=>!stopGrowthUsed(pendingReward) && !item.sold && crystals>=shopPrice(item.price) && eligible(item.id));
      if(doorPolicy){
        visit=shops.at(-1);
        if(!visit || visit.sector!==sector || visit.layer!==currentNode().layer){
          visit={sector,layer:currentNode().layer,entry:crystals,affordable:shelf.length>0,spent:0,
            canUpgrade:sector>0 && !!shopTestAction('forged')};
          shops.push(visit);
        }
      }
      if(installed)checkRefit(!shopTestAction('refit'),'安装后商店仍允许购买');
      if(refitPolicy==='early' && sector===0 && !installed && crystals>=refitCost){
        buyRefit(shopTestAction('refit'));
        if(visit)visit.spent=visit.entry-crystals;
        return;
      }
      const best=shelf.sort((a,b)=>cardScore(b.id)-cardScore(a.id))[0];
      if(tryShopHeal()){
        if(visit)visit.spent=visit.entry-crystals;
        return;
      }
      if(best && cardScore(best.id)>20){
        choice=instruments.panel.querySelector('button[data-shelf-index="'+best.i+'"]:enabled');
        checkPrep(choice,'可购买模块的货架位置');
        if(moduleCatalog[best.id].quality==='legendary')legends++;
      }
    }
    if(kind==='notice')choice=byName('前往')??byName('开启内核')??options[0];
    if(kind==='repair' || kind==='prep')choice=options.find(b=>b.textContent.startsWith(health<capacity()?'回复':'强化模块'));
    if(!choice && kind==='repair' && relicKit()?.slots.length<relicLimit)choice=options.find(b=>b.dataset.relic);
    const forge=kind==='shop'?shopTestAction('forged'):options.find(b=>b.textContent.startsWith('精炼'));
    if(doorPolicy && (kind==='prep' || (kind==='shop' && !choice)) && forge){
      forge.click();
      const choices=[...instruments.panel.querySelectorAll('button:enabled')];
      choice=choices.find(b=>b.textContent.startsWith('加压服'))??choices.find(b=>b.textContent.startsWith('返刃'))??choices[0];
      forges++;
      if(stop)stop.forged=true;
    }else if(doorPolicy && kind==='prep' && byName('预购航标')){
      const balance=crystals;
      byName('预购航标').click();beacons++;
      checkPrep(crystals===balance-4 && echoCharges===2 && pendingReward?.kind==='prep','预购航标扣款与探路次数');
      if(stop){
        checkPrep(sector===relaySector && !stop.beacon,'航标预购区域与次数');
        stop.beacon=true;
        resumeBeacon();
      }
      return;
    }
    if(kind==='upgrade')choice=byName('加压服')??byName('返刃')??options[0];
    if(kind==='crate' && health===capacity())choice=options[0];
    else if(kind==='crate' && options.at(-1)?.dataset.relic && relicKit().slots.length===relicLimit)
      choice=options.find(b=>b.textContent.startsWith('取出修理包'));
    if(!choice && kind==='shop' && refitPolicy==='late' && skipped && !installed && crystals>=refitCost)
      buyRefit(shopTestAction('refit'));
    else (choice??options.at(-1)).click();
    if(visit)visit.spent=visit.entry-crystals;
  }
  const cinema=new URLSearchParams(location.search).has('cinema');
  function finishPresentation(mode){
    const before=t,active=voyageStats.activeSeconds??0;
    for(let i=0;i<18 && interlude?.mode===mode;i++)frame(prev+200);
    if(interlude?.mode===mode || t!==before)throw Error('演出阻塞或改变战斗时间 '+mode);
    if((voyageStats.activeSeconds??0)!==active)throw Error('演出意外计入前台用时 '+mode);
    // Simulated fights use tick() directly. Give the player a rendered frame to read the reward.
    if(mode==='clear'){
      frame(prev+200);
      if(rules>=25 && Math.abs(voyageStats.activeSeconds-active-.2)>1e-6)throw Error('领奖时未恢复前台计时');
    }
  }
  function fight(){
    if(cinema && interlude?.mode==='opening')finishPresentation('opening');
    const side=x=>mirror?16-x:x;
    let nextStop=0;
    for(let step=0;step<240*(rules>=25?480:120) && phase==='play';step++){
      let x=side(Math.floor(step/650)%2?3.3:12.7),y=8.1;
      const state=volleyState();
      const hops=useCharge && (evolved('spark') || evolved('jump'))?4:3;
      let release=state==='held' || state==='wait' || (state==='out' && (a.hops??0)>=hops);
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
      if(rules>=26){
        if(step%24===0)steerTrial(x,y);
      }else{
        input('a',p.x>x+.08);input('d',p.x<x-.08);input('w',p.y>y+.08);input('s',p.y<y-.08);
      }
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
  if(doorPolicy)newRun(runSeed,undefined,0,true,rules);
  else{requestNewVoyage(runSeed);if(training)trainingSkip.click();}
  if(difficulty){
    if(!archiveEnabled || !validSilence(difficulty))throw Error('该入口无法出航这一静默等级');
    discover(difficulty===1?'sector/3':'clear/'+(difficulty-1));
    instruments['mirror-open'].click();
    const action=name=>[...instruments.panel.querySelectorAll('button')].find(b=>b.textContent.startsWith(name)).click();
    action('静默等级');const select=document.getElementById('silence-level');
    select.value=String(difficulty);select.onchange();action('应用到本次出航');action('返回中转舱');
  }
  const actions=new Map();
  for(let turn=0;turn<200 && !revealed;turn++){
    if(phase==='hub'){
      const priority={launch:10,warp:10,repair:health<capacity()?12:5,shop:crystals>=5?11:4,prep:9,event:6,battle:5,elite:3,challenge:4,boss:8,noise:4};
      if(viaGuard && sector===finaleSector)priority.elite=14;
      if(doorPolicy==='shop')priority.shop=14;
      if(doorPolicy==='elite'){priority.elite=14;priority.shop=5;}
      const doorScore=door=>{
        let score=priority[door.kind];
        if(doorPolicy && (exitsEcho || has(21)) && typeof door.key==='number' && door.kind!=='noise'){
          const follow=chart.nodes[door.key].exits.map(id=>chart.nodes[id]);
          if(follow.some(node=>!node.scrambled && node.type===doorPolicy))score+=2;
        }
        return score;
      };
      hallDoors.slice().sort((a,b)=>doorScore(b)-doorScore(a))[0].button.click();
      for(let i=0;i<1200 && phase==='hub';i++)tickHall(simulationStep);
      if(doorway)throw Error('无法穿门');
      trail.push(planFor(sector).name+' L'+currentNode().layer+' · '+nodeTitle(currentNode()));
      if(sector===2 && coreCrystals===null)coreCrystals=crystals;
    }else if(phase==='play')fight();
    else if(phase==='end' && pendingReward){
      if(cinema && interlude?.mode==='clear'){
        const result=voyageStats.battleResults.at(-1);
        if(result.mission!==interlude.result.mission || result.remaining!==interlude.result.remaining)
          throw Error('演出与战报不符 '+result.room);
        finishPresentation('clear');
      }
      for(let i=0;i<60 && clearTimeLeft>0;i++)frame(prev+1000/60);
      const state=[sector,nodeId,pendingReward.kind,instruments.panel.className,crystals,health,
        [...instruments.panel.querySelectorAll('button:enabled')].map(b=>b.dataset.shopAction||b.textContent.slice(0,12)).join('/')].join(' · ');
      actions.set(state,(actions.get(state)??0)+1);
      if(actions.get(state)>3)throw Error('重复选择 · '+[runSeed,doorPolicy,refitPolicy,state].join(' · '));
      chooseReward();
      if(stop && phase==='hub')checkDeparture();
    }else throw Error('航次停在 '+phase);
  }
  if(cinema && interlude?.mode==='victory')finishPresentation('victory');
  const entry=readMeta()?.journal.find(row=>row.id===voyageId);
  if(doorPolicy){
    if(!entry || !revealed)throw Error('路线未结算 '+runSeed+' '+doorPolicy+' '+trail.at(-1));
    checkRefit(rewardHistory.refit===installed,'结算改装与实际选择不符');
    checkPrep(!stop && entry.earned===(entry.won?runEchoes:Math.floor(runEchoes/2)),'胜利结算或战败折半');
    if(trialMode==='random'){
      const purchases=trialDraft.doors.flatMap(d=>d.purchases??[]).filter(p=>p.kind.startsWith('改装·'));
      checkRefit(purchases.length===Number(refitSpent>0) && purchases.every(p=>
        p.amount===refitSpent && p.kind==='改装·'+refits[installed][0]),'试玩账本与扣款不符');
      if(rules>=23){
        const sample=sampleValue('run.'+voyageId);
        const fights=sample.doors.filter(d=>d.battle && d.combat?.closeReturns!==undefined);
        const sum=f=>roundDamage(fights.reduce((n,d)=>n+f(d.combat),0));
        if(!fights.length || sum(c=>c.closeReturns)!==voyageStats.closeReturns ||
          ['hits','damage','kills'].some(k=>sum(c=>c.closeBonus[k])!==voyageStats.closeBonus[k]))
          throw Error('逐舱近身收益与整航统计不符 · '+runSeed+' / '+doorPolicy);
      }
    }
    const last=shops.filter(s=>s.spent>0).at(-1);
    return {seed:runSeed,won:entry.won,rooms:trail.length,coreCrystals,shops,balance:crystals,forges,legends,beacons,
      installed,skipped,refitSpent,preps,bonus:voyageStats.closeBonus,close:voyageStats.closeReturns,
      sinceShop:last?crystals-(last.entry-last.spent):null};
  }
  const order=voyageOrder(rules);
  if(!entry?.won || trail.length!==((rules>=25?34:25)+Number(viaGuard)) || resumes<4)throw Error('未完成全航次 · '+trail.at(-1)+' · '+[trail.length,resumes,entry?.won,health,m.hurt,m.fatalHit,Math.round(t),boss?.hp,phase,validVoyageStats(voyageStats),saveIssue].join('/'));
  if(entry.silenceLevel!==difficulty || (difficulty>=10 && !archiveFacts.has('ending')))throw Error('战报难度或结局有误');
  if(!entry.logs.some(log=>log.startsWith(names[galleryRoom]) && /主动拽出 [1-9]/.test(log)))throw Error('镜轨回廊缺少主动拽箭的清舱记录');
  if(entry.stats?.partial || !entry.stats?.longest || !entry.stats.fights || !['S','A','B'].includes(entry.grade))throw Error('完整航次缺少连锁统计或评级');
  const results=entry.stats.battleResults;
  if(results?.length!==entry.stats.fights || results.some((row,i)=>row.fight!==i+1 || !row.won ||
    !validBattleOutcome(row,true) || row.reason==='战斗结束' || !entry.logs.some(log=>log.includes(row.mission+' · '+outcomeText(row)))) ||
    results.at(-1).reason!=='首领击破')throw Error('逐战结果缺失、与日志不符或重复结算');
  if(trialDraft){
    const doors=trialDraft.doors;
    if(doors.length!==trail.length || doors.filter(d=>d.chosen==='warp').length!==order.length-1 ||
       doors.some(d=>d.chosen===null || !d.after) || trialDraft.doorsPartial)throw Error('选门记录缺少已通过的舱室或跃迁');
    if(doors.reduce((sum,d)=>sum+d.after.echoes-d.echoes,0)!==entry.earned)throw Error('逐舱残响和整趟结算不符');
    if(!entry.trialText.includes(trialDoorText()))throw Error('归档缺少实际选门与结算结果');
    if(trialMode==='random'){
      const sample=randomTrialSample().runs.find(run=>run.id===voyageId);
      const battles=sample.doors.filter(d=>d.battle).map(d=>d.battle);
      if(battles.length!==results.length || battles.some(({outcome},i)=>outcome?.mission!==results[i].mission ||
        outcome.reason!==results[i].reason || outcome.remaining!==results[i].remaining))
        throw Error('随机试玩记录与航海日志的逐舱结算不符');
      if(sample?.completed!==true || !sample.launchedAt || sample.finalBuild.join()!==owned.map(id=>moduleCatalog[id].name).join() ||
        sample.offersPartial || !sample.offers.length || sample.offers.some(row=>!row.closed))throw Error('完整通关的出航、配装或牌面不完整');
      if(!sample?.won || sample.build!==trialBuild || sample.doorsPartial || sample.doors.length!==doors.length ||
        sample.doors.some((d,i)=>d.options[d.chosen]?.kind!==nodeKinds[doors[i].options.find(o=>o.key===doors[i].chosen).kind].label) ||
        sample.doors.reduce((sum,d)=>sum+d.after.echoes,0)!==entry.earned)throw Error('试玩 JSON 的实选门与整趟结算不符');
      if(rules>=25 && !(sample.activeSeconds>0))throw Error('长航程前台用时异常 · '+sample.activeSeconds);
      if(rules>=25 && (sample.evolutions?.length!==3 || new Set(sample.evolutions).size!==3 ||
        sample.doors.some(d=>d.battle && !validSortieReport(d.battle.sortie,d.battle.hurt,rules,d.battle.seconds)) ||
        !sample.doors.some(d=>d.sector==='中继站' && d.battle?.phase===3) || sample.doors.at(-1).battle?.phase!==4))
        throw Error('长航程的进化或阶段采集不完整');
      if(rules>=24){
        const fork=sample.doors.find(d=>d.options.some(o=>o.special==='终局守卫'));
        if(!fork || (fork.options[fork.chosen].special==='终局守卫')!==viaGuard ||
           viaGuard && (!fork.battle?.won || fork.after.echoes!==15 || fork.after.gained.length))
          throw Error('守卫门及收益记录不符');
      }
      const leaders=sample.doors.filter(d=>d.options[d.chosen].kind==='首领');
      if(rules>=28){
        const compass=sample.doors.filter(d=>d.forecast==='compass').length;
        if(!sample.relicTracked || !validRelicTrail(sample) || sample.doors.some(d=>d.forecast==='module') ||
           compass!==(relicKit().uses.compass??0) || !leaders.find(d=>d.sector==='中继站')?.relayAwakening ||
           sample.doors.some(d=>d.relicOffer?.choice===null) ||
           sample.doors.reduce((n,d)=>n+d.after.gained.length-d.after.removed.length,0)!==owned.length)
          throw Error('探路、遗物、模块或入战觉醒记录不完整 · 种子 '+runSeed);
      }
      if(rules>=29){
        if(!validEvolutionStats(sample.evolutionStats,sample.evolutions) ||
          JSON.stringify(sample.evolutionStats)!==JSON.stringify(entry.stats.evolutionStats))throw Error('试玩和航海日志进化统计不一致');
        if(!validEvolutionTrail(sample))throw Error('逐战和整趟进化统计不一致');
      }
      if(leaders.length!==order.length || leaders.some((d,i)=>d.room!==bossTitle(bossRoster[order[i]]??relayBossRoom)) ||
        sample.doors.some((d,i)=>!d.room || d.entryCrystals!==doors[i].crystals ||
          (d.options[d.chosen].kind==='首领'?JSON.stringify(d.bossBuild)!==JSON.stringify(doors[i].build.map(id=>moduleCatalog[id].name)):d.bossBuild!==undefined) ||
          (d.options[d.chosen].kind==='商店' && typeof d.shopAffordable!=='boolean')))
        throw Error('试玩 JSON 缺少实际舱室、首领进场构筑或选门余额');
      if(sample.doors.some((d,i)=>d.battle && (!validRecallWindows(d.recallWindows) ||
        d.recallWindows.sector!==planFor(doors[i].chosen==='warp'?nextSector(doors[i].sector):doors[i].sector).name))){
        throw Error('逐舱收箭机会或跃迁后的实际战斗星区不符');
      }
    }
  }
  showMainMenu();document.getElementById('menu-journal').click();
  if(document.querySelectorAll('#journal-map svg').length!==order.length)throw Error('结算战报缺少星区航图');
  if(rules>=29){
    const out=journalExportEntry(entry),stats=out.stats.evolutionStats;
    if(!validEvolutionStats(stats,rewardHistory.evolutions.map(id=>evolvedSkills[id][0])) ||
      !document.getElementById('journal-summary').textContent.includes(evolutionStatsText(stats)) ||
      !journalText(out).includes(evolutionStatsText(stats)) || !out.logs.some(line=>line.includes('进化贡献 · ')))
      throw Error('整趟进化统计未进入航海日志、JSON 或文本导出');
  }
  if(!trialMode){
    const out=journalExportEntry(entry),text=journalText(out);
    if(out.stats.battleResults.length!==results.length || results.some(row=>!text.includes(row.mission+' · '+outcomeText(row))))
      throw Error('JSON 或文本缺少通关原因与剩余敌人数');
    const exported=journalExportEntry(entry).route.flatMap(row=>row.rooms.map(name=>row.sector+' · '+name));
    if(JSON.stringify(exported)!==JSON.stringify(trail.map(line=>line.replace(/ L\d+ · /,' · '))))
      throw Error('航海日志导出的星区顺序或舱室名称与实跑不符');
  }
  const totals=voyageStatsText(entry.stats,entry.grade);
  if(archiveEnabled){
    const table=readMeta().bestRuns;
    if(rules>=10){
      const ledger=readMeta().career;
      if(entry.stats.bossResults?.length!==order.length || !entry.bossRoster.every(room=>ledger.byBoss[room]?.wins===1) ||
        ledger.byArrow[entry.arrow]?.best!==entry.elapsed || ledger.longest!==entry.stats.longest)
        throw Error('整航各区首领、最快通关或最长连跳与战报不一致');
      if(!entry.stats.kills || ledger.kills!==entry.stats.kills || ledger.precise!==(entry.stats.precise??0))
        throw Error('整航击破或精准收箭统计丢失');
      const clear={...entry,stats:{...entry.stats,finals:{trace:{count:1,damage:3},rhythm:{count:1,damage:0}}}};
      if(addCareer(addCareer(emptyCareer(),clear),clear).styles.join()!=='trace')
        throw Error('流派通关需完成整航并造成有效伤害，重复流派不多计');
    }
    if(table[difficulty]?.id!==entry.id || !document.querySelector('#best-voyages')?.textContent.includes(bestLabel(table[difficulty])))
      throw Error('完整航次个人最佳缺失');
    if(updateBest(table,{...entry,won:false}) || updateBest(table,{...entry,trails:entry.trails.slice(0,3)}) ||
      updateBest(table,{...entry,elapsed:entry.elapsed+1}))throw Error('战败、提前返航或更慢的航次覆盖了最佳');
    const faster={...entry,id:'faster',elapsed:entry.elapsed-1};
    if(!updateBest(table,faster) || !bestComparison(entry,table).includes('慢 1 秒') ||
      bestTable(table,[])[difficulty]?.id!=='faster' || bestTable(undefined,[entry])[difficulty]?.id!==entry.id)
      throw Error('最佳记录的对照、迁移或战报滚动保留失败');
  }
  if(!document.getElementById('journal-summary').textContent.includes(totals))throw Error('结算统计与主菜单回看不同');
  return [trail.length+' 舱全部通关 · 种子 '+runSeed+(difficulty?' · 静默 '+difficulty:'')+' · 中途读档 '+resumes+' 次 · 战斗 '+entry.elapsed+' 秒 · 航迹 '+order.length+' 张',totals,
    ...(relicKit()?['模块总等级 '+owned.length+' · 种类 '+new Set(owned).size+' · 遗物 '+relicKit().slots.length+'/5 · 累计获取 '+relicKit().found]:[]),...trail].join('\n');
}

function runShopComparison(){
  const baseline=[],extra=[];
  const lines=['静默 0 · 种子 0–11 · 外环提前购买组在首领前优先安装。跳过后购买组先选高评分模块、精炼或预购航标，再用余款购买。',
    '种子 / 路线 / 结果 / 进内核晶币 / 进店 / 买得起模块却零消费 / 最后一次消费离店后净增 / 结算晶币 / 实装改装 / 改装支出'];
  const median=values=>{
    values=values.filter(v=>v!==null).sort((a,b)=>a-b);
    return values.length?(values[(values.length-1)>>1]+values[values.length>>1])/2:'—';
  };
  const strategies={none:'全程未装',free:'免费领取',early:'外环提前购买',late:'跳过后购买'};
  const groups=[[5,'none'],[6,'none'],...Object.keys(strategies).map(id=>[currentBossRules,id])];
  for(const [rules,id] of groups)for(const [policy,name] of [['shop','优先进店'],['elite','优先精英']]){
    const label='规则 '+rules+' · '+strategies[id]+' · '+name;
    const runs=Array.from({length:12},(_,s)=>runFullVoyage(0,policy,s,rules,id));
    if(rules>=23 && id==='free'){
      baseline.push(...runs);
      extra.push(...runs.map(r=>runFullVoyage(0,policy,r.seed,rules,id,true)));
    }
    const paid=runs.filter(r=>r.refitSpent>0),free=runs.filter(r=>r.installed && !r.refitSpent);
    const skipped=runs.filter(r=>r.skipped).length;
    if(id==='free' && !free.length)throw Error(label+' 未覆盖免费领取');
    if((id==='early' || id==='late') && !paid.length)throw Error(label+' 未覆盖实际扣费');
    if((id!=='free' && free.length) || paid.some(r=>id!==(r.skipped?'late':'early')))
      throw Error(label+' 改装来源不符');
    for(const r of runs)lines.push([r.seed,label,r.won?'通关':'战败 · '+r.rooms+' 舱',r.coreCrystals??'—',r.shops.length,
      r.shops.filter(s=>s.affordable && !s.spent).length,r.sinceShop??'—',r.balance,
      refits[r.installed]?.[0]??'未安装',r.refitSpent].join(' / '));
    const shops=runs.flatMap(r=>r.shops),affordable=shops.filter(s=>s.affordable);
    const balances=runs.map(r=>r.coreCrystals).filter(v=>v!==null);
    lines.push(label+'合计 · 通关 '+runs.filter(r=>r.won).length+'/12 · 进店 '+shops.length+' 次 · 买得起模块却零消费 '+
      affordable.filter(s=>!s.spent).length+'/'+affordable.length+' 次 · 精炼 '+runs.reduce((s,r)=>s+r.forges,0)+' 次 · 购入传说 '+
      runs.reduce((s,r)=>s+r.legends,0)+' 次 · 预购航标 '+runs.reduce((s,r)=>s+r.beacons,0)+' 次 · 船坞起可精炼却零消费 '+
      shops.filter(s=>!s.spent && s.canUpgrade).length+' 次 · 抵达内核 '+runs.filter(r=>r.coreCrystals!==null).length+
      ' 趟，入区晶币中位 '+median(balances)+' · 平均 '+(balances.length?(balances.reduce((a,b)=>a+b,0)/balances.length).toFixed(1):'—')+
      ' · 末次进店消费后净增中位 '+median(runs.map(r=>r.sinceShop))+
      ' · 免费领取 '+free.length+' 趟 · 跳过 '+skipped+' 趟 · 付费 '+paid.length+' 趟 · 实扣 '+paid.reduce((s,r)=>s+r.refitSpent,0)+' 晶币');
  }
  if(baseline.length){
    baseline.forEach((r,i)=>{
      // Buying at the relay can already change the remaining path and inner balance.
      const snapshot=run=>run.preps.slice(0,1).map(p=>[p.sector,p.balance,p.missing]);
      if(r.seed!==extra[i].seed || JSON.stringify(snapshot(r))!==JSON.stringify(snapshot(extra[i])))
        throw Error('加购前同种子同路线的首次后期整备状态不同 · '+i);
    });
    for(const [label,runs] of [['原策略',baseline],['优先加购',extra]]){
      const stops=runs.flatMap(r=>r.preps);
      const services=[relaySector,2,finaleSector].map(area=>{
        const visits=stops.filter(s=>s.sector===area),eligible=visits.filter(s=>s.eligible);
        const paid=visits.filter(s=>s.paid);
        if(!eligible.length || paid.length!==(runs===extra?eligible.length:0))throw Error(label+'未覆盖可购整备 '+area);
        return planFor(area).name+(area===finaleSector?'兑换残响':'修理包')+' 购买/可买/抵达 '+[paid.length,eligible.length,visits.length].join('/')+
          (area===relaySector?' · 预购航标 '+visits.filter(s=>s.beacon).length+' 次':'');
      });
      const sum=f=>runs.reduce((n,r)=>n+f(r),0);
      lines.push('同种整备 · '+label+' · '+services.join(' · ')+' · 精炼 '+sum(r=>r.forges)+' 次 · 通关 '+
        sum(r=>Number(r.won))+'/'+runs.length+' · 近身有效 / 触发 '+sum(r=>r.bonus.hits)+'/'+sum(r=>r.close)+
        ' · 额外扣血 '+roundDamage(sum(r=>r.bonus.damage))+' · 当次击破 '+sum(r=>r.bonus.kills));
    }
  }
  return lines.join('\n');
}

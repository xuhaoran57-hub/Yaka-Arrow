// Usage: node tools/summarize-playtests.cjs [--as-of now|ISO8601] <JSON files or directories>
const fs=require('node:fs');
const path=require('node:path');
const {relicCosts,validRelicDoor,validRelicTrail,validEvolutionStats,validEvolutionTrail,supportEvolutionNames,validBattleOutcome}=require('./playtest-counts.js');
const {validSortieReport,evolutionNames,regionalNames,regionalAffixes,lockBossNames,newLockCounts,validLockCounts,validRefitBonus,validCloseBonus,validPrepOffer,validBeaconOrders,validCoreCounts,validTactics}=require('./playtest-counts.js');
const forkKinds=['战斗','精英','事件','商店','修理','挑战'];
const finaleNames={twins:'双弦扫荡',fork:'星群分裂',relay:'星印连锁',trace:'回声复奏',counter:'截频震荡',rhythm:'重奏蓄能',silent:'静海贯星'};
const refitNames=['连跳分裂','标记连爆','回程留痕','打断反击','双生交汇','连贯接箭'];
const rate=(n,d)=>n+'/'+d+(d?'（'+(n/d*100).toFixed(1)+'%）':'（暂无样本）');
function median(values){
  if(!values.length)return '—';
  const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
  return +(sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2).toFixed(2);
}

// Runs are already deduplicated, restricted to one build and sorted by actual launch.
// A saved battle still in progress can change its outcome on resume.
function actionReport(orderedRuns){
  const styles=new Map(Object.keys(finaleNames).map(id=>[id,{rooms:[],firstRooms:[],firstTimes:[],trips:0,used:0,hits:0,triggers:0,damage:0}]));
  let battles=0,measured=0,unfinished=0,active=0,effective=0,damage=0,kills=0,sweeps=0;
  let thirdActive=0,thirdEffective=0,casts=0,opportunities=0,shown=0,released=0,hit=0;
  for(const runs of orderedRuns)for(const [index,run] of runs.entries()){
    const formed=new Map(),used=new Set(),hitStyles=new Set();
    let lastMissing=0,clock=0;
    if(run.endedAt===null)unfinished++;
    for(const [i,d] of (run.doors??[]).entries()){
      for(const id of d.formed??[])if(!formed.has(id))formed.set(id,i+1);
      if(!d.battle)continue;
      const before=clock;clock+=d.battle.seconds;
      battles++;
      if(!d.combat){lastMissing=i+1;continue;}
      const c=d.combat,w=d.recallWindows;
      measured++;
      active+=c.active;effective+=c.effective;damage+=c.damage;kills+=c.kills;sweeps+=c.sweeps;
      if(index>=2){thirdActive+=c.active;thirdEffective+=c.effective;}
      if(w?.cue){
        casts+=w.casts;opportunities+=w.offered.multi;
        shown+=w.cue.shown;released+=w.cue.released;hit+=w.cue.hit;
      }
      for(const [id,n] of Object.entries(c.finals)){
        const style=styles.get(id);
        style.triggers++;style.damage+=n;used.add(id);
        if(n>0 && !hitStyles.has(id)){
          hitStyles.add(id);
          if(!run.doorsPartial && !lastMissing){
            style.firstRooms.push(i+1);
            if(d.battle.finalHits?.[id]!==undefined)style.firstTimes.push(before+d.battle.finalHits[id]);
          }
        }
      }
    }
    for(const [id,room] of formed)if(!run.doorsPartial){
      const style=styles.get(id);
      style.rooms.push(room);
      if(run.endedAt===null || lastMissing>room)continue;
      style.trips++;style.used+=Number(used.has(id));style.hits+=Number(hitStyles.has(id));
    }
  }
  const lines=['航次未结算 '+unfinished+' 趟（可续玩，不计为战败）',
    '操作明细覆盖 '+rate(measured,battles)+' · 仅统计已结束战斗，缺失不补零'];
  if(!measured)return lines;
  lines.push('主动收箭有效命中 '+rate(effective,active)+' · 每发至少一次直接伤害，双生合计一次',
    '第 3 局起有效命中 '+rate(thirdEffective,thirdActive)+' · 有效发数 / 主动收箭',
    '主动回程贡献 · 直伤 '+Number(damage.toFixed(2))+' · 击破 '+kills+' · 双穿加伤 '+sweeps+' 次',
    '双穿几何机会 '+rate(opportunities,casts)+' · 普通战斗中采样到回程可穿两敌的发数占比，关闭提示也统计',
    '双穿提示展示 '+rate(shown,casts)+' · 显示提示的发数 / 可获双穿加伤的战斗发箭数',
    '双穿提示时松手 '+rate(released,shown)+' · 提示仍在屏幕时主动召回',
    '提示松手后双穿 '+rate(hit,released)+' · 同一发实际触发双穿加伤');
  for(const [id,s] of styles){
    lines.push('终极 · '+finaleNames[id]+' · 已解锁 '+s.rooms.length+' 趟 · 中位舱位 '+median(s.rooms)+
      ' · 解锁后触发 '+rate(s.used,s.trips)+' · 造成伤害 '+rate(s.hits,s.trips)+
      ' · 累计触发 '+s.triggers+' 次 · 直伤 '+Number(s.damage.toFixed(2))+
      (s.firstRooms.length?' · 首次有效终极中位舱位 '+median(s.firstRooms)+'（'+s.firstRooms.length+' 趟）':'')+
      (s.firstTimes.length?' · 首次有效终极战斗用时中位 '+median(s.firstTimes)+' 秒（'+s.firstTimes.length+' 趟）':''));
  }
  return lines;
}

function doorReport(players){
  const kinds=new Map(forkKinds.map(kind=>[kind,{offered:0,picked:0}]));
  const sectors=new Map();
  const rooms=new Map(),bosses=new Map();
  const loadouts=new Map(),coreBalances=[],afterShopping=[];
  let shops=0,affordable=0,empty=0;
  const spending=new Map();
  let itemized=0,incomplete=0,unknown=0,transactions=0,spent=0;
  const tide={rooms:0,casts:0,offered:0,taken:0,hit:0};
  let detailed=0,partial=0,triples=0;
  for(const player of players.values())for(const run of player.runs.values()){
    if(!run.doors)continue;
    detailed++;if(run.doorsPartial)partial++;
    let lastPaidShop=null;
    for(const door of run.doors){
      const picked=door.options[door.chosen]?.kind;
      if(door.chosen!==null){
        if(!door.purchases)unknown++;
        else if(door.purchasesPartial)incomplete++;
        else itemized++;
        for(const item of door.purchases??[]){
          const label=item.source+' · '+item.kind;
          const total=spending.get(label)??{count:0,amount:0};
          total.count++;total.amount+=item.amount;
          spending.set(label,total);transactions++;spent+=item.amount;
        }
      }
      if(door.entryCrystals!==undefined && picked==='跃迁' && arrivalSector(run,door)==='内核')coreBalances.push(door.entryCrystals);
      if(door.shopAffordable!==undefined && door.after && door.entryCrystals!==undefined){
        shops++;
        const paid=door.purchases && !door.purchasesPartial?door.purchases.length>0:
          Boolean(door.purchases?.length) || door.after.crystals<0;
        if(door.shopAffordable){affordable++;if(!paid)empty++;}
        if(paid)lastPaidShop=door.entryCrystals+door.after.crystals;
      }
      if(door.room && door.bossBuild && door.battle){
        const setup=[run.silenceLevel==null?null:'静默 '+run.silenceLevel,(run.arrow??'未知')+'箭',run.form==null?null:'形态 '+run.form].filter(Boolean);
        const label=[door.room,...setup,[...door.bossBuild].sort().join('、')||'无模块'].join(' · ');
        const stats=loadouts.get(label)??{times:[],hurt:0,fights:0};
        stats.fights++;stats.hurt+=door.battle.hurt;
        if(door.battle.won)stats.times.push(door.battle.seconds);
        loadouts.set(label,stats);
      }
      const w=door.recallWindows;
      if(w){
        const name=w.sector+' · '+w.room,stats=rooms.get(name)??{casts:0,rooms:0,any:[0,0,0],near:[0,0,0],multi:[0,0,0]};
        stats.casts+=w.casts;stats.rooms++;
        for(const kind of ['any','near','multi']){
          stats[kind][0]+=w.offered[kind];stats[kind][1]+=w.taken[kind];stats[kind][2]+=w.hit[kind];
        }
        rooms.set(name,stats);
        if(w.tide){
          tide.rooms++;tide.casts+=w.casts;
          for(const kind of ['offered','taken','hit'])tide[kind]+=w.tide[kind];
        }
      }
      const mechanic=door.battle?.bossMechanic;
      if(mechanic){
        const label=mechanic.name+' · '+mechanic.action,stats=bosses.get(label)??{fights:0,triggered:0,repeat:0,total:0};
        stats.fights++;stats.triggered+=Number(mechanic.count>0);stats.repeat+=Number(mechanic.count>1);stats.total+=mechanic.count;
        bosses.set(label,stats);
      }
      if(door.options.length<2 || door.chosen===null)continue;
      if(door.options.length===3)triples++;
      const chosen=door.options[door.chosen];
      for(const kind of new Set(door.options.map(o=>o.kind))){
        if(!kinds.has(kind))kinds.set(kind,{offered:0,picked:0});
        const total=kinds.get(kind);
        total.offered++;if(kind===chosen.kind)total.picked++;
      }
      if(!door.options.some(o=>o.threat) || !door.options.some(o=>!o.threat))continue;
      if(!sectors.has(door.sector))sectors.set(door.sector,new Map());
      const groups=sectors.get(door.sector),route=chosen.threat?'进入威胁':'避开威胁';
      if(!groups.has(route))groups.set(route,{choices:0,battles:0,wins:0,hurt:0,seconds:0,settled:0,crystals:0,echoes:0,cards:0});
      const s=groups.get(route);
      s.choices++;
      if(door.battle){
        s.battles++;s.wins+=Number(door.battle.won);s.hurt+=door.battle.hurt;s.seconds+=door.battle.seconds;
      }
      if(door.after){
        s.settled++;s.crystals+=door.after.crystals;s.echoes+=door.after.echoes;s.cards+=door.after.gained.length;
      }
    }
    const last=run.doors.at(-1);
    if(run.endedAt!==null && lastPaidShop!==null && last?.after && last.entryCrystals!==undefined)
      afterShopping.push(last.entryCrystals+last.after.crystals-lastPaidShop);
  }
  const lines=['逐舱选门记录 '+detailed+' 趟（其中 '+partial+' 趟仅含续玩后记录）','分岔被选次数 / 该类门可选次数（含已选择三门 '+triples+' 次）'];
  for(const [kind,s] of kinds)lines.push('  '+kind+' '+rate(s.picked,s.offered));
  lines.push('可避开威胁的分岔 · 按星区与实际选择');
  if(!sectors.size)lines.push('  暂无样本');
  for(const [sector,groups] of sectors)for(const [route,s] of groups){
    const fight=s.battles?'，场均受击 '+(s.hurt/s.battles).toFixed(1)+' 次，耗时 '+(s.seconds/s.battles).toFixed(1)+' 秒':'';
    const reward=s.settled?'，舱均净晶币 '+(s.crystals/s.settled).toFixed(1)+'、残响 '+(s.echoes/s.settled).toFixed(1)+'、取得模块 '+(s.cards/s.settled).toFixed(1)+' 张':'';
    lines.push('  '+sector+' · '+route+' '+s.choices+' 次 · 战斗清场 '+rate(s.wins,s.battles)+fight+' · 已结算 '+s.settled+' 舱'+reward);
  }
  const answers=[...players.values()].map(p=>p.answer?.trim()).filter(Boolean);
  if(rooms.size){
    lines.push('逐舱收箭机会 · 出现 / 发箭、当场松手 / 出现、实际命中 / 当场松手（近身与双穿可重合）');
    for(const [name,stats] of rooms){
      lines.push('  '+name+' · '+stats.rooms+' 舱');
      for(const [kind,label] of [['any','任一'],['near','近身'],['multi','双穿']]){
        const [offered,taken,hit]=stats[kind];
        lines.push('    '+label+' '+rate(offered,stats.casts)+'、'+rate(taken,offered)+'、'+rate(hit,taken));
      }
    }
  }
  if(tide.rooms)lines.push('引潮星仪金线 · '+tide.rooms+' 舱 · 出现金线 / 发箭 '+rate(tide.offered,tide.casts)+
    ' · 提示时松手 / 出现金线 '+rate(tide.taken,tide.offered)+' · 成功反潮 / 提示时松手 '+rate(tide.hit,tide.taken));
  for(const [label,stats] of bosses){
    lines.push(label+' · 触发 '+rate(stats.triggered,stats.fights)+' 场，同场至少两次 '+stats.repeat+' 场，共 '+stats.total+' 次');
  }
  for(const [label,stats] of loadouts)lines.push(label+' · 击破 '+rate(stats.times.length,stats.fights)+
    ' · 击破用时中位 '+median(stats.times)+' 秒 · 场均受击 '+(stats.hurt/stats.fights).toFixed(1)+' 次');
  if(coreBalances.length || shops)lines.push('晶币 · 抵达内核 '+coreBalances.length+' 趟，入区余额中位 '+median(coreBalances)+
    ' · 已离店 '+shops+' 次，买得起模块却零消费 '+rate(empty,affordable)+
    ' · 末次消费离店至结算净增中位 '+median(afterShopping)+'（'+afterShopping.length+' 趟）');
  if(itemized || incomplete || unknown){
    lines.push('晶币消费明细 · 已记录 '+transactions+' 笔，合计 '+spent+' 晶币 · 完整 '+itemized+' 舱，仅续玩后 '+incomplete+' 舱，缺明细 '+unknown+' 舱');
    for(const [label,total] of spending)lines.push('  '+label+' '+total.count+' 笔 · '+total.amount+' 晶币');
  }
  lines.push('上一次选门的依据 · '+answers.length+' 人填写',...answers.map(s=>'  '+s.replace(/\s+/g,' ')));
  return lines;
}

const dayMs=86400000;
// A live collector observes the absence of a later submission too. For a manual
// file there is no such evidence unless the caller supplies an observation end.
function observation(sample,asOf,now){
  const {exportedAt,exportDay,collectedAt,utcOffsetMinutes}=sample;
  if(asOf && asOf.time<(collectedAt??exportedAt))throw Error('观察截止时间早于样本，请使用更晚的截止时间或对应时点的快照');
  const until=asOf?.time??now;
  // Count only time elapsed since receipt, without assuming synchronized clocks.
  const elapsed=collectedAt!=null?Math.max(0,until-collectedAt):asOf?until-exportedAt:0;
  const time=exportedAt+elapsed,offset=utcOffsetMinutes??asOf?.offset;
  // Older exports lack a timezone. Advance only by complete days if the caller
  // didn't supply an offset either. Don't use the reporting machine's local day.
  const date=offset==null?Date.parse(exportDay+'T00:00:00Z')+Math.floor(elapsed/dayMs)*dayMs:time+offset*60000;
  return {time,day:elapsed?new Date(date).toISOString().slice(0,10):exportDay,extended:elapsed>0};
}
// Retention follows the player across upgrades. Keep the denominator and all
// gameplay metrics in the build where the visit or defeat actually occurred.
function launchTime(row){
  if(row.launchedAt!==undefined)return row.launchedAt;
  // Before launch timestamps existed, only an unchosen launch door proves a base-only visit.
  const first=row.doors?.[0];
  if(row.endedAt===null && row.doors?.length===1 && first.chosen===null && first.options[0]?.kind==='出航')return null;
  return row.startedAt;
}
function playerActivity(samples,asOf,now){
  const activity=new Map();
  for(const sample of samples){
    let player=activity.get(sample.playerId);
    if(!player){
      player={days:new Set(),starts:new Map(),exportedAt:-1};
      activity.set(sample.playerId,player);
    }
    for(const day of sample.days)player.days.add(day);
    for(const row of sample.runs){
      const at=launchTime(row);
      if(at!==null)player.starts.set(row.id,at);
    }
    const observed=observation(sample,asOf,now);
    if(sample.exportedAt>player.exportedAt || (sample.exportedAt===player.exportedAt && observed.time>player.observed.time)){
      player.exportedAt=sample.exportedAt;
      player.observed=observed;
    }
  }
  return activity;
}
function summarize(samples,activity){
  const players=new Map();
  // A later export updates an unfinished run. A settled record always wins.
  for(const sample of [...samples].sort((a,b)=>a.exportedAt-b.exportedAt)){
    let player=players.get(sample.playerId);
    if(!player){
      player={runs:new Map(),training:new Map(),drills:new Map(),days:new Set(),activity:activity.get(sample.playerId)};
      players.set(sample.playerId,player);
    }
    for(const name of ['runs','training','drills']){
      for(const row of sample[name]??[]){
        if(player[name].get(row.id)?.endedAt==null)player[name].set(row.id,row);
      }
    }
    for(const day of sample.days)player.days.add(day);
    if(sample.answer!==undefined){player.answer=sample.answer;player.agreement=sample.agreement;}
  }
  const lessons=['连跳','召回','回程穿靶','侧移躲弹'].map(name=>({name,seen:0,done:0,ms:0,retries:0,skips:0,open:0}));
  let runs=0,baseOnly=0,estimated=0,trained=0,offered=0,active=0,passive=0,system=0;
  const launched=[],activeRates=[];
  let restarts=0,losses=0,restartPending=0,returns=0,eligibleDays=0,dayPending=0;
  let gold=0,bossArrivals=0,dualPicked=0,dualAvailable=0,threatTaken=0,threatOffered=0;
  for(const player of players.values()){
    const intro=[...player.training.values()].filter(t=>!t.practice).sort((a,b)=>a.startedAt-b.startedAt)[0];
    if(intro){offered++;if(intro.result==='completed')trained++;}
    intro?.steps?.forEach((step,i)=>{
      const row=lessons[i];row.seen++;row.retries+=step.retries;
      if(step.passed){row.done++;row.ms+=step.ms;}
      else if(intro.result==='skipped')row.skips++;
      else row.open++;
    });
    for(const [id,row] of player.runs){
      if(launchTime(row)===null){player.runs.delete(id);baseOnly++;}
      else if(row.launchedAt===undefined)estimated++;
    }
    const ordered=[...player.runs.values()].sort((a,b)=>launchTime(a)-launchTime(b) || a.id.localeCompare(b.id));
    if(ordered.length)launched.push(ordered);
    runs+=ordered.length;
    let manual=0,early=0;
    for(const row of ordered.slice(2)){
      active+=row.recalls.active;passive+=row.recalls.passive;system+=row.recalls.system;
      early+=row.recalls.active;manual+=row.recalls.active+row.recalls.passive;
    }
    if(manual)activeRates.push(100*early/manual);
    const {observed,days}=player.activity,starts=[...player.activity.starts];
    for(const row of ordered){
      if(row.choices){
        const c=row.choices;
        if(c.legendBeforeBoss!==null){bossArrivals++;if(c.legendBeforeBoss)gold++;}
        dualPicked+=c.dualPicked;dualAvailable+=c.dualAvailable;threatTaken+=c.threatTaken;threatOffered+=c.threatOffered;
      }
      if(row.won!==false)continue;
      const restarted=starts.some(([id,at])=>id!==row.id && at>=row.endedAt && at-row.endedAt<=30000);
      if(restarted){restarts++;losses++;}
      else if(observed.time-row.endedAt>=30000)losses++;
      else restartPending++;
    }
    const first=[...player.days].sort()[0];
    if(first){
      const next=new Date(Date.parse(first+'T00:00:00Z')+86400000).toISOString().slice(0,10);
      if(days.has(next)){returns++;eligibleDays++;}
      else if(observed.day>next)eligibleDays++;
      else dayPending++;
    }
  }
  return ['试玩者 '+players.size+' 人 · 航次 '+runs+' 趟',
    '仅到中转舱 '+baseOnly+' 趟（不计航次） · 按旧版创建时间估算出航 '+estimated+' 趟',
    '实际出航人数 '+rate(launched.length,players.size)+' · 按试玩编号去重',
    '到达第 3 局 '+rate(launched.filter(r=>r.length>=3).length,launched.length)+' · 同版本已出航玩家',
    '首次引导训练完成 '+rate(trained,offered),
    ...lessons.filter(s=>s.seen).map(s=>'首训步骤 · '+s.name+' '+rate(s.done,s.seen)+' · 重试 '+s.retries+
      ' · 跳过 '+s.skips+' · 未结束 '+s.open+' · 通过平均用时 '+(s.done?(s.ms/s.done/1000).toFixed(1)+' 秒':'暂无')),
    '第 3 局起主动收箭 '+rate(active,active+passive)+' · 另有系统收箭 '+system+' 次（主动指可续跳、可继续去程或被夹持时手动召回）',
    '按人统计 · 第 3 局起有手动收箭 '+activeRates.length+' 人 · 个人主动收箭率中位 '+(activeRates.length?median(activeRates)+'%':'暂无'),
    '战败后 30 秒内重开 '+rate(restarts,losses)+' · 观察未满 30 秒 '+restartPending+' 趟',
    '次日回访 '+rate(returns,eligibleDays)+' · 观察未满次日 '+dayPending+' 人',
    '观察截止 · '+[...players.values()].filter(p=>p.activity.observed.extended).length+' 人按收集截止时间延长观察，其余截至本机导出',
    '抵达外环首领前见过传说 '+rate(gold,bossArrivals),
    '双频可选时选取 '+rate(dualPicked,dualAvailable)+' · 威胁可避开时进入 '+rate(threatTaken,threatOffered),
    ...durationReport(launched,samples[0]?.simulated),...actionReport(launched),...refitReport(launched),...growthReport(launched),...masteryReport(launched),...relicReport(launched),...lockReport(launched),...regionalReport(launched),...innerReport(launched),...tacticsReport(launched),
    ...betaReport(players),...doorReport(players)].join('\n');
}

function durationReport(orderedRuns,simulated){
  const settled=orderedRuns.flat().filter(r=>r.bossRulesVersion>=25 && r.won!==null);
  if(!settled.length)return [];
  if(simulated)return ['航次用时 · 模拟 '+settled.length+' 趟，前台时长不参与统计'];
  const lines=[];
  const combatTime=r=>(r.doors??[]).reduce((sum,d)=>sum+(d.battle?.seconds??0),0);
  // The run clock rounds to whole seconds and each of at most 35 battles to 0.01 s.
  const measured=settled.filter(r=>r.activeSeconds>0);
  const runs=measured.filter(r=>r.activeSeconds+1>=combatTime(r));
  if(measured.length<settled.length || runs.length<measured.length)
    lines.push('航次用时 · 待核验 '+(settled.length-runs.length)+' 趟 · 缺有效前台用时 '+(settled.length-measured.length)+
      ' · 前台短于战斗 '+(measured.length-runs.length)+' · 不计入时长中位数');
  for(const [name,test] of [['直达',r=>r.completed && r.doors?.length===34 && !r.doorsPartial],
    ['守卫',r=>r.completed && r.doors?.length===35 && !r.doorsPartial],['战败',r=>!r.won]]){
    const rows=runs.filter(test);
    if(!rows.length)continue;
    lines.push('航次用时 · '+name+' '+rows.length+' 趟 · 前台中位 '+median(rows.map(r=>r.activeSeconds))+' 秒');
    if(name==='战败')continue;
    const battles=rows.map(r=>r.doors.filter(d=>d.battle).map(d=>d.battle));
    lines.push('战斗用时 · '+name+' · 每航次中位 '+median(rows.map(combatTime))+' 秒 · 前台减战斗中位 '+
      median(rows.map(r=>Math.max(0,r.activeSeconds-combatTime(r))))+' 秒');
    const times=new Map();
    for(const b of battles.flat())if(b.sortie){
      const id=b.sortie.mission;
      if(!times.has(id))times.set(id,[]);
      times.get(id).push(b.seconds);
    }
    for(const [id,t] of times)lines.push('任务用时 · '+name+' · '+id+' '+t.length+' 战 · 中位 '+median(t)+' 秒');
  }
  return lines;
}

// Warp choices are logged at the departure door, before the sector changes.
function arrivalSector(run,d){
  if(d.chosen===null)return null;
  if(d.options[d.chosen]?.kind!=='跃迁')return d.sector;
  if(d.sector==='外环')return '船坞';
  if(d.sector==='船坞')return run.bossRulesVersion>=25?'中继站':'内核';
  if(d.sector==='中继站' && run.bossRulesVersion>=25)return '内核';
  return d.sector==='内核'?'终局':null;
}
function finalPrepDoor(d){
  const kind=d.options[d.chosen]?.kind;
  return (d.sector==='内核' && kind==='跃迁' && d.room==='终局整备') ||
    (d.sector==='终局' && kind==='整备');
}
function innerPrepDoor(d){
  return d.sector==='内核' && d.options[d.chosen]?.kind==='整备';
}
function relayPrepDoor(d){
  return d.sector==='中继站' && d.options[d.chosen]?.kind==='整备';
}
function prepReport(orderedRuns){
  const services=['中继站','内核','终局'].map(area=>({area,kind:area==='终局'?'兑换残响':'修理包',cost:area==='终局'?10:4,arrived:0,left:0,bought:0,
    known:0,full:0,short:0,eligible:0,taken:0,opening:[],forged:[],forgeFirst:0,stillEligible:0,afterForge:0}));
  const [relay,repair,trade]=services;
  let beacons=0,beaconKnown=0,beaconEligible=0,beaconTaken=0;
  for(const runs of orderedRuns)for(const run of runs){
    if(!(run.bossRulesVersion>=23))continue;
    for(const d of run.doors??[]){
      const s=innerPrepDoor(d)?repair:finalPrepDoor(d)?trade:run.bossRulesVersion>=25 && relayPrepDoor(d)?relay:null;
      if(!s)continue;
      s.arrived++;
      if(!d.after || !d.purchases || d.purchasesPartial)continue;
      s.left++;
      const paid=d.purchases.findIndex(p=>p.source==='整备' && p.kind===s.kind);
      s.bought+=Number(paid>=0);
      if(s===relay){
        const ordered=d.purchases.some(p=>p.kind==='预购航标');
        if(ordered)beacons++;
        if(d.prepOffer?.beacon!==undefined){
          beaconKnown++;
          if(d.prepOffer.beacon)beaconEligible++;
          if(ordered)beaconTaken++;
        }
      }
      if(!d.prepOffer)continue;
      s.known++;
      const {balance,missing}=d.prepOffer,full=s!==trade && !missing;
      s.opening.push(balance);
      // Full health and insufficient balance are mutually exclusive reasons here.
      if(full)s.full++;
      else if(balance<s.cost)s.short++;
      else s.eligible++;
      if(paid>=0)s.taken++;
      const forge=d.purchases.findIndex(p=>p.source==='整备' && p.kind==='精炼');
      if(forge<0)continue;
      const remaining=d.purchases[forge].balance;
      s.forged.push(remaining);
      if(paid>=0 && paid<forge)continue;
      s.forgeFirst++;
      if(!full && remaining>=s.cost)s.stillEligible++;
      if(paid>forge)s.afterForge++;
    }
  }
  const total=relay.left+repair.left+trade.left;
  const lines=total?['后期整备 · 已离舱 '+total+' 次'+(relay.arrived?' · 中继站修理包 '+relay.bought+' 次':'')+
    ' · 内核修理包 '+repair.bought+' 次 · 终局兑换残响 '+trade.bought+' 次']:[];
  if(relay.arrived)lines.push('整备明细 · 中继站预购航标 · 已购 '+beacons+' 次 · 首次可购状态缺失 '+(relay.left-beaconKnown)+
    ' · 实买 / 首次可买 '+rate(beaconTaken,beaconEligible));
  for(const s of services)if(s.arrived){
    lines.push('整备明细 · '+s.area+s.kind+' · 到达 '+s.arrived+' · 已离舱且账本完整 '+s.left+
      ' · 未离舱或账本不全 '+(s.arrived-s.left)+' · 缺首次展示 '+(s.left-s.known)+
      ' · 已知 '+s.known+(s!==trade?' · 满血 '+s.full:'')+' · 余额不足 '+s.short+
      ' · 实买 / 首次可买 '+rate(s.taken,s.eligible)+' · 首次余额中位 '+median(s.opening)+
      ' · 精炼后余额中位 '+median(s.forged)+'（'+s.forged.length+' 次） · 先精炼 '+s.forgeFirst+
      ' · 其后实买 / 仍可买 '+rate(s.afterForge,s.stillEligible));
  }
  return lines;
}
function bossResponseGroup(name,d){
  const b=d.battle;
  if(name==='终曲指挥机'){
    const roots=d.bossBuild && ['跃频','标频','截频'].filter(k=>d.bossBuild.includes(k));
    const build=roots?roots.join('＋')||'无基础频段':'构筑未知';
    const n=b.tactics.answers;
    return build+' · 有效回送 '+(!n?'0 次':n<5?'1–4 次':'至少 5 次');
  }
  if(name==='引潮星仪' || name==='落锤吊机'){
    if(b.bossMechanic?.name!==name)return '反制未知';
    return b.bossMechanic.count?'已反制':'未反制';
  }
}
function tacticsReport(orderedRuns){
  const progress={active:0,saved:0,settled:0,replaced:0};
  const forecast={spent:0,module:0,compass:0,legacy:0,gift:0,merge:0,same:0,route:0,band:0,threat:0};
  const blocked=[0,0,0,0],continued=[0,0],wait=[],pending=[];
  const bosses=new Map(),pairs=new Map(),deaths=new Map();
  const affix=name=>({静默:'断链',共鸣:'遗盾'}[name]??name);
  let people=0,longPlayers=0,relay=0,inner=0,final=0,runs=0,leaves=0,resumes=0,doors=0,fights=0;
  let calls=0,shields=0,seals=0,cuts=0,sealed=0,open=0;
  let close=0,active=0,normal=0;
  const bonus={known:0,triggers:0,hits:0,damage:0,kills:0},responses=new Map();
  for(const player of orderedRuns){
    const current=player.filter(r=>r.bossRulesVersion>=22);
    if(!current.length)continue;
    people++;
    const met=new Set(),sectors=new Set();
    for(const run of current){
      const a=run.activity;
      if(a){
        runs++;progress[a.state]++;leaves+=a.leaves;resumes+=a.resumes;
        if(a.stage==='door' && a.state==='active')open++;
      }
      for(const d of run.doors??[]){
        if(d.chosen!==null){
          sectors.add(d.sector);
          sectors.add(arrivalSector(run,d));
        }
        if(d.forecast){
          forecast[d.forecast==='module' && run.bossRulesVersion>=28?'legacy':d.forecast]++;
          if(d.detail)forecast[d.detail]++;
        }
        if(d.wait!==undefined){
          doors++;
          (d.chosen===null?pending:wait).push(d.wait);
        }
        const b=d.battle,c=b?.tactics,option=d.options[d.chosen];
        if(run.bossRulesVersion>=23 && b && d.combat?.closeReturns!==undefined){
          normal++;close+=d.combat.closeReturns;active+=d.combat.active;
          if(d.combat.closeBonus){
            bonus.known++;bonus.triggers+=d.combat.closeReturns;
            for(const k of ['hits','damage','kills'])bonus[k]+=d.combat.closeBonus[k];
          }
        }
        const name=option?.kind==='首领'?(d.room || b?.bossMechanic?.name):null;
        const first=name && !met.has(name);
        if(name)met.add(name);
        if(!c)continue;
        fights++;
        c.blocked.forEach((v,i)=>blocked[i]+=v);
        c.continued.forEach((v,i)=>continued[i]+=v);
        calls+=c.calls;shields+=c.shields;cuts+=c.cuts;seals+=c.seals;sealed+=Number(c.seals>0);
        if(!b.won && b.fatal){
          const key=(d.room??d.sector)+' · '+b.fatal;
          deaths.set(key,(deaths.get(key)??0)+1);
        }
        if(b.core?.extra){
          const key=[b.core.affix,b.core.extra].map(affix).sort().join('＋');
          const row=pairs.get(key)??{n:0,hurt:0,calls:0,shields:0,support:0,escorts:0};
          row.n++;row.hurt+=Number(b.hurt>0);
          for(const k of ['calls','shields','support','escorts'])row[k]+=c[k];
          pairs.set(key,row);
        }
        if(!name)continue;
        const key=name+' · '+(first?'首遇':'再战');
        const response=bossResponseGroup(name,d);
        if(response){
          const label=key+' · '+response;
          const group=responses.get(label)??{n:0,wins:[],slow:0,fast:0};
          group.n++;
          if(b.won){
            group.wins.push(b.seconds);
            if(b.seconds>=60)group.slow++;
            if(b.seconds<10)group.fast++;
          }
          responses.set(label,group);
        }
        const row=bosses.get(key)??{n:0,won:[],attacks:0,windows:0,replies:0,quiet:0,engines:0,wagons:0,couplers:0,
          breach:0,closed:0,answers:0,slow:0};
        row.n++;
        for(const k of ['attacks','windows','engines','wagons','couplers','breach','closed','answers'])row[k]+=c[k];
        const replies=b.bossMechanic?.count??c.bossCuts;
        row.replies+=replies;
        if(b.won){
          row.won.push(b.seconds);
          if(!c.attacks && !replies)row.quiet++;
          if(b.seconds>=60)row.slow++;
        }
        bosses.set(key,row);
      }
    }
    if(current.some(r=>r.bossRulesVersion>=25)){
      longPlayers++;
      if(sectors.has('中继站'))relay++;
    }
    if(sectors.has('内核'))inner++;
    if(sectors.has('终局'))final++;
  }
  const lines=[];
  if(normal)lines.push('近身收箭 · '+normal+' 场普通战 · 触发加伤 / 主动收箭 '+rate(close,active));
  if(normal)lines.push('近身收益 · 明细 '+bonus.known+' 战 · 缺明细 '+(normal-bonus.known)+' 战'+
    (bonus.known?' · 有效 / 触发 '+rate(bonus.hits,bonus.triggers)+' · 实际多扣血 '+Number(bonus.damage.toFixed(2))+
      ' · 因加伤当次击破 '+bonus.kills+' 次':''));
  lines.push(...prepReport(orderedRuns));
  if(people)lines.push('抵达人数 · 内核 '+rate(inner,people)+' · 终局 '+rate(final,people)+
    (longPlayers?' · 中继站 '+rate(relay,longPlayers):'')+' · 按同版出航玩家去重');
  if(runs)lines.push('航次去向 · '+runs+' 趟 · 已结算 '+progress.settled+' · 保存返回 '+progress.saved+
    ' · 被新航次替换 '+progress.replaced+' · 进行中 '+progress.active+'（其中门前 '+open+'） · 累计保存返回 '+leaves+' 次 · 读档 '+resumes+' 次');
  if(doors || Object.values(forecast).some(Boolean))lines.push('探路 · 航标消耗 '+forecast.spent+' 次 · 模块 '+forecast.module+' 次 · 星图罗盘 '+forecast.compass+' 次 · 旧版未区分 '+forecast.legacy+' 次 · 免费探路 '+forecast.gift+
    ' 次 · 汇合 '+forecast.merge+' 处 · 同类 '+forecast.same+' 处 · 可区分舱型 / 倾向 / 威胁 '+[forecast.route,forecast.band,forecast.threat].join('/')+
    ' · 已选分岔 '+wait.length+' 处（中位 '+median(wait)+' 秒） · 未选 '+pending.length+' 处（最后记录中位 '+median(pending)+' 秒）');
  if(fights){
    lines.push('断链 · '+fights+' 战 · 实际阻断（精英 / 中央场 / 信标 / 核心） '+blocked.join('/')+
      ' · 暂停期间续跳（精英 / 中央场） '+continued.join('/'));
    lines.push('实战触发 · 召集 '+calls+' 批 · 遗盾 '+shields+' 架次 · 截频打断 '+cuts+' 次 · 标频＋截频 '+seals+' 次（'+sealed+' 战）');
  }
  for(const [key,r] of pairs)lines.push('超载协同 · '+key+' · '+r.n+' 战 · 受击 '+rate(r.hurt,r.n)+' · 召集 '+r.calls+
    ' 批 · 支援射击 '+r.support+' 次 · 遗盾 '+r.shields+' 架次 · 加速护卫 '+r.escorts+' 架');
  for(const [key,r] of bosses)lines.push('首领交锋 · '+key+' · 胜场 '+rate(r.won.length,r.n)+' · 胜局中位 '+median(r.won)+
    ' 秒 · 至少 60 秒 '+r.slow+' 胜 · 未出招且未反制 '+r.quiet+' 胜 · 出招 '+r.attacks+' 次 · 主反制机会 '+r.windows+
    ' 次 · 成功操作 '+r.replies+' 次 · 破绽内 / 外伤害 '+Number(r.breach.toFixed(2))+' / '+Number(r.closed.toFixed(2))+
    (key.startsWith('断环列车')?' · 机车 / 供电车 / 接头 '+[r.engines,r.wagons,r.couplers].join('/'):'')+
    (key.startsWith('终曲指挥机')?' · 有效回送 '+r.answers+' 次':''));
  for(const [key,r] of responses)lines.push('首领反制 · '+key+' · 胜场 '+rate(r.wins.length,r.n)+
    ' · 胜局中位 '+median(r.wins)+' 秒 · '+(key.startsWith('终曲指挥机')?'至少 60 秒 '+rate(r.slow,r.wins.length):
      '低于 10 秒 '+rate(r.fast,r.wins.length)));
  for(const [key,count] of [...deaths].sort((a,b)=>b[1]-a[1]).slice(0,8))lines.push('战败来源 · '+key+' · '+count+' 战');
  return lines;
}

function regionalReport(orderedRuns){
  const rows=new Map();
  const count=(label,d,index)=>{
    const r=rows.get(label)??{shown:0,waiting:0,entered:0,active:0,wins:0,clean:0,seconds:[]};
    rows.set(label,r);
    r.shown++;
    if(d.chosen===null){r.waiting++;return;}
    if(d.chosen!==index)return;
    r.entered++;
    if(!d.battle){r.active++;return;}
    r.seconds.push(d.battle.seconds);
    if(d.battle.won){
      r.wins++;
      if(!d.battle.hurt)r.clean++;
    }
  };
  for(const runs of orderedRuns)for(const run of runs){
    if(!(run.bossRulesVersion>=24))continue;
    for(const d of run.doors??[])d.options.forEach((o,i)=>{
      if(o.formation)count('区域编队 · '+d.sector+' · '+o.formation,d,i);
      if(o.affix && regionalAffixes.some(pool=>pool.includes(o.affix)))count('区域词缀 · '+d.sector+' · '+o.affix,d,i);
      if(o.special==='终局守卫')count('终局守卫 · 可选战斗',d,i);
    });
  }
  return [...rows].map(([label,r])=>label+' · 出现 '+r.shown+' 次 · 待选 '+r.waiting+
    ' · 跳过 '+(r.shown-r.waiting-r.entered)+' · 进入 '+rate(r.entered,r.shown-r.waiting)+
    ' · 未结算 '+r.active+' 战 · 胜场 '+rate(r.wins,r.seconds.length)+' · 无伤通关 '+rate(r.clean,r.seconds.length)+
    ' · 用时中位 '+median(r.seconds)+' 秒');
}
function innerPressureReport(orderedRuns){
  const groups=new Map(),sources=new Map();
  let battles=0,known=0;
  function add(label,rows,lost,fatal){
    const g=groups.get(label)??{n:0,lost:0,contacts:0,damage:0,blocks:0,restored:0,fatal:0};
    g.n++;g.lost+=Number(lost);
    if(lost && fatal?.endsWith(' · 接触'))g.fatal++;
    for(const row of rows)for(const key of ['contacts','damage','blocks','restored'])g[key]+=row[key];
    groups.set(label,g);
  }
  for(const run of orderedRuns.flat()){
    if(!(run.bossRulesVersion>=25))continue;
    for(const d of run.doors??[]){
      const b=d.battle,s=b?.sortie;
      if(!b || arrivalSector(run,d)!=='内核' || d.options[d.chosen]?.kind==='首领')continue;
      battles++;
      if(!s?.pressure)continue;
      known++;
      const rows=s.pressure,hp=rows[0].hp;
      add('入战体力 '+(hp<=3?'1–3':hp<=6?'4–6':'7 及以上'),rows,!b.won,b.fatal);
      add('进化 '+([...s.evolutions].sort().join('＋')||'无')+' · 融合 '+(s.fusion??'无'),rows,!b.won,b.fatal);
      for(const [i,row] of rows.entries())add('第 '+(i+1)+' 波',[row],!b.won && i===rows.length-1,b.fatal);
      if(!b.won){
        const key=(d.room??'未知舱室')+' · 第 '+rows.length+' 波 · '+(b.fatal??'原因未知');
        sources.set(key,(sources.get(key)??0)+1);
      }
    }
  }
  if(!battles)return [];
  const lines=['内核近身 · 非首领战明细 '+rate(known,battles)+' · 各组分别统计，波内回盾不含换波补盾'];
  for(const [label,g] of groups)lines.push('内核近身 · '+label+' · 战败 '+rate(g.lost,g.n)+' · 接触致命 '+g.fatal+
    ' · 接触扣血 '+g.damage+' 点 / '+g.contacts+' 次 · 护盾抵挡 '+g.blocks+' 次 · 波内回盾 '+g.restored+' 层');
  for(const [key,n] of [...sources].sort((a,b)=>b[1]-a[1]))lines.push('内核近身 · '+key+' · 战败 '+n+' 次');
  return lines;
}
function innerReport(orderedRuns){
  const rows=new Map(),salvos=new Map();
  let offered=0,taken=0,pending=0;
  for(const runs of orderedRuns)for(const run of runs){
    if(!(run.bossRulesVersion>=21))continue;
    for(const door of run.doors??[]){
      if(door.chosen!==null && door.options.some(o=>o.overload)){
        offered++;if(door.options[door.chosen].overload)taken++;
      }
      if(door.pendingSalvo)pending++;
      const c=door.battle?.core;
      if(!c)continue;
      if(c.plan==='双发齐射'){
        const outcome=c.broken?'提前解除':c.specials?'已齐射':'未解除且未开火';
        const g=salvos.get(outcome)??{n:0,hurt:0,lost:0,known:0,hit:0,hits:0,damage:0,fatal:0};
        g.n++;g.hurt+=Number(door.battle.hurt>0);g.lost+=Number(!door.battle.won);
        if(c.salvo){
          g.known++;g.hit+=Number(c.salvo.hits>0);g.hits+=c.salvo.hits;
          g.damage+=c.salvo.damage;g.fatal+=Number(c.salvo.fatal);
        }
        salvos.set(outcome,g);
      }
      const key=(c.extra?'超载精英':c.affix?'精英':'普通')+' · '+c.plan;
      const s=rows.get(key)??{n:0,clean:0,won:0,active:0,side:0,links:0,broken:0,casts:0,cuts:0,fired:0,first:0,specials:0,durations:[]};
      s.n++;s.clean+=Number(!door.battle.hurt);s.won+=Number(door.battle.won);
      if(door.battle.won)s.durations.push(door.battle.seconds);
      s.active+=Number(c.fired>0);s.side+=Number(c.sideFired>0);s.first+=c.first??0;
      for(const k of ['casts','cuts','fired','links','broken','specials'])s[k]+=c[k];
      rows.set(key,s);
    }
  }
  const lines=innerPressureReport(orderedRuns);
  if(offered)lines.push('内核超载精英 · 有选择时进入 '+rate(taken,offered));
  if(pending || salvos.size)lines.push('双发齐射 · 未结算记录 '+pending+' 战');
  for(const [label,g] of salvos)lines.push('双发齐射 · '+label+' · 整场受击 '+rate(g.hurt,g.n)+
    ' · 战败 '+rate(g.lost,g.n)+(label==='已齐射'?' · 缺弹丸明细 '+(g.n-g.known)+' 战'+
      (g.known?' · 齐射直接扣血战 '+rate(g.hit,g.known)+' · 命中 '+g.hits+' 次 · 实扣 '+g.damage+' · 致命 '+g.fatal+' 战':''):''));
  for(const [key,s] of rows)lines.push('内核 · '+key+' · '+s.n+' 战 · 获胜 '+rate(s.won,s.n)+
    ' · 无伤 '+rate(s.clean,s.n)+' · 敌方成功出招 '+rate(s.active,s.n)+' · 援军出招 '+rate(s.side,s.n)+
    ' · 蓄力 '+s.casts+' 次 · 出招 '+s.fired+' 次 · 特殊出招 '+s.specials+' 次 · 打断 '+s.cuts+' 次'+
    (s.won?' · 胜局中位 '+median(s.durations)+' 秒':'')+
    (s.active?' · 首次出招平均 '+(s.first/s.active).toFixed(2)+' 秒':'')+
    (s.links?' · 解除连线 '+rate(s.broken,s.links):''));
  return lines;
}
function lockReport(orderedRuns){
  const bosses=new Map();
  for(const runs of orderedRuns)for(const run of runs){
    if(!(run.bossRulesVersion>=17))continue;
    for(const door of run.doors??[]){
      if(!door.battle || door.options[door.chosen]?.kind!=='首领')continue;
      const mechanic=door.battle.bossMechanic,name=mechanic?.name??door.room;
      if(!lockBossNames.includes(name))continue;
      const row=bosses.get(name)??{known:0,unknown:0,counts:newLockCounts()};
      bosses.set(name,row);
      if(!mechanic?.locks){row.unknown++;continue;}
      row.known++;
      for(const key of Object.keys(row.counts))row.counts[key]+=mechanic.locks[key];
    }
  }
  return [...bosses].map(([name,{known,unknown,counts:c}])=>
    '定点反击 · '+name+' · 有明细 '+known+' 战 · 未知 '+unknown+' 战'+(known?
    ' · 锁定 '+c.total+' 次 · 首次结果（出圈 '+c.escaped+'，破绽 '+c.breach+'，换相 '+c.phase+'，停火 '+c.expired+
    '，扣血 '+c.hit+'，无敌抵消 '+c.blocked+'，战斗结束 '+c.ended+'） · 后续反击扣血 '+rate(c.repeatHits,c.repeats)+
    ' · 累计反击扣血 '+c.damage:''));
}

// Take the very first battle after installation, never the next measurable one.
function recordFirstRefit(groups,run,source,at){
  const label=run.refit+' · '+source;
  const row=groups.get(label)??{idle:0,empty:0,paid:0,open:0,missing:0,legacy:{idle:0,empty:0,paid:0}};
  groups.set(label,row);
  if(run.doorsPartial || at<0){row.missing++;return;}
  const battle=run.doors.slice(at+1).find(d=>d.battle)?.battle;
  if(!battle){row.open++;return;}
  const stats=battle.refitStats;
  const needBonus=run.bossRulesVersion>=18 && ['连跳分裂','标记连爆'].includes(run.refit);
  if(battle.refitUses===undefined || !stats?.impact){row.missing++;return;}
  if(needBonus && !stats.bonus){
    row.missing++;
    row.legacy[stats.impact.effective?'paid':battle.refitUses?'empty':'idle']++;
    return;
  }
  if(stats.impact.effective || stats.bonus?.damage)row.paid++;
  else if(battle.refitUses || stats.bonus?.hits)row.empty++;
  else row.idle++;
}

// A choice, a panel view and a purchase are independent events. Accumulate
// simulation time from installation, excluding travel, menus and pauses.
function refitReport(orderedRuns){
  const byName=new Map(),choices=new Map(),times=[],firstGroups=new Map();
  let firstSeen=0,firstUsed=0,coreRuns=0,enhanced=0,awake=0;
  let eligible=0,shown=0,skips=0,claimed=0,prepaid=0,early=0,observed=0,incomplete=0;
  for(const runs of orderedRuns)for(const row of runs){
    const doors=row.doors??[];
    const boss=doors.findIndex(d=>d.sector==='外环' && d.options[d.chosen]?.kind==='首领' && d.battle?.won);
    const purchase=doors.findIndex(d=>d.purchases?.some(p=>p.kind==='改装·'+row.refit));
    const panel=doors[boss]?.freeRefit;
    const gift=panel?.choice && panel.choice!=='跳过';
    if(row.bossRulesVersion>=12 && boss>=0){
      if(purchase>=0 && purchase<boss)prepaid++;
      else if(!panel && (row.doorsPartial || doors.slice(0,boss).some(d=>!d.purchases || d.purchasesPartial)))incomplete++;
      else eligible++;
    }
    if(panel){
      shown++;
      if(panel.choice==='跳过')skips++;
      if(gift)claimed++;
      for(const name of panel.offered){
        const c=choices.get(name)??{shown:0,picks:0};
        c.shown++;c.picks+=Number(panel.choice===name);choices.set(name,c);
      }
    }
    if(!row.refit)continue;
    recordFirstRefit(firstGroups,row,gift?'免费':purchase>=0?'付费':'来源未明',gift?boss:purchase);
    const r=byName.get(row.refit)??{paid:0,free:0,unknown:0,rooms:0,triggers:0,measured:0,damage:0,blocks:0,marks:0};
    if(gift)r.free++;
    else if(purchase>=0 || row.bossRulesVersion<12)r.paid++;
    else r.unknown++;
    for(const {battle:b} of doors){
      if(b?.refitUses===undefined)continue;
      r.rooms++;r.triggers+=b.refitUses;
      if(!b.refitStats)continue;
      r.measured++;r.damage+=b.refitStats.damage;r.blocks+=b.refitStats.blocks;r.marks+=b.refitStats.marks;
    }
    byName.set(row.refit,r);
    if(row.bossRulesVersion>=13 && !row.doorsPartial){
      const rank=doors.find(d=>arrivalSector(row,d)==='内核' && d.battle)?.battle.refitStats?.rank;
      if(rank!==undefined){coreRuns++;enhanced+=Number(rank>=2);awake+=Number(rank===3);}
    }
    if(!gift || row.doorsPartial)continue;
    const after=doors.slice(boss+1).map(d=>d.battle).filter(Boolean);
    if(after[0]?.refitUses!==undefined){firstSeen++;firstUsed+=Number(after[0].refitUses>0);}
    if(after.length>=2 && after.slice(0,2).every(b=>b.refitUses!==undefined)){
      observed++;early+=Number(after[0].refitUses>0 || after[1].refitUses>0);
    }
    let elapsed=0;
    for(const b of after){
      if(!b.refitStats)break;
      if(b.refitStats.first!==null){times.push(elapsed+b.refitStats.first);break;}
      elapsed+=b.seconds;
    }
  }
  const lines=[];
  if(eligible || shown || prepaid || incomplete){
    lines.push('免费改装展示 '+rate(shown,eligible)+' · 提前购买 '+prepaid+' 趟 · 来源明细不足 '+incomplete+' 趟',
      '免费改装领取 '+rate(claimed,shown)+' · 跳过 '+skips+' 趟 · 未选择 '+(shown-claimed-skips)+' 趟',
      '免费改装首战触发 '+rate(firstUsed,firstSeen)+' · 不足一战或明细不全 '+(claimed-firstSeen)+' 趟',
      '免费改装前两战触发 '+rate(early,observed)+' · 不足两战或明细不全 '+(claimed-observed)+' 趟',
      '免费改装首次触发 · 战斗用时中位 '+(times.length?median(times)+' 秒':'暂无')+' · 有完整计时 '+times.length+' 趟');
    for(const [name,c] of choices)lines.push('免费选项 · '+name+' · 展示后被选 '+rate(c.picks,c.shown));
  }
  if(coreRuns)lines.push('内核首战已强化 '+rate(enhanced,coreRuns),'内核首战已觉醒 '+rate(awake,coreRuns));
  for(const [label,c] of firstGroups){
    const total=c.idle+c.empty+c.paid;
    lines.push('首战对照 · '+label+' · 完整 '+total+' 趟'+(total?' · 未触发 '+c.idle+' · 触发未计收益 '+c.empty+
      ' · 已计收益 '+rate(c.paid,total):'')+' · 首战未结算 '+c.open+' · 明细不足 '+c.missing);
    const old=c.legacy,n=old.idle+old.empty+old.paid;
    if(n)lines.push('旧版首战 · '+label+' · 加伤未知，仅看独立触发 '+n+' 趟 · 未触发 '+old.idle+
      ' · 触发未计收益 '+old.empty+' · 已计收益 '+rate(old.paid,n));
  }
  for(const [name,r] of byName)lines.push('改装 · '+name+' 购入 '+r.paid+' 趟 · 已结算 '+r.rooms+' 战 · 触发 '+r.triggers+
    ' 次 · 免费 '+r.free+' 趟 · 来源未明 '+r.unknown+' 趟 · 贡献明细 '+r.measured+' 战'+
    (r.measured?' · 直伤 '+Number(r.damage.toFixed(2))+' · 消弹 '+r.blocks+' · 传印 '+r.marks:''));
  return lines;
}
// Measure observed outcomes only. Previous builds do not report proc credits.
// Door 1 is the first arrival. Rewards are collected after the door's fight.
function relicReport(orderedRuns){
  const runs=orderedRuns.flat().filter(r=>r.bossRulesVersion>=28);
  if(!runs.length)return [];
  const ended=runs.filter(r=>r.relics && r.endedAt!=null);
  const full=ended.filter(r=>r.completed);
  const mid=fn=>median(full.map(fn));
  const lines=['遗物 · 结算 '+ended.length+' 趟 · 不灭余响救回 '+ended.filter(r=>r.relics.spent).length+' 趟',
    '通关中位（'+full.length+' 趟） · 模块总等级 '+mid(r=>r.finalBuild.length)+' · 模块种类 '+mid(r=>new Set(r.finalBuild).size)+
    ' · 遗物装配 '+mid(r=>r.relics.equipped.length)+' · 累计获取 '+mid(r=>r.relics.found)];
  const tracked=runs.filter(r=>r.relicTracked && r.doors && !r.doorsPartial);
  lines.push('遗物选择 · 完整记录 '+tracked.length+' 趟 · 旧版或记录不全 '+(runs.length-tracked.length)+' 趟');
  const sources=new Map();
  for(const run of tracked)for(const {relicOffer:o} of run.doors){
    if(!o)continue;
    if(!sources.has(o.source))sources.set(o.source,[]);
    sources.get(o.source).push(o);
  }
  for(const [source,offers] of sources){
    const seen=offers.filter(o=>o.seen),can=seen.filter(o=>o.available.length);
    const closed=can.filter(o=>o.choice!==null),fullSlots=closed.filter(o=>o.slots.length===5);
    const chosen=closed.filter(o=>o.choice!=='放弃');
    lines.push('遗物选择 · '+source+' · 提供 '+offers.length+' 次 · 已查看 '+seen.length+' 次 · 可选 '+can.length+
      ' 次 · 待选 '+(can.length-closed.length)+' 次 · 放弃 '+(closed.length-chosen.length)+' 次 · 领取 '+rate(chosen.length,closed.length)+
      ' · 满槽替换 '+rate(fullSlots.filter(o=>o.replaced).length,fullSlots.length)+
      (source==='首领'?' · 专属选择 '+rate(chosen.filter(o=>o.choice===o.offered[0]).length,closed.length):''));
  }
  const standard=full.filter(r=>r.arrow==='标准' && r.silenceLevel===0 && !r.doorsPartial && r.doors?.length===34);
  const levels=r=>r.finalBuild.length>=18 && r.finalBuild.length<=21;
  const types=r=>{const n=new Set(r.finalBuild).size;return n>=14 && n<=17;};
  if(standard.length)lines.push('模块减量 · 标准箭静默 0 直达通关 · 18–21 级 '+rate(standard.filter(levels).length,standard.length)+
    ' · 14–17 种 '+rate(standard.filter(types).length,standard.length)+' · 同时达标 '+rate(standard.filter(r=>levels(r) && types(r)).length,standard.length));
  const changes=standard.filter(r=>r.doors.every(d=>d.after?.upgrades!==undefined))
    .map(r=>r.doors.reduce((a,{after,retune})=>[a[0]+after.gained.length-after.upgrades,a[1]+after.upgrades,
      a[2]+after.removed.length,a[3]+Number(!!retune)],[0,0,0,0]));
  if(changes.length)lines.push('模块变化 · '+changes.length+' 趟按离舱净变化统计 · 新增 / 重复升级 / 移除中位 '+
    [0,1,2].map(i=>median(changes.map(a=>a[i]))).join('/')+' · 其中重调替换 '+changes.reduce((s,row)=>s+row[3],0)+' 次');
  return lines;
}
function masteryReport(orderedRuns){
  let known=0,task=0,prep=0,late=0,relay=0,slow=0,elites=0,repeats=0,pairs=0,finals=0;
  const skills=new Map(),contributions=new Map(),sourceNames=new Set(['task','prep','late']);
  const arrivals={task:0,prep:0,none:0,unknown:0},battles=new Map();
  let later=0,unawakened=0,unfinished=0;
  for(const runs of orderedRuns)for(const run of runs){
    if(!(run.bossRulesVersion>=27) || run.doorsPartial)continue;
    for(const [name,row] of Object.entries(run.evolutionStats??{})){
      const total=contributions.get(name)??{runs:0,triggers:0,damage:0};
      total.runs++;
      total.triggers+=row.triggers;
      total.damage+=Math.round(row.damage*100);
      contributions.set(name,total);
    }
    let last,source,arrival;
    for(const d of run.doors??[]){
      const b=d.battle,m=b?.sortie?.mastery;
      if(d.sector==='中继站' && d.options[d.chosen]?.kind==='首领'){
        // Older settled battles are usable only with a recorded rank/source.
        arrival=d.relayAwakening??(b?.refitStats?.rank===3 && ['task','prep'].includes(m?.source)?
          m.source:b?.refitStats?.rank<3 || m?.source===null?'none':'unknown');
      }
      if(!m)continue;
      const area=arrivalSector(run,d);
      if(area==='中继站' && b.sortie.mission==='首领战')relay++;
      if(sourceNames.has(m.source))source??=m.source;
      const kind=d.options[d.chosen]?.kind;
      if(b.won && ['中继站','内核'].includes(area) && ['首领','战斗','跃迁','精英'].includes(kind)){
        const label=area+({首领:'首领战',精英:'精英战'}[kind]??'普通战');
        if(!battles.has(label))battles.set(label,[]);
        battles.get(label).push(b);
      }
      if(b.won && b.sortie.mission==='精英战' && d.room!=='终局守卫'){
        elites++;slow+=Number(b.seconds>90);
      }
      if(last && d.room){pairs++;repeats+=Number(last===d.room);}
      last=d.room;
      known++;finals+=m.triggers;
      if(!run.evolutionStats)for(const [name,n] of Object.entries(m.skills))skills.set(name,(skills.get(name)??0)+n);
    }
    if(source==='task')task++;
    if(source==='prep')prep++;
    if(source==='late')late++;
    if(arrival){
      arrivals[arrival]++;
      if(arrival==='none'){
        if(source==='late')later++;
        else if(run.endedAt==null)unfinished++;
        else unawakened++;
      }
    }
  }
  const measured=arrivals.task+arrivals.prep+arrivals.none;
  if(!known && !measured && !arrivals.unknown && !contributions.size)return [];
  const lines=['觉醒记录 · 任务 '+task+' 趟 · 整备保底 '+prep+' 趟 · 后续补齐 '+late+' 趟 · 已结算中继站首领战 '+relay+' 趟',
    '中继站首领入战 · 已觉醒 '+rate(arrivals.task+arrivals.prep,measured)+' · 任务 '+arrivals.task+' 趟 · 整备 '+arrivals.prep+
      ' 趟 · 入战未觉醒 '+arrivals.none+' 趟 · 缺记录 '+arrivals.unknown+' 趟',
    '入战未觉醒去向 · 后续补齐 '+later+' 趟 · 结束仍未觉醒 '+unawakened+' 趟 · 尚未结算 '+unfinished+' 趟',
    '战斗节奏 · 相邻两战同名 '+rate(repeats,pairs)+' · 精英胜场超 90 秒 '+rate(slow,elites)+' · 改装终极触发 '+finals+' 次'];
  if(skills.size)lines.push('进化触发 · '+[...skills].map(([key,n])=>key+' '+n+' 次').join(' · '));
  for(const [name,row] of contributions)lines.push('进化贡献 · '+name+' · 选取 '+row.runs+' 趟 · 触发 '+row.triggers+' 次'+
    (supportEvolutionNames.includes(name)?'':' · 实际伤害 '+row.damage/100));
  for(const [label,group] of battles){
    const times=group.map(b=>b.seconds).sort((a,b)=>a-b);
    const sum=fn=>group.reduce((s,b)=>s+fn(b),0);
    lines.push('分区战斗 · '+label+'胜场 '+times.length+' · 中位 '+median(times)+' 秒 · P90 '+times[Math.ceil(times.length*.9)-1]+
      ' 秒 · 护盾抵挡 '+sum(b=>b.sortie.blocks)+' 次 · 终极触发 '+sum(b=>b.sortie.mastery.triggers)+' 次'+
      (label.endsWith('精英战')?' · 超 90 秒 '+rate(times.filter(t=>t>90).length,times.length):''));
  }
  return lines;
}
function growthReport(orderedRuns){
  const stats=new Map(),bonuses=new Map(),stages={install:[],boost:[],awake:[]},first=[];
  let shelves=0,open=0,bought=0,afford=0,used=0,earned=0,rooms=0;
  let firstKnown=0,firstPaid=0,settled=0,boosted=0,awakened=0;
  for(const runs of orderedRuns)for(const run of runs){
    let clock=0,installed=null,timed=true,paid=false,firstFight=true;
    const reached=new Set();
    for(const [idx,d] of (run.doors??[]).entries()){
      const b=d.battle,s=b?.refitStats,v=s?.impact;
      if(b && run.bossRulesVersion>=18 && ['连跳分裂','标记连爆'].includes(run.refit) &&
        (b.refitUses!==undefined || (!run.doorsPartial && installed!==null))){
        const row=bonuses.get(run.refit)??{known:0,unknown:0,hits:0,damage:0,total:0,times:[]};
        if(s?.bonus){
          row.known++;row.hits+=s.bonus.hits;row.damage+=s.bonus.damage;row.total+=v.total;
          if(s.bonus.first!==null)row.times.push(s.bonus.first);
        }else row.unknown++;
        bonuses.set(run.refit,row);
      }
      if(d.refitShelf && d.purchases && !d.purchasesPartial){
        shelves++;afford+=Number(d.refitShelf.affordable);open+=Number(d.refitShelf.opened);
        bought+=Number(d.refitShelf.opened && d.purchases.some(p=>p.kind==='改装·'+run.refit));
      }
      if(v){
        const item=stats.get(run.refit)??{uses:0,effective:0,damage:0,total:0,blocks:0,spent:0,rooms:0};
        rooms++;item.rooms++;item.uses+=b.refitUses;item.effective+=v.effective;
        used+=b.refitUses;earned+=v.effective;
        item.damage+=s.damage;item.total+=v.total;item.blocks+=s.blocks;item.spent+=v.spent;
        stats.set(run.refit,item);
      }
      if(run.doorsPartial)continue;
      if(b && installed!==null){
        if(!v)timed=false;
        if(firstFight && v){firstKnown++;firstPaid+=Number(v.effective>0);}
        firstFight=false;
        if(timed && !paid && v.first!==null){
          first.push(clock-installed+v.first);paid=true;
        }
      }
      clock+=b?.seconds??0;
      for(const stage of d.refitStages??[]){
        if(reached.has(stage))continue;
        reached.add(stage);
        if(stage==='install')installed=clock;
        const at=stage==='awake'?b?.sortie?.mastery?.at:undefined;
        stages[stage].push({room:idx+1,seconds:at===undefined?clock:clock-b.seconds+at});
      }
    }
    if(installed!==null && run.endedAt!==null){
      settled++;boosted+=Number(reached.has('boost'));awakened+=Number(reached.has('awake'));
    }
  }
  const lines=[];
  if(shelves)lines.push('商店改装打开 '+rate(open,shelves)+' · 初见可负担 '+afford+' 店次',
    '商店打开后购买 '+rate(bought,open)+' · 同一商店重复打开只计一次');
  if(rooms)lines.push('改装有效触发 '+rate(earned,used)+' · 有明细 '+rooms+' 战',
    '安装首战产生收益 '+rate(firstPaid,firstKnown)+' · 免费与付费合计，仅计独立触发',
    '改装首次收益 · 安装后战斗用时中位 '+(first.length?median(first)+' 秒':'暂无')+' · '+first.length+' 趟 · 仅计独立触发');
  if(settled)lines.push('航程中曾强化 '+rate(boosted,settled),'航程中曾觉醒 '+rate(awakened,settled));
  for(const [id,rows] of Object.entries(stages))if(rows.length){
    const title={install:'安装',boost:'强化',awake:'觉醒'}[id];
    lines.push('成长 · 首次'+title+' · '+rows.length+' 趟 · 中位舱位 '+median(rows.map(r=>r.room))+
      ' · 出航后战斗用时中位 '+median(rows.map(r=>r.seconds))+' 秒');
  }
  for(const [name,s] of stats){
    const share=s.total?(100*s.damage/s.total).toFixed(1)+'%':'暂无';
    lines.push('改装收益 · '+name+' · '+s.rooms+' 战 · 有效触发 '+rate(s.effective,s.uses)+
      ' · 改装直伤 '+Number(s.damage.toFixed(2))+' / '+Number(s.total.toFixed(2))+'（'+share+'） · 消弹 '+s.blocks+
      (name==='连贯接箭'?' · 满拍强化命中 '+rate(s.spent,2*s.uses):''));
  }
  for(const [name,b] of bonuses)lines.push('改装加伤 · '+name+' · 有明细 '+b.known+' 战 · 未知 '+b.unknown+' 战'+
    (b.known?' · 加伤命中 '+b.hits+' 次 · 额外扣血 '+Number(b.damage.toFixed(2))+' / '+Number(b.total.toFixed(2)):'')+
    (b.times.length?' · 首次额外扣血中位 '+median(b.times)+' 秒（'+b.times.length+' 战）':''));
  return lines;
}
function betaReport(players){
  const ratings=[...players.values()].map(p=>p.agreement).filter(Number.isInteger);
  const bands=new Map(['跃频','标频','截频'].map(b=>[b,0]));
  let classified=0,mixed=0,drills=0,finished=0,practiceKills=0,followed=0,followKills=0,waiting=0;
  const cards=new Map(),causes=new Map(),specials=new Map();
  let first=0,kills=0,open=0,full=0,exits=0,settled=0,withOffers=0,reserved=0,delivered=0,expired=0;
  let next=0,hard=0,noNext=0;
  const card=name=>{
    if(!cards.has(name))cards.set(name,{seen:0,available:0,picked:0,uses:0,carry:0,clears:0});
    return cards.get(name);
  };
  for(const player of players.values()){
    const runs=[...player.runs.values()].sort((a,b)=>launchTime(a)-launchTime(b));
    const latest=new Map();
    for(const d of player.drills.values()){
      drills++;
      if(d.endedAt===null)continue;
      finished++;practiceKills+=Number(d.won);
      if((latest.get(d.room)??-1)<d.endedAt)latest.set(d.room,d.endedAt);
    }
    for(const [room,end] of latest){
      const door=runs.filter(r=>launchTime(r)>=end).flatMap(r=>r.doors??[])
        .find(d=>d.room===room && d.options[d.chosen]?.kind==='首领');
      if(!door?.battle){waiting++;continue;}
      followed++;followKills+=Number(door.battle.won);
    }
    for(const r of runs)if(r.completed && r.bands?.length){
      classified++;mixed+=Number(r.bands.length>1);
      for(const b of r.bands)bands.set(b,bands.get(b)+1/r.bands.length);
    }
    const outer=runs.flatMap(r=>r.doors??[]).find(d=>d.sector==='外环' && d.options[d.chosen]?.kind==='首领');
    if(outer?.battle){first++;kills+=Number(outer.battle.won);}
    else if(outer)open++;
    const cleared=runs.findIndex(row=>row.completed===true);
    if(cleared>=0){
      const again=runs[cleared+1];
      if(again?.silenceLevel!=null){next++;hard+=Number(again.silenceLevel>0);}
      else noNext++;
    }
    for(const row of runs){
      if(row.completed!==undefined){
        settled++;full+=Number(row.completed);exits+=Number(row.won && !row.completed);
        for(const name of new Set(row.finalBuild)){const c=card(name);c.carry++;c.clears+=Number(row.completed);}
      }
      if(row.offers && !row.offersPartial){
        withOffers++;
        for(const offer of row.offers){
          if(!offer.closed)continue;
          for(const name of new Set(offer.offered))card(name).seen++;
          for(const name of new Set(offer.available))card(name).available++;
          for(const name of new Set(offer.picked))card(name).picked++;
        }
      }
      for(const item of row.uses??[])card(item.name).uses+=item.count;
      for(const d of row.doors??[]){
        for(const {special} of d.options)if(special && special!=='终局守卫'){
          const label=row.guided && d.sector==='外环'?special+'（保底航次外环）':special;
          const k=specials.get(label)??[0,0,0];k[0]++;
          if(d.chosen!==null){k[1]++;if(d.options[d.chosen].special===special)k[2]++;}
          specials.set(label,k);
        }
        if(d.reserved)reserved++;
        if(d.hold==='兑现')delivered++;
        if(d.hold==='失效')expired++;
        if(d.battle?.won===false && (d.battle.fatal || d.battle.phase)){
          const key=(d.room??d.sector)+(d.battle.phase?' 第 '+d.battle.phase+' 阶段':'')+' · '+(d.battle.fatal??'原因未知');
          causes.set(key,(causes.get(key)??0)+1);
        }
      }
    }
  }
  return ['外环首领首次交手击破 '+rate(kills,first)+' · 未结算 '+open+' 人',
    '选门有依据同意率 '+rate(ratings.filter(n=>n>=4).length,ratings.length)+' · 4–5 分 / 已作答玩家',
    '练习击破 '+rate(practiceKills,finished)+' · 选填进入 '+drills+' 次 · 未结算 '+(drills-finished)+' 次',
    '练习后同首领首次正式击破 '+rate(followKills,followed)+' · 每人每首领取最后一次已结算练习 · 待观察 '+waiting,
    '通关主频段 · '+[...bands].map(([b,n])=>b+' '+(classified?(100*n/classified).toFixed(1)+'%':'暂无')).join(' · ')+
      ' · 已分类 '+classified+' 趟 · 并列平分 '+mixed+' 趟 · 未知 '+(full-classified)+' 趟',
    '完整通关 '+rate(full,settled)+' · 提前返航 '+exits+' 趟（有结算明细）',
    '首次完整通关后下一趟启用静默 '+rate(hard,next)+' · 尚无可判断后续 '+noNext+' 人（同版本）',
    ...[...causes].map(([name,n])=>'战败 · '+name+' '+n+' 次'),
    ...[...specials].map(([name,[seen,choices,picked]])=>'特殊门 · '+name+' 出现 '+seen+' 次 · 已选分岔中进入 '+rate(picked,choices)),
    '留货 · 带出 '+reserved+' 次 · 到店兑现 '+delivered+' 次 · 失效 '+expired+' 次',
    '完整选牌记录 '+withOffers+' 趟 · 每个已关闭牌面只计一次，触发为可计数效果累计，携带胜率仅按终局配装统计',
    ...[...cards].map(([name,c])=>'模块 · '+name+' 展示 '+c.seen+' 屏 · 可选时选取 '+rate(c.picked,c.available)+
      ' · 触发 '+c.uses+' 次 · 携带完整通关 '+rate(c.clears,c.carry))];
}

function readSample(file){
  return parseSample(JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
}
// The online collector applies the same check before it stores an upload.
function parseSample(s){
  const time=n=>Number.isSafeInteger(n) && n>=0 && n<=8.64e15;
  const day=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s+'T00:00:00Z'));
  const attempt=r=>r && typeof r.id==='string' && time(r.startedAt) && (r.endedAt===null || time(r.endedAt));
  const count=n=>Number.isSafeInteger(n) && n>=0;
  const damage=n=>Number.isFinite(n) && n>=0 && n<=1e9;
  const style=id=>typeof id==='string' && Object.hasOwn(finaleNames,id);
  function validCombat(c,w){
    return c && [c.active,c.effective,c.sweeps,c.kills].every(count) && damage(c.damage) &&
      c.effective<=c.active && c.sweeps<=c.effective && (!w || c.active<=w.casts) &&
      (!w?.cue || (w.cue.hit<=c.sweeps && w.cue.released<=c.active)) &&
      c.finals && typeof c.finals==='object' && !Array.isArray(c.finals) &&
      Object.entries(c.finals).every(([id,n])=>style(id) && damage(n));
  }
  const name=s=>typeof s==='string' && s.length>0 && s.length<=80;
  const names=(list,limit)=>Array.isArray(list) && list.length<=limit && list.every(name);
  const validRelicReport=k=>k && names(k.equipped,5) && k.equipped.every(n=>relicCosts.has(n)) && new Set(k.equipped).size===k.equipped.length &&
    count(k.found) && Math.min(k.found,5)===k.equipped.length && k.found<=80 && typeof k.spent==='boolean' &&
    Array.isArray(k.uses) && k.uses.length<=24 && k.uses.every(u=>u && relicCosts.has(u.name) && count(u.count) && u.count>0) &&
    new Set([...k.equipped,...k.uses.map(u=>u.name)]).size<=k.found &&
    new Set(k.uses.map(u=>u.name)).size===k.uses.length && (k.uses.find(u=>u.name==='不灭余响')?.count??0)===Number(k.spent);
  const offer=(o,r)=>o && count(o.sector) && o.sector<=(r.bossRulesVersion>=25?4:3) && count(o.layer) && name(o.source) && typeof o.closed==='boolean' &&
    names(o.offered,4) && names(o.available,4) && names(o.picked,4) &&
    o.available.every(item=>o.offered.includes(item)) && o.picked.every(item=>o.available.includes(item));
  const validBuild=b=>typeof b==='string' && /^[A-Za-z0-9._-]{1,64}$/.test(b);
  const rowBuild=r=>r.build==null || validBuild(r.build);
  function validImpact(b,run){
    const s=b.refitStats,v=s.impact;
    if(v===undefined)return true;
    return run.bossRulesVersion>=13 && refitNames.includes(run.refit) && v &&
      count(v.effective) && v.effective<=b.refitUses && damage(v.total) && v.total>=s.damage &&
      count(v.spent) && v.spent<=2*v.effective && (!v.spent || run.refit==='连贯接箭') &&
      (v.effective>0?Number.isFinite(v.first) && v.first>=s.first && v.first<=b.seconds && (s.damage>0 || s.blocks>0):
        v.first===null && !s.damage && !s.blocks);
  }
  function validRefitStats(b,run){
    const s=b.refitStats;
    return s && damage(s.damage) && validImpact(b,run) &&
      (s.bonus===undefined || (run.bossRulesVersion>=18 && ['连跳分裂','标记连爆'].includes(run.refit) &&
        s.impact && validRefitBonus(s.bonus,b.seconds,s.impact.total-s.damage))) && (run.bossRulesVersion>=13?
      [0,1,2,3].includes(s.rank) && count(s.blocks) && s.blocks<=b.refitUses*(run.refit==='打断反击'?2:1) &&
        count(s.marks) && s.marks<=b.refitUses:
      s.rank===undefined && [0,1].includes(s.blocks) && [0,1,2].includes(s.marks)) &&
      (b.refitUses>0?Number.isFinite(s.first) && s.first>=0 && s.first<=b.seconds:
        b.refitUses===0 && s.first===null && !(s.damage || s.blocks || s.marks));
  }
  function validRefitChoice(row){
    const stages=row.doors.flatMap(d=>d.refitStages??[]);
    if(stages.length && (!refitNames.includes(row.refit) || new Set(stages).size!==stages.length ||
      (!row.doorsPartial && stages.some((s,i)=>s!==['install','boost','awake'][i]))))return false;
    if(!(row.bossRulesVersion>=13) && row.doors.some(d=>d.formed?.includes('twins') || Object.hasOwn(d.combat?.finals??{},'twins')))return false;
    const shown=row.doors.filter(d=>d.freeRefit!==undefined);
    if(!shown.length)return true;
    const d=shown[0],p=d.freeRefit;
    if(shown.length!==1 || !(row.bossRulesVersion>=12) || d.sector!=='外环' || d.options[d.chosen]?.kind!=='首领' ||
      !d.battle?.won || !p || !names(p.offered,3) || !p.offered.length ||
      !p.offered.every(name=>refitNames.includes(name)) || new Set(p.offered).size!==p.offered.length)return false;
    const buy=row.doors.findIndex(door=>door.purchases?.some(item=>item.kind.startsWith('改装·')));
    if(p.choice==='跳过')return buy<0 || buy>row.doors.indexOf(d);
    if(p.choice===null)return buy<0 && row.refit===undefined;
    return buy<0 && p.offered.includes(p.choice) && p.choice===row.refit;
  }
  const purchase=p=>p && ['商店','隐藏商人','整备','事件','舱室奖励'].includes(p.source) &&
    ['购买遗物','模块融合','购买模块','传说专柜','修理包','重新进货','精炼','拆卸','神秘商人预付','预购航标','截获航标','乘客日志','兑换残响','改装·连跳分裂','改装·标记连爆','改装·回程留痕','改装·打断反击','改装·双生交汇','改装·连贯接箭','锁定','重抽','放逐'].includes(p.kind) &&
    count(p.amount) && p.amount>0 && count(p.balance) &&
    (p.module===undefined || (typeof p.module==='string' && p.module.length>0 && p.module.length<=64));
  function validRecallWindows(w){
    if(!w || ![w.sector,w.room].every(name=>typeof name==='string' && name.length>0 && name.length<=64) ||
      !count(w.layer) || w.layer<1 || !count(w.casts))return false;
    let previous={any:w.casts,near:w.casts,multi:w.casts};
    for(const current of [w.offered,w.taken,w.hit]){
      if(!current || !['any','near','multi'].every(k=>count(current[k]) && current[k]<=previous[k]) ||
        Math.max(current.near,current.multi)>current.any || current.any>current.near+current.multi)return false;
      previous=current;
    }
    const cue=w.cue;
    if(cue!==undefined && (!cue || ![cue.shown,cue.released,cue.hit].every(count) ||
      cue.hit>cue.released || cue.released>cue.shown || cue.shown>w.casts))return false;
    const tide=w.tide;
    return tide===undefined || (tide && ['offered','taken','hit'].every(k=>count(tide[k])) &&
      tide.hit<=tide.taken && tide.taken<=tide.offered && tide.offered<=w.casts);
  }
  const door=(d,run)=>d && typeof d.sector==='string' && count(d.layer) && count(d.hp) && Array.isArray(d.options) &&
    d.options.length>=1 && d.options.length<=3 && d.options.every(o=>o && typeof o.kind==='string' && (o.threat===null || typeof o.threat==='string') && (o.special===undefined || name(o.special))) &&
    (d.forecast===undefined || (run.bossRulesVersion>=22 && d.options.length>1 &&
      (['merge','same','spent','module','gift'].includes(d.forecast) || run.bossRulesVersion>=28 && d.forecast==='compass'))) &&
    (d.detail===undefined || (['spent','module','compass','gift'].includes(d.forecast) && ['route','band','threat'].includes(d.detail))) &&
    (d.wait===undefined || (run.bossRulesVersion>=22 && Number.isFinite(d.wait) && d.wait>=0 && d.options.length>1)) &&
    d.options.every(o=>(o.formation===undefined || (run.bossRulesVersion>=24 && ['战斗','精英'].includes(o.kind) && !o.threat &&
      regionalNames[['外环','船坞','内核'].indexOf(d.sector)]?.includes(o.formation))) &&
      (o.special!=='终局守卫' || (run.bossRulesVersion>=24 && d.sector==='终局' && o.kind==='精英'))) &&
    d.options.every(o=>o.affix===undefined || (run.bossRulesVersion>=22 && o.kind==='精英' && (['加固','迅捷','召集','共鸣','静默'].includes(o.affix) ||
      (run.bossRulesVersion>=24 && !o.overload && regionalAffixes[['外环','船坞','内核'].indexOf(d.sector)]?.includes(o.affix))))) &&
    (d.battle?.tactics===undefined || (run.bossRulesVersion>=22 && validTactics(d.battle.tactics) &&
      (d.options[d.chosen]?.kind==='首领' || !['attacks','windows','bossCuts','answers','engines','wagons','couplers','breach','closed'].some(k=>d.battle.tactics[k])) &&
      d.battle.tactics.answers+d.battle.tactics.engines+d.battle.tactics.wagons+d.battle.tactics.couplers<=(d.battle.bossMechanic?.count??0))) &&
    (d.reserved===undefined || d.reserved===true) && (d.hold===undefined || ['兑现','失效'].includes(d.hold)) &&
    (d.battle?.sortie===undefined || run.bossRulesVersion>=25 && validSortieReport(d.battle.sortie,d.battle.hurt,run.bossRulesVersion,d.battle.seconds) &&
      (!d.battle.sortie.pressure || d.chosen!==null && arrivalSector(run,d)==='内核')) &&
    (d.battle?.fatal===undefined || name(d.battle.fatal)) && (d.battle?.phase===undefined || [1,2,3].includes(d.battle.phase) || (run.bossRulesVersion>=25 && d.sector==='终局' && d.battle.phase===4)) &&
    (d.battle?.refitUses===undefined || count(d.battle.refitUses)) &&
    d.options.every(o=>o.overload===undefined || (run.bossRulesVersion>=21 && d.sector==='内核' && o.kind==='精英' && o.overload===true)) &&
    (d.battle?.core===undefined || (run.bossRulesVersion>=21 && d.sector==='内核' &&
      (d.battle.core?.plan!=='双发齐射' || run.bossRulesVersion>=23) &&
      (!regionalAffixes[2].includes(d.battle.core?.affix) || (run.bossRulesVersion>=24 &&
        d.options[d.chosen]?.affix===d.battle.core.affix && !d.battle.core.extra)) &&
      validCoreCounts(d.battle.core,d.battle.seconds,d.battle.hurt,d.battle.won) &&
      !!d.battle.core.extra===!!d.options[d.chosen]?.overload)) &&
    (d.pendingSalvo===undefined || (d.pendingSalvo===true && run.bossRulesVersion>=23 && d.sector==='内核' &&
      ['战斗','杂波'].includes(d.options[d.chosen]?.kind) && !d.battle && !d.after &&
      d===run.doors.at(-1) && run.endedAt===null)) &&
    (d.battle?.refitStats===undefined || validRefitStats(d.battle,run)) &&
    (d.refitStages===undefined || (run.bossRulesVersion>=13 && d.chosen!==null && Array.isArray(d.refitStages) &&
      d.refitStages.length>0 && d.refitStages.length<=3 && d.refitStages.every(s=>['install','boost','awake'].includes(s)))) &&
    (d.refitShelf===undefined || (run.bossRulesVersion>=13 && d.chosen!==null && d.refitShelf &&
      typeof d.refitShelf.affordable==='boolean' && typeof d.refitShelf.opened==='boolean')) &&
    (d.battle?.finalHits===undefined || (run.bossRulesVersion>=13 && d.battle.finalHits &&
      typeof d.battle.finalHits==='object' && !Array.isArray(d.battle.finalHits) &&
      Object.entries(d.battle.finalHits).every(([id,t])=>style(id) && d.combat?.finals?.[id]>0 &&
        Number.isFinite(t) && t>=0 && t<=d.battle.seconds))) &&
    (d.formed===undefined || (d.chosen!==null && Array.isArray(d.formed) && d.formed.length<=2 &&
      d.formed.every(style) && new Set(d.formed).size===d.formed.length)) &&
    (d.combat===undefined || (d.chosen!==null && validCombat(d.combat,d.recallWindows) &&
      validCloseBonus(d.combat.closeBonus,d.combat.closeReturns,d.combat.damage,d.combat.kills) &&
      (d.combat.closeReturns===undefined || (run.bossRulesVersion>=23 && count(d.combat.closeReturns) && d.combat.closeReturns<=d.combat.effective)))) &&
    (d.chosen===null || (count(d.chosen) && d.chosen<d.options.length)) &&
    (d.entryCrystals===undefined || count(d.entryCrystals)) &&
    (d.room===undefined || (d.chosen!==null && typeof d.room==='string' && d.room.length>0 && d.room.length<=64)) &&
    (d.bossBuild===undefined || (d.options[d.chosen]?.kind==='首领' && Array.isArray(d.bossBuild) && d.bossBuild.length<=60 &&
      d.bossBuild.every(name=>typeof name==='string' && name.length>0 && name.length<=64))) &&
    (d.shopAffordable===undefined || (d.chosen!==null && typeof d.shopAffordable==='boolean')) &&
    (d.purchases===undefined || (Array.isArray(d.purchases) && (!d.purchases.length || d.chosen!==null) && d.purchases.every(purchase) &&
      d.purchases.filter(p=>p.kind==='修理包' && p.source==='整备').length<=1 &&
      d.purchases.every(p=>p.kind!=='修理包' || p.source!=='整备' ||
        ((run.bossRulesVersion>=23 && innerPrepDoor(d) || run.bossRulesVersion>=25 && relayPrepDoor(d)) && p.amount===4 && p.module===undefined)) &&
      d.purchases.every(p=>p.kind!=='模块融合' || run.bossRulesVersion>=25 && p.source==='整备' && p.amount===6 && p.module===undefined &&
        (relayPrepDoor(d) || innerPrepDoor(d) || finalPrepDoor(d))) &&
      d.purchases.filter(p=>p.kind==='兑换残响').length<=1 && d.purchases.every(p=>p.kind!=='兑换残响' ||
        (run.bossRulesVersion>=23 && finalPrepDoor(d) && p.source==='整备' && p.amount===10 && p.module===undefined)))) &&
    (d.purchasesPartial===undefined || (d.purchasesPartial===true && Array.isArray(d.purchases))) &&
    validRelicDoor(d,run.bossRulesVersion,d.options[d.chosen]?.kind,d.sector,finalPrepDoor(d)) &&
    (d.retune===undefined || (run.bossRulesVersion>=28 && (d.options[d.chosen]?.kind==='整备' || finalPrepDoor(d)) &&
      d.after && d.retune && name(d.retune.from) && name(d.retune.to) && d.retune.from!==d.retune.to)) &&
    (d.prepOffer===undefined ? !d.purchases || validBeaconOrders(d.purchases,
      (['外环','船坞'].includes(d.sector) && d.options[d.chosen]?.kind==='整备') || run.bossRulesVersion>=25 && relayPrepDoor(d)) :
      run.bossRulesVersion>=23 && !d.purchasesPartial &&
      (innerPrepDoor(d) || finalPrepDoor(d) || (run.bossRulesVersion>=25 && relayPrepDoor(d))) &&
      validPrepOffer(d.prepOffer,d.purchases,finalPrepDoor(d),relayPrepDoor(d))) &&
    (d.battle?.bossMechanic===undefined || (d.battle.bossMechanic && [d.battle.bossMechanic.name,d.battle.bossMechanic.action].every(s=>typeof s==='string' && s.length>0 && s.length<=32) && count(d.battle.bossMechanic.count))) &&
    (d.battle?.bossMechanic?.locks===undefined || (run.bossRulesVersion>=17 && d.options[d.chosen]?.kind==='首领' &&
      lockBossNames.includes(d.battle.bossMechanic.name) && validLockCounts(d.battle.bossMechanic.locks,d.battle.hurt))) &&
    (d.recallWindows===undefined || validRecallWindows(d.recallWindows)) &&
    (d.battle===null || (d.battle && typeof d.battle.won==='boolean' && count(d.battle.hurt) && Number.isFinite(d.battle.seconds) && d.battle.seconds>=0 && typeof d.battle.reward==='string')) &&
    (d.battle?.outcome===undefined || validBattleOutcome(d.battle.outcome,d.battle.won,d.battle.sortie?.mission)) &&
    (d.after===null || (d.after && count(d.after.hp) && Number.isSafeInteger(d.after.crystals) && Number.isSafeInteger(d.after.echoes) &&
      Array.isArray(d.after.gained) && d.after.gained.every(name=>typeof name==='string') &&
      (d.after.removed===undefined && d.after.upgrades===undefined || run.bossRulesVersion>=28 && names(d.after.removed,60) &&
        count(d.after.upgrades) && d.after.upgrades<=d.after.gained.length)));
  const choices=c=>c && (c.legendBeforeBoss===null || typeof c.legendBeforeBoss==='boolean') &&
    [c.dualPicked,c.dualAvailable,c.threatTaken,c.threatOffered].every(count) && c.dualPicked<=c.dualAvailable && c.threatTaken<=c.threatOffered;
  const legacy=s?.format==='whistle-arrow-random-v1';
  const visitData=legacy?Array.isArray(s.days) && s.days.every(day):s?.format==='whistle-arrow-random-v2' &&
    validBuild(s.build) && Array.isArray(s.visits) && s.visits.every(v=>v && rowBuild(v) && day(v.day)) &&
    Array.isArray(s.doorAnswers) && s.doorAnswers.every(a=>a && validBuild(a.build) && typeof a.text==='string' && a.text.length<=300 &&
      (a.agreement===undefined || [1,2,3,4,5].includes(a.agreement)));
  if(!visitData || (s.simulated!==undefined && typeof s.simulated!=='boolean') ||
    typeof s.playerId!=='string' || !s.playerId || !time(s.exportedAt) ||
    (s.collectedAt!==undefined && !time(s.collectedAt)) ||
    (s.utcOffsetMinutes!==undefined && (!Number.isInteger(s.utcOffsetMinutes) || Math.abs(s.utcOffsetMinutes)>840)) ||
    !day(s.exportDay) || !Array.isArray(s.training) ||
    (s.drills!==undefined && !(Array.isArray(s.drills) && s.drills.every(d=>attempt(d) && validBuild(d.build) && name(d.room) &&
      (d.endedAt===null?d.won===null:typeof d.won==='boolean' && d.endedAt>=d.startedAt)))) ||
    !s.training.every(t=>attempt(t) && rowBuild(t) && typeof t.practice==='boolean' && (t.endedAt===null?t.result===null:['completed','skipped'].includes(t.result)) &&
      (t.steps===undefined || (Array.isArray(t.steps) && t.steps.length>=1 && t.steps.length<=4 &&
        (t.result!=='completed' || t.steps.length===4) && t.steps.every((r,i)=>r && count(r.ms) && count(r.retries) &&
          r.passed===(i<t.steps.length-1 || t.result==='completed'))))) ||
    !Array.isArray(s.runs) || !s.runs.every(r=>attempt(r) && rowBuild(r) && (r.endedAt===null?r.won===null:typeof r.won==='boolean') &&
      (r.bossRulesVersion===undefined || count(r.bossRulesVersion)) &&
      (r.activity===undefined || (r.bossRulesVersion>=22 && r.activity && count(r.activity.resumes) && count(r.activity.leaves) &&
        (r.endedAt!==null?r.activity.state==='settled' && r.activity.stage==='settled':
          ['base','door','battle','reward'].includes(r.activity.stage) && ['active','saved','replaced'].includes(r.activity.state)))) &&
      (r.activeSeconds===undefined || r.bossRulesVersion>=25 && count(r.activeSeconds)) &&
      (r.evolutions===undefined || r.bossRulesVersion>=25 && names(r.evolutions,3) && new Set(r.evolutions).size===r.evolutions.length &&
        (r.bossRulesVersion<27 || r.evolutions.every((name,i)=>evolutionNames[i].includes(name)))) &&
      (r.bossRulesVersion>=29 && r.evolutions?.length?validEvolutionStats(r.evolutionStats,r.evolutions):r.evolutionStats===undefined) &&
      (r.relics===undefined || r.bossRulesVersion>=28 && r.endedAt!==null && validRelicReport(r.relics)) &&
      (r.relicTracked===undefined || r.bossRulesVersion>=28 && r.relicTracked===true) &&
      (r.fusion==null || r.bossRulesVersion>=25 && ['熔芯','回流'].includes(r.fusion)) &&
      (r.guided===undefined || typeof r.guided==='boolean') &&
      (r.bands===undefined || (names(r.bands,3) && r.bands.every(b=>['跃频','标频','截频'].includes(b)) && new Set(r.bands).size===r.bands.length)) &&
      (r.completed===undefined || (typeof r.completed==='boolean' && r.endedAt!==null && (!r.completed || r.won) && names(r.finalBuild,60))) &&
      (r.offers===undefined || (Array.isArray(r.offers) && r.offers.every(o=>offer(o,r)) && typeof r.offersPartial==='boolean')) &&
      (r.uses===undefined || (Array.isArray(r.uses) && r.uses.every(item=>item && name(item.name) && count(item.count)))) &&
      (r.refit===undefined || name(r.refit)) &&
      (r.launchedAt===undefined || (r.launchedAt===null?r.endedAt===null:
        time(r.launchedAt) && r.launchedAt>=r.startedAt)) &&
      (r.doors===undefined || (Array.isArray(r.doors) && r.doors.length<=(r.bossRulesVersion>=25?35:r.bossRulesVersion>=24?26:25) && r.doors.every(d=>door(d,r)) && typeof r.doorsPartial==='boolean' && validRefitChoice(r) && validRelicTrail(r))) &&
      validEvolutionTrail(r) && r.recalls && ['active','passive','system'].every(k=>count(r.recalls[k])) && (r.choices===undefined || choices(r.choices)))){
    throw Error('文件格式不符合随机试玩导出格式');
  }
  if(legacy)return [{...s,build:null}];
  // A browser keeps historical records when a newer build exports the same profile.
  const groups=new Map();
  function group(build){
    build??=null;
    if(!groups.has(build))groups.set(build,{build,...(s.simulated?{simulated:true}:{}),playerId:s.playerId,exportedAt:s.exportedAt,exportDay:s.exportDay,
      collectedAt:s.collectedAt,utcOffsetMinutes:s.utcOffsetMinutes,days:[],runs:[],training:[],drills:[]});
    return groups.get(build);
  }
  for(const v of s.visits)group(v.build).days.push(v.day);
  for(const kind of ['training','runs','drills'])for(const row of s[kind]??[])group(row.build)[kind].push(row);
  for(const a of s.doorAnswers)Object.assign(group(a.build),{answer:a.text,agreement:a.agreement});
  return [...groups.values()];
}

if(require.main===module){
  const inputs=process.argv.slice(2);
  try{
    const now=Date.now();
    const html=inputs.indexOf('--html');
    let output;
    if(html!==-1){
      output=inputs.splice(html,2)[1];
      if(!output?.endsWith('.html'))throw Error('--html 需要新的 .html 文件名');
    }
    let asOf;
    const position=inputs.indexOf('--as-of');
    if(position!==-1){
      const [,value]=inputs.splice(position,2);
      if(value==='now')asOf={time:now};
      else{
        const match=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
        if(!match || !Number.isFinite(Date.parse(value)))throw Error('--as-of 需要 now 或带时区的时间，例如 2026-12-12T18:00:00+08:00');
        asOf={time:Date.parse(value),offset:match[1]?(match[1]==='-'?-1:1)*(Number(match[2])*60+Number(match[3])):0};
      }
    }
    const files=inputs.flatMap(item=>fs.statSync(item).isDirectory()
      ?fs.readdirSync(item,{withFileTypes:true}).filter(e=>e.isFile() && e.name.endsWith('.json')).map(e=>path.join(item,e.name))
      :[item]);
    if(!files.length)throw Error('用法：node tools/summarize-playtests.cjs <JSON 文件或文件夹>');
    const samples=files.flatMap(file=>{
      try{return readSample(file);}catch(error){throw Error(file+' · '+error.message);}
    });
    const reports=[];
    for(const simulated of [false,true]){
      const group=samples.filter(s=>!!s.simulated===simulated);
      const activity=playerActivity(group,asOf,now);
      const builds=new Map();
      for(const sample of group){
        if(!builds.has(sample.build))builds.set(sample.build,[]);
        builds.get(sample.build).push(sample);
      }
      for(const [build,cohort] of builds)
        reports.push({build:(build??'未标版本')+(simulated?' · 模拟':''),report:summarize(cohort,activity)});
    }
    if(output)fs.writeFileSync(output,require('./playtest-dashboard.cjs').dashboard(reports),{flag:'wx'});
    console.log(reports.map(({build,report})=>'试玩版本 '+build+'\n'+report).join('\n\n'));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={parseSample};

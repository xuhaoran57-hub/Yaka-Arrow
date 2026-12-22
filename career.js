// Each arrow keeps its original four medal ranks. Technique and expert are
// independent, permanent steps, so old profiles do not lose levels or rewards.
const expertTrials={
  标准:['同一普通战斗舱完成两次主动双穿','穿星者','金羽',r=>r.sweeps>=2],
  双生:['同舱分头首发 3 次并主动回程命中 2 次','双轨领航员','霜焰',r=>r.dividedCasts>=3 && r.returnActive>=2],
  重鸣:['同舱主动回程直伤击破 3 名敌人','破阵者','铜辉',r=>r.returnKills>=3],
  共振:['连续完美接箭 3 次，触发三连共鸣','合奏家','弦光',(_,until)=>until>0],
  静默:['同一发去程直线贯穿 3 名敌人','无声旅人','靛星',r=>r.lineHits>=3]
};
function expertLevel(arrow,mastery=arrowMastery(arrow)){
  const technique=archiveFacts.has('technique/'+arrow),expert=archiveFacts.has('expert/'+arrow);
  return {technique,expert,level:mastery.rank+Number(technique)+Number(expert)};
}
function recordExpertClear(){
  if(!archiveEnabled || training || sparring || bossRulesVersion<10 || p.hp<=0)return;
  const [,title,trail,meets]=expertTrials[voyageArrow];
  if(meets(m,resonanceUntil) && discover('expert/'+voyageArrow)){
    noteUnlock(voyageArrow+'箭精通 · '+title+' · 拖尾「'+trail+'」');
  }
}
function careerSection(host,id,title){
  const previous=document.getElementById(id);
  const box=reportNode('details','career-section');
  box.id=id;box.open=!!previous?.open;
  box.append(reportNode('summary','',title));
  if(previous)previous.replaceWith(box);
  host.prepend(box);
  return box;
}
function careerMeter(value,maximum,description){
  const meter=reportNode('progress','career-meter');
  meter.max=maximum;meter.value=Math.min(value,maximum);
  meter.setAttribute('aria-label',description+' '+value+' / '+maximum);
  return meter;
}
function renderExpertLog(host){
  const arrows=Object.keys(expertTrials);
  const box=careerSection(host,'expert-log','箭型精通 · '+arrows.filter(a=>expertLevel(a).expert).length+' / 5');
  box.append(reportNode('p','career-muted','击破 1、3、6、12 位不同首领各升一级。完成箭术、精通挑战各升一级。挑战须在同一舱达成并清场。'));
  for(const arrow of arrows){
    const rank=arrowMastery(arrow),{technique,expert,level}=expertLevel(arrow,rank);
    const [rule,title,trail]=expertTrials[arrow],row=reportNode('section','career-card');
    row.style.setProperty('--tint',rank.award.ink);
    const heading=reportNode('div','career-line');
    heading.append(reportNode('b','',arrow+'箭 · Lv.'+level+(expert?' · '+title:'')),reportNode('span','','首领 '+rank.count+'/12'));
    row.append(heading,careerMeter(level,6,arrow+'箭等级'));
    for(const [met,label,goal] of [[technique,'箭术',arrowTasks[arrow][0]],[expert,'精通',rule]]){
      row.append(reportNode('p',met?'career-earned':'',(met?'✓ ':'○ ')+label+' · '+goal));
    }
    row.append(reportNode('small','',(expert?'已获得':'精通奖励')+' · '+title+' / 拖尾「'+trail+'」'));
    box.append(row);
  }
}
function renderCareer(host){
  const wallet=readMeta()??meta;
  renderLifetime(host,wallet.career??emptyCareer());
  renderStyleBadges(host,wallet);
  renderExpertLog(host);
  renderMilestones(host,wallet);
}
// Milestones share the voyage receipt and its wallet lock. There is no second
// progress write to replay if the tab closes before checkpoint cleanup.
const careerGoals=[
  ['kills','累计击破',[25,100,300],'击破敌人，机关和首领部件不计。'],
  ['precise','精准收箭',[5,25,75],'主动收箭穿伤第二名敌人，每次出箭最多计一次。'],
  ['styles','流派通关',[1,3,6],'用不同终极流派造成伤害，并完成整趟航程。']
];
const careerPrizes=careerGoals.flatMap(([key,,limits])=>limits.map((limit,i)=>({
  key,limit,id:'career/'+key+'/'+limit,value:[5,10,20][i]
})));
function careerNumber(value){return Number.isSafeInteger(value) && value>=0 && value<=1e9;}
const careerRooms=[...medalRooms,relayBossRoom];
function careerBossIndex(room){
  return room===relayBossRoom?1.5:Math.floor(medalRooms.indexOf(room)/3);
}
function validCareerStats(stats){
  if(!['kills','precise'].every(key=>stats[key]===undefined || careerNumber(stats[key])))return false;
  const rows=stats.bossResults;
  return rows===undefined || Array.isArray(rows) && rows.length<=Math.min(5,stats.fights) &&
    rows.every((r,i)=>r && careerRooms.includes(r.room) && careerNumber(r.ms) && r.ms>0 && careerNumber(r.hurt) &&
      typeof r.won==='boolean' && (r.won || i===rows.length-1) &&
      (!i || careerBossIndex(rows[i-1].room)<careerBossIndex(r.room)));
}
function effectiveStyles(finals){
  return Object.keys(finaleCards).filter(id=>finals?.[id]?.damage>0);
}
function emptyCareer(){return {kills:0,precise:0,styles:[],longest:0,byArrow:{},byBoss:{}};}
function recordBossResult(won){
  if(!archiveEnabled || encounter.type!=='boss' || !careerRooms.includes(n))return;
  const rows=voyageStats.bossResults??=[];
  if(!rows.some(r=>r.room===n))rows.push({room:n,won,ms:Math.max(1,Math.round(t*1000)),hurt:m.hurt});
}
function tallyRecord(row,won,time,clean=false){
  const runs=(row?.runs??0)+1,wins=(row?.wins??0)+Number(won);
  const best=won?Math.min(row?.best??Infinity,time):row?.best??null;
  return {runs,wins,best,clean:(row?.clean??0)+Number(won && clean)};
}
function readTallies(saved,keys){
  const result={};
  for(const key of keys){
    const row=saved?.[key];
    if(!row || !['runs','wins','clean'].every(k=>careerNumber(row[k])) || row.wins>row.runs ||
      row.clean>row.wins || (row.wins?!careerNumber(row.best):row.best!==null))continue;
    result[key]={runs:row.runs,wins:row.wins,best:row.best,clean:row.clean};
  }
  return result;
}
function addCareer(previous,entry){
  const stats=entry.stats;
  if(!stats?.fights || !archiveEnabled || entry.dailyVersion || entry.comparison)return previous;
  const next={...previous};
  for(const key of ['kills','precise'])next[key]=Math.min(1e9,previous[key]+(stats[key]??0));
  const clear=recordCandidate(entry);
  if(clear)next.styles=[...new Set([...previous.styles,...effectiveStyles(stats.finals)])];
  next.longest=Math.max(previous.longest,stats.longest);
  const {arrow}=entry;
  next.byArrow={...previous.byArrow,[arrow]:tallyRecord(previous.byArrow[arrow],!!clear,entry.elapsed,stats.hurt===0)};
  next.byBoss={...previous.byBoss};
  for(const r of stats.bossResults??[]){
    next.byBoss[r.room]=tallyRecord(next.byBoss[r.room],r.won,r.ms,r.hurt===0);
  }
  return next;
}
function readCareer(saved,journal){
  if(!archiveEnabled)return emptyCareer();
  if(saved && careerNumber(saved.kills) && careerNumber(saved.precise) && Array.isArray(saved.styles)){
    return {kills:saved.kills,precise:saved.precise,styles:Object.keys(finaleCards).filter(k=>saved.styles.includes(k)),
      longest:careerNumber(saved.longest)?saved.longest:0,byArrow:readTallies(saved.byArrow,Object.keys(arrowTypes)),
      byBoss:readTallies(saved.byBoss,careerRooms)};
  }
  // Older profiles have at most twelve verifiable entries. Never estimate
  // enemy or recall counts from translated logs or numbers of rooms.
  let data=emptyCareer();
  const seen=new Set();
  for(const entry of journal){
    if(seen.has(entry.id))continue;
    seen.add(entry.id);data=addCareer(data,entry);
  }
  return data;
}
function careerCount(wallet,key){
  const data=wallet.career??emptyCareer();
  return key==='styles'?data.styles.length:data[key];
}
function pendingCareer(wallet){
  return careerPrizes.filter(({key,limit,id})=>careerCount(wallet,key)>=limit && !wallet.claimed?.includes(id));
}
function careerAmount(rows){return rows.reduce((sum,row)=>sum+row.value,0);}
function claimCareer(){
  if(!archiveEnabled || phase!=='menu' || journalView.hidden)return;
  withEchoLock(()=>{
    const wallet=readMeta(),pending=wallet?pendingCareer(wallet):[];
    let message=wallet?'没有待领取的奖励。':'无法读取存档，未领取。';
    if(pending.length){
      const amount=careerAmount(pending);
      const next={...wallet,echoes:wallet.echoes+amount,claimed:[...wallet.claimed,...pending.map(row=>row.id)]};
      try{
        localStorage.setItem(metaKey,JSON.stringify(next));Object.assign(meta,next);
        message='已领取 '+pending.length+' 项里程碑 · 残响 +'+amount+'。';
      }catch{message='存储空间不足，奖励保留，请稍后再试。';}
    }
    if(phase==='menu' && !journalView.hidden){
      renderMilestones($('#journal-archive'),readMeta()??meta,message);
      $('#career-log summary').focus({preventScroll:true});
    }
  });
}
function renderMilestones(host,wallet,message=''){
  const pending=pendingCareer(wallet);
  const complete=careerPrizes.filter(p=>careerCount(wallet,p.key)>=p.limit).length;
  const box=careerSection(host,'career-log','长期任务 · '+complete+' / 9'+(pending.length?' · 待领 '+careerAmount(pending)+' 残响':''));
  box.append(reportNode('p','career-muted','常规航次结算时累计，战败也保留击破与精准收箭。练习和连战不计。'));
  if(pending.length){
    const button=reportNode('button','menu-back','领取 '+pending.length+' 项 · '+careerAmount(pending)+' 残响');
    button.type='button';button.id='claim-career';button.onclick=claimCareer;box.append(button);
  }
  const status=reportNode('p','career-earned',message);status.setAttribute('role','status');box.append(status);
  for(const [key,name,limits,rule] of careerGoals){
    const count=careerCount(wallet,key),target=limits.find(limit=>limit>count)??limits.at(-1);
    const row=reportNode('section','career-card'),line=reportNode('div','career-line');
    line.append(reportNode('b','',name),reportNode('span','',count+' / '+target+(count>=target?' · 已完成':'')));
    row.append(line,careerMeter(count,target,name),reportNode('p','',rule));
    const steps=reportNode('div','career-steps');
    for(const {id,value,limit} of careerPrizes.filter(p=>p.key===key)){
      const claimed=wallet.claimed?.includes(id);
      steps.append(reportNode('span',count>=limit?'career-earned':'',limit+' · '+(claimed?'已领':(count>=limit?'可领 ':'+')+value)));
    }
    row.append(steps);box.append(row);
  }
}
const styleBadges={
  twins:['双弦合奏',[65,99,54,28,54,99,65],'#e4caff','#9f84ff'],
  fork:['群星四散',[65,99,54,28,8,8,8],'#a4efff','#7b9cfc'],
  trace:['归途留声',[8,16,63,81,33,2,28],'#93ffe2','#3faebd'],
  rhythm:['三拍合鸣',[0,8,42,107,42,8,0],'#ffbee6','#cc85fc'],
  counter:['破浪回击',[6,12,24,62,12,24,48],'#ffe18c','#fe9064'],
  relay:['星火相传',[7,5,15,8,120,80,112],'#ffc6a1','#fc797a'],
  silent:['寂海长虹',[1,3,5,8,112,32,64],'#d4ceff','#8c88fb']
};
function recordStyleBadges(finals,announce=false){
  if(!archiveEnabled || training || sparring)return;
  for(const id of effectiveStyles(finals)){
    if(discover('style-badge/'+id) && announce)noteUnlock('流派成就 · '+styleBadges[id][0]+' · '+finaleCards[id][0]+'徽章');
  }
}
function badgeCount(){
  return Object.keys(styleBadges).filter(id=>archiveFacts.has('style-badge/'+id)).length;
}
function renderStyleBadges(host,wallet){
  const cleared=wallet.career?.styles??[];
  for(const id of cleared)discover('style-badge/'+id);
  const total=Object.keys(styleBadges).length;
  const box=careerSection(host,'style-log','流派成就 · 徽章 '+badgeCount()+' / '+total+' · 通关 '+cleared.length+' / '+total);
  box.append(reportNode('p','career-muted','终极效果造成伤害并赢下本舱，即可收藏徽章。带着有效触发记录击破最终首领，徽章升为金边。'));
  const grid=reportNode('div','style-grid');
  for(const [id,[name,pixels,light,dark]] of Object.entries(styleBadges)){
    const met=archiveFacts.has('style-badge/'+id),gold=cleared.includes(id);
    const card=reportNode('section','career-card style-badge'+(gold?' gilded':''));
    card.style.setProperty('--tint',gold?'#ffe19c':met?light:'#b3acc6');
    const line=reportNode('div','style-name');
    const icon=pixelBadge(pixels,met?[light,dark]:['#796e89','#57516b'],gold?'legendary':met?'rare':'common');
    line.append(icon,reportNode('b','',name),reportNode('small','',gold?'已通关':met?'已收藏':'未达成'));
    const source=id==='silent'?'静默箭 · 无声折线':'改装 · '+refits[id][0];
    card.append(line,reportNode('p','',source+' → '+finaleCards[id][0]),reportNode('small','',finaleCards[id][1]));
    grid.append(card);
  }
  box.append(grid);
}
function lifetimeTable(box,caption,headers,rows){
  const table=reportNode('table','lifetime-table');
  table.append(reportNode('caption','',caption));
  const head=table.createTHead().insertRow();
  for(const title of headers){
    const cell=reportNode('th','',title);cell.scope='col';head.append(cell);
  }
  const body=table.createTBody();
  for(const [label,...values] of rows){
    const line=body.insertRow(),name=reportNode('th','',label);
    name.scope='row';line.append(name);
    for(const value of values)line.insertCell().textContent=value;
  }
  box.append(table);
}
function renderLifetime(host,data){
  const rows=Object.values(data.byArrow),runs=rows.reduce((sum,row)=>sum+row.runs,0);
  const wins=rows.reduce((sum,row)=>sum+row.wins,0);
  const fastest=Math.min(...rows.filter(row=>row.wins).map(row=>row.best));
  const box=careerSection(host,'lifetime-log','航海记录 · '+runs+' 航次 · '+wins+' 次通关');
  const line=reportNode('div','career-highs');
  for(const [label,value] of [['最长连跳',data.longest+' 跳'],['最快通关',Number.isFinite(fastest)?fastest+' 秒':'—']]){
    const row=reportNode('div','career-card');row.append(reportNode('small','',label),reportNode('b','',value));line.append(row);
  }
  box.append(line,reportNode('p','career-muted','按参加战斗并结算的航次统计使用率。最快通关取整趟航程的战斗总时长，跨难度比较。'));
  lifetimeTable(box,'出航箭型',['箭型','使用率','航次','通关','最快'],Object.keys(arrowTypes).map(arrow=>{
    const row=data.byArrow[arrow],count=row?.runs??0;
    return [arrow,runs?(100*count/runs).toFixed(1)+'%':'—',count,row?.wins??0,row?.wins?row.best+' 秒':'—'];
  }));
  lifetimeTable(box,'首领战绩',['首领','交战','击破','无伤','最快'],careerRooms.map(room=>{
    const row=data.byBoss[room];
    return [bossTitle(room),row?.runs??0,row?.wins??0,row?.clean??0,row?.wins?(row.best/1000).toFixed(2)+' 秒':'—'];
  }));
  box.append(reportNode('p','career-muted','战报列表只保留最近 12 趟，累计记录持续保留。旧版本从仍在本机的战报补录，缺少明细的首领战不计。'));
}

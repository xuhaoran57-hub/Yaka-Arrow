function showArrowForms(){
  if(phase!=='smith' || !archiveEnabled || !roomVersion)return;
  recoverJournalArchive((readMeta()??meta).journal);
  const type=voyageArrow;
  const actions=arrowForms[type].map((form,i)=>{
    const known=knowsArrowForm(type,i);
    const status=voyageForm===i?'已装备':known?'装备':i===1?'用此箭击破任一首领解锁':'用此箭击破终局首领解锁';
    return [form.name+' · '+status+'　'+form.description,()=>{
      if(phase!=='smith' || voyageArrow!==type || !knowsArrowForm(type,i))return;
      voyageForm=i;updateRoomHud();writeVoyage();closeBaseFacility();
    },{disabled:!known || voyageForm===i}];
  });
  actions.push(['返回箭匠',()=>showSmith()]);
  panel(type+'箭 · 选择本航次的形态。'+masteryLabel(type,true),actions);
}

function showSilenceSettings(){
  if(phase!=='mirror' || !archiveEnabled || !roomVersion)return;
  const limit=unlockedSilence(),select=document.createElement('select'),label=document.createElement('label');
  for(let i=0;i<=Math.max(limit,silenceLevel);i++)select.add(new Option(i?'静默 '+i+' 级':'常规航次',String(i)));
  select.value=String(silenceLevel);select.id='silence-level';
  panel(limit?'静默等级 · 各级条件累积生效，击破终局首领可解锁下一级。':'击破终局首领后，可从静默 1 级开始挑战。',[
    ['应用到本次出航',()=>{
      const value=Number(select.value);
      if(phase!=='mirror' || !validSilence(value) || (value!==silenceLevel && value>unlockedSilence()))return;
      silenceLevel=value;chart=voyageChart(0);writeVoyage();showMirror('本次出航 · '+(value?'静默 '+value+' 级':'常规航次'));
    }],['返回镜舱',()=>showMirror()]
  ]);
  const group=document.createElement('div');group.className='silence-settings';
  label.htmlFor=select.id;label.textContent='本次难度';group.append(label,select);
  const active=document.createElement('p');active.setAttribute('aria-live','polite');
  select.onchange=()=>{const i=Number(select.value);active.textContent=i?'第 '+i+' 级新增条件 · '+silenceRules[i-1]:'使用常规舱室与战斗规则。';};
  select.onchange();group.append(active);
  const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ol');
  summary.textContent='查看 20 级条件';
  for(const rule of silenceRules){const row=document.createElement('li');row.textContent=rule;list.append(row);}
  details.append(summary,list);group.append(details);
  instruments.panel.querySelector('.panel-copy').after(group);select.focus({preventScroll:true});
}

function unclaimedAchievements(wallet){
  return Object.keys(achievements).filter(id=>archiveFacts.has('achievement/'+id) && !wallet.claimed?.includes(id));
}
const achievementPayout=ids=>ids.reduce((sum,id)=>sum+achievements[id][2],0);
function claimAchievement(id){
  if(!archiveEnabled)return;
  withEchoLock(()=>{
    const wallet=readMeta()??meta,claimed=wallet.claimed??[];
    const pending=unclaimedAchievements(wallet).filter(key=>id==='all' || key===id);
    let message='该成就的残响已领取。';
    if(pending.length){
      const amount=achievementPayout(pending),next={...wallet,echoes:wallet.echoes+amount,claimed:[...claimed,...pending]};
      try{
        localStorage.setItem(metaKey,JSON.stringify(next));Object.assign(meta,next);
        message='领取 '+amount+' 残响，当前余额 '+next.echoes+'。';sound.play('coin');
      }catch{message='本机未能保存奖励，可以再次领取。';}
    }
    if(phase==='menu' && !journalView.hidden){renderAchievements();document.getElementById('archive-status').textContent=message;}
  });
}
function archiveRow(host,title,text){
  const row=document.createElement('div'),name=document.createElement('strong'),copy=document.createElement('p');
  row.className='archive-row';name.textContent=title;copy.textContent=text;row.append(name,copy);host.append(row);return row;
}
function renderAchievements(){
  const host=document.getElementById('archive-achievements'),wallet=readMeta()??meta,claimed=wallet.claimed??[];
  const pending=unclaimedAchievements(wallet),all=document.getElementById('claim-all');
  all.hidden=!pending.length;
  all.textContent='全部领取 · '+achievementPayout(pending)+' 残响';
  all.onclick=()=>claimAchievement('all');
  host.replaceChildren();
  let count=0;
  const order=id=>pending.includes(id)?0:claimed.includes(id)?2:1;
  for(const [id,[name,rule,amount]] of Object.entries(achievements).sort(([a],[b])=>order(a)-order(b))){
    const earned=archiveFacts.has('achievement/'+id) || claimed.includes(id);
    if(earned)count++;
    const row=archiveRow(host,name,rule+'　'+amount+' 残响');
    if(earned && !claimed.includes(id)){
      const button=document.createElement('button');button.className='menu-back';button.type='button';
      button.textContent='领取 '+amount+' 残响';button.dataset.claim=id;button.onclick=()=>claimAchievement(id);row.append(button);
    }else{
      const state=document.createElement('small');state.textContent=claimed.includes(id)?'已领取':'未达成';row.append(state);
    }
  }
  document.getElementById('achievement-count').textContent='成就 · '+count+' / '+Object.keys(achievements).length+(pending.length?'　'+pending.length+' 项可领取':'');
}
function recoverJournalArchive(entries){
  recoverArchive(null,[],knowsSilentArrow()?4:knowsHeavyArrow()?2:knowsTwinArrow()?1:0);
  for(const entry of entries){
    if(entry.comparison || !entry.trails.length)continue;
    const s=entry.trails.length-1,map=generateChart(entry.seed,voyageOrder(entry.bossRulesVersion)[s],entry.dockLayout,entry.coreLayout,entry.roomVersion??0,entry.silenceLevel??0,entry.bossRoster,entry.bossRulesVersion);
    if(entry.trails[voyageOrder(entry.bossRulesVersion).indexOf(2)]?.length)discover('arrival/core');
    const cleared=s+Number(entry.won && map.boss!=null && entry.trails[s].at(-1)===map.boss);
    recoverArchive(entry.arrow,entry.owned,cleared,entry.logs,entry.silenceLevel??0,entry.bossRoster,entry.bossRulesVersion);
    if(entry.won && entry.stats?.finals)recordStyleBadges(entry.stats.finals);
    if(entry.stats?.longest>=12)discover('achievement/chain');
    if(cleared && entry.stats?.partial===false && entry.stats.hurt===0)discover('achievement/clean');
  }
}
function createModuleFilters(list,refresh){
  document.getElementById('codex-filters')?.remove();
  const box=document.createElement('div');box.id='codex-filters';
  const fields={};
  function field(key,label,options){
    const input=document.createElement('select');
    input.setAttribute('aria-label',label);input.id='codex-'+key;
    input.add(new Option('全部'+label,''));
    for(const [value,text] of Object.entries(options))input.add(new Option(text,value));
    input.onchange=refresh;box.append(input);fields[key]=input;
  }
  field('quality','品质',qualityNames);
  field('band','频段',{'0':'跃频','3':'标频','6':'截频',none:'无频段'});
  field('arrow','箭型',{shared:'通用',...Object.fromEntries(Object.keys(arrowTypes).map(name=>[name,name+'箭专属']))});
  field('state','解锁状态',{seen:'已收录',unknown:'未收录',unlocked:'已解锁',locked:'尚未解锁'});
  const reset=document.createElement('button');reset.type='button';reset.className='menu-back';reset.textContent='清除筛选';
  reset.onclick=()=>{for(const input of Object.values(fields))input.value='';refresh();};
  box.append(reset);list.before(box);
  const wallet=readMeta()??meta;
  const arrowReady={标准:true,双生:knowsTwinArrow(),重鸣:knowsHeavyArrow(),共振:catchProgress().total>=100,静默:knowsSilentArrow()};
  function unlocked(card){
    return inPoolVersion(card.id,currentPoolVersion) && (!card.arrow || arrowReady[card.arrow]) && (!tuningIds.includes(card.id) || wallet.unlocked.includes(card.id));
  }
  function matches(card){
    const {quality,arrow,band,state}=fields,known=archiveFacts.has('module/'+card.id);
    if(quality.value && quality.value!==card.quality)return false;
    if(arrow.value && arrow.value!==(card.arrow??'shared'))return false;
    if(band.value && (band.value==='none'?card.roots.length:!card.roots.includes(Number(band.value))))return false;
    if(state.value==='seen' || state.value==='unknown')return known===(state.value==='seen');
    return !state.value || unlocked(card)===(state.value==='unlocked');
  }
  return {box,matches,unlocked};
}
function renderArchive(entries){
  const host=document.getElementById('journal-archive');host.hidden=!archiveEnabled;
  if(!archiveEnabled)return;
  retryDiscoveries();recoverJournalArchive(entries);
  eventIndex(host);
  bestIndex(host,(readMeta()??meta).bestRuns??{});
  const collection=document.getElementById('zone-collection')??reportNode('p','','');
  collection.id='zone-collection';
  collection.textContent=atlasProgress()+' · 五箭技巧 '+arrowTaskCount()+'/5'+(arrowTaskCount()===5?' · 五色弧已入衣柜':'');
  host.prepend(collection);
  const stories=[['sector/4',...relayStory],...sectorStories.map((row,i)=>['sector/'+i,...row]),
    ...Object.entries(arrowStories).map(([arrow,row])=>['memory/'+arrow,...row]),
    ...loreLines.map((line,i)=>['passenger/'+i,'乘客的录音 · '+(i+1),line.replace(/^日志：/,'')]),['ending',...trueEnding],
    ...Object.entries(silenceLetters).map(([level,row])=>['letter/'+level,...row])];
  const storyHost=document.getElementById('archive-stories');storyHost.replaceChildren();
  const known=stories.filter(([id])=>archiveFacts.has(id));
  document.getElementById('story-count').textContent='航站拾遗 · '+known.length+' / '+stories.length;
  for(const [,name,copy] of known)archiveRow(storyHost,name,copy);
  const codex={
    enemy:labels.flatMap((name,i)=>i===rigPartType?[]:[['enemy/'+i,name,regionalUnit(i)?.[2]??enemyNotes[i]??interactionNotes[i]?.[0]??rotationBosses[i-firstRotationType]?.notes[0]]]),
    module:moduleCatalog.map(c=>['module/'+c.id,c.name,qualityNames[c.quality]+' · '+moduleDescription(c,!journalAtBase)]),
    arrow:Object.entries(arrowTypes).map(([name,a])=>{
      const forms=arrowForms[name].filter((f,i)=>i && knowsArrowForm(name,i)).map(f=>f.name);
      return ['arrow/'+name,name+'箭',a.description+(forms.length?' 已开放形态为'+forms.join('、')+'。':'')+' '+masteryLabel(name,true)];
    }),
    phase:phaseNotes.flatMap((notes,s)=>notes.map((note,i)=>['phase/'+s+'/'+(i+1),planFor(s).bossName+' · 第 '+(i+1)+' 阶段',note])).concat(rotationBosses.flatMap((spec,j)=>(interactionNotes[firstRotationType+j]??spec.notes).map((note,i)=>['boss-phase/'+(firstRotationType+j)+'/'+(i+1),spec.name+' · 第 '+(i+1)+' 阶段',note])))
  };
  const select=document.getElementById('codex-kind'),list=document.getElementById('archive-codex');
  const filters=createModuleFilters(list,()=>select.onchange());
  select.onchange=()=>{
    const isModule=select.value==='module';filters.box.hidden=!isModule;
    if(select.value==='relic'){
      document.getElementById('codex-count').textContent=relicKeys.length+' 件 · 每航次最多 '+relicLimit+' 件 · 自动生效';
      list.replaceChildren();
      for(const id of relicKeys){
        const [name,grade,description]=relicCatalog[id],row=archiveRow(list,name+' · '+grade,description);
        const icon=relicIcon(id);row.querySelector('strong').prepend(icon);
        if(grade==='首领')row.append(reportNode('small','',planFor(zoneRelic.indexOf(id)).name+'首领奖励'));
      }
      return;
    }
    if(isModule){
      const matching=moduleCatalog.filter(card=>!movedToRelics.has(card.id) || archiveFacts.has('module/'+card.id)).filter(filters.matches);
      const count=matching.filter(card=>archiveFacts.has('module/'+card.id)).length;
      document.getElementById('codex-count').textContent='符合 '+matching.length+' 件 · 已收录 '+count;
      list.replaceChildren();
      const unseen=new Map();
      for(const card of matching){
        const [key,name,text]=codex.module[card.id],known=archiveFacts.has(key);
        const detail=movedToRelics.has(card.id)?'旧版航次限定':filters.unlocked(card)?'已解锁':card.arrow?'需解锁'+card.arrow+'箭':'调音台待解锁';
        if(!known){
          const group=detail==='已解锁'?'可在航程中发现':detail;
          unseen.set(group,(unseen.get(group)??0)+1);
          continue;
        }
        const row=archiveRow(list,name,text);
        row.append(reportNode('small','',detail));
      }
      if(unseen.size)archiveRow(list,'尚未收录 '+(matching.length-count)+' 件',[...unseen].map(([key,n])=>key+' '+n+' 件').join(' · '));
      if(!matching.length)list.append(reportNode('p','','没有符合条件的模块，请清除筛选后重试。'));
      return;
    }
    const rows=codex[select.value],seen=rows.filter(([id])=>archiveFacts.has(id));
    document.getElementById('codex-count').textContent='已收录 '+seen.length+' / '+rows.length;
    list.replaceChildren();
    for(const [id,name,copy] of seen){
      const row=archiveRow(list,name,copy);
      if(select.value==='enemy'){
        const image=reportNode('canvas','codex-enemy');
        image.width=80;image.height=44;image.setAttribute('aria-hidden','true');
        paintEnemyPortrait(image.getContext('2d'),Number(id.slice('enemy/'.length)));
        row.prepend(image);
      }
    }
  };
  select.onchange();renderAchievements();
  renderCareer(host);
}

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
  panel(type+'箭 · 选择本航次的形态',actions);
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

function claimAchievement(id){
  if(!archiveEnabled || !Object.hasOwn(achievements,id) || !archiveFacts.has('achievement/'+id))return;
  withEchoLock(()=>{
    const wallet=readMeta()??meta,claimed=wallet.claimed??[];
    let message='该成就的残响已领取。';
    if(!claimed.includes(id)){
      const amount=achievements[id][2],next={...wallet,echoes:wallet.echoes+amount,claimed:[...claimed,id]};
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
  const host=document.getElementById('archive-achievements'),claimed=(readMeta()??meta).claimed??[];
  host.replaceChildren();
  let count=0;
  for(const [id,[name,rule,amount]] of Object.entries(achievements)){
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
  document.getElementById('achievement-count').textContent='成就 · '+count+' / '+Object.keys(achievements).length;
}
function recoverJournalArchive(entries){
  recoverArchive(null,[],knowsSilentArrow()?4:knowsHeavyArrow()?2:knowsTwinArrow()?1:0);
  for(const entry of entries){
    if(entry.comparison || !entry.trails.length)continue;
    const s=entry.trails.length-1,map=generateChart(entry.seed,s,entry.dockLayout,entry.coreLayout,entry.roomVersion??0,entry.silenceLevel??0,entry.bossRoster);
    if(entry.trails[2]?.length)discover('arrival/core');
    const cleared=s+Number(entry.won && map.boss!=null && entry.trails[s].at(-1)===map.boss);
    recoverArchive(entry.arrow,entry.owned,cleared,entry.logs,entry.silenceLevel??0);
    if(entry.stats?.longest>=12)discover('achievement/chain');
    if(cleared && entry.stats?.partial===false && entry.stats.hurt===0)discover('achievement/clean');
  }
}
function renderArchive(entries){
  const host=document.getElementById('journal-archive');host.hidden=!archiveEnabled;
  if(!archiveEnabled)return;
  retryDiscoveries();recoverJournalArchive(entries);
  const stories=[...sectorStories.map((row,i)=>['sector/'+i,...row]),
    ...Object.entries(arrowStories).map(([arrow,row])=>['memory/'+arrow,...row]),
    ...loreLines.map((line,i)=>['passenger/'+i,'乘客的录音 · '+(i+1),line.replace(/^日志：/,'')]),['ending',...trueEnding]];
  const storyHost=document.getElementById('archive-stories');storyHost.replaceChildren();
  const known=stories.filter(([id])=>archiveFacts.has(id));
  document.getElementById('story-count').textContent='航站拾遗 · '+known.length+' / '+stories.length;
  for(const [,name,copy] of known)archiveRow(storyHost,name,copy);
  const codex={
    enemy:labels.slice(0,rigPartType).map((name,i)=>['enemy/'+i,name,enemyNotes[i]??rotationBosses[i-firstRotationType]?.notes[0]]),
    module:moduleCatalog.map(c=>['module/'+c.id,c.name,qualityNames[c.quality]+' · '+(journalAtBase?moduleDescription(c):c.description)]),
    arrow:Object.entries(arrowTypes).map(([name,a])=>{
      const forms=arrowForms[name].filter((f,i)=>i && knowsArrowForm(name,i)).map(f=>f.name);
      return ['arrow/'+name,name+'箭',a.description+(forms.length?' 已开放形态：'+forms.join('、')+'。':'')];
    }),
    phase:phaseNotes.flatMap((notes,s)=>notes.map((note,i)=>['phase/'+s+'/'+(i+1),sectorPlans[s].bossName+' · 第 '+(i+1)+' 阶段',note])).concat(rotationBosses.flatMap((spec,j)=>spec.notes.map((note,i)=>['boss-phase/'+(firstRotationType+j)+'/'+(i+1),spec.name+' · 第 '+(i+1)+' 阶段',note])))
  };
  const select=document.getElementById('codex-kind'),list=document.getElementById('archive-codex');
  select.onchange=()=>{
    const rows=codex[select.value],seen=rows.filter(([id])=>archiveFacts.has(id));
    document.getElementById('codex-count').textContent='已收录 '+seen.length+' / '+rows.length;
    list.replaceChildren();for(const [,name,copy] of seen)archiveRow(list,name,copy);
  };
  select.onchange();renderAchievements();
}

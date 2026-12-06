// Only independent playtest voyages keep a history of the choices shown to the player.
let trialDraft=null;
const trialSources=['舱室奖励','商店','隐藏商人','失真回波'];
const trialNote=document.getElementById('trial-note');

function loadTrialDraft(saved,partial=false){
  if(!trialMode)return null;
  const cardList=ids=>Array.isArray(ids) && ids.length<=3 && ids.every(id=>playableModuleIds.has(id));
  const validOffer=row=>row && trialSources.includes(row.source) && Number.isInteger(row.sector) && sectorPlans[row.sector] &&
    Number.isInteger(row.layer) && row.layer>0 && typeof row.closed==='boolean' &&
    cardList(row.offered) && cardList(row.available) && row.available.every(id=>row.offered.includes(id)) &&
    cardList(row.picked) && row.picked.every(id=>row.available.includes(id));
  if(saved && typeof saved.partial==='boolean' && Array.isArray(saved.offers) && saved.offers.every(validOffer)){
    return {partial:saved.partial,offers:saved.offers,note:typeof saved.note==='string'?saved.note.slice(0,trialNote.maxLength):''};
  }
  return {partial,offers:[],note:''};
}

function recordTrialOffer(source,offered,available=offered){
  if(!trialDraft || !currentNode())return null;
  const {layer}=currentNode();
  const last=trialDraft.offers.at(-1);
  // Repainting or loading an open shelf is the same decision. Restocking closes it first.
  if(last && !last.closed && last.sector===sector && last.layer===layer && last.source===source &&
    last.offered.length===offered.length && last.offered.every((id,i)=>id===offered[i]))return last;
  const row={sector,layer,source,offered:[...offered],available:[...available],picked:[],closed:false};
  trialDraft.offers.push(row);
  return row;
}

function closeTrialOffer(offer,picked){
  if(!offer || offer.closed)return;
  if(picked!==undefined)offer.picked.push(picked);
  offer.closed=true;
}

function trialDraftText(){
  const {offers,partial}=trialDraft;
  const node=currentNode(),outerBoss=sector===0?chart.steps:completedRoutes[0].length;
  const outerLayer=sector===0?(node?.layer??0):outerBoss;
  const isLegend=id=>moduleCatalog[id].quality==='legendary',isDual=id=>cardKind(id)==='dual';
  const firstGold=offers.find(row=>row.sector===0 && row.offered.some(isLegend));
  function goldBefore(layer){
    if(firstGold && firstGold.layer<layer)return '已见（外环 L'+firstGold.layer+'）';
    if(partial)return '此前记录不全';
    return outerLayer>=layer?'未见':'尚未抵达';
  }
  const closed=offers.filter(row=>row.closed),dual=closed.filter(row=>row.offered.some(isDual));
  const label=id=>moduleCatalog[id].name;
  const inactive=owned.filter(id=>isLegend(id) && !rewardHistory.activated.includes(id));
  const lines=[
    (trialMode==='recall'?'固定种子试玩':'随机种子试玩')+' · 种子 '+seed+' · '+voyageArrow+'箭',
    '航次 '+voyageId+' · '+(revealed?(health>0?'返航':'战败'):'进行中')+' · '+(node?sectorPlans[sector].name+' L'+node.layer:'中转舱'),
    currentReportSummary(),
    '已抵达外环首领　'+(outerLayer>=outerBoss?'是':'否'),
    '外环整备前见传说　'+goldBefore(outerBoss-1)+'　　外环首领前见传说　'+goldBefore(outerBoss),
    '已结束 '+closed.length+' 屏，其中出现双频 '+dual.length+' 屏，可选 '+dual.filter(row=>row.available.some(isDual)).length+
      ' 屏，实际选取 '+dual.filter(row=>row.picked.some(isDual)).length+' 屏',
    '持有且尚未触发的传说　'+(inactive.map(label).join('、')||'无')
  ];
  if(partial)lines.push('本航次从续玩时开始记录牌面。');
  lines.push('','选牌明细');
  for(const row of offers){
    const names=row.offered.map(id=>label(id)+'（'+qualityNames[moduleCatalog[id].quality]+(row.available.includes(id)?'':'，当时不可选')+'）');
    const picked=row.picked.map(label).join('、') || (row.closed?'未选取':'待选');
    lines.push(sectorPlans[row.sector].name+' L'+row.layer+' · '+row.source+'　'+(names.join('、')||'无可展示模块')+' → '+picked);
  }
  if(!offers.length)lines.push('尚无牌面。');
  return lines.join('\n');
}

function renderTrialDraft(){
  const section=document.getElementById('trial-report');
  section.hidden=!trialDraft || Boolean(training);
  if(!section.hidden){
    trialNote.value=trialDraft.note;
    document.getElementById('trial-offers').textContent=trialDraftText();
  }
}

trialNote.oninput=()=>{if(trialDraft)trialDraft.note=trialNote.value.slice(0,300);};
trialNote.onchange=()=>{
  if(!trialDraft || training)return;
  if(!revealed){writeVoyage();return;}
  const id=voyageId,note=trialDraft.note;
  withEchoLock(()=>{
    const wallet=readMeta(),entry=wallet?.journal.find(e=>e.id===id);
    if(!entry?.trialText || entry.trialNote===note)return;
    entry.trialNote=note;
    try{localStorage.setItem(metaKey,JSON.stringify(wallet));Object.assign(meta,wallet);}catch{}
  });
};
function trialSummary(draft,note){
  return draft+(note.trim()?'\n\n试玩者的收箭说明\n'+note.trim():'');
}
function downloadTrialReport(runSeed,id,draft,note,records){
  const text=trialSummary(draft,note)+'\n\n战斗战报\n'+(records.join('\n')||'尚无战斗记录。');
  const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='哨箭-试玩-'+runSeed+'-'+id+'.txt';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.getElementById('trial-export').onclick=()=>{
  if(trialDraft && !training)downloadTrialReport(seed,voyageId,trialDraftText(),trialDraft.note,logs);
};

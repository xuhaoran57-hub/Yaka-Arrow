const rewardPrices={reroll:2,lock:3,banish:4};

function rememberModules(ids){
  for(const id of ids)discover('module/'+id);
  if(rewardHistory.version!==1)return;
  for(const id of ids)if(!rewardHistory.seen.includes(id))rewardHistory.seen.push(id);
}
// Retained cards keep their first-view badge until they actually leave the screen.
function markOfferSeen(choice,ids,retained=[]){
  if(rewardHistory.version!==1){rememberModules(ids);return;}
  const oldFresh=choice.fresh??[];
  choice.fresh=ids.filter(id=>!rewardHistory.seen.includes(id) || (retained.includes(id) && oldFresh.includes(id)));
  rememberModules(ids);
}
function pickRewardReplacement(options,index,candidates,peak,rand,band){
  const held=options.filter((_,i)=>i!==index).map(id=>moduleCatalog[id]);
  const current=moduleCatalog[options[index]].quality;
  const preferred=offerGrades[peak].includes(current)?current:peak;
  return pickOfferCard(candidates,held,owned,preferred,rand,band) ??
    pickOfferCard(candidates,held,owned,peak,rand,band);
}
function previewRewardReroll(choice,locked=choice.locked){
  let state=rng;
  const rand=()=>{
    state=nextRandomState(state);
    return state/4294967296;
  };
  const pool=voyagePool(),previous=choice.options,tier=voyageDraftTier(choice.tier,true);
  const {options,peak}=drawModuleOffer(pool,owned,tier,rand,rewardHistory,choice.band,voyageArrow,previous,locked??null,previous.length===4?4:3);
  let changed=options.some(id=>!previous.includes(id));
  if(!changed){
    // Try one fresh card within the new roll, keeping any guaranteed challenge legend.
    const fresh=moduleOptions(pool,owned,voyageArrow).filter(card=>!previous.includes(card.id));
    for(let i=options.length-1;i>=0;i--){
      if(options[i]===locked)continue;
      const keepLegend=choice.tier==='challenge' && moduleCatalog[options[i]].quality==='legendary';
      const candidates=keepLegend?fresh.filter(card=>card.quality==='legendary'):fresh;
      const card=pickRewardReplacement(options,i,candidates,peak,rand,choice.band);
      if(card){
        options[i]=card.id;
        changed=true;
        break;
      }
    }
  }
  return changed?{options,peak,rng:state}:null;
}
function eliteRedraw(choice){
  return bossRulesVersion>=8 && choice.tier==='elite' && currentNode()?.type==='elite' && !choice.eliteUsed;
}
function changeReward(choice,action,id,offer){
  if(pendingReward!==choice || choice.tier==='roots' || !choice.tier || rewardHistory.version!==1)return;
  const elite=action==='reroll' && eliteRedraw(choice);
  const free=elite || (action==='reroll' && (freeGear() || mirrorAvailable('redraw')));
  const cost=free?0:rewardPrices[action]??0,index=choice.options.indexOf(id),locked=choice.locked;
  if(crystals<cost || (action!=='reroll' && index===-1))return;
  if(action==='lock'){
    if(locked!==undefined || choice.options.length<2 || !previewRewardReroll(choice,id))return;
    choice.locked=id;
  }else if(action==='unlock'){
    if(locked!==id)return;
    delete choice.locked;
  }else{
    const old=choice.options;
    let options,retained;
    if(action==='reroll'){
      const roll=previewRewardReroll(choice);
      if(!roll)return;
      options=roll.options;
      choice.peak=roll.peak;
      rng=roll.rng;
      retained=locked===undefined?[]:[locked];
    }else if(action==='banish'){
      if(id===locked || rewardHistory.banished.includes(id))return;
      // First deals and older saves use the visible maximum. After a reroll a pinned card can exceed the new cap.
      const peak=choice.peak??offerGrades.legendary.find(grade=>old.some(cardId=>moduleCatalog[cardId].quality===grade));
      const candidates=moduleOptions(voyagePool(),owned,voyageArrow).filter(card=>!old.includes(card.id));
      const card=pickRewardReplacement(old,index,candidates,peak,random,choice.band);
      choice.peak=peak;
      retained=old.filter(cardId=>cardId!==id);
      options=[...old];options.splice(index,1,...(card?[card.id]:[]));
      rewardHistory.banished.push(id);
      if(rewardHistory.reserved===id)cancelReservation();
    }else return;
    if(offer){offer.edit=action;if(free)offer.free=true;if(action==='banish')offer.banished=id;}
    closeTrialOffer(offer);
    choice.options=options;
    markOfferSeen(choice,options,retained);
    if(options.some(card=>moduleCatalog[card].quality==='legendary'))rewardHistory.seenLegendary=true;
  }
  const keyboard=instruments.panel.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
  if(elite)choice.eliteUsed=true;
  else if(free && freeGear()){relicKit().gearAt=sector;relicPulse('gear');}
  else if(free)rewardHistory.redrawAt=sector;
  if(cost)spendCrystals(cost,({lock:'锁定',reroll:'重抽',banish:'放逐'})[action],id);
  sound.play('coin');showReward();updateBattleHud();writeVoyage();
  if(keyboard){
    const next=instruments.panel.querySelector('[data-reward-action="reroll"]:enabled')??instruments.panel.querySelector('button:enabled');
    next?.focus({preventScroll:true});
  }
}
function rewardToolbar(choice,mode,offer){
  const bar=document.createElement('div');
  bar.className='reward-tools';bar.setAttribute('role','group');bar.setAttribute('aria-label','构筑操作');
  const wallet=document.createElement('strong');wallet.textContent='晶币 '+crystals;bar.append(wallet);
  wallet.prepend(serviceIcon('crystal'));
  function button(key,text,action,disabled=false){
    const b=document.createElement('button');b.type='button';b.dataset.rewardAction=key;b.textContent=text;b.disabled=disabled;
    if(serviceGlyphs[key])b.prepend(serviceIcon(key));
    b.onclick=()=>{if(bar.isConnected && pendingReward===choice)action();};bar.append(b);
  }
  function selectMode(next){
    showModules(choice,next);
    instruments.panel.querySelector('button.module-card:enabled')?.focus({preventScroll:true});
  }
  if(mode){
    const prompt=document.createElement('span');prompt.textContent=mode==='lock'?'选择一张重抽时保留的牌':'选择一张牌，本航次将停止提供';
    bar.append(prompt);button('cancel','返回选卡',()=>showModules(choice));
  }else{
    const elite=eliteRedraw(choice),cost=elite || freeGear() || mirrorAvailable('redraw')?0:rewardPrices.reroll;
    button('reroll','重抽 · '+(elite?'精英免费':cost || '免费'),()=>changeReward(choice,'reroll',null,offer),crystals<cost || !previewRewardReroll(choice));
    if(choice.locked!==undefined)button('unlock','解除锁定',()=>changeReward(choice,'unlock',choice.locked,offer));
    else button('lock','锁定 · '+rewardPrices.lock,()=>selectMode('lock'),crystals<rewardPrices.lock || choice.options.length<2 || !choice.options.some(id=>previewRewardReroll(choice,id)));
    button('banish','放逐 · '+rewardPrices.banish,()=>selectMode('banish'),crystals<rewardPrices.banish || !choice.options.some(id=>id!==choice.locked));
  }
  instruments.panel.append(bar);
}

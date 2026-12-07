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
function replacements(options,index,pool,tier){
  const held=options.filter((_,i)=>i!==index).map(id=>moduleCatalog[id]);
  let possible=pool.filter(card=>!options.includes(card.id) && fitsOffer(card,held,owned));
  // Rerolling cannot lose a challenge's guaranteed legend while that legend remains available.
  if(tier==='challenge' && moduleCatalog[options[index]].quality==='legendary')possible=possible.filter(c=>c.quality==='legendary');
  return possible;
}
function rerollableSlots(choice){
  const candidates=moduleOptions(voyagePool(),owned,voyageArrow);
  return choice.options.filter((_,i)=>replacements(choice.options,i,candidates,choice.tier).length);
}
function changeReward(choice,action,id,offer){
  if(pendingReward!==choice || choice.tier==='roots' || !choice.tier || rewardHistory.version!==1)return;
  const cost=rewardPrices[action]??0,index=choice.options.indexOf(id),locked=choice.locked;
  if(crystals<cost || (action!=='reroll' && index===-1))return;
  if(action==='lock'){
    if(locked!==undefined || !rerollableSlots(choice).some(other=>other!==id))return;
    choice.locked=id;
  }else if(action==='unlock'){
    if(locked!==id)return;
    delete choice.locked;
  }else{
    const old=choice.options,priorRng=rng,pool=voyagePool(),candidates=moduleOptions(pool,owned,voyageArrow);
    let options,retained;
    if(action==='reroll'){
      options=drawModules(pool,owned,voyageDraftTier(choice.tier,true),random,rewardHistory,choice.band,voyageArrow,old,locked??null);
      if(!options.some(card=>!old.includes(card))){
        // A nearly exhausted pool may roll the same cards. Change a legal slot or leave the wallet and RNG alone.
        options=[...old];
        for(let i=old.length-1;i>=0;i--){
          if(old[i]===locked)continue;
          const alternatives=replacements(old,i,candidates,choice.tier);
          const card=pickOfferCard(alternatives,[],owned,moduleCatalog[old[i]].quality,random,choice.band) ??
            pickOfferCard(alternatives,[],owned,'legendary',random,choice.band);
          if(card){options[i]=card.id;break;}
        }
      }
      if(!options.some(card=>!old.includes(card))){rng=priorRng;return;}
      retained=locked===undefined?[]:[locked];
    }else if(action==='banish'){
      if(id===locked || rewardHistory.banished.includes(id))return;
      const possible=replacements(old,index,candidates,null);
      const card=pickOfferCard(possible,[],owned,moduleCatalog[id].quality,random,choice.band) ??
        pickOfferCard(possible,[],owned,'legendary',random,choice.band);
      retained=old.filter(cardId=>cardId!==id);
      options=[...old];options.splice(index,1,...(card?[card.id]:[]));
      rewardHistory.banished.push(id);
    }else return;
    if(offer){offer.edit=action;if(action==='banish')offer.banished=id;}
    closeTrialOffer(offer);
    choice.options=options;
    markOfferSeen(choice,options,retained);
    if(options.some(card=>moduleCatalog[card].quality==='legendary'))rewardHistory.seenLegendary=true;
  }
  const keyboard=instruments.panel.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
  crystals-=cost;
  sound.play('coin');showReward();updateBattleHud();writeVoyage();
  if(keyboard){
    const next=instruments.panel.querySelector('[data-reward-action="reroll"]:enabled')??instruments.panel.querySelector('button:enabled');
    next?.focus({preventScroll:true});
  }
}
function rewardToolbar(choice,mode,offer){
  const bar=document.createElement('div');
  bar.className='reward-tools';bar.setAttribute('role','group');bar.setAttribute('aria-label','构筑操作');
  const wallet=document.createElement('strong');wallet.textContent='频晶 '+crystals;bar.append(wallet);
  function button(key,text,action,disabled=false){
    const b=document.createElement('button');b.type='button';b.dataset.rewardAction=key;b.textContent=text;b.disabled=disabled;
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
    const canChange=rerollableSlots(choice).some(id=>id!==choice.locked);
    button('reroll','重抽 · '+rewardPrices.reroll,()=>changeReward(choice,'reroll',null,offer),crystals<rewardPrices.reroll || !canChange);
    if(choice.locked!==undefined)button('unlock','解除锁定',()=>changeReward(choice,'unlock',choice.locked,offer));
    else button('lock','锁定 · '+rewardPrices.lock,()=>selectMode('lock'),crystals<rewardPrices.lock || choice.options.length<2 || !canChange);
    button('banish','放逐 · '+rewardPrices.banish,()=>selectMode('banish'),crystals<rewardPrices.banish || !choice.options.some(id=>id!==choice.locked));
  }
  instruments.panel.append(bar);
}

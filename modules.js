// The row index is the permanent save ID. Draft pools contain only implemented cards.
const piercingTipPercent=20;
const shieldCharges=10;
const moduleCatalog = [
  ['跃频','common','root',[0],'连续命中 3 个不同敌人，下一跳双速、双伤。'],
  ['远渡','common','branch',[0],'强化跳搜索半径增至 8 格。'],
  ['择新','common','branch',[0],'优先续跳到此次出手尚未命中的敌人。'],
  ['标频','common','root',[3],'去程标记 5 秒，回程引爆额外造成 2 点伤害。'],
  ['余震','rare','branch',[3],'引爆标记对 2 身宽内其他敌人造成 2 点伤害。'],
  ['扩幅','common','branch',[3],'回程总命中宽度增加 1 身宽。'],
  ['截频','common','root',[6],'首击打断蓄力，同一敌人随后免疫打断 3 秒。'],
  ['牵引','common','branch',[6],'打断时把目标向你拉近最多 2 身宽。'],
  ['急收','common','branch',[6],'打断后 1 秒内松手，回程速度翻倍。'],
  ['余锋','rare','branch',[0],'强化跳击破后，下一跳可穿过另一敌人造成去程伤害。'],
  ['连锁回响','rare','branch',[3],'同趟回程从第二次引爆起，引爆伤害再加 2 点。'],
  ['破势','rare','branch',[6],'打断后 2 秒内，目标受到的下次直接伤害加 2 点。'],
  ['穿甲尖','common','basic',[],'每级增加当前箭型基础去程伤害的 '+piercingTipPercent+'%。'],
  ['加速箭','common','basic',[],'去程弹速 +20%。'],
  ['快回声','common','basic',[],'回程弹速 +25%。'],
  ['返刃','common','basic',[],'回程直接伤害 +1。'],
  ['轻步','common','basic',[],'移动速度 +12%。'],
  ['加压服','common','basic',[],'体力上限 +2，并回复 2 点体力。'],
  ['失真 · 长线','rare','distortion',[],'跳跃半径 +2，放弃回程伤害与回程引爆。'],
  ['失真 · 尖啸','rare','distortion',[],'去程伤害 +2，受到伤害 +1。'],
  ['失真 · 速返','rare','distortion',[],'没有续跳目标时立即召回，回程直接伤害翻倍。'],
  ['回声探路','rare','utility',[],'门牌多显示一层，揭示下一舱的出口类型。'],
  ['跃标','rare','dual',[0,3],'强化跳命中时立即挂标并引爆一次。'],
  ['截跃','rare','dual',[6,0],'首击打断时按强化跳结算。其他打断为下一击储存一次强化。'],
  ['标截','rare','dual',[3,6],'主箭引爆标记时，也能打断目标正在进行的蓄力。'],
  ['超频','legendary','branch',[0],'强化跳或共鸣首击分裂两枚副箭。每枚对邻敌造成 3 点，回击原目标造成 5 点。'],
  ['雪崩','legendary','branch',[3],'每趟首次引爆追加 4 点，并给 3 格内最多三名邻敌挂标，0.15 秒后各爆 7 点。'],
  ['定频','legendary','branch',[6],'每舱首次主命中或成功打断，让目标易伤 2 秒。普通与精英定身并受 1.5 倍箭伤，首领受 3 倍箭伤。'],
  ['起拍','common','branch',[0],'每趟首击额外获得 1 点频能。'],
  ['追击','common','branch',[0],'续跳距离达到 3 格，该击伤害 +1。'],
  ['回旋','rare','branch',[0],'无其他续跳目标时折回存活的原目标，追加一次普通主命中。每趟限一次。'],
  ['蓄鸣','rare','branch',[0],'悬停至少 0.4 秒后主动召回，下一发首击成为强化跳。'],
  ['长链','rare','branch',[0],'抵消第 5 跳起的伤害衰减，每第 5 跳再加 2 伤害。'],
  ['永鸣','legendary','branch',[0],'本舱每第 3 次去程主命中必为强化跳，并额外获得 2 点频能。'],
  ['长印','common','branch',[3],'标记持续时间由 5 秒延长到 8 秒。'],
  ['刻痕','common','branch',[3],'再次命中带标目标，下一次引爆 +1 伤害，最多积两层。'],
  ['旁注','common','branch',[3],'首击挂标时也标记 2 格内最近的另一名敌人。'],
  ['复写','rare','branch',[3],'每趟首次主箭引爆后，给存活的目标补一枚标记。'],
  ['并印','rare','branch',[3],'每趟首次主箭引爆时，带爆 2 格内最近的一枚其他标记。'],
  ['终刻','legendary','branch',[3],'每趟首次主箭引爆后 0.4 秒追加 5 伤害，若可消耗新标记则追加 8 点。'],
  ['抢拍','common','branch',[6],'首击飞向可打断的蓄力目标时，弹速 +40%。'],
  ['泄压','common','branch',[6],'成功打断立即获得 2 点频能。'],
  ['消音','rare','branch',[6],'成功打断时清除目标 2.5 格内最近的四枚敌弹。'],
  ['返截','rare','branch',[6],'回程可打断沿途一名正在蓄力的敌人，每趟限一次。'],
  ['延拍','rare','branch',[6],'首击留下 2 秒监听，目标在期限内开始可打断蓄力时自动打断。'],
  ['寂静钟','legendary','branch',[6],'打断或共鸣首击产生半径 3 格的钟波，清弹并造成 4 点伤害，冷却 3 秒。'],
  ['宽轨','rare','dual',[0,3],'本趟每命中一个不同主目标，回程单侧半径 +0.25 格，最多 +0.75 格。'],
  ['群星归线','legendary','dual',[0,3],'主动召回时远程引爆最多四个已命中的带标目标，每枚 +2，孤标 +5。'],
  ['追频','rare','dual',[6,0],'打断后 3 秒内，接下来的两次续跳半径 +2、弹速 +30%。'],
  ['夺拍','legendary','dual',[6,0],'每舱带一次强化出发，成功打断即把强化储备补至三次。'],
  ['封签','rare','dual',[3,6],'打断时给目标与 2 格内最多两名其他敌人挂标。'],
  ['休止符','legendary','dual',[3,6],'每趟主箭首次引爆挂符 2 秒。期间打断该目标立即追加 8 点，自然到期追加 4 点。'],
  ['借势','common','exclusive',[],'主箭去程直击击破敌人后，下一次续跳搜索半径 +2 格。','标准'],
  ['换位','rare','exclusive',[],'悬停时按 E 或点箭与它换位，无敌 0.2 秒，冷却 4 秒。','标准'],
  ['交错','common','exclusive',[],'同趟两箭各直击同一目标一次，配成一对时第二击伤害 +1。','双生'],
  ['合流','rare','exclusive',[],'两支箭的回程都扫中同一目标时追加 3 伤害，每目标每趟一次。','双生'],
  ['压舱','common','exclusive',[],'松手召回时，本趟回程弹速 +25%。悬停时松手也生效。','重鸣'],
  ['重碾','rare','exclusive',[],'同趟回程伤到的第二名及以后敌人，各多受 2 点直接伤害。','重鸣'],
  ['和音','rare','exclusive',[],'共鸣首击给目标和 3 格内最近的另一名敌人挂 5 秒标记，回程引爆每枚造成 2 点伤害。','共振'],
  ['无声折线','rare','exclusive',[],'去程穿透两名不同敌人后，本趟回程伤害 +3。','静默'],
  ['三叠音','common','branch',[0],'每趟去程第 3 跳直击伤害 +2。'],
  ['归潮','rare','branch',[3],'每趟回程首次引爆标记，清除自己 2 格内最多 3 枚敌弹。'],
  ['幕间','rare','branch',[6],'每舱首次打断蓄力后，获得 1 秒无敌。'],
  ['回充护盾','legendary','utility',[],'每战获得 1 层护盾，抵挡一次伤害，保留无伤，不附加无敌。破盾后有效命中或完美接箭充能 '+shieldCharges+' 次恢复。定点反击穿盾。']
].map(([name,quality,kind,roots,description,arrow],id)=>({id,name,quality,kind,roots,description,arrow}));

const sealCutTip='标频＋截频 · 内核起每发首次回程引爆 +1，目标刚被打断或处于破绽时改为 +2。';
function moduleDescription(card,catalog=false){
  const duet=(catalog?currentBossRules:bossRulesVersion)>=22 && (catalog || (card.id===3 && has(6)) || (card.id===6 && has(3)))?' '+sealCutTip:'';
  if((catalog?currentBossRules:bossRulesVersion)>=11){
    if(card.id===0)return '连中 3 个不同敌人，下一跳双速双伤。非首领战中，强化跳的基础搜索半径再加 1 格。';
    if(card.id===3)return '去程标记 5 秒，回程引爆 +2。去程击破时，1.8 格内最多 2 个未标记的非首领目标各受 1 点伤害。'+duet;
    if(card.id===6)return '首击打断蓄力，清除目标 1.6 格内至多 2 枚敌弹，同一目标免疫打断 3 秒。'+duet;
    if(card.id===moduleEffects.silence)return '打断清弹强化至 2.5 格内最多 4 枚。';
    if(card.id===moduleEffects.split && (catalog || !silenceLevel))return card.description+'常规航次的余音首击也能分裂，副箭造成七成伤害。';
  }
  if(card.id===17 && (catalog || voyagePoolVersion>=8))return '体力上限 +2。';
  if(card.id===21 && (catalog?currentBossRules:bossRulesVersion)>=22)return '预告下一层的出口类型、战斗倾向与附加威胁。杂波仍然隐藏。';
  if(catalog)return card.description;
  if(card.id===moduleEffects.silentLine)return card.description+finaleHint('silent');
  return card.id===12 && usesLegacyPiercingTip()?'每级去程伤害 +1。':card.description;
}

const moduleEffects={jumpMark:22,cutJump:23,markCut:24,split:25,avalanche:26,tune:27,
  pursuit:29,hoverBoost:31,longChain:32,sideMark:36,rewrite:37,pairedMark:38,releaseEnergy:41,silence:42,lateBeat:44,
  rebound:30,everring:33,etch:35,aftermark:39,quickdraw:40,bell:45,
  openingBeat:28,longMark:34,returnCut:43,wideTrack:46,starRecall:47,chase:48,stealBeat:49,seal:50,rest:51,momentum:52,swap:53,cross:54,merge:55,ballast:56,crush:57,harmony:58,silentLine:59,
  thirdBeat:60,homeTide:61,interlude:62,shield:63};
const advancedTunings={60:{sector:0,cost:60},61:{sector:1,cost:120},62:{sector:2,cost:150}};
const tuningIds=[28,34,43,50,51,...Object.keys(advancedTunings).map(Number)];
const tuningPrice={common:30,rare:60,legendary:120};
const validTunings=ids=>Array.isArray(ids) && ids.length<=tuningIds.length &&
  new Set(ids).size===ids.length && ids.every(id=>tuningIds.includes(id));
const cards=moduleCatalog.filter(card=>card.id<22 || Object.values(moduleEffects).includes(card.id));
const dockUnlocks=new Set([30,33,35,39,40,45]);
const currentPoolVersion=8;
// Keep the old IDs in the catalog so archived runs still resolve their builds.
const movedToRelics=new Set([7,21,28,34,42,44,62]);
const introducedIn={46:2,47:2,32:3,38:3,44:3,48:4,49:4,58:5,59:5,60:6,61:6,62:6,63:7};
const needsJumpTarget=new Set([1,2,9,18,29,30,32,48,60]);
function inPoolVersion(id,version){
  return version>=(introducedIn[id]??1) && (version<8 || !movedToRelics.has(id));
}
function sectorCards(sector,tunings=[],arrow='标准',version=currentPoolVersion){
  return cards.filter(card=>inPoolVersion(card.id,version) && (!card.arrow || card.arrow===arrow) && (arrow!=='静默' || !needsJumpTarget.has(card.id)) && (sector!==0 || !dockUnlocks.has(card.id)) &&
    (!tuningIds.includes(card.id) || tunings.includes(card.id)));
}
const playableModuleIds=new Set(cards.map(card=>card.id));
const moduleRoots=[0,3,6];
const qualityNames={common:'普通',rare:'稀有',legendary:'传说'};
const cardKind=id=>moduleCatalog[id].kind;
const dualLegendCombos=[
  [22,26,'强化跳引爆时，雪崩会向邻敌扩散。'],
  [23,25,'首击打断可触发超频，分裂两枚副箭。'],
  [24,27,'回程引爆打断时，定频开启两秒易伤。']
];
const cardCombos=[...dualLegendCombos,[31,25,'悬停蓄鸣后召回，下一次普通首击也能分裂两枚副箭。'],
  [30,33,'回旋的折返命中也计入永鸣，孤立目标可以连续积两拍。'],
  [37,39,'复写补上的标记可供终刻消耗，延迟伤害由 5 点提高到 8 点。'],
  [40,45,'抢拍缩短飞向蓄力目标的时间，首击打断即可敲响寂静钟。'],
  [24,51,'引爆蓄力目标时，标截可立刻兑现休止符的 8 点追加伤害。'],
  [46,47,'金线引爆去程留下的标记，主箭沿加宽的回程扫过侧翼。'],
  [5,55,'扩幅同时加宽两条回程，让合流更容易扫中同一目标。'],
  [29,52,'借势把续跳连到更远的敌人，达到 3 格时追击加 1 伤害。']];
function combosWith(id,build){
  return cardCombos.filter(([left,right])=>(id===left && build.includes(right)) || (id===right && build.includes(left)));
}

function canTakeModule(card,build,arrow='标准',upgrade=false){
  if(card.arrow && card.arrow!==arrow)return false;
  if(arrow==='静默' && needsJumpTarget.has(card.id))return false;
  if(card.kind==='basic'){
    const limit=(card.id===17?1:2)+Number(upgrade);
    return build.filter(id=>id===card.id).length<limit;
  }
  if(build.includes(card.id))return false;
  if(card.kind!=='root' && !card.roots.every(root=>build.includes(root)))return false;
  // Long Line disables recall detonations. Jump Mark can still start one outbound.
  const recallLegends=[26,38,39,51];
  if((card.id===59 && build.includes(18)) || (card.id===18 && build.includes(59)))return false;
  if(build.includes(18) && (card.id===20 || card.id===moduleEffects.starRecall || card.id===moduleEffects.merge || card.id===moduleEffects.crush ||
     (recallLegends.includes(card.id) && !build.includes(moduleEffects.jumpMark))))return false;
  if(card.id===18 && (build.includes(20) || build.includes(moduleEffects.starRecall) || build.includes(moduleEffects.merge) || build.includes(moduleEffects.crush) ||
     (!build.includes(moduleEffects.jumpMark) && recallLegends.some(id=>build.includes(id)))))return false;
  if((card.id===20 && (build.includes(31)||build.includes(53))) ||
     (build.includes(20) && (card.id===31||card.id===53)))return false;
  return true;
}

function moduleOptions(pool,build,arrow='标准'){
  return pool.filter(card=>card.kind!=='distortion' && canTakeModule(card,build,arrow));
}

function drawDistortions(pool,build,rand,arrow='标准'){
  const options=pool.filter(card=>card.kind==='distortion' && canTakeModule(card,build,arrow));
  const result=[];
  while(options.length && result.length<2){
    const index=Math.floor(rand()*options.length);
    result.push(options.splice(index,1)[0].id);
  }
  return result;
}

// Each roll sets the highest quality of the entire offer. The other slots can
// introduce a second root or support the current build, without duplicating a card.
function voyageDraftTier(tier,expanded){
  if(expanded)return ({normal:'fullNormal',elite:'fullElite',threat:'fullThreat'})[tier]??tier;
  return tier==='challenge'?'elite':tier;
}
function fitsOffer(card,chosen,build){
  if(chosen.includes(card))return false;
  if(card.quality==='legendary' && chosen.some(c=>c.quality==='legendary'))return false;
  return !(card.kind==='basic' && build.includes(card.id) && chosen.some(c=>c.kind==='basic' && build.includes(c.id)));
}
const offerGrades={legendary:['legendary','rare','common'],rare:['rare','common'],common:['common']};
function pickOfferCard(options,chosen,build,quality,rand,band,prefer,avoid=[]){
  for(const grade of offerGrades[quality]){
    let choices=options.filter(card=>card.quality===grade && fitsOffer(card,chosen,build));
    if(!choices.length)continue;
    const fresh=choices.filter(card=>!avoid.includes(card.id));
    if(fresh.length)choices=fresh;
    const preferred=prefer?choices.filter(prefer):[];
    if(preferred.length)choices=preferred;
    const weighted=choices.concat(choices.filter(card=>card.roots.includes(moduleRoots[band])));
    return weighted[Math.floor(rand()*weighted.length)];
  }
}
function drawModuleOffer(pool,build,source,rand,history,band=null,arrow='标准',previous=[],locked=null,size=3){
  if(source==='roots')return {options:[...moduleRoots],peak:'common'};
  const options=moduleOptions(pool,build,arrow),chosen=locked===null?[]:[moduleCatalog[locked]];
  const roll=rand();
  let gold=.12, silver=.28;
  if(source==='fullNormal'){gold=.05;silver=.25;}
  if(source==='threat'){gold+=silver;silver=1-gold;}
  if(source==='fullThreat'){gold=.30;silver=.70;}
  if(source==='fullElite'){gold=.20;silver=.80;}
  if(source==='elite' || source==='boss'){gold=.30;silver=1-gold;}
  if(source==='rescue' || source==='prep'){gold=.20;silver=.80;}
  if(source==='prep' && history.screens>=2 && !history.seenLegendary){gold=.35;silver=.65;}
  if(source==='challenge'){gold=1;silver=0;}
  const peak=roll<gold?'legendary':roll<gold+silver?'rare':'common';
  function take(quality,prefer){
    if(chosen.length===size)return;
    const card=pickOfferCard(options,chosen,build,quality,rand,band,prefer,previous);
    if(card)chosen.push(card);
  }
  take(peak);
  const offerRoot=history.screens===0 && moduleRoots.filter(id=>build.includes(id)).length===1 &&
    !chosen.some(card=>card.kind==='root');
  const sideQuality=()=>peak!=='common' && rand()<.30?'rare':'common';
  if(offerRoot)take('common',card=>card.kind==='root');
  else take(sideQuality(),card=>card.roots.some(id=>build.includes(id)));
  take(sideQuality(),card=>card.kind==='root' || !card.roots.length);
  if(history.version===1){
    while(chosen.length<size){
      const card=pickOfferCard(options,chosen,build,peak,rand,band,null,previous);
      if(!card)break;
      chosen.push(card);
    }
  }
  if(locked!==null){
    const pinned=chosen.shift();
    chosen.splice(previous.indexOf(locked),0,pinned);
  }
  return {options:chosen.map(card=>card.id),peak};
}
function drawModules(...args){
  return drawModuleOffer(...args).options;
}

const commonShopPrice=4,discountShopPrice=2;
function regularShopPrice(card){return card.id===21?7:card.quality==='rare'?6:commonShopPrice;}
function drawStock(pool,build,rand,arrow='标准',discount=false){
  const options=moduleOptions(pool,build,arrow),items=[];
  for(const quality of ['common','common','rare']){
    let choices=options.filter(card=>card.quality===quality);
    if(!items.length && discount && choices.some(card=>card.kind==='basic'))choices=choices.filter(card=>card.kind==='basic');
    if(!choices.length)choices=options.filter(card=>card.quality!=='legendary');
    if(!choices.length)break;
    const card=choices[Math.floor(rand()*choices.length)];
    const price=discount && !items.length?discountShopPrice:regularShopPrice(card);
    items.push({id:card.id,price,sold:false});
    options.splice(options.indexOf(card),1);
  }
  return items;
}

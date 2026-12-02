// One voyage: the base, then a hidden sector chart. Each finished chamber opens one or two
// doors; only the door plaques tell the player what lies behind them.
let sector=0, chart=null, nodeId=null, route=[], crystals=0, echoCharges=0, exitsEcho=false;
let runEchoes=0, revealed=false, encounter=null, bossPhase=0;
const metaKey='whistle-arrow.meta.1';
const meta={echoes:0};
try {
  const saved=JSON.parse(localStorage.getItem(metaKey));
  if(saved && Number.isInteger(saved.echoes) && saved.echoes>=0)meta.echoes=saved.echoes;
} catch {}
function saveMeta(){try{localStorage.setItem(metaKey,JSON.stringify(meta));}catch{}}
const loreLines=[
  '日志：静默来临前，外环的每一扇门开启时都会先响一声哨。',
  '日志：领航员的红围巾，是用退役的信号旗改的。',
  '日志：核心第一次安静下来时，没有人觉得那是坏事。',
  '日志：鸣镝本是战场上的号令，后来成了回家的路标。'
];
const nodeDecks={event:['observation',-1],shop:['drydock',1],repair:['drydock',-1],prep:['reactor',1]};
const combatKinds=new Set(['battle','elite','challenge','boss']);

const currentNode=()=>chart && nodeId!==null?chart.nodes[nodeId]:null;
function gainCrystals(amount){crystals+=amount;if(amount>0)sound.play('coin');}
function heal(amount){setHealth(Math.min(capacity(),health+amount));}

function startVoyage(){
  sector=0;chart=generateChart(seed,sector);nodeId=null;route=[];
  crystals=0;echoCharges=0;exitsEcho=false;runEchoes=0;revealed=false;encounter=null;bossPhase=0;
  enterBase();
}
function enterBase(saved){
  n=-1;nodeId=null;resetSceneState();encounter=null;
  p=saved?saved.pilot:{x:8,y:7.6,hp:health};a={...p,state:'hand'};
  openDoorway({kind:'base',prompt:'外环的航图被静默吞没：每打完一舱，才会打开下一步的门。'},[launchSpec()],saved);
}
function launchSpec(){
  return {key:'launch',kind:'launch',badge:'出航',title:'星区 '+(sector+1)+' · '+sectorPlans[sector].name,
    status:(chart.steps-1)+' 舱 + 首领',hint:'航图看不见：每完成一舱，才会打开通往下一步的一或两扇门。'};
}
function exitSpec(target,echo){
  const kind=nodeKinds[target.type];
  let status=doorDetails(target);
  // 回声探路: the plaque also lists the doors waiting behind this one.
  if(echo && target.exits.length)status+=' · 门后 '+target.exits.map(id=>nodeKinds[chart.nodes[id].type].short).join('/');
  return {key:target.id,kind:target.type,band:target.band,badge:kind.label,title:nodeTitle(target),status,hint:doorHint(target)};
}
function openDoorway(state,specs,saved){
  doorway=state;
  setDoorway(specs);
  if(state.kind==='base')prepareRoomDeck(-1);
  updateRoomHud();activateScene();resizeArcadeSurface();positionRoomDoors();
  if(saved){
    t=saved.time;pilotFacingLeft=saved.facingLeft;
    hall.target=findDoor(saved.hall.target);hall.entering=findDoor(saved.hall.entering);
    hall.entryTime=saved.hall.entryTime;
  }
  renderRouteMap();draw();if(!saved)writeVoyage();
}
function openExits(saved){
  const node=currentNode();
  if(!saved){
    exitsEcho=!has(21) && echoCharges>0;
    if(exitsEcho)echoCharges--;
  }
  const echo=has(21) || exitsEcho, keep=p;
  resetSceneState();
  p=saved?saved.pilot:{x:keep.x,y:Math.max(keep.y,upperDoorY+1.4),hp:health};a={...p,state:'hand'};
  const prompt=node.exits.length>1?'两扇门已开启：门牌标出门后是什么，进去就不能回头。':'前方只有一扇门。';
  openDoorway({kind:'exits',prompt},node.exits.map(id=>exitSpec(chart.nodes[id],echo)),saved);
  if(!saved)sound.play('open');
}
function prepareSceneDeck(node){
  if(n>=0)prepareRoomDeck(n);
  else prepareRoomDeck(-2,nodeDecks[node.type]||['observation',1]);
}
function passDoor(door){enterNode(door.key==='launch'?chart.start:door.key);}
function enterNode(id){
  const node=chart.nodes[id];
  nodeId=id;route.push(id);exitsEcho=false;
  if(combatKinds.has(node.type)){
    startEncounter(node.room,{type:node.type,layer:node.layer,affix:node.affix,rule:node.rule,band:node.band});
  }else openNodeScene(node);
  renderRouteMap();
}
function openNodeScene(node){
  n=-1;resetSceneState();doorway=null;setDoorway([]);encounter=null;
  p={x:8,y:7.6,hp:health};a={...p,state:'hand'};
  prepareSceneDeck(node);updateRoomHud();resizeArcadeSurface();
  phase='end';pendingReward=nodeChoice(node);
  showReward();draw();writeVoyage();
}
function nodeChoice(node){
  switch(node.type){
    case 'shop':return {kind:'shop',stock:rollStock(),healed:false};
    case 'repair':return {kind:'repair'};
    case 'prep':return {kind:'prep'};
  }
  const event=node.event;
  if(event.kind==='story')return {kind:'story',story:event.story};
  if(event.kind==='ambush')return {kind:'ambush'};
  if(event.kind==='merchant')return {kind:'shop',stock:rollStock(),healed:false,merchant:true};
  return {kind:'crate'};
}
function afterReward(){
  if(!pendingReward)return;
  const final=pendingReward.final;
  pendingReward=null;
  if(!currentNode()){enterBase();return;}
  runEchoes+=5;
  if(final)endVoyage(true);
  else openExits();
}
function openSub(choice){pendingReward=choice;showReward();writeVoyage();}
function fightHere(type){
  const node=currentNode();
  pendingReward=null;
  startEncounter(node.event.room,{type,layer:node.layer});
}

// Rewards ------------------------------------------------------------------------------
function offerModules(tier,band){
  if(tier==='roots')return [0,3,6];
  const pool=cards.map((_,i)=>i).filter(i=>eligible(i)&&cardKind(i)!=='distortion');
  // A battle door's band lamp doubles the odds of that band's modules.
  const weighted=pool.flatMap(i=>band!==undefined && band!==null && cardBand(i)===band?[i,i]:[i]);
  const order=[...new Set(shuffle(weighted))];
  if(tier==='rare')return [...new Set([...order.filter(i=>cardKind(i)!=='basic'),...order])].slice(0,3);
  const basic=order.find(i=>cardKind(i)==='basic'),branch=order.find(i=>cardKind(i)==='branch');
  return [...new Set([basic,branch,...order].filter(i=>i!==undefined))].slice(0,3);
}
function encounterReward(){
  const kind=encounter.type;
  if(kind==='challenge'){
    const passed=encounter.rule==='限时'?t<=challengeTime:m.hurt===0;
    if(!passed)return {kind:'notice',text:'挑战失败：'+(encounter.rule==='限时'?'没能在 '+challengeTime+' 秒内清场':'途中受了伤')+'，没有奖励。'};
    gainCrystals(3);
    return {kind:'module',options:offerModules('rare'),note:'挑战成功 · 频晶 +3。'};
  }
  if(kind==='elite'){
    const bonus=encounter.layer<4?1:0;
    gainCrystals(4+bonus);runEchoes+=10;
    return {kind:'module',options:offerModules('rare'),note:'精英击破 · 频晶 +'+(4+bonus)+'。'};
  }
  if(kind==='boss'){
    gainCrystals(5);runEchoes+=35;heal(2);
    return {kind:'module',options:offerModules('rare'),note:'首领击破 · 回复 2 体力。',final:true};
  }
  gainCrystals(2);
  if(kind==='distress')return {kind:'module',options:offerModules('rare'),note:'救援成功 · 频晶 +2。'};
  return {kind:'module',options:offerModules(owned.length?'normal':'roots',encounter.band),note:'舱室已清 · 频晶 +2。'};
}
function rollStock(){
  const pool=cards.map((_,i)=>i).filter(i=>eligible(i)&&cardKind(i)!=='distortion');
  const order=shuffle(pool);
  const picks=[...new Set([...order.filter(i=>cardKind(i)!=='basic').slice(0,2),...order.filter(i=>cardKind(i)==='basic'),...order])].slice(0,3);
  return picks.map(id=>({id,price:cardKind(id)==='basic'?4:cardKind(id)==='utility'?7:6,sold:false}));
}
const upgradeChoices=()=>cards.map((_,i)=>i).filter(i=>cardKind(i)==='basic'&&eligible(i,true));
const retuneTargets=oldId=>cards.map((_,i)=>i).filter(i=>i!==oldId&&cardKind(i)==='basic'&&eligible(i));
const retuneSources=()=>[...new Set(owned.filter(id=>cardKind(id)==='basic'))].filter(id=>retuneTargets(id).length);

// Panels -------------------------------------------------------------------------------
function showReward(){
  const choice=pendingReward;
  switch(choice.kind){
    case 'module':return showModules(choice);
    case 'notice':return panel(choice.text,[['继续',afterReward]]);
    case 'shop':return showShop(choice);
    case 'repair':return showRepair();
    case 'prep':return showPrep();
    case 'upgrade':return showUpgrade(choice);
    case 'retune':return showRetune(choice);
    case 'story':return showStory(choice);
    case 'ambush':return panel('信号是诱饵——舱门在身后锁死，伏击！',[['迎战',()=>fightHere('ambush')]]);
    case 'crate':return panel('补给箱：里面还有能用的东西，只能拿走一样。',[
      ['取出频晶　+3 频晶',()=>{gainCrystals(3);afterReward();}],
      ['取出修理包　回复 2 体力',()=>{heal(2);afterReward();},{disabled:health>=capacity()}]
    ]);
  }
}
function showModules(choice){
  const actions=choice.options.map(id=>[cards[id][0]+'　'+cards[id][2],()=>{grant(id);afterReward();}]);
  if(!actions.length)actions.push(['继续',afterReward]);
  panel((choice.note||'')+'选取调音模块。',actions);
}
function showShop(shop){
  // Price the same shelf slot on every visit, including a shelf from an older v2 save.
  if(currentNode().layer===2){
    const special=shop.stock.find(item=>cardKind(item.id)==='basic')??shop.stock[0];
    if(special)special.price=2;
  }
  const actions=shop.stock.map(item=>{
    const [name,,text]=cards[item.id];
    const blocked=()=>item.sold||crystals<item.price||!eligible(item.id);
    return [name+'　'+(item.sold?'已售出':text+'（'+item.price+' 频晶）'),()=>{
      if(blocked())return;
      crystals-=item.price;item.sold=true;grant(item.id);sound.play('coin');showReward();writeVoyage();
    },{disabled:blocked()}];
  });
  const healBlocked=shop.healed||crystals<4||health>=capacity();
  actions.push(['修理包　'+(shop.healed?'已售出':'回复 2 体力（4 频晶）'),()=>{
    if(healBlocked)return;
    crystals-=4;shop.healed=true;heal(2);showReward();writeVoyage();
  },{disabled:healBlocked}]);
  actions.push(['重新进货　换一批模块（2 频晶）',()=>{
    if(crystals<2)return;
    crystals-=2;shop.stock=rollStock();showReward();writeVoyage();
  },{disabled:crystals<2}]);
  actions.push(['离开',afterReward]);
  panel((shop.merchant?'隐藏商人：信号里藏着一位商人。':'流动商人。')+'持有频晶 '+crystals+'。',actions);
}
function showRepair(){
  panel('维修站：工具齐全，但只够做一件事。',[
    ['回复 3 体力',()=>{heal(3);afterReward();},{disabled:health>=capacity()}],
    ['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'repair'}),{disabled:!upgradeChoices().length}],
    ['离开',afterReward]
  ]);
}
function showPrep(){
  const amount=Math.ceil(capacity()*.3);
  panel('整备舱：首领就在下一扇门后。',[
    ['回复 '+amount+' 体力',()=>{heal(amount);afterReward();},{disabled:health>=capacity()}],
    ['重调模块　把一个基础属性换成另一个',()=>openSub({kind:'retune',back:'prep'}),{disabled:!retuneSources().length}],
    ['强化模块　选一个基础属性 +1 级',()=>openSub({kind:'upgrade',back:'prep'}),{disabled:!upgradeChoices().length}],
    ['直接前进',afterReward]
  ]);
}
function showUpgrade(choice){
  const actions=upgradeChoices().map(id=>[cards[id][0]+(level(id)?' → '+(level(id)+1)+' 级':'')+'　'+cards[id][2],()=>{grant(id);afterReward();}]);
  actions.push(['返回',()=>openSub({kind:choice.back})]);
  panel('选择要强化的基础属性。',actions);
}
function showRetune(choice){
  if(choice.from===undefined){
    const actions=retuneSources().map(id=>['重调 '+cards[id][0],()=>openSub({kind:'retune',back:choice.back,from:id})]);
    actions.push(['返回',()=>openSub({kind:choice.back})]);
    panel('选择要换掉的基础属性。',actions);
    return;
  }
  const actions=retuneTargets(choice.from).map(id=>[cards[id][0]+'　'+cards[id][2],()=>{
    owned.splice(owned.indexOf(choice.from),1);setHealth(Math.min(health,capacity()));grant(id);afterReward();
  }]);
  actions.push(['返回',()=>openSub({kind:'retune',back:choice.back})]);
  panel('把「'+cards[choice.from][0]+'」换成：',actions);
}
function showStory(choice){
  switch(choice.story){
    case 0:{
      const left=[18,19,20].filter(id=>!has(id));
      return panel('失真回波：舱壁里回荡着扭曲的哨音。',[
        ['吸收回波　失去 2 体力，获得一个失真模块',()=>{
          setHealth(health-2);
          const id=left[Math.floor(random()*left.length)];grant(id);
          openSub({kind:'notice',text:'获得失真模块「'+cards[id][0]+'」：'+cards[id][2]});
        },{disabled:health<=2||!left.length}],
        ['离开',afterReward]
      ]);
    }
    case 1:return panel('求救信号：断续的呼救从货舱深处传来。',[
      ['前往救援　额外一场战斗，奖励稀有模块',()=>fightHere('distress')],
      ['无视',afterReward]
    ]);
    case 2:return panel('沉默的乘客：一名不说话的乘客递来一枚旧芯片。',[
      ['支付 3 频晶　获得一段日志和 20 残响',()=>{
        crystals-=3;runEchoes+=20;
        const line=loreLines[(seed+route.length)%loreLines.length];
        logs.push(line);document.getElementById('records').innerText=logs.join('\n');
        openSub({kind:'notice',text:line+'（残响 +20，航次结束时结算）'});
      },{disabled:crystals<3}],
      ['离开',afterReward]
    ]);
    case 3:return panel('截获航标：频道里闪过一段航标信号。',[
      ['调频接收　2 频晶：下一次开门时多探一层',()=>{
        crystals-=2;echoCharges++;
        openSub({kind:'notice',text:'航标已接收：下一次开门时，门牌会显示门后舱室的出口。'});
      },{disabled:crystals<2}],
      ['离开',afterReward]
    ]);
  }
}

// End of voyage ------------------------------------------------------------------------
function endVoyage(won){
  phase='end';pendingReward=null;revealed=true;
  const kept=won?runEchoes:Math.floor(runEchoes/2);
  meta.echoes+=kept;saveMeta();
  writeVoyage(true);
  const node=currentNode();
  const plan=sectorPlans[sector];
  let result;
  if(won)result='外环航道已打通，'+plan.bossName+'倒下了。下一星区仍在静默中（开发中）。';
  else{
    result='信号消失于'+(n>=0?names[n]:node?nodeTitle(node):'中转舱')+'。';
    if(bossPhase)result+='倒在'+plan.bossName+'第 '+bossPhase+' 阶段。提示：截频可以打断呼援，打断后有 2 秒破绽。';
  }
  renderRouteMap();
  panel(result+' 用时 '+Math.round(elapsed)+' 秒 · 残响 +'+kept+'（累计 '+meta.echoes+'） · 种子 '+seed,[
    ['查看航迹图',()=>setBookOpen(true)],
    ['相同种子重开',()=>requestNewVoyage(seed)],
    ['新航次',()=>requestNewVoyage()]
  ]);
}

// Route log: only the walked trail during the voyage, the whole chart once it ends.
function routeSummary(){
  return route.length?'已走航迹：'+route.map(id=>nodeKinds[chart.nodes[id].type].label).join(' → '):'尚未出航';
}
function renderRouteMap(){
  const host=document.getElementById('route-map'),caption=document.getElementById('route-caption');
  if(!host)return;
  if(!chart){host.replaceChildren();if(caption)caption.textContent='';return;}
  const plan=sectorPlans[chart.sector],cell=46,row=30,pad=18;
  const width=pad*2+(plan.width-1)*cell,height=pad*2+(chart.steps-1)*row;
  const step=new Map(route.map((id,i)=>[id,i]));
  const at=node=>[pad+node.col*cell,pad+(node.layer-1)*row];
  let lines='',marks='';
  for(const node of chart.nodes)for(const id of node.exits){
    const walked=step.has(node.id)&&step.get(id)===step.get(node.id)+1;
    if(!walked && !revealed)continue;
    const [x1,y1]=at(node),[x2,y2]=at(chart.nodes[id]);
    lines+='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+(walked?'#ffd9a0':'#5d5680')+'" stroke-width="'+(walked?2:1)+'"/>';
  }
  for(const node of chart.nodes){
    const seen=step.has(node.id);
    if(!seen && !revealed)continue;
    const [x,y]=at(node),kind=nodeKinds[node.type],current=node.id===nodeId;
    marks+='<g opacity="'+(seen?1:.4)+'"><rect x="'+(x-12)+'" y="'+(y-10)+'" width="24" height="20" rx="2" fill="#17142a" stroke="'
      +(current?'#fff2d6':kind.signal)+'" stroke-width="'+(current?2:1)+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="13" fill="'
      +kind.signal+'">'+kind.short+'</text></g>';
  }
  host.innerHTML='<svg viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'" role="img" aria-label="'+routeSummary()+'">'+lines+marks+'</svg>';
  if(caption)caption.textContent=revealed?'全图已揭示：暗色为没走过的舱室。':'航行中只显示走过的航迹。';
}

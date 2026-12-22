const eventTours={trader:'隐藏航线',lab:'藏宝舱',distortion:'失真交易',trial:'传说试炼'};
const rareStops=['隐藏航线','藏宝舱'];
let guidedSeed=null;
function rareDue(entries){
  const completed=entries.filter(e=>e.bossRulesVersion>=9 && e.stats?.fights>=2 && !e.stats.partial).slice(0,2);
  return completed.length===2 && completed.every(e=>!e.stats.rareSeen);
}
function outerSpecial(key,difficulty,titles,rules=currentBossRules){
  const map=generateChart(key,0,2,2,1,difficulty,drawBossRoster(key),rules);
  if(map.threeWay==null)return null;
  const node=map.nodes[map.nodes[map.threeWay].exits[1]];
  if(!titles.includes(node.title) || node.scrambled)return null;
  const path=chartRoutes(map).find(row=>row.includes(node.id) && row.slice(0,node.layer).every(id=>!map.nodes[id].scrambled));
  return path?{node,path:path.slice(0,node.layer)}:null;
}
function guidedFallback(level){
  for(let key=0;key<256;key++)if(outerSpecial(key,level,rareStops))return key;
  return null;
}
function randomVoyageSeed(difficulty=0){
  if(trialMode==='recall')return 29;
  const value=crypto.getRandomValues(new Uint32Array(1))[0];
  guidedSeed=null;
  if(!archiveEnabled || !rareDue((readMeta()??meta).journal))return value;
  const level=Math.min(difficulty,unlockedSilence());
  let key=value;
  // Never edit the chart. A saved seed regenerates the same entire map.
  for(let i=0;i<48;i++,key=nextRandomState(key)){
    if(outerSpecial(key,level,rareStops))return guidedSeed=key;
  }
  guidedSeed=guidedFallback(level);
  return guidedSeed??value;
}
function onRarePath(target){
  if(!voyageStats.guided || sector!==0 || chart.threeWay==null)return false;
  const goal=chart.nodes[chart.threeWay].exits[1];
  return !voyageStats.rareSeen && chartRoutes(chart).some(row=>row.includes(goal) && row.includes(target.id) &&
    target.layer<chart.nodes[goal].layer && row.slice(0,chart.nodes[goal].layer).every(id=>!chart.nodes[id].scrambled));
}
function noteSpecial(node,stage){
  if(bossRulesVersion<9 || !Object.values(eventTours).includes(node?.title) || node.scrambled && stage==='seen')return;
  if(rareStops.includes(node.title))voyageStats.rareSeen=true;
  discover('event/'+node.title+'/seen');
  if(stage!=='seen')discover('event/'+node.title+'/'+stage);
}
function eventIndex(host){
  const box=document.createElement('details');box.id='event-index';
  const stages=[['seen','已遇见'],['entered','已进入'],['resolved','已完成'],['signed','已签约'],['paid','已兑现']];
  const seen=Object.values(eventTours).filter(title=>archiveFacts.has('event/'+title+'/seen')).length;
  box.append(reportNode('summary','','特殊航线 · '+seen+' / 4'));
  box.append(reportNode('p','','定向体验使用临时配装，独立于当前航次，不记入图鉴、收益和随机试玩。'));
  for(const [id,title] of Object.entries(eventTours)){
    const row=reportNode('p','event-index-row','');
    const link=reportNode('a','','体验'+title);
    link.href='?tour='+id+(trialMode==='random'?'&from=random':'');
    link.target='_blank';link.rel='noopener';
    const progress=stages.filter(([key])=>archiveFacts.has('event/'+title+'/'+key)).map(([,label])=>label);
    row.append(link,reportNode('span','',progress.join(' · ')||'尚未遇见'));box.append(row);
  }
  const previous=host.querySelector('#event-index');
  if(previous)previous.replaceWith(box);else host.prepend(box);
}
function quitEventTour(){
  location.href=new URLSearchParams(location.search).get('from')==='random'?'index.html?trial=random':'index.html';
}
function tourResult(text){
  phase='end';pendingReward=null;clearControlInputs();
  panel(eventTours[tourMode]+' · '+text+'　临时航次，不保存奖励。',[
    ['再体验一次',startEventTour],['返回主菜单',quitEventTour]
  ]);
}
function startEventTour(){
  let key=0,event;
  while(key<256 && !(event=outerSpecial(key,0,[eventTours[tourMode]])))key++;
  if(!event){tourResult('暂时没有可用航图。');return;}
  fromPause=false;clearControlInputs();setBookOpen(false);
  seed=rng=key;health=5;owned=[0,3,6];logs=[];elapsed=0;$('#records').textContent='';
  startVoyage();
  crystals=12;
  route=event.path.slice(0,-1);nodeId=route.at(-1);
  phase='end';pendingReward=null;
  const extra=rareStops.includes(event.node.title)?'签约后会进入一场模拟战。':doorHint(event.node);
  panel('定向体验 · '+event.node.title+'　临时配装和 12 晶币。'+extra+'不写入存档或试玩记录。',[
    ['进入'+event.node.title,()=>enterNode(event.node.id)],['返回主菜单',quitEventTour]
  ]);
}
function advanceTour(){
  if(rewardHistory.contract){
    // Use the regular opening fight and the real contract resolution path.
    route=[];enterNode(chartRoutes(chart)[0][0]);
  }else tourResult('体验完成 · 剩余 '+crystals+' 晶币 · 体力 '+health);
}

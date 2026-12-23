// Permanent discoveries have independent, monotonic keys. Two tabs can discover
// different entries without overwriting each other or the spendable echo balance.
const archiveEnabled=!tourMode && !dailyMode && !comparisonMode && trialMode!=='recall';
const archivePrefix=progressPrefix+'archive.1.';
const archiveFacts=new Set();
const unsavedDiscoveries=new Set();
const recordedEnemies=new WeakSet();
function loadArchive(){
  if(!archiveEnabled)return;
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(archivePrefix) && localStorage.getItem(key)==='1')archiveFacts.add(key.slice(archivePrefix.length));
    }
  }catch{}
}
loadArchive();
function discover(key){
  if(!archiveEnabled || training || sparring || archiveFacts.has(key))return false;
  archiveFacts.add(key);
  try{localStorage.setItem(archivePrefix+key,'1');}catch{unsavedDiscoveries.add(key);}
  return true;
}
function retryDiscoveries(){
  for(const key of unsavedDiscoveries){
    try{localStorage.setItem(archivePrefix+key,'1');unsavedDiscoveries.delete(key);}catch{return;}
  }
}
const achievements={
  chain:['十二连音','同一次出箭完成 12 跳连锁。',40],
  marks:['六印同归','一次召回引爆 6 枚标记。',60],
  clean:['未断的呼号','一个星区从进站到击破首领，战斗受击为零。',60],
  summit:['静默尽头','在静默 20 级击破终局首领。',100],
  sweep:['一线双穿','普通战斗舱中，在连跳途中松手，回程伤到两名不同的敌人。',20]
};
const relayStory=['轮值表','中继站的控制台仍在给空无一人的船坞送电。最后一班调度员把自己的名字留在断开的线路上。'];
const sectorStories=[
  ['第一声回哨','外环的灯从近到远亮了七盏。最后一扇气闸送回一声短哨。领航员认得它，那是值夜人交班的暗号。'],
  ['空泊位','船坞的吊臂还守着一处空泊位。旧班表上，最后一班撤离船已经离港，送它走的人却一直没有签退。'],
  ['镜后的手迹','内核值班台的镜面留着一道擦痕。领航员擦去灰，看见自己当年写的值班指令：听见求救，就把回音送回去。'],
  ['第一条回复','核心停机后，中继台收到了积压多年的呼号。领航员逐条作答。第一条回复很短：“外环收到。你可以松手了。”']
];
const arrowStories={
  标准:['学徒的节拍','第一次上岗，她总在第三声哨前抢拍。师傅递给她一支旧箭，要她听见回声落定，再伸手去接。'],
  双生:['双人值班','从前两个人分守气闸，一人报平安，一人回哨。现在她一个人吹出两声，仍给另一端留着应答的空当。'],
  重鸣:['压舱名单','撤离船超重的那晚，她把自己的行李留在码头。箱里那支沉箭，后来成了拖回最后一条缆绳的配重。'],
  共振:['借来的合声','训练记录里有一次无人签名的合奏。她听出其中每个值班员的节拍，便把自己的那一拍也补了进去。'],
  静默:['熄灯巡线','最后一次巡线时，通讯已经中断。她凭掌心里箭杆的震动找到回家的门，那条直线她一直记得。']
};
// Stable achievement keys use the room ID rather than the randomized roster slot.
achievements.boss42=['中继站勋章','击破环流调度官。',25];
const medalRooms=sectorPlans.flatMap(({bossRoom},s)=>[bossRoom,firstRotationRoom+2*s,firstRotationRoom+2*s+1]);
for(const [i,room] of medalRooms.entries()){
  const s=Math.floor(i/3);
  achievements['boss'+room]=[sectorPlans[s].name+'勋章 · '+(i%3+1),'击破'+bossTitle(room)+'。',15+s*5];
}
for(const type of Object.keys(arrowStories))achievements['pilot'+type]=[type+'箭领航员','用'+type+'箭击破任一首领。',30];
for(const threat of Object.keys(doorThreats)){
  achievements['threat'+threat]=['逆流 · '+threatLabel(threat),'在「'+threatLabel(threat)+'」舱取得升档奖励。',20];
}
for(const i of [1,5,10,15])achievements['depth'+i]=['深潜 · '+i,'在静默 '+i+' 级击破终局首领。',40+i*3];
const silenceLetters={
  5:['交接班','外环传来第一份新班表。领航员在空白的签退栏里，补上了那晚留在码头的名字。'],
  15:['航标灯','第七盏灯熄灭前，船坞送来一节新电池。包装纸上歪歪扭扭写着：“看见你了。”'],
  20:['下一班','新来的学徒守在气闸边，紧张地握着那支旧箭。领航员把围巾留给她，走上了回家的船。']
};
const trueEnding=['留一段空白','最深层的记录里，每一声求救都被中继器当作新的求救再次放大。核心守着最后一艘撤离船，直到所有人离站，才把自己和回声一起关进静默。领航员松开回路，等到杂音消散，轻轻吹出一声哨。这一次，对面有人回答。'];
const phaseNotes=[
  ['守卫会呼援、冲刺和横扫，可用截频打断呼援。','半血后短暂护盾清除弹幕，打断可制造两秒破绽。'],
  ['先借装配蜂接近母舰。装配蓄力可以打断。','半血展开护盾，装配节奏加快，扇射扩为七发。'],
  ['绕到镜墙背面，沿发光背核方向命中。','半血移动镜墙。等墙到位，再为回程留出转角。'],
  ['两座中继器守着本体。打断金色重炮可争取空当。','核心换位，三格内的断链场会切断续跳。','全场断链。借充能柱把箭导回核心。'],
  ['沿轨道避开锁线，先拆青色电容。','击破供电电容可以切断红色电弧。','轨道炮提速，离开牵引圈后再收箭。']
];
const enemyNotes=[
  '靠近后会追击。密集的蜂群可以接成长链。','缓步逼近，适合借它续跳到后排。','先瞄准再点射，金色蓄力可以打断。',
  '瞄准后向前冲刺，横移可避开。','正面装甲减伤，绕到侧后或拉回程。','蓄力吸拢附近守军，可用截频打断。',
  '呼援会补进侦察蜂，打断能留下破绽。','蓄力装配时打断，可以阻止增援。','终局防卫的指挥核心，换相后改变场上的断链范围。',
  '中继装置能为哨箭提供落点。','由装配蜂护航，借蜂群切入舰体。','镜墙挡住正面，发光的背核是突破口。',
  '蜂巢破裂时会放出侦察蜂。','信标周围的断链圈会阻断续跳。','扣住抵达钳口的箭，松手可将箭拽回。',
  '从干扰圈内起跳时，搜索半径减少两格。','同一次出箭命中配对的两名守卫，可切断系链。','盾面反射去程，回程可穿伤。失真 · 长线可回扫卸盾。',
  '记录你的回程，循粉紫色预警轨迹反击。'
];
const silenceRules=[
  '精英体力增加 20%。','敌方弹速增加 10%。','每波增派一架侦察蜂。','商店模块涨价 1 晶币，保留第二层特价。',
  '维修与改装回复量由 3 降到 2。','侦察蜂、铁卫和盾甲机追击加快 10%。','击破首领的回复量由 2 降到 1。','首领每第四次蓄力改用可打断的五发回声齐射。',
  '受击保护由 0.85 秒缩至 0.70 秒。','终局前每区各有两处门牌受干扰，进门后才揭晓。','商店修理包回复量由 2 降到 1。','悬停满 2 秒自动召回。',
  '敌方弹速加成提高到 20%。','单门也可能通往精英舱。','商店进货由 2 晶币涨到 3。','普通战斗舱中央出现半径 3 格的断链场。',
  '完美接箭窗口由 150 毫秒缩至 120 毫秒。','整备回复量由体力上限的 30% 降到 20%。','精英体力加成提高到 40%。','出航基础体力降到 4，镜舱加固仍生效。'
];
let silenceLevel=0,sectorClean=true;
const validSilence=value=>Number.isInteger(value) && value>=0 && value<=silenceRules.length;
function earnAchievement(id){
  const first=discover('achievement/'+id);
  if(first){
    const label='成就 · '+achievements[id][0];
    noteUnlock(label);
    if(phase==='play')fx.push({x:p.x,y:p.y-.6,msg:label,end:t+1.2});
  }
  return first;
}
function unlockedSilence(){
  if(!archiveEnabled)return 0;
  for(let i=silenceRules.length;i>=1;i--)if(archiveFacts.has('clear/'+i))return Math.min(silenceRules.length,i+1);
  return archiveFacts.has('sector/3') || knowsSilentArrow()?1:0;
}
function recordCoreClear(level){
  const titles=[];
  if(level>0){
    discover('clear/'+level);
    if(achievements['depth'+level] && discover('achievement/depth'+level))titles.push(achievements['depth'+level][0]);
    if(silenceLetters[level] && discover('letter/'+level))titles.push(silenceLetters[level][0]);
  }
  if(level>=10 && discover('ending'))titles.push(trueEnding[0]);
  if(level===20 && discover('achievement/summit'))titles.push(achievements.summit[0]);
  return titles;
}
// One permanent mark per (arrow, boss). Repeated kills, save restores and
// journal recovery all write the same mark, independently of wallet payouts.
const masteryAwards={
  标准:{title:'星路领航员',trail:'赤霞',ink:'#ff9879'},
  双生:{title:'双星领航员',trail:'双曜',ink:'#a3ffed'},
  重鸣:{title:'沉钟领航员',trail:'熔金',ink:'#ffd06c'},
  共振:{title:'和弦领航员',trail:'虹音',ink:'#ffaeea'},
  静默:{title:'静海领航员',trail:'夜航',ink:'#c1b2ff'}
};
function arrowMastery(arrow){
  const award=masteryAwards[arrow];
  const count=medalRooms.filter(room=>archiveFacts.has('mastery/'+arrow+'/'+room)).length;
  const tiers=[[1,'称号「'+award.title+'」'],[3,'拖尾「'+award.trail+'」'],[6,'碎星击破'],[12,'全首领勋章']];
  const rank=tiers.filter(([goal])=>count>=goal).length;
  return {count,rank,award,next:tiers[rank],earned:tiers.find(([goal])=>goal===count)?.[1]};
}
function masteryLabel(arrow,detail=false){
  const {count,rank,award,next}=arrowMastery(arrow);
  const {level,expert}=expertLevel(arrow,{rank});
  const heading='Lv.'+level+' · '+(expert?expertTrials[arrow][1]+' · ':rank?award.title+' · ':'')+'熟练度 '+count+'/'+medalRooms.length;
  if(!detail)return heading;
  return heading+'。用此箭击破不同首领累计。'+(next?'累计 '+next[0]+' 位解锁'+next[1]+'。':'已获全首领勋章。')+
    (count>=3?'衣柜可选「'+award.trail+'」。':'')+(count>=6?'已启用碎星击破。':'');
}
function markMastery(arrow,room){
  if(!archiveEnabled || !Object.hasOwn(masteryAwards,arrow) || !medalRooms.includes(room) ||
    !discover('mastery/'+arrow+'/'+room))return '';
  const {earned}=arrowMastery(arrow);
  return earned?arrow+'箭 · '+earned:'';
}
function validRival(value){
  if(!value || !careerRooms.includes(value.room))return false;
  const zone=value.room===relayBossRoom?relaySector:Math.floor(medalRooms.indexOf(value.room)/3);
  return Number.isInteger(value.phase) && value.phase>=1 && value.phase<=stageCuts[zone].length+1;
}
function rivalAt(room){
  return archiveEnabled && !training && !sparring && bossRulesVersion>=7 && meta.rival?.room===room &&
    voyageStats.avenged===undefined?meta.rival:null;
}
function rivalAfterSettlement(previous,won){
  if(!archiveEnabled || training || bossRulesVersion<7)return previous;
  const defeat={room:n,phase:bossPhase};
  if(!won && currentNode()?.type==='boss' && validRival(defeat))return defeat;
  return previous?.room===voyageStats.avenged?null:previous;
}
function avengeBoss(){
  if(!rivalAt(n) || currentNode()?.type!=='boss' || n!==currentNode().room)return '';
  voyageStats.avenged=n;
  runEchoes+=5;
  const message='复仇完成 · '+bossTitle(n)+' · 本航次残响 +5';
  logs.push(message);document.getElementById('records').textContent=logs.join('\n');
  return message+'。';
}
function recordBossClear(){
  if(!archiveEnabled || training || currentNode()?.type!=='boss' || n!==currentNode().room)return '';
  const titles=[],forms=[],medals=[];
  const award=markMastery(voyageArrow,n);
  if(award)medals.push(award);
  if(discover('sector/'+sector)){
    titles.push((sector===relaySector?relayStory:sectorStories[sector])[0]);
    const tuning=Object.keys(advancedTunings).find(id=>advancedTunings[id].sector===sector);
    if(tuning && expandedGrowth() && inPoolVersion(Number(tuning),voyagePoolVersion))medals.push('调音台开放「'+moduleCatalog[tuning].name+'」');
  }
  for(const id of ['boss'+n,'pilot'+voyageArrow]){
    if(discover('achievement/'+id))medals.push(achievements[id][0]);
  }
  if(discover('memory/'+voyageArrow)){
    titles.push(arrowStories[voyageArrow][0]);forms.push(arrowForms[voyageArrow][1].name);
  }
  if(sectorClean && discover('achievement/clean'))medals.push(achievements.clean[0]);
  if(sector===finaleSector){
    titles.push(...recordCoreClear(silenceLevel));
    if(discover('core-arrow/'+voyageArrow))forms.push(arrowForms[voyageArrow][2].name);
  }
  return (titles.length?' 航海日志收录《'+titles.join('》《')+'》。':'')+
    (forms.length?' 箭匠开放形态「'+forms.join('」「')+'」。':'')+
    (medals.length?' '+medals.join(' · ')+'。':'');
}
function knowsArrowForm(type,index){
  return index===0 || archiveFacts.has((index===1?'memory/':'core-arrow/')+type);
}
function styleProgress(style){
  if(style.track)return Math.min(style.steps,commissionCount(style.track));
  if(style.milestone==='bosses')return Math.min(style.steps,medalRooms.filter(room=>archiveFacts.has('achievement/boss'+room)).length);
  if(style.milestone==='clear')return archiveFacts.has('sector/3')?style.steps:sectorStories.filter((_,i)=>archiveFacts.has('sector/'+i)).length;
  if(style.milestone==='arrows')return Math.min(style.steps,Object.keys(arrowStories).filter(type=>archiveFacts.has('memory/'+type)).length);
  if(archiveFacts.has('arrival/core') || archiveFacts.has('sector/2'))return 3;
  return Number(archiveFacts.has('sector/0'))+Number(archiveFacts.has('sector/1'));
}
function nextStyleGoal(){
  const pending=voyageStyles.filter(s=>!meta.styles.includes(s.name));
  const ready=pending.filter(s=>styleProgress(s)===s.steps),next=pending.find(s=>styleProgress(s)<s.steps);
  const lines=[];
  if(ready.length)lines.push('中转舱衣柜可兑换'+ready.map(s=>s.name+'（'+s.cost+' 残响）').join('、')+'。');
  if(next)lines.push('下一目标 · '+next.goal+'（'+styleProgress(next)+'/'+next.steps+'） · '+next.name+'。');
  return lines.join(' ');
}
function discoverEnemy(enemy){
  if(enemy.type===rigPartType)return;
  discover('enemy/'+enemy.type);
  if(enemy.boss)discover(rotationActor(enemy)?'boss-phase/'+enemy.type+'/'+enemy.phase:'phase/'+sector+'/'+enemy.phase);
}
function countReturnMarks(amount,source=a){
  if(amount && bossRulesVersion>=27 && activeRefit('relay')){
    const before=a.relayMarks??0;
    a.relayMarks=before+amount;
    if(before<2 && a.relayMarks>=2)practiceRefit('relay');
    if(before<3 && a.relayMarks>=3 && awakened('relay') && finaleReady('relay')){
      const targets=finaleTargets(source,4).slice(0,3);
      if(targets.length)relayFinale([source,...targets]);
    }
  }
  if(amount)recordCommission('mark');
  if(!archiveEnabled || training || !amount || archiveFacts.has('achievement/marks'))return;
  a.archiveMarks=(a.archiveMarks??0)+amount;
  if(a.archiveMarks>=6)earnAchievement('marks');
}
function passengerFragment(){
  const first=(seed+route.length)%loreLines.length;
  if(!archiveEnabled)return first;
  for(let i=0;i<loreLines.length;i++){
    const id=(first+i)%loreLines.length;
    if(!archiveFacts.has('passenger/'+id))return id;
  }
  return first;
}
function recoverArchive(arrow,modules,cleared,lines=[],level=0,roster=null,rules=0){
  if(!archiveEnabled)return;
  if(arrow)discover('arrow/'+arrow);
  for(const id of modules)discover('module/'+id);
  const passed=voyageOrder(rules).slice(0,cleared);
  for(const s of passed)discover('sector/'+s);
  if(arrow && cleared){
    discover('memory/'+arrow);discover('achievement/pilot'+arrow);
    for(const s of passed){
      const room=roster?.[s]??planFor(s).bossRoom;
      discover('achievement/boss'+room);markMastery(arrow,room);
    }
  }
  if(passed.includes(finaleSector)){
    recordCoreClear(level);if(arrow)discover('core-arrow/'+arrow);
  }
  for(const line of lines){
    const id=loreLines.indexOf(line);
    if(id!==-1)discover('passenger/'+id);
  }
}

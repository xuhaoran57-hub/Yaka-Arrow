// The two-second illustrations share the game's module IDs. The caption gives the
// trigger or magnitude while the card's full description stays available throughout.
const rewardDemos=[
  ['chain','3 个不同目标 → 下跳双速双伤'],['chain','强化跳半径 8 格'],['chain','优先未命中的目标'],
  ['mark','标记 5 秒 · 引爆 +2'],['burst','半径 2 身宽 · 溅射 2'],['wide','回程总宽度 +1 身宽'],
  ['interrupt','首击打断 · 免疫 3 秒'],['pull','向玩家牵引至多 2 身宽'],['return','打断后 1 秒内 · 回速 ×2'],
  ['pierce','强化击破 → 下跳穿透'],['burst','同趟第 2 次引爆起 +2'],['interrupt','2 秒内下次直伤 +2'],
  ['out','基础去程伤害'],['out','去程速度'],['return','回程速度'],['return','回程伤害'],['walk','移动速度'],['heal','体力上限'],
  ['chain','续跳 +2 格 · 回程伤害 0'],['out','去程 +2 · 受伤 +1'],['return','自动召回 · 回程伤害 ×2'],
  ['doors','预告门后 1 层'],['burst','强化跳挂标并立即引爆'],['interrupt','打断 → 储存 1 次强化'],
  ['interrupt','主箭引爆 → 打断蓄力'],['split','2 枚副箭 · 邻敌 3 / 原目标 5'],['burst','追加 4 · 最多 3 个邻敌'],
  ['interrupt','易伤 2 秒 · 敌机 ×1.5 / 首领 ×3'],['out','每趟首击频能 +1'],['chain','跳距 ≥3 格 · 伤害 +1'],
  ['rebound','孤立目标 · 每趟折返 1 次'],['hover','悬停 0.4 秒 → 下发强化'],['chain','每第 5 跳伤害 +2'],
  ['chain','每第 3 次主命中 · 频能 +2'],['mark','标记时间 5 → 8 秒'],['mark','每层引爆 +1 · 上限 2 层'],
  ['mark','首击标记扩至 2 格内 1 名邻敌'],['mark','首次引爆补 1 枚标记'],['burst','带爆 2 格内另 1 枚标记'],
  ['burst','延迟 0.4 秒 · 伤害 5 / 8'],['out','蓄力目标首击弹速 +40%'],['interrupt','成功打断 · 频能 +2'],
  ['clear','2.5 格内清除至多 4 弹'],['returnCut','每趟回程可打断 1 次'],['interrupt','监听 2 秒 → 自动打断'],
  ['burst','半径 3 格 · 伤害 4 · 冷却 3 秒'],['wide','每个目标单侧 +0.25 格 · 上限 +0.75'],['stars','最多 4 枚标记 · 孤标 +5'],
  ['chain','3 秒内的 2 跳 · 半径 +2 格'],['interrupt','开场储备 1 次 · 打断补至 3 次'],['mark','打断时向 2 格内至多 2 名邻敌挂标'],
  ['interrupt','2 秒内打断 8 · 到期 4'],['chain','直击击破 → 下跳 +2 格'],['swap','换位无敌 0.2 秒 · 冷却 4 秒'],
  ['twins','两箭直击同敌 · 第二击 +1'],['twins','两条回程扫中同敌 +3'],['return','主动召回速度 +25%'],
  ['wide','本趟第 2 个回程目标起 +2'],['mark','共鸣首击 · 3 格内再标 1 敌'],['pierce','去程穿过 2 敌 → 回程 +3'],
  ['chain','第 3 跳直击 +2'],['clear','回程首爆 · 清身边 3 弹'],['interrupt','每舱首断 · 无敌 1 秒'],
  ['shield','挡 1 次 · 充能 '+shieldCharges+' 次恢复']
];
function rewardMagnitude(card){
  if(bossRulesVersion>=11){
    if(card.id===0)return '双速双伤 · 非首领战半径 +1';
    if(card.id===3)return '去程击破溅射 1.8 格 · 回程引爆 +2';
    if(card.id===6)return '首击打断 · 清弹 2 枚';
  }
  const caption=rewardDemos[card.id][1];
  if(card.kind!=='basic')return caption;
  if(card.id===12){
    const rank=level(12);
    return caption+' '+baseOutboundDamage(rank)+' → '+baseOutboundDamage(rank+1);
  }
  const amount=[20,25,1,12,2][card.id-13],unit=[13,14,16].includes(card.id)?'%':'';
  return caption+'加成 +'+level(card.id)*amount+unit+' → +'+(level(card.id)+1)*amount+unit;
}
function drawRewardDemo(canvas,card,progress){
  const g=canvas.getContext('2d'),kind=card.refit || card.perk?null:rewardDemos[card.id][0];
  const mint='#89f0d7',gold='#ffcf70',rose='#f59ab9',dim='#5e647d';
  const player=[10,23],near=[42,17],middle=kind==='pierce'?[74,11]:[72,9],far=[104,19];
  function line(a,b,color,width=1){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
  }
  function ring(point,r,color){
    g.strokeStyle=color;g.lineWidth=1;g.beginPath();g.arc(...point,r,0,Math.PI*2);g.stroke();
  }
  function dot(point,size,color){g.fillStyle=color;g.fillRect(Math.round(point[0]-size/2),Math.round(point[1]-size/2),size,size);}
  function between(a,b,u){return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];}
  function trace(path,u,color,width=1){
    const fraction=Math.min(.999999,Math.max(0,u))*(path.length-1),i=Math.floor(fraction);
    for(let j=0;j<i;j++)line(path[j],path[j+1],color,width);
    const tip=between(path[i],path[i+1],fraction-i);line(path[i],tip,color,width);dot(tip,3,'#fff7d8');
  }
  g.fillStyle='#171729';g.fillRect(0,0,116,32);
  line([5,27],[111,27],'#39384f');
  const q=Math.min(1,progress/.85);
  if(card.perk){
    const id=card.perk,style=evolvedSkills[id][2],base=[10,17],tip=[102,17];
    const ratio=(start,end)=>Math.min(1,Math.max(0,(q-start)/(end-start)));
    const out=[base,[35,8],[52,21],[78,8],tip],back=[tip,base];
    dot(base,6,mint);
    if(style==='armor' || style==='rhythm'){
      const center=[54,15];
      dot(center,7,mint);
      if(style==='rhythm')for(let i=0;i<3;i++)dot([38+16*i,4],4,q>(i+1)*.18?gold:dim);
      if(q<.58)for(const sign of [-1,1])dot([54+sign*(41-48*q),15],5,rose);
      else ring(center,4+20*ratio(.58,1),gold);
      if(['armor','dash'].includes(id))trace([center,tip],ratio(.58,1),mint);
    }else if(style==='relay'){
      const top=[63,5],bottom=[63,26];
      for(const p of [top,bottom]){dot(p,5,rose);ring(p,q<.58?4:8,gold);}
      line(top,bottom,'#cd9bff',2);trace(back,q,mint,2);
    }else if(style==='counter'){
      dot(tip,7,rose);
      if(q<.42)line(tip,base,rose,1);
      trace([base,tip],ratio(0,.42),mint);
      if(q>.42){ring(tip,4+10*ratio(.42,.8),gold);trace(back,ratio(.42,1),gold,2);}
    }else if(style==='trace'){
      for(const target of [[42,17],[72,17]])dot(target,7,rose);
      trace(back,ratio(0,.58),mint);
      if(q>.62)trace(back,ratio(.62,1),gold,3);
    }else{
      for(const target of out.slice(1))dot(target,5,rose);
      trace(out,ratio(0,.63),mint);
      if(style==='twins')trace([base,[55,6],tip],ratio(0,.63),gold);
      if(q>.61){ring(tip,8,gold);trace(back,ratio(.65,1),gold,2);}
    }
    return;
  }
  if(card.refit){
    const id=card.refit,ink=bossRulesVersion>=18 && id==='relay'?'#cd9bff':refitArt[id][0],base=[10,16],low=[71,24],up=[71,8],target=[90,16];
    const step=(from,to)=>Math.min(1,Math.max(0,(q-from)/(to-from)));
    const flash=(pt,at)=>{if(q>=at){const r=step(at,at+.22);ring(pt,2+r*7,ink);dot(pt,4,'#fff9d9');}};
    dot(base,6,mint);
    if(id==='fork'){
      const route=[base,[30,22],[46,10],[65,19],[84,11]];
      for(const pt of [...route.slice(1),[57,24],[106,6],[104,23]])dot(pt,5,rose);
      trace(route,step(0,.72),ink,1.5);
      if(q>.36)trace([route[2],[57,24]],step(.36,.59),gold);
      if(q>.72)for(const pt of [[106,6],[104,23]])trace([route[4],pt],step(.72,.96),gold);
      flash([57,24],.59);
    }else if(id==='relay'){
      const seals=[[40,17],[62,9],[82,20],[104,11]];
      for(const [i,pt] of seals.entries()){
        const at=.42+i*.14;
        if(bossRulesVersion>=18 && i && q>i*.07)line(seals[i-1],pt,ink,1.5);
        dot(pt,5,rose);
        if(q>i*.07)ring(pt,5,ink);
        if(i && q>at-.14)trace([seals[i-1],pt],step(at-.14,at),gold,2);
        flash(pt,at);
      }
      trace([base,seals[0]],step(0,.42),mint);
    }else if(id==='trace'){
      trace([base,target],step(0,.32),dim);
      dot([65,16],6,rose);dot([38,16],5,rose);
      if(q>.32){
        if(bossRulesVersion>=18){
          line(target,[29,16],q<.67?ink:dim,3);
          const crossing=[51,4+step(.48,.95)*17];
          dot(crossing,4,rose);flash([51,16],.81);
        }
        trace([target,base],step(.32,.84),ink,2);
        const bullet=[75,26-step(.32,.67)*10];
        if(q<.67)dot(bullet,4,rose);else flash([75,16],.67);
        flash([65,16],.49);flash([38,16],.71);
      }
    }else if(id==='counter'){
      for(const pt of [up,low,target])dot(pt,5,rose);
      if(q<.5){line(target,base,rose);ring(target,7-q*5,rose);}
      trace([base,target],step(.15,.5),ink,2);
      if(q>=.5){ring(target,3+step(.5,.81)*22,ink);flash(up,.73);flash(low,.73);}
    }else if(id==='twins'){
      const u=step(0,.52)-step(.62,.98);
      const first=between(base,[103,5],u),second=between(base,[103,26],u);
      for(const pt of [[44,16],[77,10],[78,21]])dot(pt,4,rose);
      line(first,second,ink,2);
      trace([base,first],1,gold);trace([base,second],1,mint);
      if(q>.62)flash([44,16],.8);
    }else{
      for(let i=0;i<3;i++)dot([42+i*15,9],7,q>(i+1)*.22?ink:dim);
      dot(target,6,rose);trace([base,[73,19],base],(q%.22)/.22,mint);
      if(q>.66){trace([base,target],step(.66,.9),ink,3);flash(target,.9);ring(base,8,ink);}
    }
    return;
  }
  if(card.id===0){
    const path=[player,[33,16],[54,8],[77,20],[104,10]];
    dot(player,6,mint);for(const enemy of path.slice(1))dot(enemy,5,rose);
    trace(path.slice(0,4),Math.min(1,q/.8),gold);
    if(q>.8){trace(path.slice(3),(q-.8)/.2,mint,3);if(q>.95)ring(path[4],6,gold);}
    return;
  }
  if(kind==='shield'){
    const pilot=[18,16],impact=[27,16],fill=Math.floor(Math.max(0,(q-.35)/.65)*shieldCharges+1e-8);
    dot(pilot,6,mint);
    if(q<.3)dot(between([98,16],impact,q/.3),4,rose);
    if(q<.3 || fill===shieldCharges)ring(pilot,9,mint);
    else if(q<.42)ring(impact,3+(q-.3)*42,gold);
    for(let i=0;i<shieldCharges;i++)dot([41+7*i,16],4,i<fill?gold:dim);
    return;
  }
  if(kind==='doors'){
    for(const [i,point] of [[30,16],[73,8],[73,23]].entries()){
      if(!i || q>.32){if(i)line([30,16],point,dim);g.strokeStyle=i?mint:gold;g.strokeRect(point[0]-4,point[1]-5,8,10);}
    }
    return;
  }
  if(kind==='heal' || kind==='walk'){
    if(kind==='walk'){line(player,[93,23],dim);dot(between(player,[93,23],q),6,mint);}
    else for(let i=0;i<6;i++){const x=20+i*13;g.strokeStyle=dim;g.strokeRect(x,12,9,9);if(i<4 || q>.45)dot([x+4.5,16.5],7,i<4?mint:gold);}
    return;
  }
  const towards=kind==='pull' && q>.42?between(near,player,Math.min(.55,q-.42)):near;
  const targets=[towards,middle,far];
  const pilot=kind==='swap' && q>.64?middle:player;
  dot(pilot,6,mint);for(const enemy of targets)dot(enemy,5,rose);
  const end=kind==='rebound'?near:far;
  if(['chain','split','rebound','hover','swap'].includes(kind)){
    const path=kind==='rebound'?[player,near,[58,5],near]:[player,near,middle,end];
    if(kind!=='swap' || q<=.64)trace(path,kind==='hover'||kind==='swap'?Math.min(q*1.8,2/3):q,gold);
    if(kind==='split' && q>.4)for(const p of [[79,27],[77,3]])trace([near,p],Math.min(1,(q-.4)*2.3),mint);
    if(kind==='hover' && q>.48)ring(middle,4+q*2,gold);
    if(kind==='swap' && q>.64){line(player,middle,mint);dot(player,3,gold);}
  }else if(kind==='returnCut' || kind==='clear'){
    trace(kind==='clear'?[player,near,far]:[player,far],Math.min(1,q*2),gold);
    const cut=kind==='clear'?.3:.72;
    if(kind==='returnCut' && q>.5)trace([far,near,player],(q-.5)*2,mint);
    g.fillStyle=q<cut?gold:dim;g.fillRect(36,9,q<cut?12:3,2);
    if(q>=cut && q<cut+.24)ring(near,(q-cut)*42,mint);
    if(kind==='clear' && q<cut)for(const point of [[36,13],[49,15],[39,23],[48,22]])dot(point,2,gold);
  }else if(['mark','burst','stars','interrupt','pull'].includes(kind)){
    trace([player,near,far],Math.min(1,q*1.8),gold);
    if(q>.24 && q<.75)ring(towards,5,mint);
    if(kind==='interrupt'){
      line([near[0]-5,near[1]-7],[near[0]+5,near[1]-7],q<.43?gold:dim,2);
      if(q>.43 && q<.82)line([near[0]-4,near[1]-4],[near[0]+4,near[1]+4],mint,2);
    }else if(q>.56){
      if(kind==='stars')for(const p of targets)line(far,p,mint);
      trace([far,near,player],(q-.56)/.44,mint);
      if(q>.72 && kind!=='pull')ring(near,(q-.72)*(kind==='burst'?47:22),gold);
    }
  }else{
    const point=[103,16];
    const path=kind==='pierce'?[player,[106,5]]:[player,near,point];
    trace(path,Math.min(1,q*1.85),gold);
    if(kind==='twins')trace([player,middle,far],Math.min(1,q*1.85),mint);
    if(q>.54 && kind!=='out'){
      trace([path.at(-1),player],(q-.54)/.46,mint,kind==='wide'?4:1);
      if(kind==='twins')trace([far,[41,12],player],(q-.54)/.46,gold);
    }
  }
}

let stopCardDemo=null;
// One animation clock per panel. These diagrams are independent of combat,
// input state and the voyage RNG, including in reduced-motion mode.
function previewEvolutions(ids){
  const group=instruments.panel.querySelector('.panel-actions');
  for(const [i,button] of [...group.querySelectorAll('button')].entries()){
    button.dataset.evolution=ids[i];
    button.classList.add('evolution-pick');
    const tag=reportNode('small','',['流派','联动','应对'][i]);
    button.prepend(tag);
  }
  previewRefits(group,ids,true);
}
function previewRefits(group,ids,perks=false){
  stopCardDemo?.();
  const scenes=[];
  const buttons=[...group.querySelectorAll('button')];
  for(const [i,button] of buttons.entries()){
    const id=ids?.[i]??button.dataset.refit;
    if(!id)continue;
    const canvas=document.createElement('canvas');
    canvas.width=116;canvas.height=32;canvas.className='refit-demo';canvas.setAttribute('aria-hidden','true');
    if(ids)button.prepend(canvas);
    else button.querySelector('b').after(canvas);
    scenes.push([canvas,id]);
  }
  const still=reducedMotion.matches || !preferences.effects;
  const start=performance.now();
  let handle,last=-Infinity;
  const stop=()=>{cancelAnimationFrame(handle);if(stopCardDemo===stop)stopCardDemo=null;};
  function render(now){
    if(!group.isConnected || phase!=='end'){stop();return;}
    if(now-last>45){
      for(const [canvas,id] of scenes)drawRewardDemo(canvas,perks?{perk:id}:{refit:id},still?.65:((now-start)%2100)/2100);
      last=now;
    }
    if(!still)handle=requestAnimationFrame(render);
  }
  stopCardDemo=stop;render(start);
}
function attachCardDemo(button,icon,card){
  const canvas=document.createElement('canvas');canvas.width=116;canvas.height=32;canvas.className='card-demo';
  canvas.hidden=true;canvas.setAttribute('aria-hidden','true');icon.after(canvas);
  let frame,timer,origin,held=false;
  function stop(){
    cancelAnimationFrame(frame);icon.hidden=false;canvas.hidden=true;delete button.dataset.preview;
    if(stopCardDemo===stop)stopCardDemo=null;
  }
  function start(){
    if(!button.isConnected || !canvas.hidden)return;
    stopCardDemo?.();stopCardDemo=stop;icon.hidden=true;canvas.hidden=false;button.dataset.preview='true';
    const startAt=performance.now(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function paint(now){
      if(!button.isConnected){stop();return;}
      drawRewardDemo(canvas,card,still?.72:((now-startAt)%2000)/2000);
      if(!still)frame=requestAnimationFrame(paint);
    }
    paint(startAt);
  }
  function cancelHold(){clearTimeout(timer);origin=null;}
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')start();});
  button.addEventListener('pointerleave',e=>{cancelHold();if(e.pointerType==='mouse')stop();});
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))start();});
  button.addEventListener('blur',()=>{cancelHold();stop();});
  button.addEventListener('pointerdown',e=>{
    cancelHold();held=false;
    if(e.pointerType==='mouse' || !e.isPrimary)return;
    origin=[e.clientX,e.clientY];
    timer=setTimeout(()=>{held=true;start();},420);
  });
  button.addEventListener('pointermove',e=>{if(origin && Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>8)cancelHold();});
  button.addEventListener('pointerup',cancelHold);
  button.addEventListener('pointercancel',()=>{cancelHold();held=false;stop();});
  button.addEventListener('contextmenu',e=>e.preventDefault());
  button.addEventListener('click',e=>{if(held){held=false;e.preventDefault();e.stopImmediatePropagation();}},true);
}
const rewardTerms=[
  ['晶币 / 残响','晶币在本航次购买模块和服务，返航后清零。残响保留到下次，在中转舱使用。'],
  ['断链 / 干扰','断链实线圈内停止续跳，仍能收箭。干扰圈内续跳半径减少 2 格。'],
  ['加固 / 遗盾','加固抵挡第一次伤害。遗盾精英被击破时，3 格内其他敌人各获得 2 点护盾。'],
  ['共鸣 / 三连共鸣','回手瞬间再按发箭，完美接箭触发共鸣。连续成功三次，接下来 3 秒延长续跳距离。'],
  ['频段根','跃频、标频、截频的起始模块。装入后，同频段的进阶模块才会出现。'],
  ['去程 / 续跳','发箭到第一次命中是去程的开始，从落点转向下一个目标叫续跳。'],
  ['回程','松手收箭，箭沿回程扫过敌人，可对带标目标触发引爆。'],
  ['强化跳','跃频连续命中三个不同敌人后，下一跳双速、双伤。部分模块也能触发。'],
  ['身宽 / 格','一身宽约为一格。半径从起点向外量，总宽度是轨迹两侧宽度之和。'],
  ['频能','哨箭命中积能，最高 8 点，回手后清零。'],
  ['打断 / 引爆','截频可打断金色蓄力。引爆消耗目标身上的标记并造成额外伤害。'],
  ['双频 / 联动','双频模块需要同时持有两个频段根。标有联动的卡能与现有模块配合。']
];
function appendRewardTerms(){
  const hint=document.createElement('small');hint.className='card-preview-hint';
  hint.textContent=matchMedia('(hover: none)').matches?'长按卡片看演示':'悬停或用 Tab 聚焦卡片看演示';
  if(instruments.panel.querySelector('.module-card'))instruments.panel.querySelector('.panel-copy').append(hint);
  const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('dl');
  details.className='reward-terms';summary.textContent='术语图鉴';
  for(const [term,definition] of rewardTerms){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=term;dd.textContent=definition;
    if(bossRulesVersion>=11 && !silenceLevel && term==='共鸣 / 三连共鸣'){
      dd.textContent='回手后 0.15 秒内再发触发共鸣。稍慢一点，在 0.25 秒内再发可得余音，起手 +1 频能，不计入连击。连续三次共鸣可延长续跳距离 3 秒。';
    }
    list.append(dt,dd);
  }
  details.append(summary,list);instruments.panel.append(details);
}

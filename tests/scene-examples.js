// Gallery fixtures live only in the isolated regression page. Use the same
// triggers, hit resolver and clock markers as the game. No reward is granted.
const previewStyles={
  fork:[0,1,2,9,29],relay:[3,4,5,10,35],trace:[3,5,14,15,46],
  counter:[6,7,8,11,13],twins:[3,5,13,14,15],rhythm:[13,14,25,31,0]
};
const styleExamples=Object.keys(previewStyles);
const missionExamples=['歼灭战','突破战','追猎战','拆解战','防守战','生存战','悬赏战','悬赏战','精英战'];
const closingExamples=[
  ['一箭清舱','沿最后一条真实箭迹重现收尾，保留无伤徽章。',.64],
  ['突破战','目标摧毁后解除锁定，剩余敌人撤离，中央航道点亮。',.78],
  ['追猎战','目标框解体，护卫撤离。只剩 1 点体力时显示绝境反击。',.74],
  ['拆解战','两个装置先后熄灭，供电线断开，敌人撤离。',.84],
  ['防守战','设施启动，屏障向外展开，未击破的敌军离场。',.84],
  ['生存战','计时完成，撤离航道开启，危险弹幕淡出。',.86],
  ['悬赏达成','在期限内拿下悬赏目标并清场，额外奖励兑现。',.83],
  ['悬赏超时','保留通关结果，明确提示未获得额外晶币。',.83],
  ['精英战','装甲剥落，核心爆裂，战利品飞回。',1.12],
  ['最终通关','哨箭归位，航迹闭合。',3.1]
];
function previewEnemy(x,y){
  const e=spawn(1,x,y,0,true);
  e.hp=e.maxHp=26;
  return e;
}
function prepareStyleExample(id){
  boardTimingTrial(3,0,previewStyles[id],29,relaySector,id==='twins'?'双生':'标准',id);
  t=5;es=[];shots=[];fx=[];p.x=8;p.y=7.66;
  rewardHistory.awakeningSteps=awakeningTasks[id].goal-1;
  for(const [x,y] of [[8,4.15],[6.04,4.66],[9.84,4.96],[8.29,5.88]])previewEnemy(x,y);
  if(id==='relay')for(const e of es)e.knot=t+9;
  const fly=(f,x,heading)=>Object.assign(f,{x,y:4.29,state:'out',heading,visited:new Set([es[0]]),
    hit:new Set(),block:new Set(),returnRadius:recallRadius(),chain:new Set(),hops:4,energy:3,goal:es[1],first:false,last:es[0]});
  if(id!=='rhythm')fly(a,twinArrow?4.44:8,-.36);
  if(twinArrow)fly(twinArrow,11.56,Math.PI+.26);
  if(id==='counter')m.breaks=1;
  if(id==='trace'){a.state='back';a.deliberate=true;a.passes=1;}
  if(id==='relay'){a.state='back';a.relayMarks=2;}
  if(id==='rhythm')catchStreak=2;
}
function stepStyleExample(id,base,s){
  const hit=es[0];
  if(s>=.58 && !awakened(id)){t=base+.58;practiceRefit(id);}
  if(s>=2.04 && !m.finals?.[id]){
    t=base+2.04;
    switch(id){
      case 'fork':a.hops=5;forkFinale(hit);break;
      case 'relay':countReturnMarks(1,hit);break;
      case 'counter':m.breaks=2;counterFinale(hit);break;
      case 'trace':a.passes=2;traceFinale(hit);break;
      case 'twins':twinCross(hit,a,false);break;
      case 'rhythm':catchStreak=0;rhythmBeat(true);break;
    }
  }
  if(id==='trace' && s>=2.34 && m.finals?.trace?.echo){t=base+2.34+1e-9;tickTraceFinale();}
  if(id==='rhythm' && s>=2.46){
    const row=m.finals.rhythm;
    while(row.charges && s>=2.46+(4-row.charges)*.24){
      const i=4-row.charges;t=base+2.46+i*.24;rhythmFinale(es[i]);
    }
  }
  t=base+s;
  fx=fx.filter(item=>item.end>t);
  trimBattleVfx(t);
}
function prepareClosingExample(index){
  boardTimingTrial(3,0,[],29,0);
  t=42.6;es=[];shots=[];fx=[];p.x=8;p.y=7.87;phase='end';
  if(index===24){sector=finaleSector;startInterlude('victory',3.1);return;}
  const mission=missionExamples[index-15],targets=[];
  const timed=mission==='防守战'||mission==='生存战';
  const withdraw=timed || ['突破战','追猎战','拆解战'].includes(mission);
  if(!timed)for(const x of mission==='拆解战'?[6,10]:[8]){
    const e=previewEnemy(x,4.05);
    targets.push(es.indexOf(e));
    if(mission==='精英战')e.elite='分裂';
    e.hp=0;e.defeatedAt=t;
  }
  if(withdraw)for(const pos of [[4.2,4.8],[8.9,2.4],[11.85,5.38]])previewEnemy(...pos);
  Object.assign(m.sortie,{mission,targets,bonus:index===21?2:0,deadline:t});
  m.hurt=index===17?2:0;
  if(index===15){
    m.series={fast:7,last:t,longest:7};
    for(const [x,y] of [[8,7.9],[4.5,5.8],[11,5],[6.2,3],[8,4.05]])arrowWake.push({x,y,at:t-.09});
  }
  if(index===17)p.hp=1;
  if(index===23)m.series={fast:8,last:t,longest:8};
  startMissionVictory(battleOutcome(true),index===15,p.hp);
}

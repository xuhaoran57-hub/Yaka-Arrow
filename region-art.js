// Same 100-unit pivots, cached joints and hit lighting as the device atlas.
// Mirror only the cut, keeping the painted bevels and light direction on each side.
function pairedRegionalParts(x,y,points,w,h){
  return [false,true].map(right=>{
    const flip=u=>right?100-u:u;
    const path='M'+points.map(([u,v])=>flip(u)+' '+v).join('L')+'Z';
    return [flip(x),y,path,w,h];
  });
}
const regionalFrames=[
  {dy:-.055,parts:pairedRegionalParts(38,47,[[0,0],[32,0],[32,34],[38,42],[38,50],[34,55],[36,71],[0,71]],5,6)}, // 引航蜂
  {dy:-.04,parts:pairedRegionalParts(33,43,[[0,0],[25,0],[32,30],[34,38],[31,47],[25,52],[24,71],[0,71]],5,7)}, // 爆裂蜂
  {parts:pairedRegionalParts(26,49,[[0,42],[29,42],[33,49],[29,59],[31,70],[40,79],[40,100],[0,100]],6,6)}, // 维修无人机
  {parts:pairedRegionalParts(40,47,[[34,43],[46,43],[47,59],[48,100],[32,100],[33,58]],7,9)}, // 磁轨炮
  {}, // 过载吸收器
  {parts:pairedRegionalParts(33,48,[[0,0],[36,0],[36,36],[32,44],[34,50],[37,60],[36,100],[0,100]],5,7)}, // 相位机
  {parts:pairedRegionalParts(29,39,[[0,0],[37,0],[37,30],[29,38],[27,47],[19,55],[0,52]],7,8)}, // 护盾发生器
  {parts:pairedRegionalParts(32,41,[[0,0],[33,0],[33,43],[26,53],[23,68],[0,68]],6,9)}, // 回声炮台
  {parts:pairedRegionalParts(27,62,[[0,0],[47,0],[47,45],[40,45],[40,54],[33,60],[32,66],[18,66],[0,58]],7,9)}, // 共振节点
  {parts:pairedRegionalParts(23,50,[[0,42],[28,42],[35,54],[31,62],[30,100],[0,100]],8,8)}, // 核心守卫
  {parts:pairedRegionalParts(32,48,[[0,0],[39,0],[39,42],[35,50],[36,100],[0,100]],7,8)}, // 执行者
  {}, // 能量棱镜
  {parts:pairedRegionalParts(29,57,[[0,0],[27,0],[27,45],[34,52],[34,69],[25,78],[0,78]],7,7)}, // 能量输送机
  {dy:-.04,parts:pairedRegionalParts(31,34,[[0,0],[35,0],[37,34],[30,42],[30,60],[39,100],[0,100]],6,6)}, // 折跃机
  {parts:[[50,54,'M44 48H56L58 91H42Z',8,10]]}, // 轨道炮台
  {parts:[[50,59,'M50 44L60 48 64 59 60 69 50 73 40 69 36 59 40 48Z',14,14]]}, // 重力锚点
  {parts:pairedRegionalParts(27,45,[[0,0],[42,0],[42,26],[36,40],[32,46],[18,46],[0,43]],8,5)}, // 电弧守卫
  {dy:-.06,parts:pairedRegionalParts(29,48,[[0,0],[36,0],[36,30],[31,37],[31,53],[25,63],[0,65]],5,7)}, // 重构无人机
  {parts:pairedRegionalParts(27,48,[[0,0],[29,0],[29,38],[27,45],[27,56],[29,60],[26,71],[26,100],[0,100]],7,6)}, // 环流调度官
  {parts:pairedRegionalParts(32,50,[[0,8],[36,8],[36,33],[31,45],[36,63],[34,72],[0,72]],5,9)} // 相位电容
];
function orientRegionalUnit(e,pose,now){
  if(e.type===railGun || e.type===echoGun || e.type===tramGun){
    ctx.rotate((e.angle??Math.PI/2)-Math.PI/2);
  }else if(e.type===absorber){
    // The six outside warning segments stay fixed as the rotor accelerates.
    if(animateSignals())ctx.rotate(Math.floor((now-e.spawn)*8)*Math.PI/48+pose.wind*.48);
  }else if(e.type===phaseUnit || e.type===warper || e.type===energyPrism || e.type===dispatcher){
    if(animateSignals())ctx.translate(0,snap(.045*pose.idle));
  }
}
function drawRegionalParts(e,pose,now,part,light){
  const r=e.region,motion=animateSignals(),idle=motion?pose.idle:0;
  const {load,wind,kick}=pose,lit=.34+idle*.22;
  const shift=r?.shift?clampUnit(1-(r.shift.at-now)/1.1):0;
  const pair=(dx,dy,turn=0)=>{part(1,-dx,dy,turn);part(2,dx,dy,-turn);};
  switch(e.type){
    case guideBee:case blastBee:case rebuilder:{
      const beat=motion?Math.sin(Math.floor((now-e.spawn)*24)/24*21+e.x):0;
      const repair=e.type===rebuilder,blast=e.type===blastBee;
      pair(0,-beat,beat*(repair?.16:.24)+load*.26);
      if(repair)light(50,49,5+5*wind,'#e0ffbb',lit+wind);
      else if(blast)light(50,61,6,'#fff1a4',lit+pose.death);
      else light(50,45,4,'#cdfff4',lit);
      break;}
    case medicDrone:
      pair(0,4*load-3*kick,.07*idle-.37*load+.23*kick);
      light(50,46,4+4*wind,'#efffde',wind+kick);break;
    case railGun:{
      const travel=4*load-10*kick;
      pair(0,travel);
      for(const x of [39,61])light(x,75+travel,4+3*wind,'#fff6bc',wind+kick);
      break;}
    case absorber:
      light(50,50,6+7*wind,'#fffad1',Math.max((r?.hits??0)/7,wind,kick));break;
    case phaseUnit:
      pair(shift*4,-shift*4,.04*idle+.33*shift);
      light(50,50,7,'#ffe8ff',lit+shift);break;
    case shieldUnit:
      pair(0,-2*idle,.07*idle);
      light(50,48,7,'#bbeaff',lit);break;
    case echoGun:
      pair(3*load-2*kick,0,.16*load-.13*kick);
      light(50,69,6+8*wind,'#ffe7fe',wind+kick);break;
    case pulseNode:
      pair(0,-load*5+kick*3,.14*load);
      light(50,68,5+5*wind,'#fffdc9',lit+wind+kick);break;
    case sentinel:
      pair(load*4,pose.dash?6:4*kick-6*load,.36*load-.26*kick);
      light(50,40,4,'#fffac1',wind+kick);break;
    case executor:
      pair(2*load,-4*load+6*kick,.11*load);
      light(50,56,5+3*wind,'#fff0a2',wind+kick);break;
    case energyPrism:
      light(50,54-idle*8,5,'#e1ffff',lit+.2);break;
    case feeder:
      pair(0,2*idle,.055*idle);
      light(50,46+idle*9,4,'#d5fff0',lit);break;
    case warper:
      pair(0,-3*shift,.08*idle-.43*shift);
      light(50,52,5+5*shift,'#ffe8ff',lit+shift);break;
    case tramGun:{
      const travel=4*load-10*kick;
      part(1,0,travel);
      light(50,78+travel,5,'#fff2bb',wind+kick);break;}
    case anchorUnit:
      part(1,0,-3*load,wind*Math.PI);
      light(50,59-3*load,5+5*wind,'#fff5ff',wind+kick);break;
    case arcGuard:
      pair(0,-5*load+4*kick);
      for(const x of [27,73])light(x,17-5*load+4*kick,4,'#fff1b2',wind+kick);
      break;
    case dispatcher:{
      const stage=(e.phase??1)-1,arc=r?.cast==='电弧',pull=r?.cast==='牵引';
      pair(stage*1.4+load*(arc?7:3),1.3*idle+4*kick-(pull?7:3)*load,
        .025*idle+stage*.04+(pull?-.32:arc?.32:.12)*load-.1*kick);
      light(50,47,4+6*wind,pull?'#e8ceff':arc?'#ffbc97':'#defffe',lit+wind+kick);break;}
    case capacitor:
      pair(3*load,0,.1*load);
      light(50,44+idle*6,4+4*wind,'#d8ffff',lit+wind+kick);break;
  }
}
function paintRegionalPortrait(g,type){
  const index=encounterFrame({type}),{art}=atlasTiles[index];
  const draw=()=>{
    const size=type===dispatcher?52:46;
    if(!paintEncounterTile(g,index,40-size/2,22-size/2,size))
      paintRegionalFallback(g,type,40,22,40,0,false);
  };
  if(art.complete)draw();
  else{
    art.addEventListener('load',draw,{once:true});
    art.addEventListener('error',draw,{once:true});
  }
}

// The original silhouettes remain available during loading and for the gallery.
function paintRegionalFallback(g,type,x,y,size,now,flash){
  const accent=flash?'#fffbd9':regionalUnit(type)[3],edge='#21162f',steel=flash?'#ffdcb6':'#9881b1';
  const shade='#49385f',lamp='#fff2bb',dark='#17152d',idle=Math.sin(now*5);
  g.save();g.translate(x,y);g.scale(size/26,size/26);
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const shell=(x,y,w,h,c=steel)=>{
    box(x-1,y,w+2,h,edge);box(x,y-1,w,h+2,edge);
    box(x,y,w,h,shade);box(x,y,w,h-2,c);box(x+1,y,w-2,1,lamp);
  };
  const both=draw=>{for(const side of [-1,1]){g.save();g.scale(side,1);draw();g.restore();}};
  const core=()=>{
    box(-4,-4,8,9,dark);box(-3,-3,6,7,accent);box(-2,-2,3,2,lamp);box(1,2,2,2,steel);
  };
  const wings=()=>both(()=>{
    const rise=Math.round(idle*2);
    shell(4,-6+rise,7,5,accent);box(7,-5+rise,3,2,lamp);
    shell(4,2-rise,5,4);box(6,3-rise,2,2,accent);
  });
  switch(type){
    case guideBee:case blastBee:
      wings();shell(-4,-7,8,15);box(-3,-4,6,3,edge);box(-2,-4,4,2,accent);
      if(type===guideBee){
        for(let i=0;i<3;i++){box(-3+i,1+i,2,2,accent);box(2-i,1+i,2,2,accent);}
        box(-1,8,2,3,accent);
      }else{
        box(-5,0,10,7,edge);box(-4,1,8,5,accent);box(-1,1,2,3,lamp);box(-1,5,2,1,lamp);
        both(()=>box(3,-10,2,4,accent));
      }
      break;
    case medicDrone:
      both(()=>{shell(5,-4,6,9);box(6,5,4,2,accent);box(8,7,2,2,lamp);});
      shell(-6,-7,12,14);box(-5,-5,10,10,dark);box(-4,-1,8,3,accent);box(-1,-4,3,9,accent);break;
    case railGun:case echoGun:
      shell(-7,-7,14,12);both(()=>{
        shell(6,-4,4,10);box(7,-2,2,6,accent);
        if(type===railGun){shell(1,0,3,11);box(2,3,1,7,accent);}
        else for(let i=0;i<3;i++)box(2+i*3,5+i,2,3,accent);
      });
      box(-4,-5,8,3,dark);box(-3,-4,6,1,accent);
      if(type===echoGun){shell(-2,-1,4,8,accent);box(-1,5,2,3,lamp);}
      break;
    case absorber:case pulseNode:
      if(type===absorber){
        g.save();g.rotate(Math.floor(now*5)*Math.PI/36);
        for(let i=0;i<6;i++){shell(-2,-11,4,6,accent);g.rotate(Math.PI/3);}
        g.restore();core();
      }else{
        both(()=>{shell(5,-8,4,16);box(6,-6,2,12,accent);box(9,-1,3,2,lamp);});
        shell(-6,-2,12,4);core();
      }
      break;
    case phaseUnit:
      both(()=>{for(let i=0;i<4;i++)box(3+2*i,-7+3*i,3,8-i,accent);});
      shell(-3,-8,6,17);core();box(-1,6,2,6,accent);box(-1,-12,2,5,accent);break;
    case shieldUnit:case energyPrism:{
      const count=type===shieldUnit?6:4;
      for(let i=0;i<count;i++){shell(-3,-10,6,4,accent);g.rotate(Math.PI*2/count);}
      if(type===energyPrism)g.rotate(Math.PI/4);
      core();break;
    }
    case feeder:case capacitor:
      both(()=>{shell(5,-7,4,14,accent);box(6,-4,2,8,dark);});
      if(type===feeder){wings();shell(-3,-9,6,18);}
      else{g.rotate(Math.PI/4);shell(-6,-6,12,12);}
      core();break;
    case warper:
      both(()=>{shell(3,-9,7,4,accent);shell(5,-4,4,10);box(7,6,2,5,accent);});
      g.rotate(Math.PI/4);core();break;
    case tramGun:
      shell(-10,-6,20,10);both(()=>{shell(6,-3,4,9,accent);box(6,6,4,2,edge);});
      shell(-2,-3,4,15,accent);box(-1,1,2,7,lamp);break;
    case anchorUnit:
      shell(-1,-9,2,16);both(()=>{shell(2,5,7,3,accent);shell(8,1,3,5,accent);});
      shell(-6,-8,12,4,accent);core();break;
    case arcGuard:
      both(()=>{shell(4,-8,4,16);shell(8,-4,3,8,accent);box(5,-11,2,4,lamp);});
      shell(-5,-4,10,8,accent);core();break;
    case rebuilder:
      wings();shell(-5,-6,10,13);
      for(let i=-1;i<=1;i++)box(i*3-1,1-Math.round(idle*i),2,6,accent);
      box(-2,-5,4,3,accent);break;
    case dispatcher:
      both(()=>{shell(6,-7,5,15);shell(8,-10,3,7,accent);shell(4,5,3,6,accent);});
      shell(-6,-8,12,16);box(-5,-4,10,9,dark);g.rotate(Math.round(now*5)*Math.PI/12);
      for(let i=0;i<4;i++){box(-1,-9,2,5,accent);g.rotate(Math.PI/2);}
      core();break;
    case sentinel:
      both(()=>{shell(5,-7,6,11,accent);shell(6,3,4,6);box(8,8,2,4,lamp);box(5,-11,2,5,steel);});
      shell(-5,-8,10,15);box(-4,-5,8,4,dark);box(-3,-4,6,2,accent);
      box(-2,2,4,6,accent);box(-1,4,2,6,lamp);break;
    case executor:
      both(()=>{shell(4,-3,7,6);shell(7,-8,3,15,accent);box(8,7,2,4,lamp);});
      shell(-4,-9,8,18);core();box(-1,-8,2,16,accent);box(-4,-1,8,2,lamp);break;
  }
  g.restore();
}
function drawRegionalFallback(e,now,flash){
  const size=enemySize(e),clock=animateSignals()?now:0;
  ctx.save();ctx.translate(snap(e.x),snap(e.y));
  if(e.type===railGun || e.type===echoGun || e.type===tramGun)ctx.rotate(e.angle-Math.PI/2);
  paintRegionalFallback(ctx,e.type,0,0,size,clock,flash);
  ctx.restore();
}
function drawRegionalWarnings(){
  const red='#ff726b',blue='#7cdaff',pink='#ff92e5',gold='#ffdc78';
  const ray=(e,angle,length,ink,width=2)=>line(e.x,e.y,e.x+Math.cos(angle)*length,e.y+Math.sin(angle)*length,ink,width/pixelsPerUnit);
  function cable(e,to,ink){
    if(!to)return;
    line(e.x,e.y,to.x,to.y,ink,2/pixelsPerUnit);
    const f=animateSignals()?t*1.6%1:.5;
    dial(e.x+(to.x-e.x)*f,e.y+(to.y-e.y)*f,.08,ink);
  }
  if(m.sortie){
    const s=m.sortie;
    if(bossRulesVersion>=27){drawAwakening();drawEvolutions();}
    if(s.transport && es[s.transport.source].hp>0 && s.transport.sent<2){
      const source=es[s.transport.source];
      dial(source.x,source.y,.95,gold);
      const left=s.started+5*(s.transport.sent+1)-t;
      if(left<1.5)for(const y of [3,5])dial(s.transport.sent?14:2,y,.35+Math.max(0,left)*.4,red);
    }
    if(sector===relaySector)for(const {on,lane,dir} of relayLanes()){
      ctx.save();ctx.globalAlpha=on<2?.32:on<6?.75:.1;
      for(const dy of [-.72,.72])line(0,lane+dy,16,lane+dy,'#68eec5',.04);
      for(let j=0;j<9;j++){
        const x=2*j+(animateSignals()?t*dir%2:0);
        for(const dy of [-.22,.22])line(x,lane+dy,x+dir*.3,lane,'#68eec5',.08);
      }
      ctx.restore();
    }
    if(s.plate)dial(p.x,p.y,.65,'#84e5ff');
    if(s.warning){
      const w=s.warning;
      dial(w.x,w.y,1.32,red);dial(w.x,w.y,1.32*clampUnit((w.at-t)/1.45),gold);
    }
    if(s.mission==='防守战' && s.deadline)line(7,9.45,9,9.45,gold,.18);
    for(const i of s.targets)if(es[i].hp>0 && s.mission!=='防守战' && !(s.mission==='悬赏战' && t>s.deadline))
      dial(es[i].x,es[i].y,.95,s.mission==='拆解战'?blue:gold);
  }
  for(const f of fx)if(f.regionBlast && f.end>t)dial(f.x,f.y,f.regionBlast,'#ffbb80');
  for(const e of es){
    const r=e.region;
    if(r?.blast>t){
      dial(e.x,e.y,2.35,red);dial(e.x,e.y,2.35*(r.blast-t),gold);
    }
    if(e.hp<=0 || t<e.spawn)continue;
    if(e.power!==undefined)cable(es[e.power],e,'#63ffc6');
    if(e.type===capacitor && boss && !boss.rig?.transit)cable(e,boss,blue);
    if(e.type===tramGun)line(3.5,e.y,12.5,e.y,'#b88463',.055);
    if(e.supply){
      cable(es[e.supply.source],e,blue);
      const radius=Math.max(.93,enemySize(e)*.6);
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3;
        ray({x:e.x+radius*Math.cos(angle),y:e.y+radius*Math.sin(angle)},angle+2*Math.PI/3,radius,blue);
      }
    }
    if(!r)continue;
    if(e.type===absorber){
      const ink=t<r.ready?'#927d9d':'#ff9952';
      ctx.save();ctx.setLineDash([.16,.14]);dial(e.x,e.y,3.5,ink);ctx.restore();
      for(let i=0;i<6;i++)signalArc(e.x,e.y,.95,i*Math.PI/3,i*Math.PI/3+.87,i<r.hits?ink:'#674866',4);
    }
    if(r.shift){
      ctx.save();ctx.globalAlpha=.55;ctx.setLineDash([.11,.11]);cable(e,r.shift,'#d896ff');
      ctx.restore();dial(r.shift.x,r.shift.y,.66,'#db9cff');dial(r.shift.x,r.shift.y,.66*(r.shift.at-t),'#ffe4ff');
    }
    if(!r.cast)continue;
    const u=chargeProgress(e,t);
    signalArc(e.x,e.y,Math.max(.84,enemySize(e)*.52),-Math.PI/2,u*2*Math.PI-Math.PI/2,showInterruptCue(e)?gold:red,3);
    ctx.save();ctx.setLineDash([.18,.11]);
    switch(r.cast){
      case '维修':case '修复':{
        const to=es[r.link]??e;
        if(to!==e)cable(e,to,'#6aff9e');
        ctx.setLineDash([]);ray({x:to.x-.25,y:to.y-.89},0,.5,'#6aff9e',4);
        ray({x:to.x,y:to.y-1.14},Math.PI/2,.5,'#6aff9e',4);break;
      }
      case '过载':for(let i=0;i<8;i++)ray(e,i*Math.PI/4,3.5,red);break;
      case '牵引':dial(r.aim.x,r.aim.y,2.6,'#cc94ff');dial(r.aim.x,r.aim.y,2.6*(1-u),gold);break;
      case '电弧':cable(e,es[r.link],red);break;
      case '重构':cable(e,r.aim,'#a6ff84');dial(r.aim.x,r.aim.y,.72,'#a6ff84');break;
      case '轨道':
        for(const offset of (e.type===dispatcher && e.phase>=2?[-.28,0,.28]:[0]))ray(e,e.angle+offset,18,red,u>.7?4:2);
        break;
      case '共振':cable(e,es[r.link],gold);break;
      case '执行':dial(r.aim.x,r.aim.y,1.45,red);dial(r.aim.x,r.aim.y,1.45*(1-u),gold);break;
      case '棱射':{
        for(const offset of [-.46,-.23,.23,.46])ray(e,e.angle+offset,6,red);
        const via=es[r.bend];
        if(via?.hp>0){
          cable(e,via,blue);ray(via,Math.atan2(r.aim.y-via.y,r.aim.x-via.x),15,blue);
        }else ray(e,e.angle,8,red);
        break;
      }
      default:ray(e,e.angle,r.cast==='突进'?4.5:20,r.cast==='回声炮'?pink:red,u>.7?4:2);
    }
    ctx.restore();
  }
}
function regionalReadouts(){
  if(m.sortie){
    const s=m.sortie;
    if(s.warning)signalLabel(s.warning,'移出红圈','#ff9386',1.4,true);
    if(s.mission==='防守战' && s.deadline)signalLabel({x:8,y:9.5},'闸门','#ffdf7d',.4,true);
    if(s.deadline)signalLabel({x:8,y:1.3},s.bonus?'悬赏达成':s.mission+' '+Math.max(0,Math.ceil(s.deadline-t))+'s','#ffdc78',.6,true);
    const leader=es[s.leader];
    if(leader?.hp>0 && leader.breach>t)signalLabel(leader,'回程破绽','#76ffbc',1.5,true);
  }
  for(const e of es){
    const r=e.region;
    if(r?.blast>t)signalLabel(e,'爆裂 '+(r.blast-t).toFixed(1),'#ff917b',.6,true);
    if(e.hp<=0 || e.spawn>t)continue;
    if(e.supply)signalLabel(e,'护盾 '+Math.ceil(e.supply.hp),'#85dcff');
    if(!r)continue;
    if(r.cast)signalLabel(e,r.cast+' '+Math.max(0,e.until-t).toFixed(1)+(showInterruptCue(e)?' · 可断':''),'#ffe6ae',Math.max(1.1,enemySize(e)*.62),true);
    else if(r.shift)signalLabel(r.shift,'转移','#dfa5ff',.88,true);
    else if(e.type===absorber)signalLabel(e,t<r.ready?'冷却':'过载 '+r.hits+'/6','#ffb478',1.1,true);
    else if(regionalUnit(e.type) && t<e.spawn+2)signalLabel(e,labels[e.type],regionalUnit(e.type)[3]);
  }
}

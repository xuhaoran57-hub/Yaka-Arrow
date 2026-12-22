// All poses use simulation time. The deck, hit regions and targeting stay in world space.
const quietEnemyMotion=matchMedia('(prefers-reduced-motion: reduce)');
function enemyWindup(e){return e.region?.cast?regionalCastTimes[e.action]:e.windup??(rotationActor(e)?1:e.type>=6?1.35:1);}
function chargeProgress(e,now){return e.charge && Number.isFinite(e.until)?clampUnit(1-(e.until-now)/enemyWindup(e)):0;}
function motionPulse(age,duration){return age>=0 && age<duration?1-age/duration:0;}
function enemyPose(e,now){
  const alive=e.hp>0 && e.spawn<=now,ready=alive && !(e.shieldUntil>now);
  const age=now-(e.firedAt??-Infinity),cut=ready?motionPulse(now-(e.staggerUntil-.14),.38):0;
  const wind=ready?chargeProgress(e,now):0;
  const moving=ready?motionPulse(now-(e.steppedAt??-Infinity),.12):0;
  const chaser=e.type===0 || e.type===1 || e.type===4;
  const brace=chaser && moving && !e.bay?clampUnit((1.55-dist(e,p))/.9):0;
  return {wind,load:wind+(e.cutWind??0)*cut,cut,age,
    kick:ready && !e.charge && !cut?motionPulse(age,.32):0,
    brace,contact:ready?motionPulse(now-(e.contactAt??-Infinity),.26):0,
    dash:ready && e.dash>now,step:moving*Math.sin((e.stride??0)*2*Math.PI),
    idle:alive && !quietEnemyMotion.matches?Math.sin(Math.floor((now-e.spawn)*12)/12*4+e.x*.17):0,
    death:e.hp<=0 && Number.isFinite(e.defeatedAt)?clampUnit((now-e.defeatedAt)/.22):0};
}
function paintBodyResponse(e,pose,now){
  const hit=motionPulse(now-(e.flashUntil-2/60),.11);
  if(!pose.death && !hit && !pose.cut)return;
  ctx.translate(e.x,e.y);
  if(pose.death){
    ctx.globalAlpha*=1-pose.death;ctx.translate(0,.16*pose.death);
    ctx.scale(1+.18*pose.death,1-.57*pose.death);
  }else{
    const angle=e.recoilAngle??e.angle??0;
    ctx.translate(snap(Math.cos(angle)*hit*.085),snap(Math.sin(angle)*hit*.085));
    ctx.rotate(pose.cut*.065);
  }
  ctx.translate(-e.x,-e.y);
}

// Polygons and pivots are in the 128-pixel cells of the original actor sheet.
// Cut each joint out of the base once. Each cached strip also has its own hit-flash strip.
const jointMasks={
  2:[[[33,91],[63,89],[59,106],[54,127],[29,127]],[[73,90],[93,86],[109,121],[76,124]],
     [[9,69],[35,64],[45,66],[39,77],[36,94],[13,99]],
     [[91,65],[110,66],[125,75],[124,99],[106,94],[100,81]]],
  3:[[[37,37],[59,37],[60,49],[58,81],[52,85],[41,83],[37,76]],
     [[69,37],[91,37],[93,48],[91,78],[86,85],[73,83],[69,76]],
     [[15,10],[110,10],[111,64],[99,77],[91,86],[37,86],[24,73],[15,64]]],
  4:[[[13,13],[38,16],[65,32],[79,49],[69,53],[31,43]],[[16,112],[38,105],[65,85],[75,72],[65,67],[30,79]]],
  5:[[[5,77],[38,72],[37,96],[41,126],[9,126]],[[68,102],[103,97],[124,125],[64,126]],
     [[85,37],[111,32],[126,48],[126,92],[108,109],[87,108],[76,91],[77,55]]],
  6:[[[9,12],[118,12],[124,52],[104,58],[82,38],[46,38],[26,59],[10,57]],
     [[1,73],[24,74],[35,88],[49,96],[78,97],[102,88],[109,75],[127,73],[127,113],[2,113]]],
  7:[[[0,34],[32,34],[34,61],[43,61],[43,70],[32,75],[18,81],[22,104],[0,104]],
     [[99,35],[128,35],[128,103],[103,103],[107,81],[87,74],[85,66],[94,61],[102,62]]],
  8:[[[1,10],[44,8],[57,34],[48,52],[4,65]],[[91,43],[127,42],[127,97],[104,90],[98,73]]],
  9:[[[0,9],[37,9],[37,44],[27,52],[6,47]],[[90,9],[127,9],[127,47],[100,52],[90,45]],
     [[0,84],[31,83],[41,96],[35,120],[0,120]],[[88,83],[127,84],[127,119],[90,119],[85,98]]]
};
const jointSheets=new Map();
function jointsFor(id){
  if(jointSheets.has(id))return jointSheets.get(id);
  if(!actors.naturalWidth)return null;
  const masks=jointMasks[id],normal=document.createElement('canvas'),flash=document.createElement('canvas');
  normal.width=flash.width=(1+masks.length)*128;normal.height=flash.height=128;
  const g=normal.getContext('2d'),cx=id%4*128,cy=Math.floor(id/4)*128;
  g.drawImage(actors,cx,cy,128,128,0,0,128,128);
  masks.forEach((points,i)=>{
    const path=new Path2D();path.moveTo(...points[0]);
    for(let j=1;j<points.length;j++)path.lineTo(...points[j]);
    path.closePath();
    // Later masks (the turret housing) contain only pixels left by earlier joints.
    g.save();g.translate((i+1)*128,0);g.clip(path);g.drawImage(normal,0,0,128,128,0,0,128,128);g.restore();
    g.save();g.clip(path);g.clearRect(0,0,128,128);g.restore();
  });
  if(id===3){
    g.fillStyle='#383448';g.fillRect(33,64,63,20);
    for(const x of [39,71])g.fillRect(3*128+x,42,19,32);
  }
  const white=flash.getContext('2d');white.drawImage(normal,0,0);
  white.globalCompositeOperation='source-in';white.fillStyle='#fff6dc';white.fillRect(0,0,flash.width,128);
  const pair={normal,flash};jointSheets.set(id,pair);return pair;
}
function joint(sheet,index,px=64,py=64,angle=0,dx=0,dy=0){
  ctx.save();ctx.translate(px+dx,py+dy);if(angle)ctx.rotate(angle);
  ctx.drawImage(sheet,index*128,0,128,128,-px,-py,128,128);ctx.restore();
}
function jet(x,y,length){
  if(length<=0)return;
  ctx.fillStyle='#f09b55';ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x-length,y+1);ctx.lineTo(x,y+6);ctx.fill();
  ctx.fillStyle='#ffe6a1';ctx.fillRect(x-length*.45,y-2,length*.45,4);
}
const firingPorts={'点射':[0],'重炮':[0],'扇射':[-.36,0,.36],'扫射':[-.6,-.3,0,.3,.6],'回声齐射':[-.6,-.3,0,.3,.6]};
function drawFiringPorts(e,pose,now){
  const ports=firingPorts[e.action];
  if(!Array.isArray(ports) || e.type===2 || e.hp<=0 || e.shieldUntil>now)return;
  // A rotation boss can fire its regular guns between two echo salvos.
  const kick=rotationActor(e)?motionPulse(now-(e.echoFiredAt??-Infinity),.28):pose.kick;
  if(!pose.load && !pose.cut && !kick)return;
  const aim=rotationActor(e) && e.charge?Math.atan2(p.y-e.y,p.x-e.x):e.angle;
  const heavy=e.action==='重炮',span=.26+(heavy?.31:.20)*pose.load-.12*kick;
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(aim);
  for(const offset of ports){
    ctx.save();ctx.rotate(offset*(.65+.35*pose.wind));
    pixelLine(.13,0,span,0,'#4b435d',heavy?6:4);
    pixelLine(span-.10,0,span+.05,0,kick?'#fff0b3':'#e9a96b',heavy?4:2);
    ctx.restore();
  }
  ctx.restore();
}
// Back-mounted parts sit under the original limb layers. Keep the sweep of
// each nozzle within the existing silhouette and the aiming ring.
function drawDrive(e,pose,size){
  const dim=quietEnemyMotion.matches || !preferences.effects;
  const power=dim?0:.035*(1+pose.idle)+.04*Math.abs(pose.step);
  const hot=e.hp<e.maxHp/2?'#ff8c62':'#ffcd8c';
  ctx.save();ctx.translate(snap(e.x),snap(e.y));
  if(e.type===3)ctx.rotate(Math.round(e.angle*16/Math.PI)*Math.PI/16);
  if([0,1,4].includes(e.type) && Math.cos(e.angle)<0)ctx.scale(-1,1);
  ctx.scale(size,size);
  if(e.type===0 || e.type===3){
    const bee=e.type===0,x=bee?-.22:-.32;
    for(const side of [-1,1]){
      const y=side*(bee?.058:.12);
      const len=.11+power+(pose.dash && !dim?.16:0);
      pixelLine(x+.09,y,x-.08,y,'#312440',5);
      pixelLine(x+.05,y-.02,x-.06,y-.02,'#b38792',2);
      pixelLine(x-.08,y,x-len,y,hot,3);
      pixelLine(x-.08,y,x-len*.8,y,'#fff4c6',1);
    }
  }else if(e.type===1 || e.type===4){
    const gait=pose.step*.028;
    pixelLine(-.1,-.07+gait,-.23,-.31+gait,'#53405c',4);
    pixelLine(-.23,-.23+gait,-.23,-.38+gait,'#ad95a0',1);
    pixelLine(-.23,-.38+gait,-.23,-.39+gait,hot,2);
  }else for(const side of [-1,1]){
    if(e.type===2){
      const y=.24+.055*pose.kick;
      pixelLine(side*.18,.05,side*.41,y,'#312442',5);
      pixelLine(side*.2,.04,side*.4,y-.02,'#ab899e',2);
      pixelLine(side*.36,y,side*.45,y,'#ebad6f',3);
    }else{
      const x=side*.26;
      pixelLine(x,.15,x,.32+power,'#7b669a',4);
      pixelLine(x,.2,x,.31+power,'#9bffe9',2);
    }
  }
  ctx.restore();
}
// Small pixel fittings follow the same socket, recoil and heading as the body.
// No aim lines, rings or other shapes used by interactive warnings.
function drawUnitFittings(e,pose,size,now){
  if(!preferences.effects || e.elite || e.hp<=0 || e.type>5 || training || e.flashUntil>now)return;
  const active=preferences.effects===2 && !quietEnemyMotion.matches && arcadeView.cssUnit>=28;
  const light=pose.cut?'#73819a':e.charge?'#fff2b9':e.hp<=e.maxHp*.5?'#ff926b':
    ['#ffe198','#ffc894','#ffd298','#ff9ab4','#7dfcdf','#a1fcf0'][e.type];
  const dark='#251930',steel='#a48ea8';
  ctx.save();ctx.translate(snap(e.x),snap(e.y));
  if(e.type===3)ctx.rotate(Math.round(e.angle*16/Math.PI)*Math.PI/16);
  if([0,1,4].includes(e.type) && Math.cos(e.angle)<0)ctx.scale(-1,1);
  ctx.scale(size/32,size/32);
  const plate=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const lit=(x,y,w,h)=>{plate(x-1,y-1,w+2,h+2,dark);plate(x,y,w,h,light);};
  const shift=active?Math.round(pose.idle):0;
  switch(e.type){
    case 0:
      ctx.translate(0,shift-1);
      plate(-7,0,2,4,dark);plate(-4,-1,1,4,dark);
      lit(2,-8,1,2);plate(3,-9,1,1,light);plate(6,1,2,1,'#fff6d9');break;
    case 1:
      ctx.translate(0,active?Math.round(pose.step):0);
      plate(-10,-5,5,3,dark);plate(-10,-6,5,1,steel);
      for(let j=0;j<3;j++)plate(-10+j*2,-5,1,2,j<=Math.round(2*e.hp/e.maxHp)?light:steel);
      lit(5,-13,2,1);break;
    case 2:
      for(const sign of [-1,1]){
        const x=sign*9-1;
        plate(x-1,-5,4,8,dark);plate(x,-5,2,7,steel);
        for(let j=0;j<3;j++)plate(x,1-j*3,2,1,j<=pose.wind*3?light:dark);
      }
      break;
    case 3:
      for(const sign of [-1,1]){
        for(let i=0;i<4;i++)plate(-9+i*2,sign*(7-i),3,1,i<2?light:steel);
        if(active && pose.dash)plate(-15,sign*3,6,1,'#ffd398');
      }
      lit(2,0,4,1);break;
    case 4:
      for(const sign of [-1,1]){
        plate(6,sign*7,5,2,dark);plate(7,sign*7,3,1,steel);
        lit(11,sign*6,1,1);
      }
      plate(-11,1,3,1,light);break;
    case 5:
      ctx.translate(0,shift-1);
      for(const sign of [-1,1]){
        const x=sign*(10+(active?Math.round(pose.wind*2):0));
        plate(x-2,-3,4,6,dark);plate(x-1,-4,2,8,steel);
        lit(x-1,-1,2,2);
      }
      break;
  }
  ctx.restore();
}
const plateLights={蜂拥:'#61ffce',分裂:'#ff9172',修复:'#75f4a2',供能:'#71c7ff',相位:'#cf9aff',回声:'#ff90ea',加固:'#ffcf89',迅捷:'#fc8d73',召集:'#ffe9a4',共鸣:'#91eaff',静默:'#d7bcff'};
const mountSockets=[[.17,-.055],[.23,-.15],[.22,-.04],[.13,-.14],[.22,-.14],[.22,-.01]];
const mountSheets=new Map();
function elitePlate(affix){
  if(mountSheets.has(affix))return mountSheets.get(affix);
  const plate=document.createElement('canvas');plate.width=14;plate.height=12;
  const g=plate.getContext('2d'),colors=['','#1c142e','#4d3655','#84617c','#cb9072','#ffdc96',plateLights[affix]];
  const rows=['...1111111','..155444431','..1444333341','.132221122341','1334642345241',
    '12234323222341','12222221266341','11211121266341','..121.13222341','..111..154441','........13221','.........111'];
  rows.forEach((row,y)=>[...row].forEach((id,x)=>{
    if(id!=='.'){g.fillStyle=colors[id];g.fillRect(x,y,1,1);}
  }));
  mountSheets.set(affix,plate);return plate;
}
function drawEliteMount(e,pose,size){
  const [x,y]=mountSockets[e.type]??[.22,-.16],plate=elitePlate(e.elite);
  ctx.save();ctx.translate(snap(e.x),snap(e.y));
  if(e.type===3)ctx.rotate(Math.round(e.angle*16/Math.PI)*Math.PI/16);
  ctx.imageSmoothingEnabled=false;
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    const jointX=snap(size*x),jointY=snap(size*(y-pose.load*.035+side*.02*pose.step));
    pixelLine(size*.09,0,jointX+.08,jointY,'#291d39',5);
    pixelLine(size*.09,0,jointX+.08,jointY,'#977490',2);
    ctx.translate(jointX,jointY);
    if(e.elite==='迅捷')ctx.rotate(-.32);
    ctx.drawImage(plate,0,-6/pixelsPerUnit,14/pixelsPerUnit,12/pixelsPerUnit);
    ctx.restore();
  }
  ctx.restore();
}
const scarSites=[[-.08,.04],[-.19,-.10],[.24,.27],[.11,0],[-.15,-.12],[.17,.05]];
function drawHullWear(e,pose,size,now){
  if(e.hp<=0 || e.hp>e.maxHp*.5 || pose.death)return;
  ctx.save();ctx.translate(snap(e.x),snap(e.y));
  if(e.type===3)ctx.rotate(Math.round(e.angle*16/Math.PI)*Math.PI/16);
  if([0,1,4].includes(e.type) && Math.cos(e.angle)<0)ctx.scale(-1,1);
  const [x,y]=scarSites[e.type]??[0,0],light=e.flashUntil>now?'#fff8c4':'#ff9264';
  ctx.translate(snap(size*x),snap(size*y));
  pixelLine(-.08,-.12,.025,-.015,'#25162e',2);
  pixelLine(.025,-.015,-.04,.03,'#25162e',2);
  pixelLine(-.04,.03,.03,.09,light,1);
  if(preferences.effects===2 && !quietEnemyMotion.matches){
    const u=((now-e.spawn+e.x*.3)%1+1)%1;
    if(u<.32)pixelLine(-.08-u*.3,-.11-u*.45,-.10-u*.3,-.13-u*.45,light,2);
  }
  ctx.restore();
}
function drawEliteMotion(e,pose,now){
  const {x,y}=e,r=Math.min(.80,enemySize(e)*.30);
  if(e.elite==='加固' || e.extraAffix==='加固'){
    const breakAge=now-(e.shieldFlash-.23);
    if(!e.ward && !(breakAge>=0 && breakAge<.23))return;
    const fall=e.ward || quietEnemyMotion.matches?0:breakAge/.23;
    for(const side of [-1,1]){
      const edge=x+side*(r+.29*fall),cy=y+.38*fall;
      pixelLine(edge-side*.14,cy-.26,edge,cy-.13,'#fff1bd',3);
      pixelLine(edge,cy-.13,edge,cy+.14,'#ffc468',4);
      pixelLine(edge,cy+.14,edge-side*.14,cy+.26,'#dd904a',3);
      if(fall && preferences.effects===2)mirrorGem(edge+side*fall*.2,cy-.38,.105*(1-fall),'#ffe99e');
    }
  }else if((e.elite==='召集' || e.extraAffix==='召集') && (roomVersion || e.adds<6 || e.summonAt-now>7.6)){
    const left=e.summonAt-now,last=e.summonAt-8;
    const call=(left>=0?clampUnit(1-left/.8):0)+(last>e.spawn?motionPulse(now-last,.32):0);
    for(const side of [-1,1])pixelLine(x+side*r*.42,y-r*.6,x+side*(r*.6+.18*call),y-r-.21*call,'#ffaad8',3);
  }else if(e.elite==='共鸣' && pose.death){
    for(const side of [-1,1])mirrorGem(x+side*(r+.30*pose.death),y-r*.65,.12,'#8ee7ff');
  }else if(e.elite==='静默'){
    const sweep=pose.idle*.32;
    pixelLine(x-r*.45+sweep,y-r,x+r*.45+sweep,y-r-.06,'#c2a6ef',2);
  }
}
function guardianBladeAngles(action,{load,kick,cut,dash},idle){
  let left=.05*idle,right=-left;
  switch(action){
    case '横扫':left+=1.04*load-1.03*kick;right-=.48*load-.70*kick;break;
    case '冲刺':left-=.64*load;right+=.64*load;if(dash){left+=.8;right-=.8;}break;
    case '呼援':left+=.95*load-.35*kick;right-=.95*load-.35*kick;break;
    case '回声齐射':left-=.48*load-.70*kick;right+=.48*load-.70*kick;break;
  }
  return [left-.3*cut,right+.25*cut];
}
function drawJointedEnemy(e,pose,x,y,size,angle,facing,now){
  const id=e.type+1,pair=jointsFor(id);
  if(!pair){sprite(id,x,y,size,angle,facing);return;}
  const sheet=e.flashUntil>now?pair.flash:pair.normal;
  const {step,load,wind,kick,cut,idle}=pose;
  ctx.save();ctx.translate(snap(x),snap(y));ctx.rotate(angle);
  if(facing)ctx.scale(-1,1);
  ctx.scale(size/128,size/128);ctx.translate(-64,-64);
  switch(id){
    case 2:case 5:{
      const heavy=id===5,reach=heavy?6:11;
      joint(sheet,1,49,91,-.24*step,-reach*step,-7*Math.max(0,step));
      joint(sheet,2,85,92,.24*step,reach*step,-7*Math.max(0,-step));
      const lean=heavy?2:4;
      joint(sheet,0,64,88,.045*step,lean*step,-3*Math.abs(step));
      if(heavy){
        const block=motionPulse(now-(e.flashUntil-2/60),.15);
        joint(sheet,3,83,69,.06*step-.13*pose.brace,2*step+6*pose.brace+12*pose.contact+7*block,-2*Math.abs(step)-5*pose.brace);
      }else{
        joint(sheet,3,38,67,-.19*step+.22*pose.contact,3*step,0);
        joint(sheet,4,98,67,.22*step-.54*pose.brace-.58*pose.contact,-3*step+11*pose.contact,-4*pose.brace);
      }
      break;}
    case 3:{
      joint(sheet,0);
      const aim=e.action?e.angle:Math.PI/2;
      ctx.translate(64,66);ctx.rotate(Math.round((aim-Math.PI/2)*32/Math.PI)*Math.PI/32);ctx.translate(-64,-66);
      joint(sheet,3);
      const side=(e.turn??1)%2?2:1;
      for(const i of [1,2]){
        const slide=Math.round(12*load-(i===side?23:5)*kick-8*cut);
        joint(sheet,i,64,64,0,0,slide);
        if(i===side && kick && pose.age<.09){
          ctx.save();ctx.translate(i===1?49:81,79+slide);ctx.rotate(-Math.PI/2);jet(0,0,13*kick);ctx.restore();
        }
      }
      break;}
    case 4:{
      const fold=pose.dash?.18:load;
      ctx.translate(-7*load,2*load);
      jet(27,62,pose.dash?18+6*idle:4*wind);
      joint(sheet,1,70,48,-.68*fold+.20*cut);
      joint(sheet,2,68,76,.62*fold-.20*cut);joint(sheet,0);
      break;}
    case 6:{
      const spread=3*idle+14*load-13*kick-8*cut;
      joint(sheet,2,64,78,0,0,spread);joint(sheet,0,64,64,0,0,-3*load);
      joint(sheet,1,64,48,0,0,-spread);break;}
    case 7:{
      const [left,right]=guardianBladeAngles(e.action,pose,idle);
      joint(sheet,2,89,66,right);
      joint(sheet,0,64,70,0,0,-3*load+3*kick);
      joint(sheet,1,40,65,left);break;}
    case 8:{
      const hatch=e.action==='装配',open=hatch?load+.5*kick:0;
      joint(sheet,0);joint(sheet,1,48,43,.55*open-.16*kick,0,-7*load+4*cut);
      joint(sheet,2,101,75,-.40*open,9*load-14*kick,3*cut);break;}
    case 9:{
      joint(sheet,0);
      const sweep=e.action==='扫射'?1:0,travel=4+15*load-12*kick;
      for(let i=1;i<=4;i++){
        const side=i%2?-1:1,upper=i<=2?-1:1;
        joint(sheet,i,64+side*34,64+upper*24,side*(sweep*.46*load-.24*kick),side*(travel+2*idle),upper*(8*load-5*cut));
      }
      break;}
  }
  ctx.restore();
}

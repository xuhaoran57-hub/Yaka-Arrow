function beforeRigBeat(u,beat){
  return u>=0 && u<beat?ramp(u,beat-.68,beat):0;
}
// Local coordinates here are battle pixels. Keep the centre, sockets and hit responses
// on the same pixel grid as the ordinary actors, even when the entire rig turns.
function rigGlint(x,y,color,power,radius=3){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.globalAlpha*=clampUnit(power);
  ctx.fillStyle=color;ctx.fillRect(-radius,-1,2*radius+1,3);ctx.fillRect(-1,-radius,3,2*radius+1);
  ctx.fillStyle='#fffde2';ctx.fillRect(-1,-1,3,3);
  if(power>.7){ctx.fillRect(-5,0,11,1);ctx.fillRect(0,-5,1,11);}
  ctx.restore();
}
function drawRigHull(e,pose,u,now){
  const s=e.rig,index=e.type-firstRotationType,flash=e.flashUntil>now;
  const sheet=bossHullSheet(index,flash);
  if(!sheet){sprite(index<2?7:index<4?8:9,e.x,e.y,enemySize(e));return;}
  const w=sheet.width/3,h=sheet.height,rig=hullRigs[index];
  const ox=index%2*512+256,oy=hullRowTop[Math.floor(index/2)]+204;
  const load=pose.load,kick=pose.kick,cut=pose.cut,idle=pose.idle;
  const breach=e.breach>now && !(e.shieldUntil>now);
  ctx.save();ctx.translate(snap(e.x),snap(e.y));ctx.scale(1/pixelsPerUnit,1/pixelsPerUnit);
  ctx.imageSmoothingEnabled=false;
  function panel(i,turn=0,dx=0,dy=0){
    const [px,py]=i?rig.pieces[i-1]:[ox,oy],cx=(px-ox)*w/512,cy=(py-oy)*h/408;
    ctx.save();ctx.translate(cx+Math.round(dx),cy+Math.round(dy));ctx.rotate(turn);
    ctx.drawImage(sheet,i*w,0,w,h,-w/2-cx,-h/2-cy,w,h);
    if(i===(e.type===scribeBoss?1:0) && !flash && e.hp>0){
      const [x,y,r,color]=rig.light;
      rigGlint((x-ox)*w/512,(y-oy)*h/408,breach?'#ff7768':color,breach?.95:.27+.16*idle+.6*load+.55*kick,Math.round(r*w/512));
    }
    ctx.restore();
  }
  switch(e.type){
    case crabBoss:{
      if(bossRulesVersion>=16){
        panel(0,0,0,2*kick);
        for(const {bit,start,land} of clawDrops){
          const side=bit===1?-1:1;
          const raise=ramp(u,start,start+.35)*(1-ramp(u,land-.25,land));
          const press=ramp(u,land-.2,land)*(1-ramp(u,land+.08,land+.46));
          const open=s.unlatched || s.stopped&bit?-.25:.36*raise-.42*press+.035*idle;
          panel(bit,side*open,side*(load-kick),2*cut+3*press);
        }
        break;
      }
      const at=bossRulesVersion>=14?clawClose:3.8,end=bossRulesVersion>=14?clawEnd:4.45;
      const clamp=s.unlatched?0:ramp(u,.15,.95)*(1-ramp(u,at,at+.3));
      const press=s.unlatched?0:ramp(u,at,at+.12)*(1-ramp(u,end,end+.65));
      const aim=s.round?beforeRigBeat(u,bossRulesVersion>=14?4.15:5.55):0;
      panel(0,0,0,2*kick);
      const open=.36*clamp-.42*press+.18*aim+.035*idle-(s.unlatched?.25:0);
      panel(1,-open,-load+kick,2*cut);panel(2,open,load-kick,2*cut);break;}
    case ramBoss:{
      // The nose of this sprite points down at rest.
      if(s.aim)ctx.rotate(Math.atan2(s.aim.y-s.origin.y,s.aim.x-s.origin.x)-Math.PI/2);
      const prep=s.stall?0:beforeRigBeat(u,ramLaunchTime()),drive=u>=ramLaunchTime() && !s.stall;
      const tread=drive?Math.sin(u*30)*2:0;
      panel(0,0,0,-4*prep+(drive?2:0)+(s.stall?3:0)+cut);
      panel(1,.07*prep,-2*prep,tread+2*kick);panel(2,-.07*prep,2*prep,-tread+2*kick);break;}
    case craneBoss:{
      const head=rigPart('hoist'),reach=(head.x-e.x)*(mirror?-1:1);
      const drop=s.drop?motionPulse(now-s.drop.at-.65,.42):0,aim=s.suppressed?0:beforeRigBeat(u,bossRulesVersion>=14?4.85:7.5);
      const turn=.018*reach-.055*load+.07*drop-.05*aim;
      const hit=2*drop+kick;
      ctx.scale(mirror?-1:1,1);
      panel(0);panel(1,turn,0,hit);
      // The jib turns, but gravity keeps the hanging cable nearly vertical.
      const [jib,hook]=rig.pieces,dx=(hook[0]-jib[0])*w/512,dy=(hook[1]-jib[1])*h/408;
      panel(2,-.4*turn+.036*idle,dx*(Math.cos(turn)-1)-dy*Math.sin(turn),dx*Math.sin(turn)+dy*(Math.cos(turn)-1)+hit);
      break;}
    case tugBoss:{
      const gun=rigPart('gun'),hive=rigPart('hive'),gap=Math.abs(gun.x-hive.x),aim=beforeRigBeat(u,5.75);
      const gunKick=motionPulse(now-(gun.firedAt??-Infinity),.38),hatch=motionPulse(now-(hive.firedAt??-Infinity),.55);
      const spread=.45*(gap-4)+.4*idle;
      ctx.scale(mirror?-1:1,1);panel(0);
      panel(1,-.11*(load+aim)+.17*gunKick,-spread,kick+4*gunKick);
      panel(2,.11*(load+aim)+.18*hatch,spread+hatch,kick);break;}
    case scribeBoss:{
      const record=e.replay || e.nextPath,reel=record?u*(e.replay?4:1.5):idle*.18;
      const aim=s.suppressed?0:beforeRigBeat(u,5);
      panel(0);panel(1,reel);panel(2,0,0,-4*aim-2*load+3*kick+2*cut);break;}
    case tideBoss:{
      const flow=u<0?0:tideFlow(e),aim=Math.max(beforeRigBeat(u,1.55),beforeRigBeat(u,3.5));
      const gap=2*load+Math.abs(flow)*1.6+idle,turn=aim*.17-kick*.21;
      panel(0);panel(1,flow*.11-turn,-gap);panel(2,flow*.11+turn,gap);break;}
    case trainBoss:{
      const coasting=Math.sin(e.x*5.8),aim=s.powerCut===undefined?beforeRigBeat(u,trainVolleyAt(s)):0;
      ctx.scale(mirror?-1:1,1);panel(0);panel(1,0,coasting*1.6,Math.abs(coasting));
      panel(2,-.26*aim-.03*idle,0,-load-aim+2*kick+cut);break;}
    case conductorBoss:{
      const beat=musicBeat(e),side=rigPart(singingHorn(e,u)).x>=e.x?1:-1;
      const score=bossRulesVersion>=14?conductorScore(e,u):null,open=score?.open??2.15;
      const answered=score?conductorAnswered(s,score):s.answered;
      const up=answered?0:ramp(beat,0,open)*(1-ramp(beat,open+1,open+1.14));
      const stroke=answered?0:motionPulse(beat-open-1,.43);
      ctx.scale(side,1);panel(0);
      panel(1,-.26*up+.34*stroke+.07*idle,0,cut);
      panel(2,-.52*up+.82*stroke+.22*kick+.04*idle,0,-load);break;}
  }
  ctx.restore();
}
function drawRigPart(e,pose,u,now){
  const b=boss,s=b.rig,x=e.x,y=e.y,tile=partTiles[e.part],sheet=bossPartSheet(e.flashUntil>now);
  if(bossRulesVersion>=16 && (e.part==='nearClaw' || e.part==='farClaw')){
    const drop=clawDrops[e.part==='farClaw'?0:1];
    const lit=u>=drop.lock && u<clawEnd,ink=lit?'#ffea93':'#92c7ca';
    if(s[drop.key] && !(s.stopped&drop.bit) && !s.unlatched)drawFallingClaw(e,s[drop.key],drop,u,sheet);
    // Only the axle can be hit by a returning arrow.
    dial(x,y,.42,ink);mirrorGem(x,y,.33,e.flashUntil>now?'#fff':ink);
    return;
  }
  if(!sheet){mirrorGem(x,y,.35,'#9ae8d7');return;}
  const sx=tile%4*40,sy=Math.floor(tile/4)*40;
  ctx.save();ctx.translate(snap(x),snap(y));ctx.scale(1/pixelsPerUnit,1/pixelsPerUnit);
  ctx.imageSmoothingEnabled=false;
  function piece(dx=0,dy=0,w=40,h=40){
    ctx.drawImage(sheet,sx+dx,sy+dy,w,h,dx-20,dy-20,w,h);
  }
  function axle(cx,cy,angle){
    ctx.fillStyle='#fff3a6';
    ctx.fillRect(cx+Math.round(3*Math.cos(angle))-1,cy+Math.round(3*Math.sin(angle))-1,2,2);
  }
  switch(e.part){
    case 'nearClaw':case 'farClaw':{
      const at=bossRulesVersion>=14?clawClose:3.8;
      const clamp=ramp(u,.2,.9)*(1-ramp(u,at,at+.14));
      paintPincer(sheet,clamp,.2+beforeRigBeat(u,at));break;}
    case 'lamp':case 'lens':case 'reel':case 'probe':{
      const turn=e.part==='lens'?tideDirection(b)*(s.reversed?-1:1)*Math.PI/4:0;
      ctx.rotate(turn+(e.part==='reel' && b.replay?u*5:pose.idle*.22));
      piece();
      if(e.part!=='reel')rigGlint(0,0,e.part==='lamp'?'#fff596':'#76fff1',.42+.22*pose.idle);break;}
    case 'hoist':
      piece();axle(-9,8,x*3);axle(9,8,x*3);break;
    case 'hook':
      ctx.translate(0,-14);ctx.rotate(.10*pose.idle);ctx.translate(0,14);piece();break;
    case 'hive':{
      const roomForBees=es.filter(f=>f.tugBee && f.hp>0).length<2;
      const open=(roomForBees?beforeRigBeat(u,bossRulesVersion>=14?.35:2.3):0)+pose.kick,gap=Math.round(4*open);
      ctx.fillStyle='#211832';ctx.fillRect(-7,-12,14,24);
      ctx.translate(-gap,0);piece(0,0,20,40);
      ctx.translate(2*gap,0);piece(20,0,20,40);ctx.translate(-gap,0);
      if(open)rigGlint(0,0,'#ffbe60',open);break;}
    case 'gun':case 'leftHorn':case 'rightHorn':{
      const horn=e.part!=='gun',lead=horn && e.part===singingHorn(b,u);
      const score=horn && bossRulesVersion>=14?conductorScore(b,u):null,open=score?.open??2.15;
      const aim=horn?(lead && !(score?conductorAnswered(s,score):s.answered)?
        ramp(musicBeat(b),0,open)*(1-ramp(musicBeat(b),open+1,open+1.15)):0):
        bossRulesVersion>=14?beforeRigBeat(u,tugFire):Math.max(beforeRigBeat(u,1.3),beforeRigBeat(u,4.6));
      const target=bossRulesVersion>=14?s.aim??p:horn?p:{x:rigX(u<3?4:11),y:8};
      ctx.rotate(pose.kick?e.angle:Math.atan2(target.y-y,target.x-x));
      ctx.translate(Math.round(3*aim-4*pose.kick),0);
      if(horn)ctx.scale(.83+.17*aim,.74+.26*aim);
      piece();
      if(aim || pose.kick)rigGlint(12,0,'#fff59b',aim+pose.kick);break;}
    case 'wagon':
      piece();axle(-8,8,x*4);axle(8,8,x*4);break;
    case 'coupler':
      piece();rigGlint(0,0,'#acffec',.48+.25*pose.idle);break;
  }
  if(e.maxHp>1){
    ctx.fillStyle='#23132d';ctx.fillRect(-14,-23,28,5);
    ctx.fillStyle='#92ffe3';ctx.fillRect(-13,-22,Math.round(26*e.hp/e.maxHp),3);
  }
  ctx.restore();
}
function drawRigActor(e,pose,now,piece=null){
  const hull=rotationActor(e),leader=hull?e:boss;
  const u=leader.shieldUntil>now || leader.spawn>now?-1:now-leader.rig.start;
  ctx.save();screenAxes();
  if(piece)positionHullPiece(e,piece);
  if(e.type===craneBoss)groundShadow(e.x+(mirror?.39:-.39),e.y+.86,.83,.09);
  else if(hull)groundShadow(e.x,e.y+.91,1.02,.09);
  paintBodyResponse(e,pose,now);
  if(hull){
    drawRigHull(e,pose,u,now);
    drawFiringPorts(e,pose,now);
    if(e.breach>now && !(e.shieldUntil>now)){
      // Leave the face visible between the two glowing fracture marks.
      for(const side of [-1,1]){
        const x=e.x+side*(.26+.035*pose.idle);
        for(const dy of [-.15,.15]){
          pixelLine(x,e.y+.30,x+side*.14,e.y+.30+dy,'#8c2944',5);
          pixelLine(x,e.y+.30,x+side*.14,e.y+.30+dy,'#ffeb95',2);
        }
      }
      if(bossRulesVersion && e.type===ramBoss)dial(e.x,e.y+.30,.43,'#fff0af');
    }
  }else drawRigPart(e,pose,u,now);
  ctx.restore();
}
function arenaBox(x,y,w,h,color,fill){
  if(fill){ctx.fillStyle=fill;ctx.fillRect(x-w/2,y-h/2,w,h);}
  ctx.strokeStyle=color;ctx.lineWidth=.05;ctx.strokeRect(x-w/2,y-h/2,w,h);
}
// Keep the landing corners and the falling counterweight readable above the crane.
function drawCraneDrop(e){
  const {drop,landed}=e.rig;
  if(landed || e.hp<=0 || e.shieldUntil>t)return;
  const head=rigPart('hoist'),x=drop?.x??head.x;
  const seat=bossRulesVersion>=14?craneSeat(e,e.rig):e.x;
  const color=drop?'#ff9385':Math.abs(x-seat)<.95?'#abffbe':'#ffd082';
  ctx.save();screenAxes();
  if(bossRulesVersion>=14){
    // The active support sits under the body. Keep its feet visible on top of the hull.
    for(const side of [-1,1]){
      const dx=seat+side*.95;
      const ink=Math.abs(x-seat)<.95?'#a2ffcd':'#ffc369';
      pixelLine(dx,4.24,dx,4.66,ink,3);
      pixelLine(dx,4.66,dx-side*.4,4.66,ink,3);
    }
  }
  if(drop){
    const fall=ramp(t,drop.at,drop.at+.65),start=head.y+1.04;
    const y=start+(drop.y-start)*fall*fall,sheet=bossPartSheet();
    const fallingX=head.x+(x-head.x)*fall;
    if(motionLevel())for(const s of [-1,1]){
      pixelLine(fallingX+s*.27,y-.19,fallingX+s*.27,y-.24-.75*fall,'#ffce7a',2);
      pixelLine(fallingX+s*.39,y-.11,fallingX+s*.39,y-.16-.45*fall,'#fff0bf',1);
    }
    if(sheet){
      // The upper, striped block detaches from the travelling hook.
      ctx.drawImage(sheet,partTiles.hook*40+7,2,26,18,snap(fallingX-.36),snap(y-.25),26/pixelsPerUnit,18/pixelsPerUnit);
    }else arenaBox(fallingX,y,.66,.44,color,'#59475a');
  }
  for(const side of [-1,1])for(const sign of [-1,1]){
    const cx=x+side*.825,cy=(drop?.y??4)+sign*.56;
    for(const [ink,width] of [['#231933',4],[color,2]]){
      pixelLine(cx,cy,cx-side*.26,cy,ink,width);
      pixelLine(cx,cy,cx,cy-sign*.21,ink,width);
    }
  }
  ctx.restore();
}
function drawHullWarning(e){
  const r=rotationHullRadius;
  ctx.save();
  ctx.beginPath();ctx.arc(e.x,e.y,r,0,Math.PI*2);
  ctx.lineWidth=4/pixelsPerUnit;ctx.strokeStyle='#2a1428';ctx.stroke();
  ctx.lineWidth=2/pixelsPerUnit;ctx.strokeStyle='#ff726b';ctx.stroke();
  // Inward ticks distinguish contact from the larger, open weak-point ring.
  for(let i=0;i<8;i++){
    const dx=Math.cos(i*Math.PI/4),dy=Math.sin(i*Math.PI/4);
    pixelLine(e.x+dx*(r-.13),e.y+dy*(r-.13),e.x+dx*r,e.y+dy*r,'#ffd6ab',2);
  }
  ctx.restore();
}
function drawFireLock(mark){
  const {x,y,at}=mark,r=fireLockRadius,remaining=clampUnit((at-t)/fireLockDelay);
  ctx.save();screenAxes();
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle='#ff572224';ctx.fill();
  ctx.lineWidth=5/pixelsPerUnit;ctx.strokeStyle='#36182e';ctx.stroke();
  ctx.lineWidth=2/pixelsPerUnit;ctx.strokeStyle='#ff7559';ctx.stroke();
  // Keep the escape boundary fixed as the bright countdown runs out.
  ctx.beginPath();ctx.arc(x,y,r-.12,-Math.PI/2,Math.PI*(2*remaining-.5));
  ctx.lineWidth=3/pixelsPerUnit;ctx.strokeStyle='#ffdf88';ctx.stroke();
  for(const side of [-1,1]){
    pixelLine(x+side*(r-.24),y,x+side*(r+.12),y,'#fff0bc',2);
    pixelLine(x,y+side*(r-.24),x,y+side*(r+.12),'#fff0bc',2);
  }
  if(preferences.hints)caption('连发锁定 · 移出圈',x,y+(y<8.2?1.48:-1.48),.26,'#ffce99',12);
  ctx.restore();
}
function drawBossArena(e){
  if(!e.rig || e.hp<=0)return;
  const s=e.rig,u=t-s.start,ink='#8aadc099',warm='#ffd082',hazard='#ff9385';
  ctx.save();screenAxes();
  if(e.shieldUntil>t){ctx.restore();return;}
  if(bossRulesVersion>=14 && interactionDrawers[e.type]){
    if(u>=0)interactionDrawers[e.type](e,s,u);
    ctx.restore();return;
  }
  switch(e.type){
    case crabBoss:
      for(const key of ['nearClaw','farClaw']){
        const arm=rigPart(key);
        if(!arm.hp){
          if(s.unlatched && u<5.4)arenaBox(arm.x,arm.y+.2,.44,.20,ink,'#434057');
          continue;
        }
        line(e.x,e.y,arm.x,arm.y,'#abd1cc',.10);line(e.x,e.y,arm.x,arm.y,'#4f476b',.045);
        if(u>=.6 && u<4.45){
          arenaBox(arm.x,(arm.y+9.5)/2,1.26,9.5-arm.y,u>=3.8?hazard:ink,u>=3.8?'#ff806034':null);
          for(let y=arm.y+.7;y<9.4;y+=.65)line(arm.x-.56,y,arm.x-.35,y+.13,warm,.04);
        }
      }break;
    case ramBoss:{
      for(const [x,y] of trackBuffers){
        const bx=rigX(x);arenaBox(bx,y,1.15,.8,warm,'#51404c');
        for(let i=-.4;i<=.3;i+=.3)line(bx+i,y+.28,bx+i+.23,y-.28,warm,.09);
      }
      if(s.aim && !s.stall){
        const dx=s.aim.x-s.origin.x,dy=s.aim.y-s.origin.y,len=Math.hypot(dx,dy)||1;
        const probe=e.phase===2 && s.round%2===0,range=probe?4:9*ramDashDuration;
        const end={x:s.origin.x+dx/len*range,y:s.origin.y+dy/len*range};
        ctx.setLineDash(u<ramLockTime?[.23,.15]:[]);
        line(s.origin.x,s.origin.y,end.x,end.y,u<ramLockTime?warm:hazard,.07);
        if(bossRulesVersion && !probe && u>=ramLockTime){
          for(const [x,y] of trackBuffers){
            const buffer=fixedPoint(x,y);
            if(segmentDistance(buffer,s.origin,end)<.67)dial(buffer.x,buffer.y,.76,'#aeffd1');
          }
        }
      }break;}
    case craneBoss:{
      const head=rigPart('hoist'),hook=rigPart('hook'),x=s.drop?.x??head.x;
      const y=head.y,reverse=e.phase===2 && s.round%2,dir=(reverse && u>=1?-1:1)*(mirror?-1:1);
      line(rigX(3),y,rigX(13),y,ink,.1);
      for(const at of [5,8,11]){const bx=rigX(at);line(bx-dir*.28,y-.2,bx,y,warm,.055);line(bx,y,bx-dir*.28,y+.2,warm,.055);}
      arenaBox(e.x,4,1.9,1.2,ink);
      if(!s.landed){
        const aligned=Math.abs(x-e.x)<.95;
        if(!s.drop)line(head.x,head.y,hook.x,hook.y,warm,.06);
        arenaBox(x,4,1.65,1.12,s.drop?hazard:aligned?'#abffbe':warm,s.drop?'#f6936734':null);
      }break;}
    case tugBoss:{
      const gun=rigPart('gun'),hive=rigPart('hive');
      for(const part of [gun,hive]){
        arenaBox(part.x,4.25,1.5,2.5,ink,'#35335179');
        if(e.phase===1)line(part.x,4.25,e.x,e.y,ink,.11);
      }
      line(gun.x-.38,4.2,gun.x-.38,2.95,warm,.055);
      line(gun.x-.38,2.95,gun.x+.01,3.13,warm,.10);
      if(gun.hp>0 && ((u>.45&&u<1.3)||(u>3.75&&u<4.6)))line(gun.x,gun.y,rigX(u<3?4:11),8,hazard,.1);
      break;}
    case scribeBoss:{
      const head=readerStand(e);arenaBox(16-head.x,head.y+.2,.67,.19,ink);
      dial(head.x,head.y,.65,'#dda8ff');
      line(head.x,head.y+.4,head.x,head.y-.63,'#f0c4ff',.12);
      if(e.replay)drawMirrorReplay(e.replay);
      else if(e.nextPath){
        ctx.setLineDash([.12,.14]);for(let i=1;i<e.nextPath.length;i++){const v=e.nextPath[i-1],w=e.nextPath[i];line(v.x,v.y,w.x,w.y,'#cda5fc70',.035);}
      }break;}
    case tideBoss:{
      const dir=tideDirection(e)*(s.reversed?-1:1);
      for(const x of [2.1,13.9])arenaBox(x,7.5,2.3,2.6,ink,'#75c7de18');
      line(rigX(6.9),3.65,rigX(9.1),3.65,ink,.10);
      if(e.phase===2)for(const x of [7,9])dial(rigX(x),3.65,.30,ink);
      for(const x of [3,6,10,13])for(const y of [2.6,6.6]){
        const bx=x+(tideFlow(e)?dir*((u*1.5)%1):0);
        line(bx-dir*.36,y-.14,bx,y,'#9de5edcc',.05);line(bx,y,bx-dir*.36,y+.14,'#9de5edcc',.05);
      }break;}
    case trainBoss:{
      for(const y of [3.7,4.3])line(1.2,y,14.8,y,ink,.07);
      for(const y of [5.4,5.95]){line(rigX(5),4,rigX(6.2),y,ink,.06);line(rigX(6.2),y,rigX(10),y,ink,.06);line(rigX(10),y,rigX(12),4,ink,.06);}
      arenaBox(railPlate.x,railPlate.y,1.18,.9,s.divert?'#99edb7':warm,'#474153');
      const px=railPlate.x,py=railPlate.y;line(px-.35,py+.18,px+.35,py+(s.divert?-.22:.18),warm,.11);
      const wagon=rigPart('wagon'),next=u<=2.05?e:e.phase>=2 && u<4.25?wagon:null;
      if(next && !s.divert){dial(next.x,next.y,.72,warm);line(px,py-.63,rigX(6.4),5.7,'#ffd08269',.055);}
      if(e.phase===3 && rigPart('coupler').hp>0)line(wagon.x,wagon.y,e.x,e.y,warm,.12);
      break;}
    case conductorBoss:{
      const horn=rigPart(singingHorn(e,u)),beat=musicBeat(e);
      if(!s.answered && beat>=0 && beat<3.15){
        const ready=beat>=2.15;
        dial(horn.x,horn.y,.52,ready?'#f7ffb3':ink);
        dial(horn.x,horn.y,.52+Math.max(0,2.15-beat)*.38,ready?warm:'#d4aafd');
        line(e.x,e.y,horn.x,horn.y,ready?warm:ink,.055);
        if(beat>1.7){
          const dx=p.x-horn.x,dy=p.y-horn.y,l=Math.hypot(dx,dy)||1;
          ctx.setLineDash([.18,.2]);line(horn.x,horn.y,horn.x+dx*8/l,horn.y+dy*8/l,'#a6eeb88c',.08);
        }
      }break;}
  }
  ctx.restore();
}

// Telegraph geometry comes from the live rig; drawing never advances a lock.
function warningPath(from,to,width,locked){
  ctx.save();ctx.lineCap='round';
  line(from.x,from.y,to.x,to.y,locked?'#ff65583d':'#ffca6320',width);
  if(!locked)ctx.setLineDash([.17,.14]);
  line(from.x,from.y,to.x,to.y,locked?'#ff9482':'#ffd082',.05);
  ctx.restore();
}
function paintPincer(sheet,open,glint){
  const sx=partTiles.farClaw*40;
  ctx.drawImage(sheet,sx,0,40,17,-20,-20,40,17);
  for(const side of [-1,1]){
    const pivot=side*11,dx=side<0?0:20;
    ctx.save();ctx.translate(pivot,-3);ctx.rotate(-side*(.26*open-.33*(1-open)));
    ctx.translate(-pivot,3);ctx.drawImage(sheet,sx+dx,16,20,24,dx-20,-4,20,24);ctx.restore();
  }
  rigGlint(0,-5,'#ffb54a',glint);
}
function drawFallingClaw(arm,mark,{start,land,bit},u,sheet){
  const reach=ramp(u,start,start+.22)*(1-ramp(u,land+.16,land+.62));
  if(!reach)return;
  const fall=ramp(u,land-.36,land)**2,lift=1-fall+ramp(u,land+.1,land+.35);
  const x=arm.x+(mark.x-arm.x)*reach;
  const y=arm.y+(mark.y-arm.y-Math.min(mark.y-.35,bit===1?1.38:1.94)*lift)*reach;
  line(arm.x,arm.y,x,y,'#241930',.12);line(arm.x,arm.y,x,y,'#dac298',.05);
  const size=1.72*reach;
  if(!sheet){arenaBox(x,y,size,size*.7,'#ffe0a1','#824031');return;}
  ctx.save();ctx.translate(snap(x),snap(y));ctx.scale(size/40,size/40);ctx.imageSmoothingEnabled=false;
  paintPincer(sheet,1-ramp(u,land-.12,land+.03),.25+.75*beforeRigBeat(u,land));
  ctx.restore();
}
function drawClawTargets(e,s,u){
  // Draw the first, locked impact above the second tracking circle if they overlap.
  for(let i=clawDrops.length-1;i>=0;i--){
    const {slot,key,bit,lock,land}=clawDrops[i],arm=rigPart(slot),mark=s[key];
    if(!mark || !arm.hp || s.stopped&bit)continue;
    line(e.x,e.y,arm.x,arm.y,'#163443',.18);line(e.x,e.y,arm.x,arm.y,'#9ad2c9',.085);
    const {x,y}=mark,r=clawDropRadius;
    if(u>=land){
      const flash=ramp(u,land,land+.22);
      if(flash<1){
        ctx.save();ctx.globalAlpha*=1-flash;dial(x,y,r+.28*flash,'#fff4b1');ctx.restore();
      }
      continue;
    }
    const locked=u>=lock,ink=locked?'#ff806e':'#ffdc85';
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle=locked?'#ff553c48':'#ffbf4526';ctx.fill();
    if(!locked)ctx.setLineDash([.19,.12]);
    ctx.lineWidth=.06;ctx.strokeStyle=ink;ctx.stroke();
    if(locked){
      ctx.beginPath();ctx.arc(x,y,r-.13,-Math.PI/2,Math.PI*(1.5-2*ramp(u,lock,land)));
      ctx.lineWidth=.075;ctx.strokeStyle='#fff1bc';ctx.stroke();
    }
    ctx.restore();
  }
}
function drawClawLocks(e,s,u){
  if(s.unlatched){
    if(e.breach>t)dial(e.x,e.y,.55,'#fff192');
    return;
  }
  if(bossRulesVersion>=16)return drawClawTargets(e,s,u);
  for(const [part,bit,at] of [['farClaw',1,clawFirst],['nearClaw',2,clawSecond]]){
    const arm=rigPart(part),jaw=clawJaw(s,bit);
    if(!jaw || s.stopped&bit || u>=3.85)continue;
    const {mark,end}=jaw,locked=u>=at,ink=locked?'#ffa08b':'#ffdc85';
    const k=ramp(u,clawClose,clawEnd),retract=ramp(u,clawEnd,3.85);
    const tip=(key)=>(1-retract)*(mark[key]+(end[key]-mark[key])*k)+retract*arm[key];
    const x=tip('x'),y=tip('y');
    line(e.x,e.y,arm.x,arm.y,'#163443',.18);line(e.x,e.y,arm.x,arm.y,'#9ad2c9',.085);
    if(u<clawEnd){
      warningPath(mark,end,1.76,locked);dial(mark.x,mark.y,.88,ink);
      if(!locked)dial(mark.x,mark.y,.88+.35*(at-u),ink);
    }
    line(arm.x,arm.y,x,y,'#271c35',.115);line(arm.x,arm.y,x,y,ink,.045);
    for(const sign of [-1,1]){
      const sx=x+sign*(.71-.57*k);
      pixelLine(sx,y-.37,sx,y+.37,ink,3);
      for(const h of [-.37,.37])pixelLine(sx,y+h,sx-sign*.2,y+h*.65,ink,3);
    }
    if(arm.hp)dial(arm.x,arm.y,.49,u>=at?'#ffea93':'#92c7ca');
  }
}
function drawCrossing(e,s,u){
  const locked=u>=ramLockTime;
  crossingBuffers.forEach(([x,y],i)=>{
    const bx=rigX(x),down=s.cooling===i,lit=s.buffer===i && !s.stall;
    const ink=down?'#7b8097':lit?'#9effd5':'#ffc873';
    arenaBox(bx,y,1.24,down?.24:1.04,ink,'#30233e');
    if(!down)for(let j=-.45;j<.5;j+=.31)line(bx+j-.1,y+.37,bx+j+.1,y-.37,ink,.115);
    if(lit)dial(bx,y,.8,ink);
  });
  if(s.stall){
    for(let i=0;i<3;i++){
      const turn=t*3+i*2.094;
      mirrorGem(e.x+Math.cos(turn)*.59,e.y-1+Math.sin(turn)*.13,.10,'#ffe48c');
    }
    return;
  }
  const from=s.origin,to=s.exit,angle=Math.atan2(to.y-from.y,to.x-from.x);
  const post=s.buffer==null?null:fixedPoint(...crossingBuffers[s.buffer]);
  const end=post?{x:from.x+Math.cos(angle)*dist(from,post),y:from.y+Math.sin(angle)*dist(from,post)}:to;
  warningPath(e,end,1.4,locked);
  if(!s.transit)return;
  ctx.save();ctx.translate(from.x,from.y);ctx.rotate(angle);
  for(let i=0;i<3;i++){
    const x=.78+i*.44;
    for(const sign of [-1,1])pixelLine(x-.33,sign*.35,x,0,locked?'#ff9482':'#ffdf8c',3);
  }
  ctx.restore();
  const delta=ramLaunchTime()-u;
  if(delta<.25){
    // Draw the approaching nose outside the collision space.
    ctx.save();ctx.globalAlpha*=.78;
    const approach=delta*(bossRulesVersion>=16?crossingSpeed(s):9);
    drawRigHull({...e,x:e.x-Math.cos(angle)*approach,y:e.y-Math.sin(angle)*approach},
      {load:1,kick:0,cut:0,idle:0},u,t);
    ctx.restore();
  }
}
function drawHomingCrane(e,s,u){
  const head=rigPart('hoist'),hook=rigPart('hook'),seat=craneSeat(e,s);
  line(.4,head.y,15.6,head.y,'#a4d6d9',.09);
  const aligned=Math.abs(head.x-seat)<.95,canCut=u>=1.25 && u<craneRelease && !s.drop;
  if(e.phase===2)line(e.x,4,seat,4,'#ceab76',.15);
  arenaBox(seat,4,1.9,1.18,s.suppressed?'#86909f':aligned?'#a2ffcd':'#ffc369','#30263870');
  if(s.landed)return;
  if(!s.drop){
    line(head.x,head.y,hook.x,hook.y,'#ffd082',.075);
    if(canCut)dial(hook.x,hook.y,.57,aligned?'#97ffca':'#ffe393');
    if(aligned && canCut)caption('回切吊扣',head.x,head.y-.73,.25,'#afffde',12);
  }
  const target=s.drop??s.aim;
  if(!target)return;
  const locked=u>=craneLock || !!s.drop;
  const ink=locked?'#ff8c7c':'#ffc578';
  drawCraneShadow(target,locked,s.drop);
  if(!s.drop?.cut){
    ctx.save();if(!locked)ctx.setLineDash([.18,.14]);
    line(head.x,head.y,target.x,target.y,ink,.045);ctx.restore();
  }
  ctx.beginPath();ctx.arc(target.x,target.y,craneRadius,0,2*Math.PI);
  ctx.fillStyle=locked?'#ff6b5540':'#ffc34b24';ctx.fill();
  dial(target.x,target.y,craneRadius,ink);
  for(const d of [-1,1])pixelLine(target.x-.26,target.y-d*.26,target.x+.26,target.y+d*.26,ink,2);
}
function drawCableTug(e,s,u){
  const gun=rigPart('gun'),hive=rigPart('hive'),bee=towBee();
  for(const part of [gun,hive])if(part.hp>0){
    line(part.x,part.y,e.x,e.y,'#81b9bd',.10);
    arenaBox(part.x,4.25,1.5,2.5,'#86a2bd88','#35335170');
  }
  if(hive.hp>0 && bee){
    const ink=bee.snared>t?'#9effce':'#ffda78';
    line(hive.x,hive.y,bee.x,bee.y,'#34253b',.16);
    ctx.save();ctx.setLineDash([.24,.09]);ctx.lineDashOffset=-t*1.4;
    line(hive.x,hive.y,bee.x,bee.y,ink,.075);ctx.restore();
    dial(bee.x,bee.y,.61,ink);
  }
  if(gun.hp>0 && s.aim && u<tugFire)warningPath(s.muzzle,tugLineEnd(s),.86,u>=tugLock);
  if(s.shell){
    line(s.muzzle.x,s.muzzle.y,s.shell.x,s.shell.y,'#ff9d6777',.10);
    mirrorGem(s.shell.x,s.shell.y,.29,'#ff886e');dial(s.shell.x,s.shell.y,.32,'#fff4b0');
  }
  if(s.bridge && u<5.75){
    const angle=Math.atan2(s.bridge.y-e.y,s.bridge.x-e.x);
    for(const offset of [-.22,0,.22])line(e.x,e.y,e.x+18*Math.cos(angle+offset),e.y+18*Math.sin(angle+offset),'#ff917fb5',.05);
  }
}
function drawBeatGuide(e,s,u){
  const beat=conductorScore(e,u),horn=rigPart(beat.horn);
  if(conductorAnswered(s,beat) || beat.age<0 || beat.age>=beat.close)return;
  const ready=beat.age>=beat.open,stamped=[a,twinArrow].some(f=>f && ['out','wait','held'].includes(f.state) && f.hornBeat===s.start+beat.offset);
  const ink=stamped?(ready?'#fff2a2':'#9affe1'):'#ffba79';
  dial(horn.x,horn.y,.55,ink);
  dial(horn.x,horn.y,.55+Math.max(0,beat.open-beat.age)*.38,ready?'#fffca2':'#ffc582');
  line(e.x,e.y,horn.x,horn.y,ink,.07);
  for(let i=0;i<beat.beats;i++){
    const on=beat.age>=(i+1)*beat.open/beat.beats;
    arenaBox(horn.x+(i-(beat.beats-1)/2)*.4,horn.y+.82,.31,.14,ink,on?ink:'#241d32');
  }
  const extra=beat.second && s.answered;
  const cue=stamped?(ready?'松手回送':'等合拍'):extra?'返场':'碰亮号角';
  caption(cue,horn.x,horn.y-1.06,.25,ink,12);
  if(!extra && s.aim && beat.age>=beat.open-.55){
    const center=Math.atan2(s.aim.y-horn.y,s.aim.x-horn.x)+waveGap(e,horn);
    for(const off of [-.36,0,.36]){
      const angle=center+off;
      line(horn.x,horn.y,horn.x+14*Math.cos(angle),horn.y+14*Math.sin(angle),off?'#ff9282ac':'#9effcea8',off?.055:.13);
    }
  }
}
const interactionDrawers={
  [crabBoss]:drawClawLocks,[ramBoss]:drawCrossing,[craneBoss]:drawHomingCrane,
  [tugBoss]:drawCableTug,[conductorBoss]:drawBeatGuide
};

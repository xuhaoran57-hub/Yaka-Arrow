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
      const clamp=s.unlatched?0:ramp(u,.15,.95)*(1-ramp(u,3.8,4.1));
      const press=s.unlatched?0:ramp(u,3.8,3.92)*(1-ramp(u,4.45,5.1));
      const aim=s.round?beforeRigBeat(u,5.55):0;
      panel(0,0,0,2*kick);
      const open=.36*clamp-.42*press+.18*aim+.035*idle-(s.unlatched?.25:0);
      panel(1,-open,-load+kick,2*cut);panel(2,open,load-kick,2*cut);break;}
    case ramBoss:{
      // The nose of this sprite points down at rest.
      if(s.aim)ctx.rotate(Math.atan2(s.aim.y-s.origin.y,s.aim.x-s.origin.x)-Math.PI/2);
      const prep=s.stall?0:beforeRigBeat(u,ramDashTime),drive=u>=ramDashTime && !s.stall;
      const tread=drive?Math.sin(u*30)*2:0;
      panel(0,0,0,-4*prep+(drive?2:0)+(s.stall?3:0)+cut);
      panel(1,.07*prep,-2*prep,tread+2*kick);panel(2,-.07*prep,2*prep,-tread+2*kick);break;}
    case craneBoss:{
      const head=rigPart('hoist'),reach=(head.x-e.x)*(mirror?-1:1);
      const drop=s.drop?motionPulse(now-s.drop.at-.65,.42):0,aim=s.suppressed?0:beforeRigBeat(u,7.5);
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
      const coasting=Math.sin(e.x*5.8),aim=s.powerCut===undefined?beforeRigBeat(u,5.1):0;
      ctx.scale(mirror?-1:1,1);panel(0);panel(1,0,coasting*1.6,Math.abs(coasting));
      panel(2,-.26*aim-.03*idle,0,-load-aim+2*kick+cut);break;}
    case conductorBoss:{
      const beat=musicBeat(e),side=rigPart(singingHorn(e,u)).x>=e.x?1:-1;
      const up=s.answered?0:ramp(beat,0,2.15)*(1-ramp(beat,3.15,3.29));
      const stroke=s.answered?0:motionPulse(beat-3.15,.43);
      ctx.scale(side,1);panel(0);
      panel(1,-.26*up+.34*stroke+.07*idle,0,cut);
      panel(2,-.52*up+.82*stroke+.22*kick+.04*idle,0,-load);break;}
  }
  ctx.restore();
}
function drawRigPart(e,pose,u,now){
  const b=boss,s=b.rig,x=e.x,y=e.y,tile=partTiles[e.part],sheet=bossPartSheet(e.flashUntil>now);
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
      const clamp=ramp(u,.2,.9)*(1-ramp(u,3.8,3.94));
      piece(0,0,40,17);
      for(const side of [-1,1]){
        const pivot=side*11;
        ctx.save();ctx.translate(pivot,-3);ctx.rotate(-side*(.26*clamp-.33*(1-clamp)));
        ctx.translate(-pivot,3);piece(side===-1?0:20,16,20,24);ctx.restore();
      }
      rigGlint(0,-5,'#ffb54a',.2+beforeRigBeat(u,3.8));break;}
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
      const open=(roomForBees?beforeRigBeat(u,2.3):0)+pose.kick,gap=Math.round(4*open);
      ctx.fillStyle='#211832';ctx.fillRect(-7,-12,14,24);
      ctx.translate(-gap,0);piece(0,0,20,40);
      ctx.translate(2*gap,0);piece(20,0,20,40);ctx.translate(-gap,0);
      if(open)rigGlint(0,0,'#ffbe60',open);break;}
    case 'gun':case 'leftHorn':case 'rightHorn':{
      const horn=e.part!=='gun',lead=horn && e.part===singingHorn(b,u);
      const aim=horn?(lead && !s.answered?ramp(musicBeat(b),0,2.15)*(1-ramp(musicBeat(b),3.15,3.3)):0):
        Math.max(beforeRigBeat(u,1.3),beforeRigBeat(u,4.6));
      const target=horn?p:{x:rigX(u<3?4:11),y:8};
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
  const color=drop?'#ff9385':Math.abs(x-e.x)<.95?'#abffbe':'#ffd082';
  ctx.save();screenAxes();
  if(drop){
    const fall=ramp(t,drop.at,drop.at+.65),start=head.y+1.04;
    const y=start+(drop.y-start)*fall*fall,sheet=bossPartSheet();
    if(sheet){
      // The upper, striped block detaches from the travelling hook.
      ctx.drawImage(sheet,partTiles.hook*40+7,2,26,18,snap(x-.36),snap(y-.25),26/pixelsPerUnit,18/pixelsPerUnit);
    }else arenaBox(x,y,.66,.44,color,'#59475a');
  }
  for(const side of [-1,1])for(const sign of [-1,1]){
    const cx=x+side*.825,cy=4+sign*.56;
    for(const [ink,width] of [['#231933',4],[color,2]]){
      pixelLine(cx,cy,cx-side*.26,cy,ink,width);
      pixelLine(cx,cy,cx,cy-sign*.21,ink,width);
    }
  }
  ctx.restore();
}
function drawBossArena(e){
  if(!e.rig || e.hp<=0)return;
  const s=e.rig,u=t-s.start,ink='#8aadc099',warm='#ffd082',hazard='#ff9385';
  ctx.save();screenAxes();
  if(e.shieldUntil>t){ctx.restore();return;}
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

// Pixel silhouettes are shared by the arrival panel and the actors on the deck.
const bossGlyphs=[
  ['..aa.......aa..','.a44a..2..a44a.','aa44a.242.a44aa','a44a.23332.a44a','..a223444322a..','...a3444443a...','..a232555232a..','.aa232555232aa.','.a..a33333a..a.','a..aa22222aa..a','...a.......a...'],
  ['......aa......','.....a44a.....','....a4554a....','..aa333333aa..','.a4333333334a.','a334555555433a','.a3322222233a.','..aa244442aa..','....a4334a....','....a4334a....','.....aaaa.....'],
  ['.aaaaaaaaaaa...','.a3444444433aa.','.a3aa3aa3aa34a.','.a3a.a..a..aaa.','.a3a.........a.','.a3a.........2.','.a3a.........2.','.a33333aa...222','.a344443a......','aa3355333aa....','a444444444a....'],
  ['..aa.........a.','.a44a.......a4a','.a44a...a...a4a','a3443aaa4aaa343','a35533344433353','a34432355532343','a3443a34443a343','a3443aa333aa343','.a33a..aaa..a3a','..aa.........a.'],
  ['....aaaaaaa....','..aa3444443aa..','.a344aaaa4433a.','a34aa23332aa43a','a4a234444432a4a','a4a34a55a43aa4a','a4a234444432a4a','.a34aa333aa43a.','..aa3444443aa..','.....a22a......','...aaa33aaa....'],
  ['.....a...a.....','...aa43334aa...','..a34aa3aa43a..','.a43a.242.a34a.','a332.24542.233a','a4444455544444a','.a32.24542.23a.','..a34a242a43a..','...aa43334aa...','.....a...a.....'],
  ['.....aaa.......','...aa444aa.....','..a3444443a....','.a335555333aaa.','a4443333444444a','a3343333445533a','a3333444433333a','.aa233333332aa.','..a42aaaaa24a..','...aa.....aa...'],
  ['.............a4','...a.........4.','..a4a......a4..','.a444a....a4...','..a5a....a4....','..a33aaaa4.....','.a344443a......','a34555443a.....','.a344443a......','..a23332a......','.aaa222aaa.....']
];
const bossColors=['#ffb768','#f2ad65','#ffbe62','#80ddc9','#d6a0ef','#80deed','#edb376','#e3a8fa'];
function movingGlyphPart(index,col,row){
  switch(index){
    case 0:return row<6 && col<5?1:row<6 && col>9?2:0;
    case 1:return row>=4 && col<5?1:row>=4 && col>8?2:0;
    case 2:return col>10 && row<9?2:row<4?1:0;
    case 3:return col<5?1:col>9?2:0;
    case 4:return col>=5 && col<10 && row>=3 && row<8?1:row>=9?2:0;
    case 5:return col<6?1:col>8?2:0;
    case 6:return row>=8?1:row<4?2:0;
    case 7:return col>6?2:row<5?1:0;
  }
}
function paintBossGlyph(g,index,x,y,pixel,flash=false,part){
  const rows=bossGlyphs[index],width=rows[0].length;
  const colors={a:'#1b1831',2:'#413957',3:'#636183',4:bossColors[index],5:flash?'#fff':'#fff1af'};
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
    const c=colors[rows[j][i]];if(!c || (part!==undefined && movingGlyphPart(index,i,j)!==part))continue;
    g.fillStyle=flash && rows[j][i]!=='a'?'#fff1d5':c;
    g.fillRect(x+(i-width/2)*pixel,y+(j-rows.length/2)*pixel,pixel+.001,pixel+.001);
  }
}
const bossHullSheets=new Map();
function bossHullSheet(index,flash){
  const key=2*index+Number(flash);
  if(!bossHullSheets.has(key)){
    const rows=bossGlyphs[index],w=rows[0].length,h=rows.length,sheet=document.createElement('canvas');
    sheet.width=w*3;sheet.height=h;
    for(let i=0;i<3;i++)paintBossGlyph(sheet.getContext('2d'),index,(i+.5)*w,h/2,1,flash,i);
    bossHullSheets.set(key,sheet);
  }
  return bossHullSheets.get(key);
}
function beforeRigBeat(u,beat){
  return u>=0 && u<beat?ramp(u,beat-.68,beat):0;
}
function drawRigHull(e,pose,u){
  const s=e.rig,sheet=bossHullSheet(e.type-firstRotationType,e.flashUntil>t),w=sheet.width/3,h=sheet.height;
  ctx.save();ctx.translate(snap(e.x),snap(e.y));ctx.scale(.137,.137);
  function panel(i,px=0,py=0,turn=0,dx=0,dy=0){
    ctx.save();ctx.translate(px+dx,py+dy);ctx.rotate(turn);
    ctx.drawImage(sheet,i*w,0,w,h,-w/2-px,-h/2-py,w,h);ctx.restore();
  }
  const load=pose.load,kick=pose.kick,cut=pose.cut;
  switch(e.type){
    case crabBoss:{
      const clamp=s.unlatched?0:ramp(u,.15,.95)*(1-ramp(u,3.8,4.1));
      const press=s.unlatched?0:ramp(u,3.8,3.92)*(1-ramp(u,4.45,5.1));
      const aim=s.round?beforeRigBeat(u,5.55):0;
      panel(0,0,0,0,0,.6*kick);
      for(const [i,side] of [[1,-1],[2,1]])panel(i,side*3,-1,side*(.65*clamp-.58*press+.22*aim),side*(clamp+load-kick),cut);
      break;}
    case ramBoss:{
      if(s.aim)ctx.rotate(Math.atan2(s.aim.y-s.origin.y,s.aim.x-s.origin.x)+Math.PI/2);
      const prep=s.stall?0:beforeRigBeat(u,ramDashTime),drive=u>=ramDashTime && !s.stall;
      const tread=drive?Math.sin(u*30):0;
      panel(1,-3,1,.08*prep,-prep,tread+.7*kick);
      panel(2,3,1,-.08*prep,prep,-tread+.7*kick);
      panel(0,0,0,0,0,1.4*prep-(drive?.8:0)+(s.stall?.8:0)+cut);
      break;}
    case craneBoss:{
      const head=rigPart('hoist'),reach=(head.x-e.x)*.05;
      const drop=s.drop?motionPulse(t-s.drop.at-.65,.42):0,aim=s.suppressed?0:beforeRigBeat(u,7.5);
      panel(0);panel(1,-5,0,reach+.08*load,0,drop+kick*.7);
      panel(2,3,-3,reach,.6*load,(s.drop?.7:-.4)+drop+aim);break;}
    case tugBoss:{
      const gun=rigPart('gun'),hive=rigPart('hive'),gap=Math.abs(gun.x-hive.x),aim=beforeRigBeat(u,5.75);
      const gunKick=motionPulse(t-(gun.firedAt??-Infinity),.38),hatch=motionPulse(t-(hive.firedAt??-Infinity),.55);
      ctx.scale(mirror?-1:1,1);panel(0);panel(1,-3,1,-.12*(load+aim)+.22*gunKick,-.2*gap,kick+1.7*gunKick);
      panel(2,3,1,.12*(load+aim)+.29*hatch,.2*gap+hatch,kick);break;}
    case scribeBoss:{
      const record=e.replay || e.nextPath;
      const reel=record?u*(e.replay?4:1.5):pose.idle*.18;
      const aim=s.suppressed?0:beforeRigBeat(u,5);
      panel(0);panel(1,0,.3,reel);panel(2,0,3,0,0,-aim-load+1.4*kick+cut);break;}
    case tideBoss:{
      const flow=u<0?0:tideFlow(e),aim=Math.max(beforeRigBeat(u,1.55),beforeRigBeat(u,3.5));
      panel(0);for(const [i,side] of [[1,-1],[2,1]])panel(i,side*2,0,flow*.25+side*(aim*.25-kick*.38),side*(.7*load+Math.abs(flow)*.45));
      break;}
    case trainBoss:{
      const coasting=Math.sin(e.x*5.8),aim=s.powerCut===undefined?beforeRigBeat(u,5.1):0;
      ctx.scale(mirror?-1:1,1);panel(1,0,3,0,coasting*.7,Math.abs(coasting)*.5);
      panel(0);panel(2,0,-2,-.25*aim,0,-load-aim+1.4*kick+cut);break;}
    case conductorBoss:{
      const beat=musicBeat(e),side=rigPart(singingHorn(e,u)).x>=e.x?1:-1;
      const up=s.answered?0:ramp(beat,0,2.15)*(1-ramp(beat,3.15,3.29));
      const stroke=s.answered?0:motionPulse(beat-3.15,.43);
      ctx.scale(side,1);panel(0);panel(1,-2,0,-.38*up+.3*stroke,0,cut);
      panel(2,1,0,-.62*up+.75*stroke+.25*kick,0,-load);break;}
  }
  ctx.restore();
}
function drawRigPart(e,pose,u){
  const b=boss,s=b.rig,x=e.x,y=e.y;
  const warm='#ffc376',cool='#9ae8d7',metal='#696782',ink='#27223d';
  function bar(ax,ay,bx,by,color,thickness){pixelLine(x+ax,y+ay,x+bx,y+by,color,thickness);}
  function wheel(dx,dy,r,angle){
    const cx=x+dx,cy=y+dy;
    dial(cx,cy,r,metal);
    const vx=Math.cos(angle)*r,vy=Math.sin(angle)*r;
    pixelLine(cx-vx,cy-vy,cx+vx,cy+vy,cool,2);
  }
  switch(e.part){
    case 'nearClaw':case 'farClaw':{
      const clamp=ramp(u,.2,.9)*(1-ramp(u,3.8,3.94)),gap=.12+.25*clamp;
      for(const side of [-1,1]){
        bar(side*.07,-.18,side*.32,.07,warm,4);
        bar(side*.32,.07,side*gap,.37,cool,3);
      }
      mirrorGem(x,y-.12,.18,warm);break;}
    case 'lamp':case 'lens':case 'reel':case 'probe':{
      const turn=e.part==='lens'?tideDirection(b)*(s.reversed?-1:1)*Math.PI/4:0;
      const spin=turn+(e.part==='reel' && b.replay?u*5:pose.idle*.42);
      wheel(0,0,.32,spin);mirrorGem(x,y,.18,e.part==='lamp'?warm:cool);break;}
    case 'hoist':case 'hook':{
      if(e.part==='hoist'){arenaBox(x,y,.74,.26,cool,ink);wheel(-.21,.02,.12,x*3);wheel(.21,.02,.12,x*3);}
      else{bar(0,-.34,0,.11,metal,5);bar(0,.11,.18,.26,warm,4);bar(.18,.26,.32,.06,warm,3);}
      break;}
    case 'hive':{
      const roomForBees=es.filter(f=>f.tugBee && f.hp>0).length<2;
      const open=(roomForBees?beforeRigBeat(u,2.3):0)+pose.kick,gap=.13+.15*open;
      arenaBox(x,y,.61,.44,cool,ink);
      for(const sign of [-1,1])bar(sign*gap,-.18,sign*(gap+.07),.18,cool,4);
      break;}
    case 'gun':case 'leftHorn':case 'rightHorn':{
      const horn=e.part!=='gun',lead=horn?e.part===singingHorn(b,u):false;
      const aim=horn?(lead && !s.answered?ramp(musicBeat(b),0,2.15)*(1-ramp(musicBeat(b),3.15,3.3)):0):
        Math.max(beforeRigBeat(u,1.3),beforeRigBeat(u,4.6));
      const target=horn?p:{x:rigX(u<3?4:11),y:8};
      const angle=pose.kick?e.angle:Math.atan2(target.y-y,target.x-x);
      const reach=.32+.17*aim-.13*pose.kick,gap=horn?.17+.11*aim:.10;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);arenaBox(0,0,.38,.38,metal,ink);
      for(const sign of [-1,1])pixelLine(0,sign*.07,reach,sign*gap,lead || !horn?warm:cool,3);
      pixelLine(reach,-gap,reach,gap,pose.kick?'#fff8bc':warm,2);ctx.restore();break;}
    case 'wagon':{
      arenaBox(x,y,.88,.45,cool,ink);wheel(-.24,.19,.14,x*4);wheel(.24,.19,.14,x*4);
      bar(-.23,-.10,.23,-.10,warm,2);break;}
    case 'coupler':{
      for(const sign of [-1,1]){bar(sign*.32,-.19,sign*.08,-.04,cool,4);bar(sign*.08,-.04,sign*.27,.18,warm,3);}
      break;}
  }
  if(e.maxHp>1){ctx.fillStyle='#442c4a';ctx.fillRect(x-.35,y-.43,.7,.08);ctx.fillStyle=cool;ctx.fillRect(x-.35,y-.43,.7*e.hp/e.maxHp,.08);}
}
function drawRigActor(e,pose,now){
  const hull=rotationActor(e),leader=hull?e:boss;
  const u=leader.shieldUntil>now || leader.spawn>now?-1:now-leader.rig.start;
  ctx.save();screenAxes();
  if(hull)groundShadow(e.x,e.y+.74,.95,.09);
  paintBodyResponse(e,pose,now);
  if(hull){
    drawRigHull(e,pose,u);
    drawFiringPorts(e,pose,now);
    if(e.breach>now && !(e.shieldUntil>now)){
      arenaBox(e.x,e.y+.30,.52,.24,'#fff0af','#e37467');
      for(const dx of [-.13,0,.13])line(e.x+dx,e.y+.23,e.x+dx,e.y+.37,'#fff4b2',.045);
      if(bossRulesVersion && e.type===ramBoss)dial(e.x,e.y+.30,.43,'#fff0af');
    }
  }else drawRigPart(e,pose,u);
  ctx.restore();
}
function arenaBox(x,y,w,h,color,fill){
  if(fill){ctx.fillStyle=fill;ctx.fillRect(x-w/2,y-h/2,w,h);}
  ctx.strokeStyle=color;ctx.lineWidth=.05;ctx.strokeRect(x-w/2,y-h/2,w,h);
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
        const fall=s.drop?ramp(t,s.drop.at,s.drop.at+.65):0;
        const startY=head.y+1.30,weightY=startY+(4-startY)*fall*fall;
        arenaBox(x,weightY+.10,.66,.44,warm,'#59475a');
        for(const side of [-1,1])pixelLine(x+side*.23,weightY-.10,x+side*.14,weightY+.29,'#e2a56d',2);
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

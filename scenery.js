// Decorations stay inside the outer rails. No combat data or random draws
// are used here, so frozen frames and replays retain the same silhouettes.
const sectorInks=['#93ddff','#ffd28e','#a3ffe6','#eac0ff','#75ffc4'];
// Draw these two small strips once per sector. The silhouettes occupy at most
// 0.4 cells of the upper and lower rails, below every hazard and actor.
const railStrips=new Map();
function sectorRail(zone,front){
  const key=zone*2+Number(front);
  if(railStrips.has(key))return railStrips.get(key);
  const sheet=document.createElement('canvas');sheet.width=320;sheet.height=8;
  const g=sheet.getContext('2d'),edge=sectorInks[zone];
  const metal=['#496887','#875668','#427280','#594276','#367271'][zone];
  const shade=front?'#18172e':'#3d3857';
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  for(let x=0;x<320;x+=40){
    if(!front){
      for(let j=0;j<8;j++){
        const r=(x*7+j*19)%13;
        if(zone===0)rect(x+j*5,r%8,1+(r===5),1,edge);
        else{
          rect(x+j*5,0,4,2+r%5,metal);
          rect(x+j*5+1,r%4,2,1,edge);
        }
      }
      continue;
    }
    if(zone===0){
      // Orbital arrays and a stepped sunlit rim.
      rect(x+2,0,32,1,metal);rect(x+18,0,1,5,edge);
      for(const side of [-1,1]){
        const at=x+(side<0?7:21);
        rect(at,1,9,5,shade);rect(at+1,2,7,3,metal);
        for(let j=0;j<3;j++)rect(at+1+j*3,2,1,2,edge);
      }
      rect(x+16,2,5,4,shade);rect(x+17,3,3,3,metal);rect(x+18,6,1,1,edge);
    }else if(zone===1){
      // Cargo gantries, diagonal hazard stripes and suspended containers.
      rect(x,0,40,2,shade);rect(x+3,1,12,2,metal);
      for(let j=0;j<3;j++){rect(x+4+j*4,1,2,1,edge);rect(x+3+j*4,2,2,1,edge);}
      for(const at of [20,31])rect(x+at,0,1,5,edge);
      rect(x+18,3,16,5,shade);rect(x+19,3,14,4,metal);
      for(let j=0;j<4;j++)rect(x+20+j*3,4,1,3,shade);
      rect(x+19,7,4,1,edge);
    }else if(zone===2){
      // Alternating glass facets descend from the mirror gallery.
      for(let j=0;j<4;j++){
        const cx=x+4+j*10,h=[6,3,8,4][j];
        for(let y=0;y<h;y++){
          const w=Math.ceil((h-y)/2);
          rect(cx-w,y,w*2,1,shade);rect(cx-w,y,w,1,metal);
          rect(cx-w,y,1,1,edge);
        }
      }
    }else{
      // Alternating reactor buses and glowing contact pads.
      rect(x,0,40,2,shade);rect(x+3,1,34,1,metal);
      for(let j=0;j<7;j++){
        const at=x+4+j*5,h=3+Math.abs(j-3);
        rect(at,1,3,h,shade);rect(at+1,2,1,h-1,metal);rect(at,h,3,1,edge);
      }
    }
  }
  railStrips.set(key,sheet);return sheet;
}
function drawRailDepth(zone,beat){
  ctx.save();ctx.imageSmoothingEnabled=false;
  for(const side of [1,-1]){
    ctx.save();
    if(side<0){ctx.translate(16,10);ctx.rotate(Math.PI);}
    if(preferences.effects===2 && arcadeView.cssUnit>=28){
      ctx.globalAlpha=.28;
      const shift=Math.floor(beat*4)%320/20;
      const rear=sectorRail(zone,false);
      ctx.drawImage(rear,-shift,0,16,.4);
      if(shift)ctx.drawImage(rear,16-shift,0,16,.4);
    }
    ctx.globalAlpha=.56;ctx.drawImage(sectorRail(zone,true),0,0,16,.4);
    ctx.restore();
  }
  ctx.restore();
}
function drawSectorLights(zone,clock){
  if(!preferences.effects || training || !sectorInks[zone])return;
  const motion=preferences.effects===2 && !reducedMotion.matches;
  const beat=motion?Math.floor(clock*12)/12:0;
  drawRailDepth(zone,beat);
  const ink=sectorInks[zone];
  ctx.save();
  ctx.globalAlpha=.46;
  for(const side of [-1,1]){
    const edge=8+side*7.84;
    for(let i=0;i<7;i++){
      const y=.7+i*1.4;
      switch(zone){
        case 0:{
          const offset=(beat*(.35+i%3*.2)+i*.31)%1;
          const x=edge+side*(i%3-1)*.08,dy=y+offset-.5;
          pixelLine(x,dy,x,dy+.06+i%3*.055,ink,1);
          if(i%2===0)pixelLine(x-.055,dy,x+.055,dy,ink,1);
          break;
        }
        case 1:{
          const shift=(beat*.44+i*1.4)%9.8;
          const at=side<0?shift:10-shift;
          for(let j=0;j<3;j++){
            const a=at+j*.16;
            pixelLine(edge+.07*side,a,edge-.07*side,a+.09,ink,2);
          }
          break;
        }
        case 2:{
          const reach=.055+.075*(1+Math.cos(beat*2+i));
          pixelLine(edge,y-.45,edge,y-.17,'#5395a1');
          for(const d of [-1,1]){
            pixelLine(edge,y-.13,edge+d*reach*.6,y,ink);
            pixelLine(edge,y+.13,edge+d*reach*.6,y,ink);
          }
          break;
        }
        case 3:{
          const gap=.075*Math.cos(beat*1.6+y);
          for(const d of [-1,1])pixelLine(edge+d*gap,y-.43,edge-d*gap,y+.43,d===1?ink:'#9b88ef',1);
          pixelLine(edge-.07,y,edge+.07,y,ink,2);
          break;
        }
      }
    }
  }
  ctx.restore();
}
// The watermark uses the same assembled portrait as the sector intelligence panel.
// Cache only after the relevant sheet decodes. Never draw it above telegraphs.
const bossStamps=new Map();
function bossStamp(room,zone){
  if(bossStamps.has(room))return bossStamps.get(room);
  if(!bossPortraitReady(room))return null;
  const stamp=document.createElement('canvas'),g=stamp.getContext('2d');
  stamp.width=80;stamp.height=44;g.imageSmoothingEnabled=false;
  paintBossPortrait(g,room,zone);
  g.globalCompositeOperation='source-in';g.fillStyle=sectorInks[zone];g.fillRect(0,0,80,44);
  g.globalCompositeOperation='destination-out';g.globalAlpha=.55;
  for(let y=0;y<44;y+=3)g.fillRect(0,y,80,1);
  bossStamps.set(room,stamp);
  return stamp;
}
function drawBossBackdrop(room,zone,age){
  if(!preferences.effects || age>=1.2 || age<0)return;
  const stamp=bossStamp(room,zone);
  if(!stamp)return;
  const ink=sectorInks[zone],u=age/1.2,slot=medalRooms.indexOf(room)%3;
  const motion=preferences.effects===2 && !reducedMotion.matches;
  const fade=motion?Math.min(1,age*7,(1-u)*4):1;
  ctx.save();
  ctx.globalAlpha=.21*fade;
  ctx.drawImage(stamp,2.5,1.8,11,6.05);
  ctx.globalAlpha=.45*fade;
  for(const side of [-1,1]){
    const x=8+side*(4.4+(motion?(1-u)**3:0));
    for(let i=0;i<5+zone;i++){
      const y=3+i*.53,off=side*(.22+.19*Math.abs(i-2));
      pixelLine(x+off,y,x+off+side*.26,y-.19,ink,2);
    }
    for(let i=0;i<=slot;i++)mirrorGem(x+side*i*.31,2.42,.105,ink);
  }
  ctx.restore();
}
function drawBossWreck(enemy,zone,room,progress){
  if(!preferences.effects || progress<.5)return;
  const motion=preferences.effects===2 && !reducedMotion.matches;
  const u=motion?clampUnit((progress-.5)*2):1;
  const ink=sectorInks[zone],id=medalRooms.indexOf(room);
  ctx.save();ctx.globalAlpha=.77*u;
  ctx.fillStyle='#161329';ctx.beginPath();ctx.ellipse(enemy.x,enemy.y+.24,1.16,.39,0,0,Math.PI*2);ctx.fill();
  const count=8+id%3*2;
  for(let i=0;i<count;i++){
    const angle=i*2.4+id*.7,r=(.41+(i%5)*.26)*(.36+u*.64);
    const x=snap(enemy.x+Math.cos(angle)*r),y=snap(enemy.y+.18+Math.sin(angle)*r*.55-.54*(1-u));
    const w=.12+i%3*.08;
    ctx.fillStyle='#29243c';ctx.fillRect(x-.05,y-.04,w+.1,.22);
    ctx.fillStyle=i%2?'#645878':'#44445c';ctx.fillRect(x,y,w,.13);
    ctx.fillStyle=i%3?'#9990a2':ink;ctx.fillRect(x,y,w*.74,.05);
  }
  mirrorGem(enemy.x,enemy.y+.17,.2,ink);
  pixelLine(enemy.x-.15,enemy.y+.05,enemy.x+.12,enemy.y+.21,'#231c33',3);
  ctx.restore();
}
// Draw only at sector boundaries. Use the existing door and encounter clocks so
// departure, pause and restore all share exactly the same frame.
function drawSectorTransit(zone,origin,progress,departing){
  if(!preferences.effects || !sectorInks[zone])return;
  const ink=sectorInks[zone],u=clampUnit(progress);
  const moving=preferences.effects===2 && !reducedMotion.matches;
  const age=moving?(departing?u:1-u):.5;
  ctx.save();
  ctx.globalAlpha=departing?.2+.55*age:.48*(1-u);
  if(moving){
    const count=12+zone*4;
    for(let i=0;i<count;i++){
      const theta=(i+.5)*2*Math.PI/count+zone*.4;
      const dx=Math.cos(theta)*1.38,dy=Math.sin(theta);
      const r=1.4+((i*.618+(departing?-u:u))%1+1)%1*5.8;
      const length=.12+age*(.48+(i%4)*.23);
      pixelLine(origin.x+dx*r,origin.y+dy*r,origin.x+dx*(r+length),origin.y+dy*(r+length),i%3?ink:'#fff1c5',i%3?1:2);
    }
  }
  for(const sign of [-1,1]){
    const x=origin.x+sign*(1.36+.65*(1-age));
    for(let i=0;i<=zone;i++){
      const y=origin.y+(i-zone*.5)*.35;
      pixelLine(x,y-.14,x+sign*.2,y,ink,2);
      pixelLine(x,y+.14,x+sign*.2,y,ink,2);
    }
  }
  ctx.restore();
}
function drawArrowFins(arrow,angle){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const stroke=(u,v,r,s,color,width=2)=>pixelLine(arrow.x+u*dx-v*dy,arrow.y+u*dy+v*dx,
    arrow.x+r*dx-s*dy,arrow.y+r*dy+s*dx,color,width);
  for(const side of [-1,1]){
    switch(voyageArrow){
      case '双生':stroke(-.07,0,-.29,side*.13,arrow===twinArrow?'#87f5e8':'#ffe89b');break;
      case '重鸣':stroke(-.12,side*.13,.12,side*.13,'#ffb04a',3);break;
      case '共振':
        stroke(-.25,0,-.1,side*.155,'#ff9ef5');
        stroke(-.1,side*.155,.04,0,'#ffe3fc');break;
      case '静默':stroke(.29,0,-.22,side*.07,'#98cbff',1);break;
      default:stroke(-.12,0,-.22,side*.08,'#fff1a9');
    }
  }
}
// Shared between the purchase toast and the combat imprint. Coordinates lie
// on a 16-pixel grid with a one-pixel dark keyline around each luminous path.
const refitArt={
  fork:['#ffe584',[[3,13,8,8,8,2],[8,8,14,8],[8,8,13,3]]],
  relay:['#ff99cb',[[2,6,6,2,10,6,6,10,2,6],[6,10,10,6,14,10,10,14,6,10]]],
  counter:['#78ebff',[[2,5,7,10,14,3],[2,9,7,14,14,7]]],
  trace:['#8affcb',[[2,4,5,7,11,7,14,4],[2,9,5,12,11,12,14,9],[8,2,8,4]]],
  twins:['#cdb4ff',[[2,3,7,8,2,13],[14,3,9,8,14,13],[8,4,8,5],[8,11,8,12]]],
  rhythm:['#ffa471',[[2,8,4,8,5,4,7,12,9,2,11,11,12,8,14,8]]]
};
const refitTiles=new Map();
function refitTile(id){
  if(refitTiles.has(id))return refitTiles.get(id);
  const [ink,paths]=refitArt[id],canvas=document.createElement('canvas');
  canvas.width=canvas.height=32;
  const g=canvas.getContext('2d');
  g.scale(2,2);g.lineJoin=g.lineCap='round';
  for(const [color,width] of [['#18122c',3],[ink,1.65],['#fff7dd',.55]]){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    for(const path of paths){
      g.moveTo(path[0],path[1]);
      for(let i=2;i<path.length;i+=2)g.lineTo(path[i],path[i+1]);
    }
    g.stroke();
  }
  refitTiles.set(id,canvas);return canvas;
}
// Show one chain at a time. A solid line starts at a seal on the return path,
// a dashed line shows a nearby group the pilot can still line up with.
function relayPreview(flights){
  if(m.relayReady>t || has(18))return;
  const seals=relaySeals();
  if(!seals.length)return;
  // Group detonations on release take precedence over travelling arrows.
  if(flights.length && has(moduleEffects.starRecall)){
    for(const source of starRecallTargets()){
      const group=relayGroup(source,seals);
      if(group.length>1)return {group,aligned:true};
    }
  }
  const paths=flights.map(f=>mirrorWallAt(t,wallArrowMargin)?mirrorRecallPreview(f):[f,p]);
  const sources=boss?.knot>t && !(boss.shieldUntil>t)?[boss,...seals]:seals;
  // The first transmission spends the cooldown, even if a longer chain lies behind it.
  const radius=recallRadius();
  let best,first,arrival=Infinity;
  for(const source of sources){
    const group=relayGroup(source,seals);
    if(group.length>1 && (!best || group.length>best.length))best=group;
    for(const [i,f] of flights.entries()){
      if(source.type===carrierType && !f.visited?.has(source))continue;
      const distance=mirrorGuideDistance(source,paths[i],radius,f);
      if(distance===null)continue;
      const delay=distance/recallSpeed(f);
      if(delay>=arrival || source.knot<=t+delay)continue;
      if(group.length===1 && !flowTargets(source,relayRange()).length)continue;
      first=relayGroup(source,seals.filter(e=>e.knot>t+delay));
      arrival=delay;
    }
  }
  if(first?.length>1)return {group:first,aligned:true};
  if(best)return {group:best,aligned:false};
}
function drawRelayLinks(flights){
  const preview=relayPreview(flights);
  if(!preview)return;
  const {group,aligned}=preview,source=group[0];
  const ink=aligned?'#f6dcff':'#c196ff';
  ctx.save();
  if(!aligned)ctx.setLineDash([.14,.11]);
  for(let i=1;i<group.length;i++){
    const from=group[i-1],to=group[i];
    line(from.x,from.y,to.x,to.y,'#33194f',.11);
    line(from.x,from.y,to.x,to.y,ink,.025+group.length*.01);
    mirrorGem((from.x+to.x)/2,(from.y+to.y)/2,.10,ink);
  }
  ctx.restore();
  const label=['','','双印连爆','三印扩散','四印强爆'][group.length];
  caption((aligned?'松手 · ':'')+label,source.x,source.y+(source.y<8.4?1.06:-1.35),.25,ink,12);
}
function drawTraceLine(from,to,preview,spent){
  const ink=spent?'#93afbb':preview?'#9dffbe':'#75f9da';
  ctx.save();
  ctx.lineCap='round';
  line(from.x,from.y,to.x,to.y,ink+'21',2*traceRadius);
  if(preview || spent)ctx.setLineDash([.18,.13]);
  line(from.x,from.y,to.x,to.y,ink,2/pixelsPerUnit);
  for(const point of [from,to])dial(point.x,point.y,traceRadius,ink);
  if(!spent)mirrorGem((from.x+to.x)/2,(from.y+to.y)/2,.12,ink);
  ctx.restore();
}
function drawRefitSignals(now){
  if(bossRulesVersion<9 || !rewardHistory.refit || training || sparring)return;
  const id=rewardHistory.refit,ink=refitArt[id][0];
  if(bossRulesVersion>=18 && preferences.hints && (id==='relay' || id==='trace')){
    const flights=[a,twinArrow].filter(f=>f && ['out','wait','held'].includes(f.state));
    if(id==='relay')drawRelayLinks(flights);
    else if(flights.length && !(m.traceReady>t))drawTraceLine(flights[0],traceEnd(flights[0]),true,false);
  }
  const motion=preferences.effects===2 && !reducedMotion.matches && arcadeView.cssUnit>=28;
  if(bossRulesVersion>=13 && id==='twins' && twinSpan()){
    const ready=!a.threaded && !(m.threadReady>now);
    pixelLine(a.x,a.y,twinArrow.x,twinArrow.y,ready?ink:'#9f8ca780',1);
    if(ready)mirrorGem((a.x+twinArrow.x)/2,(a.y+twinArrow.y)/2,.085,ink);
  }
  if(bossRulesVersion>=13 && preferences.hints && id==='rhythm'){
    const y=p.y>8.7?p.y-1.05:p.y+.89;
    for(let i=0;i<3;i++)mirrorGem(p.x+(i-1)*.22,y,.07,i<(m.beats??0)?ink:'#536588');
  }
  if(!preferences.effects)return;
  ctx.save();
  for(const effect of fx){
    if(effect.refit!==id || effect.end<=now)continue;
    const age=clampUnit(1-(effect.end-now)/.64),radius=motion?.47+.62*age:.58;
    ctx.globalAlpha=motion?1-age*.9:.8;
    if(motion)for(let i=0;i<4;i++){
      const angle=i*Math.PI/2+.5+age*.4;
      const dx=Math.cos(angle),dy=Math.sin(angle);
      pixelLine(effect.x+radius*dx,effect.y+radius*dy,effect.x+(radius+.15)*dx,effect.y+(radius+.15)*dy,ink,2);
    }
    const x=effect.x>14?effect.x-.93:effect.x+.43;
    ctx.drawImage(refitTile(id),snap(x),snap(Math.max(0,effect.y-.25)),.52,.52);
  }
  ctx.globalAlpha=.8;
  if(m.residue){
    const r=motion?Math.max(.3,2-3.4*(m.residue.next-now)):1.1;
    for(const dx of [-1,1])for(const dy of [-1,1]){
      pixelLine(m.residue.x+dx*r*.6,m.residue.y+dy*r*.7,m.residue.x+dx*r*.7,m.residue.y+dy*r*.6,ink,2);
    }
  }
  const remaining=(m.rhythmUntil??m.counterUntil)-now;
  if(remaining>0 && (m.advancedUses??0)<2){
    const duration=id==='rhythm'?(bossRulesVersion>=13 && refitRank(id)>=2?5:3):4;
    const fraction=Math.min(1,remaining/duration),y=Math.min(9.78,p.y+.65);
    pixelLine(p.x-.36,y,p.x+.36,y,'#19132c',4);
    pixelLine(p.x-.36,y,p.x-.36+.72*fraction,y,ink,2);
  }
  ctx.restore();
}
function drawBossSigil(enemy,progress,cleared){
  if(preferences.effects!==2 || reducedMotion.matches)return;
  const ink=sectorInks[sector],count=4+sector*2;
  const spread=cleared?.45+progress*2.1:1.65-progress*.55;
  ctx.save();
  ctx.globalAlpha*=cleared?1-progress:.64*(1-progress);
  for(let i=0;i<count;i++){
    const angle=i*Math.PI*2/count+progress*(sector%2?1:-1)+enemy.type*.28;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const x=enemy.x+dx*spread,y=enemy.y+dy*spread;
    const length=cleared?.36:.16;
    for(const sign of [-1,1]){
      pixelLine(x,y,x+dx*length-dy*sign*.1,y+dy*length+dx*sign*.1,ink,2);
    }
  }
  ctx.restore();
}

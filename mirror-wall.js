const galleryRoom=19,regentRoom=20,regentType=11,regentHealth=64;
const wallArrowMargin=.08,wallEnemyMargin=.25,wallPilotMargin=.29,wallShiftTime=1.5;
const wallEpsilon=1e-8;

// The moving panel travels on its rail during the regent's half-health shield.
// Its pose is derived from the saved combat clock, including after a reload.
function mirrorWallAt(when,margin=0){
  if(n!==galleryRoom && n!==regentRoom)return null;
  const gallery=n===galleryRoom;
  const x=gallery?8:mirror?9.1:6.9;
  let top=gallery?3.05:2.65;
  if(!gallery && boss?.phase===2){
    const u=Math.max(0,Math.min(1,1+(when-boss.shieldUntil)/wallShiftTime));
    top+=2.25*u*u*(3-2*u);
  }
  return {left:x-.27-margin,right:x+.27+margin,top:top-margin,bottom:top+3.15+margin};
}

// First fraction spent inside the rectangle. Touching a corner or travelling
// on an edge is legal, so the same edges can serve as recall waypoints.
function wallEntry(from,to,wall){
  let enter=0,leave=1;
  for(const [start,delta,low,high] of [[from.x,to.x-from.x,wall.left,wall.right],[from.y,to.y-from.y,wall.top,wall.bottom]]){
    if(Math.abs(delta)<wallEpsilon){
      if(start<=low+wallEpsilon || start>=high-wallEpsilon)return null;
      continue;
    }
    const a=(low-start)/delta,b=(high-start)/delta;
    enter=Math.max(enter,Math.min(a,b));leave=Math.min(leave,Math.max(a,b));
    if(leave-enter<=wallEpsilon)return null;
  }
  return enter;
}
function pushOutsideWall(point,wall){
  const gaps=[point.x-wall.left,wall.right-point.x,point.y-wall.top,wall.bottom-point.y];
  const gap=Math.min(...gaps);
  if(gap<=0)return;
  switch(gaps.indexOf(gap)){
    case 0:point.x=wall.left;break;
    case 1:point.x=wall.right;break;
    case 2:point.y=wall.top;break;
    case 3:point.y=wall.bottom;break;
  }
}
function slideAlongWall(point,dx,dy,wall){
  pushOutsideWall(point,wall);
  const xStop=wallEntry(point,{x:point.x+dx,y:point.y},wall);
  point.x+=dx*(xStop??1);
  const yStop=wallEntry(point,{x:point.x,y:point.y+dy},wall);
  point.y+=dy*(yStop??1);
}
function mirrorRoute(from,to,wall){
  if(wallEntry(from,to,wall)===null)return [to];
  const corners=[{x:wall.left,y:wall.top},{x:wall.right,y:wall.top},
    {x:wall.right,y:wall.bottom},{x:wall.left,y:wall.bottom}];
  const seesHome=corners.map(c=>wallEntry(c,to,wall)===null);
  let best=[],length=Infinity;
  for(let i=0;i<4;i++){
    const first=corners[i];
    if(wallEntry(from,first,wall)!==null)continue;
    // A shortest path around a rectangle uses one corner or two neighbours.
    for(const j of [i,(i+1)%4,(i+3)%4]){
      if(!seesHome[j])continue;
      const last=corners[j],span=dist(from,first)+dist(first,last)+dist(last,to);
      if(span<length-wallEpsilon){
        best=i===j?[first,to]:[first,last,to];length=span;
      }
    }
  }
  return best;
}
function stepMirrorRecall(point,home,wall,budget,visit){
  let x=point.x,y=point.y;
  pushOutsideWall(point,wall);
  if(point.x!==x || point.y!==y)visit(x,y);
  for(const waypoint of mirrorRoute(point,home,wall)){
    x=point.x;y=point.y;
    const length=dist(point,waypoint);
    if(length<=budget){point.x=waypoint.x;point.y=waypoint.y;}
    else move(point,waypoint,budget);
    if(point.x!==x || point.y!==y)visit(x,y);
    if(length>budget)break;
    budget-=length;
  }
  return point.x===home.x && point.y===home.y;
}
function appendMirrorPoint(points,point,shielded){
  const last=points.at(-1),before=points.at(-2);
  if(last.x===point.x && last.y===point.y)return;
  if(before && last.shielded===shielded){
    const dx=last.x-before.x,dy=last.y-before.y,nx=point.x-last.x,ny=point.y-last.y;
    if(Math.abs(dx*ny-dy*nx)<1e-10 && dx*nx+dy*ny>0)points.pop();
  }
  const next={x:point.x,y:point.y};
  if(shielded!==undefined)next.shielded=shielded;
  points.push(next);
}
function mirrorRecallPreview(arrow=a){
  const tip={x:arrow.x,y:arrow.y},home={x:p.x,y:p.y},points=[{...tip}];
  const append=(point,shielded=false)=>appendMirrorPoint(points,point,shielded);
  let when=t;
  const speed=recallSpeed(arrow);
  // Only the moving portion needs prediction. Use the same substeps and
  // wall displacement as live flight, assuming the pilot holds position.
  while(n===regentRoom && boss?.phase===2 && when<boss.shieldUntil){
    when+=simulationStep;
    slideAlongWall(home,0,0,mirrorWallAt(when,wallPilotMargin));
    const shielded=when<boss.shieldUntil;
    if(stepMirrorRecall(tip,home,mirrorWallAt(when,wallArrowMargin),speed*simulationStep,()=>append(tip,shielded)))return points;
  }
  const wall=mirrorWallAt(when,wallArrowMargin);
  pushOutsideWall(tip,wall);append(tip);
  for(const point of mirrorRoute(tip,home,wall))append(point);
  return points;
}

const mirrorWarningTime=1,mirrorEchoSpeed=8;
function finishMirrorReplay(machine){
  delete machine.replay;
  if(machine.elite==='回声')machine.echoNext=t+3;
  else machine.next=t+1.2;
}
function stepMirrorMachine(machine,dt){
  if(!machine.replay && machine.nextPath && t>=(machine.echoNext??machine.next)){
    const path=machine.nextPath;
    machine.replay={path,start:t+mirrorWarningTime,index:1,x:path[0].x,y:path[0].y,hit:false};
    delete machine.nextPath;
    sound.play('warn');
  }
  const echo=machine.replay;
  if(!echo || t<=echo.start)return;
  if(echo.index===1 && echo.x===echo.path[0].x && echo.y===echo.path[0].y){machine.firedAt=t;m.fire++;}
  let budget=mirrorEchoSpeed*Math.min(dt,t-echo.start);
  while(budget>0 && echo.index<echo.path.length){
    const to=echo.path[echo.index],from={x:echo.x,y:echo.y},length=dist(from,to);
    const arrived=move(echo,to,budget);
    if(!echo.hit && segmentDistance(p,from,echo)<.42){hurt(machine,'回程重放');echo.hit=true;}
    if(!arrived)break;
    budget-=length;echo.index++;
  }
  if(echo.index===echo.path.length)finishMirrorReplay(machine);
}
function regentCore(e){return {x:e.x,y:e.y-.72};}
function behindRegent(e,source){return source.y-e.y<-.18*dist(e,source);}
function outboundAim(e,from){
  return e.type!==regentType?e:behindRegent(e,from)?regentCore(e):{x:e.x,y:e.y+.67};
}
function recallContact(e,from,to,radius){
  if(e.prism || e.pillar || (e.type===regentType && to.y-from.y<=.12*dist(from,to)))return null;
  const target=e.type===regentType?regentCore(e):e;
  const dx=to.x-from.x,dy=to.y-from.y;
  const entry=returnEntryTime(target,from.x,from.y,dx,dy,radius);
  if(entry!==null && e.type===regentType && !behindRegent(e,{x:from.x+dx*entry,y:from.y+dy*entry}))return null;
  return entry;
}
function mirrorGuideHits(e,points,radius,arrow=a){
  return mirrorGuideDistance(e,points,radius,arrow)!==null;
}
function mirrorGuideDistance(e,points,radius,arrow){
  const target=e.type===regentType?regentCore(e):e;
  let blocked=arrow.state==='back'?arrow.block.has(e):dist(target,points[0])<radius;
  if(e.prism || (arrow.state==='back' && arrow.hit.has(e)))return null;
  let distance=0;
  for(let i=1;i<points.length;i++){
    const entry=blocked?null:recallContact(e,points[i-1],points[i],radius);
    const length=dist(points[i-1],points[i]);
    if(entry!==null)return e.type===regentType && points[i].shielded?null:distance+length*entry;
    distance+=length;
    if(dist(target,points[i])>=radius)blocked=false;
  }
  return null;
}

let roomTerrain=[];
const plateRadius=.46;
function ventPhase(tile,time=t){return (time+tile.offset)%5;}
function ventVelocity(){
  for(const tile of roomTerrain)if(tile.kind==='vent' && ventPhase(tile)>=3)return 1.8*tile.dir;
  return 0;
}
function driftOnDeck(body,dt){
  let speed=ventVelocity();
  for(const tile of roomTerrain){
    if(tile.kind==='belt' && Math.abs(body.x-tile.x)<=tile.width/2 && Math.abs(body.y-tile.y)<=tile.height/2)speed+=1.45*tile.dir;
  }
  body.x=Math.max(.45,Math.min(15.55,body.x+speed*dt));
}
// Use the segment's incoming tangent, including bends and suction, at the first rim crossing.
function plateContact(from,to){
  for(const tile of roomTerrain){
    if(tile.kind!=='plate' || dist(from,tile)<=plateRadius+.000001)continue;
    const dx=to.x-from.x,dy=to.y-from.y;
    const entry=returnEntryTime(tile,from.x,from.y,dx,dy,plateRadius)??(dist(to,tile)<=plateRadius+1e-6?1:null);
    if(entry!==null){
      const x=from.x+dx*entry,y=from.y+dy*entry,heading=Math.atan2(dy,dx)+tile.turn*Math.PI/2;
      return {x,y,heading,end:silentEndpoint({x,y},heading)};
    }
  }
  return null;
}
function drawRoomTerrain(){
  ctx.save();
  for(const tile of roomTerrain){
    const {x,y,dir}=tile;
    if(tile.kind==='belt'){
      const left=x-tile.width/2,right=x+tile.width/2,top=y-tile.height/2,bottom=y+tile.height/2;
      ctx.fillStyle='#2e97a13b';ctx.fillRect(left,top,tile.width,tile.height);
      line(left,top,right,top,'#76dbd9a6');line(left,bottom,right,bottom,'#76dbd9a6');
      for(let u=left+.35+((dir*t*1.45%1+1)%1);u<right-.35;u+=1){
        line(u-dir*.15,y-.18,u+dir*.1,y,'#a6ebe0a8',.055);
        line(u+dir*.1,y,u-dir*.15,y+.18,'#a6ebe0a8',.055);
      }
    }else if(tile.kind==='plate'){
      ctx.beginPath();ctx.arc(x,y,plateRadius,0,2*Math.PI);ctx.fillStyle='#533b24';ctx.fill();ctx.strokeStyle='#ffc471';ctx.lineWidth=.065;ctx.stroke();
      const side=tile.turn;
      line(x-side*.16,y+.24,x-side*.16,y-.08,'#ffe9a5',.075);line(x-side*.16,y-.08,x+side*.22,y-.08,'#ffe9a5',.075);
      line(x+side*.22,y-.08,x+side*.08,y-.19,'#ffe9a5',.055);line(x+side*.22,y-.08,x+side*.08,y+.03,'#ffe9a5',.055);
    }else if(tile.kind==='vent'){
      const phase=ventPhase(tile),edge=dir>0?15.7:.3;
      const active=phase>=3,warning=phase>=2.3 && !active;
      const color=active?'#f4baf8':warning?'#f7d591':'#8c78a0';
      for(let j=0;j<7;j++){
        const row=2+j;
        line(edge-dir*.17,row-.22,edge+dir*.12,row,color,.08);
        line(edge+dir*.12,row,edge-dir*.17,row+.22,color,.08);
        if(active){
          const length=.5+(t*2+j*.37)%1.2;
          line(edge-dir*length,row,edge-dir*.32,row,'#dba6efa6',.045);
        }
      }
    }
  }
  ctx.restore();
}

// Decorations stay inside the outer rails. No combat data or random draws
// are used here, so frozen frames and replays retain the same silhouettes.
const sectorInks=['#93ddff','#ffd28e','#a3ffe6','#eac0ff'];
function drawSectorLights(zone,clock){
  if(!preferences.effects || training || !sectorInks[zone])return;
  const motion=preferences.effects===2 && !reducedMotion.matches;
  const beat=motion?Math.floor(clock*12)/12:0;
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

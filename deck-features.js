// Low cover is passable from both sides. The deck under the pilot matters,
// not the line of flight, so the two arrow paths and doorways stay clear.
const coverShapes=[
  ['L 形',[[3,3.2,1.65,3.6],[3,6.8,7.8,1.55]]],
  ['回字形',[[4.2,3,7.6,1.25],[4.2,4.25,1.4,2.75],[10.4,4.25,1.4,2.75],[4.2,7,7.6,1.25]]],
  ['双通道',[[3.8,2.7,1.7,5.7],[10.5,2.7,1.7,5.7]]],
  ['中央孤岛',[[6.35,4.3,3.3,2.7]]]
];
const coverSystems=[
  ['残骸','站在亮起的残骸上可挡一枚敌弹。','#a1e8bf'],
  ['闸门','沿传送带换位，闸门亮起时可挡一枚敌弹。','#9be0ff'],
  ['镜墙','引力带减慢敌弹，镜墙亮起时弹开一枚。','#d8bcff'],
  ['移动护圈','跟上亮起的护圈可挡一枚敌弹。','#8bf6dc']
];
const coverRecharge=4,coverRadius=1.1;
let deckPlan=null;
function deckForNode(key,zone,node,rules){
  if(!(rules>=7) || !node || zone===relaySector)return null;
  const [system,hint,color]=coverSystems[zone];
  if(zone===finaleSector)return node.type==='boss'?{zone,name:system,hint,color}:null;
  const room=node.type==='event'?node.event:node;
  if(room?.formation===undefined || room.room!==templateRoomStart+zone || room.formation>=12)return null;
  // Independent draw. Changing cover must not advance the shop or map stream.
  const roll=chartRandom(Math.imul(key^0x7a82d3,0x9e3779b1),zone,node.id);
  if(roll()>=.45)return null;
  const shape=Math.floor(roll()*coverShapes.length),[label,blocks]=coverShapes[shape];
  const flip=roomMirrored(key,room.room);
  const panels=blocks.map(([x,y,w,h])=>({x:flip?16-x-w:x,y,w,h}));
  return {zone,shape,panels,name:label+system,hint,color};
}
function prepareBattleTerrain(){
  roomTerrain=encounter.terrain===undefined?[]:terrainElements(sector,encounter.terrain,mirror);
  const node=currentNode(),fight=node?.type==='event'?node.event:node;
  deckPlan=fight?.room===n?deckForNode(seed,sector,node,bossRulesVersion):null;
  if(deckPlan?.zone===1 && !roomTerrain.some(tile=>tile.kind==='belt')){
    roomTerrain.push(belt(8,7.45,9.6,1.1,mirror?-1:1));
  }
}
function coverCenter(time){
  return {x:8+Math.sin(time*.55)*3.8,y:7.35+Math.cos(time*1.1)*.55};
}
function insideCover(point){
  if(deckPlan.zone===finaleSector)return dist(point,coverCenter(t))<=coverRadius;
  for(const {x,y,w,h} of deckPlan.panels){
    if(point.x>=x && point.x<=x+w && point.y>=y && point.y<=y+h)return true;
  }
  return false;
}
function coverWait(){
  // In the dock the gate is up for three seconds and down for two.
  const delay=Math.max(0,(m.coverReady??0)-t),phase=(t+delay)%5;
  return deckPlan.zone===1 && phase>=3?delay+5-phase:delay;
}
function deckBlocks(shot){
  if(!deckPlan || inv>t || coverWait()>0 || !insideCover(p))return false;
  m.coverReady=t+coverRecharge;
  if(deckPlan.zone===2){shot.reflected=true;shot.angle+=Math.PI;}
  fx.push({x:p.x,y:Math.max(.6,p.y-.5),msg:deckPlan.zone===2?'镜墙弹开':'甲板格挡',end:t+.6});
  arrowImpact(p,'echo');
  return true;
}
function drawDeckCover(){
  const {zone,color,panels}=deckPlan,wait=coverWait();
  const lit=wait===0,closing=gateClosing(),edge=closing?'#ffe599':lit?color:'#91a2ba';
  ctx.save();
  ctx.fillStyle=color+(lit?'2b':'0b');ctx.lineWidth=1/pixelsPerUnit;
  ctx.strokeStyle=edge+(lit?'ad':'69');
  if(!lit)ctx.setLineDash([.13,.14]);
  if(zone===finaleSector){
    const {x,y}=coverCenter(t);
    ctx.beginPath();ctx.arc(x,y,coverRadius,0,Math.PI*2);ctx.fill();ctx.stroke();
    dial(x,y,coverRadius-.14,edge);
    const dest=coverCenter(t+.8);
    if(Math.abs(dest.x-x)>.25){
      const dir=Math.sign(dest.x-x),tip=x+dir*(coverRadius+.19);
      for(const side of [-1,1])line(tip-dir*.16,y+side*.17,tip,y,edge,.06);
    }
  }else{
    for(const {x,y,w,h} of panels){
      ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);
      // Corner rails, paired gate bars and mirror slats distinguish systems without hue.
      ctx.save();ctx.setLineDash([]);
      for(const side of [-1,1]){
        const u=side===1?x+.12:x+w-.12;
        if(zone===0){
          line(u,y+.11,u+side*.32,y+.11,edge,.07);
          line(u,y+h-.11,u+side*.32,y+h-.11,edge,.07);
        }else if(zone===1){
          const gap=closing?(animateSignals()?.02+.26*(t%5-2.3)/.7:.17):lit?.02:.28;
          for(const k of [-1,1])line(u,y+h*(.5+k*gap),u,y+h*(.5+k*.39),edge,.074);
        }else for(let v=y+.18;v<y+h-.28;v+=.53)line(u,v+.24,u+side*.16,v,edge,.05);
      }
      ctx.restore();
    }
  }
  ctx.setLineDash([]);
  if(lit && insideCover(p))dial(p.x,p.y,.54,edge);
  ctx.restore();
}
function gateClosing(){
  return deckPlan.zone===1 && coverWait()===0 && t%5>=2.3;
}

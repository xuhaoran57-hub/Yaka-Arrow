// The small silhouettes are read at 36 pixels per grid unit. Work in a
// 100-unit square in each atlas, then cache articulated parts at deck scale.
const deviceArt=new Image(),guardianArt=new Image();
deviceArt.src=new URL('devices.png',arcadeRoot).href;
guardianArt.src=new URL('guardians.png',arcadeRoot).href;
const regionalArt=new Image(),relayArt=new Image();
regionalArt.src=new URL('regions.png',arcadeRoot).href;
relayArt.src=new URL('relay.png',arcadeRoot).href;
const guardianTypes=[6,carrierType,regentType,8];
const encounterFrames=[
  // Tile order in tools/pack-enemy-atlas.ps1. Each cut lists its pivot,
  // outline and (when needed) the dark socket exposed as it moves away.
  {width:1.55,dy:-.06,parts:[ // 分裂蜂巢
    [50,42,'M33 41L41 26H59L67 41 59 56H41Z',17,15],
    [34,65,'M17 65L25 50H42L50 65 42 80H25Z',17,15],
    [66,65,'M50 65L58 50H75L83 65 75 80H58Z',17,15]
  ]},
  {width:1.5,dy:-.08,parts:[ // 断链信标
    [50,30,'M50 4L67 30 50 51 33 30Z']
  ]},
  {width:1.51,dy:-.05,parts:[ // 抓箭者
    [24,47,'M0 0H50V25L37 42 36 51 25 58 0 55Z',10,10],
    [76,47,'M100 0H50V25L63 42 64 51 75 58 100 55Z',10,10]
  ]},
  {width:1.37,dy:-.04,parts:[ // 干扰器
    [33,53,'M0 0H50V48H39V53H27V48H0Z',6,4],
    [67,53,'M100 0H50V48H73V53H61V48H100Z',6,4]
  ]},
  {width:1.25,dy:-.12,parts:[ // 系链双子
    [25,53,'M0 0H34V36L28 43V61H0Z',6,7],
    [75,53,'M100 0H66V36L72 43V61H100Z',6,7]
  ]},
  {width:1.42,dy:-.06,parts:[ // 反射盾卫
    [24,40,'M0 0H31L32 33 26 41 32 50 29 64 18 75H0Z',10,14],
    [76,40,'M100 0H69L68 33 74 41 68 50 71 64 82 75H100Z',10,14]
  ]},
  {width:1.5,dy:-.05,parts:[ // 镜像机
    [19,52,'M0 0H28V44L30 50V60L24 65V100H0Z'],
    [81,52,'M100 0H72V44L70 50V60L76 65V100H100Z']
  ]},
  {width:1.36,dy:-.05}, // 中继器
  {width:1.29,dy:-.02,parts:[ // 充能柱
    [50,34,'M50 17L61 33 50 50 39 33Z']
  ]},
  {width:.96}, // 棱镜
  {width:.98}, // 中继桩
  {width:3.49,dy:-.17,parts:[ // 蜂群装配台
    [23,43,'M0 0H50V37H30L29 44H16V38H0Z',6,5],
    [77,43,'M100 0H50V37H70L71 44H84V38H100Z',6,5]
  ]},
  {width:4.37,parts:[ // 裂刃守卫
    [21,50,'M0 0H36L34 32 26 45 27 55 23 60 37 88V100H0Z',6,6],
    [79,50,'M100 0H64L66 32 74 45 73 55 77 60 63 88V100H100Z',6,6]
  ]},
  {width:4.6,dy:-.04,parts:[ // 蜂群母舰
    [35,54,'M0 0H36L37 43 32 47 36 52 35 62 41 75V100H0Z',7,5],
    [65,54,'M100 0H64L63 43 68 47 64 52 65 62 59 75V100H100Z',7,5]
  ]},
  {width:2.66,dy:-.15,parts:[ // 镜面执政官
    [34,57,'M0 0H33L37 43 35 48 36 62 30 63 23 69H0Z',6,7],
    [66,57,'M100 0H67L63 43 65 48 64 62 70 63 77 69H100Z',6,7]
  ]},
  {width:3.86,parts:[ // 静默核心
    [26,31,'M0 0H33V29L29 34 24 38H0Z',4,4],
    [74,31,'M100 0H67V29L71 34 76 38H100Z',4,4],
    [26,69,'M0 62H24L29 66 33 71V100H0Z',4,4],
    [74,69,'M100 62H76L71 66 67 71V100H100Z',4,4]
  ]}
];
const regionalFrameStart=encounterFrames.length;
const atlasTiles=[
  [deviceArt,4,3],[guardianArt,2,2],[regionalArt,4,3],[relayArt,4,2]
].flatMap(([art,cols,rows])=>Array.from({length:cols*rows},(_,id)=>({art,cols,id})));
function encounterRig(index){
  return index<regionalFrameStart?encounterFrames[index]:regionalFrames[index-regionalFrameStart];
}
function encounterFrame(e){
  if(e.type>=guideBee)return regionalFrameStart+e.type-guideBee;
  if(e.type===9)return e.pillar?8:e.relayPost?10:e.prism?9:7;
  if(e.type===7)return 11;
  if(e.type>=hiveType && e.type<=mirrorMachineType)return e.type-hiveType;
  const guardian=guardianTypes.indexOf(e.type);
  return guardian<0?-1:12+guardian;
}
function paintEncounterTile(g,index,x,y,size){
  const {art,cols,id}=atlasTiles[index];
  if(!art.naturalWidth)return false;
  const cell=art.naturalWidth/cols;
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(art,id%cols*cell,Math.floor(id/cols)*cell,cell,cell,x,y,size,size);
  g.restore();return true;
}
const encounterSheets=new Map();
function encounterSheet(index,flash=false,elite=false){
  const key=index*4+Number(flash)+2*Number(elite);
  if(encounterSheets.has(key))return encounterSheets.get(key);
  if(!atlasTiles[index].art.naturalWidth)return null;
  if(flash){
    const lit=litBossSheet(encounterSheet(index,false,elite));
    encounterSheets.set(key,lit);return lit;
  }
  const {width,parts=[]}=encounterRig(index);
  const size=width??enemySize({type:guideBee+index-regionalFrameStart,elite});
  const edge=Math.round(size*pixelsPerUnit);
  const sheet=bossSurface(edge*(1+parts.length),edge),g=sheet.getContext('2d');
  paintEncounterTile(g,index,0,0,edge);
  g.scale(edge/100,edge/100);
  for(const [i,[,,path]] of parts.entries()){
    const mask=new Path2D(path);
    g.save();g.translate(100*(i+1),0);g.clip(mask);
    g.drawImage(sheet,0,0,edge,edge,0,0,100,100);g.restore();
    g.save();g.clip(mask);g.clearRect(0,0,100,100);g.restore();
  }
  g.globalCompositeOperation='destination-over';
  for(const [x,y,,w,h] of parts){
    if(!w)continue;
    g.fillStyle='#25182e';g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.fill();
    g.fillStyle='#5a435b';g.fillRect(x-w*.58,y-h*.35,w*1.16,h*.7);
  }
  encounterSheets.set(key,sheet);return sheet;
}
function drawEncounterBody(e,pose,now,index,sheet){
  const {x,y}=e,{parts,dy=0}=encounterRig(index),regional=index>=regionalFrameStart;
  const {load,kick,wind,cut}=pose,idle=preferences.effects?pose.idle:0;
  const flash=e.flashUntil>now,edge=sheet.height;
  const held=e.type===catcherType?arrowHeldBy(e):null;
  const block=motionPulse(now-(e.shieldFlash-.23),.23);
  // Snap translations to the same battle grid as the original actors.
  ctx.save();ctx.translate(snap(x),snap(y+dy));
  if(regional)orientRegionalUnit(e,pose,now);
  const scale=edge/pixelsPerUnit/100;
  ctx.scale(scale,scale);ctx.translate(-50,-50);
  function part(i,dx=0,dy=0,angle=0){
    const px=i?parts[i-1][0]:50,py=i?parts[i-1][1]:50;
    const shiftX=Math.round(dx*edge/100)*100/edge,shiftY=Math.round(dy*edge/100)*100/edge;
    ctx.save();ctx.translate(px,py);
    if((index>=12 && !regional || e.type===dispatcher) && (shiftX || shiftY)){
      const length=Math.hypot(shiftX,shiftY),r=e.type===8?2.5:3;
      ctx.save();ctx.rotate(Math.atan2(shiftY,shiftX));
      ctx.fillStyle=flash?'#f7dfc6':'#291a39';ctx.fillRect(-3,-r,length+6,2*r);
      ctx.fillStyle=flash?'#fff6dc':'#ba8695';ctx.fillRect(-2,-r*.6,length+4,r*.85);
      ctx.fillStyle=flash?'#fff6dc':'#ffd896';ctx.fillRect(length*.4,-r*.72,1.2,r*1.4);
      ctx.restore();
    }
    ctx.translate(shiftX,shiftY);
    if(angle)ctx.rotate(angle);
    ctx.drawImage(sheet,edge*i,0,edge,edge,-px,-py,100,100);
    ctx.restore();
  }
  function light(x,y,r,color,strength){
    if(flash || strength<=0)return;
    ctx.save();ctx.globalAlpha*=Math.min(1,strength);ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);
    ctx.closePath();ctx.fill();ctx.restore();
  }
  part(0);
  if(regional){
    drawRegionalParts(e,pose,now,part,light);
  }else if(e.pillar){
    const ring=motionPulse(now-(e.rangAt??-Infinity),.4);
    part(1,0,-6*ring-1.4*idle);
    light(50,33-6*ring,7,'#fffbd0',ring);
  }else if(e.prism){
    if(e.relayPost)light(50,48,9,'#e8fff1',.45+.35*idle);
    else light(48,48-13*idle,5,'#fff3ff',.65);
  }else switch(e.type){
    case hiveType:{
      const split=.9*idle+1.6*(1-clampUnit(e.hp/e.maxHp))+19*pose.death;
      part(1,0,-split);part(2,-split,split*.5);part(3,split,split*.5);
      for(const [cx,cy] of [[50,41-split],[34-split,65+split*.5],[66+split,65+split*.5]])
        light(cx,cy,4,'#fff5ad',.42+.38*idle);
      break;}
    case beaconType:
      part(1,0,-4*idle);light(50,30-4*idle,6,'#eaffff',.45+.35*idle);break;
    case catcherType:{
      const incoming=[a,twinArrow].some(f=>f?.state==='out' && f.goal===e && dist(f,e)<2);
      const grip=held?clampUnit((now-held.heldUntil+gripDuration)/.12):0;
      const angle=held?.18*grip:incoming?-.38:.045*idle-.42*kick;
      part(1,0,0,angle);part(2,0,0,-angle);
      light(50,63,7,'#fff4be',held?1:.2);break;}
    case jammerType:
      part(1,0,-3*idle,-.045*idle);part(2,0,3*idle,.045*idle);
      for(let i=0;i<3;i++)light(50,68+i*3,3,'#fff6bc',.42+idle*.4);
      break;
    case tetherType:{
      const latched=a.tetherFirst===e;
      const turn=a.tetherOpen?-.84:latched?.45:.09*idle;
      part(1,0,0,turn);part(2,0,0,-turn);
      light(50,53,9,latched?'#ffae40':'#d6fffa',latched?1:.25+.2*idle);break;}
    case reflectorType:{
      const arm=reflectsArrow(e)?.37+.44*block:-.21;
      part(1,0,4*block,-arm);part(2,0,4*block,arm);break;}
    case mirrorMachineType:{
      const focus=e.replay?clampUnit(1-(e.replay.start-now)/mirrorWarningTime):0;
      const spread=8*focus-5*kick;
      part(1,spread,-12*focus-2*idle,-.24*focus);
      part(2,-spread,-12*focus+2*idle,.24*focus);
      light(50,51,7+4*focus,'#ffb1e1',e.replay?.5+focus*.5:0);break;}
    case 9:
      light(50,49-12*idle,7,'#f4fff4',.85);break;
    case 7:{
      const opening=e.action==='装配'?load:load*.47,turn=.085*idle-.42*opening+.24*kick;
      part(1,0,-1.5*opening,turn);part(2,0,-1.5*opening,-turn);
      light(50,62,3+6*wind,'#ffed9f',.12+.68*wind);break;}
    case 6:{
      const [left,right]=guardianBladeAngles(e.action,pose,idle);
      part(1,-3*load,0,left);part(2,3*load,0,right);
      light(50,52,4,'#fff3c5',wind);break;}
    case carrierType:{
      const bay=e.action==='装配',shift=(bay?6:3)*load-2*kick;
      const turn=(bay?.15:.32)*load-.17*kick+.018*idle;
      part(1,-shift,3*kick,-turn);part(2,shift,3*kick,turn);
      light(50,46,2+wind,e.phase===2?'#ff9c55':'#a4ffe5',.35+.48*wind);break;}
    case regentType:{
      const spread=(e.action==='回声齐射'?7:5)*load-3*kick,turn=.36*load-.26*kick+.032*idle;
      part(1,-spread,4*kick,turn);part(2,spread,4*kick,-turn);
      light(50,28,5,'#c7fff7',.22+.68*wind);break;}
    case 8:{
      const sweep=e.action==='扫射',travel=1.25*idle+6*load-4*kick;
      for(let i=1;i<=4;i++){
        const side=i%2?-1:1,vertical=i<=2?-1:1;
        part(i,side*travel,vertical*(3.5*load-2*cut),side*((sweep?.45:.12)*load-.22*kick));
      }
      light(50,50,5+3*wind,'#fff1d2',.15+.62*wind);break;}
  }
  ctx.restore();

  // Keep combat feedback in world coordinates. The shield rim and exposed
  // back core stay at the two aiming points even while the wings move.
  if(e.pillar && motionPulse(now-(e.rangAt??-Infinity),.4))dial(x,y,.4+(now-e.rangAt)*2.1,'#f8e298');
  if(held)drawGripMeter(e,held,now);
  if(e.type===reflectorType){
    if(reflectsArrow(e)){
      const push=block*.18;
      ctx.save();ctx.beginPath();
      for(const [dx,dy] of [[0,-.19],[-.49,-.29],[-.41,.23],[0,.45],[.41,.23],[.49,-.29]])ctx.lineTo(x+dx,y+dy+push);
      ctx.closePath();ctx.fillStyle=block?'#caffff86':'#5cddff44';ctx.fill();
      ctx.strokeStyle=block?'#fff7cf':'#91e6ed';ctx.lineWidth=2/pixelsPerUnit;ctx.stroke();ctx.restore();
      mirrorGem(x,y+.02+push,.18,block?'#fff7cf':'#bdf9ff');
    }else mirrorGem(x,y,.14,'#ffa96b');
  }else if(e.type===regentType){
    const shield=block?'#fff3cd':e.phase===2?'#ffb489':'#94e4eb';
    const core=regentCore(e);
    if(wind || flash)dial(core.x,core.y,.22+.05*wind,flash?'#fff4c1':'#76ffe1');
    for(const side of [-1,1]){
      const sy=y+.67+.08*block;
      pixelLine(x+side*.53,sy-.21,x+side*.38,sy-.07,shield,2);
      pixelLine(x+side*.38,sy-.07,x+side*.12,sy,shield,2);
    }
  }
}
function paintGuardianPortrait(g,sectorIndex){
  const size=[69,80,55,53][sectorIndex];
  return paintEncounterTile(g,12+sectorIndex,40-size/2,22-size/2,size);
}
function paintEnemyPortrait(g,type){
  if(type>=guideBee)return paintRegionalPortrait(g,type);
  if(type>=firstRotationType && type<rigPartType){
    paintBossGlyph(g,type-firstRotationType,40,22,3);return;
  }
  const draw=()=>{
    if(type<6){
      const cell=actors.naturalWidth/4,tile=type+1;
      g.drawImage(actors,tile%4*cell,Math.floor(tile/4)*cell,cell,cell,18,0,44,44);
    }else if(guardianTypes.includes(type))paintGuardianPortrait(g,guardianTypes.indexOf(type));
    else paintEncounterTile(g,encounterFrame({type}),15,-3,50);
  };
  const art=type<6?actors:guardianTypes.includes(type)?guardianArt:deviceArt;
  if(art.naturalWidth)draw();
  else art.addEventListener('load',draw,{once:true});
}

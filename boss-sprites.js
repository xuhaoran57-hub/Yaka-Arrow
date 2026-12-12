// Coordinates are in art/masters, before the row packing in tools/pack-boss-atlas.ps1.
// Each moving piece has a pivot and a contour. Sockets stay behind the pieces as they turn.
const hullRigs=[
  { // 双钳门卫
    pieces:[
      [132,201,'M0 0H221L217 99 151 150 139 174 163 201 139 232 106 238 0 238Z'],
      [380,201,'M512 0H291L295 99 361 150 373 174 349 201 373 232 406 238 512 238Z']
    ],sockets:[[142,204,35,27],[370,204,35,27]],light:[256,219,20,'#fff5a5']
  },
  { // 撞轨哨车
    pieces:[
      [631,210,'M512 223L569 205 598 171H656L669 178 660 237 660 330 684 374H512Z'],
      [905,210,'M1024 223L967 205 938 171H880L867 178 876 237 876 330 852 374H1024Z']
    ],sockets:[[636,209,49,84],[900,209,49,84]],light:[767,132,24,'#99fffd']
  },
  { // 落锤吊机
    pieces:[
      [129,456,'M65 394H490V505H409L212 527H155V483H102L69 477Z'],
      [428,504,'M374 505H489V720H374Z']
    ],sockets:[[133,468,32,41],[176,492,22,38]],light:[226,568,15,'#ffe5a0']
  },
  { // 并舷拖舰
    pieces:[
      [676,534,'M512 382H698L692 476 679 505 661 571 690 654 679 746H512Z'],
      [860,534,'M1024 382H838L844 476 857 505 875 571 846 654 857 746H1024Z']
    ],sockets:[[684,543,44,57],[852,543,44,57]],light:[767,524,25,'#9bfff3']
  },
  { // 回声书记官
    pieces:[
      [254,914,'M161 914a93 93 0 1 0 186 0a93 93 0 1 0 -186 0Z'],
      [254,1021,'M173 1007L201 1015H307L335 1007V1125H173Z']
    ],sockets:[[254,914,96,96],[254,1014,76,35]],light:[254,914,10,'#ffdfa5']
  },
  { // 引潮星仪
    pieces:[
      [594,933,'M512 766H682L659 828 629 866 621 912V960L648 1014 695 1099H512Z'],
      [935,933,'M1024 766H848L871 828 901 866 909 912V960L882 1014 835 1099H1024Z']
    ],sockets:[],light:[742,889,20,'#9bffef']
  },
  { // 断环列车
    pieces:[
      [222,1417,'M70 1402L94 1372 143 1366 163 1394 201 1367 243 1368 266 1394 307 1374 350 1381 373 1406V1490H70Z'],
      [118,1225,'M49 1146H225V1221L156 1228H77Z']
    ],sockets:[[224,1399,144,36],[117,1230,25,10]],light:[442,1313,14,'#fff5a0']
  },
  { // 终曲指挥机
    pieces:[
      [670,1326,'M522 1285H638L677 1306 688 1348 650 1378 647 1422H522Z'],
      [857,1327,'M855 1130H1022V1380H861L842 1354 846 1314 869 1283Z']
    ],sockets:[[666,1332,28,32],[858,1332,27,29]],light:[767,1250,12,'#ff94ff']
  }
];
const hullArt=new Image(),partArt=new Image();
hullArt.src=new URL('boss-hulls.png',arcadeRoot).href;
partArt.src=new URL('boss-parts.png',arcadeRoot).href;
const bossHullSheets=new Map(),partSheets=[];
const partTiles={nearClaw:0,farClaw:0,lamp:1,hoist:2,hook:3,gun:4,hive:5,reel:6,lens:7,probe:8,wagon:9,coupler:10,leftHorn:11,rightHorn:11};
const hullRowTop=[-16,368,736,1128];
function bossSurface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
// Use compositing only, so the same sheets work in a ZIP opened over file://.
function litBossSheet(sheet){
  const lit=bossSurface(sheet.width,sheet.height),g=lit.getContext('2d');
  g.drawImage(sheet,0,0);g.globalCompositeOperation='source-atop';
  g.fillStyle='rgba(255,248,218,.83)';g.fillRect(0,0,lit.width,lit.height);
  return lit;
}
function bossPartSheet(flash=false){
  if(!partArt.naturalWidth)return null;
  if(!partSheets[0]){
    const sheet=bossSurface(160,120),g=sheet.getContext('2d');
    g.imageSmoothingQuality='high';g.drawImage(partArt,0,0,160,120);
    partSheets[0]=sheet;
  }
  if(flash && !partSheets[1])partSheets[1]=litBossSheet(partSheets[0]);
  return partSheets[Number(flash)];
}
function paintHullFrame(g,index,x,y,w,h){
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(hullArt,index%2*192,Math.floor(index/2)*153,192,153,x,y,w,h);
}
function paintBossGlyph(g,index,x,y,pixel){
  const h=14*pixel,w=h*512/408;
  g.save();
  if(hullArt.naturalWidth)paintHullFrame(g,index,x-w/2,y-h/2,w,h);
  else{
    // A report may be restored before the low-priority art is decoded.
    hullArt.addEventListener('load',()=>paintBossGlyph(g,index,x,y,pixel),{once:true});
  }
  g.restore();
}
function bossHullSheet(index,flash=false){
  if(!hullArt.naturalWidth)return null;
  const key=2*index+Number(flash);
  if(bossHullSheets.has(key))return bossHullSheets.get(key);
  if(flash){
    const lit=litBossSheet(bossHullSheet(index));
    bossHullSheets.set(key,lit);return lit;
  }
  // Downsample once to the battle grid. Each frame needs just three nearest-neighbour blits.
  const w=104,h=84,sheet=bossSurface(3*w,h),g=sheet.getContext('2d');
  const x=index%2*512,y=hullRowTop[Math.floor(index/2)],rig=hullRigs[index];
  paintHullFrame(g,index,0,0,w,h);
  for(const [i,[,,outline]] of rig.pieces.entries()){
    const mask=new Path2D(outline);
    g.save();g.scale(w/512,h/408);g.translate(-x,-y);g.clip(mask);
    g.clearRect(x,y,512,408);g.restore();
    g.save();g.translate((i+1)*w,0);g.scale(w/512,h/408);g.translate(-x,-y);g.clip(mask);
    paintHullFrame(g,index,x,y,512,408);g.restore();
  }
  g.globalCompositeOperation='destination-over';g.scale(w/512,h/408);g.translate(-x,-y);
  for(const [cx,cy,rx,ry] of rig.sockets){
    g.fillStyle='#392840';g.strokeStyle='#1a122a';g.lineWidth=7;
    g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);g.fill();g.stroke();
  }
  bossHullSheets.set(key,sheet);return sheet;
}

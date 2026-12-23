// Integer primitives for the little illustrated station windows.
function pixelWorkshop(context,accent){
  const ink='#15142d',shadow='#363258',metal='#65608a',edge='#a6a4c8',light='#fff0bc',glass='#a2fff3';
  const rect=(x,y,w,h,c)=>{
    context.fillStyle=c;
    context.fillRect(Math.round(x),Math.round(y),w,h);
  };
  function line(x,y,u,v,c,size=1){
    const steps=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let k=0;k<=steps;k++)rect(x+(u-x)*k/steps,y+(v-y)*k/steps,size,size,c);
  }
  function box(x,y,w,h,c=metal){
    rect(x+1,y,w-2,h,ink);rect(x,y+1,w,h-2,ink);
    rect(x+1,y+1,w-2,h-2,shadow);rect(x+1,y+1,w-3,h-4,c);
    rect(x+2,y+1,w-4,1,c===accent?light:edge);
    if(w>10 && h>7)rect(x+2,y+h-3,2,1,edge);
  }
  function disc(x,y,r,c){
    for(let i=-r;i<=r;i++){
      const w=Math.round(Math.sqrt(r*r-i*i));rect(x-w,y+i,2*w+1,1,c);
    }
  }
  function wheel(x,y,r,c=accent){
    disc(x,y,r,ink);disc(x,y,r-1,c);disc(x,y,r-3,shadow);disc(x,y,r-4,ink);
    rect(x-1,y-1,3,3,light);rect(x-2,y-r+1,5,1,light);
  }
  function vents(x,y,n,c=ink){
    for(let i=0;i<n;i++)line(x+i*4,y+3,x+i*4+2,y,c,2);
  }
  function beam(x,y,u,v,c=metal){
    line(x-2,y-2,u-2,v-2,ink,5);line(x-1,y-1,u-1,v-1,c,3);line(x-1,y-1,u-1,v-1,edge);
  }
  function eye(x,y,w=10){
    rect(x-w/2-1,y-1,w+2,5,ink);rect(x-w/2,y,w,2,glass);rect(x-1,y,2,3,'#ffffff');
  }
  return {rect,line,box,disc,wheel,vents,beam,eye,ink,shadow,metal,edge,light,glass};
}

// Window illustrations use the same metal, glass and light ramps as the rigs.
const sceneColors={shop:'#ffbd68',repair:'#76ecd9',prep:'#94cdff',crate:'#ffc263',ambush:'#ff665f',lab:'#85ffcf',trader:'#d59dff',
  story0:'#eb92ff',story1:'#ff916f',story2:'#94e5db',story3:'#a8bcff'};
function paintStationWindow(canvas,kind){
  const color=sceneColors[kind],g=canvas.getContext('2d');
  const {rect,line,box,disc,wheel,vents,beam,eye,ink,shadow,metal,edge,light,glass}=pixelWorkshop(g,color);
  rect(0,0,200,48,'#191b39');
  for(let i=0;i<9;i++)rect(0,8+i*5,200,5,['#222047','#2d2754','#392e60','#48365f','#533c6f','#734775','#965a7a','#f0a173','#251f42'][i]);
  for(let k=0;k<83;k++)rect(k*83%199,(k*71+k*k)%31,1,1,k%4?edge:light);
  disc(148,21,17,color);disc(153,18,16,'#513969');disc(151,17,14,'#443764');
  line(119,30,173,10,edge);line(118,31,152,19,light);
  for(let i=0;i<24;i++){
    const y=31-(i*i+3*i)%11;
    rect(i*9,y,7,16,shadow);rect(i*9+1,y+1,2,1,color);rect(i*9+2,y-3,1,4,shadow);
  }
  for(const x of [0,184]){
    box(x,0,16,48);rect(x+4,3,8,41,ink);rect(x+6,9,4,14,color);vents(x+2,37,3);
  }
  for(const x of [23,173]){
    beam(x,0,x,39);beam(x,15,x+(x===23?13:-13),0);
  }
  rect(0,37,200,11,ink);rect(0,39,200,2,metal);rect(0,41,200,1,edge);
  for(let x=5;x<200;x+=19)rect(x,45,12,1,shadow);
  function chest(x,y,c){
    box(x,y,24,18);box(x-1,y,26,8,c);rect(x+3,y+3,3,13,ink);rect(x+18,y+3,3,13,ink);
    box(x+8,y+6,8,7,shadow);rect(x+10,y+8,4,2,light);
  }
  function pilot(x,y,scarf){
    box(x-12,y+14,25,17,shadow);box(x-16,y+15,9,12);box(x+8,y+15,10,13);
    rect(x-7,y+23,7,2,glass);rect(x+3,y+22,3,4,color);
    disc(x,y+5,12,ink);disc(x,y+5,10,edge);disc(x,y+6,9,metal);
    box(x-7,y-1,18,12,ink);rect(x-5,y+2,14,6,'#295574');rect(x-4,y+2,12,2,glass);
    line(x-3,y+6,x,y+3,light);box(x-12,y+2,6,9,color);rect(x-3,y-4,6,2,color);
    rect(x-9,y+14,19,5,scarf);rect(x-7,y+14,15,1,light);line(x-8,y+16,x-19,y+20,scarf,3);
  }
  switch(kind){
    case 'lab':
      // Broken cryotubes and the surviving sample.
      for(const x of [47,87,127]){
        box(x,6,26,35,shadow);rect(x+3,10,20,27,ink);
        rect(x+5,11,16,24,x===87?'#22696d':'#323758');
        rect(x+6,11,2,23,x===87?glass:metal);
        box(x-2,4,30,6);box(x-2,35,30,8);vents(x+6,37,4);
        if(x!==87){
          line(x+17,11,x+9,22,edge);line(x+9,22,x+15,24,edge);line(x+15,24,x+10,32,edge);
          rect(x+21,38,4,2,'#f57974');
        }else{
          for(const s of [-1,1]){
            line(100,14,100+s*6,22,color,2);line(100,30,100+s*6,22,light,2);
          }
          rect(99,20,3,5,light);rect(103,14,2,2,glass);
        }
      }
      beam(32,0,44,15);beam(44,15,59,3);wheel(44,15,5);break;
    case 'trader':{
      // Twin lanterns and a hooded vendor at the unmarked dock.
      for(const s of [-1,1]){
        const x=100+s*42;
        chest(x-12,25,metal);line(x,0,x,14,edge);
        for(let j=0;j<3;j++)rect(x-1,3+j*3,3,1,color);
        disc(x,19,11,'#c968fb33');disc(x,19,8,ink);disc(x,19,6,'#a65beb');
        disc(x,19,4,'#efadff');disc(x-1,18,3,light);
        box(x-5,10,11,5,color);rect(x-4,25,9,2,ink);
        for(let j=0;j<3;j++)line(x-5+j*5,27,x-5+j*5,31-j%2*2,color);
        for(const [dx,y] of [[-10,11],[8,27],[12,16]])rect(x+dx,y,2,2,light);
      }
      for(let j=0;j<35;j++){
        const w=Math.min(23,4+Math.floor(j*.72));
        rect(98-w,j+1,2*w+4,1,ink);
        if(j>1)rect(100-w,j+1,2*w,1,j<8?'#ad74d9':'#6941a3');
        if(j>3)rect(104-w,j+1,2*w-5,1,'#442a70');
        if(j>7 && j<25)rect(99-Math.min(12,j-8),j+1,Math.min(24,(j-8)*2)+2,1,'#100f27');
      }
      for(const s of [-1,1]){
        line(100+s*4,6,100+s*18,27,color);
        line(100+s*17,26,100+s*2,33,'#a469d6',2);
        rect(99+s*5,18,3,4,glass);rect(100+s*5,18,1,2,'#ffffff');
      }
      disc(100,8,3,ink);disc(100,8,2,'#ffbd70');rect(99,7,2,2,light);
      box(70,33,60,12);vents(75,37,4);vents(111,37,4);wheel(100,37,7,color);break;
    }
    case 'shop':{
      // Striped awning, amber underlighting and a lit visor.
      chest(39,22,metal);chest(57,26,color);chest(130,22,color);
      pilot(100,15,'#f86a53');
      rect(95,16,15,8,'#171c38');rect(95,16,15,1,'#4488ae');
      for(const x of [98,105]){rect(x,18,3,4,glass);rect(x,18,3,1,'#ffffff');}
      line(87,16,85,9,metal,2);disc(85,9,2,ink);disc(85,9,1,'#ff826c');
      box(76,34,51,12);vents(81,38,4);eye(114,37,12);
      for(let x=38;x<156;x+=10){
        const stripe=x%20===18;
        rect(x,0,11,7,ink);rect(x+1,0,9,5,stripe?'#ea6855':color);
        rect(x+1,1,9,1,stripe?'#ffa562':light);
        rect(x+2,5,7,2,stripe?'#9d394b':'#c66c45');
      }
      for(const x of [52,141]){
        line(x,7,x,12,ink,2);box(x-5,11,12,8,shadow);
        rect(x-3,13,7,3,light);rect(x-8,15,17,6,'#ffa6622e');
      }
      for(let j=0;j<5;j++)rect(64+j%2,24-j*2,9,1,j%2?light:color);
      for(let j=0;j<3;j++)rect(129+j*4,37,2,3,j%2?glass:color);
      break;
    }
    case 'story2':
      box(48,30,49,12);pilot(89,14,'#bf6b9c');box(111,27,21,16);disc(121,34,6,ink);disc(121,34,4,color);
      rect(113,24,17,3,light);break;
    case 'repair':case 'prep':
      chest(36,26,color);chest(147,26,metal);
      beam(62,35,76,15);beam(76,15,98,20,color);wheel(76,15,7);
      box(83,30,48,13);vents(88,34,3);eye(119,34,10);
      line(94,26,135,15,ink,4);line(95,27,136,16,glass,2);
      for(let j=0;j<8;j++)line(101,24,99+j*3,18-j%3*3,j%2?light:color);
      if(kind==='repair'){
        box(44,8,18,14,shadow);rect(51,10,4,9,color);rect(48,13,10,3,color);
        beam(161,4,149,13);beam(149,13,137,15);wheel(149,13,5,color);
        line(135,12,135,18,light);line(132,15,138,15,light);
      }
      if(kind==='prep'){pilot(53,13,'#ee8054');rect(42,42,25,3,ink);}
      break;
    case 'story3':case 'story1':
      box(80,31,39,12);beam(100,13,100,38);wheel(100,16,6,color);
      for(const d of [-1,1])for(const r of [11,17,23]){
        const u=100+r*d;line(u,16,u-5*d,7,color);line(u,16,u-5*d,25,color);
      }
      if(kind==='story1'){chest(55,23,metal);rect(95,35,10,2,light);rect(99,32,2,8,light);}
      else vents(93,34,4);
      break;
    case 'story0':
      for(const r of [20,15,10])wheel(100,23,r,color);
      for(let i=0;i<15;i++)rect(62+i*11%52,6+i*7%36,9+i%5*4,1,i%2?glass:color);
      break;
    case 'ambush':
      for(const x of [46,99,152]){box(x-13,11,26,22,shadow);eye(x,19,18);vents(x-6,26,3,color);line(x,24,100,46,color);}
      break;
    case 'crate':chest(63,24,metal);chest(110,23,metal);chest(86,14,color);chest(88,27,color);break;
  }
}
function decorateStation(choice){
  let kind=choice.kind==='story'?'story'+choice.story:choice.kind;
  if(bossRulesVersion>=8){
    if(kind==='crate' && currentNode()?.title==='藏宝舱')kind='lab';
    if(kind==='shop' && (choice.merchant || currentNode()?.title==='隐藏航线'))kind='trader';
  }
  if(!Object.hasOwn(sceneColors,kind))return;
  const host=instruments.panel,windowArt=document.createElement('canvas');
  windowArt.className='station-window';windowArt.width=200;windowArt.height=48;
  windowArt.dataset.scene=kind;
  windowArt.setAttribute('aria-hidden','true');
  paintStationWindow(windowArt,kind);
  host.classList.add('station-scene');
  (host.querySelector('.shop-head')??host).prepend(windowArt);
}
// Entry only. Redrawing the stock, buying a card and restoring the panel are silent.
function announceEvent(node){
  const art=instruments.panel.querySelector('.station-window');
  const danger=node.event.kind==='ambush' || node.event.story===1;
  sound.play(danger?'eventAlarm':'event');
  if(art)art.classList.add(danger?'event-alarm':'event-arrival');
}

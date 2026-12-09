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
function paintBossGlyph(g,index,x,y,pixel,flash=false){
  const rows=bossGlyphs[index],width=rows[0].length;
  const colors={a:'#1b1831',2:'#413957',3:'#636183',4:bossColors[index],5:flash?'#fff':'#fff1af'};
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
    const c=colors[rows[j][i]];if(!c)continue;
    g.fillStyle=flash && rows[j][i]!=='a'?'#fff1d5':c;
    g.fillRect(x+(i-width/2)*pixel,y+(j-rows.length/2)*pixel,pixel+.001,pixel+.001);
  }
}
const partGlyphs={lamp:'✦',farClaw:'⊡',nearClaw:'⊡',hoist:'▰',hook:'⊔',gun:'≋',hive:'⬡',reel:'◎',probe:'✧',lens:'◇',wagon:'▥',coupler:'⊞',leftHorn:'◁',rightHorn:'▷'};
function drawRigActor(e){
  ctx.save();screenAxes();
  if(rotationActor(e)){
    groundShadow(e.x,e.y+.74,.95,.09);
    paintBossGlyph(ctx,e.type-firstRotationType,e.x,e.y,.137,e.flashUntil>t);
    if(e.breach>t){
      arenaBox(e.x,e.y+.30,.52,.24,'#fff0af','#e37467');
      for(const dx of [-.13,0,.13])line(e.x+dx,e.y+.23,e.x+dx,e.y+.37,'#fff4b2',.045);
    }
  }else{
    let color='#b3dccd';
    if(e.part==='gun'||e.part==='hive')color=e.part==='gun'?'#ffb17c':'#9fe6a5';
    if(e.part==='leftHorn'||e.part==='rightHorn')color=singingHorn(boss,t-boss.rig.start)===e.part?'#ffe59b':'#8b829e';
    ctx.fillStyle='#24203b';ctx.fillRect(e.x-.29,e.y-.28,.58,.56);
    ctx.strokeStyle=color;ctx.lineWidth=.055;ctx.strokeRect(e.x-.29,e.y-.28,.58,.56);
    ctx.fillStyle=color;ctx.font='bold .47px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(partGlyphs[e.part],e.x,e.y+.015);
    if(e.maxHp>1){ctx.fillStyle='#442c4a';ctx.fillRect(e.x-.35,e.y-.43,.7,.08);ctx.fillStyle=color;ctx.fillRect(e.x-.35,e.y-.43,.7*e.hp/e.maxHp,.08);}
  }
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
        const range=e.phase===2 && s.round%2===0?4:18;
        ctx.setLineDash(u<.95?[.23,.15]:[]);
        line(s.origin.x,s.origin.y,s.origin.x+dx/len*range,s.origin.y+dy/len*range,u<.95?warm:hazard,.07);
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
      if(gun.hp>0 && ((u>.45&&u<1.3)||(u>3.75&&u<4.6)))line(gun.x,gun.y,rigX(u<3?4:11),8.9,hazard,.1);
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
        const bow=e.x+(.9-Math.min(1,beat/2.15))*.5;
        line(e.x,e.y-.32,bow+.64,e.y-.80+Math.min(1,beat/2.15)*.8,warm,.08);
        if(beat>1.7){
          const dx=p.x-horn.x,dy=p.y-horn.y,l=Math.hypot(dx,dy)||1;
          ctx.setLineDash([.18,.2]);line(horn.x,horn.y,horn.x+dx*8/l,horn.y+dy*8/l,'#a6eeb88c',.08);
        }
      }break;}
  }
  ctx.restore();
}

// Transient presentation only. Times are in battle seconds, positions in deck units.
// No combat references survive a room change or a restore.
const battleVfx={bursts:[],names:[],shown:new Set(),shakeAt:-1,fatal:null};
function resetBattleVfx(){
  sound.stopEffects('battle');
  battleVfx.bursts.length=battleVfx.names.length=0;
  battleVfx.shown.clear();
  battleVfx.counterKill=false;
  battleVfx.cleared=false;
  resetAwakeningFx();
  battleVfx.shakeAt=-1;battleVfx.fatal=null;
  resetInterlude();
}
function motionLevel(){return reducedMotion.matches?0:preferences.effects;}
function trimBattleVfx(now){
  for(const list of [battleVfx.bursts,battleVfx.names]){
    if(!list.length)continue;
    let write=0;
    for(const item of list)if(item.end>now)list[write++]=item;
    list.length=write;
  }
}
function cueBurst(kind,at,duration,detail={},priority=0){
  if(!at || !Number.isFinite(at.x+at.y))return;
  // Audio follows the event even if the renderer omits a low-priority burst.
  // Relics have one common activation point inside and outside combat.
  // Ice links are silent until their delayed damage actually lands.
  if(kind!=='relic' && kind!=='ice')sound.effect(kind,detail);
  const list=battleVfx.bursts,limit=[12,26,44][motionLevel()];
  if(!motionLevel() && !priority && ['scrap','swarm','plate','collapse','jet','boost','minor'].includes(kind))return;
  if(list.length>=limit){
    trimBattleVfx(t);
    while(list.length>=limit){
      // Keep a rescue or a heavy strike visible through a dense chain.
      let index=list.findIndex(b=>b.priority===0);
      if(index<0)index=list.findIndex(b=>b.priority<=priority);
      if(index<0)return;
      list.splice(index,1);
    }
  }
  list.push({kind,x:at.x,y:at.y,at:t,end:t+duration,priority,...detail});
}
function cueImpact(at,kind,detail={}){
  cueBurst(kind,at,.52,detail,1);
  if(motionLevel() && preferences.shake && t-battleVfx.shakeAt>.2)battleVfx.shakeAt=t;
}
function showModuleName(id){
  if(training || battleVfx.shown.has(id))return;
  battleVfx.shown.add(id);
  const mod=moduleCatalog[id],names=battleVfx.names;
  if(names.length===3)names.shift();
  names.push({msg:mod.name,end:t+1.05,rare:mod.quality==='legendary'});
}
function cueModule(id,at,first){
  const mod=moduleCatalog[id];
  if(!mod)return;
  if(first)showModuleName(id);
  // Common, high-rate bonuses use the parent frequency's silhouette.
  const k=moduleEffects;
  if(id===k.split)cueBurst('split',at,.32);
  else if(id===k.everring)cueBurst('beat',at,.38);
  else if(id===k.rebound)cueBurst('turn',at,.32);
  else if(id===k.jumpMark)cueBurst('duet',at,.37);
  else if(id===k.pairedMark)cueBurst('seal',at,.32);
  else if(id!==k.longChain && id!==k.shield && id!==k.avalanche){
    if(mod.quality==='legendary')cueBurst('legend',at,.42);
    else if(first || mod.kind==='dual')cueBurst('minor',at,.26,{ink:mod.roots.includes(3)?'#e6a0ff':mod.roots.includes(6)?'#78ffe1':'#79ceff'});
  }
}
function drawModuleNames(now){
  if(!battleVfx.names.length)return;
  const labels=battleVfx.names.filter(f=>f.end>now);
  if(!labels.length)return;
  // Keep the middle, the pilot's spawn and the bottom navigation hint clear.
  const msg=labels.map(f=>f.msg).join(' + ');
  caption(msg,p.x<3 && p.y<4?15.8:.2,2.49,.33,labels.some(f=>f.rare)?'#ffdf79':'#acf4ff',12);
}
function cueDefeat(e){
  if(e.boss || e.part || e.relayPost || e.type===blastBee && e.region?.blast>t)return;
  const kind=e.elite?'elite':[0,guideBee,medicDrone].includes(e.type)?'swarm':
    [4,shieldUnit,sentinel,absorber,railGun].includes(e.type)?'plate':
    [5,pulseNode,energyPrism,phaseUnit].includes(e.type)||e.prism?'collapse':'scrap';
  cueBurst(kind,e,e.elite?.76:.46,{},e.elite?1:0);
}
const turnCircle=Math.PI*2;
function vfxStar(x,y,r,ink,angle=0){
  for(let i=0;i<4;i++){
    const q=angle+i*Math.PI/4,s=i%2?r*.49:r;
    const dx=Math.cos(q)*s,dy=Math.sin(q)*s;
    line(x-dx,y-dy,x+dx,y+dy,ink,i%2?.042:.079);
  }
  ctx.fillStyle='#fffde1';ctx.fillRect(snap(x-.078),snap(y-.078),.156,.156);
}
function vfxRing(x,y,r,ink,n=6,angle=0,gap=.13,width=.055){
  for(let i=0;i<n;i++){
    const q=angle+turnCircle*i/n,d=turnCircle/n;
    line(x+r*Math.cos(q+d*gap),y+r*Math.sin(q+d*gap),x+r*Math.cos(q+d*(1-gap)),y+r*Math.sin(q+d*(1-gap)),ink,width);
  }
}
function vfxChips(x,y,u,reach,ink,count,angle=0){
  if(u<0 || u>=1 || !motionLevel())return;
  const n=motionLevel()===2?count:Math.ceil(count*.55);
  for(let i=0;i<n;i++){
    const q=angle+i*2.39996,dx=Math.cos(q),dy=Math.sin(q);
    const d=.14+reach*(.52+(i*3%7)*.08)*(1-(1-u)**2),l=(1-u)*(.11+i%4*.065);
    const a=x+d*dx,b=y+d*dy*.83+u*u*.43;
    pixelLine(a,b,a+dx*l,b+dy*l,i%3?ink:'#fff3ba',i%3===1?3:2);
  }
}
function vfxGlow(x,y,r,ink,amount){
  if(motionLevel()<2 || amount<=0 || r<=0)return;
  ctx.save();ctx.globalAlpha*=amount;
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ink);g.addColorStop(1,ink+'00');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function drawFallenParts(b,u){
  const {x,y,kind}=b,armor=kind==='plate',elite=kind==='elite',bee=kind==='swarm';
  const q=clampUnit((u-(armor?.23:0))/(armor?.77:1));
  if(kind==='collapse'){
    vfxRing(x,y,.76*(1-clampUnit(u*1.65))+.035,'#e0baff',8,u*2);
    if(u>.48)dial(x,y,(u-.48)*2.3,'#8fdaff');
    mirrorGem(x,y,.21*(1-u),'#fffaff');return;
  }
  if(armor || elite){
    for(const s of [-1,1]){
      const d=.24+u*.82;
      pixelLine(x+s*d,y-.27+u*u*.55,x+s*(d+.22),y+.07+u*u*.42,'#594d70',7);
      pixelLine(x+s*d,y-.27+u*u*.55,x+s*(d+.22),y+.07+u*u*.42,'#adcbda',3);
    }
  }
  const reach=bee?.8:elite?1.5:1.06;
  vfxChips(x,y,q,reach,bee?'#ffbf64':'#b6d8e3',bee?7:11,x*y);
  if(q<.54)vfxStar(x,y,.52*(1-q/.54),'#ffbe74',q);
  if(elite && u>.33){
    const v=(u-.33)/.67;
    vfxChips(x+.18,y-.24,v,1.75,'#ffe386',16);
    dial(x+.18,y-.24,.16+v*1.46,'#ffbd69');
    if(v<.46)vfxStar(x+.18,y-.24,.87*(1-v/.46),'#fff1ac',.5);
  }
}
function drawBlastCore(x,y,r,u,ink){
  const q=1-(1-u)**3;
  vfxGlow(x,y,r,ink,.48*(1-u));
  vfxRing(x,y,Math.max(.06,r*q),ink,12,.13,.09,.085*(1-u)+.025);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,d=r*q*.48,w=r*.26*(1-u);
    const cx=x+d*Math.cos(a),cy=y+d*Math.sin(a);
    ctx.fillStyle=i%2?ink:'#ffe8ae';
    ctx.fillRect(snap(cx-w*.5),snap(cy-w*.5),w,w);
  }
  vfxChips(x,y,u,r,ink,18);
  if(u<.55)vfxStar(x,y,r*.47*(1-u/.55),'#fffad7',.2);
}
function drawDeckScars(now){
  if(!motionLevel())return;
  for(const b of battleVfx.bursts){
    if(b.end<=now || !['blast','slam','elite','counter'].includes(b.kind))continue;
    const u=(now-b.at)/(b.end-b.at);
    ctx.save();ctx.globalAlpha=.65*(1-u);
    for(let i=0;i<7;i++){
      const q=i*2.4,r=.48+.11*(i%4);
      pixelLine(b.x,b.y,b.x+Math.cos(q)*r,b.y+Math.sin(q)*r*.55,'#231526',4);
    }
    ctx.restore();
  }
}
// Draw the safety boundary with stripes clipped to the real damage radius.
function drawBlastTimer(e,remaining,radius){
  const {x,y}=e,k=clampUnit(1-remaining),level=motionLevel();
  ctx.save();ctx.beginPath();ctx.arc(x,y,radius,0,turnCircle);ctx.clip();
  ctx.fillStyle='rgba(252,61,60,'+(.055+.1*k)+')';ctx.fill();
  for(let d=-radius*3;d<radius;d+=.39)line(x+d,y+radius,x+d+radius*2,y-radius,'#ff716839',.074);
  ctx.restore();
  const r=level?.22+k*.25:.28;
  vfxRing(x,y,r+.11,'#ff6047',6,level?-k*2:0);
  mirrorGem(x,y,r,'#ff6434');
  vfxStar(x,y,r*(level?.68+.25*Math.sin(k*k*26):.7),'#ffefa6');
}
function drawArrowCharge(arrow){
  if(arrow.state!=='out' || !Number.isFinite(arrow.heading))return;
  const {x,y,heading:h}=arrow,power=outboundPowered(arrow);
  const ticks=has(0)?arrow.chain?.size??0:0;
  if(!power && !ticks)return;
  const dx=Math.cos(h),dy=Math.sin(h),r=motionLevel()?1.05:.35;
  for(const s of [-1,1]){
    const a=x-dy*s*.125,b=y+dx*s*.125;
    if(power)pixelLine(a,b,a-r*dx,b-r*dy,'#64caff',2);
    else for(let i=0;i<ticks;i++){
      const d=.22+i*.17;
      pixelLine(a-d*dx,b-d*dy,a-(d+.11)*dx,b-(d+.11)*dy,'#79cfff',2);
    }
  }
}
function drawSeal(e,r){
  const x=e.x+r*.74,y=e.y-r*.73;
  mirrorGem(x,y,.185,'#d378ff');
  if(motionLevel())vfxRing(x,y,.218,'#efbfff',4,Math.PI/2,.18,.04);
}

// Read the positions captured at the event. Only effects anchored to the pilot follow movement.
const foregroundBursts=new Set(['split','duet','beat','turn','seal','chain','cut','cable','ice','legend','block','jet','slam']);
function drawBattleBursts(now,front=false){
  const level=motionLevel();
  for(const b of battleVfx.bursts){
    if(now>=b.end || now<b.at || foregroundBursts.has(b.kind)!==front)continue;
    const {kind,x,y}=b,u=level?(now-b.at)/(b.end-b.at):.3,d=1-(1-u)**2;
    ctx.save();
    ctx.globalAlpha=Math.min(1,(1-u)*2.4);
    switch(kind){
      case 'scrap':case 'swarm':case 'plate':case 'collapse':case 'elite':
        drawFallenParts(b,u);break;
      case 'slam':case 'counter':case 'blast':{
        const ink=kind==='counter'?'#61ffda':kind==='slam'?'#ffbc70':'#ff673c';
        const v=level?(now-b.at)/.43:.35;
        if(v<1){
          ctx.globalAlpha=1-v*v;
          if(kind==='slam')dial(x,y,b.radius,ink);
          drawBlastCore(x,y,b.radius,v,ink);
          if(b.success)for(const s of [-1,1])pixelLine(x,y+.15,x+s*.6,y-.27,'#89ffcf',3);
        }
        break;
      }
      case 'boost':
        vfxChips(x,y,u,1.25,'#69cbff',8,b.heading);break;
      case 'split':case 'legend':
        vfxGlow(x,y,1.42,'#ffb32e',.48*(1-u));
        vfxStar(x,y,.24+(1-u)*.73,'#ffd452',kind==='split'?0:.38);
        vfxChips(x,y,u,1.22,'#ffe078',8,.4);break;
      case 'beat':
        vfxRing(x,y,.21+.88*d,'#ffdb67',9,.3,.2);
        for(let i=0;i<3;i++)mirrorGem(x+(i-1)*.2,y-.64-d*.16,.093,'#ffe896');
        break;
      case 'turn':
        signalArc(x,y,.55+.24*d,-.52,4.43,'#79daff',2);
        pixelLine(x+.52,y-.32,x+.36,y-.59,'#dcfbff',3);break;
      case 'chain':
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,l=.26+1.25*d,r=l+(i%2?.16:-.06);
          pixelLine(x+r*Math.cos(a),y+r*Math.sin(a),x+(l+(i%2?-.06:.16))*Math.cos(a+Math.PI/6),
            y+(l+(i%2?-.06:.16))*Math.sin(a+Math.PI/6),'#7bddff',2);
        }
        break;
      case 'seal':case 'duet':
        vfxRing(x,y,.09+.62*(1-u)**2,'#d57aff',4,0,.04,.08);
        if(kind==='duet')vfxRing(x,y,.16+d*.72,'#75caff',4,.78,.14);
        if(u>.25)vfxChips(x,y,(u-.25)/.75,1.12,'#db96ff',9);
        break;
      case 'ice':
        line(x,y,b.tx,b.ty,'#9edfff99',.105);
        mirrorGem(x+(b.tx-x)*d,y+(b.ty-y)*d,.18,'#cbfcff');break;
      case 'cut':
        for(const s of [-1,1]){
          const r=.08+d*.33;
          pixelLine(x+r*s,y-r*s,x+(.94+r)*s,y-(.42+r)*s,'#73ffdb',3);
          pixelLine(x+r*s,y-r*s,x+(r+.12)*s,y-(r-.13)*s,'#f3ffcc',2);
        }
        vfxChips(x,y,u,.9,'#97ffdf',7);break;
      case 'shield':case 'block':{
        const r=kind==='shield'?.94-.3*d:.65+.6*d;
        const at=kind==='shield'?p:b;
        vfxRing(at.x,at.y,r,'#8effde',6,Math.PI/6,.04,.09);
        if(kind==='block')vfxChips(x,y,u,1.12,'#64ffd0',12);break;
      }
      case 'minor':vfxRing(x,y,.22+.47*d,b.ink,4,u);break;
      case 'relic':drawRelicBurst(b,u);break;
      case 'jet':case 'melee':case 'cable':drawWeaponBurst(b,u);break;
    }
    ctx.restore();
  }
}

// Read the active rig and its real firing schedule. A cancelled fan never gets a muzzle flash.
function drawCraneShadow(target,locked,drop){
  const fall=drop?ramp(t,drop.at,drop.at+craneFall):0;
  const size=.6+.46*(motionLevel()?fall:0),ink=locked?'#ff856f':'#ffc27b';
  ctx.save();ctx.translate(target.x,target.y);
  ctx.fillStyle='#160f26b5';ctx.fillRect(-size*.5,-size*.38,size,size*.76);
  for(const sign of [-1,1]){
    const x=sign*size*.5;
    pixelLine(x,-size*.38,x,size*.38,ink,2);
    if(locked)for(let i=-1;i<=1;i++){
      const y=i*.42;pixelLine(sign*.98,y,sign*.76,y+.13,ink,2);
      pixelLine(sign*.76,y+.13,sign*.98,y+.26,ink,2);
    }
  }
  ctx.restore();
}
function drawWeaponBurst(b,u){
  const {x,y,kind,angle}=b;
  if(kind==='cable'){
    for(const s of [-1,1]){
      const dx=s*(.1+.47*u),dy=-.4+u*s*.39;
      pixelLine(x,y+dy,x+dx,y+dy-.21,'#a1ffdc',3);
      pixelLine(x+dx,y+dy-.21,x+dx*1.4,y+dy-.12,'#f8f6ce',2);
    }
    vfxChips(x,y-.4,u,1.04,'#9affdd',10);return;
  }
  if(!Number.isFinite(angle))return;
  if(kind==='melee'){
    const d=.8+.62*u;
    signalArc(x,y,d,angle-.98,angle+.98,'#ffbd74',3);
    signalArc(x,y,d+.12,angle-.56,angle+.56,'#fff0b2',2);return;
  }
  const len=1.23+.46*(1-u);
  for(let i=0;i<b.count;i++){
    const offset=i-(b.count-1)/2;
    if(Math.abs(offset)<b.centerGap)continue;
    const q=angle+offset*b.spread,dx=Math.cos(q),dy=Math.sin(q);
    const s=.46+.46*u;
    line(x+dx*s,y+dy*s,x+dx*len,y+dy*len,'#ff9148',.104);
    pixelLine(x+dx*s,y+dy*s,x+dx*(len-.11),y+dy*(len-.11),'#fff6c5',2);
  }
}
function drawCranePorts(e){
  if(e.shieldUntil>t || !e.rig || bossRulesVersion<14)return;
  const u=t-e.rig.start,stopped=e.rig.suppressed;
  const lead=craneFanAt-u;
  if(!stopped && (lead>.8 || lead<-.29))return;
  const aim=stopped?Math.PI/2:lead<0?e.angle:Math.atan2(p.y-e.y,p.x-e.x);
  for(let i=-2;i<=2;i++){
    const k=clampUnit((1-lead/.8-(i+2)*.1)/.6);
    const a=aim+i*craneFanSpread,dx=Math.cos(a),dy=Math.sin(a);
    const r=1.09+(motionLevel() && !stopped?.14*k-(lead<0?.22*clampUnit(1+lead/.29):0):0);
    const x=e.x+r*dx,y=e.y+r*dy;
    pixelLine(x-dx*.21,y-dy*.21,x,y,'#291f37',6);
    pixelLine(x-dx*.21,y-dy*.21,x,y,stopped || !k?'#587685':k>.7?'#fff6be':'#ff9757',3);
    if(k>0 && !stopped && lead>0 && motionLevel()){
      pixelLine(x+dx*.05,y+dy*.05,x+dx*(.12+k*.26),y+dy*(.12+k*.26),'#ffb661',2);
    }
  }
  if(stopped){
    const x=e.x,y=e.y-.73;
    pixelLine(x-.19,y,x-.05,y+.14,'#82ffc1',3);
    pixelLine(x-.05,y+.14,x+.24,y-.17,'#82ffc1',3);
  }
}
function drawBossPower(e,r){
  const stage=Math.max(e.phase??1,m.sortie?.stage??1);
  const transition=bossTransitionAt===null?1:clampUnit((t-bossTransitionAt)/.95);
  const moving=motionLevel(),{x,y}=e;
  if(stage>1){
    const q=moving?transition:1;
    const hot=stage>=3?'#ff704d':'#ffb655';
    const extend=.19*r*(1-(1-clampUnit(q*1.65))**3);
    ctx.save();
    for(const s of [-1,1]){
      const cx=x+s*(r*.65+extend),cy=y-.12*r;
      // Two sliding vent covers remain open after the armour blows off.
      pixelLine(cx-s*.12,cy+.23,cx+s*.05,cy-.24,'#261e39',8);
      pixelLine(cx-s*.12,cy+.23,cx+s*.05,cy-.24,'#937f82',5);
      for(let i=0;i<Math.min(stage,4);i++){
        const dy=cy+.17-i*.113;
        pixelLine(cx-s*.14+s*i*.038,dy,cx+s*.015+s*i*.038,dy-.03,hot,2);
      }
      if(q<1){
        ctx.save();ctx.globalAlpha=1-q;
        const out=s*(r*.73+q*1.04);
        pixelLine(x+out,y-.45+q*q,x+out+s*.26,y+.03+q*q,'#b6cad4',6);
        for(let j=0;j<5;j++){
          const u=clampUnit(q*1.48-j*.09);
          if(!u)continue;
          const sx=cx+s*(.23+u*.72),sy=cy-u*(.36+j*.19);
          line(sx,sy,sx+s*u*.27,sy-u*.18,'#c6eceb9e',.06+j*.023);
        }
        ctx.restore();
      }
    }
    if(q<1){
      vfxChips(x,y,q,r+1.26,hot,16);
      vfxGlow(x,y,r*1.54,hot,.38*(1-q));
      vfxRing(x,y,(r+.07)*(.62+.42*q),hot,10,q,.28,.047);
    }
    ctx.restore();
  }
  if(e.type===craneBoss)drawCranePorts(e);
  if(e.charge && Number.isFinite(e.angle) && Number.isFinite(e.until)){
    const q=chargeProgress(e,t),cx=x+Math.cos(e.angle)*r*.76,cy=y+Math.sin(e.angle)*r*.76;
    vfxGlow(cx,cy,.7,'#ff9224',.58*q);
    vfxRing(cx,cy,.16+(moving?.24*(1-q):0),'#ffbe76',5,moving?q:0);
    mirrorGem(cx,cy,.08+.1*q,'#ffe48e');
  }
}
function drawVictoryField(progress){
  const leader=boss && boss.hp<=0;
  const u=progress??clampUnit(1-clearTimeLeft/(leader?bossClearTime:clearSlowMotion));
  ctx.save();ctx.globalAlpha=(1-u)**2;
  for(const b of shots)enemyBolt(b);
  ctx.restore();
  if(!motionLevel())return;
  if(leader){
    for(let i=0;i<3;i++){
      const v=(u-i*.21)/.58;
      if(v<0 || v>=1)continue;
      const x=boss.x+[-.62,.59,0][i],y=boss.y+[-.25,.12,-.02][i];
      ctx.save();ctx.globalAlpha=1-v;
      drawBlastCore(x,y,i===2?1.78:1.05,v,i===2?'#8bffda':'#ffaf5c');
      ctx.restore();
    }
  }else{
    for(const s of [-1,1]){
      const x=8+s*(1+u*6.9);
      pixelLine(x-.33,9.69,x+.33,9.69,'#82ffce',3);
      pixelLine(x-.14,9.58,x+.14,9.58,'#d0fff5',2);
    }
  }
}

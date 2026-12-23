// Keep predictions conservative. An uncertain future chain, another arrow, a
// mark explosion, a vulnerable frame or the next pillar never promises a kill.
function returnPower(arrow,crush=false,lineBonus=false){
  return (arrowProfile().recallDamage+level(15)+Math.floor((arrow.energy??0)/2)+
    (crush?2:0)+(lineBonus?3:0))*(has(20)?2:1);
}
function returnCue(enemy,arrow){
  if(!preferences.hints || training || arrow.state==='back' || has(18) || enemy.hp<=0 || enemy.ward ||
    enemy.shieldUntil>t || enemy.resonanceShield>0 || enemy.prism || enemy.pillar || enemy.part || tetherProtected(enemy))return '';
  if(enemy.boss || enemy.type===8){
    return enemy.breach>t || enemy.type===regentType?'breach':'';
  }
  // The guard can still turn before contact. Allow its full frontal reduction.
  const damage=returnPower(arrow,false,has(moduleEffects.silentLine) && arrow.piercedCount>=2);
  return Math.max(1,damage-Number(enemy.type===4))>=enemy.hp?'finish':'';
}
function drawReturnCue(spot,r,cue){
  if(!cue)return;
  const color=cue==='finish'?'#ffea96':'#ff8791';
  // Brackets on the sides keep health bars, telegraphs and the target centre clear.
  for(const sign of [-1,1]){
    for(const dy of [-.13,.13]){
      const x=spot.x+sign*(r+.08),tip=spot.x+sign*(r+.25);
      pixelLine(tip,spot.y+dy,x,spot.y,'#211728',4);
      pixelLine(tip,spot.y+dy,x,spot.y,color,2);
    }
  }
}
function returnContactFeedback(arrow,enemy){
  arrow.passes=(arrow.passes??0)+1;
  if(arrow.laidTrace && arrow.passes===2)extendTrace();
  if(bossRulesVersion>=27 && m.sortie)evolutionPierce(arrow,enemy);
  precisionBreak(enemy,arrow);
  if(arrow.deliberate && arrow.passes===2){
    if(bossRulesVersion>=27 && !a.traced){a.traced=true;practiceRefit('trace');}
    traceFinale(enemy);precisionReturn();
  }
  if(enemy.hp<=0)arrow.finishes=(arrow.finishes??0)+1;
  const multi=enemy.hp<=0 && arrow.finishes>=2;
  if(arrow.passes>=2)sound.pierce(arrow.passes,multi);
  if(!multi)return;
  if(arrow.finishes===3 && p.hp>1)spotlight('一箭三穿',enemy);
  if(bossRulesVersion>=7 && arrow.finishes===2)hitstopRemaining=Math.max(hitstopRemaining,.025);
  const kind=arrow===twinArrow?'twinFinish':'returnFinish';
  fx=fx.filter(item=>item.kind!==kind);
  fx.push({kind,x:enemy.x,y:Math.max(1.1,enemy.y-.6),msg:'回程 '+arrow.finishes+' 连杀',end:t+.55});
}
// One precise return per volley. A catch is a separate timing action.
const sweepLesson='双穿成功 · 松手让回程穿过两名敌人，第二名额外受伤。';
const returnFields=['returnDamage','returnKills','sweeps','closeReturns'];
function validReturnStats(row){
  return validCloseBonus(row.closeBonus,row.closeReturns,row.returnDamage??0,row.returnKills??0) &&
    returnFields.every(key=>row[key]===undefined || (Number.isFinite(row[key]) && row[key]>=0 &&
    row[key]<=1e9 && (key==='returnDamage' || Number.isInteger(row[key]))));
}
function returnReport(row){
  const hits='主动回程直伤 '+(row.returnDamage??0)+' · 击破 '+(row.returnKills??0)+
    (row.closeReturns?' · 近身加伤 '+row.closeReturns+' 次'+(row.closeBonus?
      '（有效 '+row.closeBonus.hits+' 次，多扣 '+row.closeBonus.damage+'，当次击破 '+row.closeBonus.kills+'）':''):'');
  return bossRulesVersion>=11 && !row.sweeps?hits:hits+' · 双穿加伤 '+(row.sweeps??0)+' 次';
}
function recordReturnStrike(before,after,second){
  if(bossRulesVersion<9 || training || before<=0 || before<=after)return;
  m.returnDamage=roundDamage((m.returnDamage??0)+before-Math.max(0,after));
  if(after<=0)m.returnKills=(m.returnKills??0)+1;
  if(!second)return;
  m.sweeps=(m.sweeps??0)+1;
  if(preferences.hints && discover('lesson/sweep')){
    m.lessonUntil=t+3.2;
    navigationHint.textContent=sweepLesson;
    noteUnlock('主动双穿 · 回程第二名敌人额外受伤');
  }
}
function precisionReturn(){
  if(bossRulesVersion<8 || training || a.precise)return;
  a.precise=true;
  if(archiveEnabled && !sparring && bossRulesVersion>=10)voyageStats.precise=(voyageStats.precise??0)+1;
  const streak=m.precision=Math.min(3,(m.precision??0)+1);
  fx.push({x:p.x,y:Math.max(.9,p.y-.75),msg:['','精准收箭','精准二连','精准三连'][streak],end:t+.54});
  sound.play('precision'+streak);
}
function grazeShot(shot,distance){
  if(bossRulesVersion<8 || training || shot.reflected || shot.graze==='done')return;
  if(distance<.68){
    // An invulnerable pass or a projectile born next to the player earns nothing.
    if(t<inv || !shot.graze)shot.graze='done';
    else shot.graze='near';
  }else if(shot.graze==='near'){
    shot.graze='done';
    if(t<inv || t<(m.grazeReady??0) || p.hp<=0)return;
    const arrow=[a,twinArrow].find(f=>f && (f.state==='out' || f.state==='wait') && f.energy<maxEnergy);
    if(!arrow)return;
    arrow.energy++;m.grazeReady=t+1.2;
    fx.push({x:p.x,y:Math.max(.8,p.y-.5),msg:'擦身 · 频能 +1',end:t+.5});
    sound.play('graze');
  }else shot.graze='far';
}
function spotlight(message,at){
  if(bossRulesVersion<8 || training)return;
  fx=fx.filter(f=>f.kind!=='highlight');
  fx.push({kind:'highlight',x:Math.min(13,Math.max(3,at.x)),y:Math.max(1.25,at.y-.92),msg:message,end:t+.75});
}
function perfectReturnCut(enemy,arrow,byReturn){
  if(bossRulesVersion<7 || !byReturn || arrow.state!=='back' || !arrow.deliberate || a.lastBeat ||
     !(enemy.until>t && enemy.until-t<=.15+1e-9) || !(arrow.energy<maxEnergy))return false;
  a.lastBeat=true;
  arrow.energy++;
  sound.play('lastBeat');
  return true;
}
function wakeAccent(arrow){
  if(arrow.state==='back' && arrow.finishes>=2)return 4;
  const chord=arrow.resonant?(resonanceUntil>t?3:catchStreak):0;
  if(bossRulesVersion<11 || arrow.state!=='out')return chord;
  // Brighten the existing trail as the volley grows, retaining the resonance glint.
  const chain=arrow.hops>=10?3:arrow.hops>=5?2:arrow.hops>=3 && has(0)?1:0;
  return Math.max(chord,chain);
}

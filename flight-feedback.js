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
  if(enemy.hp<=0)arrow.finishes=(arrow.finishes??0)+1;
  const multi=enemy.hp<=0 && arrow.finishes>=2;
  if(arrow.passes>=2)sound.pierce(arrow.passes,multi);
  if(!multi)return;
  if(bossRulesVersion>=7 && arrow.finishes===2)hitstopRemaining=Math.max(hitstopRemaining,.025);
  const kind=arrow===twinArrow?'twinFinish':'returnFinish';
  fx=fx.filter(item=>item.kind!==kind);
  fx.push({kind,x:enemy.x,y:Math.max(1.1,enemy.y-.6),msg:'回程 '+arrow.finishes+' 连杀',end:t+.55});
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
  if(!arrow.resonant)return 0;
  return resonanceUntil>t?3:catchStreak;
}

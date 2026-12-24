// 7 × 7 pixel masks use the game's module badges, with a separate quality palette.
const relicGlyphs={
  compass:[8,62,71,93,113,62,8],jets:[3,7,14,60,116,40,80],repair:[28,54,107,65,107,54,28],
  cell:[28,62,71,93,113,34,62],memory:[8,28,54,107,54,28,8],purse:[54,28,62,107,93,107,62],
  gear:[42,127,99,73,99,127,42],parts:[6,9,9,54,72,72,48],
  mute:[8,42,107,107,42,8,62],gravity:[65,34,20,8,20,34,65],listen:[28,34,93,85,5,10,12],
  bypass:[54,65,73,20,73,65,54],wheel:[30,33,73,85,73,66,60],salvage:[99,85,73,8,73,65,62],
  club:[62,65,127,65,89,65,62],prism:[8,20,20,42,42,93,127],
  sand:[127,34,20,8,20,62,127],ember:[8,12,22,51,107,119,54],
  echo:[0,54,73,85,73,54,0],dice:[62,65,99,73,99,65,62],
  blade:[9,11,78,127,57,104,72],hive:[28,34,93,85,93,34,28],
  track:[36,54,27,9,27,54,36],mirror:[28,54,101,75,83,54,28]
};
const relicTints={普通:'#7aedd7',稀有:'#c397ff',传说:'#ffbf50',首领:'#ff829c'};
function showLootNotice(message,ink,id){
  if(!arenaElement || training || sparring || phase==='menu')return;
  const host=arenaElement.parentElement;
  const visible=host.querySelectorAll('.loot-notice');
  if(visible.length>=2)visible[0].remove();
  const badge=document.createElement('div');
  badge.className='loot-notice';badge.style.color=ink;
  if(id)badge.append(relicIcon(id));
  badge.append(message);host.append(badge);
  if(motionLevel() && badge.animate){
    badge.animate([{opacity:0,scale:id?'.74':'.94',translate:'0 9px'},{opacity:1,scale:'1',translate:'0 0',offset:.19},
      {opacity:1,offset:.78},{opacity:0,translate:'0 -6px'}],{duration:id?1450:960,fill:'forwards'}).onfinish=()=>badge.remove();
  }else setTimeout(()=>badge.remove(),1000);
}
function relicIcon(id){
  const grade=relicCatalog[id][1];
  const icon=pixelBadge(relicGlyphs[id],['#fff5cc',relicTints[grade]],grade==='普通'?'common':grade==='稀有'?'rare':'legendary');
  icon.dataset.relic=id;
  return icon;
}
function relicStatus(id,kit,r){
  if(id==='ember' && kit.spent)return '耗尽';
  if(id==='repair')return kit.repair+'/4';
  if(id==='dice' && kit.diceAt===sector || id==='gear' && kit.gearAt===sector)return '本区已用';
  if(!r)return '';
  if(id==='blade')return r.perfect%5+'/5';
  if(id==='wheel')return r.wheel?'就绪':catchStreak%3+'/3';
  if(id==='track' || id==='mute')return m.active%3+'/3';
  if(id==='echo')return m.active%5+'/5';
  if(id==='hive')return r.nextShot?Math.ceil(8-t)+'s':'本战已用';
  if(id==='sand' || id==='jets')return r[id]>t?Math.ceil(r[id]-t)+'s':id==='sand' && r.sand?'本战已用':'';
  if(['listen','prism','salvage','gravity','mirror'].includes(id) && r[id] || id==='cell' && !r.charged)return '本战已用';
  return '';
}
function updateRelicStrip(){
  const strip=document.getElementById('relic-strip');
  if(!strip)return;
  const kit=relicKit();
  strip.hidden=!kit?.slots.length || !['play','hub'].includes(phase);
  if(strip.hidden)return;
  const stamp=kit.slots.join('/');
  if(strip.dataset.kit!==stamp){
    strip.dataset.kit=stamp;
    strip.replaceChildren();
    for(let i=0;i<relicLimit;i++){
      const id=kit.slots[i],unit=document.createElement('span');
      if(id){
        unit.style.setProperty('--relic',relicTints[relicCatalog[id][1]]);
        unit.append(relicIcon(id),document.createElement('small'));
      }
      strip.append(unit);
    }
  }
  const r=phase==='play'?m.sortie?.relic:null;
  kit.slots.forEach((id,i)=>{
    const unit=strip.children[i],value=relicStatus(id,kit,r);
    const state=t-r?.flash[id]<(id==='ember'?.82:.5)?'lit':value==='耗尽'?'spent':
      value.endsWith('已用')?'dim':value==='就绪'?'lit':'';
    if(unit.dataset.state!==state)unit.dataset.state=state;
    if(unit.dataset.value!==value){
      unit.dataset.value=value;
      unit.lastElementChild.textContent=value.endsWith('已用')?'':value==='耗尽'?'×':value==='就绪'?'✦':value;
      unit.setAttribute('aria-label',relicCatalog[id][0]+' '+value);
    }
  });
}
function appendRelicRack(host){
  const kit=relicKit();
  if(!kit)return;
  host.append(reportNode('h3','','被动遗物 · '+kit.slots.length+'/'+relicLimit+'　自动生效'));
  const rack=reportNode('div','loadout-rack');
  for(const id of kit.slots){
    const [name,grade,detail]=relicCatalog[id],item=reportNode('section','loadout-pair');
    const state=relicStatus(id,kit,doorway?null:m.sortie?.relic);
    item.style.borderColor=relicTints[grade];item.append(relicIcon(id),reportNode('strong','',name+' · '+grade),
      reportNode('p','',detail),reportNode('small','',state));
    rack.append(item);
  }
  if(!kit.slots.length)rack.append(reportNode('p','loadout-note','商店、事件、维修舱和首领战可获得遗物。满槽后可选择替换或放弃。'));
  host.append(rack);
}

function runRelicChecks(){
  let checks=0;
  const verify=(ok,name)=>{
    if(!ok)throw Error(name+' · '+[seed,sector,n,phase,t].join('/'));
    checks++;
  };
  const save=()=>{
    draw();verify(writeVoyage(),'保存');
    const slot=readVoyage();
    verify(slot.state==='ready' && restoreVoyage(slot),'读档 '+slot.state);
    return JSON.parse(slot.raw);
  };
  const button=sel=>instruments.panel.querySelector(sel);
  const list=()=>[...instruments.panel.querySelectorAll('button')];
  const pick=k=>button('button[data-relic="'+k+'"]');
  const sail=(ids,build=[],arrow='标准')=>{
    newRun(3,undefined,0,true,28);
    voyageArrow=arrow;owned=[...build];
    for(const id of ids)verify(equipRelic(id),'装配 '+id);
    enterNode(chart.start);
    t=Math.max(t,es[0].spawn);
    verify(m.sortie?.relic && !has(63),'出航无护盾');
  };
  const used=id=>relicKit().uses[id]??0;
  verify(relicKeys.length===24 && ['普通','稀有','传说','首领'].map(k=>relicKeys.filter(id=>relicCatalog[id][1]===k).length).join()==='8,8,4,4','品质分布');
  for(const id of relicKeys)verify(relicIcon(id).dataset.relic===id,'图标 '+id);
  verify(relicCosts.size===relicKeys.length && relicKeys.every(id=>{
    const [name,grade]=relicCatalog[id];
    return relicCosts.get(name)===(relicPrices[grade]??0);
  }),'导入与商店使用相同名称和原价');
  boardTimingTrial(3,0,[21],27);
  verify(voyagePoolVersion===7 && !relicKit() && relicSurvey(),'旧版模块继续生效');save();
  sail(['compass','cell','memory','bypass','listen'],[3]);
  verify(relicSurvey() && !eligible(21) && [...movedToRelics].every(i=>!inPoolVersion(i,8)),'移出旧模块，保留探路');
  verify(chainFieldState({spawn:0},5.3)==='open' && chainFieldState({spawn:0},6)==='warning','断链延长和预警');
  const data=save();
  for(const change of [kit=>kit.slots.push('jets'),kit=>kit.slots[1]=kit.slots[0],kit=>kit.slots[0]='invalid',kit=>kit.spent=true,kit=>kit.repair=4]){
    const bad=structuredClone(data);change(bad.rewardHistory.relics);
    verify(!validVoyage(bad),'拒绝错误背包');
  }
  verify(!equipRelic('gear') && !equipRelic('memory','cell'),'满槽不自动替换，同名不叠加');
  const target=es[0];t=Math.max(t,target.spawn);markEnemy(target);
  verify(target.knot===t+8,'标记持续时间');
  Object.assign(target,{charge:true,interruptible:true,immune:0});
  tickRelics();verify(!target.charge && used('listen')===1,'自动打断');
  launch();verify(a.energy===3 && !m.sortie.relic.charged,'启动电容');
  sail(['ember','jets','sand']);
  inv=0;p.hp=2;hurt();
  verify(p.hp===1 && relicSpeed()===1.4 && m.sortie.relic.sand===t+4,'受伤触发加速和沙漏');
  inv=0;hurt();verify(p.hp===2 && m.hurt===2 && used('ember')===1 && used('sand')===1,'复活仍记伤');
  save();p.hp=1;inv=0;hurt();verify(p.hp===0 && !equipRelic('ember'),'复活次数跨存档');
  sail(['repair','purse','gravity','salvage','parts']);
  setHealth(2);
  for(let i=0;i<3;i++)relicClear();
  save();relicClear();verify(health===3 && relicKit().repair===0,'四次胜利修复');
  const coins=crystals;
  for(let i=0;i<2;i++)relicDefeat({...es[0],elite:'加固'});
  verify(p.hp===4 && crystals===coins+4 && used('gravity')===1 && used('salvage')===1,'首杀和精英奖励');
  sail(['track','mute','echo','wheel','prism'],[0],'双生');
  catchStreak=3;relicPerfect();catchStreak=0;
  m.active=2;launch();recall(true);
  verify(m.active===3 && a.wideRelic && a.returnRadius===2*recallRadius() && used('track')===1 && relicSpeed()===1.3,'双箭按一组计数和加宽');
  save();
  shots=Array.from({length:6},(_,i)=>({...regionalPoint(a),reflected:i===0}));
  relicSweep(regionalPoint(a),a);relicSweep(regionalPoint(a),twinArrow);
  verify(shots.length===2 && shots[0].reflected && used('mute')===1,'共享消弹上限并保留反弹');
  relicReturn({...regionalPoint(a),hp:1},a,2,true);verify(shots.length===1 && used('prism')===1,'双穿清弹');
  m.active=5;relicRecall([a,twinArrow]);
  verify(a.relicEcho && twinArrow.relicEcho && used('echo')===1,'双箭共享残影计数');
  sail(['hive','blade','mirror']);
  for(let i=0;i<5;i++)relicPerfect();
  relicFinale(p);relicFinale(p);save();
  verify(used('blade')===1 && used('mirror')===1,'完美接箭与终极镜像');
  for(t=1;t<=8;t++)tickRelics();
  verify(!m.sortie.relic.nextShot && !m.sortie.relic.reflection,'无人机和镜像结束');
  for(const area of [0,1,relaySector,2]){
    boardTimingTrial(3,null,[0,3,6],28,area,'标准',area?'fork':null);rewardHistory.prepClaimed=true;
    boss.hp=0;finish();save();
    const id=zoneRelic[area],before=crystals;
    verify(pick(id) && list().length===3,'专属、随机、晶币');
    const stale=list().at(-1);
    pick(id).click();stale.onclick();save();
    verify(hasRelic(id) && crystals===before && pendingReward.relicDone && button(area?'[data-evolution]':'[data-refit]'),'领取一次后接续改装或进化');
  }
  sail(['gear','dice'],[0,3]);crystals=0;
  for(const e of es)e.hp=0;
  finish();save();
  verify(pendingReward.options.length===4 && used('dice')===1,'四选一续档');
  const reroll=button('[data-reward-action="reroll"]')??list().find(b=>b.textContent.includes('重抽'));
  verify(reroll && !reroll.disabled,'免费重抽可选');reroll.click();save();
  verify(used('gear')===1 && !freeGear() && offerModules('normal').length<=3,'每区一次重抽和额外候选');
  newRun(3,undefined,0,true,28);
  const market=chart.nodes.find(node=>node.type==='shop'),path=chartRoutes(chart).find(ids=>ids.includes(market.id));
  route=path.slice(0,path.indexOf(market.id));crystals=45;owned=[0,3];setHealth(3);
  for(const k of ['memory','club','jets','cell','gear'])equipRelic(k);
  enterNode(market.id);save();
  const item=button('button[data-relic]').dataset.relic,balance=crystals,price=relicDiscount(relicPrices[relicCatalog[item][1]]);
  button('.shop-tabs [value="relics"]').click();
  verify(button('.shop-rack').children.length===5 && button('.shop-rack [data-relic="memory"]'),'商店展示现有遗物槽位');
  pick(item).click();list().at(-1).click();
  verify(button('.shop-tabs :checked').value==='relics','取消替换后仍在遗物区');
  verify(crystals===balance && !hasRelic(item) && !pendingReward.memberUsed,'取消替换不扣款');
  pick(item).click();pick('memory').click();
  verify(!button('.shop-rack [data-relic="memory"]') && button('.shop-relics .shop-empty') && button('.shop-tabs :checked').value==='relics','完成换装后更新槽位和售罄提示');save();
  verify(crystals===balance-price && hasRelic(item) && !hasRelic('memory') && pendingReward.memberUsed && !button('button[data-relic]'),'替换确认、折扣、售罄');
  const shelf=marketShelf(pendingReward);
  list()[shelf.findIndex(row=>eligible(row.id))].click();save();
  verify(stopGrowthUsed(pendingReward) && list().slice(0,shelf.length).every(b=>b.disabled),'每店限一件模块');
  verify(freePrepUpgrade(relaySector,12) && !freePrepUpgrade(relaySector,13) &&
    freePrepUpgrade(2,17) && !freePrepUpgrade(2,18) && freePrepUpgrade(2,18,7),'后期免费强化门槛与旧版兼容');
  const restock=list().find(b=>b.textContent.startsWith('重新进货'));
  restock.click();save();
  verify(stopGrowthUsed(pendingReward) && !button('button[data-relic]'),'补货不重置模块和遗物购买次数');
  setHealth(2);grant(17);verify(health===2 && capacity()===8,'加压服仅提升上限');
  verify(!has(63) && moduleCatalog[63].quality==='legendary','护盾独立');
  for(const full of [false,true]){
    newRun(3,undefined,0,true,28);
    route=path.slice(0,path.indexOf(market.id));crystals=3;owned=[0,3];setHealth(2);
    for(const k of full?['club','cell','gear','purse','parts']:['club'])equipRelic(k);
    enterNode(market.id);save();
    const first=shopTestAction('heal');
    verify(first && tryShopHeal() && health===4 && !crystals && used('club')===1,'会员仅剩三晶币可修理');
    first.click();save();
    verify(!tryShopHeal() && !shopTestAction('heal') && health===4 && !crystals && used('club')===1,'修理不可重复扣费');
  }
  newRun(35,undefined,0,true,28);
  const shop=chart.nodes.find(node=>node.type==='shop');
  const trip=chartRoutes(chart).find(ids=>ids.includes(shop.id));
  route=trip.slice(0,trip.indexOf(shop.id));owned=[0,18];crystals=25;
  enterNode(shop.id);save();
  verify(pick('sand') && relicDraw('shop',1,false)[0]==='ember','长线冲突过滤有独立复现种子');
  shopTestAction('scrapped').click();
  list().find(b=>b.textContent.startsWith('拆卸「失真 · 长线')).click();save();
  verify(!has(18) && pick('sand') && !pick('ember'),'拆卸长线和读档均保留首次展示的遗物');
  for(let key=0;key<40;key++){
    newRun(key,undefined,0,true,28);
    const dock=chart.nodes.find(node=>node.type==='repair');
    if(!dock)continue;
    equipRelic('parts');setHealth(1);
    const path=chartRoutes(chart).find(ids=>ids.includes(dock.id));
    route=path.slice(0,path.indexOf(dock.id));enterNode(dock.id);save();
    verify(button('button[data-relic]') && !list().some(b=>b.textContent.includes('强化模块')),'维修舱可选遗物');
    list()[0].click();verify(health===5 && used('parts')===1,'备用零件提高维修量');
    break;
  }
  verify(used('parts')===1,'找到维修舱');
  return checks+' 项通过 · 24 件遗物、战斗、购买、替换、跨区奖励和读档';
}

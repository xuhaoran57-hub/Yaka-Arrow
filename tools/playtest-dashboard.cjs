// Standalone report. Uploaded text is escaped and never executed.
function dashboard(reports){
  const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  reports=[...reports].sort((a,b)=>a.build==='未标版本'?1:b.build==='未标版本'?-1:b.build.localeCompare(a.build,'en',{numeric:true}));
  const sections=reports.map(({build,report},i)=>{
    const lines=report.split('\n');
    const charts=pattern=>lines.filter(s=>pattern.test(s)).map(s=>{
      const match=s.match(/^(.*?) (\d+)\/(\d+)（([^）]+)）(.*)$/);
      if(!match)return '';
      const [,title,n,d,ratio,note]=match;
      const width=Number(d)?Math.min(100,100*n/d):0;
      return '<article><span>'+esc(title)+'</span><b>'+esc(ratio)+'</b><div><i style="width:'+width+'%"></i></div><small>'+n+' / '+d+esc(note)+'</small></article>';
    }).join('');
    const overview=charts(/^(实际出航人数|到达第 3 局|首次引导训练|第 3 局起主动收箭|战败后 30|次日回访|外环首领首次|选门有依据|完整通关 |首次完整通关后)/);
    const actions=charts(/^(操作明细覆盖|主动收箭有效命中|第 3 局起有效命中|双穿几何机会|双穿提示|提示松手后双穿)/);
    const notes=lines.filter(s=>/^(航次未结算|按人统计|主动回程贡献|观察截止)/.test(s)).map(s=>'<p>'+esc(s)+'</p>').join('');
    const styles=lines.filter(s=>s.startsWith('终极 · ')).map(s=>{
      const [,name,...values]=s.split(' · ');
      return '<article><strong>'+esc(name)+'</strong>'+values.map(v=>'<small>'+esc(v)+'</small>').join('')+'</article>';
    }).join('');
    const refits=charts(/^(免费改装(展示|领取|首战触发|前两战触发)|内核首战已(强化|觉醒)) /);
    const timing=lines.find(line=>line.startsWith('免费改装首次触发'));
    const impact=charts(/^(商店改装打开|商店打开后购买|改装有效触发|安装首战产生收益|航程中曾强化|航程中曾觉醒) /);
    const paragraphs=pattern=>lines.filter(s=>pattern.test(s)).map(s=>'<p>'+esc(s)+'</p>').join('');
    const gains=paragraphs(/^(成长 · |改装收益 · |改装首次收益 · |改装加伤 · |觉醒记录 · |中继站首领入战 · |入战未觉醒去向 · |战斗节奏 · |进化触发 · |进化贡献 · )/);
    const relics=paragraphs(/^(遗物 · |遗物选择 · |通关中位（|模块减量 · |模块变化 · )/);
    const first=paragraphs(/^(首战对照|旧版首战) · /),locks=paragraphs(/^定点反击 · /);
    const duration=paragraphs(/^(航次用时|战斗用时|任务用时|分区战斗) · /);
    const regions=paragraphs(/^(区域编队|区域词缀|终局守卫) · /);
    const core=paragraphs(/^(内核(超载精英|近身)?|双发齐射) · /);
    const tactics=paragraphs(/^(航次去向|探路|近身收箭|近身收益|后期整备|整备明细|断链|超载协同|首领交锋|首领反制|实战触发|抵达人数|战败来源) · /);
    const groups=[['航程改装明细',/^(免费选项 · |改装 · )/],['选牌和构筑',/^(模块 · |通关主频段 · )/],['特殊门和消费',/^(特殊门 · |留货 · |晶币消费)/],['战败复盘','战败 · ']];
    const extras=groups.map(([title,test])=>{
      const rows=lines.filter(line=>typeof test==='string'?line.startsWith(test):test.test(line));
      return rows.length?'<details><summary>'+title+' · '+rows.length+'</summary><pre>'+esc(rows.join('\n'))+'</pre></details>':'';
    }).join('');
    return '<section id="v'+i+'"><h2>'+esc(build)+'</h2><p>'+esc(lines.slice(0,2).join('　'))+'</p><main>'+overview+'</main>'+
      (duration?'<h3>航程时长</h3><p>前台时间含选门、选牌和整备。通关与战败分开统计，战斗中位数只统计完整路线。</p>'+duration:'')+
      '<h3>主动收箭与双穿</h3>'+notes+'<main>'+actions+'</main>'+
      (relics?'<h3>遗物选择与模块减量</h3><p>只统计已查看且有可选项的决定。未打开的货架、余额不足和待选项不进入领取率。首领专属选择率包含选择晶币的航次。</p>'+relics:'')+
      (refits?'<h3>航程改装与构筑成长</h3><main>'+refits+'</main><p>'+esc(timing??'')+'。触发率按领取后已结算且有明细的首战、前两战分别统计。内核只统计首战已结算且记录改装进度的航次，已强化包含觉醒。</p>':'')+
      (first?'<h3>安装后首战对照</h3><p>同一改装按来源分组。只取安装后的第一战，独立触发和加伤命中都计入。实际扣血或消弹才算收益。缺明细、来源未明和未结算不进入分母。</p>'+first:'')+
      (locks?'<h3>首领定点反击</h3><p>每次锁定只计一个首次结果。后续反击单列，累计扣血含首次与后续反击。</p>'+locks:'')+
      (tactics?'<h3>航次进度与战斗反制</h3><p>按同版玩家遇到同一首领的顺序分首遇和再战。长战与速杀比例只计胜局。门前时间含走向舱门的游戏时间。近身额外扣血已包含在回程伤害内。整备按离舱且账本完整的记录统计，满血优先于余额不足，旧记录缺首次展示时不计入可买比例。</p>'+tactics:'')+
      (regions?'<h3>区域敌人与终局分岔</h3><p>进入率只计已经选择的门。胜场、无伤通关与用时只计已结算战斗。同一场可以同时计入编队和词缀。</p>'+regions:'')+
      (core?'<h3>内核交锋与超载精英</h3><p>双发齐射的两枚弹算一次出招。整场受击包含其他攻击，齐射直接扣血只统计带弹丸明细的已开火战斗。未结算只表示最后记录的位置，不计入胜负。首次出招均值只计成功出招的战斗。超载选择率只计已选择的分岔。</p>'+core:'')+
      (impact || gains?'<h3>改装实际收益与成长时间</h3><main>'+impact+'</main>'+gains+
        '<p>第三跳和叠印加伤单列，分母为同批战斗的敌人总扣血。加伤已经包含在原命中中，不重复相加。</p>'+
        '<p>改装造成直伤或消弹即计一次有效触发，多目标和延迟伤害去重。直伤占比以有明细的战斗总扣血为分母，终极单列。成长比例只看已结算且有完整记录的改装航次，首次时点含仍在进行的航次。</p>':'')+
      (styles?'<h3>终极流派</h3><p>获得改装或无声折线即解锁。首次有效终极要求实际扣血，舱位从 1 数起，时间从出航累计战斗秒数。解锁后触发与伤害比例只计已结算且明细完整的航次。</p><main>'+styles+'</main>':'')+
      '<h3>训练与首领练习</h3><main>'+charts(/^(首训步骤|练习击破|练习后同首领|抵达外环首领前)/)+'</main>'+extras+
      '<details><summary>完整报告与样本范围</summary><pre>'+esc(report)+'</pre></details></section>';
  });
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>哨箭 · 试玩观察</title><style>body{margin:auto;max-width:1080px;padding:4vw;background:#101728;color:#ecf6ff;font:16px/1.6 system-ui}h1,h2{margin:0}a{color:#a4efd9;display:inline-block;margin-right:1em}section{margin:32px auto}p,small{color:#b3c1de}main{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(228px,100%),1fr))}article,details{padding:16px;border:1px solid #394764;background:#1b263c;border-radius:10px}article b{display:block;font-size:26px;color:#fddd9a}article div{margin:8px 0;background:#0f192b}i{display:block;height:6px;background:#73e5c3}details{margin-top:12px}summary{cursor:pointer}pre{font:14px/1.9 system-ui;white-space:pre-wrap;overflow-wrap:anywhere}</style>'+
    '<style>h3{margin:28px 0 12px}article small{display:block}article strong{color:#a4efd9}article{overflow-wrap:anywhere}nav{display:flex;flex-wrap:wrap}</style>'+
    '<h1>哨箭 · 试玩观察</h1><p>按开局版本分组，按试玩者与航次去重。未满观察期单列。旧记录以可用字段为准。</p><nav>'+
    reports.map(({build},i)=>'<a href="#v'+i+'">'+esc(build)+'</a>').join('')+'</nav>'+sections.join('')+'</html>';
}
module.exports={dashboard};

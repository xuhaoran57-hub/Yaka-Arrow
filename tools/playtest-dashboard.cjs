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
    const groups=[['选牌和构筑',/^(模块 · |通关主频段 · )/],['特殊门和消费',/^(特殊门 · |改装 · |留货 · |晶币消费)/],['战败复盘','战败 · ']];
    const extras=groups.map(([title,test])=>{
      const rows=lines.filter(line=>typeof test==='string'?line.startsWith(test):test.test(line));
      return rows.length?'<details><summary>'+title+' · '+rows.length+'</summary><pre>'+esc(rows.join('\n'))+'</pre></details>':'';
    }).join('');
    return '<section id="v'+i+'"><h2>'+esc(build)+'</h2><p>'+esc(lines.slice(0,2).join('　'))+'</p><main>'+overview+'</main>'+
      '<h3>主动收箭与双穿</h3>'+notes+'<main>'+actions+'</main>'+
      (styles?'<h3>终极流派</h3><p>成型舱位按实际航程从 1 数起。触发与伤害比例仅计已结算、成型位置已知且后续战斗明细完整的航次。累计值取所有有明细的已结束战斗。</p><main>'+styles+'</main>':'')+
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

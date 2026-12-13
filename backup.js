// Independent checkpoint transfer. The wallet, journal, settings and player ID stay local.
const voyageBackup=(()=>{
  const limit=2*1024*1024,format='whistle-arrow-checkpoint-1';
  const recoveryKey=voyageKey+'.previous';
  let candidate=null,request=0;
  const status=$('#backup-status'),apply=$('#backup-apply');
  function checksum(raw){
    let hash=2166136261;
    for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619);
    return (hash>>>0).toString(16);
  }
  function encode(raw){
    return JSON.stringify({format,mode:progressPrefix,build:trialBuild,checksum:checksum(progressPrefix+raw),raw});
  }
  function decode(text){
    const file=JSON.parse(text);
    if(file?.format!==format || file.mode!==progressPrefix || typeof file.raw!=='string' ||
      file.raw.length>limit || checksum(file.mode+file.raw)!==file.checksum)throw Error('文件损坏或游戏模式不同。');
    const data=JSON.parse(file.raw,(k,v)=>{
      if(['__proto__','prototype','constructor'].includes(k))throw Error('存档字段无效。');
      return v;
    });
    if(!validVoyage(data))throw Error('此航次不能在当前版本恢复。');
    const id=data.voyageId??('v2-'+data.seed+'-'+data.savedAt),account=readMeta()??meta;
    if(id===account.lastPaid || account.journal.some(item=>item.id===id) || localStorage.getItem(progressPrefix+'settled.'+id))
      throw Error('这趟航次已经结算。');
    return {data,raw:file.raw};
  }
  function install(text,baseline){
    const {raw}=decode(text);
    if(localStorage.getItem(voyageKey)!==baseline)throw Error('存档已更新，请重新预览。');
    if(raw===baseline)throw Error('当前已是这份存档。');
    if(baseline!==null)localStorage.setItem(recoveryKey,baseline);
    localStorage.setItem(voyageKey,raw);
  }
  function reset(){
    request++;candidate=null;
    if(!status)return;
    status.textContent='';apply.hidden=true;
    $('#backup-panel').hidden=fromPause;
    $('#backup-export').disabled=readVoyage().state!=='ready';
    try{$('#backup-undo').hidden=!localStorage.getItem(recoveryKey);}catch{$('#backup-undo').hidden=true;}
  }
  function issue(error){
    status.textContent=error instanceof SyntaxError?'文件格式不正确。':error instanceof DOMException?
      '浏览器无法读写备份，请检查可用空间和权限。':error.message;
  }
  async function preview(file){
    reset();const token=request;
    try{
      const baseline=localStorage.getItem(voyageKey);
      if(file && file.size>limit)throw Error('文件超过 2 MiB，请选择航次备份。');
      const text=file?await file.text():encode(localStorage.getItem(recoveryKey));
      if(token!==request)return;
      const {data}=decode(text);
      status.textContent=placeName(data)+' · '+voyageProgress(data)+' · '+new Date(data.savedAt).toLocaleString('zh-CN')+
        (baseline===null?'。':'。恢复后原存档可从「上一份」找回。');
      candidate={text,baseline};apply.hidden=false;
    }catch(error){if(token===request)issue(error);}
  }
  if(status){
    $('#backup-export').onclick=()=>{
      const slot=readVoyage();
      if(slot.state!=='ready'){reset();return;}
      const text=encode(slot.raw);
      if(new Blob([text]).size>limit){status.textContent='本次备份超过 2 MiB，无法作为航次文件恢复。';return;}
      downloadReportText('哨箭-航次备份-'+slot.data.seed+'.json',text);
    };
    $('#backup-import').onclick=()=>$('#backup-file').click();
    $('#backup-file').onchange=event=>{
      const file=event.target.files[0];event.target.value='';
      if(file)return preview(file);
    };
    $('#backup-undo').onclick=()=>preview(null);
    apply.onclick=()=>{
      if(!candidate || phase!=='menu' || fromPause)return;
      try{
        install(candidate.text,candidate.baseline);
        reset();refreshHome();status.textContent='已恢复。返回主菜单选择「继续航次」。';
      }catch(error){reset();issue(error);}
    };
  }
  return {reset,encode,decode,install};
})();

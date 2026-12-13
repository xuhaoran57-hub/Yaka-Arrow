// Split UTF-8 bytes, not characters. Only the final acknowledgement commits an export.
async function sendTrialChunks(text,closing,post){
  const file=new Blob([text]),limit=512*1024,count=Math.ceil(file.size/limit);
  if(count>16)throw Object.assign(Error('export too large'),{status:413});
  const transfer=count>1?newLocalId():null;
  for(let i=0;i<count;i++){
    const headers=transfer?{'Content-Type':'application/octet-stream','X-Playtest-Transfer':transfer,
      'X-Playtest-Part':String(i),'X-Playtest-Count':String(count)}:{'Content-Type':'application/json'};
    const response=await post({headers,body:transfer?file.slice(i*limit,(i+1)*limit):text,keepalive:closing && file.size<60000});
    if(response.headers.get('X-Playtest-Collector')!=='1' ||
      !(i<count-1?response.status===202:[200,204].includes(response.status))){
      throw Object.assign(Error('export rejected'),{status:response.status});
    }
  }
  return true;
}

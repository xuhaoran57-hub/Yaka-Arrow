// Collects online random-playtest exports behind the game's web server.
// Usage: PLAYTEST_DIR=<folder> PORT=3901 node tools/playtest-collector.cjs
// Each player keeps the newest cumulative export as <playerId>.json, ready for summarize-playtests.cjs.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {parseSample}=require('./summarize-playtests.cjs');

// Browser ids come from newLocalId(): four unsigned 32-bit numbers. They also name the stored file.
const playerPattern=/^\d{1,10}(?:-\d{1,10}){3}$/;

function createCollector({dir,maxBytes=1<<20,maxPlayers=1000,perWindow=600,windowMs=600000}){
  fs.mkdirSync(dir,{recursive:true});
  const hits=new Map(),pending=new Map();
  function expire(now){
    for(const [key,row] of pending)if(now-row.at>120000)pending.delete(key);
  }
  const sweep=setInterval(()=>{
    const now=Date.now();
    expire(now);
    for(const [ip,row] of hits)if(now-row.start>windowMs)hits.delete(ip);
  },Math.min(windowMs,60000));
  sweep.unref();
  function limited(ip){
    const now=Date.now(),row=hits.get(ip);
    if(!row || now-row.start>windowMs){hits.set(ip,{start:now,count:1});return false;}
    return ++row.count>perWindow;
  }
  function store(sample){
    const file=path.join(dir,sample.playerId+'.json');
    let previous=null;
    try{previous=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}
    // A closing tab can deliver an older copy late. The newest cumulative export wins.
    if(previous?.exportedAt>sample.exportedAt)return 200;
    // A replay of the same snapshot cannot restart the observation window.
    if(previous?.exportedAt===sample.exportedAt && previous.collectedAt!=null)sample.collectedAt=previous.collectedAt;
    if(previous===null && fs.readdirSync(dir).filter(name=>name.endsWith('.json')).length>=maxPlayers)return 507;
    fs.writeFileSync(file+'.tmp',JSON.stringify(sample,null,2));
    fs.renameSync(file+'.tmp',file);
    return 204;
  }
  const server=http.createServer((req,res)=>{
    const reply=status=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end();};
    if(req.url.split('?')[0]!=='/api/playtest')return reply(404);
    res.setHeader('X-Playtest-Collector','1');
    res.setHeader('X-Playtest-Schema','2026-12-15.3');
    if(req.method==='HEAD')return reply(204);
    if(req.method!=='POST')return reply(405);
    // Only the local reverse proxy can reach this port. It reports the real client address.
    const ip=String(req.headers['x-forwarded-for']??req.socket.remoteAddress??'').split(',')[0].trim();
    if(limited(ip))return reply(429);
    const chunks=[];
    let size=0;
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size<=maxBytes)chunks.push(chunk);
    });
    req.on('error',()=>{});
    req.on('end',()=>{
      if(size>maxBytes)return reply(413);
      let bytes=Buffer.concat(chunks);
      const id=req.headers['x-playtest-transfer'],part=req.headers['x-playtest-part'],count=req.headers['x-playtest-count'];
      if(id!==undefined || part!==undefined || count!==undefined){
        if(!playerPattern.test(id) || !/^(?:0|[1-9]|1[0-5])$/.test(part) ||
          !/^(?:[2-9]|1[0-6])$/.test(count) || +part>=+count || !size)return reply(400);
        if(size>524288)return reply(413);
        const key=ip+'|'+id,now=Date.now();
        expire(now);
        if(part==='0'){
          if(!pending.has(key) && pending.size>=8)return reply(429);
          pending.set(key,{pieces:[],count,at:now});
        }
        const row=pending.get(key);
        if(!row || row.count!==count || row.pieces.length!==+part)return reply(409);
        row.pieces.push(bytes);
        if(row.pieces.length<+count)return reply(202);
        pending.delete(key);
        bytes=Buffer.concat(row.pieces);
      }
      let sample;
      try{
        sample=JSON.parse(bytes.toString('utf8'));
        if(sample?.format!=='whistle-arrow-random-v2' || !playerPattern.test(sample.playerId))throw Error('format');
        // Mark server-observed snapshots independently of the device clock.
        sample.collectedAt=Date.now();
        parseSample(sample);
      }catch{return reply(400);}
      try{reply(store(sample));}
      catch(error){console.error('保存试玩 JSON 失败：'+error.message);reply(500);}
    });
  });
  server.requestTimeout=30000;
  server.on('close',()=>clearInterval(sweep));
  return server;
}

if(require.main===module){
  const dir=process.env.PLAYTEST_DIR || path.join(process.cwd(),'playtests');
  const port=Number(process.env.PORT || 3901),host=process.env.HOST || '127.0.0.1';
  createCollector({dir}).listen(port,host,()=>console.log('收集随机试玩 JSON：http://'+host+':'+port+'/api/playtest → '+dir));
}
module.exports={createCollector};

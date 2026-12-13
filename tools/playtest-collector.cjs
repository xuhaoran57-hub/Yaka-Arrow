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
  const hits=new Map();
  const sweep=setInterval(()=>{
    const now=Date.now();
    for(const [ip,row] of hits)if(now-row.start>windowMs)hits.delete(ip);
  },windowMs);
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
    res.setHeader('X-Playtest-Schema','2026-12-13.1');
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
      let sample;
      try{
        sample=JSON.parse(Buffer.concat(chunks).toString('utf8'));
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

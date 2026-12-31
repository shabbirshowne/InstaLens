'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {randomBytes}=require('node:crypto');
const core=require('./large-core.js')();
if(isMainThread)process.umask(0o077);
function open(file){
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA cache_size=-8192; PRAGMA temp_store=FILE');
    const r=db.prepare('SELECT stats FROM meta').get();
    if(!r?.stats)throw Error('Incomplete import. Finish the build first.');
    const {Followers:f,Following:g,Friends:m}=JSON.parse(r.stats);
    if(![f,g,m].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=50000000)||m>Math.min(f,g))throw Error('Invalid counts.');
    return {db,followers:{length:f},following:{length:g},mutuals:m};
  }catch(e){db.close();throw e}
}
function load(manifest){
  const items=JSON.parse(fs.readFileSync(manifest,'utf8'));
  if(!Array.isArray(items)||items.length<2||items.length>90)throw Error('Choose 2–90 completed databases.');
  const dates=new Set(),files=new Set();
  return items.map(({date,file})=>{
    const timestamp=Date.parse(date+'T00:00:00Z');
    if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==date||dates.has(timestamp))throw Error('Use unique YYYY-MM-DD dates.');
    dates.add(timestamp);
    file=fs.realpathSync(path.resolve(path.dirname(manifest),file));
    const stat=fs.statSync(file,{bigint:true});
    const key=stat.ino?stat.dev+'-'+stat.ino:file;
    if(files.has(key))throw Error('Repeated database. Choose a separate export for each date.');
    files.add(key);
    const {db,...stats}=open(file);db.close();
    return {file,timestamp,...stats};
  }).sort((a,b)=>a.timestamp-b.timestamp);
}
function checkSpace(root){
  const s=fs.statfsSync(root);
  if(s.bavail*s.bsize<Math.max(2*1024**3,s.blocks*s.bsize*.05)+256*1024**2)throw Error('Low disk space. Comparison stopped. Source files are unchanged.');
}
function createStore(manifest,root,progress=()=>{}){
  const snapshots=load(manifest);
  const history=snapshots.map(({file,...summary})=>summary);
  let pair=null;
  function discard(){
    if(!pair)return;
    const old=pair;pair=null;
    for(const f of old.files){fs.closeSync(f.fd);fs.unlinkSync(f.path)}
  }
  function compare(a,b){
    if(pair?.a===a&&pair.b===b)return;
    discard();checkSpace(root);
    const files=[],connections=[];
    try{
      const cursor=item=>{
        const {db}=open(item.file);connections.push(db);
        const stmt=db.prepare('SELECT name,kind FROM people ORDER BY name');
        stmt.setReturnArrays(true);
        const iter=stmt.iterate();
        return ()=>iter.next().value;
      };
      const flush=f=>{
        let sent=0;
        while(sent<f.used){
          const bytes=fs.writeSync(f.fd,f.buffer,sent,f.used-sent);
          if(!bytes)throw Error('Disk write failed.');
          sent+=bytes;
        }
        f.used=0;
      };
      for(let i=0;i<6;i++){
        const p=path.join(root,'group-'+i);
        files.push({path:p,fd:fs.openSync(p,'wx+',0o600),count:0,used:0,buffer:Buffer.alloc(30*8192)});
      }
      core.merge(cursor(a),cursor(b),(k,r)=>{
        const f=files[k];
        if(!/^[a-z0-9._]{1,30}$/.test(r[0]))throw Error('Invalid archive name');
        f.buffer.fill(0,f.used,f.used+30);
        f.buffer.write(r[0],f.used,30,'ascii');
        f.used+=30;f.count++;
        if(f.used===f.buffer.length)flush(f);
      },n=>{checkSpace(root);if(n%1000000===0)progress(n)});
      for(const f of files)flush(f);
      const c=files.map(f=>f.count);
      if(c[0]-c[1]!==b.followers.length-a.followers.length||c[2]-c[3]!==b.following.length-a.following.length||c[4]-c[5]!==b.mutuals-a.mutuals)throw Error('Inconsistent comparison. Rebuild the input databases.');
      pair={a,b,files};
    }catch(e){
      for(const f of files){fs.closeSync(f.fd);fs.unlinkSync(f.path)}
      throw e;
    }finally{for(const db of connections)db.close()}
  }
  function request(req){
    const {op,from,to,group,name}=req;
    if(op==='list')return history;
    const a=snapshots.find(h=>h.timestamp===from),b=snapshots.find(h=>h.timestamp===to);
    if(!a||!b||from>=to)throw Error('Invalid selection.');
    if(op==='timeline'){
      if(!/^[a-z0-9._]{1,30}$/.test(name))throw Error('Invalid name.');
      return snapshots.filter(h=>h.timestamp>=from&&h.timestamp<=to).map(({file,timestamp})=>{
        const {db}=open(file);
        try{return {timestamp,status:core.status[db.prepare('SELECT kind FROM people WHERE name=?').get(name)?.kind||0]}}
        finally{db.close()}
      });
    }
    if(op!=='compare'&&op!=='page')throw Error('Read only.');
    compare(a,b);
    if(op==='compare')return pair.files.map(f=>f.count);
    if(!Number.isInteger(group)||group<0||group>=6)throw Error('Invalid category.');
    const file=pair.files[group],buf=Buffer.alloc(30);
    return core.page(file.count,i=>{
      if(fs.readSync(file.fd,buf,0,30,30*i)!==30)throw Error('Incomplete comparison file.');
      return buf.toString('ascii').replace(/\0+$/,'');
    },req);
  }
  return {request,discard};
}
module.exports={createStore,load};
if(!isMainThread&&workerData?.analytics){
  const store=createStore(workerData.manifest,workerData.root,n=>parentPort.postMessage({progress:n}));
  parentPort.on('message',({id,req})=>{
    try{parentPort.postMessage({id,value:store.request(req)})}
    catch(e){parentPort.postMessage({id,error:e.message})}
  });
}

function serve(manifest){
  const inputs=load(manifest);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'instalens-'));
  process.on('exit',()=>fs.rmSync(root,{recursive:true,force:true}));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>process.exit());
  const worker=new Worker(__filename,{workerData:{analytics:true,manifest,root},resourceLimits:{maxOldGenerationSizeMb:192}});
  const route='/'+randomBytes(24).toString('hex');
  const pending=new Map();
  let id=0,progress=0,failed=false;
  worker.on('message',msg=>{
    if(msg.progress)return progress=msg.progress;
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
    progress=0;
  });
  worker.on('error',()=>console.error('Analytics worker stopped.'));
  worker.on('exit',()=>{
    failed=true;
    for(const send of pending.values())send({error:'Worker stopped. Restart Disk Mode.'});
    pending.clear();
  });
  const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
  const html='<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>InstaLens · Disk Analytics</title><style>body{background:#f6f7fc;padding:1vw}'+read('analytics.css')+'</style><header class="ia"><section class="box"><strong>InstaLens · Device &amp; Storage Check</strong><p id="health"></p><small>Free memory changes over time. Close unused apps if memory is tight. Keep this terminal open. Press Ctrl+C to stop and clear temporary files.</small></section></header><main class="ia"></main><script>'+require('./analytics.cjs').series.toString()+'\n'+read('large-ui.js')+'\n'+read('disk-client.js')+'</script>';
  const size=inputs.reduce((sum,i)=>sum+fs.statSync(i.file).size,0);
  const scratch=inputs.map(i=>30*(i.followers.length+i.following.length+i.mutuals)).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b);
  const server=require('node:http').createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port||req.url.split('?')[0]!==route){res.writeHead(404);return res.end()}
    const params=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);
    if(!params.op){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
    res.setHeader('Content-Type','application/json');
    const send=data=>res.end(JSON.stringify(data));
    if(params.op==='health'){
      const s=fs.statfsSync(root);
      return send({value:{ram:os.totalmem(),free:os.freemem(),space:s.bavail*s.bsize,reserve:Math.max(2*1024**3,s.blocks*s.bsize*.05)+256*1024**2,size,scratch,progress}});
    }
    if(failed||pending.size>=6)return send({error:failed?'Restart Disk Mode.':'Busy. Try again shortly.'});
    for(const key of ['from','to','group','offset'])params[key]=Number(params[key]);
    pending.set(++id,send);
    worker.postMessage({id,req:params});
  });
  server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+route));
}
if(isMainThread&&require.main===module)serve(process.argv[2]);

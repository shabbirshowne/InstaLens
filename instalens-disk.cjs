#!/usr/bin/env node
'use strict';
// Local archive mode. Requires Node.js 24+ with node:sqlite.
const fs=require('node:fs'), path=require('node:path'), {DatabaseSync}=require('node:sqlite');
const {Readable}=require('node:stream');
const {randomBytes}=require('node:crypto');
const [mode,database,folder,...args]=process.argv.slice(2);
const categories=['Followers','Following','Friends','Fans','Not Following Back'];
const flags=[[1,3],[2,3],[3],[1],[2]];
process.umask(0o077);
// Stream array entries. Parse wrapper fields separately so their order does not matter.
async function readEntries(file,key,accept){
  const reader=file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let phase='root',wrapped=false,found=false,field='',token='',quoted=false,escaped=false,depth=0;
  const bad=()=>{throw Error('Invalid JSON structure.')};
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      for(let i=0;i<value.length;i++){
        const ch=value[i];
        if(phase==='entry'||phase==='metadata'||phase==='name'){
          if(phase==='metadata'&&!quoted&&!depth&&(ch===','||ch==='}')){
            JSON.parse(token);token='';phase='after';i--;continue;
          }
          if(token.length>=1048576)throw Error('JSON entry or metadata field exceeds 1 Mi characters.');
          token+=ch;
          if(quoted){
            if(escaped)escaped=false;
            else if(ch==='\\')escaped=true;
            else if(ch==='"'){
              quoted=false;
              if(phase==='name'){field=JSON.parse(token);token='';phase='colon'}
            }
          }else if(ch==='"')quoted=true;
          else if(ch==='{'||ch==='[')depth++;
          else if(ch==='}'||ch===']'){
            if(--depth<0)bad();
            if(phase==='entry'&&depth===0){
              accept(JSON.parse(token));token='';phase='comma';
            }
          }
          continue;
        }
        if(/[ \t\r\n]/.test(ch))continue;
        if(phase==='root'&&ch==='{'){wrapped=true;phase='key'}
        else if(phase==='key'&&ch==='"'){phase='name';token=ch;quoted=true}
        else if(phase==='colon'&&ch===':')phase='value';
        else if(phase==='value'&&field!==key){phase='metadata';i--}
        else if((phase==='root'||phase==='value')&&ch==='['&&!found){found=true;phase='first'}
        else if(ch===']'&&(phase==='first'||phase==='comma'))phase=wrapped?'after':'done';
        else if(ch==='}'&&phase==='after'&&found)phase='done';
        else if(ch===','&&phase==='after')phase='key';
        else if(ch===','&&phase==='comma')phase='next';
        else if(ch==='{'&&(phase==='first'||phase==='next')){recordStart()}
        else bad();
      }
    }
    if(phase!=='done')throw Error('Incomplete JSON file.');
  }finally{await reader.cancel().catch(()=>{});}
  function recordStart(){token='{';depth=1;phase='entry'}
}
function username(entry) {
  const item = entry?.string_list_data?.[0] || entry;
  let value = item?.value || entry?.title || entry?.username;
  if (!value && item?.href) {
    const match = String(item.href).match(/^https:\/\/(?:www\.)?instagram\.com\/(?:_u\/)?([\w.]+)\/?(?:[?#].*)?$/i);
    value = match?.[1];
  }
  if(typeof value !== 'string' || !/^@?[a-z0-9._]{1,30}$/i.test(value.trim()))
    throw Error('Invalid username in archive. Check the file format.');
  return value.trim().replace(/^@/,'').toLowerCase();
}
function inputs(dir){
  const files=fs.readdirSync(dir).filter(n=>/^followers(_[0-9]+)?\.json$/i.test(n));
  const part=n=>Number(n.match(/_(\d+)/)?.[1]||1);
  files.sort((a,b)=>part(a)-part(b));
  if(!files.length||files.some((n,i)=>part(n)!==i+1))throw Error('Missing or duplicate followers part.');
  return [...files,'following.json'].map(name=>{
    const file=path.resolve(dir,name),stat=fs.statSync(file);
    if(!stat.isFile())throw Error('Expected a file: '+name);
    return {file,bytes:stat.size,modified:stat.mtimeMs,bit:name==='following.json'?2:1};
  });
}
function requireSpace(){
  const stats=fs.statfsSync(path.dirname(path.resolve(database)));
  const free=stats.bavail*stats.bsize;
  const reserve=Math.max(2*1024**3,stats.blocks*stats.bsize*0.05);
  if(free<reserve+256*1024**2)throw Error('Low disk space. Free space and resume the same build before continuing.');
}
const MAX_ROWS = 50_000_000;
async function build(){
  requireSpace();
  const files=inputs(folder);
  const fresh=!fs.existsSync(database);
  if(fresh)fs.closeSync(fs.openSync(database,'wx',0o600));
  const db=new DatabaseSync(database);
  try{
    db.exec('PRAGMA cache_size=-65536; PRAGMA temp_store=FILE; PRAGMA trusted_schema=OFF;');
    if(fresh){
      db.exec('BEGIN; CREATE TABLE meta(manifest TEXT, part INTEGER, pos INTEGER, stats TEXT); CREATE TABLE people(name TEXT PRIMARY KEY, kind INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX category ON people(kind,name);');
      db.prepare('INSERT INTO meta VALUES(?,0,0,NULL)').run(JSON.stringify(files));
      db.exec('COMMIT');
    }
    const m=db.prepare('SELECT * FROM meta').get();
    if(m.manifest!==JSON.stringify(files))throw Error('Archive differs from the initial import. Choose a fresh database name.');
    if(m.stats){console.log(m.stats);return}
    let followerRows=m.part<files.length-1?0:null;
    if(followerRows!==null&&m.part>0){
      // Persist per-file row counts across interruptions, including duplicates.
      db.exec('CREATE TABLE IF NOT EXISTS part_counts(part INTEGER PRIMARY KEY, n INTEGER)');
      const saved=db.prepare('SELECT count(*) AS parts, coalesce(sum(n),0) AS n FROM part_counts WHERE part<?').get(m.part);
      if(saved.parts!==m.part)throw Error('Use a fresh database for an interrupted older build.');
      followerRows=saved.n;
    }
    db.exec('CREATE TABLE IF NOT EXISTS part_counts(part INTEGER PRIMARY KEY, n INTEGER)');
    const insert=db.prepare('INSERT INTO people VALUES(?,?) ON CONFLICT(name) DO UPDATE SET kind=kind | excluded.kind WHERE (kind & excluded.kind)=0');
    const checkpoint=db.prepare('UPDATE meta SET part=?,pos=?');
    for(let i=m.part;i<files.length;i++){
      const {file,bit}=files[i];
      let pos=0,skip=i===m.part?m.pos:0;
      console.log('Reading',path.basename(file));
      db.exec('BEGIN');
      await readEntries({stream:()=>Readable.toWeb(fs.createReadStream(file))},
        bit===1?'relationships_followers':'relationships_following',entry=>{
          pos++;
          if(pos+(bit===1?followerRows:0)>MAX_ROWS)throw Error('Disk Mode supports at most 50 million records per list, including duplicates.');
          if(pos<=skip)return;
          insert.run(username(entry),bit);
          if(pos%100000===0){
            checkpoint.run(i,pos);db.exec('COMMIT');requireSpace();db.exec('BEGIN');
            if(pos%1000000===0)console.log('Processed',pos);
          }
        });
      if(bit===1)followerRows+=pos;
      db.prepare('INSERT OR REPLACE INTO part_counts VALUES(?,?)').run(i,pos);
      checkpoint.run(i+1,0);db.exec('COMMIT');requireSpace();
    }
    console.log('Checking final totals…');

    const counts=[0,0,0,0];
    for(const r of db.prepare('SELECT kind,count(*) n FROM people GROUP BY kind').iterate())counts[r.kind]=r.n;
    const stats=Object.fromEntries(categories.map((k,i)=>[k,flags[i].reduce((a,b)=>a+counts[b],0)]));
    db.prepare('UPDATE meta SET stats=?').run(JSON.stringify(stats));
    console.log(stats);
  }finally{db.close()}
}
function read(){
  const db=new DatabaseSync(database,{readOnly:true});
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA cache_size=-32768');
  const stats=JSON.parse(db.prepare('SELECT stats FROM meta').get().stats);
  if(!stats)throw Error('Import incomplete. Resume with the same build command.');
  function page(tab=0,prefix='',after=''){
    if(!Number.isInteger(tab)||tab<0||tab>=flags.length||![prefix,after].every(s=>/^[a-z0-9._]{0,30}$/.test(s)))throw Error('Invalid query');
    const names=[];
    for(const k of flags[tab]){
      // Use one lower bound for a direct index seek, including near the end of a list.
      const next=after>=prefix;
      const query=db.prepare('SELECT name FROM people INDEXED BY category WHERE kind=? AND name'+(next?'>':'>=')+'? AND name<? ORDER BY name LIMIT 51');
      for(const row of query.iterate(k,next?after:prefix,prefix+'~'))names.push(row.name);
    }
    names.sort();
    return {stats,rows:names.slice(0,50),more:names.length>50};
  }
  if(mode==='page'){console.log(JSON.stringify(page(Number(folder||0),args[0],args[1])));db.close();return}
  const secret='/'+randomBytes(24).toString('hex')+'/';
  const server=require('node:http').createServer((req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port||!req.url.startsWith(secret)){
      res.writeHead(404);res.end();return
    }
    if(req.url===secret){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(viewer);return}
    try{
      const q=new URL(req.url,'http://127.0.0.1').searchParams;
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(page(Number(q.get('tab')),q.get('q')||'',q.get('after')||'')));
    }catch{res.writeHead(400);res.end()}
  });
  server.listen(0,'127.0.0.1',()=>console.log('Open locally in Brave: http://127.0.0.1:'+server.address().port+secret));
}
const viewer=`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>InstaLens · Disk archive</title>
<style>body{font:16px/1.5 system-ui;background:#f4f6fa;color:#17223a;margin:4vh auto;width:min(94%,960px)}main{background:white;padding:20px;border-radius:18px}button,input{font:inherit;border:1px solid #dae0eb;background:white;padding:9px;margin:4px;border-radius:10px}button{cursor:pointer}button.active{background:#5936ab;color:white}li{padding:8px;border-bottom:1px solid #eee}ul{list-style:none;padding:0;max-height:52vh;overflow:auto}small{color:#16634e}button:disabled{opacity:.55;cursor:default}input{max-width:95%}li{overflow-wrap:anywhere}h1{margin:6px 0 12px}nav{margin-bottom:12px}#count{display:block;margin:6px}ul{margin-top:4px}</style>
<main><small>OFFLINE ARCHIVE · READ ONLY</small><h1>InstaLens</h1><nav></nav><input placeholder="Username prefix" type=search aria-label="Username prefix"><button id="prev">Previous</button><button id="next">Next</button><button hidden id="retry">Retry</button><span role="status" id="count"></span><ul></ul><footer style="font-size:13px;color:#475569">InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.</footer></main>
<script>
const $=q=>document.querySelector(q);let tab=0,stack=[''],serial=0;
async function update(){
 const id=++serial;const q=$('input').value.trim().toLowerCase().replace(/^@/,'');
 const prev=$('#prev'),next=$('#next'),status=$('#count');
 prev.disabled=next.disabled=true;
 next.onclick=null;
 $('#retry').hidden=true;
 $('ul').replaceChildren();
 for(const [i,b] of Array.from($('nav').children).entries()){
   b.classList.toggle('active',tab===i);
   b.setAttribute('aria-pressed',String(tab===i));
 }
 if(!/^[a-z0-9._]{0,30}$/.test(q)){
   status.textContent='Use up to 30 letters, numbers, dots or underscores.';return
 }
 status.textContent='Loading…';
 let d;
 try{
   const r=await fetch('?'+new URLSearchParams({tab,q,after:stack.at(-1)}));
   if(!r.ok)throw Error();
   d=await r.json();
 }catch{
   if(id!==serial)return;
   status.textContent='Local archive unavailable. Check the viewer server or open its latest URL.';
   $('#retry').hidden=false;return
 }
 if(id!==serial)return;
 if(!$('nav').children.length)Object.entries(d.stats).forEach(([name,n],i)=>{
   const b=document.createElement('button');
   b.textContent=name+' · '+n.toLocaleString();
   b.classList.toggle('active',tab===i);
   b.setAttribute('aria-pressed',String(tab===i));
   b.onclick=()=>{tab=i;stack=[''];update()};
   $('nav').append(b);
 });
 $('ul').replaceChildren(...d.rows.map(name=>{const li=document.createElement('li');li.textContent='@'+name;return li}));
 $('ul').scrollTop=0;$('#count').textContent=d.rows.length?'Page '+stack.length:'No matches';
 $('#prev').disabled=stack.length===1;$('#next').disabled=!d.more;
 $('#next').onclick=()=>{stack.push(d.rows.at(-1));update()};
}
$('#prev').onclick=()=>{if(stack.length>1)stack.pop();update()};
$('#retry').onclick=update;
$('input').oninput=()=>{stack=[''];update()};update();
</script></html>`;
(async()=>{
 if(!database||!['build','page','view'].includes(mode))throw Error('Use build DATABASE FOLDER, view DATABASE, or page DATABASE [TAB PREFIX AFTER].');
 if(mode==='build')await build();else read();
})().catch(e=>{console.error(e.message);process.exitCode=1});

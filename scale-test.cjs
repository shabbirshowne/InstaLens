'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os'),path=require('node:path');
const core=require('./large-core.js')();
const source=fs.readFileSync(path.join(__dirname,'archive-history.js'),'utf8');
const handle=new Function(source.replace('192*1024**2','32')+';return archiveHistoryStore')()(core);
const save=(time,name)=>handle({op:'save',time},{followers:[name],following:[]});
save(1,'a');save(2,'b');
assert.throws(()=>save(2,'x'.repeat(30)),/full/);
const pair={from:1,to:2};
assert.deepEqual(handle({...pair,op:'compare'}),[1,1,0,0,0,0]);
assert.throws(()=>save(2,'a'),/Identical snapshot/);handle({op:'save',time:2,allowDuplicate:true},{followers:['a'],following:[]});
assert.deepEqual(handle({...pair,op:'compare'}),Array(6).fill(0));
assert.equal(handle({op:'remove',time:1}).length,1);
assert.equal(handle({op:'remove',time:null}).length,0);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'analytics-test-'));
const manifest=path.join(tmp,'history.json');
const {DatabaseSync}=require('node:sqlite');
const {createStore,load}=require('./disk-analytics.cjs');
try{
  const dates=[1,2].map(i=>({date:'2026-01-0'+i,file:i+'.sqlite'}));
  fs.writeFileSync(manifest,JSON.stringify(dates));
  assert.throws(()=>load(manifest));
  for(const {file} of dates){
    const db=new DatabaseSync(path.join(tmp,file));
    db.exec('CREATE TABLE people(name TEXT PRIMARY KEY,kind INTEGER);CREATE TABLE meta(stats TEXT)');
    db.prepare('INSERT INTO people VALUES(?,3)').run(file);
    db.prepare('INSERT INTO meta VALUES(?)').run(JSON.stringify({Followers:1,Following:1,Friends:1}));
    db.close();
  }
  const store=createStore(manifest,tmp);
  const req={op:'compare',from:Date.parse(dates[0].date),to:Date.parse(dates[1].date)};
  const stat=fs.statfsSync;
  try{
    fs.statfsSync=()=>({blocks:100,bsize:4096,bavail:1});
    assert.throws(()=>store.request(req),/Low disk/);
  }finally{fs.statfsSync=stat}
  assert.deepEqual(store.request(req),Array(6).fill(1));
  store.discard();
  assert.equal(fs.readdirSync(tmp).length,3);
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
console.log('PASS history quota, replacement, deletion, missing inputs, low disk, retry, cleanup');

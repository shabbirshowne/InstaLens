'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const live=read('instalens.js');
const {snapshot,retain,compactHistory,expandHistory,validate}=new Function(live.slice(live.indexOf('// Pure comparison'),live.indexOf('function series('))+';return {snapshot,retain,compactHistory,expandHistory,validate}')();
const rows=Array.from({length:10000},(_,i)=>({id:'123456789012345'+String(i).padStart(5,'0'),username:'person_'+String(i).padStart(23,'0')}));
let history=[];
for(let i=1;i<=2;i++)history=retain(history,snapshot('9',i,rows,rows));
assert.equal(history.length,2);
const encoded=JSON.stringify(history.map(compactHistory)),decoded=JSON.parse(encoded).map(expandHistory);
assert.deepEqual(decoded,history);
assert.equal(expandHistory(history[0]),history[0]);
assert.ok(decoded.every(x=>validate(x,'9')));
console.log('PASS 2 × 10,000 + 10,000 live rows, 30-character names, backward read, packed chars',encoded.length);
const {DatabaseSync}=require('node:sqlite'),{load}=require('./disk-analytics.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ilens-identity-'));
try{
 const db=new DatabaseSync(path.join(dir,'one.sqlite'));
 db.exec('CREATE TABLE meta(stats TEXT)');
 db.prepare('INSERT INTO meta VALUES(?)').run(JSON.stringify({Followers:2,Following:3,Friends:1}));db.close();
 fs.linkSync(path.join(dir,'one.sqlite'),path.join(dir,'alias.sqlite'));
 const manifest=path.join(dir,'dates.json');
 for(const file of ['one.sqlite','./one.sqlite','alias.sqlite']){
  fs.writeFileSync(manifest,JSON.stringify([{date:'2025-01-01',file:'one.sqlite'},{date:'2025-01-02',file}]));
  assert.throws(()=>load(manifest),/Repeated database/);
 }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log('PASS same database, relative alias and hard link rejected');
const viewer=read('InstaLens-Offline.html'),source=read('mode-guide.js')+read('archive-bridge.js').split('async function openProfile')[0];
const ui={account:{value:'test'}},requests=[],messages=[];
const run=new Function('navigator','$','request','confirm','status',source+'let busy=false,latest=null;'+viewer.slice(viewer.indexOf('function load(files'),viewer.indexOf('function unlock()'))+';return load')({deviceMemory:4},id=>ui[id]??={style:{},closest:()=>({})},v=>requests.push(v),()=>true,v=>messages.push(v));
run([{size:129*1048576}]);assert.equal(requests.length,0);assert.match(messages.at(-1),/low-memory/);
run([{size:33*1048576}]);assert.equal(requests.length,1);
console.log('PASS simulated 4 GiB preflight block and smaller import');

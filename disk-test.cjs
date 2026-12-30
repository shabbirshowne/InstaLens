'use strict';
// Small local fixtures. Test boundary logic with temporary, reduced limits.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'instalens-test-'));
const tool=path.join(__dirname,'instalens-disk.cjs');
const original=fs.readFileSync(tool,'utf8');
const run=(script,...args)=>cp.spawnSync(process.execPath,[script,...args],{encoding:'utf8'});
try{
 const fixture=(name,values)=>fs.writeFileSync(path.join(temp,name),JSON.stringify({extra:[0,1], [name.startsWith('followers')?'relationships_followers':'relationships_following']:values.map(title=>({title})),more:true}));
 fixture('followers_1.json',['a','a']);fixture('followers_2.json',['b']);fixture('following.json',['a','c','d']);
 const db=path.join(temp,'regular.sqlite');
 assert.equal(run(tool,'build',db,temp).status,0);
 assert.equal(run(tool,'build',db,temp).status,0);
 assert.deepEqual(Object.values(JSON.parse(run(tool,'page',db,'0').stdout).stats),[2,3,1,1,2]);
 console.log('PASS disk sample, metadata, multipart deduplication, existing completed DB');
 const small=path.join(temp,'small.cjs');
 assert(original.includes('MAX_ROWS = 50_000_000'));
 fs.writeFileSync(small,original.replace('MAX_ROWS = 50_000_000','MAX_ROWS = 3'));
 assert.equal(run(small,'build',db+'exact',temp).status,0);
 fixture('followers_2.json',['b','c']);
 for(let i=0;i<2;i++)assert.match(run(small,'build',db+'large',temp).stderr,/50 million/);
 assert.notEqual(run(small,'page',db+'large','0').status,0);
 fixture('followers_2.json',['b']);fixture('following.json',['a','b','c','d']);
 assert.match(run(small,'build',db+'out',temp).stderr,/50 million/);
 console.log('PASS reduced-limit simulation: exact limit, both overflow paths, resume and incomplete read lock');
 fs.writeFileSync(small,original.replace('fs.statfsSync(path.dirname(path.resolve(database)))','({bavail:1,bsize:4096,blocks:100})'));
 assert.match(run(small,'build',db+'low',temp).stderr,/Low disk/);assert(!fs.existsSync(db+'low'));
 console.log('PASS simulated low-space stop');
}finally{fs.rmSync(temp,{recursive:true,force:true})}

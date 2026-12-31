const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const src=read('mode-guide.js');
const guide=new Function(src+';return modeGuide')();
const M=1048576;
for(const [ram,mb,n] of [[undefined,32,100000],[2,16,50000],[4,32,100000],[6,64,250000],[8,128,500000],[16,128,500000]]){
  assert.equal(guide(ram,mb*M,n,128*M).disk,false);
  assert.equal(guide(ram,mb*M+1,n,0).disk,true);
  assert.equal(guide(ram,0,n+1,0).disk,true);
  assert.equal(guide(ram,0,0,128*M+1).disk,true);
}
assert.match(guide(8,512*M+1,0,0).reason,/512/);
assert.match(guide(8,0,1000001,0).reason,/1,000,000/);
const viewer=read('InstaLens-Offline.html');
const load=viewer.slice(viewer.indexOf('function load(files'),viewer.indexOf('function unlock()'));
const bridge=read('archive-bridge.js').split('async function openProfile')[0];
const ui={account:{value:'test'}},calls=[],prompts=[];
const run=new Function('navigator','$','request','confirm','status',src+bridge+
  'let busy=false,latest=null;'+load+';return load')({deviceMemory:8},id=>ui[id]??={style:{},closest:()=>({})},e=>calls.push(e),m=>{prompts.push(m);return false},()=>{});
run([{size:90*M},{size:50*M}]);
assert.equal(prompts.length,1);assert.equal(calls.length,0);
assert.equal(ui.modeLabel.textContent,'Browser Mode recommended');
run([{size:513*M}]);assert.equal(prompts.length,1);assert.equal(calls.length,0);
run([{size:10*M}]);assert.equal(calls.length,1);assert.equal(ui.modeLabel.textContent,'Checking compatibility…');
console.log('PASS 33 checks · RAM bands, unknown RAM, history, row limits, combined files, skip and recovery');

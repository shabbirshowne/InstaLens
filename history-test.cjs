const vm=require('node:vm'),assert=require('node:assert/strict');
const code=require('fs').readFileSync(__dirname+'/instalens.js','utf8').replace(/render\(\);\s*\}\)\(\);\s*$/, 'render=()=>{};Object.assign(globalThis,{state,startScan,savedHistory,clearCachedScan,writeHistory});})();');
let now=1789000000000,store={},failed=false,deny=false;
function load(id){
const ctx={window:{location:{hostname:'www.instagram.com'}},document:{cookie:'ds_user_id='+id,getElementById:()=>null},Date:class extends Date{static now(){return now}},AbortController,clearInterval,clearTimeout,URLSearchParams,confirm:()=>true,alert:()=>{},localStorage:{getItem:k=>store[k],removeItem:k=>delete store[k],setItem:(k,v)=>{if(deny&&k.endsWith('history110'))throw Error('Quota');store[k]=v}},setTimeout:f=>f(),fetch:async url=>({ok:!failed,status:failed?500:200,json:async()=>url.includes('info')?{user:{pk:id,following_count:1,follower_count:1}}:({users:[{pk:1,username:'demo'}]})})};
vm.runInNewContext(code,ctx);return ctx}
(async()=>{
 let c=load(1);await c.startScan();assert.equal(c.savedHistory().length,1);
 failed=true;now+=1000;await c.startScan();assert.equal(c.savedHistory().length,1);
 failed=false;c=load(1);now+=1000;await c.startScan();assert.equal(c.savedHistory().length,2);
 const second=load(2);assert.equal(second.savedHistory().length,0);
 await second.startScan();assert.equal(second.savedHistory().length,1);
 deny=true;now+=1000;await c.startScan();assert.equal(c.savedHistory().length,2);assert(!c.state.incomplete);
 deny=false;c.clearCachedScan();assert.equal(c.savedHistory().length,0);assert.equal(second.savedHistory().length,1);
 console.log('PASS scan history on success, interruption, reload, account isolation, storage failure and deletion');
})().catch(e=>{console.error(e);process.exitCode=1});

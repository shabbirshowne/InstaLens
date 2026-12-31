// No real cookies, accounts, timers or network. Run with Node 24+.
const assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(__dirname+'/instalens.js','utf8')
 .replace(/render\(\);\s*\}\)\(\);\s*$/, 'render=()=>{};Object.assign(globalThis,{state,startScan,remaining,updateProtection,runBatchUnfollow});})();');
let now=Date.UTC(2026,1,1),store={},calls=0;
function app(id=42) {
 const c={Date:class extends Date {static now(){return now}},window:{location:{hostname:'www.instagram.com'}},
 document:{cookie:'ds_user_id='+id,getElementById:()=>null},localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},URLSearchParams,
 AbortController,setTimeout:f=>f(),clearTimeout,fetch:async()=>{calls++;return {ok:true,json:async()=>({user:{pk:id,following_count:0,follower_count:0}})}}};
 vm.runInNewContext(src,c);return c;
}
function panel(c){
 const el={dataset:{}},start={},batch={};
 c.updateProtection({querySelector:q=>q.includes('start-scan')?start:q.includes('batch')?batch:el});
 return [el.textContent,start.disabled,batch.disabled];
}
(async()=>{
 let c=app();await c.startScan();assert.equal(calls,1);assert.match(panel(c)[0],/Complete/);
 now+=120000;assert.match(panel(app())[0],/Cached.*2m ago/);
 console.log('PASS zero-count lists skipped, freshness on reload');
 for(const [header,delay] of [['120',120],[new Date(now+300000).toUTCString(),180],['bad',900],[null,900]]){
   store={};c=app();let before=calls;
   c.fetch=async()=>{calls++;return {status:429,ok:false,headers:{get:()=>header}}};
   await c.startScan();assert.equal(c.remaining(),delay);assert.equal(app(77).remaining(),0);
   assert.deepEqual(panel(c).slice(1),[true,true]);assert.match(panel(c)[0],/Offline Archive/);
   c=app();await c.startScan();assert.equal(calls,before+1);now+=1000;assert.equal(c.remaining(),delay-1);
   now+=(delay-1)*1000;assert.equal(c.remaining(),0);assert.equal(calls,before+1);
 }
 console.log('PASS Retry-After seconds/date, fallback, countdown, account isolation, reload, manual retry only');
 for(const result of [{status:401},{status:403},{redirected:true},{ok:true,json:async()=>({message:'login_required'})},{ok:true,json:async()=>({challenge:{}})}]){
   c=app();let before=calls;c.fetch=async()=>{calls++;return result};
   await c.startScan();await c.startScan();assert.equal(calls,before+1);assert.match(panel(c)[0],/Session unavailable/);
 }
 c=app();c.fetch=async()=>{c.document.cookie='ds_user_id=7';return {ok:true}};await c.startScan();assert(c.state.incomplete);
 console.log('PASS session lock on unauthorized, forbidden, redirect, login, challenge and account change');
 c=app();let finish;const start=c.fetch;c.fetch=()=>new Promise(r=>finish=r);
 let running=c.startScan();await new Promise(setImmediate);await c.startScan();finish(await start());await running;
 assert.match(panel(c)[0],/Complete/);console.log('PASS concurrent start ignored, explicit successful recovery');
})().catch(e=>{console.error(e);process.exitCode=1});

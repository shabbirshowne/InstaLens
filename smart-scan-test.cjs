// Run the actual dashboard in a sandbox with fake time, storage, DOM and responses.
const assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(__dirname+'/instalens.js','utf8')
 .replace(/render\(\);\s*\}\)\(\);\s*$/, 'render=()=>{};Object.assign(globalThis,{state,searchEvidence,checkPanel,compareNames,countPanel,partialInsights,runBatchUnfollow,startScan,remaining,updateProtection,visibleCounts,savedHistory});})();');
let now=Date.UTC(2026,2,1),db={},calls=[],label='2 following',mode='success',header=null,own=true;
const el=(innerText,href='#')=>({innerText,getClientRects:()=>[1],getAttribute:k=>k==='href'?href:null});
function app(){
 const c={Date:class extends Date{static now(){return now}},window:{location:{hostname:'www.instagram.com',pathname:'/me/'}},
 document:{cookie:'ds_user_id=42',getElementById:()=>null,querySelectorAll:()=>[{querySelectorAll:q=>q==='h1,h2'?[el('me')]:q.includes('edit')?(own?[el('Edit profile')]:[]):[el(label),el('1 follower')]}]},
 localStorage:{getItem:k=>db[k],setItem:(k,v)=>db[k]=v},URLSearchParams,AbortController,setTimeout:f=>f(),clearTimeout,
 fetch:async url=>{
   calls.push(url);
   const following=url.includes('/following/');
   if(mode==='429'||(mode==='list429'&&following))return {status:429,headers:{get:()=>header}};
   if(mode==='changed'&&following)label='3 following';
   const users=(following&&mode!=='short'?[1,2]:[1]).map(pk=>({pk,username:'user'+pk}));
   return {ok:true,json:async()=>url.includes('/info/')?{user:{pk:42,following_count:2,follower_count:1}}:{users}};
 }};
 vm.runInNewContext(src,c);return c;
}
function panel(c){
 const el={dataset:{}};
 c.updateProtection({querySelector:q=>q.includes('protection')?el:{}});
 return el.textContent;
}
(async()=>{
 let c=app();await c.startScan();assert.equal(calls.length,2);assert(!calls.some(x=>x.includes('info')));assert.equal(c.savedHistory().length,1);
 label='1,234 following';assert.equal(c.visibleCounts().following,1234);
 for(label of ['1.2K following','2.3 following','2 following today','0 following'])assert.equal(c.visibleCounts(),null);
 label='2 following';own=false;assert.equal(c.visibleCounts(),null);calls=[];await c.startScan();assert.equal(calls.length,3);assert.match(calls[0],/info/);own=true;
 console.log('PASS own profile, exact count, ambiguous and non-owner fallback');
 for(mode of ['short','changed']){
   calls=[];label='2 following';await c.startScan();assert.equal(calls.length,mode==='short'?2:1);assert(c.state.incomplete);
   assert.equal(c.state.following.length,2);assert.match(panel(c),mode==='short'?/Live preview/:/Previous results only/);assert.equal(c.savedHistory().length,1);
 }
 console.log('PASS no blind replay, changed header rejected, history preserved');
 label='2 following';mode='list429';calls=[];
 for(const delay of [900,1800,3600,7200,7200]){
   c=app();const before=calls.length;await c.startScan();assert.equal(c.remaining(),delay);assert.match(panel(c),/Estimated wait/);
   assert.match(c.state.details.join(' '),/following · Page 1/);await app().startScan();assert.equal(calls.length,before+1);now+=delay*1000;
 }
 header='10800';c=app();await c.startScan();assert.equal(c.remaining(),10800);assert.match(panel(c),/Server Retry-After/);now+=10800000;
 header='20';c=app();await c.startScan();assert.equal(c.remaining(),7200);assert.match(panel(c),/Extended local wait/);now+=7200000;
 mode='success';await c.startScan();assert(!c.state.incomplete);mode='429';own=false;header=null;await c.startScan();assert.equal(c.remaining(),900);assert.match(c.state.details.join(' '),/Stopped at · Profile counts/);
 now+=900000;own=true;label='286 following';c=app();calls=[];
 c.fetch=async url=>{
   calls.push(url);
   if(url.includes('/followers/'))return {ok:true,json:async()=>({users:[{pk:1,username:'test_1'}]})};
   const offset=((calls.length-1)%6)*50;
   return {ok:true,json:async()=>({users:Array.from({length:Math.min(50,285-offset)},(_,i)=>({pk:offset+i+1,username:'test_'+(offset+i+1)})),next_max_id:offset<250?String(offset+50):null})};
 };
 const before=c.savedHistory().length;await c.startScan();
 assert.equal(calls.length,7);assert.equal(c.state.review.names.length,285);assert(c.state.incomplete);
 assert.equal(c.savedHistory().length,before);assert(!JSON.stringify(db).includes('test_285'));
 assert.match(c.state.details.join(' '),/Gap 1/);assert.equal(c.state.following.length,2);
 assert.match(c.countPanel(),/Instagram Count.*Available Accounts.*Following<.th><td>286<.td><td>285<.td><td>1 fewer returned/);
 assert.match(c.countPanel(),/Counts match/);assert.match(c.partialInsights(),/Observed mutuals/);
 assert.equal(c.state.liveCounts.preview.mutuals,1);assert.equal(c.state.liveCounts.preview.names.length,1);
 await c.runBatchUnfollow(c.state.following);assert.equal(calls.length,7);
 assert(calls.at(-1).includes('/followers/'));
 console.log('PASS 285 of 286 across six pages, review isolated from cache and snapshots');
 calls=[];const uniquePage=c.fetch;
 c.fetch=async url=>{const res=await uniquePage(url),data=await res.json();if(calls.length===6)data.users[34]={pk:1,username:'test_1'};return {ok:true,json:async()=>data}};
 await c.startScan();assert.equal(c.state.review.names.length,285);assert.equal(calls.length,13);assert(c.state.incomplete);assert.equal(new Set(c.state.review.names).size,285);
 assert.match(c.state.details.join(' '),/Repeated rows · @test_1/);assert.match(c.state.details.join(' '),/Prior cache/);
 assert.equal(c.savedHistory().length,before);
 calls=[];
 c.fetch=async url=>{const res=await uniquePage(url),data=await res.json();if(calls.length%6===0)data.users[34]={pk:1,username:'test_1'};return {ok:true,json:async()=>data}};
 await c.startScan();assert.equal(calls.length,13);assert.equal(c.state.review.names.length,284);assert(c.state.incomplete);
 calls=[];
 c.fetch=async url=>{const res=await uniquePage(url),data=await res.json();if(calls.length===6){data.users[34]={pk:1,username:'test_1'};data.users.push({pk:2,username:'test_2'})}return {ok:true,json:async()=>data}};
 await c.startScan();assert.equal(calls.length,13);assert.equal(c.state.review.names.length,285);assert(c.state.incomplete);assert.match(c.state.details.join(' '),/286 rows · 2 duplicates/);assert.equal(c.savedHistory().length,before);
 calls=[];
 c.fetch=async url=>{const res=await uniquePage(url),data=await res.json();if(calls.length===6){data.users.pop();data.users[33]={pk:1,username:'test_1'}}return {ok:true,json:async()=>data}};
 await c.startScan();assert.equal(calls.length,13);assert.match(c.state.details.join(' '),/283.286 unique/);assert.match(c.countPanel(),/285<.td><td>1 fewer/);
 calls=[];
 c.fetch=async url=>{if(url.includes('/followers/')){calls.push(url);return {ok:true,json:async()=>({users:[]})}}return uniquePage(url)};
 await c.startScan();assert.equal(calls.length,7);assert(c.state.incomplete);assert.equal(c.state.liveCounts.preview.names.length,0);assert.equal(c.state.liveCounts.preview.mutuals,0);assert.equal(c.savedHistory().length,before);assert.equal(c.state.followers.length,1);
 assert.match(c.partialInsights(),/Partial scan/);await c.runBatchUnfollow(c.state.following);assert.equal(calls.length,7);
 for(const side of ['following','followers'])assert(Array.isArray(c.state.liveCounts.lists[side]));
 const diff=c.compareNames(['Alice','bob','bob'],['@alice','Zoe','zoe']);
 assert.equal(diff.matches,1);assert.equal(diff.extra.join(),'zoe');assert.equal(diff.absent.join(),'bob');
 const a={getAttribute:()=>'/test_1/',getClientRects:()=>[1],parentElement:{querySelectorAll:q=>q==='a[href]'?[a]:[{innerText:'Remove'}]}};
 const dialog={innerText:'Followers',querySelector:()=>({value:'test_1'}),querySelectorAll:()=>[a]};
 assert.equal(c.searchEvidence(dialog,'followers','test_1'),'Confirmed in search');assert.equal(c.searchEvidence(dialog,'following','test_1'),'');assert.equal(c.searchEvidence(dialog,'followers','test_2'),'');
 dialog.innerText='No results found.';dialog.querySelectorAll=()=>[];assert.equal(c.searchEvidence(dialog,'following','test_1'),'No search result (unconfirmed)');
 dialog.innerText='Following';a.parentElement.querySelectorAll=q=>q==='a[href]'?[a]:[{innerText:'Following'}];dialog.querySelectorAll=()=>[a];assert.equal(c.searchEvidence(dialog,'following','test_1'),'Confirmed in search');
 assert(!src.includes('web_profile_info'));
 console.log('PASS both lists partial, live metrics isolated and unfollow blocked');
 console.log('PASS 285 rows and one page 1 to 6 duplicate, read-only comparison preserved');
 console.log('PASS adaptive waits, reload, server minimum, reset and stage diagnostics');
})().catch(e=>{console.error(e);process.exitCode=1});

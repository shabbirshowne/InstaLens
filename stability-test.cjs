// Node 24+, local fixtures only. No network APIs are exposed to the tested scripts.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const raw=read('instalens.js');
const program=raw.replace(/render\(\);\s*\}\)\(\);\s*$/, '{render=()=>{};Object.assign(globalThis,{state,startScan,clearCachedScan,saveJson,storageErrors,STORAGE_KEYS,missingFollowers,resolveLegacy,copyUsernames,runBatchUnfollow});}})();');
const storage={getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
const root={remove(){},dispatchEvent(){},querySelector(){return null}};
function session(id){
 const c={window:{location:{hostname:'instagram.com'}},document:{cookie:'ds_user_id='+id,getElementById:()=>null},
  localStorage:storage,confirm:()=>true,navigator:{},URLSearchParams,AbortController,setTimeout:fn=>fn(),clearTimeout,Event};
 vm.runInNewContext(program,c);
 c.document.getElementById=()=>root;return c;
}
const user=(id,username)=>({id,username});
(async()=>{
 const a=session(11),b=session(22),s=a.STORAGE_KEYS;
 const lost=(x,y)=>a.missingFollowers(x,y).length;
 assert.equal(lost([user('1','sky')],[user('2','sky')]),1);
 assert.equal(lost([user('1','sky')],[user('1','sun')]),0);
 assert.equal(lost([user('sky','sky')],[user('2','SKY')]),0);
 assert.equal(lost([user('1','sky')],[user('sky','sky')]),0);
 console.log('PASS username reuse, rename, missing-ID fallback in both directions');
 a.saveJson(s.cache,{userId:'11',following:[],followers:[user('1','sky')],countsVerified:true});
 a.saveJson(s.whitelist,['sky']);a.saveJson(s.speed,'Fast');
 assert.equal(session(22).state.whitelist.length,0);
 b.saveJson(b.STORAGE_KEYS.speed,'Safe');b.state.speed='Safe';b.clearCachedScan();
 assert.equal(b.state.speed,'Balanced');assert.equal(session(11).state.speed,'Fast');
 assert.equal(session(11).state.followers[0].username,'sky');assert.equal(session(11).state.whitelist[0],'sky');
 storage.instalens_v1_whitelist='["legacy"]';let d=session(33);
 assert.equal(d.state.whitelist.length,0);d.resolveLegacy(true);assert.equal(session(33).state.whitelist[0],'legacy');
 assert.equal(session(44).state.whitelist.length,0);delete storage.instalens_v1_whitelist;
 console.log('PASS account isolation, cache retention, immediate speed reset, explicit legacy import');
 const users=[user('7','summer')];
 for(const clipboard of [undefined,{writeText:async()=>{throw Error('denied')}}]){
   a.navigator.clipboard=clipboard;await a.copyUsernames(users);assert.match(a.state.statusText,/Could not copy/);
 }
 let copied;a.navigator.clipboard={writeText:async v=>{copied=v}};await a.copyUsernames(users);assert.equal(copied,'summer');assert.match(a.state.statusText,/Copied 1/);
 console.log('PASS clipboard absent, denied and successful');
 let old=storage.setItem;storage.setItem=()=>{throw Error('full')};
 assert.equal(a.saveJson(s.cache,{}),false);assert(a.storageErrors.size);storage.setItem=old;
 assert(a.saveJson(s.cache,{userId:'11'}));assert(!a.storageErrors.size);
 console.log('PASS storage quota warning and recovery');
 const c=session(99);let pages=0;
 c.fetch=async url=>({ok:true,json:async()=>url.includes('info')?{user:{pk:99,following_count:201,follower_count:0}}:{users:[{pk:++pages,username:'u'+pages}],next_max_id:String(pages)}});
 await c.startScan();assert.equal(pages,200);assert(c.state.incomplete);assert.equal(c.state.following.length,0);
 console.log('PASS 200-page guard, incomplete results withheld');
 const html=read('InstaLens-Offline.html');
 assert.equal(JSON.parse(raw.split('function offlineDocument() {\n    return ')[1].split(';\n  }')[0]),html);
 const src=html.split('<script>')[1].split('</script>')[0],ctx={File,TextDecoderStream,Blob,onmessage:null};
 vm.runInNewContext(src.split('const url=URL.createObjectURL')[0].replace('function archiveWorker(){','').split('let data=empty()')[0],ctx);
 const parse=x=>ctx.parseFiles([new File(['[]'],'followers.json'),new File([x],'following.json')]);
 for(const x of ['[{"title":"demo"}]','{"relationships_following":[{"title":"demo"}],"extra":1}',
 '{"extra":[{"nested":"} ]"}],"relationships_following":[{"title":"demo"}],"end":null}',
 '{"extra":"'+('a'.repeat(70000))+'","relationships_following":[{"title":"demo"}]}']){
  assert.equal((await parse(x)).following[0],'demo');
 }
 for(const x of ['{"unknown":[]}','[{},]','{"relationships_following":[],"x":}','{"relationships_following":[],"relationships_following":[]}','{"relationships_following":[]','{"relationships_following":[],}'])await assert.rejects(parse(x));
 console.log('PASS viewer equality, JSON wrappers, nested metadata, chunk boundaries and six invalid documents');
})().catch(e=>{console.error(e);process.exitCode=1});

// Offline only. Run with Node.js beside instalens.js. No browser, cookies or network required.
const vm = require('node:vm'), assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(__dirname+'/instalens.js','utf8')
  .replace(/render\(\);\s*\}\)\(\);\s*$/, 'render=()=>{};Object.assign(globalThis,{state,runBatchUnfollow});})();');
async function test(name, replies, expected, count=3, setup=()=>{}) {
  let calls=[], db={},ctx={
    window:{location:{hostname:'www.instagram.com'}},
    document:{cookie:'ds_user_id=42; csrftoken=mock',getElementById:()=>null},
    localStorage:{getItem:k=>db[k],setItem:(k,v)=>db[k]=v},
    confirm:()=>true,alert:()=>{},AbortController,clearTimeout:()=>{},
    setTimeout:(fn,ms)=>{if(ms!==15000)fn()},
    fetch:async (url,opts)=>{
      calls.push(opts.method==='POST'?'W':'R');
      let x=replies.shift();
      if(typeof x==='function')x=x(ctx);
      if(x==='offline')throw Error('offline');
      let data={pre:{following:true,followed_by:false},mutual:{following:true,followed_by:true},post:{},yes:{following:true},no:{following:false}}[x];
      return {ok:typeof x!=='number',status:x,json:async()=>data?{status:'ok',...data}:{status:'fail'}};
    }
  };
  vm.runInNewContext(source,ctx);
  let s=ctx.state;s.scanOwner='42';
  s.following=Array.from({length:count},(_,i)=>({username:'demo'+i,id:String(i+1)}));
  s.following.forEach(u=>s.selectedUsernames.add(u.username));
  setup(ctx);
  let r=await ctx.runBatchUnfollow(s.following);
  assert.equal(calls.join(''),expected[0],name);
  assert.deepEqual(r?[r.verified,r.failed,r.uncertain,r.skipped]:[],expected.slice(1),name);
  assert.equal(s.following.length,count-(r?.verified||0));
  assert.equal(s.unfollowing,false);
  if(r?.failed||r?.uncertain)assert.equal(JSON.parse(db.instalens_v2_42_cache).countsVerified,false);
  console.log('PASS | '+name+' | '+(r?s.statusText:'Blocked before any request'));
}
(async()=>{
  const ok=['pre','post','no'];
  await test('Verified only',ok.slice(),['RWR',1,0,0,0],1);
  await test('First rate limit',['pre',429],['RW',0,1,0,2]);
  await test('Rate limit after one success',[...ok,'pre',429],['RWRRW',1,1,0,1]);
  await test('Verification rate limit',['pre','post',429],['RWR',0,0,1,2]);
  await test('Precheck rate limit',[429],['R',0,1,0,2]);
  await test('Still following',['pre','post','yes'],['RWR',0,1,0,2]);
  await test('HTTP 200 rejected',['pre','fail'],['RW',0,0,1,2]);
  await test('Network interruption',['pre','offline'],['RW',0,0,1,2]);
  await test('Changed relationship',['mutual'],['R',0,0,0,1],1);
  await test('Stop before write',[c=>{c.state.stopBatch=true;return 'pre'}],['R',0,0,0,3]);
  await test('Stop during write',['pre',c=>{c.state.stopBatch=true;return 'post'},'no'],['RWR',1,0,0,2]);
  await test('Newly protected',[c=>{c.state.whitelist=['demo0'];return 'pre'}],['R',0,0,0,1],1);
  await test('Whitelist',[],[''],1,c=>c.state.whitelist=['DEMO0']);
  await test('51 selected',[],[''],51);
  await test('Incomplete scan',[],[''],3,c=>c.state.incomplete=true);
  await test('Cancelled confirmation',[],[''],3,c=>c.confirm=()=>false);
  await test('Account switch',[],['',0,1,0,2],3,c=>c.state.scanOwner='77');
  await test('New Unfollowers tab',[],[''],3,c=>c.state.activeTab='new-unfollowers');
  console.log('18 tests passed. Real network requests: 0.');
})();

// Pure comparison for complete live snapshots. Never persist or transmit data.
function index(snapshot) {
  const ids = list => {
    const result = new Set();
    for (const user of list) {
      if (typeof user.id !== 'string' || !(snapshot.archive?/^@[a-z0-9._]{1,30}$/:/^[0-9]+$/).test(user.id) || result.has(user.id))
        throw Error('Expected unique, stable account IDs');
      result.add(user.id);
    }
    return result;
  };
  const followers = ids(snapshot.followers), following = ids(snapshot.following);
  const mutuals = new Set();
  for (const id of followers) if (following.has(id)) mutuals.add(id);
  return {followers, following, mutuals};
}
function compareSnapshots(before, after) {
  if (!!before.archive!==!!after.archive || !before.userId || before.userId !== after.userId ||
      before.countsVerified !== true || after.countsVerified !== true ||
      !Number.isSafeInteger(before.timestamp) || !Number.isSafeInteger(after.timestamp) ||
      before.timestamp >= after.timestamp) throw Error('Use two ordered, verified snapshots of the same account');
  const a=index(before), b=index(after);
  const difference=(x,y)=>Array.from(x).filter(id=>!y.has(id));
  return {
    newFollowers:difference(b.followers,a.followers),
    missingFollowers:difference(a.followers,b.followers),
    newFollowing:difference(b.following,a.following),
    removedFollowing:difference(a.following,b.following),
    newMutuals:difference(b.mutuals,a.mutuals),
    brokenMutuals:difference(a.mutuals,b.mutuals),
    netGrowth:b.followers.size-a.followers.size,
    followBackPercent:b.following.size ? 100*b.mutuals.size/b.following.size : null
  };
}


// Archive exports contain usernames, while live results contain stable IDs.
function snapshot(userId,timestamp,followers,following,archive=false){
  const pack=list=>list.map(row=>{
    const username=archive?row:row.username;
    if(typeof username!=='string'||!/^[a-z0-9._]{1,30}$/i.test(username))throw Error('Invalid snapshot name');
    return {id:archive?'@'+username.toLowerCase():row.id,username};
  });
  const item={userId,timestamp,countsVerified:true,archive,followers:pack(followers),following:pack(following)};
  validate(item,userId,archive);
  return item;
}
function validate(item,owner,archive=false){
  if(!owner||item.userId!==owner||item.countsVerified!==true||item.archive!==archive||
    !Number.isSafeInteger(item.timestamp)||item.timestamp<=0||item.timestamp>8640000000000000)throw Error('Invalid snapshot');
  for(const rows of [item.following,item.followers]){
    if(!Array.isArray(rows)||rows.length>10000)throw Error('Snapshot exceeds 10,000 per list');
    for(const u of rows){
      if(typeof u.username!=='string'||!/^[a-z0-9._]{1,30}$/i.test(u.username)||
        (archive&&u.id!=='@'+u.username.toLowerCase()))throw Error('Invalid snapshot row');
    }
  }
  index(item);
  return true;
}
// Keep old object snapshots readable. Compact lists use separators excluded by validate().
function compactHistory(item){
  if(item.archive)return item;
  const encode=list=>list.map(u=>u.id+':'+u.username).join(',');
  return {...item,packed:1,followers:encode(item.followers),following:encode(item.following)};
}
function expandHistory(item){
  if(item.packed!==1)return item;
  const decode=s=>s?s.split(',').map(pair=>{
    const parts=pair.split(':');
    if(parts.length!==2)throw Error('Invalid packed history');
    return {id:parts[0],username:parts[1]};
  }):[];
  const {packed,...rest}=item;
  return {...rest,followers:decode(item.followers),following:decode(item.following)};
}
function retain(history,item,maxChars=2250000){
  validate(item,item.userId,item.archive);
  if(history.some(x=>x.userId!==item.userId||x.archive!==item.archive))throw Error('Account mismatch');
  const entries=[...history.filter(h=>h.timestamp!==item.timestamp),item].sort((x,y)=>x.timestamp-y.timestamp).slice(-90);
  let size=2;
  for(let i=entries.length-1;i>=0;i--){
    size+=JSON.stringify(compactHistory(entries[i])).length+1;
    if(size>maxChars){entries.splice(0,i+1);break}
  }
  if(!entries.includes(item))throw Error('Snapshot exceeds the available history window');
  return entries;
}
function series(items,period){
  const bins=new Map();
  for(const item of items){
    const d=new Date(item.timestamp);
    if(period==='week') d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
    const key=period==='scan'?item.timestamp:d.toISOString().slice(0,period==='month'?7:10);
    bins.set(key,item);
  }
  return [...bins.values()];
}
function timeline(items,id){
  return items.map(h=>{
    const fan=h.followers.find(u=>u.id===id),out=h.following.find(u=>u.id===id);
    return {timestamp:h.timestamp,name:(fan||out)?.username,status:fan&&out?'Mutual':fan?'Follows you':out?'Following':'Not listed'};
  });
}

module.exports={compareSnapshots,snapshot,retain,validate,series,timeline,index};

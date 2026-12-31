function archiveHistoryStore(core){
  const {merge,page,lower,status}=core;
  const decoder={decode:bytes=>String.fromCharCode(...bytes)};
  const profiles=new Map();
  let points,active;
  function otherBytes(){
    let used=0;
    for(const map of profiles.values())if(map!==points)for(const p of map.values())used+=p.size;
    return used;
  }
  let cached;
  function pack(data,time){
    const a=data.followers.slice().sort(),b=data.following.slice().sort();
    const n=a.length+b.length;
    if(a.length>1000000||b.length>1000000)throw Error('Use Disk Mode above one million per list.');
    let count=0,bytes=0,i=0,j=0,mutuals=0;
    // Size first so duplicate names do not consume extra history space.
    function walk(write){
      i=0;j=0;
      while(i<a.length||j<b.length){
        const x=a[i],y=b[j];
        if(y===undefined||x!==undefined&&x<y){write(x,1);i++}
        else if(x===undefined||y<x){write(y,2);j++}
        else{write(x,3);i++;j++}
      }
    }
    walk((name,k)=>{count++;bytes+=name.length;if(k===3)mutuals++});
    const size=bytes+5*count+4;
    let used=size+otherBytes();
    for(const [ts,p] of points)if(ts!==time)used+=p.size;
    if(used>192*1024**2||(!points.has(time)&&points.size>=90))
      throw Error('History is full. Delete an older snapshot before adding another. Existing dates are unchanged.');
    const names=new Uint8Array(bytes),offsets=new Uint32Array(count+1),flags=new Uint8Array(count);
    let pos=0,row=0;
    walk((name,k)=>{
      for(let l=0;l<name.length;l++)names[pos++]=name.charCodeAt(l);
      flags[row]=k;offsets[++row]=pos;
    });
    return build(time,names,offsets,flags,a.length,b.length,mutuals,data.duplicates||0);
  }
  function build(time,names,offsets,flags,f,g,mutuals,duplicates){
    const count=flags.length,size=names.byteLength+offsets.byteLength+count;
    const get=i=>decoder.decode(names.subarray(offsets[i],offsets[i+1]));
    function find(key){
      const at=lower(count,get,key);
      return at<count&&get(at)===key?flags[at]:0;
    }
    function cursor(side){
      let i=0;
      return ()=>i<count?[get(i),flags[i],side+i++]:null;
    }
    return {size,get,find,cursor,names,flags,offsets,meta:{bytes:size,timestamp:time,followers:{length:f},following:{length:g},mutuals,duplicates}};
  }
  // Header followed by one packed block per date. Restore only into an empty profile.
  function backup(){
    if(!points.size)throw Error('No history to export.');
    const blocks=[],dates=[];
    for(const p of points.values()){
      dates.push([p.meta.timestamp,p.flags.length,p.names.length,p.meta.duplicates]);
      blocks.push(p.names,p.flags,p.offsets);
    }
    const header=JSON.stringify({format:'InstaLens-110',profile:active,dates});
    return new Blob([new Uint32Array([header.length]),header,...blocks],{type:'application/octet-stream'});
  }
  async function restore(file){
    const profile=active,target=points;
    if(target.size)throw Error('Restore into an empty profile. Back up existing history before clearing it.');
    const invalid=()=>{throw Error('Invalid or incomplete InstaLens backup.')};
    if(!file||file.size>192*1024**2+16388||file.size<5)invalid();
    const length=new Uint32Array(await file.slice(0,4).arrayBuffer())[0];
    if(length>16384)invalid();
    const h=JSON.parse(await file.slice(4,4+length).text());
    if(h.format!=='InstaLens-110'||!Array.isArray(h.dates)||!h.dates.length||h.dates.length>90)invalid();
    if(h.profile!==profile)throw Error('Backup belongs to another profile. Enter the original account label.');
    let pos=4+length;
    if(file.size-pos+otherBytes()>192*1024**2)throw Error('Insufficient history space.');
    const staged=new Map();
    for(const row of h.dates){
      if(!Array.isArray(row)||row.length!==4||!row.every(Number.isSafeInteger))invalid();
      const [time,n,bytes,duplicates]=row;
      if(time<=0||time>Date.now()||time%86400000||staged.has(time)||n<0||n>2000000||bytes<n||bytes>n*30||duplicates<0)invalid();
      const end=pos+bytes+5*n+4;
      if(end>file.size)invalid();
      const names=new Uint8Array(await file.slice(pos,pos+bytes).arrayBuffer());
      const flags=new Uint8Array(await file.slice(pos+bytes,pos+bytes+n).arrayBuffer());
      const offsets=new Uint32Array(await file.slice(pos+bytes+n,end).arrayBuffer());
      if(offsets[0]!==0||offsets[n]!==bytes)invalid();
      let last='',f=0,g=0,m=0;
      for(let i=0;i<n;i++){
        if(offsets[i+1]<=offsets[i]||offsets[i+1]>bytes||offsets[i+1]-offsets[i]>30||flags[i]<1||flags[i]>3)invalid();
        const name=decoder.decode(names.subarray(offsets[i],offsets[i+1]));
        if(name<=last||!/^[a-z0-9._]{1,30}$/.test(name))invalid();
        last=name;f+=flags[i]&1;g+=flags[i]>>1;m+=flags[i]===3;
      }
      if(f>1000000||g>1000000)invalid();
      staged.set(time,build(time,names,offsets,flags,f,g,m,duplicates));pos=end;
    }
    if(pos!==file.size||target!==points||target.size)invalid();
    for(const [t,p] of staged)points.set(t,p);
    cached=null;return history();
  }
  function history(){return [...points.values()].map(p=>p.meta).sort((a,b)=>a.timestamp-b.timestamp)}
  return function handle(req,data){
    const {op,time,from,to,group,name,profile='local'}=req;
    if(!/^[a-z0-9._]{1,31}$/.test(profile))throw Error('Invalid profile.');
    if(active!==profile){active=profile;cached=null;points=profiles.get(profile)||new Map();profiles.set(profile,points)}
    if(op==='backup')return backup();
    if(op==='restore')return restore(req.file);
    if(op==='usage')return otherBytes();
    if(op==='save'){
      if(!data||!Number.isSafeInteger(time)||time<=0||time>Date.now())throw Error('Load an export and choose a valid date.');
      const point=pack(data,time);
      if(!req.allowDuplicate&&profile!=='sample')for(const [ts,p] of points){
        if(ts!==time&&p.size===point.size&&p.flags.length===point.flags.length&&
          p.flags.every((v,i)=>v===point.flags[i]&&p.offsets[i]===point.offsets[i])&&p.names.every((v,i)=>v===point.names[i]))
          throw Error('Identical snapshot already saved on '+new Date(ts).toISOString().slice(0,10));
      }
      points.set(time,point);cached=null;return history();
    }
    if(op==='remove'){if(time===null)points.clear();else points.delete(time);cached=null;return history()}
    if(op==='list')return history();
    const a=points.get(from),b=points.get(to);
    if(!a||!b||from>=to)throw Error('Choose two different dates.');
    if(op==='timeline')return history().filter(h=>h.timestamp>=from&&h.timestamp<=to).map(h=>({timestamp:h.timestamp,status:status[points.get(h.timestamp).find(name)]}));
    if(!cached||cached.from!==from||cached.to!==to){
      cached=null;
      const blocks=Array.from({length:6},()=>[]),counts=[0,0,0,0,0,0];
      merge(a.cursor(0),b.cursor(0x400000),(k,r)=>{
        const n=counts[k]++;
        if(!(n%16384))blocks[k].push(new Uint32Array(16384));
        blocks[k][n>>>14][n%16384]=r[2];
      },()=>{});
      cached={from,to,counts,blocks};
    }
    if(op==='compare')return cached.counts;
    if(op!=='page'||!Number.isInteger(group)||group<0||group>=6)throw Error('Invalid category.');
    return page(cached.counts[group],i=>{
      const code=cached.blocks[group][i>>>14][i%16384];
      return (code>=0x400000?b:a).get(code%0x400000);
    },req);
  };
}

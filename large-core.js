// Both backends provide sorted (username, relationship bit mask) cursors.
function comparisonCore(){
  const keys=['newFollowers','missingFollowers','newFollowing','removedFollowing','newMutuals','brokenMutuals'];
  const status=['Not listed','Follows you','Following','Mutual'];
  function merge(left,right,emit,progress){
    let a=left(),b=right(),processed=0;
    while(a||b){
      if((++processed%100000)===0)progress(processed);
      const order=!b?-1:!a?1:a[0]<b[0]?-1:a[0]>b[0]?1:0;
      const before=order<=0?a[1]:0, after=order>=0?b[1]:0;
      const record=order<=0?a:b;
      const diff=before^after;
      if(diff&1)emit(after&1?0:1,record);
      if(diff&2)emit(after&2?2:3,record);
      if(diff&&after===3)emit(4,record);
      if(diff&&before===3)emit(5,record);
      if(order<=0)a=left();
      if(order>=0)b=right();
    }
  }
  function lower(size,get,value){
    let start=0,end=size;
    while(start<end){
      const mid=(start+end)>>>1;
      if(get(mid)<value)start=mid+1;else end=mid;
    }
    return start;
  }
  function page(total,get,request){
    const {q='',offset=0}=request;
    if(!/^[a-z0-9._]{0,30}$/.test(q)||!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid prefix or page.');
    const first=q?lower(total,get,q):0;
    const n=(q?lower(total,get,q+'~'):total)-first;
    const start=Math.min(offset,Math.max(0,Math.floor((n-1)/25)*25));
    const rows=[];
    for(let i=start;i<Math.min(n,start+25);i++)rows.push(get(first+i));
    return {rows,total:n,start};
  }
  return {keys,status,merge,lower,page};
}
module.exports=comparisonCore;

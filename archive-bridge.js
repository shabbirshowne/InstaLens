let archiveHistory=[],serial=0,changing=false,selectedBytes=0;
const pendingOps=new Map();
function analyticsCall(payload){
  return new Promise((resolve,reject)=>{
    const token=++serial;
    pendingOps.set(token,{resolve,reject});
    worker.postMessage({token,payload:{profile,...payload}});
  });
}
let selectionOnly=false,overLimit=false;
function diagnostics(){
  const mib=n=>(n/1048576).toFixed(1)+' MiB';
  const ram=navigator.deviceMemory;
  const used=otherUsage+archiveHistory.reduce((sum,p)=>sum+p.bytes,0);
  const rows=overLimit?1000001:selectionOnly?0:Math.max(latest?.counts.Followers||0,latest?.counts.Following||0);
  const result=modeGuide(ram,selectedBytes,rows,used);
  const label=$('modeLabel');
  label.textContent=selectionOnly&&!result.disk?'Checking compatibility…':(result.disk?'Disk Mode':'Browser Mode')+' recommended';
  label.style.color=selectionOnly&&!result.disk?'#475573':result.disk?'#93440a':'#086044';
  $('modeReason').textContent=selectionOnly&&!result.disk?'File size fits. The recommendation will update once names are counted.':result.reason;
  $('modeGuide').textContent=result.guide;
  $('device').textContent='RAM estimate · '+(ram?'~'+ram+' GiB (rounded or capped)':'not reported')+' · Selected files '+mib(selectedBytes)+' · Packed history '+mib(used)+' / 192 MiB';
  return result;
}
let profile='local',otherUsage=0,saveReady=false,activeBytes=0,source='',pendingSource='',pendingCompare=false;
function labelKey(){
 const name=$('account').value.trim().toLowerCase().replace(/^@/,'');
 if(!/^[a-z0-9._]{1,30}$/.test(name))return '';
 return 'u'+name;
}
function refreshStorage(){
 const used=archiveHistory.reduce((n,p)=>n+p.bytes,0);
 const fmt=n=>n<1048576?n.toLocaleString('en-US')+' B':(n/1048576).toFixed(2)+' MiB';
 $('profileTitle').textContent=profile==='sample'?'Sample history':profile==='local'?'No account selected':'History · @'+profile.slice(1);
 $('usage').textContent=archiveHistory.length+' / 90 dates · '+fmt(used)+' in this profile · '+fmt(otherUsage)+' in others · 192 MiB shared';
 $('meter').value=(used+otherUsage)/1048576;
 $('sizes').replaceChildren(...archiveHistory.map(p=>element('div',new Date(p.timestamp).toISOString().slice(0,10)+' · '+fmt(p.bytes)+(p.duplicates?' · '+p.duplicates+' duplicates removed':''))));
 $('backup').disabled=!archiveHistory.length;
 $('restore').disabled=profile==='local'||!!archiveHistory.length;
 $('savepoint').disabled=!saveReady||source!==profile;
 $('confidence').textContent=profile==='sample'?'Demo only · Sample snapshots are separate from personal exports.':
   archiveHistory.length<2?'Comparison pending · Save two complete exports for one account.':
   archiveHistory.some(p=>!p.followers.length||!p.following.length)?'Review needed · An empty list may indicate missing data.':
   'Structure checked · '+(archiveHistory.some(p=>p.duplicates)?'Duplicates removed. ':'')+'Username matching only. Ownership and missing final parts cannot be verified.';
}
function rejectSelection(){
 selectionOnly=false;overLimit=false;selectedBytes=activeBytes;saveReady=false;
 $('savepoint').disabled=true;diagnostics();
}
async function openProfile(key){
 if(!key||busy||changing)return;
 if(key!=='sample'&&key!=='local')$('account').value=key.slice(1);
 if(key!==profile){profile=key;archiveHistory=[];$('insights').replaceChildren();saveReady=false}
 await changeHistory({op:'list'});
}
$('switchProfile').onclick=()=>{
 const key=labelKey();
 if(!key)return status('Enter an account label first.',true);
 openProfile(key);
};
$('sampleProfile').onclick=()=>openProfile('sample');
$('backup').onclick=async()=>{
 if(changing||busy||!archiveHistory.length)return;
 const key=profile;
 try{
  const blob=await analyticsCall({op:'backup'});
  const link=element('a','');link.href=URL.createObjectURL(blob);link.download='InstaLens-'+key+'.ilens';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 }catch(e){status(e.message,true)}
};
$('restore').onclick=()=>{if(!busy&&!changing)$('backupFile').click()};
$('backupFile').onchange=e=>{
 const file=e.target.files[0];e.target.value='';
 if(file&&navigator.deviceMemory&&navigator.deviceMemory<=4&&file.size>128*1048576)return status('Restore large backups on a desktop with more memory.',true);
 if(file&&!archiveHistory.length&&profile!=='local')changeHistory({op:'restore',file});
};
refreshStorage();
function drawArchive(){
  const container=document.createElement('div');
  $('insights').replaceChildren(container);
  showLarge(container,archiveHistory,analyticsCall,time=>changeHistory({op:'remove',time}));
}
async function changeHistory(payload){
  if(busy||changing)return;
  changing=true;$('savepoint').disabled=true;$('insights').inert=true;
  status('Preparing history locally…');
  try{
    try{archiveHistory=await analyticsCall(payload)}
    catch(e){
      if(payload.op!=='save'||!e.message.startsWith('Identical snapshot')||!confirm(e.message+'. Save the unchanged lists on another date?'))throw e;
      archiveHistory=await analyticsCall({...payload,allowDuplicate:true});
    }
    otherUsage=await analyticsCall({op:'usage'});
    $('historyPanel').open=true;drawArchive();diagnostics();
    status(payload.op==='save'?'Snapshot saved in this tab. Load the next full export from the same account.':'Snapshot history updated.');
  }catch(e){status(e.message,true)}
  finally{changing=false;refreshStorage();$('insights').inert=false}
}
$('savepoint').onclick=()=>{
  if(!saveReady||source!==profile||profile!=='sample'&&labelKey()!==profile)return status('Select the correct account and reload a full export before saving.',true);
  const time=$('asof').valueAsNumber;
  if(!latest?.loaded||busy||changing||!Number.isSafeInteger(time)||time<=0||time>Date.now())return status('Load a full archive and choose a past or current export date.',true);
  if(archiveHistory.some(x=>x.timestamp===time)&&!confirm('Replace the snapshot on this date?'))return;
  changeHistory({op:'save',time});
};
$('historyPanel').ontoggle=()=>{if($('historyPanel').open&&!$('insights').firstChild)drawArchive()};
diagnostics();

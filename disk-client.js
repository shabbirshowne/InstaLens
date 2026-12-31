const host=document.querySelector('main'),health=document.querySelector('#health');
async function call(params){
  const response=await fetch('?'+new URLSearchParams(params));
  const result=await response.json();
  if(result.error)throw Error(result.error);
  return result.value;
}
async function diagnostics(){
  const info=await call({op:'health'});
  const fmt=n=>n<1048576?Math.ceil(n/1024)+' KiB':n<1073741824?(n/1048576).toFixed(1)+' MiB':(n/1073741824).toFixed(1)+' GiB';
  const {ram,free,space,reserve,size,scratch,progress}=info;
  health.textContent='RAM '+fmt(ram)+' ('+fmt(free)+' free now) · Databases '+fmt(size)+' · Disk free '+fmt(space)+' · Reserve '+fmt(reserve)+' · Temporary data up to '+fmt(scratch)+(space<reserve+scratch?' · Low space. Comparison may stop.':'')+(free<536870912?' · Little free RAM. Close unused apps.':'');
  const status=host.querySelector('[data-progress]');
  if(status&&progress)status.textContent='Comparing locally · '+progress.toLocaleString('en-US')+' accounts processed';
}
(async()=>{
  await diagnostics();
  showLarge(host,await call({op:'list'}),call,null);
  const timer=setInterval(()=>diagnostics().catch(()=>{
    clearInterval(timer);
    health.textContent='Disconnected. Restart the local viewer.';
  }),3000);
})().catch(e=>host.textContent=e.message);

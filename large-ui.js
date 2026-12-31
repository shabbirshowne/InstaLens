function showLarge(host,history,api,remove){
  const archive=true;
  let generation=0,lookupId=0,rowsId=0,searchTimer;
  const disk=!remove;
  function error(e){
    const el=host.querySelector('[data-problem]')||host;
    el.textContent=e.message||'Analytics unavailable.';
  }
  const groups={newFollowers:'New followers',missingFollowers:'Lost followers',newFollowing:'New following',removedFollowing:'Removed following',newMutuals:'New mutuals',brokenMutuals:'Broken mutuals'};
  const fmt=t=>new Date(t).toISOString().slice(0,archive?10:19).replace('T',' ');
  const num=x=>x.toLocaleString('en-US');
  const delta=x=>(x>0?'+':'')+num(x);
  let from=0,to=history.length-1,period='scan',group='newFollowers',page=0,selected='',query='';
  const $=selector=>host.querySelector(selector);
  const setHtml=(target,markup)=>{target.innerHTML=markup};
  const subtitle=disk?'Disk Mode · Read only · Username matching':'Archive dates · Username matching · This tab only';
  const options=(start,end,value)=>history.map((h,i)=>i>=start&&i<=end?'<option value="'+i+'" '+(value===i?'selected':'')+'>'+fmt(h.timestamp)+'</option>':'').join('');
  async function draw(){
    const active=++generation;
    ++lookupId;++rowsId;clearTimeout(searchTimer);
    const pending=document.createElement('p');
    pending.setAttribute('role','status');pending.dataset.progress='';
    pending.textContent='Comparing snapshots locally…';
    host.replaceChildren(pending);
    const ready=history.length>=2;
    const range=history.slice(from,to+1);
    const first=range[0],last=range.at(-1);
    const request=payload=>api({...payload,from:first?.timestamp,to:last?.timestamp});
    const counts=ready?await request({op:'compare'}):[];
    if(active!==generation)return;
    const d=ready?{netGrowth:last.followers.length-first.followers.length,...Object.fromEntries(Object.keys(groups).map((k,i)=>[k,{length:counts[i]}]))}:null;
    const rate=ready&&last.following.length?100*last.mutuals/last.following.length:null;
    const metric=(name,n,desc)=>'<div class="box metric"><small>'+name+'</small><b>'+n+'</b><small>'+desc+'</small></div>';
    setHtml(host,`
      <div role="status" data-problem></div><div class="flex"><div><div class="eyebrow">Audience analytics</div><h2>Connection trends</h2><small>${subtitle}</small></div>
      ${ready?`<div class="tools"><label>From<select data-from>${options(0,to-1,from)}</select></label><label>To<select data-to>${options(from+1,history.length-1,to)}</select></label><button data-all>All dates</button></div>`:''}</div>
      ${ready?`<div class="grid">
      ${metric('Followers',num(last.followers.length),'Started at '+num(first.followers.length))}
      ${metric('Net growth',delta(d.netGrowth),num(d.newFollowers.length)+' gained · '+num(d.missingFollowers.length)+' lost')}
      ${metric('Following',num(last.following.length),delta(last.following.length-first.following.length)+' over period')}
      ${metric('Follow-back rate',rate===null?'—':rate.toFixed(1)+'%',num(last.mutuals)+' mutual connections')}
      </div>
      <div class="split"><div class="box"><div class="flex"><h3>Follower growth</h3><select aria-label="Chart interval" data-period><option value="scan">Every snapshot</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></select></div>
      <div data-chart></div></div>
      <div class="box"><h3>What changed</h3><div class="groups">${Object.entries(groups).map(([key,title])=>'<button data-group="'+key+'">'+title+'<span class="chip '+(/missing|removed|broken/.test(key)?'loss':'')+'">'+num(d[key].length)+'</span></button>').join('')}</div></div></div>
      <div class="split"><div class="box"><div class="flex"><h3 data-title></h3><input type="search" data-search aria-label="Username prefix" placeholder="Username prefix"></div><div class="scroll" data-rows></div><div class="flex"><button data-prev>Previous</button><small data-page></small><button data-next>Next</button></div></div>
      <div class="box"><h3>Relationship timeline</h3><form class="tools" style="margin-top:10px"><input aria-label="Find account" placeholder="Exact username" maxlength="31" style="flex:1 1 110px" required><button>Find</button></form><div data-detail></div></div></div>`
      :'<div class="box history"><h3>'+history.length+' of 2 snapshots</h3><p class="empty">'+(archive?'Load followers and following from one account. Save two different export dates to compare them.':'Complete two scans on different occasions to see growth. Cached and incomplete lists are not new snapshots.')+'</p></div>'}
      <div class="box history"><div class="flex"><h3>Snapshot history · ${history.length}</h3>${history.length&&!disk?'<button data-clear>Clear history</button>':''}</div><div class="scroll" data-history></div><small>${disk?'Completed databases · File identity checked. Account ownership and export completeness remain unverified.':'Up to 90 snapshots within 192 MiB of packed history. Delete dates to free space.'}</small></div>
      <p class="public-note">Changes compare the selected endpoints. A missing account may have been renamed, deactivated or omitted. Dates show observations, not the time someone unfollowed. Follow-back rate is mutuals divided by following.</p>`);
    const list=$('[data-history]');
    for(let i=history.length-1;i>=0;i--){
      const h=history[i],line=document.createElement('div');
      line.className='line';
      line.innerHTML='<b>'+fmt(h.timestamp)+'</b><small>'+num(h.followers.length)+' followers · '+num(h.following.length)+' following</small><button>Delete</button>';
      if(disk)line.querySelector('button').remove();else line.querySelector('button').onclick=()=>{if(confirm('Delete the snapshot from '+fmt(h.timestamp)+'?'))remove(h.timestamp)};
      list.append(line);
    }
    if(history.length&&!disk)$('[data-clear]').onclick=()=>{if(confirm('Delete these snapshots? Current lists will stay available.'))remove(null)};
    if(!ready)return;
    const change=()=>{page=0;query='';selected='';draw().catch(error)};
    $('[data-from]').onchange=e=>{from=Number(e.target.value);change()};
    $('[data-to]').onchange=e=>{to=Number(e.target.value);change()};
    $('[data-all]').onclick=()=>{from=0;to=history.length-1;change()};
    function plot(){
      const pts=series(range,period),values=pts.map(h=>h.followers.length);
      const lo=Math.min(...values),hi=Math.max(...values),step=Math.max(1,Math.ceil((hi-lo)/4));
      const base=Math.max(0,Math.floor((hi+lo)/2)-2*step);
      const width=$('[data-chart]').clientWidth<420?300:560;
      const coords=pts.map((h,i)=>[pts.length===1?width/2:48+(width-65)*(h.timestamp-pts[0].timestamp)/(pts.at(-1).timestamp-pts[0].timestamp),193-42*(values[i]-base)/step]);
      const line=coords.map(c=>c.join(',')).join(' ');
      const label=h=>fmt(h.timestamp).slice(0,10);
      setHtml($('[data-chart]'),`<svg class="chart" viewBox="0 0 ${width} 224" role="img" aria-label="Followers from ${values[0]} to ${values.at(-1)} across ${pts.length} observations"><defs><linearGradient id="iaFade" x2="0" y2="1"><stop stop-color="#8966ed" stop-opacity=".29"/><stop offset="1" stop-color="#8966ed" stop-opacity=".025"/></linearGradient></defs>
      ${[0,1,2,3,4].map(i=>'<path d="M48 '+(193-i*42)+'H'+(width-12)+'" stroke="#e6e7f1" stroke-dasharray="4 4"/><text x="0" y="'+(197-i*42)+'" font-size="11" fill="#55617a">'+num(base+i*step)+'</text>').join('')}
      <polygon points="48,193 ${line} ${width-17},193" fill="url(#iaFade)"/><polyline fill="none" stroke="#7045d4" stroke-linejoin="round" stroke-width="3" points="${line}"/>
      ${coords.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(pts.length>35?2:4)+'" stroke="#734dd4" fill="white" stroke-width="2"><title>'+fmt(pts[i].timestamp)+' · '+values[i]+' followers</title></circle>').join('')}
      <text x="46" y="216" fill="#58657c" font-size="11">${label(pts[0])}</text><text x="${width-12}" y="216" fill="#58657c" font-size="11" text-anchor="end">${pts.length>1?label(pts.at(-1)):''}</text></svg>
      <div class="flex"><small>${pts.length} points · Last observation per interval</small><span class="chip">Peak ${num(hi)}</span></div>`);
    }
    $('[data-period]').value=period;
    $('[data-period]').onchange=e=>{period=e.target.value;plot()};plot();
    async function detail(name){
      const seq=++lookupId;
      const target=$('[data-detail]');
      target.textContent='Checking timeline…';
      const points=/^[a-z0-9._]{1,30}$/.test(name)?await request({op:'timeline',name}):[];
      if(active!==generation||seq!==lookupId)return;
      if(!points.some(p=>p.status!=='Not listed')){target.textContent='No match in these dates.';return}
      const tag=document.createElement('b');tag.className='line';tag.textContent='@'+name;
      const changes=document.createElement('div');changes.className='scroll';target.replaceChildren(tag,changes);
      for(const point of points.reverse()){
        const row=document.createElement('div');row.className='line';
        const text=document.createElement('small');text.textContent=fmt(point.timestamp);
        row.append(text,point.status);changes.append(row);
      }
    }
    $('form').onsubmit=e=>{e.preventDefault();detail($('form input').value.trim().toLowerCase().replace(/^@/,'')).catch(error)};
    async function rows(){
      const seq=++rowsId;++lookupId;
      clearTimeout(searchTimer);
      for(const b of host.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===group));
      const container=$('[data-rows]');
      $('[data-prev]').disabled=$('[data-next]').disabled=true;
      container.textContent='Loading…';
      $('[data-detail]').textContent='Find an account to see its history.';
      $('[data-page]').textContent='';
      $('[data-title]').textContent=groups[group];
      if(!/^[a-z0-9._]{0,30}$/.test(query)){container.textContent='Use a valid username prefix.';return}
      const result=await request({op:'page',group:Object.keys(groups).indexOf(group),offset:page*25,q:query});
      if(active!==generation||seq!==rowsId)return;
      const {rows:visible,total,start}=result;
      page=Math.floor(start/25);
      $('[data-title]').textContent=groups[group]+' · '+num(total);
      container.replaceChildren();container.scrollTop=0;
      if(!visible.length)container.textContent=query?'No matches.':'No changes in this category.';
      for(const name of visible){
        const row=document.createElement('div');row.className='line';
        const btn=document.createElement('button');btn.className='name';btn.textContent='@'+name;
        btn.onclick=()=>{detail(name).catch(error);if(host.clientWidth<700)$('[data-detail]').scrollIntoView({block:'nearest'})};
        row.append(btn,'›');container.append(row);
      }
      $('[data-prev]').disabled=page===0;$('[data-next]').disabled=start+25>=total;
      $('[data-page]').textContent=total?'Page '+num(page+1)+' of '+num(Math.ceil(total/25)):'0 results';
      if(visible.length)await detail(visible[0]);
    }
    const show=()=>rows().catch(error);
    for(const b of host.querySelectorAll('[data-group]'))b.onclick=()=>{group=b.dataset.group;query='';$('[data-search]').value='';page=0;show()};
    $('[data-search]').oninput=e=>{query=e.target.value.trim().toLowerCase().replace(/^@/,'');page=0;++rowsId;clearTimeout(searchTimer);searchTimer=setTimeout(show,150)};
    $('[data-prev]').onclick=()=>{page--;show()};$('[data-next]').onclick=()=>{page++;show()};show();
  }
  draw().catch(error);
}

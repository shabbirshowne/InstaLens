function showInsights(host,history,onChange,archive=false){
  const groups={newFollowers:'New followers',missingFollowers:'Lost followers',newFollowing:'New following',removedFollowing:'Removed following',newMutuals:'New mutuals',brokenMutuals:'Broken mutuals'};
  const fmt=t=>new Date(t).toISOString().slice(0,archive?10:19).replace('T',' ');
  const num=x=>x.toLocaleString('en-US');
  const delta=x=>(x>0?'+':'')+num(x);
  let from=0,to=history.length-1,period='scan',group='newFollowers',page=0,selected='',query='';
  const $=selector=>host.querySelector(selector);
  const setHtml=(target,markup)=>{target.innerHTML=markup};
  const subtitle=archive?'Archive dates · Username matching · This tab only':'Complete scans · Account ID matching · UTC';
  const options=(start,end,value)=>history.map((h,i)=>i>=start&&i<=end?'<option value="'+i+'" '+(value===i?'selected':'')+'>'+fmt(h.timestamp)+'</option>':'').join('');
  function draw(){
    const ready=history.length>=2;
    const range=history.slice(from,to+1);
    const first=range[0],last=range.at(-1);
    const d=ready?compareSnapshots(first,last):null;
    const names=new Map(),lookup=new Map();
    for(const h of range) for(const rows of [h.followers,h.following])for(const u of rows){
      names.set(u.id,u.username);lookup.set(u.username.toLowerCase(),u.id);
    }
    const rate=d?.followBackPercent;
    const metric=(name,n,desc)=>'<div class="box metric"><small>'+name+'</small><b>'+n+'</b><small>'+desc+'</small></div>';
    setHtml(host,`
      <div class="flex"><div><div class="eyebrow">Audience analytics</div><h2>Connection trends</h2><small>${subtitle}</small></div>
      ${ready?`<div class="tools"><label>From<select data-from>${options(0,to-1,from)}</select></label><label>To<select data-to>${options(from+1,history.length-1,to)}</select></label><button data-all>All dates</button></div>`:''}</div>
      ${ready?`<div class="grid">
      ${metric('Followers',num(last.followers.length),'Started at '+num(first.followers.length))}
      ${metric('Net growth',delta(d.netGrowth),num(d.newFollowers.length)+' gained · '+num(d.missingFollowers.length)+' lost')}
      ${metric('Following',num(last.following.length),delta(last.following.length-first.following.length)+' over period')}
      ${metric('Follow-back rate',rate===null?'—':rate.toFixed(1)+'%',num(index(last).mutuals.size)+' mutual connections')}
      </div>
      <div class="split"><div class="box"><div class="flex"><h3>Follower growth</h3><select aria-label="Chart interval" data-period><option value="scan">Every snapshot</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></select></div>
      <div data-chart></div></div>
      <div class="box"><h3>What changed</h3><div class="groups">${Object.entries(groups).map(([key,title])=>'<button data-group="'+key+'">'+title+'<span class="chip '+(/missing|removed|broken/.test(key)?'loss':'')+'">'+num(d[key].length)+'</span></button>').join('')}</div></div></div>
      <div class="split"><div class="box"><div class="flex"><h3 data-title></h3><input type="search" data-search aria-label="Filter changes" placeholder="Filter changes"></div><div class="scroll" data-rows></div><div class="flex"><button data-prev>Previous</button><small data-page></small><button data-next>Next</button></div></div>
      <div class="box"><h3>Relationship timeline</h3><form class="tools" style="margin-top:10px"><input aria-label="Find account" placeholder="Exact username" maxlength="31" style="flex:1 1 110px" required><button>Find</button></form><div data-detail></div></div></div>`
      :'<div class="box history"><h3>'+history.length+' of 2 snapshots</h3><p class="empty">'+(archive?'Load followers and following from one account. Save two different export dates to compare them.':'Complete two scans on different occasions to see growth. Cached and incomplete lists are not new snapshots.')+'</p></div>'}
      <div class="box history"><div class="flex"><h3>Snapshot history · ${history.length}</h3>${history.length?'<button data-clear>Clear history</button>':''}</div><div class="scroll" data-history></div><small>Up to 90 snapshots, subject to storage limits. Oldest entries roll off first.</small></div>
      <p class="public-note">Changes compare the selected endpoints. A missing account may have been renamed, deactivated or omitted. Dates show observations, not the time someone unfollowed. Follow-back rate is mutuals divided by following.</p>`);
    const list=$('[data-history]');
    for(let i=history.length-1;i>=0;i--){
      const h=history[i],line=document.createElement('div');
      line.className='line';
      line.innerHTML='<b>'+fmt(h.timestamp)+'</b><small>'+num(h.followers.length)+' followers · '+num(h.following.length)+' following</small><button>Delete</button>';
      line.querySelector('button').onclick=()=>{if(confirm('Delete the snapshot from '+fmt(h.timestamp)+'?'))onChange(history.filter(x=>x!==h))};
      list.append(line);
    }
    if(history.length)$('[data-clear]').onclick=()=>{if(confirm('Delete these snapshots? Current lists will stay available.'))onChange([])};
    if(!ready)return;
    const change=()=>{page=0;query='';selected='';draw()};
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
    function detail(id){
      selected=id;
      const target=$('[data-detail]');
      target.replaceChildren();
      if(!names.has(id)){target.textContent='No match in these dates.';return}
      const tag=document.createElement('b');tag.className='line';tag.textContent='@'+names.get(id);target.append(tag);
      const changes=document.createElement('div');changes.className='scroll';target.append(changes);
      for(const point of timeline(range,id).reverse()){
        const row=document.createElement('div');row.className='line';
        const text=document.createElement('small');text.textContent=fmt(point.timestamp).slice(0,archive?10:16)+(point.name&&point.name!==names.get(id)?' · @'+point.name:'');
        row.append(text,point.status);changes.append(row);
      }
    }
    $('form').onsubmit=e=>{e.preventDefault();detail(lookup.get($('form input').value.trim().toLowerCase().replace(/^@/,'')))};
    const rows=()=>{
      for(const b of host.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===group));
      const ids=d[group].filter(id=>names.get(id).toLowerCase().includes(query));
      const visible=ids.slice(page*25,page*25+25),container=$('[data-rows]');
      $('[data-title]').textContent=groups[group]+' · '+num(ids.length);
      container.replaceChildren();container.scrollTop=0;
      if(!visible.length)container.textContent=query?'No matches.':'No changes in this category.';
      for(const id of visible){
        const row=document.createElement('div');row.className='line';
        const btn=document.createElement('button');btn.className='name';btn.textContent='@'+names.get(id);
        btn.onclick=()=>{detail(id);if(host.clientWidth<700)$('[data-detail]').scrollIntoView({block:'nearest'})};
        row.append(btn,'›');container.append(row);
      }
      $('[data-prev]').disabled=page===0;$('[data-next]').disabled=(page+1)*25>=ids.length;
      $('[data-page]').textContent=ids.length?'Page '+(page+1)+' of '+Math.ceil(ids.length/25):'0 results';
      if(visible.length)detail(visible[0]);else if(!selected)detail(names.keys().next().value);
    };
    for(const b of host.querySelectorAll('[data-group]'))b.onclick=()=>{group=b.dataset.group;query='';$('[data-search]').value='';page=0;rows()};
    $('[data-search]').oninput=e=>{query=e.target.value.trim().toLowerCase().replace(/^@/,'');page=0;rows()};
    $('[data-prev]').onclick=()=>{page--;rows()};$('[data-next]').onclick=()=>{page++;rows()};rows();
  }
  draw();
}

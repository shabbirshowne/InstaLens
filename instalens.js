// InstaLens v1.1.0 · Advanced Analytics
// © 2026 Shabbir Showne · See LICENSE and TUTORIAL.md before use.
(() => {
  'use strict';

  const APP_NAME = 'InstaLens';
  const APP_VERSION = 'v1.1.0';
  const APP_SUBTITLE = 'Your private Instagram follower auditor';
  const AUTHOR_NAME = 'Shabbir Showne';
  const AUTHOR_URL = 'https://shabbirshowne.com';
  const REPO_URL = 'https://github.com/shabbirshowne/InstaLens';
  const ISSUES_URL = 'https://github.com/shabbirshowne/InstaLens/issues';
  const CONTACT_EMAIL = 'contact@shabbirshowne.com';

  const VERIFIED_BADGE_SVG = `<span class="il-verified-badge" title="Verified" style="display:inline-flex;align-items:center;"><svg aria-label="Verified" class="x1lliihq x1n2onr6" fill="rgb(0, 149, 246)" height="16" role="img" viewBox="0 0 40 40" width="16"><title>Verified</title><path d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z" fill-rule="evenodd"></path></svg></span>`;

  console.info(
    `%c${APP_NAME} ${APP_VERSION} — ${APP_SUBTITLE}`,
    'font-size:14px;font-weight:700;color:#d62976;'
  );
  if (
    window.location.hostname !== 'www.instagram.com' &&
    window.location.hostname !== 'instagram.com'
  ) {
    alert('Please open instagram.com and log in before running InstaLens.');
    return;
  }

  const oldRoot = document.getElementById('instalens-root');
  if (oldRoot) {
    oldRoot.dispatchEvent(new Event('instalens-dispose'));
    oldRoot.remove();
  }

  const owner = getUserIdFromCookie();
  if (!owner) {
    alert('Sign in to Instagram before launching InstaLens.');
    return;
  }
  const scope = 'instalens_v2_' + owner + '_';
  const STORAGE_KEYS = {
    cache: scope + 'cache', whitelist: scope + 'whitelist', speed: scope + 'speed',
    legacyChoice: scope + 'legacyChoice'
  };
  const storageErrors = new Map();
  const loadJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      storageErrors.set(key, 'Cannot read browser storage. Check settings or saved data.');
      return fallback;
    }
  };

  const saveJson = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      storageErrors.delete(key);
      return true;
    } catch (_) {
      storageErrors.set(key, 'Storage full or unavailable. Changes may be lost on reload. Export important data.');
      return false;
    }
  };

  const state = {
    activeView: 'dashboard',
    activeTab: 'not-following-back',
    speed: loadJson(STORAGE_KEYS.speed, 'Balanced'),
    scanning: false,
    incomplete: false,
    details: [],
    unfollowing: false,
    statusText: 'Ready. Click Scan Now or view your locally cached scan.',
    following: [],
    followers: [],
    pendingRequests: [],
    newUnfollowers: [],
    previousFollowerCount: null,
    scanOwner: null,
    whitelist: loadJson(STORAGE_KEYS.whitelist, []),
    filters: {
      verified: false,
      privateOnly: false,
      sort: 'default',
      search: ''
    },
    selectedUsernames: new Set()
  };

  function getUserIdFromCookie() {
    const m = document.cookie.match(/(?:^|;\s*)ds_user_id=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  const validUsername = value => typeof value === 'string' &&
    /^[a-z0-9._]{1,30}$/i.test(value) && value !== '.' && value !== '..';
  const profileLink = name => validUsername(name) ? 'https://www.instagram.com/' + name + '/' : '';
  function avatarLink(value) {
    if (typeof value !== 'string' || !value) return '';
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
      return /(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname) ? url.href : '';
    } catch { return ''; }
  }

  state.whitelist = Array.isArray(state.whitelist) ? state.whitelist.filter(validUsername) : [];
  // The previous scan has an owner. Older whitelist and speed keys have no owner.
  const legacyScan = loadJson('instalens_v1_cache', null);
  const legacyList = loadJson('instalens_v1_whitelist', []);
  let reviewLegacy = Array.isArray(legacyList) && legacyList.some(validUsername) &&
    !loadJson(STORAGE_KEYS.legacyChoice, false);
  const saved = loadJson(STORAGE_KEYS.cache, null) || (legacyScan?.userId === owner ? legacyScan : null);
  if (saved === legacyScan && saved && saveJson(STORAGE_KEYS.cache, saved)) {
    try { localStorage.removeItem('instalens_v1_cache'); }
    catch { storageErrors.set('legacy', 'Could not remove the previous scan copy.'); }
  }
  function resolveLegacy(importNames) {
    if (!reviewLegacy || owner !== getUserIdFromCookie()) return;
    if (importNames) {
      const merged = new Set([...state.whitelist, ...legacyList.filter(validUsername)].map(x => x.toLowerCase()));
      state.whitelist = [...merged];
      state.selectedUsernames.clear();
      if (!saveJson(STORAGE_KEYS.whitelist, state.whitelist)) return render();
    }
    reviewLegacy = !saveJson(STORAGE_KEYS.legacyChoice, true);
    render();
  }
  const cached = owner && saved?.userId === owner ? saved : null;
  if (cached && Array.isArray(cached.following) && Array.isArray(cached.followers)) {
    const restore = list => list.filter(u => validUsername(u?.username)).map(u => ({
      ...u, profileUrl: profileLink(u.username), avatarUrl: avatarLink(u.avatarUrl),
      fullName: typeof u.fullName === 'string' ? u.fullName : ''
    }));
    state.following = restore(cached.following);
    state.followers = restore(cached.followers);
    state.incomplete = cached.countsVerified !== true ||
      state.following.length !== cached.following.length || state.followers.length !== cached.followers.length;
    state.scanOwner = cached.userId || null;
    state.newUnfollowers = Array.isArray(cached.newUnfollowers) ? restore(cached.newUnfollowers) : [];
    state.previousFollowerCount = Number.isSafeInteger(cached.previousFollowerCount) ? cached.previousFollowerCount : null;
    state.statusText = `Loaded ${state.following.length} Following and ${state.followers.length} Followers from local cache.${state.incomplete ? ' Scan to verify counts before unfollowing.' : ''}`;
  }

  // Keep throttle state separate from removable scan data.
  const cooldownKey = scope + 'cooldown';
  let deadline = 0, sessionEnded = false, protectionTimer;
  let lastComplete = Number(cached?.lastComplete ?? (cached?.countsVerified ? cached.timestamp : 0)) || 0;
  let integrity = cached ? (state.incomplete ? 'Cached · Unverified' : 'Cached') : 'Unverified';
  function remaining() {
    const savedUntil = loadJson(cooldownKey, 0);
    if (Number.isSafeInteger(savedUntil)) deadline = Math.max(deadline, savedUntil);
    return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  }
  const waitKey=scope+'waitInfo';
  let waitInfo=loadJson(waitKey,null);
  function rateLimit(response) {
    const raw=response.headers?.get?.('Retry-After')?.trim();
    const now=Date.now();
    const until=raw&&(/^\d+$/.test(raw)?now+Number(raw)*1000:
      /^[A-Za-z]{3}, .* GMT$/.test(raw)?Date.parse(raw):NaN);
    const server=Number.isSafeInteger(until)&&until>now&&until<=8640000000000000;
    const recent=waitInfo&&Number.isSafeInteger(waitInfo.until)&&now<waitInfo.until+86400000;
    const strikes=recent&&Number.isInteger(waitInfo.strikes)?Math.min(4,Math.max(1,waitInfo.strikes+1)):1;
    const adaptive=now+900000*2**(strikes-1);
    const estimate=!server||(strikes>1&&adaptive>until);
    deadline=Math.max(deadline,estimate?adaptive:until);
    waitInfo={strikes,until:deadline,source:estimate?(server?'Extended local wait':'Estimated wait'):'Server Retry-After'};
    saveJson(waitKey,waitInfo);
    saveJson(cooldownKey,deadline);
    state.incomplete=true;
    integrity='Unverified';
  }
  function checkSession() {
    if (sessionEnded || getUserIdFromCookie() !== owner) {
      sessionEnded = true;
      throw Error('Account changed or session expired. Reopen InstaLens.');
    }
  }
  async function guardedFetch(url, options) {
    checkSession();
    if (remaining()) throw Error('Rate limit (HTTP 429)');
    const response = await fetch(url, options);
    if (response.status === 429) rateLimit(response);
    checkSession();
    if ([401,403].includes(response.status) || response.redirected) {
      sessionEnded = true;
      throw Error('Session unavailable. Check Instagram and reopen InstaLens.');
    }
    return response;
  }
  async function readPayload(response) {
    const data = await response.json();
    checkSession();
    if (data?.challenge || data?.checkpoint_url || ['login_required','challenge_required','checkpoint_required'].includes(data?.message)) {
      sessionEnded = true;
      throw Error('Session unavailable. Check Instagram and reopen InstaLens.');
    }
    return data;
  }
  function updateProtection(root) {
    const el = root.querySelector('[data-protection]');
    if (!el) return;
    const seconds = remaining();
    const age = Math.max(0, Math.floor((Date.now()-lastComplete)/60000));
    const time = lastComplete ? (age < 1 ? 'just now' : age < 60 ? age+'m ago' : Math.floor(age/60)+'h '+age%60+'m ago') : 'unknown';
    const clock = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
    el.dataset.tone = seconds || sessionEnded || state.incomplete ? 'warning' : integrity === 'Complete' ? 'ok' : 'cached';
    const summary=state.liveCounts?.preview?' · Live preview only':lastComplete&&state.incomplete?' · Previous results only':integrity==='Cached'?' · Previously verified counts':'';
    const message = (state.scanning ? 'Checking' : integrity)+summary + ' · Last complete scan: ' + time +
      (seconds ? ' · Rate limit (429) · '+(waitInfo?.until===deadline?waitInfo.source:'Local wait')+' '+clock+' · No automatic retry' : '') +
      (sessionEnded ? ' · Session unavailable. Reopen after signing in.' : '') +
      (seconds || sessionEnded || state.incomplete ? ' · Use Offline Archive for local review.' : '');
    if (el.textContent !== message) el.textContent = message;
    const start = root.querySelector('[data-action="start-scan"]');
    if (start) start.disabled = !!(seconds || sessionEnded || state.unfollowing);
    const batch = root.querySelector('[data-action="batch-unfollow"]');
    if (batch && (seconds || sessionEnded || state.incomplete || state.liveCounts?.disputed)) batch.disabled = true;
  }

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
  const historyKey = scope + 'history110';
  let historyWarning = '';
  function savedHistory(){
    try{
      const rows=JSON.parse(localStorage.getItem(historyKey)||'[]').map(expandHistory);
      if(!Array.isArray(rows)||rows.length>90||!rows.every((h,i)=>validate(h,owner)&&(!i||h.timestamp>rows[i-1].timestamp)))throw Error();
      return rows;
    }catch{
      historyWarning='History unavailable. Check site storage or clear saved history.';
      return [];
    }
  }
  function writeHistory(rows){
    try{
      if(rows.length)localStorage.setItem(historyKey,JSON.stringify(rows.map(compactHistory)));
      else localStorage.removeItem(historyKey);
      historyWarning='';
      return true;
    }catch{historyWarning='History could not be saved. Your current results remain available.';return false}
  }
  function recordHistory(){
    try{
      const list=savedHistory();
      if(historyWarning)return;
      const next=retain(list,snapshot(owner,lastComplete,state.followers,state.following));
      if(list.length&&next.length<2&&list.at(-1).timestamp!==lastComplete){
        historyWarning='Comparison needs more space. Previous history preserved. Use offline exports.';return;
      }
      writeHistory(next);
    }catch{historyWarning='Snapshot skipped. Check account IDs and available history space.'}
  }
  function insightsPanel(root){
    const host=root.querySelector('[data-insights]');
    if(!host)return;
    const rows=savedHistory();
    showInsights(host,rows,next=>{writeHistory(next);render()});
    if(historyWarning){
      const warn=document.createElement('p');warn.textContent=historyWarning;host.prepend(warn);
      const reset=document.createElement('button');reset.textContent='Reset saved history';
      reset.onclick=()=>{if(confirm('Delete saved analytics for this account?')){writeHistory([]);render()}};
      host.append(reset);
    }
  }

  const clearCachedScan = () => {
    if (state.scanning || state.unfollowing || owner !== getUserIdFromCookie()) return;
    if (!confirm('Clear this account’s saved scan, analytics history, whitelist and speed? Other accounts are unchanged.')) return;
    storageErrors.clear();
    try {
      localStorage.removeItem(historyKey);historyWarning="";
      Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
      const legacy = loadJson('instalens_v1_cache', null);
      if (legacy?.userId === owner) localStorage.removeItem('instalens_v1_cache');
    } catch {
      storageErrors.set('clear', 'Could not clear all saved data. Check browser storage permissions.');
    }
    reviewLegacy = Array.isArray(legacyList) && legacyList.some(validUsername);
    state.speed = 'Balanced';
    lastComplete = 0; integrity = 'Unverified';
    state.incomplete = false;
    state.review = null; state.details = []; state.liveCounts = null;
    listPage = 0;
    filterCache = null;
    state.following = [];
    state.followers = [];
    state.pendingRequests = [];
    state.newUnfollowers = [];
    state.previousFollowerCount = null;
    state.scanOwner = null;
    state.whitelist = [];
    state.selectedUsernames.clear();
    state.filters = {
      verified: false,
      privateOnly: false,
      sort: 'default',
      search: ''
    };
    state.activeTab = 'not-following-back';
    state.statusText = storageErrors.size ? 'Session reset. Some saved data may remain.' : 'Account data cleared. Speed reset to Balanced.';
    render();
  };

  const getCsrfToken = () => {
    const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const getSpeedDelay = () => {
    if (state.speed === 'Safe') return 1800;
    if (state.speed === 'Fast') return 450;
    return 950;
  };

  const normalizeUser = (raw) => {
    const username = String(raw?.username || '').trim();
    if (!validUsername(username)) return null;
    const pic = String(
      raw?.profile_pic_url ||
        raw?.hd_profile_pic_url_info?.url ||
        raw?.profilePicUrl ||
        ''
    ).trim();

    return {
      id: String(raw?.pk_id || raw?.pk || raw?.id || username),
      hasAccountId: Boolean(raw?.pk_id || raw?.pk || raw?.id),
      username,
      fullName: String(raw?.full_name || raw?.fullName || ''),
      avatarUrl: pic,
      isVerified: Boolean(raw?.is_verified || raw?.isVerified),
      isPrivate: Boolean(raw?.is_private || raw?.isPrivate),
      profileUrl: `https://www.instagram.com/${username}/`
    };
  };

  let scan = null;
  function newScan(owner) {
    const controller = new AbortController();
    const signal = controller.signal;
    let resume;
    return {
      signal, paused: false, closed: false,
      pause() {
        if (this.paused || signal.aborted) return;
        this.paused = true;
        this.gate = new Promise(resolve => { resume = resolve; });
      },
      resume() {
        if (!this.paused) return;
        this.paused = false;
        resume();
      },
      cancel() {
        controller.abort();
        this.resume();
      },
      async checkpoint() {
        while (this.paused) await this.gate;
        signal.throwIfAborted();
        if (getUserIdFromCookie() !== owner) throw new Error('Account changed during scan');
      },
      async delay(ms) {
        signal.throwIfAborted();
        await new Promise(resolve => {
          const finish = () => {
            signal.removeEventListener('abort', finish);
            resolve();
          };
          const timer = setTimeout(finish, ms);
          signal.addEventListener('abort', () => { clearTimeout(timer); finish(); }, {once:true});
        });
        await this.checkpoint();
      }
    };
  }

  function togglePause() {
    if (!scan || scan.signal.aborted) return;
    if (scan.paused) scan.resume();
    else scan.pause();
    render();
  }

  function closeDashboard() {
    stopReading?.();
    clearInterval(protectionTimer);
    state.stopBatch = true;
    if (scan) {
      scan.closed = true;
      scan.cancel();
    }
  }

  // Only trust an unambiguous, visible header on the signed-in user's profile.
  function visibleCounts(){
    const path=window.location.pathname;
    if(!/^\/[a-z0-9._]{1,30}\/$/i.test(path)||!document.querySelectorAll)return null;
    const headers=document.querySelectorAll('main header');
    if(headers.length!==1)return null;
    const header=headers[0];
    const shown=e=>e.getClientRects().length>0 && e.getAttribute('aria-hidden')!=='true';
    const name=path.slice(1,-1).toLowerCase();
    if(!Array.from(header.querySelectorAll('h1,h2')).some(h=>shown(h)&&h.innerText.trim().toLowerCase()===name))return null;
    if(!Array.from(header.querySelectorAll('a[href="/accounts/edit/"]')).some(shown))return null;
    const result={path};
    for(const link of header.querySelectorAll('a[href]')){
      if(!shown(link))continue;
      const match=/^((?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*|0))\s+(followers?|following)$/i.exec(link.innerText.trim());
      if(!match)continue;
      const key=match[2].toLowerCase()==='following'?'following':'followers';
      const href=link.getAttribute('href');
      if(href!=='#'&&href!==path+key+'/')continue;
      const count=Number(match[1].replaceAll(',',''));
      if(key in result||!Number.isSafeInteger(count))return null;
      result[key]=count;
    }
    return result.followers>0&&result.following>0?result:null;
  }
  function verifyVisible(counts){
    if(!counts.path)return;
    const current=visibleCounts();
    if(!current||current.path!==counts.path||current.followers!==counts.followers||current.following!==counts.following)
      throw Error('Profile changed or unavailable. Review counts before scanning again.');
  }
  async function profileCounts(userId, job) {
    await job.checkpoint();
    job.stage='Profile counts';
    const visible=visibleCounts();
    if(visible){
      state.details.push('Count source · Visible own profile · No profile request');
      return visible;
    }
    state.details.push('Count source · Profile request');
    const response = await guardedFetch(`/api/v1/users/${userId}/info/`, {
      credentials: 'include', signal: job.signal,
      headers: { 'X-IG-App-ID': '936619743392459', 'X-Requested-With': 'XMLHttpRequest' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} while checking profile counts`);
    const { user } = await readPayload(response);
    await job.checkpoint();
    if (!user || String(user.pk_id || user.pk || user.id) !== userId ||
        !Number.isSafeInteger(user.following_count) || !Number.isSafeInteger(user.follower_count)) {
      throw new Error('Could not verify profile counts');
    }
    return { following: user.following_count, followers: user.follower_count };
  }

  async function fetchFollowList(userId, listType, expected, job, retry = false) {
    const collected = [];
    const seen = new Map();
    const cursors = new Set();
    let maxId = '';
    let page = 0;
    let rows = 0;
    let invalid = 0;
    const overlaps = new Set(), repeated = new Set();
    while (true) {
      await job.checkpoint();
      if (cursors.has(maxId) || page >= 200) throw new Error(`Incomplete ${listType} pagination`);
      cursors.add(maxId);
      page += 1;
      const params = new URLSearchParams({
        count: '50',
        search_surface: 'follow_list_page'
      });
      if (maxId) params.set('max_id', maxId);

      job.stage=(retry?'Recheck ':'')+listType+' · Page '+page;
      const res = await guardedFetch(`/api/v1/friendships/${userId}/${listType}/?${params.toString()}`, {
        credentials: 'include', signal: job.signal,
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          'X-IG-App-ID': '936619743392459'
        }
      });

      if (!res.ok) throw new Error(`HTTP ${res.status} while loading ${listType}`);
      const data = await readPayload(res);
      await job.checkpoint();
      if (!Array.isArray(data.users) || data.status === 'fail') throw new Error('Invalid list response');
      rows += data.users.length;
      for (const raw of data.users) {
        const item = normalizeUser(raw);
        if (!item) { invalid++; continue; }
        if (seen.has(item.id)) {
          if(repeated.size<5)repeated.add(item.username);
          overlaps.add(`${seen.get(item.id)}→${page}`);
          continue;
        }
        seen.set(item.id, page);
        collected.push(item);
      }
      state.statusText = `${retry ? 'Rechecking' : 'Fetching'} ${listType}: ${collected.length}/${expected} (page ${page})`;
      const status = document.getElementById('instalens-root')?.querySelector('.il-status-message');
      if (status) status.textContent = state.statusText;
      const next = data.next_max_id == null ? '' : String(data.next_max_id);
      if (!next || next === '0') {
        if (data.has_more || data.more_available) throw new Error(`Missing ${listType} cursor`);
        break;
      }
      maxId = next;
      await job.delay(getSpeedDelay());
    }
    const duplicates = rows - invalid - collected.length;
    {
      state.details.push(`${retry ? 'Recheck' : listType === 'following' ? 'Following' : 'Followers'}: ${rows} rows · ${duplicates} duplicates${overlaps.size ? ' (pages ' + [...overlaps].slice(0,4).join(', ') + ')' : ''} · ${invalid} invalid · ${collected.length}/${expected} unique · ${Math.max(0, expected-collected.length)} missing · ${page} pages`);
    }
    if (state.liveCounts?.userId === userId) state.liveCounts[listType].available = collected.length;
    if (collected.length === expected) return collected;
    // Limit the recheck by overlap and scan size, independent of the profile gap. Never replay a large or malformed list.
    if (!retry && duplicates>0 && duplicates<=2 && !invalid && expected>collected.length && page<=6) {
      state.details.push('Repeated rows · '+[...repeated].map(n=>'@'+n).join(', ')+' · Checking once from scratch. Results are never combined.');
      await job.delay(getSpeedDelay() * 2);
      return fetchFollowList(userId, listType, expected, job, true);
    }
    if(!invalid&&collected.length<expected){
      if(repeated.size)state.details.push('Repeated rows · '+[...repeated].map(n=>'@'+n).join(', ')+' · Counted once per ID');
      const names=collected.map(u=>u.username.toLowerCase()).sort();
      const previous=state.scanOwner===userId?state[listType]:null;
      const gap=expected-collected.length;
      state.details.push('List ended without a next page · Profile '+expected+' · Returned '+collected.length+' · Gap '+gap+'. No extra identity was supplied.');
      if(previous?.length){
        const ids=new Set(collected.filter(u=>u.hasAccountId).map(u=>u.id));
        const old=previous.filter(u=>u.hasAccountId!==false&&/^[0-9]+$/.test(u.id)&&validUsername(u.username));
        const absent=old.filter(u=>!ids.has(u.id));
        state.details.push('Prior cache · '+old.length+' comparable IDs · '+absent.length+' absent now'+(absent.length?' · Earlier names only, not confirmed losses: '+absent.slice(0,5).map(u=>'@'+u.username).join(', '):''));
        if(!old.length){
          const current=new Set(names);
          const missing=previous.filter(u=>validUsername(u.username)&&!current.has(u.username.toLowerCase()));
          state.details.push('Username comparison only · '+missing.length+' earlier names absent'+(missing.length?' · '+missing.slice(0,5).map(u=>'@'+u.username).join(', '):''));
        }
      }
      if(names.length && !state.review)state.review={names,listType};
    }
    if (!invalid && state.liveCounts?.userId === userId) {
      state.liveCounts[listType].partial = true;
      return collected;
    }
    throw new Error(`${listType} count mismatch (${collected.length}/${expected})`);
  }

  function missingFollowers(previous, current) {
    // v1.0.7 used the username as a fallback ID. Do not confuse that with a numeric ID.
    const identified = u => u.hasAccountId ?? (u.id != null && String(u.id) !== u.username);
    const ids = new Set(), names = new Set(), unidentified = new Set();
    for (const u of current) {
      const name = u.username.toLowerCase();
      names.add(name);
      if (identified(u)) ids.add(String(u.id));
      else unidentified.add(name);
    }
    return previous.filter(u => {
      const name = u.username.toLowerCase();
      return identified(u) ? !ids.has(String(u.id)) && !unidentified.has(name) : !names.has(name);
    });
  }

  let stopReading;
  function compareNames(scanned, observed) {
    const unique = names => new Set(names.map(x=>x.trim().replace(/^@/,'').toLowerCase()).filter(validUsername));
    const a=unique(scanned), b=unique(observed);
    const only=(x,y)=>[...x].filter(n=>!y.has(n)).sort();
    const extra=only(b,a);
    return {scan:a.size, visible:b.size, matches:b.size-extra.length, extra, absent:only(a,b)};
  }

  function searchEvidence(dialog,key,name){
    const input=dialog.querySelector('input');
    if(input?.value.trim().toLowerCase()!==name)return '';
    for(const a of dialog.querySelectorAll('a[href]')){
      if(a.getAttribute('href').toLowerCase()!=='/'+name+'/'||!a.getClientRects().length)continue;
      for(let row=a.parentElement;row&&row!==dialog;row=row.parentElement){
        const paths=new Set(Array.from(row.querySelectorAll('a[href]'),e=>e.getAttribute('href').toLowerCase()));
        if(paths.size!==1)break;
        if(Array.from(row.querySelectorAll('button,[role="button"]')).some(b=>b.innerText.trim()===(key==='following'?'Following':'Remove')))return 'Confirmed in search';
      }
    }
    return /No results found/i.test(dialog.innerText)?'No search result (unconfirmed)':'';
  }
  function openSearch(key,name,live,root,done){
    const profile=visibleCounts();
    if(stopReading||state.scanning||state.unfollowing||sessionEnded||remaining()||!profile||profile.path!==live.path||document.querySelector('[role="dialog"]'))return false;
    const link=Array.from(document.querySelectorAll('main header a[href]')).find(a=>a.innerText.trim().toLowerCase().split(/\s+/).at(-1)===key&&['#',profile.path+key+'/'].includes(a.getAttribute('href')));
    if(!link)return false;
    let opened=false, outcome='', last='',start=Date.now();
    const restore=()=>{clearInterval(timer);stopReading=null;root.style.removeProperty('display')};
    const timer=setInterval(()=>{
      if(!root.isConnected||owner!==getUserIdFromCookie()||live!==state.liveCounts||Date.now()-start>120000){restore();return}
      const dialog=document.querySelector('[role="dialog"]');
      if(!dialog){
        if(opened||Date.now()-start>10000){
          restore();
          if(opened&&visibleCounts()?.path===live.path)done(outcome||'No stable exact result');
        }
        return;
      }
      if(dialog.innerText.trim().split('\n')[0].toLowerCase()!==key)return;
      opened=true;
      const next=searchEvidence(dialog,key,name);
      outcome=next===last?next:'';last=next;
    },350);
    stopReading=restore;root.style.setProperty('display','none','important');link.click();
    return true;
  }
  function checkPanel(host,live,root){
    const section=document.createElement('section');
    section.innerHTML='<h3>Direct Check</h3><p>Read-only Instagram search · Results stay in this tab. Missing rows are not proof of an unfollow.</p><input aria-label="Exact Instagram username" placeholder="@username" maxlength="31" style="padding:10px;border:1px solid #bbc5db;border-radius:9px"><div role="status" style="max-height:260px;overflow:auto"></div>';
    host.append(section);
    const input=section.querySelector('input'),out=section.lastElementChild;
    live.searches ??= new Map();
    const draw=()=>{
      out.replaceChildren();
      for(const [name,result] of live.searches){
        const row=document.createElement('div');
        row.style.cssText='padding:10px;border-bottom:1px solid #ddd;overflow-wrap:anywhere;line-height:1.6';
        const title=document.createElement('strong');title.textContent='@'+name;row.append(title);
        for(const key of ['following','followers']){
          const line=document.createElement('div');
          const listed=live.lists[key].some(n=>n.toLowerCase()===name);
          const confirmed=result[key]==='Confirmed in search';
          const status=confirmed?'Yes · Exact match':result[key]||'Not checked';
          line.style.color=confirmed?'#00664b':'#744600';
          line.textContent=(key==='following'?'You follow':'Follows you')+' · '+status+' · '+(listed?'Listed in scan':'Not listed in scan');
          row.append(line);
        }
        out.prepend(row);
      }
    };
    draw();
    const hint=document.createElement('p');
    hint.textContent='Enter a username, choose a list, then type the same name in Instagram. Wait for results to settle and close the dialog. Repeat for the other list.';
    section.append(hint);
    for(const key of ['following','followers']){
      const search=document.createElement('button');
      search.className='il-btn';search.textContent='Search '+(key==='following'?'Following':'Followers');
      section.append(search);
      search.onclick=()=>{
        const name=input.value.trim().replace(/^@/,'').toLowerCase();
        if(!validUsername(name)){hint.textContent='Enter a valid username first.';return}
        if(!openSearch(key,name,live,root,value=>{
          live.searches.set(name,live.searches.get(name)||{});
          live.searches.set(name,{...live.searches.get(name),[key]:value});
          if(value!=='Confirmed in search'||!live.lists[key].some(n=>n.toLowerCase()===name)){
            live.disputed=true;state.selectedUsernames.clear();updateProtection(root);
          }
          draw();
        }))hint.textContent='Search unavailable. Check the profile, session and cooldown.';
      };
    }
  }
  function reconciliationPanel(root) {
    const live=state.liveCounts, host=root.querySelector('[data-compare-lists]');
    if(!host || !live?.lists || live.userId!==getUserIdFromCookie() || state.scanning || state.unfollowing)return;
    host.className='il-counts';
    host.innerHTML='<h2>List Reconciliation</h2><p>Open each Instagram list, scroll to the end, then close it to compare. Only loaded usernames count. Differences do not prove an unfollow.</p><div class="il-stats" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))"></div><div role="status"></div>';
    const message=host.lastElementChild;
    checkPanel(host,live,root);
    for(const key of ['following','followers']){
      const label=key==='following'?'Following':'Followers';
      const card=document.createElement('div');
      card.className='il-stat-card';
      host.querySelector('.il-stats').append(card);
      const button=document.createElement('button');
      button.className='il-btn';button.textContent='Compare '+label;
      const output=document.createElement('div');
      output.style.cssText='font-size:14px;line-height:1.65;overflow-wrap:anywhere;text-align:left;margin-top:8px';
      const manual=document.createElement('details');
      manual.innerHTML='<summary>Paste usernames</summary><textarea style="width:100%" rows="3" maxlength="340000" placeholder="One username per line" aria-label="'+label+' usernames"></textarea><button class="il-btn">Compare pasted '+label+'</button>';
      card.append(button,output,manual);
      function draw(){
        const r=live[key].comparison;
        output.replaceChildren();
        const line=text=>{const e=document.createElement('div');e.textContent=text;output.append(e)};
        line('Profile '+live[key].expected+' · Scan '+live.lists[key].length);
        if(!r)return line('Awaiting comparison');
        line(r.source+' '+r.visible+' · Matched '+r.matches);
        for(const [title,names] of [['Only in '+r.source,r.extra],['Only in scan',r.absent]]){
          const d=document.createElement('details'),s=document.createElement('summary');
          s.textContent=title+' ('+names.length+')';d.append(s);
          d.open=names.length>0&&names.length<=5;
          const list=document.createElement('div');list.style.cssText='max-height:150px;overflow:auto';
          list.textContent=names.map(n=>'@'+n).join(' · ');d.append(list);output.append(d);
        }
        if(r.visible!==live[key].expected)line('Profile count differs from this list.');
      }
      draw();
      function finish(names,source){
        if(live!==state.liveCounts||owner!==getUserIdFromCookie())return;
        const r=compareNames(live.lists[key],names);
        if(!r.visible){message.textContent='No usernames found. Try pasting the list.';return}
        live[key].comparison={...r,source};
        if(r.extra.length||r.absent.length||r.visible!==live[key].expected){
          live.disputed=true;state.selectedUsernames.clear();updateProtection(root);
        }
        draw();
        message.textContent=label+' compared locally. Scan and history unchanged.'+(live.disputed||state.incomplete?' Unfollow disabled.':'');
      }
      manual.querySelector('button').onclick=()=>{
        const names=manual.querySelector('textarea').value.trim().split(/[\s,]+/);
        if(names.length>10000||names.some(n=>!validUsername(n.replace(/^@/,'')))){
          message.textContent='Enter up to 10,000 valid usernames only.';return;
        }
        finish(names,'pasted list');manual.open=false;
      };
      button.onclick=()=>{
        const current=visibleCounts();
        const link=current&&current.path===live.path&&Array.from(document.querySelectorAll('main header a[href]')).find(a=>a.innerText.trim().toLowerCase().split(/\s+/).at(-1)===key && ['#',current.path+key+'/'].includes(a.getAttribute('href')));
        if(!link||stopReading||document.querySelector('[role="dialog"]')){
          message.textContent='Use your own English profile with no dialog open, or paste usernames.';return;
        }
        const seen=new Set(),start=Date.now();
        let opened=false,timer;
        const restore=()=>{
          clearInterval(timer);stopReading=null;root.style.removeProperty('display');
        };
        stopReading=restore;
        root.style.setProperty('display','none','important');
        timer=setInterval(()=>{
          if(!root.isConnected||getUserIdFromCookie()!==owner||Date.now()-start>300000){
            restore();message.textContent='Comparison expired. Try again.';return;
          }
          const dialog=document.querySelector('[role="dialog"]');
          if(!dialog){
            if(opened||Date.now()-start>10000){
              restore();
              if(opened&&visibleCounts()?.path===live.path)finish([...seen],'Instagram');
              else message.textContent='List unavailable. Try pasting usernames.';
            }
            return;
          }
          const title=dialog.innerText.trim().split('\n')[0].trim();
          if(!dialog.innerText.trim())return;
          if(title.toLowerCase()!==key||dialog.querySelector('input')?.value){
            restore();message.textContent='Close the dialog and use an unfiltered list.';return;
          }
          opened=true;
          for(const a of dialog.querySelectorAll('a[href]')){
            const name=a.innerText.trim().toLowerCase();
            if(validUsername(name)&&a.getAttribute('href').toLowerCase()==='/'+name+'/'&&a.getClientRects().length)seen.add(name);
          }
        },350);
        link.click();
      };
    }
  }

  function partialInsights() {
    const live=state.liveCounts, p=live?.preview;
    if(!p || live.userId!==getUserIdFromCookie())return '';
    const cards=[['Available followers',p.names.length],['Available following',live.following.available],
      ['Observed mutuals',p.mutuals],['Observed follow-back rate',p.rate]];
    return '<section class="il-counts"><h2>Live analytics · Partial scan</h2><p>Read only · Calculated from returned accounts. Missing accounts can change the rate.</p>'+
      '<div class="il-stats">'+cards.map(([label,value])=>'<div class="il-stat-card"><div class="il-stat-label">'+label+'</div><div class="il-stat-val">'+value+'</div></div>').join('')+
      '</div><details><summary>Review returned followers ('+p.names.length+')</summary><div style="max-height:180px;overflow:auto;line-height:1.8;overflow-wrap:anywhere">'+
      p.names.filter(validUsername).map(n=>'@'+n).join(' · ')+'</div></details><p>Trends below use complete scans only. This preview is not saved.</p></section>';
  }

  function countPanel() {
    const live = state.liveCounts;
    if (!live || live.userId !== getUserIdFromCookie()) return '';
    const rows = ['following','followers'].map(key => {
      const item = live[key];
      const gap = item.expected - item.available;
      const note = item.available == null ? 'Not measured' : gap === 0 ? 'Counts match' :
        gap > 0 ? gap + ' fewer returned' : -gap + ' extra returned';
      return '<tr><th scope="row">'+(key==='following'?'Following':'Followers')+'</th><td>'+item.expected+
        '</td><td>'+(item.available ?? '—')+'</td><td>'+note+'</td></tr>';
    }).join('');
    return '<section class="il-counts"><table><caption>Latest scan</caption><thead><tr><th>List</th><th>Instagram Count</th><th>Available Accounts</th><th>Comparison</th></tr></thead><tbody>'+rows+
      '</tbody></table><small>Available accounts are unique IDs from a finished list pass. A gap does not identify an account or confirm an unfollow.</small></section>';
  }

  async function startScan() {
    if (state.scanning || state.unfollowing) return;
    if (remaining() || sessionEnded) { render(); return; }
    const userId = getUserIdFromCookie();
    if (!userId || userId !== owner) {
      state.statusText = 'Session changed. Reopen InstaLens for this account.';
      render();
      return;
    }

    const job = scan = newScan(userId);
    listPage = 0;
    state.scanning = true;
    state.review = null; state.details = []; state.liveCounts = null;
    state.selectedUsernames.clear();
    state.activeView = 'dashboard';
    state.statusText = 'Scanning your Following and Followers lists...';
    render();

    try {
      const previous = state.scanOwner === userId ? state.followers : null;
      job.stage='Profile counts';
      const counts = await profileCounts(userId, job);
      state.liveCounts = {userId, following:{expected:counts.following,available:counts.following===0?0:null},
        followers:{expected:counts.followers,available:counts.followers===0?0:null}};
      if(Math.max(counts.following,counts.followers)>10000)throw Error('Use Offline Archive above 10,000 per list');
      await job.delay(getSpeedDelay());
      verifyVisible(counts);
      const followingList = counts.following === 0 ? [] : await fetchFollowList(userId, 'following', counts.following, job);
      if (previous && !state.liveCounts.following.partial) {
        const oldIds = new Set(state.following.map(u => u.id));
        const ids = new Set(followingList.map(u => u.id));
        state.details.push(`Compared with last scan: ${followingList.filter(u => !oldIds.has(u.id)).length} added, ${state.following.filter(u => !ids.has(u.id)).length} missing from Following`);
      }
      await job.delay(getSpeedDelay());
      verifyVisible(counts);
      const followersList = counts.followers === 0 ? [] : await fetchFollowList(userId, 'followers', counts.followers, job);

      await job.checkpoint();
      const prepared = followingList.length + followersList.length >= 50000
        ? await prepareLists(followingList, followersList, job) : null;
      await job.checkpoint();
      job.stage='Final verification';
      verifyVisible(counts);
      state.liveCounts.path=counts.path;
      state.liveCounts.lists={following:followingList.map(u=>u.username),followers:followersList.map(u=>u.username)};
      if (state.liveCounts.following.partial || state.liveCounts.followers.partial) {
        const mutuals = followingList.length - missingFollowers(followingList, followersList).length;
        state.liveCounts.preview = {mutuals, names:followersList.map(u=>u.username).sort(),
          rate:followingList.length ? (100*mutuals/followingList.length).toFixed(1)+'%' : '—'};
        state.incomplete = true;
        integrity = 'Partial · Read only';
        state.statusText = 'Partial scan · Both lists checked. Counts differ from the profile. Open Analytics for the live preview. Unfollow disabled.';
        state.details.push('Previous results kept. No snapshot saved.');
        const prior = loadJson(STORAGE_KEYS.cache, null);
        if (prior?.userId === userId) saveJson(STORAGE_KEYS.cache, {...prior, countsVerified:false});
        return;
      }
      if(waitInfo){waitInfo=null;saveJson(waitKey,null)}
      state.newUnfollowers = missingFollowers(previous || [], followersList);
      state.incomplete = false;
      state.previousFollowerCount = previous?.length ?? null;
      state.scanOwner = userId;
      state.following = followingList;
      state.followers = followersList;
      relationships = prepared;

      lastComplete = Date.now();
      integrity = 'Complete';
      saveJson(STORAGE_KEYS.cache, {
        timestamp: lastComplete, lastComplete,
        countsVerified: true,
        userId: state.scanOwner,
        previousFollowerCount: state.previousFollowerCount,
        newUnfollowers: state.newUnfollowers,
        following: followingList,
        followers: followersList
      });

      if(!storageErrors.has(STORAGE_KEYS.cache)) recordHistory();
      state.statusText = `Scan complete: ${followingList.length} Following and ${followersList.length} Followers.`;
    } catch (err) {
      if (job.signal.aborted) {
        state.review = null; state.details = []; state.liveCounts = null;
        state.statusText = 'Scan cancelled. Previous results kept.';
        return;
      }
      state.incomplete = true;
      integrity = 'Partial · Unverified';
      state.details.push('Stopped at · '+(job.stage||'Session check'));
      state.details.push(state.review?'Read-only review only. Dashboard totals are from the previous cache. No snapshot saved.':'Incomplete scan discarded. Previous results kept.');
      if(lastComplete)state.details.push('Previous verified scan · '+new Date(lastComplete).toISOString()+' · Current counts unverified');
      const lastScan = loadJson(STORAGE_KEYS.cache, null);
      if (lastScan?.userId === userId) {
        saveJson(STORAGE_KEYS.cache, { ...lastScan, countsVerified: false });
      }
      state.statusText = `Scan interrupted: ${err.message}. Results not updated. Unfollow disabled.`;
    } finally {
      scan = null;
      state.scanning = false;
      if (!job.closed) render();
    }
  }

  // Scans replace the arrays. Reuse the indexes across UI changes.
  let relationships, filterCache, listPage = 0, lastPageKey = '';
  const PAGE_SIZE = 50;
  const keyOf = u => u.username.toLowerCase();
  function* indexLists(following, followers) {
    const outgoing = new Map(), incoming = new Map();
    const friends = [], notFollowingBack = [], fans = [];
    let count = 0;
    for (const user of followers) {
      incoming.set(keyOf(user), user);
      if (++count % 8192 === 0) yield;
    }
    for (const user of following) {
      const key = keyOf(user);
      outgoing.set(key, user);
      (incoming.has(key) ? friends : notFollowingBack).push(user);
      if (++count % 8192 === 0) yield;
    }
    for (const user of followers) {
      if (!outgoing.has(keyOf(user))) fans.push(user);
      if (++count % 8192 === 0) yield;
    }
    return {following, followers, outgoing, incoming, friends, notFollowingBack, fans};
  }

  async function prepareLists(following, followers, job) {
    const iterator = indexLists(following, followers);
    let deadline = performance.now() + 7;
    for (let step = iterator.next(); ; step = iterator.next()) {
      if (step.done) return step.value;
      if (performance.now() >= deadline) {
        if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
        else await new Promise(resolve => setTimeout(resolve, 0));
        if (job) await job.checkpoint();
        deadline = performance.now() + 7;
      }
    }
  }

  function getComputedLists() {
    const {following, followers} = state;
    if (!relationships || relationships.following !== following || relationships.followers !== followers) {
      const iterator = indexLists(following, followers);
      let step;
      do { step = iterator.next(); } while (!step.done);
      relationships = step.value;
    }
    const {outgoing, incoming, friends, fans, notFollowingBack} = relationships;
    const whitelistSet = new Set(
      state.whitelist.map((u) => String(u || '').toLowerCase())
    );

    const newUnfollowers = state.newUnfollowers;

    const whitelistedUsers = state.whitelist.map((uname) => {
      const name = uname.toLowerCase();
      const found = outgoing.get(name) || incoming.get(name);
      return (
        found || {
          id: uname,
          username: uname,
          fullName: 'Saved in Whitelist',
          avatarUrl: '',
          isVerified: false,
          isPrivate: false,
          profileUrl: `https://www.instagram.com/${uname}/`
        }
      );
    });

    return {
      notFollowingBack,
      fans,
      friends,
      newUnfollowers,
      pending: state.pendingRequests,
      whitelisted: whitelistedUsers,
      whitelistSet
    };
  }

  function getFilteredUsers(lists) {
    let source = [];
    if (state.activeTab === 'not-following-back') source = lists.notFollowingBack;
    else if (state.activeTab === 'fans') source = lists.fans;
    else if (state.activeTab === 'friends') source = lists.friends;
    else if (state.activeTab === 'new-unfollowers') source = lists.newUnfollowers;
    else if (state.activeTab === 'pending') source = lists.pending;
    else if (state.activeTab === 'whitelisted') source = lists.whitelisted;

    const q = state.filters.search.trim().toLowerCase();
    const key = JSON.stringify([q, state.filters.verified, state.filters.privateOnly, state.filters.sort]);
    if (filterCache?.source === source && filterCache.key === key) return filterCache.out;
    if (!q && !state.filters.verified && !state.filters.privateOnly && state.filters.sort === 'default') {
      filterCache = null;
      return source;
    }
    const out = source.filter((u) => {
      if (state.filters.verified && !u.isVerified) return false;
      if (state.filters.privateOnly && !u.isPrivate) return false;
      if (q && !`${u.username} ${u.fullName}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (state.filters.sort === 'az') out.sort((a, b) => a.username.localeCompare(b.username));
    else if (state.filters.sort === 'za') out.sort((a, b) => b.username.localeCompare(a.username));

    filterCache = {source, key, out};
    return out;
  }

  function selectBatchCount(users, whitelistSet, count) {
    state.selectedUsernames.clear();
    let added = 0;
    for (const u of users) {
      const key = String(u.username || '').toLowerCase();
      if (!key || whitelistSet.has(key)) continue;
      state.selectedUsernames.add(key);
      added += 1;
      if (added >= count) break;
    }
    state.statusText = `Selected ${added} account(s) (up to ${count}).`;
    render();
  }

  function toggleWhitelist(username) {
    const clean = String(username || '').trim().replace(/^@/, '');
    if (!validUsername(clean)) return;
    const idx = state.whitelist.findIndex(
      (u) => String(u).toLowerCase() === clean.toLowerCase()
    );
    if (idx >= 0) {
      state.whitelist.splice(idx, 1);
    } else {
      state.whitelist.push(clean);
      state.selectedUsernames.delete(clean.toLowerCase());
    }
    saveJson(STORAGE_KEYS.whitelist, state.whitelist);
    render();
  }

  function handleBulkWhitelistPaste() {
    const input = prompt(
      'Paste usernames (separated by commas, spaces, or new lines) for Whitelist:'
    );
    if (!input) return;
    const tokens = input
      .split(/[\s,;\n\r]+/)
      .map((s) => s.trim().replace(/^@/, ''))
      .filter(validUsername);
    const set = new Set(state.whitelist.map((u) => String(u).toLowerCase()));
    for (const t of tokens) {
      if (!set.has(t.toLowerCase())) {
        set.add(t.toLowerCase());
        state.whitelist.push(t);
        state.selectedUsernames.delete(t.toLowerCase());
      }
    }
    saveJson(STORAGE_KEYS.whitelist, state.whitelist);
    render();
  }

  function offlineDocument() {
    return "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; worker-src blob:; base-uri 'none'; form-action 'none'\">\n<title>InstaLens · Offline archive</title>\n<style>\n*{box-sizing:border-box}body{margin:0;background:#f5f6fa;color:#192238;font:15px/1.5 system-ui,sans-serif}main{max-width:1170px;margin:auto;padding:28px 4%}header,.bar,nav,.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header,.row{justify-content:space-between}h1,h2,p{margin:0}h1{font-size:29px;letter-spacing:-1.3px;background:linear-gradient(105deg,#df6211,#ce1667,#6b36bd);color:transparent;background-clip:text}h2{font-size:21px;letter-spacing:-.5px}small,p,#info{color:#526179}small{font-size:13px}.tag{color:#116451;background:#dff5eb;padding:5px 12px;border-radius:30px;font-size:13px;font-weight:650}section,article{background:white;border:1px solid #dfe4ee;border-radius:18px;padding:20px;margin:18px 0}button,input,select{font:inherit;font-size:14px;border-radius:10px;border:1px solid #d3dae6;color:inherit;background:white;padding:9px 13px;max-width:100%}button{cursor:pointer;font-weight:600}button:hover{border-color:#7254bc;background:#f7f4ff}button:disabled{opacity:.5;cursor:default}.primary,.primary:hover{background:#652eb5;color:white;border-color:#652eb5}.active,.active:hover{background:#192238;color:white}#stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}article{margin:0;padding:14px 20px}strong{display:block;font-size:29px}#tip{margin-top:10px;font-size:14px;color:#4f4079}.bar{margin-top:15px}nav{gap:6px}nav button{font-size:13px;padding:8px 10px;border-radius:24px}#q{flex:1;min-width:140px}#list{margin:14px 0}.row{border-top:1px solid #edf0f6;padding:11px 2px;overflow-wrap:anywhere}.avatar{width:36px;height:36px;display:inline-grid;place-items:center;border-radius:50%;background:#f0e9ff;color:#6828b0;margin-right:12px;font-weight:700}.row b{flex:1;min-width:0}.row button{padding:5px 10px}#info{margin-top:12px;font-size:14px}.error{color:#a22433!important}footer{font-size:13px;color:#58657d}#pick{border:2px dashed #c6b9e5;background:linear-gradient(115deg,#fff,#faf8ff)}@media(max-width:680px){#stats{grid-template-columns:1fr 1fr}section{padding:13px}main{padding:16px 3%}.bar{gap:6px}button{padding:8px}h1{font-size:25px}}\nbody{background:linear-gradient(150deg,#eeeafc,#f6f8fc 42%) fixed;overflow-wrap:anywhere;color-scheme:light}\nsection,article{box-shadow:0 5px 22px #17204407}\n#pick{border:1px solid #d2c9ec;background:linear-gradient(120deg,#fff,#f8f5ff);padding:clamp(15px,3vw,30px)}\n#pick p{margin-top:6px}\nbutton,select,input{min-height:42px;transition:background-color .15s,border-color .15s}\n:focus-visible{outline:3px solid #9466db;outline-offset:2px}\n.row:hover{background:#f7f6ff}\n#stats article{border-top:3px solid #7552ba}\n#stats article:nth-child(2){border-top-color:#d63b78}\n#stats article:nth-child(3){border-top-color:#dd8626}\n#stats article:nth-child(4){border-top-color:#168979}\n@media(max-width:680px){button,input,select{min-height:44px}input,select{font-size:16px}#stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}article{padding:10px}strong{font-size:22px}nav{display:grid;grid-template-columns:1fr 1fr}#q,#choose{width:100%;flex-basis:100%}#demo,#reset{flex:1}nav button{white-space:normal}#list .row{gap:4px}}\n@media(prefers-reduced-motion:reduce){*{transition:none!important}}\n.ia{font:14px/1.5 -apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif;color:#19223b;--ink:#17213a;--purple:#6140c5;--green:#08765e;--muted:#57657d;--rule:#e1e5f0;max-width:1160px;margin:18px auto;text-align:left}\n.ia *{box-sizing:border-box;min-width:0}\n.ia h2,.ia h3,.ia p{margin:0;color:inherit;font-weight:inherit}\n.ia h2{font-size:clamp(24px,3vw,32px);line-height:1.15;font-weight:750;letter-spacing:-1.1px}\n.ia h3{font-size:17px;font-weight:700;letter-spacing:-.35px}\n.ia small,.ia .muted{font-size:13px;color:var(--muted)}\n.ia .eyebrow{font-size:11px;font-weight:750;letter-spacing:1.6px;text-transform:uppercase;color:var(--purple);margin-bottom:5px}\n.ia .flex{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}\n.ia .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}\n.ia label{font-size:12px;font-weight:600;color:var(--muted)}\n.ia :is(button,input,select){font:inherit;line-height:1.3;min-height:38px;color:var(--ink);background:white;border:1px solid #d9dfec;border-radius:10px;padding:8px 11px;max-width:100%;transition:border-color .14s,background-color .14s}\n.ia label select{display:block;font-size:13px;margin-top:3px}\n.ia button{cursor:pointer;font-weight:600;font-size:13px}\n.ia button:hover:not(:disabled){border-color:#8b73d5;background:#f6f4ff;color:#47339a}\n.ia button:disabled{opacity:.5;cursor:default}\n.ia :focus-visible{outline:3px solid #917ee0;outline-offset:2px}\n.ia button[aria-pressed=true]{background:#ede8ff;color:#49269e;border-color:#c9baf9}\n.ia .box{background:white;border:1px solid var(--rule);border-radius:18px;padding:19px;box-shadow:0 3px 10px #222d5305}\n.ia .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:17px 0 12px}\n.ia .metric{position:relative;overflow:hidden}\n.ia .metric b{display:block;font-size:30px;letter-spacing:-1px;font-weight:720;color:inherit;font-variant-numeric:tabular-nums}\n.ia .metric:first-child{background:linear-gradient(117deg,#30255e,#5841b6);color:white;border-color:transparent}\n.ia .metric:first-child small{color:#f2eeff}\n.ia .metric:first-child:after{content:\"\";position:absolute;right:-42px;top:-36px;width:112px;height:112px;border:16px solid #ffffff10;border-radius:50%;pointer-events:none}\n.ia .split{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(270px,1fr);gap:12px;margin:12px 0}\n.ia .chart{width:100%;height:auto;display:block;overflow:visible;margin:14px 0 4px}\n.ia .line{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}\n.ia .line:last-child{border:0}\n.ia .chip{padding:4px 9px;background:#ebf8f4;color:#086651;border-radius:8px;font-size:12px;font-weight:650;white-space:nowrap}\n.ia .loss{color:#a03e53;background:#fff0f2}\n.ia .groups{display:grid;gap:6px;margin-top:12px}\n.ia .groups button{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:8px;width:100%}\n.ia .name{background:none;color:var(--purple);border:none;padding:4px;text-align:left;overflow-wrap:anywhere}\n.ia .scroll{max-height:308px;overflow:auto;margin:10px 0;scrollbar-gutter:stable}\n.ia .public-note{margin:15px 0;color:var(--muted);font-size:13px}\n.ia .empty{padding:22px 0;color:var(--muted)}\n.ia .picked{background:#f6f4ff}\n.ia .history{margin-top:12px}\n.ia .foot{border-top:1px solid var(--rule);padding-top:10px;margin-top:10px}\n@media(max-width:820px){.ia .grid,.ia .split{grid-template-columns:repeat(2,minmax(0,1fr))}.ia .split{grid-template-columns:100%}.ia .groups{grid-template-columns:repeat(2,minmax(0,1fr))}.ia .box{padding:13px}.ia .metric b{font-size:24px}.ia :is(button,input,select){min-height:44px}.ia input{font-size:16px}}\n@media(max-width:520px){.ia .groups{grid-template-columns:100%}.ia .grid{gap:6px}.ia .tools label,.ia label select,.ia input{width:100%}.ia .line{flex-wrap:wrap}.ia .metric b{font-size:21px}.ia .chart{min-height:140px}.ia .box{padding:11px}}\n@media(prefers-reduced-motion:reduce){.ia *{transition:none!important}}\n</style>\n<main><header><div class=\"bar\" style=\"margin:0\"><h1>InstaLens</h1><small>v1.1.0</small></div><span class=\"tag\">● Offline · Read only</span></header>\n<section id=\"pick\"><h2>Instagram archive</h2>\n<p>Extract your ZIP. Choose following.json and all followers_*.json files together, or drop them here.</p>\n<div class=\"bar\"><label>Account label <input id=\"account\" maxlength=\"30\" placeholder=\"Your Instagram username\"></label><button id=\"switchProfile\">Open history</button><button id=\"sampleProfile\">Sample history</button></div>\n<small>Enter the same label before importing each export. Labels stay in this tab. Ownership cannot be verified from the files.</small>\n<div class=\"bar\"><button class=\"primary\" id=\"choose\">Choose JSON files</button><button id=\"demo\">Try sample data</button><button id=\"reset\">Clear data</button>\n<input hidden id=\"files\" type=\"file\" accept=\".json,application/json\" multiple></div>\n<small id=\"loadedProfile\"></small><div role=\"status\" id=\"info\">Files stay in this tab. No login or internet required.</div></section>\n<details id=\"historyPanel\" style=\"background:white;padding:14px;border:1px solid #ddd9ef;border-radius:16px;margin-bottom:16px\"><summary style=\"cursor:pointer;font-weight:700;color:#5835b1\">Analytics · Compare full exports</summary>\n<p>Use complete exports from the same account. Save each after loading it above. Username changes can look like losses. History stays in this tab and clears on refresh. Up to 1 million unique usernames per list. Save dates from one account only.</p>\n<section style=\"background:#f6f7fc;padding:14px;border-radius:14px;margin:10px 0\">\n<strong id=\"profileTitle\"></strong>\n<p id=\"confidence\" role=\"status\"></p>\n<details><summary style=\"cursor:pointer;font-weight:650\">Storage manager &amp; backup</summary>\n<p id=\"usage\"></p><progress id=\"meter\" max=\"192\" value=\"0\" style=\"width:100%;accent-color:#6543cb\"></progress>\n<div id=\"sizes\" style=\"max-height:145px;overflow:auto\"></div>\n<div class=\"bar\"><button id=\"backup\">Download history</button><button id=\"restore\">Restore history</button><input type=\"file\" hidden id=\"backupFile\" accept=\".ilens\"></div>\n<small>One profile per backup. Files contain unencrypted usernames and dates. Keep them private. Restore into an empty history with the same label.</small></details></section>\n<div class=\"bar\"><label>Export date <input type=\"date\" id=\"asof\"></label><button id=\"savepoint\" type=\"button\">Save current snapshot</button></div><div class=\"ia\" id=\"insights\"></div></details>\n<details open style=\"padding:14px 18px;margin-bottom:16px;border-radius:14px;background:#edf3ff;color:#223765\"><summary style=\"font-weight:650;cursor:pointer\">Device &amp; Storage Check</summary><div role=\"status\" style=\"margin-top:10px\"><strong id=\"modeLabel\" style=\"font-size:18px\"></strong><div id=\"modeReason\"></div></div><p id=\"modeGuide\" style=\"margin-top:8px\"></p><p id=\"device\" style=\"margin-top:8px\"></p><small>Browser limits · 1,000,000 unique names per list and 512 MiB per selection. Guidance is approximate. History excludes working memory. Available RAM and free disk space cannot be measured reliably here. This check runs locally.</small></details><div id=\"stats\"></div>\n<section><nav id=\"tabs\"></nav><div id=\"tip\"></div>\n<div class=\"bar\"><input id=\"q\" type=\"search\" placeholder=\"Search usernames\" aria-label=\"Search usernames\"><select id=\"order\" aria-label=\"Sort\"><option>Original order</option><option>A–Z</option><option>Z–A</option></select><button id=\"copy\">Copy</button><button id=\"csv\">CSV</button><button id=\"json\">JSON</button></div>\n<div class=\"bar\"><label>Page <input id=\"jump\" type=\"number\" min=\"1\" style=\"width:100px\"></label><small id=\"page\"></small></div><div id=\"list\" style=\"max-height:420px;overflow:auto\"></div><div class=\"row\"><button id=\"prev\">Previous</button><button id=\"next\">Next</button></div></section>\n<footer>Optional files: pending_follow_requests.json and an older set of followers files for comparison. Use one account per comparison. Stars stay in memory until cleared. Refreshing removes imported data.<p style=\"margin-top:10px\">InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.</p></footer></main>\n<script>\nconst sampleFiles={\"followers_1.json\": [{\"string_list_data\": [{\"value\": \"cedar.demo\"}]}, {\"string_list_data\": [{\"value\": \"maple.demo\"}]}, {\"string_list_data\": [{\"value\": \"river.demo\"}]}], \"followers_2.json\": [{\"string_list_data\": [{\"value\": \"RIVER.demo\"}]}, {\"string_list_data\": [{\"value\": \"amber.demo\"}]}, {\"string_list_data\": [{\"value\": \"pine.demo\"}]}], \"following.json\": {\"relationships_following\": [{\"title\": \"cedar.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/cedar.demo\"}]}, {\"title\": \"maple.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/maple.demo\"}]}, {\"title\": \"river.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/river.demo\"}]}, {\"title\": \"ocean.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/ocean.demo\"}]}, {\"title\": \"cloud.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/cloud.demo\"}]}, {\"title\": \"fern.demo\", \"string_list_data\": [{\"href\": \"https://www.instagram.com/_u/fern.demo\"}]}]}, \"pending_follow_requests.json\": {\"relationships_follow_requests_sent\": [{\"string_list_data\": [{\"value\": \"forest.demo\"}]}]}};\nfunction archiveWorker(){\n// Both backends provide sorted (username, relationship bit mask) cursors.\nfunction comparisonCore(){\n  const keys=['newFollowers','missingFollowers','newFollowing','removedFollowing','newMutuals','brokenMutuals'];\n  const status=['Not listed','Follows you','Following','Mutual'];\n  function merge(left,right,emit,progress){\n    let a=left(),b=right(),processed=0;\n    while(a||b){\n      if((++processed%100000)===0)progress(processed);\n      const order=!b?-1:!a?1:a[0]<b[0]?-1:a[0]>b[0]?1:0;\n      const before=order<=0?a[1]:0, after=order>=0?b[1]:0;\n      const record=order<=0?a:b;\n      const diff=before^after;\n      if(diff&1)emit(after&1?0:1,record);\n      if(diff&2)emit(after&2?2:3,record);\n      if(diff&&after===3)emit(4,record);\n      if(diff&&before===3)emit(5,record);\n      if(order<=0)a=left();\n      if(order>=0)b=right();\n    }\n  }\n  function lower(size,get,value){\n    let start=0,end=size;\n    while(start<end){\n      const mid=(start+end)>>>1;\n      if(get(mid)<value)start=mid+1;else end=mid;\n    }\n    return start;\n  }\n  function page(total,get,request){\n    const {q='',offset=0}=request;\n    if(!/^[a-z0-9._]{0,30}$/.test(q)||!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid prefix or page.');\n    const first=q?lower(total,get,q):0;\n    const n=(q?lower(total,get,q+'~'):total)-first;\n    const start=Math.min(offset,Math.max(0,Math.floor((n-1)/25)*25));\n    const rows=[];\n    for(let i=start;i<Math.min(n,start+25);i++)rows.push(get(first+i));\n    return {rows,total:n,start};\n  }\n  return {keys,status,merge,lower,page};\n}\nfunction archiveHistoryStore(core){\n  const {merge,page,lower,status}=core;\n  const decoder={decode:bytes=>String.fromCharCode(...bytes)};\n  const profiles=new Map();\n  let points,active;\n  function otherBytes(){\n    let used=0;\n    for(const map of profiles.values())if(map!==points)for(const p of map.values())used+=p.size;\n    return used;\n  }\n  let cached;\n  function pack(data,time){\n    const a=data.followers.slice().sort(),b=data.following.slice().sort();\n    const n=a.length+b.length;\n    if(a.length>1000000||b.length>1000000)throw Error('Use Disk Mode above one million per list.');\n    let count=0,bytes=0,i=0,j=0,mutuals=0;\n    // Size first so duplicate names do not consume extra history space.\n    function walk(write){\n      i=0;j=0;\n      while(i<a.length||j<b.length){\n        const x=a[i],y=b[j];\n        if(y===undefined||x!==undefined&&x<y){write(x,1);i++}\n        else if(x===undefined||y<x){write(y,2);j++}\n        else{write(x,3);i++;j++}\n      }\n    }\n    walk((name,k)=>{count++;bytes+=name.length;if(k===3)mutuals++});\n    const size=bytes+5*count+4;\n    let used=size+otherBytes();\n    for(const [ts,p] of points)if(ts!==time)used+=p.size;\n    if(used>192*1024**2||(!points.has(time)&&points.size>=90))\n      throw Error('History is full. Delete an older snapshot before adding another. Existing dates are unchanged.');\n    const names=new Uint8Array(bytes),offsets=new Uint32Array(count+1),flags=new Uint8Array(count);\n    let pos=0,row=0;\n    walk((name,k)=>{\n      for(let l=0;l<name.length;l++)names[pos++]=name.charCodeAt(l);\n      flags[row]=k;offsets[++row]=pos;\n    });\n    return build(time,names,offsets,flags,a.length,b.length,mutuals,data.duplicates||0);\n  }\n  function build(time,names,offsets,flags,f,g,mutuals,duplicates){\n    const count=flags.length,size=names.byteLength+offsets.byteLength+count;\n    const get=i=>decoder.decode(names.subarray(offsets[i],offsets[i+1]));\n    function find(key){\n      const at=lower(count,get,key);\n      return at<count&&get(at)===key?flags[at]:0;\n    }\n    function cursor(side){\n      let i=0;\n      return ()=>i<count?[get(i),flags[i],side+i++]:null;\n    }\n    return {size,get,find,cursor,names,flags,offsets,meta:{bytes:size,timestamp:time,followers:{length:f},following:{length:g},mutuals,duplicates}};\n  }\n  // Header followed by one packed block per date. Restore only into an empty profile.\n  function backup(){\n    if(!points.size)throw Error('No history to export.');\n    const blocks=[],dates=[];\n    for(const p of points.values()){\n      dates.push([p.meta.timestamp,p.flags.length,p.names.length,p.meta.duplicates]);\n      blocks.push(p.names,p.flags,p.offsets);\n    }\n    const header=JSON.stringify({format:'InstaLens-110',profile:active,dates});\n    return new Blob([new Uint32Array([header.length]),header,...blocks],{type:'application/octet-stream'});\n  }\n  async function restore(file){\n    const profile=active,target=points;\n    if(target.size)throw Error('Restore into an empty profile. Back up existing history before clearing it.');\n    const invalid=()=>{throw Error('Invalid or incomplete InstaLens backup.')};\n    if(!file||file.size>192*1024**2+16388||file.size<5)invalid();\n    const length=new Uint32Array(await file.slice(0,4).arrayBuffer())[0];\n    if(length>16384)invalid();\n    const h=JSON.parse(await file.slice(4,4+length).text());\n    if(h.format!=='InstaLens-110'||!Array.isArray(h.dates)||!h.dates.length||h.dates.length>90)invalid();\n    if(h.profile!==profile)throw Error('Backup belongs to another profile. Enter the original account label.');\n    let pos=4+length;\n    if(file.size-pos+otherBytes()>192*1024**2)throw Error('Insufficient history space.');\n    const staged=new Map();\n    for(const row of h.dates){\n      if(!Array.isArray(row)||row.length!==4||!row.every(Number.isSafeInteger))invalid();\n      const [time,n,bytes,duplicates]=row;\n      if(time<=0||time>Date.now()||time%86400000||staged.has(time)||n<0||n>2000000||bytes<n||bytes>n*30||duplicates<0)invalid();\n      const end=pos+bytes+5*n+4;\n      if(end>file.size)invalid();\n      const names=new Uint8Array(await file.slice(pos,pos+bytes).arrayBuffer());\n      const flags=new Uint8Array(await file.slice(pos+bytes,pos+bytes+n).arrayBuffer());\n      const offsets=new Uint32Array(await file.slice(pos+bytes+n,end).arrayBuffer());\n      if(offsets[0]!==0||offsets[n]!==bytes)invalid();\n      let last='',f=0,g=0,m=0;\n      for(let i=0;i<n;i++){\n        if(offsets[i+1]<=offsets[i]||offsets[i+1]>bytes||offsets[i+1]-offsets[i]>30||flags[i]<1||flags[i]>3)invalid();\n        const name=decoder.decode(names.subarray(offsets[i],offsets[i+1]));\n        if(name<=last||!/^[a-z0-9._]{1,30}$/.test(name))invalid();\n        last=name;f+=flags[i]&1;g+=flags[i]>>1;m+=flags[i]===3;\n      }\n      if(f>1000000||g>1000000)invalid();\n      staged.set(time,build(time,names,offsets,flags,f,g,m,duplicates));pos=end;\n    }\n    if(pos!==file.size||target!==points||target.size)invalid();\n    for(const [t,p] of staged)points.set(t,p);\n    cached=null;return history();\n  }\n  function history(){return [...points.values()].map(p=>p.meta).sort((a,b)=>a.timestamp-b.timestamp)}\n  return function handle(req,data){\n    const {op,time,from,to,group,name,profile='local'}=req;\n    if(!/^[a-z0-9._]{1,31}$/.test(profile))throw Error('Invalid profile.');\n    if(active!==profile){active=profile;cached=null;points=profiles.get(profile)||new Map();profiles.set(profile,points)}\n    if(op==='backup')return backup();\n    if(op==='restore')return restore(req.file);\n    if(op==='usage')return otherBytes();\n    if(op==='save'){\n      if(!data||!Number.isSafeInteger(time)||time<=0||time>Date.now())throw Error('Load an export and choose a valid date.');\n      const point=pack(data,time);\n      if(!req.allowDuplicate&&profile!=='sample')for(const [ts,p] of points){\n        if(ts!==time&&p.size===point.size&&p.flags.length===point.flags.length&&\n          p.flags.every((v,i)=>v===point.flags[i]&&p.offsets[i]===point.offsets[i])&&p.names.every((v,i)=>v===point.names[i]))\n          throw Error('Identical snapshot already saved on '+new Date(ts).toISOString().slice(0,10));\n      }\n      points.set(time,point);cached=null;return history();\n    }\n    if(op==='remove'){if(time===null)points.clear();else points.delete(time);cached=null;return history()}\n    if(op==='list')return history();\n    const a=points.get(from),b=points.get(to);\n    if(!a||!b||from>=to)throw Error('Choose two different dates.');\n    if(op==='timeline')return history().filter(h=>h.timestamp>=from&&h.timestamp<=to).map(h=>({timestamp:h.timestamp,status:status[points.get(h.timestamp).find(name)]}));\n    if(!cached||cached.from!==from||cached.to!==to){\n      cached=null;\n      const blocks=Array.from({length:6},()=>[]),counts=[0,0,0,0,0,0];\n      merge(a.cursor(0),b.cursor(0x400000),(k,r)=>{\n        const n=counts[k]++;\n        if(!(n%16384))blocks[k].push(new Uint32Array(16384));\n        blocks[k][n>>>14][n%16384]=r[2];\n      },()=>{});\n      cached={from,to,counts,blocks};\n    }\n    if(op==='compare')return cached.counts;\n    if(op!=='page'||!Number.isInteger(group)||group<0||group>=6)throw Error('Invalid category.');\n    return page(cached.counts[group],i=>{\n      const code=cached.blocks[group][i>>>14][i%16384];\n      return (code>=0x400000?b:a).get(code%0x400000);\n    },req);\n  };\n}\n\nconst historyRequest=archiveHistoryStore(comparisonCore());\n// Stream array entries. Parse wrapper fields separately so their order does not matter.\nasync function readEntries(file,key,accept){\n  const reader=file.stream().pipeThrough(new TextDecoderStream()).getReader();\n  let phase='root',wrapped=false,found=false,field='',token='',quoted=false,escaped=false,depth=0;\n  const bad=()=>{throw Error('Invalid JSON structure.')};\n  try {\n    while(true){\n      const {done,value}=await reader.read();\n      if(done)break;\n      for(let i=0;i<value.length;i++){\n        const ch=value[i];\n        if(phase==='entry'||phase==='metadata'||phase==='name'){\n          if(phase==='metadata'&&!quoted&&!depth&&(ch===','||ch==='}')){\n            JSON.parse(token);token='';phase='after';i--;continue;\n          }\n          if(token.length>=1048576)throw Error('JSON entry or metadata field exceeds 1 Mi characters.');\n          token+=ch;\n          if(quoted){\n            if(escaped)escaped=false;\n            else if(ch==='\\\\')escaped=true;\n            else if(ch==='\"'){\n              quoted=false;\n              if(phase==='name'){field=JSON.parse(token);token='';phase='colon'}\n            }\n          }else if(ch==='\"')quoted=true;\n          else if(ch==='{'||ch==='[')depth++;\n          else if(ch==='}'||ch===']'){\n            if(--depth<0)bad();\n            if(phase==='entry'&&depth===0){\n              accept(JSON.parse(token));token='';phase='comma';\n            }\n          }\n          continue;\n        }\n        if(/[ \\t\\r\\n]/.test(ch))continue;\n        if(phase==='root'&&ch==='{'){wrapped=true;phase='key'}\n        else if(phase==='key'&&ch==='\"'){phase='name';token=ch;quoted=true}\n        else if(phase==='colon'&&ch===':')phase='value';\n        else if(phase==='value'&&field!==key){phase='metadata';i--}\n        else if((phase==='root'||phase==='value')&&ch==='['&&!found){found=true;phase='first'}\n        else if(ch===']'&&(phase==='first'||phase==='comma'))phase=wrapped?'after':'done';\n        else if(ch==='}'&&phase==='after'&&found)phase='done';\n        else if(ch===','&&phase==='after')phase='key';\n        else if(ch===','&&phase==='comma')phase='next';\n        else if(ch==='{'&&(phase==='first'||phase==='next')){recordStart()}\n        else bad();\n      }\n    }\n    if(phase!=='done')throw Error('Incomplete JSON file.');\n  }finally{await reader.cancel().catch(()=>{});}\n  function recordStart(){token='{';depth=1;phase='entry'}\n}\nconst empty = () => ({followers:[], following:[], pending:[], parts:0, duplicates:0, hasPending:false});\nfunction username(entry) {\n  const item = entry?.string_list_data?.[0] || entry;\n  let value = item?.value || entry?.title || entry?.username;\n  if (!value && item?.href) {\n    const match = String(item.href).match(/^https:\\/\\/(?:www\\.)?instagram\\.com\\/(?:_u\\/)?([\\w.]+)\\/?(?:[?#].*)?$/i);\n    value = match?.[1];\n  }\n  if(typeof value !== 'string' || !/^@?[a-z0-9._]{1,30}$/i.test(value.trim()))\n    throw Error('Invalid username in archive. Check the file format.');\n  return value.trim().replace(/^@/,'').toLowerCase();\n}\nasync function parseFiles(files, older=false) {\n  const result=empty(), parts=new Set(), seen={followers:new Set(),following:new Set(),pending:new Set()};\n  let hasFollowing=false;\n  for(const file of files){\n    const name=file.name.toLowerCase(), part=/^followers(?:_(\\d+))?\\.json$/.exec(name);\n    let kind;\n    if(part) {\n      const n=Number(part[1]||1);\n      if(!Number.isSafeInteger(n)||n<1||parts.has(n)) throw Error('Check for duplicate or invalid follower file numbers.');\n      parts.add(n); kind='followers';\n    } else if(!older && name==='following.json' && !hasFollowing){hasFollowing=true;kind='following'}\n    else if(!older && name==='pending_follow_requests.json' && !result.hasPending){result.hasPending=true;kind='pending'}\n    else throw Error('Choose only the requested JSON files, once each.');\n    const key={followers:'relationships_followers',following:'relationships_following',pending:'relationships_follow_requests_sent'}[kind];\n    await readEntries(file,key,entry=>{\n      const user=username(entry);\n      if(seen[kind].has(user)){result.duplicates++;return}\n      if(seen[kind].size>=1000000)throw Error('Use InstaLens Disk Mode above one million usernames per list.');\n      seen[kind].add(user); result[kind].push(user);\n    });\n  }\n  if(!parts.size||(!older&&!hasFollowing))throw Error(older?'Choose older followers files.':'Select following.json and all follower files together.');\n  for(let i=1;i<=parts.size;i++) if(!parts.has(i)) throw Error('Missing followers_'+i+'.json. Select every part.');\n  result.parts=parts.size;\n  return result;\n}\nfunction groups(data,previous,stars){\n  const f=new Set(data.followers),g=new Set(data.following);\n  return {'Not Following Back':data.following.filter(x=>!f.has(x)),Fans:data.followers.filter(x=>!g.has(x)),\n    Friends:data.following.filter(x=>f.has(x)),Followers:data.followers,Following:data.following,\n    'New Unfollowers':previous?.filter(x=>!f.has(x))||[],Pending:data.pending,Whitelist:[...stars]};\n}\nlet data=empty(),older=null,stars=new Set(),lists=groups(data,older,stars),cache=null,info='',loaded=false;\nfunction query(m){\n const source=lists[m.tab],key=m.q+'|'+m.sort;\n if(cache?.source===source&&key===cache.key)return cache.rows;\n let rows=m.q?source.filter(x=>x.includes(m.q)):source;\n if(m.sort){if(rows===source)rows=rows.slice();rows.sort();if(m.sort===2)rows.reverse()}\n cache={source,key,rows};return rows;\n}\nfunction reply(m){\n const rows=query(m),start=50*Math.min(Math.max(0,m.page),Math.max(0,Math.ceil(rows.length/50)-1));\n const counts=Object.fromEntries(Object.entries(lists).map(([k,v])=>[k,v.length]));\n postMessage({id:m.id,counts,info,imported:!!m.files,start,total:rows.length,visible:rows.slice(start,start+50).map(u=>[u,stars.has(u)]),loaded,compared:!!older,pending:data.hasPending,tab:m.tab});\n}\nonmessage=async({data:m})=>{\n try{\n   if(m.token){\n     try{postMessage({token:m.token,result:await historyRequest(m.payload,loaded?data:null)})}\n     catch(e){postMessage({token:m.token,problem:e.message})}\n     return;\n   }\n   if(m.files){\n     const next=await parseFiles(m.files,m.compare);\n     if(m.compare){older=next.followers;info='Compared with '+older.length+' earlier followers.'}\n     else{data=next;older=null;stars.clear();loaded=true;info=(m.sample?'Sample data':'Archive loaded')+' · '+data.parts+' follower file(s) · '+data.duplicates+' duplicate(s) removed. Counts reflect selected files only.'}\n     lists=groups(data,older,stars);cache=null;\n   }\n   if(m.star){if(stars.has(m.star))stars.delete(m.star);else stars.add(m.star);lists.Whitelist=[...stars]}\n   if(m.format){\n     const rows=query(m);\n     if(m.format==='copy'){postMessage({copy:rows.join('\\n'),count:rows.length});return}\n     const json=m.format==='json',chunks=[json?'[':'username'];\n     for(let i=0;i<rows.length;i+=5000){\n       const slice=rows.slice(i,i+5000);\n       chunks.push(json?(i?',':'')+slice.map(username=>JSON.stringify({username})).join(','):'\\r\\n'+slice.join('\\r\\n'));\n     }\n     if(json)chunks.push(']');\n     postMessage({blob:new Blob(chunks,{type:json?'application/json':'text/csv'}),file:'instalens-'+m.tab.toLowerCase().replaceAll(' ','-')+'.'+m.format});return;\n   }\n   reply(m);\n }catch(e){postMessage({id:m.id,error:e.message})}\n};\n\n}\nconst $=id=>document.getElementById(id);\nconst url=URL.createObjectURL(new Blob(['('+archiveWorker.toString()+')()'],{type:'text/javascript'}));\nconst worker=new Worker(url);\nURL.revokeObjectURL(url);\nlet active='Not Following Back',page=0,revision=0,busy=false,timer,latest;\nfunction status(text,error=false){$('info').textContent=text;$('info').className=error?'error':''}\nfunction element(tag,text,cls=''){const el=document.createElement(tag);el.textContent=text;el.className=cls;return el}\nfunction button(text,fn,cls){const el=element('button',text,cls);el.onclick=fn;return el}\nfunction request(extra={}){\n if(busy)return;\n clearTimeout(timer);\n if(extra.files){busy=true;$('stats').nextElementSibling.inert=true;status('Reading files locally…');$('choose').disabled=$('demo').disabled=true;}\n worker.postMessage({id:extra.format?revision:++revision,tab:active,page,q:$('q').value.trim().toLowerCase().replace(/^@/,''),sort:$('order').selectedIndex,...extra});\n}\nfunction load(files,compare=false,sample=false){\n if(!files.length||busy||changing)return;\n pendingSource=compare?source:sample?'sample':labelKey()||'local';\n pendingCompare=compare;\n if(compare&&source!=='local'&&source!=='sample'&&labelKey()!==source)return status('Restore the loaded account label or reload the correct full archive.',true);\n if(compare&&source==='sample'&&!sample)return status('Load a personal archive before comparing older files.',true);\n saveReady=false;$('savepoint').disabled=true;\n selectedBytes=[...files].reduce((n,f)=>n+f.size,0);\n selectionOnly=!compare;overLimit=false;\n const choice=diagnostics();\n if(choice.disk&&!(navigator.deviceMemory&&navigator.deviceMemory<=4&&selectedBytes>128*1048576)){\n   $('device').closest('details').open=true;\n   if(!sample&&selectedBytes<=512*1048576&&!confirm('Disk Mode recommended. '+choice.reason+' Continue in Browser Mode anyway?')){\n     rejectSelection();status('Import skipped. Current results unchanged. See Disk-Mode.md for setup.');return;\n   }\n }\n if([...files].reduce((sum,f)=>sum+f.size,0)>512*1024*1024){\n   rejectSelection();status('Large input. Use InstaLens Disk Mode for files over 512 MiB. Current results unchanged.',true);return;\n }\n if(!sample&&navigator.deviceMemory&&navigator.deviceMemory<=4&&selectedBytes>128*1048576){\n   rejectSelection();status('Large import blocked on low-memory devices. Use desktop Disk Mode.',true);return;\n }\n request({files:[...files],sample,compare,tab:compare?'New Unfollowers':'Not Following Back',page:0,q:'',sort:0});\n}\nfunction unlock(){\n busy=false;$('stats').nextElementSibling.inert=false;$('choose').disabled=$('demo').disabled=false;\n}\nworker.onerror=()=>{saveReady=false;$('savepoint').disabled=true;for(const p of pendingOps.values())p.reject(Error('Worker stopped. Reopen the viewer.'));pendingOps.clear();unlock();status('Worker unavailable. Reopen in a current browser.',true)};\nworker.onmessage=async({data:r})=>{\n if(r.token){\n   const entry=pendingOps.get(r.token);pendingOps.delete(r.token);\n   if(entry)r.problem?entry.reject(Error(r.problem)):entry.resolve(r.result);\n   return;\n }\n if(r.blob){const a=element('a','');a.href=URL.createObjectURL(r.blob);a.download=r.file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return}\n if('copy' in r){try{await navigator.clipboard.writeText(r.copy);status('Copied '+r.count+' usernames.')}catch{status('Use CSV or JSON if clipboard access is blocked.',true)}return}\n if(r.id!==revision)return;\n if(r.error){if(busy)rejectSelection();unlock();status(r.error+' Current results unchanged.',true);return}\n if(r.imported){\n   selectionOnly=false;\n   if(!pendingCompare){\n     activeBytes=selectedBytes;source=pendingSource;\n     $('loadedProfile').textContent='Active lists · '+(source==='sample'?'Sample data':source==='local'?'Unlabelled archive':'@'+source.slice(1));\n     if(profile!==source){\n       profile=source;archiveHistory=[];$('insights').replaceChildren();\n       archiveHistory=await analyticsCall({op:'list'});\n       otherUsage=await analyticsCall({op:'usage'});\n       drawArchive();\n     }\n   }else selectedBytes=activeBytes;\n   saveReady=source===profile&&source!=='local'&&!pendingCompare;\n   refreshStorage();\n } if(busy){unlock();$('q').value='';$('order').selectedIndex=0}\n latest=r;if(diagnostics().disk&&r.imported)$(\"device\").closest(\"details\").open=true;active=r.tab;page=r.start/50;\n status((r.loaded&&source==='local'?'Viewing only. Enter an account label and reimport to save history. ':'')+(r.info||'Files stay in this tab. No login or internet required.'));\n const c=r.counts;\n $('stats').replaceChildren(...Object.entries({Followers:c.Followers,Following:c.Following,Friends:c.Friends,'Follow ratio':c.Following?(c.Followers/c.Following).toFixed(2)+'×':'—'}).map(([k,v])=>{const a=element('article','');a.append(element('small',k),element('strong',typeof v==='number'?v.toLocaleString('en-US'):v));return a}));\n $('tabs').replaceChildren(...Object.keys(c).map(k=>button(k+' ('+c[k].toLocaleString('en-US')+')',()=>{active=k;page=0;$('q').value='';request()},active===k?'active':'')));\n $('tip').replaceChildren();\n if(active==='New Unfollowers'){\n   $('tip').textContent=!r.loaded?'Load your current archive first.':r.compared?'Missing usernames may also be renamed or unavailable. ':'Compare with an older export from the same account. ';\n   if(r.loaded&&source==='sample')$('tip').textContent='Import your current personal archive before comparing older exports.';else if(r.loaded)$('tip').append(button('Choose older followers',()=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.multiple=true;input.onchange=()=>load(input.files,true);input.click()}));\n }\n if(active==='Pending'&&!r.pending)$('tip').textContent='Include pending_follow_requests.json with the other files to see sent requests.';\n if(!r.star)$('list').scrollTop=0;\n $('list').replaceChildren(...r.visible.map(([u,saved])=>{\n   const row=element('div','','row'),name=element('b','@'+u);name.prepend(element('span',u[0].toUpperCase(),'avatar'));\n   row.append(name,button(saved?'★ Saved':'☆ Save',()=>request({star:u})));return row;\n }));\n if(!r.total)$('list').append(element('p',r.loaded?'No matching accounts.':'Choose files or try the sample to see your lists.'));\n $('page').textContent=r.total?(r.start+1)+'–'+(r.start+r.visible.length)+' of '+r.total.toLocaleString('en-US'):'0 accounts';\n $('prev').disabled=!page;$('next').disabled=r.start+50>=r.total;\n $('jump').value=page+1;$('jump').max=Math.max(1,Math.ceil(r.total/50));\n for(const id of ['csv','json','copy'])$(id).disabled=!r.total;\n};\n$('choose').onclick=()=>$('files').click();\n$('files').onchange=e=>{load(e.target.files);e.target.value=''};\n$('pick').ondragover=e=>e.preventDefault();\n$('pick').ondrop=e=>{e.preventDefault();load(e.dataTransfer.files)};\n$('reset').onclick=()=>location.reload();\n$('q').oninput=()=>{page=0;clearTimeout(timer);timer=setTimeout(()=>request(),120)};\n$('order').onchange=()=>{page=0;request()};\n$('prev').onclick=()=>{page--;request()};$('next').onclick=()=>{page++;request()};\n$('jump').onchange=e=>{page=Math.max(0,Math.floor(Number(e.target.value)||1)-1);request()};\nfor(const format of ['csv','json','copy'])$(format).onclick=()=>request({format});\n$('demo').onclick=()=>load(Object.entries(sampleFiles).map(([name,obj])=>new File([JSON.stringify(obj)],name)),false,true);\nfunction series(items,period){\n  const bins=new Map();\n  for(const item of items){\n    const d=new Date(item.timestamp);\n    if(period==='week') d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);\n    const key=period==='scan'?item.timestamp:d.toISOString().slice(0,period==='month'?7:10);\n    bins.set(key,item);\n  }\n  return [...bins.values()];\n}\nfunction showLarge(host,history,api,remove){\n  const archive=true;\n  let generation=0,lookupId=0,rowsId=0,searchTimer;\n  const disk=!remove;\n  function error(e){\n    const el=host.querySelector('[data-problem]')||host;\n    el.textContent=e.message||'Analytics unavailable.';\n  }\n  const groups={newFollowers:'New followers',missingFollowers:'Lost followers',newFollowing:'New following',removedFollowing:'Removed following',newMutuals:'New mutuals',brokenMutuals:'Broken mutuals'};\n  const fmt=t=>new Date(t).toISOString().slice(0,archive?10:19).replace('T',' ');\n  const num=x=>x.toLocaleString('en-US');\n  const delta=x=>(x>0?'+':'')+num(x);\n  let from=0,to=history.length-1,period='scan',group='newFollowers',page=0,selected='',query='';\n  const $=selector=>host.querySelector(selector);\n  const setHtml=(target,markup)=>{target.innerHTML=markup};\n  const subtitle=disk?'Disk Mode · Read only · Username matching':'Archive dates · Username matching · This tab only';\n  const options=(start,end,value)=>history.map((h,i)=>i>=start&&i<=end?'<option value=\"'+i+'\" '+(value===i?'selected':'')+'>'+fmt(h.timestamp)+'</option>':'').join('');\n  async function draw(){\n    const active=++generation;\n    ++lookupId;++rowsId;clearTimeout(searchTimer);\n    const pending=document.createElement('p');\n    pending.setAttribute('role','status');pending.dataset.progress='';\n    pending.textContent='Comparing snapshots locally…';\n    host.replaceChildren(pending);\n    const ready=history.length>=2;\n    const range=history.slice(from,to+1);\n    const first=range[0],last=range.at(-1);\n    const request=payload=>api({...payload,from:first?.timestamp,to:last?.timestamp});\n    const counts=ready?await request({op:'compare'}):[];\n    if(active!==generation)return;\n    const d=ready?{netGrowth:last.followers.length-first.followers.length,...Object.fromEntries(Object.keys(groups).map((k,i)=>[k,{length:counts[i]}]))}:null;\n    const rate=ready&&last.following.length?100*last.mutuals/last.following.length:null;\n    const metric=(name,n,desc)=>'<div class=\"box metric\"><small>'+name+'</small><b>'+n+'</b><small>'+desc+'</small></div>';\n    setHtml(host,`\n      <div role=\"status\" data-problem></div><div class=\"flex\"><div><div class=\"eyebrow\">Audience analytics</div><h2>Connection trends</h2><small>${subtitle}</small></div>\n      ${ready?`<div class=\"tools\"><label>From<select data-from>${options(0,to-1,from)}</select></label><label>To<select data-to>${options(from+1,history.length-1,to)}</select></label><button data-all>All dates</button></div>`:''}</div>\n      ${ready?`<div class=\"grid\">\n      ${metric('Followers',num(last.followers.length),'Started at '+num(first.followers.length))}\n      ${metric('Net growth',delta(d.netGrowth),num(d.newFollowers.length)+' gained · '+num(d.missingFollowers.length)+' lost')}\n      ${metric('Following',num(last.following.length),delta(last.following.length-first.following.length)+' over period')}\n      ${metric('Follow-back rate',rate===null?'—':rate.toFixed(1)+'%',num(last.mutuals)+' mutual connections')}\n      </div>\n      <div class=\"split\"><div class=\"box\"><div class=\"flex\"><h3>Follower growth</h3><select aria-label=\"Chart interval\" data-period><option value=\"scan\">Every snapshot</option><option value=\"day\">Daily</option><option value=\"week\">Weekly</option><option value=\"month\">Monthly</option></select></div>\n      <div data-chart></div></div>\n      <div class=\"box\"><h3>What changed</h3><div class=\"groups\">${Object.entries(groups).map(([key,title])=>'<button data-group=\"'+key+'\">'+title+'<span class=\"chip '+(/missing|removed|broken/.test(key)?'loss':'')+'\">'+num(d[key].length)+'</span></button>').join('')}</div></div></div>\n      <div class=\"split\"><div class=\"box\"><div class=\"flex\"><h3 data-title></h3><input type=\"search\" data-search aria-label=\"Username prefix\" placeholder=\"Username prefix\"></div><div class=\"scroll\" data-rows></div><div class=\"flex\"><button data-prev>Previous</button><small data-page></small><button data-next>Next</button></div></div>\n      <div class=\"box\"><h3>Relationship timeline</h3><form class=\"tools\" style=\"margin-top:10px\"><input aria-label=\"Find account\" placeholder=\"Exact username\" maxlength=\"31\" style=\"flex:1 1 110px\" required><button>Find</button></form><div data-detail></div></div></div>`\n      :'<div class=\"box history\"><h3>'+history.length+' of 2 snapshots</h3><p class=\"empty\">'+(archive?'Load followers and following from one account. Save two different export dates to compare them.':'Complete two scans on different occasions to see growth. Cached and incomplete lists are not new snapshots.')+'</p></div>'}\n      <div class=\"box history\"><div class=\"flex\"><h3>Snapshot history · ${history.length}</h3>${history.length&&!disk?'<button data-clear>Clear history</button>':''}</div><div class=\"scroll\" data-history></div><small>${disk?'Completed databases · File identity checked. Account ownership and export completeness remain unverified.':'Up to 90 snapshots within 192 MiB of packed history. Delete dates to free space.'}</small></div>\n      <p class=\"public-note\">Changes compare the selected endpoints. A missing account may have been renamed, deactivated or omitted. Dates show observations, not the time someone unfollowed. Follow-back rate is mutuals divided by following.</p>`);\n    const list=$('[data-history]');\n    for(let i=history.length-1;i>=0;i--){\n      const h=history[i],line=document.createElement('div');\n      line.className='line';\n      line.innerHTML='<b>'+fmt(h.timestamp)+'</b><small>'+num(h.followers.length)+' followers · '+num(h.following.length)+' following</small><button>Delete</button>';\n      if(disk)line.querySelector('button').remove();else line.querySelector('button').onclick=()=>{if(confirm('Delete the snapshot from '+fmt(h.timestamp)+'?'))remove(h.timestamp)};\n      list.append(line);\n    }\n    if(history.length&&!disk)$('[data-clear]').onclick=()=>{if(confirm('Delete these snapshots? Current lists will stay available.'))remove(null)};\n    if(!ready)return;\n    const change=()=>{page=0;query='';selected='';draw().catch(error)};\n    $('[data-from]').onchange=e=>{from=Number(e.target.value);change()};\n    $('[data-to]').onchange=e=>{to=Number(e.target.value);change()};\n    $('[data-all]').onclick=()=>{from=0;to=history.length-1;change()};\n    function plot(){\n      const pts=series(range,period),values=pts.map(h=>h.followers.length);\n      const lo=Math.min(...values),hi=Math.max(...values),step=Math.max(1,Math.ceil((hi-lo)/4));\n      const base=Math.max(0,Math.floor((hi+lo)/2)-2*step);\n      const width=$('[data-chart]').clientWidth<420?300:560;\n      const coords=pts.map((h,i)=>[pts.length===1?width/2:48+(width-65)*(h.timestamp-pts[0].timestamp)/(pts.at(-1).timestamp-pts[0].timestamp),193-42*(values[i]-base)/step]);\n      const line=coords.map(c=>c.join(',')).join(' ');\n      const label=h=>fmt(h.timestamp).slice(0,10);\n      setHtml($('[data-chart]'),`<svg class=\"chart\" viewBox=\"0 0 ${width} 224\" role=\"img\" aria-label=\"Followers from ${values[0]} to ${values.at(-1)} across ${pts.length} observations\"><defs><linearGradient id=\"iaFade\" x2=\"0\" y2=\"1\"><stop stop-color=\"#8966ed\" stop-opacity=\".29\"/><stop offset=\"1\" stop-color=\"#8966ed\" stop-opacity=\".025\"/></linearGradient></defs>\n      ${[0,1,2,3,4].map(i=>'<path d=\"M48 '+(193-i*42)+'H'+(width-12)+'\" stroke=\"#e6e7f1\" stroke-dasharray=\"4 4\"/><text x=\"0\" y=\"'+(197-i*42)+'\" font-size=\"11\" fill=\"#55617a\">'+num(base+i*step)+'</text>').join('')}\n      <polygon points=\"48,193 ${line} ${width-17},193\" fill=\"url(#iaFade)\"/><polyline fill=\"none\" stroke=\"#7045d4\" stroke-linejoin=\"round\" stroke-width=\"3\" points=\"${line}\"/>\n      ${coords.map(([x,y],i)=>'<circle cx=\"'+x+'\" cy=\"'+y+'\" r=\"'+(pts.length>35?2:4)+'\" stroke=\"#734dd4\" fill=\"white\" stroke-width=\"2\"><title>'+fmt(pts[i].timestamp)+' · '+values[i]+' followers</title></circle>').join('')}\n      <text x=\"46\" y=\"216\" fill=\"#58657c\" font-size=\"11\">${label(pts[0])}</text><text x=\"${width-12}\" y=\"216\" fill=\"#58657c\" font-size=\"11\" text-anchor=\"end\">${pts.length>1?label(pts.at(-1)):''}</text></svg>\n      <div class=\"flex\"><small>${pts.length} points · Last observation per interval</small><span class=\"chip\">Peak ${num(hi)}</span></div>`);\n    }\n    $('[data-period]').value=period;\n    $('[data-period]').onchange=e=>{period=e.target.value;plot()};plot();\n    async function detail(name){\n      const seq=++lookupId;\n      const target=$('[data-detail]');\n      target.textContent='Checking timeline…';\n      const points=/^[a-z0-9._]{1,30}$/.test(name)?await request({op:'timeline',name}):[];\n      if(active!==generation||seq!==lookupId)return;\n      if(!points.some(p=>p.status!=='Not listed')){target.textContent='No match in these dates.';return}\n      const tag=document.createElement('b');tag.className='line';tag.textContent='@'+name;\n      const changes=document.createElement('div');changes.className='scroll';target.replaceChildren(tag,changes);\n      for(const point of points.reverse()){\n        const row=document.createElement('div');row.className='line';\n        const text=document.createElement('small');text.textContent=fmt(point.timestamp);\n        row.append(text,point.status);changes.append(row);\n      }\n    }\n    $('form').onsubmit=e=>{e.preventDefault();detail($('form input').value.trim().toLowerCase().replace(/^@/,'')).catch(error)};\n    async function rows(){\n      const seq=++rowsId;++lookupId;\n      clearTimeout(searchTimer);\n      for(const b of host.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===group));\n      const container=$('[data-rows]');\n      $('[data-prev]').disabled=$('[data-next]').disabled=true;\n      container.textContent='Loading…';\n      $('[data-detail]').textContent='Find an account to see its history.';\n      $('[data-page]').textContent='';\n      $('[data-title]').textContent=groups[group];\n      if(!/^[a-z0-9._]{0,30}$/.test(query)){container.textContent='Use a valid username prefix.';return}\n      const result=await request({op:'page',group:Object.keys(groups).indexOf(group),offset:page*25,q:query});\n      if(active!==generation||seq!==rowsId)return;\n      const {rows:visible,total,start}=result;\n      page=Math.floor(start/25);\n      $('[data-title]').textContent=groups[group]+' · '+num(total);\n      container.replaceChildren();container.scrollTop=0;\n      if(!visible.length)container.textContent=query?'No matches.':'No changes in this category.';\n      for(const name of visible){\n        const row=document.createElement('div');row.className='line';\n        const btn=document.createElement('button');btn.className='name';btn.textContent='@'+name;\n        btn.onclick=()=>{detail(name).catch(error);if(host.clientWidth<700)$('[data-detail]').scrollIntoView({block:'nearest'})};\n        row.append(btn,'›');container.append(row);\n      }\n      $('[data-prev]').disabled=page===0;$('[data-next]').disabled=start+25>=total;\n      $('[data-page]').textContent=total?'Page '+num(page+1)+' of '+num(Math.ceil(total/25)):'0 results';\n      if(visible.length)await detail(visible[0]);\n    }\n    const show=()=>rows().catch(error);\n    for(const b of host.querySelectorAll('[data-group]'))b.onclick=()=>{group=b.dataset.group;query='';$('[data-search]').value='';page=0;show()};\n    $('[data-search]').oninput=e=>{query=e.target.value.trim().toLowerCase().replace(/^@/,'');page=0;++rowsId;clearTimeout(searchTimer);searchTimer=setTimeout(show,150)};\n    $('[data-prev]').onclick=()=>{page--;show()};$('[data-next]').onclick=()=>{page++;show()};show();\n  }\n  draw().catch(error);\n}\n// Conservative guidance, separate from the importer's fixed limits.\nfunction modeGuide(ram,bytes,rows,history){\n  const unit=1048576;\n  const known=Number.isFinite(ram)&&ram>0;\n  const [files,names]=!known?[32,100000]:ram<=2?[16,50000]:ram<=4?[32,100000]:ram<8?[64,250000]:[128,500000];\n  const reasons=[];\n  if(bytes>512*unit)reasons.push('Selection exceeds the 512 MiB browser limit.');\n  else if(bytes>files*unit)reasons.push('Selected files exceed '+files+' MiB.');\n  if(rows>1000000)reasons.push('Browser limit exceeded (1,000,000 names per list).');\n  else if(rows>names)reasons.push('A list exceeds '+names.toLocaleString('en-US')+' names.');\n  if(history>128*unit)reasons.push('Packed history exceeds 128 MiB.');\n  const disk=reasons.length>0;\n  const reason=disk?reasons.join(' '):bytes||rows?'Within the suggested range.':'Select JSON files to check their combined size.';\n  return {disk,reason,guide:(known?'Suggested browser range':'RAM unknown · Conservative range')+' · Up to '+names.toLocaleString('en-US')+' names per list and '+files+' MiB combined. Use Disk Mode above either threshold.'};\n}\nlet archiveHistory=[],serial=0,changing=false,selectedBytes=0;\nconst pendingOps=new Map();\nfunction analyticsCall(payload){\n  return new Promise((resolve,reject)=>{\n    const token=++serial;\n    pendingOps.set(token,{resolve,reject});\n    worker.postMessage({token,payload:{profile,...payload}});\n  });\n}\nlet selectionOnly=false,overLimit=false;\nfunction diagnostics(){\n  const mib=n=>(n/1048576).toFixed(1)+' MiB';\n  const ram=navigator.deviceMemory;\n  const used=otherUsage+archiveHistory.reduce((sum,p)=>sum+p.bytes,0);\n  const rows=overLimit?1000001:selectionOnly?0:Math.max(latest?.counts.Followers||0,latest?.counts.Following||0);\n  const result=modeGuide(ram,selectedBytes,rows,used);\n  const label=$('modeLabel');\n  label.textContent=selectionOnly&&!result.disk?'Checking compatibility…':(result.disk?'Disk Mode':'Browser Mode')+' recommended';\n  label.style.color=selectionOnly&&!result.disk?'#475573':result.disk?'#93440a':'#086044';\n  $('modeReason').textContent=selectionOnly&&!result.disk?'File size fits. The recommendation will update once names are counted.':result.reason;\n  $('modeGuide').textContent=result.guide;\n  $('device').textContent='RAM estimate · '+(ram?'~'+ram+' GiB (rounded or capped)':'not reported')+' · Selected files '+mib(selectedBytes)+' · Packed history '+mib(used)+' / 192 MiB';\n  return result;\n}\nlet profile='local',otherUsage=0,saveReady=false,activeBytes=0,source='',pendingSource='',pendingCompare=false;\nfunction labelKey(){\n const name=$('account').value.trim().toLowerCase().replace(/^@/,'');\n if(!/^[a-z0-9._]{1,30}$/.test(name))return '';\n return 'u'+name;\n}\nfunction refreshStorage(){\n const used=archiveHistory.reduce((n,p)=>n+p.bytes,0);\n const fmt=n=>n<1048576?n.toLocaleString('en-US')+' B':(n/1048576).toFixed(2)+' MiB';\n $('profileTitle').textContent=profile==='sample'?'Sample history':profile==='local'?'No account selected':'History · @'+profile.slice(1);\n $('usage').textContent=archiveHistory.length+' / 90 dates · '+fmt(used)+' in this profile · '+fmt(otherUsage)+' in others · 192 MiB shared';\n $('meter').value=(used+otherUsage)/1048576;\n $('sizes').replaceChildren(...archiveHistory.map(p=>element('div',new Date(p.timestamp).toISOString().slice(0,10)+' · '+fmt(p.bytes)+(p.duplicates?' · '+p.duplicates+' duplicates removed':''))));\n $('backup').disabled=!archiveHistory.length;\n $('restore').disabled=profile==='local'||!!archiveHistory.length;\n $('savepoint').disabled=!saveReady||source!==profile;\n $('confidence').textContent=profile==='sample'?'Demo only · Sample snapshots are separate from personal exports.':\n   archiveHistory.length<2?'Comparison pending · Save two complete exports for one account.':\n   archiveHistory.some(p=>!p.followers.length||!p.following.length)?'Review needed · An empty list may indicate missing data.':\n   'Structure checked · '+(archiveHistory.some(p=>p.duplicates)?'Duplicates removed. ':'')+'Username matching only. Ownership and missing final parts cannot be verified.';\n}\nfunction rejectSelection(){\n selectionOnly=false;overLimit=false;selectedBytes=activeBytes;saveReady=false;\n $('savepoint').disabled=true;diagnostics();\n}\nasync function openProfile(key){\n if(!key||busy||changing)return;\n if(key!=='sample'&&key!=='local')$('account').value=key.slice(1);\n if(key!==profile){profile=key;archiveHistory=[];$('insights').replaceChildren();saveReady=false}\n await changeHistory({op:'list'});\n}\n$('switchProfile').onclick=()=>{\n const key=labelKey();\n if(!key)return status('Enter an account label first.',true);\n openProfile(key);\n};\n$('sampleProfile').onclick=()=>openProfile('sample');\n$('backup').onclick=async()=>{\n if(changing||busy||!archiveHistory.length)return;\n const key=profile;\n try{\n  const blob=await analyticsCall({op:'backup'});\n  const link=element('a','');link.href=URL.createObjectURL(blob);link.download='InstaLens-'+key+'.ilens';link.click();\n  setTimeout(()=>URL.revokeObjectURL(link.href),60000);\n }catch(e){status(e.message,true)}\n};\n$('restore').onclick=()=>{if(!busy&&!changing)$('backupFile').click()};\n$('backupFile').onchange=e=>{\n const file=e.target.files[0];e.target.value='';\n if(file&&navigator.deviceMemory&&navigator.deviceMemory<=4&&file.size>128*1048576)return status('Restore large backups on a desktop with more memory.',true);\n if(file&&!archiveHistory.length&&profile!=='local')changeHistory({op:'restore',file});\n};\nrefreshStorage();\nfunction drawArchive(){\n  const container=document.createElement('div');\n  $('insights').replaceChildren(container);\n  showLarge(container,archiveHistory,analyticsCall,time=>changeHistory({op:'remove',time}));\n}\nasync function changeHistory(payload){\n  if(busy||changing)return;\n  changing=true;$('savepoint').disabled=true;$('insights').inert=true;\n  status('Preparing history locally…');\n  try{\n    try{archiveHistory=await analyticsCall(payload)}\n    catch(e){\n      if(payload.op!=='save'||!e.message.startsWith('Identical snapshot')||!confirm(e.message+'. Save the unchanged lists on another date?'))throw e;\n      archiveHistory=await analyticsCall({...payload,allowDuplicate:true});\n    }\n    otherUsage=await analyticsCall({op:'usage'});\n    $('historyPanel').open=true;drawArchive();diagnostics();\n    status(payload.op==='save'?'Snapshot saved in this tab. Load the next full export from the same account.':'Snapshot history updated.');\n  }catch(e){status(e.message,true)}\n  finally{changing=false;refreshStorage();$('insights').inert=false}\n}\n$('savepoint').onclick=()=>{\n  if(!saveReady||source!==profile||profile!=='sample'&&labelKey()!==profile)return status('Select the correct account and reload a full export before saving.',true);\n  const time=$('asof').valueAsNumber;\n  if(!latest?.loaded||busy||changing||!Number.isSafeInteger(time)||time<=0||time>Date.now())return status('Load a full archive and choose a past or current export date.',true);\n  if(archiveHistory.some(x=>x.timestamp===time)&&!confirm('Replace the snapshot on this date?'))return;\n  changeHistory({op:'save',time});\n};\n$('historyPanel').ontoggle=()=>{if($('historyPanel').open&&!$('insights').firstChild)drawArchive()};\ndiagnostics();\n\nrequest();\n</script></html>";
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportWhitelistJson() {
    downloadFile(
      JSON.stringify(
        { exportedAt: new Date().toISOString(), whitelist: state.whitelist },
        null,
        2
      ),
      'instalens-whitelist.json',
      'application/json'
    );
  }

  function importWhitelistJson() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.whitelist)
            ? parsed.whitelist
            : [];
        const set = new Set(state.whitelist.map((u) => String(u).toLowerCase()));
        for (const item of list) {
          const uname = String(typeof item === 'string' ? item : item?.username || '')
            .trim()
            .replace(/^@/, '');
          if (validUsername(uname) && !set.has(uname.toLowerCase())) {
            set.add(uname.toLowerCase());
            state.whitelist.push(uname);
          }
        }
        saveJson(STORAGE_KEYS.whitelist, state.whitelist);
        render();
      } catch (_) {
        alert('Invalid whitelist JSON file.');
      }
    };
    input.click();
  }

  function uploadPendingRequestsJson() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const rawList = Array.isArray(data.relationships_follow_requests_sent)
          ? data.relationships_follow_requests_sent
          : Array.isArray(data)
            ? data
            : [];

        const parsedUsers = [];
        for (const entry of rawList) {
          const sld =
            Array.isArray(entry.string_list_data) && entry.string_list_data[0]
              ? entry.string_list_data[0]
              : entry;
          const username = String(sld.value || entry.title || '')
            .trim()
            .replace(/^@/, '');
          if (validUsername(username)) {
            parsedUsers.push({
              id: username,
              username,
              fullName: sld.timestamp
                ? `Requested: ${new Date(sld.timestamp * 1000).toLocaleDateString()}`
                : 'Pending request',
              avatarUrl: '',
              isVerified: false,
              isPrivate: true,
              profileUrl: profileLink(username)
            });
          }
        }

        state.pendingRequests = parsedUsers;
        state.activeTab = 'pending';
        state.statusText = `Loaded ${parsedUsers.length} pending follow request(s) from ${file.name}.`;
        render();
      } catch (_) {
        alert('Could not read pending_follow_requests.json.');
      }
    };
    input.click();
  }

  const protectedUser = u => state.whitelist.some(name =>
    String(name).toLowerCase() === u.username.toLowerCase());

  async function friendshipRequest(id, write = false) {
    if (getUserIdFromCookie() !== state.scanOwner) throw new Error('Account changed');
    const headers = { 'X-IG-App-ID': '936619743392459', 'X-Requested-With': 'XMLHttpRequest' };
    const options = { credentials: 'include', cache: 'no-store', headers, redirect: 'error' };
    if (write) {
      const csrf = getCsrfToken();
      if (!csrf) throw new Error('Session unavailable');
      headers['X-CSRFToken'] = csrf;
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      options.method = 'POST';
      options.body = 'user_id=' + encodeURIComponent(id);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const action = write ? 'destroy' : 'show';
      const response = await guardedFetch(`/api/v1/friendships/${action}/${id}/`,
        { ...options, signal: controller.signal });
      if (!response.ok) throw new Error(response.status === 429 ? 'Rate limit (HTTP 429)' : 'HTTP ' + response.status);
      const data = await readPayload(response);
      if (data?.status !== 'ok' || data.challenge || data.checkpoint_url) throw new Error('Unexpected or rejected response');
      if (getUserIdFromCookie() !== state.scanOwner) throw new Error('Account changed');
      return data.friendship_status || data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function runBatchUnfollow(usersToProcess) {
    if (state.liveCounts?.disputed || remaining() || sessionEnded || reviewLegacy || storageErrors.size || state.scanning || state.incomplete || state.unfollowing ||
        state.activeTab !== 'not-following-back' || !state.scanOwner) return;
    getComputedLists();
    const {outgoing, incoming} = relationships;
    const eligible = [...new Set(usersToProcess)].filter(u =>
      outgoing.get(keyOf(u)) === u && !incoming.has(keyOf(u)) && /^\d+$/.test(u.id) && /^[a-z0-9._]+$/i.test(u.username) &&
      !protectedUser(u) && state.selectedUsernames.has(u.username.toLowerCase()));
    if (!eligible.length || eligible.length > 50) return alert('Select 1–50 eligible accounts.');
    if (!confirm(`Unfollow ${eligible.length} accounts? [${state.speed}]\n` +
        eligible.map(u => '@' + u.username).join(', '))) return;

    state.unfollowing = true;
    state.stopBatch = false;
    state.review = null; state.details = []; state.liveCounts = null;
    const report = { selected: eligible.length, verified: 0, failed: 0, uncertain: 0, skipped: 0 };
    let reason = '';
    let active = '';
    let pending = false;
    let acknowledged = false;
    const persist = () => saveJson(STORAGE_KEYS.cache, {
      timestamp: Date.now(), lastComplete, userId: state.scanOwner, countsVerified: !state.incomplete && !pending,
      previousFollowerCount: state.previousFollowerCount, newUnfollowers: state.newUnfollowers,
      following: state.following, followers: state.followers
    });
    try {
      for (const [i, target] of eligible.entries()) {
        if (i) await sleep(getSpeedDelay());
        if (state.stopBatch) break;
        active = '@' + target.username;
        if (protectedUser(target)) continue;
        state.statusText = `Checking ${i+1}/${eligible.length} · ${active} · Verified: ${report.verified}`;
        render();
        const before = await friendshipRequest(target.id);
        if (before.following !== true || before.followed_by !== false || before.outgoing_request) {
          state.details.push(active + ' — skipped: relationship changed or incomplete');
          continue;
        }
        await sleep(getSpeedDelay());
        if (state.stopBatch) break;
        if (protectedUser(target)) continue;
        acknowledged = false;
        pending = true;
        if (!persist()) {
          pending = false;
          throw new Error('Storage unavailable');
        }
        await friendshipRequest(target.id, true);
        acknowledged = true;
        await sleep(getSpeedDelay());
        const after = await friendshipRequest(target.id);
        if (after.following === true) {
          pending = false;
          throw new Error('Still following after verification');
        }
        if (after.following !== false || after.outgoing_request) throw new Error('Verification inconclusive');
        pending = false;
        integrity = 'Updated locally';
        report.verified++;
        state.following = state.following.filter(u => u.id !== target.id);
        persist();
      }
    } catch (err) {
      integrity = 'Unverified';
      const message = String(err.message);
      reason = /^(Rate limit \(HTTP 429\)|HTTP \d{3}|Account changed|Storage unavailable|Session unavailable(?:\. Check Instagram and reopen InstaLens\.)?|Unexpected or rejected response|Still following after verification|Verification inconclusive)$/.test(message)
        ? message : 'Network or request error';
      if (pending && (acknowledged || !/^HTTP 4(?!08)\d\d$|^Rate limit/.test(reason))) report.uncertain++;
      else report.failed++;
      state.incomplete = true;
      persist();
      state.details.push(active + ' — ' + reason + '. Scan again before another batch.');
    } finally {
      report.skipped = report.selected - report.verified - report.failed - report.uncertain;
      const label = reason ? 'Stopped: ' + reason : state.stopBatch ? 'Cancelled' : 'Batch finished';
      state.statusText = `${label} · Selected: ${report.selected} · Verified: ${report.verified} · Failed: ${report.failed} · Unverified: ${report.uncertain} · Skipped: ${report.skipped}`;
      state.selectedUsernames.clear();
      state.unfollowing = false;
      render();
    }
    return report;
  }

  function exportRows(rows, format) {
    if (!rows.length) {
      alert('No rows in current view to export.');
      return;
    }
    if (format === 'json') {
      downloadFile(
        JSON.stringify(rows, null, 2),
        `instalens-${state.activeTab}.json`,
        'application/json'
      );
      return;
    }
    const header = ['username', 'full_name', 'is_verified', 'is_private', 'profile_url'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          `"${String(r.username).replace(/"/g, '""')}"`,
          `"${String(r.fullName || '').replace(/"/g, '""')}"`,
          r.isVerified,
          r.isPrivate,
          `"${r.profileUrl}"`
        ].join(',')
      )
    ];
    downloadFile(lines.join('\n'), `instalens-${state.activeTab}.csv`, 'text/csv;charset=utf-8;');
  }

  async function copyUsernames(rows) {
    if (!rows.length) return;
    const dashboard = document.getElementById('instalens-root');
    let message;
    try {
      await navigator.clipboard.writeText(rows.map(r => r.username).join('\n'));
      message = `Copied ${rows.length} username(s) to clipboard.`;
    } catch {
      message = 'Could not copy usernames. Allow clipboard access or export CSV or JSON.';
    }
    if (dashboard && dashboard === document.getElementById('instalens-root') &&
        !state.scanning && !state.unfollowing && getUserIdFromCookie() === owner) {
      state.statusText = message;
      render();
    }
  }

  // Only static markup enters the row template. Set external values as DOM data.
  function populateRow(row, user) {
    const name = user.username;
    const link = row.querySelector('.il-user-link');
    link.textContent = '@' + name;
    const href = profileLink(name);
    if (href) link.href = href;
    const label = row.querySelector('.il-user-sub');
    if (label) label.textContent = user.fullName;
    row.querySelector('.il-star-btn').dataset.toggleKeep = name;
    const box = row.querySelector('input');
    if (box) box.dataset.selectUser = name.toLowerCase();
    const fallback = row.querySelector('.il-avatar-fallback');
    fallback.textContent = (name[0] || '?').toUpperCase();
    const src = avatarLink(user.avatarUrl);
    if (src) {
      const image = document.createElement('img');
      image.className = 'il-avatar';
      image.alt = '@' + name;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = src;
      fallback.before(image);
    }
  }

  function renderPendingBox() {
    return `
      <div class="il-pending-card il-glass">
        <div class="il-pending-top">
          <div>
            <h3>Pending Follow Requests</h3>
            <p class="il-muted">
              Upload <code>pending_follow_requests.json</code> from your Instagram data download to see sent requests still waiting for approval.
            </p>
          </div>
          <button class="il-btn il-scan-btn" data-action="upload-pending-json">
            Upload pending_follow_requests.json
          </button>
        </div>
        <ol class="il-pending-steps">
          <li>Go to Instagram Settings → Accounts Center → Your information and permissions → Download your information.</li>
          <li>Request Followers and following in JSON format and download the ZIP file.</li>
          <li>Extract the file, find <code>connections/followers_and_following/pending_follow_requests.json</code>, and upload it above.</li>
        </ol>
      </div>
    `;
  }

  function renderHowItWorks() {
    const steps = [
      {
        heading: 'Step 1 - Log in & Start a Scan',
        paragraph:
          'Open your logged-in Instagram session and click Scan Now so InstaLens can read your Following and Followers lists directly inside your browser.'
      },
      {
        heading: 'Step 2 - Browse Relationship Tabs & Filters',
        paragraph:
          'Switch across Not Following Back, Fans, Friends, and New Unfollowers, filter by Verified or Private, sort A–Z or Z–A, or search any username.'
      },
      {
        heading: 'Step 3 - Star Accounts to Make Whitelist',
        paragraph:
          'Click the ☆ star button on any account to fill it as ★ and add it to Whitelist. Starred accounts stay protected from batch unfollowing, and clicking ★ again removes them.'
      },
      {
        heading: 'Step 4 - Upload Pending Requests or Export Lists',
        paragraph:
          'Upload pending_follow_requests.json inside the Pending tab to inspect unaccepted sent requests, or export your current list as CSV or JSON.'
      }
    ];

    const glossary = [
      {
        term: 'Following & Followers',
        desc: 'Accounts you follow vs. accounts that follow you. Not Following Back means they do not follow you back; Fans follow you while you do not follow back; Friends follow each other.'
      },
      {
        term: 'Star (☆ / ★) & Whitelist',
        desc: 'Clicking ☆ fills the star to ★ and adds the account to your Whitelist (favorite/safe list) so batch unfollow never removes it.'
      },
      {
        term: 'Pending',
        desc: 'Sent follow requests (usually to private accounts) from your downloaded Instagram JSON archive that have not been accepted yet.'
      },
      {
        term: 'Cache & Speed',
        desc: 'Cache keeps your last scan in your browser so you can open it quickly or wipe it with Clear Cache; Speed sets how gently requests run (Safe, Balanced, or Fast).'
      }
    ];

    return `
      <div class="il-doc-card il-glass">
        <div class="il-doc-header">
          <h2>How InstaLens Works</h2>
          <p class="il-muted">Your private Instagram follower auditor — step-by-step guide and what each term means.</p>
        </div>

        <div class="il-step-flow">
          ${steps
            .map(
              (item) => `
            <div class="il-flow-block il-glass-sub">
              <h3 class="il-flow-title">${item.heading}</h3>
              <div class="il-flow-divider"></div>
              <p class="il-flow-para">${item.paragraph}</p>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="il-end-segment il-glass-sub">
          <h3>What Each Term Means</h3>
          <div class="il-flow-divider"></div>
          <div class="il-glossary-list">
            ${glossary
              .map(
                (g) => `
              <div class="il-glossary-item">
                <div class="il-glossary-term">${g.term}</div>
                <p class="il-glossary-desc">${g.desc}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderPrivacyPage() {
    const items = [
      {
        heading: 'Disclaimer',
        paragraph:
          'InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook. Meta, Instagram and Facebook are trademarks of their respective owners. References to these names describe compatibility only.'
      },
      {
        heading: 'How It Works',
        paragraph:
          'All list comparisons, filtering, whitelist protection, and exports happen directly inside your open browser tab on instagram.com. InstaLens operates with zero external backend servers.'
      },
      {
        heading: 'Data Collection & Storage',
        paragraph:
          "Live mode uses your Instagram session and may load profile images from Meta. No data goes to an InstaLens server. Complete scan history (up to 90 snapshots), scan results, whitelist, speed and cooldown are stored in Instagram site storage on this device. Clear Cache keeps the cooldown."
      },
      {
        heading: 'Usage & Best Practices',
        paragraph:
          'You can audit follower relationships, protect accounts using the ★ star / Whitelist, download Offline Archive to review followers and following locally, and export CSV/JSON reports. To keep your account and session running smoothly, avoid running overly fast batch scans or exceeding normal browsing speeds.'
      },
      {
        heading: 'Copyright & Attribution',
        paragraph: `Copyright © 2026 · Developed by <a href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">${AUTHOR_NAME}</a> · Repository: <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">github.com/shabbirshowne/InstaLens</a>. If you find a bug or need help, share it on the <a href="${ISSUES_URL}" target="_blank" rel="noopener noreferrer">GitHub Issues page</a> or contact <code>${CONTACT_EMAIL}</code>.`
      }
    ];

    return `
      <div class="il-doc-card il-glass">
        <div class="il-doc-header">
          <h2>Privacy & Terms</h2>
          <p class="il-muted">Clear, local-first privacy details arranged step by step from top to bottom.</p>
        </div>

        <div class="il-step-flow">
          ${items
            .map(
              (item) => `
            <div class="il-flow-block il-glass-sub">
              <h3 class="il-flow-title">${item.heading}</h3>
              <div class="il-flow-divider"></div>
              <p class="il-flow-para">${item.paragraph}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function render() {
    if (getUserIdFromCookie() !== owner) return;
    const lists = getComputedLists();
    const filteredUsers = getFilteredUsers(lists);

    const followingCount = state.following.length;
    const followersCount = state.followers.length;
    const ratio = followingCount > 0 ? (followersCount / followingCount).toFixed(2) + 'x' : '0.00x';
    const friendsCount = lists.friends.length;

    const pageKey = JSON.stringify([state.activeTab, state.filters]);
    const pageChanged = lastPageKey !== pageKey;
    lastPageKey = pageKey;
    if (pageChanged) listPage = 0;
    const pageCount = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
    listPage = Math.min(pageCount - 1, Math.max(0, listPage));
    const offset = listPage * PAGE_SIZE;
    const pageUsers = filteredUsers.slice(offset, offset + PAGE_SIZE);
    const selectedCount = pageUsers.filter(u =>
      state.selectedUsernames.has(keyOf(u)) && !lists.whitelistSet.has(keyOf(u))).length;

    const existingRoot = document.getElementById('instalens-root');
    const prevRootScrollTop = existingRoot ? existingRoot.scrollTop : 0;
    const existingList = existingRoot ? existingRoot.querySelector('.il-list') : null;
    const prevListScrollTop = !pageChanged && existingList?.dataset.page === String(listPage) ? existingList.scrollTop : 0;

    const activeElement = document.activeElement;
    const wasSearchFocused =
      activeElement && activeElement.getAttribute('data-action') === 'search-input';
    const prevSelectionStart = wasSearchFocused ? activeElement.selectionStart : null;
    const prevSelectionEnd = wasSearchFocused ? activeElement.selectionEnd : null;

    let root = existingRoot;
    if (!root) {
      root = document.createElement('div');
      root.id = 'instalens-root';
      root.addEventListener('instalens-dispose', closeDashboard);
      const checkAccount = event => {
        if (getUserIdFromCookie() === owner) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        closeDashboard();
        state.stopBatch = true;
        root.remove();
        alert('Account changed. Reopen InstaLens to load the current account.');
      };
      for (const event of ['click', 'change', 'input', 'focusin']) {
        root.addEventListener(event, checkAccount, true);
      }
      document.body.appendChild(root);
      protectionTimer = setInterval(() => {
        if (!root.isConnected || getUserIdFromCookie() !== owner) {
          closeDashboard();
          root.remove();
          return;
        }
        updateProtection(root);
      }, 1000);
    }

    root.innerHTML = `
      <style>
        #instalens-root, #instalens-root * {
          box-sizing: border-box;
          user-select: text !important;
          -webkit-user-select: text !important;
        }
        #instalens-root input[type="checkbox"],
        #instalens-root button,
        #instalens-root select {
          user-select: none !important;
        }
        #instalens-root {
          position: fixed;
          inset: 0;
          z-index: 999999;
          background: rgba(15, 23, 42, 0.56);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          overflow-y: auto;
          padding: 16px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
        }
        .il-shell {
          max-width: 1120px;
          margin: 0 auto;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.85);
          border-radius: 22px;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22);
          padding: 20px;
        }
        .il-glass {
          background: rgba(255, 255, 255, 0.78);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(226, 232, 240, 0.9);
        }
        .il-glass-sub {
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .il-topbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding-bottom: 14px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-brand-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .il-brand-title {
          margin: 0;
          font-size: 25px;
          font-weight: 800;
          background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          letter-spacing: -0.02em;
        }
        .il-badge {
          background: #f1f5f9;
          color: #475569;
          font-size: 11px;
          font-weight: 700;
          padding: 3px 10px;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
        }
        .il-subtitle {
          margin: 4px 0 0;
          font-size: 13px;
          color: #475569;
        }
        .il-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        #instalens-root .il-btn {
          border: 1px solid #cbd5e1;
          background: rgba(255, 255, 255, 0.88);
          color: #1e293b;
          -webkit-text-fill-color: #1e293b;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
        }
        #instalens-root .il-btn:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        #instalens-root .il-btn.active-view {
          background: #1e293b !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border-color: #1e293b !important;
        }
        #instalens-root .il-btn.il-scan-btn {
          background: linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%) !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border: none !important;
          font-weight: 700 !important;
        }
        #instalens-root .il-btn.il-star-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          padding: 0;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #64748b;
          -webkit-text-fill-color: #64748b;
          font-size: 19px;
          line-height: 1;
        }
        #instalens-root .il-btn.il-star-btn:hover {
          border-color: #f59e0b;
          color: #d97706;
          -webkit-text-fill-color: #d97706;
          background: #fffbeb;
        }
        #instalens-root .il-btn.il-star-btn.starred {
          background: #fef3c7 !important;
          color: #d97706 !important;
          -webkit-text-fill-color: #d97706 !important;
          border-color: #f59e0b !important;
          font-weight: 800;
          box-shadow: 0 2px 8px rgba(245, 158, 11, 0.22);
        }
        #instalens-root .il-btn.danger {
          background: #fff1f2;
          color: #be123c;
          -webkit-text-fill-color: #be123c;
          border-color: #fecdd3;
        }
        #instalens-root .il-btn.unfollow-active {
          background: #be123c !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border-color: #be123c !important;
        }
        #instalens-root .il-btn:disabled {
          opacity: 1;
          background: #f1f5f9;
          color: #64748b;
          -webkit-text-fill-color: #64748b;
          border-color: #e2e8f0;
          cursor: not-allowed;
        }
        .il-status-bar {
          margin-top: 14px;
          background: rgba(248, 250, 252, 0.85);
          backdrop-filter: blur(10px);
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 10px 16px;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          font-size: 13px;
          color: #334155;
        }
        .il-status-right {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-select {
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          font-size: 12.5px;
          color: #1e293b;
        }
        .il-stats {
          margin-top: 14px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        #instalens-root .il-counts{margin:16px 0;padding:14px;border:1px solid #d9dfee;border-radius:16px;background:#fff;color:#1d2941}
        #instalens-root .il-counts table{width:100%;table-layout:fixed;font-size:clamp(11px,2vw,15px);font-variant-numeric:tabular-nums}
        #instalens-root .il-counts :is(th,td){padding:9px 2px;text-align:center;overflow-wrap:anywhere;border-bottom:1px solid #edf0f6}
        #instalens-root .il-counts caption{text-align:left;color:#5934a2;font-weight:700}
        #instalens-root .il-counts small{display:block;color:#475569;margin-top:10px}
        .il-stat-card {
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 14px 16px;
          background: rgba(255, 255, 255, 0.84);
          backdrop-filter: blur(10px);
        }
        .il-stat-label {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #64748b;
        }
        .il-stat-val {
          margin-top: 6px;
          font-size: 23px;
          font-weight: 800;
          color: #0f172a;
        }
        .il-panel {
          margin-top: 14px;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          padding: 14px;
          background: rgba(255, 255, 255, 0.82);
          backdrop-filter: blur(12px);
        }
        .il-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-bottom: 14px;
        }
        .il-tab {
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .il-tab:hover {
          background: #f1f5f9;
        }
        .il-tab.active {
          background: #0f172a;
          color: #ffffff;
          border-color: #0f172a;
        }
        .il-pending-card {
          margin-bottom: 14px;
          padding: 16px;
          border-radius: 16px;
        }
        .il-pending-top {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .il-pending-top h3 {
          margin: 0 0 4px;
          font-size: 15px;
          color: #0f172a;
        }
        .il-pending-steps {
          margin: 12px 0 0;
          padding-left: 18px;
          font-size: 12px;
          line-height: 1.6;
          color: #334155;
        }
        .il-toolbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding-bottom: 12px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-filters {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-filter-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: rgba(255, 255, 255, 0.86);
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          cursor: pointer;
        }
        .il-filter-pill.is-active {
          background: #eff6ff;
          border-color: #3b82f6;
          color: #1d4ed8;
        }
        .il-right-tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-search {
          padding: 7px 14px;
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          font-size: 12.5px;
          min-width: 170px;
          color: #0f172a;
          background: #ffffff;
        }
        .il-list {
          margin-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: 430px;
          overflow-y: auto;
        }
        .il-row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.86);
        }
        .il-user-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .il-avatar-wrap {
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 999px;
          overflow: hidden;
          border: 1px solid #cbd5e1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: #f1f5f9;
        }
        .il-avatar {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .il-avatar-fallback {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          color: #334155;
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .il-avatar + .il-avatar-fallback {
          position: absolute;
          inset: 0;
        }
        .il-user-name-line {
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .il-user-link {
          font-weight: 700;
          color: #0f172a;
          text-decoration: none;
          font-size: 13.5px;
        }
        .il-user-link:hover {
          text-decoration: underline;
        }
        .il-user-sub {
          font-size: 12px;
          color: #64748b;
        }
        .il-tag {
          font-size: 11px;
          font-weight: 600;
          padding: 2px 9px;
          border-radius: 999px;
          background: #f1f5f9;
          color: #475569;
        }
        .il-doc-card {
          margin-top: 14px;
          border-radius: 18px;
          padding: 18px;
        }
        .il-doc-header {
          padding-bottom: 10px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-doc-header h2 {
          margin: 0 0 4px;
          font-size: 19px;
          color: #0f172a;
        }
        .il-step-flow {
          margin-top: 14px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .il-flow-block {
          padding: 15px 18px;
          border: 1px solid #e2e8f0;
          border-radius: 15px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .il-flow-title {
          margin: 0;
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
        }
        .il-flow-divider {
          height: 1px;
          width: 100%;
          background: #e2e8f0;
        }
        .il-flow-para {
          margin: 0;
          font-size: 13px;
          line-height: 1.6;
          color: #334155;
        }
        .il-flow-para a {
          color: #2563eb;
          font-weight: 600;
        }
        .il-end-segment {
          margin-top: 16px;
          padding: 16px 18px;
          border: 1px solid #cbd5e1;
          border-radius: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .il-end-segment h3 {
          margin: 0;
          font-size: 15px;
          color: #0f172a;
        }
        .il-glossary-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .il-glossary-item {
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(248, 250, 252, 0.85);
          border-bottom: 1px solid #e2e8f0;
        }
        .il-glossary-item:last-child {
          border-bottom: none;
        }
        .il-glossary-term {
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 3px;
        }
        .il-glossary-desc {
          margin: 0;
          font-size: 12.5px;
          line-height: 1.55;
          color: #334155;
        }
        .il-footer-note {
          margin-top: 16px;
          padding: 12px 16px;
          border-radius: 14px;
          background: rgba(248, 250, 252, 0.85);
          backdrop-filter: blur(8px);
          border: 1px solid #e2e8f0;
          font-size: 12px;
          color: #475569;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }
        .il-footer-note a {
          color: #0f172a;
          font-weight: 700;
          text-decoration: none;
        }
        .il-footer-note a:hover {
          text-decoration: underline;
        }
        .il-muted {
          color: #64748b;
          font-size: 12.5px;
        }

        @media (max-width: 820px) {
          .il-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 540px) {
          #instalens-root {
            padding: 8px;
          }
          .il-shell {
            padding: 14px;
            border-radius: 16px;
          }
          .il-stats {
            grid-template-columns: 1fr 1fr;
            gap: 8px;
          }
          .il-search {
            width: 100%;
            min-width: 0;
          }
        }
        #instalens-root {background:#101932d9;overscroll-behavior:contain;color-scheme:light;font-size:14px;line-height:1.45}
        #instalens-root .il-shell {background:#f6f8fc;box-shadow:0 18px 60px #080d2438;overflow-wrap:anywhere}
        #instalens-root :is(.il-shell,.il-glass,.il-glass-sub,.il-panel){backdrop-filter:none;-webkit-backdrop-filter:none}
        .il-shell :is(.il-topbar,.il-toolbar,.il-status-bar,.il-actions,.il-right-tools,.il-status-right,.il-filters){flex-wrap:wrap;gap:8px}
        #instalens-root .il-topbar{margin-bottom:16px;gap:12px}
        #instalens-root .il-actions {justify-content:flex-start}
        #instalens-root :is(button,input,select){font-family:inherit;max-width:100%;accent-color:#6941b9}
        #instalens-root :is(button,select,.il-search){min-height:38px;transition:background-color .15s,border-color .15s,box-shadow .15s}
        #instalens-root :focus-visible{outline:3px solid #8551da;outline-offset:2px}
        #instalens-root .il-stat-card{border-radius:15px;background:#fff;box-shadow:0 3px 10px #21376208;border:1px solid #dfe6f1;border-top:3px solid #7552ba}
        #instalens-root .il-stat-card:nth-child(2){border-top-color:#d63b78}
        #instalens-root .il-stat-card:nth-child(3){border-top-color:#dd8626}
        #instalens-root .il-stat-card:nth-child(4){border-top-color:#168979}
        #instalens-root .il-stat-val{font-variant-numeric:tabular-nums;letter-spacing:-.03em}
        #instalens-root [data-protection]{padding:10px 14px;border-radius:12px;background:#eee9fc;color:#50378f;font-weight:650;font-variant-numeric:tabular-nums}
        #instalens-root [data-protection][data-tone=warning]{background:#fff1d7;color:#844407}
        #instalens-root [data-protection][data-tone=ok]{background:#daf6ee;color:#075948}
        #instalens-root .il-status-message{min-width:0;flex:1 1 320px}
        #instalens-root .il-row{flex-shrink:0}
        #instalens-root .il-row:hover{background:#f6f5ff;border-color:#cec5ee}
        #instalens-root .il-user-left{min-width:0;flex:1}
        .il-user-left>div,.il-user-name-line,.il-search{min-width:0}
        .il-avatar-wrap{flex:none}
        #instalens-root .il-list{scrollbar-gutter:stable;scroll-padding:8px}
        @media(max-width:700px){
          #instalens-root{padding:5px}
          #instalens-root .il-shell,#instalens-root .il-panel{padding:10px;border-radius:14px}
          #instalens-root .il-shell *{min-width:0;max-width:100%}
          #instalens-root .il-actions,#instalens-root .il-tabs,#instalens-root .il-right-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;gap:6px}
          #instalens-root :is(.il-btn,.il-tab,.il-select,.il-search,.il-filter-pill){min-height:44px;white-space:normal;padding:7px;font-size:13px}
          #instalens-root :is(.il-search,.il-select){font-size:16px;width:100%}
          #instalens-root :is(.il-search,[data-action=batch-unfollow]){grid-column:1/-1}
          #instalens-root .il-status-right{display:grid;grid-template-columns:1fr auto 1fr;width:100%;align-items:center}
          #instalens-root .il-stat-card{padding:10px}
          #instalens-root .il-row{padding:8px;gap:5px}
          #instalens-root .il-user-left{gap:6px}
          #instalens-root .il-stat-val{font-size:23px}
          #instalens-root .il-doc-card{padding:12px}
        }
        @media(prefers-reduced-motion:reduce){#instalens-root *{transition:none!important;animation:none!important}}
.ia{font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#19223b;--ink:#17213a;--purple:#6140c5;--green:#08765e;--muted:#57657d;--rule:#e1e5f0;max-width:1160px;margin:18px auto;text-align:left}
.ia *{box-sizing:border-box;min-width:0}
.ia h2,.ia h3,.ia p{margin:0;color:inherit;font-weight:inherit}
.ia h2{font-size:clamp(24px,3vw,32px);line-height:1.15;font-weight:750;letter-spacing:-1.1px}
.ia h3{font-size:17px;font-weight:700;letter-spacing:-.35px}
.ia small,.ia .muted{font-size:13px;color:var(--muted)}
.ia .eyebrow{font-size:11px;font-weight:750;letter-spacing:1.6px;text-transform:uppercase;color:var(--purple);margin-bottom:5px}
.ia .flex{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
.ia .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ia label{font-size:12px;font-weight:600;color:var(--muted)}
.ia :is(button,input,select){font:inherit;line-height:1.3;min-height:38px;color:var(--ink);background:white;border:1px solid #d9dfec;border-radius:10px;padding:8px 11px;max-width:100%;transition:border-color .14s,background-color .14s}
.ia label select{display:block;font-size:13px;margin-top:3px}
.ia button{cursor:pointer;font-weight:600;font-size:13px}
.ia button:hover:not(:disabled){border-color:#8b73d5;background:#f6f4ff;color:#47339a}
.ia button:disabled{opacity:.5;cursor:default}
.ia :focus-visible{outline:3px solid #917ee0;outline-offset:2px}
.ia button[aria-pressed=true]{background:#ede8ff;color:#49269e;border-color:#c9baf9}
.ia .box{background:white;border:1px solid var(--rule);border-radius:18px;padding:19px;box-shadow:0 3px 10px #222d5305}
.ia .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:17px 0 12px}
.ia .metric{position:relative;overflow:hidden}
.ia .metric b{display:block;font-size:30px;letter-spacing:-1px;font-weight:720;color:inherit;font-variant-numeric:tabular-nums}
.ia .metric:first-child{background:linear-gradient(117deg,#30255e,#5841b6);color:white;border-color:transparent}
.ia .metric:first-child small{color:#f2eeff}
.ia .metric:first-child:after{content:"";position:absolute;right:-42px;top:-36px;width:112px;height:112px;border:16px solid #ffffff10;border-radius:50%;pointer-events:none}
.ia .split{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(270px,1fr);gap:12px;margin:12px 0}
.ia .chart{width:100%;height:auto;display:block;overflow:visible;margin:14px 0 4px}
.ia .line{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}
.ia .line:last-child{border:0}
.ia .chip{padding:4px 9px;background:#ebf8f4;color:#086651;border-radius:8px;font-size:12px;font-weight:650;white-space:nowrap}
.ia .loss{color:#a03e53;background:#fff0f2}
.ia .groups{display:grid;gap:6px;margin-top:12px}
.ia .groups button{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:8px;width:100%}
.ia .name{background:none;color:var(--purple);border:none;padding:4px;text-align:left;overflow-wrap:anywhere}
.ia .scroll{max-height:308px;overflow:auto;margin:10px 0;scrollbar-gutter:stable}
.ia .public-note{margin:15px 0;color:var(--muted);font-size:13px}
.ia .empty{padding:22px 0;color:var(--muted)}
.ia .picked{background:#f6f4ff}
.ia .history{margin-top:12px}
.ia .foot{border-top:1px solid var(--rule);padding-top:10px;margin-top:10px}
@media(max-width:820px){.ia .grid,.ia .split{grid-template-columns:repeat(2,minmax(0,1fr))}.ia .split{grid-template-columns:100%}.ia .groups{grid-template-columns:repeat(2,minmax(0,1fr))}.ia .box{padding:13px}.ia .metric b{font-size:24px}.ia :is(button,input,select){min-height:44px}.ia input{font-size:16px}}
@media(max-width:520px){.ia .groups{grid-template-columns:100%}.ia .grid{gap:6px}.ia .tools label,.ia label select,.ia input{width:100%}.ia .line{flex-wrap:wrap}.ia .metric b{font-size:21px}.ia .chart{min-height:140px}.ia .box{padding:11px}}
@media(prefers-reduced-motion:reduce){.ia *{transition:none!important}}
      </style>

      <div class="il-shell">
        <div class="il-topbar">
          <div>
            <div class="il-brand-row">
              <h1 class="il-brand-title">${APP_NAME}</h1>
              <span class="il-badge">${APP_VERSION}</span>
            </div>
            <p class="il-subtitle">${APP_SUBTITLE}</p>
          </div>

          <div class="il-actions">
            <button class="il-btn ${state.activeView === 'dashboard' ? 'active-view' : ''}" data-action="view-dashboard">Dashboard</button>
            <button class="il-btn ${state.activeView === 'analytics' ? 'active-view' : ''}" data-action="view-analytics">Analytics</button>
            <button class="il-btn ${state.activeView === 'how-it-works' ? 'active-view' : ''}" data-action="view-how">How It Works</button>
            <button class="il-btn ${state.activeView === 'privacy' ? 'active-view' : ''}" data-action="view-privacy">Privacy</button>
            <button class="il-btn" data-action="whitelist-manager">Whitelist (${state.whitelist.length})</button>
            ${state.scanning ? `
              <button class="il-btn il-scan-btn" data-action="pause-scan">${scan.paused ? 'Resume' : 'Pause'}</button>
              <button class="il-btn danger" data-action="cancel-scan">Cancel Scan</button>
            ` : `<button class="il-btn il-scan-btn" data-action="start-scan" ${state.unfollowing ? 'disabled' : ''}>Scan Now</button>`}
            <button class="il-btn" data-action="archive-download" title="Download the offline viewer and open it to import JSON">Offline Archive ↓</button>
            <button class="il-btn" data-action="export-csv" ${state.activeView==="analytics"?"hidden":""}>CSV</button>
            <button class="il-btn" data-action="export-json" ${state.activeView==="analytics"?"hidden":""}>JSON</button>
            <button class="il-btn danger" data-action="close-app" ${state.unfollowing ? 'disabled' : ''}>Close</button>
            ${state.unfollowing ? '<button class="il-btn danger" data-action="stop-batch">Stop Batch</button>' : ''}
          </div>
        </div>

        ${reviewLegacy ? `
        <div class="il-status-bar">
          <strong>An older whitelist has no account ID. Choose how to handle it before unfollowing.</strong>
          <button class="il-btn" data-action="legacy-import">Import for this account</button>
          <button class="il-btn" data-action="legacy-skip">Keep separate</button>
        </div>` : ''}
        <div data-protection></div>
        <div class="il-status-bar">
          <div class="il-status-message" role="status"></div>
          <div class="il-status-right">
            <button class="il-btn" data-action="clear-cache" ${state.scanning || state.unfollowing ? 'disabled' : ''}>Clear Cache</button>
            <label for="il-speed-select"><strong>Speed:</strong></label>
            <select id="il-speed-select" class="il-select" data-action="change-speed">
              <option value="Safe" ${state.speed === 'Safe' ? 'selected' : ''}>Safe</option>
              <option value="Balanced" ${state.speed === 'Balanced' ? 'selected' : ''}>Balanced</option>
              <option value="Fast" ${state.speed === 'Fast' ? 'selected' : ''}>Fast</option>
            </select>
          </div>
        </div>

        ${
          state.activeView === 'analytics' ? (state.liveCounts?.preview ? countPanel() : '') + partialInsights() + '<div class="ia" data-insights></div>' :
          state.activeView === 'how-it-works'
            ? renderHowItWorks()
            : state.activeView === 'privacy'
              ? renderPrivacyPage()
              : `
        ${countPanel()}
        ${state.incomplete ? '<p>Previous data · The cards and lists below exclude incomplete scans.</p>' : ''}
        <div class="il-stats">
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOWING</div>
            <div class="il-stat-val">${followingCount}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOWERS</div>
            <div class="il-stat-val">${followersCount}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOW RATIO</div>
            <div class="il-stat-val">${ratio}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FRIENDS</div>
            <div class="il-stat-val">${friendsCount}</div>
          </div>
        </div>

        <div class="il-panel">
          <div class="il-tabs">
            <button class="il-tab ${state.activeTab === 'not-following-back' ? 'active' : ''}" data-tab="not-following-back">
              Not Following Back (${lists.notFollowingBack.length})
            </button>
            <button class="il-tab ${state.activeTab === 'fans' ? 'active' : ''}" data-tab="fans">
              Fans (${lists.fans.length})
            </button>
            <button class="il-tab ${state.activeTab === 'friends' ? 'active' : ''}" data-tab="friends">
              Friends (${lists.friends.length})
            </button>
            <button class="il-tab ${state.activeTab === 'new-unfollowers' ? 'active' : ''}" data-tab="new-unfollowers">
              New Unfollowers (${lists.newUnfollowers.length})
            </button>
            <button class="il-tab ${state.activeTab === 'pending' ? 'active' : ''}" data-tab="pending">
              Pending (${lists.pending.length})
            </button>
            <button class="il-tab ${state.activeTab === 'whitelisted' ? 'active' : ''}" data-tab="whitelisted">
              Whitelisted (${state.whitelist.length})
            </button>
          </div>

          ${state.activeTab === 'new-unfollowers' ? `<p style="color:#334155">
            ${state.previousFollowerCount === null
              ? (state.scanOwner ? 'Baseline saved. Scan again to compare followers.' : 'Run a scan to save your first follower baseline.')
              : `Previous followers: ${state.previousFollowerCount} · Current followers: ${followersCount} · Missing: ${lists.newUnfollowers.length}. Missing accounts may also be unavailable or deactivated.`}
          </p>` : ''}
          ${state.activeTab === 'pending' ? renderPendingBox() : ''}

          ${
            state.activeTab === 'whitelisted'
              ? `
              <div style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <button class="il-btn" data-action="bulk-whitelist">Bulk Paste Usernames</button>
                <button class="il-btn" data-action="export-whitelist">Export Whitelist JSON</button>
                <button class="il-btn" data-action="import-whitelist">Import Whitelist JSON</button>
              </div>
              `
              : ''
          }

          <div class="il-toolbar">
            <div class="il-filters">
              <label class="il-filter-pill ${state.filters.verified ? 'is-active' : ''}">
                <input type="checkbox" data-filter="verified" ${state.filters.verified ? 'checked' : ''}/>
                <span>Verified</span>
              </label>
              <label class="il-filter-pill ${state.filters.privateOnly ? 'is-active' : ''}">
                <input type="checkbox" data-filter="privateOnly" ${state.filters.privateOnly ? 'checked' : ''}/>
                <span>Private</span>
              </label>
            </div>

            <div class="il-right-tools">
              <button class="il-btn" data-action="select-50" ${state.activeTab !== 'not-following-back' || state.unfollowing ? 'style="display:none" disabled' : ''}>Select page</button>
              <button class="il-btn" data-action="copy-users">Copy (${filteredUsers.length})</button>
              <button class="il-btn danger ${selectedCount > 0 && !state.unfollowing ? 'unfollow-active' : ''}" data-action="batch-unfollow" ${state.activeTab !== 'not-following-back' || state.unfollowing ? 'style="display:none" disabled' : ''} ${reviewLegacy || storageErrors.size || selectedCount === 0 || state.scanning || state.incomplete || state.unfollowing ? 'disabled' : ''}>
                Unfollow Selected (${Math.min(selectedCount, 50)}/50)
              </button>
              <select class="il-select" aria-label="Sort usernames" data-action="change-sort">
                <option value="default" ${state.filters.sort === 'default' ? 'selected' : ''}>Default</option>
                <option value="az" ${state.filters.sort === 'az' ? 'selected' : ''}>A - Z</option>
                <option value="za" ${state.filters.sort === 'za' ? 'selected' : ''}>Z - A</option>
              </select>
              <input type="text" class="il-search" aria-label="Search username" placeholder="Search username..." data-action="search-input"/>
            </div>
          </div>

          ${pageCount > 1 ? `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:10px">
            <button class="il-btn" data-action="prev-page" ${listPage ? '' : 'disabled'}>Previous</button>
            <label>Page <input type="number" style="width:80px;color:#192238;background:white;border:1px solid #ccc;border-radius:6px;padding:6px" min="1" max="${pageCount}" value="${listPage+1}" data-action="page-number"> of ${pageCount}</label>
            <span>${offset+1}–${offset+pageUsers.length} of ${filteredUsers.length} · Selection applies to this page</span>
            <button class="il-btn" data-action="next-page" ${listPage+1 < pageCount ? '' : 'disabled'}>Next</button>
          </div>` : ''}
          <div class="il-list" data-page="${listPage}">
            ${
              filteredUsers.length
                ? pageUsers
                    .map((u) => {
                      const key = u.username.toLowerCase();
                      const isKept = lists.whitelistSet.has(key);
                      const isChecked = state.selectedUsernames.has(key) && !isKept;
                      return `
                        <div class="il-row">
                          <div class="il-user-left">
                            ${
                              state.activeTab === 'not-following-back'
                                ? `<input type="checkbox" data-select-user="" ${isChecked ? 'checked' : ''} ${isKept || state.unfollowing || (!isChecked && state.selectedUsernames.size >= 50) ? 'disabled' : ''}/>`
                                : ''
                            }
                            <span class="il-avatar-wrap"><span class="il-avatar-fallback"></span></span>
                            <div>
                              <div class="il-user-name-line">
                                <a class="il-user-link" target="_blank" rel="noopener noreferrer"></a>
                                ${u.isVerified ? VERIFIED_BADGE_SVG : ''}
                              </div>
                              ${u.fullName ? `<div class="il-user-sub"></div>` : ''}
                            </div>
                            ${u.isPrivate ? `<span class="il-tag">Private</span>` : ''}
                          </div>
                          <div>
                            <button
                              type="button"
                              class="il-btn il-star-btn ${isKept ? 'starred' : ''}"
                              data-toggle-keep=""
                              title="${isKept ? 'Whitelisted ★ — click to unstar' : 'Star ☆ to add to Whitelist'}"
                              aria-label="${isKept ? 'Remove from Whitelist' : 'Add to Whitelist'}"
                            >
                              ${isKept ? '★' : '☆'}
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
                : `<p class="il-muted">No accounts match the current view or filters.</p>`
            }
          </div>
        </div>
        `
        }

        <div class="il-footer-note">
          <span>Copyright &copy; 2026 &middot; Developed by <a href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">Shabbir Showne</a></span>
          <span>Independent tool · No affiliation with Meta, Instagram or Facebook.</span>
        </div>
      </div>
    `;

    const target=root.querySelector('.il-counts, [data-insights], .il-stats');
    if(target && state.liveCounts?.lists){
      const panel=document.createElement('section');panel.dataset.compareLists='';
      target.before(panel);reconciliationPanel(root);
    }
    insightsPanel(root);
    updateProtection(root);
    const status = root.querySelector('.il-status-message');
    status.textContent = (scan?.paused ? 'Paused · ' : '') + state.statusText;
    for (const line of state.details) {
      const detail = document.createElement('div');
      detail.style.cssText = 'font-size:13px;color:#475569';
      detail.textContent = line;
      status.appendChild(detail);
    }
    // Keep incomplete rows separate from verified relationships and persisted history.
    if(state.review && state.incomplete && getUserIdFromCookie()===owner){
      const review=state.review;
      const box=document.createElement('details'),title=document.createElement('summary');
      title.textContent='Review '+review.names.length+' returned usernames · '+review.listType+' · Read only';
      title.style.cssText='cursor:pointer;font-weight:650;padding:6px 0';
      box.appendChild(title);
      const content=document.createElement('div');
      content.style.cssText='max-height:190px;overflow:auto;background:white;color:#17213a;padding:8px;border-radius:8px';
      box.appendChild(content);
      box.ontoggle=()=>{
        content.replaceChildren();
        if(!box.open)return;
        let page=0;
        const draw=()=>{
          content.replaceChildren();
          const add=(tag,text)=>{
            const e=document.createElement(tag);e.textContent=text;content.appendChild(e);return e;
          };
          const pages=Math.ceil(review.names.length/50);
          const prev=add('button','Earlier names'),next=add('button','More names');
          prev.disabled=!page;next.disabled=page+1>=pages;
          prev.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};
          add('span',' Page '+(page+1)+' / '+pages);
          for(const name of review.names.slice(page*50,page*50+50))add('div','Returned @'+name);
          content.scrollTop=0;
        };
        draw();
      };
      status.appendChild(box);
    }
    if (storageErrors.size) {
      const warning = document.createElement('div');
      warning.setAttribute('role', 'alert');
      warning.style.color = '#9f1239';
      warning.textContent = [...new Set(storageErrors.values())].join(' ');
      status.appendChild(warning);
    }
    if(storageErrors.has(STORAGE_KEYS.cache))status.append(' Free space in Analytics history and scan again to refresh the saved copy.');
    if(historyWarning && state.activeView!=='analytics')status.append(' '+historyWarning);
    const search = root.querySelector('.il-search');
    if (search) search.value = state.filters.search;
    root.querySelectorAll('.il-list .il-row').forEach((row, i) => populateRow(row, pageUsers[i]));

    const nextRoot = document.getElementById('instalens-root');
    if (nextRoot && prevRootScrollTop > 0) {
      nextRoot.scrollTop = prevRootScrollTop;
    }
    const nextList = nextRoot ? nextRoot.querySelector('.il-list') : null;
    if (nextList && prevListScrollTop > 0) {
      nextList.scrollTop = prevListScrollTop;
    }

    bindEvents(root, filteredUsers, lists, pageUsers);

    if (wasSearchFocused) {
      const searchEl = root.querySelector('[data-action="search-input"]');
      if (searchEl) {
        searchEl.focus({preventScroll:true});
        try {
          searchEl.setSelectionRange(
            prevSelectionStart ?? searchEl.value.length,
            prevSelectionEnd ?? searchEl.value.length
          );
        } catch (_) {}
      }
    }
  }

  function bindEvents(root, filteredUsers, lists, pageUsers) {
    root.querySelector('[data-action="legacy-import"]')?.addEventListener('click', () => resolveLegacy(true));
    root.querySelector('[data-action="legacy-skip"]')?.addEventListener('click', () => resolveLegacy(false));
    root.querySelector('[data-action="view-analytics"]')?.addEventListener('click',()=>{
      state.activeView='analytics';render();root.scrollTop=0;
    });
    function goToPage(number) {
      if (!Number.isSafeInteger(number)) return;
      state.selectedUsernames.clear();
      listPage = number;
      render();
    }
    root.querySelector('[data-action="prev-page"]')?.addEventListener('click', () => goToPage(listPage - 1));
    root.querySelector('[data-action="next-page"]')?.addEventListener('click', () => goToPage(listPage + 1));
    root.querySelector('[data-action="page-number"]')?.addEventListener('change', e => goToPage(Number(e.target.value)-1));
    root.querySelector('[data-action="view-dashboard"]')?.addEventListener('click', () => {
      state.activeView = 'dashboard';
      render();
    });

    root.querySelector('[data-action="view-how"]')?.addEventListener('click', () => {
      state.activeView = 'how-it-works';
      render();
    });

    root.querySelector('[data-action="view-privacy"]')?.addEventListener('click', () => {
      state.activeView = 'privacy';
      render();
    });

    root.querySelector('[data-action="whitelist-manager"]')?.addEventListener('click', () => {
      state.activeView = 'dashboard';
      state.activeTab = 'whitelisted';
      render();
    });

    root.querySelector('[data-action="archive-download"]')?.addEventListener('click', () =>
      downloadFile(offlineDocument(), 'InstaLens-Offline.html', 'text/html;charset=utf-8'));
    root.querySelector('[data-action="pause-scan"]')?.addEventListener('click', togglePause);
    root.querySelector('[data-action="cancel-scan"]')?.addEventListener('click', () => scan?.cancel());
    root.querySelector('[data-action="start-scan"]')?.addEventListener('click', () => {
      if (lastComplete && !state.incomplete && Date.now()-lastComplete < 60000 &&
          !confirm('A complete scan is less than a minute old. Scan again? Cancel to keep the current results.')) return;
      startScan();
    });
    root.querySelector('[data-action="clear-cache"]')?.addEventListener('click', clearCachedScan);
    root.querySelector('[data-action="export-csv"]')?.addEventListener('click', () => exportRows(filteredUsers, 'csv'));
    root.querySelector('[data-action="export-json"]')?.addEventListener('click', () => exportRows(filteredUsers, 'json'));
    root.querySelector('[data-action="close-app"]')?.addEventListener('click', () => { closeDashboard(); root.remove(); });

    root.querySelector('[data-action="change-speed"]')?.addEventListener('change', (e) => {
      state.speed = e.target.value;
      saveJson(STORAGE_KEYS.speed, state.speed);
      render();
    });

    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = 'dashboard';
        state.selectedUsernames.clear();
        state.activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    root.querySelectorAll('[data-filter]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        state.selectedUsernames.clear();
        state.filters[e.target.getAttribute('data-filter')] = e.target.checked;
        render();
      });
    });

    root.querySelector('[data-action="change-sort"]')?.addEventListener('change', (e) => {
      state.selectedUsernames.clear();
      state.filters.sort = e.target.value;
      render();
    });

    root.querySelector('[data-action="search-input"]')?.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      state.selectedUsernames.clear();
      render();
    });

    root.querySelector('[data-action="select-50"]')?.addEventListener('click', () => {
      selectBatchCount(pageUsers, lists.whitelistSet, 50);
    });

    root.querySelector('[data-action="stop-batch"]')?.addEventListener('click', () => {
      state.stopBatch = true;
      state.statusText = 'Stopping after the current check…';
      render();
    });

    root.querySelector('[data-action="copy-users"]')?.addEventListener('click', () => copyUsernames(filteredUsers));

    root.querySelector('[data-action="batch-unfollow"]')?.addEventListener('click', () => {
      const selectedList = pageUsers.filter((u) =>
        state.selectedUsernames.has(u.username.toLowerCase())
      );
      runBatchUnfollow(selectedList);
    });

    root.querySelector('[data-action="upload-pending-json"]')?.addEventListener('click', uploadPendingRequestsJson);
    root.querySelector('[data-action="bulk-whitelist"]')?.addEventListener('click', handleBulkWhitelistPaste);
    root.querySelector('[data-action="export-whitelist"]')?.addEventListener('click', exportWhitelistJson);
    root.querySelector('[data-action="import-whitelist"]')?.addEventListener('click', importWhitelistJson);

    root.querySelectorAll('[data-select-user]').forEach((box) => {
      box.addEventListener('change', (e) => {
        const uname = e.target.getAttribute('data-select-user');
        if (e.target.checked) state.selectedUsernames.add(uname);
        else state.selectedUsernames.delete(uname);
        render();
      });
    });

    root.querySelectorAll('[data-toggle-keep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleWhitelist(btn.getAttribute('data-toggle-keep'));
      });
    });
  }

  if (state.following.length + state.followers.length >= 50000) {
    const loading = document.createElement('div');
    loading.id = 'instalens-root';
    loading.textContent = 'InstaLens · Preparing saved lists…';
    loading.style.cssText = 'position:fixed;top:16px;left:16px;z-index:999999;background:white;color:#192238;padding:18px;border-radius:12px';
    document.body.appendChild(loading);
    prepareLists(state.following, state.followers).then(result => {
      if (!loading.isConnected) return;
      loading.remove();
      relationships = result;
      render();
    });
  } else
    render();
})();

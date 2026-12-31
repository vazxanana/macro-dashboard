(() => {
  'use strict';
  const trigger = document.getElementById('pl-brief');
  if (!trigger) return;
  const markets = [
    ['xau','Gold','XAU/USD',2],['xag','Silver','XAG/USD',3],
    ['nas100','Nasdaq 100','NAS100',1],['spx500','S&P 500','SPX500',1],
    ['eurusd','Euro','EUR/USD',5],['usdjpy','Dollar / Yen','USD/JPY',3]
  ];
  const key = 'pl-brief-view-v1';
  const hour = 3600;
  const dialog = document.createElement('dialog');
  dialog.id = 'pb-view';
  dialog.setAttribute('aria-labelledby','pb-title');
  dialog.innerHTML = `<header><img width="28" height="28" alt=""><strong id="pb-title">Market brief</strong>
    <button id="pb-refresh">Refresh</button><button id="pb-close" aria-label="Close market brief">×</button></header>
    <div id="pb-content" role="region" aria-label="Market comparison"></div>`;
  dialog.querySelector('img').src = document.querySelector('#pl-launch img').src;
  document.body.append(dialog);
  const content = dialog.querySelector('#pb-content');
  const refresh = dialog.querySelector('#pb-refresh');
  const pct = n => (n > 0 ? '+' : '') + n.toFixed(Math.abs(n) < 0.005 && n !== 0 ? 3 : 2) + '%';
  const price = (v,d) => v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const date = t => new Date(t*1000).toLocaleString('en-GB',{timeZone:'UTC',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',year:'numeric'});
  let baseline, active, windowSize = 0, loaded, selected, storageOK = true, loadedAt = 0;
  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(key) || '{}');
      return Object.fromEntries(markets.map(([id])=>[id, v?.[id]]).filter(([,v])=>Number.isSafeInteger(v) && v > 0));
    } catch { storageOK = false; return {}; }
  }
  async function load([id,name,symbol,d],signal) {
    const r = await fetch('/md/bars?sym='+id+'&tf=1h&n=240',{signal,cache:'no-store'});
    if (!r.ok || Number(r.headers.get("content-length")) > 512000) throw Error();
    const raw = await r.text();
    if (raw.length > 512000) throw Error();
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.bars) || data.bars.length>500 || (data.tf && data.tf!=='1h')) throw Error();
    const valid = new Map();
    for (const b of data.bars) {
      if (!Number.isSafeInteger(b?.time) || b.time <= 0 || b.time+hour > Date.now()/1000 || b.complete === false) continue;
      if (![b.high,b.low,b.close].every(v=>Number.isFinite(v) && v > 0) || b.low > b.close || b.high < b.close) continue;
      valid.set(b.time,b);
    }
    const bars = Array.from(valid.values()).sort((a,b)=>a.time-b.time);
    if (bars.length<2) throw Error();
    return {id,name,symbol,d,bars};
  }
  function compare(m) {
    const {bars,id} = m;
    const end = bars.at(-1);
    const previous = baseline[id];
    const index = windowSize || !previous ? bars.length-1-(windowSize||24) : bars.findIndex(b=>b.time===previous);
    const fresh = Date.now()/1000 - (end.time+hour) <= 2*hour;
    if (index<0 || index===bars.length-1) return {...m,end,fresh,reason:index<0?'Outside history':'No new close'};
    const start = bars[index], path = bars.slice(index);
    const before = bars.slice(Math.max(0,index-19),index+1);
    const move = (end.close/start.close-1)*100;
    if (!Number.isFinite(move)) return {...m,end,reason:'Invalid comparison'};
    const low = Math.min(...path.slice(1).map(b=>b.low));
    const high = Math.max(...path.slice(1).map(b=>b.high));
    const gaps = path.slice(1).filter((b,i)=>b.time-path[i].time>hour).length;
    const range = before.length===20 ? [Math.min(...before.map(b=>b.low)),Math.max(...before.map(b=>b.high))] : null;
    const basis = windowSize ? windowSize+' bars' : previous ? 'Last visit' : 'First view · 24 bars';
    return {...m,start,end,move,path,range,low,high,gaps,basis,fresh};
  }
  function line(path,large) {
    const w=large?600:96, h=large?152:30, pad=large?10:3;
    const values=path.map(b=>b.close);
    const min=Math.min(...values), span=Math.max(...values)-min;
    const pts=values.map((v,i)=>[pad+i*(w-2*pad)/(values.length-1),span?h-pad-(v-min)*(h-2*pad)/span:h/2]);
    const points=pts.map(p=>p.join(',')).join(' ');
    const last=pts.at(-1);
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" preserveAspectRatio="none">
      ${large?`<defs><linearGradient id="pb-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".23"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <path d="M0 ${pts[0][1]}H600" stroke="currentColor" opacity=".6" stroke-dasharray="5 6"/>
      <polygon points="${pad},${h} ${points} ${last[0]},${h}" fill="url(#pb-fill)"/>`:''}
      <polyline points="${points}" stroke="currentColor" stroke-width="${large?2.5:1.6}" stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="${large?4:2}" fill="currentColor"/></svg>`;
  }
  function detail(m) {
    const {name,move,start,end,path,high,low,range,d,basis,gaps,id}=m;
    const format=v=>price(v,d);
    const peak=path.slice(1).find(b=>b.high===high);
    const floor=path.slice(1).find(b=>b.low===low);
    const breakText=!range?'Fewer than 20 prior bars are available.':
      end.close>range[1]?'The final close finished above the prior 20-bar high.':
      end.close<range[0]?'The final close finished below the prior 20-bar low.':
      high>range[1] && low<range[0]?'Price crossed both sides of the prior range and closed back inside.':
      high>range[1]?'Price traded above the prior high but closed back inside the range.':
      low<range[0]?'Price traded below the prior low but closed back inside the range.':
      'Price stayed inside the prior 20-bar range.';
    const plot = content.querySelector('#pb-detail');
    plot.innerHTML=`<div class="pb-pair"><div><strong>${name}</strong><div>${basis} · ${path.length-1} hourly bars</div></div><b class="${move<0?'pb-neg':'pb-pos'}">${pct(move)}</b></div>
      <div class="pb-plot ${move<0?'pb-neg':'pb-pos'}">${line(path,true)}</div>
      <div class="pb-times"><span>${format(start.close)}<br>${date(start.time+hour)}</span><span>${format(end.close)}<br>${date(end.time+hour)}</span></div>
      <div class="pb-caption">Hourly closes · UTC · ${gaps?gaps+' gap(s), including possible market closures':'Continuous coverage'}${m.fresh?'':' · Historical or delayed'}</div>
      <p>${breakText} ${range?'The reference range was '+format(range[0])+' – '+format(range[1])+'.':''}</p>
      <div class="pb-levels"><span>Period high<b>${format(high)}</b>Bar ending ${date(peak.time+hour)} UTC</span>
      <span>Period low<b>${format(low)}</b>Bar ending ${date(floor.time+hour)} UTC</span></div>
      <a href="/pro?s=${id}&tf=1h" target="_blank" rel="noopener">Open in X Charts ↗</a>`;
  }
  function render() {
    const rows = loaded.map(compare);
    const groups = new Map();
    for (const r of rows.filter(r=>r.path)) {
      const k = [r.start.time,r.end.time,r.basis].join(':');
      if (!groups.has(k)) groups.set(k,[]);
      groups.get(k).push(r);
    }
    const aligned = Array.from(groups.values()).sort((a,b)=>b.length-a.length || b[0].end.time-a[0].end.time)[0]||[];
    aligned.sort((a,b)=>Math.abs(b.move)-Math.abs(a.move));
    const ordered = [...aligned,...rows.filter(r=>!aligned.includes(r))];
    const lead = aligned[0], unavailable=markets.filter(([id])=>!rows.some(r=>r.id===id));
    const headline=lead ? lead.name+(lead.move<0?' fell ':lead.move>0?' rose ':' was flat at ')+pct(Math.abs(lead.move)).replace('+','') : rows.length?'No comparable closes':'Market data unavailable';
    const summary=lead ? (aligned.length>1?'Largest absolute move among '+aligned.length+' aligned markets. '+aligned.filter(r=>r.move>0).length+' rose and '+aligned.filter(r=>r.move<0).length+' fell.':'Only one market covers this interval.') : 'Select another window or refresh when new hourly candles are available.';
    content.innerHTML=`<div class="pb-top"><span>${lead?lead.basis:'Market coverage'}</span>
      <div>${[[0,'Last visit'],[6,'6 bars'],[24,'24 bars'],[72,'72 bars']].map(([n,label])=>`<button data-window="${n}" aria-pressed="${n===windowSize}">${label}</button>`).join('')}</div></div>
      <h2>${headline}</h2><p>${summary}</p>
      ${lead?`<div class="pb-caption">${date(lead.start.time+hour)} – ${date(lead.end.time+hour)} UTC${lead.fresh?'':' · Historical or delayed'}</div>`:''}
      <div class="pb-grid"><div id="pb-list"></div><div id="pb-detail" aria-live="polite"></div></div>
      <div class="pb-note">${unavailable.length?'Unavailable: '+unavailable.map(m=>m[1]).join(', ')+'. ':''}
      ${storageOK?'Last visit compares with the previous brief on this browser. First views use 24 bars.':'Visit history unavailable. Browser storage is disabled.'}
      Closed hourly bars only. Each chart spaces observations equally. Prices alone cannot establish a cause.</div>`;
    const list=content.querySelector('#pb-list');
    function select(m) {
      selected=m.id;
      for (const btn of list.children) btn.setAttribute('aria-pressed',String(btn.dataset.id===m.id));
      detail(m);
    }
    for (const m of ordered) {
      const btn=document.createElement('button');
      btn.dataset.id=m.id;
      btn.disabled=!m.path;
      btn.innerHTML=`<span><strong>${m.symbol}</strong><small>${m.reason||(!aligned.includes(m)?'Separate window':m.name)}</small></span>
        ${m.path?`<span class="${m.move<0?'pb-neg':'pb-pos'}">${line(m.path,false)}</span><b class="${m.move<0?'pb-neg':'pb-pos'}">${pct(m.move)}</b>`:`<b>—</b>`}`;
      btn.onclick=()=>select(m);
      list.append(btn);
    }
    if (lead) select(rows.find(r=>r.id===selected && r.path)||lead);
    for(const btn of content.querySelectorAll('[data-window]')) btn.onclick=()=>{
      windowSize=Number(btn.dataset.window);selected=null;render();
      content.querySelector('[data-window="'+windowSize+'"]').focus({preventScroll:true});
    };
  }
  async function update() {
    active?.abort();
    const request=new AbortController();
    active=request;
    const timer=setTimeout(()=>request.abort(),12000);
    refresh.disabled=true;
    content.innerHTML='<p role="status">Comparing six markets…</p>';
    const results=await Promise.allSettled(markets.map(m=>load(m,request.signal)));
    clearTimeout(timer);
    if (active!==request || !dialog.open) return;
    refresh.disabled=false;
    loaded=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
    const saved=read();
    loadedAt=Date.now();
    for (const m of loaded) saved[m.id]=Math.max(saved[m.id]||0,m.bars.at(-1).time);
    if (loaded.length) try {localStorage.setItem(key,JSON.stringify(saved));} catch {storageOK=false;}
    render();
  }
  trigger.onclick=()=>{
    baseline ||= read();
    selected=null;windowSize=0;
    dialog.showModal();
    dialog.scrollTop=0;
    if (loaded?.length && Date.now()-loadedAt < 60000) render(); else update();
  };
  refresh.onclick=update;
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.onclose=()=>{active?.abort();active=null;};
  dialog.querySelector('#pb-close').onclick=()=>dialog.close();
})();

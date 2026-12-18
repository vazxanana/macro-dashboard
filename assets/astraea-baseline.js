'use strict';
(function(root){
  const LIMIT=100000;
  const assumptions={
    costPct:'Commission',slipPct:'Slippage',spreadPts:'Spread',swapLong:'Long financing',swapShort:'Short financing',
    leverage:'Leverage',stopOutPct:'Stop-out',riskPct:'Risk per trade',startBal:'Starting balance',oos:'Reserved share',
  };
  const variations={
    rule:'Rule',side:'Direction',atrN:'ATR period',stopK:'ATR stop',targetMode:'Target mode',targetR:'Target R',
    maxBars:'Maximum hold',entryType:'Entry type',entryK:'Entry distance',entryWait:'Order timeout',trailK:'Trailing stop',
    beR:'Breakeven',partialR:'Partial target',partialPct:'Partial size',trendSec:'Trend interval',
  };
  const finite=Number.isFinite, nonnegative=val=>Number.isSafeInteger(val)&&val>=0;
  const time=val=>Number.isSafeInteger(val)&&Math.abs(val)<=8640000000000;
  const numeric=val=>finite(val)?val:null;
  function stats(s){
    return {n:s.n,total:s.n?numeric(s.total):null,mean:s.n?numeric(s.mean):null,maxDD:s.n?numeric(s.maxDD):null};
  }
  function parse(raw){
    let x;try{x=JSON.parse(raw);}catch(_){return null;}
    const validStats=s=>s&&nonnegative(s.n)&&['total','mean','maxDD'].every(k=>s[k]===null||finite(s[k]));
    if(raw?.length>6000||!x||x.version!==1||!time(x.time)||!time(x.first)||!time(x.last)||!time(x.cut)||x.first>=x.last||x.cut<x.first||x.cut>x.last||
       !nonnegative(x.count)||x.count<60||x.count>LIMIT||!nonnegative(x.gaps)||x.gaps>=x.count||!nonnegative(x.straddle)||
       !/^[\w.:-]{1,28}$/.test(x.market)||!/^\d{1,4}[smhdw]$/.test(x.frame)||!/^[a-f0-9]{10}$/.test(x.runtime)||!/^[a-f0-9]{64}$/.test(x.candles)||
       !x.assumptions||!Object.keys(assumptions).every(k=>finite(x.assumptions[k]))||
       !x.variation||!Object.keys(variations).every(k=>finite(x.variation[k])||x.variation[k]===null||typeof x.variation[k]==='string'&&/^[\w-]{1,32}$/.test(x.variation[k]))||
       !x.params||Object.keys(x.params).length>20||!Object.entries(x.params).every(([k,v])=>/^[\w-]{1,32}$/.test(k)&&finite(v))||
       ![x.all,x.training,x.reserved].every(validStats))return null;
    return x;
  }
  function supported(run,runtime){
    const c=run?.companionRun;
    return !!(c?.engine==='native'&&c.feed==='chart'&&run.spec.rule!=='signals'&&/^[a-f0-9]{10}$/.test(runtime||''));
  }
  async function snapshot(run,runtime,subtle=root.crypto?.subtle){
    if(!supported(run,runtime)||!subtle)throw Error('Use a completed built-in strategy on workspace candles.');
    const {bars,spec}=run, frame=/^(\d+)([smhdw])$/.exec(run.frame);
    if(!frame||!Array.isArray(bars)||bars.length<60||bars.length>LIMIT)throw Error('Candle coverage could not be verified.');
    const interval=Number(frame[1])*({s:1,m:60,h:3600,d:86400,w:604800}[frame[2]]);
    const inputs=new Float64Array(bars.length*7);let prev=null,gaps=0;
    for(let i=0;i<bars.length;i++){
      const b=bars[i],t=b?.time, keys=['open','high','low','close'];
      if(!time(t)||prev!==null&&t-prev<interval||!keys.every(k=>finite(b[k]))||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close))throw Error('Candle coverage could not be verified.');
      if(prev!==null&&t-prev>interval)gaps++;
      inputs.set([t,...keys.map(k=>b[k]),Number(finite(b.volume)),finite(b.volume)?b.volume:0],i*7);prev=t;
    }
    const bytes=new ArrayBuffer(inputs.length*8),view=new DataView(bytes);
    inputs.forEach((v,i)=>view.setFloat64(i*8,v,true));
    const hash=await subtle.digest('SHA-256',bytes);
    const x={version:1,time:Math.floor(Date.now()/1000),market:run.companionRun.market,frame:run.frame,runtime,
      candles:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),
      first:bars[0].time,last:prev,cut:run.cutTime,count:bars.length,gaps,straddle:run.straddle,
      assumptions:Object.fromEntries(Object.keys(assumptions).map(k=>[k,spec[k]])),
      variation:Object.fromEntries(Object.keys(variations).map(k=>[k,spec[k]??null])),
      params:Object.fromEntries(Object.entries(spec.p||{}).sort(([a],[b])=>a<b?-1:a>b?1:0)),
      all:stats(run.stats),training:stats(run.inSample),reserved:stats(run.outSample)};
    if(!parse(JSON.stringify(x)))throw Error('Run summary could not be verified.');
    return x;
  }
  function compare(a,b){
    const reasons=[];
    if(a.runtime!==b.runtime)reasons.push('Built-in simulator version changed');
    if(a.market!==b.market||a.frame!==b.frame)reasons.push('Market or interval differs');
    if(a.candles!==b.candles||a.first!==b.first||a.last!==b.last||a.count!==b.count)reasons.push('Exact candle inputs differ');
    if(a.cut!==b.cut)reasons.push('Reserved split time differs');
    for(const k of Object.keys(assumptions))if(a.assumptions[k]!==b.assumptions[k])reasons.push(assumptions[k]+' differs');
    const changed=Object.keys(variations).filter(k=>a.variation[k]!==b.variation[k]).map(k=>variations[k]);
    if(JSON.stringify(a.params)!==JSON.stringify(b.params))changed.push('Rule parameters');
    return {reasons,changed,thin:Math.min(a.reserved.n,b.reserved.n)<20};
  }
  function mount(el,{getRun,getKey,getScope,getBusy,getRule}){
    const find=s=>el.querySelector(s), button=find('#baselineSave'), clear=find('#baselineClear');
    const state=find('#baselineState'), grid=find('#baselineMetrics'), note=find('#baselineNote'), coverage=find('#baselineCoverage');
    const cache=new WeakMap();let epoch=0;
    const engine=document.querySelector('script[src^="/assets/cp-strategy.js"]');
    const runtime=engine&&new URL(engine.src).searchParams.get('v');
    const key=()=>getScope()?('astraea:research-baseline:v1:'+getScope()):null;
    const load=k=>k?parse(localStorage.getItem(k)):null;
    function facts(run){if(!cache.has(run))cache.set(run,snapshot(run,runtime));return cache.get(run);}
    const date=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
    const value=(n,unit)=>n===null?'—':unit?n.toFixed(2)+' '+unit:String(n);
    function show(a,b,c){
      grid.hidden=!a&&!b;grid.replaceChildren();
      if(grid.hidden){coverage.textContent='';return;}
      const rows=[['Rule',r=>getRule(r.variation.rule)],['Simulated trades',r=>r.all.n],['Net result',r=>r.all.total,'R'],
        ['Max drawdown',r=>r.all.maxDD,'R'],['Training trades',r=>r.training.n],['Training average',r=>r.training.mean,'R'],
        ['Reserved trades',r=>r.reserved.n],['Reserved average',r=>r.reserved.mean,'R']];
      const header=(name,scope)=>{const h=document.createElement('th');h.scope=scope;h.textContent=name;return h;};
      const h=document.createElement('tr');
      h.append(header('Metric','col'),header('Baseline','col'),header('Open result','col'),header('Change','col'));
      const thead=document.createElement('thead');thead.append(h);
      const tbody=document.createElement('tbody');
      for(const [label,get,unit] of rows){
        const tr=document.createElement('tr');tr.append(header(label,'row'));
        const x=a?get(a):null,y=b?get(b):null;
        const showDelta=c&&!c.reasons.length&&finite(x)&&finite(y)&&!(c.thin&&label==='Reserved average');
        const change=showDelta?y-x:null,diff=finite(change)?change:null;
        for(const v of [value(x,unit),value(y,unit),diff!==null?(diff>0?'+':'')+value(diff,unit):'—']){
          const td=document.createElement('td');td.textContent=v;tr.append(td);
        }
        tbody.append(tr);
      }
      grid.append(thead,tbody);
      const range=r=>r.market+' '+r.frame+' · '+r.count.toLocaleString('en-GB')+' candles · '+date(r.first)+' to '+date(r.last)+' · split '+date(r.cut)+' · '+r.gaps+' interval gaps · '+r.straddle+' trades crossing the split';
      coverage.replaceChildren();
      for(const [name,r] of [['Baseline',a],['Open result',b]])if(r){const p=document.createElement('p');p.textContent=name+': '+range(r)+(name==='Baseline'?' · pinned '+date(r.time):'');coverage.append(p);}
    }
    async function refresh(error=''){
      const id=++epoch, run=getRun(), k=key(), busy=getBusy(), stale=!!run&&getKey()!==run.key;
      let a,b,storage=true;
      try{a=load(k);}catch(_){storage=false;}
      clear.disabled=!a||!storage;
      button.disabled=true;button.textContent=a?'Replace baseline':'Pin baseline';
      state.textContent=error||'';
      if(!k){show();note.textContent='Sign in to keep a baseline on this browser.';return;}
      if(!run||!supported(run,runtime)){show(a);note.textContent=run?'Pine, Python and imported quotes cannot be compared here. Open a built-in candle result.':a?'Your baseline is ready. Run a built-in strategy on workspace candles.':'Run a built-in strategy to pin a baseline.';return;}
      try{b=await facts(run);}catch(e){if(id===epoch){show(a);note.textContent=e.message;}return;}
      if(id!==epoch)return;
      const c=a?compare(a,b):null;show(a,b,c);
      button.disabled=busy||stale||!storage;
      note.textContent=[
        busy?'A test is in progress. This is the previously completed result.':stale?'Setup changed. The comparison describes the open historical result, not the current setup. Pinning is paused.':'',
        !storage?'This browser blocked local storage; pinning is unavailable.':!a?'Pin this result before changing a rule or its parameters.':c.reasons.length?'No like-for-like delta: '+c.reasons.join('; ')+'.':'Same simulator, candle inputs, costs, account risk and split. Changes are descriptive, not a significance test.',
        c?.changed.length?'Strategy settings changed: '+c.changed.join(', ')+'.':'',
        c?.thin?'Fewer than 20 rated reserved trades in at least one result. No reserved-average delta is shown (review flag, not a significance threshold).':'',
      ].filter(Boolean).join(' ');
    }
    button.addEventListener('click',async()=>{
      const k=key(), run=getRun();if(button.disabled||!k||!run)return;
      button.disabled=true;
      try{
        const result=await facts(run);
        if(k!==key()||run!==getRun()||getBusy()||getKey()!==run.key){await refresh();return;}
        if(load(k)&&!root.confirm('Replace the pinned Astraea research baseline in this browser?')){await refresh();return;}
        localStorage.setItem(k,JSON.stringify({...result,time:Math.floor(Date.now()/1000)}));
        await refresh('Baseline pinned in this browser.');
      }catch(_){await refresh('Baseline was not saved. Check your browser storage settings.');}
    });
    clear.addEventListener('click',async()=>{
      const k=key();if(!k||clear.disabled)return;
      if(!root.confirm('Remove the pinned Astraea research baseline from this browser?'))return;
      try{localStorage.removeItem(k);await refresh('Baseline removed.');}
      catch(_){await refresh('Baseline could not be removed from browser storage.');}
    });
    root.addEventListener('storage',e=>{if(e.key===null||e.key===key())refresh();});
    return {refresh};
  }
  const api={parse,supported,snapshot,compare,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AstraeaBaseline=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);

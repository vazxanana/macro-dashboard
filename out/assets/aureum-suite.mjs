import {bars,mean,groups,corr,measure,season,similar,drawdowns,simulate,recovery,parseLedger,replay,walk,aligned,performance,evaluation,openings} from './aureum-research.mjs'

const markets={xau:'Gold',xag:'Silver',nas100:'Nasdaq 100',spx500:'S&P 500',eurusd:'EUR/USD',gbpusd:'GBP/USD',usdjpy:'USD/JPY',audusd:'AUD/USD',usdcad:'USD/CAD',wtico:'WTI'}
const tabs=['Overview','Radar','Markets','Relationships','Strategy Lab','Journal','Risk','Notebook','Settings']
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const pct=n=>Number.isFinite(n)?fmt(n)+'%':'—'
const signed=(n,end='%')=>`<span class="${n>0?'pos':n<0?'neg':''}">${fmt(n)}${Number.isFinite(n)?end:''}</span>`
const utc=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')
const metric=(k,v)=>`<div class="metric"><small>${k}</small><strong>${v}</strong></div>`
const metrics=rows=>'<div class="metrics">'+rows.map(x=>metric(...x)).join('')+'</div>'
const table=(cols,rows)=>`<div class="scroll"><table><thead><tr>${cols.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table>${rows.length?'':'<p>No matching observations.</p>'}</div>`
const button=(id,text,cls='')=>`<button type="button" class="${cls}" data-act="${esc(id)}">${esc(text)}</button>`
const choice=(id,label,opts,v)=>`<label>${label}<select name="${id}">${Object.entries(opts).map(([k,t])=>`<option value="${esc(k)}" ${String(v)===k?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`
const number=(id,label,v,min,max,step=1)=>`<label>${label}<input required type="number" name="${id}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`
const form=(id,content,submit)=>`<form class="tools" id="${id}">${content}<button class="primary">${submit}</button></form>`
const plot=(x,mini=false)=>{
 if(x.length<2)return '<small>More history needed</small>'
 const min=Math.min(...x),span=Math.max(...x)-min
 const pts=x.map((v,i)=>[i*600/(x.length-1),span?96-92*(v-min)/span:50].join(',')).join(' ')
 return `<svg aria-hidden="true" class="${mini?'spark':'plot'}" viewBox="0 0 600 100" preserveAspectRatio="none"><polygon points="0,100 ${pts} 600,100" fill="currentColor" opacity=".08"/><polyline points="${pts}" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>`
}
function start(member){
 if(!member?.u||!['owner','viewer','reviewer'].includes(member.role)||!window.mxLook||document.querySelector('au-suite'))return
 const host=document.createElement('au-suite')
 document.body.append(host)
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<link rel="stylesheet" href="/assets/aureum-suite.css">
 <button id="pill" aria-haspopup="dialog" aria-label="Open Aureum command centre"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="16" cy="16" r="9"/><ellipse cx="16" cy="16" rx="16" ry="4" transform="rotate(-25 16 16)"/></svg><span>Desk</span><small>Ctrl K</small></button>
 <dialog aria-label="Aureum command centre"><header><b>Aureum Desk</b><time></time><input type="search" placeholder="Find a market or tool" aria-label="Search tools and markets"><button aria-label="Close" data-act="close">✕</button></header><nav aria-label="Desk tools"></nav><main></main></dialog>`
 const $=s=>root.querySelector(s),main=$('main'),dlg=$('dialog'),search=$('input'),pill=$('#pill')
 const key='auSuite.1:'+member.u
 let saved={}
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const state={symbol:'xau',tf:'1h',watch:['xau','xag','nas100','eurusd'],group:'session',filter:'any',threshold:1,rank:'vol',...saved}
 if(!Object.hasOwn(markets,state.symbol))state.symbol='xau'
 if(!Array.isArray(state.watch))state.watch=['xau']
 state.watch=Object.keys(markets).filter(k=>state.watch.includes(k))
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{alert('Storage unavailable. Changes apply to this page only.')}}
 const steps={'1h':3600,'4h':14400,'1d':86400,'15m':900}
 if(!Object.hasOwn(steps,state.tf))state.tf='1h'
 const cache=new Map(),pending=new Map()
 let page=0,revision=0,ledger=[],journalText='',strategy={fast:12,slow:48,stop:1.5,target:2,be:0,side:0,window:'all',fee:3,risk:0.55}
 let jf={risk:0.55,hour:'all',skip:'none',cap:0,rule:'all'},results=null
 const marketBtn=k=>button('symbol:'+k,markets[k])
 const load=(k,tf)=>{
   const id=k+tf,prev=cache.get(id)
   if(prev&&Date.now()-prev.when<90000)return Promise.resolve(prev.c)
   if(pending.has(id))return pending.get(id)
   const job=(async()=>{
    try{
     const res=await fetch('/md/bars?sym='+encodeURIComponent(k)+'&tf='+tf+'&n=500',{cache:'no-store',signal:AbortSignal.timeout(12000)})
     if(!res.ok)return []
     const c=bars((await res.json()).bars,steps[tf]).slice(-500)
     if(c.length)cache.set(id,{when:Date.now(),c})
     return c
    }catch{return []}finally{pending.delete(id)}
   })()
   pending.set(id,job)
   return job
 }
 const recent=(c,tf)=>c.length?utc(c.at(-1).time)+' UTC'+(Date.now()/1000-c.at(-1).time>3*steps[tf]?' · delayed or closed':''):'Unavailable'
 const menu=()=>choice('symbol','Instrument',markets,state.symbol)+choice('tf','Interval',{'15m':'15 min','1h':'Hourly','4h':'4 hours','1d':'Daily'},state.tf)
 const clock=()=>{
   const now=new Date()
   $('time').textContent=now.toISOString().slice(11,19)+' UTC'
   if($('#sessions'))$('#sessions').innerHTML=metrics([['Tokyo','Asia/Tokyo',9,18],['London','Europe/London',8,17],['New York','America/New_York',8,17]].map(([name,zone,open,end])=>{
    const t=new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now)
    const local=Object.fromEntries(t.map(p=>[p.type,p.value]))
    const m=+local.hour*60+Number(local.minute),day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(local.weekday)
    const active=day<5&&m>=open*60&&m<end*60
    const left=active?end*60-m:open*60-m+(day>=5?7-day:m>=end*60?(day===4?3:1):0)*1440
    return [name+' · '+local.hour+':'+local.minute+' · '+(active?'closes in':'opens in'),Math.floor(left/60)+'h '+left%60+'m']
   }))
 }
 function navigate(i){
  if($('#ledger'))journalText=$('#ledger').value
  search.value=''
  page=i
  $('nav').innerHTML=tabs.map((t,k)=>`<button data-act="page:${k}" aria-pressed="${k===page}">${t}</button>`).join('')
  $('nav [aria-pressed=true]').scrollIntoView({inline:'nearest',block:'nearest'})
  main.scrollTop=0
  render()
 }
 const open=()=>{if(!dlg.open)dlg.showModal();navigate(page);clock()}
 pill.onclick=open
 dlg.onclose=()=>{revision++;if($('#ledger'))journalText=$('#ledger').value}
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.shiftKey||(!e.ctrlKey&&!e.metaKey)||e.code!=='KeyK'||document.querySelector('dialog[open]'))return
   if(!dlg.open&&e.target.closest?.('input,select,textarea,[contenteditable=true]'))return
   e.preventDefault();e.stopPropagation()
   if(!dlg.open)open()
   search.focus();search.select()
 },true)
 setInterval(()=>{if(dlg.open&&!document.hidden)clock()},1000)
 search.oninput=()=>{
   const q=search.value.trim().toLowerCase()
   if(!q){navigate(page);return}
   revision++
   const links=[...tabs.map((t,i)=>[t,'page:'+i]),...Object.entries(markets).map(([k,t])=>[t+' · '+k,'symbol:'+k])]
   main.innerHTML='<h2>Search results</h2><div class="tools">'+(links.filter(([t])=>t.toLowerCase().includes(q)).map(([t,a])=>button(a,t)).join('')||'No tools or markets found.')+'</div>'
 }
 search.onkeydown=e=>{if(e.key==='Enter'&&search.value)main.querySelector('button')?.click()}
 function updatePrefs(){
  host.style.setProperty('--pad',state.compact?'12px':'19px')
  host.style.fontFamily=state.mono?'ui-monospace,monospace':'system-ui,sans-serif'
  pill.querySelector('span').textContent=state.pin?markets[state.symbol]:'Desk'
 }
 updatePrefs()
 const empty='<p class="notice">Candle history is unavailable or too short. Refresh to try again.</p>'
 const describe=rows=>table(['Group','Count','Mean return','Positive'],rows.map(r=>[esc(r.name),r.n,signed(r.avg),pct(r.positive)]))
 async function render(){
  const token=++revision
  const fresh=()=>token===revision&&dlg.open
  const k=state.symbol,tf=state.tf
  main.innerHTML='<h1>'+tabs[page]+'</h1><p role="status">Reading closed candles…</p><div class="loading"></div><div class="loading"></div>'
  if(page===0||page===1||page===3){
   const watch=state.watch
   const data={}
   for(let i=0;i<watch.length;i+=3){
    await Promise.all(watch.slice(i,i+3).map(async sym=>{data[sym]=await load(sym,tf)}))
    if(!fresh())return
   }
   const ranked=watch.map(sym=>({sym,...measure(data[sym])})).filter(x=>x.last)
   ranked.sort((a,b)=>Math.abs(b[state.rank])-Math.abs(a[state.rank]))
   if(page===3){
    const names=ranked.map(r=>r.sym)
    main.innerHTML=`<h1>Relationships</h1><p>${tf} · Pearson correlation of matched, consecutive log returns. Minimum 20 pairs. Hover over a cell for its sample size.</p><section>${table(['Instrument',...names.map(s=>markets[s])],names.map(s=>[marketBtn(s),...names.map(y=>{
      const {n,r}=corr(data[s],data[y],steps[tf])
      return `<span title="${n} matched returns">${r===null?'—':signed(r,'')}</span>`
    })]))}${names.length<2?'Choose at least two instruments in Radar.':''}</section>`
    return
   }
   const rows=ranked.filter(r=>page===0||state.filter==='any'||(state.filter==='z'?Math.abs(r.z??0)>=state.threshold:state.filter==='rsi'?r.rsi<=state.threshold:r.regime===state.filter))
   const list=table(['Instrument',tf+' trend','Close','Move','Volatility','Move z','RSI¹','Regime','Bar start UTC'],rows.map(r=>[marketBtn(r.sym),plot(data[r.sym].slice(-48).map(b=>b.close),true),fmt(r.last.close,r.last.close<10?5:2),signed(r.change),pct(r.vol),signed(r.z,''),fmt(r.rsi,1),r.regime,recent(data[r.sym],tf)]))
   const header=page===0?`<section class="hero"><span class="tag">${tf} · Desk briefing</span><h1>Welcome, ${esc(member.name||member.u)}</h1><p>${ranked.length?ranked.filter(r=>r.change>0).length+' of '+ranked.length+' instruments rose on their last closed bar. '+markets[ranked[0].sym]+' leads by '+({vol:'volatility',change:'absolute move',z:'absolute move z-score'}[state.rank])+'.':'Select instruments in Radar to begin.'}</p></section><div id="sessions"></div><small>Indicative local weekday windows. Excludes holidays and weekend clock changes.</small>`:
    `<h1>Radar</h1><section><h2>Watchlist</h2><div class="row">${Object.keys(markets).map(sym=>`<button data-act="watch:${sym}" aria-pressed="${watch.includes(sym)}">${markets[sym]}</button>`).join('')}</div>
    ${form('scan',choice('tf','Interval',stepsLabels,tf)+choice('filter','Condition',{any:'All instruments',z:'Absolute z ≥',rsi:'RSI ≤',Uptrend:'Uptrend',Downtrend:'Downtrend',Range:'Range'},state.filter)+number('threshold','Threshold',state.threshold,0,100,.1)+choice('rank','Rank by',{vol:'Volatility',change:'Absolute move',z:'Absolute z'},state.rank),'Scan')}</section>`
   main.innerHTML=header+`<section><div class="row"><h2 class="grow">${page===0?'Market pulse':rows.length+' matches'}</h2>${button('refresh','Refresh')}${button(page===0?'page:1':'page:3',page===0?'Edit watchlist':'Relationships')}</div>${list}<p>${watch.filter(s=>!measure(data[s])).map(s=>markets[s]+' unavailable. ').join('')}Last close vs previous close. Volatility and z use 49 prior returns. ¹Simple 14-bar RSI on percentage moves. Trend compares the 12/48 average spread with volatility. Values refresh on request.</p></section>`
   clock()
   return
  }
  if(page===2||page===4){
   const c=await load(k,tf)
   if(!fresh())return
   const m=measure(c)
   main.innerHTML=`<h1>${page===2?markets[k]:'Strategy Lab'}</h1>${form('interval',menu(),'Load')}<p>${c.length} closed bars · ${c.length?utc(c[0].time)+' to ':''}${recent(c,tf)} · bar starts</p>`
   if(!m){main.innerHTML+=empty;return}
   if(page===2){
    const price=n=>fmt(n,m.last.close<10?5:3)
    main.innerHTML+=`<section><h2>${m.regime} · ${price(m.last.close)} ${signed(m.change)}</h2>${plot(c.map(b=>b.close))}${metrics([['Body',price(m.body)],['Upper wick',price(m.upper)],['Lower wick',price(m.lower)],['Opening gap',signed(m.gap)]])}</section>
     <section id="bias">Reading intervals…</section>
     <div class="grid"><section><h2>Return by period</h2>${form('season',choice('group','UTC grouping',{hour:'Hour',session:'8-hour window',weekday:'Weekday',month:'Month'},state.group),'Compare')}
     <p>Open to close per bar, grouped by start time. Only the displayed sample is included.</p>${describe(season(c,state.group))}</section>
     <section><h2>Similar moves</h2><p>Nearest 12-bar sequences by root mean square distance in log candle returns. Historical matches can overlap. Forward moves use the following three bars.</p>
     ${table(['Sequence end UTC','Distance %','Next 3'],similar(c).map(s=>[utc(s.time),fmt(s.dist,4),signed(s.after)]))}</section></div><section id="extra"></section>`
    const biases=await Promise.all(Object.keys(steps).map(async t=>{const z=await load(k,t);return [t,measure(z)?.regime||'—',recent(z,t)]}))
    if(!fresh())return
    $('#bias').innerHTML='<h2>Multi-timeframe trend</h2>'+table(['Interval','12 vs 48 averages','Bar start'],biases)
    if(k==='xau'||k==='xag'){
      const pair=aligned(await load('xau',tf),await load('xag',tf))
      if(!fresh())return
      const ratio=pair.map(b=>b.x/b.y)
      $('#extra').innerHTML='<h2>Gold / silver · '+fmt(ratio.at(-1))+'</h2>'+plot(ratio)+'<p>'+pair.length+' matched closing prices.</p>'
    }else{
      const gaps=c.slice(1).map((b,i)=>(b.open/c[i].close-1)*100)
      $('#extra').innerHTML='<h2>Bar opening gaps</h2>'+metrics([['Mean absolute',pct(mean(gaps.map(Math.abs)))],['Largest up',signed(Math.max(0,...gaps))],['Largest down',signed(Math.min(0,...gaps))]])
      if(k==='nas100'){
       const hourly=await load(k,'1h')
       if(!fresh())return
       const target=document.createElement('section')
       main.append(target)
       target.innerHTML=openingReport(hourly,14)
       target.onsubmit=e=>{e.preventDefault();target.innerHTML=openingReport(hourly,+new FormData(e.target).get('hour'))}
      }
    }
    return
   }
   const p=strategy
   main.innerHTML+=`<section><h2>EMA crossover · paper only</h2>
   ${form('strategy',number('fast','Fast EMA',p.fast,2,250)+number('slow','Slow EMA',p.slow,3,300)+number('stop','Stop × ATR',p.stop,.1,10,.1)+number('target','Target R',p.target,1,8,.5)+number('be','Break-even R · 0 off',p.be,0,8,.5)+number('fee','Round trip bps',p.fee,0,500,.1)+number('risk','Risk %',p.risk,.01,5,.01)+choice('side','Direction',{0:'Both',1:'Long','-1':'Short'},p.side)+choice('window','Entry UTC',{all:'All',0:'00–07',1:'08–15',2:'16–23'},p.window),'Run paper test')}
   <p>Enters on the next open. Stop uses a simple 14-bar average true range. Stop first on ambiguous bars, break-even from the following bar. Each segment closes flat. Cost in basis points is an illustrative assumption. Repeated tests reuse data. All drawdowns are sampled at trade close.</p></section><div id="output"></div>`
   $('#strategy').dataset.loaded=k+tf
   $('#strategy').onsubmit=e=>{
    e.preventDefault()
    const data=new FormData(e.target)
    strategy=Object.fromEntries([...data].map(([key,v])=>[key,key==='window'?v:Number(v)]))
    const out=$('#output')
    try{
     const p=strategy,mid=Math.floor(c.length/2),test=replay(c,p,mid)
     const folds=walk(c,p)
     const perf=(label,rows)=>{
       const s=drawdowns(rows,p.risk)
       return [label,rows.length,rows.length?signed(s.net):'—',rows.length?pct(s.dd):'—']
     }
     results={version:1,symbol:k,tf,bars:c,parameters:p,mid,secondHalf:test,folds}
     out.innerHTML=`<section><div class="row"><h2 class="grow">Chronological split</h2>${button('export','Export run')}</div>${table(['Sample','Trades','Net','Drawdown'],[perf('First half',replay(c,p,0,mid)),perf('Second half',test),perf('Second half · twice costs',replay(c,{...p,fee:p.fee*2},mid))])}
     <p>Second half begins ${utc(c[mid].time)} UTC. No trades means there is no estimate.</p>
     ${test.length?plot(drawdowns(test,p.risk).path):''}</section>
     <div class="grid"><section><h2>Target sensitivity · first half</h2>${table(['Target','Trades','Net','Drawdown'],Array.from({length:8},(_,i)=>perf(i+1+'R',replay(c,{...p,target:i+1},0,mid))))}</section>
     <section><h2>Walk-forward</h2><p>Each fold chooses the highest net 1–8R target on prior data with at least five trades. Blank folds have too few observations. Small samples and repeated selection bias results.</p>${table(['Start UTC · selected target','Trades','Net','Drawdown'],folds.map(f=>perf(utc(c[f.start].time)+' · '+(f.target?f.target+'R':'—'),f.rows)))}</section></div>
     <section><h2>Second-half paper trades</h2>${table(['Entry UTC','Side','Entry','Exit','Reason','Net R'],test.map(t=>[utc(t.start),t.d>0?'Long':'Short',fmt(t.entry,5),fmt(t.exit,5),t.reason,signed(t.r,'R')]))}</section>`
    }catch(err){out.textContent=err.message}
   }
   return
  }
  if(page===5){journal();return}
  if(page===6){
   main.innerHTML=`<h1>Risk calculators</h1><div class="grid"><section><h2>Recovery</h2>${form('recover',number('loss','Loss %',10,0,99.99,.01),'Calculate')}<output></output></section><section><h2>Simple margin</h2>${form('margin',number('notional','Notional $',10000,0,1e9,.01)+number('leverage','Leverage ×',10,1,1000,.1),'Calculate')}<output></output><p>Assumes flat leverage on USD notional. Excludes broker tiers, fees and currency conversion.</p></section></div>
   <section><h2>Portfolio shock</h2><p>One line per position. Enter a name, signed USD exposure and assumed percentage move separated by commas. Use negative exposure for shorts. Linear instruments only.</p>
   <form id="shock"><textarea name="positions" required aria-label="Positions" placeholder="Gold,10000,-2&#10;Nasdaq,-5000,3"></textarea><button class="primary">Apply scenario</button><output></output></form></section>`
   return
  }
  if(page===7){
   main.innerHTML=`<h1>Research notebook</h1><p>Saved to this browser for this profile. Anyone with access to browser storage could read notes. Keep personal and account data out.</p>
   <section><form id="note"><div class="tools"><label class="grow">Title<input required name="title" maxlength="90"></label><label class="grow">Source URL<input name="source" type="url" pattern="https://.+" required></label></div><textarea aria-label="Note" name="body" required maxlength="4000" placeholder="What did you observe?"></textarea><button class="primary">Save note</button></form></section>
   ${(state.notes||[]).map((n,i)=>`<section><div class="row"><h2 class="grow">${esc(n.title)}</h2>${button('remove:'+i,'Delete')}</div><small>${esc(n.when)}</small><pre>${esc(n.body)}</pre>${n.source.startsWith('https://')?`<a rel="noopener noreferrer" target="_blank" href="${esc(n.source)}">Open source ↗</a>`:''}</section>`).join('')}`
   return
  }
  main.innerHTML=`<h1>Command centre preferences</h1><section>${form('prefs',choice('compact','Spacing',{0:'Comfortable',1:'Compact'},+!!state.compact)+choice('mono','Typeface',{0:'System',1:'Monospace'},+!!state.mono)+choice('pin','Launcher',{0:'Desk',1:'Instrument'},+!!state.pin),'Save preferences')}<p>Saved to this member profile on this device. Press Ctrl K or ⌘ K to search and Escape to close.</p></section>`
 }

 const stepsLabels={'1h':'Hourly','4h':'4 hours','1d':'Daily','15m':'15 min'}
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
 function journal(){
   main.innerHTML=`<h1>Journal · What if?</h1><p>Paste closed trades in UTC. R must include all costs. The ledger stays in memory and clears on reload. Use plain comma-separated fields without quotes.</p>
   <section><h2>Trade history</h2><pre>utc,symbol,strategy,r,minutes,rule
2026-01-02T15:30Z,XAU,A,-1,30,yes</pre><textarea id="ledger" aria-label="Trade CSV" placeholder="Paste CSV with headings here">${esc(journalText)}</textarea><div class="row">${button('import','Analyse','primary')}${button('clear','Clear ledger')}</div><p id="error" role="alert"></p></section><div id="analysis"></div>`
   if(!ledger.length)return
   const counts=new Map()
   const filtered=ledger.filter(t=>{
    const day=t.utc.slice(0,10)
    if((jf.rule==='yes'&&t.rule!=='yes')||jf.skip===days[new Date(t.time).getUTCDay()]||(jf.hour!=='all'&&Math.floor(+t.utc.slice(11,13)/8)!==+jf.hour))return false
    if(jf.cap&&counts.get(day)>=jf.cap)return false
    if(t.r<0)counts.set(day,(counts.get(day)||0)+1)
    return true
   })
   const s=drawdowns(filtered,jf.risk),base=drawdowns(ledger,jf.risk)
   const buckets=(name,key)=>{
    const g=groups(filtered,key,t=>t.r).sort((a,b)=>b.avg-a.avg)
    return `<section><h2>${name}</h2>${table(['Group','Trades','Mean R','Total R','Win %'],g.map(r=>[esc(r.name),r.n,signed(r.avg,'R'),signed(r.total,'R'),pct(r.positive)]))}</section>`
   }
   const options=form('whatif',number('risk','Risk %',jf.risk,.01,5,.01)+choice('hour','Close UTC',{all:'All',0:'00–07',1:'08–15',2:'16–23'},jf.hour)+choice('skip','Exclude day',{none:'None',...Object.fromEntries(days.map(d=>[d,d]))},jf.skip)+choice('rule','Rules',{all:'Any',yes:'Followed'},jf.rule)+number('cap','Losses/day · 0 off',jf.cap,0,50),'Compare')
   const a=$('#analysis')
   a.innerHTML=options
   if(!filtered.length){a.innerHTML+='<p>No trades match.</p>';return}
   const sim=simulate(filtered,jf.risk),miss=filtered.filter(t=>t.rule==='no'),wins=filtered.filter(t=>t.r>0).map(t=>t.r)
   const tail=filtered.map(t=>t.r).sort((a,b)=>a-b).slice(0,Math.ceil(filtered.length*.05))
   a.innerHTML+=`<section><h2>${filtered.length} of ${ledger.length} trades · ${filtered[0].utc} to ${filtered.at(-1).utc}</h2>
    <p>Sequential compounding at fixed risk, sorted by close. No intraday equity, concurrent positions or changing fills. Rule comparisons are hypothetical.</p>
    ${metrics([['All trades',signed(base.net)],['Filtered net',signed(s.net)],['Close drawdown',pct(s.dd)],['Longest loss streak',s.longest],['Longest underwater',s.recovery+' trades'],['Rules followed',pct(100-100*miss.length/filtered.length)],['Off-plan net',signed(miss.reduce((s,t)=>s+t.r,0),'R')],['Top win / gross wins',wins.length?pct(100*Math.max(...wins)/wins.reduce((a,b)=>a+b,0)):'—'],['Worst 5% mean',signed(mean(tail),'R')],['After losses',signed(mean(filtered.filter((t,i)=>i&&filtered[i-1].r<0).map(t=>t.r)),'R')]])}
    ${plot(s.path)}<p>Filtered equity · indexed to 100</p></section>
    <section><h2>Monte Carlo · 500 paths of 100 trades</h2><p>Independent resampling with replacement, fixed seed 127. Sequence dependence and unseen losses are excluded. These are sample scenarios, not forecasts. ${filtered.length<30?'Very small sample.':''}</p>
    ${metrics([['5th percentile',signed(sim.q05)],['Median',signed(sim.q50)],['95th percentile',signed(sim.q95)],['DD ≥ 10%',pct(sim.breach)],['DD ≥ 50%',pct(sim.ruin)]])}</section>
    <div class="grid">${buckets('Instruments',t=>t.symbol)}${buckets('Strategy contribution',t=>t.strategy)}${buckets('Hour closed UTC',t=>t.utc.slice(11,13))}${buckets('Duration',t=>t.minutes<15?'Under 15m':t.minutes<60?'15–59m':t.minutes<240?'1–4h':'4h+') }${buckets('Month · observed trades',t=>t.utc.slice(0,7))}
    <section><h2>Risk sensitivity</h2>${table(['Risk','Net','Close drawdown'],[.1,.25,.5,.55,.75,1,1.5,2].map(v=>{const q=drawdowns(filtered,v);return [pct(v),signed(q.net),pct(q.dd)]}))}</section></div>`
   a.insertAdjacentHTML('beforeend',report(filtered,jf.risk))
   $('#evaluation').onsubmit=e=>{
    e.preventDefault()
    const args=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]))
    const result=evaluation(filtered,{...args,risk:jf.risk})
    e.target.nextElementSibling.textContent=result?result.reason+' · trade '+result.trade+' · '+result.date+' · index '+fmt(result.balance):'No limit or target reached in this sample.'
   }
 }
 root.addEventListener('submit',e=>{
   e.preventDefault()
   const f=e.target,v=Object.fromEntries(new FormData(f))
   if(!f.isConnected)return
   const output=f.parentElement.querySelector('output')
   switch(f.id){
    case 'strategy':return
    case 'interval':case 'season':case 'scan':
     if('threshold'in v)v.threshold=+v.threshold
     Object.assign(state,v);save();updatePrefs();render();break
    case 'whatif':jf={...v,risk:+v.risk,cap:+v.cap};journal();break
    case 'recover':output.textContent='Required gain '+pct(recovery(+v.loss));break
    case 'margin':output.textContent='Estimated margin $'+fmt(v.notional/v.leverage);break
    case 'shock':{
     const list=v.positions.trim().split(/\r?\n/).map(row=>row.split(',').map(t=>t.trim()))
     if(list.some(r=>r.length!==3||r.some(x=>!x)||!Number.isFinite(r[1]*r[2]))){output.textContent='Check each name, exposure and change.';return}
     const pnl=list.map(r=>r[1]*r[2]/100)
     output.innerHTML=table(['Position','Shock P&L USD'],[...list.map((r,i)=>[esc(r[0]),signed(pnl[i],'')]),['Portfolio',signed(pnl.reduce((a,b)=>a+b,0),'')]])
     break
    }
    case 'note':state.notes=[{...v,when:new Date().toISOString()},...state.notes||[]];save();render();break
    case 'prefs':for(const k of ['compact','mono','pin'])state[k]=v[k]==='1';save();updatePrefs();render();break
   }
 })
 root.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]')?.dataset.act
  if(!a)return
  const [action,k]=a.split(':')
  switch(action){
    case 'page':navigate(+k);break
    case 'close':dlg.close();break
    case 'symbol':state.symbol=k;save();updatePrefs();navigate(2);break
    case 'refresh':cache.clear();render();break
    case 'watch':state.watch=state.watch.includes(k)?state.watch.filter(x=>x!==k):[...state.watch,k];save();render();break
    case 'remove':if(confirm('Delete this note from the browser?')){state.notes.splice(+k,1);save();render()}break
    case 'import':try{journalText=$('#ledger').value;ledger=parseLedger(journalText);if(!ledger.length)throw Error('Add at least one trade.');journal()}catch(err){ledger=[];$('#analysis').replaceChildren();$('#error').textContent=err.message}break
    case 'clear':ledger=[];journalText='';journal();break
    case 'export':if(results){
     const a=document.createElement('a')
     a.href=URL.createObjectURL(new Blob([JSON.stringify(results)],{type:'application/json'}))
     a.download='aureum-'+results.symbol+'-'+results.tf+'.json'
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }break
  }
 })
}
async function boot(){
 await window.mxLookReady
 const member=await (window.MX_ME||window.MS_ACCT)
 start(member)
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true})
else boot()

function report(rows,risk){
 const stats=performance(rows,risk)
 const tiles=(values,field)=>'<div class="tilegrid">'+values.map(t=>{
  const n=field==='ok'?100*t.ok/t.n:field==='dd'?-t.dd:t.net
  return `<article class="${n>0?'pos':n<0?'neg':''}"><small>${t.date}</small><b>${pct(n)}</b><small>${t.n} trades</small></article>`
 }).join('')+'</div>'
 return `<section><h2>Strategy leaderboard</h2><p>Ranked by contribution to portfolio return in percentage points. Net and drawdown use each strategy on its own. Recent change compares the last ten trades with the ten before those in mean R. Profit factor requires losses.</p>
 ${table(['Strategy','Count','Contribution','Net','Close DD','Profit factor','Recent change'],stats.ranks.map(t=>[esc(t.name),t.n,signed(t.contribution,' pp'),signed(t.net),pct(t.dd),fmt(t.pf),signed(t.recent,'R')]))}</section>
 <section><h2>Monthly returns</h2><p>Only submitted trades. Months may be partial. Empty periods are omitted.</p>${tiles(stats.months,'net')}</section>
 <section><details><summary>Drawdown calendar · deepest close below the prior peak each UTC day</summary>${tiles(stats.days,'dd')}</details>
 <details><summary>Consistency calendar · percentage of trades following the plan</summary>${tiles(stats.days,'ok')}</details></section>
 <section><h2>Paper evaluation</h2><p>First limit or target reached on filtered closes. Daily losses are relative to the UTC day’s start, total loss and target to the initial balance. A count breach occurs on the first excess trade. Intratrade losses are unknown.</p>
 ${form('evaluation',number('daily','Daily loss %',4,.1,100,.1)+number('total','Total loss %',10,.1,100,.1)+number('target','Target %',8,.1,100,.1)+number('count','Trades / day',5,1,5000),'Evaluate')}<output></output></section>`
}
function openingReport(c,hour){
 const list=openings(c,hour)
 return `<h2>Nasdaq · first hour range</h2><p>Select the first hour in UTC. This compares the four following hourly bars on the same UTC day. A fixed UTC window does not adjust for exchange daylight saving.</p>
 ${form('opening',number('hour','UTC start',hour,0,19),'Compare')}
 ${table(['Day','Range','Broke high','Broke low','4h move'],list.reverse().map(x=>[x.date,pct(x.range),x.above?'Yes':'No',x.below?'Yes':'No',signed(x.move)]))}`
}

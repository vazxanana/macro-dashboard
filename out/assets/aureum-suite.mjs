import {breed,forwardResult,bars,mean,groups,corr,measure,season,similar,drawdowns,simulate,recovery,reviewLedger,limits,behaviour,recoveryPeriods,stability,replay,walk,aligned,performance,evaluation,openings,surprise,eventMoves,fxStrength,fundsHeader,statement,recordsCSV,goldModel,compareRules,portfolios,executionHeader,auditFills,portfolioRisk,dependencies} from './aureum-research.mjs'

const markets={xau:'Gold',xag:'Silver',nas100:'Nasdaq 100',spx500:'S&P 500',eurusd:'EUR/USD',gbpusd:'GBP/USD',usdjpy:'USD/JPY',audusd:'AUD/USD',usdcad:'USD/CAD',wtico:'WTI',us30:'Dow 30',us2000:'Russell 2000',uk100:'FTSE 100',de40:'DAX 40',xpt:'Platinum',xcu:'Copper',xaueur:'Gold (EUR)',usb10y:'US 10Y bond',btc:'Bitcoin',eth:'Ether'}
const tabs=['Overview','Radar','Markets','Relationships','Strategy Lab','Journal','Risk','Notebook','Settings','Pulse','Accounts','Macro','Academy','Member','Compare','Exposure','Whiteboard','Decision','Mission Control','Equities','Community','Circles','Study','Activity','Aureum Black','Inputs','Replay']
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const pct=n=>Number.isFinite(n)?fmt(n)+'%':'—'
const signed=(n,end='%')=>`<span class="${n>0?'pos':n<0?'neg':''}">${fmt(n)}${Number.isFinite(n)?end:''}</span>`
const utc=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')
const metric=(k,v)=>`<div class="metric"><small>${k}</small><strong>${v}</strong></div>`
const metrics=rows=>'<div class="metrics">'+rows.map(x=>metric(...x)).join('')+'</div>'
const table=(cols,rows)=>`<div class="scroll"><table><thead><tr>${cols.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table>${rows.length?'':'<p class="notice">No matching observations. Check the available dates and filters or open Tips.</p>'}</div>`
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
 <svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>
  <filter id="orbitRefraction" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
   <feTurbulence type="fractalNoise" baseFrequency=".006 .013" numOctaves="2" seed="4" result="surface"/>
   <feDisplacementMap in="SourceGraphic" in2="surface" scale="24" xChannelSelector="R" yChannelSelector="B"/>
  </filter>
 </defs></svg>
 <button id="pill" aria-haspopup="dialog" aria-label="Open Aureum command centre"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="16" cy="16" r="9"/><ellipse cx="16" cy="16" rx="16" ry="4" transform="rotate(-25 16 16)"/></svg><span>Desk</span><small>Ctrl K</small></button>
 <dialog aria-label="Aureum command centre"><header><b>Aureum Desk</b><time></time><small id="timerNote" role="status" hidden>Focus complete</small><button data-act="mini" aria-label="Mini terminal" title="Mini terminal">⌁</button><button id="timer" data-act="unfocus" hidden></button><button data-act="privacy" aria-label="Privacy mask" title="Privacy mask">◉</button><input type="search" placeholder="Find a market or tool" aria-label="Search tools and markets"><button aria-label="Close" data-act="close">✕</button></header><nav aria-label="Desk tools"></nav><main></main><footer id="dock" hidden></footer></dialog>
 <dialog id="mask" aria-label="Privacy mask"><article><h1>Desk hidden</h1><p>This screen shield is for privacy. It does not sign you out or lock your account.</p><button data-act="reveal">Reveal desk</button></article></dialog>
 <dialog id="guide" aria-label="Feature tour"><article></article><button data-act="skip">Skip tour</button></dialog>`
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
     const res=await fetch('/md/bars?'+(['btc','eth'].includes(k)?'src=kraken&':'')+'sym='+encodeURIComponent(k)+'&tf='+tf+'&n=500',{cache:'no-store',signal:AbortSignal.timeout(12000)})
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
   root.querySelectorAll('[data-at]').forEach(el=>el.textContent=countdown(+el.dataset.at))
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
 // The command centre keeps per-member preferences, never trade data, in layouts.
 const looks={
  original:['Follow desk'],oled:['OLED Black','#000000','#080808','#f2f2f2'],
  platinum:['Obsidian platinum','#08090c','#16191e','#cbd4e1'],
  gold:['Imperial Gold','#110e0a','#231e17','#ffd18d'],
  titanium:['Titanium','#151a21','#292f39','#dce9fb'],
  nebula:['Nebula','#140f23','#261f37','#d7afff'],
  emerald:['Emerald','#061714','#102924','#95ebc5'],
  arctic:['Arctic','#e3eef5','#f8fbff','#165781'],
  tokyo:['Midnight Tokyo','#080e27','#111e40','#ff9dd1'],
  mono:['Monochrome','#101010','#202020','#f3f3f3'],
  aurora:['Aurora','#06151e','#112739','#86eddc']
 }
 const labels=Object.fromEntries(Object.entries(looks).map(([id,v])=>[id,v[0]]))
 const keys=tabs.map((_,i)=>i)
 const cleanIds=v=>Array.isArray(v)?[...new Set(v.filter(i=>keys.includes(i)))]:[]
 const order=()=>[...new Set([...cleanIds(state.order),...keys])]
 const visible=()=>order().filter(i=>i===8||!cleanIds(state.hidden).includes(i))
 const trialKey='auForward.1:'+member.u
 const historyKey=key+':history'
 let recentTabs=[]
 try{recentTabs=cleanIds(JSON.parse(sessionStorage.getItem(historyKey)))}catch{}
 const snapshotFields=['mode','home','order','hidden','favourites','start','symbol','watch','tf','rank','group','filter','threshold','skin','compact','mono','scale','palette','accent','pin','reduce','contrast','glass','colour','auto','day','night','session','wallpaperMode']
 const settings=()=>Object.fromEntries(snapshotFields.map(k=>[k,state[k]]))
 const saveHistory=i=>{
  if(state.usage){
    state.visits={...state.visits,[i]:Number(state.visits?.[i]||0)+1}
    save()
  }
  recentTabs=[i,...recentTabs.filter(n=>n!==i)].slice(0,8)
  try{sessionStorage.setItem(historyKey,JSON.stringify(recentTabs))}catch{}
 }
 const dest=state.start==='recent'?recentTabs[0]:Number(state.start)
 if(visible().includes(dest))page=dest
 const tips=[
  'Use Radar to choose instruments, then drag the handles here to rearrange widgets.',
  'Choose a few instruments and widen your filter if the scan has no matches.',
  'Try a longer interval when the selected market lacks recent bars.',
  'Choose two markets on Radar. Comparisons require matching close times.',
  'Start with the faster EMA below the slower EMA. Save a version before comparing settings.',
  'Paste trades with the header shown. Use UTC and include costs in each R result.',
  'Enter paper limits first. Drawdown measured at closes can miss intraday losses.',
  'Add an HTTPS source and a short note. Remove private details before sharing a file.',
  'If a tool disappears, check the hidden tools list. Settings stays available.',
  'Choose a release for its price response. Refresh after a release to check for changed values.',
  'Each account starts with an opening balance. Load the sample to inspect the format.',
  'Read each series date. A missing observation is excluded from aligned comparisons.',
  'Choose a lesson or practise reading a chart before revealing future candles.',
  'Export your browser profile before clearing preferences. Pasted trade records are excluded.',
  'Compare instruments over the same dates. Select a different interval if no dates overlap.',
  'Use underlying units and a protective stop on the correct side of the fill.',
  'Load a chart or draw on the board. The timeline controls which strokes appear in exports.',
  'Capture a paper plan with consent. The review requires ten later closed candles.',
  'Radar sets the market list. Add a paper statement in Accounts to see its equity here.',
  'Name each CSV after its ticker. The monitor compares dates present in every file.',
  'Choose a category, read the sharing notice and submit only if you agree. Withdraw from Your responses.',
  'Open a circle assigned to your handle. Refresh before sharing a board or entering a forecast.',
  'Check the exact preview before sending a question. Weekly review needs a Journal import.',
  'Review sign-ins and manage registered passkeys. Recovery codes appear only once.',
  'Move the replay clock to an earlier bar and press Play. Only this workspace follows the clock.',
  'Copy the column headings exactly. Keep dates and units consistent across rows.'
 ]
 function showTip(){
   const help=document.createElement('dialog')
   help.className='suiteTip'
   help.setAttribute('aria-label','Tool tip')
   help.innerHTML=`<article><h2>${tabs[page]}</h2><p>${tips[page]}</p><button type="button">Got it</button></article>`
   root.append(help);help.onclose=()=>help.remove()
   help.querySelector('button').onclick=()=>help.close();help.showModal()
 }

 function navBar(){
   pinned();sidebar(false);quick.hidden=true
   const fav=cleanIds(state.favourites).filter(k=>visible().includes(k))
   $('nav').innerHTML=visible().map(k=>`<button data-act="page:${k}" aria-pressed="${k===page}">${tabs[k]}</button>`).join('')
   $('nav').insertAdjacentHTML('beforeend','<button type="button" id="tipButton">Tips</button>')
   $('#tipButton').onclick=showTip
   $('nav [aria-pressed=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
   $('#dock').innerHTML=fav.map(k=>button('page:'+k,'★ '+tabs[k])).join('')
   $('#dock').hidden=!fav.length
 }
 const zoneHour=(zone,date)=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(date))
 function appearance(){
  const d=new Date(),h=d.getHours()
  let id=state.auto?(h>=7&&h<19?state.day:state.night):state.skin
  if(!Object.hasOwn(looks,id))id='original'
  const [,base,panel,accent]=looks[id]
  const light=id==='arctic'||(!base&&document.documentElement.dataset.theme==='light')
  const val=(k,v)=>v?host.style.setProperty('--'+k,v):host.style.removeProperty('--'+k)
  const fg=light?'#101820':'#f5f8fb',bg=light?'#ffffff':'#000000'
  const tint=light?'#133763':'#e0ebff'
  const contrast=state.contrast
  host.dataset.look=id
  host.dataset.mode=light?'day':'night'
  host.toggleAttribute('still',!!state.reduce)
  host.toggleAttribute('strong',!!contrast)
  host.toggleAttribute('safe',!!state.colour)
  const choice=state.palette
  const pick=state.session?(zoneHour('America/New_York',d)>=8&&zoneHour('America/New_York',d)<17?'coral':zoneHour('Europe/London',d)>=8&&zoneHour('Europe/London',d)<17?'blue':'jade'):choice
  const accents={blue:['#a7d4ff','#10518c'],jade:['#95e6c9','#006344'],coral:['#ffada4','#a62d29'],amber:['#f4d6a6','#804713']}
  const chosen=Object.hasOwn(accents,pick)?accents[pick][Number(light)]:accent
  val('accent',contrast?fg:chosen)
  val('ds-canvas',contrast?bg:base)
  val('ds-text',contrast||base?fg:null)
  val('ds-secondary',contrast?fg:base?light?'#445669':'#bec9d9':null)
  val('ds-panel',contrast?bg:panel)
  val('ds-popup',contrast?bg:panel)
  val('ds-tile',contrast?bg:base?tint+'11':null)
  val('ds-line',contrast?fg:base?tint+'30':null)
  val('ds-button',contrast?fg:chosen)
  val('ds-on',contrast?bg:chosen?light?'#ffffff':'#0c1019':null)
  val('ds-tint',chosen?chosen+'18':null)
  val('ds-edge',contrast?fg:chosen?chosen+'8a':null)
  host.style.setProperty('--glass-level',String([65,80,95].includes(state.glass)?state.glass:95)+'%')
  host.style.setProperty('--scale',[90,100,110,120].includes(state.scale)?String(state.scale/100):'1')
  host.toggleAttribute('tinted',!!state.glass&&!contrast)
  wallpaper()
  const logo=$('#pill small')
  logo.textContent='Ctrl '+(state.hotkey||'K')
 }
 function preferences(){
  const toggle=(id,name)=>choice(id,name,{0:'Off',1:'On'},+!!state[id])
  const options=(id,title,def)=>choice(id,title,labels,state[id]||def)
  const listed=order().map((i,n)=>`<div class="sortline"><b>${tabs[i]}</b>
   ${button('star:'+i,cleanIds(state.favourites).includes(i)?'★ Pinned':'☆ Pin')}
   ${i===8?'<small>Always visible</small>':button('hide:'+i,visible().includes(i)?'Hide':'Show')}
   <button aria-label="Move ${tabs[i]} up" data-act="move:${i}" ${n?'':'disabled'}>↑</button></div>`).join('')
  return `<div class="row"><h1 class="grow">Your workspace</h1>${button('page:13','Member centre')}${button('tour','Take a tour')}</div>
  <section><h2>Appearance</h2><p>These choices personalise the command centre on this device. Follow desk uses your Profile theme.</p>
  <form id="prefs">
  <div class="looks">${Object.entries(looks).map(([k,[name,base,panel,accent]])=>`<label><input type="radio" name="skin" value="${k}" ${(state.skin||'original')===k?'checked':''}><span style="--sample:${base||'var(--ds-canvas)'};--tone:${panel||'var(--ds-tile)'};--ink:${accent||'var(--accent)'}"><i></i></span>${name}</label>`).join('')}</div>
  <div class="tools">${choice('palette','Accent',{default:'From theme',blue:'Sky',jade:'Jade',coral:'Coral',amber:'Amber'},state.palette)}
  ${choice('glass','Glass opacity',{0:'From theme',65:'65%',80:'80%',95:'95%'},state.glass)}
  ${choice('compact','Spacing',{0:'Comfortable',1:'Compact'},+!!state.compact)}
  ${choice('mono','Typeface',{0:'System',1:'Monospace'},+!!state.mono)}
  ${choice('scale','Text size',{90:'90%',100:'100%',110:'110%',120:'120%'},state.scale||100)}
  ${toggle('contrast','High contrast')}${toggle('reduce','Reduce motion')}${toggle('colour','Blue / orange with arrows')}</div>
  <div class="tools">${toggle('auto','Scheduled themes')}${options('day','07:00 local','arctic')}${options('night','19:00 local','oled')}${toggle('session','Session accents')}</div>
  <p>When enabled, the schedule overrides the selected theme. Accents use New York coral from 08–17 local, then London blue from 08–17 local, otherwise Tokyo jade.</p>
  <div class="tools">${choice('sound','Timer sound',{off:'Silent',soft:'Soft',clear:'Clear'},state.sound||'off')}${choice('start','Open on',{...Object.fromEntries(visible().map(i=>[i,tabs[i]])),recent:'Last tab'},state.start||0)}
  ${choice('hotkey','Ctrl / ⌘ shortcut',{K:'K',J:'J',U:'U'},state.hotkey||'K')}
  ${choice('pin','Launcher',{0:'Desk',1:'Instrument'},+!!state.pin)}
  <button class="primary">Save preferences</button></div></form></section>
  <section><h2>Wallpaper</h2><p>Saved in this browser. High contrast hides the picture. Use an image you own.</p><div class="tools"><input type="file" aria-label="Wallpaper image" id="picture" accept="image/png,image/jpeg,image/webp"><button id="noPicture">Remove picture</button></div><p role="status" id="fileStatus"></p></section>
  <div class="grid"><section><h2>Tool order and dock</h2><p>Alt + 1–9 opens a visible tool by position. Swipe across the top title on mobile. Hidden tools remain searchable.</p>${listed}</section>
  <div><section><h2>Saved layouts</h2><p>Save the current look, watchlist, interval and navigation. Apply preferences before saving. Trade data and notes stay separate.</p>
  ${form('snapshot','<label>Name<input name="title" required maxlength="32" placeholder="Morning desk"></label>','Save layout')}
  ${(state.layouts||[]).map((v,i)=>`<div class="row"><b class="grow">${esc(v.title)}</b>${button('recall:'+i,'Restore')}${button('drop:'+i,'Delete')}</div>`).join('')}
  </section><section><h2>Recent tools</h2><div class="tools">${recentTabs.filter(i=>i!==8).map(i=>button('page:'+i,tabs[i])).join('')||'Visit another tool to start your history.'}</div></section>
  <section><h2>Focus timer</h2>${form('focus',number('minutes','Minutes',25,1,180),'Start focus')}<p>Expands the current workspace and hides the dock. Escape exits focus. Choose the timer sound in Appearance.</p></section></div></div>`
 }
 function prefsSubmit(id,v){
  if(id==='prefs'){
    for(const k of ['compact','mono','pin','contrast','reduce','colour','auto','session'])state[k]=v[k]==='1'
    for(const k of ['sound','skin','palette','start','day','night','hotkey'])state[k]=v[k]
    for(const k of ['scale','glass'])state[k]=Number(v[k])
  }else if(id==='snapshot'){
    if(!v.title.trim())return
    if(state.layouts?.length>=10){alert('Delete a layout before adding another.');return}
    state.layouts=[{title:v.title.trim(),values:settings()},...(state.layouts||[])]
  }else if(id==='focus'){
    $('#timerNote').hidden=true;focusUntil=Date.now()+Number(v.minutes)*60000
    tickFocus();navigate(visible().find(i=>i!==8)??8);return
  }else return
  save()
  const apply=()=>{updatePrefs();navBar();render()}
  if(document.startViewTransition&&!state.reduce&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(apply)
  else apply()
 }
 function workspaceAction(action,k){
  const i=Number(k),ids=order()
  const toggle=(a,x)=>a.includes(x)?a.filter(y=>x!==y):[...a,x]
  switch(action){
   case 'resetHome':state.home={...state.home,[day()]:layoutKeys};state.mode={...state.mode,[day()]:'custom'};break
   case 'mini':drawMini(k||state.symbol);return
   case 'ambient':ambientMode(!ambient);return
   case 'dismiss':closeQuote();mini.hidden=true;return
   case 'star':state.favourites=toggle(cleanIds(state.favourites),i);break
   case 'hide':if(i!==8)state.hidden=toggle(cleanIds(state.hidden),i);break
   case 'move':{const n=ids.indexOf(i);if(n<1)return;ids.splice(n,1);ids.splice(n-1,0,i);state.order=ids;break}
   case 'recall':for(const prop of snapshotFields)state[prop]=state.layouts[i].values[prop];break
   case 'drop':if(!confirm('Delete this saved layout?'))return;state.layouts.splice(i,1);break
   case 'privacy':endCapture();clearRecovery();closeQuote();cancelSpeech();$('#mask').showModal();return
   case 'reveal':$('#mask').close();return
   case 'unfocus':focusUntil=0;tickFocus();return
   case 'lesson':search.value='';lesson(i);return
   case 'basket':state.basket=k;state.symbol=baskets[k][0];state.compare=baskets[k][1];save();updatePrefs();render();return
   case 'forgetChart':state.bookmarks.splice(i,1);save();render();return
   case 'pinTab':storeTab(page);return
   case 'unpin':storeTab(i,true);return
   case 'hideRail':sidebar(false);return
   case 'closePeek':quick.hidden=true;return
   case 'quick':quick.hidden=true;page=i;open();return
   case 'note':navigate(7);root.querySelectorAll('main pre')[i]?.scrollIntoView({block:'center'});return
   case 'trade':{
    const t=ledger[i]
    if(!t)return
    search.value=''
    main.innerHTML='<h1>'+esc(t.symbol)+' · '+esc(t.strategy)+'</h1>'+metrics([['Close UTC',t.utc],['Net',signed(t.r,'R')],['Minutes',t.minutes],['Rules',t.rule]])+button('page:5','Open Journal')
    return
   }
   case 'tour':tour(0);return
   case 'step':tour(i);return
   case 'finish':$('#guide').close();navigate(1);return
   default:return
  }
  const scroll=main.scrollTop
  save();updatePrefs();navBar();render();main.scrollTop=scroll
 }
 let focusUntil=0
 function tickFocus(){
   timerAlerts()
   const remaining=Math.ceil((focusUntil-Date.now())/1000)
   host.toggleAttribute('focus',remaining>0)
   $('#timer').hidden=remaining<=0
   if(remaining>0)$('#timer').textContent='End focus · '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
 }
 function tour(i){
   const slides=[['Welcome to your desk','Open the command centre from the floating button or your keyboard shortcut. Press Escape to return to the desk.'],['Choose a watchlist','In Radar, tap instruments to add or remove them. Scan closed bars and open an instrument to compare intervals.'],['Test a rule','Strategy Lab simulates EMA entries. Compare second-half results and fees before drawing conclusions. No orders are placed.'],['Review your journal','Paste six-column CSV rows to compare results. Trades stay in memory. Saving notes and workspace layouts uses this browser.']]
   const [title,text]=slides[i]
   $('#guide article').innerHTML=`<small>${i+1} / ${slides.length}</small><h1>${title}</h1><p>${text}</p><div class="tools">${i?button('step:'+(i-1),'Back'):''}${i===slides.length-1?button('finish','Choose instruments','primary'):button('step:'+(i+1),'Next','primary')}</div>`
   if(!$('#guide').open)$('#guide').showModal()
 }
 dlg.addEventListener('cancel',e=>{if(focusUntil>Date.now()){e.preventDefault();focusUntil=0;tickFocus()}})
 document.addEventListener('keydown',e=>{
   if(dlg.open&&!$('#guide').open&&!$('#mask').open&&e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&/^[1-9]$/.test(e.key)){
    const i=visible()[Number(e.key)-1]
    if(i!==undefined){e.preventDefault();e.stopPropagation();navigate(i)}
   }
 },true)
 let touch
 $('header').addEventListener('touchstart',e=>{touch=e.touches.length===1&&!e.target.closest('input,button')?e.touches[0]:null},{passive:true})
 $('header').addEventListener('touchend',e=>{
  if(!touch)return
  const end=e.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY
  touch=null
  if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*2)return
  const ids=visible(),i=ids.indexOf(page)+(dx<0?1:-1)
  if(ids[i]!==undefined)navigate(ids[i])
 },{passive:true})
 setInterval(()=>{if(dlg.open&&(state.auto||state.session))appearance()},60000)

 function navigate(i){
  if(capture&&i===23)endCapture()
  else if(capture&&i!==26&&markers.length<100)markers.push({page:i,sec:(window.performance.now()-startedAt)/1000})
  if($('#ledger'))journalText=$('#ledger').value
  search.value=''
  if(i!==0)ambientMode(false)
  page=i
  saveHistory(i)
  navBar()
  main.scrollTop=0
  render()
 }
 const open=()=>{quick.hidden=true;if(!dlg.open)dlg.showModal();appearance();navigate(page);clock();tickFocus();if(page!==23)deskRequest("/api/suite-ops").then(showBadge).catch(()=>{})}
 pill.onclick=open
 // Keep the command centre off the chart canvas. The phone keeps its floating shortcut.
 const chartAccount=document.querySelector('body.cp #cp-acct')
 if(chartAccount){
  const launch=document.createElement('button')
  launch.type='button'
  launch.className='cp-b cp-desk-launch'
  launch.title='Open Aureum Desk (Ctrl K)'
  launch.setAttribute('aria-haspopup','dialog')
  launch.textContent='Desk'
  launch.onclick=open
  chartAccount.before(launch)
  const adapt=()=>{pill.style.display=launch.getClientRects().length?'none':''}
  new ResizeObserver(adapt).observe(launch)
  adapt()
 }
 dlg.onclose=()=>{revision++;if($('#ledger'))journalText=$('#ledger').value}
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.shiftKey||(!e.ctrlKey&&!e.metaKey)||e.code!=='Key'+(state.hotkey||'K')||$('#mask').open||$('#guide').open||document.querySelector('dialog[open]'))return
   if(!dlg.open&&e.target.closest?.('input,select,textarea,[contenteditable=true]'))return
   e.preventDefault();e.stopPropagation()
   if(!dlg.open)open()
   search.focus();search.select()
 },true)
 setInterval(()=>{if(dlg.open&&!document.hidden){clock();tickFocus()}},1000)
 search.oninput=()=>{
   if($('#ledger'))journalText=$('#ledger').value
   const q=search.value.trim().toLowerCase()
   if(!q){navigate(page);return}
   revision++
   findAll(q)
 }
 search.onkeydown=e=>{if(e.key==='Enter'&&search.value)main.querySelector('button')?.click()}
 function updatePrefs(){
  appearance()
  host.style.setProperty('--pad',state.compact?'12px':'19px')
  host.style.fontFamily=state.mono?'ui-monospace,monospace':'system-ui,sans-serif'
  pill.querySelector('span').textContent=state.pin?markets[state.symbol]:'Desk'
 }
 updatePrefs()
 const feeds=new Map()
 const paperAccess=member.role==='owner'||member.perms?.obsidian===true
 async function feed(path){
  const old=feeds.get(path)
  if(old&&Date.now()-old.time<60000)return old.value
  try{
   const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000)})
   if(!r.ok)return null
   const value=await r.json()
   if(!value||value.ok===false)return null
   feeds.set(path,{time:Date.now(),value})
   return value
  }catch{return null}
 }
 const timeOf=t=>typeof t==='number'?t>1e11?t/1000:t:Date.parse(t)/1000
 let schedule=[],activeEvent=null
 const cleanCal=c=>Array.isArray(c?.cal)?c.cal.filter(e=>e&&Number.isFinite(e.at)&&e.at>1e9&&e.at<1e11&&typeof e.title==='string').sort((a,b)=>a.at-b.at):[]
 const important=e=>/^high$/i.test(e.impact)
 const upcoming=()=>schedule.filter(e=>important(e)&&e.at>=Date.now()/1000).slice(0,5)
 const eventBtn=e=>button('event:'+schedule.indexOf(e),(e.country||'')+' '+e.title)
 const countdown=at=>{
   const secs=Math.ceil(at-Date.now()/1000)
   return secs>0?Math.floor(secs/3600)+'h '+Math.floor(secs%3600/60)+'m '+secs%60+'s':'Released or due'
 }
 function eventList(list){
  return table(['UTC','Release','Time left'],list.map(e=>[utc(e.at),eventBtn(e),`<span data-at="${e.at}">${countdown(e.at)}</span>`]))
 }
 function deskPerformance(){
   if(member.role!=='owner')return ''
   const read=window.MS_EDGE_DESKS?.rows
   const now=Date.now()/1000
   const sets=['obsidianx','obsidiany'].map(k=>{
     const rows=typeof read==='function'?read(k):null
     const closed=(Array.isArray(rows)?rows:[]).filter(t=>Number.isFinite(t.R)&&t.endT>=now-60*86400&&t.endT<=now).sort((a,b)=>a.endT-b.endT)
     const name=k==='obsidianx'?'X':'Y'
     if(!closed.length)return [name,'No loaded closes','—','—','—','—','—']
     const values=closed.map(t=>t.R)
     return [name,utc(closed[0].endT),utc(closed.at(-1).endT),closed.length,pct(100*values.filter(v=>v>0).length/closed.length),signed(mean(values)),signed(Math.min(...values))]
   })
   return `<section id="xy"><h2>Obsidian X and Y · paper performance</h2><p>Loaded closes from the last 60 days, including historical replay. Open each version on the main desk and refresh to populate its row. Values use each version’s reported trade percentages. Sizing differs. No portfolio return or intraday drawdown is inferred.</p>
    ${table(['Desk','First UTC','Last UTC','Closes','Wins','Mean per trade','Worst trade'],sets)}${button('refresh','Refresh')}</section>`
 }

 function paperBlock(p){
   if(!paperAccess)return ''
   if(!Array.isArray(p?.records))return '<section><h2>Obsidian · paper</h2><p>Paper positions unavailable.</p></section>'
   const opened=p.records.filter(r=>r?.status==='open')
   return `<section><div class="row"><h2 class="grow">Obsidian · paper positions</h2><a href="/#obsidian">Open desk ↗</a></div>${opened.length?table(['Market','Side','Entry','Stop','Target','Floating R'],opened.map(r=>[esc(String(r.market||'—').toUpperCase()),r.side>0?'Long':r.side<0?'Short':'—',fmt(r.entry,5),fmt(r.stop,5),r.target>0?fmt(r.target,5):'—',signed(r.float,'R')])):'<p>No open paper positions.</p>'}</section>`
 }
 async function overviewFeeds(fresh){
  const [cal,paper]=await Promise.all([feed('/cdata/macro/cache.json'),paperAccess?feed('/cdata/obsidian/home.json'):null])
  if(!fresh()||!$('#calendarBox'))return
  schedule=cleanCal(cal)
  $('#calendarBox').innerHTML=`<section><div class="row"><h2 class="grow">High-impact calendar</h2>${button('page:9','Pulse ↗')}</div>${upcoming().length?eventList(upcoming()):'<p>'+(Array.isArray(cal?.cal)?'No upcoming high-impact releases in the feed.':'Calendar unavailable.')+'</p>'}</section>`+paperBlock(paper)+deskPerformance()
 }
 function releaseTable(list){
  return table(['UTC','Release','Previous','Forecast','Actual','Actual − forecast'],list.map(e=>{
   const released=e.at<=Date.now()/1000
   const diff=released?surprise(e.actual,e.forecast):null
   return [utc(e.at),eventBtn(e),esc(e.previous??'—'),esc(e.forecast??'—'),released?esc(e.actual??'—'):'Pending',diff?fmt(diff.value,3)+' '+esc(diff.unit):'—']
  }))
 }
 async function mission(fresh,data,ranked,tf){
   const cal=await feed('/cdata/macro/cache.json')
   if(!fresh())return
   schedule=cleanCal(cal)
   const next=upcoming()[0],last=schedule.filter(e=>important(e)&&e.at<Date.now()/1000).at(-1)
   const unavailable=state.watch.filter(s=>!ranked.some(r=>r.sym===s))
   const cards=ranked.map(r=>`<section><div class="row">${marketBtn(r.sym)}<strong>${signed(r.change)}</strong></div>
    <p>${fmt(r.last.close,5)} · ${r.regime} · RSI ${fmt(r.rsi,1)}</p>${plot(data[r.sym].slice(-50).map(t=>t.close))}
    <small>${recent(data[r.sym],tf)}</small></section>`).join('')
   main.innerHTML=`<div class="row"><h1 class="grow">Mission Control</h1>${button('refresh','Refresh') }${button('page:1','Edit watchlist')}</div>
    <p>${tf} · last closed bars · checked ${utc(Date.now()/1000)} UTC. Refresh to update prices.</p>
    <div id="sessions"></div><small>Indicative weekday sessions without holiday adjustments.</small>
    <section><h2>Release watch</h2>${next?`${eventBtn(next)} <strong data-at="${next.at}"></strong>`:'<p>No upcoming high-impact event available.</p>'}
    ${last?`<p>Previous · ${utc(last.at)} UTC ${eventBtn(last)}</p>`:''}</section>
    ${unavailable.length?`<p class="notice">No usable bars for ${unavailable.map(s=>esc(markets[s])).join(', ')}. Refresh or try another interval in Radar.</p>`:''}
    <div class="grid">${cards}</div>${breadth(ranked,data,tf,state.watch)}
    ${snapshot||`<section><p>Use paper statements and open positions to monitor account risk here.</p>${button('page:10','Paper accounts')}</section>`}
    ${ledger.length?`<section><h2>Journal · latest five closes</h2>${table(['UTC','Symbol','Net','Plan'],ledger.slice(-5).reverse().map(t=>[esc(t.utc),esc(t.symbol),signed(t.r,'R'),esc(t.rule)]))}</section>`:''}`
   clock()
 }
 function geopolitics(items){
   const topics=[['Trade',/tariff|export ban|trade war|sanction|trade deal/i],['Conflict',/ceasefire|military|missile|invasion|conflict|airstrike|blockade|\bwar\b/i],['Diplomacy',/summit|peace talks|diploma|treaty|negotiation/i],['Politics',/election|referendum|government shutdown|coalition/i]]
   const events=items.map(n=>[n,topics.find(([,re])=>re.test(n.title))?.[0]]).filter(([,category])=>category)
   return `<section id="geo"><h2>Geopolitical timeline</h2><p>Keyword matches in the past 36 hours of desk headlines. Times are publication times. Check each source for context.</p>
   ${events.length?events.map(([n,category])=>`<a class="headline" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><small>${utc(n.when)} UTC · ${category}</small><b>${esc(n.title)} ↗</b></a>`).join(''):'<p>No matching headlines available.</p>'}</section>`
 }
 const initialReleases=new Map()
 function revisions(events){
   const changes=[]
   for(const e of events){
     if(e.actual==null||!String(e.actual).trim())continue
     const key=JSON.stringify([e.country,e.title,e.at])
     const current=String(e.actual).trim()
     if(!initialReleases.has(key))initialReleases.set(key,current)
     else if(initialReleases.get(key)!==current)changes.push([utc(e.at),esc(e.title),esc(initialReleases.get(key)),esc(current)])
   }
   return `<section id="revisionLog"><h2>Release revisions</h2><p>Actual values compared with the first reading observed in Pulse in this tab. Includes formatting changes and feed corrections. Earlier revisions are unknown.</p>
    ${changes.length?table(['Release UTC','Event','First seen','Current'],changes):'<p>No changes observed. Refresh after the next update.</p>'}</section>`
 }

 async function pulse(fresh){
   const [cal,news]=await Promise.all([feed('/cdata/macro/cache.json'),feed('/cdata/macro/market-news.json')])
   if(!fresh())return
   schedule=cleanCal(cal)
   const now=Date.now()/1000,headlines=new Map()
   for(const arr of Object.values(news?.markets||{})){
    if(!Array.isArray(arr))continue
    for(const item of arr){
     const when=timeOf(item?.at)
     if(!item?.title||!/^https:\/\//i.test(item.link)||!(when<=now&&when>now-36*3600))continue
     headlines.set(item.link,{...item,when})
    }
   }
   const recent=[...headlines.values()].sort((a,b)=>b.when-a.when).slice(0,24)
   const past=schedule.filter(e=>e.at<=now&&important(e)).reverse().slice(0,20)
   const next=upcoming()
   const banks=schedule.filter(e=>/rate decision|policy statement|monetary policy|cash rate|bank rate|funds rate|refinancing rate/i.test(e.title))
   const inflation=schedule.filter(e=>/CPI|inflation|consumer price/i.test(e.title))
   main.innerHTML=`<div class="row"><h1 class="grow">Pulse</h1>${button('refresh','Refresh')}</div><p>Calendar and news from the desk · checked ${utc(now)} UTC. Select a release to compare market moves.</p>
    <section><h2>High-impact events</h2>${next.length?eventList(next):'<p>'+(Array.isArray(cal?.cal)?'No upcoming releases in the current window.':'Calendar unavailable.')+'</p>'}</section>
    ${eventRisk(now)}<section><h2>Recent surprises</h2><p>Only matching units are compared. Percentage differences are percentage points. Figures reflect the current feed, including revisions.</p>${releaseTable(past)}</section>
    <section><h2>Headlines · past 36 hours</h2>${recent.map(n=>`<a class="headline" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><small>${utc(n.when)} UTC · ${esc(n.src||'Source')}</small><b>${esc(n.title)} ↗</b></a>`).join('')||'<p>'+(news?.markets?'No recent headlines.':'News unavailable.')+'</p>'}</section>
    ${geopolitics(recent)}${revisions(schedule)}<section><h2>Central bank events</h2>${releaseTable(banks)}</section><section><h2>Inflation releases</h2><p>Compare only matching periods and definitions.</p>${releaseTable(inflation)}</section>${calendarExplanation()}`
   explain();newsButtons(recent)
 }
 async function warRoom(e){
   if(!e)return
   const token=++revision
   activeEvent=e
   const position=$('#reaction')?main.scrollTop:0
   main.innerHTML=`<div class="row"><h1 class="grow">War Room · event replay</h1>${button('page:9','All releases')}${button('retryEvent','Refresh prices')}</div><section class="hero"><span class="tag">${utc(e.at)} UTC · ${esc(e.country)}</span><h1>${esc(e.title)}</h1><p data-at="${e.at}">${countdown(e.at)}</p></section>${releaseTable([e])}<section><h2>Price reactions</h2><p>Each return starts from the last one-minute close before the release. Gaps, unfinished minutes and unavailable data stay blank. Coincidence does not establish a cause.</p><div id="reaction" role="status">Loading…</div></section>`
   const host=$('#reaction')
   if(e.at>Date.now()/1000){host.textContent='Waiting for the release. This view checks every minute while open.';return}
   const row=await Promise.all(['xau','nas100','eurusd'].map(async sym=>{
    const url='/md/bars?sym='+sym+'&tf=1m&from='+(e.at-600)+'&to='+Math.min(e.at+3660,Math.floor(Date.now()/1000))
    const history=bars((await feed(url))?.bars,60).filter(b=>b.time>=e.at-600&&b.time<e.at+3600)
    const moves=eventMoves(history,e.at)
    return [marketBtn(sym),...Object.values(moves).map(v=>signed(v)),plot(history.map(c=>c.close),true)]
   }))
   if(revision===token){host.innerHTML=table(['Instrument','1m','5m','15m','30m','60m','−10 to +60'],row);main.scrollTop=position}
 }
 function network(names,data,tf){
   const nodes=names.map((k,i)=>({k,x:310+220*Math.sin(2*Math.PI*i/names.length),y:193-150*Math.cos(2*Math.PI*i/names.length)}))
   const lines=[],alerts=[]
   for(const [i,a] of nodes.entries())for(const b of nodes.slice(i+1)){
    const {r,n}=corr(data[a.k],data[b.k],steps[tf])
    if(r===null||Math.abs(r)<.3)continue
    if(Math.abs(r)>=.8)alerts.push([marketBtn(a.k),marketBtn(b.k),signed(r,''),n])
    lines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="var(--${r<0?'bad':'good'})" stroke-width="${Math.abs(r)*6}" stroke-dasharray="${r<0?'6 5':'none'}"><title>${markets[a.k]} × ${markets[b.k]} · ${fmt(r)}</title></line>`)
   }
   const links=nodes.map(({k,x,y})=>`<g transform="translate(${x},${y})"><rect x="-53" y="-16" width="106" height="32" rx="16" fill="var(--ds-popup)" stroke="var(--ds-edge)"/><text x="0" y="5" text-anchor="middle" fill="var(--ds-text)" font-size="14">${markets[k]}</text></g>`)
   return `<section><h2>Universe · watchlist links</h2><p>Line width tracks correlation magnitude from 0.30. Dashed lines are negative. Use the matrix above for exact values.</p><svg class="network" viewBox="0 0 620 386" role="img" aria-label="Watchlist correlation network">${lines.join('')}${links.join('')}</svg></section>
    <section><h2>Correlation warnings</h2><p>Absolute correlations of 0.80 or more in this sample. Watchlist relationships do not measure position exposure.</p>${table(['Market','Related market','Correlation','Pairs'],alerts)}</section>`
 }
 async function strength(fresh){
   const pairs=['eurusd','gbpusd','audusd','usdjpy','usdcad'],series={}
   for(const sym of pairs){
    if(!fresh())return
    series[sym]=await load(sym,'1h')
   }
   if(!fresh()||!$('#strength'))return
   const fx=fxStrength(series)
   $('#strength').innerHTML='<h2>Currency strength</h2>'+(fx.length?`<p>${utc(fx[0].start)} – ${utc(fx[0].end)} UTC · log change in percent relative to the available currency basket, over 24 aligned hourly observations.</p>
    <div class="tilegrid">${fx.map(r=>`<article class="${r.v>0?'pos':'neg'}"><small>${r.name}</small><b>${signed(r.v)}</b></article>`).join('')}</div>`:'<p>Insufficient aligned FX history.</p>')
 }

 const exampleFunds=fundsHeader+'\n'+[
  '2026-01-01T00:00Z,Paper1,Atlas,1,USD,1,opening,10000,0,0,10000',
  '2026-01-01T00:00Z,Paper2,Lumen,1,EUR,1.10,opening,5000,0,0,5000',
  '2026-01-02T12:30Z,Paper1,Atlas,2,USD,1,trade,120,4,-1,10115',
  '2026-01-02T12:35Z,Paper2,Lumen,2,EUR,1.10,trade,-50,3,1,4948',
  '2026-01-03T11:00Z,Paper1,Atlas,3,USD,1,withdrawal,100,0,0,10015',
  '2026-01-04T11:00Z,Paper2,Lumen,3,EUR,1.10,deposit,250,0,0,5198'].join('\n')
 let fundText='',reportBase='USD',milestone=20000
 function downloadFile(name,type,body){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([body],{type}))
   a.download=name
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 let snapshot=null
 const positionHeader='alias,symbol,signed_units,entry,mark,fx'
 function valuation(r,raw,overnight){
  const lines=raw.trim().split(/\r?\n/)
  if(lines.shift()!==positionHeader||lines.length>300)throw Error('Use the supplied position headings and up to 300 rows.')
  const open=lines.map((line,i)=>{
   const [alias,symbol,units,entry,mark,fx,...rest]=line.split(',').map(x=>x.trim())
   if(rest.length||!r.accounts.some(x=>x.account===alias)||!/^[a-z0-9./_-]{1,18}$/i.test(symbol||'')||![units,entry,mark,fx].every(v=>Number.isFinite(+v)&&Math.abs(+v)<=1e12)||!+units||Math.min(+entry,+mark,+fx)<=0)throw Error('Check alias, instrument and prices on line '+(i+2))
   return {alias,symbol,units:+units,mark:+mark,pnl:(mark-entry)*units*fx}
  })
  const date=r.entries.at(-1).utc.slice(0,10)
  const trades=r.entries.filter(x=>x.type==='trade')
  const daily=trades.filter(x=>x.utc.startsWith(date)).reduce((a,t)=>a+t.converted,0)
  const floating=open.reduce((a,t)=>a+t.pnl,0)
  const health=r.accounts.map(a=>{
   const equity=a.close*a.fx+open.filter(t=>t.alias===a.account).reduce((s,t)=>s+t.pnl,0)
   return [esc(a.account),fmt(equity),a.mismatch?'Check balances':equity<=0?'Nonpositive equity':a.utc.slice(0,10)!==date?'Earlier cash record':'Balances reconcile']
  })
  return `<section id="paperSnapshot"><h2>Paper equity · ${r.base}</h2>
   <p>${fundText===exampleFunds?'Sample · ':''}${date} UTC · manually marked at the last statement entry. Daily P&amp;L includes closed net plus the change in floating P&amp;L. Funding and cash FX revaluation are excluded.</p>
   ${metrics([['Equity',fmt(r.balance+floating)],['Daily P&L',signed(daily+floating-overnight,'')],['Closed today',signed(daily,'')],['Floating',signed(floating,'')]])}
   <h3>Account health</h3>${table(['Alias','Equity','Cash check'],health)}
   <h3>Open positions</h3>${open.length?table(['Alias','Symbol','Units','Mark','Floating'],open.map(t=>[esc(t.alias),esc(t.symbol),fmt(t.units),fmt(t.mark,5),signed(t.pnl,'')])):'<p>No open positions entered.</p>'}
   <h3>Recent trades</h3>${trades.length?table(['UTC','Alias','ID','Net'],trades.slice(-6).reverse().map(t=>[t.utc,esc(t.account),esc(t.id),signed(t.converted,'')])):'<p>No closed trades in this statement.</p>'}</section>`
 }
 function markPositions(out,r){
   out.insertAdjacentHTML('beforeend',`<section><h2>Mark paper positions</h2><p>Enter the open positions at the final statement timestamp. Use signed underlying units for linear instruments, and reporting currency per quote currency unit. Leave just the headings if flat. This replaces the overview snapshot until reload or a statement edit.</p>
   ${form('markPositions','<textarea aria-label="Open positions" name="positions" required>'+positionHeader+'</textarea>'+number('overnight','Floating P&L at previous UTC close',0,-1e12,1e12,.01),'Update overview')}<output role="status"></output></section><div id="valuation"></div>`)
   const f=$('#markPositions')
   f.oninput=()=>{snapshot=null;$('#valuation').replaceChildren();f.nextElementSibling.textContent=''}
   f.onsubmit=e=>{
    e.preventDefault()
    f.oninput()
    const data=new FormData(f)
    try{snapshot=valuation(r,data.get('positions'),+data.get('overnight'));$('#valuation').innerHTML=snapshot}
    catch(err){f.nextElementSibling.textContent=err.message}
   }
 }

 function funds(){
   main.innerHTML=`<h1>Paper accounts</h1><p>Local statement analysis · no broker connection. Use aliases only. Closing the browser tab or refreshing clears your records.</p>
   <section><h2>Import a statement</h2>
   <details><summary>Format and conversion rules</summary><pre>${fundsHeader}</pre>
   <p>Sort by UTC. First row for each alias must be opening. Then use deposit or withdrawal with a positive amount, or trade with signed gross P&amp;L, nonnegative commission and signed swap. Balance is the observed closing cash balance after that transaction. Use zero costs for funding. Each account needs unique transaction IDs.</p>
   <p>Enter FX as units of the reporting currency per source currency unit for each transaction, including 1 when identical. When changing reporting currency you must also replace the FX rates. Entries are never sent to the server.</p></details>
   <textarea id="funds" aria-label="Paper statement CSV" placeholder="${fundsHeader}">${esc(fundText)}</textarea>
   <div class="row">${button('demoFunds','Load sample')}${button('clearFunds','Clear')}</div>
   ${form('reportFunds',`<label>Reporting currency<input name="base" required maxlength="3" pattern="[A-Z]{3}" value="${esc(reportBase)}"></label>`+number('goal','Capital target',milestone,1,1e12,.01),'Build report')}
   </section><div id="accounts"></div>`
   const t=$('#funds'),out=$('#accounts')
   const reset=()=>{snapshot=null;fundText=t.value;out.replaceChildren()}
   t.oninput=reset
   $('[data-act=demoFunds]').onclick=()=>{
    if(t.value.trim()&&!confirm('Replace the pasted statement with sample data?'))return
    t.value=exampleFunds;reportBase='USD';$('#reportFunds [name=base]').value='USD';reset();$('#reportFunds').requestSubmit()
   }
   $('[data-act=clearFunds]').onclick=()=>{t.value='';reset()}
   $('#reportFunds').oninput=reset
   $('#reportFunds').onsubmit=e=>{
    e.preventDefault()
    const v=new FormData(e.target)
    milestone=Number(v.get('goal'));reportBase=v.get('base')
    try{
     snapshot=null;const r=statement(t.value,reportBase)
     const errors=r.entries.filter(x=>Math.abs(x.diff)>.005)
     const flows=r.entries.filter(x=>x.type!=='trade')
     out.innerHTML=`<section><div class="row"><h2 class="grow">${r.base} · ${r.accounts.length} accounts</h2>${button('downloadFunds','Export records')}</div>
       <p>${t.value===exampleFunds?'Sample • ':''}${r.entries[0].utc} to ${r.entries.at(-1).utc} · values use your supplied rates. No open trade equity is included.</p>
       ${errors.length?'<p class="notice">Check '+errors.length+' balance discrepancies below before using this report.</p>':''}
       ${metrics([['Closing cash',fmt(r.balance)],['Trading net',signed(r.trading,'')],['Deposits',fmt(r.inflow)],['Withdrawals',fmt(r.outflow)],['Commission',fmt(r.commission)],['Swap',signed(r.swap,'')],['Target reached',pct(r.balance/milestone*100)],['Remaining',fmt(Math.max(0,milestone-r.balance))]])}
       <h3>Trading P&amp;L excluding deposits and withdrawals</h3>${plot(r.path)}
       <p>Balances use the last supplied rate per account. Flows use rates at transaction time. FX movement and any balance discrepancies can make these differ.</p></section>
       <section><h2>Accounts</h2>${table(['Alias','Last UTC','Source cash','Rate','Converted','Mismatches'],r.accounts.map(x=>[esc(x.account),x.utc,fmt(x.close)+' '+x.currency,fmt(x.fx,5),fmt(x.close*x.fx),x.mismatch]))}</section>
       <section><h2>Broker comparison</h2>${table(['Broker','Trades','Gross','Commission','Swap','Net','Cost / trade'],r.brokers.map(x=>[esc(x.broker),x.n,signed(x.gross,''),fmt(x.fees),signed(x.swap,''),signed(x.net,''),x.n?fmt((x.fees-x.swap)/x.n):'—']))}</section>
       <section><h2>Funding history</h2>${table(['UTC','Alias','Type','Source','Converted'],flows.map(x=>[x.utc,esc(x.account),x.type,fmt(x.value)+' '+x.currency,signed(x.converted,'')]))}</section>
       <section><h2>Reconciliation</h2><p>Checks closing balances against prior cash plus the signed transaction and costs. Flags differences over 0.005 source currency units. Cannot detect an omitted transaction that leaves no balance difference.</p>
       ${errors.length?table(['Alias','ID','UTC','Difference'],errors.map(x=>[esc(x.account),esc(x.id),x.utc,fmt(x.diff,4)+' '+x.currency])):'<p>All entered balances match.</p>'}
       <p>CSV exports are bookkeeping records only. No tax liability is calculated.</p></section>`
     markPositions(out,r)
     $('[data-act=downloadFunds]').onclick=()=>downloadFile('paper-records-'+r.base+'.csv','text/csv',recordsCSV(r))
    }catch(error){out.textContent=error.message}
   }
 }

 const day=()=>new Date().getDay()
 const layoutKeys=['welcome','session','quotes','calendar']
 const modes={scalp:['15m',['quotes','session','calendar','welcome']],intraday:['1h',['session','calendar','quotes','welcome']],swing:['1d',['calendar','quotes','welcome','session']],research:['4h',layoutKeys]}
 let closeQuote=()=>{}
 let ambient=false,dragKey=null,miniToken=0
 function currentLayout(){
   const list=state.home?.[day()]||layoutKeys
   return Array.isArray(list)&&list.length===4&&layoutKeys.every(k=>list.includes(k))?list:layoutKeys
 }
 function reorder(from,to){
   const list=currentLayout().slice()
   if(!list.includes(from)||!list.includes(to))return
   list.splice(list.indexOf(from),1)
   list.splice(currentLayout().indexOf(to),0,from)
   state.home={...state.home,[day()]:list}
   save()
   list.forEach(id=>$('#widgets').append($('[data-widget='+id+']')))
 }
 function dashboard(){
   const sections=[...main.children]
   const panel=document.createElement('div')
   panel.id='widgets'
   const row=document.createElement('div')
   row.id='workspace-tools'
   row.className='row'
   row.innerHTML=`<small class="grow">${new Date().toLocaleDateString('en-GB',{weekday:'long'})} layout · drag handles to reorder</small>
    ${choice('mode','Mode',{custom:'Personal',scalp:'Scalping',intraday:'Intraday',swing:'Swing',research:'Research'},state.mode?.[day()]||'custom')}
    ${button('ambient','Ambient')}${button('mini','Mini terminal')}${button('resetHome','Reset')}`
   main.append(row,panel)
   if(snapshot)row.insertAdjacentHTML("afterend",snapshot)
   const content={welcome:[sections[0]],session:sections.slice(1,3),quotes:[sections[3]],calendar:[sections[4]]}
   for(const key of currentLayout()){
    const widget=document.createElement('div')
    widget.dataset.widget=key
    widget.innerHTML=`<button class="handle" draggable="true" aria-label="Move ${key} widget" title="Drag, or press up and down">⠿</button>`
    widget.append(...content[key])
    panel.append(widget)
    const h=widget.firstChild
    h.ondragstart=e=>{dragKey=key;e.dataTransfer.setData('text/plain',key)}
    h.ondragend=()=>{dragKey=null}
    h.onkeydown=e=>{
     if(!['ArrowDown','ArrowUp'].includes(e.key))return
     e.preventDefault()
     const a=currentLayout()
     reorder(key,a[a.indexOf(key)+(e.key==='ArrowDown'?1:-1)])
     h.focus()
    }
    h.onclick=()=>{const list=currentLayout();reorder(key,list[(list.indexOf(key)+1)%4])}
    widget.ondragover=e=>{if(dragKey)e.preventDefault()}
    widget.ondrop=e=>{e.preventDefault();reorder(dragKey,key);dragKey=null}
   }
   row.querySelector('select').onchange=e=>{
    const mode=e.target.value
    if(!Object.hasOwn(modes,mode))return
    state.tf=modes[mode][0]
    state.home={...state.home,[day()]:modes[mode][1]}
    state.mode={...state.mode,[day()]:mode}
    save();render()
   }
   const restore=main.querySelector('[data-act=ambient]')
   restore.textContent=ambient?'Exit ambient':'Ambient'
   if(ambient)main.scrollTop=0
 }
 function ambientMode(value){
   ambient=value
   host.toggleAttribute('ambient',ambient)
   const b=$('[data-act=ambient]')
   if(b)b.textContent=ambient?'Exit ambient':'Ambient'
 }
 setInterval(()=>{if(ambient&&dlg.open&&!document.hidden&&page===0&&!search.value)render()},120000)
 dlg.addEventListener('cancel',e=>{if(ambient){e.preventDefault();ambientMode(false)}})
 dlg.addEventListener('close',()=>ambientMode(false))
 const mini=document.createElement('aside')
 mini.id='mini';mini.hidden=true
 dlg.append(mini)
 async function drawMini(symbol=state.symbol){
   closeQuote()
   const token=++miniToken
   mini.hidden=false
   mini.innerHTML=`<div class="row grip"><b class="grow">Mini terminal</b>${window.documentPictureInPicture?button('pip','PiP'):''}${button('detach','↗') }${button('dismiss','✕')}</div>
    <div class="tools">${choice('miniSymbol','Instrument',markets,symbol)}${choice('miniTf','Interval',stepsLabels,state.tf)}</div>
    <div class="miniPrice">Reading bars…</div><div class="tools">${button('linkSymbol','Link to desk','primary')}${button('miniReload','Refresh')}</div>`
   const sel=mini.querySelector('[name=miniSymbol]'),tf=mini.querySelector('[name=miniTf]')
   const price=mini.querySelector('.miniPrice')
   let attempt=0
   async function quote(){
     const run=++attempt,k=sel.value,t=tf.value
     price.textContent='Reading bars…'
     const c=await load(k,t)
     if(token!==miniToken||run!==attempt)return
     const m=measure(c)
     price.innerHTML=m?`<strong>${fmt(m.last.close,m.last.close<10?5:2)} ${signed(m.change)}</strong>${plot(c.slice(-90).map(b=>b.close))}<small>Closed · ${recent(c,t)}</small>`:empty
   }
   sel.onchange=tf.onchange=quote
   mini.querySelector('[data-act=miniReload]').onclick=()=>{cache.delete(sel.value+tf.value);quote()}
   mini.querySelector('[data-act=linkSymbol]').onclick=()=>{
     state.symbol=sel.value;state.tf=tf.value;save();updatePrefs()
     closeQuote();mini.hidden=true;navigate(page===4?4:2)
   }
   const handle=mini.querySelector('.grip')
   handle.onpointerdown=e=>{
     if(e.target.closest('button'))return
     const rect=mini.getBoundingClientRect(),offset=dlg.getBoundingClientRect()
     handle.setPointerCapture(e.pointerId)
     handle.onpointermove=p=>{
       const x=rect.left-offset.left+p.clientX-e.clientX,y=rect.top-offset.top+p.clientY-e.clientY
       mini.style.left=Math.max(0,Math.min(dlg.clientWidth-mini.offsetWidth,x))+'px'
       mini.style.top=Math.max(0,Math.min(dlg.clientHeight-mini.offsetHeight,y))+'px'
     }
   }
   handle.onlostpointercapture=()=>{handle.onpointermove=null}
   const openQuote=async floating=>{
     closeQuote()
     let pop
     try{
      pop=floating?await window.documentPictureInPicture.requestWindow({width:420,height:340}):window.open('','_blank','popup,width=500,height=490')
     }catch{price.textContent='Floating window unavailable. Try the pop-out arrow.';return}
     if(!dlg.open||mini.hidden||token!==miniToken||$('#mask').open){pop?.close();return}
     if(!pop){price.textContent='Pop-up blocked. Allow this site to open a window.';return}
     pop.document.title='Aureum · '+markets[sel.value]
     const link=pop.document.createElement('link')
     link.rel='stylesheet';link.href=new URL('/assets/aureum-suite.css',location.href).href;pop.document.head.append(link)
     pop.document.body.className='detached'
     const copy=()=>{if(!pop.closed)pop.document.body.innerHTML='<h2>'+markets[sel.value]+' · '+tf.value+'</h2>'+price.innerHTML+'<p>Linked to the original mini terminal. Closed candles only.</p>'}
     copy()
     const observer=new MutationObserver(copy)
     observer.observe(price,{childList:true})
     const dispose=()=>{
       observer.disconnect()
       window.removeEventListener('pagehide',stop)
       dlg.removeEventListener('close',stop)
       if(closeQuote===stop)closeQuote=()=>{}
     }
     const stop=()=>{dispose();if(!pop.closed)pop.close()}
     closeQuote=stop
     window.addEventListener('pagehide',stop,{once:true})
     dlg.addEventListener('close',stop,{once:true})
     pop.addEventListener('pagehide',dispose,{once:true})
   }
   mini.querySelector('[data-act=detach]').onclick=()=>openQuote(false)
   const pip=mini.querySelector('[data-act=pip]')
   if(pip){pip.title='Picture in picture';pip.onclick=()=>openQuote(true)}
   await quote()
 }
 const hover=document.createElement('div')
 hover.id='previewQuote';hover.hidden=true;dlg.append(hover)
 let hoverToken=0
 function hidePreview(){hoverToken++;hover.hidden=true}
 root.addEventListener('pointerover',e=>{
   const el=e.target.closest('[data-act^="symbol:"]')
   if(!el||e.pointerType!=='mouse')return
   const k=el.dataset.act.split(':')[1],token=++hoverToken
   el.addEventListener('pointerleave',hidePreview,{once:true})
   setTimeout(async()=>{
    if(token!==hoverToken)return
    const c=await load(k,state.tf)
    if(token!==hoverToken||!c.length||!el.isConnected)return
    const rect=el.getBoundingClientRect(),box=dlg.getBoundingClientRect()
    hover.innerHTML='<b>'+markets[k]+' · '+state.tf+'</b>'+plot(c.slice(-60).map(t=>t.close))+'<small>'+recent(c,state.tf)+'</small>'
    hover.style.left=Math.max(0,Math.min(dlg.clientWidth-262,rect.right-box.left+5))+'px'
    hover.style.top=Math.max(0,Math.min(dlg.clientHeight-204,rect.top-box.top))+'px'
    hover.hidden=false
   },400)
 })
 const menuBox=document.createElement('div')
 menuBox.id='context';menuBox.hidden=true;dlg.append(menuBox)
 root.addEventListener('contextmenu',e=>{
   const el=e.target.closest('[data-act^="symbol:"]')
   if(!el)return
   e.preventDefault();hidePreview()
   const k=el.dataset.act.split(':')[1],box=dlg.getBoundingClientRect()
   menuBox.innerHTML=`<b>${markets[k]}</b>${button('mini:'+k,'Preview here')}${button('symbol:'+k,'Open market')}${button('watch:'+k,state.watch.includes(k)?'Remove from watchlist':'Add to watchlist')}`
   menuBox.hidden=false
   menuBox.style.left=Math.max(2,Math.min(dlg.clientWidth-219,e.clientX-box.left))+'px'
   menuBox.style.top=Math.max(2,Math.min(dlg.clientHeight-211,e.clientY-box.top))+'px'
   menuBox.querySelector('button').focus()
 })
 root.addEventListener('click',()=>{menuBox.hidden=true;hidePreview()})
 main.addEventListener('scroll',()=>{menuBox.hidden=true;hidePreview()})
 dlg.addEventListener('cancel',e=>{if(!menuBox.hidden||!mini.hidden){e.preventDefault();menuBox.hidden=true;mini.hidden=true}})
 dlg.addEventListener('close',()=>{mini.hidden=true;menuBox.hidden=true;hidePreview()})
 search.addEventListener('paste',e=>{
   const text=e.clipboardData.getData('text').trim().toLowerCase().replace(/[/ _-]/g,'')
   const match=Object.keys(markets).find(k=>k===text||markets[k].toLowerCase().replace(/[/ _-]/g,'')===text)
   const alias=({xauusd:'xau',xagusd:'xag',us100:'nas100',sp500:'spx500'})[text]
   if(match||typeof alias==='string'){e.preventDefault();search.value=markets[match||alias];search.oninput()}
 })

 function spreads(fred){
  function compare(title,a,b,scale,unit,labels){
   const other=new Map(fred(b))
   const history=fred(a).filter(([d])=>other.has(d)).slice(-90).map(([d,v])=>[d,v,other.get(d),(v-other.get(d))*scale])
   if(!history.length)return `<section><h2>${title}</h2><p>No common dates for ${a} and ${b}.</p></section>`
   const [date,x,y,v]=history.at(-1)
   return `<section><h2>${title}</h2><small>${date} · ${history.length} aligned observations</small>
   ${metrics([[a,fmt(x)],[b,fmt(y)],['Difference',signed(v,unit)]])}
   ${plot(history.map(r=>r[3]))}<p>${v===0?'Equal levels':labels[v>0?0:1]}. Spread is ${a} minus ${b}.</p></section>`
  }
  return '<div class="grid">'+compare('Volatility term structure','VXVCLS','VIXCLS',1,' points',['Three-month volatility above one-month','Three-month volatility below one-month'])+compare('Economic divergence · two-year yields','DGS2','ECB2Y',100,' bp',['US yield above euro area','Euro area yield above US'])+'</div>'
 }
 function breadth(ranked,data,tf,watch){
   const aligned=groups(ranked,r=>r.last.time,r=>r.change).sort((a,b)=>b.n-a.n||b.name-a.name)[0]
   if(!aligned)return '<section><h2>Market breadth</h2><p>Choose instruments with price history.</p></section>'
   const batch=ranked.filter(r=>r.last.time===aligned.name)
   const n=batch.length
   const above=batch.filter(r=>r.last.close>mean(data[r.sym].slice(-20).map(t=>t.close))).length
   return `<section id="breadth"><h2>Market breadth · watchlist</h2><p>${n} of ${watch.length} selected instruments on the most common final ${tf} bar, starting ${utc(aligned.name)} UTC. Includes all filter results and excludes unmatched timestamps.</p>
    ${metrics([['Advanced',batch.filter(r=>r.change>0).length],['Declined',batch.filter(r=>r.change<0).length],['Flat',batch.filter(r=>r.change===0).length],['Above 20-bar mean',pct(100*above/n)],['Equal-weight move',signed(aligned.avg)]])}
    <p>${batch.map(r=>markets[r.sym]).join(' · ')}</p></section>`
 }
 function eventRisk(now){
   const windows=[]
   for(const e of schedule.filter(e=>important(e)&&e.at+900>=now&&e.at<now+7*86400)){
    const last=windows.at(-1)
    if(last&&last.end>=e.at-900){last.end=e.at+900;last.events.push(e)}
    else windows.push({start:e.at-900,end:e.at+900,events:[e]})
   }
   return `<section id="eventRisk"><h2>Risk calendar · next seven days</h2><p>High-impact releases with 15 minutes on either side, overlapping windows combined. Calendar coverage may be partial.</p>${windows.length?table(['Start UTC','End UTC','Releases','Status'],windows.map(w=>[utc(w.start),utc(w.end),w.events.map(e=>esc(e.country)+' · '+esc(e.title)).join('<br>'),w.start<=now?'In window':w.events.length>1?'Cluster':'Upcoming'])):'<p>No high-impact windows available.</p>'}</section>`
 }

 async function macro(fresh){
   const [cache,cot,us,inventory,hard]=await Promise.all(['cache','cot','us-economy','inventories','hard-data'].map(k=>feed('/cdata/macro/'+k+'.json')))
   if(!fresh())return
   const fred=key=>(cache?.fred?.[key]||[]).filter(r=>Array.isArray(r)&&Number.isFinite(r[1])&&/^\d{4}-\d\d-\d\d$/.test(r[0])).sort((a,b)=>a[0].localeCompare(b[0]))
   const unavailable='<p class="notice">Unavailable in the current feed. Refresh to check again.</p>'
   const curve=us?.curve
   const positions=Array.isArray(cot?.markets)?cot.markets.filter(m=>m&&!m.missing):[]
   const positionTable=rows=>rows.length?table(['Contract','Reported group','As of','Net','Weekly change','Share long'],rows.map(m=>[esc(m.name),esc(m.who||'—'),esc(m.asOf||'—'),fmt(m.net,0),signed(m.chg1,''),pct(m.longShare)])):unavailable
   const stocks=Object.values(inventory?.series||{}).filter(x=>x&&x.date)
   const credit=fred('BAMLH0A0HYM2')
   const gs=goldModel(cache)
   const trend=(code,name,unit)=>{
     const s=fred(code).slice(-90)
     if(!s.length)return ''
     return `<section><h2>${name}</h2><small>${code} · ${s.at(-1)[0]}</small><strong>${fmt(s.at(-1)[1])} ${unit}</strong>${plot(s.map(r=>r[1]))}<p>${s.length} observations from ${s[0][0]}</p></section>`
   }
   main.innerHTML=`<div class="row"><h1 class="grow">Macro monitor</h1>${button('refresh','Refresh')}</div>
    <p>Desk snapshots · dates can differ by series. Data may be revised or delayed. Missing readings are left blank.</p>
    ${spreads(fred)}${ratesBlock(hard)}<section><h2>US Treasury yield curve</h2>
    ${Array.isArray(curve?.t)&&curve.now?.y?table(['Maturity',...['now','m1','y1'].map(key=>esc(curve[key]?.date||'—')),'One month · bp'],curve.t.map((name,i)=>{
      const values=['now','m1','y1'].map(key=>curve[key]?.y?.[i])
      return [esc(name),...values.map(pct),values.slice(0,2).every(Number.isFinite)?signed((values[0]-values[1])*100,''):'—']
    })):unavailable}</section>
    <div class="grid">${credit.length?trend('BAMLH0A0HYM2','US high-yield credit spread','%'):'<section><h2>US credit spread</h2>'+unavailable+'</section>'}
    ${trend('DFII10','US 10-year real yield','%')}${trend('VIXCLS','VIX','points')}${trend('VXVCLS','Three-month volatility','points')}</div>
    <section><h2>Gold · real yield model</h2>${gs?`<p>${gs.current.date} · daily gold and 10-year real yield. Changes since ${gs.past.date}.</p>
    ${metrics([['Gold',fmt(gs.current.gold)],['One observation',signed(gs.change)],['Real yield',pct(gs.current.real)],['Yield move',signed(gs.bp,' bp')],['Model value',fmt(gs.fitted)],['Price − model',signed(gs.difference,' USD')],['Fit residual SD',fmt(gs.residual)]])}
    <p>Linear regression on ${gs.n} earlier matched observations from ${gs.from}, excluding the last close. Estimated slope ${fmt(gs.beta)} USD per yield percentage point. Descriptive only. Price levels can trend together and the relationship can break down.</p>`:unavailable}
    <h3>Precious metals · COMEX positioning</h3>${positionTable(positions.filter(m=>/gold|silver/i.test(m.name)))}</section>
    <section><h2>Commitments of Traders</h2><p>Net futures contracts by reported group. Reporting dates precede publication.</p>${positionTable(positions)}</section>
    <section><h2>US energy inventories</h2><p>Weekly EIA figures and changes in the reported units.</p>
    ${stocks.length?table(['Series','As of','Unit','Level','Weekly change','Vs five-year average'],stocks.map(v=>[esc(v.label),esc(v.date),esc(v.unit),fmt(v.v),signed(v.ch1,''),signed(v.vsAvg,'')])):unavailable}</section>`
 }

 const lessons=[
  {title:'Read a candle',topic:'Price action',text:'A candle records the open, high, low and close over one interval. The body spans the open and close. The two wicks reach the high and low. A candle alone cannot tell you which extreme came first.',ask:'A candle opened at 100, reached 110 and 95, and closed at 106. How long is its upper wick?',options:['4','6','15'],answer:0,why:'Subtract the higher of open and close from the high. Here that is 110 − 106.'},
  {title:'Measure a drawdown',topic:'Risk',text:'Track the highest equity reached so far. Drawdown is the percentage decline from that high. Closed-trade measurements miss losses inside a trade.',ask:'A paper account rose from 100 to 120 and then fell to 90. What is the drawdown?',options:['10%','25%','30%'],answer:1,why:'The decline is 30 from a peak of 120. The initial balance is not the denominator.'},
  {title:'Read a release',topic:'Events',text:'Compare the published figure with the forecast in the same units. A release can be above expectations while falling from the previous period. Revised values may differ from what was first reported.',ask:'Annual CPI is 3.0%, forecast 2.8% and previous 3.2%. What is the surprise?',options:['−0.2 pp','0.2 pp','3.0 pp'],answer:1,why:'Actual minus forecast equals 0.2 percentage points. The previous value answers a different question.'},
  {title:'Avoid look-ahead',topic:'Research',text:'A test can use only information available at the decision time. If a signal depends on a closing price, simulate a later executable price. Preserve distinct evaluation periods.',ask:'When can you first simulate an entry after a confirmed closing crossover in a bar-based test?',options:['At that bar’s open','At that bar’s low','At the next available open'],answer:2,why:'The signal did not exist at the earlier prices. Include costs and account for gaps.'},
  {title:'Read relationships',topic:'Research',text:'Correlations compare changes over matching time periods. An estimate near −1 describes opposite moves in that sample. Relationships can change quickly.',ask:'Two markets had a correlation of −0.9. Which conclusion follows?',options:['They often moved oppositely in that sample','Their next moves must be opposite','The hedge has no risk'],answer:0,why:'Correlation describes an observed sample. It does not guarantee a future result.'}
 ]
 const paths={essentials:[0,1,2],research:[0,3,4],complete:[0,1,2,3,4]}
 const tracks={essentials:'Trading basics',research:'Research foundations',complete:'Complete course'}
 const path=()=>paths[Object.hasOwn(paths,state.track)?state.track:'essentials']
 const passed=()=>cleanIds(state.passed).filter(i=>lessons[i])
 const certified=()=>path().every(i=>passed().includes(i))
 function workshops(){
   const classes=[
    {name:'Stress a strategy',intro:'A small trading cost can reverse a positive gross result. Test the effect on an entire sample before changing the rules.',steps:[
     ['A hypothetical strategy has 100 trades. Forty winners earn 2R each and sixty lose 1R each. What is the average gross result in R?',.2,'The winners add 80R and losses remove 60R. Divide the remaining 20R by 100.'],
     ['Each round trip costs 0.12R. What is the average net result in R?',.08,'Subtract the 0.12R cost from every trade, including losses.'],
     ['Double the round-trip cost. What is the new average net result in R?',-.04,'The cost rises to 0.24R per trade. That exceeds the gross advantage by 0.04R.']],
     finish:'Repeat with your own trades. Keep a separate record of commissions, spread and slippage to avoid charging for a cost twice. Compare an untouched sample before changing any parameters.',tool:4},
    {name:'Reconstruct a drawdown',intro:'Two paper accounts can close at the same balance and experience different losses. Reconstruct the path from the last peak.',steps:[
     ['Equity peaked at 12,000. Closed balances then reached 10,800. What percentage was lost from the peak? Enter a positive number.',10,'Divide 1,200 by the 12,000 peak and multiply by 100.'],
     ['An intraday snapshot showed 9,600 while the position was open. What was the observed drawdown percentage from the same peak?',20,'The loss was 2,400 from 12,000. A deeper loss could have occurred between snapshots.'],
     ['From 9,600, what percentage gain would restore the 12,000 peak?',25,'The 2,400 recovery is measured against the lower balance of 9,600.']],
     finish:'Compare the worst close and worst intraday observation separately. State how often equity was sampled and identify missing intervals before drawing conclusions.',tool:6}
   ]
   main.insertAdjacentHTML('beforeend',`<section id="workshops"><h2>Self-paced masterclasses</h2><p>Work through a paper case in three steps. Enter numbers without unit symbols.</p>
    <div class="tools">${classes.map((c,i)=>button('workshop:'+i,(state.cases?.includes(i)?'✓ ':'')+c.name)).join('')}</div><div id="case"></div></section>`)
   const out=$('#case')
   function step(i,n){
    const c=classes[i],[prompt,answer,why]=c.steps[n]
    out.innerHTML=`<h3>${c.name} · ${n+1}/3</h3><p>${c.intro}</p><p>${prompt}</p>${form('solve','<label>Answer<input type="number" step="any" required name="value"></label>','Check')}<div role="status"></div>`
    const f=$('#solve'),result=f.nextElementSibling
    f.onsubmit=e=>{
      e.preventDefault()
      const ok=Math.abs(+new FormData(f).get('value')-answer)<.00001
      result.innerHTML=`<p>${ok?'Correct.':'Try again.'} ${why}</p>`
      if(!ok)return
      f.remove()
      if(n<2){
       result.insertAdjacentHTML('beforeend',button('nextStep','Next step'))
       result.querySelector('button').onclick=()=>step(i,n+1)
      }else{
       state.cases=[...new Set([...(state.cases||[]),i])];save()
       result.insertAdjacentHTML('beforeend',`<h3>Case complete</h3><p>${c.finish}</p>${button('page:'+c.tool,'Open '+tabs[c.tool])}`)
       $('[data-act="workshop:'+i+'"]').textContent='✓ '+c.name
      }
    }
   }
   classes.forEach((_,i)=>$('[data-act="workshop:'+i+'"]').onclick=()=>step(i,0))
 }

 function academy(){
  const complete=path().filter(i=>passed().includes(i)).length
  main.innerHTML=`<h1>Academy</h1><section class="hero"><span class="tag">Private progress · this device</span><h1>${complete} / ${path().length} lessons complete</h1><p>Work through a learning path, then practise on a chart with the future hidden.</p></section>
    ${form('path',choice('track','Learning path',tracks,state.track||'essentials'),'Choose path')}
    <div class="grid"><div>${path().map(i=>`<section class="row"><div class="grow"><small>${lessons[i].topic}</small><h2>${lessons[i].title}</h2></div>${button('lesson:'+i,passed().includes(i)?'✓ Review':'Start')}</section>`).join('')}
    <section><h2>Completion record</h2><p>Complete the selected path to download a personal record. This is an informal course certificate without professional accreditation.</p>
    ${certified()?button('certificate','Download certificate','primary'):''}</section></div>
    <div><section><h2>Chart exam and simulation</h2><p>Identify the last candle and make a paper decision before the next ten bars are revealed. Repeated attempts reuse prices.</p>${form('practice',menu()+number('fees','Round trip bps',3,0,100,.1),'Start exercise')}</section>
    <section><h2>Practice badges</h2>${badges()}</section>
    <section><h2>Recent exercises</h2>${table(['Market','Read','Paper choice','Net'],(state.exercises||[]).slice(0,10).map(x=>[esc(x.k),x.pass?'✓':'Retry',esc(x.side),signed(x.net)]))}</section></div></div>`
   workshops()
   $('#path').onsubmit=e=>{e.preventDefault();state.track=new FormData(e.target).get('track');save();academy()}
   $('#practice').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target);exercise(data.get('symbol'),data.get('tf'),+data.get('fees'))}
   const cert=$('[data-act=certificate]')
   if(cert)cert.onclick=()=>{
    const text='Aureum Desk · Certificate of completion\n\n'+(member.name||member.u)+'\n'+tracks[state.track||'essentials']+'\n\n'+path().map(i=>'✓ '+lessons[i].title).join('\n')+'\n\nGenerated '+new Date().toISOString()+'\nLocal, self-paced learning only. No accreditation or verification of trading skills.'
    downloadFile('aureum-learning.txt','text/plain',text)
   }
 }
 function badges(){
  const list=[['First lesson',passed().length>0],['Full syllabus',passed().length===lessons.length],['Chart reader',state.exercises?.some(t=>t.pass)],['Five exercises',state.exercises?.length>=5]]
  return '<div class="tilegrid">'+list.map(([n,v])=>`<article class="${v?'pos':''}"><b>${v?'✦':'○'} ${n}</b><small>${v?'Earned':'In progress'}</small></article>`).join('')+'</div>'
 }
 function lesson(i){
  const l=lessons[i]
  main.innerHTML=`<div class="row">${button('page:12','← Academy')}<small>${l.topic}</small></div>
    <section><h1>${l.title}</h1><p class="prose">${l.text}</p><h2>${l.ask}</h2><div class="tools">${l.options.map((t,j)=>button('answer:'+j,t)).join('')}</div><output aria-live="polite"></output></section>`
  root.querySelectorAll('[data-act^="answer:"]').forEach(b=>b.onclick=()=>{
   const ok=b.dataset.act==='answer:'+l.answer
   if(ok){state.passed=[...new Set([...passed(),i])];save()}
   $('main output').innerHTML=`<p class="notice">${ok?'Correct.':'Try again.'} ${l.why}</p>${ok?button('page:12','Back to course'):''}`
  })
 }
 async function exercise(k,tf,fees){
  const id=++revision
  main.innerHTML='<h1>Chart exam</h1><p>Preparing a historical window…</p>'
  const data=await load(k,tf)
  if(id!==revision||!dlg.open)return
  if(data.length<70){main.innerHTML=empty+button('page:12','Back to Academy');return}
  const index=50+Math.floor(Math.random()*(data.length-60)),last=data[index-1]
  const candles=data.slice(index-50,index),next=data.slice(index,index+10)
  main.innerHTML=`<div class="row">${button('page:12','← Academy')}<h2>${markets[k]} · ${tf}</h2></div>
   <section><h2>Chart exam</h2><p>50 closed candles ending with the bar starting ${utc(last.time)} UTC. Classify the last close relative to its own open.</p>${candleView(candles)}
   <p>Open ${fmt(last.open,6)} · High ${fmt(last.high,6)} · Low ${fmt(last.low,6)} · Close ${fmt(last.close,6)}</p>
   ${form('exam',choice('read','Last candle',{'':'Choose',up:'Higher',down:'Lower',flat:'Equal'},'')+choice('side','Paper trade',{wait:'Wait',long:'Long',short:'Short'},'wait')+choice('mood','Check-in',{calm:'Calm',rushed:'Rushed',unsure:'Unsure',fomo:'FOMO'},'calm'),'Reveal outcome')}
   <p>Simulates one unit at the next open and closes at the tenth subsequent close, deducting ${fmt(fees)} bps of entry notional. No leverage. Waiting incurs no cost.</p></section><div id="feedback"></div>`
  $('#exam select').required=true
  $('#exam').onsubmit=e=>{
    e.preventDefault()
    const v=Object.fromEntries(new FormData(e.target))
    const pass=v.read===(last.close>last.open?'up':last.close<last.open?'down':'flat')
    const side=v.side==='long'?1:v.side==='short'?-1:0
    const net=side?100*side*(next.at(-1).close/next[0].open-1)-fees/100:0
    state.exercises=[{k,tf,pass,side:v.side,net,mood:v.mood,at:last.time},...(state.exercises||[])].slice(0,50)
    save()
    e.target.remove()
    $('#feedback').innerHTML=`<section><h2>${pass?'Correct candle reading':'Review the last open and close'} · ${signed(net)}</h2>
     <p>${esc(v.side)} · ${esc(v.mood)} · ${side?'Entry '+fmt(next[0].open,5)+' → exit '+fmt(next.at(-1).close,5):'No trade'}. This is one historical observation.</p>${candleView([...candles,...next],50)}
    <p>The vertical line separates the decision from the following ten bars. Chart reading is scored independently of profitability.</p>${button('page:12','Continue learning')}</section>`
    $('#feedback').scrollIntoView({block:'nearest'})
  }
 }
 function candleView(c,split=0,events=[],step=0,trade=null){
  const low=Math.min(...c.map(t=>t.low)),high=Math.max(...c.map(t=>t.high)),dx=800/c.length
  const y=p=>205-195*(p-low)/(high-low||1)
  const marks=c.map((t,i)=>{
    const colour=t.close>=t.open?'var(--good)':'var(--bad)'
    return `<g transform="translate(${(i+.5)*dx} 0)"><title>${utc(t.time)} · ${fmt(t.close,5)}</title><line y1="${y(t.low)}" y2="${y(t.high)}" stroke="${colour}" stroke-width="1.4"/><rect fill="${colour}" width="${dx*.65}" x="${-dx*.325}" y="${Math.min(y(t.open),y(t.close))}" height="${Math.max(1,Math.abs(y(t.open)-y(t.close)))}"/></g>`
  }).join('')
  const releases=events.map(e=>{
    const i=c.findIndex(b=>e.at>=b.time&&e.at<b.time+step)
    return i<0?'':`<g transform="translate(${(i+.5)*dx} 0)"><title>${esc(e.title)} · ${utc(e.at)} UTC</title><path d="M0 5V210" stroke="var(--accent)" stroke-dasharray="2 3"/><circle cy="6" r="5" fill="var(--accent)"/></g>`
  }).join('')
  const trades=trade?[['Entry',trade.start,trade.entry],['Exit',trade.time,trade.exit]].map(([name,at,level])=>{
    const i=c.findIndex(t=>t.time===at)
    if(i<0)return ''
    const x=(i+.5)*dx
    return `<g fill="var(--ds-text)"><circle cx="${x}" cy="${y(level)}" r="4"/><text text-anchor="end" x="${x-5}" y="${Math.max(14,y(level)-7)}" font-size="12">${name}</text></g>`
  }).join(''):''
  return `<svg viewBox="0 0 800 215" width="100%" role="img" aria-label="${c.length} historical candles">${marks}${releases}${trades}${split?`<path d="M${split*dx},0v215" stroke="var(--accent)" stroke-dasharray="3 4"/>`:''}</svg>`
 }

 function accessCentre(){
  const host=$('#membership')
  const links=m=>{
    if(typeof window.mxPlaces==='function')return window.mxPlaces(m).map(x=>x[1])
    const p=m.perms||{},owner=m.role==='owner',has=(k,d)=>owner||!!(p[k]??d)
    const obs=has('obsidian',false),desk=has('desk',true),other=has('ict',m.ict)||has('desks',m.role==='reviewer')
    return ['Home',...(obs?['Obsidian']:[]),'Journal',...(!obs&&desk&&other?['Desks']:[]),...(owner?['Users']:[])]
  }
  host.innerHTML=`<h2>Membership centre</h2><p>Signed in as ${esc(member.u)} · ${esc(member.role)}</p>
   <small>Desk navigation</small><p id="places">${links(member).map(esc).join(' · ')}</p>
   <p>These are menu entries. Each page checks access separately. The member tools below control this browser’s setup, study records and data.</p>
   <div class="tools">${button('page:8','Desk preferences')}${button('page:12','Study path')}</div>`
  if(member.role!=='owner')return
  host.insertAdjacentHTML('beforeend',`<h3>Permission preview</h3><p>Simulate the desk menu without changing a member or opening their pages.</p>
    <div id="simulateAccess" class="tools">${choice('role','Role',{viewer:'Viewer',reviewer:'Reviewer',owner:'Owner'},'viewer')}
    ${['desk','desks','ict','obsidian'].map(k=>choice(k,k,{default:'Default',yes:'Allow',no:'Hide'},'default')).join('')}</div>
    <p aria-live="polite" id="menuPreview"></p>`)
  const controls=$('#simulateAccess')
  controls.onchange=()=>{
   const m={role:controls.querySelector('[name=role]').value,perms:{}}
   for(const s of controls.querySelectorAll('select'))if(s.name!=='role'&&s.value!=='default')m.perms[s.name]=s.value==='yes'
   $('#menuPreview').textContent=links(m).join(' · ')
  }
  controls.onchange()
  const draft=document.createElement('section')
  host.after(draft)
  draft.innerHTML=`<h2>Announcement builder</h2><p>Owner draft only. Download a copy before leaving this tool. No message is published or sent.</p>
    ${form('announcement',choice('audience','Audience',{all:'All members',reviewer:'Reviewers',viewer:'Viewers'},'all')+
    choice('topic','Category',{news:'Desk news',maintenance:'Maintenance',learning:'Academy'},'news')+
    '<label>Headline<input required name="subject" maxlength="100"></label><label>Message<textarea required name="body" maxlength="2000"></textarea></label>','Download draft')}
    <h3>Preview</h3><pre id="draftText"></pre>`
  const formEl=$('#announcement')
  const update=()=>{
    const f=formEl.elements
    $('#draftText').textContent=[f.topic.selectedOptions[0].text+' · '+f.audience.selectedOptions[0].text,f.subject.value,f.body.value].join('\n\n')
  }
  formEl.oninput=update;update()
  formEl.onsubmit=e=>{e.preventDefault();update();downloadFile('announcement-draft.txt','text/plain',$('#draftText').textContent)}
 }

 function passport(){
  const history=Object.entries(state.visits||{}).filter(([k])=>Object.hasOwn(tabs,k)).sort((a,b)=>b[1]-a[1])
  const menuNames=Object.fromEntries(Object.keys(markets).map(k=>[k,markets[k]]))
  const startOptions={intraday:'Intraday · hourly',scalp:'Scalping · 15 min',swing:'Swing · daily',research:'Research · 4 hours'}
  main.innerHTML=`<h1>Member centre</h1>
    <div class="grid"><div>
    <section class="hero passport"><span class="tag">Aureum · private passport</span>
      <h1>${esc(member.name||member.u)}</h1><small>${esc(member.role)} · ${esc(markets[state.symbol])} · ${esc(state.tf)}</small>
      <p>${passed().length} of ${lessons.length} lessons · ${state.exercises?.length||0} recent exercises</p>
    </section>
    <section id="membership"></section><section><h2>Set up your workspace</h2><p>These choices personalise the watchlist, study path and today’s layout. You can change each later.</p>
    ${form('setup',choice('nature','Trading style',startOptions,state.mode?.[day()]||'intraday')+choice('instrument','Primary market',menuNames,state.symbol)+choice('track','Learning path',tracks,state.track||'essentials')+choice('first','Startup',{0:'Overview',1:'Radar',4:'Strategy Lab',12:'Academy'},state.start),'Apply setup')}</section>
    <section><h2>Study milestones</h2>${badges()}<div class="tools">${button('page:12','Continue learning')}${button('tour','Take a tour')}</div></section>
    <section><h2>Release notes</h2><p>Private branch preview. Overview now supports weekday layouts, mini charts and a watchlist. Pulse shows calendar and headline coverage. Strategy Lab supports paper EMA tests, and Academy hides the next ten bars during a chart exercise.</p>
    <p>Paper accounts can load a sample for an interactive walkthrough. It is stored in memory until you clear it or reload.</p>${button('page:10','Open sample tools')}</section></div>
    <div>
    <section><h2>Privacy on this device</h2><p>This panel covers the command centre in this browser only. It does not erase server accounts, broker data, saved Profile settings or activity on other devices.</p>
    ${table(['Stored locally','Count'],[['Notes',state.notes?.length||0],['Layouts',state.layouts?.length||0],['Exercise records',state.exercises?.length||0],['Bookmarked charts',state.bookmarks?.length||0],['Tracked tool opens',history.reduce((n,[,v])=>n+v,0)]])}
    <p>Statement and trade CSVs are held in memory. They are omitted from exports. The JSON export includes notes, watchlist, preferences and practice records. Keep it private.</p>
    <div class="tools">${button('exportProfile','Export local data','primary')}${button('privacy','Hide desk')}${button('clearHistory','Clear recent tools')}${button('resetProfile','Erase local suite data')}</div></section>
    <section><h2>Local usage report</h2><p>Optional counts of command centre visits on this browser. They stay on this device. Turning this off erases the counts.</p>
    ${form('usage',choice('count','Count visits',{0:'Off',1:'On'},+!!state.usage),'Update')}
    ${history.length?table(['Tool','Opens'],history.map(([k,n])=>[button('page:'+k,tabs[k]),Number(n)])):''}</section>
    <section><h2>Data availability</h2><p>Check response times for the current instrument and shared macro feeds. This makes read-only requests on demand.</p>
    ${button('health','Check feeds')}<div id="readings" role="status"></div></section>
    </div></div>`
  accessCentre()
  $('#setup').onsubmit=e=>{
   e.preventDefault()
   const {instrument,nature,track,first}=Object.fromEntries(new FormData(e.target))
   state.symbol=instrument;state.track=track;state.start=first
   state.watch=[...new Set([instrument,...state.watch])]
   state.tf=modes[nature][0]
   state.home={...state.home,[day()]:modes[nature][1]}
   state.mode={...state.mode,[day()]:nature}
   state.hidden=cleanIds(state.hidden).filter(i=>i!==+first)
   save();updatePrefs();navigate(+first)
  }
  $('#usage').onsubmit=e=>{
   e.preventDefault()
   state.usage=new FormData(e.target).get('count')==='1'
   if(!state.usage)delete state.visits
   save();passport()
  }
  $('[data-act=exportProfile]').onclick=()=>downloadFile('aureum-personal.json','application/json',JSON.stringify({exported:new Date().toISOString(),scope:'Local Aureum command centre',state,recentTabs,forwardTrial:readTrial()},null,2))
  $('[data-act=clearHistory]').onclick=()=>{
   recentTabs=[]
   try{sessionStorage.removeItem(historyKey)}catch{}
   passport()
  }
  $('[data-act=resetProfile]').onclick=()=>{
   if(!confirm('Erase all local command centre preferences, forward test, lessons, notes and usage counts for this profile? Reloading will also clear any pasted statements and trades.'))return
   try{localStorage.removeItem(trialKey);localStorage.removeItem(key);sessionStorage.removeItem(historyKey);location.reload()}catch{alert('Could not clear local data. Check browser storage settings.')}
  }
  $('[data-act=health]').onclick=async e=>{
   const dest=$('#readings'),trigger=e.currentTarget
   trigger.disabled=true;dest.textContent='Checking…'
   const definitions=[['Bars','/md/bars?sym='+state.symbol+'&tf=1h&n=3',j=>j?.bars?.length>0],['Calendar','/cdata/macro/cache.json',j=>Array.isArray(j?.cal)],['Headlines','/cdata/macro/market-news.json',j=>j?.markets&&typeof j.markets==='object']]
   const data=await Promise.all(definitions.map(async ([name,url,check])=>{
    const start=Date.now()
    feeds.delete(url)
    const j=await feed(url)
    return [name,check(j)?'Responding':'Unavailable',Date.now()-start+' ms']
   }))
   dest.innerHTML=table(['Source','Status','Round trip'],data)
   trigger.disabled=false
  }
 }

 function effects(){
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const motion=()=>!media.matches&&!state.reduce&&!document.documentElement.hasAttribute('data-au-still')
  let prev=null
  const clean=()=>{if(prev){prev.style.removeProperty('translate');prev=null}}
  root.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||!motion())return
   const target=e.target.closest('button.primary')
   if(prev!==target)clean()
   if(target){
    const rect=target.getBoundingClientRect()
    target.style.translate=(e.clientX-rect.left-rect.width/2)*.05+'px '+(e.clientY-rect.top-rect.height/2)*.1+'px'
    prev=target
   }
   const tile=e.target.closest('section,.metric')
   if(tile){
    const r=tile.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
    tile.style.setProperty('--near',x+'px '+y+'px')
    tile.style.setProperty('--shade',((.5-x/Math.max(1,r.width))*8)+'px '+(9-y/Math.max(1,r.height)*5)+'px')
   }
  })
  root.addEventListener('pointerout',e=>{if(e.target===prev)clean()})
  const observe=new MutationObserver(changes=>{
   if(!motion())return
   for(const change of changes)for(const node of change.addedNodes){
    if(node.nodeType!==1)continue
    for(const n of node.querySelectorAll('.metric strong'))n.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'})
   }
  })
  observe.observe(main,{subtree:true,childList:true})
 }
 effects()
 function wallpaper(){
   const src=state.wall
   if(typeof src==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(src)&&!state.contrast){
    dlg.style.backgroundImage='linear-gradient(#090e18ad,#090e18b8),url("'+src+'")'
    dlg.style.backgroundSize='cover'
    dlg.style.backgroundPosition='center'
    host.setAttribute('wall','')
   }else{
    dlg.style.removeProperty('background-image');dlg.style.removeProperty('background-size');dlg.style.removeProperty('background-position')
    host.removeAttribute('wall')
   }
 }
 function wallOptions(){
   const picker=$('#picture')
   const msg=$('#fileStatus')
   picker.onchange=async()=>{
    const file=picker.files[0]
    if(!file)return
    let image
    try{
     if(file.size>6000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 6 MB.')
     image=await createImageBitmap(file)
     const ratio=Math.min(1,1440/Math.max(image.width,image.height))
     const surface=document.createElement('canvas')
     surface.width=Math.max(1,Math.round(image.width*ratio))
     surface.height=Math.max(1,Math.round(image.height*ratio))
     surface.getContext('2d').drawImage(image,0,0,surface.width,surface.height)
     const wall=surface.toDataURL('image/jpeg',.76)
     localStorage.setItem(key,JSON.stringify({...state,wall}));state.wall=wall
     wallpaper();msg.textContent=state.contrast?'Saved. Disable high contrast to display.':'Wallpaper saved on this device.'
    }catch(error){msg.textContent=error.message||'Could not save the image.'}finally{image?.close();picker.value=''}
   }
   $('#noPicture').onclick=()=>{delete state.wall;save();wallpaper();msg.textContent='Wallpaper removed.'}
 }
 function announce(t){
   if(!state.sound||state.sound==='off'||document.hidden||$('#mask').open||!window.AudioContext)return
   try{
    const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.frequency.value=state.sound==='soft'?440:760
    gain.gain.setValueAtTime(.045,ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.25)
    osc.connect(gain).connect(ctx.destination)
    osc.onended=()=>ctx.close()
    osc.start();osc.stop(ctx.currentTime+.26)
   }catch{}
 }
 function timerAlerts(){
   const seconds=focusUntil-Date.now()
   if(focusUntil&&seconds<=0){
    focusUntil=0
    if(!$('#mask').open){announce();$('#timerNote').hidden=false;setTimeout(()=>{$('#timerNote').hidden=true},6000)}
   }
 }

 const baskets={
   global:['xau','nas100','spx500','de40','eurusd','usdjpy','usb10y','wtico','btc','eth'],
   gold:['xau','xag','xpt','xcu','xaueur','eurusd','usdjpy','usb10y'],
   nasdaq:['nas100','spx500','us2000','us30','de40','uk100','usb10y']
 }
 const basketNames={global:'Global markets',gold:'Gold desk',nasdaq:'Nasdaq desk'}
 const splitSymbol=()=>Object.hasOwn(markets,state.compare)?state.compare:'spx500'
 async function matrix(fresh){
   const mode=Object.hasOwn(baskets,state.basket)?state.basket:'global'
   const symbols=baskets[mode]
   const time=state.tf,rows=[]
   main.innerHTML=`<div class="row"><h1 class="grow">${basketNames[mode]}</h1>${button('refresh','Refresh')}</div>
    <div class="tools">${Object.entries(basketNames).map(([id,t])=>button('basket:'+id,t,id===mode?'primary':'')).join('')}</div>
    <section><div class="row"><h2 class="grow">Market matrix · ${time}</h2>${button('page:11','Macro monitor')}</div><p>Closed bars. Different market hours mean the latest readings can be from different dates. Bond quotes are price changes, not yields.</p><div id="matrix" role="status">Loading…</div></section>
    <section><h2>Compare markets</h2>
    ${form('compare',menu()+choice('second','Compare with',markets,splitSymbol()),'Compare')}
    <label>Panel split<input type="range" aria-label="Panel split" min="30" max="70" value="${Number(state.ratio)||50}" id="ratio"></label>
    <div id="split"></div><div id="overlay"></div></section><div id="insights"></div>`
   $('#compare').onsubmit=e=>{
    e.preventDefault()
    const v=Object.fromEntries(new FormData(e.target))
    state.symbol=v.symbol;state.tf=v.tf;state.compare=v.second;save();updatePrefs();render()
   }
   const resize=()=>$('#split').style.setProperty('--ratio',$('#ratio').value+'%')
   $('#ratio').oninput=resize
   $('#ratio').onchange=e=>{state.ratio=+e.target.value;save()}
   resize()
   const series={}
   for(let i=0;i<symbols.length;i+=3){
     await Promise.all(symbols.slice(i,i+3).map(async s=>{series[s]=await load(s,time)}))
     if(!fresh())return
   }
   for(const k of symbols){
    const c=series[k],m=measure(c)
    rows.push([marketBtn(k),m?fmt(m.last.close,m.last.close<10?5:2):'—',signed(m?.change),m?signed((m.last.close/c.at(-21).close-1)*100):'—',m?.regime||'—',plot(c.slice(-48).map(x=>x.close),true),recent(c,time)])
   }
   $('#matrix').innerHTML=table(['Instrument','Price','1 bar','20 bars','Regime','48 closes','Start UTC'],rows)
   const left=state.symbol,right=splitSymbol()
   const [a,b]=await Promise.all([load(left,time),load(right,time)])
   if(!fresh())return
   $('#split').innerHTML=[[left,a],[right,b]].map(([k,c])=>`<div><h2>${markets[k]}</h2>${c.length?candleView(c.slice(-56)):empty}<small>${recent(c,time)}</small></div>`).join('')
   const alignedSet=aligned(a,b).slice(-96)
   $('#overlay').innerHTML=`<h2>Relative performance</h2>${compareLines(alignedSet,left,right)}`
   const subject=mode==='global'?state.symbol:symbols[0],c=series[subject]||a
   if(c.length<51){$('#insights').innerHTML=empty;return}
   const m=measure(c)
   const sample=c.slice(-21,-1),lo=Math.min(...sample.map(b=>b.low)),hi=Math.max(...sample.map(b=>b.high))
   const score=Math.round(100*c.slice(-20).filter(b=>b.close>b.open).length/20)
   $('#insights').innerHTML=`<section><h2>${markets[subject]} · scenarios</h2>
     ${metrics([['Prior 20 high',fmt(hi,5)],['Prior 20 low',fmt(lo,5)],['Positive candles',score+' / 100']])}
     <p>The score is the percentage of the latest 20 candles closing above their own open. It is not a probability of a profitable trade.</p>
     <div class="grid"><div class="box"><h3>Upside test</h3><p>${m.last.close>hi?'Latest close is above the prior range.':'A close above '+fmt(hi,5)+' would exceed the prior range.'} A move back inside would weaken that interpretation.</p></div>
     <div class="box"><h3>Downside test</h3><p>${m.last.close<lo?'Latest close is below the prior range.':'A close below '+fmt(lo,5)+' would cross the lower boundary.'} A recovery inside the range would weaken that interpretation.</p></div></div>
     <div class="tools">${marketBtn(subject)}${button('page:9','Event studies')}${button('page:3','Cross-market links')}</div>
     </section><section><h2>Session volume profile · ${markets[subject]}</h2>${volumeView(c,time)}</section>`
 }
 function compareLines(z,k,l){
   if(z.length<2)return '<p>Not enough matching bar times for an overlay.</p>'
   const first=z[0]
   const data=['x','y'].map(key=>z.map(r=>100*(r[key]/first[key]-1)))
   const min=Math.min(...data.flat()),max=Math.max(...data.flat())
   return `<p>${utc(first.time)} through ${utc(z.at(-1).time)} UTC · ${z.length} matching bars. Percentage changes since the first matched close.</p>
   <svg viewBox="0 0 700 180" width="100%" role="img" aria-label="Relative closing price changes">${data.map((vals,i)=>`<polyline fill="none" stroke="${i?'var(--ds-text)':'var(--accent)'}" stroke-dasharray="${i?'6 4':'none'}" stroke-width="2" points="${vals.map((v,n)=>n*700/(vals.length-1)+','+(170-(v-min)*160/(max-min||1))).join(' ')}"/>`).join('')}</svg>
   <p>Solid · ${markets[k]} ${signed(data[0].at(-1))} &nbsp; Dashed · ${markets[l]} ${signed(data[1].at(-1))}</p>`
 }
 function volumeView(c,tf){
   if(steps[tf]>=86400)return '<p>Choose an intraday interval.</p>'
   const end=c.at(-1)
   const group=c.filter(t=>Math.floor(t.time/28800)===Math.floor(end.time/28800))
   if(group.length<2||!group.every(b=>Number.isFinite(b.volume)&&b.volume>=0))return '<p>At least two volume observations in the current UTC block are required.</p>'
   const lo=Math.min(...group.map(t=>t.low)),hi=Math.max(...group.map(t=>t.high))
   const size=(hi-lo)/8
   const counts=Array(8).fill(0)
   for(const b of group)counts[Math.min(7,Math.floor((b.close-lo)/(size||1)))]+=b.volume
   const total=counts.reduce((a,b)=>a+b,0)
   if(!total||!size)return '<p>No reported volume or price range.</p>'
   return `<p>${utc(group[0].time)} – ${utc(end.time)} UTC bar starts. Assigns each candle’s reported volume to its closing-price bin within this eight-hour block. Volume may be tick counts. This is an approximation.</p>
   ${table(['Price band','Volume','Share'],counts.map((v,i)=>[fmt(lo+i*size,5)+' – '+fmt(lo+(i+1)*size,5),fmt(v,1),pct(100*v/total)]).reverse())}`
 }
 function paperReplay(out,trades,c){
   if(!trades.length)return
   const box=document.createElement('section')
   out.append(box)
   box.innerHTML=`<h2>Trade replay</h2>${choice('trade','Choose a paper entry',Object.fromEntries(trades.map((t,i)=>[i,utc(t.start)+' · '+(t.d===1?'Long':'Short')])),0)}<div id="paperFrame"></div>`
   const pick=box.querySelector('select')
   function select(){
    const t=trades[+pick.value],start=c.findIndex(b=>b.time===t.start),end=c.findIndex(b=>b.time===t.time)
    const length=end-start+1
    const frame=box.querySelector('#paperFrame')
    frame.innerHTML=`<label>Visible bars after entry<input type="range" min="0" max="${length}" value="0"></label><div id="paperStage"></div><div class="tools">${button('prevTrade','Previous bar')}${button('nextTrade','Next bar')}${button('bookmark','Save entry')}</div>`
    const range=frame.querySelector('input')
    function show(){
     const n=Number(range.value)
     const candles=c.slice(Math.max(0,start-40),start+n)
       const from=Math.max(0,start-40)
     const markers=schedule.filter(e=>important(e)&&e.at>=candles[0].time&&e.at<candles.at(-1).time+steps[results.tf])
     const annotated=candleView(candles,start-from,markers,steps[results.tf],n===length?t:{...t,time:null})
     const endInfo=n===length?` · Exit ${fmt(t.exit,5)} · ${t.reason} · ${signed(t.r,'R')}`:''
     frame.querySelector('#paperStage').innerHTML=`<h3>${markets[results.symbol]} · ${n}/${length} bars</h3>${annotated}
       <p>Entry line · ${utc(t.start)} UTC · ${fmt(t.entry,5)}${endInfo}</p>
       <p>Visible event markers · ${markers.map(e=>utc(e.at)+' '+esc(e.title)).join(' • ')||'None in the loaded calendar.'}</p>`
    }
    range.oninput=show
    frame.querySelector('[data-act=nextTrade]').onclick=()=>{range.stepUp();show()}
    frame.querySelector('[data-act=prevTrade]').onclick=()=>{range.stepDown();show()}
    frame.querySelector('[data-act=bookmark]').onclick=e=>{
     const mark={symbol:results.symbol,tf:results.tf,t,c:c.slice(Math.max(0,start-40),end+1).map(({time,open,high,low,close})=>({time,open,high,low,close}))}
     state.bookmarks=[mark,...state.bookmarks||[]].slice(0,12);save();e.currentTarget.textContent='Saved to Notebook'
    }
    show()
   }
   pick.onchange=select
   select()
 }
 function exchange(kind){
   const watch=kind==='watchlist',panel=document.createElement('section')
   panel.innerHTML=`<h2>${watch?'Shared watchlists':'Member research'}</h2>
    <p>Exchange a file manually. ${watch?'Only instrument codes and the interval are included. Import adds symbols and applies the interval.':'Export one note, including the source link. Imported notes are unverified. Review the source before relying on a claim.'} Files stay on this device until you share them.</p>
    <div class="tools">${watch?button('exportWatch','Download watchlist'):''}<label>Preview file<input type="file" accept=".json,application/json" id="exchange"></label></div>
    <div id="fileReview" role="status"></div>`
   main.append(panel)
   if(watch)$('[data-act=exportWatch]').onclick=()=>{
     if(!state.watch.length){$('#fileReview').textContent='Add a market in Radar first.';return}
     downloadFile('aureum-watchlist.json','application/json',JSON.stringify({kind,version:1,watch:state.watch,tf:state.tf}))
   }
   else main.querySelectorAll('[data-act^="shareNote:"]').forEach((b,i)=>b.onclick=()=>{
     const {title,body,source}=state.notes[i]
     downloadFile('aureum-research.json','application/json',JSON.stringify({kind,version:1,title,body,source}))
   })
   const input=$('#exchange'),review=$('#fileReview')
   input.onchange=async()=>{
    const file=input.files[0]
    review.replaceChildren()
    if(!file)return
    try{
      if(file.size>32000)throw Error()
      const v=JSON.parse(await file.text())
      if(!review.isConnected||input.files[0]!==file)return
      if(v?.kind!==kind||v.version!==1)throw Error()
      let apply
      if(watch){
        if(!Array.isArray(v.watch)||!v.watch.length||v.watch.length>Object.keys(markets).length||v.watch.some(k=>typeof k!=='string'||!Object.hasOwn(markets,k))||typeof v.tf!=='string'||!Object.hasOwn(steps,v.tf))throw Error()
        review.textContent=v.tf+' · '+v.watch.map(k=>markets[k]).join(', ')
        apply=()=>{state.watch=[...new Set([...state.watch,...v.watch])];state.tf=v.tf}
      }else{
        const {title,body,source}=v
        if([title,body,source].some(s=>typeof s!=='string'||!s.trim())||title.length>90||body.length>4000||source.length>2048||!source.startsWith('https://'))throw Error()
        const url=new URL(source)
        if(url.username||url.password||url.protocol!=='https:')throw Error()
        review.innerHTML=`<h3>${esc(title)}</h3><pre>${esc(body)}</pre><p>${esc(url.href)}</p>`
        apply=()=>{state.notes=[{title,body,source:url.href,when:'Imported · '+new Date().toISOString()},...state.notes||[]]}
      }
      review.insertAdjacentHTML('beforeend',button('acceptImport',watch?'Merge watchlist':'Save imported note'))
      review.querySelector('button').onclick=()=>{apply();save();updatePrefs();render()}
    }catch{if(input.files[0]===file)review.textContent='Choose a valid Aureum '+kind+' file up to 32 KB.'}
   }
 }

 function savedViews(){
  return (state.bookmarks||[]).map((b,i)=>`<section><div class="row"><h2 class="grow">${esc(markets[b.symbol])} · ${esc(b.tf)} · ${utc(+b.t.start)}</h2>${button('forgetChart:'+i,'Remove')}</div>
  ${candleView(b.c,b.c.findIndex(t=>t.time===b.t.start))}
  <p>Entry line · ${fmt(b.t.entry,5)} · exit ${fmt(b.t.exit,5)} · ${signed(b.t.r,'R')}</p></section>`).join('')
 }

 function evolution(wrapper,c,p,symbol,tf){
  const panel=document.createElement('section')
  wrapper.after(panel)
  panel.innerHTML=`<h2>Strategy genetics</h2><p>Cross the four leading EMA rules and vary stops, targets and breakeven settings over three rounds. The first 60% selects by net minus close drawdown with at least five trades. The last 40% is reused history and may be biased.</p>
  ${button('breed','Search combinations')}<div id="lineage"></div>
  <h2>Forward paper test</h2><p>Freeze the current form’s tested rule for 100 consecutive future bars. Only the final result is revealed. Missing intervals, including weekend closures, invalidate this continuous sample. Check after 100 and before 500 bars. Freezing saves the rule and warm-up prices in this browser for this profile. Erasing profile data removes the lock. Other tools can still display prices.</p>
  <div id="trial"></div>`
  panel.querySelector('[data-act=breed]').onclick=()=>{
    const r=breed(c,p)
    $('#lineage').innerHTML=r.log.length?table(['Round','Tried','EMA','Stop ATR','Target R','BE R','Trades','Score'],r.log.map(({params:q,tried,n,score},i)=>[i+1,tried,q.fast+' / '+q.slow,q.stop,q.target,q.be,n,fmt(score)]))+`<p>Later sample from ${utc(c[r.split].time)} UTC · ${r.test.length} trades · net ${signed(r.stats.net)} · close DD ${pct(r.stats.dd)} · double cost net ${signed(r.stress.net)}</p>`:'<p>Need two eligible parents. Try a longer sample.</p>'
  }
  const out=$('#trial')
  const show=()=>{
    const d=readTrial()
    if(!d){
     out.innerHTML=button('freeze','Freeze tested rule')
     out.querySelector('button').onclick=()=>{
       if(readTrial())return show()
       const step=steps[tf]
       const start=(Math.floor(Date.now()/1000/step)+1)*step
       if(c.at(-1).time!==start-step*2){out.textContent='Last closed bar is stale. Refresh when trading resumes.';return}
       try{localStorage.setItem(trialKey,JSON.stringify({p:{...p},history:c.slice(),symbol,tf,start}))}
       catch{out.textContent='Browser storage unavailable. Rule was not frozen.';return}
       show()
     }
     return
    }
    const r=d.result
    out.innerHTML=`<p>Locked · ${markets[d.symbol]} · ${d.tf} · starts ${utc(d.start)} UTC · EMA ${d.p.fast}/${d.p.slow} · ${d.p.target}R · stop ${d.p.stop} ATR · BE ${d.p.be}R · ${d.p.fee} bp · ${d.p.risk}% risk · side ${d.p.side} · window ${d.p.window}</p>
    ${r?.gap?'<p>Invalid sample · missing bars.</p>':r?.stats?`<p>Ended ${utc(r.end)} UTC · ${r.rows.length} trades · net ${signed(r.stats.net)} · close DD ${pct(r.stats.dd)}</p>`:button('checkTrial','Check forward sample')}<output role="status"></output>`
    if(r?.stats||r?.gap){
      out.insertAdjacentHTML('beforeend',button('newTrial','Release completed test'))
      out.querySelector('[data-act=newTrial]').onclick=()=>{
        if(readTrial()?.start===d.start&&confirm('Clear this finished result and allow another future test?'))localStorage.removeItem(trialKey)
        show()
      }
      return
    }
    const check=out.querySelector('button')
    if(check)check.onclick=async()=>{
      check.disabled=true
      cache.delete(d.symbol+d.tf)
      const bars=await load(d.symbol,d.tf)
      const result=forwardResult(d,bars,steps[d.tf],Date.now()/1000)
      if(result.stats||result.gap){
        if(readTrial()?.start!==d.start)return show()
        d.result=result
        try{localStorage.setItem(trialKey,JSON.stringify(d));show()}
        catch{check.disabled=false;out.querySelector('output').textContent='Unable to save the result.'}
      }
      else{out.querySelector('output').textContent=result.count+' of 100 future bars received';check.disabled=false}
    }
  }
  show()
 }
 function readTrial(){
   try{
    const d=JSON.parse(localStorage.getItem(trialKey))
    if(!d||!Object.hasOwn(markets,d.symbol)||typeof d.symbol!=='string'||!Object.hasOwn(steps,d.tf)||typeof d.tf!=='string'||!Number.isSafeInteger(d.start)||d.start<1e9||d.start>1e11)return null
    if(!['fast','slow','stop','target','fee','be','risk','side'].every(k=>Number.isFinite(d.p[k]))||!['all','0','1','2'].includes(d.p.window))return null
    if(!Array.isArray(d.history)||d.history.length>500||d.history.length<51)return null
    if(d.result?.stats&&(!Array.isArray(d.result.rows)||!Number.isFinite(d.result.end)))return null
    return d
   }catch{return null}
 }

 function research(out,c,p){
   const wrapper=document.createElement('section')
   out.append(wrapper)
   evolution(wrapper,c,p,results.symbol,results.tf)
   wrapper.innerHTML=`<h2>Champion vs challenger</h2>
    <p>Search EMA periods and 1–4R targets alongside your settings. Only the first half selects a challenger, ranked by net return minus drawdown in percentage points. Identical training trade histories are grouped. A minimum of five training trades is a screen, not evidence of reliability.</p>
    <div class="tools">${button('discover','Compare rules','primary')}${button('saveRule','Save rule version')}</div>
    <div id="vers"></div><div id="challenger"></div>`
   const store=wrapper.querySelector('#vers')
   const versions=()=>{
     const saved=state.versions||[]
     store.innerHTML=saved.length?table(['Version','Parent','Symbol','Interval','Fast / slow','Target','Stop ATR',''],saved.map(x=>[x.id,x.parent||'—',esc(x.k),esc(x.tf),fmt(x.p.fast,0)+' / '+fmt(x.p.slow,0),fmt(x.p.target)+'R',fmt(x.p.stop),button('rule:'+x.id,'Load')])):'<p>Saved rules include the parameters and parent version. Export the full run to keep its original candles.</p>'
     store.querySelectorAll('button').forEach(b=>b.onclick=()=>{
       const x=saved.find(y=>y.id===+b.dataset.act.split(':')[1])
       if(!x)return
       state.symbol=x.k;state.tf=x.tf;state.parent=x.id;strategy={...x.p};save();updatePrefs();navigate(4)
     })
   }
   versions()
   wrapper.querySelector('[data-act=saveRule]').onclick=()=>{
    const list=state.versions||[]
    if(list.length>=100){alert('This device has 100 saved versions. Export your profile before resetting it.');return}
    const id=list.length+1
    state.versions=[...list,{id,parent:state.parent||null,k:results.symbol,tf:results.tf,p:{...p}}]
    state.parent=id;save();versions()
   }
   wrapper.querySelector('[data-act=discover]').onclick=()=>{
     const set=compareRules(c,p),opt=portfolios(c,p,set),panel=wrapper.querySelector('#challenger')
     results.comparison=set;results.portfolios=opt
     panel.innerHTML=`<p>${set.unique} distinct training histories · ${set.valid} passed the count screen. ${set.evaluated.length<2?'No eligible alternative.':''} Selection and repeated use of the same evaluation bars introduce bias.</p>
     ${table(['Rule','EMA','Target','Training trades','Training net','Training DD','Test trades','Test long','Test net','Test DD'],set.evaluated.map((r,i)=>[i?'Challenger':'Original',r.params.fast+' / '+r.params.slow,r.params.target+'R',r.n,r.n?signed(r.net):'—',r.n?pct(r.dd):'—',r.rows.length,r.long,r.rows.length?signed(r.test.net):'—',r.rows.length?pct(r.test.dd):'—']))}
     <p>Entry overlap · ${pct(set.compare)}. Share of distinct second-half timestamps and directions appearing in both rule sets.</p>
     ${opt?.before.length?`<h3>Allocation test</h3><p>Two separately compounded sleeves at ${pct(p.risk)} risk per trade within each sleeve. No rebalancing. The star marks the best first-half score, including the two single-strategy options. Close-based drawdown omits open losses.</p>
     ${table(['Original share','Challenger share','Train net','Train DD','Test net','Test DD'],opt.before.map((t,i)=>[(i===opt.selected?'★ ':'')+fmt(t.share,0)+'%',fmt(100-t.share,0)+'%',signed(t.net),pct(t.dd),signed(opt.after[i]?.net),pct(opt.after[i]?.dd)]))}`:'<p>Both rules need trading observations for allocation analysis.</p>'}`
   }
 }
 function safetyLab(target,data,risk){
  const formEl=document.createElement('section')
  target.append(formEl)
  formEl.innerHTML=`<h2>Loss scenarios</h2>
    ${form('lossLab',number('risk','Trade risk %',risk,.01,10,.01)+number('loss','Loss size R',1,.1,10,.1)+number('series','Losses in a row',6,1,100)+number('limit','Ruin threshold %',50,1,100,.1),'Simulate losses')}
    <div class="lossResult"></div>`
  const run=()=>{
   const v=Object.fromEntries(new FormData(formEl.querySelector('form')))
   const s=drawdowns(Array.from({length:+v.series},()=>({r:-v.loss})),+v.risk)
   const paths=simulate(data,+v.risk,127,+v.limit)
   formEl.querySelector('.lossResult').innerHTML=metrics([['Streak drawdown',pct(s.dd)],['Needed to recover',pct(recovery(s.dd))],['Threshold reached',pct(paths.ruin)]])+plot(s.path)+`<p>The line assumes ${v.series} consecutive losses of ${v.loss}R. Separately, ${pct(paths.ruin)} of 500 resampled 100-trade paths hit at least ${v.limit}% peak-to-trough loss. This sample cannot describe unseen shocks.</p>`
  }
  formEl.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
  run()
 }

 function ratesBlock(hard){
  const auctions=hard?.auctions?.list,results=hard?.auctionResults?.list
  const odds=hard?.odds
  const next=odds?.line&&Date.parse(odds.meeting+'T19:00:00Z')>Date.now()
  const usable=Array.isArray(auctions)?auctions.filter(t=>t?.day).sort((a,b)=>a.day.localeCompare(b.day)):[]
  const report=Array.isArray(results)?results.filter(t=>t?.text):[]
  return `<section><h2>Rate expectations</h2><p>${next?esc(odds.line):'No current meeting odds available.'}</p><small>Prediction market prices in the desk snapshot · ${esc(hard?.at||'no timestamp')}. These can be stale or incomplete.</small></section>
   <section><h2>Treasury auctions</h2>${table(['Auction date','Term','Type','USD billions','Reopening'],usable.map(t=>[esc(t.day),esc(t.term),esc(t.type),fmt(t.amount),t.reopening?'Yes':'No']))}
   <h3>Reported demand</h3>${report.map(t=>`<p>${esc(t.day)} · ${esc(t.text)}</p>`).join('')||'<p>No results in this snapshot.</p>'}</section>`
 }
 function speakBrief(rows){
   if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
   const b=document.createElement('button')
   b.type='button';b.textContent='Read briefing'
   const voices=speechSynthesis
   let reading=null
   const stop=()=>{if(reading){voices.cancel();reading=null;b.textContent='Read briefing'}}
   b.onclick=()=>{
    if(reading){stop();return}
    const voice=voices.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
    if(!voice){b.textContent='English device voice unavailable';return}
    const next=upcoming()[0]
    const text='Aureum morning briefing. Last closed bars. '+rows.map(r=>markets[r.sym]+' '+(r.change<0?'down ':'up ')+fmt(Math.abs(r.change))+' percent.').join(' ')+(next?'Next high impact event. '+next.title+' at '+utc(next.at)+' UTC.':'')
    reading=new SpeechSynthesisUtterance(text)
    reading.voice=voice
    reading.onend=reading.onerror=()=>{reading=null;b.textContent='Read briefing'}
    b.textContent='Stop reading'
    voices.speak(reading)
   }
   main.querySelector('#workspace-tools').append(b)
   dlg.addEventListener('close',stop,{once:true})
   $('#mask').addEventListener('close',stop,{once:true})
   cancelSpeech=stop
 }
 let cancelSpeech=()=>{}
 function calendarExplanation(){
   return `<section><h2>Economic translator</h2>${choice('glossary','Read about',{cpi:'CPI',rate:'Policy rates',employment:'Payrolls',gdp:'GDP',pmi:'PMI',revision:'Revisions'},'cpi')}<p class="prose" id="gloss"></p></section>`
 }
 function explain(){
   const terms={
    cpi:'CPI tracks changes in the price of a consumer basket. Check whether the number compares a month or a year. A slower positive rate still indicates higher prices.',
    rate:'A policy rate is the rate or target range set by a central bank. A move of 25 basis points equals 0.25 percentage points. A decision and the accompanying guidance can convey different information.',
    employment:'Nonfarm payrolls estimate the monthly change in US payroll jobs outside farming. Counts refer to jobs. Revisions can change how the latest release compares with earlier months.',
    gdp:'Gross domestic product measures output over a period. Real GDP adjusts for inflation. Annualised quarterly growth and year-on-year growth cover different comparisons.',
    pmi:'A purchasing managers’ index summarises survey responses. A value over 50 typically indicates expansion compared with the prior period, even when the index has fallen.',
    revision:'Earlier values can change as more data arrives. Use the first published figure for a historical release simulation when available. This desk snapshot may include later revisions.'
   }
   const select=$('[name=glossary]')
   select.onchange=()=>{$('#gloss').textContent=terms[select.value]}
   select.onchange()
 }
 function newsButtons(headlines){
  main.querySelectorAll('.headline:not(#geo .headline)').forEach((link,i)=>{
   const n=headlines[i]
   const div=document.createElement('div')
   div.innerHTML=button('impact:'+i,'Price reaction')
   link.after(div)
   div.querySelector('button').onclick=async e=>{
    e.currentTarget.disabled=true
    const at=Math.ceil(n.when/60)*60
    const url='/md/bars?sym='+state.symbol+'&tf=1m&from='+(at-3660)+'&to='+Math.min(at+3660,Math.floor(Date.now()/1000))
    const c=bars((await feed(url))?.bars,60)
    const response=eventMoves(c,at)
    const baseline=Array.from({length:12},(_,i)=>eventMoves(c,at-(i+1)*300)[5]).filter(Number.isFinite).map(Math.abs)
    const score=baseline.length===12&&Number.isFinite(response[5])&&mean(baseline)>0?Math.abs(response[5])/mean(baseline):null
    div.innerHTML=`<p>News impact · ${score===null?"Insufficient history":fmt(score)+"×"} · absolute five-minute move versus the mean absolute move over twelve preceding five-minute blocks.</p><p>${markets[state.symbol]} · from the last close at the next full minute (${utc(at)} UTC). These moves may have other causes. A blank means the window is incomplete.</p>${table(['1m','5m','15m','30m','60m'],[Object.values(response).map(m=>signed(m))])}`
   }
  })
 }
 function eventPreview(){
   if(!activeEvent||!dlg.open||!$('#reaction')||document.hidden||Date.now()/1000>activeEvent.at+3700)return
   const current=activeEvent
   feeds.delete('/cdata/macro/cache.json')
   feed('/cdata/macro/cache.json').then(cache=>{
    if(activeEvent!==current||!dlg.open||!$('#reaction'))return
    const updated=cleanCal(cache).find(x=>x.at===current.at&&x.title===current.title&&x.country===current.country)
    if(updated)schedule=schedule.map(e=>e===current?updated:e)
    warRoom(updated||current)
   })
 }
 setInterval(eventPreview,61000)

 // In-app alerts are opt-in and use only the loaded account's chosen market.
 let alertFeed=[],lastAlert='',alertWork=false
 const rail=document.createElement('aside')
 rail.id='related';rail.hidden=true;dlg.append(rail)
 const shortcut=document.createElement('button')
 shortcut.textContent='Tools'
 shortcut.className='shortcuts'
 shortcut.type='button'
 shortcut.setAttribute('aria-controls','related')
 shortcut.setAttribute('aria-expanded','false')
 $('header time').after(shortcut)
 function sidebar(opened){
   rail.hidden=!opened
   shortcut.setAttribute('aria-expanded',String(opened))
   if(!opened)return
   const tools=({0:[1,9,10],1:[2,3,14],2:[14,4,11],3:[14,1,6],4:[5,7,12],5:[6,10,4],6:[5,3,10],7:[12,4,13],9:[11,14,2],11:[9,2,14],12:[4,5,7]})[page]||[0,8,13]
   rail.innerHTML=`<h2>From ${tabs[page]}</h2>${tools.filter(i=>visible().includes(i)).map(i=>button('page:'+i,tabs[i])).join('')}${button('mini','Mini terminal')}${button('pinTab','Keep this tab')}<small>Recent tools</small>${recentTabs.filter(i=>i!==page).slice(0,4).map(i=>button('page:'+i,tabs[i])).join('')}${button('hideRail','Close tools')}`
 }
 shortcut.onclick=()=>sidebar(rail.hidden)
 const pinBar=document.createElement('div')
 pinBar.className='tabstrip';$('nav').after(pinBar)
 function pinned(){
  const list=cleanIds(state.tabs)
  pinBar.hidden=!list.length
  host.toggleAttribute('pinned',!!list.length)
  pinBar.innerHTML=list.map(i=>`<div>${button('page:'+i,tabs[i],i===page?'primary':'')}<button data-act="unpin:${i}" aria-label="Close ${tabs[i]} tab">×</button></div>`).join('')
 }
 function storeTab(i,remove=false){
   const ids=cleanIds(state.tabs).filter(k=>k!==i)
   if(!remove)ids.push(i)
   state.tabs=ids;save();pinned();sidebar(false)
 }

 let favicon=null
 function setBadge(n){
   favicon?.remove();favicon=null
   if(!n||!state.alerts)return
   const cvs=document.createElement('canvas');cvs.width=cvs.height=64
   const pen=cvs.getContext('2d')
   pen.fillStyle='#171e2b';pen.beginPath();pen.arc(32,32,31,0,7);pen.fill()
   pen.fillStyle='#efca8f';pen.font='bold 36px system-ui';pen.textAlign='center';pen.fillText(String(Math.min(9,n)),32,45)
   favicon=document.createElement('link')
   favicon.rel='icon';favicon.href=cvs.toDataURL('image/png')
   document.head.append(favicon)
 }
 function statusPill(){
   const note=pill.querySelector('span')
   note.textContent=alertFeed.length?alertFeed.length+' desk alerts':state.pin?markets[state.symbol]:'Desk'
   pill.toggleAttribute('data-updates',alertFeed.length>0)
   setBadge(alertFeed.length)
   for(const el of root.querySelectorAll('.alertList'))el.innerHTML=alertFeed.map(t=>'<div class="notice">'+esc(t)+'</div>').join('')
 }
 async function checkAlerts(){
   if(!state.alerts||alertWork||document.hidden||$('#mask').open)return
   alertWork=true
   try{
    const k=state.symbol,tf=state.tf
    const [cal,c]=await Promise.all([feed('/cdata/macro/cache.json'),load(k,tf)])
    if(!state.alerts||k!==state.symbol||tf!==state.tf)return
    const now=Date.now()/1000
    const messages=cleanCal(cal).filter(e=>important(e)&&e.at>now&&e.at<=now+state.ahead*60).slice(0,3).map(e=>utc(e.at)+' UTC · '+e.country+' '+e.title)
    const m=measure(c)
    if(m&&now-m.last.time<steps[tf]*3&&Math.abs(m.change)>=state.move)messages.push(markets[k]+' · '+tf+' close moved '+pct(m.change)+' · '+utc(m.last.time)+' UTC')
    const signature=messages.join('|')
    if(signature&&signature!==lastAlert&&!$('#mask').open)announce()
    lastAlert=signature
    alertFeed=messages
    statusPill()
   }finally{alertWork=false}
 }
 function alertSettings(){
   const card=document.createElement('section')
   card.innerHTML=`<h2>In-app alerts</h2><p>Checks for upcoming high-impact events and large moves in the selected market while the desk is visible. Updates every two minutes. You can disable checks at any time. No messages leave the desk.</p>
   ${form('alarm',choice('alerts','Checks',{0:'Off',1:'On'},+!!state.alerts)+number('ahead','Minutes ahead',state.ahead||30,1,240)+number('move','Move %',state.move||1,.01,100,.01),'Save alerts')}
   <div class="alertList"></div>`
   main.append(card)
   card.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const v=Object.fromEntries(new FormData(e.target))
    state.alerts=v.alerts==='1';state.ahead=+v.ahead;state.move=+v.move;save()
    alertFeed=[];lastAlert='';statusPill();checkAlerts()
   }
   statusPill()
 }
 if(state.alerts)checkAlerts()
 setInterval(checkAlerts,120000)
 const quick=document.createElement('aside')
 quick.id='island';quick.hidden=true
 root.append(quick)
 let peekTimer
 async function popup(){
   if(dlg.open||$('#mask').open||document.hidden)return
   quick.hidden=false
   quick.innerHTML=`<div class="row"><b class="grow">${markets[state.symbol]} · ${state.tf}</b>${button('closePeek','✕')}</div><div id="latest">Checking closed bars…</div><div class="alertList"></div>
    <div class="row">${button('quick:0','Overview')}${button('quick:9','Pulse')}${button('quick:8','Settings')}</div>`
   statusPill()
   const k=state.symbol,t=state.tf,box=$('#latest')
   const c=await load(k,t),m=measure(c)
   box.innerHTML=m?`<strong>${fmt(m.last.close,m.last.close<10?5:2)} ${signed(m.change)}</strong>${plot(c.slice(-42).map(b=>b.close))}<small>Closed bar · ${recent(c,t)}</small>`:empty
 }
 pill.onpointerenter=e=>{if(e.pointerType==='mouse')peekTimer=setTimeout(popup,500)}
 pill.onpointerleave=()=>{clearTimeout(peekTimer);peekTimer=setTimeout(()=>{if(!quick.matches(':hover'))quick.hidden=true},350)}
 quick.onpointerenter=()=>clearTimeout(peekTimer)
 quick.onpointerleave=()=>{quick.hidden=true}
 pill.oncontextmenu=e=>{e.preventDefault();popup()}
 pill.addEventListener('click',()=>{clearTimeout(peekTimer);quick.hidden=true})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)quick.hidden=true})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){quick.hidden=true;sidebar(false)}})
 dlg.addEventListener('close',()=>{sidebar(false);statusPill()})
 function findAll(q){
  const list=[...tabs.map((t,i)=>[t,'page:'+i]),...Object.entries(markets).map(([k,t])=>[t+' · '+k,'symbol:'+k]),
   ...lessons.map((l,i)=>[l.title,'lesson:'+i]),...(state.notes||[]).map((n,i)=>['Note · '+n.title,'note:'+i,n.body]),
   ...ledger.map((t,i)=>[t.symbol+' · '+t.strategy+' · '+t.utc+' · '+fmt(t.r)+'R','trade:'+i]),
   ...schedule.map((e,i)=>[e.country+' · '+e.title+' · '+utc(e.at),'event:'+i])]
  const words=q.split(/\s+/)
  const hits=list.filter(([title,,terms])=>words.every(word=>(title+' '+(terms||'')).toLowerCase().includes(word)))
  main.innerHTML=`<h2>${hits.length} matches</h2><small>Tools, markets, courses, notes and loaded trades and events · showing up to 60</small><div class="tools">${hits.slice(0,60).map(([title,act])=>button(act,title)).join('')||'No matches. Try a symbol, strategy or title.'}</div>`
 }

 let fillText='',lastFills=[]
 function depthMap(rows){
   const blocks=new Map()
   for(const t of rows){
     const group=t.symbol+' · '+t.utc.slice(11,13)+' UTC'
     if(!blocks.has(group))blocks.set(group,[])
     blocks.get(group).push(t)
   }
   return `<section><h2>Liquidity map · quoted size</h2><p>Imported fills by instrument and UTC hour across all submitted dates. Coverage caps each quote at order size. These snapshots cannot show the full order book.</p>
   <div class="tilegrid" id="liquidity">${[...blocks.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,b])=>{
     const wanted=b.reduce((a,t)=>a+t.units,0),gap=b.reduce((a,t)=>a+t.unfilled,0)
     const coverage=Math.max(0,100*(1-gap/wanted))
     return `<article><small>${esc(label)}</small><b>${pct(coverage)}</b><meter min="0" max="100" value="${coverage}" aria-label="Quoted coverage"></meter>
      <small>${b.length} quotes · ${fmt(mean(b.map(t=>t.spread)))} bp mean spread</small></article>`
   }).join('')}</div>
   <h3>Entry efficiency</h3><p>Compare each fill with the executable side of its quote. A positive price improvement saved money. The comparison uses only units available at that price.</p>
   ${table(['UTC','Instrument','Quoted units used','Reference','Fill','Improvement USD','At quote or better'],rows.map(t=>{
    const n=Math.min(t.units,t.depth)
    return [t.utc,esc(t.symbol),fmt(n),fmt(t.ref,6),fmt(t.fill,6),n?signed(-t.slipCash*n/t.units,''):'—',n?t.slippage<=0?'Yes':'No':'—']
   }))}</section>`
 }
 function debrief(panel,rows){
   panel.insertAdjacentHTML('beforeend',`<section id="debrief"><h2>Trade debrief</h2>
    ${choice('tradeIndex','Close',Object.fromEntries(rows.map((t,i)=>[i,'#'+(i+1)+' · '+t.utc+' · '+t.symbol])),rows.length-1)}
    <div id="reviewTrade"></div></section>`)
   const select=$('#debrief select')
   const show=()=>{
    const i=+select.value,t=rows[i],prior=rows.slice(0,i).filter(x=>x.strategy===t.strategy)
    const m=mean(prior.map(x=>x.r)),extended=!!t.mood
    $('#reviewTrade').innerHTML=`<p>${esc(t.strategy)} · ${esc(t.symbol)} · ${t.minutes} minutes · ${t.rule==='yes'?'On plan':'Rule exception'}</p>
     ${metrics([['Trade',signed(t.r,'R')],['Earlier closes',prior.length],['Previous mean',signed(m,'R')],['Difference',signed(prior.length?t.r-m:null,'R')]])}
     ${extended?`<p>${esc(t.mood)} · ${pct(t.confidence)} confidence · ${fmt(t.entrydelay)} min delay · MAE ${fmt(t.mae)}R · MFE ${fmt(t.mfe)}R</p>`:''}
     <p>${t.rule==='no'?'Which condition was missed, and how could you check it before entry?':t.r<0?'Was the loss within your planned risk, including costs?':'Which part of the setup could you recognise again before entry?'}</p>
     <small>Based on the current filter and previous rows for this strategy. Automated checklist only.</small>`
   }
   select.onchange=show;show()
 }

 function execution(){
   main.innerHTML=`<h1>Exposure and execution</h1>
   <section><h2>Paper fills</h2>
    <p>Paste a set of positions assumed open together. Use underlying units, including any contract multiplier. Use buy or sell, an FX conversion from quote currency to USD, executable bid and ask, actual fill, stop, latency in milliseconds and available size at the quoted price. Use the same unit convention for available size. Data stays in memory.</p>
    <pre>${executionHeader}
2026-01-05T12:00Z,eurusd,buy,10000,1,1.10,1.1001,1.1002,1.095,80,9000</pre>
    <textarea id="fills" aria-label="Paper fills">${esc(fillText)}</textarea>
    ${form('exposure',number('equity','Equity USD',10000,1,1e10,.01)+number('limit','Risk budget %',2,.01,100,.01)+number('warn','Spread limit bps',2,0,500,.1)+number('corr','Correlation limit',.8,.1,1,.01),'Analyse positions')}
    <div class="tools">${button('eraseFills','Clear')}</div></section><div id="exposureResult"></div>`
   const output=$('#exposureResult')
   let job=0
   const reset=()=>{job++;fillText=$('#fills').value;lastFills=[];output.replaceChildren()}
   $('#fills').oninput=reset
   $('#exposure').oninput=reset
   $('[data-act=eraseFills]').onclick=()=>{$('#fills').value='';reset()}
   $('#exposure').onsubmit=async e=>{
    e.preventDefault()
    const id=++job
    const opts=Object.fromEntries(new FormData(e.target))
    try{lastFills=auditFills(fillText)}catch(error){output.textContent=error.message;return}
    const rows=lastFills,book=portfolioRisk(rows,+opts.equity),missing=rows.filter(r=>r.unfilled>0)
    output.innerHTML=`<section><h2>Risk budget</h2>
     ${metrics([['Gross USD',fmt(book.gross)],['Risk to stops USD',fmt(book.risk)],['Risk / equity',pct(book.usage)],['Budget USD',fmt(opts.equity*opts.limit/100)]])}
     <p class="notice">${book.usage>opts.limit?'Over budget':'Within budget'} at the specified stop prices. Gaps, fees and simultaneous slippage can increase the loss.</p>
     ${table(['Asset','Net USD','Gross USD','Stop risk USD','Share of risk'],book.symbols.map(r=>[esc(r.k.toUpperCase()),signed(r.net,''),fmt(r.gross),fmt(r.risk),pct(100*r.risk/book.risk)]))}
     <h3>FX legs · USD equivalent</h3><p>Recognised FX pairs only. Each leg is valued at the supplied fill and conversion rate.</p>
     ${table(['Currency','Signed exposure USD'],book.currencies.map(([k,v])=>[k.toUpperCase(),signed(v,'')]))}</section>
     ${depthMap(rows)}<section><h2>Execution quality</h2><p>Spread is relative to the mid. Slippage is measured from the executable quote. Positive slippage cost means a worse fill. This is a snapshot of the imported records.</p>
     ${metrics([['Mean latency',fmt(mean(rows.map(t=>t.latency)),0)+' ms'],['Slippage USD',fmt(rows.reduce((s,t)=>s+t.slipCash,0))],['Wide quotes',rows.filter(t=>t.spread>opts.warn).length],['Size constrained',missing.length]])}
     ${table(['Asset','Side','Spread bps','Slippage bps','Slippage USD','Latency ms','Unfilled units'],rows.map(t=>[esc(t.symbol),t.side,fmt(t.spread)+(t.spread>opts.warn?' · wide':''),fmt(t.slippage),fmt(t.slipCash),fmt(t.latency,0),fmt(t.unfilled)]))}
     <p>Unfilled units assume a hard cap at the supplied available quantity. The risk budget above uses the full position.</p></section>
     <section><h2>Overlapping exposure</h2><p>Latest aligned hourly closes for supported symbols. Net position signs adjust the return correlation. A high positive result means the positions tended to move together. These observations may differ from the dates of imported fills.</p><div id="overlaps">Checking…</div></section>`
    const supported=book.symbols.filter(r=>Object.hasOwn(markets,r.k)&&r.net)
    const basket={}
    for(const r of supported){
      if(id!==job||!output.isConnected)return
      basket[r.k]=await load(r.k,'1h')
    }
    if(id!==job||!output.isConnected)return
    const comparisons=[]
    for(let i=0;i<supported.length;i++)for(const y of supported.slice(i+1)){
      const x=supported[i],{r,n}=corr(basket[x.k],basket[y.k])
      const overlap=r===null?null:r*Math.sign(x.net)*Math.sign(y.net)
      comparisons.push([esc(x.k),esc(y.k),n,fmt(overlap),overlap===null?'No estimate':overlap>=opts.corr?'Over limit':'Below limit'])
    }
    $('#overlaps').innerHTML=table(['First','Second','Pairs','Signed correlation','Review'],comparisons)
   }
 }
 function monthlySummary(target,rows,risk){
   const days=performance(rows,risk).days
   const months=performance(rows,risk).months
   const block=document.createElement('section')
   target.append(block)
   const sliced=dependencies(rows)
   block.innerHTML=`<h2>Journal Wrapped</h2>
   <p>Select an observed month or year. Only imported, filtered closes are included. Partial periods are never annualised.</p>
   ${choice('period','Period',Object.fromEntries([...new Set(months.flatMap(x=>[x.date.slice(0,4),x.date]))].map(x=>[x,x])),months.at(-1).date)}<div id="recap"></div>
   <h3>Trade dependency · entire filtered sample</h3><p>First 20 strategies. Compares summed R on shared active UTC days only. Correlation requires ten matched days and variation in both series.</p>
   ${table(['Strategy','Other','Days','Both lost','Correlation'],sliced.map(x=>[esc(x.a),esc(x.b),x.n,x.bothLost,fmt(x.correlation)]))}`
   const select=block.querySelector('select')
   select.onchange=()=>{
    const period=select.value
    const ts=rows.filter(t=>t.utc.startsWith(period)),ds=days.filter(t=>t.date.startsWith(period))
    const s=drawdowns(ts,risk)
    const lines=['Aureum Desk · Journal Wrapped · '+period,'Paper scenario · '+fmt(risk)+'% risk per trade','Observed closes '+ts[0].utc+' to '+ts.at(-1).utc,ts.length+' trades · '+ds.length+' active days','Net '+pct(s.net)+' · close drawdown '+pct(s.dd),'Longest losing streak '+s.longest,'On-plan trades '+ts.filter(t=>t.rule==='yes').length,'Only supplied observations. No annualisation.']
    const recap=block.querySelector('#recap')
    recap.innerHTML=`<section class="hero"><span class="tag">Journal Wrapped</span><h1>${period} · ${pct(s.net)}</h1>${lines.slice(1,7).map(t=>'<p>'+esc(t)+'</p>').join('')}</section>${plot(s.path)}
     <div class="tools">${button('reportDownload','Download summary')}</div>`
    recap.querySelector('button').onclick=()=>downloadFile('journal-'+period+'.txt','text/plain',lines.join('\n'))
   }
   select.onchange()
 }

 const boardData={strokes:[],pointer:0,background:null,caption:'',tone:'white',width:3}
 function board(){
   const s=boardData
   main.innerHTML=`<div class="row"><h1 class="grow">Studio whiteboard</h1>${button('showChart','Load selected chart')}${button('whiteBoard','Blank board')}</div>
   <section><p>Draw on the board or a snapshot of closed bars. Use Studio’s screen sharing to present it. Strokes stay in this tab and are never broadcast automatically.</p>
   <div class="tools">${choice('tone','Pen',{white:'Chalk',gold:'Gold',cyan:'Cyan',coral:'Coral'},s.tone)}
   ${choice('weight','Thickness',{2:'Fine',3:'Normal',6:'Bold',12:'Marker'},s.width)}
   ${button('undo','Undo')}${button('redo','Redo')}${button('saveBoard','Export PNG')}</div>
   <canvas id="pad" width="1440" height="780" aria-label="Drawing board"></canvas>
   <label>Drawing timeline<input id="timeline" type="range" min="0" max="0" value="0"></label><output id="progress"></output></section>`
   const pad=$('#pad'),g=pad.getContext('2d'),slider=$('#timeline')
   const tones={white:'#f8fafc',gold:'#efc280',cyan:'#67dcee',coral:'#ff8775'}
   let active=null
   function paint(){
    g.fillStyle='#111824';g.fillRect(0,0,1440,780)
    g.strokeStyle='#29313e';g.lineWidth=1
    for(let i=40;i<1440;i+=40){g.beginPath();g.moveTo(i,70);g.lineTo(i,780);g.stroke()}
    for(let i=80;i<780;i+=40){g.beginPath();g.moveTo(0,i);g.lineTo(1440,i);g.stroke()}
    g.fillStyle=tones.gold;g.font='500 26px system-ui'
    g.fillText('Aureum Desk   /   '+(s.caption||'Studio'),28,43)
    if(s.background){
      const bars=s.background,min=Math.min(...bars.map(t=>t.low)),max=Math.max(...bars.map(t=>t.high)),y=x=>710-570*(x-min)/(max-min||1)
      bars.forEach((bar,i)=>{
       const x=40+1250*i/bars.length
       g.strokeStyle=g.fillStyle=bar.close>=bar.open?'#6bd8b5':'#fd9388'
       g.lineWidth=2;g.beginPath();g.moveTo(x,y(bar.high));g.lineTo(x,y(bar.low));g.stroke()
       g.fillRect(x-5,y(Math.max(bar.open,bar.close)),10,Math.max(2,Math.abs(y(bar.open)-y(bar.close))))
      })
      g.font='20px system-ui';g.fillStyle=tones.white
      g.fillText(fmt(max,5),1300,145);g.fillText(fmt(min,5),1300,715)
    }
    for(const line of s.strokes.slice(0,s.pointer)){
      g.lineWidth=line.width;g.lineJoin='round';g.lineCap='round';g.strokeStyle=tones[line.tone]
      g.beginPath();g.moveTo(...line.pts[0])
      for(const pt of line.pts)g.lineTo(...pt)
      g.stroke()
    }
    slider.max=String(s.strokes.length);slider.value=String(s.pointer)
    $('#progress').textContent=(s.caption?s.caption+' · ':'')+s.pointer+' of '+s.strokes.length+' strokes'
   }
   const point=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)/r.width*1440,(e.clientY-r.top)/r.height*780]}
   pad.onpointerdown=e=>{
    if(active||e.button!==0||s.pointer>=500)return
    pad.setPointerCapture(e.pointerId)
    active={id:e.pointerId,width:s.width,tone:s.tone,pts:[point(e)]}
    s.strokes=s.strokes.slice(0,s.pointer);s.strokes.push(active);s.pointer++;paint()
   }
   pad.onpointermove=e=>{if(active&&active.id===e.pointerId&&active.pts.length<3000){active.pts.push(point(e));paint()}}
   pad.onlostpointercapture=()=>{active=null}
   slider.oninput=()=>{s.pointer=Number(slider.value);paint()}
   $('[name=tone]').onchange=e=>{s.tone=e.target.value}
   $('[name=weight]').onchange=e=>{s.width=+e.target.value}
   $('[data-act=undo]').onclick=()=>{s.pointer=Math.max(0,s.pointer-1);paint()}
   $('[data-act=redo]').onclick=()=>{s.pointer=Math.min(s.strokes.length,s.pointer+1);paint()}
   const replace=()=>!s.strokes.length||confirm('Clear the existing strokes?')
   $('[data-act=whiteBoard]').onclick=()=>{if(replace()){Object.assign(s,{strokes:[],pointer:0,background:null,caption:''});paint()}}
   $('[data-act=showChart]').onclick=async()=>{
    const k=state.symbol,t=state.tf,c=await load(k,t)
    if(!pad.isConnected)return
    if(!c.length){$('#progress').textContent='Chart unavailable.';return}
    if(!replace())return
    Object.assign(s,{strokes:[],pointer:0,background:c.slice(-90),caption:markets[k]+' · '+t+' · '+recent(c,t)})
    paint()
   }
   $('[data-act=saveBoard]').onclick=()=>{
    const a=document.createElement('a');a.download='aureum-whiteboard.png';a.href=pad.toDataURL();a.click()
   }
   paint()
 }
 let decisionDraft=null,afterImage=null
 function decision(){
  main.innerHTML=`<h1>Decision journal</h1><p>Manual paper snapshots in this tab only. Capture a plan before reviewing later candles. No account activity is recorded automatically.</p>
  <section><h2>Before entry</h2>${form('decision',menu()+choice('side','Hypothesis',{up:'Higher',down:'Lower'},'up')+number('confidence','Confidence %',60,0,100)+number('risk','Risk %',.55,.01,5,.01)+
    '<textarea aria-label="Paper plan" name="plan" required maxlength="1500" placeholder="Entry trigger, invalidation and exit plan"></textarea><label class="agree"><input name="consent" type="checkbox" required> Keep a local snapshot of this plan, closed candles, readings and upcoming event titles until reload.</label>','Capture plan')}
  <output id="captureStatus" role="status"></output></section>
  <div id="decisionList"></div>`
  const out=$('#decisionList')
  const view=()=>{
   if(!decisionDraft){out.replaceChildren();return}
   const d=decisionDraft
   const end=afterImage?.at(-1)
   const actual=end?end.close-d.before.at(-1).close:null
   const score=actual===null||!actual?null:(d.confidence/100-Number((actual>0)===(d.side==='up')))**2
   out.innerHTML=`<section><h2>${markets[d.symbol]} · ${d.tf}</h2><p>Captured ${esc(d.captured)} · ${d.side} · ${d.confidence}% confidence · ${d.risk}% paper risk</p><pre>${esc(d.plan)}</pre>
   <p>Last closed bar ${utc(d.before.at(-1).time)} UTC · ${d.regime} · RSI ${fmt(d.rsi)} · volatility ${pct(d.vol)}</p>
   <p>Calendar at capture · ${d.events.map(e=>utc(e.at)+' '+esc(e.title)).join(' / ')||'No upcoming high-impact readings available'}</p>
   <div class="grid"><div><h3>Before</h3>${candleView(d.before)}</div><div><h3>After ten closes</h3>${end?candleView([...d.before.slice(-40),...afterImage],40):'<p>Awaiting ten bars starting after capture. A partial candle at capture is excluded.</p>'}</div></div>
   ${end?`<p>Price difference ${signed(actual,'')} · Brier score ${fmt(score,4)}. Zero is perfect, one is the largest possible squared error on one forecast. Flat moves are omitted.</p>`:''}
   <div class="tools">${button('reviewDecision','Check outcome')}${button('beforeSvg','Before SVG')}${end?button('afterSvg','After SVG'):''}${button('saveDecision','Export record')}${button('clearDecision','Delete')}</div>
   <output id="afterStatus"></output></section>`
   const saveImage=(index,name)=>{
    const svg=out.querySelectorAll('svg')[index].cloneNode(true)
    svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
    svg.setAttribute('width','800');svg.setAttribute('height','215')
    svg.insertAdjacentHTML('afterbegin','<rect width="800" height="215" fill="#111824"/>')
    downloadFile('aureum-'+d.symbol+'-'+d.tf+'-'+name+'.svg','image/svg+xml',svg.outerHTML.replaceAll('var(--good)','#6bd8b5').replaceAll('var(--bad)','#fd9388').replaceAll('var(--accent)','#efc280'))
   }
   $('[data-act=beforeSvg]').onclick=()=>saveImage(0,'before')
   if(end)$('[data-act=afterSvg]').onclick=()=>saveImage(1,'after')
   $('[data-act=clearDecision]').onclick=()=>{decisionDraft=null;afterImage=null;$('#decision').reset();view()}
   $('[data-act=saveDecision]').onclick=()=>downloadFile('aureum-decision.json','application/json',JSON.stringify({...d,after:afterImage,score}))
   $('[data-act=reviewDecision]').onclick=async()=>{
    const {symbol:k,tf:t}=d
    cache.delete(k+t)
    const url='/md/bars?'+(['eth','btc'].includes(k)?'src=kraken&':'')+'sym='+k+'&tf='+t+'&from='+Math.ceil(Date.parse(d.captured)/1000)+'&to='+Math.floor(Date.now()/1000)
    const rows=bars((await feed(url))?.bars,steps[t]).filter(b=>b.time*1000>=Date.parse(d.captured))
    if(!out.isConnected||d!==decisionDraft)return
    if(rows.length<10){$('#afterStatus').textContent=rows.length+' of 10 later bars available.';return}
    afterImage=rows.slice(0,10);view()
   }
  }
  view()
  $('#decision').onsubmit=async e=>{
   e.preventDefault()
   if(decisionDraft&&!confirm('Replace the existing snapshot?'))return
   const form=e.target,v=Object.fromEntries(new FormData(form))
   const [c,cal]=await Promise.all([load(v.symbol,v.tf),feed('/cdata/macro/cache.json')])
   if(!form.isConnected)return
   const m=measure(c)
   if(!m){$('#captureStatus').textContent='Insufficient closed price history.';return}
   const now=Date.now()
   decisionDraft={...v,confidence:+v.confidence,risk:+v.risk,captured:new Date(now).toISOString(),before:c.slice(-50),regime:m.regime,vol:m.vol,rsi:m.rsi,
    events:cleanCal(cal).filter(e=>important(e)&&e.at*1000>now).slice(0,4).map(({at,title})=>({at,title}))}
   afterImage=null;form.reset();view()
  }
 }

 const stockSets={
  'Magnificent Seven':['AAPL','AMZN','GOOG','META','MSFT','NVDA','TSLA'],
  'Semiconductors and equipment':['NVDA','TSM','QCOM','LRCX','AMD','AVGO','INTC','ASML','MU'],
  'Software':['MSFT','ADBE','CRM','ORCL','INTU','SAP']
 }
 let stocks=new Map()
 function equityDesk(){
   main.innerHTML=`<h1>Equity monitor</h1><p>Historical daily closes from your files. Select one CSV per ticker, named like AAPL.csv. Files stay in this tab. The last row must represent a completed session. Use consistent adjustment conventions.</p>
   <section><pre>date,open,high,low,close,volume</pre><div class="tools"><label>Replace basket<input id="equities" type="file" accept=".csv" multiple></label>${button('clearEquity','Clear')}</div><output id="stockStatus" role="status"></output></section>
   <div id="stockReport"></div>`
   const dest=$('#stockReport'),status=$('#stockStatus'),input=$('#equities')
   let job=0
   $('[data-act=clearEquity]').onclick=()=>{job++;stocks.clear();input.value='';status.textContent='';draw()}
   input.onchange=async()=>{
    const ticket=++job,files=[...input.files]
    if(!files.length)return
    status.textContent='Reading files…'
    try{
     if(files.length>150||files.reduce((s,f)=>s+f.size,0)>64000000)throw Error('Choose up to 150 files and 64 MB in total.')
     const next=new Map()
     for(const file of files){
       const ticker=file.name.replace(/\.csv$/i,'').toUpperCase()
       if(!/^[A-Z][A-Z0-9.-]{0,11}$/.test(ticker)||next.has(ticker))throw Error('Use a unique ticker for each filename.')
       const lines=(await file.text()).trim().split(/\r?\n/)
       if(!input.isConnected||job!==ticket)return
       if(lines.shift()?.trim().toLowerCase()!=='date,open,high,low,close,volume')throw Error('Check the headings for '+ticker)
       const prices=new Map()
       for(const line of lines){
        const cols=line.split(','),date=cols[0],close=+cols[4]
        if(cols.length!==6||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>new Date().toISOString().slice(0,10)||prices.has(date)||!Number.isFinite(close)||close<=0)throw Error('Check close or date for '+ticker+' on '+date.slice(0,20))
        prices.set(date,close)
       }
       if(prices.size<2)throw Error('Need at least two closes for '+ticker)
       next.set(ticker,prices)
     }
     if(!dates(next).length)throw Error('No common trading dates. Check the files.')
     stocks=next;status.textContent='Loaded '+stocks.size+' instruments.';draw()
    }catch(e){if(job===ticket)status.textContent=e.message+' Previous basket retained.'}
   }
   function dates(m){return [...m.values().next().value.keys()].filter(d=>[...m.values()].every(x=>x.has(d))).sort()}
   function draw(){
    if(!stocks.size){dest.innerHTML='<p class="notice">Select daily files to compare returns, sector leadership and concentration.</p>';return}
    const calendar=dates(stocks),last=calendar.at(-1),list=[...stocks.keys()].sort()
    if(calendar.length<2){dest.textContent='Need two shared dates.';return}
    const change=(k,n)=>calendar.length<=n?null:100*(stocks.get(k).get(last)/stocks.get(k).get(calendar.at(-1-n))-1)
    const group=(keys,n)=>calendar.length<=n?null:mean(keys.filter(k=>stocks.has(k)).map(k=>change(k,n)))
    const sectors=Object.entries(stockSets)
    const coverage=sectors.map(([name,keys])=>{
      const present=keys.filter(k=>stocks.has(k)),absent=keys.filter(k=>!stocks.has(k))
      return `<section><h2>${name} · ${present.length}/${keys.length}</h2><p>Missing · ${absent.join(', ')||'None'}</p>${table(['Ticker','Close','1 session','5 sessions','20 sessions'],present.map(k=>[k,fmt(stocks.get(k).get(last)),...[1,5,20].map(n=>signed(change(k,n)))]))}</section>`
    }).join('')
    dest.innerHTML=`<section><h2>${list.length} stocks · ${last}</h2><p>${calendar.length} shared dates since ${calendar[0]}. Sessions count only common closes. Coverage reflects your files. Returns exclude any distributions absent from source prices.</p>
     ${metrics([['Advanced',list.filter(k=>change(k,1)>0).length],['Declined',list.filter(k=>change(k,1)<0).length],['Flat',list.filter(k=>change(k,1)===0).length]])}</section>
     <section><h2>Technology rotation</h2><p>Equal-weight price returns for loaded members only. A positive spread means semiconductor shares led software.</p>${table(['Sessions','Chips','Software','Spread'],[1,5,20,60].map(n=>{
       const a=group(sectors[1][1],n),b=group(sectors[2][1],n)
       return [n,signed(a),signed(b),signed(a===null||b===null?null:a-b,' pp')]
     }))}</section>${coverage}
     <section><h2>Paper index · contribution and concentration</h2><p>Set starting weights for the last common session. Blank uses equal weights. Custom weights must cover the entire basket and sum to 100%. This is a user-defined basket.</p>
     ${form('weights','<label>Weights in percent, one ticker per line<textarea name="weights" placeholder="AAPL,60&#10;MSFT,40"></textarea></label>','Calculate')}<div id="contributions"></div></section>`
    const f=$('#weights'),out=$('#contributions')
    f.onsubmit=e=>{
     e.preventDefault()
     const raw=f.elements.weights.value.trim(),w=new Map()
     if(raw)for(const row of raw.split(/\r?\n/)){
       const [symbol,v,...extra]=row.toUpperCase().split(',').map(s=>s.trim())
       if(extra.length||w.has(symbol)||!stocks.has(symbol)||!(+v>0&&+v<=100)){out.textContent='Check tickers and positive weights.';return}
       w.set(symbol,+v)
     }
     else for(const k of list)w.set(k,100/list.length)
     if(w.size!==list.length||Math.abs([...w.values()].reduce((s,v)=>s+v,0)-100)>.0001){out.textContent='Include every ticker once with weights totalling 100%.';return}
     const sorted=[...w].sort((a,b)=>b[1]-a[1]),hhi=sorted.reduce((s,[,v])=>s+(v/100)**2,0)
     const moves=sorted.map(([k,v])=>v*change(k,1)/100)
     out.innerHTML=metrics([['Paper return',signed(moves.reduce((a,b)=>a+b,0))],['Largest weight',pct(sorted[0][1])],['HHI (0–1)',fmt(hhi,4)],['Effective holdings',fmt(1/hhi)]])+table(['Ticker','Weight','Return','Contribution'],sorted.map(([k,v],i)=>[k,pct(v),signed(change(k,1)),signed(moves[i],' pp')]))
    }
    f.requestSubmit()
   }
   draw()
 }

 function community(){
  const titles={feedback:'Member feedback',survey:'Desk survey',cancellation:'Reasons for leaving',sentiment:'Market sentiment',benchmark:'Paper benchmark'}
  const instruments=Object.fromEntries(['xau','xag','nas100','spx500','eurusd','btc'].map(k=>[k,markets[k]]))
  main.innerHTML=`<h1>Member panel</h1><p>Participation is voluntary. Each submission replaces your previous response for that category and market. You can withdraw it below.</p>
   <section>${choice('topic','Response',titles,'feedback')}<div id="responseFields"></div><p id="responseStatus" role="status"></p></section>
   <div id="responses"></div>`
  const picker=$('[name=topic]'),fields=$('#responseFields'),status=$('#responseStatus'),out=$('#responses')
  let pending=false
  const refresh=async payload=>{
   if(pending)return
   pending=true;status.textContent='Checking responses…'
   const controls=main.querySelectorAll('button,select,input,textarea')
   controls.forEach(x=>x.disabled=true)
   try{
    const res=await fetch('/api/suite-response',{method:payload?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})})
    if(!res.ok)throw Error()
    const {mine,groups,inbox}=await res.json()
    if(!Array.isArray(mine)||!Array.isArray(groups))throw Error()
    if(!out.isConnected)return
    if(payload)fields.querySelector('form').reset()
    status.textContent=payload?(payload.action==='save'?'Response saved.':'Response withdrawn.'):'Up to date.'
    out.innerHTML=`<section><div class="row"><h2 class="grow">Your responses</h2>${button('syncResponses','Refresh')}</div>
     ${mine.length?table(['Category','Market','Response','Updated UTC',''],mine.map((r,i)=>[esc(titles[r.topic]),esc(instruments[r.market]||'—'),esc((r.topic==='survey'?r.score+'/5 · ':'')+(r.note||r.score)),utc(r.changed/1000),button('withdraw:'+i,'Withdraw')])):'<p>No submissions from this profile.</p>'}
     </section><section><h2>Community digest</h2><p>At least five accounts per group. Sentiment covers the latest 24 hours. Benchmarks use self-reported mean net R for the last 20 closed paper trades, submitted within seven days. Groups may cover different trading periods.</p>
     ${groups.length?table(['Market','Group','Members','Positive','Flat','Negative','Mean'],groups.map(g=>[esc(instruments[g.market]),esc(titles[g.topic]),g.n,g.positive,g.n-g.positive-g.negative,g.negative,signed(g.average,g.topic==='benchmark'?'R':'')])):'<p>No group has reached five active submissions.</p>'}</section>
     ${member.role==='owner'&&Array.isArray(inbox)?`<section id="ownerInbox"><h2>Owner inbox</h2><p>Latest 100 comments from the past 90 days. Account names are omitted.</p>
     ${table(['Category','Rating','Comment','Updated UTC'],inbox.map(r=>[esc(titles[r.topic]),r.topic==='survey'?fmt(r.score,0)+'/5':'—',esc(r.note),utc(r.changed/1000)]))}</section>`:''}`
    $('[data-act=syncResponses]').onclick=()=>refresh()
    mine.forEach(({topic,market},i)=>{out.querySelector('[data-act="withdraw:'+i+'"]').onclick=()=>refresh({action:'remove',topic,market})})
   }catch{
    status.textContent='Unable to confirm responses. Refresh before resubmitting.'
    out.innerHTML=button('syncResponses','Refresh')
    out.querySelector('button').onclick=()=>refresh()
   }finally{pending=false;controls.forEach(x=>x.disabled=false)}
  }
  picker.onchange=()=>{
   const topic=picker.value,group=['benchmark','sentiment'].includes(topic)
   const prompts={feedback:'What would improve the desk?',survey:'Which feature most influenced your rating?',cancellation:'Why would you leave? Feedback only. This does not cancel anything.'}
   const input=group?choice('market','Instrument',instruments,'xau')+(topic==='sentiment'?choice('score','View for the next 24 hours',{'-1':'Lower',0:'Flat',1:'Higher'},0):number('score','Mean net R · last 20 paper closes',0,-100,100,.001)):
    (topic==='survey'?choice('score','How useful was the desk this week?',{1:'1 · Poor',2:'2',3:'3',4:'4',5:'5 · Excellent'},3):'')+'<label>'+prompts[topic]+'<textarea name="note" required maxlength="600"></textarea></label>'
   fields.innerHTML=`<p>${group?'Members see totals without account names. Small groups may still be identifiable.':'The owner can read these comments. Omit personal and financial details.'} Responses are linked to your account in storage until replaced or withdrawn.</p>${form('respond',input+'<label class="agree"><input required type="checkbox" name="consent">I agree to save and share this response as described.</label>','Submit response')}`
   $('#respond').onsubmit=e=>{
    e.preventDefault()
    const v=Object.fromEntries(new FormData(e.target))
    if(!group&&!v.note.trim()){status.textContent='Add a comment first.';return}
    refresh({action:'save',topic,consent:v.consent==='on',market:v.market||'',score:+(v.score||0),note:v.note||''})
   }
  }
  picker.onchange();refresh()
 }

 function circles(){
  const owner=member.role==='owner'
  main.innerHTML=`<h1>Private circles</h1><p>Named contributions are visible to the circle and desk owners. Use paper examples and omit personal details. Refresh to see updates.</p>
   <div id="roomList"></div><p role="status" id="roomStatus"></p><div id="circle"></div>`
  const list=$('#roomList'),area=$('#circle'),status=$('#roomStatus')
  let pending=false,current=null
  async function send(action,fields={}){
    if(pending)return
    pending=true;status.textContent='Checking workspace…'
    try{
     const res=await fetch('/api/suite-circle',{method:action?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000),...(action?{headers:{'Content-Type':'application/json'},body:JSON.stringify({id:current?.id,revision:current?.revision,action,...fields})}:{})})
     const data=await res.json()
     if(!area.isConnected)return
     if(!res.ok)throw Error(data.error||'Workspace unavailable')
     status.textContent=''
     if(Array.isArray(data.rooms))renderList(data.rooms)
     else if(data.id)renderRoom(data)
     else throw Error('Workspace unavailable')
    }catch(error){status.textContent=error.message}
    finally{pending=false}
  }
  function bind(id,fn){
    const f=$('#'+id)
    if(f)f.onsubmit=e=>{e.preventDefault();fn(Object.fromEntries(new FormData(f)))}
  }
  function renderList(rooms){
    current=null
    area.replaceChildren()
    list.innerHTML=`<div class="tools">${rooms.map((r,i)=>button('room:'+i,r.title)).join('')||'<p>No circles assigned.</p>'}${button('reloadRooms','Refresh list')}</div>
     ${owner?`<details><summary>Create a private circle</summary><p>Enter verified member handles, separated by commas. Membership is fixed. Owners can delete the circle and its posts.</p>
     ${form('createRoom','<label>Circle title<input required maxlength="60" name="title"></label><label>Member handles<input required name="members" maxlength="500"></label>','Create circle')}</details>`:''}`
    rooms.forEach((room,i)=>$('[data-act="room:'+i+'"]').onclick=()=>send('read',{id:room.id}))
    $('[data-act=reloadRooms]').onclick=()=>send()
    bind('createRoom',v=>send('create',{title:v.title,members:v.members.toLowerCase().split(',').map(s=>s.trim())}))
  }
  function renderRoom(r){
    current=r
    const reputation=new Map()
    r.posts.forEach(p=>reputation.set(p.by,(reputation.get(p.by)||0)+p.count))
    const q=r.round,closed=q&&Date.now()>=q.deadline
    const scores=q?.settled?q.picks.map(p=>[p.by,p.prob,(p.prob/100-Number(q.outcome))**2]).sort((a,b)=>a[2]-b[2]):[]
    const results=q?.settled?`<p>Owner result · ${q.outcome?'Yes':'No'} · ${esc(q.source)}. Lowest squared error wins.</p>${table(['Member','Probability','Brier score'],scores.map(([u,p,s])=>[esc(u),pct(p),fmt(s,4)]))}`:''
    area.innerHTML=`<section><div class="row"><h2 class="grow">${esc(r.title)}</h2>${button('roomReload','Refresh circle')}${owner?button('roomDelete','Delete circle'):''}</div>
    <p>${r.members.map(esc).join(' · ')} · revision ${r.revision}</p>
    <h3>Team whiteboard</h3><p>${r.board?'Last shared by '+esc(r.board.by)+' · '+utc(r.board.at/1000)+' UTC':'No board shared.'} Open a copy to annotate it. Sharing replaces the group copy with the current Whiteboard tab, including any price snapshot.</p>
    <div class="tools">${button('page:16','Whiteboard')}${r.board?button('copyBoard','Open shared copy'):''}${button('publishBoard','Share current board')}${r.board&&owner?button('removeBoard','Remove board'):''}</div></section>
    <section><h2>Forecast competition</h2><p>Named paper forecasts. Enter the probability of a Yes outcome before the deadline. The owner records the result manually. Other entries stay hidden until settlement.</p>
    ${q?`<h3>${esc(q.question)}</h3><p>Deadline ${utc(q.deadline/1000)} UTC</p>${results}`:''}
    ${q&&!q.settled&&!closed?form('predict',number('prob','Probability of Yes %',q.picks[0]?.prob??50,0,100),q.picks.length?'Update forecast':'Enter forecast'):''}
    ${q&&!q.settled&&closed?owner?form('settle',choice('outcome','Outcome',{yes:'Yes',no:'No'},'yes')+'<label>Source and observation<input name="source" required maxlength="180"></label>','Settle round'):'<p>Waiting for the owner to settle.</p>':''}
    ${owner&&(!q||q.settled)?form('round','<label>Yes/no question with reference and observation time<input name="question" required maxlength="180"></label><label>Deadline UTC<input type="datetime-local" name="deadline" required></label>',q?'Replace finished round':'Start round'):''}</section>
    <section><h2>Research and mentorship</h2><p>Ask a mentor or leave a review. Include the member handle and topic in your response. Helpful marks count once per other member per current post.</p>
    ${form('roomPost',choice('category','Type',{'Research':'Research','Mentor question':'Mentor question','Review':'Review'},'Research')+'<label>Message<textarea required maxlength="800" name="note"></textarea></label>','Post to circle')}
    ${r.posts.map((p,i)=>`<article><small>${esc(p.category)} · ${esc(p.by)} · ${utc(p.at/1000)} UTC</small><pre>${esc(p.note)}</pre>${p.by!==member.u?button('helpful:'+i,(p.voted?'Undo helpful':'Helpful')+' · '+p.count):''}${owner||member.u===p.by?button('removePost:'+i,'Remove'):''}</article>`).join('')}
    <h3>Circle reputation</h3>${table(['Contributor','Helpful marks'],[...reputation].sort((a,b)=>b[1]-a[1]).map(([u,n])=>[esc(u),n]))}</section>`
    const on=(id,fn)=>{const el=area.querySelector('[data-act="'+id+'"]');if(el)el.onclick=fn}
    on('roomReload',()=>send('read'))
    on('roomDelete',()=>{if(confirm('Delete this circle including its posts, round and board?'))send('delete')})
    on('copyBoard',()=>{
      if(boardData.strokes.length&&!confirm('Replace the local drawing with this shared copy?'))return
      Object.assign(boardData,{strokes:r.board.strokes,pointer:r.board.strokes.length,background:r.board.background,caption:r.board.caption})
      navigate(16)
    })
    on('removeBoard',()=>{if(confirm('Remove the shared copy?'))send('board',{board:null})})
    on('publishBoard',()=>{
      const {strokes,pointer,caption,background}=boardData
      if(!pointer&&!background){status.textContent='Draw or load a chart first.';return}
      if(!confirm('Replace the shared board in '+r.title+' with your current whiteboard?'))return
      const board={caption,background,strokes:strokes.slice(0,pointer).map(s=>({tone:s.tone,width:s.width,pts:s.pts.map(pair=>pair.map(Math.round))}))}
      if(JSON.stringify(board).length>110000||pointer>200){status.textContent='Board too large. Move the timeline back and try again.';return}
      send('board',{board})
    })
    bind('roomPost',v=>send('post',v))
    bind('predict',v=>send('predict',{prob:+v.prob}))
    bind('settle',v=>{if(confirm('Publish the final result to this circle?'))send('settle',{source:v.source,outcome:v.outcome==='yes'})})
    bind('round',v=>{if(!q||confirm('Replace the previous results?'))send('round',{question:v.question,deadline:Date.parse(v.deadline+'Z')})})
    r.posts.forEach((p,i)=>{
      on('helpful:'+i,()=>send('helpful',{post:p.id}))
      on('removePost:'+i,()=>{if(confirm('Remove this contribution?'))send('remove',{post:p.id})})
    })
  }
  send()
 }

 function studyDesk(){
   const enabled=['owner','fred','macro'].includes(member.u)||member.perms?.ai===true
   main.innerHTML=`<h1>Study room</h1><p>Review closed candles and nearby events. AI commentary may be wrong. Check original sources before drawing conclusions.</p>
    <section><h2>Why markets moved</h2>${form('reason',menu(),'Find nearby events')}<p>Uses the most recent closed candle. If enabled for your account, the free assistant may summarise public events and the candle move. Timing cannot establish causation.</p><div id="nearby"></div></section>
    ${enabled?`<section><h2>Study memory</h2><p>Optional learning preferences for this browser profile. No automatic chat history. Omit personal details. Saved text is included only when you choose it in a preview.</p>
    ${form('remember','<label>Learning goals<textarea maxlength="350" name="goals">'+esc(state.goals||'')+'</textarea></label>','Save locally')}${button('forgetGoals','Forget goals')}<output id="rememberStatus"></output></section>
    <section><h2>AI study tools</h2>${form('prepareStudy',choice('mode','Activity',{tutor:'AI tutor',debate:'Debate a hypothesis',weekly:'Weekly paper review',sentiment:'Headline sentiment'},'tutor')+
    '<label>Question or hypothesis for tutor and debate<textarea maxlength="1200" name="question"></textarea></label><label class="agree"><input type="checkbox" name="goals">Include saved goals</label>','Prepare preview')}
    <div id="studyPreview"></div><output role="status" id="answer"></output></section>`:'<p>AI study features are disabled for this account.</p>'}`
   const ask=async body=>{
    const r=await fetch('/api/ai-tools',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(45000),body:JSON.stringify(body)})
    const data=await r.json()
    if(!r.ok||data.ok===false)throw Error(data.error||'Assistant unavailable.')
    return data
   }
   const nearby=$('#nearby')
   let job=0
   $('#reason').onsubmit=async e=>{
    e.preventDefault()
    const token=++job,{symbol:k,tf}=Object.fromEntries(new FormData(e.target))
    nearby.textContent='Reading closed prices…'
    const bar=(await load(k,tf)).at(-1)
    if(!nearby.isConnected||job!==token)return
    if(!bar){nearby.innerHTML=empty;return}
    const pct=100*(bar.close/bar.open-1)
    try{
     const r=await ask({do:'why',k,label:markets[k],from:bar.time,to:bar.time+steps[tf],pct})
     if(token!==job)return
     nearby.innerHTML=`<p>${markets[k]} · ${utc(bar.time)} UTC · ${signed(pct)}</p><p>${esc(r.text||'No model explanation available.')}</p>`+
      (r.items?.length?table(['UTC','Event or headline'],r.items.map(x=>[utc(x.t),esc(x.text)])):'<p>No related observations found in the feed window.</p>')
    }catch(err){if(token===job)nearby.textContent=err.message}
   }
   if(!enabled)return
   const preview=$('#studyPreview'),answer=$('#answer')
   let revision=0
   const reset=()=>{revision++;preview.replaceChildren();answer.textContent=''}
   $('#remember').onsubmit=e=>{
     e.preventDefault();reset();state.goals=e.target.elements.goals.value.trim();save();$('#rememberStatus').textContent='Updated for this profile.'
   }
   $('[data-act=forgetGoals]').onclick=()=>{reset();delete state.goals;save();$('#remember textarea').value='';$('#rememberStatus').textContent='Goals removed.'}
   $('#prepareStudy').oninput=reset
   $('#prepareStudy').onsubmit=async e=>{
    e.preventDefault();reset()
    const {mode,question,goals}=Object.fromEntries(new FormData(e.target)),token=revision
    let context=question.trim()
    if(mode==='weekly'){
      if(!ledger.length){answer.textContent='Import closed paper trades in Journal first.';return}
      const end=new Date(ledger.at(-1).time)
      end.setUTCHours(0,0,0,0)
      end.setUTCDate(end.getUTCDate()+7-(end.getUTCDay()+6)%7)
      const rows=ledger.filter(t=>t.time>=end.getTime()-7*86400000&&t.time<end.getTime())
      context=`Most recent observed Monday–Sunday UTC week, possibly partial. Imported paper trades from ${rows[0].utc} to ${rows.at(-1).utc}. Count ${rows.length}. Winners ${rows.filter(t=>t.r>0).length}. Net R ${fmt(rows.reduce((a,t)=>a+t.r,0))}. Rule exceptions ${rows.filter(t=>t.rule==='no').length}.`
    }else if(mode==='sentiment'){
      const news=await feed('/cdata/macro/market-news.json')
      if(revision!==token||!preview.isConnected)return
      const now=Date.now()/1000
      const headlines=Object.values(news?.markets||{}).flat().filter(n=>typeof n?.title==='string'&&timeOf(n.at)>now-36*3600&&timeOf(n.at)<=now).sort((a,b)=>timeOf(b.at)-timeOf(a.at))
      if(!headlines.length){answer.textContent='No recent headlines to analyse.';return}
      context=markets[state.symbol]+' · desk headlines within 36 hours, newest first\n'+[...new Set(headlines.map(h=>h.title))].slice(0,8).map((t,i)=>(i+1)+'. '+t.slice(0,260)).join('\n')
    }
    if(!context){answer.textContent='Enter a question or hypothesis.';return}
    if(goals&&state.goals)context+='\nStudy preferences · '+state.goals
    preview.innerHTML=`<h3>Request preview</h3><pre>${esc(context)}</pre><p>Send this text for the selected activity to the existing free desk model on Cloudflare. Uses one daily question.</p>${button('sendStudy','Send preview to AI')}`
    preview.querySelector('button').onclick=async ev=>{
     ev.target.disabled=true;answer.textContent='Waiting for the desk model…'
     try{
      const data=await ask({do:'study',mode,context,consent:true})
      if(token===revision)answer.textContent=data.text||'No answer available.'
     }catch(err){if(token===revision)answer.textContent=err.message}
    }
   }
 }

 let settingsVersion=0
 const activityBadge=document.createElement('button')
 activityBadge.hidden=true
 activityBadge.onclick=()=>navigate(23)
 $('header').insertBefore(activityBadge,search)
 async function deskRequest(path,payload){
  const res=await fetch(path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})})
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Unavailable')
  return data
 }
 function showBadge(data){
  if(!data.rules||!Array.isArray(data.logins)||data.rules.version<settingsVersion)return
  settingsVersion=data.rules.version
  const unseen=data.logins.filter(x=>x.id>(state.reviewedLogin||0)).length
  const message=[unseen?unseen+' unreviewed sign-ins':'',data.rules.notice].filter(Boolean).join(' · ')
  activityBadge.hidden=!message
  activityBadge.textContent=unseen?'● '+unseen:'Info'
  activityBadge.title=message
  activityBadge.setAttribute('aria-label',message||'Activity')
 }
 async function activity(payload){
   const dest=document.createElement('div')
   main.replaceChildren(dest)
   dest.innerHTML='<h1>Account activity</h1><p role="status">Reading sign-ins…</p>'
   let data
   try{
    data=await deskRequest('/api/suite-ops?detail=1',payload)
    if(!Array.isArray(data.logins)||!data.rules)throw Error('Activity unavailable')
   }catch(err){
    dest.innerHTML='<h1>Account activity</h1><p class="notice">'+esc(err.message)+'</p>'+button('refresh','Refresh')+button('lockNow','Lock by signing out')
    dest.querySelector('[data-act=lockNow]').onclick=lockSession
    return
   }
   if(!dest.isConnected)return
   showBadge(data)
   const {rules,logins,audit}=data
   const unseen=logins.filter(l=>l.id>(state.reviewedLogin||0))
   const changes=[]
   for(let i=0;i<logins.length-1;i++){
     const a=logins[i],b=logins[i+1]
     for(const k of new Set([...Object.keys(a.access),...Object.keys(b.access)]))if(a.access[k]!==b.access[k])changes.push([utc(a.stamp/1000),esc(k),esc(b.access[k]??'Default'),esc(a.access[k]??'Default')])
   }
   dest.innerHTML=`<div class="row"><h1 class="grow">Account activity</h1>${button('refresh','Refresh')}${button('lockNow','Lock by signing out')}</div>
    <p>Locking signs out this browser and clears unsaved work on this page.</p>
    ${rules.notice?'<p class="notice">'+esc(rules.notice)+'</p>':''}
    <section><h2>Sign-in notifications</h2><p>${unseen.length} unreviewed successful sign-ins on this profile. If you do not recognise one, contact the desk owner.</p>
     ${unseen.length?button('reviewLogins','Mark reviewed on this browser'):''}
     <p>Up to 30 successful password and passkey sign-ins recorded since activity logging began. Service interruptions can leave gaps.</p>
     ${table(['UTC','Method','Role'],logins.map(l=>[utc(l.stamp/1000),esc(l.method),esc(l.access.role)]))}
     <h3>Permission history</h3><p>Changes observed between recorded sign-ins. Dates show when a difference was first observed. Overrides may differ from effective access.</p>
     ${changes.length?table(['Observed UTC','Setting','Earlier','Later'],changes):'<p>No differences observed.</p>'}</section>
    <section><h2>Registered passkey devices</h2><p>Passkeys can sync across devices. Removing one prevents future sign-in with that credential. Existing sessions remain open.</p>
     ${button('listDevices','Load devices')}<div id="devices"></div></section>
    ${member.role==='owner'&&Array.isArray(audit)?`<section><h2>Maintenance centre</h2><p>Pausing a service suspends reading and writing for everyone, including owners. A notice appears under Activity. Leaving the notice blank clears it.</p>
      ${form('ops',choice('community','Member panel',{1:'Available',0:'Paused'},+rules.community)+choice('circles','Private circles',{1:'Available',0:'Paused'},+rules.circles)+'<label>Notice<textarea name="notice" maxlength="240">'+esc(rules.notice)+'</textarea></label>','Apply changes')}
      <h3>Maintenance audit log</h3><p>Latest 100 control updates.</p>${table(['UTC','Owner','Member panel','Circles','Notice'],audit.map(a=>[utc(a.stamp/1000),esc(a.who),a.community?'On':'Off',a.circles?'On':'Off',esc(a.notice)]))}</section>`:''}`
   $('[data-act=lockNow]').onclick=lockSession
   if(unseen.length)$('[data-act=reviewLogins]').onclick=()=>{state.reviewedLogin=logins[0].id;save();activity()}
   ownerAnalytics(dest)
   clearRecovery=recoveryPanel(dest)
   const devices=$('#devices')
   const update=async body=>{
    devices.textContent='Checking devices…'
    try{
     const d=await deskRequest('/api/passkey',body)
     if(!Array.isArray(d.passkeys))throw Error('Devices unavailable.')
     devices.innerHTML=d.passkeys.length?table(['Device','Registered','Last used','Actions'],d.passkeys.map((p,i)=>[esc(p.name),esc(p.at?.slice(0,10)),esc(p.used?.slice(0,10)||'—'),button('renameKey:'+i,'Rename')+button('removeKey:'+i,'Remove')])):'<p>No registered devices.</p>'
     d.passkeys.forEach(({id,name},i)=>{
      devices.querySelector('[data-act="renameKey:'+i+'"]').onclick=()=>{
       const label=prompt('Device label',name)?.trim()
       if(label)update({op:'rename',name:label,id})
      }
      devices.querySelector('[data-act="removeKey:'+i+'"]').onclick=()=>{
       if(confirm('Remove '+name+'? Confirm you have another way to sign in.'))update({op:'remove',id})
      }
     })
    }catch(err){devices.textContent=err.message}
   }
   $('[data-act=listDevices]').onclick=()=>update()
   if($('#ops'))$('#ops').onsubmit=e=>{
     e.preventDefault()
     const v=Object.fromEntries(new FormData(e.target))
     if(confirm('Apply these controls for all members?'))activity({version:rules.version,community:v.community==='1',circles:v.circles==='1',notice:v.notice})
   }
 }
 function regionMap(rows,key,title){
   const max=Math.max(...rows.map(t=>t.visitors))
   const pins=rows.map(({region,lat,lon,visitors})=>`<circle cx="${(lon+180)*2}" cy="${(90-lat)*2}" r="${3+16*Math.sqrt(visitors/max)}" fill="#ecc481" stroke="#fff" opacity=".8"><title>${esc(region)} · ${visitors}</title></circle>`).join('')
   return `<h3>${title}</h3><p>Regional centres on a latitude and longitude grid. Larger markers indicate higher counts. Counts can overlap visually near borders.</p>
    <svg role="img" aria-label="Regional visitor counts" viewBox="-20 -20 760 400" width="100%">
    <defs><pattern id="coord-${key}" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#364059"/></pattern></defs>
    <rect width="720" height="360" fill="#111925"/><rect width="720" height="360" fill="url(#coord-${key})"/><path data-land fill="none" stroke="#65839a" stroke-width="2.3" stroke-linecap="round" opacity=".65"/>
    <path d="M360 0V360 M0 180H720" stroke="#9ba6bc" stroke-dasharray="3 5"/>${pins}
    <g fill="currentColor" text-anchor="middle" font-size="12"><text x="360" y="-4">90° N</text><text x="360" y="376">90° S</text><text x="20" y="376">180° W</text><text x="700" y="376">180° E</text></g></svg>
   `
 }
 function drawLand(out){
   const land=out.querySelector('[data-land]')
   if(land)fetch('/welcome/earth.json',{credentials:'omit'}).then(r=>r.ok?r.json():null).then(points=>{
    if(!land.isConnected||!Array.isArray(points)||points.length%2||!points.every(Number.isFinite))return
    const dots=[]
    for(let i=0;i<points.length;i+=2)dots.push('M'+((points[i]+180)*2).toFixed(1)+' '+((90-points[i+1])*2).toFixed(1)+'h.1')
    land.setAttribute('d',dots.join(''))
   }).catch(()=>{}) // The coordinate grid and table work offline.
 }
 function liveAnalytics(dest){
  const box=document.createElement('section')
  box.id='liveAnalytics'
  box.innerHTML='<h2>Live desk analytics</h2><div data-online class="metrics" role="status"></div><p>Visible desk and login tabs seen in the last 90 seconds, including guests. One person can have multiple tabs. Updates every 15 seconds.</p><p>Private desk and sign-in pages only · Last 30 UTC days · Updates every minute while visible</p>'+button('updateMetrics','Refresh now')+'<p role="status">Loading reports…</p><div data-live></div>'
  dest.append(box)
  const status=box.querySelector('p[role=status]'),reports=box.querySelector('[data-live]'),refresh=box.querySelector('button')
  // Rounded country centres adapted from Google Public Data (CC BY 4.0), with additional approximate territory centres.
  // https://developers.google.com/public-data/docs/canonical/countries_csv
  const centres={"AD":[42.55,1.6],"AE":[23.42,53.85],"AF":[33.94,67.71],"AG":[17.06,-61.8],"AI":[18.22,-63.07],"AL":[41.15,20.17],"AM":[40.07,45.04],"AN":[12.23,-69.06],"AO":[-11.2,17.87],"AQ":[-75.25,-0.07],"AR":[-38.42,-63.62],"AS":[-14.27,-170.13],"AT":[47.52,14.55],"AU":[-25.27,133.78],"AW":[12.52,-69.97],"AZ":[40.14,47.58],"BA":[43.92,17.68],"BB":[13.19,-59.54],"BD":[23.68,90.36],"BE":[50.5,4.47],"BF":[12.24,-1.56],"BG":[42.73,25.49],"BH":[25.93,50.64],"BI":[-3.37,29.92],"BJ":[9.31,2.32],"BM":[32.32,-64.76],"BN":[4.54,114.73],"BO":[-16.29,-63.59],"BR":[-14.24,-51.93],"BS":[25.03,-77.4],"BT":[27.51,90.43],"BV":[-54.42,3.41],"BW":[-22.33,24.68],"BY":[53.71,27.95],"BZ":[17.19,-88.5],"CA":[56.13,-106.35],"CC":[-12.16,96.87],"CD":[-4.04,21.76],"CF":[6.61,20.94],"CG":[-0.23,15.83],"CH":[46.82,8.23],"CI":[7.54,-5.55],"CK":[-21.24,-159.78],"CL":[-35.68,-71.54],"CM":[7.37,12.35],"CN":[35.86,104.2],"CO":[4.57,-74.3],"CR":[9.75,-83.75],"CU":[21.52,-77.78],"CV":[16.0,-24.01],"CX":[-10.45,105.69],"CY":[35.13,33.43],"CZ":[49.82,15.47],"DE":[51.17,10.45],"DJ":[11.83,42.59],"DK":[56.26,9.5],"DM":[15.41,-61.37],"DO":[18.74,-70.16],"DZ":[28.03,1.66],"EC":[-1.83,-78.18],"EE":[58.6,25.01],"EG":[26.82,30.8],"EH":[24.22,-12.89],"ER":[15.18,39.78],"ES":[40.46,-3.75],"ET":[9.14,40.49],"FI":[61.92,25.75],"FJ":[-16.58,179.41],"FK":[-51.8,-59.52],"FM":[7.43,150.55],"FO":[61.89,-6.91],"FR":[46.23,2.21],"GA":[-0.8,11.61],"GB":[55.38,-3.44],"GD":[12.26,-61.6],"GE":[42.32,43.36],"GF":[3.93,-53.13],"GG":[49.47,-2.59],"GH":[7.95,-1.02],"GI":[36.14,-5.35],"GL":[71.71,-42.6],"GM":[13.44,-15.31],"GN":[9.95,-9.7],"GP":[17.0,-62.07],"GQ":[1.65,10.27],"GR":[39.07,21.82],"GS":[-54.43,-36.59],"GT":[15.78,-90.23],"GU":[13.44,144.79],"GW":[11.8,-15.18],"GY":[4.86,-58.93],"GZ":[31.35,34.31],"HK":[22.4,114.11],"HM":[-53.08,73.5],"HN":[15.2,-86.24],"HR":[45.1,15.2],"HT":[18.97,-72.29],"HU":[47.16,19.5],"ID":[-0.79,113.92],"IE":[53.41,-8.24],"IL":[31.05,34.85],"IM":[54.24,-4.55],"IN":[20.59,78.96],"IO":[-6.34,71.88],"IQ":[33.22,43.68],"IR":[32.43,53.69],"IS":[64.96,-19.02],"IT":[41.87,12.57],"JE":[49.21,-2.13],"JM":[18.11,-77.3],"JO":[30.59,36.24],"JP":[36.2,138.25],"KE":[-0.02,37.91],"KG":[41.2,74.77],"KH":[12.57,104.99],"KI":[-3.37,-168.73],"KM":[-11.88,43.87],"KN":[17.36,-62.78],"KP":[40.34,127.51],"KR":[35.91,127.77],"KW":[29.31,47.48],"KY":[19.51,-80.57],"KZ":[48.02,66.92],"LA":[19.86,102.5],"LB":[33.85,35.86],"LC":[13.91,-60.98],"LI":[47.17,9.56],"LK":[7.87,80.77],"LR":[6.43,-9.43],"LS":[-29.61,28.23],"LT":[55.17,23.88],"LU":[49.82,6.13],"LV":[56.88,24.6],"LY":[26.34,17.23],"MA":[31.79,-7.09],"MC":[43.75,7.41],"MD":[47.41,28.37],"ME":[42.71,19.37],"MG":[-18.77,46.87],"MH":[7.13,171.18],"MK":[41.61,21.75],"ML":[17.57,-4.0],"MM":[21.91,95.96],"MN":[46.86,103.85],"MO":[22.2,113.54],"MP":[17.33,145.38],"MQ":[14.64,-61.02],"MR":[21.01,-10.94],"MS":[16.74,-62.19],"MT":[35.94,14.38],"MU":[-20.35,57.55],"MV":[3.2,73.22],"MW":[-13.25,34.3],"MX":[23.63,-102.55],"MY":[4.21,101.98],"MZ":[-18.67,35.53],"NA":[-22.96,18.49],"NC":[-20.9,165.62],"NE":[17.61,8.08],"NF":[-29.04,167.95],"NG":[9.08,8.68],"NI":[12.87,-85.21],"NL":[52.13,5.29],"NO":[60.47,8.47],"NP":[28.39,84.12],"NR":[-0.52,166.93],"NU":[-19.05,-169.87],"NZ":[-40.9,174.89],"OM":[21.51,55.92],"PA":[8.54,-80.78],"PE":[-9.19,-75.02],"PF":[-17.68,-149.41],"PG":[-6.31,143.96],"PH":[12.88,121.77],"PK":[30.38,69.35],"PL":[51.92,19.15],"PM":[46.94,-56.27],"PN":[-24.7,-127.44],"PR":[18.22,-66.59],"PS":[31.95,35.23],"PT":[39.4,-8.22],"PW":[7.51,134.58],"PY":[-23.44,-58.44],"QA":[25.35,51.18],"RE":[-21.12,55.54],"RO":[45.94,24.97],"RS":[44.02,21.01],"RU":[61.52,105.32],"RW":[-1.94,29.87],"SA":[23.89,45.08],"SB":[-9.65,160.16],"SC":[-4.68,55.49],"SD":[12.86,30.22],"SE":[60.13,18.64],"SG":[1.35,103.82],"SH":[-24.14,-10.03],"SI":[46.15,15.0],"SJ":[77.55,23.67],"SK":[48.67,19.7],"SL":[8.46,-11.78],"SM":[43.94,12.46],"SN":[14.5,-14.45],"SO":[5.15,46.2],"SR":[3.92,-56.03],"ST":[0.19,6.61],"SV":[13.79,-88.9],"SY":[34.8,39.0],"SZ":[-26.52,31.47],"TC":[21.69,-71.8],"TD":[15.45,18.73],"TF":[-49.28,69.35],"TG":[8.62,0.82],"TH":[15.87,100.99],"TJ":[38.86,71.28],"TK":[-8.97,-171.86],"TL":[-8.87,125.73],"TM":[38.97,59.56],"TN":[33.89,9.54],"TO":[-21.18,-175.2],"TR":[38.96,35.24],"TT":[10.69,-61.22],"TV":[-7.11,177.65],"TW":[23.7,120.96],"TZ":[-6.37,34.89],"UA":[48.38,31.17],"UG":[1.37,32.29],"US":[37.09,-95.71],"UY":[-32.52,-55.77],"UZ":[41.38,64.59],"VA":[41.9,12.45],"VC":[12.98,-61.29],"VE":[6.42,-66.59],"VG":[18.42,-64.64],"VI":[18.34,-64.9],"VN":[14.06,108.28],"VU":[-15.38,166.96],"WF":[-13.77,-177.16],"WS":[-13.76,-172.1],"XK":[42.6,20.9],"YE":[15.55,48.52],"YT":[-12.83,45.17],"ZA":[-30.56,22.94],"ZM":[-13.13,27.85],"ZW":[-19.02,29.15],"AX":[60.2,20],"BQ":[12.2,-68.3],"BL":[17.9,-62.8],"CW":[12.2,-69],"MF":[18.08,-63.06],"SS":[7,30],"SX":[18.04,-63.07],"UM":[19.3,166.6]}
  const names=new Intl.DisplayNames(['en'],{type:'region'})
  const online=box.querySelector('[data-online]')
  let polling=false
  async function updateOnline(){
   if(!box.isConnected||!dlg.open||document.hidden||polling)return
   polling=true
   try{
    const {active}=await deskRequest('/api/suite-ops?online=1')
    if(!Number.isSafeInteger(active)||active<0)throw Error()
    online.innerHTML=metric('Online now · active tabs',active)
   }catch{online.textContent='Online count unavailable.'}
   finally{polling=false}
  }
  const unavailable='<p>Data unavailable. Try refreshing.</p>'
  const ratio=(n,d)=>d?pct(100*n/d):'—'
  async function update(){
   if(!box.isConnected||!dlg.open||document.hidden||refresh.disabled)return
   refresh.disabled=true
   try{
    const {now,since,visits,funnel,members}=await deskRequest('/api/suite-ops?analytics=1')
    if(!box.isConnected||!dlg.open)return
    const rows=(visits?.regions||[]).filter(r=>Object.hasOwn(centres,r.region)).map(r=>{
     const [lat,lon]=centres[r.region],region=esc(names.of(r.region))
     return {region,lat,lon,visitors:r.hits}
    })
    let html='<h3>Private entry visits</h3>'
    if(!visits)html+=unavailable
    else{
     html+=metrics([['Page visits',visits.total],['Mapped countries',rows.length],['Unmapped visits',visits.total-rows.reduce((n,r)=>n+r.visitors,0)]])
     html+='<p>Repeat loads count. Countries below ten visits, unknown locations and earlier continent-only visits stay in the total. Map markers show approximate country centres.</p>'
     if(rows.length)html+=regionMap(rows,'live','Visitor map by country')+table(['Country','Visits'],rows.map(r=>[r.region,r.visitors]))
     else html+='<p>No mapped country has reached ten recorded visits yet.</p>'
    }
    html+='<h3>Sign-up conversion funnel</h3><p>Requests started in this period, including repeat applications. Later confirmations and approvals update the original group.</p>'
    html+=funnel?metrics([['Requests',funnel.requests],['Email confirmed',funnel.verified],['Approved',funnel.approved],['Confirmed / requested',ratio(funnel.verified,funnel.requests)],['Approved / confirmed',ratio(funnel.approved,funnel.verified)],['Approved / requested',ratio(funnel.approved,funnel.requests)]]):unavailable
    html+='<h3>Memberships and subscriptions</h3><p>Current enabled member accounts, excluding the owner. Roles indicate access only.</p>'
    html+=members?metrics([['Member accounts',members.viewers+members.reviewers],['Viewers',members.viewers],['Reviewers',members.reviewers]]):unavailable
    html+='<p>Paid plans are closed. Paid subscriber counts, cancellations and recurring revenue are unavailable without billing records.</p>'
    reports.innerHTML=html
    drawLand(reports)
    status.textContent='Window begins '+utc(since/1000).slice(0,10)+' · Updated '+utc(now/1000)+' UTC'
   }catch{reports.replaceChildren();status.textContent='Live reports unavailable. Refresh to retry.'}
   finally{refresh.disabled=false}
  }
  function refreshAll(){updateOnline();update()}
  refresh.onclick=refreshAll
  refreshAll()
  const pulseTimer=setInterval(()=>{if(!box.isConnected||!dlg.open)stopOnline();else updateOnline()},15000)
  function stopOnline(){
   clearInterval(pulseTimer)
   document.removeEventListener('visibilitychange',refreshAll)
   dlg.removeEventListener('close',stopOnline)
  }
  document.addEventListener('visibilitychange',refreshAll)
  dlg.addEventListener('close',stopOnline)
  const timer=setInterval(()=>{if(!box.isConnected||!dlg.open)clearInterval(timer);else update()},60000)
  dlg.addEventListener('close',()=>clearInterval(timer),{once:true})
 }
 function ownerAnalytics(dest){
  if(member.role!=='owner')return
  liveAnalytics(dest)
  const geo='region,latitude,longitude,visitors'
  const flow='visitors,registered,activated'
  const subs='starting,added,lost,ending,mrr_usd'
  const headers={all:geo+',registered,activated,'+subs,map:geo,funnel:flow,subscriptions:subs}
  const box=document.createElement('section')
  box.innerHTML=`<details id="manualAnalytics"><summary>Optional CSV reports</summary><p>Choose one report or combine all three. Files stay in this tab. Use one reporting period and aggregate counts only. Exclude identifiers, IP addresses and device locations.</p>
   <label>Report<select id="ownerMode"><option value="all">All reports by region</option><option value="map">Visitor map</option><option value="funnel">Conversion funnel</option><option value="subscriptions">Subscriptions</option></select></label>
   <p id="ownerHint"></p><pre id="ownerHeader"></pre>
   <p id="ownerEmpty" role="status"></p>
   <button type="button" data-act="ownerTemplate">Download CSV template</button>
   <label>Open CSV<input type="file" id="ownerFile" accept=".csv,text/csv"></label>
   ${form('ownerStats','<label>Period and source<input name="period" required maxlength="100"></label><label>Aggregates<textarea name="csv" required maxlength="45000"></textarea></label>','Review aggregates')}
   ${button('eraseAnalytics','Clear report')}<div id="metricsReport" role="status"></div></details>`
  dest.append(box)
  const f=$('#ownerStats'),out=$('#metricsReport'),mode=$('#ownerMode'),file=$('#ownerFile')
  const empty=$('#ownerEmpty')
  const notices={
   all:'No reports loaded. Import combined regional counts or choose a single report. Imported figures stay separate from live counts.',
   map:'No visitor locations loaded. Import regional counts to draw the map.',
   funnel:'No conversion data loaded. Import counts from one visitor cohort to calculate conversion rates.',
   subscriptions:'No subscription records loaded. Paid plans are closed. Subscription totals and revenue are unavailable until you import a report.'
  }
  $('[data-act=ownerTemplate]').onclick=()=>downloadFile('aureum-'+mode.value+'.csv','text/csv',headers[mode.value]+'\r\n')
  function resetResult(){
   out.replaceChildren()
   empty.hidden=false
   empty.textContent=notices[mode.value]
  }
  let revision=0
  function clear(){
   revision++;f.reset();file.value='';resetResult()
   $('#ownerHeader').textContent=headers[mode.value]
   $('#ownerHint').textContent=[
    ['map','all'].includes(mode.value)?'Use one row per distinct region, with a region centre and at least ten visitors.':'Use one row for the whole period.',
    mode.value==='all'||mode.value==='funnel'?'Count unique visitors, registrations from those visitors and activations from those registrations.':'',
    mode.value==='all'||mode.value==='subscriptions'?'Opening subscriptions plus additions minus losses must equal closing subscriptions. Enter closing monthly recurring revenue in USD. This does not change billing.':''
   ].join(' ')
  }
  mode.onchange=clear
  $('[data-act=eraseAnalytics]').onclick=clear
  clear()
  f.oninput=e=>{resetResult();if(e.target===f.elements.csv){revision++;file.value=''}}
  file.onchange=async()=>{
   const selected=file.files[0],id=++revision
   if(!selected)return
   f.elements.csv.value='';resetResult()
   try{
    if(selected.size>180000)throw Error()
    const text=await selected.text()
    if(id!==revision||!file.isConnected)return
    if(text.length>45000||text.split(/\r?\n/,1)[0]!==headers[mode.value])throw Error()
    f.elements.csv.value=text
   }catch{if(id===revision)out.textContent='Check the CSV header and size. Use up to 45,000 characters.'}
  }
  f.onsubmit=e=>{
   e.preventDefault()
   resetResult()
   const {period,csv}=Object.fromEntries(new FormData(f)),lines=csv.trim().split(/\r?\n/),seen=new Set()
   const map=mode.value==='all'||mode.value==='map',funnel=mode.value==='all'||mode.value==='funnel',billing=mode.value==='all'||mode.value==='subscriptions'
   const header=headers[mode.value],keys=header.split(',')
   if(lines.shift()!==header||!lines.length||lines.length>(map?250:1)||!period.trim()){out.textContent='Provide a source, period, exact header and '+(map?'1–250 regional rows.':'one totals row.');return}
   const rows=[]
   for(const [i,line] of lines.entries()){
    const cells=line.split(',').map(s=>s.trim())
    const data=Object.fromEntries(keys.map((key,j)=>[key,key==='region'?cells[j]:Number(cells[j])]))
    const {region,latitude:lat,longitude:lon,visitors,registered,activated,starting:start,added,lost,ending:end,mrr_usd:mrr}=data
    const invalid=cells.length!==keys.length||cells.some((v,j)=>{
     if(keys[j]==='region')return !v||v.length>50||seen.has(v.toUpperCase())
     if(['latitude','longitude'].includes(keys[j]))return !/^-?\d+(?:\.\d+)?$/.test(v)
     if(keys[j]==='mrr_usd')return !/^\d+(?:\.\d{1,2})?$/.test(v)||Number(v)>1e12
     return !/^\d+$/.test(v)||Number(v)>1e9
    })
    if(invalid||(map&&(Math.abs(lat)>90||Math.abs(lon)>180||visitors<10))||(funnel&&(registered>visitors||activated>registered))||(billing&&(start+added-lost!==end||(!end&&mrr>0)))){
     out.textContent=map?'Check regional row '+(i+2)+' for invalid coordinates, duplicates, small groups or inconsistent totals.':'Check the counts and totals for this period.';return
    }
    if(map)seen.add(region.toUpperCase())
    rows.push({region,lat,lon,visitors,registered,activated,start,added,lost,end,mrr})
   }
   const total=key=>rows.reduce((s,t)=>s+t[key],0)
   const rate=(a,b)=>total(b)?pct(total(a)/total(b)*100):'—'
   let html=`<h3>${esc(period)}</h3>`
   if(map){
    html+=regionMap(rows,'import','Visitor map')
    html+=`    ${mode.value==='map'?table(['Region','Visitors'],rows.map(r=>[esc(r.region),r.visitors])):''}`
   }
   if(funnel)html+=`<h3>Conversion funnel</h3>${metrics([['Visitors',total('visitors')],['Registrations',total('registered')],['Activated',total('activated')],['Registered / visitors',rate('registered','visitors')],['Activated / registered',rate('activated','registered')],['Activated / visitors',rate('activated','visitors')]])}`
   if(billing)html+=`<h3>Subscriptions</h3>${metrics([['Opening',total('start')],['New',total('added')],['Lost',total('lost')],['Ending',total('end')],['Net change',total('end')-total('start')],['MRR USD',fmt(total('mrr'))]])}`
   if(mode.value==='all')html+=`${table(['Region','Visitors','Registered','Activated','Subscriptions','MRR USD'],rows.map(r=>[esc(r.region),r.visitors,r.registered,r.activated,r.end,fmt(r.mrr)]))}`
   empty.hidden=true
   out.innerHTML=html
   drawLand(out)
  }
 }

 function recoveryPanel(dest){
   const section=document.createElement('section')
   dest.append(section)
   section.innerHTML=`<h2>One-time recovery codes</h2>
   <p>Generate eight codes valid for 180 days. This replaces any remaining codes. Keep them private and offline. To use one, enter your handle and a single code in the password field at login. Changing the password invalidates the set.</p>
   <form id="recoverySet" class="tools" autocomplete="off">
    <label>Current password<input type="password" required name="current" autocomplete="current-password" maxlength="200"></label>
    <button class="primary" type="submit" value="generate">Replace codes</button><button type="submit" value="revoke">Revoke all</button>
   </form><div role="status" id="codeStatus"></div>`
   const f=section.querySelector('form'),area=section.querySelector('#codeStatus')
   let generation=0
   function clear(){
     generation++;f.reset();area.replaceChildren()
   }
   const cancel=()=>{
     clear()
     dlg.removeEventListener('close',cancel)
     document.removeEventListener('visibilitychange',hidden)
     observer.disconnect()
   }
   const hidden=()=>{if(document.hidden)clear()}
   const observer=new MutationObserver(()=>{if(!section.isConnected)cancel()})
   observer.observe(main,{childList:true})
   document.addEventListener('visibilitychange',hidden)
   dlg.addEventListener('close',cancel)
   f.onsubmit=async e=>{
    e.preventDefault();e.stopPropagation()
    const manage=e.submitter?.value
    if(!manage||!confirm(manage==='generate'?'Replace all existing recovery codes?':'Revoke all recovery codes?'))return
    const password=f.elements.current.value
    clear()
    const ticket=generation
    for(const b of f.querySelectorAll('button'))b.disabled=true
    try{
     const result=await deskRequest('/api/login',{manage,id:member.u,password})
     if(!section.isConnected||ticket!==generation||!dlg.open||document.hidden)return
     if(!Array.isArray(result.codes))throw Error()
     if(manage==='revoke'){area.textContent='Codes revoked.';return}
     area.innerHTML='<p>Shown once. This view clears in two minutes or when you leave.</p><pre></pre>'+button('hideCodes','Hide now')
     area.querySelector('pre').textContent=result.codes.join('\n')
     area.querySelector('button').onclick=clear
     setTimeout(()=>{if(ticket===generation)clear()},120000)
    }catch{if(ticket===generation)area.textContent='Change unconfirmed. Verify your password and try again.'}
    finally{for(const b of f.querySelectorAll('button'))b.disabled=false}
   }
   return clear
 }
 let clearRecovery=()=>{}

 async function lockSession(){
   if(!confirm('Sign out and clear unsaved work on this page?'))return
   endCapture(true);clearFilm();closeQuote();cancelSpeech()
   try{
    const r=await deskRequest('/api/logout',{})
    if(!r.ok)throw Error()
   }catch{alert('Sign-out could not be confirmed. Your session may still be active.');return}
   try{localStorage.removeItem('ms-acct');localStorage.removeItem('ms-guest');sessionStorage.removeItem('ms-own-pw');window.msForgetCt?.()}catch{}
   location.replace('/?signout=1')
 }

 async function black(fresh){
   const names=state.watch.slice(0,8),tf=state.tf,data={}
   if(!names.length){main.innerHTML='<p class="notice">Add markets in Radar to begin.</p>'+button('page:1','Choose markets');return}
   for(let i=0;i<names.length;i+=3){
     await Promise.all(names.slice(i,i+3).map(async k=>data[k]=await load(k,tf)))
     if(!fresh())return
   }
   const available=names.filter(k=>data[k].length>=60)
   if(!available.length){main.innerHTML=empty+button('page:1','Edit watchlist');return}
   main.innerHTML=`<div id="black"><div class="row"><h1 class="grow">Aureum Black</h1>${button('page:1','Radar')}${button('refresh','Refresh')}</div>
    <p>${tf} · first eight watchlist markets with up to 500 closed bars each. No live execution. ${names.filter(k=>!available.includes(k)).map(k=>markets[k]+' unavailable.').join(' ')}</p>
    <div class="tools">${choice('focus','Replay clock',Object.fromEntries(available.map(k=>[k,markets[k]])),available[0])}
    ${button('earlier','Previous')}${button('runClock','Play')}${button('later','Next')}${button('latest','Last close')}</div>
    <label>Time Machine<input type="range" min="51" id="asof"></label><output id="asofLabel"></output>
    <div id="blackViews"></div>
    <section><h2>Paper shadow</h2><p>Replay the current Strategy Lab rule and a shadow variant on the same focus bars. Both start flat after 50 bars. Open positions are marked as exits at the replay boundary. Advancing recalculates those marks. Costs and risk follow the tested rule.</p>
    <div class="tools">${number('shadowTarget','Shadow target R',3,1,8,.5)}${number('shadowStop','Shadow ATR stop',1,.1,10,.1)}</div><div id="shadowStats"></div></section>
    <section><h2>Financial globe</h2><p>Rotate the grid to compare financial centres. Points represent selected market proxies and their last closed move at the replay clock. Centre labels indicate geographic references only.</p>
    <label>Central longitude<input id="spin" type="range" min="-180" max="180" value="0"></label><div class="grid" id="globe"></div></section></div>`
   const frame=$('#asof'),focus=$('[name=focus]'),run=$('[data-act=runClock]'),spin=$('#spin')
   const p={...strategy}
   let timer=null,cutoff,views
   function stop(){clearInterval(timer);timer=null;run.textContent='Play'}
   function shadow(){
     const inputs=[$('[name=shadowStop]'),$('[name=shadowTarget]')]
     const panel=$('#shadowStats')
     if(inputs.some(el=>!el.checkValidity())||p.fast>=p.slow){panel.textContent='Check the rule parameters.';return}
     const [stop,target]=inputs.map(el=>+el.value)
     const rows=[p,{...p,stop,target}].map((rule,i)=>{
      const trades=replay(views[focus.value],rule,50)
      const r=drawdowns(trades,rule.risk)
      return [i?'Shadow':'Base',rule.stop,rule.target,trades.length,trades.length?signed(r.net):'—',trades.length?pct(r.dd):'—',trades.length?trades.at(-1).reason:'—']
     })
     panel.innerHTML=`<p>EMA ${p.fast} / ${p.slow} · ${p.fee} bp · ${pct(p.risk)} risk · close-based DD</p>${table(['Rule','ATR','Target R','Trades','Net','DD','Last exit'],rows)}`
   }
   function globe(){
    const cities=[['New York',41,-74,'nas100'],['Chicago',42,-88,'spx500'],['London',51,0,'uk100'],['Frankfurt',50,9,'de40'],['Tokyo',36,140,'usdjpy'],['Sydney',-34,151,'audusd'],['Toronto',44,-79,'usdcad']]
    const rad=Math.PI/180
    const points=cities.filter(c=>views[c[3]]?.length>1)
    const grid=Array.from({length:11},(_,i)=>(i+1)*15-90).map(deg=>`<ellipse cx="160" cy="160" rx="${145*Math.abs(Math.sin(deg*rad))}" ry="145"/><path d="M${160-145*Math.cos(deg*rad)},${160-145*Math.sin(deg*rad)}h${290*Math.cos(deg*rad)}"/>`).join('')
    const pins=points.map(([,lat,lon,k],i)=>{
     const x=(lon-Number(spin.value))*rad
     if(Math.cos(x)<0)return ''
     const a=views[k],up=a.at(-1).close>=a.at(-2).close
     return `<g transform="translate(${160+145*Math.cos(lat*rad)*Math.sin(x)} ${160-145*Math.sin(lat*rad)})"><circle r="7" fill="${up?'#8be2bc':'#ff9b94'}"/><text text-anchor="middle" y="3" font-size="9" fill="#121315">${i+1}</text></g>`
    }).join('')
    $('#globe').innerHTML=`<svg role="img" aria-label="Market centre globe" width="100%" viewBox="0 0 320 320"><circle cx="160" cy="160" r="145" stroke="#847657" fill="#101620"/><g stroke="#857656" opacity=".34" fill="none">${grid}</g>${pins}</svg>`+(points.length?table(['Centre','Proxy','Move'],points.map(([name,,,k],i)=>{
      const a=views[k]
      return [(i+1)+' · '+name,markets[k],signed(100*(a.at(-1).close/a.at(-2).close-1))]
    })):'<p>Add a regional index or FX pair in Radar.</p>')
   }
   function paint(){
    if(!frame.isConnected||!fresh()){stop();return}
    const k=focus.value,t=steps[tf]
    cutoff=data[k][+frame.value-1].time+t
    views=Object.fromEntries(available.map(sym=>[sym,data[sym].filter(b=>b.time+t<=cutoff)]))
    $('#asofLabel').textContent=utc(cutoff)+' UTC · '+frame.value+' / '+frame.max+' focus bars'
    const cards=available.map(sym=>{
      const c=views[sym],m=measure(c)
      return `<section><h2>${markets[sym]}</h2>${m?`<p>${fmt(m.last.close,5)} · ${signed(m.change)} · ${m.regime}</p>${candleView(c.slice(-45))}<small>Closed ${utc(m.last.time+t)} UTC · RSI ${fmt(m.rsi,1)}</small>`:'<p>Waiting for 51 closed bars.</p>'}</section>`
    }).join('')
    const history=ledger.filter(x=>x.time<=cutoff*1000)
    $('#blackViews').innerHTML=`<div class="grid">${cards}</div><section><h2>Journal at this time</h2>${history.length?table(['UTC','Market','Result'],history.slice(-5).reverse().map(t=>[esc(t.utc),esc(t.symbol),signed(t.r,'R')])):'<p>No imported trades closed by this time.</p>'}</section>`
    shadow();globe()
    if(frame.value===frame.max)stop()
   }
   function reset(){stop();frame.max=data[focus.value].length;frame.value=frame.max;paint()}
   focus.onchange=reset;frame.oninput=paint;spin.oninput=globe
   $('[name=shadowStop]').oninput=$('[name=shadowTarget]').oninput=shadow
   $('[data-act=earlier]').onclick=()=>{stop();frame.stepDown();paint()}
   $('[data-act=later]').onclick=()=>{stop();frame.stepUp();paint()}
   $('[data-act=latest]').onclick=reset
   run.onclick=()=>{
    if(timer){stop();return}
    if(frame.value===frame.max)frame.value=51
    paint();run.textContent='Pause'
    timer=setInterval(()=>{if(!fresh()||document.hidden||!frame.isConnected){stop();return}frame.stepUp();paint()},1000)
   }
   reset()
 }

 function compareLedger(panel){
  panel.insertAdjacentHTML('beforeend',`<section><h2>Live versus backtest</h2><p>Journal imports above represent observed fills or forward paper results. Paste backtest closes below using the same CSV format and net cost assumptions. Only common calendar months, symbols and strategies are paired. Counts may differ. No broker connection.</p>
   ${form('backtestLedger',choice('source','Observed sample',{paper:'Forward paper',live:'Recorded live fills'},'paper')+'<label>Backtest CSV<textarea required name="simulation"></textarea></label>','Compare histories')}<div id="differences"></div></section>`)
  const f=$('#backtestLedger'),dest=$('#differences')
  f.oninput=()=>dest.replaceChildren()
  f.onsubmit=e=>{
   e.preventDefault()
   try{
    const v=Object.fromEntries(new FormData(f)),sim=reviewLedger(v.simulation)
    const key=t=>[t.utc.slice(0,7),t.symbol,t.strategy].join(' · ')
    const obs=groups(ledger,key,t=>t.r),ref=new Map(groups(sim,key,t=>t.r).map(x=>[x.name,x]))
    const shared=obs.filter(x=>ref.has(x.name))
    dest.innerHTML=`<p>${obs.length-shared.length} observed groups and ${ref.size-shared.length} backtest groups excluded. Partial periods may differ. Uses all imported rows before journal filters.</p>`+
     (shared.length?table(['Month · Symbol · Strategy',v.source==='live'?'Live trades':'Paper trades','Test trades','Observed mean','Test mean','Gap'],shared.map(g=>{
      const t=ref.get(g.name)
      return [esc(g.name),g.n,t.n,signed(g.avg,'R'),signed(t.avg,'R'),signed(g.avg-t.avg,'R')]
     })):'<p>No common groups. Check dates, symbols and strategy labels.</p>')
   }catch(error){dest.textContent=error.message}
  }
 }

 const filespec={
  earnings:['Earnings terminal','date,ticker,actual_eps,expected_eps,prior_close,first_close','Enter comparable EPS figures and the last close before and first close after each release.'],
  etf:['ETF flows and rotation','date,fund,net_flow_usd','Use signed daily net creations in USD. Changes in fund value include price effects and cannot substitute for net flows.'],
  gold:['Gold ETF holdings','date,fund,tonnes','Enter reported physical tonnes for each fund.'],
  reserves:['Central bank purchases','date,bank,net_tonnes','Use reported net transactions for matching periods. Reserve valuation changes are excluded.'],
  liquidity:['Global liquidity','date,bank,assets_local_millions,usd_per_local','Enter aligned central bank total assets in millions and matching USD conversion rates. The sum covers only supplied banks.'],
  futures:['Futures curves','date,root,expiry,settlement','Use matching instruments, units and settlement dates. Expiry is YYYY-MM-DD.'],
  options:['Options positioning','date,root,expiry,strike,call_oi,put_oi','Use a consistent open interest unit across strikes. Fractional amounts are accepted. Holdings do not reveal dealer direction.'],
  shanghai:['Shanghai premium','date,fix,shanghai_cny_gram,usd_cny,spot_usd_oz','Use matched times and purity, or describe any timing proxy in the source. Enter CNY per USD and USD per troy ounce.'],
  breadth:['Nasdaq breadth','date,ticker,prior_close,close','Supply all members of your chosen Nasdaq universe for each observation. Only submitted rows are counted.']
 }
 let marketPack={}
 const publicSources={
  earnings:['Alpha Vantage','https://www.alphavantage.co/documentation/'],
  etf:['Farside Investors','https://farside.co.uk/BTC/'],
  reserves:['World Gold Council','https://www.gold.org/goldhub/gold-focus/2026/12/central-bank-gold-buying-marches-october'],
  gold:['SPDR Gold Trust','https://www.spdrgoldshares.com/usa/gld/'],
  liquidity:['Federal Reserve economic data','https://fred.stlouisfed.org/series/WALCL'],
  options:['Deribit','https://docs.deribit.com/articles/options-data-collection-best-practices'],
  futures:['Deribit','https://docs.deribit.com/'],
  shanghai:['Shanghai Gold Exchange','https://en.sge.com.cn/data_BenchmarkPrice'],
  breadth:['Stock Analysis','https://stockanalysis.com/list/nasdaq-100-stocks/']
 }
 function references(){
  main.innerHTML=`<h1>Research inputs</h1><p>Paste existing records for analysis in this tab. The desk cannot confirm coverage, adjustments or publication times. No sample values are used to fill gaps.</p>
   <section><h2>Local data pack</h2><p>Load an Aureum JSON pack to switch between dated observations. Data stays in this tab until cleared or reloaded. These snapshots do not update automatically.</p>
    <div class="tools"><label>Open pack<input type="file" id="marketPack" accept=".json"></label>${button('forgetPack','Clear pack')}</div><output id="packStatus" role="status"></output></section>
   <section>${choice('sourceType','Dataset',Object.fromEntries(Object.entries(filespec).map(([k,v])=>[k,v[0]])),'earnings')}
   <p id="fileNote"></p><p id="sourceLink"></p><pre id="fileHeader"></pre>
   ${form('dataset','<label>Source or edition<input name="source" required maxlength="120"></label><label>Plain CSV · dates in YYYY-MM-DD<textarea required name="rows" maxlength="400000"></textarea></label>','Run analysis')}
   ${button('resetDataset','Clear records')}<div id="findings" role="status"></div></section>
   <section><h2>Central bank statement comparison</h2><p>Paste two editions from the same bank. Sentence differences are literal after whitespace and case normalization. Changed wording appears under both removed and added.</p>
   ${form('statements',['Earlier','Later'].map((label,i)=>'<label>'+label+' date<input required name="date'+i+'" type="date"></label><label>'+label+' statement<textarea required maxlength="30000" name="text'+i+'"></textarea></label>').join(''),'Compare wording')}
   ${button('clearStatements','Clear statements')}<div id="wording"></div></section>`
  const picker=$('[name=sourceType]'),out=$('#findings'),formEl=$('#dataset')
  const reset=()=>{
    out.replaceChildren()
    const [,head,hint]=filespec[picker.value]
    $('#fileHeader').textContent=head;$('#fileNote').textContent=hint
    formEl.elements.rows.placeholder=head
    const [label,url]=publicSources[picker.value]
    $('#sourceLink').innerHTML='<a href="'+url+'" target="_blank" rel="noopener noreferrer">Source reference · '+label+' ↗</a>'
  }
  const packInput=$('#marketPack'),packStatus=$('#packStatus')
  function switchDataset(){
    formEl.reset();reset()
    const record=marketPack[picker.value]
    if(!record)return
    formEl.elements.source.value=record.source
    formEl.elements.rows.value=record.rows
    formEl.requestSubmit()
  }
  picker.onchange=switchDataset;formEl.oninput=()=>out.replaceChildren();reset()
  packInput.onchange=async()=>{
   const file=packInput.files[0]
   if(!file)return
   try{
    if(file.size>4000000)throw Error()
    const data=JSON.parse(await file.text())
    if(!packInput.isConnected||file!==packInput.files[0])return
    if(!data||Array.isArray(data)||!Object.keys(data).length)throw Error()
    for(const [key,v] of Object.entries(data)){
     if(!Object.hasOwn(filespec,key)||typeof v?.source!=='string'||!v.source.trim()||v.source.length>120||typeof v.rows!=='string'||v.rows.length>400000||v.rows.split(/\r?\n/,1)[0]!==filespec[key][1])throw Error()
    }
    marketPack=data
    picker.value=Object.keys(data)[0]
    packStatus.textContent=Object.keys(data).length+' datasets loaded. Each selection is validated before display.'
    switchDataset()
   }catch{packStatus.textContent='Check the file format, source and CSV headings. No changes made.'}
  }
  $('[data-act=forgetPack]').onclick=()=>{marketPack={};packInput.value='';formEl.reset();reset();packStatus.textContent='Pack cleared.'}
  if(Object.keys(marketPack).length){packStatus.textContent=Object.keys(marketPack).length+' datasets available.';queueMicrotask(()=>{if(packInput.isConnected)switchDataset()})}
  $('[data-act=resetDataset]').onclick=()=>{formEl.reset();reset()}
  formEl.onsubmit=e=>{
   e.preventDefault()
   const key=picker.value,[name,header]=filespec[key],v=Object.fromEntries(new FormData(formEl))
   const date=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
   try{
    const lines=v.rows.trim().split(/\r?\n/),n=header.split(',').length,seen=new Set(),curve=['futures','options'].includes(key)
    if(lines.shift()!==header||!v.source.trim()||!lines.length||lines.length>3000)throw Error('Include a source, exact headings and 1–3,000 rows.')
    const records=lines.map((line,i)=>{
     const cols=line.split(',').map(s=>s.trim()),[d,k,expiry]=cols
     const nums=cols.slice(curve?3:2).map(Number)
     const id=JSON.stringify(key==='options'?[...cols.slice(0,3),String(nums[0])]:cols.slice(0,curve?3:2)).toUpperCase()
     const bad=key==='options'?nums[0]<=0||nums.slice(1).some(x=>x<0):key==='gold'?nums[0]<0:key==='earnings'?nums.slice(2).some(x=>x<=0):['shanghai','liquidity','breadth'].includes(key)&&nums.some(x=>x<=0)
     if(cols.length!==n||!date(d)||d>new Date().toISOString().slice(0,10)||!k||k.length>45||cols.includes('')||seen.has(id)||nums.some(x=>!Number.isFinite(x)||Math.abs(x)>1e16)||bad||curve&&(!date(expiry)||expiry<d))throw Error('Check row '+(i+2)+' for invalid units, dates or duplicates.')
     seen.add(id)
     return {d,k:k.toUpperCase(),expiry,nums}
    }).sort((a,b)=>a.d.localeCompare(b.d)||a.k.localeCompare(b.k)||(curve?a.expiry.localeCompare(b.expiry):0)||a.nums[0]-b.nums[0])
    out.innerHTML=`<h3>${name}</h3><p>${esc(v.source)} · ${records.length} rows · ${records[0].d} to ${records.at(-1).d} · imported</p>`+datasetReport(key,records)
   }catch(error){out.textContent=error.message}
  }
  const f=$('#statements'),dest=$('#wording')
  f.oninput=()=>dest.replaceChildren()
  $('[data-act=clearStatements]').onclick=()=>{f.reset();dest.replaceChildren()}
  f.onsubmit=e=>{
   e.preventDefault()
   const {date0,date1,text0,text1}=Object.fromEntries(new FormData(f))
   if(date0>=date1||!text0.trim()||!text1.trim()){dest.textContent='Supply text and two dates in chronological order.';return}
   const parse=s=>new Map(s.trim().split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean).map(x=>[x.toLowerCase(),x]))
   const a=parse(text0),b=parse(text1)
   const diff=(x,y)=>[...x].filter(([key])=>!y.has(key)).map(([,s])=>'<p>'+esc(s)+'</p>').join('')||'<p>None</p>'
   dest.innerHTML=`<div class="grid"><div><h3>Removed · ${esc(date0)}</h3>${diff(a,b)}</div><div><h3>Added · ${esc(date1)}</h3>${diff(b,a)}</div></div>`
  }
 }
 function datasetReport(key,records){
  const buckets=new Map()
  for(const r of records){
   const id=r.d+(['futures','options'].includes(key)?' · '+r.k:'')+(key==='options'?' · '+r.expiry:'')
   if(!buckets.has(id))buckets.set(id,[])
   buckets.get(id).push(r)
  }
  const sum=(rows,fn)=>rows.reduce((s,r)=>s+fn(r.nums),0)
  const grouped=(head,fn)=>table(head,[...buckets].map(([d,rs])=>[esc(d),...fn(rs)]))
  const detail=(head,fn)=>table(['Date','Series',...head],records.map(r=>[r.d,esc(r.k),...fn(r.nums)]))
  if(key==='earnings')return '<p>EPS surprise in currency units. Close-to-close impact can include unrelated news.</p>'+detail(['EPS','Consensus','Surprise','Move'],([a,b,c,d])=>[fmt(a),fmt(b),signed(a-b,''),signed(100*(d/c-1))])
  if(key==='breadth')return grouped(['Date','Loaded','Advances','Declines','Unchanged','Net advances'],rs=>{
    const a=rs.filter(r=>r.nums[1]>r.nums[0]).length,b=rs.filter(r=>r.nums[1]<r.nums[0]).length
    return [rs.length,a,b,rs.length-a-b,a-b]
  })
  if(key==='shanghai')return detail(['Converted USD/oz','Spot USD/oz','Premium USD','Premium %'],([a,b,c])=>[fmt(a*31.1034768/b),fmt(c),signed(a*31.1034768/b-c,''),signed(100*(a*31.1034768/b/c-1))])
  if(key==='options')return grouped(['Date · root · expiry','Calls','Puts','Put/call','Largest combined OI strike'],rs=>{
    const a=sum(rs,x=>x[1]),b=sum(rs,x=>x[2])
    return [a,b,a?fmt(b/a):'—',fmt(rs.reduce((a,b)=>a.nums[1]+a.nums[2]>=b.nums[1]+b.nums[2]?a:b).nums[0])]
  })+table(['Date','Root','Expiry','Strike','Calls','Puts'],records.map(r=>[r.d,esc(r.k),r.expiry,fmt(r.nums[0]),r.nums[1],r.nums[2]]))
  if(key==='futures')return table(['Date · root','Expiry','Settlement','Next minus current'],[...buckets].flatMap(([d,rs])=>rs.map((t,i)=>[esc(d),t.expiry,fmt(t.nums[0],5),i+1<rs.length?signed(rs[i+1].nums[0]-t.nums[0],''):'—'])))
  if(key==='etf')return '<p>Capital rotation compares largest inflows and outflows. A direct transfer between funds cannot be inferred.</p>'+grouped(['Date','Net USD','Largest inflow','Largest outflow'],rs=>{
   const sorted=[...rs].sort((a,b)=>b.nums[0]-a.nums[0])
   return [signed(sum(rs,x=>x[0]),''),sorted[0].nums[0]>0?esc(sorted[0].k):'—',sorted.at(-1).nums[0]<0?esc(sorted.at(-1).k):'—']
  })+detail(['Net USD'],([a])=>[signed(a,'')])
  const value=key==='liquidity'?x=>x[0]*x[1]:x=>x[0]
  const label=key==='liquidity'?'USD millions':key==='gold'?'Tonnes':'Net tonnes'
  return grouped(['Date','Series','Total · '+label],rs=>[rs.length,fmt(sum(rs,value))])+detail([label],x=>[fmt(value(x))])
 }

 let capture=null,film=null,filmURL='',markers=[],startedAt=0,requesting=false
 const stopCapture=document.createElement('button')
 stopCapture.hidden=true;stopCapture.textContent='■ Stop';stopCapture.setAttribute('aria-label','Stop tab recording')
 $('header').insertBefore(stopCapture,search)
 stopCapture.onclick=()=>endCapture()
 function endCapture(discard=false){
  if(!capture)return
  const job=capture
  if(discard)job.discard=true
  if(job.rec.state!=='inactive')job.rec.stop()
  job.stream.getTracks().forEach(t=>t.stop())
  stopCapture.hidden=true
 }
 function clearFilm(){
  if(filmURL)URL.revokeObjectURL(filmURL)
  filmURL='';film=null;markers=[]
 }
 window.addEventListener('pagehide',()=>{endCapture(true);clearFilm()})
 function replayCentre(message=''){
   main.innerHTML=`<h1>Session replay</h1><section><h2>Record a desk walkthrough</h2>
    <p>Choose this browser tab only. The recording includes everything visible in the chosen tab, including personal information. Close private content first. No sound is captured. Recording stops after five minutes or about 60 MB. Closing the command centre leaves recording active so you can use other desk pages. Use the browser sharing control or return here to stop.</p>
    <p>Playback stays in this tab until erased, replaced or reloaded. Page navigation that reloads the tab discards the recording. Opening Activity or the privacy mask stops recording. For historical price replay use Aureum Black.</p>
    <div class="tools">${button('page:24','Historical prices')}${capture?button('finishFilm','Stop recording'):button('startFilm','Choose tab and record')}</div>
    <output id="filmStatus" role="status">${esc(message)}</output></section><div id="screening"></div>`
   const status=$('#filmStatus')
   if(capture){$('[data-act=finishFilm]').onclick=()=>endCapture();return}
   const start=$('[data-act=startFilm]')
   if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder){
    start.disabled=true;status.textContent='Tab recording is unavailable in this browser. Historical price replay is still available.'
   }
   if(film){
    $('#screening').innerHTML=`<section><h2>Recorded walkthrough</h2><video controls playsinline muted aria-label="Private desk replay" style="width:100%;max-height:50vh"></video>
    <div class="tools">${markers.map((m,i)=>button('seekFilm:'+i,fmt(m.sec,1)+'s · '+tabs[m.page])).join('')}</div>
    <p>${fmt(film.size/1048576,1)} MB · stored in memory</p>${button('eraseFilm','Erase recording')}</section>`
    const video=$('#screening video')
    video.src=filmURL
    markers.forEach((m,i)=>{$('[data-act="seekFilm:'+i+'"]').onclick=()=>{video.currentTime=m.sec;video.play().catch(()=>{})}})
    $('[data-act=eraseFilm]').onclick=()=>{video.pause();clearFilm();replayCentre('Recording erased.')}
   }
   start.onclick=async()=>{
    if(requesting||capture||film&&!confirm('Replace the current recording?'))return
    requesting=true;start.disabled=true
    let stream
    try{
     stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser',frameRate:{max:15}},audio:false,preferCurrentTab:true,selfBrowserSurface:'include',surfaceSwitching:'exclude',monitorTypeSurfaces:'exclude'})
     const track=stream.getVideoTracks()[0]
     if(!track||track.getSettings().displaySurface!=='browser'||!status.isConnected||!dlg.open||$('#mask').open)throw Error()
     const rec=new MediaRecorder(stream,{videoBitsPerSecond:1400000}),parts=[]
     const job={rec,stream,discard:false}
     let bytes=0
     rec.ondataavailable=e=>{if(e.data.size){parts.push(e.data);bytes+=e.data.size;if(bytes>=60*1048576&&capture===job)endCapture()}}
     rec.onerror=()=>{if(capture===job)endCapture(true)}
     rec.onstop=()=>{
      clearTimeout(job.timeout)
      stream.getTracks().forEach(t=>t.stop())
      if(capture!==job)return
      capture=null;stopCapture.hidden=true
      if(!job.discard&&parts.length){film=new Blob(parts,{type:rec.mimeType||parts[0].type});filmURL=URL.createObjectURL(film)}
      if(page===26&&dlg.open)replayCentre(film?'Ready for playback.':'Recording discarded.')
     }
     track.onended=()=>{if(capture===job)endCapture()}
     rec.start(1000)
     clearFilm();capture=job;startedAt=window.performance.now();stopCapture.hidden=false
     job.timeout=setTimeout(()=>{if(capture===job)endCapture()},300000)
     replayCentre('Recording this selection. Open a tool to add a chapter.')
    }catch{stream?.getTracks().forEach(t=>t.stop());status.textContent='Recording did not start. Choose a supported browser tab.';start.disabled=false}
    finally{requesting=false}
   }
 }

 const empty='<p class="notice">Candle history is unavailable or too short. Refresh to try again.</p>'
 const describe=rows=>table(['Group','Count','Mean return','Positive'],rows.map(r=>[esc(r.name),r.n,signed(r.avg),pct(r.positive)]))
 async function render(){
  cancelSpeech()
  const token=++revision
  const fresh=()=>token===revision&&dlg.open
  const k=state.symbol,tf=state.tf
  main.innerHTML='<h1>'+tabs[page]+'</h1><p role="status">Reading closed candles…</p><div class="loading"></div><div class="loading"></div>'
  if(page===26){replayCentre();return}
  if(page===25){references();return}
  if(page===24){await black(fresh);return}
  if(page===23){await activity();return}
  if(page===22){studyDesk();return}
  if(page===21){circles();return}
  if(page===20){community();return}
  if(page===19){equityDesk();return}
  if(page===16){board();return}
  if(page===17){decision();return}
  if(page===15){execution();return}
  if(page===14){await matrix(fresh);return}
  if(page===13){passport();return}
  if(page===12){academy();return}
  if(page===11){await macro(fresh);return}
  if(page===10){funds();return}
  if(page===9){await pulse(fresh);return}
  if(page===0||page===1||page===3||page===18){
   const watch=state.watch
   const data={}
   for(let i=0;i<watch.length;i+=3){
    await Promise.all(watch.slice(i,i+3).map(async sym=>{data[sym]=await load(sym,tf)}))
    if(!fresh())return
   }
   const ranked=watch.map(sym=>({sym,...measure(data[sym])})).filter(x=>x.last)
   ranked.sort((a,b)=>Math.abs(b[state.rank])-Math.abs(a[state.rank]))
   if(page===18){await mission(fresh,data,ranked,tf);return}
   if(page===3){
    const names=ranked.map(r=>r.sym)
    main.innerHTML=`<h1>Relationships</h1><p>${tf} · Pearson correlation of matched, consecutive log returns. Minimum 20 pairs. Hover over a cell for its sample size.</p><section>${table(['Instrument',...names.map(s=>markets[s])],names.map(s=>[marketBtn(s),...names.map(y=>{
      const {n,r}=corr(data[s],data[y],steps[tf])
      return `<span title="${n} matched returns">${r===null?'—':signed(r,'')}</span>`
    })]))}${names.length<2?'Choose at least two instruments in Radar.':''}</section>`
    main.insertAdjacentHTML('beforeend',(names.length>1?network(names,data,tf):'')+'<section id="strength">Comparing hourly closes…</section>')
    strength(fresh)
    return
   }
   const rows=ranked.filter(r=>page===0||state.filter==='any'||(state.filter==='z'?Math.abs(r.z??0)>=state.threshold:state.filter==='rsi'?r.rsi<=state.threshold:r.regime===state.filter))
   const list=table(['Instrument',tf+' trend','Close','Move','Volatility','Move z','RSI¹','Regime','Bar start UTC'],rows.map(r=>[marketBtn(r.sym),plot(data[r.sym].slice(-48).map(b=>b.close),true),fmt(r.last.close,r.last.close<10?5:2),signed(r.change),pct(r.vol),signed(r.z,''),fmt(r.rsi,1),r.regime,recent(data[r.sym],tf)]))
   const header=page===0?`<section class="hero"><span class="tag">${tf} · Desk briefing</span><h1>Welcome, ${esc(member.name||member.u)}</h1><p>${ranked.length?ranked.filter(r=>r.change>0).length+' of '+ranked.length+' instruments rose on their last closed bar. '+markets[ranked[0].sym]+' leads by '+({vol:'volatility',change:'absolute move',z:'absolute move z-score'}[state.rank])+'.':'Select instruments in Radar to begin.'}</p></section><div id="sessions"></div><small>Indicative local weekday windows. Excludes holidays and weekend clock changes.</small>`:
    `<h1>Radar</h1><section><h2>Watchlist</h2><div class="row">${Object.keys(markets).map(sym=>`<button data-act="watch:${sym}" aria-pressed="${watch.includes(sym)}">${markets[sym]}</button>`).join('')}</div>
    ${form('scan',choice('tf','Interval',stepsLabels,tf)+choice('filter','Condition',{any:'All instruments',z:'Absolute z ≥',rsi:'RSI ≤',Uptrend:'Uptrend',Downtrend:'Downtrend',Range:'Range'},state.filter)+number('threshold','Threshold',state.threshold,0,100,.1)+choice('rank','Rank by',{vol:'Volatility',change:'Absolute move',z:'Absolute z'},state.rank),'Scan')}</section>`
   main.innerHTML=header+`<section><div class="row"><h2 class="grow">${page===0?'Market pulse':rows.length+' matches'}</h2>${button('refresh','Refresh')}${button(page===0?'page:1':'page:3',page===0?'Edit watchlist':'Relationships')}</div>${list}<p>${watch.filter(s=>!measure(data[s])).map(s=>markets[s]+' unavailable. ').join('')}Last close vs previous close. Volatility and z use 49 prior returns. ¹Simple 14-bar RSI on percentage moves. Trend compares the 12/48 average spread with volatility. Values refresh on request.</p></section>`
   if(page===1)exchange('watchlist')
   if(page===1)main.insertAdjacentHTML("beforeend",breadth(ranked,data,tf,watch))
   if(page===0){main.insertAdjacentHTML('beforeend','<div id="calendarBox"></div>');dashboard();overviewFeeds(fresh);speakBrief(ranked)}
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
    const macroFeed=await feed('/cdata/macro/cache.json')
    if(!fresh())return
    schedule=cleanCal(macroFeed)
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
   schedule=cleanCal(await feed('/cdata/macro/cache.json'))
   if(!fresh())return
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
     research(out,c,p)
     paperReplay(out,test,c)
     out.insertAdjacentHTML('beforeend',stableTable(c,p))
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
   main.innerHTML=`<h1>Research notebook</h1>${savedViews()}<p>Saved to this browser for this profile. Anyone with access to browser storage could read notes. Keep personal and account data out.</p>
   <section><form id="note"><div class="tools"><label class="grow">Title<input required name="title" maxlength="90"></label><label class="grow">Source URL<input name="source" type="url" pattern="https://.+" required></label></div><textarea aria-label="Note" name="body" required maxlength="4000" placeholder="What did you observe?"></textarea><button class="primary">Save note</button></form></section>
   ${(state.notes||[]).map((n,i)=>`<section><div class="row"><h2 class="grow">${esc(n.title)}</h2>${button('shareNote:'+i,'Download note')}${button('remove:'+i,'Delete')}</div><small>${esc(n.when)}</small><pre>${esc(n.body)}</pre>${n.source.startsWith('https://')?`<a rel="noopener noreferrer" target="_blank" href="${esc(n.source)}">Open source ↗</a>`:''}</section>`).join('')}`
   exchange('research')
   return
  }
  main.innerHTML=preferences()
  wallOptions();alertSettings()
 }

 const stepsLabels={'1h':'Hourly','4h':'4 hours','1d':'Daily','15m':'15 min'}
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
 function journal(){
   main.innerHTML=`<h1>Journal · What if?</h1><p>Paste closed trades in UTC. R must include all costs. The ledger stays in memory and clears on reload. Use plain comma-separated fields without quotes.</p>
   <section><h2>Trade history</h2><pre>utc,symbol,strategy,r,minutes,rule
2026-01-02T15:30Z,XAU,A,-1,30,yes</pre><details><summary>Extended format for behaviour and excursions</summary><pre>utc,symbol,strategy,r,minutes,rule,mood,confidence,mae,mfe,entrydelay
2026-01-02T15:30Z,XAU,A,-1,30,yes,calm,60,1,0.4,2</pre><p>Use mood labels such as calm or fomo. Confidence is your expected win probability from 0 to 100. Enter MAE and MFE as positive magnitudes in R, then entry delay in minutes.</p></details><textarea id="ledger"  aria-label="Trade CSV" placeholder="Paste CSV with headings here">${esc(journalText)}</textarea><div class="row">${button('import','Analyse','primary')}${button('clear','Clear ledger')}</div><p id="error" role="alert"></p></section><div id="analysis"></div>`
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
   if(!filtered.length){a.innerHTML+='<p class="notice">No trades match. Broaden the journal filters or open Tips.</p>';return}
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
   a.insertAdjacentHTML('beforeend',reviewPanel(filtered,jf.risk))
   safetyLab(a,filtered,jf.risk)
   monthlySummary(a,filtered,jf.risk)
   debrief(a,filtered)
   compareLedger(a)
   const formLimits=$('#limits')
   limitsReport(filtered,jf.risk,formLimits)
   formLimits.onsubmit=e=>{e.preventDefault();limitsReport(filtered,jf.risk,formLimits)}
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
    default:prefsSubmit(f.id,v)
   }
 })
 root.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]')?.dataset.act
  if(!a)return
  const [action,k]=a.split(':')
  switch(action){
    case 'skip':$('#guide').close();break
    default:workspaceAction(action,k);break
    case 'page':navigate(+k);break
    case 'close':dlg.close();break
    case 'symbol':state.symbol=k;save();updatePrefs();navigate(2);break
    case 'refresh':cache.clear();feeds.clear();render();break
    case 'event':warRoom(schedule[+k]);break
    case 'retryEvent':feeds.clear();warRoom(activeEvent);break
    case 'watch':state.watch=state.watch.includes(k)?state.watch.filter(x=>x!==k):[...state.watch,k];save();render();break
    case 'remove':if(confirm('Delete this note from the browser?')){state.notes.splice(+k,1);save();render()}break
    case 'import':try{journalText=$('#ledger').value;ledger=reviewLedger(journalText);if(!ledger.length)throw Error('Add at least one trade.');journal()}catch(err){ledger=[];$('#analysis').replaceChildren();$('#error').textContent=err.message}break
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
function signalDeskPresence(){
 if(window.top!==window||location.pathname.startsWith('/welcome')||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||!crypto.randomUUID)return
 const tab=crypto.randomUUID().replaceAll('-','')
 let sent=false,last=-Infinity
 function pulse(leave=false){
  if(leave?!sent:document.hidden||window.performance.now()-last<5000)return
  sent=!leave
  last=leave?-Infinity:window.performance.now()
  fetch('/api/suite-ops?pulse=1',{method:'POST',credentials:'omit',referrerPolicy:'origin',cache:'no-store',keepalive:leave,
   headers:{'Content-Type':'application/json'},body:JSON.stringify({tab,leave}),signal:AbortSignal.timeout(8000)}).catch(()=>{})
 }
 pulse()
 setInterval(()=>pulse(),30000)
 document.addEventListener('visibilitychange',()=>pulse())
 window.addEventListener('pagehide',()=>pulse(true))
 window.addEventListener('pageshow',()=>pulse())
}
async function boot(){
 signalDeskPresence()
 const login=document.querySelector('label[for="ms-gate-p"]')
 if(login&&login.textContent.trim()==='Password')login.textContent='Password or recovery code'
 await window.mxLookReady
 const member=await (window.MX_ME||window.MS_ACCT)
 start(member)
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true})
else boot()

function journalProfiles(rows,risk){
 const grouped=new Map()
 for(const t of rows){
   if(!grouped.has(t.strategy))grouped.set(t.strategy,[])
   grouped.get(t.strategy).push(t)
 }
 const modal=(ts,key)=>{
   const g=groups(ts,key,t=>t.r).sort((a,b)=>b.n-a.n)[0]
   return esc(g.name)+' · '+g.n+'/'+ts.length
 }
 const profiles=[],retire=[]
 for(const [name,ts] of grouped){
   const average=a=>mean(a.map(t=>t.r))
   const sample=ts.filter(t=>t.mood)
   const later=ts.slice(-20),earlier=ts.slice(-40,-20)
   const worst=drawdowns(ts,risk).dd
   profiles.push([esc(name),modal(ts,t=>t.symbol),modal(ts,t=>t.utc.slice(11,13)+' UTC'),signed(average(ts),'R'),pct(worst),...['mae','mfe'].map(k=>sample.length?fmt(mean(sample.map(t=>t[k])))+'R':'—')])
   const eligible=earlier.length===20
   retire.push([esc(name),eligible?signed(average(earlier),'R'):'—',later.length===20?signed(average(later),'R'):'—',!eligible?'Need 40 closes':average(later)<0&&average(earlier)<0?'Review for retirement':average(later)<0?'Watch recent losses':'No flag'])
 }
 const heat=performance(rows,risk).months
 const peak=Math.max(.01,...heat.map(t=>Math.abs(t.net)))
 const cells=heat.map(t=>`<article style="background:color-mix(in srgb,var(--${t.net<0?'bad':'good'}) ${Math.round(50*Math.abs(t.net)/peak)}%,var(--ds-panel))"><small>${esc(t.date)}</small><b>${signed(t.net)}</b><small>${t.n} closes</small></article>`).join('')
 return `<section><h2>Monthly heatmap</h2><p>Intensity scales to the largest absolute monthly return in this filter. Months may be partial. Missing months are omitted.</p><div class="tilegrid" id="heat">${cells}</div></section>
 <section><h2>Strategy DNA</h2><p>Most frequent instrument and close hour, mean net return, drawdown from closes and average excursions from extended records.</p>${table(['Strategy','Instrument','Close hour','Mean','Close DD','MAE','MFE'],profiles)}
 <h3>Retirement review</h3><p>Two consecutive blocks of 20 closes with negative average R trigger a review. This flag never changes a strategy.</p>${table(['Strategy','Prior 20','Last 20','Review'],retire)}</section>`
}


function report(rows,risk){
 const stats=performance(rows,risk)
 const tiles=(values,field)=>'<div class="tilegrid">'+values.map(t=>{
  const n=field==='ok'?100*t.ok/t.n:field==='dd'?-t.dd:t.net
  return `<article class="${n>0?'pos':n<0?'neg':''}"><small>${t.date}</small><b>${pct(n)}</b><small>${t.n} trades</small></article>`
 }).join('')+'</div>'
 return `<section><h2>Strategy leaderboard</h2><p>Ranked by contribution to portfolio return in percentage points. Net and drawdown use each strategy on its own. Recent change compares the last ten trades with the ten before those in mean R. Profit factor requires losses.</p>
 ${table(['Strategy','Count','Contribution','Net','Close DD','Profit factor','Recent change'],stats.ranks.map(t=>[esc(t.name),t.n,signed(t.contribution,' pp'),signed(t.net),pct(t.dd),fmt(t.pf),signed(t.recent,'R')]))}</section>
 ${journalProfiles(rows,risk)}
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

function reviewPanel(rows,risk){
 const b=behaviour(rows,risk)
 const sample=rows.filter(t=>t.mood)
 const planned=rows.filter(t=>t.rule==='yes')
 const rank=groups(rows,t=>t.strategy,t=>t.r).sort((a,b)=>b.avg-a.avg)
 const ruleStats=(name,fn)=>`<h3>${name}</h3>${table(['Group','Trades','Plan adherence','Mean R'],groups(b.tagged,fn,t=>t.r).map(g=>{
   const subset=b.tagged.filter(t=>fn(t)===g.name)
   return [esc(g.name),g.n,pct(100*subset.filter(t=>t.rule==='yes').length/g.n),signed(g.avg,'R')]
 }))}`
 const strategies=rank.map(g=>{
   const ts=rows.filter(t=>t.strategy===g.name)
   const w=ts.slice(-10),prev=ts.slice(-20,-10)
   const delta=prev.length===10?mean(w.map(t=>t.r))-mean(prev.map(t=>t.r)):null
   return [esc(g.name),ts.length,pct(g.positive),fmt(mean(ts.map(t=>t.minutes)),1),pct(100*ts.filter(t=>t.rule==='yes').length/g.n),delta===null?'Need 20 closes':delta<=-.5?'Review · '+fmt(delta)+'R':'Change '+fmt(delta)+'R']
 })
 const riskControls=form('limits',number('daily','Loss / day %',3,.1,100,.1)+number('stop','Drawdown %',10,.1,100,.1)+number('cap','Trades / day',4,1,5000)+number('cooldown','Cooldown minutes',30,0,1440),'Review limits')
 const latest=rows.at(-1)
 const suggestions=[]
 if(b.fast.length)suggestions.push('Compare the off-plan entries within 15 minutes of a loss with your original checklist.')
 if(b.off.length)suggestions.push('Review the '+b.off.length+' exceptions to your rules before changing your playbook.')
 if(b.calibration>10)suggestions.push('Compare recorded confidence with win frequency by setup. Check whether your estimates were recorded before the trade.')
 if(!suggestions.length)suggestions.push('Keep recording rule adherence and compare the next sample independently.')
 const episode=recoveryPeriods(rows,risk)
 return `<section><h2>Mirror · planned trades only</h2><p>Applies the current filters, then excludes trades marked “no”. The difference is a historical comparison, not the cost caused by a decision. R is net of costs.</p>
 ${metrics([['Plan trades',planned.length],['Exceptions',b.off.length],['Exception net',signed(b.offR,'R')],['Plan-only net',signed(b.mirrored.net)],['Plan minus sample',signed(b.difference,' pp')]])}
 ${plot(b.mirrored.path)}
 <h3>Trader DNA · journal patterns</h3>
 <p>Top average in this sample: ${esc(rank[0].name)} · ${fmt(rank[0].avg)}R over ${rank[0].n} trades. Last observed close ${esc(latest.utc)}. Small groups can be misleading.</p>
 ${ruleStats('Close order within UTC day',t=>t.order<=2?'1–2':t.order<=5?'3–5':'6+')}
 <p>Rule breaks after many trades can prompt a fatigue review. They do not establish fatigue. ${b.fast.length} off-plan entries occurred within 15 minutes of a losing close, using duration to infer entry time. This flags sequences for review, not intent.</p>
 ${sample.length?`${ruleStats('Self-reported state',t=>t.mood)}
 ${metrics([['FOMO labels',sample.filter(t=>t.mood==='fomo').length],['Confidence − win rate',signed(b.calibration,' pp')],['Mean adverse excursion',fmt(mean(sample.map(t=>t.mae)))+'R'],['Mean favourable excursion',fmt(mean(sample.map(t=>t.mfe)))+'R'],['Mean entry delay',fmt(mean(sample.map(t=>t.entrydelay)))+' min'],['Winning R / MFE',pct(mean(sample.filter(t=>t.mfe>0&&t.r>0).map(t=>100*t.r/t.mfe)))]])}
 <p>Excursions and entry delays are imported observations. Confidence measures expected win probability. The capture figure averages positive net R divided by positive favourable excursion on winners.</p>`:'<p>Extended CSV adds self-reported mood, confidence and excursion analysis.</p>'}
 <h3>Review prompts</h3>${suggestions.map(t=>'<p>'+t+'</p>').join('')}</section>
 <section><h2>Playbook and strategy health</h2><p>Review flag when mean R for the latest ten closes falls at least 0.50 below the preceding ten. This rule is descriptive and can fire by chance.</p>
 ${table(['Strategy','Trades','Wins','Mean min','On plan','Recent change'],strategies)}</section>
 <section><h2>Recovery periods</h2><p>Trade closes below the previous high through the first close back at or above it. Open periods include losses to date.</p>
 ${table(['First decline','Trough','Drawdown','Recovered','Closes'],episode.map(t=>[t.start,t.low,pct(t.max),t.end||'Open',t.n]))}</section>
 <section><h2>Guardian · historical limits</h2><p>Uses the filtered sample and the selected risk. Daily loss starts at the first balance each UTC day, drawdown at the running peak. Counts by close time. The cooldown starts after any loss. Overlapping entries are excluded from cooldown warnings. No orders are blocked.</p>
 ${riskControls}<output id="warningList"></output></section>`
}
function limitsReport(rows,risk,f){
 const v=Object.fromEntries([...new FormData(f)].map(([k,n])=>[k,Number(n)]))
 const warnings=limits(rows,{risk,...v})
 f.nextElementSibling.innerHTML=warnings.length?table(['Close','Market','Flag','Drawdown'],warnings.map(t=>[t.utc,t.symbol,esc(t.reason.join(' · ')),pct(t.dd)])):'<p>No limits triggered in these closes.</p>'
}
function stableTable(c,p){
 return `<section><h2>Parameter stability</h2><p>First half only. Stop distances at 80%, 100% and 120% of your setting, with adjacent targets. Floor 0.5R. Each cell is a reused sample.</p>
 ${table(['Stop × ATR','Target R','Trades','Net','Close DD'],stability(c,p).map(t=>[fmt(t.stop),fmt(t.target),t.n,t.n?signed(t.net):'—',t.n?pct(t.dd):'—']))}</section>`
}

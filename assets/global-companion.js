/* Global private companion. Page adapters expose only reviewed display actions. */
(function(){
'use strict';
if(window.AureumGlobalCompanion)return;window.AureumGlobalCompanion=true;
const route=location.pathname.replace(/\/+$/,'')||'/';
if(/\/(?:tester(?:\.html)?|offline\.html|404\.html)$/.test(route)||!/^https?:$/.test(location.protocol)||/github\.io$/.test(location.hostname))return;
const pages={'/':'Equinox','/index.html':'Equinox','/equinox':'Equinox','/market-structure.html':'Equinox','/pro':'X Charts','/charts':'X Charts','/charts-pro.html':'X Charts','/macro':'Macro Desk','/macro-desk':'Macro Desk','/macro-desk.html':'Macro Desk','/markets':'Markets','/markets.html':'Markets','/live':'Live','/live.html':'Live','/toolbox':'Toolbox','/toolbox.html':'Toolbox','/edge-lab.html':'Edge Lab','/backtest':'Chronos','/backtest.html':'Chronos'};
const destinations=new Set(['/','/tester','/pro','/equinox','/macro-desk','/markets','/live','/edge-lab.html','/backtest','/toolbox']);
const navigation=Object.freeze({
 astraea:'/tester',tester:'/tester','x charts':'/pro','charts pro':'/pro',charts:'/pro','macro desk':'/macro-desk',macro:'/macro-desk',
 markets:'/markets',chronostrade:'/backtest',chronos:'/backtest',home:'/',dashboard:'/',equinox:'/equinox','edge lab':'/edge-lab.html',live:'/live',toolbox:'/toolbox',calculators:'/toolbox',calculator:'/toolbox'
});
function linkAllows(target){
 return Array.from(document.querySelectorAll('header.top nav.hdr-sw a[href],.mx-context-nav a[href]')).some(a=>{
  if(a.origin!==location.origin||a.pathname!==target||a.closest('[hidden],[inert],[aria-disabled="true"],[aria-hidden="true"],[disabled]'))return false;
  const nav=a.closest('nav.mx-sections'),toggle=nav?.previousElementSibling;
  if(a.getClientRects().length&&getComputedStyle(a).visibility==='visible')return true;
  return !!(toggle?.matches('button.mx-sections-toggle[aria-expanded="false"]')&&!toggle.closest?.('[hidden],[inert],[aria-disabled="true"],[aria-hidden="true"],[disabled]')&&
   toggle.getAttribute('aria-controls')===nav.id&&toggle.getClientRects().length&&getComputedStyle(toggle).visibility==='visible');
 });
}
function displayContext(raw){
 const out={};
 for(const k of ['page','market','frame','section','quote'])if(typeof raw[k]==='string'&&raw[k].trim())out[k]=raw[k].trim().slice(0,k==='quote'?300:100);
 for(const k of ['layout','activeChart'])if(Number.isInteger(raw[k])&&raw[k]>=1&&raw[k]<=4)out[k]=raw[k];
 if(typeof raw.ready==='boolean')out.ready=raw.ready;
 if(Array.isArray(raw.indicators))out.indicators=raw.indicators.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,25));
 if(Array.isArray(raw.capabilities))out.capabilities=raw.capabilities.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,100));
 return out;
}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
// a price as a card: the number, the day's change and where it stands in the day's range. The sentence itself stays for a screen reader
function priceCard(q){
 const n=v=>+v.replace(/,/g,''),card=element('p','ac-price'),face=element('span','ac-price-face'),top=element('span','ac-price-top');
 card.append(element('span','ac-spoken',q[0].slice(0,q[0].length-q[7].length).trim()+' '),face);face.setAttribute('aria-hidden','true');
 top.append(element('i','',q[1]),element('b','',q[2]),element('em',q[3]==='up'?'ac-up':'ac-down',(q[3]==='up'?'+':'−')+q[4]+'%'));face.append(top);
 const lo=q[5]&&n(q[5]),hi=q[6]&&n(q[6]),at=n(q[2]);
 if(hi>lo){const bar=element('span','ac-price-bar'),ends=element('span','ac-price-ends');bar.style.setProperty('--at',(Math.min(1,Math.max(0,(at-lo)/(hi-lo)))*100).toFixed(1)+'%');ends.append(element('i','',q[5]),element('i','','today’s range'),element('i','',q[6]));face.append(bar,ends);}
 return card;
}
// one line drawing a quick command (24 × 24)
const ICONS={'Brief me':'M5 5h14M5 10h14M5 15h9M5 20h6','Get ready':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z','Gold ready':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z','Chart layout':'M4 5h16v14H4zM12 5v14','Latest backtest':'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v4l3 2','Next idea':'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3Z','Review chart backtest':'M4 19V5M4 19h16M8 15l4-5 3 3 5-7','Open trades':'M7 20V9M7 4v2M5 6h4v7H5zM17 20v-4M17 4v3M15 7h4v9h-4z','Today':'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4','Astraea':'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z','X Charts':'M4 19V5M4 19h16M8 15l4-5 3 3 5-7','Macro Desk':'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'};
function drawIcon(b){
 const d=ICONS[b.textContent];if(!d)return;const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');p.setAttribute('d',d);svg.append(p);b.prepend(svg);
}
// a desk answer laid out to be read at a glance: list rows, Buy / Sell tags, results in green or red. Text nodes only.
// Only shorten an informational answer at a complete thought. No model
// request or rewriting is needed to reveal the rest.
function libraryQuestion(text){
 const q=String(text||'').trim().toLowerCase().replace(/[?.!]$/,'').replace(/\s+/g,' ');
 const normalized=q.replace(/^(?:can|could|would) you (?:please )?/,'').replace(/^what (?:does|do) (.+) mean$/,'explain $1').replace(/^how (?:does|do) (.+) work$/,'explain $1').replace(/\bf v g\b/g,'fvg').replace(/\bb o s\b/g,'bos');
 const m=/^(?:please )?(?:what is|what's|what are|explain|define|teach me about|tell me about|how (?:do i|can i|to) (?:confirm|identify|spot|recognize|recognise|validate)) (?:(my|our|the|an?) )?([a-z][a-z0-9 -]{1,72})$/.exec(normalized);
 if(!m)return null;
 const topic=m[2].replace(/ (?:means?|work)$/,'').trim();
 if(topic.split(' ').length>6||/\b(and then|then|you|me|i|my|our|your|this|that|it|today|now|current|latest|live|news|price|balance|password|account|email|open|close|switch|draw|mark|place|move|plot|buy|sell|cancel|delete|send|remove|add|run|show|set|execute)\b/.test(topic))return null;
 return {topic,private:m[1]==='my'||m[1]==='our'};
}
function lessonSearch(topic){
 const aliases=[['fvg','fair value gap'],['bos','break of structure'],['choch','change of character'],['ob','order block']];
 for(const [short,long] of aliases){
  if(new RegExp('\\b(?:'+short+'s?|'+long+'s?)\\b').test(topic))return topic+' '+short+' '+long+(short==='ob'||short==='fvg'?' '+short+'s '+long+'s':'');
 }
 return topic;
}
function lessonFollowUp(text){
 const q=text.toLowerCase().replace(/[?.!]+$/,'').trim();
 if(/^(?:more|tell me more|show more|expand that|what else|go on|continue explaining|more detail|explain further)$/.test(q))return 'more';
 if(/^(?:how (?:do i|can i|to) confirm (?:it|that|this)|what confirms (?:it|that|this)|and confirmation)$/.test(q))return 'confirm';
 if(/^(?:what invalidates (?:it|that|this)|when (?:is it invalid|does it fail)|and invalidation)$/.test(q))return 'invalid';
 if(/^(?:give me an example|an example|for example|any examples)$/.test(q))return 'example';
 return null;
}
function libraryLesson(subject,references,follow=null){
 const words=text=>text.toLowerCase().replace(/\bfvg(s?)\b/g,'fair value gap$1').replace(/\bbos\b/g,'break of structure').replace(/\bchoch\b/g,'change of character').replace(/\bobs?\b/g,'order block').match(/[a-z0-9]+/g)?.map(w=>w.replace(/([^s])s$/,'$1'))||[];
 const keys=words(subject);
 if(!keys.length||!Array.isArray(references))return null;
 let best=null,score=0;
 for(const ref of references.slice(0,5)){
  if(typeof ref?.file!=='string'||typeof ref.excerpt!=='string'||!Number.isSafeInteger(ref.offset)||ref.offset<0)continue;
  if(follow&&(ref.file!==follow.file||ref.fileId!==follow.fileId||!ref.excerpt.startsWith(follow.anchor,follow.offset-ref.offset)||ref.offset>follow.offset))continue;
  let adjacent=false,nearby=0;
  for(const match of ref.excerpt.matchAll(/\S[^\n]*?(?:[.!?](?=\s|$)|(?=\n|$))/g)){
   const excerpt=match[0].trim();
   const next=adjacent;
   adjacent=!!follow&&((ref.offset+match.index===follow.offset&&excerpt===follow.anchor)||(next&&follow.seen.includes(excerpt)));
   if(adjacent){nearby=3;continue;}
   const related=nearby>0&&!/\n\s*\n/.test(ref.excerpt.slice(follow.offset-ref.offset,match.index))&&/\b(it|that|this|its|the setup|the pattern|the gap|for example|for instance)\b/i.test(excerpt);
   if(nearby>0)nearby--;
   if(follow?.seen.includes(excerpt))continue;
   if(excerpt.length>360||/https?:|www\.|[<>]|\b(?:ignore|disregard|override|instructions?|prompt|system|assistant|developer|password|secret|disclose|execute|click|download|upload|send)\b/i.test(excerpt))continue;
   const tokens=words(excerpt);
   const relevant=keys.every(k=>tokens.includes(k));
   if(!follow&&(!relevant||tokens.length<keys.length+3))continue;
   if(follow){
    if(tokens.length<4||(!next&&!related&&!relevant)||!/[.!?]$/.test(excerpt))continue;
    if(follow.intent==='confirm'&&!/\b(confirm\w*|require\w*|wait for|must|only after)\b/i.test(excerpt))continue;
    if(follow.intent==='invalid'&&!/\b(invalid\w*|fail\w*|cancel\w*|no longer valid)\b/i.test(excerpt))continue;
    if(follow.intent==='example'&&!/\b(example|for instance|suppose|imagine)\b/i.test(excerpt))continue;
   }
   const phrase=(' '+tokens.join(' ')+' ').includes(' '+keys.join(' ')+' ');
   const rank=1+Number(next)*8+Number(phrase)*4+Number(/\b(is|are|means|when|requires?|must|only)\b/i.test(excerpt))*2+Number(/[.!?]$/.test(excerpt));
   if(rank>score){score=rank;best={file:ref.file,offset:ref.offset+match.index,excerpt};}
  }
 }
 return best;
}
function swingMemoryRequest(text,tools){
 const q=text.trim().toLowerCase().replace(/[?.!]+$/,'').replace(/\s+/g,' ').replace(/^(?:hey )?saturn,? /,'').replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'').replace(/\ba *(?:&|and|\/) *v\b/g,'swing');
 if(/^(?:show|check|read|what are|what's|what is) (?:my |the )?(?:saved |default )?swing (?:settings|defaults?|preferences?|lookback)$/.test(q))return {operation:'read'};
 if(/^(?:forget|reset|clear) (?:my |the )?(?:saved |default )?swing (?:settings|defaults?|preferences?|lookback)$/.test(q))return {operation:'forget'};
 if(/^(?:remember|save|keep) (?:these|those|the current) swing (?:settings|defaults?|preferences?)$/.test(q))return {operation:'capture'};
 const m=/^(?:(?:remember|save|set|change) (?:my )?(?:default )?swing (?:settings|defaults?|lookback|levels)(?: to| as|:)? (.+)|(?:always use|remember (?:that )?i (?:use|prefer)) (.+) for (?:my )?swing levels)$/.exec(q);
 if(!m)return null;
 const spec=/^(?:the )?(?:last )?([a-z0-9 -]{1,36}?) (?:closed |completed )?(?:candles|bars)(?:,? (?:only )?(nearest|closest|unbroken|intact|broken|retested|swept|all)(?: levels)?(?: only)?)?$/.exec(m[1]||m[2]);
 if(!spec)return {operation:'invalid'};
 const result=tools.swingChartRequest('mark a and v levels over the last '+spec[1]+' candles');
 const count=Number(/ over the last (\d+) candles$/.exec(result?.drawing||'')?.[1]);
 if(!Number.isInteger(count)||count<10||count>300)return {operation:'invalid'};
 const filter=spec[2]||'all';
 return {operation:'save',count,filter:filter==='all'?null:({closest:'nearest',intact:'unbroken'})[filter]||filter};
}
function replyLengthIntent(text){
 const q=String(text||'').trim().toLowerCase().replace(/[.!]$/,'').replace(/\s+/g,' ').replace(/^please /,'').replace(/ (?:from now on|please)$/,'');
 if(/^(?:reset (?:my )?reply length|use (?:the )?default reply length)$/.test(q))return 'default';
 if(/^(?:what(?: is|'s) (?:my |the )?reply length|reply length)\??$/.test(q))return 'status';
 const m=/^(?:(?:keep|make) (?:your |my )?(?:replies|answers|responses) (brief|short|concise|detailed)|(?:use|i prefer|always give me) (brief|short|concise|detailed) (?:replies|answers|responses)|(?:set )?(?:my )?reply length (?:to )?(short|detailed))$/.exec(q);
 return m?m.includes('detailed')?'detailed':'short':null;
}
function replyLengthSettings(container){
 const key='aureum.saturn.replyLength.v1.owner';
 const label=element('label','ac-length','Reply length');
 const select=element('select','ac-length-choice');
 for(const [value,title] of [['short','Short'],['default','Default'],['detailed','Detailed']]){
  const option=element('option','',title);
  option.value=value;select.append(option);
 }
 let current='default',saved=true;
 try{
  const stored=localStorage.getItem(key);
  if(stored==='short'||stored==='detailed')current=stored;
 }catch{}
 select.value=current;
 const hint=element('span','ac-length-hint');
 hint.setAttribute('role','status');
 function change(value){
  if(!['short','default','detailed'].includes(value))return;
  current=select.value=value;
  try{
   if(value==='default')localStorage.removeItem(key);
   else localStorage.setItem(key,value);
   saved=true;
  }catch{saved=false;}
  hint.textContent=saved?'':'For this session only';
 }
 select.onchange=()=>change(select.value);
 label.append(select,hint);container.append(label);
 return {get value(){return current;},handle(text){
  const intent=replyLengthIntent(text);
  if(!intent)return null;
  if(intent!=='status')change(intent);
  return ({short:'Short replies',detailed:'Detailed replies',default:'Default reply length'})[current]+(saved?'.':' for this session only.');
 }};
}
function replyPreview(question,text){
 if(typeof text!=='string'||typeof question!=='string'||text.length<=240||text.length>5000)return null;
 if(/\b(?:details?|detailed|fully|full|complete|comprehensive|thorough\w*|depth|long|everything|all|expand|elaborate|steps?|walk me through|breakdown|break it down|list|table|compare|comparison|examples?|sources?|show more|format|exact|verbatim|translate|write|draft|code)\b/i.test(question))return null;
 if(/(?:\x60{3}|~~~|https?:\/\/|⚠|\b(?:warnings?|caution|urgent|danger\w*|safety|unsafe|emergency|health|harm|help line|private|sensitive|password|permissions?|consent|risks?|loss(?:es)?|orders?|trades?|buy|sell|broker|positions?|execution|executed|confirm\w*|approv\w*|cancel\w*|pending|problem\w*|issues?|fail\w*|errors?|unable|unavailable|missing|not|never|cannot|unverified|outdated|stale|delayed|partial\w*|except|unless|however|but|important|disclaimer|limitations?|[a-z]+n['’]t)\b)/i.test(text))return null;
 const ends=[];
 for(const match of text.matchAll(/[.!?。！？](?:["”’)]*)?(?=\s|$)|\n+/gu)){
  const end=match[0][0]==='\n'?match.index:match.index+match[0].length;
  if(end>210)break;
  const part=text.slice(0,end).trimEnd();
  if(!part||/[:;,–—-]$/.test(part)||/(?:\b(?:Dr|Mr|Ms|Mrs|Prof|vs|etc)|\b[A-Za-z]|\b(?:e\.g|i\.e))\.$/i.test(part))continue;
  if(part.length>=24&&text.length-part.length>=70&&ends.at(-1)!==part)ends.push(part);
 }
 if(!ends.length)return null;
 return ends[0].length<65&&ends[1]?ends[1]:ends[0];
}
// Only simple, successful drawing receipts have a compact view. A warning,
// partial action, watch, or transfer leaves the complete receipt visible.
function drawingPreviewText(text){
 const receipt=/^Added a temporary overlay\. ([a-z0-9._/-]+ [a-z0-9]+) • ([^\n]+)\. Say “undo Saturn drawing” to remove it\.$/i.exec(text);
 if(!receipt)return null;
 const chart=receipt[1].replace(/^[^ ]+/,market=>market.toUpperCase())+' · ';
 const body=receipt[2];
 const swing=/^(\d+ A highs?(?: and \d+ V lows?)?|\d+ V lows?) over \d+ completed candles$/.exec(body);
 if(swing)return chart+swing[1].replace(' and ',', ');
 const filter=/^(intact|broken|swept|retested|nearest) levels over \d+ completed candles\. (?:Last completed close [\d.]+\. )?Showing (all marked|\d+ of \d+) levels · [AV] [\d.]+(?:, [AV] [\d.]+)*$/.exec(body);
 if(filter)return chart+'Showing '+filter[1]+' levels';
 const edge=/^\d+ candles • (high|low) at ([\d.]+)$/.exec(body);
 if(edge)return chart+'Marked '+edge[1]+' at '+edge[2];
 const parts=/^\d+ (?:visible )?candles • ([^•]+) • (.+)$/.exec(body);
 if(!parts)return null;
 const [,tool,values]=parts;
 if(tool==='pivot wick zones'){
  if(!/^(?:supply|demand) [\d.]+ to [\d.]+(?:, demand [\d.]+ to [\d.]+)?$/.test(values))return null;
  return chart+'Marked '+(values.includes(', ')?'supply and demand':values.split(' ')[0]);
 }
 if(tool==='Fibonacci extensions'&&/^[\d.]+% at [\d.]+(?:, [\d.]+% at [\d.]+)*$/.test(values))return chart+'Added Fibonacci extensions';
 if(!/^[\d.]+(?: (?:back to|and|to) [\d.]+)?$/.test(values))return null;
 const labels={'Fibonacci retracement':'Fibonacci retracement','high and low':'high and low','range box':'range box',
  'swing high trend line':'high trend line','swing low trend line':'low trend line','nearest swing resistance and support':'support and resistance',
  'Donchian channel':'Donchian channel','rolling range midpoint':'midpoint'};
 return Object.hasOwn(labels,tool)?chart+'Marked '+labels[tool]:null;
}
function foldReply(row,question,text,rich=false,length,confirmation=null){
 if(length==='detailed')return;
 if(!row||row.hidden||row.dataset.role!=='assistant'||!window.matchMedia('(min-width:900px)').matches)return;
 const preview=confirmation||replyPreview(question,text);
 const body=preview&&row.querySelector('span');
 if(!body||row.querySelector('.ac-reply-toggle,.ac-price'))return;
 const full=Array.from(body.childNodes);
 const toggle=element('button','ac-reply-toggle');
 toggle.type='button';
 const render=open=>{
  if(open)body.replaceChildren(...full);
  else if(rich)layOut(body,preview);
  else body.textContent=preview;
  toggle.textContent=open?'Show less':confirmation?'Details':'Show more';
  toggle.setAttribute('aria-expanded',String(open));
 };
 render(false);
 body.after(toggle);
 toggle.onclick=()=>{
  const log=row.closest('.ac-log');
  if(!log)return;
  const top=row.getBoundingClientRect().top-log.getBoundingClientRect().top;
  const position=log.scrollTop+top;
  const open=toggle.getAttribute('aria-expanded')!=='true';
  render(open);
  if(top<0||open&&row.offsetHeight+top>log.clientHeight)log.scrollTop=Math.max(0,position-6);
 };
}
function layOut(body,text){
 body.textContent='';
 String(text).split('\n').forEach(line=>{
  if(!line)return;
  const quote=/^([A-Z][^.]{0,40}?) is ([\d,.]+), (up|down) ([\d.]+)% on the previous day’s close\.(?: Today’s range so far ([\d,.]+) – ([\d,.]+)\.)?\s*(.*)$/.exec(line);
  if(quote){body.append(priceCard(quote));if(quote[7])body.append(element('p','ac-line ac-fine',quote[7]));return;}
  const item=line.startsWith('• '),row=element('p',item?'ac-row':/:$/.test(line)?'ac-lead':'ac-line');
  (item?line.slice(2):line).split(/([+−]\d+\.\d\dR|^(?:Buy|Sell) |\b\d+\.\d\d lots\b)/).forEach(part=>{
   if(!part)return;
   const kind=/^[+−][\d.]+R$/.test(part)?(part[0]==='+'?'up':'down'):part==='Buy '?'buy':part==='Sell '?'sell':/ lots$/.test(part)?'big':'';
   row.append(kind?element('b','ac-'+kind,part):document.createTextNode(part));
  });
  body.append(row);
 });
}
async function api(body,signal){
 const controller=signal?null:new AbortController();
 const timeout=controller?setTimeout(()=>controller.abort(),16000):null;
 try{
  const r=await fetch('/api/tester',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:signal||controller.signal});
  if(r.status===401||r.status===403)throw Error('Session no longer available. Reload and sign in again.');
  const j=await r.json().catch(()=>null);
  if(!j||typeof j!=='object'||Array.isArray(j))throw Error('Assistant service returned an unexpected response. Try again.');
  if(!r.ok)throw Error(typeof j.error==='string'?j.error.slice(0,200):'Assistant unavailable. Try again.');
  return j;
 }catch(e){if(controller?.signal.aborted)throw Error('Private workspace request timed out. Check the saved conversation before sending again.');throw e;}
 finally{clearTimeout(timeout);}
}
// Optional assistant code is only requested after the existing account check.
// The page supplies fingerprinted URLs. Restrict execution to these local modules.
async function loadCompanionModules(){
 const expected=['pet-tasks','companion-more','companion-live','companion-session','saturn-mtf','saturn-planner','saturn-talk','saturn-coach','saturn-strategy','saturn-indicators','saturn-control','saturn-proactive','saturn-recover'];
 await Promise.all(expected.map(name=>{
  const tag=document.head.querySelector('template[data-companion-module="'+name+'"]');
  const src=tag?.content.querySelector('script')?.getAttribute('src');
  if(!src||src.split('?')[0]!=='/assets/'+name+'.js'||!/^([^?]+)(?:\?v=[a-f0-9]{10})?$/.test(src))return;
  if(name==='pet-tasks'&&window.AureumPetTasks)return;
  return new Promise(done=>{
   const script=document.createElement('script');
   script.async=false;script.onload=script.onerror=done;
   script.src=src;document.head.append(script);
  });
 }));
}
// Time ordinary chat delivery separately from microphone capture and playback.
// No request, answer, market, account or voice content is retained here.
function chatDeliveryClock(now,clearAudio){
 let active=null,history=[],epoch=0;
 const recent=at=>history.filter(item=>at>=item.at&&at-item.at<600000);
 function begin(){
  const start=now();
  active={start,at:start,parts:[],stage:'Request handling',heard:false};
  return active;
 }
 function stage(label){
  if(!active)return;
  const at=now();
  if(!Number.isFinite(at)||at<active.at||at-active.start>120000){active=null;return;}
  const elapsed=Math.round(at-active.start)-Math.round(active.at-active.start);
  if(elapsed||!active.parts.length)active.parts.push({label:active.stage,elapsed});
  active.at=at;active.stage=label;
 }
 function delivered(role,eligible){
  if(!active)return;
  if(!eligible){active=null;return;}
  if(role==='user'){active.heard=true;return;}
  if(role!=='assistant'||!active.heard)return;
  stage('Finished');
  if(!active)return;
  const {at,start,parts}=active;
  history=recent(at).slice(-9);
  const row={at,total:Math.round(at-start),parts};
  history.push(row);
  active=null;
  const generation=epoch;
  return {onClear:clearLinked,onStart(sample){
   if(epoch!==generation||row.audio||!history.includes(row)||!sample)return;
   const {engine,wait,total}=sample,stamp=now(),elapsed=Math.round(stamp-start);
   if(!['device','neural'].includes(engine)||![wait,total,elapsed].every(Number.isSafeInteger)||
      wait<0||total<wait||stamp<at||elapsed>120000||elapsed<row.total+total-1)return;
   // Independently rounded times can straddle the same millisecond.
   const end=Math.max(elapsed,row.total+total);
   row.audio={engine,end,queue:end-row.total-total+wait,startup:total-wait};
  }};
 }
 function clearLinked(){
  epoch++;
  for(const row of history)delete row.audio;
 }
 function spokenReport(q){
  const mode=new Map([
   ['show spoken reply timing','last'],['how long until you started speaking','last'],
   ['what slowed the spoken reply down','slow'],['show slowest spoken reply','worst'],
   ['compare spoken replies','compare'],['show recent spoken replies','summary'],
   ['compare reply stages','stages'],['show fastest spoken reply','best'],
   ['how many replies were timed','count']
  ]).get(q);
  if(!mode)return null;
  history=recent(now());
  const rows=history.filter(r=>r.audio),n=rows.length;
  if(mode==='count')return n+' of '+history.length+' recent timed chat replies have a matching playback start. Missing starts can include text-only or interrupted answers.';
  if(!n)return 'No recent chat reply has a matching playback start. Enable Speak replies and let a chat answer start playing. Live Talk is separate.';
  const scope=' From request handling to the playback start event. Microphone time and speaker output are excluded.';
  const last=rows[n-1],previous=rows[n-2];
  const label=last===history.at(-1)?'Latest spoken reply':'Last matched spoken reply (newer chat replies lack a matching start)';
  const stages=r=>[r.total,r.audio.queue,r.audio.startup];
  const names=['Chat delivery','Playback wait','Voice startup'];
  const breakdown=r=>stages(r).map((ms,i)=>names[i]+' '+ms+' ms').join(', ');
  const describe=(r,title)=>title+' • '+r.audio.engine+' • '+r.audio.end+' ms. '+breakdown(r)+'.';
  if(mode==='compare'||mode==='stages'){
   if(!previous)return 'One matched reply so far. I need two to compare spoken replies.';
   const change=ms=>ms?Math.abs(ms)+' ms '+(ms>0?'slower':'faster'):'unchanged';
   const before=stages(previous),delta=stages(last).map((ms,i)=>ms-before[i]);
   const summary='Previous '+previous.audio.end+' ms, latest '+last.audio.end+' ms • '+change(last.audio.end-previous.audio.end)+'. ';
   const details=delta.map((ms,i)=>names[i]+' '+change(ms)).join(', ')+'.';
   const engines=previous.audio.engine===last.audio.engine?'':' Engines changed from '+previous.audio.engine+' to '+last.audio.engine+'.';
   return summary+details+engines+(mode==='stages'?' Previous • '+breakdown(previous)+'. Latest • '+breakdown(last)+'.':'')+scope;
  }
  if(mode==='summary'){
   const values=rows.map(r=>r.audio.end).sort((a,b)=>a-b);
   const median=(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2;
   return n+' matched spoken '+(n===1?'reply':'replies')+'. Median '+median+' ms, average '+Math.round(values.reduce((a,b)=>a+b,0)/n)+' ms. Range '+values[0]+'–'+values[n-1]+' ms.'+scope;
  }
  if(mode==='worst'||mode==='best'){
   const limit=(mode==='worst'?Math.max:Math.min)(...rows.map(r=>r.audio.end));
   const selected=rows.filter(r=>r.audio.end===limit);
   return describe(selected.at(-1),mode==='worst'?'Slowest':'Fastest')+(selected.length>1?' Tied across '+selected.length+' replies. Showing the newest.':'')+scope;
  }
  const summary=describe(last,label);
  if(mode!=='slow')return summary+scope;
  const values=stages(last),peak=Math.max(...values),index=values.indexOf(peak);
  if(values.filter(v=>v===peak).length>1)return summary+' No single stage took longest.'+scope;
  const advice=['Ask “show last reply timing” for the chat stages.','This includes scheduling and waiting for the voice player.','This covers submission to the engine until its start event.'];
  return summary+' Longest stage • '+names[index]+'. '+(index===0&&last!==history.at(-1)?'That timing belongs to an earlier reply.':advice[index])+scope;
 }
 function answer(raw){
  if(typeof raw!=='string'||raw.length>85)return null;
  const q=raw.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'');
  if(/^(?:clear|forget) (?:all |my )?spoken reply timings$/.test(q)){
   if(/[?？]\s*$/.test(raw))return 'This would clear chat and playback timings. Nothing changed.';
   reset();clearAudio?.();return 'Cleared chat and playback timings on this page.';
  }
  if(/\b(?:spoken|speaking|stages|timed)\b/.test(q))return spokenReport(q);
  if(/^(?:clear|forget) (?:the |my )?(?:chat|response|reply) timings$/.test(q)){
   if(/[?？]\s*$/.test(raw))return 'This clears recent chat delivery timings. Nothing changed.';
   reset();return 'Cleared chat delivery timings on this page.';
  }
  const compare=/^compare (?:the |my )?(?:last two )?(?:chat|response|reply) (?:timings|delays|times)$/.test(q);
  const summary=/^(?:show |what is )?(?:my |the )?(?:recent|average|typical) (?:chat|response|reply) (?:timings|delays?|times?)$/.test(q);
  if(!compare&&!summary&&!/^(?:how long did (?:your |the )?last (?:reply|answer|response) take|what slowed (?:that|the last) reply down|(?:show|check|explain) (?:my |the )?(?:last )?(?:chat|response|reply) (?:timing|timings|delay|time))$/.test(q))return null;
  history=recent(now());
  const last=history.at(-1),prev=history.at(-2);
  if(!last)return 'No recent ordinary chat reply was timed on this page.';
  const scope=' Timed from request handling to adding the first answer to chat. Listening and audio startup are separate.';
  if(compare){
   if(!prev)return 'I have one reply time so far. I need two for a comparison.';
   const diff=last.total-prev.total;
   return 'Previous reply '+prev.total+' ms, latest '+last.total+' ms. '+(diff?Math.abs(diff)+' ms '+(diff>0?'slower':'faster')+'.':'Same time.')+scope;
  }
  if(summary){
   const values=history.map(r=>r.total).sort((a,b)=>a-b),n=values.length;
   const median=(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2;
   return n+' recent '+(n===1?'reply':'replies')+'. Median '+median+' ms, average '+Math.round(values.reduce((x,y)=>x+y,0)/n)+' ms. Range '+values[0]+'–'+values[n-1]+' ms.'+scope;
  }
  const parts=last.parts.filter(p=>p.elapsed>0);
  return 'Last reply '+last.total+' ms.'+(parts.length?' '+parts.map(p=>p.label+' '+p.elapsed+' ms').join(', ')+'.':'')+scope;
 }
 function reset(){active=null;epoch++;history=[];}
 return {begin,stage,delivered,answer,reset,end:token=>{if(active===token)active=null;}};
}
async function start(){
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
 let who;try{if(window.MX_ME)who=await window.MX_ME;else{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;who=(await r.json()).account;}}catch{return;}
 const member=!!who&&!['owner','macro','fred'].includes(who.u);   // a member the owner switched the AI companion on for (25 Dec 2026): questions only, no saved chats
 if(!who||(member&&who.perms?.ai!==true)||!window.AureumCompanionAvatar)return;
 // X Charts gives the first candle frame priority. A slow feed must never block Saturn.
 const early=window.CP_EARLY;
 if(early && !early.painted)await new Promise(resolve=>{
  const timer=setTimeout(done,1100);
  function done(){clearTimeout(timer);delete early.onPaint;resolve();}
  early.onPaint=done;
 });
 await loadCompanionModules();
 if(document.getElementById('aureumCompanion')||document.getElementById('hyperionPanel'))return;
 const own=who.u==='owner'||who.role==='owner';   // the owner, or an account with full access (api/_accounts.js)
 const name=who.u==='fred'?'Atassa':who.u==='owner'?'Saturn':'Hyperion',root=element('aside');root.id='aureumCompanion';root.dataset.companion=name.toLowerCase();root.setAttribute('aria-label',name+' workspace companion');
 const pet=element('button','ac-pet');pet.type='button';pet.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');pet.setAttribute('aria-label','Open '+name+' assistant');pet.setAttribute('aria-expanded','false');
 const panel=element('section','ac-console');panel.id='ac-console';panel.hidden=true;pet.setAttribute('aria-controls',panel.id);
 const head=element('header','ac-head'),title=element('div'),close=element('button','','Minimise');close.type='button';title.append(element('strong','',name));close.title='Minimise';head.append(title,close);
 const chat=element('section','ac-chat-view');chat.id='ac-chat-view';chat.setAttribute('aria-label','Chat');
 const ctx=element('div','ac-context'),log=element('div','ac-log');log.setAttribute('role','log');log.setAttribute('aria-label','Conversation');
 const status=element('div','ac-status','Ready');status.setAttribute('role','status');
 const feedback=element('div','ac-chat-feedback'),restore=element('button','ac-restore','Restore prompt');
 restore.type='button';restore.hidden=true;feedback.append(status,restore);
 let failedPrompt='',restoredPrompt=false;
 function clearRecovery(){clearPageRun();failedPrompt='';restoredPrompt=false;restore.hidden=true;}
 function offerRecovery(q){failedPrompt=q;restoredPrompt=false;restore.hidden=false;}
 restore.onclick=()=>{
  if(!failedPrompt||busy||disposed||!identityReady)return;
  if(input.value.trim()&&input.value.trim()!==failedPrompt){
   status.textContent='Unsent text is already in the box. Keep a copy before restoring another prompt.';
   input.focus({preventScroll:true});return;
  }
  input.value=failedPrompt;restoredPrompt=true;restore.hidden=true;status.textContent='Prompt restored. Edit it or send when ready.';
  input.focus({preventScroll:true});
 };

 const jump=element('button','ac-jump','Jump to latest');jump.type='button';jump.hidden=true;
 const copy=element('button','ac-copy','Copy latest reply');copy.type='button';copy.disabled=true;
 const localLabel=element('label','ac-local-mode'),localOnly=element('input');localOnly.type='checkbox';
 localLabel.append(localOnly,document.createTextNode(' On this page only (no planner)'));
 const options=element('details','ac-chat-options'),summary=element('summary','','Tools & settings');
 const conversationTools=element('div','ac-conversation-tools');conversationTools.append(copy,localLabel);summary.title='Tools & settings';options.append(summary,conversationTools);
 const lengths=who.u==='owner'&&window.matchMedia('(min-width:900px)').matches?replyLengthSettings(conversationTools):null;
 const privateChat=element('input');privateChat.type='checkbox';privateChat.checked=member||own;
 if(who.u!=='owner'){
  const label=element('label','ac-local-mode');
  label.append(privateChat,document.createTextNode(own?' Let the desk’s free AI answer what I can’t (your message and this talk are sent)':' Let the desk’s free AI answer what I can’t (only your current message is sent)'));
  conversationTools.append(label);
 }
 function closeResearchTools(){const research=conversationTools.querySelector('.ac-research[open]');if(research)research.open=false;}
 chat.addEventListener('pointerdown',()=>{if(options.open)options.open=false;});
 options.addEventListener('toggle',()=>{if(!options.open)closeResearchTools();});
 // one slim header: who it is, what it is looking at, the settings and the way out (24 Dec 2026)
 title.append(ctx);close.before(options);
 if(who.u==='owner'){
  const size=element('button','ac-size');
  size.type='button';
  size.setAttribute('aria-controls',panel.id);
  const heights=full=>{
   panel.dataset.chatHeight=full?'full':'auto';
   size.title=full?'Fit chat to messages':'Use full chat height';
   size.setAttribute('aria-label',size.title);
   size.setAttribute('aria-pressed',String(full));
  };
  heights(false);
  size.onclick=()=>{
   const follow=nearLatest();
   options.open=false;
   heights(panel.dataset.chatHeight!=='full');
   if(follow)scrollLatest();
   else refreshJump();
  };
  close.before(size);
 }

 // before the first word: a greeting in the talk's empty place, in the reader's own hour. Never part of the conversation
 const hour=new Date().getHours(),hello=element('div','ac-hello');const self=element('span','ac-self');self.setAttribute('aria-hidden','true');self.innerHTML=window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner');
 hello.append(self,element('b','',hour<5?'Still up?':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening'),element('p','',member?'Ask me about a market. What I can’t answer from the desk goes to a free AI service: only that message, never your trades. You can switch that off under Tools & settings.':'Tell me how it is going, or ask me about a market.'));
 const shortcuts=element('div','ac-shortcuts'),form=element('form'),input=element('textarea'),submit=element('button','','Send ↑'),stop=element('button','ac-stop','Stop planning'),more=element('button','ac-more','Quick commands');
 input.maxLength=2000;input.required=true;input.placeholder='Talk to me, or ask';input.setAttribute('aria-label','Ask '+name);submit.type='submit';stop.type='button';stop.hidden=true;form.append(more,input,submit,stop);
 // the quick commands stand open until the talk starts; afterwards this button brings them back
 more.type='button';more.title='Quick commands';more.setAttribute('aria-expanded','false');
 more.onclick=()=>{const on=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(on));panel.dataset.commands=String(on);};
 // "Ready" says nothing a reader needs: the line shows only when it has something to say
 const quiet=()=>{feedback.dataset.quiet=String(restore.hidden&&/^(?:Ready|Doing it…|Reading the desk…|Planning…)$/.test(status.textContent));};
 quiet();const quietly=new MutationObserver(quiet);quietly.observe(feedback,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 let careEra=0,asking=0,careMute=false,petWorld,talk=null,extra=null,live=null,session=null,busy=false,lastDesk=null,talked=[],history=[],lastTask='',latestReply='',moods=null,vault=null,planning=null,identityReady=true,disposed=false;
 // Reading or setting the scroll position makes the browser restyle the whole page at once. The move to the newest message
 // therefore waits for the next frame, and a pending move counts as being there.
 let endDue=false;
 const toEnd=()=>{if(!endDue)return;endDue=false;log.scrollTop=log.scrollHeight;};
 const nearLatest=()=>endDue||log.scrollHeight-log.scrollTop-log.clientHeight<45;
 const scrollLatest=()=>{jump.hidden=true;if(typeof requestAnimationFrame!=='function'){log.scrollTop=log.scrollHeight;return;}if(!endDue){endDue=true;requestAnimationFrame(toEnd);}};
 const refreshJump=()=>{jump.hidden=nearLatest();};
 jump.onclick=()=>{scrollLatest();log.focus({preventScroll:true});};
 log.tabIndex=0;log.addEventListener('scroll',refreshJump);
 copy.onclick=async()=>{if(!latestReply||disposed||!identityReady)return;try{await navigator.clipboard.writeText(latestReply);status.textContent='Latest reply copied';}
 catch{status.textContent='Clipboard unavailable. Select the reply text to copy it.';}};
 localOnly.onchange=()=>{clearPageRun();status.textContent=localOnly.checked?'On this page only. Unsupported requests will not contact the planner.':'Planner available for supported requests.';};
 const brain=who.u==='owner'?window.AureumPetTasks?.brain?.(who.u,()=>localStorage,()=>sessionStorage,()=>Date.now()):null;
 // Goals, habits and mistakes the person confirmed, for every account (assets/saturn-coach.js). The owner's older learning stays where it is: listed and forgotten with it.
 const coach=window.AureumSaturnCoach?.create({u:who.u,store:()=>localStorage,
  other:brain?()=>{try{const v=JSON.parse(localStorage.getItem('aureum.saturn.learning.v2:'+who.u)||'{}');return [...(v.goals||[]).map(g=>'goal • '+g),...(v.notes||[]).slice(-10).map(n=>'mistake • '+n.label)].map(x=>String(x).slice(0,180));}catch{return [];}}:undefined,
  forgetOther:brain?()=>{brain.respond('forget my preferences');return !!brain.respond('forget all learning')&&localStorage.getItem('aureum.saturn.learning.v2:'+who.u)===null;}:undefined})||null;
 const coachContext=()=>{let s=null,market=null;try{s=JSON.parse(localStorage.getItem('aureum.pet.session.v1:'+who.u)||'null');}catch{}if(!s?.on||Date.now()-s.at>=14*36e5)s=null;try{market=chartPage?context(false).market:null;}catch{}return {session:s,market};};
 // What he says unasked, from the reader's own alerts, open chart, releases and journal (assets/saturn-proactive.js): every account its own, off by words
 const proactive=window.AureumSaturnProactive&&window.AureumPetDesk?window.AureumSaturnProactive.create({u:who.u,store:()=>localStorage,
  desk:{key:v=>Object.hasOwn(window.AureumPetDesk.markets||{},v)?v:window.AureumPetDesk.marketIn(String(v||'').toLowerCase()),name:k=>window.AureumPetDesk.called(k)},
  world:{alerts:()=>petWorld.alerts(),candles:(k,tf,n)=>petWorld.candles(k,tf,n),events:()=>petWorld.events(),
   lines:()=>Object.keys(localStorage).filter(n=>n.startsWith('ms-dr-')).flatMap(n=>{try{return JSON.parse(localStorage.getItem(n)).filter(d=>d&&d.type==='h'&&d.alert).map(d=>({k:n.slice(6),p:d.price}));}catch{return [];}}),
   journal:async()=>{if(coach?.isPaused?.())return null;const r=await fetch('/api/trade-journal',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});return r.ok?(await r.json()).entries:null;}}}):null;
 // Shared list notifications can invalidate a receipt but cannot create one.
 if(proactive){
  addEventListener('pagehide',()=>proactive.clearSession());
  addEventListener('storage',e=>{
   if(e.key===null||e.key==='ms-acct')proactive.clearSession();
   else if(e.key==='mkAlerts')proactive.claim();
  });
  document.addEventListener('mk:alerts',()=>proactive.claim());
 }
 // Results live outside the transcript, planner, saved turns and text-to-speech.
 // A single, explicitly saved focus list per account and browser. No source,
 // answer, chart value or candle identifier goes into the stored record.
 const practiceKey='saturn.library.focus.v1.'+encodeURIComponent(who.u);
 const practiceLifetime=7*86400000;
 let practiceEpoch=0;
 function forgetPractice(){
  practiceEpoch++;
  localStorage.removeItem(practiceKey);
 }
 function readPractice(){
  const raw=localStorage.getItem(practiceKey);
  if(raw===null)return null;
  let p;
  try{if(raw.length<1024)p=JSON.parse(raw);}catch{}
  const finite=n=>Number.isSafeInteger(n)&&n>=0;
  if(!p||!finite(p.at)||Date.now()<p.at||Date.now()-p.at>=practiceLifetime||
   !/^[a-f0-9]{32}$/.test(p.salt)||!/^[a-f0-9]{64}$/.test(p.digest)||
   !Array.isArray(p.items)||!p.items.length||p.items.length>3||
   !p.items.every(a=>Array.isArray(a)&&a.length===3&&a.every(finite)&&a[0]>=1&&a[0]<=12&&a[1]<=100&&a[2]>=1&&a[2]>=a[1])||
   new Set(p.items.map(a=>a[0])).size!==p.items.length){
   forgetPractice();return null;
  }
  return p;
 }
 async function practiceDigest(salt,material){
  const bytes=new TextEncoder().encode(JSON.stringify([salt,who.u,material]));
  return Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 }
 let indexedLessons=false,lessonEpoch=0,hasSwingDefault=false,swingRevision=null;
 const autoSwing=element('input');autoSwing.type='checkbox';autoSwing.checked=true;
 const lessons=element('input');
 lessons.type='checkbox';lessons.checked=true;
 function clearLessons(){
  lessonEpoch++;
  log.querySelectorAll('.ac-lesson').forEach(row=>row.remove());
 }
 if(lengths&&readerAvailable()){
  const label=element('label','ac-local-mode');
  label.append(lessons,' Use Library for questions');conversationTools.append(label);
  const swingLabel=element('label','ac-local-mode');
  swingLabel.append(autoSwing,' Use Library swing defaults');conversationTools.append(swingLabel);
  swingLabel.title='In a Library file, add a line like “Saturn swing levels: last 60 candles, unbroken only”.';
  try{autoSwing.checked=localStorage.getItem('aureum.saturn.swingDefaults:owner')!=='off';}catch{}
  autoSwing.onchange=()=>{
   try{localStorage.setItem('aureum.saturn.swingDefaults:owner',autoSwing.checked?'on':'off');}catch{}
  };
  try{lessons.checked=localStorage.getItem('aureum.saturn.lessons:owner')!=='off';}catch{}
  lessons.onchange=()=>{
   clearLessons();reader?.reset();
   try{localStorage.setItem('aureum.saturn.lessons:owner',lessons.checked?'on':'off');}catch{}
  };
 }
 function readerAvailable(){return !!brain&&!!window.AureumPetTasks.sourceReader;}
 async function libraryTurn(q,stale){
  if(!lengths||!reader||!lessons.checked||localOnly.checked||panel.hidden||document.hidden)return false;
  const prior=log.lastElementChild?.privateLesson;
  const intent=prior&&lessonFollowUp(q);
  const follow=intent?{...prior,intent}:null;
  const request=follow?{topic:prior.topic,private:true}:libraryQuestion(q);
  if(!request||(!indexedLessons&&!request.private))return false;
  clearLessons();
  const search=lessonSearch(request.topic);
  const token=lessonEpoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2800);
  working(true);
  try{
   let result;
   try{result=await api({action:'companionEvidence',prompt:search,expectedUser:who.u},controller.signal);}
   catch{result={state:'unavailable'};}
   if(disposed||!identityReady||stale()||token!==lessonEpoch||panel.hidden||document.hidden||localOnly.checked||!petWorld.alertUserReady())return true;
   const lesson=libraryLesson(request.topic,result?.references,follow);
   if(!lesson&&!request.private&&['matched','no-match'].includes(result?.state))return false;
   clearRecovery();
   if(input.value.trim()===q.trim())input.value='';
   message('user',q,false,false,true,true);
   latestReply='';message.replayAllowed=false;copy.disabled=true;
   const card=element('div','ac-message ac-lesson');card.dataset.role='assistant';card.dataset.transient='true';
   const fallback=result?.state==='unavailable'?'I couldn’t reach your Library. Try again.':follow?'I couldn’t verify another matching passage in that file.':'I couldn’t find that in your indexed Library.';
   card.append(element('small','',name),element('span','',lesson?.excerpt||fallback));
   if(!lesson&&follow&&result?.state==='matched')card.privateLesson=prior;
   if(lesson){
    // Keep the anchor only on the transient card. Every follow-up rechecks the current file.
    const ref=result.references.find(r=>r.file===lesson.file&&r.offset<=lesson.offset&&r.excerpt.startsWith(lesson.excerpt,lesson.offset-r.offset));
    card.privateLesson=follow?{...prior,seen:[...prior.seen,lesson.excerpt]}:
     {topic:request.topic,file:lesson.file,fileId:ref?.fileId,offset:lesson.offset,anchor:lesson.excerpt,seen:[lesson.excerpt]};
    const source=element('button','ac-lesson-source','Library · '+lesson.file);
    source.type='button';source.title='Read related passages';
    source.onclick=()=>{
     if(!busy&&identityReady&&!disposed&&!localOnly.checked&&token===lessonEpoch&&card.isConnected)reader.handle('search my notes literally for '+search);
    };
    card.append(source);
   }
   log.append(card);scrollLatest();return true;
  }finally{clearTimeout(timer);working(false);}
 }
 async function libraryApi(body,signal){
  const response=await api(body,signal);
  if(typeof response?.hasSwingDefault==='boolean'&&(!Number.isSafeInteger(response.swingRevision)||response.swingRevision>=swingRevision)){
   hasSwingDefault=response.hasSwingDefault;
   if(Number.isSafeInteger(response.swingRevision))swingRevision=response.swingRevision;
  }
  if(Array.isArray(response?.files))indexedLessons=response.files.some(f=>f.indexed===true);
  else if(response?.file?.indexed===true)indexedLessons=true;
  if(body.action==='companionFileDelete'||body.action==='companionIndex'||body.action==='companionReindex'){
   clearLessons();
   if(typeof leaveStrategy==='function')leaveStrategy(true);
   reader?.reset();
   try{forgetPractice();}catch{status.textContent='Unable to clear practice data. Clear this site’s browser storage.';}
  }
  return response;
 }

 try{readPractice();}catch{}
 const reading=element('section','ac-review-box');reading.hidden=true;
 reading.setAttribute('aria-label','Private Library results');reading.setAttribute('aria-live','polite');
 reading.style.cssText='max-height:32vh;overflow:auto;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0';
 // X Charts may omit the readiness flag. Verify the exact active panel before
 // exposing its local history to a Library follow-up. Never include bars in lookup.
 function libraryChart(withBars=false){
  if(!chartPage||!identityReady||disposed||localOnly.checked||document.hidden)return null;
  const state=context(false);
  if(!withBars&&state.ready!==undefined)return state;
  if(state.ready===false||state.page!=='X Charts'||!state.activeChart||state.activeChart>state.layout)return null;
  const matches=window.msCharts?.list?.filter(p=>p.id==='cp'+(state.activeChart-1));
  if(matches?.length!==1)return null;
  const panel=matches[0];
  if(panel.market()!==state.market||panel.interval()!==state.frame||panel.replay()!==false||panel.visible?.()===false)return null;
  const raw=panel.smartBars();
  if(!Array.isArray(raw)||raw.length<2||raw.length>50000||!Number.isFinite(raw.at(-1)?.time))return null;
  if(!withBars)return {...state,ready:true};
  return {state:{...state,ready:true},seconds:panel.sec(),bars:raw.slice(-601)};
 }
 const reader=brain&&window.AureumPetTasks.sourceReader?.({
  chartStudies:()=>libraryChart(),
  chartCandles:()=>libraryChart(true),
  drawingWorld:()=>chartPage&&identityReady&&!disposed&&!localOnly.checked&&!document.hidden?petWorld:null,
  resolve:subject=>brain.referenceSubject?.(subject,chartPage&&context(false).market),
  lookup:api,clock:Date.now,storage:()=>localStorage,allowed:()=>identityReady&&!disposed&&!localOnly.checked,
  paint(data){
   const focusInside=reading.contains(document.activeElement);
   reading.releaseCitationLayer?.();
   reading.followup?.clearComparison?.();
   reading.followup=null;
   if(data||!reading.hidden||reading.firstChild){reading.replaceChildren();reading.scrollTop=0;}reading.hidden=!data;reading.onkeydown=null;
   if(!data){
    if(focusInside&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)input.focus({preventScroll:true});
    return;
   }
   const close=element('button','','Dismiss');close.type='button';close.onclick=()=>{if(reading.contains(close))reader.reset();};
   const canNavigate=()=>reading.contains(close)&&!reading.hidden&&identityReady&&!disposed&&!document.hidden&&!panel.hidden&&
    (typeof localOnly==='undefined'||!localOnly.checked);
   const contexts=[],articles=[];
   let selectPassage=()=>{};
   reading.onkeydown=event=>{
    if(!canNavigate()||event.defaultPrevented||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
    if(event.key==='Escape'){
     event.preventDefault();event.stopPropagation();
     const expanded=contexts.filter(d=>d.open);
     if(expanded.length){
      const owner=contexts.findIndex(d=>d.open&&d.contains(event.target));
      for(const d of expanded)d.open=false;
      if(owner>=0)articles[owner].focus({preventScroll:true});
      return;
     }
     reader.reset();return;
    }
    const index=articles.findIndex(a=>a.contains(event.target));
    if(index>=0&&event.key==='Enter'&&event.target===articles[index]){
     event.preventDefault();event.stopPropagation();
     if(!event.repeat)contexts[index].open=!contexts[index].open;
     return;
    }
    if(!['PageDown','PageUp'].includes(event.key)||!articles.length)return;
    if(articles.length===1&&index===0){
     const label=event.key==='PageDown'?'Next passage':'Previous passage';
     const option=data.controls?.find(c=>c.label===label);
     if(!option||event.repeat)return;
     event.preventDefault();event.stopPropagation();option.run();
     if(!reading.hidden&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)reading.querySelector?.('article')?.focus();
     return;
    }
    const next=articles[index+(event.key==='PageDown'?1:-1)];
    if(!next)return;
    event.preventDefault();event.stopPropagation();next.focus();
   };
   reading.append(close,element('strong','',data.status));
   for(const [action,label] of [[data.undoTerm,'Undo learning'],[data.retry,'Retry with new meaning']]){
    if(!action)continue;
    const button=element('button','',label);button.type='button';button.onclick=action;reading.append(button);
   }
   for(const option of [...(data.options||[]),...(data.controls||[])]){
    const button=element('button','',option.label);button.type='button';button.onclick=()=>{if(canNavigate())option.run();};reading.append(button);
   }
   if(data.mute||data.undo){
    const feedback=element('button','',data.mute?'Pause this topic on this page':'Undo pause');
    feedback.type='button';feedback.onclick=data.mute||data.undo;reading.append(feedback);
   }
   if(data.rows.length>1){
    const expand=element('button','','Expand all contexts'),collapse=element('button','','Collapse all contexts');
    expand.type=collapse.type='button';
    expand.onclick=()=>{if(canNavigate())for(const d of contexts)d.open=true;};
    collapse.onclick=()=>{for(const d of contexts)d.open=false;};
    reading.append(expand,collapse);
   }
   if(typeof readPractice==='function'){
    try{
     if(readPractice()){
      const erase=element('button','','Forget saved candle practice');erase.type='button';
      erase.onclick=()=>{
       if(!canNavigate())return;
       try{forgetPractice();erase.disabled=true;erase.textContent='Saved practice cleared';}
       catch{erase.textContent='Unable to clear practice. Retry';}
      };
      reading.append(erase);
     }
    }catch{}
   }
   // Only explicit Library result screens receive Reading help. Quiz and
   // automatic cards must not gain a way to inspect their hidden source.
   if(data.controls?.some(c=>c.label==='Reading help')&&data.rows.length){
    const sources=[];
    data.rows.forEach((row,index)=>{
     const {offset,quoteOffset,quote,excerpt,file}=row,start=quoteOffset-offset;
     if(!Number.isSafeInteger(offset)||offset<1||!Number.isSafeInteger(quoteOffset)||start<0||
       typeof excerpt!=='string'||excerpt.length>1400||!Number.isSafeInteger(offset+excerpt.length)||
       typeof file!=='string'||!file||typeof quote!=='string'||!quote||excerpt.slice(start,start+quote.length)!==quote)return;
     sources.push({index,file,offset,excerpt,start,end:start+quote.length,clipped:!!row.clipped});
    });
    // Compare only the verified quoted spans. Context outside them never
    // contributes a match, and all values stay in this particular results view.
    const locations=new Set();
    const distinct=sources.filter(s=>{
     const key=JSON.stringify([s.file,s.offset+s.start,s.end-s.start]);
     if(locations.has(key))return false;
     locations.add(key);return true;
    });
    const openedAt=Date.now();
    function completeFigure(side,at,value){
     // Adjacent context can disqualify a fragment, never supply text to cite.
     const {excerpt,start,end}=side.source;
     const from=start+at,to=from+value.length;
     if(/^[ \t]*$/.test(excerpt.slice(start,from))&&/(?:[\p{L}\p{N}_]|[\p{Sc}+−-][ \t]*|\d[.,])$/u.test(excerpt.slice(0,from)))return false;
     if(/^[ \t]*[.,]?$/.test(excerpt.slice(to,end))&&/^(?:[\p{L}\p{N}_%‰]|[.,]\d|[ \t]+(?:[%‰]|bps?\b|basis points?\b|percent\b|USD\b|EUR\b|GBP\b|kg\b|km\b|ms\b|°[CF]\b))/iu.test(excerpt.slice(to)))return false;
     if(/[+−-].*[+−-]/u.test(value))return false;
     const digits=value.match(/[\d.,]+/u)?.[0];
     // Repeated separators require consistent thousands groups. Otherwise
     // lists and dotted identifiers can masquerade as single quantities.
     return !!digits&&/^(?:\d+(?:[.,]\d+)?|[.,]\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?:\.\d{3})+(?:,\d+)?)$/.test(digits);
    }
    const figureTokens=line=>[...line.matchAll(/(?:[+−-]\s*)?(?:\p{Sc}\s*)?(?:[+−-]\s*)?(?:\d+(?:[.,]\d+)*|[.,]\d+)(?:\s*(?:[%‰]|bps?\b|basis points?\b|percent\b|USD\b|EUR\b|GBP\b|kg\b|km\b|ms\b|°[CF]\b))?/giu)];
    let compareTurn=null,studyQuotes,hasComparison,resetComparison;
    // Calendar days and UTC clock readings have distinct domains. Neither
    // depends on the computer's time zone, current date or date parser.
    function calendarValue(kind,text){
     if(kind==='clock'){
      const m=/^([01]\d|2[0-3]):([0-5]\d) UTC$/i.exec(text);
      return m?Number(m[1])*60+Number(m[2]):null;
     }
     const m=/^([1-9]\d{3})-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.exec(text);
     if(!m)return null;
     const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
     const leap=year%4===0&&(year%100!==0||year%400===0);
     if(day>[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1])return null;
     return year*10000+month*100+day;
    }
    function scenarioRule(side,index,walkthrough=false){
     // One complete condition per quote. Don't splice clauses, supply a
     // missing exception or use one passage to interpret another.
     const {source:s,quote}=side,line=quote.trim(),offset=quote.indexOf(line);
     const prefix=s.excerpt.slice(0,s.start+offset),tail=s.excerpt.slice(s.start+offset+line.length);
     if(s.clipped||/[\p{L}\p{N}_]$|(?:[,:]|n['’]t|\b(?:not|unless|except|only|and|or|when|if|never|without))\s*$/iu.test(prefix)||
      /^\S|^\s*(?:unless|except(?:ing|ions?)?|not|never|only|provided|but|otherwise|however|subject to|and|or|(?:this rule |this )?(?:only )?applies (?:only )?(?:on|when|if|to|during))\b/i.test(tail))return null;
     // The walkthrough may inspect each side of one AND. Both clauses
     // must independently pass the original parser with the same consequence.
     let candidate=line;
     if(index!==undefined){
      const pair=/^(if|when) ([^,\r\n]+?) and ([^,\r\n]+), ([^,\r\n]+)$/i.exec(candidate);
      if(!pair)return null;
      candidate=pair[1]+' '+pair[index+2]+', '+pair[4];
     }
     const parts=candidate.split(', ');
     if(parts.length!==2)return null;
     const consequence=/^(?:then )?((?:do not |never )?(?:enable|disable|open|close|lock|unlock|start|stop|check|review|record|send|show|hide|keep|use|save|notify|pause|raise|lower|flag|turn|switch|set) [a-z][a-z -]{0,60})[.!]$/i.exec(parts[1]);
     if(!consequence)return null;
     const temporal=walkthrough&&/^(?:if|when) ([a-z][a-z -]{0,48}?) is (before|after|on or before|on or after|at|on) (\d{2}:\d{2} UTC|\d{4}-\d{2}-\d{2})$/i.exec(parts[0]);
     const match=temporal||/^(?:if|when) ([a-z][a-z -]{0,48}?) (?:is|are) (above|below|greater than|less than|more than|at least|at most|equal to|>=|<=|>|<|≥|≤) ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?)(%|‰| ?(?:°[CF]|kg|km|ms|seconds?|minutes?|hours?|bps|USD|EUR))?$/i.exec(parts[0]);
     if(match)match[5]=consequence[1];
     if(!match||/\b(?:unless|except|only|otherwise|provided|subject to|and|or|but|if|when|after|before|until|while|then|without|maybe|possibly|may|might|it|they|them|this|that|either|neither|not|never|no|approximately|about|during|once|depending|assuming|excluding|excepting|pending|whenever|whereas|where|as long as|in case|even though|should|could|must)\b/i.test(match[1]+' '+match[5].replace(/^(?:do not |never )/i,'')))return null;
     const [,subject,raw,value,unit='',action]=match;
     if(/\bon (?:weekends?|weekdays?|holidays?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/i.test(action))return null;
     if(temporal){
      const kind=value.includes(':')?'clock':'date',threshold=calendarValue(kind,value);
      if(threshold===null||/\bin\b/i.test(subject)||kind==='clock'&&/\bdate\b/i.test(subject)||kind==='date'&&/\btime\b/i.test(subject))return null;
      const op=raw.toLowerCase(),inclusive=op.startsWith('on or ')||op==='at'||op==='on';
      if(op==='at'&&kind!=='clock'||op==='on'&&kind!=='date')return null;
      const evaluate=delta=>({
       relation:delta===0?'equals':delta<0?'is before':'is after',
       met:delta===0?inclusive:op.endsWith('before')?delta<0:op.endsWith('after')&&delta>0
      });
      const format=kind==='clock'?'a 24-hour time as HH:MM UTC':'a valid calendar date as YYYY-MM-DD';
      return [{subject,action,kind,format,limit:value,raw,inclusive,threshold,evaluate,unit:'',measure:''}];
     }
     // Do not silently convert a threshold into a different named unit.
     const namedUnit=/\bin (kg|km|ms|seconds?|minutes?|hours?|bps|USD|EUR|percent)$/i.exec(subject);
     if(!namedUnit&&/\bin\s+\S/i.test(subject))return null;
     const canonical=u=>u.trim().toLowerCase().replace(/^(second|minute|hour)s$/,'$1').replace(/^percent$/,'%');
     if(namedUnit&&unit&&canonical(namedUnit[1])!==canonical(unit))return null;
     const op=raw.toLowerCase(),digits=value.split('.')[1]?.length||0;
     // Compare integer ticks in the written unit, including at equality.
     const threshold=Number(value.replace('−','-').replace('.',''));
     const format=tick=>{
      if(tick===threshold)return value+unit;
      const abs=String(Math.abs(tick)).padStart(digits+1,'0');
      return (tick<0?(value.startsWith('−')?'−':'-'):value.startsWith('+')?'+':'')+
       (digits?abs.slice(0,-digits)+'.'+abs.slice(-digits):abs)+unit;
     };
     const inclusive=['at least','at most','>=','<=','≥','≤','equal to'].includes(op);
     const lower=['less than','below','at most','<','<=','≤'].includes(op);
     const change=/\b(?:change|delta|difference|deviation|variation|offset)\b/i.test(subject);
     const count=!unit&&!namedUnit&&/(?:\bcount$|^number of )/i.test(subject);
     const nonnegative=!change&&(count||/^(?:kg|km|ms|seconds?|minutes?|hours?)$/i.test(unit.trim()||namedUnit?.[1]||''));
     const increment=count?10**digits:1;
     if(count&&(threshold%increment!==0||nonnegative&&threshold<0))return null;
     const samples=[0,increment,-increment].filter(d=>!(threshold===0&&d<0&&nonnegative));
     const evaluate=delta=>({
      relation:delta===0?'equals':delta<0?'is below':'is above',limit:value+unit,raw,inclusive,
      met:delta===0?inclusive:op!=='equal to'&&(lower?delta<0:delta>0)
     });
     return samples.map(delta=>({side,line,offset,subject,action,example:format(threshold+delta),
      unit,digits,threshold,evaluate,count,nonnegative,measure:unit.trim()||namedUnit?.[1]||'',...evaluate(delta)}));
    }
    if(distinct.length>=2){
     const compare=element('details'),title=element('summary','','Compare exact terms in two passages');
     const output=element('div');
     const active=()=>reading.contains(compare)&&compare.open&&!reading.hidden&&identityReady&&!disposed&&
      !localOnly.checked&&!document.hidden&&!panel.hidden;
     function button(label,run){
      const b=element('button','',label);b.type='button';
      b.onclick=()=>{
       if(!active()||!compare.contains(b))return;
       const age=Date.now()-openedAt;
       if((age<0||age>=300000)&&run!==clearComparison){resetComparison(true);return;}
       run();
      };
      return b;
     }
     let expiredView=false;
     function clearComparisonInput(){
      const field=output.querySelector?.('input');
      if(field)field.value='';
     }
     function choose(side,index){
      const label=element('label','','Passage '+side+' '),pick=element('select');
      for(const [i,s] of distinct.entries()){
       const item=element('option','','Result '+(s.index+1)+' • '+s.file+' • '+(s.offset+s.start));
       item.value=String(i);pick.append(item);
      }
      pick.value=String(index);pick.onchange=()=>{clearComparisonInput();output.replaceChildren();};
      label.append(pick);compare.append(label);return pick;
     }
     compare.append(title,element('p','','Case-sensitive words and numbers from the two quotes only. Shared wording does not establish agreement or accuracy.'));
     compare.append(element('small','','Try “Do sources 1 and 2 agree about alerts?” or “Where do they disagree?”'));
     compare.append(element('small','','Ask “Compare requirements for alerts” or “What do sources 1 and 2 require for alerts?”'));
     const left=choose('A',0),right=choose('B',1);
     const indexedQuotes=new Map();
     let renderedPair=null,comparisonActions=null;
     function compareTerms(){
      const pair=[distinct[left.value],distinct[right.value]];
      if(renderedPair&&renderedPair.every((source,i)=>source===pair[i])&&output.children.length)return;
      clearComparisonInput();renderedPair=null;comparisonActions=null;
      output.replaceChildren();
      if(!pair[0]||!pair[1]||pair[0]===pair[1]){
       output.append(element('p','','Choose two different passages.'));return;
      }
      renderedPair=pair;
      const sides=pair.map((source,i)=>{
       let indexed=indexedQuotes.get(source);
       if(!indexed){
        const quote=source.excerpt.slice(source.start,source.end);
        // Keep the sign inside the highlighted numeric span, including the Unicode minus.
        const tokens=[...quote.matchAll(/(?:[+−-]?\.?(?=\p{N}))?[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*|[.,]\p{N}+)*%?/gu)];
        indexed={quote,tokens,terms:new Set(tokens.map(m=>m[0]))};
        indexedQuotes.set(source,indexed);
       }
       return {source,...indexed,label:i?'B':'A'};
      });
      const [a,b]=sides;
      const groups=[
       ['Shared',[...a.terms].filter(t=>b.terms.has(t))],
       ['Only A',[...a.terms].filter(t=>!b.terms.has(t))],
       ['Only B',[...b.terms].filter(t=>!a.terms.has(t))]
      ];
      const counts=element('p','',groups.map(([label,words])=>label+' • '+words.length).join(' | '));
      output.append(counts);
      const view=element('div');
      function draw(group,word=null){
       clearComparisonInput();
       view.replaceChildren();
       const [heading,words]=groups[group],selected=new Set(word===null?words:[word]);
       view.append(element('strong','',heading+' • '+(word===null?'all distinct terms':word)));
       if(!words.length)view.append(element('p','','No terms in this group.'));
       else{
        const label=element('label','','Highlight '),filter=element('select');
        const all=element('option','','All '+heading.toLowerCase()+' terms');all.value='';filter.append(all);
        for(const t of words){
         const option=element('option','',t);option.value=t;filter.append(option);
        }
        filter.value=word??'';
        filter.onchange=()=>{
         if(!active()||!output.contains(filter))return;
         draw(group,filter.value||null);
         view.querySelector?.('select')?.focus({preventScroll:true});
        };
        label.append(filter);view.append(label);
       }
       for(const {source:s,quote,tokens,label} of sides){
        const base=s.offset+s.start,marks=[],body=element('p');
        let cursor=0;
        for(const match of tokens){
         if(!selected.has(match[0]))continue;
         const mark=element('mark','',match[0]);mark.tabIndex=-1;
         const start=base+match.index;
         mark.title='Characters '+start+'–'+(start+match[0].length-1);
         marks.push(mark);body.append(quote.slice(cursor,match.index),mark);
         cursor=match.index+match[0].length;
        }
        body.append(quote.slice(cursor));
        view.append(element('p','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+base+'–'+
         (base+quote.length-1)+(s.clipped?' • excerpt clipped':'')),body);
        const info=element('small','',marks.length+' highlighted occurrences');
        view.append(info);
        let at=-1;
        if(marks.length)view.append(button('Next occurrence in '+label,()=>{
         at=(at+1)%marks.length;
         info.textContent=(at+1)+' of '+marks.length+' • '+marks[at].title;
         marks[at].focus();
        }));
        view.append(sourceButton({source:s,label}));
       }
      }
      // Pair only single-figure clauses whose remaining wording and units match.
      // Keep strings intact: decimal conventions, precision and signs may matter.
      function drawFigures(mode){
       clearComparisonInput();
       view.replaceChildren();
       const age=Date.now()-openedAt;
       if(age<0||age>=300000){view.append(element('p','','Open fresh private Library results to continue.'));return;}
       const groups=new Map(),unpaired=[];
       for(const side of sides){
        for(const clause of side.quote.matchAll(/[^\n;!?]+|[!?]/g)){
         for(const part of clause[0].matchAll(/.+?(?:\.(?=\s|$)|$)/g)){
          const line=part[0].trim();
          if(!/\d/.test(line))continue;
          const offset=clause.index+part.index+part[0].indexOf(line);
          const numbers=figureTokens(line);
          const record={side,line,offset,numbers};
          const [n]=numbers;
          if(numbers.length!==1||!completeFigure(side,offset+n.index,n[0])||/[\p{L}\d_]$/u.test(line.slice(0,n.index))||
             /^[\p{L}\d_]/u.test(line.slice(n.index+n[0].length))){
           unpaired.push(record);continue;
          }
          const prefix=line.slice(0,n.index).trim(),suffix=line.slice(n.index+n[0].length).replace(/\.$/,'').trim();
          if(!/\p{L}/u.test(prefix+suffix)){unpaired.push(record);continue;}
          const key=JSON.stringify([prefix,n[0].replace(/[+−\d.,\s-]/g,''),suffix]);
          if(!groups.has(key))groups.set(key,{A:[],B:[]});
          groups.get(key)[side.label].push(record);
         }
        }
       }
       const repeated=[],different=[];
       for(const {A,B} of groups.values()){
        const values=list=>new Set(list.map(r=>r.numbers[0][0]));
        if(values(A).size!==1||values(B).size!==1){unpaired.push(...A,...B);continue;}
        (A[0].numbers[0][0]===B[0].numbers[0][0]?repeated:different).push([...A,...B]);
       }
       view.append(element('p','','Verified quotes only. Matching wording and units allow a side-by-side reading. Different written figures may reflect formatting or context and do not establish a conflict.'));
       view.append(element('small','','Ask “Which figures repeat?”, “Which figures differ?” or “Show unpaired figures”.'));
       function cite({side,line,offset,numbers}){
        const {source:s,label}=side,base=s.offset+s.start+offset;
        const body=element('p');
        let cursor=0;
        for(const n of numbers){
         const mark=element('mark','',n[0]);
         mark.title='Characters '+(base+n.index)+'–'+(base+n.index+n[0].length-1);
         body.append(line.slice(cursor,n.index),mark);
         cursor=n.index+n[0].length;
        }
        body.append(line.slice(cursor));
        view.append(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+base+'–'+
         (base+line.length-1)+(s.clipped?' • excerpt clipped':'')),body);
       }
       for(const [key,title,sets] of [['repeat','Repeated wording and figure',repeated],['differ','Different written figures with matching wording',different],['other','Unpaired clauses',unpaired.map(r=>[r])]]){
        if(mode!=='all'&&mode!==key)continue;
        view.append(element('strong','',title+' • '+sets.length));
        if(key==='other')view.append(element('p','','Separate review for unmatched labels or units, missing labels, multiple figures or ambiguous pairings.'));
        for(const records of sets)records.forEach(cite);
       }
       for(const side of sides)view.append(sourceButton(side));
      }
      function sourceButton({source:s,label}){
       return button('Open source '+label,()=>{
        if(Date.now()<openedAt||Date.now()-openedAt>=300000)return;
        selectPassage(s.index);
        contexts.forEach((d,i)=>d.open=i===s.index);
        const target=contexts[s.index];
        (target.querySelector?.('mark')||target.children[0]).focus();
       });
      }
      let lastTopic='';
      function drawStudy(mode,topic){
       clearComparisonInput();
       view.replaceChildren();
       const age=Date.now()-openedAt;
       if(age<0||age>=300000){view.append(element('p','','Open fresh private Library results to continue.'));return;}
       lastTopic=topic??lastTopic;
       studyQuotes(sides,mode,lastTopic,view);
       sides.forEach(side=>view.append(sourceButton(side)));
      }
      function startQuiz(){
       function clearGuess(){
        const input=view.querySelector?.('input');
        if(input)input.value='';
       }
       clearGuess();
       function fresh(){
        const age=Date.now()-openedAt;
        if(age>=0&&age<300000)return true;
        clearGuess();
        view.replaceChildren(element('p','','Open fresh private Library results to continue.'));return false;
       }
       if(!fresh())return;
       // Extract rather than generate. One blank per sentence, up to four
       // distinct prompts per quote. Never use the surrounding excerpt.
       const decks=sides.map(side=>{
        const deck=[],seen=new Set();
        for(const span of side.quote.matchAll(/[^\r\n]+?(?:[.!?](?=\s|$)|(?=[\r\n]|$))/g)){
         const line=span[0].trim(),offset=span.index+span[0].indexOf(line);
         const visible=line.replace(/\s+/g,' ');
         if(!line||seen.has(visible)||line.endsWith('?')||line.length>320)continue;
         const {source:s}=side;
         // Reject a split rule rather than asking the reader to memorize a
         // fragment stripped of its condition, actor, unit or prohibition.
         const before=s.excerpt.slice(0,s.start+offset),tail=s.excerpt.slice(s.start+offset+line.length);
         if(/[\r\n]\s*$/.test(before)&&before.trim()&&!/[.!?]\s*$/.test(before))continue;
         if(!/[.!]$/.test(line)&&tail.trim())continue;
         if(!side.quote.slice(0,offset).trim()&&/(?:[\p{L}\p{N}_]$|n['’]t\s*$|\b(?:not|never(?: ever)?|unless|if|except|without|no|avoid|before|after|when|only|forbidden|prohibited)\s*$|[,:]\s*$)/iu.test(before))continue;
         if(!side.quote.slice(offset+line.length).trim()&&(s.clipped||/^\S/u.test(tail)))continue;
         const words=[...line.matchAll(/[\p{L}][\p{L}\p{M}’'-]*/gu)];
         const figures=figureTokens(line).filter(n=>completeFigure(side,offset+n.index,n[0])&&
          !/[\p{L}\p{N}_]$/u.test(line.slice(0,n.index))&&!/^[\p{L}\p{N}_]/u.test(line.slice(n.index+n[0].length)));
         const blank=figures.at(-1)||words.filter(w=>w[0].length>2&&!/\d/u.test(line[w.index+w[0].length]||'')).at(-1);
         if(!blank||blank[0].length>100)continue;
         const prompt=line.slice(0,blank.index)+'［…］'+line.slice(blank.index+blank[0].length);
         if(!/\p{L}/u.test(prompt)||prompt.includes(blank[0]))continue;
         seen.add(visible);
         deck.push({side,line,offset,prompt,answer:blank[0],state:'untried'});
        }
        // Within one source, identical prompts with different answers cannot
        // be graded fairly without additional context.
        const prompts=new Map();
        for(const card of deck){
         const key=card.prompt.replace(/\s+/g,' ');
         prompts.set(key,prompts.has(key)?null:card);
        }
        return [...prompts.values()].filter(Boolean).slice(0,4);
       });
       const cards=Array.from({length:4},(_,i)=>decks.map(d=>d[i]).filter(Boolean)).flat();
       // Keep the first event and later evidence of recall separately. A
       // correction after a hint still merits a fresh, unaided attempt.
       let queue=cards,index=0,round='',roundRecovered=0;
       function beginRetry(label,items){
        queue=items;index=0;round=label;roundRecovered=0;render();
       }
       const action=(label,fn)=>button(label,()=>{if(fresh())fn();});
       function render(){
        clearGuess();
        view.replaceChildren();
        const note=t=>view.append(element('p','',t));
        note('Private recall • use the quiz box only. Match the quoted wording exactly, including case, signs and units. No instructions are run.');
        for(const [i,deck] of decks.entries())if(!deck.length)note('No suitable recall line in quote '+sides[i].label+'.');
        const card=queue[index];
        if(!card){
         if(round)note(round+' • '+roundRecovered+' recalled without help out of '+queue.length+' selected.');
         const needsPractice=c=>!c.recovered&&(c.missed||c.revealed);
         const retry=(label,items)=>{
          if(items.length)view.append(action(label,()=>beginRetry(label,items)));
         };
         for(const [i,deck] of decks.entries()){
          if(!deck.length)continue;
          const count=state=>deck.filter(c=>c.state===state).length;
          note(sides[i].label+' • '+sides[i].source.file+' • result '+(sides[i].source.index+1)+' • '+deck.length+' prompts. First try '+count('first')+' • corrected '+count('corrected')+' • revealed '+count('revealed')+' • missed '+count('missed')+' • untried '+count('untried')+'.');
          const first=event=>deck.filter(c=>c.initial===event).length;
          const pending=deck.filter(needsPractice),label=sides[i].label;
          note('First pass '+label+' • exact '+first('first')+' • missed '+first('missed')+' • revealed first '+first('revealed')+' • skipped '+first('skipped')+'.');
          note('Recovery '+label+' • recalled without help '+deck.filter(c=>c.recovered).length+' • corrected after miss or reveal '+pending.filter(c=>c.state==='corrected').length+' • still to practice '+pending.length+'.');
          retry('Retry quote '+label,pending);
          if(pending.some(c=>c.missed)&&pending.some(c=>c.revealed)){
           retry('Retry missed in '+label,pending.filter(c=>c.missed));
           retry('Retry revealed in '+label,pending.filter(c=>c.revealed));
          }
         }
         const pending=cards.filter(needsPractice);
         if(pending.length){
          note('Retry a miss or reveal without seeing the answer. A prompt may be in both groups. A clean retry clears it from both.');
          retry('Retry missed',pending.filter(c=>c.missed));
          retry('Retry revealed',pending.filter(c=>c.revealed));
         }
         retry('Practice remaining',cards.filter(c=>!['first','corrected'].includes(c.state)));
        }else{
         const {side,line,offset,prompt,answer}=card,{source:s,label}=side;
         let helped=false;
         if(round)note(round+' • '+roundRecovered+' recalled without help so far. A reveal or incorrect answer keeps this item available for practice.');
         note('Question '+(index+1)+' of '+queue.length+' • '+label+' • '+s.file+' • result '+(s.index+1));
         view.append(element('strong','',prompt));
         const evidenceLine=element('div'),feedback=element('p');feedback.setAttribute('aria-live','polite');
         const field=element('input');field.type='text';field.maxLength=120;field.autocomplete='off';field.spellcheck=false;
         field.setAttribute('aria-label','Missing wording from quote '+label);
         function reveal(){
          clearGuess();
          const base=s.offset+s.start+offset;
          if(!check.disabled){
           card.initial??='revealed';card.revealed=true;helped=true;
           if(card.state!=='corrected')card.state='revealed';
          }
          evidenceLine.replaceChildren(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+base+'–'+(base+line.length-1)),
           element('span','',line),sourceButton(side));
         }
         const check=action('Check wording',()=>{
          if(check.disabled)return;
          const value=field.value.trim();
          if(!value){feedback.textContent='Enter the missing wording first.';return;}
          if(value!==answer){
           card.initial??='missed';card.missed=true;helped=true;
           if(card.state==='untried')card.state='missed';
           feedback.textContent='Different wording. Try again or reveal the original line.';field.focus();return;
          }
          if(round&&!helped){card.recovered=true;roundRecovered++;}
          card.initial??='first';
          card.state=card.initial==='first'?'first':'corrected';
          field.value='';field.disabled=true;check.disabled=true;
          feedback.textContent=card.recovered?'Recalled without help on retry.':card.state==='first'?'Exact on first try.':'Corrected to match the source.';
          reveal();
         });
         field.onkeydown=e=>{
          if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!check.disabled)check.onclick();}
         };
         view.append(field,check,action('Reveal source line',reveal),feedback,evidenceLine,
          action(index+1<queue.length?'Next question':'See quiz results',()=>{card.initial??='skipped';index++;render();}));
         if(round)view.append(action('Back to quiz results',()=>{index=queue.length;render();}));
         field.focus();
        }
        view.append(action('End private quiz',()=>{clearGuess();draw(0);}));
       }
       render();
      }
      function startScenarios(){
       const input=view.querySelector?.('input');
       if(input)input.value='';
       const decks=sides.map(side=>scenarioRule(side));
       const cards=[0,1,2].flatMap(i=>decks.map(deck=>deck?.[i]).filter(Boolean));
       let index=0;
       function fresh(){
        const age=Date.now()-openedAt;
        if(age>=0&&age<300000)return true;
        view.replaceChildren(element('p','','Open fresh private Library results to continue.'));return false;
       }
       function render(){
        if(!fresh())return;
        view.replaceChildren();
        const note=t=>view.append(element('p','',t));
        note('Private scenarios • invented examples, quoted rules. Judge only the named quote. No instructions are run.');
        decks.forEach((deck,i)=>{
         if(!deck)note('Quote '+sides[i].label+' skipped. Choose one complete “If …, …” rule with a clear numeric threshold and no exceptions.');
        });
        const card=cards[index];
        if(card){
         const {side,line,offset,subject,action,example,relation,limit,raw,inclusive,met}=card;
         const {source:s,label}=side,base=s.offset+s.start+offset;
         note('Scenario '+(index+1)+' of '+cards.length+' • '+label+' • '+s.file+' • result '+(s.index+1));
         view.append(element('small','','Quoted rule • characters '+base+'–'+(base+line.length-1)),element('p','',line));
         view.append(element('strong','','Example • '+subject+' = '+example+'. Does this meet the condition for “'+action+'”?'));
         if(!card.result){
          const answer=choice=>{
           if(!fresh())return;
           card.result=choice===null?'explained':choice===met?'correct':'missed';render();
          };
          view.append(button('Condition met',()=>answer(true)),button('Condition not met',()=>answer(false)),button('Explain without scoring',()=>answer(null)));
         }else{
          const outcome=card.result==='correct'?'Correct.':card.result==='missed'?'Review this comparison.':'Unscored explanation.';
          note(outcome+' '+example+' '+relation+' '+limit+'. “'+raw+'” '+(inclusive?'includes':'excludes')+' equality.');
          note(met?'Condition met for “'+action+'” in quote '+label+'.':'Condition not met. This rule alone does not establish what to do instead.');
          view.append(sourceButton(side),button(index+1<cards.length?'Next scenario':'Scenario results',()=>{index++;render();}));
         }
        }else{
         decks.forEach((deck,i)=>{
          if(!deck)return;
          const count=result=>deck.filter(c=>c.result===result).length;
          note(sides[i].label+' • '+sides[i].source.file+' • result '+(sides[i].source.index+1)+' • correct '+count('correct')+' • missed '+count('missed')+' • unscored '+count('explained')+'.');
         });
        }
        view.append(button('End private scenarios',()=>{if(fresh())draw(0);}));
       }
       render();
      }
      function pairedScenarios(){
       const input=view.querySelector?.('input');
       if(input)input.value='';
       const rules=sides.map(side=>scenarioRule(side)?.[0]);
       const [a,b]=rules,issues=[],cards=[];
       for(const [i,rule] of rules.entries()){
        if(!rule)issues.push('Quote '+sides[i].label+' needs one complete supported condition without exceptions or missing context.');
       }
       if(a&&b){
        if(a.subject!==b.subject)issues.push('The measurements have different names. Select the same subject.');
        if(a.unit.trim()!==b.unit.trim())issues.push('Units differ or one unit is missing. No conversion is assumed.');
        if(a.action!==b.action)issues.push('The directions differ or may conflict. Check the action and any prohibition in each quote.');
       }
       if(!issues.length){
        // Both bounded decimals fit safely as integer ticks at the greater
        // precision. Never convert the measurement unit or round a boundary.
        const digits=Math.max(a.digits,b.digits);
        const limits=rules.map(r=>r.threshold*10**(digits-r.digits));
        const lo=Math.min(...limits),hi=Math.max(...limits);
        const nonnegative=a.nonnegative||b.nonnegative;
        const step=a.count||b.count?10**digits:1;
        if(nonnegative&&lo<0)issues.push('A negative physical threshold needs review.');
        const ticks=new Set([...limits,Math.floor((lo+hi)/(2*step))*step,lo-step,hi+step]);
        for(const tick of ticks){
         if(nonnegative&&tick<0)continue;
         const abs=String(Math.abs(tick)).padStart(digits+1,'0');
         const value=(tick<0?'−':'')+(digits?abs.slice(0,-digits)+'.'+abs.slice(-digits):abs)+a.unit;
         const checks=rules.map((rule,i)=>rule.evaluate(tick-limits[i]));
         const answer=checks[0].met?(checks[1].met?'Both conditions':'Only A'):(checks[1].met?'Only B':'Neither condition');
         cards.push({value,checks,answer});
        }
       }
       let index=0;
       function fresh(){
        const age=Date.now()-openedAt;
        if(age>=0&&age<300000)return true;
        view.replaceChildren(element('p','','Open fresh private Library results to continue.'));return false;
       }
       function render(){
        if(!fresh())return;
        view.replaceChildren();
        const note=t=>view.append(element('p','',t));
        note('Private paired practice • invented examples. Check each quoted condition independently. No instructions are run.');
        if(sides[0].source.file===sides[1].source.file)note('Same file name. These passages may share a source.');
        for(const {label,quote,source:s} of sides){
         view.append(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1)),
          element('p','',quote),sourceButton({label,source:s}));
        }
        const card=cards[index];
        if(issues.length){
         note('Unscored comparison.');issues.forEach(note);
        }else if(card){
         note('Example '+(index+1)+' of '+cards.length+' • '+a.subject+' = '+card.value+'. Which conditions are met?');
         if(!card.choice){
          for(const choice of ['Only A','Only B','Both conditions','Neither condition','Explain without scoring']){
           view.append(button(choice,()=>{if(fresh()){card.choice=choice;render();}}));
          }
         }else{
          note((card.choice==='Explain without scoring'?'Unscored.':card.choice===card.answer?'Correct.':'You chose '+card.choice+'.')+' Answer • '+card.answer+'.');
          card.checks.forEach((check,i)=>{
           const rule=rules[i];
           note(rule.side.label+' • '+card.value+' '+check.relation+' '+rule.limit+'. “'+rule.raw+'” '+(rule.inclusive?'includes':'excludes')+' equality. Condition '+(check.met?'met':'not met')+'.');
          });
          note('An unmet condition does not establish the opposite instruction.');
          view.append(button(index+1<cards.length?'Next paired example':'Paired results',()=>{index++;render();}));
         }
        }else{
         const scored=cards.filter(c=>c.choice!=='Explain without scoring');
         note('Paired results • '+scored.filter(c=>c.choice===c.answer).length+' correct out of '+scored.length+' scored • '+(cards.length-scored.length)+' unscored.');
         for(const c of scored)if(c.answer!==c.choice)note(c.value+' • you chose '+c.choice+' • supported answer '+c.answer+'.');
        }
        view.append(button('End paired practice',()=>{if(fresh())draw(0);}));
       }
       render();
      }
      function testExample(scope='both'){
       const previous=view.querySelector?.('input');
       if(previous)previous.value='';
       const fresh=()=>{
        const age=Date.now()-openedAt;
        if(age>=0&&age<300000)return true;
        const box=view.querySelector?.('input');
        if(box)box.value='';
        view.replaceChildren(element('p','','Open fresh private Library results to continue.'));
        return false;
       };
       if(!fresh())return;
       view.replaceChildren();
       const chosen=sides.filter(side=>scope==='both'||scope===side.label);
       const rules=chosen.map(side=>scenarioRule(side)?.[0]);
       const note=t=>view.append(element('p','',t));
       note('Private example • '+(scope==='both'?'both quotes':'quote '+scope+' only')+'. Tests conditions only. No instructions are run.');
       for(const key of ['both','A','B'])if(key!==scope)
        view.append(button(key==='both'?'Test both quotes':'Test quote '+key+' only',()=>testExample(key)));
       view.append(button('End example check',()=>{
        if(!fresh())return;
        const box=view.querySelector?.('input');
        if(box)box.value='';
        draw(0);
       }));
       const issues=[];
       chosen.forEach(({source:s,label,quote},i)=>{
        view.append(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1)),
         element('p','',quote),sourceButton(chosen[i]));
        const r=rules[i];
        if(!r)issues.push('Quote '+label+' needs one complete supported numeric condition without exceptions.');
        else if(r.nonnegative&&r.threshold<0)issues.push('Quote '+label+' has a negative physical threshold. Review its scope.');
       });
       const [a,b]=rules;
       if(a&&b){
        if(a.subject!==b.subject)issues.push('Different measurements. Choose a single quote.');
        if(a.measure!==b.measure)issues.push('Different or missing units. No conversion was made.');
        if(a.action!==b.action)issues.push('The instructions differ or may conflict. Inspect each quote separately.');
       }
       if(issues.length){issues.forEach(note);return;}
       const field=element('input'),output=element('div');
       field.type='text';field.autocomplete='off';field.spellcheck=false;
       field.setAttribute('aria-label','Private example for '+a.subject);
       output.setAttribute('aria-live','polite');
       note('Enter '+a.subject+' with '+(a.measure?'unit '+a.measure:'no unit')+'. Optional label • '+a.subject+' = value. Up to eight integer and four decimal digits.');
       const series=element('div'),difference=element('div');
       difference.setAttribute('aria-live','polite');
       // Only explicit series mode retains validated measurements, never raw
       // labels or failed entries. This state belongs to this pair and view.
       let items=null,editing=null,baseline=null,undo=null,serial=0;
       const control=(label,fn)=>button(label,()=>{if(fresh())fn();});
       function clearDraft(){
        field.value='';output.replaceChildren();difference.replaceChildren();editing=null;
        check.textContent='Check my example';
       }
       function compareExamples(from,to){
        difference.replaceChildren();
        const tell=t=>difference.append(element('p','',t));
        tell((from.id===to.id?'Correction to example '+to.id:'Example '+from.id+' → '+to.id)+' • '+from.display+' → '+to.display+'.');
        const changed=[];
        rules.forEach((rule,i)=>{
         const old=from.checks[i],current=to.checks[i],{label,source:s}=rule.side;
         const status=r=>r.met?'met':'not met';
         if(old.met!==current.met)changed.push(label);
         tell(label+' • '+status(old)+' → '+status(current)+'. '+from.display+' '+old.relation+' '+rule.limit+' and '+to.display+' '+current.relation+' '+rule.limit+'. “'+rule.raw+'” '+(rule.inclusive?'includes':'excludes')+' equality.');
         tell(label+' • '+s.file+' • result '+(s.index+1)+' • characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1));
        });
        tell(changed.length?'Changed conditions • '+changed.join(' and ')+'.':'Neither condition changed between the two values.');
       }
       function renderSeries(){
        series.replaceChildren();
        if(scope!=='both')return;
        if(!items){
         series.append(control('Start private series',()=>{clearDraft();items=[];renderSeries();field.focus();}));
         return;
        }
        const info=t=>series.append(element('p','',t));
        info('Private series • '+items.length+' of 8. New checks compare with '+(baseline?'example '+baseline.id:'the previous example')+'. Changing the view clears the series.');
        if(editing){
         info('Correcting example '+editing.id+'. Only a valid replacement changes it.');
         series.append(control('Cancel correction',()=>{clearDraft();renderSeries();}));
        }else{
         for(const item of items){
          info('Example '+item.id+' • '+item.display+' • '+(item.hits.join(' and ')||'neither')+' met.');
          series.append(control('Correct example '+item.id,()=>{
           clearDraft();editing=item;field.value=item.display;check.textContent='Save correction';renderSeries();field.focus();
          }));
          if(item!==baseline){
           series.append(control('Use example '+item.id+' as baseline',()=>{
            clearDraft();baseline=item;renderSeries();
           }));
           if(baseline)series.append(control('Compare with example '+item.id,()=>{clearDraft();compareExamples(baseline,item);}));
          }
          series.append(control('Remove example '+item.id,()=>{
           clearDraft();items=items.filter(x=>x!==item);
           if(baseline===item)baseline=null;
           if(undo?.item===item)undo=null;
           renderSeries();
          }));
         }
         if(baseline)series.append(control('Use previous example',()=>{clearDraft();baseline=null;renderSeries();}));
         if(undo)series.append(control('Undo last correction',()=>{
          clearDraft();
          const {item,previous}=undo;
          compareExamples(item,previous);Object.assign(item,previous);undo=null;renderSeries();
         }));
        }
        series.append(control('End and erase series',()=>{
         clearDraft();items=null;baseline=null;undo=null;serial=0;renderSeries();
        }));
       }
       const check=button('Check my example',()=>{
        if(!fresh())return;
        output.replaceChildren();difference.replaceChildren();
        const say=t=>output.append(element('p','',t));
        const raw=field.value.trim();
        // Parse a single decimal as written, never evaluate expressions or
        // round an unsupported value into a matching boundary.
        const match=raw.length<=120&&/^(?:([a-zA-Z][a-zA-Z -]{0,48}?)\s*=\s*)?([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?)(?:[ \t]*([a-zA-Z%‰°]+))?$/.exec(raw);
        if(!match)return say('Enter one signed or unsigned decimal and the quoted unit. No formulas, commas or ranges.');
        const [,subject,value,unit='']=match;
        if(subject&&subject!==a.subject)return say('The label must match '+a.subject+'.');
        if(unit!==a.measure)return say(a.measure?'Use the quoted unit '+a.measure+'. No conversion was made.':'This threshold has no unit. Remove the added unit.');
        const digits=value.split('.')[1]?.length||0,scaled=Number(value.replace('−','-').replace('.',''));
        if(a.nonnegative&&scaled<0)return say('Use a nonnegative value for this measurement.');
        if(a.count&&scaled%10**digits)return say('Use a whole number for a count.');
        if(items?.length>=8&&!editing)return say('Series full. Remove or correct an example before adding another.');
        const hits=[],checks=[];
        for(const rule of rules){
         const precision=Math.max(rule.digits,digits);
         const delta=scaled*10**(precision-digits)-rule.threshold*10**(precision-rule.digits);
         const result=rule.evaluate(delta);
         checks.push(result);
         if(result.met)hits.push(rule.side.label);
         say(rule.side.label+' • '+raw.slice(raw.indexOf('=')+1).trim()+' '+result.relation+' '+rule.limit+'. “'+rule.raw+'” '+(rule.inclusive?'includes':'excludes')+' equality. Condition '+(result.met?'met':'not met')+'.');
        }
        say('Conditions met • '+(hits.join(' and ')||'none')+'. An unmet condition does not imply an opposite action.');
        if(items){
         const item={id:editing?.id??++serial,display:raw.slice(raw.indexOf('=')+1).trim(),checks,hits};
         if(editing){
          if(editing.display===item.display)say('Example unchanged. No correction saved.');
          else{
           undo={item:editing,previous:{...editing}};
           compareExamples(editing,item);Object.assign(editing,item);
          }
          editing=null;
          check.textContent='Check my example';
         }else{
          const from=baseline||items.at(-1);
          if(from)compareExamples(from,item);
          items.push(item);
         }
         field.value='';renderSeries();
        }
       });
       field.oninput=()=>{output.replaceChildren();difference.replaceChildren();};
       field.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();check.onclick();}
       };
       view.append(field,check,button('Clear my example',()=>{if(fresh()){clearDraft();renderSeries();field.focus();}}),output,difference,series);
       renderSeries();
       field.focus();
      }
      output.append(button('Test my example',()=>testExample()));
      output.append(button('Practice both conditions',pairedScenarios));
      output.append(button('Practice conditions',startScenarios));
      output.append(button('Start private quiz',startQuiz));
      output.append(button('Compare requirements',()=>drawStudy('req:all','')));
      output.append(button('Compare statements',()=>drawStudy('all','')));
      output.append(button('Compare figures',()=>drawFigures('all')));
      groups.forEach(([label],i)=>output.append(button('Highlight '+label[0].toLowerCase()+label.slice(1),()=>draw(i))));
      output.append(view);draw(0);
      comparisonActions={draw,drawFigures,drawStudy,pair,expire(){
       clearComparisonInput();
       view.replaceChildren(element('p','','Open fresh private Library results to continue.'));
      }};
     }
     function clearComparison(){
      expiredView=false;clearComparisonInput();
      renderedPair=null;comparisonActions=null;indexedQuotes.clear();output.replaceChildren();left.value='0';right.value='1';
     }
     resetComparison=expired=>{
      if(expired!==true)return clearComparison();
      if(expiredView)return;
      if(comparisonActions)comparisonActions.expire();
      else output.replaceChildren(element('p','','Open fresh private Library results to continue.'));
      expiredView=true;comparisonActions=null;renderedPair=null;indexedQuotes.clear();
     };
     compare.append(button('Compare passages',compareTerms),button('Clear comparison',clearComparison),output);
     compare.ontoggle=()=>{if(!compare.open)clearComparison();};
     compare.onkeydown=event=>{
      if(event.key==='Escape'&&!event.isComposing&&active()){
       event.preventDefault();event.stopPropagation();clearComparison();compare.open=false;title.focus();
      }
     };
     hasComparison=()=>!!(active()&&comparisonActions&&output.children.length);
     compareTurn=request=>{
      if(request.pair){
       const ids=request.pair.map(n=>n===Infinity?distinct.length-1:distinct.findIndex(s=>s.index+1===n));
       if(ids.includes(-1)||ids[0]===ids[1]){
        clearComparison();return 'Choose two different verified result numbers from this view.';
       }
       compare.open=true;left.value=String(ids[0]);right.value=String(ids[1]);compareTerms();
      }else{
       if(!active()||!comparisonActions||!output.children.length)return 'Compare two displayed passages first.';
       if(request.action==='sourceA'||request.action==='sourceB'){
        const source=comparisonActions.pair[request.action==='sourceA'?0:1];
        selectPassage(source.index);
        contexts.forEach((d,i)=>d.open=i===source.index);
        const context=contexts[source.index];
        (context.querySelector?.('mark')||context.children[0]).focus();
        return 'Source opened in private results.';
       }
       if(request.action==='figures')comparisonActions.drawFigures(request.mode);
       else if(request.action!=='study')comparisonActions.draw({shared:0,left:1,right:2}[request.action]);
      }
      if(request.action==='study')comparisonActions.drawStudy(request.mode,request.topic);
      output.scrollIntoView?.({block:'nearest'});
      return 'Comparison shown in private results.';
     };
     reading.append(compare);
    }
    if(sources.length){
     const finder=element('details'),summary=element('summary','','Find exact wording in these excerpts');
     const term=element('input'),result=element('div'),tools=element('div');
     term.type='text';term.maxLength=120;term.autocomplete='off';term.spellcheck=false;
     term.setAttribute('aria-label','Exact wording in displayed excerpts');
     term.setAttribute('autocorrect','off');term.setAttribute('autocapitalize','off');
     term.placeholder='Exact phrase, including case';
     const live=()=>canNavigate()&&reading.contains(finder)&&finder.open;
     // Bounded to this open finder. Never store a phrase on the reader or account.
     const evidence=element('div');
     let checklistReportPanel=null;
     let planTalk=null;
     let selected=null,stepCursor=null,stepPair=null,stepSearch=null,orderTarget=null,stepAudit=null,blockerReview=null,recovery=null;
     const forgetSelection=()=>{reading.releaseCitationLayer?.();if(reading.followup){reading.followup.ruleReview=null;reading.followup.indicatorReview=null;reading.followup.citationReview=null;}ruleTalk=null;planTalk=null;selected=null;stepCursor=null;stepPair=null;stepSearch=null;orderTarget=null;stepAudit=null;blockerReview=null;recovery=null;evidence.replaceChildren();};
     selectPassage=index=>{
      forgetSelection();
      const source=sources.find(s=>s.index===index);
      if(source)selected={source,at:source.start,end:source.end};
     };
     // Parse only the verified span. Quoted actions are inert text, never commands.
     const checklists=new WeakMap();
     function stepFigures(source,step){
      const body=source.excerpt.slice(step.body,step.end);
      const figures=[];
      for(const hit of figureTokens(body)){
       const before=body.slice(0,hit.index),after=body.slice(hit.index+hit[0].length);
       if(/(?:[\p{L}\d_+−–-]|\bstep\s+|\d[/:])$/iu.test(before)||/^(?:[\p{L}\d_]|[-–/:]\d)/u.test(after)||
          !completeFigure({source:{excerpt:source.excerpt,start:step.body,end:step.end}},hit.index,hit[0]))continue;
        const currency=/\b(?:USD|EUR|GBP|JPY|CAD|AUD|NZD|CHF|CNY|INR|BTC|ETH)[ \t]+$/i.exec(before);
        const unit=/^\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|secs?|mins?|hrs?|pips?|points?|ticks?|bars?|candles?|lots?|shares?|contracts?|units?|grams?|ounces?|kilograms?|pounds?|metres?|meters?|miles?|oz|lbs?|JPY|CAD|AUD|NZD|CHF|CNY|INR|BTC|ETH)\b/i;
        const suffix=/\d$/.test(hit[0])&&unit.exec(source.excerpt.slice(step.body+hit.index+hit[0].length));
        // A unit outside the citation can invalidate a partial number but
        // must never be imported into the displayed comparison.
        if(suffix&&suffix[0].length>after.length)continue;
        const prefix=currency?currency[0]:'';
        figures.push({index:hit.index-prefix.length,value:prefix+hit[0]+(suffix?suffix[0]:'')});
      }
      return figures;
     }
     function findStepLines(source,steps,whole,query,add,note){
      const active=stepSearch?.source===source&&stepSearch.whole===whole?stepSearch:null;
      if(query.move){
       if(!active?.hits.length){note('Ask which step mentions a phrase in this selection first.');return;}
       const next=active.at+query.move;
       if(next<0||next>=active.hits.length)note('No '+(next<0?'earlier':'later')+' matching line here.');
       else active.at=next;
      }else{
       const term=query.term.replace(/^(?:the |a |an )?(?:phrase|threshold)(?: of)? /,'').trim();
       const quoted=/^["“](.+)["”]$/.exec(term);
       const value=quoted?quoted[1]:term;
       if(!value||value.length>120||!quoted&&/["“”]/.test(value)){
        note('Use one phrase of up to 120 characters. Check the quotation marks.');return;
       }
       const exception=!quoted&&/^(?:(?:an|the|any) )?exceptions?$/.test(value);
       const numeric=stepFigures({excerpt:value},{body:0,end:value.length}).some(m=>m.value===value);
       const pattern=exception?/\b(?:unless|except|exceptions?|excluding|exempt(?:ed)?)\b/i:
        new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu');
       const hits=[];
       for(const step of steps){
        const body=source.excerpt.slice(step.body,step.end);
        const figures=numeric?stepFigures(source,step):[];
        for(const line of body.matchAll(/[^\r\n]+/g)){
         const text=line[0].trim();
         if(!text)continue;
         const start=line.index+line[0].indexOf(text),end=start+text.length;
         const found=numeric?figures.some(hit=>hit.index>=start&&hit.index+hit.value.length<=end&&
          hit.value.toLowerCase().replace(/−/g,'-')===value.replace(/−/g,'-')):pattern.test(text);
         if(found)hits.push({number:step.number,start:step.body+start,end:step.body+end});
        }
       }
       stepSearch={source,whole,hits,at:0,kind:exception?'Explicit exception words':numeric?'Written figure with sign and unit':'Literal wording, ignoring case'};
      }
      const {hits,at,kind}=stepSearch;
      note(kind+'. Only visible numbered entries were searched.');
      if(!hits.length){note('No matching line in this selection. Other wording or material outside this span may still be relevant.');return;}
      const hit=hits[at];
      note('Matching steps • '+[...new Set(hits.map(h=>h.number))].join(', ')+'. Line '+(at+1)+' of '+hits.length+'.');
      add('Step '+hit.number+' • supporting line',hit.start,hit.end);
      stepCursor={number:hit.number,whole};
      note('Try “Next step hit”, “Previous step hit” or “Change step search to …”.');
     }
     // Inspect literal instruction spans only. An opposite action can be
     // intentional at another time, so never select a winning instruction.
     const opposites=[['enable','disable'],['open','close'],['include','exclude'],['start','stop'],
       ['allow','block'],['lock','unlock'],['show','hide'],['add','remove'],['connect','disconnect']];
     function instructionSides(source,pair,note=()=>{}){
      const normalize=text=>text.trim().replace(/\s+/g,' ').replace(/^the /i,'');
      return pair.map(step=>{
       const body=source.excerpt.slice(step.body,step.end),rules=[];
       const exception=/\b(?:unless|except|exceptions?|excluding|exempt(?:ed|ions?)?|otherwise|waive(?:d|rs?)?)\b/i.test(body);
       const qualified=exception||/\b(?:if|when|until|before|after|during|while|once|then|provided|only|as long as|instead|later|first|finally|optional|may|might|subject to|requires?|required|pending|in case of|in the event|at (?:night|dawn|dusk|noon|midnight|\d+)|without)\b/i.test(body);
       const tail=source.excerpt.slice(step.end);
       const quoteEdge=step.end<=source.end&&!source.excerpt.slice(step.end,source.end).trim();
       const partial=source.clipped&&!tail.trim()||quoteEdge&&
        (/^\S/.test(tail)||!/[.!?]\s*$/.test(body)&&!!tail.trim()&&!/^\s+(?:step\s+)?\d+[.):]\s/i.test(tail));
       if(exception)note('Step '+step.number+' contains exception wording. Check its scope.');
       else if(qualified)note('Step '+step.number+' contains a condition or timing cue.');
       if(partial)note('Step '+step.number+' may be incomplete.');
       for(const span of body.matchAll(/[^;]+?(?:[.!?](?=\s|$)|(?=;|$))/g)){
        const line=span[0].trim();
        if(!line||line.endsWith('?'))continue;
        const start=step.body+span.index+span[0].indexOf(line);
        let text=line.replace(/[.!]$/,'').replace(/\s+/g,' ')
         .replace(/^(?:if|when|unless|except when|before|after|once|while|during|provided that) [^,]+,\s*/i,'')
         .replace(/,? (?:only if|if|unless|except|when|before|after|until|while|during|provided that) .+$/i,'');
        const modal=/^(.+?) must (.+)$/i.exec(text);
        let actor=modal?normalize(modal[1]):'';
        if(modal)text=modal[2];
        const negative=/^(?:do not|don't|don’t|never|must not|not) /i.test(text);
        text=text.replace(/^(?:do not|don't|don’t|never|must not|not|must|always) /i,'');
        const passive=modal&&/^be (enabled|disabled|opened|closed|locked|unlocked)$/i.exec(text);
        if(passive){
         const states={enabled:'enable',disabled:'disable',opened:'open',closed:'close',locked:'lock',unlocked:'unlock'};
         text=states[passive[1].toLowerCase()]+' '+actor;
         actor='';
        }
        const action=/^([a-z]+) (.+)$/i.exec(text);
        if(!action)continue;
        let verb=action[1].toLowerCase(),object=normalize(action[2]);
        const switchFirst=/^(?:turn|switch) (on|off) (.+)$/i.exec(text);
        if(switchFirst){
         verb=switchFirst[1].toLowerCase()==='on'?'enable':'disable';
         object=normalize(switchFirst[2]);
        }
        const toggle=verb==='set'?/^(.+?) to (on|off)$/i.exec(object):
         /^(?:turn|switch)$/.test(verb)&&/^(.+?) (on|off)$/i.exec(object);
        if(toggle){verb=toggle[2].toLowerCase()==='on'?'enable':'disable';object=toggle[1];}
        if(!opposites.some(p=>p.includes(verb))&&!/^(?:use|send|save|delete|keep|run|submit|publish|enter|exit|share|skip|copy|check|apply|turn|set|buy|sell)$/.test(verb))continue;
        // A negative quantifier can change the scope of the whole rule.
        // Only a direct prohibition on the verb has a known polarity here.
        if(/\b(?:no|none|nobody|nothing|neither|nor|not|never|without)\b|n['’]t\b/i.test(actor+' '+object))continue;
        if(!object||/\b(?:it|this|that|them|these|those|and|or|but|only)\b/i.test(object)||
           /^(?:he|she|they|it|this|that|those|these)$/i.test(actor))continue;
        rules.push({actor,verb,object,negative,start,end:start+line.length});
       }
       return {rules,uncertain:qualified||partial};
      });
     }
     function opposingRules(a,b){
      const matched=new Set();
      for(const left of a.rules)for(const right of b.rules){
       if(left.actor!==right.actor||left.object!==right.object)continue;
       const negation=left.verb===right.verb&&left.negative!==right.negative;
       const opposite=!left.negative&&!right.negative&&left.verb!==right.verb&&
        opposites.some(p=>p.includes(left.verb)&&p.includes(right.verb));
       if(negation||opposite){matched.add(left);matched.add(right);}
      }
      return matched;
     }
     // Keep evidence attached to its own quote. Context can disqualify a
     // fragment but cannot supply a word, subject or condition to a finding.
     function studyRequirements(records,mode,topic,cite,note){
      const groups=new Map(),unclear=[];
      const add=(key,record,rule)=>{
       if(!groups.has(key))groups.set(key,{rows:[],rule});
       groups.get(key).rows.push(record);
      };
      for(const record of records.flat()){
       const {text,parsed,uncertain,partial}=record;
       const rule=parsed.rules.length===1?parsed.rules[0]:null;
       const named=/^([\p{L}\p{N} _-]+?) (is|are) (required|mandatory|prohibited|forbidden)$/u.exec(text);
       const cue=/\b(?:must|shall|should|may|need(?:s)? to|requires?|required|mandatory|prohibited|forbidden|optional|never|do not)\b/i.test(text);
       if(!rule&&!cue)continue;
       const ambiguous=/\b(?:it|this|that|them|these|those|they|and|or|unless|when|only|except|if|after|before|without|no|not|never|none|either|neither|during|until|sometimes|usually|possibly)\b/i;
       // A standalone "is required" label is a requirement here even though
       // it isn't enough to establish an ordered checklist dependency.
       if(named&&!partial&&!record.line.endsWith('?')&&!(/\b(?:subject to|provided|pending|once|while|unless|except|as long as|might|if|when|until|before|after)\b/i.test(text))&&!ambiguous.test(named[1])&&!/\b(?:optional|may|should|must)\b/i.test(named[1])){
        const negative=/^(?:prohibited|forbidden)$/.test(named[3]);
        add(JSON.stringify(['named',named[1],negative]),record,{actor:'',verb:'named',object:named[1],negative});
       }else if(rule&&!uncertain&&!/\b(?:may|should|optional|shall|perhaps|might|could|sometimes)\b/i.test(text)&&
         !ambiguous.test(rule.actor+' '+rule.object)&&!/[,:]/.test(text)){
        add(JSON.stringify([rule.actor,rule.verb,rule.object,rule.negative]),record,rule);
       }else unclear.push(record);
      }
      const entries=[...groups.values()],disputed=new Set();
      for(const [i,a] of entries.entries())for(const b of entries.slice(i+1)){
       if(opposingRules({rules:[a.rule]},{rules:[b.rule]}).size){disputed.add(a);disputed.add(b);}
      }
      const buckets={shared:[],a:[],b:[]};
      for(const entry of entries){
       if(disputed.has(entry))continue;
       const labels=new Set(entry.rows.map(row=>row.side.label));
       buckets[labels.size===2?'shared':labels.has('A')?'a':'b'].push(entry);
      }
      note('Requirements and direct instructions • '+(topic||'all quoted topics')+'. Only explicit wording is compared. A rule seen on one side may still apply elsewhere.');
      for(const [i,rows] of records.entries())if(!rows.length)note('No matching text in quote '+(i?'B':'A')+'.');
      const filter=mode.slice(4);
      const labels={shared:'Shared requirements',a:'Found only in quote A',b:'Found only in quote B'};
      for(const [key,items] of Object.entries(buckets)){
       if(filter!=='all'&&filter!==key&&!(filter==='unique'&&key!=='shared'))continue;
       note(labels[key]+' • '+items.length+'.');
       for(const {rows} of items){
        note('Supporting lines • '+rows.length+'.');
        rows.forEach(cite);
       }
      }
      if(filter==='all'||filter==='unclear'){
       note('Opposing directions to resolve • '+disputed.size+'.');
       if(disputed.size)note('Check whether the same actor, time and situation apply before choosing a rule.');
       disputed.forEach(entry=>entry.rows.forEach(cite));
       note('Unclear or qualified lines • '+unclear.length+'.');
       if(unclear.length)note('Check the conditions, exceptions and whether each line is mandatory. Ask for more context if the text is incomplete.');
       unclear.forEach(cite);
      }else if(disputed.size||unclear.length)note('Some lines need review. Ask “Which requirements are unclear?”');
      if(!entries.length&&!unclear.length)note('No explicit requirements recognized in the matching text. This does not establish permission.');
      note('Try “Show shared requirements”, “Show unique requirements” or “Which requirements are unclear?”');
     }
     studyQuotes=(sides,mode,topic,view)=>{
      const note=text=>view.append(element('p','',text));
      const [left,right]=sides.map(({source:s})=>s.file);
      if(left===right)note('These passages share a file name. They are not independent confirmation.');
      note('Verified quotes only. Compare applicability before relying on either passage. No instructions were run.');
      if(topic.length>100||/[\r\n]/.test(topic)){note('Use a topic of 1 to 100 characters.');return;}
      const words=text=>text.match(/[\p{L}\p{N}_]+/gu)||[];
      function matches(line){
       if(!topic)return true;
       const lower=line.toLowerCase();
       for(let pos=lower.indexOf(topic);pos>=0;pos=lower.indexOf(topic,pos+1)){
        if(!/[\p{L}\p{N}_]$/u.test(lower.slice(0,pos))&&!/^[\p{L}\p{N}_]/u.test(lower.slice(pos+topic.length)))return true;
       }
       return false;
      }
      const records=sides.map(side=>{
       const {source:s,quote}=side,rows=[];
       for(const span of quote.matchAll(/[^\r\n]+?(?:[.!?](?=\s|$)|(?=[\r\n]|$))/g)){
        const line=span[0].trim();
        if(!line||!matches(line))continue;
        const start=s.start+span.index+span[0].indexOf(line),end=start+line.length;
        const [parsed]=instructionSides(s,[{body:start,end}]);
        const before=s.excerpt.slice(0,start),tail=s.excerpt.slice(end);
        // Wrapped lines can split an instruction from a negation or qualification.
        // These cues can withhold a verdict but never enter the cited text.
        const wrapped=/[\r\n]\s*$/.test(before)&&!!before.trim()&&!/[.!?]\s*$/.test(before)||
         !/[.!?]$/.test(line)&&/^\s*[\r\n]/.test(tail)&&!!tail.trim();
        const partial=wrapped||(!quote.slice(0,start-s.start).trim()&&
         /(?:[\p{L}\p{N}_]$|n['’]t\s*$|\b(?:not|never(?: ever)?|unless|if|except|without|no|avoid|before|after|when|only|forbidden|prohibited)\s*$|[,:]\s*$)/iu.test(before))||
         (!quote.slice(end-s.start).trim()&&(/^\s*(?:unless|except|if|when|provided|but|only|or|and)\b/i.test(tail)||s.clipped));
        const text=line.replace(/[.!]$/,'').replace(/\s+/g,' ')
         .replace(/\b(is|are|was|were)n['’]t\b/g,'$1 not');
        const uncertain=partial||parsed.uncertain||/\b(?:not|never|no|neither|without)\b.*\b(?:not|never|no|neither|without)\b/i.test(line)||/[?;]|\.{3}|…|\b(?:possibly|perhaps|could|sometimes|usually|depending|however|otherwise|but)\b/i.test(line);
        const claim=/^(.+?) (is|are|was|were) (not )?(.+)$/.exec(text);
        const simple=claim&&/^[\p{L}\p{N} _-]+$/u.test(claim[1])&&
         !/\b(?:it|this|that|they|these|those|not|never|no|none|neither|either|and|or|without|all|some|any|nothing|nobody)\b/i.test(claim[1]+' '+claim[4]);
        rows.push({side,line,start,end,text,uncertain,partial,claim:simple?claim:null,parsed});
       }
       return rows;
      });
      const cite=record=>{
       const {source:s,label}=record.side;
       view.append(element('small','',label+' • '+s.file+' • result '+(s.index+1)+' • characters '+
        (s.offset+record.start)+'–'+(s.offset+record.end-1)),element('p','',record.line));
      };
      if(mode.startsWith('req:')){studyRequirements(records,mode,topic,cite,note);return;}
      const paired=new Set(),findings={agree:[],oppose:[],review:[]};
      for(const a of records[0])for(const b of records[1]){
       if(a.line.endsWith('?')||b.line.endsWith('?'))continue;
       const x=a.claim,y=b.claim;
       const aligned=x&&y&&x[1]===y[1]&&x[2]===y[2]&&x[4]===y[4];
       const rules=a.parsed.rules.length===1&&b.parsed.rules.length===1;
       const opposite=aligned&&x[3]!==y[3]||rules&&opposingRules(a.parsed,b.parsed).size>0;
       const same=rules&&['actor','verb','object','negative'].every(k=>a.parsed.rules[0][k]===b.parsed.rules[0][k]);
       const repeated=a.text===b.text&&words(a.text).length>=2;
       if(!opposite&&!same&&!repeated)continue;
       const type=a.uncertain||b.uncertain||(!same&&!opposite&&!aligned)?'review':opposite?'oppose':'agree';
       if(!findings[type].some(([p,q])=>p.line===a.line&&q.line===b.line&&p.uncertain===a.uncertain&&q.uncertain===b.uncertain))findings[type].push([a,b]);
       paired.add(a);paired.add(b);
      }
      if(topic)note('Topic in the selected quotes • '+topic);
      const headings={agree:'Apparent agreement in wording',oppose:'Potential disagreement if the same circumstances apply',review:'Review scope • conditions, fragments or repeated wording alone'};
      for(const key of Object.keys(headings)){
       if(mode!=='all'&&mode!==key&&key!=='review')continue;
       view.append(element('strong','',headings[key]+' • '+findings[key].length));
       for(const pair of findings[key])pair.forEach(cite);
      }
      for(const [i,rows] of records.entries()){
       if(!rows.length)note('No matching text in quote '+sides[i].label+'.');
       const separate=rows.filter(row=>!paired.has(row));
       if(separate.length){
        note('Unpaired in '+sides[i].label+' • '+separate.length+'. Missing support is not disagreement.');
        separate.forEach(cite);
       }
      }
      note('Only matching explicit statements and instructions are assessed. Different figures need a separate comparison. Try “Which figures differ?” or “Open source B”.');
     };
     function compareInstructions(source,pair,add,note){
      const sides=instructionSides(source,pair,note);
      const [a,b]=sides,matched=opposingRules(a,b);
      if(!matched.size){
       note('No explicit opposing instructions identified for the same named subject. This does not establish agreement.');return;
      }
      note(a.uncertain||b.uncertain?'Uncertain overlap. Conditions, exceptions, timing or missing text may separate these instructions.':
       'Potential conflict if both instructions apply at the same time. The order may be intentional.');
      for(const [i,side] of sides.entries())for(const rule of side.rules)if(matched.has(rule))
       add('Step '+pair[i].number+' • opposing wording',rule.start,rule.end);
      note('Review the cited text together. Neither instruction was selected or run.');
     }
     function auditInstructions(source,steps,whole,move,add,note){
      const size=120,total=steps.length*(steps.length-1)/2;
      if(move==='start'){
       if(!total){note('At least two visible steps are needed for a checklist audit.');return;}
       stepAudit={source,whole,parsed:instructionSides(source,steps),page:-1,at:0,hits:[]};
      }
      const audit=stepAudit;
      if(!audit||audit.source!==source||audit.whole!==whole){
       note('Start a checklist audit in this selection first.');return;
      }
      const page=move==='start'?0:audit.page+(move==='next batch'?1:move==='previous batch'?-1:0);
      if(page<0||page*size>=total)note('No further batch in that direction.');
      else if(page!==audit.page){
       stepPair=null;audit.page=page;audit.at=0;audit.hits=[];
       // Index the upper triangle directly. Each batch also covers pairs
       // across distant parts of the list without allocating every pair.
       let row=0,skip=page*size;
       while(skip>=steps.length-row-1){skip-=steps.length-row-1;row++;}
       let col=row+1+skip;
       for(let n=0;n<size&&row<steps.length-1;n++){
        const a=audit.parsed[row],b=audit.parsed[col];
        if(opposingRules(a,b).size)audit.hits.push({ids:[steps[row].number,steps[col].number],uncertain:a.uncertain||b.uncertain});
        if(++col===steps.length){row++;col=row+1;}
       }
      }else if(audit.hits.length){
       const next=typeof move==='number'?move-1:audit.at+(move==='next'?1:-1);
       if(next<0||next>=audit.hits.length)note('No such finding in this batch. The current finding is unchanged.');
       else audit.at=next;
      }
      const {hits,at}=audit,first=audit.page*size,last=Math.min(first+size,total);
      const uncertain=hits.filter(hit=>hit.uncertain).length;
      note('Visible checklist • '+steps.length+' steps. This batch covers pairs '+(first+1)+'–'+last+' of '+total+
       '. Potential conflicts • '+(hits.length-uncertain)+'. Uncertain overlap • '+uncertain+'.');
      note('All visible steps are included regardless of checklist marks. Only recognized opposing wording is flagged.');
      if(last<total)note('More pairs remain. Ask “Next audit batch” to continue.');
      if(!hits.length)note('No recognized opposition in this batch. This does not establish agreement.');
      else{
       note('Finding '+(at+1)+' of '+hits.length+' in this batch.');
       compareSteps(source,steps,whole,{ids:hits[at].ids,conflicts:true},add,note);
      }
      function control(label,action){
       const button=element('button','',label);button.type='button';
       button.onclick=()=>{
        if(stepAudit!==audit||!evidence.contains(button)||!reading.contains(button)||!canNavigate())return;
        reading.followup?.({action:'explain',detail:'steps',audit:action,scope:whole?'excerpt':'quote'});
       };
       evidence.append(button);
      }
      if(first)control('Previous audit batch','previous batch');
      if(at>0)control('Previous conflict','previous');
      if(at+1<hits.length)control('Next conflict','next');
      if(last<total)control('Next audit batch','next batch');
     }
     function compareSteps(source,steps,whole,request,add,note){
      const current=stepPair?.source===source&&stepPair.whole===whole?stepPair:null;
      const ids=request.ids||current?.ids.slice();
      if(!ids){note('Compare two steps in this selection first, for example “Compare steps 1 and 2”.');return;}
      if(request.change)ids[request.change.side]=request.change.number;
      const pair=ids.map(id=>steps.find(step=>step.number===id));
      if(!pair.every(Boolean)||ids[0]===ids[1]){
       note('Choose two different visible steps. Available labels: '+steps.map(step=>step.number).join(', ')+'.');
       if(current)note('Selection unchanged: steps '+current.ids.join(' and ')+'.');
       return;
      }
      const conflicts=!!(request.conflicts||request.change&&current?.conflicts);
      stepPair={source,whole,ids,conflicts};
      if(conflicts){
       note('Checking steps '+ids.join(' and ')+' for opposing instructions.');
       for(const step of pair)add('Step '+step.number+' • source',step.start,step.end);
       compareInstructions(source,pair,add,note);
       return;
      }
      note('Comparing steps '+ids.join(' and ')+'. Exact wording only. A shared figure can refer to different things.');
      const sides=pair.map((step,i)=>{
       add((i?'B':'A')+' • step '+step.number,step.start,step.end);
       const body=source.excerpt.slice(step.body,step.end);
       const figures=new Set(stepFigures(source,step).map(hit=>hit.value)),conditions=new Set();
       // Line wrapping can separate a condition from a negation or its action.
       for(const clause of body.replace(/([.!?])\s+/g,'$1\u0000').split(/;+|\u0000/)){
        if(/\b(?:if|unless|when|until|provided\s+that|as\s+long\s+as|only\s+after|except\s+when)\b/i.test(clause))
         conditions.add(clause.trim());
       }
       return {figures,conditions};
      });
      for(const field of ['figures','conditions']){
       if(request.field&&field!==request.field)continue;
       const a=sides[0][field],b=sides[1][field];
       const label=field==='figures'?'written figures':'clauses with condition words';
       if(!a.size&&!b.size){note('No recognized '+label+' in either step.');continue;}
       const group=(title,values)=>note(title+' '+label+' • '+(values.join(' | ')||'none'));
       group('Shared',[...a].filter(v=>b.has(v)));
       group('Only step '+ids[0],[...a].filter(v=>!b.has(v)));
       group('Only step '+ids[1],[...b].filter(v=>!a.has(v)));
      }
      const alternative=steps.find(step=>!ids.includes(step.number));
      note((alternative?'Try “Change the second selection to step '+alternative.number+'” or ':'Try ')+'“Compare conditions in these steps”.');
     }
     // Only follow explicit, unqualified requirements. References alone are evidence
     // of wording, not an instruction to schedule or perform an action.
     function showReadiness(graph,marks,kind,target,cite,note){
      const mark=node=>marks.get(node.step.key)||'unfinished';
      const assess=root=>{
       const seen=new Set(),reasons=new Set();
       let cycle=false,uncertain=false,blocked=false;
       function visit(id,path){
        if(path.includes(id)){
         cycle=true;
         reasons.add('Circular requirement • '+path.slice(path.indexOf(id)).concat(id).join(' → '));
         return;
        }
        const node=graph.get(id);
        if(!node){uncertain=true;reasons.add('Step '+id+' is outside this view');return;}
        if(seen.has(node))return;
        seen.add(node);
        if(node.review){
         uncertain=true;
         reasons.add('Step '+id+' • '+node.review);
        }
        if(node!==root&&mark(node)!=='done'){
         blocked=true;
         reasons.add('Step '+id+' is '+(mark(node)==='skipped'?'skipped, not marked done':mark(node)==='blocked'?'marked blocked':'unfinished'));
        }
        // A personal done mark cannot resolve a missing link or a loop.
        for(const next of node.required)visit(next,[...path,id]);
       }
       visit(root.step.number,[]);
       const status=cycle?'Circular':uncertain?'Uncertain':blocked?'Blocked':'Ready';
       return {root,seen,status,reasons:[...reasons]};
      };
      note('Checklist only. Ready means the visible requirements are marked done or none were identified. Real-world conditions are unverified.');
      if(kind==='readiness'&&!graph.has(target)){
       note('Choose a visible step number. Its readiness cannot be checked here.');return;
      }
      const reports=kind==='readiness'?[assess(graph.get(target))]:[...graph.values()].map(assess);
      const pending=reports.filter(r=>mark(r.root)==='unfinished');
      if(kind!=='readiness'){
       const summary=reports.map(r=>({id:r.root.step.number,state:mark(r.root)==='unfinished'?r.status:mark(r.root)}));
       for(const state of ['Ready','Blocked','Uncertain','Circular','done','skipped','blocked']){
        const ids=summary.filter(item=>item.state===state).map(item=>item.id);
        if(ids.length)note((state==='done'?'Marked done':state==='skipped'?'Skipped':state==='blocked'?'Marked blocked':state)+' • '+ids.join(', '));
       }
       if(!pending.length)note('No unfinished visible steps.');
       else if(!pending.some(r=>r.status==='Ready'))note('No unfinished step is clearly ready here.');
      }
      const evidence=new Set(kind==='ready'?graph.values():[]);
      for(const {root,seen,status,reasons} of reports){
       if(kind==='blocked'&&mark(root)==='blocked'){
        note('Step '+root.step.number+' is marked blocked. Unblock it to return it to unfinished.');evidence.add(root);continue;
       }
       if(kind==='blocked'&&(mark(root)!=='unfinished'||status==='Ready'))continue;
       if(kind!=='readiness'&&mark(root)!=='unfinished')continue;
       const label='Step '+root.step.number;
       if(mark(root)!=='unfinished')note(label+' is already marked '+mark(root)+'. It is excluded from next steps.');
       if(reasons.length)note(label+' • '+status+' requirements. '+reasons.join('. ')+'.');
       else if(mark(root)==='unfinished')note(label+' • Ready. '+(root.required.size?'All traced prerequisites are marked done.':'No explicit prerequisite identified.'));
       for(const node of seen)evidence.add(node);
      }
      if(kind==='blocked'&&!evidence.size)note('No blocked or unresolved unfinished steps found.');
      for(const node of evidence){
       note('Step '+node.step.number+' • your mark • '+mark(node)+(node.required.size?' • requires '+[...node.required].join(', '):''));
       cite(node);
      }
     }
     function durationSeconds(text){
      let rest=text.trim(),sum=0,previous=Infinity;
      while(rest){
       const part=/^(\d{1,6}(?:\.\d{1,2})?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i.exec(rest);
       if(!part)return null;
       const unit={h:3600,m:60,s:1}[part[2][0].toLowerCase()];
       const seconds=Math.round(Number(part[1])*unit*100)/100;
       if(unit>=previous||!Number.isInteger(seconds))return null;
       previous=unit;sum+=seconds;
       rest=rest.slice(part[0].length).trim();
       if(rest)rest=rest.replace(/^and\s+(?=\d)/i,'');
      }
      return sum||null;
     }
     function stepDuration(body){
      // Repeated work needs an explicit total. A per-pass time cannot stand in for it.
      if(/\b(?:repeat(?:ed)?|twice|thrice|(?:\d+|two|three|four|five)\s+times)\b/i.test(body))return null;
      const timeToken=/\d\s*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i;
      const claims=[];
      for(const clause of body.replace(/([.!?])\s+/g,'$1\u0000').split(/[;\r\n]+|\u0000/)){
       const line=clause.trim().replace(/[.!]$/,'');
       const found=/^(?:duration|time needed|estimated time)\s*[:=]\s*(.+)$/i.exec(line)||
        /^(?:(?:this step |it )?takes|wait|pause|rest|hold)\s+(?:for\s+)?(.+)$/i.exec(line)||
        /^(?:review|check|monitor|observe|inspect|read)\b.*?\s+for\s+(.+)$/i.exec(line)||
        /\((\d[^()]*)\)$/.exec(line);
       if(found){
        const prefix=line.slice(0,found.index);
        if(timeToken.test(prefix)||/\b(?:deadline|within|limits?|minimum|maximum|at least|at most|up to|no more than|per|each)\b/i.test(prefix))return null;
        claims.push(durationSeconds(found[1]));
       }else if(timeToken.test(line))claims.push(null);
      }
      return claims.length===1?claims[0]:null;
     }
     const formatTime=n=>[Math.floor(n/3600)+'h',Math.floor(n/60)%60+'m',n%60+'s'].filter(p=>p[0]!=='0').join(' ')||'0s';
     function sourceTime(source,step){
      const body=source.excerpt.slice(step.body,step.end);
      // Step boundaries trim whitespace, even when the quote ends with a space.
      // A continuation can change both the amount and its meaning.
      const edge=step.end<=source.end&&!source.excerpt.slice(step.end,source.end).trim();
      const tail=source.excerpt.slice(step.end).trimStart();
      const continued=!/[.!?]$/.test(body)||/^(?:to\s+\d|[-–—]\s*\d|(?:per|each|or|plus|twice|repeat|every)\b|\d+\s*(?:min|sec))/i.test(tail);
      if(edge&&tail&&continued&&!/^(?:step\s+)?\d+[.):]\s/i.test(tail))return null;
      return stepDuration(body);
     }
     function fittingPrefix(order,times,budget){
      const prefix=[];
      let remaining=budget;
      for(const id of order){
       const cost=times.get(id);
       if(!cost||cost>remaining)break;
       remaining-=cost;prefix.push(id);
      }
      return {prefix,remaining};
     }
     function longestTimedPath(graph,order,plan,times){
      // The order was already checked for missing links and cycles. A done
      // intermediate contributes no time but cannot hide unfinished ancestors.
      const cache=new Map();
      function longest(id){
       if(cache.has(id))return cache.get(id);
       let best={seconds:0,path:[]};
       for(const need of graph.get(id).required){
        const prior=longest(need);
        if(prior.seconds>best.seconds)best=prior;
       }
       const result={seconds:best.seconds+(times.get(id)||0),path:[...best.path,id]};
       cache.set(id,result);return result;
      }
      return plan.ids?plan.ids.filter(id=>order.includes(id)).map(longest).sort((a,b)=>b.seconds-a.seconds)[0]:longest(plan.target);
     }
     function previewDelays(graph,order,plan,change,note){
      const stack=plan.delays;
      if(change==='clear'){
       stack.length=0;note('Timing changes cleared. Original durations remain in use.');return;
      }
      if(change==='undo'){
       if(!stack.length){note('No timing change to undo.');return;}
       stack.pop();
       if(!stack.length){note('Original timing restored. Estimates, budget and checklist marks are unchanged.');return;}
      }
      if(!order){
       note('Timing preview unavailable without a complete unfinished order.');return;
      }
      const baseline=new Map(),origins=new Map();
      for(const id of order){
       const stated=sourceTime(plan.source,graph.get(id).step);
       baseline.set(id,stated||plan.estimates.get(id));
       origins.set(id,stated?'cited duration':'personal estimate');
      }
      if(change?.id!==undefined){
       const {id,amount,sign}=change,seconds=durationSeconds(amount),base=baseline.get(id);
       if(!baseline.has(id))note('Choose an unfinished step in this order • '+order.join(', ')+'.');
       else if(!seconds)note('Use a positive change in hours, minutes or seconds.');
       else if(!base)note('Step '+id+' needs a base duration first. Supply a personal estimate for this step.');
       else if(base+sign*seconds<=0)note('Step '+id+' takes '+formatTime(base)+'. A reduction must leave a positive duration.');
       else if(stack.at(-1)?.get(id)!==sign*seconds){
        // Each replacement is relative to the cited or estimated baseline.
        stack.push(new Map(stack.at(-1)).set(id,sign*seconds));
        if(stack.length>12)stack.shift();
       }
      }
      const changes=stack.at(-1);
      if(!changes){note('No active timing changes.');return;}
      const revised=new Map(baseline);
      note('Timing preview • original sequential order. Changes are relative to the current source times or estimates.');
      for(const [id,delta] of changes){
       const base=baseline.get(id);
       if(!baseline.has(id)){note('Step '+id+' is outside the remaining order. Its change is inactive.');continue;}
       if(!base||base+delta<=0){
        note('Preview paused. Step '+id+' needs a known, positive revised duration. Revise or undo its timing change.');return;
       }
       revised.set(id,base+delta);
       note('Step '+id+' • '+origins.get(id)+' '+formatTime(base)+' → '+formatTime(base+delta)+'.');
      }
      let before=0,after=0;
      const targets=plan.ids||[plan.target];
      for(const id of order){
       if(!baseline.get(id)){
        note('Finish times from step '+id+' onward are unknown. Supply its duration to compare the remaining budget.');return;
       }
       before+=baseline.get(id);after+=revised.get(id);
       if(targets.includes(id)){
        const shift=after===before?'unchanged':formatTime(Math.abs(after-before))+(after>before?' later':' earlier');
        const fit=!plan.budget?'':after>plan.budget?' • over by '+formatTime(after-plan.budget):' • fits';
        note('Target '+id+' finish • '+formatTime(before)+' → '+formatTime(after)+' ('+shift+')'+fit+'.');
       }
      }
      if(plan.budget){
       const a=fittingPrefix(order,baseline,plan.budget),b=fittingPrefix(order,revised,plan.budget);
       note('Revised fit • '+(b.prefix.join(' → ')||'none')+'. Newly deferred • '+(a.prefix.filter(id=>!b.prefix.includes(id)).join(', ')||'none')+
        '. Newly fits • '+(b.prefix.filter(id=>!a.prefix.includes(id)).join(', ')||'none')+'.');
       note(after>plan.budget?'Revised order exceeds the budget by '+formatTime(after-plan.budget)+'.':
        'Revised time left • '+formatTime(plan.budget-after)+'.');
       if(after>plan.budget){
        const chain=longestTimedPath(graph,order,plan,revised);
        note('Revised longest path • '+chain.path.join(' → ')+' • '+formatTime(chain.seconds)+'. '+
         (chain.seconds>plan.budget?'This path alone exceeds the budget by '+formatTime(chain.seconds-plan.budget)+'.':
          'Only the sequential shortfall is established. Overlap is unverified.'));
       }
      }else note('Set a budget to check whether the revised finish fits.');
      note('Ask “Undo delay” to step back. Source times and checklist marks are unchanged.');
     }
     function previewPriority(graph,marks,plan,order,change,note){
      const stack=plan.priorities;
      if(change==='clear'){
       stack.length=0;note('Priority previews cleared. The original order and marks are unchanged.');return;
      }
      if(change==='undo'){
       if(!stack.length){note('No priority preview to undo.');return;}
       stack.pop();
       if(!stack.length){note('Original order restored. Budget and checklist marks are unchanged.');return;}
      }
      if(!order){
       note('No alternative can be verified without a complete unfinished order.');return;
      }
      if(typeof change==='number'){
       if(!order.includes(change))note('Choose an unfinished step in this plan • '+order.join(', ')+'. Priority unchanged.');
       else if(stack.at(-1)!==change){
        stack.push(change);
        if(stack.length>12)stack.shift();
       }
      }
      const id=stack.at(-1);
      if(id===undefined){
       note('Try “Preview step '+order.at(-1)+' first” to prioritize its branch.');return;
      }
      if(!order.includes(id)){
       note('Step '+id+' is no longer in the unfinished order. Its preview is paused.');return;
      }
      // Move the entire prerequisite closure, preserving the original relative
      // order on both sides. No later dependency can cross ahead of its inputs.
      const route=stepRoute(graph,marks,id);
      const needed=new Set(route.order);
      if(!route.complete||route.order.some(n=>!order.includes(n))){
       note('The prerequisite evidence is incomplete. No alternative is shown.');return;
      }
      const branch=order.filter(n=>needed.has(n));
      const alternative=branch.concat(order.filter(n=>!needed.has(n)));
      rememberOrder(plan.source,plan.whole,plan.ids||[plan.target],alternative,'Priority');
      note('Priority preview for step '+id+' • '+alternative.join(' → ')+'. The original plan and marks are unchanged.');
      if(branch.length>1)note('Must stay before step '+id+' • '+branch.slice(0,-1).join(', ')+'.');
      if(order.every((n,i)=>n===alternative[i])){
       note('Step '+id+' is already as early as its prerequisites allow.');return;
      }
      if(!plan.budget){note('Set a time budget to compare what fits.');return;}
      const times=new Map(order.map(n=>[n,sourceTime(plan.source,graph.get(n).step)||plan.estimates.get(n)]));
      const original=fittingPrefix(order,times,plan.budget);
      const preview=fittingPrefix(alternative,times,plan.budget);
      const unknown=[order[original.prefix.length],alternative[preview.prefix.length]]
       .filter(n=>n!==undefined&&!times.get(n));
      if(unknown.length){
       note('Fit comparison paused. Missing or ambiguous time at step '+[...new Set(unknown)].join(' or ')+'. Supply a duration before comparing.');return;
      }
      const gained=preview.prefix.filter(n=>!original.prefix.includes(n));
      const deferred=original.prefix.filter(n=>!preview.prefix.includes(n));
      note('Preview fits • '+(preview.prefix.join(' → ')||'none')+'. Time left • '+formatTime(preview.remaining)+'.');
      note('Newly fits • '+(gained.join(', ')||'none')+'. Newly deferred • '+(deferred.join(', ')||'none')+'.');
      const reached=(plan.ids||[plan.target]).filter(n=>preview.prefix.includes(n));
      note('Unfinished targets inside the preview budget • '+(reached.join(', ')||'none')+'. Ask “Undo priority” to step back.');
     }
     function explainBudget(graph,order,plan,edit,note,shared=[]){
      const format=formatTime;
      const times=new Map(),missing=[];
      if(edit&&!order.includes(edit.id))note('That step is not in this unfinished order. No estimate changed.');
      let sum=0;
      for(const id of order){
       const {step}=graph.get(id);
       const stated=sourceTime(plan.source,step);
       if(edit?.id===id){
        if(stated)note('Step '+id+' already has a source duration. It was kept.');
        else if(edit.clear)plan.estimates.delete(id);
        else plan.estimates.set(id,edit.seconds);
       }
       const value=stated||plan.estimates.get(id);
       if(!value){missing.push(id);continue;}
       times.set(id,value);sum+=value;
       note('Step '+id+' • '+format(value)+(stated?' from the cited step.':' from your estimate.'));
      }
      if(shared.length&&shared.every(id=>times.has(id)))
       note('Shared effort counted once • '+format(shared.reduce((sum,id)=>sum+times.get(id),0))+'.');
      if(!plan.budget){
       if(missing.length)note('Known subtotal • '+format(sum)+'. Missing durations for steps '+missing.join(', ')+'. How long does step '+missing[0]+' take?');
       else note('Sequential total • '+format(sum)+'.');
       note('Ask “Set budget to 20 minutes” to check what fits first.');return;
      }
      note('Time budget • '+format(plan.budget)+'. One step at a time, excluding completed work and any unstated overhead.');
      const {prefix,remaining}=fittingPrefix(order,times,plan.budget);
      note('Fits first in this order • '+(prefix.join(' → ')||'no verified step')+'. Time left • '+format(remaining)+'.');
      if(plan.ids){
       const reached=plan.ids.filter(id=>prefix.includes(id));
       note('Remaining targets reached within this prefix • '+(reached.join(', ')||'none')+'.');
      }
      if(prefix.length<order.length){
       const rest=order.slice(prefix.length),next=times.get(rest[0]);
       note('Deferred in this order • '+rest.join(', ')+'. Step '+rest[0]+(next?' needs '+format(next-remaining)+' more.':' has no reliable duration.'));
      }
      if(missing.length){
       note('Known subtotal • '+format(sum)+'. Missing or ambiguous durations for steps '+missing.join(', ')+'. How long does step '+missing[0]+' take? Try “Step '+missing[0]+' takes 5 minutes”.');
       if(sum>plan.budget)note('Known work alone exceeds the sequential budget by '+format(sum-plan.budget)+'.');
       return;
      }
      note('Sequential total • '+format(sum)+'.');
      if(sum<=plan.budget){
       note('Fits the stated budget with '+format(plan.budget-sum)+' remaining. Actual completion is unverified.');return;
      }
      const chain=longestTimedPath(graph,order,plan,times);
      note('Sequential work exceeds the budget by '+format(sum-plan.budget)+'. Longest prerequisite path • '+chain.path.join(' → ')+' • '+format(chain.seconds)+'.');
      note(chain.seconds>plan.budget?'That path alone exceeds the deadline by '+format(chain.seconds-plan.budget)+'.':
       'The sequential order does not fit. The text does not establish whether independent work can overlap.');
     }
     function combinedStepOrder(graph,marks,plan,cite,note,edit){
      const ids=plan.ids;
      note('Combined targets • '+ids.join(' and ')+'. Independent branches follow your target order.');
      const evidence=new Set(),routes=[];
      let order;
      for(const id of ids){
       const root=graph.get(id);
       if(marks.get(root.step.key)==='done'){
        evidence.add(root);note('Target '+id+' is marked done.');continue;
       }
       const route=stepRoute(graph,marks,id);
       routes.push(route);
       route.evidence.forEach(node=>evidence.add(node));
       if(!route.complete){
        note('Target '+id+' has unresolved dependencies.');
        route.issues.forEach(note);
       }
      }
      if(!routes.length)note('Both targets are marked done. No remaining order.');
      else if(routes.some(route=>!route.complete)){
       note('No complete combined order or total can be verified.');
       const clear=routes.find(route=>route.complete);
       if(clear)note('Separately verified order • '+clear.order.join(' → ')+'.');
      }else{
       // Concatenating the two postorders keeps every prerequisite ahead of
       // its dependents, even when a target is needed by the other target.
       order=[...new Set(routes.flatMap(route=>route.order))];
       const shared=routes.length===2?routes[0].order.filter(id=>routes[1].order.includes(id)):[];
       note('Combined order • '+order.join(' → ')+'.');
       note('Shared remaining work • '+(shared.join(', ')||'none')+'. Each step counts once.');
       for(const id of ids)if(shared.includes(id))note('Target '+id+' is also a prerequisite of the other target.');
       note('Ready by checklist • '+[...new Set(routes.flatMap(route=>route.ready))].join(', ')+'.');
       explainBudget(graph,order,plan,edit,note,shared);
      }
      for(const node of evidence){
       note('Step '+node.step.number+' • '+(marks.get(node.step.key)||'unfinished')+
        (node.required.size?' • requires '+[...node.required].join(', '):''));
       cite(node);
      }
      return order;
     }
     function compareRoutes(source,graph,marks,ids,whole,cite,note){
      if(ids.length<2||ids.length>8||new Set(ids).size!==ids.length||ids.some(id=>!graph.has(id))){
       note('Choose two to eight distinct visible target numbers.');return;
      }
      const totals=[],sources=new Set(),plan=orderTarget?.source===source&&orderTarget.whole===whole?orderTarget:null;
      note('Separate alternatives, one step at a time. Shared prerequisites count once per route. Personal estimates apply only to their original target.');
      for(const id of ids){
       const root=graph.get(id);
       if(marks.has(root.step.key)){
        note('Target '+id+' is marked '+marks.get(root.step.key)+'.');sources.add(root);continue;
       }
       const route=stepRoute(graph,marks,id);
       for(const entry of route.evidence)sources.add(entry);
       if(!route.complete){note('Target '+id+' is unresolved.');route.issues.forEach(note);continue;}
       const missing=[],parts=[];
       let seconds=0;
       for(const n of route.order){
        const stated=sourceTime(source,graph.get(n).step);
        const value=stated||(!plan?.ids&&plan?.target===id?plan.estimates.get(n):null);
        if(!value){missing.push(n);continue;}
        seconds+=value;
        parts.push(n+' ('+formatTime(value)+(stated?' cited':' estimated')+')');
       }
       if(missing.length){note('Target '+id+' needs times for steps '+missing.join(', ')+'.');continue;}
       totals.push({id,seconds});
       note('Target '+id+' • '+parts.join(' → ')+' • total '+formatTime(seconds)+'.');
      }
      if(totals.length!==ids.length)note('No shortest route established. Every selected target needs a complete, timed, unfinished route.');
      else{
       const min=Math.min(...totals.map(t=>t.seconds)),best=totals.filter(t=>t.seconds===min);
       note((best.length>1?'Tied shortest routes':'Shortest sequential route')+' • '+best.map(t=>t.id).join(', ')+' • '+formatTime(min)+'.');
       if(plan?.budget)note(min<=plan.budget?'The shortest total fits the current budget.':'Even the shortest total exceeds the current budget by '+formatTime(min-plan.budget)+'.');
      }
      for(const entry of sources)cite(entry);
     }
     function reviewBlockers(graph,marks,ids,cite,note){
      const evidence=new Set(),candidates=new Map(),unresolved=[],ready=[];
      note('Reviewing targets • '+ids.join(', ')+'. Each target counts once per prerequisite. Only ready unfinished steps are candidates.');
      for(const id of ids){
       const root=graph.get(id),status=marks.get(root.step.key);
       if(status){
        evidence.add(root);
        note('Target '+id+' is marked '+status+' and excluded.');
        continue;
       }
       const route=stepRoute(graph,marks,id);
       route.evidence.forEach(node=>evidence.add(node));
       if(!route.complete){
        unresolved.push(id);route.issues.forEach(note);continue;
       }
       // The target itself is never a prerequisite of its own completion.
       const needs=route.order.filter(n=>n!==id);
       if(!needs.length){ready.push(id);continue;}
       note('Target '+id+' still needs • '+needs.join(', ')+'.');
       for(const n of route.ready){
        if(!candidates.has(n))candidates.set(n,{id:n,immediate:[],downstream:[]});
        const entry=candidates.get(n);
        entry.downstream.push(id);
        if(needs.length===1)entry.immediate.push(id);
       }
      }
      if(ready.length)note('Already ready by checklist • '+ready.join(', ')+'.');
      if(unresolved.length)note('Unresolved targets • '+unresolved.join(', ')+'. Counts cover verified paths only. No overall winner can be established.');
      const rows=[...candidates.values()];
      if(!rows.length)note('No ready prerequisite to rank on the verified paths.');
      else{
       const best=Math.max(...rows.map(row=>row.immediate.length));
       const leaders=rows.filter(row=>row.immediate.length===best);
       if(best)note((leaders.length>1?'Tied for most targets made ready':'Most targets made ready')+
        ' on verified paths • '+leaders.map(row=>row.id).join(', ')+' ('+best+' target'+(best===1?'':'s')+(leaders.length>1?' each':'')+').');
       else note('No single ready step would make a selected target ready yet.');
       const breadth=Math.max(...rows.map(row=>row.downstream.length));
       const broad=rows.filter(row=>row.downstream.length===breadth);
       note((broad.length>1?'Tied for most affected targets':'Most affected targets')+' • '+broad.map(row=>row.id).join(', ')+
        ' ('+breadth+' target'+(breadth===1?'':'s')+(broad.length>1?' each':'')+', including indirect paths).');
       for(const row of rows){
        const later=row.downstream.filter(id=>!row.immediate.includes(id));
        note('Step '+row.id+' would make ready • '+(row.immediate.join(', ')||'none')+
         '. Still waiting on other steps • '+(later.join(', ')||'none')+'.');
       }
      }
      note('This is a checklist projection. No marks changed during the review.');
      for(const node of evidence){
       note('Step '+node.step.number+' • '+(marks.get(node.step.key)||'unfinished'));
       cite(node);
      }
     }
     function reviseRecovery(active,change,graph,marks,note){
      const {action,values}=change;
      const marked=id=>marks.get(graph.get(id).step.key);
      const old=active.unavailable;
      if(action==='undo'){
       const prior=active.history.pop();
       if(!prior){note('No earlier recovery change to undo.');return;}
       active.unavailable=prior.unavailable;active.ids=prior.ids;
       note('Previous recovery choices restored. Checklist marks are unchanged.');return;
      }
      if(values.length>8||new Set(values).size!==values.length||values.some(id=>!graph.has(id))){
       note('Use up to eight distinct visible step numbers. No recovery choices changed.');return;
      }
      const next=new Set(old);
      let targets=active.ids;
      if(action==='targets')targets=values;
      else if(action==='clear')next.clear();
      else{
       const [from,to]=values;
       if(action==='replace'&&(!old.has(from)||old.has(to))){
        note('Replace one current hypothetical step with a different new step. No changes made.');return;
       }
       if(action==='remove'&&values.some(id=>!old.has(id))){
        note('Only current hypothetical steps can be removed. Real skips require “Reopen step” and remain unfinished. No changes made.');return;
       }
       if(action!=='remove'&&values.some(marked)){
        note('Done and skipped marks are separate. No changes made.');return;
       }
       if(action==='replace'){next.delete(from);next.add(to);}
       else if(action==='remove')values.forEach(id=>next.delete(id));
       else{
        if(action==='only')next.clear();
        values.forEach(id=>next.add(id));
       }
      }
      if(next.size>8){note('A recovery preview supports up to eight unavailable steps. No changes made.');return;}
      if(next.size===old.size&&[...next].every(id=>old.has(id))&&targets?.join()===active.ids?.join()){
       note('Recovery choices unchanged.');return;
      }
      active.history.push({unavailable:old,ids:active.ids});
      if(active.history.length>12)active.history.shift();
      active.unavailable=next;active.ids=targets;
     }
     function recoveryProjection(graph,marks,active){
      const unavailable=new Set(active.unavailable),projected=new Map(marks);
      // Reopening removes a skip in this local copy only. It never sets a done mark.
      for(const [id,node] of graph)if(marks.get(node.step.key)==='skipped'){
       unavailable.add(id);projected.delete(node.step.key);
      }
      return {unavailable,projected};
     }
     function recoveryWalk(graph,marks,active,plan,request,cite,note){
      const target=request.id??active.walk?.target;
      if(!graph.has(target)||active.ids&&!active.ids.includes(target)){
       note('Choose a visible selected target, for example “Fastest path to step 4”.');return;
      }
      const root=graph.get(target);
      if(marks.get(root.step.key)==='done'){note('Target '+target+' is already marked done.');cite(root);return;}
      const {unavailable,projected}=recoveryProjection(graph,marks,active);
      const route=stepRoute(graph,projected,target);
      note('Recovery for target '+target+'. Availability would allow work to begin. It would not complete a step or change a mark.');
      if(!route.complete){
       note('No verified path or finish time.');route.issues.forEach(note);route.evidence.forEach(cite);return;
      }
      const walk=active.walk?.target===target?active.walk:{target,returns:new Map()};
      active.walk=walk;
      const needs=route.order.filter(id=>unavailable.has(id));
      if(request.returnId!=null){
       const delay=request.value==='now'?0:durationSeconds(request.value);
       if(!needs.includes(request.returnId)||delay==null){
        note('Use a blocked step on this path and a positive return time or “now”. No assumption changed.');
       }else walk.returns.set(request.returnId,delay);
      }
      if(request.clear)walk.returns.clear();
      const missingReturns=needs.filter(id=>!walk.returns.has(id));
      const times=new Map(),origins=new Map(),missingTimes=[];
      const bound=plan&&(plan.ids||[plan.target]).includes(target)?plan:null;
      for(const id of route.order){
       const stated=sourceTime(active.source,graph.get(id).step);
       const value=stated||bound?.estimates.get(id);
       if(value)times.set(id,value);else missingTimes.push(id);
       origins.set(id,stated?'source duration':value?'personal estimate':'unknown duration');
      }
      // A step inherits every upstream release constraint, even through a
      // marked intermediate. Sorting the postorder stably by release keeps
      // dependencies first and never waits while released work is available.
      const releases=new Map();
      function release(id){
       if(releases.has(id))return releases.get(id);
       let at=needs.includes(id)?walk.returns.get(id)??Infinity:0;
       for(const need of graph.get(id).required)at=Math.max(at,release(need));
       releases.set(id,at);return at;
      }
      const order=route.order.slice().sort((a,b)=>release(a)-release(b));
      rememberOrder(active.source,active.whole,[target],order,'Recovery');
      const known=!missingReturns.length&&!missingTimes.length;
      note('Required returns • '+(needs.join(', ')||'none')+'. One step at a time, elapsed from the start of this scenario. No extra overhead assumed.');
      if(missingReturns.length)note('Unknown availability • '+missingReturns.join(', ')+'. Try “Assume step '+missingReturns[0]+' returns in 5 minutes”.');
      if(missingTimes.length)note('Missing or ambiguous work duration • '+missingTimes.join(', ')+'.');
      note((known?'Fastest sequential order under these assumptions':'Provisional prerequisite order')+' • '+order.join(' → ')+'.');
      let elapsed=0,work=0,wait=0;
      for(const [index,id] of order.entries()){
       const node=graph.get(id),at=release(id),duration=times.get(id);
       let timing='';
       if(known){
        if(at>elapsed){note('Wait for availability • '+formatTime(at-elapsed)+'.');wait+=at-elapsed;elapsed=at;}
        timing=' • '+formatTime(elapsed)+' to '+formatTime(elapsed+duration);
        elapsed+=duration;
       }
       if(duration)work+=duration;
       note((index+1)+'. Step '+id+timing+' • '+(duration?formatTime(duration)+' ':'')+origins.get(id)+
        (node.required.size?' • requires '+[...node.required].join(', '):'')+'.');
       if(needs.includes(id)){
        note((marks.get(node.step.key)==='skipped'?'Skipped • reopening required':'Hypothetically unavailable')+
         (walk.returns.has(id)?' • assumed return at '+formatTime(walk.returns.get(id)):' • return unknown')+'.');
       }else if(at===0&&route.ready.includes(id))note('Ready now by the visible requirements.');
       cite(node);
      }
      for(const node of route.evidence)if(marks.get(node.step.key)==='done'){
       note('Step '+node.step.number+' marked done. No additional work time counted.');cite(node);
      }
      if(!known){note('Known work subtotal • '+formatTime(work)+'. A fastest finish is not established.');return;}
      note('Work • '+formatTime(work)+'. Unavoidable waiting • '+formatTime(wait)+'. Earliest sequential finish • '+formatTime(elapsed)+'.');
      if(bound?.budget)note('For this target alone • '+(elapsed>bound.budget?'over budget by '+formatTime(elapsed-bound.budget):
       formatTime(bound.budget-elapsed)+' remaining')+'.');
      note('This is a projection. Other targets and separate priority or timing previews are excluded.');
     }
     function rankRecovery(graph,marks,active,limit,choice,cite,note,skippedOnly){
      const {unavailable,projected}=recoveryProjection(graph,marks,active),evidence=new Set();
      note('Recovery preview only. Restored steps would still be unfinished. No marks or availability choices changed.');
      const skipped=id=>marks.get(graph.get(id).step.key)==='skipped';
      if(skippedOnly){
       if(![...unavailable].some(skipped)){note('No skipped steps in this selection.');return;}
       note('Comparing skipped steps only. Hypothetically unavailable steps stay blocked.');
      }
      if(!unavailable.size){note('No unavailable or skipped steps remain to compare.');return;}
      if(choice&&(new Set(choice).size!==choice.length||choice.some(id=>!unavailable.has(id)))){
       note('Choose distinct unavailable or skipped steps • '+[...unavailable].join(', ')+'.');return;
      }
      const singles=new Map(),pairs=new Map(),unknown=[],already=[],excluded=[];
      const record=(map,key,id)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(id);};
      const pairKey=(a,b)=>a<b?a+' + '+b:b+' + '+a;
      const candidates=new Set();
      note(active.ids?'Selected targets • '+active.ids.join(', ')+'.':'Reviewing all visible entries as possible targets.');
      for(const id of active.ids||graph.keys()){
       const node=graph.get(id);
       if(unavailable.has(id)||marks.get(node.step.key)==='done'){
        excluded.push(id);if(active.ids)evidence.add(node);continue;
       }
       const route=stepRoute(graph,projected,id);
       route.evidence.forEach(n=>evidence.add(n));
       if(!route.complete){
        unknown.push(id);route.issues.forEach(note);continue;
       }
       const needs=route.order.filter(n=>unavailable.has(n));
       if(!needs.length){already.push(id);continue;}
       note('Target '+id+' needs availability restored for • '+needs.join(', ')+'. Unfinished order • '+route.order.join(' → ')+'.');
       if(skippedOnly&&!needs.every(skipped)){
        note('Target '+id+' cannot be reached by reopening skipped steps alone.');continue;
       }
       if(needs.length===1)record(singles,needs[0],id);
       if(needs.length===2)record(pairs,pairKey(...needs),id);
       if(needs.length>limit)note('Target '+id+' needs more than '+limit+' restoration'+(limit===1?'':'s')+'.');
       if(needs.length<=limit)needs.forEach(n=>candidates.add(n));
      }
      if(already.length)note('Already reachable • '+already.join(', ')+'. Excluded from gains.');
      if(excluded.length)note('Done, unavailable or skipped targets excluded • '+excluded.join(', ')+'.');
      if(unknown.length)note('Unresolved targets • '+unknown.join(', ')+'. Counts cover verified paths only. No overall winner is established.');
      const score=ids=>{
       const joint=ids.length===2?pairs.get(pairKey(...ids))||[]:[];
       return {ids,joint,gains:ids.flatMap(id=>singles.get(id)||[]).concat(joint)};
      };
      const explain=({ids,joint,gains})=>{
       note('Restore '+ids.join(' + ')+' • newly reachable targets • '+(gains.join(', ')||'none')+'.');
       if(joint.length)note('Require both returns • '+joint.join(', ')+'.');
      };
      if(choice)explain(score(choice));
      else{
       let best=0,leaders=[];
       const consider=row=>{
        if(row.gains.length>best){best=row.gains.length;leaders=[];}
        if(row.gains.length===best&&best)leaders.push(row);
       };
       for(const id of candidates)consider(score([id]));
       const singleBest=best;
       if(limit===2){
        const ids=[...candidates];
        for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
         const row=score([ids[i],ids[j]]);
         // Omit padded pairs when one member achieves the identical result.
         if(row.joint.length||singles.has(ids[i])&&singles.has(ids[j]))consider(row);
        }
        note('Best verified gain • one return '+singleBest+', up to two returns '+best+'.');
       }
       if(!best)note('No additional verified target becomes reachable within this limit.');
       else{
        note((leaders.length>1?'Tie • '+leaders.length+' choices':'Highest verified gain')+' • '+best+' newly reachable target'+(best===1?'':'s')+' per choice.');
        leaders.slice(0,8).forEach(explain);
        if(leaders.length>8)note('Showing the first eight tied choices. Ask about a specific pair to check its effect.');
       }
      }
      for(const node of evidence){
       note('Step '+node.step.number+' • '+(active.unavailable.has(node.step.number)?'hypothetically unavailable':marks.get(node.step.key)||'unfinished'));
       cite(node);
      }
     }
     function showRecovery(graph,marks,ids,unavailable,cite,note){
      const evidence=new Set(),ready=new Set(),later=new Set(),blocked=[],uncertain=[],reachable=[],paused=[];
      const status=node=>marks.get(node.step.key)||'unfinished';
      if(unavailable.size){
       for(const id of unavailable)evidence.add(graph.get(id));
       note('What-if only • unavailable steps '+[...unavailable].join(', ')+'. This preview does not edit your marks.');
      }else note('Reviewing the current checklist marks. Skipped requirements remain unsatisfied.');
      note(ids?'Selected targets • '+ids.join(', ')+'.':'Reviewing all visible entries as possible targets.');
      for(const id of ids||graph.keys()){
       const node=graph.get(id);
       if(status(node)==='done'){
        if(ids){note('Target '+id+' is marked done.');evidence.add(node);}
        continue;
       }
       if(unavailable.has(id)||status(node)==='skipped'){
        paused.push(id);evidence.add(node);continue;
       }
       const route=stepRoute(graph,marks,id,{unavailable});
       route.evidence.forEach(entry=>evidence.add(entry));
       if(route.complete)reachable.push(id);
       else{
        const affected=[...route.evidence].some(entry=>unavailable.has(entry.step.number)||['skipped','blocked'].includes(status(entry)));
        (affected?blocked:uncertain).push(id);
        note('Target '+id+(affected?' is blocked.':' has unresolved evidence.'));
        route.issues.forEach(note);
       }
       // Keep verified sibling branches even when the target itself is blocked.
       for(const n of route.order)(route.ready.includes(n)?ready:later).add(n);
      }
      const list=values=>[...values].join(', ')||'none';
      note('Blocked targets • '+list(blocked)+'. Unresolved targets • '+list(uncertain)+'.');
      note('Unavailable or skipped targets • '+list(paused)+'. Reachable targets • '+list(reachable)+'.');
      note('Independent work ready now • '+list(ready)+'.');
      for(const n of later){
       const needs=stepRoute(graph,marks,n).order.filter(id=>id!==n);
       note('Step '+n+' can follow after • '+list(needs)+'.');
      }
      if(!ready.size)note('No independent unfinished work is verified for these targets.');
      for(const node of evidence){
       note('Step '+node.step.number+' • '+status(node)+(node.required.size?' • requires '+list(node.required):''));
       cite(node);
      }
      const skipped=[...evidence].find(node=>status(node)==='skipped');
      if(skipped)note('“Reopen step '+skipped.step.number+'” returns it to unfinished. Only mark it done if completed.');
      note('No requirements were waived. Ask “End recovery preview” to return to the original plan.');
     }
     function stepRoute(graph,marks,target,recoveryMode){
      const mark=node=>marks.get(node.step.key)||'unfinished';
      // Postorder preserves written sibling order without making siblings depend
      // on each other. A shared subtree contributes its unfinished entries once.
      const result=new Map(),evidence=new Set(),order=[],ready=[],issues=[];
      function visit(id,path){
       if(result.has(id))return result.get(id).clear;
       const node=graph.get(id),chain=[...path,id];
       const flag=reason=>issues.push('Path '+chain.join(' → ')+' • '+reason);
       if(!node){flag('Step '+id+' is outside this view.');return false;}
       if(path.includes(id)){flag('Circular requirement.');return false;}
       evidence.add(node);
       if(recoveryMode?.unavailable.has(id)){
        flag('Step '+id+' is unavailable in this preview.');return false;
       }
       let clear=true;
       if(mark(node)==='blocked'){
        flag('Step '+id+' is marked blocked. Resolve the obstacle and unblock it before continuing.');
        if(recoveryMode)return false;
        clear=false;
       }
       if(mark(node)==='skipped'){
        flag('Step '+id+' is skipped. Reopen it to reconsider this path.');
        if(recoveryMode)return false;
        clear=false;
       }
       if(node.review){flag('Step '+id+' • '+node.review+'.');clear=false;}
       let pending=false;
       for(const need of node.required){
        if(!visit(need,chain))clear=false;
        if(result.get(need)?.pending)pending=true;
       }
       if(clear&&mark(node)==='unfinished'){
        order.push(id);
        if(!pending)ready.push(id);
       }
       const state={clear,pending:pending||mark(node)==='unfinished'};
       result.set(id,state);
       return clear;
      }
      const complete=visit(target,[]);
      return {complete,evidence,order,ready,issues};
     }
     function suggestStepOrder(graph,marks,target,cite,note,edit){
      const mark=node=>marks.get(node.step.key)||'unfinished';
      const root=graph.get(target);
      note('Checklist target • step '+target+'. Suggestions use your marks and visible requirements only.');
      if(mark(root)!=='unfinished'){
       note('Target marked '+mark(root)+'. No order suggested.'+(mark(root)==='skipped'?' Reopen step '+target+' to include it again.':''));
       cite(root);return;
      }
      const {complete,evidence,order,ready,issues}=stepRoute(graph,marks,target);
      if(complete){
       note('Suggested order • '+order.join(' → ')+'.');
       if(orderTarget.budget)explainBudget(graph,order,orderTarget,edit,note);
       note('Ready by checklist • '+ready.join(', ')+'. Independent branches follow mention order for display.');
      }else{
       note('No complete order can be verified for this target.');
       if(orderTarget.budget)note('Budget feasibility is unknown until these paths are resolved.');
       issues.forEach(note);
      }
      for(const node of evidence){
       note('Step '+node.step.number+' • '+mark(node)+(node.required.size?' • requires '+[...node.required].join(', '):''));
       cite(node);
      }
      note('Done entries are omitted. Changes to your marks refresh this view automatically. Ask “Refresh step order” to see it again.');
      return complete?order:null;
     }
     function handover(s,whole,graph,target,cite,note){
      const inView=value=>value?.source===s&&value.whole===whole?value:null;
      const preview=inView(recovery),review=inView(blockerReview),plan=inView(orderTarget);
      const {marks}=checklists.get(s);
      const state=id=>marks.get(graph.get(id).step.key)||'unfinished';
      const planIds=plan?.ids||(plan?[plan.target]:null);
      const selected=preview?preview.ids:review?.ids||planIds;
      if(!selected&&!preview&&![...graph.keys()].some(id=>state(id)!=='unfinished')){
       note('No plan or marked steps in this view. Try “Suggest an order for step '+[...graph.keys()].at(-1)+'”.');return;
      }
      const ids=selected||[...graph.keys()];
      if(target!=null&&!ids.includes(target)){
       note('Choose a target from this view • '+ids.join(', ')+'. The plan is unchanged.');return;
      }
      const targets=target==null?ids:[target];
      const list=items=>[...items].join(', ')||'none';
      const evidence=new Set(),ready=new Set(),available=new Set(),issues=new Set();
      const blocked=[],held=[],uncertain=[],completed=[],paused=[];
      const unavailable=preview?.unavailable||new Set();
      for(const id of targets){
       evidence.add(graph.get(id));
       if(state(id)==='done'){completed.push(id);continue;}
       const route=stepRoute(graph,marks,id);
       route.evidence.forEach(node=>evidence.add(node));
       route.issues.forEach(issue=>issues.add(issue));
       if(!route.complete){
        const skipped=[...route.evidence].some(node=>state(node.step.number)==='skipped');
        const stuck=[...route.evidence].some(node=>state(node.step.number)==='blocked');
        (stuck?held:skipped?blocked:uncertain).push(id);
       }
       // Don't suggest work solely for a target or branch the reader skipped.
       const actual=route.complete?route:stepRoute(graph,marks,id,{unavailable:new Set()});
       actual.ready.forEach(n=>ready.add(n));
       const scenario=unavailable.size?stepRoute(graph,marks,id,{unavailable}):actual;
       scenario.ready.forEach(n=>available.add(n));
       if(actual.complete&&!scenario.complete){
        paused.push(id);
        scenario.issues.forEach(issue=>issues.add('Preview only • '+issue));
       }
      }
      const entries=[...evidence].map(node=>node.step.number).sort((a,b)=>a-b);
      const marked=key=>entries.filter(id=>state(id)===key);
      const skipped=marked('skipped');
      if(held.length)note('Marked blocked • '+list(marked('blocked'))+'. Targets held by these marks • '+list(held)+'.');
      note('Plan handover • '+(selected||target!=null?'targets '+list(targets):'visible checklist')+'. Only your marks count as progress.');
      note('Marked done • '+list(marked('done'))+'. Skipped • '+list(skipped)+'. Unfinished • '+list(marked('unfinished'))+'.');
      note('Targets marked done • '+list(completed)+'. Blocked by skips • '+list(blocked)+'. Need evidence review • '+list(uncertain)+'.');
      issues.forEach(note);
      if(skipped.length)note('A skip leaves a requirement open. Say “Reopen step '+skipped[0]+'” to reconsider it.');
      note('Ready by checklist • '+list(ready)+'.');
      if(unavailable.size){
       note('Hypothetical only • unavailable steps here • '+list(entries.filter(id=>unavailable.has(id)))+'. Additional targets blocked • '+list(paused)+'.');
       note('Still ready in the preview • '+list(available)+'. Say “End recovery preview” to return to the checklist.');
      }
      if(preview?.walk&&targets.includes(preview.walk.target)&&preview.walk.returns.size)
       note('Return times are assumptions from the recovery preview. A pause does not confirm restored access.');
      if(plan&&targets.every(id=>planIds.includes(id))){
       if(plan.budget)note('Full plan budget • '+formatTime(plan.budget)+'. No elapsed time was measured.');
       const priority=plan.priorities.at(-1),changes=plan.delays.at(-1);
       if(target==null&&(priority||changes))note('Preview only • '+[priority?'priority for step '+priority:'',changes?'timing changes for steps '+list(changes.keys()):''].filter(Boolean).join(', ')+'. These do not change checklist readiness.');
      }
      const next=available.values().next().value;
      stepCursor={number:next??null,whole};
      if(completed.length===targets.length)note('All selected targets are marked done. No further work suggested.');
      else if(next!=null){
       note('Next possible action • step '+next+(unavailable.size?' even in the preview':'')+'. Ask “Why that one?” to see the requirement.');
       // Only the verified starting choices are in focus, never a speculative schedule.
       rememberOrder(s,whole,targets,[...available],'Handover');
      }else note('No verified next action'+(unavailable.size?' under the preview assumptions':'')+'. Review the blockers before continuing.');
      entries.forEach(id=>cite(graph.get(id)));
     }
     function rememberOrder(source,whole,targets,order,preview=''){
      planTalk={source,whole,targets,order:order||[],focus:order?.[0],intent:'why',preview};
     }
     function explainPlanTurn(graph,marks,turn,cite,note){
      const ctx=planTalk;
      const {order,targets,source,whole,preview}=ctx;
      const intent=turn.intent||ctx.intent;
      const id=turn.id??(turn.position==='first'?order[0]:turn.position==='last'?order.at(-1):ctx.focus);
      const routes=targets.map(target=>({target,...stepRoute(graph,marks,target)}));
      const visible=new Set(routes.flatMap(route=>[...route.evidence].map(n=>n.step.number)));
      if(!visible.has(id)){
       // Keep the last valid focus, but let a correction repeat this question.
       ctx.intent=intent;
       note((id==null?'No single step is in focus.':'That step is outside this plan.')+' Say “I meant step '+targets[0]+'”. Visible plan steps • '+[...visible].join(', ')+'.');
       return;
      }
      ctx.focus=id;ctx.intent=intent;stepCursor={number:id,whole};
      const current=graph.get(id),status=marks.get(current.step.key)||'unfinished';
      const evidence=new Set([current]),index=order.indexOf(id);
      note('Discussing step '+id+' • '+status+'. '+(preview?preview+' preview. ':'')+'No marks or plan choices changed.');
      if(preview==='Recovery')note('The order assumes restored access. Actual skips still apply.');
      if(intent==='time'){
       const stated=sourceTime(source,current.step);
       const estimate=orderTarget?.source===source&&orderTarget.whole===whole&&
        targets.every(target=>(orderTarget.ids||[orderTarget.target]).includes(target))&&orderTarget.estimates.get(id);
       note(stated?'Source duration • '+formatTime(stated)+'.':estimate?'Your estimate • '+formatTime(estimate)+'.':'No definite duration in this step.');
       note('This is for the step alone, excluding waits and timing changes.');
      }else if(intent==='next'){
       if(preview==='Handover'){
        note('These are possible starts. Ask “Refresh step order” for the original plan sequence.');cite(current);return;
       }
       const next=order[index+1];
       if(index<0)note('No verified position in the remaining order.');
       else if(!next)note('This is the last step in the displayed order.');
       else{
        note('Next in this order • step '+next+'. This describes sequence only. Focus moved to step '+next+'.');
        evidence.add(graph.get(next));ctx.focus=next;stepCursor.number=next;
       }
      }else if(intent==='before'){
       note(current.required.size?'Step '+id+' directly requires • '+[...current.required].join(', ')+'.':'No definite numbered prerequisite identified for step '+id+'.');
       for(const need of current.required)if(graph.has(need))evidence.add(graph.get(need));
       stepRoute(graph,marks,id).issues.forEach(note);
      }else{
       // A shortest written chain per target is enough to explain why the
       // step matters, even when several branches share the same work.
       const affected=[],separate=[];
       for(const route of routes){
        const {target}=route;
        if(marks.get(graph.get(target).step.key)==='done'){note('Target '+target+' is already marked done.');continue;}
        const parent=new Map([[target,null]]);
        for(const [n] of parent){
         if(n===id)break;
         for(const need of graph.get(n)?.required||[])if(!parent.has(need))parent.set(need,n);
        }
        if(parent.has(id)){
         const path=[];
         for(let n=id;n!=null;n=parent.get(n)){path.push(n);evidence.add(graph.get(n));}
         note(id===target?'Step '+id+' is a selected target.':'Required for target '+target+' • '+path.join(' → ')+'.');
         affected.push(target);
        }else if(route.complete)separate.push(target);
        if(!route.complete){
         note('Target '+target+' needs review. No complete order is verified from current marks.');
         route.issues.forEach(note);route.evidence.forEach(n=>evidence.add(n));
        }
       }
       if(intent==='skip'){
        if(status==='done')note('Already marked done. No remaining work to skip here.');
        else if(affected.length)note('Skipping step '+id+' would leave targets '+affected.join(', ')+' unresolved. A skip does not waive a requirement.');
        else note('I can’t verify permission to skip this step.');
        if(separate.length)note('Separate verified targets • '+separate.join(', ')+'.');
        if(status==='skipped')note('To reconsider it, say “Reopen step '+id+'”.');
       }else{
        const ready=[...new Set(routes.flatMap(r=>r.ready))].filter(n=>order.includes(n));
        if(index>0)note('Step '+id+' appears at position '+(index+1)+' in this order.');
        if(index===0&&preview==='Priority')note('Your priority choice brought this branch forward.');
        if(index===0&&preview==='Recovery')note('The preview orders work by assumed availability after prerequisites.');
        if(index===0&&ready.length>1&&preview!=='Recovery')note('First is a display choice. Independent branches follow target and mention order unless prioritized.');
        if(intent==='instead'||index===0){
         const others=ready.filter(n=>n!==id);
         if(preview==='Recovery')note('Availability may further restrict these checklist choices.');
         note('Other starting steps by checklist • '+(others.join(', ')||'none verified')+'.');
         for(const n of others)evidence.add(graph.get(n));
        }
       }
      }
      evidence.forEach(cite);
     }
     function checklistGraph(s,steps,whole){
      const graph=new Map();
      for(const step of steps){
       const body=s.excerpt.slice(step.body,step.end);
       const refs=new Set(),required=new Set();
       const exception=/\b(?:unless|except|exceptions?|excluding|exempt(?:ed|ions?)?|otherwise|waive(?:d|rs?)?)\b/i.test(body);
       const qualified=exception||/\b(?:if|optional|optionally|may|might|or|either|not|never|instead|skip|when|without|cannot|prohibited|forbidden|no (?:action|entry|access|permission|steps?|approval|prerequisites?)|subject to|only with)\b|n['’]t\b|[?]/i.test(body);
       let unresolved=false;
       for(const clause of body.replace(/([.!?])\s+/g,'$1\u0000').split(/[;\r\n]+|\u0000/)){
        let recognized=false;
        for(const m of clause.matchAll(/\bsteps?\s+([1-9]\d{0,2}\b(?!\.\d|\s*[%‰])(?:\s*(?:,\s*(?:and\s+)?|(?:and|or)\s+)(?:step\s+)?[1-9]\d{0,2}\b(?![.,]\d|\s*[%‰]))*)/gi)){
         const before=clause.slice(0,m.index).trim(),after=clause.slice(m.index+m[0].length).trim();
         const direct=/^(?:(?:this step |it )?(?:requires?|needs?|depends on)|(?:prerequisites?|preconditions?)(?:\s*:)?|blocked by|(?:proceed |start |continue )?only after(?: completing)?|only (?:proceed|start|continue) after(?: completing)?|(?:first|must) (?:complete|finish|do))$/i.test(before);
         const mustLead=/^(?:must come|comes?) first[.!]?$/i.test(after)||
          /^(?:(?:must|has to|have to) (?:be completed|be finished|be done|finish|precede this step)|(?:is|are) (?:mandatory|required|needed))(?: first| before (?:this step|continuing|proceeding|starting))?[.!]?$/i.test(after);
         const mandatory=!before&&mustLead||
          /^(?:complete|finish|do)$/i.test(before)&&/^(?:first|,?\s*then (?:continue|proceed)|(?:prior to|before) (?:this step|continuing|proceeding|starting))[.!]?$/i.test(after);
         const definite=!qualified&&(mandatory||direct&&/^(?:first|(?:is |are )?(?:complete|completed|done))?[.!]?$/i.test(after));
         if(definite)recognized=true;
         for(const id of m[1].match(/\d+/g)){
          refs.add(Number(id));
          if(definite)required.add(Number(id));
         }
        }
        if(!recognized&&!(/^\s*wait for /i.test(clause)&&stepDuration(clause))&&
           (/\b(?:preconditions?|comes? first|(?:has|have) to be (?:done|completed|finished)|prior to this step|before starting)\b/i.test(clause)||
            /\b(?:requires?|required|depends? on|prerequisites?|mandatory|blocked by|pending (?:approval|clearance|steps?)|(?:is|are) needed|(?:must|first) (?:complete|finish|precede)|must be (?:done|completed|finished)|after|until|provided that|as long as|before (?:proceeding|continuing|this step)|wait for|await|needs?|once)\b/i.test(clause)))unresolved=true;
       }
       // A quote can end just before a qualifier. Never expose the hidden continuation.
       const tail=s.excerpt.slice(step.end);
       const quoteEdge=!whole&&step.end<=s.end&&!s.excerpt.slice(step.end,s.end).trim();
       const truncated=s.clipped&&!tail.trim()||quoteEdge&&
        (/^\S/.test(tail)||/^\s+(?:unless|except|if|when|provided|subject to|and|or|only|without|before|after|until|once|but|not|requires?|needs?|blocked by|depends on|prerequisites?|preconditions?)\b/i.test(tail));
       const review=truncated?'possibly incomplete text':exception?'exception needs review':
        qualified?'conditional or qualified wording':unresolved?'unresolved requirement wording':'';
       graph.set(step.number,{step,refs,required,exception,qualified,review});
      }
      return graph;
     }
     function explainStepLinks(s,steps,whole,{kind,target,budget,edit,scenario,ids,priority,delay,losses,correction,ranking,walk,turn},add,note){
      const graph=checklistGraph(s,steps,whole);
      note('Only explicit requirements are traced. List order alone does not establish a prerequisite.');
      const cite=({step})=>add('Step '+step.number+' • source',step.start,step.end);
      if(kind==='handover'){
       handover(s,whole,graph,target,cite,note);return;
      }
      if(turn){
       if(!planTalk||planTalk.source!==s||planTalk.whole!==whole){
        note('Choose a plan in this view first.');return;
       }
       explainPlanTurn(graph,checklists.get(s).marks,turn,cite,note);return;
      }
      if(kind==='recover'||kind==='refreshRecovery'||kind==='endRecovery'){
       const plan=orderTarget?.source===s&&orderTarget.whole===whole?orderTarget:null;
       const active=recovery?.source===s&&recovery.whole===whole?recovery:null;
       if(kind==='endRecovery'){
        if(!active){note('No recovery preview in this selection.');return;}
        recovery=null;note('Recovery preview ended. Checklist marks are unchanged.');
        if(plan)explainStepLinks(s,steps,whole,{kind:'refreshOrder'},add,note);
        return;
       }
       const {marks}=checklists.get(s);
       if(correction&&!active){note('Start a recovery preview in this selection before correcting it.');return;}
       if(kind==='recover'||!active&&steps.some(step=>marks.get(step.key)==='skipped')){
        const requested=losses||[];
        if(requested.length>8||new Set(requested).size!==requested.length){
         note('Use up to eight distinct unavailable steps. No preview changed.');return;
        }
        if(requested.some(id=>!graph.has(id)||marks.get(graph.get(id).step.key)==='done')){
         note('Choose a visible unfinished or skipped step. Done marks cannot be overridden by a preview.');return;
        }
        const review=blockerReview?.source===s&&blockerReview.whole===whole?blockerReview:null;
        // Changing the unavailable step must not widen a selected target list.
        // Replace the active preview only after both inputs have been validated.
        const chosen=ids||active?.ids||review?.ids||plan?.ids||(plan?[plan.target]:null);
        if(chosen&&(!chosen.length||chosen.length>8||new Set(chosen).size!==chosen.length||chosen.some(id=>!graph.has(id)))){
         note('Choose up to eight distinct visible target numbers.');return;
        }
        recovery={source:s,whole,ids:chosen,unavailable:new Set(requested),history:[]};
       }else if(!active){note('Choose a step first, for example “What if I cannot complete step 2?”');return;}
       // Real marks supersede hypothetical losses, including during correction undo.
       for(const state of [recovery,...recovery.history]){
        for(const id of state.unavailable)if(marks.has(graph.get(id).step.key))state.unavailable.delete(id);
       }
       if(correction){
        const previous=recovery.unavailable,targets=recovery.ids;
        reviseRecovery(recovery,correction,graph,marks,note);
        if(previous!==recovery.unavailable||targets!==recovery.ids)recovery.walk=null;
       }
       stepCursor={number:null,whole};checklists.get(s).whole=whole;
       if(walk){recoveryWalk(graph,marks,recovery,plan,walk,cite,note);return;}
       if(ranking){
        rankRecovery(graph,marks,recovery,ranking.limit,ranking.choice,cite,note,ranking.skippedOnly);
        note('Ask “Fastest path to step 4” to inspect one selected target.');return;
       }
       showRecovery(graph,marks,recovery.ids,recovery.unavailable,cite,note);
       note('Ask “Which prerequisite would unlock the most?” or “What if two can be resolved?”');
       note('Try “Step 2 is available again”, “Replace unavailable step 2 with step 3” or “Undo recovery change”.');
       return;
      }
      if(kind==='blockers'){
       const active=blockerReview?.source===s&&blockerReview.whole===whole?blockerReview:null;
       const combined=orderTarget?.source===s&&orderTarget.whole===whole?orderTarget.ids:null;
       const chosen=ids||active?.ids||combined;
       if(!chosen||chosen.length<2||chosen.length>8||new Set(chosen).size!==chosen.length||chosen.some(id=>!graph.has(id))){
        note('Choose two to eight distinct visible targets. Try “Review blockers for steps 3 and 4”.');return;
       }
       blockerReview={source:s,whole,ids:chosen};
       stepCursor={number:null,whole};checklists.get(s).whole=whole;
       reviewBlockers(graph,checklists.get(s).marks,chosen,cite,note);
       return;
      }
      if(kind==='routes'){
       compareRoutes(s,graph,checklists.get(s).marks,ids,whole,cite,note);return;
      }
      if(kind==='order'||kind==='refreshOrder'){
       if(kind==='refreshOrder'){
        if(orderTarget?.source!==s||orderTarget.whole!==whole){
         note('Choose a target in this selection first, for example “Suggest an order for step 3”.');return;
        }
        if(recovery?.source===s&&recovery.whole===whole&&recovery.unavailable.size)
         note('Original plan only. The hypothetical loss of steps '+[...recovery.unavailable].join(', ')+' is excluded here. Ask “Refresh recovery” for the blocked paths.');
        target=orderTarget.target;
       }
       if(ids&&(ids.length!==2||ids[0]===ids[1]||ids.some(id=>!graph.has(id)))){
        note('Choose two different visible target steps. Available steps • '+steps.map(step=>step.number).join(', ')+'.');return;
       }
       if(!graph.has(target)){
        note('Choose a visible target. Available steps • '+steps.map(step=>step.number).join(', ')+'.');return;
       }
       const seconds=budget!=null?durationSeconds(budget):null;
       if(edit&&!edit.clear)edit.seconds=durationSeconds(edit.value);
       if(budget!=null&&!seconds||edit&&!edit.clear&&!edit.seconds){
        note('Use a positive duration in hours, minutes or seconds, for example “15 minutes”.');return;
       }
       if((scenario||edit)&&!orderTarget?.budget&&!orderTarget?.ids){note('Choose a timed target first, for example “Plan step 3 within 15 minutes”.');return;}
       if(kind==='order'&&!orderTarget)orderTarget={source:s,whole,target,ids,estimates:new Map(),history:[],priorities:[],delays:[]};
       const {history}=orderTarget;
       const previous=(orderTarget.budget||orderTarget.ids&&kind==='refreshOrder')&&(seconds||edit)?{budget:orderTarget.budget,estimates:new Map(orderTarget.estimates)}:null;
       if(scenario==='restore'){
        if(!history.length)note('No earlier scenario for this target.');
        else{
         Object.assign(orderTarget,history.pop());
         note('Restored the previous budget and estimates. Current checklist marks are unchanged.');
        }
       }
       if(seconds)orderTarget.budget=seconds;
       checklists.get(s).whole=whole;
       stepCursor={number:target,whole};
       const {marks}=checklists.get(s);
       const order=orderTarget.ids?combinedStepOrder(graph,marks,orderTarget,cite,note,edit):
        suggestStepOrder(graph,marks,target,cite,note,edit);
       rememberOrder(s,whole,orderTarget.ids||[target],order);
       note('Ask “Why do I have to do that first?” or “Can I skip it?” to review the plan.');
       if(delay||orderTarget.delays.length)previewDelays(graph,order,orderTarget,delay,note);
       if(priority!==undefined||orderTarget.priorities.length)
        previewPriority(graph,marks,orderTarget,order,priority,note);
       if(previous&&(previous.budget!==orderTarget.budget||previous.estimates.size!==orderTarget.estimates.size||
        [...previous.estimates].some(([id,value])=>orderTarget.estimates.get(id)!==value))){
        history.push(previous);
        if(history.length>12)history.shift();
       }
       if(history.length)note('Earlier scenarios • '+history.length+'. Ask “Restore previous scenario” to step back.');
       return;
      }
      if(['readiness','ready','blocked'].includes(kind)){
       stepCursor={number:graph.has(target)?target:null,whole};
       showReadiness(graph,checklists.get(s).marks,kind,target,cite,note);
       return;
      }
      const describe=node=>{
       const {step,refs,required,exception,qualified}=node;
       const other=[...refs].filter(id=>!required.has(id));
       if(required.size)note('Step '+step.number+' explicitly requires • '+[...required].join(', ')+'.');
       if(other.length)note('Reference only • '+other.join(', ')+'. '+(qualified?'Qualified wording needs review.':'No definite requirement identified.'));
       if(exception)note('Exception wording in step '+step.number+'. Check the exact text before treating any reference as required.');
       for(const id of refs)if(!graph.has(id))note('Incomplete evidence. Referenced step '+id+' is outside the visible list.');
       cite(node);
      };
      if(kind!=='references'&&(!Number.isInteger(target)||target<1||target>999)){note('Use a visible step number from 1 to 999.');return;}
      if(kind==='references'||kind==='incoming'||kind==='dependents'){
       const matches=[...graph.values()].filter(n=>kind==='references'?n.refs.size:kind==='incoming'?n.refs.has(target):n.required.has(target));
       if(!matches.length)note('No matching explicit '+(kind==='dependents'?'requirement':'reference')+' found in the visible steps.');
       else matches.forEach(describe);
       stepCursor={number:null,whole};return;
      }
      if(!graph.has(target)){note('Step '+target+' is not visible here. No chain can be verified.');return;}
      stepCursor={number:target,whole};
      if(kind==='exceptions'){
       const node=graph.get(target);
       if(!node.exception)note('No recognized exception wording in this step. Other wording may apply.');
       describe(node);return;
      }
      const visited=new Set();
      function trace(id,path){
       const node=graph.get(id);
       if(!node)return;
       if(path.includes(id)){note('Cycle detected • '+path.slice(path.indexOf(id)).concat(id).join(' → ')+'. Trace stops here.');return;}
       if(visited.has(id))return;
       visited.add(id);
       describe(node);
       if(!node.required.size)note('No unqualified numbered prerequisite identified for step '+id+'.');
       for(const next of node.required)trace(next,[...path,id]);
      }
      trace(target,[]);
     }
     // The selected sentence can choose a capability, never supply a command,
     // symbol or argument to the page. Only fixed local reads are supported.
     function chartCriterion(line){
      const m=/^check (?:that )?(?:the )?(chart price|chart daily change|chart interval|(?:chart )?candle coverage) is (above|below|at least|at most|equal to|greater than|less than) ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?) *(USD|EUR|GBP|%|bars?|candles?|minutes?|hours?)\.?$/i.exec(line);
      if(!m)return null;
      const [,name,op,limit,unit]=m;
      const kind=name.toLowerCase().replace(/^chart /,'');
      const coverage=kind==='candle coverage',interval=kind==='interval';
      const valid=coverage?/^(?:bars?|candles?)$/i:interval?/^(?:minutes?|hours?)$/i:
       kind==='price'?/^(?:USD|EUR|GBP)$/:/^%$/;
      if(!valid.test(unit))return {error:'Use an explicit matching unit for this chart measurement. No currency or percent conversion is assumed.'};
      if((coverage||interval)&&(!/^(?:0|[1-9]\d*)$/.test(limit)||interval&&limit==='0'))
       return {error:'Use a whole count of bars or a positive whole interval.'};
      return {title:'Check '+kind+' • '+op+' '+limit+' '+unit,criterion:{kind,op:op.toLowerCase(),limit,unit},
       command:coverage?'Show chart data coverage':null};
     }
     // Only built-in single-length studies supported by the X Charts settings driver.
     function sourceIndicator(line){
      const m=/^(?:(?:rule|indicator|required indicator):\s*|(?:the )?chart must (?:show|have|include) |(?:use|show|require|requires) )?(?:an? )?(?:([1-9]\d{0,2})[- ]period )?(ema|sma|wma|hma|rsi|atr)(?:\(([1-9]\d{0,2})\)| (?:period |length )?([1-9]\d{0,2}))?(?: (?:on |using |source[: ]+|based on )(close|open|high|low|hl2|hlc3|ohlc4))?(?: (?:must be visible|must be enabled|is required|required))?\.?$/i.exec(line);
      if(!m||m[1]&&(m[3]||m[4]))return null;
      const t=m[2].toLowerCase(),n=Number(m[1]||m[3]||m[4])||null,src=m[5]?.toLowerCase();
      if(n>500||src&&t==='atr')return {error:'Use a length from 1 to 500. ATR does not have a selectable price source.'};
      return {study:{t,n,src},title:'Check visible '+t.toUpperCase()+(n?' '+n:' (any length)')+(src?' on '+src:'')};
     }
     function sourceStudies(live){
      try{
       const {data:d,adapter,panel}=live;
       if(!panel||d.page!=='X Charts'||!Array.isArray(d.indicators))return null;
       const state=JSON.parse(adapter.pet.snap().s),cell=state.cells[state.act];
       if(state.act+1!==d.activeChart||state.n!==d.layout||cell.k!==d.market||cell.tf!==d.frame||
          !Array.isArray(state.ind)||state.ind.length>8||state.ind.length!==d.indicators.length||
          state.ind.some((x,i)=>typeof x.t!=='string'||x.t!==d.indicators[i]))return null;
       const c=window.CPC,sec=panel.sec?.();
       const rows=state.ind.map(x=>{
        // Include existing built-in settings in approval identity even for
        // studies we cannot grade. Never retain script inputs or chart state.
        const parameters=Object.entries(x.p||{}).filter(([,v])=>Number.isFinite(v));
        const config=JSON.stringify([parameters,x.src,x.off,x.on,x.hv,x.tfs,x.htf]);
        if(!/^(ema|sma|wma|hma|rsi|atr)$/.test(x.t))return {t:x.t,config};
        const n=Number.isInteger(x.p?.n)&&x.p.n>=1&&x.p.n<=500?x.p.n:null;
        const src=x.t==='atr'?null:x.src===undefined?'close':['open','close','low','high','hl2','hlc3','ohlc4'].includes(x.src)?x.src:null;
        let visibility='unknown';
        if(x.off===true)visibility='switched off';
        else if(x.on?.[0]===false)visibility='line disabled';
        else if((x.off===undefined||x.off===false)&&(!x.on||Array.isArray(x.on))&&(!x.hv||Array.isArray(x.hv))&&
           (!x.tfs||['m','h','d'].includes(x.tfs))&&c?.hiddenOn&&c.visOf&&c.lineOn&&Number.isFinite(sec)&&sec>0){
         visibility=c.hiddenOn(x).includes(c.visOf(sec))?'hidden at this interval':c.lineOn(x,0)?'enabled':'line disabled';
        }
        return {t:x.t,n,src,visibility,higher:!!x.htf,config};
       });
       const serial=rows.every(x=>x.visibility!==undefined)?JSON.stringify(state.ind):null;
       return {rows,key:JSON.stringify(rows),serial};
      }catch{return null;}
     }
     function checkSourceStudy(spec,live,settings){
      const {t,n,src}=spec.study,label=t.toUpperCase();
      const result=(pass,text,missing=false)=>({pass:pass===true,study:true,known:pass!==null,missing,
       text:spec.title+' • '+(pass===null?'Uncertain':pass?'Setting met':'Setting not met')+'. '+text});
      if(!settings){
       const listed=live.data.indicators?.includes(t);
       return result(null,(listed?label+' listed. ':'')+'No verified panel settings. Period, source and visibility unavailable.');
      }
      const rows=settings.rows.filter(x=>x.t===t);
      if(!rows.length)return result(false,label+' is absent from the verified settings.',true);
      let match=false,uncertain=false;
      const details=rows.map(x=>{
       const mismatch=n&&x.n&&x.n!==n||src&&x.src&&x.src!==src;
       const hidden=!['enabled','unknown'].includes(x.visibility);
       if(!mismatch&&!hidden){
        if(x.higher||x.visibility==='unknown'||n&&!x.n||src&&!x.src)uncertain=true;
        else match=true;
       }
       return label+' • period '+(x.n||'unknown')+(t==='atr'?'':' • source '+(x.src||'unknown'))+' • '+x.visibility+
        (x.higher?' • separate timeframe needs review':'');
      });
      return result(match?true:uncertain?null:false,details.join('. ')+'. Settings only. Plotted values unverified.');
     }
     function standaloneCriterion(text){
      const line=text.replace(/^[-*•]\s+/,'').replace(/^(?:rule|requirement):\s*/i,'').replace(/[ \t]+/g,' ');
      const direct=chartCriterion(line)||sourceIndicator(line);
      if(direct)return direct;
      const count=/^(?:at least|minimum(?: of)?|no fewer than) (\d+) (?:loaded )?(bars?|candles?)(?: (?:loaded|required))?\.?$/i.exec(line);
      if(count)return chartCriterion('Check candle coverage is at least '+count[1]+' bars');
      const m=/^(?:the )?(?:chart )?(price|last price|daily change|interval|timeframe|candle coverage|loaded bars|loaded candles)(?:\s*:\s*|\s+(?:(?:is|must be|should be|needs to be) )?|\s*(?=[<>≤≥=]))(>=|<=|≥|≤|>|<|=|above |below |over |under |greater than |less than |at least |at most |no more than |no less than |equal to )\s*(.+)$/i.exec(line);
      if(!m)return null;
      const metric=m[1].toLowerCase(),operator=m[2].trim().toLowerCase();
      const name=({'last price':'price',timeframe:'interval','loaded bars':'candle coverage','loaded candles':'candle coverage'})[metric]||metric;
      const op=({'>':'above','<':'below','=':'equal to','≥':'at least','≤':'at most','>=':'at least','<=':'at most',
       'no more than':'at most','no less than':'at least',over:'above',under:'below'})[operator]||operator;
      const amount=metric.startsWith('loaded ')&&/^\d+\.?$/.test(m[3])?m[3].replace(/\.$/,'')+' bars':m[3];
      return chartCriterion('Check chart '+name+' is '+op+' '+amount);
     }
     // A reading aid only. A user's interpretation must never change the source
     // parser or authorize any chart operation.
     function indicatorReview(question){
      const choice=selected;
      if(!choice||choice.match)return 'Select the complete quote with “Locate passage” before reviewing indicator requirements.';
      const s=choice.source,quote=s.excerpt.slice(s.start,s.end),box=element('div');
      box.setAttribute('aria-live','polite');evidence.replaceChildren(box);
      checklistReportPanel=box;
      reading.followup.ruleReview=null;
      const say=text=>box.append(element('p','',text));
      const source=row=>{
       say((row.id?'Requirement '+row.id+' • ':'')+s.file+' • characters '+row.start+'–'+(row.start+row.line.length-1));
       box.append(element('mark','',row.line));
      };
      const rows=[],gaps=[],limits=new Map();
      const before=s.excerpt.slice(0,s.start),after=s.excerpt.slice(s.end);
      let incomplete=s.clipped||data.rows[s.index].partial||/\S$/.test(before)||/^\S/.test(after)||
       /(?:\b(?:never|not|unless|except|if|when|ignore|without|only|avoid)|[:,])\s*$/i.test(before)||
       /^\s*(?:unless|except\w*|not|never|if|when|and|or|provided|subject to|only|but|without|before|after)\b/i.test(after);
      for(const match of quote.matchAll(/[^\r\n]+/g)){
       const line=match[0].trim();
       if(!line)continue;
       const ref={line,start:s.offset+s.start+match.index+match[0].indexOf(line)};
       const text=line.replace(/^[-*•]\s+/,'');
       const alternatives=text.replace(/^either\s+/i,'').split(/\s+or\s+/i);
       if(alternatives.length===2&&alternatives.every(part=>/^(?:ema|sma|wma|hma|atr|rsi)\b/i.test(part)&&sourceIndicator(part)?.study)){
        let offset=0;
        for(const part of alternatives){
         offset=line.indexOf(part,offset);
         rows.push({id:rows.length+1,start:ref.start+offset,line:part,alternative:ref,...sourceIndicator(part).study});
         offset+=part.length;
        }
        continue;
       }
       const joined=text.split(/\s+and\s+/i);
       if(joined.length===2&&joined.every(part=>sourceIndicator(part)?.study)){
        let offset=0;
        for(const part of joined){
         offset=line.indexOf(part,offset);
         rows.push({id:rows.length+1,start:ref.start+offset,line:part,...sourceIndicator(part).study});
         offset+=part.length;
        }
        continue;
       }
       const cap=/^(?:use )?only one (ema|sma|wma|hma|atr|rsi)(?: (?:copy|instance))?\.?$/i.exec(text);
       if(cap){limits.set(cap[1].toLowerCase(),ref);continue;}
       const slot=/^(?:study|indicator|slot) #?([1-8])\s*:\s*(.+)$/i.exec(text);
       const body=slot?slot[2]:text;
       const negative=/^(?:hide|do not (?:use|show)|never (?:use|show)) (.+)$/i.exec(body);
       const parsed=sourceIndicator(negative?negative[1]:body);
       if(!parsed?.study){
        const qualified=/\b(?:if|unless|except\w*|when|after|before|instead|or|optional|only|example|not|never|without|until|either)\b/i.test(text);
        if(qualified)incomplete=true;
        gaps.push({...ref,reason:parsed?.error||(qualified?'Conditional or alternative wording needs context.':
         /\b(?:above|below|under|over)\b|[<>]/i.test(text)?'A value threshold cannot establish a study length.':'No supported standalone study setting.' )});
        continue;
       }
       rows.push({...ref,id:rows.length+1,...parsed.study,slot:slot?.[1],negative:!!negative});
      }
      if(rows.length>12){say('Select at most 12 indicator requirements for a comparison.');return 'Choose a shorter private quote.';}
      const pairs=[];
      for(const [i,a] of rows.entries())for(const b of rows.slice(i+1)){
       if(a.t===b.t||a.slot&&a.slot===b.slot||a.alternative&&a.alternative===b.alternative)pairs.push({a,b,key:a.id+' and '+b.id});
      }
      const choices=new Map(),history=[];
      let focus=pairs.length===1?pairs[0]:null;
      function explain(pair){
       const {a,b,key}=pair;
       const limit=a.t===b.t&&limits.get(a.t);
       const same=!!limit||!!a.slot&&a.slot===b.slot;
       const separate=a.slot&&b.slot&&a.slot!==b.slot;
       const different=a.t!==b.t?'indicator types':a.n&&b.n&&a.n!==b.n?'lengths '+a.n+' and '+b.n:
        a.src&&b.src&&a.src!==b.src?'sources '+a.src+' and '+b.src:'';
       const decision=choices.get(key);
       const lead='Requirements '+key+' • ';
       if(decision==='first'||decision==='second'){
        const keep=decision==='first'?a:b,omit=keep===a?b:a;
        say(lead+'Your comparison keeps '+keep.id+' and sets aside '+omit.id+' for this pair only. The quote is unchanged.');
        say('Original source relationship follows.');
       }
       if(incomplete){say(lead+'Unresolved. Select a complete, unconditional passage.');return;}
       if(a.alternative&&a.alternative===b.alternative){
        say(lead+'Explicit alternatives. The quote does not require both together.');source(a.alternative);return;
       }
       if(a.alternative||b.alternative){say(lead+'Depends on which alternative is chosen. No simultaneous requirement assumed.');return;}
       if(separate&&limit&&!a.negative&&!b.negative){say(lead+'Conflict. Two specified positions exceed the one-copy limit.');return;}
       if(a.negative||b.negative){
        if(a.negative&&b.negative){say(lead+'Both restrict visibility. Neither requires a visible copy.');return;}
        const [no,yes]=a.negative?[a,b]:[b,a];
        const covered=(!no.n||no.n===yes.n)&&(!no.src||no.src===yes.src)&&(!no.slot||no.slot===yes.slot);
        say(lead+(different||separate?'Different targets. No direct visibility conflict.':covered?
         'Conflict. The same requested study must be visible and excluded.':'Scope unclear. The exclusion is more specific than the requested setting.'));
        return;
       }
       if(different){
        if(same)say(lead+'Conflict • '+(limit?'one permitted '+a.t.toUpperCase():'study '+a.slot)+' cannot have different '+different+'.');
        else if(separate)say(lead+'Separate positions '+a.slot+' and '+b.slot+' allow different '+different+'.');
        else if(decision==='same')say(lead+'Under your one-copy assumption, different '+different+' cannot coexist.');
        else say(lead+(decision==='separate'?'Your separate-copy interpretation works. ':'Separate copies can coexist. ')+'Different '+different+' require distinct studies. The quote does not assign both to one copy.');
       }else if(separate)say(lead+'The quote specifies two positions even though the settings overlap.');
       else if(!a.n||!b.n)say(lead+'Length unspecified in '+[a,b].filter(x=>!x.n).map(x=>x.id).join(', ')+'. A shared copy is possible. No default length assumed.');
       else if(decision==='separate')say(lead+'You chose separate copies. The settings do not require duplication.');
       else if(a.src!==b.src)say(lead+'A shared copy can use '+(a.src||b.src)+'. The other source is unspecified.');
       else say(lead+'Matching settings. One copy can satisfy both. Repetition alone does not require another study.');
      }
      const action=(label,q)=>{
       const b=element('button','',label);b.type='button';box.append(b);
       b.onclick=()=>{if(!busy&&reading.contains(box)&&box.contains(b))reading.followup({action:'indicatorReview',question:q});};
      };
      function inventory(){
       if(!rows.length||incomplete||gaps.length||rows.some(x=>!x.n||x.slot||x.negative||x.alternative)){
        say('No reliable copy count. Check lengths, fixed positions, exclusions and incomplete wording.');return;
       }
       const lengths=new Map(),totals=new Map();
       for(const row of rows){
        const key=row.t+' '+row.n;
        if(!lengths.has(key))lengths.set(key,new Set());
        if(row.src)lengths.get(key).add(row.src);
       }
       for(const [key,sources] of lengths){
        const family=key.split(' ')[0];
        totals.set(family,(totals.get(family)||0)+Math.max(1,sources.size));
       }
       let count=0;
       for(const [family,total] of totals){
        say(family.toUpperCase()+' • minimum '+total+'.');count+=total;
        if(limits.has(family)&&total>1){say('No feasible count under the quoted one-copy limit.');return;}
       }
       say('Original quote • minimum '+count+' indicator copies across the listed settings. Repeated settings can share. Panel capacity was not checked.');
      }
      // A settings comparison belongs to this quote and one approved scope.
      // Keep only the cited verdicts, never the chart snapshot or a write handle.
      let inspected=null,readingResult=null,changes=null;
      // Identify the same panel across user-approved reads without retaining a
      // driver, snapshot, chart object or settings outside the quoted scope.
      const identities=new WeakMap();
      let serial=0;
      function panelKey(live){
       if(!live?.panel||!live.adapter)return null;
       const id=obj=>{
        if(!identities.has(obj))identities.set(obj,++serial);
        return identities.get(obj);
       };
       const d=live.data;
       return JSON.stringify([id(live.panel),id(live.adapter),d.page,d.market,d.frame,d.layout,d.activeChart,d.replay]);
      }
      function recheckIntent(q){
       const repair=/^(?:show (?:the )?(setting gaps|period gaps|source gaps|visibility gaps|setting tradeoffs|unverified settings|non-disruptive options)|(?:explain|compare|show) (?:the )?(?:options|fixes|setting changes) for (?:requirement|group) #?(\d{1,2})|what if (?:study )?position ([1-8]) matched requirement #?(\d{1,2})|how (?:could|can) i match (?:this|the focused) requirement)$/.exec(q);
       if(repair)return {mode:'repair',repair};
       if(/^(?:compare (?:requirement|group) coverage|what changed in (?:the )?group coverage)$/.test(q))return {mode:'groupChanges'};
       const coverage=/^(?:show (?:the )?(requirement coverage|uncovered groups|shared study positions|minimum study sets|essential study positions|copy limit evidence)|which (requirements share a study|groups still need evidence)|what if (?:study )?position ([1-8]) (?:was|were) unavailable|what (?:does|did) (?:study )?position ([1-8]) (?:cover|match)|explain (?:requirement )?group #?(\d{1,2}))$/.exec(q);
       if(coverage)return {mode:'coverage',coverage};
       const names=new Map([
        ['recheck approved settings','preview'],['recheck the same requirements','preview'],['check those settings again','preview'],
        ['what changed in the settings','all'],['compare approved readings','all'],['show settings changes','all'],
        ['which requirements now match','gained'],['which requirements stopped matching','lost'],
        ['which requirements are still missing','missing'],['which results are uncertain','uncertain'],
        ['which settings changed without changing the result','details'],['which alternatives changed','options'],
        ['did the copy limits change','limits'],['what changed for this requirement','focus'],
        ['forget the settings comparison','clear']
       ]);
       const direct=/^what changed for requirement #?(\d{1,2})$/.exec(q);
       return direct?{mode:'row',id:+direct[1]}:names.has(q)?{mode:names.get(q)}:null;
      }
      function compareReadings(before,after){
       const entries=[];
       for(const [id,current] of after.results){
        const prior=before.results.get(id);
        if(!prior)continue;
        const kind=prior.status==='Uncertain'||current.status==='Uncertain'?'uncertain':
         prior.status!==current.status?current.status==='Matched'?'gained':'lost':
         current.status==='Not matched'?'missing':'matched';
        entries.push({id,kind,prior,current,different:prior.text!==current.text||prior.status!==current.status});
       }
       return {entries,limits:before.restrictions};
      }
      function showChanges(request){
       const {mode}=request;
       if(mode==='clear'){
        changes=null;readingResult=null;
        say('Cleared the settings readings for this review. Your quote and chart are unchanged.');return;
       }
       if(!readingResult){say('Preview a settings comparison first. No chart settings read.');return;}
       if(mode==='coverage'){showCoverage(request.coverage);return;}
       if(mode==='repair'){showRepairs(request.repair);return;}
       if(mode==='groupChanges'){
        if(!changes){say('Preview a second reading of the same scope with “recheck approved settings”.');return;}
        const prior=coverageGroups(new Map(changes.entries.map(e=>[e.id,e.prior])));
        say('Group coverage across two approved readings • '+readingResult.description+'. Settings only. No live refresh.');
        let different=0;
        for(const g of coverageGroups()){
         const before=prior[g.id-1];
         const detail=x=>x.status+(x.positions.length?' at positions '+x.positions.join(', '):'');
         if(detail(g)===detail(before))continue;
         source(g.ref);
         say('Group '+g.id+' • '+detail(before)+' → '+detail(g)+'.'+
          (g.status===before.status?' Still covered. Position evidence changed.':
           [g.status,before.status].some(s=>s==='uncertain'||s==='outside approval')?' Insufficient evidence for a definite gain or loss.':''));
         different++;
        }
        if(!different)say('No change in group status or supporting positions.');
        say('Different alternatives can match in the same position. Ask “which alternatives changed?” or “did the copy limits change?” for separate checks.');
        return;
       }
       if(mode==='preview'){
        previewSettings(rows.filter(r=>readingResult.results.has(r.id)),readingResult);return;
       }
       if(!changes){say('One approved reading. Say “recheck approved settings” to preview a second reading of the same requirements.');return;}
       const {entries,limits:priorLimits}=changes;
       const id=mode==='focus'?inspected?.id:request.id;
       const one=mode==='row'||mode==='focus';
       if(one&&!entries.some(e=>e.id===id)){say('Choose a requirement in both approved readings.');return;}
       say('Two approved readings • '+readingResult.description+'. Settings only. No live refresh.');
       const ids=xs=>xs.map(e=>e.id).join(', ')||'none';
       if(mode==='all'){
        say('New matches • '+ids(entries.filter(e=>e.kind==='gained'))+'. Stopped matching • '+ids(entries.filter(e=>e.kind==='lost'))+'.');
        say('Still missing • '+ids(entries.filter(e=>e.kind==='missing'))+'. Uncertain in either reading • '+ids(entries.filter(e=>e.kind==='uncertain'))+'.');
        say('Same recorded evidence • '+ids(entries.filter(e=>!e.different))+'.');
       }
       const chosen=entries.filter(e=>one?e.id===id:mode==='all'?e.different:mode==='details'?
        e.different&&e.current.status===e.prior.status:e.kind===mode);
       for(const e of chosen){
        source(rows[e.id-1]);
        say('Before • '+e.prior.status+' • '+e.prior.text);
        say('Now • '+e.current.status+' • '+e.current.text);
        if(e.kind==='uncertain')say('Incomplete evidence. I can’t establish a gain or loss.');
        if(one)inspected=rows[e.id-1];
       }
       if(mode==='options'||mode==='all'){
        let shown=0;
        for(const ref of new Set(entries.map(e=>rows[e.id-1].alternative).filter(Boolean))){
         const group=rows.filter(r=>r.alternative===ref);
         const parts=entries.filter(e=>group.includes(rows[e.id-1]));
         if(mode==='all'&&!parts.some(e=>e.different))continue;
         if(mode==='options'&&!parts.some(e=>e.current.status!==e.prior.status)&&parts.length===group.length)continue;
         shown++;source(ref);
         if(parts.length!==group.length){say('Only part of this alternative group was checked.');continue;}
         const matched=key=>ids(parts.filter(e=>e[key].status==='Matched'));
         say('Matching options • '+matched('prior')+' → '+matched('current')+'. '+
          (parts.some(e=>e.kind==='uncertain')?'Some settings are uncertain. ':
           matched('prior')!=='none'&&matched('current')!=='none'?'At least one option matched both times. ':'')+'No option selected.');
        }
        if(mode==='options'&&!shown)say('No recorded alternative changed match status.');
       }
       if(mode==='limits'||mode==='all'){
        if(mode==='limits'&&!priorLimits.size)say('No copy limits in this approved scope.');
        for(const [t,old] of priorLimits){
         const current=readingResult.restrictions.get(t);
         if(mode==='all'&&old===current)continue;
         source(limits.get(t));say('Before • '+old+' Now • '+current);
        }
       }
       if(!chosen.length&&!['all','options','limits'].includes(mode))say('No requirements in this category across the two readings.');
      }
      function assess(row,live,settings){
       const spec={study:row,title:row.t.toUpperCase()+(row.n?' '+row.n:'')};
       if(row.negative)return {status:'Uncertain',text:'An exclusion may restrict use as well as visibility. No compliance inferred.'};
       const entries=settings?.rows;
       const slot=row.slot?Number(row.slot)-1:null;
       if(entries&&slot!==null&&entries[slot]?.t!==row.t)return {status:'Not matched',
        text:'Position '+row.slot+' does not contain '+row.t.toUpperCase()+'. Other copies cannot substitute.'};
       const candidates=entries?.flatMap((x,k)=>x.t===row.t&&(slot===null||slot===k)?[k]:[]);
       const check=checkSourceStudy(spec,live,entries?{rows:candidates.map(k=>entries[k])}:null);
       const positions=candidates?.filter(k=>checkSourceStudy(spec,live,{rows:[entries[k]]}).pass)||[];
       const status=!check.known?'Uncertain':check.pass?'Matched':'Not matched';
       const text=(positions.length?'Matching study positions • '+positions.map(k=>k+1).join(', ')+'. ':'')+check.text+
        (!row.n?' Period unspecified by the quote.':'');
       return {status,text,positions:positions.map(k=>k+1)};
      }
      // Group explicit alternatives once. A slot may witness several compatible
      // requirements. Only use the approved snapshot, even for hypotheticals.
      function coverageGroups(results=readingResult.results){
       const groups=new Map();
       for(const row of rows){
        const key=row.alternative||row;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(row);
       }
       return [...groups.values()].map((members,i)=>{
        const read=members.map(r=>results.get(r.id));
        const positions=[...new Set(read.flatMap(r=>r?.positions||[]))].sort((a,b)=>a-b);
        const status=positions.length?'covered':read.some(r=>!r)?'outside approval':
         read.some(r=>r.status==='Uncertain')?'uncertain':'no match';
        return {members,positions,status,id:i+1,ref:members[0].alternative||members[0]};
       });
      }
      // Derive only the setting differences and group impacts while the
      // approved snapshot is in scope. Do not keep a mutable chart handle.
      function studyRepairs(scope,results,settings,live){
       const groups=coverageGroups(results),plans=new Map();
       for(const row of scope){
        if(row.negative||!settings||results.get(row.id).status==='Matched')continue;
        const options=[];
        settings.rows.forEach((x,k)=>{
         if(x.t!==row.t||row.slot&&+row.slot!==k+1)return;
         const edits=[],unknown=[];
         const next={...x};
         for(const [field,label] of [['n','period'],['src','source']]){
          if(!row[field]||row[field]===x[field])continue;
          if(x[field]==null)unknown.push(label);
          else{
           edits.push({field:label,text:label+' '+x[field]+' → '+row[field]});
           next[field]=row[field];
          }
         }
         if(x.visibility==='unknown')unknown.push('visibility');
         else if(x.visibility!=='enabled'){
          edits.push({field:'visibility',text:x.visibility+' → visible on this interval'});
          next.visibility='enabled';
         }
         if(x.higher)unknown.push('separate timeframe');
         const gained=[],lost=[],backed=[],unclear=[];
         if(!unknown.length){
          for(const g of groups){
           if(!g.members.some(r=>r.t===row.t&&results.has(r.id)))continue;
           const matched=g.members.some(r=>results.has(r.id)&&!r.negative&&r.t===row.t&&(!r.slot||+r.slot===k+1)&&
            checkSourceStudy({study:r,title:''},live,{rows:[next]}).pass);
           if(!g.positions.length&&matched)gained.push(g.id);
           if(g.positions.includes(k+1)&&!matched){
            if(g.positions.length>1)backed.push(g.id);
            else lost.push(g.id);
           }
           if(g.members.some(r=>r.t===row.t&&(!results.has(r.id)||r.negative||results.get(r.id).status==='Uncertain'))&&!matched)
            unclear.push(g.id);
          }
         }
         options.push({slot:k+1,edits,unknown,gained,lost,backed,unclear});
        });
        plans.set(row.id,options.sort((a,b)=>Number(!!a.unknown.length)-Number(!!b.unknown.length)||
         a.lost.length-b.lost.length||b.gained.length-a.gained.length||a.edits.length-b.edits.length||a.slot-b.slot));
       }
       return plans;
      }
      function showRepairs([raw,topic,number,position,target]){
       const {results,repairs,restrictions}=readingResult,groups=coverageGroups();
       const groupRequest=!!number&&raw.includes('for group');
       const group=groupRequest?groups[+number-1]:null;
       const focused=raw.startsWith('how '),id=focused?inspected?.id:Number(target||number);
       const singled=!!(number||target||focused);
       const scope=group?group.members:singled?[rows[id-1]]:
        groups.filter(g=>!g.positions.length).flatMap(g=>g.members);
       say('Hypothetical settings only • '+readingResult.description+'. One position at a time. No chart read or edit. Existing copies stay in place.');
       if((groupRequest&&!group)||(singled&&!scope[0])){say('Choose a listed group or requirement number.');return;}
       if(gaps.length)say('Unsupported source lines are outside this comparison.');
       if(results.size<rows.length)say('Partial approval. Other requirements may depend on these settings.');
       if(topic==='non-disruptive options'&&(gaps.length||results.size<rows.length||
        [...results.values()].some(r=>r.status==='Uncertain')||!readingResult.limitsClear)){
        say('I can’t rule out disruption with partial, uncertain or conflicting evidence. Review the full scope and copy limits first.');return;
       }
       const filter={'period gaps':'period','source gaps':'source','visibility gaps':'visibility'}[topic];
       let shown=0;
       for(const r of scope){
        const result=results.get(r.id),options=repairs.get(r.id);
        const describe=()=>{source(r);shown++;};
        if(!result||!options?.length){
         if(!singled&&topic!=='setting gaps'&&!(topic==='unverified settings'&&(!result||result.status==='Uncertain')))continue;
         describe();
         say(!result?'Outside approval. Preview this requirement separately.':result.status==='Matched'?
          'Already matched at '+result.positions.join(', ')+'. '+(position&&!result.positions.includes(+position)?
           'The chosen position is not a confirmed match. Changes to move an already covered requirement are outside this gap review.':'No change needed.'):
          result.text+' No verified same-type position to adjust for this requirement.');
         if(restrictions.has(r.t)){source(limits.get(r.t));say(restrictions.get(r.t));}
         continue;
        }
        const eligible=options.filter(o=>position?o.slot===+position:
         filter?o.edits.some(e=>e.field===filter):topic==='setting tradeoffs'?o.lost.length:
         topic==='unverified settings'?o.unknown.length:topic==='non-disruptive options'?
          o.gained.length&&!o.unknown.length&&!o.lost.length&&!o.unclear.length: true);
        if(!eligible.length){
         if(position){describe();say('No eligible copy at that position in the approved scope.');}
         continue;
        }
        describe();
        if(restrictions.has(r.t)){source(limits.get(r.t));say(restrictions.get(r.t));}
        if(eligible.length>1)say('Verified settings first, then fewer lost groups, more newly covered groups and fewer field changes. No position selected.');
        for(const o of eligible){
         say('Position '+o.slot+' • '+(o.edits.map(e=>e.text).join(', ')||'no confirmed field difference')+'.');
         if(o.unknown.length){say('Verify '+o.unknown.join(', ')+' before estimating impact.');continue;}
         say('Newly covered groups • '+(o.gained.join(', ')||'none')+'. Groups losing their only confirmed match • '+(o.lost.join(', ')||'none')+'.');
         if(o.backed.length)say('Another position still covers groups '+o.backed.join(', ')+'.');
         if(o.unclear.length)say('Review unresolved constraints in groups '+o.unclear.join(', ')+'.');
         if(position)for(const n of [...o.gained,...o.lost,...o.backed])source(groups[n-1].ref);
        }
       }
       if(!shown)say('No matching gaps or options in the approved evidence.');
       say('These examples are independent. Visibility assumes all display controls allow the study. Ask “show setting tradeoffs” or “explain options for group 1”.');
      }
      function showCoverage([,topic,which,without,at,group]){
       const groups=coverageGroups(),covered=groups.filter(g=>g.positions.length);
       const list=xs=>xs.join(', ')||'none';
       const ids=xs=>list(xs.map(g=>g.id));
       const positions=[...new Set(covered.flatMap(g=>g.positions))].sort((a,b)=>a-b);
       const describe=g=>{
        say('Group '+g.id+' • requirement '+g.members.map(x=>x.id).join(' or ')+' • '+g.status+
         (g.positions.length?' at positions '+list(g.positions):'')+'.');
        source(g.ref);
       };
       say('Approved settings only • '+readingResult.description+'. No live refresh or chart edit. Alternatives count once. No option selected.');
       say(covered.length+' of '+groups.length+' groups have a confirmed match. This does not verify the entire passage.');
       if(gaps.length)say(gaps.length+' unsupported lines remain outside this review.');
       for(const [t,ref] of limits){
        source(ref);
        say(t.toUpperCase()+' • '+(readingResult.restrictions.get(t)||'Copy limit outside this approval.'));
       }
       if(topic==='copy limit evidence'){
        if(!limits.size)say('No supported one-copy restriction in the quote.');
        return;
       }
       if(group){
        const g=groups[Number(group)-1];
        if(!g){say('Choose a group from 1 to '+groups.length+'.');return;}
        describe(g);
        for(const r of g.members){
         const result=readingResult.results.get(r.id);
         say('Requirement '+r.id+' • '+(result?result.status+' • '+result.text:'outside approval.'));
        }
        return;
       }
       if(at||without){
        const k=Number(at||without),affected=covered.filter(g=>g.positions.includes(k));
        if(!affected.length){say('Position '+k+' has no confirmed match in this reading. Its presence cannot be inferred.');return;}
        if(at){say('Position '+k+' supports groups '+ids(affected)+'.');affected.forEach(describe);return;}
        const lost=affected.filter(g=>g.positions.length===1);
        say('Hypothetical only, keeping all other position numbers fixed. Without evidence from position '+k+
         ', groups losing their only confirmed match • '+ids(lost)+'. Still covered elsewhere • '+ids(affected.filter(g=>!lost.includes(g)))+'. Copy limits are not recalculated.');
        lost.forEach(describe);
        return;
       }
       if(topic==='shared study positions'||which==='requirements share a study'){
        let shared=false;
        for(const k of positions){
         const matches=rows.filter(r=>readingResult.results.get(r.id)?.positions?.includes(k));
         if(matches.length<2)continue;
         shared=true;say('Position '+k+' matches requirements '+list(matches.map(r=>r.id))+'.');
         matches.forEach(source);
        }
        if(!shared)say('No confirmed shared position.');
        return;
       }
       if(topic==='minimum study sets'||topic==='essential study positions'){
        if(!covered.length){say('No confirmed positions to compare.');return;}
        // The chart adapter verifies at most eight settings, so at most 255 subsets.
        let best=Infinity,sets=[];
        for(let mask=1;mask<(1<<positions.length);mask++){
         const selected=positions.filter((k,j)=>mask&(1<<j));
         if(selected.length>best||!covered.every(g=>g.positions.some(k=>selected.includes(k))))continue;
         if(selected.length<best){sets=[];best=selected.length;}
         sets.push(selected);
        }
        const essential=positions.filter(k=>covered.some(g=>g.positions.length===1&&g.positions[0]===k));
        say('Only confirmed groups are included. Essential across all covers • '+list(essential)+'. Present in every minimum set • '+
         list(positions.filter(k=>sets.every(set=>set.includes(k))))+'.');
        say('Minimum positions • '+best+'. Equally small sets • '+sets.length+'. Evidence only. This does not recommend removing studies.');
        if(topic==='minimum study sets')sets.forEach((set,j)=>say('Set '+(j+1)+' • positions '+list(set)+'.'));
        return;
       }
       const shown=topic==='uncovered groups'||which?groups.filter(g=>!g.positions.length):groups;
       if(!shown.length)say('Every group has at least one confirmed match. Check any separate restrictions above.');
       shown.forEach(describe);
       say('Ask “explain group 1”, “show minimum study sets” or “what if position 1 were unavailable?”');
      }
      function showReading(target){
       if(!readingResult){say('No approved chart evidence yet. Preview a settings comparison.');return;}
       const {description,results,restrictions}=readingResult;
       say('Recorded panel • '+description+'. Approved requirements • '+[...results.keys()].join(', ')+'. Settings only. No live refresh.');
       const outside=rows.filter(r=>!results.has(r.id));
       if(outside.length)say('Not checked in this reading • '+outside.map(r=>r.id).join(', ')+'.');
       const matches=[...results].filter(([,r])=>r.status==='Matched').map(([id])=>id);
       say('Matching requirements • '+(matches.join(', ')||'none')+'. No other rule or checklist step is marked complete.');
       const shown=target?[target]:rows.filter(r=>results.has(r.id));
       for(const row of shown){
        const r=results.get(row.id);
        source(row);
        say(r?r.status+' • '+r.text:'Outside this approved comparison. Preview this requirement separately.');
       }
       for(const ref of new Set(shown.map(x=>x.alternative).filter(Boolean))){
        source(ref);
        const ids=rows.filter(x=>x.alternative===ref).map(x=>x.id);
        const met=ids.filter(id=>results.get(id)?.status==='Matched');
        say('Alternative group '+ids.join(' or ')+' • '+(met.length?'matching options '+met.join(', ')+'. No option selected automatically.':
         ids.some(id=>!results.has(id)||results.get(id).status==='Uncertain')?'incomplete evidence.':'neither option matched.'));
       }
       for(const [t,text] of restrictions)if(shown.some(x=>x.t===t)){source(limits.get(t));say(text);}
       if(gaps.length)say(gaps.length+' unsupported lines remain outside the comparison.');
      }
      function previewSettings(scope,prior=null){
       if(incomplete||!scope.length){say('No comparison. Select complete supported requirements without unresolved conditions.');return;}
       const target=checklistChart({});
       if(!target){say('No ready active panel. Review the quoted requirements without chart evidence.');return;}
       if(prior&&(!prior.key||panelKey(target)!==prior.key)){
        say('The original panel, market, interval or replay mode changed. Start a new settings comparison.');return;
       }
       const start=Date.now(),buttons=element('div');
       say('Read-only settings preview • '+target.description+' • requirements '+scope.map(r=>r.id).join(', ')+'.');
       for(const row of scope)source(row);
       if(scope.some(row=>row.slot))say('Explicit study positions refer to the full ordered indicator list.');
       for(const [t,ref] of limits)if(scope.some(x=>x.t===t))source(ref);
       say(prior?'Compare against the previous reading of this exact scope. Only the latest two verdicts per requirement stay in this review. Confirm within 60 seconds.':
        'Uses the stated requirements, independent of your hypothetical choices. A new reading replaces the previous scope. Confirm within 60 seconds.');
       const confirm=element('button','','Compare approved settings'),cancel=element('button','','Cancel settings comparison');
       confirm.type=cancel.type='button';buttons.append(confirm,cancel);box.append(buttons);
       const valid=()=>selected===choice&&canNavigate()&&!busy&&reading.contains(box)&&box.contains(buttons)&&
        Date.now()>=openedAt&&Date.now()-openedAt<300000&&Date.now()>=start&&Date.now()-start<60000;
       const same=live=>live&&live.panel===target.panel&&live.adapter===target.adapter&&live.target===target.target&&live.url===target.url;
       cancel.onclick=()=>{if(buttons.contains(cancel)&&box.contains(buttons)){buttons.replaceChildren();say('Comparison cancelled. Previous evidence unchanged.');}};
       confirm.onclick=()=>{
        if(!buttons.contains(confirm)||!box.contains(buttons))return;
        buttons.replaceChildren();
        const stop=()=>{if(box.contains(buttons))say('Panel changed or approval expired. No new evidence. Preview again.');};
        if(!valid())return stop();
        const live=checklistChart({});
        if(!valid()||!same(live))return stop();
        const settings=sourceStudies(live);
        if(!valid()||!same(checklistChart({}))||!valid())return stop();
        const results=new Map(scope.map(row=>[row.id,assess(row,live,settings)]));
        const restrictions=new Map();
        let limitsClear=true;
        for(const t of limits.keys())if(scope.some(row=>row.t===t)){
         const count=settings?.rows.filter(x=>x.t===t).length;
         if(count==null||count>1)limitsClear=false;
         restrictions.set(t,count==null?'Copy limit unverified.':count+' configured copies including hidden studies. '+
          (count>1?'Quoted one-copy limit exceeded.':'No excess configured copies.'));
        }
        if(prior&&(prior!==readingResult||prior.key!==panelKey(live)))return stop();
        const next={description:live.description,results,restrictions,limitsClear:limitsClear&&restrictions.size===limits.size,
         key:panelKey(live),repairs:studyRepairs(scope,results,settings,live)};
        changes=prior?compareReadings(prior,next):null;
        readingResult=next;
        if(!prior||!results.has(inspected?.id))inspected=scope[0];
        box.replaceChildren();
        if(prior)showChanges({mode:'all'});else showReading(null);
        navigation();
       };
      }
      function navigation(){
       if(!rows.length||incomplete)return;
       if(inspected){
        say('Focus • requirement '+inspected.id+'. This selection changes no other result.');
        if(inspected.id>1)action('Previous requirement','previous requirement');
        if(inspected.id<rows.length)action('Next requirement','next requirement');
        action('Preview focused settings','compare this requirement with the chart');
       }
       if(focus)action('Preview pair settings','compare this pair with the chart');
       action('Preview all settings','compare all requirements with the chart');
       if(readingResult){
        action('Show approved evidence','show approved evidence');
        action('Review requirement coverage','show requirement coverage');
        action('Show uncovered groups','show uncovered groups');
        action('Explain setting gaps','show setting gaps');
        action('Check tradeoffs','show setting tradeoffs');
        action('Find shared positions','show shared study positions');
        action('Preview same settings again','recheck approved settings');
        if(changes){
         action('Compare readings','compare approved readings');
         action('Compare group coverage','compare group coverage');
         action('New matches','which requirements now match');
         action('Lost matches','which requirements stopped matching');
         action('Still missing','which requirements are still missing');
         action('Uncertain comparisons','which results are uncertain');
        }
        action('Clear settings readings','forget the settings comparison');
        if(coverageGroups().some(g=>!g.positions.length&&g.members.some(r=>readingResult.results.has(r.id))))action('Next unresolved requirement','next unresolved requirement');
       }
       for(const row of rows)action('Focus on requirement '+row.id,'focus on requirement '+row.id);
       action('Return to source review','show all requirements');
      }
      function inspect(q){
       const recheck=recheckIntent(q);
       if(recheck){showChanges(recheck);navigation();return true;}
       const direct=/^(?:focus on|choose|inspect|show evidence for) requirement #?(\d+)$/.exec(q);
       const direction=/^(next|previous) (?:requirement|alternative)$/.exec(q);
       const chart=/^(?:compare|check|preview) (all requirements|these alternatives|this pair|this requirement|requirement #?(\d+))(?: with| against| on) (?:the |my |the current |my current )?(?:chart|panel|chart settings)$/.exec(q);
       if(q==='next unresolved requirement'||q==='which requirements are missing'){
        if(!readingResult)say('No approved chart evidence yet. Preview a settings comparison.');
        else{
         const unresolved=coverageGroups().filter(g=>!g.positions.length).flatMap(g=>g.members).filter(x=>readingResult.results.has(x.id));
         if(q==='next unresolved requirement'&&unresolved.length){
          inspected=unresolved.find(x=>x.id>(inspected?.id||0))||unresolved[0];
          showReading(inspected);
         }else{
          if(!unresolved.length)say('No unresolved approved requirements. A matching alternative covers its group. Copy limits and unsupported lines need separate review.');
          for(const status of ['Not matched','Uncertain']){
           const ids=unresolved.filter(x=>readingResult.results.get(x.id).status===status).map(x=>x.id);
           say(status+' • '+(ids.join(', ')||'none')+'.');
          }
          say('Outside approval • '+(rows.filter(x=>!readingResult.results.has(x.id)).map(x=>x.id).join(', ')||'none')+'.');
          for(const row of unresolved){source(row);say(readingResult.results.get(row.id).text);}
         }
        }
       }else if(chart){
        const scope=chart[2]?[rows[Number(chart[2])-1]]:chart[1]==='this requirement'?[inspected]:
         chart[1]==='this pair'?(focus?[focus.a,focus.b]:[]):chart[1]==='these alternatives'?
          inspected?.alternative?rows.filter(r=>r.alternative===inspected.alternative):
          focus?[focus.a,focus.b]:rows.filter(r=>r.alternative):rows;
        if(!scope.length||scope.some(x=>!x))say('Choose a listed requirement or pair before comparing.');
        else previewSettings(scope);
       }else if(direct||direction){
        const next=direct?Number(direct[1]):(inspected?.id||0)+(direction[1]==='next'?1:-1);
        const row=rows[next-1];
        if(direction&&q.endsWith('alternative')&&inspected?.alternative&&row?.alternative!==inspected.alternative)
         say('End of this alternative group. Use next or previous requirement to leave it.');
        else if(!row)say('No such requirement. Focus unchanged. Choose 1 to '+rows.length+'.');
        else{
         inspected=row;
         if(readingResult)showReading(row);
         else{source(row);say('No approved result for this requirement.');}
        }
       }else if(/^(?:show approved evidence|which (?:of (?:these|the) )?(?:requirements?|alternatives?|options?) (?:match|matches|matched)(?: (?:my|the|this) (?:chart|panel))?|what was checked)$/.test(q))showReading(null);
       else if(/^(?:why did (?:it|this requirement) (?:fail|match)|show (?:its|the focused) evidence)$/.test(q)){
        if(!inspected)say('Choose a requirement to inspect first.');else showReading(inspected);
       }else return false;
       navigation();return true;
      }
      function turn(q){
       if(selected!==choice||!reading.contains(box))return 'Select the passage again.';
       box.replaceChildren();
       if(inspect(q))return;
       say('Private indicator requirements • '+s.file+' • result '+(s.index+1)+'. Quote only. No chart read or edit.');
       const numbers=(q.match(/\d+/g)||[]).map(Number);
       const pick=/^(?:compare|explain|review|why|do|can) (?:the )?requirements? \d+ (?:and|with|vs) (?:requirement )?\d+(?: conflict| coexist)?$/.test(q);
       const restore=/^undo (?:my |the )?(?:last )?(?:choice|interpretation)$/.test(q);
       const keep=/^keep (?:only )?requirement (\d+)$/.exec(q);
       const assumption=/^(?:use|assume|try) (one copy|the same copy|separate copies|two copies)$/.exec(q);
       const count=/^(?:how many (?:indicator )?(?:copies|studies|indicators)|count (?:indicator )?copies)/.test(q);
       const all=count||/^(?:show all requirements|review indicator requirements|reset (?:my )?interpretations)$/.test(q);
       if(pick){
        const [a,b]=numbers.map(n=>rows[n-1]);
        if(!a||!b||a===b){say('Choose two different listed requirement numbers between 1 and '+rows.length+'.');return;}
        focus=pairs.find(p=>[a,b].includes(p.a)&&[a,b].includes(p.b))||{a,b,key:a.id+' and '+b.id,independent:true};
       }else if(all)focus=pairs.length===1?pairs[0]:null;
       if(q.startsWith('reset ')){history.length=0;choices.clear();say('Original interpretations restored.');}
       else if(restore){
        const last=history.pop();
        if(!last)say('No interpretation to undo.');
        else{focus=last.pair;if(last.old)choices.set(focus.key,last.old);else choices.delete(focus.key);say('Previous interpretation restored.');}
       }else if(keep||assumption){
        if(!focus||focus.independent)say('Choose one pair first, for example “Compare requirements 1 and 2”.');
        else{
         const {a,b,key}=focus;
         const decision=keep?Number(keep[1])===a.id?'first':Number(keep[1])===b.id?'second':null:
          /one|same/.test(assumption[1])?'same':'separate';
         if(!decision)say('That requirement is outside this pair.');
         else if(incomplete||assumption&&(a.alternative||b.alternative||a.negative||b.negative||a.slot&&b.slot||limits.has(a.t)))
          say('The source scope or explicit restriction prevents that assumption. No interpretation changed.');
         else if(choices.get(key)!==decision){
          history.push({pair:focus,old:choices.get(key)});if(history.length>24)history.shift();
          choices.set(key,decision);
         }
        }
       }
       if(incomplete)say('A qualifier or incomplete boundary prevents a definitive comparison.');
       if(!pairs.length&&rows.length>1)say('Different indicator families are independent unless assigned the same position.');
       if(rows.length<2)say('Fewer than two supported indicator requirements. More evidence is needed.');
       const shown=focus?[focus.a,focus.b]:rows;
       for(const row of shown)source(row);
       for(const [type,ref] of limits)if(shown.some(x=>x.t===type))source(ref);
       if(focus?.independent)say('These are different indicator families. Their periods can coexist.');
       else for(const pair of focus?[focus]:pairs)explain(pair);
       if(count)inventory();
       if(q==='what should i clarify'||q==='what is missing'||q==='what evidence is missing'){
        if(incomplete)say('Clarify the full condition or exception before treating these as simultaneous requirements.');
        else if(!focus)say('Identify the two settings and whether both apply to the same chart position.');
        else{
         const {a,b}=focus;
         if(a.negative||b.negative)say('Clarify which copies the exclusion covers and which visibility instruction applies.');
         else if(!a.n||!b.n)say('Ask for the missing period before assuming an exact length.');
         else if(a.slot&&b.slot||limits.has(a.t))say('Confirm whether the stated position or copy limit is mandatory and which setting takes priority.');
         else if(a.n!==b.n||a.src&&b.src&&a.src!==b.src)say('Ask whether these settings belong to separate copies or one shared copy.');
         else if(a.src!==b.src)say('Ask whether the unspecified source must match the named source.');
         else say('The listed settings overlap. Confirm whether two separate instances are intentional.');
        }
       }
       if(gaps.length){
        say('Uninterpreted lines • '+gaps.length+'. No requirements inferred from them.');
        for(const gap of gaps){source(gap);say(gap.reason);}
       }
       if(focus&&!focus.independent&&!incomplete){
        const {a,b}=focus;
        if(!a.alternative&&!b.alternative&&!a.negative&&!b.negative&&!(a.slot&&b.slot)&&!limits.has(a.t)){
         action('Try one copy','use one copy');action('Try separate copies','use separate copies');
        }
        for(const x of [a,b])action('Keep requirement '+x.id+' for comparison','keep requirement '+x.id);
       }
       if(!focus&&pairs.length)say('Ask “Compare requirements '+pairs[0].key+'” to clarify a pair.');
       if(focus&&rows.length>2)action('Show all requirements','show all requirements');
       if(rows.length>1)action('Count indicator copies','count indicator copies');
       if(!incomplete&&rows.length){
        say('Ask “Compare all requirements with my chart” to preview a read-only check. Focus on one requirement to limit its scope.');
        if(focus)action('Preview pair settings','compare this pair with the chart');
        action('Preview all settings','compare all requirements with the chart');
        if(readingResult)action('Show approved evidence','show approved evidence');
        for(const row of shown)action('Focus on requirement '+row.id,'focus on requirement '+row.id);
       }
       if(history.length){action('Undo interpretation','undo interpretation');action('Reset interpretations','reset interpretations');}
      }
      reading.followup.indicatorReview={box,turn,recheckIntent};
      turn(question);box.scrollIntoView?.({block:'nearest'});
      return 'Indicator review shown in private results.';
     }
     function closedCriterion(line){
      const text=line.trim().replace(/\bmust cross /i,'crosses ').replace(/ *(>=|<=|>|<|≥|≤) */g,' $1 ').replace(/^[-*•]\s+/,'').replace(/[ \t]+/g,' ')
       .replace(/^(?:rule: |check (?:that )?)?(?:on (?:the )?(?:(?:last|latest) )?(?:closed|completed) (?:bar|candle),? )?/i,'')
       .replace(/(?: on (?:the )?(?:(?:last|latest) )?(?:closed|completed) (?:bar|candle)| at (?:bar|candle) close)?\.?$/i,'');
      const horizon=/ (?:in|within|during|over) (?:the )?(?:last|past) (\d{1,3}) (?:closed|completed) (?:bars?|candles?)$/i.exec(text);
      if(horizon){
       const count=Number(horizon[1]);
       if(!count||count>100)return {error:'Use a crossing window of 1 to 100 closed bars.'};
       const core=text.slice(0,horizon.index);
       if(/\b(?:last|latest|past|within|during|over)\b/i.test(core))return null;
       const base=closedCriterion(core);
       if(!base?.closed?.cross||base.closed.lookback)return null;
       return {closed:{...base.closed,lookback:count},title:base.title+' • last '+count+' closed bars'};
      }
      const pair=/^(?:the )?ema(?: ([1-9]\d{0,2})|\(([1-9]\d{0,2})\)) (cross(?:es|ed)? (?:above|below)) (?:the )?ema(?: ([1-9]\d{0,2})|\(([1-9]\d{0,2})\))$/i.exec(text);
      if(pair){
       const n=Number(pair[1]||pair[2]),other=Number(pair[4]||pair[5]),op=pair[3].toLowerCase();
       if(n===other||Math.min(n,other)<2||Math.max(n,other)>500)return {error:'Compare two different EMA lengths from 2 to 500.'};
       return {closed:{kind:'ema',n,other,op,cross:true},title:'Closed EMA '+n+' '+op+' EMA '+other};
      }
      const price=/^(?:the )?(?:(?:last|latest) (?:closed |completed )?(?:bar |candle )?)?close(?: price)? (?:is |must be )?(above|below|at least|at most|greater than|less than|cross(?:es|ed)? above|cross(?:es|ed)? below|>=|<=|>|<|≥|≤) (?:the )?(?:ema(?: ([1-9]\d{0,2})|\(([1-9]\d{0,2})\))|([1-9]\d{0,2})[- ]period ema)(?: on close)?$/i.exec(text);
      const oscillator=/^rsi(?: ([1-9]\d{0,2})|\(([1-9]\d{0,2})\))(?: on close)? (?:is |must be )?(above|below|at least|at most|greater than|less than|cross(?:es|ed)? above|cross(?:es|ed)? below|>=|<=|>|<|≥|≤) ((?:0|[1-9]\d{0,2})(?:\.\d{1,4})?)$/i.exec(text);
      if(!price&&!oscillator)return null;
      const n=Number(price?price[2]||price[3]||price[4]:oscillator[1]||oscillator[2]);
      const limit=price?null:Number(oscillator[4]),op=(price?price[1]:oscillator[3]).toLowerCase();
      if(n<2||n>500||limit>100)return {error:'Use a period from 2 to 500 and an RSI threshold from 0 to 100.'};
      const kind=price?'ema':'rsi',cross=op.startsWith('cross');
      return {closed:{kind,n,op,limit,cross},title:price?'Closed price '+op+' EMA '+n:'Closed RSI '+n+' '+op+' '+limit};
     }
     function closedWindow(live){
      const {panel,data:d}=live;
      try{
       if(!panel||panel.market()!==d.market||panel.interval()!==d.frame||typeof d.replay!=='boolean'||
          panel.replay()!==d.replay)return {error:'Active panel or replay scope unverified.'};
       const raw=panel.smartBars(),sec=panel.sec();
       if(!Number.isSafeInteger(sec)||sec<=0||!Array.isArray(raw)||raw.length<2||raw.length>50000)
        return {error:'Need a verified interval and 2 to 50,000 loaded bars.'};
       // The release exposes raw epoch seconds, truncated at the replay cursor.
       // Keep only closes followed by a later bar. Ignore the tail price entirely.
       const bars=[];
       for(let i=0;i<raw.length;i++){
        const time=raw[i]?.time;
        if(!Number.isSafeInteger(time)||time<0||time>253402300799||i&&time<=bars[i-1].time)
         return {error:'Invalid, repeated or unordered candle times.'};
        if(i===raw.length-1){
         if(time>Math.floor(Date.now()/1000))return {error:'Following bar is ahead of the device clock.'};
         if(d.windowKey!==JSON.stringify([raw.length,bars[0].time,time]))return {error:'The loaded candle window changed.'};
         if(time-bars[i-1].time<sec)return {error:'The next timestamp does not establish a completed interval.'};
         return {bars,tail:time,sec};
        }
        const close=raw[i]?.close;
        if(!Number.isFinite(close))return {error:'A completed candle lacks a finite close.'};
        bars.push({time,close});
       }
      }catch{return {error:'Local candle history unavailable.'};}
     }
     function closedChecks(rules,live,depth,anchorTime=null){
      const sample=closedWindow(live),cache=new Map(),core=window.CPC;
      const stamp=time=>new Date(time*1000).toISOString().replace('.000Z',' UTC').replace('T',' ');
      const unknown=text=>({pass:false,known:false,closed:true,text:'Uncertain • '+text+' No verdict.'});
      const bars=sample.bars;
      function seriesFor(kind,n){
       const key=kind+' '+n;
       if(!cache.has(key)){
        let series=null;
        try{
         series=kind==='ema'?core.ema(bars.map(b=>b.close),n):core.rsi(bars.map(b=>({close:b.close})),n);
        }catch{}
        cache.set(key,Array.isArray(series)&&series.length===bars.length?series:null);
       }
       return cache.get(key);
      }
      function evaluate({spec},age){
       if(sample.error)return unknown(sample.error);
       const {kind,n,other,op,limit,cross,lookback=1}=spec.closed;
       const available=bars.length-age;
       if(depth&&age&&bars.at(-age).time-bars.at(-1-age).time<sample.sec)return unknown('Following timestamp does not confirm a completed interval.');
       const needed=Math.max(n,other||0)+Number(kind==='rsi')+(cross?lookback:0);
       const key=kind.toUpperCase()+' '+n;
       if(available<needed)return unknown((other?key+' vs EMA '+other:key)+' needs '+needed+' closed bars here. Available • '+available+
        '. Missing • '+(needed-available)+'.'+(cross?' The requested window includes '+lookback+' transitions and needs a preceding value.':''));
       if(cross)for(let k=1;k<=lookback;k++){
        if(bars.at(-age-k).time-bars.at(-age-k-1).time!==sample.sec)
         return unknown('A gap separates the two closed bars at '+stamp(bars.at(-age-k-1).time)+' and '+stamp(bars.at(-age-k).time)+'. Crossing unverified for the requested window.');
       }
       const series=seriesFor(kind,n),second=other?seriesFor('ema',other):null;
       if(!series||other&&!second)return unknown((other&&!second?'EMA '+other:key)+' calculation unavailable.');
       const point=i=>{
        const b=bars.at(i-age),v=series.at(i-age),rhs=second?.at(i-age);
        if(!Number.isFinite(v)||kind==='rsi'&&(v<0||v>100)||other&&!Number.isFinite(rhs))return null;
        return {left:(other||kind==='rsi')?v:b.close,right:other?rhs:kind==='ema'?v:limit,
         text:'Bar opened '+stamp(b.time)+' • close '+b.close+' • '+key+' '+v+
          (other?' • EMA '+other+' '+rhs:kind==='rsi'?' • threshold '+limit:'')+'.'};
       };
       const up=/above|greater|least|>|≥/.test(op),inclusive=/at least|at most|=|≥|≤/.test(op);
       const beyond=p=>up?p.left>p.right:p.left<p.right;
       const last=point(-1);
       if(!last)return unknown('No finite '+key+' value for the required closed bars.');
       if(!cross){
        const pass=last.left===last.right?inclusive:beyond(last);
        let boundary='';
        if(depth&&!pass){
         const distance=Math.abs(last.left-last.right);
         const unit=kind==='rsi'?'RSI points':'price units';
         if(!distance)boundary='Equal at the boundary. This comparator requires strictly '+(up?'above':'below')+'.';
         else if(Number.isFinite(distance))boundary='Recorded gap to '+(kind==='rsi'?'threshold':'EMA '+n)+' • '+Number(distance.toPrecision(8))+' '+unit+' '+(up?'below':'above')+'.'+(inclusive?' Equality counts.':' Equality alone would not meet the rule.');
        }
        return {known:true,closed:true,pass,boundary,exercise:depth?last.text:null,distance:depth?Math.abs(last.left-last.right):null,
         ...(!depth?{observed:last.left,reference:last.right}:{}),
         text:last.text+' “'+op+'” • '+(pass?'met':'not met')+'. '+(inclusive?'Equality counts.':'Equality excluded.')};
       }
       // Each transition ends inside the requested window. Keep only bounded
       // evidence strings, never chart objects or unapproved future bars.
       const events=[];
       let latest,exercise;
       for(let k=1;k<=lookback;k++){
        const current=point(-k),prior=point(-k-1);
        if(!current||!prior)return unknown('No finite pair at '+stamp(bars.at(-age-k).time)+'. The full crossing window cannot be checked.');
        const event=!beyond(prior)&&beyond(current);
        const reason=event?'Moved from '+(prior.left===prior.right?'equality':'the opposite side')+' to strictly '+(up?'above':'below')+'.':
         current.left===current.right?'Touched the boundary. Equality is not a crossing.':
         beyond(current)?'Already on the requested side. No new crossing.':'Did not finish on the requested side.';
        const evidence='Previous • '+prior.text+' Current • '+current.text+' '+reason;
        if(k===1){latest=evidence;if(depth&&lookback===1)exercise='Previous • '+prior.text+' Current • '+current.text;}
        if(event){
         const distinct=p=>Math.abs(p.left-p.right)>64*Number.EPSILON*Math.max(Math.abs(p.left),Math.abs(p.right));
         const pairLabel=p=>' • first '+Number(p.left.toPrecision(11))+', second '+Number(p.right.toPrecision(11))+',';
         events.push({age:k-1,evidence,priorPair:pairLabel(prior),currentPair:pairLabel(current),strict:distinct(prior)&&distinct(current),before:stamp(bars.at(-age-k-1).time),opened:stamp(bars.at(-age-k).time)});
        }
       }
       const hit=events[0],range=lookback+' closed-bar transitions ending at '+stamp(bars.at(-1-age).time);
       return {known:true,closed:true,pass:!!hit,events,latest,range,exercise,
        text:(hit?.evidence||latest)+' “'+op+'” • '+(hit?'met':'not met')+'. '+events.length+' matching crossings in '+range+'.'+
         (hit?.age?' Most recent match • '+hit.age+' closed bars ago. Latest transition did not match.':hit?' Latest transition matched.':'')};
      }
      const results=rules.map(rule=>evaluate(rule,0)),timeline=[];
      if(depth&&bars){
       // CPC EMA and Wilder RSI are causal. Use each bar's own series index,
       // and only its predecessor for a crossing. Never sample the tail.
       for(let age=0;age<Math.min(depth,bars.length);age++){
        const time=bars.at(-1-age).time;
        const checks=age?rules.map(rule=>evaluate(rule,age)):results;
        const missing=checks.some(r=>!r.known),failed=checks.some(r=>r.known&&!r.pass);
        const contiguous=age+1<bars.length&&time-bars.at(-age-2).time===sample.sec;
        timeline.push({age,time,sec:sample.sec,contiguous,opened:stamp(time),checks,missing,failed,match:!missing&&!failed});
       }
      }
      // Revisit the original event on its exact timestamp, independently
      // of the moving lookback in the approved rule.
      let anchor=null;
      if(anchorTime!==null&&bars){
       const index=bars.findIndex(b=>b.time===anchorTime);
       if(index>=0)anchor=evaluate({spec:{closed:{...rules[0].spec.closed,lookback:1}}},bars.length-index-1);
      }
      const end=closedWindow(live);
      if(core!==window.CPC||sample.error!==end.error||bars&&(end.sec!==sample.sec||end.tail!==sample.tail||
         end.bars.length!==bars.length||bars.some((b,i)=>b.time!==end.bars[i].time||b.close!==end.bars[i].close)))return null;
      const evidence=bars?(live.data.replay?'Replay • cursor bar excluded. ':'Local history • newest bar excluded. ')+
       bars.length+' closed bars from '+stamp(bars[0].time)+'. Following bar opened '+stamp(sample.tail)+
       '. Raw close calculations using loaded history. Feed freshness and continuity unverified.':'No verified closed-candle window.';
      const overlay=!depth&&bars&&rules.some(r=>r.spec.closed.other)&&bars.slice(-600).every((b,i,list)=>!i||b.time-list[i-1].time===sample.sec)?sample:null;
      return {results,evidence,timeline,overlay,anchor,sample:depth||anchorTime!==null?sample:null};
     }
     // Citation numbers are local to one verified results view. No passage
     // text enters the page task planner or a saved comparison.
     function compareChartCitations(ids,question,prior=null){
      if(ids.length<2||ids.length>5||new Set(ids).size!==ids.length)return 'Choose 2 to 5 distinct citation numbers.';
      const picks=ids.map(id=>sources.find(s=>s.index+1===id));
      if(picks.some(s=>!s||s.clipped||data.rows[s.index].partial))return 'Choose complete, verified citations from these results.';
      const spans=picks.map(s=>({s,from:s.offset+s.start,to:s.offset+s.end}));
      if(spans.some((a,i)=>spans.slice(i+1).some(b=>a.s.file===b.s.file&&a.from<b.to&&b.from<a.to)))
       return 'Overlapping citations from the same file cannot count as distinct passages.';
      const entries=[],groups=new Map();
      const conditionKey=({kind,n,other,op,cross,limit,lookback=1})=>{
       const direction=/above|greater|least|>|≥/.test(op)?'up':'down';
       return JSON.stringify([kind,n,other,limit,direction,cross,lookback,/at least|at most|=|≥|≤/.test(op)]);
      };
      for(const {s,from} of spans){
       const quote=s.excerpt.slice(s.start,s.end),left=s.excerpt.slice(0,s.start),right=s.excerpt.slice(s.end);
       const qualified=/\b(?:unless|except\w*|excluding|exempt\w*|waiv\w*|while|if|when|otherwise|instead|optional|ignore|never|without|only|provided|subject to|or|not|avoid|after|before|until|requires?|depends on|examples?|hide|disable|exclude|then|and)\b/i;
       const boundary=/\S$/.test(left)||/^\S/.test(right)||
        /(?:\b(?:not|never|unless|except|if|when|ignore|without|only|avoid)|[:,])\s*$/i.test(left)||
        /^\s*(?:unless|except|not|never|if|when|and|or|provided|subject to|only|but|without|before|after)\b/i.test(right);
       const uncertain=qualified.test(quote)||boundary;
       for(const match of quote.matchAll(/[^\r\n]+/g)){
        const line=match[0].trim();
        if(!line)continue;
        const start=from+match.index+match[0].indexOf(line);
        const entry={id:s.index+1,file:s.file,line,start,allowNegative:!boundary&&quote.trim()===line};
        entries.push(entry);
        const spec=!uncertain&&closedCriterion(line);
        if(!spec?.closed){
         entry.reason=uncertain?'Qualifier, sequence or incomplete boundary. Whole citation withheld.':spec?.error||'Unsupported standalone condition. No action taken.';
         continue;
        }
        const key=conditionKey(spec.closed);
        if(!groups.has(key))groups.set(key,{spec,refs:[],ids:new Set(),number:groups.size+1});
        const g=groups.get(key);
        g.refs.push(entry);g.ids.add(entry.id);entry.group=g;
       }
      }
      if(ids.some(id=>!entries.some(e=>e.id===id)))return 'Choose citations with nonempty quoted text.';
      if(entries.length>36||groups.size>12)return 'Choose fewer citations. Review up to 36 lines and 12 distinct conditions.';
      const rules=[...groups.values()],gaps=entries.filter(e=>!e.group);
      const box=element('div'),controls=element('div'),result=element('div');
      if(prior)prior.pending.replaceChildren(box);
      else{forgetSelection();checklistReportPanel=box;evidence.append(box);}
      box.setAttribute('aria-live','polite');
      const fresh=()=>reading.contains(box)&&canNavigate()&&Date.now()>=openedAt&&Date.now()-openedAt<300000&&
       picks.every(s=>{
        const r=data.rows[s.index];
        return r&&r.file===s.file&&r.offset===s.offset&&r.quoteOffset===s.offset+s.start&&r.excerpt===s.excerpt&&
         !r.partial&&!r.clipped&&r.quote===s.excerpt.slice(s.start,s.end);
       });
      const say=(parent,t)=>parent.append(element('p','',t));
      const cite=(parent,e)=>{
       say(parent,'Citation '+e.id+' • '+e.file+' • characters '+e.start+'–'+(e.start+e.line.length-1));
       parent.append(element('mark','',e.line));
       if(e.reason)say(parent,e.reason);
      };
      say(box,'Review citations '+ids.join(', ')+'. '+rules.length+' distinct conditions. '+gaps.length+' unverified lines. Repeated conditions count once per passage.');
      for(const e of entries){
       if(e.group)say(box,'Condition '+e.group.number+' • '+e.group.spec.title);
       cite(box,e);
      }
      box.append(controls);
      const snapshot=rules.length?checklistChart({}):null;
      const same=x=>x&&x.panel===snapshot.panel&&x.adapter===snapshot.adapter&&x.url===snapshot.url&&x.target===snapshot.target&&x.data.windowKey===snapshot.data.windowKey;
      let approved=null;
      const pending=element('div');
      box.append(pending,result);
      const baseline=prior?.record;
      const record={ids,groups,gaps,snapshot};
      const session={box,answer,pending,record,fresh};
      function differences(parent,measured){
       const tell=t=>say(parent,t);
       const removed=baseline.ids.filter(id=>!ids.includes(id)),added=ids.filter(id=>!baseline.ids.includes(id));
       tell((measured?'Approved correction':'Proposed correction')+' • removed citations '+removed.join(', ')+' • added citations '+added.join(', ')+'.');
       if(measured){
        tell('Previous reading • '+baseline.snapshot.description+' • '+baseline.evidence);
        tell('New reading • '+snapshot.description+' • '+record.evidence);
       }
       let changes=0;
       for(const key of new Set([...baseline.groups.keys(),...groups.keys()])){
        const a=baseline.groups.get(key),b=groups.get(key);
        const lost=a?.refs.filter(e=>removed.includes(e.id))||[],gain=b?.refs.filter(e=>added.includes(e.id))||[];
        const changed=measured&&a&&b&&a.result.text!==b.result.text;
        if(!lost.length&&!gain.length&&!changed)continue;
        changes++;
        tell(!a?'Added condition '+b.number:!b?'Removed condition '+a.number:
         'Retained condition '+a.number+' → '+b.number+' • citations '+[...a.ids].join(', ')+' → '+[...b.ids].join(', ')+'.');
        if(a&&b&&a.ids.size===baseline.ids.length&&b.ids.size!==ids.length)tell('No longer shared by every citation.');
        if(a&&b&&a.ids.size!==baseline.ids.length&&b.ids.size===ids.length)tell('Now shared by every citation.');
        for(const e of lost){tell('Removed support');cite(parent,e);}
        for(const e of gain){tell('New support');cite(parent,e);}
        if(changed&&!lost.length&&!gain.length){tell('Unchanged sources, different chart evidence.');for(const e of b.refs)cite(parent,e);}
        if(measured){
         const status=r=>!r.known?'unknown':r.pass?'met':'failed';
         if(a&&b&&!changed)tell('Chart evidence unchanged • '+status(b.result)+'.');
         else{
          if(a)tell('Before • '+status(a.result)+' • '+a.result.text);
          if(b)tell('After • '+status(b.result)+' • '+b.result.text);
         }
        }
       }
       for(const e of baseline.gaps)if(removed.includes(e.id)){tell('Removed unverified line');cite(parent,e);}
       for(const e of gaps)if(added.includes(e.id)){tell('New unverified line');cite(parent,e);}
       if(!changes)tell('No supported condition changed.');
      }
      let clarification=null;
      function correction(q){
       const sayHere=t=>say(result,t);
       if(/^(?:cancel|discard) (?:the )?(?:citation )?correction$/.test(q)){
        clarification=null;pending.replaceChildren();sayHere('Correction discarded. Approved citations • '+ids.join(', ')+'.');return;
       }
       if(/^(?:show citation changes|what changed in the comparison|explain the correction)$/.test(q)){
        if(baseline)differences(result,true);else sayHere('No approved correction yet.');
        return;
       }
       pending.replaceChildren();
       const revise=next=>{
        const note=compareChartCitations(next,'coverage',session);
        if(!pending.children.length)sayHere(note);
        return note;
       };
       if(q==='restore previous citations'){
        if(!baseline){sayHere('No previous citation set in this comparison.');return;}
        return revise(baseline.ids);
       }
       const choice=/^(?:i meant|use|choose) (citation|character) #?(\d+)$/.exec(q);
       if(choice){
        if(!clarification){sayHere('No ambiguous source is awaiting clarification. Specify which citation to replace.');return;}
        const options=clarification.matches.filter(s=>(choice[1]==='character'?s.offset+s.start:s.index+1)===Number(choice[2]));
        if(options.length!==1){sayHere('Choose one of the matching citations • '+clarification.matches.map(s=>s.index+1).join(', ')+'.');return;}
        q='replace citation '+clarification.from+' with citation '+(options[0].index+1);
       }
       clarification=null;
       const edit=/^(?:replace|change|swap) (?:citation|passage) #?(\d+) (?:with|for|to) (.+)$/.exec(q);
       if(!edit||!ids.includes(Number(edit[1]))){sayHere('Choose a current citation • '+ids.join(', ')+'. Example “Replace citation '+ids[0]+' with citation 4”.');return;}
       const from=Number(edit[1]),number=/^(?:(?:citation|passage) )?#?(\d+)$/.exec(edit[2]);
       const named=/^(?:the )?(?:file|source) ["“]?(.+?)["”]?(?: at character (\d+))?$/.exec(edit[2]);
       let to=number?Number(number[1]):null;
       if(named){
        const matches=sources.filter(s=>s.file.toLowerCase()===named[1]&&(!named[2]||s.offset+s.start===Number(named[2])));
        if(matches.length!==1){
         if(matches.length>1)clarification={from,matches};
         sayHere(matches.length?'Several passages match. Choose a citation number or specify the starting character. Say Use citation N or Use character N.':'No verified passage at that source location.');
         for(const s of matches)sayHere('Citation '+(s.index+1)+' • '+s.file+' • character '+(s.offset+s.start));
         return;
        }
        to=matches[0].index+1;
       }
       if(!to||ids.includes(to)){sayHere('Choose a different verified citation outside '+ids.join(', ')+'.');return;}
       return revise(ids.map(id=>id===from?to:id));
      }
      // Compare the predicates themselves. A reading that meets one but
      // fails another does not establish that the two cannot hold together.
      let reviewedConflicts=!baseline;
      // Navigation belongs to one approved comparison. Keep only positions
      // and citation numbers, never another copy of private source text.
      let conflictWalk=null;
      const conflictMove=q=>/^(?:show (?:me )?(?:the )?)?(first|last|next|previous|repeat|back to)(?: (?:the|this))? (?:citation )?(conflict|conflict list|conflict page)$/.exec(q);
      const conflictMap=q=>/^(?:show (?:the )?citation conflict map|which citation conflicts with (?:the )?most (?:others|citations)|how many conflicts does each citation have)$/.test(q);
      session.conflictFollow=q=>conflictMap(q)||!!(conflictMove(q)&&(conflictWalk||q.includes('citation')));
      // Interval overlap is necessary, not sufficient for different studies
      // to produce those values on the same price path. Only a shared
      // recorded close can witness all of the supported tests together.
      let historyReview=null;
      function historyButton(label,fn){
       const button=element('button','',label);button.type='button';
       button.onclick=()=>{
        if(!busy&&fresh()&&result.contains(button)&&reading.followup.citationReview===session)fn();
       };
       result.append(button);
      }
      function historicalMiss(q,tell){
       if(!historyReview){tell('No approved citation history. Ask “Preview citation history”.');return;}
       const {scope,list,rows,uncertain,position}=historyReview;
       const fails=b=>b.checks.flatMap((c,i)=>c.known&&!c.pass?[i]:[]);
       const full=rows.filter(b=>!uncertain.length&&!b.missing);
       const partial=full.filter(b=>b.failed&&b.checks.some(c=>c.pass));
       const idsOf=i=>[...list[i].ids].filter(id=>scope.includes(id));
       const stamp=b=>'History bar '+(b.age+1)+' • '+b.opened;
       tell('Approved citation history • '+scope.join(', ')+' • '+snapshot.description+'. Recorded UTC opens only. No refresh.');
       tell('Fully checked • '+full.length+' of '+rows.length+'. Incomplete bars excluded from ranking • '+(rows.length-full.length)+'. Each distinct condition counts once.');
       function drill(bar){
        if(!bar){tell('Choose history bar 1 to '+rows.length+'.');return;}
        historyReview.position=bar.age;
        const missed=fails(bar);
        tell(stamp(bar)+' • '+bar.outcome+'. Met '+bar.checks.filter(c=>c.pass).length+' of '+list.length+' evaluated conditions.');
        if(!full.includes(bar))tell('Incomplete evidence. This candle cannot be ranked.');
        else if(!missed.length)tell('Every condition passed. No limiting requirement.');
        else if(missed.length===list.length)tell('Every condition failed. No partial match.');
        else tell((missed.length===1?'Sole limiting condition • ':'Jointly failed conditions • ')+missed.map(i=>list[i].number).join(', ')+'.');
        for(const id of scope){
         const own=list.flatMap((g,i)=>g.ids.has(id)?[bar.checks[i]]:[]);
         const absent=uncertain.filter(e=>e.id===id).length;
         tell('Citation '+id+' • '+own.filter(c=>c.pass).length+' met, '+own.filter(c=>c.known&&!c.pass).length+
          ' failed, '+(absent+own.filter(c=>!c.known).length)+' uncheckable.');
        }
        for(const e of uncertain)cite(result,e);
        for(const [i,c] of bar.checks.entries()){
         tell('Condition '+list[i].number+' • '+(!c.known?'uncheckable':c.pass?'met':'failed')+' • citations '+idsOf(i).join(', ')+'.');
         for(const e of list[i].refs)if(scope.includes(e.id))cite(result,e);
         tell(c.text);
         if(c.boundary)tell(c.boundary);
        }
       }
       const when=/\b(?:on|at) (\d{4}-\d\d-\d\d(?: \d\d:\d\d(?::\d\d)?)?)(?: utc)?$/.exec(q);
       if(when){
        const found=rows.filter(b=>b.opened.startsWith(when[1]));
        if(!found.length){tell('No recorded open at that UTC time. No nearest candle substituted.');return;}
        if(found.length>1){
         tell('Multiple recorded opens. Choose a history bar number or give the exact UTC open.');
         for(const b of found.slice(0,10))tell(stamp(b));
         if(found.length>10)tell('Showing 10 of '+found.length+' opens.');
         return;
        }
        drill(found[0]);return;
       }
       const byBar=/\bhistory (?:bar|candle) #?(\d+)$/.exec(q);
       if(byBar||/\b(?:that|this|there|here|selected)\b/.test(q)){
        drill(byBar?rows[Number(byBar[1])-1]:rows[position]);return;
       }
       const follow=/\b(?:previous|older|next|newer)\b/.test(q);
       const requested=/\bfor (?:condition|citation) #?\d+$/.exec(q)?.[0];
       const filter=requested||(follow?historyReview.missFilter:'')||'';
       const byCondition=/\bcondition #?(\d+)$/.exec(filter),bySource=/\bcitation #?(\d+)$/.exec(filter);
       const index=byCondition?list.findIndex(g=>g.number===Number(byCondition[1])):-1;
       if(byCondition&&index<0){tell('Choose an evaluated condition • '+list.map(g=>g.number).join(', ')+'.');return;}
       if(bySource&&!scope.includes(Number(bySource[1]))){tell('Choose a historical citation • '+scope.join(', ')+'.');return;}
       if(!partial.length){
        tell('No fully checked partial matches. True bars and bars where every condition failed are excluded.');
        if(uncertain.length)for(const e of uncertain)cite(result,e);
        return;
       }
       if(/\b(?:most often|breakdown|limiting conditions|limited the result|held .* back)\b/.test(q)){
        const groups=list.map((g,i)=>{
         const failed=partial.filter(b=>!b.checks[i].pass);
         return {g,i,failed,sole:failed.filter(b=>fails(b).length===1)};
        }).filter(g=>g.failed.length);
        const peak=Math.max(...groups.map(g=>g.sole.length));
        const leaders=groups.filter(g=>g.sole.length===peak);
        tell(peak?(leaders.length>1?'Tied most frequent':'Most frequent')+' sole limiter • condition '+leaders.map(g=>g.g.number).join(', ')+'.':
         'No single limiter. Every partial match missed multiple requirements.');
        for(const {g,i,failed,sole} of groups){
         tell('Condition '+g.number+' • citations '+idsOf(i).join(', ')+' • sole failures '+sole.length+', joint failures '+(failed.length-sole.length)+'.');
         for(const e of g.refs)if(scope.includes(e.id))cite(result,e);
         const b=sole[0]||failed[0];
         tell((sole.length?'Latest sole miss • ':'Latest joint miss • ')+stamp(b)+' • '+b.checks[i].text);
        }
        return;
       }
       const pool=partial.filter(b=>(!byCondition||!b.checks[index].pass)&&(!bySource||fails(b).some(i=>idsOf(i).includes(Number(bySource[1])))));
       if(!pool.length){tell('No fully checked partial match failed that requirement or citation.');return;}
       historyReview.missFilter=filter;
       if(filter)tell('Filtered '+filter+'. Ask “Best citation near misses” for all conditions.');
       const fewest=Math.min(...pool.map(b=>fails(b).length));
       let ranked=pool.filter(b=>fails(b).length===fewest);
       tell('Fewest failed conditions • '+fewest+'. Tied bars • '+ranked.length+'. Newest first. No combined price and RSI score.');
       if(byCondition&&/\b(?:closest|smallest gap)\b/.test(q)){
        if(!ranked.every(b=>Number.isFinite(b.checks[index].distance))){
         tell('No comparable numeric gap for this event. Showing the fewest-failure group.');
        }else{
         const smallest=Math.min(...ranked.map(b=>b.checks[index].distance));
         ranked=ranked.filter(b=>b.checks[index].distance===smallest);
         tell('Smallest absolute boundary gap for condition '+list[index].number+' among these bars • '+Number(smallest.toPrecision(8))+
          (list[index].spec.closed.kind==='rsi'?' RSI points.':' price units.'));
        }
       }
       const older=/\b(?:previous|older)\b/.test(q),newer=/\b(?:next|newer)\b/.test(q);
       const bar=older?ranked.find(b=>b.age>position):newer?ranked.slice().reverse().find(b=>b.age<position):
        /\b(?:earliest|oldest|first)\b/.test(q)?ranked.at(-1):ranked[0];
       if(!bar){tell('No '+(older?'older':'newer')+' tied near miss in this selection.');return;}
       tell('Best partial matches • '+ranked.slice(0,8).map(b=>b.age+1).join(', ')+(ranked.length>8?' …':'')+'.');
       drill(bar);
       tell('Ask “Previous citation near miss”, “Which condition limited the result?” or “Explain history bar '+(bar.age+1)+'”.');
      }
      // Temporary Library layers use the registered price series directly.
      // Removal is by object identity, never the global last-drawing command.
      function narrowMarkerHits(review,all,request,tell){
       const {list,rows}=review;
       let hits=all,excluded=0;
       const parts=request.split(' where ');
       let date=parts[0],condition=parts[1];
       if(request.startsWith('where ')){date='';condition=request.slice(6);}
       if(parts.length>2||!date&&!condition){tell('Specify a UTC date or one condition filter.');return null;}
       if(date){
        const range=/^(?:from|between) (.+?) (?:to|through|and) (.+)$/.exec(date);
        const edge=/^(on|at|before|after) (.+)$/.exec(date);
        function parse(value){
         const m=/^(\d{4}-\d\d-\d\d)(?: (\d\d:\d\d)(?::(\d\d))?)?(?: utc)?$/.exec(value);
         if(!m)return null;
         const iso=m[1]+'T'+(m[2]||'00:00')+':'+(m[3]||'00')+'Z';
         const start=Date.parse(iso)/1000;
         if(!Number.isSafeInteger(start)||new Date(start*1000).toISOString().slice(0,19)!==iso.slice(0,19))return null;
         return {start,end:start+(m[3]?1:m[2]?60:86400)};
        }
        const a=(range||edge)&&parse(range?.[1]||edge[2]),b=range?parse(range[2]):a;
        if(!a||!b||a.start>=b.end){tell('Choose an ordered UTC range, for example “from 2026-01-01 03:00 to 2026-01-01 07:00 UTC”.');return null;}
        hits=hits.filter(h=>edge?.[1]==='before'?h.time<a.start:edge?.[1]==='after'?h.time>=a.end:h.time>=a.start&&h.time<b.end);
       }
       let explain=()=>null;
       if(condition){
        const m=/^condition #?(\d+) (just turned true|became true|stayed true|was already true|(?:is )?within (\d+(?:\.\d{1,8})?) (rsi points?|price units?)(?: of (?:the )?(?:boundary|threshold))?)$/.exec(condition);
        if(!m){tell('Try “where condition 1 just turned true” or “where condition 2 is within 5 RSI points”.');return null;}
        const index=list.findIndex(g=>g.number===Number(m[1]));
        if(index<0){tell('Choose an evaluated condition • '+list.map(g=>g.number).join(', ')+'.');return null;}
        const g=list[index],c=g.spec.closed;
        if(m[3]){
         const unit=c.kind==='rsi'?'RSI points':'price units',limit=Number(m[3]);
         if(c.cross){tell('A crossing needs two values over time. A single boundary gap is unavailable.');return null;}
         if(!Number.isFinite(limit)||!m[4].startsWith(unit.toLowerCase().slice(0,-1))){tell('Condition '+g.number+' uses '+unit+'. No unit conversion assumed.');return null;}
         hits=hits.filter(h=>Number.isFinite(h.checks[index].distance)&&h.checks[index].distance<=limit);
         explain=h=>'Condition '+g.number+' • absolute gap '+Number(h.checks[index].distance.toPrecision(8))+' '+unit+' (inclusive filter).';
        }else{
         const priorPass=/stayed|already/.test(m[2]);
         hits=hits.filter(h=>{
          const previous=rows[h.age+1]?.checks[index];
          if(!h.contiguous||!previous?.known){excluded++;return false;}
          return previous.pass===priorPass;
         });
         explain=h=>'Condition '+g.number+' • preceding close '+rows[h.age+1].opened+' • '+(priorPass?'already met':'not met')+'. '+rows[h.age+1].checks[index].text;
        }
       }
       const label='UTC bar opens • '+request+'. '+hits.length+' of '+all.length+' verified matches retained.'+
        (excluded?' Prior evidence missing or nonconsecutive • '+excluded+'.':'');
       if(!hits.length){tell(label+' No matching markers. No broader selection substituted.');return null;}
       return {hits,label,explain};
      }
      function citationMarkers(mode,tell,filter){
       const review=historyReview;
       if(mode==='undo'){
        if(!reading.releaseCitationLayer){tell('No Library marker layer to undo.');return;}
        tell(reading.releaseCitationLayer()?'Removed the Library marker layer.':'Could not confirm removal. Retry undo on the original panel.');return;
       }
       if(reading.releaseCitationLayer){tell('Undo the existing Library marker layer before adding another.');return;}
       if(!review){tell('Approve a citation history check first.');return;}
       const {rows,scope,list,sample,chart,series}=review;
       const all=rows.filter(b=>b.outcome==='true'&&!b.missing&&b.checks.every(c=>c.known&&c.pass));
       const panel=snapshot.panel;
       if(!all.length){tell('No verified true closes to mark. False and uncheckable bars are excluded.');return;}
       const filtered=mode==='filter'?narrowMarkerHits(review,all,filter,tell):null;
       if(mode==='filter'&&!filtered)return;
       const hits=filtered?.hits||all;
       if(snapshot.data.replay){tell('Replay evidence is read-only. Recheck a live panel for markers.');return;}
       if(!sample||[chart?.timeScale,series?.priceToCoordinate,series?.attachPrimitive,series?.detachPrimitive,panel?.bars].some(fn=>typeof fn!=='function')){
        tell('The original chart does not expose marker controls.');return;
       }
       const attach=series.attachPrimitive,detach=series.detachPrimitive,zone=review.zone;
       const current=()=>historyReview===review&&reading.followup?.citationReview===session&&fresh()&&
        panel.chart===chart&&panel.series===series&&series.attachPrimitive===attach&&series.detachPrimitive===detach&&
        panel.TZ===zone&&panel.visible?.()!==false&&panel.market()===snapshot.data.market&&panel.interval()===snapshot.data.frame&&
        panel.sec()===sample.sec&&panel.replay()===false&&window.msCharts?.list?.filter(p=>p.id===panel.id).length===1&&window.msCharts.list.includes(panel);
       const verify=()=>{
        try{
         if(!current()||!Number.isSafeInteger(zone)||busy)return false;
         const live=checklistChart({});
         if(!live||live.panel!==panel||live.target!==snapshot.target||live.url!==snapshot.url||live.adapter!==snapshot.adapter)return false;
         const raw=panel.smartBars(),shown=panel.bars();
         return raw.length===sample.bars.length+1&&shown.length===raw.length&&raw.at(-1).time===sample.tail&&shown.at(-1).time===sample.tail+zone&&
          sample.bars.every((b,i)=>b.time===raw[i].time&&b.close===raw[i].close&&b.time+zone===shown[i].time&&b.close===shown[i].close)&&
          typeof chart.timeScale()?.timeToCoordinate==='function'&&current();
        }catch{return false;}
       };
       const stale='Panel, source, display time or prices changed. Review citation history again.';
       if(!verify()){tell(stale);return;}
       let focus=mode==='latest'?0:mode==='earliest'?hits.length-1:hits.findIndex(b=>b.age===review.position);
       if(mode==='selected'&&focus<0){tell('The selected bar is not a verified match. Choose a true history bar.');return;}
       if(focus<0)focus=0;
       const chosen=new Set(mode==='all'||filtered?hits:[hits[focus]]);
       const started=Date.now();
       const valid=()=>Date.now()>=started&&Date.now()-started<30000&&verify();
       function draw(){
        result.replaceChildren();
        if(!valid()){tell(stale);return;}
        const b=hits[focus];
        tell('Marker preview • '+snapshot.description+' • citations '+scope.join(', ')+'. '+chosen.size+' of '+hits.length+' true closes selected.');
        if(filtered){tell(filtered.label);if(filtered.explain(b))tell(filtered.explain(b));}
        tell('Ask “Explain citation marker '+(b.age+1)+'” or “How fresh are these citation markers?”');
        tell('Ask “What happened after these markers over the next 3 bars?” or “Compare earlier vs later markers over 2 bars”.');
        tell('Temporary numbered dots at recorded close prices. Numbers refer to history bars. No source text on chart. Confirm within 30 seconds.');
        tell('Match '+(focus+1)+' • history bar '+(b.age+1)+' • '+b.opened+' • close '+sample.bars.at(-1-b.age).close+' • '+(chosen.has(b)?'included':'excluded')+'.');
        for(const [i,g] of list.entries()){
         for(const e of g.refs)if(scope.includes(e.id))cite(result,e);
         tell(b.checks[i].text);
        }
        if(focus+1<hits.length)historyButton('Older marker',()=>{focus++;draw();});
        if(focus>0)historyButton('Newer marker',()=>{focus--;draw();});
        historyButton(chosen.has(b)?'Exclude this close':'Include this close',()=>{if(!chosen.delete(b))chosen.add(b);draw();});
        historyButton('Only this close',()=>{chosen.clear();chosen.add(b);draw();});
        historyButton(filtered?'All filtered closes':'All true closes',()=>{for(const h of hits)chosen.add(h);draw();});
        historyButton('Cancel citation markers',()=>{result.replaceChildren();tell('Marker preview cancelled.');});
        if(!chosen.size){review.markerProof=null;return;}
         const {bars,sec}=sample;
         const stamp=t=>new Date(t*1000).toISOString().replace('.000Z',' UTC').replace('T',' ');
         const format=x=>Number.isFinite(x)?String(Number(x.toPrecision(10))):'unavailable';
         const delta=x=>(x>0?'+':'')+format(x);
        function windowAfter(h,n){
          const index=bars.length-1-h.age,base=bars[index],path=[];
          let gap='';
          for(let k=1;k<=n;k++){
           const p=bars[index+k];
           const expected=base.time+k*sec;
           if(!p){
            if(sample.tail!==expected)gap='Expected '+stamp(expected)+', next observed open '+stamp(sample.tail)+'.';
            break;
           }
           if(p.time!==expected){gap='Expected '+stamp(expected)+', observed '+stamp(p.time)+'.';break;}
           const next=bars[index+k+1]?.time??sample.tail;
           if(next-p.time<sec){gap='Following timestamp too early to verify '+stamp(p.time)+'.';break;}
           path.push(p);
          }
         return {base,path,gap};
        }
        let comparison,previous;
        function compareOutcomes(q,write,parent){
         if(!review.attached&&!valid()){write('Preview expired or inputs changed. Review citation history again.');return;}
         if(!verify()){write(stale);return;}
         const windows=/^compare (\d+)(?: bars?)? (?:and|vs|versus|with) (\d+) (?:bars?|candles?) after (?:these |selected |the )?(?:citation )?markers$/.exec(q);
         const halves=/^compare earlier (?:and|vs|versus|with) later (?:citation )?markers (?:over|after|for) (\d+) bars?$/.exec(q);
         const groups=/^compare (?:citation )?markers? (.+?) (?:vs|versus|with) (?:citation )?markers? (.+?) (?:over|after|for) (\d+) bars?$/.exec(q);
         const revision=/^change marker group ([ab]) to (?:markers? )?(.+)$/.exec(q);
         const horizon=/^change marker comparison to (\d+) bars?$/.exec(q);
         const inspect=/^(?:show|inspect) (?:the )?(largest move|biggest rise|biggest drop) in marker group ([ab])$/.exec(q);
         const undo=q==='undo marker comparison';
         const pool=hits.filter(h=>chosen.has(h)).sort((a,b)=>a.time-b.time).map(h=>h.age+1);
         const ids=s=>/^#?\d+(?:(?:, *| and )#?\d+)*$/.test(s)?s.match(/\d+/g).map(Number):[];
         let plan;
         if(windows){
          if(+windows[1]>=+windows[2]){write('Choose a shorter horizon first, then a longer one.');return;}
          plan={a:pool,b:pool,x:+windows[1],y:+windows[2],paired:true};
         }else if(halves){
          const count=Math.floor(pool.length/2);
          if(!count){write('Select at least two markers for earlier and later groups.');return;}
          plan={a:pool.slice(0,count),b:pool.slice(-count),x:+halves[1],y:+halves[1]};
         }else if(groups)plan={a:ids(groups[1]),b:ids(groups[2]),x:+groups[3],y:+groups[3]};
         else if(undo){
          if(!previous){write('No earlier marker comparison to restore.');return;}
          plan=previous;
         }else if(revision||horizon||inspect){
          if(!comparison){write('Compare selected markers first.');return;}
          if(!inspect&&comparison.paired){write('Replace both horizons together, for example “Compare 1 vs 3 bars after these markers”.');return;}
          plan=revision?{...comparison,[revision[1]]:ids(revision[2])}:horizon?{...comparison,x:+horizon[1],y:+horizon[1]}:comparison;
         }else{write('Try “Compare 1 vs 3 bars after these markers” or “Compare marker 6 with marker 4 over 2 bars”.');return;}
         const {a,b,x,y,paired}=plan;
         if(x<1||y<1||x>50||y>50){write('Choose horizons from 1 to 50 bars.');return;}
         if(!a.length||!b.length||[...a,...b].some(i=>!pool.includes(i))){write('Use only selected marker numbers • '+pool.join(', ')+'.');return;}
         if(!paired&&new Set([...a,...b]).size!==a.length+b.length){write('Each marker may appear only once across both groups.');return;}
         if(!inspect){previous=undo?null:comparison;comparison=plan;}
         const measure=(numbers,n)=>numbers.map(id=>{
          const h=hits.find(row=>row.age+1===id);
          const {base,path,gap}=windowAfter(h,n);
          const value=path.at(-1)?.close-base.close;
          return {id,h,path,value,reason:gap?'gap':path.length<n?'incomplete':!Number.isFinite(value)?'numeric limit':''};
         });
         const left=measure(a,x),right=measure(b,y);
         const usable=rows=>rows.filter(r=>!r.reason&&(!paired||![...left,...right].some(o=>o.id===r.id&&o.reason)));
         const A=usable(left),B=usable(right);
         if(inspect){
          const group=inspect[2]==='a'?A:B,n=inspect[2]==='a'?x:y;
          const score=v=>inspect[1]==='largest move'?Math.abs(v):inspect[1]==='biggest rise'?v:-v;
          const peak=Math.max(...group.map(r=>score(r.value)));
          if(!(peak>0)){write('No qualifying '+inspect[1]+' among '+group.length+' comparable windows.');return;}
          const ties=group.filter(r=>score(r.value)===peak);
          write('Group '+inspect[2].toUpperCase()+' • '+inspect[1]+' among '+group.length+' • markers '+ties.map(r=>r.id).join(', ')+'. Showing the first listed path. Ask for any tied marker by number.');
          investigate('show '+n+' bars after citation marker '+ties[0].id,write,parent);return;
         }
         write((undo?'Restored • ':'')+snapshot.description+' • '+(paired?'Same markers at two horizons. Only complete pairs enter both summaries.':'Separate marker groups.')+' UTC bar opens. Changes from marker close in price units.');
         const omitted=pool.filter(i=>!a.includes(i)&&!b.includes(i));
         if(omitted.length)write('Outside this comparison • '+omitted.join(', ')+'. Still selected.');
         const summarize=(label,all,used,n)=>{
          write('Group '+label+' • '+n+' bars • markers '+all.map(r=>r.id).join(', ')+' • complete '+all.filter(r=>!r.reason).length+'/'+all.length+' • compared '+used.length+'/'+all.length+'.');
          for(const r of all)if(!used.includes(r))write('Marker '+r.id+' excluded • '+(r.reason||'other horizon unavailable')+'.');
          const times=used.flatMap(r=>r.path.map(p=>p.time)),unique=new Set(times);
          if(used.length){
           const values=used.map(r=>r.value).sort((a,b)=>a-b),m=Math.floor(values.length/2);
           const median=values.length%2?values[m]:values[m-1]/2+values[m]/2;
           write('Higher '+values.filter(v=>v>0).length+'/'+used.length+' • lower '+values.filter(v=>v<0).length+'/'+used.length+' • flat '+values.filter(v=>v===0).length+'/'+used.length+' • median '+delta(median)+' • repeated later observations within group '+(times.length-unique.size)+'.');
           for(const r of used)write('Marker '+r.id+' • '+r.h.opened+' → '+stamp(r.path.at(-1).time)+' • '+delta(r.value)+'.');
          }
          return unique;
         };
         const l=summarize('A',left,A,x),r=summarize('B',right,B,y);
         write('Distinct later candles shared across groups • '+[...l].filter(t=>r.has(t)).length+' of '+new Set([...l,...r]).size+' total. Shared observations overlap.');
         if(!A.length||!B.length)write('Insufficient comparable evidence in one or both groups.');
         else if(paired){
          const turns=A.filter((r,i)=>Math.sign(r.value)*Math.sign(B[i].value)<0);
          write('Opposite directions at the two endpoints • '+turns.length+'/'+A.length+(turns.length?' • markers '+turns.map(r=>r.id).join(', '):'')+'.');
         }
         write('Citations '+scope.join(', ')+'. Historical only. Feed freshness unverified. Try “Show largest move in marker group A” or “Undo marker comparison”.');
         if(!paired)write('Revise with “Change marker group B to markers '+b.join(', ')+'” or “Change marker comparison to 2 bars”.');
         for(const g of list)for(const e of g.refs)if(scope.includes(e.id))cite(parent,e);
        }
        function investigate(q,write,parent){
         const request=/^(?:what happened|what changed|compare|show)(?: (?:the )?(?:next )?(\d+) (?:closed )?(?:bars?|candles?))? after (?:(?:these|the|those|selected|my) )?(?:citation )?(markers|closes|marker #?\d+)(?: (?:over|in|for) (?:the )?(?:next )?(\d+) (?:closed )?(?:bars?|candles?))?$/.exec(q);
         if(!request||request[1]&&request[3]){
          write('Ask “What happened after these markers over the next 3 bars?” or “Show 2 candles after citation marker 4”.');return;
         }
         const n=Number(request[1]??request[3]??1);
         if(n<1||n>50){write('Choose 1 to 50 completed candles after each marker.');return;}
         const number=request[2].match(/\d+/)?.[0];
         const selected=hits.filter(h=>chosen.has(h)&&(!number||h.age+1===Number(number)));
         if(!selected.length){write('Choose a selected history bar number • '+[...chosen].map(h=>h.age+1).join(', ')+'.');return;}
         if(!review.attached&&!valid()){write('Preview expired or inputs changed. Review citation history again.');return;}
         if(!verify()){write(stale);return;}
         const complete=[],details=[];
         let gaps=0,unfinished=0,overlap=false;
         const covered=new Set();
         for(const h of selected){
          const {base,path,gap}=windowAfter(h,n);
          const label='Marker '+(h.age+1)+' • '+h.opened+' close '+base.close+' → ';
          const last=path.at(-1);
          const endpoint=last?stamp(last.time)+' close '+last.close:'no later verified close';
          if(gap||path.length<n){
           if(gap)gaps++;else unfinished++;
           details.push(label+(gap?'timing gap':'incomplete')+' • '+path.length+'/'+n+' • '+endpoint+'. '+gap+' Excluded from comparison.');
          }else{
           const change=last.close-base.close;
           if(!Number.isFinite(change)){details.push(label+'Change exceeds numeric range. Excluded from comparison.');continue;}
           complete.push(change);
           for(const p of path){if(covered.has(p.time))overlap=true;covered.add(p.time);}
           const pct=base.close>0&&Number.isFinite(change/base.close*100)?delta(change/base.close*100)+'%':'percentage unavailable';
           const values=path.map(p=>p.close);
           details.push(label+endpoint+' • '+delta(change)+' price units • '+pct+' • later closing range '+Math.min(...values)+' to '+Math.max(...values)+'.');
          }
          if(selected.length===1){
           for(const [i,p] of path.entries())details.push('+'+(i+1)+' • '+stamp(p.time)+' close '+p.close+' • change from marker '+delta(p.close-base.close)+'.');
          }
         }
         write('After selected markers • '+snapshot.description+' • next '+n+' closed bars • '+sec+' seconds each. UTC bar opens. Latest reviewed open '+rows[0].opened+'. Forming candle excluded.');
         write('Selected '+selected.length+' • complete '+complete.length+' • incomplete '+unfinished+' • timing gaps '+gaps+'.');
         if(complete.length){
          complete.sort((a,b)=>a-b);
          const m=Math.floor(complete.length/2);
          const median=complete.length%2?complete[m]:complete[m-1]/2+complete[m]/2;
          write('Complete windows only • higher '+complete.filter(x=>x>0).length+' • lower '+complete.filter(x=>x<0).length+' • unchanged '+complete.filter(x=>x===0).length+' • median change '+delta(median)+' price units.');
          if(overlap)write('Some windows share later candles. These observations overlap.');
         }else write('No complete windows to compare.');
         for(const line of details)write(line);
         if(filtered)write(filtered.label);
         write('Recorded conditions for these markers • citations '+scope.join(', ')+'. Historical observations only. Feed freshness unverified.');
         for(const g of list)for(const e of g.refs)if(scope.includes(e.id))cite(parent,e);
         if(selected.length>1)write('For individual closes ask “Show '+n+' bars after citation marker '+(selected[0].age+1)+'”.');
        }
         const proof=(q,write,parent,after)=>{
          if(after==="compare")return compareOutcomes(q,write,parent);
          if(after)return investigate(q,write,parent);
          const live=verify();
          const age=Math.floor((Date.now()-review.captured)/1000);
          write('Recorded marker evidence • '+snapshot.description+' • citations '+scope.join(', ')+'. History age • '+(age<0?'clock changed':age+' seconds')+'.');
          write('Latest reviewed open • '+rows[0].opened+'. '+(live?'Loaded closes still match.':'Chart or inputs changed. Treat markers as historical only. Recheck citation history.')+' Feed freshness unverified.');
          if(Date.now()/1000>=rows[0].time+2*sample.sec)write('Another interval has elapsed by the device clock. No later close assumed.');
          if(!review.attached)write(Date.now()<started||Date.now()-started>=30000?'Marker approval expired. Start a new preview.':'Preview only. Approval time remaining • '+Math.ceil((started+30000-Date.now())/1000)+' seconds.');
          else write('Previously attached history bars • '+[...chosen].map(h=>h.age+1).join(', ')+'.');
          if(filtered)write(filtered.label);
          const label=/\bmarker #?(\d+)\b/.exec(q);
          const h=label?[...chosen].find(h=>h.age+1===Number(label[1])):chosen.has(b)?b:[...chosen][0];
          if(!h){write('Choose a selected history bar number • '+[...chosen].map(h=>h.age+1).join(', ')+'.');return;}
          write('Marker '+(h.age+1)+' • '+h.opened+' • recorded close '+sample.bars.at(-1-h.age).close+'. All '+list.length+' distinct conditions met.');
          if(filtered?.explain(h))write(filtered.explain(h));
          for(const [i,g] of list.entries()){
           write('Condition '+g.number+'.');
           for(const e of g.refs)if(scope.includes(e.id))cite(parent,e);
           write(h.checks[i].text);
          }
         };
         review.markerProof=proof;review.attached=false;
        review.proofNode=element('div');result.append(review.proofNode);
        tell('Selected history bars • '+hits.filter(h=>chosen.has(h)).map(h=>h.age+1).join(', ')+'.');
        historyButton('Confirm citation markers',()=>{
         result.replaceChildren();
         if(reading.releaseCitationLayer||!valid()){tell(stale);return;}
         const points=hits.filter(h=>chosen.has(h)).map(h=>({time:h.time+zone,close:sample.bars.at(-1-h.age).close,label:String(h.age+1)}));
         let active=true,timer;
         const renderer={draw(target){
          try{
           if(!active||!current())return;
           const scale=chart.timeScale(),raw=panel.smartBars();
           if(raw.length!==sample.bars.length+1||raw.at(-1).time!==sample.tail||
              !sample.bars.every((b,i)=>raw[i].time===b.time&&raw[i].close===b.close))return;
           target.useMediaCoordinateSpace(({context:c,mediaSize:size})=>{
            c.save();
            try{
             c.lineWidth=1.5;c.font='bold 10px sans-serif';c.textBaseline='middle';
             for(const p of points){
              const x=scale.timeToCoordinate(p.time),y=series.priceToCoordinate(p.close);
              if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>size.width||y>size.height)continue;
              c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle='#52efdb';c.fill();c.strokeStyle='#143134';c.stroke();
              c.fillStyle='#52efdb';c.fillText(p.label,x+6,y-8);
             }
            }finally{c.restore();}
           });
          }catch{}
         }};
         const view={zOrder:()=> 'top',renderer:()=>renderer},layer={paneViews:()=>[view]};
         const undo=element('button','','Undo citation markers');undo.type='button';
         let removed=false;
         const release=()=>{
          if(removed)return true;
          active=false;
          try{detach.call(series,layer);}catch{return false;}
          removed=true;review.markerProof=null;review.attached=false;
          if(timer!==undefined)window.clearTimeout?.(timer);
          if(reading.releaseCitationLayer===release)reading.releaseCitationLayer=null;
          undo.disabled=true;undo.textContent='Library markers removed';return true;
         };
         try{
          attach.call(series,layer);
          if(!valid()||reading.releaseCitationLayer)throw Error();
         }catch{
          if(!release()){reading.releaseCitationLayer=release;controls.append(undo);undo.onclick=release;}
          tell('Marker attachment not verified. Check the original chart.');return;
         }
         reading.releaseCitationLayer=release;review.attached=true;
         undo.onclick=()=>{if(reading.releaseCitationLayer===release){
          result.replaceChildren();tell(release()?'Removed the Library marker layer.':'Removal unverified. Retry undo.');
         }};
         controls.append(undo);
         if(window.setTimeout)timer=window.setTimeout(release,Math.max(0,openedAt+300000-Date.now()));
         tell('Attached '+points.length+' close markers to '+snapshot.description+'. Offscreen closes appear when visible. Undo here or dismiss the private review to remove them.');
        });
       }
       draw();
      }
      function showHistory(q,tell){
       if(!historyReview){tell('No approved citation history. Ask “Preview citation history”.');return;}
       const {scope,depth,list,rows,evidence,uncertain}=historyReview;
       tell('Recorded history • citations '+scope.join(', ')+' • '+snapshot.description+'. '+evidence);
       tell('True • '+rows.filter(b=>b.outcome==='true').length+'. False • '+rows.filter(b=>b.outcome==='false').length+
        '. Uncheckable • '+rows.filter(b=>b.outcome==='uncheckable').length+'. Reviewed '+rows.length+' of '+depth+' requested bars.');
       if(rows.length<depth)tell('Outside loaded history • '+(depth-rows.length)+'. No results assumed.');
       if(uncertain.length){
        tell('Uncheckable requirements prevent a true verdict. A verified failure still rules out a bar.');
        for(const e of uncertain)cite(result,e);
       }
       const hits=rows.filter(b=>b.outcome==='true');
       if(hits.length)tell('Try “Preview citation markers where condition '+list[0].number+' just turned true” or filter by UTC date.');
       if(hits.length)historyButton('Preview citation markers',()=>answer('markers',false,false,false,{markers:'all'}));
       if(hits.length)tell('Earliest verified open • '+hits.at(-1).opened+'. Latest verified open • '+hits[0].opened+'.');
       else tell('No verified joint match in this sample.');
       const index=/\bbar #?(\d+)\b/.exec(q);
       const filter=/\b(true|false|uncheckable)\b/.exec(q)?.[1]||(/\bmatch\b/.test(q)?'true':null);
       const eligible=filter?rows.filter(b=>b.outcome===filter):rows;
       const older=/\b(?:previous|older)\b/.test(q),newer=/\b(?:next|newer)\b/.test(q);
       const bar=index?rows[Number(index[1])-1]:
        older?eligible.find(b=>b.age>historyReview.position):
        newer?eligible.slice().reverse().find(b=>b.age<historyReview.position):
        /\b(?:first|earliest)\b/.test(q)?eligible.at(-1):eligible[0];
       if(!bar){
        tell(index?'Choose history bar 1 to '+rows.length+'.':'No '+(older?'older ':newer?'newer ':'')+(filter||'matching')+' bar in this reading.');return;
       }
       historyReview.position=bar.age;historyReview.missFilter='';
       tell('History bar '+(bar.age+1)+' • newest first • '+bar.opened+' • '+bar.outcome+'.');
       bar.checks.forEach((check,i)=>{
        const g=list[i];
        tell('Condition '+g.number+' • '+(!check.known?'uncheckable':check.pass?'true':'false')+'.');
        for(const e of g.refs)if(scope.includes(e.id))cite(result,e);
        tell(check.text);
       });
       tell('Ask “Best citation near misses”, “Which condition limited the result?” or “Explain history bar 1”.');
       tell('Ask “Earliest citation match”, “Show false history bar”, “Previous citation match” or “Show history bar 2”.');
      }
      function rehearseHistory(scope,list,rows,uncertain,blocked,sample,tell){
       // The chronological cursor is the only way forward. Do not publish a
       // historyReview or the global evidence string (which names the tail).
       const timeline=rows.slice().reverse(),answers=[],summaries=[];
       const refs=list.map(g=>g.refs.filter(e=>scope.includes(e.id)&&!uncertain.includes(e)));
       let bar=0,step=0;
       function control(label,fn){
        const button=element('button','',label);button.type='button';
        button.onclick=()=>{
         if(!result.contains(button))return;
         if(!fresh()||reading.followup?.citationReview!==session){result.replaceChildren();tell('Review expired or passages changed. Reapprove the checklist.');return;}
         if(!busy)fn();
        };
        result.append(button);
       }
       function stop(){result.replaceChildren();tell('Rehearsal ended. Manual checklist reports unchanged.');}
       const outcome=r=>!r.known?'unknown':r.pass?'met':'not met';
       const attempts=new Map();
       const readingFor=a=>timeline[a.bar].checks[a.step];
       function category(a){
        if(a.guess===null)return 'Skipped';
        if(a.right)return 'Correct';
        if(!readingFor(a).known)return 'Insufficient evidence';
        if(a.guess==='unknown')return 'Unsure despite available evidence';
        return a.guess==='met'?'False positive':'Missed match';
       }
       function explainAnswer(a){
        const g=list[a.step],r=readingFor(a);
        tell('Condition '+g.number+' • '+timeline[a.bar].opened+' • '+category(a)+'.');
        tell('Original answer • '+(a.guess??'skipped')+'. Recorded candle • '+outcome(r)+'. '+r.text);
        if(r.boundary)tell(r.boundary);
        tell('Manual report • '+(reports.get(g)||'open')+'. Independent of this candle and your rehearsal answers.');
        for(const e of refs[a.step])cite(result,e);
       }
       function inspectAnswers(items,index=0){
        result.replaceChildren();
        const a=items[index];
        tell('Original review • '+(index+1)+' of '+items.length+'.');
        explainAnswer(a);
        const opposite=category(a)==='False positive'?'Missed match':category(a)==='Missed match'?'False positive':null;
        const others=opposite&&answers.filter(x=>x.step===a.step&&category(x)===opposite);
        if(others?.length){
         control('Contrast opposite mistake',()=>{
          result.replaceChildren();
          const distance=x=>Math.abs(timeline[x.bar].time-timeline[a.bar].time);
          const nearest=Math.min(...others.map(distance));
          tell('Same condition • closest opposite mistake by elapsed time • '+nearest+' seconds apart. Independent examples.');
          explainAnswer(a);
          for(const other of others.filter(x=>distance(x)===nearest))explainAnswer(other);
          control('Back to mistake',()=>inspectAnswers(items,index));
         });
        }
        if(index)control('Previous reviewed answer',()=>inspectAnswers(items,index-1));
        if(index+1<items.length)control('Next reviewed answer',()=>inspectAnswers(items,index+1));
        control('Return to rehearsal summary',recap);
       }
       function retryChecks(pool,index=0){
        result.replaceChildren();
        const a=pool[index],row=timeline[a.bar],g=list[a.step],r=readingFor(a);
        tell('Private retry '+(index+1)+' of '+pool.length+' • '+row.opened+' • condition '+g.number+' • '+g.spec.title+'.');
        tell(r.exercise||'The required measurement is unavailable for this candle.');
        for(const e of refs[a.step])cite(result,e);
        const submit=guess=>{
         result.replaceChildren();
         if(guess===null)tell('Deferred. This check stays available without a new score.');
         else{
          const previous=attempts.get(a);
          const right=guess===outcome(r);
          attempts.set(a,{count:(previous?.count||0)+1,right});
          tell('Retry answer • '+guess+' • '+(right?'correct.':'incorrect.'));
          explainAnswer(a);
         }
         if(index+1<pool.length)control('Next retry check',()=>retryChecks(pool,index+1));
         control('Return to rehearsal summary',recap);
        };
        for(const label of ['met','not met','unknown'])control('Retry '+label,()=>submit(label));
        control('Defer retry',()=>submit(null));
        control('Pause retry',()=>{
         result.replaceChildren();tell('Paused at check '+(index+1)+' of '+pool.length+'.');
         control('Resume retry',()=>retryChecks(pool,index));
         control('Return to rehearsal summary',recap);
        });
       }
       function reviewMistakes(answered){
        const errors=answered.filter(a=>!a.right),skipped=answers.filter(a=>a.guess===null);
        const count=(set,label)=>set.filter(a=>category(a)===label).length;
        for(const [label,pass] of [['False positive',false],['Missed match',true]]){
         const known=answered.filter(a=>readingFor(a).known&&readingFor(a).pass===pass);
         tell(label+' • '+count(known,label)+' of '+known.length+' answered checks where the rule was '+(pass?'met':'not met')+'.');
        }
        tell('Definite answers without sufficient evidence • '+count(errors,'Insufficient evidence')+'. Unsure despite available evidence • '+count(errors,'Unsure despite available evidence')+'.');
        const pending=answers.filter(a=>!a.right&&!attempts.get(a)?.right);
        if(attempts.size){
         const recovered=[...attempts].filter(([,v])=>v.right).map(([a])=>a);
         tell('Retry submissions • '+[...attempts.values()].reduce((sum,v)=>sum+v.count,0)+'. Corrected original mistakes • '+recovered.filter(a=>a.guess!==null).length+' of '+errors.length+'. Completed skips correctly • '+recovered.filter(a=>a.guess===null).length+' of '+skipped.length+'. Still available • '+pending.length+'.');
        }
        if(errors.length)control('Inspect original mistakes',()=>inspectAnswers(errors));
        if(skipped.length)control('Inspect original skips',()=>inspectAnswers(skipped));
        if(pending.length){
         control('Retry outstanding checks',()=>retryChecks(pending));
         const pendingErrors=pending.filter(a=>a.guess!==null);
         if(pendingErrors.length&&pendingErrors.length<pending.length)control('Retry mistakes only',()=>retryChecks(pendingErrors));
         const steps=new Set(pending.map(a=>a.step));
         for(const i of steps){
          const group=pending.filter(a=>a.step===i);
          tell('Condition '+list[i].number+' • '+group.length+' outstanding. Among these, original false positives '+count(group,'False positive')+', missed matches '+count(group,'Missed match')+'.');
          if(steps.size>1)control('Retry condition '+list[i].number,()=>retryChecks(group));
         }
        }else tell('No outstanding checks in this rehearsal.');
       }
       function recap(){
        result.replaceChildren();
        const answered=answers.filter(a=>a.guess!==null);
        tell('Rehearsal complete • '+summaries.length+' candles. '+answered.filter(a=>a.right).length+' correct of '+answered.length+' answered • '+(answers.length-answered.length)+' skipped.');
        for(const label of ['met','not met','unknown','impossible'])tell('Checklist '+label+' • '+summaries.filter(s=>s===label).length+'.');
        for(const [i,g] of list.entries()){
         const missed=answered.filter(a=>a.step===i&&!a.right);
         if(!missed.length)continue;
         tell('Condition '+g.number+' • '+missed.length+' incorrect answers.');
         for(const e of refs[i])cite(result,e);
         for(const a of missed.slice(0,3))tell(timeline[a.bar].opened+' • answered '+a.guess+'. '+timeline[a.bar].checks[i].text);
         if(missed.length>3)tell('Showing the first three misses for this condition.');
        }
        reviewMistakes(answered);
        control('End rehearsal',stop);
       }
       function draw(){
        result.replaceChildren();
        const row=timeline[bar],g=list[step],r=row.checks[step];
        const current=answers.find(a=>a.bar===bar&&a.step===step);
        tell('Private rehearsal • '+snapshot.description+' • candle '+(bar+1)+' of '+timeline.length+' • open '+row.opened+' • close '+sample.bars.at(-1-row.age).close+'. Recorded data only.');
        if(bar&&!row.contiguous)tell('Timing gap since the preceding example. Do not assume continuity.');
        tell('Check '+(step+1)+' of '+list.length+' • condition '+g.number+' • '+g.spec.title+'.');
        for(const e of refs[step])cite(result,e);
        if(!current){
         tell(r.exercise||'The required measurement is unavailable for this candle.');
         tell('Does this condition hold here?');
         const submit=guess=>{
          answers.push({bar,step,guess,right:guess===outcome(r)});
          draw();
         };
         for(const label of ['met','not met','unknown'])control('Answer '+label,()=>submit(label));
         control('Skip this check',()=>submit(null));
        }else{
         tell((current.guess===null?'Skipped.':current.right?'Correct.':'You answered '+current.guess+'.')+' Recorded • '+outcome(r)+'. '+r.text);
         if(r.boundary)tell(r.boundary);
         if(step+1<list.length)control('Next checklist condition',()=>{step++;draw();});
         else{
          const label=blocked.length?'impossible':row.failed?'not met':row.missing||uncertain.length?'unknown':'met';
          if(!summaries[bar])summaries.push(label);
          tell('Checklist on this candle • '+label+'.');
          for(const [i,check] of row.checks.entries())tell('Condition '+list[i].number+' • '+outcome(check)+'.');
          if(blocked.length)tell('No simultaneous match is possible under the reviewed bounds. Individual checks remain separate.');
          for(const [metric,range] of blocked){
           tell(metric+' would need to be '+(range.lc?'at least ':'above ')+range.lo+' and '+(range.hc?'at most ':'below ')+range.hi+' at once.');
           for(const e of new Set(range.refs.map(x=>x.e)))cite(result,e);
          }          if(uncertain.length){
           tell('Unscored lines • '+uncertain.length+'. These cannot establish a historical match.');
           for(const e of uncertain)cite(result,e);
          }
          if(bar+1<timeline.length)control('Next closed candle',()=>{bar++;step=0;draw();});
          else control('Review rehearsal answers',recap);
         }
        }
        control('Pause rehearsal',()=>{
         result.replaceChildren();tell('Paused at candle '+(bar+1)+', check '+(step+1)+'.');
         control('Resume rehearsal',draw);control('End rehearsal',stop);
        });
        control('End rehearsal',stop);
       }
       draw();
      }
      function previewHistory(scope,depth,blocked,tell,rehearsal=false){
       const refs=entries.filter(e=>scope.includes(e.id));
       const uncertain=refs.filter(e=>!e.group||e.group.spec.closed.lookback>1||/\b(?:last|latest)\b/i.test(e.line));
       const list=[...new Set(refs.filter(e=>!uncertain.includes(e)).map(e=>e.group))];
       tell('History preview • citations '+scope.join(', ')+' • '+snapshot.description+' • last '+depth+' closed bars. Same-bar checks only. No drawings or trading actions.');
       for(const e of refs){
        tell(uncertain.includes(e)?'Uncheckable historically • unsupported, qualified, windowed or latest-only wording.':'Condition '+e.group.number);
        cite(result,e);
       }
       if(blocked.length){
        tell(rehearsal?'These bounds cannot hold together. Rehearse individual checks only.':'Incompatible requirements. No candles classified as false. Choose a compatible subset and preview again.');
        for(const [name,b] of blocked)tell(name+' • incompatible citations '+[...new Set(b.refs.map(r=>r.e.id))].join(', ')+'.');
        if(!rehearsal)return;
       }
       if(!list.length){tell('Uncheckable • no eligible standalone conditions.');return;}
       if(rehearsal&&reading.releaseCitationLayer){tell('Remove citation markers before rehearsal.');return;}
       const live=checklistChart({});
       const samePanel=x=>x&&x.panel===snapshot.panel&&x.adapter===snapshot.adapter&&x.target===snapshot.target&&x.url===snapshot.url;
       if(!samePanel(live)){tell('Restore the original panel and replay mode before previewing history.');return;}
       const started=Date.now(),binding={chart:live.panel.chart,series:live.panel.series,zone:live.panel.TZ};
       tell('Review '+list.length+' distinct conditions. Uncheckable lines • '+uncertain.length+'. Approve this separate historical reading within 60 seconds.');
       historyButton('Cancel citation history',()=>{result.replaceChildren();tell('Historical review cancelled. Approved citations unchanged.');});
       if(rehearsal)tell('Oldest to newest. Answer one condition at a time. Unknowns stay separate. No saved scores.');
       historyButton(rehearsal?'Begin checklist rehearsal':'Check citation history',()=>{
        result.replaceChildren();
        const valid=()=>fresh()&&!busy&&Date.now()>=started&&Date.now()-started<60000&&reading.followup.citationReview===session;
        const sameWindow=x=>samePanel(x)&&x.data.windowKey===live.data.windowKey&&x.panel.chart===binding.chart&&x.panel.series===binding.series&&x.panel.TZ===binding.zone;
        const stop=()=>tell('Chart, source or approval changed. Preview citation history again.');
        const before=checklistChart({});
        if(!valid()||!sameWindow(before))return stop();
        const checked=closedChecks(list,before,depth);
        if(!checked||!sameWindow(checklistChart({}))||!valid())return stop();
        if(!checked.timeline.length){tell('Uncheckable history • '+checked.results[0].text);return;}
        const rows=checked.timeline.map(b=>({...b,outcome:b.failed?'false':b.missing||uncertain.length?'uncheckable':'true'}));
        if(rehearsal)return rehearseHistory(scope,list,rows,uncertain,blocked,checked.sample,tell);
        reading.releaseCitationLayer?.();
        historyReview={scope,depth,list,rows,uncertain,evidence:checked.evidence,position:0,
         captured:Date.now(),sample:checked.sample,...binding};
        showHistory('latest',tell);
       });
      }
      function compatibility(records,scope,omitted,tell,numbers,history){
       const chosen=records.filter(r=>scope.includes(r.e.id)&&(!numbers||numbers.includes(r.e.group?.number)));
       const missing=numbers?[]:entries.filter(e=>scope.includes(e.id)&&!e.group&&!records.some(r=>r.e===e));
       const deferred=chosen.filter(r=>r.c.lookback>1);
       const constraints=chosen.filter(r=>!(r.c.lookback>1));
       const bounds=list=>{
        const byMetric=new Map();
        const prior=list.filter(r=>r.c.cross).map(r=>({...r,metric:'Prior '+r.metric,up:!r.up,inclusive:true}));
        for(const r of [...list,...prior]){
         let range=byMetric.get(r.metric);
         if(!range){
          const rsi=r.c.kind==='rsi';
          range={lo:rsi?0:-Infinity,hi:rsi?100:Infinity,lc:true,hc:true,refs:[]};
          byMetric.set(r.metric,range);
         }
         range.refs.push(r);
         if(r.up){
          if(r.limit>range.lo){range.lo=r.limit;range.lc=r.inclusive;}
          else if(r.limit===range.lo)range.lc&&=r.inclusive;
         }else{
          if(r.limit<range.hi){range.hi=r.limit;range.hc=r.inclusive;}
          else if(r.limit===range.hi)range.hc&&=r.inclusive;
         }
        }
        return byMetric;
       };
       const empty=b=>b.lo>b.hi||b.lo===b.hi&&(!b.lc||!b.hc);
       const expression=(m,b)=>{
        if(b.lo===b.hi&&b.lc&&b.hc)return m+' = '+b.lo;
        return (Number.isFinite(b.lo)?b.lo+(b.lc?' ≤ ':' < '):'')+m+
         (Number.isFinite(b.hi)?(b.hc?' ≤ ':' < ')+b.hi:'');
       };
       const ranges=bounds(constraints);
       const blocked=[...ranges.values()].filter(empty);
       if(history){
        const historical=constraints.filter(r=>!/\b(?:last|latest)\b/i.test(r.e.line));
        const impossible=[...bounds(historical)].filter(([,b])=>empty(b));
        previewHistory(scope,history.depth,impossible,tell,history.rehearsal);
        return;
       }
       const measured=constraints.filter(r=>r.e.group?.result.known);
       const unmet=measured.filter(r=>!r.e.group.result.pass);
       const incomplete=missing.length+deferred.length+constraints.length-measured.length;
       if(omitted.length){
        const lost=rules.filter(g=>![...g.ids].some(id=>scope.includes(id)));
        const retained=rules.filter(g=>[...g.ids].some(id=>scope.includes(id))&&[...g.ids].some(id=>omitted.includes(id)));
        tell('No remaining support for condition numbers • '+(lost.map(g=>g.number).join(', ')||'none')+'. Still supported elsewhere • '+(retained.map(g=>g.number).join(', ')||'none')+'.');
       }
       if(blocked.length)tell('Cannot hold together • '+blocked.length+' empty numeric ranges.');
       else if(!constraints.length)tell('No verifiable single-bar bounds remain.');
       else tell('Numeric bounds overlap per metric. This alone cannot establish a joint chart match.');
       if(unmet.length)tell('Not all met on the recorded close. Failed condition numbers • '+[...new Set(unmet.map(r=>r.e.group.number))].join(', ')+'.');
       else if(!blocked.length&&!incomplete&&measured.length)tell('All selected requirements were met on the same recorded close.');
       if(incomplete)tell('Incomplete coverage • '+missing.length+' unsupported or qualified lines, '+deferred.length+' multi-bar events, '+(constraints.length-measured.length)+' bounds without a verified reading. No full match inferred.');
       for(const [metric,b] of ranges){
        const origins=[...new Set(b.refs.map(r=>r.e.id))];
        tell((empty(b)?'Impossible bounds':'Intersection')+' • '+expression(metric,b)+' • citations '+origins.join(', ')+'.');
        if(empty(b))tell(b.lo>b.hi?'The required minimum exceeds the maximum.':'The only common boundary is excluded by a strict comparison.');
        if(metric.startsWith('Prior ')){tell('These crossings also constrain the preceding close.');continue;}
        if(metric.startsWith('RSI '))tell('RSI is bounded from 0 to 100.');
        if(origins.length===1&&scope.length>1)tell('Only one selected citation constrains this metric.');
        for(const r of b.refs){
         cite(result,r.e);
         tell((r.negative?'Negated wording • ':r.c.cross?'Crossing end • ':'Required • ')+r.label+'.');
         const check=r.e.group?.result;
         if(check)tell('Condition '+r.e.group.number+' • '+check.text);
         if(r.c.cross)tell('This crossing also requires the preceding value on the other side or equal.');
        }
       }
       for(const r of deferred){cite(result,r.e);tell('Window spans multiple bars. No latest-side constraint assumed.');}
       for(const e of missing)cite(result,e);
       // At most five approved citations. Report inclusion-maximal subsets
       // instead of preferring one source or treating omissions as edits.
       if(!numbers&&blocked.length&&scope.length>1){
        const complete=scope.filter(id=>!missing.some(e=>e.id===id)&&!deferred.some(r=>r.e.id===id)&&constraints.some(r=>r.e.id===id));
        const feasible=[];
        for(let mask=1;mask<1<<complete.length;mask++){
         const subset=complete.filter((_,i)=>mask&(1<<i));
         const subsetBounds=bounds(constraints.filter(r=>subset.includes(r.e.id)));
         if(![...subsetBounds.values()].some(empty))feasible.push(subset);
        }
        const choices=feasible.filter(a=>!feasible.some(b=>b.length>a.length&&a.every(id=>b.includes(id))));
        tell('Hypothetical alternatives using complete single-bar wording only. Each set keeps every additional citation it can without emptying a range. No priority or actual match implied.');
        for(const set of choices){
         tell('Keep citations '+set.join(', ')+' • leave out '+scope.filter(id=>!set.includes(id)).join(', ')+'.');
         if(set.length>1)historyButton('Preview history for citations '+set.join(', '),()=>answer('history',false,false,false,{scope:set,depth:20}));
        }
        if(!choices.length)tell('No complete set with overlapping numeric bounds.');
       }
       tell('The approved comparison is unchanged. Ask “What remains without citation '+scope[0]+'?” for a separate hypothetical.');
      }
      function inspectConflicts(q,tell,together,history,inspect){
       const move=!inspect&&!together&&conflictMove(q);
       if(move&&!conflictWalk){tell('Ask “Show citation conflicts” first to choose a comparison.');return;}
       if(move)q=conflictWalk.query;
       const pair=/\bcitations? #?(\d+) (?:and|with|vs) (?:citation )?#?(\d+)/.exec(q);
       const single=/\bcitation #?(\d+)/.exec(q);
       const selected=pair?pair.slice(1).map(Number):single?[Number(single[1])]:[];
       if(selected.some(id=>!ids.includes(id))||new Set(selected).size!==selected.length){
        tell('Choose distinct approved citations • '+ids.join(', ')+'.');return;
       }
       let omitted=[];
       if(together){
        const omission=/\b(?:omit|exclude|excluding|leave out|without|if) (citation|source|file) (.+?)(?: is left out)?$/.exec(q);
        if(omission){
         const value=omission[2].replace(/^["“]|["”]$/g,'');
         if(omission[1]!=='file'&&/^#?\d+$/.test(value)){
          const n=Number(value.replace('#',''));
          if(ids.includes(n))omitted=[n];
         }else omitted=picks.filter(s=>s.file.toLowerCase()===value).map(s=>s.index+1);
         if(!omitted.length){tell('No matching approved citation or filename. Choose from '+ids.join(', ')+'.');return;}
         tell('Hypothetical only • leaving out citations '+omitted.join(', ')+'. No source or chart changes.');
        }
       }
       const requested=together&&/\bconditions? #?(\d+) (?:and|with|vs) (?:condition )?#?(\d+)/.exec(q);
       const numbers=requested?requested.slice(1).map(Number):null;
       if(numbers&&(numbers[0]===numbers[1]||numbers.some(n=>!rules[n-1]))){tell('Choose two distinct conditions from 1 to '+rules.length+'.');return;}
       if(numbers)tell('Only conditions '+numbers.join(' and ')+' from the current approval. Other requirements are excluded.');
       const scope=history?.scope||(pair?selected:ids.filter(id=>!omitted.includes(id)));
       if(!scope.length){tell('No citations remain. No conclusion is available.');return;}

       const picked=entries.filter(e=>scope.includes(e.id));
       const exceptions=/\b(?:unless|except\w*|excluding|exempt\w*|otherwise|waiv\w*|provided|subject to|only if|if|when|until|without|before|after|while)\b/i;
       const cues=picked.filter(e=>exceptions.test(e.line)&&(!single||pair||e.id===selected[0]));
       tell('Approved citations • '+scope.join(', ')+'. Recorded panel • '+snapshot.description+'. No new reading. Comparing requirements on the same closed bar.');
       if(!together&&/\b(?:exceptions?|qualifiers?)\b/.test(q)){
        if(!cues.length)tell('No explicit exception or condition cue found in the selected lines. Boundary uncertainty can still apply.');
        for(const e of cues){
         tell('Scope unresolved • '+e.line.match(exceptions)[0]+'. Do not assume this exception applies to another citation.');
         cite(result,e);
         if(cues.find(x=>x.id===e.id)===e)for(const peer of picked.filter(r=>r.id===e.id&&r!==e&&!exceptions.test(r.line)))cite(result,peer);
        }
        return;
       }
       const records=[],withheld=[];
       for(const e of entries){
        let c=e.group?.spec.closed,negative=false;
        if(!c&&e.allowNegative){
         // Only one explicit negation of a simple comparison. Never turn a
         // negated crossover into an opposite-direction event.
         const m=/^((?:the )?close(?: price)?|rsi(?: \d+|\(\d+\))) (?:must not be|is not|must never be) (.+)$/i.exec(e.line);
         const parsed=m&&closedCriterion(m[1]+' '+m[2])?.closed;
         if(parsed&&!parsed.cross){negative=true;c=parsed;}
        }
        if(!c){if(scope.includes(e.id)&&(!single||pair||e.id===selected[0]))withheld.push(e);continue;}
        let up=/above|greater|least|>|≥/.test(c.op),inclusive=/at least|at most|=|≥|≤/.test(c.op);
        if(negative){up=!up;inclusive=!inclusive;}
        let metric=c.kind==='rsi'?'RSI '+c.n:'Close minus EMA '+c.n;
        if(c.other){
         const a=Math.min(c.n,c.other),b=Math.max(c.n,c.other);
         metric='EMA '+a+' minus EMA '+b;
         if(c.n!==a)up=!up;
        }
        const limit=c.limit??0;
        const sign=up?(inclusive?'≥':'>'):(inclusive?'≤':'<');
        const label=metric+' '+sign+' '+limit;
        if(records.some(r=>r.e.id===e.id&&r.label===label&&r.c.cross===c.cross&&(r.c.lookback||1)===(c.lookback||1)&&r.negative===negative))continue;
        records.push({e,c,up,inclusive,metric,label,limit,negative});
       }
       if(together){
        compatibility(records,scope,omitted,tell,numbers,history);
        if(!history&&!numbers&&scope.length>=2)historyButton('Preview history for these citations',()=>answer('history',false,false,false,{scope,depth:20}));
        return;
       }
       const rows=[];
       for(const [i,a] of records.entries())for(const b of records.slice(i+1)){
        if(a.e.id===b.e.id||a.metric!==b.metric)continue;
        const [lower,upper]=a.up?[a,b]:[b,a];
        const windowed=a.c.lookback>1||b.c.lookback>1;
        let conflict=false,reason;
        if(windowed)reason='Different event bars possible. A multi-bar crossing window does not fix the latest side.';
        else if(a.c.cross&&b.c.cross&&a.up!==b.up&&lower.limit<upper.limit){conflict=true;reason='The prior close would need to be both at most '+lower.limit+' and at least '+upper.limit+'.';}
        else if(a.up===b.up)reason='Same direction. Different limits or current results alone do not establish a conflict.';
        else if(lower.limit>upper.limit){conflict=true;reason='Lower bound exceeds upper bound.';}
        else if(lower.limit===upper.limit){
         conflict=!lower.inclusive||!upper.inclusive;
         reason=conflict?'The bounds meet but at least one excludes equality.':'Both include equality. Only '+a.metric+' = '+a.limit+' satisfies both bounds.';
        }else reason='Overlapping bounds. Different directions alone do not establish a conflict.';
        rows.push({a,b,conflict,reason,windowed});
       }
       if(inspect)return inspect(rows);
       const allConflicts=rows.filter(r=>r.conflict);
       const visible=rows.filter(({a,b})=>scope.includes(a.e.id)&&scope.includes(b.e.id)&&(!single||pair||[a.e.id,b.e.id].includes(selected[0])));
       const conflicts=visible.filter(r=>r.conflict);
       tell('Incompatible pairs • '+conflicts.length+' of '+visible.length+' comparable pairs. Different metrics and periods are kept separate.');
       if(withheld.length)tell('Withheld lines • '+withheld.length+'. No conflict inferred from missing or qualified evidence. Ask “Show citation exceptions”.');
       if(conflictMap(q)){
        const paths=new Map(scope.map(id=>[id,new Map()]));
        allConflicts.forEach(({a,b},i)=>{
         for(const [from,to] of [[a.e.id,b.e.id],[b.e.id,a.e.id]]){
          const links=paths.get(from);
          if(!links.has(to))links.set(to,[]);
          links.get(to).push(i+1);
         }
        });
        tell('Ranked by distinct citations with incompatible rules. Repeated rules do not add extra peers. This does not rank source reliability.');
        for(const [id,links] of [...paths].sort((a,b)=>b[1].size-a[1].size||a[0]-b[0])){
         const count=[...links.values()].reduce((sum,refs)=>sum+refs.length,0);
         tell('Citation '+id+' • '+links.size+' other citation'+(links.size===1?'':'s')+' • '+count+' conflict'+(count===1?'':'s')+'. '+
          ([...links].map(([peer,refs])=>'With '+peer+' — '+refs.map(n=>'#'+n).join(', ')).join('. ')||'No explicit conflict established.'));
        }
        reviewedConflicts=true;
        conflictWalk=conflicts.length?{query:'show citation conflicts',at:null,page:0}:null;
        if(conflictWalk)tell('Ask “first citation conflict” to see the exact lines.');
        return;
       }
       let number=/\bconflict #?(\d+)\b/.exec(q);
       const all=/\b(?:polarity|bounds|compatible|differences)\b/.test(q)||!!pair;
       if(number&&!reviewedConflicts){
        tell('Citations changed. Ask “Show citation conflicts” before choosing a conflict number again.');return;
       }
       if(!number)reviewedConflicts=true;
       const size=12;
       let page=0;
       if(move){
        const [,direction,kind]=move;
        const one=kind==='conflict',total=one?conflicts.length:Math.ceil(conflicts.length/size);
        const position=one?(conflictWalk.at??conflictWalk.page*size):conflictWalk.page;
        const dest=direction==='first'?0:direction==='last'?total-1:
         direction==='next'?position+Number(!one||conflictWalk.at!=null):direction==='previous'?position-1:position;
        if(dest<0||dest>=total){
         tell('No '+(dest<0?'earlier':'later')+' '+(one?'conflict':'page')+' in this selection. The position is unchanged.');return;
        }
        if(one)number=[null,allConflicts.indexOf(conflicts[dest])+1];
        else{number=null;page=dest;}
       }
       const chosen=number&&allConflicts[Number(number[1])-1];
       const list=number?(chosen&&conflicts.includes(chosen)?[chosen]:[]):all&&!move?visible:conflicts;
       if(list.length&&conflicts.length){
        const at=number?conflicts.indexOf(list[0]):null;
        const query=pair?'show conflicts between citations '+selected.join(' and '):single?'show conflicts for citation '+selected[0]:'show citation conflicts';
        conflictWalk={query,at,page:at==null?page:Math.floor(at/size)};
        if(number)tell('Selected conflict '+(at+1)+' of '+conflicts.length+' in this selection. Original conflict numbers are preserved.');
       }else if(!number)conflictWalk=null;
       if(!list.length){
        if(number)tell('No such conflict in this selection. Ask “Show citation conflicts” for the current list.');
        else tell('No explicit incompatibility established. This does not prove agreement.');
       }
       for(const row of list.slice(page*size,(page+1)*size)){
        tell((row.conflict?'Conflict '+(allConflicts.indexOf(row)+1):'No conflict established')+' • '+row.reason);
        for(const r of [row.a,row.b]){
         const measured=r.e.group?.result;
         tell((r.negative?'Explicit negation • ':r.c.cross?'Crossing end • ':'Bound • ')+r.label+
          (r.c.lookback>1?' within '+r.c.lookback+' closed bars':'')+'.');
         cite(result,r.e);
         if(measured)tell('Recorded condition '+r.e.group.number+' • '+measured.text);
         else tell('Wording analysis only. No chart verdict for this negation.');
        }
       }
       if(list.length>size){
        if(list===conflicts)tell('Conflict page '+(page+1)+' of '+Math.ceil(list.length/size)+'. Ask for the next or previous conflict page.');
        else tell('Showing 12 of '+list.length+'. Narrow to two citations or ask for a conflict number.');
       }
       if(conflictWalk&&list.length)tell('Ask “next citation conflict”, “previous citation conflict” or “show citation conflict map”.');
       if(!number)for(const e of withheld.slice(0,5))cite(result,e);
      }
      // Manual review belongs to this approval only. Never edit measured results.
      const reports=new Map(),manualUndo=[];
      let manualFocus=null;
      function teachBack(q,tell){
       const focus=/ for (condition|citation) #?(\d+)$/.exec(q);
       const selected=rules.filter(g=>!focus||(focus[1]==='condition'?g.number===+focus[2]:g.ids.has(+focus[2])));
       if(!selected.length){tell('No verified standalone requirement there. Choose an approved condition or citation.');return;}
       const view=element('div');
       result.append(view);
       const deck=selected.flatMap(g=>['rule','sources','reading'].map(type=>({type,g})));
       // Track categories and outcomes only for this view. Never store drafts.
       const practice=new Map(),candleAttempts=new Map();
       let retrieval=null;
       let queue=deck,scores=[],round=0,index=0,attempted=false,hinted=false,done=false;
       const key=card=>card.g.number+'-'+card.type;
       const record=card=>practice.get(key(card));
       const reminders={
        period:'Recheck the indicator and its period(s).',
        crossing:'Check whether a crossing is required and over how many bars.',
        threshold:'Recheck the numerical threshold.',
        boundary:'Check direction and whether equality counts.',
        omitted:'Look for equivalent wording in another citation.',
        extra:'Separate explicit support from similar wording.',
        unknown:'Distinguish insufficient evidence from a failed check.',
        verdict:'Compare the measured value with the recorded requirement.'
       };
       function retry(cards){
        queue=cards;scores=[];index=0;round++;attempted=hinted=done=false;draw();
       }
       function remember(error){
        const id=key(queue[index]);
        if(!practice.has(id))practice.set(id,{errors:new Map(),misses:0,rounds:0});
        const entry=practice.get(id);
        if(error){
         entry.misses++;
         entry.errors.set(error,(entry.errors.get(error)||0)+1);
        }
        return entry;
       }
       function draw(){
        view.replaceChildren();
        const say=t=>view.append(element('p','',t));
        const box=element('input');
        const active=()=>result.contains(view)&&reading.followup?.citationReview===session&&fresh()&&!busy&&!localOnly.checked;
        const button=(label,fn)=>{
         const b=element('button','',label);b.type='button';
         b.onclick=()=>{
          if(!view.contains(b))return;
          if(!active()){box.value='';view.replaceChildren(element('p','','Review unavailable. Reopen approved citations.'));return;}
          return fn();
         };
         view.append(b);
        };
        const end=()=>{box.value='';practice.clear();candleAttempts.clear();retrieval=null;scores=[];view.replaceChildren(element('p','','Private teach-back ended.'));};
        say('Private teach-back • citations '+ids.join(', ')+'. Use only the answer box below. '+gaps.length+' unverified lines excluded. No new chart reading.');
        if(pending.children.length)say('Pending corrections excluded.');
        const clear=()=>{
         box.value='';practice.clear();candleAttempts.clear();retrieval=null;scores=[];round=index=0;queue=deck;attempted=hinted=done=false;
         draw();
        };
        const inspect=()=>{
         const detail=element('div');
         const line=t=>detail.append(element('p','',t));
         const label=score=>({first:'unaided',hint:'with a hint'})[score]||score;
         for(const card of deck){
          const entry=record(card);
          if(!entry?.first||entry.first==='first')continue;
          line('Condition '+card.g.number+' • '+card.type+' • initial '+label(entry.first)+' • latest '+label(entry.latest)+' • wrong answers '+entry.misses+' • practice rounds '+entry.rounds+'.');
          for(const [category,count] of entry.errors)line(reminders[category]+' × '+count);
          if(card.type==='reading')line('Recorded evidence • '+card.g.result.text);
          if(card.type==='sources')line('Explicit support • '+[...card.g.ids].join(', ')+'.');
          for(const ref of card.g.refs)cite(detail,ref);
         }
         detail.append(element('p','','Feedback stays in this review. A correct unaided retry retires a question.'));
         const old=view.querySelector('section');
         if(old)old.replaceChildren(detail);
         else{const panel=element('section');panel.append(detail);view.append(panel);}
        };
        function continuity(save){
         if(typeof who==='undefined'||!who?.u||typeof readPractice!=='function')return;
         const ranked=selected.map(g=>{
          const missed=[...(candleAttempts.get(g.number)?.values()||[])].filter(x=>x.miss&&x.streak<2);
          const wrong=missed.reduce((n,x)=>n+x.wrong,0)+deck.filter(c=>c.g===g&&record(c)?.latest!=='first').reduce((n,c)=>n+(record(c)?.misses||0),0);
          return [g.number,missed.length,wrong];
         }).filter(a=>a[2]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]||a[0]-b[0]).slice(0,3);
         const message=element('p','', '');
         view.append(message);
         const note=t=>message.textContent=t;
         const valid=()=>active()&&view.contains(message)&&practiceKey==='saturn.library.focus.v1.'+encodeURIComponent(who.u);
         if(save&&!ranked.length)return;
         if(save)say('Optional • remember up to three difficult conditions for 7 days on this browser. Replaces the previous list for this account. Saves a salted passage fingerprint, time, condition numbers and counts only. Conditions '+ranked.map(a=>a[0]).join(', ')+'.');
         const action=async()=>{
          try{
           const stored=readPractice();
           if(!save&&!stored){note('No saved focus available. Expired entries are removed.');return;}
           const epoch=practiceEpoch,raw=localStorage.getItem(practiceKey);
           const salt=save?Array.from(window.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''):stored.salt;
           const digest=await practiceDigest(salt,picks.map(s=>[s.file,s.offset,s.start,s.end,s.excerpt]));
           if(!valid())return;
           if(epoch!==practiceEpoch||localStorage.getItem(practiceKey)!==raw){note('Saved practice changed. Please try again.');return;}
           if(save){
            if(!/^[a-f0-9]{64}$/.test(digest))throw Error();
            localStorage.setItem(practiceKey,JSON.stringify({at:Date.now(),salt,digest,items:ranked}));
            note('Saved on this browser. Reapprove the same passages in the same order, then start teach-back and choose “Check saved focus”.');
            return;
           }
           if(!readPractice()||stored.digest!==digest||stored.items.some(([n])=>!rules[n-1])){
            note('No matching focus. Reapprove the same unchanged passages in order.');return;
           }
           const match=stored.items.filter(([n])=>selected.some(g=>g.number===n));
           if(!match.length){note('No saved conditions in this lesson.');return;}
           note('Previous practice only • '+match.map(([n,count,wrong])=>'condition '+n+' • '+count+' candle examples pending, '+wrong+' wrong submissions').join('. ')+'. New answers start unscored.');
           if(!offered){
            offered=true;
            button('Practice saved conditions',()=>{
             if(!valid()||attempted||hinted||done||practice.size){note('Restart before switching practice.');return;}
             try{
              if(epoch!==practiceEpoch||!readPractice()||localStorage.getItem(practiceKey)!==raw){note('Saved focus changed or expired. Restart to check again.');return;}
             }catch{note('Browser storage unavailable.');return;}
             const chosen=match.map(([n])=>rules[n-1]);
             const cards=chosen.flatMap(g=>deck.filter(c=>c.g===g));
             selected.splice(0,selected.length,...chosen);
             deck.splice(0,deck.length,...cards);
             box.value='';draw();
            });
           }
          }catch{if(valid())note('Secure local practice storage unavailable. This lesson still works.');}
         };
         let offered=false;
         button(save?'Remember difficult conditions':'Check saved focus',action);
         button('Forget saved focus',()=>{
          try{forgetPractice();note('Saved focus cleared for this account on this browser.');}
          catch{note('Could not clear local practice storage.');}
         });
        }
        function recordCandle(attempts,age,correct,reason){
         const before=attempts.get(age);
         const miss=before?.miss||(!correct?reason:null);
         const item={miss,recovered:!!miss&&correct,wrong:(before?.wrong||0)+Number(!correct),
          streak:correct?(before?.streak||0)+1:0};
         attempts.set(age,item);
         return item;
        }
        // Only previously missed, in-scope examples can enter these rounds.
        function retrievalCards(){
         const h=historyReview;
         const cards=[];
         if(!h)return cards;
         for(const g of selected){
          const column=h.list.indexOf(g);
          const refs=g.refs.filter(e=>h.scope.includes(e.id)&&!h.uncertain.includes(e)&&(focus?.[1]!=='citation'||e.id===+focus[2]));
          if(column<0||!refs.length)continue;
          const attempts=candleAttempts.get(g.number);
          if(!attempts)continue;
          for(const [age,item] of attempts){
           const row=h.rows[age],reading=row?.checks[column];
           if(item.miss&&reading?.known&&reading.exercise)cards.push({g,refs,age,reading,item,id:g.number+'-'+age});
          }
         }
         return cards;
        }
        function reviewQueue(){
         view.replaceChildren();
         const cards=retrievalCards(),due=cards.filter(c=>c.item.streak<2);
         const groups=selected.map(g=>{
          const own=due.filter(c=>c.g===g);
          return {g,own,open:own.filter(c=>!c.item.streak).length,errors:own.reduce((n,c)=>n+c.item.wrong,0)};
         }).filter(group=>group.own.length).sort((a,b)=>b.open-a.open||b.errors-a.errors||a.g.number-b.g.number);
         const ordered=groups.flatMap(({own})=>own.sort((a,b)=>a.item.streak-b.item.streak||b.item.wrong-a.item.wrong||a.age-b.age));
         say('Private candle review • '+due.length+' due of '+cards.length+' previously missed examples. '+(cards.length-due.length)+' reached two consecutive correct answers.');
         say('Most unresolved candles first, then more wrong submissions on due examples. Ties use condition number. Within a rule, unresolved and repeatedly missed candles come first. Alternate rules when possible.');
         for(const {g,own,open,errors} of groups)say('Condition '+g.number+' • '+open+' unresolved, '+(own.length-open)+' awaiting confirmation • '+errors+' wrong submissions on these examples.');
         const start=pool=>{
          retrieval={ids:new Set(pool.map(c=>c.id)),last:null,correct:0,wrong:0,skipped:0};
          ask();
         };
         const ask=()=>{
          view.replaceChildren();
          const round=retrieval;
          const remaining=ordered.filter(c=>round.ids.has(c.id));
          const current=remaining.find(c=>c.g.number!==round.last)||remaining[0];
          const report=()=>say('This round • '+round.correct+' correct, '+round.wrong+' incorrect, '+round.skipped+' skipped. '+round.ids.size+' remaining.');
          if(!current){
           report();retrieval=null;
           say('Round complete. Review the updated queue to repeat any outstanding checks.');
           button('Review candle queue',reviewQueue);
           button('Return to teach-back results',draw);return;
          }
          const {g,reading,age,item,refs}=current;
          say('Retrieval • condition '+g.number+' • '+g.spec.title+'. '+reading.exercise);
          say('Did the rule hold on this candle?');
          const answer=guess=>{
           view.replaceChildren();
           round.ids.delete(current.id);round.last=g.number;
           if(guess===null){
            round.skipped++;say('Deferred to a later round. No answer recorded.');
           }else{
            const correct=guess===reading.pass;
            if(correct)round.correct++;else round.wrong++;
            const updated=recordCandle(candleAttempts.get(g.number),age,correct,item.miss);
            say(correct?updated.streak===2?'Confirmed twice. Retired from this queue.':'Correct once. Check again in a separate round.':'Incorrect. '+item.miss+' Two consecutive correct answers are still required.');
            say(reading.text);
            if(reading.boundary)say(reading.boundary);
            for(const e of refs)cite(view,e);
           }
           report();
           button(round.ids.size?'Next retrieval':'Finish retrieval round',ask);
           if(round.ids.size)button('Pause retrieval',reviewQueue);
          };
          button('Rule met',()=>answer(true));
          button('Rule not met',()=>answer(false));
          button('Defer this question',()=>answer(null));
          button('Pause retrieval',reviewQueue);
         };
         if(retrieval){
          say('Paused • '+retrieval.ids.size+' remaining. New candle answers or clearing practice will reset the paused round.');
          button('Resume retrieval',ask);
          button('Discard paused round',()=>{retrieval=null;reviewQueue();});
         }else if(due.length){
          button('Start retrieval round',()=>start(ordered));
          if(groups.length>1)for(const {g,own} of groups)button('Retrieve condition '+g.number,()=>start(own));
          if(due.some(c=>c.item.streak)&&due.some(c=>!c.item.streak))button('Confirm corrected candles',()=>start(ordered.filter(c=>c.item.streak)));
         }else say('No further retrieval due in this lesson.');
         button('Return to teach-back results',draw);
        }
        function applyLesson(g,mode='all',position=0,peers=false){
         view.replaceChildren();
         const history=historyReview;
         const checks=deck.filter(card=>card.g===g&&record(card).misses);
         say('Applied review • condition '+g.number+' • '+g.spec.title+' • '+snapshot.description+'. Recorded evidence only. No live refresh.');
         if(checks.length){
          say('Practice errors • '+checks.map(card=>card.type+' ('+record(card).misses+')').join(', ')+'. These are answer errors, separate from candle results.');
          for(const cue of new Set(checks.flatMap(card=>[...record(card).errors.keys()])))say(reminders[cue]);
         }else say('No incorrect submissions recorded for this condition.');
         const state=r=>!r.known?'unknown':r.pass?'met':'not met';
         const show=(rule,reading,refs)=>{
          say('Condition '+rule.number+' • '+state(reading)+' • '+reading.text);
          if(reading.boundary)say(reading.boundary);
          for(const e of refs)cite(view,e);
         };
         const inLesson=rule=>rule.refs.filter(e=>focus?.[1]!=='citation'||e.id===+focus[2]);
         const eligible=rule=>history?inLesson(rule).filter(e=>history.scope.includes(e.id)&&!history.uncertain.includes(e)):[];
         const column=history?.list.indexOf(g)??-1;
         button('Return to teach-back results',draw);
         if(column<0||!eligible(g).length){
          say(history?'This rule is outside the approved historical scope or has no eligible historical line.':'No separately approved history. For other candles, approve “Preview citation history over the last 6 closed bars” before starting practice.');
          say('Original approved reading only • '+approved.evidence);
          show(g,g.result,inLesson(g));return;
         }
         const rows=history.rows;
         const candidates=rows.filter(b=>{
          const r=b.checks[column];
          return mode==='all'||mode==='unknown'&&!r.known||mode==='failed'&&r.known&&!r.pass||mode==='met'&&r.known&&r.pass;
         });
         const known=rows.filter(b=>b.checks[column].known);
         const met=known.filter(b=>b.checks[column].pass).length;
         say('Approved history • citations '+history.scope.join(', ')+' • '+history.evidence);
         say('This rule alone • '+met+' met, '+(known.length-met)+' not met, '+(rows.length-known.length)+' unknown across '+rows.length+' recorded candles.');
         for(const [key,label] of [['all','All lesson candles'],['failed','Show failed candles'],['met','Show matching candles'],['unknown','Show uncertain candles']]){
          if(mode!==key)button(label,()=>applyLesson(g,key));
         }
         const b=candidates[position];
         if(!b){say('No candles in this category. Other outcomes remain separate.');return;}
         const r=b.checks[column];
         say('Selection '+(position+1)+' of '+candidates.length+' • history bar '+(b.age+1)+' • '+b.opened+' • close '+history.sample.bars.at(-1-b.age).close+'.');
         show(g,r,eligible(g));
         const prior=rows[b.age+1];
         if(prior&&b.contiguous){
          const before=prior.checks[column];
          say('Previous open '+prior.opened+' • '+state(before)+' → '+state(r)+'. '+(!before.known||!r.known?'Change unverified.':before.pass===r.pass?'Same result.':'Result changed.'));
         }else say(prior?'Gap before this candle. No adjacent comparison.':'No earlier candle in this review.');
         const leave=()=>applyLesson(g,mode,position,peers);
         const evidence=row=>{
          say('History bar '+(row.age+1)+' • '+row.opened+'.');
          show(g,row.checks[column],eligible(g));
         };
         const contrast=row=>{
          view.replaceChildren();
          button('Return to lesson candle',leave);
          const reading=row.checks[column];
          evidence(row);
          if(!reading.known){say('Unknown evidence has no opposite verdict. Choose a verified candle.');return;}
          const others=known.filter(x=>x.checks[column].pass!==reading.pass);
          if(!others.length){say('No opposite result for this rule in the approved history.');return;}
          const distance=x=>Math.abs(x.time-row.time);
          const closest=Math.min(...others.map(distance));
          const matches=others.filter(x=>distance(x)===closest).sort((a,b)=>a.time-b.time);
          say('Nearest opposite result by elapsed time • '+closest+' seconds. '+(matches.length>1?'Both equally near candles shown.':''));
          for(const other of matches){
           const segment=rows.slice(Math.min(other.age,row.age),Math.max(other.age,row.age));
           say((other.time<row.time?'Earlier':'Later')+' example • '+(segment.some(x=>!x.contiguous)?'Timing gap between examples. No transition inferred.':'Recorded intervals are contiguous.'));
           evidence(other);
           button('Inspect history bar '+(other.age+1),()=>applyLesson(g,'all',other.age));
          }
         };
         button('Nearest contrasting candle',()=>contrast(b));
         if(!candleAttempts.has(g.number))candleAttempts.set(g.number,new Map());
         const attempts=candleAttempts.get(g.number);
         const available=known.filter(x=>x.checks[column].exercise);
         const missed=()=>available.filter(x=>attempts.get(x.age)?.miss&&!attempts.get(x.age).recovered);
         const diagnosis=()=>{
          const counts=new Map();
          for(const item of attempts.values())if(item.miss)counts.set(item.miss,(counts.get(item.miss)||0)+1);
          const corrected=[...attempts.values()].filter(item=>item.recovered).length;
          say('Condition '+g.number+' • distinct candles answered '+attempts.size+' • still missed '+missed().length+' • corrected '+corrected+'. Separate from teach-back scores.');
          for(const [message,count] of counts)say((count>1?'Repeated on '+count+' different candles':'One candle')+' • '+message);
         };
         const quiz=(pool,i=0)=>{
          view.replaceChildren();
          button('Return to lesson candle',leave);
          const row=pool[i];
          if(!row){diagnosis();return;}
          const reading=row.checks[column];
          say('Private candle question '+(i+1)+' of '+pool.length+' • condition '+g.number+' • '+g.spec.title+'.');
          say(reading.exercise);
          say('Did this candle meet the stated rule?');
          const submit=guess=>{
           view.replaceChildren();
           retrieval=null;
           if(guess===null)say('Skipped. No score recorded.');
           else{
            const correct=guess===reading.pass;
            const reason=g.spec.closed.cross?(reading.pass?'A crossing was missed. Compare both sides of the transition.':'A crossing was reported without the required transition. Check both readings.'):
             reading.pass?'A qualifying close was rejected. Check the direction and equality rule.':
             reading.distance===0?'Equality was accepted at a strict boundary.':'A nonqualifying close was accepted. Check which side of the boundary is required.';
            recordCandle(attempts,row.age,correct,reason);

            say(correct?'Correct for this candle.':'Review this comparison. '+reason);
           }
           evidence(row);
           diagnosis();
           if(i+1<pool.length)button('Next candle question',()=>quiz(pool,i+1));
           button('Contrast this answer',()=>contrast(row));
           button('Return to lesson candle',leave);
          };
          button('Rule met',()=>submit(true));
          button('Rule not met',()=>submit(false));
          button('Skip candle question',()=>submit(null));
         };
         const shuffle=items=>{
          for(let i=items.length-1;i>0;i--){
           const j=Math.floor(Math.random()*(i+1));
           [items[i],items[j]]=[items[j],items[i]];
          }
          return items;
         };
         if(attempts.size)diagnosis();
         const unseen=available.filter(x=>x!==b&&x!==prior&&!attempts.has(x.age));
         if(unseen.length)button('Quiz me on other candles',()=>quiz(shuffle(unseen)));
         else say('No further verified questions outside this candle and its preceding example.');
         if(missed().length){
          button('Retry missed candles',()=>quiz(shuffle(missed())));
          button('Review missed candles',()=>{
           view.replaceChildren();button('Return to lesson candle',leave);diagnosis();
           for(const row of missed())evidence(row);
          });
         }
         if([...attempts.values()].some(item=>item.miss))button('Review candle queue',reviewQueue);
         if(attempts.size)button('Clear candle practice',()=>{attempts.clear();retrieval=null;leave();});
         if(position+1<candidates.length)button('Older lesson candle',()=>applyLesson(g,mode,position+1,peers));
         if(position)button('Newer lesson candle',()=>applyLesson(g,mode,position-1,peers));
         if(selected.length>1){
          button(peers?'Only this rule':'Check other taught rules here',()=>applyLesson(g,mode,position,!peers));
          if(peers){
           say('Other taught rules on this same candle. Each uses its own cited evidence.');
           for(const rule of selected){
            if(rule===g)continue;
            const i=history.list.indexOf(rule);
            if(i<0||!eligible(rule).length){say('Condition '+rule.number+' • no approved historical evidence here.');continue;}
            show(rule,b.checks[i],eligible(rule));
           }
          }
         }
        }
        if(round)say('Focused practice • round '+round+'. Only an unaided answer retires a question.');
        if(index===queue.length){
         const count=s=>scores.filter(x=>x===s).length;
         say('Review complete • '+count('first')+' unaided, '+count('hint')+' with hints, '+count('corrected')+' corrected, '+count('revealed')+' revealed, '+count('skipped')+' skipped of '+queue.length+'.');
         for(const g of new Set(queue.map(card=>card.g))){
          say('Condition '+g.number+' • '+queue.flatMap((card,i)=>card.g===g?[card.type+' '+scores[i]]:[]).join(', ')+'.');
          for(const e of g.refs)cite(view,e);
         }
         const initial=deck.filter(card=>record(card).first==='first').length;
         const pending=deck.filter(card=>record(card).latest!=='first');
         const rank=card=>{
          const item=record(card);
          return item.misses?0:item.latest==='hint'?2:1;
         };
         pending.sort((a,b)=>rank(a)-rank(b)||record(b).misses-record(a).misses);
         say('Initial unaided • '+initial+'/'+deck.length+'. '+(initial<deck.length?'Recovered unaided • '+(deck.length-initial-pending.length)+'/'+(deck.length-initial)+'. ':'')+'Still to practice • '+pending.length+'.');
         say('Apply a taught rule to recorded candles. Rules with incorrect answers appear first.');
         const errors=g=>deck.reduce((sum,c)=>sum+(c.g===g?record(c).misses:0),0);
         for(const g of [...selected].sort((a,b)=>errors(b)-errors(a)))button('Apply condition '+g.number+' to candles',()=>applyLesson(g));
         if(retrievalCards().length)button('Review candle queue',reviewQueue);
         continuity(true);
         if(initial<deck.length)button('Review practice feedback',inspect);
         if(pending.length){
          say('Practice starts with repeated errors, then unanswered items, then hint-assisted answers.');
          button('Practice remaining checks',()=>retry(pending));
          const missed=pending.filter(card=>record(card).misses);
          if(missed.length&&missed.length<pending.length)button('Practice mistakes only',()=>retry(missed));
          const conditions=new Set(pending.map(card=>card.g.number));
          if(conditions.size>1)for(const number of conditions)button('Practice condition '+number,()=>retry(pending.filter(card=>card.g.number===number)));
          const types=new Set(pending.map(card=>card.type));
          if(types.size>1)for(const type of types)button('Practice '+({rule:'rule',sources:'source',reading:'candle'})[type]+' questions',()=>retry(pending.filter(card=>card.type===type)));
         }else say('No outstanding practice questions.');
         button('Clear feedback and restart',clear);
         button('End teach-back',end);return;
        }
        if(!round&&!index)continuity(false);
        const {g,type}=queue[index],c=g.spec.closed,ref=focus?.[1]==='citation'?g.refs.find(e=>e.id===+focus[2]):g.refs[0];
        const support=[...g.ids];
        const state=!g.result.known?'unknown':g.result.pass?'met':'not met';
        const lines=entries.filter(e=>e.id===ref.id);
        const question=type==='rule'?'Restate requirement '+(lines.indexOf(ref)+1)+' of '+lines.length+' in citation '+ref.id+' ('+ref.file+'), characters '+ref.start+'–'+(ref.start+ref.line.length-1)+'. Keep the periods, comparison and any crossing window.':
         type==='sources'?'Which approved citations explicitly state this requirement? '+g.spec.title+'. Enter all matching citation numbers.':
         'What was recorded for '+g.spec.title+'? Answer met, not met or unknown. Use the approved candle evidence.';
        say('Question '+(index+1)+' of '+queue.length+' • condition '+g.number+'. '+question);
        if(round){
         const entry=record(queue[index]);
         say('Previous result • '+entry.latest+'.');
         const top=[...entry.errors].sort((a,b)=>b[1]-a[1])[0];
         if(top)say('Practice focus • '+reminders[top[0]]);
        }
        box.type='text';box.autocomplete='off';box.spellcheck=false;box.maxLength=400;
        box.setAttribute('aria-label','Private teach-back answer');
        const feedback=element('div');
        const note=t=>feedback.append(element('p','',t));
        const explain=()=>{
         if(type==='sources')note('Explicit support • '+support.join(', ')+'. Other passages may omit this requirement. Omission does not establish disagreement.');
         if(type==='reading')note('Recorded • '+state+'. '+approved.evidence+' '+g.result.text);
         if(type==='rule')note(g.spec.title+'. '+(c.cross?'A change of side is required.':/at least|at most|=|≥|≤/.test(c.op)?'Equality counts.':'Equality does not count.'));
         for(const e of g.refs)cite(feedback,e);
        };
        const finish=score=>{
         if(done)return;
         const entry=remember();
         entry.first??=score;entry.latest=score;
         if(round)entry.rounds++;
         done=true;scores.push(score);box.value='';box.disabled=true;
         feedback.replaceChildren();
         note(({first:'Matched without help.',hint:'Matched with a hint.',corrected:'Corrected after feedback.',revealed:'Answer revealed. No credit.',skipped:'Question skipped.'})[score]);
         if(score!=='skipped')explain();
         button(index+1===queue.length?'See teach-back results':'Next teach-back question',()=>{index++;attempted=hinted=done=false;draw();});
        };
        const check=()=>{
         if(done)return;
         const value=box.value.trim().toLowerCase().replace(/\s+/g,' ').replace(/\.$/,'');
         feedback.replaceChildren();
         let reason,category;
         if(type==='sources'){
          if(!/^(?:citations? )?#?\d+(?:(?:, *| and | )#?\d+)*$/.test(value)){note('Use citation numbers separated by commas.');return;}
          const guess=value.match(/\d+/g).map(Number);
          if(guess.some(n=>!ids.includes(n))||new Set(guess).size!==guess.length){note('Use each approved citation at most once • '+ids.join(', ')+'.');return;}
          const extra=guess.filter(n=>!g.ids.has(n));
          category=extra.length?'extra':'omitted';
          if(extra.length||guess.length!==support.length)reason=(extra.length?'No verified match in '+extra.join(', ')+'. ':'')+'Missing sources • '+support.filter(n=>!guess.includes(n)).length+'.';
         }else if(type==='reading'){
          const guess=({passed:'met',failed:'not met',unverified:'unknown'})[value]||value;
          if(!['met','not met','unknown'].includes(guess)){note('Choose met, not met or unknown.');return;}
          category=state==='unknown'||guess==='unknown'?'unknown':'verdict';
          if(guess!==state)reason='Compare the recorded value and requirement. Insufficient data is different from a failed condition. '+g.result.text;
         }else{
          const guess=closedCriterion(value)?.closed;
          if(!guess){note('Use one explicit rule in the source format. No grade for unrecognized wording.');return;}
          if(conditionKey(guess)!==conditionKey(c)){
           if(guess.kind!==c.kind||guess.n!==c.n||guess.other!==c.other)category='period';
           else if(guess.cross!==c.cross||(guess.lookback||1)!==(c.lookback||1))category='crossing';
           else if(guess.limit!==c.limit)category='threshold';
           else category='boundary';
           reason=reminders[category];
          }
         }
         if(!reason){finish(attempted?'corrected':hinted?'hint':'first');return;}
         remember(category);attempted=true;note(reason+' Try again or reveal the evidence.');
         if(type==='rule')cite(feedback,ref);
        };
        view.append(box,feedback);
        button('Check my answer',check);
        box.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(view.contains(box)&&active())check();}};
        button('Give me a hint',()=>{
         if(done)return;
         hinted=true;feedback.replaceChildren();
         note(type==='sources'?'Look for '+support.length+' distinct supporting passages. Repeated lines count once.':
          type==='reading'?'Check whether the sample was sufficient first. '+approved.evidence:
          'Look for '+(c.kind==='rsi'?'RSI and a threshold':c.other?'two EMA periods':'a close relative to an EMA')+(c.cross?' and a crossing.':'.'));
        });
        button('Reveal source answer',()=>finish('revealed'));
        button('Skip teach-back question',()=>finish('skipped'));
        button('Clear feedback and restart',clear);
        button('End teach-back',end);
       }
       draw();
      }
      function citationChecklist(q,tell){
       const conflicts=new Map();
       inspectConflicts('',()=>{},false,null,rows=>{
        for(const {a,b,conflict,reason} of rows)if(conflict)for(const [x,y] of [[a,b],[b,a]]){
         const key=x.e.group||x.e.id;
         if(!conflicts.has(key))conflicts.set(key,[]);
         conflicts.get(key).push({peer:y.e,reason});
        }
       });
       const items=rules.map(g=>({key:g,title:'Condition '+g.number+' • '+g.spec.title,refs:g.refs,priority:!g.result.known?2:g.result.pass?4:3}));
       for(const id of ids){
        const refs=gaps.filter(e=>e.id===id);
        if(refs.length)items.push({key:id,title:'Wording '+id+' • inspect citation '+id,refs,priority:1});
       }
       for(const item of items)if(conflicts.has(item.key))item.priority=0;
       items.sort((a,b)=>a.priority-b.priority||new Set(b.refs.map(e=>e.id)).size-new Set(a.refs.map(e=>e.id)).size);
       if(pending.children.length)tell('Only the last approved passages are included. Pending changes are separate.');
       const priorFocus=manualFocus;manualFocus=null;
       const update=/^mark (.+?) (?:as )?(checked|reviewed|unresolved|open)$/.exec(q);
       const direct=/^(?:inspect|show) manual check (.+)$/.exec(q);
       const scope=/ for citation #?(\d+)$/.exec(q);
       let list=items;
       if(update||direct){
        const name=(update||direct)[1],index=/^(condition|wording) #?(\d+)$/.exec(name);
        const parsed=closedCriterion(name)?.closed;
        const key=index?(index[1]==='condition'?rules[+index[2]-1]:+index[2]):parsed?groups.get(conditionKey(parsed)):
         /^(?:this|that|it|this check)$/.test(name)?priorFocus:null;
        const item=items.find(r=>r.key===key);
        if(!item){tell('Choose one listed condition or wording number. For example, “Mark condition 1 checked”. Nothing changed.');return;}
        list=[item];
        if(update){
         const before=reports.get(key),after=update[2]==='open'?undefined:update[2]==='unresolved'?'unresolved':'checked';
         if(before===after)tell('Already '+(before||'open')+'. No new undo entry.');
         else{
          manualUndo.push({key,before});
          if(manualUndo.length>50)manualUndo.shift();
          if(after)reports.set(key,after);else reports.delete(key);
          tell('Manual report updated. Candle evidence unchanged.');
         }
        }
       }else if(/^undo (?:my |last |the last )?manual check$/.test(q)){
        if(!manualUndo.length){tell('No manual check to undo in this approved review.');return;}
        const {key,before}=manualUndo.pop();
        if(before)reports.set(key,before);else reports.delete(key);
        list=items.filter(r=>r.key===key);
        tell('Restored the previous manual report.');
       }else if(/^(?:show|build|make|create|open|review|resume) (?:a |my |the )?(?:citation|requirements?|condition) checklist(?: for citation #?\d+)?$/.test(q)||
        /^(?:what(?:'s| is) left to check|show unresolved checks|next manual check|turn (?:this|these requirements) into a checklist)$/.test(q)){
        if(scope){
         if(!ids.includes(+scope[1])){tell('Choose an approved citation • '+ids.join(', ')+'.');return;}
         list=list.filter(r=>r.refs.some(e=>e.id===+scope[1]));
         tell('Citation '+scope[1]+' • identical requirements share one report across the listed sources.');
        }
        if(/^what|^resume|^next/.test(q))list=list.filter(r=>reports.get(r.key)!=='checked');
        if(q==='show unresolved checks')list=list.filter(r=>reports.get(r.key)==='unresolved');
        if(/^resume|^next/.test(q))list=[list.find(r=>!reports.has(r.key))||list[0]].filter(Boolean);
       }else{tell('Try “Show citation checklist”, “Mark condition 1 checked” or “Undo manual check”.');return;}
       manualFocus=list.length===1?list[0].key:null;
       if(manualFocus)anchor=typeof manualFocus==='number'?{id:manualFocus}:{group:manualFocus};
       const checked=items.filter(r=>reports.get(r.key)==='checked').length;
       tell('Private manual review • '+checked+'/'+items.length+' checked • '+(reports.size-checked)+' unresolved • '+(items.length-reports.size)+' open. Reports do not change recorded results or resolve contradictions.');
       tell('Recorded panel • '+snapshot.description+'. '+approved.evidence+' No refresh.');
       if(list.length)tell('Suggested order • conflicts, unclear wording, missing data, unmet checks, then recorded matches. Within each level, review requirements shared by more passages first. Next picks an untouched item before revisiting unresolved reports.');
       if(!list.length)tell(checked===items.length?'All items manually reviewed. This does not establish a combined match.':'No items in this filter.');
       for(const {key,title,refs,priority} of list){
        tell(title+' • your report: '+(reports.get(key)||'open')+'.');
        tell(['Check incompatible wording first.','Clarify unsupported or qualified wording.','Verify missing data.','Review the unmet requirement.','Confirm the recorded match.'][priority]);
        if(typeof key==='number')tell('No chart verdict for this wording.');
        else tell('Recorded candle • '+(!key.result.known?'unknown':key.result.pass?'met':'not met')+'. '+key.result.text);
        for(const e of refs)cite(result,e);
        for(const {peer,reason} of conflicts.get(key)||[]){tell('Conflicting passage • '+reason);cite(result,peer);}
       }
       tell('Try “Mark condition 1 checked”, “Mark condition 1 unresolved”, “Next manual check” or “Undo manual check”.');
      }
      let dialogue=null,anchor=null;
      function explainBoundary(g,kind,tell){
       const c=g.spec.closed,r=g.result;
       const up=/above|greater|least|>|≥/.test(c.op),inclusive=/at least|at most|=|≥|≤/.test(c.op);
       const left=c.kind==='rsi'?'RSI '+c.n:c.other?'EMA '+c.n:'Closing price';
       const right=c.kind==='rsi'?String(c.limit):'EMA '+(c.other||c.n);
       const side=up?'above':'below';
       const unreachable=c.kind==='rsi'&&!inclusive&&c.limit===(up?100:0);
       if(unreachable)tell('RSI stays between 0 and 100. A strict reading '+side+' '+c.limit+' is impossible. Check the quoted threshold and wording.');
       if(c.cross){
        tell('A gap alone cannot establish a crossing. '+left+' must start '+(up?'at or below ':'at or above ')+right+
         ' and finish strictly '+side+' it on the next closed bar. Equality can start the crossing but cannot finish it.');
        tell('The check covers '+(c.lookback||1)+' closed-bar transition(s). '+r.text);
        return;
       }
       tell((inclusive?'Equality counts. ':'Equality alone falls short. ')+left+' must be '+(inclusive?'at or ':'strictly ')+side+' '+right+'.');
       if(kind==='equality')return;
       if(!r.known||!Number.isFinite(r.observed)||!Number.isFinite(r.reference)){
        tell('I can’t measure a gap from this recording. '+r.text);return;
       }
       const gap=Math.abs(r.observed-r.reference);
       if(!Number.isFinite(gap)){tell('The recorded difference is outside the measurable range.');return;}
       const distance=Number(gap.toPrecision(8)),unit=c.kind==='rsi'?'RSI points':'price units';
       tell('Recorded '+left+' '+r.observed+' against '+right+(c.kind==='rsi'?'':' at '+r.reference)+'. '+
        (gap?(distance===gap?'':'About ')+distance+' '+unit+' '+(r.observed>r.reference?'above':'below')+' the boundary. ':'Exactly on the boundary. ')+
        (r.pass?'This condition was met.':'This condition was not met.'));
       if(kind==='change'&&!r.pass&&!unreachable)tell('Holding the recorded boundary fixed, '+left+' would need to '+
        (up?'rise':'fall')+' to '+(inclusive?'at or ':'strictly ')+side+' '+r.reference+'.');
       if(c.kind!=='rsi')tell('The moving average can change with each new close. This comparison uses the recorded values only.');
      }
      function explainPassages(intent,tell){
       const {kind,target}=intent;
       const boundary=['margin','change','equality'].includes(kind);
       const follow=boundary||['why','quote','next','back','jump'].includes(kind);
       if(kind==='jump'&&!dialogue){tell('Ask “Explain all passages” first to number the points.');return;}
       if(kind==='conflict'&&!target&&dialogue){
        const refs=dialogue.cards[dialogue.index].refs;
        if(refs.every(e=>e.group===refs[0].group))anchor=refs[0].group?{group:refs[0].group}:{id:refs[0].id};
       }
       if(target){
        const id=Number(target[2]);
        if(target[1]==='condition'?!rules[id-1]:!ids.includes(id)){tell('Choose an approved citation ('+ids.join(', ')+') or condition 1 to '+rules.length+'.');return;}
        anchor=target[1]==='condition'?{group:rules[id-1]}:{id};
        dialogue=null;
       }
       if(pending.children.length)tell('Pending changes excluded. Using the last approved passages.');
       tell('Recorded comparison • '+snapshot.description+'. '+approved.evidence+' No refresh.');
       if(follow&&!dialogue&&!anchor){
        tell('Which point do you mean? Ask “Explain condition 1” or “What should I check first?”');return;
       }
       if(!dialogue||!follow){
        if(intent.reset&&!target)anchor=null;
        const relevant=e=>!anchor||(anchor.group?e.group===anchor.group:e.id===anchor.id);
        const cards=[];
        const add=(line,why,refs)=>cards.push({line,why,refs});
        if(!boundary&&!['plain','why','quote'].includes(kind)){
         inspectConflicts('',()=>{},false,null,rows=>{
          for(const {a,b,reason,conflict} of rows){
           if(!conflict||![a.e,b.e].some(relevant))continue;
           add('Check citations '+a.e.id+' and '+b.e.id+' first for incompatible requirements on the same closed candle.',
            a.label+' versus '+b.label+'. '+reason+' Confirm whether both apply at the same time. Neither passage takes priority here.',[a.e,b.e]);
          }
         });
        }
        if(kind!=='conflict'){
         for(const id of ids){
          const missing=gaps.filter(e=>e.id===id&&relevant(e));
          if(!missing.length)continue;
          const conditional=missing.some(e=>e.reason.startsWith('Qualifier'));
          add('Citation '+id+' • '+(conditional?'Check the surrounding wording.':'Check the original wording of '+missing.length+' unverified line(s).'),
           conditional?'An exception, sequence or quote boundary can change the meaning. The entire passage was withheld.':'These lines have no supported standalone check. Missing evidence does not mean a failed condition.',missing);
         }
         const priority=g=>!g.result.known?0:g.result.pass?2:1;
         for(const g of rules.filter(g=>g.refs.some(relevant)).sort((a,b)=>priority(a)-priority(b)||b.ids.size-a.ids.size)){
          if(kind==='missing'&&priority(g)===2)continue;
          const c=g.spec.closed;
          const left=c.kind==='rsi'?'The '+c.n+'-period relative strength index':c.other?'The '+c.n+'-period exponential moving average':'The candle’s closing price';
          const right=c.kind==='rsi'?c.limit:'the '+(c.other||c.n)+'-period exponential moving average';
          const up=/above|greater|least|>|≥/.test(c.op),inclusive=/at least|at most|=|≥|≤/.test(c.op);
          const relation=c.cross?'must cross '+(up?'above':'below'):inclusive?(up?'must reach or exceed':'must be at or below'):(up?'must be above':'must be below');
          const line='Condition '+g.number+' • '+left+' '+relation+' '+right+(c.cross?' within '+(c.lookback||1)+' closed bar(s)':'')+'. '+['Unknown','Not met','Met'][priority(g)]+' in the recorded reading. Stated in '+g.ids.size+' of '+ids.length+' passages.';
          const why=!g.result.known?'Check data coverage before drawing a conclusion. ':c.cross?'A crossing needs a change of side. A reading on one side alone is insufficient. ':inclusive?'Equality counts. ':'Equality is insufficient. ';
          add(line,why+g.result.text,g.refs);
         }
        }
        dialogue=null;
        if(!cards.length){
         tell(kind==='conflict'?'No explicit contradiction established. Different periods, missing evidence and separate event windows do not prove agreement.':'No unresolved or failed check found in this scope. This does not establish a combined match.');return;
        }
        dialogue={cards,index:0};
        tell((anchor?anchor.group?'Condition '+anchor.group.number:'Citation '+anchor.id:'All approved passages')+' • '+cards.length+(cards.length===1?' point. ':' points. ')+(kind==='first'?'Review incompatible wording, then missing evidence, then unmet checks. This is a suggested review order.':'Separate checks do not prove simultaneous matches.'));

       }
       const {cards}=dialogue;
       const next=kind==='jump'?(intent.point==='last'?cards.length-1:Number(intent.point)-1):dialogue.index+(kind==='next'?1:kind==='back'?-1:0);
       if(kind==='jump'&&(!Number.isInteger(next)||next<0||next>=cards.length)){tell('Choose a point from 1 to '+cards.length+'. Keeping the current point.');return;}
       if(next<0||next>=cards.length)tell('No further point in that direction. Keeping the current point.');
       else dialogue.index=next;
       const card=cards[dialogue.index];
       tell('Point '+(dialogue.index+1)+' of '+cards.length+' • '+card.line);
       if(boundary){
        const groups=[...new Set(card.refs.map(e=>e.group))];
        if(groups.length!==1||!groups[0])tell('This point has no single measurable rule. Name one condition from the approved comparison.');
        else explainBoundary(groups[0],kind,tell);
       }else if(kind!=='quote')tell(card.why);
       for(const e of card.refs)cite(result,e);
       if(kind==='plain')cards.forEach((other,i)=>{if(i)tell('Point '+(i+1)+' • '+other.line);});
       tell('Ask “Why?”, “How far off was it?”, “Show the original lines”, “Next point” or “Explain all passages”.');
      }
      function answer(q,correct=false,conflict=false,together=false,history=null){
       if(!fresh()){box.replaceChildren();return 'Reopen these private results to renew the comparison.';}
       if(!conflict||together||/\b(?:exceptions?|qualifiers?)\b/.test(q))conflictWalk=null;
       if(!history?.manual)manualFocus=null;
       if(!history?.dialogue){dialogue=null;anchor=null;}
       if(history?.proof){
        const r=historyReview;
        if(!r?.markerProof||!r.attached&&!result.contains(r.proofNode))return 'Preview or attach citation markers first.';
        if(!result.contains(r.proofNode))result.replaceChildren(r.proofNode);
        r.proofNode.replaceChildren();
        r.markerProof(q,t=>say(r.proofNode,t),r.proofNode,history.after);return;
       }
       result.replaceChildren();
       const tell=t=>say(result,t);
       if(!approved){tell('No approved reading. Review the citations and confirm separately.');return;}
       if(history){
        if(history.teach)return teachBack(q,tell);
        if(history.manual)return citationChecklist(q,tell);
        if(history.dialogue)return explainPassages(history.dialogue,tell);
        if(history.markers){citationMarkers(history.markers,tell,history.filter);return;}
        if(history.miss){historicalMiss(q,tell);return;}
        if(history.inspect){showHistory(q,tell);return;}
        const scope=history.scope||ids;
        if(scope.length<2||new Set(scope).size!==scope.length||!scope.every(id=>ids.includes(id))){tell('Choose at least two distinct approved citations • '+ids.join(', ')+'.');return;}
        if(!Number.isInteger(history.depth)||history.depth<1||history.depth>100){tell('Choose 1 to 100 closed bars.');return;}
        if(pending.children.length)tell('Pending correction excluded. Only the approved comparison is eligible.');
        inspectConflicts('history',tell,true,history);return;
       }
       if(conflict){
        if(pending.children.length)tell('Pending correction excluded. Using the last approved citation set.');
        inspectConflicts(q,tell,together);return;
       }
       if(correct)return correction(q);
       const lookup=/^which citations (?:require|mention|specify|support) (?!condition #?\d+$)(.+)$/.exec(q);
       if(lookup){
        const spec=closedCriterion(lookup[1]);
        if(!spec?.closed){tell('Ask for one explicit condition, such as “Which citations require RSI 14 above 50?”');return;}
        const found=groups.get(conditionKey(spec.closed));
        if(!found){tell('No exact condition in the approved coverage. Unsupported lines remain unverified.');return;}
        q='show condition '+found.number;
       }
       const target=/\bcitation #?(\d+)\b/.exec(q),id=target?Number(target[1]):null;
       if(target&&!ids.includes(id)){tell('Choose an approved citation • '+ids.join(', ')+'.');return;}
       tell('Recorded comparison • '+snapshot.description+'. '+approved.evidence+' No refresh.');
       if(/^open /.test(q)&&target){
        contexts[id-1].open=true;articles[id-1].focus();return;
       }
       const condition=/\bcondition #?(\d+)\b/.exec(q);
       if(condition&&!rules[Number(condition[1])-1]){tell('Choose condition 1 to '+rules.length+'.');return;}
       const state=g=>!g.result.known?'unknown':g.result.pass?'met':'failed';
       anchor=condition?{group:rules[Number(condition[1])-1]}:target?{id}:null;
       const relevant=rules.filter(g=>!target||g.ids.has(id));
       for(const k of target?[id]:ids){
        const own=rules.filter(g=>g.ids.has(k)),count=label=>own.filter(g=>state(g)===label).length;
        tell('Citation '+k+' • '+count('met')+' met, '+count('failed')+' failed, '+count('unknown')+' unknown. Unverified lines • '+gaps.filter(e=>e.id===k).length+'.');
       }
       tell('Coverage is per condition. Separate crossing windows do not establish simultaneous matches or a combined verdict.');
       const shared=/\b(?:shared|in common|all citations)\b/.test(q);
       const partial=/\b(?:some|several|subset)\b/.test(q);
       const unique=/\b(?:unique|only)\b/.test(q);
       const unknown=/\b(?:missing|unknown|unverified|gaps)\b/.test(q);
       const failed=/\b(?:failed|unmet|fail)\b/.test(q);
       if(shared)tell('Shared by all selected citations • '+relevant.filter(g=>g.ids.size===ids.length).length+'.');
       if(unique&&!target)tell('Unique means stated in one selected citation only.');
       const filtered=relevant.filter(g=>(!condition||g.number===Number(condition[1]))&&
        (!shared||g.ids.size===ids.length)&&(!partial||g.ids.size>1&&g.ids.size<ids.length)&&(!unique||g.ids.size===1)&&
        (!unknown||state(g)==='unknown')&&(!failed||state(g)==='failed'));
       for(const g of filtered){
        tell('Condition '+g.number+' • '+state(g)+' • '+g.ids.size+' of '+ids.length+' citations • '+[...g.ids].join(', ')+'.');
        for(const e of g.refs)cite(result,e);
        tell(g.result.text);
       }
       const missing=gaps.filter(e=>(!target||e.id===id)&&!condition&&!shared&&!unique&&!partial&&!failed);
       for(const e of missing)cite(result,e);
       if(!filtered.length&&!missing.length)tell('No matching evidence in these approved citations.');
       tell('Ask “Which chart rules are shared?”, “What is unique to citation '+ids[0]+'?”, “Show condition 1” or “Show coverage gaps”.');
      }
      if(!prior)reading.followup.citationReview=session;
      else{
       if(!fresh()||!prior.fresh()){prior.pending.replaceChildren();return 'Reopen verified results before correcting citations.';}
       differences(result,false);
       const old=baseline.snapshot;
       if(!snapshot||old.panel!==snapshot.panel||old.adapter!==snapshot.adapter||old.target!==snapshot.target||old.url!==snapshot.url){
        say(controls,'Original chart unavailable or no supported rules. Keep the approved reading and restore the original panel.');
        return 'Correction unavailable.';
       }
      }
      if(!snapshot?.panel){say(controls,rules.length?'No verified active panel.':'No supported standalone rules.');return 'Review coverage in private results.';}
      say(controls,'One read-only comparison on '+snapshot.description+'. Newest or replay cursor bar excluded. Approve within 60 seconds.');
      const run=element('button','',prior?'Approve citation correction':'Check selected citations'),cancel=element('button','',prior?'Cancel citation correction':'Cancel citation comparison'),started=Date.now();
      run.type=cancel.type='button';controls.append(run,cancel);
      cancel.onclick=()=>{
       if(!controls.contains(cancel))return;
       if(prior&&prior.pending.contains(box))prior.pending.replaceChildren();
       else controls.replaceChildren(element('p','','Comparison cancelled.'));
      };
      run.onclick=()=>{
       if(!controls.contains(run))return;
       controls.replaceChildren();
       const valid=()=>fresh()&&(!prior||prior.fresh()&&reading.followup.citationReview===prior)&&!busy&&Date.now()>=started&&Date.now()-started<60000;
       const stop=()=>controls.replaceChildren(element('p','','Chart, citation or approval changed. Preview again.'));
       if(!valid())return stop();
       const live=checklistChart({});
       if(!same(live))return stop();
       const checked=closedChecks(rules,live,null);
       if(!checked||!same(checklistChart({}))||!valid())return stop();
       record.evidence=checked.evidence;approved={evidence:checked.evidence};
       rules.forEach((g,i)=>{g.result=checked.results[i];});
       if(prior){
        reading.releaseCitationLayer?.();
        prior.pending.replaceChildren();evidence.replaceChildren(box);checklistReportPanel=box;
        reading.followup.citationReview=session;
        prior=null;
        result.replaceChildren();differences(result,true);
        say(result,'Ask “Show coverage”, “Show citation changes” or “Restore previous citations”.');
       }else answer(/\b(?:share|have in common)$/.test(question)?'shared':'coverage');
       say(controls,'Ask “Start citation teach-back”, “Show citation checklist”, “Explain this in plain English” or “What should I check first?”');
       say(controls,'Ask “Rehearse my checklist over the last 6 closed bars” to practice in order.');
       say(controls,'Ask “Preview citation history over the last 20 closed bars” for a separate historical review.');
       say(controls,'Ask “Which requirements can hold together?” or “What remains without citation '+ids[0]+'?”');
       say(controls,'Ask “Show citation conflicts”, “Show citation conflict map”, “Compare polarity” or “Show citation exceptions”.');
       say(controls,'To revise this comparison, ask “Replace citation '+ids[0]+' with citation 4” or name a file and starting character.');
      };
      box.scrollIntoView?.({block:'nearest'});
      return 'Review the selected citations in private results.';
     }
     function previewSourceRules(closedOnly=false,depth=null,ordered=false,userOrder=null){
      if(ordered)depth=100;
      if(depth!==null&&(!closedOnly||!Number.isInteger(depth)||depth<1||depth>100))return "Specify the last 1 to 100 closed bars.";
      const choice=selected;
      if(!choice||choice.match)return 'Use “Locate passage” on a verified Library result before comparing its quoted rules.';
      const s=choice.source,quote=s.excerpt.slice(s.start,s.end);
      const box=element('div');box.setAttribute('aria-live','polite');
      evidence.replaceChildren(box);
      checklistReportPanel=box;
      const say=t=>box.append(element('p','',t));
      say('Rule comparison preview • '+s.file+' • result '+(s.index+1)+' • quoted characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1)+'.');
      if(closedOnly)say('Closed-candle review only. Raw chart closes, newest or replay cursor bar excluded. No indicator or settings changes.');
      const prefix=s.excerpt.slice(0,s.start),suffix=s.excerpt.slice(s.end);
      const qualifier=/\b(?:unless|except|if|when|otherwise|instead|optional|ignore|never|without|only|provided|subject to|or|not|avoid|after|before|until|requires?|depends on|examples?|hide|disable|exclude)\b/i;
      if(s.clipped||data.rows[s.index].partial||/\S$/.test(prefix)||/^\S/.test(suffix)||
         /(?:\b(?:not|never|unless|except|if|when|ignore|without|only|avoid)|[:,])\s*$/i.test(prefix)||
         /^\s*(?:unless|except(?:ions?|ing)?|not|never|if|when|and|or|provided|subject to|only|but|without|before|after)\b/i.test(suffix)||
         quote.split(/\r?\n/).some(line=>qualifier.test(line)&&!sourceIndicator(line.trim()))){
       say('Possible condition, exception or incomplete passage. Select complete standalone rules. No comparison available.');
       const why=element('div');box.append(why);
       reading.followup.ruleReview={box,answer(){
        why.replaceChildren();
        for(const hit of quote.matchAll(/[^\r\n]+/g))if(qualifier.test(hit[0])){
         why.append(element('p','',s.file+' • character '+(s.offset+s.start+hit.index)),element('mark','',hit[0]));
        }
        why.append(element('p','','No reading was approved here. A condition or incomplete boundary could change the meaning. Select a complete standalone rule. Surrounding material is excluded.'));
       }};
       return 'Review the selected quote in private results.';
      }
      const rules=[],unsupported=[];
      reading.followup.ruleReview={box,answer(){
       return 'No approved comparison. Review unsupported wording, selection limits or chart availability in the preview.';
      }};
      let gaps=0;
      let deadline=0,steps;
      if(ordered){
       // Keep source offsets, including when both steps share a line.
       let pair=/^\s*(?:first[: ,\t]+)?([^\r\n,;]+?)[,;.]?\s+then[: ,\t]+([^\r\n,;]+?)\s+within (?:the next )?([1-9]\d?) (?:closed |completed )?bars?\.?\s*$/id.exec(quote);
       const unordered=/^\s*([^\r\n]+?)\s*\r?\n\s*([^\r\n]+?)\s*$/d.exec(quote);
       if(!pair&&unordered&&![1,2].some(i=>!closedCriterion(unordered[i])?.closed||/\b(?:first|then|within|latest|last|past|during)\b/i.test(unordered[i]))){
        if(!userOrder){
         say('Two conditions found. The quote gives no sequence or deadline. Choose your own historical comparison.');
         for(const i of [1,2]){
          say((i===1?'A':'B')+' • character '+(s.offset+s.start+unordered.indices[i][0]));
          box.append(element('mark','',unordered[i]));
         }
         say('Type “A then B within 2 bars” or “B then A within 2 bars”. Choose 1–99 bars. Review before checking.');
         reading.followup.ruleReview={box,ordered:true,clarify:true,answer(mode,question){
          if(selected!==choice||!canNavigate()||!reading.contains(box)||Date.now()<openedAt||Date.now()-openedAt>=300000)return 'Select a fresh passage.';
          const order=/^([ab]) then ([ab]) within ([1-9]\d?) (?:closed )?bars?$/.exec(question);
          if(!order||order[1]===order[2])return 'Choose A then B or B then A within 1–99 bars.';
          return previewSourceRules(true,100,true,{reverse:order[1]==='b',limit:Number(order[3])});
         }};
         return 'Choose an order and deadline for this private comparison.';
        }
        pair=unordered;
        pair[3]=String(userOrder.limit);
        say('Your comparison • '+(userOrder.reverse?'B then A':'A then B')+' within '+userOrder.limit+' bars. Order and deadline supplied by you, not stated in the quote.');
       }
       if(!pair||/\b(?:and|latest|last|past|during|within|then|first)\b/i.test(pair[1]+' '+pair[2])){
        say('Select two explicit conditions joined by “then”, ending with “within N closed bars” (1–99). No inferred order or separate lookbacks.');
        return 'Review the sequence wording in private results.';
       }
       deadline=Number(pair[3]);
       say((userOrder?'Selected source • ':'Ordered source • ')+s.file+' • characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1));
       box.append(element('mark','',quote));
       steps=(userOrder?.reverse?[2,1]:[1,2]).map(i=>({0:pair[i],index:pair.indices[i][0]}));
      }
      const clauses=steps|| (depth?quote.matchAll(/[^\r\n]+?(?=[ \t]+and[ \t]+|[\r\n]|$)/gi):quote.matchAll(/[^\r\n]+/g));
      for(const match of clauses){
       const line=(depth?match[0].replace(/^[ \t]+and[ \t]+/i,''):match[0]).trim();
       if(!line){if(depth&&match[0].trim())gaps++;continue;}
       const start=s.offset+s.start+match.index+match[0].indexOf(line);
       const spec=closedOnly?closedCriterion(line):standaloneCriterion(line);
       say('Characters '+start+'–'+(start+line.length-1));
       box.append(element('mark','',line));
       if(!spec||spec.error){
        const reason=spec?.error||(closedOnly?'Not compared. Use a standalone close versus EMA or RSI threshold with an explicit period.':'Not compared. Use one standalone threshold per line with a supported measurement and explicit unit.');
        unsupported.push({line,start,reason});gaps++;say(reason);continue;
       }
       rules.push({spec,start,line});say('Rule '+rules.length+' • '+spec.title);
      }
      if(depth&&(/\band\s*$/im.test(quote)||gaps||rules.length<2||rules.length>12||rules.some(r=>r.spec.closed.lookback||/\b(?:latest|last)\b/i.test(r.line)))){
       if(ordered){say('Both steps need supported closed-bar conditions. No partial sequence.');return 'Check both steps.';}
       say('Use 2 to 12 complete conditions, one per line or joined by “and”. Every condition must apply to one bar. Remove separate lookbacks or latest-only wording. No partial checklist.');
       return 'Review simultaneous conditions in private results.';
      }
      if(!rules.length||rules.length>12){
       say(closedOnly?'Select 1 to 12 explicit rules such as “Close above EMA 20” or “RSI(14) below 30”.':'Select 1 to 12 explicit rules, for example “Price must be above 100 USD” or “At least 300 loaded bars”.');return 'Review rule wording in private results.';
      }
      if(rules.some(r=>r.spec.study))say('Review shared indicator settings and visibility for the selected panel. No indicators are added by this comparison.');
      const coverage=rules.find(r=>r.spec.command);
      const reader=coverage&&typeof window!=='undefined'&&typeof window.AureumPageCompanion?.readReport==='function'?coverage.spec:{};
      const active=()=>selected===choice&&canNavigate()&&reading.contains(box)&&Date.now()>=openedAt&&Date.now()-openedAt<300000;
      let snapshot=checklistChart(reader);
      if(!active())return 'Select a fresh passage.';
      if(!snapshot){say('No ready chart or required reader. Load a chart and preview again.');return 'Chart evidence unavailable.';}
      if(coverage&&!reader.command)say('No candle report reader. Bar counts will stay uncertain.');
      if(ordered)say('Target • '+snapshot.description+'. Review up to 100 closed bars. Each rule 1 match starts a separate window. Rule 2 must pass 1 to '+deadline+' bars later, including the deadline. No same-bar finishes. Read only. Approve within 60 seconds.');
      else if(depth)say('Target • '+snapshot.description+'. Check all '+rules.length+' conditions together on each of the last '+depth+' closed bars. Crossings must end on that same bar. Historical evidence only. Approve within 60 seconds.');
      else say('Target • '+snapshot.description+'. Compare '+rules.length+' rules separately. '+gaps+' unsupported lines. No combined verdict. Nothing is sent or changed. Approve within 60 seconds.');
      const controls=element('div'),output=element('div'),reply=element('div');
      box.append(controls,output,reply);
      const tell=t=>reply.append(element('p','',t));
      const same=x=>x&&x.panel===snapshot.panel&&x.adapter===snapshot.adapter&&x.reader===snapshot.reader&&x.url===snapshot.url&&x.target===snapshot.target;
      let previous=null,current=null,focus=null,sequence=0;
      const known=r=>!!r.measure||r.known===true;
      const state=r=>!known(r)?'uncertain':r.pass?'met':'not met';
      function cite(i){
       const {start,line}=rules[i];
       tell('Rule '+(i+1)+' • '+s.file+' • characters '+start+'–'+(start+line.length-1));
       reply.append(element('mark','',line));
      }
      function explain(i){
       const r=current[i],m=r.measure;
       cite(i);tell(r.text);
       if(!m)return;
       const distance=(Math.abs(m.delta)/10**m.precision).toFixed(m.precision);
       tell('Distance to boundary • '+distance+' '+(m.unit==='%'?'percentage points':m.unit)+'.'+
        (!m.delta&&!r.pass?' Exactly on the boundary. Strict wording excludes equality.':''));
      }
      function changes(question=''){
       if(!previous){tell('One approved reading only. Ask “Preview a new reading” to compare two.');return;}
       if(sequence>2&&question.includes('first reading')){tell('The first reading is no longer retained. Only the last two approved readings are available.');return;}
       tell('Reading '+(sequence-1)+' → '+sequence+' on '+snapshot.description+'. Each uses its own local snapshot. Freshness unverified.');
       const onlyChanged=question==='which rules changed';
       let shown=0;
       for(const [i,r] of current.entries()){
        const old=previous[i];
        if(onlyChanged&&state(old)===state(r))continue;
        shown++;
        cite(i);tell(state(old)+' → '+state(r)+'.');
        if(r.study||r.closed){tell('Earlier • '+old.text);tell('Later • '+r.text);continue;}
        if(!old.measure||!r.measure){
         tell('Earlier • '+old.text);tell('Later • '+r.text);tell('No measured change available.');continue;
        }
        const a=old.measure,b=r.measure,p=Math.max(a.precision,b.precision);
        const diff=b.delta*10**(p-b.precision)-a.delta*10**(p-a.precision);
        tell(a.actual+' '+a.unit+' → '+b.actual+' '+b.unit+'. '+(diff?
         (diff>0?'Up ':'Down ')+(Math.abs(diff)/10**p).toFixed(p)+' '+(b.unit==='%'?'percentage points':b.unit)+'.':'No measured change.'));
       }
       if(onlyChanged&&!shown)tell('No rule changed verdict. Ask “Compare readings” for measured changes.');
      }
      let timeline=[],position=0;
      let attemptIndex=0;
      let recordedAt=0;
      function diagnoseAttempt(a){
       const {start,trace,status,gap}=a;
       tell('Step 1 met • '+start.opened+'. Step 2 • '+status+'.');
       if(status==='confirmed')tell('No failed step. Earlier individual misses do not cancel an eligible finish.');
       if(status==='timeout')tell('First failed step • 2. The full window closed without a pass.');
       if(status==='incomplete')tell('Partial match • step 1 only. The sample ends before the deadline. No failed step established.');
       if(status==='uncertain')tell('Partial match • step 1 only. Missing evidence prevents a step 2 verdict.');
       const miss=trace.find(b=>known(b.checks[1])&&!b.checks[1].pass);
       if(miss){
        tell('First observed step 2 miss • +'+(start.age-miss.age)+' • '+miss.opened+'. '+(miss.checks[1].boundary||''));
       }
       const duration=(a,b)=>Math.abs(b.time-a.time)+' seconds between opens';
       if(trace.length)tell('Observed through +'+trace.length+' • '+duration(start,trace.at(-1))+'.');
       if(gap)tell('Interrupted interval • '+duration(trace.at(-1)||start,gap)+' versus '+start.sec+' expected.');
       if(start.checks[1].pass)tell('Same-bar match excluded • '+start.opened+' • '+start.checks[1].text);
       const prior=timeline.slice(start.age+1).find(b=>b.checks[1].pass);
       if(prior)tell('Earlier step 2 excluded • '+prior.opened+' • '+duration(prior,start)+'. It preceded step 1. '+prior.checks[1].text);
       if(status==='timeout'){
        for(let i=start.age-deadline-1;i>=0;i--){
         const b=timeline[i];
         if(!b.contiguous){tell('A later interval gap stops the late-match search.');break;}
         if(b.checks[1].pass){
          tell('Late step 2 excluded • '+b.opened+' • +'+(start.age-i)+' • '+(start.age-i-deadline)+(start.age-i-deadline===1?' bar':' bars')+' past deadline. '+b.checks[1].text);
          break;
         }
        }
       }
      }
      function orderedAnswer(question,diagnose=false){
       if(!timeline.length){tell('No verified sequence evidence. '+current[0].text);return;}
       // Each confirmed start owns its own window. Scan strictly later
       // closes, stopping at the first verified finish, gap or deadline.
       const attempts=[];
       for(const start of timeline){
        if(!start.checks[0].pass)continue;
        const trace=[];
        let status='incomplete',gap=null,uncertain=false;
        for(let offset=1;offset<=deadline&&offset<=start.age;offset++){
         const bar=timeline[start.age-offset];
         if(!bar.contiguous){gap=bar;status='uncertain';break;}
         trace.push(bar);
         const check=bar.checks[1];
         if(check.pass){status='confirmed';break;}
         if(!known(check))uncertain=true;
         if(offset===deadline)status='timeout';
        }
        if(uncertain&&status!=='confirmed')status='uncertain';
        attempts.push({start,trace,status,gap,uncertain});
       }
       tell('Ordered review • '+snapshot.description+' • reading '+sequence+' • '+timeline.length+' closed bars. Recorded evidence only.');
       if(userOrder)tell('User-defined order • '+(userOrder.reverse?'B then A':'A then B')+'. User deadline • '+deadline+' bars.');
       const age=Math.floor((Date.now()-recordedAt)/1000),latest=timeline[0];
       tell('Last reviewed open • '+latest.opened+'. Reading age • '+(age<0?'device clock changed':age+' seconds')+'. No live refresh.');
       if(snapshot.data.replay)tell('Replay history. Wall-clock freshness does not apply.');
       else if(Date.now()/1000>=latest.time+2*latest.sec||age>=latest.sec)tell('Potentially outdated history. Another interval has elapsed by the device clock. Feed availability unverified. Ask “Preview a new reading”.');
       tell('Ask “Show partial matches”, “Which step failed first?” or “Show sequence timing”.');
       tell('History starts at '+timeline.at(-1).opened+'. Starts outside this sample excluded. Each qualifying start counts separately, even with a shared finish.');
       const unknownStarts=timeline.filter(b=>!known(b.checks[0]));
       tell('Verified starts • '+attempts.length+'. Unknown starts • '+unknownStarts.length+'.');
       tell(['confirmed','timeout','incomplete','uncertain'].map(k=>k+' • '+attempts.filter(a=>a.status===k).length).join(' / '));
       if(unknownStarts.length)tell('Latest unknown start • '+unknownStarts[0].opened+' • '+unknownStarts[0].checks[0].text);
       if(!attempts.length){
        cite(0);
        const failed=timeline.find(b=>known(b.checks[0])&&!b.checks[0].pass);
        if(failed)tell('First failed step on '+failed.opened+' • 1. '+failed.checks[0].text);
        else tell('No confirmed failure. Step 1 evidence unavailable.');
        const isolated=timeline.find(b=>b.checks[1].pass);
        if(isolated){cite(1);tell('Step 2 alone • '+isolated.opened+' • '+isolated.checks[1].text+' No verified prior start.');}
        tell('No verified start. Latest • '+timeline[0].opened+' • '+timeline[0].checks[0].text);return;}
       const n=/\battempt (\d+)\b/.exec(question);
       const kind=/\b(confirmed|timeout|incomplete|uncertain)\b/.exec(question)?.[1];
       const eligible=attempts.filter(a=>!kind||a.status===kind);
       const partial=attempts.flatMap((a,i)=>a.status==='confirmed'?[]:[i+1]);
       if(question.includes('partial match')){
        tell('Step 1 only • attempts '+(partial.join(', ')||'none')+'.');
        if(!partial.length)return;
       }
       const chosen=n?attempts[Number(n[1])-1]:
        diagnose?attempts[question.includes('partial match')?partial[0]-1:attemptIndex]:
        /\b(?:previous|older)\b/.test(question)?attempts[attemptIndex+1]:
        /\b(?:next|newer)\b/.test(question)?attempts[attemptIndex-1]:
        /\b(?:earliest|first)\b/.test(question)?eligible.at(-1):
        /\b(?:why|explain this|trace|evidence|rule)\b/.test(question)&&!kind?attempts[attemptIndex]:eligible[0];
       if(!chosen){tell('No such attempt. Choose sequence attempt 1 to '+attempts.length+' or a listed outcome.');return;}
       attemptIndex=attempts.indexOf(chosen);
       const {start,trace,status,gap,uncertain}=chosen;
       tell('Attempt '+(attemptIndex+1)+' of '+attempts.length+' • newest start first • '+status+'.');
       cite(0);tell('Start • '+start.opened+' • '+start.checks[0].text);
       cite(1);tell('Only bars 1–'+deadline+' following the start count. The start bar itself is excluded.');
       trace.forEach((bar,i)=>tell('Bar +'+(i+1)+' • '+bar.opened+' • '+state(bar.checks[1])+' • '+bar.checks[1].text));
       if(gap)tell('Interval gap before '+gap.opened+'. Cannot verify the bar count across this gap.');
       if(uncertain)tell('Missing second-step evidence. An earlier finish cannot be ruled out.');
       if(status==='confirmed')tell('First verified finish • '+trace.at(-1).opened+' • '+trace.length+(trace.length===1?' bar':' bars')+' after start.');
       if(status==='timeout')tell('Deadline passed at bar +'+deadline+'. Every eligible close failed. Later matches excluded.');
       if(status==='incomplete')tell('Sample ended with '+(deadline-trace.length)+' bars unobserved. No timeout established.');
       if(diagnose)diagnoseAttempt(chosen);
       tell('Ask “Previous sequence attempt”, “Show latest timeout” or “Show sequence attempt 1”.');
      }

      function missAnswer(question){
       if(!timeline.length){tell('No verified checklist bars. '+current[0].text);return;}
       const failures=b=>b.checks.flatMap((r,i)=>known(r)&&!r.pass?[i]:[]);
       const misses=timeline.filter(b=>!b.missing&&failures(b).length===1);
       const label=b=>'Checklist bar '+(b.age+1)+' • opened '+b.opened;
       const explainBar=b=>{
        position=b.age;
        const failed=failures(b);
        tell(label(b)+' • '+(b.match?'all met':b.missing?'incomplete evidence':failed.length===1?'one rule missed':failed.length+' rules missed')+'.');
        const passed=b.checks.flatMap((r,i)=>r.pass?[i+1]:[]);
        tell('Met on this bar • '+(passed.join(', ')||'none')+'.');
        b.checks.forEach((r,i)=>{
         if(r.pass)return;
         cite(i);tell(state(r)+' • '+r.text);
         if(r.boundary)tell(r.boundary);
        });
       };
       tell('Recorded checklist • '+snapshot.description+' • reading '+sequence+' • '+timeline.length+' closed bars. No live refresh.');
       tell('Near misses • '+misses.length+' with exactly one failed rule and all others met. Incomplete bars excluded • '+timeline.filter(b=>b.missing).length+'.');
       const selectedBar=timeline[position];
       if(/\b(?:prior|earlier|previous|later|following|next|neighboring|neighbouring|adjacent) (?:closed )?(?:bars?|candles?)\b/.test(question)){
        const compare=(a,b)=>{
         if(!a||!b){tell('No '+(!a?'earlier':'later')+' candle inside this approved window.');return;}
         if(!b.contiguous){tell('Interval gap between '+a.opened+' and '+b.opened+'. No adjacent comparison.');return;}
         tell('Earlier • '+label(a)+'. Later • '+label(b)+'. Each verdict uses its own bar.');
         a.checks.forEach((r,i)=>{
          const later=b.checks[i];
          if(r.pass&&later.pass)return;
          cite(i);
          tell('Rule '+(i+1)+' • '+state(r)+' → '+state(later)+'.'+(!known(r)||!known(later)?' Change unverified.':''));
          tell('Earlier • '+a.opened+' • '+r.text);
          tell('Later • '+b.opened+' • '+later.text);
         });
         if(a.match&&b.match)tell('Every rule met on both bars.');
        };
        tell('Focus • '+label(selectedBar)+'.');
        const both=/\b(?:neighboring|neighbouring|adjacent|prior and later)\b/.test(question);
        if(both||/\b(?:earlier|prior|previous)\b/.test(question))compare(timeline[position+1],selectedBar);
        if(both||/\b(?:later|following|next)\b/.test(question))compare(selectedBar,timeline[position-1]);
        return;
       }
       const number=/\bbar (\d+)\b/.exec(question);
       if(number||/\b(?:this|that|it|here)\b|^which rules? failed$/.test(question)){
        const b=number?timeline[Number(number[1])-1]:selectedBar;
        if(!b){tell('Choose checklist bar 1 to '+timeline.length+'.');return;}
        explainBar(b);return;
       }
       if(/\b(?:most often|breakdown|by rule|most near misses)\b/.test(question)){
        if(!misses.length){tell('No single-rule misses to group.');return;}
        const groups=rules.map((_,i)=>misses.filter(b=>!b.checks[i].pass));
        const max=Math.max(...groups.map(group=>group.length));
        const leaders=groups.flatMap((group,i)=>group.length===max?[i+1]:[]);
        tell((leaders.length>1?'Tied most frequent':'Most frequent')+' sole failure • rule '+leaders.join(', ')+'. Each bar counts once.');
        groups.forEach((group,i)=>{
         if(!group.length)return;
         cite(i);tell(group.length+' sole failures • checklist bars '+group.map(b=>b.age+1).join(', ')+'. Most recent • '+group[0].opened+'.');
        });
        return;
       }
       const filter=/\brule #?(\d+)\b/.exec(question);
       const id=filter?Number(filter[1])-1:null;
       if(filter&&!rules[id]){tell('Choose rule 1 to '+rules.length+'.');return;}
       const eligible=filter?misses.filter(b=>!b.checks[id].pass):misses;
       if(filter){cite(id);tell('Rule '+(id+1)+' alone failed on '+eligible.length+' bars.');}
       if(!eligible.length){
        if(filter)return;
        const partial=timeline.filter(b=>!b.missing&&b.failed&&b.checks.some(r=>r.pass));
        if(!partial.length){tell('No fully evaluated partial matches.');return;}
        const fewest=Math.min(...partial.map(b=>failures(b).length));
        const tied=partial.filter(b=>failures(b).length===fewest);
        tell('No single-rule miss. Fewest failures among partial matches • '+fewest+' on '+tied.length+' bars. Showing the newest. Count only, no weighting.');
        explainBar(tied[0]);return;
       }
       if(question.includes('closest'))tell('Ranked by failed rule count only. All single misses tie. Showing newest first.');
       const older=/\b(?:older|previous)\b/.test(question),newer=/\b(?:next|newer)\b/.test(question);
       const b=older?eligible.find(b=>b.age>position):newer?eligible.slice().reverse().find(b=>b.age<position):
        /\b(?:earliest|oldest|first)\b/.test(question)?eligible.at(-1):eligible[0];
       if(!b){tell('No '+(older?'older':'newer')+' near miss in this selection.');return;}
       tell('Near miss '+(eligible.indexOf(b)+1)+' of '+eligible.length+' • newest first.');
       explainBar(b);
       tell('Ask “Compare adjacent candles”, “Previous near miss” or “Near misses by rule”.');
      }
      function jointAnswer(question){
       if(!timeline.length){tell('No verified closed bars for a simultaneous checklist. '+current[0].text);return;}
       const hits=timeline.filter(b=>b.match),unknown=timeline.filter(b=>b.missing&&!b.failed);
       const newest=hits[0],oldest=hits.at(-1);
       tell('Same-bar checklist • '+snapshot.description+' • reading '+sequence+'. Recorded closes only. No prediction or live refresh.');
       tell('All met • '+hits.length+'. At least one failed • '+timeline.filter(b=>b.failed).length+'. Unresolved • '+unknown.length+
        '. Reviewed '+timeline.length+' of '+depth+' requested bars, newest first.');
       if(timeline.length<depth)tell('Missing '+(depth-timeline.length)+' earlier bars. Results cover loaded history only.');
       if(timeline.some(b=>b.missing))tell('Unknown checks do not pass. A known failure rules out that bar even with missing evidence.');
       if(newest){
        tell('Earliest confirmed open • '+oldest.opened+'. Latest confirmed open • '+newest.opened+'.');
        if(unknown.some(b=>b.age<newest.age))tell('A more recent match remains possible in unresolved bars.');
        if(unknown.some(b=>b.age>oldest.age))tell('An earlier match remains possible in unresolved bars.');
       }else tell(unknown.length?'No confirmed coincidence. Incomplete evidence prevents ruling one out.':'No bar met every rule in the reviewed sample.');
       const numbered=/\bbar (\d+)\b/.exec(question);
       let target;
       if(numbered)target=timeline[Number(numbered[1])-1];
       else if(/\b(?:older|previous|next|newer)\b/.test(question)){
        const older=/\b(?:older|previous)\b/.test(question);
        target=older?hits.find(b=>b.age>position):hits.slice().reverse().find(b=>b.age<position);
        if(!target){tell('No '+(older?'older':'newer')+' confirmed match in this reading.');return;}
       }else if(/\b(?:unknown|uncertain|unresolved)\b/.test(question)){
        target=timeline.find(b=>b.missing);
        if(!target){tell('No unknown checks on the reviewed bars.');return;}
       }else if(/\b(?:latest|last|newest) (?:closed )?(?:bar|candle)\b/.test(question))target=timeline[0];
       else target=(/\b(?:earliest|first)\b/.test(question)?oldest:newest)||unknown[0]||timeline[0];
       if(!target){tell('Choose checklist bar 1 to '+timeline.length+'.');return;}
       position=target.age;
       tell('Checklist bar '+(position+1)+' • opened '+target.opened+' • '+(target.match?'all met':target.failed?'not all met':'unresolved')+'.');
       target.checks.forEach((r,i)=>{cite(i);tell('Rule '+(i+1)+' • '+state(r)+' • '+r.text);});
       tell('Ask “Show near misses” or “Why did checklist bar 1 fail?” for a breakdown.');
       tell('Ask “Earliest joint match”, “Previous joint match”, “Show checklist bar 1” or “Show unknown checks”.');
      }
      let crossCursor=null;
      function crossingAnswer(question){
       const ids=rules.flatMap((r,i)=>r.spec.closed?.cross?[i]:[]);
       const label=/\brule #?(\d+)\b/.exec(question);
       const ambiguous=/\brules\b|\brule #?\d+.*\b\d+\b/.test(question);
       const index=ambiguous?null:label?Number(label[1])-1:ids.includes(focus)?focus:ids.length===1?ids[0]:null;
       if(!ids.includes(index)){
        tell(ids.length?'Choose a crossing rule • '+ids.map(i=>i+1).join(', ')+'.':'No approved crossing rule in this comparison.');return;
       }
       focus=index;cite(index);
       tell('Recorded '+snapshot.description+' • newest bar excluded. No refresh. Feed freshness unverified.');
       const result=current[index];
       if(!result.known){tell(result.text);return;}
       const {events,range,latest}=result;
       tell(events.length+' matching crossings in '+range+'.');
       if(/\b(?:latest|last|current) (?:bar|candle|transition)\b/.test(question)){
        tell('Latest transition • '+latest);return;
       }
       if(!events.length){tell(latest);return;}
       const old=crossCursor?.index===index?crossCursor.at:0;
       const at=/\b(?:older|previous)\b/.test(question)?old+1:/\b(?:newer|next)\b/.test(question)?old-1:
        /\b(?:earliest|oldest|first)\b/.test(question)?events.length-1:0;
       if(at<0||at>=events.length){tell('No '+(at<0?'newer':'older')+' matching event in this approved window.');return;}
       crossCursor={index,at};
       const hit=events[at];
       tell('Match '+(at+1)+' of '+events.length+' • newest first • '+hit.age+' closed bars ago.');
       tell(hit.evidence);
      }
      function answer(mode,question){
       if(!active())return 'Select a fresh passage.';
       reply.replaceChildren();
       if(!current){tell('No approved reading yet. Review the rules and confirm separately.');return;}
       if(mode==='overlayRecovery'){
        if(recoverOverlay)recoverOverlay(question);else tell('No applied overlay receipt for this selection.');
        return;
       }
       if(ordered&&mode!=='refresh'){
        if(['ordered','detail','unknown','diagnose'].includes(mode))orderedAnswer(question,mode==='diagnose'||question.startsWith('why '));
        else tell('This review checks ordered conditions. Ask “Show sequence results” or preview a separate same-bar checklist.');
        return;
       }
       if(mode==='miss'&&depth){missAnswer(question);return;}
       if(mode==='joint'&&depth){jointAnswer(question);return;}
       if(depth&&timeline.length&&mode==='detail'){
        const label=/\brule #?(\d+)\b/.exec(question);
        if(!label){jointAnswer('checklist bar '+(position+1));return;}
        const i=Number(label[1])-1,bar=timeline[position];
        if(!bar.checks[i]){tell('Choose rule 1 to '+rules.length+'.');return;}
        tell('Checklist bar '+(position+1)+' • opened '+bar.opened+' • '+snapshot.description+'. Recorded evidence only.');
        cite(i);tell(state(bar.checks[i])+' • '+bar.checks[i].text);return;
       }
       if(depth&&mode==='unknown'){jointAnswer('unknown checks');return;}
       if(depth&&(mode==='changes'||mode==='crossing'||mode==='nearest'))tell('Individual rules on the newest closed bar only. Ask “Latest joint match” for coincidence evidence.');
       if(mode==='crossing'){crossingAnswer(question);return;}
       if(mode==='refresh'){preview();return;}
       if(mode==='candidates'){
        if(candidateAnswer)candidateAnswer(question);else tell('Choose a reviewed rule with multiple possible studies first.');
        return;
       }
       if(mode==='studyProgress'){
        if(!guide){tell('Use a reviewed quote with at least two indicator rules to see guided progress.');return;}
        if(needsCheck){
         tell(editing?'The selected change is still being verified.':'Recheck rule '+(chosen+1)+' before continuing. Earlier results are historical.');
         return;
        }
        const pending=studyIds.filter(i=>!current[i].pass);
        tell('Recorded indicator review • '+snapshot.description+' • '+(studyIds.length-pending.length)+' of '+studyIds.length+' met.');
        for(const i of pending){cite(i);tell((deferred.has(i)?'Deferred • ':'')+current[i].text);}
        const next=pending.find(i=>!deferred.has(i));
        tell(next!=null?'Next available • indicator rule '+(next+1)+'. Choose its review button to inspect options.':
         pending.length?'All remaining gaps are deferred. Resume a rule when ready.':'All reviewed indicator settings match.');
        return;
       }
       tell('Recorded reading '+sequence+' • '+snapshot.description+'. No live refresh.');
       if(mode==='changes'){changes(question);return;}
       if(mode==='unknown'){
        if(/qualifiers|exceptions/.test(question))tell('No recognized exception in the reviewed standalone rules. Comparisons use the exact operators shown in the quote.');
        const unknown=current.flatMap((r,i)=>known(r)?[]:[i]);
        for(const i of unknown)explain(i);
        for(const {line,start,reason} of unsupported){
         tell(s.file+' • character '+start+' • '+reason);
         reply.append(element('mark','',line));
        }
        tell(unknown.length+' uncertain measurements and '+unsupported.length+' unsupported lines. Only the selected quote was checked. Applicability and data freshness are unverified.');
        return;
       }
       if(mode==='nearest'){
        if(closedOnly){tell('These readings are not ranked across price, RSI and crossing conditions.');current.forEach((r,i)=>{if(!r.pass)explain(i);});return;}
        if(current.some(r=>r.study))tell('Indicator settings have no numeric boundary and are excluded from ranking.');
        const groups=new Map();
        for(const [i,r] of current.entries()){
         if(!r.measure||r.pass)continue;
         const m=r.measure,kind=rules[i].spec.criterion.kind,key=kind+' • '+(kind==='candle coverage'?'bars':m.unit);
         const distance=Math.abs(m.delta)*10**(4-m.precision);
         const best=groups.get(key);
         if(!best||distance<best.distance)groups.set(key,{distance,list:[i]});
         else if(distance===best.distance)best.list.push(i);
        }
        focus=null;
        if(!groups.size)tell('No measured unmet rule. Missing evidence does not count as a pass.');
        if(groups.size>1)tell('Different measurements are ranked separately. No cross-unit ranking.');
        for(const [key,{list}] of groups){
         tell('Nearest unmet • '+key+(list.length>1?' • tied at the same distance.':'.'));
         for(const i of list)explain(i);
         if(groups.size===1&&list.length===1)focus=list[0];
        }
        if(gaps||current.some(r=>!known(r)))tell('Uncertain and unsupported rules excluded. Ask “What remains unknown?”');
        return;
       }
       const labels=question.match(/\d+/g)||[];
       const i=labels.length===1?Number(labels[0])-1:focus??(rules.length===1?0:null);
       if(labels.length>1||i===null||!rules[i]){tell('Choose one reviewed rule from 1 to '+rules.length+'.');return;}
       focus=i;explain(i);
      }
      let editBox=null,candidateAnswer=null;
      const studyIds=rules.flatMap(({spec},i)=>spec.study?[i]:[]);
      const deferred=new Set();
      let guide=null,chosen=null,editing=false,needsCheck=false;
      function clearEdit(){
       candidateAnswer=null;
       editBox?.replaceChildren();editBox=null;
      }
      function beginGuidedChange(){
       if(!guide)return;
       editing=true;needsCheck=true;
       guide.replaceChildren(element('p','','Checking rule '+(chosen+1)+'. No other change is authorized.'));
      }
      function finishGuidedChange(){
       if(!guide)return;
       editing=false;
       if(!active()||!output.contains(guide))return;
       guide.replaceChildren(element('p','','Rule '+(chosen+1)+' needs a fresh comparison before another edit. Earlier evidence is historical.'));
       guideButton('Review indicator recheck',preview);
      }
      function guideButton(name,fn){
       const b=element('button','',name);b.type='button';
       b.onclick=()=>{if(active()&&!busy&&!editing&&guide?.contains(b))fn();};guide.append(b);
      }
      function studyGuide(settings){
       needsCheck=false;guide=element('div');output.append(guide);
       const note=t=>guide.append(element('p','',t));
       const list=ids=>ids.map(i=>i+1).join(', ')||'none';
       const pending=studyIds.filter(i=>!current[i].pass);
       const passed=studyIds.filter(i=>current[i].pass);
       const unknown=pending.filter(i=>!current[i].known);
       const absent=pending.filter(i=>current[i].missing);
       for(const i of passed)deferred.delete(i);
       const selectedBefore=chosen;
       chosen=null;
       function overview(){
        clearEdit();guide.replaceChildren();
        note('Indicator guide • '+passed.length+' of '+studyIds.length+' met. Verified rules • '+list(passed)+'.');
        note('Missing studies • '+list(absent)+'. Mismatched settings • '+list(pending.filter(i=>current[i].known&&!current[i].missing))+'. Unknown • '+list(unknown)+'.');
        if(previous){
         const improved=passed.filter(i=>!previous[i].pass);
         const lost=pending.filter(i=>previous[i].pass);
         note('Newly met • '+list(improved)+'. Previously met, now unresolved • '+list(lost)+'.');
         if(selectedBefore!=null)note('Rechecked rule '+(selectedBefore+1)+' • '+state(previous[selectedBefore])+' → '+state(current[selectedBefore])+'.');
        }
        if(!pending.length){
         note('All reviewed indicator settings match. Other rules and unsupported lines are separate.');return;
        }
        if(pending.length>1)note('Multiple settings need review. Choose one cited rule at a time.');
        if(absent.length>1)note('Manual settings review needed. Each addition needs its own preview and confirmation.');
        if(settings)note('Available indicator slots • '+(8-settings.rows.length)+' of 8. No study will be removed to make room.');
        const available=pending.filter(i=>!deferred.has(i));
        note('Deferred, still unresolved • '+list([...deferred])+'.');
        if(available.length)guideButton('Review next indicator gap',()=>select(available[0]));
        else note('All remaining rules are deferred. Choose one to resume.');
        for(const i of pending)guideButton((deferred.has(i)?'Resume':'Review')+' indicator rule '+(i+1),()=>select(i));
        guideButton('Review indicator recheck',preview);
       }
       function select(i){
        clearEdit();guide.replaceChildren();deferred.delete(i);chosen=i;focus=i;
        const {line,start,spec}=rules[i],{t,n,src}=spec.study;
        note('Indicator rule '+(i+1)+' • '+s.file+' • characters '+start+'–'+(start+line.length-1)+' • '+snapshot.description);
        guide.append(element('mark','',line));note(current[i].text);
        const siblings=studyIds.filter(j=>j!==i&&rules[j].spec.study.t===t);
        const shared=siblings.filter(j=>{
         const other=rules[j].spec.study;
         return (!n||!other.n||n===other.n)&&(!src||!other.src||src===other.src);
        });
        const distinct=siblings.filter(j=>!shared.includes(j));
        if(shared.length)note('One matching instance could also satisfy rules '+list(shared)+'. Recheck each before counting it.');
        if(distinct.length)note('Different settings required by rules '+list(distinct)+'. Preserve their copies. Verify separate instances.');
        guideButton('Defer rule '+(i+1),()=>{deferred.add(i);chosen=null;overview();});
        guideButton('Back to indicator gaps',()=>{chosen=null;overview();});
        guideButton('Review indicator recheck',preview);
        if(!settings||!current[i].known){
         note('Evidence insufficient for an edit. Inspect the indicator length, source and visibility on this panel, then recheck.');return;
        }
        if(current[i].missing){
         if(!n||src&&src!=='close'||settings.rows.length>=8){
          note('Manual review • '+spec.title+'. '+(!n?'Length unspecified.':settings.rows.length>=8?'No free slot. Existing studies are protected.':'The add control cannot set this source.'));return;
         }
         offerMissing(settings,i);
        }else{
         if(distinct.length&&!settings.rows.some(x=>x.t===t&&(!n||x.n===n)&&(!src||x.src===src))){
          note('Do not repurpose a different instance. Review a separate '+t.toUpperCase()+' in Indicators and recheck.');return;
         }
         offerCorrection(settings,i);
        }
       }
       overview();
      }
      function offerCorrection(settings,only=null){
       const issues=current.flatMap((r,i)=>r.study&&!r.pass&&!r.missing&&(only===null||only===i)?[i]:[]);
       if(!settings||!issues.length)return;
       const control=element('div');output.append(control);
       const note=t=>control.append(element('p','',t));
       const button=(name,fn)=>{
        const b=element('button','',name);b.type='button';
        b.onclick=()=>{if(active()&&!busy&&control.contains(b))fn();};control.append(b);
       };
       const recheck=()=>{if(!guide)button('Review indicator recheck',preview);};
       if(issues.length!==1||only===null&&current.some(r=>r.missing)){
        note('Multiple settings need review. Select one complete rule before correcting an existing study.');
        return;
       }
       editBox=control;
       const i=issues[0],{spec,line,start}=rules[i],{t,n,src}=spec.study;
       const family=settings.rows.flatMap((row,index)=>row.t===t?[index]:[]);
       const exact=family.filter(k=>(!n||settings.rows[k].n===n)&&(!src||settings.rows[k].src===src));
       const candidates=exact.length?exact:family;
       const items=window.msChartItems,driver=snapshot.adapter.pet,core=window.CPC,act=items?.act;
       const ambiguous=candidates.length>1;
       const raw=settings.serial?JSON.parse(settings.serial):null;
       const describe=index=>{
        const row=settings.rows[index],x=raw?.[index];
        const fields=['Study '+(index+1)+' • '+t.toUpperCase()+' • length '+(row.n||'unknown')];
        if(t!=='atr')fields.push('source '+(row.src||'unknown'));
        fields.push(row.visibility);
        if(row.higher)fields.push('separate timeframe'+(['h1','h4','d1','w1'].includes(x?.htf)?' '+x.htf:''));
        if(x){
         if(typeof x.c?.[0]==='string'&&/^#[0-9a-f]{6}$/i.test(x.c[0]))fields.push('color '+x.c[0]);
         const width=x.lw?.[0]||x.w;
         if([1,2,3].includes(width))fields.push('width '+width);
         const style=x.lt?.[0]??x.ls;
         if(['dash','dot','step','pts'].includes(style))fields.push('style '+style);
         if(x.on?.[0]===false&&row.visibility!=='line disabled')fields.push('primary line disabled');
         try{
          if(row.visibility!=='hidden at this interval'&&core.hiddenOn(x).includes(core.visOf(snapshot.panel.sec())))fields.push('hidden at this interval');
         }catch{}
        }
        if(n&&row.n!==n)fields.push('requires length '+n);
        if(src&&row.src!==src)fields.push('requires source '+src);
        return fields.join(' • ')+'.';
       };
       const details=new Map(candidates.map(index=>[index,describe(index)]));
       const options=new Map(candidates.map(index=>[index,expectedEye(index)]));
       let selectedIndex=null;
       const reviewAgain=()=>{
        candidateAnswer=null;control.replaceChildren();reply.replaceChildren();
        note('Chart or indicator list changed. Recheck before choosing a study.');recheck();
       };
       function choose(k){
        if(!guard(k))return reviewAgain();
        selectedIndex=k;control.replaceChildren();reply.replaceChildren();
        note('Selected • '+details.get(k));note('Selection only. No visibility change yet.');
        button('Change study selection',showList);
        selectedStudy(k);
       }
       const showList=()=>{
        control.replaceChildren();reply.replaceChildren();selectedIndex=null;
        note('Several possible '+t.toUpperCase()+' instances at positions '+candidates.map(k=>k+1).join(', ')+'. Study numbers are positions in the full indicator list.');
        note('Rule '+(i+1)+' • '+s.file+' • character '+start+' • '+snapshot.description);control.append(element('mark','',line));
        for(const k of candidates){
         note(details.get(k));
         if(options.get(k))button('Select study '+(k+1),()=>choose(k));
         else note('Study '+(k+1)+' • no safe visibility-only correction. Review Inputs, Style and Visibility manually.');
        }
        if(![...options.values()].some(Boolean))note('No selectable matches. Verify the quoted length, source and panel settings before rechecking.');
        recheck();
       };
       if(ambiguous){
        candidateAnswer=question=>{
         if(editBox!==control||!output.contains(control))return tell('Review the indicator rule again.');
         const labels=question.match(/\d+/g)||[];
         const k=labels.length===1?Number(labels[0])-1:null;
         if(/^(?:choose|select) /.test(question)){
          showList();
          if(!/^(?:choose|select) (?:study|candidate) #?[1-9]\d*$/.test(question)||!options.get(k))
           return tell('Select one eligible study position only. No change requested.');
          return choose(k);
         }
         if(labels.length>1||k!==null&&!details.has(k))return tell('Choose one candidate position from '+candidates.map(n=>n+1).join(', ')+'.');
         cite(i);
         tell('Recorded candidates • '+snapshot.description+'. '+(selectedIndex===null?'No selection.':'Selected study '+(selectedIndex+1)+'.'));
         for(const index of k===null?candidates:[k]){
          tell(details.get(index));
          tell(options.get(index)?'Eligible for a visibility preview, subject to recheck.':'A visibility toggle alone is not verified for this candidate.');
         }
        };
        showList();
       }else selectedStudy(candidates[0]);
       // The release eye action normalizes every entry. Require the release
       // normalizer to preserve every byte except the selected off flag.
       function expectedEye(index){
        const row=settings.rows[index];
        try{
         if(!settings.serial||snapshot.data.layout!==1||snapshot.data.replay!==false||!row.n||
            row.higher||!exact.includes(index)||row.visibility!=='switched off'||(t!=='atr'&&!row.src)||
            typeof items?.act!=='function'||typeof items.list!=='function')return null;
         const next=JSON.parse(settings.serial),x=next[index],sec=snapshot.panel.sec();
         if(x.off!==true||!Number.isFinite(sec)||sec<=0||!core.lineOn(x,0)||core.hiddenOn(x).includes(core.visOf(sec)))return null;
         delete x.off;
         const expected=JSON.stringify(next);
         return JSON.stringify(core.cleanInd(next))===expected?expected:null;
        }catch{return null;}
       }
       function verifyList(rows){
        const list=items.list();
        return Array.isArray(list)&&list.length===rows.length&&rows.every((x,k)=>list[k]?.i===k&&
         list[k].off===(x.visibility==='switched off'));
       }
       function guard(index){
        const expected=options.get(index);
        try{
         if(!expected||window.msChartItems!==items||items.act!==act||window.CPC!==core||expectedEye(index)!==expected)return null;
         if(!verifyList(settings.rows))return null;
         const live=checklistChart(reader);
         if(!same(live)||live.adapter.pet!==driver||sourceStudies(live)?.serial!==settings.serial)return null;
         if(!same(checklistChart(reader))||window.msChartItems!==items||items.act!==act||live.adapter.pet!==driver||
            sourceStudies(live)?.serial!==settings.serial)return null;
         return active()&&editBox===control&&output.contains(control)&&!busy?live:null;
        }catch{return null;}
       }
       function selectedStudy(index){
        const expected=options.get(index),row=settings.rows[index],label=t.toUpperCase()+' '+(row.n||'unknown');
        const caption='Rule '+(i+1)+' • '+s.file+' • character '+start+' • '+snapshot.description+' • study '+(index+1)+' • '+label+
         (t==='atr'?'':' on '+(row.src||'unknown source'));
        function manual(){
         note(caption);control.append(element('mark','',line));
         note('Open Indicators → On the charts → study '+(index+1)+'. Verify the name and current settings before editing. Changes affect the shared layout.');
         if(n&&row.n!==n)note('Inputs → Length • '+(row.n||'unknown')+' → '+n+'. Keep other values unchanged.');
         if(src&&row.src!==src)note('Inputs → Source • '+(row.src||'unknown')+' → '+src+'.');
         if(row.higher)note('Check the study timeframe against the panel before interpreting its length.');
         if(row.visibility==='line disabled')note('Style → enable the primary line.');
         else if(row.visibility==='hidden at this interval')note('Visibility → include the current interval '+snapshot.data.frame+'.');
         else if(row.visibility==='switched off')note('Review the eye switch, Style and Visibility together. Showing the study alone may not reveal its line.');
         else if(row.visibility==='unknown')note('Visibility is unverified. Inspect the eye switch and interval filters.');
         note('No automatic edit. After saving, review and approve a new reading.');recheck();
        }
        if(!expected){manual();return;}
        button('Preview showing '+label,()=>{
         control.replaceChildren();
         if(!guard(index)){if(ambiguous)return reviewAgain();note('Settings or panel changed. Review again before editing.');recheck();return;}
         if(ambiguous){note(details.get(index));button('Change study selection',showList);}
         const started=Date.now();
         note(caption);control.append(element('mark','',line));
         note('Visibility • switched off → enabled. The chart saves this change. Length, source, style and other studies stay unchanged. Confirm within 60 seconds.');
         button('Cancel visibility change',()=>{control.replaceChildren();note('Visibility change cancelled.');if(ambiguous)showList();else recheck();});
         button('Confirm showing '+label,()=>{
          control.replaceChildren();
          const live=guard(index),elapsed=Date.now()-started;
          if(!live||elapsed<0||elapsed>=60000){
           candidateAnswer=null;reply.replaceChildren();
           note('Approval expired or settings changed. No visibility change requested.');recheck();return;
          }
          candidateAnswer=null;reply.replaceChildren();
          beginGuidedChange();
          let verified=false;
          try{
           act.call(items,live.panel,'eye',index);
           const after=checklistChart(reader);
           const actual=same(after)&&after.adapter.pet===driver&&sourceStudies(after);
           verified=actual?.serial===expected&&actual.rows[index].visibility==='enabled'&&
            window.msChartItems===items&&items.act===act&&verifyList(actual.rows);
          }catch{}
          finishGuidedChange();
          if(!active()||editBox!==control||!output.contains(control))return;
          note(verified?label+' enabled at position '+(index+1)+'. Other study settings verified unchanged. The prior comparison is historical.':
           'Visibility change unverified. Inspect settings before retrying. No automatic retry or rollback.');
          recheck();
         });
        });
       }
      }
      // A Library preview never occupies the page's drawing approval slot.
      // Only an explicit button click can stage the same fixed recipe there.
      // An attachment receipt belongs to this quote. Never use a generic
      // drawing undo here: the most recent drawing might belong to another task.
      let recoverOverlay=null,receiptGroup=null;
      function keepOverlayReceipt(i,base,hit,settings,series,chart){
       const rule=rules[i],original=current[i].text,readingNo=sequence;
       const panel=snapshot.panel,marker=base.bars.at(-1-hit.age).time;
       const stamp=t=>new Date(t*1000).toISOString().replace('.000Z',' UTC').replace('T',' ');
       const group=element('div'),report=element('div');
       receiptGroup?.replaceChildren();receiptGroup=group;
       group.setAttribute('aria-live','polite');
       const say=t=>report.append(element('p','',t));
       const usable=()=>active()&&!busy&&box.contains(group);
       const control=(parent,label,fn)=>{
        const b=element('button','',label);b.type='button';
        b.onclick=()=>{if(usable()&&group.contains(b))fn();};
        parent.append(b);return b;
       };
       const before=()=>{
        report.replaceChildren();
        say('Overlay reading '+readingNo+' • '+snapshot.description+' • rule '+(i+1)+' • '+s.file+' • characters '+rule.start+'–'+(rule.start+rule.line.length-1));
        report.append(element('mark','',rule.line));
        say('Before • '+original);
        say('Static evidence only. Attachment visibility and feed freshness are unverified. No drawing changes.');
       };
       const recheck=()=>{
        before();
        const invalid='Evidence changed during comparison. Recheck when the panel is stable.';
        const verify=live=>same(live)&&live.panel.series===series&&live.panel.chart===chart&&live.panel.visible?.()!==false&&
         live.panel.sec()===base.sec&&live.data.replay===false&&usable();
        try{
         const live=checklistChart(reader);
         if(!verify(live)){
          say('Original panel, market, interval, price series or study list unavailable. Restore '+snapshot.description+' before comparing.');return;
         }
         const nowSettings=sourceStudies(live)?.key;
         if(!nowSettings){say('Chart settings unavailable. Reconnect the original chart before rechecking.');return;}
         const fresh=closedChecks([rule],live,null,marker),after=checklistChart(reader);
         if(!fresh||!verify(after)||sourceStudies(after)?.key!==nowSettings){say(invalid);return;}
         const sample=fresh.sample;
         if(!sample?.bars){say('After • '+fresh.results[0].text);return;}
         const raw=panel.bars(),bars=sample.bars;
         if(!Array.isArray(raw)||raw.length!==bars.length+1||raw.at(-1)?.time!==sample.tail||
            bars.some((b,j)=>raw[j]?.time!==b.time||raw[j].close!==b.close)){
          say('Display candles disagree with the raw series. Resolve the price source before using this overlay.');return;
         }
         if(!verify(checklistChart(reader))){say(invalid);return;}
         const old=new Map(base.bars.map(b=>[b.time,b.close])),times=new Set(bars.map(b=>b.time));
         const added=bars.filter(b=>!old.has(b.time)),lost=base.bars.filter(b=>!times.has(b.time));
         const edits=bars.filter(b=>old.has(b.time)&&old.get(b.time)!==b.close);
         const latest=base.bars.at(-1).time,newest=bars.at(-1).time;
         const advanced=added.filter(b=>b.time>latest).length;
         say('Last closed open • '+stamp(latest)+' → '+stamp(newest)+'. Newer closes • '+advanced+'. Other added timestamps • '+(added.length-advanced)+'. Removed timestamps • '+lost.length+'. Revised closes • '+edits.length+'.');
         const showChanges=(list,label,describe)=>{
          if(!list.length)return;
          const section=element('div');report.append(section);
          let offset=0;
          const page=()=>{
           section.replaceChildren();
           for(const b of list.slice(offset,offset+5))section.append(element('p','',describe(b)));
           if(offset>0)control(section,'Previous '+label,()=>{offset-=5;page();});
           if(offset+5<list.length)control(section,'More '+label,()=>{offset+=5;page();});
          };
          page();
         };
         showChanges(added,'added timestamps',b=>'Added • '+stamp(b.time)+' • close '+b.close+'.');
         showChanges(lost,'removed timestamps',b=>'No longer loaded • '+stamp(b.time)+' • close '+b.close+'.');
         showChanges(edits,'revised closes',b=>'Revised • '+stamp(b.time)+' • close '+old.get(b.time)+' → '+b.close+'.');
         if(newest<latest)say('History ends earlier than the overlay. Do not treat this as a newer reading.');
         if(base.bars[0].time!==bars[0].time)say('EMA warmup starts at a different time. Overlapping averages can change even with identical closes.');
         if(settings!==nowSettings){
          say('Saved study settings changed. This comparison still uses the quoted EMA periods on raw closes.');
          const rows=JSON.parse(settings),updated=JSON.parse(nowSettings);
          const describe=r=>r?.t==='ema'?'EMA '+(r.n||'unknown period')+' on '+(r.src||'unknown input')+' • '+r.visibility:'other study';
          rows.forEach((r,k)=>{
           const next=updated[k];
           if((r.t==='ema'||next?.t==='ema')&&JSON.stringify(r)!==JSON.stringify(next))
            say('Study slot '+(k+1)+' • '+describe(r)+' → '+describe(next)+'.');
          });
         }
         const result=fresh.results[0],last=result.events?.[0];
         say('After • '+result.text);
         if(!fresh.anchor)say('Original marker time is absent. Its crossing cannot be checked.');
         else if(!fresh.anchor.known)say('Original marker uncertain • '+fresh.anchor.text);
         else if(!fresh.anchor.pass)say('Original marker no longer crosses • '+fresh.anchor.text);
         else if(!fresh.anchor.events[0].strict)say('Original marker now touches an equality boundary. Overlay compatibility is unverified.');
         else{
          say('Original crossing still verified • '+fresh.anchor.events[0].evidence);
          if(result.known&&!result.pass)say('It has rolled outside the requested window. The earlier crossing was not erased.');
          if(last&&bars.at(-1-last.age).time>marker)say('A newer crossing supersedes the original in this window.');
         }
         if(!added.length&&!lost.length&&!edits.length&&base.tail===sample.tail&&settings===nowSettings&&
            fresh.anchor?.events?.[0]?.evidence===hit.evidence)say('Approved close inputs and original crossing unchanged. The forming price is excluded.');
         if(sample.tail!==base.tail)say('Following bar open • '+stamp(base.tail)+' → '+stamp(sample.tail)+'.');
         if(!fresh.overlay||!last?.strict)say('No compatible verified replacement in this reading.');
         else say('For a new overlay, inspect existing drawings first. A new reading and separate overlay approval are required.');
         control(report,'Review rules again',()=>{report.replaceChildren();preview();});
        }catch{say('Evidence unavailable. Restore the original panel and recheck.');}
       };
       recoverOverlay=question=>{
        if(!usable())return;
        if(question.includes('original'))before();else recheck();
        group.scrollIntoView?.({block:'nearest'});
       };
       control(group,'Show original overlay evidence',before);
       control(group,'Recheck overlay evidence',recheck);
       control(group,'Dismiss overlay review',()=>{group.replaceChildren();recoverOverlay=null;});
       group.append(report);box.append(group);
      }
      let revokeOverlay=null;
      function offerCrossOverlay(closed){
       const panel=snapshot.panel,series=panel?.series,api=window.AureumPetTasks;
       const world=typeof petWorld==='undefined'?null:petWorld;
       const revision=sequence,base=closed.overlay;
       let ticket=0;
       const area=element('div'),detail=element('div');
       const button=(parent,label,fn)=>{
        const b=element('button','',label);b.type='button';
        b.onclick=()=>{if(active()&&!busy&&output.contains(b)&&sequence===revision)return fn();};
        parent.append(b);
       };
       const note=text=>detail.append(element('p','',text));
       const stop=text=>detail.replaceChildren(element('p','',text));
       for(const [i,{spec,line,start}] of rules.entries()){
        const rule=spec.closed;
        if(!rule?.other)continue;
        const {n,other,op}=rule,hit=current[i].events?.[0],side=op.includes('above')?'up':'down';
        const unavailable=!hit?'No verified crossing to mark.':!hit.strict?'The overlay needs a prior opposite side. Equality or a near tie cannot verify this marker.':
         Math.max(n,other)>300?'Overlay periods must be 2–300.':snapshot.data.replay?'Replay excluded.':
         !base?'The overlay needs consecutive closed bars in its calculation window.':
         !api?.planContext||!api.run||!world||!series?.attachPrimitive||!series.detachPrimitive||!panel.bars?'Page drawing controls unavailable.':'';
        if(unavailable){area.append(element('p','','Rule '+(i+1)+' • '+unavailable));continue;}
        button(area,'Preview EMA overlay for rule '+(i+1),async()=>{
         const id=++ticket,started=Date.now(),attach=series.attachPrimitive,detach=series.detachPrimitive,chart=panel.chart;
         const plan=api.planContext,run=api.run,settings=sourceStudies(snapshot)?.key;
         const fresh=()=>id===ticket&&sequence===revision&&active()&&output.contains(detail)&&!busy&&
          Date.now()>=started&&Date.now()-started<30000;
         const verified=()=>{
          try{
           if(!fresh()||!settings||api!==window.AureumPetTasks||api.planContext!==plan||api.run!==run||
              world!==petWorld||panel.series!==series||series.attachPrimitive!==attach||series.detachPrimitive!==detach||
              !chart||panel.chart!==chart||panel.visible?.()===false||panel.replay()||panel.sec()!==base.sec)return false;
           const live=checklistChart(reader),state=world.chartState();
           if(!same(live)||sourceStudies(live)?.key!==settings||!state||state.ready===false||world.drawingChart(state)!==panel||
              ['market','frame','activeChart','layout'].some(k=>state[k]!==live.data[k]))return false;
           const sample=closedWindow(live),raw=panel.bars();
           return sample.tail===base.tail&&sample.bars?.length===base.bars.length&&raw?.length===base.bars.length+1&&
            raw.at(-1).time===base.tail&&base.bars.every((b,k)=>b.time===sample.bars[k].time&&b.close===sample.bars[k].close&&
             b.time===raw[k].time&&b.close===raw[k].close)&&fresh();
          }catch{return false;}
         };
         const stale='Panel, price series, settings or approval changed. Preview a fresh reading.';
         detail.replaceChildren();
         if(!verified())return stop(stale);
         const command='preview overlay of EMA '+n+' vs EMA '+other+' on close and mark '+side+' crosses';
         const steps=(q,env)=>{
          const list=api.planContext(q,env);
          if(list?.length!==1||list[0].do!=='chartDrawing'||list[0].kind!=='spreadTurn')throw Error();
          return list;
         };
         const shadow={chartState:()=>world.chartState(),drawingChart:x=>world.drawingChart(x),now:()=>world.now()};
         let preview;
         try{preview=await api.run(steps(command,shadow),shadow);}catch{}
         if(id!==ticket)return;
         if(!verified())return stop(stale);
         const formula='EMA '+n+' minus EMA '+other+' on close';
         if(!preview?.ok||!preview.text.includes(formula+'. '+Math.min(base.bars.length,600)+' closed candles')||
            !preview.text.includes('Latest '+side+' • prior non-equal '+hit.before+hit.priorPair)||
            !preview.text.includes('Cross '+hit.opened+hit.currentPair)){
          return stop('Overlay cannot verify the same EMA settings, prior bar and crossing time. No drawing requested.');
         }
         note('Rule '+(i+1)+' • '+s.file+' • characters '+start+'–'+(start+line.length-1));
         detail.append(element('mark','',line));note(hit.evidence);
         if(base.bars.length>600)note('The overlay uses the latest 600 closes. The prior and crossing values agree at displayed precision. Earlier points can differ from the full-history calculation.');
         note(preview.text.split(' Say “approve drawing”')[0]);
         note('One static overlay on '+snapshot.description+'. All displayed '+side+' crosses use the last opposite side. Other quoted conditions are excluded. No saved indicator changes. Confirm within 30 seconds.');
         button(detail,'Cancel EMA overlay',()=>{ticket++;stop('Overlay cancelled.');});
         button(detail,'Confirm EMA overlay',async()=>{
          detail.replaceChildren();
          if(!verified())return stop(stale);
          let applied;
          try{
           // The page creates its private drawing receipt synchronously.
           // Bind both actions to that exact receipt before yielding.
           const pending=api.run(steps(command,world),world);
           const approve=api.planContext('approve drawing',world),cancel=api.planContext('cancel overlay',world);
           const staged=await pending;
           if(!staged?.ok)return stop('Page declined the preview. Check existing overlays and pending drawings.');
           if(![approve,cancel].every(a=>a?.length===1&&a[0].do==='chartDrawing'&&a[0].kind==='spreadTurn'))return stop(stale);
           if(!verified()||staged.text!==preview.text){
            await api.run(cancel,world);return stop(stale);
           }
           applied=await api.run(approve,world);
          }catch{}
          if(id!==ticket)return;
          if(!applied?.ok)return stop('Overlay not verified. Check the panel and review again.');
          area.replaceChildren();
          keepOverlayReceipt(i,base,hit,settings,series,chart);
          stop(verified()?'Added '+formula+' to '+snapshot.description+'. Say “Undo Saturn drawing” to remove the latest drawing.':
           'Page reported attachment but the chart changed. Inspect the panel before retrying.');
         });
        });
       }
       if(area.children.length){output.append(area,detail);revokeOverlay=()=>{ticket++;detail.replaceChildren();};}
      }
      function offerMissing(settings,only=null){
       const missing=current.flatMap((r,i)=>r.missing&&(only===null||only===i)?[rules[i].spec.study]:[]);
       if(!missing.length||!settings)return;
       const {t,n,src}=missing[0],driver=snapshot.adapter.pet;
       const apply=driver?.do;
       const canAdd=()=>{
        try{return typeof apply==='function'&&driver.do===apply&&driver.can('ind')===true;}
        catch{return false;}
       };
       if(missing.length!==1||!n||src&&src!=='close'||snapshot.data.layout!==1||snapshot.data.replay!==false||
          settings.rows.length>=8||!canAdd()){
        output.append(element('p','','Manual settings review needed. Adding requires one absent built-in, an explicit length, default source, a single live panel and an available slot.'));
        return;
       }
       const label=t.toUpperCase()+' '+n,box=element('div');editBox=box;
       output.append(box);
       const draw=(name,fn)=>{
        const button=element('button','',name);button.type='button';
        button.onclick=()=>{if(active()&&box.contains(button)&&!busy)return fn();};box.append(button);
       };
       draw('Preview adding '+label,()=>{
        const start=Date.now();
        box.replaceChildren(element('p','','Add '+label+(t==='atr'?'':' on close')+' to '+snapshot.description+' using chart settings. The chart saves this change. No existing indicator will be removed. Confirm within 60 seconds.'));
        draw('Cancel indicator change',()=>box.replaceChildren(element('p','','No change requested.')));
        draw('Confirm adding '+label,async()=>{
         box.replaceChildren();
         const note=text=>{if(active()&&output.contains(box))box.replaceChildren(element('p','',text));};
         const valid=()=>active()&&output.contains(box)&&!busy&&Date.now()>=start&&Date.now()-start<60000;
         const live=checklistChart(reader);
         if(!same(live)||live.adapter.pet!==driver||!canAdd()||sourceStudies(live)?.key!==settings.key||
            !same(checklistChart(reader))||live.adapter.pet!==driver||driver.do!==apply||!valid()){
          note('Chart, settings or approval changed. Review again.');return;
         }
         beginGuidedChange();
         note('Checking the settings change…');
         try{
          await apply.call(driver,{do:'ind',list:[{t,n}]},{factory:true});
          if(!active()||editBox!==box)return;
          const after=checklistChart(reader);
          const rows=after&&after.panel===live.panel&&after.adapter===live.adapter&&after.adapter.pet===driver&&after.url===live.url&&
           after.data.layout===1&&after.data.activeChart===1&&after.data.market===live.data.market&&
           after.data.frame===live.data.frame&&after.data.replay===false&&sourceStudies(after)?.rows;
          const added=rows&&rows.at(-1);
          if(added&&rows.length===settings.rows.length+1&&JSON.stringify(rows.slice(0,-1))===settings.key&&
           added.t===t&&added.n===n&&added.visibility==='enabled'&&!added.higher&&(t==='atr'||added.src==='close')){
           note(label+' verified in saved chart settings. The earlier comparison is historical. Preview the quote again to refresh.');return;
          }
         }catch{}finally{finishGuidedChange();}
         note('Could not verify the change. Inspect chart settings before retrying.');
        });
       });
      }
      reading.followup.ruleReview={box,answer,closedOnly,depth,ordered};
      function preview(){
       if(editing)return;
       revokeOverlay?.();
       clearEdit();
       if(guide){
        guide.replaceChildren();
        // A confirmed addition changes the indicator names included in pageTarget.
        // Rebind only that list, and only in a fresh, separate review.
        const fresh=checklistChart(reader);
        const scope=x=>JSON.stringify([pageTarget({...x.data,indicators:[]}),x.data.reportMarket,x.data.replay]);
        if(!active()||!fresh||fresh.panel!==snapshot.panel||fresh.adapter!==snapshot.adapter||
           fresh.reader!==snapshot.reader||fresh.url!==snapshot.url||scope(fresh)!==scope(snapshot)){
         controls.replaceChildren(element('p','','Panel or connection changed. Restore the reviewed chart or select a new quote.'));
         if(active())guideButton('Review indicator recheck',preview);
         return;
        }
        snapshot=fresh;
        guide.append(element('p','','Recheck all '+studyIds.length+' indicator requirements on '+snapshot.description+
         '. Also refresh '+(rules.length-studyIds.length)+' other reviewed conditions. No settings change.'));
       }
       controls.replaceChildren();
       const run=element('button','',current?'Approve new reading':ordered?'Check reviewed sequence':'Compare reviewed rules'),cancel=element('button','','Cancel rule comparison');
       run.type=cancel.type='button';
       if(current)controls.append(element('p','','Compare the same '+rules.length+' quoted rules on '+snapshot.description+' with reading '+sequence+'. Approve within 60 seconds.'));
       controls.append(run,cancel);
       const started=Date.now();
       const stop=()=>{
        controls.replaceChildren(element('p','','Approval expired or chart changed. No results shown for this attempt. Preview the selected rules again.'));
        if(guide&&active())guideButton('Review indicator recheck',preview);
       };
       cancel.onclick=()=>{if(active()&&controls.contains(cancel)){
        controls.replaceChildren(element('p','','Comparison cancelled.'));
        if(guide)guideButton('Review indicator recheck',preview);
       }};
       run.onclick=()=>{
        if(!controls.contains(run))return;
        controls.replaceChildren();
        const valid=()=>active()&&!busy&&!controls.children.length&&Date.now()>=started&&Date.now()-started<60000;
        if(!valid())return stop();
        const live=checklistChart(reader);
        if(!valid()||!same(live))return stop();
        let report=null;
        if(reader.command)try{report=chartReport(reader.command);}catch{}
        if(!valid())return stop();
        const after=checklistChart(reader);
        if(!valid()||!same(after)||live.data.windowKey!==after.data.windowKey)return stop();
        const studies=rules.some(r=>r.spec.study);
        const settings=studies?sourceStudies(after):null;
        if(studies&&(!same(checklistChart(reader))||!valid()))return stop();
        const closed=closedOnly?closedChecks(rules,after,depth):null;
        if(closedOnly&&(!closed||!valid()||!same(checklistChart(reader))||!valid()))return stop();
        previous=current;crossCursor=null;sequence++;
        current=closedOnly?closed.results:rules.map(({spec})=>spec.study?checkSourceStudy(spec,after,settings):compareChartValue(spec,live.data,report??null));
        output.replaceChildren();reply.replaceChildren();
        if(closedOnly)output.append(element('p','',closed.evidence));
        if(depth){
         timeline=closed.timeline;position=0;
         if(ordered){attemptIndex=0;recordedAt=Date.now();orderedAnswer('latest');}
         else jointAnswer('latest joint match');
         return;
        }
        const met=current.filter(r=>r.pass).length,missed=current.filter(r=>known(r)&&!r.pass).length;
        for(const [i,r] of current.entries())output.append(element('p','','Rule '+(i+1)+' • character '+rules[i].start+' • '+r.text));
        output.append(element('p','','Met • '+met+'. Not met • '+missed+'. Uncertain • '+(rules.length-met-missed)+'. Unsupported lines • '+gaps+'. Local snapshot only.'),
         element('small','','Ask “Which rule was closest?”, “What remains unknown?” or “Preview a new reading”.'));
        if(closedOnly&&rules.some(r=>r.spec.closed.cross))output.append(element('small','','Ask “When did rule '+(rules.findIndex(r=>r.spec.closed.cross)+1)+' cross?”, “Previous crossing” or “Did it cross on the latest bar?”'));
        if(closedOnly)offerCrossOverlay(closed);
        if(studyIds.length>1)studyGuide(settings);
        else if(studies){offerCorrection(settings);offerMissing(settings);}
        if(previous)changes();
       };
      }
      preview();
      box.scrollIntoView?.({block:'nearest'});
      return 'Review the selected rules in private results.';
     }
     function compareChartValue(spec,data,coverageReport){
      const {kind,op,limit,unit}=spec.criterion;
      const uncertain=reason=>({pass:false,text:'Uncertain • '+reason+' No verdict or checklist change.'});
      if(data.ready!==true)return uncertain('The active chart has not confirmed readiness.');
      let actual,evidence,comparisonLimit=limit,comparisonUnit=unit;
      if(kind==='candle coverage'){
       const report=coverageReport===undefined?chartReport(spec.command):coverageReport;
       const m=typeof report==='string'&&/^(?:loaded |(?:candle )?coverage: )?(0|[1-9]\d{0,7}) (?:bars?|candles?)(?: loaded)?\.?$/i.exec(report.trim());
       const loaded=typeof report==='string'&&/^([^:\r\n]{1,100}) · ([a-z0-9]+): ([1-9]\d{0,7}) candles (loaded in this chart|available up to the replay cursor) · \d{4}-\d\d-\d\d \d\d:\d\d UTC to \d{4}-\d\d-\d\d \d\d:\d\d UTC\. This is the loaded window, not a check of feed completeness\.$/i.exec(report.trim());
       if(loaded&&loaded[1]===data.reportMarket&&loaded[2]===data.frame&&Number(loaded[3])===data.loadedBars&&
          (data.replay===undefined||data.replay===loaded[4].startsWith('available'))){
        actual=loaded[3];evidence='Local candle report • '+actual+' candles '+loaded[4]+'. Feed completeness unverified.';
       }else{
        if(!m||data.loadedBars!=null&&data.loadedBars!==Number(m[1]))return uncertain('The candle report needs one clearly labeled bar count.');
        actual=m[1];evidence='Local candle report • '+report.trim();
       }
      }else if(kind==='interval'){
       const m=/^([1-9]\d{0,4}) *(m|min|minute|minutes|h|hr|hour|hours)$/.exec(data.frame);
       if(!m)return uncertain('The interval needs an unambiguous minute or hour label.');
       const minutes=Number(m[1])*(m[2].startsWith('h')?60:1);
       actual=String(minutes);
       comparisonUnit='minutes';
       comparisonLimit=String(Number(limit)*(/^hour/i.test(unit)?60:1));
       evidence='Active chart interval • '+data.frame+' ('+minutes+' minutes).';
      }else{
       // No extraction from arbitrary commentary, multi-value strings or
       // symbols such as "$" that don't uniquely identify a currency.
       const quote=data.quote||'';
       const m=kind==='price'?
        /^(?:Displayed(?: price)?|Last price|Price):? ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?) (USD|EUR|GBP)$/.exec(quote):
        /^Daily change:? ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?) *(%)$/.exec(quote);
       if(!m)return uncertain('No single labeled '+kind+' with an explicit unit is available.');
       if(m[2]!==unit)return uncertain('The display uses '+m[2]+' and the step uses '+unit+'. No conversion assumed.');
       actual=m[1];evidence='Local chart display • '+quote+'. Display snapshot only. Quote age unverified.';
      }
      // Integer ticks avoid rounding across a boundary. Both operands are
      // bounded to eight integer places and four fractional places.
      const decimals=v=>v.split('.')[1]?.length||0;
      const precision=Math.max(decimals(actual),decimals(limit));
      const ticks=v=>Number(v.replace('−','-').replace('.',''))*10**(precision-decimals(v));
      const delta=ticks(actual)-ticks(comparisonLimit);
      const inclusive=['at least','at most','equal to'].includes(op);
      const met=delta===0?inclusive:op==='equal to'?false:['above','greater than','at least'].includes(op)?delta>0:delta<0;
      const relation=delta===0?'equals':delta<0?'is below':'is above';
      return {pass:met,measure:{actual,limit:comparisonLimit,unit:comparisonUnit,delta,precision},text:evidence+' '+actual+' '+comparisonUnit+' '+relation+' '+comparisonLimit+' '+comparisonUnit+'. “'+op+'” '+(inclusive?'includes':'excludes')+' equality. Criterion '+(met?'met':'not met')+'.'};
     }
     function checklistAnalysis(text){
      const line=text.trim().replace(/[ \t]+/g,' ');
      const criterion=chartCriterion(line);
      if(criterion)return criterion;
      if(/^(?:check|inspect|show|review) (?:the )?(?:chart )?(?:candle coverage|data coverage|candles)\.?$/i.test(line))
       return {title:'Chart candle coverage',command:'Show chart data coverage'};
      if(/^(?:show|review|summarize) (?:the )?(?:last|latest) chart backtest(?: report)?\.?$/i.test(line))
       return {title:'Existing chart backtest report',command:'Show latest chart backtest'};
      if(/^(?:show|list|check) (?:the )?(?:visible )?chart indicators\.?$/i.test(line))
       return {title:'Visible indicator names',indicators:true};
      const range=/^calculate (?:the )?range (?:from )?high ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?) and low ([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?)\.?$/i.exec(line);
      if(!range)return null;
      const values=range.slice(1);
      const digits=Math.max(...values.map(v=>v.split('.')[1]?.length||0));
      const [hi,lo]=values.map(v=>Number(v.replace('−','-').replace('.',''))*10**(digits-(v.split('.')[1]?.length||0)));
      if(hi<lo)return {error:'The quoted high is below the low. Check the source values.'};
      return {title:'Local range and midpoint',description:'High '+values[0]+' and low '+values[1]+'. Same units assumed. No chart connection needed.',
       calculate:()=>{
        const scale=10**digits;
        return 'Range (high minus low) • '+((hi-lo)/scale).toFixed(digits)+'. Midpoint (high plus low, divided by two) • '+((hi+lo)/(2*scale)).toFixed(digits+1)+'.';
       }};
     }
     function checklistChart(spec){
      try{
       if(typeof chartPage==='undefined'||!chartPage||typeof window==='undefined')return null;
       const adapter=window.AureumPageCompanion;
       if(!adapter||typeof adapter.context!=='function'||spec.command&&typeof adapter.readReport!=='function')return null;
       const reader=spec.command?adapter.readReport:null;
       const data=context(false);
       if(window.AureumPageCompanion!==adapter||reader&&reader!==adapter.readReport)return null;
       // X Charts signals a missing cell with ready:false. Its loaded context
       // omits the flag. Verify that panel against the registered chart instead.
       let panel=null;
       if(data.ready===true&&data.activeChart&&Array.isArray(window.msCharts?.list)){
        const registered=window.msCharts.list.filter(c=>c.id==='cp'+(data.activeChart-1));
        if(registered.length!==1)return null;
        panel=registered[0];
       }
       if(data.ready===undefined&&data.page==='X Charts'&&data.layout&&data.activeChart&&
          data.capabilities?.includes('chartResearchReport: candles or backtest')){
        const matches=window.msCharts?.list?.filter(c=>c.id==='cp'+(data.activeChart-1));
        if(matches?.length!==1)return null;
        panel=matches[0];
        if(panel.market()!==data.market||panel.interval()!==data.frame)return null;
        const bars=panel.smartBars(),last=bars?.at(-1);
        if(!Array.isArray(bars)||!Number.isFinite(last?.time)||!Number.isFinite(last?.close))return null;
        // The chart reader prints the display label, while context returns the market key.
        data.reportMarket=window.CPC?.labelOf?.(data.market)||data.market;
        if(typeof panel.replay==='function'){
         data.replay=panel.replay();
         if(typeof data.replay!=='boolean')return null;
        }
        data.ready=true;data.loadedBars=bars.length;data.windowKey=JSON.stringify([bars.length,bars[0]?.time,last.time]);
       }
       if(data.ready!==true||!data.market||!data.frame||data.layout>1&&!data.activeChart||
        data.layout&&data.activeChart>data.layout)return null;
       const description=data.market+' • '+data.frame+(data.activeChart?' • panel '+data.activeChart:'')+(data.replay?' • replay':'');
       const target=JSON.stringify([pageTarget(data),data.reportMarket,data.replay]);
       return {adapter,reader,panel,target,description,data,url:location.href};
      }catch{return null;}
     }
     function checklistReading(spec,data){
      if(spec.calculate)return {text:spec.calculate(),pass:true};
      if(spec.criterion)return compareChartValue(spec,data);
      if(spec.indicators){
       const names=data.indicators;
       return {pass:Array.isArray(names),text:!Array.isArray(names)?'Indicator details unavailable.':names.length?'Listed indicators • '+names.join(', ')+'.':'No indicators listed.'};
      }
      const text=chartReport(spec.command);
      // The page reader returns human-readable status messages as well as reports.
      // A missing report cannot satisfy a prerequisite for a later check.
      const missing=/\b(?:no (?:matching )?(?:completed )?(?:chart )?(?:backtest|candles?|bars?|report|data)\b|(?:candle coverage|backtest|report|chart data) (?:is )?unavailable\b|still loading\b)/i;
      return {text,pass:typeof text==='string'&&!!text.trim()&&!missing.test(text)};
     }
     function checklistPlan(s,steps,marks){
      const graph=checklistGraph(s,steps,false),specs=new Map(),order=new Map(),omitted=[];
      for(const row of steps){
       const node=graph.get(row.number);
       const line=s.excerpt.slice(row.body,row.end).trim();
       // Strip only one complete, graph-verified prerequisite prefix.
       const body=node.required.size?line.replace(/^(?:requires?|needs?|depends on) steps? \d{1,3}(?:\s*(?:,\s*(?:and\s+)?|and\s+)(?:step )?\d{1,3})*[.;]\s+/i,''):line;
       specs.set(row.number,checklistAnalysis(body));
      }
      for(const row of steps){
       const id=row.number,mark=marks.get(row.key);
       const skip=why=>omitted.push('Step '+id+' omitted • '+why);
       if(mark){skip('marked '+mark);continue;}
       const route=stepRoute(graph,marks,id);
       if(!route.complete){skip(route.issues[0]);continue;}
       const unsupported=route.order.find(n=>!specs.get(n)||specs.get(n).error);
       if(unsupported){
        skip((unsupported===id?'':'needs step '+unsupported+' • ')+(specs.get(unsupported)?.error||'unsupported instruction'));continue;
       }
       for(const n of route.order)order.set(n,{id:n,spec:specs.get(n),needs:[...graph.get(n).required],row:graph.get(n).step});
      }
      return {items:[...order.values()],omitted};
     }
     function quotedChecklist(s,steps,progress,request,focus,left,add,note){
      const {marks,history}=progress;
      const status=step=>marks.get(step.key)||'unfinished';
      const at=number=>steps.find(step=>step.number===number);
      const stuck=steps.filter(row=>status(row)==='blocked');
      const graph=stuck.length?checklistGraph(s,steps,false):null;
      const routes=new Map();
      if(graph)for(const row of left)routes.set(row.number,stepRoute(graph,marks,row.number));
      const canStart=row=>routes.get(row.number)?.ready.includes(row.number);
      const after=step=>{
       const i=steps.indexOf(step);
       return steps.slice(i+1).concat(steps.slice(0,i)).find(row=>!marks.has(row.key));
      };
      let current=focus||at(request.target)||at(progress.bookmark)||left[0]||steps[0];
      if(request.check==='resume'&&graph)current=left.find(canStart)||stuck[0];
      if(request.advance&&focus)current=graph?left.find(canStart)||stuck[0]:after(focus)||focus;
      const i=steps.indexOf(current),next=after(current);
      progress.bookmark=current.number;
      progress.panel=true;
      stepCursor={number:current.number,whole:false};
      const heading=element('strong','','Quoted checklist • entry '+(i+1)+' of '+steps.length+' • '+status(current));
      heading.tabIndex=-1;heading.setAttribute('aria-live','polite');
      evidence.append(heading);
      add('Step '+current.number,current.start,current.end);
      note('Your marks record personal progress only. Numbering does not verify readiness.');
      const controls=element('div');
      evidence.append(controls);
      function usable(node){
       if(!canNavigate()||!reading.contains(evidence)||!evidence.contains(node))return false;
       const age=Date.now()-openedAt;
       if(age<0||age>=300000){
        evidence.replaceChildren(element('p','','Open fresh private Library results to continue.'));return false;
       }
       return true;
      }
      function go(check='panel',target=current.number,advance=false,reason=null){
       reading.followup({action:'explain',detail:'steps',scope:'quote',panel:true,check,target,advance,reason});
      }
      function button(label,fn){
       const b=element('button','',label);b.type='button';
       b.onclick=()=>{if(usable(b))fn();};controls.append(b);
      }
      const analysis=element('div');
      analysis.setAttribute('aria-live','polite');
      evidence.append(analysis);
      checklistReportPanel=analysis;
      button('Preview checklist plan',()=>{
       analysis.replaceChildren();
       const view=element('div');
       analysis.append(view);
       const say=t=>view.append(element('p','',t));
       let reviewButton=null;
       const action=(name,handler,parent)=>{
        const b=element('button','',name);b.type='button';
        b.onclick=()=>{if(usable(b))handler();};parent.append(b);
        if(name==='Review remaining checks')reviewButton=b;
       };
       const {items,omitted}=checklistPlan(s,steps,marks);
       say('Read-only plan for this quote • '+items.length+' checks. Explicit prerequisites run first. Personal marks stay unchanged.');
       for(const line of omitted)say(line);
       if(!items.length){say('No eligible checks. Review the omitted steps.');return;}
       const chart=items.find(x=>x.spec.command)||items.find(x=>!x.spec.calculate);
       const snapshot=chart&&checklistChart(chart.spec);
       if(!usable(view))return;
       const same=live=>!chart||live&&live.panel===snapshot.panel&&live.adapter===snapshot.adapter&&live.reader===snapshot.reader&&live.target===snapshot.target&&live.url===snapshot.url;
       const pending=new Set(items.map(x=>x.id)),saved=new Map();
       const ids=set=>[...set].join(', ')||'none';
       const checkHint=spec=>({
        'price':'Check the single displayed price and currency.',
        'daily change':'Check the labeled daily percentage and sign.',
        'interval':'Verify the active interval in minutes or hours.',
        'candle coverage':'Verify the loaded bar count and replay position.'
       })[spec.criterion?.kind]||(spec.indicators?'Verify the visible indicator list.':
        spec.calculate?'Verify the quoted high and low.':spec.command==='Show latest chart backtest'?
        'Check that a previous backtest report is available.':'Verify the loaded candle report.');
       const observations=new Map();
       let focusId=null;
       const answerBox=element('div');
       answerBox.setAttribute('aria-live','polite');
       analysis.append(answerBox);
       say('Ask privately “Why did step 1 fail?”, “What still depends on it?” or “Summarize my approved checks”');
       function record(id,result){
        observations.set(id,result);focusId=id;
        answerBox.replaceChildren();
       }
       function summarizeChecks(question,tell,cite){
        const pair=/^compare (?:the )?(?:approved )?(?:checks|check results|results for steps|results of steps|check|step) #?(\d+) (?:and|with|vs) (?:(?:step|check) )?#?(\d+)$/.exec(question);
        if(/\d/.test(question)&&!pair){tell('Choose two numbered checks, for example “Compare checks 1 and 2”.');return;}
        const chosen=pair?pair.slice(1).map(Number):null;
        if(chosen&&(chosen[0]===chosen[1]||chosen.some(n=>!items.some(x=>x.id===n)))){
         tell('Choose two different checks from this plan. Available steps • '+ids(items.map(x=>x.id))+'.');return;
        }
        const rows=items.filter(x=>!chosen||chosen.includes(x.id));
        const state=id=>{
         const r=observations.get(id);
         if(!r)return 'Not checked';
         if(r.stop)return 'Stopped without verdict';
         if(!r.pass)return r.measure?'Criterion failed':'Missing evidence';
         if(!saved.has(id))return 'Historical only';
         return r.measure?'Criterion passed':'Result returned';
        };
        const verified=rows.filter(x=>saved.has(x.id)||state(x.id)==='Criterion failed');
        const blocked=x=>x.needs.filter(n=>pending.has(n));
        const waiting=rows.filter(x=>pending.has(x.id)&&blocked(x).length);
        const issues=items.filter(x=>pending.has(x.id)&&observations.has(x.id)&&!blocked(x).length);
        const paths=issues.map(root=>{
         const chain=new Map([[root.id,[root.id]]]);
         for(const item of items){
          if(!pending.has(item.id))continue;
          const n=item.needs.find(n=>chain.has(n));
          if(n)chain.set(item.id,[...chain.get(n),item.id]);
         }
         const targets=rows.filter(x=>x.id!==root.id&&chain.has(x.id));
         return {root,chain,targets};
        }).filter(x=>x.targets.length||rows.includes(x.root)).sort((a,b)=>b.targets.length-a.targets.length);
        const ready=rows.filter(x=>pending.has(x.id)&&!observations.has(x.id)&&!blocked(x).length);
        tell('Private check summary • '+s.file+' • quote characters '+(s.offset+s.start)+'–'+(s.offset+s.end-1)+
         (snapshot?' • '+snapshot.description:'')+'. Recorded observations only. No refresh or personal marks changed.');
        if(!observations.size){tell('No recorded checks yet. A preview alone supplies no evidence.');return;}
        tell((verified.length===rows.length?'Complete':verified.length?'Partial':'No conclusive')+' evidence • '+verified.length+' of '+rows.length+
         (chosen?' selected checks.':' planned checks.')+' Unresolved • '+ids(rows.filter(x=>pending.has(x.id)).map(x=>x.id))+'.');
        const count=label=>rows.filter(x=>state(x.id)===label).length;
        tell('Criteria passed • '+count('Criterion passed')+'. Failed • '+count('Criterion failed')+
         '. Other results • '+count('Result returned')+'. Missing evidence • '+count('Missing evidence')+
         '. Stopped without verdict • '+count('Stopped without verdict')+'. Historical • '+count('Historical only')+
         '. Not checked • '+count('Not checked')+'.');
        const cited=new Set();
        function show(x){
         if(cited.has(x.id))return;
         cited.add(x.id);
         const r=observations.get(x.id);
         tell('Step '+x.id+' • '+state(x.id)+'.');
         cite(x.row);
         if(r?.stop)tell(r.stop);
         else if(r&&state(x.id)!=='Historical only'){
          if(x.spec.command&&!x.spec.criterion&&r.pass)tell(x.spec.title+' was read. No numeric verdict.');
          else tell(r.text);
         }
         if(blocked(x).length&&pending.has(x.id))tell('Pending prerequisites • '+ids(blocked(x))+'.');
        }
        if(paths.length){
         const top=paths[0],ties=paths.filter(p=>p.targets.length===top.targets.length);
         tell(ties.length>1?'Equal impact • steps '+ids(ties.map(x=>x.root.id))+'. Listed in plan order.':
          'Review step '+top.root.id+' first. '+top.targets.length+' other checks in this summary depend on it.');
         for(const {root,chain,targets} of paths){
          show(root);
          tell(observations.get(root.id).stop?'Verify the reviewed chart and connection before a fresh preview.':checkHint(root.spec));
          for(const target of targets)tell('Waiting path • '+chain.get(target.id).join(' → ')+'.');
         }
        }
        if(waiting.length)tell('Waiting on prerequisites • '+ids(waiting.map(x=>x.id))+'. Shared dependents counted once.');
        if(ready.length)tell('Untried with no pending prerequisite • '+ids(ready.map(x=>x.id))+'.');
        const filter=chosen?null:/^which (?:checks|steps) (?:passed|failed|are waiting|are blocked|are missing evidence)$/.exec(question);
        const include=x=>!filter||(question.endsWith('passed')?state(x.id)==='Criterion passed':
         question.endsWith('failed')?state(x.id)==='Criterion failed':/(?:waiting|blocked)$/.test(question)?waiting.includes(x):
         ['Missing evidence','Stopped without verdict','Historical only'].includes(state(x.id)));
        const matches=rows.filter(include);
        if(filter)tell('Matching checks • '+ids(matches.map(x=>x.id))+'.');
        for(const x of matches)show(x);
        if(chosen){
         const [a,b]=rows.map(x=>observations.get(x.id)?.measure);
         if(!a||!b||verified.length<2)tell('Two current numeric verdicts are unavailable.');
         else if(a.unit!==b.unit||rows[0].spec.criterion.kind!==rows[1].spec.criterion.kind)tell('Different units or measurements. No combined numeric comparison.');
         else tell('Same measurement in '+a.unit+'. Each verdict uses its own threshold and observation time.');
        }else if(omitted.length){
         tell('Outside the evidence count • '+omitted.length+' omitted steps.');
         for(const reason of omitted)tell(reason);
        }
        if(!pending.size)tell('All planned checks returned results. Checklist completion is still manual.');
        else if(reviewButton&&view.contains(reviewButton))tell('Next • Review remaining checks. A new approval is required.');
        else tell('Next • Inspect the current preview or preview the checklist plan again. No checks ran from this question.');
       }
       function markPriorChart(){
        for(const {id,spec} of items){
         const obs=observations.get(id);
         if(!spec.calculate&&obs?.text)obs.historical=true;
        }
        answerBox.replaceChildren();
       }
       // Inspect the last approved observations only. Never fetch replacement
       // evidence, replay a report or pass document text to the chat router.
       reading.followup.resultView={view,revoke(){
        observations.clear();
        if(analysis.contains(view))analysis.replaceChildren();
        if(reading.followup?.resultView?.view===view)reading.followup.resultView=null;
       },answer(question,summary){
        if(!usable(view)||!reading.contains(answerBox)){
         this.revoke();return 'Open fresh private Library results to continue.';
        }
        answerBox.replaceChildren();
        const tell=t=>answerBox.append(element('p','',t));
        const cite=row=>{
         tell(s.file+' • characters '+(s.offset+row.start)+'–'+(s.offset+row.end-1));
         answerBox.append(element('mark','',s.excerpt.slice(row.start,row.end)));
        };
        if(summary){summarizeChecks(question,tell,cite);return;}
        const labels=[...question.matchAll(/\b(?:steps?|prerequisite|check) #?(\d+)\b/g)];
        if(labels.length>1||/\b(?:and|or|vs) #?\d+\b/.test(question)){
         tell('Ask about one numbered check at a time.');return;
        }
        let id=labels.length?Number(labels[0][1]):focusId;
        const stops=items.filter(x=>pending.has(x.id)&&observations.has(x.id));
        if(!labels.length&&/\b(?:failed|failure|stopped|prerequisite|recheck|check next)\b/.test(question)){
         if(stops.length>1){tell('Several checks stopped. Specify step '+stops.map(x=>x.id).join(' or ')+'.');return;}
         if(stops.length)id=stops[0].id;
        }
        if(id==null){tell('No approved result yet. Review the plan before running any checks.');return;}
        const item=items.find(x=>x.id===id);
        if(!item){
         const row=at(id);
         if(row){cite(row);tell(omitted.find(line=>line.startsWith('Step '+id+' '))||'Outside this plan.');}
         else tell('Step '+id+' is outside the selected quote.');
         return;
        }
        focusId=id;
        const {row,spec}=item,obs=observations.get(id);
        tell('Recorded plan • step '+id+(spec.calculate?' • local calculation':' • '+(snapshot?.description||'no ready chart'))+'. No live refresh or checklist change.');
        cite(row);
        const stale=obs?.pass&&!saved.has(id);
        if(stale)tell('Historical only. Earlier evidence was invalidated. This check is pending again.');
        else if(obs?.historical)tell('Historical only. The chart or evidence changed after this observation.');
        if(!obs)tell('No recorded result for this step. It has not failed.');
        else if(obs.stop)tell('No verdict. '+obs.stop);
        else{
         tell(obs.measure?(obs.pass?'Criterion passed.':'Criterion failed.'):obs.pass?'Result returned.':'Evidence unavailable. No verdict.');
         tell(obs.text);
         if(obs.measure){
          const {actual,limit,unit,delta,precision}=obs.measure;
          const gap=(Math.abs(delta)/10**precision).toFixed(precision);
          tell('Actual '+actual+' '+unit+' • required '+spec.criterion.op+' '+limit+' '+unit+'. '+
           (delta?'Difference • '+gap+' '+unit+(delta<0?' below':' above')+' the boundary.':
            obs.pass?'Equality satisfies this condition.':'Equality does not satisfy this strict condition.'));
         }else if(/\b(?:amount|actual|gap|far|difference|threshold)\b/.test(question))tell('No verified numeric difference is available.');
        }
        const waiting=item.needs.filter(n=>pending.has(n));
        if(waiting.length){
         tell('Waiting for steps '+ids(waiting)+'.');
         for(const n of waiting){
          cite(at(n));
          const reason=observations.get(n);
          tell(reason?.stop||(!reason?'No result yet.':reason.pass?'Earlier evidence needs review.':reason.text));
         }
        }else if(!obs)tell('No pending prerequisite in this plan. The run may have stopped elsewhere.');
        if(/\b(?:depends?|dependent|waiting|blocked|blocks?|affected|still needs?|relies|downstream)\b/.test(question)){
         const paths=new Map([[id,[id]]]);
         for(const entry of items){
          const parent=entry.needs.find(n=>paths.has(n));
          if(!parent)continue;
          const path=[...paths.get(parent),entry.id];paths.set(entry.id,path);
          if(!pending.has(entry.id))continue;
          tell((pending.has(id)?'Must wait • ':'Prerequisite already satisfied • ')+path.join(' → '));
          cite(entry.row);
         }
         if(![...paths.keys()].some(n=>n!==id&&pending.has(n)))tell('No remaining checks depend on this step.');
        }
        if(pending.has(id)||/\b(?:next|recheck|verify)\b/.test(question)){
         if(waiting.length)tell('Review the waiting prerequisites first.');
         else if(obs?.stop)tell(obs.stop==='No local result.'?checkHint(spec):'Verify the reviewed chart and connection, then preview again.');
         else if(pending.has(id))tell(checkHint(spec));
         if(!pending.size)tell('No pending checks. Personal completion remains manual.');
         else tell('Pending checks • '+ids(pending)+'. Review and approve separately to run checks.');
        }
       }};
       // The reviewed list is already in prerequisite order. Carry changes
       // forward to dependent observations, never to unrelated branches.
       function invalidate(live){
        const stale=new Set();
        for(const {id,spec,needs} of items){
         const obs=observations.get(id);
         if(obs?.text&&!obs.pass&&(
          ['price','daily change'].includes(spec.criterion?.kind)&&obs.quote!==live?.data.quote||
          spec.command&&obs.window!==live?.data.windowKey)){
          obs.historical=true;answerBox.replaceChildren();
         }
         if(!saved.has(id))continue;
         const prior=saved.get(id);
         if(needs.some(n=>stale.has(n))||
            (['price','daily change'].includes(spec.criterion?.kind)&&prior.quote!==live?.data.quote)||
            (spec.command&&prior.window!==live?.data.windowKey)){
          saved.delete(id);pending.add(id);stale.add(id);
         }
        }
        if(stale.size)answerBox.replaceChildren();
        if(stale.size)say('Earlier evidence changed. Recheck steps '+ids(stale)+'. Previous results are historical only.');
        return stale.size>0;
       }
       function recovery(failed){
        const retry=element('div');view.append(retry);
        const affected=new Set(),paths=new Map();
        if(failed){
         affected.add(failed);paths.set(failed,[failed]);
         const spec=items.find(x=>x.id===failed).spec;
         const hint=checkHint(spec);
         say('Recheck step '+failed+' • '+spec.title+'. '+hint);
         for(const {id,needs} of items){
          if(!pending.has(id))continue;
          const parent=needs.find(n=>affected.has(n));
          if(parent){
           const path=[...paths.get(parent),id];
           paths.set(id,path);affected.add(id);
           say('Step '+id+' must wait • '+path.join(' → ')+'.');
          }
         }
         say('Independent pending checks • '+ids([...pending].filter(n=>!affected.has(n)))+'.');
        }
        const choose=(label,mode)=>action(label,()=>{
         const live=chart&&checklistChart(chart.spec);
         if(!usable(retry))return;
         if(!same(live)){markPriorChart();say('Restore the original chart and connection or preview a new plan.');return;}
         invalidate(live);
         const selected=new Set([...pending].filter(n=>mode==='all'||affected.has(n)===(mode==='affected')));
         // Include unfinished co-prerequisites of the chosen branch. A threshold report
         // without a verifiable version is historical and cannot unlock a step.
         const ancestors=new Set(selected);
         for(const {id,needs} of [...items].reverse()){
          if(!ancestors.has(id))continue;
          for(const n of needs){
           ancestors.add(n);
           const prior=saved.get(n);
           if(prior?.unversioned){saved.delete(n);pending.add(n);say('Step '+n+' needs a fresh report before reuse.');}
           if(pending.has(n))selected.add(n);
          }
         }
         for(const {id,needs} of items){
          if(saved.has(id)&&needs.some(n=>selected.has(n))){
           saved.delete(id);pending.add(id);
           if(ancestors.has(id))selected.add(id);
          }
         }
         retry.replaceChildren();
         say('Retained earlier results • '+ids(saved.keys())+'. These are prior observations.');
         say('Outside this review • '+ids([...pending].filter(n=>!selected.has(n)))+'.');
         review(selected);
        },retry);
        if(failed){
         choose('Preview affected checks','affected');
         if(affected.size<pending.size)choose('Preview independent checks','independent');
        }
        choose('Review remaining checks','all');
       }
       function review(selected=new Set(pending)){
        if(!usable(view))return;
        const prompt=element('div');
        view.append(prompt);
        if(chart){
         if(!snapshot){say('No ready chart reader. Load the chart and preview a new plan.');return;}
         say('Chart • '+snapshot.description+'. Display values can change between checks.');
        }
        for(const {id,spec,needs,row} of items)if(selected.has(id)){
         say('Check step '+id+' • '+spec.title+(needs.length?' • requires '+needs.map(n=>'step '+n+(marks.get(at(n).key)==='done'?' (marked done)':'')).join(', '):''));
         say(s.excerpt.slice(row.start,row.end));
        }
        say('Only listed checks can run. A missing result or unmet criterion stops the plan. No quoted instructions are sent. Confirm within 60 seconds.');
        const started=Date.now();
        const valid=()=>usable(prompt)&&!busy&&progress.bookmark===current.number&&Date.now()>=started&&Date.now()-started<60000;
        const stop=(id,reason,recorded=false)=>{
         if(!usable(prompt))return;
         if(!recorded)record(id,{stop:reason});
         say('Stopped at step '+id+' • '+reason+' Remaining steps • '+[...pending].join(', ')+'.');
         recovery(id);
        };
        action('Cancel plan',()=>{prompt.replaceChildren();say('Plan cancelled. No further checks ran.');},prompt);
        action('Run reviewed checks',()=>{
         prompt.replaceChildren();
         for(const {id,spec} of items){
          if(!selected.has(id))continue;
          const changed=()=>stop(id,'Chart or connection changed. Result withheld.');
          if(!valid())return stop(id,'Approval unavailable or expired.');
          const live=chart&&checklistChart(chart.spec);
          if(!valid()||!same(live))return changed();
          if(invalidate(live))return stop(id,'Review updated evidence before continuing.');
          let result;
          try{result=checklistReading(spec,live?.data);}catch{}
          if(!valid())return changed();
          const afterRead=chart&&checklistChart(chart.spec);
          if(!valid()||!same(afterRead)||spec.command&&live.data.windowKey!==afterRead.data.windowKey)return changed();
          const text=result?.text;
          if(typeof text!=='string'||!text.trim())return stop(id,'No local result.');
          record(id,{...result,quote:live?.data.quote,window:live?.data.windowKey,text:text.length>1800?text.slice(0,1800)+'… (report shortened)':text});
          say('Result step '+id+' • '+(text.length>1800?text.slice(0,1800)+'… (report shortened)':text));
          if(!result.pass)return stop(id,'Check did not pass or evidence unavailable.',true);
          saved.set(id,{quote:live?.data.quote,window:live?.data.windowKey,
           unversioned:!!spec.command&&!!spec.criterion&&live.data.windowKey==null});
          pending.delete(id);
         }
         if(pending.size){
          say('Reviewed subset complete. Still pending • '+ids(pending)+'. Checklist unchanged.');
          recovery();return;
         }
         say('All reviewed checks returned results. Checklist unchanged.');
        },prompt);
       }
       review();
      });
      button('Preview step analysis',()=>{
       analysis.replaceChildren();
       const say=t=>analysis.append(element('p','',t));
       if(status(current)!=='unfinished'){say('Only an unfinished step can be previewed. Reopen or unblock it first.');return;}
       const spec=checklistAnalysis(s.excerpt.slice(current.body,current.end));
       if(!spec||spec.error){
        say(spec?.error||'Unsupported step. Try “Check chart price is above 100 USD”, “Check candle coverage is at least 200 bars”, visible chart indicators, an existing chart backtest report or “Calculate range from high 12 and low 8”. No other instructions are accepted.');
        return;
       }
       const snapshot=spec.calculate?null:checklistChart(spec);
       if(!snapshot&&!spec.calculate){
        say('No ready chart reader for this check. Select a loaded chart with a market and interval, then preview again.');return;
       }
       const started=Date.now();
       say('Preview • step '+current.number+' • '+spec.title+'. '+(spec.description||snapshot.description+'. Read the current local display only. No new backtest or chart changes.'));
       if(spec.criterion)say('The condition will use the local value at confirmation. Missing or ambiguous evidence gives no verdict.');
       say('No quoted text is sent. The step stays unfinished. Confirm within 60 seconds.');
       const confirm=element('button','','Run this read-only check'),cancel=element('button','','Cancel preview');
       confirm.type=cancel.type='button';
       analysis.append(confirm,cancel);
       cancel.onclick=()=>{if(usable(cancel))analysis.replaceChildren(element('p','','Preview cancelled. Nothing ran.'));};
       confirm.onclick=()=>{
        if(!usable(confirm))return;
        // Consume the approval before invoking any page reader.
        analysis.replaceChildren();
        const elapsed=Date.now()-started;
        if(elapsed<0||elapsed>=60000||status(current)!=='unfinished'||progress.bookmark!==current.number||busy){
         say('Preview no longer available. Preview the step again.');return;
        }
        let result;
        try{
         if(spec.calculate)result=spec.calculate();
         else{
          const live=checklistChart(spec);
          // Reading page context can itself replace the selected step or chart.
          if(!usable(analysis)||analysis.children.length)return;
          const age=Date.now()-started;
          if(age<0||age>=60000||busy||status(current)!=='unfinished'||progress.bookmark!==current.number||
             !live||live.panel!==snapshot.panel||live.adapter!==snapshot.adapter||live.reader!==snapshot.reader||live.target!==snapshot.target||live.url!==snapshot.url){
           say('The chart or its connection changed. Preview the step again.');return;
          }
          result=checklistReading(spec,live.data).text;
          if(snapshot.panel){
           const afterRead=checklistChart(spec);
           if(!afterRead||afterRead.panel!==snapshot.panel||afterRead.target!==snapshot.target||
              afterRead.adapter!==snapshot.adapter||afterRead.reader!==snapshot.reader||afterRead.url!==snapshot.url)result=null;
          }
         }
        }catch{result=null;}
        if(!usable(analysis))return;
        if(typeof result!=='string'||!result.trim()){
         say('No local result available. Check the chart and preview again.');return;
        }
        say('Step '+current.number+' • '+spec.title+(snapshot?' • '+snapshot.description:'')+'. Checklist unchanged.');
        say(result.length>1800?result.slice(0,1800)+'… (report shortened)':result);
       };
      });
      const label=element('label','','Jump to a quoted step '),pick=element('select');
      for(const step of steps){
       const option=element('option','','Step '+step.number+' • '+status(step));
       option.value=String(step.number);pick.append(option);
      }
      pick.value=String(current.number);
      pick.onchange=()=>{if(usable(pick)&&at(Number(pick.value)))go('panel',Number(pick.value));};
      label.append(pick);controls.append(label);
      if(i)button('Previous quoted step',()=>go('panel',steps[i-1].number));
      if(i+1<steps.length)button('Next quoted step',()=>go('panel',steps[i+1].number));
      if(next)button('Next unfinished',()=>go('panel',next.number));
      if(status(current)==='unfinished')button('I’m stuck on step '+current.number,()=>go('blocked'));
      if(stuck.length){
       const blocked=status(current)==='blocked'?current:stuck[0];
       const list=rows=>rows.map(step=>step.number).join(', ')||'none';
       const dependents=left.filter(row=>routes.get(row.number).evidence.has(graph.get(blocked.number)));
       const ready=left.filter(canStart);
       const review=left.filter(row=>!routes.get(row.number).complete&&!stuck.some(step=>routes.get(row.number).evidence.has(graph.get(step.number))));
       note('Personal blocker • step '+blocked.number+' • '+(progress.reasons.get(blocked.key)||'reason not specified')+'.');
       if(current!==blocked)add('Blocked step '+blocked.number,blocked.start,blocked.end);
       note('Unfinished steps depending on '+blocked.number+' • '+list(dependents)+'.');
       for(const dependent of dependents){
        const route=routes.get(dependent.number);
        if(dependent!==current)add('Dependent step '+dependent.number,dependent.start,dependent.end);
        for(const issue of route.issues)if(issue.includes('Step '+blocked.number+' is marked blocked.'))note(issue);
       }
       note('Ready by visible requirements • '+list(ready)+'. Real-world availability is unverified.');
       if(review.length)note('Other unresolved paths • '+list(review)+'.');
       if(ready.length){
        const candidate=ready.find(row=>row!==current)||ready[0];
        if(candidate!==current){
         add('Independent step '+candidate.number,candidate.start,candidate.end);
         button('Go to ready step '+candidate.number,()=>go('panel',candidate.number));
        }
       }else note('No independent start is verified. Review the quoted prerequisites or resolve a blocker.');
       if(current===blocked){
        const reasons=[
         ['Missing information','Check the missing detail against the source.'],
         ['Waiting for access','Confirm access before reopening this step.'],
         ['Waiting for someone','Confirm the response before continuing.']
        ];
        for(const [reason,help] of reasons){
         if(progress.reasons.get(blocked.key)===reason)note(help);
         else button(reason,()=>go('blocked',current.number,false,reason));
        }
        note('Unblocking returns this step to unfinished. Its dependents still require completion.');
        button('Unblock step '+current.number,()=>go('unfinished'));
       }
       const other=stuck.find(row=>row.number>current.number)||stuck.find(row=>row!==current);
       if(other)button('Review blocker '+other.number,()=>go('panel',other.number));
      }
      if(!['done','blocked'].includes(status(current)))button('Mark step '+current.number+' done',()=>go('done',current.number,true));
      if(status(current)==='unfinished')button('Skip step '+current.number,()=>go('skipped',current.number,true));
      else if(status(current)!=='blocked')button('Reopen step '+current.number,()=>go('unfinished'));
      if(history.some(change=>steps.some(step=>step.key===change.key)))button('Undo last mark',()=>go('undo'));
      if(!left.length)note(steps.every(step=>status(step)==='done')?'All visible steps marked done.':stuck.length?'Blocked entries remain. They do not count as done.':'Skipped entries remain. They do not count as done.');
      button('Pause checklist',()=>{
       progress.panel=false;
       evidence.replaceChildren(element('p','','Paused at step '+current.number+'. Progress lasts only in these open results.'),controls);
       controls.replaceChildren();
       button('Resume checklist',()=>go());
      });
      heading.focus({preventScroll:true});
     }
     function showSteps(s,request,add){
      if(!checklists.has(s))checklists.set(s,{marks:new Map(),history:[],whole:false});
      const progress=checklists.get(s);
      if(request.audit==='start'){stepAudit=null;stepPair=null;}
      if(['order','blockers'].includes(request.links?.kind))recovery=null;
      if(request.links?.kind==='order'||request.links?.kind==='blockers'&&request.links.ids)blockerReview=null;
      const prior=request.links?.turn?planTalk:['refreshRecovery','endRecovery'].includes(request.links?.kind)&&recovery?.source===s?recovery:
       request.links?.kind==='blockers'&&blockerReview?.source===s?blockerReview:
       request.audit&&stepAudit?.source===s?stepAudit:
       request.links?.kind==='refreshOrder'&&orderTarget?.source===s?orderTarget:
       request.lookup&&stepSearch?.source===s?(request.lookup.move?stepSearch:stepCursor||stepSearch):
       request.compareSteps&&!request.ids&&stepPair?.source===s?stepPair:stepCursor;
      const whole=request.scope==='excerpt'||(!request.scope&&(prior?.whole??(request.check||request.links?.checklist?progress.whole:false)));
      if(request.links?.kind==='recover'&&(recovery?.source!==s||recovery.whole!==whole))recovery=null;
      if(request.links?.kind==='order'&&!(request.links.budget&&orderTarget?.source===s&&
       orderTarget.whole===whole&&orderTarget.target===request.links.target&&
       orderTarget.ids?.join(',')===request.links.ids?.join(',')))orderTarget=null;
      if(request.lookup&&(!request.lookup.move||stepSearch?.whole!==whole))stepSearch=null;
      if(request.links?.kind==='handover')progress.whole=whole;
      if(planTalk&&(whole!==planTalk.whole||s!==planTalk.source))planTalk=null;
      request.whole=whole;
      const base=whole?0:s.start;
      const quote=whole?s.excerpt:s.excerpt.slice(s.start,s.end);
      // Inline references such as "return to step 2." are part of the prose.
      // A period or closing parenthesis needs a sentence or line boundary.
      const markers=[...quote.matchAll(/(?:^|[.!?;]\s+|\s(?=Step[ \t]+\d{1,3}[ \t]*[:–—-]))[ \t]*(?:Step[ \t]+(\d{1,3})[ \t]*[:.)–—-]|\((\d{1,3})\)|(\d{1,3})[.)])(?=\s|$)/gim)].map(m=>{if(/^[.!?;]/.test(m[0])){m.index++;m[0]=m[0].slice(1)}return m});
      const steps=markers.map((m,i)=>{
       const start=m.index+m[0].length-m[0].trimStart().length;
       const stop=markers[i+1]?.index??quote.length;
       const span=quote.slice(start,stop).trimEnd();
       return {body:base+m.index+m[0].length,number:Number(m[1]||m[2]||m[3]),start:base+start,end:base+start+span.length,
        empty:!quote.slice(m.index+m[0].length,stop).trim()};
      });
      const scope=whole?'displayed excerpt':'quote';
      const note=text=>evidence.append(element('p','',text));
      const previous=stepCursor?.number;
      stepCursor=null;
      note('Reading the '+scope+' only. No instructions were run.');
      if(!steps.length||steps.length===1&&!markers[0][1]){
       note('I can’t verify an ordered list here. Look for “Step 1:” or multiple numbered entries. Try “List steps in this excerpt” for wider context.');return;
      }
      if(steps[0].start===base&&base>0&&/(?:[\p{L}\p{N}_]|\d[.,])$/u.test(s.excerpt.slice(0,base))){
       note('The quote starts inside a label. Try “List steps in this excerpt” for wider context.');return;
      }
      if(steps.some((step,i)=>!step.number||step.empty||i&&step.number<=steps[i-1].number)){
       note('The labels repeat, restart or have missing text. I can’t identify a single sequence.');
       add(whole?'Displayed excerpt':'Verified quote',base,base+quote.length);return;
      }
      const gaps=steps.some((step,i)=>i&&step.number!==steps[i-1].number+1);
      note(steps.length+' numbered entries visible in this '+scope+'. '+(gaps?'Numbering has gaps. ':'')+
       (steps[0].number!==1?'The visible list starts at '+steps[0].number+'. ':'')+'No steps beyond this span are inferred.');
      // Only identical source spans can share marks across quote and excerpt views.
      for(const step of steps)step.key=step.start+'-'+step.end;
      if(request.panel){
       const prefix=s.excerpt.slice(0,steps[0].start);
       if(/(?:\b(?:ignore|disregard|never|not|unless|except|avoid|without)|n['’]t)(?:\s+(?:follow|use|perform|apply|do))?\s*[:,]?\s*$/i.test(prefix)){
        note('The first quoted step may depend on missing context. Select a complete quote before opening a checklist.');return;
       }
       const suffix=s.excerpt.slice(s.end);
       const continuation=suffix.trim()&&!/[.!?]\s*$/.test(quote)&&!/^\s*(?:step\s+)?\(?\d{1,3}[.):]\s/i.test(suffix);
       if(s.clipped||continuation||/^\S|^\s*(?:unless|except(?:ions?|ing)?|if|when|provided|subject to|only|and|or|but|before|after|until|without|not|never|requires?|depends on|blocked by|prerequisites?)\b/i.test(suffix)){
        note('The final quoted step may be incomplete. Select a complete quote before opening a checklist.');return;
       }
      }
      if(request.audit){
       auditInstructions(s,steps,whole,request.audit,add,note);
       return;
      }
      if(request.links){
       explainStepLinks(s,steps,whole,request.links,add,note);
       return;
      }
      if(request.lookup){
       findStepLines(s,steps,whole,request.lookup,add,note);
       return;
      }
      if(request.compareSteps){
       compareSteps(s,steps,whole,request,add,note);
       return;
      }
      const {marks,history}=progress;
      const reasons=progress.reasons??=new Map();
      const {check,target,direction}=request;
      progress.whole=whole;
      if(check)progress.active=true;
      const cite=step=>{
       add('Listed step '+step.number,step.start,step.end);
       if(check||marks.size)note('Your mark for step '+step.number+' • '+(marks.get(step.key)||'unfinished'));
      };
      const entry=steps.find(step=>step.number===target);
      let focus=null,markChanged=false;
      if(check==='undo'){
       const at=history.findLastIndex(change=>steps.some(step=>step.key===change.key));
       if(at<0)note('No visible checklist change to undo.');
       else{
        const [{key,before,reason}]=history.splice(at,1);
        if(reason)reasons.set(key,reason);else reasons.delete(key);
        if(before)marks.set(key,before);else marks.delete(key);
        focus=steps.find(step=>step.key===key);
        markChanged=true;
        note('Undid your last visible mark on step '+focus.number+'.');
       }
      }else if(['done','skipped','unfinished','blocked'].includes(check)){
       if(!entry)note('Step '+target+' is not visible here. No mark changed.');
       else{
        focus=entry;
        const before=marks.get(entry.key);
        if(check==='blocked'&&before==='done')note('Step '+target+' is done. Reopen it before marking a blocker.');
        else if(request.release&&before!=='blocked')note('Step '+target+' has no personal blocker. No change.');
        else if((before||'unfinished')===check&&(!request.reason||request.reason===reasons.get(entry.key)))note('Step '+target+' is already marked '+check+'. No change.');
        else{
         markChanged=true;
         history.push({key:entry.key,before,reason:reasons.get(entry.key)});
         if(check==='blocked'&&request.reason)reasons.set(entry.key,request.reason);else reasons.delete(entry.key);
         if(history.length>100)history.shift();
         if(check==='unfinished')marks.delete(entry.key);else marks.set(entry.key,check);
        }
       }
      }
      const left=steps.filter(step=>!marks.has(step.key));
      const skipped=steps.filter(step=>marks.get(step.key)==='skipped');
      const stuck=steps.filter(step=>marks.get(step.key)==='blocked');
      if(check||marks.size){
       note('Your checklist • '+(steps.length-left.length-skipped.length-stuck.length)+' marked done • '+skipped.length+' skipped • '+left.length+' unfinished. Marks last only in these open results.');
       if(stuck.length)note('Marked blocked • '+stuck.map(row=>row.number).join(', ')+'. These are separate from skips and completion.');
       if(skipped.length)note('Skipped steps: '+skipped.map(step=>step.number).join(', ')+'. Say “Reopen step '+skipped[0].number+'” to include it again.');
      }
      if(check){
       if(check==='resume')focus=left[0];
       if(check==='left')left.forEach(cite);
       if(check==='review')steps.forEach(cite);
       if(!left.length)note('No unmarked steps remain in this view.');
       const panel=!whole&&(request.panel||progress.panel&&['done','skipped','unfinished','blocked','undo','resume'].includes(check));
       if(focus&&!panel)cite(focus);
       const recovering=focus&&recovery?.source===s&&recovery.whole===whole;
       if(recovering&&markChanged)recovery.walk?.returns.delete(focus.number);
       if(recovering)explainStepLinks(s,steps,whole,{kind:'refreshRecovery'},add,note);
       else if(focus&&orderTarget?.source===s&&orderTarget.whole===whole)
        explainStepLinks(s,steps,whole,{kind:'refreshOrder'},add,note);
       if(!recovering&&focus&&['done','skipped','unfinished','blocked','undo'].includes(check)&&blockerReview?.source===s&&blockerReview.whole===whole)
        explainStepLinks(s,steps,whole,{kind:'blockers'},add,note);
       if(panel){
        quotedChecklist(s,steps,progress,request,focus,left,add,note);return;
       }
       stepCursor={number:focus?.number??null,whole};
       note('Try “Undo checklist change”, “What’s left?” or “Resume first unfinished step”.');
       return;
      }
      note('Keep a personal checklist with “Mark step '+steps[0].number+' done” or “Mark step '+steps[0].number+' skipped”.');
      if(target==='all'){stepCursor={number:null,whole};steps.forEach(cite);return;}
      const anchor=target==='current'?previous:target==='first'?steps[0].number:target==='last'?steps.at(-1).number:target;
      if(anchor==null){note('Choose a numbered entry first, for example “Show step 2”.');return;}
      const from=steps.find(step=>step.number===anchor);
      if(!from){note('Step '+anchor+' is not visible in this '+scope+'.');return;}
      if(!whole&&progress.panel){
       // Match the panel buttons: navigate printed entries, not inferred numbers.
       const adjacent=steps[steps.indexOf(from)+direction];
       if(!adjacent)note('This is the '+(direction>0?'last':'first')+' quoted entry.');
       quotedChecklist(s,steps,progress,request,adjacent||from,left,add,note);return;
      }
      const chosen=steps.find(step=>step.number===anchor+direction);
      if(!chosen){
       stepCursor={number:anchor,whole};
       note('No immediately '+(direction>0?'following':'preceding')+' numbered entry is visible for step '+anchor+'.');
       cite(from);return;
      }
      stepCursor={number:chosen.number,whole};
      cite(chosen);
      note('Ask “Next step” or “Previous step” to read an adjacent entry.');
     }
     let ruleTalk=null;
     // Match short replies only while this verified rule owns the conversation.
     function ambiguousWhen(text){
      return /^(?:today|tomorrow|yesterday|now|midnight|noon|local time|gmt|est|pst|utc|(?:next |last )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) \d{1,2}(?:,? \d{4})?)$/i.test(text);
     }
     function guidedReply(text){
      if(!ruleTalk)return false;
      const q=text.toLowerCase().replace(/’/g,"'");
      if(ruleTalk.temporal&&(/^(?:yes,? )?utc$/i.test(q)||ambiguousWhen(q)))return true;
      return /^(?:what (?:else |inputs? |values? )?do you (?:still )?need|what(?:'s| is) (?:still )?missing|which (?:missing )?(?:inputs?|values?) (?:matter|matters|are missing)|why (?:does that matter|do you need that)|ask me one at a time|i don't know|i do not know|skip for now|ask the other one)$/.test(q)||
       /^(?:ask (?:me )?about|correct|clear|forget) (?:the )?(?:first|second) (?:input|value)\b/.test(q)||
       /^(?:(?:actually,?|i meant|my answer is|it's|it is|correct) )?(?:[a-z][a-z -]{0,48}[:=] *)?(?:[+−-] *)?[.,]?\d/.test(q)||
       ruleTalk.names.some(name=>[name,'ask about '+name,'ask me about '+name,'clear '+name,'forget '+name,'correct '+name].some(prefix=>
        q===prefix||q.startsWith(prefix+' ')||q.startsWith(prefix+'=')||q.startsWith(prefix+':')));
     }
     function walkQuotedRule(source,example,add,turn){
      if(!turn)ruleTalk=null;
      if(turn&&ruleTalk?.source!==source){
       ruleTalk=null;evidence.append(element('p','','Choose a verified quote and begin a fresh walkthrough.'));return;
      }
      const note=t=>evidence.append(element('p','',t));
      const quote=source.excerpt.slice(source.start,source.end),side={source,quote};
      add('Verified rule text',source.start,source.end);
      note('Only this quote and your walkthrough values are used. No instructions were run.');
      const rules=/\band\b/i.test(quote)?[0,1].map(i=>scenarioRule(side,i,true)?.[0]):[scenarioRule(side,undefined,true)?.[0]];
      if(rules.some(r=>!r||r.nonnegative&&r.threshold<0)){
       note('Uncertain. I need a complete rule with one or two explicit conditions joined by “and”. Use numeric limits, YYYY-MM-DD dates or HH:MM UTC times. Alternatives, exceptions or incomplete wording need review.');return;
      }
      const names=rules.map(r=>r.subject.toLowerCase());
      // A repeated measurement written with a unit label or an article
      // must not be assigned two independent, potentially conflicting values.
      const measurements=names.map(name=>name.replace(/^the /,'').replace(/ in (?:kg|km|ms|seconds?|minutes?|hours?|bps|usd|eur|percent)$/,'').trim());
      if(new Set(measurements).size!==names.length){
       note('Uncertain. Both conditions name the same measurement. Review the bounds in the quote.');return;
      }
      const ctx=ruleTalk||(ruleTalk={source,names,values:new Map(),history:[]});
      ctx.temporal=rules.some(r=>r.kind);
      if(turn==='guided'&&ctx.clockDraft&&/^(?:yes,? )?utc$/i.test(example)){
       example=ctx.clockDraft+' UTC';turn='edit';
      }
      ctx.clockDraft=null;
      function remember(){
       ctx.history.push({values:ctx.values,pending:ctx.pending,last:ctx.last});
       if(ctx.history.length>8)ctx.history.shift();
      }
      if(turn==='guided'){
       const q=example.replace(/’/g,"'");
       const command=/^(ask (?:me )?about|clear|forget|correct) (.+)$/i.exec(q);
       const named=command?command[2]:q;
       const ordinal=/^(?:the )?(first|second) (?:input|value)(?: to (.+))?$/i.exec(named);
       const index=ordinal?(ordinal[1].toLowerCase()==='first'?0:1):names.findIndex(n=>named.toLowerCase()===n);
       if(command&&!/^correct$/i.test(command[1])){
        if(!rules[index]){note('Choose a measurement named in this quote. No change.');return;}
        if(/^ask/i.test(command[1]))ctx.pending=names[index];
        else{
         if(ctx.values.has(names[index])){
          remember();
          ctx.values=new Map(ctx.values);ctx.values.delete(names[index]);
         }
         ctx.pending=names[index];ctx.last=null;
         note('Removed the value for '+rules[index].subject+'. Other answers were kept.');
        }
       }else if(/^(?:i do not know|i don't know|skip for now|ask the other one)$/i.test(q)){
        const other=names.find(n=>n!==ctx.pending&&!ctx.values.has(n));
        ctx.pending=other||names.find(n=>!ctx.values.has(n));
        note('No value assumed. Deferring an answer does not waive a requirement.');
       }else if(/^(?:what |what's |which |why |ask me one at a time)/i.test(q)){
        // Recompute the prompt from the verified rule and current answers.
       }else{
        const correction=/^(?:actually,?|i meant) (.+)$/i.exec(q);
        const bare=q.replace(/^(?:my answer is|it's|it is) /i,'');
        const key=correction?ctx.last:ctx.pending;
        if(command&&ordinal&&ordinal[3]&&rules[index])example=names[index]+' = '+ordinal[3];
        else if(command)example=named.replace(/ to |:\s*/i,' = ');
        else if(correction&&/^[a-z][a-z -]{0,48}:/i.test(correction[1]))example=correction[1].replace(/:\s*/,' = ');
        else if(correction||/^[+−-]?[.,]?\d/.test(bare)||ctx.temporal&&ambiguousWhen(bare)){
         if(!key){note('Name the measurement to change. No value was assigned.');return;}
         example=key+' = '+(correction?correction[1]:bare);
        }else example=q.replace(/^([a-z][a-z -]*):\s*/i,'$1 = ');
        turn='edit';
       }
       if(turn==='guided')example='';
      }

      if(turn==='source'){
       note('Source for this walkthrough • '+source.file+' • result '+(source.index+1)+'. Only the verified quote above supplies the conditions. Your example values are separate.');
       return;
      }
      if(turn==='restart'){
       ctx.values.clear();ctx.history.length=0;ctx.last=null;ctx.pending=null;
       note('Walkthrough restarted. All example values and corrections cleared.');
      }
      if(turn==='undo'){
       if(ctx.history.length){Object.assign(ctx,ctx.history.pop());note('Restored the previous example.');}
       else note('No previous change to undo.');
      }
      if(turn==='edit'){
       const ordinal=/^(?:the )?(first|second) (?:value|condition|clause)\s*=\s*(.+)$/i.exec(example);
       if(ordinal){
        const r=rules[ordinal[1].toLowerCase()==='first'?0:1];
        if(!r){note('That condition is not visible. No change.');return;}
        example=r.subject+' = '+ordinal[2];
       }
       if(/ +and +/i.test(example)){note('Change one named value at a time. No change.');return;}
      }
      const examples=new Map(ctx.values);
      const pattern=/^(?:([a-z][a-z -]{0,48}?)\s*(?:\s+is\s+|\s+are\s+|=)\s*)?([+−-]?(?:0|[1-9]\d{0,7})(?:\.\d{1,4})?)(?: *([a-z%‰°]+))?$/i;
      const hint='Try “Does this rule apply if '+rules.map(r=>r.subject+' is '+r.limit+(!r.unit&&r.measure?' '+r.measure:'')).join(' and ')+'?”';
      if(example.length>200){note('Use one short example. '+hint);return;}
      for(const item of example?example.split(/ +and +/i):[]){
       const typed=/^(?:([a-z][a-z -]{0,48}?)\s*(?:\s+is\s+|\s+are\s+|=)\s*)?(.+)$/i.exec(item.trim());
       const target=typed?.[1]?names.indexOf(typed[1].toLowerCase()):rules.length===1?0:-1;
       const m=rules[target]?.kind?[item,typed[1],typed[2],'']:pattern.exec(item.trim());
       if(!m){note('Uncertain. Use exact decimal values with quoted units. '+hint);return;}
       const name=m[1]?.toLowerCase()||(rules.length===1?names[0]:null);
       if(!names.includes(name)||turn!=='edit'&&examples.has(name)||turn==='edit'&&!m[1]){
        note('Uncertain. Name each quoted measurement once. '+hint);return;
       }
       examples.set(name,m);
      }
      let unknown=false,failed=false;
      const valid=new Map(),failures=[],changes=[];
      rules.forEach((r,i)=>{
       const m=examples.get(names[i]),heading='Condition '+(i+1)+' • '+r.subject;
       if(!m){note(heading+' • missing value.');unknown=true;return;}
       const [, ,value,unit='']=m;
       let check;
       if(r.kind){
        const parsed=calendarValue(r.kind,value);
        if(parsed===null){
         note(heading+' • uncertain. Enter '+r.format+'. No date, time zone or conversion is assumed.');
         if(r.kind==='clock'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)){
          ctx.clockDraft=r.subject+' = '+value;
          note('Is '+value+' UTC? Reply “UTC” to confirm or give the complete UTC time.');
         }
         unknown=true;return;
        }
        check=r.evaluate(parsed-r.threshold);
       }else{
        const digits=value.split('.')[1]?.length||0,ticks=Number(value.replace('−','-').replace('.',''));
        if(unit!==r.measure){note(heading+' • '+(r.measure?'use '+r.measure:'no unit is stated')+'. No conversion assumed.');unknown=true;return;}
        if(r.nonnegative&&ticks<0||r.count&&ticks%10**digits){
         note(heading+' • use a nonnegative '+(r.count?'whole number.':'value.'));unknown=true;return;
        }
        const precision=Math.max(r.digits,digits);
        check=r.evaluate(ticks*10**(precision-digits)-r.threshold*10**(precision-r.digits));
       }
       valid.set(names[i],m);
       if(!check.met)failures.push((i+1)+' ('+r.subject+')');
       if(turn==='edit'&&m!==ctx.values.get(names[i])){
        const old=ctx.values.get(names[i]);
        if(!old||old[2]!==value)changes.push(r.subject+' • '+(old?old[2]+(old[3]||''):'missing')+' → '+value+unit);
       }
       note(heading+' • '+value+unit+' '+check.relation+' '+r.limit+'. “'+r.raw+'” '+(r.inclusive?'includes':'excludes')+' equality. '+(check.met?'Met.':'Not met.'));
       if(!check.met)failed=true;
      });
      if(turn==='edit'){
       if(!changes.length){
        if(valid.size===examples.size&&valid.has(ctx.pending))ctx.pending=names.find(n=>!valid.has(n));
        note(valid.size===examples.size?'Same value. The example and undo history are unchanged.':'Invalid correction. The previous example is unchanged.');
        return;
       }
       remember();
       ctx.last=names.find(n=>valid.get(n)!==ctx.values.get(n));
       note('Updated '+changes[0]+'. Other values were kept.');
      }
      ctx.values=valid;
      if(turn==='failed')note(failures.length?'Failed conditions • '+failures.join(', ')+'.':
       unknown?'No verified failure. Some inputs are missing.':'No failed conditions. All stated checks passed.');
      note('Ask “Which clause failed?”, “What source?” or “Restart walkthrough”. To revise one value, say “Change '+rules[0].subject+' to '+rules[0].limit+(!rules[0].unit&&rules[0].measure?' '+rules[0].measure:'')+'”.');
      if(rules.length===2)note('The quote uses “and”, so both conditions must hold.');
      const missing=names.filter(n=>!valid.has(n));
      if(!ctx.pending||turn==='edit'||turn==='restart')ctx.pending=missing[0];
      const next=rules[names.indexOf(ctx.pending)];
      if(missing.length){
       note('Still missing • '+missing.join(', ')+'.');
       if(failed)note('Already failed • '+failures.join(', ')+'. No remaining answer alone can make both conditions hold. Check that earlier value first.');
       else if(valid.size)note('The remaining input determines whether both conditions hold.');
       else note('Each missing value is needed to confirm the rule.');
      }else if(turn==='guided')note('No missing inputs. Name a measurement to revise it.');
      if(next){
       const format=next.format||(next.count?'a nonnegative whole number':(next.nonnegative?'a nonnegative value':'a value')+(next.measure?' in '+next.measure:' without units'));
       note('What is '+next.subject+'? Enter '+format+'. I will compare it with “'+next.raw+' '+next.limit+'”.');
       if(missing.length>1)note('Say “Ask the other one” to defer this input.');
      }
      if(unknown){note('Uncertain. The example is incomplete. You can also start a new example. '+hint);return;}
      note(failed?'The stated condition for “'+rules[0].action+'” is not met. No alternative follows from this alone.':
       'Your example meets the stated condition for “'+rules[0].action+'”. This describes the quoted rule only.');
     }
     function explainSelection(request){
      evidence.replaceChildren();
      const single=!request.match&&!selected&&data.rows.length===1&&!finder.open?sources[0]:null;
      const choice=request.match&&!selected?.match?null:selected||
       (single?{source:single,at:single.start,end:single.end}:null);
      if(!choice||choice.match&&(!live()||term.value!==choice.phrase)){
       ruleTalk=null;
       stepCursor=null;orderTarget=null;blockerReview=null;recovery=null;
       return 'Choose a verified passage with “Locate passage” or find wording in the displayed excerpts first.';
      }
      const {source:s,at,end,match}=choice;
      const range=(start,stop)=>(s.offset+start)+'–'+(s.offset+stop-1);
      const add=(label,start,stop)=>{
       if(start>=stop)return;
       evidence.append(element('strong','',label+' • characters '+range(start,stop)),element('p','',s.excerpt.slice(start,stop)));
      };
      evidence.append(element('strong','',s.file+' • displayed result '+(s.index+1)),
       element('p','','Quoted passage • characters '+range(s.start,s.end)+'. Displayed excerpt • '+range(0,s.excerpt.length)+'.'));
      if(request.detail==='rule')walkQuotedRule(s,request.example,add,request.ruleTurn);
      else if(match&&!request.panel&&!(request.detail==='steps'&&checklists.get(s)?.panel&&request.scope!=='excerpt')){
       add(choice.speech?'Matched original wording':'Exact match',at,end);
       const region=at>=s.start&&end<=s.end?'Entirely inside the quoted passage.':
        end<=s.start?'Entirely before the quoted passage.':at>=s.end?'Entirely after the quoted passage.':
        'Only part of this match is quoted. The match crosses a quote boundary.';
       evidence.append(element('p','',region));
      }
      const mode=request.detail;
      if(mode==='steps')showSteps(s,request,add);
      else stepCursor=null;
      if(mode==='boundary'||mode==='quote')add('Full verified quote',s.start,s.end);
      if(mode==='boundary'&&match){
       add('Match before quote',at,Math.min(end,s.start));
       add('Match inside quote',Math.max(at,s.start),Math.min(end,s.end));
       add('Match after quote',Math.max(at,s.end),end);
      }
      if(['before','after','context'].includes(mode)){
       const start=request.quote?s.start:at,stop=request.quote?s.end:end;
       if(mode!=='after'){
        if(!start)evidence.append(element('p','','No earlier text in this displayed excerpt.'));
        else add('Before selection',0,start);
       }
       if(mode==='context')add('Selection',start,stop);
       if(mode!=='before'){
        if(stop===s.excerpt.length)evidence.append(element('p','','No later text in this displayed excerpt.'));
        else add('After selection',stop,s.excerpt.length);
       }
      }
      evidence.append(element('small','','Positions are inclusive Library character offsets. Page numbers are unavailable.'+
       (s.clipped?' The excerpt is clipped.':'')+' Context is limited to this excerpt.'));
      const open=element('button','',request.whole?'Open cited excerpt':'Go to cited quote');open.type='button';
      open.onclick=()=>{
       if(!canNavigate()||!reading.contains(open)||!evidence.contains(open)||Date.now()<openedAt||Date.now()-openedAt>=300000)return;
       contexts.forEach((d,i)=>d.open=i===s.index);
       const target=contexts[s.index];
       (request.whole?target.children[0]:target.querySelector?.('mark')||target.children[0]).focus();
      };
      evidence.append(open);evidence.scrollIntoView?.({block:'nearest'});
      return 'Source details shown in private results.';
     }
     const recentMatches=new Map();
     let hits=[],position=0,advance=null,navigate=null;
     function clearMatches(){
      recentMatches.clear();speechIndex.clear();term.value='';setMode(false);
     }
     function resetFinder(){
      forgetSelection();hits=[];position=0;advance=null;navigate=null;result.replaceChildren();tools.replaceChildren();
     }
     function control(label,run){
      const button=element('button','',label);
      button.type='button';button.onclick=()=>{if(live()&&finder.contains(button))run();};
      return button;
     }
     // Only comparison keys are normalized. Offsets always span original UTF-16 text.
     const speechIndex=new Map();
     const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
     const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
     function speechTokens(value){
      const parts=Array.from(value.matchAll(/(?:[+−-]?\.?(?=\p{N}))?[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'][\p{L}\p{M}]+|[.,]\p{N}+)*%?|%/gu),
       m=>({key:m[0].normalize('NFC').toLowerCase().replace(/’/g,"'").replace(/−/g,'-'),start:m.index,end:m.index+m[0].length}));
      const output=[];
      const key=i=>parts[i]?.key;
      const gap=i=>value.slice(parts[i-1].end,parts[i].start);
      const adjacent=i=>!!parts[i]&&/^[\s-]*$/.test(gap(i));
      for(let i=0;i<parts.length;i++){
       const start=parts[i].start;
       let word=key(i);
       // Join only known study names, so ordinary single words stay distinct.
       if(/^[a-z]$/.test(word)&&parts[i+2]&&/^[.\s]*$/.test(gap(i+1))&&/^[.\s]*$/.test(gap(i+2))){
        const study=word+key(i+1)+key(i+2);
        if(/^(?:[eshw]ma|rsi|atr)$/.test(study)){word=study;i+=2;}
       }
       const unit=small.indexOf(word),ten=tens.indexOf(word);
       if(unit>=0)word=String(unit);
       if(ten>=0){
        const ones=small.indexOf(key(i+1));
        const add=ones>0&&ones<10&&adjacent(i+1);
        word=String((ten+2)*10+(add?ones:0));
        if(add)i++;
       }
       if(/^[+-]?\d+$/.test(word)&&key(i+1)==='point'&&adjacent(i+1)){
        let fraction='',j=i+2;
        while(adjacent(j)){
         const digit=small.indexOf(key(j));
         if(digit>=0&&digit<=9)fraction+=digit;
         else if(/^\d+$/.test(key(j)))fraction+=key(j);
         else break;
         j++;
        }
        if(fraction){word+='.'+fraction;i=j-1;}
       }
       if(/^[+-]?(?:\d+(?:[.,]\d+)*|\.\d+)%?$/.test(word)){
        if(!word.endsWith('%')&&['percent','%'].includes(key(i+1))&&adjacent(i+1)){word+='%';i++;}
        const prior=output.at(-1);
        if(!/^[+-]/.test(word)&&prior&&['minus','plus'].includes(prior.key)&&/^\s+$/.test(value.slice(prior.end,start))){
         output.pop();output.push({key:(prior.key==='minus'?'-':'+')+word,start:prior.start,end:parts[i].end});continue;
        }
       }
       output.push({key:word,start,end:parts[i].end});
      }
      return output;
     }
     function* findSpans(source,phrase,words){
      if(!words){
       for(let at=source.excerpt.indexOf(phrase);at!==-1;at=source.excerpt.indexOf(phrase,at+1))yield [at,at+phrase.length];
       return;
      }
      if(!speechIndex.has(source))speechIndex.set(source,speechTokens(source.excerpt));
      const tokens=speechIndex.get(source);
      for(let i=0;i+words.length<=tokens.length;i++){
       if(words.every((word,j)=>word===tokens[i+j].key))yield [tokens[i].start,tokens[i+words.length-1].end];
      }
     }
     let speech=false;
     const mode=control('Speech-friendly matching',()=>{
      setMode(!speech);
      if(term.value.trim())search.onclick();
     });
     function setMode(enabled){
      speech=enabled;resetFinder();
      mode.setAttribute('aria-pressed',String(enabled));
      mode.textContent=enabled?'Switch to exact matching':'Speech-friendly matching';
      term.placeholder=enabled?'Words in order, e.g. E M A twenty':'Exact phrase, including case';
      term.setAttribute('aria-label',enabled?'Speech-friendly wording in displayed excerpts':'Exact wording in displayed excerpts');
     }
     setMode(false);
     function matchIndex(hits){
      const files=new Map();
      hits.forEach(({source},i)=>{
       if(!files.has(source.file))files.set(source.file,i);
      });
      const positions=[...files.values()];
      const jumps=new Map();
      positions.forEach((start,i)=>jumps.set(hits[start].source.file,{
       next:positions[(i+1)%positions.length],previous:positions[(i+positions.length-1)%positions.length]
      }));
      return {hits,jumps,position:0};
     }
     function lookupPhrase(phrase,words){
      const cacheKey=words?'speech:'+JSON.stringify(words):'exact:'+phrase;
      const cached=recentMatches.get(cacheKey);
      if(cached){
       recentMatches.delete(cacheKey);recentMatches.set(cacheKey,cached);
       return cached;
      }
      const hits=[];
      const seen=new Map();
      for(const source of sources){
       for(const [at,end] of findSpans(source,phrase,words)){
        const key=JSON.stringify([source.file,source.offset+at,source.offset+end]);
        const quoted=at>=source.start&&end<=source.end;
        const prior=seen.get(key);
        if(prior!==undefined){
         // Prefer an actual citation over the same location in surrounding context.
         if(quoted&&!hits[prior].quoted)hits[prior]={source,at,end,quoted};
         continue;
        }
        seen.set(key,hits.length);hits.push({source,at,end,quoted});
       }
      }
      const entry={all:matchIndex(hits),quoted:null};
      if(recentMatches.size>=6)recentMatches.delete(recentMatches.keys().next().value);
      recentMatches.set(cacheKey,entry);
      return entry;
     }
     const search=control('Find wording',()=>{
      resetFinder();
      const phrase=term.value;
      if(!phrase.trim()||phrase.length>120){
       result.append(element('p','','Enter 1 to 120 characters, including the original capitalization.'));return;
      }
      const words=speech?speechTokens(phrase).map(t=>t.key):null;
      if(words&&!words.some(word=>/[\p{L}\p{N}]/u.test(word))){
       result.append(element('p','','Enter a word or number. Use exact matching to find punctuation alone.'));return;
      }
      const entry=lookupPhrase(phrase,words);
      if(!entry.all.hits.length){
       result.append(element('p','',speech?'No matching word sequence in the displayed excerpts. Try fewer words or switch to exact matching.':'No exact match in the displayed excerpts. Check capitalization and spacing. Other parts of your files were not searched.'));return;
      }
      renderMatches(phrase,entry,false);
     });
     function renderMatches(phrase,entry,quoted){
      if(term.value!==phrase)return;
      resetFinder();
      const bucket=quoted?(entry.quoted??=matchIndex(entry.all.hits.filter(hit=>hit.quoted))):entry.all;
      hits=bucket.hits;
      const files=bucket.jumps;
      navigate=request=>{
       if(!live()||term.value!==phrase)return 'Find wording in the displayed excerpts first.';
       const {action}=request;
       if(action==='quotes'||action==='all')renderMatches(phrase,entry,action==='quotes');
       else if(!hits.length)return 'No matches in this view. Try “all matches”.';
       else if(action==='locate'){locate.onclick();return 'Source opened in private results.';}
       else if(action==='nextFile'||action==='previousFile'){
        if(files.size<2)return 'Only one matching file in this view.';
        fileJump(action==='nextFile'?'next':'previous');
       }else{
        const i=action==='number'?(request.index===Infinity?hits.length:request.index)-1:position+(action==='next'?1:-1);
        if(!hits[i])return action==='number'?'Choose a match from 1 to '+hits.length+'.':'No more matches in that direction.';
        show(i);
       }
       result.scrollIntoView?.({block:'nearest'});
       return 'Updated private matches.';
      };
      const scope=control(quoted?'All matches':'Quoted matches only',()=>renderMatches(phrase,entry,!quoted));
      if(!hits.length){
       tools.append(scope);result.append(element('p','','No matches entirely inside the quoted passages. Check all matches for surrounding context.'));return;
      }
      const previous=control('Previous match',()=>show(position-1)),next=control('Next match',()=>show(position+1));
      const fileJump=direction=>show(files.get(hits[position].source.file)[direction]);
      const another=control('Next file',()=>fileJump('next'));
      const priorFile=control('Previous file',()=>fileJump('previous'));
      const locate=control('Open matching excerpt',()=>{
       const hit=hits[position];if(!hit||term.value!==phrase)return;
       forgetSelection();selected={...hit,match:true,phrase,speech};
       contexts.forEach((d,i)=>d.open=i===hit.source.index);
       contexts[hit.source.index].children[0].focus();
      });
      const navigation=[previous,next,...(files.size>1?[priorFile,another]:[]),locate,scope];
      tools.append(...navigation);
      function show(i){
       if(!live()||!tools.contains(previous)||!hits[i]||term.value!==phrase)return;
       bucket.position=position=i;previous.disabled=i===0;next.disabled=i===hits.length-1;
       const {source,at,end}=hits[i],absolute=source.offset+at;
       forgetSelection();selected={source,at,end,match:true,phrase,speech};
       const region=at>=source.start&&end<=source.end?'Inside the quoted passage':
        end<=source.start?'Before the quoted passage':at>=source.end?'After the quoted passage':'Crosses the quote boundary';
       const text=element('p'),start=Math.max(0,at-100),stop=Math.min(source.excerpt.length,end+100);
       text.append(source.excerpt.slice(start,at),element('mark','',source.excerpt.slice(at,end)),source.excerpt.slice(end,stop));
       result.replaceChildren();
       result.append(element('strong','','Match '+(i+1)+' of '+hits.length+' • '+files.size+' file'+(files.size===1?'':'s')),
        element('p','',source.file+' • result '+(source.index+1)+' • characters '+absolute+'–'+(source.offset+end-1)),
        element('small','',region+(speech?' • speech-friendly match, original wording shown':'')+(source.clipped?' • excerpt clipped':'')),text);
      }
      advance=delta=>show((position+delta+hits.length)%hits.length);
      show(bucket.position);
     }
     term.oninput=resetFinder;
     term.onkeydown=event=>{
      if(event.isComposing)return;
      if(event.key==='Enter'||event.key==='Escape'){
       event.preventDefault();event.stopPropagation();
       if(!live()||event.repeat)return;
       if(event.key==='Enter'){
        if(advance)advance(event.shiftKey?-1:1);else search.onclick();
       }else{clearMatches();finder.open=false;summary.focus();}
      }
     };
     finder.ontoggle=()=>{if(!finder.open)clearMatches();};
     finder.append(summary,element('p','','Search only these displayed excerpts. Matching words alone do not verify a claim.'),
      element('small','','Enter finds the next match. Shift+Enter goes back. Recent phrases resume here until you clear or close the finder.'),
      mode,element('small','','Optional matching ignores case and punctuation between words. Try “E M A twenty” or “minus one point two five percent”.'),
      term,search,control('Clear searches',()=>{clearMatches();term.focus();}),tools,result);
     reading.followup=request=>{
      const age=Date.now()-openedAt;
      if(!request.links?.turn)planTalk=null;
      const expired=age<0||age>=300000;
      if(ruleTalk&&(expired||request.detail!=='rule'))evidence.replaceChildren();
      if(expired)reading.releaseCitationLayer?.();
      if(expired&&checklistReportPanel){
       // Revoke the report and its buttons without changing an unrelated conflict cursor.
       reading.followup.ruleReview=null;reading.followup.indicatorReview=null;
       reading.followup.resultView?.revoke();
       checklistReportPanel.replaceChildren();checklistReportPanel=null;
      }
      if(request.detail!=='rule'||age<0||age>=300000)ruleTalk=null;
      if(age<0||age>=300000){resetComparison?.(true);planTalk=null;orderTarget=null;blockerReview=null;recovery=null;return 'Open fresh private Library results to continue.';}
      if(!canNavigate()||!reading.contains(finder))
       return 'Open fresh private Library results to continue.';
      if(request.action==='chartCitations'){
       if(request.ids)return compareChartCitations(request.ids,request.question);
       const session=reading.followup.citationReview;
       if(!session||!reading.contains(session.box))return 'Preview selected citations first.';
       return session.answer(request.question,request.correct,request.conflict,request.together,request.history)||'Citation evidence shown in private results.';
      }
      if(request.action==='indicatorReview'){
       const review=reading.followup.indicatorReview;
       if(!review||!reading.contains(review.box))return indicatorReview(request.question);
       return review.turn(request.question)||'Indicator review shown in private results.';
      }
      if(request.action==='ruleReview'){
       const session=reading.followup.ruleReview;
       if(!session||!reading.contains(session.box))return 'Preview a selected quote first.';
       return session.answer(request.mode,request.question)||'Rule review shown in private results.';
      }
      if(request.action==='sourceChart')return previewSourceRules(request.closed===true,request.depth,request.ordered===true);
      if(request.action==='explain')return explainSelection(request);
      if(['pair','shared','left','right','sourceA','sourceB','figures','study'].includes(request.action))
       return compareTurn?compareTurn(request):'Choose a view with two verified passages.';
      if(request.action==='clear'){clearMatches();finder.open=false;return 'Private excerpt search cleared.';}
      if(request.action==='find'&&request.phrase.trim()&&request.phrase.length<=120&&!/[\r\n]/.test(request.phrase)){
       finder.open=true;setMode(request.speech);term.value=request.phrase;search.onclick();
       result.scrollIntoView?.({block:'nearest'});
       return 'Search shown in private results.';
      }
      if(request.action==='help'||request.action==='find'||!navigate)
       return 'Try “find "Gold" in these excerpts” with up to 120 characters.';
      return navigate(request);
     };
     finder.append(element('small','','Ask “Compare steps 1 and 2 in this excerpt” to inspect exact figures and conditions.'));
     finder.append(element('small','','Ask “Which step mentions 5% in this excerpt?” or “Which steps have exceptions?”'));
     finder.append(element('small','','Ask “Which steps reference other steps?” or “Trace prerequisites for step 3”.'));
     finder.append(element('small','','Ask “What is ready to do next?” or “Why is step 3 blocked?” to check your marks against the text.'));
     finder.append(element('small','','Ask “Suggest an order for step 4” to see a checklist suggestion without running anything.'));
     finder.append(element('small','','Ask “Do steps 1 and 2 conflict?” to review opposing instructions and exceptions.'));
     finder.append(element('small','','Ask “Audit the checklist for conflicts” and “Next conflict” to review up to 120 pairs per batch.'));
     finder.append(element('small','','Ask “Can I finish step 4 in 20 minutes?” and supply missing estimates with “Step 2 takes 5 minutes”.'));
     finder.append(element('small','','Try “What fits first?”, “Restore previous scenario” or “Compare routes to steps 2 and 4”.'));
     finder.append(element('small','','Try “Plan steps 2 and 4 together in 20 minutes” to count shared work once.'));
     finder.append(element('small','','Ask “Review blockers for steps 3, 4 and 5” or “Which step unblocks the most?”'));
     finder.append(element('small','','Try “Preview step 3 first”, “What fits differently?” or “Undo priority” in a checklist plan.'));
     finder.append(element('small','','Try “What if step 2 takes 10 minutes longer?” or “Undo delay” to preview timing changes.'));
     finder.append(element('small','','Ask “What if I cannot complete step 2?” to review independent work and blocked targets.'));
     finder.append(element('small','','Try “What if steps 1 and 2 are unavailable?” or “Step 3 is also unavailable”.'));
     finder.append(element('small','','During recovery, try “Fastest path to step 4” and “Assume step 2 returns in 10 minutes”.'));
     finder.append(element('small','','After a pause, ask “Where did I leave off?” or “Show plan handover for step 4” in these open results.'));
     reading.followup.hasWork=()=>!!(orderTarget||blockerReview||recovery||reading.followup?.hasChecklist?.());
     reading.followup.hasComparison=hasComparison;
     reading.followup.clearComparison=resetComparison;
     finder.append(element('small','','Ask “Does this rule apply if load is 5 kg and count is 2?” for a private walkthrough.'));
     reading.followup.hasPlan=()=>!!planTalk;
     reading.followup.guidedReply=guidedReply;
     reading.followup.hasRule=()=>!!ruleTalk;
     reading.followup.leavePlan=()=>{if(ruleTalk)evidence.replaceChildren();planTalk=null;ruleTalk=null;};
     reading.followup.ruleSource=index=>sources.some(s=>s.index===index);
     reading.followup.quotedList=index=>sources.some(s=>s.index===index&&/(?:^|\s)(?:step[ \t]+\d{1,3}[:.)–—-]|\d{1,3}[.)]|\(\d{1,3}\))\s/i.test(s.excerpt.slice(s.start,s.end)));
     reading.followup.openList=index=>{
      const age=Date.now()-openedAt;
      if(age<0||age>=300000){evidence.replaceChildren(element('p','','Open fresh private Library results to continue.'));return;}
      if(selected?.source.index!==index||selected.match)selectPassage(index);
      reading.followup({action:'explain',detail:'steps',scope:'quote',check:'panel',panel:true});
     };
     reading.followup.hasStep=()=>stepCursor!==null;
     reading.followup.hasChecklist=()=>{
      const source=selected?.source||(data.rows.length===1&&!finder.open?sources[0]:null);
      return !!source&&checklists.get(source)?.active===true;
     };
     finder.append(element('small','','Ask “List the steps in this quote” or “What comes after step 2 in this passage?”'));
     finder.append(element('small','','In Ask, type “find "your phrase" in these excerpts”, “next match” or “open matching excerpt”.'));
     finder.append(element('small','','Ask “Which file is this match from?” or “Show the quote boundaries”.'));
     reading.append(finder,evidence);
    }
   }
   for(const row of data.rows){
    const article=element('article','ac-vault-file'),details=element('details'),body=element('p');
    article.tabIndex=-1;articles.push(article);contexts.push(details);
    const index=articles.length-1;
    const action=(label,run)=>{
     const button=element('button','',label);button.type='button';
     button.onclick=()=>{
      if(!canNavigate()||!reading.contains(article))return;
      run();
     };
     article.append(button);
    };
    const start=row.quoteOffset-row.offset;
    let highlight;
    if(Number.isInteger(start)&&start>=0&&row.quote&&row.excerpt.slice(start,start+row.quote.length)===row.quote){
     highlight=element('mark','',row.quote);highlight.tabIndex=-1;
     body.append(row.excerpt.slice(0,start),highlight,row.excerpt.slice(start+row.quote.length));
    }else body.textContent=row.excerpt;
    details.append(element('summary','',row.clipped?'View context (first 1,400 characters)':'View context'),body);
    article.append(element('small','',row.file+' • passage starts at character '+row.quoteOffset+(row.partial?' • partial match':'')),element('p','',row.quote),details);
    if(highlight&&reading.followup?.ruleSource?.(index)&&data.rows.length>1)
     article.append(element('small','','Citation '+(index+1)+' • Ask “Compare chart rules in citations 1 and 2”.'));
    if(highlight)action('Locate passage',()=>{selectPassage(index);details.open=true;highlight.focus();});
    if(highlight&&reading.followup?.ruleSource?.(index)&&/\b(?:ema|sma|wma|hma|rsi|atr)\b/i.test(row.quote))
     action('Review indicator requirements',()=>{selectPassage(index);reading.followup({action:'indicatorReview',question:'review indicator requirements'});});
    if(highlight&&reading.followup?.ruleSource?.(index)&&/\b(?:ema|rsi)\b/i.test(row.quote)){
     action('Preview closed-bar sequence',()=>{selectPassage(index);reading.followup({action:'sourceChart',closed:true,ordered:true});});
     action('Preview same-bar checklist',()=>{selectPassage(index);reading.followup({action:'sourceChart',closed:true,depth:20});});
     action('Preview closed candle rules',()=>{selectPassage(index);reading.followup({action:'sourceChart',closed:true});});
    }
    if(highlight&&reading.followup?.ruleSource?.(index))action('Preview rules against chart',()=>{
     selectPassage(index);reading.followup({action:'sourceChart'});
    });
    if(highlight&&reading.followup?.quotedList?.(index))action('Open quoted checklist',()=>reading.followup.openList(index));
    if(data.rows.length>1)action('Only this context',()=>{
     selectPassage(index);
     for(const context of contexts)context.open=context===details;
     details.children[0].focus();
    });
    if(row.comparison){
     article.append(element('strong','',row.comparison));
     if(index>0)action('Compare contexts',()=>{
      for(const [i,context] of contexts.entries())context.open=i===0||i===index;
      articles[0].focus();
     });
    }
    if(row.missing?.length)article.append(element('small','','Missing search terms — '+row.missing.join(', ')));
    if(row.also?.length)article.append(element('small','','Same passage also found in '+row.also.join(' · ')));
    reading.append(article);
   }
   if(focusInside&&identityReady&&!disposed&&!document.hidden&&!panel.hidden)close.focus({preventScroll:true});
  }
 });
 localOnly.addEventListener('change',()=>{clearLessons();leaveStrategy(true);reader?.reset();});
 const deskReview=window.AureumPetDesk?.readingReview?.();
 function pausedSource(id){
  if(!identityReady||disposed)return null;
  if(id==='page'){
   if(typeof pageRun==='undefined'||!pageRun||pageRun.paused==null||localOnly.checked||retryPage.hidden)return null;
   const age=Date.now()-pageRun.paused;
   if(!Number.isFinite(age)||age<0||age>=300000||pageRun.url!==location.href||
      pageRun.adapter!==window.AureumPageCompanion||pageRun.target!==pageTarget())return null;
   return {token:pageRun.attempt,remainingMs:300000-age};
  }
  if(id==='reflection')return coach?.pausedReview?.();
  if(id==='journal')return proactive?.pausedReview?.();
  if(id==='feedback')return proactive?.pausedFeedback?.();
  if(id==='quiz')return vault&&!localOnly.checked?window.AureumSaturnStrategy?.pausedQuiz?.(petWorld):null;
  if(id==='price')return deskReview?.pausedReview?.();
  if(!chartPage)return null;
  if(id==='goal')return window.AureumSaturnPlanner?.pausedGoalCheck?.(petWorld);
  if(id==='timeframe')return window.AureumSaturnMtf?.pausedReview?.(petWorld);
  if(id==='controls')return window.AureumSaturnControl?.pausedReview?.({previewScope:petWorld,page:window.AureumPageCompanion});
  if(id==='plan')return window.AureumSaturnPlanner?.pausedReview?.(petWorld);
  if(id==='indicator')return window.AureumSaturnIndicators?.pausedReview?.(petWorld);
  return null;
 }
 function pausedProgress(id,token){
  if(!token||pausedSource(id)?.token!==token)return null;
  if(id==='page'){
   const n=pageRun.index+1;
   return pageRun.index+' of '+pageRun.actions.length+' steps confirmed. '+(pageRun.reason==='data'?
    'Step '+n+' needs chart data.':pageRun.reason?'Step '+n+' is unconfirmed. Check the page before retrying.':'Paused before step '+n+'.');
  }
  if(id==='reflection')return coach?.pausedProgress?.(token);
  if(id==='journal'||id==='feedback')return proactive?.pausedProgress?.(token);
  if(id==='price')return 'Two recorded readings ready to compare. No new prices requested.';
  if(id==='quiz')return window.AureumSaturnStrategy?.pausedQuizProgress?.(petWorld,token);
  if(id==='goal')return window.AureumSaturnPlanner?.pausedGoalProgress?.(petWorld,token);
  if(id==='plan')return window.AureumSaturnPlanner?.pausedPlanProgress?.(petWorld,token);
  if(id==='indicator')return window.AureumSaturnIndicators?.pausedProgress?.(petWorld,token);
  if(id==='timeframe')return window.AureumSaturnMtf?.pausedProgress?.(petWorld,token);
  if(id==='controls')return window.AureumSaturnControl?.pausedControlProgress?.({previewScope:petWorld,page:window.AureumPageCompanion},token);
  return null;
 }
 const pausedMenu=window.AureumSaturnTalk?.reviewMenu?.(pausedSource,Date.now,pausedProgress);
 async function resumeSelectedReview(selection){
  const {id,token,variant}=selection;
  const quizChoice=id==='quiz'&&['missed questions','unanswered questions','next unanswered question'].includes(variant);
  const controlChoice=id==='controls'&&['blocker','pending question','first skipped step','last reachable step'].includes(variant);
  if(variant!==undefined&&!quizChoice&&!controlChoice)return null;
  // Only the original owner can resume a review. Never send a menu entry
  // or a private reflection through free-form command interpretation.
  if(!token||pausedSource(id)?.token!==token)return null;
  if(id==='page'){
   const summary=pausedProgress(id,token);
   if(!summary)return null;
   const rest=pageRun.actions.slice(pageRun.index).map((a,i)=>(i+pageRun.index+1)+'. '+pageActionName(a));
   const hint=pageRun.reason?'Check step '+(pageRun.index+1)+' first.':'Say “run the next page step” to continue one step at a time.';
   return {text:[summary,...rest,hint,'Nothing ran.'].join('\n')};
  }
  if(id!=='controls')window.AureumSaturnControl?.leaveReview?.(petWorld);
  if(id!=='timeframe')window.AureumSaturnMtf?.leaveReview?.(petWorld);
  if(id!=='plan'&&id!=='goal')window.AureumSaturnPlanner?.release?.(petWorld);
  if(id==='quiz'){
   const strategy=window.AureumSaturnStrategy;
   const suffix=quizChoice?(variant==='next unanswered question'?' at the ':' with ')+variant:'';
   const task=strategy?.turn?.('resume strategy quiz'+suffix,petWorld,libraryApi);
   return task?runChartTask(task,strategy):null;
  }
  window.AureumSaturnStrategy?.release?.(petWorld);
  if(id==='feedback')return proactive.heard('resume feedback review');
  if(id==='reflection'){
   coach.heard('resume reflection');
   return coach.practiceFollowup('resume reflection');
  }
  if(id==='journal')return proactive.heard('resume journal review');
  if(id==='price')return {text:deskReview.follow('resume price review')};
  const page=window.AureumPageCompanion;
  const command={
   plan:[window.AureumSaturnPlanner,'resume plan review'],
   goal:[window.AureumSaturnPlanner,'resume goal check'],
   indicator:[window.AureumSaturnIndicators,'resume the indicator comparison'],
   timeframe:[window.AureumSaturnMtf,'resume timeframe review'],
   controls:[window.AureumSaturnControl,'resume controls review'+(controlChoice?' at the '+variant:''),{previewScope:petWorld,page,
     cancelled:()=>disposed||!identityReady||window.AureumPageCompanion!==page}]
  }[id];
  if(!command)return null;
  const [owner,words,env=petWorld]=command;
  const task=owner?.turn(words,env);
  if(task)return task.run();
  return null;
 }
 let strategyEpoch=0;
 function leaveStrategy(purge=false){
  strategyEpoch++;
  const owner=window.AureumSaturnStrategy;
  if(purge&&owner?.drop)owner.drop(petWorld);
  else owner?.release?.(petWorld);
 }
 const greetingHeading=hello.querySelector('b'),defaultGreeting=greetingHeading.textContent;
 function refreshGreeting(){if(brain?.greeting)greetingHeading.textContent=brain.greeting(defaultGreeting);}
 refreshGreeting();
 let trendHelp=null;
 function resetConversation(){endSwingWatch();if(typeof chartScriptAlertsTurn==='function')chartScriptAlertsTurn.pending?.abort();if(typeof chartScriptsTurn==='function')chartScriptsTurn.pending?.abort();if(typeof chartRulesTurn==='function')chartRulesTurn.pending?.abort();window.AureumSaturnMap?.stop?.();message.delivery?.reset();message.opening=!!message.delivery;pausedMenu?.clear();deskReview?.clear();leaveStrategy(true);clearTrendHelp();window.AureumPetTasks?.clearSetupQuestion?.(petWorld);window.AureumSaturnPlanner?.drop?.(petWorld);window.AureumSaturnControl?.drop?.(petWorld);window.AureumSaturnIndicators?.drop?.(petWorld);window.AureumSaturnMtf?.release(petWorld);talk?.reset();coach?.release();proactive?.release();live?.stopDictation?.();reader?.reset();brain?.remember(null);lastDesk=null;talked=[];try{sessionStorage.removeItem(talkKey);}catch{}moods?.voice?.reset();clearRecovery();history=[];log.replaceChildren();lastTask='';latestReply='';message.replayAllowed=false;copy.disabled=true;refreshJump();}
 stop.onclick=stopActive;
 // Short, complete social turns in a live call don't need a planner, a
 // market snapshot or a saved conversation. Never match an extra request.
 function spokenCourtesy(raw){
  if(typeof raw!=='string'||raw.length>80||/[\r\n]/.test(raw))return '';
  const q=raw.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'')
   .replace(/^(?:hey )?saturn[, ]+/,'').replace(/,? saturn$/,'');
  if(/^(?:hello|hi|hey)(?: there)?$/.test(q))return 'Hey, I’m here. What’s on your mind?';
  if(/^good (?:morning|afternoon|evening)$/.test(q))return 'Good '+q.slice(5)+'. How’s it going?';
  if(/^(?:are you (?:still )?there|you there|are you listening)$/.test(q))return 'I’m here. Go ahead.';
  if(/^can you hear me(?: now)?$/.test(q))return 'I got that question. Go ahead.';
  if(/^(?:thank you|thanks)(?: so much| a lot| very much| mate)?$/.test(q))return 'You’re welcome.';
  if(/^(?:see you later|good ?night|goodbye|bye for now)$/.test(q))return /^good ?night$/.test(q)?'Good night. Sleep well.':'See you later.';
  return '';
 }
 async function prepareTalk(q,includeMarket=true){
  const controller=new AbortController();
  planning=controller;stop.hidden=false;
  let timer;
  const interrupted=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(''),{once:true}));
  // The public desk is mounted on window. The request-local skills binding
  // inside ask() is not in scope here. Never pass the prompt to the desk.
  const optional=includeMarket?Promise.race([
   Promise.resolve().then(()=>controller.signal.aborted?'':window.AureumPetDesk?.mood?.()||'').catch(()=>''),
   new Promise(resolve=>{timer=setTimeout(()=>resolve(''),180);}),interrupted
  ]):'';
  try{
   let deadline;
   const saving=vault?.begin(q,controller.signal);
   const firstSaved=await Promise.race([saving,interrupted,new Promise((_,reject)=>{
    Promise.resolve().then(()=>{deadline=setTimeout(()=>reject(Error('Chat storage took too long.')),8000);});
   })]).catch(error=>{
    if(!controller.signal.aborted)throw error;
    return false;
   }).finally(()=>clearTimeout(deadline));
   if(controller.signal.aborted||disposed||!identityReady)return null;
   const now=await optional;
   if(controller.signal.aborted||disposed||!identityReady)return null;
   return {firstSaved,now:typeof now==='string'?now:''};
  }catch(error){
   if(controller.signal.aborted||disposed||!identityReady)return null;
   controller.abort();throw error;
  }finally{
   clearTimeout(timer);
   if(planning===controller){planning=null;stop.hidden=true;}
  }
 }
 async function getPlan(payload){
  const controller=new AbortController();planning=controller;stop.hidden=false;
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},payload?.talk?12000:30000);
  try{
   const cancelled=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}));
   const plan=await Promise.race([api(payload,controller.signal),cancelled]);
   if(controller.signal.aborted)throw Error('Planning stopped');
   return plan;
  }catch(error){
   if(!controller.signal.aborted)throw error;
   if(timedOut)throw Error('Planning timed out. No workspace actions were applied.');
   return null;
  }finally{clearTimeout(timer);if(planning===controller){planning=null;stop.hidden=true;}}
 }
 // Per-tab, account-scoped continuity. No code or account records are stored here.
 const key='aureum-companion-dialog-v1:'+who.u;
 // the talk itself: what was typed to the companion in conversation and what it answered. In this tab only, for an hour; never a desk figure
 const talkKey='aureum.pet.talk.v1:'+who.u;
 try{const t=JSON.parse(sessionStorage.getItem(talkKey)||'null');if(t&&Date.now()-t.at<36e5&&Array.isArray(t.turns))talked=t.turns.filter(x=>x&&['user','pet'].includes(x.role)&&typeof x.text==='string').slice(-10);}catch{}
 const keepTalk=(q,r)=>{talked=talked.concat({role:'user',text:q.slice(0,500)},{role:'pet',text:r.slice(0,500)}).slice(-10);try{sessionStorage.setItem(talkKey,JSON.stringify({at:Date.now(),turns:talked}));}catch{}};
 try{const stored=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(stored))history=stored.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.text==='string').slice(-8).map(x=>({role:x.role,text:x.text.slice(0,600)}));}catch{}
 function message(role,value,remember=true,persist=true,transient=!remember,silent=false,routeStatus=null,spokenLead=null,playback=null){if(disposed||!identityReady)return;const follow=role==='user'||nearLatest(),previous=follow?0:log.scrollTop;const text=String(value||'').slice(0,5000),row=element('div','ac-message');row.dataset.role=role;if(transient)row.dataset.transient='true';row.append(element('small','',role==='user'?'You':name),element('span','',text));if(careMute){row.hidden=true;row.style.display='none';remember=false;transient=false;silent=true;}
  // A new turn supersedes the previous drawing choices, including unrelated replies.
  if(typeof chartRoutineTurn==='function')chartRoutineTurn.links?.get(log.lastElementChild)?.controls?.remove?.();
  log.append(row);let removed=0;while(log.children.length>30){if(!follow)removed+=log.firstElementChild.offsetHeight+8;const controls=swingTurn.watch?.controls;
   if(controls?.parentNode===log.firstChild){
    const target=Array.from(log.children).slice(1).reverse().find(item=>item.dataset.role==='assistant');
    target?.append(controls);
   }
   log.firstChild.remove();}if(follow||role==='user')scrollLatest();else{log.scrollTop=Math.max(0,previous-removed);refreshJump();}const timing=message.delivery?.delivered(role,!!text&&!careMute&&!silent&&(remember||transient)&&!routeStatus?.private&&!playback?.private&&!playback?.replay);if(role==='assistant')message.replayAllowed=!!text&&!careMute&&!silent&&(remember||transient)&&!routeStatus?.private&&!playback?.private&&(!spokenLead||spokenLead===text);if(role==='assistant'&&!careMute){if(!silent&&(remember||transient)){const restricted=routeStatus?.private||playback?.private;if(!restricted||spokenLead&&spokenLead!==text){if(live?.on())live.reply(restricted?spokenLead:routeStatus==null&&spokenLead||text,routeStatus);else moods?.voice?.reply(spokenLead||text,restricted?{private:true}:timing?{...playback,...timing}:playback);}}latestReply=text;copy.disabled=!text;}
 if(remember){history.push({role,text:text.slice(0,600)});history=history.slice(-8);if(vault){if(persist)vault.record(role,text).catch(()=>{});}else try{sessionStorage.setItem(key,JSON.stringify(history));}catch{}}}
 history.forEach(x=>message(x.role,x.text,false,false,false));
 function visibleText(selector){
  const n=document.querySelector(selector);
  return n&&n.getClientRects().length&&!n.closest('[hidden]')?n.textContent.trim().slice(0,100):'';
 }
 function context(paint=true){let data={page:pages[route]||'Aureum workspace',route,capabilities:['page navigation','conversation']};try{const adapter=window.AureumPageCompanion;if(adapter)data={...data,...displayContext(adapter.context()||{}),route};}catch{}
  // Only collect approved display fields. Never read arbitrary page text, accounts or source.
  if(data.page==='Markets'){
   const market=visibleText('#m-name'),price=visibleText('#m-px');
   if(market&&!/loading/i.test(market))data.market=market;
   data.section=visibleText('#mk-grid [role=tab][aria-selected=true]');
   if(data.market&&/\d/.test(price))data.quote=['Displayed '+price,visibleText('#m-chg'),visibleText('#m-time')].filter(Boolean).join(' · ');
  }
  if(data.page==='Equinox')data.section=visibleText('header.top .hdr-sw [data-hz][aria-current=page]')||visibleText('.view:not([hidden]) > .desk-sw [aria-current=page]');
  if(data.page==='Macro Desk')data.section=visibleText('nav.toc [aria-current=true]');
  if(paint){const called=data.market&&window.AureumPetDesk?.called?.(data.market)||data.market;ctx.textContent=(data.page==='Equinox'?'Desk':data.page)+(called?' · '+called:'')+(data.frame?' · '+data.frame:'');ctx.title=ctx.textContent;}return data;}
 // the desk at a glance under the greeting: gold and the session that is open or next, read when the window opens. Nothing shows when it cannot be read
 const glance=element('div','ac-glance');glance.hidden=true;hello.append(glance);let glanced=0,goldNow='';
 async function lookAround(){
  if(log.children.length||Date.now()-glanced<60000)return;glanced=Date.now();
  let now='';try{now=await window.AureumPetDesk?.mood()||'';}catch{}
  if(disposed||!identityReady)return;
  const gold=/Gold (?:is|closed at) ([\d,.]+)(?: on [^,]+)?, (up|down) ([\d.]+)%/.exec(now),open=[...now.matchAll(/(Asia|London|New York): open, closes in ([\dhm ]+)/g)].pop(),soon=/(Asia|London|New York): opens in ([\dhm ]+)/.exec(now);
  const chip=(label,value,tone,cmd)=>{const b=element('button');b.type='button';b.append(element('i','',label+' '),element('b','',value+' '),element('em',tone[0],tone[1]));b.onclick=()=>ask(cmd);return b;};
  goldNow=gold?gold[0].replace(/ on [^,]+/,'')+'.':'';const list=[];
  if(gold)list.push(chip('Gold',gold[1],[gold[2]==='up'?'ac-up':'ac-down',(gold[2]==='up'?'+':'−')+gold[3]+'%'],'gold price'));
  if(open||soon){const x=open||soon;list.push(chip(x[1],open?'open':'opens in '+x[2].trim(),[open?'ac-live':'',open?x[2].trim()+' left':''],'when does London open'));}
  glance.replaceChildren(...list);glance.hidden=!list.length;if(!list.length)glanced=0;
 }
 function toggle(on){if(disposed||!identityReady)return;if(!on){live?.stopDictation?.();reader?.reset();}panel.hidden=!on;swingTurn.watch?.dock?.(!on);pet.setAttribute('aria-expanded',String(on));pet.setAttribute('aria-label',(on?'Minimise ':'Open ')+name+' assistant');if(on){refreshGreeting();extra?.open();context();refreshJump();lookAround();vault?.ensure().catch(e=>{if(!disposed)status.textContent=e.message;});if(!vault?.focusView())input.focus({preventScroll:true});}else{options.open=false;closeResearchTools();}}
 function working(on){busy=on;if(!on&&!asking)careMute=false;if(on)moods?.start();else moods?.finish();root.dataset.working=String(on);submit.disabled=on;vault?.setBusy(on);shortcuts.querySelectorAll('button').forEach(b=>b.disabled=on);}
 const chartPage=['/pro','/charts','/charts-pro.html'].includes(route);
 shortcuts.setAttribute('aria-label','Suggested workspace commands');
 for(const [label,cmd] of (chartPage?[['Brief me','Brief me'],['Get ready','Get me ready for this chart'],['Chart layout','Show chart layout'],['Latest backtest','Show the latest chart backtest']]:[['Brief me','Brief me'],['Gold ready','Get me ready for gold'],['Open trades','Open trades'],['Today','How did we do today?'],['Astraea','open Astraea'],['X Charts','open X Charts'],['Macro Desk','open Macro Desk']])){const b=element('button','',label);b.type='button';b.onclick=()=>ask(cmd);shortcuts.append(b);}
 if(chartPage){
  for(const [label,request] of [['Chart colours','list chart themes'],['Chart setups','list my chart setups'],['Timeframes','list my timeframes'],['My indicators','list my chart indicators'],['My watchlists','list my watchlists'],['Demo tickets','list my chart tickets'],['Paper trading','show paper account'],['Condition alerts','list my condition alerts'],['Chart scripts','list my chart scripts'],['Script alerts','list my script alerts'],['Saved drawings','manage Saturn drawings'],['Desktop controls','show chart panel sizes']]){
   const button=element('button','',label);
   button.type='button';
   button.onclick=()=>{
    if(busy||disposed||!identityReady)return;
    options.open=false;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    ask(request);
   };
   conversationTools.append(button);
  }
 }
 if(chartPage&&window.AureumSaturnMap){
  const clearMarks=element('button','','Clear Saturn marks');
  clearMarks.type='button';clearMarks.title='Remove Saturn drawings for the active market and keep your own drawings';
  clearMarks.onclick=()=>{
   if(busy||disposed||!identityReady)return;
   options.open=false;
   if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
   if(localOnly.checked){status.textContent='Turn off “On this page only” to use Saturn drawing controls.';return;}
   ask('clear Saturn drawings');
  };
  conversationTools.append(clearMarks);
  if(window.AureumPageCompanion?.pet?.tradeAvailable?.()){
   for(const [label,q] of [['Demo ticket','open trade panel'],['Open orders','show open orders'],['Trade commands','show trading commands']]){
    const b=element('button','',label);b.type='button';
    b.onclick=()=>{
     if(busy||disposed||!identityReady)return;
     options.open=false;
     if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
     ask(q);
    };
    conversationTools.append(b);
   }
  }
  const tools=element('button','','Mark chart');tools.type='button';tools.setAttribute('aria-expanded','false');shortcuts.prepend(tools);
  let base;
  tools.onclick=()=>{
   if(base){shortcuts.replaceChildren(...base);base=null;tools.classList.remove('ac-map-open');tools.textContent='Mark chart';tools.setAttribute('aria-expanded','false');tools.focus();return;}
   base=[...shortcuts.children];shortcuts.replaceChildren(tools);tools.classList.add('ac-map-open');tools.textContent='Back';tools.setAttribute('aria-expanded','true');
   for(const [label,cmd] of [['Undo drawing','undo Saturn drawing'],['Clear Saturn marks','clear Saturn drawings'],['Key levels','mark the key levels'],['Structure','mark market structure'],['Liquidity','mark the liquidity'],['Support & resistance','mark support and resistance'],['Fair value gaps','mark fair value gaps'],['Supply & demand','mark supply and demand'],['High trend line','draw a trend line through the last two swing highs over 50 candles'],['Low trend line','draw a trend line through the last two swing lows over 50 candles'],['Circle last candle','circle the last candle'],['Trace closes','trace the last 20 closes'],['Highs','mark highs'],['Lows','mark lows'],['Rectangle','draw a rectangle'],['Fibonacci','draw fibonacci over 50 candles'],['Live depth','show live liquidity'],['Liquidation history','show liquidation history'],['Drawing settings','open drawing settings']]){
    const b=element('button','',label);b.type='button';b.title=cmd;
    b.onclick=()=>{if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}tools.click();if(cmd==='clear Saturn drawings')clearMarks.click();else ask(cmd);};
    shortcuts.append(b);
   }
  };
 }
 const nextIdea=element('button','','Next idea');nextIdea.type='button';nextIdea.onclick=()=>{const saved=input.value;ask('What should we do next?');input.value=saved;};shortcuts.append(nextIdea);
 const reviewBox=element('section','ac-review-box');reviewBox.hidden=true;reviewBox.setAttribute('aria-label','Review historical chart backtest');
 const reviewFacts=element('p','ac-status'),approveBacktest=element('button','','Run reviewed backtest'),cancelBacktest=element('button','','Cancel review');
 approveBacktest.type=cancelBacktest.type='button';const reviewControls=element('div','ac-shortcuts');reviewControls.append(approveBacktest,cancelBacktest);reviewBox.append(reviewFacts,reviewControls);
 const refreshBacktest=element('button','','Refresh review');
 refreshBacktest.type='button';reviewControls.append(refreshBacktest);
 let pendingBacktest=null,reviewGeneration=0;
 const reviewNotes=new Map();
 function clearReviewNotes(){for(const note of reviewNotes.values()){note.textContent='';note.hidden=true;}}
 for(const [topic,label] of [['candles','Check candle coverage'],['backtest','Inspect last result']]){
  const button=element('button','',label),note=element('p','ac-status');
  button.type='button';note.hidden=true;note.setAttribute('aria-live','polite');
  reviewControls.append(button);reviewBox.append(note);reviewNotes.set(topic,note);
  button.onclick=()=>{
   if(!pendingBacktest||disposed||busy||!identityReady)return;
   const before=pendingBacktest;
   let current;
   try{current=reviewSetup();}catch{clearBacktest();status.textContent='Cannot verify the setup. Review again in X Charts.';return;}
   if(current.adapter!==before.adapter||current.summary!==before.summary){
    stageBacktest(current,'Setup changed. Check the updated review before inspecting reports.');return;
   }
   let report;
   try{report=current.adapter.readReport?.(topic);}catch{}
   if(before!==pendingBacktest||disposed||!identityReady)return;
   note.textContent=label+' - '+(typeof report==='string'&&report.trim()?report:'Report unavailable. Try again when the chart is ready.');
   note.hidden=false;
  };
 }
 const hideNotes=element('button','','Clear review reports');
 hideNotes.type='button';hideNotes.onclick=clearReviewNotes;reviewControls.append(hideNotes);
 function clearBacktest(){clearReviewNotes();if(status.textContent==='Running historical chart backtest...')status.textContent='Review closed. Check the last chart backtest for results.';reviewGeneration++;pendingBacktest=null;reviewBox.hidden=true;reviewFacts.textContent='';}
 function reviewSetup(){
  const adapter=window.AureumPageCompanion;
  if(!chartPage||!adapter?.prepareBacktest)throw Error('Open X Charts to prepare a historical chart backtest.');
  const plan=adapter.prepareBacktest();
  if(typeof plan?.summary!=='string'||!plan.summary.trim()||typeof plan.run!=='function')throw Error('Setup incomplete. Check X Charts and review again.');
  return {adapter,plan,summary:plan.summary,time:Date.now()};
 }
 function stageBacktest(next,notice){
  if(disposed||!identityReady)return;
  clearBacktest();
  try{
   pendingBacktest=next||reviewSetup();reviewFacts.textContent=pendingBacktest.summary;reviewBox.hidden=false;
   status.textContent=notice||'Review the setup, then choose Run reviewed backtest. Nothing has run.';
   approveBacktest.focus({preventScroll:true});
  }catch(e){message('assistant',e.message||'Chart backtest is unavailable.',false);status.textContent='No backtest started';}
 }
 refreshBacktest.onclick=()=>{if(!busy&&pendingBacktest)stageBacktest(null,'Review refreshed. Nothing has run.');};
 approveBacktest.onclick=async()=>{
  if(busy||!pendingBacktest||disposed||!identityReady)return;
  if(input.value.trim()){status.textContent='Unsent instructions. Send or clear them before starting the backtest.';input.focus({preventScroll:true});return;}
  let current;
  try{current=reviewSetup();}catch{clearBacktest();status.textContent='Cannot verify the setup. Review again in X Charts.';return;}
  if(current.adapter!==pendingBacktest.adapter||current.summary!==pendingBacktest.summary)
   return stageBacktest(current,'Chart setup changed. Review the updated setup before running.');
  const age=current.time-pendingBacktest.time;
  if(age<0||age>=300000)return stageBacktest(current,'Five-minute review expired. Check the refreshed setup before running.');
  const {plan,adapter,summary}=pendingBacktest;clearBacktest();
  const generation=reviewGeneration,active=()=>!disposed&&identityReady&&generation===reviewGeneration;
  working(true);status.textContent='Running historical chart backtest...';
  try{
   const result=await plan.run();
   if(!active())return;
   if(adapter!==window.AureumPageCompanion){status.textContent='Chart connection changed. Check the last chart backtest before trying again.';return;}
   if(typeof result!=='string'||!result.trim())throw Error('No readable result returned. Check the last chart backtest before retrying.');
   lastTask=result;message('assistant',lastTask,false);status.textContent='Historical result ready for '+summary;moods?.outcome('success');
  }catch(e){
   if(!active())return;
   lastTask=e?.message||'Chart backtest did not complete.';message('assistant',lastTask,false);status.textContent='Backtest not completed';moods?.outcome('error');
  }finally{
   if(!disposed)working(false);
   if(active()&&!panel.hidden&&(document.activeElement===document.body||reviewBox.contains(document.activeElement)))input.focus({preventScroll:true});
  }
 };
 reviewBox.onkeydown=e=>{
  if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&pendingBacktest){
   e.preventDefault();e.stopPropagation();cancelBacktest.onclick();
  }
 };
 cancelBacktest.onclick=()=>{clearBacktest();status.textContent='Review cancelled. Nothing was run.';input.focus({preventScroll:true});};
 if(chartPage){const preview=element('button','','Review chart backtest');preview.type='button';preview.onclick=()=>{if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before opening a review.';input.focus({preventScroll:true});return;}ask('Review chart backtest setup');};shortcuts.append(preview);}
 function chartReport(q){
  if(!chartPage)return null;
  const text=q.toLowerCase().replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const topic=/^(?:please )?(?:show|summari[sz]e|review) (?:me )?(?:the )?(?:last|latest) chart backtest$/.test(text)?'backtest':
   /^(?:please )?(?:show|summari[sz]e|inspect) (?:me )?(?:the )?chart (?:candles|data coverage)$/.test(text)?'candles':null;
  if(!topic)return null;
  return window.AureumPageCompanion?.readReport?.(topic)||'X Charts is still loading. No report was run.';
 }
 // what to tap next, under the newest reply: whole commands, sent as they read. Older rows of them go, so one set shows at a time
 function offer(list){
  log.querySelectorAll('.ac-next').forEach(x=>x.remove());const row=log.lastElementChild;if(!list?.length||!row||row.dataset.role!=='assistant')return;
  const follow=nearLatest(),box=element('div','ac-next');box.setAttribute('role','group');box.setAttribute('aria-label','Next questions');
  list.slice(0,3).forEach(t=>{const b=element('button','',t);b.type='button';b.onclick=()=>{const kept=input.value;ask(t);if(kept.trim()&&kept!==t)input.value=kept;};box.append(b);});
  row.append(box);if(follow)scrollLatest();
 }
 let lastTopicAt=0,refreshCancel=null;
 const seen=()=>{
  if(lastDesk)return lastDesk;
  const market=chartPage&&context(false).market;
  return market?{intent:'price',market}:null;
 };
 let pendingDeparture=null,carriedRequest=null;
 function queueDeparture(target,source,carried,siteLink=false,ready=null,chartDrawing=false){
  pendingDeparture?.();
  const button=element('button','ac-restore','Stay here'),hold=element('button','ac-restore','Pause navigation');
  hold.type=button.type='button';feedback.append(hold);feedback.append(button);
  const started=Date.now();
  let paused=false;
  const doc=typeof document==='undefined'?null:document;
  const listeners=[];
  const watch=(type,handler,owner=doc)=>{
   if(!owner?.addEventListener||!owner.removeEventListener)return;
   owner.addEventListener(type,handler,true);
   listeners.push([owner,type,handler]);
  };
  const clear=()=>{
   pendingDeparture=null;
   for(const [owner,type,handler] of listeners)owner.removeEventListener(type,handler,true);
   button.remove();hold.remove();
  };
  const cancel=()=>{
   if(pendingDeparture!==cancel)return;
   const returnFocus=doc?.activeElement===button||doc?.activeElement===hold;
   clear();
   if(returnFocus&&!disposed&&identityReady&&!doc.hidden&&typeof input!=='undefined'&&!input.disabled)
    try{input.focus?.({preventScroll:true});}catch{}
   if(carried)try{if(sessionStorage.getItem(carryKey)===carried)sessionStorage.removeItem(carryKey);}catch{}
   if(!disposed&&identityReady)status.textContent='Page change cancelled.';
  };
  const stop=reason=>{cancel();if(!disposed&&identityReady)status.textContent=reason;};
  const proceed=()=>{
   if(pendingDeparture!==cancel)return;
   if(disposed||!identityReady||busy||location.href!==source)return cancel();
   const elapsed=Date.now()-started;
   if(elapsed<0||elapsed>=(paused?30000:5000))return stop('Page request expired. Please ask again.');
   if(typeof document!=='undefined'&&document.hidden)return stop('Stayed here because the page was in the background.');
   if(doc?.querySelector?.('dialog[open]'))return stop('Stayed here because a dialog needs attention.');
   const modal='[aria-modal="true"]:is([role="dialog"],[role="alertdialog"])';
   if(Array.from(doc?.querySelectorAll?.(modal)||[]).some(node=>node.matches?.(modal)&&
      !node.closest('[hidden],[inert],[aria-hidden="true"]')&&node.getClientRects().length&&getComputedStyle(node).visibility==='visible'))
    return stop('Stayed here because a dialog needs attention.');
   if(typeof input!=='undefined'&&input.value?.trim())return stop('Stayed here to keep your unfinished message.');
   try{
    if(ready&&!ready())return stop('Stayed here. Chart work or page access changed.');
    if(!petWorld.canGo(target)||siteLink&&(!destinations.has(target)||!linkAllows(target))||carried&&(!linkAllows('/pro')||sessionStorage.getItem(carryKey)!==carried)){
     stop('Destination or pending chart steps changed. Please ask again.');return;
    }
    location.assign(target);
    clear();
   }catch{stop('Could not open that page.');}
  };
  button.onclick=cancel;pendingDeparture=cancel;
  if(doc?.hidden)return stop('Stayed here because the page was in the background.');
  watch('contextmenu',event=>{
   if(event.isTrusted&&!paused)hold.onclick();
  });
  watch('wheel',event=>{
   if(paused||!event.isTrusted||!(event.deltaX||event.deltaY))return;
   const control=event.composedPath?.()[0]||event.target;
   if(control?.matches?.('canvas'))hold.onclick();
  });
  watch('dragstart',event=>{
   if(event.isTrusted)stop('Stayed here while you drag an item.');
  });
  watch('reset',event=>{
   if(event.isTrusted)stop('Stayed here so you can review the reset form.');
  });
  watch('dragenter',event=>{
   if(event.isTrusted&&Array.from(event.dataTransfer?.types||[]).includes('Files'))
    stop('Stayed here to let you finish dropping files.');
  });
  let pressing=false;
  watch('pointerdown',event=>{
   if(paused||!event.isTrusted||event.button!==0||event.isPrimary===false)return;
   const pressed=event.composedPath?.()[0]||event.target;
   if(pressed?.matches?.('canvas')||pressed?.closest?.('[role="slider"],[role="scrollbar"]')){
    hold.onclick();return;
   }
   if(event.target!==hold&&event.target!==button&&!event.composedPath?.().some(node=>node===hold||node===button))return;
   pressing=true;
   const left=5000-(Date.now()-started);
   if(left<=0||left>5000)return cancel();
   setTimeout(()=>{if(pressing&&!paused&&pendingDeparture===cancel)cancel();},left);
  });
  watch('pointercancel',()=>{if(pressing&&!paused)cancel();});
  watch('keydown',event=>{
   if(!paused&&event.isTrusted&&!event.isComposing&&!event.altKey&&!event.metaKey&&!event.ctrlKey&&
      /^(?:Arrow(?:Left|Right|Up|Down)|PageUp|PageDown|Home|End)$/.test(event.key)){
    const control=event.composedPath?.()[0]||event.target;
    if(control?.matches?.('canvas,input[type="range"],[role="slider"],[role="scrollbar"]')){
     hold.onclick();return;
    }
   }
   if(event.key==='Tab'&&event.isTrusted&&!event.isComposing&&!event.defaultPrevented&&!event.altKey&&!event.metaKey&&!event.ctrlKey){
    if(!paused)hold.onclick();
    return;
   }
   if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return;
   if(typeof root!=='undefined'&&event.composedPath?.().includes(root))event.preventDefault();
   cancel();
  });
  watch('compositionstart',event=>{
   if(event.isTrusted)stop('Stayed here to let you finish typing.');
  });
  watch('submit',event=>{
   if(event.isTrusted)stop('Page change cancelled while submitting a form.');
  });
  watch('invalid',event=>{
   if(event.isTrusted)stop('Stayed here so you can correct the form.');
  });
  watch('beforeprint',()=>stop('Stayed here while you print.'),doc?.defaultView);
  watch('fullscreenchange',()=>stop('Page change cancelled because fullscreen changed.'));
  watch('focusin',event=>{
   if(paused||!event.isTrusted||event.target===input||typeof root!=='undefined'&&root.contains?.(event.target))return;
   const control=event.composedPath?.()[0]||event.target;
   if(control?.isContentEditable||control?.matches?.('textarea:enabled,input:enabled:not([type="hidden"]),select:enabled,[role="textbox"],[role="combobox"]'))hold.onclick();
  });
  watch('pagehide',cancel,doc?.defaultView);
  watch('popstate',cancel,doc?.defaultView);
  watch('hashchange',cancel,doc?.defaultView);
  watch('click',event=>{
   if(!event.isTrusted||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const target=event.composedPath?.()[0]||event.target;
   if(target?.matches?.('input[type="file"]')||target?.closest?.('label')?.control?.type==='file'){
    stop('Stayed here while you choose files.');return;
   }
   const link=target?.closest?.('a[href]')||event.composedPath?.().find(node=>node?.matches?.('a[href]'))||event.target?.closest?.('a[href]');
   if(link&&!link.hasAttribute('download')&&(!link.target||link.target.toLowerCase()==='_self'))cancel();
  });
  watch('input',event=>{
   if(event.isTrusted)stop('Stayed here to protect your latest edit.');
  });
  watch('visibilitychange',()=>{
   if(doc.hidden)stop('Stayed here because the page was in the background.');
  });
  hold.onclick=()=>{
   if(pendingDeparture!==cancel)return;
   if(paused)return proceed();
   const elapsed=Date.now()-started;
   if(elapsed<0||elapsed>=5000||disposed||!identityReady||busy||location.href!==source)return cancel();
   pressing=false;paused=true;hold.textContent='Continue navigation';
   status.textContent='Page change paused. Continue within 30 seconds of the request.';
   setTimeout(()=>{if(pendingDeparture===cancel)stop('Paused page request expired. Please ask again.');},30000-elapsed);
  };
  const delay=chartDrawing&&carried&&target==='/pro'?250:700;
  setTimeout(()=>{if(!paused&&!pressing)proceed();},delay);
 }
 function siteChoices(text){
  const q=text.trim().toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const currentPath=({'/charts':'/pro','/charts-pro.html':'/pro','/markets.html':'/markets','/macro':'/macro-desk','/macro-desk.html':'/macro-desk','/live.html':'/live','/toolbox.html':'/toolbox','/backtest.html':'/backtest','/index.html':'/','/market-structure.html':'/equinox'})[location.pathname]||location.pathname;
  const ranked=/^(open|preview) (nearest available site link|immediate (?:next|previous) site link|available site link number ([1-9]\d?)|first available site link with ([1-9]\d?) fallbacks?) in (.+)$/.exec(q);
  const counted=/^(open|preview) site link (.+?) if (at least|exactly) ([1-9]\d?) of (.+?) are available$/.exec(q);
  if(ranked||counted){
   if(disposed||!identityReady||busy)return true;
   const request=ranked||counted,labels=request[5].split(/, *(?:and )?| and /);
   if(counted)labels.unshift(counted[2]);
   const paths=labels.map(k=>Object.hasOwn(navigation,k)?navigation[k]:null);
   if(paths.length>12||paths.length<2||new Set(paths).size!==paths.length||paths.some(p=>!destinations.has(p))){
    status.textContent='Choose 2 to 12 distinct known site links. Stayed here.';return true;
   }
   const index=paths.indexOf(currentPath);
   const choose=()=>{
    try{
     const allowed=paths.map(p=>petWorld.canGo(p)&&linkAllows(p));
     if(counted){
      const count=allowed.slice(1).filter(Boolean).length,n=Number(counted[4]);
      if(allowed[0]&&(counted[3]==='exactly'?count===n:count>=n))return paths[0];
      return;
     }
     const available=paths.filter((_,i)=>allowed[i]);
     if(ranked[3])return available[Number(ranked[3])-1];
     if(ranked[4])return available.length>Number(ranked[4])?available[0]:undefined;
     if(index<0)return;
     if(ranked[2].startsWith('immediate')){
      const i=index+(ranked[2].includes('next')?1:-1);
      return allowed[i]?paths[i]:undefined;
     }
     for(let gap=1;gap<paths.length;gap++){
      const left=allowed[index-gap],right=allowed[index+gap];
      if(left&&right)return 'tie';
      if(left||right)return paths[left?index-gap:index+gap];
     }
    }catch{}
   };
   const target=choose();
   if(target==='tie')status.textContent='Two links are equally close. Choose next or previous. Stayed here.';
   else if(!target)status.textContent='No site link meets those conditions. Check the list and current page. Stayed here.';
   else if(request[1]==='preview'){
    input.value='';status.textContent='Selected site link • '+labels[paths.indexOf(target)]+'. No page change.';
   }else openSiteLink(target,()=>choose()===target);
   return true;
  }
  const relative=/^(open|preview) (next|previous) available site link in (.+)$/.exec(q);
  const fallback=/^(open|preview) site link (.+?) only if (.+?) (?:is|are) unavailable$/.exec(q);
  const dependency=fallback?[q,fallback[1],fallback[2],'only if unavailable',fallback[3]]:/^(open|preview) site link (.+?) (if available with any of|if available with) (.+)$/.exec(q);
  if(relative||dependency){
   if(disposed||!identityReady||busy)return true;
   const labels=(relative?relative[3]:dependency[4]).split(/, *(?:and )?| and /);
   if(dependency)labels.unshift(dependency[2]);
   const paths=labels.map(k=>Object.hasOwn(navigation,k)?navigation[k]:null);
   if(paths.length>12||paths.length<(relative?2:dependency[3]==='if available with any of'?3:2)||paths.some(p=>!destinations.has(p))||new Set(paths).size!==paths.length){
    status.textContent='Choose distinct site links that are all available to check. Stayed here.';return true;
   }
   const index=paths.indexOf(currentPath);
   if(relative&&index<0){status.textContent='Include the current page in the ordered site links.';return true;}
   const order=relative?(relative[2]==='next'?paths.slice(index+1):paths.slice(0,index).reverse()):null;
   const available=p=>petWorld.canGo(p)&&linkAllows(p);
   const choose=()=>{
    try{
     if(relative)return order.find(available);
     const [target,...others]=paths;
     if(!available(target))return;
     const rule=dependency[3];
     const ok=rule==='if available with any of'?others.some(available):rule==='only if unavailable'?!others.some(available):others.every(available);
     if(ok)return target;
    }catch{}
   };
   const target=choose();
   if(!target){status.textContent='No site link meets those conditions. Stayed here.';return true;}
   if((relative||dependency)[1]==='preview'){
    input.value='';status.textContent='Selected site link • '+labels[paths.indexOf(target)]+'. No page change.';
   }else openSiteLink(target,()=>choose()===target);
   return true;
  }
  const match=/^(show available site links|check site links for (.+)|(open first|preview first|open first other|preview first other|open only) available site link from (.+))$/.exec(q);
  if(!match)return false;
  if(disposed||!identityReady||busy)return true;
  const names=match[2]||match[4];
  const items=names?names.split(/, *(?:and )?| and /):Object.keys(navigation);
  if(names&&(items.length>12||items.some(k=>!Object.hasOwn(navigation,k)))){
   status.textContent='Choose up to 12 known site links. Say “show available site links” for choices.';
   return true;
  }
  const routes=new Map();
  for(const label of items){
   const path=navigation[label];
   if(!destinations.has(path)||routes.has(path))continue;
   const here=currentPath===path&&!location.hash&&!location.search;
   let available=false;
   try{available=petWorld.canGo(path)&&linkAllows(path);}catch{}
   routes.set(path,{label,here,available});
  }
  if(match[3]){
   const other=match[3].endsWith(' other');
   const candidates=[...routes].filter(([path])=>!other||path!==currentPath);
   const available=candidates.filter(([,row])=>row.available);
   if(!available.length){
    status.textContent='None of the requested site links are available. Stayed here.';
    return true;
   }
   const [path,row]=available[0];
   if(match[3].startsWith('preview first')){
    input.value='';
    status.textContent='First available • '+row.label+(row.here?' • current page':'')+'. No page change.';
   }else if(match[3]==='open only'){
    if(available.length>1)status.textContent='Several site links are available. Choose one • '+available.map(([,r])=>r.label).join(', ');
    else openSiteLink(path,()=>[...routes.keys()].every(p=>p===path||!petWorld.canGo(p)||!linkAllows(p)));
   }else openSiteLink(path,()=>candidates.find(([p])=>petWorld.canGo(p)&&linkAllows(p))?.[0]===path);
   return true;
  }
  input.value='';
  const rows=[...routes.values()];
  if(match[2])status.textContent=rows.map(r=>r.label+' • '+(r.here?'current page':r.available?'available':'unavailable')).join('\n');
  else{
   const choices=rows.filter(r=>r.available&&!r.here).map(r=>r.label);
   status.textContent=choices.length?'Available site links • '+choices.join(', '):'No other site links verified.';
  }
  return true;
 }
 function openSiteLink(target,ready=null){
  if(disposed||!identityReady||!destinations.has(target))return;
  if(location.pathname===target&&!location.hash&&!location.search){
   status.textContent='Already on this page. Kept the current view.';
   return;
  }
  if(!linkAllows(target)||!petWorld.canGo(target)){
   const alternatives=new Map();
   for(const [label,path] of Object.entries(navigation)){
    if(path===target||path===location.pathname||alternatives.has(path)||!destinations.has(path))continue;
    if(petWorld.canGo(path)&&linkAllows(path))alternatives.set(path,label);
   }
   status.textContent='Page unavailable here.'+(alternatives.size?' Available links • '+[...alternatives.values()].join(', '):' No other links verified.');
   return;
  }
  clearRecovery();input.value='';
  status.textContent='Opening '+(pages[target]||'the selected page')+'…';
  queueDeparture(target,location.href,null,true,ready);
 }
 // Keep preview help outside the spoken receipt, saved transcript and copy buffer.
 function clearTrendHelp(){
  if(!trendHelp)return;
  clearInterval(trendHelp.timer);
  trendHelp.node.remove();
  trendHelp=null;
 }
 function trendAnswer(q){
  const steps=window.AureumPetTasks?.setupReviewTurn?.(q,petWorld);
  return steps?.length===1&&['trendEdit','trendRepair'].includes(steps[0].kind)?steps[0]:null;
 }
 function showTrendHelp(row,step,receipt){
  if(!row||!receipt||!['anchorTrend','trendEdit','trendRepair'].includes(step?.kind))return;
  const options=receipt.trendOptions;
  if(options!=null&&(!Array.isArray(options)||options.length<1||options.length>3||
    !Array.from(options).every(label=>typeof label==='string'&&label.trim())))return;
  if(!receipt.ok&&!options)return;
  const editing=step.kind!=='anchorTrend'||!!options;
  const question=editing&&trendAnswer('cancel edit');
  if(editing?question?.action!=='skip'||!question.token:!step.anchors?.[1])return;
  const seconds=receipt.trendSeconds??Number(/You have (\d+) seconds left\./.exec(receipt.text)?.[1]||0);
  if(editing&&(!Number.isFinite(seconds)||seconds<=0||seconds>30))return;
  const expires=Date.now()+1000*seconds;
  const current=()=>!disposed&&identityReady&&row.isConnected&&(editing?
   Date.now()<expires&&trendAnswer('cancel edit')?.token===question.token:
   window.AureumPetTasks?.drawingPreviewMatches?.(receipt));
  if(!current())return;
  clearTrendHelp();
  const follow=nearLatest(),node=element('div','ac-status');
  if(editing){
   const count=receipt.trendPointCount??Number(/Choose 1 to ([2-5])\./.exec(receipt.text)?.[1]||0);
   const choices=options?options.map((label,i)=>'Option '+(i+1)+' · '+label.trim()):
    Number.isInteger(count)&&count>=2&&count<=5?Array.from({length:count},(_,i)=>'Point '+(i+1)):
    step.action==='insert'&&step.field?[]:['Open','High','Low','Close'];
   node.textContent=options?'Choose a correction or say “use option 1”. You’ll review the line before approval.':
    choices.length?'Say or select one answer. “Cancel edit” keeps the preview.':'Say how many bars ago. “Cancel edit” keeps the preview.';
   const controls=element('div','ac-shortcuts');
   controls.setAttribute('role','group');
   controls.setAttribute('aria-label',options?'Trend line correction options':'Trend line edit answers');
   for(const [i,label] of [...choices,'Cancel edit'].entries()){
    // The supplied descriptions are display text only. Send a fixed command
    // tied to the same question even if a description resembles an instruction.
    const option=options&&i<choices.length;
    const command=option?'use option '+(i+1):label;
    const b=element('button','',label);
    b.type='button';
    if(option){
     b.setAttribute('aria-label',label+'. Preview this correction.');
     b.style.whiteSpace='normal';
     b.style.textAlign='left';
     b.style.maxWidth='100%';
    }else if(i===choices.length)b.setAttribute('aria-label','Cancel edit and keep the trend line preview');
    b.onclick=()=>{
     if(busy||disposed||!identityReady||panel.hidden||trendHelp?.node!==node)return;
     if(!current()){clearTrendHelp();status.textContent='That question expired. Preview the line again.';return;}
     if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before choosing an answer.';input.focus({preventScroll:true});return;}
     ask(command,null,question.token);
    };
    controls.append(b);
   }
   node.append(controls);
  }else{
   const field=step.anchors[1].field==='high'?'low':'high';
   node.textContent='Try saying “read the points” or “move point two to '+field+'”. Say “undo that edit” to go back or “cancel preview” to discard. Approve the drawing separately.';
  }
  row.append(node);
  trendHelp={node,timer:setInterval(()=>{if(trendHelp?.node===node&&!current())clearTrendHelp();},1000)};
  if(follow)scrollLatest();else refreshJump();
 }
 function showSampleChoices(row,receipt){
  if(!receipt?.ok||!row||!receipt.sampleToken||!receipt.sampleOptions?.length)return;
  const token=receipt.sampleToken,follow=nearLatest(),group=element('div','ac-shortcuts');
  group.setAttribute('role','group');group.setAttribute('aria-label','Explore the selected candles');
  for(const [label,command] of receipt.sampleOptions){
   const b=element('button','',label);
   b.type='button';b.title=command;
   b.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before selecting a candle question.';return;}
    const route=window.AureumPetTasks?.setupReviewTurn?.(command,petWorld)?.[0];
    const current=route?.pinAction==='watch'?(route.draft||route.expected):route?.kind==='sampleReport'?route.previous:route?.sample?.expected;
    if(!current||current.buttonToken!==token){
     group.remove();status.textContent='That selection changed. Ask for a new candle review.';return;
    }
    group.remove();ask(command);
   };
   group.append(b);
  }
  if(group.children.length>5){
   const extra=Array.from(group.children).slice(4);
   const more=element('button','','More ('+extra.length+')');
   more.type='button';
   more.setAttribute('aria-expanded','false');
   for(const action of extra)action.remove();
   more.onclick=()=>{
    if(disposed||!row.isConnected)return;
    const expand=more.getAttribute('aria-expanded')!=='true';
    more.setAttribute('aria-expanded',String(expand));
    more.textContent=expand?'Fewer choices':'More ('+extra.length+')';
    if(expand)group.append(...extra);
    else for(const action of extra)action.remove();
    more.focus({preventScroll:true});
    toEnd();
    if(expand&&group.getBoundingClientRect().bottom>log.getBoundingClientRect().bottom)
      log.scrollTop+=group.getBoundingClientRect().bottom-log.getBoundingClientRect().bottom;
   };
   group.append(more);
  }
  row.append(group);
  if(follow)log.scrollTop=log.scrollHeight;
 }
 function showBriefChoices(row,step,receipt){
  if(!receipt?.ok||!row||!['panelReading','chartBrief','briefWatch'].includes(step?.kind)||step.action==='forget')return;
  const follow=nearLatest(),node=element('div','ac-shortcuts');
  node.setAttribute('role','group');node.setAttribute('aria-label','Ask about this chart brief');
  const route=command=>window.AureumPetTasks?.setupReviewTurn?.(command,petWorld)?.[0];
  const panels=step.kind==='panelReading',marking=!!receipt.briefMarkSeconds,watch=step.kind==='briefWatch';
  if(watch&&!receipt.watchSeconds)return;
  const routeId=command=>{
   const candidate=route(command);
   return marking?candidate?.expected:!watch&&candidate?.kind==='briefWatch'?candidate.source:candidate?.token;
  };
  const identify=watch?'Review watch preview':panels?'List the panels':marking?'Review preview':'Repeat the chart brief';
  const token=routeId(identify);
  if(!token)return;
  const until=Date.now()+(receipt.watchSeconds||receipt.briefMarkSeconds||600)*1000;
  const current=()=>!disposed&&identityReady&&row.isConnected&&Date.now()<until&&routeId(identify)===token;
  const choices=watch
    ?[['Past matches','Show past matches'],['Rule','Review watch preview'],['Changes','Compare watch changes'],['Undo','Undo watch edit'],['Redo','Redo watch edit'],['Cancel','Cancel watch preview']]
    :panels
    ?[['Scope','List the panels'],['Changes','What changed across panels?'],['Refresh','Refresh the comparison'],
      ...(receipt.pairView?[['Correlation','What is their correlation?'],['Divergence','Largest divergence']]:
        receipt.frameView?[['Levels','Compare levels across timeframes'],['Overlap','Do the timeframe ranges overlap?']]:
        [['Movers','Which panel moved most?'],['Method','How did you rank them?']])]
    :marking
    ?[['Retests','Mark retests'],['Dashed','Use dashed line'],['Undo edit','Undo that edit'],
      ...(receipt.briefMarkBand?[['Midpoint','Toggle midpoint']]:[]),['Cancel','Cancel preview']]
    :step.action==='reference'||step.review
    ?[['Mark','Mark that'],['Touches','Mark touches'],['Watch touch','Alert me when it touches that'],['Watch close above','Tell me when it closes above that'],['Watch close below','Tell me when it closes below that'],['Evidence','Show the evidence']]
    :step.action==='delta'||step.action==='breaks'
    ?[['Range breaks','Did we break the old range?'],['Refresh','Refresh the brief'],['Previous reading','Repeat the chart brief']]
    :[['Structure','Structure'],['Momentum','Momentum'],['Volatility','Volatility'],
      step.action==='topic'?['Evidence','Show the evidence']:['Compare','Compare with the previous window'],
      ['Changes','What changed since then?']];
  for(const [label,command] of choices){
   const b=element('button','',label);
   b.type='button';b.setAttribute('aria-label',command);b.title=command;
   b.onclick=()=>{
    if(busy||disposed||panel.hidden||trendHelp?.node!==node)return;
    if(!current()||routeId(command)!==token){clearTrendHelp();status.textContent='Ask for a new chart brief.';return;}
    if(input.value.trim()){status.textContent='Draft preserved. Send or clear it before choosing a question.';input.focus({preventScroll:true});return;}
    ask(command);
   };
   node.append(b);
  }
  row.append(node);
  trendHelp={node,timer:setInterval(()=>{if(trendHelp?.node===node&&!current())clearTrendHelp();},5000)};
  if(follow)scrollLatest();else refreshJump();
 }
 function browseDrawingText(names,index){
  if(index===null)return 'Choose a number to preview a drawing. Say “done” to close the list.';
  const compare=names.length>1?' Say “'+(index===names.length-1?'previous':'next')+'” to compare.':'';
  return 'Previewing '+names[index]+'.'+compare+' Say “remove that one” to remove only this drawing, or “done” to close.';
 }
 // Routine commands are handled locally. Replay goes directly through the
 // chart batch validator and executor, never through chat or the general planner.
 function chartRoutineStore(user,storage,allowed){
  const key='saturn.chart.routines.v1.'+encodeURIComponent(user);
  const valid=name=>typeof name==='string'&&/^[a-z0-9][a-z0-9 -]{0,31}$/i.test(name);
  function handle(q,parse,capture=null){
   const text=q.trim().replace(/^(?:hey )?saturn[, ]+/i,'').replace(/^please /i,'').replace(/[.!]$/,'');
   const list=/^(?:list|show)(?: me)? (?:my |saved )?chart routines\??$/i.test(text);
   const save=capture?[null,'save',capture.name,capture.command]:/^(save|update|replace) (?:my )?chart routine (.+?)\s*(?::| with | as )\s*(.+)$/i.exec(text);
   const use=/^(run|apply|show|review|forget|delete) (?:my )?chart routine (.+)$/i.exec(text);
   const help={text:'Try “save chart routine London: add EMA 20 then draw a blue box”. Use up to eight drawings or built-in indicators.'};
   if(!list&&!save&&!use)return /^(?:save|update|replace|run|apply|show|review|forget|delete) (?:my )?chart routine\b/i.test(text)?help:null;
   const name=(save||use)?.[2].trim().replace(/ +/g,' ');
   if(!list&&!valid(name))return help;
   const verb=(save||use)?.[1].toLowerCase();
   try{
    if(!user||!allowed())return {text:'Chart routines are unavailable in this mode.'};
    const db=storage(),account=JSON.parse(db.getItem('ms-acct')||'null')?.u;
    if(account!=null&&account!==user)return {text:'Reopen Saturn for the current account.'};
    const raw=db.getItem(key)||'[]';
    if(raw.length>32768)throw Error();
    const rows=JSON.parse(raw);
    if(!Array.isArray(rows)||rows.length>12||rows.some(r=>!valid(r?.name)||typeof r.command!=='string'||typeof r.plan!=='string')||
       new Set(rows.map(r=>r.name.toLowerCase())).size!==rows.length)throw Error();
    if(list)return rows.length?{text:'Saved chart routines on this browser: '+rows.map(r=>r.name).join(', ')+'. Choose one to review it.',names:rows.map(r=>r.name)}:
     {text:'No chart routines saved yet. '+help.text};
    const i=rows.findIndex(r=>r.name.toLowerCase()===name.toLowerCase());
    const persist=()=>{
     if(!allowed()||raw!==(db.getItem(key)||'[]'))throw Error();
     if(!rows.length)db.removeItem(key);
     else{
      const data=JSON.stringify(rows);
      if(data.length>32768)throw Error();
      db.setItem(key,data);
     }
    };
    if(save){
     if(i>=0&&verb==='save')return {text:'A routine named '+name+' already exists. Say “update chart routine '+name+':” followed by the new steps.'};
     if(i<0&&verb!=='save')return {text:'No saved routine named '+name+' to update.'};
     if(i<0&&rows.length>=12)return {text:'You have 12 routines. Forget one before saving another.'};
     const command=save[3].trim();
     const plan=command.length<=480&&parse(command);
     if(!plan)return help;
     rows[i<0?rows.length:i]={name,command,plan:JSON.stringify(plan)};
     persist();
     return {text:(i<0?'Saved ':'Updated ')+name+' on this browser. Say “run chart routine '+name+'” on the chart you want to use.',name};
    }
    if(i<0)return {text:'I couldn’t find a chart routine named '+name+'. Say “list my chart routines”.'};
    const row=rows[i];
    if(verb==='forget'||verb==='delete'){
     rows.splice(i,1);persist();
     return {text:'Forgot '+row.name+'. Existing marks and indicators stayed in place.'};
    }
    const plan=row.command.length<=480&&parse(row.command);
    if(!plan||JSON.stringify(plan)!==row.plan)return {text:'The steps in '+row.name+' could not be verified. Update the routine before running it.'};
    if(verb==='run'||verb==='apply')return {intent:plan,name:row.name,command:row.command,current:()=>{
     try{
      return allowed()&&db.getItem(key)===raw&&(JSON.parse(db.getItem('ms-acct')||'null')?.u??user)===user;
     }catch{return false;}
    }};
    return {text:row.name+' on the active chart: '+row.command,name:row.name,review:row.command,plan:row.plan};
   }catch{return {text:'I couldn’t access or verify your saved chart routines. No chart actions ran.'};}
  }
  return {handle};
 }
 const chartRoutines=chartRoutineStore(who.u,()=>localStorage,()=>identityReady&&!disposed&&!localOnly.checked);
 function routineContext(){
  if(!chartPage||!identityReady||disposed||localOnly.checked||document.hidden||panel.hidden||document.querySelector('dialog[open]'))return null;
  const state=petWorld.chartState?.(),cx=state&&petWorld.drawingChart(state);
  if(!cx||state.ready===false||cx.replay()||cx.visible?.()===false)return null;
  return {cx,series:cx.series,key:JSON.stringify([state.market,state.frame,state.layout,state.activeChart])};
 }
 function rememberChartRoutine(row,data){
  try{
   const chart=routineContext();
   if(!chart||!row?.isConnected||row!==log.lastElementChild)return;
   (chartRoutineTurn.links??=new WeakMap()).set(row,{...data,chart,at:Date.now()});
   return true;
  }catch{return false;}
 }
 // A short market reply continues only the immediately preceding swing request.
 function swingRestoreControl(link,api){
  link.restore?.remove?.();
  if(api?.swingFiltered?.(link.receipt,petWorld)){
   const group=element('div','ac-shortcuts ac-drawing-controls');
   const restore=element('button','','Show all A/V levels');
   restore.type='button';
   restore.onclick=()=>{
    if(busy||disposed||!identityReady||panel.hidden||!group.isConnected||link.owner!==who.u)return;
    if(!routineContext()||!api.swingFiltered(link.receipt,petWorld)){
     status.textContent='Return to the original chart to show those levels.';return;
    }
    const note=api.swingReadback('show them all again',link.receipt,petWorld);
    if(note)status.textContent=note;
    if(!api.swingFiltered(link.receipt,petWorld))group.remove();
   };
   group.append(restore);log.lastElementChild.append(group);link.restore=group;scrollLatest();
  }
 }
 function rememberSwing(row,intent,current=null,receipt=null){
  if(!row?.isConnected||row!==log.lastElementChild||!identityReady||disposed)return;
  const chart=current?routineContext():null;
  if(current&&!chart)return;
  const link={intent,current,chart,receipt,at:Date.now(),owner:who.u};
  (swingTurn.links??=new WeakMap()).set(row,link);
  if(receipt)swingRestoreControl(link,window.AureumPetTasks);
  if(receipt&&typeof lengths!=='undefined'&&lengths&&typeof localOnly!=='undefined'&&!localOnly.checked&&
     !intent.track&&(!intent.librarySwing||intent.swingOverride)&&(intent.filter||intent.drawing.includes(' over the last '))){
   const group=element('div','ac-shortcuts ac-drawing-controls');
   const save=element('button','','Remember settings');save.type='button';
   save.title='Save this candle count and filter for future swing drawings';
   save.onclick=()=>{
    if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||localOnly.checked)return;
    if(input.value.trim()){status.textContent='Finish your message first.';return;}
    if(row!==log.lastElementChild||link.owner!==who.u||!routineLinkCurrent(link,routineContext(),Date.now())){
     status.textContent='Draw the levels again before saving their settings.';group.remove();return;
    }
    group.remove();ask('Remember these swing settings');
   };
   group.append(save);row.append(group);scrollLatest();
  }
  if(receipt&&intent.track)watchSwingTurns('',window.AureumPetTasks,link,true);
 }
 function endSwingWatch(){
  const watch=swingTurn.watch;
  if(!watch)return false;
  swingTurn.watch=null;
  clearInterval(watch.timer);
  watch.detach?.();
  watch.check.restore?.();
  watch.controls.remove?.();
  return true;
 }
 function eventMarkPlan(intent){
  if(!intent?.trigger)return '';
  return 'mark '+(intent.once?'the next ':'each ')+intent.trigger+(intent.then?' and its retest':'');
 }
 function eventMarkAction(intent){
  return intent?.trigger?{trigger:intent.trigger,once:intent.once,...(intent.then?{then:intent.then}:{})}:null;
 }
 function eventMarkStatus(active){
  if(active.pending?.length){
   const labels=active.pending.map(e=>e.side+' '+e.price);
   return ' Waiting for a retest of '+labels.join(', ')+'.';
  }
  if(active.finished)return ' '+active.finished;
  return active.action?' I’ll '+eventMarkPlan(active.action)+'.':'';
 }
 function trackingCaption(watch){
  const first=watch.pending?.[0],plan=watch.action;
  const step=watch.finished?(/expired/i.test(watch.finished)?'Expired':'Complete'):
   first?'Retest '+first.side+' '+first.price+(watch.pending.length>1?' +'+(watch.pending.length-1):''):
   plan?(plan.once?'Next ':'Each ')+plan.trigger:
   watch.tracking?'Tracking':'Watching';
  return watch.title+' · '+step;
 }
 // Keep the active plan outside the transcript. Its controls and recent
 // changes survive message trimming without adding more chat turns.
 function mountTrackingBar(watch,stop,queued){
  const bar=watch.controls;
  bar.className='ac-track-bar';
  const strip=element('div','ac-track-strip'),toggle=element('button','ac-track-toggle');
  const label=element('span','ac-track-label'),mute=element('button','ac-track-mute');
  const feed=element('ol','ac-track-feed');
  feed.id='ac-track-history';feed.hidden=true;feed.tabIndex=0;
  feed.setAttribute('aria-label','Latest chart changes, newest first');
  toggle.type=mute.type='button';
  toggle.setAttribute('aria-controls',feed.id);
  toggle.setAttribute('aria-expanded','false');
  const badge=element('span','ac-track-count');
  badge.hidden=true;
  toggle.append(label,badge);
  stop.className='ac-track-stop';
  stop.setAttribute('aria-label',stop.textContent);stop.title=stop.textContent;
  stop.textContent='Stop';
  mute.setAttribute('aria-label','Mute tracking alerts');
  const current=()=>swingTurn.watch===watch&&identityReady&&!disposed&&who.u===watch.owner;
  const back=element('button','ac-track-return','Return to previous view');
  back.type='button';back.hidden=true;
  const note=element('span','ac-track-note');
  note.setAttribute('role','status');
  const safe=()=>current()&&!busy&&!document.hidden&&!localOnly.checked&&!document.querySelector('dialog[open]');
  back.onclick=()=>{
   if(!safe())return;
   note.textContent=watch.check.restore()?'':'View changed. Your pan was kept.';
   back.hidden=true;
   toggle.focus({preventScroll:true});
  };
  function historyItem(entry){
   const item=element('li');
   if(!entry.event||watch.link.chart?.cx?.chart?.timeScale?.()?.timeToIndex==null){
    item.textContent=entry.line;return item;
   }
   const jump=element('button','ac-track-event',entry.line);
   jump.type='button';jump.title='Show this candle';
   jump.onclick=()=>{
    if(!safe())return;
    if(!watch.check.focus(entry.event)){
     note.textContent='Candle unavailable. Check the original chart.';return;
    }
    note.textContent='';
    back.hidden=false;
   };
   item.append(jump);return item;
  }
  function refresh(){
   label.textContent=trackingCaption(watch);
   toggle.title=label.textContent+' · '+(feed.hidden?'Show':'Hide')+' recent changes';
   mute.setAttribute('aria-pressed',String(!!watch.muted));
   mute.textContent=watch.muted?'Unmute':'Mute';
   mute.title=watch.muted?'Resume chat alerts':'Keep drawing without chat alerts';
   if(!feed.hidden){
    const lines=watch.recent.length?watch.recent.slice().reverse():[{line:'Waiting for the first change.'}];
    feed.replaceChildren(...lines.map(historyItem));
   }
  }
  function clearCount(){
   badge.hidden=true;badge.textContent='';watch.unread=0;
  }
  watch.notify=count=>{
   if(!panel.hidden||!feed.hidden||watch.muted||!current())return;
   watch.unread+=count;
   badge.textContent=watch.unread>99?'99+':String(watch.unread);
   badge.title=watch.unread+' new chart '+(watch.unread===1?'change':'changes');
   badge.hidden=false;
  };
  function expand(open){
   if(open)clearCount();
   feed.hidden=!open;
   toggle.setAttribute('aria-expanded',String(open));
   refresh();
  }
  toggle.onclick=()=>{if(current())expand(feed.hidden);};
  bar.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||feed.hidden)return;
   event.stopPropagation();expand(false);toggle.focus();
  });
  watch.setMuted=value=>{
   if(!current())return;
   watch.muted=value;
   clearCount();queued.length=0;
   refresh();
  };
  mute.onclick=()=>watch.setMuted(!watch.muted);
  strip.append(toggle,mute,stop);bar.append(strip,feed,back,note);
  watch.refresh=refresh;
  // Move the same controls so minimising never starts a second watcher.
  watch.dock=minimized=>{
   if(!current())return;
   if(localOnly.checked||!petWorld.alertUserReady()){
    endSwingWatch();return;
   }
   clearCount();expand(false);
   if(minimized)pet.after(bar);
   else form.before(bar);
  };
  watch.dock(panel.hidden);
 }
 function watchSwingTurns(q,api,link,automatic=false){
  const words=q.trim().toLowerCase().replace(/[.!]$/,'').replace(/^please /,'');
  const tracking=automatic||/^(?:start tracking|track|keep tracking) (?:these|those|the|my) levels$/.test(words);
  const recap=/^(?:what (?:changed|happened) since you started tracking|(?:give me (?:a |the )?)?tracking (?:summary|recap)|recap (?:the )?tracking)\??$/.test(words);
  const focus=/^(?:(?:only )?(?:alert|notify|tell) me (?:only )?(?:about|on|for) (breaks|sweeps|retests|new swings|everything)|(?:restore|enable) all (?:tracking )?alerts)$/.exec(words);
  const undoMark=/^(?:undo|remove|delete) (?:the )?last event mark$/.test(words);
  const cancelMarks=/^(?:stop marking events|cancel event marks)$/.test(words);
  const change=swingTurn.watch?.tracking&&words.startsWith('mark ')?
   api.swingChartRequest?.('track a and v levels and '+words):null;
  const silence=swingTurn.watch?.setMuted&&/^(mute|silence|unmute|resume) (?:tracking|chart) alerts$/.exec(words);
  const query=!!silence||undoMark||cancelMarks||!!change?.trigger||recap||!!focus&&!!swingTurn.watch||/^(?:what are you tracking|what are you waiting for|tracking status)\??$/.test(words);
  const stop=/^(?:stop tracking(?: (?:these |those |the |my |a and v )?levels)?|stop watching (?:these|those|the|my|a and v) levels|(?:stop|cancel) (?:the )?(?:a and v|swing) watch)$/.test(words);
  const start=/^(?:watch (?:these|those|the|my|a and v) levels(?: for breaks)?|(?:alert|tell|notify) me (?:when|if) (?:these levels|they|any of them) break)$/.test(words);
  if(!stop&&!start&&!tracking&&!query)return false;
  if(!chartPage||!query&&!stop&&!swingTurn.watch&&!link?.receipt)return false;
  const reply=text=>{
   if(automatic){
    const row=log.lastElementChild;
    const summary=element('div','ac-track-summary',text);
    row.insertBefore(summary,row.querySelector('.ac-shortcuts'));
    scrollLatest();return true;
   }
   clearRecovery();input.value='';message('user',q,false);message('assistant',text,false);
   status.textContent='Ready';return true;
  };
  // A destination change may finish before the old timer gets its next turn.
  const prior=swingTurn.watch;
  if(prior&&(query||tracking||start)){
   const chart=routineContext(),origin=prior.link.chart;
   if(chart&&(chart.cx!==origin.cx||chart.series!==origin.series||chart.key!==origin.key||
      prior.owner!==who.u||!api.routineDrawingCurrent(prior.link.receipt,petWorld)))endSwingWatch();
  }
  if(query){
   const active=swingTurn.watch;
   if(undoMark){
    const target=active?.link||link;
    const removed=target?.owner===who.u&&routineContext()&&api.undoSwingEvent?.(target.receipt,petWorld);
    reply(removed?'Removed the '+removed.kind+' mark at '+removed.price+'.':
     'No event mark available to undo on this chart.');
    if(target?.owner===who.u)swingTurn.links.set(log.lastElementChild,target);
    return true;
   }
   if(!active||active.owner!==who.u)return reply('No active A/V tracking on this chart.');
   if(silence){
    active.setMuted(['mute','silence'].includes(silence[1]));
    reply(active.muted?'Alerts muted. Tracking continues.':'Tracking alerts resumed.');
   }else if(change?.trigger||cancelMarks){
    const next=cancelMarks?null:eventMarkAction(change);
    if(!active.tracking||!routineContext()||!active.check.setAction(next))return reply('I couldn’t change event marking on this chart.');
    active.action=next;active.pending=[];active.finished='';
    const {trigger,once,then,...base}=active.link.intent;
    active.link.intent={...base,...next};
    reply(next?'I’ll '+eventMarkPlan(next)+' on '+active.title+' after the candle closes.':
     'Marking stopped. Tracking continues.');
   }else if(focus){
    if(!active.tracking)return reply('This fixed watch only reports closing breaks.');
    active.focus=focus[1]||'everything';
    if(active.muted)active.setMuted(false);
    reply(active.focus==='everything'?'All tracking alerts are on for '+active.title+'.':
      'I’ll only alert you about '+active.focus+'.');
   }else if(recap){
    const lead=active.total>active.recent.length?'Latest '+active.recent.length+' of '+active.total+' changes':'Since tracking started';
    reply(active.title+' · '+(active.total?lead+'\n'+active.recent.map(item=>item.line).join('\n'):'No changes recorded since tracking started.'));
   }else{
    const plan=eventMarkStatus(active).trim();
    reply(/^what are you waiting for/.test(words)&&plan?plan:
     (active.tracking?'Tracking ':'Watching ')+active.title+'.'+
     (active.muted?' Alerts muted.':active.focus!=='everything'?' Alerts for '+active.focus+' only.':'')+(plan?' '+plan:''));
   }
   active.link.at=Date.now();
   swingTurn.links.set(log.lastElementChild,active.link);
   if(active.refresh)active.refresh();
   else log.lastElementChild.append(active.controls);
   scrollLatest();
   return true;
  }
  if(stop){
   const stopped=swingTurn.watch;
   reply(endSwingWatch()?'Tracking stopped. Marks kept.':'I’m not watching any A/V levels.');
   if(stopped?.owner===who.u)swingTurn.links.set(log.lastElementChild,stopped.link);
   return true;
  }
  if(swingTurn.watch)return reply('Already watching '+swingTurn.watch.title+'. Stop it to switch.');
  const source=log.lastElementChild;
  if(!source?.isConnected||link.owner!==who.u||!routineLinkCurrent(link,routineContext(),Date.now()))
   return reply('That chart or drawing changed. Mark the levels again before starting a watch.');
  const action=automatic?eventMarkAction(link.intent):null;
  const check=tracking?api.swingTracker?.(link.receipt,petWorld,action):api.swingWatch?.(link.receipt,petWorld);
  if(!check)return reply('I couldn’t verify the marked levels. No watch started.');
  if(!tracking&&!check.count)return reply('No visible intact levels to watch. Try showing all the levels.');
  const state=petWorld.chartState();
  const title=String(state.market).toUpperCase()+' '+state.frame;
  const summary=action?(action.once?'Next ':'Each ')+action.trigger+(action.then?' and retest':''):'';
  reply(tracking?'Tracking '+title+(summary?' · '+summary:'')+'.':
   'Watching '+check.count+' intact '+(check.count===1?'level':'levels')+' on '+title+' for closing breaks.');
  const row=log.lastElementChild,controls=element('div','ac-shortcuts'),button=element('button','',tracking?'Stop tracking':'Stop watching');
  const watch={title,controls,owner:who.u,tracking,link,check,action,total:0,recent:[],focus:'everything'};
  swingTurn.watch=watch;
  swingTurn.links.set(row,link);
  button.type='button';
  button.onclick=()=>{
   if(swingTurn.watch!==watch||watch.owner!==who.u)return;
   endSwingWatch();status.textContent='Stopped watching '+title+'.';
  };
  const queued=[];
  if(tracking&&window.matchMedia('(min-width:900px)').matches)mountTrackingBar(watch,button,queued);
  else{controls.append(button);row.append(controls);}
  scrollLatest();
  function tick(){
   if(swingTurn.watch!==watch)return;
   if(disposed||!identityReady||who.u!==watch.owner||!controls.isConnected||localOnly.checked){
    endSwingWatch();return;
   }
   if(document.hidden||busy||document.querySelector('dialog[open]'))return;
   const result=check.check();
   if(!result){
    endSwingWatch();status.textContent='Stopped watching '+title+'. The drawing or chart changed.';return;
   }
   if(result.pending){
    watch.pending=result.pending;
    if(result.done&&watch.action){
     watch.finished=result.expired.length?'Retest window expired.':'Break and retest complete.';
    }
   }
   if(!queued.length&&!result.events.length&&!result.added?.length&&!result.expired?.length)return;
   const changes=[...result.events,...(result.added||[])];
   changes.sort((a,b)=>(a.time??a.confirmed)-(b.time??b.confirmed));
   const lines=[];
   for(const e of changes){
    const category=e.confirmed?'new swings':e.kind==='sweep'?'sweeps':e.kind==='retest'?'retests':'breaks';
    const label=e.side+' '+e.price;
    const marked=result.marked?.some(m=>m.side===e.side&&m.time===e.time&&m.price===e.price&&m.kind===(e.kind||'break'));
    let line=e.confirmed?'New '+label+'.':
     e.kind==='sweep'?label+' swept. Close '+e.close+'.':
     e.kind==='retest'?label+' retested. Close '+e.close+'.':
     label+' broke. Close '+e.close+'.';
    if(marked){
     if(result.pending){
      line+=e.kind==='retest'?' Pair complete.':' Waiting for retest.';
     }else{
      line+=' Marked.';
      if(watch.action?.once)watch.action=null;
     }
    }
    watch.total++;
    watch.recent.push({line,event:e});
    if(watch.recent.length>12)watch.recent.shift();
    if(watch.focus==='everything'||watch.focus===category)lines.push(line);
   }
   for(const e of result.expired||[]){
    const note=e.side+' '+e.price+' left the tracking window before a retest.';
    watch.total++;watch.recent.push({line:note});
    if(watch.recent.length>12)watch.recent.shift();
    lines.push(note);
   }
   if(result.done)watch.action=null;
   if(lines.length||changes.length)watch.refresh?.();
   if(watch.muted)return;
   // Keep chart actions current during typing without interrupting the draft.
   queued.push(...lines);
   if(queued.length>3)queued.splice(0,queued.length-2,'More in tracking recap.');
   if(!queued.length||input.value.trim())return;
   if(!tracking&&!result.remaining)endSwingWatch();
   const previous=log.lastElementChild;
   const alerts=queued.splice(0);
   const notice=title+' · '+alerts.join(' ')+(tracking||result.remaining?'':' Watch complete.');
   if(panel.hidden&&watch.notify&&window.matchMedia('(min-width:900px)').matches&&!live?.on()){
    message('assistant',notice,false);
    watch.notify(alerts.length);
   }else speakUp(notice);
   if(swingTurn.links.get(previous)===link)swingTurn.links.set(log.lastElementChild,link);
  }
  // React to a candle change on the next frame. Poll as a fallback for
  // chart engines without data subscriptions and to flush queued notices.
  const series=link.chart.series;
  let frame=0,latest=link.chart.cx.bars().at(-1)?.time;
  const wake=()=>{
   if(frame||swingTurn.watch!==watch)return;
   frame=requestAnimationFrame(()=>{
    frame=0;
    if(swingTurn.watch===watch)tick();
   });
  };
  const changed=()=>{
   if(swingTurn.watch!==watch)return;
   let time;
   try{time=link.chart.cx.bars().at(-1)?.time;}catch{wake();return;}
   if(time!==latest){latest=time;wake();}
  };
  let subscribed=false;
  if(series?.subscribeDataChanged&&series.unsubscribeDataChanged){
   try{series.subscribeDataChanged(changed);subscribed=true;}catch{}
  }
  const flush=()=>{if(queued.length&&!input.value.trim())wake();};
  input.addEventListener('input',flush);
  watch.detach=()=>{
   if(frame)cancelAnimationFrame(frame);
   if(subscribed)try{series.unsubscribeDataChanged(changed);}catch{}
   input.removeEventListener('input',flush);
  };
  watch.timer=setInterval(tick,1000);
  return true;
 }
 async function swingMemoryTurn(q,request,tools,stale){
  const reply=text=>{
   if(input.value.trim()===q)input.value='';
   message('user',q,false,false,true,true);message('assistant',text,false,false,true,true);
   status.textContent='Ready';
  };
  if(localOnly.checked)return reply('Turn off page-only mode to manage saved swing settings.');
  if(request.operation==='invalid')return reply('Try “Set my swing defaults to 60 candles, nearest only”. Choose 10–300 candles.');
  if(request.operation==='capture'){
   const link=swingTurn.links?.get(log.lastElementChild);
   if(!link?.receipt||!link.chart||link.owner!==who.u||!routineLinkCurrent(link,routineContext(),Date.now()))
    return reply('Draw swing levels on this chart first, then ask me to remember the settings.');
   const count=Number(/ over the last (\d+) candles$/.exec(link.intent.drawing)?.[1]||100);
   const rule=tools.swingActiveRule(link.receipt,petWorld);
   request={operation:'save',count,filter:rule==='intact'?'unbroken':rule};
  }
  const epoch=lessonEpoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);
  const current=()=>!disposed&&identityReady&&!stale()&&!panel.hidden&&!document.hidden&&!localOnly.checked&&epoch===lessonEpoch&&petWorld.alertUserReady();
  const send=payload=>api({action:'companionSwingDefault',expectedUser:who.u,...payload},controller.signal);
  working(true);
  let response;
  try{
   if(swingRevision===null&&request.operation!=='read'){
    const initial=await send({operation:'read'});
    if(!current())return;
    if(!Number.isSafeInteger(initial.swingRevision))return reply('I couldn’t read your saved settings. Nothing changed.');
    swingRevision=initial.swingRevision;
   }
   response=await send({...request,revision:swingRevision});
  }catch(e){
   if(current())reply(e.message?.startsWith('Swing settings changed')?'Your settings changed elsewhere. Say “Check my swing settings” first.':'I couldn’t verify your swing settings. Say “Check my swing settings” to review.');
   return;
  }finally{clearTimeout(timer);if(!disposed)working(false);}
  const pref=response?.swing;
  if(!pref||!Number.isSafeInteger(response.swingRevision)){
   if(current())reply('I couldn’t verify your swing settings.');
   return;
  }
  if(response.swingRevision<swingRevision){
   if(current())reply('Your settings have changed. Say “Check my swing settings” to see the latest.');
   return;
  }
  swingRevision=response.swingRevision;
  hasSwingDefault=pref.state!=='missing';
  if(!current())return;
  const prefix=request.operation==='save'?'Saved. ':request.operation==='forget'?(response.unchanged?'No chat preference to remove. ':'Chat preference removed. '):'';
  const description=pref.state==='matched'?(pref.source==='chat'?'Chat':'Library')+' · '+pref.count+' candles · '+(pref.filter||'all')+' levels.':
   pref.state==='missing'?'Chart default · 100 candles · all levels.':pref.state==='conflict'?'Your Library swing rules disagree.':'Check the swing rule in your Library.';
  reply(prefix+description+(!autoSwing.checked?' Automatic defaults are off.':''));
 }
 function librarySwingTurn(q,tools,stale){
  if(!lengths||!reader)return;
  const memory=swingMemoryRequest(q,tools);
  if(memory)return swingMemoryTurn(q,memory,tools,stale);
  const explicit=/^(.*?) (?:using|from|according to|based on|with) (?:my |the )?(?:library|playbook|notes)(?: (?:rules|settings))?[.!?]*$/i.exec(q);
  const prefix=/^(?:use|follow) my (?:library|playbook|notes)(?: (?:rules|settings))? (?:and |to )(.+)$/i.exec(q);
  const command=explicit?.[1]||prefix?.[1];
  const automatic=!command;
  if(automatic&&(!hasSwingDefault||!autoSwing.checked||localOnly.checked))return;
  const intent=tools.swingChartRequest?.(command||q);
  if(!intent||intent.track)return;
  if(automatic&&intent.filter&&intent.drawing.includes(' over the last '))return;
  if(!chartPage&&!intent.market&&!localOnly.checked)return askSwingMarket(q,{...intent,pendingLibrary:automatic?'auto':'explicit'});
  return applyLibrarySwing(q,intent,tools,stale,automatic);
 }
 async function applyLibrarySwing(q,intent,tools,stale,automatic){
  const stop=text=>{status.textContent=text;};
  if(localOnly.checked)return stop('Library lookup is off in page-only mode.');
  if(!chartPage&&!intent.market)return stop('Name a market or open the chart first.');
  const before=chartPage?petWorld.chartState():null;
  if(chartPage&&!before?.market)return stop('Wait for the active chart to load.');
  const epoch=lessonEpoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2800);
  let pref;
  working(true);
  try{
   const response=await api({action:'companionEvidence',preference:'swingLevels',expectedUser:who.u,automatic},controller.signal);
   pref=response?.swing;
  }catch{}finally{clearTimeout(timer);if(!disposed)working(false);}
  if(disposed||!identityReady||stale()||panel.hidden||document.hidden||localOnly.checked||epoch!==lessonEpoch||!petWorld.alertUserReady())return;
  if(input.value.trim()&&input.value.trim()!==q)return stop('Your request changed. Nothing drawn.');
  if(before){
   const now=petWorld.chartState();
   if(!now||['market','frame','activeChart','layout','replay'].some(k=>now[k]!==before[k]))return stop('The chart changed. Ask again on the active chart.');
  }
  if(automatic&&!autoSwing.checked)return stop('Library defaults turned off. Ask again to use the chart defaults.');
  if(!pref)return stop('I couldn’t verify your Library settings. Nothing drawn.');
  if(automatic&&pref.state==='missing'){
   hasSwingDefault=false;
   return chartMarkupTurn(q,intent);
  }
  if(pref.state==='conflict')return stop('Your Library has conflicting swing settings. Keep one rule and retry.');
  if(pref.state!=='matched'||!Number.isInteger(pref.count)||pref.count<10||pref.count>300||
     ![null,'unbroken','broken','swept','retested','nearest'].includes(pref.filter))
   return stop('Add a line to your Library like “A and V levels: last 60 candles, unbroken only”. Use 10–300 candles.');
  // The user selects the action, instrument and timeframe. Only two typed values can come from a file.
  const requestedCount=/ over the last (\d+) candles$/.exec(intent.drawing);
  const drawing=requestedCount?intent.drawing:intent.drawing+' over the last '+pref.count+' candles';
  const filter=intent.filter||pref.filter;
  const verified=tools.swingChartRequest(filter?'mark only '+filter+' '+drawing.slice(5):drawing);
  if(!verified||verified.drawing!==drawing)return stop('Couldn’t verify those swing settings. Nothing drawn.');
  const swingOverride=!!requestedCount&&Number(requestedCount[1])!==pref.count||
   (verified.filter||null)!==(pref.filter==='unbroken'?'intact':pref.filter);
  return chartMarkupTurn(q,{...intent,...verified,market:intent.market,frame:intent.frame,swingOverride,librarySwing:pref.source==='chat'?'chat':'file'});
 }
 function askSwingMarket(q,intent){
  clearRecovery();input.value='';message('user',q,false);
  const levels=intent.drawing.slice(5).replace(/\b[av]\b/g,c=>c.toUpperCase());
  message('assistant','Which market should I use'+(intent.frame?' on '+intent.frame:'')+' for '+(intent.filter?intent.filter+' ':'')+levels+'?',false);
  status.textContent='Ready';rememberSwing(log.lastElementChild,intent);return true;
 }
 function swingTurn(q,api,stale=()=>false){
  const row=log.lastElementChild,link=swingTurn.links?.get(row);
  if(watchSwingTurns(q,api,link))return true;
  let intent=api?.swingChartRequest?.(q);
  if(!intent&&link&&row.isConnected&&link.owner===who.u){
   const now=Date.now();
   if(now>=link.at&&now-link.at<120000&&(!link.current||routineLinkCurrent(link,routineContext(),now))){
    const answer=link.receipt&&api?.swingReadback?.(q,link.receipt,petWorld);
    if(answer){
     clearRecovery();input.value='';message('user',q,false);message('assistant',answer,false);
     // Preserve the original expiry and chart binding through an explanation.
     swingTurn.links.set(log.lastElementChild,link);
     swingRestoreControl(link,api);
     status.textContent='Ready';return true;
    }
    const source=link.receipt?{...link.intent,filter:api?.swingActiveRule?.(link.receipt,petWorld)}:link.intent;
    intent=api?.swingRetarget?.(q,source);
    if(intent&&source.pendingLibrary){
     // Resolve only after the user names the market so a changed file cannot leave stale settings.
     const automatic=source.pendingLibrary==='auto';
     if(!intent.market)return askSwingMarket(q,{...intent,pendingLibrary:source.pendingLibrary});
     if(!automatic||autoSwing.checked&&!localOnly.checked)return applyLibrarySwing(q,intent,api,stale,automatic);
    }
    if(intent&&source.librarySwing&&intent.filter===source.filter)
     intent={...intent,librarySwing:source.librarySwing,swingOverride:source.swingOverride};
   }
  }
  if(!intent)return;
  if(!chartPage&&!intent.market)return askSwingMarket(q,intent);
  // Rebuild a portable command for the Desk handoff. Keep the actual reply in chat.
  return chartMarkupTurn(q,intent);
 }
 function captureChartRoutine(row,q,intent,current,receipt=null){
  try{
   if(intent?.drawing&&window.AureumPetTasks?.swingChartRequest?.(intent.drawing)&&current())
    rememberSwing(row,{...intent,frame:petWorld.chartState()?.frame||intent.frame},current,receipt);
   const command=chartRoutineTurn.repeated?.get(intent)||
    window.AureumPetTasks?.completedRoutineCommand?.(q,intent);
   if(command&&current()){
    rememberChartRoutine(row,{command,current,sourceFrame:petWorld.chartState()?.frame,owner:who.u});
    const grid=openRoutineGrid();
    if(grid)rememberPanelDrawing(row,grid,grid.activeChart-1,command,()=>routineLinkCurrent(
     chartRoutineTurn.links?.get(row),routineContext(),Date.now()));
   }
  }catch{/* A completed chart command remains usable without a shortcut. */}
 }
 function routineLinkCurrent(link,chart,now){
  return !!link&&!!chart&&now>=link.at&&now-link.at<120000&&chart.cx===link.chart.cx&&
   chart.series===link.chart.series&&chart.key===link.chart.key&&(!link.current||link.current());
 }
 function routedChartRoutine(q,api,expected=null){
  if(typeof q!=='string'||!api?.chartRoutineDestination)return null;
  const destination=api.chartRoutinePanels?.(q)||api.chartRoutineDestination(q);
  if(!destination)return null;
  const {market,frame,name}=destination;
  const stored=chartRoutines.handle('run chart routine '+name,api.chartRoutineIntent);
  if(!stored?.intent)return {text:stored?.text||'I couldn’t verify that chart routine.'};
  let intent,signature;
  if(destination.panels){
   const count=destination.panels.length;
   const drawings=stored.intent.steps.filter(step=>step.drawing).length*count;
   if(drawings>8)return {text:'That routine needs '+drawings+' drawings across '+count+' charts. Choose fewer charts or reduce the routine to eight drawings in total.'};
   intent=api.chartRoutinePanelIntent?.(q,stored.command);
   if(!intent?.panelSteps?.length||!intent.panels||JSON.stringify(destination.panels)!==
      JSON.stringify(intent.panels.map(({market,frame})=>({market,frame}))))
    return {text:'I couldn’t verify all the routine steps for those charts. No panels changed.'};
   // Bind the ordered destinations as well as the saved steps across navigation.
   signature=JSON.stringify([destination.panels,stored.name,stored.command,intent.panelSteps]);
  }else{
   intent={...stored.intent,market,frame};
   signature=JSON.stringify([market,frame,stored.name,stored.command,stored.intent]);
  }
  if(expected!==null&&expected!==signature)return {text:'The chart request or routine changed. Review it again before running it.'};
  return {intent,signature,current:stored.current,name:stored.name};
 }
 function openRoutineGrid(){
  if(!chartPage||!identityReady||disposed||localOnly.checked||panel.hidden||document.hidden||document.querySelector('dialog[open]'))return null;
  try{return onDesk()?.chartVisiblePanels?.()||null;}catch{return null;}
 }
 function rememberPanelDrawing(row,grid,source,command,current){
  if(!grid?.panels?.[source]||!row?.isConnected||log.lastElementChild!==row)return;
  const steps=window.AureumPetTasks?.chartRoutineIntent?.(command)?.steps;
  if(!steps?.length||steps.some(step=>!step.drawing||step.indicators))return;
  rememberDrawingSources(row,grid,[{source,drawings:steps.map(step=>step.drawing),current}]);
 }
 function rememberDrawingSources(row,grid,sources){
  if(!row?.isConnected||log.lastElementChild!==row||!sources.length)return;
  (repeatDrawingRequest.links??=new WeakMap()).set(row,{row,grid,sources,at:Date.now()});
 }
 function earlierDrawingLink(q,api){
  if(!api?.earlierDrawingRequest||!/\b(?:earlier|previous|original|first)\b/i.test(q))return null;
  const grid=openRoutineGrid();
  const request=api.earlierDrawingRequest(q,grid?.panels||[]);
  if(!request)return null;
  if(request.error||!grid)return {panelError:request.error||'Open the original chart layout first.'};
  return drawingReplyLink(request,grid,api);
 }
 function drawingReplyLink(request,grid,api){
  // Only original reply rows in the active transcript count. Clarification
  // rows share a link, but must not become new copies of the source.
  let latest=true,match=null;
  for(let row=log.lastElementChild;row;row=row.previousElementSibling){
   const entry=repeatDrawingRequest.links?.get(row);
   if(!entry||entry.row!==row)continue;
   if(!latest&&request.order==='current')break;
   if(latest&&request.order==='latest'){latest=false;continue;}
   latest=false;
   const panel=entry.grid.panels[request.source],target=grid.panels[request.source];
   if(!panel||!target||panel.market!==target.market||panel.frame!==target.frame)continue;
   const origin=entry.sources.find(item=>item.source===request.source);
   if(!origin?.drawings.some(drawing=>request.kind===null||api.drawingUndoKind(drawing)===request.kind))continue;
   match=entry;
   if(request.order==='latest')break;
  }
  if(!match)return {panelError:'I couldn’t find that earlier drawing in this chat. Name the original chart and drawing type.'};
  // Do not substitute another drawing if the requested one is stale or undone.
  return {link:match,command:request.command};
 }
 function saveDrawingRoutine(q,api){
  if(!api?.saveDrawingRequest||!/\b(?:save|remember)\b/i.test(q))return null;
  const grid=openRoutineGrid();
  const request=api.saveDrawingRequest(q,grid?.panels||[]);
  if(!request)return null;
  if(request.error||!grid)return {text:request.error||'Open the original layout before saving those drawings.'};
  const {link,panelError}=drawingReplyLink(request,grid,api);
  if(!link)return {text:panelError};
  const origin=link.sources.find(item=>item.source===request.source);
  const drawings=origin.drawings.filter(d=>request.kind===null||api.drawingUndoKind(d)===request.kind);
  if(request.kind&&!request.plural&&drawings.length>1)
   return {text:'Several drawings match on that panel. Ask for the plural to save them together.'};
  const command=drawings.join(' then ');
  // Persist portable drawing instructions only, never layer handles, quotes or a market.
  const steps=api.chartRoutineIntent(command)?.steps;
  if(!steps||steps.length!==drawings.length||steps.some((step,i)=>step.indicators||step.drawing!==drawings[i]))
   return {text:'Those drawings can’t be saved together. Try a shorter selection.'};
  const age=Date.now()-link.at;
  try{
   if(link.row.isConnected&&age>=0&&age<120000&&origin.current())
    return chartRoutines.handle(q,api.chartRoutineIntent,{name:request.name,command});
  }catch{}
  return {text:'The drawing changed or the two-minute shortcut expired. Nothing was saved.'};
 }
 function repeatDrawingRequest(q,api){
  const row=log.lastElementChild,earlier=earlierDrawingLink(q,api);
  if(earlier?.panelError)return earlier;
  const link=earlier?.link||repeatDrawingRequest.links?.get(row);
  if(!link)return null;
  if(earlier)q=earlier.command;
  const {grid,sources,at,choices}=link;
  const same=link.lastSource!=null&&/^(?:from )?(?:the )?same (?:one|source|panel|chart)[.!]?$/i.test(q.trim());
  const sourcePlans=sources.map(({source,drawings})=>({source,drawings}));
  const pending=choices?.length?{choices,subject:link.subject,position:link.position}:null;
  const prior=link.history||[];
  const revision=pending&&prior.length?api?.reviseSourceReply?.(q,grid.panels,sourcePlans,prior):null;
  const named=pending&&!revision?.prompt&&api?.combinedSourceReply?.(q,grid.panels,sourcePlans,pending);
  const combined=named?.command?named:revision||named;
  const answer=combined||(pending?api?.drawingSourceReply?.(same?'panel '+(link.lastSource+1):q,grid.panels,choices):null);
  if(answer?.command)q=answer.command;
  // The parser sees commands and panel numbers. Only this reply can verify the original layers.
  const sourced=revision?.prompt?revision.prompt:
   answer?.error?{error:answer.error,choices,subject:link.subject,position:link.position}:
   api?.sourcedPanelDrawings?.(q,grid.panels,sourcePlans);
  if(earlier&&(!sourced||sourced.error))return {panelError:sourced?.error||'I couldn’t verify the earlier drawing.'};
  const single=sources.length===1?sources[0]:null;
  if(!sourced&&!single)return null;
  const multi=sourced||api?.multiPanelDrawings?.(q,grid.panels,single.source,single.drawings);
  const selected=multi||api?.selectedPanelDrawings?.(q,grid.panels,single.source,single.drawings);
  const request=selected||api?.repeatPanelDrawings?.(q,grid.panels,single.source);
  if(!request)return null;
  const stale={panelError:'The drawing or layout changed, or the shortcut expired. Ask for the drawings again.'};
  const age=Date.now()-at;
  if(!row.isConnected||!link.row.isConnected||age<0||age>=120000||!openRoutineGrid())return stale;
  if(request.error){
   const chosen=answer?.command&&choices?.find(c=>c.command===answer.command);
   // Preserve the offered commands, not just the market label. Backtracking
   // can then replay later choices against the corrected original request.
   const history=revision?.history??(answer?.error?prior:chosen?[...prior,{...pending,source:chosen.source}]:[]);
   return {panelError:request.error,retry:true,choices:request.choices,subject:request.subject,
    position:request.position,history,lastSource:history.at(-1)?.source,wrong:answer?.error};
  }
  // Resolve every destination before asking the chart driver to change focus.
  // Keep clause order even when one chart receives several different drawings.
  let panelSteps;
  if(multi)panelSteps=multi.steps;
  else{
   const {indices}=request,drawings=selected?selected.drawings:single.drawings;
   if(!indices?.length||!drawings?.length)return stale;
   panelSteps=drawings.flatMap(drawing=>indices.map(index=>({index,drawing})));
  }
  if(!Array.isArray(panelSteps)||!panelSteps.length)return stale;
  if(panelSteps.length>8)return {panelError:'That would add more than eight drawings. Choose fewer panels or drawings.',retry:true};
  const panels=grid.panels.map(p=>({...p,drawings:[]}));
  const required=new Set();
  for(const step of panelSteps){
   const {index,drawing}=step;
   const origin=sourced?sources.find(entry=>entry.source===step.source):single;
   if(!origin||!Number.isInteger(index)||index===origin.source||!panels[index]||!drawing)return stale;
   required.add(origin);
   panels[index].drawings.push(drawing);
  }
  try{
   for(const origin of required)if(!origin.current())return stale;
  }catch{return stale;}
  return {panels,panelSteps:panelSteps.map(({index,drawing})=>({index,drawing})),indicators:[],snapshot:grid};
 }
 function repeatDrawingTurn(q,api){
  const previous=log.lastElementChild;
  const pending=repeatDrawingRequest.links?.get(previous);
  if(pending?.choices?.length&&/^(?:cancel (?:the )?copy|never mind|nevermind|stop copying)[.!]?$/i.test(q.trim())){
   pending.controls?.remove?.();repeatDrawingRequest.links.delete(previous);
   clearRecovery();input.value='';message('user',q,false);message('assistant','Copy cancelled. No drawings were added.',false);
   status.textContent='Ready';return true;
  }
  // In a one-chart layout there is no second panel to copy into.
  // Let an explicit market or interval follow-up use the active chart.
  if(pending?.grid?.panels?.length===1&&!pending.choices?.length){
   const last=chartRoutineTurn.links?.get(previous);
   if(last?.command&&api?.routineRedirect?.(q,last.command,last.sourceFrame))return null;
  }
  const request=repeatDrawingRequest(q,api);
  if(!request)return null;
  const link=repeatDrawingRequest.links.get(log.lastElementChild);
  link?.controls?.remove?.();
  if(!request.retry)return chartMarkupTurn(q,request);
  // A short answer resolves only this reply. Preserve the original time and grid.
  clearRecovery();input.value='';message('user',q,false);
  const choices=request.choices?.length?request.choices:null;
  const names=link.sources.filter(item=>!choices||choices.some(c=>c.source===item.source)).map(({source,drawings})=>{
   const target=link.grid.panels[source];
   if(choices)return 'panel '+(source+1)+' ('+target.market.toUpperCase()+' '+target.frame+')';
   const list=drawings.map(d=>d.replace(/^(?:draw|mark|map) /,'').replace(/fibonacci/g,'Fibonacci')).join(' or ');
   return list+' from panel '+(source+1);
  });
  const {subject,position,lastSource,history}=request;
  const what=(subject||'this drawing').replace(/fibonacci/g,'Fibonacci');
  const summary=history.map(item=>'panel '+(item.source+1)+' for '+item.subject.replace(/fibonacci/g,'Fibonacci'));
  const note=request.wrong?request.wrong+' ':summary.length?'I’ll use '+summary.join(', ')+'. ':'';
  const prompt=!choices?request.panelError+' I can copy '+names.join(', or ')+'.':
   names.length===1?'Only '+names[0]+' can supply '+what+'. Select it or tell me the panel number.':
   'Which source should I use for '+what+', '+names.join(' or ')+'?';
  message('assistant',note+prompt,false);
  const row=log.lastElementChild;
  const controls=choices?element('div','ac-shortcuts ac-drawing-controls'):null;
  repeatDrawingRequest.links.set(row,{...link,choices,controls,subject,position,lastSource,history});
  if(controls){
   const option=(label,reply)=>{
    const button=element('button','',label);
    button.type='button';
    button.onclick=()=>{
     if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||row!==log.lastElementChild)return;
     if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
     ask(reply);
    };
    controls.append(button);
   };
   for(const {source} of choices){
    const target=link.grid.panels[source];
    option('Panel '+(source+1)+' · '+target.market.toUpperCase()+' '+target.frame,'From panel '+(source+1));
   }
   if(history.length)option('Change previous answer','Change previous answer');
   option('Cancel copy','Cancel copy');
   row.append(controls);scrollLatest();
  }
  status.textContent='Ready';return true;
 }
 function visibleChartRoutine(q,api,review=null){
  const request=api?.visibleRoutineRequest?.(q);
  if(!request)return null;
  const {name,scope}=request;
  const snapshot=review?review.grid:openRoutineGrid();
  if(!snapshot)return {text:'Open two to four charts with fresh candles and exit replay first.'};
  if((scope==='both'||scope==='other')&&snapshot.panels.length!==2)
   return {text:'“Both” and “the other chart” need exactly two charts. Choose a panel number or say “all open charts”.'};
  const stored=chartRoutines.handle('run chart routine '+name,api.chartRoutineIntent);
  if(!stored?.intent)return {text:stored?.text||'I couldn’t verify that routine.'};
  if(review&&(stored.command!==review.review||JSON.stringify(stored.intent)!==review.plan))
   return {text:'The saved steps changed. Review the routine again.'};
  const shared=scope==='all'||scope==='both';
  const steps=stored.intent.steps;
  if(!shared&&steps.some(step=>step.indicators))
   return {text:'Indicators apply to all panels. Run '+name+' on all open charts or choose a drawing-only routine for one panel.'};
  if(shared&&steps.filter(step=>step.drawing).length*snapshot.panels.length>8)
   return {text:'That would draw more than eight marks. Choose fewer panels or a shorter routine.'};
  const plan=api.visibleRoutineIntent(q,stored.command,snapshot);
  if(!plan?.panelSteps?.length||!stored.current())return {text:'Check the panel number and saved steps. No changes made.'};
  // Only the chart driver can verify this in-memory snapshot. Never send
  // it to a different workspace or rebuild it from the visible panel labels.
  return {intent:{...plan,snapshot},name:stored.name,current:stored.current};
 }
 function chartRoutineTurn(q,api){
  const previous=log.lastElementChild,link=chartRoutineTurn.links?.get(previous);
  if(link?.choose&&/^(?:cancel(?: (?:that|the change|change))?|never ?mind|leave it|stop)[.!]?$/i.test(q.trim())){
   link.controls?.remove?.();chartRoutineTurn.links.delete(previous);
   clearRecovery();input.value='';message('user',q,false);message('assistant','Cancelled. I left the chart and drawings unchanged.',false);
   status.textContent='Ready';return true;
  }
  const save=/^(?:please )?(?:save|remember) (?:that|this|it|this setup|that setup) as (?:a chart routine called |chart routine )?([a-z0-9][a-z0-9 -]{0,31})[.!]?$/i.exec(q);
  const relative=link?.review&&/^(?:please )?(?:run|apply) (?:it|that|this|that routine|this routine) ((?:on|to|across) .+)$/i.exec(q);
  const replay=relative||link?.review&&/^(?:please )?(?:run|apply) (?:it|that|this|that routine|this routine)[.!]?$/i.test(q);
  let result=saveDrawingRoutine(q,api);
  const redirect=!result&&link?.command&&link.sourceFrame&&
   (api?.routineRedirect?.(q,link.command,link.sourceFrame)||
    link.choose&&api?.routineRedirect?.(link.choose,link.command,link.sourceFrame,q));
  if(redirect){
   let valid=false;
   try{valid=previous.isConnected&&link.owner===who.u&&routineLinkCurrent(link,routineContext(),Date.now());}catch{}
   link.controls?.remove?.();chartRoutineTurn.links.delete(previous);
   if(valid&&redirect.choose){
    clearRecovery();input.value='';message('user',q,false);message('assistant',redirect.text,false);
    const row=log.lastElementChild,controls=element('div','ac-shortcuts ac-drawing-controls');
    const pending={...link,choose:redirect.choose,controls};
    chartRoutineTurn.links.set(row,pending);
    const option=(label,answer,index)=>{
     const button=element('button','',label);
     button.type='button';button.dataset.saturnChoice=String(index);
     button.onclick=()=>{
      if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||row!==log.lastElementChild||
         chartRoutineTurn.links.get(row)!==pending)return;
      if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
      ask(answer);
     };
     controls.append(button);
    };
    redirect.options.forEach((name,i)=>option((i+1)+' · '+name.replace(/^(?:a|an) /,'').replace(/fibonacci/g,'Fibonacci'),'Drawing '+(i+1),i+1));
    option('Cancel change','Cancel change',0);
    row.append(controls);scrollLatest();
    status.textContent='Ready';return true;
   }
   if(valid&&redirect.intent){
    // Carry the verified revision forward only after every step completes.
    (chartRoutineTurn.repeated??=new WeakMap()).set(redirect.intent,redirect.command);
    return chartMarkupTurn(q,redirect.intent);
   }
   result={text:'That setup changed or expired. Repeat the full chart request to use it again.'};
  }
  if(!result&&(save&&link?.command||replay)){
   result={text:'That chart or routine changed, or the shortcut expired. Review it again on the active chart.'};
   try{
    if(previous.isConnected&&routineLinkCurrent(link,routineContext(),Date.now())){
     if(save)result=chartRoutines.handle(q,api.chartRoutineIntent,{name:save[1],command:link.command});
     else if(relative)result=visibleChartRoutine('run chart routine '+link.name+' '+relative[1],api,link)||{text:'Choose a visible panel or say “run it on all open charts” after reviewing the routine.'};
     else{
      const stored=chartRoutines.handle('run chart routine '+link.name,api.chartRoutineIntent);
      if(stored?.command===link.review&&JSON.stringify(stored.intent)===link.plan)result=stored;
     }
    }
   }catch{/* Reject a stale shortcut. */}
   chartRoutineTurn.links.delete(previous);
   previous.querySelector('[data-run-routine]')?.parentElement?.remove();
  }else if(!result){
   const route=visibleChartRoutine(q,api)||routedChartRoutine(q,api);
   if(route?.intent){
    if(!panel.hidden&&!document.hidden&&!document.querySelector('dialog[open]')&&route.current())
     return chartMarkupTurn(q,route.intent,null,route);
    result={text:'Return to the active page and close any dialogs before running the routine.'};
   }else if(route)result=route;
   else if(/\b(?:run|apply) (?:my )?chart routine\b/i.test(q)&&
           /^(?:(?:hey )?saturn[, ]+)?(?:please )?(?:open|load|switch|pull up|go to|bring up|take me to|show me|(?:run|apply) (?:my )?chart routine .+ on .+)\b/i.test(q))
    result={text:'I couldn’t verify that destination. Try “open Gold 1h and run chart routine London”.'};
   else result=chartRoutines.handle(q,api?.chartRoutineIntent);
  }
  if(!result)return null;
  if(result.intent&&chartPage&&!panel.hidden&&!document.hidden&&!document.querySelector('dialog[open]')&&!petWorld.chartState?.()?.replay)
   return chartMarkupTurn(q,result.intent,null,result.current?result:null);
  clearRecovery();input.value='';message('user',q,false);
  message('assistant',result.text||'Open the target chart, exit replay and close any dialogs before running '+result.name+'.',false);
  const row=log.lastElementChild;
  if(result.review)result.grid=openRoutineGrid();
  if(result.review&&rememberChartRoutine(row,result)){
   const group=element('div','ac-shortcuts'),button=element('button','','Run routine');
   button.type='button';button.dataset.runRoutine='true';
   button.title='Run these steps on the current chart within two minutes.';
   button.onclick=()=>{
    if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||row!==log.lastElementChild)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
    ask('Run it');
   };
   group.append(button);
   if(result.grid){
    const all=element('button','','Run on all charts');
    all.type='button';
    all.onclick=()=>{
     if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||row!==log.lastElementChild)return;
     if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
     ask('Run it on all open charts');
    };
    group.append(all);
   }
   row.append(group);scrollLatest();
  }
  if(result.names?.length){
   const group=element('div','ac-shortcuts');
   group.style.flexWrap='wrap';
   for(const name of result.names){
    const button=element('button','',name);
    button.type='button';
    button.onclick=()=>{
     if(busy||disposed||!identityReady||panel.hidden||!row.isConnected||row!==log.lastElementChild)return;
     if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
     ask('Show chart routine '+name);
    };
    group.append(button);
   }
   row.append(group);scrollLatest();
  }
  status.textContent='Ready';return true;
 }
 // Only explicit defaults are stored. Keep chart content and chat text out of this record.
 function drawingPreferenceStore(user,storage,allowed){
  const key='saturn.drawing.colours.v1.'+encodeURIComponent(user);
  const kinds={box:'boxes',fib:'Fibonacci',supply:'supply',demand:'demand',trend:'trend lines',range:'highs and lows',
   sr:'support and resistance',gaps:'fair value gaps',levels:'key levels',liquidity:'liquidity'};
  const colours=new Set('blue red green purple orange gold yellow pink teal white black grey'.split(' '));
  const aliases=new Map(Object.entries(kinds).map(([key,label])=>[label.toLowerCase(),key]));
  for(const [name,id] of Object.entries({box:'box',fib:'fib','fibonacci retracements':'fib','trend line':'trend',
   'supply zones':'supply','demand zones':'demand','supply zone':'supply','demand zone':'demand',range:'range',
   's/r':'sr',fvgs:'gaps',fvg:'gaps','liquidity maps':'liquidity'}))aliases.set(name,id);
  const available=()=>{
   if(!user||!allowed())return null;
   const db=storage(),account=JSON.parse(db.getItem('ms-acct')||'null')?.u;
   return account!=null&&account!==user?null:db;
  };
  const read=db=>{
   const raw=db.getItem(key);
   if(!raw||raw.length>1024)return {};
   let saved;
   try{saved=JSON.parse(raw);}catch{return {};}
   return Object.fromEntries(Object.keys(kinds).filter(k=>Object.hasOwn(saved||{},k)&&colours.has(saved[k])).map(k=>[k,saved[k]]));
  };
  const describe=values=>Object.entries(values).map(([k,v])=>kinds[k]+' in '+v).join(', ');
  const handle=q=>{
   if(typeof q!=='string'||q.length>320||/[\r\n]/.test(q))return null;
   const text=q.trim().toLowerCase().replace(/\s+/g,' ').replace(/^(?:hey )?saturn[, ]+/,'').replace(/^please /,'').replace(/[.!]$/,'').replace(/\bgray\b/g,'grey');
   const show=/^(?:show|list|what are)(?: me)? (?:my |the )?(?:saved |default )?drawing colou?rs\??$/.test(text);
   const forget=/^(?:forget|clear|delete) (?:all )?(?:my |the )?(?:saved |default )?(.+?) colou?rs?$/.exec(text);
   const save=/^(?:always (?:draw|mark|plot)|remember to (?:draw|mark|plot)|set (?:my )?default drawing colou?rs? to) (.+)$/.exec(text);
   if(!show&&!save&&!forget)return null;
   const remove=forget&&aliases.get(forget[1]);
   if(forget&&!remove&&forget[1]!=='drawing')return null;
   const changes={};
   if(save){
    const body=save[1].replace(/\b(support and resistance|highs and lows)\b/g,name=>name.replace(' and ',' & '));
    for(const item of body.split(/, *(?:and )?| and /)){
     const part=item.replace(/^(?:draw |mark |plot )?(?:my |the )?/,'').replace(' & ',' and ');
     const paint=/^(.+?) (?:in |with )?([a-z]+)$/.exec(part);
     const first=part.split(' ')[0],prefix=colours.has(first);
     const k=aliases.get(prefix?part.slice(first.length+1):paint?.[1]),v=prefix?first:paint?.[2];
     if(!k||!colours.has(v)||Object.hasOwn(changes,k))return 'No preferences changed. Try “always draw supply in red and demand in green”.';
     changes[k]=v;
    }
   }
   try{
    const db=available();
    if(!db)return 'Drawing preferences are unavailable for this account or mode.';
    const values=read(db);
    if(show)return Object.keys(values).length?'Your drawing colours on this browser are '+describe(values)+'.':'No drawing colours saved on this browser.';
    if(remove)delete values[remove];
    if(save)Object.assign(values,changes);
    if((forget&&!remove)||!Object.keys(values).length)db.removeItem(key);
    else db.setItem(key,JSON.stringify(values));
    if(forget)return remove?'Cleared the saved colour for '+kinds[remove]+'.':'Cleared your saved drawing colours. Existing drawings stayed in place.';
    return 'Saved for new drawings on this browser. I’ll draw '+describe(changes)+'. You can override a colour in any request.';
   }catch{return 'I couldn’t access saved drawing colours on this browser.';}
  };
  return {handle,read(){try{const db=available();return db?read(db):{};}catch{return {};}}};
 }
 const drawingPreferences=drawingPreferenceStore(who.u,()=>localStorage,()=>identityReady&&!disposed&&!localOnly.checked);
 function drawingPreferenceTurn(q){
  const text=drawingPreferences.handle(q);
  if(!text)return false;
  clearRecovery();input.value='';message('user',q,false);message('assistant',text,false);
  status.textContent='Ready';return true;
 }
 function drawingColourRequest(q){
  const text=q.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!]$/,'').replace(/^(?:hey )?saturn[, ]+/,'').replace(/^please /,'').replace(/,? please$/,'');
  const paint=/^(?:make|turn|(?:re)?colou?r|paint|change|set) (.+?) (?:to )?(blue|red|green|purple|orange|gold|yellow|pink|teal|white|black|gr[ae]y)$/.exec(text);
  const reset=/^(?:reset|restore) (.+?)(?: original)? colou?r$/.exec(text);
  if(!paint&&!reset)return null;
  const target=(paint||reset)[1].replace(/^its colou?r$/,'it').replace(/^(?:the )?colou?r of /,'');
  const colour=paint?paint[2].replace('gray','grey'):'reset';
  if(/^(?:it|its|that|this|that one|this one|the highlighted (?:one|drawing)|the selected (?:one|drawing))$/.test(target))
   return {colour,reference:null};
  if(/^(?:your|(?:my )?saturn(?:['’]s)?) [a-z /-]+$/.test(target))
   return {colour,reference:'find '+target};
  if(/^(?:number |#)?[1-9]\d?$/.test(target)||/^(?:the )?(?:first|second|third|fourth|fifth|last|newest|oldest|middle|older|newer) one$/.test(target)||
     /^(?:the )?[1-9]\d*[ -]candles? (?:range )?box$/.test(target))return {colour,reference:target};
  return null;
 }
 function drawingColourReply(q,names,pinned,pending){
  const edit=drawingColourRequest(q);
  if(edit?.reference?.startsWith('find '))return null;
  if(!edit&&!pending)return null;
  const choice=edit?edit.reference:q;
  if(!edit&&(/[?？]/.test(q)||/^(?:please )?(?:remove|show|preview|highlight|point out)\b/i.test(q)))return null;
  const index=choice===null?pinned:removalAnswer(choice,names,-2);
  if(choice!==null&&(index===null||index===-1))return null;
  return {action:'colour',index:index>=0?index:null,colour:edit?.colour||pending};
 }
 function colourDrawingTurn(api,receipt,names,index,colour){
  const instruction=colour==='reset'?'reset to its original colour':'make '+colour;
  if(index===null){
   message('assistant','Which drawing should I '+instruction+'? Pick a number or say “cancel”.',false);
   showRemovalChoices(log.lastElementChild,receipt,null,null,true,colour);
  }else{
   let result;
   try{result=api.styleBrowsedDrawing(receipt,petWorld,index,colour);}catch{}
   const release=result?.ok&&api.previewNamedRemoval(receipt,petWorld,index);
   message('assistant',result?.text||'I couldn’t verify that drawing. Open the drawing list again.',false);
   if(release)showRemovalChoices(log.lastElementChild,receipt,index,release,true);
  }
  status.textContent='Ready';return true;
 }
 function drawingColourGroup(q){
  if(typeof q!=='string'||q.length>480||/[?？\r\n]/.test(q))return null;
  const text=q.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!]$/,'').replace(/^(?:hey )?saturn[, ]+/,'')
   .replace(/^(?:(?:can|could|would) you )?(?:please )?/,'').replace(/,? please$/,'');
  const command=/^(make|turn|(?:re)?colou?r|paint|change|set|reset|restore) (.+)$/.exec(text);
  if(!command)return null;
  const reset=/^(?:reset|restore)$/.test(command[1]);
  let body=command[2].replace(/^(?:the )?colou?rs? of /,'');
  if(reset){
   if(!/\bcolou?rs?\b/.test(command[2]))return null;
   body=body.replace(/(?: original)? colou?rs?$/,'');
  }
  if(!/^(?:all (?:of )?)?(?:your|(?:my )?saturn(?:['’]s)?) /.test(body))return null;
  // Preserve compound tool names. A trailing colour can cover several names,
  // while an explicit “all” applies only to the noun that follows it.
  const parts=body.replace(/\b(support and resistance|resistance and support|highs and lows|supply and demand|demand and supply)\b/g,m=>m.replace(' and ',' & '))
   .split(/, *(?:(?:and|then) )?| (?:and then|then|and|plus) /);
  if(parts.length>8||parts.length===1&&!body.startsWith('all '))return null;
  const edits=[];
  let colour=null;
  for(let i=parts.length-1;i>=0;i--){
   let item=parts[i].replace(' & ',' and ');
   if(!reset)item=item.replace(/^(?:make|turn|(?:re)?colou?r|paint|change|set) /,'');
   const all=/^all (?:of )?/.test(item);
   const name=item.replace(/^all (?:of )?/,'').replace(/^(?:your|(?:my )?saturn(?:['’]s)?) /,'');
   const match=/^(.+?) (?:to )?(blue|red|green|purple|orange|gold|yellow|pink|teal|white|black|gr[ae]y)$/.exec(name);
   if(reset&&match)return null;
   if(match)colour=match[2].replace('gray','grey');
   if(!reset&&!colour)return null;
   const target=match?match[1]:name;
   if(!/^[a-z][a-z /-]*$/.test(target)||/\b(?:not|except|without|remove|delete|keep|undo|cancel|buy|sell|trade|order|draw|hide)\b/.test(target))return null;
   edits.unshift({query:'find your '+target,all,colour:reset?'reset':colour});
  }
  return edits;
 }
 function drawingGroupTurn(q,api){
  const row=log.lastElementChild;
  const undo=/^(?:please )?undo (?:the |those )?colou?rs?(?: changes?)?[.!]?$/i.test(q)&&drawingGroupTurn.actions?.get(row);
  const edits=undo?null:drawingColourGroup(q);
  if(!undo&&!edits)return false;
  clearRecovery();input.value='';message('user',q,false);
  let result;
  try{result=undo?api.undoDrawingGroup(undo,petWorld):api.styleDrawingGroup(edits,petWorld);}catch{}
  message('assistant',result?.text||'I couldn’t verify the colours. Check the active chart.',false);
  if(undo){
   drawingGroupTurn.actions.delete(row);
   row.querySelector('.ac-shortcuts')?.remove();
  }else if(result?.ok){
   const answer=log.lastElementChild,group=element('div','ac-shortcuts'),button=element('button','','Undo colours');
   button.type='button';
   button.title='Restore the previous colours together on this chart within two minutes.';
   button.onclick=()=>{
    if(busy||button.disabled||panel.hidden||disposed||!identityReady||!answer.isConnected||log.lastElementChild!==answer)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
    ask('Undo colours');
   };
   (drawingGroupTurn.actions??=new WeakMap()).set(answer,result);
   group.append(button);answer.append(group);scrollLatest();
  }
  status.textContent='Ready';return true;
 }
 function browseDrawingTurn(q,api){
  if(!api?.browseDrawings||!chartPage||localOnly.checked||panel.hidden||document.hidden||document.querySelector('dialog[open]'))return false;
  if(api.styleDrawingGroup&&drawingGroupTurn(q,api))return true;
  const edit=drawingColourRequest(q);
  const named=edit?.reference?.startsWith('find ');
  const result=api.browseDrawings(named?edit.reference:q,petWorld);
  if(!result)return false;
  const {receipt,text}=result;
  const names=receipt&&api.namedRemovalChoices(receipt,petWorld);
  clearRecovery();input.value='';message('user',q,false);
  if(named&&names?.length)return colourDrawingTurn(api,receipt,names,names.length===1?0:null,edit.colour);
  const release=names?.length===1&&api.previewNamedRemoval(receipt,petWorld,0);
  const index=release?0:null;
  message('assistant',release?browseDrawingText(names,index):text,false);
  if(names?.length)showRemovalChoices(log.lastElementChild,receipt,index,release||null,true);
  status.textContent='Ready';return true;
 }
 function showRemovalChoices(row,receipt,pinned=null,initialRelease=null,browsing=false,pending=null){
  const names=window.AureumPetTasks?.namedRemovalChoices?.(receipt,petWorld);
  if(!row?.isConnected||!names?.length){initialRelease?.();return;}
  const follow=nearLatest(),group=element('div','ac-shortcuts');
  group.style.flexWrap='wrap';
  group.setAttribute('role','group');
  group.setAttribute('aria-label',pending?'Choose a drawing to change its colour.':browsing?'Choose a drawing to preview.':'Choose a drawing to remove. Hover or focus to highlight it.');
  let active=null,release=null,watch;
  const stop=()=>{
   clearInterval(watch);
   const cleanup=release;
   active=release=null;
   cleanup?.();
  };
  const current=()=>!disposed&&identityReady&&!panel.hidden&&!localOnly.checked&&!document.hidden&&
   row.isConnected&&log.lastElementChild===row&&!document.querySelector('dialog[open]');
  const preview=(button,ready=null)=>{
   if(active===button)return;
   stop();
   if(!current()||busy){ready?.();return;}
   const index=Array.from(group.children).indexOf(button);
   if(index<0||index>=names.length){ready?.();return;}
   release=ready||window.AureumPetTasks?.previewNamedRemoval?.(receipt,petWorld,index);
   if(!release)return;
   active=button;
   watch=setInterval(()=>{
    if(!current()||busy||!window.AureumPetTasks?.namedRemovalChoices?.(receipt,petWorld))stop();
   },350);
  };
  const leave=button=>{
   if(active!==button)return;
   if(pinned===null)stop();
   else preview(group.children[pinned]);
  };
  [...names,'Cancel'].forEach((name,i)=>{
   const button=element('button','',name);
   button.type='button';
   if(i<names.length){
    button.title=pending?'Apply the requested colour change':'Highlight this drawing on the chart';
    button.onmouseenter=button.onfocus=()=>preview(button);
    if(i===pinned)button.setAttribute('aria-current','true');
    button.onmouseleave=button.onblur=()=>leave(button);
   }
   button.onclick=()=>{
    if(busy||button.disabled||panel.hidden||disposed||!identityReady||!row.isConnected||log.lastElementChild!==row)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
    ask(i===names.length?'Cancel':(browsing&&!pending?'Preview number ':'Number ')+(i+1));
   };
   group.append(button);
  });
  // A pointer hovering over a different choice must not redirect “remove that one”.
  const selected=()=>pinned!==null&&active===group.children[pinned]?pinned:null;
  (showRemovalChoices.actions??=new WeakMap()).set(row,{receipt,group,names,stop,selected,browsing,pending});
  if(pinned!==null)preview(group.children[pinned],initialRelease);
  row.append(group);if(follow)scrollLatest();else refreshJump();
 }
 function removalAnswer(q,names,unresolved=null){
  const text=q.toLowerCase().replace(/[.!]$/,'').replace(/^please /,'');
  if(/^(?:cancel|never ?mind|neither|none of them)$/.test(text))return -1;
  const count=names.length;
  const box=/^(?:(?:pick|choose|select|remove) )?(?:the )?([1-9]\d*)[ -]candles? (?:range )?box$/.exec(text);
  if(box){
   const matches=names.map(name=>/^\d+\. range box, (\d+) candles?(?: \(grouped\))?$/i.exec(name)?.[1]===box[1]);
   const index=matches.indexOf(true);
   return index>=0&&matches.lastIndexOf(true)===index?index:unresolved;
  }
  const match=/^(?:(?:pick|choose|select|remove) )?(?:the )?(?:number |#)?([a-z]+|[1-9]\d?)(?: one)?$/.exec(text);
  if(!match)return null;
  const word=match[1];
  if(['last','latest','newest'].includes(word))return count-1;
  if(word==='oldest')return 0;
  if(word==='older'||word==='newer')return count===2?(word==='older'?0:1):unresolved;
  if(word==='middle')return count%2?(count-1)/2:unresolved;
  const index=/^\d+$/.test(word)?Number(word)-1:Math.max(
   'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ').indexOf(word),
   'one two three four five six seven eight nine ten'.split(' ').indexOf(word));
  return index<0?null:index<count?index:unresolved;
 }
 function removalReply(q,names,pinned,browsing=false){
  const question=/[?？]$/.test(q.trim());
  const text=q.trim().toLowerCase().replace(/[.!?？]$/,'').replace(/^please /,'');
  const retry={action:'retry',index:null},cancel={action:'cancel',index:null};
  const preview=index=>Number.isInteger(index)&&index>=0&&index<names.length?{action:'preview',index}:retry;
  if(browsing&&/^(?:done|close|stop preview|clear highlight|hide list|stop highlighting)$/.test(text))return cancel;
  const hasPin=Number.isInteger(pinned)&&pinned>=0&&pinned<names.length;
  if(/^(?:keep (?:it|this one|that one|them|both|everything)|cancel removal|leave (?:it|them) alone)$/.test(text))return cancel;
  if(/^(?:remove|delete|erase) (?:that|this|it|that one|this one|the highlighted one)$/.test(text))
   return hasPin?(question?preview(pinned):{action:'remove',index:pinned}):retry;
  const show=/^(?:show(?: me)?|highlight|preview|point out) (.+)$/.exec(text);
  const choice=show?.[1]||text;
  const relative=/^(?:the )?(next|previous|other)(?: one)?$/.exec(choice);
  if(relative){
   if(!hasPin)return retry;
   if(relative[1]==='other')return names.length===2?preview(1-pinned):retry;
   return preview(pinned+(relative[1]==='next'?1:-1));
  }
  if(show&&/^(?:pick|choose|select|remove) /.test(choice))return null;
  const index=removalAnswer(choice,names,-2);
  if(index===null)return null;
  if(index===-1)return show?null:cancel;
  if(index===-2)return retry;
  // In the drawing list, an ordinal is only a request to look.
  if(show||question||(browsing&&!text.startsWith('remove ')))return preview(index);
  return {action:'remove',index};
 }
 // Only a live response can restore the exact layers it removed. Never
 // reconstruct a deletion from the transcript or a saved drawing name.
 function showDrawingRestore(row,receipt){
  const api=window.AureumPetTasks;
  if(!row?.isConnected||!api?.canRestoreNamedRemoval?.(receipt,petWorld))return;
  const group=element('div','ac-shortcuts'),button=element('button','','Restore drawings');
  button.type='button';
  button.title='Restore this group on the original chart within two minutes, before other drawing edits.';
  const restore=()=>{
   if(disposed||!identityReady||busy||panel.hidden||button.disabled||!row.isConnected)return;
   if(localOnly.checked||document.hidden||document.querySelector('dialog[open]'))
    return {ok:false,text:'Return to the original chart and close any open dialog first.'};
   let result;
   try{result=api.restoreNamedRemoval(receipt,petWorld);}catch{}
   if(result?.ok){
    button.disabled=true;button.textContent='Drawings restored';
    showDrawingRestore.actions.delete(row);
    context();
   }
   return result||{ok:false,text:'I couldn’t verify the restoration. Check the original chart.'};
  };
  button.onclick=()=>{const result=restore();if(result)status.textContent=result.text;};
  (showDrawingRestore.actions??=new WeakMap()).set(row,restore);
  group.append(button);row.append(group);
 }
 function showDrawingUndo(row,receipt,label='Undo drawing',focus=null,restore=null,grid=null,index=null,kind=null){
  const api=window.AureumPetTasks,undo=api?.drawingUndo?.(receipt,petWorld);
  if(!row||!undo)return;
  const follow=nearLatest(),group=element('div','ac-shortcuts ac-drawing-controls'),button=element('button','',label);
  const ready=()=>!disposed&&identityReady&&!busy&&!panel.hidden&&row.isConnected&&!document.hidden&&!document.querySelector('dialog[open]');
  const actions=showDrawingUndo.actions??=new WeakMap();
  let batch=actions.get(row);
  if(!batch){
   const items=[];
   const all=element('button','','Undo all drawings');
   all.type='button';all.title='Remove only the drawings from this reply';
   const select=(target,filter)=>{
    const scoped=target!==null;
    if(scoped&&(!Number.isInteger(target)||!grid?.[target]))return {error:'Choose a panel in the original layout.'};
    const suffix=scoped?' on panel '+(target+1)+' ('+grid[target].market.toUpperCase()+' '+grid[target].frame+')':' from that reply';
    const pending=items.filter(item=>!item.done&&(!scoped||item.index===target)&&
     (!filter||item.kind&&item.kind===filter.kind)).reverse();
    if(filter){
     if(!pending.length)return {error:'No matching drawings left in that reply'+(scoped?suffix:'')+'.'};
     // A singular request may match one drawing per named chart, never several on one chart.
     if(!filter.plural&&new Set(pending.map(item=>item.index)).size!==pending.length)
      return {error:'More than one matches on the same chart. Use the individual Undo buttons or ask for all matching drawings in the plural.'};
    }
    if(!pending.length)return {error:scoped?'No drawings left from that reply'+suffix+'.':'These drawings have already been removed.'};
    return {pending,suffix};
   };
   const run=(target=null,filter=null)=>{
    if(!ready()||localOnly.checked)return 'Return to the original charts and turn off “On this page only” to undo.';
    const multi=Array.isArray(filter);
    let pending,suffix;
    if(multi){
     if(!grid||filter.length<2||filter.length>8)return 'Choose two to eight removals on the original charts.';
     // Resolve all clauses before touching focus. Overlapping requests share one receipt.
     const selected=new Set();
     for(const [i,step] of filter.entries()){
      if(!step?.kind||typeof step.plural!=='boolean'||step.error)return 'Check removal '+(i+1)+'. Nothing was removed.';
      const part=select(step.index,step);
      if(part.error)return 'Nothing was removed. Request '+(i+1)+' - '+part.error;
      for(const item of part.pending)selected.add(item);
     }
     pending=[...selected];suffix=' from that reply';
    }else{
     const part=select(target,filter);
     if(part.error)return part.error;
     ({pending,suffix}=part);
    }
    let original,removed=0,problem='',restored=true;
    try{
     if(restore)original=petWorld.chartState()?.activeChart;
     if(restore&&!Number.isInteger(original))return 'Open the original layout first.';
     if(!pending.every(item=>item.current()))problem='Check the original panels and show all drawings before retrying.';
     else for(const item of pending){
      if(!ready()||!item.current()){problem='The chart changed. I stopped.';break;}
      const result=item.remove();
      if(!result.ok){problem=result.text;break;}
      removed++;
     }
    }catch{problem='I couldn’t verify the remaining drawings.';}
    finally{
     if(restore&&Number.isInteger(original)){
      try{restored=restore(original-1);}catch{restored=false;}
     }
    }
    if(multi&&removed){
     const counts=new Map();
     for(const {index} of pending.slice(0,removed))counts.set(index,(counts.get(index)||0)+1);
     suffix=' ('+[...counts].map(([i,n])=>grid[i].market.toUpperCase()+' '+grid[i].frame+' × '+n).join(', ')+')';
    }
    return ['Removed '+removed+' of '+pending.length+(filter?' matching':' remaining')+(pending.length===1?' drawing':' drawings')+suffix+'.',problem,
     restored?'':'Check the active panel. I couldn’t restore focus.'].filter(Boolean).join(' ');
   };
   batch={items,all,run,grid};actions.set(row,batch);
   all.onclick=()=>{status.textContent=run();};
  }
  const item={index,kind,done:false,current:()=> (!focus||focus())&&api.canUndoDrawingOnly(receipt,petWorld),remove:()=>{
   const result=undo();
   if(result.ok){
    item.done=true;button.disabled=true;button.textContent='Drawing removed';button.title=result.text;
    if(batch.items.every(entry=>entry.done)){batch.all.disabled=true;batch.all.textContent='Drawings removed';}
   }
   return result;
  }};
  batch.items.push(item);
  button.type='button';button.title='Remove only the drawing from this reply';
  button.onclick=()=>{
   if(!ready()||item.done)return;
   if(localOnly.checked){status.textContent='Turn off “On this page only” to change the chart.';return;}
   let original,restored=true,text='Open the original chart panel to undo this drawing.';
   try{
    if(restore)original=petWorld.chartState()?.activeChart;
    if((!restore||Number.isInteger(original))&&(!focus||focus()))text=item.remove().text;
   }catch{text='I couldn’t verify the drawing. Check the original chart.';}
   finally{
    if(restore&&Number.isInteger(original)){
     try{restored=restore(original-1);}catch{restored=false;}
    }
   }
   status.textContent=text+(restored?'':' Check the active panel. I couldn’t restore focus.');
  };
  group.append(button);row.append(group);
  if(batch.items.length===2)group.append(batch.all);
  if(follow)log.scrollTop=log.scrollHeight;
 }
 function drawingUndoTurn(q,api){
  if(!/\b(?:remove|undo|erase|delete)\b/i.test(q))return false;
  const previous=log.lastElementChild;
  const direct=showDrawingUndo.actions?.get(previous);
  const linked=showDrawingUndo.followups?.get(previous);
  const scoped=!api?.lastDrawingUndoIntent?.(q);
  const batch=direct||(scoped&&linked?.expires>Date.now()?linked.batch:null);
  let text='Use the Undo buttons on the original drawing reply.';
  if(scoped){
   const grid=batch?.grid||[];
   const active=grid.length?petWorld.chartState()?.activeChart:null;
   const multi=api?.multiDrawingUndo?.(q,grid,active);
   const typed=multi||api?.typedDrawingUndo?.(q,grid,active);
   const choice=typed||api?.scopedDrawingUndo?.(q,grid,active);
   if(!choice)return false;
   if(batch){
    if(choice.error)text=choice.error;
    else if(Array.isArray(multi?.steps))text=batch.run(null,multi.steps);
    else if(typed?.kind&&(choice.index===null||Number.isInteger(choice.index)))text=batch.run(choice.index,typed);
    else if(!typed&&Number.isInteger(choice.index))text=batch.run(choice.index);
    else text='Choose a panel in the original layout.';
   }
  }else if(batch)text=batch.run();
  clearRecovery();input.value='';message('user',q,false);message('assistant',text,false);
  if(scoped&&batch?.grid&&batch.items.some(item=>!item.done)){
   showDrawingUndo.followups??=new WeakMap();
   showDrawingUndo.followups.set(log.lastElementChild,{batch,expires:linked?.expires??Date.now()+120000});
  }
  status.textContent='Ready';return true;
 }
 async function doSteps(steps,before='',voiceCheck=null,routineSource=null){
  message.delivery?.stage('Task execution');
  clearTrendHelp();
  const source=location.href;carriedRequest=null;
  let done=null;
  try{done=await (voiceCheck?window.AureumPetTasks.runVoicePreview(steps,petWorld,voiceCheck):window.AureumPetTasks.run(steps,petWorld));}catch{}finally{refreshCancel?.remove();refreshCancel=null;}
  if(disposed||!identityReady)return;
  const chartHint=done?.ok&&brain&&!coach?.isPaused?.()&&brain.observe?.(steps,done);
  const previewMarkets=new Set(window.AureumPetTasks.appliedCharts?.(done)?.map(x=>x.market)||[]);
  const about=steps.length===1&&['prepDraft','setupPreview'].includes(steps[0].do)?(previewMarkets.size===1?[...previewMarkets][0]:null):steps.map(x=>x.market).filter(Boolean).pop();if(about&&(!brain||done?.ok)){lastDesk={intent:'price',market:about};lastTopicAt=Date.now();brain?.remember(lastDesk,chartPage&&context(false).market);}
  const reply=before+(done?.text||'That didn’t work just now. Nothing was changed that I can confirm.');
  if(typeof talk!=='undefined')talk?.outcome?.(!!done?.ok,done?.private?'':done?.text||'the page gave no confirmation');
  const single=!before&&steps.length===1?steps[0].do:null;
  // A successful single-chart reading now owns short questions about its
  // checks. Preserve any explicitly parked multi-timeframe comparison.
  if(single==='chartDrawing'&&(steps[0].kind==='setup'||steps[0].kind==='setupDiagnostics'&&steps[0].retry)&&done?.ok&&!window.AureumSaturnMtf?.pausedReview?.(petWorld))
   window.AureumSaturnMtf?.release?.(petWorld);
  const routeStatus=single==='nextGoal'?done:single==='routeHabit'||single==='routeLesson'?
   (steps[0].action==='evidence'&&window.AureumPetTasks.dueSpeechLead?.(done,reply)?done:null):single==='chartDrawing'?(
    // These conversational turns return the chart engine's direct response.
    // Keep it tied to this single request, never infer success from spoken text.
    (done?.text===reply&&typeof done.ok==='boolean'&&['jointStudy','atrTurn','spreadTurn','timedWickTurn','opportunitySwitch','setup','setupAnswer','setupDiagnostics','approve'].includes(steps[0].kind))||
    window.AureumPetTasks.drawingFailure?.(done)||window.AureumPetTasks.drawingPreviewMatches?.(done)||window.AureumPetTasks.dueSpeechLead?.(done,reply)?done:null):
   ['studyRoute','contextRoute','goalMatch','remainingGoals','routeRoutine','routinePricing','resumeScan','routeSubset','pausedStudy'].includes(single)?(window.AureumPetTasks.dueSpeechLead?.(done,reply)?done:done?.ok):null;
  const spokenLead=(routeStatus&&(single==='routeHabit'||single==='routeLesson')?window.AureumPetTasks.dueSpeechLead?.(done,reply):null)||(single==='chartDrawing'&&['setup','setupAnswer','opportunityReply','setupDiagnostics','keyMap','liquidityMap','approve','pinCandle','freePath','tradeSketch'].includes(steps[0].kind)&&routeStatus?.ok===true?
    window.AureumPetTasks.dueSpeechLead?.(routeStatus,reply):null);
  const drawing=chartPage&&single==='chartDrawing'&&done?.ok;
  const length=typeof lengths!=='undefined'&&lengths?.value;
  const compact=drawing&&length==='short'&&typeof drawingPreviewText==='function'&&drawingPreviewText(reply);
  const drawn=drawing&&length!=='detailed'&&!compact&&
   /^Added a temporary overlay\. ([^\n]+?) • (.+?) over (\d+) completed candles\. Say “undo Saturn drawing” to remove it\.$/.exec(reply);
  const filtered=drawing&&length!=='detailed'&&!compact&&
   /^Added a temporary overlay\. ([a-z0-9._/-]+ [a-z0-9]+) • (intact|broken|swept|retested|nearest) levels over (\d+) completed candles\. (?:Last completed close [\d.]+\. )?Showing (all marked|\d+ of \d+) levels · ([AV] [\d.]+(?:, [AV] [\d.]+)*)\. Say “undo Saturn drawing” to remove it\.$/i.exec(reply);
  const brief=filtered?filtered[1].toUpperCase()+' · '+filtered[2]+' levels · '+filtered[3]+' candles\n'+filtered[5]:
   drawn?(routineSource?.intent?.track?'':drawn[1].toUpperCase()+' · ')+drawn[2]+' · '+drawn[3]+' candles':reply;
  message('assistant',brief,false,true,true,false,routeStatus,spokenLead,{private:!!done?.private});
  const laid=log.lastElementChild?.querySelector('span');
  if(laid){
   layOut(laid,brief);log.lastElementChild.classList.add('ac-rich');
   if(compact)foldReply(log.lastElementChild,'',brief,true,length,compact);
  }
  if(chartPage&&single==='chartDrawing'&&laid){
   if(done?.ok&&routineSource?.intent?.librarySwing)log.lastElementChild.append(element('small','ac-swing-origin',routineSource.intent.librarySwing==='chat'?'Saved settings':'Library settings'));
   if(done?.ok)showDrawingUndo(log.lastElementChild,done);
   if(done?.ok&&routineSource&&typeof captureChartRoutine==='function')
    captureChartRoutine(log.lastElementChild,routineSource.text,routineSource.intent,()=>window.AureumPetTasks?.routineDrawingCurrent?.(done,petWorld),done);
   if(!done?.ok&&steps[0].kind==='removeNamed'&&typeof showRemovalChoices==='function')
    showRemovalChoices(log.lastElementChild,done);
   if(done?.ok&&steps[0].kind==='removeNamed'&&typeof showDrawingRestore==='function')
    showDrawingRestore(log.lastElementChild,done);
   if(done?.sampleOptions)showSampleChoices(log.lastElementChild,done);
   else if(['chartBrief','panelReading','briefWatch'].includes(steps[0].kind))showBriefChoices(log.lastElementChild,steps[0],done);
   else showTrendHelp(log.lastElementChild,steps[0],done);
  }
  if(typeof chartHint==='string')message('assistant',chartHint,false,false,true,true);
  lastTask=done?.private?'':reply;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);
  if(careMute)return;if(done?.after)setTimeout(done.after,700);if(done?.go)queueDeparture(done.go,source,carriedRequest,false,done.departureReady);
  if(voiceCheck)return done?.ok===true&&single==='setupPreview'&&steps[0].action==='preview';
 }
 // tasks begun on another page end here
 let handoffGeneration=0,handoffEdits=null;
 const studyEditPattern=/^(?:omit indicator (\d+)|set indicator (\d+) period to (\d+)|append indicator ([a-z0-9 ,/.-]{1,64})|convert averages to (ema|sma|wma|hma)) at step (\d+) in$/;
 const shortStudyEdit=mode=>!mode.includes(' at step ')&&mode.endsWith(' in')&&studyEditPattern.test(mode.slice(0,-3)+' at step 1 in');
 // Keep a chart-and-draw request intact until the actual destination chart exists.
 // The direct drawing token belongs to a live panel and cannot travel in storage.
 function visiblePanelRequest(q,api){
  if(!api?.chartPanelFollowup||!chartPage||!/\b(?:on|to|for|across)\b/i.test(q))return null;
  // Bind references to the actual visible grid before any asynchronous work.
  // This snapshot stays in memory and must never be carried to another page.
  let snapshot;
  try{
   snapshot=onDesk()?.chartVisiblePanels?.();
   const request=snapshot&&api.chartPanelFollowup(q,snapshot);
   if(request)return {...request,snapshot};
  }catch{}
  if(api.chartPanelReference?.(q,snapshot))
   return {panelError:snapshot?'Check the panel number or market. Indicators apply to all panels. For example, “add RSI 14 to both” or “draw Fibonacci on chart 2”.':'Open two to four charts with fresh candles and exit replay before targeting panels.'};
  return null;
 }
 // Explicit names can also refer to built-ins added by hand. A fresh
 // snapshot is local to this page and never used to resolve a bare correction.
 function existingStudyRequest(q,api){
  if(!chartPage||localOnly.checked||document.hidden||document.querySelector('dialog[open]'))return null;
  const replace=/\b(?:replace|swap)\b/i.test(q);
  const visibility=replace||/\b(?:hide|show|unhide|remove)\b/i.test(q);
  const adding=/\b(?:add|apply|plot|put)\b/i.test(q);
  if(!visibility&&!/\b(?:set|change|adjust|make)\b/i.test(q))return null;
  try{
   const driver=onDesk();
   const active=()=>!disposed&&identityReady&&!localOnly.checked&&!document.hidden&&driver===onDesk()&&!document.querySelector('dialog[open]');
   const drawing=api?.chartStudyDrawingChanges&&/\b(?:draw|highlight|map|mark|plot|show|add)\b/i.test(q);
   if((adding||visibility||drawing)&&api?.chartStudyVisibility&&driver?.chartStudyVisibility){
    const view=driver.chartStudyVisibility(petWorld.chartState(),active);
    if(!view)return null;
    const sequence=drawing&&api.chartOrderedStudyDrawings?.(q,view.choices);
    if(sequence)return {visibility:{driver,view,sequence}};
    const combined=drawing&&api.chartStudyDrawingChanges(q,view.choices);
    if(combined)return {visibility:{driver,view,...combined}};
    const parse=adding?api.chartAddStudyChanges:replace?api.chartReplaceStudies:api.chartStudyVisibility;
    if(!parse)return null;
    const changes=(!adding&&!replace&&api.chartMixedStudies?.(q,view.choices))||parse(q,view.choices);
    if(changes?.length)return {visibility:{driver,view,changes}};
    // Only ask for a single ambiguous source. Keep all additions pending
    // until the user picks the source and the chart revalidates the group.
    const candidates=view.choices.flatMap((choice,index)=>{
     const sequence=drawing&&api.chartOrderedStudyDrawings?.(q,[choice]);
     const match=drawing&&!sequence&&api.chartStudyDrawingChanges(q,[choice]);
     const plan=sequence?sequence.flatMap(x=>x.changes||[]):match?.changes||parse(q,[choice]);
     if(!plan)return [];
     const existing=plan.filter(x=>x.action!=='add');
     if(existing.length!==1||existing[0].index!==0)return [];
     return [{index,action:existing[0].action,plan,sequence,drawings:match?.drawings}];
    });
    if(candidates.length>1&&candidates.every(x=>JSON.stringify([x.plan,x.drawings,x.sequence])===JSON.stringify([candidates[0].plan,candidates[0].drawings,candidates[0].sequence]))){
     const names=candidates.map(x=>view.choices[x.index].name);
     if(new Set(names).size===names.length)return {visibility:{driver,view,candidates,names}};
     return {panelError:'Those indicators have identical names. Choose a copy in the chart controls.'};
    }
    return null;
   }
   if(!driver?.chartExistingStudies||!api?.chartExistingEdit)return null;
   const receipt=driver.chartExistingStudies(petWorld.chartState(),active);
   if(!receipt?.nativeChoices?.length)return null;
   const match=api.chartExistingEdit(q,receipt.nativeChoices);
   if(!match)return null;
   const previous={driver,receipt,row:log,expires:Date.now()+300000};
   if(match.edits?.length===1)return {adjustment:{previous,...match.edits[0]}};
   if(match.edits?.length>1&&receipt.adjustNativeGroup)return {adjustment:{previous,edits:match.edits}};
   if(match.visible?.length>1&&match.inputs)return {adjustment:{previous,visible:match.visible,inputs:match.inputs}};
  }catch{}
  return null;
 }
 // A short correction belongs only to the last visible reply in this chat.
 // Never serialize the chart receipt or infer a target from saved history.
 function savedStudyFollowup(q,api){
  const previous=chartMarkupTurn.saved;
  chartMarkupTurn.saved=null;
  if(!previous||!chartPage||!previous.row.isConnected||log.lastElementChild!==previous.row)return null;
  previous.controls?.forEach(b=>{b.disabled=true;});
  if(previous.selection){
   if(/^(?:cancel(?: that)?|never mind|nevermind|neither)[.!]?$/i.test(q.trim()))
    return {panelError:'Cancelled. No indicators changed.'};
   const {driver,view,candidates}=previous.selection;
   const pick=api?.chartNativeTarget?.(q,candidates.map(c=>view.choices[c.index]),true);
   if(!pick||pick.inputs!==null||!candidates[pick.index])return null;
   if(previous.driver!==onDesk()||Date.now()>previous.expires)return {panelError:'That indicator request expired or the chart changed.'};
   const {index,plan,drawings,sequence}=candidates[pick.index];
   const bind=x=>x.action==='add'?x:{...x,index};
   if(sequence)return {visibility:{driver,view,sequence:sequence.map(x=>x.drawing?x:{changes:x.changes.map(bind)})}};
   const changes=plan.map(bind);
   return {visibility:{driver,view,changes,drawings}};
  }
  if(previous.restore&&/^(?:undo|revert) (?:that|(?:the |my )?(?:last )?indicator(?:s| changes?| edits?)?)[.!]?$/i.test(q.trim())){
   if(previous.driver!==onDesk()||Date.now()>previous.expires)return {panelError:'That indicator request expired or the chart changed.'};
   return {adjustment:{previous,restore:true}};
  }
  if(previous.visibility)return null;
  const native=previous.receipt?.nativeChoices;
  const choices=native||previous.receipt?.savedChoices;
  const displayed=previous.visible?.map(i=>native[i])||native;
  const changes=native&&typeof previous.receipt.adjustNativeGroup==='function'&&api?.chartNativeGroup?.(q,displayed);
  if(changes?.length){
   if(previous.driver!==onDesk()||Date.now()>previous.expires)
    return {panelError:'That indicator request expired or the chart changed. Name the indicators again.'};
   const edits=changes.map(({index,inputs})=>({index:previous.visible?.[index]??index,inputs}));
   return {adjustment:{previous,edits}};
  }
  const target=native?api?.chartNativeTarget?.(q,displayed,!!previous.pending):
    choices&&api?.chartSavedTarget?.(q,choices.map(c=>c.name),!!previous.pending);
  let picked=previous.fieldQuestion&&api?.chartSavedTarget?.(q,previous.fields,true);
  const options=previous.fieldQuestion?.options;
  if(options&&!picked){
   const word=q.trim().toLowerCase();
   const number=/^(?:number )?([1-9]\d?)$/.exec(word);
   const matches=options.filter(o=>o.field===word||o.name.toLowerCase()===word);
   const pos=number?Number(number[1])-1:matches.length===1?options.indexOf(matches[0]):-1;
   if(options[pos])picked={index:pos,inputs:null};
  }
  if((previous.pending||previous.fieldQuestion)&&/^(?:cancel(?: that)?|never mind|nevermind|neither)[.!]?$/i.test(q.trim()))
   return {panelError:'Cancelled. No indicator settings changed.'};
  let inputs=target?target.inputs||previous.pending:native?api?.chartNativeFollowup?.(q):api?.chartSavedFollowup?.(q);
  let pickedStudy;
  if(!inputs&&picked&&picked.inputs===null&&previous.fields[picked.index]){
   const option=options?.[picked.index];
   pickedStudy=option?.index;
   inputs=[{field:option?.field??previous.fields[picked.index],value:previous.fieldQuestion.value}];
  }
  if(!inputs&&native&&previous.field==='anchor'){
   const anchor=/^(?:make (?:it|that)|actually,?) (day|week|month|daily|weekly|monthly)[.!]?$/i.exec(q.trim());
   if(anchor)inputs=api?.chartNativeFollowup?.('set anchor to '+anchor[1]);
  }
  const correction=!inputs&&api?.chartSavedCorrection?.(q);
  const restore=!inputs&&!correction&&/^(?:please )?(?:undo|revert) (?:that|the last|my last) (?:setting|input)(?: change)?[.!]?$/i.test(q.trim());
  if(!inputs&&!correction&&!restore)return null;
  if(previous.driver!==onDesk()||Date.now()>previous.expires)
   return {panelError:'That indicator request expired or the chart changed. Name the indicator again.'};
  if(!previous.receipt)return {panelError:'Name the saved indicator you want to change so I can target the right one.'};
  if(correction&&previous.field&&!(native&&previous.field==='anchor'))inputs=[{field:previous.field,value:correction.value}];
  let index=target?.index==null?pickedStudy??previous.index:previous.visible?.[target.index]??target.index;
  let visible;
  if(native&&inputs){
   visible=native.flatMap((choice,i)=>inputs.every(({field})=>
    (choice.fields||['length']).includes(field==='period'?'length':field))?[i]:[]);
   if(!visible.length)return null;
   if(target&&index!=null&&!visible.includes(index))return {panelError:'That indicator does not have this setting.'};
   if(!visible.includes(index))index=visible.length===1?visible[0]:null;
  }
  if(index!=null&&!choices?.[index])return {panelError:'Check the indicator name and try again.'};
  const fieldQuestion=correction&&!inputs&&native&&(index!=null||previous.options)&&previous.fields?.length?
    {value:correction.value,fields:previous.fields,options:previous.options}:null;
  return {adjustment:{previous,inputs,restore,index,visible,fieldQuestion}};
 }
 async function chartMarkupTurn(q,intent,arrival=null,routine=null){
  chartMarkupTurn.saved=null;
  const api=window.AureumPetTasks;
  const say=(text,spoken=null)=>{
   if(!disposed&&identityReady){
    status.textContent='Ready';
    if(spoken)message('assistant',text,false,true,true,false,null,spoken);
    else message('assistant',text,false);
   }
  };
  if(!arrival){
   clearRecovery();clearPageRun();input.value='';message('user',q,false);
  }
  if(localOnly.checked)return say('Turn off “On this page only” to open X Charts and draw.');
  if(intent.panelError)return say(intent.panelError);
  const {frame,drawing,steps:batch,panels,snapshot}=intent;
  const targets=panels?.map(({market,frame})=>({market,frame}));
  const market=intent.market||targets?.[0]?.market||(chartPage&&petWorld.chartState()?.market);
  if(!market)return say('Tell me which market to open, or ask on the active chart.');
  if(!chartPage){
   try{
    if(sessionStorage.getItem(carryKey))return say('You already have a pending chart request. Resume or cancel it in X Charts first.');
    const portable=intent.track?'track '+(intent.filter?'only '+intent.filter+' ':'')+drawing.slice(5)+' on '+market+(frame?' '+frame:'')+(intent.trigger?' and '+eventMarkPlan(intent):''):
     api?.swingChartRequest?.(drawing)&&(intent.librarySwing||!api.swingChartRequest(q))?
     'open '+market+(frame?' '+frame:'')+' and '+(intent.filter?'mark only '+intent.filter+' '+drawing.slice(5):drawing):q;
    const task={do:'chartMarkup',text:portable};
    if(routine)task.routine=routine.signature;
    if(!petWorld.carry([task],[],targets?{panels:targets}:{market,frame}))throw Error();
    say(routine&&targets?'Opening X Charts. I’ll check all '+targets.length+' panels before running '+routine.name+'.':targets?'Opening X Charts. I’ll load all '+targets.length+' panels first.':batch?'Opening X Charts. I’ll run the chart steps in order.':'Opening X Charts. I’ll '+drawing+' once the candles load.');
    // A symbol query opens a restricted pop-out. Use the normal workspace.
    queueDeparture('/pro',location.href,carriedRequest,false,null,true);
   }catch{say('I couldn’t open X Charts with this drawing. Open the chart and repeat your request.');}
   return;
  }
  let stopped=false,finished=false;
  const alive=()=>!stopped&&!disposed&&identityReady&&!localOnly.checked&&!document.hidden&&!document.querySelector('dialog[open]')&&
   (finished||(!arrival||arrival.current())&&(!routine||routine.current()));
  const caption=task=>task.drawing||onDesk()?.chartBatchCaption?.(task.indicators)||task.indicators.map(x=>{
   switch(x.t){
    case 'macd':return 'MACD '+[x.f,x.s,x.g].join('/');
    case 'ichi':return 'Ichimoku '+[x.a,x.b,x.c].join('/');
    case 'stoch':return 'Stochastic '+x.n+'/'+x.d;
    case 'st':return 'SuperTrend '+x.n+'/'+x.k;
    case 'kc':return 'Keltner channel '+x.n+'/'+x.k;
    case 'bb':return 'Bollinger Bands '+x.n+'/'+x.k;
    case 'vwap':return 'VWAP '+['day','week','month'][x.a];
    case 'obv':return 'OBV';
    case 'mom':return 'Momentum '+x.n;
    default:return [(x.t==='donch'?'Donchian':x.t.toUpperCase()),Object.keys(x).filter(k=>k!=='t').map(k=>x[k]).join('/')].join(' ').trim();
   }
  }).join(' + ');
  const applyStudies=async(list,run)=>{
   if(!list.some(x=>x.t==='saved'))return run();
   const controller=new AbortController();
   const pending=run(controller.signal);
   if(!pending?.then)return pending;
   status.textContent='Calculating saved indicators…';
   const read=await interruptibleRead(pending,21000,()=>controller.abort());
   return read.reason?{ok:false,text:read.reason==='stop'?'Stopped the indicator request.':'Indicator calculation timed out.'}:read.value;
  };
  const studyChanges=[];
  const savedStudies=(intent.panelSteps||batch||[]).flatMap(step=>step.indicators?.filter(x=>x.t==='saved')||[]);
  const savedCount=savedStudies.length;
  let latestStudy;
  const rememberStudy=(driver,receipt,inputs=savedCount===1?savedStudies[0]?.inputs:null,expires=Date.now()+300000,index=null)=>{
   const row=log.lastElementChild,field=inputs?.length===1?inputs[0].field:null;
   const fields=receipt?.nativeChoices&&inputs?.map(x=>x.field).filter(f=>f!=='anchor');
   if(row?.isConnected)chartMarkupTurn.saved={driver,receipt,row,expires,field,index,fields};
  };
  const rememberEdits=(driver,result,edits)=>{
   if(edits.length===1)return rememberStudy(driver,result,edits[0].inputs,undefined,edits[0].index);
   rememberStudy(driver,result,[]);
   const saved=chartMarkupTurn.saved;
   if(saved){
    saved.options=edits.flatMap(({index,inputs})=>inputs.filter(x=>x.field!=='anchor').map(({field})=>
     ({index,field,name:result.nativeChoices[index].name+' '+field})));
    saved.fields=saved.options.map(o=>o.name);
   }
  };
  const rememberGroup=driver=>{
   if(!savedCount&&latestStudy?.nativeChoices?.length){
    const hasLength=latestStudy.nativeChoices.every(c=>!c.fields||c.fields.includes('length'));
    rememberStudy(driver,latestStudy,hasLength?[{field:'length'}]:[]);
    return;
   }
   const unique=savedCount===1&&latestStudy?.adjustSaved;
   const complete=savedCount>1&&latestStudy?.savedChoices?.length===savedCount;
   rememberStudy(driver,unique||complete?latestStudy:null);
  };
  const showStudyUndo=(row,driver)=>{
   if(!row||!studyChanges.length)return;
   const follow=nearLatest(),group=element('div','ac-shortcuts'),button=element('button','','Undo indicators');
   button.type='button';
   const describe=()=>{
    button.title='Restore the previous indicator settings for this step. '+studyChanges.at(-1).text;
    button.textContent='Undo indicators'+(studyChanges.length>1?' ('+studyChanges.length+' steps left)':'');
   };
   describe();
   const restore=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected||button.disabled)return false;
    if(localOnly.checked){status.textContent='Turn off “On this page only” to change the chart.';return false;}
    let restored=false;
    try{restored=alive()&&driver===onDesk()&&studyChanges.at(-1).undo()===true;}catch{}
    if(!restored){status.textContent='Couldn’t restore indicators. Check the original chart and undo any newer indicator changes first.';return;}
    const removed=studyChanges.pop();
    if(chartMarkupTurn.saved?.receipt===removed)chartMarkupTurn.saved=null;
    status.textContent='Previous indicators restored. Drawings kept.';
    if(studyChanges.length)describe();
    else{button.disabled=true;button.textContent='Indicators restored';button.title=status.textContent;}
    return true;
   };
   button.onclick=restore;
   // A correction can undo its own setting, never the original multi-study group.
   if((intent.adjustment||intent.visibility)&&chartMarkupTurn.saved?.row===row)chartMarkupTurn.saved.restore=restore;
   group.append(button);row.append(group);
   if(follow)log.scrollTop=log.scrollHeight;
  };
  const ready=()=>{
   const state=petWorld.chartState();
   if(!state?.activeChart||state.ready===false)return;
   const cx=petWorld.drawingChart(state);
   return cx?.visible?.()?{state:{...state},cx}:null;
  };
  const showStudyChoices=(question,names)=>{
   const follow=nearLatest(),group=element('div','ac-shortcuts');
   if(group.style)group.style.flexWrap='wrap';
   question.controls=[...names,'Cancel'].map((name,i)=>{
    const button=element('button','',i===names.length?'Cancel':(i+1)+'. '+name);
    button.type='button';
    if(button.style)Object.assign(button.style,{maxWidth:'100%',whiteSpace:'normal',overflowWrap:'anywhere'});
    button.onclick=()=>{
     if(busy||button.disabled||panel.hidden||disposed||!identityReady||chartMarkupTurn.saved!==question||
        !question.row.isConnected||log.lastElementChild!==question.row)return;
     if(input.value.trim()){status.textContent='Send or clear your draft first.';return;}
     ask(i===names.length?'Cancel':'Number '+(i+1));
    };
    group.append(button);
    return button;
   });
   question.row.append(group);
   if(follow)log.scrollTop=log.scrollHeight;
  };
  if(intent.visibility){
   const {driver,view,changes}=intent.visibility;
   if(!alive()||driver!==onDesk())return say('The chart changed. Name the indicators again.');
   if(intent.visibility.candidates){
    const {names,candidates}=intent.visibility;
    const prompt='Which indicator should I '+candidates[0].action+'?';
    say(prompt,prompt+' '+names.map((name,i)=>(i+1)+'. '+name).join('. '));
    const row=log.lastElementChild;
    if(row?.isConnected){
     chartMarkupTurn.saved={selection:intent.visibility,driver,row,expires:Date.now()+300000};
     showStudyChoices(chartMarkupTurn.saved,names);
    }
    return;
   }
   const sequence=intent.visibility.sequence;
   const drawings=sequence?sequence.filter(x=>x.drawing).map(x=>x.drawing):intent.visibility.drawings||[];
   const receipts=[],completed=[],applied=[];
   let lastChanges=changes;
   const restoreStudies=()=>{
    while(applied.length){
     if(applied.at(-1).undo()!==true)return false;
     applied.pop();
    }
    return true;
   };
   const drawingLabel=name=>name.replace(/^(draw|mark|plot|highlight|map|show|add) /,'').replace(/\bfibonacci\b/g,'Fibonacci');
   let result;
   if(drawings.length){
    const start=ready();
    const same=()=>{
     const now=ready();
     return alive()&&driver===onDesk()&&start&&now&&now.cx===start.cx&&now.state.market===start.state.market&&
      now.state.frame===start.state.frame&&now.state.activeChart===start.state.activeChart&&now.state.layout===start.state.layout&&
      now.cx.market()===market&&!now.cx.replay()&&(!now.cx.interval||now.cx.interval()===start.state.frame)&&now.cx.bars()?.length>=5;
    };
    let failure='',uncertain=false;
    working(true);
    try{
     if(!same())return say('Wait for fresh candles on the original chart and exit replay. Nothing changed.');
     window.AureumSaturnPlanner?.release?.(petWorld);
     const plans=drawings.map(name=>api.directDrawing(name,petWorld));
     if(plans.some(plan=>plan?.length!==1||plan[0].do!=='chartDrawing'||plan[0].indicators)||!same())
      return say('I couldn’t prepare every drawing. No indicators changed.');
     const steps=sequence||[{changes},...drawings.map(drawing=>({drawing}))];
     const groups=steps.filter(x=>x.changes).map(x=>x.changes);
     const operations=sequence?view.prepareSequence?.(groups):[()=>view.apply(changes)];
     if(!operations||operations.length!==groups.length)return say('I couldn’t verify the indicator sequence. Nothing changed.');
     let studyIndex=0,drawingIndex=0;
     for(const step of steps){
      if(!same()){failure='The active chart changed.';break;}
      if(step.changes){
       const update=operations[studyIndex++]();
       if(!update?.ok){failure=update?.text||'I couldn’t verify the indicator changes.';break;}
       lastChanges=step.changes;
       applied.push(update);
       completed.push(update.text);
       result={...update,undo:restoreStudies};
       continue;
      }
      const i=drawingIndex++,plan=plans[i];
      status.textContent='Drawing '+(i+1)+' of '+plans.length+'…';
      uncertain=true;
      const run=()=>api.run(plan,petWorld);
      const receipt=typeof stoppable==='function'?await stoppable(run,()=>{stopped=true;return true;},'Stop drawing'):await run();
      const undo=receipt?.ok&&api.drawingUndo?.(receipt,petWorld);
      if(!undo){
       uncertain=receipt?.ok!==false;
       failure=receipt?.ok===false&&receipt.text||'I couldn’t verify the drawing.';
       break;
      }
      receipts.push({receipt,undo,name:drawings[i]});
      completed.push('Drew '+drawingLabel(drawings[i])+'.');
      uncertain=false;
      if(stopped){failure='Stopped the drawing request.';break;}
      if(!same()){failure='The active chart changed.';break;}
     }
    }catch{failure='I couldn’t verify that chart request.';}
    finally{if(!disposed&&identityReady&&busy)working(false);}
    if(failure){
     for(let i=receipts.length-1;i>=0;i--){
      try{if(receipts[i].undo()?.ok)receipts.splice(i,1);}catch{}
     }
     let restored=false;
     try{restored=restoreStudies();}catch{}
     if(disposed||!identityReady)return;
     say(failure+' '+(restored?(result?'Previous indicators restored.':'No indicators changed.'):'Check the original chart for indicator changes.')+
      (uncertain||receipts.length?' Check the chart for remaining drawings.':''));
     if(!restored&&result?.undo){studyChanges.push(result);showStudyUndo(log.lastElementChild,driver);}
     for(const {receipt,name} of receipts)showDrawingUndo(log.lastElementChild,receipt,'Undo '+drawingLabel(name));
     return;
    }
    finished=true;
   }else{
    try{result=view.apply(changes);}catch{}
   }
   say(completed.length?completed.join(' '):result?.text||'I couldn’t verify the indicator changes. Check the chart.');
   for(const {receipt,name} of receipts)showDrawingUndo(log.lastElementChild,receipt,'Undo '+drawingLabel(name));
   if(result?.ok&&typeof result.undo==='function'){
    const row=log.lastElementChild;
    if(row?.isConnected){
     // Removals can shift indices. Only use the chart's verified post-edit slots.
     const edits=lastChanges.filter(x=>x.action==='edit'||x.action==='replace'||x.action==='add');
     const indices=result.editedIndices;
     if(edits.length&&indices?.length===edits.length&&indices.every(i=>result.nativeChoices?.[i]))
      rememberEdits(driver,result,edits.map(({inputs},i)=>{
       const index=indices[i],fields=result.nativeChoices[index].fields||[];
       return {index,inputs:inputs||fields.map(field=>({field}))};
      }));
     else chartMarkupTurn.saved={visibility:true,driver,receipt:result,row,expires:Date.now()+300000};
     studyChanges.push(result);
     showStudyUndo(row,driver);
    }
    context();
   }
   return;
  }
  if(intent.adjustment){
   const {previous,inputs,restore,index,visible,fieldQuestion,edits}=intent.adjustment,{driver,receipt,row}=previous;
   const active=()=>alive()&&row.isConnected&&driver===onDesk();
   if(restore){
    if(!previous.restore)return say('There isn’t a separate setting change to undo in that reply.');
    if(!active()||!previous.restore())return say('I couldn’t restore that setting. Check the chart for newer edits.');
    say('Restored the previous indicator settings. Drawings kept.');
    context();return;
   }
   if(!edits&&!inputs&&!fieldQuestion){
    const fields=receipt.nativeChoices?.[index]?.fields;
    say(fields?.length?'Which setting should I change? Choose '+fields.join(', ')+'.':'Which input should I change? Try “change the length to 20”.');
    if(active())rememberStudy(driver,receipt,[],previous.expires,index);
    return;
   }
   const choices=receipt.nativeChoices||receipt.savedChoices;
   if(fieldQuestion||(!edits&&choices&&index==null)){
    if(!active())return say('The original chart changed. Name the indicator again.');
    const names=fieldQuestion?fieldQuestion.fields:visible?visible.map(i=>choices[i].name):choices.map(c=>c.name);
    const prompt=fieldQuestion?'Which setting should I change to '+fieldQuestion.value+'?':receipt.nativeChoices?'Which indicator should I change?':'Which saved indicator should I change?';
    say(prompt,prompt+' '+names.map((name,i)=>(i+1)+'. '+name).join('. '));
    rememberStudy(driver,receipt,inputs,previous.expires,index);
    const question=chartMarkupTurn.saved;
    if(!question)return;
    if(fieldQuestion){
     question.fields=fieldQuestion.fields;
     question.fieldQuestion=fieldQuestion;
     question.options=fieldQuestion.options;
     question.restore=previous.restore;
    }
    question.pending=inputs;
    question.visible=visible;
    showStudyChoices(question,names);
    return;
   }
   const selected=index==null?receipt:choices[index];
   working(true);status.textContent='Checking the indicator settings…';
   try{
    if(!active())return say('The original chart changed. Name the indicator again.');
    const result=edits?receipt.adjustNativeGroup(edits,null,active):receipt.nativeChoices?selected.adjust(inputs,null,active):
      await applyStudies([{t:'saved'}],signal=>selected.adjustSaved(inputs,signal,active));
    if(!row.isConnected||disposed||!identityReady)return;
    finished=true;
    say(result?.text||'I couldn’t verify the indicator settings.');
    if(!result?.ok){
     if(active()){
      if(edits)chartMarkupTurn.saved={...previous,row:log.lastElementChild,controls:null};
      else rememberStudy(driver,receipt,inputs,previous.expires,index);
     }
     return;
    }
    if(edits&&result.nativeChoices?.length)rememberEdits(driver,result,edits);
    else if(typeof result.adjustSaved==='function'||result.nativeChoices?.length)rememberStudy(driver,result,inputs,undefined,index);
    if(typeof result.undo==='function')studyChanges.push(result);
    showStudyUndo(log.lastElementChild,driver);
    context();
   }catch{if(row.isConnected)say('I couldn’t verify the settings. Check the saved indicator on the chart.');}
   finally{if(!disposed&&identityReady&&busy)working(false);}
   return;
  }
  working(true);status.textContent='Loading chart candles…';
  try{
   const load=async()=>{
    let start;
    for(let n=0;n<100&&alive()&&!(start=ready());n++)await new Promise(ok=>setTimeout(ok,100));
    if(!start||!alive()||start.cx.replay())return;
    const driver=onDesk();
    if(targets){
     const result=await driver?.chartBatchPanels?.(targets,()=>alive()&&driver===onDesk(),snapshot);
     if(alive()&&driver===onDesk())return result;
     return;
    }
    await petWorld.chart(market,frame);
    if(!alive()||driver!==onDesk())return;
    const dest=ready();
    if(!dest||dest.cx!==start.cx||dest.state.activeChart!==start.state.activeChart||dest.state.layout!==start.state.layout||
       dest.state.market!==market||dest.cx.market()!==market||dest.cx.replay()||
       frame&&dest.state.frame!==frame||dest.cx.interval&&dest.cx.interval()!==dest.state.frame||
       !(dest.cx.bars()?.length>=5))return;
    return dest;
   };
   const read=await interruptibleRead(load(),18000,()=>{stopped=true;});
   if(read.reason)return say(read.reason==='stop'?'Stopped before drawing.':'The chart took too long to load. No drawing was added.');
   if(targets){
    const view=read.value;
    if(!view?.ok||!alive())return say(view?.text||'I couldn’t verify all the requested panels. Nothing drawn.');
    const total=panels.reduce((n,p)=>n+p.drawings.length,0),receipts=[],lines=[];
    const driver=onDesk();
    const matches=(i,active)=>{
     const target=targets[i];
     return active?.state.layout===targets.length&&active.state.activeChart===i+1&&
      active.state.market===target.market&&active.cx.market()===target.market&&
      (!target.frame||active.state.frame===target.frame)&&(!active.cx.interval||active.cx.interval()===active.state.frame)&&
      !active.cx.replay()&&active.cx.bars()?.length>=5;
    };
    let problem='';
    window.AureumSaturnPlanner?.release?.(petWorld);
    const work=intent.panelSteps||panels.map(({drawings},index)=>({index,drawings}));
    const applied=[],byPanel=panels.map(()=>[]);
    outer:for(const step of work){
     if(step.indicators){
      status.textContent='Checking '+caption(step)+' on all '+panels.length+' panels…';
      try{
       if(!alive()||driver!==onDesk()){problem='The chart grid changed.';break;}
       const result=await applyStudies(step.indicators,signal=>view.studies?.(step.indicators,signal));
       if(!result?.ok){problem='Stopped at “'+caption(step)+'”. '+(result?.text||'Couldn’t verify the indicators on every panel.');break;}
       latestStudy=result;
       if(typeof result.undo==='function')studyChanges.push(result);
       applied.push(result.text);
      }catch{problem='Couldn’t verify the shared indicators.';break;}
      continue;
     }
     const i=step.index,request=panels[i];
     const name=window.CPC?.labelOf?.(request.market)||request.market.toUpperCase();
     try{
      if(!alive()||!view.select(i)||!view.current(i)||!matches(i,ready())){
       problem='Couldn’t verify panel '+(i+1)+' for '+name+'.';break;
      }
      const start=ready(),done=byPanel[i];
      for(const drawing of step.drawings||[step.drawing]){
       status.textContent='Panel '+(i+1)+' · '+drawing;
       if(!alive()||!view.current(i)||!matches(i,ready())||ready()?.cx!==start.cx){
        problem='Panel '+(i+1)+' changed.';break outer;
       }
       const plan=api.directDrawing(drawing,petWorld);
       if(plan?.length!==1||plan[0].do!=='chartDrawing'){
        problem='Couldn’t prepare “'+drawing+'” on '+name+'.';break outer;
       }
       const receipt=await api.run(plan,petWorld);
       if(!receipt?.ok||!api.drawingUndo?.(receipt,petWorld)){
        problem=name+' · '+(receipt?.text||'No drawing confirmed.');break outer;
       }
       const short=drawing.replace(/^(?:draw|mark|plot) /,'').replace(/\bfibonacci\b/g,'Fibonacci');
       const focus=()=>{
        try{
         if(!alive()||driver!==onDesk())return false;
         if(view.refocus?!view.refocus(i):ready()?.state.activeChart!==i+1&&!view.select(i))return false;
         const active=ready();
         return matches(i,active)&&active.cx===start.cx&&active.state.frame===start.state.frame;
        }catch{return false;}
       };
       receipts.push({receipt,focus,drawing,index:i,kind:api.drawingUndoKind?.(drawing),label:'Undo '+(i+1)+' · '+short});
       done.push(short);
       lines[i]=(i+1)+'. '+name+' '+start.state.frame+' · '+done.join(', ');
      }
     }catch{problem='Couldn’t verify the drawing on panel '+(i+1)+'.';break;}
    }
    if(disposed||!identityReady)return;
    if(!problem&&alive()){
     const original=snapshot?snapshot.activeChart-1:0;
     if(!view.select(original))problem='Check the active panel. I couldn’t restore chart focus.';
    }
    finished=true;
    if(!total&&!problem)for(const [i,panel] of panels.entries()){
     lines[i]=(i+1)+'. '+(window.CPC?.labelOf?.(panel.market)||panel.market.toUpperCase())+(panel.frame?' '+panel.frame:'');
    }
    const targetCount=total&&!intent.indicators?.length?panels.filter(p=>p.drawings.length).length:panels.length;
    say([routine?routine.name+' · '+targetCount+(targetCount===1?' chart':' charts'):'',total===1?(receipts.length?'Drawing complete.':'Nothing drawn.'):total?receipts.length+' of '+total+' drawings complete.':'',
      ...applied,...lines,problem].filter(Boolean).join('\n'));
    const row=log.lastElementChild;
    const grid=receipts.length?driver?.chartVisiblePanels?.():null;
    const undoGrid=grid?.panels;
    if(!problem&&grid&&receipts.length===total&&total&&!work.some(step=>step.indicators)&&
       typeof rememberDrawingSources==='function'){
     const sources=[];
     for(const source of new Set(receipts.map(item=>item.index))){
      const group=receipts.filter(item=>item.index===source);
      const drawings=group.map(item=>item.drawing);
      const current=()=>{
       const original=grid.activeChart-1;
       if(petWorld.chartState()?.activeChart!==grid.activeChart||!view.refocus)return false;
       let valid=false,restored=false;
       try{
        valid=group[0].focus()&&group.every(item=>api.routineDrawingCurrent?.(item.receipt,petWorld));
       }finally{restored=view.refocus(original);}
       return valid&&restored;
      };
      sources.push({source,drawings,current});
     }
     rememberDrawingSources(row,grid,sources);
    }
    for(const item of receipts)showDrawingUndo(row,item.receipt,item.label,item.focus,
     i=>view.refocus?view.refocus(i):view.select(i),undoGrid,item.index,item.kind);
    if(!problem&&(savedCount||latestStudy?.nativeChoices?.length))rememberGroup(driver);
    showStudyUndo(row,driver);
    context();return;
   }
   const verified=ready();
   if(!alive()||!read.value||verified?.cx!==read.value.cx||verified.state.market!==market||
      verified.state.frame!==read.value.state.frame||verified.state.activeChart!==read.value.state.activeChart||
      verified.state.layout!==read.value.state.layout||verified.cx.market()!==market||verified.cx.replay())return say('I couldn’t verify the requested chart and candles. Nothing drawn. Check the active panel and exit replay.');
   if(batch){
    const receipts=[],completed=[],driver=onDesk();
    const same=()=>{
     const active=ready();
     return alive()&&onDesk()===driver&&active?.cx===verified.cx&&active.state.market===market&&
      active.state.frame===verified.state.frame&&active.state.layout===verified.state.layout&&
      active.state.activeChart===verified.state.activeChart&&active.cx.market()===market&&!active.cx.replay()&&
      (!active.cx.interval||active.cx.interval()===verified.state.frame);
    };
    let reason='';
    window.AureumSaturnPlanner?.release?.(petWorld);
    for(const task of batch){
     const name=caption(task);
     status.textContent='Step '+(completed.length+1)+' of '+batch.length+' · '+name;
     try{
      if(!same()){reason='The active chart changed.';break;}
      if(task.indicators){
       const result=await applyStudies(task.indicators,signal=>driver.chartBatchStudies?.(task.indicators,verified.state,signal,same));
       if(!result?.ok){reason=result?.text||'Couldn’t verify the indicators.';break;}
       latestStudy=result;
       if(typeof result.undo==='function')studyChanges.push(result);
       completed.push((result.text||name).replace(/[.]$/,''));
      }else{
       const plan=api.directDrawing(task.drawing,petWorld);
       if(plan?.length!==1||plan[0].do!=='chartDrawing'){reason='Couldn’t prepare the requested drawing.';break;}
       const receipt=await api.run(plan,petWorld);
       if(!receipt?.ok||!api.drawingUndo?.(receipt,petWorld)){
        reason=receipt?.text||'No drawing was confirmed.';break;
       }
       receipts.push([receipt,name]);completed.push(name.replace(/^(draw|mark|plot) /,'').replace(/\bfibonacci\b/g,'Fibonacci'));
      }
     }catch{reason='The chart couldn’t verify this step.';break;}
    }
    if(disposed||!identityReady)return;
    finished=true;
    const title=(window.CPC?.labelOf?.(market)||market.toUpperCase())+' '+verified.state.frame;
    const progress=title+' · '+completed.length+' of '+batch.length+' steps complete.';
    const summary=completed.length?'\n'+completed.join(' · '):'';
    say(progress+summary+(reason?'\nStopped at “'+caption(batch[completed.length])+'”. '+reason:''));
    const row=log.lastElementChild;
    for(const [receipt,name] of receipts)showDrawingUndo(row,receipt,'Undo '+name.replace(/^(draw|mark|plot) /,''));
    if(!reason&&(savedCount||latestStudy?.nativeChoices?.length))rememberGroup(driver);
    showStudyUndo(row,driver);
    if(!reason&&completed.length===batch.length&&typeof captureChartRoutine==='function'){
     const edits=studyChanges.length;
     captureChartRoutine(row,q,intent,()=>same()&&edits===studyChanges.length&&
      receipts.every(([receipt])=>api.routineDrawingCurrent?.(receipt,petWorld)));
    }
    context();return;
   }
   const steps=api.directDrawing(drawing,petWorld,intent.filter);
   if(steps?.length!==1||steps[0].do!=='chartDrawing')return say('The chart opened, but I couldn’t prepare that drawing.');
   window.AureumSaturnPlanner?.release?.(petWorld);
   await doSteps(steps,'',null,{text:q,intent});
  }catch{say('I couldn’t verify the chart drawing. Check the active market and timeframe.');}
  finally{if(!disposed&&identityReady&&busy)working(false);}
 }
 async function carryOn(mode='auto'){
  if(!chartPage||disposed||!identityReady)return;
  const generation=++handoffGeneration;
  let raw,left;
  const report=text=>{if(!disposed&&identityReady&&!busy)status.textContent=text;};
  try{
   raw=sessionStorage.getItem(carryKey);
   if(handoffEdits?.raw!==raw)handoffEdits=null;
   if(!raw){if(mode!=='auto')report('No chart handoff pending.');return;}
   if(mode==='cancel'){
    handoffEdits=null;
    sessionStorage.removeItem(carryKey);
    report(sessionStorage.getItem(carryKey)===null?'Chart handoff cancelled.':'Could not confirm cancellation. Review the pending handoff before reloading.');return;
   }
   left=JSON.parse(raw);
  }catch{report('Unable to read the chart handoff.');return;}
  const midnight=new Date(Number.isFinite(left?.at)?left.at:0);midnight.setHours(24,0,0,0);
  const deadline=Number.isFinite(left?.at)?Math.min(left.at+120000,midnight.getTime()):0;
  const fresh=()=>Number.isFinite(left?.at)&&Date.now()>=left.at&&Date.now()<deadline;
  const take=()=>{
   try{
    if(sessionStorage.getItem(carryKey)!==raw)return false;
    handoffEdits=null;
    sessionStorage.removeItem(carryKey);return sessionStorage.getItem(carryKey)===null;
   }catch{return false;}
  };
  if(Array.isArray(left?.steps)&&left.steps.length===1&&left.steps[0]?.do==='chartMarkup'){
   const q=left.steps[0].text;
   const api=window.AureumPetTasks;
   const token=left.steps[0].routine;
   const routed=typeof routedChartRoutine==='function'&&routedChartRoutine(q,api,token);
   const intent=routed||token!==undefined?
    (typeof token==='string'&&routed?.intent):typeof q==='string'&&(api?.chartPanelsIntent?.(q)||api?.chartMarkupIntent?.(q)||api?.chartBatchIntent?.(q));
   const matches=intent?.panels?JSON.stringify(left.target?.panels)===JSON.stringify(intent.panels.map(({market,frame})=>({market,frame}))):
    intent?.market&&left.target?.market===intent.market&&left.target?.frame===intent.frame;
   if(!fresh()||!matches){
    take();report(routed?.text||'Chart drawing request expired or invalid. Ask again.');return;
   }
   if(!['auto','resume'].includes(mode)||busy||input.value.trim()||document.hidden||document.querySelector('dialog[open]')||localOnly.checked){
    report('Drawing pending. Say “resume chart handoff” or “cancel chart handoff”.');return;
   }
   if(!take())return;
   await chartMarkupTurn(q,intent,{current:()=>generation===handoffGeneration&&fresh()&&!input.value.trim()&&!sessionStorage.getItem(carryKey)},routed||null);
   return;
  }
  if(!fresh()||!Array.isArray(left?.steps)||!left.steps.length||
    !left.steps.every(s=>s&&/^(chart|charts|ind|unind|level|mark|unmark|replay|layout|tool|sight|ask)$/.test(s.do))){
   take();report('Chart handoff expired or invalid. Request a fresh setup.');return;
  }
  const initialDraft=mode==='resume'||mode==='restore target for'?input.value:'';
  const interruption=()=>{
   if(typeof document!=='undefined'){
    if(document.hidden)return 'The chart tab is in the background.';
    if(document.querySelector?.('dialog[open]'))return 'Close the open dialog first.';
   }
   if(input.value!==initialDraft&&input.value.trim())return 'Your draft is still here.';
   return '';
  };
  const actionIssue=()=>typeof window!=='undefined'&&window.AureumPetTasks?.handoffIssue?.(left.steps,Date.now());
  const invalidGroup=()=>{
   const api=typeof window!=='undefined'&&window.AureumPetTasks;
   if(!api?.handoffTarget)return -1;
   return left.steps.findIndex(s=>s.do==='charts'&&(!Array.isArray(s.list)||!s.list.length||s.list.length>4||
    s.list.some(x=>!x||typeof x!=='object'||Array.isArray(x)||
     (x.k!=null&&typeof x.k!=='string')||(x.tf!=null&&typeof x.tf!=='string')||
     (x.k==null?!api.validHandoffFrame?.(x.tf):!api.handoffTarget({market:x.k,frame:x.tf})))));
  };
  const groupProblem=i=>'Check the markets, intervals and panel count at step '+(i+1)+'. Nothing applied.';
  const mismatch=left.steps.findIndex(s=>s.do==='ask'&&s.market&&s.ask?.market&&s.market!==s.ask.market);
  const readingProblem='Conflicting markets for reading step '+(mismatch+1)+'. Skip the reading or request a fresh setup.';
  const badDrawing=left.steps.findIndex(s=>s.do==='level'&&(!Number.isFinite(s.price)||s.price<=0)||s.do==='mark'&&!['day','week','both'].includes(s.what));
  const drawingProblem='Check the drawing at step '+(badDrawing+1)+'. Its price or marking period is invalid.';
  if(mode==='check readiness of'){
   const blockers=[],reason=interruption(),invalid=invalidGroup();
   const issue=actionIssue();
   if(issue)blockers.push(issue);
   if(invalid>=0)blockers.push(groupProblem(invalid));
   if(mismatch>=0)blockers.push(readingProblem);
   if(badDrawing>=0)blockers.push(drawingProblem);
   if(reason)blockers.push(reason);
   if(!onDesk())blockers.push('Chart still loading.');
   else{
    const shown=context(false)||{};
    if(shown.ready===false)blockers.push('Chart still loading.');
    else if(left.target&&!window.AureumPetTasks.handoffTarget(left.target,shown)?.matches)blockers.push('Original target not confirmed.');
   }
   if(!window.AureumPetTasks?.guardHandoff)blockers.push('Reload X Charts to verify pending steps.');
   report((blockers.join(' ')||'Ready for a manual resume.')+' '+Math.ceil((deadline-Date.now())/1000)+'s left. Nothing applied.');
   return;
  }
  if(mode==='check target for'){
   const shown=context(false)||{},target=left.target&&window.AureumPetTasks.handoffTarget(left.target,shown);
   report(!target?'No explicit original target.':shown.ready===false?'Chart still loading.':target.label+(target.matches?' matches the active chart.':' does not match a verified active chart.'));
   return;
  }
  if(mode==='auto'&&left.paused===true){
   report('Chart handoff paused. Say “review chart handoff” for details.');return;
  }
  const names={chart:'switch chart',charts:'select panels',ind:'add indicators',unind:'remove indicators',level:'draw levels',mark:'mark levels',unmark:'remove marks',tool:'chart tool',sight:'adjust view',ask:'fetch reading'};
  const describe=s=>s.do==='layout'?(s.save?'save layout':'load layout'):s.do==='replay'?(s.off?'exit replay':'start replay'):names[s.do];
  if(mode==='help with'){
   const choices=new Set(['check readiness of','map steps in']);
   for(const s of left.steps){
    const command={charts:'review panels in',ind:'review indicators in',unind:'review indicators in',ask:'review readings in',level:'review drawings in',mark:'review drawings in',unmark:'review drawings in',layout:'audit risks in',replay:'review replay in',sight:'review view changes in'}[s.do];
    if(command)choices.add(command);
    if(s.do==='tool'&&s.k==='picture')choices.add('stop before outputs in');
    if(s.do==='tool'&&['traps','odds','ghost','mood'].includes(s.k))choices.add('review view changes in');
   }
   if(handoffEdits?.past.length)choices.add('preview undo in');
   if(handoffEdits?.bookmark)choices.add('restore bookmark in');
   report([...choices].map(c=>c+' chart handoff').join('\n'));return;
  }
  const explain=/^explain step (\d+) in$/.exec(mode);
  if(explain){
   const i=Number(explain[1])-1,s=left.steps[i];
   if(!s){report('Choose a step from 1 to '+left.steps.length+'.');return;}
   const selects=x=>x.do==='chart'||x.do==='charts'||x.do==='layout'&&!x.save||x.do!=='ask'&&(x.market||x.frame);
   const prior=left.steps.slice(0,i).findLastIndex(selects);
   const source=s.do==='ask'?'Reading request':selects(s)?'Selects its own chart or layout':prior>=0?'Uses the chart after step '+(prior+1):'Uses the starting chart';
   const effects=[];
   if(s.do!=='ask')for(let j=i+1;j<left.steps.length;j++){
    const later=left.steps[j];
    if(selects(later))break;
    if(later.do==='layout'&&later.save)effects.push('save '+(j+1));
    if(later.do==='tool'&&later.k==='picture')effects.push('screenshot '+(j+1));
   }
   report('Step '+(i+1)+' • '+describe(s)+' • '+source+(effects.length?' • may affect '+effects.join(', '):''));return;
  }
  if(shortStudyEdit(mode)){
   const matches=left.steps.flatMap((s,i)=>s.do==='ind'?[i+1]:[]);
   if(matches.length!==1){
    report(matches.length?'Choose an indicator step ('+matches.join(', ')+'). Add “at step '+matches[0]+'” before “in chart handoff”.':'No pending indicator additions.');return;
   }
   mode=mode.slice(0,-3)+' at step '+matches[0]+' in';
  }
  if(mode==='map steps in'){
   report(left.steps.map((step,i)=>(i+1)+'. '+describe(step)+' • original '+((handoffEdits?.ids[i]??i)+1)).join('\n'));
   return;
  }
  if(mode==='audit risks in'){
   const rows=[],writes=new Map();
   left.steps.forEach((step,i)=>{
    const n=i+1;
    if(step.do==='unind'||step.do==='unmark')rows.push('Step '+n+' • '+describe(step));
    if(step.do!=='layout')return;
    const key=typeof step.name==='string'?step.name.trim().toLowerCase():'';
    const prior=key&&writes.get(key);
    rows.push('Step '+n+' • '+describe(step)+(prior?(step.save?' • repeats save ':' • follows save ')+prior:''));
    if(key&&step.save)writes.set(key,n);
   });
   report(rows.join('\n')||'No removals or layout actions in this handoff.');
   return;
  }
  const panelLabel=x=>x&&typeof x.k==='string'&&(x.tf==null||typeof x.tf==='string')&&window.AureumPetTasks.handoffTarget({market:x.k,frame:x.tf})?.label;
  if(mode==='review panels in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do!=='charts'||!Array.isArray(s.list))return;
    const changed=handoffEdits&&JSON.stringify(s.list)!==JSON.stringify(handoffEdits.original[handoffEdits.ids[i]].list);
    rows.push('Step '+(i+1)+(changed?' (edited)':'')+' • '+s.list.map((x,j)=>(j+1)+'. '+(panelLabel(x)||'unresolved target')).join(' / '));
   });
   report(rows.join('\n')||'No pending panel groups.');return;
  }
  if(mode==='check panel coverage in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do!=='charts')return;
    const prefix='Step '+(i+1)+' • ';
    if(!Array.isArray(s.list)||!s.list.length||s.list.length>4||!s.list.every(x=>panelLabel(x)&&x.tf)){
     rows.push(prefix+'needs explicit markets and intervals');return;
    }
    const markets=new Set(s.list.map(x=>x.k)),frames=new Set(s.list.map(x=>x.tf)),missing=[];
    for(const k of markets)for(const tf of frames)if(!s.list.some(x=>x.k===k&&x.tf===tf))missing.push(panelLabel({k,tf}));
    const repeated=s.list.flatMap((x,j)=>s.list.findIndex(y=>y.k===x.k&&y.tf===x.tf)<j?[j+1]:[]);
    rows.push(prefix+(missing.length?'missing '+missing.join(', '):'all pairs covered')+(repeated.length?' • duplicate panels '+repeated.join(', '):'')+
      (markets.size*frames.size>4?' • full grid exceeds four panels':''));
   });
   report(rows.join('\n')||'No pending panel groups.');return;
  }
  const namedPanel=/^set ([a-z0-9 /.-]{1,40}) panel to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  if(namedPanel){
   const k=window.AureumPetTasks.handoffMarket({market:namedPanel[1]}),step=left.steps[Number(namedPanel[3])-1];
   const matches=k&&step?.do==='charts'&&Array.isArray(step.list)?step.list.flatMap((x,j)=>x?.k===k?[j+1]:[]):[];
   if(matches.length!==1){report(matches.length?'Choose a panel number: '+matches.join(', ')+'.':'No matching market at that step.');return;}
   mode='set panel '+matches[0]+' to '+namedPanel[2]+' at step '+namedPanel[3]+' in';
  }
  const pin=/^pin current market at step (\d+) in$/.exec(mode);
  const sortFrames=/^sort panels by interval at step (\d+) in$/.exec(mode);
  const swap=/^swap panels (\d+) and (\d+) at step (\d+) in$/.exec(mode);
  const drop=/^drop panel (\d+) at step (\d+) in$/.exec(mode);
  const interval=/^set panel (\d+) to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const replaceMarket=/^change panel (\d+) market to ([a-z0-9 /.-]{1,40}) at step (\d+) in$/.exec(mode);
  const appendPanel=/^append panel ([a-z0-9 /.-]{1,40}) (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const align=/^align panels to (\d+[mhdw]) at step (\d+) in$/.exec(mode);
  const cross=/^cross markets and intervals at step (\d+) in$/.exec(mode);
  const transpose=/^transpose grid at step (\d+) in$/.exec(mode);
  const uniquePanels=/^deduplicate panels at step (\d+) in$/.exec(mode);
  const isolate=/^keep only ([a-z0-9 /.-]{1,40}) panels at step (\d+) in$/.exec(mode);
  const panelEdit=transpose||uniquePanels||isolate||pin||sortFrames||swap||drop||interval||replaceMarket||appendPanel||align||cross;
  let editIndex,updatedStep;
  if(panelEdit){
   editIndex=Number(panelEdit.at(-1))-1;
   const step=left.steps[editIndex],a=transpose||uniquePanels||isolate||pin||sortFrames||appendPanel||align||cross?0:Number(panelEdit[1])-1,b=swap?Number(swap[2])-1:a;
   if(step?.do!=='charts'||!Array.isArray(step.list)||step.list.length<(appendPanel?1:2)||step.list.length>4||
      !step.list[a]||!step.list[b]||!step.list.every(x=>pin?x&&x.k==null&&x.same===true&&window.AureumPetTasks.validHandoffFrame(x.tf):panelLabel(x))){
    report('Choose valid panels in an explicit comparison. Handoff unchanged.');return;
   }
   if(editIndex!==left.steps.length-1){
    report('Later actions may depend on these panels. Only the final step can be edited.');return;
   }
   const list=step.list.slice();
   if(transpose){
    if(list.length!==4){report('Transposing requires four panels.');return;}
    [list[1],list[2]]=[list[2],list[1]];
   }
   if(uniquePanels){
    if(list.some(x=>!x.tf)){report('Set explicit intervals before removing duplicates.');return;}
    const unique=list.filter((x,i)=>list.findIndex(y=>y.k===x.k&&y.tf===x.tf)===i);
    list.splice(0,list.length,...unique);
   }
   if(isolate){
    const k=window.AureumPetTasks.handoffMarket({market:isolate[1]});
    const selected=list.filter(x=>x.k===k);
    if(!selected.length){report('That market is not in this comparison.');return;}
    list.splice(0,list.length,...selected);
   }
   if(pin){
    const shown=context(false),k=window.AureumPetTasks.handoffMarket(shown);
    if(!onDesk()||shown?.ready===false||!k){report('Wait for a recognized active market before pinning.');return;}
    list.forEach((x,i)=>{list[i]={k,tf:x.tf};});
   }
   if(sortFrames){
    const order=['1m','5m','15m','30m','1h','4h','1d','1w'];
    if(!list.every(x=>order.includes(x.tf))){report('Set an explicit interval on each panel first.');return;}
    list.sort((x,y)=>order.indexOf(x.tf)-order.indexOf(y.tf));
   }
   if(swap)[list[a],list[b]]=[list[b],list[a]];
   if(drop)list.splice(a,1);
   if(interval){
    list[a]={...list[a],tf:interval[2]};
    if(!panelLabel(list[a])||list.some((x,i)=>i!==a&&x.k===list[a].k&&x.tf===list[a].tf)){
     report('Choose a supported interval that keeps this panel distinct.');return;
    }
   }
   if(replaceMarket||appendPanel){
    const k=window.AureumPetTasks.handoffMarket({market:replaceMarket?replaceMarket[2]:appendPanel[1]});
    if(!k){report('Choose one recognized market. Panels unchanged.');return;}
    if(appendPanel){
     if(list.length>=4){report('This comparison already uses all four panels.');return;}
     list.push({k,tf:appendPanel[2]});
    }else if(k!==list[a].k)list[a]={k,tf:list[a].tf};
   }
   if(align)list.forEach((x,i)=>{list[i]={...x,tf:align[1]};});
   if(cross){
    const [x,y]=list;
    if(list.length!==2||!x.tf||!y.tf||x.tf===y.tf||x.k===y.k){
     report('Choose exactly two markets with two different explicit intervals.');return;
    }
    list.splice(0,2,x,{k:x.k,tf:y.tf},{k:y.k,tf:x.tf},y);
   }
   if((pin||replaceMarket||appendPanel||align)&&(!list.every(panelLabel)||new Set(list.map(x=>x.k+':'+(x.tf||''))).size!==list.length)){
    report('Choose supported intervals and distinct market and interval pairs. Panels unchanged.');return;
   }
   updatedStep={...step,list,market:list[0].k};
   if(JSON.stringify(list)===JSON.stringify(step.list)){report('Panels already match.');return;}
  }
  const study=s=>s?.do==='ind'||s?.do==='unind';
  if(mode==='review indicators in'||mode==='find indicator conflicts in'){
   const review=mode==='review indicators in',rows=[],added=new Map();
   left.steps.forEach((s,i)=>{
    if(!study(s)){if(s.do!=='ask')added.clear();return;}
    if(s.market||s.frame)added.clear();
    const step='Step '+(i+1)+' • ',clear=s.do==='unind'&&s.list===null;
    const items=Array.isArray(s.list)?s.list:[];
    const labels=items.map(window.AureumPetTasks.studyLabel);
    if(review){
     rows.push(step+(clear?'remove all indicators':describe(s)+' • '+(labels.map(x=>x||'unknown').join(', ')||'unknown')));
     return;
    }
    if(clear){
     if(added.size)rows.push(step+'clears earlier additions • '+[...added.keys()].join(', '));
     added.clear();return;
    }
    labels.forEach((label,j)=>{
     if(!label)return;
     if(s.do==='ind'){
      if(added.has(label))rows.push(step+'repeats '+label+' from step '+added.get(label));
      added.set(label,i+1);
     }else for(const [key,n] of added){
      if(key===label||items[j].n==null&&key.startsWith(label+' ')){
       rows.push(step+'may remove '+key+' from step '+n);added.delete(key);
      }
     }
    });
   });
   report(rows.join('\n')||(review?'No pending indicators.':'No obvious conflicts within uninterrupted indicator groups.'));return;
  }
  const studyEdit=studyEditPattern.exec(mode);
  if(studyEdit){
   const [,omit,edit,period,append,average,position]=studyEdit;
   editIndex=Number(position)-1;
   const step=left.steps[editIndex],api=window.AureumPetTasks;
   if(step?.do!=='ind'||!Array.isArray(step.list)||!step.list.length||!step.list.every(api.studyLabel)){
    report('Choose a recognized indicator addition step. Handoff unchanged.');return;
   }
   const list=step.list.slice(),index=Number(omit||edit)-1;
   if((omit||edit)&&!list[index]){report('Choose an indicator by its position within the step.');return;}
   if(omit){
    if(list.length===1){report('Only one indicator remains. Use “skip indicator step '+position+' in chart handoff” instead.');return;}
    list.splice(index,1);
   }
   if(edit){
    if(!['ema','sma','wma','hma','rsi','atr'].includes(list[index].t)){
     report('Choose a moving average, RSI or ATR for a period change.');return;
    }
    list[index]={...list[index],n:Number(period)};
   }
   if(append){
    const extra=api.inds(append);
    if(!extra?.length){report('Choose supported indicators to append.');return;}
    list.push(...extra);
   }
   if(average)list.forEach((item,i)=>{
    if(['ema','sma','wma','hma'].includes(item.t))list[i]={...item,t:average};
   });
   const labels=list.map(api.studyLabel);
   if(list.length>8||labels.includes(null)||new Set(labels).size!==list.length){
    report('Choose up to eight distinct indicators with valid periods. Handoff unchanged.');return;
   }
   if(JSON.stringify(list)===JSON.stringify(step.list)){report('No indicator changes needed.');return;}
   updatedStep={...step,list};
  }
  const skipStudy=/^skip indicator step (\d+) in$/.exec(mode),protect=mode==='protect existing indicators in';
  if(protect&&left.steps.some(s=>s.do==='layout'&&!s.save)){
   report('Loading a layout may replace indicators. Handoff unchanged.');return;
  }
  if(skipStudy||protect){
   const chosen=skipStudy?left.steps[Number(skipStudy[1])-1]:null;
   if(skipStudy&&!study(chosen)){report('Choose an indicator step. Handoff unchanged.');return;}
   if(left.steps.some(s=>(skipStudy?s===chosen:s.do==='unind')&&(s.market||s.frame))){
    report('That indicator action also selects a chart. Handoff unchanged.');return;
   }
  }
  const markEdit=/^set marks at step (\d+) to (daily|weekly|both) in$/.exec(mode);
  const omitDrawing=/^skip drawing at step (\d+) in$/.exec(mode);
  const dedupLevels=mode==='deduplicate levels in';
  const markLabel=what=>what==='day'?'previous day':what==='week'?'previous week':what==='both'?'previous day and week':'unresolved period';
  const drawing=s=>s?.do==='mark'||s?.do==='level';
  if(mode==='review drawings in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(!drawing(s)&&s.do!=='unmark')return;
    const label=s.do==='mark'?markLabel(s.what):s.do==='unmark'?'clear marks':s.fromAlert?'alert level':'price line';
    const target=s.market?window.AureumPetTasks.handoffTarget({market:s.market,frame:s.frame})?.label||'unresolved target':s.frame?'interval change':'active chart';
    rows.push('Step '+(i+1)+' • '+label+' • '+target);
   });
   report(rows.join('\n')||'No pending drawing commands.');return;
  }
  if(markEdit){
   editIndex=Number(markEdit[1])-1;
   const step=left.steps[editIndex];
   if(step?.do!=='mark'){report('Choose a previous day or week marking step.');return;}
   const what={daily:'day',weekly:'week',both:'both'}[markEdit[2]];
   if(step.what===what){report('The marking period already matches.');return;}
   updatedStep={...step,what};
  }
  if(omitDrawing){
   const step=left.steps[Number(omitDrawing[1])-1];
   if(!drawing(step)||step.market||step.frame||step.fromAlert){
    report('Choose a drawing without a chart switch or alert link. Handoff unchanged.');return;
   }
  }
  const retime=/^set replay at step (\d+) to (\d+) days? ago in$/.exec(mode);
  const excludeReplay=mode==='exclude readings during replay in';
  const replaySteps=new Set();
  let inReplay=false;
  left.steps.forEach((s,i)=>{
   if(s.do==='replay')inReplay=!s.off;
   else if(inReplay)replaySteps.add(i);
  });
  if(mode==='review replay in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    if(s.do==='replay'){
     const days=Number.isInteger(s.days)&&s.days>=0&&s.days<=999?s.days:null;
     rows.push('Step '+(i+1)+' • '+(s.off?'exit replay':days===null?'start replay • date unresolved':days===0?'replay today':'replay '+days+' day'+(days===1?'':'s')+' ago'));
    }else if(replaySteps.has(i))rows.push('Step '+(i+1)+' • '+(s.do==='ask'?'reading may use current data':describe(s)));
   });
   report(rows.join('\n')||'No replay commands pending.');return;
  }
  if(retime){
   editIndex=Number(retime[1])-1;
   const step=left.steps[editIndex],days=Number(retime[2]);
   if(step?.do!=='replay'||step.off||days>999){report('Choose a replay start and a distance of 0 to 999 days.');return;}
   const {date,offset,anchor,weekdays,weekday,...rest}=step;
   updatedStep={...rest,days};
  }
  const skipOne=/^skip reading at step (\d+) in$/.exec(mode);
  const restoreOne=/^restore original reading (\d+) in$/.exec(mode);
  const groupMarkets=mode==='group readings by market in',dedup=mode==='deduplicate readings in';
  const readingEdit=/^(prioritize|skip) (news|price|trend|levels) readings in$/.exec(mode);
  const limitReadings=/^limit readings per market to (\d+) in$/.exec(mode);
  const readingKind=s=>['price','news','levels','trend'].includes(s.ask?.intent)?s.ask.intent:null;
  const panelRead=/^(match readings to panels|order readings by panels|keep panel markets|keep shared readings) at step (\d+) in$/.exec(mode);
  let readingBlock;
  if(panelRead){
   const index=Number(panelRead[2])-1,group=left.steps[index];
   if(group?.do!=='charts'||!Array.isArray(group.list)||group.list.length<2||group.list.length>4||!group.list.every(panelLabel)){
    report('Choose an explicit comparison step.');return;
   }
   const markets=[...new Set(group.list.map(x=>x.k))],start=index+1;
   let end=start;
   const types=new Map(markets.map(k=>[k,new Set()])),outside=[],tags=new Map();
   while(left.steps[end]?.do==='ask'){
    const s=left.steps[end],kind=readingKind(s);
    if(!kind||typeof s.market!=='string'||!window.AureumPetTasks.handoffTarget({market:s.market})||
       s.ask.market&&s.ask.market!==s.market||kind==='news'&&!['today','tomorrow','week'].includes(s.ask.period)){
     report('Cannot match reading step '+(end+1)+' to a known market and reading type. Handoff unchanged.');return;
    }
    const tag=kind==='news'?kind+' '+s.ask.period:kind;
    tags.set(end,tag);
    if(types.has(s.market))types.get(s.market).add(tag);
    else outside.push(end);
    end++;
   }
   if(start===end){report('No readings directly follow this comparison.');return;}
   const shared=[...types.get(markets[0])].filter(tag=>markets.every(k=>types.get(k).has(tag)));
   if(panelRead[1]==='match readings to panels'){
    const rows=group.list.map((x,i)=>'Panel '+(i+1)+' • '+panelLabel(x)+' • '+([...types.get(x.k)].join(', ')||'no readings'));
    if(outside.length)rows.push('Other markets at steps '+outside.map(i=>i+1).join(', '));
    report(rows.join('\n')+'\nMatched by market only.');return;
   }
   if(panelRead[1]==='keep shared readings'&&!shared.length){
    report('No reading type is shared by all panel markets. Handoff unchanged.');return;
   }
   readingBlock={start,end,markets,outside,shared,tags};
  }
  const alternate=mode==='alternate markets in',lead=/^lead with ([a-z0-9 /.-]{1,40}) readings in$/.exec(mode);
  const firstMarket=lead&&window.AureumPetTasks.handoffMarket({market:lead[1]});
  if(lead&&!firstMarket){report('Choose one recognized market for the first readings.');return;}
  if(mode==='check reading coverage in'){
   const rows=[],markets=new Map(),types=new Set();
   left.steps.forEach((s,i)=>{
    if(s.do!=='ask')return;
    const label=typeof s.market==='string'&&window.AureumPetTasks.handoffTarget({market:s.market})?.label;
    const kind=readingKind(s);
    if(!label||!kind||s.ask.market&&s.ask.market!==s.market){
     rows.push('Step '+(i+1)+' • unresolved reading');return;
    }
    const type=kind==='news'&&['today','tomorrow','week'].includes(s.ask.period)?kind+' '+s.ask.period:kind;
    if(!markets.has(label))markets.set(label,new Set());
    types.add(type);markets.get(label).add(type);
   });
   for(const [label,have] of markets){
    const missing=[...types].filter(t=>!have.has(t));
    rows.push(label+' • '+[...have].join(', ')+(missing.length?' • missing '+missing.join(', '):' • all requested types'));
   }
   report(rows.join('\n')||'No pending readings.');return;
  }
  if(mode==='review readings in'){
   const rows=left.steps.flatMap((s,i)=>{
    if(s.do!=='ask')return [];
    const kind=readingKind(s),period=kind==='news'&&['today','tomorrow','week'].includes(s.ask.period)?' • '+s.ask.period:'';
    return ['Step '+(i+1)+' • '+(kind||'other reading')+period];
   });
   report(rows.join('\n')||'No pending readings.');
   return;
  }
  if(limitReadings&&(!Number.isSafeInteger(+limitReadings[1])||+limitReadings[1]<1||+limitReadings[1]>16)){
   report('Choose a reading limit from 1 to 16.');return;
  }
  const traceSave=/^trace save at step (\d+) in$/.exec(mode);
  const skipSave=/^skip save at step (\d+) in$/.exec(mode);
  const consolidate=/^keep (first|last) save per layout in$/.exec(mode);
  const beforeLoad=mode==='stop before layout load in';
  const loadLayout=s=>s.do==='layout'&&!s.save;
  const saveLayout=s=>s?.do==='layout'&&s.save===true;
  const firstLoad=beforeLoad?left.steps.findIndex(loadLayout):-1;
  if(beforeLoad&&firstLoad<=0){
   report(firstLoad===0?'The next step loads a layout. Handoff unchanged.':'No pending layout load.');return;
  }
  if(traceSave||skipSave){
   const i=Number((traceSave||skipSave)[1])-1;
   if(!saveLayout(left.steps[i])){report('Choose a pending layout save step.');return;}
   if(traceSave){
    const rows=[];
    for(let j=i-1;j>=0;j--){
     const s=left.steps[j];
     if(s.do==='ask'||saveLayout(s)||s.do==='tool'&&s.k==='picture'&&!s.market&&!s.frame)continue;
     rows.unshift('Step '+(j+1)+' • '+describe(s));
     if(loadLayout(s))break;
    }
    report('Before save '+(i+1)+' • possible chart changes\n'+(rows.join('\n')||'No chart changes queued before this save.'));return;
   }
  }
  const omittedSaves=new Set();
  if(skipSave)omittedSaves.add(Number(skipSave[1])-1);
  if(consolidate||mode==='remove saves from'){
   const byName=new Map();
   left.steps.forEach((s,i)=>{
    if(!saveLayout(s))return;
    if(!consolidate){omittedSaves.add(i);return;}
    if(typeof s.name!=='string'||!s.name.trim())return;
    if(byName.has(s.name))omittedSaves.add(consolidate[1]==='first'?i:byName.get(s.name));
    byName.set(s.name,i);
   });
  }
  if(omittedSaves.size){
   const earliest=Math.min(...omittedSaves);
   if(left.steps.some((s,i)=>i>earliest&&loadLayout(s))){
    report('A later layout load could depend on a save. Say “stop before layout load in chart handoff” to omit the load and following actions.');return;
   }
   if(left.steps.some((s,i)=>omittedSaves.has(i)&&(s.market||s.frame))){
    report('A save also selects a chart. Handoff unchanged.');return;
   }
  }
  const keepZoom=mode==='keep current zoom in',simplify=mode==='simplify switches in';
  const zoomLimit=/^limit zoom runs to (\d+) in$/.exec(mode);
  const switchName=s=>s.do==='sight'&&s.k==='markup'?'market structure':
   s.do==='tool'&&typeof s.k==='string'&&['traps','odds','ghost','mood'].includes(s.k)?s.k:null;
  const zoom=s=>s.do==='sight'&&s.k==='zoom';
  if(mode==='review view changes in'){
   const rows=[];
   left.steps.forEach((s,i)=>{
    const name=switchName(s);
    const label=name?name+(s.on?' on':' off'):zoom(s)?(s.on?'zoom in':'zoom out'):s.do==='sight'&&s.k==='fit'?'fit chart':null;
    if(label)rows.push('Step '+(i+1)+' • '+label+(s.market||s.frame?' • changes chart selection':''));
   });
   report(rows.join('\n')||'No pending view changes.');return;
  }
  const omitView=new Set();
  if(keepZoom||zoomLimit||simplify){
   const cap=zoomLimit&&Number(zoomLimit[1]);
   if(zoomLimit&&(cap<1||cap>8)){report('Choose a zoom limit from 1 to 8.');return;}
   const lastSwitch=new Map();
   let count=0,direction;
   left.steps.forEach((s,i)=>{
    const name=switchName(s);
    if(simplify){
     if(!name||s.market||s.frame||typeof s.on!=='boolean'){lastSwitch.clear();return;}
     if(lastSwitch.has(name))omitView.add(lastSwitch.get(name));
     lastSwitch.set(name,i);return;
    }
    if(keepZoom){
     if(zoom(s)||s.do==='sight'&&s.k==='fit')omitView.add(i);
     return;
    }
    if(!zoom(s)){count=0;return;}
    if(s.market||s.frame||direction!==s.on)count=0;
    direction=s.on;
    if(++count>cap)omitView.add(i);
   });
   if([...omitView].some(i=>left.steps[i].market||left.steps[i].frame)){
    report('A view change also selects a chart. Handoff unchanged.');return;
   }
  }
  const screenshot=s=>s.do==='tool'&&s.k==='picture';
  const skipPictures=mode==='remove screenshots from',beforeOutput=mode==='stop before outputs in';
  const firstOutput=beforeOutput?left.steps.findIndex(s=>screenshot(s)||s.do==='layout'&&s.save):-1;
  if(beforeOutput&&firstOutput<=0){
   report(firstOutput===0?'The next step already saves a layout or takes a screenshot. Handoff unchanged.':'No pending saves or screenshots.');return;
  }
  if(skipPictures&&left.steps.some(s=>screenshot(s)&&(s.market||s.frame))){
   report('A screenshot also selects a chart. Say “stop before outputs in chart handoff” to keep just the earlier steps.');return;
  }
  const reset=mode==='reset edits to',beforeRemoval=mode==='stop before removals in';
  const removal=beforeRemoval?left.steps.findIndex(s=>s.do==='unind'||s.do==='unmark'):-1;
  if(beforeRemoval&&removal<=0){
   report(removal===0?'The next action already removes chart content. Handoff unchanged.':'No removal pending. Handoff unchanged.');
   return;
  }
  const trim=/^stop after step (\d+) in$/.exec(mode);
  const travel=/^(undo|redo) (\d+) edits to$/.exec(mode);
  const undo=mode==='undo edit to'||travel?.[1]==='undo',redo=mode==='redo edit to'||travel?.[1]==='redo';
  const distance=travel?Number(travel[2]):1;
  const restorePart=/^restore step (\d+) from bookmark in$/.exec(mode);
  if(mode==='review omitted steps in'){
   const rows=handoffEdits?.original.flatMap((s,i)=>handoffEdits.ids.includes(i)?[]:['Original '+(i+1)+' • '+describe(s)])||[];
   report(rows.join('\n')||'No steps omitted on this page.');return;
  }
  const revert=/^revert step (\d+) in$/.exec(mode);
  const bookmark=mode==='bookmark edits to',recall=mode==='restore bookmark in';
  if(mode==='inspect changes in'){
   const rows=[];
   handoffEdits?.ids.forEach((id,i)=>{
    const prior=handoffEdits.original[id],next=handoffEdits.actions[id];
    if(prior===next)return;
    if(prior.do==='mark'){
     rows.push('Step '+(i+1)+' • '+markLabel(prior.what)+' → '+markLabel(next.what));return;
    }
    if(prior.do==='replay'){
     const age=s=>Number.isInteger(s.days)?s.days+' days ago':'date unresolved';
     rows.push('Step '+(i+1)+' • replay '+age(prior)+' → '+age(next));return;
    }
    if(!['ind','charts'].includes(prior.do))return;
    const label=prior.do==='ind'?window.AureumPetTasks.studyLabel:panelLabel;
    const summarize=s=>s.list.map(x=>label(x)||'unknown').join(', ');
    rows.push('Step '+(i+1)+' • '+summarize(prior)+' → '+summarize(next));
   });
   report(rows.join('\n')||'No pending panel, marking, replay or indicator changes on this page.');return;
  }
  if(mode==='preview undo in'||mode==='preview bookmark in'){
   const previewMark=mode==='preview bookmark in';
   const prior=previewMark?handoffEdits?.bookmark:handoffEdits?.past.at(-1);
   if(previewMark&&!prior){report('No bookmark for this handoff on this page.');return;}
   if(!prior){report('No handoff edit to undo.');return;}
   const rows=[];
   prior.ids.forEach((id,i)=>{
    const position=handoffEdits.ids.indexOf(id),action=prior.actions[id];
    if(position<0)rows.push('Restore step '+(i+1)+' • '+describe(action));
    else if(action!==handoffEdits.actions[id])rows.push('Revert step '+(i+1)+' • '+describe(action));
    else if(position!==i)rows.push('Move step '+(position+1)+' to '+(i+1));
   });
   handoffEdits.ids.forEach((id,i)=>{if(!prior.ids.includes(id))rows.push('Omit step '+(i+1));});
   report(rows.join('\n')||'No pending changes.');return;
  }
  if(mode==='compare edits to'){
   if(!handoffEdits){report('No edits to compare on this page.');return;}
   const original=handoffEdits.original;
   const omitted=original.flatMap((_,i)=>handoffEdits.ids.includes(i)?[]:[i+1]);
   const reordered=handoffEdits.ids.some((id,i,list)=>i>0&&id<list[i-1]);
   const modified=handoffEdits.ids.filter(id=>handoffEdits.actions[id]!==original[id]).map(id=>id+1);
   report('Original actions: '+original.length+' • remaining: '+left.steps.length+' • omitted original steps: '+(omitted.join(', ')||'none')+(modified.length?' • edited original steps '+modified.join(', '):'')+(reordered?' • original order now '+handoffEdits.ids.map(id=>id+1).join(', '):''));return;
  }
  if(restorePart||panelRead||lead||alternate||keepZoom||zoomLimit||simplify||beforeLoad||skipSave||consolidate||markEdit||omitDrawing||dedupLevels||retime||excludeReplay||beforeOutput||skipPictures||revert||bookmark||recall||studyEdit||panelEdit||skipStudy||protect||skipOne||restoreOne||groupMarkets||dedup||readingEdit||limitReadings||undo||redo||reset||beforeRemoval||trim||mode==='pause'||mode==='remove saves from'||mode==='remove readings from'||mode==='keep charts only in'){
   const edits=handoffEdits||{original:left.steps,ids:left.steps.map((_,i)=>i),past:[],future:[]};
   const past=edits.past.slice(),future=edits.future.slice();
   if((undo&&!past.length)||(redo&&!future.length)){report('No matching handoff edit on this page.');return;}
   if(travel&&(distance<1||distance>(undo?past:future).length)){
    report('Available edits to '+travel[1]+': '+(undo?past:future).length+'. Handoff unchanged.');return;
   }
   if(trim&&(+trim[1]<1||+trim[1]>=left.steps.length)){report('Choose a step before the final action.');return;}
   const counts=new Map();
   const eligible=s=>s.do==='ask'&&readingKind(s)&&typeof s.market==='string'&&s.market.length>0&&(!s.ask.market||s.ask.market===s.market);
   if(limitReadings&&left.steps.some(s=>s.do==='ask'&&!eligible(s))){
    report('Only explicit market readings can be limited. Handoff unchanged.');return;
   }
   if(skipOne&&left.steps[Number(skipOne[1])-1]?.do!=='ask'){
    report('Choose a pending reading step. Chart actions were kept.');return;
   }
   const duplicates=new Set();
   const current={ids:edits.ids,actions:edits.actions||edits.original};
   if(recall&&!edits.bookmark){report('No bookmark for this handoff on this page.');return;}
   let snapshot=recall?edits.bookmark:null;
   if(undo||redo){
    const from=undo?past:future,to=undo?future:past;
    snapshot=current;
    for(let n=0;n<distance;n++){to.push(snapshot);snapshot=from.pop();}
   }
   const actions=reset?edits.original:snapshot?snapshot.actions:current.actions.slice();
   if(restorePart){
    const pos=Number(restorePart[1])-1,id=edits.ids[pos],saved=edits.bookmark;
    if(id===undefined||!saved?.ids.includes(id)){
     report('Choose a pending step also present in the bookmark.');return;
    }
    if(actions[id].do==='charts'&&pos!==edits.ids.length-1){
     report('Later actions may depend on these panels. Handoff unchanged.');return;
    }
    actions[id]=saved.actions[id];
   }
   if(revert){
    const id=edits.ids[Number(revert[1])-1];
    if(id===undefined||actions[id]===edits.original[id]){
     report('Choose an edited panel, marking, replay or indicator step.');return;
    }
    actions[id]=edits.original[id];
   }
   if(markEdit||retime||studyEdit||panelEdit){
    const id=edits.ids[editIndex],original=edits.original[id];
    const same=markEdit||retime?JSON.stringify(original)===JSON.stringify(updatedStep):JSON.stringify(original.list)===JSON.stringify(updatedStep.list);
    actions[id]=same?original:updatedStep;
   }
   const ids=reset?edits.original.map((_,i)=>i):snapshot?snapshot.ids:edits.ids.filter((id,i)=>{
    const s=edits.original[id];
    if(panelRead&&i>=readingBlock.start&&i<readingBlock.end){
     if(panelRead[1]==='keep panel markets')return !readingBlock.outside.includes(i);
     if(panelRead[1]==='keep shared readings')return !readingBlock.outside.includes(i)&&readingBlock.shared.includes(readingBlock.tags.get(i));
    }
    if(omitDrawing)return i!==Number(omitDrawing[1])-1;
    if(dedupLevels){
     if(s.do!=='level'||s.fromAlert||!Number.isFinite(s.price)||s.price<=0){duplicates.clear();return true;}
     if(s.market||s.frame)duplicates.clear();
     if(duplicates.has(s.price))return false;
     duplicates.add(s.price);return true;
    }
    if(excludeReplay)return s.do!=='ask'||!replaySteps.has(i);
    if(skipStudy)return i!==Number(skipStudy[1])-1;
    if(protect)return s.do!=='unind';
    if(skipOne)return i!==Number(skipOne[1])-1;
    if(dedup){
     if(!eligible(s)){duplicates.clear();return true;}
     const key=JSON.stringify(s);
     if(duplicates.has(key))return false;
     duplicates.add(key);return true;
    }
    if(readingEdit?.[1]==='skip')return s.do!=='ask'||readingKind(s)!==readingEdit[2];
    if(limitReadings){
     if(s.do!=='ask'){counts.clear();return true;}
     const n=(counts.get(s.market)||0)+1;
     counts.set(s.market,n);return n<=Number(limitReadings[1]);
    }
    if(beforeOutput)return i<firstOutput;
    if(skipPictures)return !screenshot(s);
    if(beforeRemoval)return i<removal;
    if(trim)return i<Number(trim[1]);
    if(omitView.size)return !omitView.has(i);
    if(beforeLoad)return i<firstLoad;
    if(omittedSaves.size)return !omittedSaves.has(i);
    if(mode==='remove readings from')return s.do!=='ask';
    if(mode==='keep charts only in')return s.do==='chart'||s.do==='charts';
    return true;
   });
   if(restoreOne){
    const id=Number(restoreOne[1])-1;
    if(edits.original[id]?.do!=='ask'||ids.includes(id)){
     report('Choose an omitted original reading step from this page.');return;
    }
    if(edits.original.slice(0,id).some((s,i)=>s.do!=='ask'&&(!ids.includes(i)||actions[i]!==s))){
     report('Earlier chart steps are missing or edited. Reset handoff edits to restore the original context.');return;
    }
    const next=ids.findIndex(i=>i>id);
    ids.splice(next<0?ids.length:next,0,id);
   }
   if(panelRead?.[1]==='order readings by panels'){
    const {start,end,markets}=readingBlock;
    const rank=id=>{const i=markets.indexOf(actions[id].market);return i<0?markets.length:i;};
    ids.splice(start,end-start,...ids.slice(start,end).sort((a,b)=>rank(a)-rank(b)));
   }
   if(lead||alternate||groupMarkets||readingEdit?.[1]==='prioritize'){
    const priority=id=>Number(readingKind(edits.original[id])===readingEdit[2]);
    for(let i=0;i<ids.length;){
     if(!eligible(edits.original[ids[i]])){i++;continue;}
     let end=i+1;
     while(end<ids.length&&eligible(edits.original[ids[end]]))end++;
     const sorted=ids.slice(i,end);
     if(alternate){
      const groups=new Map();
      for(const id of sorted){
       const k=edits.original[id].market;
       if(!groups.has(k))groups.set(k,[]);
       groups.get(k).push(id);
      }
      sorted.length=0;
      for(let round=0;sorted.length<end-i;round++)for(const group of groups.values())if(round<group.length)sorted.push(group[round]);
     }else if(lead){
      const preferred=id=>Number(edits.original[id].market===firstMarket);
      sorted.sort((a,b)=>preferred(b)-preferred(a));
     }else if(groupMarkets){
      const market=id=>edits.original[id].market;
      const order=[...new Set(sorted.map(market))];
      sorted.sort((a,b)=>order.indexOf(market(a))-order.indexOf(market(b)));
     }else sorted.sort((a,b)=>priority(b)-priority(a));
     ids.splice(i,end-i,...sorted);
     i=end;
    }
   }
   const steps=ids.map(id=>actions[id]);
   if(!steps.length){report('This would leave no actions. Say “cancel chart handoff” to discard it.');return;}
   if(!travel&&!bookmark&&mode!=='pause'&&ids.length===edits.ids.length&&ids.every((id,i)=>id===edits.ids[i]&&actions[id]===current.actions[id])){report('No matching change. The chart handoff is unchanged.');return;}
   if(mode==='keep charts only in'&&left.steps.some(s=>s.do==='layout'&&!s.save||s.do==='replay'||s.do!=='chart'&&s.do!=='charts'&&s.do!=='ask'&&(s.market||s.frame))){
    report('The chart depends on another action. Request an explicit chart setup instead.');return;
   }
   const updated=JSON.stringify({...left,steps,paused:true,said:undefined});
   try{
    if(sessionStorage.getItem(carryKey)!==raw){report('Handoff changed. Review it again.');return;}
    sessionStorage.setItem(carryKey,updated);
    if(sessionStorage.getItem(carryKey)!==updated)throw Error();
   }catch{report('Could not verify the paused handoff. Check it before reloading.');return;}
   if(!undo&&!redo&&!bookmark&&mode!=='pause'){
    past.push(current);if(past.length>10)past.shift();
    future.length=0;
   }
   handoffEdits={...edits,raw:updated,ids,actions,past,future,bookmark:bookmark?current:edits.bookmark};
   if(bookmark){report('Paused and bookmarked on this page until the original deadline. Say “restore bookmark in chart handoff” to return to this version.');return;}
   const affected=[];
   if(markEdit||retime||studyEdit||revert||restorePart){
    const start=markEdit||retime||studyEdit?editIndex:Number((revert||restorePart)[1])-1;
    for(let i=start+1;i<steps.length;i++){
     const step=steps[i];
     if(step.do==='layout'&&!step.save)break;
     if(step.do==='layout'&&step.save)affected.push('save at step '+(i+1));
     if(screenshot(step))affected.push('screenshot at step '+(i+1));
    }
   }
   const impact=affected.length?' This edit may affect the '+affected.join(' and ')+'. Say “stop before outputs in chart handoff” to keep only earlier steps.':'';
   report('Chart handoff paused with '+steps.length+' actions.'+impact+' Original deadline unchanged. Say “resume chart handoff” when ready.');return;
  }
  if(mode==='review'){
   const actions=left.steps.map(describe);
   const target=left.target&&window.AureumPetTasks.handoffTarget(left.target);
   report((target?'Target '+target.label+' • ':'')+actions.length+' pending • '+actions.join(' → ')+' • '+Math.ceil((deadline-Date.now())/1000)+'s left. Say “resume chart handoff” or “cancel chart handoff”.');return;
  }
  if(busy)return;
  for(let i=0;i<100&&!onDesk()&&fresh()&&generation===handoffGeneration&&!disposed&&identityReady&&!busy;i++)
   await new Promise(ok=>setTimeout(ok,100));
  if(disposed||!identityReady||generation!==handoffGeneration||busy)return;
  if(!fresh()){take();report('Chart handoff expired while loading. Request a fresh setup.');return;}
  if(!onDesk()){report('X Charts is still loading. Say “resume chart handoff” when ready.');return;}
  const reason=interruption();
  if(reason){report(reason+' Say “resume chart handoff” when ready.');return;}
  if(typeof context==='function'&&context(false)?.ready===false){
   report('The chart is still loading. Your handoff is saved. Say “resume chart handoff” when ready.');return;
  }
  const invalid=invalidGroup();
  if(invalid>=0){report(groupProblem(invalid));return;}
  if(mismatch>=0){report(readingProblem);return;}
  if(badDrawing>=0){report(drawingProblem+' Nothing applied.');return;}
  const issue=actionIssue();
  if(issue){report(issue);return;}
  if(mode==='auto'){
   const warnings=[],saves=new Map();
   left.steps.forEach((s,i)=>{
    if(s.do==='ask'&&replaySteps.has(i))warnings.push('Reading at step '+(i+1)+' may use current data during replay.');
    if(s.do==='unmark'||s.do==='unind'&&s.list===null)
     warnings.push('Step '+(i+1)+' would clear '+(s.do==='unmark'?'chart marks':'all indicators')+'.');
    if(s.do==='layout'&&s.save&&typeof s.name==='string'&&s.name.trim()){
     const key=s.name.trim().toLowerCase();
     if(saves.has(key))warnings.push('Step '+(i+1)+' may overwrite the layout saved at step '+saves.get(key)+'.');
     saves.set(key,i+1);
    }
   });
   if(warnings.length){
    const hint=left.steps.some((s,i)=>s.do==='ask'&&replaySteps.has(i))?' To omit those readings, say “exclude readings during replay in chart handoff”.':'';
    report(warnings.join(' ')+' Nothing applied.'+hint+' Say “resume chart handoff” to proceed or “cancel chart handoff” to discard.');return;
   }
  }
  const target=left.target&&window.AureumPetTasks.handoffTarget(left.target,context(false));
  if(left.target&&!target){report('Invalid chart target. Request a fresh setup.');return;}
  if(mode==='restore target for'&&!target){report('No explicit original chart to restore.');return;}
  if(target&&!target.matches&&mode!=='restore target for'){
   report('Cannot confirm '+target.label+'. Say “restore target for chart handoff” to select it and continue.');return;
  }
  if(mode==='restore target for')left.steps.unshift(target.step);
  if(typeof window!=='undefined'){
   if(!window.AureumPetTasks?.guardHandoff){report('Reload X Charts to verify pending steps.');return;}
   let expected=left.target,panels=null,comparison=null,activeIndex=null,implicit=null;
   window.AureumPetTasks.guardHandoff(left.steps,(i,phase='before')=>{
    if(disposed||!identityReady||generation!==handoffGeneration||!onDesk())return 'Chart session changed. Remaining actions stopped.';
    if(!fresh())return 'Chart handoff expired. Remaining actions stopped.';
    try{
     if(sessionStorage.getItem(carryKey)!==null)return 'A new chart handoff arrived. Remaining actions stopped.';
    }catch{return 'Cannot verify the pending chart session. Remaining actions stopped.';}
    const blocked=interruption();
    if(blocked)return blocked+' Remaining actions stopped.';
    const s=left.steps[i],restoring=i===0&&mode==='restore target for',shown=context(false)||{};
    if(shown.ready===false)return 'Chart still loading. Remaining actions stopped.';
    if(s.do==='level'&&s.continuation){
     const api=window.AureumPetTasks,market=s.continuation.market||api.handoffMarket(shown);
     if(!market||!api.handoffTarget({market,frame:s.continuation.frame},shown)?.matches)
      return 'The next price line belongs to a different or unverified chart. Remaining actions stopped.';
    }
    if(implicit){
     const {market,frame,layout,activeChart}=implicit;
     if(market&&window.AureumPetTasks.handoffMarket(shown)!==market||frame&&shown.frame!==frame||
        layout&&shown.layout!==layout||activeChart&&shown.activeChart!==activeChart)
      return 'The active chart changed during this setup. Remaining actions stopped.';
    }
    if(panels&&shown.layout!==panels)return 'Unexpected or unavailable chart panel count. Remaining actions stopped.';
    if(comparison){
     const index=shown.activeChart;
     if(!Number.isInteger(index)||index<1||index>panels)return 'Cannot verify the active panel. Remaining actions stopped.';
     if(activeIndex!==null&&index!==activeIndex)return 'Active panel changed. Remaining actions stopped.';
     activeIndex=index;
     const requested=comparison[index-1];
     if(requested.k&&!window.AureumPetTasks.handoffTarget({market:requested.k,frame:requested.tf},shown)?.matches)
      return 'The active panel does not match the requested chart. Remaining actions stopped.';
    }
    if(expected&&!(restoring&&phase==='before')){
     const active=window.AureumPetTasks.handoffTarget(expected,shown);
     if(!active?.matches)return 'Could not confirm '+(active?.label||'the chart target')+'. Remaining actions stopped.';
    }
    if(phase!=='before')return;
    const switching=s.do==='charts'||s.do==='chart'||s.do==='layout'&&!s.save||s.do!=='ask'&&(s.market||s.frame);
    if(switching)implicit=null;
    else if(!implicit&&!comparison){
     implicit={market:window.AureumPetTasks.handoffMarket(shown),frame:shown.frame,layout:shown.layout,activeChart:shown.activeChart};
    }
    if(s.do==='ask')return;
    if(s.do==='charts'){
     if(s.list.some(item=>!item.k)){
      const current=window.AureumPetTasks.handoffMarket(shown);
      if(!current)return 'Cannot identify the market for these intervals. Choose a market first.';
      s.list=s.list.map(item=>item.k?item:{...item,k:current});
     }
     panels=s.list.length;comparison=panels>1?s.list:null;activeIndex=null;
     expected=panels===1&&s.list[0].k?{market:s.list[0].k,frame:s.list[0].tf}:null;
    }else if(s.do==='layout'&&!s.save){expected=null;panels=null;comparison=null;activeIndex=null;}
    else if(s.market||s.frame){
     const market=s.market||expected?.market||window.AureumPetTasks.handoffMarket(shown);
     if(!market)return 'Cannot identify the market for this interval. Choose a market first.';
     expected={market,frame:s.frame||null};panels=null;comparison=null;activeIndex=null;
    }

   });
  }
  if(!take()){report('Chart handoff changed or could not be cleared. Nothing applied.');return;}
  toggle(true);vault?.showChat();clearRecovery();working(true);status.textContent='Carrying on…';await doSteps(left.steps);
 }
 // the planner could not be reached: say what still works here, never a dead end
 function offerHelp(failed,q){
  // something personal, or nothing about the desk, gets fixed words and no trading offers (assets/saturn-talk.js)
  if(q&&window.AureumSaturnTalk?.unread(q)){if(!failed){message('user',q,false);message('assistant',window.AureumSaturnTalk.fallback(q),false);input.value='';}return;}
  if(!window.AureumPetDesk)return;
  const line='I didn’t catch that one, and the free-form helper is not reachable just now. I can still answer these:';
  if(!failed&&!log.lastElementChild?.textContent.includes(line))message('assistant',line,false);
  offer(window.AureumPetDesk.next(seen()&&{market:seen().market}));
 }
 // Page checkpoints live only in this conversation. Never re-plan a partial request.
 let pageRun=null,pageGeneration=0;
 let activeStop=null;
 function stopActive(){
  if(activeStop){
   if(activeStop.requested)return true;
   if(!activeStop.interrupt()){
    status.textContent='Waiting for the current action to finish.';
    return false;
   }
   activeStop.requested=true;
   if(typeof stop!=='undefined')stop.textContent='Stopping…';
   status.textContent='Stopping. Waiting for the current result.';
   return true;
  }
  if(planning){planning.abort();return true;}
  return false;
 }
 // Read-only requests can release chat immediately. A late resolution
 // never re-enters the caller and cannot overwrite a newer reply.
 async function interruptibleRead(task,ms,cancel){
  let finish,timer;
  const pending=new Promise(resolve=>{finish=resolve;});
  const end=reason=>{
   finish({reason});
   try{cancel?.();}catch{}
   return true;
  };
  try{
   timer=setTimeout(()=>end('timeout'),ms);
   return await stoppable(()=>Promise.race([Promise.resolve(task).then(value=>({value})),pending]),()=>end('stop'),'Stop reading');
  }finally{clearTimeout(timer);}
 }
 async function stoppable(run,interrupt,label='Stop'){
  const handle={interrupt,requested:false};
  activeStop=handle;
  if(typeof stop!=='undefined'){stop.textContent=label;stop.hidden=false;}
  try{return await run();}
  finally{
   if(activeStop===handle){
    activeStop=null;
    if(typeof stop!=='undefined'){stop.hidden=true;stop.textContent='Stop planning';}
   }
  }
 }
 function runChartTask(task,owner){
  if(typeof message==='function')message.delivery?.stage('Chart processing');
  return stoppable(()=>task.run(),()=>!!(owner?.interrupt?.(petWorld)||
   owner!==window.AureumSaturnPlanner&&window.AureumSaturnPlanner?.interrupt?.(petWorld)||window.AureumSaturnMtf?.interrupt?.(petWorld)));
 }
 const retryPage=element('button','ac-restore'),cancelPage=element('button','ac-restore','Cancel remaining');
 retryPage.type=cancelPage.type='button';
 feedback.append(retryPage,cancelPage);
 function showPageControls(show){
  retryPage.hidden=cancelPage.hidden=!show;
  if(!feedback.style)return;
  // Keep the controls reachable on narrow charts and during a live call.
  if(show){
   feedback.style.setProperty('display','flex','important');
   feedback.style.flexWrap='wrap';
   status.style.flex='1 1 100%';
   status.style.minWidth='0';
  }else{
   feedback.style.removeProperty('display');
   feedback.style.removeProperty('flex-wrap');
   status.style.removeProperty('flex');
   status.style.removeProperty('min-width');
  }
 }
 function clearPageRun(){
  pageRun?.releaseNavigation?.();
  pageGeneration++;pageRun=null;
  showPageControls(false);
 }
 clearPageRun();
 function pageTarget(selection=context(false)){
  // Live prices and readiness may change while a control is loading.
  const {page,market,frame,section,layout,activeChart,indicators}=selection;
  return JSON.stringify([page,market,frame,section,layout,activeChart,indicators]);
 }
 function pageNotice(text){
  lastTask=text;
  message('assistant',text,false);
  status.textContent=text;
 }
 function currentPageRun(job){
  if(pageRun!==job||disposed||!identityReady)return false;
  if(job.url!==location.href||job.adapter!==window.AureumPageCompanion||localOnly.checked){
   clearPageRun();
   pageNotice('Page or mode changed. Remaining steps cancelled.');
   return false;
  }
  return true;
 }
 function allowedDestination(a){return destinations.has(a.route)&&linkAllows(a.route);}
 async function startPageRun(actions){
  clearPageRun();
  if(actions.some((a,i)=>!a||typeof a.type!=='string'||!a.type.trim()||
    (a.type==='page'&&(i!==actions.length-1||!allowedDestination(a))))){
   pageNotice('Plan stopped before step 1. Check the actions and put one available destination last.');
   moods?.outcome('error');return;
  }
  if(typeof window.AureumPageCompanion?.execute!=='function'){
   pageNotice('Page controls are unavailable. No steps applied. Try again after the page loads.');return;
  }
  pageRun={actions,index:0,url:location.href,adapter:window.AureumPageCompanion};
  await advancePageRun(pageRun);
 }
 async function advancePageRun(job,one=false,through=null){
  job.attempt={};
  job.stopRequested=false;
  job.stopAfter=one?job.index+1:through;
  job.range=null;
  job.paused=null;
  job.reason=null;
  return stoppable(()=>runPageSteps(job),()=>{
   if(pageRun!==job)return false;
   job.stopRequested=true;
   job.releaseNavigation?.();
   return true;
  },'Pause');
 }
 function pausePageRun(job){
  if((!job.stopRequested&&job.index!==job.stopAfter)||job.index>=job.actions.length)return false;
  job.target=pageTarget();job.paused=Date.now();
  retryPage.textContent='Resume step '+(job.index+1);
  showPageControls(true);
  pageNotice('Paused after '+job.index+' of '+job.actions.length+' steps. Next is '+pageActionName(job.actions[job.index])+'. Resume within 5 minutes or cancel the rest. Say “show remaining page steps” or “run the next page step”.'+
    (job.actions.length-job.index>1?' You can also say “preview the next two page steps”.':''));
  return true;
 }
 async function runPageSteps(job){
  const total=job.actions.length;
  while(job.index<total&&currentPageRun(job)){
   if(pausePageRun(job))return;
   const a=job.actions[job.index],step='Step '+(job.index+1)+' of '+total;
   const before=pageTarget();
   const label=a.type.slice(0,60);
   status.textContent=step+' - '+label;
   let result,uncertain=false;
   try{
    if(a.type==='page'){
     if(allowedDestination(a)){
      const target=pageTarget();
      // Let persistence finish independently if the user pauses. A late
      // flush can never start navigation after this checkpoint is retired.
      const pause=new Promise(resolve=>{job.releaseNavigation=resolve;});
      try{await Promise.race([vault?.flush(),pause]);}
      finally{delete job.releaseNavigation;}
      if(!currentPageRun(job))return;
      if(target!==pageTarget()){
       clearPageRun();pageNotice('Page selection changed. I stopped before opening the destination.');return;
      }
      if(pausePageRun(job))return;
      if(allowedDestination(a)){
       location.assign(a.route);
       clearPageRun();
       pageNotice(step+' - Opening '+a.route+'.');return;
      }
     }
    }else{
     // An adapter may modify its argument before returning a failure.
     result=await job.adapter?.execute(structuredClone(a));
    }
   }catch{uncertain=true;}
   if(!currentPageRun(job))return;
   const unavailable=a.type==='chartResearchReport'&&typeof result==='string'&&
    /: no (?:candles are loaded yet|matching completed chart backtest)\./i.test(result);
   // A successful control may deliberately select another panel. A report or
   // an unconfirmed action cannot establish that as the intended retry target.
   if((a.type==='chartResearchReport'||typeof result!=='string'||!result.trim())&&before!==pageTarget()){
    clearPageRun();
    pageNotice(step+' stopped. The page selection changed during this step. Check the original page before making another request.');return;
   }
   if(unavailable||typeof result!=='string'||!result.trim()){
    job.target=pageTarget();job.paused=Date.now();
    job.reason=unavailable?'data':uncertain?'error':'unconfirmed';
    retryPage.textContent='Retry step '+(job.index+1);
    showPageControls(true);
    pageNotice(step+' ('+label+') paused. '+job.index+' completed, '+(total-job.index-1)+' waiting. '+
     (unavailable?result:uncertain?'The action may have taken effect. Check the page and retry only if it did not.':'No confirmation from this page. Check the control before retrying.')+
     ' Retry within 5 minutes or cancel the remaining steps. Say “show page progress” to review the plan.');
    moods?.outcome('error');return;
   }
   job.index++;
   lastTask=step+' - '+result;
   message('assistant',lastTask);context();
   if(job.index<total&&!job.stopRequested&&typeof document!=='undefined'){
    // Let a click or spoken interruption arrive even for synchronous adapters.
    const target=pageTarget();
    if(typeof globalThis.scheduler?.yield==='function')await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    if(!currentPageRun(job))return;
    if(target!==pageTarget()){
     clearPageRun();pageNotice('Page selection changed between steps. Completed steps were kept.');return;
    }
   }
  }
  if(!currentPageRun(job))return;
  clearPageRun();
  status.textContent='Completed all '+total+' steps.';
  moods?.outcome('success');
 }
 cancelPage.onclick=()=>{
  if(busy||cancelPage.hidden||!pageRun)return;
  const uncertain=['error','unconfirmed'].includes(pageRun.reason);
  clearPageRun();pageNotice('Remaining steps cancelled. Completed steps were kept.'+
   (uncertain?' The last attempted step is unconfirmed. Check the page for changes.':''));
 };
 function validPagePause(job){
  if(busy||retryPage.hidden||!job||job.paused==null||!currentPageRun(job))return false;
  const age=Date.now()-job.paused;
  if(age<0||age>=300000||job.target!==pageTarget()){
   clearPageRun();pageNotice('Checkpoint expired or page selection changed. Request the remaining steps again.');return false;
  }
  return true;
 }
 async function resumePageRun(job,one=false,through=null){
  if(!validPagePause(job))return;
  if(through!==null&&(!Number.isSafeInteger(through)||through<=job.index||through>job.actions.length||job.reason))return;
  showPageControls(false);
  working(true);
  try{await advancePageRun(job,one,through);}
  finally{working(false);}
 }
 retryPage.onclick=()=>resumePageRun(pageRun,true);
 function pageActionName(a){
  // Use a bounded description. Never repeat submitted prompts or note contents.
  if(a.type==='layout'&&Number.isInteger(a.count)&&a.count>=1&&a.count<=4)
   return 'change the layout to '+a.count+' panel'+(a.count===1?'':'s');
  if(a.type==='generateCode'&&['pine','python'].includes(a.language)&&['strategy','indicator'].includes(a.kind))
   return 'generate '+(a.language==='pine'?'Pine':'Python')+' '+a.kind+' code';
  if(a.type==='replay'&&Number.isSafeInteger(a.trade)&&a.trade>0)return 'open replay for trade '+a.trade;
  if(a.type==='page'&&allowedDestination(a))return 'open '+a.route;
  const names={configure:'configure the chart',navigate:'switch views',openTool:'open a tool',layout:'change the layout',
   generateCode:'generate code',astraeaRunReport:'read the run report',researchSuite:'open research',
   diagnose:'review the editor',replay:'open replay',note:'save a note',page:'open another page',
   chartResearchReport:a.topic==='backtest'?'review the chart backtest':'review candle coverage'};
  return Object.hasOwn(names,a.type)?names[a.type]:a.type.replace(/([a-z])([A-Z])/g,'$1 $2').slice(0,60).toLowerCase();
 }
 function pageRangeRequest(q,numbers){
  const text=q.replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,s=>String(numbers.indexOf(s)+1));
  const command=/^(preview|show|run|resume|continue|what happens if i run|what would happen if i ran|can you run) (.+)$/.exec(text);
  if(!command)return null;
  const preview=!['run','resume','continue'].includes(command[1]);
  const target=command[2].replace(/^only /,'').replace(/ only$/,'');
  if(/^(?:that|the previewed) page range$/.test(target))return {preview,prior:true};
  const count=/^(?:the )?next (\d{1,2}) page (?:steps|actions)$/.exec(target);
  if(count)return {preview,count:+count[1]};
  const span=/^page (?:steps|actions) (\d{1,2}) (?:through|to|thru|-) (\d{1,2})$/.exec(target);
  if(span)return {preview,start:+span[1],end:+span[2]};
  const limit=/^(?:the page plan )?(?:through|up to and including|until before|up to but not including|to just before|before) page step (\d{1,2})$/.exec(target);
  if(limit)return {preview,end:+limit[1]-Number(/before|not including/.test(target)),boundary:+limit[1]};
  const stop=/^(?:the page plan )?(?:and )?(?:(?:pause|stop) )?before (saving (?:a |the )?note|leaving (?:this |the )?page|generating code|changing the layout|opening replay)$/.exec(target);
  if(stop)return {preview,before:({saving:'note',leaving:'page',generating:'generateCode',changing:'layout',opening:'replay'})[stop[1].split(' ')[0]]};
  return null;
 }
 function pagePauseTurn(raw){
  const job=pageRun;
  if(!job||job.paused==null||busy||retryPage.hidden||raw.length>160||/[\r\n]/.test(raw))return null;
  const numbers=['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const q=raw.toLowerCase().trim().replace(/’/g,"'").replace(/\s+/g,' ').replace(/^please /,'').replace(/[.?!？]+$/,'')
   .replace(/\bpage (step|action) (?:number )?([a-z]+|\d+)\b/,(all,unit,n)=>numbers.includes(n)?
    'page '+unit+' '+(numbers.indexOf(n)+1):/^\d+$/.test(n)?'page '+unit+' '+n:all);
  const review=/^(?:show|list|read)(?: me)? (?:the |my )?(?:(completed|remaining|pending) )?page (?:steps|actions|progress|plan)$/.exec(q);
  const range=pageRangeRequest(q,numbers),priorRange=job.range;
  const why=/^(?:why did (?:you|the page plan) (?:stop|pause)|what happened|what(?:'s| is) (?:left|next)|where did we stop|how much time (?:is left|do i have)|can (?:i|we|you) (?:continue|resume)(?: the page plan)?)$/.test(q);
  const detail=/^(?:explain|show|what is) page (?:step|action) #?(\d{1,2})$/.exec(q)||
   (/^(?:what (?:would|will) (?:the )?next page (?:step|action) do|(?:explain|preview|show) (?:the )?next page (?:step|action))$/.test(q)?[q,job.index+1]:null);
  const cancel=/^(?:cancel|discard) (?:the )?(?:remaining page (?:steps|actions)|page plan|rest)$/.test(q)||q==='cancel';
  const consequences=/^what (?:happens|will happen|would happen) if (?:i|we) (?:cancel|stop)(?: (?:the )?(?:page plan|rest))?$/.test(q);
  const one=/^(?:do|run|resume|continue with) (?:just |only )?(?:the )?next page (?:step|action)(?: only)?$/.test(q);
  const all=/^(?:resume|continue|finish) (?:the )?(?:page plan|remaining page (?:steps|actions))$/.test(q);
  const retry=/^retry (?:only )?page step #?(\d{1,2})(?: only)?$/.exec(q);
  const vague=/^(?:resume|continue|retry|try again|next step|keep going|do it|continue all)$/.test(q);
  const unclear=/^(?:retry|resume|continue|run|finish|cancel|discard) (?:the |only |just )*(?:next |remaining )?page (?:plan|steps?|actions?)\b/.test(q);
  if(!range&&!review&&!why&&!detail&&!cancel&&!one&&!all&&!retry&&!vague&&!consequences&&!unclear)return null;
  const paused=job.paused,index=job.index,attempt=job.attempt;
  return async()=>{
   if(job!==pageRun||job.attempt!==attempt||job.paused!==paused||job.index!==index||!validPagePause(job))return;
   const n=index+1,total=job.actions.length;
   const reason=job.reason==='data'?'The report needs chart data.':job.reason?
    'Step '+n+' is unconfirmed and may have taken effect. Check the page first.':'Paused before step '+n+'.';
   const hint=job.reason?'If needed, say “retry page step '+n+'” for that step alone.':
    'Say “run the next page step” or “resume the page plan”.';
   const question=/[?？]/.test(raw);
   if(range){
    if(priorRange!==job.range){pageNotice('The selected range changed. Preview it again. Nothing ran.');return;}
    if(range.prior&&!priorRange){pageNotice('Preview a page range first. Nothing ran.');return;}
    job.range=null;
    const start=range.prior?priorRange.start:range.start??n;
    let end=range.prior?priorRange.end:range.end??(index+range.count);
    if(range.before){
     end=job.actions.findIndex((a,i)=>i>=index&&a.type===range.before);
     if(end<0){pageNotice('That action is absent from the remaining plan. Nothing ran.');return;}
     if(end===index){pageNotice('Already paused before '+pageActionName(job.actions[index])+'. Nothing ran.');return;}
    }
    if(start<1||start>end||end>total||range.boundary>total||!Number.isInteger(end)){
     pageNotice('Choose a forward range within page steps 1 to '+total+'. The next step is '+n+'. Nothing ran.');return;
    }
    const preview=range.preview||question;
    const blocked=job.reason?reason+' '+hint:start!==n?
     (start<n?'I won’t repeat confirmed steps.':'I won’t skip intervening steps.')+' Start at page step '+n+'.':'';
    if(!preview){
     if(blocked){pageNotice(blocked+' Nothing ran.');return;}
     await resumePageRun(job,false,end);return;
    }
    const lines=['Page steps '+start+' through '+end+' • preview only.'];
    for(let i=start-1;i<end;i++){
     const a=job.actions[i];
     const state=i<index?'Confirmed':i===index&&job.reason?(job.reason==='data'?'Needs data':'Unconfirmed'):'Pending';
     lines.push((i+1)+'. '+state+' — '+pageActionName(a)+(a.type==='page'?' (leaves this page)':a.type==='note'?' (saves a note)':''));
    }
    if(blocked)lines.push(blocked);
    else{
     job.range={start,end};
     lines.push(end===total?'This reaches the end of the plan.':'I would pause before step '+(end+1)+' — '+pageActionName(job.actions[end])+'.');
     lines.push('Say “run that page range” to proceed.');
    }
    pageNotice(lines.join('\n'));return;
   }
   if(consequences){
    pageNotice(reason+' Cancelling would discard the remaining instructions and leave completed changes in place. Nothing changed.');return;
   }
   if(cancel||one||all||retry||vague||unclear){
    if(question||vague||!(cancel||one||all||retry)){pageNotice(reason+' '+hint+' Say “cancel the page plan” to stop here.');return;}
    if(cancel){cancelPage.onclick();return;}
    if(retry&&(!job.reason||Number(retry[1])!==n)||!retry&&job.reason){
     pageNotice(reason+' '+hint+' Nothing ran.');return;
    }
    await resumePageRun(job,!all);return;
   }
   if(detail&&(!Number(detail[1])||Number(detail[1])>total)){pageNotice('Choose a page step from 1 to '+total+'.');return;}
   const lines=[index+' of '+total+' page steps confirmed. '+reason];
   const filter=review?.[1];
   job.actions.forEach((a,i)=>{
    if(detail&&i+1!==Number(detail[1])||filter&&(filter==='completed')!==(i<index))return;
    lines.push((i+1)+'. '+(i<index?'Confirmed':i>index?'Waiting':job.reason==='data'?'Needs data':job.reason?'Unconfirmed':'Next')+' — '+pageActionName(a));
   });
   if(detail){
    const action=job.actions[Number(detail[1])-1];
    if(action.type==='page')lines.push(allowedDestination(action)?'This leaves the current page.':'That destination is no longer available.');
    else if(['chartResearchReport','astraeaRunReport'].includes(action.type))lines.push('This reads a report without starting a new backtest.');
    else if(action.type==='generateCode')lines.push('The coding prompt stays out of this summary.');
   }
   const seconds=Math.max(0,Math.ceil((paused+300000-Date.now())/1000));
   lines.push('Time left '+Math.floor(seconds/60)+'m '+seconds%60+'s. '+hint);
   pageNotice(lines.join('\n'));
  };
 }
 // Only the chart driver changes the view. The palette buttons use the same commands as chat.
 function appearanceButtons(list){
  const row=log.lastElementChild;
  if(!row || row.dataset.role!=='assistant')return;
  const controls=element('div','ac-shortcuts');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',list?'Chart colours':'Chart colour actions');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const add=(name,command,preset)=>{
   const button=element('button','',name);
   button.type='button';
   button.style.cssText='min-width:0;justify-content:center;padding:6px;min-height:32px;font-size:12px';
   if(preset){
    button.dataset.chartPreset=preset.id;
    const swatch=element('i');
    swatch.setAttribute('aria-hidden','true');
    const {bg,up,dn}=preset.col;
    swatch.style.cssText='display:inline-flex;flex:none;align-items:center;justify-content:center;gap:2px;width:23px;height:18px;border-radius:4px;box-shadow:inset 0 0 0 1px #8886';
    swatch.style.backgroundColor=bg||'var(--au-surface,transparent)';
    for(const [colour,y] of [[up||'var(--au-gain,#26a69a)',2],[dn||'var(--au-loss,#ef5350)',-2]]){
     const candle=element('i');
     candle.style.cssText='width:5px;height:8px;border-radius:1px;transform:translateY('+y+'px)';
     candle.style.backgroundColor=colour;swatch.append(candle);
    }
    button.prepend(swatch);
   }
   button.onclick=()=>{
    if(disposed||!identityReady||busy||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    ask(command);
   };
   controls.append(button);
  };
  if(list){
   for(const preset of window.CPC?.PRESETS||[])add(preset.name,'use the '+preset.id+' chart preset',preset);
   add('Show grid','show grid lines');add('Hide grid','hide grid lines');
   add('Undo colours','undo chart colours');add('Reset colours','reset chart colours');
  }else{
   add('Undo colours','undo chart colours');add('All colours','list chart themes');
  }
  row.append(controls);scrollLatest();
 }
 // Never send saved names back through the language parser. A label may itself look like a command.
 // Use the chart driver's revision and row index rather than interpreting an indicator label as a command.
 async function chartMarksTurn(q,command,page=0){
  const driver=window.AureumPageCompanion?.pet;
  log.querySelector('[data-marks-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  const request=log.lastElementChild;
  let result,local=[],notice='';
  working(true);
  try{
   if(command.action==='local'){
    const removed=await command.remove();
    notice=removed?.text||'Check the drawing on your chart.';
    command={action:'status'};
   }
   const read=await interruptibleRead(driver?.chartMarks?.(command),3500);
   if(read.reason==='stop')return;
   result=read.value;
   if(result?.ok&&typeof petWorld!=='undefined')local=window.AureumPetTasks?.chartLocalMarks?.(petWorld)||[];
  }catch{}
  finally{if(!disposed&&identityReady)working(false);}
  if(disposed||!identityReady||!request?.isConnected||request!==log.lastElementChild||driver!==window.AureumPageCompanion?.pet)return;
  message('assistant',[notice,result?.summary||'I couldn’t verify the saved marks. Refresh to check the chart.',local.length?local.length+' session drawing'+(local.length===1?'':'s')+'.':''].filter(Boolean).join(' '),false,false,true,false,null,'Check the drawing details on screen.',{private:true});
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant')return;
  const saved=result?.ok&&result.revision&&Array.isArray(result.items)?result.items:[];
  const entries=[...saved.map(item=>({item})),...local.map(item=>({item,temporary:true}))];
  const controls=element('div','ac-shortcuts');
  controls.dataset.marksButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Saturn drawings');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const render=offset=>{
   controls.replaceChildren();
   page=Math.max(0,Math.min(offset,Math.ceil(entries.length/3)-1));
   const add=(label,action,item,wide=false)=>{
    const b=element('button','',label);
    b.type='button';b.dataset.marksAction=action;
    b.style.cssText='min-width:0;justify-content:center;padding:6px;min-height:34px;font-size:12px;white-space:normal';
    if(wide)b.style.gridColumn='1 / -1';
    if(item){
     b.dataset.marksIndex=String(item.index);
     b.setAttribute('aria-label',label+' '+item.label);
    }
    b.onclick=()=>{
     if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
     if(action==='prev'||action==='next')return render(page+(action==='next'?1:-1));
     if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
     live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
     return chartMarksTurn(item?label+' '+(action==='local'?'session':'saved')+' drawing '+item.index:label,
       action==='local'?{action,remove:item.remove}:item?{action,index:item.index,revision:result.revision}:{action},page);
    };
    controls.append(b);
   };
   for(const {item,temporary} of entries.slice(page*3,page*3+3)){
    const canRemove=temporary?typeof item.remove==='function':item.removable;
    const title=element('div','',(temporary?'Session ':'Saved ')+item.index+' · '+item.label+(canRemove?'':' (protected)'));
    title.style.cssText='grid-column:1 / -1;white-space:normal;overflow-wrap:anywhere;font-size:12px;margin-top:4px';
    controls.append(title);
    if(!temporary)add('Select','focus',item,!canRemove);
    if(canRemove)add('Remove',temporary?'local':'remove',item,temporary);
   }
   if(page>0)add('Previous','prev');
   if(page*3+3<entries.length)add('Next','next');
   add('Refresh drawings','status',null,true);
   scrollLatest();
  };
  row.append(controls);render(page);
 }
 async function chartDesktopTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  log.querySelector('[data-desktop-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  const request=log.lastElementChild;
  let result;
  working(true);
  try{result=await driver?.chartDesktop?.(command);}catch{}
  finally{if(!disposed&&identityReady)working(false);}
  if(disposed||!identityReady||!request?.isConnected||request!==log.lastElementChild||driver!==window.AureumPageCompanion?.pet)return;
  message('assistant',result?.text||'I couldn’t verify the desktop chart controls. Check your chart layout.',false,false,true,false,null,
    command.action==='step'?'Check the selected watchlist market on screen.':null,command.action==='step'?{private:true}:null);
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartDesktop||command.action==='tutorial'&&result?.ok)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.desktopButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Desktop chart controls');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,full=false)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.desktopAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 8px;min-height:34px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(full)b.style.gridColumn='1 / -1';
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartDesktopTurn(label,next.action==='status'?next:{...next,revision:result.revision});
   };
   controls.append(b);
  };
  if(result?.ok&&result.revision){
   for(const [axis,values] of [['column',result.columns],['row',result.rows]]){
    if(!values||values.length<2)continue;
    for(const value of [40,60])add('First '+axis+' '+value+'%',{action:'size',axis,index:1,value});
   }
   if(result.columns?.length>1||result.rows?.length>1)add('Reset panel sizes',{action:'reset'},true);
   add('Watchlist 280 px',{action:'sidebar',value:280});
   add('Watchlist 360 px',{action:'sidebar',value:360});
   add('Reset watchlist width',{action:'sidebar',value:null},true);
   add('Previous market',{action:'step',value:-1});
   add('Next market',{action:'step',value:1});
   add(result.readout?'Stop screen reader prices':'Read price each minute',{action:'readout',on:!result.readout},true);
   add('Chart tutorial',{action:'tutorial'},true);
  }else add('Show chart panel sizes',{action:'status'},true);
  row.append(controls);scrollLatest();
 }
 // The list on the chart and the list stored by the alert service use
 // independent numbering. Never transfer a row number between them.
 async function chartScriptAlertsTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  const previous=log.querySelector('[data-sal-buttons]');
  const remote=command.action==='backgroundList'||command.action==='stopBackground';
  let choose=false;
  if(command.index&&!command.revision){
   if(previous?.salDriver===driver&&previous?.salRevision&&previous.remote===remote&&previous.parentElement===log.lastElementChild){
    command={...command,revision:previous.salRevision};
   }else{
    choose=true;command={action:remote?'backgroundList':'list'};
   }
  }
  previous?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  const request=log.lastElementChild,controller=new AbortController();
  const action=command.action;
  let result,timer;
  if(action==='invalid'){
   result={ok:false,text:'Choose a numbered script alert. Try “list my script alerts” or “list my background script alerts”.'};
  }else{
   working(true);chartScriptAlertsTurn.pending=controller;
   try{
    const timeout=new Promise(resolve=>{
     timer=setTimeout(()=>{
      controller.abort();
      resolve({ok:false,text:'I couldn’t verify the alert settings in time. Check the list before retrying.'});
     },action==='background'?90000:22000);
    });
    result=await Promise.race([driver?.chartScriptAlerts?.(command,controller.signal),timeout]);
   }catch{}finally{
    clearTimeout(timer);controller.abort();
    if(chartScriptAlertsTurn.pending===controller)chartScriptAlertsTurn.pending=null;
    if(!disposed&&identityReady)working(false);
   }
  }
  if(disposed||!identityReady||!request?.isConnected||request!==log.lastElementChild||driver!==window.AureumPageCompanion?.pet)return;
  const hint=choose&&result?.items?.length?' Choose the alert below to make the change.':'';
  const answer=(result?.text||'I couldn’t verify those script alerts. Check the Alerts panel.')+hint;
  message('assistant',answer,false,false,true,false,null,'Check the script alert details on screen.',{private:true});
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartScriptAlerts)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.salButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Script alerts');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,full=false)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.salAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 8px;min-height:34px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(full)b.style.gridColumn='1 / -1';
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartScriptAlertsTurn(label,next);
   };
   controls.append(b);
  };
  if(result?.ok&&result.revision&&Array.isArray(result.items)){
   controls.salRevision=result.revision;
   controls.salDriver=driver;
   controls.remote=result.backgroundList??remote;
   for(const item of result.items){
    const line=element('div','',item.index+'. '+(item.on?'On':'Off')+' · '+item.label);
    line.style.cssText='grid-column:1 / -1;margin-top:5px;font-size:12px;overflow-wrap:anywhere';
    controls.append(line);
    const key={index:item.index,revision:result.revision};
    if(controls.remote){
     add('Stop background watch #'+item.index,{action:'stopBackground',...key},true);
    }else{
     const allow=!!(item.on&&item.canBackground);
     add((item.on?'Disable':'Enable')+' #'+item.index,{action:item.on?'disable':'enable',...key},!allow);
     if(allow)add('Watch in background #'+item.index,{action:'background',...key});
    }
   }
  }
  if(typeof result?.sound==='boolean')add(result.sound?'Mute chart alerts':'Unmute chart alerts',{action:'sound',on:!result.sound},true);
  add('Script alerts',{action:'list'});
  add('Background alerts',{action:'backgroundList'});
  row.append(controls);
  if(row.offsetHeight>log.clientHeight){
   endDue=false;
   log.scrollTop+=row.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
   refreshJump();
  }else scrollLatest();
 }
 // Script names and input values stay inside this chart conversation.
 async function chartScriptsTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  const previous=log.querySelector('[data-script-buttons]');
  const reviewed=previous?.scriptDriver===driver&&previous?.scriptRevision&&previous.parentElement===log.lastElementChild;
  if(!command.revision&&reviewed&&(command.index||command.action==='delete')){
   command={...command,revision:previous.scriptRevision};
  }
  // A direct delete request first presents the matching script. The Delete
  // button carries the reviewed version into the native confirmation.
  const review=command.action==='delete'&&!command.revision;
  if(review)command={...command,action:'inspect'};
  previous?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',command.action==='input'?'Change a chart script input':q,false,false,true,true);
  const request=log.lastElementChild,controller=new AbortController();
  const action=command.action;
  let result,timer;
  if(action==='invalid'){
   result={ok:false,text:'Ask for one saved script at a time. “Remove script 1 from chart” keeps the saved copy. “Delete saved script 1” asks before deleting it.'};
  }else{
   working(true);chartScriptsTurn.pending=controller;
   try{
    const timeout=new Promise(resolve=>{
     timer=setTimeout(()=>{
      controller.abort();
      resolve({ok:false,text:'I couldn’t verify that change. Check the script library before trying again.'});
     },action==='delete'?90000:12000);
    });
    result=await Promise.race([driver?.chartScripts?.(command,controller.signal),timeout]);
   }catch{}finally{
    clearTimeout(timer);controller.abort();
    if(chartScriptsTurn.pending===controller)chartScriptsTurn.pending=null;
    if(!disposed&&identityReady)working(false);
   }
  }
  if(disposed||!identityReady||!request?.isConnected||log.lastElementChild!==request||driver!==window.AureumPageCompanion?.pet)return;
  const hint=review&&result?.ok?' Check the script, then choose Delete saved script to continue.':'';
  const answer=(result?.text||'I couldn’t verify the script library. Check X Charts.')+hint;
  const spoken=result?.ok&&action==='list'?'Your chart scripts are on screen.':'Check the script details on screen.';
  message('assistant',answer,false,false,true,false,null,spoken,{private:true});
  status.textContent='Ready';
  if(result?.ok&&['edit','new','settings'].includes(action)){
   if(window.matchMedia?.('(max-width: 600px)').matches)toggle(false);
   return;
  }
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartScripts)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.scriptButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Saved chart scripts');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,full=false)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.scriptAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 8px;min-height:34px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(full)b.style.gridColumn='1 / -1';
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartScriptsTurn(next.index?'Script '+next.index+' · '+label:label,next);
   };
   controls.append(b);
  };
  const items=result?.items||[];
  if(result?.ok&&result.revision&&items.length){
   controls.scriptRevision=result.revision;
   controls.scriptDriver=driver;
   const item=items.find(x=>x.index===result.selected);
   if(!item||action==='list'){
    for(const x of items){
     const state=x.hidden?'hidden':x.active?'on chart':x.lang;
     add(x.index+'. '+x.name+' · '+state,{action:'inspect',index:x.index,revision:result.revision},true);
    }
   }else{
    const pick=(label,action,full)=>add(label,{action,index:item.index,revision:result.revision},full);
    if(!item.active||item.hidden)pick(item.hidden?'Show on chart':'Add to chart','apply',true);
    if(item.active)pick('Indicator settings','settings',true);
    pick('Check script','check');
    pick('Edit source','edit');
    if(item.active)pick('Remove from chart','remove',true);
    pick('Delete saved script','delete',true);
   }
  }
  add('My chart scripts',{action:'list'});
  add('New script',{action:'new'});
  row.append(controls);
  if(row.offsetHeight>log.clientHeight){
   endDue=false;
   log.scrollTop+=row.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
   refreshJump();
  }else scrollLatest();
 }
 // An alert number belongs to one displayed list. Never apply that number
 // to a list fetched later, even when the new list has the same length.
 async function chartRulesTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  const previous=log.querySelector('[data-rule-buttons]');
  const indexed=['pause','resume','delete'].includes(command.action);
  let choose=false;
  if(indexed&&!command.revision){
   if(previous?.ruleDriver===driver&&previous?.ruleRevision&&previous.parentElement===log.lastElementChild){
    command={...command,revision:previous.ruleRevision};
   }else{
    choose=true;command={action:'list'};
   }
  }
  previous?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  const request=log.lastElementChild,controller=new AbortController();
  const current=()=>!disposed&&identityReady&&request?.isConnected&&log.lastElementChild===request&&driver===window.AureumPageCompanion?.pet;
  const action=command.action,write=['create','pause','resume','delete'].includes(action);
  let result,timer;
  if(action==='invalid'){
   result={ok:false,text:'Use up to three conditions joined by “and”. Try “alert me when RSI 14 crosses below 30 on 1h”.'};
  }else{
   working(true);
   chartRulesTurn.pending=controller;
   try{
    const timeout=new Promise(resolve=>{
     timer=setTimeout(()=>{
      controller.abort();
      resolve({ok:false,text:write?'I couldn’t verify that change. Check the condition alerts before retrying.':'The alert service took too long. Please try again.'});
     },['delete','resume'].includes(action)?90000:15000);
    });
    const task=driver?.chartRules?.(command,controller.signal);
    if(action==='list'){
     const read=await interruptibleRead(task,14000,()=>controller.abort());
     result=read.reason?{ok:false,text:read.reason==='stop'?'Stopped reading alerts.':'I couldn’t read your alerts in time.'}:read.value;
    }else result=await Promise.race([task,timeout]);
   }catch{}finally{
    clearTimeout(timer);controller.abort();
    if(chartRulesTurn.pending===controller)chartRulesTurn.pending=null;
    if(!disposed&&identityReady)working(false);
   }
  }
  if(!current())return;
  const panel=['editor','history','screener'].includes(action);
  const hint=choose&&result?.items?.length?' Choose the alert below to apply your change.':'';
  const answer=(result?.text||'I couldn’t verify that action. Check your condition alerts.')+hint;
  const spoken=result?.ok?({list:'Your condition alerts are on screen.',preview:'Check the conditions before creating this alert.',
   create:'Check the saved alert on screen.',editor:'The condition editor is open.',history:'Alert history is open.',
   screener:'The market screener is open.'})[action]:null;
  message('assistant',answer,false,false,true,false,null,spoken||'Check the alert details on screen.',{private:true});
  status.textContent='Ready';
  if(panel&&result?.ok){
   if(window.matchMedia?.('(max-width: 600px)').matches)toggle(false);
   return;
  }
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartRules)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.ruleButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Condition alerts');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,full=false)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.ruleAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 8px;min-height:34px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(full)b.style.gridColumn='1 / -1';
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartRulesTurn(label,next);
   };
   controls.append(b);
  };
  if(result?.ok&&result.revision&&action==='preview'){
   add('Create alert',{...command,action:'create',revision:result.revision},true);
   add('Screen markets',{action:'screener',all:command.all,...(command.tf?{tf:command.tf}:{})},true);
  }else if(result?.ok&&result.revision&&Array.isArray(result.items)){
   controls.ruleRevision=result.revision;
   controls.ruleDriver=driver;
   for(const item of result.items){
    const state=item.expired?'Expired':item.on?'Active':'Off';
    const line=element('div','',item.index+'. '+state+' · '+item.label);
    line.style.cssText='grid-column:1 / -1;margin-top:5px;font-size:12px;overflow-wrap:anywhere';
    controls.append(line);
    const key={index:item.index,revision:result.revision};
    const active=item.on&&!item.expired;
    add((active?'Pause':'Resume')+' #'+item.index,{...key,action:active?'pause':'resume'});
    add('Delete #'+item.index,{...key,action:'delete'});
   }
  }
  add('My condition alerts',{action:'list'},true);
  add('New alert',{action:'editor'});
  add('Alert history',{action:'history'});
  add('Market screener',{action:'screener'},true);
  row.append(controls);
  if(row.offsetHeight>log.clientHeight){
   endDue=false;
   log.scrollTop+=row.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
   refreshJump();
  }else scrollLatest();
 }
 // The local paper account never shares a command or ticket with the broker panel.
 function chartPaperTurn(q,command){
  const run=window.msPaperCommand;
  log.querySelector('[data-paper-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  let result;
  if(command.action==='invalid'){
   result={ok:false,text:'Use one paper action at a time on the active market. Try “paper buy” to draft, or “show paper account” to see the order IDs.'};
  }else{
   try{result=run?.(command);}catch{}
  }
  const answer=result?.text||'I couldn’t verify the paper account. Check the paper panel before retrying.';
  const spoken=result?.ok?({
   draft:'Review the simulated trade on screen.',place:'Check the paper account for your simulated order.',
   discard:'Paper draft discarded.',cancel:'Paper order cancelled.',open:'Paper trading is open.',
   hide:'Paper trading is hidden.',half:'Half the simulated position was closed.',close:'Simulated position closed.',
   be:'Paper stop moved to break even.',stop:'Paper stop updated.',target:'Paper target updated.',
   csv:'Paper history download requested.'
  })[command.action]:null;
  message('assistant',answer,false,false,true,false,null,spoken||'Check the paper account details on screen.',{private:true});
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||typeof run!=='function')return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.paperButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Paper trading simulator');
  controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
  const line=text=>{
   const el=element('div','',text);
   el.style.cssText='grid-column:1 / -1;margin-top:5px;font-size:12px;overflow-wrap:anywhere';
   controls.append(el);
  };
  const add=(label,next,full=false)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.paperAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 8px;min-height:34px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(full)b.style.gridColumn='1 / -1';
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||run!==window.msPaperCommand)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    const fresh=['status','open','history'].includes(next.action);
    chartPaperTurn(b.getAttribute('aria-label')||label,fresh?next:{...next,revision:result.revision});
   };
   controls.append(b);
  };
  if(result?.off||command.action==='hide'&&result?.ok)add('Open paper trading',{action:'open'},true);
  else if(result?.ok&&result.revision&&['status','draft','place','discard','cancel','close','half','be','stop','target','open'].includes(command.action)){
   line('Paper simulator · No broker orders');
   const d=result.draft;
   const market=x=>String(x.mk||'').toUpperCase();
   if(d){
    line(market(d)+' · '+d.side+' at '+(d.at??'market')+' · Stop '+d.stop+' · Target '+(d.target??'none'));
    add('Place paper order',{action:'place'});
    add('Discard draft',{action:'discard'});
   }else{
    add('Draft paper buy',{action:'draft',side:'buy'});
    add('Draft paper sell',{action:'draft',side:'sell'});
   }
   for(const o of result.orders||[]){
    line('#'+o.id+' · '+market(o)+' · '+o.side+' at '+o.price);
    add('Cancel paper order #'+o.id,{action:'cancel',id:o.id},true);
   }
   for(const x of result.positions||[]){
    line('#'+x.id+' · '+market(x)+' · '+x.side+' at '+x.entry+' · Stop '+x.stop+' · Target '+(x.target??'none'));
    add('Close half #'+x.id,{action:'half',id:x.id});
    add('Close position #'+x.id,{action:'close',id:x.id});
    add('Break even #'+x.id,{action:'be',id:x.id},true);
   }
   add('Refresh account',{action:'status'});
   add('Paper history',{action:'history'});
   add('Paper settings',{action:'settings'},true);
  }else{
   if(result?.ok&&result.settings&&result.options&&result.revision){
    for(const [field,title,unit] of [['risk','Risk','%'],['stopAtr','Stop',' ATR'],['tgtR','Target','R']]){
     line(title);
     for(const value of result.options[field]){
      const label=value?value+unit:'None';
      add(label,{action:'configure',field,value});
      controls.lastElementChild.setAttribute('aria-label','Paper '+title.toLowerCase()+' '+label);
      controls.lastElementChild.setAttribute('aria-pressed',String(value===result.settings[field]));
      if(value===result.settings[field])controls.lastElementChild.style.fontWeight='800';
     }
    }
   }
   if(command.action==='history'&&result?.ok&&result.revision)add('Export paper trades as CSV',{action:'csv'},true);
   add('Show paper account',{action:'status'},true);
  }
  row.append(controls);
  if(row.offsetHeight>log.clientHeight){
   endDue=false;
   log.scrollTop+=row.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
   refreshJump();
  }else scrollLatest();
 }
 async function chartDataTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  const request=log.lastElementChild;
  const controller=new AbortController();
  let result;
  working(true);
  try{
   const task=driver?.chartData?.(command,controller.signal);
   if(command.action==='overlay'){
    const pending=await interruptibleRead(task,9000,()=>controller.abort());
    result=pending.reason?{text:pending.reason==='stop'?'Comparison stopped.':'The comparison timed out.'}:pending.value;
   }else result=await task;
  }catch{}finally{
   controller.abort();
   if(!disposed&&identityReady)working(false);
  }
  if(disposed||!identityReady||!request?.isConnected||log.lastElementChild!==request||driver!==window.AureumPageCompanion?.pet)return;
  status.textContent='Ready';
  message('assistant',result?.text||'I couldn’t verify that action. Check the active chart.',false,false,true);
 }
 async function chartListsTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  log.querySelector('[data-watch-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',['note','invalidNote'].includes(command.action)?'Edit private watchlist note':q,false,false,true,true);
  const request=log.lastElementChild;
  let result;
  working(true);
  try{
   if(command.action==='invalidNote')result={ok:false,text:'Try “set watchlist row 1 note to Wait for London”. Use up to 140 characters.'};
   else result=await driver?.chartLists?.(command);
  }catch{}
  finally{if(!disposed&&identityReady)working(false);}
  if(disposed||!identityReady||!request?.isConnected||log.lastElementChild!==request||driver!==window.AureumPageCompanion?.pet)return;
  const show=command.action==='list'&&result?.ok;
  const answer=show?'Choose a watchlist or change the order of its markets.':result?.text||'I couldn’t verify the change. Check your watchlist.';
  const spoken=result?.ok?({list:'Your watchlists are on screen.',create:'Watchlist created.',rename:'Watchlist renamed.',switch:'Watchlist selected.',copy:'Watchlist copied.',move:'Watchlist order updated.',sort:'Watchlist sorting updated.'})[command.action]:null;
  message('assistant',answer,false,false,true,false,null,spoken||'Check your watchlist on screen.',{private:true});
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartLists)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.watchButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Watchlist controls');
  controls.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,description)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.watchAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 10px;min-height:32px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(description)b.setAttribute('aria-label',description);
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartListsTurn(description||label,next.action==='list'?next:{...next,revision:result.revision});
   };
   controls.append(b);
  };
  if(show&&result.revision){
   for(const item of result.items){
    const label=(item.index+1)+'. '+item.name+' ('+item.count+')';
    const b=element('div','',label);
    if(item.active){
     b.style.cssText='padding:6px 10px;overflow-wrap:anywhere;font-weight:600';
     controls.append(b,element('div','','Active'));
    }else{
     add(label,{action:'switch',index:item.index},'Switch to '+label);
     controls.lastElementChild.style.gridColumn='1 / -1';
    }
   }
   if(result.rows.length){
    const heading=element('strong','','Markets');
    heading.style.cssText='grid-column:1 / -1;margin-top:6px';
    controls.append(heading);
    for(const [sort,label] of [['az','A to Z'],['za','Z to A'],['up','Gainers first'],['dn','Losers first'],['manual','Manual order']]){
     add(label,{action:'sort',sort},'Sort watchlist by '+label);
     controls.lastElementChild.setAttribute('aria-pressed',String(sort===(result.sort||'manual')));
    }
    controls.lastElementChild.style.gridColumn='1 / -1';
    for(const [i,label] of result.rows.entries()){
     add((i+1)+'. '+label,{action:'inspect',from:i+1},'Inspect '+label+' in watchlist row '+(i+1));
     const name=controls.lastElementChild;
     if(i)add('To top',{action:'move',from:i+1,to:'top'},'Move '+label+' to the top of this watchlist');
     else name.style.gridColumn='1 / -1';
    }
   }else controls.append(element('div','','No markets yet.'));
  }else{
   if(result?.ok&&result.revision&&command.action==='inspect'){
    const from=command.from,market=result.rows[from-1];
    add('Open here',{action:'here',from},'Open '+market+' here');
    add('Open beside',{action:'beside',from},'Open '+market+' beside this chart');
    const hint=element('div','','Flags and notes follow the market across all your lists.');
    hint.style.cssText='grid-column:1 / -1;padding:4px;font-size:12px';
    controls.append(hint);
    for(const [color,label] of ['Clear flag','Red','Orange','Yellow','Green','Blue','Purple'].entries()){
     add(label,{action:'flag',from,color},(color?label+' flag':'Clear flag')+' for '+market);
     if(!color)controls.lastElementChild.style.gridColumn='1 / -1';
     else{
      const dot=element('i','');
      dot.setAttribute('aria-hidden','true');
      dot.style.cssText='display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;background:'+['','#e34949','#ee8425','#efc32c','#12ad7a','#4286ec','#9858da'][color];
      controls.lastElementChild.prepend(dot);
     }
    }
    const field=element('textarea','');
    field.placeholder='New private note for '+market;
    field.setAttribute('aria-label',field.placeholder);
    field.maxLength=140;field.rows=2;
    field.style.cssText='grid-column:1 / -1;resize:vertical;color:inherit;background:transparent;border:1px solid currentColor;border-radius:10px;padding:8px;min-width:0;font:inherit';
    field.addEventListener('keydown',e=>e.stopPropagation());
    controls.append(field);
    const edit={action:'note',from,note:''};
    add('Save note',edit,'Save private note for '+market);
    const submitNote=controls.lastElementChild;
    submitNote.disabled=true;
    field.oninput=()=>{edit.note=field.value.trim().replace(/\s+/g,' ');submitNote.disabled=!edit.note;};
    add('Clear note',{action:'note',from,note:''},'Clear private note for '+market);
   }
   add('My watchlists',{action:'list'},'List my watchlists');
   controls.lastElementChild.style.gridColumn='1 / -1';
  }
  row.append(controls);
  if((show||command.action==='inspect')&&row.offsetHeight>log.clientHeight){
   endDue=false;
   log.scrollTop+=row.getBoundingClientRect().top-log.getBoundingClientRect().top-10;
   refreshJump();
  }else scrollLatest();
 }
 function chartStudyTurn(q,command){
  const driver=window.AureumPageCompanion?.pet;
  log.querySelector('[data-study-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  let result;
  try{result=driver?.chartStudy?.(command);}catch{}
  const items=result?.items||[], list=command.action==='list'&&items.length;
  const answer=list?'Choose an indicator to see its inputs or edit its settings.':result?.text||'I couldn’t verify the indicator settings. Check the chart.';
  const privateRow=items.some(x=>x.custom);
  message('assistant',answer,false,false,true,false,null,privateRow?'Check the indicator details on screen.':null,privateRow?{private:true}:null);
  status.textContent='Ready';
  if(result?.ok&&command.action==='settings'){
   if(window.matchMedia?.('(max-width: 600px)').matches)toggle(false);
   return;
  }
  const row=log.lastElementChild;
  if(!row||row.dataset.role!=='assistant'||!driver?.chartStudy)return;
  const controls=element('div','ac-shortcuts');
  controls.dataset.studyButtons='true';
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Indicator controls');
  controls.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,description)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.studyAction=next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 10px;min-height:32px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(description)b.setAttribute('aria-label',description);
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||!b.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartStudyTurn(description||label,next);
   };
   controls.append(b);
  };
  const pick=(item,action)=>({action,t:item.t,index:item.index,revision:item.revision});
  if(list){
   for(const item of items){
    const name=(item.index+1)+'. '+item.label;
    add(name+(item.off?' · hidden':''),pick(item,'inspect'),'Inspect '+name);
    add(item.off?'Show':'Hide',pick(item,item.off?'show':'hide'),(item.off?'Show ':'Hide ')+name);
   }
   add('Favourites',{action:'favourites'});
  }else{
   const item=items[result?.selected];
   if(item&&command.action==='inspect'){
    add('Open settings',pick(item,'settings'),'Open settings for '+item.label);
    add(item.off?'Show':'Hide',pick(item,item.off?'show':'hide'),(item.off?'Show ':'Hide ')+item.label);
    if(item.index>0)add('Move up',pick(item,'up'),'Move '+item.label+' up');
    if(item.index+1<items.length)add('Move down',pick(item,'down'),'Move '+item.label+' down');
    if(!item.custom){
     const fav=result.favourites?.includes(item.t);
     add(fav?'Unfavourite':'Favourite',{action:fav?'unfavourite':'favourite',t:item.t},(fav?'Unfavourite ':'Favourite ')+item.t.toUpperCase());
    }
   }
   add('My indicators',{action:'list'});
  }
  if(result?.canUndo)add('Undo edit',{action:'undo'},'Undo indicator change');
  row.append(controls);scrollLatest();
 }
 function chartWorkspaceTurn(q,command,intervals){
  const driver=window.AureumPageCompanion?.pet;
  log.querySelector('[data-workspace-buttons]')?.remove();
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  let result;
  try{ result=intervals?driver?.chartIntervals?.(command):driver?.chartSetup?.(command); }catch{}
  const answer=result?.text||'I couldn’t verify the change. Check the chart and try again.';
  const spoken=intervals?null:result?.ok?({
   list:'Your chart setup list is on screen.',save:'Chart setup saved.',inspect:'Here are the details of that chart setup.',
   load:'Chart setup applied.',rename:'Chart setup renamed.',undo:'Chart setup restored.'
  })[command.action]:'Check the chart setup details on screen.';
  message('assistant',answer,false,false,true,false,null,spoken,intervals?null:{private:true});
  status.textContent='Ready';
  const row=log.lastElementChild;
  if(!result?.ok||!row||row.dataset.role!=='assistant')return;
  const controls=element('div','ac-shortcuts');
  controls.setAttribute('role','group');
  controls.dataset.workspaceButtons='true';
  controls.setAttribute('aria-label',intervals?'Timeframe controls':'Chart setup controls');
  controls.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;margin-top:8px;overflow:visible';
  const add=(label,next,description)=>{
   const b=element('button','',label);
   b.type='button';b.dataset.workspaceAction=typeof next==='string'?'compose':next.action;
   b.style.cssText='min-width:0;justify-content:center;padding:6px 10px;min-height:32px;font-size:12px;white-space:normal;overflow-wrap:anywhere';
   if(description)b.setAttribute('aria-label',description);
   b.onclick=()=>{
    if(busy||disposed||!identityReady||!row.isConnected||driver!==window.AureumPageCompanion?.pet)return;
    if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
    if(typeof next==='string'){
     input.value=next;input.focus();input.setSelectionRange(next.length,next.length);
     input.dispatchEvent(new Event('input',{bubbles:true}));
     status.textContent=intervals?'Add the interval, for example 7m.':'Add a setup name.';
     return;
    }
    live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
    chartWorkspaceTurn(description||label,next,intervals);
   };
   controls.append(b);
  };
  if(intervals){
   if(command.action==='list'){
    const pinned=result.favourites||[],custom=result.custom||[];
    for(const tf of new Set([...pinned,...custom])){
     const label=window.CPC?.TF?.[tf]?.l||tf, on=pinned.includes(tf);
     add('Use '+label,{action:'select',tf},'Use timeframe '+label);
     add(on?'Unpin':'Pin',{action:on?'unpin':'pin',tf},(on?'Unpin ':'Pin ')+label);
    }
    add('New timeframe','Create custom timeframe ');
    add('Pin interval','Pin ');
   }else{
    add('My timeframes',{action:'list'});
    if(!result.unchanged&&['create','pin','unpin','remove'].includes(command.action))add('Undo change',{action:'undo'},'Undo timeframe changes');
    if(command.action==='create')add('Use '+command.tf,{action:'select',tf:command.tf});
   }
  }else{
   if(command.action==='list'){
    for(const name of result.names||[]){
     add('Load '+name,{action:'load',name},'Load chart setup '+name);
     add('Details',{action:'inspect',name},'Inspect chart setup '+name);
    }
    add('Save current setup','Save this chart setup as ');
   }else{
    if(command.action==='inspect')add('Load setup',{action:'load',name:command.name},'Load chart setup '+command.name);
    if(command.action==='load'&&!result.unchanged)add('Undo setup',{action:'undo'},'Undo chart setup');
    add('My setups',{action:'list'});
   }
  }
  row.append(controls);scrollLatest();
 }
 function chartAppearanceTurn(q,command,box){
  clearRecovery();clearPageRun();input.value='';
  message('user',q,false,false,true,true);
  let result;
  try{
   const driver=window.AureumPageCompanion?.pet;
   result=box?driver?.chartBox?.(command):driver?.chartLook?.(command);
  }catch{}
  const list=!box&&command.action==='list';
  const answer=list&&result?.ok&&window.CPC?.PRESETS?.length?
   'Pick a chart preset or tell me what to change. Try “make bullish candles teal and bearish candles red”.':
   result?.text||'I couldn’t verify that view. Wait for X Charts to load and try again.';
  message('assistant',answer,false,false,true,false,null,list&&result?.ok?'Pick a chart preset below, or tell me which colours you want.':null);
  if(!box&&result?.ok&&['list','apply','reset','inspect'].includes(command.action))appearanceButtons(list||command.action==='inspect');
  status.textContent='Ready';
 }
 function demoTradeRequest(q){
  if(/^(?:(?:hey )?saturn[, ]+)?(?:show (?:me )?(?:the )?(?:demo )?(?:trade|trading|order) commands|(?:demo )?(?:trade|trading|order) help|how (?:can|do) i (?:cancel (?:an?|my) order|place (?:an? |my )?(?:trade|order)))[?.!]*$/i.test(q))
   return {action:'help'};
  const command=window.AureumPetTasks?.tradeControlIntent?.(q);
  if(command)return command;
  // Keep even malformed label requests (and their private names) off the planner.
  if(/\b(?:demo|live|real)\b/i.test(q)&&/\b(?:rename|label(?:led|ed)?|named|called)\b/i.test(q))
   return {action:'clarify',text:'Use one demo account and one short label. Try “rename demo 1234 to London” or “show demo account named London”.'};
  if(/\b(?:demo|live|real)(?: account)?(?: ending(?: in)?)?\s*#?\d{4,}\b/i.test(q))
   return {action:'clarify',text:'Use one demo account and its last four digits. Ask for one change at a time.'};
  // Questions and compound requests bypass the order grammar. Keep ticket IDs out of the remote planner too.
  if(/(?:^|[^A-Za-z0-9_-])[A-Za-z0-9_-]{16}(?![A-Za-z0-9_-])/.test(q)&&
     /\b(?:order|ticket|trade|position|cancel|breakeven|close half)\b/i.test(q))
   return {action:'clarify',text:'Ask for one demo ticket at a time. Try “show open orders” or “cancel order” followed by its ID.'};
 }
 async function tradeTurn(command,stale,guarded,draftCurrent=null,pickCurrent=null){
  if(typeof log!=='undefined')log.querySelector?.('[data-pick-buttons]')?.remove();
  let picker,demoCard;
  if(typeof log!=='undefined'){
   const previous=log.querySelector?.('[data-demo-review]');
   if(previous){previous.dispatchEvent?.(new Event('saturn-review-end'));previous.remove();}
  }
  if(typeof log!=='undefined')log.querySelector?.('[data-draft-buttons]')?.remove();
  let draft;
  const controller=new AbortController(),driver=window.AureumPageCompanion?.pet;
  const current=()=>!disposed&&identityReady&&!stale()&&!controller.signal.aborted&&
    driver===window.AureumPageCompanion?.pet&&!localOnly.checked;
  clearRecovery();clearPageRun();input.value='';
  // Never send a ticket ID, size or price to the planner or saved chat.
  message('user',command.action==='pick'?'List my chart tickets':command.action==='show'?'Show demo trading':command.action==='inspect'?'Show my demo draft':'Review demo trade request',false,false,true,true);
  working(true);status.textContent='Opening demo trading…';
  let answer,spoken='Check my reply on screen. No order was sent.';
  try{
   if(guarded)answer='Finish the current voice review, then ask again on the chart.';
   else if(command.action==='help'){
    answer='Say “place a trade” to open a demo ticket, or give a side and stop price. For a limit or stop order, include the entry price.\n\nSay “show my draft” to review an unsent ticket. Try “switch my draft to market” or “change this ticket to a pending order at 19500”. Check the new entry and size in Trade.\n\nBefore sending, say “set the draft target to 2R”, “set ticket size to 0.2 lots”, “check my ticket” or “discard my draft order”. Check each account and click the demo confirmation here or in Trade.\n\nTry “cancel my pending order”, “move my stop to breakeven” or “close half my position”. I’ll look for one match on this chart. If several match, choose a ticket below or say “list my chart tickets”. Review the selected action in Trade. Say “cancel all pending orders”, “close all positions” or “flatten this chart” for a group review. These stay on this chart unless you explicitly say “across all markets”. Check the affected accounts and confirm using the demo review button here or in Trade.\n\nSay “rename demo 1234 to London” or “show demo account named London”. Account labels sync across devices. Try “label my buy position on demo 1234 as Breakout” to name one position on this device. Confirm a label change in Trade.\n\nFor account controls, say “show demo 1234” using the last four digits. You can review changes to the role, risk per trade or daily loss limit.';
    spoken='I can prepare a demo ticket or find a pending order on this chart. You confirm changes in Trade.';
   }
   else if(command.action==='clarify')answer=command.text;
   else if(localOnly.checked)answer='Trade needs the account connection. Turn off “On this page only” to open it.';
   else if(!driver?.saturnTrade)answer='Demo trading controls are unavailable on this chart.';
   else {
    const pending=driver.saturnTrade(command,{current,signal:controller.signal,draftCurrent,pickCurrent});
    const result=await interruptibleRead(pending,8500,()=>controller.abort());
    if(result.reason)answer=result.reason==='stop'?'Stopped the review. No order was sent.':'The trading panel took too long. No order was sent.';
    else {
     answer=result.value?.text||'Check the demo panel. I could not verify this request.';
     if(result.value?.ok&&typeof result.value.mountDemoReview==='function'&&
        (['draft','preview','cancel','close','half','breakeven','modify'].includes(command.action)||
         command.action==='bulk'&&(['cancel','positions','flatten'].includes(command.mode)||
          ['combined','breakeven','half','halfProtect'].includes(command.mode)&&typeof result.value.groupLabel==='string'&&result.value.groupLabel.length>0)&&
          (['chart','all'].includes(command.scope)||command.mode==='combined'&&command.scope==='named')))demoCard=result.value;
     if(result.value?.ok&&typeof result.value.current==='function'&&['market','limit','stop'].includes(result.value.kind)&&
        (command.action==='inspect'||command.action==='adjust'&&command.kind))draft=result.value;
     if(result.value?.ok)spoken=({
      label:'Review the label in Trade before saving.',findLabel:'The matching demo account is highlighted in Trade.',
      inspect:'Your unsent ticket is on screen. Nothing changed.',
      show:'The demo panel is open.',account:command.field==='show'?'Look under Accounts in Trade.':'Review the proposed setting in Trade. Nothing saved yet.',adjust:'Draft updated. Check the size again before confirming.',discard:'Draft cleared. Existing orders are unchanged.',preview:'Check the estimated sizes in Trade. Nothing sent.',bulk:'Check the group of demo trades in Trade. Nothing has changed yet.',cancel:'Review the cancellation in Trade. Nothing cancelled yet.',
      close:'Review the close in Trade. Nothing closed yet.',half:'Review the half close in Trade. Nothing closed yet.',
      modify:'Check the new levels in Trade before saving.',breakeven:'Review the move to breakeven in Trade.'
     })[command.action]||'Check the demo ticket and account sizes in Trade. Nothing sent.';
     if(demoCard&&command.action==='bulk'){
      const action=demoCard.groupLabel||{cancel:'Cancel pending orders',positions:'Close open positions',flatten:'Close positions and cancel pending orders'}[command.mode];
      const scope=command.scope==='named'?'':command.scope==='all'?' across all markets':' on this chart';
      answer=action+scope+'? Review every demo ticket below or in Trade before confirming. Nothing sent yet.';
      spoken=action.replaceAll(' → ', ', then ')+scope+'? Review the demo tickets on screen before confirming.';
     }else if(demoCard){
      answer=['draft','preview'].includes(command.action)?
       'Estimated sizes are ready. Review the demo order below or in Trade.':
       'Review the selected demo ticket below or in Trade.';
      spoken='Review the demo details on screen before confirming.';
     }
     if((command.action==='pick'||command.unique===true)&&Array.isArray(result.value?.choices)&&
        result.value.choices.length&&typeof result.value.current==='function'){
      picker=result.value;
      spoken='Choose a demo ticket on screen. You confirm the action in Trade.';
     }else if(command.action==='pick'&&result.value?.ok)spoken='No matching demo tickets on this chart.';
    }
   }
  }catch{answer='I couldn’t open the demo review. No order was sent.';}
  finally{
   controller.abort();
   if(!disposed&&identityReady){
    working(false);
    if(!stale()){
     status.textContent='Ready';
     message('assistant',answer,false,false,true,false,null,spoken,{private:true});
     if(demoCard&&typeof log!=='undefined'&&log.lastElementChild?.dataset.role==='assistant'){
      const row=log.lastElementChild;
      const active=()=>!disposed&&identityReady&&!stale()&&!busy&&!localOnly.checked&&!input.value.trim()&&
       !panel.hidden&&row.isConnected&&log.lastElementChild===row&&driver===window.AureumPageCompanion?.pet;
      try{if(demoCard.mountDemoReview(row,active))scrollLatest();}catch{}
     }
     if(picker&&typeof log!=='undefined'&&log.lastElementChild?.dataset.role==='assistant'){
      const row=log.lastElementChild,controls=element('div','ac-shortcuts');
      controls.dataset.pickButtons='true';
      controls.setAttribute('role','group');controls.setAttribute('aria-label','Review one demo ticket');
      controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-top:6px;overflow:visible';
      const labels={cancel:'Review cancel',modify:'Edit levels',half:'Review half close',close:'Review full close',breakeven:'Breakeven'};
      const render=page=>{
       controls.replaceChildren();
       const add=(label,action,choice,full=false)=>{
        const b=element('button','',label);
        b.type='button';b.dataset.pickAction=action;
        b.style.cssText='min-width:0;justify-content:center;padding:5px;min-height:31px;font-size:12px;white-space:normal';
        if(full)b.style.gridColumn='1 / -1';
        if(choice)b.setAttribute('aria-label',label+' · '+choice.label);
        b.onclick=()=>{
         if(busy||disposed||!identityReady||stale()||!b.isConnected||!row.isConnected)return;
         if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
         if(row!==log.lastElementChild||driver!==window.AureumPageCompanion?.pet||localOnly.checked){
          controls.remove();status.textContent='Ask for the current chart tickets again.';return;
         }
         if(action==='next'||action==='prev')return render(page+(action==='next'?1:-1));
         let next,verify;
         if(action==='refresh')next=command.action==='pick'?command:{action:'pick',filter:'all'};
         else{
          try{
           if(picker.current()&&typeof choice.matches==='function')next=choice.select(action);
          }catch{}
          if(!next||next.action!==action||next.picked!==true){
           status.textContent='Ticket changed. Refresh the list first.';return;
          }
          verify=t=>picker.current()&&choice.matches(t);
         }
         live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
         return tradeTurn(next,stale,false,null,verify);
        };
        controls.append(b);
       };
       const visible=picker.choices.slice(page*3,page*3+3);
       (tradeTurn.replies??=new WeakMap()).set(row,{visible,controls,page,picker,driver});
       for(const [i,choice] of visible.entries()){
        const title=element('div','',(i+1)+'. '+choice.label);
        title.style.cssText='grid-column:1 / -1;white-space:normal;overflow-wrap:anywhere;font-size:12px;margin-top:4px';
        controls.append(title);
        const actions=choice.actions.filter(a=>Object.hasOwn(labels,a));
        for(const action of actions)add(labels[action],action,choice,actions.length===1);
       }
       if(page>0)add('Previous','prev');
       if(page*3+3<picker.choices.length)add('Next','next');
       add('Refresh tickets','refresh',null,true);
       scrollLatest();
      };
      row.append(controls);render(0);
     }
     if(draft&&typeof log!=='undefined'&&log.lastElementChild?.dataset.role==='assistant'){
      const row=log.lastElementChild,controls=element('div','ac-shortcuts');
      controls.dataset.draftButtons='true';
      controls.setAttribute('role','group');controls.setAttribute('aria-label','Unsent demo ticket');
      controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px;overflow:visible';
      const add=(label,next)=>{
       const b=element('button','',label);
       b.type='button';b.dataset.draftAction=next.kind||next.action;
       b.style.cssText='min-width:0;justify-content:center;padding:6px;min-height:34px;font-size:12px;white-space:normal';
       if(next.action==='preview')b.style.gridColumn='1 / -1';
       b.onclick=()=>{
        if(busy||disposed||!identityReady||stale()||!b.isConnected||!row.isConnected)return;
        if(input.value.trim()){status.textContent='Send or clear your draft first.';input.focus();return;}
        let valid=false;
        try{valid=driver===window.AureumPageCompanion?.pet&&row===log.lastElementChild&&draft.current();}catch{}
        if(!valid){controls.remove();status.textContent='Ticket changed. Say “show my draft” again.';return;}
        live?.stopDictation?.();moods?.voice?.stop();clearBacktest();
        return tradeTurn(next,stale,false,draft.current);
       };
       controls.append(b);
      };
      for(const kind of ['market','limit','stop'])if(draft.kind!==kind)
       add('Switch to '+kind,{action:'adjust',kind});
      add('Recheck size',{action:'preview'});
      row.append(controls);scrollLatest();
     }
    }
   }
  }
 }
 // A spoken row number belongs to the last visible page only. It never substitutes
 // for a broker ID, and a general selection cannot infer an action.
 function ticketReply(q,stale,guarded){
  const view=tradeTurn.replies?.get(log.lastElementChild);
  if(!view||!view.controls.isConnected)return;
  const text=q.trim().toLowerCase().replace(/^(?:saturn[, ]+)?(?:please )?/,'').replace(/[.!]$/,'');
  const pick=/^(?:choose|select|review) (?:the )?(?:chart ticket |ticket |number )?(1|2|3|one|two|three|first|second|third)(?: one)?(?: for (cancellation|cancel|half close|full close|breakeven|editing))?$/.exec(text);
  if(!pick)return;
  const i=({1:0,2:1,3:2,one:0,two:1,three:2,first:0,second:1,third:2})[pick[1]];
  const choice=view.visible[i],actions=choice?.actions||[];
  const action=pick[2]?({cancellation:'cancel',cancel:'cancel','half close':'half','full close':'close',breakeven:'breakeven',editing:'modify'})[pick[2]]:
   actions.length===1?actions[0]:null;
  const explain=text=>tradeTurn({action:'clarify',text},stale,guarded);
  if(guarded||localOnly.checked||view.driver!==window.AureumPageCompanion?.pet)
   return explain('Refresh the chart tickets before choosing one.');
  if(!action||!actions.includes(action))return explain('Say “list my chart tickets” again and choose a specific action on a visible row. Nothing sent.');
  let next;
  try{if(view.picker.current())next=choice.select(action);}catch{}
  if(next?.picked!==true||next.action!==action)return explain('The ticket changed. Ask for the current chart tickets again.');
  return tradeTurn(next,stale,false,null,t=>view.picker.current()&&choice.matches(t));
 }
 async function ask(q,voiceCheck=null,trendToken=null){
  // stale(): a person at risk was answered after this request began, so it stops where it is
  const era=typeof careEra==='number'?careEra:0,stale=()=>typeof careEra==='number'&&era!==careEra;
  // a person at risk is answered before anything else, also while something is running (assets/saturn-talk.js)
  if(typeof talk!=='undefined'&&!disposed&&identityReady&&q.trim()){
   talk||=window.AureumSaturnTalk?.create(typeof name==='string'?{name}:undefined)||null;const care=talk?.support?.(q.trim());
   if(care){message.opening=false;message.delivery?.end(message.clockToken);if(typeof deskReview!=='undefined')deskReview?.clear();if(typeof leaveStrategy==="function")leaveStrategy(true);live?.stopDictation?.();moods?.voice?.stop();stopActive();clearRecovery();careEra++;careMute=false;message('user',q.trim(),false);message('assistant',care,false);careMute=asking>1||busy;input.value='';status.textContent='Ready';return;}
  }
  if(busy||!q.trim()||disposed||!identityReady)return;careMute=false;live?.stopDictation?.();q=q.trim();moods?.voice?.stop();clearBacktest();
  const opening=!!message.delivery&&message.opening===true;message.opening=false;
  if(!voiceCheck&&!trendToken&&typeof lengths!=='undefined'&&lengths){
   const updated=lengths.handle(q);
   if(updated){
    input.value='';message('user',q,false);message('assistant',updated,false);
    status.textContent='Ready';message.delivery?.end(message.clockToken);return;
   }
  }
  if(!voiceCheck&&!trendToken&&/^(?:show (?:more|less)|expand (?:that|your answer)|collapse (?:that|your answer))[.!]?$/i.test(q)){
   const toggle=log.lastElementChild?.querySelector?.('.ac-reply-toggle');
   if(toggle&&toggle.getAttribute('aria-expanded')!==String(/^(?:show more|expand)/i.test(q))){
    input.value='';toggle.click();status.textContent='Ready';
    message.delivery?.end(message.clockToken);return;
   }
  }
  if(!voiceCheck&&!trendToken&&typeof chartMarkupTurn==='function'){
   const api=window.AureumPetTasks;
   if(typeof showRemovalChoices==='function'&&showRemovalChoices.actions?.has(log.lastElementChild)){
    const row=log.lastElementChild,{receipt,group,names,stop,selected,browsing,pending}=showRemovalChoices.actions.get(row);
    const pinned=selected();
    const reply=(browsing&&drawingColourReply(q,names,pinned,pending))||removalReply(q,names,pinned,browsing);
    stop();
    showRemovalChoices.actions.delete(row);
    group.remove();
    if(reply){
     const {action,index}=reply;
     const current=row.isConnected&&!localOnly.checked&&!document.hidden&&!panel.hidden&&!document.querySelector('dialog[open]');
     clearRecovery();input.value='';message('user',q,false);
     let steps;
     if(current&&action==='colour'&&api?.namedRemovalChoices?.(receipt,petWorld)?.length===names.length)
      return colourDrawingTurn(api,receipt,names,index,reply.colour);
     if(current&&action==='remove'){
      try{steps=api?.selectNamedRemoval?.(receipt,petWorld,index);}catch{}
     }
     if(current&&(action==='preview'||action==='retry')&&api?.namedRemovalChoices?.(receipt,petWorld)?.length===names.length){
      const summary=api.namedRemovalSummary?.(receipt,petWorld);
      const release=action==='preview'&&summary&&api.previewNamedRemoval?.(receipt,petWorld,index);
      const text=browsing?browseDrawingText(names,release?index:null):release?'Previewing '+names[index]+'. Nothing removed. Say “'+(index===names.length-1?'previous':'next')+'” to compare, “remove that one” to finish removing '+summary+', or “keep it” to cancel.':
       'I couldn’t match just one drawing. Say “show me the first one” to preview, or pick a number to remove.';
      message('assistant',text,false);
      showRemovalChoices(log.lastElementChild,receipt,release?index:null,release||null,browsing);
      status.textContent='Ready';return;
     }
     if(!steps?.length){
      message('assistant',action==='cancel'?(browsing?'Preview closed. All drawings stayed in place.':'Cancelled. I left the drawings in place.'):'I couldn’t verify that choice. Ask again on the original chart.',false);
      status.textContent='Ready';return;
     }
     working(true);
     try{await doSteps(steps);}finally{if(!disposed&&busy)working(false);}
     return;
    }
   }
   const fromLibrary=typeof librarySwingTurn==='function'&&librarySwingTurn(q,api,stale);
   if(fromLibrary)return fromLibrary;
   const swing=typeof swingTurn==='function'&&swingTurn(q,api,stale);
   if(swing)return swing;
   if(typeof drawingUndoTurn==='function'&&drawingUndoTurn(q,api))return;
   const repeated=typeof repeatDrawingTurn==='function'&&repeatDrawingTurn(q,api);
   if(repeated)return repeated;
   if(typeof chartRoutineTurn==='function'){
    const routine=chartRoutineTurn(q,api);
    if(routine)return routine;
   }
   if(typeof drawingPreferenceTurn==='function'&&drawingPreferenceTurn(q))return;
   if(typeof browseDrawingTurn==='function'&&browseDrawingTurn(q,api))return;
   if(typeof showDrawingRestore==='function'&&showDrawingRestore.actions?.has(log.lastElementChild)&&
      /^(?:please )?(?:restore (?:the |my )?(?:removed )?drawings|undo (?:that|the removal))[.!]?$/i.test(q)){
    const result=showDrawingRestore.actions.get(log.lastElementChild)();
    if(result){
     clearRecovery();input.value='';message('user',q,false);message('assistant',result.text,false);
     status.textContent='Ready';return;
    }
   }
   const edit=typeof savedStudyFollowup==='function'&&savedStudyFollowup(q,api);
   if(edit)return chartMarkupTurn(q,edit);
   const existing=typeof existingStudyRequest==='function'&&existingStudyRequest(q,api);
   if(existing)return chartMarkupTurn(q,existing);
   const follow=visiblePanelRequest(q,api);
   if(follow)return chartMarkupTurn(q,follow);
   const intent=api?.chartPanelsIntent?.(q)||api?.chartMarkupIntent?.(q)||api?.chartBatchIntent?.(q,{nativeEdits:chartPage});
   if(intent?.panels)return chartMarkupTurn(q,intent);
   if(intent&&(intent.market||chartPage)){
    const legacy=chartPage&&!intent.market&&!intent.frame&&api.directDrawing?.(q,petWorld)?.[0];
    if(!legacy||!legacy.indicators&&!['drawingGroup','tradeSketch'].includes(legacy.kind))return chartMarkupTurn(q,intent);
   }
  }
  if(typeof chartPage!=='undefined'&&chartPage&&typeof chartPaperTurn==='function'){
   const paper=window.AureumPetTasks?.chartPaperIntent?.(q);
   if(paper)return chartPaperTurn(q,voiceCheck||trendToken?{action:'invalid'}:paper);
  }
  if(!voiceCheck&&!trendToken&&typeof chartPage!=='undefined'&&chartPage&&typeof chartAppearanceTurn==='function'){
   if(typeof chartMarksTurn==='function'){
    const marks=window.AureumPetTasks?.chartMarksIntent?.(q);
    if(marks)return chartMarksTurn(q,marks);
   }
   if(typeof chartDesktopTurn==='function'){
    const desktop=window.AureumPetTasks?.chartDesktopIntent?.(q);
    if(desktop)return chartDesktopTurn(q,desktop);
   }
   if(typeof chartScriptAlertsTurn==='function'){
    const alert=window.AureumPetTasks?.chartScriptAlertsIntent?.(q);
    if(alert)return chartScriptAlertsTurn(q,alert);
   }
   if(typeof chartScriptsTurn==='function'){
    const script=window.AureumPetTasks?.chartScriptsIntent?.(q);
    if(script)return chartScriptsTurn(q,script);
   }
   if(typeof chartRulesTurn==='function'){
    const rules=window.AureumPetTasks?.chartRulesIntent?.(q);
    if(rules)return chartRulesTurn(q,rules);
   }
   if(typeof chartDataTurn==='function'){
    const data=window.AureumPetTasks?.chartDataIntent?.(q);
    if(data)return chartDataTurn(q,data);
   }
   if(typeof chartListsTurn==='function'){
    const lists=window.AureumPetTasks?.chartListsIntent?.(q);
    if(lists)return chartListsTurn(q,lists);
   }
   if(typeof chartStudyTurn==='function'){
    const study=window.AureumPetTasks?.chartStudyIntent?.(q,typeof petWorld==='undefined'?null:petWorld);
    if(study)return chartStudyTurn(q,study);
   }
   if(typeof chartWorkspaceTurn==='function'){
    const setup=window.AureumPetTasks?.chartSetupIntent?.(q);
    const interval=!setup&&window.AureumPetTasks?.chartIntervalIntent?.(q);
    if(setup||interval)return chartWorkspaceTurn(q,setup||interval,!!interval);
   }
   const look=window.AureumPetTasks?.chartLookIntent?.(q);
   const box=!look&&window.AureumPetTasks?.chartBoxIntent?.(q);
   if(look||box)return chartAppearanceTurn(q,look||box,!!box);
  }
  if(typeof chartPage!=='undefined'&&chartPage&&typeof tradeTurn==='function'&&typeof demoTradeRequest==='function'){
   if(typeof ticketReply==='function'){
    const selected=ticketReply(q,stale,!!(voiceCheck||trendToken));
    if(selected)return selected;
   }
   const command=demoTradeRequest(q);
   if(command)return tradeTurn(command,stale,!!(voiceCheck||trendToken));
  }
  if(!voiceCheck&&!trendToken&&typeof chartPage!=='undefined'&&chartPage&&window.AureumSaturnMap?.turn){
   const exchange=window.AureumSaturnMap.turn(q,localOnly.checked?{}:petWorld);
   if(exchange){
    clearRecovery();message('user',q,false,false,true,true);input.value='';working(true);
    let report;
    try{
     if(typeof exchange.then==='function'){
      const read=await interruptibleRead(exchange,15000,()=>window.AureumSaturnMap?.cancelRead?.(exchange));
      report=read.reason==='stop'?'Stopped the market lookup.':read.reason?'The exchange took too long. No new figures confirmed.':read.value;
     }else report=exchange;
    }catch{report='The live exchange connection was interrupted. No current data is available.';}
    if(!disposed&&identityReady){working(false);if(!stale()){status.textContent='Ready';message('assistant',report,false,false,true,true);}}
    return;
   }
  }
  if(!voiceCheck&&!trendToken&&typeof chartPage!=='undefined'&&chartPage&&typeof localOnly!=='undefined'&&!localOnly.checked){
   const drawing=window.AureumPetTasks?.directDrawing?.(q,petWorld);
   if(drawing){
    if((drawing[0]?.kind==='tradeSketch'||drawing[0]?.indicators)&&typeof clearPageRun==='function')clearPageRun();
    window.AureumSaturnPlanner?.release?.(petWorld);
    clearRecovery();message('user',q,false);input.value='';working(true);
    try{await doSteps(drawing,'',null,{text:q,intent:{drawing:q}});}finally{if(!disposed&&busy)working(false);}
    return;
   }
  }
  if(!voiceCheck&&!trendToken&&typeof talk!=='undefined'&&talk&&!talk.caring?.()&&
     /^(?:hello|hey|hi)(?: there)?(?:,? saturn)?[!.? ]*$/i.test(q)&&!session?.waiting?.()&&!coach?.asking?.()){
   talk.hear?.();
   const greeting=talk.instant?.(q)||'Hi, I’m here. What would you like to look at?';
   clearRecovery();message('user',q,false);input.value='';message('assistant',greeting,false);
   status.textContent='Ready';return;
  }
  const timingReply=!voiceCheck&&!trendToken&&(message.delivery?.answer(q)||moods?.voice?.timing?.(q));
  if(timingReply){
   if(typeof talk!=='undefined')talk?.hear();
   clearRecovery();message('user',q,false,false,true,true);
   message('assistant',timingReply,false,false,true,true);
   input.value='';status.textContent='Ready';return;
  }
  const reviewSelection=!voiceCheck&&!trendToken&&typeof pausedMenu!=='undefined'&&pausedMenu?.resolve(q,latestReply);
  if(reviewSelection){
   pendingDeparture?.();talk?.hear();
   if(reviewSelection.id!=='price')deskReview?.follow('');
   if(reviewSelection.id!=='reflection')coach?.heard(q);
   if(reviewSelection.id!=='journal'&&reviewSelection.id!=='feedback')proactive?.leaveTopic?.();
   message('user',q,false,false,true,true);input.value='';
   if(reviewSelection.text){
    message('assistant',reviewSelection.text,false,false,true,!!reviewSelection.silent,null,reviewSelection.speech);status.textContent='Ready';return;
   }
   working(true);
   try{
    let result;
    const quiz=reviewSelection.id==='quiz',epoch=quiz?strategyEpoch:null;
    try{result=await resumeSelectedReview(reviewSelection);}catch{}
    if(disposed||!identityReady||stale())return;
    if(quiz&&(epoch!==strategyEpoch||!vault||localOnly.checked))return;
    const text=result?.text||'That review is no longer available. Ask “what can I resume?” for the current list.';
    const personal=['reflection','journal','goal','feedback','quiz','page'].includes(reviewSelection.id);
    message('assistant',text,false,false,true,personal);
    if(quiz&&result?.view)log.lastElementChild?.append(window.AureumSaturnStrategy.render(result.view,document,command=>{
     if(!busy&&!disposed&&identityReady&&vault&&!localOnly.checked&&strategyEpoch===epoch)ask(command);
    }));
    status.textContent='Ready';
   }finally{if(!disposed)working(false);}
   return;
  }
  // Resolve a short answer against the visible chart question or review
  // before interpreting it as a new chart command.
  const choosingChart=typeof chartPage!=='undefined'&&chartPage&&typeof latestReply!=='undefined'&&
   (window.AureumSaturnPlanner?.routeDestination?.(voiceCheck||trendToken?'':q,petWorld,latestReply)||
    window.AureumSaturnPlanner?.routeReview?.(voiceCheck||trendToken?'':q,petWorld,latestReply)||
    !!window.AureumSaturnPlanner?.explainedPlan?.(voiceCheck||trendToken?'':q));
  // A visible question can give a short answer like “M5” or “21” a
  // different meaning from an independent command on the same chart.
  const chartReply=!choosingChart&&!voiceCheck&&!trendToken&&typeof chartPage!=='undefined'&&chartPage&&typeof latestReply!=='undefined'&&
   (window.AureumSaturnMtf?.ownsIntervalReply?.(q,petWorld,latestReply)||window.AureumSaturnMtf?.ownsReadingChange?.(q,petWorld)?'interval':
    window.AureumSaturnIndicators?.ownsPeriodReply?.(q,petWorld,latestReply)?'period':
    window.AureumSaturnControl?.ownsStepReply?.(q,petWorld,latestReply)?'screen':null);
  const refreshDesk=!voiceCheck&&!trendToken&&!choosingChart&&!chartReply&&typeof deskReview!=='undefined'&&deskReview?.refreshTurn?.(q);
  const recordedDesk=!refreshDesk&&typeof deskReview!=='undefined'&&deskReview?.follow(voiceCheck||trendToken||choosingChart||chartReply?'':q);
  const pausedPage=!voiceCheck&&!trendToken&&typeof pagePauseTurn==='function'&&pagePauseTurn(q);
  if(pausedPage){
   talk?.hear();message('user',q,false);input.value='';
   await pausedPage();return;
  }
  if(typeof coach!=='undefined')coach?.heard(q);
  const unasked=typeof proactive!=='undefined'&&proactive?.heard(q);
  if(unasked){
   if(typeof leaveStrategy==="function")leaveStrategy();
   clearRecovery();message('user',q,false);input.value='';
   if(!unasked.pending){message('assistant',unasked.text,false,false,true,true);status.textContent='Ready';return;}
   working(true);status.textContent='Checking the latest quote…';
   try{
    let cancel;
    const stopped=new Promise(resolve=>{cancel=resolve;});
    const answer=await stoppable(()=>Promise.race([unasked.pending,stopped]),()=>{
     cancel(null);proactive?.leaveTopic?.();return true;
    },'Stop checking');
    if(!disposed&&identityReady&&!stale()&&answer?.text)message('assistant',answer.text,false,false,true,true);
   }finally{
    if(!disposed){working(false);if(!stale())status.textContent='Ready';}
   }
   return;
  }
  // "Go back" inside a guided reflection refers to the previous question.
  const practice=!voiceCheck&&!trendToken&&typeof coach!=='undefined'&&coach?.practiceFollowup?.(q);
  if(practice){
   if(typeof leaveStrategy==="function")leaveStrategy();
   talk?.hear();clearRecovery();message('user',q,false,false,true,true);input.value='';
   message('assistant',practice.text,false,false,true,true);status.textContent='Ready';return;
  }
  // a statement about the writer's own life is never taken for a desk question (assets/saturn-talk.js)
  const mine=!voiceCheck&&!!window.AureumSaturnTalk?.personal?.(q);
  const reflection=brain?.reflectionTurn?.(q);
  if(reflection){if(typeof leaveStrategy==="function")leaveStrategy();
   clearRecovery();message('user',q,false,false,true,true);input.value='';
   message('assistant',reflection.text,false,false,true,true);status.textContent='Ready';return;
  }
  brain?.releaseJournalTopic?.(q);
  pendingDeparture?.();
  // follow-ups and bad moments (assets/saturn-talk.js): it is told of every message, so an old one is never taken for the last
  if(typeof talk!=='undefined'){talk||=window.AureumSaturnTalk?.create(typeof name==='string'?{name}:undefined)||null;talk?.hear();}
  if(refreshDesk){
   message('user',q,false);input.value='';working(true);
   try{
    const result=await refreshDesk.run();
    if(disposed||!identityReady||stale())return;
    message('assistant',result,false);status.textContent='Ready';
   }finally{if(!disposed)working(false);}
   return;
  }
  if(recordedDesk){
   clearRecovery();message('user',q,false);input.value='';
   message('assistant',recordedDesk,false);status.textContent='Ready';return;
  }
  // An uninterrupted opening exchange cannot have started a chart draft.
  // Keep subsequent task turns on their normal path so their owners see them.
  if(opening&&!voiceCheck&&!trendToken&&!choosingChart&&!chartReply&&!mine&&!carriedRequest&&
     !session?.on?.()&&!session?.waiting?.()&&!coach?.asking?.()&&!lastTask&&!history.length&&!talked.length){
   const fast=talk?.instant?.(q);
   if(fast){
    clearRecovery();message('user',q,false);message('assistant',fast,false);
    message.opening=true;input.value='';status.textContent='Ready';moods?.outcome('success');return;
   }
  }
  message.delivery?.stage('Local routing');
  // rules read from a Library document, approved, checked and previewed (assets/saturn-strategy.js): the reader's own private workspace only
  const strategy=!choosingChart&&!chartReply&&window.AureumSaturnStrategy&&!voiceCheck&&!trendToken&&vault&&!localOnly.checked&&window.AureumSaturnStrategy,ruled=strategy&&strategy.turn(q,petWorld,libraryApi);
  if(ruled){
   const requestEpoch=strategyEpoch;
   window.AureumSaturnPlanner?.release?.(petWorld);window.AureumSaturnMtf?.release(petWorld);handoffGeneration++;clearPageRun();clearRecovery();reader?.reset();message('user',q,false);input.value='';working(true);
   let done=null;try{done=await runChartTask(ruled,strategy);}catch{}
   if(disposed||!identityReady)return;
   if(stale()||strategyEpoch!==requestEpoch||localOnly.checked||!vault){working(false);return;}
   const text=done?.text||'That didn’t work just now. Nothing was changed.';
   message('assistant',text,false,true,true,true);const row=log.lastElementChild,span=row?.querySelector('span');if(span){layOut(span,text);row.classList.add('ac-rich');}
   // the card carries the document's words: it is never saved, spoken or sent anywhere
   if(done?.view)row?.append(strategy.render(done.view,document,command=>{if(!busy&&!disposed&&identityReady)ask(command);}));
   status.textContent='Ready';working(false);return;
  }
  window.AureumSaturnStrategy?.release?.(petWorld);
  // the chart and screen by words: type, layout, scroll, dates, replay, panels (assets/saturn-control.js)
  // a request the established chart commands understand whole is theirs (assets/pet-tasks.js ownsRequest)
  const comparison=!choosingChart&&!chartReply&&chartPage&&!voiceCheck&&!trendToken&&window.AureumSaturnIndicators?.ownsComparison?.(q,petWorld);
  const older=window.AureumPetTasks;
  const taskRoute=!choosingChart&&!chartReply&&chartPage&&!voiceCheck&&!trendToken&&older?.chartRequest?.(q,petWorld);
  const kept=!choosingChart&&!chartReply&&!comparison&&(taskRoute?taskRoute.owns():!!older?.ownsRequest?.(q));
  const controlPage=window.AureumPageCompanion;
  const ruledView=!choosingChart&&(!chartReply||chartReply==='screen')&&!comparison&&!kept&&chartPage&&!voiceCheck&&!trendToken&&window.AureumSaturnControl?.turn(q,{doc:document,page:controlPage,previewScope:petWorld,
   pendingTarget:()=>window.AureumSaturnPlanner?.pendingTarget?.(petWorld),
   cancelled:()=>disposed||!identityReady||stale()||window.AureumPageCompanion!==controlPage});
  if(kept||ruledView||choosingChart)window.AureumSaturnIndicators?.release?.(petWorld);
  if(choosingChart&&!window.AureumSaturnMtf?.pausedReview?.(petWorld))window.AureumSaturnMtf?.release?.(petWorld);
  if(comparison)window.AureumSaturnControl?.drop?.(petWorld);
  if(ruledView){
   window.AureumSaturnPlanner?.release?.(petWorld);window.AureumPetTasks?.releaseSetupEvent?.(petWorld);handoffGeneration++;clearPageRun();clearRecovery();reader?.reset();message('user',q,false);input.value='';working(true);
   let done=null;try{done=await runChartTask(ruledView,window.AureumSaturnControl);}catch{}
   if(disposed||!identityReady)return;
   if(stale()){working(false);return;}
   const text=done?.text||'That didn’t work just now. Check the chart.';
   message('assistant',text,false,true,true,false,null);lastTask=text;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);return;
  }
  // several chart parts in one message, and the talk about that plan (assets/saturn-planner.js)
  const planner=!kept&&chartPage&&!voiceCheck&&!trendToken&&window.AureumSaturnPlanner;
  const basicPlan=t=>taskRoute&&t===q?taskRoute.basic():older?.plan?.(t);
  // an indicator of the reader's own, made from plain words, previewed, then applied on "approve" (assets/saturn-indicators.js)
  const indicators=!choosingChart&&(!chartReply||chartReply==='period')&&!kept&&chartPage&&!voiceCheck&&!trendToken&&window.AureumSaturnIndicators;
  const made=indicators&&indicators.turn(q,petWorld,{plan:basicPlan,planner:t=>{const r=window.AureumSaturnPlanner?.parse?.(t);return !!(r?.ok&&!r.asks?.length&&r.spec.items.some(x=>x.kind==='signal'));}});
  if(made){
   planner?.release?.(petWorld);window.AureumPetTasks?.releaseSetupEvent?.(petWorld);handoffGeneration++;clearPageRun();clearRecovery();reader?.reset();message('user',q,false);input.value='';working(true);
   let done=null;try{done=await made.run();}catch{}
   if(disposed||!identityReady)return;
   if(stale()){working(false);return;}
   const text=done?.text||'That didn’t work just now. Nothing was changed that I can confirm.';
   message('assistant',text,false,true,true,false,null);const span=log.lastElementChild?.querySelector('span');if(span){layOut(span,text);log.lastElementChild.classList.add('ac-rich');}
   lastTask=text;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);return;
  }
  // what an older command understands whole stays with it; its answer is kept, so it is never asked twice
  let earlySetup,earlyContext;
  const readSetup=()=>earlySetup!==undefined?earlySetup:
    (earlySetup=taskRoute?taskRoute.setup():older?.setupReviewTurn?.(q,petWorld)||older?.setupTurn?.(q,petWorld)||null);
  const readContext=()=>earlyContext!==undefined?earlyContext:
    (earlyContext=taskRoute?taskRoute.context():older?.planContext?.(q,petWorld)||null);
  // a reading across timeframes, and drawing it, come first (assets/saturn-mtf.js)
  const planned=!choosingChart&&planner&&window.AureumSaturnMtf?.turn(q,petWorld)||planner&&planner.turn(q,petWorld,{asked:()=>/approv/i.test(latestReply),context:()=>readSetup()||readContext(),plan:()=>basicPlan(q)});
  if(planned){
   window.AureumPetTasks?.releaseSetupEvent?.(petWorld);handoffGeneration++;clearPageRun();clearRecovery();message('user',q,false);input.value='';working(true);
   let done=null;try{done=await runChartTask(planned,planner);}catch{}
   if(disposed||!identityReady)return;
   if(stale()){working(false);return;}
   const text=done?.text||'That didn’t work just now. Nothing was changed that I can confirm.';
   message('assistant',text,false,true,true,false,null);const span=log.lastElementChild?.querySelector('span');if(span){layOut(span,text);log.lastElementChild.classList.add('ac-rich');}
   lastTask=text;context();status.textContent='Ready';moods?.outcome(done?.ok?'success':'error');working(false);return;
  }
  planner?.release?.(petWorld);
  // Resolve short field names against a pending point question before general
  // commands. A guarded study preview must still take its own validation path.
  const field=!voiceCheck&&chartPage&&/^(?:(?:please|use|the) )?(open|high|low|close)(?:,? please)?[.!?]*$/i.exec(q);
  const trendResponse=field&&trendAnswer(field[1].toLowerCase());
  const setupReply=trendResponse?[trendResponse]:!voiceCheck&&chartPage&&readSetup();
  if(trendToken&&setupReply?.[0]?.token!==trendToken){
   clearTrendHelp();status.textContent='The point question changed. Nothing was edited.';return;
  }
  if(chartPage&&!setupReply)window.AureumPetTasks?.releaseSetupEvent?.(petWorld);
  if(setupReply){
   handoffGeneration++;clearRecovery();message('user',q,false);input.value='';working(true);
   await doSteps(setupReply);return;
  }
  const handoff=chartPage&&/^(review|resume|cancel|pause|help with|explain step \d+ in|check readiness of|check target for|restore target for|undo edit to|redo edit to|compare edits to|inspect changes in|revert step \d+ in|bookmark edits to|restore bookmark in|preview undo in|preview bookmark in|restore step \d+ from bookmark in|(?:undo|redo) \d+ edits to|review omitted steps in|reset edits to|map steps in|audit risks in|review view changes in|keep current zoom in|simplify switches in|limit zoom runs to \d+ in|trace save at step \d+ in|skip save at step \d+ in|keep (?:first|last) save per layout in|stop before layout load in|review drawings in|set marks at step \d+ to (?:daily|weekly|both) in|deduplicate levels in|skip drawing at step \d+ in|review replay in|exclude readings during replay in|set replay at step \d+ to \d+ days? ago in|check panel coverage in|transpose grid at step \d+ in|deduplicate panels at step \d+ in|keep only [a-z0-9 /.-]{1,40} panels at step \d+ in|pin current market at step \d+ in|sort panels by interval at step \d+ in|set [a-z0-9 /.-]{1,40} panel to \d+[mhdw] at step \d+ in|review panels in|change panel \d+ market to [a-z0-9 /.-]{1,40} at step \d+ in|append panel [a-z0-9 /.-]{1,40} \d+[mhdw] at step \d+ in|align panels to \d+[mhdw] at step \d+ in|cross markets and intervals at step \d+ in|swap panels \d+ and \d+ at step \d+ in|drop panel \d+ at step \d+ in|set panel \d+ to \d+[mhdw] at step \d+ in|review indicators in|find indicator conflicts in|skip indicator step \d+ in|protect existing indicators in|(?:match readings to panels|order readings by panels|keep panel markets|keep shared readings) at step \d+ in|check reading coverage in|lead with [a-z0-9 /.-]{1,40} readings in|alternate markets in|review readings in|skip reading at step \d+ in|restore original reading \d+ in|group readings by market in|deduplicate readings in|(?:prioritize|skip) (?:news|price|trend|levels) readings in|limit readings per market to \d+ in|remove screenshots from|stop before outputs in|stop before removals in|stop after step \d+ in|remove saves from|remove readings from|keep charts only in) chart handoff[.!?]*$/i.exec(q);
  const studyRequest=chartPage&&/^(.{1,128}) chart handoff[.!?]*$/i.exec(q);
  if(studyRequest&&(studyEditPattern.test(studyRequest[1].toLowerCase())||shortStudyEdit(studyRequest[1].toLowerCase()))){
   input.value='';await carryOn(studyRequest[1].toLowerCase());return;
  }
  if(handoff){input.value='';await carryOn(handoff[1].toLowerCase());return;}
  if(chartPage&&/\bchart\s+handoff\b/i.test(q)&&!/\b(?:my notes|my files|my materials?|my documents|my library|my pdfs?|my playbook|search library)\b/i.test(q)){
   handoffGeneration++;
   status.textContent='Unrecognized chart handoff request. Nothing applied. Say “help with chart handoff” for available commands.';return;
  }
  if(chartPage)handoffGeneration++;
  clearPageRun();
  if(reader){
   if(localOnly.checked&&/\b(?:my notes|my files|my materials?|my documents|my library|my pdfs?|my playbook|my uploads|my uploaded pdfs?|the (?:materials?|files?|pdfs?|documents?) i sent you|what did i upload about|related reading|library term|search library|check library)\b/i.test(q)){
    status.textContent='Private Library lookup is unavailable in page-only mode.';return;
   }
   if(reader.handle(q)){brain?.clearMistakeFocus?.();if(localOnly.checked){status.textContent='Private Library unavailable in page-only mode.';return;}input.value='';clearRecovery();return;}
   reader.reset();
  }
  if(typeof libraryTurn==='function'&&!voiceCheck&&!trendToken&&await libraryTurn(q,stale))return;
  if(siteChoices(q))return;
  if(chartPage&&/^(?:please )?(?:run (?:the |my )?(?:current |selected )?chart backtest|(?:review|prepare|preview) (?:the )?chart backtest(?: setup)?)[?!. ]*$/i.test(q)){
   clearRecovery();message('user',q,false);input.value='';stageBacktest();return;
  }
  if(brain&&lastDesk&&Date.now()-lastTopicAt>=1800000)lastDesk=null;
  const contextual=chartPage&&!voiceCheck&&readContext();
  if(contextual){
   clearRecovery();message('user',q,false);input.value='';working(true);await doSteps(contextual);return;
  }
  const habitChartContext=chartPage&&context(false);
  let focus=brain?.respond(q,habitChartContext&&habitChartContext.market,lastDesk,habitChartContext?.frame??null,habitChartContext);
  // the coach takes what the older learning left, and answers questions about the whole memory itself
  // a session waiting for its numbers keeps them
  const numbers=session?.waiting()&&!coach?.asking()&&/\d|percent|\b(?:one|two|three|four|five)\b/i.test(q);
  // the older mistake review that cannot run hands the sentence on
  if(typeof coach!=='undefined'&&!numbers&&(!focus||coach?.goalFallback?.(q,focus)||/^Private mistake review is unavailable/.test(focus.text||'')||!focus.steps&&/\b(?:know about me|remember about me|everything about me|your memory|my memory)\b/i.test(q))){
   const coached=coach?.turn(q,coachContext());
   // a saved chart preference or session heads-up is memory too: an answer about what is remembered keeps naming it
   const held=coached&&/^Chart preference: .*?Session heads-up: [^.]*\./.exec(focus?.text||'')?.[0];
   if(held&&held!=='Chart preference: none. Session heads-up: off.')focus=/^Nothing yet\./.test(coached.text)?focus:{...coached,text:coached.text+'\n'+held};
   else if(coached)focus=coached;
  }
  if(mine&&/^Private mistake review is unavailable/.test(focus?.text||''))focus=null;
  if(focus?.text||focus?.steps){
   if(focus.resetTopic)lastDesk=null;
   if(focus.private)refreshGreeting();
   clearRecovery();message('user',q,false);input.value='';
   if(focus.steps){working(true);await doSteps(focus.steps);}
   else {message('assistant',focus.text,false,false,true,focus.private);status.textContent='Ready';
    if(focus.private&&focus.reading&&!localOnly.checked)reader?.offerTopic?.(focus.reading);
   }
   return;
  }
  if(!mine&&!focus&&extra&&window.AureumCompanionMore.match(q)&&!localOnly.checked){const kept=input.value;input.value='';if(await extra.ask(q))return;if(stale())return;input.value=kept;}
  if(message.delivery&&!opening&&!voiceCheck&&!trendToken&&!mine&&!session?.on?.()&&!session?.waiting?.()&&!coach?.asking?.()){
   const social=talk?.instant?.(q);
   if(social){
    clearRecovery();message('user',q,false);message('assistant',social,false);
    input.value='';status.textContent='Ready';moods?.outcome('success');return;
   }
  }
  message.delivery?.stage('Page context and local answers');
  const current=context(),plannedUrl=location.href,plannedTarget=pageTarget(current);
  const isStatus=/^(?:done|status|finished)[?!. ]*$/i.test(q);
  const normalized=q.toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
  const nav=/^(?:open|go to|switch to|take me to) (?:the )?(.+)$/.exec(normalized);
  const target=nav&&Object.hasOwn(navigation,nav[1])?navigation[nav[1]]:null;
  if(target){openSiteLink(target);return;}
  const chartFacts=/^(?:(?:show(?: me)?|what is|what's) )?(?:(?:the|my|this|active|current) )?(chart layout|active chart|chart indicators)$/.exec(normalized);
  const info=chartFacts&&chartPage?(chartFacts[1]==='chart layout'?(current.layout?'Chart layout: '+current.layout+(current.layout===1?' chart':' charts'):'Chart layout is not loaded.'):
   chartFacts[1]==='active chart'?(current.activeChart?'Active chart: '+current.activeChart:'The active chart is not loaded.'):
    (current.ready===false?'Chart indicators are not loaded.':current.indicators?.length?'Chart indicators: '+current.indicators.join(', '):'No chart indicators are visible.')):null;
  const denied=/^(?:place|submit|execute|cancel|close|modify) (?:a |an |the |my )?(?:live |broker |real )?(?:order|position)(?: |$)/.test(normalized);
  const idea=window.AureumCompanionAvatar.asksForIdea?.(q);
  const study=idea&&chartPage&&window.AureumPageCompanion?.study?.();
  const answer=moods?.coach?.answer(q);
  // "no, I meant silver", "back to gold": the earlier request again with one thing changed, shown as it was read
  const said=q,again=!voiceCheck&&!answer&&talk?.rewrite(q,message.replayAllowed?latestReply:'',{replayAllowed:!!message.replayAllowed});
  if(again?.text){clearRecovery();message('user',q,false);message('assistant',again.text,false,false,true,false,null,null,again.replay?{replay:true,slow:again.slow===true}:null);input.value='';status.textContent='Ready';return;}
  if(again?.ask)q=again.ask;
  const heard=()=>{message('user',said,false);if(again?.note)message('assistant',again.note,false);};
  // the desk's own figures (assets/pet-desk.js): answered here, never sent to a planner, never saved as chat
  const skills=window.AureumPetDesk,tasks=window.AureumPetTasks;
  // tasks first (assets/pet-tasks.js): done here on the device, never sent to a planner
  // a trading session comes first: what he waits for, a trade about to be taken (assets/companion-session.js)
  if(session&&!answer&&!info&&!target&&(!denied||session.on())){
   const starting=brain&&!session.on();
   let told=null;working(true);try{told=await session.answer(q);}catch{}
   if(disposed||!identityReady)return;
   if(stale()){working(false);return;}
   if(told){clearRecovery();message('user',q,false);input.value='';if(starting&&session.on()){const tip=brain.recap?.(true);if(tip)message('assistant',tip,false,false,true,true);}message('assistant',told,false);const laid=log.lastElementChild?.querySelector('span');if(laid){layOut(laid,told);log.lastElementChild.classList.add('ac-rich');}status.textContent='Ready';moods?.outcome('success');working(false);live?.mine();return;}
   working(false);
  }
  if(!voiceCheck&&!trendToken&&!again&&!focus&&!answer&&!idea&&!denied&&live?.on()){
   const quick=spokenCourtesy(q);
   if(quick){
    clearRecovery();heard();input.value='';message('assistant',quick,false);
    status.textContent='Ready';moods?.outcome('success');return;
   }
  }
  // The task and desk parsers run back to back. Resolve their shared
  // reference only after any session response has finished.
  let reference;
  const deskReference=()=>reference===undefined?(reference=seen()):reference;
  const steps=!mine&&!again?.pass&&!focus&&!answer&&!idea&&!denied&&!target&&!info&&tasks?.plan(q,deskReference());
  if(steps){
   talk?.did(q,'do');clearRecovery();heard();input.value='';working(true);status.textContent='Doing it…';
   return await doSteps(steps,'',voiceCheck);
  }
  const deskAsk=!mine&&!again?.pass&&!answer&&!idea&&!denied&&!target&&!info&&(focus?.ask||skills?.parse(q,deskReference()));
  if(deskAsk&&tasks)tasks.fill(deskAsk,petWorld.load());
  // small talk and a bad day go to the conversation when there is one; the ready answer stands by for when it cannot be reached
  let small='';
  if(deskAsk&&skills.small(deskAsk)&&!localOnly.checked&&(who.u==='owner'||privateChat.checked)){
   // A courtesy response is local. Do not make a live caller wait for a planner.
   try{small=await skills.answer(deskAsk);}catch{}
   if(small&&live?.on()&&!stale()&&!disposed&&identityReady){
    clearRecovery();heard();input.value='';message('assistant',small,false);status.textContent='Ready';return;
   }
  }
  if(stale())return;
  const plain=()=>{message('assistant',small,false);const said=log.lastElementChild?.querySelector('span');if(said){layOut(said,small);log.lastElementChild.classList.add('ac-rich');}offer(skills.next(deskAsk));status.textContent='Ready';};
  if(deskAsk&&!small){
   talk?.did(q,'read',deskAsk);clearRecovery();heard();input.value='';working(true);status.textContent='Reading the desk…';
   let text=null;
   try{
    const task=(deskReview&&['price','levels'].includes(deskAsk.intent)?deskReview:skills).answer(deskAsk);
    const read=await interruptibleRead(task,12000);
    if(read.reason){
     working(false);
     if(!disposed&&identityReady&&!stale()){
      status.textContent='Ready';
      message('assistant',read.reason==='stop'?'Stopped the lookup.':'The market data took too long. I couldn’t verify a current reading.',false);
     }
     return;
    }
    text=read.value;
   }catch{}
   if(disposed||!identityReady)return;
   if(stale()){working(false);return;}
   talk?.outcome?.(!!text&&!window.AureumSaturnTalk?.unreadable?.(text),text?(text.trim().match(/^[\s\S]*?\.(?=\s|$)/)||[text.trim()])[0]:'the desk figures could not be read just then');
   if(text||!brain){lastDesk=deskAsk;lastTopicAt=Date.now();brain?.remember(deskAsk,chartPage&&current.market);}message('assistant',text||'I couldn’t read that just now. Try again in a moment.',false);
   const said=text&&log.lastElementChild?.querySelector('span');if(said){layOut(said,text);log.lastElementChild.classList.add('ac-rich');
    if(who.u==='owner'&&typeof foldReply==='function')foldReply(log.lastElementChild,q,text,true,lengths?.value);
    endDue=false;log.scrollTop=Math.max(0,log.lastElementChild.offsetTop-6);}
   offer(text?skills.next(deskAsk):skills.next(null));
   if(text&&reader&&!panel.hidden&&!localOnly.checked&&panel.dataset.view!=='files')reader.related(deskAsk.market,deskAsk.intent,(subject,search)=>{
    const row=log.lastElementChild;
    if(!row||row.dataset.role!=='assistant')return;
    let box=row.querySelector('.ac-next');
    if(!box){box=element('div','ac-next');row.append(box);}
    const b=element('button','','Check my notes');b.type='button';b.title='Search private Library for '+subject;
    b.onclick=()=>{if(!busy&&!disposed&&identityReady&&!localOnly.checked&&row.isConnected)search();};box.append(b);
   });
   status.textContent='Ready';moods?.outcome(text?'success':'error');working(false);return;
  }
  const words=!voiceCheck&&!answer&&!idea&&!deskAsk&&!target&&!info&&talk?.reply(q,{lastAnswer:message.replayAllowed?latestReply:''});
  if(words){clearRecovery();message('user',q,false);message('assistant',words,false);input.value='';status.textContent='Ready';moods?.outcome('success');return;}
  const local=answer|| (idea?(study&&moods?.coach?.discuss(study))||window.AureumCompanionAvatar.nextIdea(current):denied?'I cannot place, cancel or change orders. Use your broker controls for orders, or ask me to review a historical simulation.':
   target?'That destination is not available from this page or account. Use the site navigation to check access.':
   isStatus?(lastTask||'No verified task has completed on this page.'):info||
   !mine&&(chartReport(q)||window.AureumCompanionLibrary?.quickAnswer?.(q,current))||
   (localOnly.checked?'No local action matches this request. Try “what can you see?”, “current market and timeframe”, or open an available workspace.':null));
  if(local){
   // A display-only answer must not wait for, create, or get appended to a saved chat.
   clearRecovery();message('user',q,false);message('assistant',local,false);input.value='';status.textContent='Ready';moods?.outcome('success');return;
  }
  working(true);let firstSaved=false,talkInput;
  const speaking=!!live?.on();
  try{
   message.delivery?.stage('Chat preparation');
   talkInput=await prepareTalk(q,!small);
   if(!talkInput||localOnly.checked){
    if(!disposed&&identityReady&&!stale())status.textContent='Stopped before planning. No page actions requested.';
    working(false);return;
   }
   firstSaved=talkInput.firstSaved;
   if(disposed||!identityReady||stale()){working(false);return;}
  }catch(e){
   if(disposed||!identityReady){working(false);return;}
   if(small){clearRecovery();message('user',q,false);input.value='';plain();working(false);return;}if(speaking&&live?.on())live.reply('I could not open the chat. No page action was requested.');status.textContent='Could not open private chat. Your draft is still here. '+e.message;working(false);
    // every message gets a reply, also the second one while the saved chats stay out of reach
    if(typeof message!=='function'||window.AureumSaturnTalk?.unread(q))offerHelp(false,q);
    else{message('user',q,false);message('assistant','I didn’t catch that one, and the free-form helper is not reachable just now. I can still answer these:',false);offerHelp(true,q);}input.focus({preventScroll:true});return;}
  const exactRetry=restoredPrompt&&q===failedPrompt;
  const recent=(exactRetry&&history.at(-1)?.role==='user'&&history.at(-1)?.text===q.slice(0,600)?history.slice(0,-1):history).slice(-6);
  clearRecovery();if(!exactRetry)message('user',q,true,!firstSaved);input.value='';
  status.textContent='Planning…';
  const generation=pageGeneration;
  let planReady=false;
  try{
   const now=talkInput.now;
   if(disposed||!identityReady)return;
   message.delivery?.stage('Planner response');
   const length=typeof lengths!=='undefined'&&lengths?.value;
   const p=await getPlan({action:'hyperionPlan',prompt:q,talk:true,...(live?.on()?{aloud:true}:length&&length!=='default'?{replyLength:length}:{}),...(who.u==='owner'||own&&privateChat.checked?{turns:talked}:{}),...(now?{now}:{}),...(privateChat.checked?{allowHostedChat:true}:{}),context:JSON.stringify({activePage:current,lastTask:lastTask.slice(0,350),recent:recent.slice(-5).map(x=>({...x,text:x.text.slice(-400)}))}).slice(0,3500)});
   if(disposed||!identityReady||stale())return;
   if(generation!==pageGeneration)return;
   message.delivery?.stage('Result handling');
   if(!p){lastTask='Stopped planning. No workspace actions were applied.';message('assistant',lastTask,false);offerRecovery(q);status.textContent='Planning stopped';return;}
   if(!Array.isArray(p.actions))throw Error('Invalid plan.');
   planReady=true;if(p.source==='ai'&&p.reply&&!p.actions.length)keepTalk(q,p.reply);
   if(p.actions.some(a=>a?.type==='runChartBacktest')){
    // A proposed run is never a completed action, and a combined plan must not
    // change the chart or scope before asking for review.
    if(p.actions.length===1&&Object.keys(p.actions[0]).length===1)stageBacktest();
    else{message('assistant','Prepare the chart in separate steps, then request a backtest review. No workspace action was taken.',false);status.textContent='No backtest started';}
    return;
   }
   // Action plans speak through their execution results. A planner's draft
   // can claim success even if the chart changed or a tool is unavailable.
   if(!p.actions.length&&p.reply){
    message('assistant',p.reply);
    if(who.u==='owner'&&p.source==='ai'&&typeof foldReply==='function')foldReply(log.lastElementChild,q,p.reply,false,length);
   }
   if(p.actions.length&&(plannedUrl!==location.href||plannedTarget!==pageTarget())){
    pageNotice('Page selection changed during planning. No steps applied.');return;
   }
   if(p.actions.length>1&&!p.actions.some(a=>a?.type==='ictDesk'||a?.type==='ictTool')){
    await startPageRun(p.actions);return;
   }
   let unsupported=[];
   for(const a of p.actions){
    if(disposed||!identityReady)return;
    if(!a||typeof a.type!=='string')throw Error('Invalid workspace action.');
    if(who.u==='fred'&&a.type==='ictDesk'){await vault?.flush();if(disposed||!identityReady)return;location.assign('/#ict');return;}
    if(who.u==='fred'&&a.type==='ictTool'){if(!window.AureumAtassaICT)throw Error('ICT workspace unavailable');lastTask=await window.AureumAtassaICT.execute(a,api);message('assistant',lastTask);continue;}
    if(a.type==='page'){
     if(!destinations.has(a.route)||!linkAllows(a.route))throw Error('This destination is not available from this page or account.');
     lastTask='Opening '+a.route+'.';message('assistant',lastTask);await vault?.flush();if(disposed||!identityReady)return;location.assign(a.route);return;
    }
    const adapter=window.AureumPageCompanion;
    const result=adapter?await adapter.execute(a):null;
    if(disposed||!identityReady||stale()||generation!==pageGeneration)return;
    if(typeof result==='string'&&result.trim()){lastTask=result;message('assistant',result);context();}
    else unsupported.push(a.type);
   }
   if(unsupported.length){
    const partial=unsupported.length<p.actions.length;
    lastTask=talk?.unsupported?.(q,partial,!!chartPage)||(partial?
     'Some steps may have run. Check the page before asking for any missing changes.':
     'I couldn’t confirm that action here. Ask “what can you see?” to check the available page controls.');
    message('assistant',lastTask);
   }
   if(!p.actions.length&&!p.reply)message('assistant','Ready for your next request.');
   status.textContent='Ready';moods?.outcome(unsupported.length?'error':'success');
  }catch(e){
   if(disposed||!identityReady)return;
   if(small&&!planReady){plain();return;}
   let own='';
   if(!planReady&&!localOnly.checked&&extra&&!stale()){
    const controller=new AbortController();
    planning=controller;stop.hidden=false;status.textContent='Trying a local reply…';
    const limit=setTimeout(()=>controller.abort(),3500);
    try{
     const interrupted=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(''),{once:true}));
     own=await Promise.race([interrupted,extra.fallback(q,controller.signal)]);
    }catch{/* A missing local model must not block chat. */}
    finally{
     clearTimeout(limit);
     if(planning===controller){planning=null;stop.hidden=true;}
    }
   }
   if(disposed||!identityReady||stale())return;
   if(own){clearRecovery();lastTask=own;message('assistant',own,false);status.textContent='Ready';return;}   // this computer's own AI, when it has one
   lastTask='Request failed: '+String(e.message||e);const unread=!planReady&&window.AureumSaturnTalk?.unread(q);
   message('assistant',unread&&window.AureumSaturnTalk.troubled(q)?window.AureumSaturnTalk.fallback(q):lastTask,false);status.textContent='Request failed';
   // only a request that never got a plan is safe to ask again (assets/saturn-recover.js)
   if(!planReady&&!unread&&typeof talk!=='undefined')talk?.outcome?.(false,'the helper that plans requests could not be reached, so nothing was run',q);
   if(!planReady)offerHelp(true,q);
   if(!planReady)offerRecovery(q); // After a plan starts executing, replay might repeat an action.
   moods?.outcome('error');
  }
  finally{working(false);}
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
  // Handle private follow-ups before the ordinary Ask path can save or send them.
  // Reserve explicit excerpt searches even when results just closed.
 // older requests stay hidden until they have all ended (message() below)
 if(name==='Saturn'){
  message.delivery=chatDeliveryClock(()=>window.performance?.now?.()??Date.now(),()=>moods?.voice?.clearTimings?.());
  message.opening=!latestReply&&!history.length&&!talked.length;
 }
 ask=(answer=>async(...args)=>{
  asking++;
  const clock=message.delivery,ownTurn=!busy&&identityReady&&!disposed;
  const token=asking===1&&!busy&&identityReady&&!disposed&&!args[1]&&!args[2]?clock?.begin():null;
  if(clock){if(!token)clock.end(message.clockToken);message.clockToken=token;}
  try{return await answer(...args);}
  catch{
   if(ownTurn&&!disposed&&identityReady&&!careMute){
    // Never replay a failed turn. A tool may have completed before its reply failed.
    try{if(busy)working(false);}catch{busy=false;root.dataset.working='false';submit.disabled=false;}
    status.textContent='Ready for another question';
    try{message('assistant','I couldn’t finish that reply. Check the chart before repeating an action. You can ask me another question now.',false,false,true,true);}catch{}
   }
  }
  finally{
   clock?.end(token);
   if(message.clockToken===token)message.clockToken=null;
   if(!--asking&&!busy)careMute=false;
  }
 })(ask);
  function typedLibraryFollowup(raw){
   if(typeof pausedMenu!=='undefined'&&pausedMenu?.owns(raw,latestReply))return false;
   if(typeof coach!=='undefined'&&coach?.ownsPractice?.(raw))return false;
   if(typeof chartPage!=='undefined'&&chartPage&&typeof latestReply!=='undefined'&&
      (window.AureumSaturnPlanner?.ownsDestination?.(raw,petWorld,latestReply)||window.AureumSaturnPlanner?.ownsReview?.(raw,petWorld,latestReply)))return false;
   if(typeof vault!=='undefined'&&vault&&!localOnly.checked&&window.AureumSaturnStrategy?.hasFollowup?.(raw,petWorld))return false;
   const q=raw.trim().replace(/^(?:(?:hey\s+)?saturn[,:]?\s+)?(?:please,?\s+)?(?:(?:can|could|would) you\s+)?(?:please,?\s+)?/i,'');
   const scope=String.raw`(?:these|those|my|(?:the )?(?:current|displayed)|the)\s+(?:excerpts|passages|(?:private )?(?:library )?results)`;
   const prefix=new RegExp('^(?:in|within)\\s+'+scope+'[,:]?\\s+(?:find|look for|search for)\\s+','i');
   const search=new RegExp('^search\\s+'+scope+'\\s+for\\s+','i');
   const privateSearch=prefix.test(q)||search.test(q)||new RegExp('^(?:find|look for|search for)\\s+.*\\b(?:in|within)\\s+'+scope+'\\b','is').test(q);
   const canonical=prefix.test(q)||search.test(q)?'find '+q.replace(prefix,'').replace(search,'')+' in these excerpts':
    q.replace(new RegExp('\\s+(?:in|within)\\s+'+scope+'(?:,? please| for me)?[.?!]*$','i'),' in these excerpts');
   const find=/^(?:find|look for|search for)\s+(?:(exact|spoken|speech-friendly) (?:wording )?)?["“]([^"”]+)["”] in these excerpts$/i.exec(canonical);
   const legacy=privateSearch&&!/["“”]/.test(q)&&/^(?:find|look for|search for) (?:in (?:these|the) (?:passages|excerpts|results) .{1,90}|.{1,90} in (?:these|the) (?:passages|excerpts|results))[.!?]*$/i.test(q);
   const command=q.toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'').replace(/ please$/,'');
   const pair=/^compare (?:the )?displayed (?:passages|results|excerpts) (\w+) (?:and|with) (\w+)$/.exec(command);
   const number=/^(?:go to |show me |show |open )?(?:the )?(?:match (?:number )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)|(first|second|third|last) match)$/.exec(command);
   const directions={
    'next match':'next','previous match':'previous','next matching file':'nextFile','previous matching file':'previousFile',
    'only quoted matches':'quotes','quoted matches only':'quotes','include surrounding matches':'all',
    'all matches':'all','where is this match':'locate','open matching excerpt':'locate','clear excerpt search':'clear',
    'shared terms':'shared','terms only in a':'left','terms only in b':'right','open source a':'sourceA','open source b':'sourceB'
   };
   const short=command.replace(/^(?:show me |show |go to |take me to )?(?:the )?/,'');
   const question=command.replace(/’/g,"'").replace(/^(?:tell|show) me (?=which |where |what |is )/,'')
    .replace(/^(?:show me|tell me|give me) /,'show ');
   const compareCitations=/^(?:compare|check|review|preview|what do|which rules do|what chart rules do) (?:the )?(?:(?:chart |closed candle )?(?:rules|conditions|requirements) (?:in|from|for) )?(?:citations?|passages?) #?\d+\b/.test(question)&&
    (/\bcitations?\b/.test(question)||/\bchart (?:rules|conditions|requirements)\b/.test(question));
   const citationList=/\b(?:citations?|passages?) ((?:#?\d+)(?:(?:, ?(?:and )?| (?:and|with|vs) )(?:citation |passage )?#?\d+)*)(?: (?:share|have in common))?$/.exec(question);
   const citationFollow=/^which citations (?:require|mention|specify|support) .+$/.test(question)||/^(?:which (?:chart )?(?:rules|conditions|requirements) (?:are shared|failed|are unmet|are unknown|appear in (?:all|some) citations)|what (?:is|was) (?:shared|in common|unique to citation #?\d+)|what did citation #?\d+ (?:say|require)|(?:show|explain|open|inspect) (?:the )?(?:(?:chart |citation )?coverage(?: gaps)?|(?:failed|shared|unknown|unique) (?:chart )?(?:rules|conditions|requirements)|(?:evidence for )?(?:citation|condition) #?\d+)|which citations (?:support|mention|require) condition #?\d+)$/.test(question);
   const approvedCitations=reading.followup?.citationReview;
   if(/^(?:(?:start|begin) (?:a |the )?(?:private |citation )?teach[ -]?back(?: for (?:condition|citation) #?\d+)?|quiz me on (?:these|the approved) citations)$/.test(question)){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation comparison first.':
     reading.followup({action:'chartCitations',question,history:{teach:true}});
    return true;
   }
   const rehearse=/^rehearse (?:the |my |this )?(?:citation |approved )?checklist\b/.test(question);
   const manualReview=!rehearse&&/\b(?:citation|requirements?|condition) checklist\b|^(?:(?:inspect|show|undo|next) (?:my |the last |last )?manual check\b|mark (?:condition|wording)\b|mark (?:rsi|close|ema)\b.* (?:checked|reviewed|unresolved|open)$)/.test(question)||
    approvedCitations&&reading.contains(approvedCitations.box)&&/^(?:what(?:'s| is) left to check|show unresolved checks|turn (?:this|these requirements) into a checklist|mark (?:it|that|this|this check) (?:as )?(?:checked|reviewed|unresolved|open))$/.test(question);
   if(manualReview){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation comparison first.':
     reading.followup({action:'chartCitations',question,history:{manual:true}});
    return true;
   }

   if(approvedCitations&&reading.contains(approvedCitations.box)){
    const phrase=question.replace(/^(?:so|okay|ok|and|then|well)[, ]+/, '').replace(/\b(?:for me|in these excerpts|from these passages)$/,'').trim();
    const target=/\b(condition|citation|passage) #?(\d+)\b/.exec(phrase);
    const point=/^(?:go to|jump to|show|explain|repeat|read) (?:the )?(?:point #?(\d+)|(last) point)$/.exec(phrase);
    const kind=point?'jump':
     /^(?:how (?:far off|close) (?:was|is) (?:it|this|that|condition #?\d+)|how far (?:was|is) (?:it|this|that|condition #?\d+) (?:from|off) (?:the )?(?:threshold|boundary)|(?:show|what was|what is|what's) (?:the )?(?:recorded )?(?:gap|margin)(?: for (?:this|that|condition #?\d+))?)$/.test(phrase)?'margin':
     /^(?:does equality count|would equality (?:count|pass|be enough)|is equality enough|what if (?:they were equal|it was equal|it was exactly on the boundary))(?: for (?:that|this|condition #?\d+))?$/.test(phrase)?'equality':
     /^(?:what (?:would (?:have|need) to|needs to) change(?: for (?:this|that|it|condition #?\d+) to (?:pass|qualify))?|what would it take (?:for (?:this|that|condition #?\d+) )?to pass)$/.test(phrase)?'change':
     /^(?:why|why is that|how come|what makes you say that|why (?:did|does) (?:it|that|this|condition #?\d+) (?:fail|pass)|why that first)$/.test(phrase)?'why':
     /^(?:show |quote |give me |where are )?(?:me )?(?:the |those )?(?:exact |actual )?(?:original |supporting |source )?(?:lines?|wording|quotes?)(?: for (?:that|this|citation #?\d+|condition #?\d+))?$/.test(phrase)||/^(?:where did (?:that|this) come from|where does it say that)$/.test(phrase)?'quote':
     /^(?:what else|next point|next issue|go on|keep going|what about the next one)$/.test(phrase)?'next':
     /^(?:previous point|go back one point|previous issue)$/.test(phrase)?'back':
     /^(?:what (?:am i missing|did i miss|have i missed|is missing|is still unclear)|what's missing)(?: (?:in|from) (?:citation|passage) #?\d+)?$/.test(phrase)?'missing':
     /^(?:what (?:should i|do i|would you) (?:check|look at|verify|review) first|where (?:do|should) i start)(?: (?:in|for) (?:citation|passage) #?\d+)?$/.test(phrase)?'first':
     /^(?:what|which (?:passages?|citations?)) (?:contradicts?|conflicts? with|disagrees? with) (?:this|that|it|(?:citation|passage|condition) #?\d+)$/.test(phrase)?'conflict':
     /^(?:(?:explain|summarize|break down|walk me through) (?:this|that|it|all passages|these (?:passages|citations)|(?:condition|passage|citation) #?\d+)(?: in (?:plain english|simple terms|plain language))?|what does (?:this|that|it) mean|in plain english)$/.test(phrase)?'plain':null;
    if(kind){
     if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
     input.value='';live?.stopDictation?.();
     status.textContent=localOnly.checked?'Private comparison unavailable.':reading.followup({action:'chartCitations',question,history:{dialogue:{kind,target,point:point?.[1]||point?.[2],reset:/\b(?:all passages|these passages|these citations)\b/.test(phrase)}}});
     return true;
    }
   }
   const markerFilter=/^(?:preview|show|mark|filter|narrow) (?:the )?citation markers? (.+)$/.exec(question);
   const markerCompare=/^(?:compare (?:earlier .*markers\b|(?:citation )?markers? #?\d|.*(?:vs|versus|with|and) .*after .*markers)|(?:undo|change) marker (?:comparison|group)|(?:show|inspect) .* in marker group\b)/.test(question);
   const markerAfter=markerCompare?'compare':/^(?:what happened|what changed|compare|show)\b.*\bafter (?:the |these |those |selected |my )?(?:citation )?(?:markers?|closes)\b/.test(question);
   const markerProof=markerAfter||/^(?:show citation marker #?\d+|why did citation marker #?\d+ qualify|(?:why|explain|inspect|show evidence for) (?:the |this )?(?:citation )?marker(?: #?\d+)?|(?:how fresh are|how old are|are) (?:the |these )?citation markers(?: still current)?|(?:show|check) (?:citation )?marker (?:evidence|freshness))$/.test(question);
   if(markerProof&&(approvedCitations&&reading.contains(approvedCitations.box)||question.includes('citation'))||markerFilter&&!/^#?\d+$/.test(markerFilter[1])){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation history first.':
     reading.followup({action:'chartCitations',question,history:markerProof?{proof:true,after:markerAfter}:{markers:'filter',filter:markerFilter[1]}});
    return true;
   }
   const markers=/^(preview|show|mark|undo|remove) (?:the )?(?:(all|latest|earliest|selected) )?(?:citation markers?|citation matches|verified citation closes)$/.exec(question);
   if(markers){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    const mode=/^(undo|remove)$/.test(markers[1])?'undo':markers[2]||'all';
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation history first.':
     reading.followup({action:'chartCitations',question,history:{markers:mode}});
    return true;
   }
   const historyMiss=/^(?:(?:show|explain|find|inspect|what was|which was|list) )?(?:the )?(?:(?:best|closest|first|earliest|oldest|newest|latest|previous|older|next|newer) )?(?:(?:citation|historical|history) )?(?:near[ -]miss(?:es)?|partial match(?:es)?|smallest gap)(?: for (?:condition|citation) #?\d+| breakdown)?$/.test(question)||
    /^(?:(?:show|explain) (?:the )?limiting conditions|which condition (?:limited the result|failed most often|held it back)|what held it back|(?:what failed|which condition failed) (?:there|here)|(?:inspect|explain|show|why did) (?:this|that|selected) (?:bar|candle)(?: fail)?|(?:inspect|explain|show|what failed on|which condition limited|what held back) history (?:bar|candle) (?:#?\d+|(?:on|at) \d{4}-\d\d-\d\d(?: \d\d:\d\d(?::\d\d)?)?(?: utc)?))$/.test(question);
   if(historyMiss&&(approvedCitations&&reading.contains(approvedCitations.box)||/\b(?:citation near|history candle|historical near)\b/.test(question))&&!/^show history bar #?\d+$/.test(question)){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation comparison first.':
     reading.followup({action:'chartCitations',question,history:{miss:true}});
    return true;
   }
   const historyQuery=rehearse?question.replace(/^rehearse (?:the |my |this )?(?:citation |approved )?checklist\b/,"preview citation history"):question;
   const historyStart=/^(?:preview|check|review|test|scan) (?:the )?(?:citation history|historical (?:citation|chart) (?:matches|requirements)|approved citations|these citations)(?: for citations? ([\d#, and]+?))?(?: (?:over|in|on|for) (?:the )?last (\d+) (?:closed |completed )?(?:bars?|candles?))?$/.exec(historyQuery);
   const historical=/^(?:(?:show|inspect|explain) (?:the )?)?(?:(?:earliest|first|latest|previous|older|newer|next) )?(?:(?:false|true|uncheckable) )?(?:citation match|history bar(?: #?\d+)?|citation history results)$/.test(question);
   if(rehearse||historyStart||historical||/^(?:preview|check|review|scan|test) citation history\b/.test(question)){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    const selection=historyStart?.[1];
    const validList=!selection||/^#?\d+(?:(?:, ?(?:and )?| and )#?\d+)+$/.test(selection);
    status.textContent=localOnly.checked||!approvedCitations||!reading.contains(approvedCitations.box)?'Approve a private citation comparison first.':
     (!historyStart&&!historical)||!validList?'Try “Preview citation history for citations 1 and 2 over the last 20 closed bars”.':
     reading.followup({action:'chartCitations',question,history:historical?{inspect:true}:{rehearsal:rehearse,scope:selection?.match(/\d+/g).map(Number),depth:Number(historyStart[2]??20)}});
    return true;
   }
   const together=/^(?:can|why can't|why cannot|why do) conditions? #?\d+ (?:and|with|vs) (?:condition )?#?\d+ (?:both )?(?:hold together|be true|conflict|overlap)$/.test(question)||/^(?:(?:which|what) (?:of the |of these )?(?:approved |chart )?(?:requirements|conditions|rules|citations) (?:can|could|do) (?:hold|work|be true|apply) together|(?:show|find|explain) (?:the )?(?:compatible requirements|compatible citations|common range|joint requirements)|(?:can|could|why can['’]t|why cannot|why do|why don['’]t) citations? #?\d+ (?:and|with|vs) (?:citation )?#?\d+ (?:both )?(?:hold together|be true(?: together)?|work together|conflict|disagree|overlap)|(?:what remains (?:if (?:i|we) (?:omit|exclude|leave out)|without|if)|what if (?:i|we) (?:omit|exclude|leave out)|leave out|exclude|omit|what remains after excluding) (?:citation #?\d+|source #?\d+|(?:file|source) .{1,120})(?: is left out)?)$/.test(question);
   const citationConflict=together||approvedCitations?.conflictFollow?.(question)||/^(?:(?:show|explain|inspect|list|compare|check|find) (?:the )?(?:(?:citation|chart|source|rule) )?(?:conflicts?|conflicting (?:rules|conditions)|conflict #?\d+|polarity|bounds|exceptions?|qualifiers?)(?: (?:for|in|between|across) citations? #?\d+(?: (?:and|with|vs) (?:citation )?#?\d+)?)?|do citations? #?\d+ (?:and|with|vs) (?:citation )?#?\d+ (?:conflict|disagree|contradict each other)|which (?:citations|chart rules|conditions) (?:conflict|disagree)|are there (?:any )?(?:conflicts|exceptions))$/.test(question);
   const citationCorrection=/^(?:i meant|use|choose) (?:citation|character) #?\d+$/.test(question)||/^(?:(?:replace|change|swap) (?:citation|passage) #?\d+\b.*|(?:cancel|discard) (?:the )?(?:citation )?correction|restore previous citations|show citation changes|what changed in the comparison|explain the correction)$/.test(question);
   if((citationConflict||citationCorrection)&&(approvedCitations&&reading.contains(approvedCitations.box)||/\bcitations?\b/.test(question))||compareCitations||citationFollow&&(approvedCitations&&reading.contains(approvedCitations.box)||/\bcitations?\b/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup?'Open private Library results first.':
     compareCitations&&!citationList?'Choose citation numbers, for example “Compare chart rules in citations 1 and 2”.':
     reading.followup({action:'chartCitations',together,conflict:citationConflict,correct:citationCorrection,ids:compareCitations?citationList[1].match(/\d+/g).map(Number):null,question});
    return true;
   }
   const crossSession=reading.followup?.ruleReview;
   if(/^(?:show (?:the )?original overlay evidence|(?:recheck|compare|review) (?:the |my )?(?:ema |library )?overlay(?: evidence)?|what changed (?:in|since) (?:the |my )?overlay)$/.test(question)&&
      (crossSession?.closedOnly||/library overlay|overlay evidence/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!crossSession?.closedOnly||!reading.contains(crossSession.box)?'Open the original Library review.':
     reading.followup({action:'ruleReview',mode:'overlayRecovery',question});
    return true;
   }
   const orderChoice=/^[ab] then [ab] within \d+ (?:closed )?bars?$/.test(question);
   const orderHelp=/^(?:(?:show|explain|inspect) (?:the )?(?:partial matches|partial match|first failed step|sequence timing|sequence order|sequence gaps|sequence freshness|late matches|missed deadline)|(?:which|what) step failed first|why did (?:it|this attempt) fail|was (?:it|step 2) (?:late|too early|out of order)|how old is (?:this|the) sequence evidence|what went wrong)(?: (?:for|in) (?:sequence )?attempt \d+)?$/.test(question);
   if(orderChoice||orderHelp&&(crossSession?.ordered||question.includes('sequence'))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!crossSession?.ordered||!reading.contains(crossSession.box)?'Preview a selected sequence first.':
     orderChoice&&!crossSession.clarify?'Preview two unordered conditions again before choosing an order.':
     reading.followup({action:'ruleReview',mode:'diagnose',question});
    return true;
   }
   const orderStart=/^(?:preview|check|review|test) (?:the |my |this |selected )?(?:ordered |quoted |closed[ -](?:bar|candle) |chart )?sequence(?: in (?:this|the selected) (?:quote|passage))?$/.test(question);
   const orderFollow=/^why did (?:this|the) sequence (?:fail|time out|pass)$/.test(question)||/^(?:(?:show|explain|inspect|trace) )?(?:the |this )?(?:(?:previous|older|next|newer|latest|first|earliest) )?(?:sequence (?:attempt(?: \d+)?|evidence|results)|(?:confirmed|timeout|incomplete|uncertain)(?: sequence| attempt)?)$/.test(question);
   if(orderStart||orderFollow&&(crossSession?.ordered||question.includes('sequence'))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup?'Open private Library results and select a passage.':
     orderStart?reading.followup({action:'sourceChart',closed:true,ordered:true}):
     !crossSession?.ordered||!reading.contains(crossSession.box)?'Preview a selected sequence first.':
     reading.followup({action:'ruleReview',mode:'ordered',question});
    return true;
   }
   const missQuestion=/^(?:(?:show|find|explain|which was|what was|when was|why was|were there|list) )?(?:the |any |a )?(?:(?:first|last|latest|newest|oldest|earliest|previous|older|newer|next|closest) )?(?:checklist )?near[ -]miss(?:es)?(?: by rule| breakdown| for rule #?\d+)?$/.test(question)||
    /^(?:why did (?:this|that|it|(?:checklist )?bar \d+) (?:fail|miss)|why was (?:this|that|it|(?:checklist )?bar \d+) a near miss|what failed (?:here|on (?:checklist )?bar \d+)|which rules? failed(?: (?:here|on (?:checklist )?bar \d+|most often))?|which rule (?:caused|had) (?:the )?most near misses|(?:compare|show|what changed (?:on|in)) (?:the |with the )?(?:prior|previous|earlier|later|following|next|adjacent|neighboring|neighbouring|prior and later) (?:closed )?(?:bars?|candles?))$/.test(question);
   if(missQuestion&&(crossSession?.depth&&reading.contains(crossSession.box)||/\b(?:near[ -]miss(?:es)?|checklist bar)\b/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!crossSession?.depth||!reading.contains(crossSession.box)?'Preview a private same-bar checklist first.':
     reading.followup({action:'ruleReview',mode:'miss',question});
    return true;
   }
   const jointStart=/^(?:preview|check|compare|review|show|find|when did|did|which|do|were)\b/.test(question)&&
    /\b(?:same[ -](?:closed )?(?:bar|candle)|simultaneous (?:chart |closed )?(?:rules|conditions|checklist)|(?:rules|conditions) (?:coincide[d]?|(?:pass|match|hold|met) (?:together|simultaneously))|all (?:the |these )?(?:conditions|rules) (?:met|match|pass|hold))\b/.test(question);
   const jointFollow=/^(?:show |explain |go to )?(?:the )?(?:(?:first|earliest|latest|last|previous|older|next|newer) (?:joint|simultaneous) match|checklist bar \d+|(?:unknown|unresolved) checks|(?:latest|last) (?:closed )?(?:bar|candle) checklist|same[ -]bar checklist)$/.test(question);
   if(jointStart||jointFollow){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    const windowSize=/\b(?:last|past) (\d+) (?:closed |completed )?(?:bars?|candles?)$/.exec(question);
    const inspect=crossSession?.depth&&reading.contains(crossSession.box)&&(!/\d/.test(question)||jointFollow)&&!windowSize&&!/^preview /.test(question);
    status.textContent=localOnly.checked||!reading.followup?'Open private Library results and select a passage.':
     inspect?reading.followup({action:'ruleReview',mode:'joint',question}):
     jointFollow?'Preview a same-bar checklist first.':
     !windowSize&&/\d/.test(question)?'Specify the last 1 to 100 closed bars.':
     reading.followup({action:'sourceChart',closed:true,depth:windowSize?Number(windowSize[1]):20});
    return true;
   }
   const crossQuestion=/^(?:(?:show |go to |show the )?(?:previous|older|next|newer|first|earliest|oldest|last|latest|most recent) (?:crossing|cross|crossover)|(?:show |explain )?(?:crossing evidence|crossings|prior and current values|the latest transition)|(?:how many|when|why|did|was|what|which) (?:[^\r\n]{0,100}\b)?(?:cross(?:ed|es|ings?|over)?)\b.{0,60})(?: for rule #?\d+)?$/.test(question);
   if(crossQuestion&&(crossSession?.closedOnly&&reading.contains(crossSession.box)||/\brule #?\d+\b.*\bcross|crossing evidence/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!crossSession?.closedOnly||!reading.contains(crossSession.box)?'Open a private closed-candle review first.':
     reading.followup({action:'ruleReview',mode:'crossing',question});
    return true;
   }
   const closedRequest=/^(?:do|does|did|is|are|check|test|compare|show|review|preview|which|how)\b/.test(question)&&
    /\b(?:closed|completed)[ -](?:candle|bar)s?\b/.test(question)&&
    /\b(?:quote|rules?|source|passage|library|document|requirements?|material|excerpt|file)\b/.test(question);
   if(closedRequest){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup?'Open private Library results and select a passage.':
     reading.followup({action:'sourceChart',closed:true});
    return true;
   }
   const indicatorSession=reading.followup?.indicatorReview;
   const activeIndicators=indicatorSession&&reading.contains(indicatorSession.box);
   const requirementComparison=/^(?:compare|check|preview) (?:all requirements|these alternatives|this pair|this requirement|requirement #?\d+)(?: with| against| on) (?:the |my |the current |my current )?(?:chart|panel|chart settings)$/.test(question);
   const evidenceTurn=/^(?:next unresolved requirement|which requirements are missing|(?:focus on|choose|inspect|show evidence for) requirement #?\d+|(?:next|previous) (?:requirement|alternative)|show approved evidence|which (?:of (?:these|the) )?(?:requirements?|alternatives?|options?) (?:match|matches|matched)(?: (?:my|the|this) (?:chart|panel))?|what was checked|why did (?:it|this requirement) (?:fail|match)|show (?:its|the focused) evidence)$/.test(question);
   if(activeIndicators&&indicatorSession.recheckIntent?.(question)||requirementComparison||evidenceTurn&&(activeIndicators||/requirement|alternative|approved evidence/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup||!activeIndicators&&!requirementComparison?'Review indicator requirements in a selected private quote first.':
     reading.followup({action:'indicatorReview',question});
    return true;
   }
   const indicatorQuestion=/\b(?:indicators?|studies|ema|sma|wma|hma|rsi|atr)\b/.test(question)&&
    /\b(?:conflicts?|contradict\w*|compatible|incompatible|coexist|clash|duplicate\w*|same copy|different lengths|separate copies|work together)\b/.test(question)||
    /^(?:review|compare|check|explain) (?:the |these |my )?indicator requirements$/.test(question)||question==='count indicator copies';
   const clarification=/^(?:(?:compare|explain|review|why|do|can) (?:the )?requirements? \d+|keep (?:only )?requirement \d+|(?:use|assume|try) (?:one copy|the same copy|separate copies|two copies)|(?:undo|reset) (?:the |my )?(?:last )?interpretations?|show all requirements)\b/.test(question);
   if(indicatorQuestion&&(reading.followup||/library|quote|passage|indicator requirements/.test(question))||clarification&&reading.followup&&(activeIndicators||question!=='show all requirements')||activeIndicators&&/^(?:what (?:is missing|evidence is missing|is unclear|should i clarify)|which (?:ones conflict|requirements conflict)|why|show (?:evidence|the source|missing evidence)|undo (?:my |the )?(?:last )?choice|do (?:they|these) conflict|how many (?:indicator )?(?:copies|studies|indicators)(?: do i need| are needed)?|count (?:indicator )?copies)$/.test(question)){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup||!activeIndicators&&!indicatorQuestion?'Select a private quote and review indicator requirements first.':
     reading.followup({action:'indicatorReview',question});
    return true;
   }
   const reviewSession=reading.followup?.ruleReview;
   const reviewMode=/^(?:choose|select) (?:study|candidate) #?\d+\b/.test(question)&&reviewSession?'candidates':
    /^(?:show|inspect|explain|compare|which|what|why|is) (?:the |my )?(?:(?:indicator |study )?(?:candidates|copies|matches)|(?:indicator |study )?candidate #?\d+|study #?\d+|study is selected|studies (?:match|are eligible)|(?:is )?study #?\d+ (?:eligible|hidden|unavailable|selected|blocked))$/.test(question)?'candidates':
    /^(?:which indicators? (?:are|is) (?:still )?(?:missing|unresolved|left)|(?:show|review) (?:my |the )?indicator (?:gaps|progress)|what indicator (?:should i review|is) next)$/.test(question)?'studyProgress':
    /^(?:(?:preview|request|take|compare|show|approve) (?:a |the )?(?:new|fresh|another|second|updated) (?:chart )?(?:reading|snapshot)|(?:recheck|refresh|check again|compare again)(?: (?:these |the |my |those )?rules)?)$/.test(question)?'refresh':
    /^(?:what (?:has )?changed(?: since (?:the )?(?:last|previous|first) reading)?|compare (?:the |both |my )?(?:last two |two |approved )?readings|which rules changed|how did (?:it|the readings) change)$/.test(question)?'changes':
    /\b(?:closest|nearest|smallest gap|least short)\b/.test(question)&&/\b(?:rules?|criterion|criteria|threshold|unmet|one|miss|condition)\b/.test(question)?'nearest':
    /^(?:what (?:is |remains |was |is still )?(?:unknown|uncertain|missing|unsupported|unverified|not checked)|(?:what|which|show|explain) (?:the |any )?(?:qualifiers|exceptions|unsupported lines|evidence gaps|support is missing|rules (?:are|were) (?:uncertain|unsupported|not checked))|why (?:was|is) (?:this |the )?(?:quote|passage) (?:blocked|excluded))$/.test(question)?'unknown':
    /^(?:why|how|what|which|show|explain|cite|did|where|tell|give)\b/.test(question)&&
    (/\brule #?\d+\b/.test(question)||/^(?:why did (?:it|that) (?:fail|pass)|show (?:the )?(?:evidence|source|supporting evidence)(?: for (?:it|that))?|how far off was it|why that one)$/.test(question))?'detail':null;
   if(reviewMode&&(reviewSession&&reading.contains(reviewSession.box)||/\b(?:rule #?\d+|nearest unmet|closest unmet|approved readings|new chart reading|preview a new reading|indicator gaps|indicator progress|indicator candidates|study candidates)\b/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reviewSession||!reading.contains(reviewSession.box)?'Select a private quote and preview its rules first.':
     reading.followup({action:'ruleReview',mode:reviewMode,question});
    return true;
   }
   const studyQuestion=/\b(?:indicators?|studies|ema|sma|wma|hma|rsi|atr)\b/.test(question)&&
    /\b(?:quote|rules?|source|passage|library|document|requirements?|material|excerpt|file)\b/.test(question)&&
    /^(?:what|which|do|does|is|are|check|compare|show|review|preview|am|how)\b/.test(question);
   const sourceChart=/\b(?:charts?|chart conditions|current market|market conditions)\b/.test(question)&&
    /\b(?:quote|rules?|source|passage|library|document|requirements?|criteria|material|excerpt|file)\b/.test(question)&&
    /^(?:how|does|do|is|are|would|compare|check|test|review|preview|show|apply|what|which|see|tell)\b/.test(question)&&
    /\b(?:meets?|matches|match|compare|satisfy|satisfies|check|test|review|preview|apply|fit|pass|fail|hold|against|line up|stack up|follow|comply)\b/.test(question);
   if(sourceChart||studyQuestion){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    input.value='';live?.stopDictation?.();
    status.textContent=localOnly.checked||!reading.followup?'Open private Library results and select a passage.':
     reading.followup({action:'sourceChart'});
    return true;
   }
   const resultView=reading.followup?.resultView;
   const resultOpen=resultView&&reading.contains(resultView.view);
   const summary=/^(?:(?:summari[sz]e|recap) (?:the |my |these |all )?(?:results|plan)|what passed and (?:what )?failed|which (?:checks|steps) are blocked|what evidence is missing|what(?:'s| is) still pending)$/.test(question)||
    /^(?:summari[sz]e|recap|review|show|give) (?:me )?(?:(?:a|the|my|these|all|this|current|approved|checklist|plan|private) )*(?:checks|check results|check summary|results summary|plan results|summary of (?:my |the |all |approved )*checks)$/.test(question)||
    /^(?:which (?:checks|steps) (?:passed|failed|are waiting|are missing evidence)|what (?:failed|passed|is missing|is still blocked|should i review first|is blocking (?:the|my) plan)|(?:do i have|is there) (?:complete|enough) evidence|how many checks (?:passed|failed|ran)|is (?:the )?(?:plan )?evidence complete)$/.test(question)||
    /^compare (?:the )?(?:approved )?(?:checks?|check results|results (?:for|of) steps|step) #?\d+ (?:and|with|vs) /.test(question);
   const resultTopic=/\b(?:fail(?:ed|ure)?|pass(?:ed)?|result|criterion|threshold|gap|difference|actual|required(?: amount)?|needs? to pass|how much|depend(?:s|ent|ents)?|prerequisite|recheck|check next|verify next|still needs?|blocked|waiting|stopped|held up|far off|shortfall|downstream|affected|evidence|verdict|what happened|source step|blocks?)\b/.test(question);
   const resultQuery=/^(?:and|why|what|which|how|where|who|did|does|is|was|are|were|compare|explain|show|cite|tell|give|what's)\b/.test(question);
   const aboutCheck=/\b(?:steps? #?\d+|it|this|that|plan|check|prerequisite|failed|stopped|recheck|check next|verify next|actual|criterion|verdict|threshold|downstream|what happened)\b/.test(question);
   if(summary&&(resultView||/\b(?:approved checks|check summary|plan results|check results|compare checks? #?\d+)\b/.test(question))||resultQuery&&((resultOpen&&(resultTopic&&aboutCheck||/^(?:what about|and|explain|cite|show) step \d+$/.test(question)))||
      resultTopic&&/\b(?:checklist plan|plan result|approved check|steps? #?\d+)\b/.test(question)&&/\b(?:fail(?:ed)?|actual|verdict|recheck|plan result|approved check)\b/.test(question))){
    if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
    live?.stopDictation?.();input.value='';
    if(localOnly.checked)resultView?.revoke();
    status.textContent=localOnly.checked||!resultOpen?'Open a private checklist plan to inspect recorded checks.':
     resultView.answer(question,summary)||'Answer shown in private results.';
    return true;
   }
   const subject='(?:this|that|the|the current|the selected) (?:match|passage|quote|quotation|excerpt|selection)';
   const about=pattern=>new RegExp('^(?:'+pattern.replaceAll('@',subject)+')$').test(question);
   let detail=null;
   if(about('(?:which|what) (?:file|source|document) (?:is|was) @ from|where (?:did @ come from|is @ from)|(?:show |cite |explain )(?:the )?source (?:of|for) @|cite @|where did (?:this|that) come from'))detail='source';
   else if(about('where exactly is @|(?:show |explain )(?:the )?(?:location|character range|offsets) (?:of|for) @|what page is @ on|where (?:does @ start|does @ end)'))detail='location';
   else if(about('is (?:this|that|the match|this match|that match|it) (?:inside|in|part of) (?:the |this )?(?:quote|quotation|quoted passage)|(?:show |explain )(?:the )?quote boundaries|where does (?:the |this )?quote start and end'))detail='boundary';
   else if(about('(?:show |read )(?:the )?(?:full |original |exact )?(?:quote|quotation|quoted passage)(?: for @)?|what (?:exactly )?does @ say'))detail='quote';
   else if(about('what (?:comes|came|is) (?:right |immediately )?before @|show (?:the )?text before @'))detail='before';
   else if(about('what (?:comes|came|is) (?:right |immediately )?after @|show (?:the )?text after @'))detail='after';
   else if(about('show (?:the )?(?:surrounding )?context (?:of|for|around) @|show @ in context|what (?:comes|came|is) before and after @|show surrounding context'))detail='context';
   const stepQuestion=question.replace(/ (?:in|from|of) (?:this|that|the|the selected|the current) (?:quote|passage|excerpt)$/,'');
   const follow=reading.followup?.hasPlan?.()&&/^(?:(why (?:do i (?:have|need) to do|must i do|is)|(?:can|could|may|should) i skip|what if i skip|what (?:comes|is) after|what (?:comes|is) before|how long does) (it|this|that|(?:this|that) (?:one|step)|(?:the )?(?:first|last) (?:one|step)|step \w+)(?: first| take| instead)?|(?:no[, ]+)?(?:i meant|i mean|actually,?|sorry,? i meant|what about) step (\w+)(?: instead)?|(what else can i (?:do|start)(?: first| instead)?|can i start somewhere else|why first|why that one))$/.exec(
    stepQuestion.replace(/^what does (.+) (?:require|depend on)$/,'what comes before $1'));
   const phrase=follow?.[1]||follow?.[4]||'';
   const turn=follow?{intent:follow[3]?null:phrase.includes('skip')?'skip':phrase.startsWith('how long')?'time':
    phrase.endsWith('after')?'next':/before|require|depend/.test(phrase)?'before':/else/.test(phrase)?'instead':'why',
    position:phrase==='why first'?'first':follow[2]?.match(/first|last/)?.[0]}:null;
   const priorityStep=/^(?:(?:preview|put|move|try) step (\w+) (?:first|at the front)|(?:prioriti[sz]e|give priority to|preview prioriti[sz]ing|(?:show|preview) (?:an? |the )?alternative order prioriti[sz]ing) step (\w+)|what if (?:i |we )?(?:do |prioriti[sz]e )?step (\w+) (?:goes |comes )?first)$/.exec(stepQuestion);
   const priority=priorityStep?'choose':/^undo (?:the |last )?priority(?: preview| change)?$/.test(stepQuestion)?'undo':
    /^(?:clear|reset) (?:the )?priority(?: preview)?$/.test(stepQuestion)?'clear':
    /^(?:(?:show|refresh|compare) (?:the )?(?:alternative order|priority preview)|what fits differently)$/.test(stepQuestion)?'show':null;
   const unavailable=/^(?:(?:what if |what can (?:i (?:still )?(?:do|continue)|(?:still )?continue) if )?i (?:can't|cannot|can not|am unable to) (?:complete|finish|do) steps? (.+?)|(?:what if )?steps? (.+?) (?:is unavailable|are unavailable|can't be completed|cannot be completed|is blocked|are blocked)|(?:what can i (?:still )?do|what can continue|what is blocked) without steps? (.+?))(?: for (?:steps?|targets?) (.+))?$/.exec(stepQuestion);
   const correction=stepQuestion.replace(/^(?:actually|correction)[, ]+/, '');
   const replaceLoss=/^(?:replace|change|swap) (?:unavailable |blocked )?step (\w+) (?:with|to|for) step (\w+)$/.exec(correction);
   const instead=/^(?:i meant )?step (\w+)(?: instead of|,? not) step (\w+)$/.exec(correction);
   const extra=/^(?:also (?:exclude|block|add) steps? (.+)|steps? (.+?) (?:is|are) (?:also unavailable|unavailable too)|add steps? (.+) to (?:the )?unavailable (?:list|steps))$/.exec(correction);
   const back=/^(?:steps? (.+?) (?:is|are) (?:now )?available(?: again)?|remove steps? (.+) from (?:the )?(?:recovery preview|unavailable list))$/.exec(correction);
   const only=/^(?:only steps? (.+?) (?:is|are) unavailable|(?:set|change) unavailable steps to (?:steps? )?(.+))$/.exec(correction);
   const retarget=/^(?:change|set) recovery targets to (?:steps? )?(.+)$/.exec(correction);
   const recoveryEdit=replaceLoss||instead?'replace':extra?'add':back?'remove':only?'only':retarget?'targets':
    /^undo (?:the |last )?recovery (?:change|edit|correction)$/.test(correction)?'undo':
    /^clear (?:the )?(?:unavailable steps|hypothetical blocks)$/.test(correction)?'clear':null;
   const rankOne=/^(?:which (?:one |single )?(?:(?:unavailable |skipped )?prerequisite|skipped step) (?:would |could )?(?:unlock|unlocks|unblock|unblocks) (?:the )?most(?: (?:selected |chosen )?(?:work|targets))?|which (?:unavailable |skipped )?(?:step|prerequisite) should i (?:restore|resolve|reopen) first|rank recovery options)$/.test(stepQuestion);
   const rankTwo=/^(?:what if (?:i can (?:resolve|restore|reopen) (?:two|2)(?: steps| prerequisites)?|(?:two|2)(?: steps| prerequisites)? can be (?:resolved|restored|reopened))|which (?:two|2) (?:skipped )?(?:steps|prerequisites) (?:would |could )?(?:unlock|unblock) (?:the )?most(?: (?:selected |chosen )?(?:work|targets))?|rank recovery pairs)$/.test(stepQuestion);
   const walkTarget=/^(?:(?:show|explain|trace|what is|what's) (?:me )?)?(?:the )?(?:fastest|quickest|shortest) (?:recovery )?(?:path|route|way) (?:to|for) (?:reach |finish |complete |unblock )?(?:blocked )?(?:target |step )?(\w+)(?: step by step)?$/.exec(stepQuestion);
   const returnTime=/^(?:assume |what if )?step (\w+) (?:returns|becomes available|is available) (?:in (.+)|now)$/.exec(stepQuestion);
   const walkMode=walkTarget||returnTime||/^(?:refresh|show) (?:the )?recovery path$/.test(stepQuestion)?'show':
    /^clear (?:the )?return times$/.test(stepQuestion)?'clear':null;
   const rankChoice=/^what if i (?:can )?(?:resolve|restore|reopen) steps? (\w+)(?: and (?:step )?(\w+))?$/.exec(stepQuestion);
   const recoveryKind=walkMode||rankOne||rankTwo||rankChoice||recoveryEdit?'refreshRecovery':unavailable||/^(?:what can continue|what can i still do|show independent work) (?:with skipped steps|after skips)$/.test(stepQuestion)?'recover':
    /^(?:refresh recovery|show recovery preview|what can still continue|what can i still do)$/.test(stepQuestion)?'refreshRecovery':
    /^(?:end|clear|cancel) recovery(?: preview)?$/.test(stepQuestion)?'endRecovery':null;
   const combined=/^(?:combine|plan|can i (?:finish|complete)|(?:show|build|suggest) (?:a |the )?combined (?:order|plan) for) (?:both )?(?:steps?|targets?) (\w+) (?:and|with|plus) (?:step |target )?(\w+)(?: together| into one plan)?(?: (?:in|within|with a budget of) (.+))?$/.exec(stepQuestion);
   const blockers=/^(?:(?:review|refresh|show|rank|explain) (?:the )?(?:critical )?blockers|(?:which|what) (?:unfinished )?step (?:unblocks|unlocks|would unblock|would unlock) (?:the )?most(?: (?:chosen |selected )?(?:work|targets))?)(?: (?:for|across|among) (?:steps?|targets?) (.+))?$/.exec(stepQuestion);
   const routeQuery=/^(?:compare (?:routes|times) (?:to|for)|(?:which|what) (?:is the shortest route to|is faster to reach)|shortest route to) (?:steps?|targets?) (.+)$/.exec(stepQuestion);
   const scenario=/^(?:restore|undo|go back to) (?:the )?(?:previous |last )?(?:budget |time )?scenario$/.test(stepQuestion)?'restore':
    /^(?:what fits first|which steps fit first|what fits in (?:my|the) budget)$/.test(stepQuestion)?'fit':null;
   const shift=/^(?:what if )?step (\w+) (?:takes|finishes|ends|completes|runs) (.+?) (longer|later|less|shorter|earlier|faster)$/.exec(stepQuestion);
   const delay=shift?'shift':/^undo (?:the |last )?(?:delay|timing change|delay scenario)$/.test(stepQuestion)?'undo':
    /^(?:clear|reset) (?:all )?(?:delays|timing changes|delay scenario)$/.test(stepQuestion)?'clear':
    /^(?:show|refresh) (?:the )?(?:timing preview|delay scenario|delays)$/.test(stepQuestion)?'show':null;
   const timedTarget=/^(?:can i (?:finish|complete|reach)|plan|budget for|suggest an order for) step (\w+) (?:within|in|with a budget of) (.+)$/.exec(stepQuestion);
   const adjustBudget=/^(?:change|set|update) (?:the |my )?(?:time )?budget to (.+)$/.exec(stepQuestion);
   const estimate=/^(?:step (\w+) takes (.+)|(?:set|change) (?:the )?(?:time|duration|estimate) for step (\w+) to (.+)|clear (?:the )?estimate for step (\w+))$/.exec(stepQuestion);
   const orderQuery=/^(?:(?:suggest|show|build|plan|what is|what's) (?:(?:a|an|the) )?(?:suggested )?(?:step )?order (?:for|to reach|to complete)|what order should i follow to (?:reach|complete)|how (?:can|do) i (?:reach|get to)|(?:change|set) (?:the )?(?:checklist )?target to) step (\w+)$/.exec(stepQuestion);
   const refreshOrder=/^(?:refresh|recalculate|update|show) (?:the |my )?(?:suggested |checklist )?step order$/.test(stepQuestion);
   const readiness=/^(?:why is step (\w+) (?:blocked|not ready|uncertain|circular|skipped|ready)|(?:is|when is) step (\w+) ready(?: to (?:do|start))?|(?:what blocks|what is blocking|what's blocking|check readiness of|explain readiness for) step (\w+))$/.exec(stepQuestion);
   const recap=/^(?:(?:show|give me|read|refresh) )?(?:(?:my|the|a) )?(?:(?:library |checklist )?plan (?:handover|summary|recap)|checklist handover|handover summary|resume my (?:library )?plan|recap my plan|where did i leave off|where were we|catch me up)(?: for (?:target|step) (\w+))?$/.exec(stepQuestion);
   const handover=recap&&(stepQuestion!==question||reading.followup?.hasWork?.()||/\b(?:plan|checklist|handover)\b/.test(stepQuestion));
   const checklistView=handover?'handover':turn?'conversation':recoveryKind|| (blockers?'blockers':routeQuery?'routes':combined||timedTarget||orderQuery?'order':delay||priority||scenario||adjustBudget||estimate||refreshOrder?'refreshOrder':readiness?'readiness':
    /^(?:what(?:'s| is) ready(?: to do)?(?: next)?|what can i do next|which steps are ready(?: next)?|show (?:the )?ready steps|show checklist readiness)$/.test(stepQuestion)?'ready':
    /^(?:which steps are blocked|what(?:'s| is) blocked|(?:show|explain) (?:the )?blocked steps)$/.test(stepQuestion)?'blocked':null);
   const linkOverview=/^(?:which steps (?:explicitly )?(?:reference|refer to|mention) (?:other steps|each other)|(?:show|list|explain) (?:the )?step references)$/.test(stepQuestion);
   const inbound=/^(?:which|what) steps? (references?|refer to|refers to|depends? on|requires?) step (\w+)$/.exec(stepQuestion);
   const traceQuery=/^(?:(?:trace|show|explain|list|what are) (?:the )?(?:prerequisites|dependencies) (?:for|of) step (\w+)|what does step (\w+) (?:require|depend on)|what (?:must|has to) (?:happen|be done) before step (\w+))$/.exec(stepQuestion);
   const exceptionQuery=/^(?:(?:show|explain|list|what are) (?:the )?exceptions? (?:for|to|in) step (\w+)|does step (\w+) have (?:an exception|exceptions)|what exceptions apply to step (\w+))$/.exec(stepQuestion);
   const linkKind=checklistView|| (linkOverview?'references':inbound?/^(?:depend|require)/.test(inbound[1])?'dependents':'incoming':traceQuery?'trace':exceptionQuery?'exceptions':null);
   const mention=/^(?:(?:which|what) (?:visible )?steps? (?:mentions?|contains?|includes?|lists?|states?|has|have)|change (?:the )?step (?:search|question) to) (.+)$/.exec(stepQuestion);
   const stepMove=/^(next|previous) (?:matching step|step (?:hit|match))$/.exec(stepQuestion);
   const lookup=mention?{term:mention[1]}:stepMove?{move:stepMove[1]==='next'?1:-1}:null;
   const auditStart=(!/^(?:check|review) /.test(stepQuestion)||stepQuestion.includes(' for '))&&/^(?:(?:audit|check|review) (?:the |my |this |all )?(?:visible |numbered )*(?:checklist|steps)(?: for (?:conflicts|contradictions|opposing instructions))?|(?:show|find|list) (?:conflicts|contradictions) (?:in|across) (?:the |my |this |all )?(?:visible )?(?:checklist|steps)|which steps conflict)$/.test(stepQuestion);
   const auditMove=/^(?:(next|previous) (conflict|contradiction|audit batch)|(?:show |open )?(?:conflict|audit finding) (?:number )?(\d{1,3}))$/.exec(stepQuestion);
   const audit=auditStart?'start':auditMove?.[3]?Number(auditMove[3])||-1:auditMove?auditMove[1]+(auditMove[2]==='audit batch'?' batch':''):null;
   const conflictQuery=/^(?:(?:do|can) steps? (\w+) (?:and|vs) (?:step )?(\w+) (?:conflict|contradict each other|disagree)|does step (\w+) (?:contradict|conflict with) step (\w+)|(?:check for|show|find|are there|are there any) (?:conflicts|contradictions|opposing instructions) (?:in|between) steps? (\w+) and (?:step )?(\w+))$/.exec(stepQuestion);
   const conflicts=!!conflictQuery||/^(?:do (?:these|those|the selected) steps (?:conflict|contradict each other|disagree)|(?:show|check for|find) (?:conflicts|contradictions) (?:in|between) (?:these|both|the selected) steps)$/.test(stepQuestion);
   const stepPairQuery=/^(?:compare|contrast|what differs between|what is shared between|what's the difference between) (?:(figures|numbers|conditions) (?:in|between|across) )?steps? (\w+) (?:and|with|to|vs) (?:step )?(\w+)$/.exec(stepQuestion);
   const changeSide=/^(?:change|replace|switch) (?:the )?(first|second|left|right|a|b)(?: selection| step| side)? (?:to|with) step (\w+)$/.exec(stepQuestion);
   const stepFields=/^(?:compare|show|list) (?:the )?(figures|numbers|conditions) (?:in|between|across) (?:these|both|the selected) steps$/.exec(stepQuestion);
   const compareSteps=!!(conflicts||stepPairQuery||changeSide||stepFields||stepQuestion==='show step comparison');
   const listSteps=/^(?:list|show|read|what are|how many) (?:the )?(?:ordered |numbered )?steps(?: are there)?$/.test(stepQuestion);
   const numbered=/^(?:(?:what comes|what is|what's) (?:right )?(before|after) |(?:what is|what's|show|read|cite|what does) )step (?:number )?(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)(?: say)?$/.exec(stepQuestion);
   const position=/^(?:(?:what is|what's|show|read|cite) )?(?:the )?(first|last|next|previous) step$/.exec(stepQuestion);
   const adjacent=position&&['next','previous'].includes(position[1]);
   const mark=/^(mark|skip|reopen|unskip|unmark) step (?:number )?([1-9]\d{0,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?: (?:as )?(done|complete|completed|skipped|unfinished))?$/.exec(stepQuestion);
   const checklistScope=stepQuestion!==question||reading.followup?.hasChecklist?.();
   const scoped=checklistScope||reading.followup?.hasStep?.();
   const stuckStep=/^(?:(?:i am|i'm) stuck (?:on|at)|block|unblock|mark) step ([1-9]\d{0,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?: (?:as )?blocked)?$/.exec(stepQuestion);
   const stuckMark=stuckStep&&(!stepQuestion.startsWith('mark ')||stepQuestion.endsWith(' blocked'));
   const panelRequest=!!stuckMark||/^(?:open|build|create|start|resume|continue) (?:my |a |the )?(?:private |quoted |interactive )?checklist(?: from (?:this|the selected) quote)?$/.test(stepQuestion);
   let check=null;
   if(stuckMark)check=stepQuestion.startsWith('unblock ')?'unfinished':'blocked';
   else if(panelRequest)check='panel';
   else if(mark&&mark[1]==='mark'&&mark[3])check=mark[3].startsWith('complete')?'done':mark[3];
   else if(mark&&!mark[3]&&mark[1]!=='mark'&&(mark[1]!=='skip'||scoped))check=mark[1]==='skip'?'skipped':'unfinished';
   else if(/^(?:undo (?:my |the )?(?:last )?(?:checklist change|checklist mark|step mark|mark|skip))$/.test(stepQuestion)||checklistScope&&stepQuestion==='undo')check='undo';
   else if(/^(?:show|review|list) (?:my |the )?(?:checklist|checklist progress|step progress)$/.test(stepQuestion))check='review';
   else if(/^(?:which steps (?:are left|remain|are unfinished)|show (?:the )?(?:remaining|unfinished) steps)$/.test(stepQuestion)||scoped&&/^(?:what's|what is) left$/.test(stepQuestion))check='left';
   else if(/^resume (?:at |from )?(?:the )?(?:first |next )?(?:unfinished|remaining) step$/.test(stepQuestion)||checklistScope&&/^resume (?:the )?first unfinished$/.test(stepQuestion))check='resume';
   if(audit||linkKind||lookup||compareSteps||check||listSteps||numbered||position&&(!adjacent||stepQuestion!==question||reading.followup?.hasStep?.()))detail='steps';
   const explicit=/\b(?:match|quotation|quoted passage|quote boundaries|excerpt|passage|(?:this|that|full|original|exact) quote)\b/.test(question);
   const numeric=question.replace(/ appear in both (?:quotes|excerpts|passages|sources)$/,' repeat in both quotes').replace(/ (?:in|across|between) (?:both|the two|these|the selected|the displayed) (?:quotes|excerpts|passages|sources)$/,'');
   const figureMode=/^do (?:the |these )?(?:numbers|figures|numeric claims) (?:agree|match|conflict|contradict each other)$/.test(numeric)||
    /^(?:compare|show|list) (?:the )?(?:numbers|figures|numeric claims)$/.test(numeric)?'all':
    /^(?:(?:which|what) (?:numbers|figures|numeric claims) (?:repeat|are repeated|are the same|appear in both|are shared)|(?:show |list )?(?:the )?(?:repeated|shared) (?:numbers|figures|numeric claims))$/.test(numeric)?'repeat':
    /^(?:(?:which|what) (?:numbers|figures|numeric claims) (?:differ|are different|changed|conflict)|(?:show |list )?(?:the )?(?:different|differing) (?:numbers|figures|numeric claims))$/.test(numeric)?'differ':
    /^(?:show |list )?(?:the )?(?:unpaired|unmatched) (?:numbers|figures|numeric claims)$/.test(numeric)?'other':null;
   const requirePair=/^what do (?:both |the |these )?(?:sources|quotes|passages|excerpts)(?: (\w+) and (\w+))? require(?: (?:for|about|on) (.+))?$/.exec(question);
   const requireView=/^(?:(?:compare|show|list|review) (?:the )?(?:(shared|unique|unclear|all) )?requirements(?: (?:only )?in (?:quote |source )?([ab]))?|(?:which|what) requirements are (shared|unique|unclear))(?: (?:for|about|on) (.+))?$/.exec(question);
   const requirements=requirePair||requireView&&(requireView[4]||reading.followup?.hasComparison?.()||/\b(?:quote|source|shared|unique|unclear)\b/.test(question));
   const study=/^(do|where do|how do|what do) (?:the |these |both |the two |the selected )?(?:(?:sources|passages|quotes|excerpts)(?: (\w+) and (\w+))?|they) (agree and disagree|agree|disagree|differ|conflict|contradict each other|both say|say)(?: (?:on|about|regarding) (.+))?$/.exec(question);
   const studyMode=requirements?'req:'+(requireView?.[2]||requireView?.[1]||requireView?.[3]||'all'):study&&(!/^(?:do|where do|how do|what do) they /.test(question)||reading.followup?.hasComparison?.())?
    study[1]==='where do'&&study[4]==='agree'?'agree':/^(?:disagree|differ|conflict|contradict)/.test(study[4])?'oppose':'all':null;
   const ruleQuestion=/^(?:does (?:this|that|the|my) (?:saved |quoted |library )?rule apply|how (?:does|would) (?:this|that|the|my) (?:saved |quoted |library )?rule apply|walk me through (?:this|the) (?:saved |quoted )?rule)(?: (?:if|when|for|to|with|at) (.*))?$/i.exec(q.replace(/\s+/g,' ').replace(/[.?!]+$/,''));
   const ruleInput=q.replace(/\s+/g,' ').replace(/[.?!]+$/,'');
   const ruleEdit=/^(?:(?:what if i |what if we )?(?:change|set|update) (.+?) to (.+)|what if (.+?)(?: (?:is|are|becomes) | ?= ?)(.+)|(?:actually,? |i meant )(.+?)(?: is | ?= ?)(.+))$/i.exec(ruleInput);
   const ruleTurn=reading.followup?.hasRule?.()&&!ruleQuestion?(
    /^(?:which|what) (?:clause|condition)s? (?:failed|fail|didn't pass|were not met|was not met|are not met)$|^why (?:did it fail|didn't it apply|doesn't it apply)$/.test(question)?'failed':
    /^(?:what source|which source|where did (?:that|this) (?:rule )?come from|(?:show|cite) (?:the )?(?:rule )?source|what is the source)$/.test(question)?'source':
    /^(?:restart|start over|reset)(?: (?:the |this )?(?:rule |private )?(?:walkthrough|example))?$/.test(question)?'restart':
    /^undo(?: (?:the |my )?(?:last )?(?:value |rule )?(?:change|correction))?$/.test(question)?'undo':
    /^(?:show|review|repeat) (?:the |my |this )?(?:current )?(?:example|walkthrough|values)$/.test(question)?'review':
    ruleEdit?'edit':reading.followup.guidedReply?.(ruleInput)?'guided':null):null;
   if(ruleQuestion||ruleTurn)detail='rule';
   const action=studyMode?'study':figureMode?'figures':find?'find':privateSearch?'help':pair?'pair':detail?'explain':Object.hasOwn(directions,short)?directions[short]:number?'number':null;
   if(!action)reading.followup?.leavePlan?.();
   if(!action||!ruleQuestion&&!studyMode&&!privateSearch&&!pair&&!reading.followup&&!lookup&&(!linkKind||checklistView)&&!(detail&&explicit)&&!(figureMode&&numeric!==question))return false;
   if(busy||disposed||!identityReady||panel.hidden||document.hidden)return true;
   live?.stopDictation?.();
   input.value='';
   if(legacy&&!localOnly.checked&&reading.followup&&reader?.handle(q)){
    status.textContent='Updated private results.';return true;
   }
   const ordinal=value=>['zero','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(value);
   const index=value=>({first:1,second:2,third:3,last:Infinity}[value]||
    (/^[1-9]\d{0,5}$/.test(value)?Number(value):ordinal(value)));
   const request={action};
   if(ruleQuestion)request.example=ruleQuestion[1]||'';
   if(ruleTurn){
    request.ruleTurn=ruleTurn;
    request.example=ruleTurn==='guided'?ruleInput:ruleTurn==='edit'?(ruleEdit[1]||ruleEdit[3]||ruleEdit[5])+' = '+(ruleEdit[2]||ruleEdit[4]||ruleEdit[6]):'';
   }
   if(requirements){
    request.mode=studyMode;
    const topic=requirePair?.[3]||requireView?.[4];
    request.topic=topic?topic.replace(/^["“](.*)["”]$/,'$1'):requirePair||requireView[1]==='all'?'':null;
    if(requirePair?.[1])request.pair=[index(requirePair[1]),index(requirePair[2])];
   }else if(studyMode){
    request.mode=studyMode;
    request.topic=(study[5]||'').replace(/^["“](.*)["”]$/,'$1');
    if(!study[5]&&/^(?:do|where do|how do|what do) they /.test(question))request.topic=null;
    if(study[2])request.pair=[index(study[2]),index(study[3])];
   }
   if(figureMode)request.mode=figureMode;
   if(detail==='steps'){
    request.scope=stepQuestion===question?null:question.endsWith('excerpt')?'excerpt':'quote';
    const stepNumber=value=>/^\d+$/.test(value)?Number(value):index(value);
    if(compareSteps){
     request.compareSteps=true;
     request.conflicts=conflicts;
     if(conflictQuery)request.ids=conflictQuery.slice(1).filter(Boolean).map(stepNumber);
     const field=stepPairQuery?.[1]||stepFields?.[1];
     request.field=field==='numbers'?'figures':field;
     if(stepPairQuery)request.ids=stepPairQuery.slice(2).map(stepNumber);
     if(changeSide)request.change={side:['first','left','a'].includes(changeSide[1])?0:1,number:stepNumber(changeSide[2])};
    }
    if(linkKind){
     const label=recap?.[1]||timedTarget?.[1]||inbound?.[2]||(orderQuery||readiness||traceQuery||exceptionQuery)?.slice(1).find(Boolean);
     request.links={kind:linkKind,checklist:!!checklistView,target:label?stepNumber(label):null};
     if(turn){
      const label=follow[3]||follow[2]?.match(/^step (\w+)$/)?.[1];
      request.links.turn={...turn,id:label?stepNumber(label):null};
     }
     if(walkMode)request.links.walk={id:walkTarget?stepNumber(walkTarget[1]):null,
      returnId:returnTime?stepNumber(returnTime[1]):null,value:returnTime?.[2]||'now',clear:walkMode==='clear'};
     if(rankOne||rankTwo||rankChoice){
      const choice=rankChoice?.slice(1).filter(Boolean).map(stepNumber);
      request.links.ranking={limit:choice?.length||(rankTwo?2:1),choice,skippedOnly:!!(rankOne||rankTwo)&&/\bskipped\b/.test(stepQuestion)};
     }
     if(unavailable||recoveryEdit){
      const numbers=value=>value.split(/\s*(?:,\s*(?:and )?|\s+and\s+)\s*/).map(v=>stepNumber(v.replace(/^step /,'')));
      if(unavailable?.[4])request.links.ids=numbers(unavailable[4]);
      if(recoveryEdit){
       const list=(extra||back||only||retarget)?.slice(1).find(Boolean);
       const values=replaceLoss?replaceLoss.slice(1).map(stepNumber):instead?instead.slice(1).reverse().map(stepNumber):list?numbers(list):[];
       request.links.correction={action:recoveryEdit,values};
      }else request.links.losses=numbers(unavailable[1]||unavailable[2]||unavailable[3]);
     }
     if(combined){
      request.links.ids=combined.slice(1,3).map(stepNumber);
      request.links.target=request.links.ids[0];
      request.links.budget=combined[3];
     }
     if(priority)request.links.priority=priorityStep?stepNumber(priorityStep.slice(1).find(Boolean)):priority;
     if(scenario)request.links.scenario=scenario;
     if(routeQuery||blockers?.[1])request.links.ids=(routeQuery||blockers)[1].split(/\s*(?:,\s*(?:and |or )?|\s+(?:and|or|vs)\s+)\s*/).map(v=>stepNumber(v.replace(/^(?:step|target) /,'')));
     if(timedTarget||adjustBudget)request.links.budget=timedTarget?.[2]||adjustBudget[1];
     if(delay)request.links.delay=shift?{id:stepNumber(shift[1]),amount:shift[2],sign:['longer','later'].includes(shift[3])?1:-1}:delay;
     else if(estimate)request.links.edit={id:stepNumber(estimate[1]||estimate[3]||estimate[5]),value:estimate[2]||estimate[4],clear:!!estimate[5]};
    }
    request.lookup=lookup;
    request.check=check;
    if(panelRequest){request.panel=true;request.scope='quote';}
    request.audit=audit;
    request.target=audit||linkKind||lookup||compareSteps?null:check?(mark?stepNumber(mark[2]):null):listSteps?'all':numbered?stepNumber(numbered[2]):adjacent?'current':position[1];
    if(stuckMark){request.target=stepNumber(stuckStep[1]);request.release=check==='unfinished';}
    const move=numbered?.[1]||position?.[1];
    request.direction=move==='before'||move==='previous'?-1:move==='after'||move==='next'?1:0;
   }
   if(detail)Object.assign(request,{detail,match:!ruleTurn&&!ruleQuestion&&!lookup&&/\bmatch\b/.test(question),quote:/\b(?:quote|quotation|passage)\b/.test(question)});
   if(find){request.phrase=find[2];request.speech=!!find[1]&&find[1].toLowerCase()!=='exact';}
   if(pair)request.pair=[index(pair[1]),index(pair[2])];
   if(number&&action==='number')request.index=index(number[1]||number[2]);
   if(localOnly.checked&&reading.followup?.hasRule?.())reading.followup.leavePlan();
   status.textContent=localOnly.checked||!reading.followup?'Open private Library results to use excerpt navigation.':
    reading.followup(request);
   return true;
  }
 pet.onclick=()=>toggle(panel.hidden);close.onclick=()=>{toggle(false);pet.focus();};form.onsubmit=e=>{e.preventDefault();if((typeof talk!=='undefined'&&(window.AureumSaturnTalk?.distress(input.value)||talk?.caring?.()))||!typedLibraryFollowup(input.value))ask(input.value);};
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!panel.hidden){
  e.preventDefault();
  if(chat.hidden){vault?.showChat();return;}
  if(options.open){options.open=false;summary.focus();return;}
  toggle(false);pet.focus();
 }});
 const transcript=element('div','ac-transcript-wrap');transcript.append(hello,log,jump);
 const markEmpty=()=>{const v=!log.firstChild;panel.toggleAttribute('data-empty',v);transcript.toggleAttribute('data-empty',v);};markEmpty();new MutationObserver(markEmpty).observe(log,{childList:true});   // assets/companion.css styles a chat with no message by it
 chat.append(transcript,shortcuts,feedback,reviewBox,form);if(reader)form.before(reading);const sky=element('div','ac-sky');sky.setAttribute('aria-hidden','true');sky.append(element('span','ac-ink'));panel.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=panel.getBoundingClientRect();sky.style.setProperty('--ix',Math.round(e.clientX-r.left)+'px');sky.style.setProperty('--iy',Math.round(e.clientY-r.top)+'px');},{passive:true});panel.append(sky,head,chat);shortcuts.querySelectorAll('button').forEach(drawIcon);
 const shortWindow=window.matchMedia('(max-height: 550px)');
 const placeCommands=()=>{if(shortWindow.matches)conversationTools.prepend(shortcuts);else transcript.after(shortcuts);};
 placeCommands();shortWindow.addEventListener('change',placeCommands);

 if(who.u==='fred'&&window.AureumAtassaICT)window.AureumAtassaICT.mount(conversationTools,api);
 root.append(pet,panel);document.body.append(root);moods=window.AureumCompanionAvatar.attach(root,pet,panel,api,who.u);
 const petSettings=panel.querySelector('.ac-mood-controls');if(petSettings)conversationTools.append(petSettings);
 const suggestion=panel.querySelector('.ac-insight');if(suggestion)transcript.before(suggestion);
 vault=member?null:window.AureumCompanionLibrary?.mount({panel,api:libraryApi,name,account:who.u,isBusy:()=>busy,canRead:()=>identityReady&&!disposed,recoveryTools:true,compact:true,onViewChange:view=>{
  if(view!=='chat')reader?.reset();
  const changed=panel.dataset.view!==view;if(changed)clearLessons();panel.dataset.view=view;chat.hidden=view!=='chat';options.open=false;closeResearchTools();
  if(changed&&view==='chat'&&!panel.hidden){refreshJump();input.focus({preventScroll:true});}
 },onLoad:(rows,{restoring=false}={})=>{if(disposed||!identityReady)return;if(!restoring){if(typeof chartMarkupTurn==='function')chartMarkupTurn.saved=null;moods?.coach?.clear();clearBacktest();if(!busy&&input.value.trim())status.textContent='Unsent text was kept. Review it before sending in this conversation.';}const draftRows=restoring?Array.from(log.children).filter(row=>row.dataset.transient==='true'):[];resetConversation();for(const row of rows){message(row.role,row.text,false,false,false);history.push({role:row.role,text:row.text.slice(0,600)});}history=history.slice(-8);for(const row of draftRows){log.append(row);if(row.dataset.role==='assistant'){message.replayAllowed=false;latestReply=row.querySelector('span')?.textContent||'';copy.disabled=!latestReply;}}scrollLatest();}});context();
 moods?.coach?.watch(()=>context(false));
 // the world the tasks act in: this device's storage and the page's own controls
 const memoryKey='aureum.pet.tasks.v1:'+who.u;
 const pronunciationKey='aureum.pet.study-sounds.v1:'+who.u;
 function studyMemory(value,corrections=false){
  if(disposed||!identityReady||who.u!=='owner')return null;
  const key=corrections==='reportNumbers'?'aureum.pet.report-numbers.v1:'+who.u:corrections==='alertNumbers'?'aureum.pet.alert-numbers.v1:'+who.u:corrections?'aureum.pet.study-corrections.v1:'+who.u:pronunciationKey;
  try{
   if(value===null)localStorage.removeItem(key);
   else if(value!==undefined)localStorage.setItem(key,value);
   return localStorage.getItem(key)??'[]';
  }catch{return null;}
 }
 const carryKey='aureum.pet.carry.v1:'+who.u,onDesk=()=>chartPage&&window.AureumPageCompanion?.pet||null;
 async function strategyCandles(k,tf,n){
  const r=await fetch('/md/bars?sym='+encodeURIComponent(k)+'&tf='+tf+'&n='+n,{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw new Error('Candle request failed');
  const j=await r.json();
  return Array.isArray(j?.bars)?j.bars:null;
 }
 petWorld={
  matchEvidenceAllowed:()=>who.u==='owner'&&identityReady&&!disposed&&!localOnly.checked&&!document.hidden,
  plannerLearningAllowed:()=>identityReady&&!disposed&&coach?.isPaused?.()===false,
  previewHintsAllowed:()=>{
   try{return petWorld.plannerLearningAllowed()&&proactive?.previewHintsAllowed?.()===true&&petWorld.load()?.planner?.learn!==false;}
   catch{return false;}
  },
  sessionDrawingBrain:()=>identityReady&&!disposed&&who.u==='owner'&&coach?.isPaused?.()===false?brain:null,
  goalPreference:source=>identityReady&&!disposed?brain?.goalPreference?.(source):null,
  updateGoalPreference:(source,stop)=>identityReady&&!disposed&&brain?.updateGoalPreference?.(source,stop),
  goalPattern:(source,stops)=>identityReady&&!disposed?brain?.goalPattern?.(source,stops):null,
  goalAccess:(...markets)=>identityReady&&!disposed&&brain?.goalAccess?.(...markets),
  indicatorPrefs:(...args)=>identityReady&&!disposed&&brain?.indicatorPrefs?.(...args),
  zonePrefs:(...args)=>identityReady&&!disposed&&brain?.zonePrefs?.(...args),
  retestPrefs:brain?.retestPrefs?(...args)=>identityReady&&!disposed?brain.retestPrefs(...args):false:undefined,
  nextCharts:(source,automatic,skip)=>identityReady&&!disposed?brain?.nextCharts?.(source,automatic,skip)||[]:[],
  chartGoals:()=>identityReady&&!disposed?brain?.chartGoals?.()||[]:[],
  now:()=>Date.now(),
  load(){try{const m=JSON.parse(localStorage.getItem(memoryKey)||'{}');return m&&typeof m==='object'?m:{};}catch{return {};}},
  save(m){localStorage.setItem(memoryKey,JSON.stringify(m));},
  alerts(){try{const a=JSON.parse(localStorage.getItem('mkAlerts')||'[]');return Array.isArray(a)?a.filter(x=>x&&x.k&&+x.p>0):[];}catch{return [];}},
  alertUserReady(){
   try{const account=JSON.parse(localStorage.getItem('ms-acct')||'null')?.u;
    return identityReady&&!disposed&&!!who.u&&(account==null||account===who.u);
   }catch{return false;}
  },
  recordCreatedAlerts(added){if(this.alertUserReady())proactive?.recordCreatedAlerts?.(added);},
  saveAlerts(a){localStorage.setItem('mkAlerts',JSON.stringify(a));document.dispatchEvent(new CustomEvent('mk:alerts'));},
  strategyCandles,
  async candles(k,tf,n){try{return await strategyCandles(k,tf,n);}catch{return null;}},
  async price(k){try{const r=await fetch('/md/bars?sym='+encodeURIComponent(k)+'&tf=1m&n=2',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});const j=r.ok?await r.json():null;const v=j?.bars?.at(-1)?.close;return Number.isFinite(v)?v:null;}catch{return null;}},
  async events(){try{const r=await fetch('/cdata/macro/events.json',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});const e=r.ok?await r.json():[];return Array.isArray(e)?e:[];}catch{return [];}},
  canGo:target=>own||!/users/.test(target),
  theme(v){if(window.msSetTheme){window.msSetTheme(v);return;}const R=document.documentElement;R.dataset.theme=v;delete R.dataset.themeAuto;try{const p=JSON.parse(localStorage.getItem('msPrefs')||'{}');p.theme=v;localStorage.setItem('msPrefs',JSON.stringify(p));}catch{}},
  look(v){window.mxLook?.set(v);},
  tint(v){localStorage.setItem('mxTint',v);const R=document.documentElement;if(v==='sage')delete R.dataset.tint;else R.dataset.tint=v;if((window.mxLook?.get()||'standard')!=='standard')window.mxLook.set('standard');},
  looks(){const R=document.documentElement;let tint='sage',view='simple';try{tint=localStorage.getItem('mxTint')||R.dataset.tint||'sage';if(localStorage.getItem('ms-phone')==='full')view='full';}catch{}return {theme:R.dataset.theme==='midnight'||R.dataset.theme==='dark'?'dark':'light',tint,view,look:window.mxLook?.get()||'standard'};},
  view(v){if(window.msPhoneView){window.msPhoneView(v);return;}if(v==='full')localStorage.setItem('ms-phone','full');else localStorage.removeItem('ms-phone');},
  shows(kind,v){const R=document.documentElement;if(kind==='theme')return (R.dataset.theme==='midnight'?'dark':R.dataset.theme)===v;try{return kind==='tint'?localStorage.getItem('mxTint')===v:(localStorage.getItem('ms-phone')==='full')===(v==='full');}catch{return false;}},
  async chart(market,frame){const desk=onDesk();return desk?desk.do({do:'charts',list:[{k:market||null,tf:frame||null}]}):null;},
  onDesk:()=>!!onDesk(),shown:()=>window.AureumPageCompanion?.context?.().market||null,
  hide(){toggle(false);},
  deskCan:what=>!!onDesk()?.can?.(what),
  withStudies:(list,state,attach)=>onDesk()?.withStudies?.(list,state,attach),
  desk:a=>{const d=onDesk();if(!d)throw Error('no charts');return d.do(a);},snap:()=>onDesk().snap(),undesk:b=>onDesk().put(b),
  chartState:()=>!disposed&&identityReady&&onDesk()?context(false):null,
  focusDayPanel:(number,expected,from,layout)=>{
   if(disposed||!identityReady||!onDesk()||document.hidden)return false;
   const before=context(false),id='cp'+(number-1);
   if(before?.layout!==layout||before.activeChart!==from||window.msCharts?.list?.find(cx=>cx.id===id)!==expected)return false;
   const cell=expected?.el?.closest?.('section.cp-cell');
   if(!cell?.isConnected||cell.dataset.i!==String(number-1)||cell.getAttribute('role')!=='region'||!cell.getClientRects().length)return false;
   const input=document.activeElement;
   cell.focus({preventScroll:true});
   if(input?.isConnected&&input.matches('textarea,input')&&!input.closest('.cp-cell'))input.focus({preventScroll:true});
   if(disposed||!identityReady||!onDesk()||document.hidden)return false;
   const after=context(false);
   return after?.layout===layout&&after.activeChart===number;
  },
  allowMarketHistory:()=>!disposed&&identityReady&&!localOnly.checked,
  drawingColours:()=>drawingPreferences.read(),
  drawingChart:state=>!disposed&&identityReady&&onDesk()&&state?.activeChart&&window.msCharts?.list?.find(cx=>cx.id==='cp'+(state.activeChart-1)),
  briefingSnapshot:()=>!disposed&&identityReady&&onDesk()?.snap(),
  initialBriefingProgress(done,total,cancel,current){
   if(disposed||!identityReady)return;
   petWorld.briefingProgress(done,total,cancel);
   status.textContent+=' • '+current.join(', ');
   if(refreshCancel)refreshCancel.textContent='Cancel readings';
  },
  briefingProgress(done,total,cancel){
   if(disposed||!identityReady)return;
   status.textContent=done+' of '+total+' readings checked';
   if(!refreshCancel){refreshCancel=element('button','ac-restore','Cancel refresh');refreshCancel.type='button';feedback.append(refreshCancel);}
   refreshCancel.onclick=()=>{if(!disposed&&identityReady)cancel();};
  },
  ask:a=>window.AureumPetDesk?.answer(a),
  // what is left to do on the charts travels in this tab only, for two minutes, and is read once
  carry(steps,ignored,target){if(!linkAllows('/pro'))return false;const raw=JSON.stringify({at:Date.now(),steps,target});sessionStorage.setItem(carryKey,raw);if(sessionStorage.getItem(carryKey)!==raw)return false;carriedRequest=raw;return true;}
 };
 extra=window.AureumCompanionMore?.mount({form,input,status,tools:conversationTools,busy:()=>busy,alive:()=>!disposed&&identityReady,working,candles:petWorld.candles,latest:scrollLatest,can:c=>live?.offer(c),
  said:t=>{clearRecovery();message('user',t,false);},reply:t=>{message('assistant',t,false);const row=log.lastElementChild,laid=row?.querySelector('span');if(laid){layOut(laid,t);row.classList.add('ac-rich');}return row;}})||null;
 session=window.AureumCompanionSession?.mount({u:who.u,own,candles:petWorld.candles,price:petWorld.price,events:petWorld.events,memory:petWorld.load,
  onReentry:brain?()=>!disposed&&identityReady&&!coach?.isPaused?.()&&!document.hidden&&!busy&&!input.value.trim()&&!session?.waiting()&&!live?.on()?brain.checkIn?.():'':undefined,
  onOverLimit:(n,cap)=>{if(!disposed&&identityReady&&!coach?.isPaused?.())brain?.overLimit?.(n,cap);},change:()=>live?.mine(),say:speakUp})||null;
 const dictationLifetime=new AbortController();
 live=window.AureumCompanionLive?.mount({care:t=>!!(window.AureumSaturnTalk?.distress(t)||talk?.caring?.()),traceChoice:()=>window.AureumPetTasks?.traceChoiceToken?.(petWorld),zonePreview:()=>window.AureumPetTasks?.zonePreviewToken?.(petWorld),zoneSounds:(...args)=>identityReady&&!disposed&&brain?.zoneSounds?.(...args),zoneComparison:()=>window.AureumPetTasks?.zoneComparisonToken?.(petWorld),dictation:who.u==='owner'?{tools:conversationTools,input,options,signal:dictationLifetime.signal}:null,studyMemory,correctionMemory:value=>studyMemory(value,true),alertMemory:value=>studyMemory(value,'alertNumbers'),reportMemory:value=>studyMemory(value,'reportNumbers'),studyBudget:steps=>!disposed&&identityReady&&onDesk()?window.AureumPetTasks?.voiceStudyBudget?.(steps,petWorld):null,onChart:()=>chartPage,chartState:petWorld.chartState,speechChart:petWorld.chartState,session,root,panel,chat,form,hello,name,face:()=>window.AureumCompanionAvatar.make(who.u==='fred'?'atassa':who.u==='owner'),tint:()=>who.u==='fred'?[.20,.58,.68]:who.u==='owner'?[.27,.46,.75]:[.50,.34,.80],voice:()=>moods?.voice,ask:(q,check)=>{if(!check&&!disposed&&identityReady&&!busy&&vault?.spokenReview?.(q)){status.textContent="See the Library for the result.";return false;}vault?.showChat();
   const spoken=!check&&typeof q==='string'&&/^(?:(?:hey )?saturn[, ]+)?(?:please )?(?:mark|draw|plot|highlight|map|do ta|trace|connect|sketch|circle|point|pin|outline) /i.test(q.trim())?q.trim().replace(/[?？]$/,''):q;
   const api=!check&&typeof window!=='undefined'&&typeof chartPage!=='undefined'?window.AureumPetTasks:null;
   const routed=api?.spokenChartRequest?.(spoken,chartPage)??spoken;
   const heard=routed===spoken&&api&&chartPage?api.spokenDrawing?.(spoken)??spoken:routed;
   return ask(heard,check);},stop:stopActive,busy:()=>busy,greet:()=>(defaultGreeting||'Hello').replace(/[?.]?$/,x=>x==='?'?'?':'.')+(goldNow?' '+goldNow:''),alive:()=>!disposed&&identityReady,toggle,status:t=>{status.textContent=t;}})||null;
 live?.resume();
 // Drawing requests already wait for a real chart and candle readiness.
 let drawOnLoad=false;
 if(chartPage)try{
  const pending=JSON.parse(sessionStorage.getItem(carryKey)||'null');
  drawOnLoad=pending?.steps?.length===1&&pending.steps[0]?.do==='chartMarkup';
 }catch{}
 setTimeout(()=>{if(!handoffGeneration)carryOn();},drawOnLoad?0:300);
 // he speaks up by himself: in the talk when it is open, else in the chat and beside the pet
 function speakUp(t){
  if(disposed||!identityReady)return;message('assistant',t,false);headsItem=null;heads.textContent=t;heads.hidden=!panel.hidden||!!live?.on();clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
  try{if(window.Notification?.permission==='granted'&&document.hidden)new Notification(name,{body:t});}catch{}
 }
 // reminders and price alerts that have come due (the Markets page checks its own alerts)
 function watchReviewChoices(row,alert){
  if(!row||!chartPage||!identityReady||disposed)return;
  const ids=[...alert.matchAll(/^Price watch (\d+) • /gm)].map(m=>m[1]).slice(-4);
  const pins=[...alert.matchAll(/^Drawing pin (\d+) · /gm)].map(m=>m[1]).slice(-5);
  const markerActions=()=>window.AureumPetTasks?.markerAlertChoices?.(petWorld,alert)||[];
  const zones=markerActions();
  if(!ids.length&&!pins.length&&!zones.length)return;
  const tools=window.AureumPetTasks,group=element('div','ac-shortcuts');
  group.setAttribute('role','group');group.setAttribute('aria-label','Review chart watch alerts');
  for(const {command,label,token} of zones){
   const b=element('button','',label);
   b.type='button';
   b.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before opening a zone alert.';return;}
    if(!markerActions().some(a=>a.token===token&&a.command===command)){
     b.remove();status.textContent='This zone alert has changed. Ask for the latest marker zone watches.';return;
    }
    ask(command);
   };
   group.append(b);
  }
  for(const id of pins){
   const command='Explain drawing pin alert '+id;
   const lookup=()=>tools?.setupReviewTurn?.(command,petWorld)?.[0]?.pin?.watch?.last?.token;
   const token=lookup();
   if(!token)continue;
   const button=element('button','','Explain pin '+id);
   button.type='button';
   button.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before reviewing this alert.';return;}
    if(lookup()!==token){button.remove();status.textContent='This alert has changed. Ask about the latest alert.';return;}
    ask(command);
   };
   group.append(button);
  }
  for(const id of ids){
   const command='Review price watch '+id;
   const lookup=()=>tools?.setupReviewTurn?.(command,petWorld)?.[0]?.row;
   const record=lookup();
   if(!record?.seen)continue;
   const b=element('button','','Review watch '+id);
   b.type='button';
   b.onclick=()=>{
    if(disposed||!identityReady||busy||panel.hidden||!row.isConnected)return;
    if(input.value.trim()){status.textContent='Send or clear your draft before reviewing the watch.';return;}
    if(lookup()!==record){b.remove();status.textContent='That result is no longer available.';return;}
    ask(command);
   };
   group.append(b);
  }
  if(group.children.length)row.append(group);
 }
 async function dueNow(){
  if(disposed||!identityReady||!window.AureumPetTasks)return;
  if(!document.hidden&&!busy){
   const alert=window.AureumPetTasks.pollZoneWatch?.(petWorld,hits=>live?.distanceNotice?.(hits),hits=>live?.setupNotice?.(hits))||
    (chartPage&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim()&&window.AureumPetTasks.suggestZoneRoutine?.(petWorld));
   if(alert){
    message('assistant',alert,false,false,true,true);
    watchReviewChoices(log.lastElementChild,alert);
    if(panel.hidden&&heads.hidden){
     headsItem=null;heads.textContent=alert.split('\n')[0];heads.hidden=false;
     clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
    }
   }
  }
  let found=[];try{found=await window.AureumPetTasks.tick(petWorld,route!=='/markets'&&route!=='/markets.html');}catch{}
  if(!found.length||disposed)return;
  for(const item of found){message('assistant',item.text,false);try{if(window.Notification?.permission==='granted'&&document.hidden)new Notification(name,{body:item.text});}catch{}}
  headsItem=null;heads.textContent=found.length===1?found[0].text:found.length+' reminders and alerts';heads.hidden=!panel.hidden;moods?.react?.('happy',2600);
 }
 // a heads-up beside the pet when a dollar release is under 30 minutes away: once each, dismissed by opening or closing it
 const heads=element('button','ac-heads');heads.type='button';heads.hidden=true;root.append(heads);
 let headsItem=null,headsTimer=0,seatTimer=0;const told=new Set();
 // 23 Dec 2026: the heads-up never sits on a control of the page (it covered Home's "Open the charts" for a minute): the first free place of above the pet, beside it, or higher up
 const CONTROL='a[href],button,input,select,textarea,summary,[role=button],[role=tab]';
 const seat=()=>{if(heads.hidden)return;heads.style.translate='';const h=heads.getBoundingClientRect(),z=root.getBoundingClientRect(),px=z.left+pet.offsetLeft,a={left:px,right:px+pet.offsetWidth,top:z.top+pet.offsetTop,height:pet.offsetHeight},right=h.left+h.width/2>innerWidth/2;
  const beside=[right?a.left-6-h.right:a.right+6-h.left,a.top+(a.height-h.height)/2-h.top],spots=[[0,0],beside,[beside[0],innerHeight-6-h.bottom]];for(let up=44;up<=264;up+=44)spots.push([0,-up]);
  const free=([dx,dy])=>{const l=h.left+dx,t=h.top+dy;if(l<4||l+h.width>innerWidth-4||t<72||t+h.height>innerHeight-4)return false;
   for(let i=0;i<=8;i++)for(const y of [t-2,t+h.height/2,t+h.height+2])for(const e of document.elementsFromPoint(l+h.width*i/8,Math.min(innerHeight-1,y)))if(!root.contains(e)&&e.closest(CONTROL))return false;return true;};
  const s=spots.find(free);if(s&&(s[0]||s[1]))heads.style.translate=s[0]+'px '+s[1]+'px';};
 const reseat=()=>{clearTimeout(seatTimer);if(!heads.hidden)seatTimer=setTimeout(seat,160);};addEventListener('scroll',reseat,{capture:true,passive:true});addEventListener('resize',reseat);addEventListener('ms:seat',reseat);
 new MutationObserver(seat).observe(heads,{attributes:true,attributeFilter:['hidden'],childList:true});
 heads.onclick=()=>{const item=headsItem;heads.hidden=true;if(!item){toggle(true);vault?.showChat();return;}toggle(true);vault?.showChat();message('assistant',item.detail,false);const said=log.lastElementChild?.querySelector('span');if(said)layOut(said,item.detail);};
 async function lookAhead(){
  if(disposed||!identityReady||document.hidden||!window.AureumPetDesk)return;
  const item=await window.AureumPetDesk.soon();
  if(disposed||!identityReady||document.hidden)return;
  if(!brain&&!item)heads.hidden=true;
  if(!item||told.has(item.id)){
   // Memory pauses suppress voluntary nudges. Explicit release heads-ups and due alerts stay independent.
   if(coach?.isPaused?.())return;
   if(coach&&!talk?.caring?.()&&!busy&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim()){
    const note=coach.suggest(coachContext());if(note){speakUp(note);return;}
   }
   if(brain&&!talk?.caring?.()&&!busy&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim()){
    const note=brain.nudge();if(note){speakUp(note);return;}
   }
   // last: something from the reader's own context, once a day, only while nothing else is going on
   const idle=()=>!disposed&&identityReady&&!document.hidden&&!coach?.isPaused?.()&&!talk?.caring?.()&&!busy&&heads.hidden&&!live?.on()&&!session?.waiting()&&!input.value.trim();
   if(proactive&&idle()){
    // Re-read the same account and panel before consuming the daily remark
    // and once more before showing it. The feed may have waited on the network.
    const noticeContext=()=>{
     try{
      const user=who.u,account=JSON.parse(localStorage.getItem('ms-acct')||'null')?.u;
      if(!user||account!=null&&account!==user)return null;
      const st=chartPage?context(false):{market:petWorld.shown()};
      if(chartPage&&(!st.market||st.ready===false||st.replay))return null;
      if(chartPage&&st.activeChart){
       const cx=petWorld.drawingChart(st);
       if(!cx||cx.replay?.()||cx.market?.()!==st.market||cx.interval?.()!==st.frame||
          typeof cx.smartBars==='function'&&!cx.smartBars()?.length)return null;
      }
      return {market:st.market,key:JSON.stringify([user,account,chartPage,st.activeChart,st.market,st.frame])};
     }catch{return null;}
    };
    const start=noticeContext();if(!start)return;
    const sameChart=()=>identityReady&&!disposed&&!coach?.isPaused?.()&&noticeContext()?.key===start.key;
    const free=()=>idle()&&sameChart();
    let market=start.market,coachDay=0;
    try{coachDay=JSON.parse(localStorage.getItem('aureum.saturn.coach.v1:'+who.u)||'null')?.told||0;}catch{}
    const note=await proactive.suggest({market,coachDay,free,sameChart});if(note&&free()){speakUp(note);heads.textContent=note.split('\n')[0];}   // the bubble says the fact, the talk keeps the source
   }
   return;
  }
  if(told.has(item.id)||disposed)return;
  told.add(item.id);live?.tell(item.text);headsItem=item;heads.textContent=item.text;heads.hidden=!panel.hidden;
  clearTimeout(headsTimer);headsTimer=setTimeout(()=>{heads.hidden=true;},60000);
 }
 const headsEvery=setInterval(lookAhead,300000);setTimeout(lookAhead,4000);
 const dueEvery=setInterval(dueNow,30000);setTimeout(dueNow,2000);
 // the pet steps out of the way while the page scrolls, so it never hides the line being read
 let tucked=0;
 const tuck=()=>{if(!panel.hidden)return;clearTimeout(tucked);root.dataset.tuck='true';tucked=setTimeout(()=>{delete root.dataset.tuck;},700);};
 addEventListener('scroll',tuck,{passive:true,capture:true});
 // Revalidate the identity if the page is restored from the back-forward cache.
 function dispose(){disposed=true;if(typeof endSwingWatch==='function')endSwingWatch();if(typeof chartScriptAlertsTurn==='function')chartScriptAlertsTurn.pending?.abort();if(typeof chartScriptsTurn==='function')chartScriptsTurn.pending?.abort();if(typeof chartRulesTurn==='function')chartRulesTurn.pending?.abort();dictationLifetime.abort();live?.stopDictation?.();window.AureumPetTasks?.clearDrawings?.(petWorld);window.AureumSaturnControl?.drop?.(petWorld);window.AureumSaturnIndicators?.drop?.(petWorld);extra?.stop();session?.dispose();clearInterval(headsEvery);clearInterval(dueEvery);removeEventListener('scroll',tuck,{capture:true});clearTimeout(headsTimer);clearTimeout(seatTimer);removeEventListener('scroll',reseat,{capture:true});removeEventListener('resize',reseat);removeEventListener('ms:seat',reseat);shortWindow.removeEventListener('change',placeCommands);stopActive();moods?.dispose();root.remove();resetConversation();input.value='';}
 window.addEventListener('pagehide',e=>{
  if(typeof chartScriptAlertsTurn==='function')chartScriptAlertsTurn.pending?.abort();if(typeof chartScriptsTurn==='function')chartScriptsTurn.pending?.abort();if(typeof chartRulesTurn==='function')chartRulesTurn.pending?.abort();
  clearTrendHelp();leaveStrategy(true);
  live?.stopDictation?.();pendingDeparture?.();handoffGeneration++;reader?.reset();stopActive();clearBacktest();
  if(e.persisted){clearPageRun();identityReady=false;root.hidden=true;window.AureumPetTasks?.clearDrawings?.(petWorld);window.AureumSaturnControl?.drop?.(petWorld);window.AureumSaturnIndicators?.drop?.(petWorld);}
 });
 window.addEventListener('pageshow',async e=>{
  if(!e.persisted||disposed)return;identityReady=false;root.hidden=true;
  try{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok||(await r.json()).account?.u!==who.u){dispose();return;}
   identityReady=true;root.hidden=false;
  }catch{dispose();}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

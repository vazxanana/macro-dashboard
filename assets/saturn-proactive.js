/* What the companion says without being asked, from the reader's own context (29 Dec 2026). It fills only the gaps the older
   voices leave: the half-hour release heads-up (assets/pet-desk.js), price alerts that fire and reminders (assets/pet-tasks.js),
   the coach's kept goals and mistakes (assets/saturn-coach.js) and the session's limits (assets/companion-session.js) stay theirs.
   Three remarks, each naming the fact it comes from: the price is near one of the reader's own alerts on the open chart; a
   release later today can move a market they have an alert on, or the open one; their trade journal holds a lesson or a repeated
   note on the open market. One a day at most, never on a day the coach has already spoken. Words switch it off and it stays off.
   It reads this device and the site's own market and journal reads, sends nothing anywhere, and only talks. */
(function(root){
'use strict';
const DAY=864e5,RECENT=6e5,SOON=30*6e4,LATER=4*36e5,FRESH=30*DAY;
const KEYS={alert:'price alert',news:'release',journal:'journal'};
const q0=(t,keepNow=false)=>String(t||'').replace(/[’]/g,"'").replace(/\s+/g,' ').trim().toLowerCase()
 .replace(/^(?:(?:ok(?:ay)?|hey|hi|please|pls|just|now|saturn|hyperion|atassa|(?:can|could|will|would) you|i (?:want|need) you to|i'd like you to)\b[,:]? *)+/,'')
 .replace(/[.!?]+$/,'').replace(/(?:[, ]+(?:please|pls|any ?more|again|for now|now|to me|saturn|hyperion|atassa))+$/,tail=>keepNow&&/\bnow\b/.test(tail)?' now':'').trim();
const KIND='(?:(?:proactive|unprompted|context(?:ual)?) )?(?:remarks?|tips?|suggestions?|observations?|comments?|commentary|volunteering|speaking up)';
const STOP='(?:stop|quit|disable|turn off|switch off|shut off|mute|kill|no more|cancel|end)';
const THE='(?:(?:all|the|your|these|those|with|of|giving me|sending me) )*';
const NOUN='(?:'+KIND+'|proactive(?: (?:mode|stuff|messages|alerts|notes|features?|intelligence|heads[- ]?ups?))?|unprompted (?:messages|alerts|notes|stuff|heads[- ]?ups?))';
// about these remarks in so many words: answered here
const OFF=new RegExp('^(?:'+STOP+' '+THE+NOUN+'(?: (?:me|things|stuff|anything|off))?'
 +'|(?:turn|switch|shut) '+THE+NOUN+' off|'+NOUN+' off'
 +'|(?:stop|quit) being (?:so )?(?:proactive|chatty)'
 +'|(?:stop|quit|no more) (?:(?:giving|offering|sending|showing)(?: me)? (?:(?:any|more|your|these|those|the) )*'+NOUN+'|comment(?:ing|s)\\b.*|mention(?:ing)?\\b.*|bring(?:ing)? up\\b.*|(?:telling|warning|updating|alerting|notifying)(?: me)? (?:about|of|on)\\b.*)'
 +'|(?:don\'?t|do not) (?:(?:mention|comment on|bring up)\\b.*|(?:tell|warn|update|alert|notify)(?: me)? (?:about|of|on)\\b.*|(?:give|offer|send|show)(?: me)? (?:(?:any|more|your) )*'+NOUN+')'
 +'|(?:don\'?t|do not|stop) (?:volunteer(?:ing)?(?: (?:things|stuff|anything|information))?|(?:speak(?:ing)?|talk(?:ing)?) (?:up )?(?:first|unprompted|unless (?:i ask|asked|spoken to))|tell(?:ing)? me (?:things|stuff|anything) (?:unprompted|unasked|unless i ask|i didn\'?t ask (?:for|about)))'
 +'|only (?:speak|talk|answer) when (?:i ask|asked|spoken to|i talk to you))$');
// general "be quiet" words mean other things too (the voice, reminders, heads-ups): this goes quiet and lets them answer
const ALSO=new RegExp('^(?:shut up|shush|hush|zip it|be quiet|quiet(?: down| please)?|silence|leave me (?:alone|be|in peace)|stfu'
 +'|'+STOP+' '+THE+'(?:(?:coach(?:ing)?) )?(?:reminders|messages|nudges|check[- ]?ins|interruptions|notifications|heads[- ]?ups?|session heads[- ]?ups?)(?: off)?'
 +'|mute(?: yourself)?|(?:stop|enough) (?:it )?with (?:the )?(?:remarks|tips|suggestions|comments|messages)'
 +'|(?:stop|quit|no more) (?:talking|messaging|bothering|disturbing|interrupting|pinging|contacting|reminding|nagging|pestering|bugging|annoying|chatting|popping up)\\b.*'
 +'|(?:don\'?t|do not) (?:talk to|remind|interrupt|message|bother|disturb|ping|contact|nag|annoy) me\\b.*)$');
const ON=new RegExp('^(?:(?:turn|switch) (?:(?:your|the) )?'+KIND+' (?:back )?on|(?:turn|switch) (?:on|back on) (?:(?:your|the) )?'+KIND+'|(?:enable|resume|start) (?:(?:your|the) )?'+KIND+'|'+KIND+' (?:back )?on|(?:you can )?(?:start )?(?:volunteer(?:ing)?|speak(?:ing)? up))$');
const ALSO_ON=/^(?:(?:turn|switch) (?:(?:your|the) )?reminders (?:back )?on|(?:turn on|switch on|enable|resume) (?:(?:your|the) )?reminders)$/;
const DISMISS=/^(?:dismiss(?: (?:it|that))?|(?:that(?:'s| is| was)? )?(?:not helpful|unhelpful|not useful|useless|annoying)|that didn'?t help|(?:don'?t|do not|stop) (?:tell(?:ing)? me|say(?:ing)?|show(?:ing)?(?: me)?|bring(?:ing)? up) (?:that|this|these|those)(?: (?:kind of )?(?:thing|things|one|ones))?|stop that)$/;
const WHY=/^(?:why (?:did you (?:say|tell me|bring up|mention)(?: me)? (?:that|this|it)|are you (?:saying|telling me) (?:that|this)|that)|how do you know (?:that|this)|where (?:is that from|did (?:that|this) come from))$/;
// Only a direct follow-up to a delivered price remark owns these questions.
const alertQuestion=q=>
 /^(?:why|explain) (?:this|that|the) (?:price )?alert(?: (?:right )?now)?$/.test(q)||
 /^why (?:right )?now$/.test(q)||
 /^why did you (?:alert me|(?:mention|flag) (?:this|that) alert|pick (?:this|that) (?:one|alert))(?: (?:right )?now)?$/.test(q)||
 /^how (?:close|far away) (?:is|was) (?:it|the price|this alert|that alert)$/.test(q)||
 /^how far (?:is|was) (?:it|the price) from (?:my|the|that) alert$/.test(q)||
 /^what(?:'s| is| was) the (?:price )?gap$/.test(q);
const num=(v)=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:null;};
const fmt=(p,ref=p)=>p.toLocaleString('en-GB',{minimumFractionDigits:ref>=50?1:4,maximumFractionDigits:ref>=1000?1:ref>=50?2:5});   // a distance is written like its price
const hours=ms=>{const m=Math.round(ms/6e4);return m<60?m+' minutes':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'');};
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const legs=k=>/^(?:eur|gbp|aud|nzd|usd|cad|chf|jpy){2}$/.test(k)?[k.slice(0,3).toUpperCase(),k.slice(3).toUpperCase()]:k==='de40'?['EUR']:k==='uk100'?['GBP']:k==='jp225'?['JPY']:['USD'];

/* u: the account; store(): this device; desk: {key(text) -> market or null, name(k)}; world: {alerts() -> [{u,k,p,d}], lines() -> [{u,k,p}],
   candles(k,tf,n), events(), journal() -> entries} */
function create({u,store,desk,world,now=()=>Date.now()}){
 const KEY='aureum.saturn.proactive.v1:'+u;
 let last=null,asleep=false,generation=0;
 const day=()=>{const d=new Date(now());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY);};
 const load=()=>{const s={quiet:false,off:{},day:0,told:{},mine:[]};try{const r=JSON.parse(store().getItem(KEY));if(r&&typeof r==='object')Object.assign(s,r);}catch{}
  if(!s.off||typeof s.off!=='object')s.off={};if(!s.told||typeof s.told!=='object')s.told={};if(!Array.isArray(s.mine))s.mine=[];return s;};
 const save=s=>{try{store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}};
 // Capture each shared source on its first successful read. The companion sets up
 // petWorld after create(), so a failed initial read must never mean an empty list.
 const before=new Set(),ready=new Set();
 function items(){
  const out=[];
  for(const source of ['alerts','lines']){
   try{
    const rows=world[source]();if(!Array.isArray(rows))continue;
    const price=source==='alerts',first=!ready.has(source);
    for(const a of rows){
     if(!a||!num(a.p)||typeof a.k!=='string')continue;
     const m=desk.key(a.k);if(!m)continue;
     // Older price claims could include the entire browser list after a failed read.
     const id=price?'a2|'+a.k+'|'+a.p+'|'+(a.id||''):'l|'+a.k+'|'+a.p;
     if(first)before.add(id);
     // A list delta can come from another tab or account. Neither a delta
     // nor a stored ID can substitute for the current row's owner.
     if(a.u!==u||a.muted||a.fired||a.paused||a.active===false)continue;
     if(a.d!==undefined&&a.d!=='a'&&a.d!=='b')continue;
     out.push({id,m,p:+a.p,d:a.d,from:price?'your price alert':'the alert you put on a chart line'});
    }
    ready.add(source);
   }catch{}
  }
  return out;
 }
 items();
 if(!ready.has('alerts'))queueMicrotask(items);
 function here(){
  try{
   if(typeof u==='string'&&u.trim()&&JSON.parse(store().getItem('ms-acct')||'null')?.u===u)return true;
  }catch{}
  last=null;
  return false;
 }
 function claim(){
  if(!here())return;
  const fresh=items().filter(x=>!before.has(x.id));if(!fresh.length)return;
  const s=load(),add=fresh.map(x=>x.id).filter(id=>!s.mine.includes(id));
  if(add.length&&here()){s.mine=s.mine.concat(add).slice(-200);save(s);}
 }
 const ask=async f=>{try{return await f();}catch{return null;}};
 function mine(k){
  if(!here())return [];
  const own=load().mine;
  return items().filter(x=>own.includes(x.id)&&(x.from==='your price alert'||x.m===k));
 }
 // Optional synchronous snapshot from an authenticated, account-scoped provider.
 // Never derive this from browser alerts or push sync signatures. Only nearAlert
 // consumes it, and provider IDs never enter the device ownership list.
 function accountLevels(k){
  try{
   if(!here())return [];
   const snapshot=world.accountAlerts?.(u);
   if(snapshot?.u!==u||snapshot.muted||!Array.isArray(snapshot.alerts))return [];
   return snapshot.alerts.filter(a=>a&&a.u===u&&a.active===true&&a.muted===false&&!a.paused&&!a.fired&&
    typeof a.id==='string'&&a.id.trim()&&a.k===k&&Number.isFinite(a.p)&&a.p>0&&['a','b'].includes(a.d))
    .map(a=>({account:true,id:a.id,p:a.p,d:a.d,from:'your price alert'}));
  }catch{return [];}
 }
 // Keep provider and device IDs in separate namespaces, even for directed rows.
 const present=(row,rows)=>rows.some(x=>x.id===row.id&&x.p===row.p&&x.d===row.d&&x.m===row.m);
 const valid=(row,k)=>present(row,row.account?accountLevels(k):mine(k));
 async function nearAlert(s,k){
  const rows=mine(k).filter(a=>a.m===k).concat(accountLevels(k));if(!rows.length)return null;
  const m1=await ask(()=>world.candles(k,'1m',2));
  const b=m1?.at?.(-1);
  if(!here()||!num(b?.close)||!Number.isFinite(b.time))return null;
  const quoteTime=b.time*1000,close=Number(b.close);
  const fresh=()=>{const age=now()-quoteTime;return age>=0&&age<RECENT;};
  if(!fresh())return null;
  const d1=await ask(()=>world.candles(k,'1d',15));
  if(!here()||!fresh()||!Array.isArray(d1)||d1.length<6)return null;
  const days=d1.slice(0,-1),usual=days.reduce((x,c)=>x+(c.high-c.low),0)/days.length;if(!(usual>0))return null;
  // Recheck for removal, mute or a changed account while candles were loading.
  const current=rows.some(r=>r.account)?accountLevels(k):[];
  const shared=rows.some(r=>!r.account)?mine(k):[];
  const eligible=rows.filter(r=>present(r,r.account?current:shared)&&
   (!r.d||(r.d==='a'?close<r.p:close>r.p)));
  // Keep the range gate and spoken gap in price units. Rank by the fraction
  // of each target still to go, retaining the first eligible row on ties.
  let a=null;
  for(const row of eligible){
   const away=Math.abs(row.p-close);
   if(away>0&&away<=usual/4&&(!a||away/row.p<a.away/a.p))a={...row,away};
  }
  if(!a)return null;
  const id='alert:'+k+':'+a.p;if(s.told[id]&&day()-s.told[id]<7)return null;
  // Use the delivered quote, even if the feed later mutates its candle object.
  const reason='When I mentioned it, '+desk.name(k)+' was at '+fmt(close)+', '+fmt(a.away,close)+
   (close<a.p?' below ':' above ')+a.from+' at '+fmt(a.p)+'. The gap was within one quarter of the average daily range ('+
   fmt(usual,close)+' over '+days.length+' days). It was the closest eligible alert by percentage of its target price.';
  return {kind:'alert',id,reason,valid:()=>fresh()&&valid(a,k),text:desk.name(k)+' is at '+fmt(close)+', '+fmt(a.away,close)+' from '+a.from+' at '+fmt(a.p)+'. A normal day covers about '+fmt(usual,close)+'.',
   why:a.from+' at '+fmt(a.p)+' on the chart you have open, and the last '+days.length+' daily candles.'};
 }
 async function release(s,k){
  const initial=mine(k);if(!initial.length&&!k)return null;
  const E=await ask(()=>world.events());if(!Array.isArray(E)||!here())return null;
  const current=mine(k),rows=initial.filter(row=>present(row,current));
  const due=E.map(e=>({t:Date.parse(e&&e.at),p:String(e&&e.key||'').split('|')})).filter(e=>e.p[1]&&e.t-now()>SOON&&e.t-now()<=LATER&&new Date(e.t).toDateString()===new Date(now()).toDateString()).sort((a,b)=>a.t-b.t);
  for(const e of due){
   const hit=m=>e.p[0]==='ALL'||legs(m).includes(e.p[0]);
   const a=rows.find(r=>hit(r.m)),m=a?a.m:k&&hit(k)?k:null;if(!m)continue;
   const id='news:'+e.p.join('|')+':'+e.t;if(s.told[id])continue;
   const fact=a?'you have '+(a.from==='your price alert'?'a price alert':'an alert line')+' on '+desk.name(m)+' at '+fmt(a.p):'you have the '+desk.name(m)+' chart open';
   return {kind:'news',id,valid:()=>!a||valid(a,k),text:(e.p[0]==='ALL'?'':e.p[0]+' ')+e.p[1]+' is due at '+clock(e.t)+' (in '+hours(e.t-now())+'), and '+fact+'.',why:'the desk’s release calendar, and because '+fact+'.'};
  }
  return null;
 }
 async function journal(s,k){
  if(!k)return null;
  const E=await ask(()=>world.journal());if(!Array.isArray(E))return null;
  const rows=E.filter(e=>e&&desk.key(e.symbol)===k&&Date.parse(e.closedAt)<=now()&&now()-Date.parse(e.closedAt)<FRESH).sort((a,b)=>Date.parse(b.closedAt)-Date.parse(a.closedAt)).slice(0,5);
  if(!rows.length)return null;
  const id='pattern:'+k;
  if(rows.length>=3&&!(s.told[id]&&day()-s.told[id]<7)){
   const count=f=>rows.filter(f).length,off=count(e=>e.plan==='no');
   const mood=['revenge','rushed','greedy','fearful','bored','tired'].map(m=>[m,count(e=>e.mood===m)]).sort((a,b)=>b[1]-a[1])[0];
   const said=off>=3?off+' of your last '+rows.length+' '+desk.name(k)+' trades are marked “plan not followed”':mood[1]>=3?mood[1]+' of your last '+rows.length+' '+desk.name(k)+' trades are marked “'+mood[0]+'”':'';
   if(said)return {kind:'journal',id,text:said+'.',why:'your own marks in your trade journal, over the last 30 days.'};
  }
  const e=rows[0],lesson=typeof e.lesson==='string'?e.lesson.replace(/[\x00-\x1f<>]+/g,' ').trim():'';
  // their own words only, and never a line that would read as a call to trade
  if(!lesson||/\b(?:buy|sell|go long|go short)\b/i.test(lesson))return null;
  const lid='lesson:'+(e.id||e.key||e.closedAt)+':'+lesson.length;if(s.told[lid])return null;
  return {kind:'journal',id:lid,text:'On your last '+desk.name(k)+' trade you wrote this lesson: “'+lesson.slice(0,200)+(lesson.length>200?'…':'')+'”',why:'the lesson on your journal entry for the trade closed on '+date(e.closedAt)+'.'};
 }
 // ctx: {market: the open chart's market, coachDay: the day the coach last spoke, free(): still a good moment}
 async function suggest(ctx={}){
  let s=load();
  if(last&&(s.muted||s.quiet||s.off[last.kind]))last=null;
  if(!here()||asleep||s.muted||s.quiet||s.day===day()||ctx.coachDay===day())return '';
  const started=generation;
  asleep=true;
  try{
   claim();
   const k=ctx.market?desk.key(ctx.market):null;
   for(const [kind,find] of [['alert',nearAlert],['news',release],['journal',journal]]){
    if(s.off[kind]||kind==='alert'&&!k)continue;
    const r=await find(s,k);if(started!==generation||!here())return '';if(!r)continue;
    s=load();if(s.muted||s.quiet||s.off[kind]||s.day===day()||ctx.free&&!ctx.free())return '';   // switched off, or the moment passed, while reading
    if((r.valid&&!r.valid())||!here()||started!==generation)return '';
    s.day=day();s.told[r.id]=day();
    for(const x in s.told)if(day()-s.told[x]>60)delete s.told[x];
    if(!save(s))return '';   // what cannot be remembered would be said again
    last={...r,at:now(),day:s.day};
    return r.text+'\nFrom: '+r.why+' Say “not helpful” or “stop volunteering”.';
   }
   return '';
  }finally{asleep=false;}
 }
 // every message passes here; a reply only for words that are about these remarks
 function heard(raw){
  const q=q0(raw),age=last?now()-last.at:Infinity;
  if(!q||q.length>120){last=null;return null;}
  if(last&&(!here()||age<0||age>=RECENT))last=null;
  const recent=last;
  const set=(change,text)=>{const s=load();change(s);return {text:save(s)?text:'I couldn’t save that on this device. Nothing changed.'};};
  if(recent&&DISMISS.test(q)){last=null;return set(s=>{s.off[recent.kind]=true;},'Dropped. I will not raise '+KEYS[recent.kind]+' remarks again. Say “turn remarks on” to bring them back.');}
  if(OFF.test(q)){last=null;return set(s=>{s.quiet=true;},'Understood: I will not bring up alerts, releases or your journal unasked. Say “turn remarks on” to change that. Release heads-ups, fired alerts and the coach’s reminders have their own switches.');}
  if(ALSO.test(q)){const s=load();s.quiet=true;save(s);last=null;return null;}
  if(ON.test(q)||ALSO_ON.test(q))last=null;
  if(ON.test(q))return set(s=>{s.quiet=false;s.off={};},'On again: at most one remark a day from your alerts, the release calendar or your journal, with its source.');
  if(ALSO_ON.test(q)){const s=load();s.quiet=false;s.off={};save(s);return null;}
  if(recent&&(WHY.test(q)||recent.kind==='alert'&&alertQuestion(q0(raw,true)))){
   const s=load();
   // A failed state read also fails closed: the delivery record must still exist.
   if(!s.muted&&!s.quiet&&!s.off[recent.kind]&&s.told[recent.id]===recent.day&&
      (!recent.valid||recent.valid())&&here()&&last===recent)
    return {text:recent.reason||'From '+recent.why};
  }
  last=null;   // the talk moved on: a later “not helpful” is about something else
  return null;
 }
 return {suggest,heard,claim,release(){generation++;last=null;}};
}
const api={create,OFF,ALSO};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnProactive=api;
})(typeof window!=='undefined'?window:globalThis);

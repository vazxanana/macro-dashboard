/* What the companion says without being asked, from the reader's own context (29 Dec 2026). It fills only the gaps the older
   voices leave: the half-hour release heads-up (assets/pet-desk.js), price alerts that fire and reminders (assets/pet-tasks.js),
   the coach's kept goals and mistakes (assets/saturn-coach.js) and the session's limits (assets/companion-session.js) stay theirs.
   Three remarks, each naming the fact it comes from: the price is near one of the reader's own alerts on the open chart; a
   release later today can move a market they have an alert on, or the open one; their trade journal holds a lesson or a repeated
   note on the open market. One a day at most, never on a day the coach has already spoken. Words switch it off and it stays off.
   It reads this device and the site's own market and journal reads, sends nothing anywhere, and only talks. */
(function(root){
'use strict';
const DAY=864e5,RECENT=6e5,SOON=30*6e4,LATER=4*36e5,FRESH=30*DAY,SEEN='aureum.saturn.proactive.seen';
const KEYS={alert:'price alert',news:'release',journal:'journal'};
const q0=t=>String(t||'').replace(/[’]/g,"'").replace(/\s+/g,' ').trim().toLowerCase().replace(/^(?:(?:ok(?:ay)?|hey|hi|please|saturn|hyperion|atassa)\b[,:]? *)+/,'').replace(/[.!?]+$/,'').replace(/(?: please| any ?more| again)+$/,'').trim();
const KIND='(?:(?:proactive|unprompted|context(?:ual)?) )?(?:remarks?|tips|suggestions|observations|volunteering|speaking up)';
const OFF=new RegExp('^(?:(?:stop|quit|disable|turn off|switch off|mute|no more) (?:(?:all|the|your|these|those|with the) )*(?:'+KIND+'|(?:proactive|unprompted) (?:messages|alerts|heads[- ]?ups?))(?: (?:me|things|stuff|anything|to me))?'
 +'|(?:don\'?t|do not|stop) (?:volunteer(?:ing)?(?: (?:things|stuff|anything|information))?|(?:speak(?:ing)?|talk(?:ing)?) (?:up )?(?:first|unprompted|unless (?:i ask|asked|spoken to))|tell(?:ing)? me (?:things|stuff|anything) (?:unprompted|unasked|unless i ask|i didn\'?t ask (?:for|about)))'
 +'|only (?:speak|talk|answer) when (?:i ask|asked|spoken to|i talk to you))$');
// the general "stop reminding me" words belong to the coach and the session heads-ups too: this goes quiet and lets them answer
const ALSO=/^(?:(?:stop|disable|turn off|switch off|mute|no more) (?:(?:all|the|your|proactive|coach(?:ing)?) )*(?:reminders|messages|nudges|check[- ]?ins|interruptions|heads[- ]?ups?|reminding me|interrupting(?: me)?)|(?:don'?t|do not) (?:remind|interrupt|message|bother) me|(?:stop|quit) (?:nagging|pestering|bugging|interrupting)(?: me)?|(?:be quiet|leave me alone))$/;
const ON=new RegExp('^(?:(?:turn|switch) (?:(?:your|the) )?'+KIND+' (?:back )?on|(?:turn on|switch on|enable|resume|start) (?:(?:your|the) )?'+KIND+'|(?:you can )?(?:start )?(?:volunteer(?:ing)?|speak(?:ing)? up))$');
const ALSO_ON=/^(?:(?:turn|switch) (?:(?:your|the) )?reminders (?:back )?on|(?:turn on|switch on|enable|resume) (?:(?:your|the) )?reminders)$/;
const DISMISS=/^(?:dismiss(?: (?:it|that))?|(?:that(?:'s| is| was)? )?(?:not helpful|unhelpful|not useful|useless|annoying)|that didn'?t help|(?:don'?t|do not|stop) (?:tell(?:ing)? me|say(?:ing)?|show(?:ing)?(?: me)?|bring(?:ing)? up) (?:that|this|these|those)(?: (?:kind of )?(?:thing|things|one|ones))?|stop that)$/;
const WHY=/^(?:why (?:did you (?:say|tell me|bring up|mention)(?: me)? (?:that|this|it)|are you (?:saying|telling me) (?:that|this)|that)|how do you know (?:that|this)|where (?:is that from|did (?:that|this) come from))$/;
const num=(v)=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:null;};
const fmt=(p,ref=p)=>p.toLocaleString('en-GB',{minimumFractionDigits:ref>=50?1:4,maximumFractionDigits:ref>=1000?1:ref>=50?2:5});   // a distance is written like its price
const hours=ms=>{const m=Math.round(ms/6e4);return m<60?m+' minutes':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'');};
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const legs=k=>/^(?:eur|gbp|aud|nzd|usd|cad|chf|jpy){2}$/.test(k)?[k.slice(0,3).toUpperCase(),k.slice(3).toUpperCase()]:k==='de40'?['EUR']:k==='uk100'?['GBP']:k==='jp225'?['JPY']:['USD'];

/* u: the account; store(): this device; desk: {key(text) -> market or null, name(k)}; world: {alerts() -> [{k,p}], lines(k) -> [price],
   candles(k,tf,n), events(), journal() -> entries} */
function create({u,store,desk,world,now=()=>Date.now()}){
 const KEY='aureum.saturn.proactive.v1:'+u;
 let last=null,asleep=false;
 const day=()=>{const d=new Date(now());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY);};
 const load=()=>{const s={quiet:false,off:{},day:0,told:{}};try{const r=JSON.parse(store().getItem(KEY));if(r&&typeof r==='object')Object.assign(s,r);}catch{}
  if(!s.off||typeof s.off!=='object')s.off={};if(!s.told||typeof s.told!=='object')s.told={};return s;};
 const save=s=>{try{store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}};
 // Alerts and chart lines are kept by the browser, not by the account: once a second account has used this browser they are nobody's in particular
 function ownDevice(){
  try{let L=JSON.parse(store().getItem(SEEN)||'[]');if(!Array.isArray(L))L=[];
   if(!L.includes(u)){L.push(u);store().setItem(SEEN,JSON.stringify(L.slice(-5)));}
   let synced=null;try{synced=JSON.parse(store().getItem('cp-sync-base')||'null')?.u||null;}catch{}
   return L.length===1&&(!synced||synced===u);
  }catch{return false;}
 }
 ownDevice();
 const ask=async f=>{try{return await f();}catch{return null;}};
 function mine(k){
  if(!ownDevice())return [];
  const out=[];
  for(const a of world.alerts()||[])if(a&&num(a.p)&&desk.key(a.k))out.push({m:desk.key(a.k),p:+a.p,from:'your price alert'});
  if(k)for(const p of world.lines(k)||[])if(num(p))out.push({m:k,p:+p,from:'the alert you put on a chart line'});
  return out;
 }
 async function nearAlert(s,k){
  const rows=mine(k).filter(a=>a.m===k);if(!rows.length)return null;
  const [m1,d1]=[await ask(()=>world.candles(k,'1m',2)),await ask(()=>world.candles(k,'1d',15))];
  const b=m1?.at?.(-1);if(!b||!num(b.close)||!(now()-b.time*1000<RECENT)||!d1||d1.length<6)return null;   // a shut market is not "close"
  const days=d1.slice(0,-1),usual=days.reduce((x,c)=>x+(c.high-c.low),0)/days.length;if(!(usual>0))return null;
  const a=rows.map(r=>({...r,away:Math.abs(r.p-b.close)})).filter(r=>r.away>0&&r.away<=usual/4).sort((x,y)=>x.away-y.away)[0];
  if(!a)return null;
  const id='alert:'+k+':'+a.p;if(s.told[id]&&day()-s.told[id]<7)return null;
  return {kind:'alert',id,text:desk.name(k)+' is at '+fmt(b.close)+', '+fmt(a.away,b.close)+' from '+a.from+' at '+fmt(a.p)+'. A normal day covers about '+fmt(usual,b.close)+'.',
   why:a.from+' at '+fmt(a.p)+' on the chart you have open, and the last '+days.length+' daily candles.'};
 }
 async function release(s,k){
  const rows=mine(k),markets=[...new Set([...rows.map(r=>r.m),...(k?[k]:[])])];if(!markets.length)return null;
  const E=await ask(()=>world.events());if(!Array.isArray(E))return null;
  const due=E.map(e=>({t:Date.parse(e&&e.at),p:String(e&&e.key||'').split('|')})).filter(e=>e.p[1]&&e.t-now()>SOON&&e.t-now()<=LATER&&new Date(e.t).toDateString()===new Date(now()).toDateString()).sort((a,b)=>a.t-b.t);
  for(const e of due){
   const hit=m=>e.p[0]==='ALL'||legs(m).includes(e.p[0]);
   const a=rows.find(r=>hit(r.m)),m=a?a.m:k&&hit(k)?k:null;if(!m)continue;
   const id='news:'+e.p.join('|')+':'+e.t;if(s.told[id])continue;
   const fact=a?'you have '+(a.from==='your price alert'?'a price alert':'an alert line')+' on '+desk.name(m)+' at '+fmt(a.p):'you have the '+desk.name(m)+' chart open';
   return {kind:'news',id,text:(e.p[0]==='ALL'?'':e.p[0]+' ')+e.p[1]+' is due at '+clock(e.t)+' (in '+hours(e.t-now())+'), and '+fact+'.',why:'the desk’s release calendar, and because '+fact+'.'};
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
  let s=load();if(asleep||s.quiet||s.day===day()||ctx.coachDay===day())return '';
  asleep=true;
  try{
   const k=ctx.market?desk.key(ctx.market):null;
   for(const [kind,find] of [['alert',nearAlert],['news',release],['journal',journal]]){
    if(s.off[kind]||kind==='alert'&&!k)continue;
    const r=await find(s,k);if(!r)continue;
    s=load();if(s.quiet||s.off[kind]||s.day===day()||ctx.free&&!ctx.free())return '';   // switched off, or the moment passed, while reading
    s.day=day();s.told[r.id]=day();
    for(const x in s.told)if(day()-s.told[x]>60)delete s.told[x];
    if(!save(s))return '';   // what cannot be remembered would be said again
    last={...r,at:now()};
    return r.text+'\nFrom: '+r.why+' Say “not helpful” or “stop volunteering”.';
   }
   return '';
  }finally{asleep=false;}
 }
 // every message passes here; a reply only for words that are about these remarks
 function heard(raw){
  const q=q0(raw),recent=last&&now()-last.at<RECENT?last:null,was=last;
  if(!q||q.length>120)return null;
  const set=(change,text)=>{const s=load();change(s);return {text:save(s)?text:'I couldn’t save that on this device. Nothing changed.'};};
  if(OFF.test(q)){last=null;return set(s=>{s.quiet=true;},'Understood: I will not bring up alerts, releases or your journal unasked. Say “turn remarks on” to change that. Release heads-ups, fired alerts and the coach’s reminders have their own switches.');}
  if(ALSO.test(q)){const s=load();s.quiet=true;save(s);last=null;return null;}
  if(ON.test(q))return set(s=>{s.quiet=false;s.off={};},'On again: at most one remark a day from your alerts, the release calendar or your journal, with its source.');
  if(ALSO_ON.test(q)){const s=load();s.quiet=false;s.off={};save(s);return null;}
  if(recent&&DISMISS.test(q)){last=null;return set(s=>{s.off[recent.kind]=true;},'Dropped. I will not raise '+KEYS[recent.kind]+' remarks again. Say “turn remarks on” to bring them back.');}
  if(recent&&WHY.test(q))return {text:'From '+was.why};
  last=null;   // the talk moved on: a later “not helpful” is about something else
  return null;
 }
 return {suggest,heard,release(){last=null;}};
}
const api={create,OFF,ALSO};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnProactive=api;
})(typeof window!=='undefined'?window:globalThis);

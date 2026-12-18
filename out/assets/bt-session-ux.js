/* ChronosTrade session helpers. No network or broker actions. */
(function(host,make){const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else host.BT_SESSION_UX=api;})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const TRADE_FIELDS=['id','side','openedAt','closedAt','entry','stop','target','exit','reason','units','R','net','mfe','mae','tags','note'];
  const MAX_IMPORT_BYTES=12*1024*1024;
  function csvCell(v){
    if(v==null)return '';
    if(typeof v==='number')return Number.isFinite(v)?String(v):'';
    const s=String(v), normalized=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s;
    return /[",\r\n]/.test(normalized)?'"'+normalized.replace(/"/g,'""')+'"':normalized;
  }
  function tradeCSV(trades){
    const stamp=t=>Number.isFinite(t)&&Math.abs(t)<=8640000000000?new Date(t*1000).toISOString():'';
    const lines=trades.map(t=>TRADE_FIELDS.map(k=>{
      let value=t[k];
      if(k==='openedAt'||k==='closedAt')value=stamp(value);
      if(k==='tags')value=(Array.isArray(value)?value:[]).join(';');
      return csvCell(value);
    }).join(','));
    return [TRADE_FIELDS.join(','),...lines].join('\r\n')+'\r\n';
  }
  function importedSession(s,markets,tfs){
    const m=s&&markets.find(m=>m[0]===s.sym);
    if(!m||typeof s.tf!=='string'||s.tf==='1w'||!Object.hasOwn(tfs,s.tf))throw Error('Choose a file with a supported market and timeframe.');
    const from=s.from,to=s.to,startAt=s.startAt;
    if(![from,to,startAt].every(Number.isSafeInteger)||from<0||startAt<from||startAt>to||to<=from||to-from>125*86400||Math.ceil((to-from)/tfs[s.tf])>155000)
      throw Error('The saved date range is invalid or too large to replay.');
    const a=s.acct;
    if(!a||![a.start,a.balance].every(Number.isFinite)||a.start<=0||!['positions','orders','closed'].every(k=>Array.isArray(a[k])&&a[k].length<=12000&&a[k].every(x=>x&&typeof x==='object'&&!Array.isArray(x))))
      throw Error('The file is missing a valid paper account and trade lists.');
    if(!Number.isSafeInteger(s.idx)||s.idx<0||s.idx>155000||
        (s.mom!=null&&(!Number.isFinite(s.mom)||s.mom<from||s.mom>to+tfs[s.tf])))
      throw Error('The saved replay position is outside the candle range.');
    if(s.ch!=null&&(!s.ch.firm||!Array.isArray(s.ch.firm.phases)||!s.ch.firm.phases[s.ch.phase]||!Array.isArray(s.ch.history)||!s.ch.days||typeof s.ch.days!=='object'))
      throw Error('The file is missing its challenge rules or progress.');
    return {...s,dec:m[2],name:typeof s.name==='string'?s.name.trim().slice(0,120):'',acct:{...a,nextId:Math.max(Number.isSafeInteger(a.nextId)?a.nextId:1,...['positions','orders','closed'].flatMap(k=>a[k].map(x=>Number.isSafeInteger(x.id)?x.id+1:1))),commission:Number.isFinite(a.commission)?a.commission:0,spread:Number.isFinite(a.spread)?a.spread:0}};
  }
  function shortcutEvent(e,doc,{allowGuide=false}={}){
    const t=e.target, w=typeof t?.closest==='function'&&t.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]');
    return !e.defaultPrevented&&!e.isComposing&&!w&&!doc.querySelector(allowGuide?'dialog[open]:not(#guide)':'dialog[open]');
  }
  function nativeKeyTarget(t){return typeof t?.closest==='function'&&!!t.closest('button,a[href],summary,[role=button],[role=tab],[role=menuitem]');}
  function moveCursor(moment,target,lastStart,hasBars){
    if(!hasBars)return 'Load a replay first.';
    if(!Number.isFinite(target))return 'Pick a valid UTC date and time.';
    if(target<moment)return 'Jump forward only; use Undo to go back a bar.';
    if(target>lastStart)return 'That time is outside the loaded candles. Choose a time within this session.';
    return '';
  }
  function matchingSessions(entries,query,displayName){
    const words=String(query??'').trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(s=>s&&s.acct&&Array.isArray(s.acct.closed)).filter(s=>{
      const text=[s.name,s.sym,s.tf,displayName(s)].join(' ').toLowerCase();
      return words.every(w=>text.includes(w));
    }).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0));
  }
  return Object.freeze({MAX_IMPORT_BYTES,csvCell,tradeCSV,importedSession,shortcutEvent,nativeKeyTarget,moveCursor,matchingSessions});
});

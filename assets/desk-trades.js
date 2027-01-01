// The LIT desk and the Engulfing desk (21 Nov 2026, owner: "The same for LIT and the same for engulfing. Plenty of trades and
// same panel like ict"). One card code for both: it reads the desk's stored record (council/edge-desks.mjs -> council-data
// lit/desk.json, eg/desk.json) and draws the Open now panel, the tiles, the trades with their logs and the closed R by day,
// like the Mosha desk's trades card. "Chart" opens a trade in the Mosha desk's replay chart, moved into this desk while it is
// open. DISPLAY ONLY: no order, no storage, no council file is written; these are paper records of one reading, not a tested rule.
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  var SOP = root.MS_MOSHA_SOP; if (!SOP) return;
  var DESKS = { msnr: { file: 'msnr/desk.json', title: 'MSNR trades', sub: 'the owner\'s earlier scalp method on eleven markets, and the gold plan · paper only · each trade with its log', key: 'EG = an engulf; SNR = support and resistance; QM = the entry level left after a change of direction.',
      what: 'Two readings. (1) The owner\'s earlier scalp method (direction call + M15 / M5 engulf), which is not an entry of the plan documents. On H4 candles with Daily key levels, a close beyond the last swing that stood before price first touched a Daily level turns the call; an entry is a 15-minute engulf, then a 5-minute engulf the same way within 45 minutes, at the next 5-minute open, stop past the trigger pair, a 6R target in the 12-16 UTC window and 3R at other hours, out after 5 days; only entries with the call are kept (12-16 UTC and other hours are listed apart). The desk\'s own study of this rule failed after costs. (2) On gold: a Daily candle rejects a Daily level and an H4 candle then breaks its last swing the same way; inside an H4 engulf zone of that side (or an opposite zone that failed) a 15- or 30-minute engulf gives a limit at its zone, stop 30 pips, target 60 pips (the owner\'s pick on the 2026 records; the plan\'s own figure is 90), at most two entries a day; a trade ends at its stop or its target. A second entry type is listed apart: the same plan with a QM on 15- or 30-minute candles (a low, a high, a lower low, a close back above that high) and a limit at the first low\'s candle, sharing the two-a-day limit; the QM\'s exact shape is read from a sketch, so it is the desk\'s reading. A "strong" H4 break is not defined, so any close beyond the last H4 level counts; Daily open-close levels (two same-colour candles) count as key levels.' },
    eg: { file: 'eg/desk.json', title: 'Engulfing trades', sub: 'the engulf rule on daily, 4-hour and 1-hour candles, five markets · paper only · each trade with its log', key: 'EG = an engulf; EF = a failed engulf; SOP = the three-timeframe plan, step by step; barrier = a level the price must break first.',
      what: 'The rule is the live Gold daily engulf: a candle closes beyond the last opposite candle of the three before it, on the right side of its 20-candle average; a limit rests at that candle\'s edge with the stop past its far edge, 10R target, a 1R trail from +2R, out after 10 candles (on D1 and H4 this desk takes a plain 4R target instead, the owner\'s pick on the 2026 records). The council trades it on gold\'s daily candles, buys only; the H4 and H1 readings, the sells and the other markets are this desk\'s own choice. The rule\'s book study did not pass its bar. Three zone methods are listed beside it, each with a 30-pip stop on gold\'s scale: the plan (the Daily\'s last engulf gives the side; in an H4 engulf zone of that side, or an opposite H4 zone that failed, a 15- or 30-minute engulf, then on 5-minute candles an opposite zone fails and a limit rests at the 5-minute engulf zone behind it), the short method (the same entry where the Daily is not on that side) and the direct entry (a fresh H4 zone left alone for two H4 candles, a fresh H1 zone inside it, a fresh 15-minute zone inside that, a limit at the 15-minute zone, no target: the stop trails behind each 5-minute engulf zone of the other side that fails). The plan and the short method take the target the owner picked for each on the 2026 records (1R; the short method with the next-candle engulf 4R). A method trade ends at its stop or its target (the direct entry at its trailed stop): there is no time limit. The three-timeframe SOP is listed apart, on three chains tagged swing (Daily zone, H4 engulf, H1 confirmation), intraday (H4, H1, M15) and scalp (H1, M15, M5): an engulf zone on the first timeframe still standing, price back in it and an engulf of the same side at it on the second, then an engulf of the same side at that one on the third, each completed by the first, second or third candle after its first candle; a limit rests at the middle (50 %) of the last zone, the stop sits past the far side of the second timeframe\'s zone, the target is 2R, and a trade ends at its stop or its target. The desk\'s own choices there: the confirmation must come within 24 candles, the order lives 24 candles, the target is exactly 2R, one position at a time a chain. The H4 EF barrier is listed apart too, from a gold example of 20-23 Nov 2026: an H4 engulf zone fails (an H4 candle closes through it, a sell zone above its top) and turns into a barrier the other way (a failed sell zone is a buy barrier, an EF); price comes back into it, then an M15 BO with it (a 15-minute close beyond the last M15 A level, a V level for a sell, and out of the zone); a limit rests at the zone\'s near side (its top for a buy), the stop sits past its far side by the desk\'s buffer, and the target is the near side of the nearest H4 engulf zone of the other side still standing ahead, taken only when it is 2R or more away; a trade ends at its stop or its target. The desk\'s own choices there: the barrier counts for 20 days after it failed and until an H4 candle closes back through it, the BO must come within 48 15-minute candles of the return, the order lives 24 15-minute candles and is cancelled by a 15-minute close back through the zone or by price reaching the target first, one setup a barrier, one position at a time a market.' },
    // the seven desks of the passing edges (23 Nov 2026, council/edge-desks-2.mjs): each the trades of one study's own rule
    lyriac: { file: 'lyriac/desk.json', title: 'Lyriac trades', sub: 'the gold breakout and the USD/JPY breakout as one desk · each rule by its own study · paper only · each trade with its log', passing: true, noTarget: 'none · out at its set time',
      what: 'Lyriac is the rules that pass the desk\'s tests, kept together. (1) Gold breakout and (2) USD/JPY breakout: each weekday the levels are the UTC open plus and minus half the previous day\'s range; the first one traded through is taken, the stop back at the open, no target, out at 21:00 UTC. (3) Gotobi fade: on a Japanese settlement day USD/JPY is sold at 00:55 UTC, the stop 1.5 x the usual move of that window, out at 06:00 UTC. As one book at 1R each with two smaller calendar rules, 2016 to Nov 2026 made +43.6R a year (month t 4.81) with a worst drawdown of 49.8R and one losing year, 2023 (passing-rules-book): every one of those years was used to find at least one of the rules, so that describes the past and is not proof. The forward records of each rule are still too short to judge. The desk records every trade the rules give; results are before costs.' },
    nq2: { file: 'nq2/desk.json', title: 'NQ2 trades', sub: 'the two Nasdaq leads the demo job trades (l1, l5) and the gold 8-swing break · paper only · each trade with its log', passing: true,
      what: 'NQ2 is the two Nasdaq 100 readings the Nasdaq demo job trades. l1: an hourly close stretched more than 2 ATR above its 20-hour average AND above the highest high of the 10 hours before; stop 1 ATR, 4R, out after 48 hourly candles. l5: a close stretched above both its 20-hour and 50-hour averages, above the 200-hour average, in high volatility; stop 0.75 ATR, 3R, out after 240 hourly candles. Both buy the next hour\'s open, one position at a time a reading. Filled at the demo broker\'s own quotes for December 2023 to November 2026 they made +0.27R and +0.36R a trade after financing (nq1-leads-exec), but in years the search that found them had already read, out of about 118 million tries: candidates, not proven. The desk records every trade from 1 January 2026, before costs; those months are inside the years already read, and only trades from 26 November 2026 are forward. The two readings are often long at the same time, so their totals do not add. The gold breakout (owner, 26 November 2026) is the Gold breakout desk\'s own rule and trades: gold\'s UTC open plus or minus half the previous day\'s range, stop back at the open, out at 21:00 UTC; it passed at the broker\'s own quotes on years already read and has a forward record running.' },
    // Obsidian (5 Dec 2026, owner): trades only; the rules are not described in this public script (api/_obscut.js)
    obsidianx: { version: 'X', title: 'Obsidian X trades', sub: 'Portfolio B + gold + NQ ORB' },
    obsidian5: { version: 5, title: 'True Obsidian trades', sub: 'V5 + V3 paper replay' },
    obsidian3: { version: 3, file: 'obsidian/v3.json', title: 'Obsidian V3 trades', sub: 'every trade with its stop', passing: true, tradesOnly: true, what: 'Paper trades of the same rules, history and new ones; orders on your own accounts are on the Live page. Open positions at each annual reset are excluded. After costs uses 0.20 per gold trade and 0.0054% of Nasdaq entry price.' },
    obsidian: { file: 'obsidian/desk.json', title: 'Obsidian trades', sub: 'every trade with its stop', passing: true, tradesOnly: true, what: 'The Obsidian desk\'s trades, each with its entry, stop, target and result.' },
    dom: { file: 'dom/desk.json', title: 'DOM zone trades', sub: 'the H1 dominant-zone limit of the demo job, on gold · paper only · each trade with its log', passing: true,
      what: 'The H1 dominant-zone limit exactly as the demo job reads it (council/dom-demo.mjs): two H1 candles of one colour, the second closing beyond the first\'s extreme, make a zone on the first candle\'s body; with the price on the right side and the zone\'s near edge within 1 ATR(14) of H1, a limit rests there for 24 hours (one order a zone, at most 3 orders and positions a market), the stop past the far side by half the round trip + 0.25 ATR, a 2R target. The rule passed before costs on mid candles 2005-2026 (dom-zone-holdout), but a random recent candle body does as well (dom-placebo), and on the demo broker\'s own bid / ask it lost (dom-tick-exec: -0.111R a filled trade, n 1,706, month t -3.73). This desk is a paper record of the rule as the demo job runs it, not evidence of an edge; the job\'s 20-a-account cap is not applied here. Results are before costs.' } };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // 6 Dec 2026: thousands separators on R totals and shown prices, like the rest of the Desk; fP stays plain for the numeric export
  var grp = function (s) { var p = String(s).split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return p.join('.'); };
  var fR = function (v) { return v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + grp(Math.abs(v).toFixed(2)) + 'R'; };
  var utc = function (s) { return SOP.when(s); };   // plain dates, assets/mosha-sop.js (6 Dec 2026)
  var word = function (d) { return d > 0 ? 'buy' : 'sell'; };
  var fN = function (n) { return typeof n === 'number' && isFinite(n) ? n.toLocaleString('en-GB') : String(n == null ? '' : n); };   // 29,156, not 29156 (6 Dec 2026)
  var mk = function (r) { return SOP.ALL[r.market] ? r.market : 'xau'; }, fP = function (r, v) { return SOP.fmt(mk(r))(v); }, fPd = function (r, v) { return grp(fP(r, v)); }, nm = function (r) { return SOP.ALL[mk(r)].name; };
  // The rule filter (6 Dec 2026, phone pass): up to KIND_CHIPS rules stay buttons; more (Obsidian has about twenty) fold into one
  // select, so the filter is one row on a phone instead of a block of chips. Never drawn for a trades-only file (S.trades).
  var KIND_CHIPS = 6;
  function kindPick(kinds, kl, rows, S) {
    var cur = S.kind === 'all' || kinds.indexOf(S.kind) < 0 ? 'all' : S.kind, n = function (kd) { return rows.filter(function (r) { return r.kind === kd; }).length; };
    var b = function (v, t, c) { return '<button type="button" class="mo-sop-b" data-dk-kind="' + esc(v) + '" aria-pressed="' + (cur === v) + '">' + esc(t) + ' (' + fN(c) + ')</button>'; };
    if (kinds.length <= KIND_CHIPS) return b('all', 'All', rows.length) + kinds.map(function (kd) { return b(kd, kl(kd), n(kd)); }).join('');
    var o = function (v, t, c) { return '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(t) + ' (' + fN(c) + ')</option>'; };
    return '<label class="dk-kind"><span>Rule</span><select class="mo-sop-b" data-dk-kind-sel>' + o('all', 'Every rule', rows.length) + kinds.map(function (kd) { return o(kd, kl(kd), n(kd)); }).join('') + '</select></label>';
  }
  var EXIT = { target: 'target', stopped: 'stopped', trail: 'trailing stop', time: 'time limit', breakeven: 'break-even', dayend: 'day end' };
  // 4 Dec 2026: kinds that left their desk (the gold breakout on NQ2, the gotobi fade on Lyriac) and the DOM desk's seven other markets;
  // the stored files keep their old records until the tracker rewrites them
  var GONE = { 'nq2-t1': 1, 'lyriac-gotobi': 1 };
  var ST = {};
  // Obsidian opens on its forward record: with the replay on top (worked out afterwards) its totals read as a proven result (23 Dec 2026)
  var FWD = { obsidian: true };
  function st(k) { return ST[k] || (ST[k] = { state: 'idle', rows: null, file: null, open: {}, kind: 'all', mk: 'all', src: FWD[k] ? 'live' : 'both', all: false }); }
  function isReplay(k) { return k === 'obsidian5' || k === 'obsidianx'; }
  function isPaper(k) { return isReplay(k) || k === 'obsidian3'; }
  // Obsidian X: the owner, and a member with the X switch (trades only: no rule, source or strategy log)
  function mayX() { var P = root.MS_PERMS || {}; return document.documentElement.dataset.role === 'owner' || (visible() && !!P.obsidian && !!P.obsidianX); }
  function mayReplay(k) { return k === 'obsidianx' ? mayX() : document.documentElement.dataset.role === 'owner'; }
  function visible() { var ds = document.documentElement.dataset; return ds.role !== 'public'; }
  // Reuse Original's running paper engine so X sees the same fills, exits and open risk.
  const goldCut = Date.UTC(2026,11,24)/1000;
  const goldNames = new Map([['obsidian-g1','Gold engulf failure'],['obsidian-g2','Gold swing break'],['obsidian-g3','Gold engulf limit']]);
  const isoDay = sec => new Date(sec*1000).toISOString().slice(0,10);
  function goldForward(archive, file) {
    if (!Array.isArray(file?.records) || !file.records.length || !Number.isFinite(Date.parse(file.at))) throw Error('Gold feed unavailable');
    const seen = new Set(archive.map(r=>r.originalId).filter(Boolean));
    const open=[], closed=[];
    for (const r of file.records) {
      const name=file.trades?'Paper':goldNames.get(r.kind), pending=r.status==='open';
      if (!name || (r.market && r.market!=='xau') || !r.id || seen.has(r.id) ||
          (!pending && !(r.endT>=goldCut))) continue;
      const risk=Math.abs(r.entry-r.stop);
      if (!(risk>0) || !Number.isFinite(r.t) || ![1,-1].includes(r.side) ||
          (!pending && (!Number.isFinite(r.R) || !Number.isFinite(r.exit)))) continue;
      seen.add(r.id);
      const row={...r,id:'paper-'+r.id,originalId:r.id,market:'xau',rule:file.trades?undefined:'Original · '+name,
        originalGold:true,paperGold:true,weight:0.5,r0:risk,initialStop:r.stop,stopped:r.status==='stopped',exitType:r.status};
      if(pending) open.push(row);
      else closed.push({...row,day:isoDay(r.endT),netR:r.R-.30/risk});
    }
    sizeForward(archive,closed);
    return {open,closed,at:file.at};
  }
  function sizeForward(archive,closed){
    const daily=new Map(), months=new Map();
    for(const r of archive) daily.set(r.day,(daily.get(r.day)||0)+r.net);
    for(const [day,pct] of [...daily].sort()) {
      const month=day.slice(0,7);
      months.set(month,(months.get(month)??1)*(1+pct/100));
    }
    // Keep the original month-start sizing, including trades carried across month-end.
    const byDay=new Map();
    for (const r of closed.sort((a,b)=>a.endT-b.endT)) {
      if(!byDay.has(r.day)) byDay.set(r.day,[]);
      byDay.get(r.day).push(r);
    }
    const anchors=new Map();
    let month=isoDay(goldCut).slice(0,7), equity=months.get(month)??1;
    anchors.set(month,1);
    for(const [day,rows] of byDay) {
      const key=day.slice(0,7);
      if(key!==month){ month=key; anchors.set(month,equity); }
      for(const r of rows) r.net=r.netR*r.weight*(anchors.get(isoDay(r.t).slice(0,7))??1)/equity;
      equity*=1+rows.reduce((n,r)=>n+r.net,0)/100;
    }
  }
  const v3Names=new Map([...goldNames,['obsidian-f1','Nasdaq engulf'],['obsidian-l8','Nasdaq swing break'],['obsidian-l9','Nasdaq zone return'],['obsidian-m1','Nasdaq structure limit']]);
  function trackerRows(archive, original, v3, picks){
    const feed=original ? goldForward(archive,original) : {open:[],closed:[]};
    const open=feed.open, closed=feed.closed, seen=new Set();
    for(const r of v3?.records||[]){
      const pending=r.status==='open', risk=Math.abs(r.entry-r.stop);
      if(!r.id || seen.has(r.id) || !(risk>0) || (!pending && !(r.endT>=goldCut)) ||
        (pending && r.t<goldCut-86400*7) || !['xau','nas100'].includes(r.market) ||
        (!pending && (!Number.isFinite(r.R)||!Number.isFinite(r.exit))))continue;
      seen.add(r.id);
      const row={...r,id:'paper-v3-'+r.id,paperGold:true,v3:true,rule:v3.trades?undefined:'V3 · '+(v3Names.get(r.kind)||r.label||'Paper trade'),
        initialStop:r.stop,r0:risk,weight:.25,exitType:r.status,stopped:r.status==='stopped'};
      // An identical gold fill belongs to both filters but gets V3 sizing once.
      for(const list of [open,closed]){
        const index=list.findIndex(x=>x.originalGold && !x.v3 && x.market===r.market && x.t===r.t && x.side===r.side &&
          Math.abs(r.entry-x.entry)<.001 && Math.abs(r.stop-x.stop)<.001);
        if(index>=0){row.originalGold=true;row.shared=true;list.splice(index,1);}
      }
      if(pending)open.push(row);
      else closed.push({...row,day:isoDay(r.endT),netR:r.R-(r.market==='xau'?.20:r.entry*.000054)/risk});
    }
    for(const r of picks?.records||[]){
      const row={...r,paperGold:true,sourceTrue:true,netR:r.net/r.weight};
      if(r.status==='open')open.push(row);
      else closed.push({...row,day:isoDay(r.endT)});
    }
    sizeForward(archive,closed);
    return {open,closed,at:original?.at};
  }
  async function syncGold(force=false) {
    const k=$('v-obsidianx') && !$('v-obsidianx').hidden?'obsidianx':'obsidian5';
    const S=st(k), v=$('v-'+k);
    if(!S.archive || S.syncing || !v || v.hidden || document.hidden || !mayReplay(k))return;
    S.syncing=true; let same=false;
    try{
      // an unchanged file comes back as the very same text: it is not read again (2.4 MB of trades a minute until 25 Dec 2026)
      const held=S.texts || (S.texts={}), get=async (path,key)=>{
        const t=await root.msData.text(path,{fresh:force && S.sources?0:15000});
        if(t==null)return null;
        if(held[path]===t && S.sources?.[key])return S.sources[key];
        const j=JSON.parse(t); held[path]=t; return j;
      };
      const [original,v3,picks,flow]=await Promise.allSettled([
        k==='obsidianx'?get('obsidian/desk-new.json','original'):null,
        k==='obsidianx'?get('obsidian/v3-new.json','v3'):null,
        fetch('/api/evolve?portfolio=true-picks',{cache:'no-store'}).then(r=>r.ok?r.json():null),
        k==='obsidianx' && document.documentElement.dataset.role==='owner'?root.msData.text('obsidian/flow.json',{fresh:15000}):null
      ]);
      if(flow.value && flow.value!==S.flowText){ const F=flowRead(JSON.parse(flow.value)); if(F){S.flowText=flow.value; S.flowData=F;} }
      const previous=S.sources||{}, sources={}, unavailable=[];
      for(const [key,result] of Object.entries({original,v3,picks})){
        if(k==='obsidian5' && key!=='picks')continue;
        const value=result.value;
        if(Array.isArray(value?.records) && Number.isFinite(Date.parse(value.at)) &&
           (!previous[key] || Date.parse(previous[key].at)<=Date.parse(value.at)) &&
           (key==='picks'||value.records.length)){
          sources[key]=value;
        }else{
          unavailable.push(key); sources[key]=previous[key];
        }
      }
      S.sources=sources;
      const feed=trackerRows(S.archive,sources.original,sources.v3,sources.picks);
      const last=S.rows.reduce((m,r)=>r.day>m?r.day:m,'').slice(0,7);
      S.gold=feed; S.goldError=unavailable.join(', ');
      // the page is drawn again for news only; the readings' own times are written each time
      const sign=JSON.stringify([feed.open,feed.closed.length,feed.closed.reduce((m,r)=>Math.max(m,r.endT),0),feed.closed.reduce((a,r)=>a+(r.net||0),0),S.goldError,sources.picks?.paused,sources.picks?.missing,S.flowData?.n]);
      same=!force && sign===S.sign; S.sign=sign;
      if(k==='obsidianx'){
        S.rows=S.archive.concat(feed.closed).sort((a,b)=>b.endT-a.endT || b.t-a.t);
        if(!S.calDay && S.calM===last && S.rows[0].day.slice(0,7)>last) S.calM=null;
      }
    }catch{S.goldError='paper data';}
    finally{S.syncing=false;}
    if(!v.hidden && S.state==='done' && mayReplay(k)){
      if(same){ const ob=v.querySelector('[data-dk="open"]'); paperPanel(k,S,ob,ob.querySelector('.ms-k small'),ob.querySelector('ul')); return; }
      rememberVisibleHistory(k);
      draw(k);
      if(k==='obsidianx')document.dispatchEvent(new Event('ms:obsidian-rows'));
    }
  }
  // X's trades for the live chart above them (assets/desk-live.js): those of the last 60 days and the open ones. A rule with no stop price on
  // file (timed exits) shows its entry only.
  function liveRows(k) {
    if(k==='obsidiany') return $('v-obsidiany')?.paperRows || [];
    const S=st(k); if(S.state!=='done' || !S.rows)return null;
    const since=Date.now()/1000-60*86400;
    return (S.gold?.open||[]).concat(S.rows.filter(r=>r.endT>=since)).map(r=>{
      const open=r.status==='open', stop=r.initialStop ?? r.stop, risk=Math.abs(r.entry-stop);
      return {id:r.id,market:r.market,kind:k,label:r.rule||'Obsidian X',side:r.side,t:r.t,endT:open?null:r.endT,entry:r.entry,stop:Number.isFinite(stop)?stop:null,target:r.target??null,exit:r.exit,
        R:open?null:Number.isFinite(r.net)?r.net:0,res:open?null:pct4(r.net||0),float:open && Number.isFinite(risk) && risk>0?r.float??null:null,log:[],marks:[]};
    });
  }
  function paperPanel(k,S,ob,on,ol){
    const isX=k==='obsidianx', {original,v3,picks}=S.sources||{};
    ob.querySelector('.ms-k span').textContent=isX?'Open paper trades':'True Obsidian · Four X rules';
    const stamp=f=>f?.at?utc(Date.parse(f.at)/1000):'—';
    const text=[];
    if(S.goldError)text.push('Update unavailable: '+S.goldError);
    if(isX)text.push('Original gold '+stamp(original),'V3 '+stamp(v3));
    text.push(!picks?'Checking True picks':picks.paused?'True picks paused · 9% monthly threshold reached'+(picks.resume?' · resets 1 Jan 2027':''):picks.missing?'True picks · incomplete candles':picks.catchingUp?'True picks · catching up':'True picks '+stamp(picks));
    if(S.trades)text.splice(0,text.length,S.goldError?'Some paper trades could not be read. They are asked for again every minute.':'Last reading '+stamp(original));
    on.textContent=text.join(' · ');
    const cards=(S.gold?.open||[]).map(r=>r.sourceTrue?
      '<li><button type="button" class="mo-sop-b" data-dk-chart="'+esc(r.id)+'">'+(r.rule?esc(r.rule)+' · ':'')+esc(nm(r))+(isX?flowTag(S.flowData,r):'')+' · '+word(r.side)+' at '+price4(r,r.entry)+' · '+utc(r.t)+' · '+pct4(r.floatPct)+'</button></li>':
      openCard({...r,label:r.rule+(r.shared?' · shared with Original':'')+(isX?flowTag(S.flowData,r):''),src:null,tradesOnly:S.trades},k));
    if(!isX)for(const r of (S.gold?.closed||[]).slice().reverse().slice(0,10)){
      cards.push('<li><button type="button" class="mo-sop-b" data-dk-chart="'+esc(r.id)+'">'+esc(r.rule)+' · '+utc(r.endT)+' · '+pct4(r.net)+'</button></li>');
    }
    ol.innerHTML=cards.join('')||'<li class="empty">'+(!S.gold?'Checking paper feeds…':S.goldError?'No open positions in available data.':'No open paper trades at the last reading.')+'</li>';
  }
  if(root.document && typeof setInterval==='function'){
    setInterval(()=>syncGold(),60000);
    document.addEventListener('visibilitychange',()=>syncGold(true));
  }
  async function goldChart(r) {
    const now=Math.floor(Date.now()/1000), until=r.endT ? Math.min(now,r.endT+7200) : now;   // two hours after the exit, so the end is seen in its place
    const res=await fetch('/md/bars?sym='+encodeURIComponent(r.market)+'&tf=5m&from='+(r.t-7200)+'&to='+(until+300),{cache:'no-store'});
    if(!res.ok)throw Error('Gold candles unavailable');
    const bars=(await res.json()).bars.filter(b=>b.time<=until);
    if(!bars.length)throw Error('No candles');
    return bars.map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close}));
  }

  // X_OFF (25 Dec 2026, owner): these markets left Obsidian X. Their replay trades count nowhere in it; the strategy log keeps them.
  const X_OFF = ['usdchf','spx500','eurusd','gbpusd','usdcad','audusd'];
  // The months of a replay that are complete (December 2026 is not): the compounded average, the weakest, and how many reached 8 %.
  function xMonths(rows) {
    const days=new Map(), months=new Map();
    for(const q of rows) if(q.day<'2026-12-01') days.set(q.day,(days.get(q.day)||0)+q.net);
    for(const [d,n] of days) months.set(d.slice(0,7),(months.get(d.slice(0,7))??1)*(1+n/100));
    const v=[...months.values()]; if(!v.length) return null;
    return {n:v.length, avg:(v.reduce((a,b)=>a*b,1)**(1/v.length)-1)*100, low:(Math.min(...v)-1)*100, high:v.filter(x=>x>=1.08).length};
  }
  // The deepest fall from a peak between the closes of the days.
  function xDrawdown(rows) {
    const days=new Map(); for(const q of rows) days.set(q.day,(days.get(q.day)||0)+q.net);
    let e=1, top=1, worst=0;
    for(const d of [...days.keys()].sort()) { e*=1+days.get(d)/100; top=Math.max(top,e); worst=Math.max(worst,1-e/top); }
    return worst*100;
  }
  // the first list is on screen: the rest of the page may load now (window.msQuiet)
  function shown() { document.dispatchEvent(new Event('ms:desk-shown')); }
  function load(k, silent) {
    var S = st(k), D = root.msData; if (S.state === 'busy') return; S.state = 'busy'; if (!silent) draw(k);
    if (isReplay(k)) {
      if (!mayReplay(k)) return;
      root.msObsidianV4(null, DESKS[k].version).then(j=>{
        if (!j.records || !j.records.length) throw Error();
        S.trades=j.trades===true;
        S.rows=j.records.map(r=>({...r,day:new Date(r.endT*1000).toISOString().slice(0,10)})).sort((a,b)=>b.t-a.t);
        if(k==='obsidianx') { S.removed=S.rows.filter(r=>X_OFF.includes(r.market)); S.rows=S.rows.filter(r=>!X_OFF.includes(r.market)); }
        S.file={dd:k==='obsidianx'?xDrawdown(S.rows):j.intradayDD, months:k==='obsidianx'?xMonths(S.rows):null};
        if(k==='obsidianx'||k==='obsidian5') S.archive=S.rows;
        S.state='done';
        if (S.hist==null) S.hist=true;
      }).catch(()=>{ S.state='failed'; }).then(()=>{draw(k);if(k==='obsidianx')document.dispatchEvent(new Event('ms:obsidian-rows'));if(k==='obsidianx'||k==='obsidian5')syncGold(true);shown();});
      return;
    }
    var had = silent && S.rows ? S.rows : null, logs = {}; if (had) had.forEach(function (r) { if (S.open[r.id] && r.log) logs[r.id] = r; });
    Promise.resolve(D && D.json ? D.json(DESKS[k].file) : null).then(function (j) {
      if (j && (!isPaper(k) || j.v === DESKS[k].version) && Array.isArray(j.records)) { S.trades = j.trades === true; S.rows = fullLabels((S.trades ? j.records.map(tradeOnly) : j.records).filter(function (r) { return !GONE[r.kind] && (k !== 'dom' || r.market === 'xau'); }).sort(function (a, b) { return b.t - a.t; })); S.file = { at: j.at, since: j.since, detail: j.detail || null, updates: j.updates === true }; S.state = 'done'; } else S.state = 'failed';
    }, function () { S.state = 'failed'; }).then(function () {
      if (!had) { draw(k); shown(); return; }
      if (S.state === 'failed') { S.state = 'done'; return; }   // the list on screen stays
      S.rows.forEach(function (r) { var o = logs[r.id]; if (o && !r.log) { r.log = o.log; r.marks = r.marks && r.marks.length ? r.marks : o.marks; } });
      SOP.kept($('v-' + k), function () { rememberVisibleHistory(k); draw(k); });
    });
  }
  // V3_LIVE (22 Dec 2026): the desk on screen reads its file again every two minutes and redraws only for news. V3 alone did until 23 Dec 2026: on
  // the Obsidian, Engulfing and MSNR desks a trade that opened or closed after the page was opened never showed. An unchanged file is not downloaded.
  function quiet(k) {
    var S = st(k), D = root.msData, v = $('v-' + k); if (!DESKS[k].file || S.state !== 'done' || !v || !v.offsetParent || document.hidden || !D || !D.json) return;
    Promise.resolve(D.json(DESKS[k].file)).then(function (j) { if (j && S.state === 'done' && S.file && j.at !== S.file.at && Array.isArray(j.records)) load(k, true); }, function () {});
  }
  if (root.document && typeof setInterval === 'function') setInterval(function () { Object.keys(DESKS).forEach(quiet); }, 120000);
  // TRADES_ONLY (5 Dec 2026): a desk file the server sent as trades only (Obsidian for a member the owner allows) draws each trade with
  // its entry, stop, target and result, and no rule name, rule filter, log or chart marks
  function tradeOnly(r) { return { id: r.id, kind: 'obsidian', label: 'Obsidian', market: r.market, side: r.side, t: r.t, entry: r.entry, stop: r.stop, r0: r.r0 != null ? r.r0 : Math.abs(r.entry - r.stop), target: r.target,
    status: r.status, R: r.R, endT: r.endT, exit: r.exit, 'float': r['float'], mfe: r.mfe, src: r.src, log: [], marks: [], tradesOnly: true }; }
  function openCard(r, k) {
    var nt = r.target == null, tR = nt ? 3 : Math.abs(r.target - r.entry) / r.r0, fl = r['float'], hi = nt ? 3 : Math.max(1, Math.min(10, Math.round(tR * 10) / 10)), lo = -1;   // the bar ends at the target
    var pc = function (v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1); }, z = pc(0);
    var fill = fl == null ? '' : '<i class="' + (fl >= 0 ? 'up' : 'dn') + '" style="left:' + (fl >= 0 ? z : pc(fl)) + '%;width:' + Math.abs(pc(fl) - z).toFixed(1) + '%"></i>';
    return '<li><div class="oc-b" data-dk-chart="' + esc(r.id) + '" tabindex="0" role="button" aria-label="' + esc(word(r.side) + ' ' + nm(r) + ', ' + (fl == null ? 'no reading yet' : fR(fl) + ' at the last reading') + ', open, view the chart') + '">' +
      '<div class="r1"><span class="chip ' + word(r.side) + '">' + word(r.side) + '</span><b class="mk">' + esc(nm(r)) + '</b>' + (r.tradesOnly ? '' : '<span class="pl rule">' + esc(SOP.label(r)) + '</span>') + (r.src ? '<span class="pl">' + (r.src === 'live' ? 'live' : 'replay') + '</span>' : '') +
      '<span class="live ' + (fl == null ? '' : fl >= 0 ? 'pos' : 'neg') + '">' + (fl == null ? '<small>no reading yet</small>' : fR(fl) + '<small>at the last reading</small>') + '</span></div>' +
      '<div class="trk" aria-hidden="true">' + fill + '<span style="left:' + z + '%"></span>' + (nt ? '' : '<span style="left:' + pc(Math.min(hi, tR)) + '%"></span>') + '</div>' +
      '<div class="trk-l" aria-hidden="true"><span style="left:0">' + (hi > 5 ? '−1R' : '−1R stop') + '</span><span style="left:' + z + '%">' + (hi > 5 ? '' : '0') + '</span><span style="left:100%">' + (!nt && tR <= hi + 0.05 ? 'target ' : '') + '+' + hi + 'R</span></div>' +
      '<dl><div><dt>Entry</dt><dd>' + fPd(r, r.entry) + '</dd></div><div><dt>Stop</dt><dd>' + fPd(r, r.stop) + (r.stopNow != null && r.stopNow !== r.stop ? ' · now ' + fPd(r, r.stopNow) : '') + '</dd></div><div><dt>Target</dt><dd>' + (nt ? (DESKS[k] && DESKS[k].noTarget || 'none · the stop trails') : fPd(r, r.target) + ' · ' + tR.toFixed(1) + 'R') + '</dd></div><div><dt>Best so far</dt><dd>' + (r.mfe != null ? '+' + (+r.mfe).toFixed(2) + 'R' : '—') + '</dd></div></dl>' +
      '<p class="nt">Open since ' + utc(r.t) + ' · risk ' + SOP.unit(mk(r)) + fPd(r, r.r0) + '</p></div>' + (SOP.dcSlot ? SOP.dcSlot(k, r) : '') + '</li>';   // the slot outside the card's button (review, 23 Nov 2026)
  }
  function rowHTML(S, r, k) {
    var res = r.R == null ? '<b>Open</b>' + (r['float'] != null ? ' · ' + fR(r['float']) + ' now' : '') : '<b class="' + (r.R > 0 ? 'pos' : r.R < 0 ? 'neg' : '') + '">' + fR(r.R) + '</b> · ' + (EXIT[r.status] || esc(r.status));
    var op = !!S.open[r.id];
    return '<tr><td class="mo-c-time"><span class="mo-when">' + utc(r.t) + '</span><small>' + (r.tradesOnly ? '' : esc(SOP.label(r)) + (r.style ? ' · ' + esc(r.style) : '') + ' · ') + esc(nm(r)) + '</small></td>' +
      '<td class="mo-c-side"><span class="chip ' + word(r.side) + '">' + word(r.side) + '</span>' + (r.src ? ' <small class="mo-sop-src">' + (r.src === 'live' ? 'live' : 'replay') + '</small>' : '') + '</td>' +
      '<td class="n" data-l="Entry">' + fPd(r, r.entry) + '</td><td class="n" data-l="Stop">' + fPd(r, r.stop) + '</td><td class="n" data-l="Target">' + (r.target == null ? '—' : fPd(r, r.target)) + '</td>' +
      '<td class="mo-c-res"><div class="mo-ex">' + res + '<small>' + (r.endT ? 'ended ' + utc(r.endT) + ' · ' : '') + 'risk ' + SOP.unit(mk(r)) + fPd(r, r.r0) + '</small></div>' +
      '<div class="mo-sop-a">' + (r.tradesOnly ? '' : '<button type="button" class="mo-sop-b" data-dk-log="' + esc(r.id) + '" aria-expanded="' + op + '">' + (op ? 'Hide the log' : 'Log') + '</button>') + '<button type="button" class="mo-sop-b" data-dk-chart="' + esc(r.id) + '">Chart</button></div>' + (SOP.dcSlot ? SOP.dcSlot(k, r) : '') +
      (op && !r.tradesOnly ? '<ol class="mo-sop-log">' + (r.log ? (r.noDetail ? '<li>The log of this trade could not be read.</li>' : '') + r.log.map(function (x) { return '<li>' + (x.t ? '<span>' + utc(x.t) + '</span> ' : '') + esc(x.text) + '</li>'; }).join('') : '<li>Reading the log…</li>') + '</ol>' : '') + '</td></tr>';
  }
  // a rule's name was stored cut at 56 characters until 4 Dec 2026 and a closed record stays as it was booked: a name that is the
  // start of a longer name of the same rule shows that longer name
  function fullLabels(rows) { var by = {}; rows.forEach(function (r) { if (r.label) (by[r.kind] = by[r.kind] || []).indexOf(r.label) < 0 && by[r.kind].push(r.label); });
    rows.forEach(function (r) { var L = by[r.kind]; if (!r.label || !L || L.length < 2) return; var f = L.filter(function (x) { return x.length > r.label.length && x.indexOf(r.label) === 0; }).sort(function (a, b) { return b.length - a.length; })[0]; if (f) r.label = f; });
    return rows; }
  // DESK_KEY (6 Dec 2026): a desk's shorthands in plain words, one line under its heading
  // MSNR only. Recompute from the unadjusted records, independent of the cost toggle.
  function msnrSessions(rows) {
    const closed = rows.filter(r => r.R != null && Number.isFinite(r.R));
    const cells = [['msnr-main','12–16 UTC','6R'],['msnr-other','Other hours','3R']].map(([kind,label,target]) => {
      const trades = closed.filter(r => r.kind === kind);
      const priced = SOP.costed(trades, true, 'msnr');
      const gross = trades.reduce((s,r) => s+r.R,0);
      const valid = trades.length && priced.every(r => Number.isFinite(r.costR) && r.costR > 0);
      const fee = priced.reduce((s,r) => s+r.costR,0);
      const num = n => '<td class="n">' + (valid ? fR(n) : '—') + '</td>';
      return '<tr><th scope="row">'+label+'</th><td>'+target+'</td><td class="n">'+fN(trades.length)+'</td>'+
        num(gross-fee)+num(gross-2*fee)+num((gross-fee)/trades.length)+'</tr>';
    });
    return '<section class="msnr-study" aria-label="Scalp session comparison">'+
      '<div class="ms-k"><span>Scalp sessions</span><small>Closed trades · after costs</small></div>'+
      '<div class="ct-tw" style="overflow-x:auto"><table class="ct-t mo-t" aria-label="MSNR scalp results by trigger time"><thead><tr>'+
      '<th>Trigger</th><th>Target</th><th class="n">Closed</th><th class="n">Net</th><th class="n">2× costs</th><th class="n">Net / trade</th>'+
      '</tr></thead><tbody>'+cells.join('')+'</tbody></table></div>'+
      '<p class="ms-note">Both scalp rules follow the market and source filters. This comparison always deducts costs. Trigger time is the start of the five-minute candle. Targets also differ.</p>'+
      '<details><summary style="cursor:pointer">2026 replay · 31,680 settings across 11 markets</summary>'+
      '<p class="ms-note">Independent session replays through 23 December. Of 18 first-half selections, only gold outside 12–16 UTC passed both later checks. No change to paper entries.</p>'+
      '<p class="ms-note">Gold · 1R target, no break-even. Use the wider of the original stop and twice the average range of 14 completed M5 bars. Trade with the H1 EMA50 and H4 EMA20. Net +15.98R on 93 trades, +12.97R at double costs. A five-minute delay with double costs lost 2.21R in November–23 December.</p>'+
      '<p class="ms-note">Exploratory only · EUR/USD shorts outside the window at 7R with the same wider stop, S&amp;P 500 outside at 1R with a 1.5× stop, fee cap of 0.08R on the original stop and break-even after a +0.5R close, plus Nasdaq inside at 5R with a 1.25× stop. Combined +132.67R on 241 trades, with 13.25R estimated intrabar drawdown. Selected after reviewing the full period.</p>'+
      '<p class="ms-note">Fixed study, independent of the filters above. The test reused 2026 data. Figures are simulated risk multiples.</p></details></section>';
  }
  function draw(k) {
    var S = st(k), D = DESKS[k], view = $('v-' + k); if (!view) return;
    var ob = view.querySelector('[data-dk="open"]'), tb = view.querySelector('[data-dk="trades"]'); if (!ob || !tb) return;
    var ok = visible(); ob.hidden = tb.hidden = !ok; if (!ok) return;
    var head = '<div class="ms-k"><span>' + esc(D.title) + '</span><small>' + esc(D.sub) + '</small></div>' + (D.key ? '<p class="ms-note mo-sop-key">' + esc(D.key) + '</p>' : ''), ol = ob.querySelector('ul'), on = ob.querySelector('.ms-k small');
    if (S.state !== 'done') { if (isPaper(k)) ob.hidden = true;
      var msg = S.state === 'failed' ? (isPaper(k) ? 'This version’s paper history is unavailable.' : 'The tracker has not stored trades for this desk yet, or they could not be read.') + ' <button type="button" class="mo-sop-b" data-dk-run>Try again</button>' : 'Reading the trades…';
      tb.innerHTML = head + '<div class="ct-empty">' + msg + '</div>'; ol.innerHTML = '<li class="empty">' + (S.state === 'failed' ? 'The open trades could not be read.' : 'Reading the open trades…') + '</li>'; on.textContent = ''; return; }
    if (!S.rows.length) { tb.innerHTML = head + '<p class="mo-sop-ans">No trade recorded yet.</p><p class="ms-note mo-sop-empty">' + esc(D.tradesOnly ? 'Each new trade shows here with its entry, stop, target and result' : 'Each new entry of this desk shows here with its stop, target and result') + (S.file && S.file.since ? ', from ' + SOP.day(S.file.since) : '') + '. <button type="button" class="mo-sop-b" data-dk-run>Refresh</button></p>';   // EMPTY_FILE (6 Dec 2026)
      ol.innerHTML = '<li class="empty">No trade is open now.</li>'; on.textContent = ''; if (SOP.openMore) SOP.openMore(ob, 0); return; }
    if (isReplay(k)) {
      ol.innerHTML='<li class="empty">Historical replay only. No live positions.</li>';
      if(k==='obsidianx'||k==='obsidian5')paperPanel(k,S,ob,on,ol);
      draw4(S,tb,D.version); return;
    }
    if (FWD[k] && S.src === 'live' && !S.srcSet && !S.rows.some(function (r) { return r.src === 'live'; })) S.src = 'both';
    var every = SOP.costed(S.rows, undefined, k), bySrc = S.src === 'both' ? every : every.filter(function (r) { return (r.src === 'live') === (S.src === 'live'); }), nLive = every.filter(function (r) { return r.src === 'live'; }).length;
    var mks = Object.keys(SOP.ALL).filter(function (m) { return bySrc.some(function (r) { return mk(r) === m; }); }), byMk = S.mk === 'all' || mks.indexOf(S.mk) < 0 ? bySrc : bySrc.filter(function (r) { return mk(r) === S.mk; });
    var kinds = []; byMk.forEach(function (r) { if (kinds.indexOf(r.kind) < 0) kinds.push(r.kind); }); kinds.sort();
    var KN = { 'eg-sop3': 'Three-timeframe SOP', 'eg-ef': 'H4 EF barrier → next H4 EG', 'dom-h1': 'H1 DOM zone, buys and sells' };   // a kind whose rows carry different labels (one a chain) gets one name on its filter chip
    var kl = function (kd) { if (KN[kd]) return KN[kd]; var r = byMk.filter(function (x) { return x.kind === kd; })[0]; return r ? (SOP.label(r)) : kd; };
    var list = S.kind === 'all' || kinds.indexOf(S.kind) < 0 ? byMk : byMk.filter(function (r) { return r.kind === S.kind; });   // MORE_STEP (6 Dec 2026): 100 more rows a tap, never the whole file at once (Obsidian holds thousands)
    var open = every.filter(function (r) { return r.R == null; }), last = every[0], at = S.file && S.file.at ? utc(Math.floor(Date.parse(S.file.at) / 1000)) : '';
    on.textContent = open.length ? open.length + ' open · paper only' + (at ? ' · last reading ' + at : '') : '';
    ol.innerHTML = open.length ? open.map(function (r) { return openCard(r, k); }).join('') : isPaper(k) ? '<li class="empty">' + (S.file && S.file.updates ? 'No paper trade is open now.' : 'Historical replay only. No live positions.') + '</li>' : '<li class="empty">No trade is open now. The tracker reads these markets about every 35 minutes' + (at ? ' (last reading ' + at + ')' : '') + '; a new entry shows here until it closes.</li>';
    if (SOP.openMore) SOP.openMore(ob, open.length);
    var btn = function (attr, v, t, n, cur) { return '<button type="button" class="mo-sop-b" ' + attr + '="' + esc(v) + '" aria-pressed="' + (cur === v) + '">' + esc(t) + ' (' + fN(n) + ')</button>'; };
    var sm = SOP.summary(list), tile = function (a, v, sub, cls) { return '<div class="mo-sop-tile"><small>' + a + '</small><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b><span>' + sub + '</span></div>'; };
    var nRp = FWD[k] ? list.filter(function (r) { return r.src === 'replay'; }).length : 0;
    var paper = isPaper(k), day = paper ? S.calDay : null, start = day ? Date.parse(day + 'T00:00:00Z') / 1000 : 0;
    var ledger = day ? list.filter(function (r) { return r.R != null && r.endT >= start && r.endT < start + 86400; }) : list;
    var shown = ledger.slice(0, 30 + (+S.all || 0));
    var cal = SOP.calHTML(list, S, 'data-dk-chart', function (r) { return nm(r) + ' · ' + SOP.label(r); }, paper);
    var scope = paper ? '<div class="mo-sop-a ov-review" role="group" aria-label="Paper trade history scope"><p class="ms-note" role="status">' +
      (day ? '<b>Closed on ' + esc(day) + ' UTC</b> · ' + fN(ledger.length) + (ledger.length === 1 ? ' trade' : ' trades') + (ledger.length ? ' · ' + fR(SOP.summary(ledger).total) + ' ' + SOP.costsWord() : ' in the current filters') : 'All dates · select a calendar date to review the trades closed that day. Headline totals above cover all dates in the current filters.') +
      '</p>' + (day ? '<button type="button" class="mo-sop-b" data-ov-clear>Clear date</button>' : '') + '</div>' : '';
    tb.innerHTML = head + '<p class="mo-sop-ans">' + esc((open.length ? open.length + (open.length === 1 ? ' trade is' : ' trades are') + ' open now. ' : 'No trade is open now. ') + (last ? 'Latest entry: ' + nm(last) + ' ' + word(last.side) + ' at ' + fPd(last, last.entry) + ', ' + utc(last.t) + '.' : '')) + '</p>' +
      '<div class="mo-sop-a mo-sop-f">' + (S.trades ? '' : kindPick(kinds, kl, byMk, S)) +
      (S.trades ? '' : '<span class="mo-sop-sep" aria-hidden="true"></span>') + btn('data-dk-src', 'both', 'Both', every.length, S.src) + btn('data-dk-src', 'live', 'Live', nLive, S.src) + btn('data-dk-src', 'replay', 'Replay', every.length - nLive, S.src) + SOP.costsBtn('data-dk-costs') + '<button type="button" class="mo-sop-b" data-dk-run>Refresh</button></div>' +
      (mks.length > 1 ? '<div class="mo-sop-a mo-sop-f">' + btn('data-dk-mk', 'all', 'All markets', bySrc.length, S.mk === 'all' || mks.indexOf(S.mk) < 0 ? 'all' : S.mk) + mks.map(function (m) { return btn('data-dk-mk', m, SOP.ALL[m].name, bySrc.filter(function (r) { return mk(r) === m; }).length, S.mk); }).join('') + '</div>' : '') +
      (isPaper(k) ? '<p class="ms-note mo-sop-st">' + (S.file.updates ? 'Updates by itself while the markets are open · last reading ' + at + '.' : 'Closed paper trades through 18 Dec 2026.') + ' Toggle After costs to compare with the V' + D.version + ' backtest.</p>' : '<p class="ms-note mo-sop-st">Recorded by the tracker in the council loop, about every 35 minutes' + (at ? ' · last run ' + at : '') + (S.file.since ? ' · trades since ' + SOP.day(S.file.since) : '') + '. Live = the tracker recorded it within an hour of its entry; Replay = worked out afterwards from the same closed candles.</p>') +
      '<div class="mo-sop-tiles">' + tile('Entries', fN(sm.n), fN(sm.open) + ' open') + tile('Closed in profit', sm.closed ? fN(sm.wins) + ' of ' + fN(sm.closed) : '—', sm.closed ? Math.round(100 * sm.wins / sm.closed) + '% of closed' : 'none closed') +
      tile('Total, ' + SOP.costsWord(), sm.closed ? fR(sm.total) : '—', sm.closed ? fR(sm.mean) + ' a trade' : 'none closed', sm.total > 0 ? 'pos' : sm.total < 0 ? 'neg' : '') + tile('Can it be judged?', nRp ? 'No' : sm.closed < SOP.MIN_JUDGE ? 'Too few' : 'Not a test', nRp ? fN(nRp) + ' of these are replay, worked out afterwards; only Live counts' : sm.closed < SOP.MIN_JUDGE ? sm.closed + ' of ' + SOP.MIN_JUDGE + ' closed' : (sm.t == null ? 'a paper record' : 't-score ' + (sm.t < 0 ? '−' : '') + Math.abs(sm.t).toFixed(2) + ' · ' + (Math.abs(sm.t) < 2 ? 'not clear of zero' : sm.t > 0 ? 'clearly positive' : 'clearly negative') + ', a paper record')) + '</div>' +
      (k === 'msnr' ? msnrSessions(S.rows.filter(r =>
        (S.src === 'both' || (r.src === 'live') === (S.src === 'live')) &&
        (S.mk === 'all' || mks.indexOf(S.mk) < 0 || mk(r) === S.mk))) : '') +
      (window.TradeLab ? '<p class="ms-note mo-streak"><b>Is this losing run normal?</b> ' + esc(window.TradeLab.streakLine(window.TradeLab.streak(list.filter(function (r) { return r.R != null; }).sort(function (a, b) { return (a.endT || a.t) - (b.endT || b.t); }).map(function (r) { return r.R; })))) + '</p>' : '') +
      (paper ? cal + scope : '') + SOP.histOpen(S, ledger.length) + (shown.length ? '<div class="ct-tw"><table class="ct-t mo-t" aria-label="' + esc(D.title) + '"><thead><tr><th>Entry time</th><th>Side</th><th class="n">Entry</th><th class="n">Stop</th><th class="n">Target</th><th>' + (S.trades ? 'Result' : 'Result and log') + '</th></tr></thead><tbody>' + shown.map(function (r) { return rowHTML(S, r, k); }).join('') + '</tbody></table></div>' +
        (ledger.length > shown.length ? '<p class="ms-note"><button type="button" class="mo-sop-b" data-dk-all>Show ' + Math.min(100, ledger.length - shown.length) + ' more</button> <span class="mo-sop-cnt">' + shown.length + ' of ' + ledger.length + ' shown</span></p>' : '') : '<div class="ct-empty">' + (day ? 'No trade closed on this UTC date in the current filters.' : 'No trade to show.') + '</div>') + '</details>' + (paper ? '' : cal) +
      '<details class="mo-sop-more"><summary>What this is</summary><p class="ms-note">' + esc(D.what) + '</p>' + (D.passing && !D.tradesOnly ? '<p class="ms-note">A paper record of the rule, not a trade signal: every step uses closed candles only, results are before costs, a stop is counted first when one candle holds both, and nothing was traded. The study\'s verdict is about its own years; these trades are the same rule on the candles since January 2026.</p></details>' : D.tradesOnly ? '</details>' : '') + (D.passing ? '' : '<p class="ms-note">A paper record: every step uses closed candles only, results are before costs, a stop is counted first when one candle holds both. Nothing was traded, and a record of one reading cannot show whether a rule makes money. On a market other than gold the stop buffer and size limits are the same share of price as on gold: the desk\'s own choice.</p></details>');
  }
  // the one replay chart of the page lives on the Mosha desk: it is lent to the desk that opens a trade and put back when Mosha opens
  function borrowChart(k) { var rp = $('mo-replay'), slot = $('v-' + k) && $('v-' + k).querySelector('[data-dk="chart"]'); if (!rp || !slot) return false;
    if (!$('mo-replay-home')) { var h = document.createElement('span'); h.id = 'mo-replay-home'; h.hidden = true; rp.parentNode.insertBefore(h, rp); }
    if (rp.parentNode !== slot) slot.appendChild(rp); return true; }
  function returnChart() { var rp = $('mo-replay'), h = $('mo-replay-home'); if (rp && h && rp.previousSibling !== h) h.parentNode.insertBefore(rp, h.nextSibling); }
  function deskOf(el) { var v = el.closest ? el.closest(Object.keys(DESKS).map(function (d) { return '#v-' + d; }).join(', ')) : null; return v ? v.id.slice(2) : null; }
  function rememberVisibleHistory(k) {
    var view = $('v-' + k), history = view && view.querySelector('details[data-hist]');
    // The native toggle event is async. Read the actual DOM before a
    // calendar redraw can detach the details element and lose that event.
    if (history) st(k).hist = history.open;
  }
  document.addEventListener('change', function (e) { var sl = e.target;
    if (sl && sl.matches && sl.matches('select[data-ov-month]') && isPaper(deskOf(sl))) {
      var key = deskOf(sl), state = st(key);
      rememberVisibleHistory(key);
      state.calM = sl.value; state.calDay = null; state.all = false; draw(key);
      var month = $('v-' + key).querySelector('[data-ov-month]'); if (month) month.focus(); return;
    }
    if (!sl || !sl.matches || !sl.matches('select[data-dk-kind-sel]')) return; var k = deskOf(sl); if (!k) return; var S = st(k);
    if (isReplay(k)) S.calDay = null; S.kind = sl.value; S.all = false; draw(k); var ns = $('v-' + k).querySelector('select[data-dk-kind-sel]'); if (ns) ns.focus(); });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[data-dk-chart][role="button"]')) { e.preventDefault(); e.target.click(); } });
  document.addEventListener('click', function (e) {
    if(e.target.closest?.('[data-x-refresh]')){syncGold(true);return;}
    const fl=e.target.closest?.('[data-x-flow]');
    if(fl){ const S=st('obsidianx'), k=fl.getAttribute('data-x-flow'); rememberVisibleHistory('obsidianx'); S.flow=k; S.calDay=null; S.all=false; draw('obsidianx'); $('v-obsidianx').querySelector('[data-x-flow="'+k+'"]')?.focus(); return; }
    var b = e.target && e.target.closest ? e.target.closest('[data-cal-m], [data-cal-day], [data-ov-clear], [data-dk-log], [data-dk-chart], [data-dk-kind], [data-dk-mk], [data-dk-src], [data-dk-run], [data-dk-costs], [data-dk-all]') : null; if (!b) return; var k = deskOf(b); if (!k) return; var S = st(k);
    if (b.hasAttribute('data-cal-m')) { if (b.getAttribute('data-cal-m')) { S.calM = b.getAttribute('data-cal-m'); S.calDay = null; if (isPaper(k)) { rememberVisibleHistory(k); S.all = false; } draw(k); } return; }
    if (b.hasAttribute('data-cal-day') || (isPaper(k) && b.hasAttribute('data-ov-clear'))) {
      var clear = b.hasAttribute('data-ov-clear'), cd = clear ? S.calDay : b.getAttribute('data-cal-day');
      S.calDay = clear || S.calDay === cd ? null : cd;
      if (isPaper(k)) { S.all = false; if (S.calDay) S.hist = true; }
      draw(k);
      var review = $('v-' + k), nd = Array.from(review.querySelectorAll('[data-cal-day]')).find(function (x) { return x.getAttribute('data-cal-day') === cd; });
      if (!nd && clear) nd = review.querySelector('[data-ov-month], details[data-hist] summary');
      if (nd) nd.focus(); return;
    }
    if (b.hasAttribute('data-dk-costs')) { SOP.costsSet(!SOP.costsOn()); Object.keys(DESKS).forEach(function (x) { if (ST[x] && ST[x].state === 'done') draw(x); }); document.dispatchEvent(new Event('ms:desk-costs')); return; }
    if (b.hasAttribute('data-dk-run')) { S.all = false; S.state = 'idle'; load(k); return; }
    if (b.hasAttribute('data-dk-all')) { S.all = (+S.all || 0) + 100; draw(k); return; }
    if (b.hasAttribute('data-dk-kind')) { S.kind = b.getAttribute('data-dk-kind'); S.all = false; draw(k); return; }
    if (b.hasAttribute('data-dk-mk')) { S.mk = b.getAttribute('data-dk-mk'); if(isReplay(k)) { S.calDay=null; S.kind='all'; } S.all = false; draw(k); return; }
    if (b.hasAttribute('data-dk-src')) { S.src = b.getAttribute('data-dk-src'); S.srcSet = true; S.all = false; draw(k); return; }
    var id = b.getAttribute('data-dk-log') || b.getAttribute('data-dk-chart'), r = (S.rows || []).concat(S.gold?.open||[],S.gold?.closed||[]).find(x=>x.id===id); if (!r) return;
    if (isReplay(k)) { chart4(r,k); return; }
    var fileD = S.file && S.file.detail;
    if (b.hasAttribute('data-dk-log')) { S.open[id] = !S.open[id]; var refocus = function () { draw(k); var nb = $('v-' + k).querySelector('[data-dk-log="' + (root.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (nb) nb.focus(); };
      refocus(); if (S.open[id] && !r.log) SOP.withDetail(fileD, r).then(refocus); return; }
    SOP.withDetail(fileD, r).then(function (r) {
    var T = { replayed: true, name: SOP.label(r) + ' · ' + nm(r), marks: r.marks || [], steps: (r.log || []).filter(function (x) { return x.t; }), id: r.id, market: mk(r), side: word(r.side), at: r.t, entry: +fP(r, r.entry), stop: +fP(r, r.stop), target: r.target == null ? null : +fP(r, r.target), status: r.R != null ? 'closed' : 'open', exit: r.exit != null ? +fP(r, r.exit) : null, exitAt: r.endT, R: r.R, how: r.status };
    // the chart opens over the page (the replay card in a dialog inside this desk's view), never by scrolling down to it
    if (typeof root.msMoshaReplayDialog === 'function') root.msMoshaReplayDialog(T, $('v-' + k)); else if (typeof root.msMoshaReplayTrade === 'function' && borrowChart(k)) root.msMoshaReplayTrade(T);
    });
  });
  // the Mosha desk's styles serve these desks too: its sheet is copied once with the view's id in place of #v-mosha
  function styles() { if ($('ms-dk2-css')) return; var src = $('ms-mosha-css'); if (!src) return; var el = document.createElement('style'); el.id = 'ms-dk2-css';
    // one copy for the desks this page has (5 Dec 2026: a copy per desk, present or not, was 444 KB of styles); :is() of ids keeps the specificity
    var on = Object.keys(DESKS).filter(function (d) { return isReplay(d) || $('v-' + d); }).map(function (d) { return '#v-' + d; }); if (!on.length) return; if (on.indexOf('#v-obsidianx') >= 0) on.push('#v-obsidiany');   // Y is drawn with X's parts, so it needs the same sheet (25 Dec 2026)
    el.textContent = (src.tagName === 'LINK' ? Array.from(src.sheet ? src.sheet.cssRules : [], function (r) { return r.cssText; }).join('\n') : src.textContent).replace(/#v-mosha\b/g, on.length === 1 ? on[0] : ':is(' + on.join(', ') + ')');
    el.textContent += '\n:is(' + Object.keys(DESKS).map(function (d) { return '#v-' + d; }).join(', ') + ') #mo-replay :is(#mo-rp-pick, .mo-rp-leg, .mo-rp-leg ~ .ms-note) { display: none; }';   /* the Mosha examples' picker and legend do not belong to another desk's trade */ document.head.appendChild(el); }
  // Keep the original and the verified paper ledger in separate instances of this desk.
  // The V4 tab's own script (assets/ms-obsidian-v4.js) loads when the tab is first opened, like the Evolution tab's.
  let v4Ready = null;
  function openReplay(panel) {
    v4Ready = v4Ready || new Promise((ok, no) => {
      const js = document.createElement('script'); js.src = $('ms-v4-src').content.querySelector('script').getAttribute('src');
      js.onload = ok; js.onerror = no; document.head.append(js);
    });
    v4Ready.then(() => root.renderEdgeDesk(panel.id.slice(2))).catch(() => { v4Ready = null; panel.querySelector('[data-dk=trades]').textContent = 'The replay could not load. Reopen this tab to retry.'; });
  }
  const pct4 = n => (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  const price4 = (r,n) => grp(n.toFixed(Math.max(3,SOP.ALL[r.market].dec)));
  async function chart4(r,k) {
    const D=DESKS[k]||{version:'Y'};
    const dlg = document.createElement('dialog');
    dlg.className = 'mo-rp-dlg';
    dlg.setAttribute('aria-label',(k==='obsidiany'?'Obsidian Y':'V'+D.version)+' trade chart');
    dlg.innerHTML = '<div class="mo-rpd-h"><b></b><button type="button" class="mo-rpd-x">Close</button></div><p class="ms-note"></p><div style="height:clamp(280px,55dvh,610px)"></div>';
    dlg.querySelector('b').textContent = nm(r)+' · '+word(r.side)+(r.tf?' · '+r.tf+' min · ':r.orb?' · NQ 1 min · ':r.barS===60?' · 1 min · ':' · 5 min · ')+(r.status==='open'?r.bars?'Open at cutoff':'Open paper trade':pct4(r.net));
    const note=dlg.querySelector('p'), slot=dlg.lastElementChild;
    note.style.padding='0 12px';
    note.textContent='Entry '+price4(r,r.entry)+' · '+utc(r.t)+(r.status==='open'?'':' · Exit '+price4(r,r.exit)+' · '+utc(r.endT))+' · UTC'+(r.rule?' · '+r.rule:'')+(r.gap?' · Modeled gap exit':'')+(!r.paperGold && !r.v3 && !r.orb && !r.originalGold && r.rule && r.day>='2026-11-14'?' · Proxy prices':'');
    const trades=st(k).trades;
    if (r.note) note.append(' · '+r.note);
    if (r.sourceTrue) note.append((trades?' · ':' · True Obsidian · ')+r.weight.toFixed(2)+'% exposure');
    if (r.contract) note.append(' · '+r.contract);
    if ((D.version==='X' || D.version==='Y') && !r.sourceTrue && !r.v3) note.append(' · Stop '+price4(r,r.initialStop)+(r.target?' · Target '+price4(r,r.target):'')+(r.be?' · Stop to entry '+utc(r.be)+' UTC':''));
    if(r.v3)note.append(' · OANDA · Stop '+price4(r,r.initialStop)+(r.target?' · Target '+price4(r,r.target):'')+(r.shared && !trades?' · Also triggered by Original. Counted once at V3 risk.':'')+(r.endT?' · Exit time is the five-minute candle open.':''));
    for (const e of r.adds || []) {
      const line=document.createElement('div');
      line.textContent=utc(e.t)+' UTC · Add 50% at '+price4(r,e.entry)+' · Stop to '+price4(r,e.stop);
      note.append(line);
    }
    if (r.stopped) note.append('Stop exit time marks the start of the five-minute candle.');
    slot.textContent='Loading candles…';
    let chart;
    dlg.querySelector('button').onclick=()=>dlg.close();
    dlg.onclose=()=>{ if(chart) chart.remove(); dlg.remove(); };
    $('v-'+k).append(dlg);
    dlg.showModal();
    try {
      const bars=r.bars?r.bars:r.paperGold?await goldChart(r):await root.msObsidianV4(r.id, DESKS[k].version);
      if (!dlg.open) return;
      slot.replaceChildren();
      const css=getComputedStyle(dlg);
      chart=root.LightweightCharts.createChart(slot,{autoSize:true,layout:{background:{color:css.backgroundColor},textColor:css.color},
        timeScale:{timeVisible:true,secondsVisible:false},grid:{vertLines:{visible:false},horzLines:{color:'rgba(128,128,128,0.16)'}}});
      const precision=Math.max(3,SOP.ALL[r.market].dec);
      const candles=chart.addCandlestickSeries({priceFormat:{type:'price',precision,minMove:10**-precision},priceLineVisible:false});
      candles.setData(r.paperGold||r.bars?bars:bars.map(([i,open,high,low,close])=>({time:(r.barEnd || r.endT)+(i-77)*(r.barS||(r.orb?60:300)),open,high,low,close})));
      const buy=r.side>0;
      candles.setMarkers([{time:r.marks?.[0] ?? r.t,position:buy?'belowBar':'aboveBar',shape:buy?'arrowUp':'arrowDown',color:'#3985e6',text:buy?'Buy':'Sell'},
        ...(r.adds || []).map(e=>({time:e.t,position:buy?'belowBar':'aboveBar',shape:buy?'arrowUp':'arrowDown',color:'#199887',text:'+50%'})),
        ...(r.status==='open'?[]:[{time:r.marks?.[1] ?? r.endT,position:buy?'aboveBar':'belowBar',shape:'circle',color:'#d39526',text:r.stopped?'Stop':'Exit'}])]);
      if(r.orb) candles.createPriceLine({price:r.rangeHigh,color:'#a18ce5',lineWidth:1,lineStyle:2,title:'OR high'});
      if(r.v3 || r.bars || (D.version==='X' && r.initialStop)){
        candles.createPriceLine({price:r.initialStop,color:'#cf5151',lineWidth:1,lineStyle:2,title:'SL'});
        if(r.target) candles.createPriceLine({price:r.target,color:'#199887',lineWidth:1,lineStyle:2,title:'TP'});
      }
      candles.createPriceLine({price:r.entry,color:'#3985e6',lineWidth:1,title:'Entry'});
      if(r.status!=='open') candles.createPriceLine({price:r.exit,color:'#d39526',lineWidth:1,title:r.stopped?'Stop':'Exit'});
      (r.adds || []).forEach((e,i)=>{
        const stop=chart.addLineSeries({color:'#db7854',lineWidth:2,lineStyle:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
        const end=r.adds[i+1]?.t || r.endT;
        if (end>e.t) stop.setData([{time:e.t,value:e.stop},{time:end,value:e.stop}]);
      });
      chart.timeScale().fitContent();
    } catch { if(dlg.open) slot.textContent='Chart unavailable. Close and reopen to retry.'; }
  }

  function draw4(S, tb, version) {
    const x=version==='X', v5=version===5 || x;
    const title=x?'Obsidian X':version===5?'True Obsidian':'Obsidian V'+version;
    const byMarket=S.rows.filter(r=>S.mk==='all'||r.market===S.mk);
    const every=byMarket.filter(r=>S.kind==='all'||r.rule===S.kind||(x ? (S.kind==='@gold'?r.overlay:S.kind==='@true'?r.sourceTrue:S.kind==='@v3'?r.v3:S.kind==='@originalGold'?r.originalGold:S.kind==='@base'&&!r.originalGold&&!r.overlay&&!r.orb&&!r.sourceTrue&&!r.v3) : v5 && (S.kind==='@v3'?r.v3:S.kind==='@v5'&&!r.v3)));
    const flowOn=x && S.flowData && (S.flow==='with' || S.flow==='against') && every.some(r=>flowOf(S.flowData,r)===S.flow), list=flowOn?every.filter(r=>flowOf(S.flowData,r)===S.flow):every;
    const rules=v5 && !S.trades ? '<label>Rule <select class="mo-sop-b" data-dk-kind-sel><option value="all">Every rule</option>'+
      (x ? [['@base','Improved Portfolio B'],['@gold','Gold overlay'],['@true','True Obsidian picks'],['@v3','Full Obsidian V3'],['@originalGold','Original gold']] : [['@v5','V5 rules'],['@v3','V3 rules']]).filter(([id])=>byMarket.some(r=>x ? (id==='@true'?r.sourceTrue:id==='@v3'?r.v3:id==='@originalGold'?r.originalGold:!r.originalGold && !r.v3 && !r.sourceTrue && !r.orb && r.overlay===(id==='@gold')) : !!r.v3===(id==='@v3'))).map(([id,label])=>'<option value="'+id+'"'+(S.kind===id?' selected':'')+'>'+label+'</option>').join('')+
      [...new Set(byMarket.map(r=>r.rule))].sort().map(rule=>'<option'+(S.kind===rule?' selected':'')+'>'+esc(rule)+'</option>').join('')+'</select></label>' : '';
    const ledger=S.calDay ? list.filter(r=>r.day===S.calDay) : list;
    const shown=ledger.slice(0,30+(+S.all||0));
    const days={};
    for(const r of list) days[r.day]=(days[r.day]||0)+r.net;
    const net=(Object.values(days).reduce((g,n)=>g*(1+n/100),1)-1)*100;
    const wins=list.filter(r=>r.net>0).length;
    const tile=(label,value,sub,cls='')=>'<div class="mo-sop-tile"><small>'+label+'</small><b class="'+cls+'">'+value+'</b><span>'+sub+'</span></div>';
    const market=(m,label,n)=>'<button type="button" class="mo-sop-b" data-dk-mk="'+esc(m)+'" aria-pressed="'+(S.mk===m)+'">'+esc(label)+' ('+fN(n)+')</button>';
    const markets=[...new Set(S.rows.map(r=>r.market))];
    const row=r=>'<tr><td class="mo-c-time"><span class="mo-when">'+utc(r.t)+'</span><small>'+esc(nm(r))+(v5 && r.rule?' · '+esc(r.rule):'')+(x?flowTag(S.flowData,r):'')+'</small></td>'+
      '<td class="mo-c-side"><span class="chip '+word(r.side)+'">'+word(r.side)+'</span> <small class="mo-sop-src">'+(r.shared && !S.trades?'V3 + Original · counted once':r.paperGold?'paper':'replay')+'</small></td>'+
      '<td class="n" data-l="Entry">'+price4(r,r.entry)+(r.adds || []).map(e=>'<small>+50% at '+price4(r,e.entry)+'</small>').join('')+'</td><td class="n" data-l="Exit">'+price4(r,r.exit)+'</td><td class="n" data-l="Allocation">'+r.weight.toFixed(r.orb?3:2)+'%'+(r.sourceTrue?'<small>Exposure</small>':'')+(r.adds?.length?x?'<small>Add risk '+r.peakRisk.toFixed(2)+'%</small>':'<small>Peak '+(r.weight*(1+r.adds.length/2)).toFixed(2)+'%</small>':'')+'</td>'+
      '<td class="mo-c-res"><div class="mo-ex"><b class="'+(r.net>=0?'pos':'neg')+'">'+pct4(r.net)+'</b> · '+(r.exitType==='BE'?'Entry stop':r.exitType==='stopped'?'Stop loss':r.exitType==='target'?'Target':r.stopped?'Trailing stop':r.gap?'Modeled gap exit':r.rule==='BTC VWAP'?'VWAP or time exit':'Timed exit')+'<small>'+(r.v3?'exit candle ':r.stopped?'stop candle ':'ended ')+utc(r.endT)+'</small></div>'+
      '<div class="mo-sop-a"><button type="button" class="mo-sop-b" data-dk-chart="'+esc(r.id)+'">Chart</button></div></td></tr>';
    tb.innerHTML='<div class="ms-k"><span>'+title+' trades</span><small>'+(x?S.trades?'Replay, then paper trades':'Replay + Original gold paper tracker':'Historical replay')+'</small></div>'+
      (x?'<div class="mo-sop-a ov-review"><p class="ms-note">'+(S.trades?'Replay through 23 Dec 2026, paper trades after it.':'After 23 Dec 2026, Original gold and V3 follow their paper books. Shared signals count once at V3 risk. The four True picks start a separate monthly 9% pause in January. Other rules are historical.')+' The calendar shows closed trades by UTC exit date. Open trades appear above.</p><button type="button" class="mo-sop-b" data-x-refresh>Refresh trades</button></div>':'')+
      '<div class="mo-sop-a mo-sop-f">'+market('all','All markets',S.rows.length)+markets.map(m=>market(m,SOP.ALL[m].name,S.rows.filter(r=>r.market===m).length)).join('')+rules+'</div>'+
      '<p class="ms-note mo-sop-st">Returns after modeled costs · Results use equity at the start of the exit day · Monthly totals compound daily.</p>'+
      '<div class="mo-sop-tiles">'+tile(v5?'Trades':'Entries',fN(list.length),v5?fN(list.reduce((n,r)=>n+(r.adds?.length || 0),0))+' reentries':'0 open')+tile('Closed in profit',wins+' of '+fN(list.length),Math.round(100*wins/list.length)+'% of closed')+
      tile('Net return',pct4(net),S.mk==='all' && S.kind==='all' && !flowOn?'Full portfolio':'Original weights',net>=0?'pos':'neg')+tile(x?'Drawdown':'Intraday drawdown',S.file.dd.toFixed(2)+'%',x?'Between daily closes · replay through 23 Dec 2026':v5?'Full portfolio · 5 min stress':'Full portfolio · 1 min estimate')+'</div>'+
      (x ? flowCard(S,every) : '') +
      (window.TradeLab ? '<p class="ms-note mo-streak"><b>Is this losing run normal?</b> ' + esc(window.TradeLab.streakLine(window.TradeLab.streak(list.slice().sort((a,b)=>a.endT-b.endT).map(r=>r.net)), v=>v.toFixed(2)+'%')) + '</p>' : '') +
      (x && S.file.months?'<p class="ms-note"><b>In-sample backtest through 23 Dec 2026</b> · Across '+S.file.months.n+' complete months, the compounded monthly average was '+pct4(S.file.months.avg)+'. The weakest month returned '+pct4(S.file.months.low)+' and '+S.file.months.high+' reached 8%. Rules and markets were selected using this history. Each trade keeps the size it had in the full portfolio. December is partial.</p>':'')+
      SOP.calHTML(list,S,'data-dk-chart',nm,true,true)+
      '<div class="mo-sop-a ov-review"><p class="ms-note" role="status">'+(S.calDay?'Closed on '+esc(S.calDay)+' UTC · '+ledger.length+' trades · '+pct4(days[S.calDay]||0)+'</p><button class="mo-sop-b" type="button" data-ov-clear>Clear date</button>':'All dates · Select a calendar date to review the trades closed that day.</p>')+'</div>'+
      SOP.histOpen(S,ledger.length)+(ledger.length?'<div class="ct-tw"><table class="ct-t mo-t" aria-label="'+title+' trades" ><thead><tr><th>Entry time</th><th>Side</th><th class="n">Entry</th><th class="n">Exit</th><th class="n">'+(x?'Risk / exposure':'Allocation')+' </th><th>Result</th></tr></thead><tbody>'+shown.map(row).join('')+'</tbody></table></div>':'<p>No trades on this date.</p>')+
      (ledger.length>shown.length?'<button type="button" class="mo-sop-b" data-dk-all>Show '+Math.min(100,ledger.length-shown.length)+' more</button>':'')+'</details>'+
      (S.trades ? '' : x ? '<details class="mo-sop-more"><summary>How Obsidian X was tested</summary><p class="ms-note">NQ ORB risks 0.825% on the first five-minute close above the 09:30–10:00 New York range. Buy at the next minute open, stop at the range low, target 0.75R, exit by 16:30. One entry per session. The model uses fractional contracts and $15 round-trip costs per contract. NQ coverage runs through 23 Dec 2026, with the March contract from 14 Dec. Short sessions are excluded. Original gold adds 957 closed 2026 trades at 0.50% risk each with a $0.30 round-trip cost per ounce. The 184 entries matching V3 in time, direction, price and stop retain V3 sizing and exits. All seven V3 rules use 0.25% risk per trade from Jan 2025 with modeled OANDA costs and annual resets. The Nasdaq swing break is counted once under V3. From Jan 2026, four other rules use archived True Obsidian trades, including the original pauses and costs. Their daily returns are applied to month-opening equity. Exposure represents position value, not stop risk. BTC VWAP is a Nasdaq trade in the source replay. Risk uses equity at the start of the entry month. Each day shows net contributions relative to opening daily equity. Filters retain full portfolio sizing. The simulation allows overlapping signals, charges modeled costs and measures drawdown between daily closes, so the fall inside a day can be deeper. Some late 2026 prices are proxies. No orders are placed.</p></details>'+xLog(S) : v5 ? '<details class="mo-sop-more"><summary>How True Obsidian was tested</summary><p class="ms-note">The V5 replay combines 15 existing rules with gold and Nasdaq CCI, gold mean reversion, silver false breakouts in both directions and Nasdaq gap reclaims. Only Camarilla adds up to two half-size entries at 0.10% intervals, moving stops to the previous entry.</p><p class="ms-note">Seven V3 rules were replayed on OANDA candles. Each V3 entry risks up to 0.15% of equity before costs, with notional capped at equity. The portfolio halves exposure when the prior session’s hourly gold ADX(14) is below 15. After a day closes at or above +9% for the month, new entries pause until the next month. Open trades keep their exits. Filters show contributions at the original sizes.</p><p class="ms-note">This 2026 simulation uses doubled modeled costs, five-minute high and low estimates and delayed V5 fills. V5 uses proxy prices from 14 November and omits 26–27 November. Data ends 23 December. Peak combined exposure reached 7.25× equity. These dates were also used to select the rules and settings.</p></details>' :
      '<details class="mo-sop-more"><summary>What this is</summary><p class="ms-note">Seven rules across six markets. Up to 50% per market and 100% overall. Timed exits at 15:55 New York time without protective stops. 25 of 34 months were positive. One reached 8%. Full portfolio compounded monthly return was 1.25%.</p></details>');
  }

  // Order flow (25 Dec 2026, owner: "add the orderflow to obsidian X"): council/gold-flow.mjs keeps who was buying or selling a gold token over the hour
  // before each 5-minute step. A gold trade is with that flow or against it. Shown only: X's trades, sizes and stops are the same with or without it.
  function flowRead(j) {
    if(!j || j.v!==1 || !(j.start>0) || !(j.n>0) || typeof j.codes!=='string') return null;
    try { const b=root.atob(j.codes); return b.length===Math.ceil(j.n/4) ? {start:j.start,n:j.n,b} : null; } catch { return null; }
  }
  function flowOf(F,r) {
    if(!F || r.market!=='xau') return null;
    const i=Math.floor((r.t-F.start)/300); if(!(i>=0 && i<F.n)) return null;
    const c=(F.b.charCodeAt(i>>2)>>(2*(i&3)))&3;
    return c ? ((c===1)===(r.side>0)?'with':'against') : null;
  }
  const flowTag=(F,r)=>{ const f=flowOf(F,r); return f ? ' · '+(f==='with'?'with the flow':'against the flow') : ''; };
  function flowCard(S,rows) {
    if(!S.flowData) return '';
    const gold=rows.filter(r=>r.market==='xau'); if(!gold.length) return '';
    const part=k=>gold.filter(r=>flowOf(S.flowData,r)===k), W=part('with'), A=part('against'), none=gold.length-W.length-A.length;
    const b=(k,label,n)=>'<button type="button" class="mo-sop-b" data-x-flow="'+k+'" aria-pressed="'+((S.flow||'all')===k)+'">'+label+' ('+fN(n)+')</button>';
    const line=(label,l)=>{ const sum=l.reduce((a,r)=>a+r.net,0), avg=l.length?sum/l.length:0; return '<tr><td><b>'+label+'</b></td><td class="n">'+fN(l.length)+'</td><td class="n">'+(l.length?Math.round(100*l.filter(r=>r.net>0).length/l.length)+'%':'—')+'</td><td class="n '+(avg>=0?'pos':'neg')+'">'+(l.length?(avg>0?'+':'')+avg.toFixed(3)+'%':'—')+'</td><td class="n '+(sum>=0?'pos':'neg')+'">'+(l.length?pct4(sum):'—')+'</td></tr>'; };
    return '<div class="ov-flow"><div class="ms-k"><span>Order flow on gold</span><small>read to '+utc(S.flowData.start+(S.flowData.n-1)*300)+'</small></div>'+
      '<div class="mo-sop-a mo-sop-f">'+b('all','Every trade',rows.length)+b('with','With the flow',W.length)+b('against','Against the flow',A.length)+'</div>'+
      '<div class="ct-tw"><table class="ct-t ov-log" aria-label="Gold trades with and against the order flow"><thead><tr><th>Flow</th><th class="n">Trades</th><th class="n">Won</th><th class="n">Average</th><th class="n">Total</th></tr></thead><tbody>'+line('With',W)+line('Against',A)+'</tbody></table></div>'+
      '<p class="ms-note">With the flow = in the hour before the entry, buyers of a gold token traded more than sellers on a buy, or less on a sell. Shown only: X takes the same trades either way. A test on one gold rule since 2020 leaned towards trades with the flow without proving it (t 1.2). Futures order flow is paid data, so the Nasdaq has no reading.'+(none?' '+fN(none)+' gold trades have no reading.':'')+'</p></div>';
  }

  // The strategy log (25 Dec 2026, owner: "just keep obsidian X, keep a log of the strategies"): what stood on this page before, and the markets taken
  // out of X. A line with a record opens it; X itself still reads the Original's, V3's and True Obsidian's paper trades. Versions only, never a rule.
  const X_LOG = [
    ['Obsidian X','Now','Opens first on this page. Six markets removed on 25 Dec 2026.'],
    ['The council','Replaced 25 Dec 2026','X took its place on this site and on its demo account. Its trades and systems are kept as a record.','../council/systems'],
    ['Original','In the menu','Paper record still running. Its gold trades count in X.','original'],
    ['Obsidian V3','In the menu','Gold and Nasdaq 100, one position at a time, history since 1 Jan 2021. Paper record still running. Its trades count in X.','v3'],
    ['True Obsidian (V5)','Feeds X','28-rule replay through 23 Dec 2026. Four of its rules count in X.','v5'],
    ['Evolution','Off this page','How the Original tests changes to itself. On paper: the demo account follows X.','evolve'],
    ['Obsidian V4','Archived 24 Dec 2026','Six markets, seven rules, replay 1 Jan 2024 to 30 Oct 2026: +1.25% a month compounded, 25 of 34 months positive.'],
    ['Obsidian V2','Archived 24 Dec 2026','Gold and Nasdaq 100, replay 1 Jan 2021 to 18 Dec 2026. V3 replaced it.'],
  ];
  function xLog(S) {
    const cut=X_OFF.map(m=>[m,(S.removed||[]).filter(r=>r.market===m)]).filter(([,l])=>l.length);
    return '<details class="mo-sop-more" data-x-log'+(S.logOpen?' open':'')+'><summary>Strategy log</summary>'+
      '<div class="ct-tw"><table class="ct-t ov-log" aria-label="Strategy log"><thead><tr><th>Strategy</th><th>Status</th><th>Record</th></tr></thead><tbody>'+
      X_LOG.map(([name,status,text,to])=>'<tr><td><b>'+esc(name)+'</b></td><td>'+esc(status)+'</td><td>'+esc(text)+(to?' <a class="mo-sop-b" href="#'+(to.indexOf('../')?'obsidian/'+to:to.slice(3))+'" aria-label="Open the record of '+esc(name)+'">Open record</a>':'')+'</td></tr>').join('')+'</tbody></table></div>'+
      (cut.length?'<p class="ms-note"><b>Markets removed from X on 25 Dec 2026</b> · replay trades through 23 Dec 2026, no longer counted above.</p><div class="ct-tw"><table class="ct-t ov-log" aria-label="Markets removed from Obsidian X"><thead><tr><th>Market</th><th>Trades</th><th>Result, summed</th></tr></thead><tbody>'+
        cut.map(([m,l])=>{const n=l.reduce((a,r)=>a+r.net,0);return '<tr><td><b>'+esc(SOP.ALL[m].name)+'</b><small>'+esc([...new Set(l.map(r=>r.rule))].join(', '))+'</small></td><td>'+fN(l.length)+' · '+l.filter(r=>r.net>0).length+' in profit</td><td class="'+(n>=0?'pos':'neg')+'">'+pct4(n)+'</td></tr>';}).join('')+'</tbody></table></div>':'')+'</details>';
  }
  document.addEventListener('toggle',e=>{ if(e.target.matches && e.target.matches('[data-x-log]')) st('obsidianx').logOpen=e.target.open; },true);

  function mountVersions() {
    const host = $('v-obsidian');
    if (!host || !visible() || $('ov-tabs') || (document.documentElement.dataset.deny || '').split(/\s+/).includes('obsidian')) return;
    const desk = host.querySelector('.mo-grid'), heading = host.querySelector('.v-head');
    if (!desk || !heading) return;
    const controls = document.createElement('div');
    controls.id = 'ov-tabs';
    controls.setAttribute('role','tablist');
    controls.setAttribute('aria-label','Obsidian versions');
    controls.innerHTML = '<button type="button" role="tab" id="ov-original" aria-controls="ov-desk">Original</button><button type="button" role="tab" id="ov-v3" aria-controls="v-obsidian3">Obsidian V3</button>';
    const v3 = document.createElement('section');
    v3.id = 'v-obsidian3';
    v3.hidden = true;
    v3.setAttribute('role','tabpanel');
    v3.setAttribute('aria-labelledby','ov-v3');
    v3.innerHTML = '<div class="v-head cx-head"><div><h1 class="h-head">Obsidian V3 <span class="mo-tag">Paper replay</span></h1><p class="ms-note">Gold and Nasdaq 100 · One position at a time · since 1 Jan 2021</p></div></div>' +
        '<div class="mo-grid"><div class="card mo-wide mo-open-c" data-dk="open"><div class="ms-k"><span>Open now</span><small></small></div><ul class="mo-open"></ul></div>' +
        '<div class="card mo-wide" data-dk="trades"></div><div class="mo-wide" data-dk="chart"></div></div>';
    const panels = [v3];
    // Evolution (22 Dec 2026): the owner's tab, how the desk tests changes to itself. Its script and sheet load when it is first opened.
    let evolve = null, v5 = null, vx = null, vy = null, vz = null;
    function openZ() {
      if (vz.dataset.loading) return;
      vz.dataset.loading = '1';
      const js = document.createElement('script');
      js.src = '/z/replay.js';
      js.onerror = () => {
        delete vz.dataset.loading;
        vz.querySelector('p').textContent = 'Z could not load. Reopen this desk to retry.';
        js.remove();
      };
      document.head.append(js);
    }
    function openY() {
      if (vy.dataset.loading) return;
      vy.dataset.loading = '1';
      const js = document.createElement('script');
      js.src = '/y/replay.js';
      js.onerror = () => { delete vy.dataset.loading; vy.querySelector('p').textContent = 'Y could not load. Reopen this desk to retry.'; };
      document.head.append(js);
    }
    // The owner's menu on each version (31 Dec 2026, owner: "Put v3 back and original aswell in obsidian"): X, Y, V3 and Original, one press apart.
    const menu = cur => '<nav class="desk-sw own" aria-label="Obsidian">'+[['X',''],['Y','/y'],['Z (Beta)','/z'],['V3','/v3'],['Original','/original']].map(([n,to])=>'<a href="#obsidian'+to+'"'+(n===cur?' aria-current="page"':'')+'>'+n+'</a>').join('')+'</nav>';
    if (document.documentElement.dataset.role === 'owner' && $('ms-evolve-src')) {
      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-v5" aria-controls="v-obsidian5">True Obsidian</button>');
      v5 = v3.cloneNode(true);
      v5.id = 'v-obsidian5';
      v5.setAttribute('aria-labelledby','ov-v5');
      v5.querySelector('h1').innerHTML='True Obsidian <span class="mo-tag">V5 + V3 · Paper replay</span>';
      v5.querySelector('.ms-note').textContent='28-rule replay through 23 Dec 2026 · Monthly pause at +9% · The separate paper panel follows the four X picks only';
      panels.push(v5);
      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-x" aria-controls="v-obsidianx">X</button>');
      vx = v3.cloneNode(true);
      vx.id = 'v-obsidianx';
      vx.setAttribute('aria-labelledby','ov-x');
      vx.insertAdjacentHTML('afterbegin',menu('X'));
      vx.querySelector('h1').innerHTML='Obsidian X <span class="mo-tag">Gold paper tracker</span>';
      vx.querySelector('.ms-note').textContent='Original gold, V3 and four True picks update every minute while visible · Paper only';
      panels.push(vx);
      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-y" aria-controls="v-obsidiany">Y</button>');
      vy = document.createElement('section');
      vy.id = 'v-obsidiany';
      vy.className = 'own';
      vy.hidden = true;
      vy.setAttribute('role','tabpanel');
      vy.setAttribute('aria-labelledby','ov-y');
      vy.innerHTML = '<p class="ms-note">Loading Y paper replay…</p>';
      vy.insertAdjacentHTML('afterbegin',menu('Y'));
      panels.push(vy);
      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-z" aria-controls="v-obsidianz">Z (Beta)</button>');
      vz = document.createElement('section');
      vz.id = 'v-obsidianz';
      vz.className = 'own';
      vz.hidden = true;
      vz.setAttribute('role','tabpanel');
      vz.setAttribute('aria-labelledby','ov-z');
      vz.innerHTML = menu('Z (Beta)') + '<p class="ms-note">Loading Z paper replay…</p>';
      panels.push(vz);
      // the last two of the menu: V3 (after the copies of it above are made) and the Original, whose heading stands on the page itself
      v3.insertAdjacentHTML('afterbegin',menu('V3'));
      heading.insertAdjacentHTML('beforebegin',menu('Original'));
      heading.querySelector('h1').innerHTML='Obsidian Original <span class="mo-tag">Paper record</span>';   // the council's account has followed X since 25 Dec

      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-evolve" aria-controls="v-obsidian-evolve">Evolution</button>');
      evolve = document.createElement('section');
      evolve.id = 'v-obsidian-evolve'; evolve.hidden = true; evolve.setAttribute('role','tabpanel'); evolve.setAttribute('aria-labelledby','ov-evolve');
      evolve.innerHTML = '<div class="v-head cx-head"><div><h1 class="h-head">Evolution <span class="mo-tag">Paper only</span></h1><p class="ms-note">How the original Obsidian tests changes to itself. It can only leave trades out. Stops, real money and members’ accounts are out of its reach.</p></div></div><div class="ev-body"><p class="ms-note">Loading…</p></div>';
      panels.push(evolve);
    }
    // a member with the X switch: X is a third list beside the other two, and the one that opens first
    const memberX = !evolve && mayX() && !!$('ms-v4-src');
    if (memberX) {
      controls.insertAdjacentHTML('beforeend','<button type="button" role="tab" id="ov-x" aria-controls="v-obsidianx">X</button>');
      vx = v3.cloneNode(true);
      vx.id = 'v-obsidianx';
      vx.setAttribute('aria-labelledby','ov-x');
      vx.querySelector('h1').innerHTML='Obsidian X <span class="mo-tag">Paper tracker</span>';
      vx.querySelector('.ms-note').textContent='Paper only · open trades update every minute while this page is visible';
      panels.push(vx);
    }
    let evolveReady = null;
    const openEvolve = () => { evolveReady = evolveReady || new Promise((ok, no) => {
      const t = $('ms-evolve-src').content, css = document.createElement('link'), js = document.createElement('script');
      css.rel = 'stylesheet'; css.href = t.querySelector('link').getAttribute('href'); js.src = t.querySelector('script').getAttribute('src'); js.onload = ok; js.onerror = no; document.head.append(css, js); });
      evolveReady.then(() => root.renderEvolve(evolve), () => { evolveReady = null; evolve.querySelector('.ev-body').textContent = 'This page could not load. Open the tab again to retry.'; }); };
    const style = document.createElement('style');
    style.textContent = `
      #v-obsidianz[hidden],html:not([data-role="owner"]) #v-obsidianz,html[data-deny~="obsidian"] #v-obsidianz{display:none!important}
      #v-obsidianz:not([hidden]){display:grid;gap:14px;min-width:0}
      #v-obsidian .desk-sw.own{flex-wrap:wrap}
      #v-obsidian.ov-active > :is(.mo-grid,.v-head,.desk-sw),:is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany)[hidden],
      html[data-role="public"] :is(#ov-tabs,:is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany)),html[data-deny~="obsidian"] :is(#ov-tabs,:is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany)){display:none!important}
      /* The copied Mosha sheet hides replay on its own desk. Restore only Obsidian. */
      #v-obsidian #mo-rp-dlg[open],#v-obsidian #mo-rp-dlg[open] #mo-replay{display:block!important}
      :is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany){display:grid;min-width:0;gap:14px}
      :is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany) .ov-review{justify-content:space-between;margin:9px 0}
      :is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany) .ov-review p{margin:0}
      :is(#v-obsidian3,#v-obsidian5,#v-obsidianx,#v-obsidiany) label.ov-month{display:inline-flex;align-items:center;gap:6px;margin:6px 0 0}
      html:not([data-role="owner"]) :is(#ov-v5,#v-obsidian5),html[data-deny~="obsidianX"] :is(#ov-x,#v-obsidianx),:is(#v-obsidian5,#v-obsidianx,#v-obsidiany)[hidden],html[data-deny~="obsidian"] :is(#v-obsidian5,#v-obsidianx,#v-obsidiany){display:none!important}
      :is(#v-obsidian5,#v-obsidianx,#v-obsidiany) .mo-rp-dlg[open]{display:block!important}
      #v-obsidian .mo-tag{display:inline-block;vertical-align:middle;margin-left:8px;padding:3px 10px;border-radius:999px;border:1px solid var(--line);font:500 12px/1.4 var(--au-font,var(--sans));letter-spacing:0;color:var(--au-ink-2)}
      #ov-tabs[hidden],#ov-back[hidden]{display:none!important}
      #ov-back{margin:12px 0}#ov-back a,.ov-log a{display:inline-flex;align-items:center;min-height:32px;text-decoration:none}@media(pointer:coarse){#ov-back a,.ov-log a{min-height:44px}}
      .ov-log td{vertical-align:top;white-space:normal;text-align:left}.ov-log small{display:block}
      .ov-flow{margin:14px 0}@media(max-width:640px){#v-obsidianx .ov-flow :is(th,td){padding-left:6px;padding-right:6px;font-size:13px}#v-obsidianx .ov-flow table{min-width:0;width:100%}}
      #ov-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:12px 0;border-bottom:1px solid var(--line)}
      #ov-tabs button{font:600 14px var(--au-font);border:none;border-radius:0;padding:11px 9px;color:var(--au-ink-2);background:none;cursor:pointer}
      @media(max-width:640px){#v-obsidian{grid-template-columns:minmax(0,1fr)}:is(#v-obsidian,#v-eg,#v-msnr) .dk-kind{display:grid;min-width:0;max-width:100%}:is(#v-obsidian,#v-eg,#v-msnr) .dk-kind select{min-width:0;max-width:100%}#ov-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;min-width:0;max-width:calc(100vw - 32px)}#ov-tabs button{flex:none;white-space:nowrap}}
      #ov-tabs button[aria-selected=true]{color:var(--ink);box-shadow:inset 0 -2px var(--accent)}
      :is(#v-obsidianx,#v-obsidiany) select{max-width:min(68vw,360px)} :is(#v-obsidianx,#v-obsidiany) .mo-c-time small{white-space:normal;overflow-wrap:anywhere}
      #ov-tabs button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    `;
    const tabs = Array.from(controls.children);
    // The owner's menu holds X, Y, V3 and the Original; True Obsidian and Evolution open from X's strategy log, with one way back. A member keeps the two trade lists (three with the X switch).
    const back = document.createElement('p');
    if(vx && !memberX) { controls.hidden = true; back.id = 'ov-back'; back.hidden = true; back.innerHTML = '<a class="mo-sop-b" href="#obsidian">Back to Obsidian X</a>'; }
    function select(i){
      const first = !tabs[0].hasAttribute('aria-selected'), changed = !first && tabs[i].getAttribute("aria-selected") !== "true";
      host.classList.toggle('ov-active',i>0);
      panels.forEach((panel,j)=>{panel.hidden = i !== j+1;});
      tabs.forEach((tab,j)=>{tab.setAttribute('aria-selected',String(i===j));tab.tabIndex=i===j?0:-1;});
      const replay = i>0 && (panels[i-1] === v5 || panels[i-1] === vx);
      const isY = vy && panels[i-1] === vy;
      const isZ = vz && panels[i-1] === vz;
      if(isZ) openZ(); else if(isY) openY(); else if(replay) openReplay(panels[i-1]); else if(evolve && i === panels.length) openEvolve(); else if(i) root.renderEdgeDesk(panels[i-1].id.slice(2)); else if(changed) root.renderEdgeDesk('obsidian');
      const at = isZ ? '#obsidian/z' : isY ? '#obsidian/y' : replay ? (panels[i-1] === vx ? '#obsidian' : '#obsidian/v5') : evolve && i === panels.length ? '#obsidian/evolve' : i ? '#obsidian/v3' : '#obsidian/original';   // the tab has an address of its own
      if(evolve && /^#obsidian(\/|$)/.test(location.hash) && location.hash !== at) history.replaceState(null,'',location.pathname+location.search+at);
      back.hidden = !vx || memberX || !(panels[i-1] === v5 || panels[i-1] === evolve);   // the four of the menu need no way back
      if(changed || (first && i)) {
        document.dispatchEvent(new Event('ms:obsidian-version'));
        root.dispatchEvent(new Event('resize'));
      }
    }
    tabs.forEach((tab,i)=>{
      tab.onclick=()=>select(i);
      tab.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
        select(next);tabs[next].focus();
      };
    });

    document.head.append(style);
    desk.id='ov-desk';
    desk.setAttribute('role','tabpanel');
    desk.setAttribute('aria-labelledby','ov-original');
    heading.before(controls);
    if(vx && !memberX) heading.before(back);
    desk.after(...panels);
    const linked = () => !vx || location.hash === '#obsidian/original' ? 0 : location.hash === '#obsidian/v3' ? 1 : location.hash === '#obsidian/v5' ? panels.indexOf(v5)+1 :
      vz && location.hash === '#obsidian/z' ? panels.indexOf(vz)+1 : vy && location.hash === '#obsidian/y' ? panels.indexOf(vy)+1 : location.hash === '#obsidian/evolve' ? panels.length : panels.indexOf(vx)+1;
    select(linked());
    root.addEventListener('hashchange',()=>{ if(!vx || memberX || !/^#obsidian(\/|$)/.test(location.hash)) return; const i=linked(); if(tabs[i].getAttribute('aria-selected') !== 'true') { select(i); root.scrollTo(0,0); } });
  }
  root.renderEdgeDesk = function (k) { if (!DESKS[k]) return; styles(); if (k === 'obsidian') { mountVersions(); if ($('v-obsidian').classList.contains('ov-active')) return; }   // another version is on screen: the Original's list is not loaded behind it (25 Dec 2026)
    var S = st(k); if (S.state === 'idle' || S.state === 'failed') load(k); else {draw(k); if(k==='obsidianx'||k==='obsidian5')syncGold(true);} };
  var prev = root.renderMosha; root.renderMosha = function () { returnChart(); if (prev) prev.apply(this, arguments); };
  root.MS_EDGE_DESKS = { kit: { openCard: openCard, chart: chart4, utc: utc, price: price4, pct: pct4, n: fN }, rows: liveRows, chart: function (k, id) { if(k==='obsidiany') return $('v-obsidiany')?.paperChart?.(+id); var S = st(k), r = (S.rows || []).concat(S.gold?.open || []).find(function (x) { return x.id === id; }); if (r) chart4(r, k); }, hist: function (k, v) { if (DESKS[k]) st(k).hist = !!v; }, desks: Object.keys(DESKS), state: function (k) { var S = st(k); return { state: S.state, n: S.rows ? S.rows.length : 0 }; } };
  var cur = document.documentElement.dataset.view; if (DESKS[cur]) root.renderEdgeDesk(cur);
})(typeof window !== 'undefined' ? window : globalThis);

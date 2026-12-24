(function () {
  'use strict';
  var ST = window.CPSTRAT, $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MARKETS = [['xau', 'Gold (XAU/USD)'], ['xag', 'Silver (XAG/USD)'], ['nas100', 'Nasdaq 100'], ['spx500', 'S&P 500'], ['us30', 'Dow 30'], ['de40', 'DAX 40'], ['uk100', 'FTSE 100'], ['wtico', 'WTI crude'], ['eurusd', 'EUR/USD'], ['gbpusd', 'GBP/USD'], ['usdjpy', 'USD/JPY'], ['audusd', 'AUD/USD'], ['usdcad', 'USD/CAD'], ['usdchf', 'USD/CHF'], ['nzdusd', 'NZD/USD'], ['eurjpy', 'EUR/JPY'], ['gbpjpy', 'GBP/JPY']];
  var TFS = [['1m','1 minute'],['5m','5 minutes'],['15m', '15 minutes'], ['1h', '1 hour'], ['4h', '4 hours'], ['1d', 'Daily']];
  var RULES = Object.keys(ST.RULES).filter(function (k) { return k !== 'signals'; });
  var PY_EXAMPLE = [
    '# bars: list of dicts with time, open, high, low, close (oldest first).',
    '# Return one value per candle: 1 = buy on this candle\'s close, -1 = sell, 0 = nothing.',
    '# The trade enters at the next candle\'s open, with a stop.',
    'def signals(bars):',
    '    closes = [b["close"] for b in bars]',
    '    out = []',
    '    for i, c in enumerate(closes):',
    '        if i < 20:',
    '            out.append(0)',
    '            continue',
    '        avg = sum(closes[i - 20:i]) / 20',
    '        prev = closes[i - 1]',
    '        if c > avg and prev <= avg:',
    '            out.append(1)',
    '        elif c < avg and prev >= avg:',
    '            out.append(-1)',
    '        else:',
    '            out.append(0)',
    '    return out'
  ].join('\n');
  var PY = 'py';
  var S = ST.cleanSpec({}), saved = [], last = null, ME = null, PYCODE = PY_EXAMPLE;
  var isPy = function () { return $('#rule').value === PY; };
  var tx = function (v) { return v == null || !Number.isFinite(v) ? '–' : Math.abs(v) > 999 ? (v > 0 ? 'over 999' : 'under −999') : v.toFixed(2); };
  var fx = function (v, d) { d = d === undefined ? 2 : d; return v == null || !Number.isFinite(v) ? '–' : v.toFixed(d); };
  var sgn = function (v, d) { d = d === undefined ? 2 : d; return v == null || !Number.isFinite(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d); };
  var mon = function (v) { return v == null || !Number.isFinite(v) ? '–' : Math.round(v).toLocaleString('en-GB'); };
  var day = function (t) { return new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' '); };
  var msg = function (t) { $('#msg').textContent = t || ''; var b=$('#quickSaveSetup'),s=$('#quickSaveStatus');if(b)b.title=t||'Save current strategy setup';if(s){s.textContent=t||'';s.hidden=!t;} };

  function fill() {
    $('#mkt').innerHTML = MARKETS.map(function (m) { return '<option value="' + m[0] + '">' + m[1] + '</option>'; }).join('');
    $('#tf').innerHTML = TFS.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('');
    $('#rule').innerHTML = RULES.map(function (k) { return '<option value="' + k + '">' + esc(ST.RULES[k].name) + '</option>'; }).join('') + '<option value="' + PY + '">My Python code</option>';
    $('#rule').value = S.rule; $('#side').value = S.side; $('#entryType').value = S.entryType || 'market'; $('#n').value = '1000'; $('#tf').value = '1h';
    ['stopK', 'targetR', 'maxBars', 'costPct', 'slipPct', 'spreadPts', 'leverage', 'entryK', 'entryWait', 'trailK', 'beR', 'partialR', 'partialPct', 'swapLong', 'swapShort', 'stopOutPct', 'oos', 'riskPct', 'startBal'].forEach(function (k) { $('#' + k).value = S[k]; });
    $('#trend').value = String(S.trendSec || 0);
    $('#targetMode').value = S.targetMode === 'm15-extreme' ? S.targetMode : 'fixed-r';
    if (S.baseSec) $('#tf').value = TFS.find(function(t){return ST.TF_SEC[t[0]]===S.baseSec;})[0];
    if (S.rule==='sequence') $('#tf').value='1m';
    paramsFill();
  }
  function updateTargetMode() {
    var sequence = $('#rule').value === 'sequence';
    var atExtreme = sequence && $('#targetMode').value === 'm15-extreme';
    $('#targetModeField').hidden = !sequence;
    if (atExtreme) $('#entryType').value = 'market';
    $('#targetR').disabled = atExtreme;
    $('#entryType').disabled = atExtreme;
  }
  function paramsFill() {
    updateTargetMode(); $('#pyTrust').checked = false;
    var py = isPy();
    if (!py && S.rule==='sequence') $('#tf').value='1m';
    $('#exportBox').hidden = py;
    $('#pybox').hidden = !py; $('#params').hidden = py;
    $('#pycode').value = PYCODE;
    if (py) { $('#what').textContent = 'Your Python code decides each candle. Trades use the stop, the target and the costs below.'; $('#params').innerHTML = ''; return; }
    var R = ST.RULES[S.rule];
    $('#what').textContent = R.what;
    $('#params').innerHTML = R.p.map(function (x) { return '<label class="fl"><span>' + esc(x[1]) + '</span><input data-p="' + x[0] + '" type="number" step="any" min="' + x[3] + '" max="' + x[4] + '" value="' + S.p[x[0]] + '"></label>'; }).join('');
  }
  function readForm() {
    var o = { rule: isPy() ? 'signals' : $('#rule').value, side: $('#side').value, entryType: $('#entryType').value, p: {} };
    if (o.rule === 'sequence' && $('#targetMode').value === 'm15-extreme') o.targetMode = 'm15-extreme';
    document.querySelectorAll('[data-p]').forEach(function (i) { o.p[i.dataset.p] = i.value; });
    ['stopK', 'targetR', 'maxBars', 'costPct', 'slipPct', 'spreadPts', 'leverage', 'entryK', 'entryWait', 'trailK', 'beR', 'partialR', 'partialPct', 'swapLong', 'swapShort', 'stopOutPct', 'oos', 'riskPct', 'startBal'].forEach(function (k) { o[k] = $('#' + k).value; });
    if (+$('#trend').value) { o.trendSec = +$('#trend').value; o.baseSec = ST.TF_SEC[$('#tf').value]; }
    return ST.cleanSpec(o);
  }
  // one call of the candle service; then, for more than 5,000 candles or "Since 2020", windows further back, one at a time (21 Dec 2026)
  function fetchBars(q, signal) {
    return fetch('/md/bars?' + q, { credentials: 'same-origin', signal: signal }).then(function (r) {
      if (!r.ok) throw new Error('The candles could not be read (' + r.status + '). Try again in a moment.');
      return r.json();
    }).then(function (j) {
      return (j.bars || []).map(function (b) { return { time: b.time > 1e12 ? Math.floor(b.time / 1000) : b.time, open: +b.open, high: +b.high, low: +b.low, close: +b.close, volume: Number.isFinite(b.volume)&&b.volume>=0 ? b.volume : undefined }; })
        .filter(function (b) { return Number.isFinite(b.open) && Number.isFinite(b.close); });
    });
  }
  function candles(sym, tf, n, onPage, options) {
    var signal=options?.signal, asOf=options?.asOf;
    var base = 'sym=' + encodeURIComponent(sym) + '&tf=' + encodeURIComponent(tf), sec = ST.TF_SEC[tf] || 3600;
    var since = n === 'since2020', want = since ? Infinity : Math.max(1, +n || 1000), stopAt = since ? ST.SINCE_2020 : 0, MAXP = 40;
    return fetchBars(base + '&n=' + Math.min(5000, want),signal).then(function (first) {
      var pages = [first], have = ST.mergeBars(pages), k = 0;
      function more() {
        if (!have.length || k >= MAXP || (!since && have.length >= want) || (since && have[0].time <= stopAt)) return Promise.resolve();
        var w = ST.olderWindow(have[0].time, sec); if (since && w.to <= stopAt) return Promise.resolve();
        k++; if (onPage) onPage(have.length);
        return fetchBars(base + '&from=' + Math.max(w.from, stopAt || 1) + '&to=' + w.to,signal).then(function (pg) {
          if (!pg.length) return;
          var oldest=have[0].time; pages.push(pg); have=ST.mergeBars(pages);
          // A server or stale edge cache can repeat a page; no unchanged window is fetched up to 40 times.
          if(have[0].time>=oldest)return;
          return more();
        });
      }
      return more().then(function () { var out = ST.mergeBars(pages); if (since) out = out.filter(function (b) { return b.time >= stopAt; }); else if (out.length > want) out = out.slice(out.length - want); var closed = out.filter(function (bar) { return bar.time + sec <= (asOf??Date.now())/1000; });
        if (closed.some(function(b,i){return !Number.isSafeInteger(b.time) || !Number.isFinite(b.high) || !Number.isFinite(b.low) || b.high<Math.max(b.open,b.close) || b.low>Math.min(b.open,b.close) || (i && b.time-closed[i-1].time<sec);})) throw Error('Invalid or overlapping market candles.');
        if (closed.length>1 && !closed.some(function(b,i){return i && b.time-closed[i-1].time===sec;})) throw Error('No data for the requested timeframe. Choose another interval.');
        return closed; });
    });
  }
  var job = null;
  function stopResearch(message,result) {
    if (job && job.worker) job.worker.terminate();
    if (job) {clearTimeout(job.timer);if(job.done)job.done(result||{error:message||'Research stopped.'});}
    job = null;
    $('#walk').disabled = $('#searchRules').disabled = false; $('#stopSearch').hidden = true;
    $('#candidates').textContent = ''; $('#researchStatus').textContent = message || '';
  }
  $('#stopSearch').onclick = function () { stopResearch('Search cancelled.'); };
  function fingerprint() {
    return JSON.stringify([readForm(),$('#mkt').value,$('#tf').value,$('#n').value,$('#executionEngine').value,$('#executionEngine').value==='pine'?[$('#pineSource').value,pineExecutionOptions()]:isPy()?[$('#pycode').value]:null]);
  }
  $('#app').addEventListener('input', function () {
    if (job || $('#candidates').firstChild) stopResearch('Settings changed. Search again.');
  });

  // Same prefix-invariance algorithm as research/edge/prefix-audit.cjs.
async function auditSignals(run,bars,options={}){
 if(typeof run!=='function'||!Array.isArray(bars)||bars.length<20||bars.length>50000)throw Error('Supply 20–50,000 candles and a signal runner.');
 const n=bars.length, tolerance=options.tolerance??0;
 if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid tolerance.');
 const cuts=[...new Set([.25,.5,.75,.9].map(x=>Math.floor(n*x)))];
 const nullable=options.allowNull===true;
 const valid=x=>Number.isFinite(x)||(nullable&&x===null);
 const different=(a,b)=>a===null||b===null?a!==b:Math.abs(a-b)>tolerance;
 const check=(v,len)=>{if(!Array.isArray(v)||v.length!==len||v.some(x=>!valid(x)))throw Error('Runner must return one finite value per candle'+(nullable?' or null for warm-up periods.':'.'));return v.slice();};
 const cancelled=()=>{if(options.signal?.aborted)throw Error('Prefix audit cancelled.');};
 const evaluate=async input=>{cancelled();const result=check(await run(input),input.length);cancelled();return result;};
 const full=await evaluate(bars.map(b=>({...b})));
 const findings=[];let compared=0,mismatches=0;
 for(const cut of cuts){
  const prefix=await evaluate(bars.slice(0,cut).map(b=>({...b})));
  for(let i=0;i<cut;i++){
   compared++;
   if(different(full[i],prefix[i])){
    mismatches++;
    if(findings.length<50)findings.push({cut,index:i,time:bars[i].time,full:full[i],prefix:prefix[i]});
   }
  }
 }
 const repeat=await evaluate(bars.map(b=>({...b})));
 let nondeterministic=0;
 for(let i=0;i<n;i++)if(different(full[i],repeat[i]))nondeterministic++;
 return {passed:mismatches===0&&nondeterministic===0,cuts,compared,mismatches,nondeterministic,findings,limitation:'Finite prefix probes only; passing does not establish causality or absence of repainting.'};
}

  var prefixTask=null;
  $('#prefixCancel').onclick=function(){
    if(!prefixTask)return;
    prefixTask.controller.abort();
    if(prefixTask.python&&prefixTask.running)window.CPPY.cancel();
    $('#prefixStatus').textContent='Cancelling audit…';
  };
  $('#prefixAudit').onclick=async function(){
    if(prefixTask||job||$('#run').disabled||$('#optRun').disabled||$('#pfRun').disabled||$('#pineRun').disabled||$('#pyIndRun').disabled)return;
    var py=isPy(),src=py?$('#pycode').value:'',spec=readForm(),key=fingerprint(),status=$('#prefixStatus');
    if(py&&!$('#pyTrust').checked){status.textContent='Independently review the Python source and check its trust box first.';return;}
    var task={controller:new AbortController(),python:py,running:false};prefixTask=task;
    var buttons=['prefixAudit','run','optRun','pfRun','pineRun','pyIndRun','runQuotes','searchRules','walk'].map(function(id){return $('#'+id);});
    var previous=buttons.map(function(b){return b.disabled;});
    buttons.forEach(function(b){b.disabled=true;});$('#prefixCancel').hidden=false;
    try{
      var count=Math.min(5000,Number($('#n').value)||5000);
      status.textContent='Loading up to '+count+' closed candles…';
      var bars=await candles($('#mkt').value,$('#tf').value,String(count));
      bars=bars.slice(0,Math.floor(bars.length*(1-spec.oos/100)));
      function unchanged(){
        if(task.controller.signal.aborted)throw Error('Prefix audit cancelled.');
        if(key!==fingerprint()||py!==isPy()||(py&&(src!==$('#pycode').value||!$('#pyTrust').checked)))throw Error('Settings or source changed. Audit again.');
      }
      unchanged();var pass=0;
      var result=await auditSignals(async function(B){
        unchanged();status.textContent='Checking signal prefix '+(++pass)+' of 6…';
        await new Promise(function(resolve){setTimeout(resolve,0);});unchanged();
        task.running=py;
        try{return py?await window.CPPY.run(src,B):ST.RULES[spec.rule].sig(B,spec.p);}
        finally{task.running=false;}
      },bars,{signal:task.controller.signal});
      unchanged();
      status.textContent=(result.passed?'No differences detected':'Look-ahead or unstable signals detected')+' · '+bars.length+' training candles · '+result.compared+' comparisons · '+result.mismatches+' prefix differences · '+result.nondeterministic+' repeat differences. '+result.limitation+(result.findings.length?' First mismatch at candle '+(result.findings[0].index+1)+'.':'');
    }catch(e){status.textContent=e.message;}
    finally{prefixTask=null;buttons.forEach(function(b,i){b.disabled=previous[i];});$('#prefixCancel').hidden=true;}
  };

  $('#searchRules').onclick = function () { return startResearch('compare'); };
  $('#walk').onclick = function () { return startResearch('walk'); };
  // a search needs far more candles than one test, so it loads its own number and says so; the setup is not changed
  function walkVerdict(r){
    var a=r.stats;if(!r.folds.some(function(f){return f.pick;}))return 'Verdict: stopped. On the earlier candles no stop and target pair made money over 20 trades, so there was nothing to test forward. Try another rule, market or timeframe.';
    if(a.n<30)return 'Verdict: '+a.n+' unseen trades are too few to say anything. Add candles or use a rule that trades more often.';
    var eff=r.efficiency==null?'':' It kept '+Math.round(r.efficiency*100)+'% of its training average ('+sgn(r.trainMean)+'R before, '+sgn(a.mean)+'R after).';
    if(!(a.mean>0))return 'Verdict: fails. It lost money on candles it had not seen.'+eff;
    return 'Verdict: '+(a.t>=2&&r.held===r.folds.length?'holds in all '+r.folds.length+' unseen blocks, with t above 2. Worth a forward record, not yet an edge.':'positive, but not told from luck: '+r.held+' of '+r.folds.length+' unseen blocks made money and t is '+tText(a.t)+' (needs 2).')+eff;
  }
  function researchCount(){var v=$('#n').value;return v==='since2020'?'20000':String(Math.max(5000,Number(v)||5000));}
  function tText(t){return t==null?'n/a':(t<0?'−':'')+Math.abs(t).toFixed(1);}
  async function startResearch(mode) {
    stopResearch();
    if (isPy()||$('#executionEngine').value==='pine') { stopResearch('Choose a built-in rule for native research.'); return {error:'Choose a built-in rule for native research.'}; }
    if ((mode==='compare'||mode==='suite') && readForm().targetMode==='m15-extreme') { stopResearch('The comparison uses fixed-R targets. Use Walk forward for the M15 extreme.'); return; }
    var task = {key:fingerprint()}, spec = readForm();
    var completion=new Promise(function(resolve){task.done=resolve;});
    job = task; $('#walk').disabled = $('#searchRules').disabled = true; $('#stopSearch').hidden = false;
    $('#researchStatus').textContent = 'Loading '+Number(researchCount()).toLocaleString('en-GB')+' closed candles…';
    task.timer = setTimeout(function () { if (job === task) stopResearch('Timed out. Try fewer candles.'); }, 60000);
    try {
      var bars = await candles($('#mkt').value,$('#tf').value,researchCount());
      if (job !== task) return;
      var url = new URL(document.querySelector('script[src*="cp-strategy.js"]').src);
      url.searchParams.set('discovery','1');
      var worker = task.worker = new Worker(url);
      $('#researchStatus').textContent = mode==='suite'?'Running discovery and walk-forward research…':mode==='walk' ? 'Validating three forward blocks…' : 'Testing every built-in rule in three blocks…';
      worker.onerror = function () { if (job === task) stopResearch('The search worker could not run.'); };
      worker.onmessage = function (event) {
        if (job !== task) return;
        if (task.key !== fingerprint()) return stopResearch('Settings changed. Search again.');
        var r = event.data;
        if (r.error) return stopResearch(r.error);
        if(mode==='suite'){
          if(r.discovery.error||r.validation.error)return stopResearch(r.discovery.error||r.validation.error);
          stopResearch('Research complete · final reserve excluded.',r);
          var p=document.createElement('p');p.className='meta';
          p.textContent=r.discovery.rows.length+' / '+r.discovery.tried+' discovery candidates passed. Current rule walk-forward: '+r.validation.stats.n+' completed trades · '+r.validation.stats.total.toFixed(2)+' R. No candidate applied.';
          $('#candidates').appendChild(p);
          r.discovery.rows.slice(0,10).forEach(function(row){var el=document.createElement('p');el.className='meta';el.textContent=ST.RULES[row.rule].name+' · '+row.targetR+'R · '+row.n+' trades · '+row.score.toFixed(3)+'R median · t '+tText(row.t)+' (needs '+r.discovery.tCrit.toFixed(1)+')';$('#candidates').appendChild(el);});
          return;
        }
        if (mode==='walk') {
          stopResearch('Walk-forward validation · ' + r.stats.n + ' completed trades · ' + (r.stats.n ? sgn(r.stats.total)+'R net · '+sgn(r.stats.mean)+'R a trade · t '+tText(r.stats.t) : 'Insufficient evidence') + ' · Final reserve excluded.');
          var say=document.createElement('p');say.className='meta';say.setAttribute('data-walk-verdict','');say.textContent=walkVerdict(r);$('#candidates').appendChild(say);
          r.folds.forEach(function(f){
            var p=document.createElement('p'); p.className='meta';
            p.textContent=day(bars[f.start].time)+' to '+day(bars[f.end-1].time)+' · '+(f.pick ?
              f.pick.stopK+' ATR stop, '+(spec.targetMode==='m15-extreme' ? 'M15 extreme target' : f.pick.targetR+'R target')+' · '+f.validation.n+' trades · '+(f.validation.n ? f.validation.total.toFixed(2)+'R' : 'No completed trade') :
              'No positive training setup with 20 completed trades.');
            $('#candidates').appendChild(p);
          });
          return;
        }
        var tail=r.skipped.length?' Not run on this chart: '+r.skipped.map(function(k){return ST.RULES[k].name;}).join(', ')+'.':'';
        stopResearch((r.rows.length ? r.rows.length + ' of ' + r.tried + ' setups made money in all three blocks of ' + r.cut.toLocaleString('en-GB') + ' training candles. ' + (r.nClear ? r.nClear + ' also clear' + (r.nClear===1?'s':'') + ' t ' + r.tCrit.toFixed(1) + ', the bar for ' + r.tried + ' tries.' : 'None clears t ' + r.tCrit.toFixed(1) + ', the bar for ' + r.tried + ' tries, so the best may be luck.') + ' Ranked by median block average. Select one to review.' : 'None of ' + r.tried + ' setups made money in all three blocks. The reserved period was not tested.')+tail);
        r.rows.forEach(function (row) {
          var btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'btn';
          btn.textContent = ST.RULES[row.rule].name + ' · ' + row.targetR + 'R · ' + row.n + ' trades · ' + sgn(row.score) + 'R median · t ' + tText(row.t) + (row.clears ? ' · clears the bar' : '');
          btn.onclick = function () {
            if (task.key !== fingerprint()) return stopResearch('Settings changed. Search again.');
            if ($('#run').disabled || $('#optRun').disabled) return;
            S = ST.cleanSpec(Object.assign({}, spec, {rule:row.rule,p:ST.defaults(row.rule),targetR:row.targetR}));
            $('#rule').value = S.rule; $('#targetR').value = S.targetR; $('#targetMode').value = 'fixed-r';
            paramsFill(); axisChoices(); resetDraft(); last = null; LAST_OPT = null; OPT_ROWS = [];
            $('#optOut').textContent = ''; $('#out').textContent = 'Candidate loaded. Running a full test reveals the reserved period.';
            stopResearch('Candidate loaded for review.');
          };
          $('#candidates').appendChild(btn);
        });
      };
      worker.postMessage({bars:bars,spec:spec,mode:mode});
    } catch (e) { if (job === task) stopResearch(e.message); }
    return completion;
  };
  function chart(q) {
    if (!q || q.length < 2) return '';
    return '<div class="performance"><div class="readout"></div><div class="plot" role="slider" tabindex="0" aria-label="Inspect returns by date" aria-valuemin="0" aria-valuemax="'+(q.length-1)+'"></div><div class="dates"></div><small>Returns at trade exits and endpoints · Move, tap or use arrow keys</small></div>';
  }
  function bindReturns(q,bars) {
    var root=$('.performance');
    if (!root) return;
    var plot=root.querySelector('.plot'), info=root.querySelector('.readout');
    var n=q[q.length-1].x||1, lo=0, hi=0;
    q.forEach(function(p){lo=Math.min(lo,p.acc,p.bh);hi=Math.max(hi,p.acc,p.bh);});
    var pad=(hi-lo)*.08||.01;
    hi+=pad;lo-=pad;
    function x(p){return 100*p.x/n;}
    function y(v){return 100*(hi-v)/(hi-lo);}
    function pct(v){var x=v*100; return (x<0?'−':'')+Math.abs(x).toFixed(2)+'%';}
    function stamp(p){return day(bars[p.x].time);}
    var html='';
    for(var i=0;i<=4;i++){
      var v=hi-(hi-lo)*i/4;
      html+='<div class="gridrow" style="top:'+i*25+'%"><span>'+(v<0?'−':'')+Math.abs(Number((v*100).toPrecision(3)))+'%</span></div>';
    }
    html+='<svg class="eq" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">';
    html+='<line x2="100" y1="'+y(0)+'" y2="'+y(0)+'"/>';
    ['bh','acc'].forEach(function(key){
      html+='<polyline class="'+key+'" points="'+q.map(function(p){return x(p)+','+y(p[key]);}).join(' ')+'"/>';
    });
    plot.innerHTML=html+'</svg><div class="cursorLine"><b></b><b></b></div>';
    root.querySelector('.dates').innerHTML='<span>'+stamp(q[0]).slice(0,10)+'</span><span>'+stamp(q[q.length-1]).slice(0,10)+'</span>';
    var cursor=plot.querySelector('.cursorLine'), index;
    function select(k){
      index=Math.max(0,Math.min(q.length-1,k));
      var p=q[index];
      cursor.style.left=x(p)+'%';
      cursor.children[0].style.top=y(p.acc)+'%';
      cursor.children[1].style.top=y(p.bh)+'%';
      info.textContent=stamp(p)+' UTC · Account '+pct(p.acc)+' · Buy & hold '+pct(p.bh);
      plot.setAttribute('aria-valuenow',index);
      plot.setAttribute('aria-valuetext',info.textContent);
    }
    plot.onpointerdown=plot.onpointermove=function(e){
      var rect=plot.getBoundingClientRect(), target=100*(e.clientX-rect.left)/rect.width;
      var a=0,b=q.length-1;
      while(a<b){var mid=(a+b)>>1;if(x(q[mid])<target)a=mid+1;else b=mid;}
      select(a && Math.abs(x(q[a-1])-target)<Math.abs(x(q[a])-target)?a-1:a);
    };
    plot.onkeydown=function(e){
      var keys={ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index+1,ArrowDown:index-1,Home:0,End:q.length-1};
      if(typeof keys[e.key]==='number'){e.preventDefault();select(keys[e.key]);}
    };
    select(q.length-1);
  }
  // the win rate as a gauge (21 Dec 2026, the lab's look): a 270-degree track, numbers every ten, the share won as the dark arc and a knob
  function gauge(p, label) {
    var cx = 120, cy = 120, R = 92, C = 2 * Math.PI * R, sweep = 0.75, v = p == null ? 0 : Math.max(0, Math.min(1, p)), tk = '';
    for (var n = 0; n <= 100; n += 10) { var ang = (135 + n * 2.7) * Math.PI / 180; tk += '<text class="tk" x="' + (cx + 72 * Math.cos(ang)).toFixed(1) + '" y="' + (cy + 72 * Math.sin(ang) + 4).toFixed(1) + '" text-anchor="middle">' + n + '</text>'; }
    var ka = (135 + v * 270) * Math.PI / 180;
    return '<svg class="gauge" viewBox="0 0 240 230" role="img" aria-label="' + esc(label) + '">' +
      '<circle class="trk" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (C * sweep).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(135 ' + cx + ' ' + cy + ')"/>' +
      '<circle class="val" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (C * sweep * v).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(135 ' + cx + ' ' + cy + ')"/>' +
      tk + '<circle class="ctr" cx="' + cx + '" cy="' + cy + '" r="46"/>' +
      '<text class="big" x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle">' + (p == null ? '–' : Math.round(v * 100) + '%') + '</text><text class="lb" x="' + cx + '" y="' + (cy + 26) + '" text-anchor="middle">Won</text>' +
      '<circle class="knob" cx="' + (cx + R * Math.cos(ka)).toFixed(1) + '" cy="' + (cy + R * Math.sin(ka)).toFixed(1) + '" r="7" stroke-width="3"/></svg>';
  }
  var IC = { res: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19V5M4 19h16"/><path d="M7 15l3-3 3 2 5-6"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17L17 7M9 7h8v8"/></svg>',
    acc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
    side: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 4v16M17 4v16M4 8l3-4 3 4M14 16l3 4 3-4"/></svg>',
    tr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 6h14M5 12h14M5 18h9"/></svg>' };
  var head = function (icon, title, extra) { return '<h2 class="ch"><i class="chip" aria-hidden="true">' + icon + '</i>' + title + '<span class="sp"></span>' + (extra || '') + '</h2>'; };
  var executionExplorer=null;
  function replayTrade(index, unrated) {
    var t=unrated?last?.unratedTrades?.[index]:last?.trades?.[index];
    if(!t||!last?.bars)return;
    var B=last.bars,box=$('#replay'),price=function(v){return Number.isFinite(v)?String(v):'Not defined';},stamp=function(v){return Number.isFinite(v)?new Date(v*1000).toISOString().replace('T',' ').replace('.000Z',' UTC').replace('Z',' UTC'):'Not recorded';};
    if(executionExplorer)executionExplorer.select((unrated?'unrated-':'rated-')+index);
    if(!B[t.i]||!B[t.j]){box.hidden=false;box.textContent='Historical candles are unavailable for this execution.';return;}
    var initialRisk=Number.isFinite(t.stop)?Math.abs(t.entry-t.stop):null,plannedR=initialRisk>0&&Number.isFinite(t.target)?t.dir*(t.target-t.entry)/initialRisk:null;
    var field=function(label,value){return '<div class="trade-field"><span>'+esc(label)+'</span><strong>'+esc(String(value))+'</strong></div>';};
    box.hidden=false;
    box.innerHTML='<div class="trade-replay-head"><div><span class="meta">'+(unrated?'UNRATED EXECUTION #':'TRADE #')+(index+1)+' · '+esc(last.market)+' · '+esc(last.frame)+'</span><h2>'+(t.dir>0?'Long':'Short')+' execution review</h2></div><strong class="'+(t.R>0?'up':t.R<0?'dn':'')+'">'+(unrated?'No R rating':sgn(t.R,3)+' R')+'</strong></div><div class="trade-replay-select"><button class="btn small" id="previousExecution" type="button">Previous execution</button><button class="btn small" id="nextExecution" type="button">Next execution</button><button class="btn small" id="closeExecution" type="button">Close execution review</button></div><p id="tradeWhy" class="meta"></p><div class="trade-field-grid">'+field('Entry fill',price(t.entry))+field('Initial stop loss',price(t.stop))+field('Take profit',price(t.target))+field('Final take profit',price(t.finalTarget??t.target))+field('Actual exit',price(t.exit))+field('Final active stop',price(t.finalStop??t.stop))+field('Planned reward / risk',Number.isFinite(plannedR)?plannedR.toFixed(3)+' R':'Not defined')+field('Entry timestamp',stamp(t.t0))+field('Exit timestamp',stamp(t.t1))+field('Candles held',t.j-t.i+1)+field('Exit reason',t.why)+field('Gross return',Number.isFinite(t.gross)?sgn(t.gross,3)+' R':'Not recorded')+field('Net costs',Number.isFinite(t.costR)?fx(t.costR,3)+' R':'Not recorded')+field('P/L (account currency)',price(t.money))+field('Position units',price(t.qty??t.units))+'</div><p class="meta">Simulation fills, not broker executions. '+(last.tickSource?'Fill timestamps refer to the recorded quotes. The chart below aggregates them into candles.':'Candle-mode timestamps identify the recorded bar, not an exact intrabar fill time.')+(!last.tickSource&&last.companionRun?.engine!=='pine'?' If both stop and target are touched, the native candle engine assumes stop first.':'')+'</p><div id="candles"></div><div class="trade-replay-controls"><button class="btn small" id="entryBar" type="button">Entry candle</button><button class="btn small" id="backBar" type="button">Previous</button><button class="btn small" id="nextBar" type="button">Next candle</button><button class="btn small" id="exitBar" type="button">Exit candle</button></div><label class="fl"><span id="barLabel"></span><input id="cursor" type="range" min="'+t.i+'" max="'+t.j+'" value="'+t.i+'"></label><div class="trade-field-grid" id="tradeOHLC"></div><p id="replayStats" role="status" class="meta"></p>';
    $('#tradeWhy').textContent=t.read||'Signal from the selected entry rule.';
    var slider=$('#cursor');
    function draw(){
      var end=+slider.value,start=Math.max(0,Math.min(t.i-12,end-47)),visible=B.slice(start,end+1);
      if(visible.length>160){start=end-159;visible=B.slice(start,end+1);}
      var levels=[['Entry',t.entry,'#a5c9ff'],['SL',t.stop,'#ff687a'],['TP',t.target,'#4fd3a3']].filter(x=>Number.isFinite(x[1]));
      if(end===t.j&&Number.isFinite(t.exit))levels.push(['Exit',t.exit,'#f6d38d']);
      if(end===t.j&&Number.isFinite(t.finalStop)&&t.finalStop!==t.stop)levels.push(['Final SL',t.finalStop,'#f5a4c7']);
      var prices=visible.flatMap(b=>[b.low,b.high]).concat(levels.map(x=>x[1])),lo=Math.min(...prices),hi=Math.max(...prices),pad=(hi-lo)*.08||.01;lo-=pad;hi+=pad;
      var W=760,H=300,plot=540,dx=plot/visible.length,X=k=>(k-start+.5)*dx,Y=p=>18+254*(hi-p)/(hi-lo);
      var svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="Trade candles with entry, stop loss, take profit and exit"><rect width="100%" height="100%" fill="#14161a" rx="10"/>';
      for(var q=0;q<5;q++){var v=hi-(hi-lo)*q/4;svg+='<path stroke="#30343c" stroke-dasharray="3 5" d="M0 '+Y(v)+'H'+plot+'"/><text x="'+(plot+8)+'" y="'+(Y(v)+3)+'" font-size="10" fill="#777f8c">'+v.toPrecision(6)+'</text>';}
      if(t.i>=start&&t.i<=end)svg+='<rect data-entry-candle="true" x="'+(X(t.i)-dx/2)+'" y="8" width="'+dx+'" height="270" fill="#6ca7fa" opacity=".17"/>';
      if(t.j>=start&&t.j<=end)svg+='<rect data-exit-candle="true" x="'+(X(t.j)-dx/2)+'" y="8" width="'+dx+'" height="270" fill="#ffd38e" opacity=".16"/>';
      visible.forEach(function(b,k){var x=X(start+k),color=b.close>=b.open?'#38bba4':'#e65c6e';svg+='<path stroke="'+color+'" d="M'+x+' '+Y(b.high)+'V'+Y(b.low)+'"/><rect x="'+(x-dx*.31)+'" width="'+(dx*.62)+'" y="'+Y(Math.max(b.open,b.close))+'" height="'+Math.max(1,Math.abs(Y(b.open)-Y(b.close)))+'" fill="'+color+'"/>';});
      var labels=levels.map(l=>({name:l[0],value:l[1],color:l[2],y:Y(l[1])})).sort((a,b)=>a.y-b.y);
      var prev=0;labels.forEach(function(l){l.ly=Math.max(l.y,prev+17);prev=l.ly;});var shift=Math.max(0,prev-286);labels.forEach(function(l){var y=l.y,ly=l.ly-shift;svg+='<path data-trade-level="'+esc(l.name)+'" stroke="'+l.color+'" stroke-dasharray="5 4" d="M0 '+y+'H'+plot+'L'+(plot+10)+' '+ly+'"/><rect x="'+(plot+12)+'" y="'+(ly-10)+'" width="200" height="17" rx="3" fill="#20242c"/><text x="'+(plot+17)+'" y="'+(ly+2)+'" font-size="10" fill="'+l.color+'">'+esc(l.name+' '+price(l.value))+'</text>';});
      if(t.i>=start&&t.i<=end)svg+='<circle cx="'+X(t.i)+'" cy="'+Y(t.entry)+'" r="5" fill="#a5c9ff" stroke="#101218" stroke-width="2"/>';
      if(t.j>=start&&t.j<=end)svg+='<circle cx="'+X(t.j)+'" cy="'+Y(t.exit)+'" r="5" fill="#f6d38d" stroke="#101218" stroke-width="2"/>';
      $('#candles').innerHTML=svg+'</svg>';
      var bar=B[end];$('#barLabel').textContent=stamp(bar.time)+' · Candle '+(end-t.i+1)+' / '+(t.j-t.i+1);
      $('#tradeOHLC').innerHTML=field('Open',price(bar.open))+field('High',price(bar.high))+field('Low',price(bar.low))+field('Close',price(bar.close));
      $('#backBar').disabled=end===t.i;$('#nextBar').disabled=end===t.j;
      $('#replayStats').textContent=end===t.j?'Exit recorded: '+price(t.exit)+' · '+t.why+(unrated?' · No R rating':' · Net '+sgn(t.R,3)+' R'):'Replay through selected closed candle. Initial SL and TP shown.';
    }
    slider.oninput=draw;$('#entryBar').onclick=function(){slider.value=t.i;draw();};$('#backBar').onclick=function(){slider.value=+slider.value-1;draw();};$('#nextBar').onclick=function(){slider.value=+slider.value+1;draw();};$('#exitBar').onclick=function(){slider.value=t.j;draw();};draw();
    if(executionExplorer)executionExplorer.bindReplay();
    box.scrollIntoView({block:'nearest'});
  }
  function suggestChange() {
    if (!last || last.spec.rule==='signals') return;
    var s=last.spec, a=last.inSample;
    var text='Propose a single parameter change to this '+s.rule+' rule. Preserve the rule, direction and risk. No performance claims. '+
      JSON.stringify({rule:s.rule,p:s.p,side:s.side,riskPct:s.riskPct,stopK:s.stopK,targetR:s.targetR,maxBars:s.maxBars,
      training:{completed:a.n,averageR:a.mean,drawdownR:a.maxDD}});
    resetDraft(); $('#ideaPanel').open=true; $('#idea').value=text;
    $('#preview').textContent='Review the training summary above. Generate draft shares only this text. Compare the proposed settings before applying.';
    $('#idea').focus();
  }
  function floating(result,cfg){
    ST.challenge({spec:result.spec,trades:[]},cfg);
    if(cfg.ticks&&!result.quoteGroups)throw Error('Run a broker or CSV tick test first.');
    var start=result.spec.startBal, bal=start, peak=start, opening=start, date='', maxDay=0, draw=0, active=new Set();
    var fmt=new Intl.DateTimeFormat('en-GB',{timeZone:cfg.zone,day:'2-digit',month:'2-digit',year:'numeric'});
    function summary(status,at,equity){return {status:status,at:at,balance:bal,equity:equity,maxDay:maxDay,draw:draw,days:active.size};}
    function check(time,value){
      var d=fmt.format(new Date(time*1000));
      if(d!==date){date=d;opening=bal;}
      peak=Math.max(peak,value);
      var daily=100*(opening-value)/start,total=100*((cfg.trailing?peak:start)-value)/start;
      maxDay=Math.max(maxDay,daily);draw=Math.max(draw,total);
      if(daily>=cfg.daily||total>=cfg.overall)return summary(daily>=cfg.daily?'Daily equity limit reached':'Overall equity limit reached',(cfg.ticks?new Date(time*1000).toISOString():day(time)+' UTC'),value);
    }
    for(var t of result.trades){
      if(t.partial||!Number.isFinite(t.money)||!Number.isFinite(t.costR)||!(Math.abs(t.entry-t.stop)>0))throw Error('Use full exits with a defined initial stop for floating equity.');
      active.add(fmt.format(new Date(t.t0*1000)));
      var unit=bal*result.spec.riskPct/100, risk=Math.abs(t.entry-t.stop);
      for(var k=t.i;k<=t.j;k++){
        var bar=result.bars[k],end=k===t.j, value;
        if(cfg.ticks){
          var group=result.quoteGroups[k];
          if(!group||!group.length)throw Error('Missing quotes.');
          for(var q of group){
            if(q.time<t.t0)continue;
            if(q.time>t.t1)break;
            var held=Math.floor(q.time/86400)-Math.floor(t.t0/86400);
            var accrued=(t.dir>0?result.spec.swapLong:result.spec.swapShort)/36500*held*t.entry/risk;
            var mark=bal+unit*(t.dir*((t.dir>0?q.bid:q.ask)-t.entry)/risk-t.costR+t.finR-accrued);
            if(!Number.isFinite(mark))throw Error('Missing quote or costs.');
            var hit=check(q.time,mark);
            if(hit)return hit;
            if(end&&q.time===t.t1&&['stop','target','stopout'].includes(t.why)&&(t.dir>0?q.bid:q.ask)===t.exit)break;
          }
          if(!end)continue;
        }
        if(end)value=bal+t.money;
        else {
          var nights=Math.floor(bar.time/86400)-Math.floor(t.t0/86400);
          var swap=(t.dir>0?result.spec.swapLong:result.spec.swapShort)/36500*nights*t.entry/risk;
          value=bal+unit*(t.dir*(bar.close-t.entry)/risk-t.costR+t.finR-swap);
        }
        if(!Number.isFinite(value))throw Error('Missing position size or cost information.');
        var breach=check(end?t.t1:bar.time,value);
        if(breach)return breach;
        if(end&&t.why==='end')return summary('Open at data end',null,value);
        if(end)bal=value;
      }
      if(bal>=start*(1+cfg.target/100)&&active.size>=cfg.days)return summary('Target reached on closed trades',day(t.t1)+' UTC',bal);
    }
    return summary('Target pending',null,bal);
  }
  $('#challenge').onclick=function(){
    var out=$('#challengeStatus');
    if(!last){out.textContent='Run a test first.';return;}
    try {
      var a=($('#monitorMode').value!=='closed'?floating:ST.challenge)(last,{ticks:$('#monitorMode').value==='ticks',daily:+$('#dailyCap').value,overall:+$('#totalCap').value,target:+$('#goalPct').value,days:+$('#minDays').value,zone:$('#zone').value,trailing:$('#floorType').value==='trail'});
      var state=document.createElement('header'), title=document.createElement('strong');
      state.className='challenge-result-head';
      state.dataset.state=/^Target reached/.test(a.status)?'hit':/loss limit reached/i.test(a.status)?'limit':'neutral';
      title.textContent=a.status;state.append(title);
      if(a.at){var at=document.createElement('span');at.textContent=a.at;state.append(at);}
      var entries=[['Trading days',String(a.days)+' active days'],['Balance',mon(a.balance)],['Worst daily loss',fx(a.maxDay)+'%'],['Worst overall loss',fx(a.draw)+'%']];
      if(a.equity!=null)entries.splice(2,0,['Equity',mon(a.equity)]);
      var stats=document.createElement('dl');stats.className='challenge-stats';
      entries.forEach(function(entry){
        var cell=document.createElement('div'), label=document.createElement('dt'), value=document.createElement('dd');
        label.textContent=entry[0];value.textContent=entry[1];cell.append(label,value);stats.append(cell);
      });
      out.replaceChildren(state,stats);
    }catch(e){out.textContent=e.message;}
  };
  $('#limits').addEventListener('input',function(){ $('#challengeStatus').textContent=''; });
  // Quant analytics (17 Dec 2026): figures a strategy-tester screen carries, all computed from the run's own trades and account curve.
  function quantHtml(r){
    var A=r.account, a=r.stats, T=r.trades, B=r.bars; if(!A||!T.length)return '';
    var sec=(ST.TF_SEC&&ST.TF_SEC[r.frame])||3600, R=T.map(function(t){return t.R;}), d10=function(t){return day(t).slice(0,10);};
    var sum=function(v){return v.reduce(function(p,c){return p+c;},0);}, avg=function(v){return v.length?sum(v)/v.length:null;};
    var wins=R.filter(function(x){return x>0;}), loss=R.filter(function(x){return x<=0;}), aw=avg(wins), al=avg(loss), payoff=aw!=null&&al?aw/Math.abs(al):null;
    var cw=0,cl=0,mw=0,ml=0; R.forEach(function(x){if(x>0){cw++;cl=0;}else{cl++;cw=0;} mw=Math.max(mw,cw); ml=Math.max(ml,cl);});
    var inMkt=new Uint8Array(B.length); T.forEach(function(t){for(var k=t.i;k<=t.j&&k<B.length;k++)inMkt[k]=1;});
    var expo=sum([].slice.call(inMkt))/B.length, hold=avg(T.map(function(t){return t.j-t.i;}));
    var dur=function(sc){return sc<5400?Math.round(sc/60)+' min':sc<172800?(sc/3600).toFixed(1)+' h':(sc/86400).toFixed(1)+' d';};
    var curve=A.curve, DR=ST.dayReturns(B,curve), rets=DR.rets, yr=DR.year;
    var m=avg(rets)||0, sd=rets.length>1?Math.sqrt(sum(rets.map(function(c){return (c-m)*(c-m);}))/(rets.length-1)):0, dn=Math.sqrt(sum(rets.map(function(c){return c<0?c*c:0;}))/(rets.length||1));
    var ok=rets.length>=10, sharpe=ok&&sd>0?m/sd*Math.sqrt(yr):null, sortino=ok&&dn>0?m/dn*Math.sqrt(yr):null, vol=ok?sd*Math.sqrt(yr)*100:null;
    var yrs=(r.t1-r.t0)/(365.25*86400), ann=yrs>=0.25?Math.pow(1+A.ret,1/yrs)-1:null, calmar=ann!=null&&A.maxDD>0?ann/A.maxDD:null;
    var pc=function(v,dd){return v==null||!isFinite(v)?'–':sgn(v*100,dd==null?1:dd)+'%';}, cls=function(v){return v>0?'up':v<0?'dn':'';};
    var row=function(l,v,c,t){return '<div class="qr"><span>'+l+'</span><b class="'+(c||'')+'"'+(t?' title="'+esc(t)+'"':'')+'>'+v+'</b></div>';};
    var grp=function(t,rows){return '<div class="qg"><h3>'+t+'</h3>'+rows.join('')+'</div>';};
    var stats='<section class="card" id="stats" aria-label="Performance statistics">'+head(IC.acc,'Performance statistics','<span class="meta">'+r.n.toLocaleString('en-GB')+' candles · '+rets.length+' days</span>')+'<div class="qgrid">'+
      grp('Returns',[row('Total return',pc(A.ret),cls(A.ret)),row('Buy and hold',pc(A.bh),cls(A.bh)),row('Vs buy and hold',pc(A.ret-A.bh)+' pts',cls(A.ret-A.bh)),row('Annualised (est.)',pc(ann),cls(ann),ann==null?'Needs at least three months of candles':''),row('Sharpe ratio',fx(sharpe,2),'',ok?'Daily account returns, '+yr+' days a year':'Needs at least ten days'),row('Sortino ratio',fx(sortino,2),'',ok?'Downside deviation only':'Needs at least ten days')])+
      grp('Risk',[row('Worst fall (account)',A.maxDD?'−'+(A.maxDD*100).toFixed(1)+'%':'0.0%','dn'),row('Worst fall (R)',fx(a.maxDD,1)+' R','dn'),row('Calmar ratio',fx(calmar,2),'',calmar==null?'Needs three months and a fall':''),row('Volatility (a year)',vol==null?'–':vol.toFixed(1)+'%'),row('Worst trade',sgn(Math.min.apply(null,R),2)+' R','dn'),row('Losing streak',String(ml))])+
      grp('Trades',[row('Trades',String(a.n)),row('Win rate',a.winRate==null?'–':Math.round(a.winRate*100)+'%'),row('Profit factor',fx(a.pf,2)),row('Expectancy',sgn(a.mean,2)+' R',cls(a.mean)),row('Avg win / loss',sgn(aw,2)+' / '+sgn(al,2)),row('Payoff ratio',fx(payoff,2)),row('Best trade',sgn(Math.max.apply(null,R),2)+' R','up'),row('Avg hold',hold==null?'–':dur(hold*sec),'',hold==null?'':fx(hold,1)+' candles'),row('In the market',(expo*100).toFixed(0)+'%')])+
      '</div><details class="qdef"><summary>What these figures mean</summary><dl><dt>R</dt><dd>One unit of risk: the distance from entry to the stop. +2 R is a win twice the risk.</dd><dt>Expectancy</dt><dd>The average result of a trade in R, after costs.</dd><dt>Profit factor</dt><dd>Gross profit divided by gross loss. Above 1 means the winners outweigh the losers; it says nothing about luck.</dd><dt>t</dt><dd>How far the average trade sits from zero in standard errors. About 2 or more is weak evidence, and fewer than 30 trades says little.</dd><dt>Sharpe and Sortino</dt><dd>Average daily return over its swings (Sortino counts only the down days), scaled to a year with '+yr+' days. Needs ten days of candles.</dd><dt>Calmar</dt><dd>Annualised return divided by the worst fall. Needs three months of candles.</dd><dt>Payoff ratio</dt><dd>Average win divided by average loss.</dd><dt>Worst fall</dt><dd>The deepest drop of the account below its best close so far.</dd><dt>Buy and hold</dt><dd>Holding the market from the first candle to the last, for comparison. It ignores costs.</dd></dl></details></section>';
    var W=360,H=130,P=10,peak=1,pts=[],maxd=0; curve.forEach(function(c){var e=1+c.acc; if(e>peak)peak=e; var ddv=1-e/peak; if(ddv>maxd)maxd=ddv; pts.push([c.x,ddv]);});
    var X=function(x){return (x/Math.max(1,B.length-1)*(W-2*P)+P).toFixed(1);}, Y=function(v){return (P+(maxd>0?v/maxd:0)*(H-2*P-14)).toFixed(1);};
    var path='M'+X(0)+' '+Y(0); pts.forEach(function(q){path+=' H'+X(q[0])+' V'+Y(q[1]);}); path+=' H'+X(B.length-1);
    var uw='<svg class="qsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Drawdown from the account high: worst '+(maxd*100).toFixed(1)+' percent"><line x1="'+P+'" x2="'+(W-P)+'" y1="'+Y(0)+'" y2="'+Y(0)+'" stroke="#8E8E95" stroke-width=".6"/><path d="'+path+' V'+Y(0)+' Z" fill="rgba(255,90,74,.2)"/><path d="'+path+'" fill="none" stroke="#FF5A4A" stroke-width="1.5"/><text x="'+P+'" y="'+(H-3)+'" fill="#8E8E95" font-size="10">'+d10(r.t0)+'</text><text x="'+(W-P)+'" y="'+(H-3)+'" fill="#8E8E95" font-size="10" text-anchor="end">'+d10(r.t1)+'</text><text x="'+(W-P)+'" y="'+(Number(Y(maxd))-4)+'" fill="#FF5A4A" font-size="10.5" text-anchor="end">worst −'+(maxd*100).toFixed(1)+'%</text></svg>';
    var lo=Math.floor(Math.min.apply(null,R)*2)/2, hi=Math.ceil(Math.max.apply(null,R)*2)/2; if(hi<=lo)hi=lo+.5; var nb=Math.round((hi-lo)/.5), cnt=new Array(nb).fill(0); R.forEach(function(x){var b=Math.min(nb-1,Math.floor((x-lo)/.5)); cnt[b]++;});
    var mx=Math.max.apply(null,cnt), bw=(W-2*P)/nb, bars='';
    cnt.forEach(function(c,b){var h=c/mx*(H-2*P-16), x=P+b*bw, c0=lo+b*.5, col=c0+.25>=0?'#21C81D':'#FF5A4A'; bars+='<rect x="'+(x+1).toFixed(1)+'" y="'+(H-P-14-h).toFixed(1)+'" width="'+Math.max(1,bw-2).toFixed(1)+'" height="'+h.toFixed(1)+'" fill="'+col+'" opacity=".85"><title>'+sgn(c0,1)+' to '+sgn(c0+.5,1)+' R: '+c+' trade'+(c===1?'':'s')+'</title></rect>';});
    var mxp=P+((a.mean-lo)/(hi-lo))*(W-2*P);
    var hist='<svg class="qsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Results in R: '+wins.length+' wins and '+loss.length+' losses, average '+sgn(a.mean,2)+' R">'+bars+'<line x1="'+mxp.toFixed(1)+'" x2="'+mxp.toFixed(1)+'" y1="'+P+'" y2="'+(H-P-14)+'" stroke="#FCFCFC" stroke-dasharray="3 3" stroke-width="1"/><text x="'+(mxp+(mxp>W*0.6?-4:4)).toFixed(1)+'" y="'+(P+8)+'" text-anchor="'+(mxp>W*0.6?'end':'start')+'" fill="#ECECEE" font-size="10.5">mean '+sgn(a.mean,2)+' R</text><text x="'+P+'" y="'+(H-3)+'" fill="#8E8E95" font-size="10">'+sgn(lo,1)+' R</text><text x="'+(W-P)+'" y="'+(H-3)+'" fill="#8E8E95" font-size="10" text-anchor="end">'+sgn(hi,1)+' R</text></svg>';

    var why={}; T.forEach(function(t){var k=/target/i.test(t.why)?'Target':/stop/i.test(t.why)?'Stop':'Time or end'; why[k]=(why[k]||0)+1;});
    var cols={'Target':'#21C81D','Stop':'#FF5A4A','Time or end':'#8E8E95'}, tot=T.length, off=0, arcs='', leg='', C=2*Math.PI*42;
    ['Target','Stop','Time or end'].forEach(function(k){var n=why[k]||0; if(!n)return; var len=n/tot*C; arcs+='<circle cx="60" cy="60" r="42" fill="none" stroke="'+cols[k]+'" stroke-width="14" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 60 60)"><title>'+k+': '+n+'</title></circle>'; off+=len; leg+='<div class="dl-r"><i style="background:'+cols[k]+'"></i><span>'+k+'</span><b>'+n+' · '+Math.round(n/tot*100)+'%</b></div>';});
    var donut='<section class="card qd" aria-label="Exit reasons">'+head(IC.side,'How trades ended')+'<div class="qd-b"><svg viewBox="0 0 120 120" class="qd-s" role="img" aria-label="'+tot+' trades: '+Object.keys(why).map(function(k){return why[k]+' '+k.toLowerCase();}).join(', ')+'">'+arcs+'<text x="60" y="58" text-anchor="middle" font-size="20" font-weight="600" fill="#ECECEE">'+tot+'</text><text x="60" y="74" text-anchor="middle" font-size="9" fill="#8E8E95">trades</text></svg><div class="qd-l">'+leg+'</div></div></section>';
    return stats+'<div class="qrow"><section class="card" aria-label="Drawdown">'+head(IC.side,'Drawdown from the high')+uw+'<p class="meta">How far the account sat below its best close so far. Flat at the top means no fall.</p></section><section class="card" aria-label="Distribution of results">'+head(IC.tr,'Results by size (R)')+hist+'<p class="meta">Each bar counts trades in a half-R band. Green is a win, red a loss.</p></section>'+donut+'</div>';
  }
  function render(r) {
    $('#challengeStatus').textContent='';
    $('#app').dataset.deskRun='complete'; $('#deskEvidenceLink').hidden=false;
    $('#desktopReviewContext').textContent=[r.market,r.frame,r.n.toLocaleString('en-GB')+' candles','Opened run: '+(r.companionRun?.engine||'historical').toUpperCase()].join(' · ');
    $('#openPineRunResults').hidden=r.companionRun?.engine!=='pine';
    var pathRisk = ST.monte(r.trades.filter(function(t){return t.why!=='end';}).map(function(t){return t.R;}), 500, 12345);
    var a = r.stats, A = r.account, d = ST.detail(r.trades), tone = a.n < 30 ? ['', 'Too few trades to say anything'] : a.t == null || Math.abs(a.t) < 2 ? ['', 'Cannot be told from luck'] : a.t >= 2 ? ['up', 'Promising, on candles already seen'] : ['dn', 'Loses after costs'];
    var row = function (n, x) { return '<tr><th>' + n + '</th><td>' + x.n + '</td><td>' + (x.winRate == null ? '–' : Math.round(x.winRate * 100) + '%') + '</td><td class="' + (x.mean > 0 ? 'up' : x.mean < 0 ? 'dn' : '') + '">' + sgn(x.mean) + '</td><td>' + sgn(x.total, 1) + '</td><td>' + fx(x.pf) + '</td><td>' + fx(x.maxDD, 1) + '</td><td>' + tx(x.t) + '</td></tr>'; };
    var arrow = function (v) { return v > 0 ? '↑ ' : v < 0 ? '↓ ' : ''; };
    var bar = function (n, x) { var w = x.winRate == null ? 0 : Math.round(x.winRate * 100); return '<div class="bar"><div class="r"><span>' + n + '<em>' + x.n + ' trade' + (x.n === 1 ? '' : 's') + '</em></span><b class="' + (x.mean > 0 ? 'up' : x.mean < 0 ? 'dn' : '') + '">' + sgn(x.total, 1) + '<em>R</em></b></div><div class="tr" title="' + w + '% won"><i style="width:' + w + '%"></i></div></div>'; };
    if(r.unratedTrades&&r.unratedTrades.length)tone=['','R statistics cover only executions with defined initial risk'];var lead=$('#lead'); lead.className='lead '+tone[0]; lead.textContent=tone[1]+' · '+(r.executionCount??a.n)+' trade'+((r.executionCount??a.n)===1?'':'s')+' · '+r.market+' '+r.frame;
    $('#out').innerHTML =
      head(IC.res, 'Results', '<button class="ibtn" id="dlRep" type="button" title="Download the report (HTML)" aria-label="Download the report (HTML)">' + IC.dl + '</button>') +
      '<p class="meta">'+esc(r.market+' · '+r.frame+' · '+(ST.RULES[r.spec.rule] || {}).name)+' · <a href="#trades">Jump to trades</a></p>'+
      ((r.executionCount??a.n)>0?'<p class="meta"><button class="btn small" id="dlReplay" type="button">Download candle replay (HTML)</button> '+(ME?.account?.u==='owner'?'<button class="btn small" id="sendPrivateReview" type="button">Send private chart review</button> ':'')+'<span id="dlReplayStatus" role="status">Offline chart with trade markers. No script source or account balance.</span></p>':'')+
      '<p class="verdict ' + tone[0] + '">' + esc(tone[1]) + '</p><p class="meta">' + esc(r.words[0] || '') + '</p>' +
      '<div class="tf rj" role="group" aria-label="Jump within the results"><button type="button" data-go="top" aria-pressed="true">Summary</button><button type="button" data-go="acc">Equity</button><button type="button" data-go="sides">Long and short</button><button type="button" data-go="stats">Statistics</button><button type="button" data-go="validation">Validation</button><button type="button" data-go="trades">Trades</button></div>' +
      '<div class="res"><div>' + gauge(a.winRate, 'Won ' + (a.winRate == null ? 'no' : Math.round(a.winRate * 100) + '% of') + ' ' + a.n + ' trades') +
      '<div class="tiles"><div class="tile"><span>Trades</span><b>' + a.n + '<em>' + a.wins + ' won</em></b></div><div class="tile"><span>Avg a trade</span><b class="' + (a.mean > 0 ? 'up' : 'dn') + '">' + arrow(a.mean) + sgn(a.mean) + '<em>R</em></b></div>' +
      '<div class="tile"><span>Profit factor</span><b>' + fx(a.pf) + '<em>t ' + tx(a.t) + '</em></b></div><div class="tile"><span>Worst fall</span><b>' + fx(a.maxDD, 1) + '<em>R' + (A ? ' · ' + (A.maxDD * 100).toFixed(1) + '%' : '') + '</em></b></div></div>' +
      '<div class="bars">' + bar('Buys', d.sides.long) + bar('Sells', d.sides.short) + bar('All', d.sides.all) + '</div></div>' +
      '<div>' + (A ? '<div class="card">' + head(IC.acc, 'Your account against buying and holding') + '<div class="lg"><span><i></i>Your account ' + sgn(A.ret * 100, 1) + '%</span><span><i class="h"></i>Buying and holding ' + sgn(A.bh * 100, 1) + '%</span></div>' + chart(A.curve, 640, 180) + '</div>' : '') +
      '<p class="meta">' + r.n + ' candles, ' + day(r.t0) + ' to ' + day(r.t1) + ' UTC · ' + esc(ST.executionCostText(r)) + (r.unfilled ? ' · ' + r.unfilled + ' order' + (r.unfilled === 1 ? '' : 's') + ' never filled' : '') + (r.skippedMargin ? ' · ' + r.skippedMargin + ' signal' + (r.skippedMargin === 1 ? '' : 's') + ' skipped: the margin at ' + r.spec.leverage + 'x did not fit the account' : '') + (r.spec.targetMode === 'm15-extreme' ? ' · Target: original M15 engulfing high / low' : '') + (r.skippedTarget ? ' · ' + r.skippedTarget + ' skipped: M15 target already reached or invalid at entry' : '') + '</p>' +
      '<div class="card">' + head(IC.side, 'Long, short and all') + '<table><thead><tr><th>Side</th><th>Trades</th><th>Won</th><th>Avg R</th><th>Total R</th><th>PF</th><th>Worst fall R</th><th>t</th></tr></thead><tbody>' + row('Buys', d.sides.long) + row('Sells', d.sides.short) + row('All', d.sides.all) + '</tbody></table></div></div></div>' +
      quantHtml(r) + '<section class="research-validation" id="validationResults" aria-label="Training and reserved results"><h2>Training and reserved results</h2><div class="validation-grid"><div class="validation-stat"><span>Training · development</span><b>' + sgn(r.inSample.total,2) + 'R</b><small>' + r.inSample.n + ' completed trades</small></div><div class="validation-stat"><span>Reserved · evaluation</span><b>' + sgn(r.outSample.total,2) + 'R</b><small>' + r.outSample.n + ' completed trades</small></div></div><p class="meta">' + r.straddle + ' crossing the split excluded from both. Repeated inspection makes this exploratory.</p></section>' +
      (pathRisk ? '<p class="meta">Drawdown across 500 shuffled sequences · median '+fx(pathRisk.ddMid)+'R · 95th percentile '+fx(pathRisk.ddBad)+'R. Same completed trades in different orders.</p>' : '') +
      (r.spec.rule==='signals' || r.spec.targetMode==='m15-extreme' ? '' : '<button type="button" class="btn" id="improve">Prepare AI improvement</button>') +
      executionEvidence(r) + executionExplorerHtml(r) +
      (r.unratedTrades?.length?'<section class="card" aria-label="Executions without initial risk"><h2>Executions without initial risk ('+r.unratedTrades.length+')</h2><button class="btn small" type="button" id="dlAllPineFills">Download all closed fills (CSV)</button><p class="meta">Choose “No R rating” in the execution list to replay these fills. Monetary P/L is shown only when supported by the simulation.</p></section>':'')+
      (r.terminal?'<section class="card" id="pineTerminalLedger" aria-label="End-of-run position"><h2>End-of-run position</h2><p class="meta">'+r.terminal.openTrades.length+' open lot'+(r.terminal.openTrades.length===1?'':'s')+' · Net position '+esc(String(r.terminal.positionSize))+' · Last mark '+esc(String(r.terminal.markPrice))+'</p>'+(r.terminal.hasPointValue?'<p>Realized P/L '+fx(r.terminal.closedNetProfit,2)+' · Unrealized P/L '+fx(r.terminal.openProfit,2)+' · Marked equity '+fx(r.terminal.equity,2)+'</p>':'<p class="meta">Enter verified point value to report monetary P/L and marked equity.</p>')+'<p class="meta">Open lots are not counted as closed trades. The historical account curve uses closed trades only.</p></section>':'')+
      '<details style="margin-top:14px"><summary>What the numbers can and cannot say</summary><ul class="words">' + r.words.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></details>';
  }
  function pineRunSpec(settings){
    return ST.cleanSpec(Object.assign({},settings,{rule:'signals',p:{},targetMode:'fixed-r',spreadPts:0,swapLong:0,swapShort:0}));
  }
  function pineEngineOptions(spec,mode,baseSec,external){
    if(mode.reference===true&&!mode.scriptFirst)throw Error('Reference rules require Script first.');
    if(mode.librarySources?.__invalidDependencyJSON)throw Error('Pine library dependencies must be valid JSON mapping exact versions to source strings.');
    return {atrN:spec.atrN,stopK:spec.stopK,maxBars:0,baseSec:baseSec,scriptFirst:mode.scriptFirst,preserveOpenPositions:mode.reference===true,versionedMarginDefaults:mode.reference===true,executionModel:mode.executionModel,pointValue:mode.pointValue,mintick:mode.mintick,quantityStep:mode.quantityStep,magnifierSec:mode.magnifierSec,magnifierBars:external&&external['self:'+mode.magnifierSec],librarySources:mode.librarySources};
  }
  async function historicalPineWorker(source,bars,settings,baseSec,external,mode,signal){
    const client=window.AstraeaPineRun,url=$('#pineRunWorkerAsset')?.dataset.workerSrc;
    if(!client||!url)throw Error('Pine worker unavailable. Reload the page and try again.');
    if(!source.trim())throw Error('Enter Pine source first.');
    if(bars.length<60||bars.length>5000)throw Error('Use 60–5,000 candles.');
    const spec=pineRunSpec(settings),options=pineEngineOptions(spec,mode,baseSec,external);
    const data=await client.run({source,bars,baseSec,external,open:true,timeframeInputs:mode.timeframeInputs,options:{...options,market:$('#mkt').value}},{url,signal});
    if(!data||!Array.isArray(data.plots))throw Error('Pine worker returned an invalid run.');
    return {spec,data};
  }
  function pineBacktest(source,bars,settings,parser,baseSec,external,execution){
    if(!parser)throw Error('Pine engine unavailable. Reload the page.');
    if(!source.trim())throw Error('Enter Pine source first.');if(source.length>1000000)throw Error('Local execution supports up to 1,000,000 characters. Your editor text is unchanged.');
    if(bars.length<60||bars.length>5000)throw Error('Use 60–5,000 candles.');
    var spec=pineRunSpec(settings);
    var mode=execution||{...pineExecutionOptions(),timeframeInputs:undefined};
    var prepared=window.AstraeaHTF.prepare(source,bars,parser,baseSec,external,mode.timeframeInputs), options=pineEngineOptions(spec,mode,baseSec,external);var data;
    try{data=parser.run('pine',prepared.source,prepared.bars,{...options,externalSeries:prepared.externalSeries});
    }catch(error){
      // A prepared HTF expression or linked library can use a different
      // source location. Only publish a jump guaranteed to address this text.
      if(error.script&&Number.isSafeInteger(error.line)&&prepared.source===source&&!/^\s*import\s/m.test(source))error.pineEditorLine=error.line;
      throw error;
    }
    return pineResult(data,bars,spec);
  }
  function pineResult(data,bars,spec){
    if(!data.strategy)return {data:data};
    var r=ST.fromScript(bars,spec,data);
    if(data.strategy.terminal)r.terminal={...data.strategy.terminal,hasPointValue:data.strategy.pointValue>0};
    if(r.error)throw Error(r.error);
    var bal=spec.startBal;
    r.trades.forEach(function(t){
      t.finR=0;t.costR=t.gross-t.R;if(!r.scriptFirst){t.money=bal*spec.riskPct/100*t.R;bal+=t.money;}
    });
    return {data:data,result:r};
  }
  // the script as it looks on a chart: candles (an overlay), its lines, levels, colours and drawings, on the last 220 candles
  function pineChart(data,host,bars){
    var P=window.CPPineDraw;if(!P||!bars||!bars.length)return;
    var rows=P.rowsOf(data,bars),lines=(data.plots||[]).filter(function(p){return !p.hidden;}),wrap=document.createElement('figure');
    if(!rows.length&&!lines.length&&!(data.hlines||[]).length)return;
    wrap.className='pineChart';wrap.innerHTML='<canvas role="img"></canvas><figcaption class="meta"></figcaption>';host.append(wrap);
    var cv=wrap.firstChild,ctx=cv.getContext('2d'),w=Math.max(280,wrap.clientWidth||600),h=w<520?300:380,dpr=Math.min(3,window.devicePixelRatio||1),css=getComputedStyle(host);
    cv.width=w*dpr;cv.height=h*dpr;cv.style.cssText='width:100%;height:'+h+'px;display:block';ctx.scale(dpr,dpr);
    var to=bars.length,from=Math.max(0,to-(w<520?110:220)),pad=58,room=4,step=(w-pad)/(to-from+room),low=Infinity,high=-Infinity;
    function see(v){if(Number.isFinite(v)){low=Math.min(low,v);high=Math.max(high,v);}}
    for(var i=from;i<to;i++){if(data.overlay){see(bars[i].low);see(bars[i].high);}lines.forEach(function(p){if(!data.overlay||Math.abs(p.v[i]/bars[i].close-1)<.2)see(p.v[i]);});}
    if(!data.overlay){(data.hlines||[]).forEach(function(l){see(l.price);});var span=P.prices(rows);if(span&&!lines.length){see(span.minValue);see(span.maxValue);}}
    if(!(high>low)){if(!Number.isFinite(low))return wrap.remove();high=low+Math.abs(low||1)*.01;low-=Math.abs(low||1)*.01;}
    var gap=(high-low)*.06;low-=gap;high+=gap;
    var axis={logicalToCoordinate:function(k){return (k-from+.5)*step;}},series={priceToCoordinate:function(v){return h-(v-low)/(high-low)*h;}},y=series.priceToCoordinate,x=axis.logicalToCoordinate,ink=css.color||'#d1d4dc';
    ctx.font='11px system-ui,sans-serif';ctx.textBaseline='middle';
    for(var g=1;g<6;g++){var gy=h*g/6,val=high-(high-low)*g/6;ctx.globalAlpha=.12;ctx.fillStyle=ink;ctx.fillRect(0,gy,w-pad,1);ctx.globalAlpha=.75;ctx.fillText(val.toPrecision(6).replace(/\.?0+$/,''),w-pad+6,gy);}
    ctx.globalAlpha=1;P.paint(ctx,w-pad,h,rows,bars,axis,series,'under');
    ctx.save();ctx.beginPath();ctx.rect(0,0,w-pad,h);ctx.clip();
    if(data.overlay)for(i=from;i<to;i++){var b=bars[i],up=b.close>=b.open,cx=x(i),bw=Math.max(1,step*.64);ctx.fillStyle=up?'#26a69a':'#ef5350';ctx.fillRect(cx-.5,y(b.high),1,Math.max(1,y(b.low)-y(b.high)));ctx.fillRect(cx-bw/2,Math.min(y(b.open),y(b.close)),bw,Math.max(1,Math.abs(y(b.open)-y(b.close))));}
    (data.hlines||[]).forEach(function(l){ctx.strokeStyle=l.color||ink;ctx.globalAlpha=.7;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(0,y(l.price));ctx.lineTo(w,y(l.price));ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;});
    lines.forEach(function(p,n){
      var fall=['#2962ff','#ff9800','#26a69a','#ab47bc','#ef5350','#00bcd4'][n%6],base=y(Math.max(low,Math.min(high,0)));ctx.lineWidth=Math.min(4,p.w||1.5);
      for(var i=from;i<to;i++){var v=p.v[i];if(!Number.isFinite(v))continue;var col=(p.cols&&p.cols[i])||p.color||fall;ctx.strokeStyle=ctx.fillStyle=col;
        if(p.hist)ctx.fillRect(x(i)-step*.32,Math.min(y(v),base),Math.max(1,step*.64),Math.max(1,Math.abs(y(v)-base)));
        else if(p.dots){ctx.beginPath();ctx.arc(x(i),y(v),Math.max(2,Math.min(4,step*.4)),0,7);ctx.fill();}
        else if(i>from&&Number.isFinite(p.v[i-1])){ctx.beginPath();ctx.moveTo(x(i-1),y(p.v[i-1]));ctx.lineTo(x(i),y(v));ctx.stroke();}}});
    ctx.restore();P.paint(ctx,w-pad,h,rows,bars,axis,series,'over');
    var words=(data.name||'Script')+' · last '+(to-from)+' candles'+(lines.length?' · '+lines.length+(lines.length===1?' line':' lines'):'')+(data.drawings&&data.drawings.length?' · '+data.drawings.length+' drawings':'')+(data.tables&&data.tables.length?' · '+data.tables.length+(data.tables.length===1?' table':' tables'):'');
    cv.setAttribute('aria-label',words);wrap.lastChild.textContent=words;
    (data.tables||[]).forEach(function(t){var cells=Object.entries(t.cells);if(!cells.length)return;var table=document.createElement('table');table.className='pineTable';var R=Math.min(200,1+Math.max(...cells.map(function(c){return +c[0].split(',')[1];}))),C=Math.min(50,1+Math.max(...cells.map(function(c){return +c[0].split(',')[0];})));
      for(var r=0;r<R;r++){var tr=table.insertRow();for(var c=0;c<C;c++){var td=tr.insertCell(),q=t.cells[c+','+r];if(q){td.textContent=q.text;}}}
      var box=document.createElement('details'),head=document.createElement('summary');head.textContent='Table · '+R+' × '+C;box.append(head,table);wrap.append(box);});
    if(data.logs&&data.logs.length){var log=document.createElement('details'),sum=document.createElement('summary');sum.textContent='Pine logs · '+data.logs.length;log.append(sum);data.logs.slice(-60).forEach(function(q){var p=document.createElement('p');p.className='meta';p.textContent='Bar '+q.bar+' · '+q.level+' · '+q.text;log.append(p);});wrap.append(log);}
  }
  function pinePlots(data,host,bars){
    var values0=!bars;
    host=host||$('#pinePlots');host.replaceChildren();
    if(!values0)pineChart(data,host,bars);
    (data.plots||[]).filter(function(p){return !p.hidden;}).slice(0,12).forEach(function(p,i){
      var values=p.v.slice(-180),valid=values.filter(Number.isFinite);
      if(!valid.length)return;
      var low=Math.min(...valid),high=Math.max(...valid),path='',drawing=false;
      values.forEach(function(v,k){
        if(!Number.isFinite(v)){drawing=false;return;}
        path+=(drawing?'L':'M')+(k*600/Math.max(1,values.length-1))+' '+(high===low?40:75-70*(v-low)/(high-low));
        drawing=true;
      });
      var title=document.createElement('div'),panel=document.createElement('div');
      title.textContent=(p.title||'Plot '+(i+1))+' · Last valid '+valid[valid.length-1].toPrecision(6)+' · Range '+low.toPrecision(5)+' – '+high.toPrecision(5);
      panel.innerHTML='<svg aria-hidden="true" width="100%" viewBox="0 0 600 80"><path d="'+path+'" stroke="'+(i%2?'#FCFCFC':'#EC4E1C')+'" stroke-width="2" fill="none"/></svg>';
      host.append(title,panel);
    });
    if(data.drawings&&data.drawings.length){
      var details=document.createElement('details'),heading=document.createElement('summary');heading.textContent='Pine drawings · '+data.drawings.length+' active objects';details.append(heading);
      var objects=data.drawings.filter(d=>d.xloc==='xloc.bar_index'&&d.yloc!=='yloc.abovebar'&&d.yloc!=='yloc.belowbar'),xs=[],ys=[];
      objects.forEach(d=>{(d.drawing==='line'?[d.x1,d.x2]:d.drawing==='box'?[d.left,d.right]:[d.x]).filter(Number.isFinite).forEach(v=>xs.push(v));(d.drawing==='line'?[d.y1,d.y2]:d.drawing==='box'?[d.top,d.bottom]:[d.y]).filter(Number.isFinite).forEach(v=>ys.push(v));});
      if(xs.length&&ys.length){var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 600 200');svg.setAttribute('width','100%');svg.setAttribute('aria-label','Pine drawing coordinate preview');
        var xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys),px=v=>10+580*(v-xmin)/(xmax-xmin||1),py=v=>190-180*(v-ymin)/(ymax-ymin||1);
        function addShape(tag,attrs,text){var el=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.keys(attrs).forEach(k=>el.setAttribute(k,String(attrs[k])));if(text!==undefined)el.textContent=text;svg.append(el);}
        objects.forEach(d=>{if(d.drawing==='line'&&[d.x1,d.x2,d.y1,d.y2].every(Number.isFinite))addShape('line',{x1:px(d.x1),x2:px(d.x2),y1:py(d.y1),y2:py(d.y2),stroke:d.color||'#ffffff','stroke-width':d.width||1});if(d.drawing==='box'&&[d.left,d.right,d.top,d.bottom].every(Number.isFinite))addShape('rect',{x:Math.min(px(d.left),px(d.right)),y:Math.min(py(d.top),py(d.bottom)),width:Math.abs(px(d.right)-px(d.left)),height:Math.abs(py(d.top)-py(d.bottom)),stroke:d.color||'#ffffff',fill:d.bgcolor||'none','fill-opacity':0.2});if(d.drawing==='label'&&[d.x,d.y].every(Number.isFinite))addShape('text',{x:px(d.x),y:py(d.y),fill:d.textcolor||'#ffffff','font-size':11},d.text||'');});details.append(svg);
      }
      data.drawings.slice(-30).forEach(d=>{var row=document.createElement('p');row.className='meta';row.textContent=d.drawing+' · '+d.xloc+(d.text?' · '+d.text:'');details.append(row);});host.append(details);
    }
    if(data.historicalAlerts&&data.historicalAlerts.length){
      var box=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='Historical alert replay · '+data.historicalAlerts.length+' events (no live delivery)';
      box.append(summary);
      data.historicalAlerts.slice(-100).forEach(function(event){var row=document.createElement('p');row.className='meta';row.textContent='Bar '+event.bar+' · '+(event.title?event.title+' · ':'')+event.message;box.append(row);});
      host.append(box);
    }
  }
  var pineText=$('#pineSource'),pineInfo=$('#pineInfo'),openedPineVersion=null;
  // Editing and export do not share the account storage or execution budgets.
  var PINE_LIBRARY_BYTES=96*1024,PINE_EXECUTION_LIMIT=1000000;
  function pineLibrarySizeError(source){
    var oversized=source.length>PINE_LIBRARY_BYTES||new TextEncoder().encode(JSON.stringify({source:source})).byteLength>PINE_LIBRARY_BYTES;
    return oversized?'This source exceeds the account library limit of 96 KiB after JSON encoding. It is still in the editor. Use Download .pine to keep it.':'';
  }
  var pineTimeframeOverrides=Object.create(null),pineTimeframeSpecs=new Map();
  function paintPineTimeframeInputs(restored){
    var fields=$('#pineTimeframeFields'),specs,previous=pineTimeframeSpecs,choices=restored===undefined?pineTimeframeOverrides:restored;
    pineTimeframeOverrides=Object.create(null);pineTimeframeSpecs=new Map();fields.replaceChildren();fields.hidden=true;
    if(pineText.value.length>PINE_EXECUTION_LIMIT)return; // Keep oversized source editable; do not parse it on the page.
    try{specs=window.AstraeaHTF&&window.AstraeaHTF.inputTimeframes(pineText.value);}catch{return;}
    if(!specs?.length)return;
    for(var spec of specs){
      var label=document.createElement('label'),caption=document.createElement('span'),select=document.createElement('select');
      label.className='fl';caption.textContent=spec.title||spec.name;
      select.dataset.pineTimeframe=spec.name;select.setAttribute('aria-label',spec.title||spec.name);
      for(var value of spec.options){var item=document.createElement('option');item.value=value;item.textContent=value;select.appendChild(item);}
      var identity=JSON.stringify([spec.defaultValue,spec.options.slice().sort()]);
      pineTimeframeSpecs.set(spec.name,identity);
      var choice=choices&&Object.hasOwn(choices,spec.name)?choices[spec.name]:null;
      if((restored!==undefined||previous.get(spec.name)===identity)&&choice!==spec.defaultValue&&spec.options.includes(choice))
        pineTimeframeOverrides[spec.name]=choice;
      select.value=pineTimeframeOverrides[spec.name]??spec.defaultValue;
      select.addEventListener('change',function(){
        const key=this.dataset.pineTimeframe,defaultValue=JSON.parse(pineTimeframeSpecs.get(key))[0];
        if(this.value===defaultValue)delete pineTimeframeOverrides[key];else pineTimeframeOverrides[key]=this.value;
        updateStale();
      });
      label.append(caption,select);fields.appendChild(label);
    }
    fields.hidden=false;
  }
  pineText.addEventListener('input',function(e){openedPineVersion=null;paintPineTimeframeInputs(e.detail?.timeframes);});
  function pineExecutionOptions(){var p=Number($('#pinePointValue').value),t=Number($('#pineTickSize').value),q=Number($('#pineQuantityStep').value),mag=Number($('#pineMagnifierSec').value);return {scriptFirst:$('#pineExecutionMode').value==='script',executionModel:$('#pineHistoricalPath').value,reference:$('#pineReferenceRules').value==='reference',pointValue:Number.isFinite(p)&&p>0?p:undefined,mintick:Number.isFinite(t)&&t>0?t:undefined,quantityStep:Number.isFinite(q)&&q>0?q:undefined,magnifierSec:mag>0?mag:undefined,librarySources:readPineDependencies(),timeframeInputs:{...pineTimeframeOverrides}};}
  function readPineDependencies(){var input=$('#pineLibraryDependencies').value.trim();if(!input)return {};try{var parsed=JSON.parse(input);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||Object.values(parsed).some(v=>typeof v!=='string'))throw Error('Invalid dependency map');return parsed;}catch(e){return {__invalidDependencyJSON:input};}}
  function syncExecutionEngine(){var pine=$('#executionEngine').value==='pine',strict=pine&&pineExecutionOptions().scriptFirst;$('#pineSetupNote').hidden=$('#openPineFromSetup').hidden=!pine;$('#rule').closest('label').hidden=pine;$('#params').hidden=pine||isPy();$('#pybox').hidden=pine||!isPy();$('#what').hidden=pine;$('#setup [data-section=exits]').hidden=strict;$('#setup [data-section=risk]').hidden=strict;$('#pineSetupNote').textContent=strict?'Script-controlled orders. Manual risk and exit assumptions are off.':'Pine source with explicit manual fallback and risk assumptions.';$('#run').textContent=pine?'Run Pine strategy':'Run the test';$('#terminalRun').textContent=pine?'Run Pine':'Run test';updateContext();syncWhatIf();updateStale();}
  $('#executionEngine').onchange=syncExecutionEngine;$('#pineExecutionMode').onchange=syncExecutionEngine;$('#pineHistoricalPath').onchange=$('#pineReferenceRules').onchange=updateStale;$('#openPineFromSetup').onclick=function(){openTool('pineLab');};
  function setPine(code,timeframes=null){pineText.value=code;pineText.dispatchEvent(new CustomEvent('input',{detail:{timeframes}}));pineInfo.textContent='';$('#pinePlots').replaceChildren();}
  if(window.MS_SCRIPT)setPine(window.MS_SCRIPT.STRATEGY_EXAMPLE.pine);
  $('#pineStrategy').onclick=function(){setPine(window.MS_SCRIPT.STRATEGY_EXAMPLE.pine);};
  $('#pineRSI').onclick=function(){setPine('//@version=5\nindicator("Relative strength", overlay=false)\nperiod = input.int(14, "Period")\nplot(ta.rsi(close, period), "RSI")');};
  var pineImportEpoch=0;
  $('#pineFile').onchange=async function(){
    var f=this.files[0];this.value='';if(!f)return;
    var request=++pineImportEpoch,previous=pineText.value;
    try{
      var source=await f.text();
      if(request!==pineImportEpoch||pineText.value!==previous)return;
      setPine(source);pineInfo.textContent='Full source opened locally. Nothing was executed.';
    }catch(e){if(request===pineImportEpoch&&pineText.value===previous)pineInfo.textContent='The browser could not open this file. Your original is intact.';}
  };
  $('#pineDownload').onclick=function(){
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pineText.value],{type:'text/plain'}));a.download='edge-lab.pine';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  };
  var comparisonCache=new Map(),pineController=null;
  $('#pineCancelRun').onclick=function(){if(pineController)pineController.abort();};
  async function loadPineComparisons(code,B,tf,market,execution,checkReview,signal){
    // the script itself says which candles it needs (a short trial run); one that cannot be loaded is left out and named in the notes
    var base=ST.TF_SEC[tf],frames={'5s':5,'10s':10,'15s':15,'30s':30,'1m':60,'2m':120,'5m':300,'10m':600,'15m':900,'30m':1800,'1h':3600,'2h':7200,'3h':10800,'4h':14400,'6h':21600,'8h':28800,'12h':43200,'1d':86400,'1w':604800};
    var mag=execution&&execution.magnifierSec,done=0;if(mag&&(mag>=base||base%mag))throw Error('Bar Magnifier interval must be lower than and divide the chart timeframe.');
    var options={...pineEngineOptions(pineRunSpec(readForm()),execution||{},base,{}),market:market,timeframeInputs:execution?.timeframeInputs};
    var req=window.AstraeaHTF.openRequirements(code,B,window.MS_SCRIPT,base,options);
    async function load(symbol,frame,sec,from,to){
      var feed=symbol==='self'?market:symbol,cacheKey=feed+':'+sec+':'+from+':'+to,cached=comparisonCache.get(cacheKey);if(cached)return cached;
      var starts=[],parts=[],failure=null;for(var start=from;start<to;start+=sec*1000)starts.push(start);
      async function worker(){while(!failure&&starts.length){var at=starts.shift();try{if(checkReview)checkReview();parts.push(await fetchBars('sym='+encodeURIComponent(feed)+'&tf='+encodeURIComponent(frame)+'&from='+at+'&to='+Math.min(to,at+sec*1000),signal));if(checkReview)checkReview();done++;$('#pineInfo').textContent='Loading comparison candles · '+done+' pages';}catch(e){failure=e;}}}
      await Promise.all([worker(),worker()]);if(failure)throw failure;
      var rows=ST.mergeBars(parts);if(to<Date.now()/1000-86400){comparisonCache.set(cacheKey,rows);while(comparisonCache.size>24)comparisonCache.delete(comparisonCache.keys().next().value);}
      return rows;
    }
    var data=await window.AstraeaHTF.loadRequests(req,B,base,frames,load,100000,market);if(checkReview)checkReview();
    if(mag&&!data['self:'+mag]){
      var frame=Object.keys(frames).find(k=>frames[k]===mag),from=B[0].time,to=B[B.length-1].time+base;if((to-from)/mag>100000)throw Error('Bar Magnifier exceeds 100,000 candles. Reduce the chart history.');
      data['self:'+mag]=(await load('self',frame,mag,from,to)).filter(b=>b.time+mag<=to);
    }
    return data;
  }
  async function runHistoricalPine(reviewStillCurrent){
    var controller=null;
    if($('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled){pineInfo.textContent='Wait for the current test to finish.';return {ok:false,error:pineInfo.textContent};}
    function checkReview(){if(controller?.signal.aborted)throw Error('Pine test cancelled.');if(reviewStillCurrent&&!reviewStillCurrent())throw Error('Reviewed test cancelled or its source, account or settings changed. Review again.');}
    try{checkReview();}catch(e){return {ok:false,error:e.message};}
    setPineErrorLine(null);
    if(pineText.value.length>PINE_EXECUTION_LIMIT){
      pineInfo.textContent='Cannot run more than 1,000,000 characters. The full source remains in the editor and can be downloaded.';
      return {ok:false,error:pineInfo.textContent};
    }
    $('#executionEngine').value='pine';syncExecutionEngine();var market=$('#mkt').value,tf=$('#tf').value,n=Math.min(5000,Number($('#n').value)||5000),key=fingerprint(),code=pineText.value,settings=readForm(),execution=pineExecutionOptions();
    clearScriptFailure('pineSource');$('#pineRun').disabled=$('#run').disabled=$('#runQuotes').disabled=true;
    var startAt=performance.now(); controller=pineController=new AbortController(); $('#pineCancelRun').hidden=false;
    pineInfo.textContent='Loading candles…';
    try{
      var B=(await candles(market,tf,String(n),null,{signal:controller.signal})).slice(-5000);
      checkReview();if(key!==fingerprint()||pineText.value!==code)throw Error('Setup or source changed. Run again.');
      var fetchedAt=performance.now();var external=await loadPineComparisons(code,B,tf,market,execution,checkReview,controller.signal);checkReview();if(key!==fingerprint()||pineText.value!==code)throw Error('Setup or source changed. Run again.');
      var executeAt=performance.now();pineInfo.textContent='Executing strategy in a background worker…';
      var workerResult=await historicalPineWorker(code,B,settings,ST.TF_SEC[tf],external,execution,controller.signal);
      checkReview();if(key!==fingerprint()||pineText.value!==code)throw Error('Setup or source changed. Run again.');
      var runData=pineResult(workerResult.data,B,workerResult.spec),data=runData.data,r=runData.result,renderAt=performance.now();
      pinePlots(data,null,B);
      if(r){
        Object.assign(r,{bars:B,market:'Pine · '+market,frame:tf,t0:B[0].time,t1:B[B.length-1].time,overlays:data.overlay?data.plots.slice(0,2).map(function(p){return p.v.map(function(v){return Number.isFinite(v)?v:null;});}):[]});
        r.key=key;r.ms=Math.round(performance.now()-startAt);r.requestedBars=n;r.companionRun={engine:'pine',feed:'chart',market:market};last=r;RUNS.unshift(r);RUNS=RUNS.slice(0,6);render(r);wireTradeFilters();paintDesk(r);paintRuns(r);paintStatus(r,false);if(r.account)bindReturns(r.account.curve,B);workspaceIdea?.('run',r);
        if(workflowLayout&&tabNow==='test')athosGo('test','results',true);
        $('#challengeStatus').textContent='';$('#plotStatus').textContent='';
      }
      var totalClosed=r?(r.executionCount??r.trades.length):0,openLots=r?.terminal?.openTrades.length;
      pineInfo.textContent=market+' · '+tf+' · '+B.length+' candles · '+(r?totalClosed+' closed execution'+(totalClosed===1?'':'s')+' · '+r.trades.length+' R-rated'+(r.terminal?' · '+openLots+' open lot'+(openLots===1?'':'s')+' at the last candle':'')+' · '+(r.skipped||0)+' skipped':[data.plots.length+(data.plots.length===1?' line':' lines'),data.drawings?.length?data.drawings.length+' drawings':'',data.tables?.length?data.tables.length+(data.tables.length===1?' table':' tables'):''].filter(Boolean).join(' · ')+' · strategy results unchanged')+' · Comparison data '+Math.round(executeAt-fetchedAt)+' ms · Engine '+Math.round(renderAt-executeAt)+' ms · Render '+Math.round(performance.now()-renderAt)+' ms · '+(data.notes||[]).join(' ');
      return {ok:true,trades:r?r.trades.length+(r.unratedTrades||[]).length:null,plots:data.plots.length,bars:B.length};
    }catch(e){
      if(controller.signal.aborted){
        pineInfo.textContent='Pine test cancelled. Existing results and plots are unchanged.';
        return {ok:false,error:'Pine test cancelled.'};
      }
      pineInfo.textContent=e.message;
      if((!reviewStillCurrent||reviewStillCurrent())&&pineText.value===code){
        recordScriptFailure('pineSource',code,e.message);
        setPineErrorLine(e.pineEditorLine);
      }
      return {ok:false,error:e.message};
    }
    finally{pineController=null;$('#pineCancelRun').hidden=true;$('#pineRun').disabled=$('#run').disabled=$('#runQuotes').disabled=false;}
  }
  $('#pineRun').onclick=function(){return runHistoricalPine();};
  $('#pyIndSource').addEventListener('input',function(){$('#pyIndTrust').checked=false;$('#pyIndPlots').replaceChildren();});
  $('#pyIndCancel').onclick=function(){window.CPPY.cancel();};
  $('#pyIndRun').onclick=async function(){
    var status=$('#pyIndStatus'),source=$('#pyIndSource').value,stamp=fingerprint(),market=$('#mkt').value,tf=$('#tf').value;
    if(!$('#pyIndTrust').checked){status.textContent='Review the code and check the trust box first.';return;}
    var buttons=['run','optRun','pineRun','runQuotes','pyIndRun'].map(function(id){return $('#'+id);});
    if(buttons.some(function(b){return b.disabled;})){status.textContent='Wait for the current test.';return;}
    clearScriptFailure('pyIndSource');buttons.forEach(function(b){b.disabled=true;});$('#pyIndCancel').hidden=false;$('#pyIndPlots').replaceChildren();
    status.textContent='Loading candles…';
    try{
      var B=(await candles(market,tf,String(Math.min(20000,Number($('#n').value)||20000)))).slice(-20000);
      if(stamp!==fingerprint()||source!==$('#pyIndSource').value||!$('#pyIndTrust').checked)throw Error('Settings or source changed. Run again.');
      status.textContent='Running reviewed Python indicator…';
      var d=await window.CPPY.run(source,B,'indicator');
      if(stamp!==fingerprint()||source!==$('#pyIndSource').value||!$('#pyIndTrust').checked)throw Error('Settings or source changed. Run again.');
      pinePlots({plots:d.plots.map(function(p){return {title:p.title,v:p.values};})},$('#pyIndPlots'));
      status.textContent=d.plots.length+' plots · '+B.length+' candles · strategy results unchanged';
    }catch(e){status.textContent=e.message;recordScriptFailure('pyIndSource',source,e.message);}
    finally{buttons.forEach(function(b){b.disabled=false;});$('#pyIndCancel').hidden=true;}
  };
  (function(){
    var panel=$('#pineHistory'),name=$('#pineName'),scripts=$('#pineScripts'),versions=$('#pineVersions');
    var quickStatus=$('#pineQuickStatus'),quickSave=$('#pineQuickSave'),message=$('#pineMessage'),open=$('#pineOpen'),append=$('#pineAppend'),rows=[],editing=null,busy=false,loaded=false;
    function controls(lock){
      busy=lock;quickSave.disabled=lock;
      panel.querySelectorAll('button,input,select').forEach(function(el){el.disabled=lock;});
      versions.disabled=open.disabled=lock||!rows.length;
      append.disabled=lock||!editing||editing.id!==scripts.value;
    }
    function fill(items){
      rows=items;
      versions.replaceChildren();
      items.forEach(function(r,i){
        versions.add(new Option('v'+r.revision+' · '+new Date(r.at).toLocaleString(),String(i)));
      });
    }
    function list(items,id){
      scripts.replaceChildren(new Option('Choose script',''));
      items.forEach(function(r){scripts.add(new Option(r.name+' · v'+r.revision,r.id));});
      scripts.value=id||'';
      loaded=true;
    }
    async function request(body,done){
      if(busy)return;
      controls(true);message.textContent='Working…';quickStatus.textContent='Working…';
      try{done(await api(body));}
      catch(e){message.textContent=e.message;}
      finally{quickStatus.textContent=message.textContent;controls(false);}
    }
    function refresh(){
      editing=null;fill([]);
      request({action:'pineList'},function(data){
        list(data.scripts);
        message.textContent=data.scripts.length?'Choose a script and open a version.':'No Pine scripts saved yet.';
      });
    }
    panel.ontoggle=function(){if(panel.open&&!loaded&&!busy)refresh();};
    $('#pineRefresh').onclick=refresh;
    scripts.onchange=function(){
      editing=null;fill([]);controls(false);message.textContent='';
      if(scripts.value)request({action:'pineHistory',id:scripts.value},function(data){
        fill(data.revisions);message.textContent='Choose a version to open.';
      });
    };
    open.onclick=function(){
      var r=rows[Number(versions.value)];
      if(!r)return;
      setPine(r.spec.source,r.spec.timeframeInputs);name.value=r.name;
      if(pineText.value===r.spec.source)openedPineVersion=Object.freeze({id:scripts.value,revision:r.revision,name:r.name});
      editing={id:scripts.value,expectedRevision:rows[0].revision};
      message.textContent='Opened v'+r.revision+'. Saving creates a new version.';
      controls(false);
    };
    function save(update){
      var body={action:'pineSave',name:name.value,source:pineText.value,timeframeInputs:{...pineTimeframeOverrides}};
      var sizeError=pineLibrarySizeError(body.source);
      if(sizeError){quickStatus.textContent=message.textContent=sizeError;return;}
      if(!body.name.trim()||!body.source.trim()){message.textContent='Enter a name and Pine source first.';return;}
      if(update)Object.assign(body,editing);
      request(body,function(data){
        list(data.scripts,data.id);fill(data.revisions);
        var r=rows[0];name.value=r.name;
        editing={id:data.id,expectedRevision:r.revision};
        message.textContent='Saved '+r.name+' v'+r.revision+(pineText.value===body.source&&JSON.stringify(pineTimeframeOverrides)===JSON.stringify(body.timeframeInputs)?'.':'. Later edits remain unsaved.');
      });
    }
    $('#pineCreate').onclick=function(){save(false);};
    quickSave.onclick=function(){
      if(busy)return;
      if(!pineText.value.trim()){quickStatus.textContent='Paste Pine source first.';return;}
      var sizeError=pineLibrarySizeError(pineText.value);
      if(sizeError){quickStatus.textContent=sizeError;return;}
      var update=!!editing&&window.confirm('Save a new version of the open library script? Cancel to save a separate script.');
      if(!update){
        var title=pineText.value.match(/\b(?:strategy|indicator|study)\s*\(\s*["']([^"']+)["']/);
        var chosen=window.prompt('Save Pine source to your private account library', (title?title[1]:name.value||'My Pine strategy').slice(0,60));
        if(chosen===null)return;name.value=chosen.trim().slice(0,60);
      }
      if(!name.value.trim()){quickStatus.textContent='Enter a script name.';return;}
      save(update);
    };
    $('#pineQuickOpen').onclick=function(){openTool('pineHistory',true);panel.open=true;};
    append.onclick=function(){save(true);};
  })();

  (function pineSweep(){
    var read=$('#ptRead'),submit=$('#ptRun'),stop=$('#ptStop'),status=$('#ptStatus'),list=$('#ptFields'),results=$('#ptRows');
    var defs=[],src='',epoch=0;
    function reset(){
      ++epoch;stop.disabled=true;submit.disabled=!defs.length;
      results.replaceChildren();status.textContent='';
    }
    function scan(){
      src=pineText.value;defs=[];list.replaceChildren();
      var re=/^([ \t]*(?:(?:int|float)[ \t]+)?([A-Za-z_]\w*)\s*=\s*input\.(int|float)\(\s*(?:defval\s*=\s*)?)([+-]?\d+(?:\.\d+)?)(?=\s*[,\)])/gm,m;
      while((m=re.exec(src))&&defs.length<20){
        var label=document.createElement('label'),field=document.createElement('input');
        label.className='fl';label.textContent=m[2]+' ('+m[3]+') ';
        field.type='text';field.maxLength=240;field.value=m[4];field.oninput=reset;
        label.append(field);list.append(label);
        defs.push({at:m.index+m[1].length,len:m[4].length,kind:m[3],name:m[2],field:field,original:m[4]});
      }
      reset();
      status.textContent=defs.length?'Detected '+defs.length+' inputs (first 20). Vary at least one.':'No supported numeric assignments found.';
    }
    function variants(){
      var sets=[{code:src,title:''}],changed=0;
      defs.slice().reverse().forEach(function(d){
        if(d.field.value.trim()===d.original)return;
        var values=d.field.value.split(',').map(function(s){
          s=s.trim();
          if(!/^[+-]?\d+(?:\.\d+)?$/.test(s)||Math.abs(+s)>10000||(d.kind==='int'&&!Number.isInteger(+s)))throw Error('Check '+d.name+' values. Use numbers from −10000 to 10000 matching the input type.');
          return +s;
        });
        values=Array.from(new Set(values));
        if(++changed>2||values.length*sets.length>36)throw Error('Use at most two edited inputs and 36 combinations.');
        sets=sets.flatMap(function(o){return values.map(function(v){
          return {code:o.code.slice(0,d.at)+v+o.code.slice(d.at+d.len),title:d.name+'='+v+' '+o.title};
        });});
      });
      if(sets.length<2)throw Error('Enter two or more distinct values separated by commas.');
      return sets;
    }
    read.onclick=scan;
    stop.onclick=function(){reset();status.textContent='Sweep cancelled.';};
    pineText.addEventListener('input',function(){defs=[];list.replaceChildren();reset();});
    submit.onclick=async function(){
      if(src!==pineText.value){scan();return;}
      reset();var job=epoch,key=fingerprint(),settings=readForm(),tf=$('#tf').value,market=$('#mkt').value;
      var valid=function(){return job===epoch&&src===pineText.value&&key===fingerprint();};
      submit.disabled=true;stop.disabled=false;
      try{
        var sets=variants(),ranked=[],errors=0,empty=0,first='';
        status.textContent='Loading training candles…';
        var B=(await candles(market,tf,String(Math.min(5000,+$('#n').value||5000)))).slice(-5000);
        var reserve=Number(settings.oos);
        if(!(reserve>=10&&reserve<=60))throw Error('Reserve 10–60% of candles in Setup.');
        var train=B.slice(0,Math.floor(B.length*(1-reserve/100)));
        if(train.length<60)throw Error('Increase the candle count for a longer training sample.');
        for(var i=0;i<sets.length;i++){
          await new Promise(function(resolve){setTimeout(resolve,0);});
          if(!valid())throw Error('Setup or script changed. Read inputs and try again.');
          var item=sets[i];status.textContent='Training '+(i+1)+' of '+sets.length;
          try{
            var result=pineBacktest(item.code,train,settings,window.MS_SCRIPT,ST.TF_SEC[tf]).result;
            if(!result)throw Error('Use a strategy with entries and exits.');
            if(result.unratedTrades?.length)throw Error('R-based optimisation is unavailable for scripts with executions lacking initial risk.');item.stat=ST.stats(result.trades.filter(function(t){return t.why!=='end';}).map(function(t){return t.R;}));
            if(item.stat.n)ranked.push(item);else empty++;
          }catch(e){errors++;if(!first)first=e.message;}
        }
        ranked.sort(function(a,b){return b.stat.total-a.stat.total||a.stat.maxDD-b.stat.maxDD;});
        status.textContent=market+' · '+tf+' · '+train.length+' training candles · '+(B.length-train.length)+' reserved · '+empty+' without closed trades · '+errors+' failed. '+first+' Training ranks are exploratory. Apply replaces the editor text only.';
        ranked.forEach(function(item,i){
          var row=document.createElement('p'),button=document.createElement('button');
          button.type='button';button.className='btn';button.textContent='Apply #'+(i+1);
          row.textContent=item.title+' · '+item.stat.n+' trades · '+item.stat.total.toFixed(2)+' R · drawdown '+item.stat.maxDD.toFixed(2)+' R ';
          button.onclick=function(){
            if(!valid()){reset();status.textContent='Source or settings changed. Repeat the sweep.';return;}
            setPine(item.code);scan();status.textContent='Applied '+item.title+'. Use Run Pine to test the complete sample.';
          };
          row.append(button);results.append(row);
        });
      }catch(e){if(job===epoch)status.textContent=e.message;}
      finally{if(job===epoch){submit.disabled=false;stop.disabled=true;}}
    };
  })();

  function study(source,B,base,sec){
    if(!base||sec<base||sec%base)throw Error('Choose a multiple of the test timeframe.');
    var defs=[];
    for(var raw of source.split(/\r?\n/)){
      var line=raw.trim();
      if(!line||line.startsWith('//')||/^indicator\("[^"]{1,80}"\s*,\s*overlay\s*=\s*true\)$/.test(line))continue;
      var m=/^plot\(\s*ta\.(ema|sma)\(\s*close\s*,\s*(\d{1,3})\s*\)\s*\)$/.exec(line);
      if(!m||+m[2]<2||+m[2]>500||defs.length>=2)throw Error('Use two plot(ta.ema(close, 9)) or ta.sma lines with lengths 2–500.');
      defs.push([m[1],+m[2]]);
    }
    if(defs.length!==2)throw Error('Two plots are required.');
    var ends=[],closes=[],count=0;
    B.forEach(function(b,i){
      if(b.time%sec===0)count=1;
      else if(i&&b.time-B[i-1].time===base&&count)count++;
      else count=0;
      if(count===sec/base){ends.push(i);closes.push(b.close);count=0;}
    });
    if(closes.length<=Math.max(defs[0][1],defs[1][1]))throw Error('Load more bars or reduce the timeframe or periods.');
    var series=defs.map(function(d){return ST[d[0]](closes,d[1]);});
    var signals=B.map(function(){return 0;}), lines=[[],[]], k=-1;
    B.forEach(function(b,i){
      if(ends[k+1]===i){
        k++;
        var a=series[0],c=series[1];
        if(k>0&&a[k-1]!=null&&c[k-1]!=null)
          signals[i]=a[k]>c[k]&&a[k-1]<=c[k-1]?1:a[k]<c[k]&&a[k-1]>=c[k-1]?-1:0;
      }
      lines[0].push(k<0?null:series[0][k]);lines[1].push(k<0?null:series[1][k]);
    });
    return {signals:signals,lines:lines};
  }
  var RUNS=[];
  function wireJumps(){
    resultSection=null;
    var out=$('#out');if(!out)return;
    var h=function(re){return [].slice.call(out.querySelectorAll('h2.ch')).find(function(x){return re.test(x.textContent);});};
    var equity=h(/account against/), sides=h(/Long, short/);
    var groups={acc:equity&&equity.closest('.card'),sides:sides&&sides.closest('.card'),stats:$('#stats'),validation:$('#validationResults'),trades:$('#trades')};
    var nav=out.querySelector('.rj');if(!nav)return;
    // Keep the full report available in Summary; a focused tab isolates one section
    // without destroying its nodes, event handlers, export controls or replay state.
    var focus=null;
    function choose(key,quiet){
      if(workflowLayout&&tabNow==='test'&&key==='trades')deskSelect('trades');
      if(workflowLayout&&tabNow==='test'&&key!=='trades'&&deskMode==='trades'){subNow='results';G.dataset.sub='results';deskSelect('results');}
      var target=groups[key];
      if(key!=='top'&&!target)return;
      if(focus){focus.removeAttribute('data-focused-result');focus=null;}
      out.querySelectorAll('[data-result-muted]').forEach(function(el){el.removeAttribute('data-result-muted');});
      nav.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.go===key));});
      if(!target)return;
      focus=target;target.setAttribute('data-focused-result','');
      for(var node=target;node&&node!==out;node=node.parentElement){
        [].slice.call(node.parentElement.children).forEach(function(sibling){
          if(sibling!==node&&sibling!==nav&&!(sibling.parentElement===out&&sibling===out.firstElementChild))sibling.setAttribute('data-result-muted','');
        });
      }
      if(!quiet)target.scrollIntoView({block:'nearest'});
    }
    resultSection=choose;
    if(workflowLayout&&deskMode==='trades')choose('trades',true);
    nav.querySelectorAll('button').forEach(function(b){b.disabled=b.dataset.go!=='top'&&!groups[b.dataset.go];b.onclick=function(){if(workflowLayout&&b.dataset.go==='trades'){athosGo('test','trades',true);$('#sub-test [data-sub=trades]').focus({preventScroll:true});return;}choose(b.dataset.go);};});
    var jump=out.querySelector('a[href="#trades"]');if(jump)jump.onclick=function(e){e.preventDefault();if(workflowLayout){athosGo('test','trades',true);$('#sub-test [data-sub=trades]').focus({preventScroll:true});}else choose('trades');};
  }
  function executionEvidence(r){
    var api=window.AstraeaExecutionReview, provenance=r.companionRun||{}, stamp=function(t){return api?.time(t)||'Not recorded';};
    var coverage=api?.coverage(r.bars,ST.TF_SEC[r.frame]), request=r.requestedBars==='since2020'?'Since 2020':Number.isFinite(Number(r.requestedBars))&&r.requestedBars!=null?String(r.requestedBars)+' candles':'Not recorded';
    var partial=Number(r.requestedBars)>r.n;
    var coverageText=coverage?(coverage.gaps?coverage.gaps+' interval gaps (including normal market closures); longest separation '+(coverage.maxSeconds/3600).toFixed(2)+' h.':'No gaps between consecutive candle timestamps.'):'Not recorded';
    var engine=provenance.engine==='pine'?(r.scriptFirst?'Pine · script first':'Pine · manual risk fallback'):provenance.engine==='python'?'Python signals':'Native strategy';
    var source=r.tickSource?(r.market.startsWith('Local bid/ask CSV')?'Local bid/ask CSV':'Broker quote replay'):'Chart candle feed';
    var field=function(k,v){return '<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>';};
    return '<details id="runEvidence" class="card"><summary>Run data and execution settings</summary><dl>'+
      field('Engine',engine)+field('Data source',source)+field('Market and timeframe',r.market+' · '+r.frame)+field('Actual candle count',r.n)+
      field('Requested history',r.tickSource?'From quote input':request+(partial?' · shorter window used':''))+field('Interval gaps',coverageText)+
      field('First candle (UTC)',stamp(r.t0))+field('Last candle (UTC)',stamp(r.t1))+field('Closed executions',r.executionCount??r.trades.length)+
      field('Closed executions rated in R',r.trades.length)+field('Run duration',Number.isFinite(r.ms)?(r.ms/1000).toFixed(2)+' s':'Not recorded')+field('Execution assumptions',ST.executionCostText(r))+'</dl></details>';
  }
  function executionExplorerHtml(r){
    return '<section class="card" id="trades" aria-label="Trades" style="margin-top:16px">'+
      head(IC.tr,(r.unratedTrades?.length?'R-rated trades (':'Trades (')+r.trades.length+')','<button class="btn small" id="dlCsv" type="button">Download as CSV</button>')+
      '<div class="execution-controls" aria-label="Filter closed executions">'+
      '<label class="fl">Side<select id="executionSide"><option value="">All sides</option><option value="buy">Buys</option><option value="sell">Sells</option></select></label>'+
      '<label class="fl">R outcome<select id="executionOutcome"><option value="">All outcomes</option><option value="win">Wins</option><option value="loss">Losses</option><option value="flat">Break-even</option><option value="unrated">No R rating</option></select></label>'+
      '<label class="fl">Exit reason<select id="executionReason"><option value="">All reasons</option></select></label>'+
      '<label class="fl">Sort executions<select id="executionSort"><option value="latest">Latest exit first</option><option value="oldest">Oldest exit first</option><option value="best">Best net R first</option><option value="worst">Worst net R first</option></select></label>'+
      '<button class="btn small" id="executionReset" type="button">Reset filters</button><button class="btn small" id="executionExport" type="button">Export matching executions</button></div>'+
      '<p class="meta" id="tfCount" role="status"></p><div id="replay" hidden></div>'+
      '<div class="th" aria-hidden="true"><span>Side</span><span>Entry → exit</span><span>Result</span><span>Exit</span><span>Date (UTC) and reason</span></div>'+
      '<div class="tl" id="executionRows"></div><div class="execution-pages" id="executionPages"><button class="btn small" id="executionPrevious" type="button">Previous page</button><span id="executionPageLabel" class="meta" role="status"></span><button class="btn small" id="executionNext" type="button">Next page</button></div></section>';
  }
  function wireTradeFilters(){
    wireJumps();
    var api=window.AstraeaExecutionReview, run=last, box=$('#trades');
    executionExplorer=null;if(!api||!run||!box)return;
    var all=api.rowsOf(run), filtered=[], state, active=null, requested=1;
    // Reviewing a completed execution must not invalidate an unrelated research search.
    box.addEventListener('input',function(e){e.stopPropagation();});
    var side=$('#executionSide'),outcome=$('#executionOutcome'),reason=$('#executionReason'),sort=$('#executionSort'),list=$('#executionRows');
    Array.from(new Set(all.map(x=>x.reason))).sort().forEach(function(value){reason.add(new Option(value,value));});
    function info(){
      var p=filtered.findIndex(x=>x.key===active);
      return {first:p<=0,last:p<0||p>=filtered.length-1,previous:filtered[p-1],next:p<0?null:filtered[p+1]};
    }
    function close(){
      var old=active;active=null;var panel=$('#replay');panel.hidden=true;panel.replaceChildren();
      var buttons=Array.from(list.querySelectorAll('button[data-execution-key]'));
      buttons.forEach(b=>b.removeAttribute('aria-current'));
      (buttons.find(b=>b.dataset.executionKey===old)||side).focus({preventScroll:true});
    }
    function repaint(){
      state=api.page(filtered,requested);requested=state.current;
      $('#tfCount').textContent=all.length?(state.total?state.total+' of '+all.length+' closed executions match.':'No executions match these filters.'):'No closed executions in this run.';
      $('#executionPageLabel').textContent='Page '+state.current+' of '+state.pages;
      $('#executionPages').hidden=state.pages===1;$('#executionPrevious').disabled=state.current===1;$('#executionNext').disabled=state.current===state.pages;$('#executionExport').disabled=!state.total;
      list.innerHTML=state.shown.map(function(x){
        var t=x.trade, tone=x.outcome==='win'?'up':x.outcome==='loss'?'dn':'', value=x.rated?sgn(t.R)+' R':'Not rated in R';
        return '<button type="button" '+(x.rated?'data-replay':'data-replay-unrated')+'="'+x.i+'" data-execution-key="'+x.key+'"'+
          (active===x.key?' aria-current="true"':'')+'><b class="side '+(t.dir>0?'up':'dn')+'">'+
          (t.dir>0?'Buy':'Sell')+'</b><span class="px">'+esc(t.entry)+' → '+esc(t.exit)+'</span><span class="rr '+tone+'">'+value+
          '</span><i class="why">'+esc(x.reason)+'</i><small>'+esc(api.time(t.t0).slice(0,16).replace('T',' '))+
          ' UTC · SL '+(Number.isFinite(t.stop)?esc(t.stop):'—')+' · TP '+(Number.isFinite(t.target)?esc(t.target):'—')+(t.read ? ' · ' + esc(t.read) : '')+'</small></button>';
      }).join('');
    }
    function apply(){
      filtered=api.filter(all,{side:side.value,outcome:outcome.value,reason:reason.value,sort:sort.value});requested=1;
      if(active&&!filtered.some(x=>x.key===active)){active=null;var panel=$('#replay');panel.hidden=true;panel.replaceChildren();}
      repaint();if(active)bindReplay();
    }
    function step(x){if(!x)return;requested=Math.floor(filtered.indexOf(x)/35)+1;active=x.key;repaint();replayTrade(x.i,!x.rated);}
    function bindReplay(){
      var x=info(), prev=$('#previousExecution'),next=$('#nextExecution');if(!prev||!next)return;
      prev.disabled=x.first;next.disabled=x.last;
      prev.onclick=function(){step(x.previous);if($('#previousExecution')?.disabled)$('#closeExecution')?.focus();else $('#previousExecution')?.focus();};
      next.onclick=function(){step(x.next);if($('#nextExecution')?.disabled)$('#closeExecution')?.focus();else $('#nextExecution')?.focus();};
      $('#closeExecution').onclick=close;
    }
    executionExplorer={select:function(key){active=key;list.querySelectorAll('button[data-execution-key]').forEach(function(b){if(b.dataset.executionKey===key)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});},bindReplay};
    [side,outcome,reason,sort].forEach(s=>s.addEventListener('change',apply));
    $('#executionReset').onclick=function(){side.value=outcome.value=reason.value='';sort.value='latest';apply();};
    $('#executionPrevious').onclick=function(){requested--;repaint();if(this.disabled)$('#executionPageLabel').setAttribute('tabindex','-1'),$('#executionPageLabel').focus();};
    $('#executionNext').onclick=function(){requested++;repaint();if(this.disabled)$('#executionPageLabel').setAttribute('tabindex','-1'),$('#executionPageLabel').focus();};
    $('#executionExport').onclick=function(){
      if(last!==run||!filtered.length)return;
      var a=document.createElement('a'),url=URL.createObjectURL(new Blob([api.csv(filtered)],{type:'text/csv'}));
      a.href=url;a.download='astraea-matching-executions.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    };
    apply();
  }
  function paintRuns(cur){
    var box=$('#runs'), L=$('#runList'); box.classList.toggle('has',RUNS.length>0);
    L.innerHTML=RUNS.map(function(r,i){var A=r.account, ret=A?(A.ret*100):null, st=r.stats||{};
      return '<button type="button" class="rn" data-i="'+i+'" aria-pressed="'+(r===cur)+'"><span>'+esc(r.market+' · '+r.frame)+'</span><em>'+esc((ST.RULES[r.spec.rule]||{}).name||'')+'</em><b class="'+(ret==null?'':ret>=0?'up':'dn')+'">'+(ret==null?'—':(ret>0?'+':ret<0?'−':'')+Math.abs(ret).toFixed(1)+'%')+'</b><small>'+(st.n||0)+' trades</small></button>';
    }).join('');
    L.querySelectorAll('.rn').forEach(function(b){b.onclick=function(){var r=RUNS[+b.dataset.i]; last=r; workspaceIdea?.('reset'); render(r); wireTradeFilters(); paintDesk(r); paintStatus(r,false); if(r.account)bindReturns(r.account.curve,r.bars); paintRuns(r); updateStale(); athosGo('test','results');};});
  }
  function paintStatus(r, busy){
    var bar=$('#sbar'); bar.classList.toggle('busy',!!busy); $('#sbState').textContent=busy?'Reading candles…':(r?'Done':'Ready');
    if(!r)return; var B=r.bars, d=function(t){return new Date(t*1000).toISOString().slice(0,10);}, sp=r.spec||{};
    $('#sbSeries').textContent=r.market+' · '+r.frame+' · '+(r.scriptFirst?'Script-first Pine':((ST.RULES[sp.rule]||{}).name||''));
    $('#sbData').textContent=B.length.toLocaleString('en-GB')+' candles · '+d(B[0].time)+' → '+d(B[B.length-1].time)+(r.scriptFirst?' · script-controlled risk; no workspace overrides':' · costs '+(sp.costPct==null?'—':sp.costPct+'%')+' · risk '+(sp.riskPct==null?'—':sp.riskPct+'%'));
    $('#sbRun').textContent=r.ms!=null?'run '+(r.ms/1000).toFixed(1)+' s':'';
    var lastT=B[B.length-1].time, ageS=Math.max(0,Date.now()/1000-lastT), tfS=(ST.TF_SEC&&ST.TF_SEC[r.frame])||3600, old=ageS>Math.max(4*tfS,7200);
    var age=ageS<5400?Math.round(ageS/60)+' min':ageS<172800?(ageS/3600).toFixed(1)+' h':(ageS/86400).toFixed(1)+' d';
    var as=$('#asof'); as.classList.toggle('old',old);
    as.textContent='As of '+new Date(lastT*1000).toISOString().slice(0,16).replace('T',' ')+' UTC (last candle, '+age+' ago'+(old?'; the market may be closed':'')+') · Source: '+(r.tickSource?'your CSV file':'OANDA candles, real market data')+' · all times UTC';
  }
  var WI=[['stopK','Stop (ATR ×)','×'],['targetR','Target (R)',' R'],['riskPct','Risk a trade','%']];
  function buildWhatIf(){
    var g=$('#wiG'); if(!g||g.children.length)return;
    g.innerHTML=WI.map(function(w){var e=$('#'+w[0]); return '<label class="wi"><span>'+w[1]+'</span><b id="wv-'+w[0]+'"></b><input type="range" id="wr-'+w[0]+'" min="'+(w[0]==='riskPct'?0.25:0.5)+'" max="'+(w[0]==='stopK'?4:w[0]==='riskPct'?3:6)+'" step="'+(w[0]==='riskPct'?0.25:0.1)+'" aria-label="'+w[1]+'"></label>';}).join('');
    WI.forEach(function(w){var r=$('#wr-'+w[0]), v=$('#wv-'+w[0]);
      r.oninput=function(){v.textContent=(+r.value).toFixed(w[0]==='riskPct'?2:1)+w[2];};
      r.onchange=function(){var e=$('#'+w[0]); e.value=r.value; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); runSoon();};});
    syncWhatIf();
  }
  var wiTimer=null;
  function runSoon(n){ clearTimeout(wiTimer); wiTimer=setTimeout(function(){ if($('#run').disabled){ if((n||0)<40)runSoon((n||0)+1); return; } if(workflowLayout&&tabNow==='test'&&deskMode==='chart'&&$('#executionEngine').value==='native')run(null,null,null,true);else $('#run').click(); }, n?400:600); }
  function syncWhatIf(){
    WI.forEach(function(w){var e=$('#'+w[0]), r=$('#wr-'+w[0]), v=$('#wv-'+w[0]); if(!e||!r)return; var x=+e.value||+r.min; r.value=x; r.disabled=!!e.disabled||($('#executionEngine').value==='pine'&&pineExecutionOptions().scriptFirst); v.textContent=x.toFixed(w[0]==='riskPct'?2:1)+w[2];});
  }
  // Honest states (17 Dec 2026, from the owner's financial-dashboard spec): a result says when it is out of date, a failed run keeps the last
  // good result and says why, and every figure's source and time are on the page.
  var workflowFailed=false;
  function updateStale(){
    var bar=$('#staleBar'); if(!bar)return;
    var stale=!!(last&&last.key&&fingerprint()!==last.key);
    if(bar.hidden===stale)workspaceIdea?.(stale?'stale':'fresh',last);
    bar.hidden=!stale; $('#kpis').classList.toggle('stale',stale); $('#out').classList.toggle('stale',stale); syncWorkflow(stale); if(researchBaseline)researchBaseline.refresh(); syncAiRunReview();
  }
  function hideRunErr(){ workflowFailed=false;var e=$('#runErr'); if(e)e.hidden=true; }
  // Last actual interpreter failure, scoped to the exact source and editor.
  var scriptFailures=Object.create(null);
  function recordScriptFailure(id,source,error){
    if($('#'+id).value!==source)return;
    scriptFailures[id]={source:source,error:String(error||'Unknown error').slice(0,700)};
    var event=new CustomEvent('astraea-script-failure',{detail:{id:id,error:scriptFailures[id].error}});
    document.dispatchEvent(event);
  }
  function clearScriptFailure(id){delete scriptFailures[id];}
  function runFail(msg){
    workflowFailed=true;
    if(last){ $('#runErrMsg').textContent=msg; $('#runErr').hidden=false; }
    else { $('#out').innerHTML='<div class="err-card" role="alert"><b>The test could not run.</b><p class="meta">'+esc(msg)+'</p><button type="button" class="btn" id="errRetry">Try again</button></div>'; $('#errRetry').onclick=function(){ $('#run').click(); }; }
  }
  ['staleRun','runRetry'].forEach(function(id){ var b=$('#'+id); if(b)b.onclick=function(){ if(!$('#run').disabled)$('#run').click(); }; });
  ['input','change'].forEach(function(ev){ document.addEventListener(ev,function(e){ if(e.target&&e.target.closest&&e.target.closest('#setup,#advanced,#tools'))updateStale(); },true); });
  function paintKpis(r){
    $('#kpis').classList.add('ran'); var pr=RUNS[RUNS.indexOf(r)+1]||null, ps=pr&&pr.stats, pA=pr&&pr.account;
    var a=r.stats||{}, A=r.account, f=function(v,d){return v==null||!isFinite(v)?'—':v.toFixed(d);}, sg=function(v,d){return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d);};
    var set=function(id,v,pv,dl,cls){var c=document.getElementById(id); c.querySelector('[data-r=v]').textContent=v; c.querySelector('[data-r=pv]').textContent=pv; var d=c.querySelector('[data-r=dl]'); d.textContent=dl||''; d.className='dl'+(cls?' '+cls:'');};
    set('k-n',a.n==null?'—':String(a.n),ps?'Prev: '+ps.n:(a.wins||0)+' won');
    set('k-ret',A?sg(A.ret*100,1)+'%':'—',pA&&A?'Prev: '+sg(pA.ret*100,1)+'%':A?'Buy & hold '+sg(A.bh*100,1)+'%':(r.stats&&r.stats.n?'Measured in R only':'Needs a closed trade'),A?(A.ret>=A.bh?'▲ ':'▼ ')+Math.abs((A.ret-A.bh)*100).toFixed(1)+' pts':'',A?(A.ret>=A.bh?'up':'dn'):'');
    set('k-win',a.winRate==null?'—':Math.round(a.winRate*100)+'%',ps&&ps.winRate!=null?'Prev: '+Math.round(ps.winRate*100)+'%':'of '+(a.n||0)+' trades',a.winRate==null?'':(a.winRate>=.5?'▲':'▼'),a.winRate==null?'':(a.winRate>=.5?'up':'dn'));
    set('k-pf',f(a.pf,2),ps?'Prev: '+f(ps.pf,2):'t '+f(a.t,2),a.pf==null?'':(a.pf>1?'▲':'▼'),a.pf==null?'':(a.pf>1?'up':'dn'));
    set('k-dd',A?f(A.maxDD*100,1)+'%':f(a.maxDD,1)+' R',pA&&A?'Prev: '+f(pA.maxDD*100,1)+'%':f(a.maxDD,1)+' R in the test');
  }
  // Chart-local preferences and drawings, separate from strategy specifications.
  var CT=window.AstraeaChartTools,chartPrefs=CT.defaults(),fibAnchors=[],fibDrawing=false,chartGeometry=null,chartData=null,maCache=null;
  var chartPrefKey='astraea:chart-tools:v1';
  try{chartPrefs=CT.normalize(JSON.parse(localStorage.getItem(chartPrefKey)||'{}'));}catch(e){}
  var ctFields={ma:'ctMa',maType:'ctMaType',period:'ctPeriod',maColor:'ctMaColor',maWidth:'ctMaWidth',script:'ctScript',scriptColor:'ctScriptColor',scriptWidth:'ctScriptWidth',fib:'ctFib',fibMode:'ctFibMode',lookback:'ctLookback',levels:'ctLevels',fibColor:'ctFibColor',fibWidth:'ctFibWidth',reverse:'ctReverse',fibLabels:'ctFibLabels',fibFill:'ctFibFill'};
  var chartDialog=$('#chartToolDialog'),chartForm=$('#chartToolForm');
  function chartNotice(msg){var el=$('#chartToolStatus');el.hidden=!msg;el.textContent=msg||'';}
  function syncChartFields(p){
    Object.keys(ctFields).forEach(function(k){var el=$('#'+ctFields[k]);if(el.type==='checkbox')el.checked=p[k];else el.value=k==='levels'?p[k].join(', '):p[k];});
    $('#chartSettingsError').hidden=true;
  }
  function syncChartToolbar(){
    var labels=['Candles'];
    if(chartPrefs.ma)labels.push(chartPrefs.maType.toUpperCase()+' '+chartPrefs.period);
    if(chartPrefs.fib)labels.push('Fibonacci · '+(chartPrefs.fibMode==='auto'?'Auto':'Manual'));
    if(chartPrefs.script&&chartData&&(chartData.overlays||[]).length)labels.push('Script overlays');
    $('#activeChartTools').textContent=labels.join('  ·  ');
    $('#fibDraw').disabled=!chartData||!chartPrefs.fib||chartPrefs.fibMode!=='manual';
    $('#fibDraw').textContent=fibDrawing?'Cancel drawing':'Draw Fibonacci';
    $('#fibClear').hidden=!fibAnchors.length;
    $('#priceDesk').classList.toggle('drawing',fibDrawing);
  }
  function redrawChart(){var slider=$('#deskCursor');if(!slider.hidden&&typeof slider.oninput==='function')slider.oninput();syncChartToolbar();}
  function closeChartDialog(){chartDialog.close();$('#chartSettings').focus();}
  $('#chartSettings').onclick=function(){syncChartFields(chartPrefs);chartDialog.showModal();};
  $('#chartToolClose').onclick=$('#chartToolCancel').onclick=closeChartDialog;
  $('#chartToolReset').onclick=function(){syncChartFields(CT.defaults());};
  $('#ctFibClassic').onclick=function(){$('#ctLevels').value='0, 0.236, 0.382, 0.5, 0.618, 0.786, 1';};
  $('#ctFibExtensions').onclick=function(){$('#ctLevels').value='-0.618, -0.272, 0, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618';};
  chartForm.onsubmit=function(e){
    e.preventDefault();var p={};
    Object.keys(ctFields).forEach(function(k){var el=$('#'+ctFields[k]);p[k]=el.type==='checkbox'?el.checked:el.value;});
    try{chartPrefs=CT.normalize(p);}catch(error){$('#chartSettingsError').textContent=error.message;$('#chartSettingsError').hidden=false;return;}
    try{localStorage.setItem(chartPrefKey,JSON.stringify(chartPrefs));}catch(error){}
    if(!chartPrefs.fib||chartPrefs.fibMode!=='manual'){fibDrawing=false;fibAnchors=[];}
    maCache=null;closeChartDialog();chartNotice('');redrawChart();
  };
  $('#fibDraw').onclick=function(){
    if(fibDrawing){fibDrawing=false;if(fibAnchors.length!==2)fibAnchors=[];chartNotice('');}
    else{fibAnchors=[];fibDrawing=true;chartNotice('Select the first anchor on the price chart.');}
    redrawChart();
  };
  $('#fibClear').onclick=function(){fibAnchors=[];fibDrawing=false;chartNotice('');redrawChart();};
  $('#priceDesk').addEventListener('click',function(e){
    if(!fibDrawing||!chartGeometry)return;
    var g=chartGeometry,svg=$('#priceDesk svg');if(!svg)return;
    var rect=svg.getBoundingClientRect(),x=(e.clientX-rect.left)*g.W/rect.width,y=(e.clientY-rect.top)*g.H/rect.height;
    if(x<0||x>g.W-74||y<22||y>302)return;
    var i=Math.max(g.start,Math.min(g.end,g.start+Math.floor(x/g.dx))),price=g.hi-(y-22)/280*g.range;
    if(!Number.isFinite(price))return;
    if(fibAnchors.length===1&&Math.abs(price-fibAnchors[0].price)<1e-12){chartNotice('Pick a different price for the second anchor.');return;}
    fibAnchors.push({index:i,price:price});
    if(fibAnchors.length===2){fibDrawing=false;chartNotice('Fibonacci anchors placed. Change levels and styling in Indicators & tools.');}
    else chartNotice('Select the second anchor on the price chart.');
    redrawChart();
  });
  syncChartToolbar();
  // Identical price-scale geometry, colours and axes on every replay pane.
  var replaySkin={bg:'#141415',up:'#26a69a',down:'#ef5350',grid:'#292929',axis:'#a6a6aa'};
  function replayFrame(W,H,B,X,Y,hi,lo){
    var out='<rect width="100%" height="100%" fill="'+replaySkin.bg+'"/>';
    for(var j=0;j<=4;j++){var v=hi-(hi-lo)*j/4;out+='<path d="M0 '+Y(v)+'H'+(W-74)+'" stroke="'+replaySkin.grid+'"/><text x="'+(W-67)+'" y="'+(Y(v)+4)+'" font-size="10" fill="'+replaySkin.axis+'">'+v.toPrecision(6)+'</text>';}
    var step=Math.max(1,Math.ceil(B.length/Math.max(2,Math.floor((W-74)/100))));
    for(var i=0;i<B.length;i+=step){var x=X(i),d=new Date(B[i].time*1000).toISOString();out+='<path d="M'+x+' 22V302" stroke="'+replaySkin.grid+'"/><text x="'+Math.max(3,Math.min(W-130,x-15))+'" y="326" font-size="10" fill="'+replaySkin.axis+'">'+d.slice(5,10)+' '+d.slice(11,16)+'</text>';}
    return out+'<path d="M'+(W-74)+' 0V314M0 314H'+W+'" stroke="#363636"/>';
  }
  function replayCandle(b,x,dx,Y){var c=b.close>=b.open?replaySkin.up:replaySkin.down;return '<path d="M'+x+' '+Y(b.high)+'V'+Y(b.low)+'" stroke="'+c+'"/><rect data-replay-candle="true" x="'+(x-dx*.31)+'" y="'+Y(Math.max(b.open,b.close))+'" width="'+dx*.62+'" height="'+Math.max(1,Math.abs(Y(b.open)-Y(b.close)))+'" fill="'+c+'"/>';}
  function replayLast(b,W,Y){var c=b.close>=b.open?replaySkin.up:replaySkin.down,y=Y(b.close);return '<path data-last-price="true" d="M0 '+y+'H'+(W-74)+'" stroke="'+c+'" stroke-dasharray="3 3" opacity=".8"/><rect x="'+(W-74)+'" y="'+(y-9)+'" width="74" height="18" rx="2" fill="'+c+'"/><text x="'+(W-68)+'" y="'+(y+3.5)+'" font-size="10" fill="#fff">'+b.close.toPrecision(6)+'</text>';}
  function paintDesk(r){
    paintKpis(r);
    var B=r.bars,A=r.account,T=r.trades,slider=$('#deskCursor');
    if(chartData!==r){chartData=r;fibAnchors=[];fibDrawing=false;chartGeometry=null;maCache=null;chartNotice('');}syncChartToolbar();
    $('#seriesName').textContent=r.market+' · '+r.frame+' · '+B.length+' candles';
    $('#deskMetrics').innerHTML=[['Trades',T.length],['Return',A?(A.ret*100).toFixed(2)+'%':'—'],['Win rate',T.length?(100*T.filter(function(t){return t.R>0;}).length/T.length).toFixed(1)+'%':'—'],['Drawdown',A?(100*A.maxDD).toFixed(2)+'%':'—']].map(function(d){return '<span>'+d[0]+'<b>'+d[1]+'</b></span>';}).join('');
    $('#fillStatus').textContent='';
    slider.hidden=false;slider.min=0;slider.max=B.length-1;slider.value=B.length-1;
    slider.oninput=function(){
      var end=+slider.value, W=Math.max(260,$('#priceDesk').clientWidth),H=340,n=Math.min(110,Math.floor((W-74)/7)),start=Math.max(0,end-n+1);
      var part=B.slice(start,end+1),prices=part.flatMap(function(b){return [b.low,b.high];});
      var overlays=chartPrefs.script?(r.overlays||[]).map(function(line,index){return {values:line,color:index?'#FCFCFC':chartPrefs.scriptColor,width:chartPrefs.scriptWidth};}):[];
      if(chartPrefs.ma){
        if(!maCache||maCache.bars!==B||maCache.period!==chartPrefs.period||maCache.type!==chartPrefs.maType)maCache={bars:B,period:chartPrefs.period,type:chartPrefs.maType,values:CT.average(B,chartPrefs.maType,chartPrefs.period)};
        overlays.push({values:maCache.values,color:chartPrefs.maColor,width:chartPrefs.maWidth,ma:true});
      }
      overlays.forEach(function(line){prices.push(...line.values.slice(start,end+1).filter(Number.isFinite));});
      var anchors=chartPrefs.fib?(chartPrefs.fibMode==='auto'?CT.autoAnchors(B,end,chartPrefs.lookback):fibAnchors.filter(function(a){return a.index<=end;})):null;
      var fibLevels=anchors&&anchors.length===2?CT.retracements(anchors,chartPrefs.levels,chartPrefs.reverse):[];
      fibLevels.forEach(function(f){prices.push(f.price);});
      var lo=Math.min(...prices),hi=Math.max(...prices),range=hi-lo||1;
      var dx=(W-74)/n,X=function(i){return (i-start+.5)*dx;},Y=function(p){return 22+280*(hi-p)/range;};
      chartGeometry={W:W,H:H,dx:dx,start:start,end:end,hi:hi,range:range};
      var svg='<svg class="replay-canvas" role="img" aria-label="Price candles and simulated fills with optional indicator overlays" viewBox="0 0 '+W+' '+H+'">'+replayFrame(W,H,part,i=>X(start+i),Y,hi,lo);
      if(chartPrefs.fibFill&&fibLevels.length>1){
        var sorted=fibLevels.slice().sort(function(a,b){return a.price-b.price;});
        for(var fi=1;fi<sorted.length;fi++){var top=Y(sorted[fi].price),bottom=Y(sorted[fi-1].price);svg+='<rect data-fib-zone="true" x="0" y="'+top+'" width="'+(W-74)+'" height="'+(bottom-top)+'" fill="'+chartPrefs.fibColor+'" opacity="'+(fi%2?.055:.025)+'"/>';}
      }
      part.forEach(function(b,i){svg+=replayCandle(b,X(start+i),dx,Y);});
      overlays.forEach(function(line){
        var points=[],flush=function(){if(points.length>1)svg+='<polyline '+(line.ma?'data-ma-line="true"':'data-script-line="true"')+' stroke="'+line.color+'" fill="none" stroke-width="'+line.width+'" points="'+points.join(' ')+'"/>';points=[];};
        part.forEach(function(_,i){var v=line.values[start+i];if(!Number.isFinite(v)){flush();return;}points.push(X(start+i)+','+Y(v));});flush();
      });
      fibLevels.forEach(function(f){
        var y=Y(f.price);
        svg+='<path data-fib-level="'+f.level+'" d="M0 '+y+'H'+(W-74)+'" fill="none" stroke="'+chartPrefs.fibColor+'" stroke-width="'+chartPrefs.fibWidth+'" stroke-opacity=".85"/>';
        if(chartPrefs.fibLabels)svg+='<text data-fib-label="true" x="5" y="'+Math.max(12,y-4)+'" font-size="10" fill="'+chartPrefs.fibColor+'">'+(f.level*100).toFixed(1).replace(/\.0$/,'')+'% · '+f.price.toPrecision(6)+'</text>';
      });
      if(anchors)anchors.forEach(function(a){if(a.index>=start&&a.index<=end)svg+='<circle data-fib-anchor="true" cx="'+X(a.index)+'" cy="'+Y(a.price)+'" r="4" fill="#151515" stroke="'+chartPrefs.fibColor+'" stroke-width="2"/>';});
      T.forEach(function(t){
        if(t.i>=start&&t.i<=end)svg+='<text text-anchor="middle" x="'+X(t.i)+'" y="'+(Y(B[t.i].low)+14)+'" fill="'+(t.dir>0?'#21C81D':'#FF5A4A')+'">'+(t.dir>0?'▲':'▼')+'</text>';
        if(t.j>=start&&t.j<=end)svg+='<text text-anchor="middle" x="'+X(t.j)+'" y="'+(Y(B[t.j].high)-4)+'" fill="#FCFCFC">×</text>';
      });
      $('#priceDesk').innerHTML='<div class="replay-pane-head"><span class="replay-pane-number">01</span><strong>'+esc(r.market)+' · '+esc(r.frame)+'</strong><span class="replay-pane-tag">BACKTEST</span></div><div class="replay-main-controls"><span>Historical execution</span><span> · '+B.length+' candles</span></div><div class="replay-main-status">Simulated fills · closed candles only</div>'+svg+replayLast(B[end],W,Y)+'<g class="main-crosshair" visibility="hidden"><path stroke="#aab1bf" stroke-dasharray="3 3"/><text x="6" y="310" fill="#d9dde5" font-size="10"></text></g></svg>';redrawComparisons();
      var bar=B[end];
      $('#deskInfo').textContent=day(bar.time)+' UTC · O '+bar.open+' H '+bar.high+' L '+bar.low+' C '+bar.close+' · ▲ Buy  ▼ Sell  × Exit';
    };
    slider.oninput();
  }

  // Independent comparison panes use real closed candles; no change to the tested strategy.
  var comparePanes=[],comparisonRestoring=false;
  function compareKey(){return ME&&ME.account?'astraea:comparison:v1:'+ME.account.u:null;}
  function saveComparisons(){if(comparisonRestoring||!compareKey())return;try{localStorage.setItem(compareKey(),JSON.stringify({count:comparePanes.length+1,split:Number($('#multiChartSplit').value),panes:comparePanes.map(p=>({market:p.market.value,tf:p.tf.value,ma:p.ma.checked,maType:p.maType.value,period:p.period.value,fib:p.fib.checked,zoom:p.zoom.value}))}));}catch(e){}}
  function restoreComparisons(){var v;try{v=JSON.parse(localStorage.getItem(compareKey())||'null');}catch(e){return;}if(!v||![1,2,3,4].includes(v.count)||!Array.isArray(v.panes))return;comparisonRestoring=true;try{$('#multiChartSplit').value=Math.max(30,Math.min(70,Number(v.split)||50));$('#multiChartGrid').style.setProperty('--compare-split','calc('+$('#multiChartSplit').value+'% - 4px)');$('#multiChartLayout').value=String(v.count);$('#multiChartLayout').onchange();comparePanes.forEach(function(p,i){var q=v.panes[i];if(!q)return;for(var k of ['market','tf','maType','zoom'])if(Array.from(p[k].options).some(o=>o.value===q[k]))p[k].value=q[k];p.period.value=Math.max(2,Math.min(500,Number(q.period)||20));p.ma.checked=q.ma===true;p.fib.checked=q.fib===true;p.button.click();});}finally{comparisonRestoring=false;}}
  function compareCutoff(){var c=$('#deskCursor');return chartData&&chartData.bars&&chartData.bars[+c.value]?chartData.bars[+c.value].time+(ST.TF_SEC[chartData.frame]||3600):Math.floor(Date.now()/1000);}
  function drawComparison(p){
    if(!p.bars)return;
    var cutoff=compareCutoff(),sec=ST.TF_SEC[p.tf.value]||3600;
    var B=p.bars.filter(function(b){return b.time+sec<=cutoff;}).slice(-Number(p.zoom.value));
    if(!B.length){p.plot.replaceChildren();p.status.textContent='No loaded candles at this replay point. Load again.';return;}
    var full=p.bars.filter(b=>b.time+sec<=cutoff),period=Math.max(2,Math.min(500,Math.round(Number(p.period.value)||20))),avg=p.ma.checked?CT.average(full,p.maType.value,period).slice(-B.length):[],anchors=p.fib.checked?CT.autoAnchors(full,full.length-1,Math.min(80,full.length)):null,levels=anchors&&anchors.length===2?CT.retracements(anchors,[0,.236,.382,.5,.618,.786,1],false):[];
    var prices=B.flatMap(b=>[b.low,b.high]).concat(avg.filter(Number.isFinite),levels.map(f=>f.price));
    var W=Math.max(260,p.plot.clientWidth),H=340,lo=Math.min(...prices),hi=Math.max(...prices),range=hi-lo||1,dx=(W-74)/B.length;
    var Y=v=>22+280*(hi-v)/range;
    var svg='<svg class="replay-canvas" role="img" aria-label="Comparison price candles" viewBox="0 0 '+W+' '+H+'">'+replayFrame(W,H,B,i=>(i+.5)*dx,Y,hi,lo);
    B.forEach(function(b,i){svg+=replayCandle(b,(i+.5)*dx,dx,Y);});
    levels.forEach(function(f){svg+='<path d="M0 '+Y(f.price)+'H'+(W-74)+'" stroke="#a99ac7" stroke-opacity=".65" stroke-dasharray="4 3"/><text x="5" y="'+(Y(f.price)-3)+'" font-size="10" fill="#c6b4ec">'+f.level+'</text>';});
    if(p.ma.checked){var points=avg.map((v,i)=>Number.isFinite(v)?((i+.5)*dx)+','+Y(v):null).filter(Boolean);if(points.length>1)svg+='<polyline fill="none" stroke="#d7b45d" stroke-width="1.4" points="'+points.join(' ')+'"/>';}
    p.plot.innerHTML=svg+replayLast(B[B.length-1],W,Y)+'<g class="compare-crosshair" visibility="hidden"><path stroke="#aab1bf" stroke-dasharray="3 3"/><text x="6" y="310" fill="#d9dde5" font-size="10"></text></g></svg>';p.visibleBars=B;p.geometry={W:W,H:H,dx:dx};p.status.textContent=B.length+' visible closed candles · '+new Date(B[B.length-1].time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  }
  function showCompareCursor(time){var g0=$('#priceDesk .main-crosshair'),geo=chartGeometry;if(g0&&geo&&chartData){var idx=time===null?-1:chartData.bars.findIndex(b=>b.time<=time&&time<b.time+(ST.TF_SEC[chartData.frame]||3600));if(idx<geo.start||idx>geo.end)g0.setAttribute('visibility','hidden');else{var x0=(idx-geo.start+.5)*geo.dx;g0.querySelector('path').setAttribute('d','M'+x0+' 22V302');g0.querySelector('text').textContent=day(chartData.bars[idx].time)+' · C '+chartData.bars[idx].close;g0.setAttribute('visibility','visible');}}comparePanes.forEach(function(p){var g=p.plot.querySelector('.compare-crosshair');if(!g||!p.visibleBars)return;var i=time===null?-1:p.visibleBars.findIndex(b=>b.time<=time&&time<b.time+(ST.TF_SEC[p.tf.value]||3600));if(i<0){g.setAttribute('visibility','hidden');return;}var x=(i+.5)*p.geometry.dx;g.querySelector('path').setAttribute('d','M'+x+' 22V302');var b=p.visibleBars[i];g.querySelector('text').textContent=new Date(b.time*1000).toISOString().slice(0,16).replace('T',' ')+' · C '+b.close.toPrecision(6);g.setAttribute('visibility','visible');});}
  function redrawComparisons(){comparePanes.forEach(drawComparison);}
  $('#priceDesk').addEventListener('pointermove',function(e){var svg=this.querySelector('svg'),g=chartGeometry;if(!svg||!g||!chartData)return;var rect=svg.getBoundingClientRect(),x=(e.clientX-rect.left)*g.W/rect.width,i=g.start+Math.floor(x/g.dx);showCompareCursor(i>=g.start&&i<=g.end?chartData.bars[i].time:null);});$('#priceDesk').addEventListener('pointerleave',()=>showCompareCursor(null));
  function makeComparison(index){
    var root=document.createElement('section');root.className='comparison-pane';root.setAttribute('aria-label','Comparison chart '+index);
    root.innerHTML='<div class="replay-pane-head"><span class="replay-pane-number">0'+index+'</span><strong>Comparison '+index+'</strong><span class="replay-pane-tag">REFERENCE</span></div><div class="comparison-controls"><select aria-label="Comparison market"></select><select aria-label="Comparison timeframe"></select><label><input type="checkbox"> MA</label><select aria-label="Moving average type"><option value="ema">EMA</option><option value="sma">SMA</option></select><input aria-label="Moving average period" type="number" value="20" min="2" max="500"><label><input type="checkbox" aria-label="Fibonacci"> Fib</label><select aria-label="Visible candles"><option value="40">40 bars</option><option value="80" selected>80 bars</option><option value="160">160 bars</option></select><button type="button" class="btn small">Load</button></div><div class="comparison-status" role="status">Choose a market and timeframe.</div><div class="comparison-plot"></div>';
    var selects=root.querySelectorAll('select'),p={root:root,market:selects[0],tf:selects[1],ma:root.querySelector('input[type=checkbox]'),maType:selects[2],period:root.querySelector('input[type=number]'),fib:root.querySelector('input[aria-label=Fibonacci]'),zoom:selects[3],button:root.querySelector('button'),status:root.querySelector('.comparison-status'),plot:root.querySelector('.comparison-plot'),bars:null,epoch:0};
    p.market.innerHTML=$('#mkt').innerHTML;p.tf.innerHTML=$('#tf').innerHTML;p.market.value=$('#mkt').value;p.tf.value=['15m','1h','4h'][index-2];if(!p.tf.value)p.tf.value=$('#tf').value;
    p.market.onchange=p.tf.onchange=function(){p.epoch++;p.bars=null;p.plot.replaceChildren();p.button.disabled=false;saveComparisons();p.button.click();};
    [p.ma,p.maType,p.period,p.fib,p.zoom].forEach(function(el){el.onchange=function(){saveComparisons();drawComparison(p);};});
    p.button.onclick=async function(){var epoch=++p.epoch,cut=compareCutoff(),sec=ST.TF_SEC[p.tf.value]||3600;p.button.disabled=true;p.status.textContent='Loading closed candles…';
      try{var rows=await fetchBars('sym='+encodeURIComponent(p.market.value)+'&tf='+encodeURIComponent(p.tf.value)+'&from='+Math.max(1,cut-400*sec)+'&to='+cut);
        if(epoch!==p.epoch)return;p.bars=ST.mergeBars([rows]).filter(b=>Number.isFinite(b.high)&&Number.isFinite(b.low)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)&&b.time+sec<=cut);drawComparison(p);
      }catch(e){if(epoch===p.epoch)p.status.textContent=e.message;}finally{if(epoch===p.epoch)p.button.disabled=false;}
    };
    p.plot.addEventListener('pointermove',function(e){var svg=p.plot.querySelector('svg');if(!svg||!p.visibleBars)return;var r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*p.geometry.W/r.width,i=Math.floor(x/p.geometry.dx);if(i<0||i>=p.visibleBars.length){showCompareCursor(null);return;}showCompareCursor(p.visibleBars[i].time);});
    p.plot.addEventListener('pointerleave',function(){showCompareCursor(null);});
    $('#comparisonCharts').append(root);if(typeof ResizeObserver==='function'){p.resize=new ResizeObserver(entries=>{var w=Math.round(entries[0].contentRect.width);if(w!==p.lastWidth){p.lastWidth=w;if(p.bars)drawComparison(p);}});p.resize.observe(p.plot);}return p;
  }
  $('#multiChartSplit').oninput=function(){$('#multiChartGrid').style.setProperty('--compare-split','calc('+this.value+'% - 4px)');};$('#multiChartSplit').onchange=saveComparisons;
  $('#multiChartLayout').onchange=function(){var n=Number(this.value);if(![1,2,3,4].includes(n))return;$('#multiChartGrid').dataset.count=String(n);$('#comparisonCharts').hidden=n===1;$('#multiChartSplit').hidden=n===1;
    while(comparePanes.length>n-1){var p=comparePanes.pop();p.epoch++;if(p.resize)p.resize.disconnect();p.root.remove();}
    while(comparePanes.length<n-1){var p=makeComparison(comparePanes.length+2);comparePanes.push(p);if(!comparisonRestoring)p.button.click();}
    saveComparisons();redrawChart();
  };

  var chartWidth=0,chartFrame=0;
  if(typeof ResizeObserver==='function')new ResizeObserver(function(entries){var w=Math.round(entries[0].contentRect.width);if(w<260||w===chartWidth)return;chartWidth=w;cancelAnimationFrame(chartFrame);chartFrame=requestAnimationFrame(function(){var slider=$('#deskCursor');if(!slider.hidden&&typeof slider.oninput==='function')slider.oninput();});}).observe($('#priceDesk'));
  $('#plotTest').onclick=async function(){
    var status=$('#plotStatus'),button=this;
    if(button.disabled||$('#run').disabled)return;
    button.disabled=true;
    try{
      // the last test's candles, or the setup's own when nothing has run yet
      if(!last||!last.bars){var key=fingerprint(),mk=$('#mkt').value,fr=$('#tf').value;status.textContent='Loading candles…';var got=await candles(mk,fr,$('#n').value);if(key!==fingerprint())throw Error('The setup changed while the candles loaded. Try again.');last={bars:got,market:mk,frame:fr};}
      if(last.tickSource)throw Error('Use a candle test for custom indicators.');
      var B=last.bars,frame=$('#plotFrame').value||last.frame;
      var studyResult=study($('#plotSource').value,B,ST.TF_SEC[last.frame],ST.TF_SEC[frame]);
      var r=ST.run(B,Object.assign({},readForm(),{rule:'signals',p:{},targetMode:'fixed-r'}),studyResult.signals);
      if(r.error)throw Error(r.error);
      Object.assign(r,{bars:B,market:last.market,frame:last.frame,n:B.length,t0:B[0].time,t1:B[B.length-1].time,overlays:studyResult.lines});
      last=r;render(r);wireTradeFilters();paintDesk(r);if(r.account)bindReturns(r.account.curve,B);
      $('#challengeStatus').textContent='';
      status.textContent='Crossover · '+frame+' · first line blue, second amber. Results use this temporary study. Save and export still use Setup.';
    }catch(e){if(last&&!last.trades)last=null;status.textContent=e.message;}finally{button.disabled=false;}
  };
  $('#brokerTime').value=new Date(Date.now()-7200000).toISOString().slice(0,16);
  $('#brokerTest').onclick=async function(){
    var info=$('#brokerStatus'),symbol=$('#brokerSymbol').value.trim(),from=Date.parse($('#brokerTime').value+'Z'),old=fingerprint();
    var chunks=+$('#tickSpan').value;
    if($('#tf').value!=='1m'){info.textContent='Ticks are tested on 1-minute candles: set the timeframe to 1 minute in Setup, then fetch.';return;}
    if(![1,2,4,8].includes(chunks)||!Number.isFinite(from)||from+chunks*5400000>Date.now()){info.textContent='The window must end in the past: choose an earlier start or a shorter span.';return;}
    this.disabled=true;info.textContent='Loading historical quotes…';
    try{
      var data,csv='',source;
      for(var chunk=0;chunk<chunks;chunk++){
        info.textContent='Loading quote window '+(chunk+1)+' of '+chunks+'…';
        data=await api({action:'ticks',symbol:symbol,from:from+chunk*5400000});
        if(chunk&&source!==data.source)throw Error('Broker source changed. Retry.');
        source=data.source;
        if($('#brokerSymbol').value.trim()!==symbol||chunks!==+$('#tickSpan').value||Date.parse($('#brokerTime').value+'Z')!==from)throw Error('Window changed. Retry.');
        if(!data.csv.startsWith('time_ms,bid,ask\n'))throw Error('No ticks in window '+(chunk+1)+'.');
        csv+=chunk?data.csv.slice(data.csv.indexOf('\n')):data.csv;
        if(csv.length>12000000)throw Error('Choose a shorter window (12 MB limit).');
      }
      if(old!==fingerprint()||$('#run').disabled)throw Error('Setup changed or another test started. Retry.');
      var parsed=ST.readQuotes(csv,60);
      if(parsed.bars.length!==90*chunks-2)throw Error('Incomplete session. Choose an active market window.');
      info.textContent=data.source+' · '+data.symbol+' · '+day(from/1000)+' UTC · '+parsed.bars.length+' complete minutes after trimming edges.';
      run(new File([csv],'broker.csv',{type:'text/csv'}),'cTrader '+data.source+' · '+data.symbol);
    }catch(e){info.textContent=e.message;}finally{this.disabled=false;}
  };
  $('#fillFile').onchange=async function(){
    var file=this.files[0],info=$('#fillStatus'),r=last;
    if(!file)return;
    this.value='';
    try{
      if(!r||!r.trades.length)throw Error('Run a test with completed trades first.');
      if(file.size>5000000)throw Error('Use a CSV under 5 MB.');
      var rows=(await file.text()).trim().split(/\r?\n/);
      if(last!==r)return;
      if(rows.shift().trim().toLowerCase()!=='time_ms,side,entry,exit')throw Error('Expected time_ms,side,entry,exit');
      var maxEntry=0,maxExit=0,different=0,first=0;
      rows.forEach(function(row,i){
        var fields=row.split(',').map(function(x){return x.trim().toLowerCase();}),t=r.trades[i];
        if(fields.length!==4||!/^\d{13}$/.test(fields[0])||!['buy','sell'].includes(fields[1])||!fields.slice(2).every(function(x){return Number.isFinite(+x)&&+x>0;}))throw Error('Invalid CSV line '+(i+2));
        if(!t)return;
        var de=Math.abs(+fields[2]-t.entry),dx=Math.abs(+fields[3]-t.exit);
        maxEntry=Math.max(maxEntry,de);maxExit=Math.max(maxExit,dx);
        if(de>1e-9||dx>1e-9||+fields[0]!==Math.round(t.t0*1000)||fields[1]!== (t.dir>0?'buy':'sell')){different++;if(!first)first=i+1;}
      });
      info.textContent='Compared '+Math.min(rows.length,r.trades.length)+' rows · '+different+' differences'+(first?' starting at trade '+first:'')+' · '+Math.abs(rows.length-r.trades.length)+' unmatched · max entry / exit price differences '+maxEntry.toPrecision(5)+' / '+maxExit.toPrecision(5)+'. Costs and exit times excluded.';
    }catch(e){info.textContent=e.message;}
  };
  // The tabs (17 Dec 2026): Test, Tools, Challenge, Saved. A tab hides the cards of the others; a sub-menu picks one view (Test) or opens one tool.
  var TABS=['test','tools','challenge','saved','saturn-library'], tabNow='test', subNow='setup', G=$('#athosGrid'), phone=window.matchMedia('(max-width: 960px)');
  var urlSync=false, prevTab='test', workflowLayout=false, deskMode='chart', resultSection=null;
  var saturnLibraryReturn='test',saturnLibraryRequest=0,saturnLibraryMount=null;
  var workflow=$('.run-workflow'), evidence=$('#studioEvidence'), runMain=$('#setup .run-main');
  var desktopMounts=[
    [workflow,$('#deskWorkflowAnchor').parentElement,$('#deskWorkflowAnchor').nextElementSibling],
    [evidence,$('#desktopDiagnostics'),null],
    [$('#runs'),$('#desktopDiagnostics'),null],
    [$('#asof'),$('#desktopDiagnostics'),null],
    [$('#kpis'),$('#out').parentElement,$('#out')],
    [$('#sub-test [data-sub=chart]'),$('#sub-test'),$('#sub-test [data-sub=results]')],
    [$('#workflowRun'),$('#sub-test'),null],
    [runMain,$('#setup'),$('#setupRunAnchor').nextElementSibling]
  ].map(function(x){return {el:x[0],dest:x[1],before:x[2],home:x[0].parentElement,next:x[0].nextElementSibling};});
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function deskSelect(name){
    deskMode=name; G.dataset.deskMode=name;
    document.querySelectorAll('#sub-test button[data-sub]').forEach(function(b){
      b.setAttribute('aria-pressed',String(b.dataset.sub===name));
    });
  }
  function applyDesktopLayout(){
    const desktop=!phone.matches;
    if(workflowLayout===desktop)return;
    const active=document.activeElement;
    workflowLayout=desktop;
    desktopMounts.forEach(function(m){(desktop?m.dest:m.home).insertBefore(m.el,desktop?m.before:m.next);});
    if(desktop)deskSelect(subNow==='setup'?'chart':subNow);
    else if(subNow==='trades'||subNow==='diagnostics'){subNow='results';if(tabNow==='test')athosGo('test',subNow,true);}
    if(active?.isConnected&&active!==document.activeElement&&active.offsetParent!==null)active.focus({preventScroll:true});
  }
  // Start with the frequent inputs expanded; touch layouts retain the original form.
  if(!phone.matches)document.querySelectorAll('#setup :is([data-section=exits],[data-section=risk])').forEach(function(d){d.open=false;});
  phone.addEventListener('change',applyDesktopLayout);
  function dropSaturnLibrary(){saturnLibraryRequest++;saturnLibraryMount?.dispose();saturnLibraryMount=null;$('#saturnLibraryFiles').replaceChildren();$('#saturnLibraryError').hidden=true;}
  function loadSaturnLibrary(){
    if(ME?.account?.u!=='owner'||tabNow!=='saturn-library')return;
    dropSaturnLibrary();
    const request=saturnLibraryRequest,host=$('#saturnLibraryFiles'),error=$('#saturnLibraryError');
    const canRead=()=>request===saturnLibraryRequest&&tabNow==='saturn-library'&&ME?.account?.u==='owner';
    const library=saturnLibraryMount=window.AureumCompanionLibrary?.mountFiles({panel:host,api,name:'Saturn',account:'owner',canRead});
    if(!library){error.hidden=false;error.textContent='The private library did not load. Reload Astraea to try again.';return;}
    library.load().catch(function(e){if(!canRead())return;host.replaceChildren();error.hidden=false;error.textContent=e.status===401||e.status===403?'Sign in again to open your private library.':'The private library could not be loaded. Select Refresh documents to try again.';});
  }
  function athosGo(tab, sub, noScroll){
    if(TABS.indexOf(tab)<0||(tab==='saturn-library'&&ME?.account?.u!=='owner'))tab='test';
    const entering=tab==='saturn-library'&&tabNow!==tab;
    if(entering)saturnLibraryReturn=tabNow;
    if(tabNow==='saturn-library'&&tab!=='saturn-library')dropSaturnLibrary();
    tabNow=tab; if(tab==='test')subNow=sub||subNow;
    $('#inspectorToggle').hidden=tab!=='test';
    if(tab==='test'&&sub==='setup')setInspector(true);
    updateContext();
    $('#workspaceView').textContent={test:'Backtest workspace',tools:'Research and development',challenge:'Challenge',saved:'Strategy library','saturn-library':'Saturn Library'}[tab];
    if(tab!==prevTab){G.classList.remove('swap'); void G.offsetWidth; G.classList.add('swap');} prevTab=tab;
    $('#app').dataset.view=tab; G.dataset.sub=subNow;
    document.querySelectorAll('[data-tab]').forEach(function(el){if(el.getAttribute('role')==='tab')return; el.hidden=el.dataset.tab!==tab;});
    document.querySelectorAll('.at-main [role=tab]').forEach(function(b){var on=b.dataset.tab===tab;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1; if(on)G.setAttribute('aria-labelledby',b.id);});
    document.querySelectorAll('.at-sub').forEach(function(n){n.hidden=n.dataset.for!==tab;});
    document.querySelectorAll('#sub-test button[data-sub]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.sub===subNow);});
    if(tab==='test'&&workflowLayout){
      const mode=subNow==='setup'?'chart':subNow;
      if(mode!=='chart'&&$('#app').dataset.chartFocus==='yes')setInspector(true);
      deskSelect(mode);
      if(mode==='trades')resultSection?.('trades',true);
      else if(mode==='results'&&$('#out [data-go=trades][aria-pressed=true]'))resultSection?.('top',true);
      if(sub==='setup'&&!noScroll){
        const target=$('#setup summary');target?.focus({preventScroll:true});
        $('#setup').scrollIntoView({block:'nearest',behavior:motion.matches?'auto':'smooth'});
      }else if(sub&&!noScroll){
        $('.astraea-pagehead').scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
      }
    }
    if(entering)loadSaturnLibrary();
    if(urlSync){try{history.replaceState(null,'',tab==='test'?(subNow==='setup'?location.pathname+location.search:'#'+subNow):tab==='tools'&&selectedTool?'#tool-'+selectedTool:'#'+tab);}catch(e){}}
    if(!noScroll&&phone.matches)window.scrollTo({top:Math.max(0,$('#athosTabs').getBoundingClientRect().top+window.scrollY-8)});
  }
  var PRESETS=[['xau','1h','cross'],['nas100','15m','rsi'],['eurusd','1h','donch'],['xau','15m','sweep']];
  document.querySelectorAll('[data-preset]').forEach(function(b){b.onclick=function(){
    var q=PRESETS[+b.dataset.preset]; $('#mkt').value=q[0]; $('#tf').value=q[1]; $('#rule').value=q[2];
    $('#rule').dispatchEvent(new Event('change')); $('#run').click(); }; });
  window.athosGo=athosGo;
  buildWhatIf();
  document.addEventListener('keydown',function(e){ if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey){var b=$('#run'); if(b&&!b.disabled&&tabNow==='test'){e.preventDefault(); b.click();}} });
  function closeSaturnLibrary(){
    if(tabNow!=='saturn-library')return;
    athosGo(saturnLibraryReturn,null,true);
    $('#tab-'+saturnLibraryReturn)?.focus({preventScroll:true});
  }
  $('#saturnLibraryClose').onclick=closeSaturnLibrary;
  $('#saturnLibraryReload').onclick=loadSaturnLibrary;
  $('#saturnLibraryWorkspace').addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSaturnLibrary();}});
  document.querySelectorAll('.at-main [role=tab]').forEach(function(b,_,tabs){
    b.onclick=function(){athosGo(b.dataset.tab);if(b.id==='tab-saturn-library'&&tabNow==='saturn-library')$('#saturnLibraryTitle').focus();};
    b.onkeydown=function(e){const all=Array.from(tabs).filter(x=>!x.hidden),i=all.indexOf(b);var n; if(e.key==='Home')n=all[0]; else if(e.key==='End')n=all[all.length-1]; else {var k=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0; if(!k)return; n=all[(i+k+all.length)%all.length];} if(!n||n.tagName==='A')return; n.focus(); athosGo(n.dataset.tab,null,true); e.preventDefault();};
  });
  document.querySelectorAll('#sub-test button[data-sub]').forEach(function(b){b.onclick=function(){athosGo('test',b.dataset.sub);};});
  $('#openPineRunResults').onclick=function(){athosGo('test','results',true);$('#sub-test [data-sub=results]').focus();};
  $('#deskOpenCoverage').onclick=function(){athosGo('test','results',true);const d=$('#runEvidence');if(d){d.open=true;d.querySelector('summary').focus();}};
  var selectedTool=null;
  document.querySelectorAll('#toolWorkArea > details').forEach(function(p){p.addEventListener('toggle',function(){if(!p.hidden&&!p.open)p.open=true;});});
  function openTool(id,quiet){
    var el=document.getElementById(id==='openPython'?'pythonWorkbench':id);
    if(!el||!el.hasAttribute('data-tool-pane'))return;
    selectedTool=id;
    if(tabNow!=='tools')athosGo('tools',null,true);
    $('#toolWelcome').hidden=true; $('#toolOverview').hidden=false;
    $('#tools').dataset.activeTool=el.id;
    document.querySelectorAll('#toolWorkArea > [data-tool-pane]').forEach(function(p){
      p.hidden=p!==el;
      if(p===el&&p.tagName==='DETAILS')p.open=true;
    });
    var tile=document.querySelector('#toolsGrid [data-open="'+id+'"]');
    $('#activeToolName').textContent=tile?tile.querySelector('b').textContent:'Research tool';
    document.querySelectorAll('[data-open]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.open===id);});
    if(urlSync){try{history.replaceState(null,'','#tool-'+id);}catch(e){}}
    if(!quiet&&phone.matches){$('.research-content').scrollIntoView({block:'start'});}
  }
  function showToolOverview(){
    selectedTool=null; delete $('#tools').dataset.activeTool;
    $('#toolWelcome').hidden=false; $('#toolOverview').hidden=true; $('#activeToolName').textContent='Overview';
    document.querySelectorAll('#toolWorkArea > [data-tool-pane]').forEach(function(p){p.hidden=true;});
    document.querySelectorAll('[data-open]').forEach(function(b){b.setAttribute('aria-pressed','false');});
    setCatalogue(true);
    if(urlSync){try{history.replaceState(null,'','#tools');}catch(e){}}
  }
  function setResearchFocus(focus){
    $('#tools').dataset.focus=focus?'yes':'no';
    $('#researchFocus').setAttribute('aria-expanded',String(!focus));
    $('#researchFocus').textContent=focus?'Show catalogue':'Hide catalogue';
  }
  $('#researchFocus').onclick=function(){setResearchFocus($('#tools').dataset.focus!=='yes');};
  $('#toolOverview').onclick=function(){setResearchFocus(false);showToolOverview();$('#toolSearch').focus();};
  document.querySelectorAll('[data-open]').forEach(function(btn){btn.onclick=function(){openTool(btn.dataset.open);};});
  // Filter only the tool launcher, not form values or the current test.
  $('#toolSearch').addEventListener('input',function(e){
    e.stopPropagation();
    var query=this.value.trim().toLowerCase(), visible=0;
    document.querySelectorAll('#toolsGrid .tool-group').forEach(function(group){
      var count=0;
      group.querySelectorAll('.tt-tile').forEach(function(tile){
        var match=!query||(tile.textContent+' '+group.querySelector('h3').textContent).toLowerCase().includes(query);
        tile.hidden=!match; if(match){count++;visible++;}
      });
      group.hidden=count===0;
    });
    $('#toolSearchStatus').textContent=visible?visible+' tool'+(visible===1?'':'s')+' available':'No matching tools. Try another search.';
  });
  $('#toolSearch').addEventListener('search',function(){this.dispatchEvent(new Event('input'));});
  function setCatalogue(open){
    $('#toolsGrid').hidden=!open;
    $('#toggleCatalogue').setAttribute('aria-expanded',open);
    $('#toggleCatalogue').textContent=open?'Hide catalogue':'Show catalogue';
    $('#toolSearchStatus').hidden=!open;
  }
  $('#toggleCatalogue').onclick=function(){setCatalogue($('#toolsGrid').hidden);};
  $('#toolSearch').addEventListener('focus',function(){setCatalogue(true);});
  function updateContext(){
    var market=$('#mkt'),rule=$('#rule'),tf=$('#tf'),risk=$('#riskPct');
    $('#contextRule').textContent=$('#executionEngine').value==='pine'?'Pine source':rule.selectedOptions[0]?.textContent||'Current strategy';
    $('#contextMarket').textContent=market.selectedOptions[0]?.textContent||'Market —';
    $('#contextFrame').textContent=tf.selectedOptions[0]?.textContent||'Timeframe —';
    $('#contextRisk').textContent=$('#executionEngine').value==='pine'&&pineExecutionOptions().scriptFirst?'Script risk':risk.value?'Risk '+risk.value+'%':'Risk —';
  }
  function setInspector(open){
    $('#app').dataset.inspector=open?'open':'closed';
    if(open){$('#app').dataset.chartFocus='no';$('#chartFocus').setAttribute('aria-pressed','false');$('#chartFocus').textContent='Focus chart';}
    $('#inspectorToggle').setAttribute('aria-expanded',String(open));
    $('#inspectorToggle').textContent=open?'Hide settings':'Show settings';
  }
  setInspector(true);
  $('#chartFocus').onclick=function(){var focus=$('#app').dataset.chartFocus!=='yes';$('#app').dataset.chartFocus=focus?'yes':'no';this.setAttribute('aria-pressed',String(focus));this.textContent=focus?'Exit focus':'Focus chart';setInspector(!focus);};
  $('#inspectorToggle').onclick=function(){if(phone.matches){setInspector(true);athosGo('test','setup');return;}setInspector($('#app').dataset.inspector==='closed');};
  var sidebarToggle=$('#sidebarToggle');
  function setSidebar(collapsed){
    $('#app').dataset.sidebar=collapsed?'collapsed':'open';
    sidebarToggle.setAttribute('aria-expanded',String(!collapsed));
    sidebarToggle.title=collapsed?'Expand workspace navigation':'Collapse workspace navigation';
  }
  sidebarToggle.onclick=function(){setSidebar($('#app').dataset.sidebar!=='collapsed');};
  setSidebar(false);
  document.querySelectorAll('.at-main button,.at-main a').forEach(function(el){el.setAttribute('aria-label',el.textContent.trim());el.title=el.textContent.trim();});
  var commandDialog=$('#commandDialog'),commandSearch=$('#commandSearch'),commandResults=$('#commandResults'),commandPrevious=null;
  var commandItems=[['Backtest','test'],['Research','tools'],['Strategy library','saved']].map(function(x){return {name:x[0],go:function(){athosGo(x[1]);}};});
  document.querySelectorAll('#toolsGrid [data-open]').forEach(function(el){commandItems.push({name:el.querySelector('b').textContent,go:function(){setResearchFocus(false);openTool(el.dataset.open);}});});
  function filterCommands(){
    var q=commandSearch.value.trim().toLowerCase();commandResults.replaceChildren();
    commandItems.filter(function(x){return x.name.toLowerCase().includes(q);}).forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x.name;b.onclick=function(){commandDialog.close();x.go();};commandResults.append(b);});
    if(!commandResults.children.length)commandResults.textContent='No matching commands';
  }
  function showCommands(){if($('#app').hidden||commandDialog.open)return;commandPrevious=document.activeElement;commandSearch.value='';filterCommands();commandDialog.showModal();commandSearch.focus();}
  $('#commandOpen').onclick=showCommands;$('#commandClose').onclick=function(){commandDialog.close();};
  commandSearch.oninput=filterCommands;commandSearch.onkeydown=function(e){if(e.key==='Enter'&&commandResults.firstElementChild){e.preventDefault();commandResults.firstElementChild.click();}else if(e.key==='ArrowDown'&&commandResults.firstElementChild){e.preventDefault();commandResults.firstElementChild.focus();}};
  commandDialog.addEventListener('close',function(){if(commandPrevious&&commandPrevious.isConnected)commandPrevious.focus();});
  document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('#app').hidden){e.preventDefault();showCommands();}});
  $('#terminalRun').onclick=function(){athosGo('test','setup',true);$('#run').click();};
  $('#workflowRun').onclick=function(){if(!$('#run').disabled)$('#terminalRun').click();};
  $('#contextSetup').onclick=function(){setInspector(true);athosGo('test','setup');};
  $('#contextSaved').onclick=function(){athosGo('saved');};
  ['mkt','rule','tf','riskPct'].forEach(function(id){['input','change'].forEach(function(event){$('#'+id).addEventListener(event,updateContext);});});

  var HASH={setup:['test','setup'],studio:['test','chart'],chart:['test','chart'],out:['test','results'],results:['test','results'],trades:['test',phone.matches?'results':'trades'],diagnostics:['test',phone.matches?'results':'diagnostics'],tools:['tools'],advanced:['tools'],research:['tools'],challenge:['challenge'],limits:['challenge'],saved:['saved'],strategies:['saved'],'saturn-library':['saturn-library']};
  function fromHash(){var h=(location.hash||'').slice(1),m=HASH[h];if(h.startsWith('tool-')){var id=h.slice(5);if(document.querySelector('#toolsGrid [data-open="'+CSS.escape(id)+'"]')){openTool(id,true);return;}}if(m){athosGo(m[0],h==='trades'||h==='diagnostics'?(phone.matches?'results':h):m[1],true);if(h==='tools'){showToolOverview();return;}if(h==='advanced'||h==='research'){openTool(h,true);return;}var el=document.getElementById(h);if(el){for(var p=el;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;el.scrollIntoView({block:'start'});}}}
  applyDesktopLayout(); window.addEventListener('hashchange',fromHash); athosGo('test','setup',true); fromHash(); urlSync=true;
  $('#applyDraft').addEventListener('click',function(){athosGo('test','setup');});
  var strategyPythonController = null;
  function run(file,brokerLabel,quoteStatus,stayOnChart) {
    if (!(file instanceof File)) file=null;
    S = readForm(); var snap=S, key=fingerprint(), py=isPy(), code=$('#pycode').value, market=$('#mkt').value, tf=$('#tf').value, requestedBars=$('#n').value;
    var b=$('#run'), stop=$('#cancelPythonRun'), notice=$('#runCancelStatus');
    if (py && !$('#pyTrust').checked) { const message='Review the Python code, then check the trust box before running it.'; if(quoteStatus)quoteStatus.textContent=message;else{runFail(message);if(workflowLayout&&$('#app').dataset.inspector==='closed')setInspector(true);$('#pyTrust').focus();}return; }
    if (b.disabled || $('#optRun').disabled) { (quoteStatus||notice).textContent='Wait for the current test or optimisation to finish.';return; }
    var controller=strategyPythonController=new AbortController();stop.hidden=false;notice.textContent='';
    $('#runQuotes').disabled=b.disabled=true;b.textContent='Reading the candles…';$('#kpis').classList.add('busy');$('#kpis').setAttribute('aria-busy','true');hideRunErr();window.__t0=performance.now();paintStatus(null,true);
    if(py){PYCODE=code;clearScriptFailure('pycode');}
    var groups=null;
    var input=file?file.text().then(function(text){if(controller.signal.aborted)throw Error('Test cancelled.');var parsed=ST.readQuotes(text,ST.TF_SEC[tf]);groups=parsed.groups;return parsed.bars;}):
      candles(market,tf,requestedBars,function(got){b.textContent='Reading older candles… '+got.toLocaleString('en-GB');},{signal:controller.signal});
    return input.then(function (B) {
      if(controller.signal.aborted)throw Error('Test cancelled.');
      if (!py) return { B: B, r: ST.run(B, snap, null, groups) };
      b.textContent = 'Running your Python…';
      return window.CPPY.run(code, B, 'signals', controller.signal).then(function (sigs) { return { B: B, r: ST.run(B, snap, sigs, groups) }; });
    }).then(function (o) {
      if(controller.signal.aborted)throw Error('Test cancelled.');
      if(key!==fingerprint() || (py && code!==$('#pycode').value)) throw Error('Setup changed. Run the test again.');
      var B = o.B, r = o.r;
      r.bars=B; r.tickSource=!!file; r.quoteGroups=groups; r.market=file ? (typeof brokerLabel==='string'?brokerLabel:'Local bid/ask CSV · '+market) : market; r.frame=tf;
      if (r.error) { if(quoteStatus)quoteStatus.textContent=r.error;runFail(r.error); return; }
      r.n = B.length; r.t0 = B[0].time; r.t1 = B[B.length - 1].time; r.ms=Math.round(performance.now()-(window.__t0||performance.now())); r.key = key; r.requestedBars=file?null:requestedBars; r.companionRun={engine:py?'python':'native',feed:file?'quotes':'chart',market:market}; last = r; RUNS.unshift(r); RUNS=RUNS.slice(0,6); render(r); wireTradeFilters(); (function(o){o.classList.remove('fresh'); void o.offsetWidth; o.classList.add('fresh');})($('#out')); paintDesk(r); paintRuns(r); paintStatus(r,false); syncWhatIf(); updateStale(); hideRunErr(); if($('#staleBar').hidden)workspaceIdea?.('run',r); if(quoteStatus){
        quoteStatus.textContent='Results ready · '+(r.executionCount??r.trades.length)+' simulated executions.';
        if(tabNow==='tools'&&!$('#quotePanel').hidden){athosGo('test','results'); const summary=$('#out h2'); if(summary){summary.tabIndex=-1;summary.focus({preventScroll:true});}}
      }else if(tabNow==='test'&&(!stayOnChart||phone.matches))athosGo('test','results',true);
      $('#plotStatus').textContent=''; if(r.account) bindReturns(r.account.curve,B);
    }).catch(function(e){
      if(controller.signal.aborted){(quoteStatus||notice).textContent='Test cancelled. Existing results are unchanged.';paintStatus(last,false);return;}
      if(py)recordScriptFailure('pycode',code,e.message||String(e));if(quoteStatus)quoteStatus.textContent=e.message||String(e);runFail(e.message||String(e));
    }).finally(function(){strategyPythonController=null;stop.hidden=true;$('#runQuotes').disabled=b.disabled=false;b.textContent='Run the test';$('#kpis').classList.remove('busy');$('#kpis').removeAttribute('aria-busy');});
  }
  $('#cancelPythonRun').onclick=function(){ if (strategyPythonController) strategyPythonController.abort(); };
  $('#runQuotes').onclick=function(){
    var file=$('#quotes').files[0],status=$('#quoteReplayStatus');
    if(!file || file.size>12000000){status.textContent='Choose a CSV up to 12 MB.';return;}
    status.textContent='Reading local quotes…';
    run(file,null,status);
  };
  var editing = null, openedHistory = null, historyEpoch = 0, historyRows = [], writing = false;
  function versionOf(item) { return Number.isSafeInteger(item.revision) && item.revision > 0 ? item.revision : 1; }
  function findSaved(id) { return saved.find(function (item) { return item.id === id; }); }
  function syncSavedControls() {
    $('#save').disabled = writing;$('#quickSaveSetup').disabled=writing;
    $('#saveRevision').disabled = writing;
    $('#saveRevision').hidden = $('#editingVersion').hidden = !editing;
    $('#editingVersion').textContent = editing ? 'Editing version ' + editing.revision + ' of “' + editing.name + '”. A new version keeps the saved history; a new strategy makes a separate copy.' : '';
    $('#strategies').querySelectorAll('[data-load],[data-history],[data-del],[data-restore]').forEach(function (b) { b.disabled = writing; });
  }
  function libraryFacts(s) {
    var spec=s.spec||{}, rule=ST.RULES[spec.rule];
    return [rule?rule.name:spec.rule===PY?'Python':'',MARKETS.find(function(m){return m[0]===spec.market;})?.[1]||'',spec.frame||'',Number.isFinite(spec.riskPct)?spec.riskPct+'% risk':''].filter(Boolean).join(' · ');
  }
  function listSaved() {
    var query=$('#librarySearch').value.trim().toLowerCase(), mode=$('#librarySort').value;
    var rows=saved.filter(function(s){return !query||(s.name+' '+libraryFacts(s)).toLowerCase().includes(query);});
    if(mode==='name')rows.sort(function(a,b){return a.name.localeCompare(b.name);});
    else if(mode==='version')rows.sort(function(a,b){return versionOf(b)-versionOf(a)||a.name.localeCompare(b.name);});
    else rows.sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''));});
    $('#libraryCount').textContent=rows.length+' of '+saved.length+' strategies';
    $('#saved').innerHTML = rows.length ? rows.map(function (s) {
      var id = esc(s.id);
      return '<div><span><span>' + esc(s.name) + '</span> <small class="meta">v' + versionOf(s) + '</small><span class="library-facts">' + esc(libraryFacts(s)) + '</span></span><span><button class="btn small" type="button" data-load="' + id + '">Load</button><button class="btn small" type="button" data-history="' + id + '">History</button><button class="btn small" type="button" data-del="' + id + '">Delete</button></span></div>';
    }).join('') : '<p class="meta">'+(saved.length?'No matching strategies.':'Nothing saved yet.')+'</p>';
    syncSavedControls();
  }
  $('#librarySearch').addEventListener('input',function(e){e.stopPropagation();listSaved();});
  $('#librarySearch').addEventListener('search',function(){this.dispatchEvent(new Event('input'));});
  $('#librarySort').addEventListener('change',function(e){e.stopPropagation();listSaved();});
  function closeHistory() {
    openedHistory = null; historyRows = []; historyEpoch++;
    $('#history').hidden = true; $('#historyList').textContent = ''; $('#historyStatus').textContent = '';
  }
  function historyList(data, id) {
    var s = findSaved(id); if (!s) { closeHistory(); return; }
    $('#historyTitle').textContent = 'Version history: ' + s.name;
    historyRows = Array.isArray(data.revisions) ? data.revisions : [];
    $('#historyStatus').textContent = historyRows.length ? 'Restoring makes a new version and keeps the versions already saved.' : 'No versions were returned.';
    $('#historyList').innerHTML = historyRows.map(function (version) {
      var v = versionOf(version), time = new Date(version.at || ''), spec = version.spec || {}, rule = ST.RULES[spec.rule];
      var facts = [rule ? rule.name : spec.rule === PY ? 'Python' : '',
        MARKETS.find(function (m) { return m[0] === spec.market; })?.[1] || '', spec.frame || '', spec.candles === 'since2020' ? 'Since 2020' : spec.candles ? spec.candles + ' candles' : '',
        Number.isFinite(spec.riskPct) ? spec.riskPct + '% risk' : '',
        Number.isFinite(spec.stopK) ? spec.stopK + ' × ATR stop' : '',
        spec.targetMode === 'm15-extreme' ? 'M15 high / low target' : Number.isFinite(spec.targetR) ? spec.targetR + 'R target' : ''].filter(Boolean);
      return '<li data-version="' + v + '"><strong>Version ' + v + ' · ' + esc(version.name) + '</strong><p class="meta">' +
        esc([Number.isFinite(time.valueOf()) ? time.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '',
          version.restoredFrom ? 'Restored from version ' + version.restoredFrom : '', v === data.revision ? 'Current' : ''].filter(Boolean).join(' · ')) +
        '</p><p class="meta">' + esc(facts.join(' · ')) + '</p>' +
        (v === data.revision ? '' : '<button class="btn small" type="button" data-restore="' + v + '">Restore version ' + v + '</button>') + '</li>';
    }).join('');
    syncSavedControls();
  }
  async function showHistory(id) {
    var s = findSaved(id); if (!s) return;
    var ticket = ++historyEpoch; openedHistory = id; historyRows = [];
    $('#history').hidden = false; $('#historyTitle').textContent = 'Version history: ' + s.name;
    $('#historyStatus').textContent = 'Loading versions…'; $('#historyList').textContent = '';
    try {
      var data = await api({action:'history',id:id});
      if (ticket === historyEpoch) historyList(data,id);
    } catch (e) { if (ticket === historyEpoch) $('#historyStatus').textContent = e.message; }
  }
  async function writeSaved(body, success) {
    if (writing) return;
    writing = true; syncSavedControls();
    try {
      var j = await api(body);
      saved = j.strategies || []; listSaved();
      success(j);
    } catch (e) {
      msg(e.status === 409 ? 'This strategy changed in another tab. Load its latest version before writing again. Your setup has not been changed.' : e.message);
      if (e.status === 409) {
        try { var fresh = await api(); saved = fresh.strategies || []; listSaved(); if (openedHistory) showHistory(openedHistory); } catch (_) {}
      }
    } finally { writing = false; syncSavedControls(); }
  }
  var aiUsageSnapshot=null,aiUsageClock=0,aiUsagePending=false,aiUsageFailed=false;
  function aiTransportError(status,kind){
    var detail=status===504?'The Astraea gateway timed out before the app returned a result.':
      status===502?'The Astraea gateway interrupted the request.':
      kind==='connection'?'The browser lost its connection to Astraea before a result arrived.':
      'Astraea returned an empty or unreadable app response.';
    var e=new Error(detail+' The provider outcome is unknown. No draft was applied and no automatic retry was made.');
    e.status=status;return e;
  }
  var privateFreeSource=false;
  function api(body) {
    var aiRequest=body&&['draft','aiCode','aiRunReview'].includes(body.action);
    if(body?.action==='aiCode'&&body.shareSource===true&&privateFreeSource)body={...body,shareWithFreeModel:true};
    var req=fetch('/api/tester', { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        if(aiRequest&&(r.status===502||r.status===504))throw aiTransportError(r.status,'gateway');
        return r.json().then(function (j) {
          if(aiRequest&&(!j||typeof j!=='object'||Array.isArray(j)||!Object.keys(j).length||
            (!r.ok&&(typeof j.error!=='string'||!j.error.trim()))))throw aiTransportError(r.status,'payload');
          if(!r.ok){var error=new Error(j.error||'Could not reach the saved list.');error.status=r.status;throw error;}
          return j;
        },function(e){throw aiRequest?aiTransportError(r.status,'payload'):e;});
      },function(e){throw aiRequest?aiTransportError(0,'connection'):e;});
    return aiRequest?req.finally(function(){refreshAIUsage();}):req;
  }
  function paintAIUsage(){
    var u=aiUsageSnapshot,b=$('#aiAllowance'),label=$('#aiAllowanceLabel'),reset=$('#aiResetLabel');
    var ready=u&&['ready','exhausted'].includes(u.state)&&Number.isFinite(u.percent);
    var p=ready?Math.max(0,Math.min(100,u.percent)):0;
    $('#aiEnergyFill').setAttribute('stroke-dasharray',p+' '+(100-p));
    b.dataset.state=aiUsageFailed?'unknown':!ready?'unknown':p<=15?'low':p<=40?'medium':'good';
    label.textContent=aiUsageFailed?'Energy · Offline':ready?'Energy · '+p+'% left':u&&u.state==='disabled'?'Energy · Disabled':u?.sharedFence?'Energy · Local only':'Energy · Checking';
    var money=function(x){return Number.isFinite(x)?'$'+x.toFixed(3):'—';};
    var date=function(x){return x?new Date(x).toISOString().slice(0,16).replace('T',' ')+' UTC':'—';};
    ['aiDayLeft','aiMonthLeft','aiHardLeft'].forEach(function(id,i){var q=ready?[u.daily,u.monthly,u.lifetime][i]:null;$('#'+id).textContent=q?money(q.remaining)+' / '+money(q.limit):'—';});
    $('#aiCallsLeft').textContent=ready?u.calls.remaining+' / '+u.calls.limit:'—';
    $('#aiDayReset').textContent=u?date(u.dailyReset):'—';$('#aiMonthReset').textContent=u?date(u.monthlyReset):'—';
    if(aiUsageFailed){reset.textContent='Refresh to retry';$('#aiUsageNote').textContent='Usage could not be read. No allowance is assumed.';return;}
    if(!ready){reset.textContent=u&&u.state==='disabled'?'Server AI off':u?.sharedFence?'Local tools available':'Checking allowance…';$('#aiUsageNote').textContent=u?.sharedFence?'The shared credit guard is unavailable. Network AI is paused; local tools still work.':'Server AI allowance is not available.';return;}
    var fence=u.sharedFence;
    if(fence){
      var message='Shared guard: '+fence.callsRemaining+' provider attempts left today. Reserved allowance remaining: '+money(fence.dailyReservedUsdLeft)+' today, '+money(fence.monthlyReservedUsdLeft)+' this month, '+money(fence.lifetimeReservedUsdLeft)+' lifetime. This is not your provider credit balance.';
      $('#aiUsageNote').textContent=message;
      if(u.state==='exhausted'){
        reset.textContent='Server AI limit reached';
        $('#aiUsageNote').textContent=message+' Local tools still work.';
        return;
      }
    }
    var target=u.dailyReset,kind='Recharge in';
    if(u.lifetime.remaining<=0){reset.textContent='Safety cap reached';$('#aiUsageNote').textContent='Lifetime safety cap has no automatic reset.';return;}
    if(u.monthly.remaining<=0){target=u.monthlyReset;kind='Monthly recharge in';}
    var ms=Date.parse(target)-(Date.now()+aiUsageClock),mins=Math.max(0,Math.ceil(ms/60000));
    var days=Math.floor(mins/1440),hours=Math.floor(mins%1440/60),minutes=mins%60;
    reset.textContent=kind+' '+(days?days+'d ':'')+hours+'h '+minutes+'m';
    if(!fence)$('#aiUsageNote').textContent='Energy shows the tightest remaining shared limit. A request may need more budget than remains.';
  }
  async function refreshAIUsage(){
    if(aiUsagePending||$('#app').hidden)return;
    aiUsagePending=true;$('#aiUsageRefresh').disabled=true;
    try{var u=await api({action:'aiUsage'});if(!u||!u.asOf||!u.state)throw Error('No usage');
      aiUsageSnapshot=u;aiUsageClock=Date.parse(u.asOf)-Date.now();aiUsageFailed=false;
    }catch(e){aiUsageSnapshot=null;aiUsageFailed=true;}
    finally{aiUsagePending=false;$('#aiUsageRefresh').disabled=false;paintAIUsage();}
  }
  $('#aiUsageRefresh').onclick=refreshAIUsage;
  $('#aiAllowance').addEventListener('toggle',function(){if(this.open)refreshAIUsage();});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)refreshAIUsage();});
  setInterval(function(){if(!document.hidden&&!$('#app').hidden){paintAIUsage();}},30000);
  setInterval(function(){if(!document.hidden)refreshAIUsage();},60000);
  // The draft is inert until applied. Keep the chart, costs and account settings.
  var generation = 0, proposal = null;
  function engines(server) {
    // the built-in reader needs no model: it turns words into one of the tester's own rules, so drafting always works
    var pick=$('#draftEngine');pick.querySelector('[value=server]').disabled=!server;pick.value=server?'server':'local';pick.disabled=$('#draft').disabled=false;
    $('#aiState').textContent=server?'A configured hosted model is available for native setup drafts. The built-in reader works without it.':'Native AI setup drafts are unavailable. The built-in reader drafts setups from the tester’s own rules, without AI.';
  }
  function resetDraft() {
    generation++; proposal = null;
    $('#applyDraft').hidden = $('#discard').hidden = true;
    $('#draft').disabled = $('#draftEngine').disabled; $('#preview').textContent = '';
  }
  // Personal key secrets are write-only: never retain an input after submit or page exit.
  var personalKeyPanel=$('#aiPersonalKeys'),personalKeyUse=$('#aiPersonalKeyUse'),personalKeyUseWrap=$('#aiPersonalKeyUseWrap');
  var personalKeySlot=$('#aiPersonalKeySlot'),personalKeySave=$('#aiPersonalKeySave'),personalKeyDelete=$('#aiPersonalKeyDelete'),personalKeyInput=$('#aiPersonalKeyValue');
  var personalKeyStatus=$('#aiPersonalKeyStatus'),personalKeyList=$('#aiPersonalKeyList');
  var personalKeyNames={openrouter:'OpenRouter',requesty:'Requesty',gemini:'Google Gemini',nvidia:'NVIDIA'};
  var personalKeys=[],personalKeysLoaded=false,personalKeysPending=false,personalKeyEpoch=0,personalDraftPending=false;
  function privateKeyAccount(){return ['owner','fred','macro'].includes(ME?.account?.u);}
  function chosenPersonalKey(){return $('#aiOperation').value==='generate'&&personalKeysLoaded?personalKeys.find(x=>x.draft.mode!=='unavailable'&&String(x.slot)===personalKeyUse.value):null;}
  function paintPersonalKeys(){
    const current=personalKeyUse.value;
    personalKeyList.replaceChildren();personalKeyUse.replaceChildren(new Option('Use site configuration',''));
    for(const entry of personalKeys){
      const label='Slot '+entry.slot+' · '+personalKeyNames[entry.provider], item=document.createElement('li');
      const mode=entry.draft.mode;
      const description=mode==='unavailable'?'Stored only':mode==='priced'?'Paid · '+entry.draft.model:'Zero price · '+entry.draft.model;
      item.textContent=label+' · '+description;personalKeyList.append(item);if(mode!=='unavailable')personalKeyUse.append(new Option(label+' · '+description,String(entry.slot)));
    }
    if(personalKeys.some(x=>String(x.slot)===current))personalKeyUse.value=current;
    const check=personalKeys.find(x=>String(x.slot)===personalKeySlot.value);
    personalKeySave.disabled=!personalKeysLoaded||personalKeysPending;
    personalKeyDelete.disabled=!personalKeysLoaded||personalKeysPending||!check;
    personalKeyUseWrap.hidden=!privateKeyAccount()||$('#aiOperation').value!=='generate'||!personalKeys.some(e=>e.draft.mode!=='unavailable');
    if(personalKeyUseWrap.hidden)personalKeyUse.value='';
    $('#aiGenerate').disabled=personalDraftPending||(!aiReady&&!chosenPersonalKey());
  }
  function validKeyEntry(e){return Number.isInteger(e?.slot)&&e.slot>=1&&e.slot<=5&&Object.hasOwn(personalKeyNames,e.provider)&&typeof e.revision==='string'&&/^[0-9a-f-]{36}$/.test(e.revision);}
  function keyMetadata(e){
    const mode=e.draft?.mode,model=e.draft?.model;
    const draft=(mode==='priced'||mode==='zero-price')&&typeof model==='string'&&model.length<=160&&/^[A-Za-z0-9._:/-]+$/.test(model)?{mode,model}:{mode:'unavailable'};
    return {slot:e.slot,provider:e.provider,revision:e.revision,draft};
  }
  function setPersonalEntry(e){personalKeys=personalKeys.filter(x=>x.slot!==e.slot).concat(keyMetadata(e)).sort((x,y)=>x.slot-y.slot);}
  async function usePersonalVault(action, args, update){
    if(!privateKeyAccount()||personalKeysPending)return;
    const epoch=personalKeyEpoch;personalKeysPending=true;paintPersonalKeys();personalKeyStatus.textContent='Working…';
    try{
      const reply=await api(Object.assign({action},args));
      if(epoch===personalKeyEpoch&&privateKeyAccount())update(reply);
    }catch(e){
      if(epoch===personalKeyEpoch&&privateKeyAccount())personalKeyStatus.textContent='Private key settings are unavailable. No model request was made.';
    }finally{
      if(epoch===personalKeyEpoch){personalKeysPending=false;paintPersonalKeys();}
    }
  }
  personalKeyPanel.addEventListener('toggle',function(){
    if(!this.open||personalKeysLoaded)return;
    usePersonalVault('aiKeysList',{},function(reply){
      if(reply?.limit!==5||!Array.isArray(reply.keys)||reply.keys.length>5||reply.keys.some(e=>!validKeyEntry(e))||new Set(reply.keys.map(e=>e.slot)).size!==reply.keys.length)throw Error('Invalid key settings');
      personalKeys=reply.keys.map(keyMetadata);personalKeysLoaded=true;
      personalKeyStatus.textContent=personalKeys.length?'Keys are write-only. Select one for a new draft if you want to use it.':'No personal API keys saved.';
    });
  });
  personalKeySlot.addEventListener('change',function(){personalKeyInput.value='';paintPersonalKeys();});
  personalKeyUse.addEventListener('change',function(){clearAiCode();paintPersonalKeys();});
  $('#aiOperation').addEventListener('change',paintPersonalKeys);
  personalKeySave.addEventListener('click',function(){
    const slot=Number(personalKeySlot.value),provider=$('#aiPersonalKeyProvider').value,key=personalKeyInput.value.trim();
    if(!key){personalKeyStatus.textContent='Enter a new API key first.';return;}
    if(!Number.isInteger(slot)||slot<1||slot>5||!Object.hasOwn(personalKeyNames,provider))return;
    if(personalKeys.some(x=>x.slot===slot)&&!window.confirm('Replace the saved key in slot '+slot+'?'))return;
    personalKeyInput.value='';
    usePersonalVault('aiKeySave',{slot,provider,key},function(reply){
      if(!validKeyEntry(reply?.entry)||reply.entry.slot!==slot||reply.entry.provider!==provider)throw Error('Invalid saved key result');
      setPersonalEntry(reply.entry);personalKeyUse.value='';personalKeyStatus.textContent='Key saved in slot '+slot+'. It will not be used automatically.';
    });
  });
  personalKeyDelete.addEventListener('click',function(){
    const slot=Number(personalKeySlot.value);
    if(!personalKeys.some(x=>x.slot===slot)||!window.confirm('Remove the saved key from slot '+slot+'?'))return;
    personalKeyInput.value='';
    usePersonalVault('aiKeyDelete',{slot},function(reply){
      if(typeof reply?.deleted!=='boolean')throw Error('Invalid removed key result');
      personalKeys=personalKeys.filter(e=>e.slot!==slot);personalKeyStatus.textContent='Slot '+slot+' is empty.';
    });
  });
  window.addEventListener('pagehide',function(){
    personalKeyEpoch++;personalKeyInput.value='';personalKeys=[];personalKeysLoaded=false;personalKeysPending=false;personalDraftPending=false;personalKeyUse.value='';personalKeyPanel.open=false;personalKeyStatus.textContent='';paintPersonalKeys();
  });
  // AI source remains inert. No HTML injection, no automatic execution.
  var aiEpoch=0, aiProposal=null, aiReady=false;
  var aiProviderReadinessEpoch=0;
  var aiProviderReadinessButton=$('#aiCheckProviderReadiness'),aiProviderReadinessResults=$('#aiProviderReadinessResults'),aiProviderReadinessStatus=$('#aiProviderReadinessStatus');
  function clearAiProviderReadiness(){
    aiProviderReadinessEpoch++;aiProviderReadinessButton.disabled=false;aiProviderReadinessResults.hidden=true;aiProviderReadinessStatus.textContent='';
    $('#aiRequestyConnection').textContent=$('#aiOpenRouterConnection').textContent='';
  }
  window.addEventListener('pagehide',clearAiProviderReadiness);
  aiProviderReadinessButton.addEventListener('click',async function(){
    if(ME?.account?.u!=='owner'||aiProviderReadinessButton.disabled)return;
    clearAiProviderReadiness();
    var request=aiProviderReadinessEpoch;
    aiProviderReadinessButton.disabled=true;
    aiProviderReadinessStatus.textContent='Checking provider connections…';
    var credentials={accepted:'Credential accepted',rejected:'Credential rejected',missing:'Credential not configured',unchecked:'Credential could not be verified'};
    var caps={present:'a key-level limit is set',exhausted:'the key-level limit is exhausted',unchecked:'key-level limit unverified'};
    function label(x){
      return x&&Object.hasOwn(credentials,x.credential)&&Object.hasOwn(caps,x.providerCap)
        ?credentials[x.credential]+'; '+caps[x.providerCap]+'.':'Connection status could not be verified.';
    }
    try{
      var data=await api({action:'aiProviderReadiness'});
      if(request!==aiProviderReadinessEpoch||ME?.account?.u!=='owner')return;
      if(!Array.isArray(data?.checks)||data.checks.length!==2)throw Error('Unexpected provider status');
      $('#aiRequestyConnection').textContent=label(data.checks[0]);$('#aiOpenRouterConnection').textContent=label(data.checks[1]);
      aiProviderReadinessResults.hidden=false;
      aiProviderReadinessStatus.textContent='Connection check complete. Billing and live model output are unverified.';
    }catch(e){
      if(request!==aiProviderReadinessEpoch||ME?.account?.u!=='owner')return;
      aiProviderReadinessStatus.textContent=e.status===429?'A check was recently run. Try again in a minute.':'Provider connections could not be checked. No model request was made.';
    }finally{if(request===aiProviderReadinessEpoch)aiProviderReadinessButton.disabled=false;}
  });
  function clearAiCode(){
    cancelPinePreflight();aiEpoch++;aiProposal=null;$('#aiCodePreview').value='';$('#aiCodePreview').hidden=true;
    $('#aiDownload').hidden=$('#aiApply').hidden=$('#aiVerify').hidden=$('#aiPineCheck').hidden=$('#aiPineRepair').hidden=true;aiPineFailure=null;$('#aiPineCheckStatus').textContent='';$('#aiPineCheck').disabled=$('#aiPineRepair').disabled=false;$('#aiVerify').disabled=false;$('#aiCodeStatus').textContent='';$('#aiGenerate').disabled=personalDraftPending||(!aiReady&&!chosenPersonalKey());
  }
  $('#aiDiscard').onclick=clearAiCode;
  ['aiOperation','aiTarget','aiInstructions','aiExisting','aiShare'].forEach(function(id){$('#'+id).addEventListener('input',clearAiCode);});
  $('#aiReadPython').onclick=function(){clearAiCode();$('#aiExisting').value=$('#pycode').value;$('#aiShare').checked=false;};
  $('#aiReadPine').onclick=function(){clearAiCode();$('#aiExisting').value=$('#pineSource').value;$('#aiShare').checked=false;};
  $('#aiSavePineSource').onclick=async function(){
    var b=this,status=$('#aiSavePineStatus'),source=$('#aiExisting').value;
    var sizeError=pineLibrarySizeError(source);if(sizeError){status.textContent=sizeError;return;}
    if(!source.trim()||!/^\s*(?:strategy|indicator|study)\s*\(/m.test(source)){status.textContent='Paste a complete Pine script.';return;}
    var title=source.match(/\b(?:strategy|indicator|study)\s*\(\s*["']([^"']+)["']/);
    var name=window.prompt('Save original Pine to your private account library',(title?title[1]:'My Pine strategy').slice(0,60));
    if(name===null||!name.trim())return;
    b.disabled=true;status.textContent='Saving source without AI…';
    try{var result=await api({action:'pineSave',name:name.trim(),source:source});status.textContent='Saved '+result.revisions[0].name+' v'+result.revisions[0].revision+'. Source preserved; compatibility not checked.';}
    catch(e){status.textContent=e.message;}finally{b.disabled=false;}
  };
  $('#aiGenerate').onclick=async function(){
    clearAiCode();var epoch=aiEpoch, operation=$('#aiOperation').value, target=$('#aiTarget').value.split(':'),prompt=$('#aiInstructions').value.trim();
    var source=$('#aiExisting').value,share=$('#aiShare').checked;
    var selectedKey=chosenPersonalKey();
    if(selectedKey){
      const paid=selectedKey.draft.mode==='priced';
      const message='Use your saved '+personalKeyNames[selectedKey.provider]+' key with '+selectedKey.draft.model+' for this draft? '+
        (paid?'The provider may use your credits or charge your account. ':'The selected model is zero-price. ')+'No fallback will be used.';
      if(!window.confirm(message))return;
    }
    if(!prompt || (operation!=='generate'&&(!source.trim()||!share))){$('#aiCodeStatus').textContent='Enter instructions and, for existing source, confirm sharing.';return;}
    personalDraftPending=true;$('#aiGenerate').disabled=true;$('#aiCodeStatus').textContent='Requesting a draft from a hosted model…';
    try{
      var request={action:'aiCode',operation:operation,language:target[0],kind:target[1],prompt:prompt};
      if(selectedKey){
        request.keySlot=selectedKey.slot;request.keyRevision=selectedKey.revision;request.usePersonalKey=true;
        request.keyMode=selectedKey.draft.mode;request.keyModel=selectedKey.draft.model;
        if(request.keyMode==='priced')request.acceptProviderCharges=true;
      }
      if(operation!=='generate'){request.source=source;request.shareSource=true;}
      var reply=await api(request);if(epoch!==aiEpoch)return;
      if(reply.requiresReview!==true||!reply.provider||typeof reply.code!=='string'||!reply.code.trim()||reply.code.length>1000000||reply.language!==target[0]||reply.kind!==target[1]||reply.operation!==operation)throw Error('Invalid draft returned.');
      aiProposal=reply;$('#aiCodePreview').value=reply.code;$('#aiCodePreview').hidden=false;
      $('#aiCodeStatus').textContent=String(reply.explanation||'')+(' · Hosted provider: '+reply.provider)+' · Review before use.'+(Array.isArray(reply.knowledge)?' · Engine references: '+reply.knowledge.map(x=>x.id).join(', '):'');
      $('#aiDownload').hidden=false;$('#aiApply').hidden=operation==='review'||reply.language==='pine';$('#aiVerify').hidden=reply.personalCredential===true||!reply.provider||operation==='review';$('#aiPineCheck').hidden=reply.language!=='pine';if(reply.language==='pine'&&operation!=='review')showPineCheck(reply);
    }catch(e){if(epoch===aiEpoch){$('#aiCodeStatus').textContent=e.message;if(selectedKey&&e.status===409){personalKeysLoaded=false;personalKeys=[];personalKeyPanel.open=false;personalKeyStatus.textContent='Reopen key settings to refresh your slots.';}}}
    finally{personalDraftPending=false;paintPersonalKeys();}
  };
  $('#aiDownload').onclick=function(){
    if(!aiProposal)return;var a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([aiProposal.code],{type:'text/plain'}));a.download='athos-draft.'+(aiProposal.language==='python'?'py':'pine');a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  };
  $('#aiVerify').onclick=async function(){
    var d=aiProposal,epoch=aiEpoch;if(!d||!d.provider||!window.confirm('Send this draft to a different configured provider for independent review? This may use AI allowance.'))return;
    $('#aiVerify').disabled=true;$('#aiCodeStatus').textContent='Requesting independent review from another paid provider…';
    try{
      var r=await api({action:'aiCode',operation:'verify',language:d.language,kind:d.kind,prompt:'Review the draft for correctness, future-data bias, safety and runtime compatibility. Return unchanged source.',source:d.code,shareSource:true,generatedBy:d.provider});
      if(epoch!==aiEpoch)return;
      if(r.independent!==true||r.code!==d.code||!r.provider||r.provider===d.provider)throw Error('Independent review could not be verified.');
      $('#aiCodeStatus').textContent='Review by '+r.provider+': '+r.explanation+' · AI review is not proof of safety.';
    }catch(e){if(epoch===aiEpoch)$('#aiCodeStatus').textContent=e.message;}
    finally{if(epoch===aiEpoch)$('#aiVerify').disabled=false;}
  };
  // The bounded Pine interpreter can run on public synthetic fixtures. Never
  // execute generated Python here; never send account data or candles to AI.
  var aiPineFailure=null;
  function checkPineDraft(d){
    var frameGuard=/timeframe\.period\s*!=\s*["'](\d+)["']/.exec(d.code),sec=frameGuard?Number(frameGuard[1])*60:60;
    if(!Number.isFinite(sec)||sec<60||sec>86400)throw Error('Choose a supported timeframe for the synthetic test.');
    var B=Array.from({length:1200},function(_,i){
      var c=100+Math.sin(i/9)*3+i/100;
      return {time:Math.floor(1700000040/sec)*sec+i*sec,open:c-.1,high:c+.4,low:c-.4,close:c};
    });
    var r=pineBacktest(d.code,B,ST.cleanSpec({rule:'signals',p:{},startBal:10000,riskPct:.25,atrN:14,stopK:1.5,targetR:2}),window.MS_SCRIPT,sec);
    if(!!r.data.strategy!==(d.kind==='strategy'))throw Error('The script declaration does not match the requested kind.');
    if(d.kind==='indicator'&&!(r.data.plots||[]).some(function(p){return p.v.some(Number.isFinite);}))throw Error('The synthetic fixture produced no finite indicator values.');
    return r;
  }
  var pinePreflight=null,pinePreflightApproved=null;
  function cancelPinePreflight(){
    if(pinePreflight){clearTimeout(pinePreflight.timer);pinePreflight.worker.terminate();pinePreflight=null;}
    pinePreflightApproved=null;
  }
  function showPineCheck(d){
    cancelPinePreflight();aiPineFailure=null;
    var status=$('#aiPineCheckStatus'),epoch=aiEpoch,worker;
    $('#aiPineRepair').hidden=$('#aiApply').hidden=true;
    status.textContent='Checking Pine locally on synthetic candles…';
    function done(reply){
      if(epoch!==aiEpoch||aiProposal!==d)return;
      cancelPinePreflight();
      if(!reply.ok){
        aiPineFailure=reply.error;status.textContent='Synthetic test failed: '+aiPineFailure;
        $('#aiPineRepair').hidden=d.personalCredential===true||d.operation==='review'||reply.localUnavailable===true||reply.missingData===true;
        return;
      }
      var r=reply.result;
      if(r.code!==null&&d.operation!=='review'){
        d={...d,code:r.code};aiProposal=d;$('#aiCodePreview').value=d.code;
      }
      pinePreflightApproved=d;
      var evidence=d.kind==='strategy'?(r.fills?r.fills+' closed synthetic fills ('+r.recorded+' with initial risk)':'no closed fills exercised; entries and exits remain unverified'):(r.finitePlots?r.finitePlots+' plot checks with finite values':'no finite plots exercised');
      status.textContent='Synthetic Pine smoke test passed · '+r.fixtures+' fixtures · '+evidence+
        (r.code!==null&&d.operation!=='review'?' · Removed outer response formatting; code logic was not edited.':'')+
        ' · Not proof of safety, profitability or TradingView parity.';
      $('#aiApply').hidden=d.operation==='review';
    }
    try{
      worker=new Worker($('#aiPinePreflightAsset').dataset.workerSrc);
      pinePreflight={worker:worker,timer:setTimeout(function(){done({ok:false,error:'The local check exceeded its time limit.',localUnavailable:true});},8000)};
      worker.onmessage=function(event){if(pinePreflight?.worker===worker)done(event.data);};
      worker.onerror=function(event){event.preventDefault();if(pinePreflight?.worker===worker)done({ok:false,error:'The local checker could not start. Reload the page and test again.',localUnavailable:true});};
      worker.postMessage({code:d.code,kind:d.kind});
    }catch{done({ok:false,error:'The local checker is unavailable in this browser.',localUnavailable:true});}
  }
  $('#aiPineCheck').onclick=function(){if(aiProposal&&aiProposal.language==='pine')showPineCheck(aiProposal);};
  $('#aiPineRepair').onclick=async function(){
    var d=aiProposal,epoch=aiEpoch,error=aiPineFailure;
    if(!d||!error||d.language!=='pine'||d.operation==='review'||!window.confirm('Share this draft and synthetic error with the configured AI provider for one repair attempt? This uses AI allowance.'))return;
    $('#aiPineRepair').disabled=$('#aiPineCheck').disabled=$('#aiVerify').disabled=true;$('#aiPineCheckStatus').textContent='Requesting one repair…';
    try{
      var r=await api({action:'aiCode',operation:'debug',language:'pine',kind:d.kind,prompt:'Repair this script for Athos Pine subset. Preserve its intended logic. Synthetic fixture error: '+error,source:d.code,shareSource:true});
      if(epoch!==aiEpoch||aiProposal!==d)return;
      if(r.requiresReview!==true||!r.provider||r.language!=='pine'||r.kind!==d.kind||r.operation!=='debug'||typeof r.code!=='string'||!r.code.trim()||r.code.length>1000000)throw Error('Invalid repair response.');
      aiProposal=r;$('#aiCodePreview').value=r.code;$('#aiCodeStatus').textContent=String(r.explanation||'')+' · Repaired draft requires review.';
      $('#aiVerify').hidden=!r.provider;showPineCheck(r);
      // No automatic retry, no application to the editor, and no live orders.
    }catch(e){if(epoch===aiEpoch)$('#aiPineCheckStatus').textContent=e.message;}
    finally{if(epoch===aiEpoch)$('#aiPineRepair').disabled=$('#aiPineCheck').disabled=$('#aiVerify').disabled=false;}
  };
  $('#aiApply').onclick=function(){
    var d=aiProposal;if(!d||d.operation==='review'||(d.language==='pine'&&pinePreflightApproved!==d)||$('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled)return;
    if(!window.confirm('Replace the editor with this unexecuted draft? Review before running.'))return;
    if(d.language==='python'&&d.kind==='indicator'){
      $('#pyIndSource').value=d.code;$('#pyIndTrust').checked=false;$('#pyIndPlots').replaceChildren();$('#pyIndStatus').textContent='Review before running.';openTool('pythonIndicator',true);$('#pyIndSource').focus();
    }else if(d.language==='python'){
      PYCODE=d.code;$('#rule').value=PY;S=readForm();paramsFill();axisChoices();$('#pyTrust').checked=false;
      last=null;LAST_OPT=null;OPT_ROWS=[];$('#optOut').textContent='';$('#out').textContent='AI draft applied. Independently review and trust this exact code before testing.';$('#pycode').focus();
    }else{setPine(d.code);openTool('pineLab',true);$('#pineSource').focus();}
    clearAiCode();
  };
  $('#discard').onclick = resetDraft;
  $('#idea').oninput = resetDraft;
  $('#draftEngine').onchange=resetDraft;$('#draftOutput').onchange=resetDraft;
  $('#draft').onclick = async function () {
    resetDraft();
    var id = generation, prompt = $('#idea').value.trim();
    if (!prompt) { $('#preview').textContent = 'Describe a strategy or indicator first.'; return; }
    var output=$('#draftOutput').value;
    if(output==='auto'){var p=prompt.toLowerCase(),python=/\b(?:python|pyodide)\b|\.py\b/.test(p),pine=/\b(?:pine(?:script)?|tradingview)\b/.test(p),indicator=/\b(?:indicator|plot|mark\s*up|draw|overlay|visuali[sz]e)\b/.test(p),native=/\b(?:ema|sma|rsi|macd|bollinger|breakout|engulfing|liquidity sweep|m15|m5|m1)\b/.test(p)&&!/\b(?:code|script|custom|bos|break of structure|choch|order block|fair value gap)\b/.test(p);output=python||pine||indicator?(python?'python':'pine')+':'+(indicator?'indicator':'strategy'):native?'native':'pine:strategy';}
    if($('#draftEngine').value==='local'){
      if($('#draftOutput').value!=='native'&&$('#draftOutput').value!=='auto'){$('#preview').textContent='The built-in reader drafts setups, not code. Choose “Native strategy setup”, or the paid server AI for Pine and Python.';return;}
      return localDraft(prompt);
    }
    if(output!=='native'){
      openTool('aiCodePanel',true);$('#aiOperation').value='generate';$('#aiTarget').value=output;$('#aiInstructions').value=prompt;$('#aiExisting').value='';$('#aiShare').checked=false;await $('#aiGenerate').onclick();return;
    }
    $('#draft').disabled = true; $('#discard').hidden = false;
    $('#preview').textContent = 'Preparing your draft…';
    try {
      var reply = await api({ action:'draft', prompt:prompt });
      if (generation !== id) return;
      var d = reply.draft, rule = ST.RULES[d.rule];
      var values = rule.p.map(function (p) { return p[1] + ' ' + d.p[p[0]]; }).join(', ');
      $('#preview').textContent = [rule.name, values, d.side, 'next open', d.stopK + ' × ATR(14) stop',
        d.targetR + 'R target', d.riskPct + '% risk', d.maxBars + ' bars',
        'Replaces entry and exits. Turns off trailing, break-even and partial exits. Keeps costs, balance, market and timeframe.'].join(' · ');
      proposal = d; $('#applyDraft').hidden = false;
    } catch (e) { if (generation === id) $('#preview').textContent = e.message; }
    finally { if (generation === id) $('#draft').disabled = false; }
  };
  function localDraft(prompt){
    var ask=window.AstraeaAsk,x=ask&&ask.parse('test '+prompt),say=function(t){$('#preview').textContent=t;};
    if(!x||x.kind!=='test'||!x.set.rule){
      var why=[];if(x&&x.understood)why.push('Understood: '+x.understood+'.');if(x&&x.bad&&x.bad.length)why.push('To fix: '+x.bad.join('; ')+'.');if(x&&x.rest&&x.rest.length)why.push('Not understood: '+x.rest.map(function(w){return '“'+w+'”';}).join(', ')+'.');
      if(x&&x.kind==='compare')why.push('Name one rule, one market and one timeframe.');
      say((why.join(' ')||'No built-in rule recognised.')+' Name a rule and its settings, for example “RSI back above 30 on gold 1h, stop 1.5 ATR, target 2R”. Nothing was changed.');return;
    }
    var rule=ST.RULES[x.set.rule],p=Object.assign(ST.defaults(x.set.rule),x.set.p||{}),d=Object.assign({local:true},x.set,{p:p});
    var chosen=ask.settingsText(x.set).join(' · ');
    say([rule.name,rule.p.map(function(q){return q[1]+' '+p[q[0]];}).join(', '),chosen].filter(Boolean).join(' · ')+'. '+rule.what+(x.notes.length?' Note: '+x.notes.join('; ')+'.':'')+' Settings you did not name stay as they are.');
    proposal=d;$('#applyDraft').hidden=$('#discard').hidden=false;
  }
  $('#applyDraft').onclick = function () {
    if (!proposal || $('#run').disabled || $('#optRun').disabled) return;
    if(proposal.local){
      var set=proposal;if(isPy())PYCODE=$('#pycode').value;$('#executionEngine').value='native';syncExecutionEngine();
      if(set.market)$('#mkt').value=set.market;if(set.frame)$('#tf').value=set.frame;if(set.candles)$('#n').value=set.candles;
      S=ST.cleanSpec(Object.assign(readForm(),{rule:set.rule,p:set.p}));$('#rule').value=S.rule;
      ['side','entryType','stopK','targetR','riskPct','maxBars','trailK','beR','costPct','spreadPts','oos'].forEach(function(k){if(set[k]!=null&&$('#'+k))$('#'+k).value=set[k];});
      if(set.targetR!=null)$('#targetMode').value='fixed-r';if(set.trend!=null&&$('#trend'))$('#trend').value=set.trend;
      S=ST.cleanSpec(readForm());paramsFill();axisChoices();resetDraft();updateContext();last=null;LAST_OPT=null;OPT_ROWS=[];
      $('#optOut').textContent='';$('#out').textContent='Draft applied. Review the setup and run the test.';$('#preview').textContent='Applied to the setup. Run the backtest to see it.';return;
    }
    if (isPy()) PYCODE = $('#pycode').value;
    var d = proposal;
    S = ST.cleanSpec(Object.assign(readForm(), d, {entryType:'market',targetMode:'fixed-r',atrN:14,trailK:0,beR:0,partialR:0,partialPct:0}));
    $('#targetMode').value = 'fixed-r';
    ['rule','side','entryType','stopK','targetR','riskPct','maxBars','trailK','beR','partialR','partialPct'].forEach(function (k) { $('#'+k).value = S[k]; });
    paramsFill(); axisChoices(); resetDraft();
    last = null; LAST_OPT = null; OPT_ROWS = [];
    $('#optOut').textContent = ''; $('#out').textContent = 'Draft applied. Review the setup and run the test.';
    $('#rule').focus();
  };
  function loadSpec(id) {
    resetDraft();
    var s = findSaved(id); if (!s) return;
    stopResearch();
    var py = s.spec && s.spec.rule === PY; S = ST.cleanSpec(py ? Object.assign({}, s.spec, { rule: 'signals' }) : s.spec);
    if (py) { PYCODE = String(s.spec.py || PY_EXAMPLE); }
    fill();
    if (MARKETS.some(function(m){return m[0]===s.spec.market;})) $('#mkt').value=s.spec.market;
    if (TFS.some(function(t){return t[0]===s.spec.frame;})) $('#tf').value=s.spec.frame;
    if ([...$('#n').options].some(function (o) { return o.value === s.spec.candles; })) $('#n').value = s.spec.candles;
    if (py) $('#rule').value = PY; paramsFill(); axisChoices();
    last = null; LAST_OPT = null; OPT_ROWS = []; $('#out').textContent = 'Run a test to see results for this version.';
    $('#optOut').textContent = ''; $('#optSaveRow').hidden = true; $('#challengeStatus').textContent = '';
    editing = {id:s.id,revision:versionOf(s),name:s.name}; $('#name').value = s.name; syncSavedControls();
    msg('Loaded version ' + editing.revision + ' of “' + s.name + '”.');
  }

  $('#closeHistory').onclick = closeHistory;
  $('#strategies').addEventListener('click', function (e) {
    var l = e.target.closest('[data-load]'), h = e.target.closest('[data-history]'),
      d = e.target.closest('[data-del]'), b = e.target.closest('[data-restore]');
    if (writing) return;
    if (l) { loadSpec(l.dataset.load); athosGo('test','setup'); return; }
    if (h) { showHistory(h.dataset.history); return; }
    if (b) {
      var selected = findSaved(openedHistory), version = +b.dataset.restore;
      if (!selected || !historyRows.some(function (v) { return versionOf(v) === version; })) return;
      var current = historyRows.length ? versionOf(historyRows[0]) : versionOf(selected);
      if (!window.confirm('Restore version ' + version + ' of “' + selected.name + '” as a new version?')) return;
      msg('Restoring…');
      writeSaved({action:'restore',id:selected.id,revision:version,expectedRevision:current},function () {
        loadSpec(selected.id); showHistory(selected.id);
        msg('Version ' + version + ' restored as version ' + editing.revision + '.');
      });
      return;
    }
    if (d) {
      var item = findSaved(d.dataset.del);
      if (!item || !window.confirm('Delete “' + item.name + '” and its version history? This cannot be undone.')) return;
      msg('Deleting…');
      writeSaved({action:'delete',id:item.id,expectedRevision:versionOf(item)},function () {
        if (openedHistory === item.id) closeHistory();
        if (editing && editing.id === item.id) { editing = null; syncSavedControls(); }
        msg('Deleted.');
      });
    }
  });
  $('#run').addEventListener('click', function(e){if($('#executionEngine').value==='pine'){openTool('pineLab',true);return $('#pineRun').onclick();}return run(e);});
  $('#out').addEventListener('click', function (e) {
    var replay=e.target.closest('[data-replay],[data-replay-unrated]');
    if(replay){ var unrated=replay.hasAttribute('data-replay-unrated');replayTrade(+(unrated?replay.dataset.replayUnrated:replay.dataset.replay),unrated); return; }
    if(e.target.closest('#improve')){ suggestChange(); openTool('ideaPanel'); $('#idea').scrollIntoView({block:'center'}); return; }
    if(e.target.closest('#dlAllPineFills')&&last?.scriptFirst){
      const fills=last.trades.concat(last.unratedTrades||[]).sort((a,b)=>a.t1-b.t1||a.t0-b.t0);
      const csv=['entry_utc,exit_utc,side,quantity,entry_price,exit_price,net_r',...fills.map(t=>[new Date(t.t0*1000).toISOString(),new Date(t.t1*1000).toISOString(),t.dir>0?'buy':'sell',t.qty,t.entry,t.exit,Number.isFinite(t.R)?t.R:''].join(','))].join('\n')+'\n';
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='pine-closed-fills.csv';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),4000);return;
    }
    if(e.target.closest('#sendPrivateReview')&&ME?.account?.u==='owner'&&last){
      const completed=last;
      window.AstraeaPrivateReview?.prepare(completed,()=>last===completed&&(!completed.key||fingerprint()===completed.key));
      return;
    }
    if(e.target.closest('#dlReplay')&&last){
      const status=$('#dlReplayStatus');
      try{
        if(!window.AstraeaReplayExport)throw Error('Replay export unavailable. Reload the page before running again.');
        const file=window.AstraeaReplayExport.build(last),link=document.createElement('a');
        const url=URL.createObjectURL(new Blob([file.html],{type:'text/html'}));link.href=url;link.download=file.filename;
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
        status.textContent='Prepared '+file.tradeCount+' closed '+(file.tradeCount===1?'trade':'trades')+' for offline review.';
      }catch(error){status.textContent=error.message||'Replay export failed.';}return;
    }
    var csv = e.target.closest('#dlCsv');
    if (csv && last) { var rp = ST.report(last, {}); if (rp.error) return; var a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([ST.reportCsv(rp)], { type: 'text/csv' })); a2.download = 'strategy-report.csv'; document.body.appendChild(a2); a2.click(); a2.remove(); setTimeout(function () { URL.revokeObjectURL(a2.href); }, 4000); return; }
    if (!e.target.closest('#dlRep') || !last) return;
    var rep = ST.report(last, { name: last.name || '', market: last.market + ' · ' + last.frame });
    if (rep.error) return;
    var html = ST.reportHtml(rep, 'Strategy report · ' + (last.name || 'test'));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'strategy-report.html';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });
  function secondInputs(){
    var p=ST.RULES[$('#secondRule').value].p;
    $('#secondParams').innerHTML=p.map(function(x){return '<label class="fl"><span>'+esc(x[1])+'</span><input data-second="'+x[0]+'" type="number" step="any" value="'+x[2]+'" min="'+x[3]+'" max="'+x[4]+'"></label>';}).join('');
  }
  $('#secondRule').innerHTML=RULES.map(function(k){return '<option value="'+k+'">'+esc(ST.RULES[k].name)+'</option>';}).join('');
  $('#secondRule').value='engulf'; secondInputs();
  $('#secondRule').onchange=secondInputs;
  $('#joinRules').onchange=function(){ $('#joinWindow').hidden=this.value!=='then'; };
  $('#combine').onclick=function(){exportRule('combine');};
  function exportRule(edit) {
    if (isPy() || $('#run').disabled || $('#optRun').disabled) return;
    var rule = $('#rule').value, p = {};
    document.querySelectorAll('[data-p]').forEach(function (i) {
      p[i.dataset.p] = i.value.trim() ? Number(i.value) : NaN;
    });
    var source;
    var cs=edit==='csharp';
    if (readForm().targetMode==='m15-extreme') { msg('M15 extreme exits are tester-only. Select a fixed-R setup before exporting or converting entry signals.'); return; }
    try {
      if(edit==='combine'){
        var other={rule:$('#secondRule').value,p:{}};
        document.querySelectorAll('[data-second]').forEach(function(i){other.p[i.dataset.second]=i.valueAsNumber;});
        if ((rule==='sequence'||other.rule==='sequence') && $('#tf').value!=='1m') throw Error('Select 1 minute for this combination.');
        source=ST.composePython({rule:rule,p:p},other,$('#joinRules').value,+$('#within').value);
      } else source = cs ? ST.cTraderSource(Object.assign(readForm(),{rule:rule,p:p}),$('#tf').value) : ST.pythonSource({rule:rule, p:p}); }
    catch (e) { msg(e.message); return; }
    if (!edit || cs) {
      var link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([source], {type:'text/plain;charset=utf-8'}));
      link.download = cs ? 'Aureum'+rule[0].toUpperCase()+rule.slice(1)+'Signals.cs' : 'aureum-' + rule + '.py';
      link.click();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 30000);
      return;
    }
    if (PYCODE !== PY_EXAMPLE && PYCODE !== source &&
        !window.confirm('Replace the Python editor contents? Unsaved Python edits will be lost.')) return;
    resetDraft();
    PYCODE = source;
    $('#rule').value = PY;
    S = readForm();
    paramsFill(); axisChoices();
    last = null; LAST_OPT = null; OPT_ROWS = [];
    $('#optOut').textContent = '';
    $('#out').textContent = 'Python ready. Check the code, then run the test.';
    $('#pycode').focus();
  }
  $('#savePyFile').onclick=function(){
    var a=document.createElement('a');
    a.download='aureum-strategy.py'; a.href=URL.createObjectURL(new Blob([$('#pycode').value],{type:'text/plain'})); a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},30000);
  };
  $('#openPython').onclick = function () { exportRule(true); };
  $('#downloadCSharp').onclick = function () { exportRule('csharp'); };
  $('#downloadPython').onclick = function () { exportRule(false); };
  $('#rule').addEventListener('change', function () { $('#executionEngine').value='native';syncExecutionEngine();if (!isPy()) S = ST.cleanSpec(Object.assign(readForm(), { rule: $('#rule').value, p: ST.defaults($('#rule').value) })); paramsFill(); axisChoices(); });
  $('#targetMode').addEventListener('change', function () { updateTargetMode(); axisChoices(); resetDraft(); });
  $('#pycode').addEventListener('input', function () { PYCODE = $('#pycode').value; $('#pyTrust').checked = false; });
  $('#pycode').addEventListener('change',axisChoices);
  async function saveSetup(asVersion) {
    var name = $('#name').value.trim(); if (!name || writing) { if (!writing) msg('Give it a name first.'); return; }
    var version = asVersion ? editing : null;
    if (asVersion && !version) return;
    S = readForm(); msg('Saving…');
    if (isPy()) PYCODE = $('#pycode').value;
    var spec = Object.assign({}, S, {market:$('#mkt').value,frame:$('#tf').value,candles:$('#n').value}, isPy() ? { rule: PY, py: PYCODE } : {});
    var knownIds = new Set(saved.map(function (s) { return s.id; }));
    await writeSaved(Object.assign({action:'save',name:name,spec:spec}, version ? {id:version.id,expectedRevision:version.revision} : {}),function () {
      var item = version ? findSaved(version.id) : saved.find(function (s) { return !knownIds.has(s.id); });
      if (!item) { msg('Saved. Reload the list to see the version number.'); return; }
      editing = {id:item.id,revision:versionOf(item),name:item.name}; syncSavedControls();
      if (openedHistory === item.id) showHistory(item.id);
      msg('Saved version ' + editing.revision + ' of “' + item.name + '”.');
    });
  }
  $('#quickSaveSetup').onclick=function(){
    if($('#executionEngine').value==='pine'){openTool('pineLab',true);$('#pineQuickSave').click();return;}
    if(writing)return;
    var update=!!editing&&window.confirm('Save a new version of “'+editing.name+'”? Cancel to save a separate strategy.');
    if(!update){
      var suggested=($('#mkt').selectedOptions[0]?.textContent||'Market')+' '+$('#tf').value+' · '+($('#rule').selectedOptions[0]?.textContent||'Strategy');
      var chosen=window.prompt('Name this strategy setup',suggested.slice(0,60));
      if(chosen===null||!chosen.trim())return;
      $('#name').value=chosen.trim().slice(0,60);
    }
    saveSetup(update).catch(function(e){msg(e.message);});
  };
  $('#save').onclick = function () { saveSetup(false); };
  $('#saveRevision').onclick = function () { saveSetup(true); };

  // optimisation (21 Dec 2026): the settings to vary, the ranges from the boxes, and the table of the best; a click on a row loads its settings
  var OPT_ROWS = [];
  function axisChoices() {
    var R = ST.RULES[S.rule] || { p: [] }, opts = [['stopK', 'Stop (ATR ×)'], ['targetR', 'Target (R)'], ['trailK', 'Trailing stop (ATR ×)'], ['beR', 'Stop to entry at (R)'], ['entryK', 'Entry offset (ATR ×)'], ['partialR', 'Take part at (R)'], ['partialPct', 'Part taken (%)'], ['maxBars', 'Leave after (candles)']].concat(R.p.map(function (x) { return ['p.' + x[0], x[1]]; }));
    if (readForm().targetMode==='m15-extreme') opts=opts.filter(function(x){return x[0]!=='targetR';});
    if (isPy()) {
      opts=opts.filter(function(x){return !x[0].startsWith('p.');});
      try { Object.keys(ST.pythonInputs($('#pycode').value)).forEach(function(k){opts.push(['p.'+k,'Python · '+k]);}); }
      catch(e){ $('#optMsg').textContent=e.message; }
    }
    var none = '<option value="">None</option>';
    $('#axA').innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
    $('#axB').innerHTML = none + opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
    $('#axC').innerHTML = $('#axB').innerHTML; $('#axB').value = ''; $('#axC').value = ''; var d = { stopK: [1, 2, 0.5], targetR: [1, 3, 1] };
    var a = $('#axA').value; $('#aFrom').value = (d[a] || [1, 3, 0.5])[0]; $('#aTo').value = (d[a] || [1, 3, 0.5])[1]; $('#aStep').value = (d[a] || [1, 3, 0.5])[2];
  }
  function rangeVals(from, to, step) { var out = [], f = +from, t = +to, st = +step; if (!(st > 0) || !(t >= f) || !Number.isFinite(f) || !Number.isFinite(t)) return null; for (var v = f, k = 0; v <= t + st / 1e6 && k < 200; v += st, k++) out.push(+v.toFixed(6)); return out; }
  var gridId=0, gridCancel=null;
  $('#cancelGrid').onclick=function(){gridId++;if(gridCancel)gridCancel();else if(isPy())window.CPPY.cancel();$('#optMsg').textContent='Cancelling the grid…';};
  function nativeGrid(B,spec,axes,rank,valid){
    const jobs=ST.splitGrid(axes,Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1,Math.floor(80000/B.length)||1)));
    const url=new URL(document.querySelector('script[src*="cp-strategy.js"]').src);url.searchParams.set('discovery','1');
    return new Promise(function(resolve,reject){
      let finished=false,timer,poll;const workers=[],results=new Array(jobs.length);let remaining=jobs.length;
      function finish(error,value){if(finished)return;finished=true;clearTimeout(timer);clearInterval(poll);workers.forEach(w=>w.terminate());gridCancel=null;if(error)reject(Error(error));else resolve(value);}
      gridCancel=()=>finish('Grid cancelled.');
      timer=setTimeout(()=>finish('Optimisation timed out. Try fewer candles or combinations.'),90000);
      poll=setInterval(()=>{if(!valid())finish('Grid cancelled or setup changed.');},250);
      try{jobs.forEach(function(axis,i){
        const w=new Worker(url);workers.push(w);
        w.onerror=()=>finish('Optimisation worker failed.');
        w.onmessage=function(e){if(finished)return;const result=e.data;if(!result||result.error)return finish(result&&result.error||'Invalid optimisation result.');results[i]=result;w.terminate();remaining--;$('#optRun').textContent='Optimising · '+(jobs.length-remaining)+'/'+jobs.length+' batches';if(!remaining)finish(null,ST.mergeGrid(results,spec,rank));};
        w.postMessage({mode:'grid',bars:B,spec:spec,axes:axis,rank:rank});
      });}catch(e){finish(e.message||'Unable to start optimisation workers.');}
    });
  }
  function runOpt() {
    var msgEl = $('#optMsg'); msgEl.textContent = '';
    if ($('#run').disabled) { msgEl.textContent = 'Wait for the test to finish or cancel it first.'; return; }
    if (isPy() && !$('#pyTrust').checked) { msgEl.textContent = 'Review the Python code, then check the trust box before optimising it.'; $('#pyTrust').focus(); return; }
    var A = $('#axA').value, B2 = $('#axB').value, axes = [];
    var va = rangeVals($('#aFrom').value, $('#aTo').value, $('#aStep').value); if (!va) { msgEl.textContent = 'Give setting A a range: from, to (not below from) and a step above 0.'; return; }
    axes.push({ key: A, values: va });
    if (B2) { var vb = rangeVals($('#bFrom').value, $('#bTo').value, $('#bStep').value); if (!vb) { msgEl.textContent = 'Give setting B a range, or choose None.'; return; } axes.push({ key: B2, values: vb }); }
    var C2 = $('#axC').value; if (C2) { var vc = rangeVals($('#cFrom').value, $('#cTo').value, $('#cStep').value); if (!vc) { msgEl.textContent = 'Give setting C a range, or choose None.'; return; } axes.push({ key: C2, values: vc }); }
    if (new Set(axes.map(function (a) { return a.key; })).size !== axes.length) { msgEl.textContent = 'Choose a different setting for each of A, B and C.'; return; }
    var total = axes.reduce(function (n, a) { return n * a.values.length; }, 1);
    if (total > ST.MAX_RUNS) { msgEl.textContent = total + ' combinations is more than ' + ST.MAX_RUNS + ': narrow the range or take one setting.'; return; }
    var b = $('#optRun'); b.disabled = true; b.textContent = 'Reading the candles…';
    var snapshot=readForm(), py=isPy(), code=$('#pycode').value, stamp=fingerprint(), id=++gridId, rank=$('#rankBy').value;
    function valid(){return id===gridId && stamp===fingerprint() && (!py || code===$('#pycode').value);}
    $('#cancelGrid').hidden=false; $('#optOut').textContent=''; LAST_OPT=null; OPT_ROWS=[]; $('#optSaveRow').hidden=true;
    return candles($('#mkt').value, $('#tf').value, $('#n').value).then(async function (B) {
      if(!valid())throw Error('Grid cancelled or setup changed.');
      if(py)b.textContent='Testing Python on training candles…';
      var res=py ? await ST.optimisePython(B,snapshot,axes,rank,code,function(src,bars){return window.CPPY.run(src,bars);},valid,window.CPPY.parallelism) : await nativeGrid(B,snapshot,axes,rank,valid);
      if(!valid())throw Error('Grid cancelled or setup changed.');
      if (res.error) throw new Error(res.error);
      OPT_ROWS = res.rows.slice(0, 20); LAST_OPT = { axes: axes, rank: res.rank, tried: res.tried, tCrit: res.tCrit, rows: OPT_ROWS, spec: snapshot, market: $('#mkt').value + ' · ' + $('#tf').value }; $('#optSaveRow').hidden = false;
      var NAMES = { stopK: 'Stop', targetR: 'Target', trailK: 'Trail', beR: 'Break-even', entryK: 'Entry offset', partialR: 'Part at', partialPct: 'Part %', maxBars: 'Leave after' }, lab = function (k) { return NAMES[k] || k.slice(2); };
      $('#optOut').innerHTML = optTable(res.words, lab);
    }).catch(function (e) { msgEl.textContent = e.message || String(e); })
      .then(function () { $('#cancelGrid').hidden=true; b.disabled = false; b.textContent = 'Run the optimisation'; });
  }
  var LAST_OPT = null;
  function optTable(words, lab) {
    return '<p class="meta">' + words.map(esc).join(' ') + '</p><table><thead><tr><th>Settings</th><th>Trades</th><th>Avg R</th><th>Total R</th><th>PF</th><th>t</th><th>Worst fall R</th><th>Clears the bar</th></tr></thead><tbody>' +
        OPT_ROWS.map(function (r, i) {
          var name = Object.keys(r.over).map(function (k) { return lab(k) + ' ' + r.over[k]; }).join(', ');
          return '<tr data-row="' + i + '" tabindex="0" style="cursor:pointer"><th>' + esc(name) + '</th><td>' + r.n + '</td><td class="' + (r.mean > 0 ? 'up' : 'dn') + '">' + sgn(r.mean) + '</td><td>' + sgn(r.total, 1) + '</td><td>' + fx(r.pf) + '</td><td>' + tText(r.t) + '</td><td>' + fx(r.maxDD, 1) + '</td><td>' + (r.clears ? 'Yes' : 'No') + '</td></tr>';
        }).join('') + '</tbody></table><p class="meta">Click a row to load its settings. Running the full test reveals the reserved period.</p>';
  }
  var OPTS = [];
  function listOpts() {
    $('#optSaved').innerHTML = OPTS.length ? OPTS.map(function (o) { return '<div><span>' + esc(o.name) + ' <small class="meta">' + esc(o.market || '') + ', ' + (o.tried || 0) + ' tried</small></span><span><button class="btn small" type="button" data-oview="' + esc(o.id) + '">View</button> <button class="btn small" type="button" data-odel="' + esc(o.id) + '">Delete</button></span></div>'; }).join('') : '<p class="meta">No saved results yet.</p>';
  }
  $('#optSave').addEventListener('click', function () {
    var name = $('#optName').value.trim(), m = $('#optMsg'); if (!LAST_OPT) return; if (!name) { m.textContent = 'Give the results a name first.'; return; }
    api({ action: 'saveOpt', name: name, opt: LAST_OPT }).then(function (j) { OPTS = j.opts || []; listOpts(); $('#optName').value = ''; m.textContent = 'Saved “' + name + '” to your account.'; }).catch(function (x) { m.textContent = x.message; });
  });
  $('#optSaved').addEventListener('click', function (e) {
    var v = e.target.closest('[data-oview]'), d = e.target.closest('[data-odel]');
    if (v) { var o = OPTS.find(function (x) { return x.id === v.dataset.oview; }); if (!o) return; OPT_ROWS = (o.rows || []).map(function (r) { return r.pf === 0 && r.total > 0 ? Object.assign({}, r, { pf: null }) : r; });   // results saved before 23 Dec 2026 hold 0 where no trade lost
      var NAMES = { stopK: 'Stop', targetR: 'Target', trailK: 'Trail', beR: 'Break-even', entryK: 'Entry offset', partialR: 'Part at', partialPct: 'Part %', maxBars: 'Leave after' };
      $('#optOut').innerHTML = optTable(['Saved (older runs may use all candles) “' + o.name + '”, ' + (o.tried || 0) + ' tried on ' + (o.market || 'a market') + '; a result needed t above ' + (o.tCrit != null ? o.tCrit.toFixed(2) : '–') + '.'], function (k) { return NAMES[k] || k.slice(2); }); }
    if (d) api({ action: 'deleteOpt', id: d.dataset.odel }).then(function (j) { OPTS = j.opts || []; listOpts(); });
  });
  function applyRow(i) {
    var r = OPT_ROWS[i]; if (!r) return;
    if(isPy()){
      var values={};
      Object.keys(r.over).forEach(function(k){if(k.startsWith('p.'))values[k.slice(2)]=r.over[k];});
      try { PYCODE=ST.pythonVariant($('#pycode').value,values); $('#pycode').value=PYCODE; $('#pyTrust').checked=false; }
      catch(e){$('#optMsg').textContent=e.message;return;}
    }
    Object.keys(r.over).forEach(function (k) {
      if (k.indexOf('p.') !== 0) { var f = document.getElementById(k); if (f) f.value = r.over[k]; }
      else { var inp = document.querySelector('[data-p="' + k.slice(2) + '"]'); if (inp) inp.value = r.over[k]; }
    });
    updateContext(); $('#optMsg').textContent = 'Settings loaded. Run the test to view the full period.';
  }
  $('#optRun').addEventListener('click', runOpt);
  $('#optOut').addEventListener('click', function (e) { var tr = e.target.closest('[data-row]'); if (tr) applyRow(+tr.dataset.row); });
  $('#optOut').addEventListener('keydown', function (e) { var tr = e.target.closest('[data-row]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); applyRow(+tr.dataset.row); } });
  $('#axA').addEventListener('change', function () { var d = { stopK: [1, 2, 0.5], targetR: [1, 3, 1] }, a = $('#axA').value, v = d[a] || [1, 3, 0.5]; $('#aFrom').value = v[0]; $('#aTo').value = v[1]; $('#aStep').value = v[2]; });
  $('#rule').addEventListener('change', function () { setTimeout(axisChoices, 0); });

  // several markets (21 Dec 2026, item 7): one market after another with the same settings, then the book of all their trades
  function pfFill() { $('#pfList').innerHTML = MARKETS.map(function (m, i) { return '<label style="display:flex;gap:6px;align-items:center;font:500 13px/1.3 var(--sans)"><input type="checkbox" value="' + m[0] + '"' + (i < 4 ? ' checked' : '') + '> ' + esc(m[1]) + '</label>'; }).join(''); }
  var portfolioTask=null,portfolioReceipt=null;
  function refreshPortfolioSetup(){
    const el=$('#pfSetup');if(!el)return;
    const selected=[...document.querySelectorAll('#pfList input:checked')].map(e=>e.value).join(',');
    if(portfolioTask){
      el.textContent='Running a frozen '+portfolioTask.plan.timeframe+' setup; changes apply to the next run.';
      return;
    }
    if(!portfolioReceipt)return;
    const p=portfolioReceipt;
    const changed=p.timeframe!==$('#tf').value||p.requestedCandles!==$('#n').value||p.markets.join(',')!==selected||
      JSON.stringify(p.settings)!==JSON.stringify(readForm())||$('#executionEngine').value==='pine';
    el.textContent='Last report: '+p.timeframe+' · '+(p.requestedCandles==='since2020'?'since 2020':p.requestedCandles+' requested candles')+
      ' · '+(ST.RULES[p.settings.rule]?.name||p.settings.rule)+(changed?' · Current selection differs.':'');
  }
  $('#pfList').addEventListener('change',refreshPortfolioSetup);
  $('#app').addEventListener('input',refreshPortfolioSetup);
  $('#app').addEventListener('change',refreshPortfolioSetup);
  function marketVerdict(rec){
    var ok=rec.marketsReport.filter(function(x){return x.status==='completed'&&x.trades>=30;}),up=ok.filter(function(x){return x.meanR>0;}),bar=ST.tNeeded(Math.max(1,ok.length)),clear=ok.filter(function(x){return x.t>=bar;});
    if(!ok.length)return 'Verdict: no market has 30 trades yet, too few to say anything. Add candles.';
    return 'Verdict: '+up.length+' of '+ok.length+' markets with 30 or more trades made money; '+(clear.length?clear.map(function(x){return (MARKETS.find(function(m){return m[0]===x.market;})||[0,x.market])[1];}).join(', ')+' clear'+(clear.length===1?'s':'')+' t '+bar.toFixed(1):'none clears t '+bar.toFixed(1))+', the bar for '+ok.length+' tries. A rule that is real tends to work on related markets too, not on one alone.';
  }
  async function runPf() {
    var m=$('#pfMsg'), picks=[...document.querySelectorAll('#pfList input:checked')].map(x=>x.value);
    if(portfolioTask)return;
    if(isPy()||$('#executionEngine').value==='pine'){m.textContent='Multi-market testing uses built-in rules. Select Native / Python and a built-in rule in Setup.';return;}
    if(picks.length<2){m.textContent='Tick at least two markets.';return;}
    if(['run','optRun','pineRun','pyIndRun'].some(id=>$('#'+id).disabled)){m.textContent='Wait for the current test to finish.';return;}
    const lab=window.AstraeaPortfolio, plan=lab.snapshot(picks,$('#tf').value,$('#n').value,readForm(),Date.now());
    const controller=new AbortController(),button=$('#pfRun'),cancel=$('#pfCancel'), receipt=$('#pfReceipt');
    portfolioTask={plan,controller};button.disabled=true;cancel.hidden=false;receipt.disabled=true;refreshPortfolioSetup();
    const nm=key=>MARKETS.find(x=>x[0]===key)?.[1]||key;
    try{
      const data=await lab.run(plan,{
        load:(key,s,signal)=>candles(key,s.timeframe,s.range,null,{signal,asOf:s.asOf}),
        evaluate:(bars,spec)=>ST.run(bars,spec),signal:controller.signal,
        progress:(i,n,key)=>{m.textContent='Testing '+(i+1)+' of '+n+' · '+nm(key);}
      });
      const pf=ST.portfolio(data,plan.spec), rec=lab.report(plan,data,pf);
      const n=v=>Number.isFinite(v)?fx(v,2).replace('-','−'):'—';
      const utc=v=>Number.isSafeInteger(v)?new Date(v*1000).toISOString().slice(0,16).replace('T',' ')+'Z':'—';
      const row=(name,x)=>'<tr><th scope="row">'+esc(name)+'</th><td>'+x.trades+'</td><td>'+n(x.meanR)+'</td><td>'+n(x.netR)+'</td><td>'+
        (x.profitFactorState==='no-losses'?'No losses':n(x.profitFactor))+'</td><td>'+tText(x.t)+'</td><td>'+n(x.holdoutMeanR)+'</td><td>'+
        (x.candles?x.candles+' · '+utc(x.firstOpenUTC)+' → '+utc(x.lastOpenUTC):'See market rows')+'</td></tr>';
      $('#pfOut').innerHTML='<p class="meta">'+rec.completed+' of '+rec.markets.length+' markets completed. '+
        (rec.combined?'Overlapping trades are counted sequentially; shared margin is not simulated.':'Combined result withheld because one or more markets did not complete.')+'</p>'+
        '<div style="overflow:auto"><table><thead><tr><th>Market</th><th>Trades</th><th>Avg R</th><th>Net R</th><th>PF</th><th>t</th><th>Reserved avg R</th><th>Closed candle coverage (UTC)</th></tr></thead><tbody>'+
        rec.marketsReport.map(x=>x.status==='failed'?'<tr><th scope="row">'+esc(nm(x.market))+'</th><td colspan="7">'+esc(x.error)+'</td></tr>':row(nm(x.market),x)).join('')+
        (rec.combined?row('All, as one book',{trades:pf.all.n,meanR:pf.all.mean,netR:pf.all.total,profitFactor:pf.all.pf,profitFactorState:pf.all.pf===Infinity?'no-losses':'number',t:pf.all.t}):'')+
        '</tbody></table></div>'+(rec.combined?'<p class="meta">Sequential return '+sgn(rec.combined.sequentialReturn*100,1)+'% · peak-to-trough drawdown '+fx(rec.combined.maxDrawdown*100,1)+'%.</p>':'')+'<p class="meta" data-market-verdict>'+esc(marketVerdict(rec))+'</p>';
      portfolioReceipt=rec;receipt.hidden=false;m.textContent=rec.combined?'Market report complete.':'Market report complete with missing results.';
    }catch(error){
      m.textContent=controller.signal.aborted?'Market test cancelled. Previous report unchanged.':String(error?.message||'Market test could not finish.');
    }finally{
      portfolioTask=null;button.disabled=false;cancel.hidden=true;receipt.disabled=false;refreshPortfolioSetup();
    }
  }
  $('#pfCancel').onclick=()=>portfolioTask?.controller.abort();
  $('#pfReceipt').onclick=function(){
    if(!portfolioReceipt||portfolioTask)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(portfolioReceipt,null,2)+'\n'],{type:'application/json'}));
    a.download='astraea-market-receipt.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
  $('#pfRun').addEventListener('click', runPf);

  // Hyperion is mounted only after the authenticated Macro identity and private state are verified.
  var workspaceIdea;
  async function mountHyperion(){
    if(!ME||!ME.account||!['macro','owner','fred'].includes(ME.account.u)||$('#hyperionPanel'))return;
    var state=await api({action:'hyperionRead'}), baseline=CT.normalize(chartPrefs), baseFocus=$('#app').dataset.chartFocus==='yes';
    var root=document.createElement('aside');root.id='hyperionPanel';root.dataset.companion=ME.account.u==='fred'?'atassa':ME.account.u==='owner'?'saturn':'hyperion';root.setAttribute('aria-label','Private workspace assistant');
    var saturn=root.dataset.companion==='saturn',atassa=root.dataset.companion==='atassa',name=atassa?'Atassa':saturn?'Saturn':'Hyperion';
    var avatar=window.AureumCompanionAvatar?window.AureumCompanionAvatar.make(atassa?'atassa':saturn):'<span aria-hidden="true">◉</span>';
    root.setAttribute('aria-label',name+' workspace assistant');
    root.innerHTML='<button type="button" id="hyperionPet" aria-expanded="false" aria-controls="hyperionConsole"><span class="hyperion-hole" aria-hidden="true">'+avatar+'</span><span class="pet-copy"><span class="hyperion-name">'+name+'</span><span class="pet-caption">Workspace companion · Ready</span></span><span class="pet-open" aria-hidden="true">⌃</span></button><section id="hyperionConsole" aria-label="'+name+' assistant console" hidden><header><div class="pet-header-copy"><strong>'+name.toUpperCase()+'</strong><small>Research companion / Astraea</small></div><button id="hyperionClose" type="button" aria-label="Minimize assistant">−</button></header><div class="pet-body"><p class="pet-intro">Ask in plain words: “test RSI on Nasdaq 15m, target 3R”, “is it luck?”, “which timeframe is best”. I say so when I can’t do something.</p><div class="pet-context" id="hyperionContext"></div><div class="pet-actions"><button type="button" data-prompt="What should we do next?">Next idea</button><button type="button" id="petDiagnoseRun">Check latest run</button><button type="button" data-prompt="Review Pine locally">Review Pine locally</button><button type="button" id="petRunReviewedPine" hidden>Run reviewed Pine…</button><small class="pet-group">Test</small><button type="button" data-prompt="run backtest">Run backtest</button><button type="button" data-prompt="Which timeframe is best">Best timeframe</button><button type="button" data-prompt="Which rule is best">Best rule</button><small class="pet-group">Understand the last test</small><button type="button" data-prompt="Is it luck?">Is it luck?</button><button type="button" data-prompt="Why did it lose?">Why did it lose?</button><button type="button" data-prompt="Best hours">Best hours</button><button type="button" data-prompt="analyse results">Analyse results</button><button type="button" data-prompt="Improve it">Improve it</button><small class="pet-group">Build</small><button type="button" data-prompt="Add a 200 EMA">Add 200 EMA</button><button type="button" data-tool="aiCodePanel">Strategy &amp; indicator lab ↗</button><button type="button" data-prompt="What can you do?">What can you do?</button></div><p id="hyperionStatus" role="status">Ready for your request.</p><div id="hyperionTranscript" role="log" aria-label="Conversation"></div><div id="hyperionNotes"></div><section id="hyperionRepair" class="pet-repair" hidden aria-label="Code diagnostics"><div class="pet-repair-top"><strong>Code diagnostics</strong><button type="button" id="petRepairClose" aria-label="Close code diagnostics">×</button></div><label>Source <select id="petRepairTarget"><option value="pineSource">Pine editor</option><option value="pycode">Python strategy</option><option value="pyIndSource">Python indicator</option></select></label><p id="petRepairStatus" role="status"></p><div class="pet-repair-actions"><button type="button" id="petInspect">Check code</button><button type="button" id="petSuggest">Suggest a fix</button></div><div id="petRepairOutput" hidden><p id="petRepairExplanation"></p><details><summary>Original source</summary><pre id="petRepairOriginal"></pre></details><label for="petRepairCode">Suggested replacement</label><textarea id="petRepairCode" readonly spellcheck="false"></textarea><div class="pet-repair-actions"><button type="button" id="petCopyFix">Copy suggestion</button><button type="button" id="petApplyFix">Apply to editor</button></div></div></section><button type="button" id="petDebugOpen" class="pet-debug-open">Inspect / repair code ↗</button><form id="hyperionForm"><label for="hyperionPrompt">Ask '+name+'</label><textarea id="hyperionPrompt" maxlength="2000" required placeholder="Ask about your strategy or tell me what to do…"></textarea><button class="pet-submit" type="submit">Send ↑</button></form><div class="pet-footer"><button id="hyperionUndo" type="button">Undo workspace change</button><button id="hyperionClearChat" type="button">Clear chat</button></div></div></section>';
    document.body.append(root);
    $('#hyperionPet').setAttribute('aria-label','Open '+name+' assistant');$('#hyperionPet').title=name+' · Workspace assistant';
    var panel=$('#hyperionConsole'), pet=$('#hyperionPet'), status=$('#hyperionStatus'), form=$('#hyperionForm'), undo=$('#hyperionUndo'), busy=false,transcript=$('#hyperionTranscript'),reviewedRun=null,runReviewedButton=$('#petRunReviewedPine');
    const privateChat=document.createElement('input');privateChat.type='checkbox';
    if(ME.account.u!=='owner'){
      const label=document.createElement('label');label.className='meta';
      label.append(privateChat,document.createTextNode(' Allow free OpenRouter chat for unmatched prompts (current message only)'));
      form.before(label);
    }
    if(atassa&&window.AureumAtassaICT)window.AureumAtassaICT.mount(panel,api);
    var moods=window.AureumCompanionAvatar?.attach(root,pet,panel,api,ME.account.u);
    if(moods?.coach)moods.coach.scenario=q=>window.AureumResearch?.scenario?.(q,()=>{
      if(!last||prefixTask||job||$('#kpis').getAttribute('aria-busy')==='true'||last.key!==fingerprint())return null;
      const failure=scriptFailures[editorId()];
      if(failure?.source!==undefined&&failure.source===$('#'+editorId()).value)return null;
      return last;
    });
    var staleIdea=false;
    workspaceIdea=function(kind,r){
      if(!moods?.coach)return;
      if(kind==='run'){
        staleIdea=false;
        moods.coach.offer(window.AureumCompanionAvatar.investigate(r,RUNS[1]),r);
      }else if(kind==='stale'){
        staleIdea=true;
        moods.coach.offer({key:'setup',title:'Setup changed',text:'You changed the setup. Those numbers are still from the previous test. I’d keep them as a baseline and run the new version separately.',detail:'The displayed result is for '+r.market+' '+r.frame+'. Compare both runs over the same dates before attributing a change to your settings.'});
      }else if(kind==='reset'||staleIdea){staleIdea=false;moods.coach.clear();}
    };
    var dialogHistory=[],vault=null,dialogKey='aureum-companion-dialog-v1:'+ME.account.u;
    var transcriptScrollQueued=false,followingTail=true,lastTop=0,scrollBody=transcript.closest('.pet-body');
    var jumpLatest=document.createElement('button');jumpLatest.id='petJumpLatest';jumpLatest.type='button';jumpLatest.hidden=true;
    jumpLatest.textContent='Latest ↓';jumpLatest.setAttribute('aria-label','Jump to latest reply');jumpLatest.setAttribute('aria-controls',transcript.id);
    $('#hyperionClose').before(jumpLatest);
    function atTranscriptTail(){return scrollBody.scrollHeight-scrollBody.scrollTop-scrollBody.clientHeight<=24;}
    function updateJump(){if(!panel.hidden)jumpLatest.hidden=!transcript.children.length||atTranscriptTail();}
    scrollBody.addEventListener('scroll',function(){
      if(panel.hidden)return;
      // Only a move by the reader, up or down, stops the following. A late event for a position we set ourselves is not one:
      // messages added since then leave the tail below, but the position is still the same.
      var top=scrollBody.scrollTop;if(atTranscriptTail())followingTail=true;else if(Math.abs(top-lastTop)>1)followingTail=false;
      lastTop=top;updateJump();
    },{passive:true});
    function scrollTranscript(){
      if(transcriptScrollQueued)return;transcriptScrollQueued=true;
      requestAnimationFrame(()=>{
        transcriptScrollQueued=false;if(panel.hidden)return;
        // The entire companion body scrolls; the log itself is not a scroll container.
        if(followingTail){scrollBody.scrollTop=scrollBody.scrollHeight;lastTop=scrollBody.scrollTop;}
        updateJump();
      });
    }
    jumpLatest.onclick=function(){
      followingTail=true;scrollTranscript();$('#hyperionPrompt').focus({preventScroll:true});
    };
    function message(role,body,remember=true,transient=false){if(remember&&role==='error')moods?.outcome('error');if(remember){dialogHistory.push({role:role,text:String(body).slice(0,600)});dialogHistory=dialogHistory.slice(-8);if(vault)vault.record(role,body).catch(()=>{});else try{sessionStorage.setItem(dialogKey,JSON.stringify(dialogHistory));}catch(e){}}var el=document.createElement('div'),label=document.createElement('small'),content=document.createElement('span');el.className='pet-message';el.dataset.role=role;if(transient)el.dataset.transient='true';label.textContent=role==='user'?'You':name;content.textContent=body;el.append(label,content);transcript.append(el);if(role==='assistant'&&(remember||transient))moods?.voice?.reply(body);else if(role==='error')moods?.voice?.stop();while(transcript.children.length>40)transcript.firstChild.remove();scrollTranscript();}
    try{var stored=JSON.parse(sessionStorage.getItem(dialogKey)||'[]');if(Array.isArray(stored)){dialogHistory=stored.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.text==='string').slice(-8).map(x=>({role:x.role,text:x.text.slice(0,600)}));dialogHistory.forEach(x=>message(x.role,x.text,false));}}catch(e){}
    function dropReviewedRun(){reviewedRun=null;runReviewedButton.hidden=true;}
    function context(){var n=$('#hyperionContext');n.replaceChildren();['Market: '+($('#mkt').selectedOptions[0]?.textContent||'—'),'Timeframe: '+$('#tf').value,chartData?'Last run: '+chartData.trades.length+' trades':'No completed backtest'].forEach(function(t){var e=document.createElement('span');e.textContent=t;n.append(e);});}
    $('#hyperionClose').onclick=function(){pet.click();};$('#hyperionClearChat').textContent='New chat';$('#hyperionClearChat').onclick=function(){if(busy)return;dropReviewedRun();if(vault)vault.newChat();else{followingTail=true;moods?.voice?.reset();transcript.replaceChildren();dialogHistory=[];$('#hyperionNotes').replaceChildren();scrollTranscript();}};
    root.querySelectorAll('[data-prompt]').forEach(function(b){b.onclick=function(){if(busy)return;const saved=$('#hyperionPrompt').value;$('#hyperionPrompt').value=b.dataset.prompt;form.requestSubmit();if(b.dataset.prompt==='What should we do next?')$('#hyperionPrompt').value=saved;};});
    $('#petDiagnoseRun').onclick=function(){if(busy)return;$('#hyperionPrompt').value='Diagnose latest Astraea backtest';form.requestSubmit();};
    root.querySelector('[data-tool]').onclick=function(){if(busy)return;openTool('aiCodePanel',true);pet.click();$('#aiInstructions').focus();};
    $('#hyperionPrompt').addEventListener('keydown',function(e){if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();form.requestSubmit();}});
    var cancelled=false,lastTask=null,stop=document.createElement('button');stop.type='button';stop.className='btn small';stop.textContent='Cancel remaining actions';stop.hidden=true;undo.before(stop);stop.onclick=function(){cancelled=true;stop.disabled=true;status.textContent='Cancelling remaining actions; already dispatched tasks may continue.';};
    function working(on){busy=on;if(on)moods?.start();else moods?.finish();stop.hidden=!on;stop.disabled=false;if(on)cancelled=false;root.dataset.working=String(on);pet.title=name+(on?' · Working…':' · Workspace assistant');root.querySelector('.pet-caption').textContent=on?'Working on your request…':'Workspace companion · Ready';root.querySelectorAll('[data-prompt],[data-tool],#petRunReviewedPine,#petDiagnoseRun').forEach(function(b){b.disabled=on;});form.querySelector('button').disabled=on;vault?.setBusy(on);undo.disabled=on||!state.history.length;}
    function render(){
      var p=Object.assign({},baseline),focus=baseFocus,notes=[];
      state.actions.forEach(function(a){if(a.type==='chart')Object.assign(p,a.settings);else if(a.type==='focus')focus=a.enabled;else if(a.type==='note'||a.type==='riskWidget')notes.push(a);});
      chartPrefs=CT.normalize(p);maCache=null;if(!chartPrefs.fib||chartPrefs.fibMode!=='manual'){fibDrawing=false;fibAnchors=[];}
      if(($('#app').dataset.chartFocus==='yes')!==focus)$('#chartFocus').click();
      syncChartFields(chartPrefs);redrawChart();
      var n=$('#hyperionNotes');n.replaceChildren();
      notes.forEach(function(a){
        var box=document.createElement('article'),title=document.createElement('strong'),body=document.createElement('p');
        if(a.type==='riskWidget'){
          title.textContent='Position size calculator';box.append(title);
          var inputs={};
          [['balance','Account balance'],['riskPct','Risk %'],['stopDistance','Stop distance (points)'],['valuePerPoint','Value per point per unit']].forEach(function(pair){
            var label=document.createElement('label'),input=document.createElement('input');label.textContent=pair[1];input.type='number';input.step='any';input.min='0';input.value=a[pair[0]];input.style.width='100%';label.append(input);box.append(label);inputs[pair[0]]=input;input.addEventListener('input',calc);
          });
          function calc(){var b=Number(inputs.balance.value),r=Number(inputs.riskPct.value),d=Number(inputs.stopDistance.value),v=Number(inputs.valuePerPoint.value);if(![b,r,d,v].every(Number.isFinite)||b<=0||r<=0||r>100||d<=0||v<=0){body.textContent='Enter valid positive values (risk at most 100%).';return;}var cash=b*r/100,units=cash/(d*v);body.textContent=Number.isFinite(units)?'Risk amount: '+cash.toFixed(2)+' · Position units: '+units.toPrecision(6)+' (before costs; verify broker contract specifications).':'Calculation exceeds supported range.';}
          box.append(body);calc();
        }else{title.textContent=a.title;body.textContent=a.text;box.append(title,body);}
        n.append(box);
      });
      undo.disabled=busy||!state.history.length;
    }
    function combine(old,actions){
      var chart={},focus=null,notes=[];
      old.concat(actions).forEach(function(a){if(a.type==='chart')Object.assign(chart,a.settings);else if(a.type==='focus')focus=a.enabled;else if(a.type==='note'||a.type==='riskWidget')notes.push(a);});
      var out=[];if(Object.keys(chart).length)out.push({type:'chart',settings:chart});if(focus!==null)out.push({type:'focus',enabled:focus});
      return out.concat(notes.slice(-10));
    }
    function analyseCompleted(){
      if(!chartData||!Array.isArray(chartData.trades))throw Error('Run a backtest first.');
      var R=chartData.trades.filter(function(t){return t.why!=='end'&&Number.isFinite(t.R);}).map(function(t){return t.R;});
      if(!R.length)throw Error('No completed trades to analyse.');
      var n=R.length,total=R.reduce(function(a,b){return a+b;},0),wins=R.filter(function(x){return x>0;}).length;
      var runs=Math.max(1,Math.min(500,Math.floor(1000000/n))),mc=ST.monte(R,runs,12345);
      var boot=n>=20&&n*runs<=2000000?ST.bootstrapRisk(R,runs,Math.min(5,n),12345):null;
      var bootstrapText=boot?' Block bootstrap ('+boot.runs+' historical resamples, '+boot.block+'-trade blocks): terminal R 5th/50th/95th percentiles '+boot.totalP05.toFixed(2)+' / '+boot.totalMedian.toFixed(2)+' / '+boot.totalP95.toFixed(2)+'; loss frequency '+(100*boot.lossFraction).toFixed(1)+'%; 95th-percentile drawdown '+boot.ddP95.toFixed(2)+' R.':' Block bootstrap requires at least 20 completed trades and a bounded workload.';
      var report=document.createElement('article'),h=document.createElement('strong'),p=document.createElement('p');
      h.textContent='Quantitative analysis · '+(chartData.market||'Current market');
      p.textContent=n+' completed trades · Win rate '+(100*wins/n).toFixed(1)+'% · Expectancy '+(total/n).toFixed(3)+' R · Total '+total.toFixed(2)+' R. '+(mc?'Shuffled-trade Monte Carlo ('+mc.runs+' runs): median drawdown '+mc.ddMid.toFixed(2)+' R, 95th percentile '+mc.ddBad.toFixed(2)+' R. ':'At least five trades required for Monte Carlo. ')+(n<30?'Small sample. ':'')+'Trade-order simulations do not estimate future profitability or account for changing market regimes.'+bootstrapText;
      report.append(h,p);$('#hyperionNotes').append(report);
    }
    pet.onclick=function(){panel.hidden=!panel.hidden;pet.setAttribute('aria-expanded',String(!panel.hidden));root.querySelector('.pet-open').textContent=panel.hidden?'⌃':'⌄';if(!panel.hidden){context();scrollTranscript();vault?.ensure().catch(e=>{status.textContent=e.message;});$('#hyperionPrompt').focus();}};
    // Diagnostics never send source until the user explicitly requests sharing.
    // Generated Python is never executed by this repair flow.
    var repair=$('#hyperionRepair'),repairTarget=$('#petRepairTarget'),repairStatus=$('#petRepairStatus'),repairEpoch=0,repairProposal=null,repairSnapshot=null,repairLock=false;
    function editorId(){return selectedTool==='pineLab'?'pineSource':selectedTool==='pythonIndicator'?'pyIndSource':isPy()?'pycode':null;}
    function kindFor(id,source){return id==='pineSource'?(/^\s*strategy\s*\(/m.test(source)?'strategy':'indicator'):id==='pycode'?'strategy':'indicator';}
    function readRepair(){var id=repairTarget.value,source=$('#'+id).value;return {id:id,source:source,language:id==='pineSource'?'pine':'python',kind:kindFor(id,source)};}
    function resetRepair(){repairEpoch++;repairProposal=null;repairSnapshot=null;$('#petRepairOutput').hidden=true;$('#petRepairCode').value='';$('#petApplyFix').disabled=true;}
    function openRepair(id){resetRepair();repair.hidden=false;if(id)repairTarget.value=id;var d=readRepair(),f=scriptFailures[d.id];repairStatus.textContent=f&&f.source===d.source?'Last execution error: '+f.error:'Check the current editor or request a review-only suggestion.';repair.scrollIntoView({block:'nearest'});}
    function inspectSource(d){
      var f=scriptFailures[d.id],actual=f&&f.source===d.source?f.error:null;
      if(!d.source.trim())return {error:'Editor is empty.',actual:actual,check:'No source'};
      if(d.language==='python')return {error:actual,actual:actual,check:actual?'Recorded runtime error.':'No recorded runtime error for this exact source. Python requires review and explicit trust before execution; it has not been run.'};
      try{
        if(window.AstraeaHTF.requirements(d.source).length)return {error:actual,actual:actual,check:'External market series need historical comparison data. Local synthetic test skipped.'};
        checkPineDraft({code:d.source,kind:d.kind});
        return {error:actual,actual:actual,check:'Synthetic Pine check passed. Real-market behavior and intended strategy still require review.'};
      }catch(e){return {error:String(e.message||e),actual:actual,check:'Synthetic Pine check failed: '+String(e.message||e)};}
    }
    $('#petDebugOpen').onclick=function(){openRepair(editorId());};$('#petRepairClose').onclick=function(){resetRepair();repair.hidden=true;};repairTarget.onchange=function(){openRepair(repairTarget.value);};
    document.addEventListener('astraea-script-failure',function(e){if(!repairLock){openRepair(e.detail.id);moods?.coach?.offer({key:'error',title:'Script error',text:'The '+(e.detail.id==='pineSource'?'Pine':'Python')+' script stopped. Let’s check the first error before changing anything else.',detail:'Open Code diagnostics and inspect the original line. I won’t send your code for a repair unless you ask.'});}});
    $('#petInspect').onclick=function(){if(repairLock)return;resetRepair();var d=readRepair(),result=inspectSource(d);repairStatus.textContent=(result.actual?'Actual error: '+result.actual+' · ':'')+result.check;};
    // Keep repair bounded, source-preserving, and distinguish engine limitations from defects.
    function compatibilityGap(error){
      return /(?:not supported|unsupported|not implemented|external (?:market|series|data)|point value|requires its exact version source|function-only modules|No exact historical feed|comparison candles|complete higher timeframe candles|volume data|timeframe.*before running)/i.test(String(error||''));
    }
    function criticalPineFeatures(source){
      var code=source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*/g,'');
      return ['request.security','strategy.entry','strategy.exit','strategy.close','strategy.close_all','strategy.order','strategy.position_avg_price','strategy.position_size','syminfo.pointvalue','qty_percent','trail_offset','trail_price','trail_points','input.session','barmerge.lookahead_on','barmerge.lookahead_off','time(','time_close('].filter(function(k){return code.replace(/\s+/g,'').includes(k);});
    }
    async function suggestRepair(){
      if(repairLock||busy)return;var d=readRepair();if(!d.source.trim()){repairStatus.textContent='Paste code into the selected editor first.';return;}
      if(d.source.length>20000){repairStatus.textContent='AI requests accept up to 20,000 characters. Original source preserved.';return;}
      var result=inspectSource(d);
      if(d.language==='pine'&&compatibilityGap(result.actual||result.error)){
        repairStatus.textContent='Engine or data compatibility blocker: '+(result.actual||result.error)+'. This is not proof that the Pine source is invalid. No automatic rewrite will remove trading features.';
        lastTask={message:repairStatus.textContent};message('assistant',repairStatus.textContent);return;
      }
      if(!window.confirm('Share the exact source and diagnostic with the configured AI provider for up to two repair attempts? This uses AI allowance. The original stays unchanged until you approve a validated suggestion.'))return;
      resetRepair();var epoch=repairEpoch;repairLock=true;working(true);$('#petSuggest').disabled=$('#petInspect').disabled=true;
      var source=d.source,diagnostic=(result.actual?'Actual error: '+result.actual+'; ':'')+result.check,reply=null,check='',canApply=false;
      var stillCurrent=function(){return !cancelled&&epoch===repairEpoch&&$('#'+d.id).value===d.source;};
      var stage=function(t){repairStatus.textContent=t;status.textContent=t;lastTask={message:t};};
      try{
        for(var attempt=1;attempt<=2;attempt++){
          if(!stillCurrent())throw Error('Repair cancelled or source changed. Original preserved.');
          stage('Diagnosing and repairing · attempt '+attempt+' of 2');
          reply=await api({action:'aiCode',operation:'debug',language:d.language,kind:d.kind,source:source,shareSource:true,prompt:('Diagnose the exact error and return a minimal complete repair. Preserve entry, exit, session, position sizing, higher timeframe, trailing stop and risk semantics. If the runtime lacks support, explain that limitation rather than removing behavior. Never invent completed tests. '+diagnostic).slice(0,3900)});
          refreshAIUsage();if(!stillCurrent())throw Error('Repair cancelled or source changed. Original preserved.');
          if(reply.requiresReview!==true||reply.operation!=='debug'||reply.language!==d.language||reply.kind!==d.kind||typeof reply.code!=='string'||!reply.code.trim())throw Error('Invalid repair response.');
          if(d.language!=='pine'){
            stage('Checking Python syntax and entry point · attempt '+attempt+' of 2');
            try{await window.CPPY.check(reply.code,d.kind);canApply=true;check='Python syntax and entry point passed. Candidate code was not executed; review and trust it before a runtime test.';break;}
            catch(e){check='Python syntax check failed: '+e.message;if(!stillCurrent()||attempt===2||reply.code===source||/runtime|worker|connection|cancelled/i.test(e.message))break;source=reply.code;diagnostic='Previous candidate failed syntax or entry point check: '+String(e.message).slice(0,1000);continue;}
          }
          stage('Validating proposed Pine source · attempt '+attempt+' of 2');
          var removed=criticalPineFeatures(d.source).filter(function(k){return !criticalPineFeatures(reply.code).includes(k);});
          if(removed.length){check='Potential strategy behavior loss: '+removed.join(', ')+'. Suggestion blocked.';break;}
          try{
            if(window.AstraeaHTF.requirements(reply.code).length){check='External market data required; validation incomplete. Suggestion blocked.';break;}
            checkPineDraft({code:reply.code,kind:d.kind});
            stage('Checking repaired source on selected historical candles…');
            var stamp=fingerprint(),market=$('#mkt').value,tf=$('#tf').value,settings=readForm(),n=Math.min(5000,Number($('#n').value)||5000);
            var guard=/timeframe\.period\s*!=\s*["'](\d+)["']/.exec(reply.code);
            if(guard&&tf!==guard[1]+'m'){check='Suggested code passed the synthetic Pine check. Select '+guard[1]+'m for historical validation before applying.';break;}
            var B=(await candles(market,tf,String(n))).slice(-5000);
            if(!stillCurrent()||stamp!==fingerprint())throw Error('Source or setup changed; validation cancelled.');
            var tested=pineBacktest(reply.code,B,settings,window.MS_SCRIPT,ST.TF_SEC[tf]);
            if(!stillCurrent()||stamp!==fingerprint())throw Error('Source or setup changed; validation cancelled.');
            if(!!tested.data.strategy!==(d.kind==='strategy'))throw Error('Historical result does not match original script kind.');
            canApply=true;check='Suggested code passed the synthetic Pine check and historical execution on '+market+' '+tf+' · '+B.length+' candles · '+(tested.result?tested.result.trades.length+' simulated trades':tested.data.plots.length+' plots')+'. Historical equivalence to TradingView is not established.';break;
          }catch(e){
            check='Suggested code still fails the synthetic check: '+e.message;
            if(!stillCurrent()||compatibilityGap(e.message)||/setup changed|validation cancelled|historical candles|fetch|network/i.test(e.message)||attempt===2||reply.code===source)break;
            source=reply.code;diagnostic='Previous repair failed: '+String(e.message).slice(0,1000)+'. Retain all original trading behavior and correct only this defect.';
          }
        }
        if(!stillCurrent())throw Error('Repair cancelled or source changed. Original preserved.');
        repairSnapshot=d;repairProposal=reply;
        $('#petRepairOriginal').textContent=d.source;$('#petRepairCode').value=reply.code;$('#petRepairExplanation').textContent=reply.explanation||'Review proposed changes.';
        $('#petRepairOutput').hidden=false;$('#petApplyFix').disabled=!canApply;
        repairStatus.textContent=check+' Original source unchanged.';status.textContent=canApply?'Repair ready for review':'Repair blocked';moods?.outcome(canApply?'success':'error');lastTask={message:repairStatus.textContent};message('assistant',lastTask.message);
      }catch(e){if(epoch===repairEpoch){repairStatus.textContent=e.message||'Repair unavailable.';status.textContent=repairStatus.textContent;lastTask={message:repairStatus.textContent};message('error',lastTask.message);}}
      finally{repairLock=false;$('#petSuggest').disabled=$('#petInspect').disabled=false;working(false);}
    }
    $('#petSuggest').onclick=suggestRepair;
    $('#petCopyFix').onclick=async function(){if(!repairProposal)return;try{await navigator.clipboard.writeText(repairProposal.code);repairStatus.textContent='Suggestion copied.';}catch(e){$('#petRepairCode').focus();$('#petRepairCode').select();repairStatus.textContent='Select and copy the suggested source.';}};
    $('#petApplyFix').onclick=function(){
      var d=repairSnapshot,r=repairProposal;if(!d||!r||$('#petApplyFix').disabled)return;
      if($('#'+d.id).value!==d.source){repairStatus.textContent='Original source changed. Request a new suggestion.';return;}
      if($('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled){repairStatus.textContent='Wait for the current test.';return;}
      if(!window.confirm('Replace the selected editor with the proposed source? The original remains in this review. No code will run automatically.'))return;
      if(d.id==='pineSource'){setPine(r.code);}else if(d.id==='pyIndSource'){$('#pyIndSource').value=r.code;$('#pyIndSource').dispatchEvent(new Event('input',{bubbles:true}));$('#pyIndTrust').checked=false;}else{PYCODE=r.code;$('#pycode').value=r.code;$('#pyTrust').checked=false;$('#pycode').dispatchEvent(new Event('input',{bubbles:true}));}
      clearScriptFailure(d.id);$('#petApplyFix').disabled=true;repairStatus.textContent='Suggestion applied. Review the code before executing it.';message('assistant','Applied the suggested code to the editor. No test has been started.');
    };
    function resultText(r){var st=r.stats||{};return (r.market||'Selected market')+' · '+r.frame+' · '+r.n+' candles · '+(r.executionCount??r.trades.length)+' closed executions'+(Number.isFinite(st.winRate)?' · Win rate '+(100*st.winRate).toFixed(1)+'%':'')+(r.account?' · Return '+(100*r.account.ret).toFixed(2)+'%':'')+'.';}
    function applySetup(a){
      if(a.rule!=='engulffail'||!ST.RULES[a.rule]||!TFS.some(t=>t[0]===a.frame)||!Number.isFinite(a.targetR)||a.targetR<.3||a.targetR>20||!Number.isInteger(a.expiry)||a.expiry<1||a.expiry>50)throw Error('Unsupported setup. Nothing was changed.');
      if($('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled)throw Error('A test is already running.');
      $('#rule').value=a.rule;$('#rule').dispatchEvent(new Event('change',{bubbles:true}));$('#tf').value=a.frame;$('#targetR').value=a.targetR;$('#targetMode').value='fixed-r';
      var p=$('#params [data-p=expiry]');if(p)p.value=a.expiry;
      $('#tf').dispatchEvent(new Event('change',{bubbles:true}));$('#targetR').dispatchEvent(new Event('input',{bubbles:true}));updateContext();updateStale();context();
    }
    function configureWorkspace(a){
      if($('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled||$('#pyIndRun').disabled)throw Error('Wait for the current test.');
      var settings=a.settings,ids={market:'mkt',frame:'tf',candles:'n'},numeric=['stopK','targetR','maxBars','costPct','slipPct','spreadPts','leverage','entryK','entryWait','trailK','beR','partialR','partialPct','swapLong','swapShort','stopOutPct','oos','riskPct','startBal'];
      var allowed=['market','frame','candles','rule','side','entryType','targetMode','trend','p'].concat(numeric);
      var rule=settings.rule||$('#rule').value,frame=settings.frame||(settings.rule==='sequence'?'1m':$('#tf').value);
      if(rule==='sequence'&&frame!=='1m')throw Error('The M15/M5/M1 sequence requires the 1-minute timeframe.');
      if(settings.targetMode==='m15-extreme'&&rule!=='sequence')throw Error('M15 target requires the M15/M5/M1 sequence.');
      // Validate before changing any fields. Reject values the engine would silently replace.
      for(var [k,v] of Object.entries(settings)){
        if(!allowed.includes(k))throw Error('Unsupported setting: '+k);
        if(k==='p'){if(!settings.rule||!ST.RULES[rule])throw Error('Select a native rule with its parameters.');for(var [pk,pv] of Object.entries(v)){var def=ST.RULES[rule].p.find(x=>x[0]===pk);if(!def||!Number.isFinite(pv)||pv<def[3]||pv>def[4])throw Error('Invalid parameter '+pk);}continue;}
        var el=$('#'+(ids[k]||k));if(!el)throw Error('Setting unavailable: '+k);
        if(el.tagName==='SELECT'&&!Array.from(el.options).some(o=>o.value===String(v)))throw Error('Unsupported value: '+k);
        if(numeric.includes(k)&&(!Number.isFinite(v)||ST.cleanSpec({[k]:v})[k]!==v))throw Error('Invalid setting: '+k);
      }
      var finalParams=ST.RULES[rule]?Object.assign({},settings.rule&&settings.rule!==$('#rule').value?ST.defaults(rule):readForm().p,settings.p||{}):{};
      if(Number.isFinite(finalParams.fast)&&Number.isFinite(finalParams.slow)&&finalParams.fast>=finalParams.slow)throw Error('Fast average must be shorter than slow.');
      if(settings.rule&&settings.rule!==$('#rule').value){if(isPy())PYCODE=$('#pycode').value;$('#rule').value=settings.rule;$('#rule').dispatchEvent(new Event('change',{bubbles:true}));}
      for(var [k,v] of Object.entries(settings)){if(k==='rule'||k==='p')continue;var el=$('#'+(ids[k]||k));el.value=String(v);el.dispatchEvent(new Event('change',{bubbles:true}));}
      for(var [k,v] of Object.entries(settings.p||{})){var el=Array.from($('#params').querySelectorAll('[data-p]')).find(x=>x.dataset.p===k);if(!el)throw Error('Parameter unavailable: '+k);el.value=String(v);}
      S=readForm();axisChoices();updateContext();updateStale();$('#setup').dispatchEvent(new Event('input',{bubbles:true}));context();
      return Object.entries(settings).map(([k,v])=>k+' '+(typeof v==='object'?JSON.stringify(v):v)).join(' · ');
    }
    function pineSummary(){
      var source=$('#pineSource').value;
      if(!source.trim())return null;
      var clean=source.replace(/\/\/[^\n]*/g,'');
      var title=source.match(/\b(?:strategy|indicator|study)\s*\(\s*["']([^"']+)["']/),version=source.match(/\/\/@version\s*=\s*(\d+)/),guard=source.match(/timeframe\.period\s*!=\s*["'](\d+)["']/);
      var flags=[];
      for(var pair of [[/request\.security\s*\(/,'higher timeframe series'],[/barmerge\.lookahead_on/,'lookahead mode needs leakage audit'],[/input\.session|\btime\s*\(/,'session/time filtering'],[/syminfo\.pointvalue/,'contract point value required'],[/strategy\.exit\s*\([^\n]*\bqty(?:_percent)?\s*=/,'partial exits require simulator support'],[/strategy\.exit\s*\(/,'script-controlled exits'],[/strategy\.position_avg_price/,'position state'],[/commission_(?:type|value)|\bslippage\s*=/,'script execution costs need parity verification']])if(pair[0].test(clean))flags.push(pair[1]);
      var f=scriptFailures.pineSource;
      return {title:title?title[1].slice(0,80):'Untitled Pine',version:version?version[1]:null,requiredMinutes:guard?Number(guard[1]):null,characters:source.length,features:flags,lastError:f&&f.source===source?String(f.error).slice(0,300):null};
    }
    function reviewedSettings(){return JSON.stringify([readForm(),pineExecutionOptions(),$('#mkt').value,$('#tf').value,$('#n').value]);}
    function reviewMatches(snapshot){
      return !$('#app').hidden&&ME?.account?.u===snapshot.account&&pineText.value===snapshot.source&&
        openedPineVersion===snapshot.version&&reviewedSettings()===snapshot.settings;
    }
    runReviewedButton.onclick=async function(){
      if(busy||!reviewedRun)return;
      var snapshot=reviewedRun;
      if(!reviewMatches(snapshot)){dropReviewedRun();status.textContent='Source, saved version or setup changed. Review Pine locally again.';return;}
      if(prefixTask||job||!$('#ptStop').disabled||['run','optRun','pineRun','pfRun','runQuotes','pyIndRun'].some(id=>$('#'+id).disabled)){
        status.textContent='Wait for the current test to finish.';return;
      }
      var market=$('#mkt').value,frame=$('#tf').value,count=Math.min(5000,Number($('#n').value)||5000);
      var edition=snapshot.version?'“'+snapshot.version.name+'” v'+snapshot.version.revision+' (opened in the editor)':'the current Pine editor text (not tied to a saved version)';
      if(!window.confirm('Run '+edition+' on '+market+' '+frame+' using up to '+count+' historical candles and these Pine settings? The browser may fetch market data. No AI, source upload or live orders.'))return;
      dropReviewedRun();working(true);status.textContent='Running reviewed Pine on historical candles…';
      var stillCurrent=()=>!cancelled&&reviewMatches(snapshot);
      try{
        var result=await runHistoricalPine(stillCurrent);
        if(!result.ok){status.textContent='Reviewed Pine did not complete.';moods?.outcome('error');message('error',result.error,false);return;}
        moods?.outcome('success');status.textContent='Historical test completed.';
        message('assistant','Reviewed Pine historical test completed: '+market+' · '+frame+' · '+result.bars+' candles · '+(result.trades===null?result.plots+' plots; strategy results unchanged':result.trades+' simulated trades')+'. No live orders were placed.',false);
        context();
      }finally{working(false);}
    };
    function readRunReport(action){
      return window.AstraeaRunReport.report(action.topic,{runs:RUNS,selected:last,currentKey:fingerprint(),
        running:$('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled});
    }
    function workspaceContext(){
      var current=readForm(),r=last?{market:last.market,frame:last.frame,n:last.n,trades:last.trades.length,netR:last.trades.reduce((v,t)=>v+(Number.isFinite(t.R)?t.R:0),0),returnPct:last.account?100*last.account.ret:null,stale:last.key!==fingerprint()}:null;
      return JSON.stringify({market:$('#mkt').value,frame:$('#tf').value,candles:$('#n').value,rule:$('#rule').value,parameters:current.p,riskPct:current.riskPct,targetR:current.targetR,stopK:current.stopK,side:current.side,entryType:current.entryType,view:tabNow,tool:selectedTool,pine:selectedTool==='pineLab'||selectedTool==='pineHistory'?pineSummary():null,chartSettings:chartPrefs,chartLayout:$('#multiChartLayout').value,lastResult:r,optimisation:LAST_OPT?{tried:LAST_OPT.tried,market:LAST_OPT.market}:null,lastTask:lastTask?.message||null});
    }
    // The on-device "ask" (assets/astraea-ask.js): plain requests and questions about the last test, no model and no server.
    const ask=window.AstraeaAsk,deep=window.AstraeaDeep,askTried=new Map();
    // the harder asks (assets/astraea-ask-deep.js): the test in question (a combined one is not the page's own), every test of this tab in short, and the setups to go back to
    let askFocus=null;const askLog=[],askSeen=new WeakSet(),askUndo=[];
    const about=()=>askFocus&&askFocus.base===last?askFocus.r:last;
    const lite=r=>({stats:r.stats,inSample:r.inSample,outSample:r.outSample,requestedBars:r.requestedBars,spec:r.spec});
    function logRun(r,label){if(askSeen.has(r)||!r.stats)return;askSeen.add(r);countTry(r);askLog.push({label:label||[ask.marketName(r.companionRun?.market||r.market),r.frame].concat(r.companionRun?.engine==='pine'?['Pine strategy']:ask.settingsText({rule:r.spec?.rule,stopK:r.spec?.stopK,targetR:r.spec?.targetR,side:r.spec?.side==='both'?undefined:r.spec?.side})).filter(Boolean).join(' · '),r:lite(r)});}
    if(deep)new MutationObserver(()=>{if(last&&$('#kpis').getAttribute('aria-busy')!=='true')logRun(last);}).observe($('#kpis'),{attributes:true});
    function keepSetup(){
      const f=readForm(),o={market:$('#mkt').value,frame:$('#tf').value,candles:$('#n').value,side:$('#side').value,entryType:$('#entryType').value,targetMode:$('#targetMode').value,trend:$('#trend').value};
      ['stopK','targetR','maxBars','costPct','slipPct','spreadPts','leverage','entryK','entryWait','trailK','beR','partialR','partialPct','swapLong','swapShort','stopOutPct','oos','riskPct','startBal'].forEach(k=>{if(Number.isFinite(f[k]))o[k]=f[k];});
      if(ST.RULES[$('#rule').value]&&!isPy()){o.rule=$('#rule').value;o.p=f.p;}
      askUndo.push(o);if(askUndo.length>10)askUndo.shift();
    }
    // the candles and settings of one test, from the form plus what was asked, with the form left alone
    async function askSetup(set,params){
      const base=readForm(),market=set.market||$('#mkt').value,frame=set.frame||$('#tf').value,rule=set.rule||$('#rule').value;
      if($('#executionEngine').value==='pine'&&!set.rule||isPy()&&!set.rule||!ST.RULES[rule]||rule==='signals')throw Error('This works on the built-in rules. Name one, for example “breakout”.');
      if(rule==='sequence')throw Error('The M15-M5-M1 sequence has its own exits, so I can’t do this with it. Name another rule.');
      let count=set.candles||$('#n').value,note='';if(!set.candles&&+count<5000){count='5000';note='5,000 candles, because fewer give too few trades';}
      const raw=Object.assign({},base,set,{rule,p:set.p||(rule===base.rule?base.p:ST.defaults(rule))});['market','frame','candles','trend','trendSec','baseSec'].forEach(k=>delete raw[k]);
      const trend=set.trend!=null?+set.trend:+$('#trend').value;if(trend&&trend>ST.TF_SEC[frame]){raw.trendSec=trend;raw.baseSec=ST.TF_SEC[frame];}
      const same=last&&last.bars&&!last.companionRun?.engine?.includes('pine')&&last.market===market&&last.frame===frame&&String(last.requestedBars)===String(count);
      const bars=same?last.bars:await candles(market,frame,count);if(!bars||bars.length<200)throw Error('There are too few candles for that market and timeframe.');
      const label=[$('#mkt').querySelector('option[value="'+CSS.escape(market)+'"]')?.textContent||market,frame].concat(ask.settingsText({rule,p:raw.p})).join(' · ');
      return {market,frame,count,bars,spec:ST.cleanSpec(raw),label,note,own:!!(set.market||set.frame||set.rule)};
    }
    function askReply(out){
      message('assistant',out.text,false,true);
      transcript.querySelectorAll('.pet-next').forEach(n=>n.remove());
      if(!out.next?.length)return;
      const row=document.createElement('div');row.className='pet-next';row.dataset.transient='true';row.setAttribute('aria-label','Suggested next steps');
      out.next.slice(0,3).forEach(text=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{if(busy)return;$('#hyperionPrompt').value=text;form.requestSubmit();};row.append(b);});
      transcript.append(row);scrollTranscript();
    }
    // how many different versions were tried on this market and timeframe in this tab: the more there are, the easier a lucky one is
    const triedKey=r=>r===askFocus?.r?askFocus.key:(r.companionRun?.market||r.market)+'|'+r.frame;
    function countTry(r){const k=triedKey(r),seen=askTried.get(k)||new Set();seen.add(JSON.stringify(r.spec));askTried.set(k,seen);}
    function triedOn(r){RUNS.forEach(countTry);countTry(r);const seen=askTried.get(triedKey(r));return seen.size+(seen.extra||0);}
    function toSettings(set){const o=Object.assign({},set);if(!o.rule)delete o.p;return o;}
    async function askCompare(x){
      const base=readForm(),plus=(list,now)=>!list.length?[now]:x.withCurrent&&!list.includes(now)?[now].concat(list):list,markets=plus(x.markets,$('#mkt').value),frames=plus(x.frames,$('#tf').value),rules=plus(x.rules,$('#rule').value),set=x.set;
      if(!x.rules.length&&(isPy()||!ST.RULES[rules[0]]||rules[0]==='signals'||$('#executionEngine').value==='pine'))throw Error('I can only compare the built-in rules. Name one, for example “compare breakout on gold and silver”.');
      if(rules[0]==='sequence'&&(frames.length>1||frames[0]!=='1m'))throw Error('The M15-M5-M1 sequence only runs on the 1-minute chart. Name another rule to compare.');
      let count=set.candles||$('#n').value;const notes=x.notes.slice(),pairs=markets.length*frames.length;
      if(pairs>3&&(count==='since2020'||+count>5000)){count='5000';notes.push('5,000 candles each, to keep a comparison this wide quick');}
      else if(!set.candles&&+count<5000){count='5000';notes.push('5,000 candles each: fewer give too few trades to compare');}
      const rows=[],total=pairs*rules.length;
      for(const market of markets)for(const frame of frames){
        if(cancelled)throw Error('Comparison cancelled.');
        status.textContent='Comparing '+(rows.length+1)+' of '+total+'…';lastTask={message:status.textContent};
        let bars=null,error='';try{bars=await candles(market,frame,count);}catch(e){error=e.message;}
        if(!error&&(!bars||bars.length<200))error='too few candles';
        for(const rule of rules){
          if(error){rows.push({market,frame,rule,error});continue;}
          const raw=Object.assign({},base,set,{rule,p:x.params[rule]?Object.assign(ST.defaults(rule),x.params[rule]):rule===base.rule?base.p:ST.defaults(rule)});
          delete raw.market;delete raw.frame;delete raw.candles;
          const trend=set.trend!=null?+set.trend:+$('#trend').value;delete raw.trend;delete raw.trendSec;delete raw.baseSec;
          if(trend&&trend>ST.TF_SEC[frame]){raw.trendSec=trend;raw.baseSec=ST.TF_SEC[frame];}
          const r=ST.run(bars,ST.cleanSpec(raw));rows.push(r.error?{market,frame,rule,error:r.error}:{market,frame,rule,r});
        }
        await new Promise(done=>setTimeout(done,0));
      }
      const out=ask.compareText(rows,{markets,frames,rules}),fixed=ask.settingsText(Object.assign({},rules.length<2?{rule:rules[0]}:{},markets.length<2?{market:markets[0]}:{},frames.length<2?{frame:frames[0]}:{},{stopK:base.stopK,targetR:base.targetR},base.side==='both'?{}:{side:base.side},+$('#trend').value?{trend:$('#trend').value}:{},set,{candles:count})).join(' · ');
      out.text=(fixed?'Same for all: '+fixed+'.\n':'')+out.text+(notes.length?'\nNote: '+notes.join('; ')+'.':'')+'\nYour setup is unchanged.';
      return out;
    }
    // read first, act second: a request that is not ours goes on in the same turn, with nothing awaited in between
    function askPlan(request){
      if(!ask)return null;
      if(/^(?:please )?analy[sz]e (?:the |my |this )?(?:last |latest )?(?:results?|test|run|backtest)[?!. ]*$/i.test(request)){
        return [{kind:'analyse'}];
      }
      const one=deep?null:ask.parse(request),steps=deep?deep.plan(request,readForm()):one&&[one],x=steps&&steps[0];
      // "run my strategy" on a Pine source belongs to the Pine tools
      return x&&x.kind==='test'&&$('#executionEngine').value==='pine'&&!x.set.rule?null:steps;
    }
    const STEP={test:'test',improve:'improve',compare:'compare',tune:'try settings',combo:'combine',slice:'filter',stat:'check',ask:'answer',trade:'look at a trade',showTrade:'show the trade',save:'save',undo:'undo',history:'history',previous:'compare with the last',set:'set'};
    async function askRun(request,steps){
      message('user',request,false,true);$('#hyperionPrompt').value='';let kept=false;
      for(let i=0;i<steps.length;i++){
        if(steps.length>1)message('assistant','Step '+(i+1)+' of '+steps.length+': '+(STEP[steps[i].kind]||steps[i].kind)+(steps[i].kind==='slice'?', '+steps[i].f.label:'')+'.',false,true);
        if(!kept&&['test','set'].includes(steps[i].kind)&&Object.keys(steps[i].set).length){keepSetup();kept=true;}
        const ok=await askStep(steps[i]);
        if(!ok&&i<steps.length-1){askReply({text:'I stopped there: the remaining step'+(i<steps.length-2?'s':'')+' would build on a result that is missing.',next:[]});break;}
      }
    }
    async function askDeep(x){
      const r=about();
      if(x.kind==='history')return deep.history(askLog,[...askTried.values()].reduce((n,v)=>n+v.size+(v.extra||0),0));
      if(x.kind==='previous')return deep.previous(askLog);
      if(x.kind==='undo'){const o=askUndo.pop();if(!o)return {text:'There is no earlier setup to go back to in this tab.',next:[]};configureWorkspace({settings:o});return {text:'Back to the setup before my last change: '+ask.settingsText({market:o.market,frame:o.frame,rule:o.rule,p:o.p,stopK:o.stopK,targetR:o.targetR,riskPct:o.riskPct,candles:o.candles,side:o.side==='both'?undefined:o.side,trend:+o.trend?o.trend:undefined}).join(' · ')+'. Nothing was run.',next:['run backtest']};}
      if(x.kind==='save'){
        if($('#executionEngine').value==='pine')throw Error('A Pine script is saved from the Pine tool, not from here.');
        if(writing)throw Error('Another save is still running. Try again in a moment.');
        const name=x.name.trim().slice(0,60),before=new Set(saved.map(v=>v.id));$('#name').value=name;await saveSetup(false);
        const told=$('#msg')?.textContent||'';if(!saved.some(v=>!before.has(v.id))&&!/^Saved/.test(told))throw Error('The setup was not saved. '+told);
        return {text:'Saved this setup as “'+name+'”. You will find it with your saved strategies.',next:[]};
      }
      if(x.kind==='tune'||x.kind==='combo'){
        const s=await askSetup(x.set),note=(x.notes||[]).concat(s.note||[]);let out;
        await new Promise(done=>setTimeout(done,30));
        if(x.kind==='tune'){
          const g=deep.tuneAxes(x,s.spec.rule);if(g.error)return {text:g.error,next:['Improve it']};
          out=deep.tune(s.bars,s.spec,g.axes);out.text=s.label+'.\n'+out.text;
          const k=s.market+'|'+s.frame,seen=askTried.get(k)||new Set();seen.extra=(seen.extra||0)+(out.tried||0);askTried.set(k,seen);
          if(s.own)out.next=(out.next||[]).map(t=>{if(!t.startsWith('Test it with '))return t;const full='Test '+ask.LABEL[s.spec.rule]+' on '+ask.marketName(s.market)+' '+s.frame+' with '+t.slice(13),y=ask.parse(full);return y?.kind==='test'&&y.set.market===s.market?full:t;});
        }else{
          const c=deep.combo(s.bars,s.spec,x);if(!c.r.error){Object.assign(c.r,{bars:s.bars,market:s.market,frame:s.frame,requestedBars:s.count});askFocus={r:c.r,base:last,key:s.market+'|'+s.frame,label:s.label};logRun(c.r,s.label+' · '+c.what);}
          out=deep.comboText(c,s.label,c.r.error?1:triedOn(c.r));
        }
        if(note.length)out.text+='\nNote: '+note.join('; ')+'.';return out;
      }
      if(!r)return {text:'There is no test to look at yet. Run one first.',next:['run backtest','Which rule is best']};
      const from=askFocus&&r===askFocus.r?'About the combined test ('+askFocus.label+').\n':last.key!==fingerprint()?'About the last test ('+(last.companionRun?.market||last.market)+' '+last.frame+'); the setup has changed since.\n':'';
      if(x.kind==='showTrade'){
        if(from.startsWith('About the comb'))return {text:'The chart shows the page’s own test, not the combined one. Ask “worst trade” for its details.',next:['worst trade']};
        if(!r.trades.length)return {text:'That test has no trades.',next:[]};
        if(x.n&&!r.trades[x.n-1])return deep.trade(r,x.n);
        const n=x.n?x.n-1:r.trades.reduce((b,t,i)=>(x.best?t.R>r.trades[b].R:t.R<r.trades[b].R)?i:b,0),o=deep.trade(r,n+1);
        athosGo('test',workflowLayout?'trades':'results',true);replayTrade(n);return {text:from+'It is on the chart now. '+o.text,next:['Best hours','Why did it lose?']};
      }
      const out=x.kind==='trade'?deep.trade(r,x.n):x.kind==='slice'?deep.slice(r,x.f,triedOn(r)):deep.stat(x.topic,r,triedOn(r),x.v);
      if(x.kind==='slice'){const k=triedKey(r),seen=askTried.get(k);seen.extra=(seen.extra||0)+1;}
      return {text:from+(x.spelled?x.spelled+'.\n':'')+out.text,next:out.next};
    }
    async function askStep(x){
      const pine=$('#executionEngine').value==='pine';
      if(['history','previous','undo','save','tune','combo','trade','showTrade','slice','stat'].includes(x.kind)){
        if(['run','optRun','pineRun','pyIndRun'].some(id=>$('#'+id).disabled)){askReply({text:'A test is still running. Ask again when it is done.',next:[]});return false;}
        working(true);status.textContent=x.kind==='tune'?'Trying the versions…':'Working it out…';
        try{await new Promise(done=>setTimeout(done,30));const out=await askDeep(x);askReply(out);status.textContent='Ready';lastTask={message:out.text.split('\n')[0]};moods?.outcome('success');return true;}
        catch(e){status.textContent='Ready';lastTask={message:'That did not run: '+e.message};message('error',e.message);moods?.outcome('error');return false;}
        finally{working(false);context();}
      }
      if(x.kind==='analyse'){
        try{askFocus=null;analyseCompleted();askReply(last?ask.answer('explain',last,triedOn(last)):{text:'The full analysis is above.',next:[]});}
        catch(e){askReply({text:e.message,next:['run backtest']});}
        status.textContent='Ready';return true;
      }
      if(x.kind==='help'){askReply({text:ask.HELP,next:last?['Is it luck?','Improve it','Which timeframe is best']:['Test averages cross on gold 1h','Which rule is best']});status.textContent='Ready';return true;}
      if(x.kind==='term'){askReply({text:x.text,next:last?['Explain the results']:[]});status.textContent='Ready';return true;}
      if(x.kind==='rule'){askReply({text:ask.ruleText(x.rule),next:['Test '+(ask.settingsText({rule:x.rule})[0])]});status.textContent='Ready';return true;}
      if(x.kind==='blocked'){askReply(ask.blocked(x));status.textContent='Ready';return false;}
      if(x.kind==='ask'||x.kind==='improve'){
        if($('#kpis').getAttribute('aria-busy')==='true'){askReply({text:'A test is still running. Ask again when it is done.',next:[]});return false;}
        if(!last){askReply({text:'There is no test to look at yet. Run one first.',next:['run backtest','Which rule is best']});status.textContent='Ready';return false;}
        const r=about(),stale=askFocus&&r===askFocus.r?'About the combined test ('+askFocus.label+').\n':last.key!==fingerprint()?'About the last test ('+(last.companionRun?.market||last.market)+' '+last.frame+'); the setup has changed since.\n':'';
        working(true);status.textContent=x.kind==='improve'?'Trying one change at a time…':'Reading the trades…';
        try{
          await new Promise(done=>setTimeout(done,30));
          const out=x.kind==='improve'&&askFocus&&r===askFocus.r?{text:'I can improve one rule at a time, not two combined. Tune the first rule on its own, then combine again.',next:['Find the best stop and target','Robustness check']}:x.kind==='improve'?ask.improve(r):ask.answer(x.topic,r,triedOn(r));
          if(out.tried){countTry(r);const seen=askTried.get(triedKey(r));seen.extra=(seen.extra||0)+out.tried;}
          askReply({text:stale+out.text,next:out.next});status.textContent='Ready';moods?.outcome('success');
        }catch(e){status.textContent='Ready';message('error',e.message);return false;}finally{working(false);}
        return true;
      }
      working(true);
      try{
        if(['run','optRun','pineRun','pyIndRun'].some(id=>$('#'+id).disabled))throw Error('Another test is running. Ask again when it is done.');
        if(x.kind==='compare'){
          status.textContent='Comparing…';const out=await askCompare(x);lastTask={message:'Comparison finished.'};
          askReply(out);status.textContent='Ready';moods?.outcome('success');return true;
        }
        const said=ask.settingsText(x.set).join(' · '),note=x.notes.length?' Note: '+x.notes.join('; ')+'.':'';
        if(Object.keys(x.set).length)configureWorkspace({settings:toSettings(x.set)});
        if(x.set.rule&&pine){$('#executionEngine').value='native';syncExecutionEngine();}
        if(x.kind==='set'){askReply({text:'Set: '+said+'.'+note+' Nothing was run.',next:['run backtest']});status.textContent='Ready';moods?.outcome('success');return true;}
        if(isPy()&&!$('#pyTrust').checked)throw Error('Review the Python code and tick the trust box before running it.');
        const prior=last;status.textContent='Testing '+(said||'the current setup')+'…';lastTask={message:status.textContent};
        await run();askFocus=null;
        if(!last||last===prior)throw Error($('#runErrMsg').textContent||'The test gave no new result.');
        const v=ask.verdict(last,triedOn(last)),what=[$('#mkt').selectedOptions[0]?.textContent,last.frame,isPy()?'your Python rule':$('#rule').selectedOptions[0]?.textContent,last.n.toLocaleString('en-GB')+' candles'].join(' · ');
        lastTask={message:'Backtest completed. '+what+'.\n'+v.text};
        askReply({text:'Backtest completed. '+what+'.'+note+'\n'+v.text,next:v.next});status.textContent='Ready';moods?.outcome('success');
      }catch(e){status.textContent='Ready';lastTask={message:'That did not run: '+e.message};message('error',e.message);moods?.outcome('error');return false;}
      finally{working(false);context();}
      return true;
    }
    form.onsubmit=async function(e){
      e.preventDefault();if(busy)return;var request=$('#hyperionPrompt').value.trim();if(!request)return;
      moods?.voice?.stop();
      transcript.querySelectorAll('.pet-next').forEach(n=>n.remove());
      const plain=askPlan(request);if(plain){await askRun(request,plain);return;}
      const assistant=window.AureumCompanionAvatar;
      const wantsIdea=assistant?.asksForIdea?.(request);
      const followUp=moods?.coach?.answer(request);
      if(wantsIdea||followUp){
        message('user',request,false,true);$('#hyperionPrompt').value='';
        const active=!!(prefixTask||job||$('#kpis').getAttribute('aria-busy')==='true');
        const failed=scriptFailures[editorId()]?.source!==undefined&&scriptFailures[editorId()].source===$('#'+editorId()).value;
        const stale=!!last&&last.key!==fingerprint();
        const result=!followUp&&last&&!active&&!failed&&!stale?assistant.investigate(last,RUNS[RUNS.indexOf(last)+1]):null;
        const reply=followUp||(result&&moods?.coach?.discuss(result,last))||assistant.nextIdea({
          page:'Astraea',market:$('#mkt').selectedOptions[0]?.textContent,frame:$('#tf').value,
          running:active,failed,stale,count:last?(last.executionCount??last.trades?.length):null
        });
        message('assistant',reply,false,true);return;
      }
      if(vault?.reviewRequest&&window.AureumCompanionLibrary?.documentCommand(request)){
        $('#hyperionPrompt').value='';
        status.textContent='Review in the private Library. No AI model used.';
        await vault.reviewRequest();
        return;
      }
      const pineReview=window.AstraeaPineReview;
      if(pineReview?.command(request)){
        // This local tool needs no chat session or server roundtrip. Neither the
        // request nor its findings should enter saved chat or the model context.
        message('user',request,false,true);$('#hyperionPrompt').value='';
        dropReviewedRun();
        var source=pineText.value,scan=pineReview.review(source);
        if(pineReview.canReview(source)){
          reviewedRun={account:ME.account.u,source,version:openedPineVersion,settings:reviewedSettings()};
          runReviewedButton.hidden=false;
          if(openedPineVersion)scan='Opened saved revision: '+openedPineVersion.name+' v'+openedPineVersion.revision+'.\n'+scan;
        }
        moods?.outcome('success');message('assistant',scan,false,true);status.textContent='Ready';return;
      }
      const report=window.AstraeaRunReport?.command(request);
      const isStatus=/^(?:done|finished|status|any update|how.?s (?:it )?going)[?!. ]*$/i.test(request);
      const local=report?readRunReport(report):isStatus?
        (prefixTask||job||['run','optRun','pineRun','pfRun','runQuotes','pyIndRun'].some(id=>$('#'+id).disabled)?'A workspace task is currently running.':lastTask?.message||(chartData?'Last completed test: '+resultText(chartData):'No task has been started in this session.')):
        window.AureumCompanionLibrary?.quickAnswer?.(request,{
          page:'Astraea',tester:true,market:$('#mkt').selectedOptions[0]?.textContent,frame:$('#tf').value,
          setup:['Setup panel', $('#rule').selectedOptions[0]?.textContent, $('#riskPct').value && 'Risk '+$('#riskPct').value+'%'].filter(Boolean).join(' · '),
          result:last?((last.key!==fingerprint()?'Settings changed since this run. ':'')+resultText(last)):null
        });
      if(local){
        // Read-only workspace replies are transient and independent of private chat storage.
        message('user',request,false,true);$('#hyperionPrompt').value='';
        moods?.outcome('success');message('assistant',local,false,true);status.textContent='Ready';return;
      }
      busy=true;try{await vault?.begin();}catch(e){status.textContent=e.message;return;}finally{busy=false;}
      var recent=dialogHistory.slice(-6).map(x=>x.role+': '+x.text.slice(-320)).join('\n');
      message('user',request);$('#hyperionPrompt').value='';
      if(/^(?:check|inspect|debug|repair|fix|find errors in) (?:the |my )?(?:pine|python|indicator|strategy|code|script)(?: (?:code|script|strategy|indicator|errors?))?[?!. ]*$/i.test(request)&&!(/^(?:check|inspect|debug|repair|fix)\b/i.test(request)&&(/pine/i.test(request)||selectedTool==='pineLab'||selectedTool==='pineHistory'))){var lower=request.toLowerCase();openRepair(lower.includes('pine')?'pineSource':lower.includes('python')&&lower.includes('indicator')?'pyIndSource':lower.includes('python')?'pycode':editorId());message('assistant','I can inspect the selected source and propose a repair. Click Check code or Suggest a fix in Code diagnostics.');return;}
      if(/\b(?:fix|repair|debug|correct)\b/i.test(request)&&(/\bpine\b/i.test(request)||selectedTool==='pineLab'||selectedTool==='pineHistory')){
        openRepair('pineSource');await suggestRepair();return;
      }
      var pineIntent=/^(?:please\s+)?(?:run|backtest|test|check|inspect|analyse|analyze|review|understand)\s+(?:the\s+|my\s+|this\s+|current\s+)*(?:pine(?:\s+(?:script|strategy|code))?|strategy|script|code)(?:\s+for\s+(?:errors|compatibility))?[?!. ]*$/i.test(request);
      if(pineIntent&&(/pine/i.test(request)||selectedTool==='pineLab'||selectedTool==='pineHistory')){
        working(true);status.textContent='Inspecting Pine source…';
        try{
          var summary=pineSummary();if(!summary)throw Error('Paste or load the Pine source first.');
          message('assistant',summary.title+' · Pine '+(summary.version||'version unspecified')+(summary.requiredMinutes?' · Requires '+summary.requiredMinutes+'m':'')+' · '+(summary.features.join('; ')||'No special features detected by the local scan')+'. This is a source scan, not proof of execution parity.');
          if(/^(?:please\s+)?(?:run|backtest|test)\b/i.test(request)){
            if(summary.requiredMinutes&&$('#tf').value!==summary.requiredMinutes+'m')throw Error('Select '+summary.requiredMinutes+'m before running; your setup was not changed.');
            if($('#pineRun').disabled||$('#run').disabled||$('#optRun').disabled)throw Error('Another test is running.');
            openTool('pineLab',true);status.textContent='Running original Pine source…';lastTask={message:status.textContent};
            await $('#pineRun').onclick();
            var failure=scriptFailures.pineSource;
            if(failure&&failure.source===$('#pineSource').value){openRepair('pineSource');throw Error(failure.error);}
            lastTask={message:$('#pineInfo').textContent};message('assistant',lastTask.message);
          }else{
            openRepair('pineSource');$('#petInspect').click();lastTask={message:repairStatus.textContent};message('assistant',lastTask.message+' Original source preserved.');
            if(/^(?:please\s+)?(?:analyse|analyze|review|understand)\b/i.test(request)){
              var source=$('#pineSource').value;
              if(source.length>20000)throw Error('AI review supports up to 20,000 characters. Your original remains intact.');
              if(!window.confirm('Share this exact Pine source and local diagnostics with your configured AI provider for a read-only strategy review? This uses AI allowance.')){message('assistant','AI review skipped. The local diagnostics remain available.');return;}
              status.textContent='Reviewing strategy logic and execution semantics…';
              lastTask={message:status.textContent};
              var review=await api({action:'aiCode',operation:'review',language:'pine',kind:kindFor('pineSource',source),source:source,shareSource:true,prompt:'Explain this original Pine strategy in detail: entries and exits, timeframe, indicator state, risk sizing, sessions, fees, lookahead, data dependencies, and unsupported simulator features. Separate confirmed source behavior, local diagnostic failures, and untested assumptions. Do not change the source or invent backtest results. Local diagnostics: '+lastTask.message+' '+JSON.stringify(summary)+' '+repairStatus.textContent});
              refreshAIUsage();
              if(cancelled)throw Error('Remaining actions cancelled; source unchanged.');
              if($('#pineSource').value!==source)throw Error('Source changed during review; request a new review.');
              if(review.operation!=='review'||review.code!==source||review.requiresReview!==true||typeof review.explanation!=='string')throw Error('Invalid read-only review response.');
              message('assistant',review.explanation);lastTask={message:'Read-only Pine strategy review complete. Original source unchanged; execution parity remains unverified.'};
            }else message('assistant','For deeper semantic analysis, ask me to review the Pine strategy.');
          }
          status.textContent='Ready';
        }catch(e){lastTask={message:'Pine task failed: '+e.message};status.textContent=e.message;message('error',lastTask.message);}
        finally{working(false);}return;
      }
      working(true);status.textContent='Planning…';
      try{
        var ctx=workspaceContext()+'\nRecent dialogue:\n';ctx+=recent.slice(-Math.max(1,3500-ctx.length));
        var plan;try{plan=await api({action:'hyperionPlan',prompt:request,...(privateChat.checked?{allowHostedChat:true}:{}),context:ctx});}
        catch(e){
          // the planner needs the AI service only for what neither this page nor its own rules understood
          if(!ask||!/AI route|shared model|AI allowance|companion chat|reach Astraea/i.test(e.message))throw e;
          askReply({text:ask.CANT+'\n('+e.message+')',next:last?['Is it luck?','Improve it','What can you do?']:['What can you do?','Which rule is best']});
          status.textContent='Ready';return;
        }
        refreshAIUsage();
        if(cancelled)throw Error('Cancelled before applying changes.');

        if(plan.reply)message('assistant',plan.reply); // Private Library evidence stays in the account-scoped drawer.
        if(Array.isArray(plan.knowledge)&&plan.knowledge.length){var badge=document.createElement('small');badge.className='pet-knowledge';badge.textContent='Engine references · '+plan.knowledge.map(x=>x.id).join(' · ');transcript.append(badge);}
        for(var a of plan.actions){
          if(cancelled)throw Error('Remaining actions cancelled.');
          if(['chart','focus','note','riskWidget'].includes(a.type)){
            if(a.type==='chart'){baseline=Object.assign({},chartPrefs);state=await api({action:'hyperionSave',expectedRevision:state.revision,actions:combine(state.actions,[{type:'chart',settings:Object.assign({},chartPrefs,a.settings)}])});}
            else state=await api({action:'hyperionSave',expectedRevision:state.revision,actions:combine(state.actions,[a])});
            render();if(a.type==='chart')try{localStorage.setItem(chartPrefKey,JSON.stringify(chartPrefs));}catch(e){}continue;
          }
          if(atassa&&a.type==='ictDesk'){await vault?.flush();location.assign('/#ict');return;}
          if(atassa&&a.type==='ictTool'){if(!window.AureumAtassaICT)throw Error('ICT workspace unavailable');lastTask={message:await window.AureumAtassaICT.execute(a,api)};message('assistant',lastTask.message);continue;}
          if(a.type==='page'){await vault?.flush();location.assign(a.route);return;}
          if(a.type==='configure'){var applied=configureWorkspace(a);message('assistant','Setup updated: '+applied+'.');continue;}
          if(a.type==='navigate'){if(['tools','saved'].includes(a.view))athosGo(a.view,null,true);else if(a.view==='trades'){athosGo('test',workflowLayout?'trades':'results',true);$('#trades').hidden=false;$('#trades').scrollIntoView({block:'nearest'});}else athosGo('test',a.view,true);continue;}
          if(a.type==='openTool'){openTool(a.tool,true);continue;}
          if(a.type==='layout'){if(![1,2,3,4].includes(a.count))throw Error('Invalid layout');athosGo('test','chart',true);$('#multiChartLayout').value=String(a.count);$('#multiChartLayout').onchange();continue;}
          if(a.type==='replay'){if(!last||!last.trades[a.trade-1])throw Error('Trade not found in the last completed run.');athosGo('test',workflowLayout?'trades':'results',true);replayTrade(a.trade-1);continue;}
          if(a.type==='diagnose'){openRepair(a.editor);$('#petInspect').click();if(a.suggest)message('assistant','Diagnostic ready. Choose Suggest a fix to approve source sharing.');continue;}
          if(a.type==='generateCode'){
            openTool('aiCodePanel',true);$('#aiOperation').value='generate';$('#aiTarget').value=a.language+':'+a.kind;$('#aiInstructions').value=a.prompt;$('#aiExisting').value='';$('#aiShare').checked=false;
            await $('#aiGenerate').onclick();if(cancelled)throw Error('Remaining actions cancelled. Draft was not applied.');
            if(!aiProposal)throw Error($('#aiCodeStatus').textContent||'No code draft returned.');
            message('assistant','Review-only '+a.language+' '+a.kind+' draft is ready in the code assistant. '+String(aiProposal.explanation||'').slice(0,500));
            lastTask={message:'Code draft ready for review. No script has been applied or run on market data.'};
            if(plan.actions.slice(plan.actions.indexOf(a)+1).some(x=>['backtest','optimise'].includes(x.type)))throw Error('Review and apply the generated code before testing it. The old strategy was not tested.');
            continue;
          }
          if(a.type==='setup'){applySetup(a);continue;}
          if(a.type==='astraeaRunReport'){message('assistant',readRunReport(a));continue;}
          if(a.type==='analyseResults'){analyseCompleted();continue;}
          if(a.type==='researchSuite'){openTool('research',true);lastTask={message:'Running native discovery and walk-forward validation on the selected market.'};status.textContent=lastTask.message;var rr=await startResearch('suite');if(!rr||rr.error)throw Error(rr?.error||$('#researchStatus').textContent||'Research incomplete.');lastTask={message:'Research complete: '+rr.discovery.rows.length+' of '+rr.discovery.tried+' discovery candidates passed; current rule walk-forward '+rr.validation.stats.n+' completed trades, '+rr.validation.stats.total.toFixed(2)+' R. Final reserve excluded; no candidate applied.'};message('assistant',lastTask.message);continue;}
          if(a.type==='backtest'){
            if($('#run').disabled||$('#optRun').disabled||$('#pineRun').disabled)throw Error('Tester unavailable or busy.');if($('#executionEngine').value==='pine')throw Error('Use “Run my Pine strategy” for the active source. Native backtest was not substituted.');
            if(isPy()&&!$('#pyTrust').checked)throw Error('Review and trust the Python source before running.');
            var prior=last;lastTask={message:'Backtest running on '+$('#mkt').value+' · '+$('#tf').value+' · '+$('#rule').selectedOptions[0].textContent+'.'};status.textContent=lastTask.message;
            await run();
            if(!last||last===prior)throw Error($('#runErrMsg').textContent||'Backtest did not produce new results.');
            lastTask={message:'Backtest completed. '+resultText(last)};message('assistant',lastTask.message);continue;
          }
          if(a.type==='optimise'){
            var b=$('#optRun');if(!b||b.disabled)throw Error('Optimiser unavailable or busy.');
            var previousOpt=LAST_OPT;lastTask={message:'Optimisation running on '+$('#mkt').value+' · '+$('#tf').value+'.'};status.textContent=lastTask.message;await runOpt();if(!LAST_OPT||LAST_OPT===previousOpt)throw Error($('#optMsg').textContent||'Optimisation did not complete.');lastTask={message:'Optimisation completed: '+LAST_OPT.tried+' parameter combinations · '+LAST_OPT.rows.length+' displayed results. Training rankings are not out-of-sample proof.'};message('assistant',lastTask.message);
          }
        }
        status.textContent='Ready';if(!cancelled)moods?.outcome('success');if(!plan.reply&&!plan.actions.some(a=>['backtest','optimise','astraeaRunReport'].includes(a.type)))message('assistant',plan.actions.length?'Workspace updated.':'Ready for your next request.');context();
      }catch(e){status.textContent=e.message||'Request failed.';lastTask={message:'Request failed: '+status.textContent};message('error',status.textContent);}finally{working(false);}
    };
    undo.onclick=async function(){if(busy)return;working(true);try{state=await api({action:'hyperionUndo',expectedRevision:state.revision});render();status.textContent='Previous workspace restored.';moods?.outcome('success');}catch(e){status.textContent=e.message;moods?.outcome('error');}finally{working(false);}};
    vault=window.AureumCompanionLibrary?.mount({panel,api,name,account:ME.account.u,isBusy:()=>busy,onLoad:(rows,{restoring=false}={})=>{
      // A late initial vault response must not erase the local work just done in this tab.
      // An explicit switch/new chat still clears the transcript and pending reviewed run.
      const transient=restoring?Array.from(transcript.querySelectorAll('[data-transient=true]')):[];
      if(!restoring){moods?.coach?.clear();followingTail=true;dropReviewedRun();lastTask=null;$('#hyperionNotes').replaceChildren();}
      moods?.voice?.reset();transcript.replaceChildren();dialogHistory=[];
      for(const row of rows){message(row.role,row.text,false);dialogHistory.push({role:row.role,text:row.text.slice(0,600)});}
      dialogHistory=dialogHistory.slice(-8);
      transcript.append(...transient);
      while(transcript.children.length>40)transcript.firstChild.remove();
      scrollTranscript();
    }});
    render();
  }
  function incomingChartContext() {
    var hash=location.hash;
    if(new URLSearchParams(location.search).has('replay')||!hash.startsWith('#chart-context='))return;
    // Remove the public handoff from this history entry once observed. Reload
    // and Back must never replay a previously accepted or dismissed change.
    try{history.replaceState(history.state,'',location.pathname+location.search);}catch(e){}
    var context=window.AstraeaChartContext?.read(hash);
    var market=$('#mkt'),frame=$('#tf'),section=$('#chartContext'),desc=$('#chartContextText'),message=$('#chartContextResult');
    if(!context){section.hidden=true;return;}
    var mk=Array.from(market.options).find(function(o){return o.value===context.market;});
    var tf=Array.from(frame.options).find(function(o){return o.value===context.frame;});
    if(!mk||!tf)return;
    var apply=$('#chartContextApply');section.hidden=false;
    desc.textContent=mk.textContent+' · '+tf.textContent+'. Only market and timeframe will change. No test will run.';
    $('#chartContextClose').onclick=function(){section.hidden=true;message.textContent='Chart context dismissed. Your setup did not change.';market.focus();};
    apply.onclick=function(){
      if($('#executionEngine').value==='native'&&$('#rule').value==='sequence'&&context.frame!=='1m'){
        desc.textContent='This strategy requires a 1-minute chart. Change the rule or dismiss this handoff. No settings have changed.';
        return;
      }
      market.value=context.market;frame.value=context.frame;
      market.dispatchEvent(new Event('change',{bubbles:true}));frame.dispatchEvent(new Event('change',{bubbles:true}));
      updateContext();updateStale();
      section.hidden=true;message.textContent='Applied '+mk.textContent+' · '+tf.textContent+' to the current setup. Start the backtest when ready.';market.focus();
    };
  }
  function gate(me) {
    var u = me && me.account && me.account.u;
    if (u !== 'owner' && u !== 'macro' && u !== 'fred') { $('#gate').textContent = 'This page is for the owner, the macro account and Fred. Sign in with one of them to use Astraea.'; return false; }
    $('#gate').hidden = true; $('#app').hidden = false; $('#tab-saturn-library').hidden=u!=='owner'; personalKeyPanel.hidden=false; $('#aiProviderReadinessPanel').hidden=u!=='owner'; return true;
  }
  if (!ST) { $('#gate').textContent = 'The strategy tester did not load: reload the page.'; return; }
  fill(); axisChoices(); pfFill(); updateContext();
  var pineEditor=$('#pineSource'),pineGutter=$('#pineLineGutter'),pineCount=$('#pineLineCount'),pineSize=$('#pineSourceSize');
  var pineRows=document.createElement('span'),pineLines=1,pineLH=20,pineWindow=25,pineLastWindow='';
  pineRows.style.display='block';
  pineGutter.replaceChildren(pineRows);
  function paintPineGutter(){
    var first=Math.min(pineLines-1,Math.floor(Math.max(0,pineEditor.scrollTop)/pineLH)),end=Math.min(pineLines,first+pineWindow);
    if(pineLastWindow!==first+':'+end){
      pineLastWindow=first+':'+end;
      var rows=[];for(var i=first;i<end;i++)rows.push(i+1);
      pineRows.textContent=rows.join('\n');
    }
    pineRows.style.transform='translateY('+Math.max(-pineLH,first*pineLH-pineEditor.scrollTop)+'px)';
  }
  function sizePineGutter(){
    var style=getComputedStyle(pineEditor),nominal=parseFloat(style.lineHeight)||20;
    // Chromium rounds the textarea pitch to a layout unit per line. Measure
    // the actual pitch for long scripts so fractions don't accumulate into
    // a wrong line number by the end of the textarea.
    var padding=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
    var measured=(pineEditor.scrollHeight-padding)/pineLines;
    pineLH=pineEditor.scrollHeight>pineEditor.clientHeight&&Math.abs(measured-nominal)<.5?measured:nominal;
    pineWindow=Math.min(120,Math.max(3,Math.ceil(pineEditor.clientHeight/pineLH)+2));
    paintPineGutter();
  }
  function updatePineSource(){
    var source=pineEditor.value,lines=1,next=-1;
    while((next=source.indexOf('\n',next+1))!==-1)lines++;
    pineLines=lines;
    pineCount.textContent=lines+' line'+(lines===1?'':'s');
    pineSize.textContent=source.length.toLocaleString('en-GB')+' characters · '+(pineLibrarySizeError(source)||'Account library budget: 96 KiB after JSON encoding.');
    var digits=String(lines).length;
    pineGutter.parentElement.style.gridTemplateColumns=digits>=5?(digits*8+16)+'px minmax(0,1fr)':'';
    sizePineGutter();
  }
  var pineGoToggle=$('#pineGoToggle'),pineGoForm=$('#pineGoForm'),pineGoInput=$('#pineGoInput'),pineGoMessage=$('#pineGoMessage'),pineErrorButton=$('#pineErrorLine');
  function setPineErrorLine(line){
    pineErrorButton.hidden=!Number.isSafeInteger(line)||line<1||line>pineLines;
    pineErrorButton.dataset.line=pineErrorButton.hidden?'':line;
    pineErrorButton.textContent=pineErrorButton.hidden?'Go to error line':'Go to error on line '+line;
  }
  function showPineGo(open,restoreFocus){
    pineGoForm.hidden=!open;pineGoToggle.setAttribute('aria-expanded',String(open));
    pineGoInput.removeAttribute('aria-invalid');pineGoMessage.textContent='';
    if(open){pineGoInput.value='';pineGoInput.placeholder='1–'+pineLines;pineGoInput.focus();}
    else if(restoreFocus)pineGoToggle.focus();
  }
  function jumpPineLine(line){
    if(!Number.isSafeInteger(line)||line<1||line>pineLines)return false;
    var source=pineEditor.value,offset=0;
    for(var n=1;n<line;n++){var next=source.indexOf('\n',offset);if(next<0)return false;offset=next+1;}
    showPineGo(false,false);
    pineEditor.focus({preventScroll:true});
    pineEditor.setSelectionRange(offset,offset);
    pineEditor.scrollTop=Math.max(0,(line-1-Math.floor(pineEditor.clientHeight/pineLH/2))*pineLH);
    pineEditor.scrollLeft=0;
    paintPineGutter();
    pineEditor.scrollIntoView({block:'nearest'});
    pineGoMessage.textContent='Moved to line '+line+'.';
    return true;
  }
  pineGoToggle.addEventListener('click',function(){showPineGo(pineGoForm.hidden,false);});
  $('#pineGoCancel').addEventListener('click',function(){showPineGo(false,true);});
  pineGoForm.addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();showPineGo(false,true);}});
  pineGoForm.addEventListener('submit',function(e){
    e.preventDefault();
    var value=pineGoInput.value.trim();
    if(/^\d+$/.test(value)&&jumpPineLine(Number(value)))return;
    pineGoInput.setAttribute('aria-invalid','true');
    pineGoMessage.textContent='Enter a whole line number from 1 to '+pineLines+'.';
  });
  pineErrorButton.addEventListener('click',function(){jumpPineLine(Number(pineErrorButton.dataset.line));});
  pineEditor.addEventListener('input',function(){
    updatePineSource();setPineErrorLine(null);pineGoMessage.textContent='';
    pineGoInput.removeAttribute('aria-invalid');
    if(!pineGoForm.hidden)pineGoInput.placeholder='1–'+pineLines;
  });
  pineEditor.addEventListener('scroll',paintPineGutter,{passive:true});
  pineEditor.addEventListener('focus',sizePineGutter);
  new ResizeObserver(sizePineGutter).observe(pineEditor);
  sizePineGutter();
  updatePineSource();
  var terminalRun=$('#terminalRun'),runButton=$('#run');
  var studioStudioRun=null;
  function showStudioEvidence(destination){
    var r=RUNS[0];if(!r)return;
    if(last!==r)$('#runList button.rn')?.click();
    athosGo('test','results',true);
    if(workflowLayout)athosGo('test',destination==='trades'?'trades':'diagnostics',true);
    else if(destination==='trades')$('#out [data-go="trades"]')?.click();
    else $('#out [data-go="top"]')?.click();
    var el=$('#'+destination);
    if(el){el.setAttribute('tabindex','-1');el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}
  }
  $('#studioOpenTrades').onclick=()=>showStudioEvidence('trades');
  $('#studioOpenBaseline').onclick=()=>showStudioEvidence('researchBaseline');
  $('#studioDiagnose').onclick=function(){
    const out=$('#studioCheck');out.hidden=!out.hidden;this.setAttribute('aria-expanded',String(!out.hidden));
    if(!out.hidden)out.textContent=window.AstraeaRunReport.report('diagnose',{runs:RUNS,selected:last,currentKey:fingerprint(),running:runButton.disabled});
  };
  function syncWorkflow(stale){
    var button=$('#workflowRun'),run=$('#run'),state=$('#workflowStatus'),phase=button.closest('.run-workflow');
    var inFlight=run.disabled,pine=$('#executionEngine').value==='pine',f=typeof scriptFailures==='object'?scriptFailures.pineSource:null;
    var failed=pine?f?.source===$('#pineSource').value:workflowFailed;
    var outOfDate=typeof stale==='boolean'?stale:!$('#staleBar').hidden;
    var kind=inFlight?'running':failed?'failed':outOfDate?'changed':last?'complete':'empty';
    phase.dataset.state=kind;
    var text={running:'Backtest running…',failed:last?'Run failed · previous result kept':'Run failed · no result',changed:'Setup changed · rerun to update',complete:'Results ready to review',empty:'No results yet'}[kind];
    if(state.textContent!==text)state.textContent=text;
    button.disabled=inFlight;button.setAttribute('aria-busy',String(inFlight));
    button.textContent=inFlight?'Running…':pine?'Run Pine':'Run backtest';
    if(!inFlight&&workflowLayout&&!pine&&run.textContent!=='Run backtest')run.textContent='Run backtest';

    paintRunStudio(kind);
  }
  function paintRunStudio(kind){
    const studio=$('#runStudio'),r=RUNS[0],meta=r?.companionRun;
    studio.dataset.phase=kind;
    $('#studioState').textContent={running:'Running',failed:'Run failed',changed:'Setup changed',complete:'Run complete',empty:'Ready'}[kind];
    const date=t=>Number.isSafeInteger(t)&&Math.abs(t)<=8640000000000?new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC':'Unknown time';
    const stats=r?.stats,n=stats?.n||0,rated=v=>n&&Number.isFinite(v)?v.toFixed(2)+' R':'—';
    const held=r?.outSample;
    $('#studioTrades').textContent=r?String(r.executionCount??(r.trades.length+(r.unratedTrades?.length||0))):'—';
    $('#studioAverage').textContent=rated(stats?.mean);
    $('#studioDD').textContent=rated(stats?.maxDD);
    $('#studioHoldout').textContent=Number.isSafeInteger(held?.n)?String(held.n):'—';
    $('#studioWindow').textContent=r?[r.market,r.frame,({native:'Built-in rule',pine:'Pine',python:'Python'})[meta?.engine]||'Historical run',
      r.n.toLocaleString('en-GB')+' candles',date(r.t0)+' to '+date(r.t1)].join(' · ')
      :'No completed run. Pick a market and timeframe, then run a backtest.';
    const holdNote=$('#studioHoldoutNote');holdNote.hidden=!r;
    holdNote.textContent=r?[
      !held?'No reserved metrics recorded.':held.n===0?'No rated trades in the reserved window.':
      'Reserved average: '+(Number.isFinite(held.mean)?held.mean.toFixed(2)+' R':'unavailable')+(held.n<20?' · Thin sample':'' )+' · Split '+date(r.cutTime)+'.',
      r!==last?'This is the newest run, not the result currently open.':r.key!==fingerprint()?'Evidence does not match the current setup.':'',
      ] .filter(Boolean).join(' '):'';
    for(const id of ['studioOpenTrades','studioOpenBaseline','studioDiagnose'])$('#'+id).disabled=!r;
    if(studioStudioRun!==r||studio.dataset.checkPhase!==kind){
      $('#studioCheck').hidden=true;$('#studioDiagnose').setAttribute('aria-expanded','false');
    }
    studioStudioRun=r;studio.dataset.checkPhase=kind;
  }
  var researchBaseline=window.AstraeaBaseline?.mount($('#researchBaseline'),{
    getRun:()=>last,getKey:fingerprint,getScope:()=>ME&&ME.account&&ME.account.u,
    getBusy:()=>runButton.disabled,getRule:rule=>ST.RULES[rule]?.name||rule,
  });
  var aiReviewedRun=null,aiRunReviewPending=false;
  function syncAiRunReview(){
    const evidence=window.AstraeaReviewEvidence, run=typeof RUNS!=='undefined'&&RUNS[0], control=$('#aiRunReviewSend');
    if(!control||!evidence)return null;
    const valid=run&&run===last&&run.key===fingerprint()&&!$('#run').disabled;
    const x=valid?evidence.fromRun(run):null;
    control.disabled=!x||aiRunReviewPending;
    $('#aiRunReviewEvidence').textContent=x?[
      'Engine: '+x.engine,'Candles: '+x.candles,'Rated trades: '+x.rated,'Unrated trades: '+x.unrated,
      'Held-out rated trades: '+(x.holdout??'not recorded'),'Rated average: '+(x.averageR??'not recorded')+' R',
      'Rated drawdown: '+(x.drawdownR??'not recorded')+' R','Training average: '+(x.trainingR??'not recorded')+' R',
      'Held-out average: '+(x.holdoutR??'not recorded')+' R'
    ].join(' · '):'';
    const status=$('#aiRunReviewStatus'),list=$('#aiRunReviewChecks');
    if(aiReviewedRun!==run||!x){aiReviewedRun=null;list.hidden=true;list.replaceChildren();}
    if(!aiRunReviewPending&&!aiReviewedRun)status.textContent=x?'Local checks are always available. This sends only the displayed numbers and engine type.':'Open the latest completed backtest with unchanged settings to request a review.';
    return x?{run,x}:null;
  }
  $('#aiRunReview').addEventListener('toggle',function(){if(this.open)syncAiRunReview();});
  $('#aiRunReviewSend').addEventListener('click',async function(){
    const request=syncAiRunReview();if(!request||aiRunReviewPending)return;
    const control=this,status=$('#aiRunReviewStatus'),list=$('#aiRunReviewChecks'), checks=window.AstraeaReviewEvidence.checks;
    aiReviewedRun=request.run;aiRunReviewPending=true;control.disabled=true;list.hidden=true;list.replaceChildren();
    status.textContent='Reviewing the displayed simulation summary…';
    try{
      const answer=await api({action:'aiRunReview',evidence:request.x});
      if(aiReviewedRun!==request.run||syncAiRunReview()?.run!==request.run)return;
      if(!Array.isArray(answer.checks)||answer.checks.length!==2||!answer.checks.every(k=>Object.hasOwn(checks,k)))throw Error('AI review unavailable. Local run checks are available.');
      for(const key of answer.checks){const li=document.createElement('li');li.textContent=checks[key];list.appendChild(li);}
      list.hidden=false;status.textContent='AI-ranked review checks for this historical simulation. No settings changed.';
    }catch(error){if(aiReviewedRun===request.run)status.textContent=error.message;}
    finally{aiRunReviewPending=false;syncAiRunReview();}
  });
  function syncTerminalRun(){terminalRun.disabled=runButton.disabled;terminalRun.setAttribute('aria-busy',String(runButton.disabled));syncWorkflow();if(researchBaseline)researchBaseline.refresh();syncAiRunReview();}
  new MutationObserver(syncTerminalRun).observe(runButton,{attributes:true,attributeFilter:['disabled']});syncTerminalRun();
  fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (me) {
    ME = me; window.AstraeaPrivateReview?.showIncoming(me); if (!gate(me)) return; if(location.hash==='#saturn-library')athosGo('saturn-library',null,true); incomingChartContext(); window.addEventListener('hashchange',incomingChartContext); if(researchBaseline)researchBaseline.refresh(); syncAiRunReview(); restoreComparisons(); refreshAIUsage();
    if(['macro','owner','fred'].includes(me.account.u))mountHyperion().catch(function(e){console.warn('Hyperion unavailable');});
    return api().then(function (j) { privateFreeSource=j.privateFreeSource===true; engines(j.draftEnabled===true); aiReady=j.aiCodeEnabled===true; $('#aiGenerate').disabled=personalDraftPending||(!aiReady&&!chosenPersonalKey()); $('#aiCodePolicy').textContent=aiReady?'Code drafting uses configured hosted models. Private accounts can use free OpenRouter for drafts and explicitly shared source. No automatic free fallback.':'Code assistance is unavailable. A hosted model must be configured and enabled for this account. No automatic free fallback.'; saved = j.strategies || []; listSaved(); OPTS = j.opts || []; listOpts(); });
  }).catch(function () { window.AstraeaPrivateReview?.showIncoming(null); $('#gate').textContent = 'The page could not check your sign-in. Reload to try again.'; });
})();

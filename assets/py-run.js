/* Run reviewed Python only. This same-origin Worker keeps the UI responsive;
   it does not isolate scripts from the application's origin. */
(function (root) {
  'use strict';
  var LIMIT = 15000, LOAD_LIMIT = 45000, MAX_CODE = 1000000, MAX_BARS = 50000;
  var MAX_QUEUE = 32, MAX_PENDING_BARS = 200000, MAX_PLOTS = 16, MAX_PLOT_VALUES = 200000;
  var parallelism = root.navigator && root.navigator.hardwareConcurrency >= 4 && (root.navigator.deviceMemory == null || root.navigator.deviceMemory >= 4) ? 2 : 1;
  var slots = Array.from({length:parallelism},function(){return {w:null,active:null};}), seq = 0, queue = [], pendingBars = 0;
  // A freshly deployed loader must not pick up an older cached runtime.
  var workerPath = '/assets/py-worker.js';
  var scriptSource = root.document && root.document.currentScript && root.document.currentScript.src || '';
  var stamp = /[?&]v=([0-9a-f]{10})(?:&|$)/.exec(scriptSource);
  if (stamp) workerPath += '?v=' + stamp[1];

  // Production uses the dedicated workers.dev origin, never a same-origin
  // fallback. Keep the local reviewed-code runner for offline development.
  var SANDBOX = 'https://aureum-python-sandbox.meridianx-cloudflare.workers.dev';
  var deployed = root.location && ['aureumdesk.co.uk','www.aureumdesk.co.uk','aureum.meridianx-cloudflare.workers.dev'].indexOf(root.location.hostname) !== -1;
  function isolatedWorker() {
    var parentOrigin = root.location.origin;
    if (!/^https:\/\//.test(parentOrigin) || new URL(SANDBOX).origin === parentOrigin) throw new Error('Invalid isolated Python origin.');
    var frame = root.document.createElement('iframe'), closed = false, ready = false, sent = false, pending = null;
    frame.hidden = true;
    frame.title = 'Isolated Python execution';
    frame.setAttribute('sandbox','allow-scripts allow-same-origin');
    frame.referrerPolicy = 'no-referrer';
    var proxy = { isolated:true, onmessage:null, onerror:null, onmessageerror:null,
      postMessage:function(d) {
        if (closed || sent || pending) throw new Error('Isolated Python worker already used.');
        pending=d; deliver();
      },
      terminate:function() {
        if (closed) return;
        closed=true; pending=null; root.removeEventListener('message',receive);
        frame.remove();
      }
    };
    function deliver() {
      if (closed || !ready || !pending) return;
      var d=pending; pending=null; sent=true;
      frame.contentWindow.postMessage(d,SANDBOX);
    }
    function receive(e) {
      if (closed || e.origin!==SANDBOX || e.source!==frame.contentWindow) return;
      var d=e.data;
      if (!d || typeof d!=='object') return;
      if (d.sandboxReady===true && !ready) {
        ready=true;
        try { deliver(); } catch(x) { if(proxy.onerror)proxy.onerror(x); }
      } else if (sent && proxy.onmessage) proxy.onmessage({data:d});
    }
    root.addEventListener('message',receive);
    frame.onerror=function(e){if(!closed&&proxy.onerror)proxy.onerror(e);};
    frame.src=SANDBOX+'/frame?parent='+encodeURIComponent(parentOrigin);
    try { root.document.body.appendChild(frame); }
    catch(e) { proxy.terminate(); throw e; }
    return proxy;
  }
  function discardWorker(slot) {
    var old=slot.w;slot.w=null;if(old){try{old.terminate();}catch(x){}}
  }
  function finish(slot,error,data,reset) {
    var p=slot.active;if(!p)return;slot.active=null;clearTimeout(p.t);pendingBars-=p.bars.length;p.detach();
    if(reset||(slot.w&&slot.w.isolated))discardWorker(slot);
    if(error)p.no(new Error(error));else p.ok(data);pump();
  }
  function cancel() {
    var aborted=queue;queue=[];
    slots.forEach(function(slot){if(slot.active){clearTimeout(slot.active.t);aborted.push(slot.active);slot.active=null;}discardWorker(slot);});
    pendingBars=0;aborted.forEach(function(p){p.detach();p.no(new Error('Python cancelled.'));});
  }
  function abortOne(p) {
    var slot = slots.find(function (s) { return s.active === p; });
    if (slot) { finish(slot, 'Python cancelled.', null, true); return; }
    var index = queue.indexOf(p);
    if (index === -1) return;
    queue.splice(index, 1); pendingBars -= p.bars.length;
    p.detach(); p.no(new Error('Python cancelled.'));
  }
  function worker(slot) {
    if(slot.w)return slot.w;
    var w=deployed?isolatedWorker():new Worker(workerPath,{type:'module'});slot.w=w;
    function fatal(){if(slot.w!==w)return;if(slot.active)finish(slot,'The Python worker stopped unexpectedly. Try again.',null,true);else discardWorker(slot);}
    w.onerror=fatal;w.onmessageerror=fatal;
    w.onmessage=function(e){
      var d=e.data||{},p=slot.active;if(slot.w!==w||!p||d.id!==p.id)return;
      if(d.ready){if(p.ready)return;p.ready=true;clearTimeout(p.t);p.t=setTimeout(function(){if(slot.active===p)finish(slot,'The script ran past 15 seconds and was stopped.',null,true);},LIMIT);return;}
      if(d.ok&&p.ready){try{finish(slot,null,result(d,p));}catch(err){finish(slot,err.message,null,true);}}
      else if(!d.ok&&typeof d.error==='string'&&d.error)finish(slot,d.error.slice(0,400),null,!p.ready);
      else finish(slot,'The Python worker returned an invalid response.',null,true);
    };return w;
  }
  function pump() {
    slots.forEach(function(slot){
      if(slot.active||!queue.length)return;
      var p=queue.shift();slot.active=p;
      p.t=setTimeout(function(){if(slot.active===p)finish(slot,'The Python runtime did not become ready. Check the connection and try again.',null,true);},LOAD_LIMIT);
      try{worker(slot).postMessage({id:p.id,code:p.code,bars:p.bars,mode:p.mode});}
      catch(x){finish(slot,'The Python runtime could not start. Check the connection and try again.',null,true);}
    });
  }
  function result(d, p) {
    var n = p.bars.length;
    if (p.mode === 'indicator') {
      var plots = d.plots;
      if (!Array.isArray(plots) || plots.length > MAX_PLOTS || plots.length * n > MAX_PLOT_VALUES)
        throw new Error('The indicator returned too many plots or values.');
      return { overlay: d.overlay !== false, plots: Array.from(plots, function (q) {
        if (!q || !Array.isArray(q.values) || q.values.length !== n) throw new Error('Each plot needs one value per candle.');
        if (Array.from(q.values).some(function (v) { return v !== null && !Number.isFinite(v); }))
          throw new Error('Plot values must be finite numbers or null.');
        return { title: typeof q.title === 'string' ? q.title.slice(0, 40) : 'Line', values: q.values,
          hist: q.hist === true, color: typeof q.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(q.color) ? q.color : null };
      }) };
    }
    if (!Array.isArray(d.values) || d.values.length !== n) throw new Error('signals must return one value per candle.');
    if (Array.from(d.values).some(function (v) { return v !== -1 && v !== 0 && v !== 1; }))
      throw new Error('Signals must be -1, 0 or 1.');
    return d.values;
  }
  // Copy only candle primitives. Reject invalid shapes before loading Pyodide.
  function candle(b) {
    if (!b || !['time','open','high','low','close'].every(function (k) { return Number.isFinite(b[k]); }))
      throw new Error('Python needs finite time, open, high, low and close for each candle.');
    var c = { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
    if (Number.isFinite(b.volume)) c.volume = b.volume;
    return c;
  }
  function run(code, bars, mode, signal) {
    if (signal && signal.aborted) return Promise.reject(new Error('Python cancelled.'));
    if (typeof code !== 'string' || !code.trim()) return Promise.reject(new Error('Write the script first.'));
    if (code.length > MAX_CODE) return Promise.reject(new Error('Python local execution supports up to 1,000,000 characters; your source is unchanged.'));
    if (!Array.isArray(bars) || bars.length < 2) return Promise.reject(new Error('No candles to run the script on.'));
    if (bars.length > MAX_BARS) return Promise.reject(new Error('Choose at most 50,000 candles for a Python run.'));
    if (queue.length + slots.filter(function(s){return !!s.active;}).length >= MAX_QUEUE || pendingBars + bars.length > MAX_PENDING_BARS)
      return Promise.reject(new Error('The Python queue is full. Wait for a run to finish.'));
    var snapshot;
    try { snapshot = Array.from(bars, candle); } catch (err) { return Promise.reject(err); }
    return new Promise(function (ok, no) {
      var p = { id: ++seq, ok: ok, no: no, code: code, bars: snapshot, mode: mode === 'indicator' ? 'indicator' : 'signals', detach: function () {} };
      if (signal) {
        var abort = function () { abortOne(p); };
        signal.addEventListener('abort', abort, { once: true });
        p.detach = function () { signal.removeEventListener('abort', abort); };
      }
      pendingBars += snapshot.length; queue.push(p);
      if (signal && signal.aborted) abortOne(p);
      else pump();
    });
  }
  // Compile candidate as inert data; never import or execute its top-level code.
  function check(source,kind){
    if(typeof source!=='string'||!source.trim()||source.length>20000)return Promise.reject(new Error('Invalid source for syntax check.'));
    var entry=kind==='indicator'?'indicator':'signals';
    var checker='def signals(bars):\n    import ast\n    source = '+JSON.stringify(source)+'\n    tree = ast.parse(source, filename="<candidate>")\n    compile(tree, "<candidate>", "exec")\n    if not any(isinstance(n, ast.FunctionDef) and n.name == '+JSON.stringify(entry)+' for n in tree.body):\n        raise ValueError("Define the required top-level function: '+entry+'")\n    return [0]*len(bars)';
    return run(checker,[{time:0,open:1,high:1,low:1,close:1},{time:60,open:1,high:1,low:1,close:1}]).then(function(){return true;});
  }
  root.CPPY = { run: run, cancel: cancel, check:check, parallelism:parallelism, limit: LIMIT };
})(window);

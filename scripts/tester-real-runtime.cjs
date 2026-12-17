// Opt-in real browser runtime; no mocked Python worker and no billed services.
// Requires Playwright, Chromium and access to the pinned Pyodide CDN.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs');
(async()=>{
 const {PYTHON_WORKER_CSP}=await import('../cloudflare/src/python-worker-policy.mjs');
 let probeHits=0;
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(p==='/__athos_probe'){probeHits++;return res.end('probe');}
  if(p==='/'){res.setHeader('Content-Type','text/html');return res.end('<script src="/assets/py-run.js"></script><script src="/assets/ms-script.js"></script>');}
  if(!['/assets/py-run.js','/assets/py-worker.js','/assets/ms-script.js'].includes(p)){res.statusCode=404;return res.end();}
  if(p==='/assets/py-worker.js')res.setHeader('Content-Security-Policy',PYTHON_WORKER_CSP);
  res.setHeader('Content-Type','application/javascript');res.end(fs.readFileSync('.'+p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error('Browser:',e.message));
  page.on('requestfailed',r=>console.error('Request failed:',r.url(),r.failure()?.errorText));
  await page.goto('http://127.0.0.1:'+server.address().port);
  const r=await page.evaluate(async()=>{
   const b=[1,2,3,4,5,6].map((c,i)=>({time:1700000000+i*60,open:c,high:c+.5,low:c-.5,close:c}));
   const signals=await CPPY.run('def signals(bars):\n    return [1 if b["close"] > 3 else 0 for b in bars]',b);
   const pair=await Promise.all([CPPY.run('def signals(bars):\n    return [1]*len(bars)',b),CPPY.run('def signals(bars):\n    return [-1]*len(bars)',b)]);
   const syntaxOnly=await CPPY.check('raise RuntimeError("must never execute candidate")\ndef signals(bars):\n    return [0]*len(bars)','strategy');
   let badSyntax=false;try{await CPPY.check('def signals(bars)\n    return []','strategy')}catch(e){badSyntax=/SyntaxError/.test(e.message)}
   let badEntry=false;try{await CPPY.check('def other(bars):\n    return []','strategy')}catch(e){badEntry=/required top-level function/.test(e.message)}
   const plots=await CPPY.run('def indicator(bars):\n    return {"overlay": False,"plots":[{"title":"Close","values":[b["close"] for b in bars]}]}',b,'indicator');
   let invalid=false;try{await CPPY.run('def signals(bars):\n    return [2]*len(bars)',b)}catch(e){invalid=/Signals must/.test(e.message)}
   const pine=MS_SCRIPT.run('pine','//@version=5\nindicator("SMA")\nplot(ta.sma(close,3),"SMA")',b);
   const large=Array.from({length:50000},(_,i)=>({time:1700000000+i*60,open:100,high:101,low:99,close:100}));
   const started=performance.now();
   const bulk=await CPPY.run('def signals(bars):\n    return [0 for b in bars]',large);
   const bulkMs=performance.now()-started;
   let timedOut=false;
   try{await CPPY.run('def signals(bars):\n    while True:\n        pass',b)}catch(e){timedOut=/past 15 seconds/.test(e.message)}
   const recovered=await CPPY.run('def signals(bars):\n    return [1]*len(bars)',b);
   const running=CPPY.run('def signals(bars):\n    while True:\n        pass',b).then(()=>false,e=>/cancelled/.test(e.message));
   await new Promise(r=>setTimeout(r,300)); CPPY.cancel();
   const cancelled=await running;
   const afterCancel=await CPPY.run('def signals(bars):\n    return [0]*len(bars)',b);
   let networkReachable=false;
   try {
     const probe=await CPPY.run('from pyodide.http import pyfetch\nimport asyncio\n# Probe the test server only, never production.\ndef signals(bars):\n    import js\n    return [1 if hasattr(js, "fetch") else 0]*len(bars)',b);
     networkReachable=probe.every(x=>x===1);
   } catch(e){console.log('JS bridge probe:',e.message)}
   const attempted=await CPPY.run('def signals(bars):\n    import js\n    from pyodide.ffi import create_proxy\n    p = js.fetch("/__athos_probe")\n    p.catch(create_proxy(lambda e: None))\n    return [1]*len(bars)',b);
   return {attempted,signals,pair,syntaxOnly,badSyntax,badEntry,plots,invalid,pine:pine.plots[0],bulkCount:bulk.length,bulkAllZero:bulk.every(x=>x===0),bulkMs,timedOut,recovered,cancelled,afterCancel,networkReachable};
  });
  assert.deepEqual(r.signals,[0,0,0,1,1,1]);
  assert.deepEqual(r.pair,[Array(6).fill(1),Array(6).fill(-1)]);assert.equal(r.syntaxOnly,true);assert.equal(r.badSyntax,true);assert.equal(r.badEntry,true);
  assert.deepEqual(r.plots.plots[0].values,[1,2,3,4,5,6]);assert.equal(r.plots.overlay,false);assert.equal(r.invalid,true);
  console.log('Real Python worker passed; Pine SMA plot:',JSON.stringify(r.pine));
  const values=r.pine.values||r.pine.data||r.pine.v;
  assert.ok(Array.isArray(values),'Pine plot values must be accessible');
  assert.deepEqual(values.slice(-4),[2,3,4,5]);
  assert.equal(r.bulkCount,50000);assert.equal(r.bulkAllZero,true);
  assert.equal(r.timedOut,true);assert.deepEqual(r.recovered,[1,1,1,1,1,1]);
  assert.equal(r.cancelled,true);assert.deepEqual(r.afterCancel,[0,0,0,0,0,0]);
  console.log('Runtime stress:',JSON.stringify({candles:r.bulkCount,elapsedMs:r.bulkMs,timeoutRecovery:r.timedOut,cancelRecovery:r.cancelled,jsFetchExposed:r.networkReachable}));
  assert.deepEqual(r.attempted,[1,1,1,1,1,1]);
  await page.waitForTimeout(750);
  assert.equal(probeHits,0,'Python worker must not reach the application origin under the served CSP');
  console.log('Python worker application-origin network probe blocked; JS bridge and origin storage remain outside this guarantee.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

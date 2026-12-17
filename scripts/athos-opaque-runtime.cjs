'use strict';
// Separate-origin prototype. The opaque blob module failed in Chromium.
// A dedicated, credential-free origin can serve a normal module worker.
// This test does NOT enable it in production.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
// The frame policy must also permit the static module graph; the worker's own
// response still denies further workers and application-origin connections.
const worker=fs.readFileSync('assets/py-worker.js','utf8');
(async()=>{
 const {PYTHON_WORKER_CSP}=await import('../cloudflare/src/python-worker-policy.mjs');
 let hits=0,browser,appOrigin,isolatedOrigin;
 const app=http.createServer((req,res)=>{
  if(req.url==='/private-probe'){hits++;return res.end('private');}
  if(req.url!=='/'){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type','text/html');
  res.setHeader('Set-Cookie','athos_application_marker=private; Path=/; HttpOnly; SameSite=Strict');
  res.end('<body></body>');
 });
 const isolated=http.createServer((req,res)=>{
  if(req.headers.cookie?.includes('athos_application_marker')){hits++;res.statusCode=403;return res.end();}
  if(req.url==='/frame'){
   res.setHeader('Content-Type','text/html');
   res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/pyodide@314.0.8/; connect-src https://cdn.jsdelivr.net/npm/pyodide@314.0.8/; worker-src 'self' https://cdn.jsdelivr.net/npm/pyodide@314.0.8/; frame-ancestors "+appOrigin+"; base-uri 'none'; form-action 'none'");
   return res.end('<script src="/relay.js"></script>');
  }
  if(req.url==='/relay.js'){
   res.setHeader('Content-Type','application/javascript');
   return res.end('const p='+JSON.stringify(appOrigin)+';const w=new Worker("/runtime.js",{type:"module"});w.onmessage=e=>parent.postMessage(e.data,p);w.onerror=e=>parent.postMessage({fatal:true,message:e.message||"worker failed"},p);onmessage=e=>{if(e.source===parent&&e.origin===p)w.postMessage(e.data)};');
  }
  if(req.url==='/runtime.js'){
   res.setHeader('Content-Type','application/javascript');
   res.setHeader('Content-Security-Policy',PYTHON_WORKER_CSP);
   return res.end(worker+'\nconst PROBE_URL='+JSON.stringify(appOrigin+'/private-probe')+';\n'+
    '(async()=>{const db=await indexedDB.databases();const keys=await caches.keys();let networkDenied=false;try{await fetch(PROBE_URL,{credentials:"include"})}catch{networkDenied=true}self.postMessage({isolation:{appDbVisible:db.some(x=>x.name==="athos-private-db"),appCacheVisible:keys.includes("athos-private-cache"),networkDenied,origin:self.origin}})})();');
  }
  res.statusCode=404;res.end();
 });
 // Distinct host addresses, not only ports: HTTP cookies are not port scoped.
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 await new Promise(r=>isolated.listen(0,'127.0.0.2',r));
 appOrigin='http://127.0.0.1:'+app.address().port;
 isolatedOrigin='http://127.0.0.2:'+isolated.address().port;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error('Page error:',e.message));
  page.on('requestfailed',r=>console.error('Request failed:',r.url().slice(0,200),r.failure()?.errorText));
  await page.goto(appOrigin);
  await page.evaluate(async origin=>{
   const db=await new Promise((ok,no)=>{const r=indexedDB.open('athos-private-db');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close();
   await caches.open('athos-private-cache');
   window.probes=[];
   const frame=document.createElement('iframe');frame.id='isolated';frame.sandbox='allow-scripts allow-same-origin';frame.src=origin+'/frame';
   addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.origin===origin)window.probes.push(e.data)});
   document.body.append(frame);
  },isolatedOrigin);
  await page.waitForFunction(()=>window.probes.some(x=>x.isolation||x.fatal),null,{timeout:60000});
  const boundary=await page.evaluate(()=>window.probes.find(x=>x.isolation||x.fatal));
  assert.ok(boundary.isolation,'Isolated worker did not start: '+JSON.stringify(boundary));
  assert.deepEqual(boundary.isolation,{appDbVisible:false,appCacheVisible:false,networkDenied:true,origin:isolatedOrigin});
  assert.equal(hits,0,'Application origin or cookie reached the isolated worker');
  await page.evaluate(origin=>{
   const bars=[1,2,3,4].map((x,i)=>({time:i,open:x,high:x,low:x,close:x}));
   document.getElementById('isolated').contentWindow.postMessage({id:1,mode:'signals',bars,code:'def signals(bars):\n    return [1 if b["close"] > 2 else 0 for b in bars]'},origin);
  },isolatedOrigin);
  await page.waitForFunction(()=>window.probes.some(x=>x.id===1&&typeof x.ok==='boolean'),null,{timeout:60000});
  const response=await page.evaluate(()=>window.probes.find(x=>x.id===1&&typeof x.ok==='boolean'));
  assert.equal(response.ok,true,response.error);
  assert.deepEqual(response.values,[0,0,1,1]);
  assert.equal(hits,0);
  console.log('Separate-origin worker verified:',JSON.stringify(boundary.isolation),'Python signals:',JSON.stringify(response.values));
 }finally{if(browser)await browser.close();await Promise.all([app,isolated].map(s=>new Promise(r=>s.close(r))));}
})().catch(e=>{console.error(e);process.exitCode=1});

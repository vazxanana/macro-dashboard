'use strict';
// Experimental opaque-origin Python worker. Test the real browser boundary
// before changing the production loader. No credentials or live market data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const nonce=require('node:crypto').randomBytes(18).toString('base64');
const cdn='https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
const policy="default-src 'none'; script-src 'nonce-"+nonce+"' 'wasm-unsafe-eval' blob: "+cdn+"; connect-src "+cdn+"; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
const worker=fs.readFileSync('assets/py-worker.js','utf8')+
  '\n'+String.raw`
(async()=>{
 const denied=async fn=>{try{await fn();return false}catch{return true}};
 const idb=await denied(()=>new Promise((ok,no)=>{
   const req=indexedDB.open('athos-isolation-probe');
   req.onerror=()=>no(req.error);req.onsuccess=()=>{req.result.close();ok()};
 }));
 const cache=await denied(()=>caches.open('athos-isolation-probe'));
 const fetchDenied=await denied(()=>fetch(PROBE_URL));
 self.postMessage({isolation:{idb,cache,fetchDenied,origin:self.origin}});
})();
`;
(async()=>{
 let hits=0,browser;
 const server=http.createServer((req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port;
  if(req.url==='/private-probe'){hits++;return res.end('private marker');}
  if(req.url==='/'){
   res.setHeader('Content-Type','text/html');
   return res.end('<iframe id="isolated" sandbox="allow-scripts" src="/frame"></iframe>');
  }
  if(req.url==='/frame'){
   res.setHeader('Content-Type','text/html');
   res.setHeader('Content-Security-Policy',policy);
   const source='const PROBE_URL='+JSON.stringify(origin+'/private-probe')+';\n'+worker;
   const literal=JSON.stringify(source).replace(/</g,'\\u003c');
   return res.end('<script nonce="'+nonce+'">'+
    'const w=new Worker(URL.createObjectURL(new Blob(['+literal+'],{type:"text/javascript"})),{type:"module"});'+
    'w.onmessage=e=>parent.postMessage(e.data,'+JSON.stringify(origin)+');'+
    'w.onerror=e=>parent.postMessage({fatal:true,message:e.message||"worker module load failed",line:e.lineno||0},'+JSON.stringify(origin)+');'+
    'onmessage=e=>{if(e.source===parent&&e.origin==='+JSON.stringify(origin)+')w.postMessage(e.data)};'+
    '</script>');
  }
  res.statusCode=404;res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error('Page error:',e.message));
  page.on('requestfailed',r=>console.error('Request failed:',r.url().slice(0,200),r.failure()?.errorText));
  page.on('console',m=>{if(m.type()==='error')console.error('Browser:',m.text().slice(0,400))});
  await page.addInitScript(()=>{
    window.probes=[];
    window.addEventListener('message',e=>{
      const frame=document.getElementById('isolated');
      if(frame&&e.source===frame.contentWindow&&e.origin==='null')window.probes.push(e.data);
    });
  });
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.probes.some(x=>x.isolation||x.fatal),null,{timeout:60000});
  const boundary=await page.evaluate(()=>window.probes.find(x=>x.isolation||x.fatal));
  assert.ok(boundary.isolation,'Opaque worker did not start: '+JSON.stringify(boundary));
  assert.deepEqual(boundary.isolation,{idb:true,cache:true,fetchDenied:true,origin:'null'});
  assert.equal(hits,0,'Application origin was contacted');
  await page.evaluate(()=>{
    const bars=[1,2,3,4].map((x,i)=>({time:i,open:x,high:x,low:x,close:x}));
    document.getElementById('isolated').contentWindow.postMessage({id:1,mode:'signals',bars,code:'def signals(bars):\n    return [1 if b["close"] > 2 else 0 for b in bars]'},'*');
  });
  await page.waitForFunction(()=>window.probes.some(x=>x.id===1&&typeof x.ok==='boolean'),null,{timeout:60000});
  const response=await page.evaluate(()=>window.probes.find(x=>x.id===1&&typeof x.ok==='boolean'));
  assert.equal(response.ok,true,response.error);
  assert.deepEqual(response.values,[0,0,1,1]);
  console.log('Opaque-origin worker verified:',JSON.stringify(boundary.isolation),'Python signals:',JSON.stringify(response.values));
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

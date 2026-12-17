'use strict';
// Real deployed sandbox, with a synthetic parent page at the real application
// origin. No login, account cookies, orders, or production market data.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='https://aureumdesk.co.uk',sandbox='https://aureum-python-sandbox.meridianx-cloudflare.workers.dev';
(async()=>{
 const base=await fetch(sandbox+'/frame?parent='+encodeURIComponent(origin));
 assert.equal(base.status,200,'Sandbox frame not available');
 const runtime=await fetch(sandbox+'/runtime.js');
 assert.equal(runtime.status,200);
 assert.equal(await runtime.text(),fs.readFileSync('assets/py-worker.js','utf8'));
 assert.match(runtime.headers.get('content-security-policy'),/worker-src 'none'/);
 assert.equal((await fetch(sandbox+'/api/tester')).status,404);
 assert.equal((await fetch(sandbox+'/runtime.js',{headers:{cookie:'probe=synthetic'}})).status,403);
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  const {pagePolicy}=await import('../cloudflare/src/page-policy.mjs');
  const policy=pagePolicy("default-src 'none'; script-src 'self'; frame-src 'self'; object-src 'none'",{'/tester.html':"script-src 'self' 'wasm-unsafe-eval'"},'/tester.html',200);
  await page.route(origin+'/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/tester.html')return route.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':policy},body:'<!doctype html><body><script src="/assets/py-run.js"></script></body>'});
   if(path==='/assets/py-run.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('assets/py-run.js','utf8')});
   return route.abort();
  });
  await page.goto(origin+'/tester.html');
  const result=await page.evaluate(async()=>{
   const bars=[1,2,3,4].map((x,i)=>({time:i,open:x,high:x,low:x,close:x}));
   const values=await window.CPPY.run('def signals(bars):\n    return [1 if b["close"] > 2 else 0 for b in bars]',bars);
   return {values,frames:document.querySelectorAll('iframe').length};
  });
  assert.deepEqual(result,{values:[0,0,1,1],frames:0});
  console.log('Deployed sandbox + actual production loader: real Python passed; isolated frame disposed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

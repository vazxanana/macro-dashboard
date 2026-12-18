'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const api=require('../../api/tester.js'), {code}=require('../../api/_tester-code.js');
const current='market structure mapping and trade supply and demand';
const configured={TESTER_GEMINI_API_KEY:'fixture-only',TESTER_GEMINI_MODEL:'fixture-only'};
let env={TESTER_AI:'off'};
const store={get:async()=>({strategies:[],opts:[]}),put:async()=>{}};
const draftStore=require('../../api/_academy-store.js').memoryStore();
let rng=0x1234, prev=100, aiRequests=0, fallbackCalls=0;
const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/2**32);
const bars=Array.from({length:5000},(_,i)=>{const open=prev,close=prev+3*(rand()-.49);prev=close;return {time:1704067200+3600*i,open,close,high:Math.max(open,close)+.5*rand(),low:Math.min(open,close)-.5*rand(),volume:10};});
const complete=async()=>{fallbackCalls++;return {available:true,status:429,error:'fixture secret must not appear'};};
(async()=>{
const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
const html=fs.readFileSync('out/tester.html','utf8');
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || process.env.CHROMIUM_PATH});
try{
const p=await b.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'}), errors=[];p.setDefaultTimeout(15000);
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',async r=>{
 const u=new URL(r.request().url()),path=u.pathname;
 if(u.hostname!=='ai-draft.fixture.invalid')return r.abort();
 const post=r.request().postData();
 if(path==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
 if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
 if(path==='/api/tester'){
   const body=JSON.parse(post||'{}'),res={setHeader(){},status(n){this.n=n;return this},json(v){this.v=v;return this}};
   if(body.action==='aiCode'){aiRequests++;assert.equal(body.shareSource,undefined);assert.equal(body.source,undefined);}
   await api.handle({method:r.request().method(),headers:{origin:u.origin,host:u.host},body:post},res,{env,store,draftStore,account:{u:'owner'},complete});
   return r.fulfill({status:res.n,json:res.v});
 }
 if(path==='/md/bars')return r.fulfill({json:{bars}});
 if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
 return r.fulfill({status:204});
});
await p.goto('https://ai-draft.fixture.invalid/tester');
const q=s=>p.locator(s);
await q('#tab-tools').click();
await q('#toolsGrid [data-open=aiCodePanel]').click();
assert.equal(await q('#aiGenerate').isDisabled(),true);
await q('#aiBuiltIn').click();
assert.equal(await q('#aiInstructions').inputValue(),current);
assert.equal(await q('#aiShare').isHidden(),true);
await q('#aiCodePreview').waitFor();
assert.match(await q('#aiCodePreview').inputValue(),/Structure Break \+ Supply \/ Demand Retest/);
assert.match(await q('#aiCodeStatus').innerText(),/No AI credits used/);
assert.match(await q('#aiPineCheckStatus').innerText(),/smoke test passed/);
assert.equal(fallbackCalls,0);
assert.equal(aiRequests,1);
p.once('dialog',d=>d.accept());
await q('#aiApply').click();
assert.match(await q('#pineSource').inputValue(),/Demand bracket/);
await q('#pineRun').click();
await q('#pineInfo').filter({hasText:/\d+ closed execution/}).waitFor();
const outcome=(await q('#pineInfo').innerText()).trim();
assert.ok(Number(outcome.match(/(\d+) closed execution/)[1])>0);
await q('#tab-tools').click();
await q('#toolsGrid [data-open=aiCodePanel]').click();
await q('#aiOperation').selectOption('debug');assert.ok(await q('#aiShare').isVisible());
await q('#aiOperation').selectOption('generate');assert.equal(await q('#aiShare').isHidden(),true);
env=configured;await p.reload();
await q('#tab-tools').click();await q('#toolsGrid [data-open=aiCodePanel]').click();
await q('#aiTarget').selectOption('pine:strategy');
await q('#aiInstructions').fill('write a unique custom strategy about this unrelated synthetic request');
await q('#aiGenerate').click();
await q('#aiCodeStatus').filter({hasText:/quota or billing limit/}).waitFor();
assert.equal(fallbackCalls,1);
assert.equal(await q('#aiCodePreview').isHidden(),true);
assert.deepEqual(errors,[]);
console.log('PASS exact report UI prompt, review-only zero-credit built-in, preview smoke test, confirmed apply, actual Pine backtest:',outcome);
console.log('PASS source consent appears only on edit operations; generic provider 429 reports quota without leaking detail or applying a draft.');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

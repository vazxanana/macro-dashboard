'use strict';
// Real built UI + real API handler. Only synthetic candles and in-memory account data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const { press } = require('./pro-ui.cjs');
const {chromium}=require('playwright'),tester=require('../../api/tester');
const root=path.resolve(__dirname,'../../out'),html=fs.readFileSync(root+'/charts-pro.html','utf8');
const host='charts-publish.fixture.invalid',origin='https://'+host;
const code='//@version=6\nindicator("Original snapshot", overlay=true)\nplot(ta.sma(close, 3))\n// <script> inert text </script>\n';
const bars=Array.from({length:220},(_,i)=>({time:1700000000+i*3600,open:100+i/10,high:101+i/10,low:99+i/10,close:100+i/10,volume:100}));
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 const writes=[], errors=[], attempts=[];
 let cur=null;const store={get:async key=>key==='owner'?cur:null,put:async(key,s)=>{assert.equal(key,'owner');cur=s;writes.push(key);}};
 async function page(account){
  const p=await browser.newPage({viewport:{width:1440,height:920},serviceWorkers:'block'});p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),url=u.pathname;
   if(u.hostname!==host)return r.abort();
   if(url==='/pro')return r.fulfill({contentType:'text/html',body:html,headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
   if(url==='/api/me')return r.fulfill({json:{account}});
   if(url==='/md/bars')return r.fulfill({json:{bars}});
   if(url==='/api/tester'&&r.request().method()==='POST'){
     const body=r.request().postDataJSON();attempts.push({u:account?.u,action:body.action});
     let status,headers={};
     return tester.handle({method:'POST',headers:{origin,host},body},{
       status(n){status=n;return this;},setHeader(k,v){headers[k]=v;},json(data){return r.fulfill({status,headers,json:data});}
     },{account,store,env:{SESSION_SECRET:'real-adapter-test-fixture-not-production'}});
   }
   if(/^\/(?:assets|icons)\/[\w.-]+$/.test(url)&&fs.existsSync(root+url))return r.fulfill({path:root+url});
   return r.fulfill({status:204});
  });
  return p;
 }
 try{
  const owner=await page({u:'owner',role:'owner',name:'Fixture publisher'});
  const q=s=>owner.locator(s);
  await owner.goto(origin+'/pro');await q('#cp-acct:not([hidden])').waitFor();
  await q('#cp-grid canvas').first().waitFor();await press(owner, 'pine');
  await q('#cp-sc-name').fill('Fixture snapshot');await q('#cp-sc-code').fill(code);
  assert.equal(await q('.sc-docked').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 18, 23)');
  assert.equal(await q('#cp-sc-name').evaluate(e=>getComputedStyle(e).color),'rgb(236, 239, 247)');
  assert.deepEqual(await q('.pine-syntax-mirror .tok-call').allTextContents(),['indicator','plot','ta.sma']);
  assert.equal(await q('#cp-sc-code').inputValue(),code);
  await q('[data-sc=more]').click();await q('[data-sc=publish]').click();
  assert.equal(writes.length,0);assert.equal(await q('[data-sc=publish-now]').isDisabled(),true);
  await q('[data-sc-consent] input').check();await q('[data-sc=publish-now]').click();
  await q('[data-sc-publish-link]').waitFor();
  const link=await q('[data-sc-publish-link]').inputValue();assert.equal(writes.length,1);
  assert.match(link,/\/pro#pine-published=o\.[\w-]{24}\.[\w-]{22}$/);
  const guest=await page(null);
  await guest.goto(link);const preview=guest.locator('.sc-public-view pre');
  await preview.waitFor();assert.equal(await preview.textContent(),code);
  assert.equal(await guest.locator('.sc-public-view pre script').count(),0);
  assert.equal(await guest.evaluate(()=>window.CPS.list().length),0);
  assert.deepEqual(attempts.filter(x=>!x.u).map(x=>x.action),['pinePublicationRead']);
  owner.once('dialog',d=>d.accept());await q('[data-sc=revoke]').click();
  await q('[data-sc-publish-result]').filter({hasText:'Link revoked.'}).waitFor();assert.equal(writes.length,2);
  await guest.reload();await guest.locator('.sc-public-view p').filter({hasText:'revoked'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('X Charts real UI and API: highlighted exact Pine, author consent, immutable signed snapshot, guest preview without execution, and verified revocation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

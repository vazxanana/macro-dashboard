'use strict';
// Built /tester, real native simulations, permission/market fixtures, no provider or broker calls.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try {
  const page=await b.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}), errors=[], calls=[];
  let holdNext=false,release,failXag=false,pulls=0;
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.hostname!=='astraea-port.fixture.invalid')return r.abort();
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html'});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');calls.push(a.action);return r.fulfill({json:{strategies:[],chats:[],files:[]}});
   }
   if(path==='/md/bars'){
    const {tf,sym,n}=Object.fromEntries(u.searchParams);pulls++;calls.push([sym,tf,n]);
    if(holdNext){holdNext=false;await new Promise(r=>release=r);}
    if(failXag&&sym==='xag')return r.fulfill({status:503,json:{error:'Fixture outage'}}).catch(()=>{});
    const step={'1h':3600,'15m':900}[tf];
    return r.fulfill({json:{bars:Array.from({length:1000},(_,i)=>{const c=100+Math.sin(i/9)*3;return {time:1609459200+i*step,open:c,high:c+1,low:c-1,close:c};})}}).catch(()=>{});
   }
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto('https://astraea-port.fixture.invalid/tester');
  async function portfolio(){await q('#tab-tools').click();await q('#toolsGrid [data-open="pfbox"]').click();}
  await portfolio();
  assert.equal(await q('#pfList input:checked').count(),4);
  holdNext=true;await q('#pfRun').click();
  for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(typeof release,'function');
  await q('#tab-test').click();await q('#tf').selectOption('15m');
  const risk=q('#setup [data-section="risk"]');
  assert.equal(await q('#riskPct').isVisible(),false,'advanced risk inputs start collapsed');
  await risk.getByText('Risk & execution costs',{exact:true}).click();
  await q('#riskPct').fill('0.5');
  release();release=null;
  await portfolio();
  await q('#pfMsg').filter({hasText:'Market report complete.'}).waitFor();
  assert.equal(await q('#pfOut tbody tr').count(),5);
  assert.match(await q('#pfSetup').innerText(),/1h.*Current selection differs/);
  assert.deepEqual(calls.filter(Array.isArray).slice(0,4).map(x=>x[1]),['1h','1h','1h','1h']);
  const receipt=async()=>{const waiting=page.waitForEvent('download');await q('#pfReceipt').click();return JSON.parse(fs.readFileSync(await (await waiting).path(),'utf8'));};
  const complete=await receipt();assert.equal(complete.completed,4);assert.equal(complete.timeframe,'1h');assert.equal(complete.settings.riskPct,1);
  assert.equal(complete.combined.sharedMarginSimulated,false);
  failXag=true;await q('#pfRun').click();await q('#pfMsg').filter({hasText:'with missing results'}).waitFor();
  assert.equal(await q('#pfOut tbody tr').count(),4);
  assert.equal(await q('#pfOut').getByText('All, as one book',{exact:true}).count(),0);
  const partial=await receipt();assert.equal(partial.completed,3);assert.equal(partial.combined,null);assert.equal(partial.timeframe,'15m');assert.equal(partial.settings.riskPct,0.5);
  assert.equal(partial.marketsReport.find(x=>x.market==='xag').status,'failed');
  holdNext=true;const before=pulls;await q('#pfRun').click();
  for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(typeof release,'function');await q('#pfCancel').click();release();release=null;
  await q('#pfMsg').filter({hasText:'Previous report unchanged'}).waitFor();
  assert.equal(pulls,before+1);assert.deepEqual(await receipt(),partial);
  assert.deepEqual(errors,[]);assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)));
  console.log('Desktop: immutable multi-market setup, all results, partial withholding, local receipt and cancellation passed.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

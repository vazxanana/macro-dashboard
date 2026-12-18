'use strict';
// Exercise the built /tester with synthetic candles and an account fixture; no service or provider traffic.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
  for(const width of [1366,390]){
   const page=await browser.newPage({viewport:{width,height:860},serviceWorkers:'block'});
   page.setDefaultTimeout(9000);
   let owner='owner',candles=0,shift=0,nonFixture=0;const apiActions=[],reviews=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    if(u.hostname!=='test-baseline.fixture.invalid'){nonFixture++;return r.abort();}
    if(path==='/api/me')return r.fulfill({json:{account:{u:owner}}});
    if(path==='/api/tester'){
     const a=JSON.parse(r.request().postData()||'{}');
     apiActions.push(a.action);if(a.action==='aiRunReview'){reviews.push(a.evidence);return r.fulfill({json:{checks:['execution','independent-repeat']}});}
     return r.fulfill({json:{strategies:[],chats:[],files:[]}});
    }
    if(path==='/md/bars'){
     candles++;
     const {tf}=Object.fromEntries(u.searchParams),sec={ '1m':60,'5m':300,'15m':900,'1h':3600 }[tf]||3600;
     const bars=Array.from({length:5000},(_,i)=>{const c=100+Math.sin(i/12)*8;return {time:1609459200+i*sec,open:c-.1,close:c,high:c+.2+shift,low:c-.2};});
     return r.fulfill({json:{bars}});
    }
    if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html; charset=utf-8'});
    if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
    return r.fulfill({status:204});
   });
   const q=s=>page.locator(s), workflow=q('.run-workflow'),results=workflow.getByRole('button',{name:width>960?'Diagnostics':'Results',exact:true}),
     panel=q('#researchBaseline'),note=q('#baselineNote'),save=q('#baselineSave');
   const url='https://test-baseline.fixture.invalid/tester';
   await page.goto(url);await results.click();await panel.waitFor();
   await note.filter({hasText:'Run a built-in strategy'}).waitFor();
   assert.equal(await save.isDisabled(),true);
   async function run(n){
    await q('#workflowRun').click();
    await page.waitForFunction(count=>document.querySelectorAll('#runList button.rn').length===count,n);
    await results.click();
    await q('#baselineMetrics').waitFor();
   }
   await run(1);const before=candles;
   const review=q('#aiRunReview'),send=q('#aiRunReviewSend');
   await review.locator('summary').click();
   await q('#aiRunReviewEvidence').filter({hasText:'Rated trades'}).waitFor();
   assert.equal(reviews.length,0,'opening the panel sends nothing');
   await send.click();
   await q('#aiRunReviewChecks li').first().waitFor();
   assert.deepEqual(Object.keys(reviews[0]).sort(),['averageR','candles','drawdownR','engine','holdout','holdoutR','rated','trainingR','unrated']);
   await review.locator('summary').click();
   await save.click();await q('#baselineState').filter({hasText:'Baseline pinned'}).waitFor();
   assert.equal(candles,before,'pinning does not fetch candles');
   assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'comparison fits without horizontal scrolling');
   await page.reload();await results.click();
   await note.filter({hasText:'Your baseline is ready'}).waitFor();
   await run(1);await note.filter({hasText:'Same simulator, candle inputs'}).waitFor();
   const tradeRow=q('#baselineMetrics tbody tr').filter({hasText:'Simulated trades'});
   assert.equal(await tradeRow.locator('td').last().innerText(),'0');
   await q('#stopK').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}));});
   await note.filter({hasText:'Setup changed'}).waitFor();
   assert.equal(await save.isDisabled(),true);
   assert.equal(await send.isDisabled(),true,'a stale run cannot be sent');
   await run(2);
   await note.filter({hasText:'Strategy settings changed: ATR stop'}).waitFor();
   await q('#riskPct').evaluate(el=>{el.value='0.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
   await run(3);
   await note.filter({hasText:'Risk per trade differs'}).waitFor();
   assert.equal(await tradeRow.locator('td').last().innerText(),'—');
   shift=.01;
   await run(4);await note.filter({hasText:'Exact candle inputs differ'}).waitFor();
   owner='fred';await page.reload();await results.click();
   await note.filter({hasText:'Run a built-in strategy to pin a baseline'}).waitFor();
   assert.equal(await q('#baselineClear').isDisabled(),true);
   owner='owner';await page.reload();await results.click();
   await note.filter({hasText:'Your baseline is ready'}).waitFor();
   page.once('dialog',d=>d.accept());await q('#baselineClear').click();
   await q('#baselineState').filter({hasText:'Baseline removed'}).waitFor();
   assert.deepEqual(errors,[]);assert.ok(!apiActions.some(a=>['hyperionPlan','aiCode'].includes(a)));
   // The page can attempt ordinary preexisting chart/navigation integrations; the fixture aborts any foreign hostname.
   console.log(width+'px: persisted, account-scoped pin; stale pause; same-input delta; risk and candle mismatch guards; clear (external attempts blocked '+nonFixture+')');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

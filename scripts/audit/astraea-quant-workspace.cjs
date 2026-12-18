'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=process.cwd();
const html=fs.readFileSync('out/tester.html','utf8');
const host='astraea-layout.fixture.invalid';
const candles=Array.from({length:320},(_,i)=>{const n=110+Math.sin(i/9)*3+i*.008;return {time:1704067200+3600*i,open:n-.15,high:n+.6,low:n-.6,close:n,volume:300+i};});
(async()=>{
 const {scriptPolicy}=await import(pathToFileURL(path.join(root,'cloudflare/build-page-scripts.mjs')));
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try {
  for(const [width,height] of [[1280,800],[1440,900],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'}), errors=[], calls=[];
   page.setDefaultTimeout(12000);
   page.on('pageerror',err=>errors.push(err.message));
   await page.route('**/*',route=>{
    const u=new URL(route.request().url()),p=u.pathname;
    if(u.hostname!==host)return route.abort();
    if(p==='/tester')return route.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
    if(p==='/api/me')return route.fulfill({json:{account:{u:'owner'}}});
    if(p==='/api/tester'){
     const a=JSON.parse(route.request().postData()||'{}');
     calls.push(a.action);return route.fulfill({json:{strategies:[],chats:[],files:[]}});
    }
    if(p==='/md/bars')return route.fulfill({json:{bars:candles}});
    if(/^\/assets\/[\w.-]+$/.test(p)&&fs.existsSync('out'+p))return route.fulfill({path:'out'+p});
    return route.fulfill({status:204});
   });
   const q=s=>page.locator(s);
   const one=async(s)=>assert.equal(await q(s).count(),1,`single ${s} at ${width}px`);
   const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`no horizontal page overflow at ${width}px`);
   await page.goto('https://'+host+'/tester');
   await q('#run').waitFor();
   for(const s of ['#mkt','#tf','#n','#run','#setup','#studio','#out','#tab-tools'])await one(s);
   await noOverflow();
   const reorg=true;
   const activate=(mode)=>q('#sub-test [data-sub="'+mode+'"]').click();
   const inMode=(mode)=>q('#athosGrid[data-desk-mode="'+mode+'"]').waitFor();
   if(reorg){
    await inMode('chart');
    assert.equal(await q('#kpis').isHidden(),true,'no blank KPI band in Chart');
    assert.equal(await q('#desktopDiagnostics').isHidden(),true);
    assert.ok((await q('#studio').boundingBox()).y<height*.42,'chart visible before fold');
    assert.ok((await q('#setup').boundingBox()).x>(await q('#studio').boundingBox()).x,'market replay and setup occupy separate columns');
    for(const s of ['exits','risk'])assert.equal(await q('#setup details[data-section="'+s+'"]').getAttribute('open'),null);
    if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-chart-${width}.png`)});
   }
   const primary=q('#workflowRun').or(q('#terminalRun')).filter({visible:true}).first();
   assert.ok(await primary.isVisible(),'top-level backtest action exists');
   await q('#mkt').focus();
   await page.keyboard.press('Tab');
   assert.equal(await q('#tf').evaluate(e=>e===document.activeElement),true,'setup tab order follows market with timeframe');
   await primary.click();
   await q('#out .verdict').waitFor({state:'attached'});
   await q('#trades').waitFor({state:'attached'});assert.match(await q('#trades').textContent(),/trades/i);
   await noOverflow();
   if(reorg){
    await inMode('results');
    assert.equal(await q('#out').isVisible(),true);
    assert.equal(await q('#studio').isHidden(),true);
    assert.equal(await q('#trades').isHidden(),true,'Results must not show full Trades list');
    await activate('trades');await inMode('trades');
    assert.equal(await q('#trades').isVisible(),true);
    await q('#executionRows [data-execution-key]').first().click();await q('#replay').waitFor();
    assert.equal(await q('#executionRows [aria-current="true"]').count(),1);
    await noOverflow();
    if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-trades-${width}.png`)});
    await activate('diagnostics');await inMode('diagnostics');
    assert.equal(await q('#desktopDiagnostics').isVisible(),true);
    await q('#deskOpenCoverage').click();
    await inMode('results');
    assert.equal(await q('#runEvidence').getAttribute('open'),'');
    assert.equal(await q('#runEvidence summary').evaluate(e=>e===document.activeElement),true);
    await activate('chart');await inMode('chart');
    assert.equal(await q('#studio').isVisible(),true);
   }
   await q('#tab-challenge').click();
   await q('#limits > summary').click();
   const challenge=q('.challenge-workspace');
   await challenge.waitFor();
   assert.ok(await q('#dailyCap').isVisible());
   assert.ok(await q('#limits .challenge-method').isVisible());
   if(width>=1280){
    const settings=await q('.challenge-config').boundingBox(), assessment=await q('.challenge-check').boundingBox();
    assert.ok(settings.x<assessment.x,'challenge configuration sits beside assessment');
   }
   await q('#dailyCap').fill('4.5');
   await q('#challenge').click();
   assert.match(await q('#challengeStatus').textContent(),/active days/);
   await noOverflow();
   if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-challenge-${width}.png`)});
   await q('#tab-saved').click();
   await q('#strategies').waitFor();
   await noOverflow();
   await q('#tab-tools').click();
   await q('#toolsGrid [data-open="pineLab"]').click();
   await q('#pineSource').fill('//@version=6\nstrategy("Desktop layout gate",initial_capital=25000)\nif bar_index==2\n    strategy.entry("E",strategy.long,qty=1)\nif bar_index==5\n    strategy.close("E")');
   await q('#pineRun').click();
   await q('#pineInfo').filter({hasText:'1 closed execution'}).waitFor();
   if(reorg){
    await q('#openPineRunResults').click();await inMode('results');
    assert.equal(await q('#out .verdict').isVisible(),true);
   }
   await q('#tab-tools').click();
   await q('#toolsGrid [data-open="pythonIndicator"]').click();
   await q('#pyIndSource').waitFor();
   await q('#pyIndSource').fill('def indicator(bars):\n    return {"series": []}');
   assert.equal(await q('#pyIndTrust').isChecked(),false,'editing Python does not imply trust');
   await noOverflow();
   assert.deepEqual(errors,[]);
   assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)),'no live AI or activity calls');
   await noOverflow();
   if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-pine-${width}.png`)});
   await page.close();
   console.log(`Astraea desktop ${width} × ${height}: control uniqueness, keyboard order, backtest, 1 Pine fill, no layout overflow or console errors passed.`);
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

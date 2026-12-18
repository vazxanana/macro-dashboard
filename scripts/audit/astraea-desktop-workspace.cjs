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

   const activate=(mode)=>q('#sub-test [data-sub="'+mode+'"]').click();
   const inMode=(mode)=>q('#athosGrid[data-desk-mode="'+mode+'"]').waitFor();
   {
    await inMode('chart');
    assert.equal(await q('#kpis').isHidden(),true,'no blank KPI band in Chart');
    assert.equal(await q('#desktopDiagnostics').isHidden(),true);
    assert.ok((await q('#studio').boundingBox()).y<height*.42,'chart visible before fold');
    assert.ok((await q('#setup').boundingBox()).x>(await q('#studio').boundingBox()).x,'market replay and setup occupy separate columns');
    for(const s of ['exits','risk'])assert.equal(await q('#setup details[data-section="'+s+'"]').getAttribute('open'),null);
    if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-chart-${width}.png`)});
   }
   assert.equal(await q('#whatif').isHidden(),true,'no blank What-if controls before a run');
   const order=()=>q('#sub-test button:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.sub||el.id));
   assert.deepEqual(await order(),['chart','results','trades','diagnostics','workflowRun']);
   await activate('trades');await inMode('trades');
   assert.equal(await q('#desktopTradesEmpty').isVisible(),true);
   await activate('chart');
   const primary=q('#workflowRun').or(q('#terminalRun')).filter({visible:true}).first();
   assert.ok(await primary.isVisible(),'top-level backtest action exists');
   await q('#mkt').focus();
   await page.keyboard.press('Tab');
   assert.equal(await q('#tf').evaluate(e=>e===document.activeElement),true,'setup tab order follows market with timeframe');
   await primary.click();
   await q('#out .verdict').waitFor({state:'attached'});
   await q('#trades').waitFor({state:'attached'});assert.match(await q('#trades').textContent(),/trades/i);
   await noOverflow();
   {
    await inMode('results');
    assert.equal(await q('#out').isVisible(),true);
    assert.equal(await q('#studio').isHidden(),true);
    assert.equal(await q('#trades').isHidden(),true,'Results must not show full Trades list');
    assert.deepEqual(await order(),['chart','results','trades','diagnostics','workflowRun']);
    await q('#out [data-go=trades]').focus();
    await page.keyboard.press('Enter');await inMode('trades');
    assert.equal(await q('#sub-test [data-sub=trades]').evaluate(el=>document.activeElement===el),true);

    assert.equal(await q('#trades').isVisible(),true);
    await q('#executionRows [data-execution-key]').first().click();await q('#replay').waitFor();
    assert.equal(await q('#executionRows [aria-current="true"]').count(),1);
    await noOverflow();
    if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-trades-${width}.png`)});
    await activate('diagnostics');await inMode('diagnostics');
    assert.equal(await q('#desktopDiagnostics').isVisible(),true);
    if(process.env.ASTRAEA_QA_SCREENSHOTS){await q('.astraea-pagehead').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,'astraea-diagnostics-'+width+'.png')});}
    await q('#deskOpenCoverage').click();
    await inMode('results');
    assert.equal(await q('#runEvidence').getAttribute('open'),'');
    assert.equal(await q('#runEvidence summary').evaluate(e=>e===document.activeElement),true);
    await activate('chart');await inMode('chart');
    assert.equal(await q('#studio').isVisible(),true);
    await q('#chartFocus').click();
    assert.equal(await q('#setup').isHidden(),true);
    await activate('results');await inMode('results');
    assert.equal(await q('#out').isVisible(),true);
    assert.equal(await q('#chartFocus').getAttribute('aria-pressed'),'false');
    await page.setViewportSize({width:390,height:860});
    await q('#runStudio').waitFor();
    assert.equal(await q('#sub-test [data-sub=diagnostics]').isHidden(),true);
    assert.equal(await q('#sub-test [data-sub=setup]').isVisible(),true);
    await page.setViewportSize({width,height});
    await q('#runStudio').waitFor({state:'hidden'});
    assert.deepEqual(await order(),['chart','results','trades','diagnostics','workflowRun']);
   }
   await activate('diagnostics');
   await q('#tab-tools').click();
   await q('#toolsGrid [data-open="pineLab"]').click();
   await page.setViewportSize({width:390,height:860});
   assert.equal(await q('#pineSource').isVisible(),true,'resizing never leaves the open source editor');
   await page.setViewportSize({width,height});
   await q('#pineSource').fill('//@version=6\nstrategy("Desktop layout gate",initial_capital=25000)\nif bar_index==2\n    strategy.entry("E",strategy.long,qty=1)\nif bar_index==5\n    strategy.close("E")');
   await q('#pineRun').click();
   await q('#pineInfo').filter({hasText:'1 closed execution'}).waitFor();
   {
    await q('#openPineRunResults').click();await inMode('results');
    assert.equal(await q('#out .verdict').isVisible(),true);
   }
   assert.deepEqual(errors,[]);
   assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)),'no live AI or activity calls');
   await noOverflow();
   if(process.env.ASTRAEA_QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.ASTRAEA_QA_SCREENSHOTS,`astraea-results-${width}.png`)});
   await page.close();
   console.log(`Astraea desktop ${width} × ${height}: control uniqueness, keyboard order, backtest, 1 Pine fill, no layout overflow or console errors passed.`);
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

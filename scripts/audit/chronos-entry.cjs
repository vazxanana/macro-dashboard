'use strict';
// Run the built ChronosTrade page with local synthetic candles: PORT=8766 node scripts/audit/chronos-entry.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:'+(process.env.PORT||8766);
(async()=>{
 const executable=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executable?{executablePath:executable}:{});
 try {
  for(const width of [1366,390]){
   const page=await browser.newPage({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await page.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
   await page.route(/\/api\/me(?:\?|$)/,r=>r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}}));
   await page.route(/\/api\/battle(?:-inbox)?(?:\?|$)/,r=>r.fulfill({json:{open:false,max:4}}));
   await page.route(/\/md\/bars\?/,async r=>{
    const params=new URL(r.request().url()).searchParams;
    assert.equal(params.get('sym'),'xau');
    assert.equal(params.get('tf'),'15m');
    const start=+params.get('from');
    await r.fulfill({json:{bars:Array.from({length:400},(_,i)=>({time:start+i*900,open:100,high:101,low:99,close:100,volume:10}))}});
   });
   await page.goto(origin+'/backtest.html',{waitUntil:'domcontentloaded'});
   const gold=page.getByRole('button',{name:/Load Gold replay/});
   await gold.waitFor();
   assert.match(await page.locator('#sess-sum').innerText(),/Start a replay/);
   const target=await gold.boundingBox();
   assert.ok(target.height>=44&&target.x>=0&&target.x+target.width<=width);
   assert.ok(await page.locator('#load').isVisible(),'custom setup remains accessible');
   await gold.click();
   await page.waitForFunction(()=>document.querySelector('#sess-body').hidden&&document.querySelector('.replay-state')?.textContent==='Replay loaded');
   assert.match(await page.locator('#sess-sum').innerText(),/gold|xau/i);
   assert.ok(await page.locator('.replay-state').isVisible());
   assert.match(await page.locator('.replay-share').innerText(),/% replayed/);
   console.log(width+'px: accessible preset loaded historical chart and showed folded replay state');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

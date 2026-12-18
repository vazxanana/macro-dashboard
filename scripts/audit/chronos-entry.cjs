'use strict';
// Run the built ChronosTrade page with local synthetic candles: PORT=8766 node scripts/audit/chronos-entry.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:'+(process.env.PORT||8766);
(async()=>{
 const executable=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executable?{executablePath:executable}:{});
 try {
  for(const width of [1366,360,390,430]){
   const page=await browser.newPage({viewport:{width,height:width<500?800:900},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});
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
   assert.match(await page.locator('#sess-sum').innerText(),/New session/);
   const target=await gold.boundingBox();
   assert.ok(target.height>=44&&target.x>=0&&target.x+target.width<=width);
   assert.ok(await page.locator('#load').isVisible(),'custom setup remains accessible');
   await gold.click();
   await page.waitForFunction(()=>document.querySelector('#sess-body').hidden&&document.querySelector('.replay-state')?.textContent==='Replay loaded');
   assert.match(await page.locator('#sess-sum').innerText(),/gold|xau/i);
   if(width<500){
    assert.match(await page.locator('.replay-compact').innerText(),/^\d+%$/);
    assert.match(await page.locator('.replay-compact').getAttribute('aria-label'),/^Replay loaded:/);
    assert.ok(await page.locator('#prog').isVisible());
    const geometry=await page.evaluate(()=>{
     const box=s=>document.querySelector(s).getBoundingClientRect();
     const on=s=>{const b=box(s);return b.height>0&&b.top>=0&&b.bottom<=innerHeight;};
     return {height:innerHeight,chart:box('#chart').height,session:box('#sess').height,
      firstScreen:['#chart','#play','#qt-buy','#qt-sell','#ps-last'].every(on),width:document.documentElement.scrollWidth};
    });
    assert.ok(geometry.firstScreen&&geometry.chart>=geometry.height*.55&&geometry.session<=64&&geometry.width<=width+1,JSON.stringify(geometry));
    await page.locator('#tb-more').tap();
    for(const id of ['laydd','splitdd','drawdd','snddd']){
     await page.locator('#'+id+' > summary').tap();
     await page.waitForFunction(id=>{const m=document.getElementById(id);return m.open&&m.querySelector('.ddp').style.transform!==undefined;},id);
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const panel=await page.locator('#'+id+' .ddp').evaluate(p=>{
      const r=p.getBoundingClientRect();
      return {visible:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,top:r.top,bottom:r.bottom,
       choices:[...p.querySelectorAll('button,input:not([type=checkbox])')].every(e=>{const b=e.getBoundingClientRect();return b.width===0||b.height>=44;})};
     });
     assert.ok(panel.visible&&panel.choices,id+' '+JSON.stringify(panel));
     await page.locator('#'+id+' > summary').tap();
    }
    await page.locator('#tb-more').tap();
   }else{
    assert.ok(await page.locator('.replay-state').isVisible());
    assert.match(await page.locator('.replay-share').innerText(),/% replayed/);
   }
   await page.locator('#step').click();
   await page.locator('#sess-toggle').click();
   await page.locator('#newsess').click();
   assert.match(await page.locator('#sess-sum').innerText(),/New session/);
   assert.ok(await page.locator('#ch-empty').isVisible(),'new session clears the active chart');
   assert.ok(await page.locator('#strip').isHidden(),'cleared session has no progress');
   await page.keyboard.press('ArrowLeft');
   assert.ok(await page.locator('#ch-empty').isVisible(),'undo does not resurrect the old replay');
   console.log(width+'px: Gold preset, replay state, reset and applicable mobile geometry passed');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

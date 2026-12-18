'use strict';
// Run next to a built local site: PORT=8766 node scripts/audit/chronos-review-queue.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:'+(process.env.PORT||8766);
(async()=>{
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:900},locale:'en-US',serviceWorkers:'block'});
  await p.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.route(/\/api\/me(?:\?|$)/,r=>r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}}));
  await p.route(/\/md\/bars\?/,r=>{
   const first=+new URL(r.request().url()).searchParams.get('from');
   return r.fulfill({json:{bars:Array.from({length:400},(_,i)=>({time:first+900*i,open:1990,high:1992,low:1989,close:1991,volume:100+i}))}});
  });
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/backtest.html');
  assert.ok(await p.locator('#review-queue').isHidden());
  await p.getByRole('button',{name:/Load Gold replay/}).click();
  await p.waitForFunction(()=>document.querySelector('#sess-body').hidden&&document.querySelector('.replay-state')?.textContent==='Replay loaded');
  for(const side of ['buy','sell']){
   await p.locator('#qt-'+side).click();
   await p.locator('#open [data-act="close"]').click();
   await p.locator('#step').click();
  }
  const next=p.locator('#review-next'), count=p.locator('#review-remaining');
  assert.match(await count.innerText(),/2 of 2/);
  await next.click();assert.match(await p.locator('#mist-context').innerText(),/Trade #1 · buy/);
  await p.locator('#mistd button[value="cancel"]').click();assert.match(await count.innerText(),/2 of 2/);
  await next.click();await p.locator('#mist-none').check();await p.locator('#mist-save').click();
  assert.match(await count.innerText(),/1 of 2/);
  await next.click();assert.match(await p.locator('#mist-context').innerText(),/Trade #2 · sell/);
  await p.locator('#mist-grid input[value="Too early"], #mist-grid input[value="Exited early"]').check();
  await p.locator('#mist-save').click();
  assert.match(await count.innerText(),/All 2 finished trades reviewed/);
  assert.ok(await next.isDisabled());
  await p.reload();
  await p.waitForFunction(()=>document.querySelector('#review-remaining').textContent.includes('All 2 finished trades reviewed'));
  assert.ok(await next.isDisabled());
  assert.deepEqual(errors,[]);
  console.log('ChronosTrade reviewed oldest first, Cancel did not advance, and both reviews survived local resume.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

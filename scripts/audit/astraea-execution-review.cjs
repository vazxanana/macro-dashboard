'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try {
  const page=await b.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}), errors=[], calls=[];
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.hostname!=='astraea-executions.fixture.invalid')return r.abort();
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html'});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');calls.push(a.action);return r.fulfill({json:{strategies:[],chats:[],files:[]}});
   }
   if(path==='/md/bars')return r.fulfill({json:{bars:Array.from({length:200},(_,i)=>({time:1609459200+i*3600,open:100+i*.1,high:101+i*.1,low:99+i*.1,close:100+i*.1}))}});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto('https://astraea-executions.fixture.invalid/tester');
  await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();await q('#pineSource').waitFor();
  await q('#pinePointValue').fill('2');
  await q('#pineSource').fill('//@version=6\nstrategy("Execution explorer",initial_capital=25000)\nif bar_index % 8 == 1\n    strategy.entry("E",strategy.long,qty=1)\nif bar_index % 8 == 5\n    strategy.entry("E",strategy.short,qty=1)\nif bar_index % 4 == 2\n    strategy.close("E")');
  await q('#pineRun').click();
  await q('#pineInfo').filter({hasText:/closed execution/}).waitFor();
  await q('#tab-test').click();await q('.run-workflow').getByRole('button',{name:'Results',exact:true}).click();
  await q('#runEvidence summary').click();
  // Evidence values are semantic; CSS may render the labels in all caps.
  const evidence=await q('#runEvidence dl > div').evaluateAll(rows=>Object.fromEntries(rows.map(row=>[
   row.querySelector('dt').textContent.trim(),row.querySelector('dd').textContent.trim()
  ])));
  assert.equal(evidence.Engine,'Pine · script first');
  assert.equal(evidence['Data source'],'Chart candle feed');
  assert.equal(evidence['Actual candle count'],'200');
  assert.equal(evidence['First candle (UTC)'],'2021-01-01T00:00:00.000Z');
  assert.equal(evidence['Requested history'],'1000 candles · shorter window used');
  assert.equal(evidence['Interval gaps'],'No gaps between consecutive candle timestamps.');
  assert.match(evidence['Run duration'],/^[0-9]+\.[0-9]{2} s$/);
  await q('#out [data-go="trades"]').click();
  assert.match(await q('#tfCount').innerText(),/50 of 50/);
  assert.equal(await q('#executionRows button').count(),35);
  await q('#executionNext').click();assert.equal(await q('#executionRows button').count(),15);assert.match(await q('#executionPageLabel').innerText(),/Page 2 of 2/);
  await q('#executionPrevious').click();await q('#executionRows button').first().click();
  assert.match(await q('#replay').innerText(),/No R rating/);
  assert.match(await q('#replay').innerText(),/Position units\s+1/);
  assert.doesNotMatch(await q('#replay').innerText(),/native candle engine assumes stop first/);
  assert.equal(await q('#candles [data-entry-candle]').count(),1);
  await q('#exitBar').click();assert.equal(await q('#candles [data-exit-candle]').count(),1);
  const old=await q('#replay .trade-replay-head .meta').innerText();
  await q('#nextExecution').click();assert.notEqual(await q('#replay .trade-replay-head .meta').innerText(),old);
  await q('#previousExecution').click();assert.equal(await q('#replay .trade-replay-head .meta').innerText(),old);
  await q('#closeExecution').click();assert.equal(await q('#replay').isHidden(),true);
  assert.equal(await q('#executionRows button').first().evaluate(e=>e===document.activeElement),true);
  await q('#executionSide').selectOption('sell');
  await q('#executionOutcome').selectOption('unrated');
  await q('#executionReason').selectOption('script');
  await q('#executionSort').selectOption('oldest');
  assert.match(await q('#tfCount').innerText(),/25 of 50/);
  const file=page.waitForEvent('download');await q('#executionExport').click();
  const csv=fs.readFileSync(await (await file).path(),'utf8').trim().split(/\r?\n/);
  assert.equal(csv.length,26);assert.match(csv[1],/sell,2021-01-01T06:00:00/);
  assert.ok(csv.slice(1).every(row=>row.includes(',sell,')&&row.endsWith(',"script"')));
  await q('#executionOutcome').selectOption('loss');
  assert.match(await q('#tfCount').innerText(),/No executions match/);assert.equal(await q('#executionExport').isDisabled(),true);
  await q('#executionReset').click();assert.match(await q('#tfCount').innerText(),/50 of 50/);
  assert.deepEqual(errors,[]);assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)));
  console.log('Astraea: 50 closed fills, paging, combined filters, ordered CSV, stopless chart replay and provenance verified.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

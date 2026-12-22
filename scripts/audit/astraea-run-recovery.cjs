'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
let pause='',olderPages=0,resume=function(){};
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
   if(path==='/md/bars'){
    if(u.searchParams.has('from'))olderPages++;
    if(pause==='any'||(pause==='older'&&u.searchParams.get('sym')==='eurusd'&&u.searchParams.has('from')))await new Promise(r=>{resume=r;});
    return r.fulfill({json:{bars:Array.from({length:200},(_,i)=>({time:1609459200+i*3600,open:100+i*.1,high:101+i*.1,low:99+i*.1,close:100+i*.1}))}}).catch(()=>{});
   }
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto('https://astraea-executions.fixture.invalid/tester');
  const native=async()=>{await q('#tab-test').click();await q('#contextSetup').click();await q('#executionEngine').selectOption('native');};
  const results=async()=>{await q('#tab-test').click();await q('.run-workflow').getByRole('button',{name:'Results',exact:true}).click();};
  const editor=async()=>{await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();await q('#pineSource').waitFor();};
  const runReady=()=>page.waitForFunction(()=>!document.querySelector('#run').disabled);
  await native();await q('#run').click();await runReady();await q('#out .verdict').waitFor({state:'attached'});
  assert.equal(olderPages,1,'an unchanged older candle page is not requested repeatedly');
  const original=await q('#out .verdict').textContent();
  pause='any';let requested=page.waitForRequest(r=>r.url().includes('/md/bars'));
  await q('#run').click();await requested;await q('#cancelPythonRun').click();await runReady();
  assert.match(await q('#runCancelStatus').innerText(),/Test cancelled.*unchanged/);
  assert.equal(await q('#out .verdict').textContent(),original);
  resume();pause='';
  await editor();
  const pine='//@version=6\nstrategy("Recovery fixture",initial_capital=25000)\nif bar_index==2\n    strategy.entry("E",strategy.long,qty=1)\nif bar_index==5\n    strategy.close("E")';
  await q('#pineSource').fill(pine);await q('#pineRun').click();await q('#pineInfo').filter({hasText:'1 closed execution'}).waitFor();
  // a daily request on an FX pair loads hourly candles, cut at the New York close
  pause='older';requested=page.waitForRequest(r=>r.url().includes('/md/bars')&&r.url().includes('sym=eurusd')&&r.url().includes('tf=1h')&&r.url().includes('&from='));
  await q('#pineSource').fill(pine+'\nhigher = request.security("EURUSD", "D", close)\nplot(higher)');
  await q('#pineRun').click();await requested;await q('#pineCancelRun').click();await q('#pineInfo').filter({hasText:'Pine test cancelled.'}).waitFor();await runReady();
  resume();pause='';
  await results();assert.match(await q('#out').textContent(),/R-rated trades \(0\)/);
  await native();
  await q('#rule').selectOption('py');
  await page.evaluate(()=>{window.CPPY.run=async (_code,bars)=>bars.map((_,i)=>i===8?1:0);});
  await q('#pyTrust').check();await q('#run').click();await runReady();await q('#out .verdict').waitFor({state:'attached'});
  assert.equal(await q('#staleBar').isHidden(),true);
  const pythonPrior=await q('#out .verdict').textContent();
  await page.evaluate(()=>{window.CPPY.run=(_code,_bars,_mode,signal)=>new Promise((_,reject)=>{
    window.syntheticPythonStarted=true;
    signal.addEventListener('abort',()=>reject(Error('Fixture Python cancelled')),{once:true});
  });});
  await q('#run').click();await page.waitForFunction(()=>window.syntheticPythonStarted===true);
  await q('#cancelPythonRun').click();await runReady();
  assert.match(await q('#runCancelStatus').innerText(),/Test cancelled.*unchanged/);
  assert.equal(await q('#out .verdict').textContent(),pythonPrior);

  await q('#pycode').fill('def signals(bars):\n    return [0 for b in bars]');
  await q('#staleBar').waitFor();const before=await q('#out .verdict').textContent();
  await q('#run').click();await q('#runErr').waitFor();assert.match(await q('#runErr').innerText(),/check the trust box/);
  assert.equal(await q('#out .verdict').textContent(),before,'trust validation preserves the last completed result');
  assert.doesNotMatch(await q('#sbSeries').textContent(),/Pine/);
  await q('#sub-test [data-sub=diagnostics]').click();
  await q('#runList button').nth(1).click();
  assert.match(await q('#sbSeries').textContent(),/Script-first Pine/);
  await q('#sub-test [data-sub=diagnostics]').click();
  await q('#runList button').last().click();
  assert.match(await q('#sbSeries').textContent(),/Gold|xau/);assert.doesNotMatch(await q('#sbSeries').textContent(),/Pine/);
  assert.deepEqual(errors,[]);assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)));
  console.log('Astraea: no-progress history stop, native/Pine cancellation, Python source staleness and result preservation passed.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

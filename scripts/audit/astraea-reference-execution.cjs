'use strict';
// Built-page desktop audit with synthetic account/market. No broker or provider calls.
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
   if(u.hostname!=='astraea-ref.fixture.invalid')return r.abort();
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
  await page.goto('https://astraea-ref.fixture.invalid/tester');
  async function editor(){await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();await q('#pineSource').waitFor();}
  async function run(source,expect){
   await q('#pineSource').fill(source);await q('#pineRun').click();
   await q('#pineInfo').filter({hasText:expect}).waitFor();
  }
  async function result(){await q('#tab-test').click();await q('.run-workflow').getByRole('button',{name:'Results',exact:true}).click();}
  await editor();
  const trade='//@version=6\nstrategy("Desktop audit",initial_capital=1000)\nstrategy.risk.allow_entry_in(strategy.direction.long)\nif bar_index==2\n    strategy.entry("E",strategy.long,qty=1)';
  await run(trade+'\nif bar_index==5\n    strategy.close("E")',/1 closed execution · 0 R-rated/);
  await result();
  await q('#sub-test [data-sub=trades]').click();
  assert.match(await q('#out').innerText(),/R-rated trades \(0\)/);
  await result();
  const event=page.waitForEvent('download');await q('#dlAllPineFills').click();
  const f=await event, csv=fs.readFileSync(await f.path(),'utf8');
  assert.match(csv,/entry_utc,exit_utc,side,quantity,entry_price,exit_price,net_r\n[^\n]*buy,1,100.3,100.6,\n/);
  await editor();await q('#pinePointValue').fill('2');await q('#pineTickSize').fill('0.25');
  const withCosts=trade.replace('initial_capital=1000','initial_capital=25000, commission_type=strategy.commission.cash_per_contract, commission_value=1, slippage=2')+'\nif bar_index==5\n    strategy.close("E")';
  await run(withCosts,/1 closed execution · 0 R-rated/);
  await result();
  assert.match(await q('#out').innerText(),/Script first: commission 1 per contract per order side · slippage 2 ticks on eligible fills/);
  await q('#sub-test [data-sub=trades]').click();
  const cEvent=page.waitForEvent('download');await q('#dlCsv').click();
  const report=fs.readFileSync(await (await cEvent).path(),'utf8');
  assert.match(report,/startBal,25000\nendEquity,24996.6\n/);
  assert.match(report,/1\.0000,,-3\.40,24996\.60,/);
  await result();
  const hEvent=page.waitForEvent('download');await q('#dlRep').click();
  const h=fs.readFileSync(await (await hEvent).path(),'utf8');
  assert.match(h,/Account from 25000 to 24997/);
  assert.match(h,/R and win statistics cover 0 of 1 closed fills/);
  const rEvent=page.waitForEvent('download');await q('#dlReplay').click();
  const exported=await rEvent,replayHtml=fs.readFileSync(await exported.path(),'utf8');
  assert.match(exported.suggestedFilename(),/replay.*\.html$/);
  assert.match(replayHtml,/class="entry".*class="exit"/s);
  assert.doesNotMatch(replayHtml,/Desktop audit|25000|api\/tester|<script/);
  const old=await b.newPage({serviceWorkers:'block'}), unexpected=[];
  await old.route('**/*',route=>{unexpected.push(route.request().url());return route.abort();});
  await old.setContent(replayHtml);
  await old.getByRole('img').first().waitFor();
  assert.deepEqual(unexpected,[]);
  await old.close();

  await editor();await q('#pineReferenceRules').selectOption('reference');
  await q('#pinePointValue').fill('1');await q('#pineQuantityStep').fill('1');
  await run(trade,/0 closed executions · 0 R-rated · 1 open lot/);
  await result();
  assert.match(await q('#pineTerminalLedger').innerText(),/Unrealized P\/L 19.60.*Marked equity 1019.60/s);
  await editor();await run(trade.replace('initial_capital=1000','initial_capital=100').replace('qty=1','qty=3'),/0 closed executions · 0 R-rated · 0 open lots/);
  await result();assert.match(await q('#pineTerminalLedger').innerText(),/Net position 0/);
  assert.deepEqual(errors,[]);assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)));
  if(process.env.STUDIO_SCREENSHOT)await q('#runStudio').screenshot({path:process.env.STUDIO_SCREENSHOT,animations:'disabled'});
  console.log('Desktop: direction allowed from Astraea, one unrated fill exported, terminal open lot and versioned margin tested.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

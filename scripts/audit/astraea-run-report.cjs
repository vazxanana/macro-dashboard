'use strict';
// Browser entry-point audit: synthetic candles, in-memory private chat, no configured provider.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const root=process.env.TEST_BUILT==='1'?'out/':'';
const html=fs.readFileSync(root+'tester.html','utf8');
const savedSource='//@version=6\nstrategy("PRIVATE_SAVED_SOURCE")\nif bar_index == 0\n    strategy.entry("L", strategy.long, qty=2)\nif bar_index == 2\n    strategy.close("L")';
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const p=await b.newPage({viewport:{width,height:860},serviceWorkers:'block'});p.setDefaultTimeout(12000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));let planCalls=0,rev=0,chatWrites=[],requests=[],candleCalls=0,releaseCandles=null,holdCandles=false,failNextCandles=false,denyChatWrites=true,deniedChatRequests=0;
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;requests.push(r.request().url()+' '+(r.request().postData()||''));
   if(u.hostname!=='tester.fixture.invalid')return r.abort();
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');
    if(a.action==='hyperionPlan'||a.action==='aiCode')planCalls++;
    if(a.action==='pineList')return r.fulfill({json:{scripts:[{id:'owner-library-record',name:'Fixture saved script',revision:2}]}});
    if(a.action==='pineHistory'){
     assert.equal(a.id,'owner-library-record');
     return r.fulfill({json:{revisions:[{revision:2,at:1700006400000,name:'Fixture saved script',spec:{source:savedSource}},{revision:1,at:1699996400000,name:'Fixture saved script',spec:{source:savedSource}}]}});
    }
    if(a.action==='companionList')return denyChatWrites?r.fulfill({status:503,json:{error:'Fixture vault unavailable'}}):r.fulfill({json:{chats:[],files:[]}});
    if(denyChatWrites&&['companionChatNew','companionChatAppend'].includes(a.action)){deniedChatRequests++;return r.fulfill({status:503,json:{error:'Fixture chat storage unavailable'}});}
    if(a.action==='companionChatNew')return r.fulfill({json:{chat:{id:'fixture',title:'Fixture',revision:rev,messages:[]}}});
    if(a.action==='companionChatAppend'){chatWrites.push(...a.messages);return r.fulfill({json:{chat:{id:'fixture',title:'Fixture',revision:++rev,messages:a.messages}}});}
    return r.fulfill({json:{strategies:[],pine:[],actions:[],revision:0,history:[]}});
   }
   if(path==='/md/bars'){
    candleCalls++;
    if(failNextCandles){failNextCandles=false;return r.fulfill({status:503,json:{error:'Fixture candles unavailable'}});}
    if(holdCandles){holdCandles=false;await new Promise(resolve=>{releaseCandles=resolve;});}
    const {tf}=Object.fromEntries(u.searchParams),sec={ '1m':60,'5m':300,'15m':900,'1h':3600 }[tf]||3600;
    const bars=Array.from({length:5000},(_,i)=>{const c=100+Math.sin(i/12)*8;return {time:1609459200+i*sec,open:c-.1,close:c,high:c+.2,low:c-.2};});
    return r.fulfill({json:{bars}});
   }
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html; charset=utf-8'});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync(root+'.'+path))return r.fulfill({path:root+'.'+path});
   return r.fulfill({status:204});
  });
  const q=(s)=>p.locator(s);
  await p.goto('https://tester.fixture.invalid/tester');
  await q('#hyperionPet').click();
  await q("#hyperionShortcuts").click();
  async function ask(prompt,expected){
   await q('#hyperionPrompt').fill(prompt);
   await q('#hyperionForm button[type=submit]').click();
   await q('#hyperionTranscript [data-role=assistant]').filter({hasText:expected}).last().waitFor();
  }
  const source='//@version=6\nstrategy("PRIVATE_FIXTURE_SOURCE")\nstrategy.entry("L", strategy.long, qty=2)';
  await q('#pineSource').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},source);
  await q('[data-prompt="Review Pine locally"]').click();
  await q('#hyperionTranscript [data-role=assistant]').filter({hasText:/Entry calls: 1.*Position sizing controls: 1/s}).last().waitFor();
  assert.equal(await q('#pineSource').inputValue(),source);
  assert.equal(await q('#runList button.rn').count(),0);
  assert.doesNotMatch(await q('#hyperionTranscript').innerText(),/PRIVATE_FIXTURE_SOURCE/);
  await ask('status','No task has been started in this session.');
  await ask('What is my setup?',/Astraea.*Setup panel.*Risk/);
  await ask('Show the latest Astraea backtest','No completed historical backtest');
  await ask('Show Astraea data coverage','No inspectable candle inputs');
  await q('#petDiagnoseRun').click();
  await q('#hyperionTranscript [data-role=assistant]').filter({hasText:/No completed Astraea backtest.*Nothing was started/}).last().waitFor();
  assert.equal(deniedChatRequests,0,'explicit local review, status, setup and completed-run reads do not need chat storage');denyChatWrites=false;
  await ask('Show the latest Astraea backtest','No completed historical backtest');
  await q('#hyperionClose').click();
  const workflow=q('.run-workflow'),workflowRun=q('#workflowRun'),workflowStatus=q('#workflowStatus');
  assert.match(await workflowStatus.innerText(),/No results yet/);
  const studio=q('#runStudio');
  assert.match(await studio.innerText(),/Run Studio/);
  assert.equal(await studio.getAttribute('data-phase'),'empty');
  assert.equal(await q('#studioOpenTrades').isDisabled(),true);
  assert.equal(await q('#studioTrades').innerText(),'—');
  const studioFit=await studio.evaluate(el=>({fits:el.scrollWidth<=el.clientWidth+1,cols:getComputedStyle(el).gridTemplateColumns.split(' ').length}));
  if(width===390)assert.deepEqual(studioFit,{fits:true,cols:1});
  else assert.equal(await studio.isVisible(),false,'desktop evidence belongs in Diagnostics');
  assert.ok(await workflow.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'workflow fits without horizontal scrolling');
  assert.ok((await workflowRun.boundingBox()).height>=(width===390?44:40),'run button has a comfortable target');
  async function run(expectedCount){
   await workflowRun.click();
   await p.waitForFunction(count=>document.querySelectorAll('#runList button.rn').length===count,expectedCount);
  }
  holdCandles=true;
  const firstRun=run(1);
  await workflowStatus.filter({hasText:'Backtest running'}).waitFor();
  assert.equal(await studio.getAttribute('data-phase'),'running');
  assert.equal(await workflowRun.isDisabled(),true);
  assert.equal(await workflowRun.getAttribute('aria-busy'),'true');
  for(let i=0;i<100&&!releaseCandles;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(typeof releaseCandles,'function');releaseCandles();releaseCandles=null;
  await firstRun;
  await workflowStatus.filter({hasText:'Results ready to review'}).waitFor();
  assert.equal(await studio.getAttribute('data-phase'),'complete');
  assert.match(await q('#studioWindow').innerText(),/Built-in rule.*candles.*UTC/);
  assert.match(await q('#studioTrades').innerText(),/^\d+$/);
  assert.match(await q('#studioHoldout').innerText(),/^\d+$/);
  const reviewCalls=candleCalls;
  if(width!==390)await q('#sub-test [data-sub=diagnostics]').click();
  await q('#studioDiagnose').click();
  assert.match(await q('#studioCheck').innerText(),/Astraea backtest check/);
  await q('#studioDiagnose').click();
  await q('#studioOpenTrades').click();
  assert.equal(await q('#out [data-go="trades"]').getAttribute('aria-pressed'),'true');
  if(width!==390)await q('#sub-test [data-sub=diagnostics]').click();
  await q('#studioOpenBaseline').click();
  assert.equal(await q('#researchBaseline').isVisible(),true);
  assert.equal(candleCalls,reviewCalls);
  const results=workflow.getByRole('button',{name:'Results',exact:true});
  await results.click();
  assert.equal(await results.getAttribute('aria-pressed'),'true');
  assert.equal(await q('#out').isVisible(),true);
  await run(2);
  await q('#hyperionPet').click();
  const priorCandleCalls=candleCalls;
  await ask('Show Astraea data coverage',/Latest Astraea backtest data:.*input candles.*0 interval gaps.*No new data was fetched/);
  await q('#petDiagnoseRun').click();
  await q('#hyperionTranscript [data-role=assistant]').filter({hasText:/Astraea backtest check.*Next:.*Nothing was run or changed/s}).last().waitFor();
  assert.equal(candleCalls,priorCandleCalls);
  await ask('Show the latest Astraea backtest',/Latest completed historical backtest:.*Built-in rule/);
  await ask('Compare the last two Astraea backtests',/Same candles and cost, risk, account and holdout assumptions.*Latest minus previous:/);
  await q('#hyperionClose').click();
  // Select an older result without starting a new test, then read the chronological latest.
  await q('#runList button.rn').nth(1).evaluate(el=>el.click());
  await q('#hyperionPet').click();
  await ask('Show the latest Astraea backtest',/currently open in Astraea is not this latest run/);
  await q('#hyperionClose').click();
  failNextCandles=true;
  await workflowRun.click();
  await workflowStatus.filter({hasText:'Run failed · previous result kept'}).waitFor();
  assert.equal(await studio.getAttribute('data-phase'),'failed');
  assert.match(await q('#studioTrades').innerText(),/^\d+$/);
  assert.equal(await q('#runList button.rn').count(),2);
  await q('#riskPct').evaluate(el=>{el.value='0.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await q('#staleBar').isVisible(),true);
  await q('#hyperionPet').click();
  await ask('Show the latest Astraea backtest',/Current settings or Pine source differ from that run/);
  await q('#hyperionClose').click();
  await q('#tab-tools').click();
  await q('#toolsGrid [data-open="pineHistory"]').click();
  await q('#pineScripts').selectOption('owner-library-record');
  await q('#pineOpen').waitFor();
  await q('#pineOpen').click();
  assert.equal(await q('#pineSource').inputValue(),savedSource);
  await q('#hyperionPet').click();
  const reviewSaved=()=>ask('Review Pine locally','Opened saved revision: Fixture saved script v2');
  await reviewSaved();
  const countBefore=candleCalls;
  let dialogCount=0,dialogText='';
  p.once('dialog',async dialog=>{dialogCount++;dialogText=dialog.message();await dialog.dismiss();});
  await q('#petRunReviewedPine').click();
  assert.equal(dialogCount,1);
  assert.match(dialogText,/Fixture saved script.*v2.*historical candles.*No AI, source upload or live orders/);
  assert.equal(candleCalls,countBefore);

  await q('#hyperionClose').click();
  await q('#pineVersions').selectOption('1');
  await q('#pineOpen').click();
  assert.equal(await q('#pineSource').inputValue(),savedSource); // same text, different revision
  await q('#hyperionPet').click();
  await q('#petRunReviewedPine').click();
  assert.match(await q('#hyperionStatus').innerText(),/saved version or setup changed/);
  assert.equal(candleCalls,countBefore);
  await ask('Review Pine locally','Opened saved revision: Fixture saved script v1');
  await q('#riskPct').evaluate(el=>{el.value='0.75';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await q('#petRunReviewedPine').click();
  assert.match(await q('#hyperionStatus').innerText(),/saved version or setup changed/);
  assert.equal(candleCalls,countBefore);

  // The result is a one-shot, local report from the existing tester, not chat output from AI.
  await ask('Review Pine locally','Opened saved revision: Fixture saved script v1');
  p.once('dialog',dialog=>dialog.accept());
  await q('#petRunReviewedPine').click();
  await q('#hyperionTranscript [data-role=assistant]').filter({hasText:/Reviewed Pine historical test completed:.*1 simulated trades/}).waitFor();
  assert.equal(await q('#pineSource').inputValue(),savedSource);
  assert.equal(await q('#runList button.rn').count(),3);
  assert.equal(await q('#petRunReviewedPine').isVisible(),false);

  // If cancelled while candles are pending, the engine must not publish stale results.
  await ask('Review Pine locally','Opened saved revision: Fixture saved script v1');
  holdCandles=true;
  p.once('dialog',dialog=>dialog.accept());
  await q('#petRunReviewedPine').click();
  await q('button').filter({hasText:'Cancel remaining actions'}).click();
  for(let i=0;i<100&&!releaseCandles;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(typeof releaseCandles,'function');
  releaseCandles();
  await q('#hyperionTranscript [data-role=error]').filter({hasText:'Reviewed test cancelled'}).waitFor();
  assert.equal(await q('#runList button.rn').count(),3);

  assert.equal(planCalls,0);
  assert.doesNotMatch(requests.join('\n'),/PRIVATE_SAVED_SOURCE|strategy\.entry|action.*(?:pineSave|hyperionPlan|aiCode)/);
  assert.doesNotMatch(JSON.stringify(chatWrites),/Review Pine locally|Opened saved revision|historical test completed|Reviewed test cancelled/);
  assert.doesNotMatch(JSON.stringify(chatWrites),/PRIVATE_FIXTURE_SOURCE|Position sizing controls/);
  assert.deepEqual(errors,[]);
  console.log('PASS Astraea companion saved-version review, confirmed historical execution, cancellation and comparisons at '+width+'px');
  await p.close();
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';
// Actual built X Charts, synthetic candles and session, fake planner only.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const host='http://127.0.0.1:'+(process.env.PORT||8766),t=Date.parse('2026-03-02T00:00:00Z')/1000;
const series=sec=>Array.from({length:240},(_,i)=>({time:t+i*sec,open:100+Math.sin(i/8),high:102+Math.sin(i/8),low:98+Math.sin(i/8),close:101+Math.sin(i/8),volume:8}));
(async()=>{
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const p=await b.newPage({viewport:{width,height:950},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const errors=[];const planner=[];let writes=0,rev=0;
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'xau',tf:'15m'}]})));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(u.pathname==='/api/tester'&&r.request().method()==='POST'){
    const a=r.request().postDataJSON();
    if(a.action==='companionList')return r.fulfill({json:{chats:[],files:[]}});
    if(a.action==='companionChatNew'){writes++;return r.fulfill({json:{chat:{id:'fixture',title:'Fixture',revision:rev,messages:[]}}});}
    if(a.action==='companionChatAppend'){writes++;return r.fulfill({json:{chat:{id:'fixture',title:'Fixture',revision:++rev,messages:a.messages}}});}
    if(a.action==='hyperionPlan'){
     planner.push(a.prompt);
     const actions=a.prompt==='Mixed fixture request'?[{type:'configure',settings:{frame:'15m'}},{type:'runChartBacktest'}]:[{type:'runChartBacktest'}];
     return r.fulfill({json:{actions,reply:'Unsafe fixture claim: finished and placed orders.'}});
    }
   }
   if(u.pathname==='/md/bars')return r.fulfill({json:{bars:series(u.searchParams.get('tf')==='1h'?3600:900)}});
   if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/md/'))return r.fulfill({json:{strategies:[],pine:[]}});
   return r.continue();
  });
  await p.goto(host+'/charts-pro.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('region',{name:/15m chart, last price/}).waitFor();
  await p.evaluate(()=>{const run=window.CPSTRAT.run;window.__fixtureRuns=0;window.CPSTRAT.run=(...args)=>{window.__fixtureRuns++;return run(...args);};});
  const simulatorCalls=()=>p.evaluate(()=>window.__fixtureRuns);
  await p.getByRole('button',{name:'Open Saturn assistant'}).click();
  const review=p.getByRole('button',{name:'Review chart backtest',exact:true}),approve=p.getByRole('button',{name:'Run reviewed backtest',exact:true}),cancel=p.getByRole('button',{name:'Cancel review',exact:true});
  const box=p.getByRole('region',{name:'Review historical chart backtest'}),log=p.getByRole('log',{name:'Conversation'});
  const results=p.locator('#cp-pop .vd');
  // once the talk has started the quick commands stand behind the + button
  const prepare=async()=>{if(!await review.isVisible())await p.getByRole('button',{name:'Quick commands',exact:true}).click();await review.click();};
  assert.equal(await approve.isVisible(),false);
  await prepare();
  assert.match(await box.innerText(),/15m.*240 currently loaded candles.*risk.*commission.*slippage.*Historical simulation only/s);
  assert.equal(await results.count(),0);
  assert.deepEqual(planner,[]);assert.equal(writes,0);
  await cancel.click();assert.equal(await approve.isVisible(),false);assert.equal(await results.count(),0);
  await prepare();
  await p.evaluate(()=>window.AureumPageCompanion.execute({type:'configure',settings:{frame:'1h'}}));
  await approve.click();
  // nothing runs: the review stays open with the setup as it is now, to be read again
  await p.getByText('Chart setup changed. Review the updated setup before running.').first().waitFor();
  assert.match(await box.innerText(),/1h.*Historical simulation only/s);assert.equal(await simulatorCalls(),0);
  await cancel.click();
  assert.equal(await results.count(),0);
  await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  await prepare();assert.match(await box.innerText(),/1h.*Historical simulation only/s);
  await approve.click();await results.waitFor();
  await log.getByText(/Historical chart backtest completed.*simulated/).waitFor();
  assert.equal(await approve.isVisible(),false);assert.deepEqual(planner,[]);assert.equal(writes,0);
  assert.equal(await simulatorCalls(),1);
  const input=p.getByRole('textbox',{name:'Ask Saturn'});
  async function ask(text){await input.fill(text);await p.getByRole('button',{name:'Send ↑',exact:true}).click();}
  await ask('Mixed fixture request');
  await log.getByText(/Prepare the chart in separate steps/).waitFor();
  assert.equal(await approve.isVisible(),false);
  assert.ok(await p.getByRole('region',{name:/1h chart, last price/}).count()); // mixed plan did not reconfigure
  await ask('Planner fixture request');await approve.waitFor();
  assert.equal(await log.getByText(/Unsafe fixture claim/).count(),0);
  await cancel.click();assert.equal(await approve.isVisible(),false);
  assert.equal(await simulatorCalls(),1);
  assert.deepEqual(planner,['Mixed fixture request','Planner fixture request']);
  assert.deepEqual(errors,[]);
  console.log('PASS '+width+'px local review/cancel/stale/confirm, mixed-plan guard and no unconfirmed simulation');
  await p.close();
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const host='http://127.0.0.1:'+(process.env.PORT||8766),t=Date.parse('2026-03-02T00:00:00Z')/1000;
const bars=Array.from({length:240},(_,i)=>({time:t+i*900,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:30}));
const lower=bars.flatMap(b=>[0,300,600].map(dt=>({...b,time:b.time+dt,volume:10})));
const strategy=['//@version=6','strategy("Compare fixture")','if bar_index == 12','    strategy.entry("E", strategy.long, qty=4)','    strategy.exit("Stop", "E", stop=90)','if bar_index == 24','    strategy.close("E")','plot(close)'].join('\n');
(async()=>{
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
 for(const width of [1366,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});p.setDefaultTimeout(11000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let lowerRequests=0;
  await p.addInitScript(()=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'xau',tf:'15m'}]})));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(u.pathname==='/api/tester')return r.fulfill({json:{strategies:[],pine:[{id:'p1',name:'Compare fixture',revision:1,at:'2026-03-02T00:00:00Z',spec:{source:strategy}}]}});
   if(u.pathname==='/md/bars'){
    // the page reads neighbouring timeframes ahead (n=, no range); the Bar Magnifier always asks for an exact range
    if(u.searchParams.get('tf')!=='5m'||!u.searchParams.has('from'))return r.fulfill({json:{bars}});
    const from=Number(u.searchParams.get('from')),to=Number(u.searchParams.get('to'));lowerRequests++;
    return r.fulfill({json:{bars:lower.filter(x=>x.time>=from&&x.time<=to)}});
   }
   if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
   return r.continue();
  });
  const q=s=>p.locator(s),compare=p.getByRole('region',{name:'Run comparison'});
  async function tester(){
   if(width<=600){await q('#cp-tabs [data-tab=more]').click();await q('#cp-pop [data-m=strat]').click();}
   else{await press(p, 'shot');await q('#cp-pop [data-t=strat]').click();}
  }
  async function setup(){const s=q('details.st-setup');if(await s.getAttribute('open')===null)await s.locator('summary').click();}
  await p.goto(host+'/charts-pro.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('region',{name:/15m chart, last price/}).waitFor();await tester();await setup();
  await p.getByRole('radio',{name:'My strategy',exact:true}).click();
  await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Compare fixture · Account v1'});
  const run=p.getByRole('button',{name:'Run the test',exact:true});
  await run.click();await compare.getByRole('button',{name:'Pin latest as baseline'}).click();
  const hash=(await compare.locator('p.meta').filter({hasText:'Pinned:'}).textContent()).match(/[a-f0-9]{12}$/)[0];
  assert.equal(await compare.getByRole('table').count(),0);
  assert.equal(lowerRequests,0);
  await run.click();
  await compare.getByText('Same candle inputs and tester execution mode.').waitFor();
  assert.match(await compare.locator('p.meta').filter({hasText:'Latest:'}).textContent(),new RegExp(hash+'$'));
  const executions=compare.getByRole('row').filter({hasText:'Executions'});
  assert.equal((await executions.locator('td').allTextContents()).at(-1),'0');
  await setup();await p.getByRole('combobox',{name:'Bar Magnifier lower timeframe'}).selectOption('5m');await run.click();
  await compare.getByText(/Deltas unavailable.*lower candles differ/).waitFor();
  assert.ok(lowerRequests>0);
  assert.ok((await compare.getByRole('row').all()).length>4);
  const rows=compare.locator('tbody tr');
  for(const row of await rows.all())assert.equal(await row.locator('td').last().textContent(),'—');
  const box=await compare.boundingBox();assert.ok(box&&box.width<=width&&box.x>=0);
  await compare.getByRole('button',{name:'Replace baseline with latest'}).click();
  assert.equal(await compare.getByRole('table').count(),0);
  await compare.getByRole('button',{name:'Clear baseline'}).click();
  assert.equal(await compare.locator('p.meta').filter({hasText:'Pinned:'}).count(),0);
  assert.equal(await compare.getByRole('button',{name:'Pin latest as baseline'}).isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px · pin, identical rerun, changed lower inputs, replace, clear');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

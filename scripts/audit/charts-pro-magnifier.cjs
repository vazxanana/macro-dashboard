'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const host='http://127.0.0.1:'+(process.env.PORT||8766),t=Date.parse('2026-03-02T00:00:00Z')/1000;
const bars=Array.from({length:240},(_,i)=>({time:t+i*900,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:30}));
const lower=bars.flatMap(b=>[0,300,600].map(dt=>({...b,time:b.time+dt,volume:10})));
const strategy=['//@version=6','strategy("Magnifier fixture")','if bar_index == 12','    strategy.entry("E", strategy.long, qty=4)','    strategy.exit("Stop", "E", stop=90)','if bar_index == 24','    strategy.close("E")','plot(close)'].join('\n');
(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const errors=[],reads=[];let missing=false;
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'xau',tf:'15m'}]})));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(u.pathname==='/api/tester')return r.fulfill({json:{strategies:[],pine:[{id:'p1',name:'Magnifier fixture',revision:1,at:'2026-03-02T00:00:00Z',spec:{source:strategy}}]}});
   if(u.pathname==='/md/bars'){
    if(u.searchParams.get('tf')!=='5m')return r.fulfill({json:{bars}});
    const from=Number(u.searchParams.get('from')),to=Number(u.searchParams.get('to'));
    assert.equal(u.searchParams.get('sym'),'xau');assert.ok(from>=t&&to<t+240*900);reads.push([from,to]);
    return r.fulfill({json:{bars:lower.filter((x,i)=>x.time>=from&&x.time<=to&&(!missing||i!==0))}});
   }
   if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
   return r.continue();
  });
  await p.goto(host+'/charts-pro.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('region',{name:/15m chart, last price/}).waitFor();
  if(width<=600){await p.locator('#cp-tabs [data-tab=more]').click();await p.locator('#cp-pop [data-m=strat]').click();}
  else{await p.locator('#cp-b-shot').click();await p.locator('#cp-pop [data-t=strat]').click();}
  const openSetup=async()=>{const el=p.locator('details.st-setup');if(await el.getAttribute('open')===null)await el.locator('summary').click();};
  await openSetup();
  await p.getByRole('radio',{name:'My strategy',exact:true}).click();
  await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Magnifier fixture · Account v1'});
  const run=p.getByRole('button',{name:'Run the test',exact:true}), mag=p.getByRole('combobox',{name:'Bar Magnifier lower timeframe'});
  await run.click();
  await p.locator('#cp-pop .meta').filter({hasText:/Magnifier fixture.*240 candles/}).waitFor();
  assert.equal(reads.length,0);
  await openSetup();await mag.selectOption('5m');await run.click();
  await p.locator('#cp-pop .meta').filter({hasText:/Bar Magnifier 5m.*240 candles/}).waitFor();
  assert.deepEqual(reads.sort((a,b)=>a[0]-b[0]),[[t,t+150000-1],[t+150000,t+216000-1]]);
  missing=true;await openSetup();await run.click();
  await p.locator('#cp-pop .out').getByText(/Incomplete Bar Magnifier data.*no OHLC fallback/).waitFor();
  assert.equal(await p.locator('#cp-pop .meta').filter({hasText:/Bar Magnifier 5m.*240 candles/}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS baseline, lower-candle replay, bounded ranges, and no incomplete-data fallback at '+width+'px');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

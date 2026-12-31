'use strict';
const assert=require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
const fs=require('node:fs');
const {chromium}=require('playwright');
const host='http://127.0.0.1:'+(process.env.PORT||8766),t=Date.parse('2026-03-02T00:00:00Z')/1000;
const strategy=['//@version=6','strategy("Magnifier fixture")','if bar_index == 12','    strategy.entry("E", strategy.long, qty=4)','    strategy.exit("Stop", "E", stop=90)','if bar_index == 24','    strategy.close("E")','plot(close)'].join('\n');
(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const [width,baseId,baseSec,lowerId,lowerSec,reference] of [
  [1366,'15m',900,'5m',300,false],[390,'15m',900,'5m',300,false],
  [1366,'30m',1800,'5m',300,true],[390,'5m',300,'30s',30,true],
 ]){
  const count=240,end=t+count*baseSec;
  const bars=Array.from({length:count},(_,i)=>({time:t+i*baseSec,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:30}));
  const lower=bars.flatMap(b=>Array.from({length:baseSec/lowerSec},(_,i)=>({...b,time:b.time+i*lowerSec,volume:30*lowerSec/baseSec})));
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const errors=[],reads=[];let missing=false;
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(tf=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'xau',tf}]})),baseId);
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(u.pathname==='/api/tester')return r.fulfill({json:{strategies:[],pine:[{id:'p1',name:'Magnifier fixture',revision:1,at:'2026-03-02T00:00:00Z',spec:{source:strategy}}]}});
   if(u.pathname==='/md/bars'){
    // the page reads neighbouring timeframes ahead (n=, no range); the Bar Magnifier always asks for an exact range
    if(u.searchParams.get('tf')!==lowerId||!u.searchParams.has('from'))return r.fulfill({json:{bars}});
    const from=Number(u.searchParams.get('from')),to=Number(u.searchParams.get('to'));
    assert.equal(u.searchParams.get('sym'),'xau');assert.ok(from>=t&&to<end);reads.push([from,to]);
    return r.fulfill({json:{bars:lower.filter((x,i)=>x.time>=from&&x.time<=to&&(!missing||i!==0))}});
   }
   if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
   return r.continue();
  });
  await p.goto(host+'/charts-pro.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('region',{name:new RegExp(baseId+' chart, last price')}).waitFor();
  if(width<=600){await p.locator('#cp-tabs [data-tab=more]').click();await p.locator('#cp-pop [data-m=strat]').click();}
  else{await press(p, 'shot');await p.locator('#cp-pop [data-t=strat]').click();}
  const openSetup=async()=>{const el=p.locator('details.st-setup');if(await el.getAttribute('open')===null)await el.locator('summary').click();};
  await openSetup();
  await p.getByRole('radio',{name:'My strategy',exact:true}).click();
  await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Magnifier fixture · Account v1'});
  const run=p.getByRole('button',{name:'Run the test',exact:true}), mag=p.getByRole('combobox',{name:'Bar Magnifier lower timeframe'});
  assert.equal(await mag.inputValue(),'');
  await p.getByRole('link',{name:'TradingView reference'}).waitFor();
  if(reference){
   await p.getByText(baseId+' → '+lowerId+'. Same interval only; matching TradingView fills is not verified.',{exact:false}).waitFor();
   assert.equal(await mag.locator('option[value="'+lowerId+'"]').textContent(),lowerId+' (TradingView interval)');
  } else {
   await p.getByText('15m → 2m. Not supported here: a lower candle can cross a chart candle boundary.',{exact:false}).waitFor();
   assert.equal(await mag.locator('option[value="2m"]').count(),0);
  }
  await run.click();
  await p.locator('#cp-pop .meta').filter({hasText:/Magnifier fixture.*240 candles/}).waitFor();
  assert.equal(reads.length,0);
  const exactResult=new RegExp('Bar Magnifier '+lowerId+'.*'+count+' candles');
  await openSetup();await mag.selectOption(lowerId);await run.click();
  await p.locator('#cp-pop .meta').filter({hasText:exactResult}).waitFor();
  const windows=[];for(let start=t;start<end;start+=lowerSec*500)windows.push([start,Math.min(end,start+lowerSec*500)-1]);
  assert.deepEqual(reads.sort((a,b)=>a[0]-b[0]),windows);
  const download= p.waitForEvent('download');
  await p.getByRole('button',{name:'Download run receipt (JSON)'}).click();
  const file=await download, raw=fs.readFileSync(await file.path(),'utf8'), receipt=JSON.parse(raw);
  assert.equal(file.suggestedFilename(),'charts-pro-run-receipt.json');
  assert.equal(receipt.chart.interval,baseId);assert.equal(receipt.chart.market,'xau');
  assert.equal(receipt.execution.magnifierInterval,lowerId);
  assert.equal(receipt.chartCandles.count,count);assert.equal(receipt.magnifierCandles.count,lower.length);
  assert.match(receipt.chartCandles.sha256,/^[a-f0-9]{64}$/);assert.match(receipt.magnifierCandles.sha256,/^[a-f0-9]{64}$/);
  assert.notEqual(receipt.chartCandles.sha256,receipt.magnifierCandles.sha256);
  assert.doesNotMatch(raw,/Magnifier fixture|strategy\.entry|private|owner/);
  assert.deepEqual(reads.sort((a,b)=>a[0]-b[0]),windows);

  missing=true;await openSetup();await run.click();
  await p.locator('#cp-pop .out').getByText(/Incomplete Bar Magnifier data.*no OHLC fallback/).waitFor();
  assert.equal(await p.locator('#cp-pop .meta').filter({hasText:exactResult}).count(),0);
  assert.equal(await p.getByRole('button',{name:'Download run receipt (JSON)'}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS baseline, lower-candle replay, bounded ranges, and no incomplete-data fallback for '+baseId+' / '+lowerId+' at '+width+'px');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

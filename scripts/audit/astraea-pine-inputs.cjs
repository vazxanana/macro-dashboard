'use strict';
// A script's own settings on Astraea: read, changed, run, saved, opened and optimised (24 Dec 2026). Made-up account and market.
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
    const a=JSON.parse(r.request().postData()||'{}');calls.push(a);if(a.action==='pineSave')return r.fulfill({json:{id:'s1',scripts:[{id:'s1',name:a.name,revision:1}],revisions:[{name:a.name,revision:1,at:'2026-12-24T00:00:00Z',spec:{source:a.source,inputs:a.inputs}}]}});return r.fulfill({json:{strategies:[],chats:[],files:[]}});
   }
   if(path==='/md/bars')return r.fulfill({json:{bars:Array.from({length:200},(_,i)=>{const close=[5,6,8,8,7,5,5,6,7,7,5,4,4,5,8,9,9,8,7,8,9,10,9,8][i%24]; return {time:1704067200+i*900,open:close,high:close+.25,low:close-.25,close,volume:20};})}});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto('https://astraea-ref.fixture.invalid/tester');await q('#tf').selectOption('15m');
  await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();await q('#pineSource').waitFor();
  const code=`//@version=6
strategy("Settings", overlay=true, process_orders_on_close=true)
fast = input.int(2, "Fast", minval=1, maxval=50, group="Averages", tooltip="Candles in the fast line")
slow = input.int(5, "Slow", minval=2, group="Averages")
kind = input.string("SMA", "Kind", options=["SMA", "EMA"], group="Averages")
longs = input.bool(true, "Longs on", group="Rules")
tint = input.color(color.blue, "Line colour", group="Rules")
from = input.time(timestamp("2024-01-01 00:00 +0000"), "From", group="Rules")
ma(n) => kind == "SMA" ? ta.sma(close, n) : ta.ema(close, n)
if longs and time >= from and ta.crossover(ma(fast), ma(slow))
    strategy.entry("L", strategy.long)
if ta.crossunder(ma(fast), ma(slow))
    strategy.close("L")
plot(ma(fast), "Fast", tint)
`;
  const field=k=>q('[data-pine-input="'+k+'"]'),info=()=>q('#pineInfo').innerText();
  const run=async()=>{await q('#pineRun').click();await page.waitForFunction(()=>!document.querySelector('#pineRun').disabled&&/closed execution/.test(document.querySelector('#pineInfo').textContent));return info();};
  await q('#pineSource').fill(code);await field('Kind').waitFor();
  assert.equal(await q('[data-pine-input]').count(),6);assert.deepEqual(await q('.pine-input-set legend').allInnerTexts(),['Averages','Rules']);
  assert.equal(await field('From').inputValue(),'2024-01-01T00:00');
  const count=t=>+/(\d+) closed execution/.exec(t)[1],first=count(await run());assert.ok(first>0);
  await field('Longs on').uncheck();assert.equal(count(await run()),0,'the changed setting reaches the run');
  await field('Longs on').check();assert.equal(await q('#pineInputsReset').isDisabled(),true,'back at its own value, nothing is changed');
  await field('Fast').fill('99');await field('Fast').blur();assert.equal(await field('Fast').inputValue(),'50','kept inside the script\'s own limits');
  await field('Fast').fill('3');await field('Fast').blur();await field('Kind').selectOption({label:'EMA'});assert.match(await q('#pineInputsNote').innerText(),/2 changed/);
  if(process.env.SHOTS){await q('#pineInputs').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.SHOTS+'/pine-inputs.png'});}
  // the value stays while the code is edited; a setting whose own default changes starts afresh
  await q('#pineSource').fill(code.replace('"Kind"','"Average"').replace('strategy("Settings"','strategy("Settings 2"'));await field('Average').waitFor();
  assert.equal(await field('Fast').inputValue(),'3');assert.match(await q('#pineInputsNote').innerText(),/1 changed/);
  page.once('dialog',d=>d.accept('Mine'));await q('#pineQuickSave').click();await page.waitForFunction(()=>/Saved/.test(document.querySelector('#pineQuickStatus').textContent));
  assert.deepEqual(calls.find(a=>a.action==='pineSave').inputs,{Fast:3});
  await q('#pineInputsReset').click();assert.equal(await field('Fast').inputValue(),'2');
  // optimise over the declared settings
  await q('#pineTune summary').evaluate(e=>{const p=e.closest('details');p.hidden=false;p.open=true;for(let n=p.parentElement;n;n=n.parentElement)if(n.hidden)n.hidden=false;});
  await q('#ptRead').click();assert.match(await q('#ptStatus').innerText(),/Found 4 settings/);
  await q('#ptFields label').filter({hasText:'Fast'}).locator('input').fill('2, 3, 4');await q('#ptFields label').filter({hasText:'Kind'}).or(q('#ptFields label').filter({hasText:'Average'})).locator('input').fill('SMA, EMA');
  await q('#ptRun').click();await page.waitForFunction(()=>/Training ranks/.test(document.querySelector('#ptStatus').textContent),null,{timeout:60000});
  const rows=await q('#ptRows p').allInnerTexts();assert.equal(rows.length,6,await q('#ptStatus').innerText());console.log(rows[0]);
  await q('#ptRows button').first().click();assert.match(await q('#ptStatus').innerText(),/Applied/);
  assert.equal(await q('#pineSource').inputValue(),code.replace('"Kind"','"Average"').replace('strategy("Settings"','strategy("Settings 2"'),'the source is as written');
  assert.deepEqual(errors,[]);console.log('PASS script settings on Astraea');
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

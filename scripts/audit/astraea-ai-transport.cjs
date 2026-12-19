'use strict';
// App transport fixture only. Never contacts a provider or uses account keys.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const calls=[],errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.hostname!=='ai-transport.fixture.invalid')return r.abort();
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html; charset=utf-8'});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');
    if(a.action==='aiCode'){
     calls.push(a);
     if(calls.length===1)return r.fulfill({status:504,contentType:'text/html',body:'<html>fixture raw gateway text</html>'});
     if(calls.length===2)return r.fulfill({status:503,json:{error:'A configured AI provider could not find the endpoint or model. Check the model configuration.'}});
     if(calls.length===3)return r.abort('failed');
     return r.fulfill({json:{code:'def signals(bars):\n    return [0] * len(bars)',explanation:'Fixture draft ready.',language:'python',kind:'strategy',operation:'generate',provider:'fixture',requiresReview:true}});
    }
    return r.fulfill({json:{strategies:[],pine:[],actions:[],history:[],aiCodeEnabled:true}});
   }
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  const q=s=>p.locator(s);
  await p.goto('https://ai-transport.fixture.invalid/tester');
  await q('#tab-tools').click();await q('#toolsGrid [data-open="aiCodePanel"]').click();
  await q('#aiTarget').selectOption('python:strategy');
  await q('#aiInstructions').fill('Write a synthetic no-entry fixture.');
  const trigger=q('#aiGenerate'),status=q('#aiCodeStatus'),preview=q('#aiCodePreview');
  const original=await q('#pycode').inputValue();
  for(const [i,pattern] of [/gateway timed out/,/could not find the endpoint or model/,/browser lost its connection/].entries()){
   await trigger.click();await status.filter({hasText:pattern}).waitFor();
   await p.waitForFunction(()=>!document.querySelector('#aiGenerate').disabled);
   assert.equal(await preview.inputValue(),'');assert.equal(await q('#pycode').inputValue(),original);
   assert.equal(await q('#aiApply').isVisible(),false);assert.equal(calls.length,i+1);
   assert.doesNotMatch(await status.textContent(),/fixture raw gateway text|Unexpected token/);
  }
  await trigger.click();await status.filter({hasText:'Fixture draft ready.'}).waitFor();
  assert.match(await preview.inputValue(),/def signals/);assert.equal(await q('#pycode').inputValue(),original);
  assert.equal(calls.length,4);assert.deepEqual(errors,[]);
  console.log(width+'px: gateway timeout, explicit model rejection, browser disconnect, manual recovery; original untouched');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

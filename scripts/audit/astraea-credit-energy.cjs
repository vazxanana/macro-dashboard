'use strict';
// Built Energy popover against controlled allowance snapshots. No external traffic or actual credits.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try {
  for (const width of [1366,390]) {
   const page=await browser.newPage({viewport:{width,height:860},serviceWorkers:'block'});
   const errors=[], actions=[];
   page.on('pageerror',e=>errors.push(e.message));
   const horizon=new Date(Date.now()+3600e3).toISOString();
   const bucket={remaining:.02,limit:.05};
   const ready={percent:25,asOf:new Date().toISOString(),state:'ready',dailyReset:horizon,monthlyReset:horizon,
     daily:bucket,monthly:bucket,lifetime:bucket,calls:{remaining:5,limit:8},sharedFence:{state:'ready',callsRemaining:3,
       dailyReservedUsdLeft:.01,monthlyReservedUsdLeft:.02,lifetimeReservedUsdLeft:.04}};
   let state=ready;
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),p=u.pathname;
    if(u.hostname!=='test-credit.fixture.invalid')return r.abort();
    if(p==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
    if(p==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
    if(p==='/api/tester'){
     const {action}=JSON.parse(r.request().postData()||'{}');
     actions.push(action);
     return r.fulfill({json:action==='aiUsage'?state:{strategies:[],chats:[],files:[]}});
    }
    if(/^\/assets\/[\w.-]+$/.test(p)&&fs.existsSync('out'+p))return r.fulfill({path:'out'+p});
    return r.fulfill({status:204});
   });
   await page.goto('https://test-credit.fixture.invalid/tester');
   await page.locator('#aiAllowance summary').click();
   await page.getByText('Energy · 25% left',{exact:true}).waitFor();
   const note=page.locator('#aiUsageNote');
   await note.filter({hasText:'3 provider attempts left today'}).waitFor();
   assert.match(await note.innerText(),/not your provider credit balance/);
   state={...ready,state:'exhausted',percent:0,sharedFence:{...ready.sharedFence,state:'limit',callsRemaining:0}};
   await page.locator('#aiUsageRefresh').click();
   await note.filter({hasText:'Local tools still work'}).waitFor();
   assert.equal(await page.locator('#aiResetLabel').innerText(),'Server AI limit reached');
   state={...ready,state:'unavailable',sharedFence:{state:'unavailable'}};
   await page.locator('#aiUsageRefresh').click();
   await page.getByText('Energy · Local only',{exact:true}).waitFor();
   await note.filter({hasText:'Network AI is paused'}).waitFor();
   assert.deepEqual(errors,[]);
   assert.equal(actions.some(a=>['aiCode','draft','hyperionPlan'].includes(a)),false);
   console.log(width+'px: shared estimates, exhausted state and local-only fallback');
   await page.close();
  }
 } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

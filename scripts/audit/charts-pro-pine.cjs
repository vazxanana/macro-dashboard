'use strict';
// Run after scripts/build.sh with out/ served locally. Uses only synthetic candles and account responses.

const assert=require('node:assert/strict');
const { named } = require('./pro-ui.cjs');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const planner=require('../../api/_hyperion');
const host='http://127.0.0.1:'+(process.env.PORT||8766);
const t=Date.parse('2026-03-02T00:00:00Z')/1000;
const bars=Array.from({length:240},(_,i)=>({time:t+i*900,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:10}));
const htf='request.security(syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on)';
const indicator=['//@version=6','indicator("Confirmed hourly test", overlay=true)','if timeframe.period != "15"','    runtime.error("Expected M15")','hourly='+htf,'plot(hourly, "Confirmed hourly test")','plotshape(bar_index == 12, "Buy", location=location.belowbar)'].join('\n');
const strategy=['//@version=6','strategy("Fixture account strategy")','if timeframe.period != "15"','    runtime.error("Expected M15")','previous='+htf,'if bar_index == 12 and previous > 0','    strategy.entry("E", strategy.long, qty=4 / syminfo.pointvalue)','    strategy.exit("Stop", "E", stop=90)','if bar_index == 24','    strategy.close("E")','plot(previous)'].join('\n');
(async()=>{
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}: {});
 try{
  const p=await b.newPage({viewport:{width:Number(process.env.VIEWPORT_WIDTH)||1500,height:950},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',e=>errors.push(String(e.message)));
  await p.addInitScript(()=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'xau',tf:'15m'}]})));
  let rev=0, companionPlans=0;
  let repairMode='unconfigured',repairCalls=0,statusCalls=0,holdRepair=null,releaseRepair=null;
  const badPine='//@version=6\nindicator("Quick repair fixture")\nplot(fixture_undefined)';
  const proposal='//@version=6\nindicator("Quick repair fixture")\nplot(close)';
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
   if(u.pathname==='/api/tester'&&r.request().method()==='POST'){
    const body=r.request().postDataJSON();
    if(body.action==='aiStatus'){
     statusCalls++;assert.deepEqual(body,{action:'aiStatus'});
     return r.fulfill({json:{providers:[],networkChecked:false,sourceRepairConfigured:repairMode!=='unconfigured',sourceRepairProvider:repairMode==='unconfigured'?null:'Requesty'}});
    }
    if(body.action==='aiCode'){
     repairCalls++;assert.equal(body.operation,'debug');assert.equal(body.language,'pine');assert.equal(body.kind,'indicator');assert.equal(body.shareSource,true);
     assert.equal(body.source,badPine);assert.equal(body.chartRepairProvider,'Requesty');assert.match(body.prompt,/Diagnostic:/);
     if(holdRepair){await new Promise(resolve=>{releaseRepair=resolve;});}
     try{return await r.fulfill({json:{ok:true,code:proposal,explanation:'Fixture proposed fix',language:'pine',kind:'indicator',operation:'debug',requiresReview:true,provider:'Requesty'}});}
     catch(e){if(!/aborted|invalid|closed|interception/i.test(String(e)))throw e;return;}
    }
    if(body.action==='companionList')return r.fulfill({json:{chats:[],files:[]}});
    if(body.action==='companionChatNew')return r.fulfill({json:{chat:{id:'fixture-chat',title:'Fixture chat',revision:rev,messages:[]}}});
    if(body.action==='companionChatAppend')return r.fulfill({json:{chat:{id:'fixture-chat',title:'Fixture chat',revision:++rev,messages:body.messages}}});
    if(body.action==='hyperionPlan'){
     companionPlans++;
     assert.doesNotMatch(body.context,/Fixture account strategy|long, qty=4|pointvalue/);
     return r.fulfill({json:await planner.plan(body.prompt,{}, {},body.context,{u:'owner'})});
    }
   }
   if(u.pathname==='/api/tester')return r.fulfill({json:{strategies:[],pine:[{id:'p1',name:'Fixture account strategy',revision:1,at:'2026-03-02T00:00:00Z',spec:{source:strategy}}]}});
   if(u.pathname==='/md/bars')return r.fulfill({json:{bars}});
   if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
   return r.continue();
  });
  await p.goto(host+'/charts-pro.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('region',{name:/15m chart, last price/}).waitFor();
  const pet=p.getByRole('button',{name:'Open Saturn assistant'}), input=p.getByRole('textbox',{name:'Ask Saturn'});
  const ask=async (q,reply)=>{
   await input.fill(q);
   await p.getByRole('button',{name:'Send ↑',exact:true}).click();
   await p.getByRole('log',{name:'Conversation'}).getByText(reply).waitFor();
  };
  await pet.click();
  await ask('Show chart data coverage',/240 candles loaded in this chart.*not a check of feed completeness/);
  await ask('Summarize the last chart backtest',/no matching completed chart backtest/);
  await input.fill('Run the current chart backtest');
  await p.getByRole('button',{name:'Send ↑',exact:true}).click();
  await p.getByRole('button',{name:'Run reviewed backtest',exact:true}).click();
  await p.getByRole('log',{name:'Conversation'}).getByText(/Historical chart backtest completed.*240 candles.*simulated/).waitFor();
  await p.locator('#cp-pop .vd').waitFor();
  if(p.viewportSize().width<=600){
   assert.equal(companionPlans,0);
   assert.deepEqual(errors,[]);
   console.log('PASS mobile companion reported data coverage and ran the selected historical strategy');
   return;
  }
  await p.getByRole('button',{name:'Minimise',exact:true}).click();
  await p.locator('#cp-b-ind').click(); await p.locator('[data-scnew]').click();
  await p.getByRole('textbox',{name:'Code',exact:true}).fill(indicator);
  await p.getByRole('button',{name:'Check',exact:true}).click();
  assert.match(await p.locator('#cp-sc-msg').textContent(),/It runs: 2 lines/);
  await p.getByRole('button',{name:'Add to chart',exact:true}).click();
  await named(p, '.cp-il [data-ind]');await p.locator('.cp-il').getByText(/Confirmed hourly test/).first().waitFor();
  console.log('PASS editor check and rendered confirmed HTF indicator');
  await p.locator('#cp-b-ind').click(); await p.locator('[data-cat=mine]').click();
  await p.locator('.sc').filter({hasText:'Confirmed hourly test'}).getByRole('button',{name:'Backtest',exact:true}).click();
  await p.getByRole('button',{name:'Run the test'}).click();
  await p.locator('#cp-pop .vd').waitFor();
  console.log('PASS indicator signals ran through Strategy Tester');
  if (await p.locator('details.st-setup').getAttribute('open') === null) await p.locator('details.st-setup summary').click();
  await p.getByRole('radio',{name:'My strategy',exact:true}).click();
  await p.getByRole('combobox',{name:'Which of your strategies to test'}).selectOption({label:'Fixture account strategy · Account v1'});
  await p.getByRole('spinbutton',{name:/Instrument value/}).fill('2');
  await p.getByRole('spinbutton',{name:/Instrument value/}).press('Tab');
  await p.getByRole('button',{name:'Run the test'}).click();
  await p.locator('#cp-pop .vd').waitFor();
  assert.match(await p.locator('#cp-pop .st-card.flat > .meta').textContent(),/Fixture account strategy/);
  await p.keyboard.press('Escape');
  await pet.click();
  await ask('Summarize the last chart backtest',/Last completed historical simulation.*240 candles.*1 simulated trades?.*not a new test or a forecast/);
  await ask('Run the current chart backtest',/Select “An indicator rule”.*No script or saved strategy was run/);
  assert.equal(companionPlans,0);
  assert.deepEqual(errors,[]);
  console.log('PASS private account strategy ran with confirmed HTF data and explicit point value');
  await p.getByRole('button',{name:'Minimise',exact:true}).click();
  if(await p.locator('dialog.cp-sc[open]').count())await p.locator('dialog.cp-sc[open] [data-sc="x"]').click();
  if(!await p.locator('[data-scnew]').isVisible())await p.locator('#cp-b-ind').click();
  await p.locator('[data-scnew]').click();
  await p.locator('#cp-sc-name').fill('Long private Pine fixture');
  const oversized='//@version=6\nindicator("Long private Pine fixture")\n'+('// exact local only\n'.repeat(55000))+'plot(close)';
  assert.ok(oversized.length>1000000);
  await p.locator('#cp-sc-file').setInputFiles({name:'large.pine',mimeType:'text/plain',buffer:Buffer.from(oversized)});
  await p.locator('#cp-sc-msg').getByText('Full source opened locally.',{exact:false}).waitFor();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).evaluate(e=>e.value.length),oversized.length);
  assert.ok(await p.locator('dialog.cp-sc .gut span').count()<160,'large editor keeps a bounded gutter');
  await p.getByRole('button',{name:'Check',exact:true}).click();
  assert.match(await p.locator('#cp-sc-msg').textContent(),/The check stopped\. Details below\./);
  assert.match(await p.locator('#cp-sc-console [data-sc-diagnostic]').textContent(),/exceeds the current Pine execution budget/);
  await p.getByRole('button',{name:'Save',exact:true}).click();
  assert.match(await p.locator('#cp-sc-msg').textContent(),/Saved privately on this device/);
  await p.getByRole('button',{name:'More',exact:true}).last().click();const [download]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Download source',exact:true}).click()]);
  assert.equal(download.suggestedFilename(),'Long-private-Pine-fixture.pine');
  assert.equal(await fs.readFile(await download.path(),'utf8'),oversized);
  await p.reload();await p.getByRole('region',{name:/15m chart, last price/}).waitFor();
  await p.locator('#cp-b-ind').click(); await p.locator('[data-cat=mine]').click();
  await p.locator('.sc').filter({hasText:'Long private Pine fixture'}).getByRole('button',{name:'Edit',exact:true}).click();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),oversized);
  assert.deepEqual(errors,[]);
  console.log('PASS more than one million characters preserved privately through reload and byte-exact download; execution guard is separate.');
  await p.getByRole('textbox',{name:'Code',exact:true}).fill(badPine);
  const compatibility=p.getByRole('button',{name:'Check',exact:true});
  const aiFix=p.getByRole('button',{name:'Fix with AI',exact:true});
  const repairStatus=p.locator('[data-sc-repair-status]');
  const repairPreview=p.getByRole('textbox',{name:'AI repair preview'});
  await compatibility.click();
  await aiFix.click();
  await repairStatus.filter({hasText:'No hosted provider is configured'}).waitFor();
  assert.equal(repairCalls,0);
  repairMode='configured';
  await aiFix.click();
  await p.getByRole('button',{name:'Cancel',exact:true}).click();
  await repairStatus.filter({hasText:'Your source was not sent'}).waitFor();
  assert.equal(repairCalls,0);
  await aiFix.click();
  await p.getByRole('button',{name:'Send source',exact:true}).click();
  await repairPreview.waitFor();
  assert.equal(await repairPreview.inputValue(),proposal);
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),badPine);
  assert.equal(repairCalls,1);
  await p.getByRole('button',{name:'Use proposed draft',exact:true}).click();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),proposal);
  await p.getByRole('button',{name:'Restore original source',exact:true}).click();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),badPine);
  await compatibility.click();
  holdRepair=true;
  await aiFix.click();
  const began=p.waitForRequest(r=>r.url().endsWith('/api/tester')&&r.method()==='POST'&&r.postDataJSON()?.action==='aiCode');
  await p.getByRole('button',{name:'Send source',exact:true}).click();
  await began;
  await repairStatus.filter({hasText:'Requesting a fix'}).waitFor();
  const manual='//@version=6\nindicator("Edited independently")\nplot(open)';
  await p.getByRole('textbox',{name:'Code',exact:true}).fill(manual);
  releaseRepair?.();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),manual);
  assert.equal(await repairPreview.isVisible(),false);
  const longBroken=badPine+'\n'+('// comment\n'.repeat(1900));
  // Use the editor’s full-source import path so a large multiline fixture is
  // loaded atomically; Playwright fill may stall before inserting any text.
  await p.locator('#cp-sc-file').setInputFiles({name:'long-repair-fixture.pine',mimeType:'text/plain',buffer:Buffer.from(longBroken)});
  await p.getByRole('button',{name:'Replace',exact:true}).click();
  await p.locator('#cp-sc-msg').getByText('Full source opened locally.',{exact:false}).waitFor();
  assert.equal(await p.getByRole('textbox',{name:'Code',exact:true}).inputValue(),longBroken);
  await compatibility.click();
  await aiFix.click();
  await repairStatus.filter({hasText:'This full source was not sent or changed'}).waitFor();
  assert.equal(statusCalls,4);
  assert.equal(repairCalls,2);
  assert.deepEqual(errors,[]);
  console.log('PASS repair only with explicit consent, preview and reversible apply, no request for long or unapproved source, and stale response protection.');
 }finally{await b.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});

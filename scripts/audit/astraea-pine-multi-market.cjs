'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const dir=path.resolve(__dirname,'../..'),start=1704067200;
const html=fs.readFileSync(path.join(dir,'out','tester.html'),'utf8');
const chart=Array.from({length:1000},(_,i)=>{const close=120+Math.sin(i/20)*3+i*.01;return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:10};});
const comparison=Array.from({length:250},(_,i)=>{const open=200+i*.02;return {time:start+i*14400,open,high:open+.75,low:open-.5,close:open+.4,volume:7};});
const comparisonTwo=Array.from({length:500},(_,i)=>{const open=300+i*.01;return {time:start+i*7200,open,high:open+.75,low:open-.75,close:open-.4,volume:9};});
const script=`//@version=6
strategy("Confirmed multi-market OHLC fixtures", initial_capital=25000)
clock=input.timeframe("240","Comparison interval",options=["120","240"])
[baseHigh,baseLow] = request.security(syminfo.tickerid, expression=[high, low], timeframe="240")
[relOpen,relClose,relTime] = request.security(expression=[open[1], close[1], time[1]], lookahead=barmerge.lookahead_on, symbol="OANDA:EURUSD", timeframe=clock)
if not na(baseHigh) and relClose > relOpen and bar_index > 0 and bar_index < 82 and bar_index % 8 == 0
    strategy.entry("G", strategy.long, qty=1)
if bar_index % 8 == 3
    strategy.close("G")
plot(relClose)
plot(baseHigh)`;
(async()=>{
 const {scriptPolicy}=await import(pathToFileURL(path.join(dir,'cloudflare','build-page-scripts.mjs')));
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 try{
 const revisions=[];
 const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'}),errors=[],feedRequests=[],external=[];
 p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),name=u.pathname;
  if(u.hostname!=='local-mtf.fixture.invalid'){external.push(u.hostname);return r.abort();}
  if(name==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
  if(name==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
  if(name==='/api/tester'){
   const body=r.request().postDataJSON();
   const scripts=revisions.length?[{id:'test-pine',name:'Pine fixture',revision:revisions.length,kind:'strategy'}]:[];
   if(body?.action==='pineSave'){
     assert.deepEqual(body.timeframeInputs,{clock:'120'});
     if(revisions.length){assert.equal(body.id,'test-pine');assert.equal(body.expectedRevision,1);}
     revisions.unshift({name:body.name,revision:revisions.length+1,spec:{source:body.source,timeframeInputs:body.timeframeInputs}});
     return r.fulfill({json:{id:'test-pine',scripts:[{id:'test-pine',name:body.name,revision:revisions.length,kind:'strategy'}],revisions}});
   }
   if(body?.action==='pineHistory')return r.fulfill({json:{revisions}});
   if(body?.action==='pineList')return r.fulfill({json:{scripts}});
   return r.fulfill({json:{strategies:[],files:[],chats:[]}});
  }
  if(name==='/md/bars'){
    const sym=u.searchParams.get('sym'),tf=u.searchParams.get('tf');
    feedRequests.push({sym,tf,from:u.searchParams.get('from'),to:u.searchParams.get('to')});
    return r.fulfill({json:{bars:sym==='eurusd'?(tf==='2h'?comparisonTwo:comparison):chart}});
  }
  if(/^\/assets\/[\w.-]+$/.test(name)&&fs.existsSync(dir+'/out'+name))return r.fulfill({path:dir+'/out'+name});
  return r.fulfill({status:204});
 });
 await p.goto('https://local-mtf.fixture.invalid/tester');const q=s=>p.locator(s);
 await q('#tab-tools').click();await q('#toolsGrid [data-open=pineLab]').click();
 await q('#pineSource').fill(script);
 await q('#pineRun').click();
 await q('#pineInfo').filter({hasText:/10 closed executions/}).waitFor().catch(async e=>{
   console.error(await q('#pineInfo').innerText(),feedRequests,errors);throw e;
 });
 const info=await q('#pineInfo').innerText();
 await q('#openPineRunResults').click();await q('#out .verdict').waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const first=feedRequests.filter(x=>x.sym==='eurusd');
 assert.equal(first.length,1);assert.equal(first[0].tf,'4h');
 await q('#tab-tools').click();await q('#toolsGrid [data-open=pineLab]').click();
 const chooser=p.getByLabel('Comparison interval',{exact:true});
 await chooser.selectOption('120');
 await q('#pineSource').fill(script+'\n// Chart experiment');
 assert.equal(await chooser.inputValue(),'120');
 await q('#pineRun').click();
 await q('#pineInfo').filter({hasText:/0 closed executions/}).waitFor().catch(async e=>{
   console.error(await q('#pineInfo').innerText(),feedRequests,errors);throw e;
 });
 const preflight=await p.evaluate(()=>new Promise((resolve,reject)=>{
  const src=document.getElementById('aiPinePreflightAsset').dataset.workerSrc;
  const worker=new Worker(src),timeout=setTimeout(()=>{worker.terminate();reject(Error('Pine worker timed out'));},10000);
  worker.onmessage=e=>{clearTimeout(timeout);worker.terminate();resolve(e.data);};
  worker.onerror=e=>{clearTimeout(timeout);worker.terminate();reject(Error(e.message));};
  worker.postMessage({kind:'indicator',code:'//@version=6\nindicator("Selected worker interval")\nclock=input.timeframe("240",options=["120","240"])\nplot(clock=="120"?close:na)',timeframeInputs:{clock:'120'}});
 }));
 assert.equal(preflight.ok,true);
 assert.equal(preflight.result.finitePlots,2);
 await q('#tab-tools').click();await q('#toolsGrid [data-open=pineHistory]').click();
 await q('#pineName').fill('Pine fixture');
 await q('#pineCreate').click();
 await q('#pineMessage').filter({hasText:/Saved Pine fixture v1/}).waitFor();
 await q('#toolsGrid [data-open=pineLab]').click();
 await q('#pineSource').fill(script+'\n// Chart experiment, second revision');
 assert.equal(await chooser.inputValue(),'120');
 await q('#toolsGrid [data-open=pineHistory]').click();
 await q('#pineAppend').click();
 await q('#pineMessage').filter({hasText:/Saved Pine fixture v2/}).waitFor();
 await p.reload();await q('#tab-tools').click();await q('#toolsGrid [data-open=pineHistory]').click();
 await q('#pineScripts').locator('option[value="test-pine"]').waitFor({state:'attached'});
 await q('#pineScripts').selectOption('test-pine');
 await q('#pineOpen').click();
 await q('#toolsGrid [data-open=pineLab]').click();
 assert.equal(await chooser.inputValue(),'120');
 assert.match(await q('#pineSource').inputValue(),/second revision/);
 await q('#pineRun').click();await q('#pineInfo').filter({hasText:/0 closed executions/}).waitFor();
 const requests=feedRequests.filter(x=>x.sym==='eurusd');
 assert.deepEqual(requests.map(x=>x.tf),['4h','2h','2h']);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Astraea Pine editor: default 4h, selected 2h after comment edit, and 2h again after account-library reload; real UI run changed from 10 fills to 0; Results opened, selected worker fixture passed, and no outside requests. '+info.trim());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

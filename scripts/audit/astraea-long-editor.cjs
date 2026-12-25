'use strict';
// Built /tester, real local Pine engine and account handler; candles, identity
// and private persistence are fixtures. No production account or external calls.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const api=require('../../api/tester.js');
const {performance}=require('node:perf_hooks');
const origin='https://pine-editor.fixture.test';
const header='//@version=6\nindicator("Long editor fixture")\nplot(close)\n';
const pad='// '+ 'x'.repeat(35)+'\n';
const code=n=>header+pad.repeat(Math.floor((n-header.length)/pad.length))+' '.repeat((n-header.length)%pad.length);
(async()=>{
 const html=fs.readFileSync('out/tester.html','utf8');
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
 for(const width of [1366,390]){
  const account={u:'owner',role:'owner'},rows=new Map();
  const store={get:async k=>rows.get(k),put:async(k,v)=>rows.set(k,v)};
  const ctx=await browser.newContext({viewport:{width,height:920},serviceWorkers:'block',acceptDownloads:true});
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin});
  const p=await ctx.newPage();p.setDefaultTimeout(18000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let saves=0,reads=0,dialogs=0;
  let workerLoads=0,holdWorker=false,releaseWorker=null;
  const promptName='Twenty thousand';
  p.on('dialog',d=>{dialogs++;return d.type()==='prompt'?d.accept(promptName):d.accept();});
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.origin!==origin)return r.abort();
   if(path==='/tester')return r.fulfill({body:html,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
   if(path==='/api/me')return r.fulfill({json:{account}});
   if(path==='/api/tester'){
    const request=r.request(),raw=request.postData(),body=JSON.parse(raw||'{}');
    if(body.action==='pineSave')saves++;
    const out={setHeader(){},status(n){this.code=n;return this;},json(data){this.body=data;return this;}};
    await api.handle({method:request.method(),headers:{origin,host:u.host},body:raw},out,{env:{},account,store,deps:{}});
    return r.fulfill({status:out.code,json:out.body});
   }
   if(path==='/md/bars'){
    reads++;
    const step={'1m':60,'5m':300,'15m':900,'1h':3600}[u.searchParams.get('tf')]||3600;
    return r.fulfill({json:{bars:Array.from({length:180},(_,i)=>({time:1609459200+step*i,open:100,high:101,low:99,close:100}))}});
   }
   if(path==='/assets/astraea-pine-run-worker.js'){
     workerLoads++;
     if(holdWorker)await new Promise(resolve=>{releaseWorker=resolve;});
     try{return await r.fulfill({path:'out'+path,headers:{'Content-Security-Policy':"default-src 'none'; connect-src 'none'; worker-src 'none'; object-src 'none'"}});}
     catch(error){if(!/aborted|invalid|closed|interception|Target/i.test(String(error)))throw error;}
     return;
   }
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  const q=s=>p.locator(s),editor=q('#pineSource'),gutter=q('#pineLineGutter');
  const setSource=s=>editor.evaluate((el,text)=>{el.value=text;el.dispatchEvent(new Event('input',{bubbles:true}));},s);
  const sameSource=s=>editor.evaluate((el,text)=>el.value===text,s);
  async function open(n){await q('#tab-tools').click();await q('#toolsGrid [data-open="'+n+'"]').click();}
  await p.goto(origin+'/tester');
  await open('pineLab');
  assert.equal(await editor.getAttribute('maxlength'),null);
  const twenty=code(20000),hundred=code(100000),million=code(1000000),over=million+' ';
  await editor.fill('');
  await p.evaluate(s=>navigator.clipboard.writeText(s),twenty);
  await editor.press('Control+v');
  await p.waitForFunction(s=>document.querySelector('#pineSource').value===s,twenty);
  await q('#pineQuickSave').click();
  await q('#pineQuickStatus').filter({hasText:'Saved Twenty thousand v1'}).waitFor();
  assert.equal(saves,1);assert.equal(dialogs,1);
  await p.reload();await open('pineLab');
  await q('#pineQuickOpen').click();
  const script=q('#pineScripts').locator('option').filter({hasText:'Twenty thousand'});
  await script.waitFor({state:'attached'});
  await q('#pineScripts').selectOption({label:'Twenty thousand · v1'});
  await q('#pineOpen').click();
  await q('#pineMessage').filter({hasText:'Opened v1'}).waitFor();
  await open('pineLab');
  assert.equal(await editor.inputValue(),twenty);
  const samples=[];let peakRows=0;
  const checkGutter=async()=>{const n=(await gutter.textContent()).split('\n').length;peakRows=Math.max(n,peakRows);assert.ok(n<=120);};
  for(const sample of [hundred,million]){
   const start=performance.now();
   await setSource(sample);
   assert.equal(await sameSource(sample),true);
   await checkGutter();
   samples.push([sample.length,Math.round(performance.now()-start)]);
  }
  await editor.evaluate(e=>{e.scrollTop=e.scrollHeight;e.dispatchEvent(new Event('scroll'));});
  const recent=(await gutter.textContent()).split('\n').map(Number);
  assert.ok(recent[0]>10000);
  assert.equal(recent.at(-1),million.split('\n').length);
  await q('#pineQuickSave').click();
  await q('#pineQuickStatus').filter({hasText:'exceeds the account library limit'}).waitFor();
  assert.equal(saves,1);assert.equal(dialogs,1);
  await q('#pineQuickOpen').click();
  await q('#pineAppend').click();
  await q('#pineMessage').filter({hasText:'exceeds the account library limit'}).waitFor();
  assert.equal(saves,1);assert.equal(dialogs,1);
  await open('pineLab');
  const startRun=performance.now();
  await q('#pineRun').click();
  await q('#pineInfo').filter({hasText:'strategy results unchanged'}).waitFor();
  const runMs=Math.round(performance.now()-startRun);
  assert.equal(workerLoads,1);
  holdWorker=true;
  await q('#pineRun').click();
  await q('#pineInfo').filter({hasText:'Executing strategy in a background worker'}).waitFor();
  await q('#pineCancelRun').click();
  await q('#pineInfo').filter({hasText:'Pine test cancelled'}).waitFor();
  holdWorker=false;
  releaseWorker?.();
  await q('#pineRun').click();
  await q('#pineInfo').filter({hasText:'strategy results unchanged'}).waitFor();
  assert.ok(workerLoads>=2);

  await setSource(over);
  const before=reads;
  await q('#pineRun').click();
  await q('#pineInfo').filter({hasText:'Cannot run more than 1,000,000 characters'}).waitFor();
  assert.equal(reads,before);
  assert.equal(await sameSource(over),true);
  const file=code(3900000),startFile=performance.now();
  await q('#pineFile').setInputFiles({name:'large.pine',mimeType:'text/plain',buffer:Buffer.from(file)});
  await p.waitForFunction(n=>document.querySelector('#pineSource').value.length===n,file.length);
  assert.equal(await sameSource(file),true);
  await checkGutter();
  const importMs=Math.round(performance.now()-startFile);
  const largerFile=code(4300000);
  await q('#pineFile').setInputFiles({name:'larger-than-old-import-ceiling.pine',mimeType:'text/plain',buffer:Buffer.from(largerFile)});
  await p.waitForFunction(n=>document.querySelector('#pineSource').value.length===n,largerFile.length);
  assert.equal(await sameSource(largerFile),true);
  await q('#pineMore').click();
  const [download]=await Promise.all([p.waitForEvent('download'),q('#pineDownload').click()]);
  assert.ok(fs.readFileSync(await download.path(),'utf8')===largerFile,'download retains exact full text');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px · pasted/reopened 20,000; edit samples',samples,'ms; 1,000,000 run',runMs,'ms; 3,900,000 import',importMs,'ms plus exact 4,300,000 download; worker cancel/recover; peak gutter',peakRows,'rows');
  await ctx.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

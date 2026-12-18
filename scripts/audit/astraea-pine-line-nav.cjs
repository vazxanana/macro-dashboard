'use strict';
// Built /tester under its page CSP, with real Pine execution and synthetic candles.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='https://pine-line.fixture.test';
const source=['//@version=6','indicator("Line navigation audit")',...Array(12000).fill('// fixture'),'plot(not_defined)'].join('\n');
const errorLine=12003;
const startOf=n=>n===1?0:source.split('\n').slice(0,n-1).join('\n').length+1;

(async()=>{
 const html=fs.readFileSync('out/tester.html','utf8');
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
 for(const width of [1366,390]){
  const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});p.setDefaultTimeout(12000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.origin!==origin)return r.abort();
   if(path==='/tester')return r.fulfill({body:html,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner',role:'owner'}}});
   if(path==='/md/bars'){
    const step={'1m':60,'5m':300,'15m':900,'1h':3600}[u.searchParams.get('tf')]||3600;
    return r.fulfill({json:{bars:Array.from({length:180},(_,i)=>({time:1609459200+step*i,open:100,high:101,low:99,close:100}))}});
   }
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({json:{}});
  });
  const q=s=>p.locator(s),editor=q('#pineSource'),toggle=q('#pineGoToggle'),input=q('#pineGoInput'),message=q('#pineGoMessage'),goError=q('#pineErrorLine');
  await p.goto(origin+'/tester');
  await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();
  await editor.evaluate((e,s)=>{e.value=s;e.dispatchEvent(new Event('input',{bubbles:true}));},source);
  await toggle.focus();await p.keyboard.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.equal(await input.evaluate(e=>document.activeElement===e),true);
  await input.fill('12004');await p.keyboard.press('Enter');
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  assert.match(await message.textContent(),/1 to 12003/);
  await input.fill('1.5');await p.keyboard.press('Enter');
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  await p.keyboard.press('Escape');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await toggle.evaluate(e=>document.activeElement===e),true);
  await toggle.click();await input.fill('10000');await p.keyboard.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await editor.evaluate(e=>document.activeElement===e),true);
  assert.equal(await editor.evaluate(e=>e.selectionStart),startOf(10000));
  assert.equal(await message.textContent(),'Moved to line 10000.');
  assert.ok((await q('#pineLineGutter').textContent()).split('\n').map(Number).includes(10000));
  assert.equal(await editor.evaluate((e,s)=>e.value===s,source),true);
  await q('#pineRun').click();
  await goError.waitFor();
  assert.equal(await goError.textContent(),'Go to error on line '+errorLine);
  assert.match(await q('#pineInfo').textContent(),/not_defined/);
  await goError.click();
  assert.equal(await editor.evaluate(e=>e.selectionStart),startOf(errorLine));
  assert.equal(await editor.evaluate(e=>document.activeElement===e),true);
  assert.ok((await q('#pineLineGutter').textContent()).split('\n').map(Number).includes(errorLine));
  await editor.press('Space');await goError.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px · manual line 10,000; exact runtime line 12,003; keyboard and stale error action');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

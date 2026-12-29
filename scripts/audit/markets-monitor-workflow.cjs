'use strict';
const assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const fs=require('node:fs');
const {chromium}=require('playwright');
const origin='https://monitor.fixture.invalid';
const day=86400, now=Math.floor(Date.now()/86400000)*day;
const days=(n,end,base)=>Array.from({length:n},(_,i)=>({time:end-(n-1-i)*day,open:base+i,high:base+i+1,low:base+i-1,close:base+i}));
(async()=>{
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[],posts=[];let xpdDaily=0;page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('mkWatch','["xau","btc"]');});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.origin!==origin)return r.abort();
   if(r.request().method()==='POST'&&!pulse(path))posts.push(path);
   if(path==='/markets')return r.fulfill({path:'out/markets.html'});
   if(path==='/api/me')return r.fulfill({json:{account:null}});
   if(path==='/md/bars'){
    const k=u.searchParams.get('sym');
    if(k==='xpd'&&u.searchParams.get('tf')==='1d'&&++xpdDaily===1)return r.fulfill({status:503,json:{}});
    return r.fulfill({json:{bars:days(400,k==='xag'?now-10*day:now-1*day,k==='xau'?3000:k==='btc'?23000:100)}});
   }
   if(path.startsWith('/md/')||path.startsWith('/api/'))return r.fulfill({json:{}});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  const q=s=>page.locator(s);
  await page.goto(origin+'/markets?view=monitor&s=xau');
  await q('#mon-group').selectOption({label:'Metals'});
  await page.getByText('4 available · 1 unavailable',{exact:true}).waitFor();
  assert.equal(await q('#mon-b tr[data-k]').count(),5);
  await q('#mon-b tr[data-k="xag"]').getByText(/Older data/).waitFor();
  assert.equal(await q('#mon-mv [data-k="xag"]').count(),0);
  assert.match(await q('#mon-b tr[data-k="xau"] .nm').textContent(),/OANDA/);
  const close=q('#mon-h [data-s="last"]');
  await close.click();
  assert.equal(await q('#mon-b tr[data-k]').last().getAttribute('data-k'),'xpd');
  await close.click();
  assert.equal(await q('#mon-b tr[data-k]').last().getAttribute('data-k'),'xpd');
  assert.equal(await close.evaluate(el=>document.activeElement===el),true);
  await q('#mon-retry').click();
  await page.getByText('5 available',{exact:true}).waitFor();
  assert.equal(xpdDaily,2,'only the unavailable series needed its second daily load');
  assert.equal(await q('#mon-retry').isDisabled(),true);
  await q('#mon-query').fill('xau');
  await page.getByText('1 matching markets · daily candles',{exact:true}).waitFor();
  const dl=page.waitForEvent('download');await q('#mon-csv').click();
  const csv=fs.readFileSync(await (await dl).path(),'utf8');
  assert.match(csv,/"Gold","XAU","Metals","OANDA","available"/);
  assert.doesNotMatch(csv,/Silver|Bitcoin/);
  await q('#mon-reset').click();
  assert.equal(await q('#mon-query').inputValue(),'');
  assert.equal(await q('#mon-group').inputValue(),'');
  assert.equal(await q('#mon-h [aria-sort="ascending"],#mon-h [aria-sort="descending"]').count(),0);
  await q('#mon-f [data-w="1"]').click();
  await page.getByText('2 matching markets · daily candles',{exact:true}).waitFor();
  assert.equal(await q('#mon-b tr[data-k]').count(),2);
  assert.deepEqual(posts,[]);
  assert.deepEqual(errors,[]);
  console.log('Market Monitor: scoped data, calendar periods, older-data exclusion, sort focus, missing last and filtered CSV verified.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

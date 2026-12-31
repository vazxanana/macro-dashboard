'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const { named, pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://daily-vwap.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const candles=Array.from({length:478},(_,i)=>{const close=i<456?400:100+(i-456);return {time:start+i*3600,open:close,high:close+1,low:close-1,close,volume:i<456?200:i===476?10:i===477?30:0};});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try{
  for(const omitLast of [false,true]){
   const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
   const errors=[],writes=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
    localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
   });
   await p.route('**/*',r=>{
    const {origin:o,pathname:n}=new URL(r.request().url());if(o!==origin)return r.abort();
    if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
    if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
    if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
    if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
    if(n==='/md/bars')return r.fulfill({json:{src:'OANDA',bars:omitLast?candles.map((b,i)=>i===477?{...b,volume:undefined}:b):candles}});
    if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
    if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
    return r.fulfill({status:204});
   });
   const q=s=>p.locator(s);
   await p.goto(origin+'/pro');await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   await q('#cp-b-ind').click();await q('#cp-pop [data-add="vwap"]').click();
   await named(p, '[data-ind]');const legend=q('[data-ind]').filter({hasText:/VWAP/}).first();
   await legend.waitFor();
   const actual=(await legend.locator('b').first().innerText()).trim();
   if(omitLast)assert.equal(actual,'—');else assert.equal(Number(actual),120.75);
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);await p.close();
  }
  console.log('X Charts /pro daily VWAP: real Indicators menu enabled UTC daily VWAP; legend reads 120.75 from current UTC day only and displays no value for a final candle without volume, no errors/writes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

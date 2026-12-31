'use strict';
const assert=require('node:assert/strict');
const { press } = require('./pro-ui.cjs');
const fs=require('node:fs');
const {chromium}=require('playwright');
const origin='https://chart-context.fixture.invalid';
const t=Date.parse('2026-03-02T00:00:00Z')/1000;
const bars=Array.from({length:180},(_,i)=>({time:t+i*900,open:100+i/10,high:101+i/10,low:99+i/10,close:100.5+i/10,volume:30}));
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
  async function fixture(account){
   const p=await browser.newPage({viewport:{width:1366,height:950},serviceWorkers:'block'});p.setDefaultTimeout(11000);
   const audit={runs:0,writes:[],errors:[]};
   p.on('pageerror',e=>audit.errors.push(e.message));
   await p.addInitScript(()=>localStorage.setItem('cp-state',JSON.stringify({n:1,cells:[{k:'nas100',tf:'15m'}]})));
   await p.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    if(u.origin!==origin)return r.abort();
    const page=path==='/tester'?'tester.html':path==='/pro'?'charts-pro.html':null;
    if(page){
     const html=fs.readFileSync('out/'+page,'utf8');
     return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy(page,html)},contentType:'text/html'});
    }
    if(path==='/api/me')return r.fulfill({json:{account}});
    if(path==='/api/tester'){
     const body=r.request().postDataJSON();if(body?.action)audit.writes.push(body.action);
     return r.fulfill({json:{strategies:[],chats:[],files:[]}});
    }
    // the chart page being left can still ask for a price while the tester opens: only the tester's own requests are a run
    if(path==='/md/bars'){if(new URL(r.request().frame().url()).pathname==='/tester')audit.runs++;return r.fulfill({json:{bars}});}
    if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
    if(path.startsWith('/api/'))return r.fulfill({json:{}});
    return r.fulfill({status:204});
   });
   return {p,audit};
  }
  const owner={u:'owner',role:'owner',name:'Owner'}, {p,audit}=await fixture(owner);
  await p.goto(origin+'/pro');
  await p.getByRole('region',{name:/15m chart, last price/}).waitFor();
  await press(p, 'shot');
  await p.getByRole('button',{name:/Open this chart in Astraea/}).click();
  await p.getByRole('region',{name:'Chart setup from X Charts'}).waitFor();
  assert.equal(new URL(p.url()).hash,'');
  assert.equal(await p.locator('#mkt').inputValue(),'xau');
  assert.equal(await p.locator('#tf').inputValue(),'1h');
  const rule=await p.locator('#rule').inputValue();
  await p.getByRole('button',{name:'Use in setup',exact:true}).click();
  await p.getByText('Applied Nasdaq 100 · 15 minutes to the current setup. Start the backtest when ready.',{exact:true}).waitFor();
  assert.equal(await p.locator('#mkt').inputValue(),'nas100');
  assert.equal(await p.locator('#tf').inputValue(),'15m');
  assert.equal(await p.locator('#rule').inputValue(),rule);
  assert.equal(audit.runs,0);
  assert.deepEqual(audit.writes.filter(x=>!['aiUsage','pineList','companionList','hyperionRead'].includes(x)),[]);
  await p.reload();
  await p.locator('#app').waitFor();
  assert.equal(await p.locator('#chartContext').isVisible(),false);
  await p.goto(origin+'/tester#chart-context=nas100.15m');
  await p.getByRole('region',{name:'Chart setup from X Charts'}).getByRole('button',{name:'Dismiss'}).click();
  assert.equal(await p.locator('#mkt').inputValue(),'xau');
  const {p:guest}=await fixture(null);
  await guest.goto(origin+'/tester#chart-context=nas100.15m');
  await guest.getByText(/This page is for the owner/).waitFor();
  assert.equal(await guest.locator('#chartContext').isVisible(),false);
  assert.deepEqual(audit.errors,[]);
  console.log('PASS X Charts → Astraea preset proposal, confirmation, dismissal, reload, and authentication; no test or write.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

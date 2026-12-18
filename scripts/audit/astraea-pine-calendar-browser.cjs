'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const dir=process.argv[2]||process.cwd(),start=Date.parse('2024-03-10T00:00:00Z')/1000;
const html=fs.readFileSync(path.join(dir,'out','tester.html'),'utf8');
const chart=Array.from({length:1000},(_,i)=>{const close=120+Math.sin(i/20)*3+i*.01;return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:10};});
const script=`//@version=6
strategy("Spring-forward calendar boundary", initial_capital=25000)
start = timestamp("America/New_York", 2024, 3, 10, 3, 0)
localHour = hour(time, "America/New_York")
if time == start and localHour == 3 and localHour[1] == 1
    strategy.entry("DST", strategy.long, qty=1)
if time == timestamp("UTC", 2024, 3, 10, 10, 0)
    strategy.close("DST")
plot(localHour)`;
(async()=>{
 const {scriptPolicy}=await import(pathToFileURL(path.join(dir,'cloudflare','build-page-scripts.mjs')));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium'});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'}),errors=[],feedRequests=[],external=[];
 p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),name=u.pathname;
  if(u.hostname!=='local-mtf.fixture.invalid'){external.push(u.hostname);return r.abort();}
  if(name==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
  if(name==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
  if(name==='/api/tester')return r.fulfill({json:{strategies:[],files:[],chats:[]}});
  if(name==='/md/bars'){
    const sym=u.searchParams.get('sym'),tf=u.searchParams.get('tf');
    feedRequests.push({sym,tf,from:u.searchParams.get('from'),to:u.searchParams.get('to')});
    return r.fulfill({json:{bars:chart}});
  }
  if(/^\/assets\/[\w.-]+$/.test(name)&&fs.existsSync(dir+'/out'+name))return r.fulfill({path:dir+'/out'+name});
  return r.fulfill({status:204});
 });
 await p.goto('https://local-mtf.fixture.invalid/tester');const q=s=>p.locator(s);
 await q('#tab-tools').click();await q('#toolsGrid [data-open=pineLab]').click();
 await q('#pineSource').fill(script);
 await q('#pineRun').click();
 await q('#pineInfo').filter({hasText:/1 closed execution/}).waitFor().catch(async e=>{
   console.error(await q('#pineInfo').innerText(),feedRequests,errors);throw e;
 });
 const info=await q('#pineInfo').innerText();
 await q('#openPineRunResults').click();await q('#out .verdict').waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 assert.ok(feedRequests.length>0);
 console.log('Astraea Pine editor: one closed execution from a strategy that requires the exact New York DST boundary and previous local hour, through real Run and Results UI; zero browser errors. '+info.trim());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

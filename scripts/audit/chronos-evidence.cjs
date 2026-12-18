'use strict';
// Run next to a built local site: PORT=8766 node scripts/audit/chronos-evidence.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {compareFeeds}=require('../pine-feed-check.cjs');
const origin='http://127.0.0.1:'+(process.env.PORT||8766);
(async()=>{
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true,serviceWorkers:'block'});
  await p.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.route(/\/api\/me(?:\?|$)/,r=>r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}}));
  let feed;
  await p.route(/\/md\/bars\?/,r=>{
   const params=new URL(r.request().url()).searchParams;
   const first=+params.get('from');
   const bars=Array.from({length:400},(_,i)=>({time:first+900*i,open:1990+i,high:1992+i,low:1989+i,close:1991+i,volume:100+i}));
   if(params.get('tf')==='15m')feed=bars;
   return r.fulfill({json:{bars}});
  });
  await p.goto(origin+'/backtest.html');
  await p.locator('[data-t="data"]').click();
  await p.locator('#exp-candles').click();
  assert.match(await p.locator('#exp-candles-msg').innerText(),/Load a replay first/);
  await p.getByRole('button',{name:/Load Gold replay/}).click();
  await p.waitForFunction(()=>document.querySelector('#sess-body').hidden&&document.querySelector('.replay-state')?.textContent==='Replay loaded');
  const csvFor=n=>['time,open,high,low,close,volume',...feed.slice(0,n).map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume].join(','))].join('\n');
  async function captured(expected){
   const event=p.waitForEvent('download');await p.locator('#exp-candles').click();const dl=await event;
   assert.match(dl.suggestedFilename(),/^replayed-candles-xau-15m-\d+-\d+\.csv$/);
   const report=compareFeeds(csvFor(expected),await fs.readFile(await dl.path(),'utf8'));
   assert.equal(report.aligned,true,JSON.stringify(report.firstDifference));
   assert.equal(report.sharedCandles,expected);
   assert.match(await p.locator('#exp-candles-msg').innerText(),new RegExp('^'+expected+' completed'));
  }
  await captured(300);
  await p.locator('#step').click();
  await captured(301);
  await p.locator('#undo').click();
  await captured(300);
  console.log('ChronosTrade export tracks replay and undo; no future candles shipped; all downloaded OHLC matched.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

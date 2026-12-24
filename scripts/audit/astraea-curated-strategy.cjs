'use strict';
// Built-page desktop audit with synthetic account/market. No broker or provider calls.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/tester.html','utf8');
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try {
  const page=await b.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'}), errors=[], calls=[];
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(u.hostname!=='astraea-ref.fixture.invalid')return r.abort();
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html'});
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');calls.push(a.action);return r.fulfill({json:{strategies:[],chats:[],files:[]}});
   }
   if(path==='/md/bars')return r.fulfill({json:{bars:Array.from({length:200},(_,i)=>{const close=[5,6,8,8,7,5,5,6,7,7,5,4,4,5,8,9,9,8,7,8,9,10,9,8][i%24]; return {time:1704067200+i*900,open:close,high:close+.25,low:close-.25,close,volume:20};})}});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync('out'+path))return r.fulfill({path:'out'+path});
   return r.fulfill({status:204});
  });
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto('https://astraea-ref.fixture.invalid/tester');
  async function editor(){await q('#tab-tools').click();await q('#toolsGrid [data-open="pineLab"]').click();await q('#pineSource').waitFor();}
  async function run(source,expect){
   await q('#pineSource').fill(source);await q('#pineRun').click();
   await q('#pineInfo').filter({hasText:expect}).waitFor();
  }
  async function result(){await q('#tab-test').click();await q('.run-workflow').getByRole('button',{name:'Results',exact:true}).click();}
  await page.locator('#tf').selectOption('15m');
  await editor();
  const code=`//@version=6
strategy("Curated structure check", process_orders_on_close=true)
pivot=ta.pivothigh(close, 2, 1)
inSession=not na(time("15","0000-0430:2","UTC"))
osc=ta.rci(close, 4)
if inSession and not na(pivot) and osc > 0
    strategy.entry("L", strategy.long)
if strategy.position_size > 0 and not inSession
    strategy.close("L")
plot(inSession ? pivot : na, "Pivots")
`;
  await run(code,/[1-9]\d* closed execution/);
  const report=await q('#pineInfo').innerText();
  await result();
  const event=page.waitForEvent('download');await q('#dlAllPineFills').click();
  const csv=fs.readFileSync(await (await event).path(),'utf8');
  assert.match(csv,/entry_utc,exit_utc,side,quantity,entry_price,exit_price,net_r\n[^\n]*buy,/);
  await editor();
  await q('summary').filter({hasText:'Pine library dependencies'}).click();
  await q('#pineLibraryDependencies').fill(JSON.stringify({'fixture/Rules/1':
    '//@version=6\nlibrary("Rules")\nexport const int RANK_LENGTH = 4\nexport const string SESSION = "0000-0430:2"'
  }));
  const withLibrary=code.replace('pivot=','import fixture/Rules/1 as rules\npivot=')
    .replace('"0000-0430:2"','rules.SESSION').replace('ta.rci(close, 4)','ta.rci(close, rules.RANK_LENGTH)');
  await run(withLibrary,/[1-9]\d* closed execution/);
  console.log('Exported v6 constants reached real Pine editor inputs and produced simulated fills.');
  await q('#pineLibraryDependencies').fill('//@version=6\nlibrary("Rules")\nexport const int RANK_LENGTH = 4\nexport const string SESSION = "0000-0430:2"\nplot(close)');
  await run(withLibrary,/[1-9]\d* closed execution/);
  console.log('A library pasted as plain source, demo code included, served the import.');
  const migrationCase='strategy("Version-sensitive trade")\nif bar_index % 2 == 0 and ta.cum(1) > 4 and strategy.position_size == 0\n    strategy.entry("E", strategy.long)\nif strategy.position_size > 0\n    strategy.close("E")';
  for(const [version,first] of [[5,'01:15'],[6,'02:15']]){
   await run('//@version='+version+'\n'+migrationCase,/[1-9]\d* closed execution/);
   await result();
   const e=page.waitForEvent('download');await q('#dlAllPineFills').click();
   const rows=fs.readFileSync(await (await e).path(),'utf8').split('\n');
   assert.ok(rows[1].startsWith('2024-01-01T'+first),rows[1]);
   await editor();
  }
  await run('//@version=6\nstrategy("Removed argument")\nif false\n    strategy.entry("L", strategy.long, when=true)',/when argument is not available in Pine v6/);
  console.log('Built Pine editor: version-specific rolling logic changed simulated entries as expected, and removed v6 parameters were diagnosed.');
  assert.deepEqual(errors,[]);assert.ok(!calls.some(a=>['aiCode','aiRunReview','hyperionPlan','draft','ticks'].includes(a)));
  console.log('Curated strategy in built Pine editor: '+report.trim());
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

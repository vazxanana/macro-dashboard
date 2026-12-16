// Run from repo root with Playwright and Chrome. All requests use local fixtures.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const api=require('../api/tester.js');
const values=new Map(),store={get:async k=>values.get(k),put:async(k,v)=>values.set(k,v)};
const env={ACADEMY_LLM_URL:'https://fixture.invalid',ACADEMY_LLM_MODEL:'test',ACADEMY_LLM_KEY:'test',TESTER_AI:'on',TESTER_AI_DAILY_USD:'0.1',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'5'};
const idea={rule:'cross',p:{fast:9,slow:21},side:'long',stopK:1.5,targetR:3,riskPct:.25,maxBars:50};
async function main(){
const root=process.env.TEST_BUILT==='1'?'out/':'';
const html=fs.readFileSync(root+'tester.html','utf8');
const {scriptPolicy}=await import('../cloudflare/build-page-scripts.mjs');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
for(const width of [1366,390]){
 const page=await browser.newPage({viewport:{width,height:860}});page.setDefaultTimeout(5500);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),p=url.pathname;
  if(p==='/api/me')return route.fulfill({json:{account:{u:'owner'}}});
  if(p==='/api/tester'){
    const out={setHeader(){},status(n){this.code=n;return this},json(data){this.body=data;return this}};
    await api.handle({method:request.method(),headers:{origin:url.origin,host:url.host},body:request.postData()},out,
       {env,store,draftStore:{},deps:{},account:{u:'owner'},complete:async()=>({text:JSON.stringify(idea)})});
    return route.fulfill({status:out.code,json:out.body});
  }
  if(p==='/md/bars'){
    const step={'1m':60,'5m':300,'15m':900,'1h':3600}[url.searchParams.get('tf')]||3600;
    const bars=Array.from({length:5000},(_,i)=>{const c=100+Math.sin(i/12)*8;return {time:1609459200+i*step,open:c-.1,close:c,high:c+.2,low:c-.2}});
    return route.fulfill({json:{bars}});
  }
  if(p==='/tester')return route.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html; charset=utf-8'});
  if(/^\/assets\/[\w.-]+$/.test(p)&&fs.existsSync(root+'.'+p))return route.fulfill({path:root+'.'+p});
  return route.fulfill({status:204});
 });
 await page.goto('https://aureumdesk.co.uk/tester');
 const q=s=>page.locator(s);
 await q('#run').waitFor();await q('#tf').selectOption('15m');await q('#n').selectOption('5000');
 await q('#ideaPanel summary').click();await q('#idea').fill('EMA 9/21 long');await q('#draft').click();
 await q('#applyDraft').click();assert.equal(await q('#riskPct').inputValue(),'0.25');
 await q('#run').click();await q('#dlCsv').waitFor();
 await q('#limits summary').click();await q('#challenge').click();assert.match(await q('#challengeStatus').textContent(),/active days/);
 await q('[data-replay]').first().click();await q('#exitBar').click();
 assert.match(await q('#replayStats').textContent(),/Exit/);
 await q('#improve').click();assert.match(await q('#idea').inputValue(),/training/);
 await q('#research summary').click();await q('#walk').click();await page.waitForFunction(()=>document.querySelector('#researchStatus').textContent.includes('Walk-forward'));
 await q('#searchRules').click();await page.waitForFunction(()=>!document.querySelector('#searchRules').disabled);
 console.log(width,await q('#researchStatus').textContent());
 assert.ok(/15/.test(await q('#researchStatus').textContent()));
 const download=page.waitForEvent('download');
 await q('#downloadCSharp').click();
 assert.equal((await download).suggestedFilename(),'AureumCrossSignals.cs');
 await q('#openPython').click();assert.match(await q('#pycode').inputValue(),/def indicator/);
 await page.evaluate(()=>{
   window.CPPY.run=async (code,B)=>{
     window.fixtureLength=B.length;
     return B.map((b,i)=>i%30===0?1:0);
   };
 });
 await q('#optRun').click();await q('#optOut [data-row]').first().waitFor();
 assert.equal(await page.evaluate(()=>window.fixtureLength),3500);
 await q('#name').fill('Example'+width);await q('#save').click();await q('#saved').getByText('Example'+width,{exact:false}).first().waitFor();
 await q('#rule').selectOption('sequence');assert.equal(await q('#tf').inputValue(),'1m');
 await q('#run').click();await q('#run:enabled').waitFor();
 await q('#rule').selectOption('cross');
 await q('#combine').evaluate(e=>e.closest('details').open=true);
 page.once('dialog', d=>d.accept()); await q('#combine').click();assert.match(await q('#pycode').inputValue(),/second_rule/);
 await q('#rule').selectOption('cross');
 await q('#quotes').evaluate(e=>e.closest('details').open=true);
 const csv=['time_ms,bid,ask'];
 for(let i=0;i<500;i++){const bid=100+Math.sin(i/8)*6;csv.push([1609459200000+i*60000,bid,bid+.1].join(','))}
 await q('#quotes').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(csv.join('\n'))});
 await q('#runQuotes').click();await page.waitForFunction(()=>document.querySelector('#out').textContent.includes('Local bid/ask CSV'));
 console.log('overflow',await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),'errors',errors);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 assert.deepEqual(errors,[]);
 if(width===390){
   env.TESTER_AI='off';
   await page.addInitScript(()=>{if(!window.__fixtureModel)Object.defineProperty(window,'LanguageModel',{configurable:true,value:undefined});});
   await page.reload();await page.waitForFunction(()=>document.querySelector('#aiState').textContent.includes('No AI engine'));
   assert.ok(await q('#draft').isDisabled());
   await q('#run').click();await q('#dlCsv').waitFor();
   await page.addInitScript(data=>{window.__fixtureModel=true;Object.defineProperty(window,'LanguageModel',{configurable:true,value:{
     availability:async()=>'available',create:async()=>({prompt:async()=>JSON.stringify(data),destroy(){}})
   }});},idea);
   await page.reload();await page.waitForFunction(()=>document.querySelector('#draftEngine').value==='device');
   await q('#ideaPanel summary').click();await q('#idea').fill('EMA 9/21 long');
   await q('#draft').click();await q('#applyDraft').click();assert.equal(await q('#riskPct').inputValue(),'0.25');
   assert.deepEqual(errors,[]);
 }
 await page.close();
}
}finally{await browser.close()}}
main().catch(e=>{console.error(e);process.exitCode=1})
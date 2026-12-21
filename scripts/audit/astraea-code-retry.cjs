'use strict';
// Built browser + real code route and accounting adapter; fake provider and candles.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'), {code}=require('../../api/_tester-code');
const {memoryStore}=require('../../api/_academy-store'), LLM=require('../../api/_academy-llm');
const html=fs.readFileSync('out/tester.html','utf8');
const host='astraea-code.fixture.invalid';
const script='//@version=6\nstrategy("Retry fixture")\nif bar_index % 12 == 1\n    strategy.entry("buy", strategy.long, qty=1)\nif bar_index % 12 == 6\n    strategy.close("buy")';
const env={TESTER_GEMINI_API_KEY:'fixture',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'0.1',TESTER_GEMINI_USD_PER_MTOK_OUT:'0.1'};
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 let calls=0,timeout=false,missingPaid=false;const store=memoryStore(),errors=[],external=[];
 try{
  const p=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),k=u.pathname;
   if(u.hostname!==host){external.push(u.hostname);return r.abort();}
   if(k==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
   if(k==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(k==='/api/tester'){
    const payload=JSON.parse(r.request().postData()||'{}');
    if(payload.action!=='aiCode')return r.fulfill({json:{aiCodeEnabled:!missingPaid,strategies:[],chats:[],files:[]}});
    assert.equal(Object.hasOwn(payload,'freeOnly'),false,'the paid code UI must have no free route flag');
    let status;return code(payload,env,{status(n){status=n;return this},json(body){return r.fulfill({status,json:body});}},{draftStore:store,complete:(q,d)=>LLM.complete(q,{...d,fetch:async()=>{
     calls++;if(timeout)throw new DOMException('fixture transport timeout','TimeoutError');
     const content=calls===1?'{"code":"unclosed':JSON.stringify({code:script,explanation:'Fixture accepted'});
     return new Response(JSON.stringify({choices:[{message:{content},finish_reason:'stop'}],usage:{prompt_tokens:50,completion_tokens:20}}),{status:200});
    }})});
   }
   if(k==='/md/bars')return r.fulfill({json:{bars:Array.from({length:150},(_,i)=>({time:1704067200+i*3600,open:100,high:101,low:99,close:100}))}});
   if(/^\/assets\/[\w.-]+$/.test(k)&&fs.existsSync('out'+k))return r.fulfill({path:'out'+k});
   return r.fulfill({status:204});
  });
  const q=s=>p.locator(s);
  await p.goto('https://'+host+'/tester');
  await q('#tab-tools').click();await q('#toolsGrid [data-open=aiCodePanel]').click();
  const configured=q('#aiCodePolicy').filter({hasText:'Code drafting uses configured hosted models.'});
  await configured.waitFor();
  assert.match(await configured.innerText(),/Private accounts can use free OpenRouter for drafts and explicitly shared source\. No automatic free fallback/i);
  assert.equal(await q('#aiGenerate').isEnabled(),true);
  assert.equal(await p.getByRole('checkbox',{name:/free models only/i}).count(),0);
  await q('#aiTarget').selectOption('pine:strategy');await q('#aiInstructions').fill('market structure mapping and trade supply and demand');
  await q('#aiGenerate').click();await q('#aiCodeStatus').filter({hasText:'did not contain a readable JSON object'}).waitFor();
  assert.equal(await q('#aiCodePreview').isVisible(),false);assert.equal(calls,1);
  await q('#aiGenerate').click();await q('#aiCodeStatus').filter({hasText:'Fixture accepted'}).waitFor();
  assert.equal(await q('#aiCodePreview').inputValue(),script);assert.equal(calls,2);
  await q('#aiPineCheckStatus').filter({hasText:/2 fixtures · 200 closed synthetic fills [(]0 with initial risk[)]/}).waitFor();
  assert.equal(await q('#aiApply').isVisible(),true);
  await q('#aiInstructions').fill('Market structure mapping and trade supply and demand.');
  timeout=true;
  await q('#aiGenerate').click();await q('#aiCodeStatus').filter({hasText:'No automatic provider retry'}).waitFor();
  assert.equal(await q('#aiCodePreview').isVisible(),false,'a timeout must not return a local template as AI output');
  assert.equal(await q('#aiApply').isVisible(),false);
  assert.equal(calls,3);
  missingPaid=true;
  await p.reload();
  await q('#tab-tools').click();await q('#toolsGrid [data-open=aiCodePanel]').click();
  await q('#aiCodePolicy').filter({hasText:'A hosted model must be configured and enabled for this account'}).waitFor();
  assert.equal(await q('#aiGenerate').isEnabled(),false);
  assert.equal(calls,3);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('Browser → Astraea AI route → provider fixture: malformed draft rejected, one manual retry accepted, generated Pine passed an automatic two-fixture preflight, and a paid-provider timeout stopped without a free retry or local draft. Code actions stay disabled without a configured hosted model.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

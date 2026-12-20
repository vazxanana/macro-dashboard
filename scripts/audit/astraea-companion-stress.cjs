'use strict';
// Synthetic fixture: no provider, real account, production data or live orders.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const root=process.env.TEST_BUILT==='1'?'out/':'';
const html=fs.readFileSync(root+'tester.html','utf8');
const resume='11111111-1111-4111-8111-111111111111';
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const p=await browser.newPage({viewport:{width,height:860},serviceWorkers:'block'});p.setDefaultTimeout(7500);
  const errors=[],actions=[];let releaseRestore,releaseCandles,candleCalls=0,chatSwitches=0;
  let enteredRestore,enteredCandles;
  const restoring=new Promise(r=>{enteredRestore=r;}),candleRequest=new Promise(r=>{enteredCandles=r;});
  await p.addInitScript(id=>sessionStorage.setItem('aureum-companion-active-v2:owner',id),resume);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://stress.fixture.invalid/**',async r=>{
   const u=new URL(r.request().url()),path=u.pathname;
   if(path==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
   if(path==='/api/tester'){
    const a=JSON.parse(r.request().postData()||'{}');
    if(a.action)actions.push(a.action);
    if(a.action==='companionList'){
     assert.equal(a.resume,resume);
     await new Promise(resolve=>{releaseRestore=resolve;enteredRestore();});
     return r.fulfill({json:{files:[],chats:[],resumed:{id:resume,title:'Resumed fixture',revision:2,messages:[{role:'assistant',text:'Earlier saved fixture message'}]}}});
    }
    if(a.action==='companionChatNew'){
     chatSwitches++;
     return r.fulfill({json:{chat:{id:'22222222-2222-4222-8222-222222222222',title:'New fixture chat',revision:0,messages:[]}}});
    }
    if(['hyperionPlan','aiCode','companionChatAppend'].includes(a.action))throw Error('Unexpected nonlocal request '+a.action);
    return r.fulfill({json:{strategies:[],pine:[],actions:[],revision:0,history:[]}});
   }
   if(path==='/md/bars'){
    candleCalls++;
    await new Promise(resolve=>{releaseCandles=resolve;enteredCandles();});
    const tf=u.searchParams.get('tf'),sec=({'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400,'1d':86400})[tf]||3600;
    const bars=Array.from({length:5000},(_,i)=>({time:1609459200+i*sec,open:100,high:101,low:99,close:100,volume:8}));
    return r.fulfill({json:{bars}});
   }
   if(path==='/tester')return r.fulfill({body:html,headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)},contentType:'text/html; charset=utf-8'});
   if(/^\/assets\/[\w.-]+$/.test(path)&&fs.existsSync(root+'.'+path))return r.fulfill({path:root+'.'+path});
   return r.fulfill({status:204});
  });
  const q=(s)=>p.locator(s);
  await p.goto('https://stress.fixture.invalid/tester');
  await q('#hyperionPet').click();await restoring;
  const started=Date.now();
  if(width===390)await p.evaluate(()=>{
   const panel=document.querySelector('#hyperionConsole'),body=panel.querySelector('.pet-body'),prompt=document.querySelector('#hyperionPrompt');
   const trace=[];
   window.__astraeaTailTrace=trace;
   function note(kind,details={}){trace.push({kind,ms:Math.round(performance.now()),hidden:panel.hidden,...details});if(trace.length>50)trace.shift();}
   document.querySelector('#hyperionPet').addEventListener('click',()=>note('toggle'),true);
   body.addEventListener('scroll',()=>note('body-scroll',{top:body.scrollTop,trusted:window.event?.isTrusted}),{passive:true});
   prompt.addEventListener('focus',()=>note('composer-focus'));
   prompt.addEventListener('blur',()=>note('composer-blur'));
  });
  // Burst through the actual form. Report timings describe this synthetic benchmark only.
  const burst=await p.evaluate(()=>{
   const input=document.querySelector('#hyperionPrompt'),form=document.querySelector('#hyperionForm'),pet=document.querySelector('#hyperionPet');
   const start=performance.now();
   for(let i=0;i<80;i++){
    input.value=i%2?'status':'timeframe';form.requestSubmit();
    if(i%8===0){pet.click();pet.click();}
   }
   return {ms:performance.now()-start,count:document.querySelector('#hyperionTranscript').children.length};
  });
  assert.equal(burst.count,40);
  const distanceFromTail=()=>p.evaluate(()=>{const body=document.querySelector('#hyperionConsole .pet-body');return body.scrollHeight-body.scrollTop-body.clientHeight;});
  await p.waitForFunction(()=>{const b=document.querySelector('#hyperionConsole .pet-body');return b.scrollHeight-b.scrollTop-b.clientHeight<=24;},null,{timeout:1600}).catch(async error=>{
   if(width===390)console.error('ASTRAEA_TAIL_TIMEOUT',JSON.stringify(await p.evaluate(()=>{
    const box=selector=>{
     const e=document.querySelector(selector),r=e.getBoundingClientRect(),s=getComputedStyle(e);
     return {top:r.top,bottom:r.bottom,height:r.height,client:e.clientHeight,scrollHeight:e.scrollHeight,scrollTop:e.scrollTop,display:s.display,overflowY:s.overflowY,position:s.position,overflowAnchor:s.overflowAnchor};
    };
    return {viewport:[innerWidth,innerHeight,visualViewport?.height],active:document.activeElement?.id,
     panelHidden:document.querySelector('#hyperionConsole').hidden,jumpHidden:document.querySelector('#petJumpLatest').hidden,
     count:document.querySelector('#hyperionTranscript').children.length,
     panel:box('#hyperionConsole'),body:box('#hyperionConsole .pet-body'),transcript:box('#hyperionTranscript'),
     last:box('#hyperionTranscript .pet-message:last-child'),composer:box('#hyperionForm'),trace:window.__astraeaTailTrace};
   })));
   throw error;
  });

  await q('#pineSource').evaluate(el=>{el.value='//@version=6\nstrategy("Stress fixture")\nstrategy.entry("L", strategy.long)';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await q('[data-prompt="Review Pine locally"]').click();
  assert.equal(await q('#petRunReviewedPine').isVisible(),true);
  releaseRestore();
  await q('.ac-vault-title').filter({hasText:'Resumed fixture'}).waitFor();
  assert.equal(await q('#hyperionTranscript .pet-message').count(),40,'resuming must preserve the newest bounded local replies');
  assert.match(await q('#hyperionTranscript .pet-message').last().innerText(),/Local Pine review/);
  assert.equal(await q('#petRunReviewedPine').isVisible(),true,'resume must not invalidate an exact staged local review');
  const jump=q('#petJumpLatest');if(await jump.isVisible())await jump.click();
  await q('#hyperionConsole .pet-body').evaluate(el=>{el.scrollTop=el.scrollHeight/4;el.dispatchEvent(new Event('scroll'));});
  await jump.waitFor();
  await p.evaluate(()=>{document.querySelector('#hyperionPrompt').value='Show Astraea data coverage';document.querySelector('#hyperionForm').requestSubmit();});
  await p.waitForFunction(()=>document.querySelector('#hyperionTranscript .pet-message:last-child')?.textContent.includes('No inspectable candle inputs'));
  assert.ok(await distanceFromTail()>200,'incoming local reply should not pull the reader away from earlier messages');
  await jump.click();
  await p.waitForFunction(()=>{const b=document.querySelector('#hyperionConsole .pet-body');return b.scrollHeight-b.scrollTop-b.clientHeight<=24;});
  assert.equal(await jump.isVisible(),false);
  assert.equal(await q('#hyperionPrompt').evaluate(el=>document.activeElement===el),true);


  p.once('dialog',d=>d.accept());await q('#petRunReviewedPine').click();await candleRequest;
  await p.evaluate(()=>{const form=document.querySelector('#hyperionForm'),i=document.querySelector('#hyperionPrompt');for(let n=0;n<16;n++){i.value='timeframe';form.requestSubmit();}});
  assert.equal(candleCalls,1);
  await q('button').filter({hasText:'Cancel remaining actions'}).click();releaseCandles();
  await q('#hyperionTranscript [data-role=error]').filter({hasText:/Reviewed test cancelled/}).waitFor().catch(async e=>{console.error("Status:",await q('#hyperionStatus').innerText(),"Pine:",await q('#pineInfo').textContent(),"Errors:",errors,"Calls:",candleCalls);throw e;});
  assert.equal(await q('#runList button.rn').count(),0);
  assert.equal(candleCalls,1);
  assert.equal(await q('#hyperionTranscript .pet-message').count(),40);
  await q('#hyperionClearChat').click();
  await q('.ac-vault-title').filter({hasText:'New fixture chat'}).waitFor();
  assert.equal(await q('#hyperionTranscript .pet-message').count(),0,'intentional chat switch clears temporary replies');
  assert.equal(chatSwitches,1);
  assert.deepEqual(actions.filter(x=>['hyperionPlan','aiCode','companionChatAppend'].includes(x)),[]);
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px: 80 prompts / 10 open-close cycles in ${burst.ms.toFixed(1)} ms, 40 visible messages max; restore retained local review; 16 overlapping submits during one cancelled fetch; no result or provider. Full fixture post-open ${Date.now()-started} ms.`);
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

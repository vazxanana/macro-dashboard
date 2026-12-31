'use strict';
// Exercise the global companion against synthetic browser fixtures only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=name=>fs.readFileSync((process.env.TEST_BUILT==='1'?'out/':'')+'assets/'+name,'utf8');
const host='https://desk-pet.fixture.invalid';
const setup=async(browser,opts={})=>{
 const cx=await browser.newContext({viewport:{width:1366,height:900},permissions:['clipboard-read','clipboard-write']});
 const page=await cx.newPage(), requests=[], errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let health=opts.identity||'macro',release;
 function releaseList(){return release?.();}
 await page.route(host+'/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname==='/api/me')return r.fulfill({json:{account:health?{u:health}:null}});
  if(u.pathname!=='/api/tester')return r.fulfill({contentType:'text/html',body:`<!doctype html><title>Fixture</title><body><main><input aria-label="Outside"></main><nav class="mx-context-nav"><a href="/tester">Astraea</a><a href="/macro-desk" hidden>Macro Desk</a></nav></body>`});
  const body=r.request().postDataJSON();requests.push(body);
  if(body.action==='companionList'){
   if(opts.expired)return r.fulfill({status:401,contentType:'text/html',body:'Sign in again'});
   if(opts.failList)return r.fulfill({status:503,json:{error:'Fixture vault offline'}});
   if(opts.holdList)await new Promise(resolve=>{release=resolve;});
   return r.fulfill({json:{chats:opts.resume?[{id:'one',title:'Saved'}]:[],files:[],...(opts.resume?{resumed:{id:'one',revision:2,title:'Saved',messages:[{role:'assistant',text:'Saved reply from last visit'}]}}:{})}}).catch(()=>{});
  }
  if(body.action==='companionChatNew')return r.fulfill({json:{chat:{id:'one',revision:1,messages:[{role:'user',text:body.initialMessage}]}}});
  if(body.action==='companionChatAppend'){
   if(opts.failAppend)return r.fulfill({status:503,json:{error:'Fixture save uncertainty'}});
   return r.fulfill({json:{chat:{id:'one',revision:2,messages:body.messages}}});
  }
  if(body.action==='companionChatRead')return r.fulfill({json:{chat:{id:'one',title:'Saved',revision:2,messages:[{role:'assistant',text:'Saved reply from last visit'}]}}});
  if(body.action==='companionUpload')return r.fulfill({json:{file:{name:body.name,indexed:true},chats:[],files:[{id:'one-file',name:body.name,size:4,indexed:true}]}});

  if(body.action==='hyperionPlan'){
   if(opts.slowPlan)await new Promise(r=>setTimeout(r,450));
   return r.fulfill({json:opts.plan||{reply:'Fixture planner reply',actions:[]}}).catch(()=>{});
  }
  return r.fulfill({status:400,json:{error:'Unexpected fixture request'}});
 });
 await page.goto(host+'/pro');
 if(opts.clock)await page.clock.install();
 await page.evaluate(resume=>{
   window.MX_ME=Promise.resolve({u:'macro'});
   window.AureumCompanionAvatar={make:()=>'',attach:()=>({outcome(){},start(){},finish(){},dispose(){}})};
   window.AureumPageCompanion={context:()=>({page:'X Charts',market:'XAU/USD',frame:'15m',layout:4,activeChart:2,indicators:['ema','sma'],balance:99999,accountNote:'private fixture secret'})};
   if(resume)sessionStorage.setItem('aureum-companion-active-v2:macro','one');
 },opts.resume);
 await page.addStyleTag({content:source('companion.css')});
 for(const name of ['companion-library','global-companion'])await page.addScriptTag({content:source(name+'.js')});
 await page.getByRole('button',{name:'Open Hyperion assistant'}).click();
 const input=page.getByRole('textbox',{name:'Ask Hyperion'});
 const ask=async text=>{await input.fill(text);await input.press('Enter');};
 return {cx,page,requests,errors,input,ask,releaseList,setIdentity:v=>{health=v;}};
};
(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
  let f=await setup(browser,{holdList:true,resume:true});
  await f.ask('current market and timeframe');await f.page.getByText('Market: XAU/USD · Timeframe: 15m').waitFor();
  await f.ask('show chart layout');await f.page.getByText('Chart layout: 4 charts').waitFor();
  await f.ask('active chart');await f.page.getByText('Active chart: 2',{exact:true}).waitFor();
  await f.ask('chart indicators');await f.page.getByText('Chart indicators: ema, sma').waitFor();
  f.releaseList();await f.page.getByText('Saved reply from last visit').waitFor();
  await f.page.getByText('Chart indicators: ema, sma').waitFor();
  await f.page.getByText('Tools & settings',{exact:true}).click();
  await f.page.getByRole('button',{name:'Copy latest reply'}).click();
  await f.page.getByText('Tools & settings',{exact:true}).click();
  assert.equal(await f.page.evaluate(()=>navigator.clipboard.readText()),'Chart indicators: ema, sma');
  const log=f.page.getByRole('log');
  for(let i=0;i<6;i++)await f.ask('chart layout');
  // every answer in, and its move to the newest message done, before the reader scrolls up
  await f.page.waitForFunction(()=>[...document.querySelectorAll('.ac-log .ac-message')].filter(m=>/Chart layout: 4 charts/.test(m.textContent)).length>=7);
  await log.evaluate(el=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{el.scrollTop=0;r();}))));
  await f.page.getByRole('button',{name:'Jump to latest'}).waitFor();
  await f.page.getByRole('button',{name:'Jump to latest'}).click();
  // the move to the newest message happens on the next frame, by design: wait for it, briefly
  await f.page.waitForFunction(()=>{const el=document.querySelector('.ac-log');return el===document.activeElement&&el.scrollHeight-el.scrollTop-el.clientHeight<45;},null,{timeout:2000});
  const chats=f.page.getByRole('button',{name:'Chats',exact:true});await chats.click();
  assert.equal(await chats.getAttribute('aria-pressed'),'true');
  const filter=f.page.getByRole('searchbox',{name:'Search private workspace'});
  await filter.fill('  non-matching  ');await f.page.getByText('No conversations match that search.').waitFor();
  await f.page.getByText('0 matching conversations').waitFor();
  await filter.fill('  saved  ');await f.page.getByText('1 matching conversation').waitFor();
  const saved=f.page.getByRole('button',{name:'Saved',exact:true});
  assert.equal(await saved.getAttribute('aria-current'),'true');
  const download=f.page.waitForEvent('download');await f.page.getByRole('button',{name:'Export text'}).click();
  assert.equal((await download).suggestedFilename(),'aureum-private-conversation.txt');
  assert.match(fs.readFileSync(await (await download).path(),'utf8'),/^Hyperion: Saved reply from last visit$/);
  await f.page.getByRole('textbox',{name:'Outside'}).focus();await f.page.keyboard.press('Escape');
  assert.equal(await f.input.isVisible(),false);await filter.focus();await f.page.keyboard.press('Escape');
  assert.equal(await f.input.isVisible(),true);await f.page.keyboard.press('Escape');
  assert.equal(await f.input.isVisible(),false);
  assert.deepEqual(f.requests.map(x=>x.action),['companionList','companionChatRead']);assert.deepEqual(f.errors,[]);
  await f.cx.close();

  f=await setup(browser,{holdList:true});
  await f.page.getByText('Tools & settings',{exact:true}).click();
  await f.page.getByRole('checkbox',{name:/On this page only/}).check();
  await f.page.getByText('Tools & settings',{exact:true}).click();
  await f.ask('Explain the current setup in detail');
  await f.page.getByText(/No local action matches/).waitFor();
  await f.ask('submit a live order');await f.page.getByText(/I cannot place, cancel or change orders/).waitFor();
  await f.ask('open Macro Desk');await f.page.getByText(/^Page unavailable here\./).waitFor();
  await f.ask('open Astraea');await f.page.waitForURL(host+'/tester');
  assert.deepEqual(f.requests.map(x=>x.action),['companionList']);f.releaseList();await f.cx.close();

  f=await setup(browser,{failList:true});
  await f.ask('Interpret this research scenario');
  await f.page.getByText(/Your draft is still here/).waitFor();
  assert.equal(await f.input.inputValue(),'Interpret this research scenario');
  assert.equal(f.requests.some(x=>x.action==='hyperionPlan'),false);await f.cx.close();

  f=await setup(browser,{expired:true});
  await f.ask('Interpret this research scenario');
  await f.page.getByText(/Session no longer available. Reload and sign in again/).waitFor();
  assert.equal(await f.input.inputValue(),'Interpret this research scenario');await f.cx.close();

  f=await setup(browser,{holdList:true,clock:true});
  await f.ask('Needs a private conversation');
  await f.page.waitForRequest(r=>r.url().includes('/api/tester')&&r.postDataJSON()?.action==='companionList',{timeout:1000}).catch(()=>{});

  await f.page.clock.fastForward(17000);
  await f.page.getByText(/Private workspace request timed out/).waitFor();
  assert.equal(await f.input.inputValue(),'Needs a private conversation');f.releaseList();await f.cx.close();

  f=await setup(browser,{plan:{reply:'Plan fixture',actions:[{type:'page',route:'/macro-desk'}]}});
  await f.ask('Suggest a navigation change');
  await f.page.getByText(/This destination is not available from this page or account/).waitFor();
  await f.page.getByText('Planner note (not a completed action): Plan fixture',{exact:true}).waitFor();
  assert.equal(f.page.url(),host+'/pro');
  const plan=f.requests.find(x=>x.action==='hyperionPlan');
  const ctx=JSON.parse(plan.context).activePage;
  assert.equal(ctx.layout,4);assert.equal(ctx.balance,undefined);assert.equal(ctx.accountNote,undefined);
  await f.cx.close();

  f=await setup(browser,{failAppend:true});
  await f.ask('Summarize yesterday’s hypothetical research');
  await f.page.getByText(/Message not saved: Fixture save uncertainty/).waitFor();
  await f.page.getByRole('button',{name:'Copy messages with unconfirmed saves'}).click();
  assert.match(await f.page.evaluate(()=>navigator.clipboard.readText()),/Fixture planner reply/);
  assert.equal(f.requests.filter(x=>x.action==='companionChatAppend').length,1);
  await f.page.getByRole('button',{name:'Dismiss save warning'}).click();
  assert.equal(await f.page.getByRole('button',{name:'Copy messages with unconfirmed saves'}).isVisible(),false);
  await f.page.getByRole('button',{name:'Library',exact:true}).click();
  await f.page.locator('.ac-vault input[type=file]').setInputFiles([
   {name:'fixture-too-large.txt',mimeType:'text/plain',buffer:Buffer.alloc(4*1024*1024+1,65)},
   {name:'fixture-small.txt',mimeType:'text/plain',buffer:Buffer.from('test')}
  ]);
  await f.page.getByText(/1 stored; 1 not confirmed.*fixture-too-large/).waitFor();
  assert.deepEqual(f.requests.filter(x=>x.action==='companionUpload').map(x=>x.name),['fixture-small.txt']);
  const picker=f.page.locator('.ac-vault input[type=file]');assert.equal(await picker.inputValue(),'');
  await f.cx.close();

  f=await setup(browser,{slowPlan:true,plan:{reply:'Late plan',actions:[{type:'page',route:'/tester'}]}});
  await f.ask('Propose next actions');
  await f.page.getByRole('button',{name:'Stop planning'}).waitFor();
  f.setIdentity('owner');
  await f.page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    if(!document.getElementById('aureumCompanion').hidden)throw Error('Restored panel was not concealed');
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await f.page.locator('#aureumCompanion').waitFor({state:'detached'});
  assert.equal(f.page.url(),host+'/pro');assert.deepEqual(f.errors,[]);
  await f.cx.close();
  console.log('PASS local facts and navigation, restored messages, copy, scroll, Escape scope, draft recovery, context privacy, and late-plan invalidation.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

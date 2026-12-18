'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const root=process.env.TEST_BUILT==='1'?'out/':'';
(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
 for(const width of [1366,390]){
  const page=await browser.newPage({viewport:{width,height:850}});
  const requests=[],errors=[];
  let release,started;
  const waiting=new Promise(r=>{started=r;});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://throughput-fixture.invalid/**',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/pro')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture page</title><body></body>'});
   if(url.pathname!=='/api/tester')return route.abort();
   const body=route.request().postDataJSON();requests.push(body);
   if(body.action==='companionList'){
    await new Promise(r=>{release=r;started();});
    return route.fulfill({json:{chats:[],files:[]}});
   }
   return route.fulfill({status:503,json:{error:'Unexpected fixture request'}});
  });
  await page.goto('https://throughput-fixture.invalid/pro');
  await page.evaluate(()=>{
   window.MX_ME=Promise.resolve({u:'macro'});
   window.AureumCompanionAvatar={make:()=>'',attach:()=>({outcome(){}})};
   window.AureumPageCompanion={context:()=>({market:'XAU/USD',frame:'15m'})};
  });
  for(const name of ['companion-library','global-companion'])await page.addScriptTag({content:fs.readFileSync(root+'assets/'+name+'.js','utf8')});
  await page.getByRole('button',{name:'Open Hyperion assistant'}).click();
  await waiting;
  const prompt=page.getByRole('textbox',{name:'Ask Hyperion'});
  async function ask(text,reply){
   await prompt.fill(text);await prompt.press('Enter');await page.getByText(reply,{exact:true}).waitFor({timeout:4000});
  }
  await ask('current market and timeframe','Market: XAU/USD · Timeframe: 15m');
  await ask('status','No verified task has completed on this page.');
  assert.deepEqual(requests.map(x=>x.action),['companionList']);
  assert.deepEqual(errors,[]);
  release();
  await page.close();
  console.log('PASS held storage, immediate market/timeframe and status, no chat/model writes at '+width+'px');
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

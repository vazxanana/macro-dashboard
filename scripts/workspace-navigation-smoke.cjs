'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const routes={'/markets':'markets','/macro-desk':'macro-desk','/':'index','/live':'live','/backtest':'backtest','/pro':'charts-pro','/edge-lab.html':'edge-lab','/tester':'tester'};
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:1440,height:860},reducedMotion:'reduce'});
  page.setDefaultTimeout(5500);
  let member={role:'owner',u:'owner',name:'Test'},chat=null,writes=0,plans=0;
  const dir=process.env.ASTRAEA_SCREENSHOTS;
  if(dir)fs.mkdirSync(dir,{recursive:true});
  await page.route('**/*',async r=>{
   const url=new URL(r.request().url()),path=url.pathname;
   if(url.origin!=='https://workspace.test')return r.abort();
   if(path==='/api/me')return r.fulfill({json:{account:member}});
   if(path==='/api/tester'){
    const b=r.request().postDataJSON()||{};
    if(b.action==='companionList')return r.fulfill({json:{chats:chat?[chat]:[],files:[],resumed:b.resume===chat?.id?chat:null}});
    if(b.action==='companionChatNew'){chat={id:'fixture',title:'Draft',revision:0,messages:[]};return r.fulfill({json:{chat}});}
    if(b.action==='companionChatAppend'){writes++;assert.equal(b.revision,chat.revision);chat.messages.push(...b.messages);chat.title='New';chat.revision++;return r.fulfill({json:{chat}});}
    if(b.action==='hyperionPlan')plans++;
   }
   const file=routes[path]?'out/'+routes[path]+'.html':/^\/assets\/[a-zA-Z0-9._/-]+$/.test(path)?'out'+path:null;
   if(file&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   return r.fulfill({status:404,json:{}});
  });
  const visit=async path=>page.goto('https://workspace.test'+path,{waitUntil:'domcontentloaded'});
  await visit('/markets');
  const bar=page.locator('#mx-markets-context');
  await bar.waitFor();
  await bar.locator('a').first().focus();await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.activeElement.pathname),'/macro-desk');
  await page.locator('#aureumCompanion .ac-pet').click();
  await page.locator('#aureumCompanion textarea').fill('What can you see?');
  await page.locator('#aureumCompanion textarea').press('Enter');
  await page.locator('.ac-message[data-role="assistant"]').filter({hasText:'Markets'}).waitFor();
  await page.locator('#aureumCompanion .ac-head button').click();
  await page.waitForFunction(()=>document.querySelector('.ac-vault-title').textContent==='New');
  assert.equal(plans,0);assert.equal(writes,1);assert.equal(chat.messages.length,2);
  await bar.locator('a').last().click();await page.waitForURL('**/macro-desk');
  await page.locator('#mx-markets-context a[aria-current="page"]').filter({hasText:'Macro desk'}).waitFor();
  assert.ok(await page.locator('header.top .mx-context-parent-current').isVisible());
  for(const path of Object.keys(routes)){
   console.log('Checking built shell',path);
   await page.setViewportSize({width:1440,height:860});await visit(path);
   await page.waitForFunction(()=>getComputedStyle(document.body).getPropertyValue('--mx-edge').trim()!=='');
   if(path==='/markets')await bar.waitFor();
   if(path==='/'){
    await page.locator('header.top .hdr-sw.hz-on').waitFor({state:'attached'});
    console.log('Desk links',await page.locator('header.top nav.hdr-sw').innerText());
   }
   if(dir)await page.screenshot({path:dir+'/workspace-'+routes[path]+'.png'});
   await page.setViewportSize({width:390,height:844});
   assert.equal(await page.locator('header.top .mx-context-child:visible,.mx-context-nav:visible').count(),0);
   if(path==='/markets'||path==='/macro-desk'){
    const nav=page.locator('header.top .hdr-sw');
    await nav.waitFor();
    assert.ok(await nav.evaluate(n=>n.getBoundingClientRect().right<=innerWidth+1));
    assert.ok(await nav.locator('a[href="/macro-desk"]').isVisible());
   }
  }
  member={role:'viewer',u:'viewer',perms:{macro:false}};
  await visit('/markets');await page.waitForFunction(()=>document.documentElement.dataset.signed==='in');
  assert.equal(await page.locator('#mx-markets-context:visible,#aureumCompanion,header.top a[href="/macro-desk"]:visible').count(),0);
  console.log('Built routes, permissions, keyboard, local pet and single batched save passed');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

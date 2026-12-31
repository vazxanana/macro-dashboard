'use strict';
const assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const host='http://127.0.0.1:'+(process.env.PORT||8766);

(async()=>{
 const bin=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(bin?{executablePath:bin}:{});
 try{
 for(const [path,width,account] of [
  ['markets.html',1366,null],['markets.html',390,null],
  ['edge-lab.html',1366,{u:'owner',role:'owner'}],['edge-lab.html',390,{u:'owner',role:'owner'}],
  ['edge-lab.html',390,{u:'public',role:'public',perms:{macro:false}}],['live.html',390,null],
 ]){
  const narrow=width===390;
  const p=await browser.newPage({viewport:{width,height:900},hasTouch:narrow,serviceWorkers:'block'});
  p.setDefaultTimeout(9000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let post=0;
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==host)return r.abort();
   if(u.pathname==='/api/me')return r.fulfill({json:{account}});
   if(u.pathname==='/api/profile')return r.fulfill({json:{name:account?.u}});
   if(u.pathname.startsWith('/api/')){if(r.request().method()==='POST'&&!pulse(u.pathname))post++;return r.fulfill({json:{}});}
   if(u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
   return r.continue();
  });
  const q=s=>p.locator(s),menu=q('.mx-sections-toggle'),desktop=q('.mx-launch-desktop'),mobile=q('.mx-launch-mobile'),dlg=q('#mx-workspaces'),input=q('#mx-launch-query'),items=q('.mx-launch-results');
  await p.goto(host+'/'+path,{waitUntil:'domcontentloaded'});
  await q('html[data-signed="'+(account?'in':'out')+'"]').waitFor({state:'attached'});
  await dlg.waitFor({state:'attached'});
  if(path==='live.html'){
   assert.equal(await menu.isVisible(),false);assert.equal(await desktop.isVisible(),false);assert.equal(await mobile.isVisible(),false);
   await p.keyboard.press('Alt+k');assert.equal(await dlg.isVisible(),false);
  }else{
   const opener=narrow?menu:desktop;
   async function open(){if(narrow){await menu.tap();await mobile.tap();}else await desktop.click();await dlg.waitFor();assert.equal(await input.evaluate(e=>document.activeElement===e),true);}
   await open();
   const box=await dlg.boundingBox(); assert.ok(box.width<=width&&box.x>=0);
   const assetNames=await items.locator('a').allTextContents();
   await p.keyboard.press('ArrowDown');
   await p.keyboard.press('End');
   assert.equal(await items.locator('.mx-launch-result').last().evaluate(el=>el===document.activeElement),true);
   await p.keyboard.press('Home');
   assert.equal(await items.locator('.mx-launch-result').first().evaluate(el=>el===document.activeElement),true);
   await p.keyboard.press('ArrowUp');
   if(account?.role==='owner'){
    for(const label of ['Desk','Markets','Astraea','Journal'])assert.ok(assetNames.some(x=>x.startsWith(label)),label);
    await input.fill('pine-editor');
    assert.equal(await items.getByRole('link').count(),1);
    await input.fill('píne editor');
    assert.equal(await items.getByRole('link').count(),1);
    await p.keyboard.press('ArrowDown');assert.match(await q(':focus').textContent(),/Astraea/);
    await p.keyboard.press('ArrowUp');assert.equal(await input.evaluate(e=>document.activeElement===e),true);
    // Simulate an existing navigation permission gate changing while open.
    await q('[data-tester]').first().evaluate(a=>{a.hidden=true;});
    await dlg.getByText('No matching pages or actions.').waitFor();
    assert.equal(await items.getByRole('link').count(),0);
   }else{
    for(const label of ['Macro','Astraea','Journal'])assert.ok(!assetNames.some(x=>x.startsWith(label)),label);
    await input.fill('no-such-workspace');await dlg.getByText('No matching pages or actions.').waitFor();
   }
   await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
   await p.waitForFunction(selector=>document.activeElement===document.querySelector(selector),narrow?'.mx-sections-toggle':'.mx-launch-desktop');
   await p.keyboard.press('Alt+k');await dlg.waitFor();
   if(path==='markets.html'&&!narrow){
    await input.fill('find a market');
    await items.getByRole('button',{name:/Find a market/}).waitFor();
    await p.keyboard.press('Enter');await dlg.waitFor({state:'hidden'});
    await p.waitForFunction(()=>document.activeElement===document.querySelector('#q'));
   }else await p.keyboard.press('Escape');
   assert.equal(post,0); // selecting a workspace never sends an action
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',path,width,account?.role||'guest','search, keyboard/touch, and permission gate');
  await p.close();
 }
 // One browser is shared across fresh GET /api/me responses for different accounts.
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();
 let me={u:'owner',role:'owner'};
 let writes=0;
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin!==host)return r.abort();
  if(u.pathname==='/api/me')return r.fulfill({json:{account:me}});
  if(u.pathname.startsWith('/api/')){if(r.request().method()==='POST'&&!pulse(u.pathname))writes++;return r.fulfill({json:{}});}
  if(u.pathname.startsWith('/md/'))return r.fulfill({json:{}});
  return r.continue();
 });
 const modal=page.locator('#mx-workspaces');
 const list=modal.locator('ul');
 const all=modal.getByRole('button',{name:'All',exact:true});
 const starred=modal.getByRole('button',{name:'Starred',exact:true});
 const star=name=>list.getByRole('button',{name:'Star '+name,exact:true});
 async function go(path){
  await page.goto(host+'/'+path,{waitUntil:'domcontentloaded'});
  await page.locator('html[data-signed="'+(me?'in':'out')+'"]').waitFor({state:'attached'});
  await page.locator('.mx-sections-toggle').tap();
  await page.locator('.mx-launch-mobile').tap();
  await modal.waitFor();
 }
 await go('edge-lab.html');
 const astraea=star('Astraea');
 const tapTarget=await astraea.evaluate(e=>[e.offsetWidth,e.offsetHeight]);
 assert.ok(tapTarget.every(size=>size>=44),JSON.stringify(tapTarget));
 await astraea.tap();
 assert.equal(await astraea.getAttribute('aria-pressed'),'true');
 await modal.getByText('Astraea added to Starred.',{exact:true}).waitFor();
 assert.match(await modal.locator('.mx-launch-count').textContent(),/matches/);
 assert.equal(await astraea.evaluate(e=>document.activeElement===e),true);
 await star('Markets').tap();
 await starred.tap();
 assert.equal(await list.getByRole('link').count(),2);
 assert.equal(await page.evaluate(()=>localStorage.getItem('mx.workspace-stars.v1:owner')),'["astraea","markets"]');
 await go('markets.html');
 const recent=modal.getByRole('button',{name:'Recent',exact:true});
 await recent.tap();
 assert.equal(await list.getByRole('link').count(),1);
 assert.match(await list.getByRole('link').first().textContent(),/^Markets/);
 await modal.getByRole('button',{name:'Clear recent workspaces'}).tap();
 await modal.getByText('Recent workspaces cleared on this device.',{exact:true}).waitFor();
 await modal.getByText('No recent workspaces available here.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('mx.workspace-recent.v1:owner')),null);
 await modal.getByRole('button',{name:'Here',exact:true}).tap();
 assert.equal(await list.getByRole('link').count(),0);
 await list.getByRole('button',{name:/Find a market/}).waitFor();
 await starred.tap();
 assert.equal(await list.getByRole('link').count(),2);
 // A saved destination cannot override a current link permission.
 await page.locator('[data-tester]').first().evaluate(a=>{a.hidden=true;});
 await astraea.waitFor({state:'detached'});
 assert.equal(await list.getByRole('link').count(),1);
 await star('Markets').tap();
 assert.equal(await list.getByRole('link').count(),0);
 assert.equal(await starred.evaluate(e=>document.activeElement===e),true);
 assert.equal(await page.evaluate(()=>localStorage.getItem('mx.workspace-stars.v1:owner')),'["astraea"]');
 me={u:'fred',role:'reviewer'};
 await go('markets.html');
 // Fred can open Astraea, but cannot see the previous user's choice.
 await starred.tap();
 await modal.getByText('No starred workspaces available here.',{exact:false}).waitFor();
 await all.tap();
 assert.equal(await astraea.getAttribute('aria-pressed'),'false');
 await star('Desk').tap();
 assert.equal(await page.evaluate(()=>localStorage.getItem('mx.workspace-stars.v1:fred')),'["desk"]');
 me=null;
 await go('markets.html');
 assert.equal(await starred.count(),0);
 assert.equal(await list.locator('.mx-launch-star').count(),0);
 assert.equal(writes,0);
 await context.close();
 console.log('PASS cross-page workspace shortcuts persist by verified account; guest, permission changes and focus are safe');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

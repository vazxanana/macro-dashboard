'use strict';
const assert=require('node:assert/strict');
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
   if(u.pathname.startsWith('/api/')){if(r.request().method()==='POST')post++;return r.fulfill({json:{}});}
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
   if(account?.role==='owner'){
    for(const label of ['Desk','Markets','Astraea','Live'])assert.ok(assetNames.some(x=>x.startsWith(label)),label);
    await input.fill('pine editor');
    assert.equal(await items.getByRole('link').count(),1);
    await p.keyboard.press('ArrowDown');assert.match(await q(':focus').textContent(),/Astraea/);
    await p.keyboard.press('ArrowUp');assert.equal(await input.evaluate(e=>document.activeElement===e),true);
    // Simulate an existing navigation permission gate changing while open.
    await q('[data-tester]').first().evaluate(a=>{a.hidden=true;});
    await dlg.getByText('No matching pages or actions.').waitFor();
    assert.equal(await items.getByRole('link').count(),0);
   }else{
    for(const label of ['Macro','Astraea','Live'])assert.ok(!assetNames.some(x=>x.startsWith(label)),label);
    await input.fill('no-such-workspace');await dlg.getByText('No matching pages or actions.').waitFor();
   }
   await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
   assert.equal(await opener.evaluate(e=>document.activeElement===e),true);
   await p.keyboard.press('Alt+k');await dlg.waitFor();
   if(path==='markets.html'&&!narrow){
    await input.fill('find a market');
    await items.getByRole('button',{name:/Find a market/}).waitFor();
    await p.keyboard.press('Enter');await dlg.waitFor({state:'hidden'});
    assert.equal(await q('#q').evaluate(e=>document.activeElement===e),true);
   }else await p.keyboard.press('Escape');
   assert.equal(post,0); // selecting a workspace never sends an action
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',path,width,account?.role||'guest','search, keyboard/touch, and permission gate');
  await p.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

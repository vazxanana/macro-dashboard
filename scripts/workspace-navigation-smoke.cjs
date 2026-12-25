'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const routes={'/markets':'markets','/macro-desk':'macro-desk','/':'index','/live':'live','/backtest':'backtest','/pro':'charts-pro','/edge-lab.html':'edge-lab','/tester':'tester'};
(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:860},reducedMotion:'reduce'});
  page.setDefaultTimeout(5500);
  let member={role:'owner',u:'owner',name:'Test'},chat=null,creates=0,writes=0,plans=0;
  const dir=process.env.ASTRAEA_SCREENSHOTS;
  if(dir)fs.mkdirSync(dir,{recursive:true});
  await page.route('**/*',async r=>{
   const url=new URL(r.request().url()),path=url.pathname;
   if(url.origin!=='https://workspace.test')return r.abort();
   if(path==='/api/me')return r.fulfill({json:{account:member}});
   if(path==='/api/tester'){
    const b=r.request().postDataJSON()||{};
    if(b.action==='companionList')return r.fulfill({json:{chats:chat?[chat]:[],files:[],resumed:b.resume===chat?.id?chat:null}});
    if(b.action==='companionChatNew'){creates++;assert.ok(['Explain the market workspace in more detail','open Macro Desk'].includes(b.initialMessage));chat={id:'fixture',title:'Draft',revision:1,messages:[{role:'user',text:b.initialMessage}]};return r.fulfill({json:{chat}});}
    if(b.action==='companionChatAppend'){writes++;assert.equal(b.revision,chat.revision);chat.messages.push(...b.messages);chat.title='New';chat.revision++;return r.fulfill({json:{chat}});}
    if(b.action==='hyperionPlan'){plans++;assert.doesNotMatch(b.context,/What can you see/);return r.fulfill({json:{reply:'Fixture market workspace explanation.',actions:[]}});}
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
  assert.equal(plans,0);assert.equal(creates,0);assert.equal(writes,0);assert.equal(chat,null);
  await page.locator('#aureumCompanion textarea').fill('Explain the market workspace in more detail');
  await page.locator('#aureumCompanion textarea').press('Enter');
  await page.getByText('Fixture market workspace explanation.',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.ac-vault-title').textContent==='New');
  assert.equal(plans,1);assert.equal(creates,1);assert.equal(writes,1);
  assert.deepEqual(chat.messages.map(m=>[m.role,m.text]),[
   ['user','Explain the market workspace in more detail'],['assistant','Fixture market workspace explanation.']
  ]);
  await page.locator('#aureumCompanion .ac-head').getByRole('button',{name:'Minimise',exact:true}).click();
  await bar.locator('a').last().click();await page.waitForURL('**/macro-desk');
  await page.locator('#mx-markets-context a[aria-current="page"]').filter({hasText:'Macro desk'}).waitFor();
  assert.ok(await page.locator('header.top .mx-context-parent-current').isVisible());
  for(const path of Object.keys(routes)){
   console.log('Checking built shell',path);
   await page.setViewportSize({width:1440,height:860});await visit(path);
   await page.waitForFunction(()=>document.body&&getComputedStyle(document.body).getPropertyValue('--mx-edge').trim()!=='');
   if(path==='/markets')await bar.waitFor();
   if(path==='/'){
    await page.locator('header.top .hdr-sw.hz-on').waitFor({state:'attached'});
    console.log('Desk links',await page.locator('header.top nav.hdr-sw').innerText());
   }
   if(dir)await page.screenshot({path:dir+'/workspace-'+routes[path]+'.png'});
   await page.setViewportSize({width:390,height:844});
   // The CSS breakpoint and the MatchMedia change listener need not settle on
   // the same frame. Verify the app has switched to the actual mobile state.
   await page.waitForFunction(()=>matchMedia('(max-width:1179px)').matches
     && !document.querySelector('header.top .mx-context-child,header.top .mx-context-parent-current,.mx-context-nav:not([hidden])'));
   assert.equal(await page.locator('header.top .mx-context-child:visible,.mx-context-nav:visible').count(),0);
   if(path==='/markets'||path==='/macro-desk'){
    const nav=page.locator('header.top .hdr-sw');
    const sections=page.getByRole('button',{name:'Sections',exact:true});
    await sections.waitFor();
    assert.equal(await sections.getAttribute('aria-expanded'),'false');
    assert.equal(await nav.isVisible(),false);
    await sections.click();
    await nav.waitFor();
    assert.ok(await nav.evaluate(n=>{const box=n.getBoundingClientRect();return box.left>=0&&box.right<=innerWidth+1;}));
    assert.ok(await nav.locator('a[href="/macro-desk"]').isVisible());
    await page.keyboard.press('Escape');
    await nav.waitFor({state:'hidden'});
   }
  }
  // Review the actual avatars on the same plain background at high resolution.
  if(dir){
   await page.goto('about:blank');await page.addStyleTag({path:'out/assets/companion.css'});await page.addScriptTag({path:'out/assets/companion-avatar.js'});
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.setViewportSize({width:1000,height:650});
   await page.evaluate(()=>{
    document.body.replaceChildren();
    document.body.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);background:#10131a!important;height:650px;overflow:hidden';
    for(const mode of ['idle','thinking'])for(const kind of ['saturn','hyperion','atassa']){
     const root=document.createElement('div'),pet=document.createElement('button'),panel=document.createElement('div');
     root.dataset.companion=kind;panel.hidden=true;
     pet.style.cssText='width:265px;height:265px;padding:0;border:0;background:transparent!important';
     pet.innerHTML=window.AureumCompanionAvatar.make(kind==='atassa'?kind:kind==='saturn');
     root.style.cssText='display:grid;place-items:center';
     root.append(pet,panel);document.body.append(root);
     const moods=window.AureumCompanionAvatar.attach(root,pet,panel);
     if(mode==='thinking'){root.dataset.working='true';moods.start();}
    }
   });
   await page.waitForTimeout(720);await page.screenshot({path:dir+'/companion-states.png'});
  }
  // A collapsed, authorised mobile menu must not turn a simple local
  // navigation command into a model request.
  await page.setViewportSize({width:390,height:844});await visit('/markets');
  const collapsedSections=page.getByRole('button',{name:'Sections',exact:true});
  await collapsedSections.waitFor();
  assert.equal(await collapsedSections.getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('header.top .hdr-sw').isVisible(),false);
  const plansBeforeMobileNavigation=plans;
  await page.locator('#aureumCompanion .ac-pet').click();
  await page.locator('#aureumCompanion textarea').fill('open Macro Desk');
  await page.locator('#aureumCompanion textarea').press('Enter');
  await page.waitForURL('**/macro-desk');
  assert.equal(plans,plansBeforeMobileNavigation);
  member={role:'viewer',u:'viewer',perms:{macro:false}};
  await visit('/markets');await page.waitForFunction(()=>document.documentElement.dataset.signed==='in');
  const viewerSections=page.getByRole('button',{name:'Sections',exact:true});
  await viewerSections.click();
  await page.locator('header.top .hdr-sw').waitFor();
  assert.equal(await page.locator('#mx-markets-context:visible,#aureumCompanion,header.top a[href="/macro-desk"]:visible').count(),0);
  console.log('Built routes, permissions, keyboard, transient local reply and persisted planner reply passed');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

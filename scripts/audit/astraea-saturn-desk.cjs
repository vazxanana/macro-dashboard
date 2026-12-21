'use strict';
// Built Astraea, synthetic owner/chat/library fixtures only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const host='https://saturn-desk.fixture.invalid';
const html=fs.readFileSync('out/tester.html','utf8');
const resume='11111111-1111-4111-8111-111111111111';
const messages=Array.from({length:18},(_,i)=>({role:i%2?'user':'assistant',text:'Research thread '+(i+1)+': '+('Historical simulation evidence is separate from execution. ').repeat(7)}))
 .concat({role:'assistant',text:'Final saved response. The whole response must be above the composer.'});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 try{
  for(const [width,height] of [[1280,720],[1440,900],[390,860],[390,525]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'}),calls=[],errors=[];
   page.setDefaultTimeout(7500);
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(id=>sessionStorage.setItem('aureum-companion-active-v2:owner',id),resume);
   await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),p=url.pathname;
    if(url.origin!==host)return r.abort();
    if(p==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
    if(p==='/api/me')return r.fulfill({json:{account:{u:'owner'}}});
    if(p==='/api/tester'){
     const a=JSON.parse(r.request().postData()||'{}');
     calls.push(a.action);
     if(a.action==='companionList')return r.fulfill({json:{chats:[],files:[{id:'one-file',name:'Fixture method.txt',size:200,indexed:true},{id:'other-file',name:'Other notes.pdf',size:500,indexed:false}],resumed:{id:resume,title:'Synthetic saved research',revision:2,messages}}});
     if(a.action==='companionEvidence'){
      assert.equal(a.prompt,'simulated fills');assert.equal(a.fileId,'one-file');
      return r.fulfill({json:{references:[{file:'Fixture method.txt',excerpt:'Indexed local excerpt: fills are simulated, and the final reply remains readable.',offset:10}]}});
     }
     if(a.action==='companionChatAppend')return r.fulfill({json:{chat:{id:resume,revision:3,messages:a.messages}}});
     return r.fulfill({json:{strategies:[],pine:[],actions:[],revision:0,history:[]}});
    }
    if(/^\/assets\/[\w./-]+$/.test(p)&&fs.existsSync('out'+p))return r.fulfill({path:'out'+p});
    return r.fulfill({status:204});
   });
   const q=s=>page.locator(s);
   await page.goto(host+'/tester');
   const pet=q('#hyperionPet');
   assert.equal((await pet.boundingBox()).width,width===390?127.75:171.5);
   assert.equal(await pet.locator('.ac-disk').count(),1,'original tilted rings remain');
   assert.equal(await pet.locator('.ac-swirl,.ac-eddies').count(),0,'closed Saturn has no vortex');
   await pet.click();
   assert.equal((await pet.boundingBox()).width,44,'open Saturn leaves space for its conversation');
   await q('.ac-vault-title').filter({hasText:'Synthetic saved research'}).waitFor();
   const panel=q('#hyperionConsole'),body=q('#hyperionConsole .pet-body'),form=q('#hyperionForm'),prompt=q('#hyperionPrompt'),tail=q('#hyperionTranscript .pet-message').last();
   await tail.filter({hasText:'Final saved response'}).waitFor({state:'attached'});
   if(width===390){
    assert.equal(await panel.getAttribute('data-saturn-desk'),null);
    assert.ok(await form.evaluate(e=>e.closest('.pet-body')));
    assert.equal(await q('.ac-mood-play').isVisible(),true);
    const box=await panel.boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,'open mobile panel stays inside a compact viewport');
    assert.ok((await body.boundingBox()).height>100,'open mobile transcript is usable');
    await q('#hyperionClose').click();
    assert.equal(await panel.isHidden(),true);
    assert.equal(await pet.evaluate(e=>e===document.activeElement),true);
    assert.equal((await pet.boundingBox()).width,127.75);
    assert.deepEqual(errors,[]);
    continue;
   }
   assert.equal(await panel.getAttribute('data-saturn-desk'),'true');
   assert.equal(await form.evaluate(e=>e.closest('.pet-body')),null);
   assert.equal(await q('.ac-mood-play').isHidden(),true);
   assert.ok((await body.boundingBox()).height>155,'transcript has useful height');
   await tail.scrollIntoViewIfNeeded();
   const [tailRect,formRect,bodyRect]=await Promise.all([tail.boundingBox(),form.boundingBox(),body.boundingBox()]);
   assert.ok(tailRect.y>=bodyRect.y&&tailRect.y+tailRect.height<=formRect.y,'last reply is fully visible above the composer');
   const originalFormY=formRect.y;
   await body.evaluate(e=>e.scrollTop=0);
   await q('#petJumpLatest').waitFor();
   assert.ok(Math.abs((await form.boundingBox()).y-originalFormY)<1,'scrolling replies never moves the composer');
   await q('#petJumpLatest').click();
   assert.equal(await prompt.evaluate(e=>e===document.activeElement),true);
   await page.waitForFunction(()=>{const e=document.querySelector('#hyperionConsole .pet-body');return e.scrollHeight-e.scrollTop-e.clientHeight<=24;});
   const more=q('.saturn-desk-summary');
   await more.focus();await page.keyboard.press('Enter');assert.equal(await q('.ac-mood-play').isVisible(),true);
   await q('.ac-motion').click();assert.equal(await q('.ac-motion').getAttribute('aria-pressed'),'true');
   await page.keyboard.press('Escape');assert.equal(await more.evaluate(e=>e===document.activeElement),true);
   assert.equal(await q('.ac-mood-play').isHidden(),true);
   const library=q('#hyperionConsole .ac-vault-bar').getByRole('button',{name:'Library'});
   await library.click();
   assert.equal(await library.getAttribute('aria-expanded'),'true');
   assert.equal(await q('[aria-label="Search private workspace"]').evaluate(e=>e===document.activeElement),true);
   assert.ok((await body.boundingBox()).height>75,'the bounded library leaves a usable transcript');
   await prompt.fill('check the document');await q('#hyperionForm button[type=submit]').click();
   await q('.ac-vault-status').getByText(/Choose which private document/).waitFor();
   assert.ok(!calls.includes('companionEvidence'),'ambiguous request cannot pick an arbitrary document');
   await q('[aria-label="Document to review"]').selectOption('one-file');
   await q('[aria-label="Search indexed document text"]').fill('simulated fills');
   await q('#hyperionConsole').getByRole('button',{name:'Review indexed text'}).click();
   const excerpts=q('#hyperionConsole [aria-label="Private Library excerpts"]');
   await excerpts.getByText('Fixture method.txt').waitFor();
   assert.equal(await excerpts.evaluate(e=>e===document.activeElement),true);
   assert.equal(await q('#hyperionTranscript').getByText(/Indexed local excerpt/).count(),0,'private excerpts do not leak into chat');
   await page.keyboard.press('Escape');
   assert.equal(await library.getAttribute('aria-expanded'),'false');
   assert.equal(await library.evaluate(e=>e===document.activeElement),true);
   await prompt.fill('Unsubmitted draft');
   await page.setViewportSize({width:390,height:860});
   await q('#hyperionConsole:not([data-saturn-desk])').waitFor();
   assert.equal(await prompt.inputValue(),'Unsubmitted draft');
   await page.setViewportSize({width,height});
   await q('#hyperionConsole[data-saturn-desk]').waitFor();
   assert.equal(await prompt.inputValue(),'Unsubmitted draft');
   await prompt.fill('');
   await tail.scrollIntoViewIfNeeded();
   if(process.env.SATURN_SCREENSHOTS)await page.screenshot({path:path.join(process.env.SATURN_SCREENSHOTS,'saturn-desk-'+width+'.png')});
   await prompt.focus();await page.keyboard.press('Escape');
   assert.equal(await panel.isHidden(),true);
   assert.equal(await q('#hyperionPet').evaluate(e=>e===document.activeElement),true);
   assert.ok(!calls.some(a=>['hyperionPlan','aiCode','aiRunReview','companionUpload','companionChatAppend'].includes(a)));
   assert.deepEqual(errors,[]);
   console.log(width+'px: fixed composer, readable tail, independent scroll, FX, library evidence keyboard focus and preserved draft.');
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';
// Built Astraea plus the real private-storage service and a disposable in-memory store.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {service}=require('../../api/_companion-library.js');
const html=fs.readFileSync('out/tester.html','utf8');
const host='https://saturn-library.fixture.invalid';
const sharedId='22222222-2222-4222-8222-222222222222';
const ownerFile={id:sharedId,name:'Owner strategy notes.txt',type:'text/plain',size:50,at:'2026-01-01T00:00:00Z',text:'Owner-only synthetic note. Gap rules are experimental.'};
const macroFile={...ownerFile,name:'Macro-only fixture.txt',text:'Macro account private synthetic content'};
const fredFile={...ownerFile,name:'Fred-only fixture.txt',text:'Fred account private synthetic content'};
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 const stored=new Map(),reads=[];
 for(const [u,file] of [['owner',ownerFile],['macro',macroFile],['fred',fredFile]])stored.set('companion/'+u+'/index.json',{files:[file],chats:[]});
 const companionStore={get:async k=>{reads.push(k);return stored.has(k)?{value:structuredClone(stored.get(k)),etag:'fixture'}:null;}};
 try{
  for(const [width,height] of [[1366,860],[390,860]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'}),calls=[],errors=[];
   let identity='owner',hold=null,fail=false;
   page.setDefaultTimeout(7500);
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>sessionStorage.setItem('aureum-companion-active-v2:owner','chat-draft-sentinel'));
   await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),p=url.pathname;
    if(url.origin!==host)return r.abort();
    if(p==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
    if(p==='/api/me')return r.fulfill({json:{account:identity?{u:identity}:null}});
    if(p==='/api/tester'){
     const a=JSON.parse(r.request().postData()||'{}');
     calls.push([identity,a]);
     if(/^companion/.test(a.action||'')){
      const account={u:identity};
      assert.ok(['companionList','companionEvidence'].includes(a.action),'fixture has no mutating storage route');
      if(fail&&a.action==='companionList')return r.fulfill({status:503,json:{error:'Fixture outage'}});
      const result=await service(account,a,{}, {companionStore});
      if(hold&&a.action==='companionList'){hold.enter();await hold.release;}
      return r.fulfill({json:result}).catch(()=>{});
     }
     return r.fulfill({json:{strategies:[],pine:[],actions:[],revision:0,history:[]}});
    }
    // the linked page gets its library script late, as on a slow connection
    if(p==='/assets/companion-library.js'&&page.url().includes('direct'))await new Promise(done=>setTimeout(done,1200));
    if(/^\/assets\/[\w./-]+$/.test(p)&&fs.existsSync('out'+p))return r.fulfill({path:'out'+p});
    return r.fulfill({status:204});
   });
   const q=s=>page.locator(s);
   const launcher=q('#tab-saturn-library'),panel=q('#saturnLibraryWorkspace'),close=q('#saturnLibraryClose');
   await page.goto(host+'/tester');
   await launcher.waitFor();
   await q('#tab-tools').click();
   await launcher.click();
   assert.equal(await q('#saturnLibraryTitle').evaluate(e=>e===document.activeElement),true);
   assert.equal(await q('#hyperionConsole').isHidden(),true,'no floating chat opens');
   assert.ok(page.url().endsWith('/tester#saturn-library'));
   await panel.locator('.ac-vault-file strong').getByText('Owner strategy notes.txt',{exact:true}).waitFor();
   assert.equal(await panel.getByRole('button',{name:'Re-index',exact:true}).count(),0,'no unapproved AI conversion action');
   assert.doesNotMatch(await panel.innerText(),/Macro-only|Fred-only/);
   await panel.getByRole('searchbox',{name:'Filter documents'}).fill('nonexistent');
   assert.match(await panel.innerText(),/No documents match that search/);
   await panel.getByRole('searchbox',{name:'Filter documents'}).fill('');
   await panel.getByRole('button',{name:'Preview indexed text'}).click();
   await panel.getByText(ownerFile.text,{exact:true}).waitFor();
   assert.equal(await panel.locator('[aria-label="Private Library excerpts"]').evaluate(e=>e===document.activeElement),true);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('aureum-companion-active-v2:owner')),'chat-draft-sentinel');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(width===1366&&process.env.SATURN_LIBRARY_SCREENSHOT)await page.screenshot({path:process.env.SATURN_LIBRARY_SCREENSHOT});
   await page.keyboard.press('Escape');
   assert.equal(await panel.isHidden(),true);
   assert.equal(await q('#tab-tools').evaluate(e=>e===document.activeElement),true);
   assert.equal(await q('#saturnLibraryFiles').innerText(),'');
   stored.set('companion/owner/index.json',{files:[],chats:[]});
   await launcher.click();
   await panel.getByText(/^Upload research/).waitFor();
   await close.click();
   assert.equal(await q('#tab-tools').evaluate(e=>e===document.activeElement),true);
   fail=true;
   await launcher.click();
   await q('#saturnLibraryError').filter({hasText:'Refresh documents'}).waitFor();
   fail=false;
   await q('#saturnLibraryReload').click();
   await panel.getByText(/^Upload research/).waitFor();
   await close.click();
   stored.set('companion/owner/index.json',{files:[ownerFile],chats:[]});
   let pending,release;
   const entered=new Promise(r=>{pending=r;}),response=new Promise(r=>{release=r;});
   hold={enter:pending,release:response};
   await launcher.click();await entered;
   await close.click();release();hold=null;
   assert.equal(await q('#saturnLibraryFiles').innerText(),'');
   await launcher.click();await panel.locator('.ac-vault-file strong').getByText(ownerFile.name,{exact:true}).waitFor();
   assert.ok(calls.filter(([,a])=>a.action==='companionList').every(([,a])=>!('resume' in a)),'workspace file list never resumes or changes conversations');
   await page.goto(host+'/tester?direct=1#saturn-library');
   await panel.locator('.ac-vault-file strong').getByText(ownerFile.name,{exact:true}).waitFor();
   for(const u of ['macro','fred',null]){
    identity=u;
    await page.goto(host+'/tester?identity-fixture='+(u||'guest')+'#saturn-library');
    if(u)await q('#app').waitFor();
    else await q('#gate').filter({hasText:'Sign in'}).waitFor();
    assert.equal(await launcher.isHidden(),true);
    assert.equal(await panel.isHidden(),true);
    assert.equal(await q('#saturnLibraryFiles').innerText(),'');
    assert.equal(calls.filter(([who,a])=>who===u&&a.action==='companionList').length,0);
   }
   assert.deepEqual([...new Set(reads)],['companion/owner/index.json']);
   assert.ok(!calls.some(([,a])=>['hyperionPlan','aiCode','aiRunReview','companionUpload'].includes(a.action)));
   assert.deepEqual(errors,[]);
   console.log(width+'px: native Library, exact account isolation, evidence focus, close/reopen, empty, retry and stale load passed.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

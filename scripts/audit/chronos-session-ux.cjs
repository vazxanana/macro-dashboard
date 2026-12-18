'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const origin='https://chronos.fixture.invalid';
(async()=>{
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH;
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const root=process.env.TEST_BUILT==='1'?'out/':'';
 const html=await fs.readFile(root+'backtest.html','utf8');
 const browser=await chromium.launch(executablePath?{executablePath}:{});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true});
  await p.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let held,release,shouldHold=false;
  const route=page=>page.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(path==='/backtest')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('backtest.html',html)}});
    if(path==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
    if(/^\/api\/battle/.test(path))return r.fulfill({json:{open:false,max:4}});
    if(path==='/md/bars'){
      if(shouldHold&&u.searchParams.get('sym')==='nas100'){held=true;await new Promise(ok=>{release=ok;});}
      const first=+u.searchParams.get('from'),dt={'1h':3600,'5m':300,'15m':900}[u.searchParams.get('tf')]||900;
      return r.fulfill({json:{bars:Array.from({length:400},(_,i)=>({time:first+dt*i,open:1990+i,high:1992+i,low:1989+i,close:1991+i,volume:100+i}))}});
    }
    try{return await r.fulfill({path:root+path.slice(1)});}catch{return r.fulfill({status:404});}
  });
  await route(p);
  const q=s=>p.locator(s);
  await p.goto(origin+'/backtest');
  await p.getByRole('button',{name:/Load Gold replay/}).click();
  await p.waitForFunction(()=>document.querySelector('.replay-state')?.textContent==='Replay loaded');
  const get=async()=>{
    const evt=p.waitForEvent('download');await q('#exp-json').click();
    return JSON.parse(await fs.readFile(await (await evt).path(),'utf8'));
  };
  await q('[data-t="data"]').click();
  const old=await get();
  await q('#step').click();
  const fresh=await get();
  assert.equal(fresh.idx,old.idx+1,'manual step must be in the export even before autosave');
  await q('#exp-csv').click(); assert.match(await q('#exp-candles-msg').innerText(),/No closed trades/);
  await q('#jumpdd > summary').click(); await q('#jumpto').fill('2099-12-01T00:00'); await q('#jump').click();
  assert.equal(await q('#jumpdd').getAttribute('open'),''); assert.match(await q('#jumpmsg').innerText(),/outside the loaded/);
  await q('#jumpdd > summary').click();
  const before=await q('#now').innerText();
  await p.evaluate(()=>document.getElementById('hk').showModal());
  await p.keyboard.press('ArrowRight');await p.keyboard.press('b');
  assert.equal(await q('#now').innerText(),before,'modal keyboard cannot move the replay');
  await q('#hk form button').press('Space');
  await q('#hk').waitFor({state:'hidden'});assert.equal(await q('#play').getAttribute('aria-label'),'Play');
  await q('#step').press('Space');assert.notEqual(await q('#now').innerText(),before,'Space activates the focused Next bar, not Play');
  await q('#play').click();await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await q('#play').getAttribute('aria-label'),'Play','solo replay pauses when its tab is hidden');
  await p.evaluate(()=>{delete document.hidden;});
  const snapshot=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('btLab:sessions')));
  const saved=await snapshot(), n=Object.keys(saved).length;
  async function importFile(s){await q('#imp').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(s))});}
  await importFile({...fresh,tf:'bad'});await q('#exp-candles-msg').filter({hasText:/Import failed.*supported market/}).waitFor();
  assert.equal(Object.keys(await snapshot()).length,n);
  await importFile({...fresh,name:'Fixture copy'});await q('#exp-candles-msg').filter({hasText:/separate saved session/}).waitFor();
  const copies=await snapshot(); assert.equal(Object.keys(copies).length,n+1);
  assert.equal(copies[old.id].name,old.name); assert.ok(Object.values(copies).some(x=>x.id!==old.id&&x.name==='Fixture copy'));
  assert.equal((await get()).id,old.id,'import cannot swap away from the active session');
  await q('#active-session-name').fill('Gold rehearsal'); await q('#active-session-rename').click();
  assert.match(await q('#session-store-status').innerText(),/renamed to Gold rehearsal/);
  assert.equal((await get()).name,'Gold rehearsal');
  await q('#active-session-fork').click();
  assert.match(await q('#session-store-status').innerText(),/Fork saved/);
  const added=Object.values(await snapshot()).find(x=>x.name==='Gold rehearsal (fork)');
  assert.ok(added&&added.id!==old.id);assert.equal(added.idx,(await get()).idx);
  assert.equal((await get()).id,old.id,'fork cannot swap away from the original replay');
  await q('#sess-toggle').click();
  await q('#session-search').fill('fixture copy');
  assert.match(await q('#session-count').innerText(),/^1 of /);assert.match(await q('#sessions').innerText(),/Fixture copy/);
  await q('#session-search').fill('no matching session');
  assert.ok(await q('#resume').isDisabled());
  await q('#session-search').clear();
  await p.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='btLab:sessions')throw Error('fixture write full');return window.realSet.call(this,k,v);};});
  await q('#active-session-name').fill('Unsaved rehearsal'); await q('#active-session-rename').click();
  assert.match(await q('#session-store-status').innerText(),/Local save failed.*Export/);
  const oldStore=await snapshot(); assert.equal(oldStore[old.id].name,'Gold rehearsal');
  await p.evaluate(()=>{Storage.prototype.setItem=window.realSet;delete window.realSet;});
  await q('#active-session-name').fill('Gold rehearsal'); await q('#active-session-rename').click();
  assert.match(await q('#session-store-status').innerText(),/renamed to Gold rehearsal/);

  shouldHold=true;
  const nas=q('[data-q^="nas100,"]');await nas.click();await p.waitForFunction(()=>document.getElementById('load').disabled);
  await q('#newsess').click();
  for(let i=0;!held&&i<100;i++)await new Promise(r=>setTimeout(r,10));assert.ok(held,'synthetic request reached the gate');
  shouldHold=false;
  const late=p.waitForResponse(r=>r.url().includes('sym=nas100'));release();await late;
  assert.match(await q('#sess-sum').innerText(),/New session/,'late chart response cannot restore a session after New');
  const paper=await browser.newPage({viewport:{width:1366,height:900}});
  paper.on('pageerror',e=>errors.push(e.message));
  await paper.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
  await route(paper);
  await paper.goto(origin+'/backtest');
  await paper.getByRole('button',{name:/Load Gold replay/}).click();
  await paper.waitForFunction(()=>document.querySelector('.replay-state')?.textContent==='Replay loaded');
  await paper.locator('#step').focus();
  await paper.keyboard.press('Shift+B');
  await paper.locator('#draft').waitFor();
  await paper.locator('[data-sl="atr1.5"]').click();
  assert.equal(await paper.evaluate(()=>document.activeElement?.id),'place');
  await paper.locator('[data-tp="2"]').press('Enter');
  assert.equal(await paper.evaluate(()=>document.activeElement?.dataset.tp),'2','keyboard activation stays on the preset');
  assert.equal(await paper.locator('.pos-card').count(),0,'keyboard activation of a preset is not paper-order submission');
  await paper.locator('[data-tp="2"]').click();
  assert.equal(await paper.evaluate(()=>document.activeElement?.id),'place');
  await paper.keyboard.press('Enter');
  await paper.locator('#draft').waitFor({state:'hidden'});
  assert.equal(await paper.locator('.pos-card').count(),1,'Enter after a pointer-applied preset explicitly confirms the paper draft');
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log('Chronos session UX: current cursor export, no empty trade CSV, visible jump validation, dialog-safe keys, focused Space, tab pause, validated copies, session rename/fork/search, storage failure feedback, stale load discarded.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

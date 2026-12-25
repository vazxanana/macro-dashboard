'use strict';
// Run separately after bash scripts/build.sh with Playwright available on NODE_PATH.
// This exercises the built page against synthetic candles and a mocked publishing API.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const source='//@version=6\nindicator("Dock fixture", overlay=true)\nx = ta.sma(close, 3)\nplot(x, title="Dock fixture")';
const token='o.'+'A'.repeat(24)+'.'+'B'.repeat(22);
const old='o.'+'C'.repeat(24)+'.'+'D'.repeat(22);
const root=path.resolve(__dirname,'..','out');
const openingFixture=fs.readFileSync(path.join(__dirname,'fixtures','obs-opening-range-mechanics.pine'),'utf8');
const symBars=Array.from({length:220},(_,i)=>({time:Date.parse('2024-03-08T00:00:00Z')/1000+i*3600,open:100+i/10,high:101+i/10,low:99+i/10,close:100+i/10,volume:100}));
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
 const errors=[],actions=[],records=new Map([[old,{token:old,name:'Previous revision',source,kind:'indicator',visibility:'unlisted',publishedAt:'2026-12-17T10:00:00Z'}]]);
 const context=await browser.newContext({viewport:{width:1440,height:920},serviceWorkers:'block'}),p=await context.newPage();
 p.on('pageerror', e=>errors.push(e.message));
 p.setDefaultTimeout(7500);
 await p.addInitScript(()=>{
   const stroke=CanvasRenderingContext2D.prototype.stroke, fill=CanvasRenderingContext2D.prototype.fillRect, text=CanvasRenderingContext2D.prototype.fillText;
   window.pinePainted={lines:0,boxes:0,labels:0,pane:0,openingLines:0,opening:0,buy:0,sell:0,exit:0};
   CanvasRenderingContext2D.prototype.stroke=function(...a){if(this.strokeStyle==='#123456')window.pinePainted.lines++;if(['#13579b','#2468ac'].includes(this.strokeStyle))window.pinePainted.openingLines++;return stroke.apply(this,a);};
   CanvasRenderingContext2D.prototype.fillRect=function(...a){if(this.fillStyle==='#654321')window.pinePainted.boxes++;return fill.apply(this,a);};
   CanvasRenderingContext2D.prototype.fillText=function(s,...a){if(s==='Pine drawing rendered')window.pinePainted.labels++;if(s==='Pine pane drawing rendered')window.pinePainted.pane++;if(s==='Opening range fixture')window.pinePainted.opening++;const event={'Sim buy':'buy','Sim sell':'sell','Sim exit':'exit'}[s];if(event)window.pinePainted[event]++;return text.call(this,s,...a);};
 });
 await p.context().route('**/*', r=>{
   const u=new URL(r.request().url()), pathname=u.pathname;
   if(u.hostname!=='pine-dock.fixture.invalid')return r.abort();
   if(pathname==='/pro')return r.fulfill({path:path.join(root,'charts-pro.html')});
   if(pathname==='/api/me')return r.fulfill({json:{account:{u:'owner',role:'owner',name:'Fixture author'}}});
   if(pathname==='/md/bars')return r.fulfill({json:{bars:symBars}});
   if(pathname==='/api/tester'&&r.request().method()==='POST'){
     const b=r.request().postDataJSON();actions.push(b);
     if(b.action==='pinePublish'){
       assert.equal(b.visibility,'unlisted');assert.equal(b.source,source);
       const record={token,name:b.name,source:b.source,kind:'indicator',visibility:b.visibility,publishedAt:'2026-12-18T10:00:00Z'};
       records.set(token,record);const {source:omittedSource,...publication}=record;return r.fulfill({status:201,json:{publication}});
     }
     if(b.action==='pinePublications')return r.fulfill({json:{publications:[...records.values()].map(({source,...metadata})=>metadata)}});
     if(b.action==='pinePublicationRead')return records.has(b.token)?r.fulfill({json:{publication:records.get(b.token)}}):r.fulfill({status:404,json:{error:'No such publication'}});
     if(b.action==='pineUnpublish'){assert.equal(b.token,old);records.delete(b.token);return r.fulfill({json:{revoked:true}});}
     return r.fulfill({status:400,json:{error:'Unexpected fixture request'}});
   }
   if((pathname.startsWith('/assets/')||pathname.startsWith('/icons/'))&&fs.existsSync(root+pathname))return r.fulfill({path:root+pathname});
   return r.fulfill({status:204});
 });
 const q=s=>p.locator(s);
 await p.goto('https://pine-dock.fixture.invalid/pro');
 await q('#cp-grid canvas').first().waitFor();
 await p.waitForFunction(()=>window.CPS&&document.querySelector('#cp-acct:not([hidden])'));
 const before=await q('#cp-grid').boundingBox();
 await q('#cp-b-pine').click();
 await q('.cp-app > .sc-docked[open]').waitFor();
 const after=await q('#cp-grid').boundingBox(),dock=await q('.sc-docked').boundingBox();
 assert.ok(after.width < before.width && after.x+after.width <= dock.x && dock.width >= 350);
 assert.equal(await q('.sc-docked').evaluate(e=>e.matches(':modal')),false);
 const consoleToggle=q('[data-sc="console"]'),pane=q('#cp-sc-console'),diagnostic=pane.locator('[data-sc-diagnostic]');
 assert.equal(await consoleToggle.getAttribute('aria-expanded'),'false');
 assert.equal(await pane.isVisible(),false);
 await consoleToggle.click();await pane.waitFor();
 assert.match(await diagnostic.innerText(),/No result for this draft/);
 assert.equal(actions.length,0,'console navigation sends no app request');
 const expectedError='//@version=6\nindicator("Local console")\nplot(missing_smoke_value)';
 await q('#cp-sc-code').fill(expectedError);
 await q('[data-sc="run"]').click();
 await diagnostic.filter({hasText:'missing_smoke_value'}).waitFor();
 assert.equal(await consoleToggle.innerText(),'Console (error)');
 await pane.getByRole('button',{name:'Go to line 3'}).click();
 assert.equal(await q('#cp-sc-code').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd)),'plot(missing_smoke_value)');
 await q('#cp-sc-code').fill(source);
 await diagnostic.filter({hasText:'No result for this draft'}).waitFor();
 await q('[data-sc="run"]').click();
 await diagnostic.filter({hasText:'It runs: 1 line'}).waitFor();
 assert.equal(actions.length,0,'compatibility result and console send no app request');
 assert.equal(await pane.getByRole('button').count(),0,'successful output has no visible jump action');
 await consoleToggle.click();await pane.waitFor({state:'hidden'});

 await q('#cp-sc-name').fill('Dock fixture');await q('#cp-sc-code').fill(source);
 assert.equal(await q('.sc-docked .gut span').count(),4);
 await q('.sc-docked [data-sc=save]').click();
 await q('#cp-sc-msg').filter({hasText:'Saved privately'}).waitFor();
 assert.equal(await p.evaluate(()=>CPS.list()[0].sourceOnly),true);
 await q('.sc-docked .sc-top-actions [data-sc=add]').click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 assert.equal(await p.evaluate(()=>CPS.list()[0].sourceOnly),false);
 const drawn='//@version=6\nindicator("Drawing fixture", overlay=true)\nif bar_index == 210\n    line.new(bar_index-2, low, bar_index, high, color=#123456, width=2)\n    box.new(bar_index-2, high, bar_index-1, low, bgcolor=#654321)\n    label.new(bar_index, high, "Pine drawing rendered")';
 const add=q('.sc-docked .sc-top-actions [data-sc=add]');
 await q('#cp-sc-code').fill(drawn);await add.click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 await p.waitForFunction(()=>{const p=window.pinePainted;return p.lines>0&&p.boxes>0&&p.labels>0;});
 assert.equal(await p.evaluate(()=>CPS.list()[0].code),drawn);
 assert.equal(actions.length,0,'source was not sent to any provider or publish endpoint');
 // Overlay=false uses the indicator's own pane, including drawings without plots.
 await p.evaluate(()=>window.pinePainted={lines:0,boxes:0,labels:0,pane:0,openingLines:0,opening:0,buy:0,sell:0,exit:0});
 await q('#cp-sc-code').fill(drawn.replace('overlay=true','overlay=false').replace('Pine drawing rendered','Pine pane drawing rendered'));await add.click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 await p.waitForFunction(()=>{const p=window.pinePainted;return p.lines>0&&p.boxes>0&&p.pane>0;});
 await q('#cp-sc-code').fill(openingFixture);
 await add.click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 await p.waitForFunction(()=>window.pinePainted.opening>0&&window.pinePainted.openingLines>0);
 assert.equal(await p.evaluate(()=>CPS.list()[0].code),openingFixture);
 assert.equal(actions.length,0,'opening-range fixture remains a private local run');
 const strategy=`//@version=6
strategy("Native simulator", overlay=true, initial_capital=5000, calc_on_every_tick=true, process_orders_on_close=true, calc_on_order_fills=true)
if bar_index == 208
    strategy.entry("L",strategy.long)
if bar_index == 211
    strategy.close("L")
if bar_index == 217
    strategy.entry("S",strategy.short)`;
 await q('#cp-sc-code').fill(strategy);await add.click();
 await q('#cp-sc-msg').filter({hasText:'Markers are simulated'}).waitFor();
 await p.waitForFunction(()=>{const k=window.pinePainted;return k.buy>0&&k.sell>0&&k.exit>0;});
 assert.equal(await p.evaluate(()=>CPS.list()[0].code),strategy);
 assert.equal(actions.length,0,'native Pine strategy markers never use the trade or AI endpoints');
 const tweak=`//@version=6
indicator("Settings fixture", overlay=true)
mode=input.string("Close","Mode",options=["Close","High"])
plot(mode=="High"?high:close)`;
 await q('#cp-sc-code').fill(tweak);await add.click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 await p.evaluate(()=>{const calc=CPS.calc;CPS.calc=(...a)=>{const r=calc(...a);if(a[2]?.Mode==='High')window.pineInputValue=r[0]?.v.at(-1);return r;};});
 await q('#cp-b-ind').click();await q('[data-cat=on]').click();
 await q('#cp-pop .on .hd').filter({hasText:'Dock fixture'}).click();
 await q('#cp-pop select[data-in="Mode"]').selectOption('High');
 await p.waitForFunction(expected=>window.pineInputValue===expected,symBars.at(-1).high);
 await q('#cp-b-ind').click();
 await q('#cp-sc-code').fill(source);await add.click();
 await q('#cp-sc-msg').filter({hasText:/Saved and (added|updated)/}).waitFor();
 await q('.sc-docked [data-sc=more]').click();await q('.sc-docked [data-sc=publish]').click();
 assert.match(await q('[data-sc-publish-info]').innerText(),/Fixture author.*unlisted/);
 assert.equal(await q('[data-sc=publish-now]').isDisabled(),true);
 assert.equal(actions.filter(b=>b.action==='pinePublish').length,0);
 await q('[data-sc-consent] input').check();await q('[data-sc=publish-now]').click();
 const url='https://pine-dock.fixture.invalid/pro#pine-published='+token;
 await p.waitForFunction(x=>document.querySelector('[data-sc-publish-link]').value===x,url);
 const reader=await p.context().newPage();
 reader.on('pageerror',e=>errors.push(e.message));
 await reader.goto(url);
 await reader.locator('.sc-public-view pre').waitFor();
 assert.equal(await reader.locator('.sc-public-view pre').textContent(),source);
 assert.match(await reader.locator('.sc-public-view p').innerText(),/Nothing has been added/);
 await reader.close();
 await p.reload();
 await q('#cp-b-pine').click();
 await q('.sc-docked [data-sc=more]').click();await q('.sc-docked [data-sc=publish]').click();
 await q('[data-sc-publications] option').filter({hasText:'Previous revision'}).waitFor({state:'attached'});
 assert.equal(await q('[data-sc-publications] option').count(),2);
 await q('[data-sc-publications]').selectOption(old);
 assert.match(await q('[data-sc-publish-link]').inputValue(),/D{22}$/);
 await q('[data-sc=copy-link]').click();
 await q('[data-sc-publish-result]').filter({hasText:/Link (copied|selected)/}).waitFor();
 p.once('dialog',d=>d.accept());await q('[data-sc=revoke]').click();
 await q('[data-sc-publish-result]').filter({hasText:'Selected link revoked.'}).waitFor();
 assert.equal(await q('[data-sc-publications] option').count(),1);
 assert.equal(await q('[data-sc-publications]').inputValue(),token);
 await q('[data-sc=publisher-close]').click();
 await q('#cp-sc-code').fill(source+'\n// retained scratch');
 await q('.sc-docked [data-sc=x]').click();
 await q('#cp-b-pine').click();
 assert.match(await q('#cp-sc-code').inputValue(),/retained scratch/);
 assert.equal(await q('#cp-sc-console').isVisible(),false,'reopened drafts do not retain diagnostic state');
 await p.setViewportSize({width:390,height:844});
 await q('dialog.cp-sc[open]:not(.sc-docked)').waitFor();
 await consoleToggle.click();await pane.waitFor();
 const compact=await pane.boundingBox();
 assert.ok(compact.x>=0&&compact.x+compact.width<=391);
 await consoleToggle.click();await pane.waitFor({state:'hidden'});

 assert.equal(await q('#cp-b-pine').getAttribute('aria-expanded'),'true');
 assert.deepEqual(errors,[]);
 console.log('Built X Charts: desktop split, private console at desktop and compact widths, error location, successful-check reset, private save, compatibility-backed chart add, Pine drawings in price and indicator panes, explicit unlisted publication, read-only snapshot, revoke, preserved scratch.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

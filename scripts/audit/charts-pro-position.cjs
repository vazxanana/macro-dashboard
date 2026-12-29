'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://drawing-families.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const rows=Array.from({length:360},(_,i)=>{
  const close=100+Math.sin(i/8)*4+i/30;
  return {time:start+i*3600,open:close-.1,high:close+.5,low:close-.5,close,volume:20};
});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 async function setup(width,hasTouch=false){
   const p=await browser.newPage({viewport:{width,height:900},hasTouch,serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[],writes=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
     if (!localStorage.getItem('ms-dr-fav')) localStorage.setItem('ms-dr-fav','["h","f"]');
   });
   await p.route('**/*',r=>{
     const {origin:o,pathname:n}=new URL(r.request().url());
     if(o!==origin)return r.abort();
     if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
     if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
     if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
     if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
     if(n==='/md/bars'){   // the pound at 1.25 dollars, so a dollar is 0.80 pounds; every other market keeps the test's candles
       const fx=/gbpusd/i.test(r.request().url());
       return r.fulfill({json:{bars:fx?rows.map(b=>({...b,open:1.25,high:1.25,low:1.25,close:1.25})):rows}});
     }
     if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
     if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
     return r.fulfill({status:204});
   });
   await p.goto(origin+'/pro');
   await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   return {p,errors,writes};
 }
 try{
   const {p,errors,writes}=await setup(1440), q=s=>p.locator(s), plot=await q('.cp-host').first().boundingBox();
   const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
   const selectTool=async k=>{await q('#cp-rail [data-draw-family="ranges"]').click();await q('#cp-pop [data-draw-pick="'+k+'"]').click();};
   await selectTool('lp');await p.mouse.click(plot.x+plot.width*.38,plot.y+plot.height*.54);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='lp'));
   const dialog=q('#ms-dset');
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   await dialog.waitFor();
   const tabs=dialog.getByRole('tab');assert.deepEqual(await tabs.allTextContents(),['Inputs','Style','Visibility']);
   const entry=dialog.getByRole('spinbutton',{name:'Entry price',exact:true});
   const current=parseFloat(await entry.inputValue());
   await entry.fill((current+.05).toFixed(3));await entry.press('Tab');
   assert.equal((await stored())[0].p1,current,'position settings remain a draft until OK');
   async function fill(key,value){
     const field=dialog.locator('[data-pos-input="'+key+'"]');await field.fill(String(value));await field.press('Tab');
   }
   await dialog.locator('[data-pos-input="posMode"]').selectOption('cash');
   await fill('posCash',50);await fill('posLot',10);await fill('posLeverage',5);
   await dialog.locator('[data-pos-input="posPrecision"]').selectOption('4');
   await dialog.getByText('Contract and currency details',{exact:true}).click();
   await fill('posPointValue',2);await fill('posTick',.05);await fill('targetTicks',20);await fill('stopTicks',10);
   const proposed=+(current+.05).toFixed(3);
   assert.ok(Math.abs(+(await dialog.locator('[data-pos-input=p2]').inputValue())-proposed-1)<1e-10);
   assert.ok(Math.abs(proposed-+(await dialog.locator('[data-pos-input=sl]').inputValue())-.5)<1e-10);
   await dialog.locator('[data-pos-input="posCurrency"]').selectOption('GBP');
   if(!(await dialog.locator('[data-pos-input=posFx]').isVisible()))await dialog.getByText('Contract and currency details',{exact:true}).click();
   // no rate typed: the page's latest rate is used (23 Dec 2026); a typed one wins
   const preview=dialog.locator('[data-pos-preview]');
   await preview.filter({hasText:'Qty 6.2500'}).waitFor();
   assert.equal(await dialog.locator('[data-pos-input=posFx]').getAttribute('placeholder'),'Latest rate');
   await fill('posFx',.4);assert.match(await preview.innerText(),/Qty 12.5000/);
   await fill('posFx',.8);
   assert.match(await dialog.locator('[data-pos-preview]').innerText(),/Qty 6.2500 · Reward\/risk 2.00/);
   assert.match(await dialog.locator('[data-pos-preview]').innerText(),/GBP/);
   // leverage limits the size only while it is typed, and the preview says when it does (23 Dec 2026)
   await fill('posLeverage',.01);assert.match(await preview.innerText(),/Leverage 0.01 limits the size/);
   await fill('posLeverage','');assert.doesNotMatch(await preview.innerText(),/limits the size/);
   assert.match(await preview.innerText(),/Qty 6.2500/);await fill('posLeverage',5);
   if(process.env.POSITION_SCREENSHOT)await dialog.screenshot({path:process.env.POSITION_SCREENSHOT});
   await dialog.getByRole('button',{name:'OK',exact:true}).click();
   let [d]=await stored();assert.equal(d.p1,proposed);
   assert.ok(Math.abs(d.p2-d.p1-1)<1e-10&&Math.abs(d.p1-d.sl-.5)<1e-10);
   assert.deepEqual([d.posCash,d.posLot,d.posPointValue,d.posLeverage,d.posPrecision,d.posTick],[50,10,2,5,4,.05]);
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   await fill('posLot',20);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal((await stored())[0].posLot,10,'Cancel discards draft');
   await selectTool('sp');await p.mouse.click(plot.x+plot.width*.63,plot.y+plot.height*.38);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='sp'));
   const before=await stored();
   assert.ok(before[1].sl>before[1].p1&&before[1].p1>before[1].p2);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.deepEqual(await stored(),before);
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
   console.log('Built /pro: long/short placement, cash risk, lots/leverage, precision, ticks, currency and reload passed; no network writes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

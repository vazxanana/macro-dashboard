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
  const p=await browser.newPage({viewport:{width:1366,height:900},colorScheme:'dark',acceptDownloads:true});
  await p.addInitScript(()=>localStorage.setItem('btLab:onb:owner','done'));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));

  const route=page=>page.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(path==='/backtest')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('backtest.html',html)}});
    if(path==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
    if(/^\/api\/battle/.test(path))return r.fulfill({json:{open:false,max:4}});
    if(path==='/md/bars'){

      const px=i=>2650+i*.26+Math.sin(i*.13)*8+Math.sin(i*.46)*3+Math.cos(i*2.15)*1.3;const first=+u.searchParams.get('from'),dt={'1h':3600,'5m':300,'15m':900}[u.searchParams.get('tf')]||900;
      return r.fulfill({json:{bars:Array.from({length:400},(_,i)=>({time:first+dt*i,open:px(i),high:Math.max(px(i),px(i+1))+1.6,low:Math.min(px(i),px(i+1))-1.4,close:px(i+1),volume:100+i}))}});
    }
    try{return await r.fulfill({path:root+path.slice(1)});}catch{return r.fulfill({status:404});}
  });
  await route(p);
  const q=s=>p.locator(s);
  p.setDefaultTimeout(5000);await p.goto(origin+'/backtest');
  await p.getByRole('button',{name:/Load Gold replay/}).click();
 await p.waitForFunction(()=>document.querySelector('.replay-state')?.textContent==='Replay loaded');await p.mouse.move(4,4);await p.waitForTimeout(4200);
 for (const [width,height] of [[1366,900],[1152,768],[1600,960]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(450);
 if(process.env.CT_PREVIEW)await p.screenshot({path:process.env.CT_PREVIEW+'/ct-'+width+'.png'});
 const chart=await q('#chart').boundingBox(); assert(chart.width>=width*.97 && chart.height>=height*.90);
 }
 await q('#ct-nav').click();assert(await q('#sess').isVisible());await q('#ct-nav').click();await p.waitForTimeout(500); await q('#ct-panels').click();
 await q('#ct-focus').click();await q('#ct-test').click();await q('#ct-cost').selectOption('5');
 assert.match(await q('#ct-output').innerText(),/0 completed/);for (const tab of ['Decisions','Other exits','My edge','Strategies','Challenges','Progress','News']){
   await p.getByRole('button',{name:tab,exact:true}).click();
   assert((await q('#cr-body').innerText()).trim().length>8,tab);
   if(tab==='News'){
     await q('#cr-archive').click();
     await q('#cr-news').setInputFiles({name:'news.csv',mimeType:'text/csv',buffer:Buffer.from('time,title,actual,forecast\n4102444800,Future,1,0')});
     await p.waitForTimeout(150);
     assert.doesNotMatch(await q('#cr-events').innerText(),/Future/);
   }
   if(tab==='Strategies'){
     await q('#cr-model').selectOption('1');
     assert.equal(await q('#cr-run table').first().locator('tbody tr').count(),3);
     if(process.env.CT_PREVIEW)await p.screenshot({path:process.env.CT_PREVIEW+'/ct-strategies.png'});
   }
 }
 await q('#ct-check .cr-title button').click();
 await q('#laydd summary').click();await q('[data-l="touches"]').click();
 await p.keyboard.press('Escape');await q('#step').click();
 await q('#dstrip [data-dt="h"]').click();await p.mouse.click(500,550);
 await p.waitForTimeout(400);
 await p.keyboard.press('Escape');await p.mouse.move(5,5);
 for(const n of [2,3,4,1]){
 if(!await q('#splitdd[open]').count())await q('#splitdd summary').click();
 await q('[data-split="'+n+'"]').click();await p.waitForTimeout(380);
 await p.keyboard.press('Escape');
 const dims=await q('.chartc').boundingBox(); console.log(n,dims);assert(dims.y+dims.height<=962);
 if(n===2){
   const market=q('.xp-market').first();
   await market.selectOption('nas100');await p.waitForFunction(()=>document.querySelector('.xp-t').textContent.includes('Closed bars'));
   await q('#step').click();
   await market.selectOption('dxy');assert.match(await q('.xp-t').first().textContent(),/CSV/);
   const chooser=p.waitForEvent('filechooser');
   await p.getByRole('button',{name:'CSV',exact:true}).click();
   await (await chooser).setFiles({name:'dxy.csv',mimeType:'text/csv',buffer:Buffer.from('time,open,high,low,close\n1600000000,100,101,99,100')});
   await p.waitForFunction(()=>document.querySelector('.xp-t').textContent.includes('feed gap'));
   await market.selectOption('nas100');await p.waitForTimeout(350);
 }
 if(n===2 && process.env.CT_PREVIEW)await p.screenshot({path:process.env.CT_PREVIEW+'/ct-split.png'});
 assert.equal(await q('#panes').getAttribute('data-n'),String(n));
 }
 await q('#qt-buy').click();await q('#step').click();
 await p.evaluate(()=>document.querySelector('#open [data-act=close]')?.click());
 await q('#step').click();await q('#ct-test').click();
 await p.getByRole('button',{name:'Other exits',exact:true}).click();
 assert.equal(await q('#cr-out tbody tr').count(),16,await q('#cr-body').innerText());
 await p.getByRole('button',{name:'Stress test',exact:true}).click();
 await q('#ct-blind').click();
 await p.waitForFunction(()=>document.querySelector('#now').textContent==='Blind practice'&&!document.querySelector('#load').disabled);
 await q('#step').click();await q('#undo').click();await p.waitForTimeout(400);
 if(process.env.CT_PREVIEW)await p.screenshot({path:process.env.CT_PREVIEW+'/ct-blind.png'});
 await q('#ct-reveal').click();await q('#ct-test').click();
 await p.getByRole('button',{name:'Execution',exact:true}).click();
 await q('#cr-variable').selectOption('2');await q('#cr-delay').selectOption('1');await q('#cr-apply').click();
 assert.match(await q('#cr-saved').textContent(),/Saved/);
 await q('#ct-check .cr-title button').click();
 await p.keyboard.press('b');await q('#step').click();
 console.log(errors);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})

'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://fixed-range-profile.fixture.invalid';
const start=Date.UTC(2026,2,1)/1000;
const rows=Array.from({length:360},(_,i)=>{
  const close=100+Math.sin(i/8)*4+i/30;
  return {time:start+i*3600,open:close+(i%2?.1:-.1),high:close+.5,low:close-.5,close,volume:i===250?0:20};
});
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 async function setup(width,hasTouch=false){
   const p=await browser.newPage({viewport:{width,height:900},hasTouch,serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[],writes=[];p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{
     const fill=CanvasRenderingContext2D.prototype.fillText;
     CanvasRenderingContext2D.prototype.fillText=function(text,...args){
       if(this.canvas.classList.contains('ms-dr-cv')&&typeof text==='string'&&text.startsWith('Fixed Range VP'))window.__fixedProfilePaint=text;
       return fill.call(this,text,...args);
     };
     if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
     if (!localStorage.getItem('ms-dr-fav')) localStorage.setItem('ms-dr-fav','["h","f"]');
     if (!localStorage.getItem('ms-tpl')) localStorage.setItem('ms-tpl',JSON.stringify([{n:'Fibonacci proof',ty:'fe',s:{fib:[{r:.31,on:true,color:'#008866',label:'Desk level'}],fibReverse:true,fibFont:16}}]));
   });
   await p.route('**/*',r=>{
     const {origin:o,pathname:n}=new URL(r.request().url());
     if(o!==origin)return r.abort();
     if(r.request().method()!=='GET'&&!pulse(n))writes.push(n);
     if(n==='/pro')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('charts-pro.html',html)}});
     if(n==='/api/me')return r.fulfill({json:{account:{u:'owner',name:'Owner',role:'owner'}}});
     if(n==='/api/tester')return r.fulfill({json:{strategies:[],pine:[]}});
     if(n==='/md/bars')return r.fulfill({json:{bars:rows}});
     if(n.startsWith('/md/')||n.startsWith('/api/'))return r.fulfill({json:{}});
     if(/^\/(assets|fonts)\/[\w./-]+$/.test(n)&&fs.existsSync('out'+n))return r.fulfill({path:'out'+n});
     return r.fulfill({status:204});
   });
   await p.goto(origin+'/pro');
   await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   return {p,errors,writes};
 }
 try{
   for(const width of [1440,390]){
     const mobile=width===390,{p,errors,writes}=await setup(width,mobile),q=s=>p.locator(s);
     if(mobile){
       await q('[data-tab="draw"]').tap();
       const volume=q('#cp-pop .cp-draw-section').filter({hasText:'Projection & volume'});
       await q('#cp-pop [data-draw-tab]').filter({hasText:'Projection & volume'}).tap();
       await volume.locator('[data-draw-pick=frvp]').tap();
     }else{
       await q('#cp-rail [data-draw-family=forecast]').click();await q('#cp-pop [data-draw-pick=frvp]').click();
     }
     const plot=await q('.cp-host').first().boundingBox();
     const at=(x,y)=>mobile?p.touchscreen.tap(plot.x+plot.width*x,plot.y+plot.height*y):p.mouse.click(plot.x+plot.width*x,plot.y+plot.height*y);
     await at(.35,.43);
     assert.equal(await p.evaluate(()=>window.MSDraw.state().draft),true);
     await at(.62,.50);
     const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').find(d=>d.type==='frvp'));
     await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='frvp'));
     const original=await read();assert.ok(original.t2>original.t1);assert.equal(original.p1,undefined);
     await p.waitForFunction(()=>window.__fixedProfilePaint?.includes('chart-candle estimate'));
     if(!mobile){
       const [x1,x2,handleY]=await p.evaluate(t=>{
         const c=window.msCharts.list[0],ts=c.chart.timeScale(),b=c.bars(),i=b.findIndex(x=>x.time===t+c.TZ);
         return [ts.logicalToCoordinate(i),ts.logicalToCoordinate(i+3),c.el.getBoundingClientRect().height-ts.height()];
       },original.t2);
       await p.mouse.move(plot.x+x1,plot.y+handleY*.55);await p.mouse.down();
       await p.mouse.move(plot.x+x2,plot.y+handleY*.55,{steps:4});await p.mouse.up();
       assert.equal((await read()).t1,original.t1);assert.equal((await read()).t2,original.t2+10800);
       const dlg=q('#ms-dset');
       await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
       assert.deepEqual(await dlg.getByRole('tab').allTextContents(),['Inputs','Style','Coordinates','Visibility']);
       await dlg.locator('[data-avp=rows]').fill('36');await dlg.locator('[data-avp=rows]').press('Tab');
       await dlg.locator('[data-avp=area]').fill('82');await dlg.locator('[data-avp=area]').press('Tab');
       await dlg.locator('[data-avp=mode]').selectOption('delta');
       await dlg.getByRole('tab',{name:'Style'}).click();await dlg.locator('[data-avp=side]').selectOption('left');
       await dlg.getByRole('tab',{name:'Coordinates'}).click();const bars=dlg.locator('[data-sf=bar]');
       assert.equal(await bars.count(),2);await bars.first().fill('250');await bars.first().press('Tab');
       assert.equal((await read()).t1,start+249*3600);assert.equal((await read()).t2,original.t2+10800);
       await dlg.getByRole('tab',{name:'Visibility'}).click();await dlg.locator('.draw-visibility summary').click();
       await dlg.locator('[data-draw-interval="2h"]').uncheck();await dlg.locator('[data-x]').click();
       const d=await read();assert.equal(d.avpSettings.rows,36);assert.equal(d.avpSettings.area,82);assert.equal(d.avpSettings.mode,'delta');
       assert.equal(d.avpSettings.side,'left');assert.deepEqual(d.hideOnIntervals,['2h']);
       await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();assert.deepEqual(await read(),d);
     }
     assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
     console.log(width+'px: Fixed Range VP two loaded candle endpoints and candle-volume canvas estimate passed'+(mobile?'.':'; independent dragging, coordinate edit, volume settings and visibility survive reload.'));
     await p.close();
   }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

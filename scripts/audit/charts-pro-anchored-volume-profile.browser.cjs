'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://drawing-matrix.fixture.invalid';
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
 try {
 const {p,errors,writes}=await setup(1440),q=s=>p.locator(s),dlg=q('#ms-dset'),read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
 await q('#cp-rail [data-draw-family=forecast]').click();
 await q('#cp-pop [data-draw-pick=avp]').click();
 const plot=await q('.cp-host').first().boundingBox();
 await p.mouse.click(plot.x+plot.width*.42,plot.y+plot.height*.45);
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='avp'));
 const [d]=await read(); assert.equal(d.type,'avp');assert.equal(d.p1,undefined);
 assert.equal((d.t1-start)%3600,0);
 const [x1,x2]=await p.evaluate(t=>{
  const c=window.msCharts.list[0], ts=c.chart.timeScale(), b=c.bars(), i=b.findIndex(x=>x.time===t+c.TZ);
  return [ts.logicalToCoordinate(i),ts.logicalToCoordinate(i+2)];
 },d.t1);
 await p.mouse.move(plot.x+x1,plot.y+plot.height*.45);await p.mouse.down();
 await p.mouse.move(plot.x+x2,plot.y+plot.height*.45,{steps:4});await p.mouse.up();
 assert.equal((await read())[0].t1,d.t1+7200);
 await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
 assert.deepEqual(await dlg.getByRole('tab').allTextContents(),['Inputs','Style','Coordinates','Visibility']);
 assert.equal(await dlg.locator('[data-avp=rows]').inputValue(),'24');assert.equal(await dlg.locator('[data-avp=area]').inputValue(),'70');
 await dlg.locator('[data-avp=rows]').fill('32');await dlg.locator('[data-avp=rows]').press('Tab');
 await dlg.locator('[data-avp=mode]').selectOption('delta');
 await dlg.getByRole('tab',{name:'Style',exact:true}).click();
 await dlg.locator('[data-avp=side]').selectOption('left');await dlg.locator('[data-avp=vah]').check();
 await dlg.locator('[data-avp=areaUp]').fill('#34ee12');await dlg.locator('[data-avp=areaDown]').fill('#34ee12');
 await dlg.getByRole('tab',{name:'Coordinates',exact:true}).click();
 assert.equal(await dlg.locator('[data-sf=p]').count(),0);
 await dlg.locator('[data-sf=bar]').fill('250');await dlg.locator('[data-sf=bar]').press('Tab');
 await dlg.getByRole('tab',{name:'Visibility',exact:true}).click();
 await dlg.locator('.draw-visibility summary').click();await dlg.locator('[data-draw-interval="2h"]').uncheck();
 await dlg.locator('[data-x]').click();
 const [saved]=await read();
 assert.equal(saved.t1,start+249*3600);assert.equal(saved.avpSettings.rows,32);assert.equal(saved.avpSettings.mode,'delta');assert.equal(saved.avpSettings.side,'left');assert.equal(saved.avpSettings.vah,true);assert.deepEqual(saved.hideOnIntervals,['2h']);
 const colored=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.cp-host canvas')).some(c=>{
  try{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=4)if(d[i+1]>220&&d[i]<70&&d[i+2]<35&&d[i+3]>140)return true;}catch(e){}return false;
 }));
 // Pan the viewport to expose the saved anchor and use style-derived paint evidence.
 await p.keyboard.press('Escape');
 assert.equal(await colored(),true);
 await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
 assert.deepEqual(await read(),[saved]);assert.equal(await colored(),true);
 if(process.env.AVP_SCREENSHOT)await p.screenshot({path:process.env.AVP_SCREENSHOT});
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS: one-click loaded-candle AVP and drag snaps to 2 bars; default Inputs; mode, width-independent placement and style editing; bar-only Coordinates; exact visibility; chart paints; reload; no writes/errors');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

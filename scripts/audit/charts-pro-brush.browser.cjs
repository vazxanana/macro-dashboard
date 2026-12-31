'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://drawing-brush.fixture.invalid';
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
     const draw=CanvasRenderingContext2D.prototype.stroke;
     CanvasRenderingContext2D.prototype.stroke=function(...args){
       if(this.canvas.classList.contains('ms-dr-cv')&&this.lineCap==='round'&&this.lineJoin==='round'){
         const trace=window.__strokes||(window.__strokes=[]);
         trace.push({opacity:this.globalAlpha,width:this.lineWidth,color:this.strokeStyle});
         if(trace.length>200)trace.shift();
       }
       return draw.apply(this,args);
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
 try {
   const desk=await setup(1440),p=desk.p,q=s=>p.locator(s),shapes=q('#cp-rail [data-draw-family="shapes"]');
   const plot=await q('.cp-host').first().boundingBox(), xy=(rx,ry)=>[plot.x+plot.width*rx,plot.y+plot.height*ry];
   const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
   await shapes.click();await q('#cp-pop [data-draw-pick=brush]').click();
   await p.mouse.click(...xy(.36,.34)); assert.equal((await read()).length,0,'single tap is not a stroke');
   await p.mouse.move(...xy(.37,.35));await p.mouse.down();
   await p.mouse.move(...xy(.41,.42),{steps:12});await p.mouse.move(...xy(.50,.37),{steps:20});
   assert.equal((await read()).length,0,'draft is not persisted');await p.mouse.up();
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='brush'&&d.vertices.length>=10));
   assert.ok(await p.evaluate(()=>window.__strokes.some(s=>s.opacity===1&&s.width===2)));
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   const d=q('#ms-dset');await d.locator('[data-catalog=lineColor]').fill('#e73894');
   await d.locator('[data-catalog=width]').fill('3'); await d.locator('[data-catalog=width]').press('Tab');
   await d.locator('[data-catalog=opacity]').fill('62');await d.locator('[data-catalog=opacity]').press('Tab');
   await p.waitForFunction(()=>window.__strokes.some(s=>s.color==='#e73894'&&s.width===3&&Math.abs(s.opacity-.62)<.01));
   await d.getByRole('tab',{name:'Visibility'}).click();await d.locator('.draw-visibility summary').click();
   await d.locator('[data-draw-interval="2h"]').uncheck();await d.getByRole('button',{name:'Close',exact:true}).click();
   await shapes.click();await q('#cp-pop [data-draw-pick=highlighter]').click();
   await p.mouse.move(...xy(.32,.56));await p.mouse.down();
   await p.mouse.move(...xy(.45,.59),{steps:20});await p.mouse.up();
   await p.waitForFunction(()=>window.__strokes.some(s=>s.width===16&&Math.abs(s.opacity-.26)<.01));
   const saved=await read();assert.equal(saved.length,2);assert.equal(saved[1].type,'highlighter');assert.ok(saved[1].vertices.length>4);
   await p.mouse.click(...xy(.65,.27));await p.mouse.click(...xy(.42,.58)); // hit middle of broad marker, not an endpoint
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   assert.match(await d.innerText(),/Highlighter/);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.deepEqual(await read(),saved);assert.deepEqual(saved[0].hideOnIntervals,['2h']);
   assert.deepEqual(desk.errors,[]);assert.deepEqual(desk.writes,[]);
   await p.close();
   const touch=await setup(390,true),m=touch.p,session=await m.context().newCDPSession(m);
   await m.locator('[data-tab="draw"]').tap();
   const section=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Shapes & arrows'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Shapes & arrows'}).tap();
   await section.locator('[data-draw-pick=highlighter]').tap();
   const r=await m.locator('.cp-host').first().boundingBox();
   const send=(type,i)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:r.x+r.width*(.25+i*.025),y:r.y+r.height*(.37+Math.sin(i/2)*.035),id:1}]});
   await send('touchStart',0);await send('touchMove',3);await send('touchCancel',3);
   assert.deepEqual(await m.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]')),[]);
   await send('touchStart',0);for(let i=1;i<=10;i++)await send('touchMove',i);await send('touchEnd',10);
   await m.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='highlighter'&&d.vertices.length>=5));
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(touch.errors,[]);assert.deepEqual(touch.writes,[]);await m.close();
   console.log('X Charts /pro: real press-drag-release Brush and Highlighter, separate stroke width/color/opacity, actual canvas styling, middle hit, exact visibility/reload and mobile touch drawing; no browser errors or API mutations.');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

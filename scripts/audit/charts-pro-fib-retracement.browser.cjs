'use strict';
// Built /pro with a signed-in fixture. Every write remains in this Chromium
// context; all candles are deterministic, and requests off the fixture are blocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const { pulse } = require('./pro-ui.cjs');
const {chromium}=require('playwright');
const html=fs.readFileSync('out/charts-pro.html','utf8'), origin='https://fib-retracement.fixture.invalid';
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
     const text=CanvasRenderingContext2D.prototype.fillText;
     CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...args){
       if(this.canvas.classList.contains('ms-dr-cv')){
         const rows=window.__fibLabels||(window.__fibLabels=[]);rows.push({label,x,y});if(rows.length>400)rows.shift();
       }
       return text.call(this,label,x,y,...args);
     };
     const draw=CanvasRenderingContext2D.prototype.stroke;
     CanvasRenderingContext2D.prototype.stroke=function(...args){
       if(this.canvas.classList.contains('ms-dr-cv')){
        const t=window.__fibPaint||(window.__fibPaint=[]);t.push({alpha:this.globalAlpha,width:this.lineWidth,color:this.strokeStyle});if(t.length>250)t.shift();
       }
       return draw.apply(this,args);
     };
     if (!localStorage.getItem('cp-state')) localStorage.setItem('cp-state',JSON.stringify({n:1,sync:false,theme:'dark',cells:[{k:'xau',tf:'1h'}]}));
     if (!localStorage.getItem('ms-dr-fav')) localStorage.setItem('ms-dr-fav','["h","f"]');
     if (!localStorage.getItem('ms-tpl')) localStorage.setItem('ms-tpl',JSON.stringify([{n:'Prepared precise ratio',ty:'f',s:{fib:[{r:.312345678901,on:true,color:'#008866',label:'Desk level'}],fibReverse:true,fibFont:16}}]));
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
  const desk=await setup(1440),p=desk.p,q=s=>p.locator(s),dlg=q('#ms-dset');
  const plot=await q('.cp-host').first().boundingBox();
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]'));
  await q('#cp-rail [data-draw-family=fib]').click();await q('#cp-pop [data-draw-pick=f]').click();
  await p.mouse.click(plot.x+plot.width*.30,plot.y+plot.height*.31);
  await p.mouse.click(plot.x+plot.width*.62,plot.y+plot.height*.58);
  const raw=await read();assert.equal(raw.length,1);assert.equal(raw[0].type,'f');
  const open=()=>q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
  await open();
  assert.deepEqual(await dlg.getByRole('tab').allTextContents(),['Style','Coordinates','Visibility']);
  const levels=dlg.locator('.ret-fib-level');
  assert.equal(await levels.count(),24);
  const [a,b]=await levels.evaluateAll(nodes=>nodes.slice(0,2).map(n=>n.getBoundingClientRect().toJSON()));
  assert.equal(a.y,b.y);assert.ok(a.x<b.x);
  if(process.env.FIB_SCREENSHOT)await p.screenshot({path:process.env.FIB_SCREENSHOT});
  await dlg.getByRole('spinbutton',{name:'Ratio 1',exact:true}).fill('.078954321123');await dlg.getByRole('spinbutton',{name:'Ratio 1',exact:true}).press('Tab');
  await dlg.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(await read(),raw);
  await open();
  await dlg.locator('.ret-fib-footer summary').click();
  await dlg.getByRole('button',{name:'Prepared precise ratio',exact:true}).click();
  assert.equal(await dlg.getByRole('spinbutton',{name:'Ratio 1',exact:true}).inputValue(),'0.312345678901');
  await dlg.getByLabel('Colour 1',{exact:true}).fill('#e01f69');
  await dlg.locator('.ret-fib-more summary').click();
  const opacity=dlg.getByRole('spinbutton',{name:'Level opacity (%)',exact:true});
  await opacity.fill('49');await opacity.press('Tab');
  await p.waitForFunction(()=>window.__fibPaint.some(t=>t.color==='#e01f69'&&Math.abs(t.alpha-.49)<.01));
  await dlg.getByRole('combobox',{name:'Trendline width',exact:true}).selectOption('3');
  await dlg.getByRole('combobox',{name:'Labels horizontal',exact:true}).selectOption('left');
  await dlg.getByRole('combobox',{name:'Labels vertical',exact:true}).selectOption('bottom');
  await dlg.getByRole('combobox',{name:'Text horizontal',exact:true}).selectOption('right');
  await dlg.getByRole('combobox',{name:'Text vertical',exact:true}).selectOption('top');
  await dlg.locator('[data-fib-view=format]').selectOption('percent');
  await p.waitForFunction(()=>{
    const a=window.__fibLabels?.findLast(v=>v.label.startsWith('31.23456789%'));
    const b=window.__fibLabels?.findLast(v=>v.label==='Desk level');
    return a&&b&&b.x>a.x&&b.y<a.y;
  });

  await dlg.getByRole('tab',{name:'Coordinates'}).click();
  assert.equal(await dlg.getByRole('textbox',{name:'Start price',exact:true}).isVisible(),true);
  await dlg.getByRole('tab',{name:'Visibility'}).click();
  await dlg.locator('.draw-visibility summary').click();
  await dlg.locator('[data-draw-interval="2h"]').uncheck();
  assert.deepEqual(await read(),raw,'live preview is not a local storage save');
  await dlg.getByRole('button',{name:'OK',exact:true}).click();
  const [saved]=await read();
  assert.equal(saved.fib.find(r=>r.r===.312345678901).opacity,49);
  assert.deepEqual([saved.fibAlign,saved.fibLabelV,saved.fibTextH,saved.fibTextV,saved.fibPercent],['left','bottom','right','top',true]);
  assert.equal(saved.fibTrend.width,3);assert.deepEqual(saved.hideOnIntervals,['2h']);assert.equal(saved.fib.length,24);
  const editLevel=async painted=>{
    await p.waitForFunction(s=>window.__fibLabels.some(v=>v.label===s),painted);
    const label=await p.evaluate(s=>window.__fibLabels.findLast(v=>v.label===s),painted);
    const host=await q('.cp-host').first().boundingBox();
    await p.mouse.dblclick(host.x+label.x+9,host.y+label.y-5);
    const editor=p.locator('dialog.msd[open]');
    await editor.getByText('Edit Fibonacci level text',{exact:true}).waitFor();
    return editor;
  };
  let note=await editLevel('Desk level');
  await note.getByRole('textbox').fill('Cancelled text');
  await note.getByRole('button',{name:'Cancel'}).click();
  await q('dialog.msd').waitFor({state:'detached'});
  assert.deepEqual(await read(),[saved]);
  note=await editLevel('Desk level');
  await note.getByRole('textbox').fill('Direct from chart');
  await note.getByRole('button',{name:'Save'}).click();
  await q('dialog.msd').waitFor({state:'detached'});
  await p.waitForFunction(()=>window.__fibLabels.some(x=>x.label==='Direct from chart'));
  const [renamed]=await read();
  assert.equal(renamed.fib.find(x=>x.r===.312345678901).label,'Direct from chart');
  assert.deepEqual(renamed.fib.filter(x=>x.r!==.312345678901),saved.fib.filter(x=>x.r!==.312345678901));
  note=await editLevel('Direct from chart');
  await note.getByRole('textbox').fill('');
  await note.getByRole('button',{name:'Save'}).click();
  await q('dialog.msd').waitFor({state:'detached'});
  await p.waitForFunction(()=>!JSON.parse(localStorage.getItem('ms-dr-xau')).at(0).fib.find(x=>x.r===.312345678901).label);
  const afterText=await read();
  await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
  assert.deepEqual(await read(),afterText);assert.deepEqual(desk.errors,[]);assert.deepEqual(desk.writes,[]);
  console.log('Desktop /pro Fib Retracement: 24 two-column slots, three tabs, real template apply, exact ratio, painted opacity, Cancel rollback, OK persistence coordinate/visibility sections, and direct label edit/cancel/clear with reload.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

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
     const paintText=CanvasRenderingContext2D.prototype.fillText;
     CanvasRenderingContext2D.prototype.fillText=function(text,...args){
       if(typeof text==='string'&&/^-?\d+\.\d° on screen$/.test(text))window.__drawnTrendAngle=text;
       if(typeof text==='string'&&text.startsWith('Δ ')&&this.fillStyle==='#f5f7fd')window.__drawnInfoLine=text;
       return paintText.call(this,text,...args);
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
   const {p,errors,writes}=await setup(1440);
   const q=s=>p.locator(s),group=k=>q('#cp-rail [data-draw-family="'+k+'"]'),pop=q('#cp-pop'),fav=q('#ms-favbar'),cursor=q('#ms-favbar [data-fav-cursor]');
   assert.equal(await q('#cp-rail [data-draw-family]:visible').count(),8);
   assert.deepEqual(await q('#ms-dr-bar > button[data-dt]:visible').evaluateAll(b=>b.map(x=>x.dataset.dt).sort()),['','h','lp','m','sp','v'],'the cursor and the five quick tools');
   assert.ok((await q('#cp-rail').boundingBox()).width<=52);
   assert.equal(await cursor.getAttribute('aria-expanded'),'false');
   // Enter and Esc restore focus; the panel sits right beside the horizontal position of the rail.
   // Take the name during the click event itself, before the next animation frame.
   await p.evaluate(()=>document.addEventListener('click',e=>{
     if(e.target.closest('[data-draw-family="lines"]'))window.__drawingNameOnOpen=document.querySelector('#cp-pop').getAttribute('aria-label');
   },{once:true}));
   await group('lines').focus();await p.keyboard.press('Enter');await pop.waitFor();
   assert.equal(await p.evaluate(()=>window.__drawingNameOnOpen),'Lines & channels');
   assert.equal(await group('lines').getAttribute('aria-expanded'),'true');
   assert.equal(await pop.getAttribute('aria-label'),'Lines & channels');
   assert.ok((await pop.boundingBox()).x>(await q('#cp-rail').boundingBox()).x+(await q('#cp-rail').boundingBox()).width);
   await p.keyboard.press('Escape');await pop.waitFor({state:'hidden'});
   assert.ok(await group('lines').evaluate(el=>el===document.activeElement));
   const all=[];
   for(const k of ['lines','fib','studies','forecast','ranges','shapes','waves','notes']){
     await group(k).click();await pop.waitFor();
     all.push(...await pop.locator('[data-draw-pick]').evaluateAll(els=>els.map(e=>e.dataset.drawPick)));
     await p.keyboard.press('Escape');await pop.waitFor({state:'hidden'});
   }
   assert.equal(all.length,69);assert.equal(new Set(all).size,69);assert.ok(all.includes('fbt')&&all.includes('avp')&&all.includes('pitchfan')&&all.includes('gannbox')&&all.includes('frvp')&&all.includes('xabcd')&&all.includes('abcd'));
   await group('lines').click();
   const star=pop.locator('[data-draw-star="ray"]');await star.click();assert.equal(await star.getAttribute('aria-pressed'),'true');
   assert.ok(await pop.isVisible(),'starring does not make a drawing or close the menu');
   assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-fav'))),['h','f','ray']);
   await p.keyboard.press('Escape');
   await cursor.hover();assert.equal(await cursor.getAttribute('aria-expanded'),'true');
   assert.deepEqual(await fav.locator('[data-dt]').evaluateAll(els=>els.map(e=>e.dataset.dt)),['h','f','ray']);
   const grip=await fav.locator('[data-fgrip]').boundingBox(),f0=await fav.boundingBox();
   await p.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await p.mouse.down();
   await p.mouse.move(grip.x+grip.width/2-85,grip.y+grip.height/2-45,{steps:5});
   assert.equal(await cursor.getAttribute('aria-expanded'),'true','drag keeps the favourites expanded');
   await p.mouse.up();
   const f1=await fav.boundingBox();assert.ok(Math.abs(f1.x-f0.x)>50&&Math.abs(f1.y-f0.y)>20);
   assert.deepEqual(await fav.locator('[data-dt]').evaluateAll(els=>els.map(e=>e.dataset.dt)),['h','f','ray']);
   await p.mouse.move(20,25);assert.equal(await cursor.getAttribute('aria-expanded'),'false');
   const plot=await q('.cp-host').first().boundingBox();
   for(const [family,type,layer] of [['lines','ray',0],['lines','extended',1],['ranges','pr',2],['ranges','dr',3]]){
     await group(family).click();await pop.locator('[data-draw-pick="'+type+'"]').click();await pop.waitFor({state:'hidden'});
     assert.equal(await p.evaluate(()=>window.MSDraw.state().tool),type);
     assert.equal(await group(family).getAttribute('data-group-active'),'');
     await p.mouse.click(plot.x+Math.round(plot.width*.38),plot.y+Math.round(plot.height*(.21+layer*.09)));
     assert.equal(await p.evaluate(()=>window.MSDraw.state().draft),true);
     await p.mouse.click(plot.x+Math.round(plot.width*.58),plot.y+Math.round(plot.height*(.29+layer*.09)));
     await p.waitForFunction((k)=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(x=>x.type===k),type);
   }
   const actual=await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')));
   assert.deepEqual(actual.map(d=>d.type),['ray','extended','pr','dr']);
   for(const d of actual){assert.ok(d.t2>d.t1);assert.ok(d.p1>d.p2);}
   await group('fib').click();await pop.locator('[data-draw-pick="fe"]').click();
   await p.mouse.click(plot.x+plot.width*.39,plot.y+plot.height*.32);
   assert.equal(await p.evaluate(()=>window.MSDraw.state().tool),'fe');
   assert.match(await p.evaluate(()=>window.MSDraw.state().hint),/end of the move/);
   await p.mouse.click(plot.x+plot.width*.50,plot.y+plot.height*.22);
   assert.match(await p.evaluate(()=>window.MSDraw.state().hint),/end of the pullback/);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).length),4);
   await p.mouse.click(plot.x+plot.width*.61,plot.y+plot.height*.28);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='fe'));
   const project=()=>p.evaluate(()=>{
     const d=JSON.parse(localStorage.getItem('ms-dr-xau')).find(d=>d.type==='fe');
     return {d,levels:window.BT.fibRows(d).filter(v=>v.on).map(v=>[v.r,window.BT.fibPrice(d,v.r)])};
   });
   let fib=await project();assert.ok(fib.d.t1<fib.d.t2&&fib.d.t2<fib.d.t3);
   assert.ok(fib.d.p1<fib.d.p3&&fib.d.p3<fib.d.p2);
   assert.equal(fib.levels.find(([r])=>r===1)[1],fib.d.p3+(fib.d.p2-fib.d.p1));
   await q('#ms-dsel').getByRole('button',{name:'Levels',exact:true}).click();
   await q('#ms-dset input[aria-label="Pullback end (C) price"]').waitFor();
   await q('#ms-dset input[data-fopt="fibLog"]').check();
   const ratio=q('#ms-dset input[data-frow="r"][value="0.618"]');
   await ratio.fill('0.7');await ratio.press('Tab');
   await p.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('ms-dr-xau')).find(d=>d.type==='fe');return d.fibLog&&d.fib?.some(v=>v.r===.7);});
   fib=await project();
   assert.ok(Math.abs(fib.levels.find(([r])=>r===.7)[1]-fib.d.p3*Math.pow(fib.d.p2/fib.d.p1,.7))<1e-9);
   await q('#ms-dset [data-x]').click();
   const fibAnchors=[fib.d.t1,fib.d.p1,fib.d.t2,fib.d.p2,fib.d.t3,fib.d.p3];
   await p.evaluate(()=>window.msDrawTemplates());
   await q('#ms-tpl').getByRole('button',{name:/^Fibonacci proof/}).click();
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).find(x=>x.type==='fe').fib?.some(v=>v.r===.31));
   fib=await project();
   assert.deepEqual([fib.d.t1,fib.d.p1,fib.d.t2,fib.d.p2,fib.d.t3,fib.d.p3],fibAnchors,'restoring a template cannot move anchors');
   assert.equal(fib.d.fibReverse,true);assert.equal(fib.d.fibLog,undefined);assert.equal(fib.d.fibFont,16);
   assert.equal(fib.d.fib[0].label,'Desk level');assert.equal(fib.d.fib[0].color,'#008866');
   await q('#ms-tpl [data-x]').click();
   await group('lines').click();await pop.locator('[data-draw-pick="angle"]').click();
   await p.mouse.click(plot.x+plot.width*.39,plot.y+plot.height*.51);
   await p.mouse.click(plot.x+plot.width*.55,plot.y+plot.height*.38);
   await p.waitForFunction(()=>window.__drawnTrendAngle&&JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='angle'));
   assert.ok(parseFloat(await p.evaluate(()=>window.__drawnTrendAngle))>0);
   await group('fib').click();await pop.locator('[data-draw-pick="ft"]').click();
   await p.mouse.click(plot.x+plot.width*.34,plot.y+plot.height*.52);
   await p.mouse.click(plot.x+plot.width*.46,plot.y+plot.height*.51);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='ft'&&d.t2>d.t1));
   await group('lines').click();await pop.locator('[data-draw-pick="reg"]').click();
   const anchor=plot.x+plot.width*.36;
   await p.mouse.click(anchor,plot.y+plot.height*.49);
   await p.mouse.click(anchor,plot.y+plot.height*.43);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='reg')),false);
   assert.equal(await p.evaluate(()=>window.MSDraw.state().tool),'reg');
   await p.mouse.click(plot.x+plot.width*.63,plot.y+plot.height*.45);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='reg'&&d.t2>d.t1));
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   await q('#ms-dset [data-reg="regSource"]').selectOption('hl2');
   const upper=q('#ms-dset [data-reg="regUp"]');await upper.fill('3.25');await upper.press('Tab');
   await q('#ms-dset [data-reg="regHideDn"]').check();
   await q('#ms-dset [data-reg="regRight"]').check();
   await p.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('ms-dr-xau')).find(d=>d.type==='reg');return d.regSource==='hl2'&&d.regUp===3.25&&d.regHideDn&&d.regRight;});
   await q('#ms-dset [data-x]').click();
   await group('lines').click();await pop.locator('[data-draw-pick="info"]').click();
   await p.mouse.click(plot.x+plot.width*.35,plot.y+plot.height*.57);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='info')),false);
   await p.mouse.click(plot.x+plot.width*.60,plot.y+plot.height*.35);
   await p.waitForFunction(()=>window.__drawnInfoLine&&JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type==='info'&&d.t1<d.t2&&d.p1<d.p2));
   assert.match(await p.evaluate(()=>window.__drawnInfoLine),/^Δ \+.*%$/);
   await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
   await q('#ms-dset [data-info="infoHidePercent"]').uncheck();
   await p.waitForFunction(()=>window.__drawnInfoLine&&!window.__drawnInfoLine.includes('%'));
   await q('#ms-dset [data-x]').click();

   for(const [family,type] of [['lines','flat'],['lines','disjoint'],['shapes','circle'],['shapes','rotbox'],['fib','pfi'],['fib','pfs'],['fib','pfm'],['shapes','arc'],['shapes','curve'],['shapes','doublecurve'],['shapes','path'],['shapes','polyline']]){
     await group(family).click();await pop.locator('[data-draw-pick="'+type+'"]').click();
     const pts=type==='doublecurve'?[[.30,.63],[.68,.46],[.45,.35],[.57,.66]]:type==='circle'?[[.42,.45],[.49,.53]]:[[.41,.63],[.53,.39],[.57,.56]];
     for(const [x,y] of pts)await p.mouse.click(plot.x+plot.width*x,plot.y+plot.height*y);
     if(type==='path')await q('#ms-dhint [data-finish-path]').click();
     if(type==='polyline')await p.mouse.click(plot.x+plot.width*pts[0][0],plot.y+plot.height*pts[0][1]);
     await p.waitForFunction(t=>JSON.parse(localStorage.getItem('ms-dr-xau')).some(d=>d.type===t),type);
     await q('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).click();
     await q('#ms-dset [data-catalog="line"]').selectOption('dot');
     const color=q('#ms-dset [data-catalog="lineColor"]');
     await color.fill('#2244aa');
     const tabs=q('#ms-dset');
     await tabs.getByRole('tab',{name:'Coordinates'}).click();
     await tabs.getByRole('tabpanel',{name:'Coordinates'}).locator('input[data-sf="p"]').first().waitFor();
     if(type==='doublecurve'){
       const field=tabs.getByRole('textbox',{name:'Second bend control loaded bar number'});
       await field.fill('15');await field.press('Tab');
     }
     if(type==='path'){
       const field=tabs.getByRole('textbox',{name:'Point 3 loaded bar number'}),date=tabs.getByRole('textbox',{name:'Point 3 date and time, UTC'});
       const prior=await date.inputValue();
       await field.fill('0');await field.press('Tab');assert.equal(await date.inputValue(),prior);
       await field.fill('99999');await field.press('Tab');assert.equal(await date.inputValue(),prior);
       await field.fill('10');await field.press('Tab');assert.equal(await date.inputValue(),'2026-03-01 09:00');
       await date.fill('2026-02-31 09:00');await date.press('Tab');assert.equal(await date.inputValue(),'2026-03-01 09:00');
       await date.fill('2026-03-01 09:00:15');await date.press('Tab');assert.equal(await field.inputValue(),'');
       await field.fill('10');await field.press('Tab');
     }

     await tabs.getByRole('tab',{name:'Style'}).click();
     if(type==='disjoint'){
       await tabs.locator('[data-catalog="extend"]').selectOption('both');
       await tabs.locator('[data-catalog="showPrices"]').check();
       await tabs.getByRole('tab',{name:'Text',exact:true}).click();
       const label=tabs.locator('[data-catalog="text"]');
       await label.fill('<note>');await label.press('Tab');
     }
     if(type==='arc'||type==='curve'||type==='doublecurve'){
       if(type!=='arc')await tabs.locator('[data-catalog="extend"]').selectOption('both');
       await tabs.getByRole('tab',{name:'Visibility'}).click();
       await tabs.getByRole('tabpanel',{name:'Visibility'}).waitFor();
     }
     if(type==='pfm'){
       await tabs.getByText('Pitchfork levels',{exact:true}).click();
       const level=tabs.locator('[data-fork-level="ratio"][data-fi="0"]');
       await level.fill('0.618');await level.press('Tab');
       await tabs.locator('[data-fork-level="width"][data-fi="0"]').selectOption('3');
     }
     await q('#ms-dset [data-x]').click();
   }
   await p.reload();await group('lines').waitFor();
   assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-fav'))),['h','f','ray']);
   assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).map(d=>d.type)),['ray','extended','pr','dr','fe','angle','ft','reg','info','flat','disjoint','circle','rotbox','pfi','pfs','pfm','arc','curve','doublecurve','path','polyline']);
   const newDrawing=type=>p.evaluate(t=>JSON.parse(localStorage.getItem('ms-dr-xau')).find(x=>x.type===t),type);
   assert.equal((await newDrawing('arc')).shapeStyle.line,'dot');
   assert.equal((await newDrawing('curve')).shapeStyle.extend,'both');
   assert.equal((await newDrawing('doublecurve')).t4,start+14*3600);
   assert.equal((await newDrawing('doublecurve')).shapeStyle.extend,'both');
   assert.equal((await newDrawing('path')).vertices.length,3);
   assert.equal((await newDrawing('path')).vertices[2][0],start+9*3600);
   assert.equal((await newDrawing('polyline')).closed,true);
   const scoped=await newDrawing('disjoint'),pitch=await newDrawing('pfm'),circle=await newDrawing('circle');
   assert.deepEqual([scoped.shapeStyle.extend,scoped.shapeStyle.showPrices,scoped.shapeStyle.text],['both',true,'<note>']);
   assert.deepEqual([pitch.shapeStyle.levels[0].ratio,pitch.shapeStyle.levels[0].width,pitch.shapeStyle.line],[.618,3,'dot']);
   assert.equal(circle.shapeStyle.lineColor,'#2244aa');
   const fit=await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).find(d=>d.type==='reg'));
   assert.deepEqual([fit.regSource,fit.regUp,fit.regHideDn,fit.regRight],['hl2',3.25,true,true]);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).find(d=>d.type==='info').infoHidePercent),true);
   assert.deepEqual(await project(),fib,'three anchors, log mode and custom ratios persist');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   const nextPlot=await q('.cp-host').first().boundingBox();
   const arrowClick=(x,y)=>p.mouse.click(nextPlot.x+nextPlot.width*x,nextPlot.y+nextPlot.height*y);
   for(const [type,x,y] of [['arrowmarker',.43,.47],['arrowup',.55,.50],['arrowdown',.69,.61]]){
     await group('shapes').click();await pop.locator('[data-draw-pick="'+type+'"]').click();
     await arrowClick(x,y);
     if(type==='arrowmarker'){
       assert.equal(await p.evaluate(()=>window.MSDraw.state().draft),true);
       await arrowClick(.62,.36);
     }
     await p.waitForFunction(k=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type===k),type);
     await q('#ms-dsel [data-set][aria-label="Settings"]').click();
     await q('#ms-dset [data-catalog-tab="text"]').click();
     await q('#ms-dset [data-catalog="text"]').fill(type+' proof');
     await q('#ms-dset [data-catalog="text"]').press('Tab');
     await q('#ms-dset [data-catalog-tab="visibility"]').click();
     await q('#ms-dset .draw-visibility summary').click();
     await q('#ms-dset [data-draw-interval="1m"]').uncheck();
     await q('#ms-dset [data-x]').click();
   }
   const arrowRows=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).filter(d=>d.type.startsWith('arrow')));
   const arrows=await arrowRows();
   assert.deepEqual(arrows.map(d=>[d.type,Number.isFinite(d.t2),d.shapeStyle.text,d.hideOnIntervals]),[
     ['arrowmarker',true,'arrowmarker proof',['1m']],['arrowup',false,'arrowup proof',['1m']],['arrowdown',false,'arrowdown proof',['1m']]]);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.deepEqual(await arrowRows(),arrows);
   await group('fib').click();
   await pop.locator('[data-draw-pick="fibchannel"]').click();
   const channelPlot=await q('.cp-host').first().boundingBox();
   const point=(x,y)=>p.mouse.click(channelPlot.x+channelPlot.width*x,channelPlot.y+channelPlot.height*y);
   await point(.37,.38);await point(.53,.30);await point(.64,.49);
   const readChannel=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').find(d=>d.type==='fibchannel'));
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='fibchannel'));
   assert.ok((await readChannel()).t3>(await readChannel()).t2);
   await q('#ms-dsel [data-set][aria-label="Settings"]').click();
   await q('#ms-dset [data-fopt="ext"]').check();
   await q('#ms-dset [data-catalog-tab="coordinates"]').click();
   assert.equal(await q('#ms-dset [data-sf="bar"]:visible').count(),3);
   await q('#ms-dset [data-catalog-tab="visibility"]').click();
   await q('#ms-dset .draw-visibility summary').click();
   await q('#ms-dset [data-draw-interval="1m"]').uncheck();
   await q('#ms-dset [data-x]').click();
   const channel=await readChannel();assert.equal(channel.ext,true);assert.deepEqual(channel.hideOnIntervals,['1m']);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.deepEqual(await readChannel(),channel);
   await group('fib').click();await pop.locator('[data-draw-pick="gannfan"]').click();
   const fanBox=await q('.cp-host').first().boundingBox();
   const placeFan=(x,y)=>p.mouse.click(fanBox.x+fanBox.width*x,fanBox.y+fanBox.height*y);
   await placeFan(.39,.42);await placeFan(.61,.30);
   const readFan=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').find(d=>d.type==='gannfan'));
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='gannfan'));
   const d=await readFan();assert.ok(d.t2>d.t1&&d.p2>d.p1);
   await q('#ms-dsel [data-set][aria-label="Settings"]').click();
   assert.equal(await q('#ms-dset [data-fork-level="on"]:checked').count(),9);
   await q('#ms-dset').getByRole('checkbox',{name:'Show 1/1',exact:true}).uncheck();
   await q('#ms-dset').getByRole('checkbox',{name:'Hide labels'}).check();
   await q('#ms-dset [data-catalog-tab="coordinates"]').click();
   assert.equal(await q('#ms-dset [data-sf="bar"]:visible').count(),2);
   await q('#ms-dset [data-catalog-tab="visibility"]').click();
   await q('#ms-dset .draw-visibility summary').click();
   await q('#ms-dset [data-draw-interval="1m"]').uncheck();
   await q('#ms-dset [data-x]').click();
   const fan=await readFan();assert.equal(fan.shapeStyle.levels[4].on,false);assert.equal(fan.shapeStyle.gannHideLabels,true);
   assert.deepEqual(fan.hideOnIntervals,['1m']);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();assert.deepEqual(await readFan(),fan);
   await group('fib').click();await pop.locator('[data-draw-pick="pitchfan"]').click();
   const fanRegion=await q('.cp-host').first().boundingBox();
   for(const [x,y] of [[.37,.60],[.55,.32],[.68,.47]])await p.mouse.click(fanRegion.x+fanRegion.width*x,fanRegion.y+fanRegion.height*y);
   const readPitch=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').find(d=>d.type==='pitchfan'));
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='pitchfan'));
   await q('#ms-dsel [data-set][aria-label="Settings"]').click();
   assert.equal(await q('#ms-dset [data-fork-level=on]:checked').count(),8);
   await q('#ms-dset').getByRole('checkbox',{name:'Show Level -1',exact:true}).uncheck();
   await q('#ms-dset').getByRole('checkbox',{name:'Use one colour'}).check();
   await q('#ms-dset [data-catalog=fillOpacity]').fill('42');await q('#ms-dset [data-catalog=fillOpacity]').press('Tab');
   await q('#ms-dset [data-catalog-tab=coordinates]').click();
   assert.equal(await q('#ms-dset [data-sf=bar]:visible').count(),3);
   await q('#ms-dset [data-catalog-tab=visibility]').click();
   await q('#ms-dset .draw-visibility summary').click();
   await q('#ms-dset [data-draw-interval="1m"]').uncheck();
   await q('#ms-dset [data-x]').click();
   const savedPitch=await readPitch();
   assert.equal(savedPitch.shapeStyle.levels[1].on,false);assert.equal(savedPitch.shapeStyle.oneColor,true);
   assert.equal(savedPitch.shapeStyle.fillOpacity,42);assert.deepEqual(savedPitch.hideOnIntervals,['1m']);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();assert.deepEqual(await readPitch(),savedPitch);
   await group('fib').click();await pop.locator('[data-draw-pick="gannbox"]').click();
   const gridPlot=await q('.cp-host').first().boundingBox();
   const placeBox=(x,y)=>p.mouse.click(gridPlot.x+gridPlot.width*x,gridPlot.y+gridPlot.height*y);
   await placeBox(.34,.43);await placeBox(.68,.30);
   const readBox=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').find(d=>d.type==='gannbox'));
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='gannbox'));
   const placed=await readBox();assert.ok(placed.t2>placed.t1&&placed.p2>placed.p1);
   await q('#ms-dsel [data-set][aria-label="Settings"]').click();
   const settings=q('#ms-dset');
   await settings.getByRole('checkbox',{name:'Show time level 1',exact:true}).uncheck();
   const boxRatio=settings.getByRole('spinbutton',{name:'Ratio for price level 1',exact:true});
   await boxRatio.fill('0.2');await boxRatio.press('Tab');
   await settings.getByRole('checkbox',{name:'Corner diagonals'}).check();
   await settings.getByRole('tab',{name:'Coordinates'}).click();
   assert.equal(await settings.locator('[data-sf="bar"]:visible').count(),2);
   await settings.getByRole('tab',{name:'Visibility'}).click();
   if(!await settings.locator('.draw-visibility').evaluate(el=>el.open))await settings.locator('.draw-visibility summary').click();
   await settings.locator('[data-draw-interval="1m"]').uncheck();
   await settings.locator('[data-x]').click();
   const box=await readBox();assert.equal(box.shapeStyle.gannBox.time[0].on,false);assert.equal(box.shapeStyle.gannBox.price[0].ratio,.2);
   assert.equal(box.shapeStyle.gannBox.angles,true);assert.deepEqual(box.hideOnIntervals,['1m']);
   await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();assert.deepEqual(await readBox(),box);
   {
     const box=await q('.cp-host').first().boundingBox();
     const pivots=[[.26,.31],[.39,.50],[.52,.34],[.65,.54],[.73,.39]];
     const patterns=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').filter(d=>['xabcd','abcd'].includes(d.type)));
     for(const [type,n] of [['xabcd',5],['abcd',4]]){
       await group('waves').click();await pop.locator('[data-draw-pick="'+type+'"]').click();
       for(const [x,y] of pivots.slice(0,n-1))await p.mouse.click(box.x+box.width*x,box.y+box.height*y);
       assert.equal((await patterns()).some(d=>d.type===type),false,'unfinished pattern is not persisted');
       const [x,y]=pivots[n-1];await p.mouse.click(box.x+box.width*x,box.y+box.height*y);
       const before=(await patterns()).find(d=>d.type===type);assert.equal(before.vertices.length,n);
       await q('#ms-dsel [data-set][aria-label="Settings"]').click();
       const dlg=q('#ms-dset');await dlg.getByRole('checkbox',{name:'Hide ratios'}).check();
       await dlg.getByRole('tab',{name:'Coordinates'}).click();
       assert.equal(await dlg.locator('[data-sf="bar"]:visible').count(),n);
       const end=dlg.getByRole('textbox',{name:'D price',exact:true});const newPrice=+(+await end.inputValue()+.55).toFixed(2);
       await end.fill(String(newPrice));await end.press('Tab');
       await dlg.getByRole('tab',{name:'Visibility'}).click();
       await dlg.locator('.draw-visibility summary').click();
       await dlg.locator('[data-draw-interval="1m"]').uncheck();
       await dlg.locator('[data-x]').click();
       const after=(await patterns()).find(d=>d.type===type);
       assert.equal(after.vertices.at(-1)[1],newPrice);assert.deepEqual(after.vertices.slice(0,-1),before.vertices.slice(0,-1));
       assert.equal(after.shapeStyle.patternHideRatios,true);assert.deepEqual(after.hideOnIntervals,['1m']);
     }
     const saved=await patterns();await p.reload();await p.getByRole('region',{name:/1h chart, last price/}).waitFor();assert.deepEqual(await patterns(),saved);
   }
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
   console.log('X Charts desktop: all 61 drawings grouped exactly once; real Info Line/Fib/time-zone/regression/angle placements, catalog placements including Pitchfan, Gann Box, XABCD and ABCD, plus persisted style/text/level settings; keyboard, stars, favourites drag, reload, zero app writes/errors.');
   await p.close();
   const mobile=await setup(390,true),m=mobile.p;
   await m.locator('[data-tab="draw"]').tap();
   const section=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Ranges & positions'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Ranges & positions'}).tap();
   await section.locator('[data-draw-pick="dr"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'dr');
   await m.locator('[data-tab="draw"]').tap();
   const lines=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Lines & channels'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Lines & channels'}).tap();
   await lines.locator('[data-draw-pick="info"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'info');
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await m.locator('[data-tab="draw"]').tap();
   const shapes=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Shapes & arrows'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Shapes & arrows'}).tap();
   await shapes.locator('[data-draw-pick="circle"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'circle');
   await m.locator('[data-tab="draw"]').tap();
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Shapes & arrows'}).tap();
   await shapes.locator('[data-draw-pick="curve"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'curve');
   await m.locator('[data-tab="draw"]').tap();
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Shapes & arrows'}).tap();
   await shapes.locator('[data-draw-pick="doublecurve"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'doublecurve');
   const area=await m.getByRole('region',{name:/1h chart, last price/}).boundingBox();
   for(const [x,y] of [[.29,.61],[.61,.48],[.43,.37],[.49,.69]])
     await m.touchscreen.tap(area.x+area.width*x,area.y+area.height*y);
   await m.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='doublecurve'&&Number.isFinite(d.t4)));
   await m.locator('[data-tab="draw"]').tap();
   const gannMenu=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Fibonacci & pitchfork'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Fibonacci & pitchfork'}).tap();
   await gannMenu.locator('[data-draw-pick="gannbox"]').tap();
   for(const [x,y] of [[.25,.39],[.65,.64]])await m.touchscreen.tap(area.x+area.width*x,area.y+area.height*y);
   await m.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='gannbox'&&d.t2>d.t1&&d.p2<d.p1));
   const waves=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Patterns & waves'});
   for(const [type,n] of [['xabcd',5],['abcd',4]]){
     await m.locator('[data-tab="draw"]').tap();
     await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Patterns & waves'}).tap();
     await waves.locator('[data-draw-pick="'+type+'"]').tap();
     for(const [x,y] of [[.20,.50],[.32,.32],[.43,.52],[.53,.34],[.64,.50]].slice(0,n))
       await m.touchscreen.tap(area.x+area.width*x,area.y+area.height*y);
     await m.waitForFunction(([type,n])=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type===type&&d.vertices.length===n),[type,n]);
   }
   await m.reload();await m.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.equal(await m.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).filter(d=>['xabcd','abcd'].includes(d.type)).length),2);
   assert.deepEqual(mobile.errors,[]);assert.deepEqual(mobile.writes,[]);
   await m.locator('[data-tab="draw"]').tap();
   const fibMobile=m.locator('#cp-pop .cp-draw-section').filter({hasText:'Fibonacci & pitchfork'});
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Fibonacci & pitchfork'}).tap();
   await fibMobile.locator('[data-draw-pick="pitchfan"]').tap();
   const touchPlot=await m.locator('.cp-host').first().boundingBox();
   for(const [x,y] of [[.26,.59],[.48,.35],[.60,.50]])await m.touchscreen.tap(touchPlot.x+touchPlot.width*x,touchPlot.y+touchPlot.height*y);
   await m.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='pitchfan'));
   await m.locator('[data-tab="draw"]').tap();
   await m.locator('#cp-pop [data-draw-tab]').filter({hasText:'Fibonacci & pitchfork'}).tap();
   await fibMobile.locator('[data-draw-pick="fbt"]').tap();
   assert.equal(await m.evaluate(()=>window.MSDraw.state().tool),'fbt');
   for(const [x,y] of [[.25,.48],[.50,.34],[.61,.62]])await m.touchscreen.tap(touchPlot.x+touchPlot.width*x,touchPlot.y+touchPlot.height*y);
   await m.waitForFunction(()=>JSON.parse(localStorage.getItem('ms-dr-xau')||'[]').some(d=>d.type==='fbt'&&d.t1<d.t2&&d.t3>d.t2));
   await m.locator('#ms-dsel').getByRole('button',{name:'Settings',exact:true}).tap();
   const timeSettings=m.locator('#ms-dset');
   await timeSettings.getByRole('tab',{name:'Coordinates',exact:true}).tap();
   assert.equal(await timeSettings.locator('[data-sf=bar]').count(),3,'all three anchors expose loaded-bar coordinates');
   await timeSettings.getByRole('button',{name:'Cancel',exact:true}).tap();
   await m.reload();await m.getByRole('region',{name:/1h chart, last price/}).waitFor();
   assert.equal(await m.evaluate(()=>JSON.parse(localStorage.getItem('ms-dr-xau')).filter(d=>d.type==='fbt').length),1);
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(mobile.errors,[]);assert.deepEqual(mobile.writes,[]);
   console.log('X Charts mobile: named Draw sheet families and valid touch placements for Trend-Based Fib Time, Double Curve, Pitchfan, Gann Box, XABCD and ABCD, no overflow or app writes/errors.');
   await m.close();
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

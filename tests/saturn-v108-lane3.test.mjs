import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
async function preview(prices){const p=page(prices);await p.ok(cmd);return p;}
const plot='preview spread oscillator over last 4 bars';
async function plotted(prices){
 const p=await preview(prices);await p.ok(plot);await p.ok('approve drawing');return p;
}
const first='annotate first spread crossing',selected='highlight selected spread crossing',last='mark latest spread signal crossing';
async function note(p,q=first){await p.ok(q);await p.ok('approve drawing');}
function rings(p){
 const ops=[],context=new Proxy({measureText:()=>({width:90})},{get:(o,k)=>o[k]??((...a)=>ops.push([k,...a]))});
 p.layers.find(l=>l.paneViews()[0].zOrder?.()==='top').paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 return ops.filter(o=>o[0]==='arc').map(o=>o.slice(1,4));
}
test('selection required and exact evidence survives preview',async()=>{
 const p=await preview();assert.equal((await p.ask(selected)).ok,false);await p.ok('show first spread crossing');
 assert.match(await p.ok(selected),/panel 2 .*down at 2023-11-14 22:18:20 UTC.*Prior side.*Cross • .*close 12.*spread .*signal .*histogram .*Candle only/s);
 assert.equal(p.layers.length,0);
});
test('UTC selector draws the exact close on the candle without requiring a plot',async()=>{
 const p=await preview();await note(p,'pin spread crossing at 2023-11-14 22:20:20 UTC');
 assert.deepEqual(rings(p),[[7,188,5]]);
});
test('linked plot receives both rings on exact candle using its independent transform',async()=>{
 const p=await plotted();assert.match(await p.ok(first),/Highlight the matching/);await p.ok('approve drawing');
 const a=rings(p);assert.equal(a.length,3);assert.deepEqual(a[0],[5,188,5]);assert.equal(a[1][0],5);assert.equal(a[2][0],5);
 assert.ok(a[1][1]>a[2][1]&&a[2][1]>272);
});
test('filtered direction and window reject unavailable annotations',async()=>{
 const p=await preview();await p.ok('filter spread crossings to up over last 2 bars');
 for(const q of ['mark down spread crossing','mark spread crossing 2','annotate spread crossing at 2023-11-14 22:18:20 UTC'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok(first),/up, last 2.*1 of 1.*up at/);
});
test('pending revision disarms queued approval and updates cursor only after approval',async()=>{
 const p=await plotted();await p.ok(first);const old=p.plan('approve drawing');
 assert.match(await p.ok('annotate next spread crossing'),/2 of 2.*up at/);assert.equal((await tasks.run(old,p.env)).ok,false);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);assert.match(await p.ok('selected spread crossing'),/2 of 2/);
});
test('cancel leaves previous cursor and drawing untouched',async()=>{
 const p=await plotted();await note(p);const orig=p.layers.slice();await p.ok(last);await p.ok('cancel spread annotation');
 assert.deepEqual(p.layers,orig);assert.match(await p.ok('selected spread crossing'),/1 of 2/);
});
test('replace then undo restores earlier annotation then removes just the note',async()=>{
 const p=await plotted(),plot=p.layers[0];await note(p);const original=p.layers[1];
 assert.match(await p.ok(last),/Replace annotation/);await p.ok('approve drawing');assert.equal(p.layers.length,2);assert.equal(rings(p)[0][0],7);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[plot,original]);await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[plot]);
});
test('blocks repeated note and overlapping marker set in either order',async()=>{
 const p=await preview();await note(p);assert.equal((await p.ask(first)).ok,false);assert.equal((await p.ask(marks)).ok,false);
 const m=await preview();await m.ok(marks);await m.ok('approve drawing');assert.equal((await m.ask(first)).ok,false);
});
test('outside approved plot dates stays candle only',async()=>{
 const p=await preview();await p.ok('plot spread last 2 bars');await p.ok('approve drawing');
 assert.match(await p.ok(first),/Candle only/);await p.ok('approve drawing');assert.equal(rings(p).length,1);
});
test('different study units cannot highlight another formula',async()=>{
 const p=await plotted();await p.ok('use bps');await note(p);assert.equal(rings(p).length,1);
});
test('resizing and undo use the current plot geometry',async()=>{
 const p=await plotted();await note(p);const orig=rings(p);
 await p.ok('make spread panel larger');await p.ok('approve drawing');assert.equal(rings(p).length,3);assert.ok(rings(p)[1][1]<orig[1][1]);
 await p.ok('undo Saturn drawing');assert.deepEqual(rings(p),orig);
});
test('revised input hides annotation while appended bars preserve it',async()=>{
 const p=await plotted();await note(p);const orig=rings(p);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});
 assert.deepEqual(rings(p),orig);p.bars[1].high++;assert.deepEqual(rings(p),[]);
});
test('panel, expiry, hidden state and revised candles block approval',async()=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.env.now=()=>31000,p=>p.cx.visible=()=>false,p=>p.bars[1].high++]){
 const p=await plotted();await p.ok(first);change(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,1);}
});
test('synchronous revision during replacement retains original annotation',async()=>{
 const p=await plotted();await note(p);const orig=p.layers.slice();await p.ok(last);
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[1].high++};assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,orig);
});
import {existsSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(v=>v&&existsSync(v));
test('Chrome draws and removes the highlight in both areas',{skip:!chrome},()=>{
 const folder=mkdtempSync(join(tmpdir(),'saturn-spread-')),html=join(folder,'plot.html');
 try{
 writeFileSync(html,`<!doctype html><canvas width="540" height="400"></canvas>
 <script src="${new URL('../assets/pet-desk.js',import.meta.url)}"></script>
 <script src="${new URL('../assets/pet-tasks.js',import.meta.url)}"></script>
 <script>
 const tasks=window.AureumPetTasks,cmd=${JSON.stringify(cmd)},plot=${JSON.stringify(plot)};
 const assert={ok(x,msg){if(!x)throw Error(msg)}};
 ${page}
 ${preview}
 ${plotted}
 (async()=>{
 const p=await plotted();
 p.cx.chart.timeScale=()=>({timeToCoordinate:t=>60+120*(t-p.bars[5].time)/60});
 const context=document.querySelector('canvas').getContext('2d');
 await p.ok('annotate first spread crossing');await p.ok('approve drawing');
 function colors(){
 context.clearRect(0,0,540,400);
 for(const l of p.layers)l.paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 const d=context.getImageData(0,0,540,400).data,seen=[false,false];
 for(let i=0;i<d.length;i+=4){

 if(d[i]===255&&d[i+1]===132&&d[i+2]===155)seen[Number(i>=272*540*4)]=true;
 }
 return seen.join(',');
 }
 const before=colors();await p.ok('undo Saturn drawing');
 document.body.textContent=before+','+colors();
 })().catch(e=>document.body.textContent=e.stack);
 </script>`);
 const dom=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+folder,'--dump-dom',pathToFileURL(html).href],{encoding:'utf8',timeout:60000,windowsHide:true,stdio:['ignore','pipe','pipe']});
 assert.match(dom,/<body>true,true,false,false<\/body>/);
 }finally{try{rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}}   // a browser still closing may hold its folder: that must not hide the test's own result
});

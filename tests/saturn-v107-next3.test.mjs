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
function paint(p,width=540,height=400){
 const ops=[];
 const context=new Proxy({}, {get:(o,k)=>o[k]??((...a)=>ops.push([k,...a,o.fillStyle,o.strokeStyle]))});
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width,height}})});
 return ops;
}
const rects=p=>paint(p).filter(o=>o[0]==='fillRect');
const lines='set spread plot to lines only',bold='spread plot histogram emphasis',large='make the spread panel larger';
async function edit(p,q){await p.ok(q);await p.ok('approve drawing');assert.equal(p.layers.length,1);}
function append(p){
 p.bars.at(-1).close=12;p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60,close:800});
}
test('review reports approved mode, size and freshness',async()=>{
 const p=await plotted();assert.match(await p.ok('inspect spread plot'),/panel 2.*standard, balanced.*latest completed/);
 append(p);assert.match(await p.ok('review spread panel'),/Newer completed/);
});
test('preview and cancel leave the original primitive intact',async()=>{
 const p=await plotted(),old=p.layers[0];assert.match(await p.ok(lines),/balanced.*→.*lines only/);
 assert.equal(rects(p).length,5);await p.ok('cancel spread plot');assert.equal(p.layers[0],old);
});
test('lines only retains baseline and both paths',async()=>{
 const p=await plotted();await edit(p,lines);assert.equal(rects(p).length,1);
 assert.equal(paint(p).filter(o=>o[0]==='stroke').length,3);
});
test('emphasis widens both signed colors and balanced restores default',async()=>{
 const p=await plotted();p.cx.chart.timeScale=()=>({timeToCoordinate:t=>(t-1700000000)/3});
 const before=rects(p);await edit(p,bold);
 assert.ok(rects(p)[1][3]>before[1][3]);assert.deepEqual(rects(p).slice(1).map(o=>o[5]),['#f06680','#f06680','#22bc98','#22bc98']);
 await edit(p,'spread plot balanced');assert.deepEqual(rects(p),before);
});
test('stacked corrections invalidate queued approvals and apply once',async()=>{
 const p=await plotted();await p.ok(lines);const queued=p.plan('approve drawing');
 await p.ok(large);assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ok('approve drawing');assert.equal(p.layers.length,1);assert.equal(rects(p).length,1);assert.equal(rects(p)[0][4],176);
});
test('compact and standard independently preserve display mode',async()=>{
 const p=await plotted();await edit(p,lines);await edit(p,'resize spread oscillator to compact');
 assert.equal(rects(p)[0][4],88);await edit(p,'spread plot standard');assert.equal(rects(p)[0][4],128);assert.equal(rects(p).length,1);
});
test('undo walks successive snapshots without extra layers',async()=>{
 const p=await plotted(),original=p.layers[0];await edit(p,large);const middle=p.layers[0];await edit(p,bold);
 assert.match(await p.ok('undo Saturn drawing'),/Restored.*large, balanced/);assert.deepEqual(p.layers,[middle]);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[original]);
});
test('refresh uses original settings after discussion edits and expiry',async()=>{
 const p=await plotted();await p.ok('change signal to EMA 3');append(p);p.env.now=()=>90000;
 assert.match(await p.ok('refresh spread plot'),/→.*SMA 2 signal/);await p.ok('approve drawing');
 assert.deepEqual(rects(p).slice(1).map(o=>o[1]+o[3]/2),[6,7,8,9]);
});
test('style retains old dates while explicit refresh can change window',async()=>{
 const p=await plotted();append(p);await edit(p,large);assert.match(await p.ok('inspect spread plot'),/Newer completed/);
 await edit(p,'refresh spread plot over last 3 bars');assert.match(await p.ok('inspect spread plot'),/large.*3 completed.*latest completed/);
});
test('revised prices require explicit recomputation',async()=>{
 const p=await plotted();p.bars[2].high++;assert.equal((await p.ask(lines)).ok,false);
 assert.match(await p.ok('inspect spread plot'),/History changed/);await edit(p,'refresh spread plot');assert.equal(rects(p).length,5);
});
test('invalid refresh window or postgap keeps existing layer',async()=>{
 const p=await plotted(),old=p.layers[0];assert.equal((await p.ask('refresh spread plot last 9 bars')).ok,false);
 append(p);p.bars.at(-2).time+=10;assert.equal((await p.ask('refresh spread plot')).ok,false);assert.deepEqual(p.layers,[old]);
});
test('return to original drops draft and avoids replacement',async()=>{
 const p=await plotted(),old=p.layers[0];await p.ok(lines);assert.match(await p.ok('spread plot balanced'),/No edit pending/);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,[old]);
});
test('approval blocks expired edits, switched panel and edited candles',async()=>{
 for(const change of [p=>p.env.now=()=>31000,p=>p.state.activeChart=1,p=>p.bars[2].high++]){
 const p=await plotted(),old=p.layers[0];await p.ok(lines);change(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,[old]);}
});
test('failed detachment restores the single original layer',async()=>{
 const p=await plotted(),old=p.layers[0],remove=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=l=>{if(l===old)throw Error();remove(l)};
 await p.ok(lines);assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,[old]);
});
import {existsSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(v=>v&&existsSync(v));
test('Chrome paints emphasis, lines only and undo on the same chart',{skip:!chrome},()=>{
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
 function pixels(){
 context.clearRect(0,0,540,400);
 p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 const d=context.getImageData(0,0,540,400).data,colors=new Set();
 for(let i=0;i<d.length;i+=4){
 if(i<272*540*4&&d[i+3])throw Error('overflow');
 if(i>=294*540*4)colors.add((d[i]<<16)+(d[i+1]<<8)+d[i+2]);
 }
 return [0x22bc98,0xf06680,0x64e6ff,0xffca65].map(k=>Number(colors.has(k))).join('');
 }
 await p.ok('spread plot histogram emphasis');await p.ok('approve drawing');
 const first=pixels();
 await p.ok('spread plot lines only');await p.ok('approve drawing');
 const second=pixels();await p.ok('undo Saturn drawing');
 document.body.textContent=[first,second,pixels()].join(',');
 })().catch(e=>document.body.textContent=e.stack);
 </script>`);
 const dom=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+folder,'--dump-dom',pathToFileURL(html).href],{encoding:'utf8',timeout:60000,windowsHide:true,stdio:['ignore','pipe','pipe']});
 assert.match(dom,/<body>1111,0011,1111<\/body>/);
 }finally{try{rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}}   // a browser still closing may hold its folder: that must not hide the test's own result
});

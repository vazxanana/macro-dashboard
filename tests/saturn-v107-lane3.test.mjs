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
test('preview names scope, units, range and latest values without attachment',async()=>{
 const p=await preview();assert.match(await p.ok(plot),/panel 2 .*price units.*4 completed readings from .*own scale.*spread 1, signal 0.333.*cancel spread plot/);
 assert.equal(p.layers.length,0);
});
test('cancellation invalidates approval even on identical restaging',async()=>{
 const p=await preview();await p.ok(plot);const old=p.plan('approve drawing');await p.ok('cancel spread plot');await p.ok(plot);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.equal(p.layers.length,0);
});
test('rejects unavailable or oversized windows and one reading',async()=>{
 for(const n of [0,1,7,301]){const p=await preview();assert.equal((await p.ask('plot spread last '+n+' bars')).ok,false);}
 const p=await preview([10,11,12,13]);assert.match((await p.ask('draw spread panel')).text,/Need two/);
});
test('approved histogram uses only selected completed times with signed heights',async()=>{
 const p=await plotted();const ops=rects(p).slice(1);
 assert.deepEqual(ops.map(o=>o[1]+o[3]/2),[5,6,7,8]);
 assert.deepEqual(ops.map(o=>Math.sign(o[4])),[1,1,-1,-1]);
});
test('scale is independent of price and inset remains bounded on resize',async()=>{
 const p=await plotted();p.cx.series.priceToCoordinate=()=>{throw Error()};
 assert.equal(p.layers[0].autoscaleInfo,undefined);
 assert.deepEqual(rects(p)[0].slice(1,5),[0,272,540,128]);
 assert.deepEqual(paint(p,800,900).find(o=>o[0]==='rect').slice(1,5),[0,736,800,164]);
 assert.ok(!paint(p,180,100).some(o=>o[0]==='fillRect'));
});
test('flat series renders zero and both paths without invalid scale',async()=>{
 const p=await plotted(Array(9).fill(10)),ops=paint(p);
 assert.equal(rects(p).length,1);assert.ok(ops.some(o=>String(o[1]).includes('flat')));
 assert.equal(ops.filter(o=>o[0]==='stroke').length,3);
 assert.ok(ops.filter(o=>o[0]==='lineTo').every(o=>o[2]===342));
});
test('time transform follows pan, breaks on unavailable coordinates and hides offscreen',async()=>{
 const p=await plotted();p.cx.chart.timeScale=()=>({timeToCoordinate:t=>t===p.bars[6].time?null:(t-1700000000)/6});
 assert.equal(paint(p).filter(o=>o[0]==='moveTo').length,5);
 assert.equal(rects(p).length,4);p.cx.chart.timeScale=()=>({timeToCoordinate:()=>-10});assert.equal(rects(p).length,0);
});
test('forming changes and appended candles preserve the fixed approved snapshot',async()=>{
 const p=await plotted(),before=paint(p);p.bars.at(-1).close=20;p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});
 assert.deepEqual(paint(p),before);p.bars[2].high++;assert.equal(rects(p).length,0);
});
test('active panel, visibility, expiry and completed inputs checked before approval',async()=>{
 for(const mutate of [p=>p.state.activeChart=1,p=>p.cx.visible=()=>false,p=>p.env.now=()=>31000,p=>p.bars[3].high++]){
 const p=await preview();await p.ok(plot);mutate(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);}
});
test('rollback if panel switches during attach',async()=>{
 const p=await preview();await p.ok(plot);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.state.activeChart=1};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('duplicate plots blocked, undo leaves earlier markers',async()=>{
 const p=await preview();await p.ok(marks);await p.ok('approve drawing');const markers=p.layers[0];
 await p.ok(plot);await p.ok('approve drawing');assert.equal((await p.ask('plot spread')).ok,false);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[markers]);await p.ok(plot);
});
test('plot does not displace another pending drawing',async()=>{
 const p=await preview();await p.ok('draw a 3-period closed channel');assert.equal((await p.ask(plot)).ok,false);
 await p.ok('approve drawing');assert.equal(p.layers.length,1);
});
test('unit and period edits remain independent from the approved snapshot',async()=>{
 const p=await preview();await p.ok('use bps');await p.ok('draw spread panel');await p.ok('approve drawing');
 const before=paint(p);assert.ok(before.some(o=>o[1]==='basis points'));
 await p.ok('change signal to EMA 3');assert.deepEqual(paint(p),before);
});
test('hidden panel, replay and different symbols suppress rendering',async()=>{
 const p=await plotted();p.cx.visible=()=>false;assert.equal(rects(p).length,0);
 p.cx.visible=()=>true;p.cx.replay=()=>true;assert.equal(rects(p).length,0);
 p.cx.replay=()=>false;p.state.market='eur';assert.equal(rects(p).length,0);
});
import {existsSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(v=>v&&existsSync(v));
test('Chromium canvas paints signed bars and separate line colors inside inset',{skip:!chrome},()=>{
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
 p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height:400}})});
 const d=context.getImageData(0,0,540,400).data,colors=new Set();
 for(let i=0;i<d.length;i+=4){
 if(i<272*540*4&&d[i+3])throw Error('overflow');
 if(i>=294*540*4)colors.add((d[i]<<16)+(d[i+1]<<8)+d[i+2]);
 }
 document.body.textContent=[0x268378,0xba5368,0x64e6ff,0xffca65].map(k=>colors.has(k)).join(',');
 })().catch(e=>document.body.textContent=e.stack);
 </script>`);
 const dom=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+folder,'--dump-dom',pathToFileURL(html).href],{encoding:'utf8',timeout:60000,windowsHide:true,stdio:['ignore','pipe','pipe']});
 assert.match(dom,/<body>true,true,true,true<\/body>/);
 }finally{try{rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}}   // a browser still closing may hold its folder: that must not hide the test's own result
});
test('loading earlier candles preserves the approved input window, losing an input hides it',async()=>{
 const p=await plotted();const before=rects(p).length;
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});assert.equal(rects(p).length,before);
 p.bars.splice(0,2);assert.equal(rects(p).length,0);
});

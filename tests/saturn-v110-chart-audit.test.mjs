import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import {existsSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const scan='show a trade opportunity',both='mark both reviewed zones with their invalidation lines';
test('pair separation matches decimal edge prices in the opportunity walkthrough',async()=>{
 const p=historyPage();
 for(const b of p.bars)if(b.high===15)b.open=12.000000000123;
 assert.match((await p.ask(scan)).text,/2\.000000000123 price units below supply/);
 assert.match((await p.ask(both)).text,/Inner edges are 4\.000000000123 price units apart/);
});
test('an input revision during the pair upgrade leaves the original drawing attached',async()=>{
 const p=historyPage();
 for(const q of [scan,'mark reviewed demand','approve drawing',both])assert.ok((await p.ask(q)).ok);
 const original=p.layers[0];
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-51).high++};
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.layers,[original]);
});
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(v=>v&&existsSync(v));
test('Chromium paints both invalidation captions at visible extremes on a narrow chart',{skip:!chrome},()=>{
 const folder=mkdtempSync(join(tmpdir(),'saturn-review-')),html=join(folder,'pair.html');
 try{
  writeFileSync(html,`<!doctype html><canvas width="160" height="200"></canvas>
   <script src="${new URL('../assets/pet-desk.js',import.meta.url)}"></script>
   <script src="${new URL('../assets/pet-tasks.js',import.meta.url)}"></script>
   <script>
   (async()=>{
    const tasks=window.AureumPetTasks,bars=${JSON.stringify(historyPage().bars)},layers=[];
    const cx={market:()=>'xau',interval:()=>'1h',TZ:0,replay:()=>false,bars:()=>bars,
      chart:{timeScale:()=>({timeToCoordinate:t=>10+(t-bars[182].time)/3600})},
      series:{priceToCoordinate:p=>296-19.6*p,attachPrimitive:l=>layers.push(l),detachPrimitive(){}}};
    const env={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1,layout:1}),now:()=>1000};
    for(const q of ${JSON.stringify([scan,both,'approve drawing'])}){
     const r=await tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
     if(!r.ok)throw Error(r.text);
    }
    const context=document.querySelector('canvas').getContext('2d');
    layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:160,height:200}})});
    const ink=y=>context.getImageData(100,y,58,24).data.some((v,i)=>i%4===3&&v>100);
    document.body.textContent=[ink(0),ink(176)].join(',');
   })().catch(e=>document.body.textContent=e.stack);
   </script>`);
  const dom=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--user-data-dir='+folder,'--dump-dom',pathToFileURL(html).href],{encoding:'utf8',timeout:60000,windowsHide:true,stdio:['ignore','pipe','pipe']});
  assert.match(dom,/<body>true,true<\/body>/);
 }finally{try{rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}}   // a browser still closing may hold its folder: that must not hide the test's own result
});

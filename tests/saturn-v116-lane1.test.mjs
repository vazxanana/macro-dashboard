import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
const source=(file,quote,offset)=>({file,quote,offset,quoteOffset:offset+5,excerpt:'Gold '+quote});
const rows=[source('A.pdf','Gold ENTRY.',10),source('B.pdf','Gold exit.',45),source('C.pdf','EMA 20.',91)];
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),sent=[],input=element('textarea'),form={},status={};
 let now=Date.UTC(2026,0,2);
 const ctx={document,element,reading,input,form,status,panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},
  reader:null,pet:{},close:{},busy:false,live:null,ask:q=>sent.push(q),Date:{now:()=>now}};
 const paint=runInNewContext(submit+'\n(function '+code+')',ctx);
 const show=(items=rows,controls=[{label:'Reading help'}])=>paint({status:'Results',rows:items,controls});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const details=prefix=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith(prefix));
 const finder=()=>details('Find exact'),compare=()=>details('Compare exact');
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});return status.textContent;};
 show();
 return {ctx,show,paint,finder,compare,ask,sent,get,expire:()=>now+=300000,mark:()=>nodes(finder()).find(n=>n.tag==='mark')?.textContent,
  output:()=>text(finder()),terms:()=>nodes(compare()).filter(n=>n.tag==='mark').map(text)};
}
const find='Find "Gold" in these excerpts';
const answer=f=>text(f.ctx.reading.children[f.ctx.reading.children.indexOf(f.finder())+1]);
const quote='Step 1: Start.\r\nStep 2: Check 1.25%.\r\nStep 3: End.';
function one(q=quote){
 const f=fixture();f.show([source('Guide.pdf',q,10)]);return f;
}
const both='Step 1: Check chart candle coverage is at least 350 bars.';
const click=(f,label)=>f.get(label).onclick();
const preview=f=>click(f,'Preview step analysis'),confirm=f=>click(f,'Run this read-only check');
const extract=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const readers=extract('function displayContext(raw)','function element(')+extract('function context(paint=true)','// the desk at a glance')+
 extract('function chartReport(q)','// what to tap next')+extract('function pageTarget(selection','function pageNotice(');
function setup(line=both){
 const f=one(line),calls=[],data={market:'Gold',frame:'1h',activeChart:2,layout:2,ready:true,indicators:['EMA','ATR']};
 const adapter={context(...args){calls.push(['context',...args]);return data;},readReport(...args){calls.push(['report',...args]);return 'Local result';},
  execute(){calls.push(['mutation']);throw Error('execution');}};
 Object.assign(f.ctx,{chartPage:true,location:{href:'https://example.invalid/pro'},pages:{},route:'/pro',window:{AureumPageCompanion:adapter}});
 runInNewContext(readers,f.ctx);
 return Object.assign(f,{calls,data,adapter,reports:()=>calls.filter(row=>row[0]==='report')});
}
const rule='Price must be above 100 USD.';
const ask='Does my current chart meet the rules in the selected passage?';
const open=f=>click(f,'Preview rules against chart'),approve=f=>click(f,'Compare reviewed rules');
function setupRules(q=rule){
 const f=setup(q);f.data.quote='Price: 101 USD';return f;
}
// release-v88 charts-pro.js exposes S.ind type strings in context and serialized
// S via pet.snap(). The cp-core visibility helpers below mirror its definitions.
const ema={t:'ema',p:{n:20}};
function studies(q='EMA 20 on close must be visible.',ind=[ema]){
 const f=setupRules(q);delete f.data.ready;
 Object.assign(f.data,{page:'X Charts',market:'xau',layout:1,activeChart:1,capabilities:['chartResearchReport: candles or backtest']});
 f.state={act:0,n:1,cells:[{k:'xau',tf:'1h'}],ind};
 f.panel={id:'cp0',market:()=>f.data.market,interval:()=>f.data.frame,replay:()=>false,sec:()=>3600,smartBars:()=>[{time:123,close:19}]};
 f.ctx.window.msCharts={list:[f.panel]};
 f.ctx.window.CPC={labelOf:()=> 'Gold',visOf:sec=>sec<60?'s':sec<3600?'m':sec<86400?'h':sec<604800?'d':'mo',
  hiddenOn:x=>Array.isArray(x.hv)?x.hv:x.tfs==='m'?['h','d','w','mo']:x.tfs==='h'?['s','m','d','w','mo']:x.tfs==='d'?['s','m','h']:[],
  lineOn:(x,k)=>x.on&&typeof x.on[k]==='boolean'?x.on[k]:true};
 f.adapter.context=()=>({...f.data,indicators:f.state.ind.map(x=>x.t)});
 f.edits=[];f.snaps=0;
 f.adapter.pet={snap:()=>{f.snaps++;return {s:JSON.stringify(f.state),lines:[],x:''};},can:a=>a==='ind',do:async a=>{
  f.edits.push(JSON.parse(JSON.stringify(a)));f.state.ind.push({t:a.list[0].t,p:{n:a.list[0].n}});
 }};
 return f;
}
// Mirrors release-v88 cp-core's SMA-seeded EMA and Wilder RSI using closed prices.
function series(v,n,k){
 const a=Array(v.length).fill(null);if(v.length<n)return a;
 a[n-1]=v.slice(0,n).reduce((x,y)=>x+y,0)/n;
 for(let i=n;i<v.length;i++)a[i]=k?v[i]*k+a[i-1]*(1-k):(a[i-1]*(n-1)+v[i])/n;
 return a;
}
const q='Close above EMA 3.\nRSI(2) at least 75.';
function chart(line=q,prices=[10,12,10,14,99999]){
 const f=studies(line,[]);f.now=Date.UTC(2026,0,2);f.ctx.Date=class extends Date{static now(){return f.now;}};
 f.bars=prices.map((close,i)=>({time:1767225600+i*3600,close}));f.reads=0;f.math=[];
 f.panel.smartBars=()=>{f.reads++;return f.bars;};f.replay=false;f.panel.replay=()=>f.replay;
 Object.assign(f.ctx.window.CPC,{
  ema:(v,n)=>{f.math.push(['ema',n,...v]);return series(v,n,2/(n+1));},
  rsi:(v,n)=>{
   const prices=v.map(b=>b.close),delta=prices.slice(1).map((p,i)=>p-prices[i]);f.math.push(['rsi',n,...prices]);
   const u=series(delta.map(x=>Math.max(x,0)),n),d=series(delta.map(x=>Math.max(-x,0)),n);
   return [null,...u.map((v,i)=>v===null?null:d[i]===0?100:100-100/(1+v/d[i]))];
  }
 });return f;
}
const stage=f=>click(f,'Preview closed candle rules');
function run(f){stage(f);approve(f);return answer(f);}
const pair='EMA 2 crosses above EMA 3.';
function overlay(line=pair,prices=[10,10,10,14,6,14,6,14,99999]){
 const f=chart(line,prices);f.layers=[];f.commands=[];
 f.bars.forEach(b=>Object.assign(b,{open:10,high:Math.max(15,b.close),low:5}));
 const panel=f.panel;
 Object.assign(panel,{TZ:0,bars:()=>f.bars,chart:{timeScale:()=>({timeToCoordinate:t=>t})},
  series:{priceToCoordinate:v=>200-v,attachPrimitive:l=>f.layers.push(l),detachPrimitive:l=>f.layers.splice(f.layers.indexOf(l),1)}});
 f.ctx.petWorld={now:()=>f.now,chartState:()=>f.data,drawingChart:()=>panel};
 f.ctx.window.AureumPetTasks={run:tasks.run,planContext(q,w){f.commands.push(q);return tasks.planContext(q,w);}};
 return f;
}
const showOverlay=f=>click(f,'Preview EMA overlay for rule 1'),applyOverlay=f=>click(f,'Confirm EMA overlay');
async function ready(f=overlay()){run(f);await showOverlay(f);assert.ok(f.get('Confirm EMA overlay'),answer(f));return f;}
test('private preview uses approved source and fixed recipe without attaching',async()=>{
 const f=await ready();assert.deepEqual(f.layers,[]);assert.match(answer(f),/Guide.pdf.*EMA 2 crosses above EMA 3.*06:00.*07:00.*Average overlay preview.*panel 1.*EMA 2 minus EMA 3 on close.*Latest up/);
 assert.deepEqual(f.commands,['preview overlay of EMA 2 vs EMA 3 on close and mark up crosses']);assert.deepEqual(f.sent,[]);
});
test('confirmation uses page controls and one standard undo removes the study',async()=>{
 const f=await ready();await applyOverlay(f);assert.equal(f.layers.length,1,answer(f));assert.match(answer(f),/Added EMA 2 minus EMA 3 on close/);
 const step=tasks.planContext('undo Saturn drawing',f.ctx.petWorld)||tasks.plan('undo Saturn drawing');assert.ok((await tasks.run(step,f.ctx.petWorld)).ok);assert.equal(f.layers.length,0);
});
test('downward evidence draws only down markers on two actual lines',async()=>{
 const f=await ready(overlay('EMA 2 crosses below EMA 3.',[10,10,10,14,6,14,6,99999]));await applyOverlay(f);
 const ops=[],c={};for(const k of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[k]=(...args)=>ops.push([k,...args]);
 f.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:draw=>draw({context:c,mediaSize:{width:2e9,height:300}})});
 assert.equal(ops.filter(a=>a[0]==='stroke').length,2);assert.deepEqual(ops.filter(a=>a[0]==='fillText').map(a=>a[1]),['down','down']);
});
test('equality departure remains valid Library evidence without a misleading overlay',()=>{
 const f=overlay(pair,[10,10,10,14,99999]);assert.match(run(f),/Met • 1.*Equality or a near tie/);assert.equal(f.get('Preview EMA overlay for rule 1'),undefined);
});
test('non-pair conditions and unsupported material never enter the drawing recipe',async()=>{
 const f=await ready(overlay(pair+'\nDelete all panels.\nRSI 2 above 20.'));
 assert.equal(f.get('Preview EMA overlay for rule 2'),undefined);assert.equal(f.commands.length,1);assert.doesNotMatch(f.commands[0],/delete|RSI/i);
});
test('cancelled private preview cannot be confirmed by a retained button or page approval',async()=>{
 const f=await ready(),button=f.get('Confirm EMA overlay');click(f,'Cancel EMA overlay');await button.onclick();
 assert.equal((await tasks.run(tasks.plan('approve drawing'),f.ctx.petWorld)).ok,false);assert.equal(f.layers.length,0);
});
test('approval is single use and expires after thirty seconds',async()=>{
 const f=await ready(),button=f.get('Confirm EMA overlay');f.now+=30000;await button.onclick();assert.match(answer(f),/Preview a fresh reading/);
 f.now-=30000;await button.onclick();assert.equal(f.layers.length,0);
});
test('registered chart replacement invalidates matching labels',async()=>{
 const f=await ready();f.ctx.window.msCharts.list[0]={...f.panel};await applyOverlay(f);assert.equal(f.layers.length,0);assert.match(answer(f),/Panel, price series/);
});
test('a new price series on the same panel disarms consent',async()=>{
 const f=await ready();f.panel.series={...f.panel.series};await applyOverlay(f);assert.equal(f.layers.length,0);assert.equal(f.commands.length,1);
});
test('saved study setting change with same name blocks a pending overlay',async()=>{
 const f=overlay();f.state.ind=[{t:'ema',p:{n:30}}];await ready(f);f.state.ind[0].p.n=50;await applyOverlay(f);assert.equal(f.layers.length,0);
});
test('a revised historical input invalidates even when last event time is unchanged',async()=>{
 const f=overlay();run(f);f.bars[0].close=11;await showOverlay(f);assert.equal(f.get('Confirm EMA overlay'),undefined);assert.equal(f.commands.length,0);
});
test('display bars must agree with Library raw closes, forming price excluded',async()=>{
 const f=overlay();f.panel.bars=()=>f.bars.map((b,i)=>i===1?{...b,close:11}:b);run(f);await showOverlay(f);assert.equal(f.commands.length,0);
 const g=await ready();g.bars.at(-1).close=33;await applyOverlay(g);assert.equal(g.layers.length,1);
});
test('replay and incompatible warmup continuity stay read only',()=>{
 const f=overlay();f.replay=true;assert.match(run(f),/Replay excluded/);
 const g=overlay();for(const b of g.bars.slice(2))b.time+=3600;assert.match(run(g),/consecutive closed bars/);
});
test('a separate pending drawing survives a Library confirmation attempt',async()=>{
 const f=await ready(),w=f.ctx.petWorld;
 const cmd=q=>tasks.run(tasks.planContext(q,w)||tasks.plan(q),w);
 assert.ok((await cmd('preview overlay of EMA 3 vs EMA 4 on close')).ok);
 await applyOverlay(f);assert.equal(f.layers.length,0);assert.match(answer(f),/Page declined/);
 assert.ok((await cmd('approve drawing')).ok);assert.equal(f.layers.length,1);
});
test('overlay limit is explicit when a verified pair has no matching event',()=>{
 const f=overlay(pair,[10,10,10,14,15,16,99]);assert.match(run(f),/No verified crossing to mark/);
});
test('switching to a second rule invalidates the earlier confirmation',async()=>{
 const f=await ready(overlay(pair+'\nEMA 3 crosses below EMA 2.'));const old=f.get('Confirm EMA overlay');
 await click(f,'Preview EMA overlay for rule 2');await old.onclick();assert.equal(f.layers.length,0);await applyOverlay(f);assert.match(answer(f),/Added EMA 3 minus EMA 2/);
});
test('release task rejects changed history during attachment and detaches the layer',async()=>{
 const f=overlay();f.panel.series.attachPrimitive=l=>{f.layers.push(l);f.bars[3].close++;};
 await ready(f);await applyOverlay(f);assert.equal(f.layers.length,0);assert.match(answer(f),/Overlay not verified/);
});
test('price agreement is required even when direction and timestamps match',async()=>{
 const f=overlay(),calc=f.ctx.window.CPC.ema;
 f.ctx.window.CPC.ema=(v,n)=>calc(v,n).map(x=>x===null?x:x+0.1);
 run(f);await showOverlay(f);assert.match(answer(f),/cannot verify the same EMA/);assert.equal(f.get('Confirm EMA overlay'),undefined);
});
test('requesting a fresh Library reading revokes the old overlay button',async()=>{
 const f=await ready(),btn=f.get('Confirm EMA overlay');f.ask('Preview a new reading');await btn.onclick();assert.equal(f.layers.length,0);
});
test('long charts disclose separate warmup and verify agreement at both event bars',async()=>{
 const f=overlay(pair,[...Array(602).fill(10),14,6,14,999]);for(const b of f.bars)b.time-=700*3600;
 await ready(f);assert.match(answer(f),/latest 600 closes.*agree at displayed precision/);
});

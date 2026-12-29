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
async function attached(f=overlay()){
 await ready(f);await applyOverlay(f);assert.equal(f.layers.length,1);
 f.receipt=f.layers[0];f.commands.length=0;return f;
}
function compareReceipt(f,q){
 if(q)f.ask(q);else click(f,'Recheck overlay evidence');
 assert.deepEqual(f.commands,[]);assert.deepEqual(f.sent,[]);assert.deepEqual(f.layers,[f.receipt]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
function append(f,close){
 const tail=f.bars.at(-1);tail.close=close;
 f.bars.push({...tail,time:tail.time+3600,close:99999});
}
test('exact selected quote and recorded evidence are available without a chart read',async()=>{
 const f=await attached(),reads=f.reads;
 assert.match(compareReceipt(f,'Show original overlay evidence'),/Overlay reading 1.*Guide.pdf.*characters 15.*EMA 2 crosses above EMA 3.*Before .*06:00.*07:00/);
 assert.equal(f.reads,reads);
});
test('forming price alone leaves approved evidence unchanged without claiming visibility',async()=>{
 const f=await attached();f.bars.at(-1).close=44;
 assert.match(compareReceipt(f,'What changed in my overlay?'),/visibility and feed freshness are unverified.*Revised closes • 0.*original crossing unchanged/);
});
test('new close shifts window without erasing the original event',async()=>{
 const f=await attached();append(f,16);
 assert.match(compareReceipt(f),/07:00.*→ .*08:00.*Newer closes • 1.*After .*not met.*Original crossing still verified.*rolled outside.*Following bar open.*09:00/);
});
test('a new event is identified independently of the original marker',async()=>{
 const f=await attached();append(f,6);append(f,14);
 assert.match(compareReceipt(f),/Newer closes • 2.*After .*09:00.*Original crossing still verified.*newer crossing supersedes/);
});
test('revised close can invalidate the marker with both exact values',async()=>{
 const f=await attached();f.bars[7].close=5;
 assert.match(compareReceipt(f),/Revised closes • 1.*Revised .*07:00.*close 14 → 5.*Original marker no longer crosses.*No compatible verified replacement/);
});
test('a revised early seed can change EMA values without losing the event',async()=>{
 const f=await attached();f.bars[0].close=11;
 const r=compareReceipt(f);assert.match(r,/00:00.*close 10 → 11.*Original crossing still verified/);
 assert.doesNotMatch(r,/original crossing unchanged/);
});
test('missing marker cannot be replaced by same array index',async()=>{
 const f=await attached();f.bars.splice(7,1);
 assert.match(compareReceipt(f),/Removed timestamps • 1.*No longer loaded .*07:00.*History ends earlier.*Original marker time is absent/);
});
test('changed warmup and unavailable prior pairs are disclosed',async()=>{
 const f=await attached();f.bars=f.bars.slice(5);
 assert.match(compareReceipt(f),/EMA warmup starts at a different time.*Original marker uncertain.*Missing • 1/);
});
test('a historical timestamp shift is distinct from a revised close',async()=>{
 const f=await attached();f.bars[6].time-=60;
 assert.match(compareReceipt(f),/Other added timestamps • 1.*Removed timestamps • 1.*Revised closes • 0.*Original marker uncertain.*gap separates/);
});
test('changed study settings are reported separately from quoted periods',async()=>{
 const f=overlay();f.state.ind=[{t:'ema',p:{n:33}}];await attached(f);f.state.ind[0].p.n=44;
 assert.match(compareReceipt(f),/Saved study settings changed.*quoted EMA periods.*EMA 33 on close.*EMA 44 on close.*Original crossing still verified/);
});
test('replaced chart or series cannot supply substitute evidence',async()=>{
 const f=await attached();const original=f.panel.series;f.panel.series={...original};
 assert.match(compareReceipt(f),/Restore xau/);f.panel.series=original;
 assert.match(compareReceipt(f),/original crossing unchanged/);
 f.ctx.window.msCharts.list=[{...f.panel}];assert.doesNotMatch(compareReceipt(f),/After •/);
});
test('display and raw disagreement blocks a new verdict',async()=>{
 const f=await attached();f.panel.bars=()=>f.bars.map((b,i)=>i===1?{...b,close:9}:b);
 assert.match(compareReceipt(f),/Display candles disagree/);
});
test('revision during comparison discards unstable results',async()=>{
 const f=await attached(),c=f.ctx.window.CPC,fn=c.ema;
 c.ema=(...a)=>{f.bars[0].close++;return fn(...a);};
 assert.match(compareReceipt(f),/Evidence changed during comparison/);
});
test('revision paging reuses the snapshot without reading again',async()=>{
 const f=await attached();f.bars.slice(0,7).forEach(b=>b.close++);
 const r=compareReceipt(f);assert.equal((r.match(/Revised •/g)||[]).length,5);
 const reads=f.reads;click(f,'More revised closes');assert.equal(f.reads,reads);
 assert.equal((text(f.ctx.reading.followup.ruleReview.box.children.at(-1)).match(/Revised •/g)||[]).length,2);
 click(f,'Previous revised closes');assert.equal(f.reads,reads);
});
test('review again requires approval and preserves the original receipt after refresh',async()=>{
 const f=await attached();append(f,15);compareReceipt(f);
 const n=f.math.length;click(f,'Review rules again');assert.equal(f.math.length,n);click(f,'Approve new reading');
 assert.match(compareReceipt(f,'Show original overlay evidence'),/Overlay reading 1.*07:00/);
});
test('dismissal invalidates old buttons without removing a chart drawing',async()=>{
 const f=await attached(),b=f.get('Recheck overlay evidence'),reads=f.reads;
 click(f,'Dismiss overlay review');b.onclick();f.ask('Recheck overlay evidence');
 assert.equal(f.reads,reads);assert.equal(f.layers.length,1);assert.deepEqual(f.sent,[]);
});
test('added timestamps are paged and stay bound to the requested reading',async()=>{
 const f=await attached();for(let i=0;i<7;i++)append(f,10+i);
 assert.match(compareReceipt(f),/Newer closes • 7/);const count=f.reads;
 click(f,'More added timestamps');assert.match(answer(f),/Added .*14:00.*close 16/);assert.equal(f.reads,count);
});
test('expired selection invalidates private recheck and typed recovery',async()=>{
 const f=await attached(),n=f.reads;f.now+=300000;
 click(f,'Recheck overlay evidence');f.ask('Compare overlay evidence');
 assert.equal(f.reads,n);assert.deepEqual(f.sent,[]);assert.equal(f.layers.length,1);
});

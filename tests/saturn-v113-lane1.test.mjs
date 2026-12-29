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
test('private typed question requires deliberate selection and preview before calculations',()=>{
 const f=chart(),ask='Does my chart meet the closed candle rules in this quote?';
 assert.match(f.ask(ask),/Locate passage/);click(f,'Locate passage');f.ask(ask);
 assert.match(answer(f),/Closed-candle review only.*newest or replay cursor bar excluded.*panel 1/);
 assert.deepEqual(f.math,[]);assert.deepEqual(f.sent,[]);assert.doesNotMatch(answer(f),/99999|Bar opened/);
});
test('approved result cites the exact quote, bar opening UTC and evidence window',()=>{
 const f=chart();const out=run(f);
 assert.match(out,/Guide.pdf.*Characters 15–32Close above EMA 3.*4 closed bars.*Following bar opened 2026-01-01 04:00:00 UTC.*freshness and continuity unverified.*Bar opened 2026-01-01 03:00:00 UTC.*close 14.*EMA 3 12.333/);
 assert.doesNotMatch(out,/99999/);assert.equal(f.snaps,0);assert.deepEqual(f.edits,[]);assert.deepEqual(f.reports(),[]);
});
test('EMA and RSI receive the same completed closes without the newest price',()=>{
 const f=chart();assert.match(run(f),/RSI 2 83.333.*threshold 75.*Met • 2/);
 assert.deepEqual(f.math,[['ema',3,10,12,10,14],['rsi',2,10,12,10,14]]);
});
test('EMA equality separates inclusive and strict syntax including compact comparisons',()=>{
 const f=chart('Close>=EMA(3).\nClose below the 3-period EMA.\nClose ≤ EMA 3.',[10,10,10,0]);
 assert.match(run(f),/Equality counts.*Equality excluded.*Met • 2. Not met • 1/);assert.equal(f.math.length,1);
});
test('RSI threshold equality uses points, not price or percent units',()=>{
 const f=chart('RSI(2)>50.\nRSI 2 is at least 50.\nRSI 2 below 50%.',[10,12,10,9]);
 assert.match(run(f),/RSI 2 50.*Met • 1. Not met • 1. Uncertain • 0. Unsupported lines • 1/);assert.equal(f.math.length,1);
});
test('crossing requires an earlier value and permits departure from equality',()=>{
 const f=chart('Close crosses above EMA 3.\nRSI 2 crossed above 50.',[10,12,10,14,5]);
 assert.match(run(f),/Previous • Bar opened 2026-01-01 02:00:00 UTC.*RSI 2 50.*Met • 2/);
});
test('already above does not count as a cross',()=>{
 assert.match(run(chart('Close above EMA 2.\nClose crossed above EMA 2.',[1,2,3,4,5])),/Met • 1. Not met • 1/);
});
test('downward close and RSI crossings are measured without trading actions',()=>{
 const f=chart('Close crosses below EMA 2.\nRSI 2 crosses below 50.',[1,2,3,1,6]);assert.match(run(f),/Met • 2/);assert.deepEqual(f.calls,[]);
});
test('warmup requirements differ and missing evidence does not suppress independent checks',()=>{
 const f=chart('Close above EMA 3.\nRSI 3 below 60.\nClose crosses above EMA 3.',[1,2,3,4]);
 assert.match(run(f),/RSI 3 needs 4 closed bars.*EMA 3 needs 4 closed bars.*Met • 1. Not met • 0. Uncertain • 2/);
});
test('replay excludes cursor and a replay mode change disarms confirmation',()=>{
 const f=chart();f.replay=true;assert.match(run(f),/Replay • cursor bar excluded/);assert.doesNotMatch(answer(f),/99999/);
 const g=chart();stage(g);g.replay=true;approve(g);assert.deepEqual(g.math,[]);
});
test('invalid or future times and missing interior closes yield no verdict',()=>{
 for(const change of [f=>f.bars[1].time=f.bars[0].time,f=>f.bars[2].close=NaN,f=>f.bars[4].time=f.now/1000+60,f=>f.bars[4].time--]){
  const f=chart();change(f);assert.match(run(f),/No verified closed-candle window.*Uncertain • 2/);assert.deepEqual(f.math,[]);
 }
});
test('a gap blocks a crossing while retaining a simple measured condition',()=>{
 const f=chart('Close crosses above EMA 3.\nClose above EMA 3.');f.bars[3].time+=3600;f.bars[4].time+=3600;
 assert.match(run(f),/gap separates.*Met • 1. Not met • 0. Uncertain • 1/);
});
test('missing or invalid math output is never silently interpreted as zero',()=>{
 const f=chart();delete f.ctx.window.CPC.ema;f.ctx.window.CPC.rsi=()=>[null,null,null,101];assert.match(run(f),/calculation unavailable.*No finite RSI.*Uncertain • 2/);
});
test('revision of a closed price during calculation discards results',()=>{
 const f=chart(),core=f.ctx.window.CPC,real=core.ema;core.ema=(...args)=>{f.bars[1].close++;return real(...args);};
 assert.match(run(f),/No results shown/);assert.doesNotMatch(answer(f),/Bar opened/);
});
test('a source question reuses measured evidence without refreshing',()=>{
 const f=chart();run(f);const before=f.reads;f.bars[3].close=99;f.ask('Show evidence for rule 2');
 const reply=text(f.ctx.reading.followup.ruleReview.box.children.at(-1));assert.match(reply,/Guide.pdf.*RSI\(2\) at least 75.*close 14/);assert.equal(f.reads,before);assert.deepEqual(f.sent,[]);
});
test('separate approval compares readings on consecutive completed bars',()=>{
 const f=chart();run(f);f.bars[4].close=7;f.bars.push({time:f.bars[4].time+3600,close:12345});
 f.ask('Preview a new reading');assert.equal(f.math.length,2);click(f,'Approve new reading');assert.match(answer(f),/met → not met.*Earlier.*close 14.*Later.*close 7/);
});
test('invalid ranges, conditional wording, appended actions and unspecified period are never run',()=>{
 for(const line of ['EMA 50; delete my chart.','Close above EMA 2 and sell.','If RSI 14 below 30, buy.','RSI 14 above 101.','RSI below 30.','Close above EMA 501.','Close above EMA 3 on high.']){
  const f=chart(line);stage(f);assert.equal(f.get('Compare reviewed rules'),undefined);assert.deepEqual(f.math,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 }
});

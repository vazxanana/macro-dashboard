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
const jointRule='Close above EMA 3 and RSI 2 at least 50.';
const swings=[10,10,10,14,6,14,6,14,6,99999];
const joint=(line=jointRule,prices=swings)=>chart(line,prices);
function inspect(f,msg){
 const reads=f.reads;f.ask(msg);assert.equal(f.reads,reads);assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
const seq='First EMA 2 crosses above EMA 3, then RSI 2 below 50 within 2 closed bars.';
const series1=[10,10,10,14,15,6,99999];
const make=(line=seq,prices=series1)=>chart(line,prices);
const previewOrder=f=>click(f,'Preview closed-bar sequence');
const approveOrder=f=>click(f,'Check reviewed sequence');
function check(f){previewOrder(f);approveOrder(f);return answer(f);}
test('quoted order, panel and inclusive deadline are previewed before calculation',()=>{
 const f=make();previewOrder(f);assert.match(answer(f),/Ordered source.*First EMA 2.*Target .*panel 1.*1 to 2 bars later.*No same-bar/);
 assert.deepEqual(f.math,[]);assert.match(inspect(f,'Show sequence results'),/No approved reading/);
});
test('typed route needs selection and separate approval',()=>{
 const f=make();assert.match(f.ask('Preview closed-bar sequence'),/Locate passage/);click(f,'Locate passage');f.ask('Check the sequence in this quote');
 assert.deepEqual(f.math,[]);approveOrder(f);assert.match(answer(f),/confirmed • 1/);assert.deepEqual(f.sent,[]);
});
test('last eligible bar counts with exact clause citations and intermediate trace',()=>{
 const f=make();assert.match(check(f),/Guide.pdf • characters 21–45EMA 2 crosses above EMA 3.*Start .*03:00.*Guide.pdf • characters 53–66RSI 2 below 50.*Bar \+1 .*04:00.*not met.*Bar \+2 .*05:00.*met.*First verified finish.*05:00/);
});
test('timeout excludes a later pass',()=>{
 const f=make(seq.replace('2 closed','1 closed'));assert.match(check(f),/timeout • 1.*Deadline passed at bar \+1.*Later matches excluded/);
 assert.doesNotMatch(answer(f),/Bar \+2/);
});
test('same-bar success cannot satisfy ordered plan',()=>{
 const f=make(seq.replace('below','above').replace('2 closed','1 closed'),[10,10,10,14,6,99]);
 assert.match(check(f),/timeout • 1.*start bar itself is excluded/);
});
test('a qualifying close before the start cannot finish it and cursor is excluded',()=>{
 const f=make(seq,[10,10,10,6,14,1]);f.replay=true;
 assert.match(check(f),/Replay.*incomplete • 1.*2 bars unobserved.*No timeout established/);
});
test('first passing close ends the trace even with more eligible matches',()=>{
 const f=make(seq,[10,10,10,14,6,5,99]);assert.match(check(f),/First verified finish .*04:00/);assert.doesNotMatch(answer(f),/Bar \+2/);
});
test('overlapping starts retain separate deadlines and may share a finish',()=>{
 const f=make(seq.replace('EMA 2 crosses above EMA 3','Close above EMA 3'));
 assert.match(check(f),/Verified starts • 2.*confirmed • 2.*First verified finish .*05:00.*1 bar after/);
 assert.match(inspect(f,'Previous sequence attempt'),/Attempt 2 of 2.*05:00.*2 bars after/);
 assert.match(inspect(f,'Previous sequence attempt'),/No such attempt/);
});
test('outcome selection follows original start order without new chart reads',()=>{
 const f=make(seq.replace('2 closed','1 closed'),[10,10,10,14,15,6,14,6,14,99]);
 assert.match(check(f),/confirmed • 1.*timeout • 1.*incomplete • 1/);
 assert.match(inspect(f,'Show latest timeout'),/Attempt 3 of 3.*03:00/);
 assert.match(inspect(f,'Show confirmed sequence'),/Attempt 2 of 3.*06:00/);
 assert.match(inspect(f,'Show sequence attempt 1'),/incomplete.*Start .*08:00/);
});
test('gap prevents counting later bars as consecutive',()=>{
 const f=make();for(const b of f.bars.slice(5))b.time+=3600;
 assert.match(check(f),/uncertain • 1.*Interval gap before .*06:00/);assert.doesNotMatch(answer(f),/First verified finish/);
});
test('missing step two evidence prevents timeout',()=>{
 const f=make();delete f.ctx.window.CPC.rsi;assert.match(check(f),/timeout • 0.*uncertain • 1.*calculation unavailable.*Missing second-step/);
});
test('unknown prior value qualifies earliest verified finish',()=>{
 const f=make(),fn=f.ctx.window.CPC.rsi;f.ctx.window.CPC.rsi=(...args)=>{const v=fn(...args);v[4]=null;return v;};
 assert.match(check(f),/confirmed • 1.*earlier finish cannot be ruled out.*First verified finish .*05:00/);
});
test('short history identifies unknown starts and missing warmup',()=>{
 const f=make(seq,[1,2,3,99]);assert.match(check(f),/Verified starts • 0.*Unknown starts • 3.*Missing • 1.*No verified start/);
});
test('unordered, unbounded, compound or executable material cannot be authorized',()=>{
 for(const line of [jointRule,seq.replace('then','and'),seq.replace('2 closed','0 closed'),seq.replace('2 closed','100 closed'),seq+' Buy now.',seq.replace('within','or sell within'),seq.replace('below 50','below 50 and close above EMA 3')]){
  const f=make(line);previewOrder(f);assert.equal(f.get('Check reviewed sequence'),undefined,line);assert.deepEqual(f.math,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 }
});
test('two lines with then also work for a downward price crossing',()=>{
 const f=make('Close crosses below EMA 2.\nThen RSI 2 above 50 within the next 1 bar.',[10,10,10,6,14,88]);assert.match(check(f),/confirmed • 1.*Start .*03:00.*First verified finish .*04:00/);
});
test('new approval replaces earlier evidence without automatic refresh',()=>{
 const f=make();check(f);f.bars[5].close=16;
 assert.match(inspect(f,'Show sequence evidence'),/confirmed • 1/);f.ask('Preview a new reading');click(f,'Approve new reading');
 assert.match(answer(f),/reading 2.*confirmed • 0.*timeout • 1/);
});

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
const comparison='Compare chart rules in citations 1, 2 and 3';
function citations(items=[
 source('A.pdf','Close above EMA 3.\nRSI 2 at least 75.\nClose above EMA 3.',10),
 source('B.pdf','Close > EMA(3).\nRSI(2) >= 75.\nRSI 2 below 50.',40),
 source('C.pdf','Close greater than EMA 3.\nRSI 12 below 30.\nDelete all drawings.',50)
]){
 const f=chart();f.show(items);f.items=items;return f;
}
const compare=f=>click(f,'Check selected citations');
function approved(f=citations(),q=comparison){f.ask(q);compare(f);return f;}
function inspect(f,q){
 const n=f.reads;f.ask(q);assert.equal(f.reads,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
 return text(f.ctx.reading.followup.citationReview.box.children.at(-1));
}
function review(...quotes){
 const f=citations(quotes.map((q,i)=>source('S'+(i+1)+'.pdf',q,10+50*i)));
 return approved(f,'Compare citations '+quotes.map((_,i)=>i+1).join(' and '));
}
const high='RSI 2 above 60.',low='RSI 2 below 40.',conflicts='Show citation conflicts';
test('disjoint thresholds cite each exact source and both recorded readings',()=>{
 const f=review(high,low);f.bars[3].close=99;
 const r=inspect(f,conflicts);assert.match(r,/Conflict 1 • Lower bound exceeds upper bound.*S1.pdf • characters 15–29RSI 2 above 60.*close 14.*S2.pdf.*RSI 2 below 40.*close 14/);
 assert.doesNotMatch(r,/close 99/);
});
test('touching strict and inclusive bounds have no common value',()=>{
 assert.match(inspect(review(high,'RSI 2 at most 60.'),'Do citations 1 and 2 conflict?'),/Conflict 1.*excludes equality/);
});
test('inclusive equality remains compatible despite differing verdicts',()=>{
 const f=review('RSI 2 at least 60.','RSI 2 at most 60.');
 assert.match(inspect(f,'Compare polarity'),/Incompatible pairs • 0.*Only RSI 2 = 60.*met.*not met/);
});
test('opposite but overlapping bounds are not contradictory',()=>{
 assert.match(inspect(review(high,'RSI 2 below 90.'),'Compare bounds'),/Overlapping bounds/);
});
test('stricter same-side requirement does not turn different results into conflicts',()=>{
 assert.match(inspect(review(high,'RSI 2 above 95.'),'Do citation 1 and citation 2 disagree?'),/Same direction.*met.*not met/);
});
test('different indicator lengths and metrics stay separate',()=>{
 const f=review(high,'RSI 3 below 20.','Close below EMA 2.');
 assert.match(inspect(f,conflicts),/0 of 0 comparable pairs.*does not prove agreement/);
});
test('closing price and a required crossing must end on compatible sides',()=>{
 const f=review('Close crosses below EMA 3.','Close at least EMA 3.');
 assert.match(inspect(f,conflicts),/Conflict 1.*Crossing end • Close minus EMA 3 < 0.*Bound • Close minus EMA 3 ≥ 0/);
});
test('reversed EMA operands preserve logical polarity',()=>{
 const f=review('EMA 2 crosses above EMA 3.','EMA 3 crosses above EMA 2.','EMA 3 crosses below EMA 2.');
 assert.match(inspect(f,'Do citations 1 and 2 conflict?'),/Conflict 1.*EMA 2 minus EMA 3 > 0.*EMA 2 minus EMA 3 < 0/);
 assert.match(inspect(f,'Do citations 1 and 3 conflict?'),/Incompatible pairs • 0.*Same direction/);
});
test('multiple-bar crossings can occur on different bars',()=>{
 const f=review('Close crosses below EMA 3 in the last 2 closed bars.','Close above EMA 3.');
 assert.match(inspect(f,'Compare polarity'),/Incompatible pairs • 0.*Different event bars possible.*within 2 closed bars/);
});
test('simple negation complements equality without manufacturing a reading',()=>{
 const f=review(high,'RSI 2 must not be above 60.');
 assert.match(inspect(f,conflicts),/Conflict 1.*Explicit negation • RSI 2 ≤ 60.*must not be above 60.*No chart verdict/);
});
test('compound negative or negated crossing is never inverted as a simple bound',()=>{
 const f=review(high,'RSI 2 must not be above 60 unless paused.','RSI 2 must not be crossing above 60.');
 assert.match(inspect(f,conflicts),/Incompatible pairs • 0.*Withheld lines • 2/);
});
test('exception cites same-passage context and never supplies a global override',()=>{
 const f=review(high,low+'\nException: skip if paused.','Close below EMA 3.');
 const r=inspect(f,'Show exceptions in citation 2');
 assert.match(r,/Scope unresolved.*S2.pdf.*Exception: skip if paused.*RSI 2 below 40/);assert.doesNotMatch(r,/S1.pdf|S3.pdf/);
 assert.match(inspect(f,conflicts),/Incompatible pairs • 0/);
});
test('targeted conflict numbers and citation filters exclude unrelated claims',()=>{
 const f=review(high,low,'RSI 2 below 25.');
 assert.match(inspect(f,conflicts),/Incompatible pairs • 2/);
 const r=inspect(f,'Show conflict 2');assert.match(r,/S1.pdf.*S3.pdf/);assert.doesNotMatch(r,/S2.pdf/);
 assert.match(inspect(f,'Show conflicts for citation 2'),/Incompatible pairs • 1/);
 assert.match(inspect(f,'Show conflict 6'),/No such conflict/);
 assert.match(inspect(f,'Do citations 1 and 9 conflict?'),/Choose distinct approved citations/);
});
test('duplicates inside a single citation cannot inflate cross-source counts',()=>{
 const f=review(high+'\nRSI(2) > 60.',low);assert.match(inspect(f,conflicts),/1 of 1 comparable pairs/);
});
test('pending replacements are excluded and approval invalidates earlier conflicts',()=>{
 const f=approved(citations([source('A',high,10),source('B',low,20),source('C','RSI 2 below 90.',30)]),'Compare citations 1 and 2');
 f.ask('Replace citation 2 with citation 3');assert.match(inspect(f,conflicts),/Pending correction excluded.*Conflict 1/);
 click(f,'Approve citation correction');assert.match(inspect(f,conflicts),/Incompatible pairs • 0/);
 assert.match(inspect(f,'Show conflict 1'),/No such conflict/);
});
test('no approval, changed quote or expiration cannot expose conflict evidence',()=>{
 const f=citations();f.ask(comparison);assert.match(inspect(f,conflicts),/No approved reading/);
 compare(f);f.items[0].quote='changed';assert.match(f.ask(conflicts),/Reopen/);
 const g=review(high,low);g.now+=300000;assert.match(g.ask(conflicts),/fresh private/);assert.deepEqual(g.sent,[]);
});
test('filtered pairs retain global conflict numbers across the current approval',()=>{
 const f=review(high,low,'RSI 2 below 25.');assert.match(inspect(f,'Do citations 1 and 3 conflict?'),/Conflict 2/);
 assert.match(inspect(f,'Show conflict 2'),/S3.pdf/);
});
test('corrected comparison cannot silently reuse an old number for different evidence',()=>{
 const f=approved(citations([source('A',high,10),source('B.pdf',low,20),source('C.pdf','RSI 2 below 30.',30)]),'Compare citations 1 and 2');
 assert.match(inspect(f,'Show conflict 1'),/B.pdf/);f.ask('Replace citation 2 with citation 3');click(f,'Approve citation correction');
 assert.match(inspect(f,'Show conflict 1'),/Citations changed/);inspect(f,conflicts);assert.match(inspect(f,'Show conflict 1'),/C.pdf/);
});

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
const together='Which requirements can hold together?';
test('computes a multi-source intersection and shows one actual shared close',()=>{
 const f=review(high,'RSI(2) at least 70.','RSI 2 below 90.');
 assert.match(inspect(f,together),/All selected requirements were met.*70 ≤ RSI 2 < 90.*S1.pdf.*S2.pdf.*S3.pdf/);
});
test('overlap is distinct from observed failure',()=>{
 const f=review(high,'RSI 2 at most 80.');
 assert.match(inspect(f,together),/Numeric bounds overlap.*Not all met.*Failed condition numbers • 2.*60 < RSI 2 ≤ 80/);
});
test('pair explanation provides actual limiting quotes without unrelated evidence',()=>{
 const f=review(high,low,'RSI 2 above 70.');
 const r=inspect(f,"Why can't citations 1 and 2 both be true?");
 assert.match(r,/Cannot hold together.*60 < RSI 2 < 40.*minimum exceeds.*S1.pdf.*RSI 2 above 60.*S2.pdf.*RSI 2 below 40/);assert.doesNotMatch(r,/S3.pdf/);
});
test('strict tie wins over an inclusive copy, independent of order',()=>{
 for(const lines of [[high,'RSI 2 at least 60.'],['RSI 2 at least 60.',high]]){
  assert.match(inspect(review(...lines,'RSI 2 at most 60.'),together),/only common boundary is excluded/i);
 }
});
test('equality-only range is shown as a single value',()=>{
 assert.match(inspect(review('RSI 2 at least 60.','RSI 2 at most 60.'),'Show common range'),/Intersection • RSI 2 = 60/);
});
test('RSI domain and internally impossible citations cannot become alternatives',()=>{
 const f=review('RSI 2 above 100.',high);
 const r=inspect(f,together);assert.match(r,/100 < RSI 2 ≤ 100.*RSI is bounded.*Keep citations 2 • leave out 1/);assert.doesNotMatch(r,/Keep citations 1/);
});
test('maximal alternatives keep neutral requirements and do not pick a winner',()=>{
 const f=review(high,low,'Close above EMA 3.');
 const r=inspect(f,together);assert.match(r,/Hypothetical alternatives.*Keep citations 1, 3 • leave out 2.*Keep citations 2, 3 • leave out 1/);assert.doesNotMatch(r,/Keep citations 3 •/);
});
test('omitting one citation recomputes overlap and leaves the approved review untouched',()=>{
 const f=review(high,low,'RSI 2 below 90.');
 const r=inspect(f,'What remains without citation 2?');assert.match(r,/Hypothetical only.*leaving out citations 2.*60 < RSI 2 < 90.*approved comparison is unchanged/);assert.doesNotMatch(r,/S2.pdf/);
 assert.match(inspect(f,conflicts),/Conflict 1.*S2.pdf/);
});
test('shared support survives an omission while unique support disappears',()=>{
 const f=review(high+'\nClose above EMA 3.',high,low);
 assert.match(inspect(f,'What if I leave out citation 1?'),/No remaining support for condition numbers • 2.*Still supported elsewhere • 1.*Cannot hold together/);
});
test('file-based exclusion removes every selected passage from the named file',()=>{
 const f=approved(citations([source('A.pdf',high,5),source('A.pdf',low,55),source('Other.pdf','Close above EMA 3.',80)]));
 const r=inspect(f,'What remains without file "A.pdf"?');assert.match(r,/leaving out citations 1, 2.*Other.pdf/);assert.doesNotMatch(r,/A.pdf/);
});
test('empty or invalid subsets never produce an agreement claim',()=>{
 const f=approved(citations([source('A.pdf',high,5),source('A.pdf',low,55)]),'Compare citations 1 and 2');
 assert.match(inspect(f,'Leave out file A.pdf'),/No citations remain/);
 assert.match(inspect(f,'What remains without citation 6?'),/Choose distinct approved/);
 assert.match(inspect(f,'Omit source Unknown.pdf'),/No matching approved/);
});
test('withheld exception remains visible and cannot be treated as a pass',()=>{
 const f=review(high,'RSI 2 below 40 unless paused.',low);
 const r=inspect(f,'What remains if citation 3 is left out?');assert.match(r,/Incomplete coverage.*No full match inferred.*unless paused/);assert.doesNotMatch(r,/All selected requirements were met/);
});
test('negation contributes a bound but not an unapproved verdict',()=>{
 const f=review(high,'RSI 2 must not be above 90.');
 assert.match(inspect(f,together),/1 bounds without a verified reading.*60 < RSI 2 ≤ 90.*Negated wording/);
});
test('different crossing windows cannot establish simultaneous sides',()=>{
 const f=review('Close crosses above EMA 3.','Close crosses below EMA 3 in the last 2 closed bars.');
 assert.match(inspect(f,together),/1 multi-bar events.*Crossing end.*preceding value.*No latest-side constraint/);
});
test('missing measurement is separate from a mathematical intersection',()=>{
 const f=review('RSI 10 above 50.','RSI 10 below 90.');
 assert.match(inspect(f,'Can citations 1 and 2 hold together?'),/2 bounds without a verified reading.*50 < RSI 10 < 90.*Missing/);
});
test('pending edits stay excluded and a corrected approval renews the reasoning',()=>{
 const f=approved(citations([source('A',high,1),source('B',low,1),source('C','RSI 2 below 90.',1)]),'Compare citations 1 and 2');
 f.ask('Replace citation 2 with citation 3');assert.match(inspect(f,together),/Pending correction excluded.*Cannot hold together/);
 click(f,'Approve citation correction');assert.match(inspect(f,together),/All selected requirements were met/);
});
test('omissions require valid approved source scope and stay private',()=>{
 const f=citations();f.ask(comparison);assert.match(inspect(f,'What remains without citation 3?'),/No approved reading/);
 compare(f);f.items[1].quote='changed';assert.match(f.ask('What remains without citation 2?'),/Reopen/);assert.deepEqual(f.sent,[]);
});
test('opposed crossing directions can require an impossible prior even with overlapping end bounds',()=>{
 const f=review('RSI 2 crosses above 50.','RSI 2 crosses below 70.');
 assert.match(inspect(f,together),/Cannot hold together.*50 < RSI 2 < 70.*Impossible bounds • 70 ≤ Prior RSI 2 ≤ 50/);
 assert.match(inspect(f,conflicts),/prior close would need to be both at most 50 and at least 70/);
});
test('condition-number comparison excludes unrelated conflicts in the same passages',()=>{
 const f=review(high+'\nClose below EMA 3.',low+'\nClose above EMA 3.');
 const r=inspect(f,"Why can't conditions 1 and 3 both be true?");assert.match(r,/Only conditions 1 and 3.*Cannot hold together.*60 < RSI 2 < 40/);
 assert.doesNotMatch(r,/EMA 3/);assert.match(inspect(f,'Can conditions 1 and 9 overlap?'),/Choose two distinct conditions/);
});

// Batch 134. Read-only follow-ups share the approved citation fixture above.
test('citation conflict map ranks distinct peers separately from conflicting pairs',()=>{
 const f=review(high+'\nRSI 2 above 70.',low,'RSI 2 below 30.');
 const map=inspect(f,'Which citation conflicts with the most others?');
 assert.match(map,/Citation 1 • 2 other citations • 4 conflicts/);
 assert.match(map,/Citation 2 • 1 other citation • 2 conflicts/);
 assert.match(inspect(f,'First citation conflict'),/Selected conflict 1 of 4.*S1.pdf.*S2.pdf/);
 assert.match(inspect(f,'Last citation conflict'),/Selected conflict 4 of 4.*S1.pdf.*S3.pdf/);
 assert.match(inspect(f,'Next citation conflict'),/No later conflict/);
 assert.match(inspect(f,'Previous citation conflict'),/Selected conflict 3 of 4/);
});
test('conflict navigation retains the requested subset and original numbers',()=>{
 const f=review(high,low,'RSI 2 below 30.');
 inspect(f,'Show conflicts for citation 3');
 const line=inspect(f,'Next citation conflict');
 assert.match(line,/Selected conflict 1 of 1.*Conflict 2.*S1.pdf.*S3.pdf/);
 assert.doesNotMatch(line,/S2.pdf/);
 assert.match(inspect(f,'Previous citation conflict'),/No earlier conflict/);
 assert.match(inspect(f,'Repeat citation conflict'),/Conflict 2/);
 inspect(f,'Show citation exceptions');
 assert.match(inspect(f,'Next citation conflict'),/Show citation conflicts.*first/);
});
test('all pairs beyond the first twelve are accessible without refreshing chart data',()=>{
 const f=review([51,52,53,54].map(n=>'RSI 2 above '+n+'.').join('\n'),
  [41,42,43,44].map(n=>'RSI 2 below '+n+'.').join('\n'));
 assert.match(inspect(f,conflicts),/Conflict page 1 of 2/);
 const page=inspect(f,'Next citation conflict page');
 assert.match(page,/Conflict 13.*Conflict 16.*Conflict page 2 of 2/);
 assert.doesNotMatch(page,/Conflict 12\b/);
 assert.match(inspect(f,'Next citation conflict'),/Selected conflict 13 of 16/);
 assert.match(inspect(f,'Back to the conflict list'),/Conflict page 2 of 2/);
 assert.match(inspect(f,'Previous conflict page'),/Conflict page 1 of 2/);
});

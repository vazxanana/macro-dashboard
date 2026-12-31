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
const shortSeq=seq.replace('2 closed','1 closed');
function reviewed(line=shortSeq,prices=series1){const f=make(line,prices);check(f);return f;}
test('missed deadline identifies step, actual gap and exact late evidence',()=>{
 const f=reviewed();const r=inspect(f,'Which step failed first?');
 assert.match(r,/Guide.pdf.*RSI 2 below 50.*First failed step • 2.*First observed step 2 miss • \+1.*Recorded gap.*RSI points.*Late step 2 excluded .*05:00.*\+2.*1 bar past deadline/);
});
test('a failed intermediate candle does not become a failed step',()=>{
 const f=reviewed(seq);assert.match(inspect(f,'Show sequence timing'),/No failed step.*First observed step 2 miss.*7200 seconds between opens/);
});
test('same candle cannot fulfill later requirement',()=>{
 const f=reviewed(shortSeq.replace('below','above'),[10,10,10,14,6,99]);assert.match(inspect(f,'Show sequence order'),/Same-bar match excluded .*03:00.*RSI 2 100/);
});
test('prior-only pass is cited separately from incomplete evidence',()=>{
 const f=reviewed(seq,[10,10,10,6,14,1]);assert.match(inspect(f,'Was step 2 too early?'),/sample ends before the deadline.*Earlier step 2 excluded .*03:00.*3600 seconds.*preceded step 1/);
});
test('failed start and isolated second condition are independently grounded',()=>{
 const f=reviewed(seq,[13,12,11,10,9,99]);assert.match(inspect(f,'Show first failed step'),/First failed step on .*04:00.* • 1.*Step 2 alone .*04:00.*No verified prior start/);
});
test('unavailable start is not a confirmed failure',()=>{
 const f=reviewed(seq,[10,10,10,99]);assert.match(inspect(f,'Which step failed first?'),/No confirmed failure. Step 1 evidence unavailable/);
});
test('interrupted window explains observed and expected interval',()=>{
 const f=make();for(const b of f.bars.slice(5))b.time+=3600;check(f);
 assert.match(inspect(f,'Show sequence gaps'),/Missing evidence prevents a step 2 verdict.*7200 seconds between opens versus 3600 expected/);
});
test('no late bar distance across a gap',()=>{
 const f=make(shortSeq);for(const b of f.bars.slice(5))b.time+=3600;check(f);
 assert.match(inspect(f,'Show late matches'),/later interval gap stops the late-match search/);
});
test('partial list excludes completed starts and preserves original attempt ids',()=>{
 const f=reviewed(shortSeq,[10,10,10,14,15,6,14,6,14,99]);
 assert.match(inspect(f,'Show partial matches'),/Step 1 only • attempts 1, 3.*Attempt 1 of 3/);
 assert.match(inspect(f,'Show sequence timing for attempt 3'),/Attempt 3 of 3.*First failed step • 2/);
 assert.match(inspect(f,'What went wrong?'),/Attempt 3 of 3/);
});
test('aged history reports recorded open and elapsed time without live reads',()=>{
 const f=reviewed();f.now+=71000;assert.match(inspect(f,'How old is the sequence evidence?'),/Last reviewed open .*05:00.*Reading age • 71 seconds.*Potentially outdated.*Preview a new reading/);
});
test('replay time is not judged against live clock',()=>{
 const f=make();f.replay=true;check(f);const r=inspect(f,'Show sequence freshness');
 assert.match(r,/Replay history. Wall-clock freshness does not apply/);assert.doesNotMatch(r,/Potentially outdated/);
});
const unordered='EMA 2 crosses above EMA 3.\nRSI 2 below 50.';
function clarify(){const f=make(unordered);previewOrder(f);return f;}
test('unsequenced material exposes both clauses without assuming order',()=>{
 const f=clarify();assert.match(answer(f),/quote gives no sequence.*A • character 15.*B • character.*B then A/);
 assert.equal(f.reads,0);assert.equal(f.get('Check reviewed sequence'),undefined);
});
test('user ordering remains labeled through approval and walkthrough',()=>{
 const f=clarify();f.ask('A then B within 2 bars');assert.match(answer(f),/Your comparison • A then B.*supplied by you/);
 assert.equal(f.math.length,0);approveOrder(f);assert.match(inspect(f,'Show sequence order'),/User-defined order • A then B.*confirmed • 1/);
});
test('reversed order preserves original source positions and changes result',()=>{
 const f=clarify();f.ask('B then A within 2 closed bars');approveOrder(f);
 assert.match(inspect(f,'Show sequence timing'),/User-defined order • B then A.*incomplete • 1.*Rule 1 .*RSI 2 below 50.*Rule 2 .*characters 15.*EMA 2 crosses/);
});
test('repeated step and invalid deadline stay private and unapproved',()=>{
 const f=clarify();for(const q of ['A then A within 2 bars','B then A within 0 bars','A then B within 100 bars'])assert.match(f.ask(q),/Choose A then B/);
 assert.equal(f.reads,0);assert.deepEqual(f.sent,[]);
});
test('explicit source order cannot be silently overridden',()=>{
 const f=reviewed();assert.match(f.ask('B then A within 3 bars'),/Preview two unordered conditions again/);assert.match(inspect(f,'Show sequence results'),/timeout • 1/);
});

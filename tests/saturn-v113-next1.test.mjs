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
const pair='EMA 2 crosses above EMA 3 in the last 5 closed bars.';
const prices=[10,10,10,14,6,14,6,14,99999];
const sample=(line=pair)=>chart(line,prices);
function askX(f,q){
 const n=f.reads;f.ask(q);assert.equal(f.reads,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
test('pair crossing shows both values at both closes and excludes forming price',()=>{
 const f=chart('EMA(2) crossed above EMA 3.',[10,10,10,13,99999]);
 const out=run(f);assert.match(out,/Previous .*close 10 • EMA 2 10 • EMA 3 10.*Current .*close 13 • EMA 2 12 • EMA 3 11.5.*from equality.*Met • 1/);
 assert.doesNotMatch(out,/99999/);
});
test('reverse order preserves left-hand direction and reuses computed lengths',()=>{
 const f=sample(pair+'\nEMA 3 must cross below EMA(2) during the past 5 completed candles.');
 assert.match(run(f),/3 matching crossings.*3 matching crossings.*Met • 2/);assert.equal(f.math.length,2);
});
test('window includes oldest transition and distinguishes earlier success from latest miss',()=>{
 const f=chart(pair,[10,10,10,14,15,16,17,18,99999]);
 assert.match(run(f),/1 matching crossings.*4 closed bars ago. Latest transition did not match/);
 assert.match(askX(f,'Did it cross on the latest bar?'),/Latest transition.*close 17.*close 18.*Already on the requested side/);
});
test('outside-window success does not count',()=>{
 const f=chart(pair.replace('5 closed','4 closed'),[10,10,10,14,15,16,17,18,99999]);
 assert.match(run(f),/0 matching crossings.*Not met • 1/);assert.match(askX(f,'When did it cross?'),/0 matching crossings.*No new crossing/);
});
test('touching without passing is distinct from departure',()=>{
 const f=sample();f.ctx.window.CPC.ema=(v,n)=>v.map((_,i)=>i===7?12:n+10);
 assert.match(run(f),/Touched the boundary.*Not met • 1/);
});
test('RSI and price windows use distinct thresholds and directions',()=>{
 const f=sample('RSI 2 must cross below 50 over the last 4 closed bars.\nClose crossed above EMA 3 within the last 3 closed bars.');
 assert.match(run(f),/threshold 50.*2 matching crossings in 4.*2 matching crossings in 3.*Met • 2/);
});
test('larger length plus requested transitions sets exact shortfall',()=>{
 const f=sample('EMA 6 crosses below EMA 3 in the last 5 closed bars.');
 assert.match(run(f),/needs 11 closed bars.*Available • 8.*Missing • 3.*preceding value/);
 assert.match(askX(f,'Why did rule 1 cross?'),/Guide.pdf.*Missing • 3.*No verdict/);assert.equal(f.math.length,0);
});
test('gap inside longer window leaves shorter independent crossing usable',()=>{
 const f=sample(pair+'\nEMA 2 crosses above EMA 3.');for(const b of f.bars.slice(4))b.time+=3600;
 assert.match(run(f),/gap separates.*Met • 1. Not met • 0. Uncertain • 1/);
});
test('incomplete older indicator evidence suppresses partial counts',()=>{
 const f=sample(),ema=f.ctx.window.CPC.ema;f.ctx.window.CPC.ema=(v,n)=>{const a=ema(v,n);if(n===3)a[2]=NaN;return a;};
 assert.match(run(f),/No finite pair.*No verdict/);assert.doesNotMatch(askX(f,'Show crossings'),/matching crossings/);
});
test('typed history cites original rule and recorded time despite later price edits',()=>{
 const f=sample();run(f);f.bars[7].close=42;
 const r=askX(f,'When did rule 1 cross?');assert.match(r,/Guide.pdf.*EMA 2 crosses above EMA 3.*freshness unverified.*Match 1 of 3.*06:00.*07:00.*close 14/);assert.doesNotMatch(r,/close 42/);
});
test('older and newer event navigation stops at both boundaries',()=>{
 const f=sample();run(f);assert.match(askX(f,'Previous crossing'),/Match 2 of 3.*2 closed bars ago/);
 assert.match(askX(f,'Oldest crossing'),/Match 3 of 3.*4 closed bars ago/);
 assert.match(askX(f,'Older crossing'),/No older/);assert.match(askX(f,'Next crossing'),/Match 2 of 3/);
 assert.match(askX(f,'Most recent crossing'),/Match 1 of 3/);assert.match(askX(f,'Newer crossing'),/No newer/);
});
test('several rules require selection and keep focus for follow-ups',()=>{
 const f=sample(pair+'\nClose above EMA 2.\nEMA 2 crosses below EMA 3 in the last 5 closed bars.');run(f);
 for(const q of ['How many crossings?','When did rule 2 cross?','When did rule 4 cross?','When did rule 1 and rule 3 cross?'])assert.match(askX(f,q),/Choose a crossing rule • 1, 3/);
 assert.match(askX(f,'Show crossing evidence for rule 3'),/2 matching crossings/);assert.match(askX(f,'Previous crossing'),/Match 2 of 2/);
});
test('reapproval resets position and uses new evidence',()=>{
 const f=sample();run(f);askX(f,'Oldest crossing');f.bars[7].close=17;f.ask('Preview a new reading');click(f,'Approve new reading');
 assert.match(askX(f,'Previous crossing'),/Match 2 of 3/);assert.match(askX(f,'Latest crossing'),/close 17/);
});
test('invalid lengths, unbounded or compound statements cannot be approved',()=>{
 for(const line of ['EMA 3 crosses above EMA 3.',pair.replace('5 closed','101 closed'),pair.replace('5 closed','0 closed'),pair.replace('closed bars','bars'),pair.replace('crosses above','above'),pair.slice(0,-1)+' and delete this panel.']){
  const f=sample(line);stage(f);assert.equal(f.get('Compare reviewed rules'),undefined,line);assert.deepEqual(f.calls,[]);assert.deepEqual(f.math,[]);
 }
});

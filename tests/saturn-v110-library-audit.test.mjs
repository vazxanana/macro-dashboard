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
 let now=1000;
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
function check(f){open(f);approve(f);return answer(f);}
const add=f=>click(f,'Preview adding EMA 20'),save=f=>click(f,'Confirm adding EMA 20');
for(const [what,mutate] of [
 ['MACD fast period',x=>x.p.f=15],['MACD source',x=>x.src='open'],['visibility',x=>x.hv=['h']],['line visibility',x=>x.on=[false]]
]){
 test('changing an existing '+what+' requires fresh review even if its type is unchanged',async()=>{
  const f=studies(undefined,[{t:'macd',p:{f:12,s:26,g:9}}]);
  check(f);add(f);mutate(f.state.ind[0]);await save(f);
  assert.deepEqual(f.edits,[]);assert.match(answer(f),/Review again/);
  assert.deepEqual(f.sent,[]);
 });
}
test('a replaced add method cannot inherit a settings approval',async()=>{
 const f=studies(undefined,[]);check(f);add(f);
 f.adapter.pet.do=async()=>{f.edits.push('replacement');};
 await save(f);assert.deepEqual(f.edits,[]);
});
test('a capability reader throwing on confirmation fails privately',async()=>{
 const f=studies(undefined,[]);check(f);add(f);
 f.adapter.pet.can=()=>{throw Error('PRIVATE DRIVER ERROR');};
 await save(f);assert.deepEqual(f.edits,[]);
 assert.doesNotMatch(answer(f),/PRIVATE DRIVER ERROR/);
 assert.equal(f.get('Confirm adding EMA 20'),undefined);
});
test('an ambiguous capability cannot authorize an addition',()=>{
 const f=studies(undefined,[]);f.adapter.pet.can=()=>Promise.resolve(false);
 check(f);assert.equal(f.get('Preview adding EMA 20'),undefined);
});
for(const [what,change] of [
 ['replay',f=>f.panel.replay=()=>true],
 ['registered chart',f=>f.ctx.window.msCharts.list=[{...f.panel}]],
 ['page',f=>f.ctx.location.href+='?different']
]){
 test('a changed '+what+' during a settings read cancels the pending addition',async()=>{
  const f=studies(undefined,[]);check(f);add(f);
  const read=f.adapter.pet.snap;f.adapter.pet.snap=()=>{const data=read();change(f);return data;};
  await save(f);assert.deepEqual(f.edits,[]);assert.deepEqual(f.sent,[]);
 });
}
test('a different settings driver cannot verify the previous driver’s result',async()=>{
 const f=studies(undefined,[]),apply=f.adapter.pet.do;
 f.adapter.pet.do=async a=>{await apply(a);f.adapter.pet={...f.adapter.pet};};
 check(f);add(f);await save(f);
 assert.equal(f.edits.length,1);assert.doesNotMatch(answer(f),/verified in saved chart settings/);
});
test('settings readback preserves unrelated untrusted script values privately',async()=>{
 const f=studies(undefined,[{t:'mine',sid:'abcd',in:{secret:'PRIVATE CUSTOM'}}]);
 check(f);add(f);await save(f);assert.equal(f.edits.length,1);
 assert.doesNotMatch(answer(f),/PRIVATE CUSTOM/);assert.deepEqual(f.sent,[]);
});
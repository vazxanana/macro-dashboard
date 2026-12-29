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
 runInNewContext(readers,f.ctx);click(f,'Open quoted checklist');
 return Object.assign(f,{calls,data,adapter,reports:()=>calls.filter(row=>row[0]==='report')});
}
const pair=both+'\nStep 2: Requires step 1. List chart indicators.';
const plan=f=>click(f,'Preview checklist plan'),run=f=>click(f,'Run reviewed checks'),retry=f=>click(f,'Review remaining checks');
function create(line=pair){
 const f=setup(line);
 f.adapter.readReport=topic=>{f.calls.push(['report',topic]);return topic==='candles'?'355 bars':'Report';};
 return f;
}
const price='Check chart price is above 100 USD.';
const line='Step 1: '+price+'\nStep 2: Requires step 1. Check candles.\nStep 3: Requires step 2. List chart indicators.\nStep 4: Show latest chart backtest.';
const affected=f=>click(f,'Preview affected checks'),independent=f=>click(f,'Preview independent checks');
function stopped(q=line){
 const f=create(q);f.data.quote='Price: 99 USD';plan(f);run(f);return f;
}
function registered(q=pair,flag=false){
 const f=create(q);
 if(!flag)delete f.data.ready;
 Object.assign(f.data,{page:'X Charts',capabilities:['chartResearchReport: candles or backtest']});
 f.time=1500;
 f.panel={id:'cp1',market:()=>f.data.market,interval:()=>f.data.frame,smartBars:()=>Array(355).fill({time:f.time,close:10})};
 f.ctx.window.msCharts={list:[f.panel]};f.swap=()=>f.ctx.window.msCharts.list=[{...f.panel}];return f;
}
test('failed criterion explains recheck units, direct and transitive paths, and independent work',()=>{
 const f=stopped();assert.match(answer(f),/Criterion not met.*Recheck step 1.*100 USD.*price and currency.*Step 2 must wait • 1 → 2.*Step 3 must wait • 1 → 2 → 3.*Independent pending checks • 4/);
});
test('missing evidence gives measurement-specific recovery guidance',()=>{
 for(const [step,hint] of [['Check chart daily change is above 2%.',/daily percentage and sign/],['Check chart interval is above 2 hours.',/minutes or hours/],['Check candle coverage is at least 400 bars.',/loaded bar count and replay/],['Show latest chart backtest.',/previous backtest report/]]){
  const f=create('Step 1: '+step);f.adapter.readReport=()=>null;plan(f);run(f);assert.match(answer(f),hint);assert.deepEqual(f.sent,[]);
 }
});
test('affected review waits for consent and excludes unrelated report',()=>{
 const f=stopped();f.data.quote='Price: 110 USD';affected(f);assert.match(answer(f),/Outside this review • 4/);assert.deepEqual(f.reports(),[]);run(f);
 assert.deepEqual(f.reports(),[['report','candles']]);assert.match(answer(f),/Reviewed subset complete.*Still pending • 4/);
 retry(f);run(f);assert.deepEqual(f.reports(),[['report','candles'],['report','backtest']]);
});
test('independent subset can run without treating the failed branch as done',()=>{
 const f=stopped();independent(f);run(f);assert.deepEqual(f.reports(),[['report','backtest']]);assert.match(answer(f),/Still pending • 1, 2, 3.*Checklist unchanged/);
});
test('affected review brings in a later co-prerequisite once',()=>{
 const f=stopped('Step 1: '+price+'\nStep 2: Check candles.\nStep 3: Requires steps 1 and 2. List chart indicators.\nStep 4: Show latest chart backtest.');
 f.data.quote='Price: 110 USD';affected(f);run(f);assert.match(answer(f),/Outside this review • 4.*Result step 2.*Result step 3/);assert.equal(f.reports().length,1);
});
test('cancelled subset and stale peer controls cannot reuse consent',()=>{
 const f=stopped(),old=f.get('Preview independent checks');affected(f);old.onclick();const confirm=f.get('Run reviewed checks');click(f,'Cancel plan');confirm.onclick();assert.deepEqual(f.reports(),[]);assert.equal(f.get('Run reviewed checks'),undefined);
});
const gated='Step 1: '+price+'\nStep 2: Requires step 1. Check candle coverage is above 350 bars.';
function priceGate(){
 const f=create(gated);f.data.quote='Price: 101 USD';f.adapter.readReport=t=>{f.calls.push(['report',t]);return '1 bar';};plan(f);run(f);return f;
}
test('prior price change adds prerequisite back to affected preview',()=>{
 const f=priceGate();f.data.quote='Price: 98 USD';affected(f);assert.match(answer(f),/Earlier evidence changed.*Recheck steps 1.*Check step 1.*Check step 2/);run(f);assert.equal(f.reports().length,1);
});
test('price drift after preview stops before dependent read',()=>{
 const f=priceGate();affected(f);f.data.quote='Price: 98 USD';run(f);assert.match(answer(f),/Review updated evidence/);assert.equal(f.reports().length,1);
});
const gatedBars=both+'\nStep 2: Requires step 1. '+price;
test('unchanged registered window retains prior candle evidence',()=>{
 const f=registered(gatedBars);plan(f);run(f);f.data.quote='Price: 110 USD';affected(f);run(f);
 assert.match(answer(f),/Retained earlier results • 1.*All reviewed checks/);assert.equal(f.reports().length,1);
});
test('shifted replay window with same count invalidates the earlier threshold',()=>{
 const f=registered(gatedBars);plan(f);run(f);f.time++;affected(f);run(f);assert.equal(f.reports().length,2);assert.match(answer(f),/Recheck steps 1/);
});
test('unversioned bar threshold needs explicit fresh approval when reused',()=>{
 const f=stopped(gatedBars);affected(f);assert.equal(f.reports().length,1);assert.match(answer(f),/needs a fresh report/);run(f);assert.equal(f.reports().length,2);
});
test('replacement registered panel blocks original single and plan approvals for both readiness formats',()=>{
 for(const flag of [true,false])for(const single of [true,false]){
  const f=registered(pair,flag);if(single)preview(f);else plan(f);f.swap();if(single)confirm(f);else run(f);assert.deepEqual(f.reports(),[]);assert.doesNotMatch(answer(f),/Criterion met/);
 }
});
test('panel replacement mid-read withholds evidence and dependent results',()=>{
 for(const single of [true,false]){
  const f=registered();f.adapter.readReport=()=>{f.swap();return '355 bars';};
  if(single){preview(f);confirm(f);}else{plan(f);run(f);}
  assert.doesNotMatch(answer(f),/Criterion met|355 bars|Result step 2/);
 }
});
test('new panel cannot inherit recovery previews or their consent',()=>{
 for(const before of [true,false]){
  const f=registered(line);plan(f);run(f);if(before)f.swap();independent(f);
  if(before)assert.equal(f.get('Run reviewed checks'),undefined);else{f.swap();run(f);}
  assert.deepEqual(f.reports(),[]);
 }
});
test('quote navigation invalidates subset confirmation',()=>{
 const f=stopped();independent(f);const old=f.get('Run reviewed checks');click(f,'Next quoted step');old.onclick();assert.deepEqual(f.reports(),[]);assert.deepEqual(f.sent,[]);
});

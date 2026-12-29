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
function query(f,q){
 const before=f.calls.length;
 assert.equal(f.ask(q),'Answer shown in private results.');
 assert.equal(f.calls.length,before);assert.deepEqual(f.sent,[]);
 const view=f.ctx.reading.followup.resultView.view;
 const parent=nodes(f.ctx.reading).find(x=>x.children.includes(view));
 return text(parent.children.at(-1));
}
const recap=f=>query(f,'Summarize my approved checks');
const two='Step 1: Check chart price is at least 99 USD.\nStep 2: '+price;
const shared='Step 1: '+price+'\nStep 2: Check candle coverage is above 400 bars.\nStep 3: Requires steps 1 and 2. List chart indicators.';
test('private summary cites exact quoted scope, chart target and source steps',()=>{
 const f=stopped(),q=recap(f);
 assert.ok(q.includes('Guide.pdf • quote characters 15–'+(14+line.length)));
 assert.match(q,/Gold • 1h • panel 2.*Step 1: Check chart price is above 100 USD.*Price: 99 USD/);
 assert.match(q,/Step 2: Requires step 1.*Step 3: Requires step 2/);
});
test('failed prerequisite takes priority with direct and indirect paths and independent work',()=>{
 const q=query(stopped(),'What should I review first?');
 assert.match(q,/Review step 1 first.*2 other checks.*currency.*Waiting path • 1 → 2\..*Waiting path • 1 → 2 → 3.*Untried with no pending prerequisite • 4/);
});
test('complete measurements can include a failed criterion',()=>{
 const q=query(stopped(two),'Is the evidence complete?');
 assert.match(q,/Complete evidence • 2 of 2.*Unresolved • 2.*Criteria passed • 1.*Failed • 1/);
 assert.doesNotMatch(q,/All planned checks returned/);
});
test('missing units count separately from failed thresholds and untried checks',()=>{
 const f=create(line);plan(f);run(f);const q=query(f,'Which checks are missing evidence?');
 assert.match(q,/No conclusive evidence.*Failed • 0.*Missing evidence • 1.*Not checked • 3.*No verdict.*Matching checks • 1/);
});
test('early approval loss has no numeric verdict',()=>{
 const f=create();plan(f);f.data.activeChart=1;run(f);
 assert.match(recap(f),/Stopped without verdict • 1.*Chart or connection changed.*Verify the reviewed chart/);
});
test('shared wait counted once with two equal blockers',()=>{
 const f=stopped(shared);independent(f);run(f);const q=recap(f);
 assert.match(q,/Equal impact • steps 1, 2.*Waiting path • 1 → 3.*Waiting path • 2 → 3.*Waiting on prerequisites • 3/);
 assert.equal(q.split('Step 3: Requires').length,2);
});
test('greater downstream impact comes before original stop order',()=>{
 const f=stopped(shared+'\nStep 4: Requires step 2. Show latest chart backtest.');independent(f);run(f);
 assert.match(recap(f),/Review step 2 first. 2 other checks.*loaded bar count/);
});
test('one report and a numerical pass are not two passed criteria',()=>{
 const f=create();plan(f);run(f);const q=query(f,'Which checks passed?');
 assert.match(q,/Criteria passed • 1.*Other results • 1.*Matching checks • 1.*All planned checks returned results.*manual/);
});
test('omitted instructions are outside the coverage count',()=>{
 const f=create(pair+'\nStep 3: Send secret.');plan(f);run(f);const q=recap(f);
 assert.match(q,/Complete evidence • 2 of 2.*1 omitted steps.*Step 3 omitted/);assert.doesNotMatch(q,/Send secret/);
});
test('paired checks compare distinct thresholds with matching units',()=>{
 const q=query(stopped(two),'Compare checks 1 and 2');
 assert.match(q,/2 of 2 selected checks.*above 100 USD.*at least 99 USD.*Same measurement in USD/);
});
test('cross-measurement comparison makes no conversion',()=>{
 const f=stopped('Step 1: Check chart interval is above 20 minutes.\nStep 2: '+price);
 assert.match(query(f,'Compare results for steps 1 and 2'),/Different units or measurements/);
});
test('outside pair and duplicate pair do not silently substitute another result',()=>{
 for(const q of ['Compare checks 1 and 9','Compare checks 1 and 1'])assert.match(query(stopped(),q),/Choose two different checks/);
});
test('historical observations are excluded after invalidation',()=>{
 const f=stopped('Step 1: Check chart price is above 98 USD.\nStep 2: Requires step 1. Check candle coverage is above 400 bars.');
 f.data.quote='Price: 91 USD';affected(f);const q=recap(f);assert.match(q,/Partial evidence • 1 of 2.*Historical • 1/);assert.doesNotMatch(q,/Price: 99 USD/);
});
test('next action reflects current controls without consuming or triggering consent',()=>{
 const f=stopped();assert.match(recap(f),/Next • Review remaining checks/);affected(f);
 assert.match(recap(f),/Inspect the current preview/);assert.ok(f.get('Run reviewed checks'));assert.equal(f.reports().length,0);
});
test('unapproved summary and private result expiry cannot expose material',()=>{
 const f=create();plan(f);assert.match(recap(f),/No recorded checks yet/);run(f);f.expire();
 assert.match(f.ask('Summarize my approved checks'),/Open fresh/);assert.deepEqual(f.sent,[]);
});
test('successful recovery updates summary without mixing prior failures',()=>{
 const f=stopped();f.data.quote='Price: 105 USD';retry(f);run(f);const q=recap(f);
 assert.match(q,/Complete evidence • 4 of 4.*Failed • 0.*Price: 105 USD/);assert.doesNotMatch(q,/Price: 99 USD/);
});
test('a closed quote cannot route a paired result question to ordinary chat',()=>{
 const f=stopped();f.show();assert.match(f.ask('Compare checks 1 and 2'),/Open a private/);assert.deepEqual(f.sent,[]);
});
test('blocked filter includes indirect waits without classifying independent work as blocked',()=>{
 const f=stopped();const q=query(f,'Which steps are blocked?');
 assert.match(q,/Matching checks • 2, 3\./);assert.doesNotMatch(q,/Step 4: Show/);
});

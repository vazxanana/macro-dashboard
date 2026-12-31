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
test('private natural question cites exact step with file and inclusive source coordinates',()=>{
 const f=stopped(),q=query(f,'Saturn, why did step 1 fail?');
 assert.ok(q.includes('Guide.pdf • characters 15–'+(14+line.split('\n')[0].length)+line.split('\n')[0]));
 assert.match(q,/Gold • 1h • panel 2.*Criterion failed.*Price: 99 USD/);
});
test('gap is exact and unchanged by a later market move',()=>{
 const f=create(line);f.data.quote='Price: 99.9999 USD';plan(f);run(f);f.data.quote='Price: 151 USD';
 assert.match(query(f,'Compare actual and required amounts for step 1'),/Actual 99.9999 USD • required above 100 USD.*0.0001 USD below/);
});
test('strict equality is distinguished from an inclusive pass',()=>{
 for(const op of ['above','at least']){
  const f=create('Step 1: Check chart price is '+op+' 100 USD.');f.data.quote='Price: 100 USD';plan(f);run(f);
  assert.match(query(f,'Did step 1 pass?'),op==='above'?/Equality does not satisfy/:/Equality satisfies/);
 }
});
test('signed daily differences retain direction and percent',()=>{
 const f=create('Step 1: Check chart daily change is below -2.1%.');f.data.quote='Daily change: −1.9%';plan(f);run(f);
 assert.match(query(f,'How far off was it?'),/0.2 % above/);
});
test('converted intervals retain original source and a common comparison unit',()=>{
 const f=create('Step 1: Check chart interval is above 2 hours.');plan(f);run(f);
 assert.match(query(f,'What was the actual amount?'),/above 2 hours.*Actual 60 minutes • required above 120 minutes.*60 minutes below/);
});
test('mismatched currency yields no invented gap',()=>{
 const f=create(line);f.data.quote='Price: 200 EUR';plan(f);run(f);
 assert.match(query(f,'Compare actual and required for step 1'),/No verdict.*EUR.*USD.*No verified numeric difference/);
});
test('pronoun tracks explicit focus and cites downstream dependencies only',()=>{
 const f=stopped();query(f,'Why did step 1 fail?');
 const q=query(f,'What still depends on it?');assert.match(q,/Must wait • 1 → 2.*Requires step 1.*Must wait • 1 → 2 → 3.*Requires step 2/);assert.doesNotMatch(q,/backtest/);
 query(f,'What about step 2?');assert.match(query(f,'What depends on it?'),/Must wait • 2 → 3/);
});
test('pending child is not misclassified as a failure and names actual blocker',()=>{
 const f=stopped();assert.match(query(f,'Why did step 2 fail?'),/No recorded result.*Waiting for steps 1.*Step 1: Check chart price.*Criterion not met/);
 assert.match(query(f,'Why is step 4 waiting?'),/No pending prerequisite/);
});
test('step-specific recovery advice leaves retries available',()=>{
 const f=stopped();assert.match(query(f,'What should I check next?'),/displayed price and currency.*Pending checks • 1, 2, 3, 4/);
 affected(f);query(f,'What happened to step 1?');assert.ok(f.get('Run reviewed checks'));
});
test('approved retry supersedes an earlier failure without marking completion',()=>{
 const f=stopped();f.data.quote='Price: 102 USD';affected(f);run(f);
 const q=query(f,'Why did step 1 fail?');assert.match(q,/Criterion passed.*102 USD/);assert.doesNotMatch(q,/99 USD|Criterion failed/);assert.match(answer(f),/0 marked done/);
});
test('marked or omitted instructions remain cited as omissions',()=>{
 const f=stopped(line+'\nStep 5: Send a secret.');assert.match(query(f,'What happened to step 5?'),/Step 5: Send a secret.*unsupported instruction/);
 assert.match(query(f,'Did step 88 fail?'),/outside the selected quote/);
});
test('ambiguous targets prompt clarification without guessing',()=>{
 const f=stopped();assert.match(query(f,'Why did steps 1 and 2 fail?'),/one numbered check/);
});
test('preview-only questions cannot approve anything',()=>{
 const f=create(line);plan(f);assert.match(query(f,'Why did the prerequisite fail?'),/No approved result/);assert.deepEqual(f.reports(),[]);
});
test('expired or detached source cannot expose result or forward explicit question',()=>{
 for(const change of [f=>f.expire(),f=>click(f,'Next quoted step'),f=>f.show(),f=>f.ctx.localOnly.checked=true]){
  const f=stopped();change(f);assert.match(f.ask('Why did step 1 fail?'),/Open (?:fresh|a private)/);assert.deepEqual(f.sent,[]);
 }
});
test('untrusted report text is inert and nonnumeric',()=>{
 const f=create('Step 1: Show latest chart backtest.');f.adapter.readReport=()=>'<img src=x> Buy now';plan(f);run(f);
 assert.match(query(f,'What was the actual gap for step 1?'),/Result returned.*<img src=x> Buy now.*No verified numeric difference/);
 assert.equal(nodes(f.ctx.reading).some(n=>n.tag==='img'),false);
});
test('changed display evidence is labelled historical at review',()=>{
 const f=create('Step 1: '+price+'\nStep 2: Requires step 1. Check candle coverage is above 500 bars.');
 f.data.quote='Price: 105 USD';plan(f);run(f);f.data.quote='Price: 85 USD';affected(f);
 assert.match(query(f,'What happened to step 1?'),/Historical only.*invalidated/);
});

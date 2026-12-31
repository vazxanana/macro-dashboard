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
test('expired direct result question revokes the private result handler',()=>{
 const f=stopped();
 query(f,'Why did step 1 fail?');f.expire();
 assert.match(f.ask('Why did step 1 fail?'),/fresh/);
 assert.doesNotMatch(answer(f),/99 USD/);
 assert.ok(!f.ctx.reading.followup.resultView);
 assert.deepEqual(f.sent,[]);
});
test('expired unrelated navigation revokes the handler and displayed report',()=>{
 const f=stopped();
 f.expire();assert.match(f.ask('show checklist'),/fresh/);
 assert.doesNotMatch(answer(f),/99 USD/);
 assert.ok(!f.ctx.reading.followup.resultView);
});
test('page-only questions revoke the old evidence and any pending approval',()=>{
 const f=stopped();affected(f);const old=f.get('Run reviewed checks');
 f.ctx.localOnly.checked=true;
 assert.match(f.ask('Why did step 1 fail?'),/Open a private/);
 assert.doesNotMatch(answer(f),/99 USD/);
 f.ctx.localOnly.checked=false;f.data.quote='Price: 120 USD';old.onclick();
 assert.deepEqual(f.reports(),[]);
 assert.match(f.ask('Why did step 1 fail?'),/Open a private/);
 assert.deepEqual(f.sent,[]);
});
test('a changed panel discovered by review labels the prior answer historical',()=>{
 const f=stopped();query(f,'Why did step 1 fail?');
 f.data.activeChart=1;affected(f);
 assert.match(answer(f),/Restore the original/);
 assert.match(query(f,'Why did step 1 fail?'),/Historical only/);
});
test('a changed price discovered on review invalidates failed observations, not just passes',()=>{
 const f=stopped();f.data.quote='Price: 115 USD';affected(f);
 assert.match(query(f,'Did step 1 pass?'),/Historical only.*99 USD/);
 run(f);assert.doesNotMatch(query(f,'Did step 1 pass?'),/Historical only|99 USD/);
});
test('a detached result reader cannot erase a newly approved preview',()=>{
 const f=stopped(),old=f.ctx.reading.followup.resultView;
 plan(f);
 assert.match(old.answer('Did step 1 pass?'),/fresh/);
 assert.ok(f.get('Run reviewed checks'));
});
test('an unknown chart must never appear as an undefined target in a private answer',()=>{
 const f=create();f.data.ready=false;plan(f);
 assert.doesNotMatch(query(f,'Did step 1 pass?'),/undefined/);
});
test('after a valid report, corrected scope still uses the historical recorded value without fetching a report',()=>{
 const f=stopped();f.data.quote='Price: 155 USD';
 assert.match(query(f,'Did step 1 pass?'),/No live refresh.*99 USD/);
});

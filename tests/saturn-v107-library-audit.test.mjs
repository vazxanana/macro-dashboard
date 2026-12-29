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
for(const [task,reason] of [
 ['Check candles','XAU: no candles are loaded yet.'],
 ['Check candles','Candle coverage unavailable.'],
 ['Check candles','X Charts is still loading. No report was run. '],
 ['Show latest chart backtest','XAU: no matching completed chart backtest. Run the Strategy tester on this chart first.'],
 ['Show latest chart backtest','No completed backtest available.'],
 ['Show latest chart backtest','Chart backtest is unavailable.']
]){
 test('a missing prerequisite report never unlocks later reads — '+reason,()=>{
  const f=create('Step 1: '+task+'.\nStep 2: Requires step 1. List chart indicators.');
  f.adapter.readReport=()=>reason;
  plan(f);run(f);
  assert.match(answer(f),/Stopped at step 1/);
  assert.doesNotMatch(answer(f),/Result step 2|EMA, ATR|All reviewed checks/);
  assert.deepEqual(f.sent,[]);
 });
}
test('a completed intermediate cannot waive an unavailable upstream report',()=>{
 const f=create('Step 1: Check candles.\nStep 2: Requires step 1. List chart indicators.\nStep 3: Requires step 2. Show latest chart backtest.');
 f.ask('mark step 2 done');
 f.adapter.readReport=x=>{f.calls.push(['report',x]);return 'Gold: no candles are loaded yet.';};
 plan(f);run(f);
 assert.deepEqual(f.reports(),[['report','candles']]);
 assert.doesNotMatch(answer(f),/Result step 3/);
});
test('three explicit prerequisites separated by an Oxford comma run once before the dependent',()=>{
 const f=create('Step 1: Requires steps 2, 3, and 4. Show latest chart backtest.\nStep 2: Check candles.\nStep 3: List chart indicators.\nStep 4: Calculate range from high 8 and low 2.');
 plan(f);run(f);
 assert.match(answer(f),/Result step 2.*Result step 3.*Result step 4.*Result step 1/);
 assert.deepEqual(f.reports(),[['report','candles'],['report','backtest']]);
});
test('expiry on a typed navigation request clears already displayed private report values',()=>{
 const f=create('Step 1: Check candles.');
 f.adapter.readReport=()=>'PRIVATE SAMPLE 91827';
 plan(f);run(f);
 assert.match(answer(f),/PRIVATE SAMPLE/);
 f.expire();assert.match(f.ask('show step 1'),/fresh/);
 assert.doesNotMatch(answer(f),/PRIVATE SAMPLE|91827/);
});
test('a navigation callback inside the first report invalidates its result and all remaining checks',()=>{
 const f=create('Step 1: Check candles.\nStep 2: Requires step 1. Show latest chart backtest.');
 f.adapter.readReport=x=>{f.calls.push(['report',x]);click(f,'Next quoted step');return 'PRIVATE SAMPLE';};
 plan(f);run(f);
 assert.deepEqual(f.reports(),[['report','candles']]);
 assert.doesNotMatch(answer(f),/PRIVATE SAMPLE|Result step 1/);
});
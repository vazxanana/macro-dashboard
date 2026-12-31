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
// Mirrors release-v88/assets/charts-pro.js context(), msCharts.add and companionChartReport.
// Market key differs from the display label. The adapter supplies no quote or currency.
function chart(){
 const f=setup('Minimum of 2 candles.\nInterval > 15 minutes.\nPrice must be above 100 USD.');
 Object.assign(f.data,{page:'X Charts',market:'xau',capabilities:['configure market/frame','layout','chartResearchReport: candles or backtest']});
 delete f.data.ready;
 f.replay=false;f.label='Gold';
 f.panel={id:'cp1',market:()=>f.data.market,interval:()=>f.data.frame,replay:()=>f.replay,
  smartBars:()=>[{time:1767225600,close:120},{time:1767229200,close:121}]};
 f.ctx.window.msCharts={list:[f.panel]};
 f.ctx.window.CPC={labelOf:key=>key==='xau'?'Gold':'Other'};
 f.report=()=>f.label+' · 1h: 2 candles '+(f.replay?'available up to the replay cursor':'loaded in this chart')+' · 2026-01-01 00:00 UTC to 2026-01-01 01:00 UTC. This is the loaded window, not a check of feed completeness.';
 f.adapter.readReport=topic=>{f.calls.push(['report',topic]);return f.report();};
 return f;
}
for(const replay of [true,false]){
 test('registered chart preserves report mode and never invents USD from last close — '+replay,()=>{
  const f=chart();f.replay=replay;open(f);approve(f);
  assert.match(answer(f),/Met • 2. Not met • 0. Uncertain • 1/);
  assert.doesNotMatch(answer(f),/121 USD/);
  assert.deepEqual(f.reports(),[['report','candles']]);assert.deepEqual(f.sent,[]);
 });
}
test('a different market with the same interval and candle count cannot satisfy coverage',()=>{
 const f=chart();f.label='PRIVATE OTHER MARKET';open(f);approve(f);
 assert.match(answer(f),/Met • 1. Not met • 0. Uncertain • 2/);
 assert.doesNotMatch(answer(f),/PRIVATE OTHER MARKET/);
});
test('a replay scope change between preview and approval requires new consent',()=>{
 const f=chart();open(f);f.replay=true;approve(f);
 assert.deepEqual(f.reports(),[]);assert.match(answer(f),/No results shown/);
});
test('the same candle window cannot authorize a switch to replay during a report',()=>{
 const f=chart(),report=f.report;f.report=()=>{const r=report();f.replay=true;return r;};
 open(f);approve(f);assert.match(answer(f),/No results shown/);
 assert.doesNotMatch(answer(f),/Criterion met/);
});
test('a replay report cannot supply a live verdict',()=>{
 const f=chart(),report=f.report;
 f.report=()=>report().replace('loaded in this chart','available up to the replay cursor');
 open(f);approve(f);assert.match(answer(f),/Met • 1. Not met • 0. Uncertain • 2/);
});
for(const text of [' Exception applies. PRIVATE',' Not during outages. PRIVATE',' Excepting weekends. PRIVATE']){
 test('out-of-quote exception blocks consent — '+text,()=>{
  const f=setupRules();f.show([{...source('A',rule,1),excerpt:'Gold '+rule+text}]);open(f);
  assert.equal(f.get('Compare reviewed rules'),undefined);assert.deepEqual(f.calls,[]);
  assert.doesNotMatch(answer(f),/PRIVATE/);
 });
}
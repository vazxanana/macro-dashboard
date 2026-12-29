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
const options='Either EMA 20 or EMA 50.';
const sma={t:'sma',p:{n:50}};
const start=f=>click(f,'Review indicator requirements');
const all=f=>click(f,'Preview all settings'),run=f=>click(f,'Compare approved settings');
function review(q=options,ind=[ema]){
 const f=studies(q,ind);start(f);return f;
}
function read(q,ind){const f=review(q,ind);all(f);run(f);return f;}
function askOnly(f,q){
 const n=f.snaps;f.ask(q);assert.equal(f.snaps,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);assert.deepEqual(f.reports(),[]);return answer(f);
}
test('explicit alternatives preserve original wording and do not imply simultaneous requirements',()=>{
 const f=review();assert.match(answer(f),/Explicit alternatives.*Either EMA 20 or EMA 50/);assert.equal(f.snaps,0);
 assert.match(askOnly(f,'Compare these alternatives with my chart'),/Read-only settings preview.*xau • 1h • panel 1.*requirements 1, 2/);
 assert.equal(f.get('Preview adding EMA 50'),undefined);
});
test('one matching alternative cites positions and never chooses the other or marks completion',()=>{
 const f=read(options,[sma,ema]);assert.match(answer(f),/Matching requirements • 1.*No other rule.*Matching study positions • 2.*Not matched.*matching options 1. No option selected/);
 assert.equal(f.snaps,1);assert.deepEqual(f.edits,[]);assert.equal(f.get('Preview showing EMA 50'),undefined);
});
test('both alternatives may be configured without turning OR into AND',()=>{
 const f=read(options,[ema,{...ema,p:{n:50}}]);assert.match(answer(f),/matching options 1, 2.*No option selected automatically/);
 assert.match(askOnly(f,'Focus on requirement 2'),/Focus • requirement 2.*changes no other result/);
});
test('focused reading scopes consent and leaves the unobserved option unknown',()=>{
 const f=review();askOnly(f,'Focus on requirement 2');click(f,'Preview focused settings');assert.match(answer(f),/requirements 2\./);run(f);
 assert.match(answer(f),/Approved requirements • 2.*Not checked in this reading • 1.*incomplete evidence/);
 assert.match(askOnly(f,'Previous requirement'),/Requirement 1.*Outside this approved comparison/);
});
test('new narrow reading replaces earlier full evidence rather than merging observations',()=>{
 const f=read();askOnly(f,'Compare requirement 2 against my panel');run(f);
 assert.match(askOnly(f,'What was checked?'),/Approved requirements • 2.*Not checked in this reading • 1.*Matching requirements • none/);
 assert.equal(f.snaps,2);
});
test('navigation uses recorded evidence and stops at the edge of an explicit alternative group',()=>{
 const f=read(options+'\nRSI 14.');f.state.ind=[];
 assert.match(askOnly(f,'Next alternative'),/Focus • requirement 2/);
 assert.match(askOnly(f,'Next alternative'),/End of this alternative group/);
 assert.match(askOnly(f,'Previous alternative'),/Matching study positions • 1/);
 assert.match(askOnly(f,'Show its evidence'),/Guide.pdf • characters 22–27EMA 20/);
});
test('a named pair checks only its numbered rows, independent of hypothetical preference',()=>{
 const f=review('EMA 20.\nEMA 50.\nRSI 14.');askOnly(f,'Compare requirements 1 and 2');askOnly(f,'Keep requirement 2');click(f,'Preview pair settings');run(f);
 assert.match(answer(f),/Approved requirements • 1, 2.*Not checked in this reading • 3.*Matching requirements • 1/);
 click(f,'Return to source review');assert.match(answer(f),/Your comparison keeps 2/);
});
test('explicit study slot cannot be satisfied by a different position',()=>{
 const f=read('Study 1: EMA 20.\nStudy 2: EMA 20.',[sma,ema]);
 assert.match(answer(f),/Matching requirements • 2.*Position 1 does not contain EMA.*Matching study positions • 2/);
});
test('one-copy limit considers hidden studies separately from individual matches',()=>{
 const f=read('Only one EMA.\nEMA 20.\nEMA 50.',[ema,{...ema,p:{n:50},off:true}]);
 assert.match(answer(f),/Matching requirements • 1.*switched off.*2 configured copies including hidden.*limit exceeded/);
});
test('mismatched source and disabled line yield neither option without editing settings',()=>{
 const f=read('Either EMA 20 on high or SMA 50.',[ema,{...sma,on:[false]}]);
 assert.match(answer(f),/source close.*line disabled.*neither option matched/);assert.deepEqual(f.edits,[]);
});
test('missing settings or unknown period remain inconclusive instead of claiming neither option',()=>{
 const f=review();delete f.adapter.pet.snap;all(f);run(f);
 assert.match(answer(f),/Uncertain.*visibility unavailable.*incomplete evidence/);
 const g=read(options,[{t:'ema',p:{}}]);assert.match(answer(g),/period unknown.*incomplete evidence/);
});
test('exclusions and unrelated actions are withheld from completion',()=>{
 const f=read('EMA 20.\nHide EMA 50.\nDelete drawings.');
 assert.match(answer(f),/No compliance inferred.*1 unsupported lines/);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
});
test('cancel or change of focus disarms previously rendered comparison consent',()=>{
 for(const change of [f=>click(f,'Cancel settings comparison'),f=>click(f,'Focus on requirement 2'),f=>f.show()]){
  const f=review();all(f);const old=f.get('Compare approved settings');change(f);old.onclick();assert.equal(f.snaps,0);
 }
});
test('expired, changed registered panel, and replay switches cannot read reviewed settings',()=>{
 for(const change of [f=>f.ctx.Date.now=()=>61000,f=>f.panel.replay=()=>true,f=>f.ctx.window.msCharts.list=[{...f.panel}]]){
  const f=review();all(f);change(f);run(f);assert.equal(f.snaps,0);assert.match(answer(f),/No new evidence/);
 }
});
test('panel replacement during a read discards the new result and preserves earlier evidence',()=>{
 const f=read();const snap=f.adapter.pet.snap;f.adapter.pet.snap=()=>{const r=snap();f.ctx.window.msCharts.list=[{...f.panel}];return r;};
 all(f);run(f);assert.match(answer(f),/No new evidence/);assert.match(askOnly(f,'Show approved evidence'),/Matching requirements • 1/);
});
test('unresolved conditions and unselected chart questions cannot produce settings reads',()=>{
 const f=studies(options);assert.match(f.ask('Compare all requirements with my chart'),/Locate passage/);assert.deepEqual(f.sent,[]);
 const g=review(options+'\nUnless replaying.');assert.match(askOnly(g,'Compare all requirements with my chart'),/No comparison/);
 assert.equal(g.get('Compare approved settings'),undefined);
});
test('typed request for one selected source binds the exact file and excludes unrelated rows',()=>{
 const f=studies(options);f.show([source('First',options,1),source('Second','RSI 14.',200)]);
 nodes(f.ctx.reading).filter(n=>n.textContent==='Locate passage')[1].onclick();askOnly(f,'Compare all requirements with my chart');run(f);
 assert.match(answer(f),/Second • characters 205–211RSI 14/);assert.doesNotMatch(answer(f),/First|EMA 20/);assert.equal(f.snaps,1);
});
test('missing evidence breakdown distinguishes explicit misses, unknowns and unapproved rows',()=>{
 const f=review('EMA 50.\nEMA 20.\nRSI 14.',[{...ema,off:true},{t:'ema',p:{n:20},src:'bad',htf:'h4'}]);
 askOnly(f,'Compare requirements 1 and 2');click(f,'Preview pair settings');run(f);
 assert.match(askOnly(f,'Which requirements are missing?'),/Not matched • 1.*Uncertain • 2.*Outside approval • 3/);
});
test('next unresolved navigates recorded gaps without re-reading or including successful rows',()=>{
 const f=read('EMA 20.\nEMA 50.\nSMA 50.');
 assert.match(askOnly(f,'Next unresolved requirement'),/Focus • requirement 2/);click(f,'Next unresolved requirement');
 assert.match(answer(f),/Focus • requirement 3/);assert.equal(f.snaps,1);
 assert.match(askOnly(f,'Which of these options match my chart?'),/Matching requirements • 1/);
});

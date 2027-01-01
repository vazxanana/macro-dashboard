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
function again(f){
 assert.match(askOnly(f,'Recheck approved settings'),/Read-only settings preview.*same|Read-only settings preview.*exact scope/s);
 run(f);
 return answer(f);
}
test('an unmatched alternative does not redirect attention from a real gap',()=>{
 const f=read(options+'\nSMA 50.');
 assert.match(askOnly(f,'Show requirement coverage'),/1 of 2 groups.*1 or 2.*covered at positions 1.*Group 2.*no match/s);
 assert.match(askOnly(f,'Which requirements are missing?'),/Not matched • 3/);
 assert.match(askOnly(f,'Next unresolved requirement'),/Focus • requirement 3/);
 assert.match(askOnly(f,'Explain group 1'),/Guide.pdf.*Either EMA 20 or EMA 50.*Requirement 2.*Not matched/s);
});
test('smallest evidence sets can share a study without requiring its removal',()=>{
 const f=read('EMA.\nEMA 20.\nSMA 50.',[ema,ema,sma]);
 assert.match(askOnly(f,'Show shared study positions'),/Position 1 matches requirements 1, 2.*Position 2 matches requirements 1, 2/s);
 assert.match(askOnly(f,'Show minimum study sets'),/Essential across all covers • 3.*Minimum positions • 2.*Set 1 • positions 1, 3.*Set 2 • positions 2, 3/s);
 assert.match(askOnly(f,'What did position 3 match?'),/supports groups 3/);
 assert.match(askOnly(f,'What if position 1 were unavailable?'),/only confirmed match • none.*Still covered elsewhere • 1, 2/);
 assert.match(askOnly(f,'What if study position 3 were unavailable?'),/only confirmed match • 3/);
});
test('limit violations and partial approvals remain visible beside group matches',()=>{
 const f=review('Only one EMA.\nEMA 20.\nSMA 50.',[ema,ema,sma]);
 askOnly(f,'Compare requirement 1 with the chart');run(f);
 assert.match(askOnly(f,'Show uncovered groups'),/limit exceeded.*Group 2.*outside approval/s);
 assert.match(askOnly(f,'Show copy limit evidence'),/Only one EMA.*configured copies/s);
 assert.match(askOnly(f,'What does position 3 cover?'),/no confirmed match/);
 assert.match(askOnly(f,'Explain group 9'),/Choose a group/);
});
test('unknown settings, refreshed scope and erased evidence never produce a false cover',()=>{
 const f=read('EMA 20.',[{...ema,htf:'h4'}]);
 assert.match(askOnly(f,'Show requirement coverage'),/0 of 1 groups.*uncertain/s);
 f.state.ind=[ema];again(f);
 assert.match(askOnly(f,'Show essential study positions'),/Essential across all covers • 1/);
 askOnly(f,'Forget the settings comparison');
 assert.match(askOnly(f,'Show requirement coverage'),/Preview a settings comparison first/);
});
test('group comparison distinguishes evidence movement from loss of a valid alternative',()=>{
 const f=read(options,[ema]);
 f.state.ind=[sma,{t:'ema',p:{n:50}}];again(f);
 assert.match(askOnly(f,'Compare group coverage'),/covered at positions 1 → covered at positions 2.*Still covered/);
 f.state.ind=[sma];again(f);
 assert.match(askOnly(f,'Compare group coverage'),/covered at positions 2 → no match/);
});
test('explain when one study change would displace the only evidence for another rule',()=>{
 const f=read('EMA 20.\nEMA 50 on open.');
 assert.match(askOnly(f,'Show setting gaps'),/Requirement 2.*period 20 → 50.*source close → open.*Newly covered groups • 2.*only confirmed match • 1/s);
 assert.match(askOnly(f,'What if position 1 matched requirement 2?'),/only confirmed match • 1.*EMA 20/s);
 assert.match(askOnly(f,'Show non-disruptive options'),/No matching gaps/);
 assert.match(askOnly(f,'Show setting tradeoffs'),/Position 1/);
 assert.match(askOnly(f,'Show source gaps'),/source close → open/);
 assert.match(askOnly(f,'Show period gaps'),/period 20 → 50/);
 assert.match(askOnly(f,'Show visibility gaps'),/No matching gaps/);
});
test('keep backup positions distinct and recalculate after a second approved reading',()=>{
 const f=read('EMA 20.\nEMA 50.',[ema,ema]);
 assert.match(askOnly(f,'Show non-disruptive options'),/Position 1.*Another position still covers groups 1.*Position 2/s);
 f.state.ind=[ema];
 assert.match(askOnly(f,'Show fixes for requirement 2'),/Position 2/);
 again(f);
 assert.match(askOnly(f,'Show setting tradeoffs'),/only confirmed match • 1/);
 assert.doesNotMatch(askOnly(f,'Explain options for group 2'),/Position 2/);
 askOnly(f,'Forget the settings comparison');
 assert.match(askOnly(f,'Show setting gaps'),/Preview a settings comparison first/);
});
test('keep display assumptions separate from unknown timeframe and unavailable positions',()=>{
 const f=read('EMA 20.',[{...ema,off:true},{...ema,htf:'h4'},sma]);
 assert.match(askOnly(f,'Show visibility gaps'),/switched off → visible on this interval/);
 assert.match(askOnly(f,'Show unverified settings'),/Position 2.*Verify separate timeframe/s);
 assert.match(askOnly(f,'What if position 3 matched requirement 1?'),/No eligible copy/);
 assert.match(askOnly(f,'How could I match this requirement?'),/Position 1.*Position 2/s);
 assert.match(askOnly(f,'Show fixes for group 9'),/Choose a listed group/);
});
test('respect fixed slots and partial scope with no implied approval',()=>{
 const f=review('Slot 2: EMA 50.\nSMA 50.',[ema,ema,sma]);
 askOnly(f,'Compare requirement 1 with the chart');run(f);
 assert.match(askOnly(f,'Show period gaps'),/Partial approval.*Position 2/s);
 assert.doesNotMatch(askOnly(f,'Show period gaps'),/Position 1/);
 assert.match(askOnly(f,'Show options for requirement 2'),/Outside approval/);
 assert.match(askOnly(f,'Show non-disruptive options'),/can’t rule out disruption/);
});
test('a satisfied alternative prevents an unnecessary gap while a separate restriction survives',()=>{
 const f=read('Only one EMA.\nEither EMA 20 or EMA 50.\nEMA 30.',[ema,ema]);
 const report=askOnly(f,'Show setting gaps');
 assert.doesNotMatch(report,/Requirement 2 •/);
 assert.match(report,/Requirement 3.*limit exceeded/s);
 assert.match(askOnly(f,'Show non-disruptive options'),/copy limits first/);
});

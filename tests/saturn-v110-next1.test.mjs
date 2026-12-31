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
const off=()=>({t:'ema',p:{n:20},off:true});
function correction(ind=[off()],line='EMA 20 on close must be visible.'){
 const f=studies(line,ind);f.toggles=[];
 f.ctx.window.CPC.cleanInd=rows=>JSON.parse(JSON.stringify(rows));
 f.ctx.window.msChartItems={
  list:()=>f.state.ind.map((x,i)=>({i,name:x.t,off:!!x.off})),
  act:(panel,what,i)=>{
   f.toggles.push([panel,what,i]);const x=f.state.ind[i];if(x.off)delete x.off;else x.off=true;
  }
 };
 return f;
}
const previewEye=f=>click(f,'Preview showing EMA 20'),confirmEye=f=>click(f,'Confirm showing EMA 20');
test('review names one matched position with exact before and after and cited instruction',()=>{
 const f=correction([{t:'ema',p:{n:50}},off()]);check(f);previewEye(f);
 assert.match(answer(f),/Rule 1 • Guide.pdf • character 15.*panel 1 • study 2 • EMA 20 on close.*EMA 20 on close must be visible.*switched off → enabled/);
 assert.deepEqual(f.toggles,[]);assert.deepEqual(f.edits,[]);assert.deepEqual(f.sent,[]);
});
test('confirmation uses only the registered panel eye control once, preserving sibling studies and style',()=>{
 const f=correction([{t:'ema',p:{n:50},off:true},{...off(),c:['#112233']},{t:'rsi',p:{n:14}}]);check(f);previewEye(f);
 const old=f.get('Confirm showing EMA 20');old.onclick();old.onclick();
 assert.deepEqual(f.toggles,[[f.panel,'eye',1]]);assert.deepEqual(f.state.ind,[{t:'ema',p:{n:50},off:true},{...ema,c:['#112233']},{t:'rsi',p:{n:14}}]);
 assert.match(answer(f),/enabled at position 2.*verified unchanged/);assert.deepEqual(f.edits,[]);
});
test('confirmation targets the source-matched copy among same-period duplicates',()=>{
 const f=correction([{...off(),src:'open'},off()]);check(f);previewEye(f);confirmEye(f);
 assert.deepEqual(f.toggles,[[f.panel,'eye',1]]);assert.equal(f.state.ind[0].off,true);
});
test('indistinguishable copies require manual identification',()=>{
 const f=correction([off(),off()]);assert.match(check(f),/Several possible EMA instances at positions 1, 2/);assert.equal(f.get('Preview showing EMA 20'),undefined);
});
test('cancel, superseding preview and navigating away revoke the prior control',()=>{
 for(const change of [f=>click(f,'Cancel visibility change'),f=>f.ask('Preview a new reading'),f=>f.show(),f=>f.ctx.localOnly.checked=true]){
  const f=correction();check(f);previewEye(f);const old=f.get('Confirm showing EMA 20');change(f);old.onclick();assert.deepEqual(f.toggles,[]);
 }
});
test('expired visibility consent cannot flip a switch',()=>{
 const f=correction();check(f);previewEye(f);f.ctx.Date.now=()=>61000;confirmEye(f);assert.deepEqual(f.toggles,[]);assert.match(answer(f),/Approval expired/);
});
test('panel and driver replacements and replay invalidate visibility consent',()=>{
 for(const change of [f=>f.ctx.window.msCharts.list=[{...f.panel}],f=>f.ctx.window.msChartItems.act=()=>assert.fail(),f=>f.panel.replay=()=>true,f=>f.adapter.pet={...f.adapter.pet}]){
  const f=correction();check(f);previewEye(f);change(f);confirmEye(f);assert.deepEqual(f.toggles,[]);assert.match(answer(f),/No visibility change requested/);
 }
});
test('concurrent target or sibling changes, including style, block the edit',()=>{
 for(const change of [f=>delete f.state.ind[0].off,f=>f.state.ind[1].c=['#aabbcc'],f=>f.state.ind[1].p.n=17,f=>f.state.ind.reverse()]){
  const f=correction([off(),{t:'ema',p:{n:14}}]);check(f);previewEye(f);change(f);confirmEye(f);assert.deepEqual(f.toggles,[]);
 }
});
test('driver list missing or out of sync cannot authorize a blind toggle',()=>{
 for(const list of [[],[{i:1,off:true}],[{i:0,off:false}]]){
  const f=correction();check(f);f.ctx.window.msChartItems.list=()=>list;previewEye(f);assert.equal(f.get('Confirm showing EMA 20'),undefined);assert.deepEqual(f.toggles,[]);
 }
});
test('normalization that would affect another study is rejected before preview',()=>{
 const f=correction([off(),{t:'rsi',p:{n:14}}]);f.ctx.window.CPC.cleanInd=rows=>rows.slice(0,1);check(f);
 assert.equal(f.get('Preview showing EMA 20'),undefined);assert.match(answer(f),/No automatic edit/);
});
test('other visibility restrictions, replay and shared layouts get manual guidance',()=>{
 for(const change of [f=>f.state.ind[0].hv=['h'],f=>f.state.ind[0].on=[false],f=>f.state.ind[0].htf='h4',f=>f.panel.replay=()=>true,f=>f.state.n=f.data.layout=2]){
  const f=correction();change(f);check(f);assert.equal(f.get('Preview showing EMA 20'),undefined);assert.match(answer(f),/No automatic edit/);
 }
});
test('length mismatch provides exact manual Inputs walkthrough and a separately approved recheck',()=>{
 const f=correction([{t:'ema',p:{n:50}}]);assert.match(check(f),/Inputs → Length • 50 → 20/);assert.equal(f.get('Preview showing EMA 20'),undefined);
 f.state.ind[0].p.n=20;click(f,'Review indicator recheck');assert.equal(f.snaps,1);click(f,'Approve new reading');assert.match(answer(f),/not met → met/);assert.deepEqual(f.toggles,[]);assert.deepEqual(f.edits,[]);
});
test('manual guidance distinguishes source, Style and Visibility tabs',()=>{
 for(const [patch,why] of [[{src:'open'},/Source • open → close/],[{on:[false]},/Style → enable/],[{hv:['h']},/Visibility → include the current interval 1h/]]){
  const f=correction([{...ema,...patch}]);assert.match(check(f),why);
 }
});
test('different mismatched families require a single chosen rule',()=>{
 const f=correction([off(),{t:'rsi',p:{n:10}}],'EMA 20.\nRSI 14.');assert.match(check(f),/Multiple settings need review/);assert.equal(f.get('Preview showing EMA 20'),undefined);
});
test('post-edit checks reject a silent no-op, collateral changes or lost identity and never repeat',()=>{
 for(const change of [f=>{},f=>{delete f.state.ind[0].off;f.state.ind[1].p.n=13;},f=>{delete f.state.ind[0].off;f.ctx.window.msCharts.list=[{...f.panel}];},f=>{throw Error('private');}]){
  const f=correction([off(),{t:'rsi',p:{n:14}}]);let n=0;f.ctx.window.msChartItems.act=()=>{n++;change(f);};check(f);previewEye(f);const old=f.get('Confirm showing EMA 20');old.onclick();old.onclick();
  assert.equal(n,1);assert.match(answer(f),/Visibility change unverified/);assert.doesNotMatch(answer(f),/private|verified unchanged/);
 }
});
test('verified eye correction does not rewrite prior evidence and can be independently rechecked',()=>{
 const f=correction();check(f);previewEye(f);confirmEye(f);assert.match(answer(f),/Setting not met.*prior comparison is historical/);
 click(f,'Review indicator recheck');click(f,'Approve new reading');assert.match(answer(f),/not met → met/);assert.equal(f.toggles.length,1);
});

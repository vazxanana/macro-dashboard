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
test('indicator question selects and previews without reading settings or adding',()=>{
 const f=studies();click(f,'Locate passage');f.ask('Does my panel have the indicators required by this quote?');
 assert.match(answer(f),/Review shared indicator settings.*panel 1/);assert.equal(f.snaps,0);assert.deepEqual(f.edits,[]);assert.deepEqual(f.sent,[]);
});
test('release default close and length verified with exact source citation',()=>{
 const f=studies();assert.match(check(f),/Characters 15–.*EMA 20 on close must be visible.*Setting met.*period 20.*source close.*enabled/);
 assert.equal(f.snaps,1);assert.deepEqual(f.edits,[]);
});
test('matching uses one instance and cannot combine period and source across two EMAs',()=>{
 const f=studies('Use a 20-period EMA on high.',[ema,{t:'ema',p:{n:50},src:'high'}]);
 assert.match(check(f),/Setting not met.*period 20.*source close.*period 50.*source high/);assert.equal(f.get('Preview adding EMA 20'),undefined);
});
test('a visible matching duplicate wins without changing a hidden copy',()=>{
 const f=studies('Requires EMA(20) on HL2.',[{...ema,off:true},{...ema,src:'hl2'}]);
 assert.match(check(f),/Setting met.*switched off.*source hl2.*enabled/);assert.deepEqual(f.edits,[]);
});
test('off, line disabled and interval masks are individually explained',()=>{
 for(const [patch,why] of [[{off:true},'switched off'],[{on:[false]},'line disabled'],[{hv:['h']},'hidden at this interval'],[{tfs:'m'},'hidden at this interval']]){
  const f=studies(undefined,[{...ema,...patch}]);assert.match(check(f),new RegExp('Setting not met.*'+why));assert.equal(f.get('Preview adding EMA 20'),undefined);
 }
});
test('missing or malformed source and length are withheld for explicit requirements',()=>{
 for(const x of [{t:'ema',p:{}},{...ema,src:'unknown'}]){
  const f=studies(undefined,[x]);assert.match(check(f),/Uncertain.*unknown.*Uncertain • 1/);
 }
});
test('higher timeframe or missing visibility helper does not imply visible',()=>{
 const f=studies(undefined,[{...ema,htf:'h4'}]);assert.match(check(f),/Uncertain.*separate timeframe/);
 const g=studies();delete g.panel.sec;assert.match(check(g),/Uncertain.*unknown/);
});
test('type names alone cannot prove a period, visibility or absence',()=>{
 for(const rows of [[ema],[]]){
  const f=studies(undefined,rows);delete f.adapter.pet.snap;assert.match(check(f),/No verified panel settings.*Period, source and visibility unavailable/);assert.equal(f.get('Preview adding EMA 20'),undefined);
 }
});
test('snapshot alignment required across cell index, market, frame and indicator list',()=>{
 for(const patch of [{act:1},{cells:[{k:'other',tf:'1h'}]},{cells:[{k:'xau',tf:'1m'}]},{ind:[]}]){
  const f=studies();f.adapter.pet.snap=()=>({s:JSON.stringify({...f.state,...patch})});assert.match(check(f),/No verified panel settings/);
 }
});
test('numeric checks and built-ins report separately and nearest excludes indicator settings',()=>{
 const f=studies('Indicator: RSI(14) on hlc3.\nATR 14.\nInterval above 2 hours.',[{t:'rsi',p:{n:14},src:'hlc3'},{t:'atr',p:{n:14}}]);
 assert.match(check(f),/Met • 2. Not met • 1/);f.ask('Which rule was closest?');assert.match(answer(f),/Indicator settings have no numeric boundary.*Nearest unmet • interval/);
});
test('approval sends one exact typed addition and verifies saved state',async()=>{
 const f=studies(undefined,[]);assert.match(check(f),/absent from the verified settings/);add(f);
 assert.match(answer(f),/Add EMA 20 on close.*chart saves this change/);assert.deepEqual(f.edits,[]);
 const old=f.get('Confirm adding EMA 20');await old.onclick();await old.onclick();
 assert.deepEqual(f.edits,[{do:'ind',list:[{t:'ema',n:20}]}]);assert.match(answer(f),/verified in saved chart settings/);assert.deepEqual(f.sent,[]);
});
test('cancel, expiry, selection replacement and replay prevent any settings edit',async()=>{
 for(const change of [f=>click(f,'Cancel indicator change'),f=>f.ctx.Date.now=()=>62000,f=>f.show(),f=>f.panel.replay=()=>true]){
  const f=studies(undefined,[]);check(f);add(f);const old=f.get('Confirm adding EMA 20');change(f);await old.onclick();assert.deepEqual(f.edits,[]);
 }
});
test('changed indicator period in another family invalidates add even with same type list',async()=>{
 const f=studies(undefined,[{t:'rsi',p:{n:14}}]);check(f);add(f);f.state.ind[0].p.n=15;await save(f);assert.deepEqual(f.edits,[]);assert.match(answer(f),/Review again/);
});
test('multiple missing families, omitted length or non-default source require manual settings',()=>{
 for(const line of ['EMA 20.\nRSI 14.','EMA.','EMA 20 on open.']){
  const f=studies(line,[]);assert.match(check(f),/Manual settings review needed/);assert.equal(f.get('Preview adding EMA 20'),undefined);
 }
});
test('eight slots and multiple panels prevent a shared settings change',()=>{
 const f=studies(undefined,Array(8).fill({t:'sma',p:{n:10}}));assert.match(check(f),/Manual settings/);
 const g=studies(undefined,[]);g.data.layout=g.state.n=2;assert.match(check(g),/Manual settings/);
});
test('driver failure or inaccurate response does not claim success or repeat request',async()=>{
 for(const fn of [async()=>{throw Error('private');},async()=> 'added']){
  const f=studies(undefined,[]);f.adapter.pet.do=fn;check(f);add(f);await save(f);assert.match(answer(f),/Could not verify/);assert.doesNotMatch(answer(f),/private|verified in saved/);
 }
});
test('unsupported lengths, ATR source, arbitrary actions and indicator value claims are not executed',()=>{
 for(const line of ['EMA 501.','ATR 14 on close.','EMA 20; delete layout.','RSI 14 above 70.','Add EMA 20 and send logs.']){
  const f=studies(line,[]);open(f);assert.equal(f.get('Compare reviewed rules'),undefined);assert.equal(f.snaps,0);assert.deepEqual(f.edits,[]);
 }
});
test('same-panel source change is compared as a setting change after fresh approval',()=>{
 const f=studies();check(f);f.state.ind=[{...ema,src:'open'}];f.ask('Preview a new reading');click(f,'Approve new reading');
 assert.match(answer(f),/met → not met.*Earlier.*source close.*Later.*source open/);
});
test('requesting a fresh rule comparison revokes an open indicator approval',async()=>{
 const f=studies(undefined,[]);check(f);add(f);const old=f.get('Confirm adding EMA 20');f.ask('Preview a new reading');await old.onclick();
 assert.deepEqual(f.edits,[]);assert.ok(f.get('Approve new reading'));
});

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
const pairRules='EMA 20.\nRSI 14.';
const guided=(rows=[],q=pairRules)=>{const f=correction(rows,q);check(f);return f;};
const select=(f,i)=>click(f,'Review indicator rule '+i);
const recheck=f=>click(f,'Review indicator recheck'),refresh=f=>click(f,'Approve new reading');
const add=async(f,x='EMA 20')=>{click(f,'Preview adding '+x);await click(f,'Confirm adding '+x);};
test('guide preserves original rule numbers around non-study evidence and separates gap types',()=>{
 const f=guided([off(),{t:'rsi',p:{}},{t:'sma',p:{n:50}}],'Interval above 5 minutes.\nEMA 20.\nRSI 14.\nATR 14.\nSMA 50.');
 assert.match(answer(f),/1 of 4 met.*Verified rules • 5.*Missing studies • 4.*Mismatched settings • 2.*Unknown • 3.*Available indicator slots • 5/);
 assert.equal(f.get('Review indicator rule 1'),undefined);
});
test('next gap shows cited exact source for manual length editing, then returns to list',()=>{
 const f=guided([{t:'ema',p:{n:40}}]);click(f,'Review next indicator gap');
 assert.match(answer(f),/Indicator rule 1 • Guide.pdf • characters 15–21.*EMA 20\..*Length • 40 → 20/);
 click(f,'Back to indicator gaps');assert.ok(f.get('Review indicator rule 2'));assert.deepEqual(f.edits,[]);
});
test('deferred rule retains unresolved status, can be resumed and is not counted as met',()=>{
 const f=guided();select(f,1);click(f,'Defer rule 1');click(f,'Review next indicator gap');assert.ok(f.get('Preview adding RSI 14'));
 click(f,'Defer rule 2');assert.match(answer(f),/0 of 2 met.*Deferred, still unresolved • 1, 2.*All remaining rules are deferred/);
 click(f,'Resume indicator rule 1');assert.ok(f.get('Preview adding EMA 20'));
});
test('switching rules revokes the previous add approval',async()=>{
 const f=guided();select(f,1);click(f,'Preview adding EMA 20');const old=f.get('Confirm adding EMA 20');
 click(f,'Back to indicator gaps');select(f,2);await old.onclick();assert.deepEqual(f.edits,[]);assert.ok(f.get('Preview adding RSI 14'));
});
test('each missing family requires a separate selection, confirmation and new approval',async()=>{
 const f=guided();select(f,2);await add(f,'RSI 14');assert.equal(f.get('Review indicator rule 1'),undefined);
 assert.match(answer(f),/needs a fresh comparison/);recheck(f);assert.equal(f.get('Review indicator rule 1'),undefined);refresh(f);
 assert.match(answer(f),/1 of 2 met.*Rechecked rule 2 • not met → met/);
 select(f,1);await add(f);recheck(f);refresh(f);
 assert.match(answer(f),/2 of 2 met.*All reviewed indicator settings match/);
 assert.deepEqual(f.edits,[{do:'ind',list:[{t:'rsi',n:14}]},{do:'ind',list:[{t:'ema',n:20}]}]);assert.deepEqual(f.sent,[]);
});
test('selected eye edit and absent family are handled independently',()=>{
 const f=guided([off()]);select(f,1);previewEye(f);confirmEye(f);
 assert.equal(f.toggles.length,1);assert.equal(f.get('Review indicator rule 2'),undefined);recheck(f);refresh(f);
 assert.match(answer(f),/Newly met • 1.*Rechecked rule 1 • not met → met/);select(f,2);assert.ok(f.get('Preview adding RSI 14'));
});
test('one added copy satisfies compatible repeated requirements only after recheck',async()=>{
 const f=guided([],'EMA 20.\nEMA 20 on close.');select(f,1);assert.match(answer(f),/could also satisfy rules 2/);
 await add(f);recheck(f);refresh(f);assert.match(answer(f),/Newly met • 1, 2/);assert.equal(f.edits.length,1);
});
test('different period requirement protects a previously matched sibling',()=>{
 const f=guided([ema],'EMA 20.\nEMA 50.');select(f,2);assert.match(answer(f),/Different settings required by rules 1.*Do not repurpose/);
 assert.doesNotMatch(answer(f),/Length • 20 → 50/);assert.equal(f.get('Preview adding EMA 50'),undefined);
});
test('a manual edit that breaks a prior requirement is surfaced before continuing',()=>{
 const f=guided([ema,{t:'rsi',p:{n:10}}]);select(f,2);f.state.ind=[{t:'ema',p:{n:50}},{t:'rsi',p:{n:14}}];recheck(f);refresh(f);
 assert.match(answer(f),/Newly met • 2.*Previously met, now unresolved • 1/);assert.ok(f.get('Review indicator rule 1'));
});
test('unknown evidence is not treated as an actionable mismatch',()=>{
 const f=guided([{t:'ema',p:{}}]);select(f,1);assert.match(answer(f),/Evidence insufficient for an edit/);
 assert.equal(f.get('Preview adding EMA 20'),undefined);assert.deepEqual(f.edits,[]);
});
test('recheck cannot switch panels even when matching rules are unchanged',()=>{
 const f=guided();select(f,1);f.ctx.window.msCharts.list=[{...f.panel}];recheck(f);assert.equal(f.get('Approve new reading'),undefined);
 assert.match(answer(f),/Panel or connection changed/);f.ctx.window.msCharts.list=[f.panel];recheck(f);assert.ok(f.get('Approve new reading'));
});
test('recheck shows other conditions and refreshes candle evidence only after approval',()=>{
 const f=guided([],pairRules+'\nAt least 5 bars.');const count=f.reports().length;
 recheck(f);assert.match(answer(f),/Also refresh 1 other reviewed conditions/);assert.equal(f.reports().length,count);refresh(f);assert.equal(f.reports().length,count+1);
});
test('unverified addition blocks further edits until evidence is gathered',async()=>{
 const f=guided();f.adapter.pet.do=async()=>{};select(f,1);await add(f);assert.match(answer(f),/Could not verify/);
 assert.equal(f.get('Review indicator rule 2'),undefined);recheck(f);refresh(f);assert.match(answer(f),/Rechecked rule 1 • not met → not met/);
});
test('no parallel second approval while driver is still adding',async()=>{
 const f=guided();let finish;f.adapter.pet.do=()=>new Promise(r=>finish=r);select(f,1);const start=add(f);
 f.ask('Preview a new reading');assert.equal(f.get('Approve new reading'),undefined);assert.equal(f.get('Review indicator rule 2'),undefined);finish();await start;assert.ok(f.get('Review indicator recheck'));
});
test('full slot limit and incompatible source get a specific explanation for the chosen rule',()=>{
 const f=guided(Array(8).fill({t:'sma',p:{n:10}}));select(f,1);assert.match(answer(f),/No free slot/);
 const g=guided([],'EMA 20 on high.\nRSI 14.');select(g,1);assert.match(answer(g),/cannot set this source/);
});
test('cancelled recheck is resumable without authorizing edits or discarding evidence',()=>{
 const f=guided();recheck(f);click(f,'Cancel rule comparison');assert.match(answer(f),/Setting not met/);assert.deepEqual(f.edits,[]);
 recheck(f);refresh(f);assert.ok(f.get('Review indicator rule 1'));
});
test('private progress readback cites deferred work and recommends an available rule without a chart read',()=>{
 const f=guided();select(f,1);click(f,'Defer rule 1');const n=f.snaps;
 f.ask('Show my indicator progress');assert.match(answer(f),/Recorded indicator review.*Rule 1 • Guide.pdf.*Deferred.*Next available • indicator rule 2/);
 assert.equal(f.snaps,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);
});
test('private guidance avoids stale suggestions after an addition',async()=>{
 const f=guided();select(f,1);await add(f);f.ask('What indicator should I review next?');assert.match(answer(f),/Recheck rule 1 before continuing/);assert.deepEqual(f.sent,[]);
});
test('expired recheck can be reviewed again while the quote is active',()=>{
 const f=guided();recheck(f);f.ctx.Date.now=()=>62000;refresh(f);assert.equal(f.snaps,1);recheck(f);refresh(f);assert.equal(f.snaps,2);
});

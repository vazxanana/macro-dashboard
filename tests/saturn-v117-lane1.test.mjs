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
 let now=Date.UTC(2026,0,2);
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
// Mirrors release-v88 cp-core's SMA-seeded EMA and Wilder RSI using closed prices.
function series(v,n,k){
 const a=Array(v.length).fill(null);if(v.length<n)return a;
 a[n-1]=v.slice(0,n).reduce((x,y)=>x+y,0)/n;
 for(let i=n;i<v.length;i++)a[i]=k?v[i]*k+a[i-1]*(1-k):(a[i-1]*(n-1)+v[i])/n;
 return a;
}
const q='Close above EMA 3.\nRSI(2) at least 75.';
function chart(line=q,prices=[10,12,10,14,99999]){
 const f=studies(line,[]);f.now=Date.UTC(2026,0,2);f.ctx.Date=class extends Date{static now(){return f.now;}};
 f.bars=prices.map((close,i)=>({time:1767225600+i*3600,close}));f.reads=0;f.math=[];
 f.panel.smartBars=()=>{f.reads++;return f.bars;};f.replay=false;f.panel.replay=()=>f.replay;
 Object.assign(f.ctx.window.CPC,{
  ema:(v,n)=>{f.math.push(['ema',n,...v]);return series(v,n,2/(n+1));},
  rsi:(v,n)=>{
   const prices=v.map(b=>b.close),delta=prices.slice(1).map((p,i)=>p-prices[i]);f.math.push(['rsi',n,...prices]);
   const u=series(delta.map(x=>Math.max(x,0)),n),d=series(delta.map(x=>Math.max(-x,0)),n);
   return [null,...u.map((v,i)=>v===null?null:d[i]===0?100:100-100/(1+v/d[i]))];
  }
 });return f;
}
const comparison='Compare chart rules in citations 1, 2 and 3';
function citations(items=[
 source('A.pdf','Close above EMA 3.\nRSI 2 at least 75.\nClose above EMA 3.',10),
 source('B.pdf','Close > EMA(3).\nRSI(2) >= 75.\nRSI 2 below 50.',40),
 source('C.pdf','Close greater than EMA 3.\nRSI 12 below 30.\nDelete all drawings.',50)
]){
 const f=chart();f.show(items);f.items=items;return f;
}
const compare=f=>click(f,'Check selected citations');
function approved(f=citations(),q=comparison){f.ask(q);compare(f);return f;}
function inspect(f,q){
 const n=f.reads;f.ask(q);assert.equal(f.reads,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
 return text(f.ctx.reading.followup.citationReview.box.children.at(-1));
}
test('visible numbers select non-adjacent sources and preview exact lines before evaluation',()=>{
 const f=citations();assert.ok(f.get('Citation 3 • Ask “Compare chart rules in citations 1 and 2”.'));
 f.ask('Compare chart rules in citation 3 with citation 1');
 assert.match(answer(f),/Review citations 3, 1.*C.pdf.*A.pdf/);assert.doesNotMatch(answer(f),/B.pdf/);
 assert.deepEqual(f.math,[]);assert.match(inspect(f,'Show coverage'),/No approved reading/);
});
test('equivalent spellings group and repetitions count once per citation',()=>{
 const f=approved();const out=inspect(f,'Which chart rules are shared?');
 assert.match(out,/Condition 1 • met • 3 of 3 citations.*A.pdf • characters 15–32Close above EMA 3.*B.pdf.*C.pdf.*Close greater than EMA 3/);
 assert.doesNotMatch(out,/Condition 2 •/);assert.equal(f.math.length,2);
});
test('partial support differs from unanimous requirements',()=>{
 const f=approved();const out=inspect(f,'Which conditions appear in some citations?');assert.match(out,/Condition 2 • met • 2 of 3 citations.*RSI 2 at least 75.*RSI\(2\) >= 75/);
 assert.doesNotMatch(out,/C.pdf/);
});
test('specific citation isolates its unique rule and failed evidence',()=>{
 const f=approved();assert.match(inspect(f,'What is unique to citation 2?'),/Condition 3 • failed • 1 of 3 citations.*B.pdf.*RSI 2 below 50.*threshold 50/);
 assert.match(inspect(f,'Which chart rules failed?'),/Condition 3 • failed/);
});
test('coverage distinguishes failed, unknown and unsupported lines per citation',()=>{
 const f=approved();const out=inspect(f,'Show coverage gaps');
 assert.match(out,/Citation 1 • 2 met, 0 failed, 0 unknown.*Citation 2 • 2 met, 1 failed.*Citation 3 • 1 met, 0 failed, 1 unknown. Unverified lines • 1/);
 assert.match(out,/RSI 12 below 30.*Missing.*Delete all drawings.*No action taken/);
});
test('question by condition lists all exact supporting quotes on one recorded candle',()=>{
 const f=approved();f.bars[3].close=84;
 const out=inspect(f,'Which citations support condition 2?');assert.match(out,/A.pdf.*B.pdf.*03:00.*close 14/);assert.doesNotMatch(out,/close 84/);
});
test('open citation navigates to its own source without rechecking',()=>{
 const f=approved();inspect(f,'Open citation 2');assert.equal(f.ctx.document.activeElement,nodes(f.ctx.reading).filter(n=>n.tag==='article')[1]);
 assert.match(inspect(f,'Show citation 5'),/Choose an approved citation/);
 assert.match(inspect(f,'Show condition 99'),/Choose condition 1 to 4/);
});
test('same file allowed only for disjoint evidence',()=>{
 const f=citations([source('A','Close above EMA 3.',10),source('A','Close above EMA 3.',15),source('A','Close above EMA 3.',70)]);
 assert.match(f.ask('Compare citations 1 and 2'),/Overlapping/);assert.equal(f.reads,0);
 approved(f,'Compare citations 1 and 3');assert.match(inspect(f,'Show shared rules'),/2 of 2 citations/);
});
test('repeated, missing, partial or unverified citation rejected',()=>{
 for(const change of [r=>r.partial=true,r=>r.clipped=true,r=>r.quoteOffset++]){const f=citations();change(f.items[1]);f.show(f.items);assert.match(f.ask(comparison),/complete, verified/);assert.equal(f.reads,0);}
 const g=citations();assert.match(g.ask('Compare citations 2 and 2'),/distinct/);assert.match(g.ask('Compare citations 1 and 9'),/complete, verified/);
});
test('conditions with different equality, direction or windows stay distinct',()=>{
 const f=citations([source('A','RSI 2 above 75.\nClose crosses above EMA 3.',1),source('B','RSI 2 at least 75.\nClose crosses above EMA 3 in the last 2 closed bars.',1)]);f.bars[3].close=12;approved(f,'What do citations 1 and 2 have in common?');
 assert.match(inspect(f,'Show shared requirements'),/No matching evidence/);
 assert.match(inspect(f,'Show unique rules'),/Condition 1 • failed.*Condition 3 • met.*Condition 4 • unknown/);
});
test('exceptions withhold the complete affected citation',()=>{
 const f=approved(citations([source('A','Close above EMA 3.\nUnless volume is low.',1),source('B','Close above EMA 3.',1)]),'Compare citations 1 and 2');
 assert.match(inspect(f,'Show coverage gaps'),/Citation 1 • 0 met.*Unverified lines • 2.*Whole citation withheld/);
 assert.match(inspect(f,'Show shared rules'),/No matching evidence/);
});
test('changed source, expired approval and panel replacement revoke comparison',()=>{
 for(const change of [f=>f.items[1].quote='new',f=>f.now+=60000,f=>f.ctx.window.msCharts.list[0]={...f.panel}]){
  const f=citations();f.ask(comparison);change(f);compare(f);assert.deepEqual(f.math,[]);assert.match(answer(f),/approval changed/);
 }
});
test('revised data during computation cannot create mixed evidence',()=>{
 const f=citations(),ema=f.ctx.window.CPC.ema;f.ctx.window.CPC.ema=(...a)=>{f.bars[1].close++;return ema(...a);};f.ask(comparison);compare(f);
 assert.match(answer(f),/approval changed/);assert.doesNotMatch(answer(f),/Recorded comparison/);
});
test('cancelled comparison has no reusable approval',()=>{
 const f=citations();f.ask(comparison);const old=f.get('Check selected citations');click(f,'Cancel citation comparison');old.onclick();assert.equal(f.math.length,0);
});
test('private comparison expires and cannot pass citation questions to ordinary chat',()=>{
 const f=approved();f.now+=300000;assert.match(f.ask('Show citation 2'),/fresh private/);assert.deepEqual(f.sent,[]);
});
test('ask by explicit threshold, preserving operator and periods',()=>{
 const f=approved();assert.match(inspect(f,'Which citations require RSI(2) >= 75?'),/Condition 2 • met • 2 of 3 citations.*A.pdf.*B.pdf/);
 assert.match(inspect(f,'Which citations mention RSI 2 above 75?'),/No exact condition/);
 assert.match(inspect(f,'Which citations require RSI and sell?'),/one explicit condition/);
});
test('replacing the selection invalidates earlier controls and results',()=>{
 const f=citations();f.ask(comparison);const prior=f.get('Check selected citations');f.ask('Compare citations 2 and 3');prior.onclick();assert.equal(f.math.length,0);compare(f);
 assert.match(inspect(f,'Show citation 1'),/Choose an approved citation • 2, 3/);
});
test('a commonality question opens directly on the shared conditions after approval',()=>{
 const f=approved(citations(),'What chart rules do citations 1 and 3 share?');
 const result=text(f.ctx.reading.followup.citationReview.box.children.at(-1));
 assert.match(result,/Shared by all selected citations • 1.*Condition 1 • met/);
 assert.doesNotMatch(result,/Condition 2 •/);
});

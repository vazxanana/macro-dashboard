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
function reviewSet(){
 const f=citations();
 f.items.push(source('D.pdf','RSI 2 at least 75.\nRSI 2 above 90.\nBuy now.',10),source('D.pdf','Close above EMA 3.',200),source('E.pdf','Close > EMA 3.\nRSI 2 >= 75.\nRSI 2 below 50.',15));
 f.show(f.items);return approved(f);
}
const replace='Replace citation 3 with citation 4';
const result=f=>text(f.ctx.reading.followup.citationReview.box.children.at(-1));
const draft=f=>text(f.ctx.reading.followup.citationReview.pending);
function commitEdit(f,q=replace){f.ask(q);click(f,'Approve citation correction');return result(f);}
test('replacement preview lists exact lost and gained support without new calculations',()=>{
 const f=reviewSet(),n=f.math.length;f.ask(replace);
 assert.match(draft(f),/Proposed correction.*removed citations 3.*added citations 4.*Removed support.*C.pdf.*Close greater than EMA 3.*New support.*D.pdf.*RSI 2 at least 75/);
 assert.equal(f.math.length,n);assert.match(inspect(f,'Show citation 3'),/C.pdf/);
});
test('common conditions are recalculated by meaning across renumbering',()=>{
 const f=reviewSet();const r=commitEdit(f);
 assert.match(r,/No longer shared by every citation.*Now shared by every citation/);
 const current=inspect(f,'Show shared rules');assert.match(current,/RSI 2 at least 75/);assert.doesNotMatch(current,/Close above EMA/);
});
test('lost unknown and newly failed checks retain distinct source labels and measurements',()=>{
 const f=reviewSet();assert.match(commitEdit(f),/Removed condition 4.*RSI 12 below 30.*Before • unknown.*Added condition 4.*RSI 2 above 90.*After • failed/);
});
test('unsupported lines appear as unverified evidence and are never executed',()=>{
 const f=reviewSet();assert.match(commitEdit(f),/Removed unverified line.*Delete all drawings.*New unverified line.*Buy now/);
 assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
});
test('a changed close is separated from source changes on a retained rule',()=>{
 const f=reviewSet();f.bars[3].close=8;const r=commitEdit(f);
 assert.match(r,/Unchanged sources, different chart evidence.*RSI 2 below 50.*Before • failed.*close 14.*After • met.*close 8/);
});
test('new bar timestamps remain attributable to their respective readings',()=>{
 const f=reviewSet();f.bars[4].close=9;f.bars.push({time:f.bars[4].time+3600,close:500});
 assert.match(commitEdit(f),/Previous reading .*04:00.*New reading .*05:00.*Before .*03:00.*After .*04:00/);
});
test('filename ambiguity gives actual citation numbers and offsets without guessing',()=>{
 const f=reviewSet();assert.match(inspect(f,'Change citation 3 to file D.pdf'),/Several passages.*Citation 4.*character 15.*Citation 5.*character 205/);
 assert.equal(f.get('Approve citation correction'),undefined);
});
test('a file and character clarification identifies the requested verified span',()=>{
 const f=reviewSet();assert.match(commitEdit(f,'Replace citation 3 with file "D.pdf" at character 205'),/added citations 5.*D.pdf.*characters 205/);
 assert.match(inspect(f,'Show citation 4'),/Choose an approved citation • 1, 2, 5/);
});
test('equivalent replacement changes attribution without inventing a chart change',()=>{
 const f=reviewSet();const r=commitEdit(f,'Swap passage 2 for source E.pdf');
 assert.match(r,/Retained condition.*B.pdf.*E.pdf.*Chart evidence unchanged/);assert.doesNotMatch(r,/Added condition|Removed condition|different chart evidence/);
});
test('cancel preserves the approved comparison and invalidates the pending control',()=>{
 const f=reviewSet();f.ask(replace);const old=f.get('Approve citation correction');click(f,'Cancel citation correction');old.onclick();
 assert.match(inspect(f,'Show citation 3'),/C.pdf/);assert.equal(draft(f),'');
});
test('superseding a draft revokes the prior button',()=>{
 const f=reviewSet();f.ask(replace);const prior=f.get('Approve citation correction');f.ask('Replace citation 3 with citation 5');prior.onclick();
 assert.match(draft(f),/added citations 5/);click(f,'Approve citation correction');assert.match(result(f),/added citations 5/);
});
test('repeat change questions reuse approved evidence and restoration requires fresh approval',()=>{
 const f=reviewSet();commitEdit(f);const n=f.math.length;f.bars[3].close=8;
 assert.match(inspect(f,'Show citation changes'),/added citations 4.*close 14/);f.ask('Restore previous citations');assert.equal(f.math.length,n);
 assert.match(draft(f),/removed citations 4.*added citations 3/);click(f,'Approve citation correction');assert.match(result(f),/added citations 3.*close 8/);
});
test('duplicate, out-of-set and unmatched corrections cannot replace the active evidence',()=>{
 const f=reviewSet();for(const q of ['Replace citation 2 with citation 1','Change citation 8 to citation 5','Replace citation 1 with file nowhere.pdf','Swap citation 3 for citation 99']){
  f.ask(q);assert.equal(f.get('Approve citation correction'),undefined);assert.match(inspect(f,'Show citation 3'),/C.pdf/);
 }
});
test('different panel blocks comparison without dropping the earlier reading',()=>{
 const f=reviewSet();f.ctx.window.msCharts.list[0]={...f.panel};f.ask(replace);assert.match(draft(f),/Original chart unavailable/);
 assert.equal(f.get('Approve citation correction'),undefined);assert.match(inspect(f,'Show citation 3'),/C.pdf/);
});
test('approval expires or rejects changed input independently of the original reading',()=>{
 for(const change of [f=>f.now+=60000,f=>f.items[3].quote='changed',f=>f.bars.push({time:f.bars.at(-1).time+3600,close:10})]){
  const f=reviewSet();f.ask(replace);change(f);click(f,'Approve citation correction');assert.match(draft(f),/approval changed/);assert.match(inspect(f,'Show citation 3'),/C.pdf/);
 }
});
test('private correction cannot act before approval or pass into ordinary chat',()=>{
 const f=citations();f.ask(comparison);assert.match(inspect(f,replace),/No approved reading/);f.ctx.localOnly.checked=true;f.ask(replace);assert.deepEqual(f.sent,[]);
});
test('short clarification remembers the target and accepts only the offered source',()=>{
 const f=reviewSet();f.ask('Replace citation 2 with file D.pdf');
 assert.match(inspect(f,'I meant citation 6'),/matching citations • 4, 5/);
 f.ask('Use character 205');assert.match(draft(f),/removed citations 2.*added citations 5/);
 click(f,'Approve citation correction');assert.match(result(f),/added citations 5/);
});
test('discarding a clarification prevents a later stray choice from replacing a citation',()=>{
 const f=reviewSet();f.ask('Replace citation 2 with file D.pdf');f.ask('Discard correction');
 assert.match(inspect(f,'Use citation 5'),/No ambiguous source/);assert.equal(draft(f),'');
});

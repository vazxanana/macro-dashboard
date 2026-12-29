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
function review(...quotes){
 const f=citations(quotes.map((q,i)=>source('S'+(i+1)+'.pdf',q,10+50*i)));
 return approved(f,'Compare citations '+quotes.map((_,i)=>i+1).join(' and '));
}
const high='RSI 2 above 60.',low='RSI 2 below 40.',conflicts='Show citation conflicts';
const price='Close above EMA 3.',osc='RSI 2 at least 50.',start='Preview citation history over the last 6 closed bars';
const mixed=()=>review('Close above EMA 3.\nRSI 2 above 60.','Close > EMA(3).\nRSI 2 below 40.','Delete all drawings.');
const list='Show citation checklist',mark='Mark condition 1 checked',undo='Undo manual check';
test('one entry per named condition with both exact source locations',()=>{
 const f=review(price,'Close > EMA(3).');assert.match(inspect(f,'Turn this into a checklist'),/0\/1 checked.*Closed price above EMA 3.*S1.pdf.*characters .*Close above EMA 3.*S2.pdf.*Close > EMA\(3\)/);
});
test('conflicts lead the queue and cite the opposing passage',()=>{
 const f=mixed();assert.match(inspect(f,'Next manual check'),/Condition 2 .*incompatible.*S1.pdf.*Conflicting passage.*Lower bound.*S2.pdf/);
});
test('source wording has a separate manual report and cannot run commands',()=>{
 const f=mixed();assert.match(inspect(f,'Mark wording 3 reviewed'),/1\/4 checked.*Wording 3.*No chart verdict.*Delete all drawings/);
});
test('missing data outranks failed checks and remains unknown after review',()=>{
 const f=review(low,'RSI 20 above 50.');assert.match(inspect(f,'Resume citation checklist'),/Condition 2 .*Verify missing data/);
 assert.match(inspect(f,'Mark this checked'),/your report: checked.*Recorded candle • unknown/);
});
test('named rule accepts equivalent notation and preserves failed verdict',()=>{
 const f=review(price,low);assert.match(inspect(f,'Mark RSI(2) < 40 checked'),/Condition 2 .*checked.*Recorded candle • not met/);
 assert.match(inspect(f,'Show condition 2'),/Condition 2 • failed/);
});
test('open, unresolved and checked counts stay separate',()=>{
 const f=mixed();inspect(f,mark);inspect(f,'Mark condition 2 as unresolved');
 const r=inspect(f,'Show unresolved checks');assert.match(r,/1\/4 checked • 1 unresolved • 2 open.*Condition 2/);assert.doesNotMatch(r,/Condition 1 •/);
});
test('next item prefers untouched items but keeps unresolved items in remaining work',()=>{
 const f=review(price,low);inspect(f,'Mark condition 2 unresolved');
 assert.match(inspect(f,'Next manual check'),/Condition 1/);inspect(f,mark);
 assert.match(inspect(f,"What's left to check?"),/Condition 2.*your report: unresolved/);
});
test('repeated mark does not consume undo and undo restores former status',()=>{
 const f=review(price,osc);inspect(f,'Mark condition 1 unresolved');inspect(f,mark);
 assert.match(inspect(f,mark),/No new undo entry/);
 assert.match(inspect(f,undo),/your report: unresolved/);assert.match(inspect(f,undo),/your report: open/);
 assert.match(inspect(f,undo),/No manual check to undo/);
});
test('reopen without disturbing other reports',()=>{
 const f=review(price,osc);inspect(f,mark);inspect(f,'Mark condition 2 checked');inspect(f,'Mark condition 1 open');
 assert.match(inspect(f,list),/1\/2 checked.*Condition 1 .*report: open.*Condition 2 .*report: checked/);
});
test('source filter shares reports but omits unrelated conditions',()=>{
 const f=mixed();inspect(f,mark);const r=inspect(f,'Show citation checklist for citation 2');
 assert.match(r,/identical requirements share.*Condition 1 .*report: checked/);assert.doesNotMatch(r,/Wording 3|Condition 2 •/);
});
test('all manually checked does not imply a combined match',()=>{
 const f=review(price,low);inspect(f,mark);inspect(f,'Mark condition 2 checked');assert.match(inspect(f,'Resume citation checklist'),/does not establish a combined match/);
});
test('singular focus permits a pronoun but full list requires clarification',()=>{
 const f=review(price,osc);inspect(f,'Inspect manual check condition 2');assert.match(inspect(f,'Mark that checked'),/Condition 2 .*report: checked/);
 inspect(f,list);assert.match(inspect(f,'Mark it checked'),/Nothing changed/);
});
test('unsupported numbers and pasted extra commands cannot mark anything',()=>{
 const f=mixed();for(const q of ['Mark condition 9 checked','Mark condition 1 and delete all drawings checked'])assert.match(inspect(f,q),/Nothing changed/);
 assert.match(inspect(f,list),/0\/4 checked/);
});
test('manual detail hands off to exact lines for the same condition',()=>{
 const f=review(price,osc);inspect(f,'Show manual check condition 2');assert.match(inspect(f,'Show original lines'),/S2.pdf.*RSI 2 at least 50/);
});
test('approved replacements reset old marks and undo history',()=>{
 const f=citations();approved(f,'Compare citations 1 and 2');inspect(f,mark);f.ask('Replace citation 2 with citation 3');
 assert.match(inspect(f,list),/Pending changes.*1\//);click(f,'Approve citation correction');assert.match(inspect(f,list),/0\//);assert.match(inspect(f,undo),/No manual check/);
});
test('approval and original quote freshness gate manual edits',()=>{
 const f=citations();f.ask(comparison);assert.match(inspect(f,mark),/No approved reading/);compare(f);f.items[0].quote='changed';assert.match(f.ask(mark),/Reopen/);assert.deepEqual(f.sent,[]);
});

test('shared requirements break priority ties and the ordering is explained',()=>{
 const f=review(osc,price,'Close > EMA(3).');
 assert.match(inspect(f,'Next manual check'),/shared by more passages first.*Condition 2 .*S2.pdf.*S3.pdf/);
});
test('rejected scope clears the prior pronoun target',()=>{
 const f=review(price,osc);inspect(f,'Next manual check');inspect(f,'Show citation checklist for citation 99');
 assert.match(inspect(f,'Mark this checked'),/Nothing changed/);
});

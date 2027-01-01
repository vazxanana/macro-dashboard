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
test('plain English merges equivalent wording and explains an unmet rule',()=>{
 const f=review('Close above EMA 3.','Close > EMA(3).','RSI 2 below 40.');
 assert.match(inspect(f,'Saturn, could you explain this in plain English please?'),/relative strength index must be below 40.*Not met.*closing price.*3-period exponential moving average.*2 of 3 passages/);
});
test('prioritizes incompatible wording and backs it with both source lines',()=>{
 assert.match(inspect(mixed(),'Where should I start?'),/suggested review order.*incompatible.*Lower bound exceeds upper bound.*S1.pdf.*RSI 2 above 60.*S2.pdf.*RSI 2 below 40/);
});
test('why and exact lines stay on one point',()=>{
 const f=mixed();inspect(f,'What should I check first?');assert.match(inspect(f,'Why that first?'),/RSI 2 > 60.*RSI 2 < 40/);
 const r=inspect(f,'Show me the exact original lines');assert.match(r,/characters .*RSI 2 above 60.*characters .*RSI 2 below 40/);assert.doesNotMatch(r,/Delete all|Lower bound/);
});
test('navigation keeps unsupported instructions inert and allows returning',()=>{
 const f=mixed();inspect(f,'What am I missing?');assert.match(inspect(f,'And what else?'),/Point 2 .*Delete all drawings/);
 assert.match(inspect(f,'Previous point'),/Point 1 .*incompatible/);
});
test('why after numbered condition distinguishes equality and repeats the recorded result',()=>{
 const f=review(price,osc);inspect(f,'Show condition 2');assert.match(inspect(f,'Why?'),/must reach or exceed 50.*Equality counts.*RSI/);
});
test('scoped contradiction follows the citation just inspected',()=>{
 const f=mixed();inspect(f,'Show citation 3');assert.match(inspect(f,'What contradicts this?'),/No explicit contradiction/);
 assert.match(inspect(f,'What conflicts with passage 1?'),/incompatible/);
});
test('crossing explanation distinguishes event from side',()=>{
 assert.match(inspect(review('Close crosses above EMA 2 within the last 2 closed bars.',osc),'Explain condition 1'),/must cross above.*within 2.*change of side/);
});
test('unknown coverage before failed checks',()=>{
 const f=review('RSI 20 above 50.',low);assert.match(inspect(f,'What have I missed?'),/Unknown.*data coverage/);
 assert.match(inspect(f,'Keep going'),/Not met.*Equality is insufficient/);
});
test('qualifier withholds the entire quote even when part looks checkable',()=>{
 const f=review(price,'RSI 2 above 60.\nUnless news is pending.');assert.match(inspect(f,'What am I missing in citation 2?'),/entire passage was withheld.*RSI 2 above 60.*Unless news/);
});
test('all passages releases single-citation focus',()=>{
 const f=review(price,osc);inspect(f,'Explain passage 2');assert.doesNotMatch(inspect(f,'Why?'),/S1.pdf/);
 assert.match(inspect(f,'Explain all passages'),/All approved passages.*2 points/);
});
test('no gaps avoids a combined verdict',()=>{
 assert.match(inspect(review(price,osc),'What am I missing?'),/No unresolved.*does not establish/);
});
test('missing referent prompts clarification, invalid number stays private',()=>{
 const f=mixed();assert.match(inspect(f,'Why?'),/Which point/);assert.match(inspect(f,'Explain citation 9'),/Choose an approved/);
});
test('navigation stops at the last source point',()=>{
 const f=review(price,osc);inspect(f,'Explain condition 1');assert.match(inspect(f,'Next issue'),/No further.*Point 1 of 1/);
});
test('changed private quote blocks a follow-up',()=>{
 const f=approved();inspect(f,'Explain this');f.items[0].quote='replacement';assert.match(f.ask('Why?'),/Reopen/);assert.deepEqual(f.sent,[]);
});
test('no approval means no answer or read',()=>{
 const f=citations();f.ask(comparison);assert.match(inspect(f,'Explain this in plain English'),/No approved reading/);
});

test('pronoun contradiction stays on the current point after navigation',()=>{
 const f=mixed();inspect(f,'What am I missing?');inspect(f,'Next issue');
 assert.match(inspect(f,'What contradicts that?'),/No explicit contradiction/);
});
test('a pending replacement is excluded from plain-language review',()=>{

 const p=citations();approved(p,'Compare citations 1 and 2');p.ask('Replace citation 2 with citation 3');
 assert.match(inspect(p,'Explain this'),/Pending changes excluded/);
});test('recorded threshold questions stay on one approved condition without reading new candles',()=>{
 const f=review(price,low);
 f.bars[3].close=12345;
 const reply=inspect(f,'How far off was condition 2?');
 assert.match(reply,/RSI points above the boundary.*not met.*S2.pdf/);
 assert.doesNotMatch(reply,/12345/);
 assert.match(inspect(f,'Does equality count?'),/Equality alone falls short/);
 assert.match(inspect(f,'What would have to change?'),/fall to strictly below 40/);
 assert.match(inspect(f,'Show the original lines'),/S2.pdf.*RSI 2 below 40/);
});
test('jumping to a point changes the focus, and a missing number keeps it',()=>{
 const f=review(price,low);
 inspect(f,'Explain all passages');
 assert.match(inspect(f,'Go to the last point'),/Point 2 of 2/);
 assert.match(inspect(f,'Jump to point 99'),/Keeping the current point/);
 assert.match(inspect(f,'How close was it?'),/price units.*moving average can change/);
 assert.match(inspect(f,'Show point 1'),/Point 1 of 2/);
});
test('unknown, incompatible and unreachable requirements do not invent a feasible change',()=>{
 const f=review('RSI 12 below 30.', 'RSI 2 above 100.');
 assert.match(inspect(f,'How far off was condition 1?'),/can’t measure a gap/);
 const reply=inspect(f,'What would have to change for condition 2 to pass?');
 assert.match(reply,/impossible/);
 assert.doesNotMatch(reply,/would need to rise/);
 const m=mixed();inspect(m,'Where should I start?');
 assert.match(inspect(m,'How close was it?'),/no single measurable rule/);
});
test('crossing explanations distinguish the starting and finishing boundary',()=>{
 const f=review('Close crosses above EMA 2 within the last 2 closed bars.',osc);
 assert.match(inspect(f,'Does equality count for condition 1?'),/Equality can start.*cannot finish.*2 closed-bar/);
 assert.match(inspect(f,'Does equality count for condition 2?'),/Equality counts/);
});

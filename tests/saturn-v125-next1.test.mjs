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
const startTeach='Start citation teach-back',next='Next teach-back question',hint='Give me a hint',reveal='Reveal source answer',skip='Skip teach-back question';
const result=f=>f.ctx.reading.followup.citationReview.box.children.at(-1),out=f=>text(result(f));
const field=f=>nodes(result(f)).find(e=>e['aria-label']==='Private teach-back answer');
function respond(f,value){
 const n=f.reads;field(f).value=value;click(f,'Check my answer');assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);assert.equal(f.reads,n);return out(f);
}
function lesson(){const f=review(price,'Close > EMA(3).');inspect(f,startTeach);return f;}
const see='See teach-back results',practice='Practice remaining checks',feedback='Review practice feedback',clear='Clear feedback and restart';
function finish(f,value,last=false){
 if([skip,reveal].includes(value))click(f,value);else respond(f,value);
 click(f,last?see:next);
}
const candles='Apply condition 1 to candles',back='Return to teach-back results',older='Older lesson candle',peers='Check other taught rules here';
function sample(lines=[price,osc],prices=[10,10,10,14,6,14,6,14,6,99999],change=()=>{}){
 const f=citations(lines.map((q,i)=>source('S'+(i+1)+'.pdf',q,10+i*50)));
 f.bars=prices.map((close,i)=>({close,time:1767225600+i*3600}));change(f);
 return approved(f,'Compare citations '+lines.map((_,i)=>i+1).join(' and '));
}
function run(f=sample(),n=2,question='Preview citation history over the last 6 closed bars',focus=startTeach){
 if(question){f.ask(question);click(f,'Check citation history');}
 inspect(f,focus);for(let i=0;i<3*n;i++)finish(f,skip,i===3*n-1);
 return f;
}
function seeCase(f,b=candles){
 const reads=f.reads,count=f.math.length;click(f,b);
 assert.equal(f.reads,reads);assert.equal(f.math.length,count);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);
 return out(f);
}
const opposite='Nearest contrasting candle',quiz='Quiz me on other candles',leave='Return to lesson candle',yes='Rule met',no='Rule not met',more='Next candle question',retry='Retry missed candles';
const queueButton='Review candle queue',startRound='Start retrieval round',finishRound='Finish retrieval round',again='Next retrieval',defer='Defer this question',pause='Pause retrieval',resume='Resume retrieval';
function seed(f,n,wrong){
 seeCase(f,'Apply condition '+n+' to candles');seeCase(f,quiz);
 for(let i=0;i<wrong;i++){if(i)seeCase(f,more);seeCase(f,yes);}
 seeCase(f,leave);seeCase(f,back);
}
import {webcrypto} from 'node:crypto';
const save='Remember difficult conditions',load='Check saved focus',use='Practice saved conditions',erase='Forget saved focus';
function store(){
 const m=new Map();return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
function prepare(s=store(),u='owner',lines=[price,'Close above EMA 2.']){
 const f=sample(lines,Array(10).fill(10));f.store=s;f.resetCount=0;
 Object.assign(f.ctx,{lengths:false,log:{querySelectorAll:()=>[]},who:{u},TextEncoder,localStorage:s,api:async()=>({ok:true}),reader:{reset:()=>{f.resetCount++;f.ctx.reading.replaceChildren();}}});
 f.ctx.window.crypto=webcrypto;
 runInNewContext(extract(' const practiceKey='," const reading=element('section','ac-review-box')"),f.ctx);
 f.call=b=>f.get(b).onclick();f.saved=()=>JSON.parse([...s.m.values()][0]);
 return f;
}
async function remember(s=store()){
 const f=run(prepare(s));seed(f,1,1);seed(f,2,2);await f.call(save);return f;
}
function restart(s,u,lines){
 const f=prepare(s,u,lines);inspect(f,startTeach);return f;
}
test('no automatic storage or reminder for skipped-only lesson',()=>{
 const f=run(prepare());assert.equal(f.get(save),undefined);seed(f,1,1);assert.equal(f.store.m.size,0);
});
test('opt-in stores numeric priorities and salted fingerprint without source or candle details',async()=>{
 const f=await remember(),p=f.saved();assert.deepEqual(Object.keys(p),['at','salt','digest','items']);assert.deepEqual(p.items,[[2,2,2],[1,1,1]]);
 assert.match(p.digest,/^[0-9a-f]{64}$/);assert.doesNotMatch(JSON.stringify(p),/pdf|close|EMA|XAU|answer|price/i);
});
test('reapproved material restores hard questions in order, never scores or historical bars',async()=>{
 const f=restart((await remember()).store);await f.call(load);assert.match(out(f),/Previous practice only.*condition 2 • 2 candle examples/);
 click(f,use);assert.match(out(f),/Question 1 of 6 • condition 2/);
 for(let i=0;i<6;i++)finish(f,skip,i===5);
 assert.match(out(f),/6 skipped of 6/);assert.equal(f.get(queueButton),undefined);
});
test('checking saved focus is separate from changing the lesson',async()=>{
 const f=restart((await remember()).store);await f.call(load);assert.match(out(f),/Question 1 of 6 • condition 1/);
 respond(f,price);click(f,use);assert.match(out(f),/Restart before switching/);
});
test('different account cannot read or erase saved conditions',async()=>{
 const s=(await remember()).store,f=restart(s,'other');await f.call(load);assert.match(out(f),/No saved focus/);click(f,erase);assert.equal(s.m.size,1);
});
test('changed wording or order cannot disclose counts',async()=>{
 const s=(await remember()).store;
 for(const lines of [[price,'Close > EMA 2.'],['Close above EMA 2.',price]]){
  const f=restart(s,'owner',lines);await f.call(load);assert.match(out(f),/No matching focus/);assert.doesNotMatch(out(f),/wrong submissions/);assert.equal(f.get(use),undefined);
 }
});
test('current lesson subset limits the saved selection',async()=>{
 const f=prepare((await remember()).store);inspect(f,'Start teach-back for condition 1');await f.call(load);click(f,use);
 assert.match(out(f),/Question 1 of 3 • condition 1/);
});
test('forget invalidates a previously offered start',async()=>{
 const f=restart((await remember()).store);await f.call(load);click(f,erase);click(f,use);assert.match(out(f),/changed or expired/);assert.equal(f.store.m.size,0);
});
test('remove saved focus from Library results without reopening original source',async()=>{
 const f=await remember();f.show();click(f,'Forget saved candle practice');assert.equal(f.store.m.size,0);
});
test('expired or malformed records are removed without grading',async()=>{
 for(const bad of ['{',JSON.stringify({items:[[0,1,2]]}),null]){
  const f=await remember(),key=[...f.store.m.keys()][0];
  f.store.m.set(key,bad??JSON.stringify({...f.saved(),at:f.now-7*86400000}));
  const g=restart(f.store);await g.call(load);assert.equal(f.store.m.size,0);assert.equal(g.get(use),undefined);
 }
});
test('blocked storage keeps practice usable and does not report a save',async()=>{
 const f=run(prepare());seed(f,1,1);f.store.setItem=()=>{throw Error()};await f.call(save);
 assert.match(out(f),/storage unavailable/);assert.equal(f.store.m.size,0);assert.ok(f.get(queueButton));
});
test('clearing while fingerprint is pending prevents a late write',async()=>{
 const f=run(prepare());seed(f,1,1);const wait=f.call(save);click(f,erase);await wait;
 assert.equal(f.store.m.size,0);assert.deepEqual(f.sent,[]);
});
test('successful deletion or reindex clears saved focus and resets private view',async()=>{
 for(const action of ['companionFileDelete','companionIndex']){
  const f=await remember();await f.ctx.libraryApi({action});assert.equal(f.store.m.size,0);assert.equal(f.resetCount,1);
 }
});
test('failed deletion and unrelated file reads preserve saved practice',async()=>{
 const f=await remember();await f.ctx.libraryApi({action:'companionFileRead'});f.ctx.api=async()=>{throw Error('offline')};
 await assert.rejects(f.ctx.libraryApi({action:'companionFileDelete'}));assert.equal(f.store.m.size,1);assert.equal(f.resetCount,0);
});
test('only three most difficult conditions retained and tied by original order',async()=>{
 const f=run(prepare(store(),'owner',[price,'Close above EMA 2.','Close above EMA 4.','Close above EMA 5.']),4);
 for(const n of [1,2,3,4])seed(f,n,n===4?2:1);await f.call(save);assert.deepEqual(f.saved().items.map(i=>i[0]),[4,1,2]);
});

test('source attribution errors work without historical candles',async()=>{
 const f=prepare();inspect(f,'Start teach-back for condition 1');finish(f,price);respond(f,'2');finish(f,'1');finish(f,'not met',true);
 await f.call(save);assert.deepEqual(f.saved().items,[[1,0,1]]);assert.deepEqual(f.sent,[]);
});
test('unavailable browser digest does not fall back to storing text',async()=>{
 const f=run(prepare());seed(f,1,1);f.ctx.window.crypto=undefined;await f.call(save);
 assert.match(out(f),/storage unavailable/);assert.equal(f.store.m.size,0);
});
test('dismissal during the save cancels storage',async()=>{
 const f=run(prepare());seed(f,1,1);const wait=f.call(save);f.show();await wait;assert.equal(f.store.m.size,0);
});

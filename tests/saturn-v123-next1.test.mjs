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
function mixedLesson(){
 const f=lesson();respond(f,'Close below EMA 3');finish(f,price);finish(f,skip);finish(f,'met',true);return f;
}
test('first-pass review separates missed checks from clean ones',()=>{
 const f=mixedLesson();assert.match(out(f),/Initial unaided • 1\/3.*Still to practice • 2/);
 click(f,practice);assert.match(out(f),/Question 1 of 2.*Restate.*direction and whether equality counts/);
});
test('feedback shows exact evidence for specific errors without storing the response on screen',()=>{
 const f=mixedLesson();click(f,feedback);
 assert.match(out(f),/rule • initial corrected.*wrong answers 1.*equality counts.*S1.pdf.*S2.pdf.*sources • initial skipped/);
 assert.doesNotMatch(out(f),/Close below EMA|reading • initial/);
});
test('mistakes-only practice omits skipped questions but leaves them outstanding',()=>{
 const f=mixedLesson();click(f,'Practice mistakes only');assert.match(out(f),/Question 1 of 1/);
 finish(f,price,true);assert.match(out(f),/Recovered unaided • 1\/2.*Still to practice • 1/);
 click(f,practice);assert.match(out(f),/Which approved citations/);
});
test('feedback preserves initial correction separately from recovery',()=>{
 const f=mixedLesson();click(f,practice);finish(f,price);finish(f,'1,2',true);click(f,feedback);
 assert.match(out(f),/Initial unaided • 1\/3.*Recovered unaided • 2\/2.*rule • initial corrected • latest unaided.*practice rounds 1/);
 assert.equal(f.get(practice),undefined);
});
test('a hint-assisted retry stays in the queue until unaided',()=>{
 const f=mixedLesson();click(f,'Practice rule questions');click(f,hint);finish(f,price,true);
 assert.match(out(f),/Recovered unaided • 0\/2.*Still to practice • 2/);
 click(f,'Practice rule questions');assert.match(out(f),/round 2.*Previous result • hint/);
});
test('mistakes during practice accumulate without counting malformed responses',()=>{
 const f=mixedLesson();click(f,'Practice rule questions');respond(f,'private unsupported');respond(f,'Close below EMA 3');finish(f,reveal,true);
 click(f,feedback);assert.match(out(f),/wrong answers 2.*equality counts. × 2/);assert.doesNotMatch(out(f),/private unsupported/);
});
test('repeated source omissions outrank earlier single errors',()=>{
 const f=lesson();respond(f,'Close below EMA 3');finish(f,price);
 respond(f,'1');respond(f,'2');finish(f,'2 and 1');finish(f,'met',true);
 click(f,practice);assert.match(out(f),/Question 1 of 2.*Which approved citations.*equivalent wording/);
});
test('selected skill practice preserves errors on other skills',()=>{
 const f=mixedLesson();click(f,'Practice source questions');assert.match(out(f),/Question 1 of 1.*Which approved/);
 finish(f,'1 and 2',true);click(f,practice);assert.match(out(f),/Question 1 of 1.*Restate/);
});
test('condition filter uses the original source for each condition',()=>{
 const f=review(price,osc);inspect(f,startTeach);
 for(let i=0;i<6;i++)finish(f,skip,i===5);
 click(f,'Practice condition 2');assert.match(out(f),/Question 1 of 3 • condition 2.*S2.pdf/);assert.doesNotMatch(out(f),/S1.pdf/);
});
test('a recorded evidence mistake brings back the original data shortfall',()=>{
 const f=review('RSI 20 above 50.',osc);inspect(f,'Start teach-back for condition 1');
 finish(f,'RSI 20 above 50');finish(f,'1');respond(f,'failed');finish(f,'unknown',true);click(f,feedback);
 assert.match(out(f),/Distinguish insufficient evidence.*Recorded evidence.*Missing/);
 click(f,practice);assert.match(out(f),/Question 1 of 1.*What was recorded.*Distinguish insufficient/);
});
test('clear from practice discards draft and history and restores full lesson',()=>{
 const f=mixedLesson();click(f,practice);const draft=field(f);draft.value='secret';click(f,clear);
 assert.equal(draft.value,'');assert.match(out(f),/Question 1 of 3/);assert.doesNotMatch(out(f),/Practice focus|Previous result/);
 finish(f,price);finish(f,'1,2');finish(f,'met',true);assert.equal(f.get(feedback),undefined);
});
test('clear from feedback removes error detail and invalidates old retry controls',()=>{
 const f=mixedLesson();click(f,feedback);const old=f.get(practice);click(f,clear);old.onclick();
 assert.doesNotMatch(out(f),/wrong answers|Focused practice/);assert.match(out(f),/Question 1 of 3/);
});
test('unanswered items come before hinted answers when neither had a wrong submission',()=>{
 const f=lesson();click(f,hint);finish(f,price);finish(f,reveal);finish(f,'met',true);click(f,practice);
 assert.match(out(f),/Which approved citations.*Previous result • revealed/);
});
test('ending and restarting the same source does not import history',()=>{
 const f=mixedLesson();const old=f.get(feedback);click(f,'End teach-back');inspect(f,startTeach);old.onclick();
 assert.match(out(f),/Question 1 of 3/);assert.doesNotMatch(out(f),/initial corrected|wrong answers/);
});
test('replacing review invalidates feedback and never forwards drafts',()=>{
 const f=mixedLesson();const old=f.get(feedback);f.show();old.onclick();
 assert.doesNotMatch(text(f.ctx.reading),/initial corrected|wrong answers/);assert.deepEqual(f.sent,[]);
});

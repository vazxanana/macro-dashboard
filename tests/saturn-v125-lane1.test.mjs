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
function cases(a=1,b=0){
 const f=run(sample([price,'Close above EMA 2.'],Array(10).fill(10)));
 if(a)seed(f,1,a);if(b)seed(f,2,b);return f;
}
function begin(f=cases()){seeCase(f,queueButton);seeCase(f,startRound);return f;}
function endRound(f){seeCase(f,finishRound);return seeCase(f,queueButton);}
test('no retrieval manufactured for unattempted or correct-only examples',()=>{
 const f=cases(0);assert.equal(f.get(queueButton),undefined);seeCase(f);seeCase(f,quiz);seeCase(f,no);seeCase(f,leave);seeCase(f,back);assert.equal(f.get(queueButton),undefined);
});
test('more distinct unresolved examples lead with actual counts',()=>{
 const f=cases(1,2);assert.match(seeCase(f,queueButton),/3 due of 3.*Condition 2 • 2 unresolved.*Condition 1 • 1 unresolved/);
 assert.match(seeCase(f,startRound),/Retrieval • condition 2/);
});
test('repeated wrong answer breaks a tie without increasing distinct count',()=>{
 const f=cases(1,1);seeCase(f,'Apply condition 2 to candles');seeCase(f,retry);seeCase(f,yes);seeCase(f,leave);seeCase(f,back);
 assert.match(seeCase(f,queueButton),/2 due of 2.*Condition 2 • 1 unresolved.*2 wrong submissions/);
 assert.match(seeCase(f,startRound),/condition 2/);
});
test('balanced rotation avoids adjacent repeats and never repeats a candle in a round',()=>{
 const f=begin(cases(2,1));const first=out(f).match(/Bar opened (.*?) • close/)[1];
 seeCase(f,no);assert.match(seeCase(f,again),/condition 2/);seeCase(f,no);
 const last=seeCase(f,again);assert.match(last,/condition 1/);assert.ok(!last.includes(first));
});
test('retrieval hides answer until submitted then cites actual evidence',()=>{
 const f=begin();assert.match(out(f),/Bar opened .*close 10.*EMA 3 10/);assert.doesNotMatch(out(f),/Equality|S1.pdf|not met.*Equality|wrong submissions/);
 assert.match(seeCase(f,yes),/Incorrect.*Equality.*S1.pdf.*characters 15.*0 correct, 1 incorrect/);
});
test('one correct answer schedules exact example for a distinct second round',()=>{
 const f=begin(),original=out(f);assert.match(seeCase(f,no),/Correct once/);assert.match(endRound(f),/0 unresolved, 1 awaiting confirmation/);
 assert.equal(seeCase(f,startRound),original);
});
test('second consecutive answer retires the example and preserves original scores',()=>{
 const f=begin();seeCase(f,no);endRound(f);seeCase(f,startRound);assert.match(seeCase(f,no),/Confirmed twice/);
 assert.match(endRound(f),/0 due of 1.*No further retrieval/);assert.equal(f.get(startRound),undefined);
 assert.match(seeCase(f,back),/6 skipped of 6/);
});
test('relapse resets confirmation and restores unresolved state in walkthrough',()=>{
 const f=begin();seeCase(f,no);endRound(f);seeCase(f,startRound);seeCase(f,yes);
 assert.match(endRound(f),/1 unresolved, 0 awaiting confirmation • 2 wrong/);seeCase(f,back);assert.match(seeCase(f),/still missed 1/);
});
test('deferral awards nothing and carries the same example forward',()=>{
 const f=begin(),original=out(f);const r=seeCase(f,defer);assert.match(r,/0 correct, 0 incorrect, 1 skipped/);assert.doesNotMatch(r,/S1.pdf/);endRound(f);assert.equal(seeCase(f,startRound),original);
});
test('pause resumes unanswered examples without replaying completed ones',()=>{
 const f=begin(cases(1,1));seeCase(f,no);assert.match(seeCase(f,pause),/Paused • 1 remaining/);
 seeCase(f,back);seeCase(f,queueButton);assert.match(seeCase(f,resume),/condition 2/);
 assert.match(seeCase(f,no),/2 correct, 0 incorrect/);
});
test('discarding paused round preserves verified responses',()=>{
 const f=begin(cases(1,1));seeCase(f,no);seeCase(f,pause);const r=seeCase(f,'Discard paused round');
 assert.match(r,/1 awaiting confirmation/);assert.equal(f.get(resume),undefined);
});
test('confirmation-only practice does not consume unresolved examples',()=>{
 const f=begin(cases(2));seeCase(f,no);seeCase(f,again);seeCase(f,yes);endRound(f);
 seeCase(f,'Confirm corrected candles');seeCase(f,no);assert.match(endRound(f),/1 due of 2.*1 unresolved/);
});
test('named condition round leaves other conditions outstanding',()=>{
 const f=cases(2,1);seeCase(f,queueButton);assert.match(seeCase(f,'Retrieve condition 2'),/condition 2/);
 assert.match(seeCase(f,no),/0 remaining/);assert.match(endRound(f),/Condition 1 • 2 unresolved/);
});
test('clear from walkthrough invalidates paused round and its evidence',()=>{
 const f=begin();seeCase(f,pause);seeCase(f,back);seeCase(f);seeCase(f,'Clear candle practice');seeCase(f,back);assert.equal(f.get(queueButton),undefined);
});
test('stale controls cannot double-count or reveal a changed source',()=>{
 const f=begin(cases(2));const old=f.get(no);const response=seeCase(f,no);old.onclick();assert.equal(out(f),response);
 seeCase(f,again);f.items[0].quote='changed';assert.match(seeCase(f,no),/Review unavailable/);assert.doesNotMatch(out(f),/S1.pdf/);
});

test('walkthrough correction enters the queue directly for confirmation only',()=>{
 const f=cases();seeCase(f);seeCase(f,retry);seeCase(f,no);seeCase(f,leave);
 assert.match(seeCase(f,queueButton),/0 unresolved, 1 awaiting confirmation/);seeCase(f,startRound);
 assert.match(seeCase(f,no),/Confirmed twice/);
});

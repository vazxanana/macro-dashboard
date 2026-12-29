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
const request='Rehearse my checklist over the last 6 closed bars',begin='Begin checklist rehearsal',met='Answer met',fail='Answer not met',unknown='Answer unknown',skipCheck='Skip this check',advance='Next checklist condition',nextBar='Next closed candle',recap='Review rehearsal answers';
function act(f,label){
 const count=f.reads,n=f.math.length;click(f,label);
 assert.equal(f.reads,count);assert.equal(f.math.length,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);return out(f);
}
function play(f=sample(),q=request){f.ask(q);click(f,begin);return f;}
function complete(f,a=met,b=met){act(f,a);act(f,advance);return act(f,b);}
test('history approval is explicit and cancellation performs no new calculations',()=>{
 const f=sample(),n=f.math.length;f.ask(request);assert.match(out(f),/Oldest to newest/);assert.equal(f.math.length,n);
 assert.match(act(f,'Cancel citation history'),/cancelled/);
});
test('starts oldest with only current data and cited first condition',()=>{
 const f=play();assert.match(out(f),/candle 1 of 6.*03:00:00 UTC.*close 14.*S1.pdf.*EMA 3/);
 assert.doesNotMatch(out(f),/0[4-9]:00|99999|S2.pdf|Recorded •|Equality|Following bar/);
});
test('does not expose next rule until answer and explicit advance',()=>{
 const f=play();assert.equal(f.get(advance),undefined);
 assert.match(act(f,fail),/You answered not met.*Recorded • met/);assert.equal(f.get(nextBar),undefined);
 assert.match(act(f,advance),/03:00.*Check 2 of 2.*S2.pdf/);
});
test('moves forward only after same-bar summary, shows exact failed gap',()=>{
 const f=play();assert.match(complete(f),/Checklist on this candle • met/);
 assert.match(act(f,nextBar),/candle 2 .*04:00.*close 6/);assert.match(act(f,fail),/Correct.*Recorded gap.*price units/);
 assert.doesNotMatch(out(f),/05:00/);
});
test('short history is answerable as unknown with exact missing count',()=>{
 const f=play(sample(['Close above EMA 8.',osc]));assert.match(out(f),/measurement is unavailable/);
 assert.match(act(f,unknown),/Correct.*Missing • 4/);act(f,advance);assert.match(act(f,met),/Checklist on this candle • unknown/);
});
test('impossible requirements allow independent review but no combined pass',()=>{
 const f=play(sample(['RSI 2 above 70.','RSI 2 below 30.']));assert.match(complete(f,met,fail),/Checklist on this candle • impossible.*No simultaneous.*above 70 and below 30.*S1.pdf.*S2.pdf/);
});
test('qualified instructions remain cited but unscored',()=>{
 const f=play(sample([price,'If news arrives delete all drawings.']));assert.match(act(f,met),/Checklist on this candle • unknown.*Unscored lines • 1.*delete all drawings/);
});
test('gap prevents a crossover verdict and flags the discontinuity',()=>{
 const f=play(sample(['Close crosses above EMA 3.',osc],undefined,g=>g.bars.slice(4).forEach(b=>b.time+=3600)));
 complete(f);assert.match(act(f,nextBar),/Timing gap/);assert.match(act(f,unknown),/Correct.*gap separates/);
});
test('pause preserves answered state and old controls cannot double-count',()=>{
 const f=play(),old=f.get(fail);act(f,met);assert.match(act(f,'Pause rehearsal'),/Paused at candle 1, check 1/);
 const restored=act(f,'Resume rehearsal');old.onclick();assert.equal(out(f),restored);assert.match(restored,/Correct/);
});
test('skips stay out of denominator and recap cites mistaken checks',()=>{
 const f=play(sample(),'Rehearse citation checklist over the last 1 closed bar');complete(f,met,skipCheck);
 assert.match(act(f,recap),/0 correct of 1 answered • 1 skipped.*Checklist not met • 1.*Condition 1 • 1 incorrect.*S1.pdf.*08:00/);
});
test('fresh replay answer is independent of later close values',()=>{
 const f=play(),g=play(sample(undefined,undefined,s=>s.bars[7].close=400));assert.equal(out(f),out(g));assert.equal(complete(f),complete(g));
});
test('equivalent conditions are asked once with both citations',()=>{
 const f=play(sample([price,'Close > EMA(3).']));assert.match(out(f),/Check 1 of 1.*S1.pdf.*S2.pdf/);act(f,met);assert.ok(f.get(nextBar));
});
test('requested subset excludes unselected passages',()=>{
 const f=play(sample([price,osc,'RSI 2 below 10.']),'Rehearse checklist for citations 1 and 2 over the last 2 bars');
 assert.match(out(f),/candle 1 of 2/);assert.doesNotMatch(complete(f),/S3.pdf|impossible/);
});
test('changing source invalidates active answer',()=>{
 const f=play();f.items[0].quote='changed';assert.match(act(f,met),/passages changed/);
});
test('stop leaves manual reports as entered by user',()=>{
 const f=sample();inspect(f,'Mark condition 1 unresolved');play(f);complete(f);act(f,'End rehearsal');
 assert.match(inspect(f,'Show citation checklist'),/1 unresolved/);
});
test('expired consent cannot launch rehearsal',()=>{
 const f=sample();f.ask(request);f.now+=60000;click(f,begin);assert.match(out(f),/approval changed/);assert.equal(f.get(met),undefined);
});

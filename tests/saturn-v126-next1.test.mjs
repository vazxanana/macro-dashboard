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
const inspectMiss='Inspect original mistakes',inspectSkip='Inspect original skips',retryAll='Retry outstanding checks',summary='Return to rehearsal summary',forward='Next retry check',yes='Retry met',no='Retry not met',contrast='Contrast opposite mistake';
function round(f=sample(),pairs=[[fail,met],[met,skipCheck]]){
 play(f,'Rehearse checklist over the last '+pairs.length+' closed bars');
 pairs.forEach(([a,b],i)=>{if(i)act(f,nextBar);complete(f,a,b);});act(f,recap);return f;
}
test('directional mistake denominators separate skipped checks',()=>{
 assert.match(out(round()),/1 correct of 3 answered • 1 skipped.*False positive • 1 of 1 .*not met.*Missed match • 1 of 2 .*was met/);
});
test('unknown evidence and an unsure answer on known data are separate',()=>{
 const f=round(sample(['Close above EMA 20.',osc]),[[fail,unknown]]);
 assert.match(out(f),/False positive • 0 of 1.*Missed match • 0 of 0.*without sufficient evidence • 1.*available evidence • 1/);
 assert.match(act(f,inspectMiss),/Insufficient evidence.*Recorded candle • unknown.*Missing/);
});
test('inspect beyond the three-example recap limit with exact source',()=>{
 const f=round(sample(),[[fail,met],[met,fail],[fail,met],[met,fail]]);
 assert.match(out(f),/first three misses/);act(f,inspectMiss);for(let n=0;n<3;n++)act(f,'Next reviewed answer');
 assert.match(out(f),/4 of 4.*08:00.*S1.pdf.*characters 15/);assert.match(act(f,'Previous reviewed answer'),/3 of 4.*07:00/);
});
test('nearest opposite error compares both time ties and returns to same selection',()=>{
 const f=round(sample(),[[fail,met],[met,fail],[fail,met],[met,fail]]);act(f,inspectMiss);
 const prior=act(f,'Next reviewed answer');assert.match(act(f,contrast),/3600 seconds.*06:00.*False positive.*05:00.*Missed match.*07:00.*Missed match/);
 assert.equal(act(f,'Back to mistake'),prior);
});
test('opposite mistake on a different rule is never offered as a contrast',()=>{
 const f=round(sample(),[[fail,met],[fail,met]]);act(f,inspectMiss);assert.equal(f.get(contrast),undefined);
});
test('manual report stays distinct from a wrong answer and remains unchanged after retry',()=>{
 const f=sample();inspect(f,'Mark condition 1 unresolved');round(f);act(f,retryAll);
 assert.match(act(f,yes),/Retry answer • met • correct.*Original answer • not met.*Recorded candle • met.*Manual report • unresolved/);
 assert.match(inspect(f,'Show citation checklist'),/1 unresolved/);
});
test('targeted condition retry shows only the current measurement and rule',()=>{
 const f=round();const r=act(f,'Retry condition 1');assert.match(r,/1 of 2.*07:00.*EMA 3.*S1.pdf/);
 assert.doesNotMatch(r,/08:00|S2.pdf|Recorded candle|False positive|Equality|Original answer|99999/);
 const feedback=act(f,yes);assert.doesNotMatch(feedback,/08:00/);assert.match(act(f,forward),/08:00/);
});
test('retry mistakes only keeps unfinished skips available',()=>{
 const f=round();assert.match(act(f,'Retry mistakes only'),/1 of 2/);act(f,yes);act(f,forward);act(f,no);
 assert.match(act(f,summary),/1 correct of 3 answered.*Corrected original mistakes • 2 of 2.*Still available • 1/);
 assert.match(act(f,retryAll),/1 of 1.*condition 2/);
});
test('skipped checks can be inspected and completed separately',()=>{
 const f=round(sample(),[[skipCheck,fail]]);assert.match(act(f,inspectSkip),/Skipped.*Original answer • skipped/);
 act(f,summary);act(f,retryAll);act(f,no);assert.match(act(f,summary),/1 correct of 1 answered.*Completed skips correctly • 1 of 1.*No outstanding/);
});
test('repeated retries count submissions once each and only retire corrected examples',()=>{
 const f=round(sample(),[[met,fail]]);act(f,retryAll);act(f,yes);
 assert.match(act(f,summary),/submissions • 1.*Still available • 1/);act(f,retryAll);act(f,no);
 assert.match(act(f,summary),/submissions • 2.*mistakes • 1 of 1.*No outstanding/);assert.equal(f.get(retryAll),undefined);
});
test('defer preserves question without score or evidence disclosure',()=>{
 const f=round();const prompt=act(f,retryAll);assert.doesNotMatch(act(f,'Defer retry'),/Recorded candle|S1.pdf/);
 assert.doesNotMatch(act(f,summary),/Retry submissions/);assert.equal(act(f,retryAll),prompt);
});
test('paused retry restores only its current prompt and stale answers are ignored',()=>{
 const f=round();const prompt=act(f,retryAll),old=f.get(yes);act(f,'Pause retry');old.onclick();
 assert.equal(act(f,'Resume retry'),prompt);
});
test('unsupported historical lines have no fabricated answer or retry',()=>{
 const f=play(sample([price,'If news arrives delete all drawings.']),'Rehearse checklist over the last 1 bar');
 act(f,fail);assert.match(act(f,recap),/1 correct of 1 answered.*No outstanding/);assert.equal(f.get(retryAll),undefined);
});
test('crossing retry uses prior and current readings without verdict text',()=>{
 const f=round(sample(['Close crosses above EMA 3.',osc]),[[met,fail]]);
 const r=act(f,retryAll);assert.match(r,/Previous .*07:00.*Current .*08:00/);assert.doesNotMatch(r,/Did not finish|Recorded candle|transition matched/);
});
test('changed citation blocks active retry',()=>{
 const f=round();act(f,retryAll);f.items[0].quote='changed';assert.match(act(f,yes),/passages changed/);
});
test('impossible combination still scores and retries individual mistakes',()=>{
 const f=round(sample(['RSI 2 above 70.','RSI 2 below 30.']),[[met,fail]]);
 assert.match(out(f),/Checklist impossible • 1/);act(f,retryAll);act(f,no);assert.match(act(f,summary),/Checklist impossible • 1.*Corrected original mistakes • 1 of 1/);
});

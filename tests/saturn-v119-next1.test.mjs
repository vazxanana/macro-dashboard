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
function group(lines=[price,osc],prices=[10,10,10,14,6,14,6,14,6,99999]){
 const f=citations(lines.map((line,i)=>source('S'+(i+1)+'.pdf',line,10+i*50)));
 f.bars=prices.map((close,i)=>({close,time:1767225600+i*3600}));return approved(f,'Compare citations '+lines.map((_,i)=>i+1).join(' and '));
}
const out=f=>text(f.ctx.reading.followup.citationReview.box.children.at(-1));
function history(f,q=start){f.ask(q);click(f,'Check citation history');return out(f);}
const split=[price,'RSI 2 below 50.'],best='Show best citation near misses';
function sample(lines=split,prices,request=start){const f=group(lines,prices);history(f,request);return f;}
test('fewest distinct failures and dated best match with per-source counts',()=>{
 const f=sample(),r=inspect(f,best);
 assert.match(r,/Fewest failed conditions • 1.*Tied bars • 6.*History bar 1.*2026-01-01 08:00:00 UTC.*Sole limiting condition • 1.*Citation 1 • 0 met, 1 failed.*Citation 2 • 1 met, 0 failed/);
 assert.match(r,/S1.pdf • characters 15–32Close above EMA 3.*Recorded gap.*price units below.*S2.pdf.*RSI 2 below 50/);
});
test('condition frequency separates ties with each most recent recorded failure',()=>{
 const f=sample(),r=inspect(f,'Which condition limited the result?');
 assert.match(r,/Tied most frequent sole limiter • condition 1, 2.*sole failures 3, joint failures 0.*History bar 1.*08:00.*Condition 2.*History bar 2.*07:00/);
});
test('single leading limiter measured on eligible bars',()=>{
 const f=sample(split,undefined,'Preview citation history over the last 5 closed bars');
 assert.match(inspect(f,'What held it back?'),/Most frequent sole limiter • condition 1.*sole failures 3.*sole failures 2/);
});
test('ties navigate oldest to newer and stop at boundaries',()=>{
 const f=sample();assert.match(inspect(f,'Earliest citation near miss'),/History bar 6.*03:00/);
 assert.match(inspect(f,'Previous citation near miss'),/No older tied/);
 assert.match(inspect(f,'Next citation near miss'),/History bar 5.*04:00/);
 assert.match(inspect(f,'What failed here?'),/History bar 5.*Sole limiting condition • 1/);
});
test('date-only ambiguity lists actual times and exact UTC selects the intended candle',()=>{
 const f=sample();assert.match(inspect(f,'Show history candle on 2026-01-01'),/Multiple recorded opens.*08:00.*03:00/);
 assert.match(inspect(f,'Inspect history candle at 2026-01-01 05:00 UTC'),/History bar 4.*05:00.*Sole limiting condition • 2/);
 assert.match(inspect(f,'Show history candle at 2026-01-01 05:01 UTC'),/No recorded open.*No nearest/);
});
test('drill by number reuses frozen readings even when data changes',()=>{
 const f=sample();f.bars[5].close=200;
 const r=inspect(f,'Explain history bar 4');assert.match(r,/05:00.*close 14.*Recorded gap.*RSI points above/);assert.doesNotMatch(r,/close 200/);
 assert.match(inspect(f,'Inspect history bar 22'),/Choose history bar 1 to 6/);
});
test('duplicate support counts once with both sources shown',()=>{
 const f=sample([...split,'Close > EMA(3).']);
 const r=inspect(f,'Best near miss for citation 3');assert.match(r,/Met 1 of 2.*Condition 1 • failed • citations 1, 3.*S1.pdf.*S3.pdf/);
 assert.match(inspect(f,'Near misses breakdown'),/sole failures 3, joint failures 0/);
});
test('filter by condition ranks only its own comparable boundary gaps',()=>{
 const f=sample();
 assert.match(inspect(f,'Closest near miss for condition 2'),/Smallest absolute boundary gap for condition 2.*RSI points.*Sole limiting condition • 2/);
 assert.match(inspect(f,'Smallest gap for condition 1'),/Smallest absolute boundary gap for condition 1.*price units.*Sole limiting condition • 1/);
});
test('a strict equality miss has zero measured distance and still fails',()=>{
 const f=sample([price,'RSI 2 below 100.'],[1,2,3,4,5,6,99]);
 assert.match(inspect(f,'Closest near miss for condition 2'),/0 RSI points.*Equal at the boundary.*strictly below/);
});
test('crossing misses explain actual prior state without invented distance',()=>{
 const f=sample(['Close crosses above EMA 2.',osc],[1,2,3,4,5,6,99]);
 assert.match(inspect(f,'Closest near miss for condition 1'),/No comparable numeric gap.*Previous .*Current .*Already on the requested side/);
});
test('when two conditions fail together neither becomes a sole limiter',()=>{
 const f=sample([price,'RSI 2 below 50.','RSI 3 below 40.'],[1,2,3,4,5,6,99]);
 assert.match(inspect(f,best),/Fewest failed conditions • 2.*Jointly failed conditions • 2, 3/);
 assert.match(inspect(f,'Show limiting conditions'),/No single limiter.*sole failures 0, joint failures 3/);
});
test('unknown history bars stay available for inspection but cannot rank',()=>{
 const f=sample(split,undefined,'Preview citation history');
 assert.match(inspect(f,best),/Incomplete bars excluded from ranking • 2/);
 assert.match(inspect(f,'Explain history bar 9'),/Incomplete evidence.*uncheckable.*Missing/);
});
test('unverified action lines prevent a ranked answer',()=>{
 const f=sample([price,'RSI 2 below 50.\nDelete my chart.']);
 assert.match(inspect(f,best),/No fully checked partial matches.*Delete my chart/);
 assert.match(inspect(f,'Inspect history bar 1'),/cannot be ranked.*1 uncheckable/);
});
test('all-failed and fully successful closes are not near misses',()=>{
 const f=sample([price,osc]);assert.match(inspect(f,best),/No fully checked partial matches/);
 assert.match(inspect(f,'Explain history bar 1'),/Every condition failed/);
 assert.match(inspect(f,'Explain history bar 2'),/Every condition passed/);
});
test('subset requires original ids and cannot cite excluded sources',()=>{
 const f=sample([price,'Close below EMA 3.',split[1]],undefined,'Preview citation history for citations 1 and 3 over the last 6 closed bars');
 assert.match(inspect(f,'Near misses for condition 2'),/Choose an evaluated condition • 1, 3/);
 assert.match(inspect(f,'Near misses for citation 2'),/Choose a historical citation • 1, 3/);
 assert.doesNotMatch(inspect(f,best),/S2.pdf/);
});
test('no historical approval or expired scope yields no private evidence',()=>{
 const f=group(split);assert.match(inspect(f,best),/No approved citation history/);history(f);f.now+=300000;
 assert.match(f.ask(best),/fresh private/);assert.deepEqual(f.sent,[]);
});
test('relative near misses retain the chosen filter until the overall ranking is requested',()=>{
 const f=sample();assert.match(inspect(f,'Best near miss for condition 2'),/History bar 2/);
 assert.match(inspect(f,'Previous citation near miss'),/Filtered for condition 2.*History bar 4/);
 assert.match(inspect(f,best),/History bar 1/);
});
test('targeted limiter question and existing history navigation share the same selected close',()=>{
 const f=sample();assert.match(inspect(f,'Which condition limited history bar 3?'),/History bar 3.*06:00.*Sole limiting condition • 1/);
 inspect(f,'Show history bar 4');assert.match(inspect(f,'Explain that candle'),/History bar 4.*05:00.*Sole limiting condition • 2/);
});

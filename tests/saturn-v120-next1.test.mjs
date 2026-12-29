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
function markers(lines=[price,osc],configure=()=>{}){
 const f=group(lines),panel=f.panel;f.layers=[];f.detached=[];
 Object.assign(panel,{TZ:7200,visible:()=>true,bars:()=>f.bars.map(b=>({...b,time:b.time+panel.TZ})),
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-1767225600)/3600*10})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>f.layers.push(l),detachPrimitive:l=>{f.detached.push(l);const i=f.layers.indexOf(l);if(i>=0)f.layers.splice(i,1);}}});
 configure(f);history(f);return f;
}
const stage=f=>click(f,'Preview citation markers'),apply=f=>click(f,'Confirm citation markers');
function render(f){
 const ops=[],c={};for(const k of ['save','restore','beginPath','arc','stroke','fill','fillText'])c[k]=(...args)=>ops.push([k,...args]);
 f.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context:c,mediaSize:{width:500,height:300}})});
 return ops;
}
function askMarkers(f,filter){f.ask('Preview citation markers '+filter);assert.deepEqual(f.sent,[]);return out(f);}
function labels(f){return render(f).filter(r=>r[0]==='fillText').map(r=>r[1]);}
test('inclusive UTC open range narrows before approval and cannot broaden through select all',()=>{
 const f=markers();assert.match(askMarkers(f,'from 2026-01-01 03:00 to 2026-01-01 05:00 UTC'),/2 of 3 verified matches retained.*Selected history bars • 4, 6/);
 assert.equal(f.layers.length,0);click(f,'Only this close');click(f,'All filtered closes');apply(f);assert.deepEqual(labels(f),['4','6']);
});
test('single UTC time selects the correct raw candle despite a shifted display clock',()=>{
 const f=markers();askMarkers(f,'at 2026-01-01 05:00:00 UTC');apply(f);assert.deepEqual(labels(f),['4']);
});
test('date-only selection respects UTC midnight boundaries',()=>{
 const f=markers(undefined,g=>{for(const b of g.bars)b.time-=5*3600;});
 assert.match(askMarkers(f,'on 2025-12-31'),/1 of 3 verified matches retained.*2025-12-31 22:00/);
 apply(f);assert.deepEqual(f.layers.length,1);
});
test('before and after use exclusive minute boundaries',()=>{
 const f=markers();assert.match(askMarkers(f,'before 2026-01-01 05:00'),/Selected history bars • 6\./);
 assert.match(askMarkers(f,'after 2026-01-01 05:00'),/Selected history bars • 2\./);
});
test('invalid calendar dates, unknown zones and reversed ranges disarm an older preview',()=>{
 const f=markers();stage(f);const old=f.get('Confirm citation markers');
 for(const filter of ['on 2026-02-30','on 2026-01-01 EST','between 2026-01-02 and 2026-01-01']){
  assert.match(askMarkers(f,filter),/ordered UTC range/);assert.equal(f.get('Confirm citation markers'),undefined);
 }old.onclick();assert.equal(f.layers.length,0);
});
test('a time with no verified matches does not borrow the nearest candidate',()=>{
 const f=markers();assert.match(askMarkers(f,'at 2026-01-01 04:00 UTC'),/No matching markers/);assert.equal(f.get('Confirm citation markers'),undefined);
});
test('a newly met condition requires known adjacent prior evidence in the approved window',()=>{
 const f=markers();assert.match(askMarkers(f,'where condition 1 just turned true'),/2 of 3 verified matches.*missing or nonconsecutive • 1.*preceding close .*06:00.*not met/);
 apply(f);assert.deepEqual(labels(f),['2','4']);
});
test('continued condition uses prior condition truth independently of the other rule',()=>{
 const f=markers([price,'RSI 2 above 0.']);const r=askMarkers(f,'where condition 2 stayed true');
 assert.match(r,/2 of 3 verified matches.*already met/);apply(f);assert.deepEqual(labels(f),['2','4']);
});
test('history gaps cannot manufacture transitions',()=>{
 const f=markers(undefined,g=>{for(const b of g.bars.slice(7))b.time+=3600;});
 assert.match(askMarkers(f,'where condition 1 became true'),/1 of 3 verified matches.*nonconsecutive • 2.*Selected history bars • 4/);
});
test('boundary filter uses exact price units and inclusive cutoffs',()=>{
 const f=markers();assert.match(askMarkers(f,'where condition 1 is within 2 price units'),/absolute gap 2 price units.*Selected history bars • 6/);
 apply(f);assert.deepEqual(labels(f),['6']);
});
test('combined date and RSI filter uses only the intersection',()=>{
 const f=markers();assert.match(askMarkers(f,'after 2026-01-01 05:00 UTC where condition 2 is within 25 RSI points'),/1 of 3 verified matches.*RSI points.*Selected history bars • 2/);
});
test('wrong units, out-of-scope numbers and event gaps cannot authorize a layer',()=>{
 const f=markers();assert.match(askMarkers(f,'where condition 1 is within 2 RSI points'),/uses price units/);
 assert.match(askMarkers(f,'where condition 4 stayed true'),/Choose an evaluated condition/);
 const g=markers(['Close crosses above EMA 3.',osc]);assert.match(askMarkers(g,'where condition 1 is within 2 price units'),/crossing needs two values/);assert.equal(g.layers.length,0);
});
test('marker number means history bar and details include all selected citations',()=>{
 const f=markers();stage(f);f.ask('Show citation marker 6');assert.match(out(f),/Marker 6 •/);f.ask('Why did citation marker 4 qualify?');assert.match(out(f),/Marker 4 • 2026-01-01 05:00.*recorded close 14.*Condition 1.*S1.pdf.*Condition 2.*S2.pdf/);
 assert.ok(f.get('Confirm citation markers'));apply(f);assert.equal(f.layers.length,1);
});
test('manual exclusions constrain subsequent explanation requests',()=>{
 const f=markers();stage(f);click(f,'Exclude this close');f.ask('Explain citation marker 2');assert.match(out(f),/Choose a selected history bar number • 4, 6/);
});
test('freshness distinguishes approved history age from marker approval lifetime',()=>{
 const f=markers();f.now+=40000;stage(f);f.now+=21000;f.ask('How fresh are these citation markers?');
 assert.match(out(f),/History age • 61 seconds.*Loaded closes still match.*Feed freshness unverified.*Another interval.*remaining • 9 seconds/);
 f.now+=9000;f.ask('Check marker freshness');assert.match(out(f),/Marker approval expired/);apply(f);assert.equal(f.layers.length,0);
});
test('attached markers retain evidence across navigation and changed inputs without refresh',()=>{
 const f=markers();askMarkers(f,'where condition 1 just turned true');apply(f);f.ask('Show history bar 1');const n=f.math.length;
 f.bars[5].close=100;f.ask('Show citation marker 6');assert.match(out(f),/Choose a selected history bar number • 2, 4/);f.ask('Explain citation marker 4');assert.match(out(f),/inputs changed.*Previously attached history bars • 2, 4.*Marker 4.*recorded close 14.*04:00.*not met/);
 assert.equal(f.math.length,n);assert.equal(f.layers.length,1);assert.deepEqual(f.sent,[]);
});
test('cancelled, removed and expired selections cannot answer as current markers',()=>{
 const f=markers();stage(f);click(f,'Cancel citation markers');assert.match(f.ask('Explain citation marker 2'),/Preview or attach/);
 f.ask('Preview latest citation marker');apply(f);click(f,'Undo citation markers');assert.match(f.ask('Explain citation marker 2'),/Preview or attach/);
 f.now+=300000;assert.match(f.ask('Explain citation marker 2'),/fresh private/);assert.deepEqual(f.sent,[]);
});

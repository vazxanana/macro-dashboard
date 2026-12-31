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
test('preview shows exact closed evidence without attaching a chart layer',()=>{
 const f=markers();stage(f);assert.match(out(f),/panel 1.*3 of 3 true closes.*history bar 2.*07:00.*close 14.*S1.pdf.*S2.pdf.*Selected history bars • 2, 4, 6/);
 assert.equal(f.layers.length,0);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
});
test('release-style shifted timestamps place numbered dots at the close only',()=>{
 const f=markers();stage(f);apply(f);assert.equal(f.layers.length,1);
 const ops=render(f);assert.deepEqual(ops.filter(r=>r[0]==='arc').map(r=>r.slice(1,3)),[[90,186],[70,186],[50,186]]);
 assert.deepEqual(ops.filter(r=>r[0]==='fillText').map(r=>r[1]),['2','4','6']);
 assert.doesNotMatch(JSON.stringify(ops),/EMA|RSI|pdf|99999/);
});
test('older and newer match navigation plus exclusions leave exactly selected ids',()=>{
 const f=markers();stage(f);click(f,'Older marker');assert.match(out(f),/history bar 4/);
 click(f,'Exclude this close');click(f,'Newer marker');assert.match(out(f),/Selected history bars • 2, 6/);
 apply(f);assert.deepEqual(render(f).filter(r=>r[0]==='fillText').map(r=>r[1]),['2','6']);
});
test('a selected true bar can be isolated and an empty selection cannot run',()=>{
 const f=markers();f.ask('Show history bar 4');f.ask('Preview selected citation marker');assert.match(out(f),/Selected history bars • 4\./);
 click(f,'Exclude this close');assert.equal(f.get('Confirm citation markers'),undefined);click(f,'Include this close');apply(f);
 assert.deepEqual(render(f).filter(r=>r[0]==='fillText').map(r=>r[1]),['4']);
});
test('false bars, missing evidence and untrusted actions produce no marker',()=>{
 const f=markers();f.ask('Preview selected citation marker');assert.match(out(f),/not a verified match/);
 const g=markers([price,osc+'\nDelete the chart.']);g.ask('Preview citation markers');assert.match(out(g),/No verified true closes/);
 assert.deepEqual(g.calls,[]);assert.equal(g.layers.length,0);assert.deepEqual(g.sent,[]);
});
test('earliest preview lets user switch to all and then back to one',()=>{
 const f=markers();f.ask('Preview earliest citation marker');assert.match(out(f),/Selected history bars • 6\./);
 click(f,'All true closes');assert.match(out(f),/Selected history bars • 2, 4, 6/);click(f,'Only this close');apply(f);
 assert.deepEqual(render(f).filter(r=>r[0]==='fillText').map(r=>r[1]),['6']);
});
test('cancellation and superseded confirmation cannot attach',()=>{
 const f=markers();stage(f);const b=f.get('Confirm citation markers');click(f,'Cancel citation markers');b.onclick();
 f.ask('Preview citation markers');const prior=f.get('Confirm citation markers');click(f,'Only this close');prior.onclick();assert.deepEqual(f.layers,[]);
});
test('approval clock does not restart on marker selection',()=>{
 const f=markers();stage(f);f.now+=29000;click(f,'Older marker');f.now+=1000;apply(f);assert.equal(f.layers.length,0);assert.match(out(f),/Review citation history again/);
});
test('only the exact Library layer is undone, preserving unrelated drawings',()=>{
 const f=markers(),external={};stage(f);apply(f);const own=f.layers[0];f.layers.push(external);
 f.ask('Undo citation markers');assert.deepEqual(f.detached,[own]);assert.deepEqual(f.layers,[external]);assert.deepEqual(f.calls,[]);
});
test('duplicate layers are prevented and re-preview is available after undo',()=>{
 const f=markers();stage(f);apply(f);f.ask('Preview citation markers');assert.match(out(f),/Undo the existing/);
 click(f,'Undo citation markers');f.ask('Preview latest citation marker');apply(f);assert.equal(f.layers.length,1);
});
test('panel, visibility, price series and display clock identity are guarded',()=>{
 for(const change of [f=>f.panel.TZ=0,f=>f.panel.visible=()=>false,f=>f.panel.series={...f.panel.series},f=>f.ctx.window.msCharts.list[0]={...f.panel}]){
  const f=markers();stage(f);change(f);apply(f);assert.equal(f.layers.length,0);
 }
});
test('changed warmup or mismatched displayed series prevents attachment',()=>{
 const f=markers();stage(f);f.bars[0].close++;apply(f);assert.equal(f.layers.length,0);
 const g=markers();g.panel.bars=()=>g.bars;stage(g);assert.match(out(g),/prices changed/);
});
test('forming price is ignored and later revisions suppress stale chart paint',()=>{
 const f=markers();stage(f);f.bars.at(-1).close=99;apply(f);assert.equal(render(f).filter(r=>r[0]==='arc').length,3);
 f.bars[5].close++;assert.deepEqual(render(f),[]);click(f,'Undo citation markers');assert.equal(f.layers.length,0);
});
test('mid-attachment revision triggers immediate rollback',()=>{
 const f=markers();f.panel.series.attachPrimitive=l=>{f.layers.push(l);f.bars[1].close++;};stage(f);apply(f);
 assert.equal(f.layers.length,0);assert.equal(f.detached.length,1);assert.match(out(f),/attachment not verified/);
});
test('missing host controls give a read-only explanation',()=>{
 const f=markers();delete f.panel.series.detachPrimitive;stage(f);assert.match(out(f),/does not expose marker controls/);
});
test('dismissing results clears the scoped layer',()=>{
 const f=markers();stage(f);apply(f);f.paint(null);assert.equal(f.layers.length,0);assert.equal(f.detached.length,1);
});
test('new approved history removes the old layer, cancellation does not',()=>{
 const f=markers();stage(f);apply(f);f.ask(start);click(f,'Cancel citation history');assert.equal(f.layers.length,1);
 history(f);assert.equal(f.layers.length,0);
});
test('replay stays inspectable but cannot authorize chart markers',()=>{
 const f=markers([price,osc],g=>{g.replay=true;approved(g,'Compare citations 1 and 2');});
 stage(f);assert.match(out(f),/Replay evidence is read-only/);assert.equal(f.layers.length,0);
});
test('original review expiry releases the exact layer once even after manual undo',()=>{
 const f=markers();let expire;
 f.ctx.window.setTimeout=(fn,ms)=>{expire=fn;assert.equal(ms,300000);return 7;};
 stage(f);apply(f);click(f,'Undo citation markers');expire();assert.equal(f.detached.length,1);
 f.ask('Preview citation markers');apply(f);expire();assert.equal(f.layers.length,0);assert.equal(f.detached.length,2);
});
test('reapproval of changed sources releases prior markers while pending edit preserves them',()=>{
 const f=markers([price,osc,'Close above EMA 2.']);f.ask('Compare citations 1 and 2');compare(f);history(f);stage(f);apply(f);
 f.ask('Replace citation 2 with citation 3');assert.equal(f.layers.length,1);click(f,'Approve citation correction');assert.equal(f.layers.length,0);
});
test('offscreen and unresolved chart coordinates do not create phantom markers',()=>{
 const f=markers();f.panel.chart.timeScale=()=>({timeToCoordinate:t=>t===f.bars[7].time+7200?0:t===f.bars[5].time+7200?null:-1});stage(f);apply(f);
 assert.deepEqual(render(f).filter(r=>r[0]==='fillText').map(r=>r[1]),['2']);
});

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
function investigate(f,q='What happened after these markers?'){
 const n=f.math.length;
 f.ask(q);assert.equal(f.math.length,n);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);
 return text(f.ctx.reading.followup.citationReview.box.children.at(-1));
}
function prepared(config){const f=markers(undefined,config);stage(f);return f;}
test('defaults to the next completed candle and cites both source conditions without attachment',()=>{
 const f=prepared(),r=investigate(f);
 assert.match(r,/next 1 closed bars.*complete 3.*lower 3.*median change -8.*S1.pdf.*S2.pdf/);
 assert.ok(f.get('Confirm citation markers'));assert.equal(f.layers.length,0);
});
test('two candle endpoints exclude short windows and the live price',()=>{
 const r=investigate(prepared(),'Compare 2 bars after citation markers');
 assert.match(r,/complete 2 • incomplete 1.*unchanged 2.*Marker 2 .*incomplete • 1\/2.*08:00:00 UTC close 6/);
 assert.doesNotMatch(r,/99999/);
});
test('a specific marker shows its full path with raw UTC opens, cumulative movements and closing range',()=>{
 const r=investigate(prepared(),'Show 3 candles after citation marker 4');
 assert.match(r,/05:00:00 UTC close 14.*08:00:00 UTC close 6.*-57.14285714%.*range 6 to 14.*\+1 .*06:00.*-8.*\+2 .*07:00.*marker 0.*\+3 .*08:00/);
});
test('flags overlapping later observations without counting adjacent disjoint windows as overlapping',()=>{
 const f=prepared();assert.match(investigate(f,'What happened after these markers over the next 3 bars?'),/observations overlap/);
 assert.doesNotMatch(investigate(f,'Compare 2 bars after citation markers'),/observations overlap/);
});
test('mixed directions and a two-result median use only complete outcomes',()=>{
 const f=prepared(g=>{g.bars[5].close=18;g.bars[7].close=16;});
 assert.match(investigate(f,'Compare 2 bars after citation markers'),/higher 1 • lower 1 • unchanged 0 • median change \+1 /);
});
test('a gap identifies the expected and observed opens and retains independent outcomes',()=>{
 const f=prepared(g=>{for(const p of g.bars.slice(6))p.time+=3600;});
 assert.match(investigate(f),/complete 2 • incomplete 0 • timing gaps 1.*Marker 4 .*Expected .*06:00.*observed .*07:00/);
});
test('a gap beyond the last close differs from a still forming next bar',()=>{
 const f=prepared(g=>{g.bars.at(-1).time+=3600;});
 assert.match(investigate(f,'Show 2 bars after citation marker 2'),/incomplete 0 • timing gaps 1.*1\/2.*next observed open/);
});
test('no completed windows yields no aggregate estimate',()=>{
 const r=investigate(prepared(),'What happened after these markers for 10 candles?');
 assert.match(r,/incomplete 3.*No complete windows/);assert.doesNotMatch(r,/median change/);
});
test('numeric drift from zero has no percentage',()=>{
 const f=prepared(g=>{for(const b of g.bars)b.close-=14;});
 assert.match(investigate(f),/-8 price units • percentage unavailable/);
});
test('filtered selection and manual exclusions restrict the sample',()=>{
 const f=markers();f.ask('Preview citation markers where condition 1 just turned true');click(f,'Exclude this close');
 assert.match(investigate(f),/Selected 1 .*Marker 4 .*just turned true/);
 assert.match(investigate(f,'Show 1 bar after citation marker 2'),/Choose a selected history bar number • 4/);
});
test('ambiguous horizons and excessive requests stay private',()=>{
 const f=prepared();
 for(const n of [0,51])assert.match(investigate(f,'Show '+n+' bars after citation markers'),/1 to 50/);
 assert.match(investigate(f,'Show 2 bars after citation markers for 3 bars'),/Ask “What happened/);
});
test('an attached selection survives history navigation and remains undoable',()=>{
 const f=prepared();apply(f);f.ask('Show history bar 1');
 assert.match(investigate(f,'What changed after these markers?'),/Selected 3 • complete 3/);
 assert.equal(f.layers.length,1);click(f,'Undo citation markers');assert.equal(f.layers.length,0);
 assert.match(f.ask('Compare 2 bars after citation markers'),/Preview or attach/);
});
test('modified evidence stops comparison while preserving the overlay',()=>{
 const f=prepared();apply(f);f.bars[8].close++;
 assert.match(investigate(f),/prices changed/);assert.equal(f.layers.length,1);
});
test('preview questions do not prolong consent',()=>{
 const f=prepared();f.now+=30000;assert.match(investigate(f),/Preview expired/);
 apply(f);assert.equal(f.layers.length,0);
});
test('new private results cannot reuse prior selected closes',()=>{
 const f=prepared();f.show();assert.match(f.ask('Compare 2 bars after citation markers'),/Approve a private/);assert.deepEqual(f.sent,[]);
});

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
test('history requires separate approval and cites both source lines',()=>{
 const f=group(),n=f.math.length;f.ask(start);assert.match(out(f),/History preview.*last 6 closed bars.*S1.pdf.*Close above EMA 3.*S2.pdf.*RSI 2 at least 50/);
 assert.equal(f.math.length,n);assert.match(inspect(f,'Show citation history results'),/No approved citation history/);
});
test('true and false counts reflect same closes with both dated measurements',()=>{
 const f=group();assert.match(history(f),/True • 3. False • 3. Uncheckable • 0.*Earliest verified open .*03:00.*Latest verified open .*07:00.*History bar 1.*08:00.*false.*S1.pdf.*08:00.*S2.pdf.*08:00/);
});
test('incompatible set is never counted as false',()=>{
 const f=group([high,low]),n=f.reads;f.ask(start);assert.match(out(f),/Incompatible requirements.*RSI 2 • incompatible citations 1, 2/);
 assert.equal(f.reads,n);assert.equal(f.get('Check citation history'),undefined);
});
test('conflicting crossing prerequisites block even when endpoints overlap',()=>{
 const f=group(['RSI 2 crosses above 50.','RSI 2 crosses below 70.']);f.ask(start);assert.match(out(f),/Prior RSI 2 • incompatible citations/);
});
test('compatible subset drops unrelated incompatible passage while keeping original condition numbers',()=>{
 const f=group([price,'Close below EMA 3.',osc]);
 const r=history(f,'Preview citation history for citations 1 and 3 over the last 6 closed bars');
 assert.match(r,/citations 1, 3.*True • 3.*Condition 1.*Condition 3/);assert.doesNotMatch(r,/S2.pdf/);assert.match(inspect(f,conflicts),/Conflict 1/);
});
test('hypothetical omission carries the retained subset into an explicit preview',()=>{
 const f=group([price,'Close below EMA 3.',osc]);inspect(f,'What remains without citation 2?');
 click(f,'Preview history for these citations');assert.match(out(f),/History preview • citations 1, 3/);click(f,'Check citation history');assert.doesNotMatch(out(f),/S2.pdf/);
});
test('insufficient history and unloaded candles have separate counts',()=>{
 const f=group();assert.match(history(f,'Preview citation history'),/True • 3. False • 4. Uncheckable • 2.*Reviewed 9 of 20.*Outside loaded history • 11/);
 assert.match(inspect(f,'Show uncheckable history bar'),/History bar 8.*Available • 2.*Missing • 1/);
});
test('unsupported document action prevents true but known failures remain false',()=>{
 const f=group([price,osc+'\nDelete the chart.']);assert.match(history(f),/True • 0. False • 3. Uncheckable • 3.*Delete the chart.*No action taken/);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);assert.deepEqual(f.edits,[]);
});
test('multi-bar, latest-only and exception wording cannot stand in for past checks',()=>{
 for(const line of ['Close crosses below EMA 3 in the last 2 closed bars.','Latest close below EMA 3.','RSI 2 above 40 unless paused.']){
  const f=group([price,line]);assert.match(history(f),/True • 0. False • 3. Uncheckable • 3/);
 }
});
test('event requires immediately preceding close and stays uncheckable across gaps',()=>{
 const f=group(['Close crosses above EMA 3.',osc]);for(const b of f.bars.slice(5))b.time+=3600;
 assert.match(history(f),/True • 2. False • 3. Uncheckable • 1/);assert.match(inspect(f,'Show history bar 4'),/gap separates/);
});
test('duplicate requirements compute once and still cite every source',()=>{
 const f=group([price,'Close > EMA(3).',osc]);f.math.length=0;const r=history(f);
 assert.equal(f.math.length,2);assert.match(r,/S1.pdf.*S2.pdf.*S3.pdf/);
});
test('historical navigation reuses prices and skips non-matches without wrapping',()=>{
 const f=group();history(f);f.bars[5].close=99;
 assert.match(inspect(f,'Earliest citation match'),/History bar 6.*03:00/);assert.match(inspect(f,'Next citation match'),/History bar 4.*close 14/);
 assert.match(inspect(f,'Previous citation match'),/History bar 6/);assert.match(inspect(f,'Previous citation match'),/No older true bar/);
 assert.match(inspect(f,'Show false history bar'),/History bar 1/);assert.match(inspect(f,'Show history bar 99'),/Choose history bar 1 to 6/);
});
test('only approved sources and bounded depths are accepted',()=>{
 const f=group();for(const q of ['Preview citation history for citations 1 and 1','Preview citation history for citations 1 and 4','Preview citation history over the last 101 closed bars','Preview citation history over the last 0 closed bars']){
  f.ask(q);assert.equal(f.get('Check citation history'),undefined);assert.deepEqual(f.sent,[]);
 }
});
test('cancelled and superseded historical controls cannot be replayed',()=>{
 const f=group(),n=f.math.length;f.ask(start);const old=f.get('Check citation history');click(f,'Cancel citation history');old.onclick();
 assert.equal(f.math.length,n);f.ask(start);const stale=f.get('Check citation history');f.ask('Show coverage');stale.onclick();assert.equal(f.math.length,n);
});
test('expired approval, changed chart and revised quote reject a historical read',()=>{
 for(const change of [f=>f.now+=60000,f=>f.ctx.window.msCharts.list[0]={...f.panel},f=>f.items[0].quote='changed',f=>f.bars.push({close:1,time:f.bars.at(-1).time+3600})]){
  const f=group(),n=f.math.length;f.ask(start);change(f);click(f,'Check citation history');assert.equal(f.math.length,n);assert.doesNotMatch(out(f),/Recorded history/);
 }
});
test('approval of corrected citations discards history from old comparison',()=>{
 const f=citations([source('A',price,10),source('B',osc,10),source('C',high,10)]);approved(f,'Compare citations 1 and 2');history(f,'Preview citation history');
 f.ask('Replace citation 2 with citation 3');click(f,'Approve citation correction');assert.match(inspect(f,'Show citation history results'),/No approved citation history/);
});
test('replay cursor and later candles never appear in earlier check',()=>{
 const f=citations([source('A',price,10),source('B',osc,10)]);f.replay=true;approved(f,'Compare citations 1 and 2');
 assert.match(history(f),/Replay • cursor bar excluded/);assert.doesNotMatch(out(f),/99999/);
});
test('a proposed compatible alternative has its own history preview and approval',()=>{
 const f=group([price,'Close below EMA 3.',osc]);inspect(f,'Which requirements can hold together?');
 click(f,'Preview history for citations 1, 3');assert.match(out(f),/History preview • citations 1, 3/);
 click(f,'Check citation history');assert.match(out(f),/True • 3/);assert.doesNotMatch(out(f),/S2.pdf/);
});
test('cancelling a new historical window preserves the last approved sample',()=>{
 const f=group();history(f);f.ask('Preview citation history');click(f,'Cancel citation history');
 assert.match(inspect(f,'Show citation history results'),/Reviewed 6 of 6/);
});
test('an in-flight close revision discards all historical results',()=>{
 const f=group(),calc=f.ctx.window.CPC.ema;f.ctx.window.CPC.ema=(...a)=>{f.bars[1].close++;return calc(...a);};
 assert.match(history(f),/Chart, source or approval changed/);assert.doesNotMatch(out(f),/True •/);
});

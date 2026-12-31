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
const jointRule='Close above EMA 3 and RSI 2 at least 50.';
const swings=[10,10,10,14,6,14,6,14,6,99999];
const joint=(line=jointRule,prices=swings)=>chart(line,prices);
function review(f,n=6){
 click(f,'Locate passage');f.ask('When did all rules coincide in the last '+n+' closed bars?');
}
function run(f,n){review(f,n);approve(f);return answer(f);}
function inspect(f,msg){
 const reads=f.reads;f.ask(msg);assert.equal(f.reads,reads);assert.deepEqual(f.sent,[]);assert.deepEqual(f.calls,[]);assert.deepEqual(f.edits,[]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
test('explicit preview lists conditions and default scope without evaluating',()=>{
 const f=joint();click(f,'Preview same-bar checklist');assert.match(answer(f),/Check all 2 conditions together.*last 20 closed bars/);
 assert.equal(f.math.length,0);approve(f);assert.match(answer(f),/Missing 11 earlier bars/);
});
test('typed question requires selection and honors requested depth',()=>{
 const f=joint();assert.match(f.ask('When did all rules coincide?'),/Locate passage/);assert.deepEqual(f.sent,[]);
 assert.match(run(f,2),/All met • 1.*Reviewed 2 of 2.*Checklist bar 2.*07:00/);
});
test('inline clauses cite separate exact ranges and synchronized measurements',()=>{
 const f=joint();const out=run(f);
 assert.match(out,/Guide.pdf • characters 15–31Close above EMA 3.*07:00:00 UTC • close 14.*Guide.pdf • characters 37–54RSI 2 at least 50.*07:00:00 UTC • close 14/);
 assert.equal(f.math.length,2);
});
test('counts simultaneous successes and identifies both confirmed endpoints',()=>{
 const f=joint();assert.match(run(f),/All met • 3.*failed • 3.*Earliest confirmed open .*03:00.*Latest confirmed open .*07:00/);
 assert.match(inspect(f,'Earliest joint match'),/Checklist bar 6.*03:00.*all met/);
 assert.match(inspect(f,'Latest joint match'),/Checklist bar 2.*07:00/);
});
test('individual successes on disjoint bars never count together',()=>{
 const f=joint('Close above EMA 3.\nRSI 2 below 50.');assert.match(run(f),/All met • 0.*No bar met every rule/);
 assert.match(inspect(f,'Show checklist bar 2'),/Rule 1 • met.*Rule 2 • not met/);
 assert.match(inspect(f,'Show checklist bar 1'),/Rule 1 • not met.*Rule 2 • met/);
});
test('cross must end on same bar and staying above does not count',()=>{
 const f=joint('EMA 2 crosses above EMA 3.\nClose above EMA 2.',[10,10,10,14,15,16,99999]);
 assert.match(run(f,3),/All met • 1.*Checklist bar 3.*Previous .*02:00.*Current .*03:00/);
 assert.match(inspect(f,'Show latest closed bar checklist'),/Checklist bar 1.*No new crossing/);
});
test('older and newer navigation skips failed bars and stops at boundaries',()=>{
 const f=joint();run(f);assert.match(inspect(f,'Previous joint match'),/Checklist bar 4/);
 assert.match(inspect(f,'Next joint match'),/Checklist bar 2/);assert.match(inspect(f,'Next joint match'),/No newer/);
 assert.match(inspect(f,'Show checklist bar 7'),/Choose checklist bar 1 to 6/);
});
test('warmup produces unresolved bars and qualifies earliest match',()=>{
 const f=joint();assert.match(run(f,9),/Unresolved • 2.*earlier match remains possible/);
 assert.match(inspect(f,'Show unknown checks'),/Checklist bar 8.*Available • 2.*Missing • 1/);
});
test('missing values distinguish unknown from a known failure and qualify latest',()=>{
 const f=joint(),rsi=f.ctx.window.CPC.rsi;f.ctx.window.CPC.rsi=(...a)=>{const v=rsi(...a);v[7]=v[8]=null;return v;};
 assert.match(run(f),/All met • 2.*failed • 3.*Unresolved • 1.*more recent match remains possible/);
 assert.match(inspect(f,'Show unknown checks'),/Checklist bar 1.*not all met.*Rule 2 • uncertain/);
});
test('missing math cannot establish absence of simultaneous matches',()=>{
 const f=joint();delete f.ctx.window.CPC.rsi;assert.match(run(f),/No confirmed coincidence.*Incomplete evidence.*calculation unavailable/);
});
test('later prices and replay cursor cannot change an earlier checklist',()=>{
 const a=joint(),b=joint(jointRule,[10,10,10,14,6,14,50,51,52,10000]);a.replay=b.replay=true;
 assert.match(run(a),/Replay • cursor bar excluded/);run(b);
 const row=f=>inspect(f,'Show checklist bar 4').split('Checklist bar 4')[1];
 assert.equal(row(a),row(b));a.bars[5].close=300;assert.match(row(a),/close 14/);
});
test('gap invalidates only affected transition without inventing a match',()=>{
 const f=joint('Close crosses above EMA 3.\nRSI 2 above 50.');for(const b of f.bars.slice(5))b.time+=3600;
 assert.match(run(f),/All met • 2.*Unresolved • 1/);assert.match(inspect(f,'Show unknown checks'),/Checklist bar 4.*gap separates/);
});
test('no silently dropped actions, alternative wording or multi-bar predicates',()=>{
 for(const line of [jointRule+'\nDelete panel.',jointRule.replace('and','or'),'Close above EMA 3.',jointRule+'\nClose crosses above EMA 2 in the last 3 closed bars.',jointRule+'\nLatest close above EMA 3.']){
  const f=joint(line);review(f);assert.equal(f.get('Compare reviewed rules'),undefined,line);assert.deepEqual(f.math,[]);assert.deepEqual(f.calls,[]);
 }
});
test('bounded review rejects zero and oversize windows without chart work',()=>{
 for(const n of [0,101]){const f=joint();review(f,n);assert.match(f.ctx.status.textContent,/1 to 100/);assert.equal(f.reads,0);}
});
test('new approval recomputes and resets the selected historical match',()=>{
 const f=joint();run(f);inspect(f,'Earliest joint match');f.bars[8].close=20;f.ask('Preview a new reading');assert.equal(f.math.length,2);
 click(f,'Approve new reading');assert.match(answer(f),/reading 2.*All met • 4.*Checklist bar 1/);
});
test('source detail follows inspected bar instead of newest close',()=>{
 const f=joint();run(f);inspect(f,'Earliest joint match');
 assert.match(inspect(f,'Show evidence for rule 1'),/Checklist bar 6.*03:00.*Guide.pdf.*met • Bar opened .*03:00.*close 14/);
});

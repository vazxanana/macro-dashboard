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
const split='Close above EMA 3.\nRSI 2 below 50.';
function reviewed(line=split,n=6,prices=swings){const f=joint(line,prices);run(f,n);return f;}
test('only one known failure counts, with exact source and recorded price gap',()=>{
 const f=reviewed();const r=inspect(f,'Show near misses');
 assert.match(r,/Near misses • 6.*Checklist bar 1.*08:00.*Met on this bar • 2.*Guide.pdf • characters 15–32Close above EMA 3.*close 6.*Recorded gap to EMA 3 .*price units below/);
 assert.doesNotMatch(r,/RSI 2 below|99999/);
});
test('rule-specific filter gives RSI distance in points and preserves strict direction',()=>{
 const f=reviewed();assert.match(inspect(f,'Show near misses for rule 2'),/Rule 2 alone failed on 3 bars.*Checklist bar 2.*07:00.*RSI 2 below 50.*RSI points above.*Equality alone/);
 assert.match(inspect(f,'Near misses for rule 3'),/Choose rule 1 to 2/);
});
test('threshold equality distinguishes strict miss and inclusive success',()=>{
 const f=reviewed('Close above EMA 2.\nRSI 2 below 100.',2,[1,2,3,4,5,6]);
 assert.match(inspect(f,'Latest near miss'),/Equal at the boundary.*strictly below/);
 const g=reviewed('Close above EMA 2.\nRSI 2 at most 100.',2,[1,2,3,4,5,6]);
 assert.match(inspect(g,'Show near misses'),/Near misses • 0.*No fully evaluated partial matches/);
});
test('a crossing already on the requested side is explained with the actual pair',()=>{
 const f=reviewed('Close crosses above EMA 2.\nRSI 2 above 50.',2,[1,2,3,4,5,6]);
 const r=inspect(f,'Latest near miss');assert.match(r,/Previous .*03:00.*Current .*04:00.*Already on the requested side/);assert.doesNotMatch(r,/Recorded gap/);
});
test('warmup is excluded even if another rule failed',()=>{
 const f=reviewed('Close below EMA 2.\nRSI 3 above 50.',9);
 assert.match(inspect(f,'Why did checklist bar 8 fail?'),/Incomplete bars excluded • 3.*incomplete evidence.*not met.*uncertain.*Missing • 2/);
});
test('grouped sole failures list tied counts and bar references',()=>{
 const f=reviewed();assert.match(inspect(f,'Which rule failed most often?'),/Tied most frequent sole failure • rule 1, 2.*Close above EMA 3.*3 sole failures • checklist bars 1, 3, 5.*RSI 2 below 50.*checklist bars 2, 4, 6/);
});
test('a single most frequent miss is distinct from all failures',()=>{
 const f=reviewed(split,5);assert.match(inspect(f,'Near misses by rule'),/Most frequent sole failure • rule 1.*3 sole failures.*2 sole failures/);
});
test('filtered navigation uses original bar numbers and respects sample boundaries',()=>{
 const f=reviewed();inspect(f,'Latest near miss for rule 2');
 assert.match(inspect(f,'Previous near miss for rule 2'),/Near miss 2 of 3.*Checklist bar 4/);
 assert.match(inspect(f,'Earliest near miss'),/Checklist bar 6/);assert.match(inspect(f,'Older near miss'),/No older/);
 assert.match(inspect(f,'Next near miss'),/Checklist bar 5/);assert.match(inspect(f,'Show evidence for rule 1'),/Checklist bar 5.*04:00/);
});
test('previous candle comparison separates evidence and states in chronological order',()=>{
 const f=reviewed();inspect(f,'Latest near miss');const r=inspect(f,'Compare the previous candle');
 assert.match(r,/Rule 1 • met → not met.*Earlier • .*07:00.*close 14.*Later • .*08:00.*close 6.*Rule 2 • not met → met/);
 assert.match(inspect(f,'What failed here?'),/Checklist bar 1.*Close above EMA 3/);
});
test('both sides of historical focus remain distinct even after a later data edit',()=>{
 const f=reviewed();inspect(f,'Why did bar 3 fail?');f.bars[7].close=777;
 const r=inspect(f,'Compare adjacent candles');assert.match(r,/Focus • Checklist bar 3.*Earlier • Checklist bar 4.*Later • Checklist bar 3.*Earlier • Checklist bar 3.*Later • Checklist bar 2/);
 assert.doesNotMatch(r,/close 777/);
});
test('no adjacent inference across missing intervals or past the newest approved close',()=>{
 const f=joint(split);f.bars[8].time+=3600;f.bars[9].time+=3600;run(f);inspect(f,'Latest near miss');
 assert.match(inspect(f,'Compare adjacent candles'),/Interval gap.*No adjacent comparison.*No later candle/);
});
test('uncertain prior value never becomes a confirmed change',()=>{
 const f=reviewed(split,9);inspect(f,'What failed on bar 7?');assert.match(inspect(f,'Compare prior candle'),/uncertain → not met. Change unverified/);
});
test('fewest known misses fallback identifies all failed conditions and excludes all-failed bars',()=>{
 const f=reviewed('Close above EMA 3.\nRSI 2 below 0.\nRSI 2 above 100.');
 assert.match(inspect(f,'Show near misses'),/Near misses • 0.*Fewest failures among partial matches • 2 on 3 bars.*Checklist bar 2.*RSI 2 below 0.*RSI 2 above 100/);
});
test('explicit bar explanation handles full success and invalid bar without inventing a failure',()=>{
 const f=reviewed(jointRule);assert.match(inspect(f,'Why did checklist bar 2 fail?'),/Checklist bar 2.*all met.*Met on this bar • 1, 2/);
 assert.match(inspect(f,'Why did bar 0 fail?'),/Choose checklist bar 1 to 6/);
});
test('private near-miss requests require approval and cannot leak to ordinary chat',()=>{
 const f=joint(split);assert.match(f.ask('Show near misses'),/Preview a private same-bar/);review(f);assert.match(inspect(f,'Show near misses'),/No approved reading/);
 approve(f);f.ctx.localOnly.checked=true;assert.match(f.ask('Show near misses'),/Preview a private/);assert.deepEqual(f.sent,[]);
});
test('reapproval drops old near-miss counts and refocuses on refreshed evidence',()=>{
 const f=reviewed();inspect(f,'Earliest near miss');f.bars[8].close=14;f.ask('Preview a new reading');click(f,'Approve new reading');
 assert.match(inspect(f,'Near misses for rule 2'),/reading 2.*Rule 2 alone failed on 4 bars.*Checklist bar 1/);
});
test('closest uses rule counts without ranking incompatible units',()=>{
 const f=reviewed();assert.match(inspect(f,'Which was the closest near miss?'),/All single misses tie.*Checklist bar 1/);
 assert.match(inspect(f,'Why was bar 4 a near miss?'),/Checklist bar 4.*RSI 2 below 50/);
});

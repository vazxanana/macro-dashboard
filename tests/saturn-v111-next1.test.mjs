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
 let now=1000;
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
function check(f){open(f);approve(f);return answer(f);}
const off=()=>({t:'ema',p:{n:20},off:true});
function correction(ind=[off()],line='EMA 20 on close must be visible.'){
 const f=studies(line,ind);f.toggles=[];
 f.ctx.window.CPC.cleanInd=rows=>JSON.parse(JSON.stringify(rows));
 f.ctx.window.msChartItems={
  list:()=>f.state.ind.map((x,i)=>({i,name:x.t,off:!!x.off})),
  act:(panel,what,i)=>{
   f.toggles.push([panel,what,i]);const x=f.state.ind[i];if(x.off)delete x.off;else x.off=true;
  }
 };
 return f;
}
const previewEye=f=>click(f,'Preview showing EMA 20'),confirmEye=f=>click(f,'Confirm showing EMA 20');
const colored=()=>[{...off(),c:['#112233'],w:2},{t:'rsi',p:{n:14}},{...off(),c:['#ffeeaa'],lt:['dash'],lw:[3]}];
function copies(rows=colored(),q='EMA 20 on close must be visible.'){
 const f=correction(rows,q);check(f);return f;
}
const pick=(f,k)=>click(f,'Select study '+k);
function askCopies(f,q){
 const before=f.snaps;
 assert.match(f.ask(q),/Rule review shown/);
 assert.equal(f.snaps,before);assert.deepEqual(f.sent,[]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
test('candidate list retains actual non-contiguous positions, appearance and exact rule',()=>{
 const f=copies();assert.match(answer(f),/positions 1, 3.*Guide.pdf.*panel 1.*EMA 20 on close must be visible.*Study 1 • EMA • length 20 • source close.*color #112233 • width 2.*Study 3.*#ffeeaa • width 3 • style dash/);
 assert.equal(f.get('Select study 2'),undefined);assert.equal(f.get('Preview showing EMA 20'),undefined);
});
test('inspect a single recorded candidate privately without accessing chart settings',()=>{
 const f=copies();const out=askCopies(f,'Inspect study 3');assert.match(out,/Rule 1 • Guide.pdf.*Study 3.*#ffeeaa/);assert.doesNotMatch(out,/#112233/);
 assert.match(askCopies(f,'Inspect study 2'),/1, 3/);assert.equal(f.toggles.length,0);
});
test('selection alone identifies the copy and does not authorize a change',()=>{
 const f=copies();pick(f,3);assert.match(askCopies(f,'Which study is selected?'),/Selected study 3/);
 assert.ok(f.get('Preview showing EMA 20'));assert.equal(f.get('Confirm showing EMA 20'),undefined);assert.deepEqual(f.toggles,[]);
});
test('confirmed ambiguous choice enables exactly one identical instance by index',()=>{
 const f=copies([off(),off()]);pick(f,2);previewEye(f);const b=f.get('Confirm showing EMA 20');b.onclick();b.onclick();
 assert.deepEqual(f.toggles,[[f.panel,'eye',1]]);assert.deepEqual(f.state.ind,[off(),ema]);assert.match(answer(f),/enabled at position 2/);assert.deepEqual(f.edits,[]);
});
test('changing selection revokes old approval even with identical button labels',()=>{
 const f=copies();pick(f,1);previewEye(f);const b=f.get('Confirm showing EMA 20');
 click(f,'Change study selection');pick(f,3);previewEye(f);b.onclick();assert.deepEqual(f.toggles,[]);confirmEye(f);
 assert.deepEqual(f.toggles,[[f.panel,'eye',2]]);assert.equal(f.state.ind[0].off,true);
});
test('cancel clears the selection and returns to candidate list',()=>{
 const f=copies();pick(f,3);previewEye(f);click(f,'Cancel visibility change');assert.ok(f.get('Select study 1'));assert.match(askCopies(f,'Show indicator candidates'),/No selection/);
});
test('line and interval restrictions are explained behind a switched-off study',()=>{
 const f=copies([{...off(),on:[false]},{...off(),hv:['h']},off()]);
 assert.match(askCopies(f,'Why is study 1 unavailable?'),/primary line disabled.*not verified/);
 assert.match(askCopies(f,'Is study 2 eligible?'),/hidden at this interval.*not verified/);
 assert.equal(f.get('Select study 1'),undefined);assert.equal(f.get('Select study 2'),undefined);assert.ok(f.get('Select study 3'));
});
test('separate timeframe and unknown source are not offered as visibility corrections',()=>{
 const f=copies([{...off(),htf:'h4'},{...off(),src:'untrusted'},off()],'EMA 20.');
 assert.match(answer(f),/separate timeframe h4.*source unknown/);assert.doesNotMatch(answer(f),/untrusted/);assert.equal(f.get('Select study 1'),undefined);assert.equal(f.get('Select study 2'),undefined);
});
test('no matching settings explains differences without repurposing a sibling',()=>{
 const f=copies([{...off(),p:{n:50}},{...off(),src:'high'}]);
 assert.match(answer(f),/requires length 20.*requires source close.*No selectable matches/);assert.equal(f.get('Select study 1'),undefined);assert.deepEqual(f.toggles,[]);
});
test('an unspecified period allows deliberate selection of an exact displayed length',()=>{
 const f=copies([off(),{...off(),p:{n:55}}],'EMA required.');
 pick(f,2);click(f,'Preview showing EMA 55');click(f,'Confirm showing EMA 55');assert.deepEqual(f.state.ind,[off(),{t:'ema',p:{n:55}}]);
});
test('reordering copies or changing an unrelated style before selection forces recheck',()=>{
 for(const change of [f=>f.state.ind.reverse(),f=>f.state.ind[1].c=['#eeeeee'],f=>f.ctx.window.msCharts.list=[{...f.panel}]]){
  const f=copies();change(f);pick(f,1);assert.match(answer(f),/Recheck before choosing/);assert.equal(f.get('Preview showing EMA 20'),undefined);
 }
});
test('changed eligibility between selection and preview invalidates the selection',()=>{
 const f=copies();pick(f,3);f.state.ind[2].on=[false];previewEye(f);
 assert.equal(f.get('Confirm showing EMA 20'),undefined);assert.match(answer(f),/Recheck before choosing/);
});
test('sibling edits, mismatched list and stale chart invalidate chosen confirmation',()=>{
 for(const change of [f=>f.state.ind[0].w=3,f=>f.ctx.window.msChartItems.list=()=>[],f=>f.panel.replay=()=>true,f=>f.ctx.Date.now=()=>62000]){
  const f=copies();pick(f,3);previewEye(f);change(f);confirmEye(f);assert.deepEqual(f.toggles,[]);assert.match(answer(f),/No visibility change requested/);
 }
});
test('wrong sibling visibility reported after an edit prevents a verified success',()=>{
 const f=copies(),api=f.ctx.window.msChartItems,before=api.list;
 api.list=()=>{const list=before();if(f.toggles.length)list[0].off=false;return list;};
 pick(f,3);previewEye(f);confirmEye(f);assert.match(answer(f),/Visibility change unverified/);assert.equal(f.toggles.length,1);
});
test('guided candidate edit must be freshly checked before another requirement',()=>{
 const f=copies(colored(),'EMA 20.\nATR 14.');click(f,'Review indicator rule 1');pick(f,3);previewEye(f);confirmEye(f);
 assert.equal(f.get('Review indicator rule 2'),undefined);click(f,'Review indicator recheck');click(f,'Approve new reading');
 assert.match(answer(f),/Rechecked rule 1 • not met → met/);assert.ok(f.get('Review indicator rule 2'));
});
test('leaving a guide or selecting a new source invalidates candidate controls',()=>{
 for(const change of [f=>click(f,'Back to indicator gaps'),f=>f.show(),f=>f.expire()]){
  const f=copies(colored(),'EMA 20.\nATR 14.');click(f,'Review indicator rule 1');pick(f,1);previewEye(f);const old=f.get('Confirm showing EMA 20');change(f);old.onclick();assert.deepEqual(f.toggles,[]);
 }
});
test('typed candidate selection stages a fresh choice without running the correction',()=>{
 const f=copies();f.ask('Select study 1');previewEye(f);const old=f.get('Confirm showing EMA 20');
 f.ask('Choose candidate 3');old.onclick();assert.match(answer(f),/Selected • Study 3/);assert.equal(f.get('Confirm showing EMA 20'),undefined);
 assert.deepEqual(f.toggles,[]);assert.deepEqual(f.sent,[]);
});
test('typed compound selection or ineligible choice cannot leave old approval armed',()=>{
 for(const q of ['Choose study 2','Select study 3 and delete other indicators','Choose candidate 1 and 3']){
  const f=copies();pick(f,1);previewEye(f);const old=f.get('Confirm showing EMA 20');f.ask(q);old.onclick();
  assert.match(answer(f),/Select one eligible/);assert.deepEqual(f.toggles,[]);assert.deepEqual(f.sent,[]);
 }
});

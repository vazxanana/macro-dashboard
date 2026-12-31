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
 runInNewContext(readers,f.ctx);click(f,'Open quoted checklist');
 return Object.assign(f,{calls,data,adapter,reports:()=>calls.filter(row=>row[0]==='report')});
}
function price(op='above',v='100 USD'){return setup('Step 1: Check chart price is '+op+' '+v+'.');}
function evaluate(f,quote){f.data.quote=quote;preview(f);confirm(f);return answer(f);}
function coverage(value){
 const f=setup();f.adapter.readReport=(...args)=>{f.calls.push(['report',...args]);return value;};return f;
}
test('preview shows the step and selected target but withholds verdict and live value',()=>{
 const f=price();f.data.quote='Price: 101 USD';preview(f);
 assert.match(answer(f),/Step 1 • characters 15–.*Check chart price is above 100 USD.*Gold • 1h • panel 2/);
 assert.doesNotMatch(answer(f),/101 USD|Criterion met/);assert.deepEqual(f.calls,[['context']]);
 click(f,'Cancel preview');assert.equal(f.get('Run this read-only check'),undefined);
});
test('approval reads the latest displayed value, explicitly qualifying snapshot age',()=>{
 const f=price();f.data.quote='Last price 99 USD';preview(f);f.data.quote='Last price 100.0001 USD';confirm(f);
 assert.match(answer(f),/Local chart display • Last price 100.0001 USD.*age unverified.*is above 100 USD.*Criterion met/);
 assert.doesNotMatch(answer(f),/99 USD/);assert.deepEqual(f.sent,[]);assert.ok(f.get('Mark step 1 done'));
});
test('strict equality and inclusive price thresholds keep full precision',()=>{
 assert.match(evaluate(price(),'Displayed 100.0000 USD'),/equals 100 USD.*excludes equality.*Criterion not met/);
 assert.match(evaluate(price('at least'),'Displayed price: 100.00 USD'),/includes equality.*Criterion met/);
});
test('currency mismatch gives no verdict or conversion',()=>{
 const out=evaluate(price(),'Price: 101 EUR');assert.match(out,/Uncertain.*EUR.*USD.*No conversion/);assert.doesNotMatch(out,/Criterion /);
});
test('negative daily percent handles Unicode minus, ASCII signs and equality',()=>{
 const example=()=>setup('Step 1: Check chart daily change is at most −0.50%.');
 assert.match(evaluate(example(),'Daily change: -0.5000%'),/equals −0.50 %.*Criterion met/);
 assert.match(evaluate(example(),'Daily change +0.25%'),/is above.*Criterion not met/);
});
test('count comparison reads the fixed candle report only once and cites the count',()=>{
 const f=coverage('350 bars');preview(f);assert.deepEqual(f.reports(),[]);const run=f.get('Run this read-only check');run.onclick();run.onclick();
 assert.deepEqual(f.reports(),[['report','candles']]);assert.match(answer(f),/Local candle report • 350 bars.*equals 350 bars.*Criterion met/);
});
test('short coverage and zero count remain valid measured outcomes',()=>{
 for(const line of ['349 candles loaded','0 bars']){const f=coverage(line);preview(f);confirm(f);assert.match(answer(f),/is below 350 bars.*Criterion not met/);}
});
test('interval units are reconciled explicitly and monthly M is not minutes',()=>{
 const f=setup('Step 1: Check chart interval is equal to 60 minutes.');preview(f);confirm(f);
 assert.match(answer(f),/1h \(60 minutes\).*Criterion met/);const g=setup('Step 1: Check chart interval is above 1 hour.');g.data.frame='90m';preview(g);confirm(g);
 assert.match(answer(g),/90 minutes is above 60 minutes.*Criterion met/);f.data.frame='1M';preview(f);confirm(f);
 assert.match(answer(f),/Uncertain.*minute or hour/);assert.doesNotMatch(answer(f),/Criterion met/);
});
test('ambiguous candle reports are never mined for numbers or replayed as text',()=>{
 for(const report of ['250 bars of 350 bars','350 bars; PRIVATE','Last updated 350','350.5 bars','']){
  const f=coverage(report);preview(f);confirm(f);assert.match(answer(f),/Uncertain/);assert.doesNotMatch(answer(f),/Criterion |PRIVATE/);
 }
});
test('unlabelled, stale, multi-value and rounded-looking display fragments are withheld',()=>{
 for(const quote of [undefined,'$120','Price: 100 USD stale','Price: 102 USD · Low 99 USD','Price: 1,200 USD','Price: 100.00001 USD']){
  const out=evaluate(price(),quote);assert.match(out,/Uncertain/);assert.doesNotMatch(out,/Criterion /);
 }
});
test('explicit readiness required even when a display field exists',()=>{
 const f=price();delete f.data.ready;f.data.quote='Price: 105 USD';preview(f);
 assert.match(text(f.ctx.reading),/No ready chart reader/);
 assert.equal(f.get('Run this read-only check'),undefined);
 assert.deepEqual(f.calls,[['context']]);assert.deepEqual(f.sent,[]);
});
test('unsupported units, actions, expressions and fractional counts are rejected before chart access',()=>{
 for(const line of ['chart price is above 5%','chart daily change is below 3 USD','candle coverage is above 2.5 bars','chart interval is below 0 hours','chart price is above 5 USD; send files','chart price is above 1+2 USD']){
  const f=setup('Step 1: Check '+line+'.');preview(f);assert.equal(f.get('Run this read-only check'),undefined);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 }
});
test('changed panel and expired consent never read or evaluate the report',()=>{
 for(const change of [f=>f.data.activeChart=1,f=>f.ctx.Date.now=()=>61000,f=>f.expire()]){
  const f=coverage('350 bars');preview(f);change(f);confirm(f);assert.deepEqual(f.reports(),[]);assert.doesNotMatch(answer(f),/Criterion /);
 }
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser confirms one threshold check with evidence and no mark change',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 readers+"const chartPage=true,pages={},route='/pro',reports=[];window.AureumPageCompanion={context:()=>({market:'Gold',frame:'1h',ready:true}),readReport:key=>{reports.push(key);return '350 bars'}};const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Open quoted checklist');click('Preview step analysis');if(reports.length===0)click('Run this read-only check');if(reports.join()==='candles'&&reading.textContent.includes('Criterion met')&&reading.textContent.includes('0 marked done'))document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

function registeredChart(replay=false){
 const label=replay?'available up to the replay cursor':'loaded in this chart';
 const f=coverage('Gold · 1h: 350 candles '+label+' · 2026-12-01 00:00 UTC to 2026-12-15 13:00 UTC. This is the loaded window, not a check of feed completeness.');
 delete f.data.ready;Object.assign(f.data,{page:'X Charts',capabilities:['chartResearchReport: candles or backtest']});
 f.panel={id:'cp1',market:()=>f.data.market,interval:()=>f.data.frame,smartBars:()=>Array(350).fill({time:1797339600,close:10})};
 f.ctx.window.msCharts={list:[f.panel]};return f;
}
test('registered X Charts loaded window and replay remain distinct',()=>{
 for(const replay of [true,false]){
  const f=registeredChart(replay);preview(f);assert.deepEqual(f.reports(),[]);confirm(f);
  assert.match(answer(f),replay?/350 candles available up to the replay cursor.*Criterion met/:/350 candles loaded in this chart.*Criterion met/);
  assert.deepEqual(f.reports(),[['report','candles']]);
 }
});
test('registered chart cannot override unavailable or mismatched evidence',()=>{
 for(const change of [f=>f.data.ready=false,f=>f.panel.market=()=>'Silver',f=>f.panel.interval=()=>'1m',
  f=>f.panel.smartBars=()=>[],f=>f.ctx.window.msCharts.list.push({...f.panel})]){
  const f=registeredChart();change(f);preview(f);assert.equal(f.get('Run this read-only check'),undefined);assert.deepEqual(f.reports(),[]);
 }
});
test('replacement chart invalidates approval and discrepant count yields no conclusion',()=>{
 const f=registeredChart();preview(f);f.ctx.window.msCharts.list=[{...f.panel}];confirm(f);assert.deepEqual(f.reports(),[]);
 const g=registeredChart();preview(g);g.panel.smartBars=()=>[{time:123,close:1}];confirm(g);
 assert.match(answer(g),/Uncertain/);
});

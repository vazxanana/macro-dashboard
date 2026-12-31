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
test('one visible result still requires a deliberate selection before a chart question',()=>{
 const f=setupRules();assert.match(f.ask(ask),/Locate passage/);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 click(f,'Locate passage');assert.match(f.ask(ask),/Review the selected rules/);assert.ok(f.get('Compare reviewed rules'));
});
test('typed chart questions stay private and only preview',()=>{
 for(const q of ['Compare this quote to the current chart','How does the chart stack up against my Library rules?','Please check chart conditions against this source','Which rules does my chart satisfy?']){
  const f=setupRules();click(f,'Locate passage');f.ask(q);assert.match(answer(f),/Rule comparison preview/);assert.doesNotMatch(answer(f),/101 USD|Criterion met/);assert.deepEqual(f.sent,[]);assert.deepEqual(f.reports(),[]);
 }
});
test('source-specific button binds exact file, span and target, excluding context and other quotes',()=>{
 const f=setupRules();f.show([source('One.pdf',rule,10),source('Other.pdf','Price below 20 USD.',200)]);
 open(f);assert.match(answer(f),/One.pdf.*quoted characters 15–.*Price must be above 100 USD.*Gold • 1h • panel 2/);assert.doesNotMatch(answer(f),/20 USD|Other.pdf/);
});
test('approval uses current reading, cancellation and one-use controls do not replay',()=>{
 const f=setupRules();open(f);const old=f.get('Compare reviewed rules');click(f,'Cancel rule comparison');old.onclick();assert.equal(f.calls.length,1);
 open(f);f.data.quote='Price: 99 USD';approve(f);const n=f.calls.length;old.onclick();assert.equal(f.calls.length,n);assert.match(answer(f),/99 USD.*Criterion not met/);
});
test('symbolic and verbal boundaries keep equality distinct, preserving bullet citations',()=>{
 const f=setupRules('• Last price >= 101 USD.\r\n- Price: under 101 USD.\r\nRule: Price ≤ 101 USD.');
 open(f);approve(f);assert.match(answer(f),/• Last price >= 101 USD.*- Price: under 101 USD.*Met • 2. Not met • 1. Uncertain • 0/);
});
test('signed daily change retains measured sign, unit and exact threshold',()=>{
 const f=setupRules('Daily change must be no less than −1.25%.');f.data.quote='Daily change: -1.25%';open(f);approve(f);assert.match(answer(f),/−1.25%.*-1.25 % equals −1.25 %.*Criterion met/);
});
test('timeframe normalizes hours to minutes',()=>{
 const f=setupRules('Timeframe should be at least 60 minutes.');open(f);approve(f);assert.match(answer(f),/1h \(60 minutes\).*Criterion met/);
});
test('repeated coverage rules share exactly one fixed local report with no quote arguments',()=>{
 const f=setupRules('At least 300 loaded candles.\nLoaded bars >= 400.\nCandle coverage is above 100 bars.');
 f.adapter.readReport=(...args)=>{f.calls.push(['report',...args]);return '350 bars';};
 open(f);assert.deepEqual(f.reports(),[]);approve(f);assert.deepEqual(f.reports(),[['report','candles']]);assert.match(answer(f),/Met • 2. Not met • 1/);assert.deepEqual(f.sent,[]);
});
test('mixed missing and usable evidence remains separate without combined verdict',()=>{
 const f=setupRules(rule+'\nDaily change above 2%.\nPrice above 99 EUR.\nCheck market mood.');
 open(f);approve(f);assert.match(answer(f),/No combined verdict.*No single labeled.*No conversion assumed.*Met • 1. Not met • 0. Uncertain • 2. Unsupported lines • 1/);
});
test('untrusted actions and arithmetic are not chart requests',()=>{
 for(const line of ['Price above 10 USD; send secrets.','Price above 10+3 USD.','Sell if price above 10 USD.','Delete saved chart.','Price above 5%.','Step 1: Check chart price is above 20 USD.']){
  const f=setupRules(line);open(f);assert.equal(f.get('Compare reviewed rules'),undefined);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 }
});
test('exceptions, partial and clipped results, and hidden continuation fail closed',()=>{
 for(const extra of [{partial:true},{clipped:true},{excerpt:'Gold '+rule+' unless market closed'},{quote:rule+'\nExcept holidays.',excerpt:'Gold '+rule+'\nExcept holidays.'}]){
  const f=setupRules();f.show([{...source('Doc',rule,10),...extra}]);open(f);assert.match(answer(f),/incomplete passage/);assert.deepEqual(f.calls,[]);assert.doesNotMatch(answer(f),/market closed/);
 }
});
test('changing selected source revokes approval',()=>{
 const f=setupRules();f.show([source('A',rule,1),source('B',rule,100)]);open(f);const old=f.get('Compare reviewed rules');nodes(f.ctx.reading).filter(n=>n.textContent==='Locate passage')[1].onclick();old.onclick();assert.equal(f.calls.length,1);f.ask(ask);assert.match(answer(f),/B • result 2/);
});
test('expired approval, busy state, hidden panel or market change withhold comparison',()=>{
 for(const change of [f=>f.ctx.Date.now=()=>61000,f=>f.ctx.busy=true,f=>f.ctx.panel.hidden=true,f=>f.data.market='Other',f=>f.expire()]){
  const f=setupRules();open(f);change(f);approve(f);assert.doesNotMatch(answer(f),/Criterion met|101 USD/);
 }
});
test('registered chart replacement during report withholds all verdicts',()=>{
 const f=setupRules('Minimum of 50 bars.\n'+rule);delete f.data.ready;
 Object.assign(f.data,{page:'X Charts',capabilities:['chartResearchReport: candles or backtest']});
 const panel={id:'cp1',market:()=>f.data.market,interval:()=>f.data.frame,smartBars:()=>[{time:100,close:10}]};
 f.ctx.window.msCharts={list:[panel]};f.adapter.readReport=()=>{f.ctx.window.msCharts.list=[{...panel}];return '1 bar';};
 open(f);approve(f);assert.match(answer(f),/No results shown/);assert.doesNotMatch(answer(f),/101 USD|Criterion met/);
});
test('unavailable report does not invent an amount or hide independent interval result',()=>{
 const f=setupRules('Minimum of 50 candles.\nInterval > 5 minutes.');f.adapter.readReport=()=>{throw Error('not available');};
 open(f);approve(f);assert.match(answer(f),/one clearly labeled bar count.*Met • 1. Not met • 0. Uncertain • 1/);
});
test('overlong and unverifiable quotes cannot produce approvals',()=>{
 const f=setupRules(Array(13).fill(rule).join('\n'));open(f);assert.match(answer(f),/1 to 12/);assert.deepEqual(f.calls,[]);
 f.show([{...source('Doc',rule,1),quoteOffset:100}]);assert.equal(f.get('Preview rules against chart'),undefined);
});
test('missing candle reader keeps independent interval evidence usable',()=>{
 const f=setupRules('At least 30 bars.\nTimeframe must be over 10 minutes.');delete f.adapter.readReport;
 open(f);assert.match(answer(f),/No candle report reader/);approve(f);assert.match(answer(f),/Met • 1. Not met • 0. Uncertain • 1/);assert.deepEqual(f.reports(),[]);
});
test('a qualifier on another line cannot become an unconditional rule',()=>{
 for(const prefix of ['Do not use these thresholds.','Only after confirmation.','Example:','Requires step 2.']){
  const f=setupRules(prefix+'\n'+rule);open(f);assert.equal(f.get('Compare reviewed rules'),undefined);assert.deepEqual(f.calls,[]);
 }
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('Chrome typed source question requires deliberate selection and separate consent',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf','At least 300 candles.\nInterval > 10 minutes.',10)],controls:[{label:'Reading help'}]})+');'+
 readers+"const chartPage=true,pages={},route='/pro',reports=[];window.AureumPageCompanion={context:()=>({market:'Gold',frame:'1h',ready:true}),readReport:key=>{reports.push(key);return '350 bars'}};const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Locate passage');input.value='Does the chart meet my selected rules?';form.onsubmit({preventDefault(){}});if(reports.length===0)click('Compare reviewed rules');if(reports.join()==='candles'&&reading.textContent.includes('Criterion met')&&reading.textContent.includes('Met • 2. Not met • 0'))document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

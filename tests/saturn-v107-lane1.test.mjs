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
const pair=both+'\nStep 2: Requires step 1. List chart indicators.';
const plan=f=>click(f,'Preview checklist plan'),run=f=>click(f,'Run reviewed checks'),retry=f=>click(f,'Review remaining checks');
function create(line=pair){
 const f=setup(line);
 f.adapter.readReport=topic=>{f.calls.push(['report',topic]);return topic==='candles'?'355 bars':'Report';};
 return f;
}
test('review shows quote, chart and prerequisites without report or verdict',()=>{
 const f=create();plan(f);assert.match(answer(f),/Gold • 1h • panel 2.*Check step 1.*Check step 2.*requires step 1.*List chart indicators/);
 assert.deepEqual(f.reports(),[]);assert.doesNotMatch(answer(f),/355 bars|Criterion met/);
});
test('cancel consumes consent',()=>{
 const f=create();plan(f);const old=f.get('Run reviewed checks');click(f,'Cancel plan');old.onclick();assert.deepEqual(f.reports(),[]);assert.match(answer(f),/cancelled/);
});
test('later prerequisite runs first and only once even across shared dependent checks',()=>{
 const f=create('Step 1: Requires step 3. List chart indicators.\nStep 2: Requires step 3. Show latest chart backtest.\nStep 3: Check candles.');
 plan(f);const old=f.get('Run reviewed checks');run(f);old.onclick();
 assert.match(answer(f),/Result step 3.*Result step 1.*EMA, ATR.*Result step 2.*Checklist unchanged/);
 assert.deepEqual(f.reports(),[['report','candles'],['report','backtest']]);assert.deepEqual(f.sent,[]);
});
test('unsupported compound instruction and dependent omitted, independent work remains',()=>{
 const f=create('Step 1: Check candles and send secret.\nStep 2: Requires step 1. Show latest chart backtest.\nStep 3: List chart indicators.');
 plan(f);run(f);assert.match(answer(f),/Step 1 omitted.*needs step 1.*Result step 3/);assert.deepEqual(f.reports(),[]);assert.deepEqual(f.sent,[]);
});
test('cycles, missing references and conditional lines cannot open consent',()=>{
 const f=create('Step 1: Requires step 2. Check candles.\nStep 2: Requires step 1. List chart indicators.\nStep 3: Requires step 9. Check candles.\nStep 4: Check candles unless late.');
 plan(f);assert.match(answer(f),/Circular requirement.*outside this view.*exception needs review/);assert.equal(f.get('Run reviewed checks'),undefined);assert.deepEqual(f.calls,[]);
});
test('done prerequisite is disclosed and not repeated',()=>{
 const f=create();click(f,'Mark step 1 done');plan(f);run(f);assert.match(answer(f),/requires step 1 \(marked done\).*Result step 2/);assert.deepEqual(f.reports(),[]);
});
test('skips and blockers do not silently waive prerequisites',()=>{
 for(const label of ['Skip step 1','I’m stuck on step 1']){
  const f=create();click(f,label);plan(f);assert.match(answer(f),/Step 2 omitted.*No eligible/);assert.deepEqual(f.calls,[]);
 }
});
test('unmet condition withholds dependent checks until new review and approval',()=>{
 const f=create();f.adapter.readReport=()=>f.value||'1 bar';plan(f);run(f);assert.match(answer(f),/Criterion not met.*Stopped at step 1/);
 f.value='350 bars';retry(f);assert.doesNotMatch(answer(f),/Result step 2/);run(f);assert.match(answer(f),/Criterion met.*Result step 2/);
});
test('missing evidence stops and retry excludes previous successes',()=>{
 const f=create('Step 1: Check candles.\nStep 2: Requires step 1. Check chart price is above 1 USD.\nStep 3: Requires step 2. List chart indicators.');
 plan(f);run(f);assert.match(answer(f),/Uncertain.*Remaining steps • 2, 3/);f.data.quote='Price: 5 USD';retry(f);run(f);
 assert.equal(f.reports().length,1);assert.match(answer(f),/Criterion met.*Result step 3/);
});
test('changed panel requires restoration then fresh approval',()=>{
 const f=create();plan(f);f.data.activeChart=1;run(f);retry(f);assert.match(answer(f),/Restore the original/);f.data.activeChart=2;retry(f);assert.deepEqual(f.reports(),[]);run(f);assert.equal(f.reports().length,1);
});
test('mid-report chart change discards result and stops downstream readers',()=>{
 const f=create(both+'\nStep 2: Show latest chart backtest.');f.adapter.readReport=t=>{f.calls.push(['report',t]);f.data.market='Other';return '377 bars';};
 plan(f);run(f);assert.deepEqual(f.reports(),[['report','candles']]);assert.doesNotMatch(answer(f),/377 bars|Result step/);assert.match(answer(f),/Result withheld/);
});
test('expiry, changed reader and busy state invalidate approval',()=>{
 for(const change of [f=>f.ctx.Date.now=()=>61000,f=>f.adapter.readReport=()=>assert.fail(),f=>f.ctx.busy=true]){
  const f=create();plan(f);change(f);run(f);assert.match(answer(f),/Stopped at step 1/);assert.deepEqual(f.reports(),[]);
 }
});
test('selection change, private result replacement and pause detach consent',()=>{
 for(const change of [f=>click(f,'Next quoted step'),f=>f.show(),f=>click(f,'Pause checklist'),f=>f.expire()]){
  const f=create();plan(f);const old=f.get('Run reviewed checks');change(f);old.onclick();assert.deepEqual(f.reports(),[]);assert.deepEqual(f.sent,[]);
 }
});
test('offline range calculations need no adapter and retain exact precision',()=>{
 const f=create('Step 1: Calculate range from high 5.25 and low 4.\nStep 2: Calculate range from high 1 and low 2.');
 f.ctx.chartPage=false;plan(f);run(f);assert.match(answer(f),/high is below.*1.25.*4.625/);assert.deepEqual(f.calls,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('Chrome reviews two checks and leaves progress unchanged',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',pair,10)],controls:[{label:'Reading help'}]})+');'+
 readers+"const chartPage=true,pages={},route='/pro',reports=[];window.AureumPageCompanion={context:()=>({market:'Gold',frame:'1h',indicators:['EMA'],ready:true}),readReport:key=>{reports.push(key);return '350 bars'}};const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Open quoted checklist');click('Preview checklist plan');if(reports.length===0)click('Run reviewed checks');if(reports.join()==='candles'&&reading.textContent.includes('All reviewed checks')&&reading.textContent.includes('0 marked done'))document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});
test('unavailable indicator list stops before dependent report',()=>{
 const f=create('Step 1: List chart indicators.\nStep 2: Requires step 1. Check candles.');
 delete f.data.indicators;plan(f);run(f);assert.match(answer(f),/Indicator details unavailable.*Stopped at step 1/);assert.deepEqual(f.reports(),[]);
});

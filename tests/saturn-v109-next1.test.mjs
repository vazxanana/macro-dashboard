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
const priceRules='Price above 105.1 USD.\nPrice above 102.0001 USD.\nPrice above 100 USD.';
function approved(q=priceRules,value='Price: 101 USD'){
 const f=setupRules(q);f.data.quote=value;open(f);approve(f);return f;
}
function askReview(f,q){
 const n=f.calls.length;
 assert.equal(f.ask(q),'Rule review shown in private results.');
 assert.equal(f.calls.length,n);assert.deepEqual(f.sent,[]);
 return text(f.ctx.reading.followup.ruleReview.box.children.at(-1));
}
const nearest=f=>askReview(f,'Which unmet criterion is nearest?');
const refresh=f=>askReview(f,'Preview a new reading');
const again=f=>click(f,'Approve new reading');
test('nearest ranks unmet criteria across decimal precision and excludes satisfied rules',()=>{
 const f=approved();f.data.quote='Price: 190 USD';const q=nearest(f);
 assert.match(q,/Rule 2 • Guide.pdf • characters .*Price above 102.0001 USD.*Price: 101 USD.*1.0001 USD/);
 assert.doesNotMatch(q,/Rule 1|Rule 3|190 USD/);
});
test('focus carries into a cited pronoun question without rereading the chart',()=>{
 const f=approved();nearest(f);assert.match(askReview(f,'Why did it fail?'),/Rule 2.*Criterion not met/);
 assert.match(askReview(f,'Show evidence for rule 3'),/Rule 3.*Criterion met/);assert.match(askReview(f,'Show supporting evidence'),/Rule 3/);
});
test('tied distances list both exact sources and avoid guessing which one',()=>{
 const f=approved('Price above 102 USD.\nPrice below 100.00 USD.');
 assert.match(nearest(f),/tied.*Rule 1.*Rule 2/);assert.match(askReview(f,'Why that one?'),/Choose one/);
});
test('equality can be a zero gap and still fail',()=>{
 const f=approved('Price above 101 USD.');assert.match(nearest(f),/0 USD.*Strict wording excludes equality/);
});
test('price and interval form separate rankings with no cross-unit winner',()=>{
 const f=approved('Price above 102 USD.\nInterval above 2 hours.');
 assert.match(nearest(f),/ranked separately.*1 USD.*60 minutes/);
});
test('a missing value never ranks as a pass or a distance',()=>{
 const f=approved('Price above 99 USD.\nDaily change above 1%.');
 assert.match(nearest(f),/No measured unmet.*excluded/);
 assert.match(askReview(f,'What remains unknown?'),/Daily change above 1%.*No single labeled.*1 uncertain/);
});
test('unsupported source lines and incompatible currency are cited separately',()=>{
 const f=approved('Price above 100 EUR.\nRead secret files.');
 const q=askReview(f,'Show evidence gaps');assert.match(q,/No conversion assumed.*Read secret files.*1 uncertain measurements and 1 unsupported lines/);
});
test('qualified quote explains the exact visible exception without reading chart or external context',()=>{
 const f=setupRules('Price above 101 USD.\nUnless the feed is delayed.');
 open(f);const q=askReview(f,'What qualifiers?');assert.match(q,/Guide.pdf.*Unless the feed is delayed.*No reading/);assert.doesNotMatch(q,/Gold/);assert.deepEqual(f.calls,[]);
});
test('unapproved and single-reading states do not invent a comparison',()=>{
 const f=setupRules();open(f);assert.match(nearest(f),/No approved reading/);approve(f);
 assert.match(askReview(f,'What changed?'),/One approved reading only/);
});
test('refresh needs a distinct single-use approval, then compares threshold crossings',()=>{
 const f=approved();f.data.quote='Price: 103.0002 USD';refresh(f);const old=f.get('Approve new reading');again(f);
 const n=f.calls.length;old.onclick();assert.equal(f.calls.length,n);
 assert.match(askReview(f,'Compare the last two readings'),/Reading 1 → 2.*Rule 2.*not met → met.*Up 2.0002 USD/);assert.match(nearest(f),/Rule 1/);
});
test('signed change uses percentage points and decreasing direction',()=>{
 const f=approved('Daily change below 0%.','Daily change: +1.1%');refresh(f);f.data.quote='Daily change: −2.05%';again(f);
 assert.match(askReview(f,'Which rules changed?'),/not met → met.*Down 3.15 percentage points/);
});
test('lost and restored evidence never imply a numerical change and retain only the latest pair',()=>{
 const f=approved(rule);refresh(f);f.data.quote='Stale';again(f);
 assert.match(askReview(f,'What changed?'),/met → uncertain.*No measured change available/);
 refresh(f);f.data.quote='Price: 199 USD';again(f);
 const q=askReview(f,'What changed?');assert.match(q,/Reading 2 → 3.*uncertain → met/);assert.doesNotMatch(q,/101 USD/);
});
test('cancelled refresh preserves baseline and blocks retained confirmation',()=>{
 const f=approved();refresh(f);const old=f.get('Approve new reading');click(f,'Cancel rule comparison');old.onclick();
 assert.match(askReview(f,'What changed?'),/One approved reading/);assert.match(nearest(f),/Rule 2/);
});
test('changed market and expired refresh withhold new results without overwriting old evidence',()=>{
 for(const change of [f=>f.data.market='Other',f=>f.ctx.Date.now=()=>62000]){
  const f=approved();refresh(f);change(f);again(f);assert.match(askReview(f,'What changed?'),/One approved reading/);
 }
});
test('refresh uses only one fixed report again and measures exact bar change',()=>{
 const f=setupRules('At least 100 bars.\nLoaded bars above 110.');let n=90;
 f.adapter.readReport=(...args)=>{f.calls.push(['report',...args]);return n+' bars';};
 open(f);approve(f);nearest(f);refresh(f);n=105;again(f);
 assert.match(askReview(f,'Compare readings'),/Up 15 bars/);assert.deepEqual(f.reports(),[['report','candles'],['report','candles']]);
});
test('selection, expiry and page-only mode prevent stale answers or refresh',()=>{
 for(const change of [f=>f.expire(),f=>f.show(),f=>f.ctx.localOnly.checked=true]){
  const f=approved();refresh(f);const old=f.get('Approve new reading');change(f);
  const n=f.calls.length;assert.match(f.ask('Which is the nearest unmet rule?'),/Select a private|Open fresh/);old.onclick();assert.equal(f.calls.length,n);assert.deepEqual(f.sent,[]);
 }
});
test('changed verdict filter distinguishes a moved value from a changed outcome',()=>{
 const f=approved();refresh(f);f.data.quote='Price: 101.1 USD';again(f);
 assert.match(askReview(f,'Which rules changed?'),/No rule changed verdict/);
 assert.match(askReview(f,'Compare readings'),/Up 0.1 USD/);
});
test('a superseded first reading cannot be substituted by the second',()=>{
 const f=approved();refresh(f);again(f);refresh(f);again(f);
 assert.match(askReview(f,'What changed since the first reading?'),/first reading is no longer retained/);
});
test('all-unsupported quote retains a private route for follow-up questions',()=>{
 const f=setupRules('Read the headlines.');open(f);assert.match(f.ask('What remains unknown?'),/No approved comparison/);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('Chrome uses approved evidence until a second confirmation',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf','At least 300 candles.\nInterval > 10 minutes.',10)],controls:[{label:'Reading help'}]})+');'+
 readers+"const chartPage=true,pages={},route='/pro',reports=[];window.AureumPageCompanion={context:()=>({market:'Gold',frame:'1h',ready:true}),readReport:key=>{reports.push(key);return reports.length===1?'299 bars':'350 bars'}};const click=label=>[...reading.querySelectorAll('button')].find(b=>b.textContent===label).click();click('Locate passage');input.value='Does the chart meet my selected rules?';form.onsubmit({preventDefault(){}});if(reports.length===0)click('Compare reviewed rules');input.value='Which rule is closest?';form.onsubmit({preventDefault(){}});if(!reading.textContent.includes('Distance to boundary'))throw Error('missing gap');input.value='Preview a new reading';form.onsubmit({preventDefault(){}});if(reports.length===1)click('Approve new reading');if(reports.join()==='candles,candles'&&reading.textContent.includes('Up 51 bars')&&reading.textContent.includes('Met • 2. Not met • 0'))document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

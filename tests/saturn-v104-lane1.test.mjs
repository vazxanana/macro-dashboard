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
const both='If load is above 5 kg and count is at least 2, then close gate.';
function run(q,rule=both){const f=one(rule);f.ask(q);assert.deepEqual(f.sent,[]);return answer(f);}
const ask='Does this rule apply if ';
function begin(values='load is 5 kg and count is 2'){
 const f=one(both);f.ask(ask+values);return f;
}
function turn(f,q){f.ask(q);assert.deepEqual(f.sent,[]);return answer(f);}
const start=()=>{const f=one(both);turn(f,'Walk me through this rule');return f;};
test('initial prompt lists required fields but asks one precise question',()=>{
 const f=start();assert.match(answer(f),/Still missing • load, count.*What is load\? Enter a nonnegative value in kg.*above 5 kg/);
});
test('short answers fill only the current prompt and explain decisive input',()=>{
 const f=start();assert.match(turn(f,'6 kg'),/remaining input determines.*What is count\? Enter a nonnegative whole number/);
 assert.match(turn(f,'2'),/6kg.*count • 2.*Your example meets/);
});
test('a failed clause explains why missing input alone cannot rescue the example',()=>{
 const f=begin('load is 4 kg');assert.match(turn(f,'Which missing inputs matter?'),/Already failed • 1 \(load\).*No remaining answer alone.*Uncertain/);
 assert.match(turn(f,'correct load to 7 kg'),/remaining input determines/);
});
test('deferral changes the question without inventing a value',()=>{
 const f=start();assert.match(turn(f,"I don't know"),/No value assumed.*What is count/);
 assert.match(turn(f,'3'),/Still missing • load\..*What is load/);assert.match(turn(f,'7 kg'),/Your example meets/);
});
test('explicit name and colon permit out-of-order answers',()=>{
 const f=start();assert.match(turn(f,'count: 3'),/Updated count.*What is load/);assert.match(turn(f,'load is 8 kg'),/Your example meets/);
});
test('a correction to the last answer does not fill the next prompt',()=>{
 const f=start();turn(f,'4 kg');assert.match(turn(f,'I meant 7 kg'),/Updated load • 4kg → 7kg.*Still missing • count/);
 assert.match(turn(f,'my answer is 3'),/7kg.*count • 3.*Your example meets/);
});
test('invalid units and fractional replies leave the pending answer open',()=>{
 const f=start();assert.match(turn(f,'4 km'),/Invalid correction/);turn(f,'6 kg');assert.match(turn(f,'1.5'),/whole number.*Invalid correction/);
 assert.match(turn(f,'2'),/6kg.*Your example meets/);
});
test('ask about a specific earlier field then replace only that answer',()=>{
 const f=begin('load is 7 kg and count is 3');assert.match(turn(f,'Ask me about the first input'),/What is load/);
 assert.match(turn(f,'4 kg'),/count • 3.*Updated load.*is not met/);
});
test('forgetting a single field is reversible without losing its sibling',()=>{
 const f=begin();assert.match(turn(f,'forget count'),/Removed the value for count.*5kg.*Still missing • count/);
 assert.match(turn(f,'undo'),/Restored.*5kg.*count • 2/);
});
test('unassigned numeric replies cannot override a completed example',()=>{
 const f=begin();assert.match(turn(f,'9 kg'),/No value was assigned/);assert.match(turn(f,'what is missing?'),/5kg.*No missing inputs/);
});
test('a new source or expired walkthrough cannot receive a stale answer',()=>{
 const f=fixture();f.show([source('A',both,10),source('B',both,100)]);f.ask('compare displayed passages one and two');f.ask('open source a');
 turn(f,'walk me through this rule');turn(f,'8 kg');f.ask('open source b');
 assert.equal(f.ctx.reading.followup.guidedReply('2'),false);assert.doesNotMatch(turn(f,'walk me through this rule'),/8kg/);
 f.expire();assert.match(f.ask('6 kg'),/fresh/);assert.equal(f.ctx.reading.followup.hasRule(),false);assert.deepEqual(f.sent,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser accepts two guided answers and preserves the citation',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "input.value='Walk me through this rule';form.requestSubmit();input.value='6 kg';form.requestSubmit();input.value='2';form.requestSubmit();const cite=[...reading.querySelectorAll('button')].find(b=>b.textContent==='Go to cited quote');cite.click();if(reading.textContent.includes('Your example meets')&&document.activeElement.tagName==='MARK'&&!input.value)document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

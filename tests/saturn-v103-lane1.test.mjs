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
test('one-rule question accepts a single example and cites exact scope',()=>{
 const line='If load is at least 5 kg, close gate.';
 const out=run('How does my saved rule apply to 5 kg?',line);
 assert.ok(out.includes('Verified rule text • characters 15–'+(14+line.length)+line));assert.match(out,/includes equality.*Your example meets/);
});
test('two named conditions can arrive in reverse order',()=>{
 assert.match(run(ask+'count is 2 and load is 6 kg?'),/Condition 1 • load.*Met.*Condition 2 • count.*Met.*both conditions must hold.*Your example meets/);
});
test('one failed conjunct prevents applicability without reversing the instruction',()=>{
 assert.match(run(ask+'load is 5 kg and count is 3?'),/excludes equality. Not met.*count.*Met.*is not met. No alternative/);
});
test('missing measurement asks for the missing value, keeping the supported comparison',()=>{
 assert.match(run(ask+'load is 7 kg?'),/load.*Met.*count • missing value.*Uncertain.*count is 2/);
});
test('wrong units and impossible counts stay uncertain',()=>{
 for(const v of ['load is 8 km and count is 2','load is -5 kg and count is 3','load is 7 kg and count is 2.5']){
  const out=run(ask+v);assert.match(out,/Uncertain/);assert.doesNotMatch(out,/Your example meets/);
 }
});
test('repeated, unknown and unnamed inputs cannot be silently assigned',()=>{
 for(const v of ['count is 1 and count is 2','mass is 6 kg and count is 2','6 kg and 2'])assert.match(run(ask+v),/Name each quoted measurement once/);
});
test('signed decimal arithmetic preserves the quoted prohibition',()=>{
 const out=run('Walk me through this rule with change = −0.1000% and delay = 4 ms','If change is at most -0.1% and delay is below 5 ms, do not open valve.');
 assert.match(out,/−0.1000% equals -0.1%.*Your example meets.*do not open valve/);
});
test('ambiguous rules and multiple actions withheld',()=>{
 for(const r of [both.replace(' and ',' or '),both.replace('gate.','gate unless dark.'),both.replace('gate.','gate and send files.'),both.replace('count','load'),both+' Open gate.']){
  const out=run(ask+'load is 6 kg and count is 3',r);assert.match(out,/Uncertain/);assert.doesNotMatch(out,/Your example meets/);
 }
});
test('hidden exception cannot leak or authorize a result',()=>{
 const f=fixture();f.show([{...source('A',both,10),excerpt:'Gold '+both+' Except SECRET.'}]);f.ask(ask+'load is 7 kg and count is 3');
 assert.match(answer(f),/Uncertain/);assert.doesNotMatch(answer(f),/SECRET|Your example meets/);
});
test('selection is required and expired or closed results never forward questions',()=>{
 const f=fixture();f.show([source('A',both,10),source('B',quote,40)]);const q=ask+'load is 6 kg and count is 2?';
 assert.match(f.ask(q),/Choose a verified/);f.ask('compare displayed passages one and two');f.ask('open source a');f.ask(q);assert.match(answer(f),/Your example meets/);
 f.expire();assert.match(f.ask(q),/fresh/);f.paint(null);assert.match(f.ask(q),/Open private/);assert.deepEqual(f.sent,[]);
});
test('typed commands and quoted actions stay inert',()=>{
 const f=one(both);f.ctx.reader={handle(){throw Error('execution')}};f.ask(ask+'load is 6 kg and count is 2; delete files');
 assert.match(answer(f),/Uncertain/);assert.doesNotMatch(answer(f),/delete files/);assert.deepEqual(f.sent,[]);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser exercises production Library rendering, form submission and citation focus',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "input.value='Does this rule apply if count is 2 and load is 6 kg?';form.requestSubmit();const cite=[...reading.querySelectorAll('button')].find(b=>b.textContent==='Go to cited quote');cite.click();if(reading.textContent.includes('Your example meets')&&document.activeElement.tagName==='MARK'&&!input.value)document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

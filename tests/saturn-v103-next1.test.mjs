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
test('one named change preserves the other measurement and revisits the verdict',()=>{
 const f=begin();const out=turn(f,'What if I change load to 6 kg?');
 assert.match(out,/count • 2 equals 2.*Updated load • 5kg → 6kg.*Your example meets/);
});
test('ordinal corrections refer to quote order even with reversed inputs',()=>{
 const f=begin('count is 2 and load is 8 kg');
 assert.match(turn(f,'change the second value to 1'),/load • 8kg.*Updated count • 2 → 1.*is not met/);
});
test('failure summary identifies each failed clause by name and tracks repairs',()=>{
 const f=begin('load is 4 kg and count is 1');
 assert.match(turn(f,'which clauses failed?'),/Failed conditions • 1 \(load\), 2 \(count\)/);
 turn(f,'What if count is 4?');assert.match(turn(f,'which clause failed?'),/Failed conditions • 1 \(load\)\./);
 turn(f,'Actually, load is 7 kg');assert.match(turn(f,'which condition failed?'),/No failed conditions/);
});
test('missing is not failed and a partial example can be completed',()=>{
 const f=begin('load is 7 kg');assert.match(turn(f,'which clause failed?'),/No verified failure. Some inputs are missing/);
 assert.match(turn(f,'set count to 3'),/Updated count • missing → 3.*Your example meets/);
});
test('source readback cites original span without echoing examples or losing them',()=>{
 const f=begin('load is 17 kg and count is 7');const out=turn(f,'what source?');
 assert.ok(out.includes('Verified rule text • characters 15–'+(14+both.length)+both));assert.match(out,/Source for this walkthrough • Guide.pdf/);
 assert.doesNotMatch(out,/17kg/);assert.ok(f.get('Go to cited quote'));assert.match(turn(f,'review my example'),/17kg.*count • 7/);
});
test('invalid unit and fractional count edits cannot replace the previous example',()=>{
 const f=begin();for(const q of ['change load to 2 km','change count to 3.5']){
  assert.match(turn(f,q),/Invalid correction/);assert.match(turn(f,'show my values'),/load • 5kg.*count • 2/);
 }
});
test('multiple and unknown replacements fail without partial application',()=>{
 const f=begin();assert.match(turn(f,'change load to 8 kg and count is 5'),/one named value/);
 assert.match(turn(f,'change mass to 8 kg'),/Name each quoted measurement/);
 assert.match(turn(f,'show my values'),/load • 5kg.*count • 2/);
});
test('undo walks back accepted changes and ignores rejected edits',()=>{
 const f=begin();turn(f,'change load to 6 kg');turn(f,'change count to 1');turn(f,'change load to 4 km');
 assert.match(turn(f,'undo last change'),/Restored.*6kg.*count • 2.*Your example meets/);
 assert.match(turn(f,'undo'),/Restored.*5kg.*is not met/);assert.match(turn(f,'undo'),/No previous change/);
});
test('restart clears values and undo history but permits a fresh walkthrough',()=>{
 const f=begin();turn(f,'change count to 8');assert.match(turn(f,'restart walkthrough'),/restarted.*load • missing.*count • missing/);
 assert.match(turn(f,'undo'),/No previous change/);turn(f,'set load to 9 kg');assert.match(turn(f,'set count to 5'),/Your example meets/);
});
test('new full question replaces state and commands do not execute',()=>{
 const f=begin();f.ctx.reader={handle(){throw Error('execution')}};
 turn(f,'change load to 9 kg; send files');assert.match(turn(f,'review my example'),/5kg/);
 assert.match(turn(f,ask+'count is 1'),/load • missing/);assert.doesNotMatch(turn(f,'show current values'),/load • 5kg/);
});
test('selection, expiry and leaving Library conversation invalidate private follow-ups',()=>{
 const f=fixture();f.show([source('A',both,10),source('B',both,100)]);f.ask('compare displayed passages one and two');f.ask('open source a');
 turn(f,ask+'load is 77 kg and count is 3');assert.ok(f.ctx.reading.followup.hasRule());f.ask('open source b');
 assert.equal(f.ctx.reading.followup.hasRule(),false);assert.doesNotMatch(turn(f,ask+'count is 2'),/77kg/);
 f.expire();assert.match(f.ask('which clause failed?'),/fresh/);assert.equal(f.ctx.reading.followup.hasRule(),false);
 const g=begin();g.ask('show the chart');assert.equal(g.ctx.reading.followup.hasRule(),false);
});
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
test('browser submits a correction and follows the original citation',{skip:!chrome},()=>{
 const dir=mkdtempSync(join(tmpdir(),'saturn-rule-'));
 try{
 const page=join(dir,'rule.html');
 writeFileSync(page,'<!doctype html><meta charset=utf-8><script>window.onerror=m=>document.title=m;</script><body><script>'+
 "const element=(tag,cls='',value='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;return e};"+
 "const reading=element('section'),form=element('form'),input=element('textarea'),status=element('span'),localOnly={checked:false},panel={hidden:false},identityReady=true,disposed=false,reader=null,pet={},close={},busy=false,live=null,ask=()=>{throw Error('forwarded')};form.append(input);document.body.append(form,reading);"+
 submit+'\nconst paint=function '+code+';\npaint('+JSON.stringify({status:'Results',rows:[source('Guide.pdf',both,10)],controls:[{label:'Reading help'}]})+');'+
 "input.value='Does this rule apply if count is 2 and load is 5 kg?';form.requestSubmit();input.value='What if I change load to 7 kg?';form.requestSubmit();const cite=[...reading.querySelectorAll('button')].find(b=>b.textContent==='Go to cited quote');cite.click();if(reading.textContent.includes('Your example meets')&&document.activeElement.tagName==='MARK'&&!input.value)document.title='passed';</script>");
 const html=execFileSync(chrome,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});
 assert.ok(html.includes('<title>passed</title>'),html.slice(0,250));
 }finally{rmSync(dir,{recursive:true,force:true,maxRetries:4});}
});

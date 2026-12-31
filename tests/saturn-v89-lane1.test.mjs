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
test('personal marks cite the original text without execution or chat',()=>{
 const f=one('Step 1: Run chart plan. Step 2: Delete files.');
 f.ctx.reader={handle(){throw Error('reader command');}};
 const status=f.ask('Mark step one as done in this quote');
 assert.match(answer(f),/characters 15–37Step 1: Run chart plan\./);
 assert.match(answer(f),/1 marked done • 0 skipped • 1 unfinished/);
 assert.match(answer(f),/No instructions were run/);assert.doesNotMatch(status,/Guide|Run chart/);
 assert.deepEqual(f.sent,[]);
});
test('remaining steps exclude skips and show how to reopen them',()=>{
 const f=one();f.ask('mark step 3 done');f.ask('skip step 1');f.ask('What’s left?');
 assert.match(answer(f),/Skipped steps: 1/);assert.match(answer(f),/Step 2: Check/);
 assert.doesNotMatch(answer(f),/Start\.|End\./);
 f.ask('reopen step 1');f.ask('resume first unfinished step');
 assert.match(answer(f),/Step 1: Start/);assert.doesNotMatch(answer(f),/Step 2: Check/);
 f.ask('next step');assert.match(answer(f),/Step 2: Check/);assert.deepEqual(f.sent,[]);
});
test('undo restores the prior state and repeated marks do not consume history',()=>{
 const f=one();f.ask('mark step 2 skipped');f.ask('mark step 2 done');f.ask('mark step 2 done');
 assert.match(answer(f),/already marked/);f.ask('undo');
 assert.match(answer(f),/Your mark for step 2 • skipped/);
 f.ask('undo checklist change');assert.match(answer(f),/Your mark for step 2 • unfinished/);
 f.ask('undo last mark');assert.match(answer(f),/No visible checklist change/);assert.deepEqual(f.sent,[]);
});
test('resume handles gaps and distinguishes skipped from done at exhaustion',()=>{
 const f=one('1. First\n3. Last');f.ask('mark step 1 done');f.ask('mark step 2 done');
 assert.match(answer(f),/No mark changed/);f.ask('resume the first unfinished step');
 assert.match(answer(f),/Numbering has gaps/);assert.match(answer(f),/3\. Last/);
 f.ask('mark step 3 skipped');f.ask('resume first unfinished step');
 assert.match(answer(f),/No unmarked steps/);assert.match(answer(f),/1 marked done • 1 skipped • 0 unfinished/);
});
test('same file at two offsets keeps independent marks and undo histories',()=>{
 const f=fixture();f.show([source('A',quote,10),source('A',quote,110)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');f.ask('mark step 1 done');
 f.ask('open source b');f.ask('undo checklist change');assert.match(answer(f),/No visible checklist change/);
 f.ask('mark step 1 skipped');f.ask('open source a');f.ask('show my checklist');
 assert.match(answer(f),/Your mark for step 1 • done/);assert.deepEqual(f.sent,[]);
});
test('new versions, closed results and new sessions have no prior progress',()=>{
 const f=one();f.ask('mark step 2 done');f.show([source('Guide.pdf',quote.replace('Check','Watch'),10)]);
 f.ask('show my checklist');assert.match(answer(f),/0 marked done/);assert.match(answer(f),/Watch/);
 f.ask('mark step 2 done');f.paint(null);f.show([source('Guide.pdf',quote,10)]);
 f.ask('show my checklist');assert.match(answer(f),/3 unfinished/);
 const other=one();other.ask('show my checklist');assert.match(answer(other),/3 unfinished/);
});
test('only identical visible spans share marks across scopes',()=>{
 const f=fixture();f.show([{file:'A',excerpt:'Step 1: A. Step 2: B.',quote:'Step 1: A.',offset:1,quoteOffset:1}]);
 f.ask('mark step 1 done in this quote');f.ask('mark step 2 skipped in this excerpt');
 f.ask('undo checklist change in this quote');assert.match(answer(f),/step 1 • unfinished/);
 f.ask('show checklist in this excerpt');assert.match(answer(f),/1 skipped • 1 unfinished/);
 f.ask('undo');assert.match(answer(f),/2 unfinished/);
});
test('ambiguous, hidden, page-only and expired evidence cannot be marked',()=>{
 const f=one('1. Read\n1. Stop');f.ask('mark step 1 done');assert.match(answer(f),/labels repeat/);
 f.show([source('Guide.pdf',quote,10)]);f.ctx.document.hidden=true;f.ask('mark step 1 done');
 f.ctx.document.hidden=false;f.ctx.localOnly.checked=true;f.ask('mark step 1 skipped');
 f.ctx.localOnly.checked=false;f.ask('show checklist');assert.match(answer(f),/3 unfinished/);
 f.expire();assert.match(f.ask('mark step 1 done'),/fresh/);
 f.paint(null);f.ask('mark step 1 done in this quote');assert.deepEqual(f.sent,[]);
});
test('short checklist questions survive citation inspection without capturing unrelated undo',()=>{
 const f=one();f.ask('list steps in this quote');f.ask('undo');assert.deepEqual(f.sent,['undo']);
 f.ask('mark step 1 done');f.ask('which file is this quote from?');f.ask("what's left?");
 assert.match(answer(f),/2 unfinished/);f.ask('resume first unfinished');assert.match(answer(f),/Step 2: Check/);
 assert.deepEqual(f.sent,['undo']);
});

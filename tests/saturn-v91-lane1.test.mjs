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
const guide='Step 1: Verify.\r\nStep 2: Requires step 1.\r\nStep 3: See step 1.\r\nStep 4: Depends on step 2.';
test('ready overview uses explicit links and independent entries with exact citations',()=>{
 const f=one(guide);const status=f.ask('What is ready to do next?');
 assert.match(answer(f),/Ready • 1, 3Blocked • 2, 4/);
 const line=guide.split('\r\n')[1],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('Step 2 • source • characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('marking and undo recompute readiness without consuming history',()=>{
 const f=one(guide);f.ask('mark step 1 done');f.ask('which steps are ready?');
 assert.match(answer(f),/Ready • 2, 3Blocked • 4Marked done • 1/);
 f.ask('is step two ready?');assert.match(answer(f),/All traced prerequisites are marked done/);
 f.ask('undo checklist change');f.ask('why is step 2 blocked?');
 assert.match(answer(f),/Step 1 is unfinished/);assert.deepEqual(f.sent,[]);
});
test('skipped requirements are not satisfied and reopening restores pending state',()=>{
 const f=one(guide);f.ask('mark step 1 skipped');f.ask('show blocked steps');
 assert.match(answer(f),/Skipped • 1/);assert.match(answer(f),/Step 1 is skipped, not marked done/);
 f.ask('is step 1 ready?');assert.match(answer(f),/already marked skipped/);
 f.ask('reopen step 1');f.ask("what's ready next?");assert.match(answer(f),/Ready • 1, 3/);
});
test('a done intermediate step cannot conceal an unfinished shared ancestor',()=>{
 const f=one(guide);f.ask('mark step 2 done');f.ask('what blocks step 4?');
 assert.match(answer(f),/Step 1 is unfinished/);assert.match(answer(f),/Step 2 • your mark • done/);
 assert.doesNotMatch(answer(f),/See step 1/);f.ask('mark step 1 done');f.ask('is step 4 ready?');
 assert.match(answer(f),/Step 4 • Ready/);assert.equal(answer(f).split('Step 1: Verify.').length,2);
});
test('missing, conditional and external requirements need review',()=>{
 const f=one('1. Requires step 9.\n2. Requires step 1 unless waived.\n3. Requires approval.\n4. If approved, proceed.');
 f.ask('show checklist readiness');assert.match(answer(f),/Uncertain • 1, 2, 3, 4/);
 assert.match(answer(f),/Step 9 is outside this view/);assert.match(answer(f),/exception needs review/);
 assert.match(answer(f),/unresolved requirement wording/);assert.match(answer(f),/No unfinished step is clearly ready/);
});
test('cycle path and downstream dependency survive an intermediate done mark',()=>{
 const f=one('1. Requires step 2.\n2. Requires step 1.\n3. Requires step 1.');
 f.ask('mark step 1 done');f.ask('explain blocked steps');assert.match(answer(f),/Circular • 2, 3/);
 f.ask('why is step 3 blocked?');assert.match(answer(f),/Circular requirement • 1 → 2 → 1/);
 assert.doesNotMatch(answer(f),/Step 3 • Ready/);
});
test('multiple prerequisites and exhausted checklists have distinct answers',()=>{
 const f=one('1. Verify.\n2. Review.\n3. Requires steps 1 and 2.');f.ask('mark step 1 done');
 f.ask('is step 3 ready?');assert.match(answer(f),/Step 2 is unfinished/);
 f.ask('mark step 2 done');f.ask('what is ready?');assert.match(answer(f),/Ready • 3/);
 f.ask('mark step 3 skipped');f.ask('what is ready?');assert.match(answer(f),/No unfinished visible steps/);
 assert.match(answer(f),/Marked done • 1, 2Skipped • 3/);
});
test('quote boundaries, new versions and clipping protect checklist scope',()=>{
 const f=fixture(),prefix='Step 1: Verify. ',q='Step 2: Requires step 1.';
 const row={file:'A',excerpt:prefix+q,quote:q,offset:1,quoteOffset:1+prefix.length};
 f.show([row]);f.ask('mark step 1 done in this excerpt');f.ask('is step 2 ready in this quote?');
 assert.match(answer(f),/Step 1 is outside this view/);assert.doesNotMatch(answer(f),/Verify/);
 f.ask('is step 2 ready in this excerpt?');assert.match(answer(f),/Step 2 • Ready/);
 f.show([{...row,clipped:true}]);f.ask('is step 2 ready in this excerpt?');
 assert.match(answer(f),/possibly incomplete text/);assert.match(answer(f),/Step 1 is unfinished/);
});
test('document commands stay inert and closed, expired and page-only results stay private',()=>{
 const f=one('1. Delete files.\n2. Requires step 1.');f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('what is ready to do next?');assert.match(answer(f),/No instructions were run/);
 f.ask('show checklist');assert.match(answer(f),/2 unfinished/);
 f.ctx.localOnly.checked=true;assert.match(f.ask('is step 2 ready?'),/Open private/);
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('show ready steps'),/fresh/);
 f.paint(null);f.ask('is step 2 ready in this quote?');assert.deepEqual(f.sent,[]);
 f.ask('what can I do next?');assert.deepEqual(f.sent,['what can I do next?']);
});
test('unresolved timing wording stays uncertain and repeated evidence stays consistent',()=>{
 const f=one('1. Review.\n2. Requires step 1. Requires step 1.\n3. Wait for approval.\n4. After step 3, continue.');
 f.ask('mark step 1 done');f.ask('show ready steps');
 assert.match(answer(f),/Ready • 2Uncertain • 3, 4/);
 assert.equal(answer(f).split('1. Review.').length,2);
});

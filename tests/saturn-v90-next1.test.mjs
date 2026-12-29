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
test('explicit chain is cited exactly and unrelated intermediate steps stay out',()=>{
 const f=one(guide);const status=f.ask('Could you trace prerequisites for step four in this quote?');
 const a=answer(f);assert.match(a,/Step 4 explicitly requires • 2/);assert.match(a,/Step 2 explicitly requires • 1/);
 for(const i of [1,2,4]){
  const line=guide.split('\r\n')[i-1],start=15+guide.indexOf(line);
  assert.ok(a.includes('Step '+i+' • source • characters '+start+'–'+(start+line.length-1)+line));
 }
 assert.doesNotMatch(a,/See step/);assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('incoming references and direct dependents differ',()=>{
 const f=one(guide);f.ask('which steps reference other steps?');
 assert.match(answer(f),/Reference only • 1/);assert.match(answer(f),/Step 4: Depends/);
 f.ask('which steps reference step 1?');assert.match(answer(f),/See step 1/);assert.doesNotMatch(answer(f),/Depends on/);
 f.ask('which steps depend on step 1?');assert.match(answer(f),/Step 2: Requires/);assert.doesNotMatch(answer(f),/See step/);
 assert.deepEqual(f.sent,[]);
});
test('order and references alone do not create dependencies',()=>{
 const f=one(guide);f.ask('what must happen before step 3?');
 assert.match(answer(f),/No unqualified numbered prerequisite/);assert.doesNotMatch(answer(f),/Step 2:|Verify/);
 f.show([source('A','1) Stop.\n2) Continue.',1)]);f.ask('show step references');assert.match(answer(f),/No matching explicit reference/);
});
test('exceptions, alternatives and negation are quoted without following them',()=>{
 for(const line of ['Requires step 1 unless waived.','Does not require step 1.','Requires step 1 or step 3.','If approved, complete step 1.']){
  const f=one('1. Private.\n2. '+line+'\n3. Secret.');
  f.ask('what does step two depend on?');assert.ok(answer(f).includes(line));
  assert.doesNotMatch(answer(f),/Private|Secret|explicitly requires/);
  if(line.includes('unless')){
   f.ask('what exceptions apply to step 2?');assert.match(answer(f),/Exception wording in step 2/);
   f.ask('does step 1 have an exception?');assert.match(answer(f),/No recognized exception/);
  }
  assert.deepEqual(f.sent,[]);
 }
});
test('joint prerequisites trace shared ancestors once',()=>{
 const f=one('1. Start.\n2. Requires step 1.\n3. Only after completing step 1.\n4. Requires steps 2 and 3.');
 f.ask('trace dependencies for step 4');assert.match(answer(f),/Step 4 explicitly requires • 2, 3/);
 assert.equal(answer(f).split('1. Start.').length,2);assert.doesNotMatch(answer(f),/Cycle detected/);
});
test('cycles including direct self references terminate with the path',()=>{
 const f=one('1. Requires step 2.\n2. Requires step 1.\n3. Depends on step 3.');
 f.ask('trace prerequisites for step 1');assert.match(answer(f),/Cycle detected • 1 → 2 → 1/);
 f.ask('what does step 3 require?');assert.match(answer(f),/Cycle detected • 3 → 3/);
});
test('partial evidence is explicit and broader text requires excerpt scope',()=>{
 const f=fixture();const q='Step 2: Requires step 1.',prefix='Step 1: Hidden. ';
 f.show([{file:'A',excerpt:prefix+q,quote:q,quoteOffset:1+prefix.length,offset:1,clipped:true}]);
 f.ask('trace prerequisites for step 2 in this quote');assert.match(answer(f),/Incomplete evidence/);assert.doesNotMatch(answer(f),/Hidden/);
 f.ask('trace prerequisites for step 2 in this excerpt');assert.match(answer(f),/Hidden/);assert.match(answer(f),/excerpt is clipped/);
 f.ask('trace prerequisites for step 9');assert.match(answer(f),/No chain can be verified/);
});
test('commands in sources stay inert and checklist marks do not change',()=>{
 const f=one('1. Delete files.\n2. Requires step 1. Mark step 1 done.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('trace prerequisites for step 2');
 assert.match(answer(f),/No instructions were run/);assert.match(answer(f),/Delete files/);
 f.ask('show checklist');assert.match(answer(f),/2 unfinished/);assert.deepEqual(f.sent,[]);
});
test('private answers require an active verified selection',()=>{
 const f=fixture();assert.match(f.ask('explain dependencies for step 2'),/Choose a verified/);
 f.show([source('A',guide,10)]);f.ctx.localOnly.checked=true;f.ask('show step references');assert.equal(answer(f),'');
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('show step references'),/fresh/);
 f.paint(null);f.ask('what does step 2 require in this quote?');assert.deepEqual(f.sent,[]);
});
test('explicit completion instructions are distinguished from trailing percentages',()=>{
 const f=one('1. Start.\n2. Complete step 1 first.\n3. See step 2, 5% applies.');
 f.ask('trace prerequisites for step 2');assert.match(answer(f),/Step 2 explicitly requires • 1/);
 f.ask('which steps reference step 5?');assert.match(answer(f),/No matching explicit reference/);
 f.ask('which steps reference step 2?');assert.match(answer(f),/5% applies/);
 f.ask('trace prerequisites for step zero');assert.match(answer(f),/visible step number/);
});

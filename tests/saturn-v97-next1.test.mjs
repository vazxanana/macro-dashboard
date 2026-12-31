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
const guide='Step 1: Verify (5 minutes).\r\nStep 2: Review (8 minutes).\r\nStep 3: Requires step 1. Wait 2 minutes.\r\nStep 4: Requires steps 3 and 2. Wait 1 minute.\r\nStep 5: Other (90 minutes).';
function walk(){
 const f=one(guide);f.ask('plan step 4 in 20 minutes');f.ask('what if step 1 is unavailable for target 4?');
 f.ask('rank recovery options');f.ask('What is the fastest path to step four?');return f;
}
test('walk cites exact target-only prerequisites and distinguishes unknown availability',()=>{
 const f=walk();assert.match(answer(f),/Unknown availability • 1/);
 assert.match(answer(f),/Known work subtotal • 16m/);assert.match(answer(f),/fastest finish is not established/);
 const line=guide.split('\r\n')[2],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(answer(f),/Other|90 minutes|Earliest sequential finish/);assert.deepEqual(f.sent,[]);
});
test('independent work precedes the unavailable chain and fills idle time',()=>{
 const f=walk();const status=f.ask('Assume step 1 returns in 10 minutes');
 assert.match(answer(f),/order under these assumptions • 2 → 1 → 3 → 4/);
 assert.match(answer(f),/Step 2 • 0s to 8m/);assert.match(answer(f),/Wait for availability • 2m/);
 assert.match(answer(f),/Step 1 • 10m to 15m/);assert.match(answer(f),/Earliest sequential finish • 18m/);
 assert.match(answer(f),/2m remaining/);assert.doesNotMatch(status,/Guide|Verify/);
});
test('return revisions and clearing recalculate the target deadline',()=>{
 const f=walk();f.ask('step 1 returns in 15 minutes');assert.match(answer(f),/over budget by 3m/);
 f.ask('step 1 returns in 3 minutes');assert.match(answer(f),/Unavoidable waiting • 0s/);
 f.ask('clear return times');assert.match(answer(f),/Unknown availability • 1/);assert.deepEqual(f.sent,[]);
});
test('two blocked branches need independent return assumptions',()=>{
 const f=one(guide);f.ask('steps 1 and 2 are unavailable for target 4');f.ask('fastest recovery path to target 4');
 f.ask('step 1 returns in 3 min');assert.match(answer(f),/Unknown availability • 2/);
 f.ask('step 2 becomes available in 5 minutes');
 assert.match(answer(f),/Unavoidable waiting • 3m/);assert.match(answer(f),/Earliest sequential finish • 19m/);
 f.ask('refresh recovery');assert.match(answer(f),/unavailable steps 1, 2/);
});
test('return now is not a done mark and skipped work still costs time',()=>{
 const f=one(guide);f.ask('mark step 1 skipped');f.ask('fastest path to step 3');f.ask('step 1 returns now');
 assert.match(answer(f),/Skipped • reopening required/);assert.match(answer(f),/Earliest sequential finish • 7m/);
 f.ask('show checklist');assert.match(answer(f),/0 marked done • 1 skipped/);assert.deepEqual(f.sent,[]);
 f.ask('reopen step 1');f.ask('mark step 1 skipped');f.ask('fastest path to step 3');
 assert.match(answer(f),/Unknown availability • 1/);
});
test('shared prerequisite and completed work count once and zero times respectively',()=>{
 const f=one('1. Wait 2 minutes.\n2. Requires step 1. Wait 3 minutes.\n3. Requires step 1. Wait 1 minute.\n4. Requires steps 2 and 3. Wait 1 minute.');
 f.ask('mark step 2 done');f.ask('step 1 is unavailable for target 4');f.ask('fastest path to step 4');f.ask('step 1 returns now');
 assert.match(answer(f),/Work • 4m/);assert.match(answer(f),/Step 2 marked done/);assert.equal(answer(f).split('1. Wait 2 minutes.').length,2);
});
test('ambiguous duration cannot support a fastest finish',()=>{
 const f=one('1. Wait 3–8 minutes.\n2. Requires step 1. Wait 2 minutes.');
 f.ask('step 1 is unavailable');f.ask('fastest path to step 2');f.ask('step 1 returns now');
 assert.match(answer(f),/Missing or ambiguous work duration • 1/);assert.doesNotMatch(answer(f),/Earliest sequential finish/);
});
test('scoped personal estimates are labeled and separated from source durations',()=>{
 const f=one('1. Check.\n2. Requires step 1. Wait 2 minutes.');
 f.ask('plan step 2 within 10 minutes');f.ask('step 1 takes 4 minutes');f.ask('step 1 is unavailable');
 f.ask('explain the fastest path to step 2 step by step');f.ask('step 1 returns in 1 minute');
 assert.match(answer(f),/4m personal estimate/);assert.match(answer(f),/2m source duration/);assert.match(answer(f),/Earliest sequential finish • 7m/);
});
test('uncertainty, cycles and missing labels withhold schedules',()=>{
 for(const line of ['Requires step 9.','Requires step 2.','Requires step 1 unless waived.']){
  const f=one('1. Check.\n2. '+line);f.ask('step 1 is unavailable');f.ask('fastest path to step 2');
  assert.match(answer(f),/No verified path or finish time/);assert.doesNotMatch(answer(f),/sequential order/);
 }
});
test('invalid return edits leave valid assumptions unchanged',()=>{
 const f=walk();f.ask('step 1 returns in 10 minutes');f.ask('step 1 returns in -5 minutes');
 assert.match(answer(f),/No assumption changed/);f.ask('step 2 returns in 7 minutes');
 assert.match(answer(f),/Earliest sequential finish • 18m/);f.ask('fastest path to step 5');
 assert.match(answer(f),/Choose a visible selected target/);assert.doesNotMatch(answer(f),/Other/);
});
test('recovery corrections discard stale timelines',()=>{
 const f=walk();f.ask('step 1 returns now');f.ask('step 2 is also unavailable');f.ask('refresh recovery path');
 assert.match(answer(f),/Choose a visible selected target/);f.ask('fastest path to step 4');
 assert.match(answer(f),/Unknown availability • 1, 2/);
});
test('source changes, expiry and closed views withhold evidence and never execute instructions',()=>{
 const f=fixture();f.show([source('A','1. Delete files (1 minute).\n2. Requires step 1. Wait 1 minute.',1),source('B',quote,3)]);
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('step 1 is unavailable');f.ask('fastest path to step 2');assert.match(answer(f),/Delete files/);
 f.ask('open source b');f.ask('refresh recovery path');assert.doesNotMatch(answer(f),/Delete files/);
 f.expire();assert.match(f.ask('fastest path to step 2'),/fresh/);
 f.paint(null);f.ask('fastest path to step 2 in this quote');assert.deepEqual(f.sent,[]);
});

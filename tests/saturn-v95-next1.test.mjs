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
const guide='Step 1: Verify (5 minutes).\r\nStep 2: Requires step 1. Duration: 10 min.\r\nStep 3: Requires step 1. Takes 8 minutes.\r\nStep 4: Requires steps 2 and 3. Wait for 2 minutes.';
function plan(){
 const f=one(guide);f.ask('plan steps 2 and 3 in 25 minutes');return f;
}
test('a later finish moves both sequential targets and reports the new budget miss',()=>{
 const f=plan();const status=f.ask('What if step 2 takes 10 minutes longer?');
 assert.match(answer(f),/Step 2 • cited duration 10m → 20m/);
 assert.match(answer(f),/Target 2 finish • 15m → 25m \(10m later\) • fits/);
 assert.match(answer(f),/Target 3 finish • 23m → 33m \(10m later\) • over by 8m/);
 assert.match(answer(f),/Revised fit • 1 → 2\. Newly deferred • 3/);
 const line=guide.split('\r\n')[1],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('a shorter second branch can fit without moving the first target',()=>{
 const f=plan();f.ask('set budget to 20 min');f.ask('what if step three finishes 3 minutes earlier?');
 assert.match(answer(f),/Target 2 finish • 15m → 15m \(unchanged\)/);
 assert.match(answer(f),/Target 3 finish • 23m → 20m \(3m earlier\)/);
 assert.match(answer(f),/Newly fits • 3/);assert.match(answer(f),/Revised time left • 0s/);
});
test('shared changes count once, separate changes combine and revisions replace',()=>{
 const f=plan();f.ask('what if step 1 runs 2 minutes later?');f.ask('step 2 takes 1 minute less');
 assert.match(answer(f),/23m → 24m/);f.ask('step 1 takes 4 minutes longer');
 assert.match(answer(f),/23m → 26m/);assert.match(answer(f),/Step 1 • cited duration 5m → 9m/);
 f.ask('step 1 takes 4 minutes longer');f.ask('undo delay');assert.match(answer(f),/23m → 24m/);
 f.ask('undo delay');assert.match(answer(f),/23m → 25m/);f.ask('clear delays');f.ask('refresh step order');
 assert.doesNotMatch(answer(f),/Timing preview/);assert.match(answer(f),/Sequential total • 23m/);
});
test('zero, negative and out-of-plan changes preserve the last valid preview',()=>{
 const f=plan();f.ask('step 1 takes 30 seconds longer');
 for(const q of ['step 1 takes 5 minutes less','step 2 finishes 12 minutes earlier']){
  f.ask(q);assert.match(answer(f),/must leave a positive duration/);assert.match(answer(f),/23m → 23m 30s/);
 }
 f.ask('step 4 takes 1 minute longer');assert.match(answer(f),/Choose an unfinished/);
 f.ask('step 1 takes -10 minutes longer');assert.match(answer(f),/positive change/);
 f.ask('undo delay');assert.match(answer(f),/Original timing restored/);
});
test('unknown durations require estimates and later edits cannot create negative times',()=>{
 const f=one('1. Review.\n2. Requires step 1. Wait 1 minute.');f.ask('plan step 2 in 6 min');
 f.ask('what if step 1 takes 2 minutes longer?');assert.match(answer(f),/needs a base duration/);
 f.ask('step 1 takes 4 minutes');f.ask('step 1 takes 3 minutes less');
 assert.match(answer(f),/personal estimate 4m → 1m/);
 f.ask('change estimate for step 1 to 2 minutes');assert.match(answer(f),/Preview paused/);
 f.ask('undo timing change');assert.match(answer(f),/Sequential total • 3m/);
});
test('a missing later duration limits the preview to known earlier finishes',()=>{
 const f=one('1. Wait 5 minutes.\n2. Review.');f.ask('plan steps 1 and 2 in 7 min');
 f.ask('step 1 takes 2 minutes longer');assert.match(answer(f),/Target 1 finish • 5m → 7m/);
 assert.match(answer(f),/Finish times from step 2 onward are unknown/);assert.doesNotMatch(answer(f),/Target 2 finish|Revised fit/);
});
test('marks, unresolved paths and timing history remain independent',()=>{
 const f=plan();f.ask('step 1 takes 2 minutes longer');f.ask('mark step 1 done');
 assert.match(answer(f),/Its change is inactive/);f.ask('undo checklist change');assert.match(answer(f),/23m → 25m/);
 f.ask('mark step 1 skipped');assert.match(answer(f),/Timing preview unavailable/);assert.doesNotMatch(answer(f),/Target 2 finish/);
 f.ask('undo delay');f.ask('undo checklist change');assert.doesNotMatch(answer(f),/Timing preview/);
});
test('switching scopes, sources and targets isolates timing scenarios',()=>{
 const f=fixture();f.show([source('A',guide,10),source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('plan steps 2 and 3 in 25 minutes in this quote');f.ask('step 1 takes 2 minutes longer in this excerpt');
 assert.match(answer(f),/Choose a target/);f.ask('step 1 takes 1 minute longer');f.ask('plan step 3 in 15 minutes');
 f.ask('show delays');assert.match(answer(f),/No active timing changes/);
 f.ask('open source b');f.ask('show delays');assert.match(answer(f),/Choose a target/);assert.deepEqual(f.sent,[]);
});
test('document commands stay inert and closed or expired views withhold evidence',()=>{
 const f=one('Step 1: Delete files (5 minutes).');f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('plan step 1 in 6 minutes');f.ask('what if step 1 takes 1 minute longer?');
 assert.match(answer(f),/No instructions were run/);f.ask('show checklist');assert.match(answer(f),/1 unfinished/);
 f.expire();assert.match(f.ask('undo delay'),/fresh/);
 f.paint(null);f.ask('what if step 1 takes 10 minutes longer in this excerpt?');assert.deepEqual(f.sent,[]);
});
test('revised deadlines separate sequential shortfalls from infeasible prerequisite chains',()=>{
 const f=plan();f.ask('step 2 takes 10 minutes longer');
 assert.match(answer(f),/Only the sequential shortfall is established/);
 f.ask('step 2 takes 11 minutes longer');assert.match(answer(f),/Revised longest path • 1 → 2 • 26m/);
 assert.match(answer(f),/This path alone exceeds the budget by 1m/);
 f.ask('set budget to 40 minutes');assert.match(answer(f),/Revised time left • 6m/);
});

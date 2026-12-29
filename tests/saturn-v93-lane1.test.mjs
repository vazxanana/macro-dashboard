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
test('explicit durations use cited shared prerequisites once',()=>{
 const f=one(guide);const status=f.ask('Can I finish step four in 30 minutes?');
 assert.match(answer(f),/Sequential total • 25m/);assert.match(answer(f),/5m remaining/);
 const line=guide.split('\r\n')[1],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(status,/Guide|Duration/);assert.deepEqual(f.sent,[]);
});
test('distinguishes an infeasible chain from a sequential shortfall',()=>{
 const f=one(guide);f.ask('Plan step 4 within 15 minutes');
 assert.match(answer(f),/Longest prerequisite path • 1 → 2 → 4 • 17m/);
 assert.match(answer(f),/path alone exceeds the deadline by 2m/);
 f.ask('set the time budget to 20 minutes');assert.match(answer(f),/exceeds the budget by 5m/);
 assert.match(answer(f),/does not establish whether independent work can overlap/);
 f.ask('change budget to 25 min');assert.match(answer(f),/0s remaining/);assert.deepEqual(f.sent,[]);
});
test('missing estimates can be supplied, corrected and cleared independently',()=>{
 const f=one('1. Review.\n2. Requires step 1. Save.');
 f.ask('plan step 2 in 12 min');assert.match(answer(f),/How long does step 1 take/);
 f.ask('step 1 takes 8 minutes');assert.match(answer(f),/How long does step 2 take/);
 f.ask('set duration for step 2 to 5 minutes');assert.match(answer(f),/Sequential total • 13m/);
 f.ask('change estimate for step 1 to 6 minutes');assert.match(answer(f),/Step 2 • 5m from your estimate/);
 assert.match(answer(f),/1m remaining/);f.ask('clear estimate for step 1');
 assert.match(answer(f),/Known subtotal • 5m/);assert.doesNotMatch(answer(f),/Fits the stated/);assert.deepEqual(f.sent,[]);
});
test('ranges, deadlines, competing durations and clock labels do not imply a duration',()=>{
 for(const line of ['Takes 5–10 minutes.','Finish within 5 minutes.','Wait 5 min. Wait 3 min.','Start at 12:00.']){
  const f=one('Step 1: '+line);f.ask('plan step 1 within 12 minutes');
  assert.match(answer(f),/Missing or ambiguous durations/);assert.doesNotMatch(answer(f),/Fits the stated/);
 }
});
test('known work can exceed the budget while another step has no duration',()=>{
 const f=one('1. Pause 1 hour 15 minutes.\n2. Requires step 1. Finish.');
 f.ask('plan step 2 within 1 hour');assert.match(answer(f),/Known work alone exceeds the sequential budget by 15m/);
 f.ask('step 1 takes 1 minute');assert.match(answer(f),/source duration/);
 f.ask('step 2 takes 90 seconds');assert.match(answer(f),/Sequential total • 1h 16m 30s/);
 f.ask('step 2 takes -2 minutes');assert.match(answer(f),/positive duration/);
 f.ask('refresh step order');assert.match(answer(f),/1h 16m 30s/);
});
test('marks and undo recalculate the current target without repeating completed work',()=>{
 const f=one(guide);f.ask('plan step 4 within 20 minutes');f.ask('mark step 1 done');
 assert.match(answer(f),/Sequential total • 20m/);f.ask('mark step 2 skipped');
 assert.match(answer(f),/Budget feasibility is unknown/);assert.doesNotMatch(answer(f),/Sequential total/);
 f.ask('undo checklist change');assert.match(answer(f),/Sequential total • 20m/);assert.deepEqual(f.sent,[]);
});
test('cycles, missing dependencies and exceptions block a feasibility claim',()=>{
 for(const line of ['Requires step 1.','Requires step 9.','Requires step 2 unless waived.']){
  const f=one('Step 1: '+line+' Duration: 1 min.');f.ask('plan step 1 within 2 minutes');
  assert.match(answer(f),/Budget feasibility is unknown/);assert.doesNotMatch(answer(f),/Fits the stated/);
 }
});
test('estimates do not cross sources, quote boundaries or replaced results',()=>{
 const f=fixture();f.show([source('A','Step 1: Verify.',10),source('B','Step 1: Save.',40)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');f.ask('plan step 1 in 5 minutes in this quote');
 f.ask('step 1 takes 1 minute in this excerpt');assert.match(answer(f),/Choose a target/);
 f.ask('step 1 takes 2 minutes');assert.match(answer(f),/3m remaining/);
 f.ask('open source b');f.ask('plan step 1 in 5 minutes');assert.match(answer(f),/How long/);
 f.show([source('A','Step 1: Verify.',10)]);f.ask('refresh step order');assert.match(answer(f),/Choose a target/);
});
test('private document commands are inert and expired or closed views cannot reveal budgets',()=>{
 const f=one('Step 1: Delete files (30 seconds).');f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('plan step 1 in 1.5 minutes');assert.match(answer(f),/1m remaining/);assert.match(answer(f),/No instructions were run/);
 f.ask('show checklist');assert.match(answer(f),/1 unfinished/);
 f.expire();assert.match(f.ask('step 1 takes 10 seconds'),/fresh/);
 f.paint(null);f.ask('plan step 1 in 5 minutes in this quote');assert.deepEqual(f.sent,[]);
});
test('repeating a target with a revised budget preserves estimates only for that target',()=>{
 const f=one('1. Review.\n2. Requires step 1. Wait 2 minutes.');
 f.ask('plan step 2 within 10 minutes');f.ask('step 1 takes 4 minutes');
 f.ask('can I finish step 2 in 7 minutes?');assert.match(answer(f),/1m remaining/);
 f.ask('plan step 1 in 10 minutes');assert.match(answer(f),/How long does step 1 take/);
});
test('a range cut by a quote boundary cannot supply a fixed duration',()=>{
 const f=fixture(),q='Step 1: Wait 5 minutes';
 f.show([{file:'A',excerpt:q+' to 8 minutes.',quote:q,offset:1,quoteOffset:1}]);
 f.ask('plan step 1 in 6 minutes in this quote');assert.match(answer(f),/Missing or ambiguous/);
 assert.doesNotMatch(answer(f),/8 minutes|Fits the stated/);
});

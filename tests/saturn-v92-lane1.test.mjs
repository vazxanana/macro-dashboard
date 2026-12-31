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
const guide='Step 1: Verify.\r\nEnable the alarm.\r\nStep 2: Disable the alarm.\r\nStep 3: Disable the timer.';
test('direct opposites have exact supporting spans, full citations and no verdict',()=>{
 const f=one(guide);const status=f.ask('Do steps one and two conflict in this quote?');
 assert.match(answer(f),/Potential conflict if both instructions apply at the same time/);
 for(const line of ['Enable the alarm.','Disable the alarm.']){
  const start=15+guide.indexOf(line);
  assert.ok(answer(f).includes('opposing wording • characters '+start+'–'+(start+line.length-1)+line));
 }
 assert.match(answer(f),/Guide.pdf • displayed result 1/);assert.doesNotMatch(status,/Guide|alarm/);
 assert.doesNotMatch(answer(f),/timer/);assert.deepEqual(f.sent,[]);
});
test('same action with a direct prohibition and matching actor is supported',()=>{
 const f=one('1. Operators must save the log.\n2. Operators must not save the log.');
 f.ask('Does step 1 contradict step 2?');assert.match(answer(f),/Potential conflict/);
 assert.match(answer(f),/Operators must not save the log/);
 f.show([source('A','1. Save log.\n2. Never save log.',1)]);f.ask('show contradictions between steps 1 and 2');
 assert.match(answer(f),/Potential conflict/);assert.deepEqual(f.sent,[]);
});
test('unrelated subjects, different actors, pronouns and differing figures do not prove opposition',()=>{
 for(const q of ['1. Enable the alarm.\n2. Disable timer.','1. Staff must save log.\n2. Visitors must not save log.',
  '1. Open it.\n2. Close it.','1. Set risk to 2%.\n2. Set risk to 5%.','1. Enable alarm.\n2. Never disable alarm.']){
  const f=one(q);f.ask('do steps 1 and 2 contradict each other?');
  assert.match(answer(f),/No explicit opposing instructions/);assert.doesNotMatch(answer(f),/Potential conflict/);
 }
});
test('conditions, exceptions and timing are preserved without asserting overlapping scope',()=>{
 const f=one('1. If ready, enable the alarm.\n2. Disable the alarm unless armed.');
 f.ask('check for conflicts in steps 1 and 2');assert.match(answer(f),/Uncertain overlap/);
 assert.match(answer(f),/contains exception wording/);assert.match(answer(f),/If ready, enable the alarm/);
 assert.match(answer(f),/Disable the alarm unless armed/);assert.doesNotMatch(answer(f),/Potential conflict/);
 f.show([source('B','1. Open valve before inspection.\n2. Close valve after inspection.',1)]);
 f.ask('do steps 1 and 2 conflict?');assert.match(answer(f),/Uncertain overlap/);
});
test('one selection can change without losing the comparison mode',()=>{
 const f=one(guide);f.ask('compare steps 1 and 2');f.ask('do these steps conflict?');
 assert.match(answer(f),/Potential conflict/);f.ask('replace B with step 3');
 assert.match(answer(f),/Checking steps 1 and 3/);assert.match(answer(f),/No explicit opposing/);
 f.ask('replace B with step 1');assert.match(answer(f),/Selection unchanged/);assert.deepEqual(f.sent,[]);
});
test('clipped evidence lowers confidence and source changes clear selections',()=>{
 const f=fixture();f.show([{...source('A','1. Set alerts to on.\n2. Set alerts to off.',1),clipped:true},source('B',quote,3)]);
 assert.match(f.ask('do steps 1 and 2 conflict?'),/Choose a verified/);
 f.ask('compare displayed passages one and two');f.ask('open source a');f.ask('do steps 1 and 2 conflict?');
 assert.match(answer(f),/Uncertain overlap/);f.ask('open source b');f.ask('do these steps conflict?');
 assert.match(answer(f),/Compare two steps/);assert.doesNotMatch(answer(f),/alerts/);assert.deepEqual(f.sent,[]);
});
test('quote boundaries, missing steps and ambiguous lists cannot invent a pair',()=>{
 const f=fixture();const q='Step 1: Verify.';
 f.show([{file:'A',excerpt:guide,quote:q,quoteOffset:1,offset:1}]);
 f.ask('do steps 1 and 2 conflict in this quote?');assert.doesNotMatch(answer(f),/alarm/);
 f.ask('do steps 1 and 2 conflict in this excerpt?');assert.match(answer(f),/Potential conflict/);
 f.show([source('A','1. Open door.\n1. Close door.',1)]);f.ask('do steps 1 and 2 conflict?');
 assert.match(answer(f),/labels repeat/);assert.deepEqual(f.sent,[]);
});
test('document commands stay inert and closed, page-only or expired sources stay private',()=>{
 const f=one('1. Delete files.\n2. Do not delete files.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('do steps 1 and 2 conflict?');
 assert.match(answer(f),/Neither instruction was selected or run/);f.ask('show checklist');assert.match(answer(f),/2 unfinished/);
 f.ctx.localOnly.checked=true;assert.match(f.ask('do these steps conflict?'),/Open private/);
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('do these steps conflict?'),/fresh/);
 f.paint(null);f.ask('do steps 1 and 2 conflict in this quote?');assert.deepEqual(f.sent,[]);
});
test('switch wording and passive obligations still require a matching named subject',()=>{
 for(const q of ['1. Turn on the alarm.\n2. Switch the alarm off.',
  '1. The alarm must be enabled.\n2. The alarm must be disabled.',
  '1. The alarm must be enabled.\n2. The alarm must not be enabled.']){
  const f=one(q);f.ask('do steps 1 and 2 conflict?');assert.match(answer(f),/Potential conflict/);
 }
 const f=one('1. The alarm must be enabled.\n2. The timer must be disabled.');
 f.ask('do steps 1 and 2 conflict?');assert.match(answer(f),/No explicit opposing/);
});

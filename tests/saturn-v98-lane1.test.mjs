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
function plan(){
 const f=one(guide);f.ask('Plan step 4 in 20 minutes');return f;
}
test('why first cites the whole written path but excludes unrelated text',()=>{
 const f=plan();f.ask('Why do I have to do that first?');
 assert.match(answer(f),/Required for target 4 • 1 → 3 → 4/);
 const line=guide.split('\r\n')[2],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(answer(f),/Step 5|90 minutes/);assert.deepEqual(f.sent,[]);
});
test('independent alternatives distinguish display order from a rule',()=>{
 const f=plan();f.ask('Why first?');assert.match(answer(f),/display choice/);
 f.ask('What else can I do instead?');assert.match(answer(f),/Other starting steps by checklist • 2\./);
});
test('skip question leaves the actual checklist intact',()=>{
 const f=plan();f.ask('Can I skip it?');assert.match(answer(f),/Skipping step 1 would leave targets 4 unresolved/);
 f.ask('show checklist');assert.match(answer(f),/0 marked done • 0 skipped/);assert.deepEqual(f.sent,[]);
});
test('a correction keeps the question and updates pronoun focus',()=>{
 const f=plan();f.ask('Can I skip that one?');f.ask('No, I meant step two.');
 assert.match(answer(f),/Skipping step 2/);f.ask('How long does it take?');
 assert.match(answer(f),/Source duration • 8m/);assert.deepEqual(f.sent,[]);
});
test('reject unrelated or missing references without losing the last focus',()=>{
 const f=plan();for(const n of [5,99]){
  f.ask('I meant step '+n);assert.match(answer(f),/outside this plan/);assert.doesNotMatch(answer(f),/Other \(90/);
 }
 f.ask('why that one');assert.match(answer(f),/Discussing step 1/);
});
test('after moves focus and before reads prerequisites, not numerical neighbors',()=>{
 const f=plan();f.ask('what comes after it?');assert.match(answer(f),/Focus moved to step 3/);
 f.ask('what does it require?');assert.match(answer(f),/directly requires • 1\./);
 f.ask('what comes after the last step?');assert.match(answer(f),/last step in the displayed order/);
});
test('shared requirements and separate targets are distinguished',()=>{
 const f=one(guide);f.ask('plan steps 3 and 4 together');f.ask('may I skip it?');
 assert.match(answer(f),/targets 3, 4 unresolved/);f.ask('what about step 2?');
 assert.match(answer(f),/Separate verified targets • 3/);
});
test('priority preview and undo bind to their own first steps',()=>{
 const f=plan();f.ask('preview step 2 first');f.ask('why is that first?');
 assert.match(answer(f),/Discussing step 2/);assert.match(answer(f),/priority choice/);
 f.ask('undo priority');f.ask('why first');assert.match(answer(f),/Discussing step 1/);
});
test('recovery order uses the projected first step and keeps availability qualified',()=>{
 const f=plan();f.ask('what if step 1 is unavailable for target 4?');f.ask('fastest path to step 4');
 f.ask('why do I need to do it first?');assert.match(answer(f),/Discussing step 2/);assert.match(answer(f),/assumed availability/);
});
test('incomplete orders ask for clarification, then explain actual skips',()=>{
 const f=plan();f.ask('mark step 1 skipped');f.ask('can i skip it?');assert.match(answer(f),/No single step/);
 f.ask('I meant step one');assert.match(answer(f),/Skipping step 1/);assert.match(answer(f),/Reopen step 1/);assert.match(answer(f),/needs review/);
});
test('personal estimates and unknown durations remain distinct',()=>{
 const f=one('1. Prepare.\n2. Requires step 1.');f.ask('plan step 2 in 30 minutes');
 f.ask('how long does that take?');assert.match(answer(f),/No definite duration/);
 f.ask('step 1 takes 4 minutes');f.ask('how long does it take?');assert.match(answer(f),/Your estimate • 4m/);
});
test('scope changes, new sources, expiry and ordinary chat do not reuse plan evidence',()=>{
 const f=fixture();f.show([source('A',guide,10),source('B',quote,40)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');f.ask('plan step 4 in 20 minutes');
 f.ask('can i skip it in this excerpt?');assert.match(answer(f),/Choose a plan/);
 f.ask('plan step 4 in 20 minutes');f.ask('open source b');assert.equal(f.ctx.reading.followup.hasPlan(),false);
 f.ask('plan step 3 in 5 minutes');f.ask('why first');assert.doesNotMatch(answer(f),/Verify/);
 f.expire();assert.match(f.ask('can i skip it?'),/fresh/);assert.deepEqual(f.sent,[]);
 const g=plan();g.ask('change the chart');g.ask('can i skip it?');assert.deepEqual(g.sent,['change the chart','can i skip it?']);
});

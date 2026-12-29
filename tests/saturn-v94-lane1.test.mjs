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
test('combined plan deduplicates shared prerequisites, effort and citations',()=>{
 const f=one(guide);const status=f.ask('Combine steps two and three into one plan');
 assert.match(answer(f),/Combined order • 1 → 2 → 3/);
 assert.match(answer(f),/Shared remaining work • 1\./);assert.match(answer(f),/Shared effort counted once • 5m/);
 assert.match(answer(f),/Sequential total • 23m/);
 assert.equal(answer(f).split('characters 15–41Step 1: Verify').length,2);
 assert.doesNotMatch(answer(f),/Step 4:/);assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('target order prioritizes independent branches and shows what fits first',()=>{
 const f=one(guide);f.ask('Plan steps 3 and 2 together in 14 minutes');
 assert.match(answer(f),/Fits first in this order • 1 → 3\. Time left • 1m/);
 assert.match(answer(f),/targets reached within this prefix • 3\./);
 assert.match(answer(f),/Longest prerequisite path • 1 → 2 • 15m/);
 f.ask('set budget to 23 minutes');assert.match(answer(f),/targets reached within this prefix • 3, 2/);
 f.ask('restore previous scenario');assert.match(answer(f),/Time budget • 14m/);
});
test('a target that is itself a prerequisite appears only once even in reverse order',()=>{
 const f=one(guide);f.ask('Can I complete steps 4 and 2 in 15 minutes?');
 assert.match(answer(f),/Combined order • 1 → 2 → 3 → 4/);
 assert.match(answer(f),/Target 2 is also a prerequisite/);assert.match(answer(f),/Shared effort counted once • 15m/);
 assert.match(answer(f),/Sequential total • 25m/);assert.match(answer(f),/targets reached within this prefix • 2\./);
});
test('marking, skipping and undo recalculate both branches without repeating successes',()=>{
 const f=one(guide);f.ask('plan steps 2 and 3 within 20 minutes');f.ask('mark step 1 done');
 assert.match(answer(f),/Combined order • 2 → 3/);assert.match(answer(f),/Sequential total • 18m/);
 f.ask('mark step 3 skipped');assert.match(answer(f),/Target 3 has unresolved/);
 assert.match(answer(f),/Separately verified order • 2/);assert.doesNotMatch(answer(f),/Sequential total/);
 f.ask('undo checklist change');f.ask('mark step 2 done');assert.match(answer(f),/Sequential total • 8m/);
 f.ask('mark step 3 done');assert.match(answer(f),/Both targets are marked done/);assert.deepEqual(f.sent,[]);
});
test('missing durations can be supplied before budgeting and never transfer to a single target',()=>{
 const f=one('1. Review.\n2. Requires step 1. Wait 2 minutes.\n3. Requires step 1. Wait 3 minutes.');
 f.ask('plan steps 2 and 3');assert.match(answer(f),/Known subtotal • 5m/);
 f.ask('step 1 takes 4 minutes');assert.match(answer(f),/Sequential total • 9m/);
 f.ask('set budget to 10 minutes');assert.match(answer(f),/1m remaining/);
 f.ask('plan step 2 in 10 minutes');assert.match(answer(f),/How long does step 1 take/);
});
test('missing, conditional and circular paths cannot produce a combined total',()=>{
 for(const line of ['Requires step 9.','Requires step 1 unless waived.','Requires step 2.']){
  const f=one('1. Wait 2 minutes.\n2. '+line+' Wait 3 minutes.');f.ask('combine steps 1 and 2 in 6 minutes');
  assert.match(answer(f),/No complete combined order/);assert.match(answer(f),/Separately verified order • 1/);
  assert.doesNotMatch(answer(f),/Sequential total|Fits first/);
 }
});
test('disjoint branches are both ready, no implicit dependency is created',()=>{
 const f=one('1. Wait 2 minutes.\n2. Wait 3 minutes.');f.ask('plan steps 2 and 1 within 4 minutes');
 assert.match(answer(f),/Ready by checklist • 2, 1/);assert.match(answer(f),/Shared remaining work • none/);
 assert.match(answer(f),/does not establish whether independent work can overlap/);
 f.ask('combine steps 1 and 1');assert.match(answer(f),/two different visible/);
 f.ask('combine steps 1 and 9');assert.match(answer(f),/two different visible/);
});
test('quote boundaries, source changes and expired views protect joint plans',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('combine steps 2 and 3 in this quote');assert.doesNotMatch(answer(f),/Requires/);
 f.ask('combine steps 2 and 3 in this excerpt');assert.match(answer(f),/Sequential total • 23m/);
 f.ask('open source b');f.ask('refresh step order');assert.match(answer(f),/Choose a target/);
 f.expire();assert.match(f.ask('combine steps 1 and 2'),/fresh/);
 f.paint(null);f.ask('combine steps 1 and 2 in this quote');assert.deepEqual(f.sent,[]);
});
test('quoted commands are never sent or applied as marks',()=>{
 const f=one('1. Delete files (5 minutes).\n2. Mark step 1 done (1 minute).');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('plan steps 1 and 2 in 6 minutes');
 assert.match(answer(f),/No instructions were run/);f.ask('show checklist');
 assert.match(answer(f),/2 unfinished/);assert.deepEqual(f.sent,[]);
});

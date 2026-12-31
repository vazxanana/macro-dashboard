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
test('explicit priority moves a branch once and compares exactly what fits',()=>{
 const f=one(guide);f.ask('plan steps 2 and 3 in 14 minutes');
 const status=f.ask('Preview step three first');
 assert.match(answer(f),/Combined order • 1 → 2 → 3/);
 assert.match(answer(f),/Priority preview for step 3 • 1 → 3 → 2/);
 assert.match(answer(f),/Must stay before step 3 • 1/);
 assert.match(answer(f),/Preview fits • 1 → 3\. Time left • 1m/);
 assert.match(answer(f),/Newly fits • 3\. Newly deferred • none/);
 assert.match(answer(f),/targets inside the preview budget • 3/);
 assert.equal(answer(f).split('characters 15–41Step 1: Verify').length,2);
 assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('single target keeps every prerequisite and shows the tradeoff',()=>{
 const f=one(guide);f.ask('plan step 4 within 15 minutes');f.ask('what if I do step 3 first?');
 assert.match(answer(f),/1 → 3 → 2 → 4/);
 assert.match(answer(f),/Newly fits • 3\. Newly deferred • 2/);
 f.ask('prioritize step 4');assert.match(answer(f),/Must stay before step 4 • 1, 2, 3/);
 assert.match(answer(f),/already as early/);assert.deepEqual(f.sent,[]);
});
test('priority undo and reset leave the original budget and marks intact',()=>{
 const f=one(guide);f.ask('plan steps 2 and 3 in 15 minutes');f.ask('prioritise step 3');
 f.ask('preview step 2 first');f.ask('preview step 2 first');f.ask('undo priority');
 assert.match(answer(f),/Priority preview for step 3/);
 f.ask('set budget to 14 minutes');f.ask('what fits differently?');assert.match(answer(f),/Time budget • 14m/);
 f.ask('undo priority');assert.match(answer(f),/Original order restored/);assert.doesNotMatch(answer(f),/Priority preview for step/);
 f.ask('restore previous scenario');assert.match(answer(f),/Time budget • 15m/);
 f.ask('preview step 3 first');f.ask('clear priority');f.ask('show checklist');assert.match(answer(f),/4 unfinished/);
});
test('unknown duration pauses comparison and a personal estimate refreshes it',()=>{
 const f=one('1. Wait 5 minutes.\n2. Review.');f.ask('plan steps 1 and 2 in 6 minutes');f.ask('preview step 2 first');
 assert.match(answer(f),/Fit comparison paused/);assert.doesNotMatch(answer(f),/Newly fits/);
 f.ask('step 2 takes 4 minutes');assert.match(answer(f),/Newly fits • 2\. Newly deferred • 1/);
 f.ask('clear estimate for step 2');assert.match(answer(f),/Fit comparison paused/);
});
test('mark refresh drops finished prerequisites and suspends skipped branches',()=>{
 const f=one(guide);f.ask('plan steps 2 and 3 in 12 minutes');f.ask('prioritize step 3');
 f.ask('mark step 1 done');assert.match(answer(f),/Priority preview for step 3 • 3 → 2/);
 f.ask('mark step 3 skipped');assert.match(answer(f),/No alternative can be verified/);assert.doesNotMatch(answer(f),/Preview fits/);
 f.ask('undo checklist change');assert.match(answer(f),/Preview fits • 3/);
 f.ask('mark step 3 done');assert.match(answer(f),/preview is paused/);
});
test('cycles, missing links and unverified conditions never yield alternatives',()=>{
 for(const line of ['Requires step 9.','Requires step 2.','Requires step 1 unless approved.']){
  const f=one('1. Review.\n2. '+line);f.ask('combine steps 1 and 2');f.ask('preview step 2 first');
  assert.match(answer(f),/No alternative can be verified/);assert.doesNotMatch(answer(f),/Priority preview for step/);
 }
 const f=one('1. Read.\n1. Stop.');f.ask('combine steps 1 and 2');f.ask('preview step 2 first');
 assert.match(answer(f),/labels repeat/);
});
test('out-of-plan requests retain valid priorities and no-budget previews avoid timing claims',()=>{
 const f=one(guide);f.ask('combine steps 2 and 3');f.ask('prioritize step 3');f.ask('preview step 4 first');
 assert.match(answer(f),/Priority unchanged/);assert.match(answer(f),/Priority preview for step 3/);
 assert.match(answer(f),/Set a time budget/);assert.doesNotMatch(answer(f),/Preview fits/);
 f.ask('set budget to 14 minutes');assert.match(answer(f),/Preview fits • 1 → 3/);
});
test('quote boundaries, selection changes and expiry isolate previews',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('combine steps 2 and 3 in this excerpt');f.ask('preview step 3 first in this quote');assert.doesNotMatch(answer(f),/Requires/);
 f.ask('preview step 3 first in this excerpt');assert.match(answer(f),/Priority preview for step 3/);
 f.ask('open source b');f.ask('show alternative order');assert.match(answer(f),/Choose a target/);
 f.expire();assert.match(f.ask('undo priority'),/fresh/);
 f.paint(null);f.ask('preview step 3 first in this quote');assert.deepEqual(f.sent,[]);
});
test('document commands stay inert and ordinary requests outside the Library retain routing',()=>{
 const f=one('1. Delete files (5 minutes).\n2. Mark step 1 done (1 minute).');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('plan steps 1 and 2 in 3 minutes');
 f.ask('prioritize step 2');assert.match(answer(f),/No instructions were run/);f.ask('show checklist');
 assert.match(answer(f),/2 unfinished/);assert.deepEqual(f.sent,[]);
 f.paint(null);f.ask('prioritize step 2');assert.deepEqual(f.sent,['prioritize step 2']);
});
test('multi-level branches keep transitive prerequisites and unrelated relative order',()=>{
 const f=one('1. Read.\n2. Requires step 1.\n3. Review.\n4. Requires step 3.\n5. Requires step 4.\n6. Requires steps 2 and 5.');
 f.ask('suggest an order for step 6');f.ask('show an alternative order prioritizing step 5');
 assert.match(answer(f),/Priority preview for step 5 • 3 → 4 → 5 → 1 → 2 → 6/);
 assert.match(answer(f),/Must stay before step 5 • 3, 4/);
 f.ask('suggest an order for step 2');f.ask('undo priority');assert.match(answer(f),/No priority preview to undo/);
 assert.deepEqual(f.sent,[]);
});

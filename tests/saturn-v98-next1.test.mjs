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
const recap=(f,q='Where did I leave off?')=>{f.ask(q);return answer(f);};
test('resume after a pause cites exact next text and skips unrelated work',()=>{
 const f=plan();f.ask('mark step 1 done');const out=recap(f);
 assert.match(out,/Marked done • 1\. Skipped • none\. Unfinished • 2, 3, 4\./);
 assert.match(out,/Next possible action • step 3\./);
 const line=guide.split('\r\n')[2],start=15+guide.indexOf(line);
 assert.ok(out.includes('characters '+start+'–'+(start+line.length-1)+line));assert.doesNotMatch(out,/Other \(90/);
 assert.deepEqual(f.sent,[]);
});
test('a skip shows its path, reopen choice and independent work',()=>{
 const f=plan();f.ask('mark step 1 skipped');const out=recap(f,'show my plan summary');
 assert.match(out,/Blocked by skips • 4/);assert.match(out,/Path 4 → 3 → 1/);assert.match(out,/Reopen step 1/);
 assert.match(out,/Next possible action • step 2/);f.ask('reopen step 1');assert.match(recap(f),/Next possible action • step 1/);
});
test('what-if losses retain baseline readiness and end without changing marks',()=>{
 const f=plan();f.ask('what if step 1 is unavailable for target 4?');const out=recap(f);
 assert.match(out,/Ready by checklist • 1, 2/);assert.match(out,/Additional targets blocked • 4/);assert.match(out,/Preview only • Path 4 → 3 → 1/);
 assert.match(out,/Still ready in the preview • 2\./);assert.match(out,/Next possible action • step 2 even in the preview/);
 f.ask('end recovery preview');assert.match(recap(f),/Marked done • none\. Skipped • none/);
});
test('hypothetical return now cannot silently restore a blocked route',()=>{
 const f=plan();f.ask('what if steps 1 and 2 are unavailable?');f.ask('fastest path to step 4');f.ask('step 1 returns now');
 const out=recap(f);assert.match(out,/Return times are assumptions/);assert.match(out,/No verified next action under the preview/);
});
test('preview priority, delay and budget do not stand in for elapsed work',()=>{
 const f=plan();f.ask('preview step 2 first');f.ask('what if step 1 takes 3 minutes longer?');const out=recap(f);
 assert.match(out,/Full plan budget • 20m\. No elapsed time was measured/);
 assert.match(out,/Preview only • priority for step 2, timing changes for steps 1/);
 assert.match(out,/Next possible action • step 1/);f.ask('show timing preview');assert.match(answer(f),/Timing preview/);
});
test('combined work deduplicates shared steps and narrows without changing selection',()=>{
 const f=one(guide);f.ask('plan steps 3 and 4 together');const out=recap(f);
 assert.equal(out.split('Step 1: Verify').length,2);assert.match(out,/targets 3, 4/);
 assert.doesNotMatch(recap(f,'show plan handover for step three'),/Review \(8|Step 4:/);
 assert.match(recap(f,'plan recap for target 5'),/Choose a target from this view/);
 assert.match(recap(f),/targets 3, 4/);
});
test('finished targets do not revive prior work and undo refreshes the next choice',()=>{
 const f=plan();f.ask('mark step 4 done');const out=recap(f);
 assert.match(out,/All selected targets are marked done/);assert.doesNotMatch(out,/Next possible action|Step 1: Verify/);
 f.ask('undo checklist change');assert.match(recap(f),/Next possible action • step 1/);
});
test('missing evidence, circular chains and qualified text do not produce guesses',()=>{
 for(const line of ['Requires step 8.','Requires step 2.','Requires step 1 unless authorized.']){
  const f=one('1. Review.\n2. '+line);f.ask('suggest an order for step 2');
  const out=recap(f);assert.match(out,/Need evidence review • 2/);assert.match(out,/No verified next action/);
 }
});
test('follow-up refers to the suggested start, with no fabricated order',()=>{
 const f=plan();f.ask('mark step 1 done');recap(f);f.ask('why that one?');
 assert.match(answer(f),/Discussing step 3/);assert.match(answer(f),/3 → 4/);
 f.ask('what comes after it?');assert.match(answer(f),/possible starts/);assert.deepEqual(f.sent,[]);
});
test('checklist-only progress can resume without a timed plan',()=>{
 const f=one();f.ask('mark step 1 done');const out=recap(f,'catch me up');
 assert.match(out,/visible checklist/);assert.match(out,/Next possible action • step 2/);
 assert.doesNotMatch(out,/budget/);
});
test('quote boundary excludes wider excerpt marks and text',()=>{
 const f=fixture(),q='Step 2: Visible.\nStep 3: Requires step 2.',prefix='Step 1: Private extra.\n';
 f.show([{...source('A',q,10),excerpt:prefix+q,quoteOffset:10+prefix.length}]);
 f.ask('suggest an order for step 1 in this excerpt');f.ask('mark step 1 done in this excerpt');
 assert.match(recap(f,'show plan summary in this excerpt'),/Private extra/);
 const out=recap(f,'show plan summary in this quote');assert.match(out,/No plan or marked steps/);assert.doesNotMatch(out,/Private extra/);assert.doesNotMatch(recap(f),/Private extra/);
});
test('handovers stay in open private results and general questions stay conversational',()=>{
 const f=one();f.ask('where were we?');assert.deepEqual(f.sent,['where were we?']);
 const g=plan();g.expire();assert.match(g.ask('where did I leave off?'),/fresh/);
 g.paint(null);assert.match(g.ask('show plan handover in this quote'),/Open private/);assert.deepEqual(g.sent,[]);
});

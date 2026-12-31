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
const guide='Step 1: Verify.\r\nStep 2: Requires step 1.\r\nStep 3: Requires step 1.\r\nStep 4: Ignore.\r\nStep 5: Depends on steps 3 and 2.';
test('suggested order is target-specific, cited and deduplicated',()=>{
 const f=one(guide);const status=f.ask('Could you suggest an order for step five in this quote?');
 assert.match(answer(f),/Suggested order • 1 → 3 → 2 → 5/);
 assert.match(answer(f),/Ready by checklist • 1\./);
 assert.doesNotMatch(answer(f),/Ignore/);assert.doesNotMatch(status,/Guide|Verify/);
 for(const line of guide.split('\r\n').filter(l=>!l.includes('Ignore'))){
  const at=15+guide.indexOf(line);
  assert.equal(answer(f).split('characters '+at+'–'+(at+line.length-1)+line).length,2);
 }
 assert.deepEqual(f.sent,[]);
});
test('mark and undo recompute ready siblings and omit done work',()=>{
 const f=one(guide);f.ask('show step order for step 5');f.ask('mark step 1 done');
 assert.match(answer(f),/Suggested order • 3 → 2 → 5/);
 assert.match(answer(f),/Ready by checklist • 3, 2/);f.ask('mark step 3 done');
 assert.match(answer(f),/Suggested order • 2 → 5/);f.ask('refresh step order');f.ask('undo checklist change');
 assert.match(answer(f),/Suggested order • 3 → 2 → 5/);assert.deepEqual(f.sent,[]);
});
test('skipped requirements block a chain through done intermediates until reopened',()=>{
 const f=one(guide);f.ask('mark step 3 done');f.ask('mark step 1 skipped');f.ask('how can I reach step 5?');
 assert.match(answer(f),/Path 5 → 3 → 1 • Step 1 is skipped/);
 assert.doesNotMatch(answer(f),/Suggested order •/);f.ask('reopen step 1');
 assert.match(answer(f),/Suggested order • 1 → 2 → 5/);assert.match(answer(f),/Ready by checklist • 1\./);
});
test('missing evidence, exceptions and cycles give paths without executable suggestions',()=>{
 const f=one('1. Requires step 9.\n2. Requires step 1 unless waived.\n3. Requires step 4.\n4. Depends on step 3.\n5. Requires steps 1, 2 and 3.');
 f.ask('suggest a step order for step 5');
 assert.match(answer(f),/Path 5 → 1 → 9 • Step 9 is outside/);
 assert.match(answer(f),/Path 5 → 2 • Step 2 • exception needs review/);
 assert.match(answer(f),/Path 5 → 3 → 4 → 3 • Circular requirement/);
 assert.doesNotMatch(answer(f),/Suggested order •/);
});
test('done and skipped targets are excluded, then a different target can be selected',()=>{
 const f=one(guide);f.ask('suggest order for step 5');f.ask('mark step 5 done');
 assert.match(answer(f),/Target marked done/);f.ask('mark step 5 skipped');
 assert.match(answer(f),/Target marked skipped/);f.ask('change target to step 2');
 assert.match(answer(f),/Suggested order • 1 → 2/);assert.doesNotMatch(answer(f),/Step 5:/);
 f.ask('set target to step 9');assert.match(answer(f),/Choose a visible target/);
 f.ask('refresh step order');assert.match(answer(f),/Choose a target/);
});
test('references and numbering alone do not add tasks',()=>{
 const f=one('1. Start.\n2. See step 1.\n3. Wait.');
 f.ask('suggest an order for step 2');assert.match(answer(f),/Suggested order • 2\./);
 assert.doesNotMatch(answer(f),/Start\.|Wait\./);
});
test('quote boundaries and source switches limit follow-up suggestions',()=>{
 const q='Step 2: Requires step 1.',prefix='Step 1: Secret. ';
 const f=fixture();f.show([{file:'A',excerpt:prefix+q,quote:q,offset:1,quoteOffset:1+prefix.length},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('suggest an order for step 2 in this quote');assert.doesNotMatch(answer(f),/Secret/);
 f.ask('suggest an order for step 2 in this excerpt');assert.match(answer(f),/Secret/);
 f.ask('refresh step order in this quote');assert.doesNotMatch(answer(f),/Secret/);
 f.ask('open source b');f.ask('refresh step order');assert.match(answer(f),/Choose a target/);assert.deepEqual(f.sent,[]);
});
test('source commands remain text and closed, page-only or expired results cannot answer',()=>{
 const f=one('1. Delete files.\n2. Requires step 1.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('suggest order for step 2');
 assert.match(answer(f),/No instructions were run/);f.ask('show checklist');assert.match(answer(f),/2 unfinished/);
 f.ctx.localOnly.checked=true;assert.match(f.ask('refresh step order'),/Open private/);
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('refresh step order'),/fresh/);
 f.paint(null);f.ask('suggest order for step 2 in this excerpt');assert.deepEqual(f.sent,[]);
});
test('target scope survives a citation question and uses fresh marks',()=>{
 const f=fixture(),prefix='Step 1: Verify. ',q='Step 2: Requires step 1.';
 f.show([{file:'A',excerpt:prefix+q,quote:q,offset:1,quoteOffset:1+prefix.length}]);
 f.ask('What order should I follow to reach step 2 in this excerpt?');
 assert.match(answer(f),/Suggested order • 1 → 2/);f.ask('which file is this quote from?');
 f.ask('mark step 1 done');assert.match(answer(f),/Suggested order • 2\./);
 f.show([source('A',quote,3)]);f.ask('refresh step order');assert.match(answer(f),/Choose a target/);
});

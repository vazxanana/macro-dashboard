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
const guide='Step 1: Verify.\r\nStep 2: Review.\r\nStep 3: Requires step 1.\r\nStep 4: Requires step 1.\r\nStep 5: Requires steps 1 and 2.\r\nStep 6: Requires step 2.';
test('direct impact and wider reach include exact evidence and omit unrelated entries',()=>{
 const f=one(guide);const status=f.ask('Which unfinished step unblocks the most work for targets 3, 4 and 5?');
 assert.match(answer(f),/Most targets made ready on verified paths • 1 \(2 targets/);
 assert.match(answer(f),/Most affected targets • 1 \(3 targets/);
 assert.match(answer(f),/Step 1 would make ready • 3, 4\. Still waiting on other steps • 5/);
 const line=guide.split('\r\n')[4],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.equal(answer(f).split('Step 1: Verify.').length,2);
 assert.doesNotMatch(answer(f),/Step 6:/);assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('ties name both candidates and the targets behind the equal counts',()=>{
 const f=one(guide);f.ask('Review critical blockers for steps 3, 5 and 6');
 assert.match(answer(f),/Tied for most targets made ready on verified paths • 1, 2 \(1 target each/);
 assert.match(answer(f),/Tied for most affected targets • 1, 2/);
 assert.match(answer(f),/Step 1 would make ready • 3\./);assert.match(answer(f),/Step 2 would make ready • 6\./);
});
test('shared indirect paths count only once without claiming an immediate unlock',()=>{
 const f=one(guide+'\n7. Requires steps 3 and 4.\n8. Requires step 3.');
 f.ask('rank blockers for steps 7 and 8');
 assert.match(answer(f),/No single ready step/);assert.match(answer(f),/Most affected targets • 1 \(2 targets/);
 assert.match(answer(f),/Step 1 would make ready • none\. Still waiting on other steps • 7, 8/);
 assert.doesNotMatch(answer(f),/Step 3 would make ready/);
});
test('mark, skip, reopen and undo refresh the selection without consuming checklist history',()=>{
 const f=one(guide);f.ask('review blockers for steps 3 and 5');f.ask('mark step 1 done');
 assert.match(answer(f),/Already ready by checklist • 3/);assert.match(answer(f),/Step 2 would make ready • 5/);
 f.ask('mark step 2 skipped');assert.match(answer(f),/Unresolved targets • 5/);
 f.ask('reopen step 2');assert.match(answer(f),/Step 2 would make ready • 5/);
 f.ask('refresh blockers');f.ask('undo checklist change');assert.match(answer(f),/Step 2 is skipped/);
 assert.deepEqual(f.sent,[]);
});
test('done and skipped targets are excluded and a target never counts itself',()=>{
 const f=one(guide);f.ask('mark step 4 done');f.ask('mark step 6 skipped');
 f.ask('review blockers for steps 1, 3, 4 and 6');
 assert.match(answer(f),/Target 4 is marked done and excluded/);assert.match(answer(f),/Target 6 is marked skipped and excluded/);
 assert.match(answer(f),/Already ready by checklist • 1/);assert.match(answer(f),/Step 1 would make ready • 3\./);
});
test('cycles, missing evidence and qualified branches prevent an overall winner',()=>{
 const f=one(guide+'\n7. Requires step 7.\n8. Requires step 9.\n10. Requires step 1 unless waived.');
 f.ask('review blockers for steps 3, 7, 8 and 10');
 assert.match(answer(f),/Circular requirement/);assert.match(answer(f),/Step 9 is outside/);assert.match(answer(f),/exception needs review/);
 assert.match(answer(f),/Unresolved targets • 7, 8, 10/);assert.match(answer(f),/No overall winner/);
});
test('active combined targets support natural follow-ups and preserve the time budget',()=>{
 const f=one(guide);f.ask('plan steps 3 and 4 in 20 minutes');f.ask('which step unblocks the most?');
 assert.match(answer(f),/Reviewing targets • 3, 4/);f.ask('mark step 1 done');
 assert.match(answer(f),/Time budget • 20m/);assert.match(answer(f),/Already ready by checklist • 3, 4/);
 assert.match(answer(f),/No ready prerequisite to rank/);assert.deepEqual(f.sent,[]);
});
test('invalid selection, quote limits and source switching prevent stale evidence',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('review blockers for steps 3 and 4 in this quote');assert.doesNotMatch(answer(f),/Requires/);
 f.ask('review blockers for steps 3 and 4 in this excerpt');assert.match(answer(f),/Verify/);
 f.ask('review blockers for steps 3 and 3');assert.match(answer(f),/distinct visible/);
 f.ask('review blockers for steps 3 and 4 in this excerpt');f.ask('open source b');f.ask('refresh blockers');
 assert.doesNotMatch(answer(f),/Verify/);assert.deepEqual(f.sent,[]);
});
test('instructions remain inert and page-only, expired or closed results stay private',()=>{
 const f=one('1. Delete files.\n2. Requires step 1.\n3. Requires step 1.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('review blockers for steps 2 and 3');f.ask('show checklist');
 assert.match(answer(f),/3 unfinished/);f.ctx.localOnly.checked=true;assert.match(f.ask('refresh blockers'),/Open private/);
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('refresh blockers'),/fresh/);
 f.paint(null);f.ask('review blockers for steps 2 and 3 in this quote');assert.deepEqual(f.sent,[]);
});
test('a broader shared prerequisite does not outrank a step that actually makes a target ready',()=>{
 const f=one(guide+'\n7. Requires step 3.\n8. Requires step 4.');
 f.ask('Which step unblocks the most chosen work for steps 6, 7 and 8?');
 assert.match(answer(f),/Most targets made ready on verified paths • 2 \(1 target\)/);
 assert.match(answer(f),/Most affected targets • 1 \(2 targets,/);
 assert.match(answer(f),/Step 1 would make ready • none/);assert.deepEqual(f.sent,[]);
});

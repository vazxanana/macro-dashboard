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
const guide='Step 1: Verify.\r\nStep 2: Review.\r\nStep 3: Requires step 1.\r\nStep 4: Requires step 2.\r\nStep 5: Requires steps 3 and 4.\r\nStep 6: See step 1.';
test('hypothetical failure identifies blocked and independent targets with exact paths',()=>{
 const f=one(guide);f.ask('combine steps 3 and 4');const status=f.ask("What if I can't complete step 1?");
 assert.match(answer(f),/Blocked targets • 3\./);assert.match(answer(f),/Reachable targets • 4\./);
 assert.match(answer(f),/Path 3 → 1 • Step 1 is unavailable/);
 assert.match(answer(f),/Independent work ready now • 2\./);assert.match(answer(f),/Step 4 can follow after • 2/);
 const line=guide.split('\r\n')[2],start=15+guide.indexOf(line);
 assert.ok(answer(f).includes('characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(answer(f),/See step 1/);assert.doesNotMatch(status,/Verify|Guide/);assert.deepEqual(f.sent,[]);
});
test('a blocked single target retains independent sibling work and never offers the target',()=>{
 const f=one(guide);f.ask('suggest order for step 5');f.ask('What can I still do if I cannot finish step one?');
 assert.match(answer(f),/Path 5 → 3 → 1/);assert.match(answer(f),/Blocked targets • 5/);
 assert.match(answer(f),/Independent work ready now • 2\./);assert.match(answer(f),/Step 4 can follow after • 2/);
 assert.doesNotMatch(answer(f),/Step 5 can follow/);
});
test('real skips stay unsatisfied after reopening until completed',()=>{
 const f=one(guide);f.ask('combine steps 3 and 4');f.ask('mark step 1 skipped');f.ask('what can continue with skipped steps?');
 assert.match(answer(f),/Step 1 is skipped/);assert.match(answer(f),/Blocked targets • 3/);
 f.ask('reopen step 1');assert.match(answer(f),/Step 3 can follow after • 1/);
 f.ask('mark step 1 done');assert.match(answer(f),/Independent work ready now • 3, 2/);
 f.ask('undo checklist change');assert.match(answer(f),/Step 3 can follow after • 1/);assert.deepEqual(f.sent,[]);
});
test('unavailable and skipped prerequisites combine without a silent waiver',()=>{
 const f=one(guide);f.ask('mark step 2 skipped');f.ask('what can I do without step 1 for targets 3, 4 and 5?');
 assert.match(answer(f),/Blocked targets • 3, 4, 5/);assert.match(answer(f),/No independent unfinished work/);
 assert.match(answer(f),/Path 5 → 4 → 2/);assert.match(answer(f),/Path 5 → 3 → 1/);
 f.ask('end recovery preview');f.ask('show checklist');assert.match(answer(f),/0 marked done • 1 skipped • 5 unfinished/);
});
test('unresolved paths are distinct from demonstrated blocks and ordinary references',()=>{
 const f=one(guide+'\n7. Requires step 9.\n8. Requires step 1 unless waived.\n10. Requires step 10.');
 f.ask('step 1 is unavailable for targets 3, 6, 7, 8 and 10');
 assert.match(answer(f),/Blocked targets • 3\. Unresolved targets • 7, 8, 10/);
 assert.match(answer(f),/Circular requirement/);assert.match(answer(f),/exception needs review/);
 assert.match(answer(f),/Independent work ready now • 6\./);assert.deepEqual(f.sent,[]);
});
test('done intermediates cannot hide a missing prerequisite and done marks cannot be overridden',()=>{
 const f=one(guide);f.ask('mark step 3 done');f.ask('what if step 1 is unavailable for target 5?');
 assert.match(answer(f),/Path 5 → 3 → 1/);
 f.ask('what if step 3 is unavailable?');assert.match(answer(f),/Done marks cannot be overridden/);
 f.ask('show checklist');assert.match(answer(f),/1 marked done/);
});
test('ending the hypothetical restores the timed order and leaves history untouched',()=>{
 const f=one(guide);f.ask('plan steps 3 and 4 in 20 minutes');f.ask('step 1 takes 5 minutes');
 f.ask('what if I cannot complete step 1?');f.ask('end recovery preview');
 assert.match(answer(f),/Combined order • 1 → 3 → 2 → 4/);assert.match(answer(f),/Time budget • 20m/);
 assert.match(answer(f),/Step 1 • 5m from your estimate/);f.ask('undo checklist change');assert.match(answer(f),/No visible checklist change/);
});
test('source and quote scope changes prevent recovery evidence leakage',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('what if step 2 is unavailable in this quote?');assert.doesNotMatch(answer(f),/Review\./);
 f.ask('what if step 2 is unavailable in this excerpt?');assert.match(answer(f),/Step 2: Review/);
 f.ask('open source b');f.ask('refresh recovery');assert.doesNotMatch(answer(f),/Verify|Review\./);
 assert.deepEqual(f.sent,[]);
});
test('inert commands, closed results and expired selection remain private',()=>{
 const f=one('1. Delete files.\n2. Requires step 1.');f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('what if step 1 is unavailable?');assert.match(answer(f),/No instructions were run/);f.ask('show checklist');assert.match(answer(f),/2 unfinished/);
 f.expire();assert.match(f.ask('refresh recovery'),/fresh/);
 f.paint(null);f.ask('what if step 1 is unavailable in this quote?');assert.deepEqual(f.sent,[]);
});
test('short follow-up uses current skips and separates the original plan from a hypothetical',()=>{
 const f=one(guide);f.ask('combine steps 3 and 4');f.ask('mark step 1 skipped');
 f.ask('what can I still do?');assert.match(answer(f),/Blocked targets • 3\./);
 f.ask('what if step 2 is unavailable?');f.ask('refresh step order');
 assert.match(answer(f),/Original plan only/);f.ask('refresh recovery');assert.match(answer(f),/Blocked targets • 3, 4/);
 assert.deepEqual(f.sent,[]);
});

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
const guide='Step 1: Verify.\r\nStep 2: Review.\r\nStep 3: Check.\r\nStep 4: Requires step 1.\r\nStep 5: Requires step 1.\r\nStep 6: Requires step 2.\r\nStep 7: Requires steps 1 and 2.\r\nStep 8: Requires steps 2 and 3.\r\nStep 9: See step 1.';
function preview(ids='4, 5, 6, 7, 8 and 9'){
 const f=one(guide);f.ask('What if steps 1, 2 and 3 are unavailable for targets '+ids+'?');return f;
}
test('best single return uses exact cited work and excludes already reachable targets',()=>{
 const f=preview();const status=f.ask('Which one prerequisite would unlock most selected work?');
 assert.match(answer(f),/Highest verified gain • 2 newly reachable targets/);
 assert.match(answer(f),/Restore 1 • newly reachable targets • 4, 5/);assert.match(answer(f),/Already reachable • 9/);
 const line=guide.split('\r\n')[3],at=15+guide.indexOf(line);
 assert.equal(answer(f).split('characters '+at+'–'+(at+line.length-1)+line).length,2);
 assert.doesNotMatch(status,/Guide|Verify/);assert.deepEqual(f.sent,[]);
});
test('best pair accounts for jointly blocked work and compares the single gain',()=>{
 const f=preview();f.ask('What if two can be resolved?');
 assert.match(answer(f),/one return 2, up to two returns 4/);
 assert.match(answer(f),/Restore 1 \+ 2 • newly reachable targets • 4, 5, 6, 7/);
 assert.match(answer(f),/Require both returns • 7/);assert.deepEqual(f.sent,[]);
});
test('pair-only gain is found even if neither single helps',()=>{
 const f=preview('7');f.ask('rank recovery options');assert.match(answer(f),/No additional verified target/);
 f.ask('what if I can resolve two prerequisites?');assert.match(answer(f),/one return 0, up to two returns 1/);
 assert.match(answer(f),/Require both returns • 7/);
});
test('single ties explain the different targets without choosing one',()=>{
 const f=preview('4 and 6');f.ask('which prerequisite would unlock the most?');
 assert.match(answer(f),/Tie • 2 choices • 1 newly reachable target per choice/);
 assert.match(answer(f),/Restore 1 • newly reachable targets • 4/);
 assert.match(answer(f),/Restore 2 • newly reachable targets • 6/);
});
test('tied pairs retain distinct evidence and no padded pair is invented',()=>{
 const f=preview('7 and 8');f.ask('which two prerequisites would unblock the most?');
 assert.match(answer(f),/Tie • 2 choices/);assert.match(answer(f),/Require both returns • 7/);assert.match(answer(f),/Require both returns • 8/);
 f.ask('change recovery targets to step 4');f.ask('rank recovery pairs');
 assert.doesNotMatch(answer(f),/Restore 1 \+|Tie •/);
});
test('specific pair projections do not edit the recovery set or history',()=>{
 const f=preview();f.ask('what if I restore steps two and three?');
 assert.match(answer(f),/Restore 2 \+ 3 • newly reachable targets • 6, 8/);
 f.ask('undo recovery change');assert.match(answer(f),/No earlier recovery change/);
 assert.match(answer(f),/unavailable steps 1, 2, 3/);
 f.ask('what if I restore steps 1 and 1?');assert.match(answer(f),/distinct unavailable/);
 f.ask('what if I restore step 5?');assert.match(answer(f),/distinct unavailable/);
});
test('nested losses behind another loss and shared paths count each target once',()=>{
 const f=one('1. Verify.\n2. Requires step 1.\n3. Requires steps 2 and 1.');
 f.ask('what if steps 1 and 2 are unavailable for target 3?');f.ask('rank recovery pairs');
 assert.match(answer(f),/one return 0, up to two returns 1/);
 assert.match(answer(f),/Unfinished order • 1 → 2 → 3/);assert.match(answer(f),/still be unfinished/);
});
test('three returns needed are not silently reduced to two',()=>{
 const f=one(guide+'\n10. Requires steps 1, 2 and 3.');
 f.ask('what if steps 1, 2 and 3 are unavailable for target 10?');f.ask('rank recovery pairs');
 assert.match(answer(f),/needs more than 2 restorations/);assert.match(answer(f),/No additional verified target/);
});
test('skipped requirements are simulated as unfinished and marks remain untouched',()=>{
 const f=one(guide);f.ask('combine steps 4 and 7');f.ask('mark step 1 skipped');f.ask('mark step 2 skipped');
 f.ask('what if two can be resolved?');assert.match(answer(f),/Unfinished order • 1 → 2 → 7/);
 f.ask('show checklist');assert.match(answer(f),/0 marked done • 2 skipped/);
 f.ask('undo checklist change');f.ask('rank recovery options');assert.match(answer(f),/Restore 1 • newly reachable targets • 4, 7/);
});
test('uncertain, circular and missing evidence never count as verified gains',()=>{
 const f=one('1. Check.\n2. Requires step 1 unless waived.\n3. Requires steps 1 and 9.\n4. Requires steps 1 and 4.');
 f.ask('step 1 is unavailable for targets 2, 3 and 4');f.ask('rank recovery options');
 assert.match(answer(f),/Unresolved targets • 2, 3, 4/);assert.match(answer(f),/No overall winner/);
 assert.match(answer(f),/Circular requirement/);assert.match(answer(f),/No additional verified target/);
});
test('done and unavailable targets never count themselves, and corrections refresh scores',()=>{
 const f=preview('1, 4, 5 and 6');f.ask('mark step 4 done');f.ask('rank recovery options');
 assert.match(answer(f),/targets excluded • 1, 4/);assert.match(answer(f),/Tie • 2 choices/);
 f.ask('step 2 is available again');f.ask('rank recovery options');assert.match(answer(f),/Already reachable • 6/);
 assert.match(answer(f),/Restore 1 • newly reachable targets • 5/);
});
test('scopes, stale results and embedded commands cannot change private state',()=>{
 const f=fixture(),q='Step 1: Delete files.';
 f.ctx.reader={handle(){throw Error('execution');}};
 f.show([{file:'A',excerpt:q+' Step 2: Requires step 1.',quote:q,quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('step 1 is unavailable for target 2 in this excerpt');f.ask('rank recovery options in this quote');
 assert.doesNotMatch(answer(f),/Requires/);f.ask('rank recovery options in this excerpt');assert.match(answer(f),/Delete files/);
 f.ask('open source b');f.ask('rank recovery options');assert.doesNotMatch(answer(f),/Delete files/);
 f.expire();assert.match(f.ask('rank recovery pairs'),/fresh/);
 f.paint(null);f.ask('rank recovery options in this quote');assert.deepEqual(f.sent,[]);
});

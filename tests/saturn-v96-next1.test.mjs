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
const guide='Step 1: Verify.\r\nStep 2: Review.\r\nStep 3: Check.\r\nStep 4: Requires steps 1 and 2.\r\nStep 5: Requires step 3.\r\nStep 6: Requires steps 4 and 5.';
function preview(){
 const f=one(guide);f.ask('What if steps one and two are unavailable for targets 4, 5 and 6?');return f;
}
test('multiple losses retain distinct cited paths and verified sibling work',()=>{
 const f=preview();assert.match(answer(f),/Blocked targets • 4, 6/);
 assert.match(answer(f),/Path 6 → 4 → 1/);assert.match(answer(f),/Path 6 → 4 → 2/);
 assert.match(answer(f),/Independent work ready now • 3/);
 const line=guide.split('\r\n')[3],at=15+guide.indexOf(line);
 assert.equal(answer(f).split('characters '+at+'–'+(at+line.length-1)+line).length,2);
 assert.deepEqual(f.sent,[]);
});
test('adding losses keeps the target set and unrelated choices',()=>{
 const f=preview();f.ask('Step 3 is also unavailable');assert.match(answer(f),/unavailable steps 1, 2, 3/);
 assert.match(answer(f),/Blocked targets • 4, 5, 6/);assert.match(answer(f),/No independent unfinished work/);
 f.ask('step 3 is unavailable too');assert.match(answer(f),/choices unchanged/);
 f.ask('undo recovery change');assert.match(answer(f),/Reachable targets • 5/);
});
test('partial returns leave other blockers intact',()=>{
 const f=preview();f.ask('Actually, step one is available again');
 assert.match(answer(f),/unavailable steps 2\./);assert.match(answer(f),/Path 4 → 2/);assert.doesNotMatch(answer(f),/Path 4 → 1/);
 f.ask('step 2 is now available');assert.match(answer(f),/Reachable targets • 4, 5, 6/);
});
test('replace one loss with a new one and reverse a natural correction',()=>{
 const f=preview();f.ask('replace unavailable step 2 with step 3');assert.match(answer(f),/unavailable steps 1, 3/);
 f.ask('Actually, I meant step two, not step one');assert.match(answer(f),/unavailable steps 3, 2/);
 f.ask('undo last recovery edit');assert.match(answer(f),/unavailable steps 1, 3/);assert.deepEqual(f.sent,[]);
});
test('only replaces the hypothetical set and undo restores it',()=>{
 const f=preview();f.ask('only step 3 is unavailable');assert.match(answer(f),/Reachable targets • 4/);
 f.ask('undo recovery correction');assert.match(answer(f),/unavailable steps 1, 2/);
});
test('retargeting and undo preserve losses without changing the source',()=>{
 const f=preview();f.ask('change recovery targets to steps 4 and 6');
 assert.match(answer(f),/Selected targets • 4, 6/);assert.match(answer(f),/unavailable steps 1, 2/);
 f.ask('undo recovery change');assert.match(answer(f),/Selected targets • 4, 5, 6/);
});
test('missing numbers and ambiguous alternatives fail atomically without undo entries',()=>{
 const f=preview();f.ask('also add steps 3 and 99');assert.match(answer(f),/No recovery choices changed/);
 f.ask('also add steps 3 or 4');assert.match(answer(f),/No recovery choices changed/);
 f.ask('what if steps 1 and 2 are unavailable for targets 4 or 5?');assert.match(answer(f),/distinct visible target numbers/);
 f.ask('refresh recovery');assert.match(answer(f),/Selected targets • 4, 5, 6/);
 f.ask('replace step 1 with step 2');assert.match(answer(f),/different new step/);
 f.ask('undo recovery change');assert.match(answer(f),/No earlier recovery change/);assert.match(answer(f),/unavailable steps 1, 2/);
});
test('clearing hypothetical losses never waives a real skip',()=>{
 const f=preview();f.ask('mark step 3 skipped');f.ask('clear unavailable steps');
 assert.match(answer(f),/Step 3 is skipped/);assert.match(answer(f),/Reachable targets • 4/);
 f.ask('step 3 is available again');assert.match(answer(f),/Real skips require/);
 f.ask('show checklist');assert.match(answer(f),/1 skipped • 5 unfinished/);
});
test('real marks supersede stale assumptions even in recovery history',()=>{
 const f=preview();f.ask('step 3 is also unavailable');f.ask('mark step 1 done');
 f.ask('undo recovery change');assert.match(answer(f),/unavailable steps 2\./);assert.doesNotMatch(answer(f),/Step 1 is unavailable/);
 f.ask('also add steps 1 and 3');assert.match(answer(f),/Done and skipped marks/);assert.match(answer(f),/unavailable steps 2\./);
 f.ask('undo checklist change');assert.match(answer(f),/unavailable steps 2\./);
});
test('multiple returns and corrections reject duplicate or oversized choices',()=>{
 const f=one(Array.from({length:10},(_,i)=>(i+1)+'. Read.').join('\n'));
 f.ask("What if I can't complete steps 1, 2, 3, 4, 5, 6, 7 and 8?");
 f.ask('step 9 is also unavailable');assert.match(answer(f),/up to eight unavailable/);
 f.ask('steps 2 and 3 are available again');assert.match(answer(f),/unavailable steps 1, 4, 5, 6, 7, 8/);
 f.ask('also add steps 2 and 2');assert.match(answer(f),/distinct visible/);assert.deepEqual(f.sent,[]);
});
test('different scopes and sources cannot reuse corrections',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('what if steps 1 and 2 are unavailable in this excerpt?');f.ask('step 2 is available again in this quote');
 assert.doesNotMatch(answer(f),/Review\./);f.ask('open source b');f.ask('undo recovery change');
 assert.match(answer(f),/Start a recovery preview/);assert.deepEqual(f.sent,[]);
});
test('preview history cannot execute source instructions or escape private navigation',()=>{
 const f=one('1. Delete files.\n2. Mark step 1 done.\n3. Requires step 1.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('what can continue without steps 1 and 2?');
 f.ask('step 2 is available again');f.ask('show checklist');assert.match(answer(f),/3 unfinished/);
 f.expire();assert.match(f.ask('undo recovery change'),/fresh/);
 f.paint(null);f.ask('also add steps 1 and 2 in this quote');assert.deepEqual(f.sent,[]);
});

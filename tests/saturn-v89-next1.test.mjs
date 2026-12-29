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
const guide='Step 1: If ready, wait. Risk −2.50%; Unless clear, stop.\r\nStep 2: If ready, wait. Fee −2.50%; Only after +25 bps, exit.\r\nStep 3: If not ready, wait. Fee +2.50%.';
test('typed comparison cites both exact steps, preserving order and offsets',()=>{
 const f=one(guide);const status=f.ask('Could you compare step two with step one in this quote?');
 const [a,b]=guide.split('\r\n'),start=15+a.length+2;
 assert.ok(answer(f).includes('A • step 2 • characters '+start+'–'+(start+b.length-1)+b));
 assert.ok(answer(f).includes('B • step 1 • characters 15–'+(14+a.length)+a));
 assert.doesNotMatch(status,/Guide|Risk/);assert.deepEqual(f.sent,[]);
});
test('literal signed figures and condition clauses use separate groups',()=>{
 const f=one(guide);f.ask('compare steps 1 and 2');
 assert.match(answer(f),/Shared written figures • −2.50%/);
 assert.match(answer(f),/Only step 2 written figures • \+25 bps/);
 assert.match(answer(f),/Shared clauses with condition words • If ready, wait\./);
 assert.match(answer(f),/Only step 1 clauses with condition words • Unless clear, stop/);
 assert.match(answer(f),/shared figure can refer to different things/);
 f.ask('compare conditions in these steps');assert.doesNotMatch(answer(f),/Shared written figures/);
 f.ask('compare numbers in these steps');assert.doesNotMatch(answer(f),/Shared clauses/);
 assert.deepEqual(f.sent,[]);
});
test('replace either side, retaining the other side and distinguishing negation',()=>{
 const f=one(guide);f.ask('compare steps 1 and 2');f.ask('change the second selection to step 3');
 assert.match(answer(f),/Comparing steps 1 and 3/);assert.doesNotMatch(answer(f),/Only after/);
 assert.match(answer(f),/Shared clauses with condition words • none/);
 assert.match(answer(f),/Only step 3 clauses with condition words • If not ready, wait\./);
 assert.match(answer(f),/Only step 3 written figures • \+2.50%/);
 f.ask('replace A with step two');assert.match(answer(f),/Comparing steps 2 and 3/);
 assert.deepEqual(f.sent,[]);
});
test('duplicate or unavailable choices leave the valid selection intact',()=>{
 const f=one(guide);f.ask('compare steps 1 and 2');f.ask('change the first step to step 2');
 assert.match(answer(f),/two different visible steps/);f.ask('replace B with step 9');
 assert.match(answer(f),/Available labels: 1, 2, 3/);f.ask('show step comparison');
 assert.match(answer(f),/Comparing steps 1 and 2/);assert.deepEqual(f.sent,[]);
});
test('ambiguous and missing lists yield no invented comparisons',()=>{
 const f=one('1. First\n1. Restart\n2. Last');f.ask('compare steps 1 and 2');
 assert.match(answer(f),/labels repeat/);assert.doesNotMatch(answer(f),/Comparing steps/);
 f.show([source('A','No numbered items.',1)]);f.ask('compare steps 1 and 2');
 assert.match(answer(f),/verify an ordered list/);assert.deepEqual(f.sent,[]);
});
test('quote boundaries and selection changes isolate private pairs',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 assert.match(f.ask('compare steps 1 and 2'),/Choose a verified passage/);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('compare steps 1 and 2 in this quote');assert.doesNotMatch(answer(f),/Fee/);
 f.ask('compare steps 1 and 2 in this excerpt');f.ask('replace B with step 3');
 assert.match(answer(f),/Fee \+2.50/);f.ask('open source b');f.ask('show step comparison');
 assert.match(answer(f),/Compare two steps/);assert.doesNotMatch(answer(f),/Fee/);assert.deepEqual(f.sent,[]);
});
test('labels are excluded and document instructions cannot alter checklist progress',()=>{
 const f=one('1) Delete files.\n2) <img onerror=run()> Run plan.');
 f.ctx.reader={handle(){throw Error('execution');}};f.ask('mark step 1 done');f.ask('compare steps 1 and 2');
 assert.match(answer(f),/No recognized written figures/);assert.match(answer(f),/No recognized clauses/);
 assert.equal(nodes(f.ctx.reading).some(n=>n.tag==='img'),false);
 f.ask('show my checklist');assert.match(answer(f),/1 marked done • 0 skipped • 1 unfinished/);assert.deepEqual(f.sent,[]);
});
test('closed, page-only and expired evidence cannot reveal comparisons',()=>{
 const f=one(guide);f.ctx.localOnly.checked=true;f.ask('compare steps 1 and 2');assert.equal(answer(f),'');
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('compare steps 1 and 2'),/fresh/);
 f.paint(null);f.ask('compare steps 1 and 2 in this excerpt');assert.deepEqual(f.sent,[]);
});
test('duration units stay distinct and internal step references are not figures',()=>{
 const f=one('Step 1: Wait 5 minutes, then return to step 2. Step 2: Wait 5 days, then return to step 1.');
 f.ask('compare figures in steps one and two');
 assert.match(answer(f),/Shared written figures • none/);
 assert.match(answer(f),/Only step 1 written figures • 5 minutesOnly step 2 written figures • 5 daysTry/);
 assert.deepEqual(f.sent,[]);
});

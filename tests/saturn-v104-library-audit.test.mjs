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
const both='If load is above 5 kg and count is at least 2, then close gate.';
function run(q,rule=both){const f=one(rule);f.ask(q);assert.deepEqual(f.sent,[]);return answer(f);}
const ask='Does this rule apply if ';
function begin(values='load is 5 kg and count is 2'){
 const f=one(both);f.ask(ask+values);return f;
}
function turn(f,q){f.ask(q);assert.deepEqual(f.sent,[]);return answer(f);}
const start=()=>{const f=one(both);turn(f,'Walk me through this rule');return f;};
test('a confirmed unchanged answer retires the active revision prompt',()=>{
 const f=begin();
 turn(f,'ask me about load');
 assert.match(turn(f,'5 kg'),/Same value/);
 assert.match(turn(f,'87 kg'),/No value was assigned/);
 assert.match(turn(f,'show my values'),/load • 5kg/);
 assert.match(turn(f,'undo'),/No previous change/);
});
test('deferral cancels a pending revision when no unanswered fields remain',()=>{
 const f=begin();turn(f,'ask me about count');
 assert.doesNotMatch(turn(f,'skip for now'),/What is count\?/);
 assert.match(turn(f,'19'),/No value was assigned/);
 assert.match(turn(f,'review my example'),/count • 2/);
});
test('undo recovers the previous focus even after an out-of-order answer',()=>{
 const f=start();turn(f,'ask the other one');turn(f,'8');
 assert.match(turn(f,'undo'),/What is count\?/);
 assert.match(turn(f,'3'),/Updated count • missing → 3/);
});
test('undo restores the last answer for a shorthand correction',()=>{
 const f=start();turn(f,'6 kg');turn(f,'3');turn(f,'undo');
 assert.match(turn(f,'I meant 7 kg'),/Updated load • 6kg → 7kg.*Still missing • count/);
});
for(const q of ['Actually, count: 3','I meant count: 3','correct count: 3']){
 test('named correction with colon stays in the private rule — '+q,()=>{
  const f=begin();assert.match(turn(f,q),/Updated count • 2 → 3/);
 });
}
for(const q of ['− 6 kg','my answer is + 6 kg','mass: 38 kg']){
 test('an unsupported numeric reply cannot escape to chat — '+q,()=>{
  const f=start();turn(f,q);
  assert.match(turn(f,'show my values'),/Still missing • load, count/);
 });
}
test('rejected correction keeps the pending prompt and preserves undo',()=>{
 const f=start();turn(f,'6 kg');turn(f,'3.5');
 assert.match(turn(f,'2'),/Your example meets/);
 assert.match(turn(f,'undo'),/6kg.*Still missing • count/);
});
test('unrelated chat is not intercepted',()=>{
 const f=start();f.ask('show my chart');assert.deepEqual(f.sent,['show my chart']);
});
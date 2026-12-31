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
test('a same-value correction does not consume undo',()=>{
 const f=begin();turn(f,'change load to 7 kg');turn(f,'set load to 7kg');
 assert.match(turn(f,'undo last change'),/Restored.*load • 5kg/);
});
test('repeating an initial value never invents history',()=>{
 const f=begin();turn(f,'set count to 2');
 assert.match(turn(f,'undo'),/No previous change/);
});
for(const [label,unit] of [['load in kg','kg'],['the load','kg'],['load in km','km']]){
 test('the same measurement cannot receive conflicting values through an alias — '+label,()=>{
  const r='If load is above 5 kg and '+label+' is below 4 '+unit+', close gate.';
  const out=run(ask+'load is 6 kg and '+label+' is 3 '+unit,r);
  assert.match(out,/Uncertain/);assert.doesNotMatch(out,/Your example meets/);
 });
}
for(const q of ['actually, count=4','I meant count =4','what if count=4?']){
 test('short equals correction stays private — '+q,()=>{
  const f=begin();
  assert.match(turn(f,q),/Updated count • 2 → 4/);
 });
}
test('leaving the walkthrough for chat clears private evidence',()=>{
 const f=begin('load is 83 kg and count is 773');
 f.ask('show my chart');
 assert.deepEqual(f.sent,['show my chart']);
 assert.equal(f.ctx.reading.followup.hasRule(),false);
 assert.doesNotMatch(text(f.ctx.reading),/83kg|773/);
});
test('changing to page-only mode cannot retain the private example for later corrections',()=>{
 const f=begin('load is 83 kg and count is 773');
 f.ctx.localOnly.checked=true;
 assert.match(f.ask('what source?'),/Open private/);
 assert.equal(f.ctx.reading.followup.hasRule(),false);
 assert.doesNotMatch(text(f.ctx.reading),/83kg|773/);
 assert.deepEqual(f.sent,[]);
});
test('different physical measurements using the same unit remain independent',()=>{
 const out=run(ask+'load is 6 kg and tare is 3 kg','If load is above 5 kg and tare is below 4 kg, close gate.');
 assert.match(out,/Your example meets/);
});
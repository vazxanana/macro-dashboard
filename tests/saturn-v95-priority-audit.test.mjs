import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
const text=n=>typeof n==='string'?n:n.textContent+n.children.map(text).join('');
function page(quote,prefix=''){
 const document={hidden:false,activeElement:null};
 const nodes=n=>typeof n==='string'?[]:[n,...n.children.flatMap(nodes)];
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',
  append(...args){this.children.push(...args);},replaceChildren(...args){this.children=args;},
  contains(item){return nodes(this).includes(item);},querySelector(t){return nodes(this).find(n=>n.tag===t);},
  focus(){document.activeElement=this;},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),input=element('textarea'),form={},status={},sent=[];
 const ctx={document,reading,element,input,form,status,panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},reader:null,pet:{},close:{},busy:false,live:null,ask:q=>sent.push(q)};
 const paint=runInNewContext(submit+'\n(function '+code+')',ctx);
 const show=(quote,prefix='',tail='')=>paint({status:'Results',rows:[{file:'Guide',offset:1,quoteOffset:prefix.length+1,quote,excerpt:prefix+quote+tail}],controls:[{label:'Reading help'}]});
 show(quote,prefix);
 const answer=()=>{
  const finder=reading.children.findIndex(n=>n.tag==='details'&&text(n.children[0]).startsWith('Find exact'));
  return text(reading.children[finder+1]);
 };
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});assert.deepEqual(sent,[]);return answer();};
 return {ask,show,ctx,get:t=>nodes(reading).find(n=>n.textContent===t)};
}

for(const line of ['Do step 1 first.','First do step 1.','Step 1 has to be done first.','Step 1 must come first.','Step 1 comes first.','Complete step 1 before starting.','Finish step 1 prior to this step.','Precondition: step 1.']){
 test('priority cannot move ahead of an explicit prerequisite — '+line,()=>{
  const f=page('1. Wait 4 minutes.\n2. '+line+' Wait 2 minutes.\n3. Wait 1 minute.');
  f.ask('plan steps 3 and 2 in 3 minutes');
  const a=f.ask('prioritize step 2');
  assert.match(a,/Priority preview for step 2 • 1 → 2 → 3/);
  assert.match(a,/Must stay before step 2 • 1\./);
  assert.match(a,/Preview fits • none/);
  assert.doesNotMatch(a,/Newly fits • 2/);
  assert.match(f.ask('mark step 1 done'),/Priority preview for step 2 • 2 → 3/);
 });
}
for(const tail of ['unless confidential','only after confidential','Requires step 9. Confidential.','Blocked by confidential.','and step 9. Confidential.']){
 test('an unfinished quote cannot establish a priority override — '+tail,()=>{
  const f=page('');
  f.show('1. Wait 4 minutes.\n2. Wait 2 minutes ','',tail);
  f.ask('plan steps 1 and 2 in 3 minutes in this quote');
  const a=f.ask('prioritize step 2');
  assert.match(a,/No alternative can be verified/);
  assert.doesNotMatch(a,/Priority preview for step|confidential|step 9/i);
 });
}
for(const requirement of ['Precondition: written approval.','Approval has to be completed first.','Clearance must come first.']){
 test('an unresolved external prerequisite prevents priority changes — '+requirement,()=>{
  const f=page('1. Wait 4 minutes.\n2. '+requirement+' Wait 2 minutes.');
  f.ask('plan steps 1 and 2 in 3 minutes');
  const a=f.ask('prioritize step 2');
  assert.match(a,/No alternative can be verified/);
  assert.doesNotMatch(a,/Priority preview for step/);
 });
}
test('a later numbered entry outside the quote does not invalidate the visible plan',()=>{
 const f=page('');
 f.show('1. Wait 4 minutes.\n2. Wait 2 minutes. ','','3. Confidential.');
 f.ask('plan steps 1 and 2 in 3 minutes in this quote');
 const a=f.ask('prioritize step 2');
 assert.match(a,/Priority preview for step 2 • 2 → 1/);
 assert.doesNotMatch(a,/Confidential/);
});
test('a completed intermediate cannot lift an unfinished prerequisite out of the priority branch',()=>{
 const f=page('1. Wait 5 minutes.\n2. Requires step 1. Wait 2 minutes.\n3. Requires step 2. Wait 1 minute.\n4. Wait 3 minutes.');
 f.ask('plan steps 4 and 3 in 5 minutes');
 f.ask('mark step 2 done');
 const a=f.ask('prioritize step 3');
 assert.match(a,/Priority preview for step 3 • 1 → 3 → 4/);
 assert.match(a,/Must stay before step 3 • 1\./);
 assert.match(a,/Preview fits • 1\. Time left • 0s/);
});

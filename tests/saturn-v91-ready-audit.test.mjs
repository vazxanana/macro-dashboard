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

const ready='is step 2 ready?';
for(const requirement of ['Needs step 9.','Step 9 must be completed.','Step 9 is mandatory.','Complete step 9 before continuing.','Finish step 9 first.']){
 test('missing completion evidence for '+requirement,()=>{
  const f=page('1. Review.\n2. '+requirement);
  const a=f.ask(ready);
  assert.match(a,/Step 2 • Uncertain/);
  assert.match(a,/Step 9 is outside this view/);
  assert.doesNotMatch(a,/Step 2 • Ready/);
 });
}
for(const line of ['Await clearance.','Proceed only with approval.','Approval is mandatory.','Do this subject to clearance.','Don’t proceed.','Cannot proceed.','No action permitted.']){
 test('external or negative wording needs review — '+line,()=>{
  const f=page('1. Review.\n2. '+line);
  assert.match(f.ask(ready),/Step 2 • Uncertain/);
 });
}
for(const line of ['Exemption applies.','Waiver available.','This requirement is optional.','Don’t use it.']){
 test('completed prerequisite cannot resolve '+line,()=>{
  const f=page('1. Review.\n2. Requires step 1. '+line);
  f.ask('mark step 1 done');
  assert.match(f.ask(ready),/Step 2 • Uncertain/);
  assert.doesNotMatch(f.ask('trace prerequisites for step 2'),/Step 2 explicitly requires|1\. Review/);
 });
}
for(const qualifier of ['unless','without','only when','except','before','after','subject to'])test('a condition cut off before '+qualifier+' prevents readiness without exposing private context',()=>{
 const f=page('');
 f.show('1. Review.\n2. Requires step 1','',' '+qualifier+' Secret approval is received.');
 f.ask('mark step 1 done');
 const a=f.ask('is step 2 ready in this quote?');
 assert.match(a,/possibly incomplete text/);
 assert.doesNotMatch(a,/Secret|Step 2 • Ready/);
});
test('a passing reference does not block or expose an unrelated step',()=>{
 const f=page('1. Confidential.\n2. See step 1 for an example.');
 const a=f.ask(ready);
 assert.match(a,/Step 2 • Ready/);
 assert.doesNotMatch(a,/Confidential/);
});

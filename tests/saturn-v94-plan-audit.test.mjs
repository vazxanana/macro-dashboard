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

for(const line of ['First complete step 1.','Complete step 1 first.','Step 1 must be finished first.','Step 1 must precede this step.','Step 1 is needed.','Blocked by step 1.','Prerequisite step 1.','Only proceed after completing step 1.','Finish step 1, then continue.']){
 test('explicit shared prerequisite is timed once — '+line,()=>{
  const f=page('1. Wait 6 minutes.\n2. '+line+' Wait 2 minutes.\n3. Requires step 1. Wait 3 minutes.');
  const result=f.ask('plan steps 2 and 3 in 5 minutes');
  assert.match(result,/Combined order • 1 → 2 → 3/);
  assert.match(result,/Shared effort counted once • 6m/);
  assert.match(result,/Sequential total • 11m/);
  assert.match(result,/Ready by checklist • 1\./);
  assert.equal(result.split('1. Wait 6 minutes.').length,2);
  assert.match(f.ask('mark step 1 done'),/Sequential total • 5m/);
 });
}
for(const line of ['Blocked by step 9.','Step 9 must precede this step.','Step 9 is needed.','First complete step 9.','Finish step 9, then continue.','Pending approval.','Blocked by clearance.']){
 test('missing or external requirement prevents a combined total — '+line,()=>{
  const f=page('1. Wait 6 minutes.\n2. '+line+' Wait 2 minutes.');
  const result=f.ask('plan steps 2 and 1 in 10 minutes');
  assert.match(result,/No complete combined order/);
  assert.doesNotMatch(result,/Sequential total|Fits first/);
 });
}
test('completion of a shared intermediate never hides unfinished ancestors',()=>{
 const f=page('1. Review.\n2. Requires step 1. Wait 1 minute.\n3. Requires step 2. Wait 2 minutes.\n4. Requires step 2. Wait 3 minutes.');
 f.ask('plan steps 3 and 4 in 7 minutes');
 f.ask('step 1 takes 4 minutes');
 const result=f.ask('mark step 2 done');
 assert.match(result,/Combined order • 1 → 3 → 4/);
 assert.match(result,/Step 1 • 4m from your estimate/);
 assert.match(result,/Sequential total • 9m/);
 assert.match(result,/Shared effort counted once • 4m/);
 assert.match(result,/Ready by checklist • 1\./);
 assert.match(f.ask('undo checklist change'),/Sequential total • 10m/);
});
test('a different pair with the same first target cannot inherit its personal estimates',()=>{
 const f=page('1. Review.\n2. Requires step 1. Wait 2 minutes.\n3. Requires step 1. Wait 3 minutes.');
 f.ask('plan steps 2 and 3 in 7 minutes');
 f.ask('step 1 takes 4 minutes');
 const result=f.ask('plan steps 2 and 1 in 7 minutes');
 assert.match(result,/Missing or ambiguous durations for steps 1/);
 assert.doesNotMatch(result,/from your estimate|Sequential total/);
});
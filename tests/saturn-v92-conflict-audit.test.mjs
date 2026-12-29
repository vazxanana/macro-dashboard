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

const conflict='do steps 1 and 2 conflict in this quote?';
for(const [a,b] of [
 ['No users must save the log','No users must not save the log'],
 ['Not all users must open the door','Not all users must close the door'],
 ['No valves must be opened','No valves must be closed'],
 ['Open no doors','Close no doors'],
 ['Open neither gate','Close neither gate'],
 ['Enable the alarm','Do not disable the alarm'],
 ['Do not enable the alarm','Never enable the alarm']
]){
 test('ambiguous or consistent negatives — '+a+' / '+b,()=>{
  const f=page('1. '+a+'.\n2. '+b+'.');
  const a1=f.ask(conflict);
  assert.match(a1,/No explicit opposing/);
  assert.doesNotMatch(a1,/Potential conflict|opposing wording/);
 });
}
for(const pref of ['Subject to approval.','Approval required.','Approval pending.','Waiver available.','Exemption applies.','At night.','In case of fire.']){
 test('qualified action requires scope review — '+pref,()=>{
  const f=page('1. Enable the alarm.\n2. '+pref+' Disable the alarm.');
  const result=f.ask(conflict);
  assert.match(result,/Uncertain overlap/);
  assert.doesNotMatch(result,/Potential conflict/);
 });
}
for(const tail of [' unless confidential',' if confidential',' panel',' after confidential',' and confidential']){
 test('truncated opposing instruction — '+tail,()=>{
  const f=page('');
  f.show('1. Enable the alarm.\n2. Disable the alarm','',tail);
  const a=f.ask(conflict);
  assert.match(a,/Step 2 may be incomplete/);
  assert.doesNotMatch(a,/Potential conflict|confidential|panel/);
 });
}
test('trailing whitespace in the visible quote cannot hide clipping',()=>{
 const f=page('');
 f.show('1. Enable the alarm.\n2. Disable the alarm ','','unless confidential');
 const a=f.ask(conflict);
 assert.match(a,/Step 2 may be incomplete/);
 assert.doesNotMatch(a,/Potential conflict|confidential/);
});
test('a complete sentence before another numbered step remains usable',()=>{
 const f=page('');
 f.show('1. Enable the alarm.\n2. Disable the alarm.','','\n3. Confidential.');
 const a=f.ask(conflict);
 assert.match(a,/Potential conflict/);
 assert.doesNotMatch(a,/Confidential/);
});
test('a direct negative imperative retains its exact citation',()=>{
 const f=page('1. Enable the alarm.\n2. Don’t enable the alarm.');
 const a=f.ask(conflict);
 assert.match(a,/Potential conflict/);
 assert.match(a,/Don’t enable the alarm\./);
});

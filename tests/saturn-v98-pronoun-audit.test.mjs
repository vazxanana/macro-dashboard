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

const guide='1. Read (5 minutes).\n2. Check (8 minutes).\n3. Requires step 1. Wait 2 minutes.\n4. Requires steps 3 and 2. Wait 1 minute.\n5. Private note.';
function plan(){
 const f=page(guide);
 f.ask('plan step 4 in 20 minutes');
 return f;
}
test('why first returns to the displayed first step after next moved focus',()=>{
 const f=plan();
 f.ask('what comes after it?');
 assert.match(f.ask('why that one?'),/Discussing step 3/);
 assert.match(f.ask('why first?'),/Discussing step 1/);
 assert.match(f.ask('how long does it take?'),/Source duration • 5m/);
});
test('why first returns to the priority order after an explicit correction',()=>{
 const f=plan();
 f.ask('preview step 2 first');
 f.ask('what about step 3?');
 assert.match(f.ask('why first?'),/Discussing step 2/);
});
for(const q of ['what does that require?','what does this one require?','what does that step depend on?','what does the last step require?']){
 test('a prerequisite follow-up stays private — '+q,()=>{
  const f=plan();
  f.ask('what about step 3?');
  const a=f.ask(q);
  assert.match(a,q.includes('last')?/Step 4 directly requires • 3, 2/:/Step 3 directly requires • 1/);
  assert.doesNotMatch(a,/Private note/);
 });
}
test('recovery for an unrelated target cannot inherit an old personal estimate',()=>{
 const f=page('1. Review.\n2. Requires step 1. Wait 1 minute.\n3. Requires step 1. Wait 2 minutes.');
 f.ask('plan step 2 in 10 minutes');
 f.ask('step 1 takes 7 minutes');
 f.ask('what if step 1 is unavailable for target 3?');
 assert.match(f.ask('fastest path to step 3'),/Missing or ambiguous work duration • 1/);
 const a=f.ask('how long does it take?');
 assert.match(a,/No definite duration/);
 assert.doesNotMatch(a,/7m|Your estimate/);
});
test('a corrected invalid step retains the requested question without quoting unrelated details',()=>{
 const f=plan();
 const a=f.ask('how long does step 5 take?');
 assert.match(a,/outside this plan/);
 assert.doesNotMatch(a,/Private note/);
 assert.match(f.ask('no, I meant step two'),/Source duration • 8m/);
});
test('the original recovery target can still use its own estimate',()=>{
 const f=page('1. Review.\n2. Requires step 1. Wait 1 minute.');
 f.ask('plan step 2 in 10 minutes');
 f.ask('step 1 takes 7 minutes');
 f.ask('what if step 1 is unavailable for target 2?');
 f.ask('fastest path to step 2');
 assert.match(f.ask('how long does it take?'),/Your estimate • 7m/);
});

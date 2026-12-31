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

const guide='1. Prepare.\n2. Review.\n3. Requires step 1.\n4. Requires step 2.\n5. Unrelated private entry.';
const start='what if step 1 is unavailable for target 3?';
for(const q of ['what if step 2 is unavailable?','what if I cannot finish step 2?','what can I do without step 2?','what can continue with skipped steps?']){
 test('recovery follow-up retains the selected target — '+q,()=>{
  const f=page(guide);
  f.ask(start);
  const a=f.ask(q);
  assert.match(a,/Selected targets • 3\./);
  assert.match(a,/Reachable targets • 3\./);
  assert.doesNotMatch(a,/Unrelated private entry|Requires step 2\./);
 });
}
for(const q of ['what if step 9 is unavailable?','what if step 2 is unavailable for target 9?','what if step 2 is unavailable for targets 3 and 3?']){
 test('an invalid revision cannot erase recovery — '+q,()=>{
  const f=page(guide);
  f.ask(start);
  assert.match(f.ask(q),/Choose/);
  const a=f.ask('refresh recovery');
  assert.match(a,/Blocked targets • 3\./);
  assert.match(a,/Path 3 → 1/);
  assert.doesNotMatch(a,/Unrelated private entry/);
 });
}
test('an explicit target overrides a different plan through multiple previews',()=>{
 const f=page(guide);
 f.ask('combine steps 4 and 5');
 f.ask(start);
 const a=f.ask('what if step 2 is unavailable?');
 assert.match(a,/Selected targets • 3\./);
 assert.doesNotMatch(a,/Unrelated private entry/);
 assert.match(f.ask('end recovery preview'),/Combined targets • 4 and 5/);
});
test('a new explicit selection replaces the old one',()=>{
 const f=page(guide);
 f.ask(start);
 const a=f.ask('what if step 2 is unavailable for target 4?');
 assert.match(a,/Selected targets • 4\./);
 assert.match(a,/Blocked targets • 4\./);
 assert.doesNotMatch(a,/Requires step 1\./);
});
test('switching back to the quote discards recovery from the wider excerpt even after a rejected revision',()=>{
 const f=page('');
 f.show('1. Prepare.\n2. Review.','','\n3. Requires step 1. Confidential.');
 assert.match(f.ask('what if step 1 is unavailable for target 3 in this excerpt?'),/Confidential/);
 assert.doesNotMatch(f.ask('what if step 3 is unavailable in this quote?'),/Confidential/);
 const a=f.ask('refresh recovery');
 assert.match(a,/Choose a step/);
 assert.doesNotMatch(a,/Confidential|Selected targets/);
});
test('replacement results cannot recover old selections',()=>{
 const f=page(guide);
 f.ask(start);
 f.show('1. Inspect.\n2. Finish.');
 const a=f.ask('refresh recovery');
 assert.match(a,/Choose a step/);
 assert.doesNotMatch(a,/Prepare|Requires step 1|Selected targets/);
});

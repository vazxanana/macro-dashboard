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

const guide='1. Read.\n2. Review.\n3. Requires step 1.\n4. Requires step 1.\n5. Requires step 2.\n6. Requires steps 1 and 2.\n7. Check.\n8. Requires steps 2 and 7.';
const single='which skipped prerequisite would unlock the most?';
const pair='which two skipped prerequisites would unblock the most?';
function mixed(){
 const f=page(guide);
 f.ask('mark step 2 skipped');
 f.ask('what if step 1 is unavailable for targets 3, 4, 5 and 6?');
 return f;
}
test('a skipped-only question cannot recommend an unmarked hypothetical loss',()=>{
 const f=mixed();
 const a=f.ask(single);
 assert.match(a,/Restore 2 • newly reachable targets • 5\./);
 assert.doesNotMatch(a,/Restore 1 •|Restore 2 • newly reachable targets • 5, 6/);
 assert.match(f.ask('rank recovery options'),/Restore 1 • newly reachable targets • 3, 4/);
});
for(const q of ['Which skipped step should I reopen first?','Which skipped step unlocks the most?']){
 test('a direct skipped-step follow-up stays private — '+q,()=>{
  assert.match(mixed().ask(q),/Restore 2 • newly reachable targets • 5\./);
 });
}
test('a skipped-only ranking cannot waive an unresolved hypothetical prerequisite',()=>{
 const f=mixed();
 f.ask('change recovery targets to steps 3, 4 and 6');
 const a=f.ask(single);
 assert.match(a,/No additional verified target/);
 assert.doesNotMatch(a,/Restore 1 •|Highest verified gain/);
});
test('no skipped marks means no skipped recommendation, also after reopening',()=>{
 const f=mixed();
 f.ask('reopen step 2');
 const a=f.ask(single);
 assert.match(a,/No skipped steps/i);
 assert.doesNotMatch(a,/Restore 1 •/);
 assert.match(f.ask('rank recovery options'),/Restore 1 • newly reachable targets • 3, 4, 6/);
});
test('ranking skipped pairs preserves other hypothetical blocks and selected targets',()=>{
 const f=mixed();
 f.ask('mark step 7 skipped');
 f.ask('change recovery targets to steps 3, 4, 5, 6 and 8');
 const a=f.ask(pair);
 assert.match(a,/Restore 2 \+ 7 • newly reachable targets • 5, 8/);
 assert.match(a,/Require both returns • 8/);
 assert.doesNotMatch(a,/Restore 1 /);
 assert.match(f.ask('rank recovery pairs'),/Restore 1 \+ 2 • newly reachable targets • 3, 4, 5, 6/);
});
test('a blocked step with completion marked later cannot appear in skipped rankings',()=>{
 const f=mixed();
 f.ask('mark step 2 done');
 assert.match(f.ask(single),/No skipped steps/i);
 assert.match(f.ask('show checklist'),/1 marked done • 0 skipped/);
});
test('specific pair projection still counts each target only once',()=>{
 const f=mixed();
 const a=f.ask('what if I restore steps 1 and 2?');
 assert.match(a,/Restore 1 \+ 2 • newly reachable targets • 3, 4, 5, 6\./);
 assert.match(a,/Require both returns • 6\./);
 assert.match(f.ask('show checklist'),/0 marked done • 1 skipped/);
});

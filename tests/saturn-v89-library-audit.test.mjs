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
 const show=(quote,prefix='')=>paint({status:'Results',rows:[{file:'Guide',offset:1,quoteOffset:prefix.length+1,quote,excerpt:prefix+quote}],controls:[{label:'Reading help'}]});
 show(quote,prefix);
 const answer=()=>{
  const finder=reading.children.findIndex(n=>n.tag==='details'&&text(n.children[0]).startsWith('Find exact'));
  return text(reading.children[finder+1]);
 };
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});assert.deepEqual(sent,[]);return answer();};
 return {ask,show,ctx,get:t=>nodes(reading).find(n=>n.textContent===t)};
}

test('prose references to a step are not markers',()=>{
 const f=page('If unsure, return to step 2. Wait for help.');
 assert.doesNotMatch(f.ask('list steps in this quote'),/Listed step/);
});
test('a reference inside an instruction stays in that instruction',()=>{
 const f=page('Step 1: Refer to step 2. Pause.\nStep 2: Check facts.');
 assert.match(f.ask('show step one'),/Listed step 1 • characters 1–31Step 1: Refer to step 2\. Pause\./);
 assert.match(f.ask('next step'),/Listed step 2 .*Step 2: Check facts/);
});
test('unsupported zero label cannot be absorbed into the preceding step',()=>{
 const f=page('Step 1: Read.\nStep 0: Restart.\nStep 2: Continue.');
 assert.doesNotMatch(f.ask('show step one'),/Listed step/);
});
test('leading zero request must not report a fabricated negative step',()=>{
 const f=page('Step 1: Read. Step 2: Continue.');
 assert.doesNotMatch(f.ask('show step 02 in this quote'),/Step -1/);
 assert.match(f.ask('show step 02 in this quote'),/Listed step 2/);
});
test('a rejected selection must not continue an old private cursor',()=>{
 const f=page('Step 1: Read. Step 2: Continue.');
 f.ask('show step 1');
 f.ask('what comes after this match');
 assert.doesNotMatch(f.ask('next step in this quote'),/Listed step 2/);
});
for(const lead of ['2','2.','2,'])test('quote boundaries cannot split a larger printed number into a made-up step after '+lead,()=>{
 const f=page('1. First.\n2. Second.',lead);
 assert.doesNotMatch(f.ask('show step one in this quote'),/Listed step/);
});
test('a refreshed display drops old navigation and its citation controls',()=>{
 const f=page('Step 1: Old. Step 2: Stale.');
 f.ask('show step 1');
 const old=f.get('Go to cited quote');
 f.show('Step 1: New. Step 2: Updated.');
 old.onclick();assert.equal(f.ctx.document.activeElement,null);
 assert.doesNotMatch(f.ask('next step in this quote'),/Old|Stale|Updated/);
});

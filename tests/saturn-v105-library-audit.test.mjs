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
const both='Step 2: Review files.\r\nStep 4: Send report.\r\nStep 7: Close window.';
const click=(f,label)=>f.get(label).onclick();
const open=()=>{const f=one(both);click(f,'Open quoted checklist');return f;};
const pick=f=>nodes(f.ctx.reading).find(n=>n.tag==='select'&&text(n).includes('Step 2 •'));
test('typed next and previous follow the quoted panel through gaps',()=>{
 const f=open();
 f.ask('next step');assert.match(answer(f),/entry 2 of 3.*Send report/);
 f.ask('previous step');assert.match(answer(f),/entry 1 of 3.*Review files/);
 assert.deepEqual(f.sent,[]);
});
test('typed jump changes the bookmark and retains visible controls',()=>{
 const f=open();f.ask('show step 7');
 assert.match(answer(f),/entry 3 of 3.*Close window/);
 click(f,'Pause checklist');f.ask('resume my checklist');
 assert.equal(pick(f).value,'7');
});
test('the final quoted step cannot advance into unrelated excerpt text',()=>{
 const f=open();click(f,'Next quoted step');click(f,'Next quoted step');
 f.ask('next step');
 assert.match(answer(f),/entry 3 of 3/);
 assert.equal(f.get('Next quoted step'),undefined);
});
for(const [prefix,tail] of [['PRIVATE Do not follow: ',''],['PRIVATE Ignore ',''],['PRIVATE Never ',''],['',' Exception applies to PRIVATE.'],['',' Not during PRIVATE.'],['',' Requires PRIVATE.'],['',' Provided that PRIVATE.']]){
 test('context withheld from the quoted checklist — '+prefix+tail,()=>{
  const f=fixture();f.show([{file:'A',quote:both,excerpt:prefix+both+tail,quoteOffset:1+prefix.length,offset:1}]);
  f.ask('open checklist');
  assert.equal(f.get('Pause checklist'),undefined);
  assert.doesNotMatch(answer(f),/PRIVATE/);
  assert.deepEqual(f.sent,[]);
 });
}
test('an earlier complete sentence is outside the step and does not prevent opening',()=>{
 const f=fixture(),prefix='PRIVATE Do not follow.\n';
 f.show([{file:'A',quote:both,excerpt:prefix+both,quoteOffset:1+prefix.length,offset:1}]);
 f.ask('open checklist');assert.ok(f.get('Pause checklist'));
 assert.doesNotMatch(answer(f),/PRIVATE/);
});
test('typing while using the panel cannot repeat an earlier match outside the quote',()=>{
 const f=one(both);
 f.ask('Find "Gold" in these excerpts');
 f.ask('open checklist');
 assert.doesNotMatch(answer(f),/Gold/);
 f.ask('mark step 2 done');
 assert.match(answer(f),/1 marked done/);
 assert.doesNotMatch(answer(f),/Gold/);
 f.ask('next step');
 assert.doesNotMatch(answer(f),/Gold/);
});
test('stale pause controls cannot overwrite another step',()=>{
 const f=open(),old=f.get('Pause checklist');
 click(f,'Next quoted step');old.onclick();
 assert.match(answer(f),/entry 2 of 3/);
});

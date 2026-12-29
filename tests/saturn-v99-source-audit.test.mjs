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
const result=f=>text(f.compare());
function pair(a,b,question='Do sources 1 and 2 agree?'){
 const f=fixture();
 f.show([source('A.pdf',a,10),source('B.pdf',b,100),source('C.pdf','Private 999%',200)]);
 f.ask(question);return f;
}
for(const prefix of ["PRIVATE Don't ",'PRIVATE Don’t ','PRIVATE Must not: ','PRIVATE Never ever ','PRIVATE Forbidden: ','PRIVATE If authorized: ','PRIVATE Unless locked: ']){
 test('a hidden prohibition or condition disqualifies a matching fragment — '+prefix,()=>{
  const f=fixture(),quote='Open gate.';
  f.show([{file:'A',excerpt:prefix+quote,quote,offset:1,quoteOffset:prefix.length+1},source('B',quote,50)]);
  f.ask('do sources 1 and 2 agree?');
  const a=result(f);
  assert.match(a,/Apparent agreement in wording • 0/);
  assert.match(a,/Review scope • conditions, fragments or repeated wording alone • 1/);
  assert.doesNotMatch(a,/PRIVATE/);
  assert.deepEqual(f.sent,[]);
 });
}
for(const line of ['Do not\nOpen gate.','If authorized,\nOpen gate.','Open gate\nunless locked.','Open gate\nfor staff only.']){
 test('a hard line break does not turn a partial rule into agreement — '+line,()=>{
  const f=pair(line,'Open gate.','do sources 1 and 2 agree about gate?');
  assert.match(result(f),/Apparent agreement in wording • 0/);
  assert.match(result(f),/Review scope • conditions, fragments or repeated wording alone • 1/);
 });
}
for(const [positive,negative] of [['Gate is open.',"Gate isn't open."],['Doors are open.','Doors aren’t open.'],['Gate was open.',"Gate wasn't open."],['Doors were open.','Doors weren’t open.']]){
 test('contracted negative is compared but cited literally — '+negative,()=>{
  const f=pair(positive,negative);
  assert.match(result(f),/Potential disagreement if the same circumstances apply • 1/);
  assert.ok(result(f).includes('B.pdf • result 2 • characters 105–'+(104+negative.length)+negative));
  assert.doesNotMatch(result(f),/Private 999/);
 });
}
test('a negative from an earlier complete sentence does not taint a later claim',()=>{
 const f=pair('Do not proceed.\nGate is open.','Gate is open.');
 assert.match(result(f),/Apparent agreement in wording • 1/);
});
test('normalization cannot collapse a double negative into a simple conflict',()=>{
 const f=pair("Gate isn't not open.",'Gate is open.');
 assert.match(result(f),/Potential disagreement if the same circumstances apply • 0/);
});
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
const click=(f,label)=>f.get(label).onclick();
const a='If load is above 5 kg, close gate.',b='When load is at least 5 kg, close gate.';
const field=f=>f.compare().querySelector('input');
function example(x=a,y=b){const f=pair(x,y);click(f,'Test my example');return f;}
function check(f,value){field(f).value=value;click(f,'Check my example');return result(f);}
function series(x=a,y=b){const f=example(x,y);click(f,'Start private series');return f;}
function correct(f,n,value){click(f,'Correct example '+n);field(f).value=value;click(f,'Save correction');return result(f);}
test('submitting the saved value again does not overwrite a real undo',()=>{
 const f=series();check(f,'4 kg');correct(f,1,'6 kg');correct(f,1,'load = 6 kg');
 click(f,'Undo last correction');
 assert.match(result(f),/Example 1 • 4 kg/);
 assert.doesNotMatch(result(f),/Example 1 • 6 kg/);
});
test('a first no-op creates no fictitious history',()=>{
 const f=series();check(f,'4 kg');correct(f,1,'4 kg');
 assert.equal(f.get('Undo last correction'),undefined);
 assert.match(result(f),/Example 1 • 4 kg/);
});
for(const unit of ['lb','pounds','hours per day','milliseconds','Fahrenheit']){
 test('unsupported named units never become a unitless rule — '+unit,()=>{
  const f=example('If load in '+unit+' is above 5, close gate.','If load in '+unit+' is at least 5, close gate.');
  assert.equal(f.get('Start private series'),undefined);
  assert.equal(field(f),undefined);
  assert.doesNotMatch(result(f),/with no unit/);
 });
}
for(const label of ['Compare figures','Compare statements','Compare requirements','Highlight shared']){
 test('switching mode clears a pending private correction — '+label,()=>{
  const f=series();check(f,'6 kg');click(f,'Correct example 1');
  const old=field(f);
  old.value='private draft';
  click(f,label);
  assert.equal(old.value,'');
  assert.doesNotMatch(result(f),/private draft|Example 1 • 6 kg/);
  assert.deepEqual(f.sent,[]);
 });
}
for(const end of ['dismiss','replace']){
 test(end+' clears even detached series controls',()=>{
  const f=series();check(f,'6 kg');click(f,'Correct example 1');
  const old=field(f),compare=f.compare();
  old.value='private draft';
  if(end==='dismiss')f.paint(null);else f.show(rows);
  assert.equal(old.value,'');
  assert.doesNotMatch(text(compare),/private draft|Correcting example 1/);
  assert.deepEqual(f.sent,[]);
 });
}
test('an expired typed follow-up cannot leave a private series visible',()=>{
 const f=series();check(f,'6 kg');const old=field(f);old.value='private draft';
 f.expire();assert.match(f.ask('do both sources agree?'),/fresh/);
 assert.equal(old.value,'');
 assert.doesNotMatch(result(f),/Private series •|Example 1 • 6 kg/);
 assert.deepEqual(f.sent,[]);
});
test('invalid corrections keep baseline and old undo intact',()=>{
 const f=series();check(f,'4 kg');correct(f,1,'6 kg');
 click(f,'Use example 1 as baseline');
 correct(f,1,'5 lb');click(f,'Cancel correction');
 assert.match(check(f,'5 kg'),/Example 1 → 2 • 6 kg → 5 kg/);
 click(f,'Undo last correction');assert.match(result(f),/Example 1 • 4 kg/);
});
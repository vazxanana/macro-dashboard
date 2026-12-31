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
const a='If load is above 5 kg, close gate.',b='When load is at least 5 kg, open gate.';
function practice(x=a,y=b){
 const f=pair(x,y);click(f,'Practice conditions');return f;
}
const yes=f=>click(f,'Condition met'),no=f=>click(f,'Condition not met'),next=f=>click(f,'Next scenario');
for(const [prefix,tail] of [['PRIVATE Exception: ',''],['PRIVATE Ignore this rule: ',''],['PRIVATE Don’t ',''],['',' Unless authorized. PRIVATE'],['',' Exception applies. PRIVATE'],['',' Excepting weekends. PRIVATE'],['',' Not during shutdown. PRIVATE'],['',' This rule only applies on weekdays. PRIVATE']]){
 test('an out-of-quote qualifier cannot support a graded scenario — '+prefix+tail,()=>{
  const f=fixture();
  f.show([{file:'A',offset:1,quoteOffset:prefix.length+1,excerpt:prefix+a+tail,quote:a},source('B','No rule.',40)]);
  f.ask('do sources 1 and 2 agree?');
  click(f,'Practice conditions');
  assert.match(result(f),/Quote A skipped/);
  assert.equal(f.get('Condition met'),undefined);
  assert.doesNotMatch(result(f),/PRIVATE/);
  assert.deepEqual(f.sent,[]);
 });
}
for(const line of ['If load in kg is above 10 km, close gate.','If delay in minutes is below 20 seconds, stop pump.','If change in USD is at most 2 EUR, flag review.','If total is below 1, close gate on weekends.','If load is above 2, open gate except on weekends.']){
 test('skip incompatible unit labels and qualified actions — '+line,()=>{
  const f=practice(line,'No rule.');
  assert.match(result(f),/Quote A skipped/);
  assert.equal(f.get('Condition met'),undefined);
 });
}
for(const subject of ['count','item count','number of orders']){
 test('never invent a negative count — '+subject,()=>{
  const f=practice('If '+subject+' is at most 0, stop pump.','No rule.');
  assert.match(result(f),/Scenario 1 of 2/);
  yes(f);next(f);no(f);
  assert.match(result(f),/Correct. 1 is above 0/);
  assert.ok(f.get('Scenario results'));
 });
}
test('count examples stay whole even when the threshold has a decimal place',()=>{
 const f=practice('If item count is above 2.0, flag review.','No rule.');
 no(f);next(f);yes(f);
 assert.match(result(f),/Correct. 3.0 is above 2.0/);
 next(f);no(f);
 assert.match(result(f),/Correct. 1.0 is below 2.0/);
});
test('a negative count threshold cannot generate negative count examples',()=>{
 const f=practice('If count is above -1, flag review.','No rule.');
 assert.match(result(f),/Quote A skipped/);
});
test('signed change can cross zero even when its written unit measures mass',()=>{
 const f=practice('If weight change is below 0.0 kg, flag review.','No rule.');
 assert.match(result(f),/Scenario 1 of 3/);
 no(f);next(f);no(f);next(f);yes(f);
 assert.match(result(f),/Correct. -0.1 kg is below 0.0 kg/);
});
for(const [op,inclusive,lower] of [['>',false,false],['<',false,true],['>=',true,false],['<=',true,true],['≤',true,true],['≥',true,false]]){
 test('signed negative values near the threshold — '+op,()=>{
  const f=practice('If change is '+op+' −0.001%, flag review.','No rule.');
  (inclusive?yes:no)(f);next(f);(lower?no:yes)(f);next(f);(lower?yes:no)(f);
  click(f,'Scenario results');
  assert.match(result(f),/correct 3 • missed 0/);
 });
}
test('stale responses cannot grade a later scenario',()=>{
 const f=practice(),old=f.get('Condition met');
 no(f);next(f);old.onclick();
 assert.ok(f.get('Condition met'));
 assert.doesNotMatch(result(f),/Correct\.|Review this comparison/);
 assert.deepEqual(f.sent,[]);
});

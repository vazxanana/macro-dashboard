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
function practice(x=a,y=b){
 const f=pair(x,y);click(f,'Practice both conditions');return f;
}
const next=f=>click(f,'Next paired example');
test('one shared example with both exact sources, links and no third quote',()=>{
 const f=practice();assert.ok(result(f).includes('A.pdf • result 1 • characters 15–'+(14+a.length)+a));
 assert.ok(result(f).includes('B.pdf • result 2 • characters 105–'+(104+b.length)+b));
 assert.match(result(f),/Example 1 of 3 • load = 5 kg/);assert.ok(f.get('Open source A'));assert.ok(f.get('Open source B'));
 assert.doesNotMatch(result(f),/Private 999/);assert.deepEqual(f.sent,[]);
});
test('equality distinguishes a strict from an inclusive condition with separate explanations',()=>{
 const f=practice();click(f,'Only B');
 assert.match(result(f),/Correct. Answer • Only B.*A • 5 kg equals 5 kg.*excludes equality. Condition not met.*B • 5 kg equals 5 kg.*includes equality. Condition met/);
});
test('reversing the selected pair reverses the supported answer',()=>{
 const f=practice();f.ask('compare displayed passages two and one');click(f,'Practice both conditions');
 click(f,'Only A');assert.match(result(f),/A • B.pdf.*Correct. Answer • Only A/);
});
test('same boundary deduplicated and lower and higher examples test neither and both',()=>{
 const f=practice();click(f,'Only B');next(f);click(f,'Neither condition');
 assert.match(result(f),/4 kg.*Correct. Answer • Neither condition.*does not establish the opposite/);
 next(f);click(f,'Both conditions');assert.match(result(f),/6 kg.*Correct. Answer • Both conditions/);
});
test('mixed precision uses exact integer comparisons across zero with an interior example',()=>{
 const f=practice('If change is below −0.1%, notify staff.','If change is above 0.10%, notify staff.');
 assert.match(result(f),/Example 1 of 5 • change = −0.10%/);
 click(f,'Neither condition');assert.match(result(f),/−0.10% equals −0.1%/);next(f);click(f,'Neither condition');next(f);
 click(f,'Neither condition');assert.match(result(f),/0.00%.*Correct.*0.00% is above −0.1%.*0.00% is below 0.10%/);
});
test('different units and unit omission are unscored even with identical numbers',()=>{
 for(const y of [b.replace(' kg',' km'),b.replace(' kg','')]){
  const f=practice(a,y);assert.match(result(f),/Unscored comparison.*Units differ/);assert.equal(f.get('Only A'),undefined);
 }
});
test('opposite instructions and direct prohibitions are withheld without execution',()=>{
 for(const y of [b.replace('close','open'),b.replace('close','do not close')]){
  const f=practice(a,y);assert.match(result(f),/Unscored comparison.*may conflict/);assert.equal(f.get('Both conditions'),undefined);assert.deepEqual(f.sent,[]);
 }
});
test('different measurements cannot be pooled even with the same unit and action',()=>{
 const f=practice(a,b.replace('load','mass'));assert.match(result(f),/different names/);assert.equal(f.get('Only B'),undefined);
});
test('hidden exceptions and ambiguous compound rules keep citations but withhold scoring',()=>{
 const f=fixture();f.show([{...source('X',a,1),excerpt:'Gold '+a+' Unless SECRET.'},source('Y',b+' '+a,100)]);
 f.ask('compare displayed passages one and two');click(f,'Practice both conditions');
 assert.match(result(f),/X • result 1.*Y • result 2.*Unscored comparison.*Quote A needs.*Quote B needs/);
 assert.doesNotMatch(result(f),/SECRET/);assert.equal(f.get('Only A'),undefined);
});
test('zero mass avoids negative scenarios and negative physical thresholds require review',()=>{
 const f=practice(a.replace('5','0'),b.replace('5','0'));assert.match(result(f),/Example 1 of 2/);
 const g=practice(a.replace('5','-1'));assert.match(result(g),/negative physical threshold/);assert.equal(g.get('Only A'),undefined);
});
test('unscored explanations excluded from totals and misses reviewed by value',()=>{
 const f=practice();click(f,'Both conditions');next(f);click(f,'Explain without scoring');next(f);click(f,'Both conditions');click(f,'Paired results');
 assert.match(result(f),/1 correct out of 2 scored • 1 unscored.*5 kg • you chose Both conditions • supported answer Only B/);
});
test('ending, detached choices and expiry cannot restore results',()=>{
 const f=practice(),old=f.get('Only B');click(f,'End paired practice');old.onclick();assert.equal(f.get('Only B'),undefined);
 click(f,'Practice both conditions');f.expire();click(f,'Only B');assert.match(result(f),/Open fresh/);assert.doesNotMatch(result(f),/close gate|Correct/);
});

test('paired counts have whole examples at zero, including a decimal label',()=>{
 const f=practice('If item count is above 0.0, flag review.','If item count is at least 0, flag review.');
 assert.match(result(f),/Example 1 of 2 • item count = 0.0/);
 click(f,'Only B');next(f);assert.match(result(f),/item count = 1.0/);
});
test('paired signed changes can cross zero even in physical units',()=>{
 const f=practice('If weight change is below 0.0 kg, flag review.','If weight change is above 0 kg, flag review.');
 click(f,'Neither condition');next(f);assert.match(result(f),/weight change = −0.1 kg/);
 click(f,'Only A');assert.match(result(f),/Correct. Answer • Only A/);
});

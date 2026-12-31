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
test('explicit opt in cites only the current quote and labels invented examples',()=>{
 const f=pair(a,b);assert.equal(f.get('Condition met'),undefined);click(f,'Practice conditions');
 assert.match(result(f),/invented examples/);assert.ok(result(f).includes('characters 15–'+(14+a.length)+a));
 assert.match(result(f),/Example • load = 5 kg/);assert.doesNotMatch(result(f),/open gate|Private 999/);
});
test('strict comparison corrects an equality mistake without inventing the opposite action',()=>{
 const f=practice();yes(f);assert.match(result(f),/Review this comparison.*5 kg equals 5 kg.*excludes equality.*does not establish what to do instead/);
 assert.ok(f.get('Open source A'));
});
test('different sources can give different answers for the same equality example',()=>{
 const f=practice();no(f);assert.match(result(f),/Correct/);next(f);yes(f);
 assert.match(result(f),/B • B.pdf.*characters 105–.*Correct.*includes equality.*Condition met for “open gate” in quote B/);
});
test('higher and lower examples invert for a below threshold',()=>{
 const f=practice('If latency is below 15 ms, enable alerts.','No rule.');
 no(f);next(f);no(f);assert.match(result(f),/Correct. 16 ms is above 15 ms/);
 next(f);yes(f);assert.match(result(f),/Correct. 14 ms is below 15 ms/);
});
test('signed decimal examples preserve precision and cross zero without rounding',()=>{
 const f=practice('If change is at most −0.01%, notify staff.','No rule.');
 yes(f);assert.match(result(f),/Correct. −0.01% equals −0.01%/);next(f);no(f);assert.match(result(f),/Correct. 0.00% is above −0.01%/);
 next(f);yes(f);assert.match(result(f),/Correct. −0.02% is below −0.01%/);
});
test('equality-only rule rejects both neighboring examples',()=>{
 const f=practice('If count is equal to 10, stop pump.','No rule.');yes(f);next(f);no(f);assert.match(result(f),/Correct. 11/);
 next(f);no(f);assert.match(result(f),/Correct. 9/);
});
test('prohibitions keep their original polarity and remain inert',()=>{
 const f=practice('If pressure is ≥ 3, do not open valve.','No rule.');yes(f);
 assert.match(result(f),/Condition met for “do not open valve”/);assert.deepEqual(f.sent,[]);
});
test('compound, conditional, conflicting and malformed rules are withheld',()=>{
 for(const x of ['If load is above 5 kg, close gate during shift.','If load is above 5 kg, close gate unless clear.',a+' If load is above 5 kg, open gate.','If load is above 2 or below 1, stop pump.','If load is above 5,000 kg, stop pump.']){
  const f=practice(x,'No rule.');assert.match(result(f),/Quote A skipped/);assert.equal(f.get('Condition met'),undefined);
 }
});
test('hidden exception and clipped text cannot supply quiz facts',()=>{
 const f=fixture();f.show([{...source('A',a,10),excerpt:'Gold '+a+' Except SECRET.'},{...source('B',b,80),clipped:true}]);
 f.ask('compare displayed passages one and two');click(f,'Practice conditions');
 assert.match(result(f),/Quote A skipped.*Quote B skipped/);assert.doesNotMatch(result(f),/SECRET|open gate/);
});
test('unscored explanations and scored decisions stay separate per source',()=>{
 const f=practice();click(f,'Explain without scoring');assert.match(result(f),/Unscored explanation/);
 next(f);yes(f);next(f);yes(f);next(f);no(f);next(f);no(f);next(f);no(f);click(f,'Scenario results');
 assert.match(result(f),/A • A.pdf • result 1 • correct 2 • missed 0 • unscored 1.*B • B.pdf • result 2 • correct 2 • missed 1 • unscored 0/);
});
test('zero mass avoids a negative example and ending clears responses',()=>{
 const f=practice('If load is above 0 kg, close gate.','No rule.');assert.match(result(f),/1 of 2/);no(f);next(f);yes(f);
 click(f,'End private scenarios');click(f,'Practice conditions');assert.match(result(f),/1 of 2/);assert.ok(f.get('Condition met'));
});
test('stale and detached controls cannot grade or reveal private answers',()=>{
 const f=practice();f.expire();yes(f);assert.match(result(f),/Open fresh/);assert.doesNotMatch(result(f),/close gate/);
 const g=practice(),old=g.get('Condition met');click(g,'Clear comparison');old.onclick();assert.doesNotMatch(result(g),/close gate|Correct/);assert.deepEqual(g.sent,[]);
});

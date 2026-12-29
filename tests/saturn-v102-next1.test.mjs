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
test('opt in never imports an earlier one-off check',()=>{
 const f=example();check(f,'8 kg');click(f,'Start private series');assert.match(result(f),/Private series • 0 of 8/);
 assert.doesNotMatch(result(f),/8 kg/);assert.equal(field(f).value,'');
});
test('adjacent boundary checks show which side changed and cite both sources',()=>{
 const f=series();check(f,'4 kg');const out=check(f,'5 kg');
 assert.match(out,/Example 1 → 2.*A • not met → not met.*excludes equality.*B • not met → met.*includes equality.*Changed conditions • B\./);
 assert.ok(out.includes('A.pdf • result 1 • characters 15–'+(14+a.length)+a));assert.ok(out.includes('B.pdf • result 2 • characters 105–'+(104+b.length)+b));
});
test('crossing both thresholds explains the reverse transition',()=>{
 const f=series();check(f,'6 kg');assert.match(check(f,'4 kg'),/A • met → not met.*B • met → not met.*Changed conditions • A and B/);
});
test('representational changes do not imply a condition changed',()=>{
 const f=series();check(f,'+5.00 kg');assert.match(check(f,'5kg'),/\+5.00 kg → 5kg.*Neither condition changed/);
});
test('an earlier baseline supports nonadjacent checks and can return to sequential comparisons',()=>{
 const f=series();check(f,'4 kg');check(f,'5 kg');click(f,'Use example 1 as baseline');
 assert.match(check(f,'6 kg'),/Example 1 → 3.*Changed conditions • A and B/);
 click(f,'Use previous example');assert.match(check(f,'5 kg'),/Example 3 → 4.*Changed conditions • A\./);
});
test('compare existing values in either direction without adding a row',()=>{
 const f=series();check(f,'4 kg');check(f,'5 kg');click(f,'Use example 2 as baseline');click(f,'Compare with example 1');
 assert.match(result(f),/Example 2 → 1.*B • met → not met.*Private series • 2 of 8/);
});
test('editing a baseline updates later comparisons in place and undo restores the original',()=>{
 const f=series();check(f,'4 kg');check(f,'5 kg');click(f,'Use example 1 as baseline');
 assert.match(correct(f,1,'7 kg'),/Correction to example 1 • 4 kg → 7 kg.*Changed conditions • A and B/);
 click(f,'Compare with example 2');assert.match(result(f),/7 kg → 5 kg.*Changed conditions • A\./);
 click(f,'Undo last correction');assert.match(result(f),/7 kg → 4 kg.*Example 1 • 4 kg/);
 click(f,'Compare with example 2');assert.match(result(f),/4 kg → 5 kg.*Changed conditions • B\./);
});
test('invalid correction leaves the original intact and cancel discards the draft',()=>{
 const f=series();check(f,'4 kg');assert.match(correct(f,1,'6 km'),/Use the quoted unit kg/);
 assert.equal(f.get('Undo last correction'),undefined);click(f,'Cancel correction');assert.match(result(f),/Example 1 • 4 kg/);
 assert.doesNotMatch(result(f),/6 km/);assert.equal(field(f).value,'');
});
test('removing a corrected baseline clears its undo and keeps other numbers stable',()=>{
 const f=series();check(f,'4 kg');check(f,'5 kg');click(f,'Use example 1 as baseline');correct(f,1,'7 kg');click(f,'Remove example 1');
 assert.equal(f.get('Undo last correction'),undefined);assert.doesNotMatch(result(f),/7 kg/);
 assert.match(check(f,'6 kg'),/Example 2 → 3/);
});
test('capacity never silently drops work and still permits corrections',()=>{
 const f=series();for(let n=1;n<=8;n++)check(f,n+' kg');assert.match(check(f,'9 kg'),/Series full.*Example 1 • 1 kg/);
 assert.match(correct(f,8,'10 kg'),/8 of 8.*Example 8 • 10 kg/);assert.equal(f.get('Correct example 9'),undefined);
});
test('erase drops all history and disables detached controls without sending private inputs',()=>{
 const f=series();check(f,'7 kg');const old=f.get('Correct example 1');click(f,'End and erase series');old.onclick();
 assert.equal(f.get('Save correction'),undefined);assert.doesNotMatch(result(f),/7 kg/);click(f,'Start private series');
 assert.match(check(f,'9 kg'),/Example 1 • 9 kg/);assert.deepEqual(f.sent,[]);
});
test('scope changes, selection and expiry invalidate saved values and callbacks',()=>{
 const f=series();check(f,'7 kg');click(f,'Test quote A only');assert.equal(f.get('Start private series'),undefined);assert.doesNotMatch(result(f),/7 kg/);
 click(f,'Test both quotes');click(f,'Start private series');check(f,'8 kg');const old=f.get('Correct example 1');
 f.ask('compare displayed passages two and one');old.onclick();assert.doesNotMatch(result(f),/8 kg/);
 const g=series();check(g,'7 kg');g.expire();click(g,'Correct example 1');assert.match(result(g),/Open fresh/);assert.doesNotMatch(result(g),/7 kg/);
});

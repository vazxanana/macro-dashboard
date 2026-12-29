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
test('labelled equality cites each exact rule and gives opposite boundary results',()=>{
 const f=example(),out=check(f,'load = 5 kg');
 assert.ok(out.includes('A.pdf • result 1 • characters 15–'+(14+a.length)+a));
 assert.ok(out.includes('B.pdf • result 2 • characters 105–'+(104+b.length)+b));
 assert.match(out,/A • 5 kg equals 5 kg.*excludes equality.*B • 5 kg equals 5 kg.*includes equality.*Conditions met • B\./);
 assert.doesNotMatch(out,/Private 999/);assert.ok(f.get('Open source B'));
});
test('signed precision survives both minus forms and explicit plus',()=>{
 const f=example('If change is below −0.10%, notify staff.','If change is at most -0.1%, notify staff.');
 assert.match(check(f,'−0.1000%'),/−0.1000% equals −0.10%.*Conditions met • B\./);
 assert.match(check(f,'-0.1001%'),/Conditions met • A and B/);assert.match(check(f,'+0.0001%'),/Conditions met • none/);
});
test('missing, wrong and case-changed units replace a valid result without conversion',()=>{
 const f=example();check(f,'9kg');
 for(const v of ['9','9 km','9 KG']){assert.match(check(f,v),/Use the quoted unit kg/);assert.doesNotMatch(result(f),/Conditions met/);}
});
test('units named in subject are required even without a suffix',()=>{
 const f=example('If load in kg is above 5, close gate.','If load in kg is at least 5, close gate.');
 assert.match(check(f,'5'),/quoted unit kg/);assert.match(check(f,'5 kg'),/Conditions met • B/);
});
test('count validation distinguishes units, whole values and negative counts',()=>{
 const f=example('If count is above 2, stop pump.','If count is below 4, stop pump.');
 assert.match(check(f,'3 kg'),/no unit/);assert.match(check(f,'-2'),/nonnegative/);assert.match(check(f,'3.1'),/whole number/);
 assert.match(check(f,'3.0000'),/Conditions met • A and B/);
});
test('physical loads reject negatives while signed changes are permitted',()=>{
 assert.match(check(example(),'-2 kg'),/nonnegative/);
 const f=example('If load change is below 0 kg, stop pump.','If load change is above 2 kg, stop pump.');
 assert.match(check(f,'-2 kg'),/Conditions met • A\./);
});
test('different measurements require explicit scope and typed label must match',()=>{
 const f=example(a,b.replace('load','mass'));assert.equal(field(f),undefined);assert.match(result(f),/Different measurements/);
 click(f,'Test quote B only');assert.match(check(f,'load = 6 kg'),/label must match mass/);
 assert.match(check(f,'mass = 6 kg'),/Conditions met • B/);assert.doesNotMatch(result(f),/If load is above/);
 const old=field(f);click(f,'Test both quotes');assert.equal(old.value,'');assert.equal(field(f),undefined);
});
test('mismatched units and opposing directions withhold combined verdict',()=>{
 for(const y of [b.replace('kg','km'),b.replace('close','open')]){
  const f=example(a,y);assert.match(result(f),/Different or missing units|may conflict/);assert.equal(field(f),undefined);
  click(f,'Test quote A only');assert.match(check(f,'5 kg'),/Conditions met • none/);
 }
});
test('hidden exceptions never leak and valid peer still supports a separate check',()=>{
 const f=fixture();f.show([{...source('X',a,1),excerpt:'Gold '+a+' Unless SECRET.'},source('Y',b,100)]);
 f.ask('compare displayed passages one and two');click(f,'Test my example');assert.equal(field(f),undefined);assert.doesNotMatch(result(f),/SECRET/);
 click(f,'Test quote B only');assert.match(check(f,'6 kg'),/Conditions met • B/);
});
test('reject formulas, ambiguous separators, ranges and excess precision without execution',()=>{
 const f=example();f.ctx.reader={handle(){throw Error('executed')}};
 for(const v of ['1+4 kg','1,000 kg','5-8 kg','5.00001 kg','1e5 kg','<script>private</script>','5 kg; delete files','100000000 kg']){
  assert.match(check(f,v),/Enter one signed/);assert.doesNotMatch(result(f),/Conditions met|script>|delete files/);
 }
 assert.deepEqual(f.sent,[]);
});
test('Enter stays local, editing invalidates verdict and clear removes the value',()=>{
 const f=example();let prevent=false,stop=false;field(f).value='5 kg';
 field(f).onkeydown({key:'Enter',preventDefault(){prevent=true;},stopPropagation(){stop=true;}});
 assert.ok(prevent&&stop);assert.match(result(f),/Conditions met/);field(f).oninput();assert.doesNotMatch(result(f),/Conditions met/);
 click(f,'Clear my example');assert.equal(field(f).value,'');assert.deepEqual(f.sent,[]);
});
test('dismissal, selection change and expiry revoke checks',()=>{
 const f=example(),old=field(f);check(f,'8 kg');click(f,'End example check');assert.equal(old.value,'');
 click(f,'Test my example');const detached=f.get('Check my example'),box=field(f);box.value='9 kg';f.ask('compare displayed passages two and one');detached.onclick();assert.equal(box.value,'');assert.doesNotMatch(result(f),/Conditions met/);
 click(f,'Test my example');const expired=field(f);f.expire();assert.match(check(f,'5 kg'),/Open fresh/);assert.equal(expired.value,'');assert.doesNotMatch(result(f),/close gate/);
});

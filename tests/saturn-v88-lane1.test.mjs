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
function pair(a,b){
 const f=fixture();
 f.show([source('A.pdf',a,10),source('B.pdf',b,100),source('C.pdf','Private 999%',200)]);
 f.ask('compare displayed passages one and two');
 return f;
}
test('repeated figures preserve signs, precision, units and every citation',()=>{
 const f=pair('Risk −2.50%. Risk −2.50%. Cost +$1,200.00.','Risk −2.50%. Cost +$1,200.00.');
 const status=f.ask('Could you show me repeated figures across both passages?');
 assert.match(result(f),/Repeated wording and figure • 2/);
 assert.deepEqual(f.terms(),['−2.50%','−2.50%','−2.50%','+$1,200.00','+$1,200.00']);
 assert.match(result(f),/A.pdf • result 1 • characters 15–26Risk −2.50%\./);
 assert.match(result(f),/B.pdf • result 2 • characters 105–116/);
 assert.doesNotMatch(status,/A.pdf|2.50/);assert.deepEqual(f.sent,[]);
});
test('written differences include signs and formatting without asserting contradiction',()=>{
 const f=pair('Rate +25 bps; Size 1.0 kg; Count 9007199254740993','Rate −25 bps; Size 1.00 kg; Count 9007199254740992');
 f.ask('Which numbers differ between the two excerpts?');
 assert.match(result(f),/matching wording • 3/);
 assert.deepEqual(f.terms(),['+25 bps','−25 bps','1.0 kg','1.00 kg','9007199254740993','9007199254740992']);
 assert.match(result(f),/do not establish a conflict/);
 assert.equal(nodes(f.compare()).find(n=>n.tag==='mark').title,'Characters 20–26');
});
test('unrelated labels, different units and unlabeled amounts stay separate',()=>{
 const f=pair('Loss 10%; Fee $5; Rate 5%; 88; Cost 9 USD','Gain 10%; Fee €5; Rate 5 bps; 88; Cost 9 EUR');
 f.ask('which figures repeat?');assert.deepEqual(f.terms(),[]);
 f.ask('which figures conflict?');assert.deepEqual(f.terms(),[]);
 f.ask('show unmatched numbers');assert.match(result(f),/Unpaired clauses • 10/);
 assert.equal(f.terms().length,10);assert.deepEqual(f.sent,[]);
});
test('dates, ranges and ambiguous multiple values are visible without forced pairing',()=>{
 const f=pair('On 2026-03-01; Band 2–5%; Rate 2%; Rate 3%','On 2026-03-02; Band 3–4%; Rate 4%');
 f.ask('compare numeric claims');assert.match(result(f),/Unpaired clauses • 7/);
 assert.match(result(f),/matching wording • 0/);assert.match(result(f),/Band 2–5%/);
});
test('context, unselected results and invalid offsets contribute no numbers',()=>{
 const f=fixture();
 const a=source('A.pdf','No figures.',10);
 f.show([{...a,excerpt:'9999 '+a.quote},source('B.pdf','None.',50),{...source('C.pdf','Risk 8%',90),quoteOffset:999}]);
 f.ask('compare displayed passages one and two');f.get('Compare figures').onclick();
 assert.deepEqual(f.terms(),[]);assert.doesNotMatch(result(f),/9999|8%/);
 assert.match(f.ask('compare displayed passages one and three'),/different verified/);
 assert.match(f.ask('compare figures'),/Compare two/);
});
test('figure results support original source navigation and switching back to terms',()=>{
 const f=pair('Fee +.5%','Fee -.5%');f.ask('show differing figures');
 assert.deepEqual(f.terms(),['+.5%','-.5%']);f.get('Open source B').onclick();
 assert.equal(f.ctx.document.activeElement.textContent,'Fee -.5%');
 f.ask('shared terms');assert.deepEqual(f.terms(),['Fee','Fee']);
 f.ask('compare displayed passages two and three');f.ask('compare numbers');
 assert.deepEqual(f.terms(),['-.5%','999%']);assert.deepEqual(f.sent,[]);
});
test('missing selection and expired or closed results do not leak to chat',()=>{
 const f=fixture();assert.match(f.ask('which figures differ?'),/Compare two/);
 f.ask('compare displayed passages one and two');f.expire();
 assert.match(f.ask('show repeated figures'),/fresh/);
 f.get('Compare figures').onclick();assert.match(result(f),/fresh/);
 f.paint(null);f.ask('which numbers repeat in these passages?');assert.deepEqual(f.sent,[]);
 f.ask('compare numbers');assert.deepEqual(f.sent,['compare numbers']);
});
test('agreement questions report both kinds of evidence without deciding truth',()=>{
 const f=pair('Target +10%; Risk −5%','Target +10%; Risk −6%');
 f.ask('Do the figures agree across these excerpts?');
 assert.match(result(f),/Repeated wording and figure • 1/);
 assert.match(result(f),/matching wording • 1/);
 assert.deepEqual(f.terms(),['+10%','+10%','−5%','−6%']);
 f.ask('Which numbers appear in both quotes?');
 assert.deepEqual(f.terms(),['+10%','+10%']);assert.deepEqual(f.sent,[]);
});

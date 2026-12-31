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
const field=f=>f.compare().querySelector('input');
const guess=(f,value)=>{field(f).value=value;click(f,'Check wording');};
function quiz(a='Enable alerts.',b='Close gate.'){
 const f=pair(a,b);click(f,'Start private quiz');return f;
}
for(const [prefix,quote,tail] of [
 ['SECRET Do not ','Open gate.',''],["SECRET Don't ",'Open gate.',''],['SECRET If authorized, ','Open gate.',''],
 ['','Open gate',' unless SECRET.'],['','Wait 5 minutes',' per SECRET.'],['','Rate 5',' percent SECRET.'],
 ['','Do not\nOpen gate.',''],['','Open gate\nunless authorized.','']
]){
 test('omit detached, qualified or incomplete quiz line — '+prefix+quote+tail,()=>{
  const f=fixture();
  f.show([{file:'A',offset:1,quoteOffset:prefix.length+1,quote,excerpt:prefix+quote+tail},source('B','Read instructions.',70)]);
  f.ask('do sources 1 and 2 agree?');
  click(f,'Start private quiz');
  assert.match(result(f),/No suitable recall line in quote A/);
  assert.match(result(f),/Question 1 of 1 • B/);
  assert.doesNotMatch(result(f),/SECRET/);
  assert.deepEqual(f.sent,[]);
 });
}
test('visually identical prompts with conflicting answers cannot be graded',()=>{
 const f=quiz('Enable alerts. Enable   alarms.');
 assert.match(result(f),/No suitable recall line in quote A/);
});
test('repeated visible prompts cannot inflate a score through extra spaces',()=>{
 const f=quiz('Enable alerts. Enable   alerts.');
 assert.match(result(f),/Question 1 of 2/);
 guess(f,'alerts');
 click(f,'Next question');
 assert.match(result(f),/Question 2 of 2 • B/);
});
for(const action of ['Next question','Reveal source line','End private quiz']){
 test('clear a private guess when leaving the prompt or revealing the answer — '+action,()=>{
  const f=quiz(),old=field(f);
  guess(f,'private guess');
  click(f,action);
  assert.equal(old.value,'');
  assert.deepEqual(f.sent,[]);
 });
}
test('an expired quiz drops the pending answer without grading or revealing it',()=>{
 const f=quiz(),old=field(f);
 old.value='private guess';
 f.expire();
 click(f,'Check wording');
 assert.match(result(f),/Open fresh/);
 assert.equal(old.value,'');
 assert.deepEqual(f.sent,[]);
});
test('ordinary full sentences after a complete line are still quizzable and retain their original offsets',()=>{
 const f=quiz('Go.\nRead   notes.');
 guess(f,'notes');
 assert.match(result(f),/Exact on first try/);
 assert.match(result(f),/characters 19–31Read   notes\./);
});
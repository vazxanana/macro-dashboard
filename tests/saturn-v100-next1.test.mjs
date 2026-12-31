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
function mixed(){
 const f=quiz();guess(f,'private guess');click(f,'Next question');click(f,'Reveal source line');click(f,'See quiz results');return f;
}
test('missed-only practice is opt in, without answer or old guess',()=>{
 const f=mixed();assert.equal(field(f),undefined);click(f,'Retry missed');
 assert.match(result(f),/Question 1 of 1 • A/);assert.doesNotMatch(result(f),/private guess|Enable alerts\.|Close gate\./);
 assert.equal(field(f).value,'');
});
test('reveal-first results stay distinct after a clean recovery',()=>{
 const f=mixed();click(f,'Retry revealed');assert.match(result(f),/Question 1 of 1 • B/);
 guess(f,'gate');click(f,'See quiz results');
 assert.match(result(f),/First pass B • exact 0 • missed 0 • revealed first 1/);
 assert.match(result(f),/Recovery B • recalled without help 1/);assert.equal(f.get('Retry revealed'),undefined);
 assert.ok(f.get('Retry missed'));
});
test('a source-specific queue combines both reasons while excluding other sources',()=>{
 const f=quiz('Enable alerts. Send files.');guess(f,'x');click(f,'Next question');guess(f,'y');click(f,'Next question');
 click(f,'Reveal source line');click(f,'See quiz results');click(f,'Retry quote A');
 assert.match(result(f),/Question 1 of 2 • A/);click(f,'Next question');assert.match(result(f),/Question 2 of 2 • A/);
 click(f,'Back to quiz results');click(f,'Retry revealed in A');assert.match(result(f),/Question 1 of 1 • A.*Send ［…］/);
});
test('same-round correction is still eligible until recalled without help',()=>{
 const f=quiz();guess(f,'x');guess(f,'alerts');click(f,'Next question');guess(f,'gate');click(f,'See quiz results');
 assert.match(result(f),/First pass A • exact 0 • missed 1/);assert.match(result(f),/corrected after miss or reveal 1 • still to practice 1/);
 click(f,'Retry missed');guess(f,'alerts');click(f,'See quiz results');
 assert.match(result(f),/Recovery A • recalled without help 1 • corrected after miss or reveal 0 • still to practice 0/);assert.equal(f.get('Retry missed'),undefined);
});
test('a missed then revealed prompt is counted once and retires from both queues',()=>{
 const f=quiz();guess(f,'wrong');click(f,'Reveal source line');click(f,'Next question');guess(f,'gate');click(f,'See quiz results');
 assert.ok(f.get('Retry revealed'));assert.ok(f.get('Retry missed'));click(f,'Retry quote A');assert.match(result(f),/1 of 1 • A/);
 guess(f,'alerts');click(f,'See quiz results');assert.equal(f.get('Retry revealed'),undefined);assert.equal(f.get('Retry missed'),undefined);
});
test('revealing during a retry keeps the prompt available and cites the line',()=>{
 const f=mixed();click(f,'Retry missed');click(f,'Reveal source line');assert.match(result(f),/characters 15–28Enable alerts\./);
 guess(f,'alerts');click(f,'See quiz results');assert.match(result(f),/Retry missed • 0 recalled without help out of 1/);assert.ok(f.get('Retry quote A'));
});
test('skipped first pass cannot become first-pass success through general practice',()=>{
 const f=quiz();click(f,'Next question');guess(f,'gate');click(f,'See quiz results');
 assert.equal(f.get('Retry missed'),undefined);assert.equal(f.get('Retry revealed'),undefined);click(f,'Practice remaining');guess(f,'alerts');
 click(f,'See quiz results');assert.match(result(f),/First pass A • exact 0 • missed 0 • revealed first 0 • skipped 1/);
 assert.match(result(f),/Recovery A • recalled without help 1/);
});
test('early return keeps earned progress but never counts untouched prompts',()=>{
 const f=quiz();guess(f,'x');click(f,'Next question');guess(f,'y');click(f,'See quiz results');
 click(f,'Retry missed');guess(f,'alerts');click(f,'Next question');click(f,'Back to quiz results');
 assert.match(result(f),/Retry missed • 1 recalled without help out of 2/);assert.equal(f.get('Retry quote A'),undefined);
 click(f,'Retry missed');assert.match(result(f),/1 of 1 • B/);
});
test('empty answers and repeat clicks cannot inflate recovery totals',()=>{
 const f=mixed();click(f,'Retry missed');guess(f,' ');guess(f,'alerts');click(f,'Check wording');click(f,'Reveal source line');
 click(f,'See quiz results');assert.match(result(f),/1 recalled without help out of 1/);assert.equal(f.get('Retry quote A'),undefined);
});
test('ending a retry drops all progress and prevents detached controls restarting it',()=>{
 const f=mixed(),old=f.get('Retry missed');old.onclick();click(f,'End private quiz');old.onclick();assert.equal(field(f),undefined);
 click(f,'Start private quiz');guess(f,'alerts');click(f,'Next question');guess(f,'gate');click(f,'See quiz results');
 assert.match(result(f),/First pass A • exact 1 • missed 0/);assert.equal(f.get('Retry quote B'),undefined);assert.deepEqual(f.sent,[]);
});
test('expiry or a new pair prevents reopening prior retries',()=>{
 const f=mixed();f.expire();click(f,'Retry missed');assert.match(result(f),/Open fresh/);assert.equal(field(f),undefined);
 const g=mixed(),old=g.get('Retry quote A');g.ask('compare displayed passages three and two');old.onclick();
 assert.equal(field(g),undefined);assert.doesNotMatch(result(g),/First pass A|private guess/);assert.deepEqual(g.sent,[]);
});

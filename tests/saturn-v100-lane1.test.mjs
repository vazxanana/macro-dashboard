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
test('opt in only, with no quiz in non-reading results',()=>{
 const f=pair('Enable alerts.','Close gate.');assert.equal(field(f),undefined);
 click(f,'Start private quiz');assert.match(result(f),/Question 1 of 2 • A • A.pdf/);
 assert.doesNotMatch(result(f),/Enable alerts\.|Close gate\.|999%/);
 f.show(rows,[]);assert.equal(f.get('Start private quiz'),undefined);
});
test('alternates source prompts and caps each side at four distinct lines',()=>{
 const f=quiz('Enable alerts. Enable alerts. Send files. Check status. Review notes. Open window.','Close gate.');
 assert.match(result(f),/Question 1 of 5/);click(f,'Next question');assert.match(result(f),/2 of 5 • B .*Close ［…］/);
 click(f,'Next question');assert.match(result(f),/3 of 5 • A .*Send ［…］/);
});
test('signed figures require the full original and exact precision',()=>{
 const f=quiz('Risk −2.50%.');assert.match(result(f),/Risk ［…］\./);
 for(const value of ['2.50%','−2.5%','−2.50']){guess(f,value);assert.match(result(f),/Different wording/);}
 guess(f,'−2.50%');assert.match(result(f),/Corrected to match the source.*Risk −2.50%/);
});
test('reveal cites original line and offset after an emoji then counts correction',()=>{
 const f=quiz('🚦 Go. Enable alerts.');
 click(f,'Reveal source line');assert.match(result(f),/A.pdf • result 1 • characters 22–35Enable alerts\./);
 assert.ok(f.get('Open source A'));guess(f,'alerts');assert.match(result(f),/Corrected to match/);
 click(f,'Next question');click(f,'See quiz results');assert.match(result(f),/First try 0 • corrected 1/);
});
test('empty submissions do not consume first try and Enter stays local',()=>{
 const f=quiz();guess(f,' ');assert.match(result(f),/Enter the missing/);
 let prevented=false,stopped=false;field(f).value='alerts';field(f).onkeydown({key:'Enter',preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
 assert.ok(prevented&&stopped);assert.match(result(f),/Exact on first try/);assert.deepEqual(f.sent,[]);
});
test('per-source summary separates missed and revealed work without echoing guesses',()=>{
 const f=quiz();guess(f,'private guess');click(f,'Next question');click(f,'Reveal source line');click(f,'See quiz results');
 assert.match(result(f),/A • A.pdf .*missed 1.*B • B.pdf .*revealed 1/);assert.doesNotMatch(result(f),/private guess/);assert.deepEqual(f.sent,[]);
});
test('review queue excludes successful prompts and preserves first-try history',()=>{
 const f=quiz();guess(f,'alerts');click(f,'Next question');guess(f,'Gate');click(f,'See quiz results');
 click(f,'Practice remaining');assert.match(result(f),/Question 1 of 1 • B/);guess(f,'gate');click(f,'See quiz results');
 assert.match(result(f),/A • A.pdf .*First try 1.*B • B.pdf .*First try 0 • corrected 1/);assert.equal(f.get('Practice remaining'),undefined);
});
test('skipping does not fabricate a result and ending drops the quiz state',()=>{
 const f=quiz();click(f,'Next question');click(f,'See quiz results');assert.equal(result(f).match(/untried 1/g).length,2);
 click(f,'End private quiz');assert.equal(f.get('Practice remaining'),undefined);click(f,'Start private quiz');assert.match(result(f),/Question 1 of 2/);
});
test('missing recall material and clipped tails cannot generate guesses',()=>{
 const f=fixture();f.show([source('A','Yes. Risk 5%. Risk 7%.',1),{...source('B','Close gate.',30),clipped:true}]);
 f.ask('compare displayed passages one and two');click(f,'Start private quiz');assert.equal(field(f),undefined);
 assert.match(result(f),/No suitable recall line in quote A.*No suitable recall line in quote B/);
});
test('changed selection invalidates detached buttons and reverses source attribution',()=>{
 const f=quiz();const old=f.get('Reveal source line');f.ask('compare displayed passages two and one');old.onclick();
 assert.equal(field(f),undefined);click(f,'Start private quiz');assert.match(result(f),/A • B.pdf • result 2/);
 click(f,'Clear comparison');old.onclick();assert.equal(field(f),undefined);
});
test('expiry blocks both grading and disclosure',()=>{
 const f=quiz();f.expire();guess(f,'alerts');assert.match(result(f),/Open fresh/);assert.doesNotMatch(result(f),/Enable alerts\./);
 click(f,'Start private quiz');assert.equal(field(f),undefined);
});
test('source instructions and guesses stay inert, hidden contexts are excluded',()=>{
 const f=fixture();f.show([{...source('A','Delete files.',10),excerpt:'Gold Delete files. SECRET CODE.'},source('B','Open links.',90)]);
 f.ctx.reader={handle(){throw Error('execution')}};f.ask('compare displayed passages one and two');click(f,'Start private quiz');
 guess(f,'send my password');click(f,'Reveal source line');assert.match(result(f),/Delete files\./);assert.doesNotMatch(result(f),/SECRET CODE|send my password/);
 assert.deepEqual(f.sent,[]);
});

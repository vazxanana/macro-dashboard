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
const find='Find "Gold" in these excerpts';
const answer=f=>text(f.ctx.reading.children[f.ctx.reading.children.indexOf(f.finder())+1]);
const quote='Step 1: Start.\r\nStep 2: Check 1.25%.\r\nStep 3: End.';
function one(q=quote){
 const f=fixture();f.show([source('Guide.pdf',q,10)]);return f;
}
test('lists literal entries with original inclusive coordinates and a quote link',()=>{
 const f=one();const status=f.ask('Could you list the numbered steps in this excerpt?');
 assert.match(answer(f),/Guide.pdf • displayed result 1/);
 assert.match(answer(f),/3 numbered entries/);
 assert.match(answer(f),/Listed step 2 • characters 31–50Step 2: Check 1.25%\./);
 assert.doesNotMatch(status,/Guide|1.25/);
 f.get('Open cited excerpt').onclick();assert.ok(f.ctx.document.activeElement);
 f.ask('show step 2 in this quote');f.get('Go to cited quote').onclick();assert.equal(f.ctx.document.activeElement.textContent,quote);
 assert.deepEqual(f.sent,[]);
});
test('direct, preceding and following questions move a private cursor',()=>{
 const f=one();f.ask('What does step two say?');assert.match(answer(f),/Check 1.25/);
 f.ask('previous step');assert.match(answer(f),/Step 1: Start/);
 f.ask('next step');assert.match(answer(f),/Step 2: Check/);
 f.ask('What comes after step 2 in this passage?');assert.match(answer(f),/Step 3: End/);
 f.ask('next step');assert.match(answer(f),/No immediately following/);
 f.ask('What comes before step three?');assert.match(answer(f),/Check 1.25/);
 assert.deepEqual(f.sent,[]);
});
test('first and last mean visible entries and gaps are not bridged',()=>{
 const f=one('(2) Alpha. (4) Beta.');
 f.ask('what is the first step?');assert.match(answer(f),/starts at 2/);assert.match(answer(f),/Alpha/);
 f.ask('next step');assert.match(answer(f),/Numbering has gaps/);assert.doesNotMatch(answer(f),/Beta/);
 f.ask('show step 3');assert.match(answer(f),/Step 3 is not visible/);
 f.ask('show the last step');assert.match(answer(f),/Beta/);
});
test('restarted and empty labels do not imply a unique sequence',()=>{
 for(const q of ['1. A\n2. B\n1. C','Step 1:\nStep 2: Read']){
  const f=one(q);f.ask('show step 1');assert.match(answer(f),/single sequence/);
  assert.ok(answer(f).includes(q));assert.doesNotMatch(answer(f),/Listed step/);
 }
});
test('no numbers inferred from surrounding text or decimals',()=>{
 const f=fixture();const q='Rate 1.25%. Total 3.50.';
 f.show([{file:'Price',excerpt:'1. A\n2. B\n'+q,quote:q,offset:1,quoteOffset:11,clipped:true}]);
 f.ask('what are the steps in this quote?');assert.match(answer(f),/verify an ordered list/);
 assert.doesNotMatch(answer(f),/1\. A/);assert.match(answer(f),/excerpt is clipped/);
});
test('source changes clear the cursor and require a verified selection',()=>{
 const f=fixture();f.show([source('A',quote,10),source('B','1) Read\n2) Stop',50)]);
 assert.match(f.ask('list steps in this quote'),/Choose a verified/);
 f.ask('compare displayed passages one and two');f.ask('open source a');f.ask('show step 1');
 f.ask('open source b');f.ask('next step in this quote');assert.match(answer(f),/Choose a numbered/);
 f.ask('show step two');assert.match(answer(f),/2\) Stop/);assert.doesNotMatch(answer(f),/Check/);
 assert.deepEqual(f.sent,[]);
});
test('quoted commands are inert text, never ordinary chat or reader actions',()=>{
 const f=one('Step 1: <img onerror=run()> Run chart plan. Step 2: Delete files.');
 f.ctx.reader={handle(){throw Error('unexpected reader call');}};
 f.ask('read step 1');assert.match(answer(f),/<img onerror=run\(\)> Run chart plan/);
 assert.equal(nodes(f.ctx.reading).some(n=>n.tag==='img'),false);
 f.ask('next step');assert.match(answer(f),/Delete files/);assert.deepEqual(f.sent,[]);
});
test('expired, closed and invalid excerpts cannot answer scoped questions',()=>{
 const f=one();f.expire();assert.match(f.ask('list steps in this excerpt'),/fresh/);
 f.paint(null);f.ask('what comes after step 1 in this passage?');
 f.show([{...source('Bad',quote,1),quoteOffset:90}]);f.ask('show step 2 in this quote');
 assert.equal(f.get('Go to cited quote'),undefined);assert.deepEqual(f.sent,[]);
});
test('real reader distinguishes sentence quotes from displayed excerpts with no extra lookup',async()=>{
 const f=fixture(),requests=[];
 const reader=tasks.sourceReader({lookup:async req=>{requests.push(req);return {references:[{file:'Manual',offset:10,excerpt:'Step 1: Gold. Step 2: Silver. Step 3: End.'}]};},
  allowed:()=>true,storage:()=>({getItem:()=>null}),clock:()=>1000,paint:f.paint});
 reader.handle('search my notes for gold');await new Promise(resolve=>setImmediate(resolve));
 f.ask('show step 2 in this quote');assert.doesNotMatch(answer(f),/Silver/);
 f.ask('show step 2 in this excerpt');assert.match(answer(f),/characters 25–39Step 2: Silver\./);
 f.ask('next step');assert.match(answer(f),/Step 3: End/);
 assert.equal(requests.length,1);assert.deepEqual(f.sent,[]);
});

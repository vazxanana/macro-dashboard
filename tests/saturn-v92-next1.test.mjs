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
const guide='Step 1: Enable alarm.\r\nStep 2: Open door.\r\nStep 3: Disable alarm.\r\nStep 4: Close door unless occupied.\r\nStep 5: Disable timer.';
test('multi-step audit identifies distant pairs with exact evidence',()=>{
 const f=one(guide);const status=f.ask('Audit the checklist for conflicts');
 assert.match(answer(f),/pairs 1–10 of 10. Potential conflicts • 1. Uncertain overlap • 1/);
 assert.match(answer(f),/Checking steps 1 and 3/);
 for(const line of ['Enable alarm.','Disable alarm.']){
  const start=15+guide.indexOf(line);
  assert.ok(answer(f).includes('opposing wording • characters '+start+'–'+(start+line.length-1)+line));
 }
 assert.doesNotMatch(status,/Guide|alarm/);assert.doesNotMatch(answer(f),/timer/);assert.deepEqual(f.sent,[]);
});
test('typed and button navigation retain qualifications and do not wrap',()=>{
 const f=one(guide);f.ask('which steps conflict?');const old=f.get('Next conflict');old.onclick();
 assert.match(answer(f),/Finding 2 of 2/);assert.match(answer(f),/Close door unless occupied/);
 f.ask('next conflict');assert.match(answer(f),/unchanged/);f.ask('show conflict 1');
 old.onclick();assert.match(answer(f),/Finding 1 of 2/);
 f.ask('open audit finding 2');f.get('Previous conflict').onclick();assert.match(answer(f),/Checking steps 1 and 3/);
 assert.deepEqual(f.sent,[]);
});
test('a pair with multiple opposing commands counts once and shows all support',()=>{
 const f=one('1. Open door. Enable alarm.\n2. Close door. Disable alarm.\n3. Read notes.');
 f.ask('find conflicts across all steps');assert.match(answer(f),/Finding 1 of 1/);
 assert.equal(answer(f).split('opposing wording • characters ').length-1,4);
});
test('120-pair batches retain cross-list comparisons through the last pair',()=>{
 const lines=Array.from({length:17},(_,i)=>(i+1)+'. Read notes.');
 lines[0]='1. Enable alarm.';lines[15]='16. Open door.';lines[16]='17. Close door. Disable alarm.';
 const f=one(lines.join('\n'));f.ask('audit visible steps');
 assert.match(answer(f),/pairs 1–120 of 136/);assert.match(answer(f),/Checking steps 1 and 17/);
 f.get('Next audit batch').onclick();assert.match(answer(f),/pairs 121–136 of 136/);
 assert.match(answer(f),/Checking steps 16 and 17/);assert.equal(f.get('Next audit batch'),undefined);
 f.ask('previous audit batch');assert.match(answer(f),/Checking steps 1 and 17/);
});
test('empty first batch allows continuation and cannot claim agreement',()=>{
 const lines=Array.from({length:17},(_,i)=>(i+1)+'. Read notes.');
 lines[15]='16. Open door.';lines[16]='17. Close door.';
 const f=one(lines.join('\n'));f.ask('check the checklist for contradictions');
 assert.match(answer(f),/More pairs remain/);assert.match(answer(f),/does not establish agreement/);
 f.ask('next audit batch');assert.match(answer(f),/Checking steps 16 and 17/);
});
test('checklist marks remain unchanged and commands never execute',()=>{
 const f=one('1. Delete files.\n2. Do not delete files.\n3. Stop.');
 f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('mark step 1 done');f.ask('mark step 2 skipped');f.ask('audit checklist');
 assert.match(answer(f),/Checking steps 1 and 2/);assert.match(answer(f),/No instructions were run/);
 f.ask('review checklist');assert.match(answer(f),/1 marked done • 1 skipped • 1 unfinished/);assert.deepEqual(f.sent,[]);
});
test('quote boundaries and switching sources invalidate navigation',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],offset:1,quoteOffset:1},source('B',quote,3)]);
 assert.match(f.ask('audit checklist'),/Choose a verified/);f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('audit checklist in this quote');assert.match(answer(f),/At least two/);assert.doesNotMatch(answer(f),/Disable alarm/);
 f.ask('audit checklist in this excerpt');const old=f.get('Next conflict');
 f.ask('open source b');old.onclick();f.ask('next conflict');assert.match(answer(f),/Start a checklist audit/);
 assert.doesNotMatch(answer(f),/alarm|door/);assert.deepEqual(f.sent,[]);
});
test('hidden, page-only, expired, dismissed and replaced views cannot navigate old hits',()=>{
 const f=one(guide);f.ask('audit checklist');const next=f.get('Next conflict');
 f.ctx.document.hidden=true;next.onclick();f.ctx.document.hidden=false;f.ctx.localOnly.checked=true;next.onclick();
 f.ctx.localOnly.checked=false;f.expire();next.onclick();assert.match(answer(f),/Finding 1 of 2/);
 assert.match(f.ask('next conflict'),/fresh/);f.paint(null);next.onclick();f.ask('audit checklist in this excerpt');
 f.show([source('A',quote,3)]);next.onclick();f.ask('next conflict');assert.doesNotMatch(answer(f),/alarm|door/);
 assert.deepEqual(f.sent,[]);
});
test('batch boundaries cover each of 72 opposite pairs exactly once',()=>{
 const f=one(Array.from({length:17},(_,i)=>(i+1)+'. '+(i%2?'Open':'Close')+' door.').join('\n'));
 f.ask('audit all visible steps');const seen=new Set();
 for(let batch=0;batch<2;batch++){
  const count=Number(/Potential conflicts • (\d+)/.exec(answer(f))[1]);
  for(let i=1;i<=count;i++){
   f.ask('show conflict '+i);const [,a,b]=/Checking steps (\d+) and (\d+)/.exec(answer(f));
   assert.ok(Number(a)<Number(b));assert.notEqual(Number(a)%2,Number(b)%2);
   assert.ok(!seen.has(a+'-'+b));seen.add(a+'-'+b);
  }
  if(!batch)f.ask('next audit batch');
 }
 assert.equal(seen.size,72);assert.deepEqual(f.sent,[]);
});

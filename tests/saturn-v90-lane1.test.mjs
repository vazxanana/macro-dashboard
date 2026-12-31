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
const guide='Step 1: Verify.\r\nReview Risk [A+B] at 15%.\r\nUnless delayed, keep −5%.\r\nStep 2: Risk [A+B] at 5%.\r\nRisk [A+B] at 5 bps.\r\nStep 3: Exception: use +5%.';
test('literal phrases return exact lines and citations without ordinary chat',()=>{
 const f=one(guide);const status=f.ask('Could you tell me which steps mention “risk [a+b]” in this quote?');
 const line=guide.split('\r\n')[1],start=15+guide.indexOf(line);
 assert.match(answer(f),/Matching steps • 1, 2\. Line 1 of 3/);
 assert.ok(answer(f).includes('Step 1 • supporting line • characters '+start+'–'+(start+line.length-1)+line));
 assert.doesNotMatch(answer(f),/Unless delayed/);assert.doesNotMatch(status,/Guide|Risk/);
 assert.deepEqual(f.sent,[]);
});
test('navigation visits multiple lines in the same step without wrapping',()=>{
 const f=one(guide);f.ask('which step mentions risk?');f.ask('next matching step');
 assert.match(answer(f),/Line 2 of 3/);f.ask('next step hit');assert.match(answer(f),/at 5 bps/);
 f.ask('next step hit');assert.match(answer(f),/No later matching line/);
 f.ask('previous step match');assert.match(answer(f),/Line 2 of 3/);
 f.ask('next step');assert.match(answer(f),/Step 3: Exception/);assert.deepEqual(f.sent,[]);
});
test('threshold tokens preserve units, signs and decimals',()=>{
 const f=one(guide);
 for(const [query,n] of [['the threshold of 5%',2],['"5%"',2],['-5%',1],['+5%',3],['5 bps',2]]){
  f.ask('which step mentions '+query+'?');assert.ok(answer(f).includes('Matching steps • '+n+'. Line 1 of 1.'));
 }
 f.show([source('A','1) Stop at 1.5%.\n2) Wait 15 days.',5)]);
 f.ask('which step contains 5%?');assert.match(answer(f),/No matching line/);
 f.ask('which step contains 5 days?');assert.match(answer(f),/No matching line/);
});
test('explicit exceptions preserve qualifications and negation',()=>{
 const f=one(guide);f.ask('Which steps have exceptions?');assert.match(answer(f),/Matching steps • 1, 3/);
 assert.match(answer(f),/Unless delayed, keep −5%/);f.ask('next step hit');assert.match(answer(f),/Exception: use \+5%/);
 f.ask('change step search to "unless delayed"');assert.match(answer(f),/Line 1 of 1/);
});
test('no evidence clears old matches and never claims the document lacks evidence',()=>{
 const f=one(guide);f.ask('which step mentions risk?');f.ask('change step search to missing');
 assert.match(answer(f),/No matching line in this selection/);assert.doesNotMatch(answer(f),/Risk/);
 f.ask('next step hit');assert.match(answer(f),/Ask which step/);
 f.ask('which step mentions "broken?');assert.match(answer(f),/quotation marks/);assert.deepEqual(f.sent,[]);
});
test('scope is explicit and changing sources invalidates old navigation',()=>{
 const f=fixture();f.show([{file:'A',excerpt:guide,quote:guide.split('\r\n')[0],quoteOffset:1,offset:1},source('B',quote,3)]);
 assert.match(f.ask('which step mentions risk?'),/Choose a verified/);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('which step mentions risk in this quote?');assert.match(answer(f),/No matching line/);
 f.ask('which step mentions risk in this excerpt?');f.ask('next step hit');assert.match(answer(f),/Line 2 of 3/);
 f.ask('change step search to 5 bps');assert.match(answer(f),/Matching steps • 2/);
 f.ask('open source b');f.ask('next step hit');assert.doesNotMatch(answer(f),/Risk|5 bps/);
 assert.deepEqual(f.sent,[]);
});
test('ambiguous labels and step references cannot create numeric evidence',()=>{
 const f=one('1. Return to step 2.\n2. End.');f.ask('which step mentions 2?');
 assert.match(answer(f),/No matching line/);
 f.show([source('B','1. A\n1. B',1)]);f.ask('which step mentions A?');assert.match(answer(f),/labels repeat/);
 assert.doesNotMatch(answer(f),/supporting line/);
});
test('page-only, expired and closed views do not forward private questions',()=>{
 const f=one(guide);f.ctx.localOnly.checked=true;f.ask('which step mentions risk?');assert.equal(answer(f),'');
 f.ctx.localOnly.checked=false;f.expire();assert.match(f.ask('which step mentions risk?'),/fresh/);
 f.paint(null);f.ask('which step mentions "private phrase"?');f.ask('next step hit');assert.deepEqual(f.sent,[]);
});
test('unit case is matched without rewriting quoted amounts or triggering document commands',()=>{
 const f=one('1. Mark step 2 done at 5 USD.\n2. Stop at 5 EUR.');
 f.ctx.reader={handle(){throw Error('unexpected command');}};
 f.ask('which step mentions 5 usd?');assert.match(answer(f),/Mark step 2 done at 5 USD/);
 f.ask('change the step question to 5 EUR');assert.match(answer(f),/Stop at 5 EUR/);
 f.ask('show my checklist');assert.match(answer(f),/2 unfinished/);assert.deepEqual(f.sent,[]);
});

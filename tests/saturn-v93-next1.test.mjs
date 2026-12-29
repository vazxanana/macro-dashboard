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
const guide='Step 1: Verify (5 minutes).\r\nStep 2: Requires step 1. Duration: 10 min.\r\nStep 3: Requires step 1. Takes 8 minutes.\r\nStep 4: Requires steps 2 and 3. Wait for 2 minutes.';
test('prefix stops at the first over-budget step and retains the remainder',()=>{
 const f=one(guide);f.ask('plan step 4 in 14 minutes');f.ask('what fits first?');
 assert.match(answer(f),/Fits first in this order • 1\. Time left • 9m/);
 assert.match(answer(f),/Deferred in this order • 2, 3, 4\. Step 2 needs 1m more/);
 f.ask('change budget to 15 min');assert.match(answer(f),/1 → 2\. Time left • 0s/);
 f.ask('mark step 1 done');assert.match(answer(f),/Fits first in this order • 2\. Time left • 5m/);
 assert.deepEqual(f.sent,[]);
});
test('unknown times stop the prefix even when later work is short',()=>{
 const f=one('1. Review.\n2. Requires step 1. Wait 1 minute.');f.ask('plan step 2 in 10 minutes');
 assert.match(answer(f),/no verified step/);assert.match(answer(f),/Deferred in this order • 1, 2/);
 f.ask('step 1 takes 4 minutes');assert.match(answer(f),/Fits first in this order • 1 → 2/);
});
test('scenario restore keeps current marks and walks back only effective changes',()=>{
 const f=one('1. Wait 2 minutes.\n2. Requires step 1. Review.');f.ask('plan step 2 in 10 minutes');
 f.ask('step 2 takes 4 minutes');f.ask('step 2 takes 6 minutes');f.ask('change budget to 12 minutes');
 f.ask('change budget to 12 minutes');f.ask('step 1 takes 3 minutes');f.ask('mark step 1 done');
 f.ask('restore previous scenario');assert.match(answer(f),/Time budget • 10m/);assert.match(answer(f),/Sequential total • 6m/);
 f.ask('restore the previous scenario');assert.match(answer(f),/Sequential total • 4m/);
 f.ask('restore previous scenario');assert.match(answer(f),/Missing or ambiguous durations for steps 2/);
 f.ask('restore previous scenario');assert.match(answer(f),/No earlier scenario/);
 f.ask('undo checklist change');assert.match(answer(f),/Step 1 • 2m from the cited step/);
});
test('route comparison counts each prerequisite once per route and cites sources once',()=>{
 const f=one(guide);f.ask('plan step 4 in 10 minutes');
 const status=f.ask('compare routes to steps 2, 3 and 4');
 assert.match(answer(f),/Shortest sequential route • 3 • 13m/);assert.match(answer(f),/shortest total exceeds the current budget by 3m/);
 assert.match(answer(f),/Target 4 .*total 25m/);assert.equal(answer(f).split('Step 1: Verify').length,2);
 assert.doesNotMatch(status,/Guide|Verify/);f.ask('what fits first?');assert.match(answer(f),/Checklist target • step 4/);
 assert.deepEqual(f.sent,[]);
});
test('ties, insufficient evidence and skipped targets are distinct',()=>{
 const f=one('1. Wait 60 seconds.\n2. Wait 1 minute.\n3. Requires step 9.\n4. Review.');
 f.ask('shortest route to step 1 or step 2');assert.match(answer(f),/Tied shortest routes • 1, 2 • 1m/);
 f.ask('compare routes to steps 1 and 3');assert.match(answer(f),/outside this view/);assert.match(answer(f),/No shortest route/);
 f.ask('compare routes to steps 1 and 4');assert.match(answer(f),/Target 4 needs times for steps 4/);assert.match(answer(f),/No shortest route/);
 f.ask('mark step 2 skipped');f.ask('compare routes to steps 1 and 2');assert.match(answer(f),/Target 2 is marked skipped/);assert.match(answer(f),/No shortest route/);
});
test('personal estimates apply only to their original target and are labeled',()=>{
 const f=one('1. Review.\n2. Requires step 1. Wait 1 minute.\n3. Wait 5 minutes.');
 f.ask('plan step 2 in 4 minutes');f.ask('step 1 takes 2 minutes');
 f.ask('compare routes to steps 2 and 3');assert.match(answer(f),/1 \(2m estimated\) → 2 \(1m cited\)/);
 assert.match(answer(f),/Shortest sequential route • 2 • 3m/);
 f.ask('compare routes to steps 1 and 2');assert.match(answer(f),/No shortest route/);
});
test('scope, selection, expiry and replacement prevent stale restoration',()=>{
 const f=fixture();f.show([source('A',guide,10),source('B',quote,20)]);
 f.ask('compare displayed passages one and two');f.ask('open source a');
 f.ask('plan step 4 within 20 minutes in this quote');f.ask('change budget to 22 minutes');
 assert.equal(f.ask('restore previous scenario in this excerpt'),'Source details shown in private results.');
 assert.match(answer(f),/Choose a target/);f.ask('open source b');f.ask('restore previous scenario');assert.match(answer(f),/Choose a target/);
 f.show([source('A',guide,10)]);f.ask('what fits first?');assert.match(answer(f),/Choose a target/);
 f.expire();assert.match(f.ask('restore previous scenario'),/fresh/);assert.deepEqual(f.sent,[]);
});
test('history is bounded and quoted instructions remain inert',()=>{
 const f=one('Step 1: Delete files (5 minutes).');f.ctx.reader={handle(){throw Error('execution');}};
 f.ask('plan step 1 in 5 minutes');for(let n=6;n<=19;n++)f.ask('set budget to '+n+' min');
 assert.match(answer(f),/Earlier scenarios • 12/);f.ask('show checklist');assert.match(answer(f),/1 unfinished/);
 f.ask('compare routes to steps 1 and 1');assert.match(answer(f),/distinct visible/);assert.deepEqual(f.sent,[]);
});

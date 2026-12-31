import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
const hit=(excerpt,file='Practice.pdf',offset=9)=>({file,offset,excerpt});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(reply=()=>({references:[hit('Opening range notes. Gold trend examples.')] })){
 let time=1e9,allowed=true;
 const map=new Map(),storage=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const views=[],requests=[],signals=[];
 const open=()=>T.sourceReader({storage,clock:()=>time,allowed:()=>allowed,paint:v=>views.push(v),
 lookup:(req,signal)=>{requests.push(req);signals.push(signal);return reply(req,signal);}});
 const r=open();
 return {r,open,map,requests,signals,view:()=>views.at(-1),advance:n=>time+=n,deny:()=>allowed=false,
 ask:async q=>{assert.equal(r.handle(q),true);await tick();return views.at(-1);}};
}
test('explicit private question routes only extracted subject to evidence endpoint',async()=>{
 const f=fixture();await f.ask('What do my notes say about opening range?');
 assert.deepEqual(f.requests,[{action:'companionEvidence',prompt:'opening range'}]);
 assert.equal(f.r.handle('Open my chart'),false);
});
test('most relevant sentence outranks weaker evidence and preserves decimal values',async()=>{
 const f=fixture(()=>({references:[hit('The gold note.'),hit('Other. Gold trend is 1.25 here. More.','Lecture',35)]}));
 const {rows}=await f.ask('Search my library for gold trend');assert.equal(rows[0].quote,'Gold trend is 1.25 here.');
 assert.equal(rows[0].file,'Lecture');assert.equal(rows[0].offset,36);assert.match(rows[0].excerpt,/Other/);
});
test('partial matches are labelled and substring false positives rejected',async()=>{
 const f=fixture(()=>({references:[hit('Golden samples.'),hit('Gold notes.')]}));
 const {rows}=await f.ask('search my notes for gold trend');assert.equal(rows.length,1);assert.equal(rows[0].partial,true);
});
test('duplicate passages are collapsed without merging unrelated sentences',async()=>{
 const f=fixture(()=>({references:[hit('Gold trend.'),hit('GOLD TREND.','B'),hit('Gold trend notes.','C')]}));
 assert.equal((await f.ask('check my notes for gold trend')).rows.length,2);
});
test('invalid citations fail closed and documents are never run as instructions',async()=>{
 const f=fixture(()=>({references:[hit('Gold','bad',-1),{},hit('Gold <script>doSomething()</script>')] }));
 const v=await f.ask('check my notes for gold');assert.equal(v.rows.length,1);
 assert.match(v.rows[0].quote,/<script>/);assert.equal(f.requests.length,1);assert.equal(f.map.size,0);
});
test('indexed search distinguishes an empty library from unindexed documents and no evidence',async()=>{
 for(const [state,pat] of [['empty',/No private/],['unindexed',/indexed text/],['none',/No supporting/]]){
   const f=fixture(()=>({state}));assert.match((await f.ask('search my notes for gold')).status,pat);
 }
});
test('one teaching example immediately changes future lookups across reloads',async()=>{
 const f=fixture();await f.ask('In my notes, OR means opening range');f.open().handle('search my notes for OR');await tick();
 assert.equal(f.requests[0].prompt,'opening range');assert.equal(f.view().rows[0].quote,'Opening range notes.');
});
test('a term correction replaces its prior meaning without changing unrelated searches',async()=>{
 const f=fixture();await f.ask('in my notes, OR means opening range');await f.ask('in my notes, OR means gold trend');
 await f.ask('search my notes for OR');assert.equal(f.requests[0].prompt,'gold trend');
 await f.ask('search my notes for OR plan');assert.equal(f.requests[1].prompt,'or plan');
});
test('saved terms are inspectable and selectively erasable',async()=>{
 const f=fixture();await f.ask('in my notes, OR means opening range');
 assert.match((await f.ask('show library terms')).status,/opening range/);
 await f.ask('forget library term OR');assert.doesNotMatch((await f.ask('show library terms')).status,/opening range/);
});
test('evidence follow-up narrows a recent successful query and expires',async()=>{
 const f=fixture();await f.ask('search my notes for gold');await f.ask('narrow my notes to trend');
 assert.equal(f.requests[1].prompt,'gold trend');f.advance(300000);
 assert.match((await f.ask('narrow my notes to market')).status,/Start a new/);
});
test('refresh repeats latest query without using stored excerpts',async()=>{
 const f=fixture();await f.ask('search my notes for gold');await f.ask('search my notes again');
 assert.equal(f.requests[1].prompt,'gold');assert.equal(f.map.size,0);
});
test('automatic reading requires opt-in and shares only the supported market and topic',async()=>{
 const f=fixture();f.r.related('xau','trend');assert.equal(f.requests.length,0);
 await f.ask('enable related reading');f.r.related('xau','trend');await tick();
 assert.deepEqual(f.requests,[{action:'companionEvidence',prompt:'gold trend'}]);assert.match(f.view().status,/Related reading/);
 f.r.related('xau','size');assert.equal(f.requests.length,1);
 await f.ask('disable related reading');f.r.related('xau','trend');assert.equal(f.requests.length,1);
});
test('automatic reading suppresses partial matches',async()=>{
 const f=fixture(()=>({references:[hit('Gold only.')] }));await f.ask('enable related reading');
 f.r.related('xau','trend');await tick();assert.equal(f.view(),null);
});
test('concurrent identical lookups share one request',async()=>{
 const f=fixture();f.r.handle('search my notes for gold');f.r.handle('search my notes for gold');
 await tick();assert.equal(f.requests.length,1);
});
test('slower old results cannot overwrite the latest question',async()=>{
 let resolve;const f=fixture(({prompt})=>prompt==='old'?new Promise(r=>resolve=r):{references:[hit('New result.')]});
 f.r.handle('search my notes for old');await f.ask('search my notes for new');
 assert.ok(f.signals[0].aborted);resolve({references:[hit('Old result.')]});await tick();assert.equal(f.view().rows[0].quote,'New result.');
});
test('identity changes and dismissal invalidate late replies',async()=>{
 const f=fixture();f.r.handle('search my notes for gold');f.deny();await tick();assert.equal(f.view().rows.length,0);
 const g=fixture();g.r.handle('search my notes for gold');g.r.reset();await tick();assert.equal(g.view(),null);
});
test('erase learning clears terms and disables proactive reading',async()=>{
 const f=fixture();await f.ask('enable related reading');await f.ask('in my notes, OR means opening range');
 assert.equal(f.r.handle('forget all learning'),false);assert.equal(f.map.size,0);f.r.related('xau','trend');assert.equal(f.requests.length,0);
});
test('short chart questions skip personal journal reads',()=>{
 let reads=0;const store=()=>({getItem:k=>{if(k.includes('learning'))reads++;return null;}});
 const b=T.brain('owner',store,store,Date.now);assert.equal(b.respond('trend','gold').ask.market,'xau');
 assert.equal(b.respond('open gold 15m chart'),null);assert.equal(reads,0);b.respond('show goals');assert.ok(reads);
});
test('non-chart task completion avoids a redundant full memory read',()=>{
 let n=0;const storage=()=>({getItem:()=>{n++;return null;}});
 T.brain('owner',storage,storage,Date.now).observe([{do:'note'}]);assert.equal(n,0);
});
test('unavailable Library never generates claims or falls through to a planner',async()=>{
 const f=fixture(()=>{throw Error('network')});const v=await f.ask('what does my playbook say about gold?');
 assert.match(v.status,/unavailable/);assert.equal(v.rows.length,0);assert.equal(f.requests.length,1);
});
test('related reading can be requested directly without enabling automatic searches',async()=>{
 const f=fixture();let click;
 f.r.related('xau','trend',(subject,run)=>{assert.equal(subject,'Gold trend');click=run;});
 assert.equal(f.requests.length,0);await click();assert.equal(f.requests.length,1);
 assert.match(f.view().rows[0].quote,/Gold trend/);
});
test('bulk terminology reset preserves reading consent and reports current settings',async()=>{
 const f=fixture();await f.ask('enable related reading');await f.ask('in my notes, OR means opening range');
 assert.match((await f.ask('library learning status')).status,/on • 1/);
 await f.ask('clear library terms');assert.match((await f.ask('library learning status')).status,/on • 0/);
});

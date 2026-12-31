import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const start='show a trade opportunity';
async function session(t,transform=r=>r){
 const p=historyPage(),heard=[],routes=[];
 let now=1000,freeze=false,late;
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 setup(w){w.Date=class extends Date{static now(){return now;}};},
 receipt:async q=>{
  now+=80;const plan=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
  const kind=plan?.[0]?.kind;routes.push(kind);
  return plan?.length===1&&['setup','setupAnswer','approve','opportunitySwitch'].includes(kind)?transform(await tasks.run(plan,p.env)):{ok:false,text:'Wrong route.'};
 },player:{quiet(){},aloud(text,done){now+=40;heard.push(text);if(freeze){late=done;freeze=false;}else done(true);return true;}}});
 t.after(()=>{s.live.dispose();for(const k of routes)assert.ok(['setup','setupAnswer','approve','opportunitySwitch'].includes(k),k);});
 return {...p,...s,heard,routes,clock:()=>now,late:()=>late(true),expire(){now+=30000;p.setNow(now);},async say(q,hold=false){
  heard.length=0;freeze=hold;await s.voice(q);return heard.join(' ');
 }};
}
async function scan(t,bar={}){
 const p=await session(t);Object.assign(p.bars.at(-2),bar);await p.say(start);return p;
}

const mark='mark that one',approve='approve drawing';
const switchTo='switch my approved drawing to supply only';
async function drawn(t,hold=false){
 const p=await scan(t);await p.say('preview both zones');await p.say(approve);
 p.old=p.layers[0];assert.ok(p.old);p.edges=()=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]==='moveTo').map(o=>o[2]);};
 assert.match(await p.say('keep only supply',hold),/Replace both with supply.*above 15/);
 return p;
}
test('fast full repeat after interruption uses one playback and no route',async t=>{
 const p=await drawn(t,true),n=p.asked.length,start=p.clock();
 assert.match(await p.say('say that again'),/Replace both with supply.*above 15.*Only demand/);
 assert.equal(p.clock()-start,40);assert.equal(p.asked.length,n);p.late();await p.say(approve);assert.deepEqual(p.edges(),[85]);
});
test('repeat a short explanation without unlocking a cut preview',async t=>{
 const p=await drawn(t,true);const edge=await p.say('which edge');p.late();
 assert.match(edge,/above 15/);assert.equal(await p.say('again'),edge);await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('second interruption cannot inherit a completion callback',async t=>{
 const p=await drawn(t);await p.say('repeat the whole preview',true);await p.say('what did you hear');p.late();await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('ask for choice after missed fragment',async t=>{
 const p=await drawn(t);const n=p.asked.length;assert.match(await p.say('switch to [noise]'),/missed the choice/);
 assert.match(await p.say('what did you hear?'),/Last verified preview, supply.*both/);assert.equal(p.asked.length,n);
 assert.match(await p.say('demand'),/below 5/);
});
test('ordered clarification and first choice',async t=>{
 const p=await drawn(t);assert.match(await p.say('demand or supply?'),/First, demand.*Second, supply/);
 assert.match(await p.say('the first one'),/with demand/);assert.equal(p.layers[0],p.old);
});
test('second choice follows named alternatives',async t=>{
 const p=await drawn(t);await p.say('supply or demand');await p.say('use the second option');await p.say(approve);assert.deepEqual(p.edges(),[95]);
});
test('clarify after accented fragment',async t=>{
 const p=await drawn(t);await p.say('no I meant some ply');assert.match(await p.say('repeat the choices'),/First, supply.*Second, demand/);
 await p.say('second');await p.say(approve);assert.deepEqual(p.edges(),[95]);
});
test('other side after alternatives asks again',async t=>{
 const p=await drawn(t);const n=p.asked.length;await p.say('both or demand');assert.match(await p.say('other side'),/First, both.*Second, demand/);assert.equal(p.asked.length,n);
});
test('drop ambiguous correction without restaging the preview',async t=>{
 const p=await drawn(t);const n=p.asked.length;await p.say('supply or demand');assert.match(await p.say('keep my preview'),/Replace both with supply/);assert.equal(p.asked.length,n);
 await p.say(approve);assert.deepEqual(p.edges(),[85]);
});
test('contextual next step after stopping',async t=>{
 const p=await drawn(t,true);await p.say('stop');p.late();assert.match(await p.say('where were we?'),/Previewing supply.*repeat the switch/);
});
test('explain available choices without changing anything',async t=>{
 const p=await drawn(t);assert.match(await p.say('what can I choose?'),/supply, demand, or both.*cancel/i);assert.equal(p.layers[0],p.old);
});
test('compare previous verified choice locally',async t=>{
 const p=await drawn(t);await p.say('demand');const n=p.asked.length;
 assert.match(await p.say('what was my previous choice?'),/Previous preview, supply.*Current preview, demand/);assert.equal(p.asked.length,n);
});
test('backtrack while speaking revalidates the previous target',async t=>{
 const p=await drawn(t);await p.say('demand',true);assert.match(await p.say('back up one'),/Replace both with supply/);p.late();assert.equal(p.layers[0],p.old);
 await p.say(approve);assert.deepEqual(p.edges(),[85]);
});
test('no previous choice never implies undoing the approved drawing',async t=>{
 const p=await drawn(t);const n=p.asked.length;assert.match(await p.say('go back one'),/No earlier preview/);assert.equal(p.asked.length,n);
});
test('invalid history stops backtracking',async t=>{
 const p=await drawn(t);await p.say('demand');p.bars[185].high++;await p.say('restore my previous preview');await p.say(approve);assert.equal(p.layers[0],p.old);
});
test('partial side repeat in a pair leaves the proposal intact',async t=>{
 const p=await drawn(t);await p.say(approve);await p.say('both');const n=p.asked.length;
 assert.match(await p.say('repeat demand numbers'),/^Demand 5 to 8.*below 5/);assert.equal(p.asked.length,n);assert.deepEqual(p.edges(),[85]);
});
test('missing side explanation never adds it',async t=>{
 const p=await drawn(t);const n=p.asked.length;assert.match(await p.say('read demand edge'),/only includes supply/);assert.equal(p.asked.length,n);
});
for(const q of ['first','use the second one?','back up one and approve drawing','repeat the switch?','yes approve drawing','go back one then sell'])test('no action '+q,async t=>{
 const p=await drawn(t);const n=p.asked.length;await p.say(q);await p.say(approve);assert.equal(p.asked.length,n);assert.equal(p.layers[0],p.old);
});
test('cut choice order requires complete replay before ordinal selection',async t=>{
 const p=await drawn(t);const n=p.asked.length;
 await p.say('supply or demand',true);assert.match(await p.say('second'),/First, supply.*Second, demand/);
 p.late();assert.equal(p.asked.length,n);assert.match(await p.say('second'),/with demand/);
});
test('named choice interrupts the list without waiting for the ordinal prompt',async t=>{
 const p=await drawn(t);await p.say('supply or demand',true);assert.match(await p.say('just demand'),/with demand/);p.late();
 await p.say(approve);assert.deepEqual(p.edges(),[95]);
});
test('late replay and backtrack refused after expiry',async t=>{
 const p=await drawn(t);await p.say('demand');p.expire();const n=p.asked.length;
 for(const q of ['repeat the whole preview','go back one',approve])assert.doesNotMatch(await p.say(q),/Replace both/);
 assert.equal(p.asked.length,n);assert.equal(p.layers[0],p.old);
});
test('unclear correction blocks backtracking until resolved',async t=>{
 const p=await drawn(t);await p.say('demand');const n=p.asked.length;await p.say('supply or both');
 assert.match(await p.say('undo my last correction'),/keep my preview/);await p.say('use the other side');assert.equal(p.asked.length,n);
});

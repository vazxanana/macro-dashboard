import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='mark highs and lows, supply and demand and Fibonacci for the last 20 completed candles',approve='approve drawing';
function page(){
 const p=historyPage();p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 p.opsFor=k=>p.ops.filter(o=>o[0]===k);return p;
}
const plan=cmd+' and watch confluence',confirm='confirm confluence watch',review='review confluence watch',inspect='inspect confluence watch',watch='watch range confluence';
function append(p,close,high=close+0.5,low=close-0.5){
 const b=p.bars.at(-1);Object.assign(b,{open:close,close,high,low});p.bars.push({...b,time:b.time+3600});
}
const poll=p=>tasks.pollZoneWatch(p.env);
async function drawn(q=plan){const p=page();p.preview=await p.ok(q);p.receipt=await p.ok(approve);return p;}
async function live(q=plan){const p=await drawn(q);await p.ok(confirm);return p;}
test('compound plan stages only a proposal after separate drawing approval',async()=>{
 const p=page();assert.match(await p.ok(plan),/separate range confluence watch/);
 assert.equal((await p.ask(confirm)).ok,false);assert.equal(p.layers.length,0);
 assert.match(await p.ok(approve),/Watch preview.*supply 12 to 15.*78.6% = 12.86.*\ndemand 5 to 8.*23.6% = 7.36/);
 append(p,13);assert.equal(poll(p),'');assert.equal(p.layers.length,1);
});
test('late opt in reviews prior contact but suppresses old signals',async()=>{
 const p=await drawn(cmd);append(p,13);assert.match(await p.ok(watch),/first post-window contact .*06:13:20 UTC/);
 assert.match(await p.ok(confirm),/No background notifications/);assert.equal(poll(p),'');assert.match(await p.ok(review),/No new signals/);
});
test('forming and wick contacts alone do not signal',async()=>{
 const p=await live();Object.assign(p.bars.at(-1),{close:13,high:14});assert.equal(poll(p),'');
 append(p,11,14,10);assert.equal(poll(p),'');assert.match(await p.ok(inspect),/first post-window contact/);
});
test('crossing outside the target zone is excluded',async()=>{
 const p=await live();append(p,13);poll(p);append(p,11);assert.equal(poll(p),'');
});
test('exact boundary signal coalesces levels and does not repeat on equality',async()=>{
 const p=await live();append(p,15);
 assert.match(poll(p),/closes 10 → 15 up.*78.6% = 12.86, 100% = 15.*one candle/);
 append(p,15);assert.equal(poll(p),'');append(p,14);assert.equal(poll(p),'');
});
test('several unseen closes sorted and consumed separately by manual review',async()=>{
 const p=await live();append(p,13);append(p,7);const text=poll(p);
 assert.match(text,/06:13:20 UTC • supply.*\n.*07:13:20 UTC • demand.*13 → 7 down/);assert.equal(poll(p),'');
 assert.match(await p.ok(review),/supply.*\n.*demand/);assert.match(await p.ok(review),/No new signals/);
});
test('narrow rule watches demand only at 23.6 percent',async()=>{
 const p=await live(cmd+' then watch demand confluence at 23.6%');
 append(p,13);assert.equal(poll(p),'');append(p,5);
 const s=poll(p);assert.match(s,/23.6% = 7.36/);assert.doesNotMatch(s,/0% = 5/);
});
test('incorrect level choice supersedes unconfirmed proposal',async()=>{
 const p=await drawn();assert.equal((await p.ask('watch supply confluence at 50%')).ok,false);
 assert.equal((await p.ask(confirm)).ok,false);await p.ok('watch supply confluence at 78.6%');await p.ok(confirm);
});
test('orientation correction derives levels from final approved geometry',async()=>{
 const p=page();await p.ok(plan);await p.ok('flip fib');assert.match((await p.ok(approve)).split('Watch preview').at(-1),/supply .*0% = 15.*23.6% = 12.64/);
});
test('strict invalidation retires only one side and never revives it',async()=>{
 const p=await live();append(p,16);assert.match(poll(p),/supply invalidated by close 16 beyond 15/);
 append(p,12);assert.equal(poll(p),'');append(p,7);assert.match(poll(p),/demand/);
 append(p,4);assert.match(poll(p),/demand invalidated.*Watch ended/);append(p,7);assert.equal(poll(p),'');
});
test('already invalidated single side cannot start',async()=>{
 const p=await drawn(cmd);append(p,16);assert.match((await p.ask('watch supply confluence')).text,/No valid side left/);
});
test('pause resume captures intervening closes without duplicate checks',async()=>{
 const p=await live();await p.ok('pause confluence watch');append(p,7);assert.equal(poll(p),'');
 assert.match(await p.ok('resume confluence watch'),/23.6%/);assert.equal(poll(p),'');
});
test('cancel and stop retain approved layer and permit new proposal',async()=>{
 const p=await drawn();await p.ok('cancel confluence watch');assert.equal((await p.ask(confirm)).ok,false);
 await p.ok(watch);await p.ok(confirm);assert.match((await p.ask(watch)).text,/Already monitoring/);
 await p.ok('stop confluence watch');append(p,13);assert.equal(poll(p),'');assert.equal(p.layers.length,1);
});
test('undo removes watch with composite',async()=>{
 const p=await live();await p.ok('undo Saturn drawing');append(p,13);assert.equal(poll(p),'');assert.equal(p.layers.length,0);
 assert.equal((await p.ask(review)).ok,false);
});
test('queued consent rejected across expiry, panel and closed bar changes',async()=>{
 for(const change of [p=>p.setNow(31000),p=>p.state.activeChart++,p=>append(p,13),p=>p.bars[182].high++]){
 const p=await drawn();const steps=p.plan(confirm);change(p);assert.equal((await tasks.run(steps,p.env)).ok,false);assert.equal(poll(p),'');}
});
test('source or checked candle correction halts once',async()=>{
 for(const i of [182,200]){const p=await live();append(p,10);assert.equal(poll(p),'');p.bars[i].high++;
 assert.match(poll(p),/halted.*changed/);assert.equal(poll(p),'');assert.equal((await p.ask(review)).ok,false);}
});
test('time gap prohibits inferred crossing',async()=>{
 const p=await live();append(p,10);p.bars.at(-1).time+=3600;append(p,13);assert.match(poll(p),/halted.*Missing/);
});
test('replay and other panels leave events unseen',async()=>{
 const p=await live();append(p,13);p.cx.replay=()=>true;assert.equal(poll(p),'');p.cx.replay=()=>false;
 p.state.activeChart++;assert.equal(poll(p),'');p.state.activeChart--;assert.match(poll(p),/supply/);
});
test('hidden drawing stays quiet and numbered choice resolves multiple ranges',async()=>{
 const p=await drawn(cmd);await p.ok(cmd.replace('20','40'));await p.ok(approve);
 assert.equal((await p.ask(watch)).ok,false);await p.ok('watch demand confluence on range 2');await p.ok(confirm);
 await p.ok('isolate drawing 1');append(p,7);assert.equal(poll(p),'');await p.ok('show all my drawings');assert.match(poll(p),/demand/);
});
test('single ratio discloses unmatched side and inspect does not consume events',async()=>{
 const p=await drawn(cmd);assert.match(await p.ok('watch confluence at 23.6%'),/supply excluded/);
 await p.ok(confirm);append(p,7);assert.match(await p.ok(inspect),/first post-window contact/);
 assert.match(poll(p),/23.6%/);
});
test('backlog retains latest eight with explicit count',async()=>{
 const p=await live();for(let i=0;i<11;i++)append(p,i%2?7:13);
 const text=await p.ok(review);assert.match(text,/Latest 8 of 11/);assert.equal((text.match(/closes /g)||[]).length,8);
 assert.equal(poll(p),'');
});
test('history limit stops instead of silently shifting baseline',async()=>{
 const p=await live();for(let i=0;i<301;i++)append(p,10);
 assert.match(poll(p),/halted.*300-bar follow-up limit/);assert.equal(poll(p),'');
});

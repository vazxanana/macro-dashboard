import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import planner from '../assets/saturn-planner.js';

const fixture=readFileSync(new URL('./saturn-chart-47d2cc-recovery.test.mjs',import.meta.url),'utf8');
const {mixed,chart}=Function('planner','assert',fixture.slice(fixture.indexOf('const mixed='),fixture.indexOf('function busy()'))+'\nreturn {mixed,chart};')(planner,assert);
const questions=['why did you stop?','what is left?','how do I fix it?'];
const secret=/PRIVATE_TOKEN|\/internal\/chart|at unsafeFrame/;

async function stopped(plain=true){
 const p=chart();
 await p.say(mixed);
 p.fault.ind=()=>{
  const e=new Error(plain?'The indicator panel is busy.':'PRIVATE_TOKEN');
  e.plain=plain;
  e.stack='Error: PRIVATE_TOKEN\n    at unsafeFrame (/internal/chart:301:9)';
  throw e;
 };
 const failed=await p.say('approve',false);
 assert.doesNotMatch(failed,secret);
 assert.deepEqual(p.log.map(a=>a.do),['shapes','ind']);
 return p;
}

test('paused plan answers status questions without writing, then retries only unfinished work',async()=>{
 const p=await stopped();
 const before=structuredClone([p.log,p.shapes,p.indicators,p.memory]);
 for(const q of questions){
  const answer=await planner.turn(q,p.env)?.run();
  assert.ok(answer?.text,q);
  assert.match(answer.text,/EMA 20/i);
  assert.match(answer.text,/indicator panel is busy/i);
  assert.match(answer.text,/ray/i);
  assert.doesNotMatch(answer.text,secret);
  assert.deepEqual([p.log,p.shapes,p.indicators,p.memory],before);
 }
 delete p.fault.ind;
 await p.say('retry the failed step');
 assert.deepEqual(p.log.map(a=>a.do),['shapes','ind','ind']);
 await p.say('next step');
 assert.deepEqual(p.log.map(a=>a.do),['shapes','ind','ind','shapes']);
 assert.deepEqual(p.shapes.slice(1).map(s=>JSON.parse(s).type),['r','hr']);
 assert.equal(p.indicators.size,1);
 await p.say('undo');
 assert.deepEqual(p.shapes,['personal']);
 assert.equal(p.indicators.size,0);
});

test('technical exceptions stay private in every status response',async()=>{
 const p=await stopped(false);
 for(const q of questions){
  const answer=await planner.turn(q,p.env)?.run();
  assert.ok(answer?.text,q);
  assert.match(answer.text,/EMA 20/i);
  assert.match(answer.text,/ray/i);
  assert.doesNotMatch(answer.text,secret);
 }
 assert.deepEqual(p.log.map(a=>a.do),['shapes','ind']);
});
const source=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',source.slice(source.indexOf('const H='),source.indexOf('const full='))+'\nreturn page;')(planner,assert);
for(const [reason,change] of Object.entries({
 replay:p=>p.replay(Date.UTC(2026,1,7)/1000),
 closed:p=>p.tick(3600),
 revised:p=>{for(const b of p.all)for(const k of ['open','high','low','close'])b[k]+=500},
 reset:p=>planner.drop(p.env)
}))test(reason+' invalidates a queued retry before any new drawing',async()=>{
 const p=page();p.fail(a=>a.do==='shapes');
 await p.ok('draw the latest demand zone');
 assert.equal((await p.say('approve')).ok,false);
 p.fail(null);p.log.length=0;
 const retry=planner.turn('continue',p.env);
 change(p);
 assert.equal((await retry.run()).ok,false);
 assert.equal(p.log.length,0);
 await p.ok('undo');
});

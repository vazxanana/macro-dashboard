import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:q=>p.ask(q)});
 t.after(()=>mic.live.dispose());
 async function clarify(){
  await p.ask('compare the last two retests and trace both reversals');
  await p.ask('try the other side');
  const token=tasks.traceChoiceToken(p.env);
  assert.ok(token);
  return token;
 }
 async function ambiguous(){
  const token=await clarify(),before=mic.asked.slice();
  assert.match(await mic.voice('the man'),/supply or demand/i);
  assert.deepEqual(mic.asked,before);
  assert.equal(tasks.traceChoiceToken(p.env),token);
  assert.equal(p.layers.length,0);
 }
 async function preview(word){
  const before=mic.asked.slice();
  assert.match(await mic.voice(word),/checking demand/i);
  assert.deepEqual(mic.asked,[...before,'demand']);
  assert.equal(tasks.traceChoiceToken(p.env),null);
  assert.equal(p.layers.length,0);
 }
 return {mic,clarify,ambiguous,preview};
}

test('explicitly remembered reversal pronunciation resolves later choices until forgotten',async t=>{
 const {mic,clarify,ambiguous,preview}=await session(t);
 await ambiguous();
 await preview('remember demand');
 assert.match(await mic.voice('review zone pronunciations'),/the man.*demand/i);
 await clarify();
 await preview('the man');
 assert.match(await mic.voice('forget zone pronunciations'),/cleared/i);
 assert.match(await mic.voice('review zone pronunciations'),/no saved/i);
 await ambiguous();
});

test('one-off pronunciation correction does not train future reversal answers',async t=>{
 const {mic,ambiguous,preview}=await session(t);
 await ambiguous();
 await preview('demand');
 assert.match(await mic.voice('review zone pronunciations'),/no saved/i);
 await ambiguous();
});

test('a pronunciation learned for one call stays out of the next call',async t=>{
 const first=await session(t);
 await first.ambiguous();
 await first.preview('remember demand');
 const second=await session(t);
 await second.ambiguous();
});
test('readback and help preserve the choice until the speaker explicitly teaches it',async t=>{
 const {mic,ambiguous,preview}=await session(t);
 await ambiguous();
 assert.match(await mic.voice('what did you hear?'),/the man.*supply or demand/i);
 assert.match(await mic.voice('why are you asking?'),/the man.*nothing was drawn/i);
 assert.match(await mic.voice('how do I teach you?'),/once.*remember demand.*this call/i);
 assert.deepEqual(mic.asked,[]);
 await preview('remember demand');
 assert.match(await mic.voice('review zone pronunciations'),/the man.*demand/i);
});
test('explicit one-time answer never creates a mapping',async t=>{
 const {mic,ambiguous,preview}=await session(t);
 await ambiguous();
 await preview('use demand just this once');
 await ambiguous();
 assert.match(await mic.voice('review zone pronunciations'),/no saved/i);
});
test('discard only the misheard phrase and continue choosing without learning',async t=>{
 const {mic,ambiguous,preview}=await session(t);
 await ambiguous();
 assert.match(await mic.voice('forget that word'),/dropped.*supply or demand/i);
 assert.match(await mic.voice('remember demand'),/which pronunciation/i);
 assert.deepEqual(mic.asked,[]);
 await preview('demand');
 assert.match(await mic.voice('review zone pronunciations'),/no saved/i);
});
test('latest ambiguous word replaces previous one before learning',async t=>{
 const {mic,ambiguous,preview}=await session(t);
 await ambiguous();
 assert.match(await mic.voice('de man'),/heard.*de man/i);
 await preview('remember demand');
 const saved=await mic.voice('review zone pronunciations');
 assert.match(saved,/de man.*demand/i);
 assert.doesNotMatch(saved,/the man/i);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

const request='compare the last two sup ply retests and trace both reversals';
async function waiting(t){
 const p=historyPage(),access=[],answers=[];
 p.bars[195].close=p.bars[188].close=9;
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),
  receipt:async q=>{
   const result=await p.ask(q);
   answers.push(result);
   return result;
  },
  zoneSounds:mode=>{access.push(mode);return [];}
 });
 t.after(()=>mic.live.dispose());
 assert.match(await mic.voice(request),/supply or demand/i);
 assert.deepEqual(mic.asked,[]);
 async function notLearned(){
  assert.match(await mic.voice('review zone pronunciations'),/no saved zone pronunciations/i);
  assert.ok(access.every(mode=>mode==='list'));
 }
 return {p,mic,answers,notLearned};
}

test('invalid compound correction keeps the original window and leaves the side open',async t=>{
 const {p,mic,answers,notLearned}=await waiting(t);
 assert.match(await mic.voice('demand, make it sixty candles and trace both reversals'),/1 to 50/i);
 assert.deepEqual(mic.asked,[]);
 assert.equal(p.layers.length,0);
 await mic.voice('supply');
 assert.equal(answers.length,1);
 assert.match(answers[0].text,/preview.*within 5 completed candles.*historical supply.*historical supply.*trace both reversals.*approve drawing/i);
 assert.equal(p.layers.length,0);
 await notLearned();
});

test('a combined side answer and approval cannot dispatch or draw',async t=>{
 const {p,mic,notLearned}=await waiting(t);
 await mic.voice('demand and approve drawing');
 assert.deepEqual(mic.asked,[]);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
 await notLearned();
});

test('market change invalidates a revised voice question before learning',async t=>{
 const {p,mic,notLearned}=await waiting(t);
 assert.match(await mic.voice('make it six candles'),/6 candles/i);
 assert.deepEqual(mic.asked,[]);
 p.state.market='nas100';
 await mic.voice('remember demand');
 assert.deepEqual(mic.asked,[]);
 assert.equal(p.layers.length,0);
 await notLearned();
});

test('a one-time correction never teaches the ambiguous pronunciation',async t=>{
 const {p,mic,answers,notLearned}=await waiting(t);
 await mic.voice('demand, make it six candles and trace the faster return');
 assert.equal(answers.length,1);
 assert.match(answers[0].text,/preview.*within 6 completed candles.*historical demand.*historical demand.*approve drawing/i);
 assert.equal(p.layers.length,0);
 await notLearned();
 assert.match(await mic.voice(request),/supply or demand/i);
 assert.equal(mic.asked.length,1);
});
test('redo restores the ranking and readback preserves the revised window',async t=>{
 const {mic,answers}=await waiting(t);
 await mic.voice('make it six candles');
 await mic.voice('trace the faster return');
 assert.match(await mic.voice('undo that change'),/6 candles.*both reversals/i);
 assert.match(await mic.voice('redo that change'),/6 candles.*faster return/i);
 assert.match(await mic.voice('read that back'),/6 candles.*faster return/i);
 assert.deepEqual(mic.asked,[]);
 await mic.voice('demand');
 assert.match(answers[0].text,/Marker 2 returned first.*6 completed candles.*Historical demand/i);
});
test('new edits replace the redo branch and repeated settings do not consume undo',async t=>{
 const {mic}=await waiting(t);
 await mic.voice('make it six candles');
 await mic.voice('trace the faster return');
 await mic.voice('undo that change');
 await mic.voice('trace the larger reversal');
 await mic.voice('trace the larger reversal');
 assert.match(await mic.voice('redo that change'),/no change.*larger reversal/i);
 assert.match(await mic.voice('undo that change'),/6 candles.*both reversals/i);
 assert.match(await mic.voice('undo that change'),/5 candles.*both reversals/i);
 assert.deepEqual(mic.asked,[]);
});
test('spoken rank before window and ordinal side still select the faster demand return',async t=>{
 const {mic,answers}=await waiting(t);
 await mic.voice('the second one, trace the faster return over six bars');
 assert.match(answers[0].text,/Marker 2 returned first.*6 completed candles.*Historical demand/i);
});
test('typed clarification combines side, ranking and window while retaining the original deadline',async()=>{
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 await p.ask('compare the last two retests and trace both reversals');
 await p.ask('try the other side');
 p.setNow(28000);
 const preview=await p.ask('demand, make it six candles and trace the faster return');
 assert.match(preview.text,/Marker 2 returned first.*6 completed candles.*Historical demand.*within 3 seconds/i);
 assert.equal(p.layers.length,0);
});

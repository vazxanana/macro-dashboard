import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two retests and trace both reversals';
const token=p=>tasks.traceChoiceToken(p.env);
async function waiting(){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 assert.equal(token(p),null);
 assert.match((await p.ask(request)).text,/Preview .*approve drawing/i);
 assert.equal(token(p),null);
 assert.match((await p.ask('try the other side')).text,/supply or demand/i);
 const initial=token(p);
 assert.ok(initial&&typeof initial==='object');
 assert.deepEqual(Object.keys(initial),[]);
 assert.equal(token(p),initial);
 return {...p,initial};
}

test('brief reply identity stays local, survives reminders and disappears before approval',async()=>{
 const p=await waiting(),other=await waiting();
 assert.notEqual(p.initial,other.initial);
 p.bars.at(-1).high++;
 p.setNow(28000);
 assert.match((await p.ask('repeat the question')).text,/3 seconds left/);
 assert.equal(token(p),p.initial);
 assert.match((await p.ask('demand')).text,/Historical demand.*approve drawing/i);
 assert.equal(token(p),null);
 assert.equal(p.layers.length,0);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
 assert.equal(token(p),null);
 assert.equal(token(other),other.initial);
});

test('each revision replaces the short-answer identity without resetting its lifetime',async()=>{
 const p=await waiting();
 let last=p.initial;
 p.setNow(30999);
 for(const edit of ['make it six candles','trace the faster return instead']){
  assert.match((await p.ask(edit)).text,/supply or demand/i);
  const next=token(p);
  assert.ok(next&&next!==last);
  assert.equal(token(p),next);
  last=next;
 }
 p.setNow(31000);
 assert.equal(token(p),null);
});

for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['clock rollback',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['panel switch',p=>p.state.activeChart++],
 ['layout change',p=>p.state.layout=2],
 ['timeframe switch',p=>p.state.frame='4h'],
 ['market switch',p=>p.state.market='xag'],
 ['loading',p=>p.state.ready=false],
 ['chart replacement',p=>p.env.drawingChart=()=>({...p.cx})],
 ['revised completed candle',p=>p.bars[185].low--],
 ['revised earlier history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['cancellation',async p=>assert.ok((await p.ask('never mind')).ok)],
 ['replacement preview',async p=>assert.ok((await p.ask(request)).ok)]
])test('no short-answer token after '+event,async()=>{
 const p=await waiting();
 await change(p);
 assert.equal(token(p),null);
 assert.equal(p.layers.length,0);
});

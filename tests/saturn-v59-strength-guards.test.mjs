import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const question='which side had stronger retests';
async function comparison(){
 const p=historyPage();
 const result=await p.ask(question);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/median/i);
 assert.equal(p.layers.length,0);
 return p;
}

for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['clock rollback',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['panel switch',p=>p.state.activeChart++],
 ['layout change',p=>p.state.layout=2],
 ['timeframe change',p=>p.state.frame='4h'],
 ['market change',p=>p.state.market='nas100'],
 ['chart loading',p=>p.state.ready=false],
 ['chart replacement',p=>p.env.drawingChart=()=>({...p.cx})],
 ['timezone change',p=>p.cx.TZ++],
 ['revised recent candle',p=>p.bars[185].low--],
 ['revised older retest',p=>p.bars[114].high++],
 ['revised lookback candle',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})]
])test('retest strength cannot reuse stale evidence after '+event,async()=>{
 const p=await comparison();
 const queued=tasks.planContext('exclude overlaps',p.env);
 assert.ok(queued?.length,'Expected a contextual overlap request');
 change(p);
 const before=structuredClone(p.bars);
 const answer=await tasks.run(queued,p.env);
 assert.equal(answer.ok,false,answer.text);
 assert.doesNotMatch(answer.text,/median [0-9]/i);
 assert.deepEqual(p.bars,before);
 assert.equal(p.layers.length,0);
});

test('strength review rejects more than 200 requested candles without drawing',async()=>{
 const p=historyPage();
 const answer=await p.ask(question+' over the last 201 candles');
 assert.equal(answer.ok,false,answer.text);
 assert.match(answer.text,/200/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

test('a changing forming candle leaves a valid comparison read-only',async()=>{
 const p=await comparison();
 p.bars.at(-1).high+=500;
 const before=structuredClone(p.bars);
 const answer=await p.ask('exclude overlaps');
 assert.equal(answer.ok,true,answer.text);
 assert.match(answer.text,/median/i);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.bars,before);
 assert.equal(p.layers.length,0);
});

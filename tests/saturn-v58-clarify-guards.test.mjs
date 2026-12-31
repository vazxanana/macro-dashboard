import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two retests and trace both reversals';
const clarify='try the other side';
async function pending(){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 const preview=await p.ask(request);
 assert.match(preview.text,/Preview .*Historical demand.*Historical supply.*approve drawing/i);
 const question=await p.ask(clarify);
 assert.match(question.text,/supply or demand/i);
 const queued=tasks.planContext('demand',p.env);
 assert.ok(queued?.length,'Expected a contextual plan for a one-word answer');
 assert.equal(p.layers.length,0);
 return {...p,queued};
}

for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['clock rollback',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['changed panel',p=>p.state.activeChart++],
 ['changed layout',p=>p.state.layout=2],
 ['changed timeframe',p=>p.state.frame='4h'],
 ['changed market',p=>p.state.market='xag'],
 ['unready chart',p=>p.state.ready=false],
 ['replaced chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['revised completed candle',p=>p.bars[185].low--],
 ['revised historical candle',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['cancellation',async p=>{const cancelled=await p.ask('never mind');assert.ok(cancelled.ok,cancelled.text);}]
])test('one-word reversal answer is invalid after '+event,async()=>{
 const p=await pending();
 await change(p);
 const before=structuredClone(p.bars);
 const stale=await tasks.run(p.queued,p.env);
 assert.equal(stale.ok,false,stale.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.bars,before);
 assert.equal(p.layers.length,0);
});

test('a late answer cannot consume a replacement clarification',async()=>{
 const p=await pending();
 assert.ok((await p.ask(request)).ok);
 assert.match((await p.ask(clarify)).text,/supply or demand/i);
 const stale=await tasks.run(p.queued,p.env);
 assert.equal(stale.ok,false,stale.text);
 assert.match((await p.ask('supply')).text,/Preview .*Historical supply.*Historical supply.*approve drawing/i);
 assert.equal(p.layers.length,0);
 assert.match((await p.ask('approve drawing')).text,/Historical supply.*Historical supply/i);
 assert.equal(p.layers.length,1);
});

test('a delayed clarification answer keeps the original approval deadline',async()=>{
 const p=await pending();
 p.setNow(28000);
 const preview=await tasks.run(p.queued,p.env);
 assert.match(preview.text,/Preview .*Historical demand.*Historical demand.*within 3 seconds/i);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('a queued answer cannot discard a revised candle count',async()=>{
 const p=await pending();
 assert.match((await p.ask('make it six candles')).text,/6 candles/);
 assert.equal((await tasks.run(p.queued,p.env)).ok,false);
 assert.match((await p.ask('demand')).text,/Within 6 completed candles.*Historical demand/i);
 assert.equal(p.layers.length,0);
});

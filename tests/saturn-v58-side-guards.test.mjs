import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two supply retests over five candles and trace both reversals';
const correction='switch to demand instead';
async function pending(){
 const p=historyPage();
 p.bars[195].close=9;
 p.bars[188].close=9;
 const preview=await p.ask(request);
 assert.match(preview.text,/Preview .*Historical supply.*approve drawing/i);
 const queued=tasks.planContext(correction,p.env);
 assert.ok(queued?.length,correction);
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
 ['revised supply candle',p=>p.bars[194].high++],
 ['revised demand candle',p=>p.bars[185].low--],
 ['revised prior history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['cancellation',p=>p.ask('cancel preview')]
])test('queued reversal side correction fails after '+event,async()=>{
 const p=await pending();
 await change(p);
 const before=structuredClone(p.bars);
 const result=await tasks.run(p.queued,p.env);
 assert.equal(result.ok,false,result.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.bars,before);
 assert.equal(p.layers.length,0);
});

test('a queued side correction cannot replace a newer reversal revision',async()=>{
 const p=await pending();
 const changed=await p.ask('trace the faster return instead');
 assert.match(changed.text,/Preview .*Historical supply.*approve drawing/i);
 const stale=await tasks.run(p.queued,p.env);
 assert.equal(stale.ok,false,stale.text);
 assert.equal(p.layers.length,0);
});

test('a side correction does not extend the original approval deadline',async()=>{
 const p=await pending();
 p.setNow(28000);
 const changed=await tasks.run(p.queued,p.env);
 assert.match(changed.text,/Preview .*Historical demand.*within 3 seconds/i);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

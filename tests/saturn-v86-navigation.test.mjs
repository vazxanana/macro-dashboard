import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked,review} from './helpers/markedZones.mjs';
async function session(){
 const p=await marked(true);
 p.add(10,12);p.add(16,17);p.add(17,18,16,17);p.add(15.5,16);p.add(10,11,8);p.add(4,11,3);
 p.bars.at(-1).high=100;
 await p.ask(review);
 return p;
}
test('walk through separate visits, rejecting an old reply and preserving selection at the boundary',async()=>{
 const p=await session();
 await p.ask('show first supply visit');
 const late=p.plan('next one');
 assert.match((await p.ask('show me the next visit')).text,/supply visit 2 of 2/);
 assert.equal((await tasks.run(late,p.env)).ok,false);
 assert.equal((await p.ask('next one')).ok,false);
 assert.match((await p.ask('previous one')).text,/supply visit 1 of 2/);
 assert.equal((await p.ask('previous one')).ok,false);
 assert.match((await p.ask('when did it touch again')).text,/Next visit started.*2 candles later/);
});
test('answer post-touch questions using only the requested completed window',async()=>{
 const p=await session();await p.ask('show first supply touch');
 assert.match((await p.ask('then what happened?')).text,/next 1 completed candle.*Close 10 to 16.*High 17.*low 9.*Touching candles 1, closes beyond the outer edge 1/);
 assert.match((await p.ask('and after three candles')).text,/Close 10 to 15.5.*High 18.*low 9.*Touching candles 2, closes beyond the outer edge 2/);
 assert.match((await p.ask('what happened after 5 bars')).text,/Close 10 to 4.*High 18.*low 3/);
 assert.match((await p.ask('what happened after 6 bars')).text,/Only 5 completed/);
 assert.match((await p.ask('how about 101 candles')).text,/1 to 100/);
 assert.match((await p.ask('how about 0 candles')).text,/1 to 100/);
 assert.equal(p.layers.length,1);
});
test('a close exactly at the outer edge ends a break and a forming candle never does',async()=>{
 const p=await session();
 await p.ask('show first supply break');
 assert.match((await p.ask('did it recover')).text,/Closed back.*2 candles later/);
 await p.ask('show last demand break');
 assert.match((await p.ask('did it come back')).text,/No later return in 0 completed candles/);
});
test('a new close, a changed review or an expired selection cannot retarget a follow-up',async()=>{
 const p=await session();
 await p.ask('show last supply break');
 p.add(16,18);
 assert.match((await p.ask('what happened next')).text,/refresh zone review/);
 const late=p.plan('next one');
 await p.ask('refresh zone review');
 assert.equal((await tasks.run(late,p.env)).ok,false);
 assert.match((await p.ask('show last supply break')).text,/supply break 2 of 2/);
 p.env.now=()=>121000;
 assert.equal((await p.ask('then what happened')).ok,false);
});
test('zoom to selected touch then move back without losing original viewport',async()=>{
 const p=await session();
 let range={from:1,to:15};
 p.cx.chart={timeScale:()=>({getVisibleLogicalRange:()=>range,setVisibleLogicalRange:r=>{range=r;}})};
 await p.ask('show second supply touch');
 assert.match((await p.ask('zoom in on that')).text,/Focused on supply touch 2/);
 assert.match((await p.ask('focus on the previous one')).text,/Focused on supply touch 1/);
 assert.match((await p.ask('what happened next')).text,/Close 10 to 16/);
 await p.ask('restore my chart view');assert.deepEqual(range,{from:1,to:15});
});

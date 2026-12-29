import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked} from './helpers/markedZones.mjs';
const direct='compare first retests of supply 1 with demand 2',both='compare supply and demand on drawing 1';
async function ok(p,q){
 const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;
}
async function page(second='demand'){
 const p=await marked();const add=p.add;
 // The helper uses one-minute ticks. Advance new bars by the chart's actual 1h interval.
 p.add=(...args)=>{add(...args);p.bars.at(-1).time+=3540;};
 await ok(p,'mark '+second+' over the last 20 candles');await ok(p,'approve drawing');
 p.add(10,15,5);
 return p;
}
async function sample(){
 const p=await page();
 p.add(10,12,8);p.add(10,13,9);p.add();p.add(10,14,9);p.add(10,15,7);
 p.add();p.add(10,12,6);p.add();p.add(10,13,9);
 await ok(p,direct);return p;
}
const select='show first retest of the first zone',stay='how long did price stay',exit='which side did it exit';
async function selected(){const p=await sample();await ok(p,select);return p;}
test('contact duration separates touching candles from closes inside and identifies first clear exit',async()=>{
 const p=await selected();
 assert.match(await ok(p,stay),/supply #1 retest 1.*2 consecutive touching candles.*0 closed inside.*Intrabar time inside is unknown.*clear below.*high 11, low 9/);
 assert.match(await ok(p,exit),/outside close during contact.*10 below.*clear below/);
});
test('demand exits above and edges count as inside',async()=>{
 const p=await page();p.add(10,11,8);p.add();p.add(8,11,7);p.add(5,11,5);p.add();
 await ok(p,direct);
 assert.match(await ok(p,'how long did it stay after retest 1 of the second zone'),/demand #2 retest 1.*2 closed inside.*clear above/);
 assert.match(await ok(p,exit),/clear above.*close 10/);
});
test('N subsequent completed candles exclude the anchor and count both ranges without intrabar guesses',async()=>{
 const p=await sample();
 assert.match(await ok(p,'show 3 completed bars after retest 1 of the first zone'),/After reentry.*Next 3 completed candles.*final close 10.*High 15.*low 6.*above 0, inside 0, below 3.*Touching ranges 2, demand #2 touched on 2.*2 touched both.*order unknown/);
 assert.match(await ok(p,'what about two candles'),/supply #1 retest 1.*Next 2 completed candles.*low 7/);
});
test('after exit uses a different anchor and selected candle gives precise OHLC',async()=>{
 const p=await selected();
 assert.match(await ok(p,'show the next 2 candles after the exit'),/After clear exit.*Next 2 completed candles.*High 12.*low 6/);
 assert.match(await ok(p,'show candle 1 after the exit'),/Candle 1.*open 10.*high 12, low 6, close 10.*Range touched/);
 assert.match(await ok(p,'inspect bar 2 after reentry'),/high 11, low 9.*Range clear/);
});
test('close displacement and above versus inside counts use selected demand zone',async()=>{
 const p=await page();p.add(10,11,8);p.add();p.add(7,11,6);p.add(8,11,7);p.add(11,12,9);
 await ok(p,direct);await ok(p,'show first retest of second zone');
 assert.match(await ok(p,'what happened in the next 2 bars'),/anchor close 7.*final close 11 \(\+4\).*above 1, inside 1, below 0/);
});
test('latest open contact cannot invent an exit or use forming evidence',async()=>{
 const p=await selected();await ok(p,'show latest revisit of first zone');
 assert.match(await ok(p,stay),/1 consecutive touching candle.*No verified clear exit.*No later completed/);
 assert.equal((await p.ask('show 1 candle after exit')).ok,false);
 assert.match((await p.ask('what happened next')).text,/Only 0 of 1.*forming/);
});
test('invalid windows preserve the prior selection',async()=>{
 const p=await selected();
 for(const q of ['show 0 candles','show 101 candles','show 6 candles','show 2 bars after retest 9 of second zone'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await ok(p,'what happened next'),/supply #1 retest 1.*Next 1 completed candle/);
});
test('followup navigation preserves the selected side and retest number',async()=>{
 const p=await selected();await ok(p,'show 2 candles after retest 2 of the first zone');
 assert.match(await ok(p,'show previous revisit'),/supply #1 retest 1/);
 await ok(p,'show next revisit');assert.match(await ok(p,exit),/supply #1 retest 2/);
});
test('timestamp gap truncates contact and blocks cross-gap windows',async()=>{
 const p=await page();p.add(10,13);p.add();p.add(10,14);p.bars.at(-1).time+=3600;p.add();p.add();
 await ok(p,direct);await ok(p,select);
 assert.match(await ok(p,exit),/No verified clear exit.*timestamp gap/);
 assert.match((await p.ask('show 2 bars')).text,/Timestamp gap after 0/);
});
test('a later gap permits a shorter complete horizon only',async()=>{
 const p=await page();p.add(10,13);p.add();p.add(10,14);p.add();p.bars.at(-1).time+=3600;p.add();
 await ok(p,direct);await ok(p,select);
 assert.match((await p.ask('show 2 candles')).text,/Timestamp gap after 1/);
 assert.match(await ok(p,'show 1 candle'),/Next 1 completed/);
 assert.equal((await p.ask('show candle 1 after exit')).ok,false);
});
test('invalidation on either side ends comparable evidence before the break',async()=>{
 for(const args of [[16,17,8],[4,12,3]]){
  const p=await page();p.add(10,13);p.add();p.add(10,14);p.add(...args);p.add();
  await ok(p,direct);await ok(p,select);
  assert.match(await ok(p,exit),/No verified clear exit.*before invalidation/);
  assert.match((await p.ask('show 1 candle')).text,/Only 0 of 1.*before invalidation/);
 }
});
test('read-only review leaves pending drawing and linked chart intact',async()=>{
 const p=await selected();const moves=[];p.cx.chart={timeScale:()=>({setVisibleLogicalRange:r=>moves.push(r)})};
 await ok(p,'draw a box around the last 10 candles');await ok(p,stay);await ok(p,'show 2 bars');
 assert.deepEqual(moves,[]);await ok(p,'approve drawing');assert.equal(p.layers.length,3);
});
for(const [what,edit] of Object.entries({
 'removed candle':p=>p.bars.splice(62,1),'revised range':p=>p.bars[64].high++,
 'new close':p=>p.add(),'forming timestamp':p=>p.bars.at(-1).time++,
 'exact expiry':p=>p.env.now=()=>121000,'clock rollback':p=>p.env.now=()=>999,
 'replay':p=>p.cx.replay=()=>true,'panel switch':p=>p.state.activeChart++,
 'hidden panel':p=>p.cx.visible=()=>false,'removed zone':p=>ok(p,'undo Saturn drawing'),
 'superseded selection':p=>ok(p,'show next revisit')
}))test('queued outcome rejects '+what,async()=>{
 const p=await selected(),plan=p.plan('show 2 bars');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);
});
test('wick contact between inside closes interrupts the inside streak only',async()=>{
 const p=await page();p.add(10,13);p.add();p.add(12,13);p.add(10,14);p.add(13,14);p.add(14,15);p.add();
 await ok(p,direct);await ok(p,select);
 assert.match(await ok(p,'how long did price stay inside'),/4 consecutive touching candles.*3 closed inside.*uninterrupted run inside.*2 closes/);
 assert.match(await ok(p,'what happened after 3 candles'),/final close 14/);
});
test('forming price changes never alter the measured window',async()=>{
 const p=await selected();const before=await ok(p,'show 3 bars');
 Object.assign(p.bars.at(-1),{high:50,low:1,close:30});
 assert.equal(await ok(p,'show 3 bars'),before);
});

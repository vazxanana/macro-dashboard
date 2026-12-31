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
test('first retests require clear exits after contact, not consecutive taps',async()=>{
 const p=await sample();
 assert.match(await ok(p,direct),/9 shared.*supply #1 reentered earlier.*3600 seconds.*supply #1 retest 1.*Clear exit.*1 clear candle at.*high 14.*2 touching candles.*demand #2 retest 1.*3 clear candles/);
 assert.equal(p.layers.length,2);
});
test('existing comparison supports retest counts, latest and subsequent visits',async()=>{
 const p=await sample();await ok(p,both);
 assert.match(await ok(p,'which had more revisits'),/3 verified retests, 2 after the first.*2 verified retests, 1 after the first.*supply #1 had more/);
 assert.match(await ok(p,'compare later revisits'),/supply #1 retest 2.*high 12.*demand #1 retest 2.*low 6/);
 assert.match(await ok(p,'compare latest revisits'),/supply #1 retest 3.*demand #1 retest 2/);
});
test('selected side and numbered evidence survive invalid navigation',async()=>{
 const p=await sample();await ok(p,'inspect retest 2 of the first zone');
 assert.match(await ok(p,'show next revisit'),/supply #1 retest 3/);
 assert.equal((await p.ask('show next revisit')).ok,false);
 assert.equal((await p.ask('show previous revisit of the second zone')).ok,false);
 assert.match(await ok(p,'inspect previous retest'),/supply #1 retest 2/);
 assert.match(await ok(p,'show latest revisit of the second zone'),/demand #2 retest 2/);
});
test('same candle cannot establish intrabar order',async()=>{
 const p=await page();p.add(10,13,7);p.add();p.add(10,14,6);
 assert.match(await ok(p,direct),/Both on the same candle. Intrabar order unknown/);
 assert.match(await ok(p,'show simultaneous retests'),/1 same-candle reentry.*order unknown.*high 14, low 6/);
});
test('same-side drawing pair ties and later retests can be absent',async()=>{
 const p=await page('supply');p.add(10,13);p.add();p.add(10,14);
 await ok(p,'compare retests of supply 1 and supply 2');
 assert.match(await ok(p,'compare first retest depth'),/Equal penetration/);
 assert.match(await ok(p,'compare later revisits'),/no second revisit/);
});
test('first depth uses the full contact group before the clear exit',async()=>{
 const p=await sample();
 assert.match(await ok(p,'compare first retest depth'),/supply #1 penetrated deeper.*85.71%.*price 15.*33.33%/);
});
test('approval and forming extremes cannot supply initial contact or reentry',async()=>{
 const p=await page();p.add();p.add(10,14,7);p.add();p.bars.at(-1).high=55;
 assert.match(await ok(p,direct),/Both zones need.*no verified retest/);
});
test('first invalidating close stops both counts even if price later returns',async()=>{
 const p=await page();p.add(10,13,7);p.add();p.add(16,18,6);p.add(10,13,7);
 assert.match(await ok(p,direct),/2 shared.*no verified retest.*invalidated.*close 16/);
});
test('gap prevents a bridged retest, new contact and exit restore evidence',async()=>{
 const p=await page();p.add(10,12,8);p.add();p.bars.at(-1).time+=3600;p.add(10,14,7);
 assert.match(await ok(p,direct),/1 timestamp gap.*no verified retest/);
 assert.match(await ok(p,'show retest gaps'),/Latest gaps/);
 p.add();p.add(10,13,8);await ok(p,'refresh zone comparison');
 assert.match(await ok(p,'compare first retests'),/1 timestamp gap.*same candle.*1 clear candle/);
});
test('gap truncates contact duration, never substitutes a clear exit',async()=>{
 const p=await page();p.add(10,12);p.add();p.add(10,13);p.bars.at(-1).time+=3600;p.add(10,15);
 assert.match(await ok(p,direct),/1 touching candle.*Contact record ends at a timestamp gap/);
});
test('later approval and clipped window require fresh in-sample contact',async()=>{
 const p=await marked(),add=p.add;p.add=(...args)=>{add(...args);p.bars.at(-1).time+=3540;};
 p.add(10,13,7);p.add();await ok(p,'mark demand over the last 20 candles');await ok(p,'approve drawing');
 p.add();p.add(10,13,7);p.add();p.add(10,13,7);
 assert.match(await ok(p,direct),/3 shared.*same candle/);
 await ok(p,'compare last 2 shared bars');assert.match(await ok(p,'compare first retests'),/no verified retest/);
});
test('manual pan, linked panels and pending approval stay untouched',async()=>{
 const p=await sample();const moves=[];
 p.cx.chart={timeScale:()=>({setVisibleLogicalRange:r=>moves.push(r)})};
 await ok(p,'draw a box around the last 10 candles');await ok(p,'compare first retests');
 assert.deepEqual(moves,[]);await ok(p,'approve drawing');assert.equal(p.layers.length,3);
});
for(const [what,edit] of Object.entries({
 'removed candle':p=>p.bars.splice(62,1),'revised range':p=>p.bars[64].high++,
 'new close':p=>p.add(),'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>121000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'removed zone':p=>ok(p,'undo Saturn drawing'),'superseded selection':p=>ok(p,both)
}))test('queued retest review rejects '+what,async()=>{
 const p=await sample();const plan=p.plan('which zone was retested first');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);
});
test('a shared contact during a continuing visit is not a simultaneous retest',async()=>{
 const p=await page();p.add(10,13,7);p.add(10,13,9);p.add(10,13,7);
 await ok(p,direct);
 assert.match(await ok(p,'show simultaneous retests'),/0 same-candle/);
 assert.match(await ok(p,'which was retested first'),/supply #1.*no verified retest.*demand #2/);
});
test('refresh cannot silently bridge a previously reviewed missing candle',async()=>{
 const p=await sample();p.bars.splice(62,1);
 assert.match((await p.ask('refresh zone comparison')).text,/Previously reviewed candles changed/);
 assert.match(await ok(p,direct),/timestamp gap/);
});
test('individual review remains available after reading a pair',async()=>{
 const p=await sample();await ok(p,'show supply history');
 assert.match(await ok(p,'show the first retest'),/Retest 1.*Clear exit/);
});

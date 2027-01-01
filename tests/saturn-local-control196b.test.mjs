import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const first=1704067200,scan='check it against the last 9 closed candles';
async function fixture(type='r'){
 const shape={type,price:10,t1:first,p1:12,t2:first+7200,p2:10,text:'private note'};
 const chart={ready:true,activeChart:1,layout:1,market:'xau',frame:'1h'};
 const tuples=[[7,9,6,8],[8,10,7,9],[9,12,9,11],[11,14,10,13],[13,15,13,14],[14,15,7,8],[8,9,7,9],[9,14,8,13],[13,14,11,12],[12,99,1,95]];
 const bars=tuples.map(([open,high,low,close],i)=>({time:first+(i-5)*3600,open,high,low,close}));
 let now=(first+9*3600)*1000;
 const fail=()=>assert.fail('no writes and no network');
 const cx={TZ:-18000,market:()=>chart.market,interval:()=>chart.frame,sec:()=>3600,visible:()=>true,replay:()=>chart.replay,bars:()=>bars};
 const scope={chartState:()=>chart,now:()=>now,drawingChart:()=>cx,candles:fail};
 const env={previewScope:scope,doc:{defaultView:{msDrawState:()=>({sel:{mk:'xau',i:0}}),MSDraw:{saved:()=>[shape],apply:fail}}},
  page:{hands:{state:()=>({n:1,act:0,k:chart.market,tf:chart.frame,replay:chart.replay})},pet:{do:fail}}};
 const ask=q=>{const task=C.turn(q,env);assert.deepEqual(task?.actions,[],q);return task.run();};
 await ask('inspect selected drawing');
 return {ask,scope,env,bars,chart,shape,tick:n=>now+=n};
}
test('separates consecutive visits from wick contacts and strict close crossings',async()=>{
 const p=await fixture(),r=await p.ask(scan);
 assert.match(r.text,/9 of 9.*01:00:00 UTC.*09:00:00 UTC.*6 candle ranges overlap, including 1 wick-only.*3 visits.*1 upward, 1 downward.*entering the bounds • 2.*Leaving • 1/s);
 assert.doesNotMatch(r.text,/private note|95/);
 assert.ok(C.ownsStepReply('show edge touches',p.scope,r.text));
 assert.match((await p.ask('show edge touches')).text,/4 below, 2 inside or on an edge, 3 above.*lower edge • 5.*Upper edge • 5/s);
 assert.match((await p.ask('show wick-only touches')).text,/wick-only touch 1 of 1.*high 10/s);
});
test('inspect evidence immediately before and after a visit without crossing the window',async()=>{
 const {ask}=await fixture();await ask(scan);
 assert.match((await ask('show first visit')).text,/visit 1 of 3 • 3 candles.*02:00:00 UTC.*04:00:00 UTC/s);
 assert.match((await ask('what happened before that visit?')).text,/01:00:00 UTC.*close 8/);
 assert.match((await ask('what happened after that visit?')).text,/05:00:00 UTC.*close 14/);
 assert.match((await ask('next visit')).text,/visit 2 of 3/);
 assert.equal((await ask('show visit 9')).ok,false);
 assert.match((await ask('same visit')).text,/visit 2 of 3/);
 await ask('latest visit');
 assert.equal((await ask('what happened after that visit?')).ok,false);
});
test('entry and exit close evidence remains separate from traversals through both bounds',async()=>{
 const {ask}=await fixture();await ask(scan);
 assert.match((await ask('show first entry')).text,/entry 1 of 2.*close 9.*close 11/s);
 assert.match((await ask('show exits')).text,/exit 1 of 1.*close 11.*close 13/s);
 assert.match((await ask('first crossing')).text,/downward crossing 1 of 2.*close 14.*close 8/s);
 assert.match((await ask('next crossing')).text,/upward crossing 2 of 2.*close 9.*close 13/s);
});
test('gaps do not create close crossings or infer the next candle',async()=>{
 const p=await fixture();
 p.bars.splice(4,1);
 const r=await p.ask(scan);
 assert.match(r.text,/8 of 9.*Limited by loaded history.*1 spacing gap.*1 upward, 0 downward/s);
 assert.match((await p.ask('show drawing history gaps')).text,/04:00:00 UTC → .*06:00:00 UTC/);
 await p.ask('first visit');
 assert.equal((await p.ask('what happened after that visit?')).ok,false);
});
test('line equality is a touch, never an inferred crossover',async()=>{
 const p=await fixture('h');
 p.bars[1].close=10;
 const r=await p.ask('how often did price cross that line in the last 9 bars?');
 assert.match(r.text,/1 upward, 1 downward/);
 assert.match((await p.ask('show close breakdown')).text,/1 on the level/);
 assert.match((await p.ask('use the last 2 candles instead')).text,/2 of 2.*0 upward, 0 downward/s);
});
test('revised closed data invalidates references but the forming bar does not',async()=>{
 const p=await fixture();await p.ask(scan);
 p.bars.at(-1).close=98;
 assert.ok((await p.ask('show visit 2')).ok);
 p.bars[2].close=10;
 assert.match((await p.ask('same visit')).text,/closed candles changed/);
 assert.ok((await p.ask(scan)).ok);
 p.tick(120000);
 assert.equal((await p.ask('show visits')).ok,false);
});
test('limits, invalid data, replay changes and moving boundaries fail closed',async()=>{
 for(const change of [p=>p.bars[0].high=5,p=>p.bars[3].time=p.bars[2].time,p=>p.chart.replay={},p=>p.shape.p1=14]){
  const p=await fixture();change(p);
  assert.equal((await p.ask(scan)).ok,false);
 }
 const p=await fixture('t');
 assert.match((await p.ask(scan)).text,/moving boundary/);
 assert.equal((await p.ask('review it over the last 501 bars')).ok,false);
});

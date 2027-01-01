import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';
import BT from '../assets/backtest-engine.js';

const t=i=>1704067200+3600*i;
const compare='compare the last 4 closed candles with the previous 4';
async function setup(shape={type:'h',price:10}){
 const bars=[8,9,11,9,10,11,8,10,99].map((close,i)=>({time:t(i),open:close,close,low:close-1,high:close+1}));
 const cx={market:()=>'xau',interval:()=>'1h',sec:()=>3600,TZ:0,bars:()=>bars};
 const scope={drawingChart:()=>cx,chartState:()=>({market:'xau',frame:'1h',activeChart:1,layout:1}),now:()=>t(8)*1000};
 const host={BT,msDrawState:()=>({sel:{mk:'xau',i:0}}),MSDraw:{saved:()=>[shape]}};
 const env={doc:{defaultView:host},previewScope:scope,page:{hands:{state:()=>({k:'xau',tf:'1h',log:false,type:'candles',n:1,act:0})}}};
 const ask=q=>{const req=C.turn(q,env);assert.deepEqual(req?.actions,[],q);return req.run();};
 await ask('inspect selected drawing');
 return {ask,bars};
}
test('compares independent equal windows with separate visit, wick and crossing totals',async()=>{
 const {ask}=await setup();
 const r=await ask(compare);
 assert.match(r.text,/Earlier.*01:00:00 UTC.*3 touches \(75%\), 3 wick-only, 1 visit\. 1 upward and 1 downward.*Recent.*05:00:00 UTC.*3 touches \(75%\), 1 wick-only, 2 visits.*0 upward and 1 downward.*Touch rate unchanged/s);
 assert.doesNotMatch(r.text,/99/);
});
test('normalizes unequal windows by coverage and consecutive pairs',async()=>{
 const {ask}=await setup();
 const r=await ask('compare its touches over the last 3 bars against the previous 5 bars');
 assert.match(r.text,/4 touches \(80%\).*4 consecutive pairs \(50%\).*2 touches \(66.7%\).*2 consecutive pairs \(50%\).*fell by 13.3 percentage points/s);
});
test('switching windows resets event focus and evidence stays inside the split',async()=>{
 const {ask}=await setup();
 await ask('check it against the last 4 bars');
 await ask('compare it with the previous period');
 assert.match((await ask('latest visit')).text,/Recent window.*visit 2 of 2/s);
 await ask('inspect the earlier window');
 assert.equal((await ask('same visit')).ok,false);
 assert.match((await ask('first visit')).text,/Earlier window.*visit 1 of 1.*02:00:00 UTC.*04:00:00 UTC/s);
 assert.equal((await ask('what happened after that visit?')).ok,false);
 assert.match((await ask('what changed between these windows?')).text,/questions use the earlier/);
 await ask('inspect the recent window');
 assert.match((await ask('first crossing')).text,/06:00:00 UTC.*07:00:00 UTC/s);
});
test('older data revisions invalidate recent event references too',async()=>{
 const {ask,bars}=await setup();
 await ask(compare);
 bars.at(-1).close=100;
 assert.ok((await ask('show visits')).ok);
 bars[1].low=7;
 assert.match((await ask('next visit')).text,/closed candles changed/);
 assert.ok((await ask(compare)).ok);
 bars[1].low=6;
 assert.ok((await ask('refresh both windows')).ok);
});
test('limited history preserves the previous standalone evidence',async()=>{
 const {ask}=await setup();
 await ask('check it over the last 5 candles');
 assert.match((await ask('compare it with the previous window')).text,/need 10 closed candles.*8 are loaded/);
 assert.ok((await ask('show visits')).ok);
 assert.equal((await ask('compare last 4 bars to previous 501')).ok,false);
});
test('gaps inside or between windows prevent an unqualified change claim',async()=>{
 for(const n of [2,4]){
  const {ask,bars}=await setup();
  for(const b of bars.slice(0,n))b.time-=3600;
  const r=await ask(compare);
  assert.match(r.text,n===2?/Spacing gaps in this window/:/spacing gap separates/);
  assert.doesNotMatch(r.text,/Touch rate/);
 }
});
test('short trend segments use covered centres, never extend to fill the window',async()=>{
 const {ask}=await setup({type:'t',t1:t(2),p1:10,t2:t(4),p2:12});
 const r=await ask(compare);
 assert.match(r.text,/2 of 4 covered.*line 10 → 11.*1 of 4 covered.*line 12 → 12.*rate unavailable.*Partial coverage/s);
 assert.doesNotMatch(r.text,/Touch rate/);
});
test('zone entries exclude a transition across the window boundary',async()=>{
 const {ask}=await setup({type:'r',p1:10,p2:11});
 const r=await ask(compare);
 assert.match(r.text,/Earlier.*Entries 1, exits 1.*Recent.*Entries 1, exits 1/s);
});

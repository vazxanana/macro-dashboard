import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(counts={},delays={}){
 const ref=1800000000,secs={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 let now=ref*1000,panel=1,reads=0,analyses=0;
 const revise=new Set();
 const rows=f=>{
  reads++;
  const n=counts[f]??100;
  return Array.from({length:n},(_,i)=>({time:ref-(n-i+(delays[f]||0))*secs[f],open:101,high:104,low:97,close:revise.has(f)&&i===n-1?103:102}));
 };
 const env={now:()=>now,chartState:()=>({activeChart:panel,ready:true}),
  drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>rows('1h'),fmt:String}),
  candles:(_,f)=>rows(f),engine:b=>{
   analyses++;
   return {last:{breakIdx:b.length-1,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:55}};
  }};
 const ask=q=>M.turn(q,env).run();
 assert.ok((await ask('analyse gold')).ok);
 reads=analyses=0;
 return {ask,env,revise,calls:()=>[reads,analyses],move:()=>panel++,expire:()=>now+=1800000};
}
test('partial comparison shows usable pairs without converting a short feed to confirmation',async()=>{
 const f=await fixture({'4h':17});
 const result=await f.ask('compare H4 and H1 setup evidence');
 assert.match(result.text,/No overall confirmation.*H4 → M15.*17\/60.*short by 43.*H1 → M15.*both feeds usable/s);
 assert.doesNotMatch(result.text,/Daily →/);
 assert.match((await f.ask('next pair')).text,/Selected H1 → M15/);
 assert.equal((await f.ask('next pair')).ok,false);
 assert.match((await f.ask('show pair evidence')).text,/Selected H1 → M15/);
 assert.match((await f.ask('previous pair')).text,/Selected H4 → M15/);
 assert.deepEqual(f.calls(),[0,0]);
});
test('a short confirmation feed can supply a price but cannot substitute another interval',async()=>{
 const f=await fixture({'15m':12,'4h':10});
 const text=(await f.ask('compare setup pairs')).text;
 assert.match(text,/Confirmation stays on M15.*H4 → M15.*10\/60.*12\/60/s);
 assert.doesNotMatch(text,/both feeds usable|→ H1/);
 assert.match((await f.ask('where did the price come from?')).text,/Reference • M15 102.*Structure needs 60.*cannot replace M15 confirmation/s);
 const priority=(await f.ask('which feed should I fix first?')).text;
 assert.match(priority,/M15 .*affects 3 of 3.*Daily → M15, H1 → M15.*H4 .*no pair/s);
 assert.match((await f.ask('what would restoring M15 unlock?')).text,/Other flagged feeds • H4/);
 assert.match((await f.ask('what if all feeds recovered?')).text,/3 pair checks could be repeated/);
 assert.deepEqual(f.calls(),[0,0]);
});
test('delayed lower candles remain blocked even when a higher interval has a newer close',async()=>{
 const f=await fixture({}, {'15m':5});
 assert.match((await f.ask('show H4 setup evidence')).text,/blocked by M15 \(delayed close/);
 assert.match((await f.ask('show reference evidence')).text,/Reference • H1.*cannot replace M15/s);
 assert.equal((await f.ask('show M15 setup evidence')).ok,false);
 assert.equal((await f.ask('what would restoring Weekly unlock?')).ok,false);
 assert.match((await f.ask('show pair evidence')).text,/Selected H4 → M15/);
 assert.deepEqual(f.calls(),[0,0]);
});
test('delayed reference blocks distance claims and confirmation',async()=>{
 const f=await fixture({}, {'15m':5,'1h':5,'4h':5,'1d':5});
 const {text}=await f.ask('show setup coverage');
 assert.match(text,/reference needs rechecking/);
 assert.doesNotMatch(text,/average ranges from the reference|Recorded break during/);
});
test('duplicate, stale, moved and superseded requests never refresh cached candles',async()=>{
 const f=await fixture();
 assert.equal((await f.ask('compare H1 and H1 setup coverage')).ok,false);
 const old=M.turn('show setup coverage',f.env);
 await f.ask('show H4 setup evidence');
 assert.equal((await old.run()).ok,false);
 const pending=M.turn('next pair',f.env);f.move();
 assert.equal((await pending.run()).ok,false);
 const b=await fixture(),waiting=M.turn('show setup coverage',b.env);b.expire();
 assert.equal((await waiting.run()).ok,false);
 assert.deepEqual(f.calls(),[0,0]);
 assert.deepEqual(b.calls(),[0,0]);
});

test('an explicit retry preserves the earlier feed state without inventing past criteria',async()=>{
 const counts={'4h':10};
 const f=await fixture(counts);
 assert.equal((await f.ask('which feeds recovered?')).ok,false);
 counts['4h']=100;
 assert.ok((await f.ask('retry missing feeds')).ok);
 const calls=f.calls();
 assert.match((await f.ask('which feeds recovered?')).text,/H4 • recovered.*10\/60.*available.*Selected H4 → M15/s);
 assert.match((await f.ask('what changed for this pair?')).text,/newly usable.*Earlier gaps • H4.*Both readings need complete history/s);
 assert.match((await f.ask('next pair')).text,/H1 → M15.*available in both readings.*Newly met.*No longer met/s);
 assert.match((await f.ask('which pairs became usable?')).text,/H4 → M15 • newly usable/);
 assert.deepEqual(f.calls(),calls);
});

test('losses and partial recoveries remain distinct across successive retries',async()=>{
 const counts={'15m':15,'4h':20};
 const f=await fixture(counts);
 counts['15m']=100;counts['1h']=12;
 await f.ask('retry missing feeds');
 assert.match((await f.ask('show lost feeds')).text,/H1 • lost/);
 assert.match((await f.ask('which pairs are still blocked?')).text,/H4 → M15 • still blocked.*H1 → M15 • still blocked/s);
 assert.match((await f.ask('which pairs became usable?')).text,/Daily → M15 • newly usable/);
 counts['1h']=100;
 await f.ask('retry missing feeds');
 const latest=(await f.ask('which feeds recovered?')).text;
 assert.match(latest,/H1 • recovered/);
 assert.doesNotMatch(latest,/M15 • recovered/);
});

test('a revised historical candle blocks evidence attribution despite available feeds',async()=>{
 const counts={'4h':5},f=await fixture(counts);
 counts['4h']=100;f.revise.add('1h');
 await f.ask('retry missing feeds');
 const result=await f.ask('what changed in H1 setup evidence?');
 assert.match(result.text,/Cannot compare evidence • H1 — previous candle revised/);
 assert.doesNotMatch(result.text,/Newly met/);
});

test('restoration of a delayed feed is separate from a new price source',async()=>{
 const delays={'15m':5},f=await fixture({},delays);
 delays['15m']=0;
 await f.ask('retry missing feeds');
 assert.match((await f.ask('what changed after the retry?')).text,/M15 • recovered.*delayed.*available.*newly usable/s);
 const pending=M.turn('compare both setup reviews',f.env);
 f.move();
 assert.equal((await pending.run()).ok,false);
});

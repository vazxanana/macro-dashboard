import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const bullish='Buy when the candle closes bullish.';
const average='Buy when the close is above the 20 EMA.';
async function fixture(rules=[bullish,average],approve=true){
 let text='Gold, 1h.\n'+rules.map(x=>'- '+x).join('\n'),now=Date.UTC(2026,11,30,12),saved={},writes=0,reads=0;
 const chart={market:'xau',frame:'1h',ready:true,activeChart:1};
 const options={count:1,close:9,lag:0,replay:false};
 const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{writes++;saved=structuredClone(v);},chartState:()=>chart,
  drawingChart:()=>({replay:()=>options.replay}),
  candles:()=>{
   reads++;
   return Array.from({length:options.count},(_,i)=>({time:now/1000-(options.count-i+options.lag)*3600,
    open:10,high:12,low:8,close:options.close}));
  }};
 const api=async q=>q.action==='companionList'?{files:[{id:'a',name:'playbook.md',indexed:true}]}:{id:'a',text};
 const ask=async q=>{const result=S.turn(q,env,api);assert.ok(result,q);return result.run();};
 await ask('read my strategy');
 if(approve){assert.ok((await ask('approve the rules')).ok);assert.ok((await ask('check my strategy')).ok);}
 assert.ok((await ask('compare rules 1 and 2')).ok);
 return {ask,env,options,chart,advance:n=>now+=n,modify:()=>text+='\nRevised.',counts:()=>[writes,reads]};
}
test('failed and unverified conditions remain distinct in an approved comparison',async()=>{
 const p=await fixture(),before=p.counts();
 const r=await p.ask('which rule actually passed?');
 assert.match(r.text,/Rule 1 • failed.*Rule 2 • incomplete.*19 more closed candles/s);
 assert.doesNotMatch(r.text,/Buy when/);
 assert.match(r.view.rows[0].quote,/Buy when/);
 assert.deepEqual(r.view.actions,[]);
 assert.match((await p.ask('what failed in the first rule?')).text,/Rule 1, check 1 • failed/);
 assert.match((await p.ask('what was missing from these rules?')).text,/Rule 2, check 1 • unverified/);
 assert.match((await p.ask('could either rule still pass?')).text,/Filling gaps alone cannot.*missing evidence could still change/s);
 assert.deepEqual(p.counts(),before);
});
test('shared inputs are counted once and failures remain distinct from history shortfalls',async()=>{
 const p=await fixture([average,'Buy when the close is above the 50 EMA.']);
 assert.match((await p.ask('compare results for rules 1 and 2')).text,/Shared 1h history needs at least 49 more/);
 assert.match((await p.ask('did the same check block both rules?')).text,/No shared check failed/);
});
test('checks that actually share candle evidence are reported with both source ids',async()=>{
 const p=await fixture([bullish,'Buy when the candle closes bullish and RSI is above 50.']);
 assert.match((await p.ask('show their shared failures')).text,/Rule 1, check 1 and Rule 2, check 1 .*failed/s);
 assert.match((await p.ask('compare their close times')).text,/closed 2026-12-30 12:00 UTC.*Same recorded candle/s);
 assert.match((await p.ask('which checks passed in both rules?')).text,/No shared check passed/);
});
test('a same-time revision is not a new candle and a newly measured value is not a reversal',async()=>{
 const p=await fixture();
 p.options.count=30;p.options.close=11;
 await p.ask('check again');
 const before=p.counts();
 assert.match((await p.ask('what changed for these rules?')).text,/Same candle time.*failed → passed.*unverified → failed.*Evidence availability changed/s);
 assert.match((await p.ask('compare their boundaries')).text,/exactly at the boundary, equality does not pass/);
 assert.deepEqual(p.counts(),before);
});
test('stale data and missing measurements do not provide numerical distances',async()=>{
 const p=await fixture();
 p.options.lag=5;
 await p.ask('check again');
 assert.match((await p.ask('compare their results')).text,/old candle, unverified/);
 assert.match((await p.ask('compare their candle times')).text,/No pair of fresh candle times/);
 assert.match((await p.ask('how close were both rules?')).text,/no verified numeric boundary/);
});
test('equal RSI values pass inclusive ranges but fail strict thresholds',async()=>{
 const p=await fixture(['Buy when RSI 14 is between 50 and 70.','Buy when RSI 14 is above 50.']);
 p.options.count=45;
 await p.ask('check again');
 assert.match((await p.ask('compare their thresholds')).text,/passed • exactly at an inclusive endpoint.*Both endpoints count.*failed • exactly at the boundary, equality does not pass this strict check/s);
});
test('unapproved material, replay, changes of panel, stale checks and edited documents block use',async()=>{
 const draft=await fixture(undefined,false);
 assert.equal((await draft.ask('compare their results')).ok,false);
 assert.equal(draft.counts()[1],0);
 for(const change of [p=>p.options.replay=true,p=>p.chart.activeChart++,p=>p.advance(300000),p=>p.modify()]){
  const p=await fixture(),before=p.counts()[1];
  change(p);
  assert.equal((await p.ask('compare their results')).ok,false);
  assert.equal(p.counts()[1],before);
 }
});

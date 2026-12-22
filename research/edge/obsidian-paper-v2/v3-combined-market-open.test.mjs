import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshOpenFrame,evaluateFreshMarketOpen,evaluateClosedMarketShadow,runCombinedDemoOpen} from './v3-combined-market-open.mjs';
import {COMBINED_REVISION} from './v3-combined-forward-policy.mjs';

const edge=1_795_000_200;
const now=edge*1000+75;
const candles=Array.from({length:3000},(_,i)=>({time:edge-(3000-i)*300,open:100,high:101,low:99,close:100,volume:10,complete:true}));
const xau={source:'OANDA',instrument:'XAU_USD',closed:candles,open:{time:edge,price:100,receivedAt:edge*1000+50}};

test('requires a current opening tick and an uninterrupted immediately preceding candle',()=>{
  assert.equal(freshOpenFrame(xau,'xau',edge,now),true);
  assert.equal(freshOpenFrame(xau,'xau',edge,edge*1000+20001),false);
  assert.equal(freshOpenFrame(xau,'nas100',edge,now),false);
  assert.equal(freshOpenFrame({...xau,closed:candles.slice(0,-1)},'xau',edge,now),false);
  assert.equal(freshOpenFrame({...xau,open:{...xau.open,receivedAt:now+1}},'xau',edge,now),false);
  assert.equal(freshOpenFrame({...xau,closed:[...candles.slice(0,-1),{...candles.at(-1),complete:false}]},'xau',edge,now),false);
});
test('refuses the older V3, an occupied paper slot, and unpaired open frames before reaching a broker',async()=>{
  const models=[{revision:'7b86f4d67e56',base:{}},{revision:COMBINED_REVISION,base:{},paper:{through:edge,open:true}},
    {revision:COMBINED_REVISION,base:{},paper:{through:edge,open:false}}];
  const expected=['state-not-ready','paper-book-not-flat','opening-feed-not-ready'];
  let called=0;
  for(let i=0;i<models.length;i++){
    const input={frames:{xau},model:models[i],now};
    assert.equal(evaluateFreshMarketOpen(input).reason,expected[i]);
    assert.equal((await runCombinedDemoOpen(input,{broker:{snapshot(){called++;}},clock:()=>now})).reason,expected[i]);
  }
  assert.equal(called,0);
});

test('a full-year opening prefix must match every recent OHLC and volume on both feeds',()=>{
  const nas={...xau,instrument:'NAS100_USD'};
  const live={frames:{xau,nas100:nas},model:{revision:COMBINED_REVISION,base:{},paper:{through:edge,open:false}},now};
  const altered=candles.map((b,i)=>i===2200?{...b,open:b.open+0.1}:b);
  assert.equal(evaluateFreshMarketOpen({...live,openingHistory:{xau:altered,nas100:candles}}).reason,'opening-history-not-verified');
  const future=[...candles,{...candles.at(-1),time:edge}];
  assert.equal(evaluateFreshMarketOpen({...live,openingHistory:{xau:future,nas100:candles}}).reason,'opening-history-not-verified');
});

test('closed shadow needs both completed candles and cannot treat a late open as live',()=>{
  const after=edge*1000+301_000;
  const completed={...candles.at(-1),time:edge};
  const f={source:'OANDA',instrument:'XAU_USD',closed:candles,completed,observedAt:after-500};
  const frames={xau:f,nas100:{...f,instrument:'NAS100_USD'}};
  const model={revision:COMBINED_REVISION,base:{},paper:{through:edge,open:false}};
  const input={frames,edge,now:after,model};
  assert.deepEqual(evaluateClosedMarketShadow(input),{state:'no-signal',ordersSent:0});
  assert.equal(evaluateClosedMarketShadow({...input,now:edge*1000+299999}).reason,'outside-closed-candle-window');
  assert.equal(evaluateClosedMarketShadow({...input,frames:{xau:f}}).reason,'paired-completed-candles-unverified');
  assert.equal(evaluateClosedMarketShadow({...input,frames:{...frames,xau:{...f,completed:{...completed,complete:false}}}}).reason,'paired-completed-candles-unverified');
  assert.equal(evaluateClosedMarketShadow({...input,frames:{...frames,xau:{...f,closed:[...candles,completed]}}}).reason,'paired-completed-candles-unverified');
  assert.equal(evaluateClosedMarketShadow({...input,model:{...model,paper:{...model.paper,through:edge+300}}}).reason,'paper-book-not-flat');
  assert.equal(evaluateFreshMarketOpen({...input,frames:{xau,nas100:{...xau,instrument:'NAS100_USD'}}}).reason,'paper-book-not-flat');
});

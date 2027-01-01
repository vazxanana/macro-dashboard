import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function audit(...conditions){
  const text='Gold, 1h.\n'+conditions.map(c=>'- Buy when '+c+'.').join('\n');
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  let saved={};
  const env={now:()=>Date.UTC(2026,11,30,12),load:()=>structuredClone(saved),save:x=>{saved=structuredClone(x);}};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  return async(a,b)=>(await ask('can rules '+a+' and '+b+' pass together?')).text;
}

test('opposite RSI crosses use both readings and keep independent periods separate',async()=>{
  const pair=await audit('RSI 14 crosses above 40','RSI 14 crosses below 60','RSI 7 crosses below 60','RSI 14 is below 60');
  assert.match(await pair(1,2),/cannot cross upward and downward/);
  assert.match(await pair(1,3),/No contradiction/);
  assert.match(await pair(1,4),/No contradiction/);
});

test('nested ranges have ordered extremes but a shorter high can sit below a longer high',async()=>{
  const pair=await audit('the close is above the 20 candle high','the close is below the 5 candle high',
    'the close is above the 5 candle high','the close is below the 20 candle high','the close is below the previous candle close');
  assert.match(await pair(1,2),/must exceed a level/);
  assert.match(await pair(1,5),/must exceed a level/);
  assert.match(await pair(3,4),/No contradiction/);
});

test('inside ranges and engulfing bodies constrain different prices',async()=>{
  const pair=await audit('inside bar','the close is above the previous candle high','bullish engulfing candle',
    'the close is below the previous candle close','the close is below the previous candle high');
  assert.match(await pair(1,2),/inside candle/);
  assert.match(await pair(1,4),/No contradiction/);
  assert.match(await pair(3,4),/engulfing close/);
  assert.match(await pair(3,5),/No contradiction/);
});

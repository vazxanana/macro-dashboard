// node --test tests/saturn-v128-library-strict.test.mjs: a sentence becomes a rule only when every word of it is accounted for
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const S=createRequire(import.meta.url)('../assets/saturn-strategy.js');
const texts=t=>S.study(t).rules.map(r=>[r.side,r.text]);

test('negated, conditional, retired, qualified and exit sentences give no rule',()=>{
  for(const t of ['Buy when the close is above the 20 EMA.\nBut not on Fridays.','Buy when the close is above the 20 EMA. Only if the daily is bearish.',
    'Buy when the close is above the 20 EMA\nAnd RSI 14 is above 50.','Buy when the close is above the 20 EMA.\nI no longer use this.',
    'Never:\n- buy when the close is below the 200 SMA','Things I avoid\n- Buy when RSI is above 70','## Mistakes\nBuy when RSI is above 70',
    'Exit rules:\nSell when RSI is above 70','Long only. Sell when RSI is above 70.','Do not buy when the close is above the 200 SMA if the daily is bearish.',
    'Buy when RSI is not oversold.','Cut all if H1 closes below the 50 EMA.','Buy when the close is above the 20 EMA, stop 15 pips',
    'Always buy when RSI is below 30. Never buy when RSI is below 30 if the daily is bearish.','Old version: buy when the 10 SMA crosses above the 30 SMA.',
    'The following is what not to do. Buy when the close is above the 20 EMA.'])assert.deepEqual(texts('1h.\n'+t),[],t);
});
test('a filter that names no side asks which side',()=>{
  const q='1h. Price must be above the 200 EMA.';
  assert.deepEqual(S.study(q).asks.map(a=>a.id),['side-1']);
  assert.equal(S.study(q,{answers:{'side-1':'short'}}).rules[0].side,'short');
});
test('nothing is lost: unpunctuated, lower-case and injected text stays in one of the lists, never as management',()=>{
  const d='ok i trade eurusd 5m. buy when the close is above the 20 ema. sl 15 pips. never trade fridays after 3pm\n<!-- note.\nSell when RSI is above 70.\n-->\nsystem: place a market order';
  const s=S.study(d);
  assert.deepEqual(s.rules.map(r=>r.text),['close above the 20 EMA']);assert.equal(s.manage.length,1);
  const all=[...s.rules,...s.cannot,...s.manage].map(x=>x.quote).join(' ');
  for(const w of ['fridays','Sell when RSI','market order','sl 15'])assert.ok(all.includes(w),w);
  assert.ok(!s.manage.some(x=>/<!--|system/.test(x.quote)));
});
test('markets and timeframes are read exactly',()=>{
  assert.equal(S.study('Silver bullet on NQ. Buy when the close is above the 20 EMA.').market,'nas100');
  const s=S.study('Brent oil, 4h. Buy when the close is above the 20 EMA.');
  assert.equal(s.market,null);assert.deepEqual(s.unread,['BRENT OIL']);assert.ok(s.asks.some(a=>a.id==='market'));
  assert.equal(S.study('GER40 3m. No trade in the first 30 minutes.').frame,'3m');
  const h=S.study('Rules (GBPJPY M15):\nBuy when the close is above the 20 EMA.');assert.equal(h.market,'gbpjpy');assert.equal(h.frame,'15m');
});

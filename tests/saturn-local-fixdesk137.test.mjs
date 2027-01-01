import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../assets/pet-desk.js';

const base=()=>D.parse('size for 1% of 10000 with a 50 pip stop on eurusd');
const read=(ask,bars=()=>assert.fail('unexpected quote lookup'))=>D.run(ask,{now:Date.now,bars});

test('combine percentage and pip edits while preserving market and balance',async()=>{
  const a=base(),b=D.parse('Actually, risk 0.5% and stop 25 pips',a);
  assert.equal(b.market,'eurusd');
  assert.equal(b.account,10000);
  assert.match(await read(b),/Risking \$50 .*25 pips away: 0\.20 lots/);
  assert.equal(a.pct,1);
  assert.equal(a.pips,50);
});
test('switch risk units explicitly and undo one correction',async()=>{
  const cash=D.parse('change risk to $80',base());
  assert.equal(cash.pct,undefined);
  const pct=D.parse('I meant 2% of 12k',cash);
  assert.equal(pct.cash,undefined);
  assert.match(await read(pct),/Risking \$240 /);
  assert.match(await read(D.parse('undo the sizing change',pct)),/Risking \$80 /);
});
test('duplicate and incomplete edits leave the last inputs available',async()=>{
  let last=base();
  for(const q of ['change risk to $30 and risk $40','I meant 20','change risk to 0%','change stop to 50 pips and buy gold']){
    last=D.parse(q,last);
    assert.match(await read(last),/kept the previous calculation/);
  }
  assert.match(await read(D.parse('change the balance to 20k',last)),/Risking \$200 .*50 pips/);
});
test('explicit stop prices are measured against entry and distances require no lookup',async()=>{
  const gold=D.parse('size for 1% of 10000 gold entry 3650 stop 3640');
  const a=D.parse('change entry to 3500 and stop price to 1600',gold);
  assert.match(await read(a),/Stop at 1,600\.0, entry 3,500\.0/);
  const b=D.parse('change stop distance to $5',a);
  assert.match(await read(b),/stop \$5 away: 0\.20 lots/);
  assert.match(await read(D.parse('change stop price to 3500',b)),/equals the entry/);
});
test('missing reference prices never silently become stop distances',async()=>{
  const ask=D.parse('change stop price to 1.2',base());
  assert.match(await read(ask,async()=>null),/entry reference/);
});
test('moving to a different instrument requires a new stop and discards old entry',async()=>{
  const gold=D.parse('size for 1% of 10000 gold entry 3650 stop 3640');
  assert.match(await read(D.parse('change market to eurusd',gold)),/new stop/);
  const changed=D.parse('change market to EUR/USD and stop 25 pips',gold);
  assert.equal(changed.entry,undefined);
  assert.equal(changed.move,undefined);
  assert.match(await read(changed),/0\.40 lots/);
});
test('copied and expired requests cannot supply old sizing inputs',async t=>{
  const now=Date.now();
  let at=now;
  t.mock.method(Date,'now',()=>at);
  const a=base();
  assert.match(await read(D.parse('I meant 25 pips',{...a})),/no longer in focus/);
  at+=119999;
  const b=D.parse('I meant 25 pips',a);
  at++;
  assert.match(await read(D.parse('I meant 20 pips',b)),/no longer in focus/);
  assert.match(await read(b),/no longer in focus/);
});

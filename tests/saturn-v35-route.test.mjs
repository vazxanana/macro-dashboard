import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {referenceRouteIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const route=tail=>referenceRouteIntent('carry my study reference to '+tail);

test('Reference routes preserve canonical market and frame pairs in spoken order',()=>{
  assert.deepEqual(route('silver 30m and oil 1h'),{
    targets:[{market:'xag',frame:'30m'},{market:'wtico',frame:'1h'}],tolerance:0,limit:8
  });
  assert.deepEqual(referenceRouteIntent(' Carry MY study reference to gold on one hour, silver thirty minutes, oil at 4h, and EURUSD daily within 5 percent with up to 3 additions. '),{
    targets:[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'wtico',frame:'4h'},{market:'eurusd',frame:'1d'}],
    tolerance:5,limit:3
  });
});

test('Reference routes support independent total settings and distinct intervals on the same market',()=>{
  assert.deepEqual(route('gold 1h with up to 0 additions'),{targets:[{market:'xau',frame:'1h'}],tolerance:0,limit:0});
  assert.deepEqual(route('gold 1h and gold one minute within 2.5%'),{
    targets:[{market:'xau',frame:'1h'},{market:'xau',frame:'1m'}],tolerance:2.5,limit:8
  });
  assert.equal(route('silver 15m within 25 percent with up to 1 addition').limit,1);
});

test('Reference routes reject aliases of duplicate charts, incomplete pairs and unsupported intervals',()=>{
  for(const tail of ['gold one hour and xau 1h','oil','30m','gold and silver 30m','gold 30m and 1h','gold 3h','unknown 15m',
    'gold 1m, gold 5m, gold 15m, gold 30m, gold 1h','silver 30m and','silver 30m,','silver 30m,,oil 1h'])
    assert.equal(route(tail),null,tail);
});

test('Reference routes reject unrequested action tails, malformed settings and unrelated requests',()=>{
  for(const tail of ['gold 1h and apply chart setup','oil 1h then open gold','silver 15m with up to 3 additions and clear the layout',
    'silver 30m within 26 percent','silver 30m with up to -1 additions','silver 30m within 4','silver 30m with up to 1.5 additions'])
    assert.equal(route(tail),null,tail);
  for(const text of [null,42,'do not carry my study reference to gold 1h','match my study reference'])assert.equal(referenceRouteIntent(text),null);
});

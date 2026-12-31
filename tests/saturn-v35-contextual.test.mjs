import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {contextualTargets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const parse=tail=>contextualTargets('match these studies on '+tail);

test('Contextual targets keep unspecified intervals open for the current chart context',()=>{
  assert.deepEqual(parse('silver and oil'),{targets:[{market:'xag',frame:null},{market:'wtico',frame:null}],limit:8});
  assert.deepEqual(parse('silver 30m and oil with up to 2 additions'),{
    targets:[{market:'xag',frame:'30m'},{market:'wtico',frame:null}],limit:2
  });
  assert.deepEqual(parse('gold with up to 0 additions'),{targets:[{market:'xau',frame:null}],limit:0});
});
test('Contextual targets normalize spoken intervals and preserve distinct same-market timeframes',()=>{
  assert.deepEqual(contextualTargets(' MATCH these studies on silver thirty minutes, silver at one hour, oil, and EURUSD daily with up to 1 addition. '),{
    targets:[{market:'xag',frame:'30m'},{market:'xag',frame:'1h'},{market:'wtico',frame:null},{market:'eurusd',frame:'1d'}],limit:1
  });
});
test('Contextual targets reject duplicate aliases, invalid destinations, unrelated actions and malformed limits',()=>{
  for(const tail of ['silver and xag','gold one hour and xau 1h','gold 2h','oil and 30m','silver,','gold and','the chart','',
    'gold, silver, oil, eurusd and gbpusd','oil then apply','silver and clear the chart','gold with up to -1 additions',
    'oil with up to 1.5 additions','silver with up to 1 addition and open oil'])assert.equal(parse(tail),null,tail);
  for(const text of [null,42,'do not match these studies on oil','match my study reference'])assert.equal(contextualTargets(text),null);
});

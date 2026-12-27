import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {substituteMarketIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Market replacements map both aliases in the requested direction',()=>{
  assert.deepEqual(substituteMarketIntent('replace gold with silver'),{mode:'marketSubstitute',market:'xau',replacement:'xag'});
  assert.deepEqual(substituteMarketIntent('Replace  OIL with XAU/USD!'),{mode:'marketSubstitute',market:'wtico',replacement:'xau'});
});
test('Market replacements reject equal, unknown, ambiguous and chained requests',()=>{
  for(const input of [null,{},'replace gold with gold','replace gold with XAU/USD','replace unknown with silver',
    'replace oil with unknown','replace gold and oil with silver','replace silver with gold then apply',
    'replace gold with silver and replace oil with EURUSD','do not replace gold with oil'])
    assert.equal(substituteMarketIntent(input),null);
});

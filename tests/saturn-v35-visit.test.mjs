import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {visitIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Visit intent distinguishes timeframe and addition priorities',()=>{
 assert.deepEqual(visitIntent('minimize timeframe switches'),{action:'sequence',mode:'switches',market:null});
 assert.deepEqual(visitIntent('Fewest additions first.'),{action:'sequence',mode:'light',market:null});
});
test('Visit intent maps named endpoints to canonical market identifiers',()=>{
 assert.deepEqual(visitIntent('visit silver first'),{action:'sequence',mode:'first',market:'xag'});
 assert.deepEqual(visitIntent('finish on oil'),{action:'sequence',mode:'last',market:'wtico'});
 assert.deepEqual(visitIntent(' Visit  XAU/USD first! '),{action:'sequence',mode:'first',market:'xau'});
 assert.deepEqual(visitIntent('finish on EURUSD'),{action:'sequence',mode:'last',market:'eurusd'});
});
test('Visit intent rejects unknown destinations, multiple commands and extra qualifiers',()=>{
 for(const text of [null,{},123,'','visit gold','visit gold 1h first','visit silver and oil first','finish on oil then apply',
  'finish on unknown','visit this chart first','fewest additions first and apply','please minimize timeframe switches'])
  assert.equal(visitIntent(text),null);
});

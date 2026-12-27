import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function goalMarketScope\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const scope=runInNewContext(body+'\ngoalMarketScope',{D,intervalOrder:['1h','30m']});
const stops=Object.freeze([{market:'xag',frame:'1h'},{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'eurusd',frame:'30m'}]);
test('Market scope skips every excluded interval and preserves the original indices',()=>{
  assert.deepEqual(structuredClone(scope(stops,['xag'])),{indices:[1,3],skipped:2});
  assert.deepEqual(structuredClone(scope(stops,['xag','eurusd','xau'])),{indices:[],skipped:4});
  assert.deepEqual(structuredClone(scope([],['xau'])),{indices:[],skipped:0});
});
test('Exclusion lists require one to four unique canonical market IDs',()=>{
  for(const list of [null,[],['gold'],['XAU'],['constructor'],['xau','xau'],Object.keys(D.markets).slice(0,5)])
    assert.equal(scope(stops,list),null);
});
test('Invalid stops cannot be silently skipped',()=>{
  for(const rows of [null,[null],[{market:'missing',frame:'1h'}],[{market:'xau',frame:'wrong'}],Array(11).fill(stops[0])])
    assert.equal(scope(rows,['xau']),null);
});

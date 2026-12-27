import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function requiredMarketCheck\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const check=runInNewContext(body+'\nrequiredMarketCheck',{D,intervalOrder:['1h','30m']});
const stops=[{market:'xag',frame:'1h'},{market:'xag',frame:'30m'}];
test('Any eligible interval satisfies a market requirement',()=>{
  assert.deepEqual(structuredClone(check(stops,['xag'])),{missing:[],conflicts:[]});
});
test('Missing and excluded markets are reported independently in requested order',()=>{
  assert.deepEqual(structuredClone(check(stops,['xau','xag','eurusd'],['eurusd','xag'])),
    {missing:['xau','eurusd'],conflicts:['xag','eurusd']});
});
test('Malformed market lists and destinations are rejected',()=>{
  for(const invalid of [null,['gold'],['xau','xau'],['constructor'],Object.keys(D.markets).slice(0,5)]){
    assert.equal(check(stops,invalid),null);
    assert.equal(check(stops,['xag'],invalid),null);
  }
  assert.equal(check(stops,[]),null);
  for(const rows of [null,[null],[{market:'xag',frame:'unknown'}],Array(11).fill(stops[0])])
    assert.equal(check(rows,['xag']),null);
});

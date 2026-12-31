import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {reviseDestinations}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const silver={market:'xag',frame:null},oil={market:'wtico',frame:'1h'},gold={market:'xau',frame:'1h'};

test('Destination edits replace, retime, drop or append one chart without mutating the source',()=>{
  const targets=Object.freeze([Object.freeze(silver),Object.freeze(gold)]);
  assert.deepEqual(reviseDestinations(targets,'replace silver with oil 1h'),[oil,gold]);
  assert.deepEqual(reviseDestinations(targets,'Change silver to thirty minutes.'),[{market:'xag',frame:'30m'},gold]);
  assert.deepEqual(reviseDestinations(targets,'drop silver'),[gold]);
  assert.deepEqual(reviseDestinations([{market:'xag'},oil],'include gold one hour'),[silver,oil,gold]);
  assert.notEqual(reviseDestinations(targets,'drop silver')[0],gold);
});
test('Destination edits require exact disambiguation when the same market has multiple frames',()=>{
  const short={market:'xag',frame:'30m'},long={market:'xag',frame:'1h'};
  for(const q of ['drop silver','replace silver with oil 1h','change silver to 4h','change silver 30m to 1h','drop silver 4h'])
    assert.equal(reviseDestinations([short,long],q),null,q);
  assert.deepEqual(reviseDestinations([short,long],'drop silver one hour'),[short]);
  assert.deepEqual(reviseDestinations([short,long],'replace xag 30m with oil at 1h'),[oil,long]);
});
test('Destination edits reject duplicate charts, unsupported settings and unrelated actions',()=>{
  for(const q of ['include xau one hour','replace silver with gold 1h','drop oil','change silver to 3h',
    'change gold to 1h','drop gold then apply','include oil 1h and clear the chart','replace gold with oil 1h and drop silver',
    'please drop gold','drop this chart','include 30m','include oil','replace silver with oil',null])
    assert.equal(reviseDestinations([silver,gold],q),null,q);
  assert.equal(reviseDestinations([silver],'drop silver'),null);
  assert.equal(reviseDestinations([silver,gold,oil,{market:'eurusd',frame:'1d'}],'include silver 1h'),null);
  assert.equal(reviseDestinations([gold,gold],'include oil 1h'),null);
});

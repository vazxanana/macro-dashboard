import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marked} from './helpers/markedZones.mjs';

async function sample(supply=13.75,demand=6.5){
  const p=await marked();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r?.ok,r?.text||q);return r.text;};
  for(const [high,low] of [[11,9],[13,7],[11,9],[supply,demand],[11,9],[14,6]]){
    p.add(10,high,low);
    p.bars.at(-1).time+=3540;
  }
  await p.ok('compare first retests of supply 1 with demand 1');
  return p;
}

for(const [high,low,side] of [[13.750035,6.5,'supply'],[13.75,6.49997,'demand']]){
  test('a 0.001 percentage point advantage for '+side+' survives display rounding',async()=>{
    const p=await sample(high,low);
    const result=await p.ok('compare first retest depth');
    assert.match(result,new RegExp(side+' #1 penetrated deeper'));
    assert.match(result,/50\.001%/);
  });
}
test('equal fractional penetration on two widths stays tied',async()=>{
  const p=await sample(12.035,7.97);
  assert.match(await p.ok('compare first retest depth'),/Equal penetration/);
});
for(const query of ['show retest gaps','which had more revisits','show simultaneous retests']){
  test('reading '+query+' preserves the selected retest for navigation',async()=>{
    const p=await sample();
    await p.ok('inspect retest 1 of the second zone');
    await p.ok(query);
    assert.match(await p.ok('show next revisit'),/demand #1 retest 2/);
  });
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const setup=['show a trade opportunity','mark that setup'],zones=['mark supply and demand'];
async function ok(p,q){
  const result=await p.ask(q);
  assert.ok(result.ok,result.text);
  return result.text;
}
const approve=p=>tasks.planContext('approve drawing',p.env)||tasks.plan('approve drawing');

for(const [name,first,next] of [
  ['zone narrowed',zones,['just show demand instead']],
  ['zone replaced by setup',zones,setup],
  ['setup replaced by zone',setup,zones],
  ['setup replaced by a fresh copy',setup,setup],
  ['setup awaiting preview',[setup[0]],[setup[1]]]
]){
  test('delayed approval rejects '+name+' without discarding the new preview',async()=>{
    const p=historyPage();
    for(const q of first)await ok(p,q);
    const queued=approve(p);
    for(const q of next)await ok(p,q);
    const r=await tasks.run(queued,p.env);
    assert.equal(r.ok,false,r.text);
    assert.equal(p.layers.length,0);
    if(next.at(-1)==='mark that setup')assert.match(await ok(p,'give me the short version'),/Possible demand/);
    await ok(p,'approve drawing');
    assert.equal(p.layers.length,1);
  });
}
test('a queued approval remains valid across setup brief questions on the same preview',async()=>{
  const p=historyPage();
  for(const q of setup)await ok(p,q);
  const queued=approve(p);
  await ok(p,'in plain English?');
  await ok(p,'what should I watch for next?');
  const result=await tasks.run(queued,p.env);
  assert.ok(result.ok,result.text);
  assert.equal(p.layers.length,1);
});
test('a named zone is the referent of a follow-up asking why that zone',async()=>{
  const p=historyPage();
  await ok(p,zones[0]);await ok(p,'why demand there');
  const result=await ok(p,'why that zone');
  assert.match(result,/demand 5 to 8/);
  assert.doesNotMatch(result,/supply 12/);
});

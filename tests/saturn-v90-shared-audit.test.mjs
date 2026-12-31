import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked} from './helpers/markedZones.mjs';

const compare='compare supply and demand on drawing 1';
async function ok(p,q){
  const result=await p.ask(q);
  assert.ok(result.ok,result.text);
  return result.text;
}

test('a queued comparison cannot silently target a replacement drawing with the same number',async()=>{
  const p=await marked();
  const queued=p.plan(compare);
  await ok(p,'undo Saturn drawing');
  await ok(p,'mark supply and demand zones over the last 20 candles');
  await ok(p,'approve drawing');
  p.add();p.add(10,14,6);
  const result=await tasks.run(queued,p.env);
  assert.equal(result.ok,false,result.text);
  assert.match(await ok(p,compare),/1 shared/);
});

for(const q of ['refresh zone comparison','which broke first']){
  test('missing observed candle cannot be skipped by '+q,async()=>{
    const p=await marked();
    p.add();p.add(10,14,6);
    await ok(p,compare);
    p.bars.at(-1).time+=3600;
    if(q==='refresh zone comparison')p.add(10,13);
    const result=await p.ask(q);
    assert.equal(result.ok,false,result.text);
  });
}

test('forming updates and gaps after a known close preserve valid evidence',async()=>{
  const p=await marked();
  p.add();p.add(10,14,6);
  await ok(p,compare);
  p.bars.at(-1).high=20;
  assert.match(await ok(p,'which broke first'),/Neither/);
  p.add(16,20);
  p.bars.at(-1).time+=3600;
  assert.match(await ok(p,'refresh zone comparison'),/invalidated.*close 16/);
});
